'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : les 20 aides de plus (assets/js/heritage-enquete-photo-plus9.js, calculs app-enquete-photo-core9.js,
 * serveur lib/enquete_photo_plus9.php) :  node tests/test-enquete-photo-plus9.js     (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur : chaque calcul (pièces, calendrier, fils, miroir, noce, animal, ordre, format, codes du film, bords, couleurs,
 *     impossibilités, latitude, lien IGN, flash, alliance, bébé, adresse) ; le module (20 aides, groupes existants, lecture seule) ;
 *     rien ne part sur Internet (seulement des liens ↗) ; index.php (?v=, ordre) ; textes traduits (7 langues) ; TSV à 8 colonnes.
 *  2. Navigateur : chaque aide s'ouvre depuis la grille, dans son groupe ; chacune laisse un indice « Supposé » (↶ Annuler) ;
 *     🔁 copie à l'endroit puis ↶ ; 🎙 témoignage (fichier son) attaché puis ↶ (indice et fichier retirés) ; 🔀 ordre et contraintes
 *     enregistrés, incohérence signalée ; serveur : personnes et proches, crues et hivers, maison ; en consultation (serveur) :
 *     ni vivant ni confidentiel ; consultation (page) : tout se lit, rien ne s'écrit, aucune requête d'écriture ni vers Internet ;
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
const C = require('../assets/js/app-enquete-photo-core.js');
const K = require('../assets/js/app-enquete-photo-core9.js');
const MOD = 'assets/js/heritage-enquete-photo-plus9.js';
const GROUP = {
    endroit: '📷 Lire la photo elle-même', format: '📷 Lire la photo elle-même', codebord: '📷 Lire la photo elle-même', bords: '📷 Lire la photo elle-même', flash: '📷 Lire la photo elle-même',
    aerien: '🗺 Retrouver le lieu', piece9: '🎖 Les gens et les objets', alliance: '🎖 Les gens et les objets', impossible: '🧠 Mieux raisonner', temoin: '👪 Avec la famille, et apprendre',
    raviver: '🔍 Encore sur l’image', calendrier: '🌦 Le ciel et le temps', latitude: '🌦 Le ciel et le temps', crue: '🌦 Le ciel et le temps', fils: '🏘 Le lieu en détail', maison9: '🏘 Le lieu en détail',
    mariage: '👔 Les gens, et relier', animal: '👔 Les gens, et relier', ordre9: '👪 Qui, et dans quel ordre', bebe: '👪 Qui, et dans quel ordre'};
const KEYS = Object.keys(GROUP);

function loadModule() {
    const w = { LCNDA_EXT: {}, LCNDA_EP_CORE: C, LCNDA_EP_CORE9: K, addEventListener() {} };
    const doc = { body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } }, addEventListener() {} };
    const st = global.setTimeout; global.setTimeout = () => 0;
    try { new Function('window', 'document', src(MOD))(w, doc); } finally { global.setTimeout = st; }
    return w.LCNDA_EXT.enquetePhotoPlus9;
}
/** un petit fichier WAV (une seconde de silence) */
function wav(seconds = 1) {
    const rate = 8000, n = rate * seconds, b = Buffer.alloc(44 + n);
    b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVE', 8); b.write('fmt ', 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
    b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); b.fill(128, 44);
    return b;
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ep9-'));
    const dir = path.join(tmp, 'data'), mediaDir = path.join(dir, 'media'); fs.mkdirSync(mediaDir, { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(1,'Jeanne','LACOMBE','female','deceased',1,0),(2,'Pierre','DURAND','male','living',0,0),(3,'Louis','MAZAUD','male','deceased',0,1),(4,'Paul','VALOMBRE','male','deceased',0,0),(5,'Marie','VALOMBRE','female','deceased',0,0)");
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$ev = $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text, address) VALUES('person',?,?,?,?,?)");
foreach ([[1, 'BIRT', 1880, ''], [1, 'DEAT', 1950, ''], [2, 'BIRT', 1990, ''], [3, 'BIRT', 1870, ''], [3, 'DEAT', 1940, ''], [4, 'BIRT', 1875, ''], [4, 'DEAT', 1945, ''], [5, 'BIRT', 1906, ''], [5, 'DEAT', 1990, ''],
    [1, 'RESI', 1910, '12, rue des Lilas'], [2, 'RESI', 2010, '12 rue des Lilas'], [3, 'RESI', 1912, '12 rue des Lilas'], [4, 'RESI', 1920, '14 rue des Lilas']] as [$pid, $t, $y, $a]) { $ev->execute([$pid, $tag($t), $y, (string) $y, $a]); }
$pdo->exec("INSERT INTO families(id, partner1_id, partner2_id) VALUES(1, 4, 1)"); $pdo->exec("INSERT INTO family_children(family_id, child_id) VALUES(1, 5)");
$pdo->prepare("INSERT INTO events(scope, family_id, event_type_id, year, date_text) VALUES('family', 1, ?, 1905, '1905')")->execute([$tag('MARR')]);
$pdo->exec("INSERT INTO census_records(id, year, address) VALUES(1, 1911, '12 rue des Lilas')");
$pdo->exec("INSERT INTO census_members(census_id, person_id, display_name) VALUES(1, 4, 'Paul VALOMBRE'), (1, NULL, 'Antoine DURAND')");
$pdo->exec("INSERT INTO places(id, name, country, latitude, longitude) VALUES(7, 'VALOMBRE-sur-Saône', 'France', 46.38419, 4.8756)");
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)"); $m = [];
// une photo de noce : à gauche foncé, à droite clair, un texte (inversé si on retourne)
$im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 200, 180, 160)); imagefilledrectangle($im, 0, 0, 99, 199, imagecolorallocate($im, 40, 30, 20)); imagestring($im, 5, 120, 90, 'VALOMBRE', imagecolorallocate($im, 0, 0, 0));
imagepng($im, MEDIA_DIR . '/noce.png'); $ins->execute(['Noce LACOMBE-VALOMBRE', 'noce.png', 'noce.png']); $m['noce'] = (int) $pdo->lastInsertId();
// une photo couleur délavée (tout entre 110 et 150, rouge)
$im = imagecreatetruecolor(200, 150); imagefill($im, 0, 0, imagecolorallocate($im, 150, 120, 110)); imagefilledrectangle($im, 50, 40, 150, 110, imagecolorallocate($im, 130, 115, 112));
imagepng($im, MEDIA_DIR . '/fanee.png'); $ins->execute(['Le chien de la ferme MAZAUD', 'fanee.png', 'fanee.png']); $m['fanee'] = (int) $pdo->lastInsertId();
$im = imagecreatetruecolor(200, 150); imagefill($im, 0, 0, imagecolorallocate($im, 90, 120, 160)); imagepng($im, MEDIA_DIR . '/chien2.png'); $ins->execute(['Le chien, plus tard', 'chien2.png', 'chien2.png']); $m['chien2'] = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h) VALUES(?, 1, 10, 10, 20, 30)")->execute([$m['noce']]);
echo json_encode(['m' => $m]);`));
    out.seed = seed;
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
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoPlus?._plus9 && window.LCNDA_EXT?.enquetePhotoPlus?._plus8 && window.LCNDA_EP_CORE9 && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const api = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const Q = 'dialog.ep9-dlg[open]';
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));
        const clearToasts = () => p.evaluate(() => document.querySelectorAll('.toast, [class*="toast"]').forEach(t => { if (t.querySelector('button')) t.remove(); }));
        const undoClick = async () => { await sleep(150); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(800); return ok; };
        const clues = async id => (await api('get', { id })).inquiry.clues;
        const q = await post('create', { media_ids: [seed.m.noce, seed.m.fanee, seed.m.chien2], title: 'La noce à VALOMBRE' });
        const ID = q.id;
        await post('conclusion', { id: ID, conclusion: { place: { place_id: 7, certainty: 'probable' } } });
        // la fenêtre de dates : 1870-1875 (Jeanne, née en 1880, n'est pas encore née)
        await post('clue_save', { inquiry_id: ID, kind: 'date', text: 'Tirage sur carton du studio', certainty: 'probable', date_from: 1870, date_to: 1875 });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), ID); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(400);
        const curApi = 'window.LCNDA_EXT.enquetePhoto.current.api()';
        const openAide = async k => { await closeAll(); await p.evaluate(([key, a]) => window.LCNDA_EXT.enquetePhotoAides.open(key, eval(a)), [k, curApi]); await p.waitForSelector(Q, { timeout: 8000 }); await sleep(250); };
        const reload = () => p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.reload());
        const lastClue = async (pred) => (await clues(ID)).filter(pred).pop() || null;
        const pick = c => c && { text: c.text, cert: c.certainty, kind: c.kind, from: c.date_from, to: c.date_to, url: c.url, data: c.data, images: Object.keys(c.images || {}).length };

        /* la grille : chaque aide dans son groupe, aucun groupe ni aucune aide en double */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'aides'; t.renderSide(); });
        out.grid = await p.evaluate(() => { const r = {}, heads = [...document.querySelectorAll('dialog.ep-dlg .ep-ah')].map(h => h.textContent);
            document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]').forEach(b => { r[b.dataset.epAidek] = b.closest('.ep-agrid').previousElementSibling.textContent; });
            return { r, dupHeads: heads.filter((h, i) => heads.indexOf(h) !== i), count: [...document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]')].map(b => b.dataset.epAidek).filter((k, i, a) => a.indexOf(k) !== i) }; });
        // ouverte depuis la grille
        await p.click('dialog.ep-dlg [data-ep-aidek="piece9"]'); await p.waitForSelector(`${Q} [data-p9coin]`); out.fromGrid = await p.textContent(`${Q} .ep9-list`);

        /* 1. 🪙 pièces : un type (euro) puis ↶ ; l'année lue */
        await p.click(`${Q} [data-p9coin="euro"]`); await sleep(600);
        out.coin = { c: pick(await lastClue(c => c.data?.coin === 'euro')), undo: await undoClick() }; out.coin.after = (await clues(ID)).filter(c => c.data?.coin === 'euro').length;
        await openAide('piece9'); await p.fill(`${Q} [name=year]`, '1921'); await p.click(`${Q} [data-p9cy]`); await sleep(600); out.coin.year = pick(await lastClue(c => c.data?.coin === 'year'));
        await clearToasts();

        /* 2. 📅 calendrier : mars, 1er = lundi, 1900-1930 */
        await openAide('calendrier'); await p.selectOption(`${Q} [name=gm]`, '3'); await p.selectOption(`${Q} [name=gd]`, '0'); await p.fill(`${Q} [name=wfrom]`, '1900'); await p.fill(`${Q} [name=wto]`, '1930'); await sleep(100);
        out.cal = { text: await p.textContent(`${Q} [data-p9cal]`) }; await p.click(`${Q} [data-p9cgrid]`); await sleep(600); out.cal.c = pick(await lastClue(c => c.data?.calendar?.years));
        await clearToasts();

        /* 3. 🔌 fils : la fourchette nationale */
        await openAide('fils'); await sleep(500); out.wires = { box: await p.locator(`${Q} [data-p9w]`).count() }; await p.click(`${Q} [data-p9wn="elec"]`); await sleep(600); out.wires.c = pick(await lastClue(c => c.data?.wires === 'elec'));
        await clearToasts();

        /* 4. 🔁 à l'endroit : la copie retournée, ajoutée puis ↶ ; le procédé */
        await p.evaluate(m => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.cur = t.images.findIndex(i => i.media_id === m); }, seed.m.noce);
        await openAide('endroit'); await p.waitForFunction(s => document.querySelector(`${s} [data-p9out]`)?.dataset.done === '1', Q, { timeout: 8000 });
        out.mirror = await p.evaluate(s => { const a = document.querySelector(`${s} [data-p9in]`).getContext('2d').getImageData(5, 100, 1, 1).data, b = document.querySelector(`${s} [data-p9out]`), d = b.getContext('2d').getImageData(b.width - 6, 100, 1, 1).data; return { inLeft: a[0], outRight: d[0] }; }, Q);
        const n0 = (await api('get', { id: ID })).inquiry.images.length;
        await p.click(`${Q} [data-p9add]`); await sleep(1500); out.mirror.added = (await api('get', { id: ID })).inquiry.images.length - n0;
        out.mirror.undo = await undoClick(); out.mirror.afterUndo = (await api('get', { id: ID })).inquiry.images.length - n0; await reload(); await clearToasts();
        await openAide('endroit'); await p.click(`${Q} [data-p9proc="ferrotype"]`); await sleep(600); out.mirror.c = pick(await lastClue(c => c.data?.mirror === 'ferrotype'));
        await clearToasts();

        /* 5. 💒 noce : une place, un nom de l'arbre */
        await openAide('mariage'); await p.click(`${Q} [data-p9slot="parents_mariee"]`); await sleep(100);
        out.wed = { slot: await p.textContent(`${Q} [data-p9slotout]`), names: await p.evaluate(s => [...document.querySelectorAll(`${s} [name=who] option`)].map(o => o.textContent), Q) };
        await p.selectOption(`${Q} [name=who]`, '4'); await p.click(`${Q} [data-p9wed]`); await sleep(600); out.wed.c = pick(await lastClue(c => c.data?.wedding));
        await clearToasts();

        /* 6. 🐕 le même animal : deux images, un chien */
        await openAide('animal'); await sleep(100); out.animal = { text: await p.textContent(`${Q} [data-p9aout]`) }; await p.click(`${Q} [data-p9akeep]`); await sleep(600); out.animal.c = pick(await lastClue(c => c.data?.animal));
        await clearToasts();

        /* 7. 🔀 l'ordre : une contrainte C avant A, incohérence signalée, ordre proposé, enregistré */
        await openAide('ordre9'); const ims = (await api('get', { id: ID })).inquiry.images.map(i => i.id);
        await p.selectOption(`${Q} [name=ca]`, String(ims[2])); await p.selectOption(`${Q} [name=cb]`, String(ims[0])); await p.fill(`${Q} [name=cwhy]`, 'le chien a vieilli'); await p.click(`${Q} [data-p9cadd]`); await sleep(500);
        out.order = { issues: await p.locator(`${Q} [data-p9issues] li`).count(), bad: await p.locator(`${Q} li.is-bad`).count() };
        await p.click(`${Q} [data-p9osug]`); await sleep(600);
        out.order.ok = await p.locator(`${Q} [data-p9ok]`).count(); const st = (await api('get', { id: ID })).inquiry.settings;
        out.order.saved = { album: st.albumOrder, cons: (st.order9 || []).length, first: (st.albumOrder || []).indexOf(ims[2]) > -1 && st.albumOrder.indexOf(ims[2]) < st.albumOrder.indexOf(ims[0]) };
        await p.click(`${Q} [data-p9okeep]`); await sleep(600); out.order.c = pick(await lastClue(c => c.data?.order9));
        await clearToasts();

        /* 8. 📐 format : 6,3 × 10,4 → carte de visite */
        await openAide('format'); await p.fill(`${Q} [name=w]`, '6,4'); await p.fill(`${Q} [name=h]`, '10,3'); await sleep(100);
        out.format = { first: await p.getAttribute(`${Q} [data-p9fk]`, 'data-p9fk') }; await p.click(`${Q} [data-p9fkeep="0"]`); await sleep(600); out.format.c = pick(await lastClue(c => c.data?.format));
        await clearToasts();

        /* 9. 🎞 codes au bord du film */
        await openAide('codebord'); await p.click(`${Q} [data-p9es="▲"]`); await p.fill(`${Q} [name=ref]`, '1952'); await p.fill(`${Q} [name=wfrom]`, '1925'); await p.fill(`${Q} [name=wto]`, '1975'); await sleep(100);
        out.edge = { text: await p.textContent(`${Q} [data-p9eout]`) }; await p.click(`${Q} [data-p9ekeep]`); await sleep(600); out.edge.c = pick(await lastClue(c => c.data?.edge?.years));
        await clearToasts();

        /* 10. 🖼 bords : crantés + marge blanche */
        await openAide('bords'); await p.check(`${Q} [data-p9b="crantes"]`); await p.check(`${Q} [data-p9b="marge"]`); await sleep(100);
        out.borders = { text: await p.textContent(`${Q} [data-p9bout]`) }; await p.click(`${Q} [data-p9bkeep]`); await sleep(600); out.borders.c = pick(await lastClue(c => c.data?.borders && c.data.borders[0] !== 'date'));
        await clearToasts();

        /* 11. 🎨 raviver : la copie est plus contrastée, l'originale ne change pas */
        await p.evaluate(m => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.cur = t.images.findIndex(i => i.media_id === m); }, seed.m.fanee);
        await openAide('raviver'); await p.waitForFunction(s => document.querySelector(`${s} [data-p9out]`)?.dataset.done === '1', Q, { timeout: 8000 });
        out.revive = await p.evaluate(s => { const g = c => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let lo = 255, hi = 0; for (let i = 0; i < d.length; i += 4) { lo = Math.min(lo, d[i + 1]); hi = Math.max(hi, d[i + 1]); } return hi - lo; };
            return { before: g(document.querySelector(`${s} [data-p9in]`)), after: g(document.querySelector(`${s} [data-p9out]`)) }; }, Q);
        const dl = p.waitForEvent('download', { timeout: 6000 }).catch(() => null); await p.click(`${Q} [data-p9png]`); out.revive.png = (await dl)?.suggestedFilename() || '';

        /* 12. ⚠ impossibilités : Jeanne (née en 1880) pas encore née en 1870-1875 */
        await openAide('impossible'); await sleep(300); out.imp = { bad: await p.locator(`${Q} [data-p9bad] li`).count(), text: await p.textContent(`${Q} [data-p9iout]`) };
        await p.click(`${Q} [data-p9ikeep="0"]`); await sleep(600); out.imp.c = pick(await lastClue(c => c.data?.impossible));
        await clearToasts();

        /* 13. 🎙 témoignage : un fichier son attaché, puis ↶ (indice et fichier retirés) */
        await openAide('temoin'); const wf = path.join(tmp, 'tante.wav'); fs.writeFileSync(wf, wav(1));
        await p.fill(`${Q} [name=who]`, 'Tante Jeanne LACOMBE'); await p.setInputFiles(`${Q} [data-p9vfile]`, wf); await sleep(200);
        await p.click(`${Q} [data-p9vkeep]`); await p.waitForSelector(`${Q} [data-p9v] audio`, { timeout: 8000 });
        const vc = await lastClue(c => c.data?.voice); out.voice = { c: pick(vc), file: vc ? fs.existsSync(path.join(mediaDir, vc.data.voice.filename)) : false, audio: await p.getAttribute(`${Q} [data-p9v] audio`, 'src') };
        out.voice.undo = await undoClick(); out.voice.afterClue = (await clues(ID)).filter(c => c.data?.voice).length; out.voice.afterFile = vc ? fs.existsSync(path.join(mediaDir, vc.data.voice.filename)) : null;
        await clearToasts();

        /* 14. 🧭 latitude : 45°, 21 juin → midi 68,5° N ou 21,5° S */
        await openAide('latitude'); await p.fill(`${Q} [name=h]`, '45'); await p.fill(`${Q} [name=d]`, '21'); await p.selectOption(`${Q} [name=m]`, '6'); await sleep(100);
        out.lat = { text: await p.textContent(`${Q} [data-p9lout]`) }; await p.click(`${Q} [data-p9lkeep]`); await sleep(600); out.lat.c = pick(await lastClue(c => c.data?.lat9));
        await clearToasts();

        /* 15. 🛩 photos aériennes : le lien IGN sur le lieu (coordonnées), l'indice */
        await openAide('aerien'); out.aerial = { link: await p.getAttribute(`${Q} [data-p9glink] a`, 'href') }; await p.click(`${Q} [data-p9gkeep]`); await sleep(600); out.aerial.c = pick(await lastClue(c => c.data?.aerial));
        await clearToasts();

        /* 16. 💥 flash au magnésium */
        await openAide('flash'); await p.click(`${Q} [data-p9fl="magnesium"]`); await sleep(600); out.flash = pick(await lastClue(c => c.data?.light === 'magnesium'));
        await clearToasts();

        /* 17. 🌊 crue ou neige : les repères près du lieu, les hivers terribles */
        await openAide('crue'); await p.waitForSelector(`${Q} [data-p9x], ${Q} .empty-line, ${Q} [class*=empty]`, { timeout: 10000 }); await sleep(200);
        out.ext = { floods: await p.locator(`${Q} [data-p9x="crue"] li`).count(), winters: await p.locator(`${Q} [data-p9x="hiver"] li`).count(), text: (await p.textContent(`${Q} [data-p9xout]`)).slice(0, 300) };
        await p.click(`${Q} [data-p9x="crue"] [data-p9xk]`); await sleep(600); out.ext.c = pick(await lastClue(c => c.data?.extreme));
        await clearToasts();

        /* 18. 💍 alliance : mariage de Jeanne en 1905 */
        await openAide('alliance'); out.ring = { text: await p.textContent(`${Q} [data-p9rout]`) }; await p.click(`${Q} [data-p9rkeep]`); await sleep(600); out.ring.c = pick(await lastClue(c => c.data?.ring));
        await clearToasts();

        /* 19. 👶 bébé : Marie, née en 1906 */
        await openAide('bebe'); out.baby = { text: await p.textContent(`${Q} [data-p9yout]`) }; await p.click(`${Q} [data-p9yk="0"]`); await sleep(600); out.baby.c = pick(await lastClue(c => c.data?.baby));
        await clearToasts();

        /* 20. 🏠 maison : au 12 rue des Lilas */
        await openAide('maison9'); await p.fill(`${Q} [name=num]`, '12'); await p.fill(`${Q} [name=street]`, 'rue des Lilas'); await p.click(`${Q} [data-p9hgo]`); await p.waitForSelector(`${Q} [data-p9hlist]`, { timeout: 8000 });
        out.house = { names: await p.evaluate(s => [...document.querySelectorAll(`${s} [data-p9hlist] li b`)].map(b => b.textContent), Q) }; await p.click(`${Q} [data-p9hkeep]`); await sleep(600); out.house.c = pick(await lastClue(c => c.data?.house));
        await closeAll(); await clearToasts();
        out.peopleApi = await api('p9_people', { id: ID });
        out.extApi = await api('p9_extremes', { place_id: 7 });
        await shot('ep9-1280.png');

        /* le serveur en consultation : ni vivant ni confidentiel */
        fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-01-01' }));
        out.kiosk = { house: await api('p9_house', { num: '12', street: 'rue des Lilas' }), people: await api('p9_people', { id: ID }) };
        out.kiosk.write = await post('p9_voice_save', { id: ID, audio: 'data:audio/wav;base64,' + wav(1).toString('base64') }).then(() => 'ok', e => String(e.message || e));
        fs.unlinkSync(path.join(dir, 'consultation.json'));

        /* 390 px, clair et sombre : rien ne déborde */
        await p.setViewportSize({ width: 390, height: 844 }); out.narrow = {};
        for (const theme of ['light', 'dark']) {
            await p.emulateMedia({ colorScheme: theme }); await sleep(120);
            await p.evaluate(th => { const r = document.documentElement; if (th === 'dark') { window.__ep9Style = r.getAttribute('style') || ''; r.removeAttribute('style'); } r.dataset.theme = th; }, theme);
            out.narrow[theme] = {};
            for (const k of KEYS) {
                await openAide(k); await sleep(['endroit', 'raviver', 'crue', 'impossible', 'alliance', 'bebe', 'mariage'].includes(k) ? 700 : 100);
                out.narrow[theme][k] = await p.evaluate(s => { const d = document.querySelector(s), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5);
                    return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad, bg: window.getComputedStyle(d).backgroundColor }; }, Q);
                await shot(`ep9-390-${theme}-${k}.png`);
            }
            await closeAll();
        }
        await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const r = document.documentElement; r.dataset.theme = 'light'; if (window.__ep9Style) r.setAttribute('style', window.__ep9Style); });
        await p.setViewportSize({ width: 1280, height: 900 });

        /* consultation (page) : on lit tout ; aucun bouton qui écrit ; aucune requête d'écriture ; rien vers Internet */
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        const k0 = reqs.length; out.ro = {};
        for (const k of KEYS) {
            await openAide(k); await sleep(['crue', 'impossible', 'alliance', 'bebe', 'mariage', 'endroit', 'raviver'].includes(k) ? 700 : 150);
            out.ro[k] = await p.evaluate(s => ({ write: document.querySelectorAll(`${s} [data-p9coin], ${s} [data-p9cy], ${s} [data-p9cdate], ${s} [data-p9cgrid], ${s} [data-p9wn], ${s} [data-p9wh], ${s} [data-p9add], ${s} [data-p9proc], ${s} [data-p9wed], ${s} [data-p9akeep], ${s} [data-p9cadd], ${s} [data-p9osug], ${s} [data-p9okeep], ${s} [data-p9up], ${s} [data-p9fkeep], ${s} [data-p9ekeep], ${s} [data-p9et], ${s} [data-p9bkeep], ${s} [data-p9bdate], ${s} [data-p9ikeep], ${s} [data-p9vrec], ${s} [data-p9vkeep], ${s} [data-p9vfile], ${s} [data-p9lkeep], ${s} [data-p9gkeep], ${s} [data-p9fl], ${s} [data-p9xk], ${s} [data-p9rkeep], ${s} [data-p9yk], ${s} [data-p9hkeep], ${s} [name=p9c]`).length,
                submit: document.querySelector(`${s} .modal-actions [type=submit]`)?.textContent.trim(), ign: document.querySelectorAll(`${s} a[href*="ign.fr"]`).length }), Q);
            if (k === 'calendrier') { await p.selectOption(`${Q} [name=gm]`, '3'); await p.selectOption(`${Q} [name=gd]`, '0'); await p.fill(`${Q} [name=wfrom]`, '1900'); await p.fill(`${Q} [name=wto]`, '1930'); await sleep(80); out.ro.calReads = /1909/.test(await p.textContent(`${Q} [data-p9cal]`)); }
            if (k === 'temoin') out.ro.voiceList = await p.locator(`${Q} [data-p9vlist]`).count();
        }
        await closeAll();
        out.ro.posts = reqs.slice(k0).filter(r => r.method === 'POST').map(r => r.url + ' ' + r.body);
        out.ro.ext = reqs.slice(k0).filter(r => !r.url.startsWith(base) && !/^https:\/\/tile\.openstreetmap\.org\//.test(r.url) && !r.url.startsWith('blob:') && !r.url.startsWith('data:')).map(r => r.url);
        out.allExt = reqs.filter(r => !r.url.startsWith(base) && !r.url.startsWith('blob:') && !r.url.startsWith('data:') && !/^https:\/\/tile\.openstreetmap\.org\//.test(r.url)).map(r => r.url);
        await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const M = loadModule();

    await t('🪙 pièces : chaque type a un « pas avant » et sa page ↗ ; 📅 calendrier : jour de la semaine, années où un mois commence tel jour (février de 29 jours)', () => {
        assert.ok(K.COINS.length >= 5 && K.COINS.every(c => c.from && /^https:\/\/fr\.wikipedia\.org\/wiki\//.test(c.url)));
        assert.equal(K.COINS.find(c => c.k === 'euro').from, 2002); assert.equal(K.COINS.find(c => c.k === 'nf').from, 1960);
        assert.equal(K.weekdayOf(2026, 12, 11), 4); assert.equal(K.weekdayOf(1900, 1, 1), 0);
        assert.deepEqual(K.calendarYears(3, 0, 1900, 1930), [1909, 1915, 1920, 1926]);
        assert.deepEqual(K.calendarYears(2, K.weekdayOf(1904, 2, 1), 1900, 1930, { days: 29 }), [1904]); assert.deepEqual(K.calendarYears(13, 0, 1900, 1930), []);
    });
    await t('🔌 fils : fourchettes nationales sourcées ; ce que l’app sait de la commune (électricité, téléphone) ; 🔁 miroir : la copie retournée, l’originale intacte', () => {
        assert.equal(K.WIRES.elec.from, 1880); assert.ok(K.WIRES.tel.url.includes('wikipedia'));
        const h = K.wireHints([{ title: 'Arrivée de l’électricité à VALOMBRE', from: 1912 }, { title: 'Le téléphone à la poste', from: 1905 }, { title: 'Foire', from: 1900 }], 'elec');
        assert.deepEqual(h.map(x => x.from), [1912]); assert.equal(K.wireHints([{ title: 'Cabine téléphonique', from: 1930 }], 'tel').length, 1);
        const px = new Uint8ClampedArray([1, 2, 3, 255, 9, 8, 7, 255]), copy = [...px]; assert.deepEqual([...K.flipH(px, 2, 1)], [9, 8, 7, 255, 1, 2, 3, 255]); assert.deepEqual([...px], copy);
        assert.ok(K.MIRROR_PROCESSES.every(p => p.from >= 1839 && p.url));
    });
    await t('💒 noce : les places habituelles (mariés au centre, parents, témoins, enfants devant) ; 🐕 animal : écart ≤ durée de vie, fenêtre des autres photos, conflit', () => {
        const k = K.WEDDING_SLOTS.map(s => s.k); ['mariee', 'marie', 'parents_mariee', 'parents_marie', 'temoins', 'enfants'].forEach(x => assert.ok(k.includes(x), x));
        assert.ok(K.WEDDING_SLOTS.find(s => s.k === 'enfants').y > K.WEDDING_SLOTS.find(s => s.k === 'mariee').y);
        assert.deepEqual(K.animalWindow(13, []), { gap: 13, from: null, to: null });
        assert.deepEqual(K.animalWindow(13, [{ from: 1920, to: 1922 }]), { gap: 13, from: 1909, to: 1933, conflict: false });
        assert.equal(K.animalWindow(13, [{ from: 1900, to: 1900 }, { from: 1930, to: 1930 }]).conflict, true);
    });
    await t('🔀 ordre : contraintes + fenêtres de dates ; ordre proposé (Kahn) ; incohérences ; boucle signalée', () => {
        const W0 = { a: { from: 1950, to: 1955 }, b: { from: 1900, to: 1910 } };
        assert.deepEqual(K.orderSuggest(['a', 'b', 'c'], [{ a: 'c', b: 'b' }], W0).order, ['c', 'b', 'a']);
        assert.deepEqual(K.orderIssues(['a', 'b', 'c'], [{ a: 'c', b: 'b' }], W0).map(c => `${c.a}<${c.b}${c.auto ? '*' : ''}`).sort(), ['b<a*', 'c<b']);
        const cyc = K.orderSuggest(['x', 'y'], [{ a: 'x', b: 'y' }, { a: 'y', b: 'x' }]); assert.deepEqual(cyc.cycle.sort(), ['x', 'y']);
        assert.deepEqual(K.orderIssues(['c', 'b', 'a'], [{ a: 'c', b: 'b' }], W0), []);
    });
    await t('📐 format : 6,4 × 10,3 → carte de visite ; 10,8 × 16,5 → cabinet ; rien de connu → [] ; 🎞 codes du film : années tous les 20 ans ; 🖼 bords : fenêtre commune, conflit', () => {
        assert.equal(K.printFormat(10.3, 6.4)[0].k, 'cdv'); assert.equal(K.printFormat(16.5, 10.8)[0].k, 'cabinet'); assert.deepEqual(K.printFormat(30, 40), []);
        assert.ok(K.PRINT_FORMATS.every(f => f.url && f.w <= f.h));
        assert.deepEqual(K.edgeYears(1952, 1925, 1975), [1932, 1952, 1972]); assert.deepEqual(K.edgeYears(1952), [1892, 1912, 1932, 1952, 1972, 1992]); assert.deepEqual(K.edgeYears('x'), []);
        assert.ok(!/kodak|fuji|agfa|ilford/i.test(JSON.stringify([K.EDGE_SYMBOLS, K.EDGE_TEXTS])), 'sans marque');
        assert.deepEqual(K.bordersWindow(['crantes', 'marge']), { from: 1930, to: 1970, conflict: false }); assert.equal(K.bordersWindow(['carton', 'sansmarge']).conflict, true); assert.equal(K.bordersWindow([]), null);
    });
    await t('🎨 raviver : chaque canal étiré (plus de contraste), alpha gardé, l’originale intacte ; ⚠ impossibilités : pas encore né, déjà mort', () => {
        const px = new Uint8ClampedArray([110, 120, 130, 200, 150, 140, 135, 255]), copy = [...px], r = K.autoLevels(px, { clip: 0, sat: 1 });
        assert.deepEqual([r.px[0], r.px[4]], [0, 255]); assert.equal(r.px[3], 200); assert.deepEqual([...px], copy);
        const P = [{ id: 1, name: 'Jeanne LACOMBE', birth: 1880, death: 1950 }, { id: 3, name: 'Louis MAZAUD', birth: 1800, death: 1860 }, { id: 4, name: 'Paul', birth: 1850, death: 1920 }];
        assert.deepEqual(K.impossibles(P, 1870, 1875).map(x => [x.id, x.k]), [[1, 'unborn'], [3, 'dead']]); assert.deepEqual(K.impossibles(P, null, null), []);
    });
    await t('🧭 l’ombre → latitude (midi, bande, heure connue) ; 🛩 lien IGN avec les coordonnées ; 💥 flash ; 💍 alliance ; 👶 bébé, grossesse ; 🏠 adresses', () => {
        const r = K.latFromShadow(45, 6, 21); assert.deepEqual(r.noon, [68.5, -21.5]); assert.deepEqual(r.band, [-21.5, 68.5]); assert.equal(K.latFromShadow(95, 6, 21), null);
        const e = K.latFromShadow(30, 3, 21, 9); assert.ok(e.exact.some(x => Math.abs(x - 46) < 3), JSON.stringify(e)); // équinoxe, 9 h du soleil, 30° → ≈ 45° N
        assert.match(K.ignUrl(46.38419, 4.8756), /^https:\/\/remonterletemps\.ign\.fr\/comparer\?lon=4\.87560&lat=46\.38419&z=16/); assert.equal(K.ignUrl('x', 2), '');
        assert.equal(K.FLASH.find(f => f.k === 'magnesium').from, 1887); assert.equal(K.FLASH.find(f => f.k === 'ampoule').from, 1929);
        assert.deepEqual(K.ringWindow(1905, true), { from: 1905, to: null }); assert.deepEqual(K.ringWindow(1905, false), { from: null, to: 1905 }); assert.equal(K.ringWindow(null, true), null);
        const b = K.babyMatches([{ name: 'Marie', year: 1906 }, { name: 'Jean', year: 1930 }], 'bebe', 1905, 1910); assert.deepEqual(b.map(x => [x.name, x.from, x.to, x.inWin]), [['Marie', 1906, 1908, true], ['Jean', 1930, 1932, false]]);
        assert.deepEqual(K.babyMatches([{ name: 'Marie', year: 1906 }], 'grossesse').map(x => [x.from, x.to]), [[1905, 1906]]);
        assert.deepEqual(K.parseAddress('12 bis, rue des Lilas'), { num: '12 bis', street: 'rue des lilas', key: 'lilas' });
        assert.equal(K.sameAddress('12 rue des Lilas', '12, Rue des Lilas'), true); assert.equal(K.sameAddress('12 rue des Lilas', '14 rue des Lilas'), false); assert.equal(K.sameAddress('12 rue des Lilas', '12 rue des Roses'), false);
    });
    await t('le module : 20 aides, chacune lisible en consultation, rangées dans des groupes qui existent déjà ; boutons des questions guidées', () => {
        assert.deepEqual(Object.keys(M.OPEN).sort(), [...KEYS].sort()); assert.deepEqual([...M.READONLY].sort(), [...KEYS].sort());
        const groups = Object.fromEntries(M.AIDES.flatMap(([g, l]) => l.map(([k]) => [k, g])));
        for (const k of KEYS) assert.equal(groups[k], GROUP[k], k);
        const all = src('assets/js/heritage-enquete-photo-aides.js') + src('assets/js/heritage-enquete-photo-plus.js');
        for (const g of new Set(Object.values(groups))) assert.ok(all.includes(`['${g}', [`), `groupe existant : ${g}`);
        const existing = [...all.matchAll(/\['([a-z0-9:_]+)', '[^']+', '[^']+'\]/g)].map(m => m[1]); for (const k of KEYS) assert.ok(!existing.includes(k), `clé déjà prise : ${k}`);
        assert.match(src(MOD), /stepButtons/); assert.match(src(MOD), /data-ep-aide="\$\{key\}"/);
    });
    await t('rien ne part : pas de fetch ni d’IA ; seuls liens : Wikipédia, IGN, et ceux des données livrées ; jamais de visages ni de propriétaire de plaque ; serveur sans Internet', () => {
        const m = src(MOD), core = src('assets/js/app-enquete-photo-core9.js'), php = src('lib/enquete_photo_plus9.php');
        assert.doesNotMatch(m + core, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|navigator\.geolocation|ollama|openai|anthropic|faceapi|visages?\(/i);
        const hosts = new Set([...(m + core).matchAll(/https?:\/\/([^/\s'"`)]+)/g)].map(x => x[1])); assert.deepEqual([...hosts].sort(), ['en.wikipedia.org', 'fr.wikipedia.org', 'remonterletemps.ign.fr']);
        assert.doesNotMatch(php, /curl_|file_get_contents\(\s*['"]http|ai_ask|ollama/i); assert.doesNotMatch(m.replace(/^\s*\/?\*.*$/gm, '') + php, /propriétaire|\bsiv\b|immatricul|histovec/i);
        assert.match(php, /ep_kiosk\(\) && \$p\['private'\]/); assert.match(php, /\$kiosk && \(\$p\['private'\] \|\| \$p\['death'\] === null\)/);
        assert.doesNotMatch(m + core + php, /\b(DUPONT|MARTIN|BERNARD)\b/);
    });
    await t('chargé par l’app : index.php (core9 puis plus9, après plus8 ; ?v=), la CSS (coins carrés, sombre) ; le serveur branché (ops p9_)', () => {
        const idx = src('index.php'), a = idx.indexOf('heritage-enquete-photo-plus8.js?v='), b = idx.indexOf('app-enquete-photo-core9.js?v='), c = idx.indexOf('heritage-enquete-photo-plus9.js?v=');
        assert.ok(a > 0 && b > a && c > b, `${a} ${b} ${c}`); assert.match(idx, /enquete-photo-plus9\.css\?v=\d+/);
        const css = src('assets/css/enquete-photo-plus9.css'); assert.match(css, /data-theme="dark"/); assert.doesNotMatch(css, /border-radius:\s*[1-9]/);
        const ep = src('lib/enquete_photo.php'); assert.match(ep, /enquete_photo_plus9\.php/); assert.match(ep, /str_starts_with\(\$op, 'p9_'\)\) \{ json_response\(ep9_dispatch_get/); assert.match(ep, /'p9_voice_save', 'p9_voice_delete' => ep9_dispatch_write/);
    });
    await t('textes traduits dans les 7 premières langues (module, groupes, faits affichés) ; TSV à 8 colonnes, mêmes {…}', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        const shown = new Set([...K.COINS, ...K.MIRROR_PROCESSES, ...K.ANIMALS, ...K.PRINT_FORMATS, ...K.EDGE_TEXTS, ...K.BORDERS, ...K.FLASH, ...Object.values(K.WIRES)].map(x => x.n));
        K.WEDDING_SLOTS.forEach(s => { shown.add(s.n); shown.add(s.hint); }); M.AIDES.forEach(([g, l]) => { shown.add(g); l.forEach(x => shown.add(x[2])); });
        const f = path.join(appRoot, MOD), lits = [...src(MOD).matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)].map(x => x[1]);
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [];
            X.tCalls(f).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && !has(dict, x.text)) miss.push(`${x.line} ${x.text}`); });
            lits.forEach(s => { if (!has(dict, s)) miss.push(`T « ${s} »`); });
            shown.forEach(s => { if (!has(dict, s)) miss.push(`« ${s} »`); });
            assert.deepEqual([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/enquete-photo-plus9.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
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
            await t('la grille : les 20 aides dans leur groupe, aucun groupe ni aucune aide en double ; ouverte depuis la grille', () => {
                for (const [k, g] of Object.entries(GROUP)) assert.equal(out.grid.r[k], g, `${k} : ${out.grid.r[k]}`);
                assert.deepEqual(out.grid.dupHeads, []); assert.deepEqual(out.grid.count, []); assert.match(out.fromGrid, /euros/);
            });
            await t('1 🪙 pièces : « Pièces ou billets en euros » pas avant 2002, Supposé, source ↗, ↶ le retire ; l’année lue → pas avant 1921', () => {
                sup(out.coin.c, 'objet'); assert.equal(out.coin.c.from, 2002); assert.match(out.coin.c.url, /wikipedia/); assert.equal(out.coin.undo, true); assert.equal(out.coin.after, 0);
                sup(out.coin.year); assert.equal(out.coin.year.from, 1921);
            });
            await t('2 📅 calendrier : mars commence un lundi en 1909, 1915, 1920, 1926 → indice 1909–1926', () => { assert.match(out.cal.text, /1909, 1915, 1920, 1926/); sup(out.cal.c, 'date'); assert.deepEqual([out.cal.c.from, out.cal.c.to], [1909, 1926]); });
            await t('3 🔌 fils : électricité et téléphone ; pas avant 1880 (France), source ↗', () => { assert.equal(out.wires.box, 2); sup(out.wires.c, 'objet'); assert.equal(out.wires.c.from, 1880); assert.match(out.wires.c.url, /wikipedia/); });
            await t('4 🔁 à l’endroit : la copie est retournée (le foncé passe à droite), ajoutée puis ↶ ; procédé ferrotype pas avant 1856', () => {
                assert.ok(out.mirror.inLeft < 80 && out.mirror.outRight < 80, JSON.stringify(out.mirror)); assert.equal(out.mirror.added, 1); assert.equal(out.mirror.undo, true); assert.equal(out.mirror.afterUndo, 0);
                sup(out.mirror.c, 'support'); assert.equal(out.mirror.c.from, 1856);
            });
            await t('5 💒 noce : place « parents de la mariée » expliquée ; les proches de l’arbre proposés (Paul VALOMBRE, le conjoint) ; indice', () => {
                assert.match(out.wed.slot, /parents de la mariée/i); assert.ok(out.wed.names.some(n => /Paul VALOMBRE/.test(n)), JSON.stringify(out.wed.names)); assert.ok(!out.wed.names.some(n => /MAZAUD|DURAND/.test(n)));
                sup(out.wed.c, 'gens'); assert.equal(out.wed.c.data.wedding.role, 'parents_mariee'); assert.equal(out.wed.c.data.person_id, 4);
            });
            await t('6 🐕 le même animal : deux photos à moins de 13 ans d’écart ; l’indice relie les deux images', () => { assert.match(out.animal.text, /13 ans/); sup(out.animal.c, 'objet'); assert.equal(out.animal.c.images, 2); assert.equal(out.animal.c.data.animal.life, 13); });
            await t('7 🔀 ordre : la contrainte notée crée une incohérence signalée ; l’ordre proposé la respecte ; ordre et contraintes enregistrés ; indice', () => {
                assert.ok(out.order.issues >= 1 && out.order.bad >= 2, JSON.stringify(out.order)); assert.equal(out.order.ok, 1, JSON.stringify(out.order)); assert.equal(out.order.saved.cons, 1, JSON.stringify(out.order)); assert.equal(out.order.saved.first, true, JSON.stringify(out.order));
                sup(out.order.c, 'date'); assert.match(out.order.c.text, /→/);
            });
            await t('8 📐 format : 6,4 × 10,3 cm → carte de visite (pas avant 1854)', () => { assert.equal(out.format.first, 'cdv'); sup(out.format.c, 'support'); assert.equal(out.format.c.from, 1854); });
            await t('9 🎞 codes du film : ▲ de 1952 → 1932, 1952, 1972 ; indice', () => { assert.match(out.edge.text, /1932, 1952, 1972/); sup(out.edge.c, 'support'); assert.deepEqual([out.edge.c.from, out.edge.c.to], [1932, 1972]); });
            await t('10 🖼 bords : crantés + marge → 1930–1970 ; indice', () => { assert.match(out.borders.text, /1930–1970/); sup(out.borders.c, 'support'); assert.deepEqual([out.borders.c.from, out.borders.c.to], [1930, 1970]); });
            await t('11 🎨 raviver : plus de contraste après, ⤓ PNG', () => { assert.ok(out.revive.after > out.revive.before + 40, JSON.stringify(out.revive)); assert.match(out.revive.png, /ravivee\.png$/); });
            await t('12 ⚠ impossibilité : Jeanne LACOMBE pas encore née (1880) en 1870–1875 ; indice « Supposé »', () => { assert.equal(out.imp.bad, 1); assert.match(out.imp.text, /Jeanne LACOMBE/); sup(out.imp.c, 'gens'); assert.equal(out.imp.c.data.impossible.k, 'unborn'); });
            await t('13 🎙 témoignage : fichier son gardé sur l’ordinateur, attaché (lecteur), ↶ retire l’indice et le fichier', () => {
                sup(out.voice.c, 'autre'); assert.match(out.voice.c.text, /Tante Jeanne LACOMBE/); assert.equal(out.voice.file, true); assert.match(out.voice.audio, /^media\/ep-temoignage-/);
                assert.equal(out.voice.undo, true); assert.equal(out.voice.afterClue, 0); assert.equal(out.voice.afterFile, false);
            });
            await t('14 🧭 latitude : 45° le 21 juin → midi 68,5° N ou 21,5° S ; indice (lieu)', () => { assert.match(out.lat.text, /68\.5° N/); assert.match(out.lat.text, /21\.5° S/); sup(out.lat.c, 'lieu'); });
            await t('15 🛩 vues aériennes : lien IGN ↗ sur les coordonnées du lieu ; indice avec le lien', () => { assert.match(out.aerial.link || '', /remonterletemps\.ign\.fr\/comparer\?lon=4\.87560&lat=46\.38419/); sup(out.aerial.c, 'lieu'); assert.match(out.aerial.c.url, /ign\.fr/); });
            await t('16 💥 flash au magnésium : pas avant 1887', () => { sup(out.flash, 'support'); assert.equal(out.flash.from, 1887); });
            await t('17 🌊 crue ou neige : repères de crues près du lieu et hivers terribles connus ; indice daté', () => {
                assert.ok(out.ext.floods >= 1 && out.ext.winters >= 1, JSON.stringify(out.ext)); sup(out.ext.c, 'date'); assert.ok(out.ext.c.from >= 1000);
                assert.ok(out.extApi.floods.some(f => f.year === 1955 && f.km < 1), JSON.stringify(out.extApi.floods.slice(0, 3))); assert.ok(out.extApi.winters.some(w => /1709/.test(w.title)));
            });
            await t('18 💍 alliance : mariage de Jeanne en 1905 → pas avant 1905', () => { assert.match(out.ring.text, /1905/); sup(out.ring.c, 'date'); assert.equal(out.ring.c.from, 1905); assert.equal(out.ring.c.data.person_id, 1); });
            await t('19 👶 bébé : Marie VALOMBRE (1906) → 1906–1908', () => { assert.match(out.baby.text, /Marie VALOMBRE/); sup(out.baby.c, 'gens'); assert.deepEqual([out.baby.c.from, out.baby.c.to], [1906, 1908]); });
            await t('20 🏠 maison : au 12 rue des Lilas — Jeanne (résidence), Paul et Antoine (recensement 1911), Louis (confidentiel, hors consultation), Pierre ; pas le n° 14', () => {
                const n = out.house.names; ['Jeanne LACOMBE', 'Paul VALOMBRE', 'Antoine DURAND', 'Pierre DURAND'].forEach(x => assert.ok(n.includes(x), `${x} : ${n}`));
                assert.equal(n.filter(x => x === 'Paul VALOMBRE').length, 1, 'pas le 14'); sup(out.house.c, 'lieu'); assert.match(out.house.c.text, /12 rue des Lilas/);
            });
            await t('serveur : les personnes de la photo et leurs proches (conjoint, mariage, enfant)', () => {
                const j = out.peopleApi.people.find(x => x.id === 1); assert.ok(j); assert.equal(j.spouses[0].married, 1905); assert.equal(j.spouses[0].name, 'Paul VALOMBRE'); assert.equal(j.children[0].year, 1906);
            });
            await t('consultation (serveur) : 🏠 seulement les décédés (ni Pierre vivant, ni Louis confidentiel) et le nom d’un recensement de plus de 100 ans ; personnes sans vivant ; écriture refusée', () => {
                const n = out.kiosk.house.people.map(x => x.name); assert.ok(n.includes('Jeanne LACOMBE') && n.includes('Antoine DURAND'), JSON.stringify(n)); assert.ok(!n.includes('Pierre DURAND') && !n.includes('Louis MAZAUD'), JSON.stringify(n));
                assert.ok(out.kiosk.house.hidden >= 2); assert.ok(out.kiosk.people.people.every(x => !x.private)); assert.notEqual(out.kiosk.write, 'ok');
            });
            await t('390 px, clair et sombre : les 20 aides ne débordent pas ; le fond suit le thème', () => {
                for (const th of ['light', 'dark']) for (const [k, n] of Object.entries(out.narrow[th])) { assert.equal(n.page, true, `${th}/${k}`); assert.equal(n.dlg, true, `${th}/${k}`); assert.deepEqual(n.bad, [], `${th}/${k}`); }
                assert.notEqual(out.narrow.light.calendrier.bg, out.narrow.dark.calendrier.bg);
            });
            await t('consultation (page) : les 20 aides se lisent (le calendrier calcule, les témoignages s’écoutent) ; aucun bouton qui écrit ; aucune écriture ; pas de lien IGN ; rien vers Internet', () => {
                for (const k of KEYS) { assert.equal(out.ro[k].write, 0, k); assert.equal(out.ro[k].submit, 'Fermer', k); assert.equal(out.ro[k].ign, 0, k); }
                assert.equal(out.ro.calReads, true, 'calendrier'); assert.equal(out.ro.voiceList, 1, 'témoignages'); assert.deepEqual(out.ro.posts, [], 'posts'); assert.deepEqual(out.ro.ext, [], 'ext ' + JSON.stringify(out.ro.ext)); assert.deepEqual(out.allExt, [], 'allExt');
            });
            await t('aucune erreur JS', () => assert.deepEqual(out.errs, []));
        }
    }
    let fail = 0;
    for (const [s, n, m] of results) { console.log(`${s} ${n}${m ? '\n    ' + m : ''}`); if (s === '✗') fail++; }
    console.log(`\n${results.filter(r => r[0] === '✓').length} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
