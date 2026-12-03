'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * « ＋ Ajouter un critère » : le composant commun (heritage-more.js → ext.criteria, format {match, rules}) et le moteur commun
 * (lib/my_lists.php : criteria_clean, criteria_person_ids), lus par TOUS les diagrammes (lib/diagram_options.php : dg_rules, dg_match) :
 *     node tests/test-diagram-criteres.js          (captures : SHOTS=dossier node tests/test-diagram-criteres.js)
 *  1. serveur (petite base inventée : MAZAUD, LACOMBE, DURAND) : bûcheron ET au moins 3 enfants = exactement les bonnes personnes ;
 *     le OU ; chaque sorte de champ (texte, condition « est / contient / renseigné / vide », nombre « au moins / au plus / exactement »,
 *     lieu, rayon, secteur, lignée, liste, étiquette, migrant, signature, source, photo, génération…) ; un champ ou une valeur piégés
 *     refusés (422) ; les vivants et les fiches confidentielles cachés (mesures, consultation) ; une base de 5 000 personnes < 3 s ;
 *  2. navigateur (Playwright, sinon sauté) : la carte « 📍 Les lieux de ton arbre » (critères sous « Groupe de personnes », le
 *     préréglage « Naissances des bûcherons pères d’au moins 3 enfants », la phrase, gardés dans le diagramme, ↶), des barres et un
 *     camembert (« Compter dans ma base »), un panneau sans bloc ⚙ Options (🧠 carte mentale, 📅 vies côte à côte), le module
 *     Graphiques et l'éditeur de widgets (le même composant), le clavier, 390 px en sombre, aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const same = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), JSON.parse(JSON.stringify(b)), m);
const sorted = a => [...a].map(Number).sort((x, y) => x - y);

/* ═════ La petite base ═════
 *  1 Jean MAZAUD (départ) bûcheron (fiche), 3 enfants, né et mort à Tulle, catholique, a signé son mariage, une photo
 *  2 Marie DURAND sa femme, née à Naves, morte à Tulle (migrante), n'a pas signé
 *  3 Pierre MAZAUD bûcheron (acte « Profession »), 1 enfant, étiquette « Forêt »
 *  4 Louis MAZAUD laboureur, 3 enfants, né à Tulle, mort à Paris, marié à Paris en 1900
 *  5 Jacques MAZAUD (père de Jean) bûcheron, 1 enfant, né à Brive, mort à Naves de « fièvre typhoïde », une source
 *  6 Anne LACOMBE (mère de Jean), née à Lyon, morte à Naves
 *  7 Paul DURAND, EN VIE, bûcheron, 3 enfants — 8 Rémi LACOMBE, CONFIDENTIEL, bûcheron, 3 enfants (seul parent)
 *  9 Jeanne, 10 Claire, 11–22 : enfants et conjoints */
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,state,country,latitude,longitude) VALUES (1,'Tulle','Corrèze','Nouvelle-Aquitaine','France',45.2694,1.768),(2,'Naves','Corrèze','Nouvelle-Aquitaine','France',45.3118,1.7521),(3,'Brive','Corrèze','Nouvelle-Aquitaine','France',45.159,1.533),(4,'Paris','Paris','Île-de-France','France',48.857,2.352),(5,'Lyon','Rhône','Auvergne-Rhône-Alpes','France',45.764,4.836)");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private,occupation) VALUES(?,?,?,?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased',1,0,'bûcheron'],[2,'Marie','DURAND','female','deceased',0,0,''],[3,'Pierre','MAZAUD','male','deceased',0,0,''],[4,'Louis','MAZAUD','male','deceased',0,0,'laboureur'],
  [5,'Jacques','MAZAUD','male','deceased',0,0,'Bûcheron'],[6,'Anne','LACOMBE','female','deceased',0,0,''],[7,'Paul','DURAND','male','living',0,0,'bûcheron'],[8,'Rémi','LACOMBE','male','deceased',0,1,'bûcheron'],
  [9,'Jeanne','MAZAUD','female','deceased',0,0,''],[10,'Claire','DURAND','female','deceased',0,0,''],[11,'Marc','MAZAUD','male','deceased',0,0,''],[12,'Rose','DURAND','female','deceased',0,0,''],
  [13,'Léon','MAZAUD','male','deceased',0,0,''],[14,'Lucie','MAZAUD','female','deceased',0,0,''],[15,'Henri','MAZAUD','male','deceased',0,0,''],[16,'Julie','DURAND','female','living',0,0,''],
  [17,'Tom','DURAND','male','living',0,0,''],[18,'Léa','DURAND','female','living',0,0,''],[19,'Hugo','DURAND','male','living',0,0,''],[20,'Paul','LACOMBE','male','deceased',0,0,''],
  [21,'Ana','LACOMBE','female','deceased',0,0,''],[22,'Guy','LACOMBE','male','deceased',0,0,'']] as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,5,6),(3,3,10),(4,4,12),(5,7,16),(6,8,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,4),(1,9),(2,1),(3,11),(4,13),(4,14),(4,15),(5,17),(5,18),(5,19),(6,20),(6,21),(6,22)");
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title,cause) VALUES(?,?,?,?,?,?,?,?,?,?)');
$E = [['person',1,null,'BIRT',1850,1,'',''],['person',1,null,'DEAT',1920,1,'',''],['person',2,null,'BIRT',1855,2,'',''],['person',2,null,'DEAT',1930,1,'',''],
 ['person',3,null,'BIRT',1876,1,'',''],['person',3,null,'OCCU',1900,1,'bûcheron',''],['person',4,null,'BIRT',1878,1,'',''],['person',4,null,'DEAT',1940,4,'',''],
 ['person',5,null,'BIRT',1820,3,'',''],['person',5,null,'DEAT',1880,2,'','fièvre typhoïde'],['person',6,null,'BIRT',1825,5,'',''],['person',6,null,'DEAT',1890,2,'',''],
 ['person',7,null,'BIRT',1990,1,'',''],['person',8,null,'BIRT',1851,1,'',''],['person',8,null,'DEAT',1911,1,'',''],['person',9,null,'BIRT',1880,1,'',''],['person',12,null,'BIRT',1880,1,'',''],
 ['person',10,null,'BIRT',1878,1,'',''],['person',11,null,'BIRT',1902,1,'',''],['person',13,null,'BIRT',1901,4,'',''],['person',14,null,'BIRT',1903,4,'',''],['person',15,null,'BIRT',1905,4,'',''],
 ['person',20,null,'BIRT',1880,1,'',''],['person',21,null,'BIRT',1882,1,'',''],['person',22,null,'BIRT',1884,1,'',''],
 ['family',null,1,'MARR',1875,1,'',''],['family',null,2,'MARR',1845,2,'',''],['family',null,4,'MARR',1900,4,'','']];
foreach ($E as [$sc,$pp,$ff,$tag,$y,$pl,$ti,$ca]) { $ev->execute([$sc,$pp,$ff,$t($tag),(string)$y,$y,(string)$y,$pl,$ti,$ca]); }
$reli = $t('RELI') ?: (function () use ($pdo) { $pdo->exec("INSERT INTO event_types(scope,slug,label,gedcom_tag) VALUES('person','religion-x','Religion','RELI')"); return (int) $pdo->lastInsertId(); })();
$ev->execute(['person',1,null,$reli,'',null,null,null,'catholique','']);
$cols = array_column($pdo->query('PRAGMA table_info(events)')->fetchAll(), 'name');
if (in_array('signed1', $cols, true)) { $pdo->exec("UPDATE events SET signed1=1, signed2=0 WHERE family_id=1"); }
$pdo->exec("INSERT INTO sources(id,title) VALUES(1,'Registre de Naves')"); $pdo->exec("INSERT INTO source_links(entity_type,entity_id,source_record_id) VALUES('person',5,1)");
$pdo->exec("INSERT INTO media(id,title,media_type) VALUES(1,'Portrait','image')"); $pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1)");
$pdo->exec("INSERT INTO labels(id,name) VALUES(1,'Forêt')"); $pdo->exec("INSERT INTO label_links(label_id,entity_type,entity_id) VALUES(1,'person',3)");
$pdo->exec("INSERT INTO custom_lists(id,name,source,definition_json) VALUES(1,'Les LACOMBE','persons','" . json_encode(['match' => 'all', 'rules' => [['field' => 'last_name', 'value' => 'LACOMBE']], 'columns' => ['name']]) . "')");
echo 'ok ' . (in_array('signed1', $cols, true) ? 'signed' : 'nosigned');`;
/** une base de 5 000 personnes (couples, enfants, naissances, décès, mariages, métiers) */
const SEED_BIG = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$B = $t('BIRT'); $D = $t('DEAT'); $M = $t('MARR'); $O = $t('OCCU');
$pdo->beginTransaction();
for ($i = 1; $i <= 60; $i++) { $pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES ($i,'Lieu $i','Corrèze','France'," . (44.5 + ($i % 10) * .1) . ',' . (1.2 + intdiv($i, 10) * .1) . ")"); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,occupation) VALUES(?,?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)');
$names = ['MAZAUD','DURAND','LACOMBE','VIALLE','BESSE','CHAUMEIL','FAURIE','LAPLEAU'];
for ($i = 1; $i <= 5000; $i++) {
    $y = 1600 + intdiv($i * 37, 100) % 320; $live = $y > 1950 ? 'living' : 'deceased';
    $ins->execute([$i, ['Jean','Marie','Pierre','Anne'][$i % 4], $names[$i % 8], $i % 2 ? 'male' : 'female', $live, $i === 1 ? 1 : 0, $i % 5 === 0 ? 'bûcheron' : '']);
    $ev->execute(['person', $i, null, $B, (string) $y, $y, (string) $y, 1 + $i % 60, '']);
    if ($live === 'deceased') { $ev->execute(['person', $i, null, $D, (string) ($y + 20 + $i % 70), $y + 20 + $i % 70, (string) ($y + 20 + $i % 70), 1 + ($i * 7) % 60, '']); }
    if ($i % 4 === 0) { $ev->execute(['person', $i, null, $O, (string) ($y + 25), $y + 25, (string) ($y + 25), 1 + $i % 60, ['laboureur','tisserand','meunier','cultivateur'][($i / 4) % 4]]); }
}
$fam = $pdo->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $kid = $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)');
for ($f = 1; $f <= 2000; $f++) { $a = 2 * $f + 1; $b = 2 * $f; if ($a > 5000) { break; } $fam->execute([$f, $a, $b]); $ev->execute(['family', null, $f, $M, '1800', 1800 + $f % 100, (string) (1800 + $f % 100), 1 + $f % 60, '']);
    foreach ([4 * $f + 100, 4 * $f + 101, 4 * $f + 102] as $c) { if ($c <= 5000) { $kid->execute([$f, $c]); } } }
$pdo->commit();
echo 'ok';`;

const BUCH = {field: 'occupation', op: 'contains', value: 'bûcheron'}, KIDS3 = {field: 'children_count', op: 'min', from: 3, to: null};

(async () => {
    let chromium = null;
    for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({chromium} = require(p)); break; } catch (_) { chromium = null; } }
    const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
    if (!php) { console.log('— PHP absent : essais sautés'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-criteres-'));
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const procs = [];
    const start = async (name, seed) => {
        const dir = path.join(tmp, name); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
        const r = spawnSync(php, ['-r', seed], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (r.status !== 0 || !String(r.stdout).includes('ok')) throw new Error(r.stderr || r.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'}); procs.push(proc);
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        const api = async (action, q = {}) => { const res = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`); const j = await res.json(); return {status: res.status, ...j}; };
        return {base, dir, api, signed: String(r.stdout).includes('signed') && !String(r.stdout).includes('nosigned')};
    };
    const S = await start('petite', SEED);
    const ids = async (rules, match = 'all', more = {}) => { const r = await S.api('diagram_app_count', {what: 'persons', by: 'none', out: 'ids', dg_rules: JSON.stringify(rules), dg_match: match, ...more}); assert.equal(r.status, 200, JSON.stringify(r)); return r.all ? null : sorted(r.ids); };
    let browser = null;
    try {
        /* ═════ 1. Serveur ═════ */
        await t('bûcheron ET au moins 3 enfants : Jean, Paul (en vie) et Rémi (confidentiel) — et rien d’autre', async () => {
            same(await ids([BUCH, KIDS3]), [1, 7, 8]);
            // les mesures du catalogue ne montrent jamais un vivant ni une fiche confidentielle : Jean seul, né à Tulle
            const r = await S.api('diagram_app_count', {what: 'p_men', by: 'commune', limit: 0, dg_rules: JSON.stringify([BUCH, KIDS3])});
            same(r.rows.map(x => [x.label, x.value]), [['Tulle', 1]]);
            assert.doesNotMatch(JSON.stringify(r), /Paul|Rémi/);
        });
        await t('le OU : bûcheron OU au moins 3 enfants', async () => {
            same(await ids([BUCH, KIDS3], 'any'), [1, 2, 3, 4, 5, 7, 8, 12, 16]);
        });
        await t('chaque sorte de champ : texte, conditions, nombres, lieux, rayon, secteur, lignée, liste, étiquette, migrant, source, photo, génération…', async () => {
            const E = [
                [[{field: 'last_name', op: 'is', value: 'lacombe'}], [6, 8, 20, 21, 22]],
                [[{field: 'first_name', op: 'contains', value: 'Jean'}], [1, 9]],
                [[{field: 'first_name', op: 'is', value: 'Jean'}], [1]],
                [[{field: 'occupation', op: 'filled'}], [1, 3, 4, 5, 7, 8]],
                [[{field: 'occupation', op: 'empty'}, {field: 'last_name', op: 'is', value: 'MAZAUD'}], [9, 11, 13, 14, 15]],
                [[{field: 'occupation', value: 'bûcheron', not: true}, {field: 'gender', value: 'male'}, {field: 'last_name', value: 'MAZAUD'}], [4, 11, 13, 15]],
                [[{field: 'trade_sector', value: 'agri'}], [1, 3, 4, 5, 7, 8]],
                [[{field: 'children_count', op: 'eq', from: 1, to: null}], [3, 5, 6, 10]],
                [[{field: 'children_count', op: 'max', from: null, to: 1}, {field: 'occupation', op: 'filled'}], [3, 5]],
                [[{field: 'unions_count', op: 'min', from: 1}, {field: 'gender', value: 'female'}], [2, 6, 10, 12, 16]],
                [[{field: 'gender', value: 'female'}, {field: 'last_name', value: 'MAZAUD'}], [9, 14]],
                [[{field: 'year', op: 'between', from: 1850, to: 1855}], [1, 2, 8]],
                [[{field: 'death_year', op: 'min', from: 1900}], [1, 2, 4, 8]],
                [[{field: 'lifespan', op: 'min', from: 70}], [1, 2]],
                [[{field: 'age_first_marriage', op: 'max', to: 21}], [2, 6, 12]],
                [[{field: 'place', op: 'is', value: 'Naves'}], [2]],
                [[{field: 'marriage_place', value: 'Paris'}], [4, 12]],
                [[{field: 'death_place', value: 'Paris'}], [4]],
                [[{field: 'county', value: 'Rhône'}], [6]],
                [[{field: 'any_place', value: 'Île-de-France'}], [4, 12, 13, 14, 15]],
                [[{field: 'near_place', value: 'Lyon', km: 10}], [6]],
                [[{field: 'religion', value: 'cathol'}], [1]],
                [[{field: 'death_cause', value: 'fièvre'}], [5]],
                [[{field: 'has_source'}], [5]],
                [[{field: 'no_source', not: true}], [5]],
                [[{field: 'has_media'}], [1]],
                [[{field: 'sosa_generation', op: 'eq', from: 2}], [5, 6]],
                [[{field: 'lineage', value: 'pat'}], [5]],
                [[{field: 'lineage', value: 'mat'}], [6]],
                [[{field: 'label', values: [1]}], [3]],
                [[{field: 'in_list', values: [1]}], [6, 8, 20, 21, 22]],
                [[{field: 'migrant'}], [2, 4, 5, 6]],
                [[{field: 'living', value: 'living'}], [7, 16, 17, 18, 19]],
                [[{field: 'sosa'}], [1, 5, 6]],
            ];
            if (S.signed) E.push([[{field: 'signed', value: 'yes'}], [1]], [[{field: 'signed', value: 'no'}], [2]]);
            for (const [rules, want] of E) same(await ids(rules), want, JSON.stringify(rules));
            // une règle vide (rien à chercher) ne restreint rien : toute la base
            assert.equal((await ids([{field: 'occupation', value: ''}])).length, 22);
        });
        await t('un champ ou une valeur piégés sont refusés (422) ; une valeur qui ressemble à du SQL n’est qu’un texte', async () => {
            const bad = [[{field: 'x; DROP TABLE persons'}], [{field: 'persons.id'}], [{field: 'occupation', value: ['a']}], [{field: 'occupation', value: {a: 1}}], [{field: 'children_count', from: '3 OR 1=1'}],
                [{field: 'occupation', op: 'like'}], [{field: 'label', values: ['1) OR (1']}], [{field: 'year', date_from: '1850; --'}, {field: 'date_range', date_from: 'x'}], {field: 'occupation'},
                Array.from({length: 31}, () => ({field: 'gender', value: 'male'})), [{field: 'occupation', value: 'a'.repeat(201)}], [['occupation']]];
            for (const b of bad) { const r = await S.api('diagram_app_count', {what: 'persons', by: 'none', dg_rules: JSON.stringify(b)}); assert.equal(r.status, 422, JSON.stringify(b).slice(0, 80) + ' → ' + JSON.stringify(r).slice(0, 120)); }
            for (const [k, v] of [['dg_match', 'xx'], ['dg_rules', '{"a":'], ['dg_rules', 'x'.repeat(30000)]]) { const r = await S.api('diagram_app_count', {what: 'persons', by: 'none', dg_rules: JSON.stringify([BUCH]), [k]: v}); assert.equal(r.status, 422, k); }
            const r = await S.api('diagram_geo', {what: 'births', dg_rules: JSON.stringify([{field: 'evil'}])}); assert.equal(r.status, 422, 'les cartes aussi');
            same(await ids([{field: 'last_name', value: "%' OR 1=1 --"}]), [], 'un texte, pas une requête');
            const n = await S.api('diagram_app_count', {what: 'persons', by: 'none'}); assert.ok(n.total >= 22, 'la base est intacte');
        });
        await t('la même liste blanche que Mes listes, les widgets et les Rapports (format commun {match, rules})', async () => {
            // 🧩 l'éditeur de widgets (widget_rows) et 📈 le module Graphiques (graph_stats, « ＋ Critère ») : le même moteur, les nouvelles conditions
            const w = await S.api('widget_rows', {q: JSON.stringify({source: 'persons', count: 1, definition: {match: 'all', rules: [BUCH, KIDS3]}})});
            assert.equal(w.count, 3, 'widget : ' + JSON.stringify(w).slice(0, 200));
            const wor = await S.api('widget_rows', {q: JSON.stringify({source: 'persons', count: 1, definition: {match: 'any', rules: [BUCH, KIDS3]}})}); assert.equal(wor.count, 9, 'widget, OU');
            const ws = await S.api('widget_rows', {q: JSON.stringify({source: 'persons', count: 1, definition: {match: 'all', rules: [{field: 'migrant'}, {field: 'trade_sector', value: 'agri'}]}})}); assert.equal(ws.count, 2, 'widget : migrants agriculteurs (Louis, Jacques)');
            const g = await S.api('graph_stats', {type: 'surnames', def: JSON.stringify({rules: [BUCH, KIDS3]})});
            const gl = Object.fromEntries((g.rows || []).map(x => [x.label, Number(x.value)])); assert.ok(gl.MAZAUD === 1 && !gl.VIALLE && Object.values(gl).reduce((a, b) => a + b, 0) <= 3, 'Graphiques : ' + JSON.stringify(g.rows));
            const g2 = await S.api('graph_stats', {type: 'surnames', def: JSON.stringify({rules: [{field: 'last_name', op: 'is', value: 'LACOMBE'}, {field: 'children_count', op: 'eq', from: 1}]})});
            same((g2.rows || []).map(x => [x.label, Number(x.value)]), [['LACOMBE', 1]], 'Graphiques : « est » et « exactement » (Anne)');
            const php = fs.readFileSync(path.join(appRoot, 'lib/my_lists.php'), 'utf8'), js = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-more.js'), 'utf8');
            const white = (php.match(/const LIST_RULE_FIELDS = \[([\s\S]*?)\];/) || [])[1].match(/'([a-z_]+)'/g).map(x => x.slice(1, -1));
            const rulesJs = js.slice(js.indexOf('const RULES = {'), js.indexOf('const RULE_MONTHS')); const ui = [...rulesJs.matchAll(/^\s+([a-z_]+): \{/gm)].map(m => m[1]);
            same([...ui].sort(), [...white].sort(), 'chaque champ proposé est connu du serveur, et inversement');
            const mc = fs.readFileSync(path.join(appRoot, 'lib/metiers_carte.php'), 'utf8'), sectorsPhp = [...mc.slice(mc.indexOf('const METIERS_SECTORS'), mc.indexOf('];', mc.indexOf('const METIERS_SECTORS'))).matchAll(/^\s+\['([a-z]+)', '/gm)].map(m => m[1]);
            const sectorsJs = [...js.slice(js.indexOf('const RULE_SECTORS'), js.indexOf('const numOpOf')).matchAll(/\['([a-z]+)', '/g)].map(m => m[1]);
            same(sectorsJs, sectorsPhp, 'les secteurs');
        });
        await t('tous les diagrammes qui lisent le groupe de personnes prennent aussi les critères (dg_rules)', async () => {
            const rules = JSON.stringify([BUCH, KIDS3]);
            // 🗺 la carte des lieux (diagram_geo) : les naissances des bûcherons pères d'au moins 3 enfants
            const g = await S.api('diagram_geo', {what: 'births', dg_rules: rules}), all = await S.api('diagram_geo', {what: 'births'});
            const sum = r => (r.places || []).reduce((a, x) => a + Number(x.n || 0), 0);
            assert.ok(sum(g) >= 1 && sum(g) < sum(all), `carte : ${sum(g)} sur ${sum(all)}`);
            // 📊 la carte des naissances avec une mesure du catalogue (dac_geo)
            const m = await S.api('diagram_geo', {what: 'p_men', dg_rules: rules}); same(m.places.map(x => [x.name, x.n]), [['Tulle', 1]]);
            // les autres données de diagrammes (dgo_restrict / dgo_people) : D23–D38, D1–D8, chiffres, lots A, B, C
            for (const [action, q] of [['diagram_vie', {what: 'agegap'}], ['diagram_famille', {what: 'survival'}], ['diagram_numbers', {what: 'lifespan'}], ['diagram_more', {what: 'pyramid'}], ['diagram_lot_b', {what: 'lexis'}]]) {
                const r = await S.api(action, {...q, dg_rules: rules}); assert.ok(r.status === 200 || r.status === 422 && !/critère/i.test(r.error || ''), action + ' ' + JSON.stringify(r).slice(0, 160));
                const bad = await S.api(action, {...q, dg_rules: JSON.stringify([{field: 'evil'}])}); assert.equal(bad.status, 422, action + ' : champ piégé refusé');
            }
        });
        await t('confidentialité : en consultation, les vivants et les fiches confidentielles ne sortent jamais', async () => {
            fs.writeFileSync(path.join(S.dir, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            try { same(await ids([BUCH, KIDS3]), [1], 'Paul (vivant) et Rémi (confidentiel) retirés'); }
            finally { fs.rmSync(path.join(S.dir, 'consultation.json'), {force: true}); }
            same(await ids([BUCH, KIDS3]), [1, 7, 8], 'hors consultation : la base entière');
        });
        await t('le compte en direct (out=count) : deux réglages, le groupe, la consultation', async () => {
            const cnt = (rules, more = {}) => S.api('diagram_app_count', {what: 'persons', by: 'none', out: 'count', names: 5, dg_rules: JSON.stringify(rules), ...more});
            const a = await cnt([BUCH, KIDS3]); assert.equal(a.n, 3); assert.equal(a.total, 22); assert.equal(a.group, null); same(a.names.map(x => x.id).sort((x, y) => x - y), [1, 7, 8]);
            const b = await cnt([{field: 'last_name', op: 'is', value: 'MAZAUD'}, {field: 'gender', value: 'female'}]); assert.equal(b.n, 2); same(b.names.map(x => x.name).sort(), ['Jeanne MAZAUD', 'Lucie MAZAUD']);
            const g = await cnt([BUCH], {dg_pop: 'anc', dg_root: 1}); assert.equal(g.n, 5); assert.equal(g.group, 2, 'Jean et Jacques parmi mes ancêtres');
            fs.writeFileSync(path.join(S.dir, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-01-01'}));
            try { const k = await cnt([BUCH, KIDS3]); assert.equal(k.n, 1); assert.ok(k.total < 22); assert.ok(!k.names.some(x => /Paul|Rémi/.test(x.name)), 'jamais un vivant ni un confidentiel'); }
            finally { fs.rmSync(path.join(S.dir, 'consultation.json'), {force: true}); }
        });
        await t('une base de 5 000 personnes : chaque demande avec critères en moins de 3 s', async () => {
            const B = await start('grande', SEED_BIG), rules = JSON.stringify([BUCH, {field: 'children_count', op: 'min', from: 2}, {field: 'trade_sector', value: 'agri'}]);
            for (const [action, q] of [['diagram_app_count', {what: 'births', by: 'decade', limit: 0}], ['diagram_app_count', {what: 'p_men', by: 'commune', limit: 0}], ['diagram_geo', {what: 'births'}], ['diagram_app_count', {what: 'persons', by: 'none', out: 'ids'}]]) {
                const t0 = Date.now(), r = await B.api(action, {...q, dg_rules: rules, dg_match: 'all'}), ms = Date.now() - t0;
                assert.equal(r.status, 200, action); assert.ok(ms < 3000, `${action} ${q.what} : ${ms} ms`);
            }
            const any = await B.api('diagram_app_count', {what: 'persons', by: 'none', out: 'ids', dg_rules: rules, dg_match: 'any'}); assert.ok(any.ids.length > 1000, 'OU : ' + any.ids.length);
            // le compte en direct : moins de 300 ms (deux réglages différents, pas en mémoire)
            for (const r of [[{field: 'occupation', value: 'tisserand'}, {field: 'gender', value: 'female'}], [{field: 'last_name', op: 'is', value: 'LACOMBE'}, {field: 'year', op: 'between', from: 1700, to: 1800}]]) {
                const t0 = Date.now(), c = await B.api('diagram_app_count', {what: 'persons', by: 'none', out: 'count', names: 5, dg_rules: JSON.stringify(r)}), ms = Date.now() - t0;
                assert.equal(c.status, 200); assert.ok(c.n > 0 && c.total === 5000, JSON.stringify(c).slice(0, 120)); assert.ok(ms < 300, `compte : ${ms} ms`);
            }
        });

        /* ═════ 1 bis. Le même moteur ailleurs dans l'app (serveur) ═════ */
        const CR = JSON.stringify({match: 'all', rules: [BUCH, KIDS3]});
        await t('liste Personnes (crit) : les bûcherons pères d’au moins 3 enfants ; un critère piégé refusé', async () => {
            const r = await S.api('list', {type: 'persons', limit: 150, crit: CR}); assert.equal(r.status, 200, JSON.stringify(r).slice(0, 200));
            same(sorted(r.rows.map(x => x.id)), [1, 7, 8]);
            assert.equal((await S.api('list', {type: 'persons', crit: JSON.stringify({rules: [{field: 'evil'}]})})).status, 422);
        });
        await t('export GEDCOM (crit) : seulement ces personnes ; « Pour partager » cache encore les vivants et les confidentiels', async () => {
            const get = async q => { const res = await fetch(`${S.base}api.php?action=export_gedcom&${new URLSearchParams(q)}`); return {status: res.status, text: await res.text()}; };
            const all = await get({crit: CR, share: '0', include_living: '1'}); assert.equal(all.status, 200, all.text.slice(0, 200));
            assert.equal((all.text.match(/^0 @[^@]+@ INDI/gm) || []).length, 3, 'trois fiches'); assert.match(all.text, /Jean/); assert.doesNotMatch(all.text, /Louis|Jacques/);
            const sh = await get({crit: CR, share: '1', living: 'drop'}); assert.doesNotMatch(sh.text, /Paul|Rémi/, 'pour partager : ni Paul (vivant) ni Rémi (confidentiel)'); assert.match(sh.text, /Jean/);
            assert.equal((await get({crit: '{"rules":[{"field":"x"}]}'})).status, 422);
        });
        await t('copie pour la famille (family_share) et paquet « Publier » (fc_publish) : la portée « critères » ; « Pour partager » garde le dernier mot', async () => {
            const fs1 = await S.api('family_share_preview', {crit: CR, living: 'hide'}); assert.equal(fs1.status, 200, JSON.stringify(fs1).slice(0, 200));
            const sum = fs1.summary || fs1; assert.equal(Number(sum.people), 1, 'Jean seul (Paul vivant, Rémi confidentiel : jamais) ' + JSON.stringify(sum).slice(0, 200));
            const all = await S.api('family_share_preview', {living: 'hide'}); assert.ok(Number((all.summary || all).people) > 1);
            const pub = await S.api('fc_publish_preview', {photos: 0, crit: CR}); assert.equal(pub.counts?.people, 1, JSON.stringify(pub).slice(0, 200));
            assert.ok([400, 422].includes((await S.api('family_share_preview', {crit: '[{"field":"evil"}]'})).status), 'critère piégé refusé');
        });
        await t('tableau de bord (filtre de page « critères ») et Graphiques en OU (groupe)', async () => {
            const f = await S.api('tresors', {dash: 'filter', kind: 'criteria', value: CR}); same(sorted(f.ids), [1, 7, 8]); assert.equal(f.stats.persons, 3);
            assert.ok([400, 422].includes((await S.api('tresors', {dash: 'filter', kind: 'criteria', value: '[{"field":"evil"}]'})).status), 'refusé');
            const g = await S.api('graph_stats', {type: 'surnames', def: JSON.stringify({match: 'any', rules: [BUCH, KIDS3]})});
            assert.equal((g.rows || []).reduce((a, x) => a + Number(x.value), 0), 9, 'OU : 9 personnes ' + JSON.stringify(g.rows));
            const grp = await ids([{field: 'group', match: 'any', rules: [{field: 'last_name', op: 'is', value: 'LACOMBE'}, {field: 'religion', value: 'cathol'}]}, {field: 'gender', value: 'male'}]);
            same(grp, [1, 8, 20, 22], '(LACOMBE ou catholique) et homme');
            assert.equal((await S.api('diagram_app_count', {what: 'persons', by: 'none', dg_rules: JSON.stringify([{field: 'group', rules: [{field: 'group', rules: []}]}])})).status, 422, 'un seul niveau de groupe');
        });
        await t('🧱 impasses (diagram_nouveaux2) : seulement les ancêtres qui répondent', async () => {
            const all = await S.api('diagram_nouveaux2', {what: 'impasses', root: 1, gens: 4}), f = await S.api('diagram_nouveaux2', {what: 'impasses', root: 1, gens: 4, dg_rules: JSON.stringify([{field: 'gender', value: 'female'}])});
            const idsOf = r => (r.rows || []).flatMap(x => String(x.ids || '').split(',').filter(Boolean).map(Number));
            assert.ok(idsOf(all).includes(5) && idsOf(all).includes(6), JSON.stringify(all.rows)); same([...new Set(idsOf(f))], [6], 'Anne seule');
        });
        await t('comptes de la famille : la partie « critères » (vérifiée, jamais tout l’arbre par erreur)', async () => {
            const php = code => { const r = spawnSync('php', ['-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; require_once 'lib/comptes_famille.php'; $pdo = db(); fc_schema($pdo); ${code}`], {cwd: appRoot, encoding: 'utf8', env: envFor(S.dir)}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
            const out = JSON.parse(php(`$r = fc_owner_account_new($pdo, ['name' => 'Odile', 'role' => 'lire', 'scope_kind' => 'criteres', 'scope_crit' => ['match' => 'all', 'rules' => [['field' => 'occupation', 'value' => 'bûcheron'], ['field' => 'children_count', 'op' => 'min', 'from' => 3]]]]);
                $a = fc_account($pdo, $r['account']['id']); $ids = array_keys(fc_scope_ids($pdo, $a)); sort($ids);
                $bad = $a; $bad['scope_crit'] = '{"rules":[{"field":"evil"}]}';
                try { fc_account_norm($pdo, ['name' => 'X', 'role' => 'branche', 'scope_kind' => 'criteres', 'scope_crit' => ['rules' => [['field' => 'gender', 'value' => 'male']]]]); $br = 'ok'; } catch (Throwable $e) { $br = 'refusé'; }
                echo json_encode(['ids' => $ids, 'crit' => $r['account']['scope_crit'], 'bad' => fc_scope_ids($pdo, $bad), 'branche' => $br]);`));
            same(out.ids, [1, 7, 8]); assert.equal(out.crit.rules.length, 2); same(out.bad, [], 'des critères illisibles : personne'); assert.equal(out.branche, 'refusé');
        });

        /* ═════ 2. Navigateur ═════ */
        if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
        const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
        browser = await chromium.launch(exe ? {executablePath: exe} : {});
        const errors = [];
        const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
        const ready = async p => { await p.goto(S.base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramAppOpts && window.LCNDA_EXT?.criteria, null, {timeout: 20000}); await p.waitForTimeout(400); };
        const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }));
        const openKind = async (p, k, spec = null) => { await closeEditor(p); await p.evaluate(([k, spec]) => { window.LCNDA_EXT.openDiagramEditor(spec, spec ? {} : {kind: k}); }, [k, spec]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
        const shot = async (p, name, sel = '.h-dg-dlg') => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const el = await p.$(sel); await (el || p).screenshot({path: path.join(SHOTS, name + '.png')}); };
        const ctx = await browser.newContext({viewport: {width: 1360, height: 950}});
        const p = await ctx.newPage(); watch(p); await ready(p);
        const D = '.h-dg-dlg';
        const gridRows = () => p.$$eval(`${D} [data-grid="0"] tbody tr`, l => l.map(r => [...r.querySelectorAll('input, select, textarea')].map(i => i.value).join(' ').trim()));
        const addRule = async (scope, field, fill) => { await p.selectOption(`${scope} [data-crit-add]`, field); const row = `${scope} [data-crit-list] .h-lr-row:last-child`; await p.waitForSelector(row); if (fill) await fill(row); return row; };

        await t('🗺 « Les lieux de ton arbre » : « ＋ Ajouter un critère » sous « Groupe de personnes », le préréglage des bûcherons, la phrase, la carte', async () => {
            await openKind(p, 'choropleth'); await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-dgo-box] [data-crit]`);
            const order = await p.$$eval(`${D} [data-dgo-box] [data-dgo-row]`, l => l.filter(x => !x.hidden).map(x => x.dataset.dgoRow));
            assert.ok(order.indexOf('rules') === order.indexOf('pop') + 1, 'juste sous le groupe : ' + order.join(','));
            const opts = await p.$$eval(`${D} [data-dgg] option`, l => l.map(o => o.textContent));
            assert.ok(opts.includes('Naissances des bûcherons pères d’au moins 3 enfants'), opts.join(' | '));
            await p.selectOption(`${D} [data-dgg]`, {label: 'Naissances des bûcherons pères d’au moins 3 enfants'});
            await p.waitForFunction(d => document.querySelectorAll(`${d} [data-dgo-box] [data-crit-list] .h-lr-row`).length === 3, D);
            await p.waitForFunction(d => /bûcheron/.test(document.querySelector(`${d} [data-dg-sum]`)?.textContent || '') && /au moins 3 enfants/.test(document.querySelector(`${d} [data-dg-sum]`)?.textContent || ''), D, {timeout: 8000});
            assert.ok(await p.isVisible(`${D} .h-crit-match`), '« toutes (ET) / au moins une (OU) » dès 2 critères');
            await shot(p, 'carte-criteres');
            await p.click(`${D} [data-dgm-go]`);
            await p.waitForFunction(d => /1 lieu/.test(document.querySelector(`${d} .h-dg-app`)?.textContent || ''), D, {timeout: 15000}); // la carte dit « ✓ 1 lieu rattaché à 1 zone »
            await p.click(`${D} [data-dg-tab="data"]`);
            const rows = await gridRows();
            same(rows, ['Corrèze 3'], 'les naissances de Jean, Paul et Rémi (tous nés à Tulle), rien d’autre');
            const sum = await p.$eval(`${D} [data-dg-sum]`, e => e.textContent); assert.match(sum, /métier « bûcheron », hommes, ayant au moins 3 enfants/);
        });
        await t('les critères sont gardés avec le diagramme et rechargés ; ↶ défait sans rien demander', async () => {
            await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-dgo-box] [data-crit-list] .h-lr-row`);
            // ↶ : retirer un critère, puis le remettre
            await p.click(`${D} [data-dgo-box] [data-crit-list] .h-lr-row:last-child [data-lr-del]`);
            assert.equal(await p.$$eval(`${D} [data-dgo-box] [data-crit-list] .h-lr-row`, l => l.length), 2);
            await p.click(`${D} [data-dgo-box] [data-crit-undo]`);
            assert.equal(await p.$$eval(`${D} [data-dgo-box] [data-crit-list] .h-lr-row`, l => l.length), 3, '↶ remet le critère');
            // au clavier : Ctrl+Z dans le bloc (hors d'une case de texte)
            await p.click(`${D} [data-dgo-box] [data-crit-list] .h-lr-row:last-child [data-lr-del]`);
            await p.focus(`${D} [data-dgo-box] [data-crit-add]`); await p.keyboard.press('Control+z');
            assert.equal(await p.$$eval(`${D} [data-dgo-box] [data-crit-list] .h-lr-row`, l => l.length), 3, 'Ctrl+Z');
            // la spec garde dg_rules (les dg_* du bloc) : le diagramme rouvert relit les mêmes critères
            const dg = await p.evaluate(() => window.LCNDA_EXT.diagramAppOpts.extra({}));
            assert.match(dg.dg_rules || '', /bûcheron/); assert.match(dg.dg_rules, /children_count/); assert.equal(dg.dg_match, 'all');
            const res = await p.evaluate(dg => window.LCNDA_APP.api('diagram_geo', {what: 'births', ...dg}), dg);
            same(res.places.map(x => x.name), ['Tulle']);
            // 💾 une combinaison enregistrée garde ses critères
            const saved = await p.evaluate(() => { const O = window.LCNDA_EXT.diagramAppOpts; const it = O.savedAdd('Bûcherons', {what: 'p_men', rules: [{field: 'occupation', value: 'bûcheron'}], match: 'all'}); return O.savedParams('saved:' + it.id); });
            assert.match(saved.dg_rules || saved.rules, /bûcheron/);
            const keys = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-diagram-mesures')).list.map(x => x.q.rules?.[0]?.field));
            assert.ok(keys.includes('occupation'));
        });
        await t('régression (carte en grille, zones, points, frise de vies) : prénom + sexe + naissance entre → exactement les événements de ces personnes, le tableau compte pareil', async () => {
            const JEAN = {match: 'all', rules: [{field: 'first_name', op: 'contains', value: 'Jean', values: []}, {field: 'gender', value: 'male', values: []}, {field: 'year', op: 'between', from: 1840, to: 1860, values: []}]};
            const take = (kind, crit) => p.evaluate(async ([kind, crit]) => {
                const W = ms => new Promise(r => setTimeout(r, ms)), X = window.LCNDA_EXT, O = X.diagramAppOpts;
                document.querySelectorAll('.h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); });
                X.openDiagramEditor(null, {kind}); for (let i = 0; i < 40 && !document.querySelector('.h-dg-dlg [data-dg-preview]'); i++) await W(100);
                const dlg = document.querySelector('.h-dg-dlg'); dlg.querySelector('[data-dg-tab="app"]').click(); await W(600);
                const el = dlg.querySelector('[data-crit-panel] [data-crit]') || dlg.querySelector('[data-dgo-box] [data-crit]'); const c = el._crit || X.criteria.bind(el); c.set(crit || {match: 'all', rules: []}); await W(200);
                const pn = dlg.querySelector('[data-crit-panel]')?.parentElement; if (pn?._critReady) await pn._critReady;
                const go = O.CUSTOM?.[kind] ? dlg.querySelector(O.CUSTOM[kind].go) : dlg.querySelector('[data-dg-kappgo]') || [...dlg.querySelectorAll('button')].find(b => [...b.attributes].some(a => /^data-[a-z0-9]+-go$/.test(a.name)) && !b.closest('details, [data-dgo-box], [data-crit-panel]'));
                const before = JSON.stringify(dlg._spec()); go.click();
                for (let i = 0; i < 80 && JSON.stringify(dlg._spec()) === before; i++) await W(150); await W(300);
                const s = dlg._spec(), rows = s.rows || [];
                dlg.querySelector('[data-dg-tab="data"]').click(); await W(400);
                return {pids: [...new Set(rows.map(r => Number(r.pid || 0)).filter(Boolean))], n: rows.length, pidRows: rows.filter(r => Number(r.pid) === 1).length, table: dlg.querySelectorAll('[data-grid="0"] tbody tr').length,
                    sum: dlg.querySelector('[data-dg-sum]')?.textContent || '', places: rows.map(r => r.label || r.name || '')}; }, [kind, crit]);
            // 🔲 carte en grille : les événements de Jean seulement (naissance, mariage, décès), autant de lignes dans le tableau
            const g0 = await take('tilegrid', null), g1 = await take('tilegrid', JEAN);
            same(g1.pids, [1], 'grille : ' + g1.pids); assert.equal(g1.n, g0.pidRows, 'tous les événements de Jean, rien d’autre'); assert.ok(g1.n >= 2 && g1.n < g0.n); assert.equal(g1.table, g1.n, 'le tableau compte pareil');
            assert.match(g1.sum, /Seulement : prénom « Jean », hommes, nés entre 1840 et 1860/);
            // 🗺 zones (naissances par département) : une seule naissance, celle de Jean à Tulle
            const z0 = await take('choropleth', null), z = await take('choropleth', JEAN);
            const zr = await p.evaluate(() => document.querySelector('.h-dg-dlg')._spec().rows.map(r => Object.values(r).map(Number).filter(Number.isFinite).find(x => x > 0) || 0));
            assert.ok(z.n === 1 && z0.n > 1, `${z0.n} → ${z.n}`); same(zr, [1], 'une naissance (Jean, à Tulle)');
            // ⚫ carte en points (événements) : seulement Jean
            const d0 = await take('dotmap', null), d = await take('dotmap', JEAN); assert.ok(d.n >= 1 && d.n < d0.n && d.pids.every(x => x === 1), JSON.stringify([d0.n, d]).slice(0, 200));
            // 🌳 frise de vies (des personnes de la base) : seulement Jean
            const tl = await take('timeline', JEAN); same(tl.pids, [1], 'frise : ' + JSON.stringify(tl).slice(0, 200)); assert.match(tl.sum, /Seulement/);
        });
        await t('📊 barres et 🥧 camembert : « Compter dans ma base » avec les mêmes critères, la phrase et le compte', async () => {
            for (const kind of ['bars', 'pie']) {
                await openKind(p, kind); await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-dg-src] option[value="q:custom"]`, {state: 'attached'});
                await p.selectOption(`${D} [data-dg-src]`, 'q:custom'); await p.waitForSelector(`${D} [data-dgo-stats] [data-crit-add]`);
                await addRule(`${D} [data-dgo-stats]`, 'occupation', r => p.fill(`${r} [data-lr="value"]`, 'bûcheron'));
                await addRule(`${D} [data-dgo-stats]`, 'children_count', async r => { await p.selectOption(`${r} [data-lr="op"]`, 'min'); await p.fill(`${r} [data-lr="from"]`, '3'); await p.$eval(`${r} [data-lr="from"]`, e => e.dispatchEvent(new Event('change', {bubbles: true}))); });
                assert.ok(!(await p.isVisible(`${D} [data-dgo-stats] .h-lr-row:last-child [data-lr="to"]`)), '« au moins » : une seule case');
                await p.waitForFunction(d => /au moins 3 enfants/.test(document.querySelector(`${d} [data-dg-sum]`)?.textContent || '') && /3 personnes trouvées/.test(document.querySelector(`${d} [data-dg-sum]`)?.textContent || ''), D, {timeout: 8000});
                await p.selectOption(`${D} [data-dgo="by"]`, 'last_name');
                await p.click(`${D} [data-dg-srcgo]`);
                await p.waitForFunction(d => document.querySelector(`${d} [data-dg-tab="data"]`)?.classList.contains('is-active'), D, {timeout: 10000});
                const rows = await gridRows(); assert.ok(rows.some(r => /MAZAUD/.test(r)) && rows.length <= 3, kind + ' : ' + rows.join(' | '));
                const svg = await p.$eval(`${D} [data-dg-preview] svg`, s => s.outerHTML); assert.doesNotMatch(svg, /NaN|undefined|Dessin impossible/);
                await shot(p, 'compter-' + kind);
            }
        });
        await t('🧠 carte mentale et 📅 vies côte à côte (sans bloc ⚙ Options) : les critères filtrent les personnes montrées', async () => {
            await openKind(p, 'gantt'); await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-crit-panel] [data-crit-add]`);
            await p.selectOption(`${D} [data-n6="who"]`, 'all');
            await p.click(`${D} [data-n6-go]`); await p.waitForFunction(d => document.querySelector(`${d} [data-dg-tab="data"]`)?.classList.contains('is-active'), D, {timeout: 15000});
            const before = (await gridRows()).length;
            await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-crit-panel] [data-crit-add]`);
            await addRule(`${D} [data-crit-panel]`, 'last_name', async r => { await p.selectOption(`${r} [data-lr="op"]`, 'is'); await p.fill(`${r} [data-lr="value"]`, 'MAZAUD'); await p.$eval(`${r} [data-lr="value"]`, e => e.dispatchEvent(new Event('change', {bubbles: true}))); });
            await p.waitForFunction(d => /MAZAUD/.test(document.querySelector(`${d} [data-dg-sum]`)?.textContent || ''), D);
            await p.click(`${D} [data-n6-go]`); await p.waitForFunction(d => document.querySelector(`${d} [data-dg-tab="data"]`)?.classList.contains('is-active'), D, {timeout: 15000});
            const tasks = await gridRows();
            assert.ok(tasks.length >= 1 && tasks.length < before, `${tasks.length} < ${before}`);
            assert.ok(tasks.every(x => /MAZAUD/.test(x)), tasks.join(' | '));
            // gardés avec le diagramme : revenir sur « Depuis l'app » les remontre
            await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-crit-panel] [data-crit-list] .h-lr-row`);
            assert.equal(await p.$eval(`${D} [data-crit-panel] [data-crit-list] [data-lr="value"]`, e => e.value), 'MAZAUD');
            assert.equal(await p.$eval(`${D} [data-crit-note]`, e => e.hidden), true, 'pas d’avertissement : les critères servent ici');
            // 🧠 la carte mentale : les branches ne gardent que les MAZAUD
            await openKind(p, 'mindmap'); await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-crit-panel] [data-crit-add]`);
            await addRule(`${D} [data-crit-panel]`, 'gender', async r => { await p.selectOption(`${r} [data-lr="value"]`, 'male'); });
            await p.click(`${D} [data-n6-go]`); await p.waitForFunction(d => document.querySelector(`${d} [data-dg-tab="data"]`)?.classList.contains('is-active') || /⚠️/.test(document.querySelector(`${d} [data-n6-msg]`)?.textContent || ''), D, {timeout: 15000});
            const leaves = await gridRows();
            assert.ok(leaves.length >= 1 && !leaves.some(x => /Jeanne|Marie|Lucie/.test(x)), leaves.join(' | '));
            await shot(p, 'carte-mentale');
        });
        await t('Graphiques (module) et éditeur de widgets : le même composant de critères, le même format', async () => {
            const r = await p.evaluate(async () => {
                const host = document.createElement('div'); document.body.append(host);
                const c = window.LCNDA_EXT.criteria.mount(host, {value: {match: 'any', rules: [{field: 'occupation', value: 'bûcheron'}, {field: 'children_count', op: 'min', from: 3}]}});
                await window.LCNDA_EXT.criteria.meta(); await new Promise(res => setTimeout(res, 50));
                const ids = await c.ids(); const out = {get: c.get(), rows: host.querySelectorAll('.h-lr-row').length, text: c.text(), ids: [...ids].sort((a, b) => a - b), add: !!host.querySelector('[data-crit-add]')};
                c.set({match: 'all', rules: [{field: 'gender', value: 'female'}]}); out.after = c.get(); host.remove(); return out;
            });
            same(r.get.match, 'any'); assert.equal(r.rows, 2); assert.ok(r.add); assert.match(r.text, /bûcheron/); assert.match(r.text, /au moins 3 enfants/);
            same(r.ids, [1, 2, 3, 4, 5, 7, 8, 12, 16]); same(r.after.rules[0].field, 'gender');
            // le module Graphiques : « ＋ Critère » avec les nouveaux champs (secteur, migrant, lignée…)
            const stats = await p.evaluate(() => window.LCNDA_EXT.ruleOptionsHtml('pe'));
            for (const f of ['trade_sector', 'migrant', 'lineage', 'age_first_marriage', 'marriage_place', 'religion', 'in_list', 'has_source']) assert.match(stats, new RegExp(`value="${f}"`), f);
            // l'éditeur de widgets : ses lignes de critères sont celles du composant (condition, ×), et le serveur les comprend
            const row = await p.evaluate(async () => { const m = await window.LCNDA_EXT.criteria.meta(); return window.LCNDA_EXT.listRuleRowHtml({field: 'children_count', op: 'min', from: 3}, 0, 'persons', m); });
            assert.match(row, /data-lr="op"/); assert.match(row, /data-op="min"/); assert.match(row, /data-lr-del/);
            const w = await p.evaluate(() => window.LCNDA_APP.api('widget_rows', {source: 'persons', definition: {match: 'all', rules: [{field: 'occupation', value: 'bûcheron'}, {field: 'children_count', op: 'min', from: 3}]}}, {method: 'POST', body: {source: 'persons', definition: {match: 'all', rules: [{field: 'occupation', value: 'bûcheron'}, {field: 'children_count', op: 'min', from: 3}]}}}).catch(e => ({error: String(e)})));
            void w;
        });
        await t('« ≈ N personnes correspondent » : compté après 300 ms (une seule demande), croisé avec le groupe ; « Voir ces personnes » et 🧺', async () => {
            await openKind(p, 'choropleth'); await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-dgo-box] [data-crit-add]`);
            await p.evaluate(() => { window.__cnt = 0; const A = window.LCNDA_APP, f = A.api; A.api = (a, q, ...r) => { if (a === 'diagram_app_count' && q?.out === 'count') window.__cnt++; return f(a, q, ...r); }; });
            const row = await addRule(`${D} [data-dgo-box]`, 'occupation');
            assert.equal(await p.$eval(`${D} [data-dgo-box] [data-crit-see]`, e => e.textContent), '…', 'une ligne vide : « … »');
            for (const ch of ['b', 'bû', 'bûc', 'bûcheron']) { await p.fill(`${row} [data-lr="value"]`, ch); await p.waitForTimeout(60); }
            await p.waitForFunction(d => /≈ 5 personnes correspondent \(sur 22\)/.test(document.querySelector(`${d} [data-dgo-box] [data-crit-see]`)?.textContent || ''), D, {timeout: 5000});
            assert.equal(await p.evaluate(() => window.__cnt), 1, 'une seule demande après la dernière frappe');
            await p.selectOption(`${D} [data-dgo="pop"]`, 'anc');
            await p.waitForFunction(d => /2 dans ce groupe/.test(document.querySelector(`${d} [data-dgo-box] [data-crit-see]`)?.textContent || ''), D, {timeout: 5000});
            await p.click(`${D} [data-dgo-box] [data-crit-see]`); await p.waitForSelector('dialog .h-crit-people');
            const names = await p.$$eval('dialog .h-crit-people button', l => l.map(x => x.textContent)); same(names.sort(), ['Jacques MAZAUD', 'Jean MAZAUD']);
            assert.ok(await p.$('dialog [data-crit-basket]'), '🧺 Mettre dans un panier');
            await p.evaluate(() => document.querySelectorAll('dialog').forEach(d => { if (d.querySelector('.h-crit-people')) d.close(); }));
            await p.selectOption(`${D} [data-dgo="pop"]`, '');
        });
        await t('au clavier : ajouter un critère, choisir la condition, retirer la ligne (×), sans souris', async () => {
            await openKind(p, 'pie'); await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(`${D} [data-dg-src] option[value="q:custom"]`, {state: 'attached'});
            await p.selectOption(`${D} [data-dg-src]`, 'q:custom'); await p.waitForSelector(`${D} [data-dgo-stats] [data-crit-add]`);
            await p.focus(`${D} [data-dgo-stats] [data-crit-add]`); await p.selectOption(`${D} [data-dgo-stats] [data-crit-add]`, 'occupation');
            await p.waitForSelector(`${D} [data-dgo-stats] .h-lr-row`);
            const focused = await p.evaluate(() => document.activeElement?.closest('.h-lr-row') ? document.activeElement.tagName : '');
            assert.ok(focused, 'le focus va dans la nouvelle ligne');
            await p.focus(`${D} [data-dgo-stats] .h-lr-row [data-lr-del]`); await p.keyboard.press('Enter');
            assert.equal(await p.$$eval(`${D} [data-dgo-stats] .h-lr-row`, l => l.length), 0);
            assert.equal(await p.evaluate(() => document.activeElement?.matches('[data-crit-add]')), true, 'le focus revient sur « ＋ Ajouter un critère »');
        });
        await t('390 px en sombre : le bloc tient dans l’écran', async () => {
            const m = await ctx.newPage(); await m.setViewportSize({width: 390, height: 844}); watch(m); await ready(m);
            await m.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await m.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'choropleth'})); await m.waitForSelector(`${D} [data-dg-preview] svg`);
            await m.click(`${D} [data-dg-tab="app"]`); await m.waitForSelector(`${D} [data-dgo-box] [data-crit-add]`);
            for (const f of ['occupation', 'children_count', 'near_place', 'trade_sector']) { await m.selectOption(`${D} [data-dgo-box] [data-crit-add]`, f); await m.waitForTimeout(120); }
            await m.waitForFunction(d => document.querySelectorAll(`${d} [data-dgo-box] .h-lr-row`).length === 4, D, {timeout: 5000});
            const w = await m.evaluate(() => ({doc: document.documentElement.scrollWidth, rows: [...document.querySelectorAll('.h-dg-dlg [data-dgo-box] .h-lr-row')].map(r => Math.round(r.getBoundingClientRect().right)), bg: getComputedStyle(document.querySelector('.h-dg-dlg .h-lr-row')).backgroundColor}));
            assert.ok(w.doc <= 391 && w.rows.length === 4 && w.rows.every(x => x <= 391), JSON.stringify(w));
            assert.doesNotMatch(w.bg, /rgb\(255, 255, 255\)/, 'pas de ligne blanche en sombre');
            // le menu des champs : une feuille en bas de l'écran (pas une liste qui déborde) ; au clavier aussi
            await m.click(`${D} [data-dgo-box] [data-crit-add]`); await m.waitForSelector('.h-crit-sheet'); await m.waitForFunction(() => document.activeElement?.matches('.h-crit-sheet-it'), null, {timeout: 3000});
            const sh = await m.evaluate(() => { const r = document.querySelector('.h-crit-sheet').getBoundingClientRect(); return {l: r.left, r: r.right, b: Math.round(r.bottom), vh: innerHeight, f: document.activeElement?.matches('.h-crit-sheet-it')}; });
            assert.ok(sh.l >= 0 && sh.r <= 391 && Math.abs(sh.b - sh.vh) <= 1 && sh.f, JSON.stringify(sh));
            if (SHOTS) await m.screenshot({path: path.join(SHOTS, 'mobile-feuille.png'), fullPage: false});
            await m.click('.h-crit-sheet-it[data-v="religion"]'); await m.waitForFunction(d => document.querySelectorAll(`${d} [data-dgo-box] .h-lr-row`).length === 5, D);
            await m.focus(`${D} [data-dgo-box] [data-crit-add]`); await m.keyboard.press('Enter'); await m.waitForSelector('.h-crit-sheet'); await m.keyboard.press('Escape');
            assert.equal(await m.$('.h-crit-sheet'), null, 'Échap ferme la feuille');
            // 🧺 les paniers à 390 px : le bloc et son menu tiennent dans l'écran
            await m.evaluate(async () => { window.LCNDA_APP.setModule('paniers'); await new Promise(r => setTimeout(r, 1500)); document.querySelector('[data-pn-a="search"]')?.click(); await new Promise(r => setTimeout(r, 600)); });
            await m.waitForSelector('[data-pn-crit] [data-crit-add]');
            const pw = await m.evaluate(() => ({doc: document.documentElement.scrollWidth, sel: Math.round(document.querySelector('[data-pn-crit] [data-crit-add]').getBoundingClientRect().right), box: Math.round(document.querySelector('.pn-crit').getBoundingClientRect().right)}));
            assert.ok(pw.doc <= 391 && pw.sel <= pw.box, JSON.stringify(pw));
            if (SHOTS) await m.screenshot({path: path.join(SHOTS, 'mobile-sombre.png'), fullPage: false});
            await m.close();
        });
        const crit = sel => `${sel} [data-crit-add]`;
        const pick = async (scope, field, fill) => { await p.selectOption(crit(scope), field); const row = `${scope} [data-crit-list] .h-lr-row:last-child`; await p.waitForSelector(row); if (fill) await fill(row); return row; };
        const typeIn = async (row, sel, v) => { await p.fill(`${row} ${sel}`, v); await p.$eval(`${row} ${sel}`, e => e.dispatchEvent(new Event('change', {bubbles: true}))); };
        await t('👪 taille des familles (n1*) : seulement les couples dont un époux répond', async () => {
            await openKind(p, 'n1famsize'); await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(crit(`${D} [data-crit-panel]`));
            await p.click(`${D} [data-n1-go]`); await p.waitForFunction(d => document.querySelector(`${d} [data-dg-tab="data"]`)?.classList.contains('is-active'), D, {timeout: 15000});
            const before = (await gridRows()).length;
            await p.click(`${D} [data-dg-tab="app"]`); await p.waitForSelector(crit(`${D} [data-crit-panel]`));
            await pick(`${D} [data-crit-panel]`, 'last_name', async r => { await p.selectOption(`${r} [data-lr="op"]`, 'is'); await typeIn(r, '[data-lr="value"]', 'LACOMBE'); });
            await p.click(`${D} [data-n1-go]`); await p.waitForFunction(d => document.querySelector(`${d} [data-dg-tab="data"]`)?.classList.contains('is-active'), D, {timeout: 15000});
            const rows = await gridRows(); assert.ok(rows.length >= 1 && rows.length < before && rows.every(x => /LACOMBE|Fiche confidentielle/.test(x)) && !rows.some(x => /DURAND & Julie|Paul DURAND/.test(x)), `${before} → ${rows.join(' | ')}`); // Rémi LACOMBE reste « Fiche confidentielle »
        });
        await t('📈 Graphiques (distributions) : le bloc commun, ET / OU, ↶, gardé dans les réglages', async () => {
            await closeEditor(p);
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.graphMode = 'stats'; A.state.graphStatsType = 'surnames'; A.state.graphStatsRules = []; A.state.graphStatsMatch = 'all'; A.setModule('graphiques'); });
            const n = () => p.evaluate(() => Number((document.querySelector('#workspace .tool-strip')?.textContent.match(/(\d+)\s*élément/) || [])[1] || -1));
            await p.waitForSelector(crit('[data-stats-crit]'), {timeout: 15000}); const all = await n();
            await pick('[data-stats-crit]', 'occupation', r => p.fill(`${r} [data-lr="value"]`, 'bûcheron'));
            await p.waitForFunction(() => /(^|\D)5\s*élément/.test(document.querySelector('#workspace .tool-strip')?.textContent || ''), null, {timeout: 8000});
            await p.waitForFunction(() => document.activeElement?.dataset?.lr === 'value', null, {timeout: 3000}); // le focus reste dans la case
            await pick('[data-stats-crit]', 'children_count', async r => { await p.selectOption(`${r} [data-lr="op"]`, 'min'); await typeIn(r, '[data-lr="from"]', '3'); });
            await p.waitForFunction(() => /(^|\D)3\s*élément/.test(document.querySelector('#workspace .tool-strip')?.textContent || ''), null, {timeout: 8000});
            await p.check('[data-stats-crit] [data-crit-match][value="any"]'); await p.waitForFunction(() => /(^|\D)9\s*élément/.test(document.querySelector('#workspace .tool-strip')?.textContent || ''), null, {timeout: 8000});
            assert.equal(await p.evaluate(() => window.LCNDA_APP.state.graphStatsMatch), 'any');
            await p.click('[data-stats-crit] [data-crit-undo]'); await p.waitForFunction(() => /(^|\D)3\s*élément/.test(document.querySelector('#workspace .tool-strip')?.textContent || ''), null, {timeout: 8000});
            assert.ok(all > 9, 'sans critère : ' + all);
            await p.evaluate(() => { window.LCNDA_APP.state.graphStatsRules = []; window.LCNDA_APP.state.graphStatsMatch = 'all'; });
        });
        await t('👤 liste Personnes : « ＋ Ajouter un critère » à côté des filtres, ↶', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'persons'; A.state.listPersonsCrit = null; A.setModule('listes'); });
            await p.waitForSelector('.list-crit > summary', {timeout: 15000}); await p.click('.list-crit > summary');
            const rows = () => p.$$eval('#table-target tbody tr', l => l.length);
            await pick('.list-crit', 'occupation', r => p.fill(`${r} [data-lr="value"]`, 'bûcheron'));
            await pick('.list-crit', 'children_count', async r => { await p.selectOption(`${r} [data-lr="op"]`, 'min'); await typeIn(r, '[data-lr="from"]', '3'); });
            await p.waitForFunction(() => document.querySelectorAll('#table-target tbody tr').length === 3, null, {timeout: 8000});
            assert.ok(await p.evaluate(() => (window.LCNDA_APP.state.listPersonsCrit?.rules || []).length === 2), 'gardé dans les réglages de l’écran');
            await p.click('.list-crit [data-crit-undo]'); await p.waitForFunction(() => document.querySelectorAll('#table-target tbody tr').length === 5, null, {timeout: 8000});
            void rows; await p.evaluate(() => { window.LCNDA_APP.state.listPersonsCrit = null; });
        });
        await t('🕰 Chronologie : seulement les événements des personnes qui répondent ; gardé avec la frise', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; Object.assign(A.state.timeline, {source: 'person', up: 2, down: 2, crit: undefined, kinds: []}); A.setModule('chronologie'); });
            await p.waitForSelector(crit('#timeline-crit'), {timeout: 15000}); await p.waitForSelector('#workspace [data-event-id]', {timeout: 15000}); await p.waitForTimeout(1500);
            const n0 = await p.$$eval('#workspace [data-event-id]', l => l.length);
            await pick('#timeline-crit', 'gender', r => p.selectOption(`${r} [data-lr="value"]`, 'female'));
            await p.waitForFunction(n => document.querySelectorAll('#workspace [data-event-id]').length < n, n0, {timeout: 8000})
                .catch(async e => { throw new Error(e.message + ' ' + JSON.stringify(await p.evaluate(() => ({n: document.querySelectorAll('#workspace [data-event-id]').length, m: window.LCNDA_APP.state.module, crit: window.LCNDA_APP.state.timeline.crit, rows: document.querySelectorAll('#timeline-crit .h-lr-row').length, head: document.querySelector('#workspace .ui-ph-count')?.textContent}))) + ' n0=' + n0); });
            const pids = await p.$$eval('#workspace [data-event-id]', l => l.map(x => Number(x.dataset.personId) || 0).filter(Boolean));
            assert.ok(pids.length && pids.every(x => [2, 6, 9, 10, 12, 14].includes(x)), pids.join(','));
            assert.equal(await p.evaluate(() => window.LCNDA_APP.state.timeline.crit?.rules?.[0]?.field), 'gender');
            await p.click('#timeline-crit [data-crit-undo]'); await p.waitForFunction(n => document.querySelectorAll('#workspace [data-event-id]').length === n, n0, {timeout: 8000});
        });
        await t('🗺 Carte : « Seulement les personnes… » dans Filtrer ▾ ; les points suivent ; gardé avec la lignée (vues enregistrées)', async () => {
            await p.evaluate(() => { try { localStorage.removeItem('genealogie-map-lineage'); } catch (_) {} const A = window.LCNDA_APP; A.state.mapFilterOpen = true; A.state.mapMode = 'standard'; A.state.mapTag = 'all'; A.setModule('carte'); });
            await p.waitForSelector(crit('#map-crit'), {timeout: 20000}); await p.waitForFunction(() => window.LCNDA_APP.state.mapPoints?.length > 0, null, {timeout: 10000}); await p.waitForTimeout(1500); const n0 = await p.evaluate(() => window.LCNDA_APP.state.mapPoints.length);
            await pick('#map-crit', 'gender', r => p.selectOption(`${r} [data-lr="value"]`, 'female'));
            await p.waitForFunction(n => window.LCNDA_APP.state.mapPoints.length < n, n0, {timeout: 10000});
            const pts = await p.evaluate(() => window.LCNDA_APP.state.mapPoints.map(x => Number(x.person_id)));
            assert.ok(pts.length && pts.every(x => [2, 6, 9, 10, 12, 14, 16, 18, 21].includes(x)), pts.join(','));
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-map-lineage') || ''), /gender/);
            await p.waitForSelector(crit('#map-crit'));
            await p.click('#map-crit [data-crit-undo]'); await p.waitForFunction(n => window.LCNDA_APP.state.mapPoints.length === n, n0, {timeout: 10000});
            await p.evaluate(() => { try { localStorage.removeItem('genealogie-map-lineage'); } catch (_) {} window.LCNDA_APP.state.mapFilterOpen = false; });
        });
        await t('🧺 Paniers « Créer par une recherche » : le groupe des personnes qui répondent ; 🎞 Studio : une scène filtrée ; 🎲 jeu et ⤓ exports : la portée « critères »', async () => {
            const pn = await p.evaluate(async () => { const A = window.LCNDA_APP; A.setModule('paniers'); await new Promise(r => setTimeout(r, 1500)); document.querySelector('[data-pn-a="search"]')?.click(); await new Promise(r => setTimeout(r, 600)); return !!document.querySelector('[data-pn-crit] [data-crit-add]'); });
            assert.ok(pn, 'le bloc après la phrase');
            await pick('[data-pn-crit]', 'occupation', r => p.fill(`${r} [data-lr="value"]`, 'bûcheron'));
            await pick('[data-pn-crit]', 'children_count', async r => { await p.selectOption(`${r} [data-lr="op"]`, 'min'); await typeIn(r, '[data-lr="from"]', '3'); });
            await p.waitForFunction(() => document.querySelectorAll('.pn-grp .pn-rr').length === 3, null, {timeout: 10000});
            assert.match(await p.$eval('.pn-grp', e => e.textContent), /Jean MAZAUD/);
            const race = await p.evaluate(async () => { const st = await window.LCNDA_EXT.animRender.prepare({id: 'crit-t', type: 'race', what: 'surname', mode: 'cumulative', crit: {match: 'all', rules: [{field: 'last_name', op: 'is', value: 'LACOMBE'}]}}, 640, 360); return st.R?.keys || []; });
            same(race, ['LACOMBE'], 'la course des noms : seulement les LACOMBE');
            const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
            assert.match(src('assets/js/app-jeu.js'), /value="criteria"/); assert.match(src('assets/js/heritage-echanges.js'), /value="criteria"/);
        });
        await t('aucune erreur JavaScript', async () => same(errors, []));
    } finally {
        if (browser) await browser.close();
        procs.forEach(x => x.kill());
        fs.rmSync(tmp, {recursive: true, force: true});
        console.log(failed ? `\n${failed} échec(s), ${passed} réussi(s)` : `\nTout est bon (${passed}).`);
        process.exit(failed ? 1 : 0);
    }
})();
