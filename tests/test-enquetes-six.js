#!/usr/bin/env node
/* 🕵️ Enquêtes en grille 3 × 2 : 🔍 Enquêtes · 📷 Enquête photo · 🔦 Battue / 📚 Atelier · 🧩 Tableaux · 📌 Pistes
 *  (assets/js/app-enquetes.js ENQ_PARTS, assets/js/app-enquetes-six.js, assets/css/enquetes-six.css, lib/enquetes_plus.php op=pistes).
 *  - la grille : six tuiles égales sur deux rangées, à 1440 px et à 390 px ;
 *  - 📷 la liste des enquêtes photo (barre commune, fiches), un clic ouvre l'enquête ; « #enquetes/photo » ;
 *  - 📌 les pistes de deux enquêtes en une liste, les non faites d'abord (puis les plus récentes), « 6 pistes · 4 non faites »,
 *    « ✓ Marquer fait » (+ ↶ Annuler), « ↗ Aller à l'enquête », « #enquetes/pistes » au rechargement ;
 *  - consultation : lecture seule, l'enquête d'une personne vivante n'y est pas ; aucune erreur JS.
 *   node tests/test-enquetes-six.js */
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
const t = async (name, fn) => { if (process.env.ENQ_ONLY && !new RegExp(process.env.ENQ_ONLY).test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOTS = process.env.ENQ_SHOTS || ''; // un dossier : des captures pour regarder (facultatif)

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-enq6-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    fs.writeFileSync(path.join(tmp, 'media', 'photo1.png'), png); fs.writeFileSync(path.join(tmp, 'media', 'photo2.png'), png);
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $liv = 'deceased') use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute([$f, $l, $g, $liv]); return (int) $pdo->lastInsertId(); };
$ids = ['pierre' => $per('Pierre', 'MAZAUD', 'male'), 'marie' => $per('Marie', 'LACOMBE', 'female'), 'jean' => $per('Jean', 'DURAND', 'male', 'living')];
$inv = function ($pid, $title) use ($pdo) { $pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(?,?,'open')")->execute([$pid, $title]); return (int) $pdo->lastInsertId(); };
$i1 = $inv($ids['pierre'], 'Le mariage de Pierre MAZAUD'); $i2 = $inv($ids['marie'], 'La naissance de Marie LACOMBE'); $i3 = $inv($ids['jean'], 'Le service de Jean DURAND');
$it = function ($i, $title, $status, $date, $kind = 'lead') use ($pdo) { $pdo->prepare("INSERT INTO investigation_items(investigation_id,kind,title,status,created_at,notes) VALUES(?,?,?,?,?,?)")->execute([$i, $kind, $title, $status, $date, 'Note de ' . $title]); return (int) $pdo->lastInsertId(); };
$a = $it($i1, 'Registre de Tulle 1850', 'to_explore', '2026-01-01 10:00:00', 'source');
$b = $it($i1, 'Tables décennales de Naves', 'explored', '2026-02-01 10:00:00');
$c = $it($i1, 'Contrat de mariage chez le notaire', 'promising', '2026-03-01 10:00:00');
$d = $it($i2, 'Baptême à Laguenne', 'to_explore_priority', '2026-01-15 10:00:00');
$e = $it($i2, 'Recensement de 1856', 'closed', '2026-04-01 10:00:00');
$f = $it($i3, 'Fiche matricule de Jean DURAND', 'to_explore', '2026-05-01 10:00:00');
$pdo->exec('CREATE TABLE IF NOT EXISTS investigation_item_persons (id INTEGER PRIMARY KEY AUTOINCREMENT, investigation_item_id INTEGER NOT NULL, person_id INTEGER NOT NULL, position INTEGER NOT NULL DEFAULT 0, UNIQUE(investigation_item_id, person_id))');
$pdo->prepare('INSERT INTO investigation_item_persons(investigation_item_id,person_id,position) VALUES(?,?,0)')->execute([$c, $ids['marie']]);
$pdo->prepare('INSERT INTO investigation_item_persons(investigation_item_id,person_id,position) VALUES(?,?,1)')->execute([$c, $ids['jean']]);
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Photo de noce','photo1.png','image')")->execute(); $m1 = (int) $pdo->lastInsertId();
$pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES('Groupe devant l’église','photo2.png','image')")->execute(); $m2 = (int) $pdo->lastInsertId();
echo json_encode($ids + compact('i1', 'i2', 'i3', 'a', 'b', 'c', 'd', 'e', 'f', 'm1', 'm2'));`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/pierre/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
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
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations && window.LCNDA_EXT?.enqSix && window.LCNDA_EXT?.enquetePhoto, null, {timeout: 30000});
        await p.goto(base); await ready();
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        const q1 = await post('ep_write', {op: 'create', media_ids: [ID.m1], title: 'La noce de Pierre MAZAUD'});
        const q2 = await post('ep_write', {op: 'create', media_ids: [ID.m2], title: 'Le groupe devant l’église'});
        assert.ok(q1.id && q2.id, JSON.stringify([q1, q2]));
        const go = async tab => { await p.evaluate(k => { const A = window.LCNDA_APP; Object.assign(A.state, {enquetesTab: k, currentInvestigationId: 0, currentBattueId: 0}); A.setModule('enquetes'); }, tab); await p.waitForSelector('#sidebar-content .enquetes-tab-toggle.enq-six', {timeout: 20000}); };
        const tiles = () => p.$$eval('#sidebar-content .enquetes-tab-toggle.enq-six > button', bs => bs.map(b => { const r = b.getBoundingClientRect(); return {k: b.dataset.enquetesTab, t: b.textContent.replace(/\s+/g, ' ').trim(), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height)}; }));
        const grid = async label => {
            const L = await tiles();
            assert.deepStrictEqual(L.map(x => x.k), ['enquetes', 'photo', 'battue', 'atelier', 'tableaux', 'pistes'], label + ' : l’ordre');
            assert.ok(/Enquête photo/.test(L[1].t) && /Pistes/.test(L[5].t), label + ' : ' + L.map(x => x.t).join(' | '));
            assert.ok(L.slice(0, 3).every(x => Math.abs(x.y - L[0].y) <= 1) && L.slice(3).every(x => Math.abs(x.y - L[3].y) <= 1) && L[3].y > L[0].y, label + ' : deux rangées de trois ' + JSON.stringify(L));
            assert.ok(L.every(x => x.w > 20 && Math.abs(x.w - L[0].w) <= 2 && Math.abs(x.h - L[0].h) <= 2), label + ' : tuiles égales ' + JSON.stringify(L));
            assert.ok(Math.abs(L[0].x - L[3].x) <= 1 && Math.abs(L[2].x - L[5].x) <= 1, label + ' : colonnes alignées');
        };

        await t('la grille 3 × 2 à 1440 px : six tuiles égales, dans l’ordre', async () => { await go('enquetes'); await grid('1440'); });

        await t('📷 Enquête photo : la liste (barre commune, fiches), « ＋ Nouvelle enquête photo », un clic ouvre l’enquête, « #enquetes/photo »', async () => {
            await p.click('#sidebar-content [data-enquetes-tab="photo"]');
            await p.waitForSelector('.enq-photo-page [data-eps-open]', {timeout: 20000});
            assert.ok(await p.$('#sidebar-content .enq-bar .ui-listbar .ui-listbar-fbtn'), 'Filtrer ▾');
            assert.ok(await p.$('#sidebar-content .ui-viewtoggle'), 'Liste | Fiches');
            assert.ok(await p.$('#sidebar-footer #new-photo-inquiry, #new-photo-inquiry'), '＋ Nouvelle enquête photo dans la colonne');
            assert.ok(await p.$('.enq-photo-page [data-eps-new]'), '＋ dans l’en-tête');
            if (SHOTS) await p.screenshot({path: path.join(SHOTS, 'photo-1440.png')});
            const names = await p.$$eval('.enq-photo-page .ui-card-name, .enq-photo-page .ui-row-name', e => e.map(x => x.textContent.trim()));
            assert.ok(names.includes('La noce de Pierre MAZAUD') && names.includes('Le groupe devant l’église'), names.join(' | '));
            assert.match(await p.textContent('.enq-photo-page .inv-countbar'), /2 enquêtes photo/);
            assert.strictEqual(await p.evaluate(() => location.hash), '#enquetes/photo');
            // chercher
            await p.fill('#sidebar-content .ui-listbar-q input', 'noce'); await sleep(900);
            await p.waitForFunction(() => document.querySelectorAll('.enq-photo-page [data-eps-row]').length === 1, null, {timeout: 10000});
            await p.fill('#sidebar-content .ui-listbar-q input', ''); await sleep(900);
            await p.waitForFunction(() => document.querySelectorAll('.enq-photo-page [data-eps-row]').length === 2, null, {timeout: 10000});
            await p.click(`.enq-photo-page .ui-card-open[data-eps-open="${q1.id}"], .enq-photo-page [data-eps-open="${q1.id}"]`);
            await p.waitForSelector('dialog.ep-dlg[open]', {timeout: 15000});
            await p.evaluate(() => document.querySelector('dialog.ep-dlg')?.close()); await sleep(600);
            assert.ok(await p.$('.enq-photo-page'), 'la liste reste là');
        });

        await t('📌 Pistes : deux enquêtes, une liste, les non faites d’abord puis les plus récentes ; personnes, enquête, état', async () => {
            await p.click('#sidebar-content [data-enquetes-tab="pistes"]');
            await p.waitForSelector('.enq-pistes-page [data-eps-piste]', {timeout: 20000});
            assert.strictEqual(await p.evaluate(() => location.hash), '#enquetes/pistes');
            const rows = await p.$$eval('.enq-pistes-page [data-eps-piste]', a => a.map(x => ({id: Number(x.dataset.epsPiste), done: x.classList.contains('is-done'), state: x.querySelector('.enq-six-state')?.textContent.trim(), inv: x.querySelector('.enq-six-inv b')?.textContent})));
            assert.deepStrictEqual(rows.map(r => r.id), [ID.f, ID.c, ID.d, ID.a, ID.e, ID.b], JSON.stringify(rows));
            assert.deepStrictEqual(rows.map(r => r.done), [false, false, false, false, true, true]);
            assert.deepStrictEqual(rows.map(r => r.state), ['Non fait', 'Non fait', 'Non fait', 'Non fait', 'Fait', 'Fait']);
            assert.ok(rows.some(r => r.inv === 'Le mariage de Pierre MAZAUD') && rows.some(r => r.inv === 'La naissance de Marie LACOMBE'));
            assert.match(await p.textContent('.enq-pistes-page [data-eps-count]'), /6 pistes · 4 non faites/);
            if (SHOTS) { await p.screenshot({path: path.join(SHOTS, 'pistes-1440.png')}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(300); await p.screenshot({path: path.join(SHOTS, 'pistes-1440-sombre.png')}); await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); }
            const c = `.enq-pistes-page [data-eps-piste="${ID.c}"]`;
            assert.match(await p.textContent(`${c} .investigation-item-status-badge`), /Prometteuse/);
            assert.deepStrictEqual(await p.$$eval(`${c} [data-eps-person]`, b => b.map(x => x.textContent.trim())), ['👤 Marie LACOMBE', '👤 Jean DURAND']);
            assert.match(await p.textContent(`${c} .investigation-item-notes`), /Note de Contrat/);
            assert.ok(await p.$(`${c} [data-eps-inv="${ID.i1}"]`) && await p.$(`${c} [data-eps-edit]`) && await p.$(`${c} [data-eps-menu]`));
            // filtres côté serveur
            assert.strictEqual((await api('enquetes_plus', {op: 'pistes', state: 'done'})).pistes.length, 2);
            assert.deepStrictEqual((await api('enquetes_plus', {op: 'pistes', investigation_id: ID.i2})).pistes.map(x => x.id), [ID.d, ID.e]);
            assert.deepStrictEqual((await api('enquetes_plus', {op: 'pistes', person_id: ID.marie})).pistes.map(x => x.id).sort((x, y) => x - y), [ID.c, ID.d, ID.e].sort((x, y) => x - y), 'la personne de l’enquête ou reliée à la piste');
            assert.deepStrictEqual((await api('enquetes_plus', {op: 'pistes', kind: 'source'})).pistes.map(x => x.id), [ID.a]);
            assert.deepStrictEqual((await api('enquetes_plus', {op: 'pistes', q: 'notaire'})).pistes.map(x => x.id), [ID.c]);
        });

        await t('📌 « ✓ Marquer fait » : la piste passe en bas, ↶ Annuler la remet ; « ↗ Aller à l’enquête »', async () => {
            await p.click(`.enq-pistes-page [data-eps-done="${ID.c}"]`);
            await p.waitForFunction(() => /3 non faites/.test(document.querySelector('[data-eps-count]')?.textContent || ''), null, {timeout: 10000});
            assert.strictEqual(php(`echo $pdo->query('SELECT status FROM investigation_items WHERE id=${ID.c}')->fetchColumn();`), 'explored');
            assert.ok(await p.$eval(`.enq-pistes-page [data-eps-piste="${ID.c}"]`, x => x.classList.contains('is-done')));
            await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast')].some(x => /faite/.test(x.textContent) && x.querySelector('button')), null, {timeout: 10000});
            await p.evaluate(() => [...document.querySelectorAll('.ui-toast')].reverse().find(x => /faite/.test(x.textContent) && x.querySelector('button')).querySelector('button').click());
            await p.waitForFunction(() => /4 non faites/.test(document.querySelector('[data-eps-count]')?.textContent || ''), null, {timeout: 10000});
            assert.strictEqual(php(`echo $pdo->query('SELECT status FROM investigation_items WHERE id=${ID.c}')->fetchColumn();`), 'promising', '↶ remet l’état d’avant');
            await p.click(`.enq-pistes-page [data-eps-inv="${ID.i2}"]`);
            await p.waitForSelector('.investigation-detail', {timeout: 20000});
            assert.match(await p.textContent('.investigation-detail'), /La naissance de Marie LACOMBE/);
        });

        await t('« #enquetes/pistes » au rechargement : la partie revient ; la dernière partie est gardée', async () => {
            await p.goto(base + '#enquetes/pistes'); await ready();
            await p.waitForSelector('.enq-pistes-page [data-eps-piste]', {timeout: 20000});
            assert.ok(await p.$('#sidebar-content [data-enquetes-tab="pistes"].is-active'));
            await p.click('#sidebar-content [data-enquetes-tab="photo"]'); await p.waitForSelector('.enq-photo-page', {timeout: 20000}); await sleep(400);
            await p.goto(base); await ready();
            await p.evaluate(() => window.LCNDA_APP.setModule('enquetes'));
            await p.waitForSelector('.enq-photo-page', {timeout: 20000});
        });

        await t('390 px : la grille 3 × 2 tient, rien ne déborde (pistes)', async () => {
            await p.setViewportSize({width: 390, height: 844}); await sleep(300);
            await go('pistes'); await p.waitForSelector('.enq-pistes-page [data-eps-piste]', {timeout: 20000});
            const visible = await p.$eval('#sidebar-content .enq-six', e => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== 'hidden');
            if (!visible) { await p.evaluate(() => document.getElementById('app')?.classList.remove('sidebar-collapsed')); await p.click('#sidebar-toggle, [data-sidebar-toggle], .mobile-menu-button').catch(() => {}); await sleep(400); }
            await grid('390');
            if (SHOTS) await p.screenshot({path: path.join(SHOTS, 'pistes-390.png'), fullPage: false});
            const tiles390 = await tiles(); assert.ok(tiles390.every(x => x.x >= -1 && x.x + x.w <= 391), 'dans l’écran ' + JSON.stringify(tiles390));
            const over = await p.evaluate(() => [...document.querySelectorAll('#workspace .enq-pistes-page *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 2 && !e.closest('svg'); }).map(e => e.className || e.tagName).slice(0, 5));
            assert.deepStrictEqual(over, []);
            await p.setViewportSize({width: 1440, height: 900});
        });

        await t('consultation : lecture seule, l’enquête d’une personne vivante n’y est pas', async () => {
            const kin = await post('kiosk_enter', {password: 'secret-1234'}); assert.ok(!kin.error, JSON.stringify(kin));
            await p.goto(base); await p.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.enqSix, null, {timeout: 30000});
            await go('pistes'); await p.waitForSelector('.enq-pistes-page [data-eps-piste]', {timeout: 20000});
            const ids = await p.$$eval('.enq-pistes-page [data-eps-piste]', a => a.map(x => Number(x.dataset.epsPiste)));
            assert.ok(!ids.includes(ID.f), 'Jean DURAND est vivant : son enquête est cachée');
            assert.strictEqual(ids.length, 5);
            assert.strictEqual(await p.$('.enq-pistes-page [data-eps-done]'), null, 'pas de « Marquer fait »');
            assert.strictEqual(await p.$('.enq-pistes-page [data-eps-edit]'), null, 'pas de ✎');
            assert.deepStrictEqual(await p.$$eval(`.enq-pistes-page [data-eps-piste="${ID.c}"] [data-eps-person]`, b => b.map(x => x.textContent.trim())), ['👤 Marie LACOMBE'], 'pas le nom d’un vivant');
            const w = await post('enquetes_plus', {op: 'item_status', item_id: ID.a, status: 'explored'}); assert.ok(w.error, 'le serveur refuse');
            await go('photo'); await p.waitForSelector('.enq-photo-page', {timeout: 20000});
            assert.strictEqual(await p.$('.enq-photo-page [data-eps-new]'), null); assert.strictEqual(await p.$('#new-photo-inquiry'), null);
            assert.strictEqual(await p.$('.enq-photo-page [data-eps-del]'), null);
            await post('kiosk_exit', {password: 'secret-1234'});
        });
        assert.deepStrictEqual(errs, [], 'erreurs JS : ' + errs.join(' | '));
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
