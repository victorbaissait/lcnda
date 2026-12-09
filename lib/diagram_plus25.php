<?php
declare(strict_types=1);

/**
 * LCNDA — ➕ Diagrammes « plus 25 » (assets/js/heritage-diagram-plus25.js) : ce que anim_people ne donne pas.
 * GET api.php?action=diagram_lot17&what=… (même route que les autres lots ; lecture seule, tout est borné) :
 *  - p25delays  : ⏱ délais des actes — naissance → baptême, décès → inhumation, contrat → mariage (dates au jour près) ;
 *  - p25god     : 🕊 parrains et marraines (event_witnesses dont la note dit parrain / marraine ; event_participants godfather…) ;
 *  - p25mothers : 🕯 les mères et la date de chaque naissance, la date de leur décès (au jour près) ;
 *  - p25dit     : 🏷 les noms « dit » et surnoms (nom de famille « X dit Y », variantes de nom de sorte surnom / dit) ;
 *  - p25sigs    : ✍ les signatures des ancêtres (cadres « signature » des médias, découpés ici en vignette data:) et « a signé » ;
 *  - p25owners  : 🏡 les parcelles du cadastre, leurs propriétaires et les actes reliés ;
 *  - p25quality : ✅ les fiches et ce qu'elles ont (dates, lieux, parents, source, photo) ;
 *  - p25sources : 📚 les sources, leur sorte et leur dépôt ;
 *  - p25cites   : 👥 qui est cité avec qui dans un même acte (personnes de l'événement, participants, témoins) ;
 *  - p25photos  : 📷 qui pose avec qui (personnes identifiées sur une même photo) ;
 *  - p25letters : ✉ les correspondances (Documents) : la fiche rattachée et les correspondants notés ;
 *  - p25dna     : 🧬 les hypothèses ouvertes (sujet, réponses possibles).
 * La règle des exports (df_hidden_people) : une personne vivante ou une fiche confidentielle n'est jamais donnée ; un acte, une photo ou une
 * lettre qui en parle perd seulement cette personne (son nom complet écrit ailleurs devient « Personne vivante »). Jamais un numéro de fiche
 * montré : ref (« person:N ») sert seulement à rouvrir la fiche, hors mode consultation.
 */

require_once __DIR__ . '/dates_feter.php'; // df_hidden_people

const DP25_WHAT = ['p25delays', 'p25god', 'p25mothers', 'p25dit', 'p25sigs', 'p25owners', 'p25quality', 'p25sources', 'p25cites', 'p25photos', 'p25letters', 'p25dna'];
const DP25_MAX = 4000;

function dp25_hid(PDO $pdo): array { static $h = null; return $h ??= df_hidden_people($pdo); }

function dp25_has(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}

function dp25_col(PDO $pdo, string $t, string $c): bool
{
    if (!dp25_has($pdo, $t)) { return false; }
    return in_array($c, $pdo->query('PRAGMA table_info(' . $t . ')')->fetchAll(PDO::FETCH_COLUMN, 1), true);
}

/** les personnes montrables : [id => [name, g (m/f/u), by]] (ni vivant, ni fiche confidentielle) */
function dp25_people(PDO $pdo): array
{
    static $out = null; if ($out !== null) { return $out; }
    $hid = dp25_hid($pdo); $out = []; $by = [];
    foreach ($pdo->query("SELECT e.person_id, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') GROUP BY e.person_id") as $r) { $by[(int) $r['person_id']] = (int) $r['y']; }
    foreach ($pdo->query("SELECT id, first_name, last_name, gender FROM persons") as $p) {
        $id = (int) $p['id']; if (isset($hid[$id])) { continue; }
        $n = trim(trim((string) $p['first_name']) . ' ' . mb_strtoupper(trim((string) $p['last_name'])));
        $out[$id] = ['name' => mb_substr($n !== '' ? $n : 'Sans nom', 0, 120), 'g' => $p['gender'] === 'male' ? 'm' : ($p['gender'] === 'female' ? 'f' : 'u'), 'by' => $by[$id] ?? null];
    }
    // deux homonymes : l'année de naissance les distingue
    $cnt = []; foreach ($out as $p) { $cnt[$p['name']] = ($cnt[$p['name']] ?? 0) + 1; }
    foreach ($out as &$p) { if ($cnt[$p['name']] > 1 && $p['by']) { $p['name'] .= ' (' . $p['by'] . ')'; } }
    unset($p);
    return $out;
}

/** les parents : [enfant => [père, mère]] (premier foyer, biologique d'abord) et les foyers [famille => [p1, p2]] */
function dp25_parents(PDO $pdo): array
{
    static $out = null; if ($out !== null) { return $out; }
    $g = []; foreach ($pdo->query('SELECT id, gender FROM persons') as $r) { $g[(int) $r['id']] = (string) $r['gender']; }
    $out = [];
    foreach ($pdo->query("SELECT fc.child_id, f.partner1_id, f.partner2_id FROM family_children fc JOIN families f ON f.id=fc.family_id ORDER BY (fc.relation_to_partner1='biological') DESC, fc.id") as $r) {
        $c = (int) $r['child_id']; if (isset($out[$c])) { continue; }
        $fa = null; $mo = null;
        foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $x) { if (!$x) { continue; } if (($g[$x] ?? '') === 'female') { $mo = $x; } else { $fa ??= $x; } }
        $out[$c] = [$fa, $mo];
    }
    return $out;
}

/** une date au jour près (« 1784-05-07 ») depuis sort_date ou la date écrite ; null sinon */
function dp25_day(?string $sort, ?string $text): ?string
{
    $s = trim((string) $sort);
    if (preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $s, $m) && checkdate((int) $m[2], (int) $m[3], (int) $m[1])) { return "$m[1]-$m[2]-$m[3]"; }
    $t = trim((string) $text); if ($t === '' || !function_exists('cal_parse_date')) { return null; }
    if (preg_match('/\b(vers|avant|après|apres|entre|abt|bef|aft|est|cal|bet)\b/i', $t)) { return null; } // une date approchée ne donne pas de délai
    $d = cal_parse_date($t);
    if (!$d || !$d[1] || !$d[2] || !empty($d[3])) { return null; }
    return sprintf('%04d-%02d-%02d', $d[0], $d[1], $d[2]);
}

/** les événements par personne et par famille : [[scope, id, tag, jour, année, event id]] */
function dp25_events(PDO $pdo, array $tags): array
{
    $in = implode(',', array_map(static fn($t) => $pdo->quote($t), $tags)); $out = [];
    foreach ($pdo->query("SELECT e.id, e.person_id, e.family_id, e.year, e.sort_date, e.date_text, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ($in) ORDER BY e.id") as $e) {
        $out[] = [$e['person_id'] !== null ? 'p' : 'f', (int) ($e['person_id'] ?? $e['family_id']), (string) $e['tag'], dp25_day($e['sort_date'], $e['date_text']), $e['year'] !== null ? (int) $e['year'] : null, (int) $e['id']];
    }
    return $out;
}

function diagram_plus25_data(PDO $pdo, string $what, array $q): array
{
    if (!in_array($what, DP25_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    if (($q['root'] ?? '') !== '' && !preg_match('/^\d{1,9}$/', (string) $q['root'])) { throw new LcndaBadInput('Valeur incorrecte : root.'); }
    return match ($what) {
        'p25delays' => dp25_delays($pdo), 'p25god' => dp25_god($pdo), 'p25mothers' => dp25_mothers($pdo), 'p25dit' => dp25_dit($pdo),
        'p25sigs' => dp25_sigs($pdo, (int) ($q['root'] ?? 0)), 'p25owners' => dp25_owners($pdo), 'p25quality' => dp25_quality($pdo, (int) ($q['root'] ?? 0)),
        'p25sources' => dp25_sources($pdo), 'p25cites' => dp25_cites($pdo), 'p25photos' => dp25_photos($pdo), 'p25letters' => dp25_letters($pdo), 'p25dna' => dp25_dna($pdo),
    };
}

/* ⏱ délais : naissance → baptême, décès → inhumation, contrat → mariage */
function dp25_delays(PDO $pdo): array
{
    $P = dp25_people($pdo); $F = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $F[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    $by = [];
    foreach (dp25_events($pdo, ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'MARC', 'MARR']) as [$sc, $id, $tag, $day]) { if ($day !== null) { $by[$sc . $id][$tag] ??= $day; } }
    $rows = [];
    foreach ($by as $k => $d) {
        $sc = $k[0]; $id = (int) substr($k, 1);
        $who = $sc === 'p' ? [$id] : ($F[$id] ?? []); if (!$who || array_filter($who, static fn($x) => !isset($P[$x]))) { continue; } // un vivant ou une fiche confidentielle : rien
        $label = implode(' × ', array_map(static fn($x) => $P[$x]['name'], $who));
        $bapt = $d['BAPM'] ?? $d['CHR'] ?? null;
        if ($sc === 'p' && isset($d['BIRT']) && $bapt) { $rows[] = ['kind' => 'b', 'from' => $d['BIRT'], 'to' => $bapt, 'label' => $label]; }
        if ($sc === 'p' && isset($d['DEAT'], $d['BURI'])) { $rows[] = ['kind' => 'd', 'from' => $d['DEAT'], 'to' => $d['BURI'], 'label' => $label]; }
        if ($sc === 'f' && isset($d['MARC'], $d['MARR'])) { $rows[] = ['kind' => 'm', 'from' => $d['MARC'], 'to' => $d['MARR'], 'label' => $label]; }
        if (count($rows) >= DP25_MAX) { break; }
    }
    return ['rows' => $rows];
}

/* 🕊 parrains et marraines : [enfant, parrain ou marraine, rôle] */
function dp25_god(PDO $pdo): array
{
    $P = dp25_people($pdo); $out = []; $seen = [];
    $add = static function (int $c, int $g, string $role) use (&$out, &$seen, $P) { if ($c === $g || !isset($P[$c], $P[$g]) || isset($seen["$c-$g"])) { return; } $seen["$c-$g"] = true; $out[] = [$c, $g, $role]; };
    if (dp25_has($pdo, 'event_witnesses')) {
        foreach ($pdo->query("SELECT ew.person_id AS g, e.person_id AS c, LOWER(COALESCE(ew.note,'')) AS note FROM event_witnesses ew JOIN events e ON e.id=ew.event_id JOIN event_types t ON t.id=e.event_type_id
            WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND (ew.note LIKE '%parrain%' OR ew.note LIKE '%marraine%') LIMIT 60000") as $r) {
            $add((int) $r['c'], (int) $r['g'], str_contains((string) $r['note'], 'marraine') ? 'f' : 'm');
        }
    }
    if (dp25_has($pdo, 'event_participants')) {
        foreach ($pdo->query("SELECT ep.person_id AS g, e.person_id AS c, ep.role FROM event_participants ep JOIN events e ON e.id=ep.event_id JOIN event_types t ON t.id=e.event_type_id
            WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') AND ep.role IN ('godfather','godmother','godparent') LIMIT 60000") as $r) {
            $add((int) $r['c'], (int) $r['g'], $r['role'] === 'godmother' ? 'f' : ($r['role'] === 'godfather' ? 'm' : (($P[(int) $r['g']]['g'] ?? '') === 'f' ? 'f' : 'm')));
        }
    }
    return ['rows' => array_slice($out, 0, DP25_MAX)];
}

/* 🕯 mères : la date de chaque naissance et la date du décès de la mère */
function dp25_mothers(PDO $pdo): array
{
    $P = dp25_people($pdo); $par = dp25_parents($pdo); $birth = []; $death = []; $mby = [];
    foreach (dp25_events($pdo, ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI']) as [$sc, $id, $tag, $day, $year]) {
        if ($sc !== 'p') { continue; }
        if (in_array($tag, ['BIRT', 'CHR', 'BAPM'], true)) { if ($day !== null && ($tag === 'BIRT' || !isset($birth[$id]))) { $birth[$id] = $day; } if ($year !== null) { $mby[$id] = min($mby[$id] ?? 9999, $year); } }
        elseif ($day !== null && ($tag === 'DEAT' || !isset($death[$id]))) { $death[$id] = $day; }
    }
    $kids = [];
    foreach ($par as $c => [$fa, $mo]) { if ($mo && isset($P[$mo]) && isset($P[$c]) && isset($birth[$c])) { $kids[$mo][] = $c; } }
    $rows = [];
    foreach ($kids as $mo => $list) {
        usort($list, static fn($a, $b) => strcmp($birth[$a], $birth[$b]));
        foreach ($list as $i => $c) {
            $rows[] = ['mother' => $P[$mo]['name'], 'mborn' => isset($mby[$mo]) && $mby[$mo] < 9999 ? (string) $mby[$mo] : '', 'birth' => $birth[$c], 'death' => $death[$mo] ?? '', 'rank' => (string) ($i + 1)];
            if (count($rows) >= DP25_MAX) { break 2; }
        }
    }
    return ['rows' => $rows];
}

/* 🏷 noms « dit » et surnoms */
function dp25_dit(PDO $pdo): array
{
    $P = dp25_people($pdo); $par = dp25_parents($pdo); $dit = [];
    $cut = static function (string $s): array { // « MAZAUD dit LA ROCHE » → [MAZAUD, LA ROCHE]
        return preg_match('/^(.*?)\s+(?:dit|dite|dits|dites|alias|surnommée?)\s+(.+)$/iu', trim($s), $m) ? [trim($m[1]), trim($m[2])] : [trim($s), ''];
    };
    foreach ($pdo->query('SELECT id, last_name, first_name FROM persons') as $p) {
        $id = (int) $p['id']; if (!isset($P[$id])) { continue; }
        [, $d] = $cut((string) $p['last_name']); if ($d === '') { [, $d] = $cut((string) $p['first_name']); }
        if ($d !== '') { $dit[$id] = $d; }
    }
    if (dp25_has($pdo, 'name_variants')) {
        foreach ($pdo->query("SELECT person_id, type, first_name, last_name FROM name_variants ORDER BY position, id") as $v) {
            $id = (int) $v['person_id']; if (!isset($P[$id]) || isset($dit[$id])) { continue; }
            $t = mb_strtolower((string) $v['type']); [, $d] = $cut((string) $v['last_name']);
            if ($d === '' && preg_match('/nick|surnom|dit|aka|alias/u', $t)) { $d = trim((string) $v['last_name']) ?: trim((string) $v['first_name']); }
            if ($d !== '') { $dit[$id] = $d; }
        }
    }
    $rows = [];
    foreach ($dit as $id => $d) {
        [$fa, $mo] = $par[$id] ?? [null, null]; $pp = ($fa && isset($dit[$fa])) ? $fa : (($mo && isset($dit[$mo])) ? $mo : null);
        $rows[] = ['person' => $P[$id]['name'], 'dit' => mb_substr($d, 0, 60), 'parent' => $pp ? $P[$pp]['name'] : '', 'born' => $P[$id]['by'] ? (string) $P[$id]['by'] : ''];
    }
    usort($rows, static fn($a, $b) => ((int) $a['born'] ?: 9999) <=> ((int) $b['born'] ?: 9999));
    return ['rows' => array_slice($rows, 0, DP25_MAX)];
}

/* ✍ signatures des ancêtres (Sosa) : a signé (mariage) et la vignette de la signature (cadre « signature » d'un média) */
function dp25_sigs(PDO $pdo, int $root): array
{
    $P = dp25_people($pdo); $par = dp25_parents($pdo);
    if ($root <= 0) { $root = (int) ($pdo->query('SELECT id FROM persons WHERE is_start=1 ORDER BY id LIMIT 1')->fetchColumn() ?: 0); }
    if ($root <= 0) { return ['rows' => [], 'images' => 0]; }
    $sosa = [1 => $root];
    for ($s = 1; $s < 256; $s++) { $p = $sosa[$s] ?? 0; if (!$p) { continue; } [$fa, $mo] = $par[$p] ?? [null, null]; if ($fa) { $sosa[2 * $s] = $fa; } if ($mo) { $sosa[2 * $s + 1] = $mo; } }
    $hasSign = dp25_col($pdo, 'events', 'signed1'); $hasTags = dp25_col($pdo, 'media_tags', 'tag_type');
    $rows = []; $imgs = 0;
    foreach ($sosa as $s => $id) {
        if (!isset($P[$id])) { continue; }
        $row = ['person' => $P[$id]['name'], 'gen' => (string) ((int) floor(log($s, 2)) + 1), 'year' => '', 'signed' => '', 'image' => ''];
        if ($hasSign) {
            $st = $pdo->prepare("SELECT e.year, e.signed1, e.signed2, f.partner1_id FROM events e JOIN families f ON f.id=e.family_id JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('MARR','MRCI','MRRE') AND (f.partner1_id=? OR f.partner2_id=?) ORDER BY COALESCE(e.year, 9999) LIMIT 1");
            $st->execute([$id, $id]);
            if ($e = $st->fetch()) { $v = (int) $e['partner1_id'] === $id ? $e['signed1'] : $e['signed2']; if ($v !== null) { $row['signed'] = (int) $v ? 'oui' : 'non'; } if ($e['year'] !== null) { $row['year'] = (string) $e['year']; } }
        }
        if ($hasTags && $imgs < 64) {
            $st = $pdo->prepare("SELECT t.x, t.y, t.w, t.h, m.filename, m.thumbnail, m.date_text FROM media_tags t JOIN media m ON m.id=t.media_id WHERE t.tag_type='signature' AND t.person_id=? ORDER BY t.id LIMIT 1");
            $st->execute([$id]);
            if (($t = $st->fetch()) && ($img = dp25_crop($t)) !== '') { $row['image'] = $img; $imgs++; if ($row['signed'] === '') { $row['signed'] = 'oui'; } if ($row['year'] === '' && preg_match('/\b(1[0-9]{3})\b/', (string) $t['date_text'], $m)) { $row['year'] = $m[1]; } }
        }
        $rows[] = $row;
    }
    return ['rows' => $rows, 'images' => $imgs];
}

/** le cadre d'une signature (x, y, w, h en % de l'image) découpé en petite vignette data: (rien ne sort de l'ordinateur) */
function dp25_crop(array $t): string
{
    if (!function_exists('imagecreatefromstring') || !defined('MEDIA_DIR')) { return ''; }
    $name = basename((string) $t['filename']); if ($name === '' || !preg_match('/\.(jpe?g|png|gif|webp)$/i', $name)) { return ''; }
    $path = MEDIA_DIR . '/' . $name; if (!is_file($path) || filesize($path) > 25 * 1024 * 1024) { return ''; }
    $info = @getimagesize($path); if (!is_array($info) || (int) $info[0] * (int) $info[1] > 40000000) { return ''; }
    $im = @imagecreatefromstring((string) file_get_contents($path)); if (!$im) { return ''; }
    $W = imagesx($im); $H = imagesy($im); $k = max((float) $t['x'], (float) $t['y'], (float) $t['w'], (float) $t['h']) <= 1.0001 ? 1.0 : 100.0;
    $x = (int) round((float) $t['x'] / $k * $W); $y = (int) round((float) $t['y'] / $k * $H); $w = (int) round((float) $t['w'] / $k * $W); $h = (int) round((float) $t['h'] / $k * $H);
    $x = max(0, min($W - 1, $x)); $y = max(0, min($H - 1, $y)); $w = max(1, min($W - $x, $w)); $h = max(1, min($H - $y, $h));
    $s = min(1, 240 / max($w, 1), 90 / max($h, 1)); $tw = max(1, (int) round($w * $s)); $th = max(1, (int) round($h * $s));
    $c = imagecreatetruecolor($tw, $th); imagefill($c, 0, 0, imagecolorallocate($c, 255, 255, 255));
    imagecopyresampled($c, $im, 0, 0, $x, $y, $tw, $th, $w, $h);
    ob_start(); imagejpeg($c, null, 80); $bytes = (string) ob_get_clean(); imagedestroy($c); imagedestroy($im);
    return $bytes !== '' && strlen($bytes) < 60000 ? 'data:image/jpeg;base64,' . base64_encode($bytes) : '';
}

/* 🏡 parcelles du cadastre : propriétaires successifs et actes reliés */
function dp25_owners(PDO $pdo): array
{
    if (!dp25_has($pdo, 'cadastre_parcels') || !dp25_has($pdo, 'cadastre_parcel_links')) { return ['rows' => []]; }
    $P = dp25_people($pdo); $hid = dp25_hid($pdo); $rows = [];
    $parcels = [];
    foreach ($pdo->query('SELECT id, commune_name, section, numero, lieu_dit FROM cadastre_parcels ORDER BY id LIMIT 500') as $p) {
        $parcels[(int) $p['id']] = trim(implode(' ', array_filter([trim((string) $p['lieu_dit']) !== '' ? $p['lieu_dit'] : '', trim($p['section'] . ' ' . $p['numero']), $p['commune_name'] !== '' ? '(' . $p['commune_name'] . ')' : ''])));
    }
    $ev = [];
    foreach ($pdo->query('SELECT e.id, e.year, e.person_id, e.family_id, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id') as $e) { $ev[(int) $e['id']] = $e; }
    $acts = [];
    foreach ($pdo->query('SELECT parcel_id, kind, target_id, txt, role, date_from, date_to FROM cadastre_parcel_links ORDER BY parcel_id, sort_order, id') as $l) {
        $pid = (int) $l['parcel_id']; if (!isset($parcels[$pid])) { continue; }
        $y1 = preg_match('/(1[0-9]{3}|20[0-9]{2})/', (string) $l['date_from'], $m) ? $m[1] : ''; $y2 = preg_match('/(1[0-9]{3}|20[0-9]{2})/', (string) $l['date_to'], $m) ? $m[1] : '';
        if ($l['kind'] === 'person') {
            $id = (int) $l['target_id']; if ($id && isset($hid[$id])) { continue; } // un vivant ou une fiche confidentielle : jamais
            $name = $id ? ($P[$id]['name'] ?? '') : mb_substr(trim((string) $l['txt']), 0, 80); if ($name === '') { continue; }
            if (!preg_match('/propri|owner|acqu|hérit|herit|vend|achet|^$/iu', (string) $l['role'])) { continue; } // un occupant, un fermier : pas dans la chaîne
            $rows[] = ['property' => $parcels[$pid], 'owner' => $name, 'from' => $y1, 'to' => $y2, 'act' => ''];
        } elseif ($l['kind'] === 'event' && isset($ev[(int) $l['target_id']])) {
            $e = $ev[(int) $l['target_id']]; if ($e['person_id'] !== null && isset($hid[(int) $e['person_id']])) { continue; }
            $acts[$pid][] = [$y1 ?: (string) ($e['year'] ?? ''), (string) $e['label']];
        } elseif (in_array($l['kind'], ['source', 'media'], true) && trim((string) $l['txt'] . $l['role']) !== '') {
            $acts[$pid][] = [$y1, mb_substr(trim((string) ($l['txt'] ?: $l['role'])), 0, 60)];
        }
    }
    // l'acte le plus proche du début de chaque propriétaire
    foreach ($rows as &$r) {
        $pid = array_search($r['property'], $parcels, true); $best = null;
        foreach ($acts[$pid] ?? [] as [$y, $t]) { if ($y !== '' && $r['from'] !== '' && abs((int) $y - (int) $r['from']) <= 2 && ($best === null)) { $best = $t; } }
        if ($best !== null) { $r['act'] = $best; }
    }
    unset($r);
    return ['rows' => array_slice($rows, 0, DP25_MAX)];
}

/* ✅ qualité des fiches */
function dp25_quality(PDO $pdo, int $root): array
{
    $P = dp25_people($pdo); $par = dp25_parents($pdo); $f = [];
    foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag AS tag, TRIM(COALESCE(e.date_text,'')) AS d, e.place_id FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI')") as $e) {
        $id = (int) $e['person_id']; $b = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? 'b' : 'd';
        if ($e['d'] !== '') { $f[$id][$b . 'd'] = 1; } if ($e['place_id'] !== null) { $f[$id][$b . 'p'] = 1; }
    }
    $src = [];
    if (dp25_has($pdo, 'source_links')) {
        foreach ($pdo->query("SELECT DISTINCT entity_type, entity_id FROM source_links WHERE entity_type IN ('person','event')") as $s) { $src[$s['entity_type'] . (int) $s['entity_id']] = 1; }
        foreach ($pdo->query('SELECT id, person_id FROM events WHERE person_id IS NOT NULL') as $e) { if (isset($src['event' . (int) $e['id']])) { $src['person' . (int) $e['person_id']] = 1; } }
    }
    $photo = [];
    foreach ($pdo->query('SELECT id FROM persons WHERE portrait_media_id IS NOT NULL') as $r) { $photo[(int) $r['id']] = 1; }
    foreach ($pdo->query("SELECT l.entity_id FROM media_links l JOIN media m ON m.id=l.media_id WHERE l.entity_type='person' AND m.media_type='image'") as $r) { $photo[(int) $r['entity_id']] = 1; }
    // l'ordre : les ancêtres de la personne de départ d'abord (Sosa), puis les autres
    if ($root <= 0) { $root = (int) ($pdo->query('SELECT id FROM persons WHERE is_start=1 ORDER BY id LIMIT 1')->fetchColumn() ?: 0); }
    $order = []; $q = [$root]; while ($q && count($order) < 2000) { $x = array_shift($q); if (!$x || isset($order[$x])) { continue; } $order[$x] = count($order); [$fa, $mo] = $par[$x] ?? [null, null]; $q[] = $fa; $q[] = $mo; }
    $ids = array_keys($P); usort($ids, static fn($a, $b) => ($order[$a] ?? 1e9) <=> ($order[$b] ?? 1e9) ?: $a <=> $b);
    $rows = [];
    foreach (array_slice($ids, 0, 300) as $id) {
        [$fa, $mo] = $par[$id] ?? [null, null]; $x = $f[$id] ?? [];
        $rows[] = ['person' => $P[$id]['name'], 'born' => $P[$id]['by'] ? (string) $P[$id]['by'] : '', 'bd' => (string) ($x['bd'] ?? 0), 'bp' => (string) ($x['bp'] ?? 0), 'dd' => (string) ($x['dd'] ?? 0), 'dp' => (string) ($x['dp'] ?? 0),
            'fa' => $fa ? '1' : '0', 'mo' => $mo ? '1' : '0', 'src' => isset($src['person' . $id]) ? '1' : '0', 'photo' => isset($photo[$id]) ? '1' : '0', 'ref' => 'person:' . $id];
    }
    return ['rows' => $rows];
}

/* 📚 sources : titre, sorte, dépôt */
function dp25_sources(PDO $pdo): array
{
    $agency = dp25_col($pdo, 'sources', 'agency') ? "COALESCE(agency,'')" : "''"; $type = dp25_col($pdo, 'sources', 'source_type') ? "COALESCE(source_type,'')" : "''";
    $rows = [];
    foreach ($pdo->query("SELECT title, $agency AS agency, COALESCE(publication,'') AS pub, $type AS type FROM sources ORDER BY id LIMIT 600") as $s) {
        $t = trim((string) $s['title']); if ($t === '') { continue; }
        $rows[] = ['title' => mb_substr($t, 0, 120), 'agency' => mb_substr(trim((string) ($s['agency'] ?: $s['pub'])), 0, 80), 'type' => (string) $s['type']];
    }
    return ['rows' => $rows];
}

/** les noms complets des vivants, à masquer dans un texte libre */
function dp25_mask(PDO $pdo): array
{
    static $mask = null; if ($mask !== null) { return $mask; }
    $hid = dp25_hid($pdo); $mask = [];
    foreach ($pdo->query('SELECT id, first_name, last_name FROM persons') as $p) {
        if (!isset($hid[(int) $p['id']])) { continue; }
        $f = trim((string) $p['first_name']); $l = trim((string) $p['last_name']);
        if (mb_strlen($l) > 1) { $mask[] = '/(?<!\p{L})' . ($f !== '' ? preg_quote($f, '/') . '\s+' : '') . preg_quote($l, '/') . '(?!\p{L})/iu'; }
        if (mb_strlen($f) > 1 && mb_strlen($l) > 1) { $mask[] = '/(?<!\p{L})' . preg_quote($l, '/') . '\s+' . preg_quote($f, '/') . '(?!\p{L})/iu'; }
    }
    return $mask;
}

/* 👥 cités ensemble dans un acte */
function dp25_cites(PDO $pdo): array
{
    $P = dp25_people($pdo); $F = []; $who = []; $info = [];
    foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $F[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    foreach ($pdo->query('SELECT e.id, e.person_id, e.family_id, e.year, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id') as $e) {
        $id = (int) $e['id']; $who[$id] = $e['person_id'] !== null ? [(int) $e['person_id']] : ($F[(int) $e['family_id']] ?? []); $info[$id] = [(string) $e['label'], $e['year'] !== null ? (string) $e['year'] : ''];
    }
    $more = [];
    foreach (['event_participants', 'event_witnesses'] as $t) { if (dp25_has($pdo, $t)) { foreach ($pdo->query("SELECT event_id, person_id FROM $t") as $r) { $more[(int) $r['event_id']][] = (int) $r['person_id']; } } }
    $rows = [];
    foreach ($more as $eid => $list) {
        if (!isset($who[$eid])) { continue; }
        $names = []; foreach (array_unique(array_merge($who[$eid], $list)) as $x) { if (isset($P[$x])) { $names[] = $P[$x]['name']; } } // un vivant, une fiche confidentielle : jamais nommés
        if (count($names) < 2) { continue; }
        $main = array_values(array_filter($who[$eid], static fn($x) => isset($P[$x])));
        $rows[] = ['act' => trim($info[$eid][0] . ($main ? ' — ' . $P[$main[0]]['name'] : '')), 'year' => $info[$eid][1], 'people' => implode(' ; ', $names)];
        if (count($rows) >= DP25_MAX) { break; }
    }
    return ['rows' => $rows];
}

/* 📷 qui pose avec qui */
function dp25_photos(PDO $pdo): array
{
    if (!dp25_has($pdo, 'media_tags')) { return ['rows' => []]; }
    $P = dp25_people($pdo); $hid = dp25_hid($pdo); $type = dp25_col($pdo, 'media_tags', 'tag_type') ? " AND COALESCE(t.tag_type,'person')<>'signature'" : '';
    $by = [];
    foreach ($pdo->query("SELECT t.media_id, t.person_id, m.title, m.date_text FROM media_tags t JOIN media m ON m.id=t.media_id WHERE 1$type ORDER BY t.media_id, t.id") as $r) {
        $m = (int) $r['media_id']; $by[$m] ??= ['title' => (string) $r['title'], 'date' => (string) $r['date_text'], 'ids' => [], 'hidden' => false];
        $id = (int) $r['person_id']; if (isset($hid[$id])) { $by[$m]['hidden'] = true; } elseif (isset($P[$id])) { $by[$m]['ids'][$id] = true; }
    }
    $rows = []; $n = 0;
    foreach ($by as $m) {
        $n++; if (count($m['ids']) < 2) { continue; }
        $title = $m['hidden'] ? '' : mb_substr(trim($m['title']), 0, 80); // une photo où pose un vivant : son titre n'est pas donné
        $rows[] = ['photo' => $title !== '' ? $title : 'Photo ' . $n, 'year' => preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', $m['date'], $y) ? $y[1] : '', 'people' => implode(' ; ', array_map(static fn($x) => $P[$x]['name'], array_keys($m['ids'])))];
        if (count($rows) >= DP25_MAX) { break; }
    }
    return ['rows' => $rows];
}

/* ✉ correspondances : de la fiche rattachée vers les correspondants notés */
function dp25_letters(PDO $pdo): array
{
    if (!dp25_col($pdo, 'media', 'correspondence_type')) { return ['rows' => []]; }
    $P = dp25_people($pdo); $hid = dp25_hid($pdo); $mask = dp25_mask($pdo); $json = dp25_col($pdo, 'media', 'correspondent_json');
    $link = [];
    foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person' ORDER BY id") as $l) { $link[(int) $l['media_id']][] = (int) $l['entity_id']; }
    $rows = [];
    foreach ($pdo->query('SELECT id, title, date_text, correspondent_name' . ($json ? ', correspondent_json' : ", '' AS correspondent_json") . " FROM media WHERE TRIM(COALESCE(correspondence_type,''))<>'' ORDER BY id LIMIT 3000") as $m) {
        $ids = $link[(int) $m['id']] ?? []; if (array_filter($ids, static fn($x) => isset($hid[$x]))) { continue; } // une lettre d'un vivant ou d'une fiche confidentielle : jamais
        $from = ''; foreach ($ids as $x) { if (isset($P[$x])) { $from = $P[$x]['name']; break; } }
        $to = []; $bad = false; $list = json_decode((string) $m['correspondent_json'], true);
        if (is_array($list)) { foreach ($list as $c) { if (!is_array($c)) { continue; } $cid = (int) ($c['id'] ?? 0); if ($cid && isset($hid[$cid])) { $bad = true; break; } $n = $cid && isset($P[$cid]) ? $P[$cid]['name'] : trim((string) ($c['name'] ?? '')); if ($n !== '') { $to[] = $n; } } }
        if ($bad) { continue; }
        if (!$to) { foreach (preg_split('/\s*[;,\/]\s*/u', (string) $m['correspondent_name']) as $n) { if (trim($n) !== '') { $to[] = trim($n); } } }
        $to = array_map(static fn($n) => mb_substr($mask ? (preg_replace($mask, 'Personne vivante', $n) ?? $n) : $n, 0, 80), $to);
        $to = array_values(array_filter($to, static fn($n) => $n !== 'Personne vivante'));
        if ($from === '' || !$to) { continue; }
        $date = dp25_day(null, (string) $m['date_text']) ?? (preg_match('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $m['date_text'], $y) ? $y[1] : '');
        if ($date === '') { continue; }
        $title = mb_substr(trim($mask ? (preg_replace($mask, 'Personne vivante', (string) $m['title']) ?? '') : (string) $m['title']), 0, 80);
        foreach ($to as $n) { $rows[] = ['from' => $from, 'to' => $n, 'date' => $date, 'title' => $title]; }
    }
    return ['rows' => array_slice($rows, 0, DP25_MAX)];
}

/* 🧬 hypothèses ouvertes : le sujet et les réponses possibles (les personnes de l'arbre ou des noms écrits) */
function dp25_dna(PDO $pdo): array
{
    if (!dp25_has($pdo, 'hypotheses')) { return ['hyps' => []]; }
    $P = dp25_people($pdo); $opt = []; $mask = dp25_mask($pdo); $clean = static fn(string $t): string => mb_substr($mask ? (preg_replace($mask, 'Personne vivante', $t) ?? '') : $t, 0, 120);
    if (dp25_has($pdo, 'hypothesis_options')) { foreach ($pdo->query('SELECT hypothesis_id, label, value_text FROM hypothesis_options ORDER BY sort_order, id') as $o) { $t = $clean(trim((string) ($o['label'] ?: $o['value_text']))); if ($t !== '' && !str_contains($t, 'Personne vivante')) { $opt[(int) $o['hypothesis_id']][] = $t; } } }
    $out = [];
    foreach ($pdo->query("SELECT id, person_id, related_person_id, title FROM hypotheses WHERE COALESCE(status,'open') NOT IN ('closed','rejected','confirmed','done') ORDER BY id LIMIT 200") as $h) {
        $s = (int) $h['person_id']; if (!isset($P[$s])) { continue; }
        $c = []; $r = (int) $h['related_person_id']; if ($r && isset($P[$r])) { $c[] = ['id' => $r, 'label' => $P[$r]['name']]; }
        foreach ($opt[(int) $h['id']] ?? [] as $t) { $c[] = ['id' => 0, 'label' => $t]; }
        $out[] = ['title' => $clean((string) $h['title']), 'subject' => $s, 'candidates' => $c];
    }
    return ['hyps' => $out];
}
