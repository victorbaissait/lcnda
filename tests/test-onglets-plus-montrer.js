#!/usr/bin/env node
/* ＋ Ajouter un onglet → « ⠿ Ordre du menu » : afficher / masquer chaque onglet (case « Afficher dans le menu »),
 * le même réglage que Réglages → Menus (les deux restent d'accord), ↶ Annuler, au moins un onglet gardé, Réglages toujours là,
 * un onglet à soi caché sans être effacé, rien en mode consultation.
 *   node tests/test-onglets-plus-montrer.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
const {chromium} = require('playwright');
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n  ')); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-onglets-montrer-'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jean','MAZAUD','male','deceased')");
$p = null; require 'lib/bootstrap.php'; db(); echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const page = await (await browser.newContext({viewport: {width: 1440, height: 900}})).newPage();
        page.on('pageerror', e => errs.push(e.message));
        await page.goto(base + '#dashboard', {waitUntil: 'load'});
        await page.waitForFunction(() => window.LCNDA_EXT?.tabsPlus && window.LCNDA_EXT?.shortcuts?.chooseTargets && window.LCNDA_APP?.orderedMenuKeys && document.querySelector('.main-nav > .nav-add-tab'), null, {timeout: 30000});
        const dlg = page.locator('dialog[open]:has([data-tp-cat])');
        const navKeys = () => page.$$eval('.main-nav > .nav-item', bs => bs.filter(b => b.style.display !== 'none').map(b => b.dataset.board || b.dataset.module));
        const stored = () => page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-menu-order') || '[]'));
        const openPlus = async () => { await page.click('.main-nav > .nav-add-tab'); await page.waitForSelector('dialog[open] [data-tp-cat]'); };
        const closeAll = async () => { for (let i = 0; i < 4 && await page.$('dialog[open]'); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };

        const order = async () => { await closeAll(); await page.evaluate(() => window.LCNDA_EXT.tabsPlus.open()); await page.waitForSelector('dialog[open] [data-tp-cat]'); await dlg.locator('[data-tp-filter="order"]').click(); await dlg.locator('[data-tp-order]').waitFor(); };
        const vis = k => dlg.locator(`[data-tp-order] .order-row[data-order-key="${k}"] [data-tp-vis]`);
        const hiddenLs = () => page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-menu-hidden') || 'null'));
        const reglages = async () => { await closeAll(); await page.evaluate(() => { window.LCNDA_APP.state.maintenanceTab = 'nav_menus'; window.LCNDA_APP.setModule('maintenance'); }); await page.waitForSelector('#menu-order .order-row', {timeout: 20000}); };
        const reglagesShown = k => page.$eval(`#menu-order .order-row[data-order-key="${k}"] .order-visible input`, i => i.checked);
        const undo = async re => { await page.locator('.toast', {hasText: re}).locator('button', {hasText: 'Annuler'}).first().click(); await page.waitForTimeout(400); };

        await t('les onglets cachés sont dans la liste, grisés et décochés ; Réglages ne se cache pas', async () => {
            await order();
            assert.equal(await dlg.locator('[data-tp-order] .order-row[data-order-key="animaux"]').getAttribute('class').then(c => /is-hidden/.test(c)), true, 'Animaux caché au départ, mais dans la liste');
            assert.equal(await vis('animaux').isChecked(), false);
            assert.equal(await vis('dashboard').isChecked(), true);
            assert.equal(await vis('maintenance').isDisabled(), true, 'Réglages : toujours visible');
            const shownRows = await dlg.locator('[data-tp-order] .order-row:not(.is-hidden)').evaluateAll(rs => rs.map(r => r.dataset.orderKey));
            assert.deepStrictEqual(shownRows, await navKeys(), 'les lignes montrées = le menu');
            assert.ok(await dlg.locator('[data-tp-order] .order-row').count() > shownRows.length, 'plus de lignes que d’onglets montrés');
        });

        await t('cocher montre l’onglet (même réglage que Réglages → Menus) ; ↶ Annuler le recache', async () => {
            await vis('animaux').check();
            await page.waitForTimeout(400);
            assert.ok((await navKeys()).includes('animaux'), 'dans le menu');
            assert.ok(!(await hiddenLs()).includes('animaux'), 'sorti de genealogie-menu-hidden');
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-menu-animaux')), '1', 'le repère est posé');
            assert.equal(await vis('animaux').isChecked(), true);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tabsPlus.inMenu(window.LCNDA_EXT.tabsPlus.catalog().find(x => x.k === 'animaux'))), true, 'la carte du catalogue suit');
            await undo('remis dans le menu');
            assert.ok(!(await navKeys()).includes('animaux'), 'recaché');
            assert.equal(await vis('animaux').isChecked(), false, 'la case suit');
        });

        await t('🎲 Jeux : dans la liste (caché au départ), dans le catalogue ; coché, l’onglet ouvre les jeux ; ↶ Annuler le recache', async () => {
            await order();
            assert.ok(!(await navKeys()).includes('jeu'), 'pas dans le menu au départ');
            assert.equal(await vis('jeu').isChecked(), false);
            assert.ok(await page.evaluate(() => !!window.LCNDA_EXT.tabsPlus.catalog().find(x => x.k === 'jeu' && x.module === 'jeu')), 'dans « ＋ Ajouter un onglet »');
            await vis('jeu').check(); await page.waitForTimeout(400);
            const keys = await navKeys();
            assert.ok(keys.includes('jeu'), 'dans le menu'); assert.ok(keys.indexOf('jeu') < keys.indexOf('maintenance'), 'avant Réglages');
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-menu-jeu')), '1');
            await undo('remis dans le menu');
            assert.ok(!(await navKeys()).includes('jeu'), 'recaché');
            await vis('jeu').check(); await page.waitForTimeout(400); await closeAll();
            await page.click('.main-nav > .nav-item[data-module="jeu"]');
            await page.waitForFunction(() => window.LCNDA_APP.state.module === 'jeu' && document.querySelector('.main-nav > .nav-item[data-module="jeu"]').classList.contains('is-active'), null, {timeout: 20000});
            await page.evaluate(() => window.LCNDA_APP.setModule('dashboard')); await order(); await vis('jeu').uncheck(); await page.waitForTimeout(400);
            assert.ok(!(await navKeys()).includes('jeu'), 'décoché : plus dans le menu');
        });

        await t('décocher cache l’onglet ; Réglages → Menus le montre décoché, et l’inverse', async () => {
            await vis('graphiques').uncheck();
            await page.waitForTimeout(400);
            assert.ok(!(await navKeys()).includes('graphiques'), 'caché');
            assert.ok((await hiddenLs()).includes('graphiques'));
            await reglages();
            assert.equal(await reglagesShown('graphiques'), false, 'Réglages → Menus : décoché aussi');
            assert.equal(await reglagesShown('dashboard'), true);
            // dans Réglages : recocher et enregistrer → la fenêtre le voit coché
            await page.check('#menu-order .order-row[data-order-key="graphiques"] .order-visible input');
            await page.$eval('[data-order-save="menu-order"]', b => b.click());
            await page.waitForTimeout(600);
            assert.ok((await navKeys()).includes('graphiques'), 'remontré par Réglages');
            await order();
            assert.equal(await vis('graphiques').isChecked(), true, 'la fenêtre suit Réglages');
            // et décocher ici pendant que Réglages est ouvert derrière : Réglages redessiné à la fermeture
            await vis('graphiques').uncheck();
            await page.waitForTimeout(300);
            await closeAll();
            await page.waitForSelector('#menu-order .order-row', {timeout: 20000});
            assert.equal(await reglagesShown('graphiques'), false, 'Réglages redessiné');
            await page.evaluate(() => window.LCNDA_APP.setModule('dashboard'));
            await order();
            await vis('graphiques').check();
            await page.waitForTimeout(300);
            assert.ok((await navKeys()).includes('graphiques'));
        });

        await t('un onglet à soi : caché (pas effacé) puis remis', async () => {
            await closeAll();
            await page.evaluate(() => { const l = window.LCNDA_APP.customTabs(); l.push({id: 'ct_essaimontre', name: 'Carnet', icon: '📓', kind: 'screen', target: 'list:reminders', hidden: false}); window.LCNDA_APP.saveCustomTabs(l); });
            await order();
            await vis('ct_essaimontre').uncheck();
            await page.waitForTimeout(300);
            assert.ok(!(await navKeys()).includes('ct_essaimontre'));
            assert.ok((await page.evaluate(() => window.LCNDA_APP.customTabs())).some(x => x.id === 'ct_essaimontre' && x.hidden), 'gardé, caché');
            assert.ok(await dlg.locator('[data-tp-order] .order-row.is-hidden[data-order-key="ct_essaimontre"]').count(), 'grisé dans la liste');
            await vis('ct_essaimontre').check();
            await page.waitForTimeout(300);
            assert.ok((await navKeys()).includes('ct_essaimontre'));
            assert.ok(!(await hiddenLs()).includes('ct_essaimontre'));
        });

        await t('au moins un onglet reste dans le menu', async () => {
            await closeAll();
            await page.evaluate(() => { const keep = 'dashboard'; const all = window.LCNDA_APP.orderedMenuKeys().filter(k => k !== keep && k !== 'maintenance'); localStorage.setItem('genealogie-menu-hidden', JSON.stringify(all)); const l = window.LCNDA_APP.customTabs().map(t => ({...t, hidden: true})); window.LCNDA_APP.saveCustomTabs(l); window.LCNDA_APP.applyMenuOrder(); });
            assert.deepStrictEqual(await navKeys(), ['dashboard', 'maintenance']);
            await order();
            await vis('dashboard').click();
            await page.waitForTimeout(400);
            assert.equal(await vis('dashboard').isChecked(), true, 'la case reste cochée');
            assert.deepStrictEqual(await navKeys(), ['dashboard', 'maintenance'], 'le dernier onglet reste');
            assert.ok(await page.locator('.toast', {hasText: 'au moins un onglet'}).count(), 'un message le dit');
            await vis('personnes').check().catch(() => {});
            await closeAll();
        });

        await t('mode consultation : pas de fenêtre, rien ne change', async () => {
            await closeAll();
            const before = await page.evaluate(() => localStorage.getItem('genealogie-menu-hidden'));
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await page.evaluate(() => window.LCNDA_EXT.tabsPlus.open());
            await page.waitForTimeout(300);
            assert.equal(await page.$('dialog[open] [data-tp-cat]'), null, 'pas de fenêtre');
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-menu-hidden')), before);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('téléphone : la liste tient dans la largeur, sans défilement de côté', async () => {
            await page.setViewportSize({width: 390, height: 800});
            await order();
            const over = await dlg.locator('[data-tp-order]').evaluate(l => l.scrollWidth - l.clientWidth);
            assert.ok(over <= 1, 'déborde de ' + over + ' px');
            const box = await vis('dashboard').boundingBox();
            assert.ok(box && box.x + box.width <= 390, 'la case se voit');
            await closeAll();
            await page.setViewportSize({width: 1440, height: 900});
        });

        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} essai(s) en échec` : '⠿ Ordre du menu : afficher / masquer marche, d’accord avec Réglages → Menus.');
    process.exit(fails ? 1 : 0);
})();
