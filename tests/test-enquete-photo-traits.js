'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : 🎨 la couleur et l'épaisseur du trait (heritage-enquete-photo.js, ▭ ◯ ➚ ✎ T) :
 *   node tests/test-enquete-photo-traits.js            (SHOTS=dossier pour garder des captures)
 *  - par défaut : le jaune et l'épaisseur d'avant (rien d'écrit sur la forme) ;
 *  - 🎨 → rouge + « Épais » AVANT de dessiner : le ▭ suivant est rouge et épais (dessin, calque gardé, et le choix gardé dans
 *    l'enquête : settings.stroke) ;
 *  - ✋ choisir la forme → bleu, « Très épais » : changé, avec « ↶ Annuler » (jamais de fenêtre de confirmation) ; Annuler revient ;
 *  - « Appliquer à tout le calque » (deux ✎ sur « Mes notes ») ; T (texte) : la couleur seulement ;
 *  - ⤓ l'image exportée avec les calques garde la couleur et l'épaisseur ; le serveur borne l'épaisseur et refuse une couleur
 *    mal écrite ; rouvrir l'enquête : tout est là ; consultation : pas de 🎨 ; 390 px sombre : rien ne déborde ; aucune erreur JS.
 * Noms inventés (MAZAUD, DURAND).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    if (!chromium) { console.log('SKIP : Playwright absent'); return; }
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-eptr-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1)");
$im = imagecreatetruecolor(800, 520); imagefill($im, 0, 0, imagecolorallocate($im, 128, 128, 128)); imagepng($im, MEDIA_DIR . '/gris.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES('Ferme DURAND', 'image', 'gris.png', 'gris.png')")->execute();
echo json_encode(['m' => (int) $pdo->lastInsertId()]);`));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const out = {};
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const p = await ctx.newPage(); const errs = [], dialogs = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { dialogs.push(d.type()); d.dismiss().catch(() => {}); }); // aucune fenêtre confirm() / alert()
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const api = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const D = 'dialog.ep-dlg';
        const q = await post('create', { media_ids: [seed.m], title: 'La ferme DURAND' });
        const openInq = async () => { await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector(`${D} .ep-view.is-cur img.ep-photo`, { timeout: 15000 }); await p.waitForFunction(d => document.querySelector(`${d} img.ep-photo`)?.naturalWidth > 0, D); await sleep(400); };
        await openInq();
        const box = await p.$eval(`${D} .ep-view.is-cur img.ep-photo`, e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
        const drag = async (tool, a, b) => { await p.click(`${D} [data-ep-tool="${tool}"]`); await p.mouse.move(box.x + box.w * a[0], box.y + box.h * a[1]); await p.mouse.down(); await p.mouse.move(box.x + box.w * (a[0] + b[0]) / 2, box.y + box.h * (a[1] + b[1]) / 2, { steps: 4 }); await p.mouse.move(box.x + box.w * b[0], box.y + box.h * b[1], { steps: 4 }); await p.mouse.up(); };
        const layers = async () => (await api('get', { id: q.id })).inquiry.images[0].layers;
        const flush = () => p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.flush());
        const svgOf = id => p.evaluate(([d, i]) => { const g = document.querySelector(`${d} svg.ep-svg [data-shape="${i}"]`); const el = g?.querySelector('rect, ellipse, polyline, line, text'); return el ? { stroke: el.getAttribute('stroke'), fill: el.getAttribute('fill'), sw: Number(el.getAttribute('stroke-width')) } : null; }, [D, id]);

        /* par défaut : le jaune d'avant */
        await drag('free', [0.1, 0.1], [0.3, 0.2]); await flush(); await sleep(300);
        let L = await layers(); const free0 = L.find(l => l.id === 'notes').shapes[0];
        out.def = { color: free0.color ?? null, sw: free0.sw ?? null, svg: await svgOf(free0.id) };
        out.btn = await p.evaluate(d => !!document.querySelector(`${d} [data-ep-stylebtn]`), D);

        /* 🎨 rouge + Épais avant de dessiner, puis ▭ */
        await p.click(`${D} [data-ep-stylebtn]`);
        out.popFor = await p.$eval(`${D} [data-ep-stylepop] .ep-stylefor`, e => e.textContent);
        await p.click(`${D} [data-ep-col="#d1242f"]`); await p.click(`${D} [data-ep-sw="2"]`); await sleep(700);
        out.toastsNext = await p.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map(t => t.textContent).join(' | '));
        await shot('trait-pop.png');
        out.settings = (await api('get', { id: q.id })).inquiry.settings?.stroke || null;
        await drag('rect', [0.4, 0.3], [0.7, 0.6]);
        await p.waitForSelector('dialog.h-modal [name="text"]', { timeout: 5000 });
        await p.fill('dialog.h-modal [name="text"]', 'Le portail de la ferme');
        await p.click('dialog.h-modal button[type="submit"]'); await sleep(1300); await flush(); await sleep(300);
        L = await layers();
        const rectL = L.find(l => l.shapes.some(s => s.t === 'rect')), rect = rectL.shapes[0];
        out.rect = { color: rect.color, sw: rect.sw, layer: rectL.name, svg: await svgOf(rect.id) };

        /* ✋ la forme choisie → bleu, puis ↶ Annuler ; Très épais */
        await p.click(`${D} [data-ep-tool="hand"]`);
        await p.evaluate(([d, id]) => { const el = document.querySelector(`${d} svg.ep-svg [data-shape="${id}"] rect`); const r = el.getBoundingClientRect(); el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: r.left + 1, clientY: r.top + 1, pointerId: 1 })); window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 })); }, [D, rect.id]);
        await sleep(200);
        out.selFor = await p.$eval(`${D} [data-ep-stylepop] .ep-stylefor`, e => e.textContent);
        out.selOn = await p.$eval(`${D} [data-ep-stylepop] .ep-swatch.is-on`, e => e.dataset.epCol);
        await p.click(`${D} [data-ep-col="#0a6cff"]`); await sleep(300);
        out.blue = await svgOf(rect.id);
        out.undoToast = await p.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map(t => t.textContent).find(t => /Couleur de la forme changée/.test(t)) || '');
        out.undone = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; });
        await sleep(400);
        out.afterUndo = await svgOf(rect.id);
        await p.click(`${D} [data-ep-col="#0a6cff"]`); await p.click(`${D} [data-ep-sw="3.5"]`); await sleep(300); await flush(); await sleep(300);
        L = await layers(); const rect2 = L.flatMap(l => l.shapes).find(s => s.id === rect.id);
        out.rect2 = { color: rect2.color, sw: rect2.sw, svg: await svgOf(rect.id) };

        /* tout le calque : deux ✎ sur « Mes notes » */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.select(null)); await sleep(100);
        await drag('free', [0.1, 0.7], [0.3, 0.9]); await flush(); await sleep(200);
        L = await layers(); const notes = L.find(l => l.id === 'notes');
        await p.click(`${D} [data-ep-tool="hand"]`);
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.current.select(id), free0.id); await sleep(150);
        out.layerBtn = await p.$eval(`${D} [data-ep-stylelayer]`, b => b.textContent).catch(() => '');
        await p.click(`${D} [data-ep-col="#1a7f37"]`); await sleep(200);
        await p.click(`${D} [data-ep-stylelayer]`); await sleep(300); await flush(); await sleep(300);
        L = await layers(); out.layerAll = L.find(l => l.id === 'notes').shapes.map(s => s.color || null);
        out.notesN = notes.shapes.length;

        /* T : la couleur seulement */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.select(null)); await sleep(100);
        await p.click(`${D} [data-ep-col="#ffffff"]`); await sleep(100);
        await p.click(`${D} [data-ep-tool="text"]`); await p.mouse.click(box.x + box.w * 0.5, box.y + box.h * 0.8);
        await p.waitForSelector('dialog.ask-text-dialog input[name="answer"]', { timeout: 5000 });
        await p.fill('dialog.ask-text-dialog input[name="answer"]', 'DURAND');
        await p.keyboard.press('Enter'); await sleep(500); await flush(); await sleep(300);
        L = await layers(); const tx = L.flatMap(l => l.shapes).find(s => s.t === 'text');
        out.text = tx ? { color: tx.color, sw: tx.sw ?? null, fill: (await svgOf(tx.id))?.fill } : null;
        await p.click(`${D} [data-ep-tool="hand"]`);
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.current.select(id), tx?.id); await sleep(100);
        out.textWidthsHidden = await p.$eval(`${D} .ep-widths`, e => e.hidden);

        /* ⤓ l'export avec les calques : la couleur et l'épaisseur du ▭ */
        out.exp = await p.evaluate(async ([id]) => {
            const t = window.LCNDA_EXT.enquetePhoto.current, im = t.img, s = t.findShape(id), cv = await t.composite(im, { layers: true }), g = cv.getContext('2d');
            const x = Math.round(s.x * cv.width), y = Math.round((s.y + s.h / 2) * cv.height);
            const px = dx => [...g.getImageData(x + dx, y, 1, 1).data].slice(0, 3);
            const without = await t.composite(im, { layers: false });
            return { edge: px(0), in4: px(4), out9: px(9), plain: [...without.getContext('2d').getImageData(x, y, 1, 1).data].slice(0, 3) };
        }, [rect.id]);

        /* le serveur : épaisseur bornée, couleur mal écrite refusée */
        const im0 = (await api('get', { id: q.id })).inquiry.images[0];
        await post('image_save', { image_id: im0.id, layers: [...im0.layers, { id: 'x', name: 'Essai', visible: true, locked: false, shapes: [{ id: 'z1', t: 'rect', x: 0.1, y: 0.1, w: 0.1, h: 0.1, sw: 99, color: 'red' }, { id: 'z2', t: 'circle', x: 0.2, y: 0.2, w: 0.1, h: 0.1, sw: -3 }] }] });
        const back = (await api('get', { id: q.id })).inquiry.images[0].layers.find(l => l.id === 'x').shapes;
        out.server = back.map(s => ({ sw: s.sw ?? null, color: s.color ?? null }));
        await post('image_save', { image_id: im0.id, layers: im0.layers });

        /* rouvrir : tout est là ; le prochain trait aussi */
        await p.evaluate(() => document.querySelector('dialog.ep-dlg')?.close()); await sleep(500);
        await openInq();
        out.reopen = { svg: await svgOf(rect.id), next: await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.nextStroke()) };

        /* 390 px, sombre : la palette ouverte ne déborde pas */
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'dark' })); A.applyDesign(); }); await sleep(300);
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.styleOpen = true; t.syncStyle(); }); await sleep(300);
        await shot('trait-390.png');
        out.narrow = await p.evaluate(d => { const g = document.querySelector(d), pop = g.querySelector('[data-ep-stylepop]'); const bad = [...pop.querySelectorAll('*'), pop].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, bad, shadow: getComputedStyle(pop).boxShadow, radius: getComputedStyle(pop).borderRadius, bg: getComputedStyle(pop).backgroundColor }; }, D);
        await p.setViewportSize({ width: 1440, height: 900 }); await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'portfolio' })); A.applyDesign(); });

        /* consultation : pas de 🎨 */
        await p.evaluate(() => document.querySelector('dialog.ep-dlg')?.close()); await sleep(400);
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        await openInq();
        out.kiosk = await p.evaluate(d => !!document.querySelector(`${d} [data-ep-stylebtn]`), D);
        await p.evaluate(() => { document.querySelector('dialog.ep-dlg')?.close(); document.body.classList.remove('is-kiosk'); });
        out.errs = errs; out.dialogs = dialogs;
    } finally { await browser.close(); proc.kill(); }
    console.log(JSON.stringify(out));
    const u = 800 / 400; // l'image fait 800 px : u = 2
    assert.deepEqual({ color: out.def.color, sw: out.def.sw }, { color: null, sw: null }, 'par défaut : rien d’écrit sur la forme');
    assert.equal(out.def.svg.stroke, '#ffd84d', 'par défaut : le jaune d’avant');
    assert.equal(out.def.svg.sw, +(u * 1.2).toFixed(1), 'par défaut : l’épaisseur d’avant');
    assert.ok(out.btn, 'le bouton 🎨');
    assert.match(out.popFor, /prochaine forme/);
    assert.ok(!/Annuler/.test(out.toastsNext), 'régler la prochaine forme : pas de message à annuler');
    assert.deepEqual(out.settings, { color: '#d1242f', sw: 2 }, 'le choix gardé dans l’enquête');
    assert.equal(out.rect.color, '#d1242f'); assert.equal(out.rect.sw, 2); assert.match(out.rect.layer, /^1 · Le portail/);
    assert.equal(out.rect.svg.stroke, '#d1242f'); assert.equal(out.rect.svg.sw, +(u * 1.2 * 2).toFixed(1));
    assert.match(out.selFor, /forme choisie/); assert.equal(out.selOn, '#d1242f');
    assert.equal(out.blue.stroke, '#0a6cff', 'la forme choisie change');
    assert.ok(out.undoToast && out.undone, '« ↶ Annuler »');
    assert.equal(out.afterUndo.stroke, '#d1242f', 'Annuler revient au rouge');
    assert.deepEqual({ color: out.rect2.color, sw: out.rect2.sw }, { color: '#0a6cff', sw: 3.5 });
    assert.equal(out.rect2.svg.sw, +(u * 1.2 * 3.5).toFixed(1));
    assert.match(out.layerBtn, /Mes notes/); assert.equal(out.notesN, 2);
    assert.deepEqual(out.layerAll, ['#1a7f37', '#1a7f37'], 'tout le calque');
    assert.ok(out.text && out.text.color === '#ffffff' && out.text.fill === '#ffffff' && out.text.sw === null, 'T : la couleur, pas d’épaisseur ' + JSON.stringify(out.text));
    assert.equal(out.textWidthsHidden, true);
    const near = (a, b, t = 40) => a.every((v, i) => Math.abs(v - b[i]) <= t);
    assert.ok(near(out.exp.edge, [10, 108, 255]), 'export : le bleu ' + JSON.stringify(out.exp));
    assert.ok(near(out.exp.in4, [10, 108, 255]), 'export : très épais (4 px du trait : encore bleu) ' + JSON.stringify(out.exp));
    assert.ok(near(out.exp.out9, [128, 128, 128], 6), 'export : pas plus épais que ça');
    assert.ok(near(out.exp.plain, [128, 128, 128], 6), 'sans les calques : l’image d’origine');
    assert.deepEqual(out.server, [{ sw: 8, color: null }, { sw: null, color: null }], 'le serveur borne et refuse');
    assert.equal(out.reopen.svg.stroke, '#0a6cff'); assert.deepEqual(out.reopen.next, { color: '#ffffff', sw: 1 }, 'le dernier choix (l’épaisseur du calque appliqué, puis le blanc) revient');
    assert.ok(out.narrow.page && !out.narrow.bad.length, '390 px : ' + JSON.stringify(out.narrow));
    assert.equal(out.narrow.radius, '0px', 'coins carrés'); assert.notEqual(out.narrow.bg, 'rgb(255, 255, 255)', 'sombre : le fond suit le thème'); assert.notEqual(out.narrow.shadow, 'none', 'ombre décalée');
    assert.equal(out.kiosk, false, 'consultation : pas de 🎨');
    assert.deepEqual(out.dialogs, [], 'jamais de confirm()');
    assert.deepEqual(out.errs, [], 'aucune erreur JS');
    console.log('OK test-enquete-photo-traits');
})().catch(e => { console.error(e); process.exit(1); });
