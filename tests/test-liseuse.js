#!/usr/bin/env node
/* 📖 La Liseuse d'un recueil (Documents → Recueils → « 📖 Liseuse », assets/js/heritage-liseuse.js) et 🖼 « Voir la ligne de l'image »
 * dans le bloc « Transcription » d'un document : pages dans l'ordre, ← → / bords / réglette / case du numéro, une ou deux pages,
 * zoom, 📜 transcription posée sur les zones (transparence) ou à côté (sans zones : à côté), ⓘ Notes et infos, ⚙ réglages retenus
 * (une seule clé genealogie-liseuse), la page retenue par recueil, « ? », Échap ; mode consultation : on lit, le vivant n'est pas nommé.
 *   node tests/test-liseuse.js        (SHOT=dossier : captures d'écran)
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOT = process.env.SHOT || '';

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-liseuse-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    // 3 pages de registre : des lignes d'écriture dessinées (barres sombres) ; la page 1 a un acte de l'Atelier avec 3 zones (une 4ᵉ sur une autre page)
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1),(2,'Camille','VALOMBRE','female','living',0)");
foreach (range(1, 3) as $id) { $im = imagecreatetruecolor(600, 800); imagefill($im, 0, 0, imagecolorallocate($im, 236, 224, 196)); $ink = imagecolorallocate($im, 40, 30, 20);
    foreach ([100, 200, 300, 400, 500] as $i => $y) { imagefilledrectangle($im, 60, $y, 60 + 380 + $i * 20, $y + 30, $ink); } imagestring($im, 5, 260, 720, "PAGE $id", $ink); imagepng($im, MEDIA_DIR . "/r$id.png"); }
$m = $pdo->prepare("INSERT INTO media(id,title,filename,thumbnail,media_type,date_text,document_reference,description,transcription) VALUES(?,?,?,?,?,?,?,?,?)");
$m->execute([1, 'Registre, folio 1', 'r1.png', 'r1.png', 'image', '1872', '3 E 45', 'Folio abîmé en bas à droite.', '']);
$m->execute([2, 'Registre, folio 2', 'r2.png', 'r2.png', 'image', '1872', '3 E 45', '', "Texte sans zones\nde la page deux"]);
$m->execute([3, 'Registre, folio 3', 'r3.png', 'r3.png', 'image', '1873', '', '', '']);
$pdo->exec("INSERT INTO media_links(media_id,entity_type,entity_id) VALUES(1,'person',1),(1,'person',2)");
act_transcriptions_ensure($pdo);
$body = "Naissance de Jean DURAND\nfils de Pierre DURAND\net de Marie LACOMBE";
$zones = [['id' => 'a', 'x' => 60, 'y' => 100, 'w' => 380, 'h' => 30, 's' => 0, 'e' => 24], ['id' => 'b', 'x' => 60, 'y' => 200, 'w' => 400, 'h' => 30, 's' => 25, 'e' => 46],
          ['id' => 'c', 'x' => 60, 'y' => 300, 'w' => 420, 'h' => 30, 's' => 47, 'e' => 67], ['id' => 'd', 'x' => 1, 'y' => 1, 'w' => 5, 'h' => 5, 's' => 0, 'e' => 5, 'p' => 3]];
$pdo->prepare("INSERT INTO act_transcriptions(media_id,kind,title,date_text,place,body,data_json) VALUES(1,'naissance','Naissance de Jean DURAND','1872','Valombre',?,?)")->execute([$body, json_encode(['zones' => $zones])]);
// 📑 un acte sur deux images (pages 4 puis 5) : la 2ᵉ ligne est sur l'autre image
$m->execute([4, 'Acte, première image', 'r1.png', 'r1.png', 'image', '1874', '', '', '']);
$m->execute([5, 'Acte, deuxième image', 'r2.png', 'r2.png', 'image', '1874', '', '', '']);
$pdo->prepare("INSERT INTO act_transcriptions(media_id,kind,title,date_text,place,body,data_json) VALUES(4,'mariage','Mariage MAZAUD','1874','Valombre',?,?)")->execute(["Mariage de Paul MAZAUD\n— page 2 —\navec Rose LACOMBE", json_encode(['pages' => [4, 5], 'zones' => [['id' => 'e', 'x' => 60, 'y' => 100, 'w' => 380, 'h' => 30, 's' => 0, 'e' => 22, 'p' => 4], ['id' => 'f', 'x' => 60, 'y' => 200, 'w' => 400, 'h' => 30, 's' => 34, 'e' => 51, 'p' => 5]]])]);
echo json_encode(['ok' => 1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.liseuse && window.LCNDA_EXT?.onglets?.documents && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
        const api = (a, q = {}) => p.evaluate(([x, y]) => window.LCNDA_APP.api(x, y), [a, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result || r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const st = () => p.evaluate(() => { const L = document.querySelector('.lis'); return L ? {page: Number(L.dataset.page), pgs: [...L.querySelectorAll('[data-lis-pg]')].map(x => Number(x.dataset.lisN)), ol: L.querySelectorAll('.lis-ol').length,
            side: !L.querySelector('[data-lis-side]').hidden, drawer: !L.querySelector('[data-lis-drawer]').hidden} : null; });
        let rid = 0;
        const openRec = async () => {
            await p.evaluate(id => { localStorage.setItem('genealogie-menu-documents', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('genealogie-documents-tab', JSON.stringify({mode: 'recueils', wsRec: String(id), cur: 0})); location.hash = '#documents'; }, rid);
            await p.waitForSelector('#workspace [data-ong-recbar] [data-ong-recread]', {timeout: 20000});
        };

        await t('côté serveur : les zones de l’image (seulement celles posées sur cette page) viennent avec le document', async () => {
            const r = await post('recueil_from_documents', {recueil_id: 0, title: 'Registre de Valombre', reference: '3 E 45', media_ids: [1, 2, 3]});
            assert.ok(!r.error, r.error); rid = r.id;
            const d = (await api('onglets', {op: 'document', id: 1})).document;
            assert.equal(d.acts.length, 1); assert.equal(d.acts[0].zones, 4, 'le compte reste celui de l’acte');
            assert.deepEqual(d.acts[0].zl, [[60, 100, 380, 30, 0, 24], [60, 200, 400, 30, 25, 46], [60, 300, 420, 30, 47, 67]]);
        });
        await openRec();
        await t('« 📖 Liseuse » à côté de « ↗ Ouvrir le recueil » : plein écran, page 1 sur 3, ← → , bords, réglette, case du numéro, Début / Fin', async () => {
            const txt = await p.textContent('#workspace [data-ong-recbar]'); assert.match(txt, /📖 Liseuse[\s\S]*Ouvrir le recueil/);
            await p.click('#workspace [data-ong-recbar] [data-ong-recread]');
            await p.waitForSelector('.lis [data-lis-pg] img');
            assert.deepEqual((await st()).pgs, [1]);
            assert.equal(await p.evaluate(() => document.activeElement?.closest('.lis') != null), true, 'la liseuse prend le clavier');
            await p.keyboard.press('ArrowRight'); assert.equal((await st()).page, 2);
            await p.click('.lis-edge.is-next'); assert.equal((await st()).page, 3);
            assert.ok(await p.evaluate(() => document.querySelector('.lis-edge.is-next').disabled), 'pas de page après la dernière');
            await p.keyboard.press('Home'); assert.equal((await st()).page, 1);
            await p.evaluate(() => { const s = document.querySelector('[data-lis-slider]'); s.value = '3'; s.dispatchEvent(new Event('input', {bubbles: true})); }); assert.equal((await st()).page, 3);
            await p.fill('[data-lis-pgin]', '2'); await p.press('[data-lis-pgin]', 'Enter'); await p.evaluate(() => document.querySelector('[data-lis-pgin]').dispatchEvent(new Event('change', {bubbles: true})));
            assert.equal((await st()).page, 2);
            await p.evaluate(() => document.querySelector('.lis').focus());
            await p.keyboard.press('ArrowLeft'); assert.equal((await st()).page, 1);
        });
        await t('le zoom : ＋, molette, double-clic ; « 0 » remet la page entière', async () => {
            const k0 = await p.evaluate(() => window.LCNDA_EXT.liseuse.current().zoom);
            await p.click('.lis-bar [data-lis="zin"]'); assert.ok(await p.evaluate(() => window.LCNDA_EXT.liseuse.current().zoom) > k0);
            await p.keyboard.press('0'); assert.equal(await p.evaluate(() => window.LCNDA_EXT.liseuse.current().zoom), 1);
            const box = await p.$eval('[data-lis-stage]', el => { const r = el.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; });
            await p.mouse.move(box.x, box.y); await p.mouse.wheel(0, -300); await sleep(100);
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.liseuse.current().zoom) > 1, 'la molette zoome');
            await p.keyboard.press('0'); await p.mouse.dblclick(box.x, box.y);
            assert.ok(await p.evaluate(() => window.LCNDA_EXT.liseuse.current().zoom) > 2, 'double-clic : zoom'); await p.keyboard.press('0');
        });
        await t('📜 la transcription posée sur l’image, une ligne à la place de chaque zone, avec sa transparence ; masquée par T', async () => {
            await p.keyboard.press('t'); await p.waitForFunction(() => document.querySelectorAll('.lis .lis-ol').length === 3);
            const ol = await p.evaluate(() => { const o = document.querySelector('.lis .lis-ol'), pg = o.closest('.lis-pg').getBoundingClientRect(), r = o.getBoundingClientRect();
                return {text: o.textContent, top: (r.top - pg.top) / pg.height, left: (r.left - pg.left) / pg.width, op: getComputedStyle(o.parentNode).opacity, fs: parseFloat(o.style.fontSize)}; });
            assert.equal(ol.text, 'Naissance de Jean DURAND'); assert.ok(Math.abs(ol.top - 100 / 800) < .01 && Math.abs(ol.left - .1) < .01, JSON.stringify(ol)); assert.equal(ol.op, '0.85'); assert.ok(ol.fs > 4);
            assert.equal((await st()).side, false, 'avec des zones : rien à côté');
            if (SHOT) { await p.mouse.move(700, 310); await sleep(300); await p.screenshot({path: path.join(SHOT, 'liseuse-1440-clair.png')}); }
            await p.keyboard.press('ArrowRight'); await p.waitForFunction(() => !document.querySelector('.lis [data-lis-side]').hidden && /page deux/.test(document.querySelector('.lis [data-lis-side]').textContent));
            assert.equal((await st()).ol, 0, 'page 2 sans zones : le texte à côté');
            await p.keyboard.press('ArrowLeft'); await p.keyboard.press('t'); await p.waitForFunction(() => !document.querySelector('.lis .lis-ol'));
        });
        await t('⚙ Réglages : fond, opacités, négatif, police, à côté + 🖼 la ligne de l’image ; tout dans genealogie-liseuse', async () => {
            await p.keyboard.press('s'); await p.waitForSelector('.lis [data-lis-set]:not([hidden]) [data-lis-seg="bg"]');
            await p.click('.lis [data-lis-seg="bg"][data-v="paper"]'); assert.equal(await p.getAttribute('.lis', 'data-bg'), 'paper');
            await p.click('.lis [data-lis-pref="tr"]');
            await p.evaluate(() => { const r = document.querySelector('.lis [data-lis-pref="trOp"]'); r.value = '40'; r.dispatchEvent(new Event('input', {bubbles: true})); const i = document.querySelector('.lis [data-lis-pref="imgOp"]'); i.value = '60'; i.dispatchEvent(new Event('input', {bubbles: true})); });
            assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.lis .lis-ov')).opacity), '0.4');
            assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.lis .lis-pg img')).opacity), '0.6');
            await p.click('.lis [data-lis-pref="invert"]'); assert.match(await p.evaluate(() => getComputedStyle(document.querySelector('.lis .lis-pg img')).filter), /invert/);
            await p.click('.lis [data-lis-pref="invert"]');
            const fontOk = await p.evaluate(() => { const s = document.querySelector('.lis [data-lis-pref="font"]'); const o = [...s.options].find(x => x.value && x.value !== s.value); if (!o) return false; s.value = o.value; s.dispatchEvent(new Event('change', {bubbles: true})); return true; });
            assert.ok(fontOk, 'des polices à choisir');
            await p.click('.lis [data-lis-seg="trMode"][data-v="side"]'); await p.click('.lis [data-lis-pref="lineImg"]');
            await p.waitForFunction(() => document.querySelectorAll('.lis [data-lis-side] .lcr-crop.is-drawn').length === 3, null, {timeout: 10000});
            assert.equal(await p.evaluate(() => document.querySelectorAll('.lis .lis-ol').length), 0, 'à côté : rien sur l’image');
            const pr = await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-liseuse')));
            assert.deepEqual([pr.bg, pr.tr, pr.trOp, pr.imgOp, pr.trMode, pr.lineImg, !!pr.font], ['paper', true, 40, 60, 'side', true, true]);
            assert.equal(await p.evaluate(() => Object.keys(localStorage).filter(k => /liseuse/.test(k)).join()), 'genealogie-liseuse', 'une seule clé');
            await p.keyboard.press('Escape'); assert.ok(await p.evaluate(() => document.querySelector('.lis [data-lis-set]').hidden), 'Échap ferme d’abord les réglages');
        });
        await t('deux pages côte à côte (D), « ⓘ Notes et infos » : titre, date, cote, notes, personnes ; « ? » les touches', async () => {
            await p.keyboard.press('d'); assert.deepEqual((await st()).pgs, [1, 2]);
            await p.keyboard.press('ArrowRight'); assert.deepEqual((await st()).pgs, [3]);
            await p.keyboard.press('d'); await p.keyboard.press('Home');
            await p.click('.lis-foot [data-lis="info"]'); await p.waitForFunction(() => /Pierre MAZAUD/.test(document.querySelector('.lis [data-lis-drawer]')?.textContent || ''));
            const info = await p.textContent('.lis [data-lis-drawer]');
            assert.match(info, /Registre, folio 1/); assert.match(info, /1872/); assert.match(info, /3 E 45/); assert.match(info, /Folio abîmé/); assert.match(info, /Camille VALOMBRE/);
            await p.keyboard.press('?'); assert.ok(await p.isVisible('.lis [data-lis-help]')); assert.match(await p.textContent('.lis [data-lis-help]'), /Échap/);
            await p.keyboard.press('Escape'); assert.ok(!(await p.isVisible('.lis [data-lis-help]')));
        });
        await t('thème sombre, puis 390 px : rien ne déborde, le texte à côté passe dessous', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); const l = JSON.parse(localStorage.getItem('genealogie-liseuse')); l.bg = 'dark'; localStorage.setItem('genealogie-liseuse', JSON.stringify(l)); window.LCNDA_EXT.liseuse.current().go(1); window.LCNDA_EXT.liseuse.current().go(0); });
            assert.equal((await st()).drawer, true, 'les infos restent ouvertes'); await p.mouse.move(700, 300); await sleep(400);
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'liseuse-1440-sombre.png')});
            await p.click('.lis-foot [data-lis="info"]');
            if (await p.evaluate(() => !!document.fullscreenElement)) { // ⛶ : sortir du plein écran sans quitter la liseuse
                await p.click('.lis-bar [data-lis="fs"]'); await p.waitForFunction(() => !document.fullscreenElement); assert.ok(await p.$('.lis'), 'la liseuse reste ouverte'); }
            await p.setViewportSize({width: 390, height: 844}); await sleep(300);
            const o = await p.evaluate(() => { const L = document.querySelector('.lis'); const bad = [...L.querySelectorAll('.lis-bar *, .lis-foot *, .lis-side')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName);
                const s = L.querySelector('[data-lis-side]').getBoundingClientRect(), g = L.querySelector('[data-lis-stage]').getBoundingClientRect(); return {bad, below: s.top >= g.bottom - 1, sw: document.documentElement.scrollWidth}; });
            assert.deepEqual(o.bad, []); assert.ok(o.below, 'le texte sous l’image'); assert.ok(o.sw <= 390);
            await p.mouse.move(200, 300); await sleep(400); if (SHOT) await p.screenshot({path: path.join(SHOT, 'liseuse-390-sombre.png')});
            await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'portfolio'})); A.applyDesign(); });
        });
        await t('Échap sort ; rouverte, la liseuse reprend à la page retenue', async () => {
            await p.evaluate(() => window.LCNDA_EXT.liseuse.current().go(2)); await p.evaluate(() => document.querySelector('.lis').focus());
            await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.lis'));
            assert.equal(await p.evaluate(() => document.documentElement.classList.contains('lis-open')), false);
            await p.click('#workspace [data-ong-recbar] [data-ong-recread]'); await p.waitForSelector('.lis [data-lis-pg]');
            assert.equal((await st()).page, 3); await p.evaluate(() => window.LCNDA_EXT.liseuse.current().close());
            await p.waitForFunction(() => !document.fullscreenElement && !document.querySelector('.lis'));
        });
        await t('🖼 « Voir la ligne de l’image » dans le bloc Transcription : éteinte au départ, puis le morceau d’image de chaque ligne ; à 390 px au-dessus de la ligne', async () => {
            // (Chromium sans écran garde parfois la fenêtre « plein écran » après exitFullscreen, alors que document.fullscreenElement
            //  est déjà vide : setViewportSize refuse ensuite. La fenêtre est remise à l’état normal, la page n’y est pour rien.)
            { const cdp = await p.context().newCDPSession(p); const {windowId} = await cdp.send('Browser.getWindowForTarget');
                const {bounds} = await cdp.send('Browser.getWindowBounds', {windowId}); if (bounds.windowState !== 'normal') await cdp.send('Browser.setWindowBounds', {windowId, bounds: {windowState: 'normal'}}); await cdp.detach(); }
            await p.evaluate(() => { const l = JSON.parse(localStorage.getItem('genealogie-liseuse')); l.lineImg = false; localStorage.setItem('genealogie-liseuse', JSON.stringify(l)); location.hash = '#documents/1'; });
            await p.waitForSelector('#workspace [data-ong-act] [data-ong-lineimg]', {timeout: 15000});
            assert.equal(await p.getAttribute('#workspace [data-ong-lineimg]', 'aria-pressed'), 'false');
            assert.equal(await p.$('#workspace [data-ong-act] .lcr-crop'), null, 'de base, rien ne change');
            await p.click('#workspace [data-ong-lineimg]'); await p.$eval('#workspace [data-ong-act]', el => el.scrollIntoView()); // dessinés quand ils deviennent visibles
            await p.waitForFunction(() => document.querySelectorAll('#workspace [data-ong-act] .lcr-crop.is-drawn').length === 3, null, {timeout: 10000});
            const lay = await p.evaluate(() => { const ln = document.querySelector('#workspace [data-ong-act] .lcr-ln.has-z'), a = ln.querySelector('.lcr-tx').getBoundingClientRect(), b = ln.querySelector('.lcr-crop').getBoundingClientRect(); return {right: b.left >= a.right - 1, n: document.querySelectorAll('#workspace [data-ong-act] .tx-ln').length}; });
            assert.ok(lay.right, 'à côté, dans l’espace blanc'); assert.equal(lay.n, 3);
            assert.equal(JSON.parse(await p.evaluate(() => localStorage.getItem('genealogie-liseuse'))).lineImg, true, 'retenu');
            if (SHOT) await p.screenshot({path: path.join(SHOT, 'transcription-lignes-1440.png')});
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'dark'})); A.applyDesign(); }); await sleep(300);
            const m = await p.evaluate(() => { const ln = document.querySelector('#workspace [data-ong-act] .lcr-ln.has-z'), a = ln.querySelector('.lcr-tx').getBoundingClientRect(), b = ln.querySelector('.lcr-crop').getBoundingClientRect(), s = ln.closest('section').getBoundingClientRect(); return {above: b.bottom <= a.top + 1, inside: b.right <= s.right + 1}; });
            assert.ok(m.above && m.inside, JSON.stringify(m));
            await p.$eval('#workspace [data-ong-act]', el => el.scrollIntoView()); if (SHOT) await p.screenshot({path: path.join(SHOT, 'transcription-lignes-390-sombre.png')});
            await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({...A.readDesignSettings(), preset: 'portfolio'})); A.applyDesign(); });
            await p.click('#workspace [data-ong-lineimg]'); await p.waitForFunction(() => !document.querySelector('#workspace [data-ong-act] .lcr-crop'));
        });
        await t('📑 un acte sur deux images : la ligne écrite sur l’autre image montre son morceau, avec « Dans l’autre image (page 2) » ; 🔦 un mot souligné est encadré sur le morceau', async () => {
            const d = (await api('onglets', {op: 'document', id: 4})).document;
            assert.deepEqual(d.acts[0].zl, [[60, 100, 380, 30, 0, 22], [60, 200, 400, 30, 34, 51, 5]]);
            assert.equal(d.acts[0].zpages[5].n, 2); assert.equal(d.acts[0].zpages[5].filename, 'r2.png');
            await p.evaluate(() => { location.hash = '#documents/4'; });
            await p.waitForSelector('#workspace [data-ong-act] [data-ong-lineimg]', {timeout: 15000});
            if (await p.getAttribute('#workspace [data-ong-lineimg]', 'aria-pressed') !== 'true') await p.click('#workspace [data-ong-lineimg]');
            await p.$eval('#workspace [data-ong-act]', el => el.scrollIntoView());
            await p.waitForFunction(() => document.querySelectorAll('#workspace [data-ong-act] .lcr-crop.is-drawn').length === 2, null, {timeout: 10000});
            const o = await p.evaluate(() => { const ln = document.querySelector('#workspace [data-ong-act] .lcr-ln.is-other'); return ln ? {n: ln.dataset.n, src: ln.querySelector('[data-lcr-src]')?.dataset.lcrSrc, where: ln.querySelector('.lcr-where')?.textContent} : null; });
            assert.ok(o, 'une ligne venant de l’autre image'); assert.equal(o.n, '3'); assert.equal(o.src, 'media/r2.png'); assert.match(o.where, /autre image \(page 2\)/);
            // 🔦 un mot souligné dans le texte → son cadre sur le morceau d'image d'à côté (ici « Rose », sur l'autre image)
            await p.evaluate(() => { const tx = document.querySelector('#workspace [data-ong-act] .lcr-ln[data-n="3"] .lcr-tx'), n = tx.firstChild, i = n.textContent.indexOf('Rose'), r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + 4); getSelection().removeAllRanges(); getSelection().addRange(r); });
            await p.waitForFunction(() => document.querySelector('#workspace [data-ong-act] .lcr-ln[data-n="3"] .lcr-hl'), null, {timeout: 5000});
            const hl = await p.evaluate(() => { const h = document.querySelector('#workspace .lcr-hl'), c = h.parentElement.getBoundingClientRect(), b = h.getBoundingClientRect(); return {n: document.querySelectorAll('#workspace .lcr-hl').length, left: (b.left - c.left) / c.width, w: b.width / c.width}; });
            assert.equal(hl.n, 1, 'un seul cadre'); assert.ok(hl.left > .2 && hl.left < .45 && hl.w > .05 && hl.w < .5, 'au bon endroit de la ligne : ' + JSON.stringify(hl));
            await p.evaluate(() => getSelection().removeAllRanges()); await p.waitForFunction(() => !document.querySelector('.lcr-hl'));
            await p.click('#workspace [data-ong-lineimg]'); await p.waitForFunction(() => !document.querySelector('#workspace [data-ong-act] .lcr-crop'));
        });
        await t('mode consultation : on lit (liseuse ouverte, rien à modifier) ; la personne vivante n’est pas nommée dans les infos', async () => {
            fs.writeFileSync(path.join(tmp, 'consultation.json'), JSON.stringify({hash: 'x'}));
            try {
                await p.evaluate(id => { localStorage.setItem('genealogie-documents-tab', JSON.stringify({mode: 'recueils', wsRec: String(id), cur: 0})); location.hash = '#documents'; }, rid); await p.reload();
                await p.waitForFunction(() => document.body.classList.contains('is-kiosk'), null, {timeout: 20000});
                await p.waitForSelector('#workspace [data-ong-recbar] [data-ong-recread]', {timeout: 20000});
                assert.equal(await p.$('#workspace [data-ong-recfill]'), null);
                await p.click('#workspace [data-ong-recbar] [data-ong-recread]'); await p.waitForSelector('.lis [data-lis-pg]');
                await p.keyboard.press('Home'); await p.click('.lis-foot [data-lis="info"]');
                await p.waitForFunction(() => /Pierre MAZAUD/.test(document.querySelector('.lis [data-lis-drawer]')?.textContent || ''));
                assert.doesNotMatch(await p.textContent('.lis [data-lis-drawer]'), /VALOMBRE/);
                assert.equal(await p.$$eval('.lis input:not([type="range"]):not([type="number"]):not([type="checkbox"]):not([type="color"]), .lis textarea', x => x.length), 0);
                await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.lis'));
            } finally { fs.rmSync(path.join(tmp, 'consultation.json'), {force: true}); }
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} essai(s) en échec` : 'La Liseuse et la ligne de l’image marchent.');
    process.exit(fails ? 1 : 0);
})();
