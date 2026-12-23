<?php
declare(strict_types=1);

/**
 * LCNDA — 📊 « Compter dans ma base » : la source sur mesure de l'onglet « Depuis l'app → Graphique » des diagrammes
 * (assets/js/heritage-diagram-options.js). GET api.php?action=diagram_app_count&…
 *  - what    : ce qu'on compte — persons, births, baptisms, marriages, deaths, burials, events, families, places, media ;
 *  - distinct: 1 = chaque personne une seule fois par groupe (pour les événements) ;
 *  - le groupe de personnes et la période : dg_pop, dg_root, dg_gens, dg_label, dg_list, dg_q, dg_ids, dg_from, dg_to (lib/diagram_options.php) ;
 *  - by      : le regroupement (nom, prénom, sexe, métier, génération, commune, département, région, pays, siècle, décennie,
 *              année, mois, âge par 5 ou 10 ans, nombre d'enfants, cause de décès, sorte d'événement, sorte de média, rien) ;
 *  - series  : une série par sexe ou par siècle (colonnes empilées, pyramide, carte de chaleur…) ;
 *  - sort, limit, others : le tri, les N premiers, le reste dans « Autres » ; empty : 1 = montrer « Inconnu » ;
 *  - unit    : count (nombre), pct (part en %), avg (moyenne), median (médiane) — avec value : age_death, age_marriage, kids.
 *  - share=1 : comme ce qui sort de l’app, ni vivant ni fiche confidentielle, pour tout ce qu’on compte ; out=course : une valeur par nom et par tranche
 *    d’années (tstep), pour les diagrammes qui bougent (dac_course).
 * → {rows: [{label, value, values?}], series: [noms], total, counted, unit, unit_label}
 * Lecture seule, tout est borné ; une valeur inconnue est refusée (422). Rapide sur 5 000 personnes (quelques lectures, le reste en PHP).
 */

require_once __DIR__ . '/diagram_options.php';
require_once __DIR__ . '/diagram_chiffres.php'; // dchf_date, dchf_age, dchf_century, dchf_first_given

const DAC_WHAT = ['persons', 'births', 'baptisms', 'marriages', 'deaths', 'burials', 'events', 'families', 'places', 'media'];
const DAC_PERSON_BY = ['none', 'last_name', 'first_name', 'sex', 'occupation', 'generation', 'commune', 'county', 'state', 'country', 'century', 'decade', 'year', 'month', 'age5', 'age10', 'kids',
    'marr_age5', 'child_age5', 'branch', 'living', 'sourced', 'unions']; // + âge au (premier) mariage, âge au premier enfant, branche, vivant ou non, a une source, nombre d'unions
const DAC_BY = [
    'persons' => DAC_PERSON_BY, 'births' => DAC_PERSON_BY, 'baptisms' => DAC_PERSON_BY, 'burials' => DAC_PERSON_BY,
    'deaths' => [...DAC_PERSON_BY, 'cause'],
    'events' => [...DAC_PERSON_BY, 'type'],
    'marriages' => ['none', 'last_name', 'commune', 'county', 'state', 'country', 'century', 'decade', 'year', 'month', 'kids'],
    'families' => ['none', 'last_name', 'commune', 'county', 'state', 'country', 'century', 'decade', 'year', 'month', 'kids'],
    'places' => ['none', 'county', 'state', 'country'],
    'media' => ['none', 'mtype', 'last_name', 'century', 'decade', 'year'],
];
const DAC_TIME_BY = ['century', 'decade', 'year', 'month', 'age5', 'age10', 'generation', 'kids', 'marr_age5', 'child_age5', 'unions'];
const DAC_VALUES = ['persons' => ['age_death', 'age_marriage', 'kids', 'age_first_child'], 'births' => ['age_death', 'age_marriage', 'kids', 'age_first_child'], 'baptisms' => ['age_death', 'kids'],
    'deaths' => ['age_death', 'kids'], 'burials' => ['age_death'], 'events' => ['age_death'], 'marriages' => ['age_marriage', 'kids'], 'families' => ['age_marriage', 'kids'], 'places' => [], 'media' => []];
const DAC_MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const DAC_MEDIA_TYPES = ['image' => 'Photos', 'document' => 'Documents', 'audio' => 'Sons', 'video' => 'Vidéos'];

/** une valeur dans une liste fermée (vide → la valeur par défaut) */
function dac_enum(array $q, string $k, array $allowed, string $def, string $msg): string
{
    $v = dgo_scalar($q, $k);
    if ($v === '') { return $def; }
    if (!in_array($v, $allowed, true)) { dgo_bad($msg); }
    return $v;
}

function dac_bool(array $q, string $k, bool $def): bool
{
    $v = dgo_scalar($q, $k);
    if ($v === '') { return $def; }
    if (!in_array($v, ['0', '1', 'true', 'false'], true)) { dgo_bad('Réglage « ' . $k . ' » de mauvaise forme.'); }
    return $v === '1' || $v === 'true';
}

/** tous les réglages, vérifiés */
function dac_clean(array $q): array
{
    $rawWhat = dgo_scalar($q, 'what');
    $what = dac_is_measure($rawWhat) ? $rawWhat : dac_enum($q, 'what', DAC_WHAT, 'persons', 'Je ne sais pas compter cela.'); // le catalogue commun (plus bas)
    $byList = dac_is_measure($what) ? dac_measure_by($what) : DAC_BY[$what];
    $by = dac_enum($q, 'by', $byList, $what === 'places' ? 'county' : ($what === 'media' ? 'mtype' : (dac_is_measure($what) && !in_array('last_name', $byList, true) ? 'county' : 'last_name')), 'Ce regroupement ne va pas avec ce qu’on compte.');
    $series = dac_enum($q, 'series', ['', 'sex', 'century', 'branch', 'generation', 'county', 'country'], '', 'Séries inconnues.'); // branche, génération, lieu : aussi pour les petits multiples (⚙️ Personnaliser)
    if ($series === 'sex' && in_array($what, ['places', 'media', 'marriages', 'families'], true)) { dgo_bad('Une série par sexe ne va pas avec ce qu’on compte.'); }
    if ($series !== '' && $series === $by) { $series = ''; }
    $unit = dac_enum($q, 'unit', ['count', 'pct', 'avg', 'median', 'share', 'sum'], 'count', 'Unité inconnue.');
    $value = dac_enum($q, 'value', ['age_death', 'age_marriage', 'kids', 'age_first_child'], '', 'Valeur inconnue.');
    $mval = mb_substr(preg_replace('/[\x00-\x1f\x7f]/u', '', dgo_scalar($q, 'mval')) ?? '', 0, 80);
    $cert = dac_enum($q, 'cert', ['', 'probable', 'proved'], '', 'Certitude inconnue.');
    if (dac_is_measure($what)) {
        $mu = dac_measure($what)[1]; // une mesure du catalogue a son unité : une moyenne reste une moyenne
        if ($mu !== 'count') { $unit = $mu === 'sum' ? 'count' : $mu; } elseif (!in_array($unit, ['count', 'pct'], true)) { $unit = 'count'; }
        $value = '';
        $need = dac_measure($what)[3];
        if (in_array($need, ['surname', 'firstname', 'trade'], true) && trim($mval) === '') { dgo_bad('Écris la valeur à compter (un nom, un prénom, un métier).'); }
        if ($need === 'gen' && !preg_match('/^\d{1,2}$/', trim($mval))) { dgo_bad('Écris le numéro de la génération (1 = la personne de départ, 2 = ses parents…).'); }
    } elseif (in_array($unit, ['share', 'sum'], true)) { dgo_bad('Unité inconnue.'); } // une part (oui ÷ tous), un solde : seulement pour les mesures du catalogue
    if (!dac_is_measure($what) && in_array($unit, ['avg', 'median'], true)) {
        if (!DAC_VALUES[$what]) { dgo_bad('Pas de moyenne possible pour ce qu’on compte.'); }
        if ($value === '') { $value = DAC_VALUES[$what][0]; }
        if (!in_array($value, DAC_VALUES[$what], true)) { dgo_bad('Cette valeur ne va pas avec ce qu’on compte.'); }
    } else { $value = ''; }
    $limit = dgo_scalar($q, 'limit');
    if ($limit !== '' && !preg_match('/^\d{1,4}$/', $limit)) { dgo_bad('Nombre de valeurs de mauvaise forme.'); }
    $limit = $limit === '' ? (in_array($by, DAC_TIME_BY, true) ? 0 : 15) : min(200, (int) $limit);
    // « ＋ Critère » : les mêmes critères que Mes listes et les distributions (lib/my_lists.php), ET ou OU
    // (les diagrammes envoient maintenant dg_rules, lu avec le groupe par dgo_clean ; « rules » reste lu pour les réglages déjà gardés)
    $rules = []; $rawRules = dgo_scalar($q, 'rules');
    if ($rawRules !== '') {
        if (!function_exists('criteria_clean')) { require_once __DIR__ . '/my_lists.php'; }
        [$rules] = criteria_clean($rawRules, dgo_scalar($q, 'match'));
    }
    return ['what' => $what, 'by' => $by, 'series' => $series, 'unit' => $unit, 'value' => $value, 'limit' => $limit, 'rules' => $rules, 'match' => dgo_scalar($q, 'match') === 'any' ? 'any' : 'all',
        'sort' => dac_enum($q, 'sort', ['', 'big', 'small', 'az', 'za', 'natural'], '', 'Tri inconnu.'),
        'others' => dac_bool($q, 'others', true), 'empty' => dac_bool($q, 'empty', false), 'distinct' => dac_bool($q, 'distinct', false),
        'mval' => trim($mval), 'cert' => $cert, 'out' => dgo_scalar($q, 'out') === 'course' ? 'course' : dac_enum($q, 'out', ['', 'items', 'ids', 'count', 'dates'], '', 'Sortie inconnue.'),
        'opts' => dgo_clean($q)];
}

/** les personnes (sans les animaux) : nom, prénom, sexe, métier, meilleure naissance et meilleur décès avec leur lieu, enfants, premier mariage */
function dac_people(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) { return $cache; }
    $out = [];
    $hasKind = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('persons') WHERE name='kind'")->fetchColumn();
    foreach ($pdo->query('SELECT id, first_name, last_name, gender, COALESCE(occupation,\'\') AS occupation FROM persons' . ($hasKind ? " WHERE COALESCE(kind,'')<>'animal'" : '')) as $r) {
        $out[(int) $r['id']] = ['first' => (string) $r['first_name'], 'last' => trim((string) $r['last_name']), 'g' => (string) $r['gender'], 'occ' => (string) $r['occupation'],
            'b' => null, 'bp' => 0, 'br' => 9, 'd' => null, 'dp' => 0, 'dr' => 9, 'cause' => '', 'kids' => 0, 'm' => null, 'fc' => null, 'unions' => 0, 'src' => false, 'living' => ''];
    }
    $rank = ['BIRT' => 0, 'CHR' => 1, 'BAPM' => 2, 'DEAT' => 0, 'BURI' => 1];
    foreach ($pdo->query("SELECT e.person_id, t.gedcom_tag AS tag, e.sort_date, e.year, e.place_id, COALESCE(e.cause,'') AS cause FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI')") as $e) {
        $p = (int) $e['person_id']; if (!isset($out[$p])) { continue; }
        $birth = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true); [$k, $rk, $pk] = $birth ? ['b', 'br', 'bp'] : ['d', 'dr', 'dp'];
        $d = dchf_date($e['sort_date'], $e['year']);
        if ($rank[$e['tag']] < $out[$p][$rk] && ($d || !$out[$p][$k])) { if ($d) { $out[$p][$k] = $d; } $out[$p][$rk] = $rank[$e['tag']]; if ($e['place_id']) { $out[$p][$pk] = (int) $e['place_id']; } }
        if (!$out[$p][$pk] && $e['place_id']) { $out[$p][$pk] = (int) $e['place_id']; }
        if (!$birth && $e['tag'] === 'DEAT' && trim($e['cause']) !== '') { $out[$p]['cause'] = trim($e['cause']); }
    }
    foreach (dac_occupations($pdo) as $id => $v) { if (isset($out[$id])) { $out[$id]['occ'] = $v; } }
    foreach ($pdo->query('SELECT f.partner1_id, f.partner2_id, count(DISTINCT fc.child_id) AS n FROM families f JOIN family_children fc ON fc.family_id=f.id GROUP BY f.id') as $r) {
        foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $p) { if ($p && isset($out[$p])) { $out[$p]['kids'] += (int) $r['n']; } }
    }
    foreach (dac_marriages($pdo) as $m) { foreach ([$m['p1'], $m['p2']] as $p) { if ($p && isset($out[$p]) && $m['d'] && (!$out[$p]['m'] || $m['d'][0] < $out[$p]['m'][0])) { $out[$p]['m'] = $m['d']; } } }
    // la naissance du premier enfant, le nombre d'unions, une source sur la fiche ou un de ses événements, vivant ou non
    $firstKid = [];
    foreach ($pdo->query('SELECT f.partner1_id, f.partner2_id, fc.child_id FROM families f JOIN family_children fc ON fc.family_id=f.id') as $r) {
        $cb = $out[(int) $r['child_id']]['b'] ?? null; if (!$cb) { continue; }
        foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $p) { if ($p && isset($out[$p]) && (!$out[$p]['fc'] || [$cb[0], $cb[1], $cb[2]] < [$out[$p]['fc'][0], $out[$p]['fc'][1], $out[$p]['fc'][2]])) { $out[$p]['fc'] = $cb; } }
    }
    foreach ($pdo->query('SELECT partner1_id, partner2_id FROM families') as $r) { foreach ([(int) $r['partner1_id'], (int) $r['partner2_id']] as $p) { if ($p && isset($out[$p])) { $out[$p]['unions']++; } } }
    foreach ($pdo->query("SELECT DISTINCT entity_id FROM source_links WHERE entity_type='person'") as $r) { $p = (int) $r['entity_id']; if (isset($out[$p])) { $out[$p]['src'] = true; } }
    foreach ($pdo->query("SELECT DISTINCT e.person_id FROM source_links sl JOIN events e ON e.id=sl.entity_id WHERE sl.entity_type='event' AND e.person_id IS NOT NULL") as $r) { $p = (int) $r['person_id']; if (isset($out[$p])) { $out[$p]['src'] = true; } }
    foreach ($pdo->query('SELECT id, COALESCE(living_status,\'\') AS l FROM persons') as $r) { $p = (int) $r['id']; if (isset($out[$p])) { $out[$p]['living'] = (string) $r['l']; } }
    return $cache = $out;
}

/** le métier de chaque personne : le premier événement « Profession », sinon la fiche */
function dac_occupations(PDO $pdo): array
{
    $clean = static function (string $s): string {
        $s = trim(preg_split('/[,;\/|]/u', $s)[0] ?? ''); $s = preg_replace('/\s+/u', ' ', $s) ?? '';
        if ($s === '') { return ''; }
        $s = mb_strtolower(mb_substr($s, 0, 40)); return mb_strtoupper(mb_substr($s, 0, 1)) . mb_substr($s, 1);
    };
    $out = [];
    foreach ($pdo->query("SELECT id, COALESCE(occupation,'') AS o FROM persons WHERE TRIM(COALESCE(occupation,''))<>''") as $r) { $v = $clean((string) $r['o']); if ($v !== '') { $out[(int) $r['id']] = $v; } }
    foreach ($pdo->query("SELECT e.person_id, COALESCE(NULLIF(TRIM(e.title),''),NULLIF(TRIM(e.description),''),'') AS val FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.person_id IS NOT NULL AND t.gedcom_tag='OCCU' ORDER BY COALESCE(NULLIF(e.sort_date,''),'9999'), e.id") as $r) {
        $id = (int) $r['person_id']; if (!isset($out[$id])) { $v = $clean((string) $r['val']); if ($v !== '') { $out[$id] = $v; } }
    }
    return $out;
}

/** les familles : les deux conjoints, la date et le lieu du premier mariage, le nombre d'enfants */
function dac_marriages(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) { return $cache; }
    $out = [];
    foreach ($pdo->query('SELECT f.id, f.partner1_id, f.partner2_id, (SELECT count(DISTINCT fc.child_id) FROM family_children fc WHERE fc.family_id=f.id) AS kids FROM families f') as $r) {
        $out[(int) $r['id']] = ['id' => (int) $r['id'], 'p1' => (int) $r['partner1_id'], 'p2' => (int) $r['partner2_id'], 'kids' => (int) $r['kids'], 'd' => null, 'pl' => 0, 'has' => false];
    }
    foreach ($pdo->query("SELECT e.family_id, e.sort_date, e.year, e.place_id FROM events e JOIN event_types t ON t.id=e.event_type_id
        WHERE e.family_id IS NOT NULL AND t.gedcom_tag IN ('MARR','MRCI','MRRE','MARB','MARC') ORDER BY t.gedcom_tag='MARR' DESC, COALESCE(NULLIF(e.sort_date,''),'9999')") as $r) {
        $f = (int) $r['family_id']; if (!isset($out[$f]) || $out[$f]['has']) { continue; }
        $out[$f]['has'] = true; $out[$f]['d'] = dchf_date($r['sort_date'], $r['year']); $out[$f]['pl'] = (int) $r['place_id'];
    }
    return $cache = $out;
}

/** les lieux : nom, département, région, pays */
function dac_places(PDO $pdo): array
{
    static $cache = null;
    if ($cache !== null) { return $cache; }
    $out = [];
    foreach ($pdo->query("SELECT id, COALESCE(name,'') AS name, COALESCE(county,'') AS county, COALESCE(state,'') AS state, COALESCE(country,'') AS country FROM places") as $r) {
        $out[(int) $r['id']] = ['commune' => mb_substr(trim((string) $r['name']), 0, 80), 'county' => mb_substr(trim((string) $r['county']), 0, 80), 'state' => mb_substr(trim((string) $r['state']), 0, 80), 'country' => mb_substr(trim((string) $r['country']), 0, 80)];
    }
    return $cache = $out;
}

/** le nom d'une génération (1 = la personne de départ) */
function dac_gen_label(int $g, bool $up): string
{
    if ($up) { return match ($g) { 1 => '1 · la personne', 2 => '2 · parents', 3 => '3 · grands-parents', 4 => '4 · arrière-grands-parents', default => $g . ' · ' . str_repeat('arrière-', $g - 3) . 'grands-parents' }; }
    return match ($g) { 1 => '1 · la personne', 2 => '2 · enfants', 3 => '3 · petits-enfants', default => $g . ' · ' . str_repeat('arrière-', $g - 3) . 'petits-enfants' };
}

/**
 * 🎢 out=course (les diagrammes qui bougent, assets/js/heritage-diagram-course-donnees.js) : une valeur par nom et par tranche d'années.
 * → rows [[nom, année, valeur], …] (les 400 plus grands noms ; le reste réuni dans others [[année, valeur], …] : compté, pas nommé),
 *   step (tranche : 1, 5, 10, 50 ans, ou tstep), from, to, zero (une année sans rien vaut 0), geo {nom : [lat, lon]} pour un regroupement
 *   par lieu, no_date (combien n'ont pas d'année), counted. Une moyenne garde sa règle (dac_stat) dans chaque tranche.
 */
function dac_course(PDO $pdo, array $items, array $c, callable $keyOf, callable $valOf, int $step): array
{
    $avg = in_array($c['unit'], ['avg', 'median', 'share'], true); $none = 0; $L = []; $a = PHP_INT_MAX; $b = PHP_INT_MIN; $seen = [];
    foreach ($items as $it) {
        $k = $keyOf($it, $c['by']); if ($k === '') { if (!$c['empty']) { continue; } $k = 'Inconnu'; }
        if (!$it['d']) { $none++; continue; }
        $v = $avg ? $valOf($it) : (float) ($it['x']['w'] ?? 1); if ($v === null) { continue; }
        if ($c['distinct'] && in_array($c['what'], ['baptisms', 'burials', 'events'], true)) { $s = $k . '|' . ($it['who'][0] ?? 0); if (isset($seen[$s])) { continue; } $seen[$s] = true; }
        $y = (int) $it['d'][0]; $a = min($a, $y); $b = max($b, $y); $L[] = [(string) $k, $y, $v, $it['pl']];
    }
    if (!$L) { return ['rows' => [], 'others' => [], 'step' => 1, 'from' => null, 'to' => null, 'zero' => !$avg, 'geo' => (object) [], 'keys' => 0, 'no_date' => $none, 'counted' => 0]; }
    $span = $b - $a; $step = $step >= 1 && $step <= 200 ? $step : ($span <= 40 ? 1 : ($span <= 120 ? 5 : ($span <= 500 ? 10 : 50)));
    $bin = static fn(int $y): int => (int) (floor($y / $step) * $step);
    $cells = []; $tot = []; $pls = [];
    foreach ($L as [$k, $y, $v, $pl]) { $cells[$k][$bin($y)][] = $v; $tot[$k] = ($tot[$k] ?? 0) + ($avg ? 1 : abs($v)); if ($pl > 0) { $pls[$k][$pl] = ($pls[$k][$pl] ?? 0) + 1; } }
    uksort($tot, static fn($x, $y) => $tot[$y] <=> $tot[$x] ?: strcmp((string) $x, (string) $y));
    $rows = []; $rest = []; $geo = []; $n = 0; $keep = [];
    foreach (array_keys($tot) as $k) {
        $big = $n++ < 400; if ($big) { $keep[] = $k; } ksort($cells[$k]);
        foreach ($cells[$k] as $y => $vs) { if ($big) { $rows[] = [(string) $k, $y, round($avg ? dac_stat($vs, $c['unit']) : array_sum($vs), 2)]; } elseif (!$avg) { $rest[$y] = ($rest[$y] ?? 0) + array_sum($vs); } }
    }
    if (in_array($c['by'], ['commune', 'county', 'state', 'country'], true)) {
        $first = []; foreach ($keep as $k) { if (!empty($pls[$k])) { arsort($pls[$k]); $first[$k] = array_slice(array_keys($pls[$k]), 0, 12); } }
        $ll = []; $ids = $first ? array_unique(array_merge(...array_values($first))) : [];
        foreach (array_chunk($ids, 500) as $chunk) { foreach ($pdo->query('SELECT id, latitude, longitude FROM places WHERE id IN (' . implode(',', array_map('intval', $chunk)) . ')') as $r) { if (is_numeric($r['latitude']) && is_numeric($r['longitude']) && abs((float) $r['latitude']) <= 90 && abs((float) $r['longitude']) <= 180) { $ll[(int) $r['id']] = [(float) $r['latitude'], (float) $r['longitude']]; } } }
        foreach ($first as $k => $list) { $p = array_values(array_filter(array_map(static fn($id) => $ll[$id] ?? null, $list))); if ($p) { $geo[(string) $k] = [round(array_sum(array_column($p, 0)) / count($p), 4), round(array_sum(array_column($p, 1)) / count($p), 4)]; } }
    }
    ksort($rest); $others = []; foreach ($rest as $y => $v) { $others[] = [$y, round($v, 2)]; }
    return ['rows' => $rows, 'others' => $others, 'step' => $step, 'from' => $bin($a), 'to' => $bin($b), 'zero' => !$avg, 'geo' => (object) $geo, 'keys' => count($tot), 'no_date' => $none, 'counted' => count($L)];
}

/** le compte */
function diagram_app_count(PDO $pdo, array $q): array
{
    $t0 = microtime(true);
    if (dgo_scalar($q, 'meta') === '1') { return dac_meta($pdo); }
    $c = dac_clean($q); $o = $c['opts']; $what = $c['what']; $by = $c['by'];
    $keep = dgo_people($pdo, $o);
    if ($c['rules']) { // « ＋ Critère » : les personnes qui répondent aux critères, croisées avec le groupe
        $ruleIds = dac_rule_ids($pdo, $c['rules'], $c['match']);
        $keep = $keep === null ? $ruleIds : array_intersect_key($keep, $ruleIds);
    }
    if ($c['out'] === 'count') { // « ≈ 37 personnes correspondent (sur 3 861) · 12 dans ce groupe » : le compte du bloc « ＋ Ajouter un critère », et quelques noms
        $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']); $hid = [];
        if ($kiosk) { require_once __DIR__ . '/cartes_plus.php'; if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; } $hid = cp_hidden($pdo); }
        $total = (int) $pdo->query("SELECT count(*) FROM persons WHERE COALESCE(kind,'human')<>'animal'")->fetchColumn() - count($hid);
        $rules = $o['rules'] ? array_diff_key(criteria_person_ids($pdo, $o['rules'], $o['match']), $hid) : null;
        $group = $o['pop'] !== '' && $keep !== null ? array_diff_key($keep, $hid) : null; // le groupe ET les critères (dgo_people)
        $set = $group ?? $rules;
        $nNames = max(0, min(200, (int) (preg_match('/^\d{1,3}$/', dgo_scalar($q, 'names')) ? dgo_scalar($q, 'names') : 0)));
        $names = [];
        if ($nNames && $set) {
            $in = implode(',', array_map('intval', array_slice(array_keys($set), 0, 5000)));
            foreach ($pdo->query("SELECT id, first_name, last_name FROM persons WHERE id IN ($in) ORDER BY last_name COLLATE NOCASE, first_name COLLATE NOCASE LIMIT $nNames") as $r) { $names[] = ['id' => (int) $r['id'], 'name' => trim($r['first_name'] . ' ' . $r['last_name'])]; }
        }
        return ['n' => $rules === null ? null : count($rules), 'group' => $group === null ? null : count($group), 'total' => max(0, $total), 'names' => $names, 'ms' => (int) round((microtime(true) - $t0) * 1000)];
    }
    if ($c['out'] === 'ids') { // les personnes du groupe et des critères, pour les panneaux qui comptent sur l'arbre (ext.criteria.ids) ; en consultation, jamais une fiche cachée
        $kiosk = function_exists('kiosk_state') && !empty(kiosk_state()['on']); $hid = [];
        if ($kiosk) { require_once __DIR__ . '/cartes_plus.php'; if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; } $hid = cp_hidden($pdo); }
        $ids = $keep === null ? null : array_values(array_filter(array_map('intval', array_keys($keep)), static fn($id) => !isset($hid[$id])));
        return ['ids' => $ids, 'all' => $keep === null, 'n' => $ids === null ? null : count($ids), 'ms' => (int) round((microtime(true) - $t0) * 1000)];
    }
    $branch = [];
    if ($by === 'branch' || $c['series'] === 'branch') { foreach (dgn_sosa($pdo, dgn_root($pdo, $o['root']), 30, 120000) as $s => $id) { if ($s > 1 && !isset($branch[$id])) { $branch[$id] = (($s >> (strlen(decbin($s)) - 2)) & 1) === 0 ? 'Côté père' : 'Côté mère'; } } }
    // la génération : celle du groupe (ancêtres, descendants, branche), sinon celle des ancêtres de la personne de départ
    $gens = null; $up = $o['pop'] !== 'desc';
    if ($by === 'generation' || $c['series'] === 'generation') { $gens = in_array($o['pop'], ['anc', 'desc', 'pat', 'mat'], true) ? $keep : dgo_walk($pdo, dgn_root($pdo, $o['root']), 0, true); }
    $P = dac_people($pdo); $PL = dac_places($pdo);
    $inPop = static fn(int $p) => $p > 0 && isset($P[$p]) && ($keep === null || isset($keep[$p]));
    $inYear = static fn(?array $d) => ($o['from'] === null && $o['to'] === null) || ($d && ($o['from'] === null || $d[0] >= $o['from']) && ($o['to'] === null || $d[0] <= $o['to']));
    $isM = dac_is_measure($what);
    if ($isM) { // le catalogue : jamais un vivant ni une fiche confidentielle (mêmes règles que les cartes, cp_hidden)
        require_once __DIR__ . '/cartes_plus.php';
        if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; } // sinon cp_hidden() ne cache personne (appel depuis diagram_geo)
        $hidden = cp_hidden($pdo); $inPop0 = $inPop;
        $inPop = static fn(int $p) => $inPop0($p) && !isset($hidden[$p]);
    }

    // 🎢 ce qui sort de l'app (share=1 : vidéo, export, site, envoi) et le mode consultation : ni vivant ni fiche confidentielle, pour TOUT ce qu'on compte
    $hid = null; $ro = (function_exists('kiosk_state') && !empty(kiosk_state()['on'])) || (function_exists('lan_device') && (bool) lan_device());
    if (dgo_scalar($q, 'share') === '1' || ($c['out'] === 'course' && $ro)) {
        require_once __DIR__ . '/cartes_plus.php'; if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
        $hid = cp_hidden($pdo); $P = array_diff_key($P, $hid);
    }
    $out1 = static function (array $raw) use ($hid): bool { if ($hid) { foreach ($raw as $id) { if ($id && isset($hid[(int) $id])) { return false; } } } return true; }; // un événement où figure une personne cachée : pas compté

    // chaque chose comptée : [personnes, date, lieu, personne qui donne nom/sexe/métier, extra]
    $items = [];
    $add = static function (array $who, ?array $d, int $pl, int $ref, array $x = []) use (&$items) { $items[] = ['who' => $who, 'd' => $d, 'pl' => $pl, 'ref' => $ref, 'x' => $x]; };
    if ($isM) {
        $items = dac_measure_items($pdo, $what, $c, $o, $inPop, $inYear, $P);
        $sx = dgo_scalar($q, 'msex'); // le sexe (ET) : hommes, femmes
        if (in_array($sx, ['male', 'female'], true)) { $items = array_values(array_filter($items, static fn($it) => ($P[$it['ref']]['g'] ?? '') === $sx)); }
        if ($c['out'] === 'items') { // pour les cartes : chaque chose comptée, avec son lieu
            // [personne, lieu, année, valeur, poids] (+ mois avec months=1, 0 = inconnu : la carte des saisons ne garde que les dates avec le mois)
            $rows = []; foreach ($items as $it) { if ($it['pl'] > 0) { $rows[] = [$it['ref'], $it['pl'], $it['d'][0] ?? null, $it['x']['v'] ?? null, $it['x']['w'] ?? 1, (int) ($it['d'][1] ?? 0)]; } }
            if (dgo_scalar($q, 'months') !== '1') { $rows = array_map(static fn($r) => array_slice($r, 0, 5), $rows); } // le mois : seulement si on le demande (months=1)
            $rows = array_slice($rows, 0, 60000);
            $places = cp_places($pdo, array_column($rows, 1));
            return ['items' => $rows, 'places' => $places, 'people' => cp_people($pdo, array_slice(array_column($rows, 0), 0, 20000)), 'unit' => $c['unit'], 'what' => $what, 'counted' => count($items), 'ms' => (int) round((microtime(true) - $t0) * 1000)];
        }
    } elseif ($what === 'persons' || $what === 'births' || $what === 'deaths') {
        foreach ($P as $id => $p) {
            if (!$inPop($id)) { continue; }
            if ($what === 'deaths') { if (!$p['d'] && !$p['dp'] && $p['dr'] === 9) { continue; } if (!$inYear($p['d'])) { continue; } $add([$id], $p['d'], $p['dp'], $id); continue; }
            if ($what === 'births' && !$p['b'] && !$p['bp'] && $p['br'] === 9) { continue; }
            if (!$inYear($p['b'])) { continue; }
            $add([$id], $p['b'], $p['bp'], $id);
        }
    } elseif (in_array($what, ['baptisms', 'burials', 'events'], true)) {
        $where = $what === 'baptisms' ? "t.gedcom_tag IN ('CHR','BAPM')" : ($what === 'burials' ? "t.gedcom_tag='BURI'" : '1');
        $F = dac_marriages($pdo);
        foreach ($pdo->query("SELECT e.person_id, e.family_id, e.sort_date, e.year, e.place_id, t.label FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE $where") as $e) {
            $who = $e['person_id'] ? [(int) $e['person_id']] : (isset($F[(int) $e['family_id']]) ? array_values(array_filter([$F[(int) $e['family_id']]['p1'], $F[(int) $e['family_id']]['p2']])) : []);
            if (!$out1($who)) { continue; }
            $who = array_values(array_filter($who, $inPop)); if (!$who) { continue; }
            $d = dchf_date($e['sort_date'], $e['year']); if (!$inYear($d)) { continue; }
            $add($who, $d, (int) $e['place_id'], $who[0], ['type' => mb_substr(trim((string) $e['label']), 0, 60)]);
        }
    } elseif ($what === 'marriages' || $what === 'families') {
        foreach (dac_marriages($pdo) as $f) {
            if ($what === 'marriages' && !$f['has']) { continue; }
            if (!$out1([$f['p1'], $f['p2']])) { continue; }
            $who = array_values(array_filter([$f['p1'], $f['p2']], $inPop)); if (!$who) { continue; }
            if (!$inYear($f['d'])) { continue; }
            $husband = $f['p1'] && ($P[$f['p1']]['g'] ?? '') !== 'female' ? $f['p1'] : ($f['p2'] ?: $f['p1']);
            $add($who, $f['d'], $f['pl'], $husband, ['kids' => $f['kids'], 'fam' => $f]);
        }
    } elseif ($what === 'places') {
        $used = [];
        foreach ($pdo->query('SELECT e.place_id, e.person_id, f.partner1_id, f.partner2_id, e.sort_date, e.year FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.place_id IS NOT NULL') as $e) {
            $pl = (int) $e['place_id']; if (isset($used[$pl]) || !isset($PL[$pl])) { continue; }
            if (!$out1([$e['person_id'], $e['partner1_id'], $e['partner2_id']])) { continue; }
            $who = array_filter([(int) $e['person_id'], (int) $e['partner1_id'], (int) $e['partner2_id']], $inPop); if ($keep !== null && !$who) { continue; }
            if (!$inYear(dchf_date($e['sort_date'], $e['year']))) { continue; }
            $used[$pl] = true; $add(array_values($who), null, $pl, 0);
        }
    } elseif ($what === 'media') {
        $links = [];
        foreach ($pdo->query("SELECT media_id, entity_id FROM media_links WHERE entity_type='person' ORDER BY position") as $l) { $links[(int) $l['media_id']][] = (int) $l['entity_id']; }
        foreach ($pdo->query("SELECT id, media_type, COALESCE(date_text,'') AS dt FROM media") as $m) {
            if (!$out1($links[(int) $m['id']] ?? [])) { continue; }
            $who = array_values(array_filter($links[(int) $m['id']] ?? [], $inPop)); if ($keep !== null && !$who) { continue; }
            $d = preg_match('/(?<!\d)(\d{3,4})(?!\d)/', (string) $m['dt'], $mm) ? [(int) $mm[1], 0, 0, false] : null;
            if (!$inYear($d)) { continue; }
            $add($who, $d, 0, $who[0] ?? 0, ['mtype' => DAC_MEDIA_TYPES[(string) $m['media_type']] ?? 'Autres médias']);
        }
    }

    // 🗓 out=dates (calendrier, rose des mois, spirale, crises : « ＋ Ajouter une donnée ») : chaque chose comptée par sa date,
    // sans lieu ni regroupement — [« année-mois-jour », nombre] (mois et jour à 00 quand ils ne sont pas connus) ; mêmes filtres, jamais un vivant caché
    if ($c['out'] === 'dates') {
        $days = []; $none = 0;
        foreach ($items as $it) { $d = $it['d']; if (!$d) { $none++; continue; } $k = sprintf('%d-%02d-%02d', $d[0], $d[1], $d[2]); $days[$k] = ($days[$k] ?? 0) + ($it['x']['w'] ?? 1); }
        $out = []; foreach ($days as $k => $n) { $out[] = [(string) $k, $n]; }
        usort($out, static fn($a, $b) => strnatcmp($a[0], $b[0]));
        return ['dates' => array_slice($out, 0, 40000), 'no_date' => $none, 'counted' => count($items), 'what' => $what, 'ms' => (int) round((microtime(true) - $t0) * 1000)];
    }

    // la valeur d'une chose pour un regroupement
    $sexL = static fn(string $g) => ['male' => 'Hommes', 'female' => 'Femmes'][$g] ?? '';
    $ageOf = static function (array $it) use ($P, $what): ?int {
        $p = $P[$it['ref']] ?? null; if (!$p || !$p['b']) { return null; }
        if (in_array($what, ['marriages', 'families'], true)) { return $it['d'] ? dchf_age($p['b'], $it['d']) : null; }
        return $p['d'] ? dchf_age($p['b'], $p['d']) : null;
    };
    $keyOf = static function (array $it, string $how) use ($P, $PL, $gens, $up, $sexL, $ageOf, $branch): string {
        $p = $P[$it['ref']] ?? null; $d = $it['d']; $pl = $PL[$it['pl']] ?? null;
        switch ($how) {
            case 'none': return 'Tout';
            case 'last_name': return $p ? mb_strtoupper(mb_substr($p['last'], 0, 60)) : '';
            case 'first_name': return $p ? dchf_first_given($p['first']) : '';
            case 'sex': return $p ? $sexL($p['g']) : '';
            case 'occupation': return $p ? $p['occ'] : '';
            case 'generation': $g = $gens[$it['ref']] ?? null; return is_int($g) ? dac_gen_label($g, $up) : '';
            case 'commune': case 'county': case 'state': case 'country': return $pl ? $pl[$how] : '';
            case 'century': return $d ? dchf_century($d[0]) : '';
            case 'decade': return $d ? (intdiv($d[0], 10) * 10) . '–' . (intdiv($d[0], 10) * 10 + 9) : '';
            case 'year': return $d ? (string) $d[0] : '';
            case 'month': return $d && $d[1] >= 1 && $d[1] <= 12 ? DAC_MONTHS[$d[1] - 1] : '';
            case 'age5': case 'age10': $a = $ageOf($it); if ($a === null) { return ''; } $s = $how === 'age5' ? 5 : 10; $b = intdiv($a, $s) * $s; return $b . '–' . ($b + $s - 1) . ' ans';
            case 'kids': $k = $it['x']['kids'] ?? ($p['kids'] ?? null); return $k === null ? '' : ($k >= 10 ? '10 et plus' : (string) $k);
            case 'cause': return $p ? mb_substr($p['cause'], 0, 60) : '';
            case 'type': return (string) ($it['x']['type'] ?? '');
            case 'mtype': return (string) ($it['x']['mtype'] ?? '');
            case 'marr_age5': case 'child_age5':
                $to = $how === 'marr_age5' ? ($p['m'] ?? null) : ($p['fc'] ?? null); if (!$p || !$p['b'] || !$to) { return ''; }
                $a = dchf_age($p['b'], $to); if ($a === null || $a < 10) { return ''; } $b = intdiv($a, 5) * 5; return $b . '–' . ($b + 4) . ' ans';
            case 'branch': return $branch[$it['ref']] ?? '';
            case 'living': return !$p ? '' : ($p['living'] === 'living' ? 'En vie' : ($p['d'] || $p['living'] === 'deceased' ? 'Décédé(e)' : ''));
            case 'sourced': return !$p ? '' : ($p['src'] ? 'Avec une source' : 'Sans source');
            case 'unions': return !$p ? '' : ($p['unions'] >= 4 ? '4 et plus' : (string) $p['unions']);
        }
        return '';
    };
    // l'ordre naturel des regroupements dans le temps
    $orderOf = static function (string $how, string $k): float {
        if ($k === '') { return INF; }
        if ($how === 'month') { $i = array_search($k, DAC_MONTHS, true); return $i === false ? 99 : $i; }
        if ($how === 'century') { $r = ['I' => 1, 'V' => 5, 'X' => 10]; $s = preg_replace('/e s\.$/', '', $k); $n = 0; $prev = 0; foreach (array_reverse(str_split($s)) as $ch) { $v = $r[$ch] ?? 0; $n += $v < $prev ? -$v : $v; $prev = max($prev, $v); } return $n ?: (float) $k; }
        if (preg_match('/^-?\d+/', $k, $m)) { return (float) $m[0]; }
        return 0;
    };
    $valOf = static function (array $it) use ($P, $c, $what, $ageOf, $isM): ?float {
        if ($isM) { return isset($it['x']['v']) ? (float) $it['x']['v'] : null; } // la valeur de la mesure (âge, enfants, a signé)
        if ($c['value'] === 'kids') { return (float) ($it['x']['kids'] ?? ($P[$it['ref']]['kids'] ?? 0)); }
        if ($c['value'] === 'age_first_child') { $p = $P[$it['ref']] ?? null; if (!$p || !$p['b'] || !$p['fc']) { return null; } $a = dchf_age($p['b'], $p['fc']); return $a === null || $a < 10 ? null : (float) $a; }
        if ($c['value'] === 'age_marriage') {
            if (in_array($what, ['marriages', 'families'], true)) { $a = $ageOf($it); return $a === null ? null : (float) $a; }
            $p = $P[$it['ref']] ?? null; if (!$p || !$p['b'] || !$p['m']) { return null; } $a = dchf_age($p['b'], $p['m']); return $a === null ? null : (float) $a;
        }
        $p = $P[$it['ref']] ?? null; if (!$p || !$p['b'] || !$p['d']) { return null; } $a = dchf_age($p['b'], $p['d']); return $a === null ? null : (float) $a;
    };

    $unitLabel = match ($c['unit']) { 'pct', 'share' => '%', 'avg', 'median' => $isM ? (in_array($what, ['fam_kids', 'kids_woman'], true) ? 'enfants' : 'ans') : ($c['value'] === 'kids' ? 'enfants' : 'ans'), default => '' };
    if ($c['out'] === 'course') { return dac_course($pdo, $items, $c, $keyOf, $valOf, (int) dgo_scalar($q, 'tstep')) + ['unit' => $c['unit'], 'unit_label' => $unitLabel, 'what' => $what, 'by' => $by, 'ms' => (int) round((microtime(true) - $t0) * 1000)]; }

    // regrouper : groupe → série → [nombre, valeurs, personnes vues]
    $groups = []; $seriesTot = []; $counted = 0; $avg = in_array($c['unit'], ['avg', 'median', 'share'], true);
    foreach ($items as $it) {
        $k = $keyOf($it, $by);
        if ($k === '' && !$c['empty']) { continue; }
        $s = $c['series'] === '' ? '' : $keyOf($it, $c['series']);
        if ($c['series'] !== '' && $s === '') { $s = 'Inconnu'; }
        $v = $avg ? $valOf($it) : null; if ($avg && $v === null) { continue; }
        $g = &$groups[$k][$s];
        if ($g === null) { $g = ['n' => 0, 'v' => [], 'seen' => [], 'ids' => []]; }
        foreach ($it['who'] as $wid) { if (count($g['ids']) < 400) { $g['ids'][$wid] = true; } } // pour le clic : la liste des personnes
        if ($c['distinct'] && in_array($what, ['baptisms', 'burials', 'events'], true)) { $pid = $it['who'][0] ?? 0; if (isset($g['seen'][$pid])) { unset($g); continue; } $g['seen'][$pid] = true; }
        $g['n'] += $it['x']['w'] ?? 1; if ($avg) { $g['v'][] = $v; } // un poids : −1 / +1 pour le solde arrivées − départs
        unset($g);
        $seriesTot[$s] = ($seriesTot[$s] ?? 0) + 1; $counted++;
    }
    // les séries : les 12 plus grandes (par siècle : dans l'ordre du temps)
    $seriesNames = array_keys($seriesTot);
    if ($c['series'] !== '') {
        usort($seriesNames, static fn($a, $b) => in_array($c['series'], ['century', 'generation'], true) ? $orderOf($c['series'], $a) <=> $orderOf($c['series'], $b) : ($seriesTot[$b] <=> $seriesTot[$a] ?: strcmp($a, $b)));
        $seriesNames = array_slice($seriesNames, 0, 12);
    } else { $seriesNames = ['']; }
    $sum = static fn(array $byS) => array_sum(array_map(static fn($x) => $x['n'], $byS));
    $rows = [];
    foreach ($groups as $k => $byS) { $rows[] = ['k' => (string) $k, 'n' => $sum($byS), 's' => $byS]; }
    // le tri
    $time = in_array($by, DAC_TIME_BY, true);
    $sort = $c['sort'] === '' ? ($time ? 'natural' : 'big') : $c['sort'];
    $metric = static function (array $r) use ($avg, $c): float { if (!$avg) { return $r['n']; } $all = []; foreach ($r['s'] as $x) { array_push($all, ...$x['v']); } return dac_stat($all, $c['unit']); };
    usort($rows, static function ($a, $b) use ($sort, $by, $orderOf, $metric) {
        if ($a['k'] === '' xor $b['k'] === '') { return $a['k'] === '' ? 1 : -1; } // « Inconnu » à la fin
        return match ($sort) {
            'natural' => $orderOf($by, $a['k']) <=> $orderOf($by, $b['k']) ?: strcmp($a['k'], $b['k']),
            'small' => $metric($a) <=> $metric($b) ?: strcmp($a['k'], $b['k']),
            'az' => strcmp(dac_fold($a['k']), dac_fold($b['k'])),
            'za' => strcmp(dac_fold($b['k']), dac_fold($a['k'])),
            default => $metric($b) <=> $metric($a) ?: strcmp($a['k'], $b['k']),
        };
    });
    // les N premiers, le reste dans « Autres »
    $rest = [];
    if ($c['limit'] > 0 && count($rows) > $c['limit']) { $rest = array_slice($rows, $c['limit']); $rows = array_slice($rows, 0, $c['limit']); }
    $rows = array_slice($rows, 0, 200);
    if ($rest && $c['others']) {
        $o2 = ['k' => 'Autres', 'n' => 0, 's' => [], 'other' => true];
        foreach ($rest as $r) { $o2['n'] += $r['n']; foreach ($r['s'] as $s => $x) { $o2['s'][$s] ??= ['n' => 0, 'v' => []]; $o2['s'][$s]['n'] += $x['n']; array_push($o2['s'][$s]['v'], ...$x['v']); } }
        $rows[] = $o2;
    }
    // l'unité
    $total = $counted;
    $num = static function (array $x) use ($c, $total): float {
        return match ($c['unit']) { 'pct' => $total ? round($x['n'] / $total * 100, 1) : 0.0, 'avg', 'median', 'share' => round(dac_stat($x['v'], $c['unit']), 1), default => (float) $x['n'] };
    };
    $out = [];
    foreach ($rows as $r) {
        $label = $r['k'] === '' ? 'Inconnu' : $r['k'];
        $idsOf = static fn(?array $x) => implode(',', array_slice(array_keys($x['ids'] ?? []), 0, 400));
        if ($c['series'] === '') { $x = $r['s'][''] ?? ['n' => 0, 'v' => []]; $out[] = ['label' => $label, 'value' => $num($x), 'ids' => empty($r['other']) ? $idsOf($x) : '']; continue; }
        $vals = array_map(static fn($s) => isset($r['s'][$s]) ? $num($r['s'][$s]) : 0.0, $seriesNames);
        $all = ['n' => $r['n'], 'v' => []]; foreach ($r['s'] as $x) { array_push($all['v'], ...$x['v']); }
        $out[] = ['label' => $label, 'value' => $num($all), 'values' => $vals, 'ids_s' => empty($r['other']) ? array_map(static fn($s) => $idsOf($r['s'][$s] ?? null), $seriesNames) : []];
    }
    return ['rows' => $out, 'series' => $c['series'] === '' ? [] : array_values($seriesNames), 'total' => $total, 'counted' => $counted,
        'unit' => $c['unit'], 'unit_label' => $unitLabel, 'what' => $what, 'by' => $by, 'people' => $keep === null ? count($P) : count(array_intersect_key($keep, $P)), 'ms' => (int) round((microtime(true) - $t0) * 1000)];
}

/** les personnes qui répondent aux critères « ＋ Critère » (moteur de Mes listes) : id → true */
function dac_rule_ids(PDO $pdo, array $rules, string $match): array
{
    if (!function_exists('criteria_person_ids')) { require_once __DIR__ . '/my_lists.php'; }
    $GLOBALS['LCNDA_CRIT_APPLIED'] = true;
    return criteria_person_ids($pdo, $rules, $match); // sans limite (avant : les 3 000 premières lignes de la liste)
}

/** pour ranger de A à Z sans tenir compte des accents ni des capitales */
function dac_fold(string $s): string
{
    return strtr(mb_strtolower($s), ['à' => 'a', 'â' => 'a', 'ä' => 'a', 'á' => 'a', 'ç' => 'c', 'é' => 'e', 'è' => 'e', 'ê' => 'e', 'ë' => 'e', 'î' => 'i', 'ï' => 'i', 'í' => 'i', 'ô' => 'o', 'ö' => 'o', 'ó' => 'o', 'ù' => 'u', 'û' => 'u', 'ü' => 'u', 'ú' => 'u', 'ÿ' => 'y', 'œ' => 'oe', 'æ' => 'ae']);
}

/** moyenne ou médiane */
function dac_stat(array $v, string $unit): float
{
    if (!$v) { return 0.0; }
    if ($unit === 'median') { sort($v); $n = count($v); return $n % 2 ? (float) $v[intdiv($n, 2)] : ($v[$n / 2 - 1] + $v[$n / 2]) / 2; }
    if ($unit === 'share') { return array_sum($v) / count($v) * 100; } // une part : la moyenne de 0 et de 1, en %
    return array_sum($v) / count($v);
}

/* ═════════ Le catalogue « Ce qu'on compte » commun à tous les diagrammes (cartes comprises) ═════════
 * Une seule liste, lue par assets/js/heritage-diagram-options.js (DGO.MESURES) : chaque mesure dit son groupe, son unité
 * (count nombre, avg moyenne, median médiane, share part en %), où elle se place (lieu de l'événement, de naissance, de décès…)
 * et si elle demande une personne (dg_root) ou une valeur (mval : un nom, un prénom, un métier, une génération, un secteur).
 * Une passe de lecture par mesure ; jamais un vivant ni une fiche confidentielle (cp_hidden, comme lib/cartes_plus*.php).
 * Filtres communs (ET) : le groupe et la période (dg_*), « ＋ Critère » (rules, « pas » = sauf), le sexe (msex),
 * la certitude minimale (cert : probable, proved — lib/cartes_plus4.php, cp4_level).
 * out=items : chaque chose comptée avec son lieu [personne, lieu, année, valeur, poids (, mois avec months=1)] et la position des lieux (pour les cartes).
 * meta=1 : les sortes d'événements de la base (les nouvelles apparaissent seules), noms, prénoms, métiers, secteurs. */
const DAC_MEASURES = [
    // clé => [groupe, unité, placé au lieu de…, il faut… (''|person|surname|firstname|trade|sector|gen), regroupements]
    'ev_marc' => ['events', 'count', 'event', '', 'event'], 'ev_div' => ['events', 'count', 'event', '', 'event'],
    'ev_resi' => ['events', 'count', 'event', '', 'event'], 'ev_cens' => ['events', 'count', 'event', '', 'event'],
    'ev_occu' => ['events', 'count', 'event', '', 'event'], 'ev_milt' => ['events', 'count', 'event', '', 'event'],
    'ev_emig' => ['events', 'count', 'event', '', 'event'], 'ev_immi' => ['events', 'count', 'event', '', 'event'],
    'ev_natu' => ['events', 'count', 'event', '', 'event'], 'ev_will' => ['events', 'count', 'event', '', 'event'],
    'p_death' => ['persons', 'count', 'death', '', 'person'], 'p_life' => ['persons', 'count', 'life', '', 'person'],
    'p_men' => ['persons', 'count', 'birth', '', 'person'], 'p_women' => ['persons', 'count', 'birth', '', 'person'],
    'p_infant' => ['persons', 'count', 'death', '', 'person'], 'p_cent' => ['persons', 'count', 'death', '', 'person'],
    'p_anc' => ['persons', 'count', 'birth', 'person', 'person'], 'p_pat' => ['persons', 'count', 'birth', 'person', 'person'],
    'p_mat' => ['persons', 'count', 'birth', 'person', 'person'], 'p_desc' => ['persons', 'count', 'birth', 'person', 'person'],
    'p_gen' => ['persons', 'count', 'birth', 'gen', 'person'], 'p_surname' => ['persons', 'count', 'birth', 'surname', 'person'],
    'p_first' => ['persons', 'count', 'birth', 'firstname', 'person'],
    'mv_dep' => ['moves', 'count', 'birth', '', 'person'], 'mv_arr' => ['moves', 'count', 'death', '', 'person'],
    'mv_stay' => ['moves', 'count', 'birth', '', 'person'], 'mv_net' => ['moves', 'sum', 'both', '', 'place'],
    'fam_couples' => ['families', 'count', 'marriage', '', 'family'], 'fam_kids' => ['families', 'avg', 'marriage', '', 'family'],
    'fam_mixed' => ['families', 'count', 'marriage', '', 'family'],
    'age_death' => ['ages', 'avg', 'death', '', 'person'], 'age_death_med' => ['ages', 'median', 'death', '', 'person'],
    'age_marr1' => ['ages', 'avg', 'marriage', '', 'person'], 'age_gap' => ['ages', 'avg', 'marriage', '', 'family'],
    'kids_woman' => ['ages', 'avg', 'birth', '', 'person'], 'signed' => ['ages', 'share', 'event', '', 'person'],
    'r_sources' => ['research', 'count', 'event', '', 'person'], 'r_transcribed' => ['research', 'count', 'event', '', 'person'],
    'r_media' => ['research', 'count', 'event', '', 'person'], 'r_nosource' => ['research', 'count', 'birth', '', 'person'],
    'r_registers' => ['research', 'count', 'place', '', 'place'], 'r_proof' => ['research', 'count', 'event', '', 'person'],
    'tr_sector' => ['trades', 'count', 'event', 'sector', 'person'], 'tr_one' => ['trades', 'count', 'event', 'trade', 'person'],
];
/** les balises (et mots des libellés) de chaque sorte d'événement du catalogue */
const DAC_EV_TAGS = [
    'ev_marc' => [['MARC', 'MARS', 'MARL'], '/contrat|convention/u'], 'ev_div' => [['DIV', 'DIVF', 'ANUL'], '/divorce/u'],
    'ev_resi' => [['RESI'], ''], 'ev_cens' => [['CENS'], ''], 'ev_occu' => [['OCCU'], ''],
    'ev_milt' => [['_MILT', '_MILTID'], '/milit|conscri|incorporation|recrutement|matricule/u'], 'ev_emig' => [['EMIG'], '/émigr|emigr/u'],
    'ev_immi' => [['IMMI'], '/immigr/u'], 'ev_natu' => [['NATU'], '/naturalis/u'], 'ev_will' => [['WILL', 'PROB'], '/testament|succession|inventaire après/u'],
];
/** les balises déjà comptées par une mesure fixe (le reste apparaît comme « sorte d'événement de ma base ») */
const DAC_FIXED_TAGS = ['BIRT', 'CHR', 'BAPM', 'DEAT', 'BURI', 'CREM', 'MARR', 'MARC', 'MARS', 'MARL', 'DIV', 'DIVF', 'ANUL', 'RESI', 'CENS', 'OCCU', '_MILT', '_MILTID', 'EMIG', 'IMMI', 'NATU', 'WILL', 'PROB'];
const DAC_PLACE_BY = ['commune', 'county', 'state', 'country', 'century', 'decade', 'year', 'none'];

/** est-ce une mesure du catalogue (ou une sorte d'événement de la base « type:12 ») ? */
function dac_is_measure(string $what): bool
{
    return isset(DAC_MEASURES[$what]) || (bool) preg_match('/^type:\d{1,9}$/', $what);
}

/** la fiche d'une mesure : [groupe, unité, placé, il faut, regroupements] */
function dac_measure(string $what): array
{
    return DAC_MEASURES[$what] ?? ['events', 'count', 'event', '', 'event'];
}

/** les regroupements possibles d'une mesure */
function dac_measure_by(string $what): array
{
    $k = dac_measure($what)[4];
    return match ($k) { 'event' => [...DAC_PERSON_BY, 'type'], 'family' => DAC_BY['families'], 'place' => DAC_PLACE_BY, default => DAC_PERSON_BY };
}

/** les sortes d'événements de la base : id → [balise, libellé, scope] */
function dac_event_types(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = [];
    foreach ($pdo->query('SELECT id, COALESCE(gedcom_tag,\'\') AS tag, label, scope FROM event_types') as $t) { $memo[(int) $t['id']] = [strtoupper(trim((string) $t['tag'])), trim((string) $t['label']), (string) $t['scope']]; }
    return $memo;
}

/** les sortes d'événements d'une mesure « ev_* » ou « type:12 » */
function dac_type_ids(PDO $pdo, string $what): array
{
    $T = dac_event_types($pdo);
    if (preg_match('/^type:(\d+)$/', $what, $m)) { return isset($T[(int) $m[1]]) ? [(int) $m[1]] : [0]; }
    [$tags, $re] = DAC_EV_TAGS[$what] ?? [[], ''];
    $ids = [];
    foreach ($T as $id => [$tag, $label]) { if (in_array($tag, $tags, true) || ($re !== '' && preg_match($re, mb_strtolower($label)))) { $ids[] = $id; } }
    return $ids ?: [0];
}

/** la solidité de chaque événement (dossiers de preuve, qualité des sources, « doute ») : id → proved|probable|supposed|unsourced|refuted */
function dac_cert_levels(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    require_once __DIR__ . '/cartes_plus4.php';
    $quals = []; $cases = [];
    foreach ($pdo->query("SELECT entity_id, quality FROM source_links WHERE entity_type='event'") as $r) { $v = trim((string) $r['quality']); $quals[(int) $r['entity_id']][] = preg_match('/^[0-3]$/', $v) ? (int) $v : null; }
    try { foreach ($pdo->query("SELECT event_id, certainty FROM proof_cases WHERE deleted_at='' AND event_id IS NOT NULL AND certainty<>'tocheck' ORDER BY updated_at, id") as $r) { $cases[(int) $r['event_id']] = (string) $r['certainty']; } } catch (Throwable $_) {}
    $memo = [];
    foreach ($pdo->query('SELECT id, fact_confidence FROM events') as $e) { $id = (int) $e['id']; $memo[$id] = cp4_level($cases[$id] ?? null, $quals[$id] ?? [], (string) $e['fact_confidence'])[0]; }
    return $memo;
}

/** la certitude d'un événement est-elle assez bonne ? ('' = tout) */
function dac_cert_ok(PDO $pdo, string $cert, int $eventId): bool
{
    if ($cert === '' || $eventId <= 0) { return true; }
    $lvl = dac_cert_levels($pdo)[$eventId] ?? 'unsourced';
    return $cert === 'proved' ? $lvl === 'proved' : in_array($lvl, ['proved', 'probable'], true);
}

/** le meilleur événement de naissance et de décès de chaque personne (pour la certitude des mesures « personnes ») : id → [naissance, décès] */
function dac_vital_events(PDO $pdo): array
{
    static $memo = null;
    if ($memo !== null) { return $memo; }
    $memo = []; $rank = ['BIRT' => 0, 'CHR' => 1, 'BAPM' => 2, 'DEAT' => 0, 'BURI' => 1, 'CREM' => 2]; $best = [];
    foreach ($pdo->query("SELECT e.id, e.person_id, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE e.person_id IS NOT NULL AND t.gedcom_tag IN ('BIRT','CHR','BAPM','DEAT','BURI','CREM')") as $e) {
        $p = (int) $e['person_id']; $i = in_array($e['tag'], ['BIRT', 'CHR', 'BAPM'], true) ? 0 : 1; $r = $rank[$e['tag']];
        if (!isset($best[$p][$i]) || $r < $best[$p][$i]) { $best[$p][$i] = $r; $memo[$p][$i] = (int) $e['id']; }
    }
    return $memo;
}

/** les choses comptées d'une mesure du catalogue : [{who, d, pl, ref, x: {v?, w?, type?, eid?}}] */
function dac_measure_items(PDO $pdo, string $what, array $c, array $o, callable $inPop, callable $inYear, array $P): array
{
    $items = [];
    $add = static function (array $who, ?array $d, int $pl, int $ref, array $x = []) use (&$items) { $items[] = ['who' => $who, 'd' => $d, 'pl' => $pl, 'ref' => $ref, 'x' => $x]; };
    $cert = $c['cert']; $mval = $c['mval']; $fold = static fn(string $s) => cp_fold($s);
    $vital = $cert !== '' ? dac_vital_events($pdo) : [];
    $certP = static fn(int $p, int $i) => $cert === '' || dac_cert_ok($pdo, $cert, $vital[$p][$i] ?? 0);
    $PL = dac_places($pdo);
    $samePlace = static fn(int $a, int $b) => $a === $b || ($fold($PL[$a]['commune'] ?? "\0a") === $fold($PL[$b]['commune'] ?? "\0b") && ($PL[$a]['county'] ?? '') === ($PL[$b]['county'] ?? ''));
    $ageAtDeath = static fn(array $p) => $p['b'] && $p['d'] ? dchf_age($p['b'], $p['d']) : null;
    $kind = dac_measure($what)[0];

    if (str_starts_with($what, 'ev_') || str_starts_with($what, 'type:')) {
        $ids = implode(',', array_map('intval', dac_type_ids($pdo, $what))); $F = dac_marriages($pdo); $T = dac_event_types($pdo);
        foreach ($pdo->query("SELECT e.id, e.person_id, e.family_id, e.sort_date, e.year, e.place_id, e.event_type_id FROM events e WHERE e.event_type_id IN ($ids)") as $e) {
            $who = $e['person_id'] ? [(int) $e['person_id']] : (isset($F[(int) $e['family_id']]) ? array_values(array_filter([$F[(int) $e['family_id']]['p1'], $F[(int) $e['family_id']]['p2']])) : []);
            if (!$who || count(array_filter($who, $inPop)) !== count($who)) { continue; } // un vivant ou une fiche confidentielle dans l'événement : pas compté
            $d = dchf_date($e['sort_date'], $e['year']); if (!$inYear($d) || !dac_cert_ok($pdo, $cert, (int) $e['id'])) { continue; }
            $add($who, $d, (int) $e['place_id'], $who[0], ['type' => mb_substr($T[(int) $e['event_type_id']][1] ?? '', 0, 60), 'eid' => (int) $e['id']]);
        }
        return $items;
    }
    if ($kind === 'persons' || in_array($what, ['mv_dep', 'mv_arr', 'mv_stay', 'mv_net', 'age_death', 'age_death_med', 'kids_woman', 'r_nosource'], true)) {
        $set = null;
        if (in_array($what, ['p_anc', 'p_pat', 'p_mat', 'p_desc', 'p_gen'], true)) {
            $root = dgn_root($pdo, $o['root']);
            $set = !$root ? [] : match ($what) { 'p_desc' => dgo_walk($pdo, $root, 0, false), 'p_pat' => dgo_branch($pdo, $root, 0, true), 'p_mat' => dgo_branch($pdo, $root, 0, false), default => dgo_walk($pdo, $root, 0, true) };
            if ($what === 'p_gen') { $g = (int) $mval; $set = array_filter($set, static fn($x) => $x === $g); }
        }
        $resi = [];
        if ($what === 'p_life') {
            foreach ($pdo->query("SELECT e.person_id, e.place_id, e.sort_date, e.year FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('RESI','CENS') AND e.person_id IS NOT NULL AND e.place_id IS NOT NULL ORDER BY COALESCE(NULLIF(e.sort_date,''),'0000'), e.id") as $r) { $resi[(int) $r['person_id']] = [(int) $r['place_id'], dchf_date($r['sort_date'], $r['year'])]; }
        }
        $mv = $fold($mval);
        foreach ($P as $id => $p) {
            if (!$inPop($id) || ($set !== null && !isset($set[$id]))) { continue; }
            $sex = $p['g'];
            switch ($what) {
                case 'p_death': if (!$p['d'] && !$p['dp']) { break; } if ($inYear($p['d']) && $certP($id, 1)) { $add([$id], $p['d'], $p['dp'], $id); } break;
                case 'p_life': { [$pl, $d] = $resi[$id] ?? [$p['bp'], $p['b']]; if ($pl && $inYear($d)) { $add([$id], $d, $pl, $id); } break; }
                case 'p_men': case 'p_women': if ($sex !== ($what === 'p_men' ? 'male' : 'female') || (!$p['b'] && !$p['bp'])) { break; } if ($inYear($p['b']) && $certP($id, 0)) { $add([$id], $p['b'], $p['bp'], $id); } break;
                case 'p_infant': case 'p_cent': { $a = $ageAtDeath($p); if ($a === null || ($what === 'p_infant' ? $a >= 5 : $a < 100)) { break; } if ($inYear($p['d']) && $certP($id, 1)) { $add([$id], $p['d'], $p['dp'], $id, ['v' => (float) $a]); } break; }
                case 'p_surname': if ($mv === '' || $fold($p['last']) !== $mv) { break; } if ($inYear($p['b'])) { $add([$id], $p['b'], $p['bp'], $id); } break;
                case 'p_first': if ($mv === '' || !in_array($mv, array_map($fold, preg_split('/[\s,-]+/u', $p['first']) ?: []), true)) { break; } if ($inYear($p['b'])) { $add([$id], $p['b'], $p['bp'], $id); } break;
                case 'mv_dep': case 'mv_arr': case 'mv_stay': case 'mv_net': {
                    if (!$p['bp'] || !$p['dp']) { break; }
                    $same = $samePlace($p['bp'], $p['dp']);
                    if ($what === 'mv_stay') { if ($same && $inYear($p['b'])) { $add([$id], $p['b'], $p['bp'], $id); } break; }
                    if ($same) { break; }
                    if (($what === 'mv_dep' || $what === 'mv_net') && $inYear($p['b'])) { $add([$id], $p['b'], $p['bp'], $id, $what === 'mv_net' ? ['w' => -1] : []); }
                    if (($what === 'mv_arr' || $what === 'mv_net') && $inYear($p['d'])) { $add([$id], $p['d'], $p['dp'], $id, $what === 'mv_net' ? ['w' => 1] : []); }
                    break;
                }
                case 'age_death': case 'age_death_med': { $a = $ageAtDeath($p); if ($a === null || !$inYear($p['d']) || !$certP($id, 1)) { break; } $add([$id], $p['d'], $p['dp'], $id, ['v' => (float) $a]); break; }
                case 'kids_woman': if ($sex !== 'female' || $p['unions'] < 1 || !$inYear($p['b'])) { break; } $add([$id], $p['b'], $p['bp'], $id, ['v' => (float) $p['kids']]); break;
                case 'r_nosource': if (!$p['src'] && $inYear($p['b'])) { $add([$id], $p['b'], $p['bp'], $id); } break;
                default: if ((!$p['b'] && !$p['bp']) || !$inYear($p['b']) || !$certP($id, 0)) { break; } $add([$id], $p['b'], $p['bp'], $id); // p_anc, p_pat, p_mat, p_desc, p_gen
            }
        }
        return $items;
    }
    if (in_array($what, ['fam_couples', 'fam_kids', 'fam_mixed', 'age_marr1', 'age_gap'], true)) {
        $first = [];
        if ($what === 'age_marr1') { foreach (dac_marriages($pdo) as $f) { if (!$f['d']) { continue; } foreach ([$f['p1'], $f['p2']] as $x) { if ($x && (!isset($first[$x]) || $f['d'] < $first[$x]['d'])) { $first[$x] = $f; } } } }
        if ($what === 'age_marr1') {
            foreach ($first as $x => $f) { $p = $P[$x] ?? null; if (!$p || !$p['b'] || !$inPop($x) || !$inYear($f['d'])) { continue; } $a = dchf_age($p['b'], $f['d']); if ($a === null || $a < 12) { continue; } $add([$x], $f['d'], $f['pl'], $x, ['v' => (float) $a]); }
            return $items;
        }
        foreach (dac_marriages($pdo) as $f) {
            if (!$f['has'] || !$f['p1'] || !$f['p2'] || !$inPop($f['p1']) || !$inPop($f['p2']) || !$inYear($f['d'])) { continue; }
            $a = $P[$f['p1']] ?? null; $b = $P[$f['p2']] ?? null; if (!$a || !$b) { continue; }
            $husband = $a['g'] !== 'female' ? $f['p1'] : $f['p2'];
            if ($what === 'fam_mixed') { if (!$a['bp'] || !$b['bp'] || $samePlace($a['bp'], $b['bp'])) { continue; } $add([$f['p1'], $f['p2']], $f['d'], $f['pl'], $husband); continue; }
            if ($what === 'fam_kids') { $add([$f['p1'], $f['p2']], $f['d'], $f['pl'], $husband, ['v' => (float) $f['kids'], 'kids' => $f['kids']]); continue; }
            if ($what === 'age_gap') { if (!$a['b'] || !$b['b']) { continue; } $add([$f['p1'], $f['p2']], $f['d'], $f['pl'], $husband, ['v' => (float) abs($a['b'][0] - $b['b'][0])]); continue; }
            $add([$f['p1'], $f['p2']], $f['d'], $f['pl'], $husband, ['kids' => $f['kids']]);
        }
        return $items;
    }
    if ($what === 'signed') {
        $cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name'); if (!in_array('signed1', $cols, true)) { return []; }
        foreach ($pdo->query("SELECT e.id, e.scope, e.person_id, e.place_id, e.year, e.sort_date, e.signed1, e.signed2, f.partner1_id, f.partner2_id FROM events e LEFT JOIN families f ON f.id=e.family_id WHERE e.signed1 IS NOT NULL OR e.signed2 IS NOT NULL") as $e) {
            $d = dchf_date($e['sort_date'], $e['year']); if (!$inYear($d) || !dac_cert_ok($pdo, $cert, (int) $e['id'])) { continue; }
            $pairs = $e['scope'] === 'family' ? [[(int) $e['partner1_id'], $e['signed1']], [(int) $e['partner2_id'], $e['signed2']]] : [[(int) $e['person_id'], $e['signed1']]];
            foreach ($pairs as [$pid, $s]) { if ($s === null || $s === '' || !$inPop($pid)) { continue; } $add([$pid], $d, (int) $e['place_id'], $pid, ['v' => (int) $s ? 1.0 : 0.0]); }
        }
        return $items;
    }
    if (in_array($what, ['r_sources', 'r_transcribed', 'r_media', 'r_proof'], true)) {
        // une personne → son lieu de naissance ; un événement → son lieu ; une famille → le lieu du mariage
        $ev = []; foreach ($pdo->query('SELECT id, person_id, family_id, place_id, sort_date, year FROM events') as $e) { $ev[(int) $e['id']] = $e; }
        $F = dac_marriages($pdo);
        $at = static function (string $type, int $id) use ($ev, $F, $P): ?array {
            if ($type === 'person') { $p = $P[$id] ?? null; return $p ? [[$id], $p['b'], $p['bp'], $id] : null; }
            if ($type === 'family') { $f = $F[$id] ?? null; if (!$f) { return null; } $w = array_values(array_filter([$f['p1'], $f['p2']])); return [$w, $f['d'], $f['pl'], $w[0] ?? 0]; }
            if ($type === 'event') { $e = $ev[$id] ?? null; if (!$e) { return null; } $w = $e['person_id'] ? [(int) $e['person_id']] : (isset($F[(int) $e['family_id']]) ? array_values(array_filter([$F[(int) $e['family_id']]['p1'], $F[(int) $e['family_id']]['p2']])) : []); return [$w, dchf_date($e['sort_date'], $e['year']), (int) $e['place_id'], $w[0] ?? 0]; }
            return null;
        };
        $take = static function (?array $a, array $x = []) use ($add, $inPop, $inYear) { if (!$a || !$a[0] || count(array_filter($a[0], $inPop)) !== count($a[0]) || !$inYear($a[1])) { return; } $add($a[0], $a[1], (int) $a[2], (int) $a[3], $x); };
        if ($what === 'r_sources') { foreach ($pdo->query("SELECT entity_type, entity_id FROM source_links WHERE entity_type IN ('person','event','family')") as $l) { $take($at((string) $l['entity_type'], (int) $l['entity_id'])); } }
        elseif ($what === 'r_media' || $what === 'r_transcribed') {
            $only = $what === 'r_transcribed' ? " AND TRIM(COALESCE(m.transcription,''))<>''" : '';
            foreach ($pdo->query("SELECT ml.entity_type, ml.entity_id FROM media_links ml JOIN media m ON m.id=ml.media_id WHERE ml.entity_type IN ('person','event','family')$only") as $l) { $take($at((string) $l['entity_type'], (int) $l['entity_id'])); }
        } else {
            try { foreach ($pdo->query("SELECT person_id, event_id FROM proof_cases WHERE deleted_at=''") as $r) { $take($r['event_id'] ? $at('event', (int) $r['event_id']) : $at('person', (int) $r['person_id'])); } } catch (Throwable $_) {}
            try { foreach ($pdo->query('SELECT person_id, event_id FROM hypotheses') as $r) { $take($r['event_id'] ? $at('event', (int) $r['event_id']) : $at('person', (int) $r['person_id'])); } } catch (Throwable $_) {}
        }
        return $items;
    }
    if ($what === 'r_registers') {
        try {
            foreach ($pdo->query("SELECT place_id, year_text, status FROM archive_digest_entries WHERE place_id IS NOT NULL") as $r) {
                $ys = preg_match_all('/\b(1[0-9]{3}|20[0-9]{2})\b/', (string) $r['year_text'], $m) ? array_map('intval', $m[1]) : [];
                $d = $ys ? [min($ys), 0, 0, false] : null; if (!$inYear($d)) { continue; }
                $add([], $d, (int) $r['place_id'], 0);
            }
        } catch (Throwable $_) {}
        return $items;
    }
    if ($what === 'tr_sector' || $what === 'tr_one') {
        require_once __DIR__ . '/cartes_plus2.php';
        $r = cp2_trades($pdo, []); $want = $fold($mval);
        foreach ($r['rows'] as [$pid, $pl, $y, $key, $sector]) {
            if (!$inPop((int) $pid)) { continue; }
            if ($what === 'tr_sector' ? ($mval !== '' && $sector !== $mval) : ($want === '' || ($key !== $mval && !str_contains($fold($r['names'][$key] ?? $key), $want)))) { continue; }
            $d = $y !== null ? [(int) $y, 0, 0, false] : null; if (!$inYear($d)) { continue; }
            $add([(int) $pid], $d, (int) $pl, (int) $pid, ['type' => (string) ($r['names'][$key] ?? $key)]);
        }
        return $items;
    }
    return $items;
}

/** les choix qui dépendent de la base : sortes d'événements (les nouvelles apparaissent seules), noms, prénoms, métiers, secteurs */
function dac_meta(PDO $pdo): array
{
    require_once __DIR__ . '/cartes_plus.php'; require_once __DIR__ . '/metiers_carte.php';
    if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
    $types = [];
    foreach ($pdo->query('SELECT t.id, t.label, COALESCE(t.gedcom_tag,\'\') AS tag, count(e.id) AS n FROM event_types t JOIN events e ON e.event_type_id=t.id GROUP BY t.id ORDER BY n DESC, t.label') as $t) {
        $tag = strtoupper(trim((string) $t['tag']));
        if (in_array($tag, DAC_FIXED_TAGS, true)) { continue; }
        $label = mb_strtolower((string) $t['label']); $fixed = false;
        foreach (DAC_EV_TAGS as [$tags, $re]) { if ($re !== '' && preg_match($re, $label)) { $fixed = true; break; } }
        if ($fixed) { continue; }
        $types[] = ['k' => 'type:' . (int) $t['id'], 'label' => mb_substr(trim((string) $t['label']), 0, 60), 'n' => (int) $t['n']];
        if (count($types) >= 120) { break; }
    }
    $hidden = cp_hidden($pdo); $sn = []; $fn = [];
    foreach (dac_people($pdo) as $id => $p) {
        if (isset($hidden[$id])) { continue; }
        $l = mb_strtoupper(trim($p['last'])); if ($l !== '') { $sn[$l] = ($sn[$l] ?? 0) + 1; }
        $f = dchf_first_given($p['first']); if ($f !== '') { $fn[$f] = ($fn[$f] ?? 0) + 1; }
    }
    arsort($sn); arsort($fn);
    $occ = []; foreach (dac_occupations($pdo) as $id => $v) { if (!isset($hidden[$id])) { $occ[$v] = ($occ[$v] ?? 0) + 1; } } arsort($occ);
    return ['types' => $types, 'surnames' => array_slice(array_keys($sn), 0, 300), 'firstnames' => array_slice(array_keys($fn), 0, 200), 'trades' => array_slice(array_map('strval', array_keys($occ)), 0, 200),
        'sectors' => array_map(static fn($s) => ['k' => $s[0], 'label' => $s[2]], METIERS_SECTORS), 'signed' => in_array('signed1', array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name'), true)];
}

/** 🗺️ une mesure du catalogue pour les cartes de lib/diagram_cartes.php (zones colorées, ronds, anamorphose) : la forme de diagram_geo
 *  [{id, name, county, state, country, code, insee, lat, lon, n, w?}] ; une moyenne (âge, enfants, part) : n = la valeur, w = combien */
function dac_geo(PDO $pdo, array $get): array
{
    $p = ['what' => (string) ($get['what'] ?? ''), 'out' => 'items'];
    foreach ($get as $k => $v) { if (is_scalar($v) && (str_starts_with((string) $k, 'dg_') || in_array($k, ['rules', 'match', 'mval', 'cert', 'msex'], true))) { $p[$k] = (string) $v; } }
    if (!empty($get['ancestors']) && empty($p['dg_pop'])) { $p['dg_pop'] = 'anc'; }
    foreach (['from' => 'dg_from', 'to' => 'dg_to'] as $a => $b) { if (isset($get[$a]) && is_scalar($get[$a]) && !isset($p[$b])) { $p[$b] = (string) $get[$a]; } }
    $r = diagram_app_count($pdo, $p);
    if (isset($r['error'])) { return $r; }
    $avg = in_array($r['unit'], ['avg', 'median', 'share'], true); $g = [];
    foreach ($r['items'] as [$pid, $pl, $y, $v, $w]) { $g[$pl] ??= ['n' => 0, 'v' => [], 'c' => 0]; $g[$pl]['n'] += $w; $g[$pl]['c']++; if ($v !== null) { $g[$pl]['v'][] = (float) $v; } }
    $places = [];
    foreach (array_chunk(array_keys($g), 500) as $chunk) {
        foreach ($pdo->query("SELECT id, name, county, state, country, COALESCE(admin2_code,'') AS code, COALESCE(admin4_code,'') AS insee, latitude, longitude FROM places WHERE id IN (" . implode(',', array_map('intval', $chunk)) . ')') as $row) {
            $id = (int) $row['id']; $x = $g[$id];
            $pl = ['id' => $id, 'name' => (string) $row['name'], 'county' => (string) $row['county'], 'state' => (string) $row['state'], 'country' => (string) $row['country'], 'code' => (string) $row['code'], 'insee' => (string) $row['insee'],
                'lat' => is_numeric($row['latitude']) && abs((float) $row['latitude']) <= 90 ? round((float) $row['latitude'], 5) : null,
                'lon' => is_numeric($row['longitude']) && abs((float) $row['longitude']) <= 180 ? round((float) $row['longitude'], 5) : null,
                'n' => $avg ? ($x['v'] ? round(dac_stat($x['v'], $r['unit']), 1) : 0) : $x['n']];
            if ($avg) { $pl['w'] = count($x['v']); }
            $places[] = $pl;
        }
    }
    usort($places, static fn($a, $b) => ($b['w'] ?? $b['n']) <=> ($a['w'] ?? $a['n']));
    $out = ['what' => $p['what'], 'places' => array_slice($places, 0, 6000), 'mesure' => true];
    if ($avg) { $out['avg'] = true; $out['unit'] = $r['unit'] === 'share' ? '%' : (in_array($p['what'], ['fam_kids', 'kids_woman'], true) ? 'enfants' : 'ans'); }
    return $out;
}
