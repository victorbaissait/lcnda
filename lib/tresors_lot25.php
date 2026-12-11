<?php
declare(strict_types=1);

/**
 * ✨ Trésors — lot 25 (écran : assets/js/heritage-tresors-lot25*.js) : le peu que les trésors lisent en plus, en lecture seule ;
 * rien ne part sur Internet (tout vient des fichiers déjà livrés avec l'app).
 *
 *   GET api.php?action=tresor25&what=places → {rows: [{id, insee, dep, dep_name, gentiles: [{name, gender}]}], extra: [gentilé…], src: {…}}
 *       le code commune, le département et le nom des habitants (gentilé, Wikidata P1549, CC0 : assets/data/tm-noms.json.gz)
 *       des lieux où vivent les événements de l'arbre ; extra : d'autres gentilés tirés au hasard (les mauvaises réponses du quiz).
 *       Le code commune vient du lieu (admin4_code) ou de son nom et de son département (cc_find_insee, communes déjà livrées).
 *
 * En consultation (et pour un invité du réseau local) : seulement les lieux des fiches qu'on peut montrer (tresor_hidden_people) ;
 * aucune écriture ici.
 */

require_once __DIR__ . '/tresors.php';
require_once __DIR__ . '/commune_culture.php';

function t25_noms(): array
{
    static $d = null;
    if ($d !== null) { return $d; }
    $f = APP_ROOT . '/assets/data/tm-noms.json.gz';
    $j = is_file($f) ? json_decode((string) @gzdecode((string) file_get_contents($f)), true) : null;
    return $d = is_array($j) ? $j : [];
}

/** les lieux de l'arbre : code commune, département, gentilés */
function t25_places(PDO $pdo): array
{
    $hid = tresor_hidden_people($pdo);
    $hasCode = (bool) $pdo->query("SELECT 1 FROM pragma_table_info('places') WHERE name='admin4_code'")->fetchColumn();
    $used = [];
    foreach ($pdo->query('SELECT DISTINCT place_id, person_id FROM events WHERE place_id IS NOT NULL LIMIT 20000') as $e) {
        $pid = $e['person_id'] !== null ? (int) $e['person_id'] : 0;
        if ($pid && isset($hid[$pid])) { continue; }
        $used[(int) $e['place_id']] = true;
    }
    $N = t25_noms(); $G = $N['c'] ?? []; $deps = cc_departements(); $rows = [];
    $sql = 'SELECT id, name, county, country, latitude, longitude' . ($hasCode ? ', admin4_code' : ", '' AS admin4_code") . ' FROM places';
    foreach ($pdo->query($sql) as $p) {
        $id = (int) $p['id'];
        if (!isset($used[$id])) { continue; }
        $insee = strtoupper(trim((string) $p['admin4_code']));
        if (!preg_match('/^\d[\dAB]\d{3}$/', $insee)) {
            $insee = cc_find_insee((string) $p['name'], (string) $p['county'], $p['latitude'] !== null ? (float) $p['latitude'] : null, $p['longitude'] !== null ? (float) $p['longitude'] : null, (string) $p['country']);
        }
        $dep = $insee !== '' ? cc_dep_of_insee($insee) : cc_dep_of_name((string) $p['county']);
        $g = array_map(static fn($x) => ['name' => (string) $x[0], 'gender' => (string) ($x[1] ?? '')], (array) ($G[$insee]['g'] ?? []));
        $rows[] = ['id' => $id, 'insee' => $insee, 'dep' => $dep, 'dep_name' => (string) ($deps[$dep] ?? ''), 'gentiles' => $g];
        if (count($rows) >= 3000) { break; }
    }
    // les communes des mêmes départements qui ont un gentilé (le quiz, quand la famille en a peu), et d'autres au hasard
    // (toujours les mêmes) pour les mauvaises réponses
    $fam = []; foreach ($rows as $r) { if ($r['dep'] !== '') { $fam[$r['dep']] = true; } }
    $C = cc_data('communes')['c'] ?? []; $near = []; $extra = []; $i = 0;
    foreach ($G as $insee => $r) {
        $g = (array) ($r['g'] ?? []); if (!$g) { continue; }
        $insee = (string) $insee; $dep = cc_dep_of_insee($insee);
        if (isset($fam[$dep]) && count($near) < 60 && isset($C[$insee])) {
            $near[] = ['insee' => $insee, 'commune' => (string) $C[$insee][0], 'dep' => $dep, 'dep_name' => (string) ($deps[$dep] ?? ''), 'gentiles' => array_map(static fn($x) => ['name' => (string) $x[0], 'gender' => (string) ($x[1] ?? '')], $g)];
        }
        if (++$i % 11 === 0 && count($extra) < 80) { $extra[] = (string) $g[0][0]; }
    }
    return ['rows' => $rows, 'near' => $near, 'extra' => $extra, 'src' => ['label' => 'Wikidata (P1549)', 'licence' => 'CC0 1.0', 'url' => 'https://www.wikidata.org/wiki/Property:P1549']];
}

function tresor25_dispatch(PDO $pdo, string $action, bool $isWrite, array $payload): never
{
    try {
        if (!$isWrite && $action === 'tresor25') {
            $what = (string) ($_GET['what'] ?? '');
            json_response(match ($what) {
                'places' => t25_places($pdo),
                default => throw new LcndaBadInput('Demande inconnue.'),
            });
        }
        throw new LcndaBadInput('Demande inconnue.');
    } catch (LcndaBadInput $e) { json_response(['error' => $e->getMessage()], 400); }
}
