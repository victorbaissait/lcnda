<?php
declare(strict_types=1);

/**
 * LCNDA — 🧭 Carte de voyage (assets/js/heritage-diagram-voyage.js) : les trajets pris dans l'arbre.
 *
 *   GET api.php?action=carte_voyage&what=person&ids=12[,34]   les voyages d'une personne (ou de deux, côte à côte) :
 *        ses événements situés (naissance, baptême, résidences, recensements, armée, émigration, mariages, décès…), dans l'ordre
 *        des dates → {routes: [{name, steps: [{date, year, tag, kind, place, now, lat, lon}]}], skipped}
 *        « place » : le nom de l'époque (l'ancien nom noté sur l'événement, un ancien nom du lieu à cette date, ou le nom gardé
 *        quand la commune a changé de nom depuis : historique des communes de l'INSEE, livré avec l'app) ; « now » : le nom
 *        d'aujourd'hui quand il est différent (sinon '').
 *   GET api.php?action=carte_voyage&what=places&person=12&gens=4  🚗 une tournée : les lieux de la personne et de ses ancêtres
 *        (au plus 60, les plus fréquents) → {places: [{name, now, lat, lon, n}]}
 *
 * Lecture seule (un GET n'écrit jamais rien). Tout passe par cp_hidden() (lib/cartes_plus.php) : jamais un vivant ni une fiche
 * confidentielle (ni ses lieux, ni son nom), filtré ici, côté serveur. Aucun appel en ligne. Essai : tests/test-carte-voyage.js.
 */

require_once __DIR__ . '/cartes_plus2.php'; // cp_hidden, cp_people, cp2_pop, cp2_int, dgn_root

const CV_MAX_STEPS = 400;

function cv_has_table(PDO $pdo, string $t): bool { static $m = []; return $m[$t] ??= (bool) $pdo->query("SELECT 1 FROM sqlite_master WHERE type='table' AND name=" . $pdo->quote($t))->fetchColumn(); }
function cv_has_col(PDO $pdo, string $t, string $c): bool { static $m = []; return $m["$t.$c"] ??= cv_has_table($pdo, $t) && (bool) $pdo->query('SELECT 1 FROM pragma_table_info(' . $pdo->quote($t) . ') WHERE name=' . $pdo->quote($c))->fetchColumn(); }

/** les anciens noms du lieu (place_former_names, 🗂 Archives en ligne) : [place_id → [[année, nom]]] */
function cv_former_names(PDO $pdo, array $placeIds): array
{
    $out = [];
    if (!$placeIds || !cv_has_table($pdo, 'place_former_names')) { return $out; }
    foreach (array_chunk(array_values(array_unique(array_map('intval', $placeIds))), 500) as $chunk) {
        foreach ($pdo->query('SELECT place_id, name, year FROM place_former_names WHERE place_id IN (' . implode(',', $chunk) . ') ORDER BY year, id') as $r) {
            $n = mb_substr(trim((string) $r['name']), 0, 100); if ($n === '') { continue; }
            $out[(int) $r['place_id']][] = [(int) $r['year'], $n];
        }
    }
    return $out;
}

/** les lieux : [id → [nom, lat, lon, n° INSEE, pays]] (position exacte du lieu, sinon centre de la commune) */
function cv_places(PDO $pdo, array $ids): array
{
    $out = []; $cc = null;
    foreach (array_chunk(array_values(array_unique(array_filter(array_map('intval', $ids)))), 500) as $chunk) {
        foreach ($pdo->query('SELECT id, name, country, admin4_code, latitude, longitude FROM places WHERE id IN (' . implode(',', $chunk) . ')') as $p) {
            $lat = is_numeric($p['latitude']) ? (float) $p['latitude'] : null; $lon = is_numeric($p['longitude']) ? (float) $p['longitude'] : null;
            if (($lat === null || $lon === null || ($lat == 0.0 && $lon == 0.0)) && (string) $p['admin4_code'] !== '') {
                $cc ??= $pdo->prepare('SELECT centroid_lat, centroid_lon FROM commune_contours WHERE insee_code=?');
                try { $cc->execute([(string) $p['admin4_code']]); $c = $cc->fetch(); if ($c) { $lat = (float) $c['centroid_lat']; $lon = (float) $c['centroid_lon']; } } catch (Throwable $_) {}
            }
            if ($lat !== null && (abs($lat) > 90 || abs((float) $lon) > 180 || ($lat == 0.0 && $lon == 0.0))) { $lat = $lon = null; }
            $out[(int) $p['id']] = [mb_substr(trim((string) $p['name']), 0, 100), $lat === null ? null : round($lat, 5), $lon === null ? null : round((float) $lon, 5), mb_substr(trim((string) ($p['admin4_code'] ?? '')), 0, 12), mb_substr(trim((string) $p['country']), 0, 60)];
        }
    }
    return $out;
}

/** le nom d'aujourd'hui d'une commune renommée ou fusionnée depuis (historique des communes de l'INSEE, livré avec l'app) ; '' sinon */
function cv_now_name(array $place): string
{
    static $idx = false;
    if ($idx === false) {
        $idx = null;
        try { if (is_file(__DIR__ . '/commune_histoire.php')) { require_once __DIR__ . '/commune_histoire.php'; $idx = function_exists('ch_index') ? ch_index() : null; } } catch (Throwable $_) { $idx = null; }
    }
    if (!$idx) { return ''; }
    try {
        $code = ch_place_code($idx, ['name' => $place[0], 'country' => $place[4], 'admin4_code' => $place[3], 'admin2_code' => '']);
        if ($code === null) { return ''; }
        [, $nowName] = ch_now($idx, $code);
        $nowName = trim((string) $nowName);
        return $nowName !== '' && ch_fold($nowName) !== ch_fold($place[0]) ? mb_substr($nowName, 0, 100) : '';
    } catch (Throwable $_) { return ''; }
}

/** le nom de l'époque et celui d'aujourd'hui : [place, now] */
function cv_names(array $pl, string $former, ?int $year, array $formerNames): array
{
    $name = $pl[0];
    if ($former !== '' && mb_strtolower($former) !== mb_strtolower($name)) { return [mb_substr($former, 0, 100), $name]; } // l'ancien nom noté sur l'événement
    if ($year !== null && $formerNames) { // un ancien nom du lieu, en usage à cette date
        $best = null; foreach ($formerNames as [$y, $n]) { if ($y > 0 && $y <= $year + 10) { $best = $n; } }
        if ($best !== null && mb_strtolower($best) !== mb_strtolower($name)) { return [$best, $name]; }
    }
    $now = cv_now_name($pl); // le lieu porte encore son ancien nom dans la base : la commune d'aujourd'hui entre parenthèses
    return [$name, $now];
}

/** les voyages d'une personne : ses événements situés, dans l'ordre ; null si la fiche ne se montre pas */
function cv_route(PDO $pdo, int $pid, array $hidden): ?array
{
    if ($pid <= 0 || isset($hidden[$pid])) { return null; }
    $me = $pdo->prepare('SELECT id, first_name, last_name FROM persons WHERE id=?'); $me->execute([$pid]); $p = $me->fetch();
    if (!$p) { return null; }
    $fams = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?'); $fams->execute([$pid, $pid]);
    $famIds = []; // les événements du couple, sauf avec un conjoint vivant ou à la fiche confidentielle (ses lieux ne sortent pas)
    foreach ($fams->fetchAll() as $f) { $other = (int) $f['partner1_id'] === $pid ? (int) $f['partner2_id'] : (int) $f['partner1_id']; if ($other > 0 && isset($hidden[$other])) { continue; } $famIds[] = (int) $f['id']; }
    $famIn = implode(',', $famIds) ?: '0';
    $fp = cv_has_col($pdo, 'events', 'former_place_name') ? "TRIM(COALESCE(e.former_place_name,''))" : "''";
    $pc = cv_has_col($pdo, 'events', 'precise_lat') ? 'e.precise_lat, e.precise_lon' : 'NULL AS precise_lat, NULL AS precise_lon';
    $q = $pdo->prepare("SELECT e.date_text, e.year, e.sort_date, e.place_id, $fp AS former, $pc, t.label, t.gedcom_tag, t.slug FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.place_id IS NOT NULL AND ((e.scope='person' AND e.person_id=?) OR (e.scope='family' AND e.family_id IN ($famIn)))
        ORDER BY COALESCE(NULLIF(e.sort_date,''), printf('%04d', COALESCE(e.year, 9999))), e.id LIMIT " . CV_MAX_STEPS);
    $q->execute([$pid]); $rows = $q->fetchAll();
    $places = cv_places($pdo, array_column($rows, 'place_id'));
    $former = cv_former_names($pdo, array_column($rows, 'place_id'));
    $steps = [];
    foreach ($rows as $r) {
        $pl = $places[(int) $r['place_id']] ?? null; if (!$pl) { continue; }
        $lat = is_numeric($r['precise_lat']) ? round((float) $r['precise_lat'], 5) : $pl[1]; $lon = is_numeric($r['precise_lon']) ? round((float) $r['precise_lon'], 5) : $pl[2];
        $year = $r['year'] === null ? null : (int) $r['year'];
        [$name, $now] = cv_names($pl, (string) $r['former'], $year, $former[(int) $r['place_id']] ?? []);
        $steps[] = ['date' => mb_substr(trim((string) ($r['date_text'] ?: ($r['year'] ?? ''))), 0, 60), 'year' => $year, 'tag' => mb_substr((string) $r['gedcom_tag'], 0, 12),
            'kind' => mb_substr(trim((string) $r['label']), 0, 60), 'slug' => mb_substr((string) ($r['slug'] ?? ''), 0, 40), 'place' => $name, 'now' => $now, 'lat' => $lat, 'lon' => $lon];
    }
    return ['name' => trim(trim((string) $p['first_name']) . ' ' . mb_strtoupper(trim((string) $p['last_name']))), 'steps' => $steps];
}

/** 🚗 les lieux d'une personne et de ses ancêtres (tournée de visites) : les plus fréquents d'abord */
function cv_tour_places(PDO $pdo, array $q, array $hidden): array
{
    $root = dgn_root($pdo, cp2_int($q, 'person', 0, 0, PHP_INT_MAX));
    if (!$root || isset($hidden[$root])) { throw new RuntimeException('Choisis une personne qui se montre ici (pas une personne vivante ni une fiche confidentielle).'); }
    $gens = cp2_int($q, 'gens', 3, 0, 12);
    $ids = $gens > 0 ? array_keys(cp2_pop($pdo, 'anc', $root, $gens) ?? []) : [];
    $ids[] = $root;
    $ids = array_values(array_filter(array_unique(array_map('intval', $ids)), static fn($x) => $x > 0 && !isset($hidden[$x])));
    $count = []; $hid = implode(',', array_map('intval', array_keys($hidden))) ?: '0';
    foreach (array_chunk($ids, 400) as $chunk) {
        $in = implode(',', $chunk);
        $sql = "SELECT e.place_id FROM events e WHERE e.place_id IS NOT NULL AND e.scope='person' AND e.person_id IN ($in)
            UNION ALL SELECT e.place_id FROM events e JOIN families f ON f.id=e.family_id WHERE e.place_id IS NOT NULL AND e.scope='family' AND (f.partner1_id IN ($in) OR f.partner2_id IN ($in))
              AND COALESCE(f.partner1_id,0) NOT IN ($hid) AND COALESCE(f.partner2_id,0) NOT IN ($hid)"; // pas les lieux d'un couple avec un vivant ou une fiche confidentielle
        foreach ($pdo->query($sql) as $r) { $count[(int) $r['place_id']] = ($count[(int) $r['place_id']] ?? 0) + 1; }
    }
    arsort($count);
    $places = cv_places($pdo, array_keys($count)); $out = [];
    foreach ($count as $id => $n) {
        $pl = $places[$id] ?? null; if (!$pl || $pl[1] === null) { continue; }
        $out[] = ['name' => $pl[0], 'now' => cv_now_name($pl), 'lat' => $pl[1], 'lon' => $pl[2], 'n' => $n];
        if (count($out) >= 60) { break; }
    }
    return ['places' => $out, 'root' => cp_people($pdo, [$root])[$root] ?? ''];
}

/** le point d'entrée : api.php?action=carte_voyage */
function cv_data(PDO $pdo, array $q): array
{
    $hidden = cp_hidden($pdo);
    $what = (string) ($q['what'] ?? '');
    if ($what === 'person') {
        $raw = is_scalar($q['ids'] ?? '') ? (string) ($q['ids'] ?? '') : '';
        $ids = array_slice(array_values(array_unique(array_filter(array_map('intval', explode(',', $raw))))), 0, 2);
        if (!$ids) { $ids = [dgn_root($pdo, 0)]; }
        $routes = []; $skipped = 0;
        foreach ($ids as $id) { $r = cv_route($pdo, $id, $hidden); if ($r === null) { $skipped++; continue; } $routes[] = $r; }
        return ['routes' => $routes, 'skipped' => $skipped];
    }
    if ($what === 'places') { return cv_tour_places($pdo, $q, $hidden); }
    throw new RuntimeException('Demande inconnue.');
}
