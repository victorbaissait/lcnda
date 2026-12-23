'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📣 Préparer une annonce (assets/js/heritage-annonce.js, serveur lib/annonces.php) :  node tests/test-annonce.js   (SHOTS=dossier pour des captures)
 *  1. Sans navigateur : texte simple, Markdown, BBCode ; repérage (téléphone, courriel, adresse) ; nom remplacé ; 8 languettes, 1 080 px ;
 *     rien ne part sur Internet, ni confirm() ni prompt(), aucune marque de forum ou de réseau ; branché (index.php ?v=, api.php, bouton,
 *     bloc, enquête photo) ; TSV à 8 colonnes.
 *  2. Navigateur : ouvert depuis une enquête et depuis l'enquête photo ; prérempli ; 3 formats ; vérification (vivant, téléphone,
 *     fiche confidentielle) ; floutage décochable ; PNG 1 080 sans EXIF, photos ré-enregistrées sans EXIF ; affiche A4 à 8 languettes ;
 *     📐 vers l'atelier ; « Où l'ai-je publiée ? », réponse → piste, ↶ ; bloc « Mes annonces » ; consultation en lecture seule ;
 *     390 px sombre ; aucun appel hors de l'app ; aucune boîte de dialogue ni erreur JS. Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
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
const MOD = 'assets/js/heritage-annonce.js';

function loadModule() {
    const w = { LCNDA_EXT: {}, LCNDA_I18N: null, LCNDA_NOMS_DATES: require('../assets/js/app-noms-dates.js') }; // le retrait des noms est celui de toute l'app
    const doc = { body: { classList: { contains: () => false } }, documentElement: { lang: 'fr' }, addEventListener() {} };
    new Function('window', 'document', src(MOD))(w, doc);
    return w.LCNDA_EXT.annonce;
}
/** les morceaux d'un PNG (nom → nombre) et sa taille */
function pngInfo(buf) {
    assert.equal(buf.slice(0, 8).toString('hex'), '89504e470d0a1a0a', 'signature PNG');
    const chunks = []; let i = 8; while (i < buf.length) { const len = buf.readUInt32BE(i), type = buf.slice(i + 4, i + 8).toString('latin1'); chunks.push(type); i += 12 + len; }
    return { chunks, w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}
/** les segments APPn d'un JPEG */
function jpegApps(buf) {
    const out = []; let i = 2; while (i < buf.length - 4 && buf[i] === 0xff) { const m = buf[i + 1]; if (m === 0xda) break; const len = buf.readUInt16BE(i + 2); if (m >= 0xe0 && m <= 0xef) out.push({ m: m.toString(16), id: buf.slice(i + 4, i + 10).toString('latin1') }); i += 2 + len; }
    return out;
}

async function browserPart(out) {
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-annonce-'));
    const dir = path.join(tmp, 'data'), mediaDir = path.join(dir, 'media'); fs.mkdirSync(mediaDir, { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare('SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1'); $s->execute([$t]); return (int) $s->fetchColumn(); };
$per = function ($f, $l, $living, $priv, $by) use ($pdo, $tag) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status,is_private) VALUES(?,?,'female',?,?)")->execute([$f, $l, $living, $priv]); $id = (int) $pdo->lastInsertId();
    if ($by) { $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)")->execute([$id, $tag('BIRT'), (string) $by, $by]); } return $id; };
$jeanne = $per('Jeanne', 'LACOMBE', 'deceased', 0, 1890); $lucie = $per('Lucie', 'DURAND', 'living', 0, 1955); $paul = $per('Paul', 'MAZAUD', 'deceased', 1, 1880); $leo = $per('Léo', 'VALOMBRE', 'unknown', 0, (int) date('Y') - 8);
// la photo : à gauche un damier fin (un « visage » à flouter), à droite un aplat ; avec un bloc EXIF et une position GPS
$im = imagecreatetruecolor(400, 300); imagefill($im, 0, 0, imagecolorallocate($im, 190, 170, 140));
for ($y = 0; $y < 300; $y += 4) { for ($x = 0; $x < 200; $x += 4) { $c = (($x + $y) / 4) % 2 ? imagecolorallocate($im, 20, 20, 20) : imagecolorallocate($im, 240, 240, 240); imagefilledrectangle($im, $x, $y, $x + 3, $y + 3, $c); } }
ob_start(); imagejpeg($im, null, 92); $jpg = ob_get_clean();
$ifd = "MM\0*\0\0\0\x08" . "\0\x01" . "\x88\x25\0\x04\0\0\0\x01\0\0\0\x1a" . "\0\0\0\0" . "\0\x01" . "\0\x01\0\x02\0\0\0\x02N\0\0\0" . "\0\0\0\0";
$app1 = "Exif\0\0" . $ifd; $jpg = substr($jpg, 0, 2) . "\xFF\xE1" . pack('n', strlen($app1) + 2) . $app1 . substr($jpg, 2);
file_put_contents(MEDIA_DIR . '/mariage.jpg', $jpg);
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)")->execute(['Mariage devant la grange', 'mariage.jpg', 'mariage.jpg']); $m = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h) VALUES(?,?,?,?,?,?)")->execute([$m, $lucie, 10, 20, 30, 40]);
$pdo->prepare("INSERT INTO media_tags(media_id, person_id, x, y, w, h) VALUES(?,?,?,?,?,?)")->execute([$m, $leo, 60, 20, 20, 30]);
$pdo->prepare("INSERT INTO investigations(person_id, title, question, known_facts) VALUES(?,?,?,?)")->execute([$jeanne, 'Les parents de Jeanne LACOMBE', 'Qui sont les parents de Jeanne LACOMBE ?', "Née vers 1890 à Meymac\nPaul MAZAUD était son parrain\n**Mariée** en 1912"]); $inv = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO investigation_items(investigation_id, kind, title, notes, status) VALUES(?,?,?,?,?)")->execute([$inv, 'lead', 'Registres de Meymac', 'note privée de tante Lucie', 'to_explore']);
$pdo->prepare("INSERT INTO investigation_media(investigation_id, media_id, verdict) VALUES(?,?,'interesting')")->execute([$inv, $m]);
echo json_encode(['inv' => $inv, 'm' => $m, 'lucie' => $lucie]);`));
    out.srcExif = jpegApps(fs.readFileSync(path.join(mediaDir, 'mariage.jpg'))).some(a => a.id.startsWith('Exif'));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
        await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: base });
        const p = await ctx.newPage(); const errs = [], reqs = [], dialogs = [];
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { dialogs.push(d.type() + ' ' + d.message()); d.dismiss().catch(() => {}); });
        p.on('request', r => reqs.push({ url: r.url(), method: r.method() }));
        p.on('console', m => { if (m.type() === 'error' && process.env.DEBUG) console.log('console:', m.text()); });
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.annonce && window.LCNDA_EXT?.enqPerso && window.LCNDA_EXT?.enquetePhoto && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        const api = (action, q = {}) => p.evaluate(([a, x]) => window.LCNDA_APP.api(a, x), [action, q]);
        const post = (action, b = {}) => p.evaluate(([a, x]) => window.LCNDA_APP.api(a, {}, { method: 'POST', body: x }), [action, b]);
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const D = 'dialog.ann-dlg[open]';
        const go = async () => { await p.waitForSelector(`${D} [data-ann-check]:not([hidden]) [data-ann-go]`, { timeout: 8000 }); await sleep(150); await p.click(`${D} [data-ann-check] [data-ann-go]`); await sleep(400); };
        const tab = async k => { await p.click(`${D} [data-ann-tab="${k}"]`); await sleep(500); };
        const undoClick = async () => { await sleep(200); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler/.test(x.textContent)); b?.click(); return !!b; }); await sleep(900); return ok; };
        const clearToasts = () => p.evaluate(() => document.querySelectorAll('.toast, [class*="toast"]').forEach(t => { if (t.querySelector('button')) t.remove(); }));
        const openInv = async id => { await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, id); await p.waitForSelector('.investigation-detail [data-enq-grid]', { timeout: 20000 }); await sleep(500); };
        const items = async () => (await api('investigation', { id: seed.inv })).items;

        /* 1. depuis une enquête : le bouton de la barre du haut */
        await openInv(seed.inv);
        out.invBtn = await p.evaluate(() => { const b = document.querySelector('.investigation-detail [data-enq-annonce]'); return b ? { text: b.textContent.trim(), inMenu: !!b.closest('.ui-ph-menu') } : null; });
        await p.evaluate(() => document.querySelector('.investigation-detail [data-enq-annonce]').click());
        await p.waitForSelector(D, { timeout: 10000 }); await sleep(800);
        out.pre = await p.evaluate(s => { const d = document.querySelector(s), st = window.LCNDA_EXT.annonce._state();
            return { title: d.querySelector('[data-ann-f="title"]').value, text: d.querySelector('[data-ann-f="text"]').value, known: st.draft.known, sought: st.draft.sought, photos: st.draft.photos, blur: d.querySelector('[data-ann-f="blur"]').checked, never: d.querySelector('.ann-never').textContent, scope: st.scope }; }, D);
        await shot('annonce-1280-edit.png');

        /* 2. un vivant et un téléphone tapés dans le texte ; une fiche confidentielle déjà dans « ce que je sais » */
        await p.fill(`${D} [data-ann-f="text"]`, `${out.pre.text} Appelez Lucie DURAND au 06 12 34 56 78.`);
        await p.fill(`${D} [data-ann-f="reply"]`, 'Par message privé sur le forum · mon.adresse@exemple.fr');
        await sleep(1200);
        await tab('text');
        const fmtOut = async k => { await p.click(`${D} [data-ann-fmt="${k}"]`); await sleep(200); return p.inputValue(`${D} [data-ann-out]`); };
        out.fmt = { text: await fmtOut('text'), md: await fmtOut('md'), bb: await fmtOut('bb') };
        await p.click(`${D} [data-ann-fmt="text"]`);
        await p.click(`${D} [data-ann-copy]`); await p.waitForSelector(`${D} [data-ann-check]:not([hidden])`, { timeout: 8000 }); await sleep(300);
        out.check1 = await p.evaluate(s => ({ warn: [...document.querySelectorAll(`${s} .ann-warn li`)].map(l => l.textContent), info: [...document.querySelectorAll(`${s} .ann-info li`)].map(l => l.textContent) }), D);
        await shot('annonce-1280-check.png');
        // corriger le nom puis le téléphone
        const fixFirst = async re => { const i = await p.evaluate(([s, r]) => [...document.querySelectorAll(`${s} .ann-warn li`)].findIndex(l => new RegExp(r).test(l.textContent)), [D, re]); if (i >= 0) { await p.click(`${D} .ann-warn li:nth-child(${i + 1}) [data-ann-fix]`); await sleep(700); } return i; };
        out.fixName = await fixFirst('DURAND'); out.fixPhone = await fixFirst('téléphone');
        out.check2 = await p.evaluate(s => [...document.querySelectorAll(`${s} .ann-warn li`)].map(l => l.textContent), D);
        await go();
        out.copied = await p.evaluate(() => window.LCNDA_EXT.annonce._copied);
        out.clip = await p.evaluate(() => navigator.clipboard.readText()).catch(() => '');

        /* 3. le floutage : coché d'office ; décoché → la vérification le signale ; le visage flouté a perdu son détail */
        out.blur = await p.evaluate(async m => { const A = window.LCNDA_EXT.annonce, st = A._state(); st.cache.clear();
            const vari = cv => { const x0 = Math.round(cv.width * 0.12), y0 = Math.round(cv.height * 0.25), w = Math.round(cv.width * 0.25), h = Math.round(cv.height * 0.3), d = cv.getContext('2d').getImageData(x0, y0, w, h).data; let s = 0, s2 = 0, n = 0; for (let i = 0; i < d.length; i += 4) { const g = (d[i] + d[i + 1] + d[i + 2]) / 3; s += g; s2 += g * g; n++; } return s2 / n - (s / n) ** 2; };
            return { on: vari(await A.photoCanvas(m, true)), off: vari(await A.photoCanvas(m, false)) }; }, seed.m);
        await tab('edit'); await p.uncheck(`${D} [data-ann-f="blur"]`); await sleep(300);
        out.blurState = await p.evaluate(() => window.LCNDA_EXT.annonce._state().draft.blur);
        await tab('image'); await p.click(`${D} [data-ann-png]`); await p.waitForSelector(`${D} [data-ann-check]:not([hidden])`); await sleep(300);
        out.facesWarn = await p.evaluate(s => [...document.querySelectorAll(`${s} .ann-warn li`)].map(l => l.textContent).find(t => /visage/.test(t)) || '', D);
        await fixFirst('visage'); out.blurAfterFix = await p.evaluate(() => window.LCNDA_EXT.annonce._state().draft.blur);
        out.blurBox = await p.evaluate(s => document.querySelector(`${s} [data-ann-f="blur"]`)?.checked, D);

        /* 4. le PNG carré : 1 080 × 1 080, aucun EXIF */
        const dl1 = p.waitForEvent('download', { timeout: 10000 }); await go(); const d1 = await dl1;
        const pngBuf = fs.readFileSync(await d1.path()); out.png = { name: d1.suggestedFilename(), ...pngInfo(pngBuf), exif: pngBuf.includes(Buffer.from('Exif')), gps: pngBuf.includes(Buffer.from('GPS')) };
        await shot('annonce-1280-image.png');
        /* les photos à joindre : ré-enregistrées, sans EXIF */
        await tab('text'); const dl2 = p.waitForEvent('download', { timeout: 10000 }); await p.click(`${D} [data-ann-photos]`); await go(); const d2 = await dl2;
        const jb = fs.readFileSync(await d2.path()); out.jpg = { name: d2.suggestedFilename(), soi: jb.slice(0, 2).toString('hex'), apps: jpegApps(jb), exif: jb.includes(Buffer.from('Exif\0')) };

        /* 5. l'affiche A4 à 8 languettes, imprimée */
        await tab('flyer'); await sleep(600);
        out.flyer = await p.evaluate(s => ({ strips: document.querySelector(`${s} [data-ann-flyer]`).dataset.strips, html: document.querySelector(`${s} [data-ann-flyer]`).srcdoc.includes('AVIS DE RECHERCHE') }), D);
        await p.evaluate(() => { window.__print = null; window.LCNDA_UI.__op = window.LCNDA_UI.openPrintDialog; window.LCNDA_UI.openPrintDialog = o => { window.__print = o; }; });
        await p.click(`${D} [data-ann-print]`); await go();
        out.print = await p.evaluate(() => { const o = window.__print; window.LCNDA_UI.openPrintDialog = window.LCNDA_UI.__op; return o ? { key: o.key, strips: (o.html.match(/class="strip"/g) || []).length, a4: /size:A4/.test(o.html), noMazaud: !/Paul MAZAUD/.test(o.html), noDurand: !/DURAND/.test(o.html) } : null; });
        await shot('annonce-1280-flyer.png');

        /* 6. 📐 vers l'atelier de mise en page (la carte, puis l'affiche) */
        await p.evaluate(() => { window.__lay = []; const L = window.LCNDA_EXT.v2bToLayout; window.__layOrig = L.image; L.image = async o => { window.__lay.push({ src: o.src.slice(0, 22), w: o.w, h: o.h, title: o.title }); }; });
        await tab('image'); await p.click(`${D} [data-ann-layout="card"]`); await go(); await sleep(400);
        out.lay1Closed = !(await p.$(D));
        await p.evaluate(() => document.querySelector('.investigation-detail [data-enq-annonce]').click()); await p.waitForSelector(D); await sleep(600);
        await tab('flyer'); await p.click(`${D} [data-ann-layout="flyer"]`); await go(); await sleep(400);
        out.lay = await p.evaluate(() => { window.LCNDA_EXT.v2bToLayout.image = window.__layOrig; return window.__lay; });
        out.reopenKept = null;

        /* 7. « Où l'ai-je publiée ? » : endroit, réponse, ➜ piste, ↶ */
        await p.evaluate(() => document.querySelector('.investigation-detail [data-enq-annonce]').click()); await p.waitForSelector(D); await sleep(600);
        out.reopenKept = await p.evaluate(() => window.LCNDA_EXT.annonce._state().draft.reply);
        await tab('where');
        await p.fill(`${D} [data-ann-addplace] [name=where]`, 'Un forum de généalogie (rubrique Corrèze)'); await p.click(`${D} [data-ann-addplace] [type=submit]`); await sleep(800);
        await p.fill(`${D} [data-ann-addreply] [name=t]`, 'La ferme ressemble à celle des MAZAUD à Meymac'); await p.click(`${D} [data-ann-addreply] [type=submit]`); await sleep(800);
        await clearToasts();
        const n0 = (await items()).length;
        await p.click(`${D} [data-ann-lead]`); await sleep(1200);
        const it1 = await items(); out.lead = { added: it1.length - n0, item: it1.find(x => /Réponse à l’annonce/.test(x.title)) || null, badge: await p.$eval(`${D} .ann-lead-ok`, e => e.textContent).catch(() => '') };
        out.lead.undo = await undoClick(); out.lead.after = (await items()).length - n0;
        const lst = await api('annonce', { op: 'list', scope: 'inv', ref: seed.inv }); out.lead.stored = lst.annonces[0]?.places?.[0]?.replies?.[0] || null; out.lead.count = lst.annonces.length;
        out.lead.buttonBack = !!(await p.$(`${D} [data-ann-lead]`));
        await shot('annonce-1280-where.png');
        await p.click(`${D} [data-ann-x]`); await sleep(500);

        /* 8. le bloc « 📣 Mes annonces » */
        out.block = await p.evaluate(async id => { const h = document.createElement('div'); h.id = 'ann-test-block'; h.innerHTML = window.LCNDA_EXT.annonce.blockHtml(id); document.body.appendChild(h); await new Promise(r => setTimeout(r, 1200)); const t = h.textContent; const n = h.querySelectorAll('[data-ann-bopen]').length; h.remove(); return { t, n }; }, seed.inv);
        out.blockKey = await p.evaluate(() => window.LCNDA_EXT.enqPerso.BUILTIN.some(b => b[0] === 'annonces'));

        /* 9. depuis l'enquête photo */
        const ep = await post('ep_write', { op: 'create', media_ids: [seed.m], title: 'Mariage devant la grange' }); const EPID = ep.id ?? ep.result?.id;
        await post('ep_write', { op: 'clue_save', inquiry_id: EPID, kind: 'support', text: 'Photographe de Brive (cachet au dos)', certainty: 'probable' });
        await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), EPID); await p.waitForSelector('dialog.ep-dlg [data-ep-cmd="annonce"]', { timeout: 15000 }); await sleep(500);
        await p.click('dialog.ep-dlg [data-ep-cmd="annonce"]'); await p.waitForSelector(D, { timeout: 10000 }); await sleep(800);
        out.ep = await p.evaluate(() => { const st = window.LCNDA_EXT.annonce._state(); return { scope: st.scope, title: st.draft.title, known: st.draft.known, sought: st.draft.sought.map(x => x.t), photos: st.draft.photos.length, api: !!st.api }; });
        out.epMenu = await p.evaluate(() => typeof window.LCNDA_EXT.enquetePhoto.current.exportMenu === 'function');
        await tab('where'); await p.fill(`${D} [data-ann-addplace] [name=where]`, 'Un groupe d’entraide (photos anciennes)'); await p.click(`${D} [data-ann-addplace] [type=submit]`); await sleep(800);
        await p.fill(`${D} [data-ann-addreply] [name=t]`, 'La ferme des LACOMBE à Meymac'); await p.click(`${D} [data-ann-addreply] [type=submit]`); await sleep(800); await clearToasts();
        const clues = async () => (await api('ep', { op: 'get', id: EPID })).inquiry.clues;
        const c0 = (await clues()).length; await p.click(`${D} [data-ann-lead]`); await sleep(1200);
        const cl = await clues(); out.epLead = { added: cl.length - c0, c: cl.find(x => /LACOMBE à Meymac/.test(x.text)) || null };
        out.epLead.undo = await undoClick(); out.epLead.after = (await clues()).length - c0;
        await p.click(`${D} [data-ann-x]`); await sleep(400); await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);

        /* 10. 390 px, sombre : rien ne déborde */
        await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: 'dark' });
        await p.evaluate(() => { const r = document.documentElement; window.__st = r.getAttribute('style') || ''; r.removeAttribute('style'); r.dataset.theme = 'dark'; });
        await openInv(seed.inv);
        await p.evaluate(() => document.querySelector('.investigation-detail [data-enq-annonce]').click()); await p.waitForSelector(D); await sleep(800);
        out.narrow = {};
        for (const k of ['edit', 'text', 'image', 'flyer', 'where']) {
            await tab(k);
            out.narrow[k] = await p.evaluate(s => { const d = document.querySelector(s); return [...d.querySelectorAll('*')].filter(e => { if (e.closest('[hidden]')) return false; const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className?.baseVal ?? e.className ?? e.tagName).slice(0, 5); }, D);
            await shot(`annonce-390-dark-${k}.png`);
        }
        out.dark = await p.evaluate(s => { const c = getComputedStyle(document.querySelector(s)).backgroundColor.match(/\d+/g).map(Number); return (c[0] + c[1] + c[2]) / 3; }, D);
        await p.click(`${D} [data-ann-x]`); await sleep(300);
        await p.setViewportSize({ width: 1280, height: 900 }); await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const r = document.documentElement; r.dataset.theme = 'light'; if (window.__st) r.setAttribute('style', window.__st); });

        /* 11. consultation : rien à préparer, rien ne s'écrit */
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        await openInv(seed.inv);
        out.kiosk = { btn: !!(await p.$('.investigation-detail [data-enq-annonce]')) };
        await p.evaluate(id => window.LCNDA_EXT.annonce.open({ scope: 'inv', ref: id }), seed.inv); await sleep(600);
        out.kiosk.dlg = !!(await p.$(D));
        await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        fs.writeFileSync(path.join(dir, 'consultation.json'), JSON.stringify({ hash: 'x', since: '2026-01-01' }));
        out.kiosk.list = await api('annonce', { op: 'list', scope: 'inv', ref: seed.inv });
        out.kiosk.prefill = await api('annonce', { op: 'prefill', scope: 'inv', ref: seed.inv }).then(() => 'ok', e => String(e.message || e));
        out.kiosk.write = await post('annonce_write', { op: 'save', scope: 'inv', ref: seed.inv, draft: { title: 'x' } }).then(() => 'ok', e => String(e.message || e));
        fs.unlinkSync(path.join(dir, 'consultation.json'));

        /* le serveur : une fiche confidentielle et un vivant repérés ; une piste d'une autre enquête jamais retirée */
        out.check = await post('annonce_write', { op: 'check', text: 'Lucie DURAND et Paul MAZAUD, puis Jeanne LACOMBE' });
        out.ext = reqs.filter(r => !r.url.startsWith(base) && !r.url.startsWith('blob:') && !r.url.startsWith('data:')).map(r => r.url);
        out.errs = errs; out.dialogs = dialogs;
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
}

(async () => {
    const results = [];
    const t = async (name, fn) => { try { await fn(); results.push(['✓', name]); } catch (e) { results.push(['✗', name, e.message]); } };
    const M = loadModule(), C = M.core;
    const d = { title: 'Qui reconnaît ce mariage ? Corrèze, vers 1925', text: 'Je cherche à identifier les personnes et le lieu de cette photo de famille LACOMBE.',
        known: [{ t: 'Mariage en été, années 1920', on: true }, { t: 'Note privée', on: false }], sought: [{ t: 'Le nom des mariés', on: true }], reply: 'message privé' };

    await t('📋 trois formats : texte simple, Markdown (gras, listes, citation), BBCode ([b], [list], [*]) ; ce qui n’est pas coché reste dehors', () => {
        const v = C.view(d), tx = C.fmt.text(v), md = C.fmt.md(v), bb = C.fmt.bb(v);
        assert.match(tx, /^Qui reconnaît ce mariage/); assert.match(tx, /Ce que l’on sait :\n- Mariage en été/); assert.match(tx, /Merci de me répondre : message privé/);
        assert.match(md, /^\*\*Qui reconnaît/); assert.match(md, /\*\*Ce que l’on cherche\*\*\n- Le nom des mariés/); assert.match(md, /^> Merci/m);
        assert.match(bb, /^\[b\]Qui reconnaît.*\[\/b\]/); assert.match(bb, /\[list\]\n\[\*\]Mariage en été, années 1920\n\[\/list\]/); assert.match(bb, /\[i\]Merci/);
        for (const s of [tx, md, bb]) assert.doesNotMatch(s, /Note privée/);
    });
    await t('🛡 repérage : téléphone (06…, +33…), courriel, adresse ; pas une année ni une suite d’années', () => {
        const s = C.scan('Appelez le 06 12 34 56 78 ou +33 6 12 34 56 78, écrire à mon.adresse@exemple.fr, au 12 rue des Lilas ou 19100 Brive. Né en 1925, 1920-1925.');
        assert.equal(s.phone.length, 2); assert.deepEqual(s.email, ['mon.adresse@exemple.fr']); assert.ok(s.addr.some(a => /12 rue des Lilas/.test(a)) && s.addr.some(a => /19100 Brive/.test(a)), JSON.stringify(s.addr));
        assert.deepEqual(C.scan('Années 1920 à 1925, photo 1925.').phone, []);
    });
    await t('🔐 un nom remplacé (prénom nom, nom prénom, prénom composé) ; une fiche confidentielle jamais dans l’annonce', () => {
        const n = [{ first: 'Paul', last: 'MAZAUD' }];
        assert.equal(C.scrubText('Paul MAZAUD et MAZAUD Paul, Paul-Henri MAZAUD', n, 'X'), 'X et X, X');
        assert.equal(C.view({ ...d, text: 'Parrain : Paul MAZAUD.' }, n).text, 'Parrain : une personne de la famille.');
        assert.equal(C.scrubText('Les MAZAUD de Meymac', n, 'X'), 'Les MAZAUD de Meymac', 'le nom de famille seul reste');
    });
    await t('🖼 ✂️ carré 1 080 px, 8 languettes', () => { assert.equal(C.CARD, 1080); assert.equal(C.STRIPS, 8); });
    await t('rien ne part : ni fetch, ni XMLHttpRequest, ni WebSocket ; serveur sans Internet ; ni confirm() ni prompt() ; aucune marque de forum ni de réseau ; noms inventés', () => {
        const m = src(MOD), php = src('lib/annonces.php'), tsv = src('assets/i18n/src/annonce.tsv');
        assert.doesNotMatch(m, /fetch\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|navigator\.geolocation/);
        assert.doesNotMatch(php, /curl_|file_get_contents\(\s*['"]http|fsockopen|stream_socket_client/);
        assert.doesNotMatch(m, /\bconfirm\(|\bprompt\(/);
        assert.doesNotMatch(m + php + tsv, /facebook|geneanet|reddit|twitter|instagram|whatsapp|leboncoin|filae|myheritage|ancestry|familysearch|tiktok/i);
        assert.doesNotMatch(m + php, /Personne #|fiche n°/i);
        assert.match(m, /blur\(\$\{Math\.max\(6, u \* 6\)\}px\)/, 'même flou que Partager sans risque'); assert.match(m, /S\.api\.composite\(im, \{layers: false, extraBlur: rects\}\)/);
        const real = new RegExp(`\\b(${['DUP' + 'ONT', 'MAR' + 'TIN', 'BER' + 'NARD'].join('|')})\\b`); assert.doesNotMatch(src('tests/test-annonce.js') + m + php, real);
    });
    await t('branché : index.php (un ?v= pour le script, après l’enquête photo), feuille de style ; api.php ; bouton de l’enquête et clé « annonce » de la barre ; bloc « annonces » ; enquête photo (barre et ⤓)', () => {
        const idx = src('index.php'); assert.match(idx, /heritage-annonce\.js\?v=\d+"/); assert.match(idx, /assets\/css\/annonce\.css\?v=1"/);
        assert.ok(idx.indexOf('heritage-annonce.js') > idx.indexOf('heritage-enquete-photo.js?v='));
        assert.match(src('api.php'), /\$action === 'annonce' \|\| \$action === 'annonce_write'.*\n.*lib\/annonces\.php/);
        assert.match(src('assets/js/app-enquetes.js'), /data-enq-annonce="\$\{Number\(id\)\}"/);
        const per = src('assets/js/heritage-enquete-perso.js'); assert.match(per, /\['annonce', '📣', 'Préparer une annonce', '\[data-enq-annonce\]', 'menu'\]/); assert.match(per, /case 'annonces': return ext\.annonce/);
        const ep = src('assets/js/heritage-enquete-photo.js'); assert.match(ep, /ext\.annonce\.button\('data-ep-cmd="annonce"'\)/); assert.match(ep, /k === 'annonce'\) ext\.annonce\?\.openPhoto/); assert.match(ep, /label: T\('Préparer une annonce…'\)/);
        assert.match(src('lib/annonces.php'), /CREATE TABLE IF NOT EXISTS annonces/);
    });
    await t('textes traduits (7 premières langues) ; TSV à 8 colonnes, mêmes {…}', () => {
        const tsv = src('assets/i18n/src/annonce.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        const ph = s => (s.match(/\{\w+\}/g) || []).sort().join();
        tsv.slice(1).filter(x => x.trim() && !x.startsWith('#')).forEach(x => { const c = x.split(' ¦ '); assert.equal(c.length, 8, x.slice(0, 60)); c.forEach(v => assert.equal(ph(v), ph(c[0]), x.slice(0, 60))); });
        const keys = [...src(MOD).matchAll(/\bT\('((?:[^'\\]|\\.)*)'/g)].map(x => x[1]);
        for (const l of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const dict = JSON.parse(src(`assets/i18n/${l}.json`)); const miss = keys.filter(k => dict[k] == null); assert.deepEqual(miss, [], l); }
    });

    if (!chromium) results.push(['⚠', 'navigateur absent : partie navigateur sautée']);
    else {
        const out = {}; let err = null;
        try { await browserPart(out); } catch (e) { err = e; }
        await t('navigateur : tout a tourné', () => { if (err) throw err; });
        if (!err) {
            await t('1 ouvert depuis l’enquête (📣 dans le ⋯ du haut) ; prérempli : titre, phrase de l’« Avis de recherche », ce que je sais, question cochée, piste non cochée, photo ; floutage coché d’office ; « ne publie nulle part »', () => {
                assert.ok(out.invBtn && /Préparer une annonce/.test(out.invBtn.text) && out.invBtn.inMenu, 'dans le ⋯ de l’enquête (la rangée du haut reste ✏️ ＋ ⤓ 🖨 ⋯) : ' + JSON.stringify(out.invBtn)); assert.equal(out.pre.scope, 'inv');
                assert.equal(out.pre.title, 'Les parents de Jeanne LACOMBE'); assert.equal(out.pre.text, 'Je recherche tout renseignement sur Jeanne LACOMBE.');
                assert.deepEqual(out.pre.known.map(x => x.t), ['Née vers 1890 à Meymac', 'Paul MAZAUD était son parrain', 'Mariée en 1912']); assert.ok(out.pre.known.every(x => x.on));
                assert.deepEqual(out.pre.sought, [{ t: 'Qui sont les parents de Jeanne LACOMBE ?', on: true }, { t: 'Registres de Meymac', on: false }]);
                assert.deepEqual(out.pre.photos.map(x => x.on), [true]); assert.equal(out.pre.blur, true); assert.match(out.pre.never, /ne publie nulle part/);
                assert.doesNotMatch(JSON.stringify(out.pre), /tante Lucie/, 'jamais les notes des pistes');
            });
            await t('2 les trois formats à l’écran ; la fiche confidentielle (Paul MAZAUD) remplacée dès l’aperçu', () => {
                assert.match(out.fmt.text, /Ce que l’on sait :\n- Née vers 1890/); assert.match(out.fmt.md, /\*\*Ce que l’on sait\*\*/); assert.match(out.fmt.bb, /\[list\]\n\[\*\]Née vers 1890/);
                for (const s of Object.values(out.fmt)) { assert.doesNotMatch(s, /Paul MAZAUD/); assert.match(s, /une personne de la famille était son parrain/); }
            });
            await t('🛡 avant « Copier » : un vivant (Lucie DURAND) et un téléphone signalés, la fiche confidentielle et les EXIF dits ; corrigés d’un clic ; le texte copié est propre', () => {
                assert.ok(out.check1.warn.some(w => /Lucie DURAND.*vivante/.test(w)), out.check1.warn.join(' | ')); assert.ok(out.check1.warn.some(w => /téléphone.*06 12 34 56 78/.test(w)));
                assert.ok(out.check1.info.some(i => /Paul MAZAUD.*confidentielle/.test(i))); assert.ok(out.check1.info.some(i => /EXIF et position GPS retirées/.test(i))); assert.ok(out.check1.info.some(i => /contact sera lu par tous/.test(i)));
                assert.ok(out.fixName >= 0 && out.fixPhone >= 0); assert.ok(!out.check2.some(w => /DURAND|téléphone/.test(w)), out.check2.join(' | '));
                assert.match(out.copied, /^Les parents de Jeanne LACOMBE/); assert.doesNotMatch(out.copied, /DURAND|06 12 34|Paul MAZAUD/); assert.match(out.copied, /Appelez une personne de la famille au/);
                if (out.clip) assert.equal(out.clip, out.copied);
            });
            await t('▦ floutage : le visage flouté perd son détail ; décoché → la vérification signale les visages (enfant et vivant), « Flouter » le remet', () => {
                assert.ok(out.blur.off > 3000 && out.blur.on < out.blur.off / 4, JSON.stringify(out.blur));
                assert.equal(out.blurState, false); assert.match(out.facesWarn, /1 visage\(s\) d’enfant et 1 visage\(s\) de vivant/); assert.equal(out.blurAfterFix, true); assert.equal(out.blurBox, true);
            });
            await t('🖼 PNG 1 080 × 1 080 sans EXIF ni GPS ; ⤓ photos ré-enregistrées (JPEG) sans le bloc EXIF de l’original', () => {
                assert.equal(out.srcExif, true, 'l’original a bien un EXIF');
                assert.match(out.png.name, /\.png$/); assert.equal(out.png.w, 1080); assert.equal(out.png.h, 1080);
                assert.ok(!out.png.chunks.includes('eXIf') && !out.png.chunks.some(c => /^[tiz]TXt$/.test(c)), out.png.chunks.join()); assert.equal(out.png.exif, false); assert.equal(out.png.gps, false);
                assert.match(out.jpg.name, /-1\.jpg$/); assert.equal(out.jpg.soi, 'ffd8'); assert.ok(!out.jpg.apps.some(a => a.id.startsWith('Exif')), JSON.stringify(out.jpg.apps)); assert.equal(out.jpg.exif, false);
            });
            await t('✂️ affiche A4 « Avis de recherche » : 8 languettes à l’aperçu et à l’impression, propre (pas de vivant ni de confidentiel)', () => {
                assert.equal(out.flyer.strips, '8'); assert.equal(out.flyer.html, true);
                assert.ok(out.print, 'impression appelée'); assert.equal(out.print.key, 'annonce-affiche'); assert.equal(out.print.strips, 8); assert.equal(out.print.a4, true); assert.equal(out.print.noMazaud, true); assert.equal(out.print.noDurand, true);
            });
            await t('📐 la carte (1 080²) et l’affiche (A4) partent dans l’atelier de mise en page (ext.v2bToLayout.image) ; le brouillon est gardé', () => {
                assert.equal(out.lay.length, 2); assert.equal(out.lay[0].src, 'data:image/png;base64,'); assert.deepEqual([out.lay[0].w, out.lay[0].h], [1080, 1080]); assert.deepEqual([out.lay[1].w, out.lay[1].h], [1240, 1754]);
                assert.equal(out.lay1Closed, true); assert.equal(out.reopenKept, 'Par message privé sur le forum · mon.adresse@exemple.fr');
            });
            await t('📌 « Où l’ai-je publiée ? » : endroit et réponse gardés avec l’enquête ; « ➜ En faire une piste » → piste « À explorer » ; ↶ la retire', () => {
                assert.equal(out.lead.added, 1); assert.equal(out.lead.item.status, 'to_explore'); assert.match(out.lead.item.title, /La ferme ressemble à celle des MAZAUD/); assert.match(out.lead.badge, /Devenue une piste/);
                assert.equal(out.lead.undo, true); assert.equal(out.lead.after, 0); assert.equal(out.lead.stored.lead, 0); assert.equal(out.lead.stored.t, 'La ferme ressemble à celle des MAZAUD à Meymac'); assert.equal(out.lead.buttonBack, true); assert.equal(out.lead.count, 1);
            });
            await t('📣 le bloc « Mes annonces » : l’annonce, ses endroits et réponses ; clé dans la bibliothèque des blocs', () => { assert.equal(out.block.n, 1); assert.match(out.block.t, /1 endroit\(s\) · 1 réponse\(s\)/); assert.equal(out.blockKey, true); });
            await t('🔎 depuis l’enquête photo (bouton de la barre) : indices et photo repris, le lieu, la date, les noms cherchés ; une réponse → indice « Supposé », ↶', () => {
                assert.equal(out.ep.scope, 'ep'); assert.equal(out.ep.api, true); assert.match(out.ep.title, /^Qui reconnaît cette photo \?/); assert.equal(out.ep.photos, 1);
                assert.ok(out.ep.known.some(k => /Photographe de Brive/.test(k.t) && k.on)); assert.ok(out.ep.sought.includes('Le lieu de la photo') && out.ep.sought.includes('La date de la photo'));
                assert.equal(out.epLead.added, 1); assert.equal(out.epLead.c.certainty, 'supposed'); assert.equal(out.epLead.undo, true); assert.equal(out.epLead.after, 0); assert.equal(out.epMenu, true);
            });
            await t('390 px, sombre : aucun débordement dans les 5 onglets ; fond sombre', () => { for (const [k, v] of Object.entries(out.narrow)) assert.deepEqual(v, [], k); assert.ok(out.dark < 80, String(out.dark)); });
            await t('consultation : pas de bouton, pas de fenêtre ; le serveur ne prépare rien, ne liste rien, n’écrit rien', () => {
                assert.equal(out.kiosk.btn, false); assert.equal(out.kiosk.dlg, false); assert.equal(out.kiosk.list.ro, true); assert.deepEqual(out.kiosk.list.annonces, []);
                assert.match(out.kiosk.prefill, /consultation/i); assert.match(out.kiosk.write, /consultation/i);
            });
            await t('le serveur repère un vivant et une fiche confidentielle (pas une personne décédée)', () => {
                const n = out.check.names || out.check.result?.names; assert.deepEqual(n.map(x => [x.name, x.confidential]).sort(), [['Lucie DURAND', false], ['Paul MAZAUD', true]]);
            });
            await t('aucun appel hors de l’app ; ni confirm, ni prompt, ni alert ; aucune erreur JS', () => { assert.deepEqual(out.ext, []); assert.deepEqual(out.dialogs, []); assert.deepEqual(out.errs, []); });
        }
    }
    let bad = 0; for (const [s, n, m] of results) { console.log(`${s} ${n}${m ? `\n    ${m}` : ''}`); if (s === '✗') bad++; }
    console.log(`\n${results.length - bad}/${results.length} ${bad ? '— ÉCHEC' : 'OK'}`); process.exit(bad ? 1 : 0);
})();
