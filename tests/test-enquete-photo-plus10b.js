'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo, vague 10 b (assets/js/heritage-enquete-photo-plus10b.js, calculs app-enquete-photo-core10b.js,
 * serveur lib/enquete_photo_plus10b.php) :  node tests/test-enquete-photo-plus10b.js     (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur : 🔢 numéro lu → date (interpolation, bornes seulement au-delà, numéros qui reculent) ; 🪞 homographie, zone
 *     redressée et retournée (une copie) ; 📊 courbe pondérée (bosses, « Prouvé » qui exclut) ; 🗃 priorité de numérisation ; le module
 *     (5 aides, groupes existants, 🪞 « reflets » repris, lecture seule) ; rien ne part sur Internet ; index.php ; textes traduits ; TSV.
 *  2. Navigateur : chaque aide dans son groupe ; 🔢 entre deux photos datées du même studio → indice « Supposé » ; 🪞 copie redressée et
 *     retournée ajoutée puis ↶ ; 📊 courbe peinte, bosse expliquée, ⤓ PNG, indice ; 📦 un indice sur trois enquêtes puis ↶ tout le lot ;
 *     🗃 fiche gardée (↶), indice, « à numériser en premier » trié ; consultation (serveur) : pas d'enquête confidentielle, écriture
 *     refusée ; consultation (page) : tout se lit, rien ne s'écrit, rien vers Internet ; 390 px clair et sombre ; aucune erreur JS.
 *     Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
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
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const C = require('../assets/js/app-enquete-photo-core.js');
const K = require('../assets/js/app-enquete-photo-core10b.js');
const MOD = 'assets/js/heritage-enquete-photo-plus10b.js';
const GROUP = { numeros10b: '📷 Lire la photo elle-même', etat10b: '📷 Lire la photo elle-même', courbe10b: '🧠 Mieux raisonner', boite10b: '📒 Albums, lieux et familles', reflets: '📷 Lire la photo elle-même' };
const KEYS = Object.keys(GROUP);
const STUDIO = 'Phot. J. LACOMBE';

function loadModule() {
    const w = { LCNDA_EXT: {}, LCNDA_EP_CORE: C, LCNDA_EP_CORE10B: K, addEventListener() {} };
    const doc = { body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } }, addEventListener() {} };
    const st = global.setTimeout; global.setTimeout = () => 0;
    try { new Function('window', 'document', src(MOD))(w, doc); } finally { global.setTimeout = st; }
    return w.LCNDA_EXT.enquetePhotoPlus10b;
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ep10b-'));
    const dir = path.join(tmp, 'data'), mediaDir = path.join(dir, 'media'); fs.mkdirSync(mediaDir, { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(1,'Jeanne','LACOMBE','female','deceased',1,0)");
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)"); $m = [];
// la vitrine : à gauche foncé, à droite clair
$im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 200, 200, 200)); imagefilledrectangle($im, 0, 0, 99, 199, imagecolorallocate($im, 40, 30, 20));
imagepng($im, MEDIA_DIR . '/vitrine.png'); $ins->execute(['La vitrine de la rue VALOMBRE', 'vitrine.png', 'vitrine.png']); $m['vitrine'] = (int) $pdo->lastInsertId();
foreach (['a', 'b', 'c', 'd'] as $k) { $im = imagecreatetruecolor(120, 80); imagefill($im, 0, 0, imagecolorallocate($im, 120, 100, 80)); imagepng($im, MEDIA_DIR . "/$k.png"); $ins->execute(["Carton $k", "$k.png", "$k.png"]); $m[$k] = (int) $pdo->lastInsertId(); }
echo json_encode(['m' => $m]);`));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
        const p = await ctx.newPage(); const errs = [], reqs = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('request', r => reqs.push({ url: r.url(), method: r.method(), body: r.method() === 'POST' ? (r.postData() || '').slice(0, 300) : '' }));
        p.on('console', m => { if (m.type() === 'error' && process.env.DEBUG) console.log('console:', m.text()); });
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoPlus?._plus10b && window.LCNDA_EXT?.enquetePhotoPlus?._classement && window.LCNDA_EP_CORE10B && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const api = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const Q = 'dialog.ep10b-dlg[open]';
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));
        const clearToasts = () => p.evaluate(() => document.querySelectorAll('.toast, [class*="toast"]').forEach(t => { if (t.querySelector('button')) t.remove(); }));
        const undoClick = async () => { await sleep(150); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(900); return ok; };
        const clues = async id => (await api('get', { id })).inquiry.clues;
        const pick = c => c && { text: c.text, cert: c.certainty, kind: c.kind, from: c.date_from, to: c.date_to, url: c.url, data: c.data, images: Object.keys(c.images || {}).length };

        // trois autres enquêtes du même studio, déjà datées (conclusion, ou fenêtre des indices)
        const mk = async (m, title) => (await post('create', { media_ids: [m], title })).id;
        const IA = await mk(seed.m.a, 'Carton LACOMBE 1900'), IB = await mk(seed.m.b, 'Carton LACOMBE 1910'), IC = await mk(seed.m.c, 'Carton MAZAUD confidentiel'), ID2 = await mk(seed.m.d, 'Carton DURAND');
        await post('clue_save', { inquiry_id: IA, kind: 'dos', text: 'N° 1000', data: { photographer: STUDIO, negnum: 1000 } }); await post('conclusion', { id: IA, conclusion: { date: { text: '1900', from: 1900, to: 1900, certainty: 'probable' } } });
        await post('clue_save', { inquiry_id: IB, kind: 'dos', text: 'N° 3000', data: { photographer: STUDIO, negnum: 3000 } }); await post('conclusion', { id: IB, conclusion: { date: { text: '1910', from: 1910, to: 1910, certainty: 'probable' } } });
        await post('clue_save', { inquiry_id: IC, kind: 'dos', text: 'N° 5000', data: { photographer: STUDIO, negnum: 5000 } });
        await post('clue_save', { inquiry_id: IC, kind: 'date', text: 'Robe', certainty: 'probable', date_from: 1920, date_to: 1922 }); await post('update', { id: IC, is_private: 1 });
        await post('update', { id: IA, settings: { conservation: { damages: { pliure: 1 }, score: 1, level: 'later' } } });

        const q = await post('create', { media_ids: [seed.m.vitrine], title: 'La vitrine à VALOMBRE' }); const ID = q.id;
        await post('clue_save', { inquiry_id: ID, kind: 'dos', text: 'Tampon du studio', certainty: 'probable', data: { photographer: STUDIO } });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), ID); await p.waitForSelector('dialog.ep-dlg .ep-chip, dialog.ep-dlg [data-ep-pane]', { timeout: 15000 }); await sleep(500);
        const curApi = 'window.LCNDA_EXT.enquetePhoto.current.api()';
        const openAide = async k => { await closeAll(); await p.evaluate(([key, a]) => window.LCNDA_EXT.enquetePhotoAides.open(key, eval(a)), [k, curApi]); await p.waitForSelector(Q, { timeout: 8000 }); await sleep(300); };
        const reload = () => p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.reload());
        const lastClue = async (pred, id = ID) => (await clues(id)).filter(pred).pop() || null;

        /* la grille : chaque aide dans son groupe, aucun groupe ni aucune aide en double */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'aides'; t.renderSide(); });
        out.grid = await p.evaluate(() => { const r = {}, heads = [...document.querySelectorAll('dialog.ep-dlg .ep-ah')].map(h => h.textContent);
            document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]').forEach(b => { r[b.dataset.epAidek] = b.closest('.ep-agrid').previousElementSibling.textContent; });
            return { r, dupHeads: heads.filter((h, i) => heads.indexOf(h) !== i), dup: [...document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]')].map(b => b.dataset.epAidek).filter((k, i, a) => a.indexOf(k) !== i) }; });
        await p.click('dialog.ep-dlg [data-ep-aidek="courbe10b"]'); await p.waitForSelector(Q); out.fromGrid = await p.textContent(`${Q} .modal-title, ${Q} h2, ${Q}`).catch(() => '');
        await closeAll();

        /* 9. 📊 la courbe : Prouvé 1900-1920, Probable 1905-1910, Supposé 1930-1940 → bosse 1905–1910 */
        await post('clue_save', { inquiry_id: ID, kind: 'date', text: 'Uniforme', certainty: 'proven', date_from: 1900, date_to: 1920 });
        await post('clue_save', { inquiry_id: ID, kind: 'date', text: 'Chapeau', certainty: 'probable', date_from: 1905, date_to: 1910 });
        await post('clue_save', { inquiry_id: ID, kind: 'date', text: 'Voiture', certainty: 'supposed', date_from: 1930, date_to: 1940 });
        await reload(); await openAide('courbe10b');
        out.curve = { bump: await p.textContent(`${Q} [data-p10bumps] li`), blue: await p.evaluate(s => { const c = document.querySelector(`${s} [data-p10cv]`), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 2] > 200 && d[i] < 60) n++; return n; }, Q) };
        const box0 = await p.locator(`${Q} [data-p10cv]`).boundingBox(); await p.mouse.move(box0.x + box0.width / 2, box0.y + box0.height / 2); await sleep(100); out.curve.tip = await p.textContent(`${Q} [data-p10tip]`);
        const dl = p.waitForEvent('download', { timeout: 6000 }).catch(() => null); await p.click(`${Q} [data-p10cpng]`); out.curve.png = (await dl)?.suggestedFilename() || '';
        await p.click(`${Q} [data-p10ckeep="0"]`); await sleep(700); out.curve.c = pick(await lastClue(c => c.data?.curve));
        await clearToasts();

        /* 7. 🔢 numéros : n° 2000 entre 1000 (1900) et 3000 (1910) ; 5000 est confidentiel mais pas en consultation */
        await openAide('numeros10b'); out.num = { studio: await p.inputValue(`${Q} [name=studio]`) };
        await p.fill(`${Q} [name=negnum]`, 'N° 2.000'); await sleep(150); out.num.text = await p.textContent(`${Q} [data-p10nout]`); out.num.pts = await p.locator(`${Q} [data-p10npts] li`).count();
        await p.click(`${Q} [data-p10nkeep]`); await sleep(700); out.num.c = pick(await lastClue(c => c.data?.negnum_est));
        out.num.undo = await undoClick(); out.num.after = (await clues(ID)).filter(c => c.data?.negnum_est).length;
        await openAide('numeros10b'); await p.fill(`${Q} [name=negnum]`, '6000'); await sleep(150); out.num.after6000 = await p.textContent(`${Q} [data-p10nout]`);
        await p.click(`${Q} [data-p10nonly]`); await sleep(700); out.num.only = pick(await lastClue(c => c.data?.negnum === 6000));
        out.numApi = await api('p10b_numbers', { id: ID });
        await clearToasts();

        /* 8. 🪞 reflets : la moitié gauche (foncé | clair) redressée et retournée → foncé à droite ; nouvelle image puis ↶ */
        await openAide('reflets'); await p.waitForFunction(s => document.querySelector(`${s} [data-p10rout]`)?.dataset.done === '1', Q, { timeout: 8000 });
        await p.evaluate(() => window.LCNDA_EXT.enquetePhotoPlus10b._quad([[0, 0], [0.5, 0], [0.5, 1], [0, 1]])); await sleep(100);
        out.refl = await p.evaluate(s => { const c = document.querySelector(`${s} [data-p10rout]`), g = c.getContext('2d'), y = Math.floor(c.height / 2); return { w: c.width, left: g.getImageData(3, y, 1, 1).data[0], right: g.getImageData(c.width - 4, y, 1, 1).data[0] }; }, Q);
        const n0 = (await api('get', { id: ID })).inquiry.images.length;
        await p.click(`${Q} [data-p10radd]`); await sleep(1600); out.refl.added = (await api('get', { id: ID })).inquiry.images.length - n0;
        out.refl.undo = await undoClick(); out.refl.afterUndo = (await api('get', { id: ID })).inquiry.images.length - n0; await reload(); await clearToasts();
        await openAide('reflets'); await p.waitForFunction(s => document.querySelector(`${s} [data-p10rout]`)?.dataset.done === '1', Q, { timeout: 8000 });
        await p.fill(`${Q} [name=rnote]`, 'une église'); await p.click(`${Q} [data-p10rkeep]`); await sleep(700); out.refl.c = pick(await lastClue(c => c.data?.reflet));
        await clearToasts();

        /* 10. 📦 une boîte : le même dos sur cette enquête + deux autres, puis ↶ tout le lot */
        await openAide('boite10b'); out.box = { others: await p.locator(`${Q} [data-p10binq]`).count() };
        await p.click(`${Q} [data-p10bk="dos"]`); await p.check(`${Q} [data-p10binq="${IA}"]`); await p.check(`${Q} [data-p10binq="${ID2}"]`); await sleep(100);
        out.box.count = await p.textContent(`${Q} [data-p10bout]`);
        await p.click(`${Q} [data-p10bgo]`); await sleep(1200);
        const boxed = async () => (await Promise.all([ID, IA, ID2].map(i => clues(i)))).map(l => l.filter(c => c.data?.box)).map(l => l.map(pick));
        out.box.made = await boxed(); out.box.undo = await undoClick(); out.box.after = (await boxed()).map(l => l.length);
        await clearToasts();

        /* 11. 🗃 l'état de l'original : moisissures marquées + seul exemplaire → urgent ; fiche gardée, ↶ ; indice ; liste triée */
        await openAide('etat10b'); await p.click(`${Q} [data-p10d="moisissure:2"]`); await p.check(`${Q} [name=uniq]`); await p.fill(`${Q} [name=where]`, 'grenier de la maison DURAND'); await sleep(100);
        out.st = { level: await p.getAttribute(`${Q} [data-p10level]`, 'data-p10level'), tips: await p.textContent(`${Q} [data-p10pout]`) };
        await p.click(`${Q} [data-p10csave]`); await sleep(800); out.st.saved = (await api('get', { id: ID })).inquiry.settings.conservation || null;
        out.st.undo = await undoClick(); out.st.afterUndo = (await api('get', { id: ID })).inquiry.settings.conservation ?? null; await reload();
        await openAide('etat10b'); await p.click(`${Q} [data-p10d="moisissure:2"]`); await p.check(`${Q} [name=uniq]`); await p.click(`${Q} [data-p10csave]`); await sleep(700); await clearToasts();
        await p.click(`${Q} [data-p10ckeep2]`); await sleep(700); out.st.c = pick(await lastClue(c => c.data?.conservation));
        await p.click(`${Q} [data-p10clist]`); await p.waitForSelector(`${Q} [data-p10todo]`, { timeout: 8000 }); out.st.todo = await p.evaluate(s => [...document.querySelectorAll(`${s} [data-p10todo] li b`)].map(b => b.textContent), Q);
        await closeAll(); await clearToasts();
        await shot('ep10b-1280.png');

        /* le serveur en consultation : pas d'enquête confidentielle, aucune écriture */
        fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-01-01' }));
        out.kiosk = { nums: await api('p10b_numbers', { id: ID }), cons: await api('p10b_conservation') };
        out.kiosk.write = await post('p10b_batch', { clue: { text: 'x' }, targets: [IA] }).then(() => 'ok', e => String(e.message || e));
        fs.unlinkSync(path.join(dir, 'consultation.json'));
        await post('update', { id: IC, is_private: 0 }); out.privOff = await api('p10b_numbers', { id: ID }); await post('update', { id: IC, is_private: 1 });

        /* 390 px, clair et sombre : rien ne déborde */
        await p.setViewportSize({ width: 390, height: 844 }); out.narrow = {};
        for (const theme of ['light', 'dark']) {
            await p.emulateMedia({ colorScheme: theme }); await sleep(120);
            await p.evaluate(th => { const r = document.documentElement; if (th === 'dark') { window.__ep10Style = r.getAttribute('style') || ''; r.removeAttribute('style'); } r.dataset.theme = th; }, theme);
            out.narrow[theme] = {};
            for (const k of KEYS) {
                await openAide(k); await sleep(k === 'reflets' ? 800 : 200);
                out.narrow[theme][k] = await p.evaluate(s => { const d = document.querySelector(s), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5);
                    return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad, bg: window.getComputedStyle(d).backgroundColor }; }, Q);
                await shot(`ep10b-390-${theme}-${k}.png`);
            }
            await closeAll();
        }
        await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const r = document.documentElement; r.dataset.theme = 'light'; if (window.__ep10Style) r.setAttribute('style', window.__ep10Style); });
        await p.setViewportSize({ width: 1280, height: 900 });

        /* consultation (page) : on lit tout ; aucun bouton qui écrit ; aucune requête d'écriture ; rien vers Internet */
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        const k0 = reqs.length; out.ro = {};
        const W = ['data-p10nkeep', 'data-p10nonly', 'data-p10radd', 'data-p10rkeep', 'data-p10ckeep', 'data-p10bgo', 'data-p10csave', 'data-p10ckeep2', 'name=p10c'].map(a => `[${a}]`);
        for (const k of KEYS) {
            await openAide(k); await sleep(k === 'reflets' ? 800 : 250);
            out.ro[k] = await p.evaluate(([s, w]) => ({ write: document.querySelectorAll(w.map(x => `${s} ${x}`).join(',')).length, submit: document.querySelector(`${s} .modal-actions [type=submit]`)?.textContent.trim(),
                enabled: [...document.querySelectorAll(`${s} [data-p10binq], ${s} [data-p10bimg], ${s} [data-p10d]`)].filter(b => !b.disabled).length }), [Q, W]);
            if (k === 'courbe10b') out.ro.curveReads = await p.locator(`${Q} [data-p10bumps] li`).count();
            if (k === 'numeros10b') { await p.fill(`${Q} [name=negnum]`, '2000'); await sleep(100); out.ro.numReads = /1905/.test(await p.textContent(`${Q} [data-p10nout]`)); }
            if (k === 'etat10b') { await p.click(`${Q} [data-p10clist]`); await p.waitForSelector(`${Q} [data-p10todo]`, { timeout: 8000 }); out.ro.todo = await p.locator(`${Q} [data-p10todo] li`).count(); }
        }
        await closeAll();
        out.ro.posts = reqs.slice(k0).filter(r => r.method === 'POST').map(r => r.url + ' ' + r.body);
        out.ro.ext = reqs.slice(k0).filter(r => !r.url.startsWith(base) && !r.url.startsWith('blob:') && !r.url.startsWith('data:') && !/^https:\/\/tile\.openstreetmap\.org\//.test(r.url)).map(r => r.url);
        out.allExt = reqs.filter(r => !r.url.startsWith(base) && !r.url.startsWith('blob:') && !r.url.startsWith('data:') && !/^https:\/\/tile\.openstreetmap\.org\//.test(r.url)).map(r => r.url);
        await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        out.ids = { ID, IA, IB, IC, ID2 };
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const M = loadModule();

    await t('🔢 numéro lu : « N° 12.345 », « Cliché 4521-B », « 2 345 » ; rien → null', () => {
        assert.equal(K.parseNegNum('N° 12.345'), 12345); assert.equal(K.parseNegNum('Cliché 4521-B'), 4521); assert.equal(K.parseNegNum('2 345'), 2345); assert.equal(K.parseNegNum('sans numéro'), null);
    });
    await t('🔢 date par le numéro : entre deux voisins (interpolation) ; au-delà seulement une borne ; même numéro ; numéros qui reculent signalés ; rythme', () => {
        const P = [{ num: 1000, from: 1900, to: 1900, title: 'A' }, { num: 3000, from: 1910, to: 1910, title: 'B' }];
        const r = K.numberDate(P, 2000); assert.equal(r.mode, 'between'); assert.equal(r.est, 1905); assert.deepEqual([r.from, r.to], [1900, 1910]); assert.equal(r.rate, 200);
        const a = K.numberDate(P, 6000); assert.equal(a.mode, 'after'); assert.deepEqual([a.from, a.to, a.est], [1910, null, null]);
        const b = K.numberDate(P, 10); assert.equal(b.mode, 'before'); assert.deepEqual([b.from, b.to], [null, 1900]);
        assert.equal(K.numberDate(P, 3000).mode, 'exact'); assert.equal(K.numberDate([], 5).mode, 'none'); assert.equal(K.numberDate(P, null).mode, 'none');
        assert.equal(K.numberDate([...P, { num: 4000, from: 1890, to: 1892 }], 2000).issues.length, 1);
        assert.equal(K.numberDate([{ num: 1, from: 1900, to: 1904 }], 2).from, 1900, 'fenêtre : début du voisin');
    });
    await t('🪞 homographie : les 4 coins tombent juste ; zone redressée, retournée, contraste ; l’originale intacte', () => {
        const q = [[10, 5], [90, 15], [80, 70], [5, 60]], H = K.homography([[0, 0], [99, 0], [99, 49], [0, 49]], q);
        const ap = (x, y) => { const w = H[6] * x + H[7] * y + H[8]; return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]; };
        [[0, 0, 0], [99, 0, 1], [99, 49, 2], [0, 49, 3]].forEach(([x, y, i]) => { const [u, v] = ap(x, y); assert.ok(Math.abs(u - q[i][0]) < 1e-6 && Math.abs(v - q[i][1]) < 1e-6); });
        // 4×2 : colonne 0-1 foncée (20), 2-3 claire (220)
        const w = 4, h = 2, px = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = x < 2 ? 20 : 220; px.set([v, v, v, 255], i); }
        const copy = [...px], full = [[0, 0], [3, 0], [3, 1], [0, 1]];
        const o = K.warpQuad(px, w, h, full, 4, 2); assert.equal(o[0], 20); assert.equal(o[3 * 4], 220);
        const f = K.warpQuad(px, w, h, full, 4, 2, { flip: true }); assert.equal(f[0], 220); assert.equal(f[3 * 4], 20);
        const c = K.warpQuad(px, w, h, full, 4, 2, { contrast: 1.5 }); assert.ok(c[0] < 20 && c[3 * 4] > 220); assert.equal(c[3], 255);
        assert.deepEqual([...px], copy); assert.deepEqual(K.quadSize([[0, 0], [100, 0], [100, 50], [0, 50]]), { w: 100, h: 50 });
    });
    await t('📊 courbe : votes pesés (3/2/1), « Prouvé » qui exclut met à 0, bosse expliquée ; les indices « courbe » et réfutés ignorés', () => {
        const L = [{ id: 1, num: 1, text: 'Uniforme', certainty: 'proven', date_from: 1900, date_to: 1920 }, { id: 2, num: 2, text: 'Chapeau', certainty: 'probable', date_from: 1905, date_to: 1910 },
            { id: 3, num: 3, text: 'Voiture', certainty: 'supposed', date_from: 1930, date_to: 1940 }, { id: 4, certainty: 'refuted', date_from: 1800, date_to: 1801 }, { id: 5, certainty: 'supposed', date_from: 1950, data: { curve: {} } }];
        const r = K.dateCurve(L, { now: 2026 }); const at = y => r.years.find(p => p.y === y).s;
        assert.equal(r.total, 6); assert.ok(Math.abs(at(1907) - 5 / 6) < 1e-9); assert.equal(at(1902), 0.5); assert.equal(at(1935), 0);
        assert.deepEqual([r.bumps[0].from, r.bumps[0].to, r.bumps[0].peak], [1905, 1910, 1908]); assert.deepEqual(r.bumps[0].ok.map(c => c.id), [1, 2]); assert.deepEqual(r.bumps[0].ko.map(c => c.id), [3]);
        assert.equal(r.min, 1890); assert.equal(r.max, 1950); assert.deepEqual(K.dateCurve([]).years, []);
        // sans « Prouvé » : deux bosses séparées
        const two = K.dateCurve([{ id: 1, certainty: 'probable', date_from: 1900, date_to: 1905 }, { id: 2, certainty: 'probable', date_from: 1920, date_to: 1925 }], { now: 2026 }); assert.equal(two.bumps.length, 2);
    });
    await t('🗃 priorité : moisissures marquées + exemplaire unique → urgent ; pliure légère → plus tard ; déjà numérisée → passe après ; conseils et rangement sourcés', () => {
        assert.deepEqual(K.conservationPriority({ damages: { moisissure: 2 }, unique: true }), { score: 9, level: 'urgent', reasons: ['moisissure'] });
        assert.equal(K.conservationPriority({ damages: { pliure: 1 } }).level, 'later'); assert.equal(K.conservationPriority({}).level, 'none');
        assert.equal(K.conservationPriority({ damages: { moisissure: 2 }, unique: true, digitized: true }).level, 'soon');
        assert.ok(K.DAMAGES.length >= 6 && K.DAMAGES.every(d => d.url && d.tip && d.risk >= 1)); assert.ok(K.STORAGE.every(s => /^https:\/\//.test(s.url)));
        ['moisissure', 'miroir', 'colle', 'decoloration', 'pliure', 'dechirure'].forEach(k => assert.ok(K.DAMAGES.some(d => d.k === k), k));
        assert.ok(K.BOX_KINDS.some(k => k.k === 'studio') && K.BOX_KINDS.every(k => C.QUESTIONS.some(q => q.kinds.includes(k.kind)) || k.kind === 'autre'));
    });
    await t('le module : 5 aides lisibles en consultation, rangées dans des groupes qui existent ; 🪞 « reflets » repris (pas de doublon dans la grille) ; boutons des questions', () => {
        assert.deepEqual(Object.keys(M.OPEN).sort(), [...KEYS].sort()); assert.deepEqual([...M.READONLY].sort(), [...KEYS].sort());
        const groups = Object.fromEntries(M.AIDES.flatMap(([g, l]) => l.map(([k]) => [k, g])));
        for (const k of KEYS.filter(x => x !== 'reflets')) assert.equal(groups[k], GROUP[k], k);
        assert.equal(groups.reflets, undefined, 'reflets déjà dans la grille');
        const all = ['heritage-enquete-photo-aides.js', 'heritage-enquete-photo-plus.js', 'heritage-enquete-photo-classement.js', 'heritage-enquete-photo-suite.js', 'heritage-enquete-photo-plus8.js', 'heritage-enquete-photo-plus9.js', 'heritage-enquete-photo-guides2.js', 'heritage-enquete-photo-plaques.js'].map(f => src('assets/js/' + f)).join('\n');
        for (const g of new Set(Object.values(groups))) assert.ok(all.includes(`['${g}', [`), `groupe existant : ${g}`);
        assert.match(all, /\['reflets', '🪞', 'Reflets'\]/);
        const existing = [...all.matchAll(/\['([a-z0-9:_]+)', '[^']+', '[^']+'\]/g)].map(m => m[1]); for (const k of KEYS.filter(x => x !== 'reflets')) assert.ok(!existing.includes(k), `clé déjà prise : ${k}`);
        assert.match(src(MOD), /stepButtons/); assert.match(src(MOD), /data-ep-aide="\$\{key\}"/);
    });
    await t('rien ne part : pas de fetch ni d’IA ; liens : Wikipédia et la Bibliothèque du Congrès ; jamais de visage analysé ni de propriétaire de plaque ; serveur sans Internet', () => {
        const m = src(MOD), core = src('assets/js/app-enquete-photo-core10b.js'), php = src('lib/enquete_photo_plus10b.php');
        assert.doesNotMatch(m + core, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|navigator\.geolocation|ollama|openai|anthropic|faceapi|detectFaces|FaceDetector/i);
        const hosts = new Set([...(m + core).matchAll(/https?:\/\/([^/\s'"`)]+)/g)].map(x => x[1])); hosts.delete('www.w3.org');
        assert.deepEqual([...hosts].sort(), ['en.wikipedia.org', 'fr.wikipedia.org', 'www.loc.gov']);
        assert.doesNotMatch(php, /curl_|file_get_contents\(\s*['"]http|ai_ask|ollama/i); assert.doesNotMatch(m + core + php, /\bsiv\b|immatricul|histovec/i);
        assert.match(m, /extraBlur: faces/); assert.match(php, /\$kiosk && \(int\) \$r\['is_private'\] === 1/); assert.match(php, /\$kiosk && \(int\) \$q\['is_private'\] === 1/);
        assert.doesNotMatch(m + core + php, /\b(DUPONT|MARTIN|BERNARD)\b/);
    });
    await t('chargé par l’app : index.php (core10b puis plus10b, après plus9 ; ?v=) ; le serveur branché (ops p10b_)', () => {
        const idx = src('index.php'), a = idx.indexOf('heritage-enquete-photo-plus9.js?v='), b = idx.indexOf('app-enquete-photo-core10b.js?v='), c = idx.indexOf('heritage-enquete-photo-plus10b.js?v=');
        assert.ok(a > 0 && b > a && c > b, `${a} ${b} ${c}`);
        const ep = src('lib/enquete_photo.php'); assert.match(ep, /require_once __DIR__ \. '\/enquete_photo_plus10b\.php'/); assert.match(ep, /str_starts_with\(\$op, 'p10b_'\)\) \{ json_response\(ep10b_dispatch_get/); assert.match(ep, /'p10b_batch', 'p10b_batch_undo' => ep10b_dispatch_write/);
    });
    await t('textes traduits dans les 7 premières langues (module, groupes, faits affichés) ; TSV à 8 colonnes, mêmes {…}', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        const shown = new Set([...K.DAMAGES.flatMap(d => [d.n, d.tip]), ...K.STORAGE.map(x => x.n), ...K.BOX_KINDS.map(x => x.n)]);
        M.AIDES.forEach(([g, l]) => { shown.add(g); l.forEach(x => shown.add(x[2])); });
        const f = path.join(appRoot, MOD), lits = [...src(MOD).matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)].map(x => x[1]);
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [];
            X.tCalls(f).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && !has(dict, x.text)) miss.push(`${x.line} ${x.text}`); });
            lits.forEach(s => { if (!has(dict, s)) miss.push(`T « ${s} »`); });
            shown.forEach(s => { if (!has(dict, s)) miss.push(`« ${s} »`); });
            assert.deepEqual([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/enquete-photo-plus10b.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
        tsv.slice(1).filter(x => x.trim() && !x.startsWith('#')).forEach(x => { const c = x.split(' ¦ '); assert.equal(c.length, 8, 'huit colonnes : ' + x.slice(0, 60)); c.forEach(v => assert.equal(ph(v), ph(c[0]), 'mêmes {…} : ' + x.slice(0, 60))); });
    });

    if (!chromium) results.push(['⚠', 'navigateur absent : partie navigateur sautée']);
    else {
        const out = {}; let err = null;
        try { await browserPart(out); } catch (e) { err = e; }
        await t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            const sup = (c, kind) => { assert.ok(c, 'indice absent'); assert.equal(c.cert, 'supposed', c.text); if (kind) assert.equal(c.kind, kind, c.text); };
            await t('la grille : les 4 nouvelles aides dans leur groupe, 🪞 Reflets à sa place ; aucun groupe ni aucune aide en double ; ouverte depuis la grille', () => {
                for (const [k, g] of Object.entries(GROUP)) assert.equal(out.grid.r[k], g, `${k} : ${out.grid.r[k]}`);
                assert.deepEqual(out.grid.dupHeads, []); assert.deepEqual(out.grid.dup, []); assert.match(out.fromGrid, /probables|COURBE/i);
            });
            await t('9 📊 courbe : bosse 1905–1910 (83 %), d’accord Uniforme et Chapeau, contre Voiture ; courbe peinte, survol, ⤓ PNG ; indice « Supposé »', () => {
                assert.match(out.curve.bump, /1905–1910/); assert.match(out.curve.bump, /83 %/); assert.match(out.curve.bump, /Uniforme/); assert.match(out.curve.bump, /Contre.*Voiture/s);
                assert.ok(out.curve.blue > 50, String(out.curve.blue)); assert.match(out.curve.tip, /%/); assert.match(out.curve.png, /courbe-des-dates\.png$/);
                sup(out.curve.c, 'date'); assert.deepEqual([out.curve.c.from, out.curve.c.to], [1905, 1910]);
            });
            await t('7 🔢 numéros : studio repris de l’enquête ; « N° 2.000 » entre n° 1000 (1900) et n° 3000 (1910) → vers 1905 ; indice daté puis ↶ ; 6000 → pas avant 1910 ; « seulement le numéro »', () => {
                assert.equal(out.num.studio, STUDIO); assert.match(out.num.text, /vers 1905/); assert.equal(out.num.pts, 3, 'trois photos du studio (dont la confidentielle, hors consultation)');
                sup(out.num.c, 'dos'); assert.deepEqual([out.num.c.from, out.num.c.to], [1900, 1910]); assert.equal(out.num.c.data.negnum, 2000); assert.equal(out.num.c.data.photographer, STUDIO); assert.match(out.num.c.url, /wikipedia/);
                assert.equal(out.num.undo, true); assert.equal(out.num.after, 0);
                assert.match(out.num.after6000, /pas avant 1920|Plus grand/); sup(out.num.only, 'dos'); assert.equal(out.num.only.from, null);
                assert.ok(out.numApi.points.every(p => p.inquiry_id !== out.ids.ID), 'pas l’enquête ouverte'); assert.ok(out.numApi.studios.includes(STUDIO));
                assert.equal(out.numApi.points.find(p => p.num === 5000)?.why, 'clues');
            });
            await t('8 🪞 reflets : la zone redressée et retournée (le foncé passe à droite, contraste) ; nouvelle image ajoutée puis ↶ ; indice « Dans le reflet »', () => {
                assert.ok(out.refl.right < 60 && out.refl.left > 180, JSON.stringify(out.refl)); assert.equal(out.refl.added, 1); assert.equal(out.refl.undo, true); assert.equal(out.refl.afterUndo, 0);
                sup(out.refl.c, 'lieu'); assert.match(out.refl.c.text, /une église/); assert.equal(out.refl.c.data.reflet.quad.length, 4);
            });
            await t('10 📦 boîte : 4 autres enquêtes proposées ; le même dos posé sur 3 enquêtes (même lot), images de chaque enquête ; ↶ retire tout le lot', () => {
                assert.equal(out.box.others, 4); assert.match(out.box.count, /1 image.*2 autre/);
                out.box.made.forEach(l => { assert.equal(l.length, 1); sup(l[0], 'dos'); assert.equal(l[0].data.box_kind, 'dos'); assert.ok(l[0].images >= 1); });
                assert.equal(new Set(out.box.made.map(l => l[0].data.box)).size, 1, 'un seul lot'); assert.equal(out.box.undo, true); assert.deepEqual(out.box.after, [0, 0, 0]);
            });
            await t('11 🗃 état : moisissures marquées + unique → urgent, conseil sourcé ; fiche gardée puis ↶ ; indice ; « à numériser en premier » : la plus urgente d’abord', () => {
                assert.equal(out.st.level, 'urgent'); assert.match(out.st.tips, /restaurateur/);
                assert.equal(out.st.saved.level, 'urgent'); assert.equal(out.st.saved.damages.moisissure, 2); assert.equal(out.st.saved.unique, true); assert.equal(out.st.saved.where, 'grenier de la maison DURAND');
                assert.equal(out.st.undo, true); assert.equal(out.st.afterUndo, null);
                sup(out.st.c, 'support'); assert.match(out.st.c.text, /Moisissures \(marqué\)/);
                assert.deepEqual(out.st.todo, ['La vitrine à VALOMBRE', 'Carton LACOMBE 1900']);
            });
            await t('consultation (serveur) : ni numéro ni fiche d’une enquête confidentielle ; écriture refusée ; hors consultation, la confidentielle compte', () => {
                assert.ok(!out.kiosk.nums.points.some(p => p.inquiry_id === out.ids.IC)); assert.notEqual(out.kiosk.write, 'ok');
                assert.ok(out.kiosk.cons.items.length >= 1); assert.ok(out.privOff.points.some(p => p.inquiry_id === out.ids.IC));
            });
            await t('390 px, clair et sombre : les 5 aides ne débordent pas ; le fond suit le thème', () => {
                for (const th of ['light', 'dark']) for (const [k, n] of Object.entries(out.narrow[th])) { assert.equal(n.page, true, `${th}/${k}`); assert.equal(n.dlg, true, `${th}/${k}`); assert.deepEqual(n.bad, [], `${th}/${k}`); }
                assert.notEqual(out.narrow.light.courbe10b.bg, out.narrow.dark.courbe10b.bg);
            });
            await t('consultation (page) : les 5 aides se lisent (courbe, numéros, liste à numériser) ; aucun bouton qui écrit ; aucune écriture ; rien vers Internet', () => {
                for (const k of KEYS) { assert.equal(out.ro[k].write, 0, k); assert.equal(out.ro[k].submit, 'Fermer', k); assert.equal(out.ro[k].enabled, 0, k); }
                assert.ok(out.ro.curveReads >= 1); assert.equal(out.ro.numReads, true); assert.ok(out.ro.todo >= 1);
                assert.deepEqual(out.ro.posts, [], 'posts'); assert.deepEqual(out.ro.ext, [], 'ext ' + JSON.stringify(out.ro.ext)); assert.deepEqual(out.allExt, [], 'allExt');
            });
            await t('aucune erreur JS', () => assert.deepEqual(out.errs, []));
        }
    }
    let fail = 0;
    for (const [s, n, m] of results) { console.log(`${s} ${n}${m ? '\n    ' + m : ''}`); if (s === '✗') fail++; }
    console.log(`\n${results.filter(r => r[0] === '✓').length} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
