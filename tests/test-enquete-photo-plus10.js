'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : les 6 aides de plus (assets/js/heritage-enquete-photo-plus10.js, calculs app-enquete-photo-core10.js,
 * serveur lib/enquete_photo_plus10.php) :  node tests/test-enquete-photo-plus10.js     (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur : chaque calcul (appareil, pose, alignements, arbre, nom flou, nom de lieu) ; le module (6 aides, groupes existants,
 *     lecture seule) ; rien ne part sur Internet (seulement des liens ↗) ; index.php (?v=, ordre) ; textes traduits (7 langues) ; TSV à 8 colonnes.
 *  2. Navigateur : chaque aide s'ouvre depuis la grille, dans son groupe ; chacune laisse un indice « Supposé » (↶ Annuler) ;
 *     📍 repères posés sur la photo et sur la carte hors ligne → le croisement ; 🔤 communes de l'INSEE, noms et rues de la base ;
 *     🏷 Charleville-Mézières (1966) et un ancien nom noté sur un lieu ; consultation (serveur) : ni adresse ni nom d'une personne
 *     vivante ou confidentielle ; consultation (page) : tout se lit, rien ne s'écrit, aucune requête d'écriture ni vers Internet ;
 *     390 px clair et sombre : rien ne déborde ; aucune erreur JS. Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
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
const K = require('../assets/js/app-enquete-photo-core10.js');
const MOD = 'assets/js/heritage-enquete-photo-plus10.js';
const GROUP = { appareil: '📷 Lire la photo elle-même', pose: '📷 Lire la photo elle-même', ouphoto: '🗺 Retrouver le lieu', nomlieu: '🗺 Retrouver le lieu', arbre10: '🏘 Le lieu en détail', nomflou: '🔍 Encore sur l’image' };
const KEYS = Object.keys(GROUP);
// le photographe en P ; A proche à 100 m au nord, A loin à 300 m ; B proche à 100 m à l'est, B loin à 300 m
const P0 = { lat: 45, lon: 1 }, dN = m => m / 111195, dE = m => m / (111195 * Math.cos(Math.PI / 4));
const GEO = { a1: { lat: 45 + dN(100), lon: 1 }, a2: { lat: 45 + dN(300), lon: 1 }, b1: { lat: 45, lon: 1 + dE(100) }, b2: { lat: 45, lon: 1 + dE(300) } };

function loadModule() {
    const w = { LCNDA_EXT: {}, LCNDA_EP_CORE10: K, addEventListener() {} };
    const doc = { body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } }, addEventListener() {} };
    const st = global.setTimeout; global.setTimeout = () => 0;
    try { new Function('window', 'document', src(MOD))(w, doc); } finally { global.setTimeout = st; }
    return w.LCNDA_EXT.enquetePhotoPlus10;
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ep10-'));
    const dir = path.join(tmp, 'data'), mediaDir = path.join(dir, 'media'); fs.mkdirSync(mediaDir, { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(1,'Jeanne','LACOMBE','female','deceased',1,0),(2,'Pierre','DURAND','male','living',0,0),(3,'Louis','MAZAUD','male','deceased',0,1),(4,'Paul','VALOMBRE','male','deceased',0,0),(5,'Marie','VALOMBRE','female','deceased',0,0)");
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$ev = $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text, address) VALUES('person',?,?,?,?,?)");
foreach ([[1, 'BIRT', 1880, ''], [1, 'DEAT', 1950, ''], [2, 'BIRT', 1990, ''], [3, 'BIRT', 1870, ''], [3, 'DEAT', 1940, ''], [4, 'BIRT', 1875, ''], [4, 'DEAT', 1945, ''], [5, 'BIRT', 1906, ''], [5, 'DEAT', 1990, ''],
    [1, 'RESI', 1910, '12, rue des Lilas'], [2, 'RESI', 2010, '3 rue des Acacias'], [3, 'RESI', 1912, '7 impasse des Glycines']] as [$pid, $t, $y, $a]) { $ev->execute([$pid, $tag($t), $y, (string) $y, $a]); }
$pdo->exec("INSERT INTO places(id, name, country, latitude, longitude) VALUES(7, 'VALOMBRE-sur-Saône', 'France', 45.0, 1.0)");
$pdo->exec("CREATE TABLE IF NOT EXISTS place_former_names (id INTEGER PRIMARY KEY AUTOINCREMENT, place_id INTEGER NOT NULL, name TEXT NOT NULL, year INTEGER NOT NULL DEFAULT 0, origin TEXT NOT NULL DEFAULT '', batch TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)");
$pdo->exec("INSERT INTO place_former_names(place_id, name, year, origin) VALUES(7, 'Valombre-le-Vieux', 1760, 'Wikidata · 1350 – 1890')");
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)"); $m = [];
$im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 200, 180, 160)); imagefilledrectangle($im, 140, 20, 160, 199, imagecolorallocate($im, 60, 40, 20)); imagestring($im, 5, 20, 20, 'VAL?MBRE', imagecolorallocate($im, 0, 0, 0));
imagepng($im, MEDIA_DIR . '/place.png'); $ins->execute(['La place de VALOMBRE', 'place.png', 'place.png']); $m['place'] = (int) $pdo->lastInsertId();
$im = imagecreatetruecolor(200, 150); imagefill($im, 0, 0, imagecolorallocate($im, 90, 120, 160)); imagepng($im, MEDIA_DIR . '/b.png'); $ins->execute(['Le portrait LACOMBE', 'b.png', 'b.png']); $m['b'] = (int) $pdo->lastInsertId();
echo json_encode(['m' => $m]);`));
    out.seed = seed;
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        const p = await ctx.newPage(); const errs = [], reqs = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('request', r => reqs.push({ url: r.url(), method: r.method(), body: r.method() === 'POST' ? (r.postData() || '').slice(0, 300) : '' }));
        p.on('console', m => { if (m.type() === 'error' && process.env.DEBUG) console.log('console:', m.text()); });
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoPlus?._plus10 && window.LCNDA_EXT?.enquetePhotoPlus?._plus9 && window.LCNDA_EP_CORE10 && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const api = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const Q = 'dialog.ep10-dlg[open]';
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));
        const clearToasts = () => p.evaluate(() => document.querySelectorAll('.toast, [class*="toast"]').forEach(t => { if (t.querySelector('button')) t.remove(); }));
        const undoClick = async () => { await sleep(150); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(800); return ok; };
        const clues = async id => (await api('get', { id })).inquiry.clues;
        const q = await post('create', { media_ids: [seed.m.place, seed.m.b], title: 'La place de VALOMBRE' });
        const ID = q.id;
        await post('conclusion', { id: ID, conclusion: { place: { place_id: 7, certainty: 'probable' } } });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), ID); await p.waitForSelector('dialog.ep-dlg', { timeout: 15000 }); await sleep(600);
        const curApi = 'window.LCNDA_EXT.enquetePhoto.current.api()';
        const openAide = async k => { await closeAll(); await p.evaluate(([key, a]) => window.LCNDA_EXT.enquetePhotoAides.open(key, eval(a)), [k, curApi]); await p.waitForSelector(Q, { timeout: 8000 }); await sleep(250); };
        const lastClue = async pred => (await clues(ID)).filter(pred).pop() || null;
        const pick = c => c && { text: c.text, cert: c.certainty, kind: c.kind, from: c.date_from, to: c.date_to, url: c.url, data: c.data, images: Object.keys(c.images || {}).length };

        /* la grille : chaque aide dans son groupe, aucun groupe ni aucune aide en double */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'aides'; t.renderSide(); });
        out.grid = await p.evaluate(() => { const r = {}, heads = [...document.querySelectorAll('dialog.ep-dlg .ep-ah')].map(h => h.textContent);
            document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]').forEach(b => { r[b.dataset.epAidek] = b.closest('.ep-agrid').previousElementSibling.textContent; });
            return { r, dupHeads: heads.filter((h, i) => heads.indexOf(h) !== i), count: [...document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]')].map(b => b.dataset.epAidek).filter((k, i, a) => a.indexOf(k) !== i) }; });
        await p.click('dialog.ep-dlg [data-ep-aidek="appareil"]'); await p.waitForSelector(`${Q} [name=p10sig]`); out.fromGrid = await p.locator(`${Q} [name=p10sig]`).count();

        /* 1. 📷 appareil : mise au point fixe, vignettage, contact 6 × 9 → appareil boîte ; la fourchette, puis ↶ */
        for (const v of ['fixe', 'vignette', 'contact69']) await p.check(`${Q} [name=p10sig][value=${v}]`);
        await sleep(100); out.cam = { text: await p.textContent(`${Q} [data-p10camout]`), first: await p.evaluate(s => document.querySelector(`${s} [data-p10cam]`)?.dataset.p10cam, Q) };
        await p.click(`${Q} [data-p10camwin]`); await sleep(600); out.cam.c = pick(await lastClue(c => c.data?.camera?.window));
        out.cam.undo = await undoClick(); out.cam.after = (await clues(ID)).filter(c => c.data?.camera?.window).length;
        await openAide('appareil'); await p.check(`${Q} [name=p10sig][value=carre]`); await sleep(100); await p.click(`${Q} [data-p10cam="tlr"]`); await sleep(600); out.cam.tlr = pick(await lastClue(c => c.data?.camera?.family === 'tlr'));
        await clearToasts();

        /* 2. 🪑 pose : appui-tête + mains floues → 1840–1900 (signe fort) */
        await openAide('pose'); await p.check(`${Q} [name=p10pose][value=appui]`); await p.check(`${Q} [name=p10pose][value=flous]`); await sleep(100);
        out.pose = { text: await p.textContent(`${Q} [data-p10poseout]`) }; await p.click(`${Q} [data-p10posekeep]`); await sleep(600); out.pose.c = pick(await lastClue(c => c.data?.pose));
        await clearToasts();

        /* 3. 📍 où était le photographe : deux repères posés sur la photo, un sur la carte (clic), les autres au clavier */
        await openAide('ouphoto'); await p.waitForFunction(s => document.querySelector(`${s} [data-p10photo] img`)?.complete, Q, { timeout: 8000 }); await sleep(300);
        const box = await p.locator(`${Q} [data-p10photo] img`).boundingBox();
        await p.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.6); await p.click(`${Q} [data-p10pt="a2"]`); await p.mouse.click(box.x + box.width * 0.52, box.y + box.height * 0.3);
        out.sight = { marks: await p.locator(`${Q} [data-p10psvg] circle`).count() };
        await p.click(`${Q} [data-p10pt="a1"]`); const mb = await p.locator(`${Q} [data-p10map]`).boundingBox();
        await p.mouse.click(mb.x + mb.width * 0.3, mb.y + mb.height * 0.4); await sleep(150);
        out.sight.mapClick = { lat: Number(await p.inputValue(`${Q} [name=lat_a1]`)), lon: Number(await p.inputValue(`${Q} [name=lon_a1]`)), act: await p.evaluate(s => document.querySelector(`${s} [data-p10pt].is-active`)?.dataset.p10pt, Q) };
        out.sight.tiles = await p.evaluate(s => [...document.querySelectorAll(`${s} .ep10-tiles img`)].map(i => i.getAttribute('src')).slice(0, 3), Q);
        for (const [k, v] of Object.entries(GEO)) { await p.fill(`${Q} [name=lat_${k}]`, String(v.lat)); await p.fill(`${Q} [name=lon_${k}]`, String(v.lon)); }
        await p.fill(`${Q} [name=n_a1]`, 'la fontaine'); await p.fill(`${Q} [name=n_a2]`, 'le clocher'); await sleep(200);
        out.sight.text = await p.textContent(`${Q} [data-p10sout]`); out.sight.circle = await p.locator(`${Q} [data-p10msvg] circle`).count();
        await p.click(`${Q} [data-p10skeep]`); await sleep(700); out.sight.c = pick(await lastClue(c => c.data?.sight));
        await clearToasts();

        /* 4. 🌳 l'arbre : un chêne de 300 cm aujourd'hui, 100 cm sur la photo (mesuré en 2026) */
        await openAide('arbre10'); await p.selectOption(`${Q} [name=sp]`, 'chene'); await p.fill(`${Q} [name=now]`, '300'); await p.fill(`${Q} [name=year]`, '2026'); await p.fill(`${Q} [name=then]`, '100'); await sleep(100);
        out.tree = { text: await p.textContent(`${Q} [data-p10tout]`) }; await p.click(`${Q} [data-p10tkeep]`); await sleep(600); out.tree.c = pick(await lastClue(c => c.data?.tree));
        await p.fill(`${Q} [name=then]`, ''); await p.fill(`${Q} [name=ratio]`, '1'); await sleep(100); out.tree.ratio = await p.textContent(`${Q} [data-p10tout]`);
        await clearToasts();

        /* 5. 🔤 nom flou : un nom de famille, une commune de l'INSEE */
        await openAide('nomflou'); await p.fill(`${Q} [name=pat]`, 'VAL?MBR?'); await p.click(`${Q} [data-p10fgo]`); await p.waitForSelector(`${Q} [data-p10flist], ${Q} [data-p10fout] [class*=empty]`, { timeout: 20000 });
        out.fuzzy = { first: await p.evaluate(s => [...document.querySelectorAll(`${s} [data-p10flist] li b`)].map(b => b.textContent), Q) };
        await p.click(`${Q} [data-p10fk="0"]`); await sleep(600); out.fuzzy.c = pick(await lastClue(c => c.data?.fuzzy));
        await p.fill(`${Q} [name=pat]`, 'CH?RL?V?LL?-M?Z??R?S'); await p.press(`${Q} [name=pat]`, 'Enter'); await p.waitForFunction(s => /Charleville/.test(document.querySelector(`${s} [data-p10fout]`)?.textContent || ''), Q, { timeout: 30000 }).catch(() => null); await sleep(200);
        out.fuzzy.communes = await p.evaluate(s => [...document.querySelectorAll(`${s} [data-p10flist] li`)].map(li => li.textContent.replace(/\s+/g, ' ')).slice(0, 5), Q);
        await clearToasts();

        /* 6. 🏷 nom du lieu : Charleville-Mézières (pas avant 1966), un ancien nom noté sur le lieu (pas après 1890) */
        await openAide('nomlieu'); out.pnPrefill = await p.inputValue(`${Q} [name=pn]`);
        await p.fill(`${Q} [name=pn]`, 'Charleville-Mézières'); await p.click(`${Q} [data-p10ngo]`); await p.waitForSelector(`${Q} [data-p10nlist], ${Q} [data-p10nout] [class*=empty]`, { timeout: 20000 });
        out.pn = { text: await p.textContent(`${Q} [data-p10nout]`) }; await p.click(`${Q} [data-p10nk]`); await sleep(600); out.pn.c = pick(await lastClue(c => c.data?.placename));
        await p.fill(`${Q} [name=pn]`, 'Valombre-le-Vieux'); await p.click(`${Q} [data-p10ngo]`); await sleep(1200); out.pn.former = await p.textContent(`${Q} [data-p10nout]`);
        await p.click(`${Q} [data-p10nk]`); await sleep(600); out.pn.c2 = pick(await lastClue(c => c.data?.placename?.source === 'former'));
        await closeAll(); await clearToasts();
        out.namesApi = await api('p10_names', { pattern: 'r?e des ac?cias' });
        out.mazApi = await api('p10_names', { pattern: 'MAZ?UD' });
        out.charApi = await api('p10_placename', { name: 'Charleville' });
        await shot('ep10-1280.png');

        /* le serveur en consultation : ni adresse ni nom d'une personne vivante ou confidentielle */
        fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-01-01' }));
        out.kiosk = { names: await api('p10_names', { pattern: 'r?e des ac?cias' }), maz: await api('p10_names', { pattern: 'MAZ?UD' }), gly: await api('p10_names', { pattern: 'impasse des gl?cines' }) };
        fs.unlinkSync(path.join(dir, 'consultation.json'));

        /* 390 px, clair et sombre : rien ne déborde */
        await p.setViewportSize({ width: 390, height: 844 }); out.narrow = {};
        for (const theme of ['light', 'dark']) {
            await p.emulateMedia({ colorScheme: theme }); await sleep(120);
            await p.evaluate(th => { const r = document.documentElement; if (th === 'dark') { window.__ep10Style = r.getAttribute('style') || ''; r.removeAttribute('style'); } r.dataset.theme = th; }, theme);
            out.narrow[theme] = {};
            for (const k of KEYS) {
                await openAide(k); await sleep(k === 'ouphoto' ? 600 : 120);
                if (k === 'appareil') { await p.check(`${Q} [name=p10sig][value=fixe]`); await sleep(80); }
                out.narrow[theme][k] = await p.evaluate(s => { const d = document.querySelector(s), bad = [...d.querySelectorAll('*')].filter(e => { if (e.closest('.ep10-tiles, .ep10-map svg, .ep10-photo svg')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5);
                    return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad, bg: window.getComputedStyle(d).backgroundColor }; }, Q);
                await shot(`ep10-390-${theme}-${k}.png`);
            }
            await closeAll();
        }
        await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const r = document.documentElement; r.dataset.theme = 'light'; if (window.__ep10Style) r.setAttribute('style', window.__ep10Style); });
        await p.setViewportSize({ width: 1280, height: 900 });

        /* consultation (page) : on lit tout ; aucun bouton qui écrit ; aucune requête d'écriture ; rien vers Internet */
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        const k0 = reqs.length; out.ro = {};
        const W = ['data-p10cam', 'data-p10camwin', 'data-p10posekeep', 'data-p10skeep', 'data-p10tkeep', 'data-p10fk', 'data-p10nk'];
        for (const k of KEYS) {
            await openAide(k); await sleep(k === 'ouphoto' ? 600 : 150);
            if (k === 'appareil') { await p.check(`${Q} [name=p10sig][value=carre]`); await sleep(80); out.ro.camReads = /deux objectifs/.test(await p.textContent(`${Q} [data-p10camout]`)); }
            if (k === 'pose') { await p.check(`${Q} [name=p10pose][value=appui]`); await sleep(80); }
            if (k === 'arbre10') { await p.fill(`${Q} [name=now]`, '300'); await p.fill(`${Q} [name=then]`, '100'); await sleep(80); out.ro.treeReads = /ans plus tôt/.test(await p.textContent(`${Q} [data-p10tout]`)); }
            if (k === 'nomflou') { await p.fill(`${Q} [name=pat]`, 'VAL?MBR?'); await p.click(`${Q} [data-p10fgo]`); await p.waitForSelector(`${Q} [data-p10flist]`, { timeout: 20000 }); out.ro.fuzzyReads = await p.locator(`${Q} [data-p10flist] li`).count(); }
            if (k === 'nomlieu') { await p.fill(`${Q} [name=pn]`, 'Charleville-Mézières'); await p.click(`${Q} [data-p10ngo]`); await p.waitForSelector(`${Q} [data-p10nlist]`, { timeout: 20000 }); out.ro.pnReads = /1966/.test(await p.textContent(`${Q} [data-p10nout]`)); }
            if (k === 'ouphoto') { for (const [kk, v] of Object.entries(GEO)) { await p.fill(`${Q} [name=lat_${kk}]`, String(v.lat)); await p.fill(`${Q} [name=lon_${kk}]`, String(v.lon)); } await sleep(100); out.ro.sightReads = /à \d+ m près/.test(await p.textContent(`${Q} [data-p10sout]`)); }
            out.ro[k] = await p.evaluate(([s, w]) => ({ write: document.querySelectorAll(w.map(a => `${s} [${a}]`).join(',')).length, submit: document.querySelector(`${s} .modal-actions [type=submit]`)?.textContent.trim() }), [Q, W]);
        }
        await closeAll();
        out.ro.posts = reqs.slice(k0).filter(r => r.method === 'POST').map(r => r.url + ' ' + r.body);
        out.ro.ext = reqs.slice(k0).filter(r => !r.url.startsWith(base) && !r.url.startsWith('blob:') && !r.url.startsWith('data:') && !/^https:\/\/tile\.openstreetmap\.org\//.test(r.url)).map(r => r.url);
        await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const M = loadModule();

    await t('📷 appareil : boîte (mise au point fixe, vignettage, 6 × 9) 1888–1960 ; carré → reflex à deux objectifs ; instantané pas avant 1972 ; signes incompatibles ; chaque famille sourcée', () => {
        const g = K.cameraGuess(['fixe', 'vignette', 'contact69']); assert.equal(g.list[0].k, 'boite'); assert.deepEqual([g.from, g.to], [1888, 1960]); assert.ok(g.decades.includes(1920) && !g.decades.includes(1970));
        assert.equal(K.cameraGuess(['carre']).list[0].k, 'tlr'); const i = K.cameraGuess(['instant']); assert.equal(i.list[0].k, 'instantane'); assert.equal(i.from, 1972); assert.equal(i.to, null);
        assert.equal(K.cameraGuess(['verre', 'numerique']).conflict, true); assert.equal(K.cameraGuess([]), null); assert.equal(K.cameraGuess(['nimporte']), null);
        assert.ok(K.CAMERAS.every(c => /^https:\/\/(fr|en)\.wikipedia\.org\/wiki\//.test(c.url) && c.from >= 1839));
        assert.ok(!/kodak|polaroid|leica|rollei|brownie|fuji|agfa|nikon|canon/i.test(JSON.stringify([K.CAMERAS, K.CAMERA_SIGNS])), 'sans marque');
    });
    await t('🪑 pose : appui-tête + mains floues → 1840–1900 fort ; mouvement saisi → après 1880 ; rue vide + grands sourires : incompatible', () => {
        assert.deepEqual(K.poseWindow(['appui', 'flous']), { from: 1840, to: 1900, conflict: false, strength: 5, level: 'fort' });
        assert.deepEqual(K.poseWindow(['mouvement']), { from: 1880, to: null, conflict: false, strength: 2, level: 'moyen' }); assert.equal(K.poseWindow(['fige']).level, 'faible');
        assert.equal(K.poseWindow(['rue', 'sourire']).conflict, true); assert.equal(K.poseWindow([]), null); assert.ok(K.POSE_SIGNS.every(s => s.url));
    });
    await t('📍 alignements : le croisement retrouve le photographe (à quelques mètres), le cercle grandit avec l’erreur, proche / loin inversés → « derrière », parallèles → rien', () => {
        const r = K.sightIntersect(GEO.a1, GEO.a2, GEO.b1, GEO.b2); assert.ok(Math.abs(r.lat - P0.lat) < 2e-5 && Math.abs(r.lon - P0.lon) < 3e-5, JSON.stringify(r));
        assert.equal(r.angle, 90); assert.equal(r.ahead, true); assert.ok(r.da > 95 && r.da < 105);
        const big = K.sightIntersect(GEO.a1, GEO.a2, GEO.b1, GEO.b2, { errA: 5, errB: 5 }); assert.ok(big.r >= 10 && big.r > r.r, `${big.r} ${r.r}`);
        assert.equal(K.sightIntersect(GEO.a2, GEO.a1, GEO.b1, GEO.b2).ahead, false);
        assert.equal(K.sightIntersect(GEO.a1, GEO.a2, { lat: 45, lon: 1.001 }, { lat: 45 + dN(300), lon: 1.001 }), null); assert.equal(K.sightIntersect(GEO.a1, GEO.a2, GEO.b1, null), null);
        assert.equal(K.misalign(0), 0.5); assert.equal(K.misalign(0.1, 50), 5);
    });
    await t('🌳 arbre : chêne 300 cm aujourd’hui, 100 cm sur la photo (2026) → 69 à 157 ans → 1869–1957 ; tronc qui n’a pas grossi ; tour d’après une largeur', () => {
        assert.deepEqual(K.treeYears('chene', 300, 100, 2026), { ok: true, growth: 200, years: [69, 157], from: 1869, to: 1957 });
        assert.equal(K.treeYears('chene', 100, 120, 2026).ok, false); assert.equal(K.treeYears('nope', 100, 50), null); assert.equal(K.girthFromRatio(1, 45), 141); assert.equal(K.girthFromRatio(0, 45), null);
        assert.ok(K.TREES.every(x => x.lo > 0 && x.hi > x.lo && x.url));
    });
    await t('🔤 nom flou : ? et * ; « St » = saint ; lettres qui se ressemblent ; classement (distance, puis lieu > commune > rue > nom)', () => {
        assert.equal(K.wildDist('S?INT-G?RM??N', 'Saint-Germain'), 0); assert.equal(K.wildDist('ST GERM?IN', 'Saint-Germain'), 0); assert.equal(K.wildDist('VAI?MBRE', 'VALOMBRE'), 0.5);
        assert.equal(K.wildDist('VAL*', 'Valombre-sur-Saône'), 0); assert.equal(K.wildDist('VALOMBRE', 'VALOMBR'), 1);
        const r = K.fuzzyRank('VAL?MBR?', [{ kind: 'nom', name: 'VALOMBRE', n: 2 }, { kind: 'commune', name: 'Valambre' }, { kind: 'lieu', name: 'Valombra' }, { kind: 'rue', name: 'rue des Lilas' }]);
        assert.deepEqual(r.map(x => x.kind), ['lieu', 'commune', 'nom']); assert.equal(r[0].score, 100); assert.deepEqual(K.fuzzyRank('?', [{ kind: 'nom', name: 'A' }]), []);
    });
    await t('🏷 nom de lieu : les périodes → pas avant / pas après ; une période ouverte laisse la borne ouverte', () => {
        assert.deepEqual(K.nameWindow([{ from: 1966, to: null }]), { from: 1966, to: null }); assert.deepEqual(K.nameWindow([{ from: null, to: 1966 }, { from: null, to: 1970 }]), { from: null, to: 1970 });
        assert.deepEqual(K.nameWindow([{ from: null, to: 1966 }, { from: null, to: null }]), { from: null, to: null }); assert.equal(K.nameWindow([]), null);
        assert.equal(K.dateYear('1966-10-01'), 1966); assert.equal(K.dateYear(''), null);
    });
    await t('module : 6 aides, chacune dans un groupe qui existe déjà ; aucune clé déjà prise ; toutes lisibles en consultation ; questions guidées', () => {
        const got = {}; M.AIDES.forEach(([g, l]) => l.forEach(([k]) => { got[k] = g; })); assert.deepEqual(got, GROUP);
        const groups = src('assets/js/heritage-enquete-photo-aides.js'); for (const g of new Set(Object.values(GROUP))) assert.ok(groups.includes(`['${g}'`), g);
        assert.deepEqual([...M.READONLY].sort(), [...KEYS].sort()); assert.deepEqual(Object.keys(M.OPEN).sort(), [...KEYS].sort());
        const all = ['heritage-enquete-photo-aides.js', 'heritage-enquete-photo-plus.js', 'heritage-enquete-photo-plus8.js', 'heritage-enquete-photo-plus9.js', 'heritage-enquete-photo-suite.js', 'heritage-enquete-photo-classement.js'].map(f => src('assets/js/' + f)).join('\n');
        const existing = [...all.matchAll(/\['([a-z0-9:_]+)', '[^']+', '[^']+'\]/g)].map(m => m[1]); for (const k of KEYS) assert.ok(!existing.includes(k), `clé déjà prise : ${k}`);
        assert.match(src(MOD), /stepButtons/); assert.match(src(MOD), /data-ep-aide="\$\{key\}"/);
    });
    await t('rien ne part : pas de fetch ni d’IA ; seuls liens : Wikipédia (+ GOV et Ville de Paris venus des données installées) ; carte : seulement le fond hors ligne ; jamais de visages ni de propriétaire de plaque', () => {
        const m = src(MOD), core = src('assets/js/app-enquete-photo-core10.js'), php = src('lib/enquete_photo_plus10.php');
        assert.doesNotMatch(m + core, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|navigator\.geolocation|ollama|openai|anthropic|faceapi|visages?\(|mapTileUrl\(/i);
        assert.match(m, /offlineTileUrl/);
        const hosts = new Set([...(m + core).matchAll(/https?:\/\/([^/\s'"`)]+)/g)].map(x => x[1])); assert.deepEqual([...hosts].sort(), ['en.wikipedia.org', 'fr.wikipedia.org']);
        assert.doesNotMatch(php, /curl_|file_get_contents\(\s*['"]http|ai_ask|ollama|INSERT |UPDATE |DELETE /i); assert.doesNotMatch(m.replace(/^\s*\/?\*.*$/gm, '') + php, /propriétaire|\bsiv\b|immatricul|histovec/i);
        assert.match(php, /\$kiosk && \(\$r\['year'\] === null/); assert.match(php, /is_private,0\)=0 AND COALESCE\(living_status,''\) <> 'living'/);
        assert.doesNotMatch(m + core + php, /\b(DUPONT|MARTIN|BERNARD)\b/);
    });
    await t('chargé par l’app : index.php (core10 puis plus10, après plus9 ; ?v=) ; le serveur branché (ops p10_)', () => {
        const idx = src('index.php'), a = idx.indexOf('heritage-enquete-photo-plus9.js?v='), b = idx.indexOf('app-enquete-photo-core10.js?v='), c = idx.indexOf('heritage-enquete-photo-plus10.js?v=');
        assert.ok(a > 0 && b > a && c > b, `${a} ${b} ${c}`);
        const ep = src('lib/enquete_photo.php'); assert.match(ep, /enquete_photo_plus10\.php/); assert.match(ep, /str_starts_with\(\$op, 'p10_'\)\) \{ json_response\(ep10_dispatch_get/);
    });
    await t('textes traduits dans les 7 premières langues (module, groupes, faits affichés) ; TSV à 8 colonnes, mêmes {…}', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[core] != null || dict[rest] != null; };
        const shown = new Set([...K.CAMERA_SIGNS, ...K.CAMERAS, ...K.POSE_SIGNS, ...K.TREES, ...K.TREE_REFS].map(x => x.n)); M.AIDES.forEach(([g, l]) => { shown.add(g); l.forEach(x => shown.add(x[2])); });
        const f = path.join(appRoot, MOD), lits = [...src(MOD).matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)].map(x => x[1]);
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [];
            X.tCalls(f).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && !has(dict, x.text)) miss.push(`${x.line} ${x.text}`); });
            lits.forEach(s => { if (!has(dict, s)) miss.push(`T « ${s} »`); });
            shown.forEach(s => { if (!has(dict, s)) miss.push(`« ${s} »`); });
            assert.deepEqual([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/enquete-photo-plus10.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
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
            await t('la grille : les 6 aides dans leur groupe, aucun groupe ni aucune aide en double ; ouverte depuis la grille', () => {
                for (const [k, g] of Object.entries(GROUP)) assert.equal(out.grid.r[k], g, `${k} : ${out.grid.r[k]}`);
                assert.deepEqual(out.grid.dupHeads, []); assert.deepEqual(out.grid.count, []); assert.equal(out.fromGrid, K.CAMERA_SIGNS.length);
            });
            await t('1 📷 appareil : boîte en tête, fourchette 1888–1960 « Supposé », source ↗, ↶ la retire ; carré → reflex à deux objectifs (1929–1975)', () => {
                assert.equal(out.cam.first, 'boite'); assert.match(out.cam.text, /Appareil boîte/); assert.match(out.cam.text, /1888/);
                sup(out.cam.c, 'support'); assert.deepEqual([out.cam.c.from, out.cam.c.to], [1888, 1960]); assert.match(out.cam.c.url, /wikipedia/); assert.equal(out.cam.undo, true); assert.equal(out.cam.after, 0);
                sup(out.cam.tlr, 'support'); assert.deepEqual([out.cam.tlr.from, out.cam.tlr.to], [1929, 1975]);
            });
            await t('2 🪑 pose : appui-tête et mains floues → 1840–1900, signe fort', () => { assert.match(out.pose.text, /1840/); assert.match(out.pose.text, /signe fort/); sup(out.pose.c, 'date'); assert.deepEqual([out.pose.c.from, out.pose.c.to], [1840, 1900]); assert.match(out.pose.c.url, /Appui-t/); });
            await t('3 📍 photographe : repères posés sur la photo ; clic sur la carte hors ligne → coordonnées, repère suivant ; croisement trouvé, cercle ; indice de lieu « Supposé »', () => {
                assert.ok(out.sight.marks >= 2, JSON.stringify(out.sight)); assert.ok(Math.abs(out.sight.mapClick.lat - 45) < 0.05 && Math.abs(out.sight.mapClick.lon - 1) < 0.05, JSON.stringify(out.sight.mapClick)); assert.equal(out.sight.mapClick.act, 'a2');
                assert.ok(out.sight.tiles.length && out.sight.tiles.every(u => /^api\.php\?action=offline_tile/.test(u)), JSON.stringify(out.sight.tiles));
                assert.match(out.sight.text, /à \d+ m près/); assert.ok(out.sight.circle >= 5);
                sup(out.sight.c, 'lieu'); assert.ok(Math.abs(out.sight.c.data.sight.lat - 45) < 2e-5 && Math.abs(out.sight.c.data.sight.lon - 1) < 3e-5, JSON.stringify(out.sight.c.data.sight)); assert.match(out.sight.c.text, /45/);
                assert.match(out.sight.c.data.sight.names.a1, /fontaine/); assert.equal(out.sight.c.images, 1);
            });
            await t('4 🌳 arbre : chêne 300 → 100 cm : 69 à 157 ans plus tôt → 1869–1957 ; tour d’après une largeur d’épaules (141 cm)', () => { assert.match(out.tree.text, /1869–1957/); sup(out.tree.c, 'date'); assert.deepEqual([out.tree.c.from, out.tree.c.to], [1869, 1957]); assert.match(out.tree.c.url, /Quercus/); assert.match(out.tree.ratio, /141 cm/); });
            await t('5 🔤 nom flou : VALOMBRE (nom et lieu de la base) ; CH?RL?V?LL?-M?Z??R?S → Charleville-Mézières (commune de l’INSEE) ; indice', () => {
                assert.ok(out.fuzzy.first.includes('VALOMBRE'), JSON.stringify(out.fuzzy.first)); sup(out.fuzzy.c); assert.match(out.fuzzy.c.text, /VAL\?MBR\?/);
                assert.ok(out.fuzzy.communes.some(x => /Charleville-Mézières/.test(x) && /Commune/.test(x)), JSON.stringify(out.fuzzy.communes));
            });
            await t('6 🏷 nom du lieu : Charleville-Mézières pas avant 1966 (INSEE) ; « Valombre-le-Vieux », ancien nom noté → pas après 1890 ; « Charleville » : deux communes', () => {
                assert.equal(out.pnPrefill, 'VALOMBRE-sur-Saône'); assert.match(out.pn.text, /1966/); sup(out.pn.c, 'date'); assert.equal(out.pn.c.from, 1966); assert.equal(out.pn.c.to, null); assert.match(out.pn.c.url, /insee\.fr/);
                assert.match(out.pn.former, /ancien nom de VALOMBRE-sur-Saône/); sup(out.pn.c2, 'date'); assert.equal(out.pn.c2.to, 1890);
                const codes = out.charApi.insee.map(x => x.code).sort(); assert.deepEqual(codes, ['08105', '51129']); assert.equal(out.charApi.insee.find(x => x.code === '08105').to, 1966); assert.equal(out.charApi.insee.find(x => x.code === '08105').now, 'Charleville-Mézières');
            });
            await t('serveur : rues et noms de la base ; consultation : ni la rue d’une personne vivante, ni le nom d’une fiche confidentielle', () => {
                assert.ok(out.namesApi.pools.some(x => x.kind === 'rue' && /Acacias/.test(x.name)), JSON.stringify(out.namesApi.pools.slice(0, 5))); assert.ok(out.mazApi.pools.some(x => x.kind === 'nom' && x.name === 'MAZAUD'));
                assert.ok(!out.kiosk.names.pools.some(x => /Acacias/.test(x.name))); assert.ok(out.kiosk.names.hidden >= 1); assert.ok(!out.kiosk.maz.pools.some(x => x.kind === 'nom' && x.name === 'MAZAUD'));
                assert.ok(!out.kiosk.gly.pools.some(x => /Glycines/.test(x.name)), 'rue d’une fiche confidentielle');
            });
            await t('390 px, clair et sombre : les 6 aides ne débordent pas ; le fond suit le thème', () => {
                for (const th of ['light', 'dark']) for (const [k, n] of Object.entries(out.narrow[th])) { assert.equal(n.page, true, `${th}/${k}`); assert.equal(n.dlg, true, `${th}/${k}`); assert.deepEqual(n.bad, [], `${th}/${k}`); }
                assert.notEqual(out.narrow.light.appareil.bg, out.narrow.dark.appareil.bg);
            });
            await t('consultation (page) : les 6 aides se lisent (calculs, recherches) ; aucun bouton qui écrit ; aucune écriture ; rien vers Internet', () => {
                for (const k of KEYS) { assert.equal(out.ro[k].write, 0, k); assert.equal(out.ro[k].submit, 'Fermer', k); }
                assert.equal(out.ro.camReads, true); assert.equal(out.ro.treeReads, true); assert.ok(out.ro.fuzzyReads >= 1); assert.equal(out.ro.pnReads, true); assert.equal(out.ro.sightReads, true);
                assert.deepEqual(out.ro.posts, [], 'posts'); assert.deepEqual(out.ro.ext, [], 'ext ' + JSON.stringify(out.ro.ext));
            });
            await t('aucune erreur JS', () => assert.deepEqual(out.errs, []));
        }
    }
    let fail = 0;
    for (const [s, n, m] of results) { console.log(`${s} ${n}${m ? '\n    ' + m : ''}`); if (s === '✗') fail++; }
    console.log(`\n${results.filter(r => r[0] === '✓').length} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
