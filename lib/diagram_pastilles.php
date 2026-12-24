<?php
declare(strict_types=1);

/**
 * 🔵 Carte à pastilles (assets/js/heritage-diagram-pastilles.js) : « Partir des données ». Lecture seule.
 * GET api.php?action=diagram_pastilles&what=…
 *  - what = branch | century | surname | trade → {cats: [{k,n,c}], items: [[lieu, catégorie, fiche]], places: […], sans, caches}
 *    (une personne compte à son lieu de naissance, sinon de décès)
 *  - what = acts → la même chose, un rond par naissance, mariage ou décès : trouvé (source ou document), à vérifier, à trouver
 *  - what = elections → {installed, list: [{id, label, year}]}
 *  - what = vote&election=ID&count=family|label&by=dep|com[&deps=19,23] → {cats, rows: {code: [voix par catégorie]}, source}
 * Jamais une personne vivante ni une fiche confidentielle.
 */

require_once __DIR__ . '/diagram_appcount.php';
require_once __DIR__ . '/diagram_genea.php';

const PASTILLES_COULEURS = ['#d93636', '#2878c8', '#f2c230', '#198754', '#7c3aed', '#e87818', '#db2777', '#0f766e', '#7c4a24', '#4b5563'];
const PASTILLES_FAMILLES = ['extreme_gauche' => 'Extrême gauche', 'gauche' => 'Gauche', 'centre_gauche' => 'Centre gauche', 'republicains' => 'Républicains', 'centre' => 'Centre', 'centre_droit' => 'Centre droit',
    'droite' => 'Droite', 'conservateurs' => 'Conservateurs', 'extreme_droite' => 'Extrême droite', 'divers' => 'Divers'];
const PASTILLES_TEINTES = ['extreme_gauche' => '#b4232c', 'gauche' => '#e0525a', 'centre_gauche' => '#e8908f', 'republicains' => '#d4553f', 'centre' => '#e3b23c', 'centre_droit' => '#7fa7d9', 'droite' => '#3f6fb5', 'conservateurs' => '#3f5f8f', 'extreme_droite' => '#26365c', 'divers' => '#9a9a9a'];

function diagram_pastilles(PDO $pdo, array $q): array
{
    $what = is_scalar($q['what'] ?? '') ? (string) ($q['what'] ?? '') : '';
    if ($what === 'elections' || $what === 'vote') {
        require_once __DIR__ . '/elections.php';
        return $what === 'vote' ? pastilles_vote($q) : pastilles_elections();
    }
    if (!in_array($what, ['branch', 'century', 'surname', 'trade', 'acts'], true)) { throw new RuntimeException('Choix inconnu.'); }
    require_once __DIR__ . '/dates_feter.php';
    if (!function_exists('gedcom_share_hidden')) { require_once __DIR__ . '/gedcom.php'; }
    $hidden = df_hidden_people($pdo);
    $people = dac_people($pdo);
    $cats = []; $items = []; $sans = 0;
    $cat = static function (string $k, string $n, string $c = '') use (&$cats): string {
        if (!isset($cats[$k])) { $cats[$k] = ['k' => $k, 'n' => $n, 'c' => $c !== '' ? $c : PASTILLES_COULEURS[count($cats) % 10]]; }
        return $k;
    };
    $lieuDe = static fn(array $p): int => (int) ($p['bp'] ?: $p['dp']);
    $put = static function (int $lieu, string $k, int $id) use (&$items, &$sans): void {
        if (!$lieu) { $sans++; return; }
        if (count($items) < 20000) { $items[] = [$lieu, $k, $id]; }
    };
    if ($what === 'acts') {
        $cat('ok', 'Acte trouvé', '#198754'); $cat('voir', 'À vérifier', '#f2c230'); $cat('non', 'À trouver', '#ffffff');
        $src = [];
        foreach ($pdo->query("SELECT DISTINCT entity_id FROM source_links WHERE entity_type='event'") as $r) { $src[(int) $r['entity_id']] = true; }
        foreach ($pdo->query("SELECT DISTINCT entity_id FROM media_links WHERE entity_type='event'") as $r) { $src[(int) $r['entity_id']] = true; }
        $niveaux = dac_cert_levels($pdo);
        $fam = dac_marriages($pdo);
        $sql = "SELECT e.id, e.person_id, e.family_id, e.place_id, t.gedcom_tag AS tag FROM events e JOIN event_types t ON t.id=e.event_type_id WHERE t.gedcom_tag IN ('BIRT','CHR','BAPM','MARR','DEAT','BURI') ORDER BY t.gedcom_tag IN ('CHR','BAPM','BURI'), e.id";
        $vus = [];
        foreach ($pdo->query($sql) as $e) {
            $pid = (int) $e['person_id']; $f = $fam[(int) $e['family_id']] ?? null;
            $qui = $pid ? [$pid] : ($f ? array_values(array_filter([$f['p1'], $f['p2']])) : []);
            if (!$qui || array_filter($qui, static fn($x) => isset($hidden[$x]) || !isset($people[$x]))) { continue; }
            $sorte = $e['tag'] === 'MARR' ? 'm' : (in_array($e['tag'], ['DEAT', 'BURI'], true) ? 'd' : 'b');
            $cle = ($pid ? 'p' . $pid : 'f' . (int) $e['family_id']) . $sorte;
            if (isset($vus[$cle])) { continue; }
            $vus[$cle] = true;
            $id = (int) $e['id'];
            $k = !isset($src[$id]) ? 'non' : (in_array($niveaux[$id] ?? '', ['proved', 'probable'], true) ? 'ok' : 'voir');
            $put((int) $e['place_id'] ?: $lieuDe($people[$qui[0]]), $k, $qui[0]);
        }
    } elseif ($what === 'branch') {
        $root = dgn_root($pdo, 0);
        $chaine = dgn_sosa($pdo, $root, 30, 120000);
        $noms = [];
        for ($s = 4; $s <= 7; $s++) { $p = $chaine[$s] ?? 0; $noms[$s] = $p && !isset($hidden[$p]) ? (string) ($people[$p]['last'] ?? '') : ''; }
        $vus = [];
        foreach ($chaine as $s => $id) {
            if ($s < 4 || isset($vus[$id]) || isset($hidden[$id]) || !isset($people[$id])) { continue; }
            $vus[$id] = true;
            $g = $s >> (strlen(decbin((int) $s)) - 3);
            $nom = $noms[$g] !== '' ? 'Côté ' . $noms[$g] : ['Père du père', 'Mère du père', 'Père de la mère', 'Mère de la mère'][$g - 4];
            $put($lieuDe($people[$id]), $cat('g' . $g, $nom, PASTILLES_COULEURS[$g - 4]), $id);
        }
    } elseif ($what === 'century') {
        $bornes = ['a' => ['Avant 1700', '#7c4a24'], 'b' => ['1700-1799', '#e87818'], 'c' => ['1800-1899', '#2878c8'], 'd' => ['Depuis 1900', '#198754']];
        foreach ($bornes as $k => [$n, $c]) { $cat($k, $n, $c); }
        foreach ($people as $id => $p) {
            if (isset($hidden[$id]) || !$p['b']) { continue; }
            $y = (int) $p['b'][0];
            $put($lieuDe($p), $y < 1700 ? 'a' : ($y < 1800 ? 'b' : ($y < 1900 ? 'c' : 'd')), $id);
        }
    } elseif ($what === 'surname') {
        $n = [];
        foreach ($people as $id => $p) { if (!isset($hidden[$id]) && $p['last'] !== '' && $lieuDe($p)) { $k = mb_strtoupper($p['last']); $n[$k] = ($n[$k] ?? 0) + 1; } }
        arsort($n);
        $top = array_flip(array_slice(array_keys($n), 0, 8));
        foreach (array_keys($top) as $nom) { $cat('n' . $top[$nom], (string) $nom); }
        foreach ($people as $id => $p) {
            if (isset($hidden[$id]) || $p['last'] === '') { continue; }
            $k = mb_strtoupper($p['last']);
            $put($lieuDe($p), isset($top[$k]) ? 'n' . $top[$k] : $cat('autres', 'Autres noms', '#4b5563'), $id);
        }
    } else {
        require_once __DIR__ . '/cartes_plus2.php';
        require_once __DIR__ . '/metiers_carte.php';
        $secteurs = metiers_sector_info();
        $vus = [];
        foreach (cp2_trades($pdo, [])['rows'] as [$pid, , , , $secteur]) {
            if (isset($vus[$pid]) || isset($hidden[$pid]) || !isset($people[$pid], $secteurs[$secteur])) { continue; }
            $vus[$pid] = true;
            $put($lieuDe($people[$pid]), $cat((string) $secteur, $secteurs[$secteur][2], $secteurs[$secteur][3]), $pid);
        }
    }
    $places = [];
    foreach (array_chunk(array_values(array_unique(array_column($items, 0))), 500) as $lot) {
        foreach ($pdo->query("SELECT id, name, county, state, country, COALESCE(admin2_code,'') AS code, COALESCE(admin4_code,'') AS insee, latitude, longitude FROM places WHERE id IN (" . implode(',', array_map('intval', $lot)) . ')') as $r) {
            $places[] = ['id' => (int) $r['id'], 'name' => (string) $r['name'], 'county' => (string) $r['county'], 'state' => (string) $r['state'], 'country' => (string) $r['country'], 'code' => (string) $r['code'], 'insee' => (string) $r['insee'],
                'lat' => is_numeric($r['latitude']) ? (float) $r['latitude'] : null, 'lon' => is_numeric($r['longitude']) ? (float) $r['longitude'] : null];
        }
    }
    $utiles = array_flip(array_column($items, 1));
    return ['cats' => array_values(array_filter($cats, static fn($c) => isset($utiles[$c['k']]))), 'items' => $items, 'places' => $places, 'sans' => $sans];
}

function pastilles_elections(): array
{
    $e = elections_pdo();
    if (!$e) { return ['installed' => false, 'list' => []]; }
    $list = [];
    foreach ($e->query('SELECT id, label, year FROM elections ORDER BY year DESC, id DESC') as $r) { $list[] = ['id' => (int) $r['id'], 'label' => (string) $r['label'], 'year' => (int) $r['year']]; }
    return ['installed' => true, 'list' => $list];
}

/** les voix d'une élection, additionnées par département (ou rendues commune par commune) */
function pastilles_vote(array $q): array
{
    $e = elections_pdo();
    if (!$e) { throw new RuntimeException('Les données des élections ne sont pas installées.'); }
    $s = $e->prepare('SELECT id, label, kind FROM elections WHERE id=CAST(? AS INTEGER)');
    $s->execute([(int) (is_scalar($q['election'] ?? 0) ? $q['election'] : 0)]);
    $el = $s->fetch(PDO::FETCH_ASSOC);
    if (!$el) { throw new RuntimeException('Élection inconnue.'); }
    $gs = elections_groups($e)[(int) $el['id']] ?? [];
    $blocs = (bool) array_filter($gs, static fn($g) => $g['level'] === 'bloc');
    $familles = ($q['count'] ?? '') !== 'label';
    $cats = []; $col = [];
    foreach ($gs as $i => $g) {
        if ($blocs && $g['level'] !== 'bloc') { continue; }
        $fam = (string) $g['family'];
        $k = $familles && $fam !== '' ? $fam : (string) $g['label'];
        if (!isset($cats[$k])) { $cats[$k] = ['n' => $familles && $fam !== '' ? (PASTILLES_FAMILLES[$fam] ?? (string) $g['label']) : (string) $g['label'], 'c' => PASTILLES_TEINTES[$fam] ?? PASTILLES_COULEURS[count($cats) % 10], 't' => 0.0]; }
        $col[$i] = $k;
    }
    $parCommune = ($q['by'] ?? '') === 'com';
    $deps = array_flip(array_filter(explode(',', is_scalar($q['deps'] ?? '') ? (string) ($q['deps'] ?? '') : ''), static fn($d) => (bool) preg_match('/^(\d{2}|2A|2B|97\d)$/', $d)));
    $s = $e->prepare('SELECT r.commune, c.dep, r.exprimes, r.v FROM results r LEFT JOIN communes c ON c.code=r.commune WHERE r.election_id=CAST(? AS INTEGER)');
    $s->execute([(int) $el['id']]);
    $rows = [];
    while ($r = $s->fetch(PDO::FETCH_ASSOC)) {
        $dep = strtoupper((string) ($r['dep'] ?? '')) ?: substr((string) $r['commune'], 0, 2);
        if (strlen($dep) === 1) { $dep = '0' . $dep; }
        if ($deps && !isset($deps[$dep])) { continue; }
        $code = $parCommune ? (string) $r['commune'] : $dep;
        $vals = explode(',', (string) $r['v']);
        foreach ($col as $i => $k) {
            $v = (float) ($vals[$i] ?? 0);
            if ($el['kind'] === 'pvoix') { $v = $v * (int) $r['exprimes'] / 100; }
            if ($v <= 0) { continue; }
            $rows[$code][$k] = ($rows[$code][$k] ?? 0) + $v;
            $cats[$k]['t'] += $v;
        }
    }
    uasort($cats, static fn($a, $b) => $b['t'] <=> $a['t']);
    $garde = array_slice(array_keys($cats), 0, 9);
    $autres = count($cats) > 9;
    $out = [];
    foreach ($rows as $code => $par) {
        $l = [];
        foreach ($garde as $k) { $l[] = (int) round($par[$k] ?? 0); }
        if ($autres) { $l[] = (int) round(array_sum(array_diff_key($par, array_flip($garde)))); }
        $out[(string) $code] = $l;
    }
    $liste = array_map(static fn($k) => ['n' => $cats[$k]['n'], 'c' => $cats[$k]['c']], $garde);
    if ($autres) { $liste[] = ['n' => 'Les autres', 'c' => '#9a9a9a']; }
    return ['label' => (string) $el['label'], 'cats' => $liste, 'rows' => (object) $out,
        'source' => 'Julia Cagé et Thomas Piketty (2023), Une histoire du conflit politique, Le Seuil ; unehistoireduconflitpolitique.fr'];
}
