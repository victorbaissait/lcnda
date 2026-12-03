'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺 Carte libre — les sources de données (assets/js/heritage-carte-libre-sources.js, lib/carte_libre.php,
 * assets/data/geo/fr-arrondissements-plm.json) :   node tests/test-carte-libre-sources.js
 *  1. sans serveur : 45 arrondissements avec leurs codes INSEE et leurs noms (« 1er », « 2e »…), source et licence ;
 *     un événement « Paris 12e » (ou 75112, 75012, un point dans le 12e) compte dans 75112 ; le niveau des cartes de diagrammes
 *     et « Mes grilles » ; l'enregistrement attend le moteur (file, événement, jamais deux fois) ; anciens noms de rues ;
 *     vieille carte en tuiles calées ; les trois options « adresse inconnue » ;
 *  2. un vrai « php -S » (GENEALOGY_TEST=1 + LCNDA_TEST_CL_DIR à la place d'Overpass et de la BAN, sans réseau) : la requête
 *     Overpass ne contient que le cadre (aucun nom) ; réponse gardée et relue hors ligne ; géocodage : jamais pour un vivant,
 *     un « peut-être vivant » ou un confidentiel, seulement numéro + rue + commune ; mode consultation : rien ne part.
 * Données fictives (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const t = async (name, fn) => { try { await fn(); pass++; console.log('  ✓ ' + name); } catch (e) { fail++; console.log('  ✗ ' + name + '\n    ' + String(e && e.stack || e).split('\n').slice(0, 12).join('\n    ')); } };
const NAMES = /MAZAUD|LACOMBE|DURAND|VALOMBRE|Jean|Paul|Marie|Anne/i;

(async () => {
    const C = require('../assets/js/heritage-carte-libre-sources.js');
    const BRmod = require('../assets/js/heritage-boussole-rues.js');
    const RAW = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/data/geo/fr-arrondissements-plm.json'), 'utf8'));
    const PARIS = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(appRoot, 'assets/data/br-paris.json.gz'))).toString('utf8'));
    const tilesAsked = [];
    let apiImpl = async () => { throw new Error('pas de serveur'); };
    const deps = {api: (a, q) => apiImpl(a, q), kiosk: () => false, loadArr: async () => RAW, loadParis: async () => BRmod.prepareParis(PARIS), tileUrl: (bg, z, x, y) => { tilesAsked.push(bg); return `tuile:${bg}/${z}/${x}/${y}`; }};
    const S = C.makeSources(deps);

    console.log('1. Sans serveur');
    await t('45 arrondissements : codes INSEE 75101…75120, 69381…69389, 13201…13216, noms « 1er », « 2e »…, source et licence ; fichier léger', async () => {
        const size = fs.statSync(path.join(appRoot, 'assets/data/geo/fr-arrondissements-plm.json')).size;
        assert.ok(size < 80e3, `${size} octets`);
        const fc = await S.arr_plm.load({});
        assert.equal(fc.features.length, 45);
        const want = [...Array.from({length: 20}, (_, i) => String(75101 + i)), ...Array.from({length: 9}, (_, i) => String(69381 + i)), ...Array.from({length: 16}, (_, i) => String(13201 + i))];
        assert.deepEqual(fc.features.map(f => f.properties.code).sort(), want.sort());
        const p12 = fc.features.find(f => f.properties.code === '75112').properties;
        assert.equal(p12.name, '12e'); assert.equal(p12.city, 'Paris'); assert.equal(p12.label, 'Paris 12e');
        assert.equal(fc.features.find(f => f.properties.code === '69381').properties.name, '1er');
        assert.equal((await S.arr_paris.load()).features.length, 20); assert.equal((await S.arr_lyon.load()).features.length, 9); assert.equal((await S.arr_marseille.load()).features.length, 16);
        for (const k of ['arr_plm', 'arr_paris']) { const d = S[k]; assert.equal(d.needsNet, false); assert.match(d.attribution, /IGN ADMIN EXPRESS/); assert.match(d.licence, /Licence Ouverte 2\.0/); assert.match(d.url, /^https:\/\/www\.data\.gouv\.fr\//); }
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/data/geo/LICENCES.txt'), 'utf8'), /fr-arrondissements-plm\.json[\s\S]*Licence Ouverte/);
    });
    await t('un événement « Paris 12e », 75112, 75012 ou un point dans le 12e compte dans 75112 ; « Paris » seul : nulle part', async () => {
        const fc = await S.arr_plm.load({events: [{place: 'Paris 12e'}, {place: 'Paris XIIe, Seine'}, {insee: '75112'}, {address: '8 rue de Charenton, 75012 Paris'}, {lat: 48.8443, lon: 2.3744}, {place: 'Paris'}, {place: 'Lyon 3e'}, {place: '13006 Marseille'}]});
        assert.equal(fc.features.find(f => f.properties.code === '75112').properties.count, 5);
        assert.equal(fc.features.find(f => f.properties.code === '69383').properties.count, 1);
        assert.equal(fc.features.find(f => f.properties.code === '13206').properties.count, 1);
        assert.equal(fc.counts.unplaced, 1);
        for (const [x, y, c] of [[2.2945, 48.8584, '75107'], [4.832, 45.7578, '69382'], [5.3712, 43.284, '13206'], [2.25, 48.862, '75116']]) assert.equal(C.arrOf({lat: y, lon: x}, fc), c);
        assert.equal(C.arrCodeFromText('Paris 21e'), '');
    });
    await t('cartes des diagrammes : niveau « Arrondissements de Paris, Lyon et Marseille », « Paris 12e » → 75112 ; « Mes grilles » peut lier une case', async () => {
        const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
        const sb = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream,
            fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
        vm.createContext(sb);
        for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
        const DC = sb.window.LCNDA_EXT.diagramCartes;
        assert.ok(DC.MAPS.fr.levels.some(([l, id]) => l === 'plm' && id === 'fr-arrondissements-plm'));
        assert.ok(DC.FRAMES_FR.some(f => f[0] === 'paris'));
        const b = await DC.load('fr-arrondissements-plm');
        assert.equal(b.zones.length, 45); assert.match(b.attr, /^Fond : IGN/);
        assert.equal(DC.matchZone(b, 'Paris 12e').id, '75112'); assert.equal(DC.matchZone(b, 'Paris 12e, Seine').id, '75112'); assert.equal(DC.matchZone(b, '75012').id, '75112'); assert.equal(DC.matchZone(b, 'Lyon 3e').id, '69383');
        assert.equal(DC.zoneOfPlace(b, {name: 'Paris 12e', lat: 48.8566, lon: 2.3522}).id, '75112', 'le nom passe avant le point du centre');
        assert.equal(DC.zoneOfPlace(b, {name: 'Paris', lat: 48.8566, lon: 2.3522}), null);
        assert.equal(DC.zoneOfPlace(b, {name: 'Gare de Lyon', lat: 48.8443, lon: 2.3744}).id, '75112');
        assert.match(fs.readFileSync(path.join(appRoot, 'assets/js/heritage-diagram-cartes-plus3.js'), 'utf8'), /\[PLM, 'Arrondissements de Paris, Lyon et Marseille'\]/);
    });
    await t('enregistrement : en attente tant que le moteur manque, puis une seule fois (événement ou flush), jamais deux fois', async () => {
        const ext = {};
        const reg = C.installRegistration(ext, S, {timers: false});
        assert.equal(ext.carteLibrePending.length, Object.keys(S).length);
        assert.equal(reg.flush(), false);
        const got = [];
        ext.carteLibre = {sources: {}, registerSource(k, d) { got.push(k); this.sources[k] = d; }};
        assert.equal(reg.flush(), true); assert.equal(reg.flush(), true);
        assert.deepEqual(got.sort(), Object.keys(S).sort());
        assert.equal(ext.carteLibrePending.length, 0);
        const ext2 = {carteLibre: {sources: {}, registerSource(k, d) { this.sources[k] = d; }}};
        C.installRegistration(ext2, S, {timers: false}); assert.equal(Object.keys(ext2.carteLibre.sources).length, Object.keys(S).length, 'moteur déjà là : tout de suite');
        for (const [k, d] of Object.entries(S)) { assert.ok(d.label && d.group && d.attribution && d.licence && /^https:\/\//.test(d.url), k); assert.equal(typeof d.needsNet, 'boolean', k); assert.equal(typeof d.load, 'function', k); }
        assert.equal(S.osm_streets.needsNet, true); assert.match(S.osm_streets.attribution, /© contributeurs OpenStreetMap/); assert.equal(S.osm_streets.licence, 'ODbL 1.0');
    });
    await t('anciens noms : « Rue X (anc. rue Y) » à Paris, rien ailleurs', () => {
        const P = BRmod.prepareParis(PARIS);
        let cur = null, old = null;
        for (const [i, list] of P._to) { const o = list.map(j => P.old[j]).find(x => !x.part); if (o && P.streets[i]?.p) { cur = P.streets[i]; old = C.oldNameOf(cur.n, P); if (old) break; } }
        assert.ok(cur && old, 'une rue renommée dans la nomenclature');
        const fc = {features: [{type: 'Feature', geometry: {type: 'LineString', coordinates: [[cur.p[1], cur.p[0]], [cur.p[1] + 0.001, cur.p[0]]]}, properties: {layer: 'street', name: cur.n}},
            {type: 'Feature', geometry: {type: 'LineString', coordinates: [[4.83, 45.75], [4.84, 45.75]]}, properties: {layer: 'street', name: cur.n}}]};
        assert.equal(C.addOldNames(fc, P), 1);
        assert.equal(fc.features[0].properties.label, `${cur.n} (anc. ${old})`);
        assert.equal(fc.features[1].properties.label, cur.n);
    });
    await t('vieille carte : les tuiles d’un fond historique de l’app, calées sur le cadre, 64 au plus', async () => {
        const fc = await S.vieux_plan.load({bbox: [2.36, 48.83, 2.41, 48.85], width: 1200, options: {bg: 'etatmajor'}});
        assert.equal(fc.features.length, 0); assert.equal(fc.image.kind, 'tiles'); assert.equal(fc.image.bg, 'etatmajor');
        assert.ok(fc.image.tiles.length > 0 && fc.image.tiles.length <= 64);
        assert.ok(fc.image.z >= 6 && fc.image.z <= 15);
        const W = Math.min(...fc.image.tiles.map(x => x.bbox[0])), E = Math.max(...fc.image.tiles.map(x => x.bbox[2])), So = Math.min(...fc.image.tiles.map(x => x.bbox[1])), N = Math.max(...fc.image.tiles.map(x => x.bbox[3]));
        assert.ok(W <= 2.36 && E >= 2.41 && So <= 48.83 && N >= 48.85, 'le cadre est couvert');
        assert.match(fc.image.attribution, /IGN/); assert.ok(tilesAsked.every(b => b === 'etatmajor'));
        assert.ok((await S.vieux_plan.load({bbox: [-5, 42, 8, 51], width: 4000})).image.tiles.length <= 64);
        assert.equal((await S.vieux_plan.load({})).notice.kind, 'nobbox');
    });

    await t('avec le vrai moteur (heritage-carte-libre.js chargé APRÈS) : les sources attendent puis s’enregistrent, le « placer » aussi ; calques image', async () => {
        const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, performance, TextDecoder, fetch: async () => ({ok: false})};
        sb.window.window = sb.window; vm.createContext(sb);
        vm.runInContext(`window.globalThis = window; ${fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carte-libre-sources.js'), 'utf8').replace("typeof window !== 'undefined' ? window : globalThis", 'window')}`, sb, {filename: 'sources.js'});
        const ext = sb.window.LCNDA_EXT; assert.ok(ext.carteLibrePending.length >= 11, 'en attente');
        const cl = path.join(appRoot, 'assets/js/heritage-carte-libre.js');
        if (fs.existsSync(cl)) {
            vm.runInContext(`(function(){ const window = this.window; const globalThis = this.window; ${fs.readFileSync(cl, 'utf8')} }).call(this)`, sb, {filename: 'carte-libre.js'});
            assert.ok(ext.carteLibre?.registerSource);
            await new Promise(r => setTimeout(r, 450));
            for (const k of ['arr_plm', 'osm_streets', 'famille_adresses', 'vieux_plan', 'rues_ancetres']) assert.ok(ext.carteLibre.sources[k], k);
            assert.equal(ext.carteLibrePending.length, 0);
            assert.equal(ext.carteLibre.sources.osm_streets.bbox, true);
        }
        const L = await S.vieux_plan.imageLayers([2.36, 48.83, 2.41, 48.85], {bg: 'cassini'});
        assert.ok(L.length && L.every(l => l.type === 'image' && /^tuile:cassini\//.test(l.style.href) && l.style.bbox.length === 4));
        const fc = await S.vieux_plan.load({bbox: [2.36, 48.83, 2.41, 48.85], params: {bg: 'ohm'}, spec: {view: {width: 800}}}); assert.equal(fc.image.bg, 'ohm', 'options lues dans ctx.params');
    });

    /* ── 2. Le serveur ── */
    console.log('2. Serveur (php -S, réseau simulé)');
    const phpPath = findPhp([devBundledPhp()]);
    if (!phpPath) { console.log('  (PHP introuvable : partie sautée)'); console.log(`\n${pass} ✓, ${fail} ✗`); process.exit(fail ? 1 : 0); }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cl-'));
    const site = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cl-site-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const g = pts => pts.map(([lon, lat]) => ({lat, lon}));
    const OVERPASS = {elements: [
        {type: 'way', id: 1, tags: {highway: 'residential', name: 'Rue de Charenton'}, geometry: g([[2.372, 48.851], [2.38, 48.846], [2.39, 48.840], [2.395, 48.836]])},
        {type: 'way', id: 2, tags: {highway: 'secondary', name: 'Avenue Daumesnil'}, geometry: g([[2.372, 48.845], [2.40, 48.835]])},
        {type: 'way', id: 3, tags: {highway: 'footway'}, geometry: g([[2.38, 48.84], [2.381, 48.841]])},
        {type: 'way', id: 4, tags: {highway: 'residential', name: 'Rue de Bercy'}, geometry: g([[2.37, 48.84], [2.385, 48.832]])},
        {type: 'way', id: 5, tags: {waterway: 'river', name: 'La Seine'}, geometry: g([[2.36, 48.845], [2.40, 48.825]])},
        {type: 'way', id: 6, tags: {leisure: 'park', name: 'Jardin de Reuilly'}, geometry: g([[2.388, 48.840], [2.391, 48.840], [2.391, 48.842], [2.388, 48.842], [2.388, 48.840]])},
        {type: 'relation', id: 7, tags: {boundary: 'administrative', 'ref:INSEE': '75056', name: 'Paris'}, members: [
            {type: 'way', role: 'outer', geometry: g([[2.3, 48.8], [2.45, 48.8], [2.45, 48.9]])}, {type: 'way', role: 'outer', geometry: g([[2.45, 48.9], [2.3, 48.9], [2.3, 48.8]])}]}]};
    fs.writeFileSync(path.join(site, 'overpass.json'), JSON.stringify(OVERPASS));
    fs.writeFileSync(path.join(site, 'ban.json'), JSON.stringify({type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: [2.3809, 48.8455]}, properties: {label: '12 Rue de Charenton 75012 Paris', score: 0.97, type: 'housenumber', citycode: '75112'}}]}));
    const callsLog = path.join(site, 'calls.log');
    const calls = () => (fs.existsSync(callsLog) ? fs.readFileSync(callsLog, 'utf8').trim().split('\n').filter(Boolean) : []);
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1', LCNDA_TEST_CL_DIR: site};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$t = fn($tag) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$tag' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,is_start,living_status,is_private) VALUES(1,'Jean','MAZAUD','male',1,'deceased',0),(2,'Paul','DURAND','male',0,'living',0),(3,'Marie','LACOMBE','female',0,'deceased',1),(4,'Anne','VALOMBRE','female',0,'unknown',0)");
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Paris 12e','France',48.8396,2.3876),(2,'Tulle','France',45.267,1.77)");
$ev = $pdo->prepare('INSERT INTO events(scope,person_id,event_type_id,date_text,year,place_id,address) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,'BIRT','1850',1850,2,''],[1,'DEAT','1910',1910,1,''],[1,'RESI','1900',1900,1,'12 rue de Charenton'],[1,'RESI','1901',1901,1,'12 rue de Charenton'],[1,'RESI','1902',1902,1,'2 rue de Bercy'],[1,'OCCU','1905',1905,1,'rue de Bercy'],[2,'BIRT','1950',1950,1,''],[2,'RESI','1980',1980,1,'5 rue de Charenton'],
          [3,'BIRT','1850',1850,1,''],[3,'RESI','1890',1890,1,'8 rue de Charenton'],[4,'BIRT','1990',1990,1,''],[4,'RESI','2010',2010,1,'rue de Charenton']] as [$pid,$tag,$dt,$y,$pl,$ad]) { $ev->execute(['person',$pid,$t($tag),$dt,$y,$pl,$ad]); }
$pdo->exec("UPDATE events SET precise_lat=48.8401, precise_lon=2.3802 WHERE year=1900");
$pdo->exec("INSERT INTO census_records(id,year,address,place_id) VALUES(1,1906,'20, rue de Charenton',1),(2,1906,'3 rue de Bercy',1)");
$pdo->exec("INSERT INTO census_members(census_id,person_id,display_name) VALUES(1,1,'Jean MAZAUD'),(2,NULL,'Voisin')");
echo 'ok|' . DATA_DIR . '|' . SHARED_DATA_DIR;`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !String(seed.stdout).startsWith('ok')) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const [, DATA, SHARED] = String(seed.stdout).trim().split('|');
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    const kill = () => { try { proc.kill(); } catch (_) {} };
    process.on('exit', kill);
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 300; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    let cookie = '';
    await fetch(base).then(r => { cookie = (r.headers.get('set-cookie') || '').split(';')[0]; return r.text(); });
    const get = async (action, q = {}) => { const r = await fetch(`${base}api.php?action=${action}&${new URLSearchParams(q)}`, {headers: {Cookie: cookie}}); return {status: r.status, json: await r.json()}; };
    apiImpl = async (a, q) => (await get(a, q)).json;
    const BOX = [2.37, 48.83, 2.40, 48.85];
    const ctx = {bbox: BOX, insee: '75056'};
    const kioskOn = () => { const pw = spawnSync(phpPath, ['-r', 'echo password_hash("secret1", PASSWORD_DEFAULT);'], {encoding: 'utf8'}).stdout; fs.writeFileSync(path.join(DATA, 'consultation.json'), JSON.stringify({hash: pw, since: '2026-12-03'})); };
    const kioskOff = () => fs.rmSync(path.join(DATA, 'consultation.json'), {force: true});
    try {
        await t('Overpass : seulement le cadre (et le code INSEE de la commune), aucun nom ; rues classées avenue / rue / chemin, eau, parcs, limite', async () => {
            const fc = await S.osm_streets.load(ctx);
            assert.equal(fc.notice, undefined, JSON.stringify(fc.notice));
            const c = calls(); assert.equal(c.length, 1); assert.match(c[0], /^overpass\.json https:\/\/overpass-api\.de\/api\/interpreter data=/);
            const ql = decodeURIComponent(c[0].split(' data=')[1].replace(/\+/g, ' '));
            assert.doesNotMatch(ql, NAMES); assert.doesNotMatch(ql, /Charenton|Bercy/);
            assert.ok(ql.includes('[bbox:48.8300,2.3700,48.8500,2.4000]'), ql);
            const strings = (ql.match(/"[^"]*"/g) || []).map(s => s.slice(1, -1));
            assert.ok(strings.every(s => /^(highway|waterway|natural|leisure|landuse|boundary|ref:INSEE|water|park|forest|wood|administrative|75056|\^\([a-z_|]+\)\$)$/.test(s)), strings.join(' '));
            assert.deepEqual(fc.features.map(f => [f.properties.name, f.properties.k]).sort(), [['Avenue Daumesnil', 'avenue'], ['Rue de Bercy', 'rue'], ['Rue de Charenton', 'rue']]);
            const water = await S.osm_water.load(ctx), parks = await S.osm_parks.load(ctx), lim = await S.osm_boundary.load(ctx);
            assert.equal(calls().length, 1, 'une seule requête pour les quatre calques');
            assert.equal(water.features.length, 1); assert.equal(parks.features[0].geometry.type, 'Polygon'); assert.equal(lim.features[0].geometry.type, 'Polygon');
            assert.match(fc.attribution, /© contributeurs OpenStreetMap/); assert.equal(fc.licence, 'ODbL 1.0');
        });
        await t('gardé : relu sans appel, puis hors ligne (le site ne répond plus) ; un autre cadre hors ligne : message clair', async () => {
            const r1 = await get('cl_streets', {bbox: BOX.join(','), insee: '75056'});
            assert.equal(r1.json.cached, true); assert.equal(calls().length, 1);
            fs.renameSync(path.join(site, 'overpass.json'), path.join(site, 'overpass.off'));
            const r2 = await get('cl_streets', {bbox: BOX.join(','), insee: '75056', fresh: 1});
            assert.equal(r2.json.ok, true); assert.equal(r2.json.stale, true); assert.equal(r2.json.features.length, 6);
            const r3 = await get('cl_streets', {bbox: '2.30,48.86,2.33,48.88'});
            assert.equal(r3.json.ok, false); assert.equal(r3.json.offline, true); assert.match(r3.json.message, /Pas de connexion/);
            const fc = await S.osm_streets.load({bbox: [2.30, 48.86, 2.33, 48.88]}); assert.equal(fc.features.length, 0); assert.equal(fc.notice.kind, 'offline');
            assert.equal((await get('cl_streets', {bbox: '1,45,3,47'})).json.too_big, true);
            assert.equal((await get('cl_streets', {bbox: 'x'})).status, 422);
            fs.renameSync(path.join(site, 'overpass.off'), path.join(site, 'overpass.json'));
        });
        let items = null;
        await t('géocodage : base d’abord ; BAN seulement pour les morts connus, avec numéro + rue + commune, jamais un nom ; vivant, peut-être vivant, confidentiel : jamais en ligne', async () => {
            const before = calls().length;
            const r = await get('cl_places', {bbox: BOX.join(','), geocode: 1, online: 1});
            assert.equal(r.status, 200, JSON.stringify(r.json));
            items = r.json.items;
            const ban = calls().slice(before); assert.equal(ban.length, 3, ban.join('\n'));
            assert.ok(items.filter(i => i.address === '12 rue de Charenton').every(i => i.via === 'base' && i.lat === 48.8401), 'le point de la base, et la même adresse ailleurs dans la base');
            ban.forEach(l => { assert.match(l, /^ban\.json https:\/\/data\.geopf\.fr\/geocodage\/search\?q=/); assert.doesNotMatch(l, NAMES); });
            const qs = ban.map(l => new URL(l.split(' ')[1]).searchParams.get('q')).sort();
            assert.deepEqual(qs, ['2 rue de Bercy, Paris', '20 rue de Charenton, Paris', 'rue de Bercy, Paris']);
            const by = a => items.find(i => i.address === a);
            assert.equal(by('2 rue de Bercy').precision, 'exact'); assert.equal(by('2 rue de Bercy').via, 'ban');
            assert.equal(by('rue de Bercy').precision, 'street', 'rue seule : point de la rue');
            for (const a of ['5 rue de Charenton', '8 rue de Charenton', 'rue de Charenton']) { assert.equal(by(a).lat, null, a); assert.equal(by(a).living, true, a); }
            assert.equal(items.filter(i => i.kind === 'census').length, 1, 'un foyer sans personne de la base n’est pas un lieu de la famille');
            const again = await get('cl_places', {bbox: BOX.join(','), geocode: 1, online: 1}); assert.equal(calls().length, before + 3, 'gardé : pas de deuxième appel');
            assert.equal(again.json.items.find(i => i.address === '2 rue de Bercy').via, 'ban');
        });
        await t('les trois options « adresse inconnue » : point au milieu de la rue (≈), rue seulement surlignée, rien', async () => {
            const mid = await S.famille_adresses.load({...ctx, options: {unknown: 'mid'}});
            const pts = mid.features.filter(f => f.geometry.type === 'Point');
            const exact = pts.filter(f => !f.properties.approx), approx = pts.filter(f => f.properties.approx);
            assert.equal(exact.length, 4, 'les adresses au numéro (12 deux fois et 20 rue de Charenton, 2 rue de Bercy)');
            assert.ok(approx.length >= 2); assert.ok(approx.every(f => f.properties.label.startsWith('≈ ')));
            const valombre = approx.find(f => f.properties.persons.includes('Anne VALOMBRE')); assert.ok(valombre, 'rue seule non cherchée en ligne : milieu de la rue d’OpenStreetMap');
            assert.equal(valombre.properties.via, 'osm');
            const charenton = OVERPASS.elements[0].geometry; const [x, y] = valombre.geometry.coordinates;
            assert.ok(x > charenton[0].lon && x < charenton[3].lon && y < charenton[0].lat && y > charenton[3].lat, 'sur la rue');
            const street = await S.famille_adresses.load({...ctx, options: {unknown: 'street'}});
            assert.equal(street.features.filter(f => f.geometry.type === 'Point').length, 4, 'seulement les vrais points');
            const lit = street.features.filter(f => f.properties.highlight); assert.ok(lit.length >= 1 && lit.every(f => f.geometry.type === 'LineString'));
            assert.ok(lit.some(f => f.properties.name === 'Rue de Bercy'));
            const none = await S.famille_adresses.load({...ctx, options: {unknown: 'none'}});
            assert.equal(none.features.length, 4); assert.ok(none.features.every(f => !f.properties.approx));
            assert.equal(C.placeItems([{street: 'rue Imaginaire', precision: 'street_unplaced', persons: []}], {unknown: 'mid', streets: {features: []}}).length, 0, 'rien à inventer');
            const rues = await S.rues_ancetres.load(ctx);
            assert.deepEqual(rues.features.map(f => f.properties.name).sort(), ['Rue de Bercy', 'Rue de Charenton']);
            assert.ok(rues.features.find(f => f.properties.name === 'Rue de Charenton').properties.persons.includes('Jean MAZAUD'));
        });
        await t('mode consultation (et invité du wifi) : rien ne part — ni Overpass, ni BAN ; ce qui est gardé reste lisible ; ni vivants ni confidentiels', async () => {
            fs.rmSync(path.join(SHARED, 'cache', 'carte-libre'), {recursive: true, force: true}); // aucune adresse gardée : il faudrait chercher en ligne
            fs.writeFileSync(path.join(site, 'overpass.json'), JSON.stringify(OVERPASS));
            await get('cl_streets', {bbox: BOX.join(','), insee: '75056'}); // gardé avant la consultation
            kioskOn();
            try {
                const before = calls().length;
                const r = await get('cl_streets', {bbox: '2.30,48.86,2.33,48.88'});
                assert.equal(r.json.ok, false); assert.equal(r.json.kiosk, true);
                const kept = await get('cl_streets', {bbox: BOX.join(','), insee: '75056', fresh: 1}); assert.equal(kept.json.ok, true); assert.equal(kept.json.cached, true);
                const p = await get('cl_places', {bbox: BOX.join(','), geocode: 1, online: 1});
                assert.equal(p.json.kiosk, true); assert.equal(p.json.sent, 0);
                assert.ok(p.json.items.every(i => !i.living), 'vivants et confidentiels cachés');
                assert.ok(p.json.items.every(i => i.persons.every(x => !/DURAND|LACOMBE|VALOMBRE/.test(x.name))));
                assert.equal(calls().length, before, 'aucun appel');
                const fc = await S.osm_streets.load({bbox: [2.30, 48.86, 2.33, 48.88]}); assert.equal(fc.notice.kind, 'kiosk');
            } finally { kioskOff(); }
        });
        await t('« placer à l’adresse » (source famille du moteur) : seulement si demandé ; le point exact remplace la commune, rue seule → ≈', async () => {
            const P = S.famille_adresses.placer;
            const feats = [{type: 'Feature', geometry: {type: 'Point', coordinates: [2.3876, 48.8396]}, properties: {id: 0, label: 'Domicile', address: ''}}];
            assert.equal(await P(feats, {params: {}}), feats, 'sans params.atAddress : rien ne change');
            const r = await get('cl_places', {geocode: 1, online: 0}); const ev = r.json.items.find(i => i.address === '2 rue de Bercy'), st = r.json.items.find(i => i.address === 'rue de Bercy');
            const out = await P([{type: 'Feature', geometry: {type: 'Point', coordinates: [2.3876, 48.8396]}, properties: {id: ev.id, label: 'Domicile'}},
                {type: 'Feature', geometry: {type: 'Point', coordinates: [2.3876, 48.8396]}, properties: {id: st.id, label: 'Métier'}}], {params: {atAddress: true}});
            assert.deepEqual(out[0].geometry.coordinates, [2.3809, 48.8455]); assert.equal(out[0].properties.approx, false);
            assert.equal(out[1].properties.approx, true); assert.match(out[1].properties.label, /^≈ /);
        });
        await t('à propos : les trois sources, leur licence et ce qui part', async () => {
            const r = await get('cl_about');
            assert.deepEqual(r.json.sources.map(s => s.key), ['osm', 'ban', 'ign']);
            assert.ok(r.json.sources.every(s => /^https:\/\//.test(s.url) && s.licence));
        });
    } finally { kill(); fs.rmSync(dir, {recursive: true, force: true}); fs.rmSync(site, {recursive: true, force: true}); }
    console.log(`\n${pass} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
