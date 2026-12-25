'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * Un beau-parent (et un parent d'accueil) n'est pas un ancêtre : arbre principal, ascendants, Sosa, export d'une branche,
 * partage, recherches. L'adoption, elle, compte. Il reste dans la famille (fiche, listes de famille).
 *   node tests/test-choix-beaux-parents.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-beaux-parents-'));
/* 1 Paul : Pierre (2) père de sang, Marie (3) mère de sang, Louis (4) conjoint de Marie = beau-père, ses parents 6 et 7.
   5 Rose : mère d'accueil. 8 Lucie : adoptée par Hugo (9) et Anne (10). */
const code = String.raw`
require 'lib/paths.php';
(new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
require 'lib/bootstrap.php';
foreach (glob(APP_ROOT.'/lib/*.php') as $f) { if (preg_match('/^(function |const )/m', file_get_contents($f)) && !preg_match('/(_enfant|verrou_page|_child|worker)\\.php$/', $f)) { require_once $f; } }
$pdo = db();
require 'tests/api_functions.php';
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,unique_id) VALUES
 (1,'Paul','Mazaud','male','u1'),(2,'Pierre','Mazaud','male','u2'),(3,'Marie','Durand','female','u3'),(4,'Louis','Lacombe','male','u4'),
 (5,'Rose','Valombre','female','u5'),(6,'Jean','Lacombe','male','u6'),(7,'Claire','Durand','female','u7'),(8,'Lucie','Mazaud','female','u8'),
 (9,'Hugo','Valombre','male','u9'),(10,'Anne','Lacombe','female','u10')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(20,2,3),(21,4,3),(22,NULL,5),(23,6,7),(24,9,10)");
$pdo->exec("INSERT INTO family_children(family_id,child_id,relation_to_partner1,relation_to_partner2) VALUES
 (20,1,'biological','biological'),(21,1,'step','biological'),(22,1,'biological','foster'),(23,4,'biological','biological'),(24,8,'adopted','adopted')");
$pdo->exec("INSERT INTO app_settings(key,value) VALUES('genealogie-sosa-root','1') ON CONFLICT(key) DO UPDATE SET value='1'");
$k = static function (array $a): array { $a = array_values(array_unique(array_map('intval', $a))); sort($a); return $a; };
$walk = static function (array $n) use (&$walk): array { $o = [$n['id']]; foreach ($n['parents'] ?? [] as $p) { $o = array_merge($o, $walk($p)); } return $o; };
$r = [];
$r['h_ancestors'] = $k(array_keys(h_ancestors($pdo, 1)));
$r['adopte'] = $k(array_keys(h_ancestors($pdo, 8)));
$r['lineage'] = $k($walk(lineage_data($pdo, 1, 5, 0)['ascendants']));
$r['lineage_adopte'] = $k($walk(lineage_data($pdo, 8, 5, 0)['ascendants']));
$r['sosa'] = $k(sosa_positions($pdo, 1)['positions']);
$_GET = ['branch_mode' => 'ascendants', 'branch_person' => '1'];
$r['export'] = $k(array_keys(gedcom_branch_ids_base($pdo)));
$r['partage'] = $k(array_keys(fs_branch_ids($pdo, [['mode' => 'ascendants', 'person' => 1, 'generations' => 10]])));
$_GET = [];
$r['cherche'] = $k(array_merge([1], tc_walk($pdo, 1, 'asc', 10)));
$r['cherche_pas'] = $k(array_merge([1], tcp_step($pdo, [1], 'up')));
$r['enfants_beau_pere'] = $k(tc_walk($pdo, 4, 'desc', 3));
$d = dashplus_filter($pdo, 'person', '1'); $r['tableau'] = $k($d['ids'] ?? array_values($d)[0]);
$ms = mode_simple_data($pdo);
$r['simple_alliance'] = []; $r['simple_familles'] = 0;
foreach ($ms['families'] as $f) { foreach ($f['x'] as $x) { $r['simple_alliance'][] = $x; } if (in_array(1, $f['c'], true)) { $r['simple_familles']++; } }
$fam = research_relatives($pdo, 1);
$s = $pdo->prepare('SELECT COUNT(*) FROM family_children WHERE child_id=1'); $s->execute(); $r['liens'] = (int) $s->fetchColumn();
$r['famille'] = $k(array_keys(gedcom_branch_ids_base_famille($pdo)));
echo "\n", json_encode($r), "\n";
$_GET = ['mode' => 'ancestors', 'depth' => '5'];
tree_data($pdo, 1);
`.replace("$r['famille'] = $k(array_keys(gedcom_branch_ids_base_famille($pdo)));", "$_GET = ['branch_mode' => 'famille', 'branch_person' => '1']; $r['famille'] = $k(array_keys(gedcom_branch_ids_base($pdo)));")
    .replace("$fam = research_relatives($pdo, 1);\n", '');

const run = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-d', 'display_errors=stderr', '-r', code], {
    cwd: appRoot, encoding: 'utf8', env: { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_CACHE_DIR: path.join(dir, 'cache') }, maxBuffer: 1 << 24,
});
let lines;
try {
    lines = run.stdout.split('\n').filter(l => l.startsWith('{'));
    assert.equal(lines.length, 2, (run.stderr || run.stdout).slice(-1500));
    const r = JSON.parse(lines[0]), tree = JSON.parse(lines[1]);
    const ids = [];
    (function walk(n) { if (!n) return; ids.push(Number(n.id ?? n.person?.id)); for (const c of n.children || n.parents || []) walk(c); })(tree.tree);
    const SANG = [1, 2, 3];
    const checks = [
        ['arbre principal', () => assert.deepEqual([...new Set(ids)].sort((a, b) => a - b), SANG)],
        ['ancêtres', () => assert.deepEqual(r.h_ancestors, SANG)],
        ['onglet Ascendants', () => assert.deepEqual(r.lineage, SANG)],
        ['Sosa', () => assert.deepEqual(r.sosa, SANG)],
        ['export d’une branche', () => assert.deepEqual(r.export, SANG)],
        ['partage', () => assert.deepEqual(r.partage, SANG)],
        ['🔎 ascendants', () => assert.deepEqual(r.cherche, SANG)],
        ['🔎 parents d’une personne', () => assert.deepEqual(r.cherche_pas, SANG)],
        ['tableau de bord, une lignée', () => assert.deepEqual(r.tableau, SANG)],
        ['mode simple : repérés', () => assert.deepEqual(r.simple_alliance.sort(), [[1, 4], [1, 5]])],
        ['l’adoption compte', () => { assert.deepEqual(r.adopte, [8, 9, 10]); assert.deepEqual(r.lineage_adopte, [8, 9, 10]); }],
        ['la famille garde le beau-père et l’accueil', () => { assert.equal(r.simple_familles, 3); for (const x of [2, 3, 4, 5]) assert.ok(r.famille.includes(x), 'manque ' + x); assert.deepEqual(r.enfants_beau_pere, [1]); }],
    ];
    let bad = 0;
    for (const [name, f] of checks) { try { f(); console.log('✓', name); } catch (e) { bad++; console.log('✗', name, String(e.message).replace(/\s+/g, ' ').slice(0, 200)); } }
    console.log(`${checks.length - bad}/${checks.length}`);
    process.exitCode = bad ? 1 : 0;
} finally { fs.rmSync(dir, { recursive: true, force: true }); }
