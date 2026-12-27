<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/* LCNDA — idées par onglet (docs/design/idees-par-onglet.html), lot « c » : le serveur de deux idées.
 *  - 🎯 La visite commentée d'un document (n° 8) : des zones posées sur l'image d'un document (x, y, l, h entre 0 et 1) avec une phrase
 *    chacune, dans l'ordre ; table doc_tours (créée au premier enregistrement, jamais en lecture). En consultation : on la regarde, sans
 *    rien changer, et pas pour un document relié à un vivant ou à une fiche confidentielle.
 *  - 🥾 La carte de mes sorties (n° 12) : les feuilles de mission marquées « ✓ Fait le… » (Planificateur de visite d'archives) avec leurs
 *    cotes trouvées, et les étapes faites des Circuits sur le terrain ; chacune placée d'après ses coordonnées, sinon d'après un lieu de la
 *    base (ou une commune installée) dont le nom est dans l'adresse ou le centre. Rien en consultation (ce sont les déplacements de quelqu'un).
 * GET  api.php?action=i36c&op=tour&id=N · op=sorties
 * POST api.php?action=i36c_write {op: 'tour_save', id, zones: [{x, y, w, h, text}]}
 */

function i36c_has_table(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    $ok = (bool) $s->fetchColumn(); $s->closeCursor(); return $ok;
}

function i36c_has_column(PDO $pdo, string $t, string $c): bool
{
    if (!i36c_has_table($pdo, $t)) { return false; }
    $st = $pdo->query('PRAGMA table_info(' . preg_replace('/[^a-z0-9_]/', '', $t) . ')');
    $cols = array_column($st->fetchAll(PDO::FETCH_ASSOC), 'name'); $st->closeCursor();
    return in_array($c, $cols, true);
}

function i36c_kiosk(): bool
{
    return function_exists('kiosk_state') && !empty(kiosk_state()['on']);
}

/** un document relié (directement ou par un événement) à un vivant ou à une fiche confidentielle : pas en consultation */
function i36c_doc_sensitive(PDO $pdo, int $id): bool
{
    $sql = "SELECT 1 FROM media_links ml LEFT JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id
        JOIN persons p ON (ml.entity_type='person' AND p.id=ml.entity_id) OR (ml.entity_type='event' AND p.id=e.person_id)
        WHERE ml.media_id=? AND (p.living_status<>'deceased' OR COALESCE(p.is_private,0)=1) LIMIT 1";
    try { $s = $pdo->prepare($sql); $s->execute([$id]); $r = (bool) $s->fetchColumn(); $s->closeCursor(); return $r; } catch (Throwable $_) { return true; }
}

function i36c_clean_zones(mixed $raw): array
{
    $out = [];
    foreach (is_array($raw) ? array_slice($raw, 0, 30) : [] as $z) {
        if (!is_array($z)) { continue; }
        $n = static fn($v) => max(0.0, min(1.0, round((float) $v, 4)));
        $x = $n($z['x'] ?? 0); $y = $n($z['y'] ?? 0); $w = $n($z['w'] ?? 0); $h = $n($z['h'] ?? 0);
        if ($w < 0.01 || $h < 0.01) { continue; }
        $w = min($w, 1 - $x); $h = min($h, 1 - $y);
        $out[] = ['x' => $x, 'y' => $y, 'w' => round($w, 4), 'h' => round($h, 4), 'text' => mb_substr(trim(safe_text($z['text'] ?? '')), 0, 400)];
    }
    return $out;
}

function i36c_tour(PDO $pdo, int $id): array
{
    if ($id <= 0) { throw new RuntimeException('Document introuvable.'); }
    if (i36c_kiosk() && i36c_doc_sensitive($pdo, $id)) { return ['id' => $id, 'zones' => [], 'hidden' => true]; }
    if (!i36c_has_table($pdo, 'doc_tours')) { return ['id' => $id, 'zones' => []]; }
    $s = $pdo->prepare('SELECT zones_json, updated_at FROM doc_tours WHERE doc_id=?'); $s->execute([$id]);
    $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
    return ['id' => $id, 'zones' => $r ? i36c_clean_zones(json_decode((string) $r['zones_json'], true)) : [], 'updated_at' => $r['updated_at'] ?? ''];
}

function i36c_tour_save(PDO $pdo, array $d): array
{
    $id = safe_int($d['id'] ?? 0);
    if ($id <= 0) { throw new RuntimeException('Document introuvable.'); }
    $s = $pdo->prepare('SELECT 1 FROM media WHERE id=?'); $s->execute([$id]); $ok = (bool) $s->fetchColumn(); $s->closeCursor();
    if (!$ok) { throw new RuntimeException('Document introuvable.'); }
    $pdo->exec("CREATE TABLE IF NOT EXISTS doc_tours (doc_id INTEGER PRIMARY KEY, zones_json TEXT NOT NULL DEFAULT '[]', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
    $zones = i36c_clean_zones($d['zones'] ?? []);
    if (!$zones) { $pdo->prepare('DELETE FROM doc_tours WHERE doc_id=?')->execute([$id]); }
    else { $pdo->prepare('INSERT INTO doc_tours(doc_id, zones_json, updated_at) VALUES(?,?,CURRENT_TIMESTAMP) ON CONFLICT(doc_id) DO UPDATE SET zones_json=excluded.zones_json, updated_at=CURRENT_TIMESTAMP')
        ->execute([$id, json_encode($zones, JSON_UNESCAPED_UNICODE)]); }
    return ['id' => $id, 'zones' => $zones];
}

function i36c_fold(string $s): string
{
    return ' ' . trim(preg_replace('/[^a-z0-9]+/', ' ', ascii_fold(mb_strtolower($s)))) . ' ';
}

/** des lieux connus (base, puis communes installées) : [nom replié => [lat, lon, nom]], les plus longs d'abord */
function i36c_gazetteer(PDO $pdo): array
{
    $g = [];
    try {
        $st = $pdo->query("SELECT name, latitude, longitude FROM places WHERE latitude IS NOT NULL AND longitude IS NOT NULL AND length(name) >= 3 LIMIT 60000");
        foreach ($st as $r) { $k = i36c_fold((string) $r['name']); if (strlen(trim($k)) >= 3 && !isset($g[$k])) { $g[$k] = [(float) $r['latitude'], (float) $r['longitude'], (string) $r['name']]; } }
        $st->closeCursor();
    } catch (Throwable $_) {}
    if (i36c_has_table($pdo, 'commune_contours')) {
        try {
            $st = $pdo->query('SELECT name, centroid_lat, centroid_lon FROM commune_contours WHERE centroid_lat IS NOT NULL LIMIT 60000');
            foreach ($st as $r) { $k = i36c_fold((string) $r['name']); if (strlen(trim($k)) >= 3 && !isset($g[$k])) { $g[$k] = [(float) $r['centroid_lat'], (float) $r['centroid_lon'], (string) $r['name']]; } }
            $st->closeCursor();
        } catch (Throwable $_) {}
    }
    uksort($g, static fn($a, $b) => strlen($b) <=> strlen($a));
    return $g;
}

function i36c_locate(array $g, string ...$texts): ?array
{
    foreach ($texts as $t) {
        $f = i36c_fold($t); if (trim($f) === '') { continue; }
        foreach ($g as $k => $v) { if (str_contains($f, $k)) { return $v; } }
    }
    return null;
}

function i36c_sorties(PDO $pdo): array
{
    if (i36c_kiosk()) { return ['hidden' => true, 'rows' => []]; }
    $rows = [];
    $g = null; $gz = static function () use (&$g, $pdo) { if ($g === null) { $g = i36c_gazetteer($pdo); } return $g; };
    if (i36c_has_column($pdo, 'archive_visit_plans', 'done_at')) {
        $hasRes = i36c_has_column($pdo, 'archive_visit_items', 'result');
        $sql = "SELECT p.id, p.title, p.archive_center, p.address, p.done_at, p.notes, count(i.id) AS n"
            . ($hasRes ? ", sum(CASE WHEN i.result='found' THEN 1 ELSE 0 END) AS found, sum(CASE WHEN i.result='partial' THEN 1 ELSE 0 END) AS partial, sum(CASE WHEN i.result='none' THEN 1 ELSE 0 END) AS none_n" : ", 0 AS found, 0 AS partial, 0 AS none_n")
            . " FROM archive_visit_plans p LEFT JOIN archive_visit_items i ON i.visit_id=p.id WHERE COALESCE(p.done_at,'')<>'' GROUP BY p.id ORDER BY p.done_at DESC LIMIT 500";
        $st = $pdo->query($sql); $plans = $st->fetchAll(PDO::FETCH_ASSOC); $st->closeCursor();
        foreach ($plans as $p) {
            $c = i36c_locate($gz(), (string) $p['address'], (string) $p['archive_center'], (string) $p['title']);
            $center = (string) $p['archive_center'];
            $kind = preg_match('/mairie|h[oô]tel de ville/iu', $center . ' ' . $p['title']) ? 'mairie' : (preg_match('/cimeti|tombe|s[ée]pulture/iu', $center . ' ' . $p['title']) ? 'cimetiere' : 'archives');
            $rows[] = ['key' => 'v' . $p['id'], 'from' => 'visit', 'id' => (int) $p['id'], 'kind' => $kind, 'title' => $center !== '' ? $center : (string) $p['title'],
                'date' => jour_note((string) $p['done_at']), 'lat' => $c[0] ?? null, 'lon' => $c[1] ?? null, 'where' => $c[2] ?? '',
                'n' => (int) $p['n'], 'found' => (int) $p['found'], 'partial' => (int) $p['partial'], 'nothing' => (int) $p['none_n'], 'note' => mb_substr((string) $p['notes'], 0, 300)];
        }
    }
    if (i36c_has_table($pdo, 'field_trip_stops') && i36c_has_table($pdo, 'field_trips')) {
        $st = $pdo->query("SELECT s.id, s.kind, s.title, s.place_text, s.address, s.lat, s.lon, s.notes, s.day, t.id AS trip_id, t.title AS trip, t.date_start
            FROM field_trip_stops s JOIN field_trips t ON t.id=s.trip_id WHERE s.done=1 ORDER BY t.date_start DESC, s.day, s.position LIMIT 1000");
        $stops = $st->fetchAll(PDO::FETCH_ASSOC); $st->closeCursor();
        foreach ($stops as $s) {
            $lat = $s['lat'] !== null ? (float) $s['lat'] : null; $lon = $s['lon'] !== null ? (float) $s['lon'] : null; $where = '';
            if ($lat === null || $lon === null) { $c = i36c_locate($gz(), (string) $s['address'], (string) $s['place_text'], (string) $s['title']); $lat = $c[0] ?? null; $lon = $c[1] ?? null; $where = $c[2] ?? ''; }
            $date = '';
            if (preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $s['date_start'])) { $d = new DateTimeImmutable((string) $s['date_start']); $date = $d->modify('+' . max(0, (int) $s['day'] - 1) . ' day')->format('Y-m-d'); }
            $k = (string) $s['kind']; $txt = $k . ' ' . $s['title'];
            $kind = preg_match('/cimeti|tombe|s[ée]pulture/iu', $txt) ? 'cimetiere' : (preg_match('/mairie/iu', $txt) ? 'mairie' : (preg_match('/archiv/iu', $txt) ? 'archives' : (preg_match('/[ée]glise|chapelle|paroisse/iu', $txt) ? 'eglise' : 'autre')));
            $rows[] = ['key' => 's' . $s['id'], 'from' => 'trip', 'id' => (int) $s['id'], 'trip_id' => (int) $s['trip_id'], 'trip' => (string) $s['trip'], 'kind' => $kind,
                'title' => trim((string) $s['title']) !== '' ? (string) $s['title'] : (string) $s['place_text'], 'place' => (string) $s['place_text'], 'date' => $date,
                'lat' => $lat, 'lon' => $lon, 'where' => $where, 'note' => mb_substr((string) $s['notes'], 0, 300)];
        }
    }
    usort($rows, static fn($a, $b) => strcmp((string) $b['date'], (string) $a['date']));
    return ['rows' => $rows];
}

function i36c_api_get(PDO $pdo, array $q): array
{
    $op = (string) ($q['op'] ?? '');
    return match ($op) {
        'tour' => i36c_tour($pdo, safe_int($q['id'] ?? 0)),
        'sorties' => i36c_sorties($pdo),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}

function i36c_api_post(PDO $pdo, array $d): array
{
    $op = (string) ($d['op'] ?? '');
    return match ($op) {
        'tour_save' => i36c_tour_save($pdo, $d),
        default => throw new RuntimeException('Demande inconnue.'),
    };
}
