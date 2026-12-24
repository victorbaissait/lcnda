<?php
declare(strict_types=1);
/**
 * 🗃 « Les archives qui parlent » : le fisc et le bureau de l’enregistrement, côté serveur (lectures : assets/js/app-archives-fisc.js). LECTURE SEULE.
 * Deux listes : les revues de toute la base (clé de la lecture → fonction) et les questions posées par l'écran (nom → fonction).
 * lib/archives_parlent.php les appelle, borne les lignes, retire les vivants et les fiches confidentielles. Préfixe des fonctions : apaf_
 */

function apa_fisc_revues(): array
{
    return ['declaration' => 'apaf_revue_declaration', 'encadrer' => 'apaf_revue_encadrer', 'tables' => 'apaf_revue_tables', 'comparer' => 'apaf_revue_comparer', 'avant1791' => 'apaf_revue_avant', 'enregistre' => 'apaf_revue_enregistre'];
}
function apa_fisc_questions(): array
{
    return ['declaration_inventaire' => 'apaf_inventaire', 'encadrer_memes' => 'apaf_memes', 'comparer_lieux' => 'apaf_lieux', 'avant1791_tribunal' => 'apaf_tribunal', 'enregistre_bureau' => 'apaf_bureau'];
}
/** les lignes, les plus anciennes d'abord */
function apaf_rendre(array $l, int $lus): array { usort($l, static fn ($a, $b) => $a['annee'] <=> $b['annee'] ?: $a['person_id'] <=> $b['person_id']); return ['lignes' => $l, 'lus' => $lus]; }
function apaf_ligne(int $id, int $annee, string $degre, string $phrase, array $v): array { return ['person_id' => $id, 'annee' => $annee, 'degre' => $degre, 'phrase' => $phrase, 'ouvrir' => ['v' => $v]]; }
/** les actes d'« Héritages et successions », avec leurs personnes ; un acte qui cite une personne masquée est laissé de côté */
function apaf_actes(PDO $pdo, array $B): array
{
    if (!db_table_exists($pdo, 'succession_acts') || !db_table_exists($pdo, 'succession_people')) { return []; }
    $o = [];
    foreach ($pdo->query('SELECT id, kind, title, date_text, year, office_text FROM succession_acts WHERE deleted_at IS NULL ORDER BY COALESCE(year,9999), id LIMIT 20000') as $r) { $o[(int) $r['id']] = $r + ['ids' => [], 'main' => 0, 'cache' => false]; }
    foreach ($pdo->query('SELECT act_id, person_id, zone FROM succession_people WHERE person_id IS NOT NULL LIMIT 200000') as $r) {
        $a = (int) $r['act_id']; $p = (int) $r['person_id']; if (!isset($o[$a])) { continue; }
        if (!isset($B['p'][$p])) { $o[$a]['cache'] = true; continue; }
        $o[$a]['ids'][] = $p; if ($r['zone'] === 'main') { $o[$a]['main'] = $p; }
    }
    return array_filter($o, static fn ($a) => !$a['cache']);
}

function apaf_revue_declaration(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $deja = []; $l = [];
    foreach (apaf_actes($pdo, $B) as $a) { if ($a['kind'] === 'declaration' && $a['main']) { $deja[$a['main']] = true; } }
    foreach ($B['p'] as $id => $p) {
        $n = count($B['enfants'][$id] ?? []);
        if (!$n || $p['dy'] < 1791 || $p['dy'] > 1968 || isset($deja[$id]) || preg_match('/^\s*(avant|après|entre|bef|aft|bet)/iu', $p['dd'])) { continue; }
        $ph = $n > 1 ? apa_t('Décès en {y}, {n} enfants dans l’arbre : sa déclaration de succession peut en montrer d’autres.', ['y' => $p['dy'], 'n' => $n]) : apa_t('Décès en {y}, un seul enfant dans l’arbre : sa déclaration de succession peut en montrer d’autres.', ['y' => $p['dy']]);
        $l[] = apaf_ligne($id, $p['dy'], 'voir', $ph, ['mort' => $p['dd']]);
    }
    return apaf_rendre($l, count($B['p']));
}

function apaf_revue_encadrer(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    if (!function_exists('apax_cadre')) { return ['lignes' => [], 'lus' => 0]; }
    $F = apax_faits($pdo, $B);
    foreach ($B['p'] as $id => $p) {
        if (apax_connue($p)) { continue; }
        [$d, $f] = apax_cadre($B, $id, $F);
        if (!$d || !$f || $f['y'] < $d['y'] || $f['y'] < 1791 || $d['y'] < 1600 || $f['y'] - $d['y'] > 100) { continue; }
        $l[] = apaf_ligne($id, (int) $f['y'], 'voir', apa_t('En vie en {a}, « feu » en {b} : les tables du bureau, entre ces deux années.', ['a' => $d['y'], 'b' => $f['y']]), ['de' => (int) $d['y'], 'a' => (int) $f['y']]);
    }
    return apaf_rendre($l, count($B['p']));
}

/** les personnes et les familles qui ont déjà un contrat de mariage noté */
function apaf_contrats(PDO $pdo): array
{
    $o = ['p' => [], 'f' => []];
    foreach ($pdo->query("SELECT e.person_id, e.family_id FROM events e JOIN event_types t ON t.id = e.event_type_id WHERE t.gedcom_tag = 'MARC'") as $r) { if ($r['person_id']) { $o['p'][(int) $r['person_id']] = true; } if ($r['family_id']) { $o['f'][(int) $r['family_id']] = true; } }
    return $o;
}
function apaf_revue_tables(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $C = apaf_contrats($pdo); $l = [];
    foreach ($B['unions'] as $u) {
        $a = $u['a']; $b = $u['b']; if (!$a || !$b || $u['y'] < 1791 || $u['y'] > 1865 || isset($C['f'][$u['fam']]) || isset($C['p'][$a]) || isset($C['p'][$b])) { continue; }
        $x = $B['p'][$a]; $y = $B['p'][$b];
        $l[] = apaf_ligne($a, $u['y'], 'voir', apa_t('Mariage en {y} avec {nom} : un contrat ? La table du bureau le dit.', ['y' => $u['y'], 'nom' => apa_nom($y)]), ['table' => 'contrat', 'l' => [['date' => '', 'n1' => apa_nom($x), 'n2' => apa_nom($y), 'notaire' => '']]]);
    }
    return apaf_rendre($l, count($B['unions']));
}

function apaf_revue_comparer(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $fr = []; $l = [];
    foreach ($B['parents'] as $c => $pp) { sort($pp); $fr[implode(',', $pp)][] = $c; }
    foreach ($fr as $ids) {
        $m = array_values(array_filter($ids, static fn ($i) => $B['p'][$i]['dy'] >= 1791 && $B['p'][$i]['dy'] <= 1968 && (!$B['p'][$i]['by'] || $B['p'][$i]['dy'] - $B['p'][$i]['by'] >= 15)));
        if (count($m) < 2) { continue; }
        usort($m, static fn ($x, $y) => ($B['p'][$x]['by'] ?: 9999) <=> ($B['p'][$y]['by'] ?: 9999));
        $rows = array_map(static function ($i) use ($B) { $p = $B['p'][$i]; return ['nom' => apa_nom($p), 'annee' => $p['dy'], 'etat' => 'somme', 'somme' => '', 'age' => $p['by'] ? $p['dy'] - $p['by'] : '', 'commune' => $B['lieux'][$p['dp']] ?? '']; }, array_slice($m, 0, 30));
        $id = $m[0]; $p = $B['p'][$id];
        $l[] = apaf_ligne($id, $p['dy'], 'voir', apa_t('{n} frères et sœurs morts après 1791 : relève-les ensemble dans les tables.', ['n' => count($m)]), ['qui' => 'fratrie', 'l' => $rows]);
    }
    return apaf_rendre($l, count($fr));
}

function apaf_revue_avant(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = [];
    foreach ($B['p'] as $id => $p) {
        $y = $p['dy'] >= 1693 && $p['dy'] <= 1791 ? $p['dy'] : 0; $mort = $y > 0;
        if (!$y) { foreach ($B['parU'][$id] ?? [] as $i) { $u = $B['unions'][$i]; if ($u['y'] >= 1693 && $u['y'] <= 1791) { $y = $u['y']; break; } } }
        if (!$y) { continue; }
        $ph = $mort ? apa_t('Décès en {y} : le centième denier a pu noter qui hérite de ses terres.', ['y' => $y]) : apa_t('Mariage en {y} : le contrôle des actes a pu noter le contrat.', ['y' => $y]);
        if ($mort && $y < 1703) { $ph = apa_t('Décès en {y} : le contrôle des actes a pu noter son testament.', ['y' => $y]); }
        $l[] = apaf_ligne($id, $y, 'voir', $ph, ['an' => $y, 'q' => $mort && $y >= 1703 ? 'centieme' : 'controle', 'nom1' => $mort ? '' : apa_nom($p), 'nom2' => $mort ? apa_nom($p) : '']);
    }
    return apaf_rendre($l, count($B['p']));
}

function apaf_revue_enregistre(PDO $pdo, array $o): array
{
    $B = apa_arbre($pdo); $l = []; $n = 0; $grouper = !empty($o['r']['grouper']);
    $Q = ['testament' => 'testament', 'contrat' => 'contrat', 'vente' => 'vente', 'partage' => 'vente', 'donation' => 'vente'];
    foreach (apaf_actes($pdo, $B) as $a) {
        $y = (int) $a['year']; $id = $a['main'] ?: ($a['ids'][0] ?? 0); $n++;
        if ($y < 1791 || !$id || !isset($Q[$a['kind']])) { continue; }
        $bur = trim((string) $a['office_text']);
        $x = apaf_ligne($id, $y, 'voir', $bur !== '' ? apa_t('Acte de {y} : le bureau de {b} en garde un résumé.', ['y' => $y, 'b' => $bur]) : apa_t('Acte de {y} : le bureau de l’enregistrement en garde un résumé.', ['y' => $y]), ['q' => $Q[$a['kind']], 'act' => (string) $a['date_text'], 'bur' => $bur]);
        $l[] = $x + ['b' => mb_strtolower($bur)];
    }
    foreach ($pdo->query("SELECT e.person_id, e.family_id, e.date_text, e.year FROM events e JOIN event_types t ON t.id = e.event_type_id WHERE t.gedcom_tag = 'MARC' AND e.year >= 1791 ORDER BY e.year LIMIT 20000") as $r) {
        $id = (int) $r['person_id']; if (!$id) { foreach ($B['unions'] as $u) { if ($u['fam'] === (int) $r['family_id'] && $u['a'] && $u['b']) { $id = $u['a']; break; } } }
        $n++; if (!isset($B['p'][$id])) { continue; }
        $l[] = apaf_ligne($id, (int) $r['year'], 'voir', apa_t('Contrat de mariage de {y} : le bureau de l’enregistrement en garde un résumé.', ['y' => (int) $r['year']]), ['q' => 'contrat', 'act' => (string) $r['date_text']]) + ['b' => ''];
    }
    $x = apaf_rendre($l, $n);
    if ($grouper) { usort($x['lignes'], static fn ($a, $b) => [$a['b'] === '', $a['b'], $a['annee']] <=> [$b['b'] === '', $b['b'], $b['annee']]); }
    return $x;
}

/** « Comparer avec l'inventaire après décès » */
function apaf_inventaire(PDO $pdo, array $q): array
{
    $B = apa_arbre($pdo); $id = (int) ($q['id'] ?? 0);
    if (!isset($B['p'][$id]) || !db_table_exists($pdo, 'probate_inventories') || !db_table_exists($pdo, 'probate_items')) { return ['lignes' => []]; }
    $s = $pdo->prepare("SELECT i.date_text, i.notary, i.currency, SUM(CASE WHEN t.category = 'dettes' THEN 0 ELSE COALESCE(t.value,0) END) AS total, SUM(CASE WHEN t.category = 'dettes' THEN COALESCE(t.value,0) ELSE 0 END) AS dettes
        FROM probate_inventories i LEFT JOIN probate_items t ON t.inventory_id = i.id WHERE i.person_id = CAST(? AS INTEGER) GROUP BY i.id ORDER BY COALESCE(i.year,9999), i.id LIMIT 20");
    $s->execute([$id]); $l = [];
    foreach ($s as $r) { $l[] = ['date' => (string) $r['date_text'], 'notaire' => (string) $r['notary'], 'monnaie' => (string) $r['currency'], 'total' => round((float) $r['total'], 2), 'dettes' => round((float) $r['dettes'], 2)]; }
    return ['lignes' => $l];
}

/** les morts sans date qu'on peut chercher dans les mêmes volumes (ceux de la même commune de naissance d'abord) */
function apaf_memes(PDO $pdo, array $q): array
{
    $B = apa_arbre($pdo); $de = max(1600, min(2000, (int) ($q['de'] ?? 0))); $a = max($de, min($de + 150, (int) ($q['a'] ?? 0))); $moi = (int) ($q['id'] ?? 0); $l = [];
    if (!function_exists('apax_cadre')) { return ['lignes' => []]; }
    $F = apax_faits($pdo, $B); $ici = isset($B['p'][$moi]) ? $B['p'][$moi]['bp'] : 0;
    foreach ($B['p'] as $id => $p) {
        if ($id === $moi || apax_connue($p)) { continue; }
        [$d, $f] = apax_cadre($B, $id, $F); if (!$d || $d['y'] > $a || $d['y'] < $de - 60 || ($f && ($f['y'] < $de || $f['y'] < $d['y']))) { continue; }
        $l[] = ['person_id' => $id, 'nom' => apa_nom($p), 'de' => (int) $d['y'], 'a' => $f ? (int) $f['y'] : 0, 'k' => [$ici && $p['bp'] === $ici ? 0 : 1, $f ? 0 : 1, $d['y']]];
    }
    usort($l, static fn ($x, $y) => $x['k'] <=> $y['k']);
    return ['lignes' => array_map(static function ($x) { unset($x['k']); return $x; }, array_slice($l, 0, 20))];
}

/** les communes écrites → leur point sur la carte */
function apaf_lieux(PDO $pdo, array $q): array
{
    $s = $pdo->prepare('SELECT latitude, longitude FROM places WHERE name = ? COLLATE NOCASE AND latitude IS NOT NULL AND longitude IS NOT NULL LIMIT 1'); $l = [];
    foreach (array_slice(is_array($q['noms'] ?? null) ? $q['noms'] : [], 0, 60) as $n) {
        $n = apa_str($n, 200); if ($n === '') { continue; }
        $s->execute([$n]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor();
        if ($r) { $l[] = ['n' => $n, 'lat' => (float) $r['latitude'], 'lon' => (float) $r['longitude']]; }
    }
    return ['lieux' => $l];
}

/** le bailliage (et le reste) de la commune en 1789, d'après l'atlas déjà livré */
function apaf_tribunal(PDO $pdo, array $q): array
{
    $nom = apa_str($q['lieu'] ?? '', 200); $id = (int) ($q['id'] ?? 0); $pt = null; if ($nom === '') { return ['lignes' => []]; }
    $s = $pdo->prepare('SELECT latitude, longitude FROM places WHERE ' . ($id > 0 ? 'id = CAST(? AS INTEGER)' : 'name = ? COLLATE NOCASE') . ' AND latitude IS NOT NULL AND longitude IS NOT NULL LIMIT 1');
    $s->execute([$id > 0 ? $id : $nom]); $r = $s->fetch(PDO::FETCH_ASSOC); $s->closeCursor(); if ($r) { $pt = [(float) $r['latitude'], (float) $r['longitude']]; }
    if (!function_exists('cpb_placeat_calc') && is_file(__DIR__ . '/champs_plus.php')) { require_once __DIR__ . '/champs_plus.php'; }
    if (!function_exists('cpb_placeat_calc')) { return ['lignes' => []]; }
    $l = [];
    foreach (cpb_placeat_calc($nom, $pt, '1789')['lines'] as [$lab, $v]) { if (preg_match('/1789/', (string) $lab)) { $l[] = ['t' => apa_t((string) $lab), 'p' => (string) $v]; } }
    return ['lignes' => $l];
}

/** les actes d'« Héritages et successions » qui citent ce bureau */
function apaf_bureau(PDO $pdo, array $q): array
{
    $b = mb_strtolower(apa_str($q['bureau'] ?? '', 80)); if ($b === '') { return ['lignes' => []]; }
    $B = apa_arbre($pdo); $l = [];
    foreach (apaf_actes($pdo, $B) as $a) {
        if (!str_contains(mb_strtolower((string) $a['office_text']), $b)) { continue; }
        $id = $a['main'] ?: ($a['ids'][0] ?? 0);
        $l[] = ['titre' => (string) $a['title'] ?: ($id ? apa_nom($B['p'][$id]) : apa_t('Acte')), 'date' => (string) $a['date_text'], 'person_id' => $id];
        if (count($l) >= 50) { break; }
    }
    return ['lignes' => $l];
}
