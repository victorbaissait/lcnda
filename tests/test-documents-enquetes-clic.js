'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 📄 Documents, colonne de gauche « 🔎 Enquêtes photo » : ouvrir une enquête (sa carte, son nom, sa vignette, son menu ⋯, une image
 * de la liste de gauche) ne doit montrer AUCUN faux message « Ce document n'a pas pu être relu » (la page des enquêtes n'est pas la
 * page d'un document : le clic n'a aucun document à relire). Une vraie panne reste dite : la page d'un document dont la relecture
 * échoue (serveur en erreur) montre toujours le message.
 *   node tests/test-documents-enquetes-clic.js
 * Noms inventés (MAZAUD, LACOMBE).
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
const RELU = /n.a pas pu être relu/;

(async () => {
    if (!chromium) { console.log('SKIP : Playwright absent'); return; }
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-docep-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','MAZAUD','male','deceased',1),(2,'Rose','LACOMBE','female','deceased',0)");
$pic = function (string $f, array $rgb) { $im = imagecreatetruecolor(400, 260); imagefill($im, 0, 0, imagecolorallocate($im, ...$rgb)); imagepng($im, MEDIA_DIR . '/' . $f); };
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES(?, 'image', ?, ?)");
$m = []; foreach (['a.png' => ['Mariage MAZAUD', [220, 200, 170]], 'b.png' => ['Ferme LACOMBE', [180, 200, 220]], 'c.png' => ['Sans enquête', [200, 200, 200]]] as $f => [$t, $c]) { $pic($f, $c); $ins->execute([$t, $f, $f]); $m[$f] = (int) $pdo->lastInsertId(); }
echo json_encode(['m' => $m]);`));
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const out = {};
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        const p = await ctx.newPage(); const errs = [];
        p.on('pageerror', e => errs.push(e.message));
        await p.addInitScript(() => { window.LCNDA_SHEET_LAZY_OFF = true; });
        await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.onglets?.documents, null, { timeout: 30000 });
        const post = (op, b = {}) => p.evaluate(([o, x]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: o, ...x } }), [op, b]);
        const q1 = await post('create', { media_ids: [seed.m['a.png']], title: 'Le mariage MAZAUD' });
        const q2 = await post('create', { media_ids: [seed.m['b.png']], title: 'La ferme LACOMBE' });
        // les toasts « pas pu être relu », comptés à mesure (ils disparaissent seuls)
        await p.evaluate(() => { window.__relu = []; new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { const t = n.textContent || ''; if (/n.a pas pu être relu/.test(t)) window.__relu.push(t); }))).observe(document.body, { childList: true, subtree: true }); });
        const relu = () => p.evaluate(() => window.__relu.length);
        const closeEp = async () => { await p.evaluate(() => document.querySelector('dialog.ep-dlg')?.close()); await sleep(400); };
        await p.evaluate(() => { localStorage.setItem('genealogie-menu-documents', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); location.hash = '#documents'; });
        await p.waitForSelector('#sidebar-content [data-ong-side="documents"]', { timeout: 20000 });
        // la colonne de gauche en mode « 🔎 Enquêtes photo » (le choix retenu, comme après un clic sur « 🔎 Enquêtes photo »)
        await p.evaluate(() => { localStorage.setItem('genealogie-documents-tab', JSON.stringify({ mode: 'inquiries', lastSet: 'inquiries', cur: 0 })); window.LCNDA_APP.renderSidebar(); window.LCNDA_EXT.onglets.documents.render(); });
        await p.waitForSelector('#workspace [data-ong-epopen]', { timeout: 15000 });
        out.cards = await p.evaluate(() => document.querySelectorAll('#workspace [data-ong-ep]').length);
        // 1. le bouton « Ouvrir l'enquête » de la carte
        await p.click(`#workspace [data-ong-ep="${q1.id}"] .ui-card-open`);
        await p.waitForSelector('dialog.ep-dlg', { timeout: 10000 }); await sleep(600);
        out.opened1 = await p.evaluate(() => window.LCNDA_EXT.enquetePhoto.current?.inq?.title);
        await closeEp();
        // 2. tout autre clic sur la carte (nom, vignette, menu ⋯), un par un
        for (const sel of ['.ui-card-name', '.ui-card-thumb', 'summary, .ui-card-more > button, [data-ui-more]']) {
            const el = await p.$(`#workspace [data-ong-ep="${q2.id}"] :is(${sel})`); if (!el) continue;
            await el.click().catch(() => {}); await sleep(500); await closeEp();
            await p.keyboard.press('Escape'); await sleep(200);
        }
        // 3. une image de la liste de gauche (une image qui a une enquête)
        const row = await p.$(`#sidebar-content [data-ong-doc="${seed.m['a.png']}"]`);
        out.leftRow = !!row;
        if (row) { await row.click(); await p.waitForSelector(`#workspace [data-ong-page="document"][data-ong-id="${seed.m['a.png']}"]`, { timeout: 10000 }); await sleep(500); }
        out.reluFalse = await relu();
        // 4. une vraie panne reste dite : la page d'un document, le cache vidé, la relecture en erreur
        await p.route(/api\.php\?action=onglets.*op=document/, r => r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"panne"}' }));
        await p.evaluate(() => window.LCNDA_EXT.onglets.documents.reload());
        const act = await p.$('#workspace [data-ong-page="document"] [data-ong-cite], #workspace [data-ong-page="document"] [data-ong-print], #workspace [data-ong-page="document"] [data-ong-dl]');
        out.realBtn = !!act;
        if (act) { await act.evaluate(b => b.click()); await sleep(800); }
        out.reluReal = await relu();
        await p.unroute(/api\.php\?action=onglets.*op=document/);
        out.errs = errs;
    } finally { await browser.close(); proc.kill(); }
    console.log(JSON.stringify(out));
    assert.equal(out.cards, 2, 'les deux enquêtes en cartes');
    assert.equal(out.opened1, 'Le mariage MAZAUD', 'la carte ouvre son enquête');
    assert.equal(out.reluFalse, 0, 'aucun faux « pas pu être relu » en ouvrant les enquêtes');
    assert.ok(out.realBtn && out.reluReal >= 1, 'une vraie panne de relecture reste signalée');
    assert.deepEqual(out.errs, [], 'aucune erreur JS');
    console.log('OK test-documents-enquetes-clic');
})().catch(e => { console.error(e); process.exit(1); });
