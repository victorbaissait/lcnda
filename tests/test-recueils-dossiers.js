#!/usr/bin/env node
/* 📁 Ranger les recueils (Documents › Recueils ; heritage-recueil-dossiers.js, lib/recueil_dossiers.php) :
 *  - serveur : dossiers et sous-dossiers (créer, renommer, déplacer, jamais dans lui-même), ranger des recueils, supprimer → « Sans dossier »,
 *    chaque fois de quoi « ↶ Annuler » ; la liste porte folder_id, archive_service_id, series, folders, services ;
 *  - « 🏛 Par service et série » : par service (sinon le lieu de conservation), puis la série (écrite, sinon lue au début de la cote : C, 3 E…), les nombres ;
 *  - « 📁 Mes dossiers » : choisir un dossier filtre la liste (avec ses sous-dossiers) ; « Sans dossier » ;
 *  - glisser un recueil sur un dossier, un dossier dans un autre ; glisser sur une série (classement) ; « Déplacer vers… » au clavier ; « ↶ Annuler » ;
 *  - un dossier supprimé depuis son ⋯ revient avec « ↶ Annuler » ; « ＋ Nouveau dossier » ;
 *  - la fenêtre « Modifier » : la série se remplit d'après la cote ; le dossier se choisit ;
 *  - mode consultation : l'arbre se voit, rien ne se change ; 390 px sombre : un tiroir en haut, rien ne dépasse.
 *  - Documents → « 📚 Recueils » : le même arbre à gauche des vignettes (service et série | mes dossiers, choisir filtre les vignettes,
 *    glisser pour ranger + « ↶ Annuler », « Déplacer vers… » au clavier), le même « 📚 Recueils | 🏛 Par fonds » (le même choix retenu
 *    que Listes), mode consultation sans rangement, pas de ⋯ en trop (au plus un par vignette), 390 px sombre sans débordement.
 *   node tests/test-recueils-dossiers.js   (captures : SHOTS=/chemin node tests/test-recueils-dossiers.js) */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = '1';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const SHOTS = process.env.SHOTS || '';

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rc-dossiers-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1)");
$s1 = save_archive_service($pdo, ['name' => 'Archives départementales de Valombre', 'short_name' => 'AD Valombre', 'kind' => 'departmental', 'series_text' => "3 E — Notaires\nC — Administrations provinciales"])['id'];
$mk = fn(array $r) => save_recueil($pdo, $r)['id'];
$a = $mk(['title' => 'Minutes MAZAUD 1820', 'reference' => '3 E 45', 'archive_service_id' => $s1]);
$b = $mk(['title' => 'Intendance LACOMBE', 'reference' => 'C 1234', 'archive_service_id' => $s1]);
$c = $mk(['title' => 'Registre DURAND', 'reference' => '4 E 12', 'archive_service_id' => $s1, 'series' => '4 E']);
$d = $mk(['title' => 'Cahier VALOMBRE', 'place_text' => 'Mairie de Valombre']);
$e = $mk(['title' => 'Carnet LACOMBE']);
$pdo->exec("INSERT INTO media(id,title,filename,thumbnail,media_type) VALUES(1,'Acte MAZAUD','','','document')"); // Documents n'est pas vide
echo json_encode(['ok' => 1, 'a' => $a, 'b' => $b, 'c' => $c, 'd' => $d, 'e' => $e, 's1' => $s1]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const {a, b, c, d, e, s1} = JSON.parse(seed.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const shot = async (pg, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await pg.screenshot({path: path.join(SHOTS, name + '.png')}); } };
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', x => errs.push(x.message));
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_EXT?.recueilDossiers && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(er => ({error: er.message})), [x, q]);
        const post = (x, body) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, {}, {method: 'POST', body: z}).then(r => r.result || r).catch(er => ({error: er.message})), [x, body]);
        const list = async () => (await api('recueils')).recueils;
        const folderOf = async id => (await list()).find(r => r.id === id).folder_id;
        const open = async () => { await p.evaluate(() => { const A = window.LCNDA_APP; A.state.hRecueil = {id: 0}; A.state.listType = 'recueils'; A.setModule('listes'); }); await p.waitForSelector('.rcd-tree', {timeout: 20000}); await sleep(150); };
        const tree = () => p.evaluate(() => [...document.querySelectorAll('.rcd-node')].map(n => '  '.repeat(n.closest('li').parentElement.closest('li[role=treeitem]') ? 1 : 0) + n.querySelector('.rcd-lab').textContent + ' ' + n.querySelector('.rcd-n').textContent));
        const shown = () => p.evaluate(() => [...document.querySelectorAll('.rcd-main [data-rcd-id]')].map(x => x.querySelector('.ui-card-name, .ui-row-name')?.textContent.replace(/^\S+\s/, '').trim()).sort());
        const pick = async label => { await p.evaluate(l => [...document.querySelectorAll('.rcd-node')].find(n => n.querySelector('.rcd-lab').textContent === l).querySelector('[data-rcd-pick]').click(), label); await p.waitForFunction(l => document.querySelector('.rcd-node.is-active .rcd-lab')?.textContent === l, label, {timeout: 10000}); await sleep(100); };
        const node = label => p.locator('.rcd-node', {has: p.locator('.rcd-lab', {hasText: new RegExp('^' + label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '$')})}).first();
        const undo = async () => { await p.locator('.toast button', {hasText: '↶ Annuler'}).last().click(); await sleep(500); };
        let F1, F2, F3;

        await t('serveur : dossiers, sous-dossiers, ranger, supprimer, chaque fois de quoi « ↶ Annuler »', async () => {
            const l0 = await api('recueils');
            assert.ok(Array.isArray(l0.folders) && l0.services.some(s => s.id === s1 && s.series.some(x => x.code === 'C')));
            assert.deepEqual(l0.recueils.find(r => r.id === c), {...l0.recueils.find(r => r.id === c), folder_id: 0, archive_service_id: s1, series: '4 E'});
            F1 = (await post('save_recueil_folder', {name: 'Archives de Valombre'})).id;
            F2 = (await post('save_recueil_folder', {name: 'Notaires', parent_id: F1})).id;
            F3 = (await post('save_recueil_folder', {name: 'Famille MAZAUD'})).id;
            assert.ok(F1 && F2 && F3);
            assert.match((await post('save_recueil_folder', {id: F1, parent_id: F2})).error || '', /lui-même/);
            assert.match((await post('save_recueil_folder', {name: '  '})).error || '', /nom/);
            const r1 = await post('save_recueil_folder', {id: F3, name: 'Famille LACOMBE'});
            assert.equal(r1.before.name, 'Famille MAZAUD');
            await post('save_recueil_folder', {id: F3, name: r1.before.name});
            const m = await post('move_recueils', {ids: [a, c], folder_id: F2});
            assert.equal(await folderOf(a), F2);
            await post('move_recueils', {moves: m.moves}); assert.equal(await folderOf(a), 0);
            await post('move_recueils', {ids: [a], folder_id: F2});
            const del = await post('delete_recueil_folder', {id: F1});
            assert.equal(del.deleted, 2); assert.equal(await folderOf(a), 0);
            assert.equal((await list()).length, 5);
            await post('restore_recueil_folder', {restore: del.restore});
            assert.equal(await folderOf(a), F2);
            assert.deepEqual((await api('recueils')).folders.map(f => [f.name, f.parent_id]).sort(), [['Archives de Valombre', null], ['Famille MAZAUD', null], ['Notaires', F1]]);
            const cl = await post('classify_recueils', {ids: [e], service_id: s1, series: 'C'});
            assert.deepEqual((await list()).find(r => r.id === e).series, 'C');
            await post('classify_recueils', {classes: cl.classes});
            assert.deepEqual([(await list()).find(r => r.id === e).archive_service_id, (await list()).find(r => r.id === e).series], [0, '']);
        });

        await p.evaluate(() => { try { localStorage.removeItem('genealogie-recueils-dossiers'); } catch (_) {} });
        await open();
        await t('« 🏛 Par service et série » : le service, puis la série (lue dans la cote : C, 3 E), le lieu, « Sans service »', async () => {
            assert.deepEqual(await tree(), ['Tous les recueils 5', 'AD Valombre 3', '  3 E 1', '  4 E 1', '  C 1', 'Mairie de Valombre 1', '  Sans série 1', 'Sans service d’archives 1', '  Sans série 1']);
            await pick('C'); assert.deepEqual(await shown(), ['Intendance LACOMBE']);
            await pick('AD Valombre'); assert.deepEqual(await shown(), ['Intendance LACOMBE', 'Minutes MAZAUD 1820', 'Registre DURAND']);
            await shot(p, 'recueils-dossiers-1440-auto');
        });
        await t('glisser un recueil sur une série : il y est rangé (service + série) ; « ↶ Annuler »', async () => {
            await pick('Tous les recueils');
            await p.locator(`[data-rcd-id="${e}"]`).dragTo(node('C'));
            await p.waitForFunction(() => [...document.querySelectorAll('.rcd-node')].some(n => n.querySelector('.rcd-lab').textContent === 'C' && n.querySelector('.rcd-n').textContent === '2'), null, {timeout: 10000});
            assert.deepEqual([(await list()).find(r => r.id === e).archive_service_id, (await list()).find(r => r.id === e).series], [s1, 'C']);
            await undo();
            assert.equal((await list()).find(r => r.id === e).archive_service_id, 0);
        });

        await t('« 📁 Mes dossiers » : l’arbre, les nombres (sous-dossiers compris), « Sans dossier » ; choisir filtre la liste', async () => {
            await p.click('[data-rcd-view="free"]'); await p.waitForSelector('[data-rcd-key="none"]');
            assert.deepEqual(await tree(), ['Tous les recueils 5', 'Archives de Valombre 1', '  Notaires 1', 'Famille MAZAUD 0', 'Sans dossier 4']);
            await pick('Archives de Valombre'); assert.deepEqual(await shown(), ['Minutes MAZAUD 1820']);
            await pick('Sans dossier'); assert.equal((await shown()).length, 4);
        });
        await t('glisser un recueil sur un dossier, puis « ↶ Annuler » (sans question)', async () => {
            await pick('Tous les recueils');
            await p.locator(`[data-rcd-id="${b}"]`).dragTo(node('Famille MAZAUD'));
            await p.waitForFunction(() => document.querySelector('[data-rcd-key="none"] .rcd-n')?.textContent === '3', null, {timeout: 10000});
            assert.equal(await folderOf(b), F3);
            assert.ok(await p.evaluate(re => [...document.querySelectorAll('.toast')].some(x => new RegExp(re).test(x.textContent)), 'Intendance LACOMBE.*Famille MAZAUD'), 'le message ↶ Annuler');
            await undo(); assert.equal(await folderOf(b), 0);
            await p.waitForFunction(() => document.querySelector('[data-rcd-key="none"] .rcd-n')?.textContent === '4', null, {timeout: 10000});
        });
        await t('glisser un dossier dans un autre (pas dans lui-même) ; « ↶ Annuler »', async () => {
            await node('Famille MAZAUD').dragTo(node('Notaires'));
            await p.waitForFunction(() => [...document.querySelectorAll('.rcd-node')].length === 5 && document.querySelector('[data-rcd-key="f:' + 0 + '"]') === null, null, {timeout: 3000}).catch(() => {});
            await sleep(400);
            assert.deepEqual((await api('recueils')).folders.find(f => f.id === F3).parent_id, F2);
            assert.deepEqual(await tree(), ['Tous les recueils 5', 'Archives de Valombre 1', '  Notaires 1', '  Famille MAZAUD 0', 'Sans dossier 4']);
            await undo();
            assert.equal((await api('recueils')).folders.find(f => f.id === F3).parent_id, null);
        });
        await t('au clavier : « 📁 Déplacer vers… » dans le ⋯ d’un recueil', async () => {
            await open();
            const card = p.locator(`[data-rcd-id="${d}"]`);
            await card.locator('summary').focus(); await p.keyboard.press('Enter');
            await p.locator('.ui-actmenu .ui-actmenu-i', {hasText: 'Déplacer vers…'}).focus(); await p.keyboard.press('Enter');
            await p.waitForSelector('[data-rcd-to]');
            await p.selectOption('[data-rcd-to]', String(F3));
            await p.locator('dialog[open] button[type=submit]').click();
            await p.waitForFunction(() => document.querySelector('[data-rcd-key="none"] .rcd-n')?.textContent === '3', null, {timeout: 10000});
            assert.equal(await folderOf(d), F3);
        });
        await t('supprimer un dossier (⋯) : ses recueils vont « Sans dossier » ; « ↶ Annuler » le remet', async () => {
            const n = node('Famille MAZAUD'); await n.locator('summary').click(); await p.locator('.ui-actmenu .ui-actmenu-i', {hasText: 'Supprimer le dossier'}).click();
            await p.waitForFunction(() => ![...document.querySelectorAll('.rcd-lab')].some(x => x.textContent === 'Famille MAZAUD'), null, {timeout: 10000});
            assert.equal(await folderOf(d), 0);
            assert.ok(!(await tree()).some(x => /Famille MAZAUD/.test(x)));
            await undo(); assert.equal(await folderOf(d), F3);
            await p.waitForFunction(() => [...document.querySelectorAll('.rcd-lab')].some(x => x.textContent === 'Famille MAZAUD'), null, {timeout: 10000});
        });
        await t('« ＋ Nouveau dossier »', async () => {
            await p.click('.rcd-add'); await p.fill('.ask-text-dialog input', 'Série C'); await p.click('.ask-text-dialog [data-ask-ok]');
            await p.waitForFunction(() => [...document.querySelectorAll('.rcd-lab')].some(x => x.textContent === 'Série C'), null, {timeout: 10000});
            await shot(p, 'recueils-dossiers-1440-mes-dossiers');
        });
        await t('« Modifier le recueil » : la série se remplit d’après la cote ; le dossier se choisit', async () => {
            await p.evaluate(id => window.LCNDA_EXT.openRecueil(id), e);
            await p.waitForSelector('[data-rc-edit], [data-rc-back]', {timeout: 15000});
            const edit = p.locator('[data-rc-edit]').first();
            if (await edit.count()) await edit.click(); else throw new Error('pas de bouton Modifier');
            await p.waitForSelector('dialog[open] [name=reference]');
            await p.fill('dialog[open] [name=reference]', '3 E 99');
            assert.equal(await p.inputValue('dialog[open] [name=series]'), '3 E');
            assert.match(await p.textContent('dialog[open] [data-rcd-serie]'), /3 E/);
            assert.ok(await p.evaluate(() => [...document.querySelectorAll('dialog[open] #rcd-series option')].some(o => o.value === 'C')));
            await p.selectOption('dialog[open] [name=rcd_folder]', String(F1));
            await p.locator('dialog[open] button[type=submit]').click(); await sleep(800);
            const r = (await list()).find(x => x.id === e);
            assert.deepEqual([r.reference, r.series, r.folder_id], ['3 E 99', '3 E', F1]);
        });
        await t('mode consultation : l’arbre se voit, rien ne se change (pas de ⋯, pas de glisser, pas de « Déplacer vers… »)', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await open();
            assert.ok(await p.locator('.rcd-tree').isVisible());
            assert.equal(await p.locator('.rcd-more, .rcd-add, [data-rcd-move], [draggable="true"]').count(), 0);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        /* ─── Documents → « 📚 Recueils » : le même arbre, le même « Par fonds » ─── */
        const openDocs = async () => {
            await p.evaluate(() => window.LCNDA_APP.setModule('documents'));
            await p.waitForSelector('#sidebar-footer [data-ong-allrec]', {timeout: 20000});
            await p.click('#sidebar-footer [data-ong-allrec]');
            await p.waitForSelector('#workspace [data-ong-reccard], #workspace .rf-host', {timeout: 20000}); await sleep(200);
        };
        const dshown = () => p.evaluate(() => [...document.querySelectorAll('#workspace [data-ong-reccard][data-rcd-id] .ui-card-name')].map(x => x.textContent.replace(/^\S+\s/, '').trim()).sort());
        const errToast = () => p.evaluate(() => [...document.querySelectorAll('.toast')].some(x => /pas pu être relu/.test(x.textContent)));
        await p.evaluate(() => { localStorage.removeItem('genealogie-recueils-dossiers'); localStorage.setItem('genealogie-recueils-vue', 'list'); });
        await openDocs();
        await t('Documents → Recueils : l’arbre « 🏛 Par service et série | 📁 Mes dossiers » à gauche des vignettes, « 📚 Recueils | 🏛 Par fonds » en haut', async () => {
            assert.ok(await p.locator('#workspace .ong-rcdsec .rcd-side .rcd-tree').isVisible());
            assert.equal(await p.locator('#workspace [data-rcd-view]').count(), 2);
            assert.equal(await p.locator('#workspace [data-ong-rfmode]').count(), 2);
            assert.ok(await p.locator('#workspace [data-ong-recnew]').isVisible());
            assert.match(await p.textContent('#workspace .rcd-tip'), /Glisse un recueil sur un service ou une série/);
            assert.equal((await dshown()).length, 5);
            assert.ok(await p.locator('#workspace [data-ong-reccard="none"]').count(), '« Dans aucun recueil » reste là quand tout est montré');
            const box = await p.evaluate(() => { const s = document.querySelector('#workspace .rcd-side').getBoundingClientRect(), c = document.querySelector('#workspace .rcd-main').getBoundingClientRect(); return {side: s.right <= c.left + 1, top: Math.abs(s.top - c.top) < 4}; });
            assert.deepEqual(box, {side: true, top: true}, 'l’arbre à gauche, les vignettes à droite');
            await shot(p, 'documents-recueils-1440-auto');
        });
        await t('Documents → Recueils : choisir un service, une série filtre les vignettes (« Dans aucun recueil » s’efface)', async () => {
            await pick('C'); assert.deepEqual(await dshown(), ['Intendance LACOMBE']);
            assert.equal(await p.locator('#workspace [data-ong-reccard="none"]').count(), 0);
            await pick('AD Valombre'); assert.deepEqual(await dshown(), ['Intendance LACOMBE', 'Minutes MAZAUD 1820', 'Registre DURAND']);
            await pick('Tous les recueils'); assert.equal((await dshown()).length, 5);
        });
        await t('Documents → Recueils : glisser un recueil sur un service le range là ; « ↶ Annuler »', async () => {
            const before = (await list()).find(r => r.id === d).archive_service_id;
            assert.equal(before, 0);
            await p.locator(`#workspace [data-rcd-id="${d}"]`).dragTo(node('AD Valombre'));
            await p.waitForFunction(() => [...document.querySelectorAll('#workspace .rcd-node')].some(n => n.querySelector('.rcd-lab').textContent === 'AD Valombre' && n.querySelector('.rcd-n').textContent === '4'), null, {timeout: 10000});
            assert.equal((await list()).find(r => r.id === d).archive_service_id, s1);
            assert.ok(await p.evaluate(re => [...document.querySelectorAll('.toast')].some(x => new RegExp(re).test(x.textContent)), 'Cahier VALOMBRE.*AD Valombre'), 'le message ↶ Annuler');
            await undo();
            assert.equal((await list()).find(r => r.id === d).archive_service_id, 0);
            await p.waitForFunction(() => [...document.querySelectorAll('#workspace .rcd-node')].some(n => n.querySelector('.rcd-lab').textContent === 'AD Valombre' && n.querySelector('.rcd-n').textContent === '3'), null, {timeout: 10000});
            assert.equal(await errToast(), false);
        });
        await t('Documents → Recueils : « 📁 Mes dossiers » (le même réglage que Listes) ; choisir un dossier filtre ; glisser + « ↶ Annuler »', async () => {
            await p.click('#workspace [data-rcd-view="free"]'); await p.waitForSelector('#workspace [data-rcd-key="none"]');
            assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-recueils-dossiers')).view), 'free');
            await pick('Famille MAZAUD'); assert.deepEqual(await dshown(), ['Cahier VALOMBRE']);
            await pick('Tous les recueils');
            await p.locator(`#workspace [data-rcd-id="${b}"]`).dragTo(node('Famille MAZAUD'));
            await p.waitForFunction(() => [...document.querySelectorAll('#workspace .rcd-node')].some(n => n.querySelector('.rcd-lab').textContent === 'Famille MAZAUD' && n.querySelector('.rcd-n').textContent === '2'), null, {timeout: 10000});
            assert.equal(await folderOf(b), F3);
            await undo(); assert.equal(await folderOf(b), 0);
            assert.equal(await errToast(), false);
            await shot(p, 'documents-recueils-1440-mes-dossiers');
        });
        await t('Documents → Recueils : au clavier, « 📁 Déplacer vers… » dans le ⋯ d’une vignette', async () => {
            const card = p.locator(`#workspace [data-rcd-id="${c}"]`);
            await card.locator('summary').focus(); await p.keyboard.press('Enter');
            await p.locator('.ui-actmenu .ui-actmenu-i', {hasText: 'Déplacer vers…'}).focus(); await p.keyboard.press('Enter');
            await p.waitForSelector('[data-rcd-to]');
            await p.selectOption('[data-rcd-to]', String(F3));
            await p.locator('dialog[open] button[type=submit]').click();
            await p.waitForFunction(() => [...document.querySelectorAll('#workspace .rcd-node')].some(n => n.querySelector('.rcd-lab').textContent === 'Famille MAZAUD' && n.querySelector('.rcd-n').textContent === '2'), null, {timeout: 10000});
            assert.equal(await folderOf(c), F3);
            await undo(); assert.equal(await folderOf(c), 0);
            assert.equal(await errToast(), false);
        });
        await t('Documents → Recueils : pas de ⋯ en trop (au plus un par vignette, aucun sur l’arbre)', async () => {
            await sleep(900); // ui-page-blocs regarde la page après 350 ms
            const n = await p.evaluate(() => [...document.querySelectorAll('#workspace [data-ong-reccard]')].map(c => [...c.querySelectorAll('button, summary')].filter(x => x.getClientRects().length && /^[⋯…]$/.test(x.textContent.trim())).length));
            assert.ok(n.length >= 5 && n.every(x => x <= 1), JSON.stringify(n));
            assert.equal(await p.locator('#workspace .ong-rcdsec .pb-more, #workspace .rcd-side .pb-more').count(), 0);
        });
        await t('Documents → Recueils : « 🏛 Par fonds » (le même choix que Listes, retenu) puis « 📚 Recueils »', async () => {
            await p.click('#workspace [data-ong-rfmode="fonds"]');
            await p.waitForSelector('#workspace .rf-fonds-view', {timeout: 15000});
            assert.equal(await p.locator('#workspace .rcd-tree').count(), 0);
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-recueils-vue')), 'fonds');
            assert.match(await p.textContent('#workspace .rf-fonds-view'), /Intendance LACOMBE/);
            assert.equal(await p.getAttribute('#workspace [data-ong-rfmode="fonds"]', 'aria-checked'), 'true');
            await shot(p, 'documents-recueils-1440-fonds');
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.hRecueil = {id: 0}; A.state.listType = 'recueils'; A.setModule('listes'); }); // Listes → Recueils : le même choix
            await p.waitForSelector('[data-rc-mode="fonds"]', {timeout: 20000});
            assert.equal(await p.getAttribute('[data-rc-mode="fonds"]', 'aria-checked'), 'true');
            await openDocs();
            await p.click('#workspace [data-ong-rfmode="list"]'); await p.waitForSelector('#workspace .rcd-tree');
            assert.equal(await p.evaluate(() => localStorage.getItem('genealogie-recueils-vue')), 'list');
            assert.equal(await errToast(), false);
        });
        await t('Documents → Recueils, mode consultation : l’arbre et « Par fonds » se voient, rien ne se range ni ne se crée', async () => {
            await p.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.onglets.documents.render(); });
            await p.waitForSelector('#workspace .rcd-tree', {timeout: 15000}); await sleep(200);
            assert.ok(await p.locator('#workspace [data-ong-rfmode]').first().isVisible());
            assert.equal(await p.locator('#workspace .rcd-more, #workspace .rcd-add, #workspace [data-rcd-move], #workspace [draggable="true"], #workspace [data-ong-recnew], #workspace .rcd-tip').count(), 0);
            await p.evaluate(() => { document.body.classList.remove('is-kiosk'); window.LCNDA_EXT.onglets.documents.render(); });
        });

        const ctx2 = await browser.newContext({viewport: {width: 390, height: 844}, deviceScaleFactor: 1});
        const q = await ctx2.newPage(); q.on('pageerror', x => errs.push(x.message));
        await q.goto(base); await q.waitForFunction(() => window.LCNDA_EXT?.recueilDossiers && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
        await q.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); localStorage.setItem('genealogie-recueils-dossiers', JSON.stringify({view: 'free'})); localStorage.setItem('genealogie-recueils-vue', 'list'); const A = window.LCNDA_APP; A.state.hRecueil = {id: 0}; A.state.listType = 'recueils'; A.setModule('listes'); });
        await q.waitForSelector('.rcd-tree', {state: 'attached', timeout: 20000}); await sleep(300);
        await t('390 px sombre : un tiroir en haut (fermé), il s’ouvre ; rien ne dépasse', async () => {
            assert.equal(await q.evaluate(() => document.querySelector('.rcd-drawer').open), false);
            assert.ok(await q.locator('.rcd-sum').isVisible());
            await shot(q, 'recueils-dossiers-390-sombre-ferme');
            await q.click('.rcd-sum'); await sleep(200);
            assert.ok(await q.locator('.rcd-tree').isVisible());
            assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'débordement horizontal');
            assert.deepEqual(await q.evaluate(() => [...document.querySelectorAll('.rcd-side *')].filter(x => x.getClientRects().length && x.getBoundingClientRect().right > window.innerWidth + 1).map(x => x.className || x.tagName)), []);
            await shot(q, 'recueils-dossiers-390-sombre');
        });
        await t('Documents → Recueils, 390 px sombre : le tiroir, « Par fonds », les vignettes ; rien ne dépasse', async () => {
            await q.evaluate(() => window.LCNDA_APP.setModule('documents'));
            await q.waitForSelector('#sidebar-footer [data-ong-allrec]', {state: 'attached', timeout: 20000});
            await q.evaluate(() => document.querySelector('#sidebar-footer [data-ong-allrec]').click());
            await q.waitForSelector('#workspace .rcd-drawer', {state: 'attached', timeout: 20000}); await sleep(300);
            await q.evaluate(() => document.querySelector('#workspace .rcd-drawer').scrollIntoView());
            assert.equal(await q.evaluate(() => document.querySelector('#workspace .rcd-drawer').open), false);
            await q.click('#workspace .rcd-sum'); await sleep(200);
            assert.ok(await q.locator('#workspace .rcd-tree').isVisible());
            const over = () => q.evaluate(() => [document.documentElement.scrollWidth <= window.innerWidth + 1, [...document.querySelectorAll('#workspace .ong-recnewbar *, #workspace .ong-rcdsec *')].filter(x => x.getClientRects().length && x.checkVisibility() && x.getBoundingClientRect().right > window.innerWidth + 1).map(x => x.className || x.tagName)]); // (checkVisibility : pas le menu d'un ⋯ fermé)
            assert.deepEqual(await over(), [true, []]);
            await shot(q, 'documents-recueils-390-sombre');
            await q.click('#workspace [data-ong-rfmode="fonds"]'); await q.waitForSelector('#workspace .rf-fonds-view', {timeout: 15000});
            assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'débordement horizontal (fonds)');
            await q.click('#workspace [data-ong-rfmode="list"]'); await q.waitForSelector('#workspace .rcd-tree', {state: 'attached'});
        });
        await t('aucune erreur dans la page', async () => assert.deepEqual(errs, []));
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
