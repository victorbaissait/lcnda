'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * « ↶ Annuler » d'une fusion de deux fiches (api.php merge_people / restore_change, lib/fusion_annuler.php) :   node tests/test-choix-fusion.js
 * La base est comparée table par table, ligne à ligne, avant la fusion et après l'annulation ; puis : ce qui est fait après la fusion reste.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const phpPath = findPhp([devBundledPhp()]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-fusion-annuler-'));
const code = String.raw`
require 'lib/paths.php';
(new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'))->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
require 'lib/bootstrap.php';
foreach (glob(APP_ROOT.'/lib/*.php') as $f) { if (preg_match('/^(function |const )/m', file_get_contents($f)) && !preg_match('/(_enfant|verrou_page|_child|worker)\\.php$/', $f)) { require_once $f; } }
$pdo = db();
require 'tests/api_functions.php';
// toutes les tables créées à la demande
foreach (get_defined_functions()['user'] as $fn) {
    if (!preg_match('/(_ensure|_install)$/', $fn)) { continue; }
    $r = new ReflectionFunction($fn); $p = $r->getParameters();
    if ($r->getNumberOfRequiredParameters() !== 1 || (string) ($p[0]->getType() ?? '') !== 'PDO') { continue; }
    try { $fn($pdo); } catch (Throwable $e) {}
}
$ev = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' ORDER BY id LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,occupation,nationality,unique_id) VALUES
 (1,'Jean','Mazaud','male','',  '', 'u1'),(2,'Jean','Mazau','male','Tisserand','française','u2'),(3,'Marie','Durand','female','','','u3'),
 (4,'Pierre','Mazaud','male','','','u4'),(5,'Anne','Lacombe','female','','','u5'),(6,'Louis','Mazau','male','','','u6'),(7,'Rose','Valombre','female','','','u7'),
 (8,'Claire','Lacombe','female','','','u8'),(9,'Paul','Mazaud','male','','','u9'),(10,'Lucie','Mazau','female','','','u10'),(11,'Hugo','Mazau','male','','','u11')");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(20,4,5),(21,6,7),(10,1,3),(11,2,3),(12,2,8)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(20,1),(21,2),(10,9),(11,10),(12,11)");
$B = $ev('BIRT'); $M = $ev('MARR'); $R = $ev('RESI'); $D = $ev('DEAT');
$pdo->exec("INSERT INTO events(id,scope,person_id,family_id,event_type_id,year,date_text) VALUES
 (1,'person',1,NULL,$B,1810,'1810'),(2,'person',2,NULL,$B,1810,'12/03/1810'),(3,'person',2,NULL,$D,1870,'1870'),(4,'person',2,NULL,$R,1840,'1840'),
 (5,'family',NULL,10,$M,1835,'1835'),(6,'family',NULL,11,$M,1835,'1835'),(7,'family',NULL,12,$M,1850,'1850'),(8,'person',9,NULL,$B,1836,'1836')");
$pdo->exec("INSERT INTO event_witnesses(event_id,person_id) VALUES(5,2),(8,2),(8,1),(2,4)");
$pdo->exec("INSERT INTO media(id,title,filename) VALUES(1,'Portrait','a.jpg'),(2,'Acte','b.jpg')");
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(1,'person',2),(2,'person',2),(2,'family',11),(2,'event',4)");
$pdo->exec("INSERT INTO sources(id,title) VALUES(1,'Registre de Montval'),(2,'Table de La Vergne')");
$pdo->exec("INSERT INTO source_links(source_record_id,source_id,entity_type,entity_id) VALUES(1,0,'person',1),(1,0,'person',2),(2,0,'person',2),(2,0,'family',11),(2,0,'event',3)");
$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'A','une'),('person',2,'B','deux'),('family',11,'C','trois'),('event',4,'D','quatre')");
$pdo->exec("INSERT INTO labels(id,name) VALUES(1,'À vérifier'),(2,'Tisserands')");
$pdo->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'person',1),(1,'person',2),(2,'person',2),(2,'family',11)");
$pdo->exec("INSERT INTO name_variants(person_id,type,first_name,last_name) VALUES(2,'aka','Jeannot','Mazau'),(1,'aka','Jehan','Mazaud')");
// toutes les autres tables qui désignent une fiche : une ligne pour la fiche gardée, une pour la fiche retirée
require_once APP_ROOT.'/lib/fusion_fiches.php';
$n = 0; $filled = [];
foreach (ff_refs($pdo, 'person') as [$t, $col, $type]) {
    if (in_array($t, ['persons','families','family_children','events','event_witnesses','notes','media_links','source_links','label_links','name_variants','change_log','merge_undo'], true)) { continue; }
    $info = $pdo->query("PRAGMA table_info(\"$t\")")->fetchAll(PDO::FETCH_ASSOC);
    $fks = []; foreach ($pdo->query("PRAGMA foreign_key_list(\"$t\")")->fetchAll(PDO::FETCH_ASSOC) as $fk) { $fks[$fk['from']] = $fk; }
    foreach ([1, 2] as $who) {
        $row = [$col => $who]; if ($type !== null) { $row[$type] = 'person'; }
        foreach ($info as $x) {
            $c = $x['name']; if (isset($row[$c])) { continue; }
            if (isset($fks[$c]) && $fks[$c]['table'] !== 'persons') {
                if (!(int) $x['notnull']) { continue; }
                $v = $pdo->query('SELECT "'.($fks[$c]['to'] ?: 'id').'" FROM "'.$fks[$c]['table'].'" LIMIT 1')->fetchColumn();
                if ($v === false) { try { $pdo->exec('INSERT INTO "'.$fks[$c]['table'].'" DEFAULT VALUES'); $v = $pdo->lastInsertId(); } catch (Throwable $e) { try { $pdo->exec('INSERT INTO "'.$fks[$c]['table'].'"(name) VALUES(\'x\')'); $v = $pdo->lastInsertId(); } catch (Throwable $e) { $v = 1; } } }
                $row[$c] = $v; continue;
            }
            if ((int) $x['pk'] && strtoupper($x['type']) === 'INTEGER') { continue; }
            if (!(int) $x['notnull'] || $x['dflt_value'] !== null) { continue; }
            $row[$c] = stripos($x['type'], 'INT') !== false ? $who : 'x'.(++$n);
        }
        try { $pdo->prepare("INSERT INTO \"$t\"(".implode(',', array_keys($row)).') VALUES('.implode(',', array_fill(0, count($row), '?')).')')->execute(array_values($row)); $filled[$t] = true; } catch (Throwable $e) {}
    }
}
foreach ([1,2,3,9,10,11] as $i) { rebuild_search($pdo, $i); }

function snap(PDO $pdo): array {
    $out = [];
    foreach (fa_tables($pdo) as $t => $d) { $rows = $pdo->query('SELECT '.($d['key'] ? '' : 'rowid AS _r, ').'* FROM '.fa_q($t))->fetchAll(PDO::FETCH_ASSOC); $rows = array_map(fn($r) => json_encode($r, JSON_INVALID_UTF8_SUBSTITUTE), $rows); sort($rows); $out[$t] = $rows; }
    $s = $pdo->query('SELECT * FROM person_search')->fetchAll(PDO::FETCH_NUM); $s = array_map('json_encode', $s); sort($s); $out['person_search'] = $s;
    return $out;
}
function diff(array $a, array $b): array { $out = []; foreach (array_keys($a + $b) as $t) { if (($a[$t] ?? []) !== ($b[$t] ?? [])) { $out[$t] = ['manque' => array_values(array_diff($a[$t] ?? [], $b[$t] ?? [])), 'en trop' => array_values(array_diff($b[$t] ?? [], $a[$t] ?? []))]; } } return $out; }
function write(PDO $pdo, callable $f) { $pdo->beginTransaction(); try { $r = $f(); pets_sync_parents($pdo); $pdo->commit(); return $r; } catch (Throwable $e) { $pdo->rollBack(); throw $e; } }
function v(PDO $pdo, string $q) { return $pdo->query($q)->fetchColumn(); }

$out = ['filled' => count($filled), 'tables' => count(fa_tables($pdo))];
$before = snap($pdo);
$params = ['target_id' => 1, 'source_id' => 2, 'fields' => ['last_name' => 'Mazau', 'occupation' => 'Tisserand'], 'drop_events' => [2]];
$t0 = microtime(true);
$r = write($pdo, fn() => merge_people($pdo, $params));
$out['ms'] = round((microtime(true) - $t0) * 1000);
$mid = snap($pdo); $out['changed'] = array_keys(diff($before, $mid));
$out['mergedState'] = [(int) v($pdo, 'SELECT count(*) FROM persons WHERE id=2'), v($pdo, 'SELECT last_name FROM persons WHERE id=1'), (int) v($pdo, 'SELECT count(*) FROM events WHERE id=2'), (int) $r['dropped']];
$hist = decorate_change_rows($pdo, $pdo->query("SELECT * FROM change_log WHERE action='merge'")->fetchAll(PDO::FETCH_ASSOC));
$out['hist'] = [$hist[0]['restore_available'] ?? null];
$u = write($pdo, fn() => restore_change($pdo, ['id' => $r['change_id']]));
$out['diff1'] = diff($before, snap($pdo)); $out['kept1'] = $u['kept'];
$out['fk'] = $pdo->query('PRAGMA foreign_key_check')->fetchAll(PDO::FETCH_ASSOC);
$out['triggers'] = (int) v($pdo, "SELECT count(*) FROM temp.sqlite_master WHERE type='trigger' AND name LIKE 'fa_%'");
try { write($pdo, fn() => restore_change($pdo, ['id' => $r['change_id']])); $out['twice'] = 'passé'; } catch (Throwable $e) { $out['twice'] = 'refusé'; }
// rétablir puis annuler encore : toujours exact
$r = write($pdo, fn() => merge_people($pdo, $params)); write($pdo, fn() => restore_change($pdo, ['id' => $r['change_id']]));
$out['diff2'] = diff($before, snap($pdo));

// ── ce qui est fait APRÈS la fusion reste
$r = write($pdo, fn() => merge_people($pdo, $params));
$pdo->exec("INSERT INTO events(id,scope,person_id,event_type_id,year,date_text) VALUES(100,'person',1,$R,1860,'1860 à Villeneuve')"); // événement ajouté
$pdo->exec("INSERT INTO notes(entity_type,entity_id,title,body) VALUES('person',1,'Après','écrite après la fusion')");
$pdo->exec("UPDATE events SET date_text='juin 1840' WHERE id=4");           // événement déplacé, puis corrigé
$pdo->exec("DELETE FROM events WHERE id=3");                                 // événement déplacé, puis supprimé
$pdo->exec("UPDATE persons SET occupation='Maçon' WHERE id=1");              // champ repris, puis changé
$pdo->exec("INSERT INTO persons(id,first_name,last_name) VALUES(50,'Zoé','Valombre')");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(10,50)"); // enfant ajouté au couple gardé
$u = write($pdo, fn() => restore_change($pdo, ['id' => $r['change_id']]));
$out['after'] = [
  'ev100' => (int) v($pdo, 'SELECT person_id FROM events WHERE id=100'),
  'note' => (int) v($pdo, "SELECT entity_id FROM notes WHERE title='Après'"),
  'ev4' => [(int) v($pdo, 'SELECT person_id FROM events WHERE id=4'), v($pdo, 'SELECT date_text FROM events WHERE id=4')],
  'ev3' => (int) v($pdo, 'SELECT count(*) FROM events WHERE id=3'),
  'job' => [v($pdo, 'SELECT occupation FROM persons WHERE id=1'), v($pdo, 'SELECT occupation FROM persons WHERE id=2')],
  'name' => [v($pdo, 'SELECT last_name FROM persons WHERE id=1'), v($pdo, 'SELECT last_name FROM persons WHERE id=2')],
  'child' => (int) v($pdo, 'SELECT count(*) FROM family_children WHERE family_id=10 AND child_id=50'),
  'ev2' => (int) v($pdo, 'SELECT person_id FROM events WHERE id=2'),
  'fk' => count($pdo->query('PRAGMA foreign_key_check')->fetchAll()),
  'kept' => $u['kept'],
];
// ── fiche gardée supprimée ou verrouillée : refus clair, rien ne bouge
$r = write($pdo, fn() => merge_people($pdo, $params));
$pdo->exec('UPDATE persons SET is_locked=1 WHERE id=1');
try { write($pdo, fn() => restore_change($pdo, ['id' => $r['change_id']])); $out['locked'] = 'passé'; } catch (Throwable $e) { $out['locked'] = 'refusé'; }
$pdo->exec('UPDATE persons SET is_locked=0 WHERE id=1');
write($pdo, fn() => delete_person($pdo, ['id' => 1]));
try { write($pdo, fn() => restore_change($pdo, ['id' => $r['change_id']])); $out['gone'] = 'passé'; } catch (Throwable $e) { $out['gone'] = $e->getMessage(); }
echo json_encode($out, JSON_UNESCAPED_UNICODE);
`;
const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', maxBuffer: 1e8, env: { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media') } });
if (r.status !== 0) { console.error((r.stderr || r.stdout).slice(-3000)); process.exit(1); }
const out = JSON.parse(r.stdout.trim().split('\n').pop());
const checks = [
  [`base riche : ${out.tables} tables comparées, ${out.changed.length} changées par la fusion`, () => { assert.ok(out.filled > 30, 'tables remplies : ' + out.filled); assert.ok(out.changed.length > 15); }],
  ['la fusion applique les valeurs choisies et retire l’événement en double', () => assert.deepEqual(out.mergedState, [0, 'Mazau', 0, 1])],
  ['🕘 Historique propose d’annuler la fusion', () => assert.equal(out.hist[0], true)],
  ['annulation : la base est exactement comme avant, table par table', () => { assert.deepEqual(out.diff1, []); assert.deepEqual(out.kept1, []); assert.deepEqual(out.fk, []); }],
  ['aucun déclencheur ne reste ; une deuxième annulation est refusée', () => { assert.equal(out.triggers, 0); assert.equal(out.twice, 'refusé'); }],
  ['rétablir puis annuler encore : toujours exact', () => assert.deepEqual(out.diff2, [])],
  ['ce qui a été ajouté après la fusion reste (événement, note, enfant)', () => { assert.equal(out.after.ev100, 1); assert.equal(out.after.note, 1); assert.equal(out.after.child, 1); }],
  ['une correction faite après reste ; une suppression faite après n’est pas défaite', () => { assert.deepEqual(out.after.ev4, [2, 'juin 1840']); assert.equal(out.after.ev3, 0); assert.deepEqual(out.after.job, ['Maçon', 'Tisserand']); }],
  ['le reste revient, et ce qui est gardé tel quel est dit', () => { assert.deepEqual(out.after.name, ['Mazaud', 'Mazau']); assert.equal(out.after.ev2, 2); assert.equal(out.after.fk, 0); assert.ok(out.after.kept.length >= 2, JSON.stringify(out.after.kept)); }],
  ['fiche gardée verrouillée ou supprimée : refus', () => { assert.equal(out.locked, 'refusé'); assert.match(out.gone, /n’existe plus/); }],
];
let failed = 0;
for (const [name, fn] of checks) { try { fn(); console.log('  ✓ ' + name); } catch (e) { failed++; console.log('  ✗ ' + name + '\n    ' + e.message.slice(0, 1500)); } }
if (process.env.VERBOSE) console.log(out.filled, out.tables, out.ms, out.changed.join(' '), out.after.kept);
console.log(failed ? `\n${failed} vérification(s) en échec.` : `\n${checks.length} vérifications réussies.`);
fs.rmSync(dir, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
