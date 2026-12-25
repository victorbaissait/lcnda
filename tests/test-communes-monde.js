#!/usr/bin/env node
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🏘 Communes du monde, téléchargées pays par pays (assets/js/heritage-communes-monde.js, lib/grands_packs.php lot « w »,
 * scripts/communes-monde/, assets/data/geo/communes-monde.json) :
 *     node tests/test-communes-monde.js
 * Le pack d'essai tests/fixtures/communes-monde/tw-communes_de.json.gz a été fait par le vrai script
 * (scripts/communes-monde/sources.sh + build.js) depuis tests/fixtures/communes-monde/de-essai.osm : deux communes inventées
 * en Bavière, Valombre (09199001) et Mazaudheim (09199002), et un Landkreis (niveau 6, code à 5 chiffres) qui doit être écarté.
 * 1. Sans serveur (bac à sable, pas de réseau) : l'index livré (pays, poids, sources, licences) ; « ⤓ Télécharger les communes de
 *    l'Allemagne (≈ X Mo) » ; installé → le niveau « Communes (villes) » apparaît pour ce pays ; une carte colorée par commune ; des
 *    événements fictifs (MAZAUD, LACOMBE, DURAND) comptés dans la bonne commune (coordonnées, puis code, puis nom ; un lieu d'un autre
 *    pays n'est pas pris par son nom) ; la source de la Carte libre ; désinstallé → le niveau part ; consultation → rien ne part.
 * 2. Serveur (php -S) et navigateur (Playwright, sinon sauté) : la version GitHub remplacée par un dossier local ; installer par le
 *    bouton de l'app (taille, empreinte vérifiées), le pack servi par le routeur, lu par la carte ; 🗑 désinstaller puis ↶ ; en
 *    consultation : le sommaire en ligne n'est pas lu, aucun téléchargement ; aucune requête hors de 127.0.0.1.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {spawn, spawnSync} = require('node:child_process');

const root = path.resolve(__dirname, '..');
const FIX = path.join(__dirname, 'fixtures/communes-monde/tw-communes_de.json.gz');
let failed = 0;
const steps = [], step = (name, fn) => steps.push([name, fn]);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const J = v => JSON.parse(JSON.stringify(v));

/* ── 1. bac à sable : les cartes des diagrammes et le module, un faux « grands packs » ── */
const asked = [], gpCalls = [];
let installedPacks = {};
const sandbox = {window: {}, console, setTimeout, clearTimeout, performance, TextDecoder, Response, Blob, DecompressionStream, CustomEvent: class {},
    fetch: async url => {
        const rel = String(url).split('?')[0]; asked.push(rel);
        if (/^https?:/.test(rel)) throw new Error('réseau interdit : ' + rel);
        // le pack d'essai sert aussi pour deux « États » d'un pays découpé (tw-communes_us_ak, tw-communes_us_al)
        const pk = (rel.match(/^assets\/data\/(tw-communes_[a-z_]+)\.json\.gz$/) || [])[1];
        const file = pk ? (installedPacks[pk] ? FIX : null) : path.join(root, rel);
        if (!file || !fs.existsSync(file)) return {ok: false, status: 404, json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0)};
        const b = fs.readFileSync(file); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)};
    }};
vm.createContext(sandbox);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-communes-monde.js']) vm.runInContext(fs.readFileSync(path.join(root, 'assets/js', f), 'utf8'), sandbox, {filename: f});
const ext = sandbox.window.LCNDA_EXT, R = ext.diagramRender, DC = ext.diagramCartes, CM = ext.communesMonde;
ext.grandsPacks = {fmtSize: b => `${(Math.round(b / 1e5) / 10).toLocaleString('fr-FR')} Mo`,
    status: async () => ({packs: J(installedPacks)}),
    install: async ids => { for (const id of [].concat(ids)) { gpCalls.push(['install', id]); installedPacks[id] = {size: fs.statSync(FIX).size}; } return true; }, // comme app-grands-packs.js : un id ou une liste
    remove: async id => { gpCalls.push(['remove', id]); delete installedPacks[id]; }};
const titles = svg => (svg.match(/<title>[^<]*/g) || []).map(x => x.slice(7));
const draw = async (o, rows, W = 700) => { const s = await R.KINDS.choropleth.resolve({kind: 'choropleth', o, series: [{name: 'Naissances'}], rows}); return R.svg(s, W); };
const EV = [ // fictifs : MAZAUD né à Valombre (coordonnées), LACOMBE mariée à Mazaudheim (seulement le nom), DURAND (code officiel), VALOMBRE en France
    {who: 'Pierre MAZAUD', what: 'naissance', place: 'Valombre', lat: 48.05, lon: 11.05, country: 'Allemagne'},
    {who: 'Marie LACOMBE', what: 'mariage', place: 'Mazaudheim', country: 'Allemagne'},
    {who: 'Jean DURAND', what: 'décès', place: '?', code: '09199002'},
    {who: 'Louise MAZAUD', what: 'baptême', place: 'Valombre', lat: 48.02, lon: 11.09},
    {who: 'Paul VALOMBRE', what: 'naissance', place: 'Valombre', country: 'France'}];

step('l’index livré : pays, poids, sources et licences ; aucun pack livré avec l’app', async () => {
    const ix = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/geo/communes-monde.json'), 'utf8'));
    assert.ok(ix.countries.length >= 20, `${ix.countries.length} pays`);
    for (const c of ['DE', 'IT', 'ES', 'PT', 'NL', 'PL', 'AT', 'CA', 'BR', 'DZ']) { const e = ix.countries.find(x => x.c === c); assert.ok(e && e.size > 0 && e.size < 3e6 && e.n && e.licence && e.pack === `tw-communes_${c.toLowerCase()}`, c); }
    for (const c of ['FR', 'BE', 'CH', 'LU']) assert.ok(!ix.countries.some(x => x.c === c), `${c} : déjà livré avec l’app`);
    assert.deepEqual(fs.readdirSync(path.join(root, 'assets/data')).filter(f => /^tw-/.test(f)), [], 'aucun pack tw-* livré');
    const conf = JSON.parse(fs.readFileSync(path.join(root, 'scripts/communes-monde/pays.json'), 'utf8'));
    for (const c of conf.countries) assert.ok(ix.countries.some(x => x.c === c.c), `${c.c} dans l’index`);
    const lic = fs.readFileSync(path.join(root, 'assets/data/geo/LICENCES.txt'), 'utf8');
    for (const w of ['communes-monde.json', 'tw-communes_', 'ODbL 1.0', 'geoBoundaries', 'CC BY 4.0', 'EuroGeographics', 'lien seulement']) assert.ok(lic.includes(w), `LICENCES.txt : ${w}`);
    await CM.index(); await CM.refresh();
    assert.equal(CM.countryName('DE'), 'Allemagne'); assert.ok(CM.approx('tw-communes_de') > 0);
});
step('pas installé : pas de niveau « Communes », le bouton « ⤓ Télécharger les communes d’Allemagne (≈ X Mo) »', async () => {
    assert.ok(!CM.isInstalled('DE'));
    assert.ok(!DC.paysLevels('DE').some(l => l[0] === 'com'), JSON.stringify(DC.paysLevels('DE')));
    const h = CM.offerHtml('DE'); assert.match(h, /data-cmw-install="DE"/); assert.match(h, /Télécharger les communes d’Allemagne \(≈ \d+,\d Mo\)/); assert.match(h, /rien de personnel n’est envoyé/);
    assert.match(CM.offerHtml('AQ'), /pas encore proposées/); // l'Antarctique : aucun jeu
    const opts = R.KINDS.choropleth.options.filter(o => o.k === 'cmw'); assert.equal(opts.length, 1, 'la case « Télécharger » dans les réglages de la carte');
    assert.match(opts[0].html({o: {map: 'pays', country: 'DE'}}), /Télécharger les communes/); assert.ok(!opts[0].when({o: {map: 'fr'}}), 'seulement pour « Un autre pays… »');
    assert.ok(!asked.includes('assets/data/tw-communes_de.json.gz'), 'rien demandé avant le clic');
});
step('installé : le niveau « Communes (villes) » apparaît ; carte colorée par commune ; codes et noms', async () => {
    assert.ok(await CM.install('DE')); assert.deepEqual(gpCalls.at(-1), ['install', 'tw-communes_de']);
    assert.ok(CM.isInstalled('DE'));
    const L = J(DC.paysLevels('DE')); assert.deepEqual(L.at(-1), ['com', 'w-DE-communes', 'Communes (villes)']);
    assert.ok(R.KINDS.choropleth.options.some(o => o.k === 'level' && o.when({o: {map: 'pays', country: 'DE'}}) && o.choices.some(c => c[0] === 'com')), 'la case « Niveau de détail » propose les communes');
    assert.match(CM.offerHtml('DE'), /installées/); assert.match(CM.offerHtml('DE'), /data-cmw-remove="DE"/);
    const svg = await draw({map: 'pays', country: 'DE', level: 'com', hoverAll: true}, [{label: 'Valombre', s0: 3}, {label: 'DE-09199002', s0: 1}, {label: 'Nulle part', s0: 2}]);
    const t = titles(svg); assert.ok(t.some(x => /^Valombre (\(09199001\) )?: 3/.test(x)), t.join(' | ')); assert.ok(t.some(x => /^Mazaudheim (\(09199002\) )?: 1/.test(x)), 'code officiel avec le préfixe du pays');
    assert.match(svg, /Nulle part/); assert.match(svg, /OpenStreetMap/); assert.doesNotMatch(svg, /NaN|undefined|Infinity|data-geo-wait/);
    const b = DC.loaded('w-DE-communes'); assert.equal(b.zones.length, 2, 'le Landkreis (niveau 6) n’est pas une commune');
    assert.deepEqual(J(b.zones.map(z => [z.id, z.name, z.parent])), [['09199001', 'Valombre', 'DE-BY'], ['09199002', 'Mazaudheim', 'DE-BY']]);
    assert.ok(b.zones[0].alt.includes('Valombre-la-Grande'), 'autres noms (name:fr…)'); assert.ok(DC.loaded('adm1-DE'), 'les Länder lus aussi (homonymes)');
    assert.equal(DC.matchCommune(b, 'Valombre (Bavière)').z?.id, '09199001', 'nom + région');
});
step('événements fictifs : MAZAUD, LACOMBE, DURAND comptés dans la bonne commune ; VALOMBRE (France) pas pris par son nom', async () => {
    const b = await CM.load('DE');
    assert.equal(CM.placeOf(b, EV[0])?.id, '09199001', 'coordonnées (point dans le polygone)');
    assert.equal(CM.placeOf(b, EV[1])?.id, '09199002', 'nom');
    assert.equal(CM.placeOf(b, EV[2])?.id, '09199002', 'code officiel');
    assert.equal(CM.placeOf(b, EV[3])?.id, '09199001');
    assert.equal(CM.placeOf(b, EV[4]), null, 'un lieu d’un autre pays');
    const r = CM.countEvents(b, EV); assert.deepEqual(J([...r.byCode].sort()), [['09199001', 2], ['09199002', 2]]); assert.equal(r.unplaced, 1);
    const pl = {name: 'Valombre', lat: 48.05, lon: 11.05, country: 'Allemagne', n: 1}; assert.equal(DC.zoneOfPlace(b, pl)?.id, '09199001', '« Depuis l’app » (fillZones)');
});
step('Carte libre : « Communes : Allemagne » (comptes) ; un pays pas installé dit quoi télécharger', async () => {
    const fc = await CM.sourceDef('DE').load({events: EV, bbox: [10.5, 47.5, 11.5, 48.5]});
    assert.equal(fc.features.length, 2); assert.equal(fc.features.find(f => f.properties.code === '09199001').properties.count, 2);
    assert.equal(fc.features[0].geometry.type, 'MultiPolygon'); assert.match(fc.attribution, /OpenStreetMap/); assert.match(fc.licence, /ODbL/);
    const far = await CM.sourceDef('DE').load({bbox: [0, 0, 1, 1]}); assert.equal(far.features.length, 0, 'seulement le cadre');
    const it = await CM.sourceDef('').load({params: {country: 'IT'}}); assert.equal(it.notice.kind, 'install'); assert.match(it.notice.text, /Télécharger les communes d’Italie \(≈/); assert.match(it.notice.html, /data-cmw-install="IT"/);
    assert.equal((await CM.sourceDef('').load({params: {}})).notice.kind, 'nobbox');
});
step('désinstallé : le niveau part, le fond est oublié', async () => {
    assert.ok(await CM.remove('DE')); assert.deepEqual(gpCalls.at(-1), ['remove', 'tw-communes_de']);
    assert.ok(!CM.isInstalled('DE')); assert.ok(!DC.paysLevels('DE').some(l => l[0] === 'com')); assert.equal(DC.loaded('w-DE-communes'), null);
    assert.match(CM.offerHtml('DE'), /data-cmw-install="DE"/);
});
step('tous les pays : qualité, continent, source ; UK/IE/SK/SI mis de côté (lien seulement) ; les États-Unis par État', async () => {
    const ix = JSON.parse(fs.readFileSync(path.join(root, 'assets/data/geo/communes-monde.json'), 'utf8'));
    assert.ok(ix.countries.length >= 150, `${ix.countries.length} pays`);
    for (const e of ix.countries) {
        assert.ok(['complet', 'partiel', 'approximatif'].includes(e.q), `${e.c} : qualité ${e.q}`); assert.ok(e.ct, `${e.c} : continent`);
        assert.doesNotMatch(JSON.stringify(e), /GADM/i, `${e.c} : pas de GADM`);
        if (e.off) { assert.equal(e.licenceStatus, 'à vérifier', e.c); assert.ok(!e.pack && !e.parts && /^https:\/\//.test(e.url), e.c); continue; }
        assert.ok(e.licence && e.source && /^https:\/\//.test(e.url), `${e.c} : licence et source`);
        for (const x of e.parts || [e]) assert.ok(x.size > 0 && x.size <= 21e6, `${e.c} ${x.p || ''} : ${x.size} o (≤ ~20 Mo par pack)`);
    }
    assert.deepEqual(ix.countries.filter(e => e.off).map(e => e.c).sort(), ['GB', 'IE', 'SI', 'SK']);
    const lic = require(path.join(root, 'scripts/communes-monde/licences.js')).OUVERTES;
    for (const c of JSON.parse(fs.readFileSync(path.join(root, 'scripts/communes-monde/pays.json'), 'utf8')).countries.filter(c => c.src === 'gb')) assert.ok(lic[c.gbLicence], `${c.c} : licence ouverte (${c.gbLicence})`);
    // 🇬🇧 mis de côté : une mention honnête et le lien, pas de bouton, install refusé
    const gb = CM.offerHtml('GB'); assert.match(gb, /licence n’a pas encore pu être lue/); assert.match(gb, /href="https:\/\//); assert.doesNotMatch(gb, /data-cmw-install/);
    let n = gpCalls.length; assert.equal(await CM.install('GB'), false); assert.equal(gpCalls.length, n, 'rien demandé pour GB');
    // qualité affichée
    assert.match(CM.qualHtml(ix.countries.find(e => e.c === 'DE')), /complet/); assert.match(CM.qualHtml(ix.countries.find(e => e.c === 'IN')), /approximatif/);
    // 🇺🇸 découpé : on choisit les États ; deux installés → une seule carte réunie
    assert.ok(CM.isSplit('US')); const us = ix.countries.find(e => e.c === 'US'); assert.ok(us.parts.length >= 50, `${us.parts.length} États`);
    assert.match(CM.offerHtml('US'), /data-cmw-choose="US"/); assert.doesNotMatch(CM.offerHtml('US'), /data-cmw-install="US"/);
    assert.ok(CM.packsOf('US').includes('tw-communes_us_ca')); assert.equal(CM.packName('tw-communes_us_ca'), 'États-Unis · Californie');
    n = gpCalls.length; assert.ok(await CM.install('US', ['tw-communes_us_ak', 'tw-communes_us_al']));
    assert.deepEqual(gpCalls.slice(n), [['install', 'tw-communes_us_ak'], ['install', 'tw-communes_us_al']]);
    assert.ok(CM.isInstalled('US')); assert.deepEqual([...CM.installedPacks('US')].sort(), ['tw-communes_us_ak', 'tw-communes_us_al']);
    const b = await DC.load('w-US-communes'); assert.ok(b.zones.length >= 2, `${b.zones.length} zones réunies`);
    assert.ok(asked.includes('assets/data/tw-communes_us_ak.json.gz') && asked.includes('assets/data/tw-communes_us_al.json.gz'), 'les deux États lus');
    assert.ok(await CM.remove('US')); assert.deepEqual(gpCalls.slice(-2).map(x => x[0]), ['remove', 'remove']); assert.ok(!CM.isInstalled('US'));
});
step('consultation (ou invité du réseau) : rien ne se télécharge, rien ne part', async () => {
    sandbox.window.LCNDA_GUEST = true; const n = gpCalls.length;
    assert.equal(await CM.install('DE'), false); assert.equal(gpCalls.length, n, 'aucun appel');
    assert.doesNotMatch(CM.offerHtml('DE'), /data-cmw-install/); assert.match(CM.offerHtml('DE'), /Mode consultation/);
    delete sandbox.window.LCNDA_GUEST;
    assert.deepEqual(asked.filter(u => /^https?:/.test(u)), [], 'aucune adresse en ligne');
});

/* ── 2. serveur et navigateur ── */
async function serverPart() {
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) {} }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    if (!chromium) { console.log('… navigateur absent : partie 2 sautée'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cmw-')), gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir);
    const buf = fs.readFileSync(FIX); fs.writeFileSync(path.join(gpDir, 'tw-communes_de.json.gz'), buf);
    fs.writeFileSync(path.join(gpDir, 'telech-w-manifest.json'), JSON.stringify({version: '2026-12-03', packs: {'tw-communes_de': {name: 'tw-communes_de.json.gz', size: buf.length,
        sha256: crypto.createHash('sha256').update(buf).digest('hex'), built: '2026-12-03', rows: 2, licence: 'ODbL 1.0 — © les contributeurs d’OpenStreetMap', source: 'OpenStreetMap (essai)'}}}));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1)");
$t = (int) $pdo->query("SELECT id FROM event_types WHERE scope='person' AND gedcom_tag='BIRT'")->fetchColumn();
if (!$t) { $pdo->exec("INSERT INTO event_types(scope,slug,label,gedcom_tag) VALUES('person','naissance-essai','Naissance','BIRT')"); $t = (int) $pdo->lastInsertId(); }
$pdo->exec("INSERT INTO places(id,name,country,latitude,longitude) VALUES(1,'Mazaudheim','Allemagne',48.05,11.15),(2,'Valombre-sul-Po','Italie',NULL,NULL),(3,'Lacombe','France',45.5,3.1)");
foreach ([1, 1, 2, 3] as $pl) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,place_id,date_text,year) VALUES('person',1,?,?,'1850',1850)")->execute([$t, $pl]); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch(), errs = [], outside = [];
    const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => { outside.push(r.request().url()); return r.abort(); });
        const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.communesMonde && window.LCNDA_EXT?.grandsPacks && window.LCNDA_EXT?.diagramCartes, null, {timeout: 30000});
        await t('serveur : avant, pas de niveau ; ⤓ installer par le bouton (vérifié, rangé), le routeur le sert, le niveau apparaît', async () => {
            const before = await p.evaluate(async () => { await window.LCNDA_EXT.communesMonde.index(); return [window.LCNDA_EXT.diagramCartes.paysLevels('DE').map(l => l[0]), (await fetch('assets/data/tw-communes_de.json.gz')).status]; });
            assert.ok(!before[0].includes('com')); assert.equal(before[1], 404, 'pas servi avant l’installation');
            await p.evaluate(() => { const d = document.createElement('div'); d.id = 'cmw-essai'; d.innerHTML = window.LCNDA_EXT.communesMonde.offerHtml('DE'); document.body.appendChild(d); });
            assert.match(await p.textContent('#cmw-essai'), /Télécharger les communes d’Allemagne \(≈/);
            await p.click('#cmw-essai [data-cmw-install="DE"]');
            await p.waitForFunction(() => window.LCNDA_EXT.communesMonde.isInstalled('DE'), null, {timeout: 20000});
            const st = await p.evaluate(async () => (await window.LCNDA_APP.api('gp_status')).packs['tw-communes_de']);
            assert.equal(st.rows, 2); assert.match(st.licence, /ODbL/);
            assert.ok(fs.existsSync(path.join(tmp, 'grands-packs/tw-communes_de.json.gz')), 'rangé dans le dossier des données');
            const after = await p.evaluate(async () => { const b = await window.LCNDA_EXT.diagramCartes.load('w-DE-communes'); return [window.LCNDA_EXT.diagramCartes.paysLevels('DE').map(l => l[0]), b.zones.map(z => z.name), (await fetch('assets/data/tw-communes_de.json.gz')).headers.get('x-lcnda-donnees')]; });
            assert.ok(after[0].includes('com')); assert.deepEqual(after[1], ['Valombre', 'Mazaudheim']); assert.equal(after[2], 'grand-pack');
            assert.match(await p.textContent('#cmw-essai'), /installées/, 'le bloc se met à jour');
            const n = await p.evaluate(async () => { const C = window.LCNDA_EXT.communesMonde, b = await C.load('DE'); return C.countEvents(b, [{place: 'Mazaudheim', country: 'Allemagne'}, {lat: 48.05, lon: 11.05}]).byCode.size; });
            assert.equal(n, 2);
        });
        await t('serveur : 🗑 désinstaller (le pack n’est plus servi) puis ↶ le remettre', async () => {
            await p.click('#cmw-essai [data-cmw-remove="DE"]');
            await p.waitForFunction(() => !window.LCNDA_EXT.communesMonde.isInstalled('DE'), null, {timeout: 20000});
            assert.equal(await p.evaluate(async () => (await fetch('assets/data/tw-communes_de.json.gz')).status), 404);
            assert.ok(!(await p.evaluate(() => window.LCNDA_EXT.diagramCartes.paysLevels('DE').map(l => l[0]))).includes('com'));
            await p.evaluate(async () => { await window.LCNDA_APP.api('gp_pack_restore', {}, {method: 'POST', body: {id: 'tw-communes_de'}}); window.dispatchEvent(new Event('lcnda:installs-changed')); });
            await p.waitForFunction(() => window.LCNDA_EXT.communesMonde.isInstalled('DE'), null, {timeout: 20000});
        });
        await t('éditeur de diagramme (390 px, sombre) : « 🌍 Un autre pays… » → niveau « Communes (villes) » → Valombre dessinée ; 🗑 dans les réglages ; pas de défilement de côté', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await p.evaluate(() => { window.__ed = window.LCNDA_EXT.openDiagramEditor(null, {kind: 'choropleth'}); });
            await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg', {timeout: 20000});
            await p.click('[data-dg-tab="opts"]');
            await p.selectOption('.h-dg-opts select[data-opt="map"]', 'pays'); await p.waitForSelector('.h-dg-opts [data-cmw-offer="DE"]', {timeout: 10000});
            assert.match(await p.textContent('.h-dg-opts [data-cmw-offer="DE"]'), /Communes d’Allemagne installées/);
            const lv = await p.$$eval('.h-dg-opts select[data-opt="level"] option', els => els.map(e => e.value)); assert.ok(lv.includes('com'), lv.join(','));
            await p.selectOption('.h-dg-opts select[data-opt="level"]', 'com');
            await p.waitForFunction(() => /OpenStreetMap/.test(document.querySelector('[data-dg-preview]')?.innerHTML || '') && !document.querySelector('[data-dg-preview] [data-geo-wait]'), null, {timeout: 20000});
            assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            await p.click('.h-dg-opts [data-cmw-remove="DE"]');
            await p.waitForSelector('.h-dg-opts [data-cmw-install="DE"]', {timeout: 20000});
            const lv2 = await p.$$eval('.h-dg-opts select[data-opt="level"] option', els => els.map(e => e.value)); assert.ok(!lv2.includes('com'), 'le niveau part avec le pack : ' + lv2.join(','));
            assert.ok(await p.evaluate(() => { const b = document.querySelector('.h-dg-opts [data-cmw-install="DE"]'); return b.getBoundingClientRect().right <= window.innerWidth + 1; }), 'le bouton tient dans 390 px');
            await p.evaluate(async () => { await window.LCNDA_APP.api('gp_pack_restore', {}, {method: 'POST', body: {id: 'tw-communes_de'}}); window.dispatchEvent(new Event('lcnda:installs-changed')); document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }); });
            await p.waitForFunction(() => window.LCNDA_EXT.communesMonde.isInstalled('DE'), null, {timeout: 20000});
            await p.setViewportSize({width: 1280, height: 900});
        });
        await t('🗺 Carte, fond « Hors ligne » : les communes installées dessinées dès le zoom 9 (Mazaudheim), source ↗ ODbL ; un pays pas installé → « ⤓ Contours des communes d’Italie (≈ …) », ✕ ; 👪 pays de ma famille (on coche) ; rien sur Internet', async () => {
            await sleep(2500); const out0 = outside.length; // les tuiles en ligne demandées en retard par l'aperçu du diagramme de l'essai d'avant (fond « bw ») ne comptent pas ici
            await p.evaluate(() => { const v = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); v.mapBackground = 'offline'; localStorage.setItem('genealogie-design', JSON.stringify(v));
                const S = window.LCNDA_APP.state; S.mapKeepCenter = true; S.mapCenter = {lat: 48.05, lon: 11.12}; S.mapZoom = 11; window.LCNDA_APP.setModule('carte', false); });
            await p.waitForSelector('#map-stage #map-tiles img.map-tile', {timeout: 20000});
            await p.evaluate(() => { const S = window.LCNDA_APP.state; S.mapCenter = {lat: 48.05, lon: 11.12}; S.mapZoom = 11; window.LCNDA_PARTS.drawMap(); });
            // la tuile du centre : dessinée par le serveur, avec les communes du pack (et le &w= qui change avec ce qui est installé)
            const tile = await p.evaluate(async () => { const z = 11, n = 2 ** z, x = Math.floor((11.15 + 180) / 360 * n), r = 48.05 * Math.PI / 180, y = Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * n);
                const url = window.LCNDA_APP.mapTileUrl('offline', z, x, y); return [url, await (await fetch(url)).text(), await (await fetch(window.LCNDA_APP.mapTileUrl('offline', 8, 136, 88))).text()]; });
            assert.match(tile[0], /action=offline_tile&z=11&.*&w=de$/, tile[0]);
            assert.match(tile[1], />Mazaudheim<\/text>/, 'le nom de la commune sur la tuile'); assert.match(tile[1], /stroke="#b9b09c"/, 'les limites, comme en France');
            assert.doesNotMatch(tile[2], /Mazaudheim/, 'pas de nom au zoom 8');
            await p.waitForFunction(() => /ODbL/.test(document.querySelector('#map-stage .cmw-map')?.textContent || ''), null, {timeout: 10000});
            const attr = await p.evaluate(() => [...document.querySelectorAll('#map-stage .cmw-map a')].map(a => [a.textContent, a.href, a.target]));
            assert.ok(attr.some(([tx, h, tg]) => /ODbL/.test(tx) && h === 'https://www.openstreetmap.org/copyright' && tg === '_blank'), JSON.stringify(attr));
            if (process.env.CMW_SHOTS) { await p.evaluate(() => { document.getElementById('cmw-essai')?.remove(); document.querySelectorAll('.toast').forEach(t => t.remove()); }); await p.screenshot({path: path.join(process.env.CMW_SHOTS, 'carte-hors-ligne-communes-de.png')}); }
            // un pays pas installé (Italie) : la proposition discrète, puis ✕ = ne plus proposer
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await p.evaluate(() => { const S = window.LCNDA_APP.state; S.mapCenter = {lat: 42.5, lon: 12.5}; S.mapZoom = 6; window.LCNDA_PARTS.drawMap(); });
            await p.waitForSelector('#map-stage .cmw-map [data-cmw-install="IT"]', {timeout: 10000});
            assert.match(await p.textContent('#map-stage .cmw-map [data-cmw-install="IT"]'), /Contours des communes d’Italie \(≈ [\d,.]+ Mo\)/);
            assert.ok(await p.evaluate(() => { const b = document.querySelector('#map-stage .cmw-map').getBoundingClientRect(); return b.right <= window.innerWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1; }), 'tient dans 390 px');
            if (process.env.CMW_SHOTS) { await p.evaluate(() => document.querySelector('#map-stage').scrollIntoView({block: 'end'})); await sleep(300); await p.screenshot({path: path.join(process.env.CMW_SHOTS, 'carte-hors-ligne-proposition-it-390-sombre.png')}); }
            await p.click('#map-stage .cmw-map [data-cmw-dismiss="IT"]');
            await p.evaluate(() => window.LCNDA_PARTS.drawMap()); await sleep(600);
            assert.equal(await p.$('#map-stage .cmw-map [data-cmw-install="IT"]'), null, '✕ : plus proposé');
            // 👪 les pays de ma famille : l'Allemagne (installée, par les coordonnées), l'Italie (par le nom du pays, pas cochée), la France déjà dans l'app
            await p.click('#map-stage .cmw-map [data-cmw-family]');
            await p.waitForSelector('dialog[open] .cmw-fam-list', {timeout: 10000});
            const rows = await p.$$eval('dialog[open] .cmw-fam-row input', els => els.map(i => [i.value, i.checked, i.disabled]));
            assert.deepEqual(rows, [['tw-communes_de', true, true], ['tw-communes_it', false, false]], JSON.stringify(rows)); // les packs à télécharger (un pays découpé : un par région)
            assert.match(await p.textContent('dialog[open]'), /Déjà dans l’app : France/);
            assert.match(await p.textContent('dialog[open] [data-cmw-fam-total]'), /Rien de coché/);
            await p.check('dialog[open] .cmw-fam-row input[value="tw-communes_it"]');
            assert.match(await p.textContent('dialog[open] [data-cmw-fam-total]'), /À télécharger : ≈/);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); // fermé sans installer : rien ne part
            assert.equal(fs.existsSync(path.join(tmp, 'grands-packs/tw-communes_it.json.gz')), false);
            // 🌍 tous les pays : recherche, continents, qualité ; GB « licence à vérifier » ; les États-Unis par État (rien coché d'avance)
            await p.click('#map-stage .cmw-map [data-cmw-catalog]');
            await p.waitForSelector('dialog[open] [data-cmw-cat-search]', {timeout: 10000});
            const cat = await p.evaluate(() => { const d = document.querySelector('dialog[open]'); return {groups: [...d.querySelectorAll('[data-cmw-cat-group] summary b')].map(b => b.textContent), rows: d.querySelectorAll('[data-cmw-cat-row]').length,
                q: d.querySelectorAll('.cmw-cat-row .cmw-q').length, wide: document.documentElement.scrollWidth <= window.innerWidth + 1 && d.getBoundingClientRect().right <= window.innerWidth + 1}; });
            assert.ok(cat.groups.length >= 6 && cat.groups.includes('Europe') && cat.groups.includes('Afrique'), cat.groups.join(','));
            assert.ok(cat.rows >= 150 && cat.q >= 150, JSON.stringify(cat)); assert.ok(cat.wide, 'la liste tient dans 390 px');
            await p.fill('dialog[open] [data-cmw-cat-search]', 'royaume-uni');
            const vis = await p.$$eval('dialog[open] [data-cmw-cat-row]:not([hidden])', els => els.map(e => e.textContent));
            assert.equal(vis.length, 1, JSON.stringify(vis)); assert.match(vis[0], /Royaume-Uni/); assert.match(vis[0], /licence à vérifier/); assert.ok(await p.$('dialog[open] [data-cmw-cat-row]:not([hidden]) a[href^="https://"][target="_blank"]'), 'le lien vers la source');
            assert.equal(await p.$('dialog[open] [data-cmw-cat-row]:not([hidden]) [data-cmw-install]'), null, 'pas de bouton pour le Royaume-Uni');
            await p.fill('dialog[open] [data-cmw-cat-search]', 'etats-unis');
            await p.evaluate(() => document.querySelectorAll('.ui-toast [data-toast-x]').forEach(b => b.click())); // « installé / retiré ↶ Annuler » : la souris posée dessus les garde à l’écran, sur ce bouton
            if (process.env.CMW_SHOTS) await p.screenshot({path: path.join(process.env.CMW_SHOTS, 'tous-les-pays-390-sombre.png')});
            await p.click('dialog[open] [data-cmw-cat-row]:not([hidden]) [data-cmw-choose="US"]');
            await p.waitForSelector('dialog[open] [data-cmw-part-search]', {timeout: 10000});
            const st = await p.$$eval('dialog[open] [data-cmw-part-row] input', els => [els.length, els.filter(i => i.checked).length]);
            assert.ok(st[0] >= 50 && st[1] === 0, JSON.stringify(st));
            await p.fill('dialog[open] [data-cmw-part-search]', 'calif');
            assert.deepEqual(await p.$$eval('dialog[open] [data-cmw-part-row]:not([hidden]) input', els => els.map(i => i.value)), ['tw-communes_us_ca']);
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            assert.ok(!fs.readdirSync(path.join(tmp, 'grands-packs')).some(f => /^tw-communes_(us|gb)/.test(f)), 'fermé sans installer : rien');
            assert.deepEqual(outside.slice(out0), [], 'rien sur Internet ' + JSON.stringify(outside.slice(out0)) + ' / avant : ' + out0);
            await p.setViewportSize({width: 1280, height: 900}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme'));
        });
        await t('consultation : le sommaire en ligne n’est pas lu, aucun téléchargement ; les communes installées restent lisibles ; rien hors de 127.0.0.1', async () => {
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x', since: '2026-12-03'}));
            const k = await ctx.newPage(); k.on('pageerror', e => errs.push(e.message));
            await k.goto(base); await k.waitForFunction(() => window.LCNDA_EXT?.communesMonde && window.LCNDA_EXT?.diagramCartes, null, {timeout: 30000});
            const r = await k.evaluate(async () => { const info = await window.LCNDA_APP.api('gp_dl_info'); let start = null; try { start = await window.LCNDA_APP.api('gp_dl_start', {}, {method: 'POST', body: {id: 'tw-communes_de'}}); } catch (e) { start = {error: String(e.message || e)}; }
                await window.LCNDA_EXT.communesMonde.refresh(); return [info, start, window.LCNDA_EXT.communesMonde.offerHtml('DE'), (await window.LCNDA_EXT.communesMonde.load('DE')).zones.length]; });
            assert.ok(r[0].kiosk && !Object.keys(r[0].packs || {}).length, JSON.stringify(r[0])); assert.ok(!r[1]?.id, 'pas de téléchargement : ' + JSON.stringify(r[1]));
            assert.doesNotMatch(r[2], /data-cmw-remove|data-cmw-install/); assert.equal(r[3], 2);
            await k.close(); fs.unlinkSync(path.join(tmp, 'consultation.json'));
            assert.deepEqual(outside.filter(u => !/tile/.test(u)), [], 'rien sur Internet'); assert.deepEqual(errs, []);
        });
    } finally { await browser.close(); proc.kill(); try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {} }
}

(async () => {
    for (const [name, fn] of steps) { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } }
    try { await serverPart(); } catch (e) { failed++; console.log('✗ serveur : ' + (e.stack || e)); }
    console.log(failed ? `\n${failed} échec(s)` : '\nTout est bon.');
    process.exit(failed ? 1 : 0);
})();
