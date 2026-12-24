<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 Diagrammes du lot 17 (assets/js/heritage-diagram-lot17.js, heritage-diagram-lot17b.js) : ce qui se lit dans la base
 * et que anim_people ne donne pas. GET api.php?action=diagram_lot17&what=…  (lecture seule, tout est borné ; les textes sont échappés
 * dans le navigateur)
 *  - hidden         : les fiches à ne pas nommer — vivants et fiches confidentielles (df_hidden_people, la règle des exports) ;
 *  - sources        : 🧮 UpSet — pour chaque personne, les sortes de sources qu'elle a (état civil, paroisses, notaires,
 *                     recensements, militaire, autres ; dn2_person_sources) : les combinaisons et leur nombre ;
 *  - contradictions : ⚖️ qui dit quoi — les naissances, baptêmes, mariages, décès, sépultures notés plusieurs fois (dates ou lieux
 *                     différents), chacun avec ses sources ; et l'âge relevé au recensement (année de naissance qu'il donne) ;
 *  - faces          : 🖼 mur des visages — le portrait de chaque ancêtre (portrait de la fiche, sinon sa première image), en
 *                     vignette data: fabriquée ici (rien ne sort de l'ordinateur ; aucun visage n'est cherché ailleurs) ;
 *  - heights        : 📏 tailles des conscrits — « taille 1,65 m », « 1 m 65 », « 165 cm » lus dans les événements (titre, description) ;
 *  - heritages      : 💰 Lorenz — la valeur des biens de chaque dossier de succession (la monnaie la plus fréquente).
 *  - dates, households, deeds, dowries, careers, blended, weather : 📊 lot 17 ter (lib/diagram_lot17ter.php).
 *  - n5events, n5census, n5ages, n5filiation : 📊 douze diagrammes de plus (lib/diagram_nouveaux5.php).
 * Confidentialité : une fiche confidentielle n'est jamais prise ; en mode consultation 🔒 ou avec share=1, un vivant devient
 * « Personne vivante » (et son portrait n'est jamais donné, ni dans un cas ni dans l'autre).
 */

require_once __DIR__ . '/dates_feter.php'; // df_hidden_people

const DL17_WHAT = ['hidden', 'sources', 'contradictions', 'faces', 'heights', 'heritages'];
const DL17_THUMB_PX = 160;
const DL17_THUMB_BYTES = 40000;

function dl17_kiosk(): bool { return (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && lan_device() !== null); } // 🔒 consultation ou invité du réseau

/** [id => 'living'|'private'] */
function dl17_hidden(PDO $pdo): array
{
    static $h = null;
    return $h ??= df_hidden_people($pdo);
}

function dl17_has_table(PDO $pdo, string $t): bool
{
    $s = $pdo->prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?"); $s->execute([$t]);
    return (bool) $s->fetchColumn();
}

/** les noms des personnes (et le nom montré : « Personne vivante » si on masque les vivants) */
function dl17_names(PDO $pdo, bool $mask): array
{
    $h = dl17_hidden($pdo); $out = [];
    foreach ($pdo->query("SELECT id, first_name, last_name FROM persons") as $r) {
        $id = (int) $r['id']; $x = $h[$id] ?? '';
        if ($x === 'private') { continue; }
        $n = trim(trim((string) $r['first_name']) . ' ' . mb_strtoupper(trim((string) $r['last_name'])));
        $out[$id] = ['name' => $x === 'living' && $mask ? 'Personne vivante' : mb_substr($n !== '' ? $n : 'Sans nom', 0, 120), 'living' => $x === 'living'];
    }
    return $out;
}

/** les parents de chacun : [enfant => [père, mère]] (lib/filiation.php) */
function dl17_parents(PDO $pdo): array
{
    require_once __DIR__ . '/filiation.php';
    return filiation_parents($pdo);
}

/** 🧮 les combinaisons de sortes de sources */
function dl17_sources(PDO $pdo): array
{
    require_once __DIR__ . '/diagram_nouveaux2.php'; // dn2_person_sources
    $by = dn2_person_sources($pdo); $h = dl17_hidden($pdo); $combo = []; $n = 0;
    foreach ($pdo->query("SELECT id FROM persons WHERE COALESCE(kind,'person')<>'animal'") as $r) {
        $id = (int) $r['id']; if (($h[$id] ?? '') === 'private') { continue; }
        $sets = array_keys($by[$id] ?? []); sort($sets); $k = implode(',', $sets);
        $combo[$k] = ($combo[$k] ?? 0) + 1; $n++;
    }
    arsort($combo);
    return ['people' => $n, 'combos' => array_map(static fn($k, $v) => ['sets' => $k === '' ? [] : explode(',', (string) $k), 'n' => $v], array_keys($combo), array_values($combo))];
}

/** ⚖️ les événements notés plusieurs fois, avec ce que dit chaque source */
function dl17_contradictions(PDO $pdo, bool $mask, bool $all): array
{
    $names = dl17_names($pdo, $mask);
    if ($mask) { $names = array_filter($names, static fn($n) => !$n['living']); } // la date et le lieu de naissance d'un vivant ne se donnent pas, même sans son nom
    $WHAT = ['BIRT' => 'Naissance', 'CHR' => 'Baptême', 'BAPM' => 'Baptême', 'MARR' => 'Mariage', 'DEAT' => 'Décès', 'BURI' => 'Sépulture'];
    $fam = []; foreach ($pdo->query('SELECT id, partner1_id, partner2_id FROM families') as $f) { $fam[(int) $f['id']] = array_values(array_filter([(int) $f['partner1_id'], (int) $f['partner2_id']])); }
    $src = [];
    foreach ($pdo->query("SELECT sl.entity_id AS e, COALESCE(NULLIF(TRIM(s.title),''), 'Source sans titre') AS t, COALESCE(sl.page,'') AS pg FROM source_links sl JOIN sources s ON s.id=sl.source_record_id WHERE sl.entity_type='event'") as $r) {
        $src[(int) $r['e']][] = mb_substr((string) $r['t'] . (trim((string) $r['pg']) !== '' ? ', ' . trim((string) $r['pg']) : ''), 0, 90);
    }
    $groups = [];
    $q = $pdo->query("SELECT e.id, e.person_id, e.family_id, e.date_text, e.year, COALESCE(p.name,'') AS place, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id LEFT JOIN places p ON p.id=e.place_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR','DEAT','BURI') ORDER BY e.id");
    foreach ($q as $e) {
        $who = $e['person_id'] !== null ? [(int) $e['person_id']] : ($fam[(int) $e['family_id']] ?? []);
        $tag = (string) $e['tag']; $what = $WHAT[$tag] ?? $tag;
        $line = ['src' => isset($src[(int) $e['id']]) ? implode(' + ', array_slice(array_unique($src[(int) $e['id']]), 0, 3)) : 'Sans source', 'date' => mb_substr(trim((string) $e['date_text']) ?: ($e['year'] ? (string) $e['year'] : ''), 0, 40), 'place' => mb_substr(trim((string) $e['place']), 0, 80)];
        foreach ($who as $pid) { if (!isset($names[$pid])) { continue; } $groups[$pid . '|' . $what][] = $line; }
    }
    // l'âge au recensement : l'année de naissance qu'il donne (« vers »)
    if (dl17_has_table($pdo, 'census_members') && dl17_has_table($pdo, 'census_records')) {
        foreach ($pdo->query("SELECT m.person_id, m.age_text, r.year FROM census_members m JOIN census_records r ON r.id=m.census_id WHERE m.person_id IS NOT NULL AND TRIM(COALESCE(m.age_text,''))<>''") as $c) {
            $pid = (int) $c['person_id']; if (!isset($names[$pid]) || !preg_match('/^\s*(\d{1,3})\b/', (string) $c['age_text'], $m)) { continue; }
            if (!isset($groups[$pid . '|Naissance'])) { continue; } // seulement à côté d'une naissance déjà notée
            $groups[$pid . '|Naissance'][] = ['src' => 'Recensement ' . (int) $c['year'] . ' (' . (int) $m[1] . ' ans)', 'date' => 'vers ' . ((int) $c['year'] - (int) $m[1]), 'place' => ''];
        }
    }
    $yr = static fn($d) => preg_match('/(\d{3,4})/', (string) $d, $m) ? (int) $m[1] : null;
    $fold = static fn($s) => mb_strtolower(trim(preg_replace('/\s+/', ' ', (string) $s)));
    $rows = []; $n = 0;
    foreach ($groups as $k => $lines) {
        if (count($lines) < 2) { continue; }
        $years = array_values(array_unique(array_filter(array_map($yr, array_column($lines, 'date')), static fn($y) => $y !== null)));
        $places = array_values(array_unique(array_filter(array_map($fold, array_column($lines, 'place')))));
        $conflict = (count($years) > 1 && max($years) - min($years) >= 1) || count($places) > 1;
        if (!$conflict && !$all) { continue; }
        [$pid, $what] = explode('|', $k, 2);
        foreach (array_slice($lines, 0, 8) as $l) { $rows[] = ['person' => $names[(int) $pid]['name'], 'what' => $what, 'source' => $l['src'], 'date' => $l['date'], 'place' => $l['place']]; }
        if (++$n >= 60) { break; }
    }
    return ['rows' => $rows, 'groups' => $n];
}

/** 🖼 une vignette data: (JPEG, 160 px au plus) d'une image de l'app ; '' sinon */
function dl17_thumb(array $m): string
{
    if (!function_exists('imagecreatefromstring') || !defined('MEDIA_DIR')) { return ''; }
    foreach ([(string) $m['filename'], (string) $m['thumbnail']] as $f) {
        $name = basename($f); if ($name === '' || !preg_match('/\.(jpe?g|png|gif|webp)$/i', $name)) { continue; }
        $path = MEDIA_DIR . '/' . $name; if (!is_file($path) || filesize($path) > 25 * 1024 * 1024) { continue; }
        $info = @getimagesize($path); if (!is_array($info) || (int) $info[0] * (int) $info[1] > 40000000) { continue; }
        $im = @imagecreatefromstring((string) file_get_contents($path)); if (!$im) { continue; }
        $w = imagesx($im); $h = imagesy($im); $k = min(1, DL17_THUMB_PX / max($w, $h, 1));
        $t = imagecreatetruecolor(max(1, (int) round($w * $k)), max(1, (int) round($h * $k)));
        imagefill($t, 0, 0, imagecolorallocate($t, 255, 255, 255));
        imagecopyresampled($t, $im, 0, 0, 0, 0, imagesx($t), imagesy($t), $w, $h);
        foreach ([78, 60, 45] as $qual) { ob_start(); imagejpeg($t, null, $qual); $bytes = (string) ob_get_clean(); if ($bytes !== '' && strlen($bytes) <= DL17_THUMB_BYTES) { break; } }
        imagedestroy($t); imagedestroy($im);
        if ($bytes !== '' && strlen($bytes) <= DL17_THUMB_BYTES) { return 'data:image/jpeg;base64,' . base64_encode($bytes); }
    }
    return '';
}

/** 🖼 les ancêtres d'une personne (numéros Sosa) et leur portrait */
function dl17_faces(PDO $pdo, int $root, int $gens, bool $mask): array
{
    $h = dl17_hidden($pdo); $names = dl17_names($pdo, $mask); $par = dl17_parents($pdo);
    if ($root <= 0) { $root = (int) ($pdo->query('SELECT id FROM persons WHERE is_start=1 ORDER BY id LIMIT 1')->fetchColumn() ?: 0); }
    if ($root <= 0 || !isset($names[$root])) { return ['rows' => [], 'root' => 0]; }
    $sosa = [1 => $root]; $max = (1 << $gens) - 1;
    for ($s = 1; $s <= $max >> 1; $s++) { if (!isset($sosa[$s])) { continue; } [$fa, $mo] = $par[$sosa[$s]] ?? [0, 0]; if ($fa) { $sosa[2 * $s] = $fa; } if ($mo) { $sosa[2 * $s + 1] = $mo; } }
    $cols = array_flip(array_column($pdo->query('PRAGMA table_info(persons)')->fetchAll(PDO::FETCH_ASSOC), 'name'));
    $portrait = [];
    if (isset($cols['portrait_media_id'])) { foreach ($pdo->query('SELECT id, portrait_media_id FROM persons WHERE portrait_media_id IS NOT NULL') as $r) { $portrait[(int) $r['id']] = (int) $r['portrait_media_id']; } }
    $first = [];
    foreach ($pdo->query("SELECT ml.entity_id, ml.media_id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type='person' AND m.media_type IN ('image','photo','portrait') ORDER BY ml.position, ml.id") as $r) { $first[(int) $r['entity_id']] ??= (int) $r['media_id']; }
    $years = [];
    foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag AS tag, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI') GROUP BY e.person_id, t.gedcom_tag") as $r) {
        $k = in_array($r['tag'], ['DEAT', 'BURI'], true) ? 'd' : 'b'; $p = (int) $r['person_id']; $years[$p][$k] = min($years[$p][$k] ?? 99999, (int) $r['y']);
    }
    $rows = []; $mst = $pdo->prepare('SELECT filename, thumbnail FROM media WHERE id=?'); $hidden = 0;
    foreach ($sosa as $s => $pid) {
        if (!isset($names[$pid])) { $hidden++; continue; }
        $gen = (int) floor(log($s, 2)) + 1; $living = ($h[$pid] ?? '') === 'living';
        $img = '';
        if (!$living) { $mid = $portrait[$pid] ?? $first[$pid] ?? 0; if ($mid) { $mst->execute([$mid]); $m = $mst->fetch(PDO::FETCH_ASSOC); if ($m) { $img = dl17_thumb($m); } } }
        $y = $years[$pid] ?? [];
        $rows[] = ['sosa' => $s, 'gen' => $gen, 'name' => $names[$pid]['name'], 'dates' => $living && $mask ? '' : trim(($y['b'] ?? '') . '–' . ($y['d'] ?? ''), '–'), 'img' => $img];
    }
    return ['rows' => $rows, 'root' => $root, 'hidden' => $hidden];
}

/** 📏 « 1,65 m », « 1 m 65 », « 165 cm » → centimètres (ou null) */
function dl17_cm(string $t): ?int
{
    if (preg_match('/\b1\s*[,.]\s*(\d{2})\s*(?:m\b|$|\D)/u', $t, $m)) { return 100 + (int) $m[1]; }
    if (preg_match('/\b1\s*m\s*(\d{2})\b/u', $t, $m)) { return 100 + (int) $m[1]; }
    if (preg_match('/\b(1\d{2})\s*(?:cm|centim)/u', $t, $m)) { return (int) $m[1]; }
    return null;
}

/** 📏 les tailles lues dans les événements (« taille », « mesurant », registres matricules…) */
function dl17_heights(PDO $pdo, bool $mask): array
{
    $names = dl17_names($pdo, $mask); $by = [];
    $by0 = [];
    foreach ($pdo->query("SELECT e.person_id, MIN(e.year) AS y FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND e.year IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM') GROUP BY e.person_id") as $r) { $by0[(int) $r['person_id']] = (int) $r['y']; }
    $q = $pdo->query("SELECT e.person_id, e.year, COALESCE(e.title,'') || ' ' || COALESCE(e.description,'') AS txt FROM events e WHERE e.person_id IS NOT NULL AND (LOWER(COALESCE(e.title,'') || ' ' || COALESCE(e.description,'')) LIKE '%taille%' OR LOWER(COALESCE(e.description,'')) LIKE '%mesur%')");
    foreach ($q as $e) {
        $pid = (int) $e['person_id']; if (!isset($names[$pid]) || isset($by[$pid])) { continue; }
        $t = mb_strtolower((string) $e['txt']); $i = mb_strpos($t, 'taille'); if ($i === false) { $i = (int) mb_strpos($t, 'mesur'); }
        $cm = dl17_cm(mb_substr($t, $i, 40)); if ($cm === null || $cm < 120 || $cm > 215) { continue; }
        $cls = isset($by0[$pid]) ? $by0[$pid] + 20 : ($e['year'] !== null ? (int) $e['year'] : null);
        $by[$pid] = ['name' => $names[$pid]['name'], 'height' => $cm, 'year' => $cls];
        if (count($by) >= 200) { break; }
    }
    return ['rows' => array_values($by)];
}

/** 💰 la valeur des biens de chaque dossier de succession (la monnaie la plus fréquente) */
function dl17_heritages(PDO $pdo, bool $mask): array
{
    if (!dl17_has_table($pdo, 'succession_acts') || !dl17_has_table($pdo, 'succession_goods')) { return ['rows' => [], 'unit' => '', 'skipped' => 0]; }
    $names = dl17_names($pdo, $mask); $acts = []; $units = [];
    foreach ($pdo->query("SELECT g.act_id, g.value_amount AS v, TRIM(COALESCE(g.value_unit,'')) AS u FROM succession_goods g JOIN succession_acts a ON a.id=g.act_id WHERE a.deleted_at IS NULL AND g.value_amount IS NOT NULL AND g.value_amount > 0") as $g) {
        $u = mb_strtolower((string) $g['u']); $acts[(int) $g['act_id']][$u] = ($acts[(int) $g['act_id']][$u] ?? 0) + (float) $g['v']; $units[$u] = ($units[$u] ?? 0) + 1;
    }
    if (!$acts) { return ['rows' => [], 'unit' => '', 'skipped' => 0]; }
    arsort($units); $unit = (string) array_key_first($units);
    $who = [];
    foreach ($pdo->query("SELECT act_id, person_id, txt FROM succession_people WHERE zone='main' ORDER BY position, id") as $p) {
        $a = (int) $p['act_id']; if (isset($who[$a])) { continue; }
        $pid = (int) $p['person_id'];
        if ($pid > 0) { if (!isset($names[$pid])) { $who[$a] = ''; continue; } $who[$a] = $names[$pid]['name']; }
        else { $who[$a] = mb_substr(trim((string) $p['txt']), 0, 80); }
    }
    $info = []; foreach ($pdo->query('SELECT id, title, year FROM succession_acts WHERE deleted_at IS NULL') as $a) { $info[(int) $a['id']] = $a; }
    $rows = []; $skipped = 0;
    foreach ($acts as $a => $byU) {
        if (!isset($byU[$unit]) || !isset($info[$a])) { $skipped++; continue; }
        if (isset($who[$a]) && $who[$a] === '') { $skipped++; continue; } // une fiche confidentielle
        $rows[] = ['name' => ($who[$a] ?? '') ?: mb_substr((string) ($info[$a]['title'] ?: 'Succession'), 0, 80), 'value' => round($byU[$unit], 2), 'year' => $info[$a]['year'] !== null ? (int) $info[$a]['year'] : null];
    }
    return ['rows' => $rows, 'unit' => $unit, 'skipped' => $skipped];
}

function diagram_lot17_data(PDO $pdo, array $q): array
{
    $q = array_map(static fn($v) => is_scalar($v) ? (string) $v : '', $q);
    $what = (string) ($q['what'] ?? '');
    if (in_array($what, ['dates', 'households', 'deeds', 'dowries', 'careers', 'blended', 'weather', 'tourvisit'], true)) { // 📊 lot 17 ter (lib/diagram_lot17ter.php) ; 🚗 tourvisit : les lieux de « ▶ Rejouer la tournée »
        foreach (['root', 'gens'] as $k) { if (($q[$k] ?? '') !== '' && !preg_match('/^\d{1,9}$/', $q[$k])) { throw new LcndaBadInput('Valeur incorrecte : ' . $k . '.'); } }
        if (($q['which'] ?? '') !== '' && !in_array($q['which'], ['marr', 'bapt', 'birt'], true)) { throw new LcndaBadInput('Valeur incorrecte : which.'); }
        require_once __DIR__ . '/diagram_lot17ter.php';
        return diagram_lot17ter_data($pdo, $what, $q, ($q['share'] ?? '') === '1' || dl17_kiosk());
    }
    if (in_array($what, ['n5events', 'n5census', 'n5ages', 'n5filiation'], true)) { // 📊 douze diagrammes de plus (lib/diagram_nouveaux5.php)
        require_once __DIR__ . '/diagram_nouveaux5.php';
        return diagram_nouveaux5_data($pdo, $what, $q);
    }
    if ($what === 'ppmeteo') { // 🌱 diagrammes « pousses » : la station 🌦 la plus proche d'un lieu (lib/diagram_pousses.php)
        require_once __DIR__ . '/diagram_pousses.php';
        return diagram_pousses_data($pdo, $what, $q);
    }
    if ($what === 'p4texts') { // ➕ « plus 40 » (2e moitié) : les textes de la base, sans vivant ni fiche confidentielle (lib/diagram_plus40b.php)
        require_once __DIR__ . '/diagram_plus40b.php';
        return diagram_plus40b_texts($pdo, $q);
    }
    if (str_starts_with($what, 'p7')) { // 📊 les 7 diagrammes manquants : l'entonnoir, commune par commune (lib/diagram_plus7.php)
        require_once __DIR__ . '/diagram_plus7.php';
        return diagram_plus7_data($pdo, $what, $q);
    }
    if (str_starts_with($what, 'l18a')) { // 📊 lot 18 a : institutions d'une vie, échelle des qualités, portrait-robot (lib/diagram_lot18a.php)
        require_once __DIR__ . '/diagram_lot18a.php';
        return diagram_lot18a_data($pdo, $what, $q);
    }
    if (str_starts_with($what, 'p25')) { // ➕ « plus 25 » : délais, parrains, mères, noms dits, signatures, propriétaires, fiches, sources, cités, photos, lettres, ADN (lib/diagram_plus25.php)
        require_once __DIR__ . '/diagram_plus25.php';
        return diagram_plus25_data($pdo, $what, $q);
    }
    if (str_starts_with($what, 'l18b')) { // 📊 lot 18 b : prénoms, langues des actes, montants (Benford), population des lieux, rôles dans les actes, temps de recherche (lib/diagram_lot18b.php)
        require_once __DIR__ . '/diagram_lot18b.php';
        return diagram_lot18b_data($pdo, $what, $q);
    }
    if (str_starts_with($what, 'l18c')) { // 📊 lot 18 c : sources en bibliothèque, toile de tout, sources par personne, couleurs des photos, échelle d'accord, qualité des sources, lieux en arbre (lib/diagram_lot18c.php)
        require_once __DIR__ . '/diagram_lot18c.php';
        return diagram_lot18c_data($pdo, $what, $q);
    }
    if ($what === 'etefaits') { // 🎆 diagrammes étonnants, lot e : événements, sources, photo et contradictions de chacun (lib/diagram_etonnants-e.php)
        require_once __DIR__ . '/diagram_etonnants-e.php';
        return diagram_etonnants_e_data($pdo, $what, $q);
    }
    if (str_starts_with($what, 'hb')) { // 🛰 vus d'en haut, lot b : lieux et dates, population des communes (lib/diagram_haut_b.php)
        require_once __DIR__ . '/diagram_haut_b.php';
        return diagram_haut_b_data($pdo, $what, $q);
    }
    if (str_starts_with($what, 'vhf')) { // 🛰 vus d'en haut, lot f : pas, place, port, partage, échangeur, fouilles (lib/diagram_haut_f.php)
        require_once __DIR__ . '/diagram_haut_f.php';
        return diagram_haut_f_data($pdo, $what, $q);
    }
    if (!in_array($what, DL17_WHAT, true)) { throw new LcndaBadInput('Donnée inconnue.'); }
    foreach (['root', 'gens'] as $k) { if (($q[$k] ?? '') !== '' && !preg_match('/^\d{1,9}$/', $q[$k])) { throw new LcndaBadInput('Valeur incorrecte : ' . $k . '.'); } }
    $mask = ($q['share'] ?? '') === '1' || dl17_kiosk();
    if ($what === 'hidden') {
        $l = []; $p = [];
        foreach (dl17_hidden($pdo) as $id => $x) { if ($x === 'private') { $p[] = (int) $id; } elseif ($x === 'living') { $l[] = (int) $id; } }
        return ['living' => $l, 'private' => $p, 'mask' => $mask];
    }
    return match ($what) {
        'sources' => dl17_sources($pdo),
        'contradictions' => dl17_contradictions($pdo, $mask, ($q['all'] ?? '') === '1'),
        'faces' => dl17_faces($pdo, (int) ($q['root'] ?? 0), max(2, min(6, (int) ($q['gens'] ?? 4))), $mask),
        'heights' => dl17_heights($pdo, $mask),
        'heritages' => dl17_heritages($pdo, $mask),
    };
}
