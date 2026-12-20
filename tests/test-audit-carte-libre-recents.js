'use strict';
/**
 * 🖌 Carte à dessiner — audit des outils récents (façon QGIS 2 et 3, panneau « Place : ▾ », 🔎 lecture des vieilles cartes, lieux) :
 *     node tests/test-audit-carte-libre-recents.js        (CL_NOBROWSER=1 : sans la partie navigateur)
 * Chaque attaque (fichier hostile, réglage forgé, utilisateur qui fait n'importe quoi) est rejouée ici et doit être refusée proprement :
 * 1. Sans navigateur :
 *    · ⭕ tampon : calque vide, coordonnées NaN / Infinity, zone vide ou en nœud papillon, rayon 0, négatif ou 1e9 ; un trait « en dents
 *      de scie » de 20 000 points ne fige plus la page (Douglas–Peucker par morceaux, segments cherchés une fois par seau) ; au-delà de
 *      500 000 points : refusé avec un message clair, tout de suite ;
 *    · 🧭 .prj illisible, nombres NaN / Infinity : « je ne sais pas » (null), pas d'erreur ;
 *    · 🗺 calage avec 0 repère, des repères alignés ou confondus : refusé (bad), jamais de NaN ;
 *    · 🥾 / 👁 / 📈 / 🔢 sans relief, relief 1 × 1, portée énorme, 100 lieux (60 gardés) ;
 *    · 🧪 suite forgée : sorte inconnue, « __proto__ », « constructor » (clé ou NOM DE SOURCE hérité d'Object.prototype), boucle de 21 étapes,
 *      nombres hors bornes, texte au lieu d'un nombre : refusée ;
 *    · grilles : .asc avec taille de case négative ou nulle, tronqué, énorme ; GeoTIFF tuilé à tuile géante (ne fige plus : 38 s avant),
 *      tronqué (message clair au lieu de « Offset is outside the bounds of the DataView ») ;
 *    · ⤓ CSV : « -1+cmd|… », « =HYPERLINK(…) », « @SUM » sortent avec « ' » devant (injection de formule) ; les vrais nombres restent des nombres ;
 *    · 🔎 mots lus forgés dans le fichier de la carte (null, nombres, texte de 100 000 lettres) : la recherche les ignore, sans planter.
 * 2. Navigateur (Playwright) : XSS dans les noms de calques, les champs, les noms de suites et les mots lus (table, distances, suites,
 *    lecture) ; suite forgée dans localStorage et dans la carte ignorée ; « rejouer » une source « constructor » refusé ; place du
 *    panneau forgée → « Automatique » ; « ✕ Arrêter » pendant une lecture rend la main (avant : « en cours » pour toujours) ; aucune
 *    requête hors du serveur local ; consultation : rien ne s'écrit ; 20 ouvertures : pas d'écouteur de plus ; 390 px sombre : rien ne
 *    déborde ; aucune erreur JavaScript, ni confirm / alert. Serveur PHP : un port libre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = v => JSON.parse(JSON.stringify(v));
const ms = fn => { const t0 = Date.now(); const r = fn(); return [r, Date.now() - t0]; };

/* ── 1. Bac à sable ── */
const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, Math, JSON, Date, Promise, TextDecoder, TextEncoder, Blob, Response, DecompressionStream, CompressionStream, URL,
    document: {addEventListener() {}, createElement: () => ({})}};
sb.window.LCNDA_APP = {api: async () => ({points: []})};
sb.window.LCNDA_EXT = {};
sb.window.location = {href: 'http://localhost/'};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-libre.js', 'heritage-carte-libre-outils.js', 'heritage-carte-libre-sig.js', 'heritage-profil-altitude.js', 'heritage-carte-libre-qgis2.js', 'lieux-carte-libre.js']) {
    try { vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f}); } catch (e) { if (f !== 'heritage-diagram-cartes.js') throw e; }
}
const ext = sb.window.LCNDA_EXT, Q = ext.carteLibreQgis2, S = ext.carteLibreSig, LC = ext.lieuxCarteLibre;
const F = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
const FCx = features => ({type: 'FeatureCollection', features});
const R3 = {rows: 3, cols: 3, z: [0, 0, 0, 0, 0, 0, 0, 0, 0], w: 0, s: 0, e: 1, n: 1};
/** un petit TIFF (petit-boutiste) : tags = [[tag, type, nombre, valeur]] */
const tiff = tags => { const buf = new ArrayBuffer(10 + tags.length * 12 + 68), dv = new DataView(buf); dv.setUint8(0, 0x49); dv.setUint8(1, 0x49); dv.setUint16(2, 42, true); dv.setUint32(4, 8, true); dv.setUint16(8, tags.length, true);
    tags.forEach(([tag, type, cnt, val], k) => { const e = 10 + k * 12; dv.setUint16(e, tag, true); dv.setUint16(e + 2, type, true); dv.setUint32(e + 4, cnt, true); dv.setUint32(e + 8, val, true); }); return new Uint8Array(buf); };
const suiteErr = x => { try { Q.validateSuite(x); return null; } catch (e) { return e.suite ? e.message : 'PAS UNE ERREUR DE SUITE : ' + e.message; } };

const sandbox = async () => {
    await t('⭕ tampon : calque vide refusé ; NaN / Infinity, zones vides ou en nœud papillon, rayon 0, négatif, 1e9 : pas d’erreur, jamais de NaN', () => {
        assert.throws(() => Q.buffer(FCx([]), 1), /vide/);
        assert.equal(Q.buffer(FCx([F({type: 'LineString', coordinates: [[NaN, 1], [2, Infinity]]})]), 1).fc.features.length, 0);
        for (const g of [{type: 'Polygon', coordinates: []}, {type: 'Polygon', coordinates: [[]]}]) assert.equal(Q.buffer(FCx([F(g)]), 1).fc.features.length, 0);
        const cases = [[{type: 'Polygon', coordinates: [[[0, 45], [1, 46], [1, 45], [0, 46], [0, 45]]]}, 5], [{type: 'Point', coordinates: [1, 45]}, 0], [{type: 'Point', coordinates: [1, 45]}, -5], [{type: 'Point', coordinates: [1, 45]}, 1e9]];
        for (const [g, km] of cases) { const r = Q.buffer(FCx([F(g)]), km); assert.equal(r.fc.features.length, 1, JSON.stringify(g) + ' ' + km); assert.ok(JSON.stringify(r.fc).indexOf('null') < 0, 'pas de NaN'); assert.ok(Number.isFinite(r.km2)); }
    });
    await t('⭕ tampon : un trait en dents de scie de 20 000 points ne fige plus la page ; 600 000 points refusés tout de suite', () => {
        const zig = []; for (let i = 0; i < 20000; i++) zig.push([1 + i * 1e-5, 45 + (i % 2) * 0.01]);
        const [r, d] = ms(() => Q.buffer(FCx([F({type: 'LineString', coordinates: zig})]), 1)); assert.equal(r.fc.features.length, 1); assert.ok(d < 8000, `trop lent : ${d} ms (avant : ~28 s)`);
        const big = []; for (let i = 0; i < 600000; i++) big.push([1 + i * 1e-7, 45]);
        const [e, d2] = ms(() => { try { Q.buffer(FCx([F({type: 'LineString', coordinates: big})]), 1); return null; } catch (x) { return x.message; } });
        assert.match(String(e), /Trop de points/); assert.ok(d2 < 1500, `refus lent : ${d2} ms`);
        // un vrai trait lisse et long reste accepté (la simplification le réduit)
        const smooth = []; for (let i = 0; i < 100000; i++) smooth.push([1 + i * 2e-6, 45 + Math.sin(i / 1000) * .05]);
        assert.equal(Q.buffer(FCx([F({type: 'LineString', coordinates: smooth})]), 1).fc.features.length, 1);
    });
    await t('🧭 .prj illisible, nombres NaN / Infinity : « je ne sais pas », pas d’erreur ; système inconnu : erreur claire', () => {
        assert.equal(Q.crsGuess('PROJCS["x",GEOGCS[garbage]]]]]' + 'a'.repeat(100000), null), null);
        assert.equal(Q.crsGuess('EPSG:32600', null), null);
        assert.equal(Q.crsFix([F({type: 'Point', coordinates: [Infinity, 5]})], ''), null);
        assert.equal(Q.crsFix([F({type: 'Point', coordinates: [NaN, NaN]})], ''), null);
        assert.equal(Q.crsFix([F(null), F({type: 'Point', coordinates: [700000, 6600000]})], '').features.length, 2);
        assert.throws(() => Q.reproject(FCx([]), '__proto__', 'constructor'), /inconnu/);
    });
    await t('🗺 calage : 0 repère, repères alignés ou confondus → refusés (bad), jamais de NaN ; méthode inconnue → null', () => {
        const fa = Q.fitAll([]); for (const k of ['affine', 'poly2', 'poly3', 'tps']) assert.equal(fa[k].ok, false, k);
        for (const P of [Array.from({length: 10}, (_, i) => ({px: i, py: i, lon: i, lat: i})), Array.from({length: 10}, () => ({px: 1, py: 1, lon: 1, lat: 1}))]) { const r = Q.fitAll(P); for (const k of ['affine', 'poly2', 'poly3', 'tps']) assert.equal(r[k].ok, false, k); }
        assert.equal(Q.fitModel('__proto__', [{px: 0, py: 0, lon: 0, lat: 0}]), null);
    });
    await t('🥾 👁 📈 🔢 : sans relief, relief 1 × 1, portée énorme, 100 lieux (60 gardés), lieux NaN : pas de plantage', () => {
        assert.equal(Q.leastCostPath(null, [0, 0], [1, 1]), null);
        assert.equal(Q.leastCostPath({...R3, z: R3.z.map(() => NaN)}, [.1, .1], [.9, .9]), null);
        assert.ok(Q.viewshed(R3, [.5, .5], {range: 1e9, h: 1e9}));
        assert.equal(Q.viewshed({rows: 1, cols: 1, z: [0], w: 0, s: 0, e: 0, n: 0}, [0, 0], {}), null);
        assert.equal(Q.distMatrix(Array.from({length: 100}, (_, i) => ({name: 'a' + i, lon: i / 10, lat: 45}))).names.length, 60);
        assert.deepEqual(J(Q.distMatrix([{name: 'a', lon: NaN, lat: 1}, {name: 'b', lon: 1, lat: 1}]).nearest), [-1, -1]);
        assert.throws(() => Q.distMatrix([{name: 'a', lon: 0, lat: 1}, {name: 'b', lon: 1, lat: 1}], {mode: 'tobler'}), /relief/);
        assert.deepEqual(J(Q.profileAlong([], R3)), []);
        assert.ok(Q.profileAlong([[0, 0], [1, 1]], {rows: 1, cols: 1, z: [0], w: 0, s: 0, e: 0, n: 0}).length <= 1501);
        assert.deepEqual(J(Q.spiderRing(0, 0, 0)), []);
    });
    await t('🧪 suite forgée : sortes inconnues, __proto__ / constructor (clés et nom de source hérité), 21 étapes, bornes, types → refusée', () => {
        const bad = ['{"v":1,"steps":[{"k":"__proto__"}]}', '{"v":1,"steps":[{"k":"constructor"}]}', '{"v":1,"steps":[{"k":"toString"}]}', '{"v":1,"steps":[{"k":"eval","code":"alert(1)"}]}',
            '{"v":1,"__proto__":{"x":1},"steps":[{"k":"filter","expr":"a = 1"}]}',
            '{"v":1,"steps":[{"k":"source","source":"constructor","params":{}}]}', '{"v":1,"steps":[{"k":"source","source":"toString"}]}', '{"v":1,"steps":[{"k":"source","source":"hasOwnProperty"}]}', '{"v":1,"steps":[{"k":"source","source":"valueOf"}]}',
            '{"v":1,"steps":[{"k":"source","source":"famille","params":{"__proto__":{"a":1}}}]}', '{"v":1,"steps":[{"k":"source","source":"famille","params":{"constructor":{"prototype":{"a":1}}}}]}',
            '{"v":1,"steps":' + JSON.stringify(Array(21).fill({k: 'filter', expr: 'a = 1'})) + '}', '{"v":1,"steps":[{"k":"rules","rules":[{"when":"a = 1","color":"red"}]}]}',
            '{"v":1,"steps":[{"k":"buffer","km":1e9}]}', '{"v":1,"steps":[{"k":"buffer","km":"5"}]}', '{"v":1,"steps":[{"k":"buffer","km":NaN}]}', '{"v":1,"steps":[{"k":"join","zones":{"name":"x"},"as":"__proto__"}]}',
            '{"v":1,"steps":[{"k":"filter","expr":"' + '('.repeat(600) + '"}]}', '{"v":2,"steps":[]}', '[1,2]', 'null', '"x"', 'x'.repeat(100001)];
        for (const b of bad) { const m = suiteErr(b); assert.ok(m && !/PAS UNE ERREUR/.test(m), b.slice(0, 80) + ' → ' + m); }
        assert.equal(Object.prototype.a, undefined, 'aucune pollution du prototype'); assert.equal(({}).x, undefined);
        // une vraie suite passe, son nom (même du HTML) reste un texte : c'est l'affichage qui l'échappe (essai navigateur)
        const ok = Q.validateSuite('{"v":1,"name":"<img src=x onerror=alert(1)>","steps":[{"k":"source","source":"famille","params":{"branch":2}},{"k":"buffer","km":2}]}');
        assert.equal(ok.steps.length, 2); assert.equal(ok.name, '<img src=x onerror=alert(1)>');
    });
    await t('⛰ grilles hostiles : .asc à case négative ou nulle, tronqué, énorme ; GeoTIFF à tuile géante (rapide), tronqué (message clair)', async () => {
        const asc = (head, vals = '1 2 3 4') => `ncols 2\nnrows 2\nxllcorner 0\nyllcorner 0\n${head}\n${vals}\n`;
        assert.throws(() => S.parseASC(asc('cellsize -1')), /grille ASCII/);
        assert.throws(() => S.parseASC(asc('dx 1\ndy 0')), /grille ASCII/);
        assert.throws(() => S.parseASC(asc('cellsize 1', '1 2')), /incomplète/);
        assert.throws(() => S.parseASC('ncols 100000\nnrows 100000\nxllcorner 0\nyllcorner 0\ncellsize 1\n1\n'), /trop grande/);
        const t0 = Date.now(); let m = '';
        try { await S.parseGeoTIFF(tiff([[256, 4, 1, 100], [257, 4, 1, 100], [258, 3, 1, 8], [322, 4, 1, 4000000000], [323, 4, 1, 2], [324, 4, 1, 0], [325, 4, 1, 8]])); } catch (e) { m = e.message; }
        assert.ok(Date.now() - t0 < 3000, `tuile géante : ${Date.now() - t0} ms (avant : 38 s)`); assert.ok(m, 'refusé');
        for (const b of [new Uint8Array([0x49, 0x49, 42, 0, 8, 0, 0, 0]), new Uint8Array([0x49, 0x49, 42, 0, 255, 255, 0, 0])]) await assert.rejects(S.parseGeoTIFF(b), /abîmé ou incomplet/);
    });
    await t('⤓ CSV des données : les formules (« -1+cmd|… », « =HYPERLINK », « @SUM », « +1+1 ») sortent avec « ’ » devant ; les nombres restent des nombres', () => {
        const fc = FCx([F({type: 'Point', coordinates: [1, 45]}, {a: '-1+cmd|\' /C calc\'!A0', b: '=HYPERLINK("http://x","clic")', c: '@SUM(A1)', d: '+1+1', e: '-12,5', f: -3, g: '42'})]);
        const csv = S.toCSV([{name: '=calque', fc}]);
        for (const bad of ['-1+cmd', '=HYPERLINK', '@SUM', '+1+1', '=calque']) assert.ok(!new RegExp(`(^|;|")${bad.replace(/[|+=@()]/g, '\\$&')}`, 'm').test(csv), 'formule sans « \' » : ' + bad);
        assert.ok(/;"?-12,5"?;-3;42;/.test(csv), 'nombres gardés : ' + csv.split('\r\n')[1]);
    });
    await t('🔎 mots lus forgés dans la carte (null, nombres, texte de 100 000 lettres, 50 000 mots) : la recherche les ignore, vite', () => {
        const words = [null, 5, 'x', [1, 2, 3], ['x'.repeat(100000), 90, 0, 0, 10, 10, 1], ['Valombre', 'a', 0, 0, 10, 10, 1], ['La Borie', 88, 10, 10, 60, 20, 2], ['Moulin', 70, 0, 30, 40, 40, 3]];
        for (let i = 0; i < 50000; i++) words.push(['Mot' + i, 50, i, i, i + 5, i + 5, 10 + i]);
        const [r, d] = ms(() => LC.search({words}, 'la borie')); assert.ok(d < 4000, `recherche lente : ${d} ms`);
        assert.equal(J(r)[0].text, 'La Borie');
        assert.deepEqual(J(LC.search({words: 'pas une liste'}, 'x')), []); assert.deepEqual(J(LC.search(null, 'x')), []);
        // calage forgé (nombres en texte) : pas de coordonnées NaN pour la carte
        const ring = LC.ringOf({style: {georef: {m: ['a', 0, 0, 0, 'b', 0], w: 10, h: 10}}}, {w: 10, h: 10}, [0, 0, 5, 5]);
        assert.ok(ring.some(c => c === null), 'NaN refusé');
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();'
    + ' $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,\'deceased\')")->execute(["Jean", "MAZAUD", "male"]); echo "ok";';
const XSS = '<img src=x onerror="window.__xss=(window.__xss||0)+1">';
const BASE = {title: 'Audit', view: {bbox: [1.17, 45.77, 1.35, 45.9], width: 900, height: 640}, layers: [
    {id: 'zones', type: 'source', name: 'Zones ' + XSS, data: {type: 'FeatureCollection', features: [
        {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.17, 45.77], [1.26, 45.77], [1.26, 45.9], [1.17, 45.9], [1.17, 45.77]]]}, properties: {name: XSS}}]}, style: {role: 'land', fillOpacity: .1}, visible: true},
    {id: 'pts', type: 'points', name: 'Actes ' + XSS, data: {type: 'FeatureCollection', features: [
        {type: 'Feature', geometry: {type: 'Point', coordinates: [1.22, 45.86]}, properties: {name: XSS, [XSS]: '=HYPERLINK("http://x")', place: XSS}},
        {type: 'Feature', geometry: {type: 'Point', coordinates: [1.3, 45.8]}, properties: {name: 'Rose "VALOMBRE"', place: '<b>gras</b>'}},
        {type: 'Feature', geometry: {type: 'Point', coordinates: [1.25, 45.82]}, properties: {name: 'Paul', place: 'Valombre'}}]}, style: {size: 5}, visible: true},
]};
const IMG = () => (() => { const cv = document.createElement('canvas'); cv.width = 300; cv.height = 200; const g = cv.getContext('2d'); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 300, 200);
    return {id: 'img', type: 'image', name: 'Cassini ' + '<img src=x onerror="window.__xss=(window.__xss||0)+1">', visible: true, opacity: .8,
        style: {href: cv.toDataURL('image/png'), georef: {w: 300, h: 200, m: [6e-4, 0, 1.17, 0, -6.5e-4, 45.9], method: 'affine'}},
        ocr: {v: 1, w: 300, h: 200, lang: 'fra', words: [null, 7, ['x'.repeat(5000), 90, 0, 0, 10, 10, 1], ['<img src=x onerror="window.__xss=(window.__xss||0)+1">', 95, 20, 20, 120, 40, 2], ['La Borie', 88, 150, 100, 220, 120, 3]]}}; })();

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-audit-cl-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [], outside = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base) && !String(u).startsWith('data:') && !String(u).startsWith('blob:'), rt => { outside.push(rt.request().url()); rt.abort(); }); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreQgis2Ui && window.LCNDA_EXT?.lieuxCarteLibre && window.LCNDA_EXT?.carteLibre.tools['q2-buffer'], null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const openBase = async (p, extra = []) => { await p.evaluate(([b, x]) => { const C = window.LCNDA_EXT.carteLibre, s = JSON.parse(JSON.stringify(b)); s.layers.push(...x); C.open(C.normalize(s)); }, [BASE, extra]); await p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000}); };
    const xss = p => p.evaluate(() => ({fired: window.__xss || 0, imgs: document.querySelectorAll('img[src="x"]').length}));
    const tsp = p => p.evaluate(() => JSON.stringify(window.LCNDA_EXT.carteLibre.current().spec()));
    const outsideNow = () => outside.filter(u => !/tile\.openstreetmap\.org|arcgisonline\.com\/.*\/tile\//.test(u)); // les tuiles du fond de la Carte de l'app (app.js) : bruit connu, refusé ici
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p);
        // suites forgées gardées dans le navigateur : du JSON hostile à côté d'une suite valide au nom piégé
        await p.addInitScript(x => { try {
            localStorage.setItem('genealogie-carte-libre', JSON.stringify({suites: [{v: 1, name: x, steps: [{k: 'buffer', km: 2}]}, {v: 1, steps: [{k: '__proto__'}]}, {v: 1, name: 'proto', steps: [{k: 'source', source: 'constructor'}]}, null, 5, 'x', {v: 1, steps: Array(30).fill({k: 'filter', expr: 'a = 1'})}]}));
            localStorage.setItem('genealogie-carte-libre-dock-place', '"><img src=x onerror="window.__xss=99">');
        } catch (_) {} }, XSS);
        await ready(p);
        const img = await p.evaluate(`(${IMG.toString()})()`);
        await openBase(p, [img]);
        await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(); s.qgis2 = {suites: [{v: 1, name: 'piège carte', steps: [{k: 'source', source: 'hasOwnProperty'}]}, {v: 1, name: '<b>ok</b>', steps: [{k: 'buffer', km: 1}]}]}; T.set(s); });
        await t('navigateur : XSS dans les noms de calques, les champs et les mots : table, distances, suites, lecture → rien ne s’exécute', async () => {
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(); T.select('pts'); window.LCNDA_EXT.carteLibreSigUi.openTable(T); }); await p.waitForSelector('.sig-dock .sig-table tbody tr');
            await p.evaluate(() => window.LCNDA_EXT.carteLibreQgis2Ui.openDist(window.LCNDA_EXT.carteLibre.current())); await p.selectOption('.sig-dock [data-q2-dlay]', 'pts'); await p.waitForSelector('.sig-dock .q2-dist');
            await p.evaluate(() => window.LCNDA_EXT.carteLibreQgis2Ui.openSuite(window.LCNDA_EXT.carteLibre.current())); await p.waitForSelector('.sig-dock [data-q2-slist] li');
            await p.evaluate(() => window.LCNDA_EXT.lieuxCarteLibre.openOcr(window.LCNDA_EXT.carteLibre.current(), 'img')); await p.waitForSelector('.lpr-ocr-dock [data-lpr-ores] li');
            await p.fill('.lpr-ocr-dock [data-lpr-oq]', 'img'); await p.waitForTimeout(200); await p.fill('.lpr-ocr-dock [data-lpr-oq]', 'la borie'); await p.waitForTimeout(200);
            assert.equal(await p.locator('.lpr-ocr-dock [data-lpr-ores] li b').first().textContent(), 'La Borie');
            await p.waitForTimeout(300); assert.deepEqual(await xss(p), {fired: 0, imgs: 0});
        });
        await t('navigateur : suites forgées (navigateur et carte) ignorées, la bonne listée ; « rejouer » une source héritée (constructor…) refusé, carte inchangée', async () => {
            const names = await p.evaluate(() => (document.querySelector('.sig-dock [data-q2-slist]')?._all || document.querySelector('.sig-dock')._all || []).map(x => x.x.name));
            const txt = await p.locator('.sig-dock [data-q2-slist]').textContent();
            assert.ok(txt.includes('<img src=x'), 'le nom piégé est affiché comme du texte'); assert.ok(txt.includes('<b>ok</b>'), 'la suite de la carte'); assert.ok(!txt.includes('piège carte') && !txt.includes('proto'), 'suites forgées écartées : ' + txt + ' ' + names);
            const s0 = await tsp(p);
            for (const src of ['constructor', 'hasOwnProperty', 'toString', '__proto__']) {
                const m = await p.evaluate(x => window.LCNDA_EXT.carteLibreQgis2Ui.replay(window.LCNDA_EXT.carteLibre.current(), {v: 1, steps: [{k: 'source', source: x}]}).then(() => 'REJOUÉE', e => e.message), src);
                assert.ok(m !== 'REJOUÉE', src);
            }
            assert.equal(await tsp(p), s0, 'carte inchangée'); assert.equal(await p.evaluate(() => Object.prototype.a ?? ({}).polluted ?? null), null);
        });
        await t('navigateur : place du panneau forgée dans le navigateur → « Automatique » ; fenêtre retaillée pendant un glisser : rien ne casse', async () => {
            assert.equal(await p.inputValue('.sig-dock [data-sig-place]'), 'auto');
            await p.selectOption('.sig-dock [data-sig-place]', 'tiroir'); await p.waitForTimeout(200);
            const g = await p.locator('.sig-dock [data-sig-grip]').boundingBox(); assert.ok(g, 'poignée du tiroir visible');
            await p.mouse.move(g.x + g.width / 2, g.y + g.height / 2); await p.mouse.down(); await p.mouse.move(g.x + g.width / 2, g.y - 200, {steps: 4});
            await p.setViewportSize({width: 700, height: 500}); await p.mouse.move(g.x + g.width / 2, 10, {steps: 4}); await p.mouse.up(); await p.waitForTimeout(300);
            const b = await p.evaluate(() => { const r = document.querySelector('.sig-dock').getBoundingClientRect(); return {top: r.top, bottom: r.bottom, h: innerHeight}; });
            assert.ok(b.top >= -1 && b.bottom <= b.h + 1, 'le panneau reste dans la fenêtre : ' + JSON.stringify(b));
            await p.setViewportSize({width: 1440, height: 950}); await p.selectOption('.sig-dock [data-sig-place]', 'auto'); await p.waitForTimeout(200);
            assert.equal(await p.evaluate(() => window.__xss || 0), 0);
        });
        await t('navigateur : 🔎 « ✕ Arrêter » pendant une lecture rend la main (un lecteur qui ne répond jamais), on peut relire ; aucune requête au dehors', async () => {
            await p.evaluate(() => { window.__tessTerm = 0; window.Tesseract = {createWorker: async () => ({recognize: () => new Promise(() => {}), terminate: async () => { window.__tessTerm++; }})}; });
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(); delete s.layers.find(L => L.id === 'img').ocr; T.set(s); window.LCNDA_EXT.lieuxCarteLibre.openOcr(T, 'img'); });
            await p.click('.lpr-ocr-dock [data-lpr-orun]'); await p.waitForSelector('.lpr-ocr-dock [data-lpr-ostop]');
            await p.waitForTimeout(400); await p.click('.lpr-ocr-dock [data-lpr-ostop]');
            await until(p, () => !window.LCNDA_EXT.lieuxCarteLibre._ocr.run && document.querySelector('.lpr-ocr-dock [data-lpr-orun]'), null, 'la lecture arrêtée rend la main (avant : « en cours » pour toujours)', 5000);
            assert.ok(await p.evaluate(() => window.__tessTerm) >= 1, 'le lecteur est arrêté');
            assert.equal(await p.evaluate(() => !!window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'img').ocr), false, 'rien de gardé');
            // arrêter pendant le chargement du lecteur, avant même qu'il existe
            const r2 = await p.evaluate(async () => { const job = {}; const pr = window.LCNDA_EXT.lieuxCarteLibre.readImage(window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'img').style.href, {job}); job.cancel(); return Promise.race([pr, new Promise(r => setTimeout(() => r('BLOQUÉ'), 4000))]).then(x => (x === 'BLOQUÉ' ? x : x.cancelled)); });
            assert.equal(r2, true);
            assert.deepEqual(outsideNow(), [], 'requêtes au dehors');
        });
        await t('navigateur : 20 ouvertures / fermetures des panneaux : un seul panneau, pas d’écouteur de plus sur la page', async () => {
            const count = await p.evaluate(async () => {
                let added = 0; const orig = EventTarget.prototype.addEventListener; EventTarget.prototype.addEventListener = function (...a) { if (this === document || this === window || this === document.body) added++; return orig.apply(this, a); };
                const T = window.LCNDA_EXT.carteLibre.current(), U = window.LCNDA_EXT.carteLibreQgis2Ui;
                try { for (let i = 0; i < 20; i++) { U.openSuite(T); U.openDist(T); window.LCNDA_EXT.carteLibreSigUi.openTable(T); window.LCNDA_EXT.lieuxCarteLibre.openOcr(T, 'img'); await new Promise(r => setTimeout(r, 20)); document.querySelector('.lpr-ocr-dock [data-lpr-ox]')?.click(); document.querySelector('.sig-dock [data-sig-close]')?.click(); } }
                finally { EventTarget.prototype.addEventListener = orig; }
                return {added, docks: document.querySelectorAll('.sig-dock').length};
            });
            assert.equal(count.docks, 0); assert.ok(count.added <= 2, 'écouteurs ajoutés sur la page : ' + count.added);
        });
        await ctx.close();
        await t('navigateur : consultation (kiosque) : ni lecture, ni suite enregistrée, ni import ; la carte ne change pas', async () => {
            const c2 = await newCtx({viewport: {width: 1280, height: 900}}), q = await c2.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(() => document.body.classList.add('is-kiosk')); const im = await q.evaluate(`(${IMG.toString()})()`); await openBase(q, [im]);
                const s0 = await tsp(q);
                await q.evaluate(() => window.LCNDA_EXT.lieuxCarteLibre.openOcr(window.LCNDA_EXT.carteLibre.current(), 'img')); await q.waitForSelector('.lpr-ocr-dock');
                assert.equal(await q.locator('.lpr-ocr-dock [data-lpr-orun]').count(), 0, 'pas de lecture');
                await q.fill('.lpr-ocr-dock [data-lpr-oq]', 'borie'); await q.click('.lpr-ocr-dock [data-lpr-oi="0"]'); await q.waitForTimeout(200);
                assert.equal(await q.locator('.lpr-ocr-dock [data-lpr-ouse] button').count(), 0, 'pas de « Utiliser cet endroit »');
                await q.evaluate(() => window.LCNDA_EXT.carteLibreQgis2Ui.openSuite(window.LCNDA_EXT.carteLibre.current())); await q.waitForSelector('.sig-dock [data-q2-slist]');
                assert.equal(await q.locator('.sig-dock [data-q2-rec], .sig-dock [data-q2-play], .sig-dock [data-q2-simp], .sig-dock [data-q2-ssave]').count(), 0);
                assert.equal(await tsp(q), s0, 'la carte n’a pas changé');
            } finally { await c2.close(); }
        });
        await t('navigateur : 390 px, thème sombre : lecture et suite sans débordement', async () => {
            const c3 = await newCtx({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, colorScheme: 'dark'}), q = await c3.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); const im = await q.evaluate(`(${IMG.toString()})()`); await openBase(q, [im]);
                const page = () => q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
                for (const fn of ['ocr', 'openSuite', 'openDist']) {
                    await q.evaluate(f => { const T = window.LCNDA_EXT.carteLibre.current(); if (f === 'ocr') window.LCNDA_EXT.lieuxCarteLibre.openOcr(T, 'img'); else window.LCNDA_EXT.carteLibreQgis2Ui[f](T); }, fn);
                    await q.waitForTimeout(250);
                    const over = await q.evaluate(() => [...document.querySelectorAll('.sig-dock, .sig-dock .sig-dock-b')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return r.right > innerWidth + 1 || r.left < -1 ? `${e.className} [${Math.round(r.left)}, ${Math.round(r.right)}]` : null; }).filter(Boolean));
                    assert.deepEqual(over, [], fn); assert.ok(await page(), fn + ' : la page ne défile pas en largeur');
                    await q.evaluate(() => { document.querySelector('.lpr-ocr-dock [data-lpr-ox]')?.click(); document.querySelector('.sig-dock [data-sig-close]')?.click(); });
                }
                assert.notEqual(await q.evaluate(() => getComputedStyle(document.querySelector('.cl-tool')).backgroundColor), 'rgb(255, 255, 255)');
            } finally { await c3.close(); }
        });
        await t('navigateur : aucune erreur JavaScript, aucun confirm / alert, aucune requête au dehors', () => { assert.deepEqual(errors, []); assert.deepEqual(outsideNow(), []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Audit Carte à dessiner (outils récents) : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
