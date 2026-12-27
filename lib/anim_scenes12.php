<?php
declare(strict_types=1);
require_once __DIR__ . '/date_ici.php'; // « aujourd'hui » à l'heure de l'ordinateur

/**
 * LCNDA — 🎞 Douze scènes du Studio d'animation (maquette approuvée : docs/design/animations-douze.html) : les données serveur des scènes de
 * assets/js/heritage-anim-scenes12.js. Chaque scène garde sa RECETTE (qui, personne de départ, acte, lieu…), jamais les données : le Studio
 * relit ce qui suit à chaque ouverture et à « ↻ Refaire avec les données ».
 *
 *   GET as12_data&what=fan&root=N&gens=G        🪭 l'éventail : les ancêtres par numéro Sosa [sosa, nom, années, clé] (clé : la même personne revient = implexe)
 *   GET as12_data&what=lives                    🕯 les vies : [nom, naissance, décès, sexe, nom de famille] (deux années connues)
 *   GET as12_data&what=people                   🔢 🌊 une ligne par personne : [siècle, secteur du métier, lieu de naissance, lieu de décès, sexe, nom] + lieux, secteurs
 *   GET as12_data&what=names&surname=NOM        🔤 les orthographes d'un nom : [forme, année, sorte d'acte]
 *   GET as12_data&what=calendar                 📅 les jours connus : [mois, jour, b|m|d, année]
 *   GET as12_data&what=acts | act&id=N          📜 les actes avec une image ; un acte : l'image, les lignes, leurs cadres (zones de la transcription / HTR)
 *   GET as12_data&what=letter&media=N[&act=N]   ✉️ une lettre scannée (et le nombre de lignes de sa transcription)
 *   GET as12_data&what=places | place&id=N      🔍 les lieux placés ; un lieu : position, département, code commune, une photo du lieu
 *   GET as12_data&what=couple&family=N&gens=G   🧶 deux familles : les ancêtres de chacun des deux partenaires, le mariage
 *   GET as12_data&what=stats                    🧮 les chiffres de la base
 *   GET as12_data&what=life&id=N                📰 une vie et les grands événements de son époque (assets/data/monde-autour.json + mes événements)
 *   GET as12_ver                                ⛓ la signature des données (pour « ⛓ à jour » / « ↻ à refaire »)
 *   Filtres communs : pop=all|anc|desc|pat|mat, root=N, surname=NOM.
 *
 * Lecture seule (un GET n'écrit jamais : aucune table créée ici). Jamais un vivant ni une fiche confidentielle : cp_hidden() (lib/cartes_plus.php),
 * leur nom n'est jamais envoyé (une case vide « ? » à sa place dans l'éventail et les arbres) ; un acte ou une image qui cite une telle fiche
 * n'est pas montré. Aucun numéro de fiche dans les réponses (sauf les choix de la personne de départ, déjà montrables). Aucun appel en ligne.
 * Essai : tests/test-anim-scenes12.js.
 */

require_once __DIR__ . '/anim_cartes.php';
require_once __DIR__ . '/diagram_genea.php';

const AS12_MAX = 6000;

/** les fiches jamais montrées : vivants, confidentielles, animaux */
function as12_hidden(PDO $pdo): array
{
    static $memo = null;
    return $memo ??= cp_hidden($pdo) + cp5_animals($pdo);
}

/** id → ligne de persons (prénom, nom, sexe, groupe de noms) */
function as12_rows(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = [];
    foreach ($pdo->query('SELECT id, first_name, last_name, gender, surname_group_id FROM persons') as $p) { $memo[(int) $p['id']] = $p; }
    return $memo;
}

function as12_name(PDO $pdo, int $id): string
{
    if ($id <= 0 || isset(as12_hidden($pdo)[$id])) { return ''; }
    $r = as12_rows($pdo)[$id] ?? null;
    return $r ? dgn_name($r) : '';
}

/** naissances et décès : pid → [lieu|null, date, [a, m, j, précis]|null] */
function as12_bd(PDO $pdo): array
{
    static $memo = null;
    return $memo ??= [cp5_first($pdo, ['BIRT', 'CHR', 'BAPM']), cp5_first($pdo, ['DEAT', 'BURI', 'CREM'])];
}

function as12_years(PDO $pdo, int $id): array
{
    [$b, $d] = as12_bd($pdo);
    return [isset($b[$id][2]) ? (int) $b[$id][2][0] : null, isset($d[$id][2]) ? (int) $d[$id][2][0] : null];
}

function as12_ystr(?int $b, ?int $d): string
{
    return $b === null && $d === null ? '' : (($b ?? '?') . '–' . ($d ?? '?'));
}

/** les personnes de la recette (vivants, confidentielles, animaux : absents) : id → [nom de famille, sexe] */
function as12_ok(PDO $pdo, array $q): array
{
    return acm_people($pdo, $q);
}

/** la personne de départ montrable la plus proche : elle-même, sinon le premier ancêtre montrable (Sosa le plus petit) */
function as12_first_shown(PDO $pdo, int $root): int
{
    $hidden = as12_hidden($pdo);
    if ($root > 0 && !isset($hidden[$root])) { return $root; }
    $par = acm_parents($pdo); $queue = [$root]; $seen = [$root => true];
    while ($queue) {
        $p = array_shift($queue);
        foreach ($par[$p] ?? [] as $x) { if (!$x || isset($seen[$x])) { continue; } if (!isset($hidden[$x])) { return $x; } $seen[$x] = true; $queue[] = $x; }
    }
    return 0;
}

/** 🪭 les ancêtres par Sosa */
function as12_fan(PDO $pdo, array $q): array
{
    $root = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX)); $gens = cp2_int($q, 'gens', 6, 1, 9);
    $par = acm_parents($pdo); $hidden = as12_hidden($pdo);
    $cells = []; $keys = []; $at = [1 => $root]; $known = 0;
    for ($s = 1; $s < 2 ** ($gens + 1); $s++) {
        $id = $at[$s] ?? 0; if (!$id) { continue; }
        $k = $keys[$id] ??= count($keys);
        $h = isset($hidden[$id]);
        [$b, $d] = $h ? [null, null] : as12_years($pdo, $id);
        $cells[] = [$s, $h ? '' : as12_name($pdo, $id), as12_ystr($b, $d), $k, $h ? 1 : 0, (as12_rows($pdo)[$id]['gender'] ?? '') === 'female' ? 'f' : 'm'];
        if ($s > 1) { $known++; }
        [$fa, $mo] = $par[$id] ?? [0, 0];
        if ($fa) { $at[2 * $s] = $fa; } if ($mo) { $at[2 * $s + 1] = $mo; }
    }
    return ['cells' => $cells, 'gens' => $gens, 'known' => $known, 'rootShown' => $root && !isset($hidden[$root])];
}

/** 🕯 les vies */
function as12_lives(PDO $pdo, array $q): array
{
    $ok = as12_ok($pdo, $q); $rows = [];
    foreach ($ok as $id => [$ln, $g]) {
        [$b, $d] = as12_years($pdo, $id);
        if ($b === null || $d === null || $d < $b || $d - $b > 120) { continue; }
        $rows[] = [as12_name($pdo, $id), $b, $d, $g, mb_strtoupper($ln)];
    }
    usort($rows, static fn($a, $b) => $a[1] <=> $b[1] ?: strcmp($a[0], $b[0]));
    return ['rows' => array_slice($rows, 0, AS12_MAX), 'total' => count($rows)];
}

/** 🔢 🌊 une ligne par personne : siècle, secteur, lieux */
function as12_people(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/metiers_carte.php';
    $ok = as12_ok($pdo, $q); [$birth, $death] = as12_bd($pdo); $par = acm_parents($pdo);
    $ids = array_keys($ok); $fathers = [];
    foreach ($ids as $id) { $fa = $par[$id][0] ?? 0; if ($fa && isset($ok[$fa])) { $fathers[] = $fa; } }
    $jobs = metiers_jobs_of($pdo, array_merge($ids, $fathers));
    $rows = []; $pl = [];
    foreach ($ok as $id => [$ln, $g]) {
        $y = isset($birth[$id][2]) ? (int) $birth[$id][2][0] : null;
        $sec = $jobs[$id][0]['sector'] ?? (($fa = $par[$id][0] ?? 0) && isset($ok[$fa]) ? ($jobs[$fa][0]['sector'] ?? '') : '');
        $bp = $birth[$id][0] ?? null; $dp = $death[$id][0] ?? null;
        if ($bp) { $pl[] = $bp; } if ($dp) { $pl[] = $dp; }
        $rows[] = [$y !== null ? intdiv($y - 1, 100) + 1 : 0, $sec ?: 'inconnu', $bp ? (int) $bp : 0, $dp ? (int) $dp : 0, $g, mb_strtoupper(trim($ln)) ?: '?'];
        if (count($rows) >= AS12_MAX) { break; }
    }
    $places = [];
    foreach (cp_places($pdo, $pl) as $id => $p) { $places[(string) $id] = [$p[0], $p[1], $p[4]]; }
    // les lieux sans position comptent aussi (le nom suffit ici)
    $miss = array_values(array_diff(array_unique(array_map('intval', $pl)), array_map('intval', array_keys($places))));
    foreach (array_chunk($miss, 500) as $chunk) { foreach ($pdo->query('SELECT id, name, admin2_code, county FROM places WHERE id IN (' . implode(',', $chunk) . ')') as $p) { $places[(string) $p['id']] = [mb_substr(trim((string) $p['name']), 0, 100), (string) $p['admin2_code'], mb_substr(trim((string) $p['county']), 0, 60)]; } }
    $sectors = array_map(static fn($s) => [$s[0], $s[2], $s[3]], METIERS_SECTORS); $sectors[] = ['inconnu', 'Métier inconnu', '#7a726a'];
    return ['rows' => $rows, 'places' => (object) $places, 'sectors' => $sectors, 'total' => count($ok)];
}

const AS12_TAG = ['BIRT' => 'naissance', 'CHR' => 'baptême', 'BAPM' => 'baptême', 'MARR' => 'mariage', 'DEAT' => 'décès', 'BURI' => 'sépulture', 'CENS' => 'recensement', 'RESI' => 'résidence', 'OCCU' => 'profession'];

/** 🔤 les orthographes d'un nom */
function as12_names(PDO $pdo, array $q): array
{
    $hidden = as12_hidden($pdo); $rows = as12_rows($pdo);
    $sur = is_scalar($q['surname'] ?? null) ? trim(mb_substr((string) $q['surname'], 0, 60)) : '';
    if ($sur === '') { $r = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX)); $sur = trim((string) ($rows[as12_first_shown($pdo, $r)]['last_name'] ?? '')); }
    if ($sur === '') { return ['surname' => '', 'forms' => []]; }
    $f = acm_fold($sur); $groups = []; $ids = [];
    foreach ($rows as $id => $p) { if (acm_fold((string) $p['last_name']) === $f) { $ids[$id] = true; if ($p['surname_group_id']) { $groups[(int) $p['surname_group_id']] = true; } } }
    foreach ($rows as $id => $p) { if ($p['surname_group_id'] && isset($groups[(int) $p['surname_group_id']])) { $ids[$id] = true; } }
    foreach (array_keys($ids) as $id) { if (isset($hidden[$id])) { unset($ids[$id]); } }
    $forms = [];
    $add = static function (string $t, ?int $y, string $a) use (&$forms) {
        $t = mb_strtoupper(trim($t)); if ($t === '' || mb_strlen($t) > 40) { return; }
        if (!isset($forms[$t]) || ($y !== null && ($forms[$t][1] === null || $y < $forms[$t][1]))) { $forms[$t] = [$t, $y, $a]; }
    };
    if ($ids) {
        $in = implode(',', array_keys($ids)); $first = [];
        foreach ($pdo->query("SELECT e.person_id AS pid, e.year, e.sort_date, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IN ($in) ORDER BY e.id") as $e) {
            $d = dchf_date($e['sort_date'], $e['year']); if (!$d) { continue; } $pid = (int) $e['pid'];
            if (!isset($first[$pid]) || $d[0] < $first[$pid][0]) { $first[$pid] = [$d[0], AS12_TAG[$e['tag']] ?? 'acte']; }
        }
        foreach (array_keys($ids) as $id) { $add((string) $rows[$id]['last_name'], $first[$id][0] ?? null, $first[$id][1] ?? 'fiche'); }
        try {
            foreach ($pdo->query("SELECT person_id, last_name, from_year, date_text, type, source_note FROM name_variants WHERE person_id IN ($in) AND COALESCE(type,'')<>'misread' AND TRIM(COALESCE(last_name,''))<>''") as $v) {
                $y = $v['from_year'] !== null && (int) $v['from_year'] > 0 ? (int) $v['from_year'] : (preg_match('/\b(1\d{3}|20\d{2})\b/', (string) $v['date_text'], $m) ? (int) $m[1] : ($first[(int) $v['person_id']][0] ?? null));
                $a = trim((string) $v['source_note']); $a = $a !== '' ? mb_substr($a, 0, 40) : (AS12_TAG[strtoupper((string) $v['type'])] ?? 'variante');
                $add((string) $v['last_name'], $y, $a);
            }
        } catch (Throwable $_) {}
    }
    $out = array_values($forms);
    usort($out, static fn($a, $b) => ($a[1] ?? 9999) <=> ($b[1] ?? 9999) ?: strcmp($a[0], $b[0]));
    return ['surname' => mb_strtoupper($sur), 'forms' => array_slice($out, 0, 24)];
}

/** 📅 les jours connus */
function as12_calendar(PDO $pdo, array $q): array
{
    $ok = as12_ok($pdo, $q); $hidden = as12_hidden($pdo); $rows = [];
    $kind = ['BIRT' => 'b', 'CHR' => 'b', 'BAPM' => 'b', 'MARR' => 'm', 'DEAT' => 'd', 'BURI' => 'd'];
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    $seen = [];
    foreach ($pdo->query("SELECT e.person_id, e.family_id, e.year, e.sort_date, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR','DEAT','BURI') ORDER BY e.id") as $e) {
        $d = dchf_date($e['sort_date'], $e['year']); if (!$d || !$d[3]) { continue; }
        if ($e['person_id'] !== null) { $pid = (int) $e['person_id']; if (!isset($ok[$pid])) { continue; } $who = 'p' . $pid; }
        else { $pp = $fam[(int) $e['family_id']] ?? []; if (!$pp || array_filter($pp, static fn($x) => isset($hidden[$x])) || !array_filter($pp, static fn($x) => isset($ok[$x]))) { continue; } $who = 'f' . (int) $e['family_id']; }
        $k = $kind[$e['tag']]; if (isset($seen[$who . $k])) { continue; } $seen[$who . $k] = true;
        $rows[] = [$d[1], $d[2], $k, $d[0]];
        if (count($rows) >= AS12_MAX) { break; }
    }
    return ['rows' => $rows, 'total' => count($rows)];
}

/** une image montrable : pas liée à une fiche cachée */
function as12_media_ok(PDO $pdo, int $mid): ?array
{
    if ($mid <= 0) { return null; }
    $s = $pdo->prepare("SELECT id, filename, title, media_type, transcription FROM media WHERE id=?"); $s->execute([$mid]); $m = $s->fetch(PDO::FETCH_ASSOC);
    if (!$m || trim((string) $m['filename']) === '') { return null; }
    $hidden = as12_hidden($pdo);
    $l = $pdo->prepare("SELECT entity_id FROM media_links WHERE media_id=? AND entity_type='person'"); $l->execute([$mid]);
    foreach ($l->fetchAll(PDO::FETCH_COLUMN) as $pid) { if (isset($hidden[(int) $pid])) { throw new RuntimeException('Cette image est liée à une personne vivante ou confidentielle : elle n’est pas montrée.'); } }
    return $m;
}

/** les personnes citées par un acte : aucune cachée */
function as12_act_clean(PDO $pdo, array $data): bool
{
    $hidden = as12_hidden($pdo);
    foreach (is_array($data['people'] ?? null) ? $data['people'] : [] as $p) { if (is_array($p) && isset($hidden[(int) ($p['person_id'] ?? 0)])) { return false; } }
    return true;
}

/** 📜 les actes avec une image (pour le choix) */
function as12_acts(PDO $pdo, array $q): array
{
    $out = [];
    try {
        foreach ($pdo->query("SELECT t.id, t.title, t.kind, t.date_text, t.media_id, t.data_json FROM act_transcriptions t JOIN media m ON m.id=t.media_id WHERE TRIM(t.body)<>'' AND t.id NOT IN (SELECT act_id FROM act_transcription_deleted) ORDER BY t.updated_at DESC LIMIT 400") as $r) {
            if (!as12_act_clean($pdo, json_decode((string) $r['data_json'], true) ?: [])) { continue; }
            try { if (!as12_media_ok($pdo, (int) $r['media_id'])) { continue; } } catch (RuntimeException $_) { continue; }
            $out[] = [(int) $r['id'], mb_substr(trim((string) $r['title']) ?: 'Acte', 0, 120), (string) $r['kind'], mb_substr((string) $r['date_text'], 0, 40)];
        }
    } catch (PDOException $_) {}
    return ['acts' => $out];
}

/** 📜 un acte : l'image, les lignes de la transcription et leurs cadres (zones posées à la main ou par l'HTR) */
function as12_act(PDO $pdo, array $q): array
{
    $id = cp2_int($q, 'id', 0, 0, PHP_INT_MAX);
    try { $s = $pdo->prepare('SELECT id, title, kind, date_text, place, media_id, body, data_json FROM act_transcriptions WHERE id=?'); $s->execute([$id]); $r = $s->fetch(PDO::FETCH_ASSOC); }
    catch (PDOException $_) { $r = null; }
    if (!$r) { throw new RuntimeException('Cet acte n’existe plus.'); }
    $data = json_decode((string) $r['data_json'], true) ?: [];
    if (!as12_act_clean($pdo, $data)) { throw new RuntimeException('Cet acte cite une personne vivante ou confidentielle : il n’est pas montré.'); }
    $m = as12_media_ok($pdo, (int) $r['media_id']);
    $body = str_replace("\r", '', (string) $r['body']); $lines = []; $pos = 0;
    foreach (explode("\n", $body) as $l) { $len = mb_strlen($l); if (trim($l) !== '') { $lines[] = ['t' => mb_substr(trim($l), 0, 300), 's' => $pos, 'e' => $pos + $len]; } $pos += $len + 1; if (count($lines) >= 200) { break; } }
    // chaque ligne : le cadre qui réunit les zones de son texte (sur l'image de l'acte, pas une autre page)
    $zones = array_filter(is_array($data['zones'] ?? null) ? $data['zones'] : [], static fn($z) => is_array($z) && ($z['kind'] ?? '') !== 'skip' && (int) ($z['e'] ?? 0) > (int) ($z['s'] ?? 0) && (float) ($z['w'] ?? 0) > 0 && (!isset($z['p']) || (int) $z['p'] === (int) $r['media_id']));
    $boxed = 0;
    foreach ($lines as &$l) {
        $b = null;
        foreach ($zones as $z) {
            // la position s/e d'une zone compte en caractères (comme les lignes, mb_strlen)
            $zs = (int) $z['s']; $ze = (int) $z['e'];
            if ($ze <= $l['s'] || $zs >= $l['e']) { continue; }
            $x = (float) $z['x']; $y = (float) $z['y']; $w = (float) $z['w']; $h = (float) $z['h'];
            $b = $b ? [min($b[0], $x), min($b[1], $y), max($b[2], $x + $w), max($b[3], $y + $h)] : [$x, $y, $x + $w, $y + $h];
        }
        $l['b'] = $b ? [round($b[0], 1), round($b[1], 1), round($b[2] - $b[0], 1), round($b[3] - $b[1], 1)] : null; if ($b) { $boxed++; }
        unset($l['s'], $l['e']);
    }
    unset($l);
    return ['title' => mb_substr(trim((string) $r['title']), 0, 160), 'kind' => (string) $r['kind'], 'date' => mb_substr((string) $r['date_text'], 0, 40), 'place' => mb_substr((string) $r['place'], 0, 80),
        'media' => $m ? ['filename' => (string) $m['filename'], 'title' => (string) $m['title']] : null, 'lines' => $lines, 'boxed' => $boxed];
}

/** ✉️ une lettre scannée */
function as12_letter(PDO $pdo, array $q): array
{
    $mid = cp2_int($q, 'media', 0, 0, PHP_INT_MAX); $lines = 0; $text = [];
    if (($aid = cp2_int($q, 'act', 0, 0, PHP_INT_MAX)) > 0) { $a = as12_act($pdo, ['id' => $aid]); $mid = $mid ?: 0; $text = array_column($a['lines'], 't'); $lines = count($text); if (!$mid && $a['media']) { return ['media' => $a['media'], 'lines' => $lines, 'text' => $text]; } }
    $m = as12_media_ok($pdo, $mid);
    if (!$m) { throw new RuntimeException('Cette image n’existe plus.'); }
    if (!$lines) { $text = array_values(array_filter(array_map('trim', explode("\n", (string) $m['transcription'])), static fn($l) => $l !== '')); $lines = count($text); }
    return ['media' => ['filename' => (string) $m['filename'], 'title' => (string) $m['title']], 'lines' => $lines, 'text' => array_slice(array_map(static fn($l) => mb_substr($l, 0, 300), $text), 0, 200)];
}

/** 🔍 les lieux placés (les plus cités d'abord) */
function as12_places(PDO $pdo): array
{
    $out = [];
    foreach ($pdo->query('SELECT p.id, p.name, p.county, p.country, COUNT(e.id) AS n FROM places p LEFT JOIN events e ON e.place_id=p.id WHERE p.latitude IS NOT NULL AND p.longitude IS NOT NULL GROUP BY p.id ORDER BY n DESC, p.name LIMIT 300') as $p) {
        $out[] = [(int) $p['id'], mb_substr(trim((string) $p['name']), 0, 100), mb_substr(trim((string) $p['county']), 0, 60), (int) $p['n']];
    }
    return ['places' => $out];
}

/** 🔍 un lieu : position, département, code de la commune, une photo du lieu */
function as12_place(PDO $pdo, array $q): array
{
    $id = cp2_int($q, 'id', 0, 0, PHP_INT_MAX);
    if (!$id) { $r = as12_first_shown($pdo, dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX))); $id = (int) (as12_bd($pdo)[0][$r][0] ?? 0); }
    if (!$id) { $id = (int) ($pdo->query('SELECT e.place_id FROM events e JOIN places p ON p.id=e.place_id WHERE p.latitude IS NOT NULL GROUP BY e.place_id ORDER BY COUNT(*) DESC LIMIT 1')->fetchColumn() ?: 0); }
    $s = $pdo->prepare('SELECT id, name, county, state, country, latitude, longitude, admin2_code, admin4_code FROM places WHERE id=?'); $s->execute([$id]); $p = $s->fetch(PDO::FETCH_ASSOC);
    if (!$p) { throw new RuntimeException('Aucun lieu placé.'); }
    $c = cp_places($pdo, [$id])[$id] ?? null;
    if (!$c) { throw new RuntimeException('Ce lieu n’a pas de position.'); }
    $photo = null;
    try {
        $ph = $pdo->prepare("SELECT id FROM media WHERE place_id=? AND media_type='image' AND TRIM(COALESCE(filename,''))<>'' ORDER BY id LIMIT 20"); $ph->execute([$id]);
        foreach ($ph->fetchAll(PDO::FETCH_COLUMN) as $mid) { try { $m = as12_media_ok($pdo, (int) $mid); if ($m) { $photo = ['filename' => (string) $m['filename'], 'title' => (string) $m['title']]; break; } } catch (RuntimeException $_) {} }
    } catch (PDOException $_) {}
    return ['place' => ['name' => $c[0], 'dep' => $c[1], 'lat' => $c[2], 'lon' => $c[3], 'county' => $c[4], 'insee' => (string) $p['admin4_code'], 'country' => mb_substr(trim((string) $p['country']), 0, 60)], 'photo' => $photo];
}

/** les ancêtres d'une personne, numérotés comme un Sosa partant d'elle (1) : [[sosa, nom, années, caché]] */
function as12_tree(PDO $pdo, int $id, int $gens): array
{
    $par = acm_parents($pdo); $hidden = as12_hidden($pdo); $at = [1 => $id]; $out = [];
    for ($s = 1; $s < 2 ** ($gens + 1); $s++) {
        $x = $at[$s] ?? 0; if (!$x) { continue; }
        $h = isset($hidden[$x]); [$b, $d] = $h ? [null, null] : as12_years($pdo, $x);
        $out[] = [$s, $h ? '' : as12_name($pdo, $x), as12_ystr($b, $d), $h ? 1 : 0];
        [$fa, $mo] = $par[$x] ?? [0, 0]; if ($fa) { $at[2 * $s] = $fa; } if ($mo) { $at[2 * $s + 1] = $mo; }
    }
    return $out;
}

/** 🧶 deux familles se rejoignent */
function as12_couple(PDO $pdo, array $q): array
{
    $fid = cp2_int($q, 'family', 0, 0, PHP_INT_MAX); $gens = cp2_int($q, 'gens', 3, 1, 5);
    if (!$fid) {
        $r = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX));
        $s = $pdo->prepare('SELECT family_id FROM family_children WHERE child_id=? ORDER BY id LIMIT 1'); $s->execute([$r]); $fid = (int) ($s->fetchColumn() ?: 0);
        if (!$fid) { $s = $pdo->prepare('SELECT id FROM families WHERE partner1_id=? OR partner2_id=? ORDER BY id LIMIT 1'); $s->execute([$r, $r]); $fid = (int) ($s->fetchColumn() ?: 0); }
    }
    $s = $pdo->prepare('SELECT id, partner1_id, partner2_id FROM families WHERE id=?'); $s->execute([$fid]); $f = $s->fetch(PDO::FETCH_ASSOC);
    if (!$f) { throw new RuntimeException('Aucun couple trouvé : choisis une famille.'); }
    $a = (int) $f['partner1_id']; $b = (int) $f['partner2_id'];
    $m = $pdo->prepare("SELECT e.year, e.sort_date, p.name FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.family_id=? AND t.gedcom_tag='MARR' ORDER BY e.id LIMIT 1"); $m->execute([$fid]); $mr = $m->fetch(PDO::FETCH_ASSOC);
    $hidden = as12_hidden($pdo); $hid = ($a && isset($hidden[$a])) || ($b && isset($hidden[$b]));
    $d = $mr ? dchf_date($mr['sort_date'], $mr['year']) : null;
    $kids = $pdo->prepare('SELECT COUNT(*) FROM family_children WHERE family_id=?'); $kids->execute([$fid]);
    return ['a' => $a ? as12_tree($pdo, $a, $gens) : [], 'b' => $b ? as12_tree($pdo, $b, $gens) : [], 'gens' => $gens,
        'year' => $d && !$hid ? $d[0] : null, 'place' => $mr && !$hid ? mb_substr(trim((string) $mr['name']), 0, 80) : '', 'kids' => (int) $kids->fetchColumn(),
        'surnames' => array_map(static fn(int $x) => $x > 0 && !isset($hidden[$x]) ? mb_strtoupper(trim((string) (as12_rows($pdo)[$x]['last_name'] ?? ''))) : '', [$a, $b])]; // un vivant, une fiche confidentielle : pas son nom
}

/** 🧮 les chiffres de la base (sans les vivants ni les fiches confidentielles) */
function as12_stats(PDO $pdo, array $q): array
{
    $ok = as12_ok($pdo, $q); [$birth] = as12_bd($pdo);
    $sur = []; $men = 0; $women = 0; $oldest = null; $places = [];
    foreach ($ok as $id => [$ln, $g]) { if (trim($ln) !== '') { $sur[acm_fold($ln)] = true; } if ($g === 'm') { $men++; } elseif ($g === 'f') { $women++; } if (isset($birth[$id][2])) { $oldest = $oldest === null ? $birth[$id][2][0] : min($oldest, $birth[$id][2][0]); } }
    $events = 0;
    foreach ($pdo->query('SELECT person_id, place_id FROM events WHERE person_id IS NOT NULL') as $e) { if (isset($ok[(int) $e['person_id']])) { $events++; if ($e['place_id']) { $places[(int) $e['place_id']] = true; } } }
    $acts = 0; try { $acts = (int) $pdo->query("SELECT COUNT(*) FROM act_transcriptions WHERE TRIM(body)<>''")->fetchColumn(); } catch (PDOException $_) {}
    $media = (int) $pdo->query("SELECT COUNT(*) FROM media WHERE media_type='image'")->fetchColumn();
    // les générations au-dessus de la personne de départ
    $par = acm_parents($pdo); $root = dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX)); $lvl = [$root]; $gens = 0; $seen = [$root => true];
    while ($lvl && $gens < 40) { $next = []; foreach ($lvl as $p) { foreach ($par[$p] ?? [] as $x) { if ($x && !isset($seen[$x])) { $seen[$x] = true; $next[] = $x; } } } if (!$next) { break; } $gens++; $lvl = $next; }
    $hid = as12_hidden($pdo); $fam = 0; foreach ($pdo->query('SELECT partner1_id, partner2_id FROM families') as $f) { if ((isset($ok[(int) $f['partner1_id']]) || isset($ok[(int) $f['partner2_id']])) && !isset($hid[(int) $f['partner1_id']]) && !isset($hid[(int) $f['partner2_id']])) { $fam++; } }
    return ['stats' => ['people' => count($ok), 'surnames' => count($sur), 'places' => count($places), 'events' => $events, 'acts' => $acts, 'media' => $media, 'oldest' => $oldest, 'gens' => $gens, 'men' => $men, 'women' => $women, 'couples' => $fam]];
}

/** 📰 une vie et les grands événements de son époque */
function as12_life(PDO $pdo, array $q): array
{
    require_once __DIR__ . '/monde_autour.php';
    $id = cp2_int($q, 'id', 0, 0, PHP_INT_MAX);
    $id = as12_first_shown($pdo, $id ?: dgn_root($pdo, cp2_int($q, 'root', 0, 0, PHP_INT_MAX)));
    $hidden = as12_hidden($pdo);
    if (!$id || isset($hidden[$id])) { throw new RuntimeException('Aucune personne montrable : choisis une fiche (pas un vivant ni une fiche confidentielle).'); }
    [$b, $d] = as12_years($pdo, $id);
    if ($b === null) { throw new RuntimeException('Cette personne n’a pas de date de naissance.'); }
    $d ??= min((int) date_ici('Y'), $b + 80);
    $ev = [];
    $s = $pdo->prepare("SELECT e.year, e.sort_date, t.gedcom_tag AS tag, t.label, p.name AS place FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE e.person_id=? ORDER BY e.id"); $s->execute([$id]);
    foreach ($s->fetchAll(PDO::FETCH_ASSOC) as $e) { $dd = dchf_date($e['sort_date'], $e['year']); if (!$dd) { continue; } $lab = AS12_TAG[$e['tag']] ?? mb_strtolower((string) $e['label']); $ev[] = [$dd[0], $lab, mb_substr(trim((string) $e['place']), 0, 60)]; }
    $fs = $pdo->prepare("SELECT f.id, e.year, e.sort_date, t.gedcom_tag AS tag FROM families f JOIN events e ON e.family_id=f.id JOIN event_types t ON t.id=e.event_type_id WHERE (f.partner1_id=? OR f.partner2_id=?) AND t.gedcom_tag='MARR'"); $fs->execute([$id, $id]);
    foreach ($fs->fetchAll(PDO::FETCH_ASSOC) as $e) { $dd = dchf_date($e['sort_date'], $e['year']); if ($dd) { $ev[] = [$dd[0], 'mariage', '']; } }
    $ks = $pdo->prepare('SELECT fc.child_id FROM family_children fc JOIN families f ON f.id=fc.family_id WHERE f.partner1_id=? OR f.partner2_id=?'); $ks->execute([$id, $id]);
    foreach ($ks->fetchAll(PDO::FETCH_COLUMN) as $c) { $y = as12_years($pdo, (int) $c)[0]; if ($y !== null && !isset($hidden[(int) $c])) { $ev[] = [$y, 'naissance d’un enfant', '']; } }
    usort($ev, static fn($x, $y) => $x[0] <=> $y[0]);
    $hist = [];
    foreach (world_events_bundled()['events'] as $w) { if ((int) $w['to'] >= $b && (int) $w['from'] <= $d && (int) ($w['level'] ?? 1) <= 1) { $hist[] = [(int) $w['from'], (int) $w['to'], (string) $w['cat'], (string) $w['title']]; } }
    foreach (world_own_as_events($pdo) as $w) { if ($w['to'] >= $b && $w['from'] <= $d && $w['from'] > 0) { $hist[] = [(int) $w['from'], max((int) $w['from'], (int) $w['to']), (string) $w['cat'], (string) $w['title']]; } }
    usort($hist, static fn($x, $y) => $x[0] <=> $y[0]);
    $cats = []; foreach (world_events_bundled()['cats'] as $k => $c) { $cats[] = [(string) $k, (string) $c['icon'], (string) $c['label'], (string) $c['color']]; }
    return ['person' => ['name' => as12_name($pdo, $id), 'b' => $b, 'd' => $d], 'events' => array_slice($ev, 0, 60), 'history' => array_slice($hist, 0, 200), 'cats' => $cats];
}

/** ⛓ la signature des données (change dès qu'une fiche, un événement, une famille, un nom, un acte ou une image change) */
function as12_ver(PDO $pdo): array
{
    $parts = [];
    foreach (['SELECT COUNT(*), MAX(updated_at) FROM persons', 'SELECT COUNT(*), MAX(updated_at), MAX(id) FROM events', 'SELECT COUNT(*), MAX(id) FROM families', 'SELECT COUNT(*), MAX(id) FROM family_children',
        'SELECT COUNT(*), MAX(id) FROM name_variants', 'SELECT COUNT(*), MAX(id) FROM media', 'SELECT COUNT(*), MAX(updated_at) FROM act_transcriptions', 'SELECT COUNT(*), MAX(id) FROM places'] as $sql) {
        try { $parts[] = implode(',', $pdo->query($sql)->fetch(PDO::FETCH_NUM) ?: []); } catch (PDOException $_) { $parts[] = '-'; }
    }
    return ['ver' => hash('crc32b', implode('|', $parts))];
}

function as12_data(PDO $pdo, array $q): array
{
    $what = cp2_pick($q, 'what', ['fan', 'lives', 'people', 'names', 'calendar', 'acts', 'act', 'letter', 'places', 'place', 'couple', 'stats', 'life'], 'fan');
    $out = match ($what) {
        'fan' => as12_fan($pdo, $q), 'lives' => as12_lives($pdo, $q), 'people' => as12_people($pdo, $q), 'names' => as12_names($pdo, $q), 'calendar' => as12_calendar($pdo, $q),
        'acts' => as12_acts($pdo, $q), 'act' => as12_act($pdo, $q), 'letter' => as12_letter($pdo, $q), 'places' => as12_places($pdo), 'place' => as12_place($pdo, $q),
        'couple' => as12_couple($pdo, $q), 'stats' => as12_stats($pdo, $q), default => as12_life($pdo, $q),
    };
    return ['what' => $what] + $out + as12_ver($pdo);
}
