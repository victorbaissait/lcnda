'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : « 👁 Ce que je vois » dans les galeries d'images (assets/js/heritage-enquete-photo-voir.js) :
 *   node tests/test-enquete-photo-voir.js            (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur : les détails en plusieurs langues (bandes / stripes / Streifen / franjas, étoiles / stars / Sterne / estrellas,
 *     Ritterkreuz, Doppeladler, fleur-de-lis…), sans faux amis (bandera, Sternberg, Western) ; les nombres écrits (« two stars »,
 *     « drei Streifen », pas « un drapeau à bandes ») ; le nom de couleur de quelques pixels.
 *  2. Navigateur, des petits packs inventés déjà installés (tv-uniforms : 6 uniformes aux couleurs connues ; tv-arms : 5 blasons) :
 *     🎨 couleurs (jaune, rouge + blanc, doré, noir) avec « il reste N images sur 6 » ; noir et blanc / photo ancienne : « tons foncés »
 *     change selon le rendu (le bleu est foncé en noir et blanc, clair sur une plaque orthochromatique ; le rouge foncé partout) ;
 *     🔍 détails multilingues et « Combien ? » ; les aides se combinent ; ✂️ un rectangle tracé sur la photo de l'enquête → le blason
 *     identique passe devant avec son % ; la grille « 🖼 Mes images téléchargées » d'un guide a le même panneau ; mode consultation :
 *     les filtres marchent ; 390 px, sombre : rien ne déborde ; aucune erreur JS.
 * Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
/* une image en deux moitiés : à gauche b, à droite a */
const svg = (a, b) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="60" height="40" viewBox="0 0 3 2"><rect width="3" height="2" fill="${a}"/><rect width="1.5" height="2" fill="${b}"/></svg>`).toString('base64');
const COLS = ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'];
const packOf = (family, rows, imgs) => ({ source: 'essai', licence: 'CC0 + Commons', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-03', family, cols: COLS, rows, imgs, cats: {}, skipped: {} });
const FIX = {
    'tv-uniforms': packOf('uniforms', [
        ['Q920001', 'Uniforme de la garde de VALOMBRE', 'uniforme', 1870, 1914, 'Valombre', 'fr', 'U1.svg', 'tunique bleue à trois bandes jaunes', '', []],
        ['Q920002', 'Uniform of the LACOMBE guard', 'uniforme', 1880, 1900, 'Lacombe', 'fr', 'U2.svg', 'red coat with two stars', '', []],
        ['Q920003', 'Uniform der DURAND-Garde', 'uniforme', 1890, 1918, 'Durand', 'de', 'U3.svg', 'Rock mit Ärmelstreifen und Adler', '', []],
        ['Q920004', 'Uniforme de MAZAUD', 'uniforme', 1850, 1870, 'Mazaud', 'es', 'U4.svg', 'casaca con estrellas y botones dorados', '', []],
        ['Q920005', 'Shako de VALOMBRE', 'casque', 1830, 1860, 'Valombre', 'it', 'U5.svg', 'con pennacchio nero', '', []],
        ['Q920006', 'Uniforme de LACOMBE (atelier)', 'uniforme', 1900, 1910, 'Lacombe', 'fr', 'U6.svg', '', '', []]],
    { 'U1.svg': [svg('#0033aa', '#ffcc00'), 'CC0', 'Dessinateur fictif', ''], 'U2.svg': [svg('#cc0000', '#ffffff'), 'CC0', 'Dessinateur fictif', ''],
        'U3.svg': [svg('#008800', '#000000'), 'CC0', 'Dessinateur fictif', ''], 'U4.svg': [svg('#7a4a1e', '#c0a040'), 'CC0', 'Dessinateur fictif', ''],
        'U5.svg': [svg('#000000', '#ffffff'), 'CC0', 'Dessinateur fictif', ''], 'U6.svg': [svg('#808080', '#ff8800'), 'CC0', 'Dessinateur fictif', ''] }),
    'tv-arms': packOf('arms', [
        ['Q930001', 'Blason de VALOMBRE', 'commune', null, null, 'Valombre', 'fr', 'A1.svg', '', '', []],
        ['Q930002', 'Blason de LACOMBE', 'commune', null, null, 'Lacombe', 'fr', 'A2.svg', '', '', []],
        ['Q930003', 'Blason de DURAND', 'commune', null, null, 'Durand', 'fr', 'A3.svg', '', '', []],
        ['Q930004', 'Blason de MAZAUD', 'commune', null, null, 'Mazaud', 'fr', 'A4.svg', '', '', []],
        ['Q930005', 'Blason de Brumecourt', 'commune', null, null, 'Brumecourt', 'fr', 'A5.svg', '', '', []]],
    { 'A1.svg': [svg('#0033aa', '#ffcc00'), 'CC0', 'Héraut fictif', ''], // à gauche jaune, à droite bleu : le morceau de la photo
        'A2.svg': [svg('#ffcc00', '#0033aa'), 'CC0', 'Héraut fictif', ''], // les mêmes couleurs, à l'envers
        'A3.svg': [svg('#cc0000', '#ffffff'), 'CC0', 'Héraut fictif', ''], 'A4.svg': [svg('#008800', '#000000'), 'CC0', 'Héraut fictif', ''], 'A5.svg': [svg('#7b2fbe', '#ff8800'), 'CC0', 'Héraut fictif', ''] }),
};

function nodePart() {
    const w = { LCNDA_EXT: {} };
    new Function('window', 'document', fs.readFileSync(path.join(appRoot, 'assets/js/heritage-enquete-photo-voir.js'), 'utf8'))(w, {});
    const V = w.LCNDA_EXT.enquetePhotoVoir;
    const det = (name, desc = '') => { const m = V.detailMask('flags', { name, desc, cat: '' }); return V.DETAILS.filter(d => m & d.bit).map(d => d.k); };
    const hex = h => { const n = parseInt(h.slice(1), 16); return V.COLORS[V.colorOf(n >> 16, (n >> 8) & 255, n & 255)].k; };
    return { V, det, cnt: (s, k) => [...V.countsIn(s, k)], hex };
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-epv-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const inst = path.join(dir, 'grands-packs'); fs.mkdirSync(inst, { recursive: true });
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir, { recursive: true });
    fs.writeFileSync(path.join(gpDir, 'telech-v-manifest.json'), JSON.stringify({ version: '2026-12-03', packs: {} }));
    for (const [id, j] of Object.entries(FIX)) {
        const gz = zlib.gzipSync(Buffer.from(JSON.stringify(j)));
        fs.writeFileSync(path.join(inst, `${id}.json.gz`), gz);
        fs.writeFileSync(path.join(inst, `${id}.json.gz.meta`), JSON.stringify({ pack: id, built: '2026-12-03', rows: j.rows.length, size: gz.length, licence: 'CC0 + Commons', source: 'essai' }));
    }
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // la photo : un fond gris ; à droite un blason peint, moitié gauche jaune, moitié droite bleue (x 220–379, y 40–159)
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1)");
$im = imagecreatetruecolor(400, 200); imagefill($im, 0, 0, imagecolorallocate($im, 150, 150, 150));
imagefilledrectangle($im, 220, 40, 299, 159, imagecolorallocate($im, 255, 204, 0)); imagefilledrectangle($im, 300, 40, 379, 159, imagecolorallocate($im, 0, 51, 170)); imagepng($im, MEDIA_DIR . '/blason.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute(['Le blason sur la porte', 'blason.png', 'blason.png']);
echo json_encode(['m' => (int) $pdo->lastInsertId()]);`));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoVoir && window.LCNDA_EXT?.enquetePhotoGalleries && window.LCNDA_EXT?.enquetePhotoDonnees && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        await sleep(500);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const q = await p.evaluate(m => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: 'create', media_ids: [m], title: 'Le blason sur la porte' } }), seed.m);
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(400);

        /* la galerie des uniformes : le panneau, les couleurs */
        const G = 'dialog[data-epg="uniforms"]';
        const openGal = async fam => { await p.evaluate(f => window.LCNDA_EXT.enquetePhotoGalleries.open(f, { api: window.LCNDA_EXT.enquetePhoto.current.api() }), fam); await p.waitForSelector(`dialog[data-epg="${fam}"] [data-epg-it]`, { timeout: 15000 }); };
        const openPanel = async g => { if (!(await p.$eval(`${g} details.epv`, d => d.open))) await p.click(`${g} details.epv > summary`); await p.waitForFunction(x => document.querySelector(`${x} details.epv`)?.open, g); }; // l'app se souvient d'une section ouverte
        await openGal('uniforms');
        out.panel = await p.evaluate(g => { const d = document.querySelector(g), v = d.querySelector('[data-epg-voir] details.epv'); return { has: !!v, open: v?.open, afterModes: !!v && !!(d.querySelector('[data-epg-mode]').compareDocumentPosition(v) & Node.DOCUMENT_POSITION_FOLLOWING), cards: d.querySelectorAll('[data-epg-it]').length,
            colors: [...d.querySelectorAll('[data-epv-color]')].map(b => b.dataset.epvColor), details: [...d.querySelectorAll('[data-epv-detail]')].map(b => b.dataset.epvDetail), draw: !!d.querySelector('[data-epv-draw]') }; }, G);
        await openPanel(G);
        const names = g => p.$$eval(`${g} .epg-name`, bs => bs.map(b => b.textContent));
        const count = g => p.$eval(`${g} [data-epv-count]`, e => e.textContent);
        const waitIdle = async g => { await p.waitForFunction(s => !/j’examine/.test(document.querySelector(`${s} [data-epv-count]`)?.textContent || 'j’examine'), g, { timeout: 20000 }); await sleep(150); };
        const tap = async (g, sel) => { await p.click(`${g} ${sel}`); await waitIdle(g); };
        out.detCounts = await p.$$eval(`${G} [data-epv-detail]`, bs => Object.fromEntries(bs.map(b => [b.dataset.epvDetail, b.querySelector('[data-epv-dn]').textContent])));
        await tap(G, '[data-epv-color="jaune"]');
        out.jaune = { names: await names(G), count: await count(G), badge: await p.$eval(`${G} [data-epv-n]`, e => !e.hidden && e.textContent) };
        await tap(G, '[data-epv-color="jaune"]'); await tap(G, '[data-epv-color="rouge"]'); await tap(G, '[data-epv-color="blanc"]');
        out.rougeBlanc = await names(G);
        await tap(G, '[data-epv-clear]');
        out.cleared = { names: (await names(G)).length, pressed: await p.$$eval(`${G} [data-epv][aria-pressed="true"], ${G} .epv [aria-pressed="true"]:not([data-epv-mode])`, x => x.length), count: await count(G) };
        await tap(G, '[data-epv-color="dore"]'); out.dore = await names(G); await tap(G, '[data-epv-color="dore"]');
        await tap(G, '[data-epv-color="noir"]'); out.noir = (await names(G)).sort(); await tap(G, '[data-epv-color="noir"]');
        await shot('voir-couleurs.png');
        /* noir et blanc, photo ancienne : « tons foncés » change avec le rendu */
        await p.click(`${G} [data-epg-mode="bw"]`); await waitIdle(G);
        out.toneChips = await p.$$eval(`${G} [data-epv-tone]`, bs => bs.map(b => b.dataset.epvTone));
        out.noColorChips = await p.$$eval(`${G} [data-epv-color]`, bs => bs.length);
        await tap(G, '[data-epv-tone="fonce"]'); out.bwDark = (await names(G)).sort();
        await p.click(`${G} [data-epg-mode="ortho"]`); await waitIdle(G);
        out.orthoChipKept = await p.$eval(`${G} [data-epv-tone="fonce"]`, b => b.getAttribute('aria-pressed'));
        out.orthoDark = (await names(G)).sort(); out.orthoWhy = await p.$eval(`${G} [data-epv-why]`, e => e.textContent);
        await tap(G, '[data-epv-clear]'); await p.click(`${G} [data-epg-mode="color"]`); await waitIdle(G);
        /* détails, combien, combinés */
        await tap(G, '[data-epv-detail="etoiles"]'); out.etoiles = (await names(G)).sort();
        out.numSel = await p.$$eval(`${G} [data-epv-num]`, s => s.map(x => x.dataset.epvNum));
        await p.selectOption(`${G} [data-epv-num="etoiles"]`, '2'); await waitIdle(G); out.etoiles2 = await names(G);
        await p.selectOption(`${G} [data-epv-num="etoiles"]`, ''); await waitIdle(G);
        await tap(G, '[data-epv-color="rouge"]'); out.etoilesRouge = await names(G); out.combiCount = await count(G);
        await tap(G, '[data-epv-clear]');
        await tap(G, '[data-epv-detail="bandes"]'); out.bandes = (await names(G)).sort();
        await p.selectOption(`${G} [data-epv-num="bandes"]`, '3'); await waitIdle(G); out.bandes3 = await names(G);
        await tap(G, '[data-epv-clear]');
        await tap(G, '[data-epv-detail="aigle"]'); out.aigle = await names(G); await tap(G, '[data-epv-detail="aigle"]');
        await tap(G, '[data-epv-detail="plumet"]'); out.plumet = await names(G); await tap(G, '[data-epv-detail="boutons"]'); out.plumetBoutons = await names(G);
        await tap(G, '[data-epv-clear]');
        out.hint = await p.$eval(`${G} [data-epv-details]`, e => e.textContent);
        await shot('voir-details.png');
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));

        /* ✂️ entourer le blason sur la photo → le blason identique d'abord, avec son % */
        const B = 'dialog[data-epg="arms"]';
        await openGal('arms');
        await openPanel(B);
        await p.click(`${B} [data-epv-draw]`);
        await p.waitForSelector('dialog.epv-dlg[open] [data-epv-cv]', { timeout: 15000 }); await sleep(300);
        const box = await p.$eval('dialog.epv-dlg [data-epv-cv]', c => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
        await p.mouse.move(box.x + box.w * 0.57, box.y + box.h * 0.25); await p.mouse.down();
        await p.mouse.move(box.x + box.w * 0.75, box.y + box.h * 0.5, { steps: 4 }); await p.mouse.move(box.x + box.w * 0.93, box.y + box.h * 0.75, { steps: 4 }); await p.mouse.up();
        out.sel = await p.$eval('dialog.epv-dlg [data-epv-sel]', e => e.textContent);
        await shot('voir-entourer.png');
        await p.click('dialog.epv-dlg button[type="submit"]');
        await p.waitForSelector('dialog.epv-dlg', { state: 'detached', timeout: 5000 }).catch(() => {});
        await waitIdle(B);
        out.crop = await p.evaluate(g => { const d = document.querySelector(g); return { names: [...d.querySelectorAll('.epg-name')].map(b => b.textContent), sims: [...d.querySelectorAll('[data-epg-it] [data-epv-sim]')].map(b => b.textContent),
            thumb: !!d.querySelector('[data-epv-cthumb] img'), forget: !d.querySelector('[data-epv-forget]').hidden, count: d.querySelector('[data-epv-count]').textContent }; }, B);
        await shot('voir-ressemblance.png');
        await p.click(`${B} [data-epv-forget]`); await waitIdle(B);
        out.forgot = await p.evaluate(g => ({ sims: document.querySelectorAll(`${g} [data-epv-sim]`).length, n: document.querySelectorAll(`${g} [data-epg-it]`).length }), B);
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));

        /* la grille « 🖼 Mes images téléchargées » d'un guide : le même panneau */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('uniformes', window.LCNDA_EXT.enquetePhoto.current.api()));
        const GR = 'dialog[open] [data-epd-grid][data-epd-fam="uniforms"]';
        await p.waitForSelector(GR, { state: 'attached', timeout: 20000 });
        await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'center' }), GR);
        await p.waitForFunction(s => document.querySelector(s)?.querySelector('[data-epd-gfoot]')?.textContent.trim(), GR, { timeout: 15000 });
        out.gridPanel = await p.evaluate(s => !!document.querySelector(`${s} details.epv`) && !!document.querySelector(`${s} [data-epv-mode]`), GR);
        await openPanel(GR);
        await tap(GR, '[data-epv-color="jaune"]');
        out.gridJaune = await p.evaluate(s => ({ names: [...document.querySelectorAll(`${s} .epd-tnc b`)].map(b => b.textContent), foot: document.querySelector(`${s} [data-epd-gfoot]`).textContent, count: document.querySelector(`${s} [data-epv-count]`).textContent }), GR);
        await tap(GR, '[data-epv-color="jaune"]');
        await p.click(`${GR} [data-epv-mode="ortho"]`); await waitIdle(GR);
        out.gridOrtho = await p.evaluate(s => ({ tones: document.querySelectorAll(`${s} [data-epv-tone]`).length, filter: document.querySelector(`${s} .epd-tnb img`)?.style.filter || '' }), GR);
        await p.click(`${GR} [data-epv-mode="color"]`); await waitIdle(GR);
        await shot('voir-guide.png');

        /* 390 px, sombre : rien ne déborde (galerie avec le panneau ouvert, le guide) */
        const overflow = sel => p.evaluate(s => { const d = [...document.querySelectorAll(s)].pop(); const bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, sel);
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await sleep(300);
        out.narrowGuide = await overflow('dialog[open]');
        await p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));
        await openGal('uniforms'); await openPanel(G); await tap(G, '[data-epv-detail="etoiles"]'); await sleep(200);
        out.narrowGal = await overflow(G);
        out.dark = await p.$eval(`${G} details.epv`, e => { const c = getComputedStyle(e); const lum = s => { const m = String(s).match(/\d+(\.\d+)?/g) || [255, 255, 255]; const [r, g, b] = m.slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
            const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
            const chips = [...e.querySelectorAll('.ep-tag')].map(t => { const s = getComputedStyle(t); return { bg: lum(s.backgroundColor), ratio: ratio(s.backgroundColor, s.color) }; });
            return { bg: c.backgroundColor, color: c.color, same: c.backgroundColor === getComputedStyle(e.closest('dialog').querySelector('[data-epg-detail]')).backgroundColor, bodyLum: lum(c.backgroundColor), bodyRatio: ratio(c.backgroundColor, c.color), chipMaxLum: Math.max(...chips.map(x => x.bg)), chipMinRatio: Math.min(...chips.map(x => x.ratio)), chips: chips.length }; });
        await shot('voir-390-sombre.png');
        await p.evaluate(() => document.querySelectorAll('dialog[data-epg]').forEach(d => d.close()));
        await p.setViewportSize({ width: 1280, height: 900 }); await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { delete document.documentElement.dataset.theme; });

        /* mode consultation : les filtres marchent toujours */
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        await openGal('uniforms'); await openPanel(G);
        await tap(G, '[data-epv-color="rouge"]');
        out.kiosk = { names: await names(G), clue: await p.$$eval(`${G} [data-epg-clue]`, x => x.length), draw: await p.$$eval(`${G} [data-epv-draw]`, x => x.length) };
        await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        out.errs = errs;
    } finally { await browser.close().catch(() => {}); proc.kill(); }
}

(async () => {
    const results = [];
    const t = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const N = nodePart();
    t('détails en plusieurs langues, sans accents, sans faux amis', () => {
        assert.deepEqual(N.det('Flag with three red stripes'), ['bandes']); assert.deepEqual(N.det('Bandera con franjas'), ['bandes']); assert.deepEqual(N.det('Drei Streifen'), ['bandes']);
        assert.deepEqual(N.det('Drapeau à bandes'), ['bandes']); assert.deepEqual(N.det('Bandeira do Brasil'), [], 'bandera / bandeira ne sont pas des bandes');
        assert.deepEqual(N.det('Stars and Stripes').sort(), ['bandes', 'etoiles']); assert.deepEqual(N.det('Twee sterren'), ['etoiles']); assert.deepEqual(N.det('Dos estrellas'), ['etoiles']);
        assert.deepEqual(N.det('Sternberg'), []); assert.deepEqual(N.det('Western Union'), []); assert.deepEqual(N.det('Starostwo'), []);
        assert.deepEqual(N.det('Ritterkreuz des Eisernen Kreuzes'), ['croix']); assert.deepEqual(N.det('Doppeladler'), ['aigle']); assert.deepEqual(N.det('Orzeł Biały'), ['aigle']);
        assert.deepEqual(N.det('Fleur-de-lis of Florence'), ['lys']); assert.deepEqual(N.det('Fleur jaune'), []); assert.deepEqual(N.det('Lisbonne'), []);
        assert.deepEqual(N.det('Wappen mit Löwen'), ['lion']); assert.deepEqual(N.det('Kotwica'), ['ancre']); assert.deepEqual(N.det('Corona ferrea'), ['couronne']);
    });
    t('« Combien ? » : le nombre écrit devant le détail, en plusieurs langues', () => {
        assert.deepEqual(N.cnt('Flag with two stars', 'etoiles'), [2]); assert.deepEqual(N.cnt('Drapeau à deux étoiles rouges', 'etoiles'), [2]); assert.deepEqual(N.cnt('two red stars', 'etoiles'), [2]);
        assert.deepEqual(N.cnt('3 stripes', 'bandes'), [3]); assert.deepEqual(N.cnt('drei Streifen', 'bandes'), [3]); assert.deepEqual(N.cnt('Flagge mit fünf Sternen', 'etoiles'), [5]);
        assert.deepEqual(N.cnt('une étoile', 'etoiles'), [1]); assert.deepEqual(N.cnt('un drapeau à bandes', 'bandes'), [], 'pas de nombre inventé');
    });
    t('le nom de couleur d’un pixel', () => {
        const m = { '#ffcc00': 'jaune', '#0033aa': 'bleu', '#cc0000': 'rouge', '#ffffff': 'blanc', '#000000': 'noir', '#008800': 'vert', '#7a4a1e': 'marron', '#c0a040': 'dore', '#808080': 'gris', '#ff8800': 'orange', '#7b2fbe': 'violet', '#1d2b6b': 'bleu' };
        for (const [h, k] of Object.entries(m)) assert.equal(N.hex(h), k, h);
    });
    t('chaque galerie a ses détails (rien d’inventé pour les procédés photo)', () => {
        assert.ok(N.V.detailsOf('uniforms').some(d => d.k === 'chevrons')); assert.ok(N.V.detailsOf('vehicles').some(d => d.k === 'capote')); assert.ok(N.V.detailsOf('arms').some(d => d.k === 'lys'));
        assert.deepEqual(N.V.detailsOf('processes'), []);
    });
    if (!chromium) results.push(['⚠', 'navigateur absent : partie navigateur sautée']);
    else {
        const out = {}; let err = null;
        for (let i = 0; i < 4; i++) { // un autre essai peut fermer le navigateur : on recommence
            err = null; for (const k of Object.keys(out)) delete out[k];
            try { await browserPart(out); break; } catch (e) { err = e; if (!/closed|Target page|browser has been|database is locked/i.test(String(e.message))) break; await sleep(1500); }
        }
        t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            const n = s => String(s).replace(/\s/g, '');
            t('la galerie : « 👁 Ce que je vois » replié sous les rendus, couleurs, détails de la famille, ✂️', () => {
                const pnl = out.panel; assert.ok(pnl.has && !pnl.open && pnl.afterModes && pnl.draw, JSON.stringify(pnl)); assert.equal(pnl.cards, 6);
                assert.equal(pnl.colors.length, 11); assert.ok(pnl.details.includes('chevrons') && pnl.details.includes('bandes') && !pnl.details.includes('capote'), JSON.stringify(pnl.details));
                assert.equal(out.detCounts.etoiles, '(2)'); assert.equal(out.detCounts.bandes, '(2)');
            });
            t('🎨 couleurs calculées sur les vignettes : jaune, rouge + blanc, doré, noir ; « il reste N images sur 6 »', () => {
                assert.deepEqual(out.jaune.names, ['Uniforme de la garde de VALOMBRE']); assert.match(n(out.jaune.count), /Ilreste1imagesur6/); assert.match(n(out.jaune.badge), /1sur6/);
                assert.deepEqual(out.rougeBlanc, ['Uniform of the LACOMBE guard']); assert.deepEqual(out.dore, ['Uniforme de MAZAUD']);
                assert.deepEqual(out.noir, ['Shako de VALOMBRE', 'Uniform der DURAND-Garde']);
                assert.equal(out.cleared.names, 6); assert.equal(out.cleared.pressed, 0); assert.match(n(out.cleared.count), /^6images/);
            });
            t('⚫ noir et blanc / photo ancienne : tons clairs / moyens / foncés selon le rendu (le bleu foncé en noir et blanc, clair sur plaque ancienne)', () => {
                assert.deepEqual(out.toneChips, ['clair', 'moyen', 'fonce']); assert.equal(out.noColorChips, 0);
                assert.ok(out.bwDark.includes('Uniforme de la garde de VALOMBRE') && out.bwDark.includes('Uniform of the LACOMBE guard'), JSON.stringify(out.bwDark));
                assert.equal(out.orthoChipKept, 'true');
                assert.ok(!out.orthoDark.includes('Uniforme de la garde de VALOMBRE') && out.orthoDark.includes('Uniform of the LACOMBE guard'), JSON.stringify(out.orthoDark));
                assert.match(out.orthoWhy, /rouge/);
            });
            t('🔍 détails multilingues (stars, estrellas, Streifen, Adler, pennacchio) ; « Combien ? » ; combinés avec une couleur ; le texte dit ses limites', () => {
                assert.deepEqual(out.etoiles, ['Uniform of the LACOMBE guard', 'Uniforme de MAZAUD']); assert.deepEqual(out.numSel, ['etoiles']); assert.deepEqual(out.etoiles2, ['Uniform of the LACOMBE guard']);
                assert.deepEqual(out.etoilesRouge, ['Uniform of the LACOMBE guard']); assert.match(n(out.combiCount), /Ilreste1imagesur6/);
                assert.deepEqual(out.bandes, ['Uniform der DURAND-Garde', 'Uniforme de la garde de VALOMBRE']); assert.deepEqual(out.bandes3, ['Uniforme de la garde de VALOMBRE']);
                assert.deepEqual(out.aigle, ['Uniform der DURAND-Garde']); assert.deepEqual(out.plumet, ['Shako de VALOMBRE']); assert.deepEqual(out.plumetBoutons, []);
                assert.match(out.hint, /Seulement quand le nom ou la description/);
            });
            t('✂️ un rectangle sur la photo de l’enquête : le blason identique d’abord (avec son %), celui aux couleurs inversées ensuite ; « Oublier »', () => {
                assert.match(out.sel, /Morceau choisi/);
                assert.equal(out.crop.names[0], 'Blason de VALOMBRE', JSON.stringify(out.crop)); assert.equal(out.crop.names[1], 'Blason de LACOMBE', JSON.stringify(out.crop));
                assert.equal(out.crop.sims.length, 5); const pc = out.crop.sims.map(s => Number(s.replace(/\D/g, ''))); assert.ok(pc[0] >= 80 && pc[0] > pc[1] && pc[1] > pc[4], JSON.stringify(pc));
                assert.ok(out.crop.thumb && out.crop.forget, JSON.stringify(out.crop)); assert.match(n(out.crop.count), /Ilreste5imagessur5/);
                assert.deepEqual(out.forgot, { sims: 0, n: 5 });
            });
            t('la grille « 🖼 Mes images téléchargées » d’un guide : le même panneau (avec son rendu), le pied compte ce qui reste', () => {
                assert.equal(out.gridPanel, true); assert.deepEqual(out.gridJaune.names, ['Uniforme de la garde de VALOMBRE']); assert.match(n(out.gridJaune.foot), /1sur1image(?!s)/); assert.match(n(out.gridJaune.count), /Ilreste1imagesur6/);
                assert.equal(out.gridOrtho.tones, 3); assert.equal(out.gridOrtho.filter, 'url("#epg-ortho")');
            });
            t('mode consultation : les filtres marchent (lecture seule), toujours pas de ＋ Indice', () => {
                assert.deepEqual(out.kiosk.names, ['Uniform of the LACOMBE guard']); assert.equal(out.kiosk.clue, 0); assert.equal(out.kiosk.draw, 1);
            });
            t('390 px, sombre : rien ne déborde ; le panneau suit le thème ; aucune erreur JS', () => {
                for (const [k, o] of Object.entries({ gal: out.narrowGal, guide: out.narrowGuide })) assert.ok(o.page && o.dlg && !o.bad.length, `${k} : ${JSON.stringify(o)}`);
                assert.notEqual(out.dark.bg, out.dark.color, 'le texte du panneau se lit');
                assert.ok(out.dark.bodyLum < 0.2, `sombre : le corps du panneau est sombre (${out.dark.bg})`); assert.ok(out.dark.bodyRatio >= 4.5, `sombre : texte lisible (${out.dark.bodyRatio})`);
                assert.ok(out.dark.chips > 0 && out.dark.chipMaxLum < 0.2, 'sombre : les pastilles sont sombres'); assert.ok(out.dark.chipMinRatio >= 4.5, `sombre : texte des pastilles lisible (${out.dark.chipMinRatio})`); assert.ok(out.dark.same, 'le même fond que le détail de la galerie (les variables de l’app)');
                assert.deepEqual(out.errs, []);
            });
        }
    }
    for (const r of results) console.log(r.join(' '));
    const bad = results.filter(r => r[0] === '✗');
    console.log(bad.length ? `\n${bad.length} échec(s)` : `\n✓ ${results.length} vérifications`);
    process.exit(bad.length ? 1 : 0);
})();
