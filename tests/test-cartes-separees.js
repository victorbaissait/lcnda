'use strict';
/**
 * 🗂 Cartes séparées (heritage-cartes-separees.js, heritage-cartes-separees-ui.js, lib/cartes_separees.php) :
 *     node tests/test-cartes-separees.js          (CSEP_NOBROWSER=1 : sans navigateur)
 * 1. Sans serveur : ce qui a changé, réunir deux versions, règles (les mêmes en JS et en PHP).
 * 2. Vrai serveur PHP, base neuve aux familles fictives : une carte d'avant s'ouvre telle quelle et n'est convertie qu'à l'enregistrement,
 *    sans rien perdre ; retour en arrière si la relecture diffère ; seules les lignes changées partent ; deux fenêtres ; classeur, réglages
 *    communs, répartition, règles, modèles ; corbeille, copie, fichier de projet, sauvegarde ; 🔒 consultation ; une lecture n'écrit rien.
 * 3. Navigateur : chaque fonction une fois, 390 px, sombre, CSP, aucune erreur.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), vm = require('node:vm'), crypto = require('node:crypto');
const {spawn, spawnSync} = require('node:child_process');
const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = v => JSON.parse(JSON.stringify(v));

/** une « fenêtre » de l'app : le moteur et le socle, avec de vrais appels au serveur */
function win(api) {
    const sb = {window: {}, console, setTimeout, clearTimeout, Intl, Math, JSON, Date, Promise}; sb.window.LCNDA_EXT = {}; sb.toasts = [];
    sb.window.LCNDA_APP = {api, toast: (m, k) => sb.toasts.push([m, k]), conflictBox: async () => sb.pick || null};
    vm.createContext(sb);
    for (const f of ['heritage-diagrams-render.js', 'heritage-cartes-separees.js', 'heritage-carte-libre.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
    const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, S = ext.cartesSep;
    /** la poignée de l'outil, sans écran : les mêmes membres que CL.open() */
    const open = async (id, name = 'Carte', spec0 = null) => {
        let spec = C.normalize(spec0 || {layers: []}), dirty = !id, cur = id; const steps = [];
        const tool = {el: {isConnected: true}, ro: false, id: () => cur, name: () => name, live: () => spec, spec: () => J(spec), dirty: () => dirty, pristine: () => !steps.length && !!cur && !dirty,
            mutate: fn => { steps.push(J(spec)); fn(spec); dirty = true; }, undo: () => { spec = C.normalize(steps.pop()); dirty = true; }, reset: s => { spec = C.normalize(s); steps.length = 0; dirty = false; }, merge: s => { spec = C.normalize(s); }, fill: () => {}, filled: () => {}, redraw: () => {}, select: () => {},
            dataOf: lid => C.dataOf ? C.dataOf(spec.layers.find(L => L.id === lid), spec) : spec.layers.find(L => L.id === lid)?.data, save: async () => { const r = await S.saveTool(tool, name); cur = r.id; dirty = false; return cur; }};
        tool.dataOf = lid => spec.layers.find(L => L.id === lid)?.data || null; await S.attach(tool); const c = S.ctxOf(tool); if (c.error) throw c.error; return tool; };
    return {sb, C, S, open};
}
/** un élément de page réduit au strict minimum : de quoi faire tourner les écrans sans navigateur (aucune mise en page) */
const stub = () => { const on = {}, els = new Map(), kids = [], cls = new Set(), e = {on, kids, cls, isConnected: true, dataset: {}, innerHTML: '', textContent: '', value: '', className: '', scrollTop: 0, scrollLeft: 0,
    classList: {add: (...a) => a.forEach(x => cls.add(x)), remove: (...a) => a.forEach(x => cls.delete(x)), toggle() {}, contains: x => cls.has(x)}, setAttribute() {}, getAttribute: () => null, addEventListener: (k, f) => { (on[k] = on[k] || []).push(f); }, appendChild: x => { kids.push(x); return x; },
    querySelector: q => els.get(q) || els.set(q, stub()).get(q), querySelectorAll: () => [], contains: () => false, closest: () => null, focus() {}, scrollIntoView() {}}; return e; };
const pt = (name, lon, lat, props = {}) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [lon, lat]}, properties: {name, ...props}});
const layer = (id, features, x = {}) => ({id, type: 'source', name: id, visible: true, locked: false, opacity: 1, blend: 'normal', style: {role: 'none', pointSize: 5, color: '#055dff'}, data: {type: 'FeatureCollection', features}, meta: {origin: 'fichier'}, ...x});

const CASES = [ // props, test, attendu : la même table pour JS et PHP
    [{name: 'Jean MAZAUD', year: 1880}, {all: [{k: '@annee', op: 'lt', v: '1900'}]}, true], [{date: '12 mars 1914'}, {all: [{k: '@annee', op: 'ge', v: 1914}]}, true],
    [{label: 'Décès'}, {all: [{k: '@quoi', op: 'eq', v: 'deces'}]}, true], [{Commune: 'Valombre'}, {all: [{k: '@lieu', op: 'has', v: 'ombre'}]}, true], [{a: '3,5'}, {all: [{k: 'a', op: 'gt', v: '3'}]}, true],
    [{a: ''}, {all: [{k: 'a', op: 'empty'}]}, true], [{}, {all: [{k: 'a', op: 'notempty'}]}, false], [{a: 'x'}, {all: [{k: 'a', op: 'ne', v: 'x'}]}, false], [{}, {all: [{k: 'a', op: 'ne', v: 'x'}]}, true],
    [{a: 'abc'}, {all: [{k: 'a', op: 'lt', v: 5}]}, false], [{a: 1}, {all: []}, false], [{a: 1, b: 2}, {all: [{k: 'a', op: 'eq', v: '1'}, {k: 'b', op: 'le', v: 1}]}, false], [{a: 1}, {all: [{k: 'a', op: 'lt', v: ''}]}, false], [{a: true}, {all: [{k: 'a', op: 'eq', v: 'true'}]}, true]];

const php = spawnSync('php', ['-v']).status === 0;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD", "deceased", 1860], ["Marie", "LACOMBE", "deceased", 1870], ["Louis", "DURAND", "deceased", 1880], ["Rose", "VALOMBRE", "living", 1985]] as [$f, $l, $st, $y]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute([$f, $l, $k % 2 ? "female" : "male", $st]); $p = (int) $pdo->lastInsertId();
  $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag("BIRT"), (string) $y, $y, "$y-01-01", $pl[$k % 3]]); $k++; }
echo "ok";`;
async function server() {
    const dir = fs.mkdtempSync(path.join(process.env.CSEP_TMP || os.tmpdir(), 'lcnda-csep-')); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync('php', ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)}); if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`, proc = spawn('php', ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const sql = q => { const x = spawnSync('php', ['-r', `$p = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite'); $p->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION); echo json_encode($p->query(stream_get_contents(STDIN))->fetchAll(PDO::FETCH_ASSOC));`], {input: q, encoding: 'utf8', env: envFor(dir)}); if (x.status !== 0) throw new Error(x.stderr + x.stdout); return JSON.parse(x.stdout); };
    return {dir, base, sql, stop: () => { proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }};
}
async function client(base) {
    let cookie = '', csrf = ''; const log = [];
    const api = async (action, params = {}, o = {}) => {
        const u = new URL('api.php', base); u.searchParams.set('action', action); Object.entries(params).forEach(([k, v]) => v !== undefined && u.searchParams.set(k, v)); const init = {headers: {Accept: 'application/json', Cookie: cookie}};
        if (o.method) { init.method = o.method; init.headers['Content-Type'] = 'application/json'; init.headers['X-CSRF-Token'] = csrf; init.body = JSON.stringify({...o.body, csrf}); log.push({action, body: o.body, bytes: init.body.length}); }
        const r = await fetch(u, init), c = r.headers.getSetCookie?.() || []; if (c.length) cookie = c.map(x => x.split(';')[0]).join('; ');
        const txt = await r.text(); let d; try { d = JSON.parse(txt); } catch (_) { throw new Error(`${action} ${r.status} : ${txt.slice(0, 400)}`); }
        if (!r.ok || d.error) { const e = new Error(d.error || String(r.status)); e.status = r.status; e.conflict = !!d.conflict; throw e; } return d; };
    const b = await api('bootstrap'); csrf = b.csrf || b.csrf_token || b.token || ''; return {api, log};
}

const pure = async () => {
    const {C, S} = win(async () => { throw new Error('pas de serveur'); }), I = S.internals;
    await t('ce qui a changé : une ligne changée, une ajoutée, une ôtée, une place ; rien d’autre ne part', () => {
        const fs0 = [pt('a', 1, 45), pt('b', 1, 46), pt('c', 1, 47)], d0 = I.diffRows(fs0); assert.equal(d0.up.length, 3); assert.ok(fs0.every(f => f.rid)); const base = d0.now;
        assert.deepEqual(J(I.diffRows(fs0, base)).up, []); const x = J(fs0); x[1].properties.name = 'B'; let d = I.diffRows(x, base); assert.equal(d.up.length, 1); assert.equal(d.del.length, 0);
        const y = J(fs0).map(f => { delete f.rid; return f; }); d = I.diffRows(y, base); assert.equal(d.up.length + d.del.length, 0, 'numéros perdus : retrouvés par le contenu');
        d = I.diffRows([x[0], pt('neuf', 2, 45), x[2]], base); assert.equal(d.up.length, 1); assert.equal(d.del.length, 1); assert.ok(d.up[0][1] > 1024 && d.up[0][1] < 3072);
        d = I.diffRows([fs0[2], fs0[0], fs0[1]], base); assert.equal(d.up.length, 0); assert.ok(d.pos.length);
    });
    await t('réunir deux versions : chacun son changement ; la même chose changée des deux côtés est signalée', () => {
        const b = {title: 'a', theme: {bg: 1, x: 2}, layers: [{id: 'p', n: 1}, {id: 'q', n: 1}]}, c = [];
        assert.deepEqual(J(I.merge3(b, {...b, title: 'm'}, {...b, theme: {bg: 9, x: 2}, layers: [{id: 'p', n: 1}, {id: 'r'}, {id: 'q', n: 2}]}, '', c)), {title: 'm', theme: {bg: 9, x: 2}, layers: [{id: 'p', n: 1}, {id: 'r'}, {id: 'q', n: 2}]}); assert.equal(c.length, 0);
        I.merge3(b, {...b, title: 'm'}, {...b, title: 't'}, '', c); assert.deepEqual(J(c), ['title']);
    });
    await t('règles « telle donnée va sur telle carte » : JS et PHP répondent pareil', () => {
        CASES.forEach(([p, r, e], i) => assert.equal(S.matches(p, r), e, 'JS ' + i));
        if (!php) return; const x = spawnSync('php', ['-r', 'require "lib/diagrams.php"; require "lib/cartes_separees.php"; echo json_encode(array_map(fn($c) => csep_match($c[0], $c[1]), json_decode(stream_get_contents(STDIN), true)));'], {cwd: appRoot, input: JSON.stringify(CASES), encoding: 'utf8'});
        assert.deepEqual(JSON.parse(x.stdout), CASES.map(c => c[2]), x.stderr);
    });
    await t('les réglages communs ont les mêmes chemins en JS et en PHP', () => {
        if (!php) return; const x = spawnSync('php', ['-r', 'require "lib/cartes_separees.php"; echo json_encode(CSEP_SETTINGS);'], {cwd: appRoot, encoding: 'utf8'}); assert.deepEqual(JSON.parse(x.stdout), Object.fromEntries(J(S.SETTINGS).map(s => [s.key, s.paths])));
    });
};

const serverPart = async () => {
    const srv = await server(), hash = () => crypto.createHash('sha256').update(JSON.stringify(srv.sql("SELECT type, name, sql FROM sqlite_master ORDER BY name")) + ['diagrams', 'csep_maps', 'csep_rows', 'csep_on', 'csep_sets', 'csep_books'].map(x => { try { return JSON.stringify(srv.sql(`SELECT * FROM ${x}`)); } catch (_) { return ''; } }).join()).digest('hex');
    try {
        const c1 = await client(srv.base), c2 = await client(srv.base), W = win(c1.api), V = win(c2.api), post = async (op, b = {}) => (await c1.api('cartes_sep_write', {}, {method: 'POST', body: {...b, op}})).result;
        const old = W.C.normalize({title: 'Ancienne', layers: [layer('L1', [pt('Ferme', 1.26, 45.83, {year: 1900, vide: {}, liste: [], x: 1.0, texte: 'é/"\\ ✓', person_id: 1}), pt('Moulin', 1.4, 45.9, {year: 1950}), pt('Rose', 1.3, 45.8, {person_id: 4})]), layer('L2', [pt('Puits', 1.3, 45.85)])]});
        let id = 0;
        await t('une carte d’avant s’ouvre telle quelle ; l’ouvrir n’écrit rien ; enregistrée, elle est convertie sans rien perdre', async () => {
            const r = await c1.api('save_diagram', {}, {method: 'POST', body: {id: 0, name: 'Ancienne', kind: 'cartelibre', spec: J(old)}}); id = Number(r.result.id); const h = hash(), before = await W.S.loadMap(id);
            const data0 = JSON.stringify(before.spec.layers.map(L => L.data)); const draw0 = W.C.renderSync(before.spec); assert.equal(hash(), h, 'GET sans écriture'); assert.equal(srv.sql("SELECT count(*) AS n FROM sqlite_master WHERE name LIKE 'csep_%'")[0].n, 0, 'aucune table créée par une lecture');
            const tool = await W.open(id, 'Ancienne'); assert.equal(hash(), h); await tool.save();
            assert.equal(srv.sql('SELECT count(*) AS n FROM csep_old')[0].n, 0, 'relue et comparée : l’ancienne copie est partie'); const light = srv.sql(`SELECT spec_json AS s FROM diagrams WHERE id=${id}`)[0].s; assert.ok(!light.includes('Ferme')); assert.equal(srv.sql('SELECT count(*) AS n FROM csep_rows')[0].n, 4);
            const h2 = hash(), after = await V.S.loadMap(id); assert.equal(JSON.stringify(after.spec.layers.map(L => ({...L.data, features: L.data.features.map(({rid, ...f}) => f)}))), data0, 'mêmes données, au caractère près');
            const svg = r2 => typeof r2 === 'string' ? r2 : r2.svg; assert.equal(svg(V.C.renderSync(after.spec)), svg(draw0), 'même dessin'); assert.equal(hash(), h2, 'GET sans écriture');
        });
        await t('relecture différente : la carte d’avant est remise, rien n’est perdu', async () => {
            const r = await c1.api('save_diagram', {}, {method: 'POST', body: {id: 0, name: 'Autre', kind: 'cartelibre', spec: J(old)}}), k = Number(r.result.id), was = srv.sql(`SELECT spec_json AS s FROM diagrams WHERE id=${k}`)[0].s; let cut = false;
            const bad = win(async (a, p, o) => { const x = await c1.api(a, p, o); if (cut && a === 'cartes_sep' && p.op === 'rows') x.rows = x.rows.slice(1); return x; }), tool = await bad.open(k, 'Autre'); cut = true; await assert.rejects(tool.save(), /remise/); cut = false;
            assert.equal(srv.sql(`SELECT spec_json AS s FROM diagrams WHERE id=${k}`)[0].s, was); assert.equal((await W.S.loadMap(k)).spec.layers[0].data.features.length, 3); await tool.save(); assert.equal((await W.S.loadMap(k)).spec.layers[0].data.features.length, 3);
        });
        await t('enregistrer : seules les lignes changées partent ; ↶ remet une ligne ôtée', async () => {
            const tool = await W.open(id, 'Ancienne'), rs = W.S.rows(tool, 'L1'); W.S.setRows(tool, 'L1', {set: [{rid: rs[1].rid, props: {year: 1951}}]}); c1.log.length = 0; await tool.save(); const b = c1.log.find(x => x.body.op === 'save').body; assert.equal(b.spec_json, undefined); assert.equal(b.sets.length, 1); assert.equal(b.sets[0].up.length, 1);
            W.S.setRows(tool, 'L1', {remove: [rs[0].rid], add: [{props: {name: 'Four'}, geometry: {type: 'Point', coordinates: [1.5, 45.7]}}]}); await tool.save(); assert.deepEqual(J((await V.S.loadMap(id)).spec.layers[0].data.features.map(f => f.properties.name)), ['Moulin', 'Rose', 'Four']); tool.undo(); await tool.save(); assert.deepEqual(J((await V.S.loadMap(id)).spec.layers[0].data.features.map(f => f.properties.name)), ['Ferme', 'Moulin', 'Rose']);
        });
        await t('deux fenêtres : des changements différents se réunissent ; la même ligne changée des deux côtés est demandée, jamais écrasée', async () => {
            const a = await W.open(id, 'Ancienne'), b = await V.open(id, 'Ancienne'), ra = W.S.rows(a, 'L1');
            W.S.setRows(a, 'L1', {set: [{rid: ra[0].rid, props: {note: 'A'}}]}); V.S.setRows(b, 'L1', {set: [{rid: ra[1].rid, props: {note: 'B'}}]}); b.mutate(s => { s.title = 'Titre B'; }); await a.save(); await b.save();
            let m = await W.S.loadMap(id); assert.deepEqual(J(m.spec.layers[0].data.features.map(f => f.properties.note || '')), ['A', 'B', '']); assert.equal(m.spec.title, 'Titre B'); assert.equal(V.S.rows(b, 'L1')[0].props.note, 'A', 'la 2e fenêtre voit le changement de la 1re');
            await W.S.sync(a); W.S.setRows(a, 'L1', {set: [{rid: ra[0].rid, props: {note: 'A2'}}]}); V.S.setRows(b, 'L1', {set: [{rid: ra[0].rid, props: {note: 'B2'}}]}); await a.save(); await assert.rejects(b.save(), /autre fenêtre/); m = await W.S.loadMap(id); assert.equal(m.spec.layers[0].data.features[0].properties.note, 'A2');
            V.sb.pick = 'overwrite'; await b.save(); m = await W.S.loadMap(id); assert.equal(m.spec.layers[0].data.features[0].properties.note, 'B2'); V.sb.pick = null;
        });
        await t('gros envoi : en morceaux, tout ou rien ; trop de lignes : message clair', async () => {
            const big = [...Array(9000)].map((_, i) => pt('P' + i, 1 + i / 1e4, 45, {t: 'x'.repeat(400)})), k = await W.S.save(0, 'Grosse', W.C.normalize({layers: [layer('G', big)]})); assert.ok(c1.log.some(x => x.body.op === 'stage')); assert.ok(c1.log.every(x => x.bytes < 7e6)); const m = await V.S.loadMap(k); assert.equal(m.spec.layers[0].data.features.length, 9000); assert.equal(m.spec.layers[0].data.features[8999].properties.name, 'P8999'); assert.equal(srv.sql('SELECT count(*) AS n FROM csep_stage')[0].n, 0);
            await assert.rejects(W.S.save(0, 'Trop', W.C.normalize({layers: [layer('G', [...Array(200001)].map((_, i) => pt('', 0, 0)))]})), /partage-la/);
        });
        await t('fichier remis à jour : corrections et ajouts à la main gardés, lignes retirées à la main absentes, lignes changées avec leur numéro', async () => {
            const f = () => [pt('Un', 1, 45), pt('Deux', 1, 46), pt('Trois', 1, 47), pt('Quatre', 1, 48)], k = await W.S.save(0, 'Fichier', W.C.normalize({layers: [layer('F', f())]})), a = await W.open(k, 'Fichier'), rid = nm => W.S.rows(a, 'F').find(r => r.props.name === nm).rid, three = rid('Trois');
            W.S.setRows(a, 'F', {set: [{rid: rid('Un'), props: {note: 'main'}}], remove: [rid('Deux')], add: [{props: {name: 'Ajout'}, geometry: null}]}); await a.save(); const b = await V.open(k, 'Fichier'), n = f(); n[2].geometry.coordinates = [2, 47]; n.splice(3, 1); n.push(pt('Cinq', 3, 45));
            const r = V.S.refreshRows(b, 'F', n); assert.deepEqual(J(r), {added: 1, changed: 1, removed: 1, kept: 1}); const now = V.S.rows(b, 'F'); assert.deepEqual(J(now.map(x => x.props.name)), ['Un', 'Trois', 'Ajout', 'Cinq']); assert.equal(now[0].props.note, 'main'); assert.equal(now[1].rid, three); assert.deepEqual(J(now[1].geometry.coordinates), [2, 47]); await b.save();
        });
        let book = 0, m2 = 0;
        await t('classeur : une carte existante y entre telle quelle ; ajouter, ranger, renommer, sortir puis ↶', async () => {
            const r = await post('book_new', {name: 'Famille MAZAUD', maps: [id]}); book = r.book.id; const x = await post('book_add', {id: book, name: 'Moulins', spec_json: JSON.stringify(W.C.normalize({layers: []}))}); m2 = x.id; assert.deepEqual(x.book.maps.map(m => m.name), ['Ancienne', 'Moulins']);
            assert.deepEqual((await post('book_order', {id: book, ids: [m2, id]})).book.maps.map(m => m.id), [m2, id]); assert.equal((await post('book_name', {id: book, name: 'Classeur A'})).book.name, 'Classeur A'); const b4 = srv.sql(`SELECT spec_json AS s FROM diagrams WHERE id=${id}`)[0].s;
            const o = await post('book_out', {id}); assert.equal((await W.S.get('map', {id})).book, null); await post('book_back', o.undo); assert.deepEqual((await W.S.get('map', {id})).book.maps.map(m => m.id), [m2, id]); assert.deepEqual(JSON.parse(srv.sql(`SELECT spec_json AS s FROM diagrams WHERE id=${id}`)[0].s), {...JSON.parse(b4), own: JSON.parse(b4).own || []});
            await post('book_order', {id: book, ids: [id, m2]});
        });
        await t('réglage commun changé sur une carte : les autres suivent, sauf « propre à cette carte » ; revenir au commun', async () => {
            const a = await W.open(id, 'Ancienne'); a.mutate(s => { s.theme.bg = '#112233'; }); await a.save(); assert.equal((await W.S.loadMap(m2)).spec.theme.bg, '#112233'); const b = await V.open(m2, 'Moulins'); assert.equal(V.S.setting(b, 'fond').own, false); V.S.setOwn(b, 'fond', true); b.mutate(s => { s.theme.bg = '#445566'; }); await b.save(); assert.equal((await W.S.loadMap(id)).spec.theme.bg, '#112233');
            await W.S.sync(a); a.mutate(s => { s.theme.bg = '#778899'; }); await a.save(); assert.equal((await W.S.loadMap(m2)).spec.theme.bg, '#445566'); await V.S.sync(b); assert.equal(V.S.setting(b, 'fond').common['theme.bg'], '#778899'); V.S.setOwn(b, 'fond', false); await b.save(); assert.equal((await W.S.loadMap(m2)).spec.theme.bg, '#778899');
        });
        await t('une ligne sur deux cartes sans copie : la changer sur l’une la change sur l’autre ; ôtée d’une seule carte', async () => {
            const a = await W.open(id, 'Ancienne'); let all = await W.S.assignment(a); const row = all.rows.find(r => r.name === 'Moulin'); assert.deepEqual(J(row.on), {[id]: true}); await W.S.assign(a, {map: m2, on: true, rows: [row]}); all = await W.S.assignment(a); assert.deepEqual(J(all.rows.find(r => r.name === 'Moulin').on), {[id]: true, [m2]: true});
            const b = await V.open(m2, 'Moulins'), L = b.live().layers.find(x => x.data?.features?.length); assert.equal(L.data.features.length, 1); V.S.setRows(b, L.id, {set: [{rid: row.rid, props: {year: 1777}}]}); await b.save(); assert.equal((await W.S.loadMap(id)).spec.layers[0].data.features.find(f => f.rid === row.rid).properties.year, 1777); assert.equal(srv.sql(`SELECT count(*) AS n FROM csep_rows WHERE rid='${row.rid}' AND set_id=${row.set}`)[0].n, 1);
            V.S.setRows(b, L.id, {remove: [row.rid]}); await b.save(); assert.ok((await W.S.loadMap(id)).spec.layers[0].data.features.some(f => f.rid === row.rid)); assert.ok(!(await W.S.loadMap(m2)).spec.layers.some(x => x.data?.features?.some(f => f.rid === row.rid)));
        });
        await t('un import sur plusieurs cartes du classeur : les mêmes lignes, une seule fois dans la base ; ↶', async () => {
            const r = await W.S.addTo([id, m2], [layer('X', [pt('Pont', 1, 45)])], {linked: true}); assert.equal(r.length, 2); assert.equal(srv.sql("SELECT count(*) AS n FROM csep_rows WHERE json LIKE '%Pont%'")[0].n, 1); for (const k of [id, m2]) assert.ok(JSON.stringify((await V.S.loadMap(k)).spec).includes('Pont')); await W.S.undoAddTo(r); for (const k of [id, m2]) assert.ok(!JSON.stringify((await V.S.loadMap(k)).spec).includes('Pont'));
        });
        await t('rien n’est coupé en silence : règle trop longue refusée, colonne remplie après la 500ᵉ ligne montrée', async () => {
            await assert.rejects(c1.api('cartes_sep_write', {}, {method: 'POST', body: {op: 'rule_save', map: id, test: {all: Array(13).fill({k: '@annee', op: 'lt', v: '1850'})}}}), /12 conditions/);
            const k = await W.S.save(0, 'Longue', W.C.normalize({layers: [layer('C', Array.from({length: 700}, (_, i) => pt('L' + i, 1, 45, i > 600 ? {tard: 'x'} : {})))]})), a = await W.open(k, 'Longue'); assert.ok(W.S.columns(a, 'C').some(c => c.key === 'tard'));
        });
        await t('règle : les lignes qui y répondent vont sur la carte, les nouvelles aussi ; une case à la main passe devant ; ôter la règle', async () => {
            const a = await W.open(id, 'Ancienne'), r = await W.S.saveRule(a, {map: m2, name: 'Avant 1901', test: {all: [{k: '@annee', op: 'lt', v: 1901}]}, tree: false}), names = async () => J((await V.S.loadMap(m2)).spec.layers.flatMap(L => (L.data?.features || []).map(f => f.properties.name)).sort()); assert.deepEqual(await names(), ['Ferme']);
            W.S.setRows(a, 'L1', {add: [{props: {name: 'Lavoir', year: 1850}, geometry: {type: 'Point', coordinates: [1, 45]}}]}); await a.save(); assert.deepEqual(await names(), ['Ferme', 'Lavoir']); const row = (await W.S.assignment(a)).rows.find(x => x.name === 'Ferme'); await W.S.assign(a, {map: m2, on: false, rows: [row]}); W.S.setRows(a, 'L1', {add: [{props: {name: 'Gué', year: 1851}, geometry: null}]}); await a.save(); assert.deepEqual(await names(), ['Gué', 'Lavoir'], 'décochée à la main : la règle ne la remet pas'); await W.S.deleteRule(a, r.id); assert.deepEqual(await names(), []); assert.equal((await W.S.rules(a)).length, 0);
        });
        await t('lignes de l’arbre : renvoi (jamais une copie), relu dans la base, lecture seule ; changé dans l’arbre, il change ici', async () => {
            const a = await W.open(id, 'Ancienne'); await W.S.assign(a, {map: m2, on: true, rows: [{ref: 'e:1'}, {ref: 'e:4'}]}); let m = await V.S.loadMap(m2), fsx = m.spec.layers.flatMap(L => L.data?.features || []); assert.deepEqual(J(fsx.map(f => f.properties.person)).sort(), ['Jean MAZAUD', 'Rose VALOMBRE']); assert.equal(fsx[0].properties.person_id, 1);
            assert.ok(!srv.sql("SELECT json FROM csep_rows WHERE json LIKE '%\"ref\"%'").some(r => /MAZAUD/.test(r.json))); const b = await V.open(m2, 'Moulins'), L = b.live().layers.find(x => x.data?.features?.some(f => f.ref)); assert.equal(V.S.setRows(b, L.id, {set: [{rid: 'e:1', props: {year: 1}}]}).refused, 1);
            srv.sql("UPDATE events SET year=1861 WHERE id=1 RETURNING id"); m = await V.S.loadMap(m2); assert.equal(m.spec.layers.flatMap(x => x.data?.features || []).find(f => f.rid === 'e:1').properties.year, 1861); assert.equal(await W.S.refOf({properties: {id: 7, person_id: 2, tag: 'CENS'}}), 'c:7');
        });
        await t('⧉ copie, corbeille et retour, fichier de projet, modèle : chaque fois les mêmes lignes, et des cartes indépendantes', async () => {
            const names = async k => J((await V.S.loadMap(k)).spec.layers.map(L => (L.data?.features || []).map(f => f.properties.name))), n0 = await names(id), c = await post('copy', {id, name: 'Copie'}); assert.deepEqual(await names(c.id), n0); assert.ok((await W.S.get('map', {id})).book.maps.some(x => x.id === c.id)); const t2 = await W.open(c.id, 'Copie'); W.S.setRows(t2, 'L1', {remove: [W.S.rows(t2, 'L1')[0].rid]}); await t2.save(); assert.deepEqual(await names(id), n0);
            await c1.api('trash_diagrams', {}, {method: 'POST', body: {ids: [id], id}}); assert.ok(!(await W.S.get('map', {id: m2})).book.maps.some(x => x.id === id)); await c1.api('restore_diagrams', {}, {method: 'POST', body: {ids: [id], id}}); assert.deepEqual(await names(id), n0); assert.ok((await W.S.get('map', {id: m2})).book.maps.some(x => x.id === id));
            const ex = await c1.api('oe_export', {tool: 'cartelibre', id}), txt = JSON.stringify(ex.project || ex.file || ex); assert.ok(txt.includes('Ferme')); assert.ok(!txt.includes('"Rose"') && !txt.includes('\\"Rose\\"'), 'une personne vivante ne sort pas');
            const im = await c1.api('oe_import', {}, {method: 'POST', body: {json: JSON.stringify(ex.project || ex.data || ex)}}), k = Number(im.id || im.result?.id); assert.deepEqual((await names(k)).flat(), n0.flat().filter(x => x !== 'Rose'));
            const md = await post('model_save', {id, name: 'Modèle A', rows: 1}), u = await post('model_use', {id: md.id, name: 'D’après'}); assert.deepEqual(await names(u.id), n0); const md2 = await post('model_save', {id, name: 'Allure'}), u2 = await post('model_use', {id: md2.id}); assert.equal((await names(u2.id)).flat().length, 0); const d = await post('model_delete', {id: md2.id}); assert.equal((await W.S.get('models')).models.length, 1); await post('model_restore', {token: d.undo}); assert.equal((await W.S.get('models')).models.length, 2);
            const tool = await W.open(id, 'Ancienne'), lid = 'L1', cp = await post('layer_copy', {id, lid, to: m2, linked: 1}); assert.ok((await names(m2)).flat().includes('Ferme')); assert.ok(cp.lid && tool);
        });
        await t('effacer pour de bon : les lignes partent, celles qu’une autre carte montre restent', async () => {
            const k = await W.S.save(0, 'À jeter', W.C.normalize({layers: [layer('Z', [pt('zz', 1, 45)])]})); assert.equal(srv.sql(`SELECT count(*) AS n FROM csep_on WHERE map_id=${k}`)[0].n, 1); await c1.api('trash_diagrams', {}, {method: 'POST', body: {ids: [k], id: k}}); assert.equal(srv.sql(`SELECT count(*) AS n FROM csep_on WHERE map_id=${k}`)[0].n, 1, 'dans la corbeille : gardées'); await c1.api('empty_diagram_trash', {}, {method: 'POST', body: {}});
            assert.equal(srv.sql(`SELECT count(*) AS n FROM diagrams WHERE id=${k}`)[0].n, 0); assert.equal(srv.sql(`SELECT count(*) AS n FROM csep_on WHERE map_id=${k}`)[0].n, 0); assert.equal(srv.sql("SELECT count(*) AS n FROM csep_rows WHERE json LIKE '%\"zz\"%'")[0].n, 0);
        });
        await t('sauvegarde de la base : les tables des cartes y sont, avec leurs lignes', () => {
            const f = path.join(srv.dir, 'copie.sqlite'); srv.sql(`VACUUM INTO '${f}'`); const x = spawnSync('php', ['-r', `$p = new PDO('sqlite:${f}'); echo $p->query('SELECT count(*) FROM csep_rows')->fetchColumn();`], {encoding: 'utf8'}); assert.equal(Number(x.stdout), srv.sql('SELECT count(*) AS n FROM csep_rows')[0].n);
        });
        await t('collage, sans navigateur : 6 000 lignes toutes relues du serveur, colonnes en trop dites ; au-delà de la limite, rien n’est collé ; barre en dernière rangée de .cl-body', async () => {
            const k = Number((await c1.api('save_diagram', {}, {method: 'POST', body: {id: 0, name: 'Collage', kind: 'cartelibre', spec: {layers: [layer('P', [pt('Départ', 1.3, 45.8, {lieu: 'Valombre'})])], view: {bbox: [1, 45.6, 1.7, 46.1], projection: 'mercator', width: 900, height: 640}}}})).result.id);
            const X = win(c1.api), ext = X.sb.window.LCNDA_EXT, tool = await X.open(k, 'Collage', (await X.S.loadMap(k)).spec), dock = stub(), body = stub(); tool.el = stub(); const find = tool.el.querySelector; tool.el.querySelector = q => (q === '.cl-body' ? body : q === '[data-cl-name]' ? null : find(q));
            X.sb.document = X.sb.window.document = {createElement: () => stub(), activeElement: null}; ext.carteLibreSigUi = {dock: () => dock, layoutDock() {}, closeDock() {}, state: () => ({}), redrawOver() {}};
            for (const f of ['heritage-carte-libre-outils.js', 'heritage-cartes-separees-ui.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), X.sb, {filename: f});
            ext.cartesSepUi.mount(tool); assert.equal(body.kids.length, 1); assert.match(body.kids[0].innerHTML, /data-csep-go="sheet"/); assert.ok(tool.el.cls.has('csep-on')); ext.cartesSepUi.openSheet(tool);
            const said = () => dock.querySelector('[data-csep-say]').textContent, feats = () => tool.live().layers[0].data.features, r = dock.querySelector('[data-csep-wrap]').innerHTML.match(/<input data-r="([^"]+)" data-k="name" data-i="0"/)[1];
            const paste = (n, x) => dock.on.paste[0]({target: {dataset: {r, k: 'name', i: '0'}}, clipboardData: {getData: () => Array.from({length: n}, (_, i) => `Ligne ${i}\t${i % 2 ? 'Valombre' : 'Saint-Lacombe'}${x}`).join('\n')}, preventDefault() {}});
            await paste(200001, ''); assert.match(said(), /Rien n’est collé/); assert.equal(feats().length, 1); await paste(6000, '\tx\ty\tz'); assert.match(said(), /6.000 ligne.*3 colonne.*laissée.* de côté/); assert.equal(feats().length, 6000); await X.S.flush(tool);
            const back = (await win(c1.api).S.loadMap(k)).spec.layers.flatMap(L => L.data?.features || []); assert.equal(new Set(back.map(f => f.properties.name)).size, 6000); assert.deepEqual(J([back[5999].properties.name, back[5999].geometry.coordinates]), ['Ligne 5999', [1.26, 45.83]]); assert.deepEqual(X.sb.toasts.filter(x => x[1] === 'error'), []);
        });
        await t('🔒 consultation : vivants ôtés (lignes, renvois, cartes d’avant), aucune écriture, aucune modification par une lecture', async () => {
            const leg = await c1.api('save_diagram', {}, {method: 'POST', body: {id: 0, name: 'Avant', kind: 'cartelibre', spec: J(old)}}); const own = await W.S.loadMap(id); assert.ok(JSON.stringify(own.spec).includes('Rose'));
            await c1.api('kiosk_enter', {}, {method: 'POST', body: {password: 'secret-1234', confirm: 'secret-1234'}}); const h = hash(), g = win(c2.api); assert.ok((await c2.api('kiosk_state')).on);
            for (const k of [id, m2, Number(leg.result.id)]) { const s = JSON.stringify((await g.S.loadMap(k)).spec); assert.ok(!s.includes('"Rose') && !s.includes('Rose VALOMBRE'), 'carte ' + k); } assert.ok(JSON.stringify((await g.S.loadMap(id)).spec).includes('Ferme')); assert.ok(!JSON.stringify((await c2.api('diagrams')).diagrams.filter(d => d.kind === 'cartelibre')).includes('"Rose"'));
            for (const op of ['books', 'models']) await g.S.get(op); await g.S.get('rules', {book}); await g.S.get('sets', {book}); assert.equal(hash(), h); await assert.rejects(g.S.post('book_new', {name: 'x'}), /consultation/i); await assert.rejects(g.S.save(id, 'x', own.spec), /consultation/i);
        });
    } finally { srv.stop(); }
};

const SHOTS = process.env.CSEP_SHOTS || '';
const browserPart = async () => {
    if (!php) return; let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const srv = await server(), errors = []; let browser = null;
    try {
        browser = await chromium.launch(); const c0 = await client(srv.base);
        const spec = {layers: [layer('L1', [pt('Ferme', 1.26, 45.83, {lieu: 'Valombre', annee: 1900}), pt('Moulin', 1.4, 45.9, {lieu: 'Saint-Lacombe', annee: 1950})])], view: {bbox: [1, 45.6, 1.7, 46.1], projection: 'mercator', width: 900, height: 640}};
        const id = Number((await c0.api('save_diagram', {}, {method: 'POST', body: {id: 0, name: 'Naissances', kind: 'cartelibre', spec}})).result.id);
        const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
        const ctxOf = async o => { const c = await browser.newContext({deviceScaleFactor: 1, ...o}); await c.route(u => !String(u).startsWith(srv.base), r => r.abort()); return c; };
        const ready = async p => { await p.goto(srv.base, {timeout: 150000}); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.cartesSep && window.LCNDA_EXT?.diagramsInternals && window.LCNDA_EXT?.mapPlanche, null, {timeout: 120000}); await p.waitForTimeout(400); };
        const openMap = async (p, k) => { await p.evaluate(async k => { const m = await window.LCNDA_EXT.cartesSep.loadMap(k); window.LCNDA_EXT.carteLibre.open(m.spec, {id: k, name: m.name}); }, k); await p.waitForSelector('.cl-tool .csep-bar [data-csep-go="sheet"]', {timeout: 20000}); await p.evaluate(() => window.LCNDA_EXT.cartesSep.ctxOf(window.LCNDA_EXT.carteLibre.current()).ready); };
        const shot = async (p, n0) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, n0 + '.png')}); } };
        const flush = p => p.evaluate(() => window.LCNDA_EXT.cartesSep.flush(window.LCNDA_EXT.carteLibre.current())), feats = k => c0 && win(c0.api).S.loadMap(k).then(m => J(m.spec.layers.flatMap(L => (L.data?.features || []))));
        const curId = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current().id());
        const p = await (await ctxOf({viewport: {width: 1440, height: 950}})).newPage(); watch(p); await ready(p); await openMap(p, id);
        await t('navigateur : tableur : changer un lieu déplace le point, ＋ Ligne ajoute un point, ↶ revient', async () => {
            await p.click('[data-csep-go="sheet"]'); const cell = p.locator('.csep-dock input[data-k="lieu"]'); await cell.first().waitFor(); assert.equal(await cell.count(), 2); await cell.nth(0).fill('Mazaud-le-Bas'); await cell.nth(0).press('Enter');
            await p.waitForFunction(() => window.LCNDA_EXT.carteLibre.current().live().layers[0].data.features[0].geometry.coordinates[0] === 1.33, null, {timeout: 10000}); await shot(p, '01-tableur');
            await p.click('[data-csep-act="row"]'); await p.waitForFunction(() => document.querySelectorAll('.csep-dock input[data-k="lieu"]').length === 3); await p.keyboard.type('Lavoir'); await p.keyboard.press('Tab'); await p.keyboard.type('Valombre'); await p.keyboard.press('Tab');
            await p.waitForFunction(() => { const f = window.LCNDA_EXT.carteLibre.current().live().layers[0].data.features[2]; return f?.properties.name === 'Lavoir' && f.geometry.coordinates[0] === 1.26; }, null, {timeout: 10000}); await flush(p); assert.equal((await feats(id)).length, 3);
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await p.waitForFunction(() => window.LCNDA_EXT.carteLibre.current().live().layers[0].data.features[2].geometry.coordinates[0] !== 1.26); await p.click('.cl-tool [data-cl-cmd="redo"]'); await flush(p);
        });
        await t('navigateur : coller 6 000 lignes : aucune coupée ; colonnes en trop et tableau au-delà de la limite dits', async () => {
            const k = Number((await c0.api('save_diagram', {}, {method: 'POST', body: {id: 0, name: 'Collage', kind: 'cartelibre', spec: {...spec, layers: [layer('P', [pt('Départ', 1.3, 45.8, {lieu: 'Valombre'})])]}}})).result.id); await openMap(p, k); await p.click('[data-csep-go="sheet"]'); await p.waitForSelector('.csep-dock input[data-k="name"]');
            const paste = (n, x) => p.evaluate(([n, x]) => { const e = document.querySelector('.csep-dock input[data-k="name"]'), dt = new DataTransfer(); e.focus(); dt.setData('text/plain', Array.from({length: n}, (_, i) => `Ligne ${i}\t${i % 2 ? 'Valombre' : 'Saint-Lacombe'}${x}`).join('\n')); e.dispatchEvent(new ClipboardEvent('paste', {clipboardData: dt, bubbles: true, cancelable: true})); }, [n, x]), count = () => p.evaluate(() => window.LCNDA_EXT.carteLibre.current().live().layers[0].data.features.length), said = rx => p.waitForFunction(r => new RegExp(r).test(document.querySelector('.csep-dock [data-csep-say]').textContent), rx, {timeout: 60000});
            await paste(200001, ''); await said('Rien n’est collé'); assert.equal(await count(), 1); await paste(6000, '\tx\ty\tz'); await said('6.000 ligne.*laissée.* de côté'); assert.equal(await count(), 6000);
            const last = await p.evaluate(() => { const f = window.LCNDA_EXT.carteLibre.current().live().layers[0].data.features[5999]; return [f.properties.name, f.geometry.coordinates]; }); assert.deepEqual(last, ['Ligne 5999', [1.26, 45.83]]); await flush(p); assert.equal((await feats(k)).length, 6000); await openMap(p, id);
        });
        let id2 = 0;
        await t('navigateur : classeur : ＋ Carte, onglets, renommer, dupliquer, supprimer avec ↶', async () => {
            await p.click('[data-csep-go="add"]'); await p.getByText('Carte vierge', {exact: false}).last().click(); await p.waitForFunction(k => window.LCNDA_EXT.carteLibre.current()?.id() && window.LCNDA_EXT.carteLibre.current().id() !== k, id, {timeout: 20000}); id2 = await curId(p); await p.waitForFunction(() => document.querySelectorAll('.csep-bar [role="tab"]').length === 2, null, {timeout: 20000});
            await p.locator('.csep-bar [role="tab"]').nth(1).dblclick(); const box = p.locator('.ask-text-dialog input'); await box.fill('Mariages'); await box.press('Enter'); await p.waitForFunction(() => /Mariages/.test(document.querySelector('.csep-bar').textContent)); await shot(p, '02-onglets');
            await p.evaluate(() => document.querySelectorAll('.ui-pop, .ui-menu').forEach(x => x.remove())); await p.locator('.csep-bar .csep-dots').nth(1).click(); await p.getByText('Dupliquer', {exact: true}).last().click(); await p.waitForFunction(() => document.querySelectorAll('.csep-bar [role="tab"]').length === 3, null, {timeout: 20000});
            await p.locator('.csep-bar .csep-dots').nth(2).click(); await p.getByText('Supprimer', {exact: true}).last().click(); await p.waitForFunction(() => document.querySelectorAll('.csep-bar [role="tab"]').length === 2, null, {timeout: 20000}); await p.getByText('Annuler', {exact: false}).locator('visible=true').last().click(); await p.waitForFunction(() => document.querySelectorAll('.csep-bar [role="tab"]').length === 3, null, {timeout: 20000});
            await p.locator('.csep-bar [role="tab"]').nth(0).click(); await p.waitForFunction(k => window.LCNDA_EXT.carteLibre.current()?.id() === k, id, {timeout: 20000}); await p.waitForFunction(() => document.querySelectorAll('.csep-bar [role="tab"]').length === 3, null, {timeout: 20000});
        });
        await t('navigateur : toutes les données : cocher une carte y met la ligne ; règle', async () => {
            await p.click('[data-csep-go="all"]'); const cb = p.locator(`.csep-dlg [data-csep-on="1"][data-m="${id2}"]`); await cb.waitFor({timeout: 20000}); await cb.check(); await p.waitForFunction(() => /paraît maintenant/.test(document.querySelector('.csep-dlg [data-csep-say]').textContent), null, {timeout: 20000}); assert.deepEqual((await feats(id2)).map(f => f.properties.name), ['Moulin']); await shot(p, '03-toutes');
            await p.locator('.csep-dlg [data-csep-rules] summary').click(); await p.selectOption('.csep-dlg [data-k]', '@annee'); await p.selectOption('.csep-dlg [data-op]', 'lt'); await p.fill('.csep-dlg [data-v]', '1920'); await p.selectOption('.csep-dlg [data-csep-rmap]', String(id2)); await p.uncheck('.csep-dlg [data-csep-rtree]'); await p.click('.csep-dlg [data-csep-radd]'); await p.waitForFunction(() => document.querySelectorAll('.csep-dlg [data-csep-rl] li').length === 1, null, {timeout: 20000}); assert.deepEqual((await feats(id2)).map(f => f.properties.name).sort(), ['Ferme', 'Moulin']); await p.locator('.csep-dlg [data-clo-x]').first().click();
        });
        await t('navigateur : import sur une nouvelle carte ; liste des fichiers, remettre à jour, retirer', async () => {
            const csv = path.join(srv.dir, 'puits.csv'), before = await curId(p); fs.writeFileSync(csv, 'nom;latitude;longitude\nPuits A;45.80;1.30\nPuits B;45.85;1.35\n'); await p.evaluate(() => window.LCNDA_EXT.carteLibreOutils.openAdd(window.LCNDA_EXT.carteLibre.current(), {tab: 'fichier'})); await p.setInputFiles('.clo-dlg [data-clo-files]', csv); await p.waitForSelector('.clo-dlg [data-clo-rname]', {timeout: 20000}); await shot(p, '04-import'); await p.click('.clo-dlg [data-clo-ok]'); await p.waitForFunction(() => !document.querySelector('.clo-dlg'), null, {timeout: 20000}); await flush(p);
            assert.equal(await curId(p), before); await p.evaluate(() => window.LCNDA_EXT.cartesSepUi.openImports(window.LCNDA_EXT.carteLibre.current())); await p.waitForSelector('.csep-dlg [data-csep-again]', {state: 'attached'}); fs.writeFileSync(csv, 'nom;latitude;longitude\nPuits A;45.80;1.30\nPuits C;45.88;1.38\n'); const n1 = await p.locator('.csep-dlg [data-csep-again]').count(); await p.locator('.csep-dlg [data-csep-again]').last().setInputFiles(csv);
            await p.waitForFunction(() => /1 ajoutée.*1 retirée/.test(document.querySelector('.csep-dlg').textContent), null, {timeout: 20000}); await p.locator('.csep-dlg [data-csep-rm]').last().click(); await p.waitForFunction(n2 => document.querySelectorAll('.csep-dlg [data-csep-rm]').length === n2, n1 - 1); await p.locator('.csep-dlg [data-clo-x]').first().click();
            await p.evaluate(() => window.LCNDA_EXT.carteLibreOutils.openAdd(window.LCNDA_EXT.carteLibre.current(), {tab: 'fichier'})); await p.setInputFiles('.clo-dlg [data-clo-files]', csv); await p.waitForSelector('.clo-dlg [data-clo-rname]'); await p.uncheck(`.clo-dlg [data-csep-to="${id}"]`); await p.check('.clo-dlg [data-csep-to="new"]'); await p.click('.clo-dlg [data-clo-ok]'); await p.waitForFunction(() => document.querySelectorAll('.csep-bar [role="tab"]').length === 4, null, {timeout: 20000});
        });
        await t('navigateur : réglages : « propre à cette carte », ce qui diffère, revenir au commun', async () => {
            await p.evaluate(() => window.LCNDA_EXT.cartesSepUi.openSettings(window.LCNDA_EXT.carteLibre.current())); await p.locator('.csep-dlg [data-csep-key="fond"] input[value="1"]').check(); await p.waitForFunction(() => window.LCNDA_EXT.carteLibre.current().live().own?.includes('fond') && document.querySelectorAll('.csep-dlg .csep-diff li').length >= 1); await shot(p, '05-reglages'); await p.locator('.csep-dlg [data-csep-key="fond"] [data-csep-back]').click(); await p.waitForFunction(() => !window.LCNDA_EXT.carteLibre.current().live().own?.includes('fond')); await p.locator('.csep-dlg [data-clo-x]').first().click(); await flush(p);
        });
        await t('navigateur : côte à côte : des cartes différentes, zoom lié, une personne montrée partout', async () => {
            await p.click('[data-csep-go="side"]'); await p.waitForFunction(() => document.querySelectorAll('.mpl-dlg .mpl-svg .mpl-v').length === 4, null, {timeout: 40000}); await p.locator('.mpl-dlg .mpl-map').first().hover(); await p.mouse.wheel(0, -200); await p.waitForFunction(() => { const t = [...document.querySelectorAll('.mpl-dlg .mpl-v')].map(x => x.getAttribute('transform')); return t.every(x => x === t[0]) && !/scale\(1\)/.test(t[0]); });
            await p.fill('[data-csep-pick]', 'Moulin'); await p.press('[data-csep-pick]', 'Enter'); await p.waitForFunction(() => /1 fois ici/.test(document.querySelector('.mpl-dlg').textContent) && /pas ici/.test(document.querySelector('.mpl-dlg').textContent), null, {timeout: 20000}); assert.ok(await p.locator('.mpl-dlg [data-cl-layer="csephalo"]').count() >= 2); assert.ok(await p.evaluate(() => [...document.querySelectorAll('.mpl-dlg [data-cl-layer="csephalo"] circle')].every(c => { const r = c.getBoundingClientRect(), m = c.closest('.mpl-map').getBoundingClientRect(); return r.width > 0 && r.left >= m.left && r.right <= m.right && r.top >= m.top && r.bottom <= m.bottom; })), 'la personne choisie se voit dans chaque case'); await shot(p, '06-cote'); await p.click('.mpl-dlg [data-mpl-close]');
        });
        await t('navigateur : copier un calque et tous les réglages vers une autre carte ; garder un modèle et s’en servir', async () => {
            const n0 = (await feats(id2)).length; await p.evaluate(() => window.LCNDA_EXT.cartesSepUi.openCopy(window.LCNDA_EXT.carteLibre.current())); await p.waitForSelector('.csep-dlg [data-csep-l]'); await p.check('.csep-dlg [name="link"][value="0"]'); await p.check(`.csep-dlg [data-csep-m="${id2}"]`); await shot(p, '07-copier'); await p.click('.csep-dlg [data-clo-ok]'); await p.waitForFunction(() => !document.querySelector('.csep-dlg'), null, {timeout: 20000}); assert.ok((await feats(id2)).length > n0);
            await p.evaluate(() => { window.LCNDA_EXT.carteLibre.current().mutate(s => { s.theme.bg = '#abcdef'; s.own = [...new Set([...(s.own || []), 'fond'])]; }); return window.LCNDA_EXT.cartesSepUi.openCopy(window.LCNDA_EXT.carteLibre.current()); }); await p.check('.csep-dlg [name="what"][value="all"]'); await p.check(`.csep-dlg [data-csep-m="${id2}"]`); await p.click('.csep-dlg [data-clo-ok]'); await p.waitForFunction(() => !document.querySelector('.csep-dlg'), null, {timeout: 20000}); assert.equal((await win(c0.api).S.loadMap(id2)).spec.theme.bg, '#abcdef');
            await p.evaluate(() => window.LCNDA_EXT.cartesSepUi.openModels(window.LCNDA_EXT.carteLibre.current())); await p.click('.csep-dlg [data-csep-mk]'); await p.waitForSelector('.csep-dlg [data-csep-use]'); await p.click('.csep-dlg [data-csep-use]'); await p.waitForFunction(k => window.LCNDA_EXT.carteLibre.current() && window.LCNDA_EXT.carteLibre.current().id() !== k, id, {timeout: 20000});
        });
        const q = await (await ctxOf({viewport: {width: 390, height: 844}, colorScheme: 'dark'})).newPage(); await q.addInitScript(() => { try { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} }); watch(q); await ready(q); await openMap(q, id);
        await t('navigateur : 390 px sombre : rien ne déborde (barre, tableur, toutes les données, réglages, côte à côte l’une sous l’autre)', async () => {
            const wide = sel => q.evaluate(s => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return {over: Math.max(e.scrollWidth - e.clientWidth, r.right - innerWidth, -r.left), bg: getComputedStyle(e).backgroundColor}; }, sel), ok = async sel => { const o = await wide(sel); assert.ok(o.over <= 1, sel + ' ' + JSON.stringify(o)); assert.notEqual(o.bg, 'rgb(255, 255, 255)', sel); };
            await ok('.csep-bar'); const hid = await q.evaluate(() => { const list = [...document.querySelectorAll('.cl-tool .cl-body :is(button, input, select)')].filter(e => !e.closest('.csep-bar, .sig-dock') && !e.disabled); return list.slice(-40).filter(e => { e.focus(); if (document.activeElement !== e) return false; const r = e.getBoundingClientRect(), b = document.querySelector('.csep-bar').getBoundingClientRect(); return r.bottom > b.top + 1 && r.top < b.bottom; }).map(e => e.outerHTML.slice(0, 120)); }); assert.deepEqual(hid, [], 'au clavier, rien n’est caché derrière la barre du bas');
            await q.click('[data-csep-go="sheet"]'); await q.waitForSelector('.csep-dock input[data-k]'); await ok('.csep-dock'); await shot(q, '08-390-tableur'); await q.click('.csep-dock [data-sig-close]'); await q.click('[data-csep-go="all"]'); await q.waitForSelector('.csep-dlg [data-csep-on]'); await ok('.csep-dlg'); await ok('.csep-dlg .clo-body'); await shot(q, '09-390-toutes'); await q.locator('.csep-dlg [data-clo-x]').first().click();
            await q.evaluate(() => window.LCNDA_EXT.cartesSepUi.openSettings(window.LCNDA_EXT.carteLibre.current())); await q.waitForSelector('.csep-dlg [data-csep-key]'); await ok('.csep-dlg .clo-body'); await shot(q, '10-390-reglages'); await q.locator('.csep-dlg [data-clo-x]').first().click(); await q.click('[data-csep-go="side"]'); await q.waitForFunction(() => document.querySelectorAll('.mpl-dlg .mpl-cell').length >= 2 && document.querySelector('.mpl-dlg .mpl-v')); const xs = await q.$$eval('.mpl-dlg .mpl-cell', a => a.map(e => Math.round(e.getBoundingClientRect().left))); assert.ok(xs.every(x => x === xs[0]), 'l’une sous l’autre ' + xs); await shot(q, '11-390-cote');
        });
        await t('navigateur : aucune erreur JavaScript, aucune infraction à la CSP', () => { assert.deepEqual(errors, []); });
    } finally { await browser?.close(); srv.stop(); }
};
module.exports = {server, client, win, layer, pt}; // pour essayer à la main
if (require.main === module) (async () => {
    await pure(); if (php) await serverPart(); else console.log('… pas de PHP : partie serveur sautée');
    if (!process.env.CSEP_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🗂 Cartes séparées : ${n} essais réussis.`); process.exit(failed ? 1 : 0);
})();
