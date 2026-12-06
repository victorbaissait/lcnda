'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📊 « Ce qu'on compte » : un seul catalogue pour tous les diagrammes, cartes comprises (assets/js/heritage-diagram-options.js,
 * lib/diagram_appcount.php : DAC_MEASURES, dac_measure_items, out=items, meta=1 ; lib/diagram_cartes.php → dac_geo) :
 *     node tests/test-diagramme-mesures.js        (captures : SHOTS=dossier node tests/test-diagramme-mesures.js)
 *  1. Bac à sable (vm) : le catalogue (≥ 40 mesures, 7 groupes), le menu de la carte en grille (≥ 40 choix rangés par groupe, ses
 *     choix d'avant en tête), les anciennes valeurs (births, departures…) inchangées ; plusieurs données combinées (3 séries par
 *     décennie, A ÷ B, A − B, ‰, %, moyenne mobile, cumul ; ÷ 0 → « pas de chiffre ») ; 💾 mes données enregistrées (garder,
 *     renommer, supprimer et ↶ Annuler) ; moyennes et parts par zone ; textes traduits (8 langues) ;
 *  2. serveur (base inventée) : chaque mesure donne les bons nombres par lieu (sorte d'événement de la base apparue toute seule,
 *     départs, arrivées, restés, solde, moyennes, médiane, ancêtres, côté père / mère, génération, nom, métier, secteur), jamais
 *     un vivant ni une fiche confidentielle ; filtres combinés (ET, « sauf », sexe, période) ; out=items pour les cartes, et les
 *     cartes de diagram_geo (zones, ronds) ; une base de 5 000 personnes répond en moins d'une seconde (3 séries comprises) ;
 *     les cartes (grille, pics, deux chiffres, 3D) dessinent une mesure de la base, avec sa moyenne ; un réglage gardé sert ailleurs ;
 *  3. navigateur (Playwright, sinon sauté) à 1440 px, 390 px et en sombre : le menu « Ce qui est compté » de la carte en grille
 *     (≥ 40 choix, rangés par groupe), « Depuis l'app » de la carte avec le bloc commun ; barres, camembert, pyramide, courbe à
 *     3 séries et des cartes dessinées avec le catalogue ; pas de défilement de côté ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.SHOTS || '';
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const J = x => JSON.parse(JSON.stringify(x));
const byLabel = r => Object.fromEntries((r.rows || []).map(x => [x.label, x.value]));

/* ═════ 1. Bac à sable ═════ */
const readFile = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
let API = async () => ({});
const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, Intl, Math, JSON,
    fetch: async url => { const b = readFile(url); return {ok: true, status: 200, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
const STORE = new Map(); sb.localStorage = {getItem: k => (STORE.has(k) ? STORE.get(k) : null), setItem: (k, v) => STORE.set(k, String(v)), removeItem: k => STORE.delete(k)};
const TOASTS = [];
sb.window.LCNDA_APP = {api: (a, q) => API(a, q), toast: (m, kind, o) => TOASTS.push({m, kind, o}), state: {bootstrap: {startPersonId: 1}}};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-options.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js', 'heritage-diagram-cartes-plus2.js', 'heritage-diagram-cartes-plus3.js', 'heritage-diagram-cartes-plus7.js', 'heritage-diagram-cartes-plus8.js']) vm.runInContext(src('assets/js/' + f), sb, {filename: f});
const ext = sb.window.LCNDA_EXT, R = ext.diagramRender, D = ext.diagramAppOpts;
D.wireMaps();
const draw = async (kind, spec, W = 900) => { const s = await R.KINDS[kind].resolve({kind, ...J(spec)}); const svg = R.svg(s, W); assert.doesNotMatch(svg, /Chargement/, kind + ' : fond chargé'); return svg; };

const sandbox = async () => {
    await t('le catalogue : au moins 40 mesures en 7 groupes, chacune avec son unité, son lieu et ce qu’il faut', () => {
        assert.ok(D.MESURES.length >= 50, 'mesures : ' + D.MESURES.length);
        assert.deepEqual(J(D.MG.map(g => g[0])), ['persons', 'events', 'moves', 'families', 'ages', 'research', 'trades']);
        for (const m of D.MESURES) { assert.ok(['count', 'sum', 'avg', 'median', 'share'].includes(m[3]), m[0]); assert.ok(['', 'person', 'gen', 'surname', 'firstname', 'trade', 'sector'].includes(m[4]), m[0]); assert.ok(['b', 'd', 'm', 'e', 'l'].includes(m[6]), m[0]); }
        for (const k of ['ev_marc', 'ev_div', 'ev_milt', 'ev_will', 'mv_arr', 'mv_net', 'fam_kids', 'fam_mixed', 'age_death_med', 'age_gap', 'signed', 'r_registers', 'r_proof', 'tr_sector', 'p_desc', 'p_gen']) assert.ok(D.isMeasure(k), k);
        // le serveur connaît exactement les mêmes clés
        const php = src('lib/diagram_appcount.php'), keys = [...php.matchAll(/'([a-z_0-9]+)' => \['(?:events|persons|moves|families|ages|research|trades)'/g)].map(m => m[1]);
        assert.deepEqual(J([...keys].sort()), J(D.MESURES.map(m => m[0]).filter(k => D.isMeasure(k)).sort()));
    });
    await t('la carte en grille : « Ce qui est compté » liste au moins 40 mesures rangées par groupe, ses 5 choix d’avant en tête', () => {
        const o = R.KINDS.tilegrid.options.find(x => x.k === 'what'), G = o.groups({o: {}});
        assert.equal(G[0][0], 'Conseillé pour ce dessin'); assert.deepEqual(J(G[0][1].map(x => x[0])), ['births', 'deaths', 'marriages', 'all', 'departures'], 'le choix d’avant d’abord (births)');
        const n = G.slice(1).reduce((a, g) => a + g[1].length, 0); assert.ok(n >= 40, 'mesures : ' + n);
        assert.ok(G.length >= 7, 'des groupes : ' + G.map(g => g[0]).join(', '));
        assert.ok(o.choices.length >= 45); assert.equal(o.choices[0][0], 'births');
        // une carte qui ne sait pas dessiner une moyenne (avant / après) ne la propose pas
        const ba = R.KINDS.beforeafter.options.find(x => x.k === 'what').groups({o: {}}).flatMap(g => g[1].map(x => x[0]));
        assert.ok(!ba.includes('age_death') && !ba.includes('mv_net') && ba.includes('p_cent'), 'pas de moyenne pour avant / après');
        assert.ok(R.KINDS.tilegrid.options.find(x => x.k === 'what').groups({o: {}}).flatMap(g => g[1].map(x => x[0])).includes('age_death'), 'une moyenne pour la grille');
        for (const k of ['beforeafter', 'smallmaps', 'spikemap', 'ratemap', 'tilegrid', 'contourmap', 'hotspotmap', 'dotdensity', 'voronoimap', 'minichartmap', 'map3d']) assert.ok(R.KINDS[k]?._mesures, k + ' branchée');
        const bi = R.KINDS.bivarmap.options; assert.ok(bi.find(x => x.k === 'a').groups && bi.find(x => x.k === 'b').groups, 'les deux axes');
        // les filtres communs n'apparaissent qu'avec une mesure de la base
        const pop = R.KINDS.tilegrid.options.find(x => x.k === 'mPop'); assert.equal(pop.when({o: {what: 'births'}}), false); assert.equal(pop.when({o: {what: 'p_cent'}}), true);
        assert.equal(R.KINDS.tilegrid.options.find(x => x.k === 'mVal').when({o: {what: 'p_surname'}}), true);
    });
    await t('les anciennes valeurs restent celles de la carte (births, departures, all) : rien n’est lu dans la base', async () => {
        let asked = 0; API = async () => { asked++; return {}; };
        const s0 = R.KINDS.tilegrid.sample();
        for (const what of ['births', 'deaths', 'all', 'departures', undefined]) { const svg = await draw('tilegrid', {...s0, o: {...s0.o, ...(what ? {what} : {})}}); assert.match(svg, /data-cq3-tile="19" data-n="[1-9]/, String(what)); }
        assert.equal(asked, 0);
        assert.equal(D.norm({what: 'births'}).what, 'births'); assert.equal(D.norm({what: 'nimporte'}).what, 'persons'); assert.equal(D.norm({what: 'p_cent'}).what, 'p_cent'); assert.equal(D.norm({what: 'type:12'}).what, 'type:12');
        assert.equal(D.norm({what: 'age_death', unit: 'pct'}).unit, 'avg', 'une moyenne reste une moyenne'); assert.equal(D.norm({what: 'deaths', unit: 'avg'}).value, 'age_death', 'l’ancien réglage');
    });
    await t('plusieurs données combinées : 3 séries par décennie, A ÷ B, A − B, × 1 000, %, moyenne mobile, cumul ; ÷ 0 → « pas de chiffre »', () => {
        const r = (rows) => ({rows: rows.map(([label, value]) => ({label, value}))});
        const births = r([['1800–1809', 10], ['1810–1819', 4], ['1820–1829', 6]]), deaths = r([['1800–1809', 5], ['1810–1819', 8], ['1830–1839', 3]]), marr = r([['1810–1819', 2]]);
        const c3 = D.combine([births, deaths, marr], [{what: 'deaths'}, {what: 'marriages'}], ['Naissances', 'Décès', 'Mariages']);
        assert.deepEqual(J(c3.rows.map(x => x.label)), ['1800–1809', '1810–1819', '1820–1829', '1830–1839'], 'les décennies dans l’ordre du temps');
        assert.deepEqual(J(c3.rows.map(x => x.values)), [[10, 5, 0], [4, 8, 2], [6, 0, 0], [0, 3, 0]]);
        assert.deepEqual(J(c3.series), ['Naissances', 'Décès', 'Mariages']);
        const more = [{what: 'deaths'}, {op: 'div', a: 1, b: 0}, {op: 'sub', a: 0, b: 1}, {op: 'per1000', a: 1, b: 0}, {op: 'pct', a: 1, b: 0}, {op: 'movavg', a: 0}, {op: 'cumul', a: 0}];
        const c = D.combine([births, deaths], more, ['Naissances', 'Décès']), col = i => c.rows.map(x => x.values[i]);
        assert.deepEqual(J(col(2)), [0.5, 2, 0, null], 'Décès ÷ Naissances (÷ 0 : null)');
        assert.deepEqual(J(col(3)), [5, -4, 6, -3], 'Naissances − Décès');
        assert.deepEqual(J(col(4)), [500, 2000, 0, null], '× 1 000');
        assert.deepEqual(J(col(5)), [50, 200, 0, null], '%');
        assert.deepEqual(J(col(6)), [7, 6.67, 3.33, 3], 'moyenne mobile (3 valeurs)');
        assert.deepEqual(J(col(7)), [10, 14, 20, 20], 'cumul');
        assert.deepEqual(J(c.series.slice(2)), ['Décès ÷ Naissances', 'Naissances − Décès', 'Décès ÷ Naissances × 1 000', 'Part de Décès dans Naissances (%)', 'Moyenne mobile de Naissances', 'Cumul de Naissances'], 'la formule dans la légende');
        assert.equal(c.rows[3].nd[2], true);
        // dans un diagramme à plusieurs séries : la case vide et « pas de chiffre » ; à une série (camembert) : la dernière donnée
        const s = D.toSpec({kind: 'columns', rows: [], series: []}, {...c, what: 'births', unit: 'count'}, 'x');
        assert.equal(s.series.length, 8); assert.equal(s.rows[3].s2, ''); assert.equal(s.rows[3].note, 'pas de chiffre'); assert.equal(s.series[2].name, 'Décès ÷ Naissances');
        const pie = D.toSpec({kind: 'pie', ...R.KINDS.pie.sample()}, {...D.combine([births, deaths], [{what: 'deaths'}, {op: 'div', a: 1, b: 0}], ['Naissances', 'Décès']), what: 'births', unit: 'count'}, 'x');
        assert.equal(pie.series?.[0]?.name, 'Décès ÷ Naissances', 'le camembert dessine le calcul');
        assert.equal(D.calcName({op: 'div', a: 0, b: 1}, ['Enfants morts avant 5 ans', 'Naissances']), 'Enfants morts avant 5 ans ÷ Naissances');
        // le réglage garde ses données en plus (et les nettoie)
        const q = D.norm({what: 'births', more: [{what: 'deaths', color: '#ff0000'}, {op: 'div', a: 9, b: 0}, {op: 'zzz', a: 1, b: 1}, null]});
        assert.deepEqual(J(q.more), [{what: 'deaths', label: '', color: '#ff0000'}, {op: 'div', a: 1, b: 0, label: '', color: ''}, {op: 'div', a: 1, b: 1, label: '', color: ''}]);
    });
    await t('💾 mes données enregistrées : garder, reprendre, renommer, supprimer et ↶ Annuler (réglage genealogie-diagram-mesures)', () => {
        STORE.clear();
        const it = D.savedAdd('Décès d’enfants', {what: 'p_infant', from: '1800', to: '1850', rules: [{field: 'gender', value: 'male'}], more: [{what: 'births'}, {op: 'div', a: 0, b: 1}]});
        assert.equal(D.savedList().length, 1); assert.equal(JSON.parse(STORE.get('genealogie-diagram-mesures')).list[0].q.what, 'p_infant');
        const p = D.savedParams('saved:' + it.id); assert.equal(p.what, 'p_infant'); assert.equal(p.dg_from, 1800); assert.match(p.rules, /gender/);
        assert.equal(D.mLabel('saved:' + it.id), 'Décès d’enfants');
        // dans le menu d'une carte (unité compatible)
        assert.ok(R.KINDS.tilegrid.options.find(x => x.k === 'what').groups({o: {}}).some(g => g[1].some(x => x[0] === 'saved:' + it.id)));
        D.savedRename(it.id, 'Enfants morts jeunes'); assert.equal(D.savedGet(it.id).name, 'Enfants morts jeunes');
        TOASTS.length = 0; D.savedDelete(it.id); assert.equal(D.savedList().length, 0);
        const undo = TOASTS.find(x => x.o?.kind === 'undo'); assert.ok(undo, '↶ Annuler'); assert.match(undo.o.action.label, /↶/); undo.o.action.run(); assert.equal(D.savedList().length, 1);
        for (const f of ['api.php', 'assets/js/app.js']) assert.match(src(f), /'genealogie-diagram-mesures'/, f + ' : SITE_DEFAULT_KEYS');
    });
    await t('par zone : nombre (somme des poids), moyenne, médiane, part en %', () => {
        const pts = [{r: {v: 60}}, {r: {v: 70}}, {r: {v: 1}}, {r: {w: -1}}, {r: {w: 1}}];
        assert.equal(D.aggBy(pts.slice(0, 2), () => 'z', 'avg').get('z'), 65); assert.equal(D.aggBy(pts.slice(0, 3), () => 'z', 'median').get('z'), 60);
        assert.equal(D.aggBy([{r: {v: 1}}, {r: {v: 0}}, {r: {v: 1}}, {r: {v: 1}}], () => 'z', 'share').get('z'), 75); assert.equal(D.aggBy(pts.slice(3), () => 'z', 'count').get('z'), 0);
    });
    await t('textes traduits (assets/i18n/src/diagramme-mesures.tsv : 8 langues)', () => {
        const tsv = src('assets/i18n/src/diagramme-mesures.tsv').split('\n'); assert.match(tsv[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl/);
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        for (const l of ['en', 'de', 'pl']) { const d = JSON.parse(src(`assets/i18n/${l}.json`)); for (const m of D.MESURES) assert.ok(d[m[1]] != null, `${l} : ${m[1]}`); for (const [, x] of D.OPS) assert.ok(d[x] != null, `${l} : ${x}`); }
    });
};

/* ═════ 2. Serveur ═════ */
const SEED = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code) VALUES (1,'Tulle','Corrèze','France',45.2694,1.768,'19'),(2,'Naves','Corrèze','France',45.3118,1.7521,'19'),(3,'Brive','Corrèze','France',45.159,1.533,'19'),(4,'Paris','Paris','France',48.857,2.352,'75'),(5,'Lyon','Rhône','France',45.764,4.836,'69')");
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,'Jean','MAZAUD','male','deceased',1,0],[2,'Marie','DURAND','female','deceased',0,0],[3,'Pierre','MAZAUD','male','deceased',0,0],[4,'Louis','MAZAUD','male','deceased',0,0],
  [5,'Jacques','MAZAUD','male','deceased',0,0],[6,'Anne','VIALLE','female','deceased',0,0],[7,'Paul','VIVANT','male','living',0,0],[8,'Rose','SECRET','female','deceased',0,1]] as $r) { $ins->execute($r); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(1,1,2),(2,5,6)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(1,3),(1,4),(2,1)");
$pdo->exec("INSERT INTO event_types(scope,slug,label,gedcom_tag,is_custom) VALUES('person','pelerinage','Pèlerinage','EVEN',1)");
$pel = (int) $pdo->query("SELECT id FROM event_types WHERE slug='pelerinage'")->fetchColumn();
$marc = $t('MARC') ?: (function () use ($pdo) { $pdo->exec("INSERT INTO event_types(scope,slug,label,gedcom_tag) VALUES('family','contrat-x','Contrat de mariage','MARC')"); return (int) $pdo->lastInsertId(); })();
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)');
$E = [['person',1,null,'BIRT',1850,2,''],['person',1,null,'DEAT',1920,1,''],['person',2,null,'BIRT',1855,1,''],['person',2,null,'DEAT',1958,1,''],
 ['person',3,null,'BIRT',1876,1,''],['person',3,null,'DEAT',1879,1,''],['person',4,null,'BIRT',1878,1,''],['person',4,null,'DEAT',1940,4,''],
 ['person',5,null,'BIRT',1820,3,''],['person',5,null,'DEAT',1880,2,''],['person',6,null,'BIRT',1825,5,''],['person',6,null,'DEAT',1890,2,''],
 ['person',7,null,'BIRT',1990,1,''],['person',8,null,'BIRT',1850,1,''],['person',8,null,'DEAT',1900,1,''],
 ['family',null,1,'MARR',1875,1,''],['family',null,2,'MARR',1845,2,''],['person',1,null,'OCCU',1870,2,'laboureur'],['person',7,null,'OCCU',2015,1,'informaticien']];
foreach ($E as [$sc,$pp,$ff,$tag,$y,$pl,$ti]) { $ev->execute([$sc,$pp,$ff,$t($tag),(string)$y,$y,(string)$y,$pl,$ti]); }
foreach ([[1,1900],[4,1910],[7,2010],[8,1890]] as [$pp,$y]) { $ev->execute(['person',$pp,null,$pel,(string)$y,$y,(string)$y,5,'']); }
$ev->execute(['family',null,1,$marc,'1875',1875,'1875',1,'']);
echo 'ok';`;
/** une base de 5 000 personnes (couples, enfants, naissances, décès, mariages, résidences, métiers) */
const SEED_BIG = String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$B = $t('BIRT'); $D = $t('DEAT'); $M = $t('MARR'); $RS = $t('RESI'); $O = $t('OCCU');
$pdo->beginTransaction();
for ($i = 1; $i <= 60; $i++) { $pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude,admin2_code) VALUES ($i,'Lieu $i','Corrèze','France'," . (44.5 + ($i % 10) * .1) . ',' . (1.2 + intdiv($i, 10) * .1) . ",'19')"); }
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,?,?)');
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id,title) VALUES(?,?,?,?,?,?,?,?,?)');
$names = ['MAZAUD','DURAND','LACOMBE','VIALLE','BESSE','CHAUMEIL','FAURIE','LAPLEAU'];
for ($i = 1; $i <= 5000; $i++) {
    $y = 1600 + intdiv($i * 37, 100) % 320; $live = $y > 1950 ? 'living' : 'deceased';
    $ins->execute([$i, ['Jean','Marie','Pierre','Anne'][$i % 4], $names[$i % 8], $i % 2 ? 'male' : 'female', $live, $i === 1 ? 1 : 0]);
    $ev->execute(['person', $i, null, $B, (string) $y, $y, (string) $y, 1 + $i % 60, '']);
    if ($live === 'deceased') { $ev->execute(['person', $i, null, $D, (string) ($y + 20 + $i % 70), $y + 20 + $i % 70, (string) ($y + 20 + $i % 70), 1 + ($i * 7) % 60, '']); }
    if ($i % 3 === 0) { $ev->execute(['person', $i, null, $RS, (string) ($y + 30), $y + 30, (string) ($y + 30), 1 + ($i * 3) % 60, '']); }
    if ($i % 4 === 0) { $ev->execute(['person', $i, null, $O, (string) ($y + 25), $y + 25, (string) ($y + 25), 1 + $i % 60, ['laboureur','tisserand','meunier','cultivateur'][$i % 4 === 0 ? ($i / 4) % 4 : 0]]); }
}
$fam = $pdo->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)'); $kid = $pdo->prepare('INSERT INTO family_children(family_id,child_id) VALUES(?,?)');
for ($f = 1; $f <= 2000; $f++) { $a = 2 * $f + 1; $b = 2 * $f; if ($a > 5000) { break; } $fam->execute([$f, $a, $b]); $ev->execute(['family', null, $f, $M, '1800', 1800 + $f % 100, (string) (1800 + $f % 100), 1 + $f % 60, '']);
    foreach ([4 * $f + 100, 4 * $f + 101] as $c) { if ($c <= 5000) { $kid->execute([$f, $c]); } } }
$pdo->commit();
echo 'ok';`;

const serverPart = async () => {
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('— PHP absent : serveur et navigateur sautés'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-mesures-')), envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
    const start = async (name, seed) => {
        const dir = path.join(tmp, name); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', seed], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
        if (r.status !== 0 || !String(r.stdout).includes('ok')) throw new Error(r.stderr || r.stdout);
        const port = await freePort(), base = `http://127.0.0.1:${port}/`;
        const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        let cookie = ''; await fetch(base).then(x => { cookie = (x.headers.get('set-cookie') || '').split(';')[0]; return x.text(); });
        const api = async (action, q = {}) => (await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}})).json();
        return {base, proc, api, cookie};
    };
    const S = await start('petite', SEED), B = await start('grande', SEED_BIG);
    const cnt = q => S.api('diagram_app_count', {by: 'commune', limit: 0, ...q});
    try {
        API = (a, q) => S.api(a, q); // le bac à sable lit la vraie base
        await t('serveur : chaque mesure, lieu par lieu (mouvements, âges, ancêtres, côté père / mère), jamais un vivant ni une fiche confidentielle', async () => {
            const E = {p_death: {Tulle: 3, Naves: 2, Paris: 1}, mv_dep: {Naves: 1, Tulle: 1, Brive: 1, Lyon: 1}, mv_arr: {Tulle: 1, Paris: 1, Naves: 2}, mv_stay: {Tulle: 2},
                mv_net: {Naves: 1, Paris: 1, Tulle: 0, Brive: -1, Lyon: -1}, p_infant: {Tulle: 1}, p_cent: {Tulle: 1}, age_death: {Tulle: 58.7, Paris: 62, Naves: 62.5}, age_death_med: {Tulle: 70, Paris: 62, Naves: 62.5},
                p_anc: {Naves: 1, Brive: 1, Lyon: 1}, p_pat: {Brive: 1}, p_mat: {Lyon: 1}, fam_kids: {Tulle: 2, Naves: 1}, ev_marc: {Tulle: 1}, ev_occu: {Naves: 1}, p_men: {Naves: 1, Tulle: 2, Brive: 1},
                p_women: {Tulle: 1, Lyon: 1}, age_gap: {Tulle: 5, Naves: 5}, fam_mixed: {Tulle: 1, Naves: 1}, age_marr1: {Tulle: 22.5, Naves: 22.5}, kids_woman: {Tulle: 2, Lyon: 1}, r_nosource: {Tulle: 3, Naves: 1, Brive: 1, Lyon: 1}};
            for (const [what, exp] of Object.entries(E)) { const r = await cnt({what}); assert.deepEqual(byLabel(r), exp, what); assert.doesNotMatch(JSON.stringify(r), /"ids":"[^"]*\b[78]\b/, what + ' : ni Paul (vivant) ni Rose (confidentielle)'); }
            assert.equal((await cnt({what: 'age_death'})).unit_label, 'ans'); assert.equal((await cnt({what: 'fam_kids'})).unit, 'avg');
            assert.deepEqual(byLabel(await cnt({what: 'p_gen', mval: '2'})), {Brive: 1, Lyon: 1}, 'génération 2 : les parents');
            assert.deepEqual(byLabel(await cnt({what: 'p_surname', mval: 'mazaud'})), {Tulle: 2, Brive: 1, Naves: 1});
            assert.deepEqual(byLabel(await cnt({what: 'p_desc', dg_root: 5})), {Brive: 1, Naves: 1, Tulle: 2}, 'les descendants de Jacques (lui compris)');
            assert.deepEqual(byLabel(await cnt({what: 'tr_one', mval: 'labour'})), {Naves: 1}); assert.deepEqual(byLabel(await cnt({what: 'tr_sector', mval: 'agri'})), {Naves: 1});
            assert.match((await cnt({what: 'p_surname'})).error, /Écris la valeur/);
            assert.deepEqual(byLabel(await cnt({what: 'p_death', by: 'decade'})), {'1870–1879': 1, '1880–1889': 1, '1890–1899': 1, '1920–1929': 1, '1940–1949': 1, '1950–1959': 1}, 'par décennie');
            assert.deepEqual(byLabel(await cnt({what: 'p_death', by: 'sex'})), {Hommes: 4, Femmes: 2}, 'par sexe');
        });
        await t('serveur : une sorte d’événement ajoutée à la base apparaît toute seule (meta=1) et se compte', async () => {
            const m = await S.api('diagram_app_count', {meta: 1}); const pel = m.types.find(x => x.label === 'Pèlerinage'); assert.ok(pel, 'Pèlerinage');
            assert.ok(!m.types.some(x => /Contrat|Naissance|Profession/.test(x.label)), 'pas les sortes déjà dans le catalogue');
            assert.deepEqual(byLabel(await cnt({what: pel.k})), {Lyon: 2}, 'sans Paul (vivant) ni Rose (confidentielle)');
            assert.ok(m.surnames.includes('MAZAUD') && !m.surnames.includes('VIVANT') && !m.surnames.includes('SECRET'), 'noms : sans vivant ni confidentiel');
            assert.ok(m.trades.includes('Laboureur') && !m.trades.some(x => /informaticien/i.test(x))); assert.ok(m.sectors.length >= 8);
        });
        await t('serveur : filtres combinés (ET, « sauf », sexe, période) — chacun resserre le compte', async () => {
            const all = byLabel(await cnt({what: 'p_death'}));
            const notMen = byLabel(await cnt({what: 'p_death', rules: JSON.stringify([{field: 'gender', value: 'male', not: true}])}));
            assert.deepEqual(notMen, {Tulle: 1, Naves: 1}, 'sauf les hommes');
            const women = byLabel(await cnt({what: 'p_death', msex: 'female'})); assert.deepEqual(women, notMen, 'le sexe (cartes) donne le même compte');
            const both = byLabel(await cnt({what: 'p_death', dg_pop: 'anc', dg_root: 1, rules: JSON.stringify([{field: 'gender', value: 'male'}]), dg_from: 1870, dg_to: 1930}));
            assert.deepEqual(both, {Naves: 1, Tulle: 1}, 'mes ancêtres × hommes × 1870–1930 : Jacques (1880) et Jean (1920)');
            assert.ok(Object.values(both).reduce((a, b) => a + b, 0) < Object.values(all).reduce((a, b) => a + b, 0));
            assert.deepEqual(byLabel(await cnt({what: 'ev_marc', cert: 'proved'})), {}, 'certitude « prouvé » : le contrat sans source sort');
        });
        await t('serveur : out=items pour les cartes, et les zones de diagram_geo (somme, moyenne)', async () => {
            const r = await S.api('diagram_app_count', {what: 'age_death', out: 'items'});
            assert.equal(r.items.length, 6); assert.ok(r.items.every(x => x.length === 5)); assert.ok(r.places[1] && r.places[1][0] === 'Tulle'); assert.doesNotMatch(JSON.stringify(r), /VIVANT|SECRET/);
            // 🗓 out=dates (calendrier, rose des mois, spirale, crises : « ＋ Ajouter une donnée ») : chaque chose comptée par sa date, sans lieu
            const dd = await S.api('diagram_app_count', {what: 'p_death', out: 'dates'}); assert.equal(dd.dates.reduce((a, x) => a + x[1], 0), 6, 'sans Paul (vivant) ni Rose (confidentielle)');
            assert.ok(dd.dates.every(x => /^\d{4}-\d{2}-\d{2}$/.test(x[0])), JSON.stringify(dd.dates)); assert.deepEqual(dd.dates.map(x => x[0]), [...dd.dates.map(x => x[0])].sort());
            const db = await S.api('diagram_app_count', {what: 'births', out: 'dates', dg_from: 1850, dg_to: 1880}); assert.ok(db.dates.length > 0 && db.dates.every(x => +x[0].slice(0, 4) >= 1850 && +x[0].slice(0, 4) <= 1880), 'la période du bloc commun');
            const g = await S.api('diagram_geo', {what: 'age_death_med'}); assert.equal(g.avg, true); assert.equal(g.unit, 'ans'); assert.equal(g.places.find(x => x.name === 'Tulle').n, 70); assert.equal(g.places.find(x => x.name === 'Tulle').w, 3, 'sans Rose (confidentielle)');
            const k = await S.api('diagram_geo', {what: 'fam_kids'}); assert.equal(k.unit, 'enfants'); assert.equal(k.places.find(x => x.name === 'Tulle').n, 2);
            const n = await S.api('diagram_geo', {what: 'mv_net'}); assert.equal(n.places.find(x => x.name === 'Brive').n, -1);
            const a = await S.api('diagram_geo', {what: 'p_death', ancestors: 1}); assert.deepEqual(Object.fromEntries(a.places.map(x => [x.name, x.n])), {Tulle: 1, Naves: 2});
            const old = await S.api('diagram_geo', {what: 'births'}); assert.ok(!old.mesure, 'les anciens choix : inchangés');
        });
        await t('cartes avec une mesure de la base (vm, vraie base) : grille (moyenne, solde), pics, deux chiffres, 3D, un réglage gardé ailleurs', async () => {
            const s0 = R.KINDS.tilegrid.sample();
            const svg = await draw('tilegrid', {...s0, rows: [], o: {...s0.o, what: 'age_death'}});
            assert.match(svg, /data-cq3-tile="19" data-n="60\.2"/, (svg.match(/data-cq3-tile="19" data-n="[^"]*"/) || ['?'])[0]); assert.match(svg, /data-cq3-tile="19" data-n="60\.2"/, 'Corrèze : (70 + 103 + 3 + 60 + 65) ÷ 5 = 60,2'); assert.match(svg, /data-cq3-tile="75" data-n="62"/);
            const net = await draw('tilegrid', {...s0, rows: [], o: {...s0.o, what: 'mv_net'}}); assert.match(net, /data-cq3-tile="69" data-n="-1"/); assert.match(net, /moins de 0/);
            const sp = await draw('spikemap', {...R.KINDS.spikemap.sample(), rows: [], o: {...R.KINDS.spikemap.sample().o, what: 'p_death'}}); assert.equal([...sp.matchAll(/class="cq3-spike" data-n="(\d+)"/g)].map(m => Number(m[1])).sort().join(','), '1,2,3');
            const bi = await draw('bivarmap', {...R.KINDS.bivarmap.sample(), rows: [], o: {...R.KINDS.bivarmap.sample().o, a: 'p_death', b: 'age_death'}}); assert.match(bi, /Corrèze : [^<]*5 [^<]*60[.,]2/, (bi.match(/<title>Corrèze[^<]*/) || ['?'])[0]);
            const m3 = await draw('map3d', {...R.KINDS.map3d.sample(), o: {...R.KINDS.map3d.sample().o, mesure: 'p_death', level: 'dep'}}); assert.doesNotMatch(m3, /Dessin impossible/); assert.match(m3, /Corrèze/);
            const old = await draw('tilegrid', {...s0, o: {...s0.o, what: 'births'}}); assert.match(old, /data-cq3-tile="19" data-n="[1-9]/, 'les lignes d’exemple, comme avant');
            STORE.clear(); const it = D.savedAdd('Mes ancêtres morts', {what: 'p_death', pop: 'anc', root: 1});
            const sv = await draw('tilegrid', {...s0, rows: [], o: {...s0.o, what: 'saved:' + it.id}}); assert.match(sv, /data-cq3-tile="19" data-n="3"/, 'Jean, Jacques, Anne');
            const g = await S.api('diagram_geo', D.savedParams('saved:' + it.id)); assert.equal(g.places.reduce((a, x) => a + x.n, 0), 3, 'le même réglage dans une carte en zones');
        });
        await t('une base de 5 000 personnes : chaque mesure en moins d’une seconde, 3 séries par décennie aussi', async () => {
            const slow = [];
            for (const what of D.MESURES.map(m => m[0]).filter(k => D.isMeasure(k))) {
                const q = {what, by: 'commune', limit: 0, ...(['p_surname'].includes(what) ? {mval: 'mazaud'} : what === 'p_first' ? {mval: 'Jean'} : what === 'tr_one' ? {mval: 'meunier'} : what === 'p_gen' ? {mval: '3'} : {})};
                const t0 = performance.now(), r = await B.api('diagram_app_count', q), ms = performance.now() - t0; assert.ok(!r.error, what + ' : ' + r.error); if (ms > 1000) slow.push(`${what} ${Math.round(ms)} ms`);
            }
            assert.deepEqual(slow, []);
            API = (a, q) => B.api(a, q);
            const t0 = performance.now(), res = await D.count({what: 'births', by: 'decade', limit: 0, more: [{what: 'deaths'}, {what: 'marriages'}]}), ms = performance.now() - t0;
            assert.ok(ms < 1000, `3 séries : ${Math.round(ms)} ms`); assert.equal(res.series.length, 3); assert.ok(res.rows.length > 20);
            const tg = performance.now(); const it = await D.items('p_death', {from: '1500'}); assert.ok(it.items.length > 2000, 'décès placés : ' + it.items.length); assert.ok(performance.now() - tg < 1000, 'items');
            const t2 = performance.now(); await D.items('p_death', {from: '1500'}); assert.ok(performance.now() - t2 < 20, 'gardé en mémoire pendant la séance');
            API = (a, q) => S.api(a, q);
        });
        if (!process.env.MESURES_NOBROWSER) await browserPart(S.base, S.cookie);
    } finally { S.proc.kill(); B.proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
};

/* ═════ 3. Navigateur ═════ */
async function browserPart(base) {
    let chromium = null; try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) { try { ({chromium} = require('playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const browser = await chromium.launch();
    const shot = async (p, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); } };
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
    try {
        for (const [label, opts] of [['1440 px', {viewport: {width: 1440, height: 900}}], ['390 px', {viewport: {width: 390, height: 844}}], ['sombre', {viewport: {width: 1280, height: 860}, colorScheme: 'dark'}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), tag = label.replace(/\W+/g, ''), errors = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push(m.text()); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramAppOpts?.MAP_CFG?.tilegrid && window.LCNDA_EXT?.openDiagramEditor, null, {timeout: 30000});
            if (label === 'sombre') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            await t(`navigateur : carte en grille — « Ce qui est compté » rangé par groupe (≥ 40), une moyenne dessinée, « Depuis l’app » avec le bloc commun (${label})`, async () => {
                await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'tilegrid'}));
                await p.waitForSelector('[data-dg-preview] svg .cq3-grid', {state: 'attached', timeout: 20000});
                // « Ce qui est compté » : un seul endroit, le menu du bloc commun dans « Partir des données » (Réglages n'en montre que le résumé)
                await p.click('[data-dg-tab="opts"]'); await p.waitForSelector('.h-dg-opts');
                assert.equal(await p.$('.h-dg-opts select[data-opt="what"]'), null, '« Ce qui est compté » n’est plus en double dans Réglages');
                await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]'); await p.waitForSelector('.cq-app [data-dgo="what"]');
                const info = await p.$eval('.cq-app [data-dgo="what"]', s => ({groups: s.querySelectorAll('optgroup').length, n: s.options.length, first: [...s.options].find(o => o.value)?.value, sel: s.value}));
                assert.ok(info.groups >= 7 && info.n >= 45, JSON.stringify(info)); assert.equal(info.first, 'births'); assert.equal(info.sel, 'births');
                await p.selectOption('.cq-app [data-dgo="what"]', 'age_death');
                assert.ok(await p.$('.cq-app [data-dgo="pop"], .cq-app [data-opt="mPop"]'), 'les filtres communs'); await p.click('[data-cq-go]');
                await p.waitForFunction(() => /data-cq3-tile="19" data-n="60\.2"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 15000});
                await noSide(); await shot(p, `grille-age-${tag}`);
                await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-cq-go]');
                assert.ok(await p.$('.cq-app [data-dgo-box] [data-dgo="what"]'), 'le bloc commun « Ce qu’on compte »');
                await p.selectOption('.cq-app [data-dgo="what"]', 'p_cent'); await p.click('[data-cq-go]');
                await p.waitForFunction(() => /data-cq3-tile="19" data-n="1"/.test(document.querySelector('[data-dg-preview]')?.innerHTML || ''), null, {timeout: 15000});
                assert.doesNotMatch(await p.$eval('[data-dg-preview]', e => e.innerHTML), /VIVANT|SECRET|Rose|Paul/); await noSide();
                // la carte à deux chiffres : le même panneau que la grille, mais la donnée va sur son premier chiffre (o.a)
                await closeAll(p); await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'bivarmap'}));
                await p.waitForSelector('[data-dg-preview] svg [data-cq3-biv]', {timeout: 20000});
                await p.click('[data-dg-tab="app"]'); await p.waitForSelector('.cq-app [data-dgo="what"]');
                await p.selectOption('.cq-app [data-dgo="what"]', 'p_death'); await p.click('[data-cq-go]');
                await p.waitForFunction(() => /Carte à deux chiffres : personnes, à leur lieu de décès/i.test(document.querySelector('[data-dg-preview] desc')?.textContent || ''), null, {timeout: 15000});
                await closeAll(p);
            });
            await t(`navigateur : barres, camembert, pyramide, courbe à 3 séries et des cartes dessinés avec le catalogue (${label})`, async () => {
                await closeAll(p);
                const out = await p.evaluate(async () => { const D = window.LCNDA_EXT.diagramAppOpts, R = window.LCNDA_EXT.diagramRender, res = {};
                    const mk = async (kind, q) => { const s = D.toSpec({kind, ...R.KINDS[kind].sample()}, await D.count(q), 'x'); return R.svg(await (R.KINDS[kind].resolve ? R.KINDS[kind].resolve(s) : s), 800); };
                    res.columns = await mk('columns', {what: 'p_death', by: 'commune', limit: 0});
                    res.pie = await mk('pie', {what: 'mv_dep', by: 'commune', limit: 0});
                    res.pyramid = await mk('pyramid', {what: 'p_death', by: 'age10', series: 'sex', limit: 0});
                    res.line = await mk('line', {what: 'births', by: 'decade', limit: 0, more: [{what: 'deaths'}, {what: 'marriages'}]});
                    const s0 = R.KINDS.spikemap.sample(); res.spike = R.svg(await R.KINDS.spikemap.resolve({kind: 'spikemap', ...s0, o: {...s0.o, what: 'age_death'}}), 800);
                    const c0 = R.KINDS.contourmap.sample(); res.contour = R.svg(await R.KINDS.contourmap.resolve({kind: 'contourmap', ...c0, o: {...c0.o, ev: 'p_death'}}), 800);
                    return res; });
                for (const [k, svg] of Object.entries(out)) { assert.match(svg, /^<svg/, k); assert.doesNotMatch(svg, /Dessin impossible|NaN|undefined/, k); assert.doesNotMatch(svg, /VIVANT|SECRET/, k); }
                assert.match(out.columns, /Tulle/); assert.match(out.line, /Mariages/); assert.match(out.spike, /cq3-spike/);
                await p.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'line'})); await p.waitForSelector('[data-dg-preview] svg');
                await p.click('[data-dg-tab="app"]'); await p.waitForSelector('[data-dgo-addmore]', {timeout: 15000});
                await p.click('[data-dgo-addmore]'); await p.click('[data-dgo-addcalc]');
                assert.equal(await p.$$eval('[data-dgo-morelist] [data-dgm-i]', x => x.length), 2); await noSide(); await shot(p, `courbe-donnees-${tag}`);
                await closeAll(p);
            });
            await t(`navigateur : aucune erreur JavaScript (${label})`, () => assert.deepEqual(errors, []));
            await ctx.close();
        }
    } finally { await browser.close(); }
}

(async () => {
    await sandbox();
    if (!process.env.MESURES_NOLIVE) try { await serverPart(); } catch (e) { failed++; console.error('✗ serveur / navigateur', e); }
    console.log(`\n${passed} réussis, ${failed} échoués`);
    process.exit(failed ? 1 : 0);
})();
