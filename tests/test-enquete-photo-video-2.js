'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📰 Fragments de journal · 🔎 « Déjà dans l'app ? » (maquette-enquete-photo-video.html, parties 3 et 4) :
 *   node tests/test-enquete-photo-video-2.js            (SHOTS=dossier pour garder des captures)
 *  Les zooms et l'enquête vidéo : tests/test-enquete-photo-video.js.
 *  1. Sans navigateur (assets/js/app-epv-core.js) : mots coupés complétés (« TE DE H » → HAUTE…, « moment d » → de…), indices de date
 *     (« trame de points en couleurs → supplément illustré ≈ 1890–1914 », toujours « Supposé »), liens Gallica / RetroNews / Europeana
 *     bâtis avec les mots et les années ; les couleurs d'un morceau (noms français) ; l'allure noir et blanc / jaunie.
 *  2. Navigateur : 📰 un panneau inventé (papiers de couleur, texte, points de trame) : ✂ découper deux fragments (polygones), texte
 *     tapé à la main (dit tel quel), 🎨 couleurs relevées, sorte d'impression expliquée, mots complétés ; 🧩 recoller (glisser, tourner,
 *     remettre à sa place, « Bords qui vont ensemble ») ; 🗓 identifier et dater (indices un par un, « piste, pas une preuve », indice
 *     « Supposé » ajouté) ; liens ↗ bâtis mais jamais ouverts (aucune requête vers ces sites).
 *     🔎 Recherche › « Déjà dans l'app ? » (près du haut) : une image d'un fichier → la même, recadrée, tournée, retournée, en noir et
 *     blanc ; collée (Ctrl+V) ; une image d'une vidéo ; filtres (années, personne étiquetée, lieu + rayon) et portées (une enquête,
 *     un panier, une personne) ; « c'est la même → relier » + ↶ ; « pas la même » gardé ; le bouton sur une photo (visionneuse) ;
 *     première fois : la barre d'avancement des empreintes. Consultation : rien n'est écrit, aucune empreinte calculée, les photos des
 *     vivants jamais envoyées. « Aucune reconnaissance de visages, aucune recherche en ligne » écrit ; 390 px, sombre ; aucune erreur JS.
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
const OUTSIDE = /gallica\.bnf\.fr|retronews\.fr|europeana\.eu/;

function nodePart() {
    const out = {};
    out.comps = C.completions('TE DE H\nmoment d');
    const frags = [{ print_type: 'simili', colors: [{ hex: '#c8202a', name: 'rouge', share: 0.4 }, { hex: '#f1e6c8', name: 'crème', share: 0.5 }], text: 'TE DE H\nmoment d' }];
    out.clues = C.dateClues(frags); out.win = C.dateWindow(out.clues);
    out.links = C.searchLinks({ words: ['moment d', 'HAUTE'], from: 1890, to: 1914 });
    out.bw = C.dateClues([{ print_type: 'simili', colors: [{ hex: '#202020', name: 'noir', share: 0.5 }] }]).map(c => c.key);
    // un morceau rouge sur fond crème : les couleurs, en français
    const w = 40, h = 30, d = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < w * h; i++) { const red = (i % w) < 24; d[i * 4] = red ? 200 : 241; d[i * 4 + 1] = red ? 32 : 230; d[i * 4 + 2] = red ? 42 : 200; d[i * 4 + 3] = 255; }
    out.colors = C.dominantColors(d, w, h, null, 3).map(c => c.name);
    const enc = rgb => Buffer.from(Array.from({ length: 256 }, () => rgb).flat()).toString('base64');
    out.tones = [C.tone(enc([128, 128, 128])).kind, C.tone(enc([215, 205, 170])).kind, C.tone(enc([170, 140, 90])).kind, C.tone(enc([30, 120, 220])).kind];
    out.printTypes = C.PRINT_TYPES.map(p => p.k);
    return out;
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-epvj-'));
    const dir = path.join(tmp, 'data'), media = path.join(dir, 'media'); fs.mkdirSync(media, { recursive: true });
    const ff = spawnSync('/usr/bin/ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=10', '-t', '3', '-c:v', 'libvpx', '-b:v', '300k', '-an', path.join(media, 'film.webm')], { encoding: 'utf8' });
    if (ff.status !== 0) throw new Error(`ffmpeg : ${ff.stderr}`);
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; require_once 'lib/connexions.php'; $pdo = db(); cx_schema($pdo);
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1),(2,'Paul','DURAND','male','deceased',0),(3,'Marie','LACOMBE','female','living',0)");
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES(1,'Valombre','Corrèze','France',45.50,1.80),(2,'Lacombe-sur-Mer','Var','France',43.30,5.40)");
$M = MEDIA_DIR;
// 📰 le panneau : un fond brun, deux papiers (un rouge tramé de points avec « TE DE H », un crème avec « moment d »)
$pn = imagecreatetruecolor(600, 400); imagefill($pn, 0, 0, imagecolorallocate($pn, 120, 80, 45));
imagefilledpolygon($pn, [60, 60, 280, 50, 290, 200, 70, 215], imagecolorallocate($pn, 235, 120, 120));
for ($y = 62; $y < 210; $y += 6) { for ($x = 66; $x < 284; $x += 6) { imagefilledellipse($pn, $x, $y, 3, 3, imagecolorallocate($pn, 190, 20, 30)); } }
imagestring($pn, 5, 120, 120, 'TE DE H', imagecolorallocate($pn, 20, 20, 20));
imagefilledpolygon($pn, [330, 80, 540, 90, 530, 260, 320, 250], imagecolorallocate($pn, 241, 230, 200));
imagestring($pn, 5, 380, 160, 'moment d', imagecolorallocate($pn, 20, 20, 20));
imagepng($pn, "$M/panneau.png");
// 🔎 une photo inventée et ses versions : recadrée (zoomée), tournée, en noir et blanc, retournée (miroir) ; une autre sans rapport
$mk = function (int $seed) { mt_srand($seed); $im = imagecreatetruecolor(320, 240); imagefill($im, 0, 0, imagecolorallocate($im, 210, 200, 180));
  for ($k = 0; $k < 70; $k++) { $c = imagecolorallocate($im, mt_rand(0, 255), mt_rand(0, 255), mt_rand(0, 255)); $x = mt_rand(0, 310); $y = mt_rand(0, 230); $w = mt_rand(8, 60); $h = mt_rand(8, 50);
    if ($k % 3) { imagefilledrectangle($im, $x, $y, $x + $w, $y + $h, $c); } else { imagefilledellipse($im, $x, $y, $w, $h, $c); } }
  imagestring($im, 5, 90, 110, 'LACOMBE 1930', imagecolorallocate($im, 0, 0, 0)); return $im; };
$o = $mk(11); imagepng($o, "$M/photo.png"); copy("$M/photo.png", "$M/../question.png");
$c = imagecreatetruecolor(320, 240); imagecopyresampled($c, $o, 0, 0, 64, 48, 320, 240, 192, 144); imagepng($c, "$M/recadree.png");
$r = imagerotate($o, 90, 0); imagepng($r, "$M/tournee.png");
$g = imagecreatetruecolor(320, 240); imagecopy($g, $o, 0, 0, 0, 0, 320, 240); imagefilter($g, IMG_FILTER_GRAYSCALE); imagepng($g, "$M/gris.png");
$f = imagecreatetruecolor(320, 240); imagecopy($f, $o, 0, 0, 0, 0, 320, 240); imageflip($f, IMG_FLIP_HORIZONTAL); imagepng($f, "$M/miroir.png");
imagepng($mk(99), "$M/autre.png");
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail, date_text, place_id) VALUES(?, ?, ?, ?, ?, ?)"); $ids = [];
foreach ([['panneau', 'Panneau de bois aux journaux', 'panneau.png', '1905', null], ['photo', 'La fête à VALOMBRE', 'photo.png', '1912', 1], ['recadree', 'La fête (détail)', 'recadree.png', '1913', 1],
  ['tournee', 'La fête, scannée de travers', 'tournee.png', '1950', null], ['gris', 'La fête en noir et blanc', 'gris.png', '1914', 2], ['miroir', 'La fête (retournée)', 'miroir.png', '1915', null], ['autre', 'Le marché de DURAND', 'autre.png', '1913', 1]] as [$k, $t, $fn, $dt, $pl]) {
  $ins->execute([$t, 'image', $fn, $fn, $dt, $pl]); $ids[$k] = (int) $pdo->lastInsertId(); }
$ins->execute(['Film de famille', 'video', 'film.webm', '', '1960', null]); $ids['film'] = (int) $pdo->lastInsertId();
// des étiquettes posées à la main (Jean MAZAUD sur la version recadrée et la noir et blanc) ; la version retournée montre Marie LACOMBE, vivante
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h) VALUES(?, 1, 20, 20, 10, 10)")->execute([$ids['recadree']]);
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h) VALUES(?, 1, 20, 20, 10, 10)")->execute([$ids['gris']]);
$pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', 3)")->execute([$ids['miroir']]);
$pdo->prepare("INSERT INTO media_links(media_id, entity_type, entity_id) VALUES(?, 'person', 2)")->execute([$ids['tournee']]);
// 🧺 un panier avec la version tournée et l'autre photo
$pdo->exec("INSERT INTO cx_baskets(id, name) VALUES(1, 'Mariage MAZAUD 1913')");
$bi = $pdo->prepare("INSERT INTO cx_basket_items(basket_id, kind, ref_id, title) VALUES(1, 'media', ?, '')"); $bi->execute([$ids['tournee']]); $bi->execute([$ids['autre']]);
echo json_encode($ids);`));
    const question = path.join(dir, 'question.png');
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } });
        const p = await ctx.newPage(); const errs = []; out.outside = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon|status of 423/.test(m.text())) errs.push(m.text()); });
        p.on('request', r => { if (OUTSIDE.test(r.url())) out.outside.push(r.url()); });
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoJournal && window.LCNDA_EXT?.dejaApp && window.LCNDA_EXT?.imagePrints && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        await sleep(400);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const api = (op, q = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep', { op: o, ...x }), [op, q]);
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }).then(r => r?.result ?? r, e => ({ error: e.message })), [op, b]);
        const undoClick = async () => { await sleep(200); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(700); return ok; };
        const D = 'dialog.ep-dlg';
        /** une action qui relance la recherche : on attend qu'elle soit finie (data-deja-done change) */
        const go = async (fn, sel = '#workspace .deja') => { const d0 = await p.evaluate(x => Number(document.querySelector(x)?.dataset.dejaDone || 0), sel); await fn(); await p.waitForFunction(([x, d]) => Number(document.querySelector(x)?.dataset.dejaDone || 0) > d, [sel, d0], { timeout: 60000 }); await sleep(250); };
        const change = sel => p.$eval(sel, i => i.dispatchEvent(new Event('change', { bubbles: true })));
        const preset = name => p.evaluate(n => { const A = window.LCNDA_APP, d = A.readDesignSettings(); d.preset = n; localStorage.setItem('genealogie-design', JSON.stringify(d)); A.applyDesign(); }, name); // le thème sombre de l'app

        /* ═════ 📰 Fragments de journal ═════ */
        const q = await post('create', { media_ids: [seed.panneau], title: 'Le panneau aux journaux', kind: 'journal' });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector(`${D} .ep-chip`, { timeout: 15000 }); await sleep(300);
        out.tabs = await p.$$eval(`${D} [data-ep-panel]`, b => b.map(x => x.dataset.epPanel));
        await p.click(`${D} [data-ep-panel="fragments"]`);
        await p.waitForSelector(`${D} .epj-left [data-epj-box] img`, { timeout: 15000 }); await p.waitForFunction(d => document.querySelector(`${d} .epj-left [data-epj-box] img`)?.complete, D);
        const cut = async pts => {
            await p.click(`${D} [data-epj="cut"]`); await sleep(150);
            for (const [x, y] of pts) { const b = await p.$eval(`${D} [data-epj-box]`, e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }); await p.mouse.click(b.x + b.w * x, b.y + b.h * y); await sleep(120); }
            await p.click(`${D} [data-epj="cut"]`); await sleep(800);
        };
        await cut([[62 / 600, 52 / 400], [282 / 600, 48 / 400], [292 / 600, 202 / 400], [68 / 600, 217 / 400]]);
        await cut([[330 / 600, 80 / 400], [540 / 600, 90 / 400], [530 / 600, 260 / 400], [320 / 600, 250 / 400]]);
        let z = await api('zv_get', { id: q.id });
        out.frags = z.fragments.map(f => ({ num: f.num, n: f.poly.length, x: f.poly[0][0] }));
        out.polys = await p.$$eval(`${D} [data-epj-f]`, g => g.length);
        // F1 : le texte à la main, les couleurs, la sorte d'impression, les mots coupés
        await p.click(`${D} [data-epj-open="${z.fragments[0].id}"]`); await sleep(400);
        await p.fill(`${D} [data-epj-text]`, 'TE DE H'); await p.$eval(`${D} [data-epj-text]`, i => i.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(600);
        out.handHint = await p.$eval(`${D} [data-epj-detail] .ui-hint`, e => e.textContent);
        out.ocrBtn = await p.$$eval(`${D} [data-epj="ocr"]`, b => b.length);
        await p.click(`${D} [data-epj="colors"]`); await p.waitForFunction(d => document.querySelectorAll(`${d} .epj-sw`).length > 0, D, { timeout: 20000 });
        out.swatches = await p.$$eval(`${D} .epj-sw`, s => s.map(x => x.textContent));
        await p.selectOption(`${D} [data-epj-print]`, 'simili'); await sleep(600);
        out.why = await p.$eval(`${D} .epj-why`, e => e.textContent);
        await p.click(`${D} [data-epj="words"]`); await sleep(300);
        out.chips = await p.$$eval(`${D} [data-epj-word]`, b => b.map(x => x.dataset.w));
        await p.click(`${D} [data-epj-word][data-w="HAUTE"]`); await sleep(600);
        await p.click(`${D} [data-epj-open="${z.fragments[1].id}"]`); await sleep(300);
        await p.fill(`${D} [data-epj-text]`, 'moment d'); await p.$eval(`${D} [data-epj-text]`, i => i.dispatchEvent(new Event('change', { bubbles: true }))); await sleep(600);
        z = await api('zv_get', { id: q.id });
        const f1 = z.fragments[0];
        out.f1 = { text: f1.text, src: f1.text_source, print: f1.print_type, colors: f1.colors.map(c => c.name), dots: f1.data.dots, words: f1.words.map(w => `${w.part}→${w.word}`) };
        await shot('fragments.png');
        // 🧩 Recoller
        await p.click(`${D} [data-ep-panel="recoller"]`); await p.waitForSelector(`${D} [data-epj-table] [data-epj-piece]`, { timeout: 15000 }); await sleep(400);
        out.pieces = await p.$$eval(`${D} [data-epj-piece]`, e => e.length);
        const pc = await p.$eval(`${D} [data-epj-piece="${f1.id}"]`, e => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
        const tb = await p.$eval(`${D} [data-epj-table]`, e => { const r = e.getBoundingClientRect(); return { w: r.width, h: r.height }; });
        await p.mouse.move(pc.x, pc.y); await p.mouse.down(); await p.mouse.move(pc.x + tb.w * 0.1, pc.y + tb.h * 0.05, { steps: 6 }); await p.mouse.up(); await sleep(700);
        await p.click(`${D} [data-epj="rot+"]`); await sleep(600);
        z = await api('zv_get', { id: q.id }); const moved = z.fragments.find(f => f.id === f1.id);
        out.moved = { dx: moved.table_x - 60 / 600, dy: moved.table_y - 48 / 400, rot: moved.table_rot };
        out.undoRot = await undoClick();
        z = await api('zv_get', { id: q.id }); out.rotAfterUndo = z.fragments.find(f => f.id === f1.id).table_rot;
        await p.click(`${D} [data-epj="home"]`); await sleep(600);
        z = await api('zv_get', { id: q.id }); const home = z.fragments.find(f => f.id === f1.id); out.home = [home.table_x, home.table_y, home.table_rot];
        await p.click(`${D} [data-epj="edges"]`); await p.waitForFunction(d => !!document.querySelector(`${d} [data-epj-pane] .epj-edges, ${d} [data-epj-pane] p:not(.muted)`), D, { timeout: 20000 }).catch(() => {});
        out.edgesPane = await p.$eval(`${D} [data-epj-pane]`, e => e.textContent);
        out.origin = /position d’origine sur le panneau/.test(out.edgesPane);
        // 🗓 Identifier et dater
        await p.click(`${D} [data-ep-panel="identifier"]`); await p.waitForSelector(`${D} .epj-ident`, { timeout: 15000 }); await sleep(300);
        out.ident = await p.$$eval(`${D} .epj-clues li`, l => l.map(x => x.textContent));
        out.win = await p.$eval(`${D} .epj-win`, e => e.textContent).catch(() => '');
        out.links = await p.$$eval(`${D} a[data-epj-link]`, a => a.map(x => ({ k: x.dataset.epjLink, href: x.href, target: x.target, rel: x.rel })));
        out.q = await p.$eval(`${D} [data-epj-q]`, i => i.value);
        await p.click(`${D} [data-epj-clue="0"]`); await sleep(900);
        out.addedClue = (await api('get', { id: q.id })).inquiry.clues.map(c => ({ t: c.text, cert: c.certainty, a: c.date_from, b: c.date_to }));
        out.already = await p.$$eval(`${D} .epj-clues li`, l => l[0].textContent);
        await shot('identifier.png');
        await p.evaluate(d => document.querySelector(d).close(), D); await sleep(300);

        /* ═════ 🔎 Déjà dans l'app ? — Recherche ═════ */
        await p.evaluate(() => { const S = window.LCNDA_APP.state; S.researchKind = 'deja'; window.LCNDA_APP.setModule?.('recherche'); }); await p.waitForSelector('#workspace .deja-page [data-deja-drop]', { timeout: 15000 });
        out.rkIndex = await p.evaluate(() => { const o = [...document.querySelectorAll('#research-form select[name="search_kind"] option')].map(x => x.value); return { at: o.indexOf('deja'), n: o.length }; });
        out.promise = await p.$eval('#workspace .deja-promise', e => e.textContent);
        // première fois : les empreintes se calculent (barre d'avancement), puis la recherche
        out.progressSeen = await p.waitForSelector('#workspace [data-deja-indexing]', { timeout: 8000 }).then(() => true, () => false);
        await p.waitForFunction(() => !window.LCNDA_EXT.imagePrints.job.running, null, { timeout: 60000 });
        out.status = (await p.evaluate(() => window.LCNDA_APP.api('image_prints_status', { algo: window.LCNDA_IMGPRINT.ALGO })));
        await go(() => p.setInputFiles('#workspace [data-deja-drop] input[type="file"]', question));
        const rows = sel => p.$$eval(`${sel} [data-deja-row]`, r => r.map(x => ({ id: Number(x.dataset.dejaRow), k: x.dataset.dejaKind, t: x.querySelector('.deja-txt b').textContent, pct: x.querySelector('[data-deja-pct]').textContent })));
        out.all = await rows('#workspace');
        await shot('deja.png');
        // ce qu'on veut trouver : « Seulement ressemblante » cochée
        await go(() => p.check('#workspace [data-deja-find="ressemblante"]')); out.withSimilar = await rows('#workspace');
        await go(() => p.uncheck('#workspace [data-deja-find="ressemblante"]'));
        await go(() => p.uncheck('#workspace [data-deja-find="tournee"]')); out.noTurn = await rows('#workspace');
        await go(() => p.check('#workspace [data-deja-find="tournee"]'));
        out.findPref = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-deja-dans-app') || '{}').find);
        // filtres : années
        await p.evaluate(() => { document.querySelector('#workspace details.deja-filters').open = true; });
        await p.fill('#workspace [data-deja-y="y1"]', '1910'); await go(() => change('#workspace [data-deja-y="y1"]'));
        await p.fill('#workspace [data-deja-y="y2"]', '1914'); await go(() => change('#workspace [data-deja-y="y2"]'));
        out.years = await rows('#workspace');
        await p.fill('#workspace [data-deja-y="y1"]', ''); await go(() => change('#workspace [data-deja-y="y1"]'));
        await p.fill('#workspace [data-deja-y="y2"]', ''); await go(() => change('#workspace [data-deja-y="y2"]'));
        // filtres : une personne étiquetée (seulement les étiquettes posées)
        out.tagOptions = await p.$$eval('#workspace [data-deja-tag] option', o => o.map(x => x.textContent));
        await go(() => p.selectOption('#workspace [data-deja-tag]', '1')); out.tagged = await rows('#workspace');
        await go(() => p.selectOption('#workspace [data-deja-tag]', ''));
        // filtres : un lieu et un rayon (le choix du lieu passe par le champ de l'app ; ici on le pose directement)
        await go(() => p.evaluate(() => { const D = document.querySelector('#workspace .deja-page')._deja; D.state.scope.place_id = 1; D.state.scope.km = 30; D.run(); }));
        out.place = await rows('#workspace'); out.placeKm = await p.$$eval('#workspace [data-deja-row] .deja-txt > small', s => s.map(x => x.textContent));
        await go(() => p.evaluate(() => { const D = document.querySelector('#workspace .deja-page')._deja; D.state.scope.place_id = 0; D.run(); }));
        // portées : un panier, une enquête, une personne
        await p.selectOption('#workspace [data-deja-scope]', 'basket'); await p.waitForSelector('#workspace [data-deja-basket]');
        out.baskets = await p.$$eval('#workspace [data-deja-basket] option', o => o.map(x => x.textContent));
        await go(() => p.selectOption('#workspace [data-deja-basket]', '1')); out.basket = await rows('#workspace');
        const iq = await post('create', { media_ids: [seed.gris, seed.recadree], title: 'La fête' });
        await p.selectOption('#workspace [data-deja-scope]', 'inquiry'); await p.waitForSelector('#workspace [data-deja-inq]');
        await go(() => p.selectOption('#workspace [data-deja-inq]', String(iq.id))); out.inquiry = await rows('#workspace');
        await go(() => p.evaluate(() => { const D = document.querySelector('#workspace .deja-page')._deja; D.state.scope = { ...D.state.scope, scope: 'person', person_id: 2 }; D.run(); }));
        out.person = await rows('#workspace');
        await go(() => p.selectOption('#workspace [data-deja-scope]', 'all'));
        // coller une image (Ctrl+V)
        await go(() => p.evaluate(async () => { const b = await (await fetch('media/recadree.png')).blob(); const dt = new DataTransfer(); dt.items.add(new File([b], 'collee.png', { type: 'image/png' })); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true })); }));
        out.pasted = { cap: await p.$eval('#workspace [data-deja-q] figcaption', e => e.textContent), rows: await rows('#workspace') };
        // une image d'une vidéo
        await p.click('#workspace [data-deja="video"]'); await p.waitForSelector('dialog[open] select[name="v"]');
        await p.fill('dialog[open] input[name="t"]', '0:01'); await go(() => p.evaluate(() => [...document.querySelectorAll('dialog[open] form')].pop().requestSubmit()));
        out.videoQ = await p.$eval('#workspace [data-deja-q] figcaption', e => e.textContent);

        // depuis une photo de l'app (la visionneuse) : la même, relier + ↶, pas la même (gardé)
        await p.evaluate(m => window.LCNDA_APP.openLightbox([{ id: m, filename: 'photo.png', thumbnail: 'photo.png', title: 'La fête à VALOMBRE', media_type: 'image' }], 0, true), seed.photo);
        out.lbBtn = await p.waitForSelector('#deja-lightbox-open', { state: 'attached', timeout: 8000 }).then(() => true, () => false);
        if (out.lbBtn) { await p.click('#deja-lightbox-open'); } else { await p.evaluate(m => window.LCNDA_EXT.dejaApp.open({ media: { id: m, filename: 'photo.png', title: 'La fête à VALOMBRE' } }), seed.photo); }
        await p.waitForFunction(() => Number(document.querySelector('dialog.deja-dlg .deja')?.dataset.dejaDone || 0) > 0, null, { timeout: 60000 }); await sleep(400);
        out.fromMedia = await rows('dialog.deja-dlg');
        await p.click(`dialog.deja-dlg [data-deja-same="${seed.recadree}"]`); await sleep(900);
        out.linked = await api('zv_same', { media_id: seed.photo });
        out.linkedUi = await p.$eval(`dialog.deja-dlg [data-deja-row="${seed.recadree}"]`, e => e.textContent);
        out.undoLink = await undoClick();
        out.unlinked = await api('zv_same', { media_id: seed.photo });
        await p.click(`dialog.deja-dlg [data-deja-not="${seed.tournee}"]`); await sleep(900);
        out.notRows = await rows('dialog.deja-dlg');
        out.notNote = await p.$eval('dialog.deja-dlg [data-deja="shownot"]', e => e.textContent).catch(() => '');
        out.notSaved = await api('zv_same', { media_id: seed.photo });
        // côte à côte
        await p.click(`dialog.deja-dlg [data-deja-cmp="${seed.gris}"]`); await sleep(1200);
        out.compare = await p.evaluate(() => !!document.querySelector('dialog[open].h-pc-dlg, dialog[open].deja-cmp-dlg'));
        await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { if (!d.classList.contains('deja-dlg')) d.close(); }));
        // 390 px, sombre
        const overflow = sel => p.evaluate(s => { const d = [...document.querySelectorAll(s)].pop(); if (!d) return { none: true }; const bad = [...d.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
            return { page: document.documentElement.scrollWidth <= window.innerWidth, dlg: d.scrollWidth <= d.clientWidth + 1, bad }; }, sel);
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' }); await preset('dark'); await sleep(400);
        out.narrowDlg = await overflow('dialog.deja-dlg');
        out.darkDlg = await p.$eval('dialog.deja-dlg .deja-in', e => [getComputedStyle(e).backgroundColor, getComputedStyle(e).color]);
        await p.evaluate(() => document.querySelector('dialog.deja-dlg').close()); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
        out.narrowPage = await overflow('#workspace .deja-page');
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector(`${D} .ep-chip`, { timeout: 15000 });
        await p.click(`${D} [data-ep-panel="identifier"]`).catch(() => {}); await p.waitForSelector(`${D} .epj-ident`, { timeout: 15000 }); await sleep(300);
        out.narrowIdent = await overflow(D);
        await p.click(`${D} [data-ep-panel="recoller"]`); await p.waitForSelector(`${D} [data-epj-table]`, { timeout: 15000 }); await sleep(300);
        out.narrowTable = await overflow(D);
        await p.evaluate(d => document.querySelector(d).close(), D);
        await p.setViewportSize({ width: 1360, height: 900 }); await p.emulateMedia({ colorScheme: 'light' }); await preset('portfolio');

        /* ═════ consultation : rien n'est écrit, aucune empreinte, les photos des vivants jamais envoyées ═════ */
        php(String.raw`require 'lib/bootstrap.php'; $pdo = db(); $im = imagecreatetruecolor(120, 90); imagefill($im, 0, 0, imagecolorallocate($im, 30, 140, 60)); imagepng($im, MEDIA_DIR . '/nouvelle.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES('Nouvelle photo', 'image', 'nouvelle.png', 'nouvelle.png')")->execute();`);
        out.kin = await p.evaluate(() => window.LCNDA_APP.api('kiosk_enter', {}, { method: 'POST', body: { password: 'secret-1234' } }).then(() => true, e => e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.dejaApp && window.LCNDA_EXT?.imagePrints && document.body.classList.contains('is-kiosk'), null, { timeout: 30000 }); await sleep(500);
        const before = await p.evaluate(() => window.LCNDA_APP.api('image_prints_status', { algo: window.LCNDA_IMGPRINT.ALGO }));
        const kAll = await p.evaluate(() => window.LCNDA_APP.api('image_prints_all', { algo: window.LCNDA_IMGPRINT.ALGO }));
        out.kAllIds = kAll.items.map(i => i.id);
        out.kScope = await api('zv_scope', { scope: 'all' });
        out.kTags = (await api('zv_tag_people')).people.map(x => x.name);
        out.kWrite = await post('zv_same', { media_a: seed.photo, media_b: seed.gris, verdict: 'same' });
        out.kSave = await p.evaluate(() => window.LCNDA_APP.api('image_prints_save', {}, { method: 'POST', body: { algo: window.LCNDA_IMGPRINT.ALGO, items: [] } }).then(() => 'ok', e => e.message));
        await p.evaluate(() => { const S = window.LCNDA_APP.state; S.researchKind = 'deja'; window.LCNDA_APP.setModule?.('recherche'); }); await p.waitForSelector('#workspace .deja-page [data-deja-drop]', { timeout: 15000 });
        await sleep(1500);
        out.kJob = await p.evaluate(() => ({ ran: window.LCNDA_EXT.imagePrints.job.ran, running: !!window.LCNDA_EXT.imagePrints.job.running }));
        out.kProgress = await p.$eval('#workspace [data-deja-progress]', e => e.textContent);
        await go(() => p.setInputFiles('#workspace [data-deja-drop] input[type="file"]', question));
        out.kRows = await rows('#workspace');
        out.kMasked = await p.$eval('#workspace [data-deja-masked]', e => e.textContent).catch(() => '');
        out.kButtons = await p.$$eval('#workspace [data-deja-same], #workspace [data-deja-not]', b => b.length);
        const after = await p.evaluate(() => window.LCNDA_APP.api('image_prints_status', { algo: window.LCNDA_IMGPRINT.ALGO }));
        out.kStatus = { before: before.done, after: after.done, readable: after.readable };
        await p.evaluate(() => window.LCNDA_APP.api('kiosk_exit', {}, { method: 'POST', body: { password: 'secret-1234' } }).catch(() => null));
        out.errs = errs;
    } finally { await browser.close().catch(() => {}); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = (name, fn) => { try { fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, '\n   ', e.message]); } };
    const N = nodePart();
    t('✎ mots coupés : « TE DE H » → HAUTE…, « moment d » → de, du, des… (liste de mots de l’app)', () => {
        const opt = part => (N.comps.find(c => c.part === part) || {}).options || [];
        assert.ok(opt('H').includes('HAUTE'), JSON.stringify(N.comps)); assert.ok(opt('d').includes('de') && opt('d').includes('du'), JSON.stringify(N.comps));
    });
    t('🗓 indices de date expliqués : « trame de points en couleurs → supplément illustré » 1890–1914, toujours « Supposé »', () => {
        const c = N.clues.find(x => x.key === 'simili-couleur'); assert.ok(c, JSON.stringify(N.clues)); assert.deepEqual([c.from, c.to, c.certainty], [1890, 1914, 'supposed']); assert.ok(c.why.length > 30);
        assert.ok(N.clues.every(x => x.certainty === 'supposed')); assert.deepEqual([N.win.from, N.win.to], [1890, 1914]);
        assert.deepEqual(N.bw, ['simili'], 'une trame sans couleur : seulement « pas avant les années 1880 »');
    });
    t('↗ liens Gallica (plein texte + dates), RetroNews (tous les mots + années), Europeana (YEAR:[1890 TO 1914])', () => {
        assert.match(N.links.gallica, /^https:\/\/gallica\.bnf\.fr\//); assert.match(decodeURIComponent(N.links.gallica), /gallica all "moment d" and gallica all "HAUTE"/); assert.match(decodeURIComponent(N.links.gallica), /1890\/01\/01.*1914\/12\/31/);
        assert.match(N.links.retronews, /^https:\/\/www\.retronews\.fr\/search#/); assert.match(N.links.retronews, /allTerms=%22moment\+d%22\+HAUTE/); assert.match(N.links.retronews, /startDate=01%2F01%2F1890/);
        assert.match(decodeURIComponent(N.links.europeana.replace(/\+/g, ' ')), /YEAR:\[1890 TO 1914\]/);
    });
    t('🎨 couleurs d’un morceau en français ; allure : noir et blanc, jaunie, couleurs ; les sortes d’impression', () => {
        assert.deepEqual(N.colors.slice(0, 2).sort(), ['crème', 'rouge']); assert.deepEqual(N.tones, ['nb', 'jaunie', 'sepia', 'couleur']);
        for (const k of ['simili', 'chromo', 'litho', 'bois']) assert.ok(N.printTypes.includes(k));
    });
    if (!chromium) { results.push(['-', 'navigateur absent : partie navigateur sautée']); }
    else {
        const out = {};
        try { await browserPart(out); } catch (e) { results.push(['✗', 'navigateur', '\n   ', e.stack]); }
        const byT = (list, title) => (list || []).find(r => r.t === title);
        if (out.frags) {
            t('📰 une enquête « fragments de journal » : onglets Fragments, Recoller, Identifier et dater', () => { for (const k of ['zooms', 'fragments', 'recoller', 'identifier']) assert.ok(out.tabs.includes(k), JSON.stringify(out.tabs)); });
            t('✂ deux fragments découpés (polygones), dessinés sur le panneau', () => { assert.deepEqual(out.frags.map(f => [f.num, f.n]), [[1, 4], [2, 4]]); assert.ok(Math.abs(out.frags[0].x - 62 / 600) < 0.01); assert.equal(out.polys, 2); });
            t('le texte tapé à la main (dit tel quel), le lecteur de texte proposé ; 🎨 couleurs ; sorte d’impression expliquée ; mot complété', () => {
                assert.equal(out.f1.text, 'TE DE H'); assert.equal(out.f1.src, 'hand'); assert.match(out.handHint, /Texte tapé à la main/); assert.equal(out.ocrBtn, 1);
                assert.ok(out.f1.colors.includes('rouge') || out.f1.colors.includes('rose'), JSON.stringify(out.f1)); assert.ok(out.swatches.length >= 2);
                assert.equal(out.f1.print, 'simili'); assert.match(out.why, /points/i); assert.match(out.why, /Repère : 18[89]\d/);
                assert.ok(out.chips.includes('HAUTE'), JSON.stringify(out.chips)); assert.deepEqual(out.f1.words, ['H→HAUTE']);
            });
            t('🧩 recoller : glisser, tourner (+ ↶), remettre à sa place d’origine ; « Bords qui vont ensemble »', () => {
                assert.equal(out.pieces, 2); assert.ok(Math.abs(out.moved.dx - 0.1) < 0.03 && Math.abs(out.moved.dy - 0.05) < 0.03, JSON.stringify(out.moved)); assert.equal(out.moved.rot, 15);
                assert.equal(out.undoRot, true); assert.equal(out.rotAfterUndo, 0); assert.deepEqual(out.home, [null, null, 0]);
                assert.match(out.edgesPane, /bord|Aucun bord/); assert.equal(out.origin, true);
            });
            t('🗓 identifier et dater : les indices un par un (« piste, pas une preuve »), la fenêtre, un indice « Supposé » ajouté', () => {
                assert.ok(out.ident.some(x => /Trame de points en couleurs → supplément illustré/.test(x) && /1890–1914/.test(x) && /piste, pas une preuve/.test(x)), JSON.stringify(out.ident));
                assert.match(out.win, /1890–1914/);
                assert.deepEqual(out.addedClue.map(c => [c.cert, c.a, c.b]), [['supposed', 1890, 1914]]); assert.match(out.addedClue[0].t, /supplément illustré/); assert.match(out.already, /déjà dans les indices/);
            });
            t('↗ Gallica, RetroNews, Europeana : des liens avec les mots et les années, jamais ouverts (aucune requête vers ces sites)', () => {
                assert.deepEqual(out.links.map(l => l.k), ['gallica', 'retronews', 'europeana']);
                for (const l of out.links) { assert.equal(l.target, '_blank'); assert.match(l.rel, /noopener/); assert.match(l.rel, /noreferrer/); }
                assert.match(decodeURIComponent(out.links[0].href), /moment d/); assert.match(decodeURIComponent(out.links[0].href), /1890\/01\/01/); assert.match(out.links[1].href, /allTerms=/); assert.match(decodeURIComponent(out.links[2].href.replace(/\+/g, ' ')), /YEAR:\[1890 TO 1914\]/);
                assert.match(out.q, /moment d/); assert.deepEqual(out.outside, []);
            });
        }
        if (out.all) {
            t('🔎 Recherche › « Déjà dans l’app ? » près du haut ; « aucune reconnaissance de visages, aucune recherche en ligne »', () => {
                assert.ok(out.rkIndex.at >= 0 && out.rkIndex.at <= 4, JSON.stringify(out.rkIndex)); assert.match(out.promise, /Aucune reconnaissance de visages, aucune recherche en ligne/);
            });
            t('première fois : la barre d’avancement des empreintes, puis toutes les photos prêtes (gardées dans la base)', () => { assert.equal(out.progressSeen, true); assert.equal(out.status.done, out.status.readable, JSON.stringify(out.status)); assert.equal(out.status.readable, 7); });
            t('une image (fichier) → la même, recadrée/zoomée, tournée, retournée, en noir et blanc (avec un %), pas l’autre photo', () => {
                assert.equal(byT(out.all, 'La fête à VALOMBRE')?.k, 'meme', JSON.stringify(out.all)); assert.match(byT(out.all, 'La fête à VALOMBRE').pct, /^100 %/);
                assert.equal(byT(out.all, 'La fête (détail)')?.k, 'recadree', JSON.stringify(out.all));
                assert.equal(byT(out.all, 'La fête, scannée de travers')?.k, 'tournee', JSON.stringify(out.all));
                assert.equal(byT(out.all, 'La fête (retournée)')?.k, 'tournee', JSON.stringify(out.all));
                assert.equal(byT(out.all, 'La fête en noir et blanc')?.k, 'ton', JSON.stringify(out.all));
                assert.equal(byT(out.all, 'Le marché de DURAND'), undefined); assert.equal(out.all[0].k, 'meme');
                for (const r of out.all) assert.match(r.pct, /^\d{2,3} %$/);
            });
            t('« Trouver » : sans « tournée », les versions tournées disparaissent ; le choix est gardé (genealogie-deja-dans-app)', () => {
                assert.equal(byT(out.noTurn, 'La fête, scannée de travers'), undefined); assert.ok(byT(out.noTurn, 'La fête (détail)'));
                assert.equal(out.findPref.tournee, true); assert.equal(out.findPref.ressemblante, false); assert.ok(out.withSimilar.length >= out.all.length);
            });
            t('filtres : années 1910–1914 ; une personne étiquetée (étiquettes posées seulement) ; un lieu et un rayon (km affichés)', () => {
                assert.deepEqual(out.years.map(r => r.t).sort(), ['La fête (détail)', 'La fête en noir et blanc', 'La fête à VALOMBRE']);
                assert.ok(out.tagOptions.some(o => /Jean MAZAUD/.test(o))); assert.ok(!out.tagOptions.some(o => /LACOMBE|DURAND/.test(o)));
                assert.deepEqual(out.tagged.map(r => r.t).sort(), ['La fête (détail)', 'La fête en noir et blanc']);
                assert.deepEqual(out.place.map(r => r.t).sort(), ['La fête (détail)', 'La fête à VALOMBRE']); assert.ok(out.placeKm.every(s => /à 0 km/.test(s)), JSON.stringify(out.placeKm));
            });
            t('portées : un panier 🧺, une enquête, les photos d’une personne', () => {
                assert.ok(out.baskets.some(o => /Mariage MAZAUD 1913 \(2\)/.test(o))); assert.deepEqual(out.basket.map(r => r.t), ['La fête, scannée de travers']);
                assert.deepEqual(out.inquiry.map(r => r.t).sort(), ['La fête (détail)', 'La fête en noir et blanc']);
                assert.deepEqual(out.person.map(r => r.t), ['La fête, scannée de travers']);
            });
            t('coller une image (Ctrl+V) ; une image d’une vidéo', () => { assert.match(out.pasted.cap, /Image collée|collee/); assert.equal(byT(out.pasted.rows, 'La fête (détail)')?.k, 'meme', JSON.stringify(out.pasted.rows)); assert.match(out.videoQ, /Film de famille à 0:01/); });
            t('depuis une photo de l’app (visionneuse) : elle-même exclue ; « relier les deux » + ↶ ; « pas la même » gardé et caché ; côte à côte', () => {
                assert.equal(out.lbBtn, true); assert.equal(byT(out.fromMedia, 'La fête à VALOMBRE'), undefined); assert.equal(byT(out.fromMedia, 'La fête (détail)')?.k, 'recadree');
                assert.deepEqual(out.linked.links.map(l => [l.other, l.verdict]), [[out.fromMedia.find(r => r.t === 'La fête (détail)').id, 'same']]); assert.match(out.linkedUi, /reliées/);
                assert.equal(out.undoLink, true); assert.deepEqual(out.unlinked.links, []);
                assert.equal(byT(out.notRows, 'La fête, scannée de travers'), undefined); assert.match(out.notNote, /pas la même/); assert.deepEqual(out.notSaved.links.map(l => l.verdict), ['not']);
                assert.equal(out.compare, true);
            });
        }
        if (out.kStatus) {
            t('consultation : rien ne s’écrit (liens, empreintes), aucune empreinte calculée, la photo d’une personne vivante jamais envoyée ni comptée en clair', () => {
                assert.equal(out.kin, true);
                assert.ok(!out.kAllIds.includes(out.fromMedia?.find(r => r.t === 'La fête (retournée)')?.id ?? -1)); assert.equal(out.kAllIds.length, out.status.readable - 1, JSON.stringify(out.kAllIds));
                assert.ok(out.kScope.masked >= 1); assert.ok(!out.kTags.some(n => /LACOMBE/.test(n)));
                assert.ok(out.kWrite.error, JSON.stringify(out.kWrite)); assert.notEqual(out.kSave, 'ok');
                assert.deepEqual(out.kJob, { ran: false, running: false }); assert.match(out.kProgress, /en consultation, rien n’est calculé ni rangé/); assert.equal(out.kStatus.after, out.kStatus.before);
                assert.equal(byT(out.kRows, 'La fête (retournée)'), undefined); assert.ok(byT(out.kRows, 'La fête (détail)')); assert.match(out.kMasked, /1 photo n’est pas montrée \(personnes vivantes/); assert.equal(out.kButtons, 0);
            });
        }
        if (out.errs) {
            t('390 px, sombre : rien ne déborde (fenêtre, page de Recherche, identifier, recoller) ; aucune erreur JS', () => {
                for (const [k, o] of Object.entries({ dlg: out.narrowDlg, page: out.narrowPage, ident: out.narrowIdent, table: out.narrowTable })) assert.ok(o.page && o.dlg && !o.bad.length, `${k} : ${JSON.stringify(o)}`);
                assert.notEqual(out.darkDlg[0], 'rgb(255, 255, 255)', JSON.stringify(out.darkDlg)); assert.notEqual(out.darkDlg[0], out.darkDlg[1]);
                assert.deepEqual(out.errs, []);
            });
        }
    }
    for (const r of results) console.log(r.join(' '));
    const bad = results.filter(r => r[0] === '✗');
    console.log(bad.length ? `\n${bad.length} échec(s)` : `\n✓ ${results.length} vérifications`);
    process.exit(bad.length ? 1 : 0);
})();
