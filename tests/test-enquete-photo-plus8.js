'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : les 8 aides de plus (assets/js/heritage-enquete-photo-plus8.js, calculs dans app-enquete-photo-core.js,
 * serveur lib/enquete_photo_plus8.php) :  node tests/test-enquete-photo-plus8.js     (SHOTS=dossier pour garder des captures)
 *  1. Sans navigateur : 🍂 saison (cases → saison, égalité, hémisphère sud) ; 🕰 horloge (aiguilles ↔ heure, confrontée à l'ombre :
 *     jour connu et mois possibles) ; 👓 stéréo (coupe trouvée dans la bande unie, deux vues égales, anaglyphe rouge / cyan) ;
 *     🎞 négatif (N&B inversé, couleur sans masque orange → gris neutre ; l'image de départ n'est pas touchée) ; 🧵 panorama (cadre,
 *     chevauchement) ; 👪 à plusieurs (fichier sans visages ni noms privés, relecture stricte, doublons) ; index.php (?v=, CSS, ordre) ;
 *     la grille range chaque aide dans son groupe ; rien ne part sur Internet ; textes traduits (7 langues) ; TSV à 8 colonnes.
 *  2. Navigateur : chaque aide s'ouvre depuis la grille, dans son groupe ; 🍂 → indice « Supposé » + ↶ ; 🕰 aiguilles glissées, l'ombre
 *     colle ou non ; 🔺 cône de vue : ＋ indice et enregistré avec l'enquête (↶) ; 👓 anaglyphe (rouge = gauche, cyan = droite), wiggle ;
 *     🎞 positif, nouvelle image dans l'enquête puis ↶ ; 🧵 deux photos glissées, opacité, ⤓ PNG ; ✍ écritures de la famille :
 *     seulement des décédés (ni le vivant ni le confidentiel), indice ; 👪 fichier exporté puis fichier d'un cousin fusionné
 *     (« apporté par… », doublon détecté, ↶) ; consultation : tout se lit, rien ne s'écrit, aucune requête d'écriture ;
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
const MOD = 'assets/js/heritage-enquete-photo-plus8.js';
const KEYS = ['saison', 'heure', 'relief3d', 'panorama', 'negatif', 'ecriture', 'plusieurs'];
const GROUP = { saison: '🌦 Le ciel et le temps', heure: '🌦 Le ciel et le temps', relief3d: '📷 Lire la photo elle-même', negatif: '📷 Lire la photo elle-même', panorama: '✨ Et encore', plusieurs: '👪 Avec la famille, et apprendre', ecriture: '🔍 Encore sur l’image', boussole: '🏠 Le décor et le pays' };

function loadModule() {
    const w = { LCNDA_EXT: {}, LCNDA_EP_CORE: C, addEventListener() {} };
    const doc = { body: { classList: { contains: () => false } }, documentElement: { classList: { contains: () => false } }, addEventListener() {} };
    const st = global.setTimeout; global.setTimeout = () => 0;
    try { new Function('window', 'document', src(MOD))(w, doc); } finally { global.setTimeout = st; }
    return w.LCNDA_EXT.enquetePhotoPlus8;
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-ep8-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private) VALUES(1,'Jeanne','LACOMBE','female','deceased',1,0),(2,'Pierre','DURAND','male','living',0,0),(3,'Louis','MAZAUD','male','deceased',0,1)");
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$ev = $pdo->prepare("INSERT INTO events(scope, person_id, event_type_id, year, date_text) VALUES('person',?,?,?,?)");
foreach ([[1, 'BIRT', 1880], [1, 'DEAT', 1950], [2, 'BIRT', 1990], [3, 'BIRT', 1870], [3, 'DEAT', 1940]] as [$pid, $t, $y]) { $ev->execute([$pid, $tag($t), $y, (string) $y]); }
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)"); $m = [];
// 👓 une vue stéréo : à gauche gris 60, à droite gris 200, une bande blanche unie au milieu
$im = imagecreatetruecolor(600, 300); imagefill($im, 0, 0, imagecolorallocate($im, 255, 255, 255));
imagefilledrectangle($im, 10, 10, 289, 289, imagecolorallocate($im, 60, 60, 60)); imagefilledrectangle($im, 311, 10, 589, 289, imagecolorallocate($im, 200, 200, 200));
for ($i = 0; $i < 40; $i++) { imageline($im, 20 + $i * 6, 20, 30 + $i * 6, 280, imagecolorallocate($im, 90, 90, 90)); imageline($im, 321 + $i * 6, 20, 331 + $i * 6, 280, imagecolorallocate($im, 170, 170, 170)); }
imagepng($im, MEDIA_DIR . '/stereo.png'); $ins->execute(['Vue stéréo de VALOMBRE', 'stereo.png', 'stereo.png']); $m['stereo'] = (int) $pdo->lastInsertId();
// 🎞 un négatif couleur : le bord (film sans image) orange (220, 140, 90), le milieu plus sombre, de même teinte
$im = imagecreatetruecolor(300, 200); imagefill($im, 0, 0, imagecolorallocate($im, 220, 140, 90)); imagefilledrectangle($im, 60, 40, 240, 160, imagecolorallocate($im, 110, 70, 45)); imagefilledrectangle($im, 120, 80, 180, 120, imagecolorallocate($im, 44, 28, 18));
imagepng($im, MEDIA_DIR . '/negatif.png'); $ins->execute(['Négatif de la noce DURAND', 'negatif.png', 'negatif.png']); $m['neg'] = (int) $pdo->lastInsertId();
// 🧵 une deuxième vue de la place
$im = imagecreatetruecolor(400, 300); imagefill($im, 0, 0, imagecolorallocate($im, 150, 170, 190)); imagefilledrectangle($im, 40, 100, 200, 290, imagecolorallocate($im, 90, 70, 50));
imagepng($im, MEDIA_DIR . '/place2.png'); $ins->execute(['La place de VALOMBRE, à droite', 'place2.png', 'place2.png']); $m['place2'] = (int) $pdo->lastInsertId();
// ✍ les écritures : une lettre et une signature de Jeanne (décédée) ; une lettre de Pierre (vivant) ; une lettre de Louis (confidentiel)
$doc = function ($f, $t) use ($ins, $pdo) { $im = imagecreatetruecolor(500, 300); imagefill($im, 0, 0, imagecolorallocate($im, 245, 240, 225)); imagestring($im, 5, 40, 60, 'Ma chere cousine', imagecolorallocate($im, 30, 30, 80)); imagepng($im, MEDIA_DIR . '/' . $f); $ins->execute([$t, $f, $f]); return (int) $pdo->lastInsertId(); };
$m['lettreJ'] = $doc('lettre-j.png', 'Lettre de Jeanne LACOMBE, 1921'); $m['actJ'] = $doc('acte-j.png', 'Acte de mariage LACOMBE'); $m['lettreP'] = $doc('lettre-p.png', 'Lettre de Pierre DURAND'); $m['lettreL'] = $doc('lettre-l.png', 'Lettre de Louis MAZAUD');
$m['photoJ'] = $doc('portrait-j.png', 'Portrait de Jeanne');
$ml = $pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', ?)");
foreach ([['lettreJ', 1], ['lettreP', 2], ['lettreL', 3], ['photoJ', 1]] as [$k, $pid]) { $ml->execute([$m[$k], $pid]); }
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h, tag_type) VALUES(?, 1, 10, 70, 40, 15, 'signature')")->execute([$m['actJ']]);
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h, tag_type) VALUES(?, 2, 10, 70, 40, 15, 'signature')")->execute([$m['lettreP']]);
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
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoPlus?._plus8 && window.LCNDA_EXT?.enquetePhotoAides && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const api = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const Q = 'dialog.ep8-dlg[open]';
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]:not(.ep-dlg)').forEach(d => d.close()));
        const clearToasts = () => p.evaluate(() => document.querySelectorAll('.toast, [class*="toast"]').forEach(t => { if (t.querySelector('button')) t.remove(); }));
        const undoClick = async () => { await sleep(150); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(700); return ok; };
        const clues = async id => (await api('get', { id })).inquiry.clues;
        const q = await post('create', { media_ids: [seed.m.stereo, seed.m.neg, seed.m.place2], title: 'La place de VALOMBRE' });
        const ID = q.id;
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), ID); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(400);
        const curApi = 'window.LCNDA_EXT.enquetePhoto.current.api()';
        const setImg = mid => p.evaluate(m => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.cur = t.images.findIndex(i => i.media_id === m); }, mid);

        /* la grille : chaque aide dans son groupe, aucun groupe en double */
        await p.evaluate(() => { const t = window.LCNDA_EXT.enquetePhoto.current; t.st.panel = 'aides'; t.renderSide(); });
        out.grid = await p.evaluate(() => { const r = {}, heads = [...document.querySelectorAll('dialog.ep-dlg .ep-ah')].map(h => h.textContent);
            document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]').forEach(b => { const grid = b.closest('.ep-agrid'); r[b.dataset.epAidek] = grid.previousElementSibling.textContent; });
            return { r, heads, dupHeads: heads.filter((h, i) => heads.indexOf(h) !== i), count: [...document.querySelectorAll('dialog.ep-dlg [data-ep-aidek]')].map(b => b.dataset.epAidek).filter((k, i, a) => a.indexOf(k) !== i) }; });

        /* 🍂 saison : depuis la grille */
        await p.click('dialog.ep-dlg [data-ep-aidek="saison"]'); await p.waitForSelector(`${Q} [data-p8s]`);
        await p.check(`${Q} [data-p8s="neige"]`); await p.check(`${Q} [data-p8s="habits_hiver"]`); await sleep(80);
        out.season = { text: await p.textContent(`${Q} [data-p8out]`) };
        await p.click(`${Q} .modal-actions [type=submit]`); await sleep(700);
        let cs = await clues(ID); const sc = cs.find(c => c.data?.season);
        out.season.clue = sc ? { text: sc.text, cert: sc.certainty, season: sc.data.season.season, kind: sc.kind } : null;
        out.season.undo = await undoClick(); out.season.after = (await clues(ID)).filter(c => c.data?.season).length;
        await clearToasts();

        /* 🕰 heure : une ombre déjà calculée (matin 9 h / après-midi 15 h, heure du soleil) */
        await post('clue_save', { inquiry_id: ID, kind: 'date', text: 'Ombre : soleil à environ 30°', certainty: 'probable', source: 'ombre', data: { shadow: { elev: 30, tol: 6, lat: 45.1, morning: 9, afternoon: 15 } } });
        await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.reload());
        await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('heure', eval(a)), curApi); await p.waitForSelector(`${Q} [data-p8clock]`);
        await p.fill(`${Q} [name=h]`, '16'); await p.fill(`${Q} [name=m]`, '0'); await sleep(80);
        out.clock = { ok16: await p.getAttribute(`${Q} [data-p8vs]`, 'data-p8vs') };
        await p.fill(`${Q} [name=h]`, '6'); await sleep(80); out.clock.no6 = await p.getAttribute(`${Q} [data-p8vs]`, 'data-p8vs');
        // glisser l'aiguille des minutes sur le 9 (45 min)
        const box = await p.locator(`${Q} [data-p8clock]`).boundingBox();
        await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.14); await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.13, box.y + box.height * 0.5, { steps: 4 }); await p.mouse.up(); await sleep(80);
        out.clock.dragM = await p.inputValue(`${Q} [name=m]`);
        await p.click(`${Q} .modal-actions [type=submit]`); await sleep(700);
        cs = await clues(ID); const ck = cs.find(c => c.data?.clock); out.clock.clue = ck ? { text: ck.text, cert: ck.certainty, clock: ck.data.clock, vs: ck.data.vs_shadow } : null;
        await clearToasts();

        /* 🔺 cône de vue (la 🧭 boussole, améliorée) : ＋ indice, enregistré avec l'enquête, ↶ */
        await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('boussole', eval(a)), curApi); await p.waitForSelector('dialog[open] [data-xcone]');
        await p.fill('dialog[open] [name=lat]', '45.16'); await p.fill('dialog[open] [name=lon]', '1.53'); await p.fill('dialog[open] [name=az]', '90'); await sleep(400);
        out.cone = { map: await p.evaluate(() => !!document.querySelector('dialog[open] [data-xmap] .h-map, dialog[open] [data-xmap] .person-map-stage')) };
        await p.click('dialog[open] [data-xcone]'); await sleep(600); await clearToasts();
        await p.click('dialog[open] .modal-actions [type=submit]'); await sleep(700);
        out.cone.saved = (await api('get', { id: ID })).inquiry.settings?.compass || null;
        out.cone.undo = await undoClick(); out.cone.afterUndo = (await api('get', { id: ID })).inquiry.settings?.compass || null;
        cs = await clues(ID); const cc = cs.find(c => c.data?.cone); out.cone.clue = cc ? { text: cc.text, cert: cc.certainty, az: cc.data.cone.az } : null;
        await clearToasts();

        /* 👓 relief : coupe, anaglyphe (rouge = la vue gauche, cyan = la droite), wiggle, ＋ indice */
        await setImg(seed.m.stereo);
        await p.click('dialog.ep-dlg [data-ep-aidek="relief3d"]').catch(async () => { await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('relief3d', eval(a)), curApi); });
        await p.waitForFunction(s => document.querySelector(`${s} [data-p8cv]`)?.dataset.mode === 'anaglyph', Q, { timeout: 10000 });
        out.stereo = await p.evaluate(s => { const cv = document.querySelector(`${s} [data-p8cv]`), d = cv.getContext('2d').getImageData(Math.round(cv.width / 2), Math.round(cv.height / 2), 1, 1).data;
            return { r: d[0], g: d[1], b: d[2], w: cv.width, cut: document.querySelector(`${s} [data-p8cut]`).textContent, info: document.querySelector(`${s} [data-p8info]`).textContent }; }, Q);
        await p.click(`${Q} [data-p8m="wiggle"]`); await sleep(400); out.stereo.wiggle = await p.getAttribute(`${Q} [data-p8cv]`, 'data-mode');
        await p.click(`${Q} [data-p8m="side"]`); await sleep(100); out.stereo.sideW = await p.evaluate(s => document.querySelector(`${s} [data-p8cv]`).width, Q);
        const dl1 = p.waitForEvent('download', { timeout: 5000 }).catch(() => null); await p.click(`${Q} [data-p8png]`); out.stereo.png = (await dl1)?.suggestedFilename() || '';
        await p.click(`${Q} [data-p8clue]`); await sleep(600);
        out.stereo.clue = (await clues(ID)).some(c => /stéréoscopique/.test(c.text) && c.certainty === 'supposed' && c.date_from === 1850);
        await closeAll(); await clearToasts();

        /* 🎞 négatif → positif : N&B, couleur sans masque orange, nouvelle image dans l'enquête puis ↶ */
        await setImg(seed.m.neg);
        await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('negatif', eval(a)), curApi);
        await p.waitForFunction(s => document.querySelector(`${s} [data-p8out]`)?.dataset.done === 'bw', Q, { timeout: 10000 });
        const px = (sel, fx, fy) => p.evaluate(([s, x, y]) => { const cv = document.querySelector(s); return [...cv.getContext('2d').getImageData(Math.round(cv.width * x), Math.round(cv.height * y), 1, 1).data].slice(0, 3); }, [sel, fx, fy]);
        out.neg = { bwCenter: await px(`${Q} [data-p8out]`, 0.5, 0.5), bwEdge: await px(`${Q} [data-p8out]`, 0.03, 0.03) };
        await p.click(`${Q} [data-p8n="color"]`); await sleep(200);
        out.neg.colCenter = await px(`${Q} [data-p8out]`, 0.5, 0.5); out.neg.colMid = await px(`${Q} [data-p8out]`, 0.3, 0.5); out.neg.inCenter = await px(`${Q} [data-p8in]`, 0.5, 0.5);
        out.neg.swatch = await p.evaluate(s => !document.querySelector(`${s} [data-p8base]`).hidden, Q);
        const n0 = (await api('get', { id: ID })).inquiry.images.length;
        await p.click(`${Q} [data-p8add]`); await p.waitForFunction(n => window.LCNDA_EXT.enquetePhoto.current.images.length > n, n0, { timeout: 15000 }).catch(() => {});
        const imgsAfter = (await api('get', { id: ID })).inquiry.images; out.neg.added = imgsAfter.length - n0; out.neg.addedTitle = imgsAfter[imgsAfter.length - 1]?.media?.title || '';
        out.neg.undo = await undoClick(); out.neg.afterUndo = (await api('get', { id: ID })).inquiry.images.length - n0;
        out.neg.original = (await api('get', { id: ID })).inquiry.images.some(i => i.media_id === seed.m.neg);
        await p.click(`${Q} [data-p8neg="couleur"]`); await sleep(600);
        out.neg.clue = (await clues(ID)).some(c => /masque orange/.test(c.text) && c.date_from === 1949 && c.certainty === 'supposed');
        await closeAll(); await clearToasts();

        /* 🧵 panorama : deux photos, glissées, opacité, ⤓ PNG */
        await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('panorama', eval(a)), curApi);
        await p.waitForFunction(s => document.querySelectorAll(`${s} [data-p8stage] img`).length >= 3, Q, { timeout: 10000 });
        await p.evaluate(([s, m]) => { const im = window.LCNDA_EXT.enquetePhoto.current.images.find(i => i.media_id === m); const b = document.querySelector(`${s} [data-p8pi="${im.id}"]`); b.checked = false; b.dispatchEvent(new Event('change', { bubbles: true })); }, [Q, seed.m.stereo]);
        await p.waitForFunction(s => document.querySelectorAll(`${s} [data-p8stage] img`).length === 2, Q, { timeout: 10000 });
        const before = await p.evaluate(s => document.querySelector(`${s} [data-p8pn="1"]`).style.left, Q);
        const ib = await p.locator(`${Q} [data-p8pn="1"]`).boundingBox();
        await p.mouse.move(ib.x + ib.width / 2, ib.y + ib.height / 2); await p.mouse.down(); await p.mouse.move(ib.x + ib.width / 2 - 40, ib.y + ib.height / 2 + 10, { steps: 4 }); await p.mouse.up(); await sleep(150);
        await p.evaluate(s => { const r = document.querySelector(`${s} [name=op]`); r.value = '40'; r.dispatchEvent(new Event('input', { bubbles: true })); }, Q); await sleep(80);
        out.pano = await p.evaluate(([s, b]) => { const im = document.querySelector(`${s} [data-p8pn="1"]`); return { moved: im.style.left !== b, opacity: im.style.opacity, first: document.querySelector(`${s} [data-p8pn="0"]`).style.opacity, ov: document.querySelector(`${s} [data-p8ov]`).textContent }; }, [Q, before]);
        const dl2 = p.waitForEvent('download', { timeout: 8000 }).catch(() => null); await p.click(`${Q} [data-p8png]`); const d2 = await dl2; out.pano.png = d2?.suggestedFilename() || '';
        if (d2) { const f = await d2.path(); const b = fs.readFileSync(f); out.pano.pngSig = b.slice(1, 4).toString('latin1'); out.pano.pngW = b.readUInt32BE(16); }
        await p.click(`${Q} [data-p8clue]`); await sleep(600); out.pano.clue = (await clues(ID)).some(c => /^Panorama/.test(c.text) && c.kind === 'lieu');
        await closeAll(); await clearToasts();

        /* ✍ écritures de la famille : seulement des décédés ; ＋ indice */
        out.writingsApi = await api('writings', { id: ID });
        await p.click('dialog.ep-dlg [data-ep-aidek="ecriture"]'); await p.waitForSelector(`${Q} [name=who]`, { timeout: 10000 });
        await p.waitForFunction(s => document.querySelector(`${s} [data-p8w1]`)?.dataset.sample, Q, { timeout: 10000 });
        out.writ = await p.evaluate(s => ({ people: [...document.querySelectorAll(`${s} [name=who] option`)].map(o => o.textContent), cap: document.querySelector(`${s} [data-p8wcap]`).textContent, n: document.querySelector(`${s} [data-p8wn]`).textContent, noAi: /Aucune IA/.test(document.querySelector(s).textContent) }), Q);
        await p.click(`${Q} [data-p8wnext]`); await sleep(300); out.writ.cap2 = await p.textContent(`${Q} [data-p8wcap]`);
        await p.click(`${Q} [data-p8wyes]`); await sleep(600);
        const wc = (await clues(ID)).find(c => c.data?.writing); out.writ.clue = wc ? { text: wc.text, cert: wc.certainty, src: wc.source } : null;
        await closeAll(); await clearToasts();

        /* 👪 à plusieurs : un indice « visage » (jamais exporté), le fichier, puis le fichier d'un cousin */
        await post('clue_save', { inquiry_id: ID, kind: 'gens', text: 'Visage proposé : Jeanne', certainty: 'supposed', source: 'visage' });
        await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.reload());
        await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('plusieurs', eval(a)), curApi); await p.waitForSelector(`${Q} [data-p8exp]`);
        await p.fill(`${Q} [name=from]`, 'Jeanne LACOMBE');
        const dl3 = p.waitForEvent('download', { timeout: 8000 }).catch(() => null); await p.click(`${Q} [data-p8exp]`); const d3 = await dl3;
        const file = d3 ? JSON.parse(fs.readFileSync(await d3.path(), 'utf8')) : null;
        out.share = { name: d3?.suggestedFilename() || '', format: file?.format, from: file?.from, n: file?.clues.length, visage: (file?.clues || []).some(c => /Visage/.test(c.text)), keys: file ? Object.keys(file.clues[0] || {}).sort() : [] };
        out.share.savedFrom = (await api('get', { id: ID })).inquiry.settings?.share_from;
        const cousin = { format: 'lcnda-enquete-photo-partage', version: 1, title: 'La place', from: 'Paul DURAND', clues: [{ kind: 'lieu', text: 'C’est la place de VALOMBRE, devant la mairie', certainty: 'probable', why: 'Je reconnais la fontaine' }, { kind: 'date', text: 'Saison probable : l’hiver (décembre à février) !!', certainty: 'supposed' }, { kind: 'gens', text: 'La dame à gauche est la tante Jeanne', certainty: 'supposed', date_from: 1921 }, { kind: 'xxx', text: '<script>x</script>', certainty: 'proven' }] };
        // le doublon : un indice saison déjà là (on en remet un, le premier a été annulé)
        await post('clue_save', { inquiry_id: ID, kind: 'date', text: 'Saison probable : l’hiver (décembre à février)', certainty: 'supposed' });
        await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current.reload());
        await closeAll(); await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('plusieurs', eval(a)), curApi); await p.waitForSelector(`${Q} [data-p8imp]`);
        const cf = path.join(tmp, 'cousin.json'); fs.writeFileSync(cf, JSON.stringify(cousin));
        await p.setInputFiles(`${Q} [data-p8imp]`, cf); await p.waitForSelector(`${Q} [data-p8merge]`, { timeout: 8000 });
        out.imp = await p.evaluate(s => ({ add: document.querySelectorAll(`${s} [data-p8add]`).length, dup: document.querySelectorAll(`${s} [data-p8dup]`).length, who: document.querySelector(`${s} [name=who]`).value, script: !!document.querySelector(`${s} [data-p8prev] script`) }), Q);
        const c0 = (await clues(ID)).length;
        await p.click(`${Q} [data-p8merge]`); await p.waitForSelector(`${Q} [data-p8done]`, { timeout: 8000 });
        let after = await clues(ID); out.imp.added = after.length - c0;
        const brought = after.filter(c => c.data?.from === 'Paul DURAND'); out.imp.brought = brought.map(c => ({ why: c.why, src: c.source, kind: c.kind, cert: c.certainty, from: c.date_from }));
        out.imp.undo = await undoClick(); after = await clues(ID); out.imp.afterUndo = after.length - c0;
        await closeAll(); await clearToasts();
        await shot('ep8-1280.png');

        /* 390 px, clair puis sombre : rien ne déborde */
        await p.setViewportSize({ width: 390, height: 844 }); out.narrow = {};
        for (const theme of ['light', 'dark']) {
            await p.emulateMedia({ colorScheme: theme }); await sleep(120);
            await p.evaluate(th => { const r = document.documentElement; if (th === 'dark') { window.__ep8Style = r.getAttribute('style') || ''; r.removeAttribute('style'); } r.dataset.theme = th; }, theme);
            out.narrow[theme] = {};
            for (const k of KEYS) {
                await p.evaluate(([key, a]) => window.LCNDA_EXT.enquetePhotoAides.open(key, eval(a)), [k, curApi]);
                await p.waitForSelector(Q, { timeout: 8000 }); await sleep(k === 'panorama' || k === 'ecriture' || k === 'relief3d' || k === 'negatif' ? 900 : 150);
                out.narrow[theme][k] = await p.evaluate(s => { const d = document.querySelector(s), bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1) && !e.closest('[data-p8stage]'); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5);
                    return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad, bg: getComputedStyle(d).backgroundColor }; }, Q);
                await shot(`ep8-390-${theme}-${k}.png`);
                await closeAll();
            }
        }
        await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const r = document.documentElement; r.dataset.theme = 'light'; if (window.__ep8Style) r.setAttribute('style', window.__ep8Style); });
        await p.setViewportSize({ width: 1280, height: 900 });

        /* consultation : on lit tout ; aucun bouton qui écrit ; aucune requête d'écriture */
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        const k0 = reqs.length; out.ro = {};
        for (const k of KEYS) {
            await p.evaluate(([key, a]) => window.LCNDA_EXT.enquetePhotoAides.open(key, eval(a)), [k, curApi]); await p.waitForSelector(Q, { timeout: 8000 }); await sleep(k === 'ecriture' || k === 'panorama' ? 700 : 200);
            out.ro[k] = await p.evaluate(s => ({ write: document.querySelectorAll(`${s} [data-p8clue], ${s} [data-p8add], ${s} [data-p8merge], ${s} [data-p8imp], ${s} [data-p8wyes], ${s} [data-p8wno], ${s} [data-p8neg], ${s} [name=p8c]`).length,
                submit: document.querySelector(`${s} .modal-actions [type=submit]`)?.textContent.trim() }), Q);
            if (k === 'saison') { await p.check(`${Q} [data-p8s="neige"]`); out.ro.seasonReads = /hiver/.test(await p.textContent(`${Q} [data-p8out]`)); }
            await p.click(`${Q} .modal-actions [type=submit]`).catch(() => {}); await sleep(150); await closeAll();
        }
        await p.evaluate(a => window.LCNDA_EXT.enquetePhotoAides.open('boussole', eval(a)), curApi); await p.waitForSelector('dialog[open] [name=lat]'); out.ro.cone = await p.evaluate(() => document.querySelectorAll('dialog[open] [data-xcone]').length); await closeAll();
        out.ro.posts = reqs.slice(k0).filter(r => r.method === 'POST' && !/log_export/.test(r.body)).map(r => r.url + ' ' + r.body);
        out.ro.ext = reqs.slice(k0).filter(r => !r.url.startsWith(base) && !/^https:\/\/tile\.openstreetmap\.org\//.test(r.url) && !r.url.startsWith('blob:') && !r.url.startsWith('data:')).map(r => r.url);
        await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const M = loadModule();

    await t('🍂 saison : neige + habits d’hiver → l’hiver (déc.–fév.) ; égalité → deux saisons ; hémisphère sud → juin–août ; rien coché → null', () => {
        const r = C.seasonGuess(['neige', 'habits_hiver']); assert.equal(r.season, 'hiver'); assert.deepEqual(r.months, [12, 1, 2]); assert.equal(r.strength, 'strong');
        assert.equal(C.seasonGuess(['vendanges', 'feuilles_rousses']).season, 'automne'); assert.equal(C.seasonGuess(['moisson', 'habits_ete', 'foins']).season, 'été');
        const tie = C.seasonGuess(['moisson', 'vendanges']); assert.equal(tie.tie, true); assert.deepEqual(tie.between.sort(), ['automne', 'été']);
        assert.deepEqual(C.seasonGuess(['neige'], { south: true }).months, [6, 7, 8]); assert.equal(C.seasonGuess([]), null);
        assert.ok(C.SEASON_SIGNS.length >= 20); assert.ok(C.SEASON_SIGNS.every(s => s.w.length === 4 && ['nature', 'temps', 'gens', 'champs'].includes(s.g)));
        ['feuillage', 'fleurs', 'neige', 'habits_hiver', 'habits_ete', 'moisson'].forEach(k => assert.ok(C.SEASON_SIGNS.some(s => s.k.startsWith(k.split('_')[0])), k));
    });
    await t('🕰 horloge : aiguilles ↔ heure (toutes les heures, quelques minutes) ; confrontée à l’ombre (jour connu : colle / ne colle pas ; sans jour : les mois possibles)', () => {
        for (let h = 0; h < 12; h++) for (const m of [0, 7, 30, 45, 59]) { const a = C.clockAngles(h, m), r = C.clockRead(a.hour, a.min); assert.deepEqual([r.h, r.m], [h, m]); }
        const r = C.clockRead(115, 240); assert.deepEqual([r.h, r.m, C.clockText(r.pm)], [3, 40, '15 h 40']);
        const sh = { morning: 9, afternoon: 15 };
        assert.equal(C.clockVsShadow(C.clockRead(C.clockAngles(4, 0).hour, 0), sh).ok, true); // 16 h à l'horloge, 15 h au soleil
        assert.equal(C.clockVsShadow(C.clockRead(C.clockAngles(6, 0).hour, 0), sh).ok, false);
        const mo = C.clockVsShadow(C.clockRead(C.clockAngles(1, 0).hour, 0), { elev: 60, lat: 45, tol: 4 }); assert.equal(mo.mode, 'months'); assert.ok(mo.months.includes(6) && !mo.months.includes(12), JSON.stringify(mo));
        assert.equal(C.clockVsShadow(C.clockRead(0, 0), { elev: 30 }), null);
    });
    await t('👓 stéréo : la coupe dans la bande unie, deux vues de même largeur ; anaglyphe : rouge = gauche, vert et bleu = droite', () => {
        const w = 100, h = 10, px = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, v = x >= 52 && x <= 55 ? 255 : (x * 37 + y * 91) % 255; px[i] = px[i + 1] = px[i + 2] = v; px[i + 3] = 255; }
        const cut = C.stereoCut(C.columnSpread(px, w, h)); assert.ok(cut >= 52 && cut <= 55, String(cut));
        const hv = C.stereoHalves(600, 300, 300, 2); assert.equal(hv.left.w, hv.right.w); assert.ok(hv.left.x + hv.left.w <= hv.right.x);
        const L = new Uint8ClampedArray([60, 60, 60, 255]), R = new Uint8ClampedArray([200, 200, 200, 255]); assert.deepEqual([...C.anaglyph(L, R)], [60, 200, 200, 255]);
        assert.deepEqual([...C.anaglyph(new Uint8ClampedArray([255, 0, 0, 255]), new Uint8ClampedArray([0, 0, 255, 255]), { gray: false })], [255, 0, 255, 255]);
    });
    await t('🎞 négatif : N&B inversé ; couleur : le masque orange retiré → gris neutre ; l’image de départ n’est pas touchée', () => {
        const neg = new Uint8ClampedArray([220, 140, 90, 255, 110, 70, 45, 255, 44, 28, 18, 255, 165, 105, 68, 255]), copy = [...neg];
        const bw = C.invertNegative(neg); assert.ok(bw.px[0] < bw.px[8], 'le clair devient sombre'); assert.equal(bw.px[0], bw.px[1]);
        const col = C.invertNegative(neg, { mode: 'color' }); assert.deepEqual(col.base, [220, 140, 90]);
        for (const i of [4, 12]) { const [r, g, b] = [col.px[i], col.px[i + 1], col.px[i + 2]]; assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 12, `${i}: ${r},${g},${b}`); }
        assert.deepEqual([...neg], copy);
    });
    await t('🧵 panorama : le cadre de toutes les photos, la part qui se chevauche', () => {
        assert.deepEqual(C.panoBounds([{ x: 0, y: 0, w: 100, h: 50 }, { x: 80, y: 10, w: 100, h: 50 }]), { x: 0, y: 0, w: 180, h: 60 });
        assert.equal(C.panoOverlap({ x: 0, y: 0, w: 100, h: 50 }, { x: 80, y: 0, w: 100, h: 50 }), 0.2); assert.equal(C.panoOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 50, y: 0, w: 10, h: 10 }), 0);
    });
    await t('👪 à plusieurs : le fichier (sans « visage », sans nom privé) ; relu strictement (format, sortes, certitudes, liens) ; doublons repérés', () => {
        const f = C.shareFile({ title: 'Place' }, [{ num: 1, kind: 'lieu', text: 'Clocher', certainty: 'probable' }, { num: 2, kind: 'gens', text: 'Visage : Pierre', source: 'visage' }, { num: 3, kind: 'gens', text: 'Pierre DURAND au fond' }], { from: 'Jeanne', privNames: ['Pierre DURAND'] });
        assert.equal(f.format, C.SHARE_FORMAT); assert.deepEqual(f.clues.map(c => c.text), ['Clocher']); assert.equal(f.from, 'Jeanne');
        assert.equal(C.readShare('pas du json').ok, false); assert.equal(C.readShare({ format: 'autre', clues: [] }).ok, false);
        const r = C.readShare(JSON.stringify({ format: C.SHARE_FORMAT, from: 'Paul', clues: [{ text: ' Fontaine ', kind: 'zzz', certainty: 'sûr', url: 'javascript:alert(1)', date_from: 99 }, { text: '' }] }));
        assert.equal(r.ok, true); assert.deepEqual(r.clues, [{ num: null, kind: 'autre', text: 'Fontaine', certainty: 'supposed', why: '', date_from: null, date_to: null, url: '' }]);
        const pl = C.mergePlan([{ text: 'Neige au sol', num: 4 }], [{ text: 'neige au sol !' }, { text: 'Clocher' }, { text: 'CLOCHER' }]);
        assert.deepEqual(pl.add.map(c => c.text), ['Clocher']); assert.deepEqual(pl.dup.map(d => d.num), [4, null]);
    });
    await t('le module : 7 aides (+ ✍ amélioré), chacune lisible en consultation ; rangées dans les groupes existants ; boutons des questions', () => {
        assert.deepEqual(Object.keys(M.OPEN).sort(), [...KEYS].sort()); assert.deepEqual([...M.READONLY].sort(), [...KEYS].sort());
        const groups = Object.fromEntries(M.AIDES.flatMap(([g, l]) => l.map(([k]) => [k, g])));
        for (const k of KEYS.filter(x => x !== 'ecriture')) assert.equal(groups[k], GROUP[k], k);
        const aides = src('assets/js/heritage-enquete-photo-aides.js'); for (const g of new Set(Object.values(groups))) assert.ok(aides.includes(`['${g}', [`), `groupe existant : ${g}`);
        assert.match(aides, /const groups = \[\];/); assert.match(aides, /o\[1\]\.some\(b => b\[0\] === a\[0\]\)/);
    });
    await t('rien ne part : pas de requête ailleurs que vers l’app (ni fetch, ni IA, ni service en ligne) ; seuls liens : Wikipédia', () => {
        const m = src(MOD), php = src('lib/enquete_photo_plus8.php');
        assert.doesNotMatch(m, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|navigator\.geolocation|ollama|openai|anthropic/i);
        assert.deepEqual([...new Set([...m.matchAll(/https?:\/\/[^\s'"`)]+/g)].map(x => x[0]))], ['https://fr.wikipedia.org/wiki/$%7Bp%7D'.replace('$%7Bp%7D', '${p}')]);
        assert.doesNotMatch(php, /curl_|file_get_contents\(\s*['"]http|ai_ask|ollama/i);
        assert.match(php, /\$p\['death'\] === null/); assert.match(php, /\$p\['private'\]/); assert.match(php, /ep_media_private/); assert.match(php, /sealed_media_sql/);
        assert.doesNotMatch(m + php, /\b(DUPONT|MARTIN|BERNARD)\b/);
    });
    await t('chargé par l’app : index.php (plus8 après plus.js, ?v= bumpés), la CSS (coins carrés, sombre) ; le serveur répond aux nouvelles ops', () => {
        const idx = src('index.php');
        const a = idx.indexOf('heritage-enquete-photo-plus.js?v='), b = idx.indexOf('heritage-enquete-photo-plus8.js?v='), c = idx.indexOf('app-enquete-photo-core.js?v=');
        assert.ok(a > 0 && b > a && c > 0 && c < b, `${a} ${b} ${c}`); assert.match(idx, /enquete-photo-plus8\.css\?v=\d+/);
        assert.match(idx, /heritage-enquete-photo-aides\.js\?v=([8-9]|\d\d)/); assert.match(idx, /heritage-enquete-photo-plus\.js\?v=([2-9]|\d\d)/); assert.match(idx, /app-enquete-photo-core\.js\?v=([5-9]|\d\d)/);
        const css = src('assets/css/enquete-photo-plus8.css'); assert.match(css, /data-theme="dark"/); assert.doesNotMatch(css, /border-radius:\s*[1-9]/);
        const ep = src('lib/enquete_photo.php'); assert.match(ep, /'writings' => ep8_writings/); assert.match(ep, /'clue_import' => ep8_clue_import/); assert.match(ep, /'clue_import_undo' => ep8_clue_import_undo/);
        const plus = src('assets/js/heritage-enquete-photo-plus.js'); assert.match(plus, /data-xcone/); assert.match(plus, /undoToast\(T\('Cône de vue enregistré avec l’enquête'\)/);
    });
    await t('textes traduits dans les 7 premières langues (i18n-extract : le module et les signes de saison) ; TSV à 8 colonnes', () => {
        const X = require('../scripts/i18n-extract.js'), B = require('../scripts/i18n-build.js');
        const LEAD = /^[\s\p{Extended_Pictographic}\p{So}\p{Sm}️‍⃣·•]+/u, TRAIL = /[\s…:▾▸→↗]+$/u;
        const has = (dict, s0) => { const s = String(s0); if (dict[s] != null) return true; const lead = (s.match(LEAD) || [''])[0], rest = s.slice(lead.length), trail = (rest.match(TRAIL) || [''])[0], core = rest.slice(0, rest.length - trail.length); return dict[rest] != null || dict[core] != null || dict[lead + core] != null; };
        const shown = new Set([...C.SEASON_SIGNS.map(s => s.n), ...C.SEASONS, ...M.AIDES.flatMap(([g, l]) => [g, ...l.map(x => x[2])])]);
        for (const l of B.CORE) {
            const dict = X.loadDict(l), miss = [], f = path.join(appRoot, MOD);
            X.tCalls(f).forEach(x => { if (!/^[a-z_0-9.]+$/.test(x.text) && !has(dict, x.text)) miss.push(`${x.line} ${x.text}`); });
            X.textsOfFile(f).forEach(x => { if (!/_/.test(x.text) && !has(dict, x.text)) miss.push(`${x.line} « ${x.text} »`); }); // « Film_négatif » : un nom de page Wikipédia
            shown.forEach(s => { if (!has(dict, s)) miss.push(`« ${s} »`); });
            assert.deepEqual([...new Set(miss)], [], `${l} :\n${[...new Set(miss)].slice(0, 30).join('\n')}`);
        }
        const tsv = src('assets/i18n/src/enquete-photo-plus8.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
        tsv.slice(1).filter(x => x.trim() && !x.startsWith('#')).forEach(x => { const c = x.split(' ¦ '); assert.equal(c.length, 8, 'huit colonnes : ' + x.slice(0, 60)); c.forEach(v => assert.equal(ph(v), ph(c[0]), 'mêmes {…} : ' + x.slice(0, 60))); });
    });

    if (!chromium) results.push(['⚠', 'navigateur absent : partie navigateur sautée']);
    else {
        const out = {}; let err = null;
        try { await browserPart(out); } catch (e) { err = e; }
        await t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            await t('la grille : chaque aide dans son groupe (🌦 📷 ✨ 👪 🔍 🏠), aucun groupe ni aucune aide en double', () => {
                for (const [k, g] of Object.entries(GROUP)) assert.equal(out.grid.r[k], g, `${k} : ${out.grid.r[k]}`);
                assert.deepEqual(out.grid.dupHeads, []); assert.deepEqual(out.grid.count, []);
            });
            await t('🍂 quelle saison ? : neige + manteaux → l’hiver ; indice « Supposé » (date) ; ↶ le retire', () => {
                assert.match(out.season.text, /hiver/); assert.deepEqual(out.season.clue && [out.season.clue.cert, out.season.clue.season, out.season.clue.kind], ['supposed', 'hiver', 'date']);
                assert.match(out.season.clue.text, /hiver/); assert.equal(out.season.undo, true); assert.equal(out.season.after, 0);
            });
            await t('🕰 quelle heure ? : 16 h colle avec l’ombre (15 h au soleil), 6 h non ; l’aiguille des minutes se glisse ; indice « Supposé »', () => {
                assert.equal(out.clock.ok16, 'ok'); assert.equal(out.clock.no6, 'no'); assert.equal(out.clock.dragM, '45', JSON.stringify(out.clock));
                assert.ok(out.clock.clue); assert.equal(out.clock.clue.cert, 'supposed'); assert.match(out.clock.clue.text, /^Horloge : 6 h 45 \(ou 18 h 45\)$/); assert.equal(out.clock.clue.vs.ok, false);
            });
            await t('🔺 cône de vue (🧭 boussole, existait déjà) : sur la mini-carte ; ＋ indice « Supposé » ; enregistré avec l’enquête ; ↶ revient', () => {
                assert.equal(out.cone.map, true); assert.ok(out.cone.clue); assert.equal(out.cone.clue.cert, 'supposed'); assert.equal(out.cone.clue.az, 90); assert.match(out.cone.clue.text, /direction est/);
                assert.deepEqual(out.cone.saved && [out.cone.saved.lat, out.cone.saved.az], [45.16, 90]); assert.equal(out.cone.undo, true); assert.equal(out.cone.afterUndo, null);
            });
            await t('👓 voir en relief : coupé en deux (≈ 50 %), anaglyphe rouge = gauche (60) / cyan = droite (200), wiggle, les deux vues, ⤓ PNG, indice', () => {
                assert.match(out.stereo.cut, /^(4[8-9]|5[0-2]) %$/); assert.match(out.stereo.info, /Deux vues/);
                assert.ok(Math.abs(out.stereo.r - 60) <= 40 && out.stereo.g >= 150 && out.stereo.b >= 150, JSON.stringify(out.stereo));
                assert.equal(out.stereo.wiggle, 'wiggle'); assert.ok(out.stereo.sideW > out.stereo.w); assert.match(out.stereo.png, /anaglyphe\.png$/); assert.equal(out.stereo.clue, true);
            });
            await t('🎞 négatif → positif : N&B inversé ; couleur sans masque orange (bord → noir, gris neutre) ; nouvelle image (copie) puis ↶ ; l’originale reste', () => {
                assert.ok(out.neg.bwCenter[0] > out.neg.bwEdge[0], JSON.stringify(out.neg));
                assert.ok(out.neg.colCenter.every(v => v > 200), JSON.stringify(out.neg)); const [r, g, b] = out.neg.colMid; assert.ok(Math.max(r, g, b) - Math.min(r, g, b) <= 20, JSON.stringify(out.neg));
                assert.ok(out.neg.inCenter[0] < 80, 'le négatif affiché ne change pas'); assert.equal(out.neg.swatch, true);
                assert.equal(out.neg.added, 1); assert.match(out.neg.addedTitle, /positif/); assert.equal(out.neg.undo, true); assert.equal(out.neg.afterUndo, 0); assert.equal(out.neg.original, true); assert.equal(out.neg.clue, true);
            });
            await t('🧵 panorama : deux photos, la seconde glissée, opacité de chevauchement, ⤓ PNG (vrai PNG), indice « même lieu »', () => {
                assert.equal(out.pano.moved, true); assert.equal(out.pano.opacity, '0.4'); assert.equal(out.pano.first, '1'); assert.match(out.pano.ov, /Chevauchement/);
                assert.match(out.pano.png, /panorama\.png$/); assert.equal(out.pano.pngSig, 'PNG'); assert.ok(out.pano.pngW > 300); assert.equal(out.pano.clue, true);
            });
            await t('✍ écritures connues de la famille : seulement Jeanne LACOMBE (décédée) — ni Pierre (vivant), ni Louis (confidentiel), ni le portrait ; lettre et signature ; indice « Supposé »', () => {
                const w = out.writingsApi; assert.deepEqual(w.people.map(x => x.name), ['Jeanne LACOMBE']); assert.equal(w.samples.length, 2);
                assert.deepEqual(w.samples.map(s => s.kind).sort(), ['document', 'signature']); assert.ok(w.samples.every(s => s.media_id !== out.seed.m.photoJ && s.media_id !== out.seed.m.lettreP && s.media_id !== out.seed.m.lettreL));
                const sig = w.samples.find(s => s.kind === 'signature'); assert.ok(sig.x > 0 && sig.x < 1 && sig.w <= 1, 'zone en 0–1');
                assert.ok(out.writ.people.some(x => /Jeanne LACOMBE/.test(x))); assert.ok(!out.writ.people.some(x => /DURAND|MAZAUD/.test(x))); assert.equal(out.writ.noAi, true);
                assert.match(out.writ.cap, /Jeanne LACOMBE/); assert.notEqual(out.writ.cap, out.writ.cap2); assert.match(out.writ.n, /1/);
                assert.ok(out.writ.clue); assert.equal(out.writ.clue.cert, 'supposed'); assert.equal(out.writ.clue.src, 'compare'); assert.match(out.writ.clue.text, /Jeanne LACOMBE/);
            });
            await t('👪 enquêter à plusieurs : fichier exporté (format, nom, sans « visage ») ; fichier du cousin : 2 nouveaux, 1 doublon, « apporté par Paul DURAND », ↶ retire le lot', () => {
                assert.match(out.share.name, /enquete-a-plusieurs\.json$/); assert.equal(out.share.format, 'lcnda-enquete-photo-partage'); assert.equal(out.share.from, 'Jeanne LACOMBE'); assert.equal(out.share.savedFrom, 'Jeanne LACOMBE');
                assert.ok(out.share.n >= 4); assert.equal(out.share.visage, false); assert.ok(out.share.keys.includes('certainty') && out.share.keys.includes('text'));
                assert.deepEqual([out.imp.add, out.imp.dup, out.imp.who, out.imp.script], [3, 1, 'Paul DURAND', false]);
                assert.equal(out.imp.added, 3); assert.equal(out.imp.brought.length, 3); assert.ok(out.imp.brought.every(c => /^Apporté par Paul DURAND/.test(c.why) && c.src === 'famille'), JSON.stringify(out.imp.brought));
                assert.ok(out.imp.brought.some(c => c.kind === 'autre' && c.cert === 'proven')); assert.ok(out.imp.brought.some(c => c.from === 1921));
                assert.equal(out.imp.undo, true); assert.equal(out.imp.afterUndo, 0);
            });
            await t('390 px, clair et sombre : les 7 aides ne débordent pas ; le fond suit le thème', () => {
                for (const th of ['light', 'dark']) for (const [k, n] of Object.entries(out.narrow[th])) { assert.equal(n.page, true, `${th}/${k}`); assert.equal(n.dlg, true, `${th}/${k}`); assert.deepEqual(n.bad, [], `${th}/${k}`); }
                assert.notEqual(out.narrow.light.saison.bg, out.narrow.dark.saison.bg, JSON.stringify(out.narrow.light.saison));
            });
            await t('consultation : les 7 aides se lisent (la saison se calcule) ; ni ＋ Indice, ni import, ni nouvelle image ; aucune écriture ; rien vers Internet', () => {
                for (const k of KEYS) { assert.equal(out.ro[k].write, 0, k); assert.equal(out.ro[k].submit, 'Fermer', k); }
                assert.equal(out.ro.seasonReads, true); assert.equal(out.ro.cone, 0); assert.deepEqual(out.ro.posts, []); assert.deepEqual(out.ro.ext, []);
            });
            await t('aucune erreur JS', () => assert.deepEqual(out.errs, []));
        }
    }
    let fail = 0;
    for (const [s, n, m] of results) { console.log(`${s} ${n}${m ? '\n    ' + m : ''}`); if (s === '✗') fail++; }
    console.log(`\n${results.filter(r => r[0] === '✓').length} ✓, ${fail} ✗`);
    process.exit(fail ? 1 : 0);
})();
