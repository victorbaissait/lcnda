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
const dxf = (...a) => [0, 'SECTION', 2, 'ENTITIES', ...a, 0, 'ENDSEC', 0, 'EOF'].join('\n') + '\n', enc = s => new TextEncoder().encode(s);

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

    console.log('⏳ Une réponse qui arrive trop tard');
    await t('la question ou le calcul a changé pendant que la réponse était en route : le bouton « Créer » ne se rallume pas pour l’ancienne', () => {
        const p = spawnSync(process.execPath, ['-e', PAGE], {cwd: R, env: {...env, LCNDA_JS: J('') + path.sep}, encoding: 'utf8', timeout: 20000}); assert.equal(p.status, 0, p.stderr);
        assert.deepEqual(JSON.parse(p.stdout), {question: true, 'question changée': false, colonne: true, 'colonne changée': false});
    });
    await t('un réglage, un programme ou un modèle changé pendant le calcul : l’ancien résultat n’est pas proposé', () => {
        const p = spawnSync(process.execPath, ['-e', PAGE2], {cwd: R, env: {...env, LCNDA_JS: J('') + path.sep}, encoding: 'utf8', timeout: 20000}); assert.equal(p.status, 0, p.stderr);
        assert.deepEqual(JSON.parse(p.stdout), {calcul: true, programme: true, 'modèle': true, 'calcul changé': false, 'programme changé': false, 'modèle changé': false});
    });

    fs.rmSync(TMP, {recursive: true, force: true});
    console.log(`\n${pass} réussi(s), ${fail} échoué(s)`); process.exit(fail ? 1 : 0);
})();
