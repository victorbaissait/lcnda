'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📷 Vue d'ensemble et zooms · 🎞 Enquête vidéo (maquette-enquete-photo-video.html, parties 1 et 2) :
 *   node tests/test-enquete-photo-video.js            (SHOTS=dossier pour garder des captures)
 *  La suite (📰 fragments de journal, 🔎 « Déjà dans l'app ? », consultation) : tests/test-enquete-photo-video-2.js.
 *  1. Sans navigateur (assets/js/app-epv-core.js) : 🪄 placer un gros plan sur une image inventée (position connue, erreur < 2 %) ;
 *     l'image la plus nette (variance du laplacien) ; les temps « 1:05 » ; les 8 sens d'une image.
 *  2. Navigateur, une base d'essai (images inventées : formes et texte, une petite vidéo faite avec ffmpeg) :
 *     📷 l'onglet « Vue d'ensemble et zooms » : ＋ un zoom (une autre photo) placé tout seul (erreur < 3 %) puis ↶ Annuler ;
 *     ✂ un cadre tracé ; côte à côte / avant-après ; indices et personnes étiquetées sur un zoom ; note ; supprimer + ↶ ; tout est gardé.
 *     🎞 une enquête vidéo : ✂ un zoom à un moment, ＋ un passage (de… à…), des repères sur la frise (un clic saute au moment et ouvre
 *     le zoom), ⏸ arrêt sur image → photo dans les Documents (+ ↶), ✨ image la plus nette, 🐢 ralenti, 🗣 qui parle + transcription,
 *     l'image gardée ouverte en Enquête photo ; « ＋ Nouvelle enquête vidéo » dans Enquêtes › 📷 ; 390 px, sombre ; aucune erreur JS.
 * Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE). Aucun visage, aucune marque : des rectangles, des ronds, du texte.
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
const C = require('../assets/js/app-epv-core.js');

/* ═════ 1. sans navigateur ═════ */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** une image inventée : des rectangles et des ronds de couleur sur un fond (RGBA) */
function synth(w, h, seed) {
    const r = rng(seed), d = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) { d[i * 4] = 200; d[i * 4 + 1] = 190; d[i * 4 + 2] = 170; d[i * 4 + 3] = 255; }
    for (let k = 0; k < 90; k++) {
        const x0 = Math.floor(r() * w), y0 = Math.floor(r() * h), ww = 4 + Math.floor(r() * w / 6), hh = 4 + Math.floor(r() * h / 6), c = [r() * 255, r() * 255, r() * 255], round = r() < 0.4;
        for (let y = y0; y < Math.min(h, y0 + hh); y++) for (let x = x0; x < Math.min(w, x0 + ww); x++) {
            if (round && ((x - x0 - ww / 2) ** 2 / (ww * ww / 4) + (y - y0 - hh / 2) ** 2 / (hh * hh / 4)) > 1) continue;
            const o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2];
        }
    }
    return d;
}
function crop(src, W, rect, k) { // un morceau agrandi k fois (plus proche voisin + un peu de flou : « une autre photo prise de près »)
    const w = Math.round(rect.w * k), h = Math.round(rect.h * k), d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const sx = Math.min(W - 1, Math.floor(rect.x + x / k)), sy = Math.floor(rect.y + y / k), o = (y * w + x) * 4, s = (sy * W + sx) * 4; d[o] = src[s]; d[o + 1] = src[s + 1]; d[o + 2] = src[s + 2]; d[o + 3] = 255; }
    return { rgba: d, w, h };
}
function nodePart() {
    const out = {};
    const W = 480, H = 320, over = synth(W, H, 7);
    out.place = [[0.55, 0.35, 0.25, 0.25], [0.1, 0.6, 0.3, 0.3], [0.4, 0.05, 0.15, 0.2]].map(([x, y, w, h]) => {
        const rect = { x: Math.round(x * W), y: Math.round(y * H), w: Math.round(w * W), h: Math.round(h * H) };
        const r = C.placeZoom({ rgba: over, w: W, h: H }, crop(over, W, rect, 3));
        return { err: Math.max(Math.abs(r.x - rect.x / W), Math.abs(r.y - rect.y / H), Math.abs(r.w - rect.w / W), Math.abs(r.h - rect.h / H)), score: r.score, sure: r.sure };
    });
    // l'image la plus nette : la même image, floutée plus ou moins
    const blur = (d, w, h, n) => { let a = d; for (let k = 0; k < n; k++) { const b = new Uint8ClampedArray(a.length); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) { let s = 0, m = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; s += a[(Y * w + X) * 4 + c]; m++; } b[(y * w + x) * 4 + c] = s / m; } a = b; } return a; };
    const small = synth(120, 80, 3);
    out.sharp = C.sharpest([{ t: 0.5, rgba: blur(small, 120, 80, 3), w: 120, h: 80 }, { t: 0.6, rgba: small, w: 120, h: 80 }, { t: 0.7, rgba: blur(small, 120, 80, 1), w: 120, h: 80 }]);
    out.times = [C.mmss(65), C.mmss(5.25, true), C.parseTime('1:05'), C.parseTime('0:02,5'), C.parseTime('abc')];
    const tiny = new Uint8ClampedArray([1, 0, 0, 255, 2, 0, 0, 255, 3, 0, 0, 255, 4, 0, 0, 255, 5, 0, 0, 255, 6, 0, 0, 255]); // 3 × 2
    out.dih = C.DIHEDRAL.map(t => { const r = C.dihedral(tiny, 3, 2, t); return `${t}:${r.w}x${r.h}:${Array.from({ length: r.w * r.h }, (_, i) => r.data[i * 4]).join('')}`; });
    out.undoRect = C.undoDihedralRect({ x: 0.1, y: 0.2, w: 0.3, h: 0.4 }, 'r90');
    return out;
}

/* ═════ 2. navigateur ═════ */
async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-epvid-'));
    const dir = path.join(tmp, 'data'), media = path.join(dir, 'media'); fs.mkdirSync(media, { recursive: true });
    // une petite vidéo (4 s, mire de couleurs avec un compteur) : seulement des formes et des chiffres
    const ff = spawnSync('/usr/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=10', '-t', '4', '-c:v', 'libvpx', '-b:v', '400k', '-an', path.join(media, 'film.webm')], { encoding: 'utf8' });
    if (ff.status !== 0) throw new Error(`ffmpeg : ${ff.stderr}`);
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    // la vue d'ensemble 600 × 400 (formes et texte) ; le gros plan : le rectangle x 330–479, y 140–239 agrandi 3 fois (soit 0,55 ; 0,35 ; 0,25 ; 0,25)
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1),(2,'Paul','DURAND','male','deceased',0)");
mt_srand(7); $im = imagecreatetruecolor(600, 400); imagefill($im, 0, 0, imagecolorallocate($im, 205, 195, 170));
for ($k = 0; $k < 140; $k++) { $c = imagecolorallocate($im, mt_rand(0, 255), mt_rand(0, 255), mt_rand(0, 255)); $x = mt_rand(0, 590); $y = mt_rand(0, 390); $w = mt_rand(6, 90); $h = mt_rand(6, 70);
  if ($k % 3) { imagefilledrectangle($im, $x, $y, $x + $w, $y + $h, $c); } else { imagefilledellipse($im, $x, $y, $w, $h, $c); } }
imagestring($im, 5, 350, 180, 'VALOMBRE 1912', imagecolorallocate($im, 0, 0, 0));
imagepng($im, MEDIA_DIR . '/ensemble.png');
$z = imagecreatetruecolor(450, 300); imagecopyresampled($z, $im, 0, 0, 330, 140, 450, 300, 150, 100); imagejpeg($z, MEDIA_DIR . '/gros-plan.jpg', 90);
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail, date_text) VALUES(?, ?, ?, ?, ?)");
$ins->execute(['La place de VALOMBRE', 'image', 'ensemble.png', 'ensemble.png', '1912']); $over = (int) $pdo->lastInsertId();
$ins->execute(['La plaque, de près', 'image', 'gros-plan.jpg', 'gros-plan.jpg', '1912']); $close = (int) $pdo->lastInsertId();
$ins->execute(['Film de famille LACOMBE', 'video', 'film.webm', '', '1965']); $vid = (int) $pdo->lastInsertId();
// une étiquette posée à la main sur la vue d'ensemble, dans le coin du gros plan
$pdo->exec("CREATE TABLE IF NOT EXISTS media_tags (id INTEGER PRIMARY KEY AUTOINCREMENT, media_id INTEGER NOT NULL, person_id INTEGER NOT NULL, x REAL NOT NULL DEFAULT 0, y REAL NOT NULL DEFAULT 0, w REAL NOT NULL DEFAULT 0, h REAL NOT NULL DEFAULT 0, confidence TEXT NOT NULL DEFAULT 'certain', note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, tag_type TEXT DEFAULT 'person')");
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h) VALUES(?, 1, 60, 40, 8, 10)")->execute([$over]);
echo json_encode(['over' => $over, 'close' => $close, 'vid' => $vid]);`));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) errs.push(m.text()); });
        // rien ne part ailleurs (les tuiles des cartes de l'app mises à part : elles ne viennent pas de ces outils)
        p.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) out.outside = (out.outside || []).concat(u); });
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoZooms && window.LCNDA_EXT?.enqueteVideo && window.LCNDA_EXT?.epvKit && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        await sleep(400);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const api = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }).then(r => r?.result ?? r, e => ({ error: e.message })), [op, b]);
        const undoClick = async () => { await sleep(200); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(600); return ok; };
        const lastToast = () => p.evaluate(() => [...document.querySelectorAll('.toast, [class*="toast"]')].map(t => t.textContent.trim()).filter(t => t.length > 3 && !/^↶ Annuler$/.test(t)).pop() || '');

        /* ═════ 📷 Vue d'ensemble et zooms ═════ */
        const q = await post('create', { media_ids: [seed.over], title: 'La place de VALOMBRE' });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(300);
        out.tabLabel = await p.$eval('dialog.ep-dlg [data-ep-panel="zooms"]', b => b.textContent);
        await p.click('dialog.ep-dlg [data-ep-panel="zooms"]');
        await p.waitForSelector('dialog.ep-dlg .epz-left [data-epz-over-box] img', { timeout: 15000 });
        await p.waitForFunction(() => document.querySelector('dialog.ep-dlg .epz-left [data-epz-over-box] img')?.complete, null, { timeout: 10000 });
        out.layout = await p.evaluate(() => { const d = document.querySelector('dialog.ep-dlg'), l = d.querySelector('.ep-main > .ep-left'), z = d.querySelector('.ep-main > .epz-left'); return { tab: d.dataset.epTab, leftHidden: getComputedStyle(l).display === 'none', zoomShown: getComputedStyle(z).display !== 'none' && z.getBoundingClientRect().width > 300 }; });
        // ＋ un zoom fait d'une autre photo (le choix du média : la photo prise de près) → 🪄 placé tout seul
        await p.evaluate(m => { window.LCNDA_PICKER.openMediaPicker = async () => ({ id: m, title: 'La plaque, de près', filename: 'gros-plan.jpg' }); }, seed.close);
        await p.click('dialog.ep-dlg [data-epz="add"]');
        await p.waitForFunction(() => { const s = window.LCNDA_EXT.enquetePhotoZooms.state(window.LCNDA_EXT.enquetePhoto.current.api()); return (s?.data?.zooms || []).some(z => z.data?.auto); }, null, { timeout: 30000 }).catch(async e => { throw new Error(`${e.message} · ${await lastToast()} · ${errs.join(' | ')}`); });
        await sleep(300);
        const zoomsNow = async () => (await api('zv_get', { id: q.id })).zooms;
        let zs = await zoomsNow();
        const auto = zs.find(z => z.kind === 'photo');
        out.auto = { x: auto.x, y: auto.y, w: auto.w, h: auto.h, score: auto.data.auto.score, media: auto.media_id, base: auto.base_media_id, toast: await lastToast() };
        out.frames = await p.$$eval('dialog.ep-dlg [data-epz-frame]', b => b.length);
        out.mag = await p.$eval('dialog.ep-dlg [data-epz-mag]', e => e.textContent).catch(() => '');
        await shot('zooms-auto.png');
        // ↶ Annuler : le cadre revient où il était avant 🪄 ; puis 🪄 encore
        out.undoAuto = await undoClick();
        zs = await zoomsNow(); out.afterUndo = zs.find(z => z.id === auto.id);
        await p.click('dialog.ep-dlg [data-epz="auto"]');
        await p.waitForFunction(id => { const s = window.LCNDA_EXT.enquetePhotoZooms.state(window.LCNDA_EXT.enquetePhoto.current.api()); const z = (s?.data?.zooms || []).find(x => x.id === id); return z && Math.abs(z.x - 0.35) > 0.05; }, auto.id, { timeout: 30000 });
        zs = await zoomsNow(); out.again = zs.find(z => z.id === auto.id);
        // la personne étiquetée dans le cadre ; les deux vues
        out.people = await p.$eval('dialog.ep-dlg .epz-facts', e => e.textContent);
        out.sideFigs = await p.$$eval('dialog.ep-dlg .epz-side figure', f => f.length);
        await p.click('dialog.ep-dlg [data-epz-view="slider"]'); await sleep(200);
        out.slider = await p.$$eval('dialog.ep-dlg [data-epz-slider]', s => s.length);
        await p.fill('dialog.ep-dlg [data-epz-slider]', '20').catch(() => {}); await p.$eval('dialog.ep-dlg [data-epz-slider]', s => { s.value = '20'; s.dispatchEvent(new Event('input', { bubbles: true })); });
        out.cut = await p.$eval('dialog.ep-dlg .epz-ba', e => e.style.getPropertyValue('--epz-cut'));
        await p.click('dialog.ep-dlg [data-epz-view="side"]'); await sleep(200);
        // un indice sur le zoom
        await p.evaluate(zid => window.LCNDA_EXT.enquetePhoto.current.api().addClue({ text: 'Plaque « VALOMBRE 1912 »', kind: 'texte', certainty: 'probable', data: { zoom_id: zid } }), auto.id);
        await sleep(600); await p.evaluate(() => window.LCNDA_EXT.enquetePhotoZooms.paint(window.LCNDA_EXT.enquetePhoto.current.api())); await sleep(300);
        out.clueChip = await p.$$eval('dialog.ep-dlg [data-epz-clue]', b => b.map(x => x.textContent));
        // la note du zoom, son nom
        await p.fill('dialog.ep-dlg [data-epz-label]', 'La plaque de la mairie'); await p.$eval('dialog.ep-dlg [data-epz-label]', i => i.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(500);
        await p.fill('dialog.ep-dlg [data-epz-note]', 'Même texte que sur la carte postale'); await p.$eval('dialog.ep-dlg [data-epz-note]', i => i.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(500);
        out.colorField = await p.$$eval('dialog.ep-dlg [data-epz-color] input', i => i.length);
        // ✂ un cadre tracé dans la photo
        await p.click('dialog.ep-dlg [data-epz="draw"]'); await sleep(200);
        const box = await p.$eval('dialog.ep-dlg [data-epz-over-box]', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
        await p.mouse.move(box.x + box.w * 0.05, box.y + box.h * 0.05); await p.mouse.down(); await p.mouse.move(box.x + box.w * 0.2, box.y + box.h * 0.25, { steps: 6 }); await p.mouse.up(); await sleep(700);
        zs = await zoomsNow(); const fr = zs.find(z => z.kind === 'frame');
        out.drawn = fr ? { x: fr.x, y: fr.y, w: fr.w, h: fr.h } : null;
        out.drawnView = await p.$$eval('dialog.ep-dlg .epz-crop', c => c.length);
        // déplacer le cadre tracé à la main (le cadre choisi : on le glisse)
        const fb = await p.$eval(`dialog.ep-dlg [data-epz-frame="${fr.id}"]`, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        await p.mouse.move(fb.x, fb.y); await p.mouse.down(); await p.mouse.move(fb.x + box.w * 0.1, fb.y + box.h * 0.1, { steps: 6 }); await p.mouse.up(); await sleep(700);
        zs = await zoomsNow(); out.moved = zs.find(z => z.id === fr.id);
        // supprimer + ↶
        await p.click('dialog.ep-dlg [data-epz="del"]'); await sleep(600);
        out.afterDel = (await zoomsNow()).length;
        out.undoDel = await undoClick();
        out.afterRestore = (await zoomsNow()).length;
        // le côté : la liste, la case « fragments de journal »
        out.sideList = await p.$$eval('dialog.ep-dlg [data-epz-open]', b => b.map(x => x.textContent));
        out.journalBox = await p.$$eval('dialog.ep-dlg [data-epz-journal]', b => b.length);
        await shot('zooms.png');
        // tout est gardé : on referme, on rouvre
        await p.evaluate(() => document.querySelector('dialog.ep-dlg').close()); await sleep(300);
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(300);
        out.reopenLabel = await p.$eval('dialog.ep-dlg [data-ep-panel="zooms"]', b => b.textContent);
        const zg = await api('zv_get', { id: q.id });
        out.saved = { n: zg.zooms.length, label: zg.zooms.find(z => z.id === auto.id)?.label, note: zg.zooms.find(z => z.id === auto.id)?.note, tags: zg.tags.map(t => t.name) };
        await p.evaluate(() => document.querySelector('dialog.ep-dlg').close()); await sleep(200);

        /* ═════ 🎞 Enquête vidéo ═════ */
        const vq = await post('create', { media_ids: [seed.vid], title: 'Film de famille LACOMBE', kind: 'video' });
        out.vKind = (await api('get', { id: vq.id })).inquiry.kind;
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), vq.id); // l'enquête photo passe la main à l'enquête vidéo
        await p.waitForSelector('dialog.evd-dlg video[data-evd-video]', { timeout: 15000 });
        await p.waitForFunction(() => document.querySelector('dialog.evd-dlg video')?.readyState >= 1, null, { timeout: 15000 });
        out.vOpen = await p.evaluate(() => ({ ep: !!document.querySelector('dialog.ep-dlg[open]'), dur: document.querySelector('dialog.evd-dlg video').duration }));
        const seek = t => p.evaluate(t => new Promise(r => { const v = document.querySelector('dialog.evd-dlg video'); v.pause(); v.addEventListener('seeked', () => r(), { once: true }); v.currentTime = t; }), t);
        await seek(1); await sleep(200);
        // ✂ un zoom à ce moment
        await p.click('dialog.evd-dlg [data-evd="draw"]'); await sleep(150);
        const ov = await p.$eval('dialog.evd-dlg [data-evd-overlay]', e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
        out.overlay = ov;
        await p.mouse.move(ov.x + ov.w * 0.25, ov.y + ov.h * 0.25); await p.mouse.down(); await p.mouse.move(ov.x + ov.w * 0.5, ov.y + ov.h * 0.6, { steps: 6 }); await p.mouse.up(); await sleep(700);
        let vz = (await api('zv_get', { id: vq.id })).zooms;
        const m1 = vz.find(z => z.kind === 'moment');
        out.moment = m1 ? { t: m1.t_from, x: m1.x, y: m1.y, w: m1.w, h: m1.h, base: m1.base_media_id } : null;
        // ＋ un passage de 2 s à 3 s
        await seek(2); await p.click('dialog.evd-dlg [data-evd="pass"]'); await sleep(200); await seek(3); await p.click('dialog.evd-dlg [data-evd="pass"]'); await sleep(700);
        vz = (await api('zv_get', { id: vq.id })).zooms; const pass = vz.find(z => z.kind === 'moment' && z.t_to != null);
        out.pass = pass ? { a: pass.t_from, b: pass.t_to } : null;
        out.markers = await p.$$eval('dialog.evd-dlg [data-evd-mk]', b => b.map(x => ({ t: x.textContent, pass: x.classList.contains('is-pass') })));
        // un clic sur un repère : la vidéo saute au moment, le zoom s'ouvre
        await seek(0);
        await p.click(`dialog.evd-dlg [data-evd-mk="${m1.id}"]`); await sleep(500);
        out.jump = await p.evaluate(() => ({ t: document.querySelector('dialog.evd-dlg video').currentTime, title: document.querySelector('dialog.evd-dlg .evd-zoom h3')?.textContent || '', areas: document.querySelectorAll('dialog.evd-dlg [data-evd-area]').length, sel: window.LCNDA_EXT.enqueteVideo.current.sel }));
        await p.waitForSelector('dialog.evd-dlg [data-evd-shot] canvas', { timeout: 10000 }).catch(() => {});
        out.shot = await p.$$eval('dialog.evd-dlg [data-evd-shot] canvas', c => c.map(x => [x.width, x.height]));
        // nom et note du zoom
        await p.fill('dialog.evd-dlg [data-evd-label]', 'Les mariés sortent'); await p.$eval('dialog.evd-dlg [data-evd-label]', i => i.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(500);
        // ✨ l'image la plus nette autour du moment
        await p.click('dialog.evd-dlg [data-evd-z="sharp"]');
        await p.waitForFunction(id => (window.LCNDA_EXT.enqueteVideo.current.z.zooms.find(z => z.id === id)?.data || {}).sharp_t != null, m1.id, { timeout: 30000 });
        vz = (await api('zv_get', { id: vq.id })).zooms; out.sharpT = vz.find(z => z.id === m1.id).data.sharp_t;
        // 📷 garder comme photo (dans les Documents), puis l'ouvrir en enquête photo
        await p.click('dialog.evd-dlg [data-evd-z="keep"]');
        await p.waitForFunction(id => !!(window.LCNDA_EXT.enqueteVideo.current.z.zooms.find(z => z.id === id)?.data || {}).frame_media_id, m1.id, { timeout: 20000 });
        vz = (await api('zv_get', { id: vq.id })); const fmid = vz.zooms.find(z => z.id === m1.id).data.frame_media_id;
        const fm = vz.media.find(m => Number(m.id) === Number(fmid));
        out.frame = { title: fm?.title, file: fm?.filename, toast: await lastToast() };
        out.frameHttp = await p.evaluate(f => fetch('media/' + encodeURIComponent(f)).then(r => [r.status, r.headers.get('content-type')]), fm.filename);
        await sleep(300);
        out.frameDims = await p.evaluate(f => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => r(null); i.src = 'media/' + encodeURIComponent(f); }), fm.filename);
        // ⏸ arrêt sur image (bouton du haut) + ↶ Annuler : l'image quitte les Documents
        await seek(2.5);
        const before = await p.evaluate(() => window.LCNDA_APP.api('media_list', {}).then(d => (d.media || d.items || []).length, () => -1));
        await p.click('dialog.evd-dlg [data-evd="frame"]'); await sleep(1500);
        out.frameToast = await lastToast();
        out.frameDb = JSON.parse(php(String.raw`require 'lib/bootstrap.php'; echo json_encode(db()->query("SELECT title FROM media WHERE title LIKE 'Arrêt sur image%' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN));`));
        out.undoFrame = await undoClick();
        out.frameDbAfter = JSON.parse(php(String.raw`require 'lib/bootstrap.php'; echo json_encode(db()->query("SELECT title FROM media WHERE title LIKE 'Arrêt sur image%' ORDER BY id")->fetchAll(PDO::FETCH_COLUMN));`));
        void before;
        // 🐢 ralenti
        await p.click('dialog.evd-dlg [data-evd="slow"]'); out.rate1 = await p.evaluate(() => document.querySelector('dialog.evd-dlg video').playbackRate);
        await p.click('dialog.evd-dlg [data-evd="slow"]'); out.rate2 = await p.evaluate(() => document.querySelector('dialog.evd-dlg video').playbackRate);
        await p.click('dialog.evd-dlg [data-evd="slow"]'); out.rate3 = await p.evaluate(() => document.querySelector('dialog.evd-dlg video').playbackRate);
        // 🗣 qui parle, la transcription
        await seek(0.5); await p.click('dialog.evd-dlg [data-evd="speak"]'); await sleep(700);
        await p.fill('dialog.evd-dlg [data-evd-who]', 'Paul DURAND'); await p.$eval('dialog.evd-dlg [data-evd-who]', i => i.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(500);
        await p.fill('dialog.evd-dlg [data-evd-tr]', 'Approchez, on va faire la photo !'); await p.$eval('dialog.evd-dlg [data-evd-tr]', i => i.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(500);
        vz = (await api('zv_get', { id: vq.id })).zooms; const sp = vz.find(z => z.kind === 'speech');
        out.speech = sp ? { who: sp.label, tr: sp.data.transcript, a: sp.t_from, b: sp.t_to } : null;
        out.speechMk = await p.$$eval('dialog.evd-dlg [data-evd-sp]', b => b.map(x => x.textContent));
        // un indice et une personne reliée (les mêmes que l'enquête photo)
        await p.click('dialog.evd-dlg [data-evd-tab="clues"]'); await sleep(200);
        await p.click('dialog.evd-dlg [data-evd-c="add"]'); await p.waitForSelector('dialog[open] form input[name="text"]', { timeout: 5000 });
        await p.fill('dialog[open] form input[name="text"]', 'Robe de mariée courte : années 1960'); await p.fill('dialog[open] form input[name="date_from"]', '1958'); await p.fill('dialog[open] form input[name="date_to"]', '1970');
        await p.evaluate(() => { const f = [...document.querySelectorAll('dialog[open] form')].pop(); f.requestSubmit ? f.requestSubmit() : f.submit(); }); await sleep(900);
        const vg = await api('get', { id: vq.id });
        out.vClues = vg.inquiry.clues.map(c => [c.text, c.date_from, c.date_to]);
        out.vClueList = await p.$$eval('dialog.evd-dlg .evd-clues li', l => l.length);
        await p.evaluate(() => { window.LCNDA_PICKER.openPicker = async () => ({ id: 1, label: 'Jean MAZAUD' }); });
        await p.click('dialog.evd-dlg [data-evd-tab="links"]'); await sleep(200); await p.click('dialog.evd-dlg [data-evd-link="person"]'); await sleep(800);
        out.vLinks = (await api('get', { id: vq.id })).inquiry.links.map(l => [l.kind, l.label]);
        await shot('video.png');
        // l'image gardée ouverte en enquête photo
        await p.click('dialog.evd-dlg [data-evd-tab="zooms"]'); await sleep(200);
        await p.click(`dialog.evd-dlg [data-evd-open="${m1.id}"]`); await sleep(500);
        await p.click('dialog.evd-dlg [data-evd-z="photo"]');
        await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 }); await sleep(300);
        out.framePhoto = await p.evaluate(() => { const a = window.LCNDA_EXT.enquetePhoto.current.api(); return { kind: a.inq.kind, img: a.images.length, title: a.inq.title, video: !!document.querySelector('dialog.evd-dlg[open]') }; });
        await p.evaluate(() => document.querySelector('dialog.ep-dlg').close()); await sleep(200);

        /* « Nouvelle enquête vidéo » dans Enquêtes › 📷 */
        await p.evaluate(() => { const S = window.LCNDA_APP.state; S.enquetesTab = 'photo'; window.LCNDA_APP.setModule?.('enquetes'); }); await sleep(1200);
        out.newBtn = await p.$$eval('[data-eps-new-video], #new-video-inquiry', b => b.length);
        out.kindBadge = await p.evaluate(() => [...document.querySelectorAll('#workspace .ui-card')].map(c => c.textContent).filter(t => /Vidéo/.test(t)).length);
        await p.click('[data-eps-new-video]').catch(() => {}); await p.waitForSelector('dialog[open] select[name="video"]', { timeout: 8000 });
        out.newDlg = await p.$$eval('dialog[open] select[name="video"] option', o => o.map(x => x.textContent));
        await p.selectOption('dialog[open] select[name="video"]', String(seed.vid)); await p.fill('dialog[open] input[name="title"]', 'Le film, encore');
        await p.evaluate(() => { const f = [...document.querySelectorAll('dialog[open] form')].pop(); f.requestSubmit(); });
        await p.waitForSelector('dialog.evd-dlg video', { timeout: 15000 }); await sleep(500);
        out.newTitle = await p.$eval('dialog.evd-dlg [data-evd-name]', i => i.value);

        /* 390 px, sombre */
        const overflow = sel => p.evaluate(s => { const d = [...document.querySelectorAll(s)].pop(); if (!d) return { none: true }; const bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1) && !e.closest('.evd-tl'); }).map(e => e.className || e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, sel);
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await p.evaluate(() => { const A = window.LCNDA_APP, d = A.readDesignSettings(); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); A.applyDesign(); }); await sleep(400); // le thème sombre de l'app
        out.narrowVideo = await overflow('dialog.evd-dlg');
        out.darkVideo = await p.$eval('dialog.evd-dlg', e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]);
        await p.evaluate(() => document.querySelector('dialog.evd-dlg').close()); await sleep(200);
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector('dialog.ep-dlg .ep-chip', { timeout: 15000 });
        await p.click('dialog.ep-dlg [data-ep-panel="zooms"]'); await p.waitForSelector('dialog.ep-dlg .epz-left [data-epz-over-box] img', { timeout: 15000 }); await sleep(300);
        await p.click(`dialog.ep-dlg [data-epz-frame="${auto.id}"]`).catch(() => {}); await sleep(500);
        out.narrowZoom = await overflow('dialog.ep-dlg');
        await shot('zooms-390.png');
        out.errs = errs;
    } finally { await browser.close().catch(() => {}); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, '\n   ', e.message]); } };
    const N = nodePart();
    t('🪄 placer un gros plan tout seul (image inventée, 3 positions connues) : erreur < 2 %, sûr', () => {
        for (const r of N.place) { assert.ok(r.err < 0.02, JSON.stringify(N.place)); assert.ok(r.sure && r.score > 0.8, JSON.stringify(r)); }
    });
    t('✨ la plus nette (variance du laplacien) : l’image pas floue', () => { assert.equal(N.sharp.best.t, 0.6); assert.equal(N.sharp.all.length, 3); });
    t('les temps : 1:05, 0:05,2 ; lus « 1:05 », « 0:02,5 » ; rien pour « abc »', () => { assert.equal(N.times[0], '1:05'); assert.match(N.times[1], /^0:05[,.][23]$/); assert.equal(N.times[2], 65); assert.equal(N.times[3], 2.5); assert.equal(N.times[4], null); });
    t('les 8 sens d’une image (tournée, retournée) et le cadre ramené sur l’image d’origine', () => {
        assert.deepEqual(N.dih, ['r0:3x2:123456', 'r90:2x3:415263', 'r180:3x2:654321', 'r270:2x3:362514', 'f0:3x2:321654', 'f90:2x3:635241', 'f180:3x2:456123', 'f270:2x3:142536']);
        assert.ok(Math.abs(N.undoRect.x - 0.2) < 1e-9 && Math.abs(N.undoRect.y - 0.6) < 1e-9 && Math.abs(N.undoRect.w - 0.4) < 1e-9 && Math.abs(N.undoRect.h - 0.3) < 1e-9, JSON.stringify(N.undoRect));
    });
    if (!chromium) { results.push(['-', 'navigateur absent : partie navigateur sautée']); }
    else {
        const out = {};
        try { await browserPart(out); } catch (e) { results.push(['✗', 'navigateur', '\n   ', e.stack]); }
        if (out.auto) {
            t('📷 un onglet « Vue d’ensemble et zooms » qui prend la place de la photo', () => { assert.match(out.tabLabel, /Vue d’ensemble et zooms/); assert.deepEqual(out.layout, { tab: 'zooms', leftHidden: true, zoomShown: true }); });
            t('＋ un zoom (une autre photo prise de près) : 🪄 placé tout seul sur la vue d’ensemble, erreur < 3 %', () => {
                const e = Math.max(Math.abs(out.auto.x - 0.55), Math.abs(out.auto.y - 0.35), Math.abs(out.auto.w - 0.25), Math.abs(out.auto.h - 0.25));
                assert.ok(e < 0.03, JSON.stringify(out.auto)); assert.ok(out.auto.score > 0.8, JSON.stringify(out.auto));
                assert.match(out.auto.toast, /placé tout seul/); assert.equal(out.frames, 1); assert.match(out.mag, /×\s*3/);
            });
            t('↶ Annuler remet le cadre où il était ; 🪄 encore le replace', () => {
                assert.equal(out.undoAuto, true); assert.ok(Math.abs(out.afterUndo.x - 0.35) < 1e-6, JSON.stringify(out.afterUndo));
                assert.ok(Math.abs(out.again.x - 0.55) < 0.03 && Math.abs(out.again.y - 0.35) < 0.03, JSON.stringify(out.again));
            });
            t('le zoom : côte à côte, avant / après (curseur), la personne déjà étiquetée dans le cadre, l’indice relié', () => {
                assert.equal(out.sideFigs, 2); assert.equal(out.slider, 1); assert.equal(out.cut, '20%');
                assert.match(out.people, /Jean MAZAUD/); assert.doesNotMatch(out.people, /Personne #|fiche n°/);
                assert.equal(out.clueChip.length, 1); assert.match(out.clueChip[0], /VALOMBRE 1912/);
                assert.equal(out.colorField, 1);
            });
            t('✂ un cadre tracé dans la photo, déplacé à la main ; supprimer + ↶ Annuler', () => {
                assert.ok(out.drawn && Math.abs(out.drawn.x - 0.05) < 0.02 && Math.abs(out.drawn.w - 0.15) < 0.02 && Math.abs(out.drawn.h - 0.2) < 0.02, JSON.stringify(out.drawn));
                assert.ok(out.drawnView >= 1);
                assert.ok(Math.abs(out.moved.x - (out.drawn.x + 0.1)) < 0.02 && Math.abs(out.moved.y - (out.drawn.y + 0.1)) < 0.02, JSON.stringify(out.moved));
                assert.equal(out.afterDel, 1); assert.equal(out.undoDel, true); assert.equal(out.afterRestore, 2);
                assert.equal(out.sideList.length, 2); assert.equal(out.journalBox, 1);
            });
            t('tout est gardé dans la base (nom, note, étiquettes) ; l’onglet compte les zooms', () => {
                assert.equal(out.saved.n, 2); assert.equal(out.saved.label, 'La plaque de la mairie'); assert.equal(out.saved.note, 'Même texte que sur la carte postale');
                assert.deepEqual(out.saved.tags, ['Jean MAZAUD']); assert.match(out.reopenLabel, /Zooms \(2\)/);
            });
        }
        if (out.vKind) {
            t('🎞 une enquête vidéo (sorte « video ») ouverte dans sa propre fenêtre', () => { assert.equal(out.vKind, 'video'); assert.equal(out.vOpen.ep, false); assert.ok(out.vOpen.dur > 3.5 && out.vOpen.dur < 4.5, JSON.stringify(out.vOpen)); });
            t('✂ un zoom à un moment (une zone de l’image) ; ＋ un passage de 0:02 à 0:03 ; les repères sur la frise', () => {
                assert.ok(out.moment && Math.abs(out.moment.t - 1) < 0.05, JSON.stringify(out.moment));
                assert.ok(Math.abs(out.moment.x - 0.25) < 0.03 && Math.abs(out.moment.y - 0.25) < 0.03 && Math.abs(out.moment.w - 0.25) < 0.03 && Math.abs(out.moment.h - 0.35) < 0.03, JSON.stringify(out.moment));
                assert.ok(out.pass && Math.abs(out.pass.a - 2) < 0.05 && Math.abs(out.pass.b - 3) < 0.05, JSON.stringify(out.pass));
                assert.equal(out.markers.length, 2); assert.equal(out.markers.filter(m => m.pass).length, 1); assert.match(out.markers[0].t, /0:01/);
            });
            t('un clic sur un repère : la vidéo saute au moment et le zoom s’ouvre (avec son image)', () => {
                assert.ok(Math.abs(out.jump.t - 1) < 0.05, JSON.stringify(out.jump)); assert.match(out.jump.title, /0:01/); assert.ok(out.jump.areas >= 1); assert.ok(out.jump.sel > 0);
                assert.ok(out.shot.length === 1 && out.shot[0][0] > 10, JSON.stringify(out.shot));
            });
            t('✨ l’image la plus nette autour du moment (gardée)', () => { assert.ok(out.sharpT >= 0.39 && out.sharpT <= 1.61, String(out.sharpT)); });
            t('📷 garder comme photo : une image dans les Documents (« Arrêt sur image — … »), à la taille de la vidéo', () => {
                assert.match(out.frame.title, /^Arrêt sur image — Film de famille LACOMBE à 0:0/); assert.deepEqual(out.frameHttp, [200, 'image/jpeg']); assert.deepEqual(out.frameDims, [320, 240]);
            });
            t('⏸ arrêt sur image → photo, puis ↶ Annuler : l’image quitte les Documents', () => {
                assert.match(out.frameToast, /Documents/); assert.equal(out.frameDb.length, 2, JSON.stringify(out.frameDb)); assert.equal(out.undoFrame, true); assert.equal(out.frameDbAfter.length, 1, JSON.stringify(out.frameDbAfter));
            });
            t('🐢 ralenti : × 0,5, × 0,25, puis normal', () => { assert.deepEqual([out.rate1, out.rate2, out.rate3], [0.5, 0.25, 1]); });
            t('🗣 qui parle et la transcription du passage (gardés), un repère sur la frise', () => {
                assert.deepEqual({ who: out.speech.who, tr: out.speech.tr }, { who: 'Paul DURAND', tr: 'Approchez, on va faire la photo !' }); assert.ok(Math.abs(out.speech.a - 0.5) < 0.05 && Math.abs(out.speech.b - 3.5) < 0.05);
                assert.equal(out.speechMk.length, 1); assert.match(out.speechMk[0], /Paul DURAND/);
            });
            t('les mêmes indices et personnes que l’enquête photo', () => {
                assert.deepEqual(out.vClues, [['Robe de mariée courte : années 1960', 1958, 1970]]); assert.equal(out.vClueList, 1); assert.deepEqual(out.vLinks, [['person', 'Jean MAZAUD']]);
            });
            t('l’image gardée a sa propre enquête photo', () => { assert.deepEqual({ kind: out.framePhoto.kind, img: out.framePhoto.img, video: out.framePhoto.video }, { kind: 'photo', img: 1, video: false }); assert.match(out.framePhoto.title, /Arrêt sur image/); });
            t('Enquêtes › 📷 : « 🎞 Nouvelle enquête vidéo » (une vidéo des médias), la sorte « Vidéo » sur la carte', () => {
                assert.ok(out.newBtn >= 1); assert.ok(out.kindBadge >= 1); assert.ok(out.newDlg.some(o => /Film de famille LACOMBE/.test(o))); assert.equal(out.newTitle, 'Le film, encore');
            });
        }
        if (out.errs) {
            t('390 px, sombre : rien ne déborde (vidéo, zooms) ; aucune requête hors de l’app ; aucune erreur JS', () => {
                for (const [k, o] of Object.entries({ video: out.narrowVideo, zoom: out.narrowZoom })) assert.ok(o.page && o.dlg && !o.bad.length, `${k} : ${JSON.stringify(o)}`);
                assert.notEqual(out.darkVideo[0], out.darkVideo[1]); assert.notEqual(out.darkVideo[0], 'rgb(255, 255, 255)', JSON.stringify(out.darkVideo));
                assert.equal(out.outside, undefined, JSON.stringify(out.outside));
                assert.deepEqual(out.errs, []);
            });
        }
    }
    for (const r of results) console.log(r.join(' '));
    const bad = results.filter(r => r[0] === '✗');
    console.log(bad.length ? `\n${bad.length} échec(s)` : `\n✓ ${results.length} vérifications`);
    process.exit(bad.length ? 1 : 0);
})();
