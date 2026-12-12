'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🗺️ Carte, 🖌 Cartes à dessiner, 🌳 Arbre décoratif — ajouts v2b :   node tests/test-outils-v2b.js
 *  (assets/js/heritage-carte-v2b.js, heritage-carte-libre-v2b.js, heritage-arbre-deco-v2b.js, lib/outils_v2b.php)
 *  serveur : routes v2b_flows (naissance → décès, sans les fiches confidentielles) et v2b_marriages ;
 *  navigateur (Playwright ; sinon sauté), base neuve (MAZAUD, LACOMBE, DURAND, VALOMBRE ; un implexe ; une personne vivante) :
 *    Carte : 62 ➶ flux, 63 ▣ carte de situation (tuiles hors ligne), 64 🏷 noms sans chevauchement (↶), 65 ⤒ GPX / GeoJSON,
 *            66 📏 règle et Σ sélection, 67 ⛰ relief (IGN seulement, désactivé avec la raison), 68 🧩 feuilles A4/A3 (PDF), 📐 mise en page ;
 *    Cartes à dessiner : 93 🌐 WMS (licence, source, kiosque), 94 🔗 jointure, 95 ⊕ regroupement, 96 ◔ camemberts, 97 📖 carte-récit ;
 *    Arbre décoratif : 69 ⏳ sablier (vivants masqués), 70 ⟲ implexe, 71 couleurs selon un critère, 72 ⚭ mariage, 73 noms des générations,
 *            74 ▦ QR code, 75 🧩 feuilles et 📐 ;
 *    390 px en clair et en sombre : rien ne déborde ; aucune erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; }; const eq = (a, b, m) => { assert.deepStrictEqual(a, b, m); n++; };
const t = async (name, fn) => { await fn(); console.log(`  ✓ ${name}`); };

// les sources : réglages listés des deux côtés, aucune « Personne #id », jamais confirm()
const FILES = ['heritage-carte-v2b.js', 'heritage-carte-libre-v2b.js', 'heritage-arbre-deco-v2b.js'].map(f => path.join(appRoot, 'assets/js', f));
const SRC = FILES.map(f => fs.readFileSync(f, 'utf8')).join('\n');
const APPJS = fs.readFileSync(path.join(appRoot, 'assets/js/app.js'), 'utf8'), APIPHP = fs.readFileSync(path.join(appRoot, 'api.php'), 'utf8'), INDEX = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
for (const k of ['genealogie-outils-v2b', 'genealogie-tile-wms']) ok(APPJS.includes(`'${k}'`) && APIPHP.includes(`'${k}'`), `${k} : dans SITE_DEFAULT_KEYS et site_defaults_allowed_keys`);
ok(!/Personne #|fiche n°/.test(SRC), 'jamais « Personne #id »');
ok(!/\bconfirm\s*\(/.test(SRC), 'jamais confirm()');
ok(['heritage-carte-v2b.js', 'heritage-carte-libre-v2b.js', 'heritage-arbre-deco-v2b.js'].every(f => new RegExp(`assets/js/${f}\\?v=\\d+`).test(INDEX)), 'les trois fichiers chargés par index.php (?v=)');
ok(/^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl$/m.test(fs.readFileSync(path.join(appRoot, 'assets/i18n/src/outils-v2b.tsv'), 'utf8')), 'textes : assets/i18n/src/outils-v2b.tsv');
ok(!/overpass|scrap/i.test(SRC.replace(/pas d’Overpass|no Overpass/gi, '')), 'aucune Overpass, aucun aspirateur de site');

const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
(async () => {
    let pw = null; for (const p of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(p); break; } catch (_) {} }
    if (!pw) { console.log('  – navigateur : sauté (Playwright absent)'); console.log(`✓ outils-v2b : ${n} vérifications`); return; }
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const phpPath = findPhp([devBundledPhp()]);
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-outils-v2b-'));
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1' };
    fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$ins = $p->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status,is_private,is_start) VALUES(?,?,?,?,?,?,?)');
foreach ([[1,'Paul','MAZAUD','male','deceased',0,1],[2,'Jean','MAZAUD','male','deceased',0,0],[3,'Marie','LACOMBE','female','deceased',0,0],[4,'Pierre','MAZAUD','male','deceased',0,0],
  [5,'Anne','DURAND','female','deceased',0,0],[6,'Louis','LACOMBE','male','deceased',0,0],[7,'Rose','VALOMBRE','female','deceased',0,0],[8,'Jacques','MAZAUD','male','deceased',1,0],
  [9,'Jeanne','VALOMBRE','female','deceased',0,0],[10,'Henri','LACOMBE','male','deceased',0,0],[11,'Claude','MAZAUD','male','deceased',0,0],[12,'Léa','MAZAUD','female','living',0,0],
  [13,'Odile','DURAND','female','deceased',0,0]] as $r) $ins->execute($r);
$pl = $p->prepare('INSERT INTO places(id,name,country,latitude,longitude) VALUES(?,?,?,?,?)');
foreach ([[1,'Tulle','France',45.2667,1.7700],[2,'Brive-la-Gaillarde','France',45.1589,1.5331],[3,'Ussel','France',45.5481,2.3097],[4,'Égletons','France',45.4064,2.0486]] as $r) $pl->execute($r);
$fam = $p->prepare('INSERT INTO families(id,partner1_id,partner2_id) VALUES(?,?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,0)');
foreach ([[1,2,3,1],[2,4,5,2],[3,6,7,3],[4,8,9,4],[5,10,9,6],[6,1,13,11],[7,11,null,12]] as [$f,$a,$b,$c]) { $fam->execute([$f,$a,$b]); $kid->execute([$f,$c]); }
$p = null; require 'lib/bootstrap.php'; $pdo = db();
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,family_id,event_type_id,date_text,year,sort_date,place_id) VALUES(?,?,?,?,?,?,?,?)");
foreach ([[1,'BIRT',1900,1],[1,'DEAT',1970,1],[2,'BIRT',1870,2],[2,'DEAT',1940,1],[3,'BIRT',1875,3],[3,'DEAT',1950,1],[4,'BIRT',1840,2],[5,'BIRT',1845,4],[6,'BIRT',1848,3],
  [7,'BIRT',1850,3],[8,'BIRT',1810,4],[8,'DEAT',1880,2],[9,'BIRT',1815,3],[10,'BIRT',1812,3],[11,'BIRT',1930,1],[12,'BIRT',1962,2],[13,'BIRT',1905,2]] as [$id,$t,$y,$pl])
  $ev->execute(['person',$id,null,$tag($t),(string) $y,$y,"$y-01-01",$pl]);
foreach ([[1,1898,1],[2,1868,2],[6,1928,1]] as [$f,$y,$pl]) $ev->execute(['family',null,$f,$tag('MARR'),"12 MAY $y",$y,"$y-05-12",$pl]);
echo $tag('BIRT') && $tag('MARR') ? 'ok' : 'no-types';`], { cwd: appRoot, encoding: 'utf8', env });
      if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); } }
    const port = await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await pw.chromium.launch();
    const watch = page => { const errors = []; page.on('pageerror', e => errors.push('pageerror ' + e.message)); page.on('dialog', d => { errors.push('dialogue natif : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::/.test(m.text())) errors.push('console ' + m.text()); }); return errors; };
    const ready = () => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openVectorEditor && window.LCNDA_EXT?.vectorMapV2b && window.LCNDA_EXT?.carteLibreV2b && window.LCNDA_EXT?.decorTreeV2b && window.LCNDA_EXT?.decorTreeInternals && window.LCNDA_EXT?.carteLibre;
    // le plan de la Corrèze : 4 villes (deux noms se gênent), situé
    const GEO = {n: 45.7, s: 45.0, w: 1.3, e: 2.5, lat: 45.35, lon: 1.9, name: 'Corrèze'};
    const proj = (lat, lon) => { const m = l => Math.log(Math.tan(Math.PI / 4 + l * Math.PI / 360)); return [(lon - GEO.w) / (GEO.e - GEO.w) * 1000, (m(GEO.n) - m(lat)) / (m(GEO.n) - m(GEO.s)) * 800]; };
    const sym = (id, name, lat, lon, k = 'dot_city') => { const [x, y] = proj(lat, lon); return {id, type: 'msym', name, x: x - 8, y: y - 8, w: 16, h: 16, map: {k, name, ls: 14}}; };
    const MAPDOC = {w: 1000, h: 800, bg: '#ffffff', kind: 'map', objs: [sym('s1', 'Tulle', 45.2667, 1.77), sym('s2', 'Saint-Lacombe-sur-Corrèze', 45.2667, 1.80, 'dot_village'), sym('s3', 'Brive-la-Gaillarde', 45.1589, 1.5331), sym('s4', 'Ussel', 45.5481, 2.3097)],
        map: {on: true, style: 'modern', geo: GEO}};
    try {
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
        await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
        const page = await ctx.newPage(); const errors = watch(page);
        await page.goto(base); await page.waitForFunction(ready, null, {timeout: 30000});
        const api = (action, params = {}) => page.evaluate(([a, p]) => window.LCNDA_APP.api(a, p), [action, params]);

        await t('serveur : v2b_flows (sans les fiches confidentielles), v2b_marriages', async () => {
            const f = await api('v2b_flows', {mode: 'naissance_deces'});
            const pairs = (f.flows || []).map(x => `${x.from.name}>${x.to.name}:${x.n}`).sort();
            eq(pairs, ['Brive-la-Gaillarde>Tulle:1', 'Ussel>Tulle:1'], 'naissance → décès : 2 chemins, jamais celui de la fiche confidentielle (Égletons → Brive)');
            ok(!JSON.stringify(f).match(/Jacques|MAZAUD|LACOMBE/), 'aucun nom de personne dans les flux');
            const pe = await api('v2b_flows', {mode: 'parents_enfants'});
            ok((pe.flows || []).some(x => x.from.name === 'Brive-la-Gaillarde' && x.to.name === 'Tulle') && (pe.flows || []).some(x => x.from.name === 'Tulle' && x.to.name === 'Brive-la-Gaillarde') && !(pe.flows || []).some(x => x.from.name === 'Égletons'), 'parents → enfants : Brive → Tulle, Tulle → Brive ; jamais depuis la fiche confidentielle');
            const m = await api('v2b_marriages', {ids: '1,2,3,4,5,13'});
            const c = (m.couples || []).find(x => [x.a, x.b].sort().join() === '2,3');
            ok(c && c.year === 1898 && /Tulle/.test(c.place), 'mariage de Jean et Marie : 1898, Tulle');
            ok(!(m.couples || []).some(x => [x.a, x.b].includes(6)), 'seulement les couples demandés');
        });

        // l'éditeur de plan, onglet 🗺️ ; on garde le contexte passé aux outils v2b
        await page.evaluate(doc => { const V = window.LCNDA_EXT.vectorMapV2b, run = V.run; V.run = (k, c) => { window.__v2b = c; return run(k, c); }; window.__vx = window.LCNDA_EXT.openVectorEditor({doc, name: 'Les MAZAUD en Corrèze'}); }, MAPDOC);
        await page.waitForSelector('.vx-dlg [data-vx-stage]'); await page.waitForTimeout(500);
        await page.evaluate(() => { const b = document.querySelector('.vx-dlg [data-vx-tab="map"]'); b.hidden = false; b.click(); }); await page.waitForSelector('.vx-dlg [data-vm2b]');
        const walk = () => page.evaluate(() => { const out = []; const w = (l, layer) => (l || []).forEach(o => { out.push({...o, _layer: layer, children: undefined, src: o.src ? String(o.src).slice(0, 22) : undefined, kids: (o.children || []).length}); if (o.children) w(o.children, o.layer ? o.name : layer); }); w(window.__v2b.ed.doc().objs, ''); return out; });
        const closeDlg = () => page.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].filter(x => !x.classList.contains('vx-dlg')).pop(); if (d) { d.close(); d.remove(); } });
        const submit = () => page.evaluate(() => [...document.querySelectorAll('dialog[open]')].filter(x => !x.classList.contains('vx-dlg')).pop().querySelector('form').requestSubmit());
        const top = s => `dialog[open]:not(.vx-dlg) ${s}`;

        await t('Carte : le panneau 🧭 « Plus d’outils de carte »', async () => {
            const keys = await page.$$eval('.vx-dlg [data-vm2b]', b => b.map(x => x.dataset.vm2b));
            eq(keys, ['flows', 'inset', 'labels', 'import', 'measure', 'measuresel', 'relief', 'tiles', 'layout'], '9 boutons');
            await page.click('.vx-dlg [data-vm2b="measuresel"]'); await page.waitForTimeout(200);
            ok(await page.evaluate(() => !!window.__v2b?.ed?.doc && !!window.__v2b.mapDoc), 'le contexte du plan arrive aux outils');
            await page.evaluate(() => document.querySelector('.vx-dlg [data-vm-cmd="layers"]').click()); await page.waitForTimeout(200); // 🗂 les calques d’un plan
        });

        await t('62 ➶ flèches de flux : naissance → décès, épaisseur selon le nombre', async () => {
            await page.click('.vx-dlg [data-vm2b="flows"]'); await page.waitForSelector(top('select[name=mode]'));
            ok(await page.$(top('[name=color]')), 'couleur (champ commun)');
            await submit(); await page.waitForTimeout(600);
            const all = await walk(), g = all.find(o => o.name === 'Flux (migrations)');
            ok(g && g.kids === 2 && g._layer, 'un groupe « Flux (migrations) » de 2 flèches, dans un calque');
            ok(all.some(o => /^Brive-la-Gaillarde → Tulle \(1\)$/.test(o.name)) && all.filter(o => o.name === 'Pointe').length === 2, 'chaque flèche : trait + pointe, nommée par les lieux');
            ok(!all.some(o => /Égletons/.test(o.name || '')), 'rien de la fiche confidentielle');
            const f = await page.evaluate(() => { const V = window.LCNDA_EXT.vectorMapV2b; return V.flowObjs([{from: {name: 'A', lat: 45.2, lon: 1.5}, to: {name: 'B', lat: 45.5, lon: 2.3}, n: 1}, {from: {name: 'C', lat: 45.2, lon: 1.5}, to: {name: 'D', lat: 45.27, lon: 1.77}, n: 9}], V.projOf({n: 45.7, s: 45, w: 1.3, e: 2.5}, 1000, 800), {color: '#c0392b', wmax: 12, curve: true, head: true}).map(g => g.children[0].sw); });
            ok(f[1] > f[0] * 2, 'plus de personnes → trait plus épais');
        });

        await t('63 ▣ carte de situation (tuiles hors ligne de l’app)', async () => {
            await page.click('.vx-dlg [data-vm2b="inset"]'); await page.waitForSelector(top('select[name=bg]'), {state: 'attached'});
            await page.evaluate(() => { const f = [...document.querySelectorAll('dialog[open]')].pop().querySelector('form'); f.bg.value = 'offline'; f.bg.dispatchEvent(new Event('change', {bubbles: true})); f.scale.value = 'x5'; });
            await submit(); await page.waitForFunction(() => { const f = (l) => (l || []).some(o => o.name === 'Carte de situation' || f(o.children)); return f(window.__v2b.ed.doc().objs); }, null, {timeout: 20000});
            const all = await walk();
            ok(all.some(o => o.type === 'image' && /^data:image\/jpeg/.test(o.src || '')) && all.some(o => o.name === 'Cadre du plan' && o.stroke === '#c0392b'), 'une image et le cadre rouge du plan');
            ok(all.find(o => o.name === 'Carte de situation')._layer, 'dans un calque (habillage)');
        });

        await t('64 🏷 noms sans chevauchement, ↶ Annuler', async () => {
            const r = await page.evaluate(() => window.LCNDA_EXT.vectorMapV2b.placeLabels(window.__v2b));
            eq(r.total, 4, '4 noms'); ok(r.moved >= 1, 'au moins un nom déplacé');
            const pos = await page.evaluate(() => window.__v2b.ed.doc().objs.flatMap(o => o.children || [o]).filter(o => o.type === 'msym').map(o => o.map.lpos || 'right'));
            ok(pos.some(p => p !== 'right'), 'Saint-Lacombe ne reste pas sur Tulle');
            ok(await page.locator('.toast button').filter({hasText: 'Annuler'}).count(), '↶ Annuler proposé');
            await page.locator('.toast button').filter({hasText: 'Annuler'}).last().click(); await page.waitForTimeout(200);
            const back = await page.evaluate(() => window.__v2b.ed.doc().objs.flatMap(o => o.children || [o]).filter(o => o.type === 'msym').every(o => !o.map.lpos || o.map.lpos === 'right'));
            ok(back, '↶ les noms reviennent');
            await page.evaluate(() => window.LCNDA_EXT.vectorMapV2b.placeLabels(window.__v2b));
        });

        await t('65 ⤒ importer un GPX et un GeoJSON (lus ici, rien d’exécuté)', async () => {
            const gpx = `<?xml version="1.0"?><gpx version="1.1" creator="essai"><trk><name>Chemin des moulins</name><trkseg><trkpt lat="45.27" lon="1.77"/><trkpt lat="45.30" lon="1.85"/><trkpt lat="45.35" lon="1.95"/></trkseg></trk><wpt lat="45.40" lon="2.05"><name>Moulin VALOMBRE</name></wpt></gpx>`;
            await page.click('.vx-dlg [data-vm2b="import"]'); await page.waitForSelector(top('input[type=file]'));
            await page.setInputFiles(top('input[type=file]'), {name: 'moulins.gpx', mimeType: 'application/gpx+xml', buffer: Buffer.from(gpx)});
            await submit(); await page.waitForTimeout(800);
            let all = await walk();
            ok(all.some(o => o.type === 'path' && o.name === 'Chemin des moulins') && all.some(o => o.type === 'msym' && o.name === 'Moulin VALOMBRE'), 'trace → route, point → symbole, avec leurs noms');
            await page.click('.vx-dlg [data-vm2b="import"]'); await page.waitForSelector(top('input[type=file]'));
            await page.setInputFiles(top('input[type=file]'), {name: 'piege.html', mimeType: 'text/html', buffer: Buffer.from('<script>window.__pwned=1</script>')});
            await submit(); await page.waitForTimeout(400);
            ok(await page.evaluate(() => !window.__pwned) && await page.$(top('input[type=file]')), 'un fichier qui n’est pas une carte : refusé, la fenêtre reste');
            await closeDlg();
            const gj = {type: 'FeatureCollection', features: [{type: 'Feature', properties: {nom: 'Pré LACOMBE'}, geometry: {type: 'Polygon', coordinates: [[[1.9, 45.3], [1.95, 45.3], [1.95, 45.33], [1.9, 45.33], [1.9, 45.3]]]}}]};
            const r = await page.evaluate(async gj => { const sets = await window.LCNDA_EXT.carteLibreOutils.readFile('pre.geojson', new TextEncoder().encode(JSON.stringify(gj))); return window.LCNDA_EXT.vectorMapV2b.addFeatures(window.__v2b, sets.flatMap(s => s.fc.features), {impLine: 'track', impZone: 'field', impSym: 'pin', impNames: true}, 'pre.geojson'); }, gj);
            all = await walk(); ok(r && all.some(o => o.type === 'path' && o.closed && o.name === 'Pré LACOMBE'), 'GeoJSON : une zone fermée');
        });

        await t('66 📏 règle (distance, surface) et Σ de la sélection', async () => {
            await page.click('.vx-dlg [data-vm2b="measure"]'); await page.waitForSelector('.v2b-ruler');
            const b = await page.locator('.vx-dlg [data-vx-svg]').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2;
            await page.mouse.click(cx - 120, cy); await page.mouse.click(cx + 120, cy); await page.waitForTimeout(150);
            ok(/Distance : [\d,]+ km/.test(await page.textContent('.v2b-ruler')), 'distance en km');
            await page.mouse.click(cx, cy + 120); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
            ok(/Surface : [\d,]+ (km²|ha)/.test(await page.textContent('.v2b-ruler')), 'surface dès 3 points');
            await page.click('.v2b-ruler [data-v2b-keep]'); await page.waitForTimeout(200);
            ok(!await page.$('.v2b-ruler') && (await walk()).some(o => o.name === 'Mesure' && o.type === 'group'), '📌 gardée sur la carte, la règle se ferme');
            const s = await page.evaluate(() => { const V = window.LCNDA_EXT.vectorMapV2b, d = window.__v2b.ed.doc(); const sq = {id: 'q', type: 'path', closed: true, pts: [{x: 100, y: 100}, {x: 200, y: 100}, {x: 200, y: 200}, {x: 100, y: 200}]}, ln = {id: 'l', type: 'path', pts: [{x: 300, y: 300}, {x: 400, y: 300}]};
                return V.measureSelection({ed: {doc: () => d, selObjs: () => [sq, ln]}}); });
            const mpp = (2.5 - 1.3) * 111320 * Math.cos(45.35 * Math.PI / 180) / 1000;
            ok(Math.abs(s.len - 500 * mpp) < 1 && Math.abs(s.area - 1e4 * mpp * mpp) < 10 && s.gap > 0, 'Σ : longueur, surface, écart en vraies unités');
        });

        await t('67 ⛰ relief : la source officielle de l’app (IGN), sinon désactivé avec la raison', async () => {
            const r = await page.evaluate(() => { const V = window.LCNDA_EXT.vectorMapV2b; return {fr: V.reliefState({map: {geo: {n: 45.7, s: 45, w: 1.3, e: 2.5}}}), it: V.reliefState({map: {geo: {n: 42, s: 41.5, w: 12, e: 12.8}}}), none: V.reliefState({map: {}}),
                pane: V.paneHtml({on: true, geo: {n: 42, s: 41.5, w: 12, e: 12.8}}, {map: {geo: {n: 42, s: 41.5, w: 12, e: 12.8}}}), src: !!window.LCNDA_EXT.mapBackgrounds?.ign_relief}; });
            ok(r.src && r.fr.ok, 'en France, en ligne : le relief de l’IGN (déjà dans les fonds de l’app)');
            ok(!r.it.ok && /France/.test(r.it.why) && /data-vm2b="relief"[^>]*disabled/.test(r.pane) && /data-v2b-relief-why/.test(r.pane), 'hors de France : bouton désactivé, raison écrite');
            ok(!r.none.ok && /Situe/.test(r.none.why), 'plan non situé : la raison');
            await ctx.setOffline(true); const off = await page.evaluate(() => window.LCNDA_EXT.vectorMapV2b.reliefState({map: {geo: {n: 45.7, s: 45, w: 1.3, e: 2.5}}})); await ctx.setOffline(false);
            ok(!off.ok && /Internet/.test(off.why), 'hors ligne : rien d’inventé');
            await page.click('.vx-dlg [data-vm2b="relief"]'); await page.waitForSelector(top('input[name=op]'));
            ok(/Licence Ouverte/.test(await page.textContent('dialog[open]:not(.vx-dlg)')), 'la licence et la source sont dites');
            await submit(); await page.waitForTimeout(1500);
            ok(await page.$(top('input[name=op]')) && !(await walk()).some(o => o.name === 'Relief (estompage IGN)'), 'tuiles refusées (pas de réseau ici) : rien n’est posé, la fenêtre reste');
            await closeDlg();
        });

        await t('68 🧩 impression en plusieurs feuilles (A4/A3, recouvrement, repères) et 📐 mise en page', async () => {
            const pl = await page.evaluate(() => window.LCNDA_EXT.tiledPrint.plan({w: 1000, h: 800, sheet: 'a4', orient: 'port', cols: 3, overlap: 10}));
            eq([pl.cols, pl.rows, Math.round(pl.posterW)], [3, 2, 562], 'A4 portrait × 3 en largeur : 3 × 2 feuilles, 56 cm');
            const a3 = await page.evaluate(() => window.LCNDA_EXT.tiledPrint.plan({w: 1000, h: 800, sheet: 'a3', orient: 'land', cols: 2, overlap: 15}));
            ok(a3.sw === 420 && a3.ov === 15, 'A3 paysage, recouvrement 15 mm');
            await page.click('.vx-dlg [data-vm2b="tiles"]'); await page.waitForSelector(top('.v2b-plan'));
            ok(/feuilles/.test(await page.textContent('dialog[open]:not(.vx-dlg)')), 'l’aperçu du découpage');
            await closeDlg();
            const pdf = await page.evaluate(async () => { const d = JSON.parse(JSON.stringify(window.__v2b.ed.doc())); d.objs = d.objs.filter(o => !/situation|Relief/.test(o.name || '')); const b = await window.LCNDA_EXT.tiledPrint.pdf({doc: d, title: 'Les MAZAUD', plan: window.LCNDA_EXT.tiledPrint.plan({w: d.w, h: d.h, cols: 2}), dpi: 60}); const txt = new TextDecoder('latin1').decode(new Uint8Array(await b.arrayBuffer())); return {size: b.size, head: txt.slice(0, 5), pages: (txt.match(/\/Type\s*\/Page[^s]/g) || []).length, count: window.LCNDA_EXT.tiledPrint.plan({w: d.w, h: d.h, cols: 2}).count}; });
            ok(pdf.head === '%PDF-' && pdf.size > 2000, 'un vrai PDF');
            eq([pdf.count, pdf.pages], [4, 5], 'plan d’assemblage + 2 × 2 feuilles');
            ok(await page.evaluate(() => !!window.LCNDA_EXT.layoutKit?.openEditor), 'l’atelier de mise en page est là');
            await page.evaluate(() => { const K = window.LCNDA_EXT.layoutKit; window.__lkOpen = K.openEditor; K.openEditor = a => { window.__lk = {name: a.name, items: a.doc?.pages?.[0]?.items?.length ?? (JSON.stringify(a.doc).match(/"kind"|"type":"frame"/g) || []).length, hasImg: /data:image\/jpeg/.test(JSON.stringify(a.doc))}; }; });
            await page.click('.vx-dlg [data-vm2b="layout"]'); await page.waitForFunction(() => window.__lk, null, {timeout: 15000});
            ok(await page.evaluate(() => window.__lk.hasImg), '📐 la carte en image dans une page de l’atelier');
            await page.evaluate(() => { window.LCNDA_EXT.layoutKit.openEditor = window.__lkOpen; delete window.__lk; });
        });
        await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); })); await page.waitForTimeout(200);

        await t('93 🌐 mes fonds WMS (licence, source, liste commune, kiosque)', async () => {
            const r = await page.evaluate(() => { const C = window.LCNDA_EXT.carteLibreV2b; return {http: C.checkWms('http://wms.exemple.org/wms', 'GEOL'), key: C.checkWms('https://wms.exemple.org/wms?apikey=123', 'GEOL'), bad: C.checkWms('https://wms.exemple.org/wms', '<x>'), good: C.checkWms('https://wms.exemple.org/wms', 'GEOLOGIE'),
                url: C.wmsUrl({base: 'https://wms.exemple.org/wms?map=a&LAYERS=zzz', layer: 'GEOLOGIE', fmt: 'png'}, 5, 16, 11)}; });
            ok(r.http && r.key && r.bad && r.good === '', 'adresse https sans clé, couche simple');
            ok(/SERVICE=WMS&REQUEST=GetMap&VERSION=1\.3\.0&LAYERS=GEOLOGIE/.test(r.url) && /CRS=EPSG:3857&BBOX=[-\d.,]+&WIDTH=256/.test(r.url) && /map=a/.test(r.url) && !/zzz/.test(r.url), 'GetMap EPSG:3857, paramètres réservés remplacés');
            await page.evaluate(() => window.LCNDA_EXT.carteLibreV2b.fondsDialog()); await page.waitForSelector(top('[name=attr]'));
            ok(/licence/i.test(await page.textContent(top('.v2b-warn'))), 'avertissement licence / mention');
            await page.fill(top('[name=label]'), 'Géologie VALOMBRE'); await page.fill(top('[name=url]'), 'https://wms.exemple.org/wms'); await page.fill(top('[name=layer]'), 'GEOLOGIE');
            await submit(); await page.waitForTimeout(200);
            ok(await page.$(top('[name=attr]')), 'sans source à citer : refusé');
            await page.fill(top('[name=attr]'), '© Exemple — Licence Ouverte'); await submit(); await page.waitForTimeout(200);
            ok(await page.$(top('[name=attr]')), 'sans la case licence : refusé');
            await page.check(top('[name=ok]')); await submit(); await page.waitForTimeout(300);
            const s = await page.evaluate(() => { const L = JSON.parse(localStorage.getItem('genealogie-tile-wms') || '[]'), id = L[0]?.id; return {n: L.length, attr: L[0]?.attr, bg: !!window.LCNDA_EXT.mapBackgrounds[id], url: window.LCNDA_APP.mapTileUrl(id, 5, 16, 11), cat: (window.LCNDA_EXT.tileCategories.find(c => c.id === 'mine_wms')?.items || []).length, id}; });
            ok(s.n === 1 && s.attr === '© Exemple — Licence Ouverte' && s.bg && s.cat === 1, 'gardé, dans la liste commune des fonds (« Mes fonds WMS »)');
            ok(/SERVICE=WMS/.test(s.url), 'utilisable par toutes les cartes (mapTileUrl)');
            const k = await page.evaluate(id => { const S = window.LCNDA_APP.state, was = S.kiosk; S.kiosk = true; const u = window.LCNDA_EXT.mapBackgrounds[id].url(5, 16, 11); S.kiosk = was; return u; }, s.id);
            eq(k, '', 'en kiosque : jamais montré');
            ok(await page.locator('.toast button').filter({hasText: 'Annuler'}).count(), '↶ Annuler proposé');
        });

        // une carte à dessiner : 2 zones, 8 points (6 serrés), un tableau
        const SPEC = {title: 'Les DURAND en Corrèze', view: {bbox: [1.3, 45.0, 2.5, 45.7], width: 900, height: 620}, layers: [
            {id: 'z', type: 'source', name: 'Cantons', data: {type: 'FeatureCollection', features: [{type: 'Feature', properties: {name: 'Tulle-Nord', code: '19A'}, geometry: {type: 'Polygon', coordinates: [[[1.6, 45.2], [1.95, 45.2], [1.95, 45.45], [1.6, 45.45], [1.6, 45.2]]]}},
                {type: 'Feature', properties: {name: 'Ussel-Est', code: '19B'}, geometry: {type: 'Polygon', coordinates: [[[2.1, 45.4], [2.45, 45.4], [2.45, 45.65], [2.1, 45.65], [2.1, 45.4]]]}}]}, style: {}},
            {id: 'p', type: 'source', name: 'Naissances', data: {type: 'FeatureCollection', features: [[1.70, 45.30, 'Naissance'], [1.701, 45.301, 'Naissance'], [1.702, 45.30, 'Décès'], [1.70, 45.302, 'Mariage'], [1.703, 45.303, 'Naissance'], [1.704, 45.30, 'Décès'], [2.3, 45.5, 'Naissance'], [2.31, 45.55, 'Décès']]
                .map(([x, y, cat]) => ({type: 'Feature', properties: {cat}, geometry: {type: 'Point', coordinates: [x, y]}}))}, style: {}}]};
        await t('94 🔗 joindre un tableau aux zones (par nom, sans accents ni majuscules)', async () => {
            const r = await page.evaluate(spec => { const C = window.LCNDA_EXT.carteLibreV2b, L = {id: 'z', style: {v2bJoin: {key: 'name', cols: ['habitants', 'note'], rows: {[C.keyOf('TULLE-NORD')]: ['12 500', 'bourg'], [C.keyOf('ussel-est')]: ['8000', 'montagne']}, name: 'cantons.csv'}}};
                const out = C.filter(spec.layers[0].data, L, {spec}); return out.features.map(f => [f.properties.habitants, f.properties.note]); }, SPEC);
            eq(r, [[12500, 'bourg'], [8000, 'montagne']], 'les colonnes jointes (nombres reconnus)');
            const wb = await page.evaluate(() => window.LCNDA_EXT.carteLibreV2b.wbRows({sheets: [{cells: {A1: {v: 'Canton'}, B1: {v: 'Habitants'}, A2: {v: 'Tulle-Nord'}, B2: {v: 12500}}}]}));
            ok(wb && JSON.stringify(wb).includes('Tulle-Nord'), 'un classeur du Tableur se lit comme un tableau');
        });
        await t('95 ⊕ regrouper les points proches ; 96 ◔ camemberts par zone ; légende', async () => {
            const svg = await page.evaluate(async spec => { const s = JSON.parse(JSON.stringify(spec)); s.layers[1].style.v2bCluster = 40; s.v2bPies = {zone: 'z', mode: 'pts', pts: 'p', prop: 'cat', r: 24, legend: true, title: 'Répartition par zone'}; return (await window.LCNDA_EXT.carteLibre.render(s)).svg; }, SPEC);
            ok(/data-v2b-cluster="6"/.test(svg), '6 points serrés → une pastille « 6 »');
            ok(/data-v2b-pies="2"/.test(svg) && /data-v2b-pielegend/.test(svg) && />Naissance</.test(svg), '2 camemberts et leur légende');
            const cols = await page.evaluate(async spec => { const s = JSON.parse(JSON.stringify(spec)); s.layers[0].data.features.forEach((f, i) => Object.assign(f.properties, {hommes: 10 + i, femmes: 12})); s.v2bPies = {zone: 'z', mode: 'cols', cols: ['hommes', 'femmes'], legend: false}; return (await window.LCNDA_EXT.carteLibre.render(s)).svg; }, SPEC);
            ok(/data-v2b-pies="2"/.test(cols) && !/data-v2b-pielegend/.test(cols), 'camemberts de colonnes chiffrées, légende masquable');
            const tools = await page.evaluate(() => { const C = window.LCNDA_EXT.carteLibre; return [...['v2b-fonds', 'v2b-join', 'v2b-pies', 'v2b-story'].map(k => !!C.tools[k]), ...['v2b-layout', 'v2b-tiles'].map(k => !!C.exporters[k])]; });
            ok(tools.every(Boolean), 'outils et exports branchés dans Cartes à dessiner');
        });
        await t('97 📖 carte-récit : étapes qui défilent, page HTML sans script', async () => {
            const steps = [{id: 'a', title: 'Le moulin de Tulle', text: 'Les MAZAUD y travaillent.', bbox: [1.6, 45.2, 1.95, 45.45]}, {id: 'b', title: 'Vers Ussel', text: 'Rose VALOMBRE s’y marie.', bbox: [2.1, 45.4, 2.45, 45.65]}];
            const html = await page.evaluate(async ([spec, steps]) => window.LCNDA_EXT.carteLibreV2b.storyHtml({...spec, v2bStory: {steps}}), [SPEC, steps]);
            ok(/Le moulin de Tulle/.test(html) && /Vers Ussel/.test(html) && (html.match(/<svg/g) || []).length >= 2, 'une page : un titre, un texte et une carte par étape');
            ok(!/<script/i.test(html), 'sans aucun script');
            await page.evaluate(([spec, steps]) => window.LCNDA_EXT.carteLibreV2b.playStory({...spec, v2bStory: {steps}}), [SPEC, steps]);
            await page.waitForSelector('.v2b-story-dlg[open]'); await page.waitForTimeout(600);
            ok(/Vers Ussel/.test(await page.textContent('.v2b-story-dlg')) && await page.$('.v2b-story-dlg svg'), '▶ le récit se lit, la carte suit');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        });
        await t('Cartes à dessiner : l’outil s’ouvre avec les ajouts', async () => {
            await page.evaluate(spec => window.LCNDA_EXT.carteLibre.open(JSON.parse(JSON.stringify(spec))), SPEC);
            await page.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000}); await page.waitForTimeout(600);
            ok(await page.$('dialog.cl-tool[open]'), 'ouverte');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); })); await page.waitForTimeout(200);
        });

        const BASE = {person: 1, orient: 'auto', theme: 'classique', colors: 'branch', layoutNames: 'two', title: 'Les MAZAUD', subtitle: '', titlePos: 'bottom', dates: true, empty: true, frame: true, genLabels: true, leaves: false, format: 'a3'};
        const find = (doc, pred) => { const out = []; const w = l => (l || []).forEach(o => { if (pred(o)) out.push(o); w(o.children); }); w(doc.objs); return out; };
        const build = o => page.evaluate(o => window.LCNDA_EXT.decorTreeInternals.build(o), {...BASE, ...o});
        await t('69 ⏳ sablier : ascendants en haut, descendants en bas, vivants masqués', async () => {
            const d = await build({shape: 'hourglass', gens: 3, hgDown: 2});
            const names = find(d, o => o.type === 'group' && !o.layer).map(g => g.name), txt = JSON.stringify(d);
            ok(names.some(x => /^2\. .*Jean/.test(x)) && names.some(x => /Claude/.test(x)), 'les parents en haut, l’enfant en bas');
            ok(!/Léa/.test(txt) && /Personne vivante/.test(txt), 'la petite-fille vivante : « Personne vivante »');
            ok(find(d, o => o.layer && o.name === 'Liens')[0].children.length >= 3 && find(d, o => o.layer && o.name === 'Générations')[0].children.some(x => x.text === 'Enfants'), 'liens et noms des rangées (Enfants…)');
            const ys = ['2.', 'Claude'].map(k => { const g = find(d, o => o.type === 'group' && (o.name || '').includes(k))[0]; return g.children[0].y; });
            ok(ys[0] < ys[1], 'ascendants au-dessus des descendants');
        });
        await t('70 ⟲ implexe ; 71 couleurs selon un critère ; 72 ⚭ mariage ; 73 générations ; 74 ▦ QR code', async () => {
            const d = await build({shape: 'boxesV', gens: 4, implexe: true, colors: 'surname', marriage: true, marrWhat: 'yearplace', genStyle: 'names', qr: true, qrUrl: 'https://exemple.org/arbre-mazaud'});
            const marked = find(d, o => o.stroke === '#d4145a'); ok(marked.length >= 2, 'Jeanne VALOMBRE, deux fois : ses deux cases entourées');
            ok(find(d, o => o.name === 'Implexe' && /⟲ Implexe : 1 ancêtre/.test(o.text || '')).length === 1, 'la note « ⟲ Implexe »');
            const leg = find(d, o => o.layer && o.name === 'Légende des couleurs')[0]; ok(leg && /MAZAUD/.test(JSON.stringify(leg)) && /LACOMBE/.test(JSON.stringify(leg)), 'légende : une couleur par nom de famille');
            const fills = new Set(find(d, o => o.type === 'group' && /^\d+\. /.test(o.name || '') && /MAZAUD/.test(o.name)).map(g => g.children.find(c => c.fill)?.fill)); ok(fills.size >= 1, 'les MAZAUD d’une même couleur');
            const mar = find(d, o => o.layer && o.name === 'Mariages')[0]; ok(mar && mar.children.some(x => x.text === '⚭ 1898, Tulle'), '⚭ 1898, Tulle sur le lien de Jean et Marie');
            ok(find(d, o => o.layer && o.name === 'Générations')[0].children.some(x => x.text === 'Arrière-grands-parents'), 'générations : Arrière-grands-parents');
            const qr = find(d, o => o.type === 'group' && o.name === 'QR code')[0]; ok(qr && qr.children.some(c => c.type === 'svgpath' && c.d.length > 200) && /L’arbre en ligne/.test(JSON.stringify(qr)), '▦ QR code et sa légende');
            const nq = await build({shape: 'tree', gens: 3, qr: true, qrUrl: 'javascript:alert(1)'}); ok(!find(nq, o => o.name === 'QR code').length, 'adresse refusée : pas de QR code');
            const c3 = await build({shape: 'tree', gens: 3, colors: 'century'}); ok(/XIXᵉ siècle/.test(JSON.stringify(find(c3, o => o.layer && o.name === 'Légende des couleurs'))), 'siècle de naissance : XIXᵉ siècle');
            const old = await build({shape: 'boxesV', gens: 3}); ok(!find(old, o => o.stroke === '#d4145a').length && !find(old, o => o.name === 'Mariages').length && find(old, o => o.layer && o.name === 'Générations')[0].children.some(x => x.text === 'Grands-parents'), 'sans les choix : l’arbre d’avant');
        });
        await t('75 la fenêtre de l’arbre : choix en plus, ⏳, 🧩 feuilles et 📐', async () => {
            await page.evaluate(() => window.LCNDA_EXT.openDecorTree()); await page.waitForSelector('dialog[open] .v2b-dt');
            ok(await page.$('dialog[open] [data-dt-shape="hourglass"]'), 'forme « Sablier »');
            eq(await page.$$eval('dialog[open] select[name=colors] optgroup option', o => o.map(x => x.value)), ['job', 'place', 'century', 'surname', 'quarter'], 'couleurs selon un critère');
            ok(await page.isHidden('dialog[open] [data-v2b-hg]'), 'descendants du sablier : cachés tant que la forme n’est pas choisie');
            await page.click('dialog[open] [data-dt-shape="hourglass"]'); await page.waitForTimeout(150);
            ok(await page.isVisible('dialog[open] [data-v2b-hg]'), '… puis montrés');
            await page.click('dialog[open] [data-dt-shape="tree"]');
            await page.click('dialog[open] [data-v2b-dt="tiles"]'); await page.waitForSelector('dialog[open] .v2b-plan', {timeout: 20000});
            ok(true, '🧩 l’arbre en plusieurs feuilles');
            await closeDlg(); await page.waitForTimeout(150);
            ok(await page.$('dialog[open] [data-v2b-dt="layout"]'), '📐 Améliorer dans l’atelier de mise en page');
            const saved = await page.evaluate(() => { const f = document.querySelector('dialog[open] .v2b-dt').closest('form') || document.querySelector('dialog[open]'); f.querySelector('[name=implexe]').checked = true; return window.LCNDA_EXT.decorTreeV2b.read(f); });
            ok(saved.implexe === true && saved.genStyle === 'num', 'les choix se lisent (réglage « genealogie-decortree » gardé)');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
        });
        eq(errors, [], 'aucune erreur JavaScript (1440 px)');
        await ctx.close();

        // 390 px, clair puis sombre
        for (const scheme of ['light', 'dark']) {
            const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, colorScheme: scheme });
            await c2.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
            const p2 = await c2.newPage(); const err2 = watch(p2);
            await p2.goto(base); await p2.waitForFunction(ready, null, {timeout: 30000});
            if (scheme === 'dark') await p2.evaluate(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: 'dark'})); window.LCNDA_APP.applyDesign?.(); });
            const over = () => p2.evaluate(() => { const ds = [...document.querySelectorAll('dialog[open]')], d = ds.pop(); const bad = d ? [...d.querySelectorAll('.v2b-form *, .v2b-pane *, .v2b-dt *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1 && e.offsetParent).map(e => `${e.tagName}.${e.className}:${(e.getAttribute('name') || e.textContent || '').slice(0, 30)}:${Math.round(e.getBoundingClientRect().right)}`).slice(0, 3) : [];
                return {page: document.documentElement.scrollWidth - innerWidth, bad}; });
            await p2.evaluate(doc => { const V = window.LCNDA_EXT.vectorMapV2b, run = V.run; V.run = (k, c) => { window.__v2b = c; return run(k, c); }; window.LCNDA_EXT.openVectorEditor({doc, name: 'Plan'}); }, MAPDOC);
            await p2.waitForSelector('.vx-dlg [data-vx-stage]'); await p2.waitForTimeout(400);
            await p2.evaluate(() => { const b = document.querySelector('.vx-dlg [data-vx-tab="map"]'); b.hidden = false; b.click(); }); await p2.evaluate(() => document.querySelector('.vx-dlg').classList.add('drawer-open')); // le panneau en tiroir (petit écran)
            await p2.waitForSelector('.vx-dlg [data-vm2b]'); await p2.waitForTimeout(300);
            eq(await over(), {page: 0, bad: []}, `390 px ${scheme} : le panneau 🧭 ne déborde pas`);
            for (const k of ['flows', 'inset', 'import', 'tiles']) {
                await p2.evaluate(k => document.querySelector(`.vx-dlg [data-vm2b="${k}"]`).click(), k); await p2.waitForSelector('dialog[open]:not(.vx-dlg) form'); await p2.waitForTimeout(300);
                eq(await over(), {page: 0, bad: []}, `390 px ${scheme} : la fenêtre ${k} ne déborde pas`);
                await p2.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].filter(x => !x.classList.contains('vx-dlg')).pop(); d.close(); d.remove(); });
            }
            await p2.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
            await p2.evaluate(() => window.LCNDA_EXT.carteLibreV2b.fondsDialog()); await p2.waitForSelector('dialog[open] [name=attr]'); await p2.waitForTimeout(200);
            eq(await over(), {page: 0, bad: []}, `390 px ${scheme} : 🌐 mes fonds ne déborde pas`);
            if (scheme === 'dark') { const bg = await p2.evaluate(() => getComputedStyle(document.querySelector('dialog[open]')).backgroundColor.match(/\d+/g).slice(0, 3).map(Number).reduce((a, b) => a + b, 0)); ok(bg < 300, 'sombre : la fenêtre est sombre'); }
            await p2.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
            await p2.evaluate(() => window.LCNDA_EXT.openDecorTree()); await p2.waitForSelector('dialog[open] .v2b-dt'); await p2.waitForTimeout(300);
            eq(await over(), {page: 0, bad: []}, `390 px ${scheme} : la fenêtre de l’arbre ne déborde pas`);
            await p2.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }));
            eq(err2, [], `aucune erreur (390 px ${scheme})`);
            await c2.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
    console.log(`✓ outils-v2b : ${n} vérifications`);
})().catch(e => { console.error(e); process.exit(1); });
