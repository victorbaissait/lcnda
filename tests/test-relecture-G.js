'use strict';
/**
 * Relecture de la carte à dessiner : questions, fichiers importés, calculs (sans navigateur, sans internet) :   node tests/test-relecture-G.js
 *  Une question garde ses bonnes lignes quand une seule valeur est infinie ou une seule forme abîmée ; un fichier abîmé rend une phrase
 *  claire, vite, jamais une page bloquée. Base et dossiers temporaires, noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), {spawnSync} = require('node:child_process');
const R = path.resolve(__dirname, '..'), J = f => path.join(R, 'assets/js', f);
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n    ')); } };
const FC = features => ({type: 'FeatureCollection', features}), ft = (type, coordinates, properties = {}) => ({type: 'Feature', geometry: {type, coordinates}, properties});
const sq = (x, y, d) => [[x, y], [x + d, y], [x + d, y + d], [x, y + d], [x, y]];
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rg-')); fs.mkdirSync(path.join(TMP, 'media'));
const env = {...process.env, GENEALOGY_DATA_DIR: TMP, GENEALOGY_MEDIA_DIR: path.join(TMP, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'};
const php = (code, input = '') => { const p = spawnSync('php', ['-r', code], {cwd: R, env, input, encoding: 'utf8', timeout: 60000, maxBuffer: 64e6}); return p.stdout || p.stderr || ''; };
const ask = (sql, layers) => { const o = php('require "lib/bootstrap.php"; require_once "lib/collections.php"; require_once "lib/carte_donnees.php"; try { echo "@@", json_encode(cd_api_post(json_decode(stream_get_contents(STDIN), true))); } catch (Throwable $e) { echo "@@", json_encode(["erreur" => $e->getMessage()]); }', JSON.stringify({op: 'sql', sql, layers})), i = o.lastIndexOf('@@'); if (i < 0) throw new Error(o.slice(0, 500)); return JSON.parse(o.slice(i + 2)); };
/** un bout de code à part, arrêté après `ms` : une page bloquée se voit */
const apart = (code, ms = 15000) => { const p = spawnSync(process.execPath, ['-e', code], {cwd: R, env, encoding: 'utf8', timeout: ms, killSignal: 'SIGKILL'}); return {stopped: p.error?.code === 'ETIMEDOUT' || p.signal === 'SIGKILL', out: p.stdout, err: p.stderr}; };
const LOAD = ['heritage-carte-libre-sig.js', 'heritage-carte-libre-qgis2.js', 'app-carte-formats-core.js'].map(f => `require(${JSON.stringify(J(f))});`).join('');
/** deux petits fichiers : un FlatGeobuf (colonne d'entiers de 64 bits) et une tuile vectorielle (entier négatif écrit sur 10 octets) */
const FGB64 = 'ZmdiA2ZnYgDwAAAAKAAAAAAAAAAaACAAEAAAAB4AAAAAAAAAAAAUAAgAHAAYAAAAAAAAACAAAAAAAAAAAgAAAAAAAAAQAAAAJAAAAKgAAAAQAAAAEQAAAFpvbmVzIGRlIFZBTE9NQlJFAAAAAwAAABQAAAA4AAAAVAAAAAgAEAAEAAgACAAAAAwAAAALAAAAAAAAAAQAAABuYW1lAAAAAAAAAAAIABAABAAIAAgAAAAMAAAABwAAAAAAAAACAAAAaGEAAAgAEAAEAAgACAAAAAwAAAACAAAAAAAAAAQAAAB2cmFpAAAAAAAAAAAIAAgAAAAEAAgAAADmEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAiAAAABAAAAAAAAAACAAQAAQACAAIAAAAJAAAAEwAAAAAAAAAEgAQAAAABAAAAAAAAAAAAAgAAAAAAAAAGAAAABAAAAABAAAAAAAAAAAAAAACAAAAAAAAAAAAAEAAAAAAAIBGQAAAAAAbAAAAAAAIAAAAVkFMT01CUkUBAAEAAAAAACAAAgABAAAAAACIAAAAEAAAAAAAAAAIABAABAAIAAgAAAAkAAAATAAAAAAAAAASABAAAAAEAAAAAAAAAAAACAAAAAAAAAAYAAAAEAAAAAEAAAAAAAAAAAAAAAIAAAAAAAAAAAAAQAAAAAAAgEZAAAAAABoAAAAAAAcAAABMQUNPTUJFAQD0/////////wIAAQAAAAAAAA==', MVT64 = 'GjcKBWxpZXV4GgNhbHQaBGdyb3MiCyD7//////////8BIgIgDBINEgQAAAEBGAEiAwkyIiiAIHgC';
/** un GeoPackage écrit par SQLite lui-même : {table: [requêtes]} ; @P = un point ; → les propriétés lues par l'app et celles de SQLite */
const gpkg = async (table, sql, cols) => {
    const f = path.join(TMP, 'essai.gpkg'); fs.rmSync(f, {force: true});
    const o = php('$a = json_decode(stream_get_contents(STDIN), true); $d = new SQLite3($a["f"]); $d->enableExceptions(true); $d->exec("CREATE TABLE gpkg_spatial_ref_sys (srs_name TEXT, srs_id INTEGER PRIMARY KEY, organization TEXT, organization_coordsys_id INTEGER, definition TEXT); INSERT INTO gpkg_spatial_ref_sys VALUES(\'WGS 84\', 4326, \'EPSG\', 4326, \'\'); CREATE TABLE gpkg_contents (table_name TEXT PRIMARY KEY, data_type TEXT, identifier TEXT, srs_id INTEGER); CREATE TABLE gpkg_geometry_columns (table_name TEXT, column_name TEXT, geometry_type_name TEXT, srs_id INTEGER, z INTEGER, m INTEGER)"); $q = $d->prepare("INSERT INTO gpkg_contents VALUES(?, \'features\', ?, 4326)"); $q->bindValue(1, $a["t"]); $q->bindValue(2, $a["t"]); $q->execute(); $q = $d->prepare("INSERT INTO gpkg_geometry_columns VALUES(?, \'geom\', \'POINT\', 4326, 0, 0)"); $q->bindValue(1, $a["t"]); $q->execute(); $pt = "x\'" . bin2hex("GP\\x00\\x01" . pack("V", 4326) . "\\x01" . pack("V", 1) . pack("e2", 2.1, 45.1)) . "\'"; foreach ($a["q"] as $x) { $d->exec(str_replace("@P", $pt, $x)); } $r = $d->query("SELECT " . $a["c"] . " FROM " . chr(34) . $a["t"] . chr(34)); $o = []; while ($l = $r->fetchArray(SQLITE3_ASSOC)) { $o[] = $l; } $d->close(); echo "@@", json_encode($o);', JSON.stringify({f, t: table, q: sql, c: cols}));
    assert.ok(o.includes('@@'), o); return {sqlite: JSON.parse(o.slice(o.indexOf('@@') + 2)), app: (await require(J('app-carte-formats-core.js')).readAny('essai.gpkg', new Uint8Array(fs.readFileSync(f)))).layers.flatMap(l => l.fc.features.map(x => x.properties))};
};
const dxf = (...a) => [0, 'SECTION', 2, 'ENTITIES', ...a, 0, 'ENDSEC', 0, 'EOF'].join('\n') + '\n', enc = s => new TextEncoder().encode(s);

/** une carte à dessiner prise par l'export commun des diagrammes : ce qui part (image et fichier), et ce que son propriétaire voit */
const PAGE3 = `const R = process.env.LCNDA_JS, E = globalThis.LCNDA_EXT = {diagramRender: {KINDS: {}}}, noop = () => {}, el = () => ({style: {}, dataset: {}, classList: {add: noop, remove: noop, toggle: noop, contains: () => false}, addEventListener: noop, setAttribute: noop, appendChild: noop, querySelector: () => null, querySelectorAll: () => [], getContext: () => null});
globalThis.window = globalThis; globalThis.document = {...el(), body: el(), head: el(), documentElement: {...el(), lang: 'fr'}, createElement: el, readyState: 'complete'}; globalThis.localStorage = {getItem: () => null, setItem: noop}; globalThis.addEventListener = noop; globalThis.matchMedia = () => ({matches: false, addEventListener: noop}); console.error = noop;
let mute = false; globalThis.LCNDA_APP = {state: {}, esc: s => String(s ?? ''), toast: noop, api: async (a, p) => { if (mute) throw new Error('muet'); return a === 'cl_hidden' ? {hidden: String(p.ids).split(',').map(Number).filter(i => i > 1)} : {}; }};
require(R + 'heritage-carte-libre.js'); require(R + 'heritage-carte-libre-export.js'); const C = E.carteLibre; C.registerKind(); C.registerSource('essai', {label: 'Essai', internal: true, bbox: false, kind: 'points', load: async () => fc()});
const fc = () => ({type: 'FeatureCollection', features: ['Paul MAZAUD', 'Zoé DURAND', 'Louis VALOMBRE'].map((person, i) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [1.7 + i / 50, 45.2]}, properties: {person_id: i + 1, person, name: person, year: i === 1 ? 1990 : 1880}}))});
const view = {bbox: [1.6, 45.1, 1.9, 45.4], width: 800, height: 600}, L = {id: 'a', type: 'points', name: 'Lieux', visible: true, style: {mode: 'points', size: 5}}, who = o => ['MAZAUD', 'DURAND', 'VALOMBRE'].filter(n => JSON.stringify(o).includes(n)).join(' ');
const maps = {figee: {kind: 'cartelibre', view, layers: [{...L, source: 'essai'}], frozen: {at: '2026-12-22', data: {a: fc()}}}, dedans: {kind: 'cartelibre', view, layers: [{...L, data: fc()}]}, liee: {kind: 'cartelibre', view, layers: [{...L, source: 'essai'}]}};
(async () => { const K = E.diagramRender.KINDS.cartelibre, out = {}; for (const [k, m] of Object.entries(maps)) { const before = JSON.stringify(m), s = await K.resolve(m, {share: true}), me = await K.resolve(m, {}); out[k] = [who(s), s.kind, who(await K.sansVivants(m)), who(me), JSON.stringify(m) === before]; const n = x => (K.render(x, 800).svg.match(/<circle/g) || []).length; out[k].push(n(me) - n(s)); }
mute = true; out.muet = who(await K.resolve(maps.figee, {share: true})); process.stdout.write(JSON.stringify(out)); process.exit(0); })();`;

/** la même chose pour les fenêtres de calcul, les petits programmes et le modeleur */
const PAGE2 = `const R = process.env.LCNDA_JS; const E = globalThis.LCNDA_EXT = {}; for (const f of ['heritage-carte-libre-sig.js', 'heritage-carte-libre-qgis2.js', 'app-carte-expressions-core.js', 'heritage-carte-calculs-ui.js', 'heritage-carte-calculs-modele.js']) require(R + f);
const node = () => { const m = new Map(); return {value: '', innerHTML: '', textContent: '', disabled: false, isConnected: true, dataset: {}, style: {}, addEventListener(t, f) { (this.on = this.on || {})[t] = (this.on[t] || []).concat(f); }, querySelector: s => m.get(s) || m.set(s, node()).get(s), querySelectorAll: () => [], setAttribute() {}, removeAttribute() {}, scrollIntoView() {}, focus() {}, setSelectionRange() {}, closest: () => null, contains: () => false, classList: {add() {}, toggle() {}, remove() {}}, getBoundingClientRect: () => ({left: 0, top: 0, width: 100, height: 100}), dispatchEvent(e) { ((this.on || {})[e.type] || []).forEach(f => f({target: this})); }}; };
globalThis.document = {activeElement: null, documentElement: {lang: 'fr'}, querySelector: () => null, addEventListener() {}}; globalThis.innerWidth = 1200; globalThis.localStorage = {getItem: () => null, setItem() {}}; globalThis.addEventListener = () => {}; globalThis.CSS = {escape: s => s};
let onOk, el, out = []; const fc = {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1, 45]}, properties: {nom: 'VALOMBRE'}}]};
E.carteLibreOutils = {dlg: (t, b, o) => { onOk = o.onOk; el = node(); return {el}; }, msg() {}}; E.carteCalculsUi.addResult = (t, L, o) => { out.push(L.map(x => x.name)); };
let free = []; E.carteLibreSigUi = {fcOf: () => new Promise(ok => free.push(() => ok(fc)))};
const tool = {ro: false, spec: () => ({layers: [{id: 'a', name: 'Zones', type: 'source', data: fc}], calculs: []}), sel: () => 'a', set() {}, dataOf: () => fc}, wait = (n = 30) => new Promise(r => setTimeout(r, n)), go = async () => { for (let i = 0; i < 6; i++) { const l = free; free = []; l.forEach(f => f()); await wait(8); } }; const M = E.carteModele;
(async () => { const res = {}; for (const change of [false, true]) {
  const km = {name: 'km', type: 'number', value: '10'}; let done; E.carteCalculsUi.win(tool, {title: 'Essai', key: 'e', body: '', compute: v => new Promise(ok => { done = () => ok({sentence: 'à ' + v.km + ' km', layers: []}); })}); el.querySelectorAll = s => (s === '[name]' ? [km] : []); const w = onOk(el); if (change) { km.value = '25'; (el.on.input || []).forEach(f => f({target: km})); } done(); await w; res['calcul' + (change ? ' changé' : '')] = /à 10 km/.test(el.querySelector('[data-cc-out]').innerHTML);
  M.openScript(tool, 'x = couche("Zones")\\nsortie("avant", x)'); let ta = el.querySelector('[data-cp-text]'), p = onOk(el); await wait(5); if (change) { ta.value = 'x = couche("Zones")\\nsortie("après", x)'; ta.dispatchEvent({type: 'input'}); } await go(); await p; res['programme' + (change ? ' changé' : '')] = /avant/.test(el.querySelector('[data-cc-out]').innerHTML);
  M.openModel(tool); p = onOk(el); await wait(5); if (change) (el.on.change || []).forEach(f => f({target: {dataset: {cmBatch: ''}, closest: () => null}})); await go(); await p; res['modèle' + (change ? ' changé' : '')] = /cc-say/.test(el.querySelector('[data-cm-out]').innerHTML); }
  console.log(JSON.stringify(res)); process.exit(0); })().catch(e => { console.error(e); process.exit(1); });`;
/** une page factice pour les deux fenêtres (question, colonne calculée) : la réponse attend, le texte change entre-temps */
const PAGE = `const R = process.env.LCNDA_JS; const E = globalThis.LCNDA_EXT = {};
for (const f of ['heritage-carte-libre-sig.js', 'app-carte-expressions-core.js', 'heritage-carte-donnees-core.js']) require(R + f);
globalThis.window = globalThis; globalThis.document = {addEventListener() {}, activeElement: null}; E.carteLibre = {addHook() {}}; require(R + 'heritage-carte-donnees-ui.js');
const el = () => ({value: '', disabled: false, checked: false, innerHTML: '', textContent: '', dataset: {}, classList: {add() {}, remove() {}, toggle() {}}, setAttribute() {}, removeAttribute() {}, focus() {}, isConnected: true});
const fc = {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [1, 45]}, properties: {nom: 'VALOMBRE', hab: 12}}]}, L = {id: 'a', name: 'Zones', data: fc}, wait = () => new Promise(r => setTimeout(r, 20));
let let_go = []; const slow = v => new Promise(ok => let_go.push(() => ok(v))); let held = false; const get = async () => (held ? slow(fc) : fc);
const page = () => { const parts = new Map(), on = {}; return {on, isConnected: true, querySelector: s => parts.get(s) || parts.set(s, el()).get(s), querySelectorAll: () => [], addEventListener: (t, f) => { (on[t] = on[t] || []).push(f); }, contains: () => false}; };
let d; E.carteDonnees = {ro: () => false, data: {live: () => ({layers: [L]}), layers: () => [L], get, clean: async m => m, locked: () => false, draft: () => ({layers: [L]}), commit() {}}}; E.carteLibreSigUi = {dock: () => (d = page()), state: () => ({sel: {lid: '', ids: new Set()}}), closeDock() {}, layerOpts: () => ''};
globalThis.LCNDA_APP = {api: async () => slow({ok: true, columns: ['nom', 'geom'], rows: [['a', '{"type":"Point","coordinates":[1,45]}']], ms: 5})};
const tool = {el: {}, sel: () => null, dataOf: () => fc}, click = cd => d.on.click.forEach(f => f({target: {closest: () => ({dataset: {cd}})}})), type = (s, v) => { d.querySelector(s).value = v; d.on.input.forEach(f => f({target: {name: s.slice(6, -1), value: v, matches: () => false}})); }, free = async () => { const l = let_go; let_go = []; l.forEach(f => f()); await wait(); };
(async () => { const out = {}, go = () => !d.querySelector('[data-cd=go]').disabled;
  for (const change of [false, true]) { E.carteDonneesUi.openSql(tool); await wait(); type('[name=q]', 'SELECT nom, geom FROM Zones'); click('try'); await wait(); if (change) type('[name=q]', 'SELECT * FROM Zones LIMIT 1'); await free(); out['question' + (change ? ' changée' : '')] = go(); }
  for (const change of [false, true]) { held = false; E.carteDonneesUi.openCalc(tool, {lid: 'a'}); await wait(); type('[name=col]', 'double'); type('[name=src]', 'hab * 2'); held = true; click('prev'); await wait(); if (change) type('[name=src]', 'hab * 3'); await free(); await free(); out['colonne' + (change ? ' changée' : '')] = go(); }
  console.log(JSON.stringify(out)); })();`;

(async () => {
    console.log('🔎 Les questions posées aux calques');
    const Z = [{name: 'Zones', features: [ft('Polygon', [sq(1, 45, .1)], {nom: 'VALOMBRE', pop: 500}), ft('Polygon', [1, 2], {nom: 'DURAND', pop: 20}), ft('Polygon', [sq(2, 45, .1)], {nom: 'LACOMBE', pop: 80})]}];
    await t('une valeur infinie devient vide, le reste de la réponse arrive', () => {
        const r = ask('SELECT nom, pop * 1e308 * 10 AS x, pop FROM Zones ORDER BY fid', Z); assert.ok(r.ok, JSON.stringify(r)); assert.deepEqual(r.rows, [['VALOMBRE', null, 500], ['DURAND', null, 20], ['LACOMBE', null, 80]]);
    });
    await t('une forme abîmée ne perd pas les autres : surface, longueur, centre, distance', () => {
        const r = ask('SELECT nom, st_area(geom) AS a, st_length(geom) AS l, st_x(geom) AS x, st_distance(geom, st_makepoint(1, 45)) AS d FROM Zones ORDER BY fid', Z); assert.ok(r.ok, JSON.stringify(r)); assert.equal(r.rows.length, 3); assert.deepEqual(r.rows[1], ['DURAND', null, null, null, null]);
        for (const i of [0, 2]) assert.ok(r.rows[i].slice(1).every(v => typeof v === 'number'), JSON.stringify(r.rows[i]));
    });

    console.log('📂 Les fichiers importés');
    await t('DXF : un arc à l’angle démesuré ne bloque pas la page ; un arc normal ne change pas', () => {
        const at = (a, b) => dxf(0, 'ARC', 8, 'A', 10, 652000, 20, 6862000, 40, 100, 50, a, 51, b), run = s => apart(`${LOAD} const r = LCNDA_EXT.carteFormats.readDXF(${JSON.stringify(s)}, {name: 'a', epsg: 'EPSG:2154'}); console.log(JSON.stringify(r.layers[0].fc.features[0].geometry.coordinates));`);
        for (const [a, b] of [['1e300', 90], [90, '-1e300'], ['1e17', 0]]) { const r = run(at(a, b)); assert.equal(r.stopped, false, `${a} → ${b} : bloqué`); assert.ok(JSON.parse(r.out).length > 1, r.err); }
        for (const [a, b, d] of [[0, 90, 90], [350, 10, 20], [90, 0, 270], [720, 0, 360], [10, 10, 360]]) { const n = JSON.parse(run(at(a, b)).out).length - 1; assert.ok(n === d / 5 || n === d / 5 + 1, `${a} → ${b} : ${n} traits pour ${d} degrés`); }
    });
    await t('un fichier abîmé est refusé par une phrase claire, jamais par un message technique', async () => {
        globalThis.LCNDA_EXT = globalThis.LCNDA_EXT || {}; const F = require(J('app-carte-formats-core.js')), topo = o => enc(JSON.stringify({type: 'Topology', arcs: [[[1, 45], [2, 46]]], objects: {a: o}}));
        for (const o of [{type: 'Polygon'}, {type: 'MultiPolygon', arcs: [0]}, {type: 'Point'}, {type: 'MultiPoint', coordinates: 3}, {type: 'MultiLineString'}]) await assert.rejects(() => F.readAny('a.topojson', topo(o)), {message: 'Fichier abîmé ou incomplet.'}, JSON.stringify(o));
        assert.equal((await F.readAny('a.topojson', topo({type: 'LineString', arcs: [0]}))).layers[0].fc.features.length, 1);
    });

    await t('GeoPackage : un calque nommé « Lieux (copie) », une clé écrite en fin de table, des commentaires : tout est lu comme par SQLite', async () => {
        const a = await gpkg('Lieux (copie)', ['CREATE TABLE "Lieux (copie)" ("fid" INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL, "geom" POINT, "nom" TEXT)', 'INSERT INTO "Lieux (copie)"(geom, nom) VALUES(@P, \'VALOMBRE\')'], 'fid, nom'); assert.deepEqual(a.app, a.sqlite); assert.equal(a.app[0].nom, 'VALOMBRE');
        const b = await gpkg('fermes', ['CREATE TABLE "fermes" ( -- la table, des fermes\n "fid" INTEGER NOT NULL, /* le numéro, unique */ "geom" POINT, "nom, entier" TEXT DEFAULT \'a, b (c)\', [feux de paroisse] INTEGER CHECK ([feux de paroisse] > 0), PRIMARY KEY("fid" AUTOINCREMENT))', 'INSERT INTO fermes VALUES(7, @P, \'LACOMBE, le haut\', 4)'], 'fid, "nom, entier", "feux de paroisse"'); assert.deepEqual(b.app, b.sqlite); assert.equal(b.app[0].fid, 7);
    });
    await t('GeoPackage : une colonne ajoutée après coup garde sa valeur par défaut ; une colonne calculée ne décale pas les autres', async () => {
        const a = await gpkg('lieux', ['CREATE TABLE lieux (fid INTEGER PRIMARY KEY, geom POINT, nom TEXT)', 'INSERT INTO lieux(geom, nom) VALUES(@P, \'VALOMBRE\')', 'ALTER TABLE lieux ADD COLUMN canton TEXT DEFAULT \'l\'\'an (1)\'', 'ALTER TABLE lieux ADD COLUMN feux INTEGER DEFAULT 12', 'ALTER TABLE lieux ADD COLUMN code TEXT DEFAULT 12', 'ALTER TABLE lieux ADD COLUMN vide TEXT', 'INSERT INTO lieux(geom, nom, canton, feux) VALUES(@P, \'LACOMBE\', \'Murat\', 3)'], 'fid, nom, canton, feux, code, vide'); assert.deepEqual(a.app, a.sqlite); assert.equal(a.app[0].feux, 12);
        if (JSON.parse(php('echo json_encode(SQLite3::version()["versionNumber"]);')) < 3031000) return; // colonnes calculées : SQLite 3.31
        const b = await gpkg('g', ['CREATE TABLE g (fid INTEGER PRIMARY KEY, geom POINT, a INTEGER, b INTEGER GENERATED ALWAYS AS (a * 2) VIRTUAL, s INTEGER GENERATED ALWAYS AS (a * 3) STORED, nom TEXT)', 'INSERT INTO g(geom, a, nom) VALUES(@P, 5, \'VALOMBRE\')'], 'fid, a, s, nom'); assert.deepEqual([b.app[0].a, b.app[0].b, b.app[0].s, b.app[0].nom], [5, null, 15, 'VALOMBRE']);
    });
    await t('les grands numéros (64 bits) restent exacts, un nombre négatif d’une tuile reste négatif', async () => {
        const F = require(J('app-carte-formats-core.js')), B = x => new Uint8Array(Buffer.from(x, 'base64')), a = await F.readAny('a.fgb', B(FGB64)); assert.deepEqual(a.layers[0].fc.features.map(f => f.properties.ha), ['9007199254740993', -12]);
        assert.deepEqual(F.decodeMVT(B(MVT64), {z: 0, x: 0, y: 0}).layers[0].fc.features[0].properties, {alt: -5, gros: 12});
    });
    await t('un relief GeoTIFF dont le repère est au centre des cases : posé à la bonne place, comme une image', async () => {
        ['heritage-carte-libre-sig.js', 'heritage-carte-libre-qgis2.js', 'app-carte-raster-core.js'].forEach(f => require(J(f))); const E = globalThis.LCNDA_EXT, b = await E.carteRaster.writeGeoTIFF({width: 4, height: 3, bands: [Float32Array.from({length: 12}, (_, i) => 100 + i)], bbox: [2, 45, 2.4, 45.3], epsg: 4326, deflate: false}), d = new DataView(b.buffer, b.byteOffset); let n = 0;
        const at = async () => { const g = await E.carteLibreSig.parseGeoTIFF(b), i = E.carteRaster.readGeoTIFFInfo(b); return [g.x0, g.y1, i.m[2], i.m[5]].map(v => Math.round(v * 1e6) / 1e6); }; assert.deepEqual(await at(), [2, 45.3, 2, 45.3]);
        for (let i = 0; i + 8 <= b.length; i += 2) if (d.getUint16(i, true) === 1025 && d.getUint16(i + 2, true) === 0 && d.getUint16(i + 4, true) === 1) { d.setUint16(i + 6, 2, true); n++; } assert.equal(n, 1); assert.deepEqual(await at(), [1.95, 45.35, 1.95, 45.35]);
    });
    console.log('📝 Le formulaire d’une forme');
    globalThis.LCNDA_EXT = globalThis.LCNDA_EXT || {}; const K = require(J('heritage-carte-donnees-core.js')), row = p => ({type: 'Feature', geometry: null, properties: p});
    /** ce que la fenêtre rend quand on la garde sans rien changer */
    const typed = (form, r) => { const g = {...r}; form.fields.forEach(f => { const v = r[f.key]; g[f.key] = f.type === 'oui' ? v === true || v === 1 || v === 'oui' : v == null ? '' : String(v).replace(/\r\n?/g, '\n').replace(f.type === 'long' ? /$^/ : /\n/g, ''); }); return g; };
    await t('garder une ligne sans rien changer ne change rien : code « 01004 », téléphone, case vide, liste rangée, année ancienne', () => {
        for (const rows of [[{insee: '01004', nom: 'VALOMBRE'}, {insee: '01005', nom: 'MAZAUD'}], [{tel: '0612345678'}, {tel: '0555010203'}], [{vu: true}, {vu: false}, {vu: null}], [{ids: [4, 7], nom: 'Rue du Bourg'}], [{annee: 987}, {annee: 1835}], [{note: 'une\ndeux'}, {note: 'trois'}], [{nom: '  LACOMBE '}], [{ha: '12,5'}, {ha: '3'}]]) {
            const form = K.formFrom(rows.map(row)); for (const r of rows) { const c = K.checkForm(form, typed(form, r), r); assert.deepEqual(c.errors, [], JSON.stringify(r)); assert.deepEqual(c.props, r); }
        }
    });
    await t('un code à zéro devant reste un texte ; ce qui est changé est bien contrôlé et mis en forme', () => {
        const form = K.formFrom([{insee: '01004', pop: 500, annee: 1450}, {insee: '01005', pop: 1200, annee: 1820}].map(row)); assert.deepEqual(form.fields.map(f => f.type), ['texte', 'nombre', 'annee']);
        assert.equal(K.checkForm(form, {insee: '01006'}).props.insee, '01006'); const was = {insee: '01004', pop: 500, annee: 1450}; assert.deepEqual(K.checkForm(form, {insee: '01004', pop: ' 1 300 ', annee: '1450'}, was).props, {insee: '01004', pop: 1300, annee: 1450});
        assert.deepEqual(K.checkForm(form, {insee: '01004', pop: 'abc', annee: '1450'}, was).errors.map(e => e.key), ['pop']); assert.equal(K.checkForm(form, {insee: '', pop: '500', annee: '1450'}, was).props.insee, null);
    });

    console.log('👑 Qui gouvernait ?');
    await t('le régime est celui du jour, pas celui de l’année ; « 14-07-1789 » se lit', () => {
        const C = require(J('app-donnees-ouvertes-plus-core.js')), L = f => JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(path.join(R, 'assets/data', f + '.json.gz')))), P = {dp: L('dp-pouvoir'), regnes: L('dop-regnes')}, at = d => { const r = C.rulersAt(P, 'FR', d); return [r.rulers[0]?.name || '', r.regime?.n || '']; };
        for (const [d, who, what] of [['1814-05-10', 'Louis XVIII', 'Restauration'], ['1815-02-01', 'Louis XVIII', 'Restauration'], ['1815-04-01', 'Napoléon Ier', 'Premier Empire français'], ['1830-03-15', 'Charles X', 'Restauration'], ['1830-09-01', 'Louis-Philippe Ier', 'monarchie de Juillet'], ['1940-03-15', 'Albert Lebrun', 'Troisième République française'], ['1940-08-01', 'Philippe Pétain', 'régime de Vichy'], ['1946-03-01', '', 'Gouvernement provisoire de la République française'], ['1946-12-01', '', 'Quatrième République']]) { const r = at(d); if (who) assert.equal(r[0], who, d); assert.equal(r[1], what, d); }
        assert.equal(C.isoOf('14-07-1789'), '1789-07-14'); assert.equal(C.isoOf('1789-07-14'), '1789-07-14'); assert.equal(C.isoOf('1789-07-14T10:00'), '1789-07-14'); assert.equal(C.isoOf('1700-1710'), '1700-07-01');
    });
    console.log('⏳ Une réponse qui arrive trop tard');
    await t('la question ou le calcul a changé pendant que la réponse était en route : le bouton « Créer » ne se rallume pas pour l’ancienne', () => {
        const p = spawnSync(process.execPath, ['-e', PAGE], {cwd: R, env: {...env, LCNDA_JS: J('') + path.sep}, encoding: 'utf8', timeout: 20000}); assert.equal(p.status, 0, p.stderr);
        assert.deepEqual(JSON.parse(p.stdout), {question: true, 'question changée': false, colonne: true, 'colonne changée': false});
    });
    await t('un réglage, un programme ou un modèle changé pendant le calcul : l’ancien résultat n’est pas proposé', () => {
        const p = spawnSync(process.execPath, ['-e', PAGE2], {cwd: R, env: {...env, LCNDA_JS: J('') + path.sep}, encoding: 'utf8', timeout: 20000}); assert.equal(p.status, 0, p.stderr);
        assert.deepEqual(JSON.parse(p.stdout), {calcul: true, programme: true, 'modèle': true, 'calcul changé': false, 'programme changé': false, 'modèle changé': false});
    });

    console.log('🔒 Une carte ouverte par un invité');
    await t('« Ma famille dans la rue » figée : la ligne d’une personne vivante ou confidentielle ne sort pas, celle d’un ancêtre reste', () => {
        const o = php(`require "lib/paths.php"; (new PDO("sqlite:" . DATA_DIR . "/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT . "/data/schema.sql")); require "lib/bootstrap.php"; require "tests/api_functions.php"; require_once "lib/cartes_separees.php"; $d = db(); csep_ensure($d);
            $d->exec("INSERT INTO persons(id,first_name,last_name,living_status,is_private) VALUES (9001,'Paul','MAZAUD','deceased',0),(9002,'Zoé','DURAND','living',0),(9003,'Louis','VALOMBRE','deceased',1)");
            $f = static fn(array $ids) => (object) ["type" => "Feature", "geometry" => null, "properties" => (object) ["kind" => "famille", "address" => "3 rue des Combes", "persons" => array_map(static fn($i) => [9001 => "Paul MAZAUD", 9002 => "Zoé DURAND", 9003 => "Louis VALOMBRE"][$i], $ids), "ids" => $ids]]; $all = [$f([9001]), $f([9002]), $f([9003]), $f([9001, 9002])];
            [$keep] = csep_present($d, array_map(static fn($x, $i) => ["r$i", $i, csep_enc($x)], $all, array_keys($all)), true); $s = csep_dec(csep_enc(["layers" => [], "frozen" => ["data" => ["a" => ["type" => "FeatureCollection", "features" => $all]]]])); csep_mask_inline($d, $s);
            [$own] = csep_present($d, array_map(static fn($x, $i) => ["r$i", $i, csep_enc($x)], $all, array_keys($all)), false); echo "@@", json_encode([array_column($keep, 0), count($s->frozen->data->a->features), count($own)]);`);
        assert.ok(o.includes('@@'), o.slice(-400)); assert.deepEqual(JSON.parse(o.slice(o.indexOf('@@') + 2)), [['r0'], 1, 4]);
    });

    await t('une carte à dessiner exportée depuis les diagrammes : ni vivants ni confidentiels, dans l’image comme dans le fichier ; son propriétaire voit tout', () => {
        const p = spawnSync(process.execPath, ['-e', PAGE3], {cwd: R, env: {...env, LCNDA_JS: J('') + path.sep}, encoding: 'utf8', timeout: 30000}); assert.equal(p.status, 0, p.stderr); const o = JSON.parse(p.stdout), all = 'MAZAUD DURAND VALOMBRE';
        assert.deepEqual(o, {figee: ['MAZAUD', 'cartelibre', 'MAZAUD', all, true, 2], dedans: ['MAZAUD', 'cartelibre', 'MAZAUD', all, true, 2], liee: ['MAZAUD', 'cartelibre', '', all, true, 2], muet: 'MAZAUD VALOMBRE'}); // serveur muet : tout ce qui a moins de cent ans part
        assert.match(fs.readFileSync(J('heritage-diagrams.js'), 'utf8'), /async function sansVivants\(s\) \{\s*const own = R\(\)\.KINDS\[s\?\.kind\]\?\.sansVivants;/);
    });

    fs.rmSync(TMP, {recursive: true, force: true});
    console.log(`\n${pass} réussi(s), ${fail} échoué(s)`); process.exit(fail ? 1 : 0);
})();
