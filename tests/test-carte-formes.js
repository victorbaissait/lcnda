#!/usr/bin/env node
/* 📚 Couleurs de la carte (assets/js/app-carte-couleurs.js) — une forme de la bibliothèque ou une forme à soi pour une sorte :
 *  le menu de forme garde les 9 formes et propose « 📚 Choisir dans la bibliothèque… » (sélecteur commun + « Mes formes ») ;
 *  la forme choisie se voit sur la Carte, dans la légende, sur la carte d'une fiche et dans l'export ; elle reste après rechargement ;
 *  une forme à soi supprimée → losange ; un SVG à soi avec <script> ou onload est neutralisé ; le réglage part avec « 💾 toute l'app ».
 *   node tests/test-carte-formes.js            (captures : LCNDA_SHOTS=<dossier>) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const KC = require('../assets/js/app-carte-couleurs.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.LCNDA_SHOTS || '';
const rgb = h => `rgb(${[1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)).join(', ')})`;

(async () => {
    await t('calculs : formes de la bibliothèque et à soi gardées par leur identifiant, tracés assainis', async () => {
        const c = KC.clean({shapes: true, shape: {births: 'lib:heart', deaths: 'perso:shp_abc', burials: 'lib:bad', census: 'perso:<x>', events: 'lib:gone'},
            lib: {heart: {n: 'Cœur', d: 'M2 2L22 2L12 22Z', s: 24}, bad: {n: 'x', d: 'M0 0"/><script>alert(1)</script>', s: 24}}});
        assert.strictEqual(c.shape.births, 'lib:heart'); assert.deepStrictEqual(Object.keys(c.lib), ['heart']);
        assert.strictEqual(c.shape.deaths, 'perso:shp_abc', 'forme à soi gardée par son identifiant');
        assert.strictEqual(c.shape.burials, KC.DEFAULT_SHAPE.burials, 'tracé avec une balise : refusé');
        assert.strictEqual(c.shape.census, KC.DEFAULT_SHAPE.census); assert.strictEqual(c.shape.events, KC.DEFAULT_SHAPE.events, 'forme de bibliothèque sans tracé gardé');
        assert.ok(!KC.D_RX.test('M0 0" onload="x'), 'liste blanche des tracés');
        assert.deepStrictEqual(KC.clean({}), KC.clean({shape: {}}), 'au départ : pas de « lib »');
        // la clé est déjà gardée par « 💾 toute l'app », les réglages du site et la sauvegarde
        for (const f of ['api.php', 'assets/js/app.js']) assert.ok(fs.readFileSync(path.join(root, f), 'utf8').includes("'genealogie-carte-couleurs'"), 'SITE_DEFAULT_KEYS de ' + f);
        assert.ok(fs.readFileSync(path.join(root, 'docs/reglages-inventaire.md'), 'utf8').includes('`genealogie-carte-couleurs`'), 'inventaire des réglages');
    });

    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-carte-formes-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = function ($name, $lat, $lon) use ($pdo) { $pdo->prepare('INSERT INTO places(name, county, country, latitude, longitude) VALUES(?,?,?,?,?)')->execute([$name, 'Corrèze', 'France', $lat, $lon]); return (int) $pdo->lastInsertId(); };
$tulle = $pl('Tulle', 45.27, 1.77); $malv = $pl('Malvialle', 45.1, 2.6); $aur = $pl('Aurillac', 44.93, 2.44); $brive = $pl('Brive', 45.16, 1.53); $ussel = $pl('Ussel', 45.55, 2.31);
$per = function ($f, $l, $g, $evs, $start = 0) use ($pdo, $tag) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,'deceased',?)")->execute([$f, $l, $g, $start]); $id = (int) $pdo->lastInsertId();
    foreach ($evs as [$t, $y, $p]) { if (!$tag($t)) continue; $pdo->prepare('INSERT INTO events(scope, person_id, event_type_id, year, date_text, place_id) VALUES(\'person\',?,?,?,?,?)')->execute([$id, $tag($t), $y, (string) $y, $p]); } return $id; };
$ids = [
  'jean' => $per('Jean', 'MAZAUD', 'male', [['BIRT', 1900, $tulle], ['DEAT', 1970, $ussel], ['RESI', 1930, $brive]], 1),
  'marie' => $per('Marie', 'LACOMBE', 'female', [['BIRT', 1875, $malv], ['DEAT', 1940, $aur]]),
  'paul' => $per('Paul', 'DURAND', 'male', [['CENS', 1906, $brive], ['DEAT', 1950, $tulle]]),
];
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/jean/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const ready = p => p.waitForFunction(() => window.LCNDA_PARTS?.renderMap && window.LCNDA_APP?.state?.csrf && window.LCNDA_CARTE_COULEURS && window.LCNDA_APPARENCE && window.LCNDA_EXT?.shapePicker, null, {timeout: 30000});
    const open = async (width, dark = false) => {
        const ctx = await browser.newContext({viewport: {width, height: width < 500 ? 844 : 900}, colorScheme: dark ? 'dark' : 'light'});
        await ctx.route(/tile\.openstreetmap|arcgisonline|wmts|tile\./, r => r.abort()); // pas de tuiles pendant l'essai
        const p = await ctx.newPage();
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|ERR_FAILED|net::/.test(m.text())) errs.push('console : ' + m.text()); });
        p.on('dialog', d => { errs.push('dialogue inattendu : ' + d.message()); d.dismiss().catch(() => {}); });
        await p.goto(base); await ready(p);
        if (dark) await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
        return p;
    };
    const waitRender = async p => { await sleep(150); await p.waitForFunction(() => document.querySelector('#map-stage') && !document.querySelector('#map-stage.is-loading'), null, {timeout: 15000}); await sleep(250); };
    const toMap = async (p, zoom = 8) => {
        await p.evaluate(() => { const A = window.LCNDA_APP; A.state.mapMode = 'standard'; A.state.mapTag = 'all'; A.state.mapDisplay = 'markers'; localStorage.removeItem('genealogie-map-lineage'); localStorage.setItem('genealogie-map-options', JSON.stringify({cluster: false})); A.setModule('carte'); });
        await p.waitForSelector('#map-stage'); await waitRender(p);
        await p.evaluate(z => { const A = window.LCNDA_APP; A.state.mapCenter = {lat: 45.25, lon: 2.1}; A.state.mapZoom = z; window.LCNDA_PARTS.drawMap(); }, zoom); await sleep(200);
    };
    const toSettings = async p => {
        await p.evaluate(() => window.LCNDA_CARTE_COULEURS.goSettings());
        await p.waitForFunction(() => { const el = document.querySelector('[data-kc-panel]'); return el && el.offsetParent && el.querySelector('[data-kc-row]'); }, null, {timeout: 20000});
    };
    const shot = async (p, name, sel) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const file = path.join(SHOTS, name); if (sel) await (await p.$(sel)).screenshot({path: file}); else await p.screenshot({path: file}); };
    /** les points d'une sorte sur la Carte : [d du premier tracé, forme à part ?] */
    const markers = (p, k) => p.$$eval(`#map-overlay .map-marker[data-kc="${k}"]`, els => els.map(e => ({shape: e.classList.contains('is-shape'), g: !!e.querySelector('svg.kc-shape > g'), d: e.querySelector('svg.kc-shape path')?.getAttribute('d') || ''})));
    let libD = '', libKey = '', persoId = '';
    try {
        const p = await open(1440);
        // une forme à soi (« Nouvelle forme d'avatar ») : un pentagone VALOMBRE
        persoId = await p.evaluate(() => window.LCNDA_APPARENCE.addShape({name: 'Blason VALOMBRE', kind: 'poly', pts: [[50, 0], [100, 38], [82, 100], [18, 100], [0, 38]]}));
        assert.ok(/^shp_/.test(persoId), 'forme à soi créée');

        await t('le menu de forme : les 9 formes, puis « 📚 Choisir dans la bibliothèque… » ; le sélecteur commun s’ouvre', async () => {
            await toSettings(p);
            const opts = await p.$$eval('[data-kc-shape="births"] option', o => o.map(x => [x.value, x.textContent]));
            assert.deepStrictEqual(opts.slice(0, 9).map(x => x[0]), KC.SHAPES.map(s => s[0]), 'les 9 formes gardées');
            assert.strictEqual(opts[opts.length - 1][0], '__lib'); assert.match(opts[opts.length - 1][1], /Choisir dans la bibliothèque/);
            await p.selectOption('[data-kc-shape="births"]', '__lib');
            await p.waitForSelector('dialog.kc-dlg[open] .sp-grid .sp-tile', {timeout: 20000});
            assert.strictEqual(await p.$eval('[data-kc-shape="births"]', s => s.value), 'diamond', 'le menu ne reste pas sur « Choisir… »');
            assert.ok(await p.$('dialog.kc-dlg [data-kc-tab="mine"]'), 'onglet « Mes formes »');
            await p.fill('dialog.kc-dlg [data-sp-q]', 'heart'); await sleep(400);
            await p.waitForFunction(() => document.querySelectorAll('dialog.kc-dlg .sp-tile:not(.is-wait)').length > 0 && !/chargement/i.test(document.querySelector('dialog.kc-dlg [data-sp-total]')?.textContent || ''), null, {timeout: 30000});
            await shot(p, 'selecteur-bibliotheque.png', 'dialog.kc-dlg');
            libKey = await p.$eval('dialog.kc-dlg .sp-tile:not(.is-wait)', b => b.dataset.spK);
            await p.click(`dialog.kc-dlg .sp-tile[data-sp-k="${libKey}"]`); await sleep(300);
            assert.strictEqual(await p.$('dialog.kc-dlg[open]'), null, 'la fenêtre se ferme');
            const c = await p.evaluate(() => window.LCNDA_CARTE_COULEURS.read());
            assert.strictEqual(c.shape.births, 'lib:' + libKey, 'identifiant de la forme gardé'); assert.ok(c.shapes);
            libD = c.lib[libKey].d; assert.ok(libD.length > 10);
            const sel = await p.$eval('[data-kc-shape="births"]', s => [s.value, s.selectedOptions[0].textContent]);
            assert.strictEqual(sel[0], 'lib:' + libKey); assert.ok(sel[1].includes(c.lib[libKey].n), 'son nom dans le menu');
            assert.ok(await p.$('[data-kc-row="births"] .kc-prev svg g path'), 'son aperçu');
        });

        await t('« Mes formes » : une forme à soi (avatar) pour les décès, gardée par « perso:<id> »', async () => {
            await p.selectOption('[data-kc-shape="deaths"]', '__lib');
            await p.waitForSelector('dialog.kc-dlg[open]');
            await p.click('dialog.kc-dlg [data-kc-tab="mine"]');
            await p.waitForSelector(`dialog.kc-dlg [data-kc-mine="perso:${persoId}"]`);
            assert.match(await p.textContent('dialog.kc-dlg [data-kc-pane="mine"]'), /Blason VALOMBRE/);
            await shot(p, 'selecteur-mes-formes.png', 'dialog.kc-dlg');
            await p.click(`dialog.kc-dlg [data-kc-mine="perso:${persoId}"]`); await sleep(300);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.read().shape.deaths), 'perso:' + persoId);
            assert.match(await p.$eval('[data-kc-shape="deaths"]', s => s.selectedOptions[0].textContent), /Blason VALOMBRE/);
            await shot(p, 'menu-formes.png', '[data-kc-panel]');
        });

        const checkAll = async label => {
            await toMap(p);
            const b = await markers(p, 'births'), d = await markers(p, 'deaths');
            assert.ok(b.length >= 1 && d.length >= 1, label + ' : points ' + JSON.stringify({b, d}));
            b.forEach(x => { assert.ok(x.shape && x.g, label + ' naissance en forme'); assert.strictEqual(x.d, libD, label + ' tracé de la bibliothèque'); });
            d.forEach(x => { assert.ok(x.shape && x.g, label + ' décès en forme'); assert.match(x.d, /^M50 0L100 38/, label + ' tracé de la forme à soi'); });
            // la couleur de la sorte, le même contour
            const fill = await p.$eval('#map-overlay .map-marker[data-kc="deaths"] svg.kc-shape path', e => [e.getAttribute('fill'), e.getAttribute('stroke')]);
            assert.deepStrictEqual(fill, ['var(--kind-color)', 'var(--ink, #111)']);
            const lg = await p.$$eval('#map-legend i.is-shape[data-kc]', els => Object.fromEntries(els.map(e => [e.dataset.kc, e.querySelector('svg path')?.getAttribute('d')])));
            assert.strictEqual(lg.births, libD, label + ' légende naissances'); assert.match(lg.deaths || '', /^M50 0L100 38/, label + ' légende décès');
        };
        await t('la Carte et la légende : les deux formes, à la couleur de leur sorte ; l’export les dessine', async () => {
            await checkAll('Carte');
            await shot(p, 'carte-formes.png', '#map-stage');
            // export : au centre du pentagone, la couleur des décès
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.mapZoom = 12; A.state.mapCenter = {lat: 45.55, lon: 2.31}; window.LCNDA_PARTS.drawMap(); }); await sleep(250);
            const px = await p.evaluate(async () => {
                const c = await window.LCNDA_PARTS.mapCanvas(1), st = document.querySelector('#map-stage').getBoundingClientRect(), el = document.querySelector('#map-overlay .map-marker[data-kc="deaths"]'), r = el.getBoundingClientRect();
                const d = c.getContext('2d').getImageData(Math.round(r.left - st.left + r.width / 2), Math.round(r.top - st.top + r.height / 2) + 3, 1, 1).data;
                return {rgb: `rgb(${d[0]}, ${d[1]}, ${d[2]})`, want: window.LCNDA_CARTE_COULEURS.color('deaths')};
            });
            assert.strictEqual(px.rgb, rgb(px.want), 'export : la forme à soi remplie de la couleur des décès');
        });

        await t('la carte d’une fiche : les mêmes formes', async () => {
            await p.evaluate(async id => { const A = window.LCNDA_APP; A.state.currentPersonId = id; await A.setModule('personnes'); await A.selectPerson(id); }, ID.jean);
            await p.waitForSelector('.person-map-point[data-kc]', {timeout: 15000});
            const pts = await p.$$eval('.person-map-point[data-kc]', g => g.map(x => [x.dataset.kc, x.querySelector('.kc-pm-shape')?.tagName, x.querySelector('.kc-pm-shape path')?.getAttribute('d') || '']));
            const by = Object.fromEntries(pts.map(x => [x[0], x]));
            assert.ok(by.births && by.deaths, JSON.stringify(pts));
            assert.strictEqual(by.births[1], 'g'); assert.strictEqual(by.births[2], libD);
            assert.strictEqual(by.deaths[1], 'g'); assert.match(by.deaths[2], /^M50 0L100 38/);
            assert.strictEqual(await p.$eval('.person-map-point[data-kc="deaths"] .kc-pm-shape', e => getComputedStyle(e.querySelector('path')).fill), rgb(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.color('deaths'))));
        });

        await t('après rechargement : les formes sont gardées', async () => {
            await p.reload(); await ready(p);
            await checkAll('rechargé');
        });

        await t('« 💾 toute l’app » : le réglage (avec l’identifiant et le tracé) et les formes à soi sont repris', async () => {
            const got = await p.evaluate(() => { const R = window.LCNDA_EXT.settingsRegistry, out = {}; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (R.isAllKey(k)) out[k] = localStorage.getItem(k); } return out; });
            const c = JSON.parse(got['genealogie-carte-couleurs'] || 'null');
            assert.ok(c, 'clé dans l’ensemble complet');
            assert.strictEqual(c.shape.births, 'lib:' + libKey); assert.strictEqual(c.lib[libKey].d, libD); assert.strictEqual(c.shape.deaths, 'perso:' + persoId);
            assert.ok(JSON.parse(got['genealogie-avatar-shapes']).custom[persoId], 'la forme à soi part aussi');
        });

        await t('un SVG à soi avec <script> ou onload est neutralisé', async () => {
            const bad = await p.evaluate(() => {
                const AP = window.LCNDA_APPARENCE;
                const r = AP.svgToShape('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="window.__pwn=1"><script>window.__pwn=2</script><path d="M10 10L90 10L50 90Z" onload="window.__pwn=3" onclick="window.__pwn=4"/></svg>');
                const id1 = r.shape ? AP.addShape({...r.shape, name: 'Piège DURAND'}) : '';
                // une forme glissée à la main dans le stockage, tracé qui ferme l'attribut : refusée
                const st = JSON.parse(localStorage.getItem('genealogie-avatar-shapes'));
                st.custom.shp_piege = {name: 'Piège 2', kind: 'path', paths: [{d: 'M0 0"/><script>window.__pwn=5</script><path d="M0 0'}], vb: [0, 0, 10, 10]};
                localStorage.setItem('genealogie-avatar-shapes', JSON.stringify(st));
                const K = window.LCNDA_CARTE_COULEURS; K._reload();
                const before = K.read().shape.residences;
                K.setShape('census', 'perso:' + id1); K.setShape('residences', 'perso:shp_piege');
                return {id1, census: K.read().shape.census, residences: K.read().shape.residences, before};
            });
            assert.ok(bad.id1, 'le SVG importé devient une forme (chemins seulement)');
            assert.strictEqual(bad.census, 'perso:' + bad.id1);
            assert.strictEqual(bad.residences, bad.before, 'la forme au tracé piégé n’est pas prise');
            await checkAll('après le piège');
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.mapZoom = 8; window.LCNDA_PARTS.drawMap(); }); await sleep(200);
            const html = await p.evaluate(() => document.querySelector('#map-stage').innerHTML + document.querySelector('[data-kc-panel]')?.innerHTML);
            assert.ok(!/<script|onload|onclick/i.test(html), 'aucun script ni gestionnaire dans la carte');
            assert.ok(await p.$('#map-overlay .map-marker[data-kc="census"] svg.kc-shape g path'), 'la forme importée se dessine');
            assert.strictEqual(await p.evaluate(() => window.__pwn), undefined, 'rien ne s’est exécuté');
        });

        await t('une forme à soi supprimée : la sorte revient au losange, sans erreur', async () => {
            await p.evaluate(id => { const st = JSON.parse(localStorage.getItem('genealogie-avatar-shapes')); delete st.custom[id]; st.order = st.order.filter(x => x !== id); localStorage.setItem('genealogie-avatar-shapes', JSON.stringify(st)); window.LCNDA_CARTE_COULEURS._reload(); }, persoId);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.shapeOf('deaths')), 'diamond');
            await toMap(p);
            const d = await markers(p, 'deaths'); assert.ok(d.length);
            d.forEach(x => assert.strictEqual(x.d, KC.PATHS.diamond, 'losange'));
            assert.strictEqual((await markers(p, 'births'))[0].d, libD, 'la forme de la bibliothèque reste');
            await p.evaluate(() => window.LCNDA_PARTS.mapCanvas(1)); // l'export ne casse pas
            await toSettings(p);
            assert.strictEqual(await p.$eval('[data-kc-shape="deaths"]', s => s.value), 'diamond', 'le menu montre le losange');
        });

        /** la largeur mesurée d'un point seul (sans nombre) de cette sorte sur la Carte */
        const width = (q, k) => q.$$eval(`#map-overlay .map-marker[data-kc="${k}"]:not(.has-count)`, els => els.map(e => e.getBoundingClientRect().width)[0] || 0);
        let base = {};
        await t('📏 taille des formes : 200 % double la largeur ; une sorte à part ne touche qu’elle ; gardée après rechargement', async () => {
            await p.mouse.move(1, 1);
            await toMap(p); base = {births: await width(p, 'births'), deaths: await width(p, 'deaths')};
            assert.ok(base.births > 10 && base.deaths > 10, JSON.stringify(base));
            await toSettings(p);
            assert.ok(await p.$('[data-kc-size=""]'), 'curseur « Taille des formes »');
            assert.match(await p.textContent('[data-kc-panel] .kc-size'), /Taille des formes[\s\S]*Régler chaque sorte à part/);
            await p.fill('[data-kc-size-num=""]', '200'); await p.dispatchEvent('[data-kc-size-num=""]', 'change'); await sleep(200);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.read().size), 200);
            // en px : 100 % = 22 px
            await p.selectOption('[data-kc-size-unit]', 'px'); await sleep(150);
            assert.strictEqual(await p.$eval('[data-kc-size-num=""]', i => i.value), '44', '200 % = 44 px');
            await p.selectOption('[data-kc-size-unit]', ''); await sleep(150);
            await p.click('[data-kc-size-split="on"]'); await sleep(150);
            await p.fill('[data-kc-size-num="births"]', '100'); await p.dispatchEvent('[data-kc-size-num="births"]', 'change'); await sleep(200);
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.read().sizes), {births: 100});
            await shot(p, 'taille-formes.png', '[data-kc-panel] .kc-size');
            const check = async label => {
                await toMap(p); await p.mouse.move(1, 1);
                const d = await width(p, 'deaths'), b = await width(p, 'births');
                assert.ok(Math.abs(d / base.deaths - 2) < 0.06, `${label} : décès × ${(d / base.deaths).toFixed(2)}`);
                assert.ok(Math.abs(b / base.births - 1) < 0.06, `${label} : naissances × ${(b / base.births).toFixed(2)} (réglées à part à 100 %)`);
            };
            await check('Carte');
            await shot(p, 'carte-taille-200.png', '#map-stage');
            // l'export suit la taille : le point des décès est dessiné deux fois plus grand (sa couleur à 1,6 × l'ancien rayon)
            const px = await p.evaluate(async () => {
                const A = window.LCNDA_APP; A.state.mapZoom = 12; A.state.mapCenter = {lat: 45.55, lon: 2.31}; window.LCNDA_PARTS.drawMap(); await new Promise(r => setTimeout(r, 250));
                const c = await window.LCNDA_PARTS.mapCanvas(1), st = document.querySelector('#map-stage').getBoundingClientRect(), el = document.querySelector('#map-overlay .map-marker[data-kc="deaths"]:not(.has-count)'), r = el.getBoundingClientRect();
                const d = c.getContext('2d').getImageData(Math.round(r.left - st.left + r.width / 2), Math.round(r.top - st.top + r.height / 2 + r.height * 0.3), 1, 1).data;
                return {rgb: `rgb(${d[0]}, ${d[1]}, ${d[2]})`, want: window.LCNDA_CARTE_COULEURS.color('deaths')};
            });
            assert.strictEqual(px.rgb, rgb(px.want), 'export à la taille réglée');
            // carte d'une fiche : le point grandit aussi
            await p.evaluate(async id => { const A = window.LCNDA_APP; A.state.currentPersonId = id; await A.setModule('personnes'); await A.selectPerson(id); }, ID.jean);
            await p.waitForSelector('.person-map-point[data-kc="deaths"]', {timeout: 15000});
            assert.strictEqual(await p.$eval('.person-map-point[data-kc="deaths"] > .kc-pm-size', g => g.getAttribute('transform')), 'scale(2)');
            assert.strictEqual(await p.$('.person-map-point[data-kc="births"] > .kc-pm-size'), null, 'naissances à 100 %');
            await p.reload(); await ready(p);
            await check('rechargé');
            // les regroupements suivent, sans descendre sous 80 %
            assert.strictEqual(await p.evaluate(() => { const K = window.LCNDA_CARTE_COULEURS; K.setSize('', 50); const a = K.clusterK(); K.setSize('', 200); return a; }), 0.8);
        });
        await t('« Noir et blanc + formes », la case « Formes différentes par sorte » et « ↺ Remettre comme au départ »', async () => {
            await toSettings(p);
            await p.evaluate(() => window.LCNDA_CARTE_COULEURS.applyPreset('nb'));
            assert.strictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.shapeOf('births')), 'lib:' + libKey, 'la forme choisie reste avec la palette');
            await p.uncheck('[data-kc-shapes]'); await sleep(150);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.shapeOf('births')), 'diamond', 'case décochée : losanges');
            await p.check('[data-kc-shapes]'); await sleep(150);
            assert.strictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.shapeOf('births')), 'lib:' + libKey);
            await p.click('[data-kc-reset]'); await sleep(200);
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_CARTE_COULEURS.read()), KC.clean({}), 'formes remises aussi');
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('genealogie-carte-couleurs')), null);
            // la taille aussi
            await toMap(p); await p.mouse.move(1, 1);
            await p.evaluate(() => window.LCNDA_CARTE_COULEURS.setShapes(true)); await sleep(200); await p.mouse.move(1, 1); // une forme (même boîte que pour la mesure de départ)
            if (base.deaths) assert.ok(Math.abs(await width(p, 'deaths') / base.deaths - 1) < 0.06, 'taille de départ après « Remettre comme au départ »');
            await p.evaluate(() => window.LCNDA_CARTE_COULEURS.reset());
            assert.strictEqual(await p.$$eval('#map-overlay .kc-sized', x => x.length), 0);
        });
        await p.context().close();

        for (const dark of [false, true]) {
            await t(`390 px, ${dark ? 'sombre' : 'clair'} : le réglage et la fenêtre ne débordent pas`, async () => {
                const q = await open(390, dark);
                await q.evaluate(() => { const K = window.LCNDA_CARTE_COULEURS; K.setShape('births', {k: 'essai_long_nom', n: 'Une forme au nom très long pour voir si ça déborde', d: 'M2 2H22V22H2Z', s: 24}); });
                await toSettings(q);
                const over = await q.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('[data-kc-panel], [data-kc-panel] *')].filter(e => e.getBoundingClientRect().right > W + 1).map(e => e.className || e.tagName).slice(0, 5); });
                assert.deepStrictEqual(over, [], 'débordement du réglage');
                if (dark) { await q.$eval('[data-kc-panel] .kc-size', e => e.scrollIntoView()); await shot(q, 'taille-390-sombre.png', '[data-kc-panel] .kc-size'); }
                await q.selectOption('[data-kc-shape="deaths"]', '__lib');
                await q.waitForSelector('dialog.kc-dlg[open] .sp-tile', {timeout: 20000}); await sleep(300);
                const r = await q.$eval('dialog.kc-dlg', e => { const b = e.getBoundingClientRect(); return [b.left, b.right, document.documentElement.clientWidth, e.scrollWidth <= e.clientWidth + 1]; });
                assert.ok(r[0] >= 0 && r[1] <= r[2] + 1 && r[3], 'la fenêtre tient dans l’écran ' + JSON.stringify(r));
                if (dark) await shot(q, 'selecteur-390-sombre.png');
                await q.click('dialog.kc-dlg [data-kc-x]');
                await q.context().close();
            });
        }

        await t('aucune erreur JavaScript ni dans la console', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close();
        proc.kill();
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
