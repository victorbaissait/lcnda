#!/usr/bin/env node
/* 🎞 Studio d'animation : ✎ « Personnaliser chaque élément » (scene.els, contrat elementsOf en tête de heritage-anim-render.js).
 *  · dans Node : chaque sorte de scène donne sa liste d'éléments par la même fonction (titre, photo, migrations, diagramme…) ;
 *  · dans le navigateur (serveur PHP, base fictive MAZAUD, LACOMBE, DURAND, VALOMBRE) : une scène « Carte en grille » datée,
 *    le panneau replié au départ ; « ✎ Personnaliser chaque élément » l'ouvre ; le titre (taille, couleur, texte), l'année du
 *    diagramme en doublon cachée, la légende du diagramme déplacée (curseur, puis à la souris dans l'aperçu), un clic dans
 *    l'aperçu choisit l'élément ; l'aperçu change ; ↶ Annuler revient ; ↺ Remettre comme au départ (un élément, tout) ;
 *    enregistré avec le film (rechargement) ; l'image de l'export (drawFrame, GIF) suit les réglages ; 390 px sans débordement ;
 *  · 🔤 la police d'un élément et du film : la liste commune de l'app (app-fonts.js, autant que « 🎨 Design de ce trésor »),
 *    appliquée dans l'aperçu et dans l'image de l'export, chargée avant la 1re image ; la légende des groupes est un élément
 *    (cachée, agrandie) ; la note et la source se réécrivent ; net et lisible (image 1920×1080 : source ≥ 2,2 % de la hauteur,
 *    le dessin jamais agrandi depuis une petite image ; l'aperçu à la densité de l'écran).
 *   node tests/test-anim-elements.js   (SHOT=/dossier pour les captures avant / après, deviceScaleFactor 2) */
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

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOT = process.env.SHOT || '';

/* ═════ dans Node : une même fonction pour toutes les sortes de scènes ═════ */
async function nodePart() {
    global.window = global;
    const R = require('../assets/js/heritage-anim-render.js');
    global.LCNDA_EXT.diagramRender = {KINDS: {grille: {animElements: [{key: 'cells', label: 'Les cases', sel: '.c > rect', props: ['hide', 'op', 'color'], colorKey: 'zoneColor'}, {key: 'bad', sel: '{x}'}]}}};
    await t('Node : elementsOf donne la liste des éléments de chaque sorte de scène (titre, photo, migrations, course, carte, diagramme)', () => {
        const keys = s => R.elementsOf(s).map(e => e.key);
        assert.deepEqual(keys({type: 'title'}), ['heading', 'subtitle', 'caption']);
        assert.deepEqual(keys({type: 'image'}), ['imgtext', 'caption']);
        assert.deepEqual(keys({type: 'migrations'}), ['title', 'year', 'legend', 'caption']);
        assert.deepEqual(keys({type: 'race'}), ['title', 'year', 'caption']);
        assert.deepEqual(keys({type: 'vectormap'}), ['title', 'year', 'picture', 'caption']);
        assert.deepEqual(keys({type: 'tree'}), ['title', 'caption']);
        const d = keys({type: 'diagram', spec: {kind: 'grille'}});
        ['title', 'year', 'picture', 'dgTitle', 'dgYear', 'dgLegend', 'dgGroups', 'dgNote', 'dgSource', 'k:cells', 'caption'].forEach(k => assert.ok(d.includes(k), `diagramme : ${k}`));
        assert.ok(!d.includes('k:bad'), 'un élément mal déclaré (sélecteur) est ignoré');
        // avec la préparation : seulement ce qui est dans le dessin ; pas de grande année sans dates
        const only = keys({type: 'diagram', spec: {kind: 'grille'}}).length > R.elementsOf({type: 'diagram', spec: {kind: 'grille'}}, {found: new Set(['dgTitle']), time: null, spec: {kind: 'grille'}}).length;
        assert.ok(only);
        assert.deepEqual(R.elementsOf({type: 'diagram', spec: {kind: 'grille'}}, {found: new Set(['dgTitle']), time: null, spec: {kind: 'grille'}}).map(e => e.key), ['title', 'picture', 'dgTitle', 'k:cells', 'caption']);
        R.elementsOf({type: 'migrations'}).forEach(e => { assert.ok(e.label && e.icon && Array.isArray(e.props) && e.props.length, e.key); });
    });
    delete global.LCNDA_EXT.diagramRender;
}

(async () => {
    await nodePart();
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-animel-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$ty = fn($s) => (int) $pdo->query("SELECT id FROM event_types WHERE slug='$s' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO places(id,name,latitude,longitude) VALUES(1,'Tulle',45.27,1.77),(2,'Paris',48.86,2.35)");
$ins = $pdo->prepare("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(?,?,?,?,'deceased',?)");
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,?,?,?)");
foreach ([[1,'Pierre','MAZAUD','male',1880,1940],[2,'Marie','LACOMBE','female',1885,1950],[3,'Jean','DURAND','male',1910,1980],[4,'Rose','VALOMBRE','female',1912,1990]] as [$id,$f,$l,$g,$b,$d]) { $ins->execute([$id,$f,$l,$g,$id === 3 ? 1 : 0]); $ev->execute([$id,$ty('birth'),$b,(string)$b,1]); $ev->execute([$id,$ty('death'),$d,(string)$d,2]); }
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = p => { p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|arcgis|openstreetmap|ERR_NAME|ERR_INTERNET/i.test(m.text())) errs.push('console : ' + m.text()); }); };
    const ready = p => p.waitForFunction(() => window.LCNDA_EXT?.openAnimStudio && window.LCNDA_EXT?.animExport && window.LCNDA_EXT?.diagramRender?.KINDS?.tilegrid && window.LCNDA_APP?.state?.csrf, null, {timeout: 40000});
    const tools = p => p.evaluate(() => {
        // une image du film par le même dessin que l'export (drawFrame) : une empreinte, et le nombre de pixels d'une couleur dans un cadre
        window.__frame = async (proj, tt, W = 640, H = 360, rgb = null, box = null) => {
            const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true});
            await window.LCNDA_EXT.animRender.drawFrame(g, proj, tt, W, H); const d = g.getImageData(0, 0, W, H).data; let h = 0, hits = 0;
            for (let i = 0; i < d.length; i += 4) {
                h = (h * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0;
                if (rgb) { const px = (i / 4) % W, py = Math.floor(i / 4 / W); if ((!box || (px >= box[0] * W && px <= box[2] * W && py >= box[1] * H && py <= box[3] * H)) && Math.abs(d[i] - rgb[0]) < 40 && Math.abs(d[i + 1] - rgb[1]) < 40 && Math.abs(d[i + 2] - rgb[2]) < 40) hits++; }
            }
            return {h, hits};
        };
        window.__grid = () => { const K = window.LCNDA_EXT.diagramRender.KINDS.tilegrid, s0 = K.sample(); return {...s0, kind: 'tilegrid', o: {...(s0.o || {}), title: 'Carte en grille · toute la base'}}; };
        window.__cv = () => { const c = document.querySelector('.an-dlg [data-an-cv]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 4) h = (h * 31 + d[i] * 7 + d[i + 1] * 3 + d[i + 2]) >>> 0; return h; };
    });
    const A = p => p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.__anim.P.data.scenes[0])));
    const settle = async p => { await p.evaluate(() => window.LCNDA_EXT.__anim.draw()); await sleep(250); };
    const setRange = (p, sel, v) => p.evaluate(([s, x]) => { const r = document.querySelector(s); r.value = String(x); r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }, [sel, v]);
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: SHOT ? 2 : 1});
        const p = await ctx.newPage(); watch(p);
        await p.goto(base); await ready(p); await tools(p);
        let savedId = 0, before = null;

        await t('une scène « Carte en grille » datée : le panneau « ✎ » est replié au départ ; le bouton l’ouvre ; la liste vient de elementsOf', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openAnimStudio({diagram: {spec: window.__grid(), name: 'Carte en grille · toute la base'}}));
            await p.waitForSelector('.an-dlg [data-an="els"]', {timeout: 20000});
            await p.evaluate(() => { window.LCNDA_EXT.__anim.t = 3; }); await settle(p); await sleep(800); await settle(p);
            assert.equal(await p.$('.an-dlg [data-an-els]'), null, 'replié au départ');
            const sc = await A(p); assert.equal(sc.els, undefined, 'rien de réglé au départ');
            before = await p.evaluate(() => window.__cv());
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'avant-1440.png')});
            await p.click('.an-dlg [data-an="els"]');
            await p.waitForSelector('.an-dlg [data-an-els]');
            await sleep(600); // la préparation : seulement ce qui est dans le dessin
            const keys = await p.$$eval('.an-dlg [data-an-el]', l => l.map(b => b.dataset.anEl));
            ['title', 'year', 'picture', 'dgTitle', 'dgYear', 'dgLegend', 'dgNote', 'dgSource', 'k:cells', 'k:cellText', 'caption'].forEach(k => assert.ok(keys.includes(k), `élément « ${k} » dans la liste (${keys.join(', ')})`));
            const same = await p.evaluate(() => { const s = window.LCNDA_EXT.__anim.P.data.scenes[0]; return window.LCNDA_EXT.animRender.elementsOf(s).map(e => e.key); });
            keys.forEach(k => assert.ok(same.includes(k), `${k} vient de elementsOf`));
        });

        await t('le titre de la scène : taille, couleur, texte → l’aperçu change ; la scène garde les réglages', async () => {
            await p.click('.an-dlg [data-an-el="title"]');
            await setRange(p, '.an-dlg [data-an-elrow="title"] [data-an-ep="size"]', 1.6); await sleep(200);
            await p.evaluate(() => { const c = document.querySelector('.an-dlg [data-an-elrow="title"] [data-an-ep="color"]'); c.value = '#ff0000'; c.dispatchEvent(new Event('input', {bubbles: true})); c.dispatchEvent(new Event('change', {bubbles: true})); }); await sleep(200);
            await p.fill('.an-dlg [data-an-elrow="title"] [data-an-ep="text"]', 'La grille de VALOMBRE'); await p.press('.an-dlg [data-an-elrow="title"] [data-an-ep="text"]', 'Tab'); await sleep(200);
            const sc = await A(p);
            assert.deepEqual(sc.els.title, {size: 1.6, color: '#ff0000'}); assert.equal(sc.title, 'La grille de VALOMBRE');
            await settle(p); assert.notEqual(await p.evaluate(() => window.__cv()), before, 'l’aperçu a changé');
            assert.ok(await p.$('.an-dlg [data-an-elrow="title"] .an-el-mod'), 'marqué « modifié »');
            const r = await p.evaluate(() => window.__frame(window.LCNDA_EXT.__anim.P.data, 3, 640, 360, [255, 0, 0], [0, 0, .8, .3]));
            assert.ok(r.hits > 150, `le titre rouge et grand dans l’image du film (${r.hits} pixels rouges)`);
        });

        await t('l’année du diagramme (en doublon) : cachée → plus dans le SVG ; la légende du diagramme : décalée et agrandie', async () => {
            await p.click('.an-dlg [data-an-el="dgYear"]');
            assert.match(await p.$eval('.an-dlg [data-an-elrow="dgYear"]', e => e.textContent), /double/);
            const svg0 = await p.evaluate(async () => (await window.LCNDA_EXT.animRender.diagramSvgAt(window.LCNDA_EXT.__anim.P.data.scenes[0], 640, 360, .5, 3)).svg);
            assert.ok(/dgp-year/.test(svg0), 'l’année est dans le dessin au départ');
            await p.click('.an-dlg [data-an-elrow="dgYear"] [data-an-ep="hide"]'); await sleep(250);
            assert.equal((await A(p)).els.dgYear.hide, true);
            const svg1 = await p.evaluate(async () => (await window.LCNDA_EXT.animRender.diagramSvgAt(window.LCNDA_EXT.__anim.P.data.scenes[0], 640, 360, .5, 3)).svg);
            assert.match(svg1, /\.dgp-year\{display:none\}/, 'l’année du dessin est cachée'); assert.equal(svg1.match(/data-c2-total="(\d+)"/)?.[1], svg0.match(/data-c2-total="(\d+)"/)?.[1], 'les mêmes données (la même période)');
            await p.click('.an-dlg [data-an-el="dgLegend"]');
            await setRange(p, '.an-dlg [data-an-elrow="dgLegend"] [data-an-ep="size"]', 2); await sleep(200);
            await setRange(p, '.an-dlg [data-an-elrow="dgLegend"] [data-an-ep="dx"]', .2); await sleep(200);
            const sc = await A(p); assert.deepEqual(sc.els.dgLegend, {size: 2, dx: .2});
            const svg2 = await p.evaluate(async () => (await window.LCNDA_EXT.animRender.diagramSvgAt(window.LCNDA_EXT.__anim.P.data.scenes[0], 640, 360, .5, 3)).svg);
            assert.match(svg2, /\.dg-legend\{transform-box:fill-box;transform-origin:center bottom;transform:translate\([\d.]+px,0px\) scale\(2\)\}/, 'la légende agrandie et décalée dans le SVG');
            assert.match(svg2, /<g class="dg-legend">/);
        });

        await t('dans l’aperçu : un clic choisit l’élément (le cadre s’affiche), glisser déplace la légende du diagramme', async () => {
            await settle(p);
            const b = await p.evaluate(() => { const L = window.LCNDA_EXT.__anim.boxes(), x = L.find(o => o.key === 'dgLegend'), c = document.querySelector('.an-dlg [data-an-cv]').getBoundingClientRect(), k = c.width / document.querySelector('.an-dlg [data-an-cv]').width; return x ? {x: c.left + (x.x + x.w / 2) * k, y: c.top + (x.y + x.h / 2) * k} : null; });
            assert.ok(b, 'la légende du diagramme a un cadre sur l’aperçu');
            const dx0 = (await A(p)).els.dgLegend.dx;
            await p.mouse.move(b.x, b.y); await p.mouse.down(); await p.mouse.move(b.x - 40, b.y - 20, {steps: 6}); await p.mouse.up(); await sleep(400);
            const sc = await A(p); assert.ok(sc.els.dgLegend.dx < dx0, `déplacée vers la gauche (${dx0} → ${sc.els.dgLegend.dx})`); assert.ok(sc.els.dgLegend.dy < 0, 'et vers le haut');
            assert.ok(await p.$('.an-dlg [data-an-elrow="dgLegend"].is-on'), 'la légende est l’élément choisi');
            assert.equal(await p.$eval('.an-dlg [data-an-elsel]', e => e.hidden), false, 'son cadre est montré sur l’aperçu');
            // un clic sur la grande année du Studio la choisit
            const y = await p.evaluate(() => { const x = window.LCNDA_EXT.__anim.boxes().find(o => o.key === 'year'), cv = document.querySelector('.an-dlg [data-an-cv]'), c = cv.getBoundingClientRect(), k = c.width / cv.width; return {x: c.left + (x.x + x.w / 2) * k, y: c.top + (x.y + x.h / 2) * k}; });
            await p.mouse.click(y.x, y.y); await sleep(300);
            assert.ok(await p.$('.an-dlg [data-an-elrow="year"].is-on'), 'la grande année est choisie');
            if (SHOT) { await sleep(300); await p.screenshot({path: path.join(SHOT, 'apres-1440.png')}); }
        });

        await t('↶ Annuler revient en arrière, réglage par réglage ; ↷ Rétablir ; ⌘Z marche aussi', async () => {
            const a = await A(p);
            await p.click('.an-dlg [data-an="undo"]'); await sleep(300);
            assert.equal((await A(p)).els.dgLegend.dx, .2, '↶ : le glisser est défait');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(300);
            assert.equal((await A(p)).els.dgLegend.dx, undefined, '↶ : le décalage au curseur est défait'); assert.equal((await A(p)).els.dgLegend.size, 2);
            await p.click('.an-dlg [data-an="redo"]'); await p.click('.an-dlg [data-an="redo"]'); await sleep(300);
            assert.deepEqual((await A(p)).els, a.els, '↷ : tout revient');
            await p.click('.an-dlg [data-an-tab="scene"]'); await p.keyboard.press('Control+z'); await sleep(300);
            assert.equal((await A(p)).els.dgLegend.dx, .2, '⌘Z / Ctrl+Z');
            await p.keyboard.press('Control+Shift+z'); await sleep(300);
            assert.deepEqual((await A(p)).els, a.els);
        });

        await t('enregistré avec le film : rechargement → mêmes réglages, panneau replié ; l’image de l’export (drawFrame, GIF) suit les réglages', async () => {
            await p.evaluate(() => window.LCNDA_EXT.__anim.save()); await sleep(400);
            savedId = await p.evaluate(() => window.LCNDA_EXT.__anim.P.id); assert.ok(savedId > 0);
            const want = await A(p);
            await p.reload(); await ready(p); await tools(p);
            await p.evaluate(i => window.LCNDA_EXT.openAnimStudio({id: i}), savedId);
            await p.waitForSelector('.an-dlg [data-an="els"]', {timeout: 20000}); await settle(p);
            const got = await A(p); assert.deepEqual(got.els, want.els); assert.equal(got.title, 'La grille de VALOMBRE');
            assert.equal(await p.$('.an-dlg [data-an-els]'), null, 'replié après le rechargement');
            assert.match(await p.$eval('.an-dlg [data-an="els"]', e => e.textContent), /●/, 'le bouton dit qu’il y a des réglages');
            const r = await p.evaluate(async () => {
                const proj = JSON.parse(JSON.stringify(window.LCNDA_EXT.__anim.P.data)), plain = JSON.parse(JSON.stringify(proj)); plain.scenes.forEach(s => { delete s.els; });
                proj.fps = plain.fps = 2; proj.scenes[0].dur = plain.scenes[0].dur = 1;
                const a = await window.__frame(proj, .5, 640, 360, [255, 0, 0], [0, 0, .8, .3]), b = await window.__frame(plain, .5, 640, 360, [255, 0, 0], [0, 0, .8, .3]);
                const X = window.LCNDA_EXT.animExport, g1 = new Uint8Array(await (await X.makeGif(proj, {W: 160, H: 90, fps: 2})).blob.arrayBuffer()), g2 = new Uint8Array(await (await X.makeGif(plain, {W: 160, H: 90, fps: 2})).blob.arrayBuffer());
                const sv = await window.LCNDA_EXT.animRender.diagramSvgAt(proj.scenes[0], 640, 360, .5, .5);
                return {a, b, gifDiff: g1.length !== g2.length || g1.some((v, i) => v !== g2[i]), year: !/\.dgp-year\{display:none\}/.test(sv.svg), leg: /\.dg-legend\{[^}]*scale\(2\)/.test(sv.svg)};
            });
            assert.ok(r.a.hits > 150 && r.b.hits < 20, `le titre rouge dans l’image de l’export, pas sans les réglages (${r.a.hits} / ${r.b.hits})`);
            assert.notEqual(r.a.h, r.b.h); assert.ok(r.gifDiff, 'le GIF exporté n’est pas le même');
            assert.equal(r.year, false, 'l’année en doublon reste cachée à l’export'); assert.ok(r.leg, 'la légende agrandie à l’export');
        });

        await t('↺ Remettre comme au départ : un élément, puis tout (et ↶ Annuler les ramène)', async () => {
            await p.click('.an-dlg [data-an="els"]'); await p.waitForSelector('.an-dlg [data-an-els]');
            await p.click('.an-dlg [data-an-el="dgLegend"]'); await p.click('.an-dlg [data-an-elrow="dgLegend"] [data-an="elreset"]'); await sleep(300);
            let sc = await A(p); assert.equal(sc.els.dgLegend, undefined); assert.ok(sc.els.title && sc.els.dgYear);
            await p.click('.an-dlg [data-an="elresetall"]'); await sleep(300);
            sc = await A(p); assert.equal(sc.els, undefined, 'tout est comme au départ'); assert.equal(sc.title, 'La grille de VALOMBRE', 'le texte du titre reste celui de la scène');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(300);
            assert.ok((await A(p)).els.title, '↶ : les réglages reviennent');
            await p.click('.an-dlg [data-an="elsclose"]'); await sleep(200);
            assert.equal(await p.$('.an-dlg [data-an-els]'), null, '← Réglages de la scène : replié');
            await p.click('.an-dlg [data-an="close"]'); await sleep(300);
        });

        await t('les autres sortes : une scène titre (titre, sous-titre) et une scène course se règlent par la même liste', async () => {
            const r = await p.evaluate(async () => {
                const R = window.LCNDA_EXT.animRender, base = {format: '16:9', fps: 5, bg: '#111111', overlays: {}};
                const ts = {id: 'tt1', type: 'title', dur: 2, title: 'Les MAZAUD', subtitle: 'et les LACOMBE', bg: '#141414', color: '#ffffff'};
                const a = await window.__frame({...base, scenes: [ts]}, 1.5), b = await window.__frame({...base, scenes: [{...ts, els: {subtitle: {hide: true}, heading: {color: '#00ff00', pos: 'tl'}}}]}, 1.5, 640, 360, [0, 255, 0], [0, 0, .5, .4]);
                return {keys: R.elementsOf(ts).map(e => e.key), diff: a.h !== b.h, green: b.hits};
            });
            assert.deepEqual(r.keys, ['heading', 'subtitle', 'caption']); assert.ok(r.diff); assert.ok(r.green > 100, `le titre vert en haut à gauche (${r.green})`);
        });

        /* ── 🔤 les polices (la liste commune de l'app), la légende des groupes, la note et la source modifiables, la netteté ── */
        const GRP = {id: 'ae1', name: 'Deux pays', shape: 'square', sep: {mode: 'fill'}, groups: [{id: 'fr', name: 'Départements de France (96)', color: '#2563c9'}, {id: 'be', name: 'Provinces de Belgique', color: '#d9480f'}],
            cells: [{code: 'A', c: 0, r: 0, grp: 'fr', ref: {t: 'place', name: 'Tulle'}}, {code: 'B', c: 1, r: 0, grp: 'be', ref: {t: 'zone', base: 'monde-50m', id: 'BE'}}, {code: 'C', c: 0, r: 1, grp: 'fr', ref: {t: 'place', name: 'Paris'}}, {code: 'D', c: 1, r: 1, grp: 'be', ref: {t: 'zone', base: 'monde-50m', id: 'NL'}}]};
        const openGrp = async q => {
            await q.evaluate(g => { const P3 = window.LCNDA_EXT.diagramCartesPlus3; P3.writeGrids([P3.cleanGrid(g)]); const K = window.LCNDA_EXT.diagramRender.KINDS.tilegrid, s0 = K.sample();
                window.LCNDA_EXT.openAnimStudio({diagram: {spec: {...s0, kind: 'tilegrid', o: {...(s0.o || {}), grid: 'my:ae1', title: 'Les MAZAUD et les DURAND'}}, name: 'Deux pays'}}); }, GRP);
            await q.waitForSelector('.an-dlg [data-an="els"]', {timeout: 20000});
            await q.evaluate(() => { window.LCNDA_EXT.__anim.t = 3; }); await settle(q); await sleep(800); await settle(q);
            await q.click('.an-dlg [data-an="els"]'); await q.waitForSelector('.an-dlg [data-an-els]'); await sleep(700);
        };
        await t('🔤 la police d’un élément : la liste commune de l’app (autant que « 🎨 Design de ce trésor »), et celle du film aussi', async () => {
            await openGrp(p);
            await p.click('.an-dlg [data-an-el="title"]'); await sleep(200);
            const opts = await p.$$eval('.an-dlg [data-an-elrow="title"] [data-an-ep="font"] option:not([data-lcf-act])', o => o.map(x => x.value));
            assert.deepEqual(await p.$$eval('.an-dlg [data-an-elrow="title"] [data-an-ep="font"] option[data-lcf-act]', o => o.map(x => x.dataset.lcfAct)), ['other', 'pc'], '« Autre police… » et « Polices de mon ordinateur… » (app-fonts.js), à la fin');
            const L = await p.evaluate(() => ({keys: window.LCNDA_FONTS.LIST.map(x => x[0]), td: window.LCNDA_EXT.tresorDesign.FONTS.length}));
            assert.deepEqual(opts, L.keys, 'les mêmes polices, dans le même ordre (la 1re : « Comme le film »)'); assert.equal(opts.length, L.td, 'autant que l’autre outil');
            assert.ok(opts.includes('legible') && opts.includes('dys'), 'les polices embarquées (Très lisible, OpenDyslexic)');
            await p.click('.an-dlg [data-an-tab="film"]'); await sleep(200);
            const film = await p.$$eval('.an-dlg [data-an-f="font"] option:not([data-lcf-act])', o => o.map(x => x.value)); assert.deepEqual(film, L.keys.slice(1), 'le film : la même liste');
            await p.click('.an-dlg [data-an-tab="scene"]'); await sleep(200);
            if (!(await p.$('.an-dlg [data-an-els]'))) { await p.click('.an-dlg [data-an="els"]'); await p.waitForSelector('.an-dlg [data-an-els]'); }
        });
        await t('🔤 une police choisie (OpenDyslexic) : appliquée dans l’aperçu et dans l’image de l’export ; chargée avant le dessin', async () => {
            await p.click('.an-dlg [data-an-el="title"]').catch(() => {}); await sleep(200);
            if (!(await p.$('.an-dlg [data-an-elrow="title"] [data-an-ep="font"]'))) { await p.click('.an-dlg [data-an-el="title"]'); await sleep(200); }
            await settle(p); const h0 = await p.evaluate(() => window.__cv());
            await p.selectOption('.an-dlg [data-an-elrow="title"] [data-an-ep="font"]', 'dys'); await sleep(300); await settle(p);
            assert.equal((await A(p)).els.title.font, 'dys');
            assert.notEqual(await p.evaluate(() => window.__cv()), h0, 'l’aperçu a changé');
            assert.ok(await p.evaluate(() => document.fonts.check('32px OpenDyslexic')), 'la police embarquée est chargée');
            const proj = await p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.__anim.P.data)));
            // une page neuve (la police pas encore chargée) : la 1re image de l'export a déjà la bonne police
            const q = await ctx.newPage(); watch(q); await q.goto(base); await ready(q); await tools(q);
            const r = await q.evaluate(async pr => { const plain = JSON.parse(JSON.stringify(pr)); delete plain.scenes[0].els.title.font;
                const first = await window.__frame(pr, 3, 960, 540), again = await window.__frame(pr, 3, 960, 540), none = await window.__frame(plain, 3, 960, 540); return {first: first.h, again: again.h, none: none.h}; }, proj);
            await q.close();
            assert.equal(r.first, r.again, 'la police est attendue avant la 1re image (pas de police par défaut au début)'); assert.notEqual(r.first, r.none, 'l’image de l’export a la police choisie');
        });
        await t('🟦 la légende des groupes est un élément : cachée, agrandie ; la note et la source se réécrivent (champ « Texte »)', async () => {
            const keys = await p.$$eval('.an-dlg [data-an-el]', l => l.map(b => b.dataset.anEl)); assert.ok(keys.includes('dgGroups'), 'la légende des groupes dans la liste : ' + keys.join(', '));
            const svgOf = () => p.evaluate(async () => (await window.LCNDA_EXT.animRender.diagramSvgAt({...window.LCNDA_EXT.__anim.P.data.scenes[0], minText: 0}, 640, 360, .5, 3)).svg);
            const fs0 = Number((await svgOf()).match(/<g class="cq3-grpkey">[^]*?font-size="([\d.]+)"/)[1]);
            await p.click('.an-dlg [data-an-el="dgGroups"]'); await sleep(200);
            for (const k of ['hide', 'size', 'color', 'font', 'weight', 'fpos', 'dx', 'op']) assert.ok(await p.$(`.an-dlg [data-an-elrow="dgGroups"] [data-an-ep="${k}"]`), 'réglage ' + k);
            await setRange(p, '.an-dlg [data-an-elrow="dgGroups"] [data-an-ep="size"]', 2); await sleep(250);
            const fs1 = Number((await svgOf()).match(/<g class="cq3-grpkey">[^]*?font-size="([\d.]+)"/)[1]); assert.ok(Math.abs(fs1 - fs0 * 2) < .05, `× 2 : ${fs0} → ${fs1}`);
            await p.click('.an-dlg [data-an-elrow="dgGroups"] [data-an-ep="hide"]'); await sleep(250);
            assert.doesNotMatch(await svgOf(), /class="cq3-grpkey"/, 'cachée'); assert.deepEqual((await A(p)).els.dgGroups, {size: 2, hide: true});
            await p.click('.an-dlg [data-an-el="dgNote"]'); await sleep(200);
            assert.match(await p.$eval('.an-dlg [data-an-elrow="dgNote"] [data-an-ep="text"]', e => e.placeholder), /Un carré par zone/, 'le texte de départ en indication');
            await p.fill('.an-dlg [data-an-elrow="dgNote"] [data-an-ep="text"]', 'Les VALOMBRE, case par case'); await p.press('.an-dlg [data-an-elrow="dgNote"] [data-an-ep="text"]', 'Tab'); await sleep(250);
            await p.click('.an-dlg [data-an-el="dgSource"]'); await sleep(200);
            await p.fill('.an-dlg [data-an-elrow="dgSource"] [data-an-ep="text"]', 'Source : registres de Naves'); await p.press('.an-dlg [data-an-elrow="dgSource"] [data-an-ep="text"]', 'Tab'); await sleep(250);
            const sv = await svgOf(); assert.match(sv, /<g class="dg-fnote">[^]*Les VALOMBRE, case par case/); assert.match(sv, /<g class="dg-src">[^]*registres de Naves/); assert.doesNotMatch(sv, /Un carré par zone/);
            const sc = await A(p); assert.equal(sc.els.dgNote.text, 'Les VALOMBRE, case par case'); assert.equal(sc.els.dgSource.text, 'Source : registres de Naves');
            await p.click('.an-dlg [data-an="undo"]'); await sleep(300); assert.equal((await A(p)).els.dgSource, undefined, '↶ Annuler');
            await p.click('.an-dlg [data-an="redo"]'); await sleep(300);
        });
        await t('🔍 net et lisible dans la vidéo : image 1920×1080, la source ≥ 2,2 % de la hauteur, le dessin jamais agrandi depuis une petite image', async () => {
            const r = await p.evaluate(async () => {
                const proj = JSON.parse(JSON.stringify(window.LCNDA_EXT.__anim.P.data)), c = document.createElement('canvas'); c.width = 1920; c.height = 1080;
                const info = await window.LCNDA_EXT.animRender.drawFrame(c.getContext('2d'), proj, 3, 1920, 1080), q = info.put, svg = q.r.svg, vbW = Number(svg.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/)[1]);
                const pxPerUnit = (q.w / q.sw) * (q.r.w / vbW), fsSrc = Number(svg.match(/<g class="dg-src">[^]*?font-size="([\d.]+)"/)[1]), fsNote = Number(svg.match(/<g class="dg-fnote">[^]*?font-size="([\d.]+)"/)[1]);
                const small = JSON.parse(JSON.stringify(proj)); small.scenes[0].minText = 0; const c2 = document.createElement('canvas'); c2.width = 1920; c2.height = 1080;
                const i2 = await window.LCNDA_EXT.animRender.drawFrame(c2.getContext('2d'), small, 3, 1920, 1080), s2 = i2.put.r.svg, px2 = (i2.put.w / i2.put.sw) * (i2.put.r.w / Number(s2.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/)[1]));
                const big = JSON.parse(JSON.stringify(proj)); big.scenes[0].minText = .03; const c3 = document.createElement('canvas'); c3.width = 1920; c3.height = 1080;
                const i3 = await window.LCNDA_EXT.animRender.drawFrame(c3.getContext('2d'), big, 3, 1920, 1080), s3 = i3.put.r.svg, px3 = (i3.put.w / i3.put.sw) * (i3.put.r.w / Number(s3.match(/viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/)[1]));
                return {src: fsSrc * pxPerUnit, note: fsNote * pxPerUnit, ratio: q.sw / q.w, src0: Number(s2.match(/<g class="dg-src">[^]*?font-size="([\d.]+)"/)[1]) * px2, src3: Number(s3.match(/<g class="dg-src">[^]*?font-size="([\d.]+)"/)[1]) * px3};
            });
            assert.ok(r.src >= 1080 * .022 * .97, `la source fait ${r.src.toFixed(1)} px de haut (≥ ${(1080 * .022).toFixed(1)})`); assert.ok(r.note >= 1080 * .022 * .97, `la note ${r.note.toFixed(1)} px`);
            assert.ok(r.ratio >= 1, `l’image du dessin a au moins autant de pixels que sa place dans la vidéo (${r.ratio.toFixed(2)} pixel source par pixel)`);
            assert.ok(r.src3 >= 1080 * .03 * .97, `réglable : « 3 % » → ${r.src3.toFixed(1)} px`); assert.ok(r.src0 < r.src3 * .8 && r.src0 <= r.src, `réglable : « Comme dans le diagramme » garde la taille du dessin (${r.src0.toFixed(1)} px)`);
        });
        await t('🔍 l’aperçu à la densité de l’écran (deviceScaleFactor 2) : le canevas a au moins 1,5 pixel par point affiché', async () => {
            const c2 = await browser.newContext({viewport: {width: 1440, height: 900}, deviceScaleFactor: 2}); const q = await c2.newPage(); watch(q);
            await q.goto(base); await ready(q); await tools(q); await openGrp(q);
            const m = await q.evaluate(() => { const c = document.querySelector('.an-dlg [data-an-cv]'); return {w: c.width, css: c.getBoundingClientRect().width}; });
            assert.ok(m.w >= m.css * 1.5, `${m.w} pixels pour ${Math.round(m.css)} points`);
            if (SHOT) { await sleep(500); await q.screenshot({path: path.join(SHOT, 'apres-groupes-1440.png')}); }
            await c2.close();
        });

        await t('aucune erreur JavaScript (1440 px)', async () => { assert.deepEqual(errs, []); });

        for (const [w, h, dark] of [[390, 844, false], [390, 844, true]]) {
            await t(`${w} px${dark ? ', sombre' : ''} : le panneau « ✎ » ouvert, sans défilement de côté, sans erreur`, async () => {
                const e0 = errs.length;
                const q = await (await browser.newContext({viewport: {width: w, height: h}, colorScheme: dark ? 'dark' : 'light', deviceScaleFactor: SHOT ? 2 : 1})).newPage(); watch(q);
                await q.goto(base); await ready(q); await tools(q);
                if (dark) await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.documentElement.classList.add('dark'); });
                await q.evaluate(i => window.LCNDA_EXT.openAnimStudio({id: i}), savedId);
                await q.waitForSelector('.an-dlg [data-an="els"]', {timeout: 20000});
                await q.click('.an-dlg [data-an="els"]'); await q.waitForSelector('.an-dlg [data-an-els]'); await sleep(500);
                await q.click('.an-dlg [data-an-el="title"]'); await sleep(300);
                const m = await q.evaluate(() => { const d = document.querySelector('.an-dlg'), side = [...d.querySelectorAll('.an-els *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > innerWidth + 1; }).map(e => e.className || e.tagName).slice(0, 5);
                    return {doc: document.documentElement.scrollWidth, dlg: d.scrollWidth - d.clientWidth, side}; });
                assert.ok(m.doc <= w, `page ${m.doc} px`); assert.ok(m.dlg <= 1, `Studio : ${m.dlg} px de trop`); assert.deepEqual(m.side, []);
                if (SHOT) { await q.$eval('.an-dlg [data-an-els]', e => e.scrollIntoView()); await sleep(200); await q.screenshot({path: path.join(SHOT, `apres-${w}${dark ? '-sombre' : ''}.png`)}); }
                await q.close();
                assert.deepEqual(errs.slice(e0), []);
            });
        }
    } finally { await browser.close(); proc.kill(); }
    console.log(fails ? `${fails} essai(s) en échec` : 'Chaque élément se règle.');
    process.exit(fails ? 1 : 0);
})();
