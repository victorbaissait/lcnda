<?php
declare(strict_types=1);

/**
 * LCNDA — 🎞 Studio d'animation : les données des scènes de assets/js/heritage-anim-scenes16.js (32 sortes : voyage, cortège, village,
 * jour de la naissance, machine à remonter le temps, puzzle de la preuve, album, photo de groupe, carte postale, voix, prix, ADN, arbre 3D,
 * générique, film muet, sommaire, recherche en accéléré, musée, recensement, prénoms, blason, soldat, succession, mosaïque, mariage,
 * veillée, prénom transmis, valise, trouvailles de l'année, mur d'enquête, faire-part, bande-annonce du livre).
 *
 *   GET api.php?action=as16_data&kind=…&…  les données d'UNE scène d'après sa RECETTE (la personne, l'album, le dossier, la carte…) :
 *                                          jamais gardées dans la scène, relues à l'ouverture du Studio et par « ↻ Refaire avec les données ».
 *   GET api.php?action=as16_pick&what=…    les choix possibles d'un réglage (albums, dossiers de preuve, cartes postales…) : {id, name}.
 *
 * Règles : lecture seule (un GET n'écrit jamais : aucune table créée ici ; une table absente = rien). Jamais un vivant ni une fiche
 * confidentielle (cp_hidden : la règle « Pour partager » de l'app), ni leurs photos, ni leurs lettres, ni leurs cartes postales. Seule
 * exception, la règle des bandeaux nom : sur une photo de groupe, une personne vivante (pas confidentielle) a son NOM seul ; en mode
 * consultation ou pour un appareil invité, une photo où figure un vivant ou une fiche confidentielle n'est pas montrée du tout.
 * Les trouvailles et la rétrospective de l'année : les vivants seulement comptés (comme l'affiche des Trésors). Aucun appel en ligne ;
 * la météo vient des fichiers installés de la Météo d'autrefois (lib/meteo.php), sinon « météo non connue ».
 * Essai : tests/test-anim-scenes16.js.
 */

require_once __DIR__ . '/cartes_plus.php';

const AS16_KINDS = ['voyage', 'cortege', 'village', 'naissance', 'timemachine', 'preuve', 'album', 'groupphoto', 'postcard', 'voix', 'adn', 'tree3d',
    'credits', 'recherche', 'musee', 'recensement', 'prenoms', 'blason', 'soldat', 'succession', 'mosaique', 'mariage', 'veillee', 'prenomtransmis', 'valise',
    'trouvailles', 'mur', 'fairepart', 'livre'];
const AS16_PICKS = ['albums', 'cases', 'postcards', 'audios', 'groupphotos', 'photos', 'census', 'successions', 'marriages', 'museums', 'soldiers', 'places', 'walls', 'cousinades'];

function as16_kiosk(): bool { return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && (bool) lan_device()); }
function as16_has(PDO $pdo, string $t): bool
{
    static $m = [];
    if (!isset($m[$t])) { $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]); $m[$t] = (bool) $s->fetchColumn(); }
    return $m[$t];
}
function as16_cols(PDO $pdo, string $t): array
{
    static $m = [];
    if (!isset($m[$t])) { $m[$t] = as16_has($pdo, $t) ? array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name') : []; }
    return $m[$t];
}
function as16_int(array $q, string $k, int $def = 0, int $min = 0, int $max = PHP_INT_MAX): int
{
    $v = $q[$k] ?? ''; if (!is_scalar($v) || !preg_match('/^-?\d{1,12}$/', (string) $v)) { return $def; }
    return max($min, min($max, (int) $v));
}
function as16_str($v, int $max = 200): string { return is_scalar($v) ? mb_substr(trim((string) (preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', ' ', (string) $v) ?? '')), 0, $max) : ''; }
/** vivants et fiches confidentielles (règle « Pour partager ») : jamais montrés */
function as16_hidden(PDO $pdo): array { static $h = null; return $h ??= cp_hidden($pdo); }
/** les fiches confidentielles seules (le nom d'un vivant reste permis dans un bandeau nom, jamais celui d'une fiche confidentielle) */
function as16_private(PDO $pdo): array
{
    static $h = null; if ($h !== null) { return $h; }
    $h = []; foreach ($pdo->query('SELECT id FROM persons WHERE COALESCE(is_private,0)=1') as $r) { $h[(int) $r['id']] = true; }
    return $h;
}
function as16_ok(PDO $pdo, int $id): bool { return $id > 0 && !isset(as16_hidden($pdo)[$id]) && !isset(as16_animals($pdo)[$id]); }
function as16_animals(PDO $pdo): array
{
    static $a = null; if ($a !== null) { return $a; }
    $a = []; if (in_array('kind', as16_cols($pdo, 'persons'), true)) { foreach ($pdo->query("SELECT id FROM persons WHERE kind='animal'") as $r) { $a[(int) $r['id']] = true; } }
    return $a;
}
/** enfant → [0 => père, 1 => mère] (lecture seule, sans cache écrit) */
function as16_links(PDO $pdo): array
{
    static $L = null; if ($L !== null) { return $L; }
    $g = []; foreach ($pdo->query('SELECT id, gender FROM persons') as $r) { $g[(int) $r['id']] = (string) $r['gender']; }
    $par = [];
    foreach ($pdo->query('SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id ORDER BY fc.id') as $l) {
        $c = (int) $l['child_id'];
        foreach (['partner1_id', 'partner2_id'] as $col) {
            $p = (int) ($l[$col] ?? 0); if (!$p || $p === $c) { continue; }
            $k = ($g[$p] ?? '') === 'female' ? 1 : (($g[$p] ?? '') === 'male' ? 0 : ($col === 'partner1_id' ? 0 : 1));
            if (isset($par[$c][$k])) { $k = 1 - $k; } if (isset($par[$c][$k])) { continue; }
            $par[$c][$k] = $p;
        }
    }
    return $L = ['parents' => $par, 'gender' => $g];
}
/** la personne de départ : celle demandée (montrable), sinon la fiche de départ, sinon son plus proche ancêtre montrable, sinon la première fiche montrable */
function as16_root(PDO $pdo, array $q): int
{
    $r = as16_int($q, 'pid'); if ($r && as16_ok($pdo, $r)) { return $r; }
    $start = (int) ($pdo->query('SELECT id FROM persons WHERE is_start=1 ORDER BY id LIMIT 1')->fetchColumn() ?: 0);
    if ($start && as16_ok($pdo, $start)) { return $start; }
    if ($start) {
        $L = as16_links($pdo); $queue = [$start];
        for ($i = 0; $i < 200 && $queue; $i++) { $p = array_shift($queue); foreach ([0, 1] as $k) { $pp = $L['parents'][$p][$k] ?? 0; if (!$pp) { continue; } if (as16_ok($pdo, $pp)) { return $pp; } $queue[] = $pp; } }
    }
    foreach ($pdo->query('SELECT id FROM persons ORDER BY id LIMIT 5000') as $x) { if (as16_ok($pdo, (int) $x['id'])) { return (int) $x['id']; } }
    return 0;
}
/** ancêtres : sosa → personne (bornés) */
function as16_sosa(PDO $pdo, int $root, int $gens): array
{
    $L = as16_links($pdo); $out = [1 => $root]; $q = [[1, $root, 1]];
    while ($q && count($out) < 5000) {
        $n = [];
        foreach ($q as [$s, $p, $g]) { if ($g >= $gens) { continue; } foreach ([0, 1] as $k) { $pp = $L['parents'][$p][$k] ?? 0; if ($pp && !in_array($pp, $out, true)) { $out[$s * 2 + $k] = $pp; $n[] = [$s * 2 + $k, $pp, $g + 1]; } } }
        $q = $n;
    }
    return $out;
}
/** les lieux : id → [nom court, lat, lon] (sans position : lat/lon null) */
function as16_places(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids)))); $out = [];
    foreach (array_chunk($ids, 400) as $ch) {
        foreach ($pdo->query('SELECT id, name, latitude, longitude FROM places WHERE id IN (' . implode(',', $ch) . ')') as $p) {
            $la = is_numeric($p['latitude']) ? (float) $p['latitude'] : null; $lo = is_numeric($p['longitude']) ? (float) $p['longitude'] : null;
            if ($la !== null && $lo !== null && abs($la) < 1e-9 && abs($lo) < 1e-9) { $la = $lo = null; }
            $out[(int) $p['id']] = [mb_substr(trim(explode(',', (string) $p['name'])[0]), 0, 80), $la, $lo];
        }
    }
    return $out;
}
/** un lieu de la base retrouvé d'après un texte (« Verdun », « Tulle, Corrèze ») — seulement s'il est placé */
function as16_place_by_name(PDO $pdo, string $t): ?array
{
    $t = trim(explode(',', $t)[0]); if ($t === '') { return null; }
    $s = $pdo->prepare('SELECT id FROM places WHERE (name=? COLLATE NOCASE OR name LIKE ? COLLATE NOCASE) AND latitude IS NOT NULL ORDER BY length(name) LIMIT 1'); $s->execute([$t, $t . ',%']);
    $id = (int) $s->fetchColumn(); if (!$id) { return null; }
    $p = as16_places($pdo, [$id])[$id] ?? null; return $p && $p[1] !== null ? $p : null;
}
/** nom, dates, lieux, métier, sexe de personnes MONTRABLES (les autres sont absentes) */
function as16_people(PDO $pdo, array $ids): array
{
    $ids = array_values(array_filter(array_unique(array_map('intval', $ids)), static fn($i) => as16_ok($pdo, $i))); $out = [];
    $hasOcc = in_array('occupation', as16_cols($pdo, 'persons'), true);
    foreach (array_chunk($ids, 400) as $ch) {
        $in = implode(',', $ch);
        foreach ($pdo->query('SELECT id, first_name, last_name, gender' . ($hasOcc ? ", COALESCE(occupation,'') AS occ" : ", '' AS occ") . ", COALESCE(portrait_media_id,0) AS pm, COALESCE(created_at,'') AS created_at FROM persons WHERE id IN ($in)") as $r) {
            $f = as16_str($r['first_name'], 80); $l = as16_str($r['last_name'], 80);
            $out[(int) $r['id']] = ['id' => (int) $r['id'], 'first' => $f, 'last' => $l, 'name' => trim($f . ' ' . mb_strtoupper($l)) ?: 'Sans nom',
                'g' => $r['gender'] === 'male' ? 'm' : ($r['gender'] === 'female' ? 'f' : 'u'), 'occ' => as16_str($r['occ'], 80), 'by' => null, 'dy' => null, 'bd' => '', 'dd' => '', 'bt' => '', 'dt' => '', 'bp' => 0, 'dp' => 0, 'pm' => (int) $r['pm'], 'created' => (string) $r['created_at']];
        }
        foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag AS tag, e.year, COALESCE(e.sort_date,'') AS sd, COALESCE(e.date_text,'') AS dt, COALESCE(e.place_id,0) AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id
                WHERE e.person_id IN ($in) AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI') ORDER BY (t.gedcom_tag IN ('BIRT','DEAT')) DESC, e.id") as $e) {
            $p = (int) $e['person_id']; if (!isset($out[$p])) { continue; }
            $k = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? 'b' : 'd';
            if ($out[$p][$k . 'y'] === null && $e['year'] !== null) { $out[$p][$k . 'y'] = (int) $e['year']; $out[$p][$k . 't'] = as16_str($e['dt'], 60); if (preg_match('/^\d{4}-\d{2}-\d{2}/', (string) $e['sd'])) { $out[$p][$k . 'd'] = substr((string) $e['sd'], 0, 10); } }
            if (!$out[$p][$k . 'p'] && (int) $e['pl']) { $out[$p][$k . 'p'] = (int) $e['pl']; }
        }
    }
    $need = array_keys(array_filter($out, static fn($p) => $p['occ'] === ''));
    foreach (array_chunk($need, 400) as $ch) {
        foreach ($pdo->query("SELECT e.person_id, COALESCE(NULLIF(TRIM(e.title),''), NULLIF(TRIM(e.description),''), '') AS o FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN (" . implode(',', $ch) . ") AND t.gedcom_tag='OCCU' ORDER BY COALESCE(e.year,9999), e.id") as $r) {
            $p = (int) $r['person_id']; if (isset($out[$p]) && $out[$p]['occ'] === '' && $r['o'] !== '') { $out[$p]['occ'] = as16_str($r['o'], 80); }
        }
    }
    return $out;
}
/** ce qu'une personne devient dans la réponse (rien de plus : pas de numéro de fiche montré, il sert seulement aux liens entre scènes) */
function as16_pub(array $p, array $places = []): array
{
    $pl = static fn($id) => $id && isset($places[$id]) ? $places[$id][0] : '';
    return ['id' => $p['id'], 'name' => $p['name'], 'first' => $p['first'], 'last' => $p['last'], 'g' => $p['g'], 'by' => $p['by'], 'dy' => $p['dy'], 'bt' => $p['bt'], 'dt' => $p['dt'], 'occ' => $p['occ'], 'bplace' => $pl($p['bp']), 'dplace' => $pl($p['dp'])];
}
/** médias : id → true s'il montre (ou est relié à) une personne vivante ou une fiche confidentielle */
function as16_media_private(PDO $pdo, array $ids): array
{
    $ids = array_values(array_unique(array_filter(array_map('intval', $ids)))); if (!$ids) { return []; }
    $H = as16_hidden($pdo); $out = [];
    foreach (array_chunk($ids, 400) as $ch) {
        $in = implode(',', $ch);
        if (as16_has($pdo, 'media_tags')) { foreach ($pdo->query("SELECT media_id, person_id FROM media_tags WHERE media_id IN ($in)") as $r) { if (isset($H[(int) $r['person_id']])) { $out[(int) $r['media_id']] = true; } } }
        foreach ($pdo->query("SELECT ml.media_id, CASE WHEN ml.entity_type='person' THEN ml.entity_id ELSE e.person_id END AS pid FROM media_links ml LEFT JOIN events e ON ml.entity_type='event' AND e.id=ml.entity_id WHERE ml.media_id IN ($in) AND ml.entity_type IN ('person','event')") as $r) {
            if ($r['pid'] !== null && isset($H[(int) $r['pid']])) { $out[(int) $r['media_id']] = true; }
        }
        if (as16_has($pdo, 'persons')) { foreach ($pdo->query("SELECT id, portrait_media_id FROM persons WHERE portrait_media_id IN ($in)") as $r) { if (isset($H[(int) $r['id']])) { $out[(int) $r['portrait_media_id']] = true; } } }
    }
    return $out;
}
function as16_year(string ...$t): ?int { foreach ($t as $x) { if (preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', $x, $m)) { return (int) $m[1]; } } return null; }
function as16_file_ok(string $f): bool { return $f !== '' && strlen($f) < 240 && !str_contains($f, '..') && $f[0] !== '/' && !str_contains($f, '\\') && !preg_match('/[\x00-\x1F<>"]/', $f); }
function as16_media_out(array $m): array
{
    $f = (string) ($m['filename'] ?? ''); $th = (string) ($m['thumbnail'] ?? '');
    return ['id' => (int) $m['id'], 'filename' => as16_file_ok($f) ? $f : '', 'thumb' => as16_file_ok($th) ? $th : (as16_file_ok($f) ? $f : ''), 'title' => as16_str($m['title'] ?? '', 160), 'date' => as16_str($m['date_text'] ?? '', 60),
        'year' => as16_year((string) ($m['date_text'] ?? ''), (string) ($m['title'] ?? ''))];
}
function as16_media_one(PDO $pdo, int $id, bool $imageOnly = true): ?array
{
    if ($id <= 0) { return null; }
    $s = $pdo->prepare('SELECT id, filename, thumbnail, title, date_text, media_type FROM media WHERE id=?'); $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m || ($imageOnly && $m['media_type'] !== 'image') || !empty(as16_media_private($pdo, [$id])[$id])) { return null; }
    $o = as16_media_out($m); return $o['filename'] !== '' ? $o : null;
}
/** la météo du jour (fichiers installés de la Météo d'autrefois), sinon null : « météo non connue » */
function as16_meteo(?float $lat, ?float $lon, string $date): ?array
{
    if ($lat === null || $lon === null || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) { return null; }
    try {
        require_once __DIR__ . '/meteo.php';
        if (!meteo_files()) { return null; }
        $r = meteo_day($lat, $lon, null, $date, null, []);
        if (empty($r['ok']) || empty($r['day'])) { return null; }
        $d = $r['day']; $n = static fn($k) => isset($d[$k]) && is_numeric($d[$k]) ? round((float) $d[$k], 1) : null;
        return ['tn' => $n('tn'), 'tx' => $n('tx'), 'rr' => $n('rr'), 'sn' => $n('sn'), 'nn' => $n('nn'), 'rel' => (string) ($r['reliability'] ?? ''), 'station' => as16_str($r['station']['short'] ?? '', 60)];
    } catch (Throwable $_) { return null; }
}
/** les étapes d'une vie : naissance → résidences, mariages, migrations → décès, avec leur lieu placé */
function as16_life_stops(PDO $pdo, int $pid): array
{
    // les événements du couple : pas avec un conjoint vivant ou à la fiche confidentielle (ses lieux ne sortent pas)
    $fams = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE partner1_id=? OR partner2_id=?'); $fams->execute([$pid, $pid]); $famIds = [];
    foreach ($fams->fetchAll(PDO::FETCH_ASSOC) as $f) { $o = (int) $f['partner1_id'] === $pid ? (int) $f['partner2_id'] : (int) $f['partner1_id']; if ($o > 0 && isset(as16_hidden($pdo)[$o])) { continue; } $famIds[] = (int) $f['id']; }
    $rows = $pdo->prepare("SELECT e.year, COALESCE(e.date_text,'') AS dt, e.place_id, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.place_id IS NOT NULL AND (e.person_id=? OR e.family_id IN (" . (implode(',', $famIds) ?: '0') . ")) ORDER BY COALESCE(e.year,9999), COALESCE(e.sort_date,''), e.id");
    $rows->execute([$pid]); $rows = $rows->fetchAll(PDO::FETCH_ASSOC);
    $P = as16_places($pdo, array_column($rows, 'place_id')); $out = [];
    foreach ($rows as $r) {
        $p = $P[(int) $r['place_id']] ?? null; if (!$p || $p[1] === null) { continue; }
        $last = $out ? $out[count($out) - 1] : null; if ($last && abs($last['lat'] - $p[1]) < 1e-4 && abs($last['lon'] - $p[2]) < 1e-4) { continue; }
        $out[] = ['n' => $p[0], 'lat' => $p[1], 'lon' => $p[2], 'y' => $r['year'] !== null ? (int) $r['year'] : null, 'date' => as16_str($r['dt'], 40), 'tag' => (string) $r['tag']];
        if (count($out) >= 40) { break; }
    }
    return $out;
}

/* ═════════════════════ les données de chaque scène ═════════════════════ */
function as16_data(PDO $pdo, array $q): array
{
    $kind = as16_str($q['kind'] ?? '', 30);
    if (!in_array($kind, AS16_KINDS, true)) { throw new RuntimeException('Sorte de scène inconnue.'); }
    $fn = 'as16_k_' . $kind;
    $out = $fn($pdo, $q);
    $out['kind'] = $kind; $out['kiosk'] = as16_kiosk();
    return $out;
}

/** 🚂 le voyage / 🧳 la route : les étapes de la vie d'une personne */
function as16_k_voyage(PDO $pdo, array $q): array
{
    $pid = as16_root($pdo, $q); $who = $pid ? (as16_people($pdo, [$pid])[$pid] ?? null) : null;
    return ['stops' => $who ? as16_life_stops($pdo, $pid) : [], 'who' => $who ? as16_pub($who) : null];
}
/** 🚶 le cortège : la lignée directe (côté du père, de la mère, ou en alternant), de l'ancêtre le plus ancien à la personne */
function as16_k_cortege(PDO $pdo, array $q): array
{
    $pid = as16_root($pdo, $q); $side = in_array($q['side'] ?? '', ['pat', 'mat', 'alt'], true) ? (string) $q['side'] : 'pat';
    $gens = as16_int($q, 'gens', 8, 2, 20); $L = as16_links($pdo); $line = $pid ? [$pid] : []; $p = $pid;
    for ($i = 1; $p && $i < $gens; $i++) { $k = $side === 'mat' ? 1 : ($side === 'alt' ? $i % 2 : 0); $pp = $L['parents'][$p][$k] ?? ($L['parents'][$p][1 - $k] ?? 0); if (!$pp) { break; } $line[] = $pp; $p = $pp; }
    $P = as16_people($pdo, $line); $pl = as16_places($pdo, array_merge(array_column($P, 'bp'), array_column($P, 'dp')));
    $rows = []; foreach (array_reverse($line) as $id) { if (isset($P[$id])) { $rows[] = as16_pub($P[$id], $pl); } }
    return ['line' => $rows, 'hiddenCount' => count($line) - count($rows)];
}
/** 🏘 le village : les foyers des recensements d'un lieu (sinon les résidences notées), année après année ; aucun nom */
function as16_k_village(PDO $pdo, array $q): array
{
    $place = as16_int($q, 'place'); $years = []; $from = 'census';
    if (as16_has($pdo, 'census_records')) {
        if (!$place) { $place = (int) ($pdo->query('SELECT place_id FROM census_records WHERE place_id IS NOT NULL GROUP BY place_id ORDER BY count(*) DESC, place_id LIMIT 1')->fetchColumn() ?: 0); }
        if ($place) {
            $s = $pdo->prepare("SELECT r.year, COALESCE(r.address,'') AS addr, (SELECT count(*) FROM census_members m WHERE m.census_id=r.id) AS n FROM census_records r WHERE r.place_id=? AND r.year>0 ORDER BY r.year, r.id");
            $s->execute([$place]);
            foreach ($s as $r) { $years[(int) $r['year']][] = ['addr' => as16_str($r['addr'], 80), 'n' => max(1, (int) $r['n'])]; }
        }
    }
    if (!$years) {
        $from = 'residence';
        if (!$place) { $place = (int) ($pdo->query("SELECT e.place_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('RESI','CENS') AND e.place_id IS NOT NULL GROUP BY e.place_id ORDER BY count(*) DESC, e.place_id LIMIT 1")->fetchColumn() ?: 0); }
        if ($place) {
            $s = $pdo->prepare("SELECT e.person_id, e.family_id, e.year, COALESCE(e.address,'') AS addr FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('RESI','CENS') AND e.place_id=? AND e.year IS NOT NULL ORDER BY e.year, e.id");
            $s->execute([$place]); $by = [];
            foreach ($s as $r) { $pp = (int) $r['person_id']; if ($pp && !as16_ok($pdo, $pp)) { continue; } $dec = intdiv((int) $r['year'], 10) * 10; $a = as16_str($r['addr'], 80); $k = $a !== '' ? 'a:' . $a : 'f:' . ((int) $r['family_id'] ?: $pp); $by[$dec][$k] = ($by[$dec][$k] ?? 0) + 1; }
            foreach ($by as $y => $h) { foreach ($h as $k => $n) { $years[$y][] = ['addr' => str_starts_with((string) $k, 'a:') ? substr((string) $k, 2) : '', 'n' => $n]; } }
        }
    }
    ksort($years);
    $pl = $place ? (as16_places($pdo, [$place])[$place] ?? null) : null;
    $out = []; foreach ($years as $y => $h) { $out[] = ['year' => $y, 'houses' => array_slice($h, 0, 300), 'pop' => array_sum(array_column($h, 'n'))]; }
    return ['place' => $pl ? $pl[0] : '', 'years' => $out, 'from' => $from];
}
/** 🌗 le jour de la naissance : la date, le lieu, la météo connue */
function as16_k_naissance(PDO $pdo, array $q): array
{
    $pid = as16_root($pdo, $q); $p = $pid ? (as16_people($pdo, [$pid])[$pid] ?? null) : null;
    if (!$p) { return ['who' => null]; }
    $pl = $p['bp'] ? (as16_places($pdo, [$p['bp']])[$p['bp']] ?? null) : null;
    return ['who' => as16_pub($p, $pl ? [$p['bp'] => $pl] : []), 'date' => $p['bd'], 'lat' => $pl[1] ?? null, 'lon' => $pl[2] ?? null, 'meteo' => as16_meteo($pl[1] ?? null, $pl[2] ?? null, $p['bd'])];
}
/** 🕰 la machine à remonter le temps : des photos datées (montrables), de la plus récente à l'année de l'ancêtre, puis sa carte */
function as16_k_timemachine(PDO $pdo, array $q): array
{
    $pid = as16_root($pdo, $q); $p = $pid ? (as16_people($pdo, [$pid])[$pid] ?? null) : null;
    $target = $p['by'] ?? as16_int($q, 'year', 1850, 1000, 2100);
    $rows = $pdo->query("SELECT id, filename, thumbnail, title, date_text FROM media WHERE media_type='image' AND COALESCE(filename,'')<>'' ORDER BY id DESC LIMIT 4000")->fetchAll(PDO::FETCH_ASSOC);
    $cands = []; foreach ($rows as $m) { $o = as16_media_out($m); if ($o['year'] && $o['year'] >= $target - 10 && $o['filename'] !== '') { $cands[] = $o; } }
    $priv = as16_media_private($pdo, array_column($cands, 'id'));
    $cands = array_values(array_filter($cands, static fn($m) => empty($priv[$m['id']])));
    usort($cands, static fn($a, $b) => $b['year'] <=> $a['year'] ?: $a['id'] <=> $b['id']);
    $max = as16_int($q, 'max', 24, 2, 80); $pick = []; $seen = [];
    foreach ($cands as $m) { $k = intdiv($m['year'], 5); if (isset($seen[$k])) { continue; } $seen[$k] = true; $pick[] = $m; if (count($pick) >= $max) { break; } }
    $pl = $p ? as16_places($pdo, [$p['bp'], $p['dp']]) : [];
    return ['who' => $p ? as16_pub($p, $pl) : null, 'target' => $target, 'now' => (int) date('Y'), 'photos' => $pick, 'portrait' => $p ? as16_media_one($pdo, $p['pm']) : null];
}
/** 🧩 le puzzle de la preuve : un dossier de preuve (lib/preuve.php), ses pièces, sa conclusion */
function as16_k_preuve(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'proof_cases')) { return ['case' => null]; }
    $id = as16_int($q, 'case'); $c = null;
    foreach ($pdo->query("SELECT * FROM proof_cases WHERE COALESCE(deleted_at,'')=''" . ($id ? ' AND id=' . $id : '') . " ORDER BY (conclusion<>'') DESC, id DESC") as $r) { if (as16_ok($pdo, (int) $r['person_id']) && (!(int) $r['related_id'] || as16_ok($pdo, (int) $r['related_id']))) { $c = $r; break; } }
    if (!$c) { return ['case' => null]; }
    $P = as16_people($pdo, [(int) $c['person_id'], (int) $c['related_id']]);
    $items = $pdo->prepare("SELECT * FROM proof_items WHERE case_id=? AND COALESCE(deleted_at,'')='' ORDER BY position, id"); $items->execute([(int) $c['id']]);
    $its = [];
    foreach ($items->fetchAll(PDO::FETCH_ASSOC) as $it) {
        $label = as16_str($it['text'], 240); $media = null;
        if ($it['ref_kind'] === 'media') { $media = as16_media_one($pdo, (int) $it['ref_id']); }
        if ($it['ref_kind'] === 'source' && (int) $it['ref_id'] && $label === '') { $s = $pdo->prepare('SELECT title FROM sources WHERE id=?'); $s->execute([(int) $it['ref_id']]); $label = as16_str($s->fetchColumn() ?: '', 200); }
        if ($it['ref_kind'] === 'event' && (int) $it['ref_id']) {
            $s = $pdo->prepare("SELECT e.person_id, COALESCE(t.label, t.gedcom_tag) AS l, COALESCE(e.date_text,'') AS d FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.id=?"); $s->execute([(int) $it['ref_id']]); $e = $s->fetch(PDO::FETCH_ASSOC);
            if ($e && $e['person_id'] && !as16_ok($pdo, (int) $e['person_id'])) { continue; } if ($e && $label === '') { $label = as16_str($e['l'] . ' ' . $e['d'], 200); }
        }
        $its[] = ['kind' => ['for' => 'for', 'against' => 'against', 'conflict' => 'against', 'research' => 'neutral'][$it['kind']] ?? 'neutral', 'text' => $label !== '' ? $label : '…', 'evidence' => as16_str($it['evidence'], 30), 'quality' => as16_str($it['quality'], 30), 'media' => $media];
    }
    return ['case' => ['question' => as16_str($c['question'], 300), 'conclusion' => as16_str($c['conclusion'], 600), 'certainty' => as16_str($c['certainty'], 20), 'who' => $P[(int) $c['person_id']]['name'] ?? '', 'related' => $P[(int) $c['related_id']]['name'] ?? '', 'items' => array_slice($its, 0, 24)]];
}
/** 📖 l'album : ses photos et leurs légendes (album confidentiel : jamais ; photo d'un vivant : jamais) */
function as16_k_album(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'photo_album_items')) { return ['album' => null]; }
    $id = as16_int($q, 'album'); $a = null;
    foreach ($pdo->query('SELECT * FROM photo_albums WHERE COALESCE(is_private,0)=0' . ($id ? ' AND id=' . $id : '') . ' ORDER BY id') as $r) { $a = $r; break; }
    if (!$a) { return ['album' => null]; }
    $s = $pdo->prepare('SELECT i.caption, m.id, m.filename, m.thumbnail, m.title, m.date_text, m.media_type FROM photo_album_items i JOIN media m ON m.id=i.media_id WHERE i.album_id=? ORDER BY i.position, i.id'); $s->execute([(int) $a['id']]);
    $rows = array_values(array_filter($s->fetchAll(PDO::FETCH_ASSOC), static fn($r) => $r['media_type'] === 'image')); $priv = as16_media_private($pdo, array_column($rows, 'id'));
    $pages = [];
    foreach ($rows as $r) { if (!empty($priv[(int) $r['id']])) { continue; } $o = as16_media_out($r); if ($o['filename'] === '') { continue; } $o['caption'] = as16_str($r['caption'], 200) ?: $o['title']; $pages[] = $o; if (count($pages) >= 60) { break; } }
    return ['album' => ['title' => as16_str($a['title'], 120), 'dates' => as16_str($a['date_text'], 60), 'photos' => $pages, 'hidden' => count($rows) - count($pages)]];
}
/** 🖼 la photo de groupe : les visages DÉJÀ nommés (media_tags), aucune détection ; vivant : le nom seul ; confidentielle : pas la photo */
function as16_k_groupphoto(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'media_tags')) { return ['photo' => null]; }
    $id = as16_int($q, 'media'); $PR = as16_private($pdo); $H = as16_hidden($pdo); $kiosk = as16_kiosk();
    $ok = static function (int $mid) use ($pdo, $PR, $H, $kiosk): bool {
        $t = $pdo->prepare("SELECT person_id FROM media_tags WHERE media_id=? AND COALESCE(tag_type,'person')='person'"); $t->execute([$mid]);
        foreach ($t->fetchAll(PDO::FETCH_COLUMN) as $p) { if (isset($PR[(int) $p]) || ($kiosk && isset($H[(int) $p]))) { return false; } }
        return !($kiosk && !empty(as16_media_private($pdo, [$mid])[$mid]));
    };
    if (!$id) { foreach ($pdo->query("SELECT t.media_id FROM media_tags t JOIN media m ON m.id=t.media_id WHERE m.media_type='image' AND t.w>0 AND t.h>0 GROUP BY t.media_id ORDER BY count(*) DESC, t.media_id LIMIT 100") as $r) { if ($ok((int) $r['media_id'])) { $id = (int) $r['media_id']; break; } } }
    if (!$id || !$ok($id)) { return ['photo' => null]; }
    $s = $pdo->prepare("SELECT id, filename, thumbnail, title, date_text FROM media WHERE id=? AND media_type='image'"); $s->execute([$id]); $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m) { return ['photo' => null]; }
    $t = $pdo->prepare("SELECT person_id, x, y, w, h FROM media_tags WHERE media_id=? AND COALESCE(tag_type,'person')='person' AND w>0 AND h>0 ORDER BY x, id"); $t->execute([$id]); $tags = $t->fetchAll(PDO::FETCH_ASSOC);
    $ids = array_map(static fn($x) => (int) $x['person_id'], $tags); $pub = as16_people($pdo, $ids); $names = [];
    foreach (array_chunk(array_values(array_unique($ids)), 400) as $ch) { foreach ($pdo->query('SELECT id, first_name, last_name FROM persons WHERE id IN (' . implode(',', $ch) . ')') as $r) { $names[(int) $r['id']] = trim(as16_str($r['first_name'], 80) . ' ' . mb_strtoupper(as16_str($r['last_name'], 80))); } }
    $faces = [];
    foreach ($tags as $tg) {
        $p = (int) $tg['person_id']; $k = max((float) $tg['x'], (float) $tg['w'], (float) $tg['y'], (float) $tg['h']) > 1.5 ? 100.0 : 1.0; $living = !isset($pub[$p]);
        $faces[] = ['x' => (float) $tg['x'] / $k, 'y' => (float) $tg['y'] / $k, 'w' => (float) $tg['w'] / $k, 'h' => (float) $tg['h'] / $k, 'name' => $names[$p] ?? '', 'living' => $living,
            'dates' => $living ? '' : trim((string) ($pub[$p]['by'] ?? '') . ($pub[$p]['dy'] ? '–' . $pub[$p]['dy'] : '')), 'occ' => $living ? '' : ($pub[$p]['occ'] ?? '')];
    }
    return ['photo' => as16_media_out($m), 'faces' => $faces];
}
/** 📮 la carte postale : recto, verso, texte, de qui à qui (ni carte d'un vivant, ni d'une fiche confidentielle) */
function as16_k_postcard(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'postcards')) { return ['card' => null]; }
    $id = as16_int($q, 'card'); $card = null;
    foreach ($pdo->query('SELECT * FROM postcards' . ($id ? ' WHERE id=' . $id : '') . ' ORDER BY (writer_person_id IS NOT NULL) DESC, id') as $c) {
        if (($c['writer_person_id'] && !as16_ok($pdo, (int) $c['writer_person_id'])) || ($c['recipient_person_id'] && !as16_ok($pdo, (int) $c['recipient_person_id']))) { continue; }
        if (array_filter(as16_media_private($pdo, array_filter([(int) $c['media_id'], (int) $c['verso_media_id']])))) { continue; }
        $card = $c; break;
    }
    if (!$card) { return ['card' => null]; }
    $txt = static function (int $mid) use ($pdo): string { if (!$mid) { return ''; } $s = $pdo->prepare('SELECT transcription FROM media WHERE id=?'); $s->execute([$mid]); return as16_str($s->fetchColumn() ?: '', 900); };
    $P = as16_people($pdo, [(int) $card['writer_person_id'], (int) $card['recipient_person_id']]);
    $wr = $P[(int) $card['writer_person_id']] ?? null; $re = $P[(int) $card['recipient_person_id']] ?? null;
    $from = null; if ($card['place_id']) { $x = as16_places($pdo, [(int) $card['place_id']])[(int) $card['place_id']] ?? null; if ($x && $x[1] !== null) { $from = $x; } }
    if (!$from && is_numeric($card['view_lat']) && is_numeric($card['view_lon'])) { $from = ['', (float) $card['view_lat'], (float) $card['view_lon']]; }
    $addr = (string) $card['recipient_address']; $to = null;
    foreach (array_reverse(array_map('trim', preg_split('/[,\n]/u', $addr) ?: [])) as $part) { $part = trim((string) preg_replace('/^\d{4,5}\s*/', '', $part)); if ($part !== '' && ($to = as16_place_by_name($pdo, $part))) { break; } }
    if (!$to && $re) { $st = as16_life_stops($pdo, $re['id']); $sy = as16_year((string) $card['sent_date']) ?? 9999; $ok = array_values(array_filter($st, static fn($x) => $x['y'] === null || $x['y'] <= $sy)); $l = $ok ? $ok[count($ok) - 1] : ($st ? $st[count($st) - 1] : null); if ($l) { $to = [$l['n'], $l['lat'], $l['lon']]; } }
    $verso = as16_media_one($pdo, (int) $card['verso_media_id']);
    return ['card' => ['title' => as16_str($card['title'], 160), 'date' => as16_str($card['sent_date'] ?: $card['postmark'], 60), 'publisher' => as16_str($card['publisher'], 80),
        'recto' => as16_media_one($pdo, (int) $card['media_id']), 'verso' => $verso, 'text' => $txt((int) $card['verso_media_id']) ?: ($txt((int) $card['media_id']) ?: as16_str($card['notes'], 400)),
        'writer' => $wr['name'] ?? as16_str($card['writer_text'], 80), 'recipient' => $re['name'] ?? as16_str($card['recipient_text'], 80),
        'from' => $from ? ['n' => $from[0], 'lat' => $from[1], 'lon' => $from[2]] : null, 'to' => $to ? ['n' => $to[0], 'lat' => $to[1], 'lon' => $to[2]] : null]];
}
/** 🎙 la voix sur la photo : un son, sa transcription (lignes horodatées du Studio son, sinon le texte du média), une photo */
function as16_k_voix(PDO $pdo, array $q): array
{
    $aid = as16_int($q, 'audio');
    $where = "media_type IN ('audio','sound') OR lower(filename) GLOB '*.mp3' OR lower(filename) GLOB '*.ogg' OR lower(filename) GLOB '*.m4a' OR lower(filename) GLOB '*.wav' OR lower(filename) GLOB '*.webm'";
    $a = null;
    foreach ($pdo->query("SELECT id, filename, title, date_text, transcription FROM media WHERE ($where)" . ($aid ? ' AND id=' . $aid : '') . " ORDER BY (COALESCE(transcription,'')<>'') DESC, id DESC LIMIT 60") as $m) { if (empty(as16_media_private($pdo, [(int) $m['id']])[(int) $m['id']])) { $a = $m; break; } }
    if (!$a) { return ['audio' => null]; }
    $lines = [];
    if (as16_has($pdo, 'audio_transcripts')) {
        $s = $pdo->prepare('SELECT lines_json FROM audio_transcripts WHERE media_id=? ORDER BY (filename=?) DESC LIMIT 1'); $s->execute([(int) $a['id'], (string) $a['filename']]);
        $j = json_decode((string) ($s->fetchColumn() ?: '[]'), true);
        if (is_array($j)) { foreach (array_slice($j, 0, 400) as $l) { if (!is_array($l)) { continue; } $t = as16_str($l['text'] ?? ($l['t'] ?? ''), 400); $st = $l['start'] ?? ($l['s'] ?? ($l['time'] ?? ($l['at'] ?? null))); if ($t !== '' && is_numeric($st)) { $lines[] = ['t' => round((float) $st, 2), 'text' => $t]; } } }
    }
    return ['audio' => ['id' => (int) $a['id'], 'filename' => as16_file_ok((string) $a['filename']) ? (string) $a['filename'] : '', 'title' => as16_str($a['title'], 160), 'date' => as16_str($a['date_text'], 60)],
        'lines' => $lines, 'text' => as16_str($a['transcription'], 3000), 'photo' => as16_media_one($pdo, as16_int($q, 'photo'))];
}
/** les ancêtres d'une personne par numéro Sosa (montrables seulement), pour l'ADN, l'arbre en 3D, la veillée, la recherche */
function as16_ancestors(PDO $pdo, array $q, int $defGens, int $maxGens): array
{
    $pid = as16_root($pdo, $q); $gens = as16_int($q, 'gens', $defGens, 2, $maxGens);
    $map = $pid ? as16_sosa($pdo, $pid, $gens) : []; $P = as16_people($pdo, array_values($map));
    $rows = []; foreach ($map as $s => $id) { if (isset($P[$id])) { $rows[] = ['s' => $s] + as16_pub($P[$id]) + ['created' => substr($P[$id]['created'], 0, 10)]; } }
    return [$pid, $gens, $rows, count($map) - count($rows)];
}
function as16_k_adn(PDO $pdo, array $q): array { [$pid, $g, $rows, $miss] = as16_ancestors($pdo, $q, 5, 8); return ['gens' => $g, 'rows' => $rows, 'hiddenCount' => $miss]; }
function as16_k_tree3d(PDO $pdo, array $q): array { [$pid, $g, $rows, $miss] = as16_ancestors($pdo, $q, 5, 8); return ['gens' => $g, 'rows' => $rows, 'hiddenCount' => $miss]; }
/** 🕯 la veillée : les ancêtres décédés seulement ; « de respect » (déporté, fusillé, victime…) marqué mem */
function as16_k_veillee(PDO $pdo, array $q): array
{
    [$pid, $g, $rows, $miss] = as16_ancestors($pdo, $q, 5, 9);
    $resp = [];
    foreach (['sources_ouvertes_2.php' => 'so2_respect_ids', 'sources_ouvertes_5.php' => 'so5_respect_ids', 'sources_ouvertes_7.php' => 'so7_respect_ids'] as $f => $fn) {
        try { if (!function_exists($fn) && is_file(__DIR__ . '/' . $f)) { require_once __DIR__ . '/' . $f; } if (function_exists($fn)) { $resp += $fn($pdo); } } catch (Throwable $_) {}
    }
    $st = $pdo->prepare("SELECT living_status FROM persons WHERE id=?"); $out = [];
    foreach ($rows as $r) { $st->execute([$r['id']]); if ($st->fetchColumn() === 'living') { continue; } $r['mem'] = isset($resp[$r['id']]) ? 1 : 0; $out[] = $r; }
    return ['gens' => $g, 'rows' => $out, 'hiddenCount' => $miss + count($rows) - count($out)];
}
/** ⏩ ma recherche en accéléré : l'ordre où chaque ancêtre a été ajouté (ou sa première source, si elle est plus tardive) */
function as16_k_recherche(PDO $pdo, array $q): array
{
    [$pid, $g, $rows, $miss] = as16_ancestors($pdo, $q, 6, 9);
    if (($q['order'] ?? '') === 'source' && as16_has($pdo, 'source_links') && in_array('created_at', as16_cols($pdo, 'sources'), true)) {
        $first = [];
        foreach (array_chunk(array_column($rows, 'id'), 400) as $ch) { foreach ($pdo->query("SELECT l.entity_id AS p, MIN(s.created_at) AS d FROM source_links l JOIN sources s ON s.id=l.source_record_id WHERE l.entity_type='person' AND l.entity_id IN (" . implode(',', $ch) . ') GROUP BY l.entity_id') as $r) { $first[(int) $r['p']] = substr((string) $r['d'], 0, 10); } }
        foreach ($rows as &$r) { if (!empty($first[$r['id']]) && $first[$r['id']] > $r['created']) { $r['created'] = $first[$r['id']]; } } unset($r);
    }
    return ['gens' => $g, 'rows' => $rows, 'hiddenCount' => $miss];
}
/** 🎞 le générique de fin : les personnes du film (montrables), leurs sources, les archives */
function as16_k_credits(PDO $pdo, array $q): array
{
    $ids = array_slice(array_values(array_filter(array_map('intval', explode(',', as16_str($q['pids'] ?? '', 4000))))), 0, 300);
    if (!$ids || as16_int($q, 'root') === 1) { $r = as16_root($pdo, $q); if ($r) { $ids = array_values(array_unique(array_merge($ids, array_values(as16_sosa($pdo, $r, 4))))); } } // + les ancêtres de la personne de départ (scènes du film sans personne choisie)
    $P = as16_people($pdo, $ids); $src = []; $arch = [];
    if ($P && as16_has($pdo, 'source_links')) {
        $in = implode(',', array_keys($P));
        foreach ($pdo->query("SELECT DISTINCT s.title, COALESCE(s.agency,'') AS ag FROM source_links l JOIN sources s ON s.id=l.source_record_id
            WHERE (l.entity_type='person' AND l.entity_id IN ($in)) OR (l.entity_type='event' AND l.entity_id IN (SELECT id FROM events WHERE person_id IN ($in))) LIMIT 400") as $r) {
            $t = as16_str($r['title'], 140); if ($t !== '') { $src[$t] = true; } $a = as16_str($r['ag'], 120); if ($a !== '') { $arch[$a] = true; }
        }
    }
    $names = array_values(array_map(static fn($p) => ['name' => $p['name'], 'by' => $p['by'], 'dy' => $p['dy']], $P));
    usort($names, static fn($a, $b) => ($a['by'] ?? 9999) <=> ($b['by'] ?? 9999) ?: strcmp($a['name'], $b['name']));
    return ['people' => $names, 'sources' => array_slice(array_keys($src), 0, 80), 'archives' => array_slice(array_keys($arch), 0, 40), 'hiddenCount' => count($ids) - count($P)];
}
/** 🏛 la visite du musée : les salles (étages), leurs objets et cartels ; rien qui touche un vivant ou une fiche confidentielle */
function as16_k_musee(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'museum_items')) { return ['museum' => null]; }
    $id = as16_int($q, 'museum') ?: (int) ($pdo->query('SELECT id FROM museums WHERE imported=0 ORDER BY id LIMIT 1')->fetchColumn() ?: 0);
    $s = $pdo->prepare('SELECT id, title FROM museums WHERE id=?'); $s->execute([$id]); $mu = $s->fetch(PDO::FETCH_ASSOC); if (!$mu) { return ['museum' => null]; }
    $rooms = $pdo->prepare('SELECT id, name, settings_json FROM museum_rooms WHERE museum_id=? ORDER BY position, id'); $rooms->execute([$id]);
    $H = as16_hidden($pdo); $out = [];
    foreach ($rooms->fetchAll(PDO::FETCH_ASSOC) as $r) {
        $st = json_decode((string) $r['settings_json'], true) ?: [];
        $it = $pdo->prepare("SELECT i.kind, i.media_id, i.person_id, i.file, i.title, i.cartel, m.filename, m.thumbnail, m.title AS mt, m.date_text FROM museum_items i LEFT JOIN media m ON m.id=i.media_id WHERE i.room_id=? AND i.in_tour=1 AND i.kind IN ('photo','document','artwork','object','map','diagram') ORDER BY i.position, i.id");
        $it->execute([(int) $r['id']]); $rows = $it->fetchAll(PDO::FETCH_ASSOC); $priv = as16_media_private($pdo, array_column($rows, 'media_id')); $items = [];
        foreach ($rows as $x) {
            if (($x['person_id'] && isset($H[(int) $x['person_id']])) || ($x['media_id'] && !empty($priv[(int) $x['media_id']]))) { continue; }
            $f = (string) ($x['file'] ?: ''); $img = $x['filename'] ? as16_media_out(['id' => (int) $x['media_id'], 'filename' => $x['filename'], 'thumbnail' => $x['thumbnail'], 'title' => $x['mt'], 'date_text' => $x['date_text']]) : null;
            $items[] = ['kind' => (string) $x['kind'], 'title' => as16_str($x['title'] ?: $x['mt'], 120), 'cartel' => as16_str($x['cartel'], 240), 'media' => $img, 'url' => !$img && as16_file_ok($f) ? 'media/musee/' . $id . '/' . rawurlencode($f) : ''];
            if (count($items) >= 40) { break; }
        }
        $out[] = ['name' => as16_str($r['name'], 120), 'level' => (int) ($st['level'] ?? 0), 'items' => $items];
    }
    return ['museum' => ['title' => as16_str($mu['title'], 120), 'rooms' => $out]];
}
/** 📋 le recensement qui se remplit : un relevé, ses membres (âge, métier, place dans le foyer) ; un vivant n'a ni nom ni âge */
function as16_k_recensement(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'census_records')) { return ['census' => null]; }
    $id = as16_int($q, 'census') ?: (int) ($pdo->query('SELECT r.id FROM census_records r WHERE (SELECT count(*) FROM census_members m WHERE m.census_id=r.id)>1 ORDER BY r.year, r.id LIMIT 1')->fetchColumn() ?: 0);
    $s = $pdo->prepare('SELECT * FROM census_records WHERE id=?'); $s->execute([$id]); $c = $s->fetch(PDO::FETCH_ASSOC); if (!$c) { return ['census' => null]; }
    $m = $pdo->prepare('SELECT * FROM census_members WHERE census_id=? ORDER BY is_primary DESC, id'); $m->execute([$id]);
    $H = as16_hidden($pdo); $recent = (int) $c['year'] > (int) date('Y') - 100; $rows = [];
    foreach ($m->fetchAll(PDO::FETCH_ASSOC) as $x) {
        $p = (int) ($x['person_id'] ?? 0); $hide = $p ? isset($H[$p]) : $recent;
        $rows[] = ['name' => $hide ? '' : as16_str($x['display_name'], 80), 'age' => $hide ? '' : as16_str($x['age_text'], 20), 'occ' => $hide ? '' : as16_str($x['occupation'], 80), 'pos' => as16_str($x['household_position'], 40), 'born' => $hide ? '' : as16_str($x['birth_place'], 60), 'hidden' => $hide];
        if (count($rows) >= 30) { break; }
    }
    $pl = $c['place_id'] ? (as16_places($pdo, [(int) $c['place_id']])[(int) $c['place_id']] ?? null) : null;
    return ['census' => ['year' => (int) $c['year'], 'place' => $pl[0] ?? '', 'address' => as16_str($c['address'], 120), 'rows' => $rows]];
}
/** 🔤 les prénoms qui pleuvent : les prénoms des naissances, par décennie (montrables seulement) */
function as16_k_prenoms(PDO $pdo, array $q): array
{
    $sex = in_array($q['sex'] ?? '', ['m', 'f'], true) ? $q['sex'] : '';
    $rows = $pdo->query("SELECT p.id, p.first_name, p.gender, MIN(e.year) AS y FROM persons p JOIN events e ON e.person_id=p.id JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM') AND e.year IS NOT NULL GROUP BY p.id")->fetchAll(PDO::FETCH_ASSOC);
    $by = [];
    foreach ($rows as $r) {
        if (!as16_ok($pdo, (int) $r['id'])) { continue; }
        if ($sex && ($sex === 'm') !== ($r['gender'] === 'male')) { continue; }
        $f = preg_split('/[\s-]+/u', trim((string) $r['first_name']))[0] ?? ''; if (mb_strlen($f) < 2) { continue; }
        $f = mb_strtoupper(mb_substr($f, 0, 1)) . mb_strtolower(mb_substr($f, 1, 40));
        $d = intdiv((int) $r['y'], 10) * 10; $by[$d][$f] = ($by[$d][$f] ?? 0) + 1;
    }
    ksort($by); $out = [];
    foreach ($by as $d => $names) { arsort($names); $out[] = ['decade' => $d, 'names' => array_slice($names, 0, 40, true)]; }
    return ['decades' => $out];
}
/** 🛡 le blason qui se construit : les quartiers d'ascendance (comme le tableau de quartiers de l'app) et leurs armoiries */
function as16_k_blason(PDO $pdo, array $q): array
{
    $pid = as16_root($pdo, $q); $g = as16_int($q, 'gens', 3, 2, 4);
    $map = $pid ? as16_sosa($pdo, $pid, $g + 1) : []; $P = as16_people($pdo, array_values($map)); $coats = [];
    if (as16_has($pdo, 'coat_of_arms_people') && $P) {
        $in = implode(',', array_keys($P)); $cid = [];
        foreach ($pdo->query("SELECT cp.person_id, c.id, c.title, c.blazon FROM coat_of_arms_people cp JOIN coats_of_arms c ON c.id=cp.coat_id WHERE cp.person_id IN ($in) ORDER BY cp.id") as $r) { if (!isset($coats[(int) $r['person_id']])) { $coats[(int) $r['person_id']] = ['title' => as16_str($r['title'], 120), 'blazon' => as16_str($r['blazon'], 300), 'img' => '']; $cid[(int) $r['person_id']] = (int) $r['id']; } }
        if ($cid && as16_has($pdo, 'family_collection_media')) {
            $img = [];
            foreach ($pdo->query("SELECT cm.collection_id, m.filename, m.thumbnail FROM family_collection_media cm JOIN media m ON m.id=cm.media_id WHERE cm.collection_type='coat_of_arms' AND cm.collection_id IN (" . implode(',', array_unique($cid)) . ') ORDER BY cm.id') as $r) { $f = (string) ($r['thumbnail'] ?: $r['filename']); if (!isset($img[(int) $r['collection_id']]) && as16_file_ok($f)) { $img[(int) $r['collection_id']] = $f; } }
            foreach ($cid as $p => $c) { $coats[$p]['img'] = $img[$c] ?? ''; }
        }
    }
    $rows = [];
    for ($s = 2 ** $g; $pid && $s < 2 ** ($g + 1); $s++) { $id = (int) ($map[$s] ?? 0); $p = $P[$id] ?? null; $rows[] = ['s' => $s, 'name' => $p['name'] ?? '', 'last' => $p['last'] ?? '', 'dates' => $p ? trim(($p['by'] ?? '') . '–' . ($p['dy'] ?? ''), '–') : '', 'coat' => $p ? ($coats[$id] ?? null) : null]; }
    return ['root' => $P[$pid]['name'] ?? '', 'rootCoat' => $coats[$pid] ?? null, 'gens' => $g, 'rows' => $rows];
}
/** ⚔️ le parcours du soldat : unités, faits du poilu, événements militaires, avec un lieu placé quand la base le connaît */
function as16_k_soldat(PDO $pdo, array $q): array
{
    $pid = as16_int($q, 'pid');
    if (!$pid || !as16_ok($pdo, $pid)) { $pid = 0; if (as16_has($pdo, 'poilu_events')) { foreach ($pdo->query('SELECT person_id FROM poilu_events GROUP BY person_id ORDER BY count(*) DESC, person_id LIMIT 50') as $r) { if (as16_ok($pdo, (int) $r['person_id'])) { $pid = (int) $r['person_id']; break; } } } }
    if (!$pid) { $pid = as16_root($pdo, $q); }
    $who = $pid ? (as16_people($pdo, [$pid])[$pid] ?? null) : null; if (!$who) { return ['who' => null, 'steps' => []]; }
    $steps = [];
    $add = static function (string $date, string $kind, string $label, string $place) use (&$steps, $pdo) {
        $y = as16_year($date); $pl = $place !== '' ? as16_place_by_name($pdo, $place) : null;
        $sort = preg_match('/(\d{4})-(\d{2})-(\d{2})/', $date, $m) ? $m[0] : (preg_match('#(\d{1,2})/(\d{1,2})/(\d{4})#', $date, $m) ? sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]) : ($y ? "$y-00-00" : '9999'));
        $steps[] = ['date' => as16_str($date, 40), 'y' => $y, 'sort' => $sort, 'kind' => as16_str($kind, 30), 'label' => as16_str($label, 160), 'place' => $pl ? $pl[0] : as16_str($place, 60), 'lat' => $pl[1] ?? null, 'lon' => $pl[2] ?? null];
    };
    if (as16_has($pdo, 'poilu_units')) { $s = $pdo->prepare('SELECT * FROM poilu_units WHERE person_id=? ORDER BY position, id'); $s->execute([$pid]); foreach ($s as $u) { $add((string) $u['date_from'], 'unit', (string) $u['unit_name'], ''); } }
    if (as16_has($pdo, 'poilu_events')) { $s = $pdo->prepare('SELECT * FROM poilu_events WHERE person_id=? ORDER BY event_date, id'); $s->execute([$pid]); foreach ($s as $e) { $add((string) $e['event_date'], (string) $e['kind'], trim((string) $e['note']) !== '' ? (string) $e['note'] : (string) $e['kind'], (string) $e['place_text']); } }
    $s = $pdo->prepare("SELECT COALESCE(NULLIF(e.sort_date,''), e.date_text, CAST(e.year AS TEXT), '') AS d, COALESCE(NULLIF(e.title,''), NULLIF(e.description,''), t.gedcom_tag) AS l, COALESCE(p.name,'') AS pl FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.person_id=? AND (t.gedcom_tag IN ('_MILT','MILI','_MILI','_MIL') OR lower(COALESCE(t.slug,'')) LIKE '%milit%')");
    $s->execute([$pid]); foreach ($s as $e) { $add((string) $e['d'], 'mili', (string) $e['l'], (string) $e['pl']); }
    usort($steps, static fn($a, $b) => strcmp($a['sort'], $b['sort']));
    return ['who' => as16_pub($who), 'steps' => array_slice($steps, 0, 40)];
}
/** ⚖️ la succession qui se partage : un acte (lib/successions.php), le défunt, les héritiers et leurs parts */
function as16_k_succession(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'succession_acts')) { return ['act' => null]; }
    $id = as16_int($q, 'act'); $act = null;
    foreach ($pdo->query('SELECT * FROM succession_acts WHERE deleted_at IS NULL' . ($id ? ' AND id=' . $id : '') . ' ORDER BY id DESC') as $a) { $act = $a; break; }
    if (!$act) { return ['act' => null]; }
    $pp = $pdo->prepare('SELECT * FROM succession_people WHERE act_id=? ORDER BY position, id'); $pp->execute([(int) $act['id']]); $people = $pp->fetchAll(PDO::FETCH_ASSOC);
    $P = as16_people($pdo, array_column($people, 'person_id')); $deceased = ''; $heirs = []; $hidden = 0;
    foreach ($people as $x) {
        $p = (int) $x['person_id']; $role = mb_strtolower((string) $x['role']);
        $name = $p ? ($P[$p]['name'] ?? '') : as16_str($x['txt'], 80);
        if ($p && !isset($P[$p])) { $hidden++; }
        if (preg_match('/d[ée]funt|de cujus|décéd/u', $role) || $x['zone'] === 'deceased') { $deceased = $name !== '' ? $name : $deceased; continue; }
        if ($x['zone'] === 'heir' || preg_match('/h[ée]riti|l[ée]gatair|enfant|fils|fille|veuve|veuf|conjoint|donataire/u', $role)) { $heirs[(int) $x['id']] = ['key' => $p ? (string) $p : 'txt:' . (string) $x['txt'], 'pid' => $p, 'name' => $name !== '' ? $name : '—', 'role' => as16_str($x['role'], 40), 'share' => 0.0, 'goods' => []]; }
    }
    $gs = $pdo->prepare('SELECT * FROM succession_goods WHERE act_id=? ORDER BY position, id'); $gs->execute([(int) $act['id']]); $goods = []; $tot = 0.0;
    foreach ($gs->fetchAll(PDO::FETCH_ASSOC) as $g) {
        $to = json_decode((string) $g['to_json'], true); $to = is_array($to) ? array_values(array_filter(array_map(static fn($v) => is_scalar($v) ? (string) $v : '', $to))) : []; // les clés de lib/successions.php : « 12 » (fiche) ou « txt:Nom »
        $val = is_numeric($g['value_amount']) ? (float) $g['value_amount'] : null; $goods[] = ['label' => as16_str($g['label'], 120), 'value' => $val, 'unit' => as16_str($g['value_unit'], 20), 'share' => as16_str($g['share_text'], 40)];
        $keys = []; foreach ($heirs as $k => $h) { if (in_array($h['key'], $to, true)) { $keys[] = $k; } }
        if ($val !== null && $keys) { foreach ($keys as $k) { $heirs[$k]['share'] += $val / count($keys); $heirs[$k]['goods'][] = as16_str($g['label'], 60); } $tot += $val; }
    }
    $heirs = array_values($heirs);
    foreach ($heirs as &$h) { $h['share'] = $tot > 0 ? $h['share'] / $tot : 1 / max(1, count($heirs)); unset($h['pid'], $h['key']); } unset($h);
    return ['act' => ['title' => as16_str($act['title'], 160), 'date' => as16_str($act['date_text'], 60), 'deceased' => $deceased, 'heirs' => array_slice($heirs, 0, 16), 'goods' => array_slice($goods, 0, 30),
        'total' => array_sum(array_map(static fn($g) => $g['value'] ?? 0, $goods)), 'unit' => $goods[0]['unit'] ?? '', 'hiddenCount' => $hidden, 'equal' => $tot <= 0]];
}
/** 🖼 le portrait en mosaïque : le portrait d'un ancêtre (montrable) et les vignettes des photos montrables */
function as16_k_mosaique(PDO $pdo, array $q): array
{
    $pid = as16_root($pdo, $q); $p = $pid ? (as16_people($pdo, [$pid])[$pid] ?? null) : null;
    $target = as16_media_one($pdo, as16_int($q, 'media')) ?? ($p ? as16_media_one($pdo, $p['pm']) : null);
    $max = as16_int($q, 'tiles', 300, 20, 600);
    $rows = $pdo->query("SELECT id, filename, thumbnail, title, date_text FROM media WHERE media_type='image' AND COALESCE(filename,'')<>'' ORDER BY id LIMIT 3000")->fetchAll(PDO::FETCH_ASSOC);
    $priv = as16_media_private($pdo, array_column($rows, 'id')); $tiles = [];
    foreach ($rows as $m) { if (!empty($priv[(int) $m['id']])) { continue; } $o = as16_media_out($m); if ($o['thumb'] === '') { continue; } $tiles[] = ['id' => $o['id'], 'thumb' => $o['thumb']]; if (count($tiles) >= $max) { break; } }
    return ['who' => $p ? as16_pub($p) : null, 'target' => $target, 'tiles' => $tiles];
}
/** 💒 le jour du mariage : l'acte, l'heure, les témoins (montrables), les signatures, la météo connue */
function as16_k_mariage(PDO $pdo, array $q): array
{
    $eid = as16_int($q, 'event'); $root = as16_int($q, 'pid');
    $cols = as16_cols($pdo, 'events'); $hasT = in_array('event_time', $cols, true); $hasS = in_array('signed1', $cols, true); $ev = null;
    $order = $root && !$eid ? '(f.partner1_id=' . $root . ' OR f.partner2_id=' . $root . ') DESC, ' : '';
    foreach ($pdo->query("SELECT e.*, f.partner1_id, f.partner2_id FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE t.gedcom_tag='MARR'" . ($eid ? ' AND e.id=' . $eid : '') . " ORDER BY {$order}e.year, e.id LIMIT 400") as $r) {
        if (as16_ok($pdo, (int) $r['partner1_id']) && as16_ok($pdo, (int) $r['partner2_id'])) { $ev = $r; break; }
    }
    if (!$ev) { return ['wedding' => null]; }
    $P = as16_people($pdo, [(int) $ev['partner1_id'], (int) $ev['partner2_id']]); $wit = []; $hid = 0;
    if (as16_has($pdo, 'event_witnesses')) {
        $wc = as16_cols($pdo, 'event_witnesses'); $s = $pdo->prepare('SELECT person_id, note' . (in_array('signed', $wc, true) ? ', signed' : ', NULL AS signed') . ' FROM event_witnesses WHERE event_id=? ORDER BY position, id'); $s->execute([(int) $ev['id']]);
        $ws = $s->fetchAll(PDO::FETCH_ASSOC); $WP = as16_people($pdo, array_column($ws, 'person_id'));
        foreach ($ws as $w) { $p = $WP[(int) $w['person_id']] ?? null; if (!$p) { $hid++; continue; } $wit[] = ['name' => $p['name'], 'role' => as16_str($w['note'], 60), 'signed' => $w['signed'] === null ? null : (int) $w['signed'], 'occ' => $p['occ']]; }
    }
    $pl = $ev['place_id'] ? (as16_places($pdo, [(int) $ev['place_id']])[(int) $ev['place_id']] ?? null) : null;
    $date = preg_match('/^\d{4}-\d{2}-\d{2}/', (string) ($ev['sort_date'] ?? '')) ? substr((string) $ev['sort_date'], 0, 10) : '';
    $sp = static fn($id, $k) => isset($P[$id]) ? ['name' => $P[$id]['name'], 'occ' => $P[$id]['occ'], 'signed' => $hasS && $ev[$k] !== null ? (int) $ev[$k] : null] : null;
    return ['wedding' => ['date' => $date, 'dateText' => as16_str($ev['date_text'], 60), 'year' => $ev['year'] !== null ? (int) $ev['year'] : null, 'time' => $hasT ? as16_str($ev['event_time'] ?? '', 10) : '',
        'place' => $pl[0] ?? '', 'a' => $sp((int) $ev['partner1_id'], 'signed1'), 'b' => $sp((int) $ev['partner2_id'], 'signed2'), 'witnesses' => array_slice($wit, 0, 12), 'hiddenCount' => $hid, 'meteo' => as16_meteo($pl[1] ?? null, $pl[2] ?? null, $date)]];
}
/** 🎀 le prénom transmis : parrains et marraines dont le filleul a reçu le prénom, en chaînes de relais (comme le diagramme godnames) */
function as16_k_prenomtransmis(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'event_witnesses')) { return ['chains' => []]; }
    $rows = $pdo->query("SELECT ew.person_id AS gp, e.person_id AS gc, TRIM(COALESCE(ew.note,'')) AS note FROM event_witnesses ew JOIN events e ON e.id=ew.event_id JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') ORDER BY e.year, ew.id LIMIT 8000")->fetchAll(PDO::FETCH_ASSOC);
    $pairs = []; $ids = [];
    foreach ($rows as $r) { $low = mb_strtolower((string) $r['note']); if (!str_contains($low, 'parrain') && !str_contains($low, 'marraine')) { continue; } $pairs[] = [(int) $r['gp'], (int) $r['gc'], str_contains($low, 'marraine') ? 'marraine' : 'parrain']; $ids[(int) $r['gp']] = 1; $ids[(int) $r['gc']] = 1; }
    $P = as16_people($pdo, array_keys($ids)); $first = static fn($p) => mb_strtolower(preg_split('/[\s-]+/u', $p['first'])[0] ?? '');
    $next = []; $hasPrev = [];
    foreach ($pairs as [$gp, $gc, $role]) { if (!isset($P[$gp], $P[$gc])) { continue; } $f = $first($P[$gp]); if ($f === '' || $f !== $first($P[$gc])) { continue; } $next[$gp][] = [$gc, $role]; $hasPrev[$gc] = true; }
    $want = mb_strtolower(as16_str($q['name'] ?? '', 40)); $chains = [];
    foreach ($next as $start => $_) {
        if (isset($hasPrev[$start])) { continue; }
        $f = $first($P[$start]); if ($want !== '' && $f !== $want) { continue; }
        $chain = [['name' => $P[$start]['name'], 'by' => $P[$start]['by'], 'role' => '']]; $cur = $start; $seen = [$start => 1];
        while (isset($next[$cur]) && count($chain) < 12) { [$c, $role] = $next[$cur][0]; if (isset($seen[$c])) { break; } $seen[$c] = 1; $chain[] = ['name' => $P[$c]['name'], 'by' => $P[$c]['by'], 'role' => $role]; $cur = $c; }
        $chains[] = ['first' => mb_convert_case($f, MB_CASE_TITLE), 'links' => $chain];
    }
    usort($chains, static fn($a, $b) => count($b['links']) <=> count($a['links']) ?: strcmp($a['first'], $b['first']));
    return ['chains' => array_slice($chains, 0, 12)];
}
/** 🧳 la valise de l'émigrant : des objets de famille (avec leur photo montrable) et la route d'une vie */
function as16_k_valise(PDO $pdo, array $q): array
{
    $pid = as16_root($pdo, $q); $who = $pid ? (as16_people($pdo, [$pid])[$pid] ?? null) : null; $objs = [];
    if (as16_has($pdo, 'family_objects')) {
        $hasCm = as16_has($pdo, 'family_collection_media');
        foreach ($pdo->query('SELECT o.id, o.title, o.kind, o.holder_person_id' . ($hasCm ? ", (SELECT m.id FROM family_collection_media cm JOIN media m ON m.id=cm.media_id WHERE cm.collection_type='family_object' AND cm.collection_id=o.id AND m.media_type='image' ORDER BY cm.position, cm.id LIMIT 1) AS mid" : ', NULL AS mid') . ' FROM family_objects o ORDER BY (o.holder_person_id=' . (int) $pid . ') DESC, o.id LIMIT 80') as $o) {
            if ($o['holder_person_id'] && !as16_ok($pdo, (int) $o['holder_person_id'])) { continue; }
            $m = $o['mid'] ? as16_media_one($pdo, (int) $o['mid']) : null; if ($o['mid'] && !$m) { continue; }
            $objs[] = ['title' => as16_str($o['title'], 80), 'kind' => as16_str($o['kind'], 40), 'media' => $m];
            if (count($objs) >= as16_int($q, 'max', 8, 1, 20)) { break; }
        }
    }
    return ['who' => $who ? as16_pub($who) : null, 'objects' => $objs, 'stops' => $who ? as16_life_stops($pdo, $pid) : []];
}
/** 🎁 mes trouvailles de l'année (+ la rétrospective) : comme les affiches des Trésors — les vivants seulement comptés */
function as16_k_trouvailles(PDO $pdo, array $q): array
{
    $y = as16_int($q, 'year', (int) date('Y'), 1900, 2200); $H = as16_hidden($pdo);
    $s = $pdo->prepare("SELECT id FROM persons WHERE substr(COALESCE(updated_at,''),1,4)=? ORDER BY updated_at"); $s->execute([(string) $y]); $ids = array_map('intval', $s->fetchAll(PDO::FETCH_COLUMN));
    $an = as16_animals($pdo); $ids = array_values(array_filter($ids, static fn($i) => !isset($an[$i])));
    $P = as16_people($pdo, $ids); $named = array_values(array_map(static fn($p) => ['name' => $p['name'], 'by' => $p['by'], 'dy' => $p['dy'], 'month' => 0], $P));
    $mo = $pdo->prepare('SELECT id, substr(updated_at,6,2) AS m FROM persons WHERE id=?'); foreach ($named as $i => $n) { $mo->execute([array_keys($P)[$i]]); $named[$i]['month'] = (int) ($mo->fetch(PDO::FETCH_ASSOC)['m'] ?? 0); }
    $best = null; foreach ($named as $n) { if ($n['by'] !== null && (!$best || $n['by'] < $best['by'])) { $best = $n; } }
    $visits = [];
    if (as16_has($pdo, 'archive_visit_plans')) { $v = $pdo->prepare("SELECT archive_center, title, visit_date FROM archive_visit_plans WHERE substr(visit_date,1,4)=? ORDER BY visit_date"); $v->execute([(string) $y]); foreach ($v as $r) { $visits[] = as16_str($r['archive_center'] ?: $r['title'], 100); } }
    $cnt = ['BIRT' => 0, 'MARR' => 0, 'DEAT' => 0];
    $e = $pdo->prepare("SELECT t.gedcom_tag, count(*) FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.year=? AND t.gedcom_tag IN ('BIRT','MARR','DEAT') GROUP BY t.gedcom_tag"); $e->execute([$y]);
    foreach ($e->fetchAll(PDO::FETCH_NUM) as [$t, $n]) { $cnt[$t] = (int) $n; }
    return ['year' => $y, 'touched' => count($ids), 'named' => array_slice($named, 0, 60), 'hiddenCount' => count($ids) - count($P), 'best' => $best, 'visits' => array_values(array_unique(array_filter($visits))), 'events' => $cnt];
}
/** 🕵️ le mur d'enquête : les fiches épinglées et les fils rouges, dans l'ordre où ils ont été tirés (enquête d'une personne montrable) */
function as16_k_mur(PDO $pdo, array $q): array
{
    if (!as16_has($pdo, 'investigation_extras') || !in_array('perso', as16_cols($pdo, 'investigation_extras'), true)) { return ['wall' => null]; }
    $id = as16_int($q, 'inv');
    foreach ($pdo->query("SELECT x.investigation_id AS id, x.perso, i.title, i.person_id FROM investigation_extras x JOIN investigations i ON i.id=x.investigation_id WHERE x.perso LIKE '%\"wall\"%'" . ($id ? ' AND i.id=' . $id : '') . ' ORDER BY i.id DESC LIMIT 100') as $r) {
        if (!as16_ok($pdo, (int) $r['person_id'])) { continue; }
        $p = json_decode((string) $r['perso'], true); $w = $p['bx']['wall'] ?? null; if (!is_array($w) || empty($w['cards'])) { continue; }
        $cards = []; foreach (array_slice((array) $w['cards'], 0, 40) as $c) { if (!is_array($c)) { continue; } $cards[] = ['id' => as16_str($c['id'] ?? '', 40), 't' => as16_str($c['t'] ?? '', 120), 'c' => preg_match('/^#[0-9a-f]{6}$/i', (string) ($c['c'] ?? '')) ? (string) $c['c'] : '', 'x' => (float) ($c['x'] ?? 0), 'y' => (float) ($c['y'] ?? 0)]; }
        $ids = array_column($cards, 'id'); $links = [];
        foreach ((array) ($w['links'] ?? []) as $l) { if (is_array($l) && in_array((string) ($l['a'] ?? ''), $ids, true) && in_array((string) ($l['b'] ?? ''), $ids, true)) { $links[] = ['a' => (string) $l['a'], 'b' => (string) $l['b'], 't' => as16_str($l['t'] ?? ($l['label'] ?? ''), 60)]; } }
        return ['wall' => ['title' => as16_str($r['title'], 160), 'cards' => $cards, 'links' => array_slice($links, 0, 80)]];
    }
    return ['wall' => null];
}
/** 💌 le faire-part animé : les champs d'un faire-part de naissance, de mariage ou de cousinade, tirés de la base (montrables seulement) */
function as16_k_fairepart(PDO $pdo, array $q): array
{
    $k = in_array($q['fp'] ?? '', ['naissance', 'mariage', 'cousinade'], true) ? (string) $q['fp'] : 'naissance';
    if ($k === 'cousinade') {
        if (!as16_has($pdo, 'cousinades')) { return ['fp' => $k, 'fields' => null]; }
        $id = as16_int($q, 'cous'); $c = null;
        foreach ($pdo->query('SELECT * FROM cousinades WHERE deleted_at IS NULL' . ($id ? ' AND id=' . $id : '') . ' ORDER BY id DESC') as $r) { $c = $r; break; }
        if (!$c) { return ['fp' => $k, 'fields' => null]; }
        $A = as16_people($pdo, [(int) $c['ancestor_id'], (int) $c['ancestor2_id']]); $pl = $c['place_id'] ? (as16_places($pdo, [(int) $c['place_id']])[(int) $c['place_id']][0] ?? '') : as16_str($c['place_text'], 80);
        return ['fp' => $k, 'fields' => ['intro' => 'Grande cousinade', 'name' => as16_str($c['title'], 120), 'date' => trim(as16_str($c['date_text'], 60) . ($pl !== '' ? ' · ' . $pl : '')), 'detail' => implode(' & ', array_column($A, 'name')), 'family' => '']];
    }
    if ($k === 'mariage') {
        $w = as16_k_mariage($pdo, $q)['wedding'];
        return ['fp' => $k, 'fields' => $w ? ['intro' => 'ont la joie de vous faire part de leur mariage', 'name' => ($w['a']['name'] ?? '') . ' & ' . ($w['b']['name'] ?? ''), 'date' => trim(($w['dateText'] ?: (string) $w['year']) . ($w['place'] !== '' ? ' · ' . $w['place'] : '')), 'detail' => '', 'family' => ''] : null];
    }
    $pid = as16_root($pdo, $q); $p = $pid ? (as16_people($pdo, [$pid])[$pid] ?? null) : null;
    if (!$p) { return ['fp' => $k, 'fields' => null]; }
    $L = as16_links($pdo); $par = as16_people($pdo, array_values($L['parents'][$pid] ?? [])); $pl = $p['bp'] ? (as16_places($pdo, [$p['bp']])[$p['bp']][0] ?? '') : '';
    return ['fp' => $k, 'fields' => ['intro' => 'Nous avons la joie de vous annoncer la naissance de', 'name' => $p['first'] ?: $p['name'], 'date' => trim(($p['bt'] ?: (string) $p['by']) . ($pl !== '' ? ' · ' . $pl : '')), 'detail' => '', 'family' => implode(' et ', array_column($par, 'name'))]];
}
/** 📚 la bande-annonce du livre de famille : le titre, les chapitres (les parties du 📖 Livre de famille), quelques pages de fiches et leurs portraits */
function as16_k_livre(PDO $pdo, array $q): array
{
    [$pid, $g, $rows] = as16_ancestors($pdo, $q, 4, 6);
    $pages = []; foreach (array_slice($rows, 0, 16) as $r) { $P = as16_people($pdo, [$r['id']])[$r['id']] ?? null; $pages[] = ['name' => $r['name'], 'by' => $r['by'], 'dy' => $r['dy'], 'occ' => $r['occ'], 'place' => $r['bplace'], 'portrait' => $P ? as16_media_one($pdo, $P['pm']) : null]; }
    $root = $rows[0] ?? null; $places = []; foreach ($rows as $r) { if ($r['bplace'] !== '') { $places[$r['bplace']] = true; } }
    $years = array_filter(array_merge(array_column($rows, 'by'), array_column($rows, 'dy')));
    return ['title' => $root ? 'La famille ' . mb_strtoupper($root['last']) : '', 'from' => $years ? min($years) : null, 'to' => $years ? max($years) : null, 'count' => count($rows), 'places' => array_slice(array_keys($places), 0, 12), 'pages' => $pages];
}

/* ═════════════════════ les choix (menus du Studio) ═════════════════════ */
function as16_pick(PDO $pdo, array $q): array
{
    $what = as16_str($q['what'] ?? '', 20); if (!in_array($what, AS16_PICKS, true)) { throw new RuntimeException('Liste inconnue.'); }
    $out = [];
    $mediaRows = static function (string $sql) use ($pdo): array { $rows = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC); $priv = as16_media_private($pdo, array_column($rows, 'id')); return array_values(array_filter($rows, static fn($r) => empty($priv[(int) $r['id']]))); };
    $nm = static fn($t, $f) => as16_str($t !== '' && $t !== null ? $t : basename((string) $f), 120) ?: '—';
    switch ($what) {
        case 'albums': if (as16_has($pdo, 'photo_albums')) { foreach ($pdo->query('SELECT id, title FROM photo_albums WHERE COALESCE(is_private,0)=0 ORDER BY title COLLATE NOCASE LIMIT 200') as $r) { $out[] = ['id' => (int) $r['id'], 'name' => as16_str($r['title'], 120) ?: '—']; } } break;
        case 'cases': if (as16_has($pdo, 'proof_cases')) { foreach ($pdo->query("SELECT id, person_id, related_id, question FROM proof_cases WHERE COALESCE(deleted_at,'')='' ORDER BY id DESC LIMIT 300") as $r) { if (!as16_ok($pdo, (int) $r['person_id']) || ((int) $r['related_id'] && !as16_ok($pdo, (int) $r['related_id']))) { continue; } $out[] = ['id' => (int) $r['id'], 'name' => as16_str($r['question'], 120) ?: '—']; } } break;
        case 'postcards': if (as16_has($pdo, 'postcards')) { foreach ($pdo->query('SELECT id, title, writer_person_id, recipient_person_id, sent_date FROM postcards ORDER BY id DESC LIMIT 300') as $r) { if (($r['writer_person_id'] && !as16_ok($pdo, (int) $r['writer_person_id'])) || ($r['recipient_person_id'] && !as16_ok($pdo, (int) $r['recipient_person_id']))) { continue; } $out[] = ['id' => (int) $r['id'], 'name' => trim(as16_str($r['title'], 100) . ' ' . as16_str($r['sent_date'], 30)) ?: '—']; } } break;
        case 'audios': foreach ($mediaRows("SELECT id, title, filename FROM media WHERE media_type IN ('audio','sound') OR lower(filename) GLOB '*.mp3' OR lower(filename) GLOB '*.ogg' OR lower(filename) GLOB '*.m4a' OR lower(filename) GLOB '*.wav' ORDER BY id DESC LIMIT 300") as $r) { $out[] = ['id' => (int) $r['id'], 'name' => $nm($r['title'], $r['filename'])]; } break;
        case 'photos': foreach ($mediaRows("SELECT id, title, filename FROM media WHERE media_type='image' ORDER BY id DESC LIMIT 400") as $r) { $out[] = ['id' => (int) $r['id'], 'name' => $nm($r['title'], $r['filename'])]; } break;
        case 'groupphotos': if (as16_has($pdo, 'media_tags')) { $PR = as16_private($pdo); $H = as16_hidden($pdo); $k = as16_kiosk(); foreach ($pdo->query("SELECT m.id, m.title, m.filename, group_concat(t.person_id) AS ps, count(*) AS n FROM media_tags t JOIN media m ON m.id=t.media_id WHERE m.media_type='image' AND t.w>0 GROUP BY m.id ORDER BY n DESC LIMIT 200") as $r) { $bad = false; foreach (explode(',', (string) $r['ps']) as $p) { if (isset($PR[(int) $p]) || ($k && isset($H[(int) $p]))) { $bad = true; } } if (!$bad) { $out[] = ['id' => (int) $r['id'], 'name' => $nm($r['title'], $r['filename']) . ' (' . (int) $r['n'] . ')']; } } } break;
        case 'census': if (as16_has($pdo, 'census_records')) { foreach ($pdo->query("SELECT r.id, r.year, COALESCE(p.name,'') AS pl, COALESCE(r.address,'') AS a FROM census_records r LEFT JOIN places p ON p.id=r.place_id ORDER BY r.year, r.id LIMIT 400") as $r) { $out[] = ['id' => (int) $r['id'], 'name' => trim((int) $r['year'] . ' · ' . as16_str($r['pl'], 60) . ' ' . as16_str($r['a'], 60))]; } } break;
        case 'successions': if (as16_has($pdo, 'succession_acts')) { foreach ($pdo->query('SELECT id, title, date_text FROM succession_acts WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 300') as $r) { $out[] = ['id' => (int) $r['id'], 'name' => trim(as16_str($r['title'], 100) . ' ' . as16_str($r['date_text'], 30)) ?: '—']; } } break;
        case 'marriages': foreach ($pdo->query("SELECT e.id, e.year, f.partner1_id AS a, f.partner2_id AS b FROM events e JOIN event_types t ON t.id=e.event_type_id JOIN families f ON f.id=e.family_id WHERE t.gedcom_tag='MARR' ORDER BY e.year, e.id LIMIT 600") as $r) { if (!as16_ok($pdo, (int) $r['a']) || !as16_ok($pdo, (int) $r['b'])) { continue; } $P = as16_people($pdo, [(int) $r['a'], (int) $r['b']]); $out[] = ['id' => (int) $r['id'], 'name' => ($P[(int) $r['a']]['name'] ?? '') . ' & ' . ($P[(int) $r['b']]['name'] ?? '') . ($r['year'] ? ' · ' . (int) $r['year'] : '')]; } break;
        case 'museums': if (as16_has($pdo, 'museums')) { foreach ($pdo->query('SELECT id, title FROM museums ORDER BY id LIMIT 50') as $r) { $out[] = ['id' => (int) $r['id'], 'name' => as16_str($r['title'], 120) ?: '—']; } } break;
        case 'soldiers': if (as16_has($pdo, 'poilu_events') && as16_has($pdo, 'poilu_units')) { $ids = array_map('intval', $pdo->query('SELECT person_id FROM poilu_events UNION SELECT person_id FROM poilu_units')->fetchAll(PDO::FETCH_COLUMN)); foreach (as16_people($pdo, $ids) as $p) { $out[] = ['id' => $p['id'], 'name' => $p['name']]; } } break;
        case 'places': $sql = as16_has($pdo, 'census_records') ? 'SELECT p.id, p.name FROM places p WHERE p.id IN (SELECT place_id FROM census_records UNION SELECT place_id FROM events WHERE place_id IS NOT NULL) ORDER BY p.name LIMIT 300' : 'SELECT p.id, p.name FROM places p WHERE p.id IN (SELECT place_id FROM events WHERE place_id IS NOT NULL) ORDER BY p.name LIMIT 300'; foreach ($pdo->query($sql) as $r) { $out[] = ['id' => (int) $r['id'], 'name' => as16_str($r['name'], 100) ?: '—']; } break;
        case 'walls': if (as16_has($pdo, 'investigation_extras') && in_array('perso', as16_cols($pdo, 'investigation_extras'), true)) { foreach ($pdo->query("SELECT i.id, i.title, i.person_id FROM investigation_extras x JOIN investigations i ON i.id=x.investigation_id WHERE x.perso LIKE '%\"wall\"%' ORDER BY i.id DESC LIMIT 100") as $r) { if (as16_ok($pdo, (int) $r['person_id'])) { $out[] = ['id' => (int) $r['id'], 'name' => as16_str($r['title'], 120) ?: '—']; } } } break;
        case 'cousinades': if (as16_has($pdo, 'cousinades')) { foreach ($pdo->query('SELECT id, title, date_text FROM cousinades WHERE deleted_at IS NULL ORDER BY id DESC LIMIT 100') as $r) { $out[] = ['id' => (int) $r['id'], 'name' => trim(as16_str($r['title'], 100) . ' ' . as16_str($r['date_text'], 30)) ?: '—']; } } break;
    }
    return ['items' => $out];
}
