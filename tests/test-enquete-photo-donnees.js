'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : les données téléchargées branchées sur l'enquête (assets/js/heritage-enquete-photo-donnees.js) :
 *   node tests/test-enquete-photo-donnees.js            (SHOTS=dossier pour garder des captures)
 *  Des petits packs inventés, rangés là où l'app range les packs installés (<données>/grands-packs : tv-vehicles, tv-vehicles_cars,
 *  tv-uniforms, avec leur sommaire .meta) ; tv-vehicles_other n'est pas installé (servi comme une version GitHub, installé au clic).
 *  1. Chaque guide (aides, -plus, -suite, et les nouveaux) a sa partie « 🖼 Mes images téléchargées » sous ses faits sûrs, avec l'état
 *     de chaque pack : installé (« N images », ouvre la galerie) ou pas (« 📦 Installer (N images, ≈ X Mo) ») ; chaque famille de
 *     galerie a au moins un guide ; 🚲 Véhicules : les 3 packs.
 *  2. Questions → 🚲 Véhicules (guide) → 🚗 automobiles : la galerie sur ce pack seulement → une image → ＋ Indice : pas avant, licence, Wikidata ↗.
 *  3. 🔎 Chercher dans mes données : trouve dans plusieurs familles, les guides et 📚 Repères ; propose les packs pas installés ;
 *     ＋ Indice depuis un résultat ; chaque question a sa rangée « 🖼 Mes images ».
 *  4. 📦 Installer depuis un guide : rien avant le clic ; après, la ligne passe à « installé ».
 *  5. Mode consultation : on regarde (guide, galerie, recherche), ni « 📦 Installer » ni « ＋ Indice ».
 *  6. 1440 px, 390 px et sombre : rien ne déborde ; aucune erreur JS.
 * Noms inventés (Valombre, Brumecourt).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
let chromium = null;
try { ({ chromium } = require('playwright')); } catch (_) { try { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const svg = (a, b) => 'data:image/svg+xml;base64,' + Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 3 2"><rect width="3" height="2" fill="${a}"/><rect width="1.5" height="2" fill="${b}"/></svg>`).toString('base64');
const COLS = ['q', 'nom', 'cat', 'de', 'a', 'lieu', 'pays', 'fichier', 'desc', 'iso', 'periodes'];
const packOf = (family, rows, imgs) => ({ source: 'essai', licence: 'CC0 + Commons', url: 'https://www.wikidata.org/wiki/Wikidata:Copyright', built: '2026-12-01', family, cols: COLS, rows, imgs, cats: {}, skipped: {} });
const FIX = {
    'tv-vehicles': packOf('vehicles', [['Q910001', 'Moto Valombre Sport', 'moto', 1923, 1930, 'Ateliers Valombre', 'fr', 'Moto Valombre.svg', 'moto inventée', '', []],
        ['Q910002', 'Tracteur Brumecourt T1', 'tracteur', 1948, 1955, 'Brumecourt', 'be', 'Tracteur Brumecourt.svg', '', '', []]],
        { 'Moto Valombre.svg': [svg('#222222', '#aa0000'), 'CC BY-SA 4.0', 'Photographe fictif', 'https://creativecommons.org/licenses/by-sa/4.0'], 'Tracteur Brumecourt.svg': [svg('#cc3300', '#333333'), 'CC0', 'Agriculteur fictif', ''] }),
    'tv-vehicles_cars': packOf('vehicles_cars', [['Q910101', 'Valombre Torpédo 12 CV', 'auto', 1925, 1931, 'Automobiles Valombre', 'fr', 'Valombre Torpedo.svg', 'modèle inventé', '', []],
        ['Q910102', 'Brumecourt Cabriolet', 'auto', 1952, 1958, 'Brumecourt Motors', 'be', 'Brumecourt Cabriolet.svg', '', '', []],
        ['Q910103', 'Ford Model T', 'auto', 1908, 1927, 'Ford', 'us', 'Ford T.svg', 'le « Ford T » du guide (nom différent)', '', []]],
        { 'Ford T.svg': [svg('#000000', '#444444'), 'Public domain', 'Photographe fictif', ''], 'Valombre Torpedo.svg': [svg('#111111', '#cc0000'), 'Public domain', 'Photographe fictif', ''], 'Brumecourt Cabriolet.svg': [svg('#336699', '#eeeeee'), 'CC0', 'Photographe fictif', ''] }),
    'tv-uniforms': packOf('uniforms', [['Q910201', 'Uniforme de la garde de Valombre', 'uniforme', 1872, 1914, 'Valombre', 'fr', 'Garde Valombre.svg', 'uniforme inventé', '', []],
        ['Q910202', 'Shako de Brumecourt', 'casque', 1830, 1870, 'Brumecourt', 'be', 'Shako Brumecourt.svg', '', '', []]],
        { 'Garde Valombre.svg': [svg('#1d2b6b', '#c0a040'), 'CC BY 4.0', 'Dessinateur fictif', 'https://creativecommons.org/licenses/by/4.0'], 'Shako Brumecourt.svg': [svg('#000000', '#ffffff'), 'Public domain', 'Dessinateur fictif', ''] }),
    // pas installé : servi comme une version GitHub (installé seulement au clic sur « 📦 Installer »)
    'tv-vehicles_other': packOf('vehicles_other', [['Q910301', 'Locomotive Valombre 231', 'train', 1912, 1950, 'Valombre', 'fr', 'Loco Valombre.svg', '', '', []],
        ['Q910302', 'Paquebot Brumecourt', 'bateau', 1905, 1930, 'Brumecourt', 'be', 'Paquebot.svg', '', '', []]],
        { 'Loco Valombre.svg': [svg('#202020', '#808080'), 'CC0', 'Cheminot fictif', ''], 'Paquebot.svg': [svg('#ffffff', '#003366'), 'CC0', 'Marin fictif', ''] }),
};

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-epd-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const inst = path.join(dir, 'grands-packs'); fs.mkdirSync(inst, { recursive: true }); // là où l'app range les packs installés (lib/grands_packs_route.php : gp_dir)
    const gpDir = path.join(tmp, 'gp'); fs.mkdirSync(gpDir, { recursive: true }); // la « version GitHub » des essais
    const gz = {}; for (const [id, j] of Object.entries(FIX)) gz[id] = zlib.gzipSync(Buffer.from(JSON.stringify(j)));
    for (const id of ['tv-vehicles', 'tv-vehicles_cars', 'tv-uniforms']) {
        fs.writeFileSync(path.join(inst, `${id}.json.gz`), gz[id]);
        fs.writeFileSync(path.join(inst, `${id}.json.gz.meta`), JSON.stringify({ pack: id, built: '2026-12-01', rows: FIX[id].rows.length, size: gz[id].length, licence: 'CC0 + Commons', source: 'essai' }));
    }
    fs.writeFileSync(path.join(gpDir, 'tv-vehicles_other.json.gz'), gz['tv-vehicles_other']);
    fs.writeFileSync(path.join(gpDir, 'telech-v-manifest.json'), JSON.stringify({ version: '2026-12-01', packs: { 'tv-vehicles_other': { name: 'tv-vehicles_other.json.gz', size: gz['tv-vehicles_other'].length,
        sha256: crypto.createHash('sha256').update(gz['tv-vehicles_other']).digest('hex'), built: '2026-12-01', rows: 2, licence: 'CC0 + Commons', source: 'essai' } } }));
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_GP_DIR: gpDir };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','VALOMBRE','male','deceased',1)");
$im = imagecreatetruecolor(400, 260); imagefill($im, 0, 0, imagecolorallocate($im, 210, 200, 180)); imagefilledrectangle($im, 60, 120, 300, 220, imagecolorallocate($im, 40, 40, 40)); imagepng($im, MEDIA_DIR . '/auto.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute(['Une voiture devant la ferme', 'auto.png', 'auto.png']);
echo json_encode(['m' => (int) $pdo->lastInsertId()]);`));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoDonnees && window.LCNDA_EXT?.enquetePhotoGalleries && window.LCNDA_EXT?.grandsPacks && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        await sleep(600); // les guides de -plus.js et -suite.js
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const closeOthers = () => p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));
        const q = await post('create', { media_ids: [seed.m], title: 'Une voiture devant la ferme' });
        out.inqId = q.id;
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(500);

        /* 1. chaque guide : ses faits sûrs + « 🖼 Mes images téléchargées » */
        out.map = await p.evaluate(() => { const X = window.LCNDA_EXT.enquetePhotoAides, D = window.LCNDA_EXT.enquetePhotoDonnees, Gl = window.LCNDA_EXT.enquetePhotoGalleries;
            return { guides: Object.keys(X.GUIDES), fams: D.GUIDE_FAMS, keys: Gl.KEYS, famGuide: Object.fromEntries(Gl.KEYS.map(k => [k, Gl.FAMILIES[k].guide || ''])) }; });
        const readGuide = () => p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(), sec = d.querySelector('section.epd');
            return { listHidden: !!d.querySelector('.ep-guide[hidden]') && getComputedStyle(d.querySelector('.ep-guide')).display === 'none', facts: d.querySelectorAll('.ep-guide > li').length, factsBefore: !!sec && !!d.querySelector('.ep-guide') && !!(d.querySelector('.ep-guide').compareDocumentPosition(sec) & Node.DOCUMENT_POSITION_FOLLOWING), h: sec?.querySelector('.epd-h')?.textContent || '',
                rows: [...(sec?.querySelectorAll('[data-epd-src]') || [])].map(li => ({ id: li.dataset.epdSrc, on: li.classList.contains('is-on'), text: li.textContent.replace(/\s+/g, ' ').trim(),
                    open: li.querySelector('[data-epd-open]')?.dataset.epdOpen || '', pack: li.querySelector('[data-epd-open]')?.dataset.epdPack ?? null, install: li.querySelector('[data-gp-install]')?.dataset.gpInstall || '',
                    installText: li.querySelector('[data-gp-install]')?.textContent || '',
                    grid: li.querySelector('[data-epd-grid]') ? { thumbs: li.querySelectorAll('.epd-tn').length, names: [...li.querySelectorAll('.epd-tnc b')].map(b => b.textContent), clue: li.querySelectorAll('[data-epd-tclue]').length,
                        all: li.querySelector('[data-epd-all]')?.textContent || '', tips: [...li.querySelectorAll('.epd-tnb')].map(b => b.title) } : null })),
                matches: [...d.querySelectorAll('.ep-guide > li')].map(li => ({ name: li.querySelector('b')?.textContent || '', img: !!li.querySelector('.epd-match img'), more: li.querySelector('.epd-mmore')?.textContent || '' })), search: !!sec?.querySelector('[data-epd-search]'), addClue: d.querySelectorAll('[data-g]').length }; });
        out.guides = {};
        const fillGrids = async () => { const n = await p.evaluate(() => [...document.querySelectorAll('dialog[open]')].pop().querySelectorAll('section.epd [data-epd-grid]').length);
            for (let i = 0; i < n; i++) {
                await p.evaluate(j => [...document.querySelectorAll('dialog[open]')].pop().querySelectorAll('section.epd [data-epd-grid]')[j].scrollIntoView({ block: 'center' }), i);
                await p.waitForFunction(j => { const g = [...document.querySelectorAll('dialog[open]')].pop().querySelectorAll('section.epd [data-epd-grid]')[j]; return g && g.querySelector('[data-epd-gfoot]').textContent.trim(); }, i, { timeout: 15000 });
            } };
        for (const key of out.map.guides) {
            await p.evaluate(k => window.LCNDA_EXT.enquetePhotoAides.guide(k, window.LCNDA_EXT.enquetePhoto.current.api()), key);
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].pop()?.querySelector('section.epd [data-epd-src]'), null, { timeout: 10000 }).catch(() => {});
            await fillGrids();
            out.guides[key] = await readGuide();
            if (key === 'vehicules') await shot('guide-vehicules-1440.png');
            await closeOthers();
        }

        /* 3. 🔎 Chercher dans mes données (avant l'installation de tv-vehicles_other : il est proposé) */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'questions'; t.st.openQ = 'objets'; t.renderSide(); });
        await sleep(200);
        out.qrow = await p.evaluate(() => { const r = document.querySelector('dialog.ep-dlg [data-epd-step="objets"]'); return r ? { gal: [...r.querySelectorAll('[data-epd-gal]')].map(b => b.dataset.epdGal), search: !!r.querySelector('[data-epd-qsearch]') } : null; });
        out.qrows = {};
        for (const k of ['support', 'texte', 'lieu', 'gens', 'date']) {
            await p.evaluate(k2 => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.openQ = k2; t.renderSide(); }, k); await sleep(80);
            out.qrows[k] = await p.evaluate(k2 => [...document.querySelectorAll(`dialog.ep-dlg [data-epd-step="${k2}"] [data-epd-gal]`)].map(b => b.dataset.epdGal), k);
        }
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.openQ = 'objets'; t.renderSide(); }); await sleep(100);
        await p.click('dialog.ep-dlg [data-epd-step="objets"] [data-epd-qsearch]');
        const S = 'dialog[data-epd-search][open]';
        await p.waitForSelector(`${S} [data-epd-q]`);
        const doSearch = async txt => { await p.fill(`${S} [data-epd-q]`, txt); await p.press(`${S} [data-epd-q]`, 'Enter');
            await p.waitForFunction(s => { const st = document.querySelector(`${s} [data-epd-status]`)?.textContent || ''; return !/…/.test(st) && document.querySelector(`${s} [data-epd-res]`)?.children.length; }, S, { timeout: 20000 });
            return p.evaluate(s => ({ groups: [...document.querySelectorAll(`${s} [data-epd-grp]`)].map(g => ({ key: g.dataset.epdGrp, names: [...g.querySelectorAll('.epd-hit b')].map(b => b.textContent), thumbs: g.querySelectorAll('.epd-hit img').length,
                clue: g.querySelectorAll('[data-epd-clue]').length, links: [...g.querySelectorAll('.epd-hit a')].map(a => a.getAttribute('href')) })),
                sugg: [...document.querySelectorAll(`${s} [data-epd-sugg]`)].map(li => ({ id: li.dataset.epdSugg, install: li.querySelector('[data-gp-install]')?.dataset.gpInstall || '' })),
                status: document.querySelector(`${s} [data-epd-status]`).textContent }), S); };
        out.sValombre = await doSearch('Valombre');
        await shot('chercher-1440.png');
        out.sLoco = await doSearch('locomotive');
        out.sFord = await doSearch('Ford');
        out.sDag = await doSearch('daguerréotype');
        out.sClocher = await doSearch('clocher');
        // ＋ Indice depuis un résultat : l'uniforme de Valombre (1872)
        await doSearch('garde Valombre');
        await p.click(`${S} [data-epd-grp="uniforms"] [data-epd-clue]`);
        await p.waitForSelector('dialog.h-modal[open] [name="date_from"]', { timeout: 8000 }); await sleep(200);
        out.searchClueForm = await p.evaluate(() => { const f = [...document.querySelectorAll('dialog.h-modal[open]')].pop(); return { text: f.querySelector('[name="text"]').value, from: f.querySelector('[name="date_from"]').value, why: f.querySelector('[name="why"]')?.value || '', url: f.querySelector('[name="url"]')?.value || '' }; });
        await p.click('dialog.h-modal[open] button[type="submit"]'); await sleep(1200);
        await closeOthers();

        /* 2. Questions → 🚲 Véhicules (guide) → 🚗 automobiles : la galerie sur ce pack seulement → ＋ Indice */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'questions'; t.st.openQ = 'objets'; t.renderSide(); }); await sleep(150);
        await p.click('dialog.ep-dlg [data-ep-guide="vehicules"]');
        await p.waitForSelector('dialog[open] section.epd [data-epd-src="tv-vehicles_cars"] [data-epd-open]', { timeout: 10000 });
        out.fromQuestion = await p.evaluate(() => { const d = [...document.querySelectorAll('dialog[open]')].pop(); return { guide: !!d.querySelector('.ep-guide'), gallery: !!d.dataset.epg, srcs: [...d.querySelectorAll('[data-epd-src]')].map(x => x.dataset.epdSrc) }; });
        await p.click('dialog[open] section.epd [data-epd-src="tv-vehicles_cars"] [data-epd-open]');
        const G = 'dialog[data-epg="vehicles"][open]';
        await p.waitForSelector(`${G} [data-epg-it]`, { timeout: 15000 }); await sleep(200);
        out.carsOnly = await p.evaluate(g => ({ names: [...document.querySelectorAll(`${g} .epg-name`)].map(b => b.textContent), only: document.querySelector(`${g} [data-epg-only]`)?.textContent || '' }), G);
        await p.click(`${G} [data-epg-only]`); await sleep(150);
        out.allVehicles = await p.$$eval(`${G} .epg-name`, bs => bs.map(b => b.textContent));
        await p.fill(`${G} [data-epg-q]`, 'Torpédo'); await sleep(150);
        await p.click(`${G} [data-epg-it]`); await p.waitForSelector(`${G} [data-epg-clue]`);
        await p.click(`${G} [data-epg-clue]`);
        await p.waitForSelector('dialog.h-modal[open] [name="date_from"]', { timeout: 8000 }); await sleep(200);
        out.galClueForm = await p.evaluate(() => { const f = [...document.querySelectorAll('dialog.h-modal[open]')].pop(); return { text: f.querySelector('[name="text"]').value, from: f.querySelector('[name="date_from"]').value, to: f.querySelector('[name="date_to"]').value, why: f.querySelector('[name="why"]')?.value || '', url: f.querySelector('[name="url"]')?.value || '' }; });
        await p.click('dialog.h-modal[open] button[type="submit"]'); await sleep(1300);
        const got = await p.evaluate(id => window.LCNDA_APP.api('ep', { op: 'get', id }), q.id);
        out.clues = got.inquiry.clues.map(c => ({ text: c.text, from: c.date_from, to: c.date_to, cert: c.certainty, url: c.url || '', why: c.why || '' }));
        await closeOthers();

        /* 2 bis. les images tout de suite dans le guide : chercher, « entre … et … », agrandir, ＋ Indice depuis une vignette */
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('vehicules', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector('dialog[open] section.epd [data-epd-src]'); await fillGrids();
        const CG = 'dialog[open] section.epd [data-epd-grid="tv-vehicles_cars"]';
        const gridNames = () => p.$$eval(`${CG} .epd-tnc b`, bs => bs.map(b => b.textContent));
        out.inline = { start: await gridNames() };
        await p.fill(`${CG} [data-epd-gq]`, 'ford'); await sleep(600); out.inline.ford = await gridNames();
        out.inline.fordAll = await p.$eval(`${CG} [data-epd-all]`, b => b.textContent);
        await p.fill(`${CG} [data-epd-gq]`, ''); await p.fill(`${CG} [data-epd-gfrom]`, '1950'); await p.fill(`${CG} [data-epd-gto]`, '1960'); await sleep(600); out.inline.period = await gridNames();
        await p.fill(`${CG} [data-epd-gfrom]`, ''); await p.fill(`${CG} [data-epd-gto]`, ''); await sleep(600);
        out.inline.focusTip = await p.evaluate(s => { const b = document.querySelector(`${s} .epd-tnb`); b.focus(); return getComputedStyle(b.querySelector('.epd-tnc')).display; }, CG);
        // agrandir : la galerie, sur cette image (le guide reste dessous)
        await p.click(`${CG} .epd-tn:first-child [data-epd-big]`);
        await p.waitForSelector(`${G} [data-epg-detail]:not([hidden]) h3`, { timeout: 15000 });
        out.inline.big = await p.evaluate(g => ({ h: document.querySelector(`${g} [data-epg-detail] h3`).textContent, guideOpen: !!document.querySelector('dialog[open] section.epd') }), G);
        await p.evaluate(g => document.querySelector(g).close(), G);
        // la vignette du fait sûr « Ford T » → la galerie sur « Ford Model T »
        await p.click('dialog[open] .ep-guide .epd-match [data-epd-mbig]');
        await p.waitForSelector(`${G} [data-epg-detail]:not([hidden]) h3`, { timeout: 15000 });
        out.inline.matchBig = await p.$eval(`${G} [data-epg-detail] h3`, h => h.textContent);
        await p.evaluate(g => document.querySelector(g).close(), G);
        // ＋ Indice depuis une vignette : Ford Model T (pas avant 1908), sa source
        await p.fill(`${CG} [data-epd-gq]`, 'ford'); await sleep(600);
        await p.click(`${CG} [data-epd-tclue]`);
        await p.waitForSelector('dialog.h-modal[open] [name="date_from"]', { timeout: 8000 }); await sleep(200);
        out.inline.clueForm = await p.evaluate(() => { const f = [...document.querySelectorAll('dialog.h-modal[open]')].pop(); return { text: f.querySelector('[name="text"]').value, from: f.querySelector('[name="date_from"]').value, why: f.querySelector('[name="why"]')?.value || '', url: f.querySelector('[name="url"]')?.value || '' }; });
        await p.click('dialog.h-modal[open] button[type="submit"]'); await sleep(1300);
        out.inline.saved = (await p.evaluate(id => window.LCNDA_APP.api('ep', { op: 'get', id }), q.id)).inquiry.clues.find(c => /Ford Model T/.test(c.text)) || null;
        await closeOthers();

        /* 4. 📦 Installer depuis le guide : rien avant le clic, puis « installé » */
        out.beforeInstall = fs.existsSync(path.join(inst, 'tv-vehicles_other.json.gz'));
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('vehicules', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector('dialog[open] section.epd [data-epd-src="tv-vehicles_other"] [data-gp-install]', { timeout: 10000 });
        await p.click('dialog[open] section.epd [data-epd-src="tv-vehicles_other"] [data-gp-install]');
        await p.waitForSelector('dialog[open] section.epd [data-epd-src="tv-vehicles_other"].is-on', { timeout: 30000 });
        out.afterInstall = await p.evaluate(() => document.querySelector('dialog[open] section.epd [data-epd-src="tv-vehicles_other"]').textContent.replace(/\s+/g, ' '));
        out.installedFile = fs.existsSync(path.join(inst, 'tv-vehicles_other.json.gz'));
        await closeOthers();

        /* 6. 390 px et sombre : guide, recherche ; rien ne déborde */
        const overflow = sel => p.evaluate(s => { const d = [...document.querySelectorAll(s)].pop(); const bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, sel);
        out.wide = {};
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('vehicules', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector('dialog[open] section.epd [data-epd-src]'); await fillGrids(); out.wide.guide = await overflow('dialog[open]'); await closeOthers();
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await sleep(300);
        out.narrow = {};
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('vehicules', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector('dialog[open] section.epd [data-epd-src]'); await fillGrids(); await sleep(200);
        out.narrow.guide = await overflow('dialog[open]');
        out.narrowCols = await p.evaluate(() => getComputedStyle(document.querySelector('dialog[open] [data-epd-thumbs]')).gridTemplateColumns.split(' ').length);
        out.darkText = await p.evaluate(() => { const el = document.querySelector('dialog[open] section.epd .epd-h'), c = getComputedStyle(el).color, bg = getComputedStyle(el.closest('dialog')).backgroundColor; return { c, bg }; });
        await shot('guide-vehicules-390-sombre.png');
        await closeOthers();
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoDonnees.openSearch(window.LCNDA_EXT.enquetePhoto.current.api(), 'Valombre'));
        await p.waitForSelector(`${S} [data-epd-grp]`, { timeout: 20000 }); await sleep(300);
        out.narrow.search = await overflow(S);
        await shot('chercher-390-sombre.png');
        await closeOthers();
        await p.setViewportSize({ width: 1440, height: 900 }); await p.emulateMedia({ colorScheme: 'light' });

        /* 5. mode consultation : on regarde ; ni « 📦 Installer » ni « ＋ Indice » */
        await p.evaluate(() => { document.body.classList.add('is-kiosk'); });
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoAides.guide('uniformes', window.LCNDA_EXT.enquetePhoto.current.api()));
        await p.waitForSelector('dialog[open] section.epd [data-epd-src]'); await sleep(100);
        await fillGrids();
        out.kioskGuide = await p.evaluate(() => { const s = document.querySelector('dialog[open] section.epd'); return { install: !!s.querySelector('[data-gp-install]'), open: s.querySelectorAll('[data-epd-open]').length, text: s.textContent,
            thumbs: s.querySelectorAll('.epd-tn').length, tclue: s.querySelectorAll('[data-epd-tclue]').length }; });
        await closeOthers();
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoDonnees.openSearch(window.LCNDA_EXT.enquetePhoto.current.api(), 'Valombre'));
        await p.waitForSelector(`${S} [data-epd-grp]`, { timeout: 20000 }); await sleep(200);
        out.kioskSearch = await p.evaluate(s => ({ hits: document.querySelectorAll(`${s} .epd-hit`).length, clue: document.querySelectorAll(`${s} [data-epd-clue]`).length, see: document.querySelectorAll(`${s} [data-epd-see]`).length }), S);
        await p.fill(`${S} [data-epd-q]`, 'clocher'); await p.press(`${S} [data-epd-q]`, 'Enter'); await sleep(1500);
        out.kioskSugg = await p.evaluate(s => ({ sugg: document.querySelectorAll(`${s} [data-epd-sugg]`).length, install: document.querySelectorAll(`${s} [data-gp-install]`).length }), S);
        await closeOthers();
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoGalleries.open('vehicles', { api: window.LCNDA_EXT.enquetePhoto.current.api() }));
        await p.waitForSelector(`${G} [data-epg-it]`); await p.click(`${G} [data-epg-it]`); await sleep(150);
        out.kioskGallery = await p.evaluate(g => ({ clue: !!document.querySelector(`${g} [data-epg-clue]`), cmp: !!document.querySelector(`${g} [data-epg-cmp]`) }), G);
        await closeOthers();
        out.kioskQrow = await p.evaluate(() => [...document.querySelectorAll('dialog.ep-dlg [data-epd-step] button')].map(b => b.disabled));
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    t('le module : syntaxe ; chargé par index.php après les listes des galeries', () => {
        const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
        const a = idx.indexOf('assets/js/app-listes-galeries.js'), b = idx.indexOf('assets/js/heritage-enquete-photo-donnees.js?v=');
        assert.ok(a > 0 && b > a, 'heritage-enquete-photo-donnees.js après app-listes-galeries.js');
        const r = spawnSync(process.execPath, ['--check', path.join(appRoot, 'assets/js/heritage-enquete-photo-donnees.js')], { encoding: 'utf8' }); assert.equal(r.status, 0, r.stderr);
    });
    if (!chromium) { results.push(['⚠', 'navigateur absent : partie navigateur sautée']); }
    else {
        const out = {}; let err = null;
        try { await browserPart(out); } catch (e) { err = e; }
        t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            const n = s => String(s).replace(/\s/g, '');
            t('chaque guide est relié à des galeries ; chaque famille de galerie a au moins un guide (et la galerie montre « 📚 Le guide »)', () => {
                for (const g of out.map.guides) assert.ok(out.map.fams[g]?.length, `guide sans galerie : ${g}`);
                for (const k of out.map.keys) { assert.ok(Object.values(out.map.fams).some(l => l.includes(k)), `famille sans guide : ${k}`); assert.ok(out.map.famGuide[k], `galerie sans « Le guide » : ${k}`); }
                for (const g of ['coiffes', 'eglises', 'batiments', 'outils', 'maison', 'timbres', 'armoiries']) assert.ok(out.map.guides.includes(g), `nouveau guide : ${g}`);
            });
            t('chaque guide : ses faits sûrs, puis « 🖼 Mes images téléchargées » avec l’état de chaque pack', () => {
                for (const [k, g] of Object.entries(out.guides)) {
                    assert.ok(g.facts > 0, `${k} : faits sûrs`); assert.ok(g.factsBefore, `${k} : la partie vient après les faits sûrs`);
                    assert.match(g.h, /Mes images téléchargées/, k); assert.ok(g.rows.length > 0, `${k} : au moins une ligne`); assert.ok(g.search, `${k} : 🔎`);
                    assert.ok(g.addClue > 0, `${k} : ＋ Indice des faits sûrs toujours là`);
                    for (const r of g.rows) {
                        if (r.on) assert.ok(r.open, `${k} ${r.id} : installé → ouvrir`);
                        else assert.ok(r.install === r.id && /📦 Installer/.test(r.installText), `${k} ${r.id} : pas installé → 📦 Installer (${r.text})`);
                    }
                }
                const u = out.guides.uniformes;
                assert.ok(u.rows.some(r => r.id === 'tv-uniforms' && r.on && /2images/.test(n(r.text))), JSON.stringify(u.rows));
                assert.ok(u.rows.some(r => r.id === 'tv-decorations' && !r.on), 'uniformes → décorations (pas installé)');
                const d = out.guides.drapeaux; assert.ok(d.rows.some(r => r.id === 'shipped-flags' && r.on && r.open === 'flags'), 'drapeaux : ceux des pays, livrés');
                assert.ok(d.rows.some(r => r.id === 'tv-flags' && !r.on), 'drapeaux : tv-flags à installer');
            });
            t('🚲 Véhicules : les 3 packs — route et automobiles installés (2 images chacun), trains-avions-bateaux à installer (« 7 977 images, ≈ 44 Mo »)', () => {
                const v = out.guides.vehicules; assert.equal(v.facts, 7);
                assert.ok(v.listHidden && out.guides.uniformes.listHidden, 'une galerie installée : la courte liste d’exemples du haut disparaît (ses images la remplacent)');
                assert.deepEqual(v.rows.map(r => r.id), ['tv-vehicles', 'tv-vehicles_cars', 'tv-vehicles_other']);
                const [a, b, c] = v.rows;
                assert.ok(a.on && a.open === 'vehicles' && a.pack === 'tv-vehicles' && /2images/.test(n(a.text)), JSON.stringify(a));
                assert.ok(b.on && b.pack === 'tv-vehicles_cars' && /3images/.test(n(b.text)) && /automobiles/i.test(b.text), JSON.stringify(b));
                assert.ok(!c.on && c.install === 'tv-vehicles_other' && /7977images/.test(n(c.installText)) && /44Mo/.test(n(c.installText)), JSON.stringify(c));
            });
            t('les images tout de suite : une grille par pack installé (≤ 30 vignettes, nom et « pas avant » au survol, ＋ Indice), « Voir les N images »', () => {
                for (const [k, g] of Object.entries(out.guides)) for (const r of g.rows) if (r.on) { assert.ok(r.grid, `${k} ${r.id} : grille`); assert.ok(r.grid.thumbs <= 30, `${k} ${r.id} : ${r.grid.thumbs}`); }
                const v = out.guides.vehicules.rows, cars = v.find(r => r.id === 'tv-vehicles_cars').grid, road = v.find(r => r.id === 'tv-vehicles').grid;
                assert.equal(cars.thumbs, 3); assert.equal(road.thumbs, 2); assert.equal(cars.clue, 3); assert.match(n(cars.all), /Voirles3images/);
                assert.deepEqual(cars.names, ['Ford Model T', 'Valombre Torpédo 12 CV', 'Brumecourt Cabriolet'], 'les plus utiles d’abord : par date dans l’époque du guide');
                assert.ok(cars.tips.includes('Ford Model T · pas avant 1908'), JSON.stringify(cars.tips));
                assert.equal(out.inline.focusTip, 'flex', 'le nom et la date paraissent au focus');
                const u = out.guides.uniformes.rows.find(r => r.id === 'tv-uniforms').grid; assert.equal(u.thumbs, 2);
                assert.ok(out.guides.drapeaux.rows.find(r => r.id === 'shipped-flags').grid.thumbs > 0, 'drapeaux livrés : des vignettes');
                assert.equal(out.guides.vehicules.rows.find(r => r.id === 'tv-vehicles_other').grid, null, 'pas installé : pas de grille');
            });
            t('un fait sûr reçoit sa vignette (« Ford T » ↔ « Ford Model T ») ; pas de vignette inventée', () => {
                const m = out.guides.vehicules.matches; assert.ok(m.find(x => x.name === 'Ford T')?.img, JSON.stringify(m));
                assert.ok(!m.find(x => x.name === 'Citroën DS')?.img && !m.find(x => x.name === 'Renault 4')?.img, 'rien pour les modèles absents des packs');
                assert.equal(out.inline.matchBig, 'Ford Model T');
            });
            t('dans la grille : chercher et « entre … et … » trient ce pack ; agrandir ouvre la galerie sur l’image ; ＋ Indice ajoute sa date et sa source', () => {
                assert.deepEqual(out.inline.start.length, 3); assert.deepEqual(out.inline.ford, ['Ford Model T']); assert.match(n(out.inline.fordAll), /Voirles1images/);
                assert.deepEqual(out.inline.period, ['Brumecourt Cabriolet']);
                assert.ok(out.inline.big.h && out.inline.big.guideOpen, JSON.stringify(out.inline.big));
                const f = out.inline.clueForm; assert.match(f.text, /Ford Model T/); assert.equal(f.from, '1908'); assert.match(f.why, /Public domain/); assert.equal(f.url, 'https://www.wikidata.org/wiki/Q910103');
                assert.ok(out.inline.saved && Number(out.inline.saved.date_from) === 1908 && out.inline.saved.certainty === 'supposed', JSON.stringify(out.inline.saved));
            });
            t('Questions → guide Véhicules (pas directement la galerie) → 🚗 automobiles : la galerie sur ce pack seulement ; ✕ montre tout', () => {
                assert.ok(out.fromQuestion.guide && !out.fromQuestion.gallery, JSON.stringify(out.fromQuestion));
                assert.deepEqual(out.carsOnly.names.sort(), ['Brumecourt Cabriolet', 'Ford Model T', 'Valombre Torpédo 12 CV']); assert.match(out.carsOnly.only, /automobiles/i);
                assert.deepEqual(out.allVehicles.sort(), ['Brumecourt Cabriolet', 'Ford Model T', 'Moto Valombre Sport', 'Tracteur Brumecourt T1', 'Valombre Torpédo 12 CV']);
            });
            t('galerie → ＋ Indice : « Supposé », pas avant 1925, licence de l’image, Wikidata ↗ ; enregistré dans l’enquête', () => {
                const f = out.galClueForm; assert.match(f.text, /Valombre Torpédo 12 CV/); assert.equal(f.from, '1925'); assert.equal(f.to, '');
                assert.match(f.why, /Public domain/); assert.equal(f.url, 'https://www.wikidata.org/wiki/Q910101');
                const c = out.clues.find(x => /Torpédo/.test(x.text)); assert.ok(c, JSON.stringify(out.clues)); assert.equal(Number(c.from), 1925); assert.equal(c.cert, 'supposed'); assert.equal(c.url, 'https://www.wikidata.org/wiki/Q910101');
            });
            t('🔎 Chercher dans mes données : plusieurs familles (route, automobiles, uniformes), vignettes, source ↗, ＋ Indice', () => {
                const g = out.sValombre.groups, veh = g.find(x => x.key === 'vehicles'), uni = g.find(x => x.key === 'uniforms');
                assert.ok(veh && uni, JSON.stringify(g));
                assert.deepEqual(veh.names.sort(), ['Moto Valombre Sport', 'Valombre Torpédo 12 CV']); assert.deepEqual(uni.names, ['Uniforme de la garde de Valombre']);
                assert.ok(veh.thumbs === 2 && veh.clue === 2 && veh.links.every(h => /^https:\/\//.test(h)), JSON.stringify(veh));
                assert.match(out.sValombre.status, /3/);
            });
            t('🔎 les packs pas installés qui iraient : « locomotive » → tv-vehicles_other, « clocher » → tv-churches (📦 Installer)', () => {
                assert.ok(out.sLoco.sugg.some(s => s.id === 'tv-vehicles_other' && s.install === 'tv-vehicles_other'), JSON.stringify(out.sLoco));
                assert.ok(out.sClocher.sugg.some(s => s.id === 'tv-churches' && s.install === 'tv-churches'), JSON.stringify(out.sClocher.sugg));
                assert.ok(!out.sValombre.sugg.some(s => s.id === 'tv-churches'), 'pas de proposition hors sujet');
            });
            t('🔎 aussi les guides (Ford T) et les listes de 📊 Données (📚 Repères : daguerréotype)', () => {
                assert.ok(out.sFord.groups.find(x => x.key === 'guides')?.names.includes('Ford T'), JSON.stringify(out.sFord.groups));
                assert.ok(out.sDag.groups.some(x => x.key === 'list:epg_reperes' && x.names.length), JSON.stringify(out.sDag.groups.map(x => x.key)));
                assert.ok(out.sDag.groups.some(x => x.key === 'guides'), 'le guide des tirages');
            });
            t('🔎 → ＋ Indice : l’uniforme de Valombre, pas avant 1872, sa source', () => {
                const f = out.searchClueForm; assert.match(f.text, /Uniforme de la garde de Valombre/); assert.equal(f.from, '1872'); assert.match(f.why, /CC BY 4\.0/); assert.equal(f.url, 'https://www.wikidata.org/wiki/Q910201');
            });
            t('chaque question a sa rangée « 🖼 Mes images » (les galeries qui vont avec) et 🔎', () => {
                assert.deepEqual(out.qrow, { gal: ['vehicles', 'tools', 'household', 'flags'], search: true });
                assert.deepEqual(out.qrows.support, ['processes']); assert.deepEqual(out.qrows.texte, ['signs']); assert.deepEqual(out.qrows.lieu, ['churches', 'buildings', 'arms']);
                assert.deepEqual(out.qrows.gens, ['uniforms', 'decorations', 'coiffes']); assert.deepEqual(out.qrows.date, ['stamps']);
            });
            t('📦 Installer depuis le guide : rien avant le clic ; après, « installé » avec son nombre d’images', () => {
                assert.equal(out.beforeInstall, false); assert.equal(out.installedFile, true); assert.match(n(out.afterInstall), /2images/);
            });
            t('mode consultation : guide, recherche et galerie se regardent ; ni 📦 Installer ni ＋ Indice', () => {
                assert.equal(out.kioskGuide.install, false); assert.ok(out.kioskGuide.open >= 1); assert.ok(out.kioskGuide.thumbs >= 2 && out.kioskGuide.tclue === 0, JSON.stringify(out.kioskGuide)); assert.match(out.kioskGuide.text, /Mode consultation/);
                assert.ok(out.kioskSearch.hits >= 3 && out.kioskSearch.see >= 3, JSON.stringify(out.kioskSearch)); assert.equal(out.kioskSearch.clue, 0);
                assert.ok(out.kioskSugg.sugg >= 1 && out.kioskSugg.install === 0, JSON.stringify(out.kioskSugg));
                assert.deepEqual(out.kioskGallery, { clue: false, cmp: true });
                assert.ok(out.kioskQrow.length && out.kioskQrow.every(d => !d), 'les boutons qui lisent restent actifs');
            });
            t('1440 px, 390 px, sombre : rien ne déborde ; le titre se lit ; aucune erreur JS', () => {
                for (const [k, o] of Object.entries({ ...out.wide, ...Object.fromEntries(Object.entries(out.narrow).map(([a, b]) => ['390 ' + a, b])) })) assert.ok(o.page && o.dlg && !o.bad.length, `${k} : ${JSON.stringify(o)}`);
                assert.notEqual(out.darkText.c, out.darkText.bg); assert.ok(out.narrowCols >= 2, 'la grille passe à la ligne à 390 px');
                assert.deepEqual(out.errs, []);
            });
        }
    }
    for (const r of results) console.log(r.join(' '));
    const bad = results.filter(r => r[0] === '✗');
    console.log(bad.length ? `\n${bad.length} échec(s)` : `\n✓ ${results.length} vérifications`);
    process.exit(bad.length ? 1 : 0);
})();
