#!/usr/bin/env node
/* ＋ Ajouter un onglet → partie 1 : 📚 Recueils, 🏘️ Fiche d'un village, 📑 Dépouillements, 🗓 Mon agenda, 📜 Calendrier de la famille.
 * Cinq vrais onglets du haut, cachés au départ, qui montrent le MÊME écran que Listes (pas un lien, pas une copie) :
 * décochés au départ, la recherche les trouve, cocher ajoute l'onglet, l'écran a les mêmes classes que dans Listes, l'adresse reste
 * sur l'onglet (#recueils/12, ← du navigateur), Listes → Recueils marche encore après, ↶ Annuler, 390 px sans débordement, aucune erreur.
 *   node tests/test-onglets-recueils-village.js */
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
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 5).join('\n  ')); } };
const MODS = [['recueils', 'recueils'], ['villages', 'villages'], ['depouillements', 'depouillements'], ['mon_agenda', 'agenda'], ['calendrier', 'calendrier']];

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-onglets-recueils-'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jean','MAZAUD','male','deceased')");
$p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO places(name,county,country) VALUES('Valombre','Corrèze','France')");
$t = (int) $pdo->query("SELECT id FROM event_types WHERE scope='person' ORDER BY id LIMIT 1")->fetchColumn();
if (!$t) { $pdo->exec("INSERT INTO event_types(scope,slug,label) VALUES('person','birth','Naissance')"); $t = (int) $pdo->lastInsertId(); }
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,place_id) VALUES('person',1,$t,'1850',(SELECT id FROM places WHERE name='Valombre'))");
echo 'ok';`], {cwd: root, encoding: 'utf8', env});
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
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon|tile|openstreetmap|404/i.test(m.text())) errs.push(m.text()); });
        await page.goto(base + '#dashboard', {waitUntil: 'load'});
        await page.waitForFunction(() => window.LCNDA_EXT?.tabsPlus && window.LCNDA_EXT?.listeOnglets && window.LCNDA_EXT?.lists?.recueils && window.LCNDA_APP?.orderedMenuKeys && document.querySelector('.main-nav > .nav-add-tab'), null, {timeout: 30000});
        // un recueil de démonstration (par l'API de l'app)
        const rid = await page.evaluate(async () => { const A = window.LCNDA_APP; const res = await A.api('save_recueil', {}, {method: 'POST', body: {title: 'Registre LACOMBE 1820', icon: '📚', reference: 'DURAND 4', id: 0}}); return Number(res.result?.id || res.id); });
        assert.ok(rid > 0, 'recueil créé');
        const dlg = page.locator('dialog[open]:has([data-tp-cat])');
        const navShown = () => page.$$eval('.main-nav > .nav-item', bs => bs.filter(b => b.style.display !== 'none' && !b.hidden && b.offsetParent !== null).map(b => b.dataset.board || b.dataset.module));
        const closeAll = async () => { for (let i = 0; i < 4 && await page.$('dialog[open]'); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
        const openPlus = async () => { await closeAll(); await page.click('.main-nav > .nav-add-tab'); await page.waitForSelector('dialog[open] [data-tp-cat]'); };
        const undo = async re => { await page.locator('.toast', {hasText: re}).locator('button', {hasText: 'Annuler'}).first().click(); await page.waitForTimeout(400); };

        await t('les cinq cartes existent, dans « cachées au départ », décochées, sans « conseillé pour toi », avec « nouveau »', async () => {
            await openPlus();
            for (const [k, mod] of MODS) {
                const card = dlg.locator(`[data-tp-card="${k}"]`);
                assert.equal(await card.count(), 1, `carte ${k}`);
                assert.equal(await card.locator('input').isChecked(), false, `${k} décochée`);
                assert.equal(await card.locator('.tp-tag.is-rec').count(), 0, `${k} pas conseillée`);
                assert.equal(await card.locator('.tp-tag.is-new').count(), 1, `${k} nouveau`);
                assert.match(await card.textContent(), /pas une copie/);
                assert.ok(!(await navShown()).includes(mod), `${mod} pas dans le menu au départ`);
            }
        });

        await t('la recherche les trouve (recueil, village, commune, dépouillement, calendrier)', async () => {
            const found = async q => { await dlg.locator('[data-tp-q]').fill(q); await page.waitForTimeout(150); return dlg.locator('[data-tp-card]').evaluateAll(els => els.map(e => e.dataset.tpCard)); };
            assert.ok((await found('recueil')).includes('recueils'));
            assert.ok((await found('village')).includes('villages'));
            assert.ok((await found('commune')).includes('villages'));
            assert.ok((await found('dépouillement')).includes('depouillements'));
            assert.ok((await found('calendrier famille')).includes('calendrier'));
            assert.ok((await found('agenda')).includes('mon_agenda'));
            assert.deepStrictEqual((await found('relance')).sort(), ['courriers', 'mon_agenda'], 'plus de doublon : l’ancien raccourci 🗓 Agenda de la partie 2 est retiré, l’onglet Mon agenda le remplace');
            await dlg.locator('[data-tp-q]').fill('');
        });

        await t('cocher 📚 Recueils ajoute l’onglet ; il montre le même écran que Listes, l’adresse reste #recueils', async () => {
            await dlg.locator('[data-tp-card="recueils"] input').check();
            await page.waitForTimeout(400);
            assert.ok((await navShown()).includes('recueils'), 'dans le menu');
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-menu-recueils')), '1', 'le repère est posé');
            await closeAll();
            await page.click('.main-nav > .nav-item[data-module="recueils"]');
            await page.waitForSelector('#workspace section.page.collection-page.h-rc [data-open-recueil]', {timeout: 20000});
            const tab = await page.evaluate(() => ({mod: window.LCNDA_APP.state.module, hash: location.hash, links: document.querySelectorAll('#workspace a[href*="#listes"]').length, cls: document.querySelector('#workspace section.page').className, title: document.querySelector('#workspace h2').textContent}));
            assert.equal(tab.mod, 'recueils'); assert.equal(tab.hash, '#recueils'); assert.equal(tab.links, 0, 'pas un lien vers Listes');
            assert.match(tab.title, /Recueils/);
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'recueils'; A.setModule('listes'); });
            await page.waitForSelector('#workspace section.page.collection-page.h-rc', {timeout: 20000});
            assert.equal(await page.$eval('#workspace section.page', s => s.className), tab.cls, 'les mêmes classes dans Listes');
            await page.click('.main-nav > .nav-item[data-module="recueils"]');
            await page.waitForSelector('#workspace .h-rc [data-open-recueil]', {timeout: 20000});
        });

        await t('ouvrir un recueil dans l’onglet : on y reste (#recueils/N), ← revient à la liste ; Listes garde le sien', async () => {
            await page.locator('#workspace [data-open-recueil]').first().click();
            await page.waitForFunction(id => location.hash === '#recueils/' + id, rid, {timeout: 20000});
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'recueils');
            await page.waitForFunction(() => /LACOMBE/.test(document.querySelector('#workspace').textContent), null, {timeout: 20000});
            await page.goBack(); await page.waitForFunction(() => location.hash === '#recueils', null, {timeout: 10000});
            await page.waitForSelector('#workspace .h-rc [data-open-recueil]', {timeout: 20000});
            await page.goForward(); await page.waitForFunction(id => location.hash === '#recueils/' + id, rid, {timeout: 10000});
            await page.waitForFunction(() => window.LCNDA_APP.state.module === 'recueils' && /LACOMBE/.test(document.querySelector('#workspace').textContent), null, {timeout: 20000});
            // Listes → Recueils : toujours la liste (l'onglet n'y a rien changé), et ça marche
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'recueils'; A.setModule('listes'); });
            await page.waitForSelector('#workspace .h-rc [data-open-recueil]', {timeout: 20000});
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'listes');
            await page.locator('#workspace [data-open-recueil]').first().click();
            await page.waitForFunction(() => window.LCNDA_APP.state.module === 'listes' && /LACOMBE/.test(document.querySelector('#workspace').textContent) && !document.querySelector('#workspace [data-open-recueil]'), null, {timeout: 20000});
            assert.ok(/^#listes/.test(await page.evaluate(() => location.hash)), 'Listes garde son adresse');
            // de retour dans l'onglet : le recueil ouvert là-bas est toujours là
            await page.click('.main-nav > .nav-item[data-module="recueils"]');
            await page.waitForFunction(id => location.hash === '#recueils/' + id, rid, {timeout: 20000});
        });

        await t('lien direct #recueils/N (rechargement)', async () => {
            await page.goto(base + '#recueils/' + rid, {waitUntil: 'load'});
            await page.waitForFunction(() => window.LCNDA_APP?.state?.module === 'recueils' && /LACOMBE/.test(document.querySelector('#workspace')?.textContent || ''), null, {timeout: 30000});
            assert.equal(await page.evaluate(() => location.hash), '#recueils/' + rid);
        });

        await t('🏘️ Fiche d’un village : le choix de la commune, puis sa fiche, dans l’onglet (#villages/…)', async () => {
            await page.waitForFunction(() => window.LCNDA_EXT?.tabsPlus && document.querySelector('.main-nav > .nav-add-tab'), null, {timeout: 30000});
            await openPlus(); await dlg.locator('[data-tp-card="villages"] input').check(); await page.waitForTimeout(400); await closeAll();
            await page.click('.main-nav > .nav-item[data-module="villages"]');
            await page.waitForSelector('#workspace [data-h-village]', {timeout: 20000});
            assert.equal(await page.evaluate(() => location.hash), '#villages');
            await page.locator('#workspace [data-h-village]').first().click();
            await page.waitForSelector('#workspace .h-village', {timeout: 30000});
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'villages');
            assert.match(await page.evaluate(() => location.hash), /^#villages\/.+/);
            assert.match(await page.$eval('#workspace', w => w.textContent), /Valombre/);
            // Listes → Fiche d'un village : la liste des communes (l'onglet garde sa commune à lui)
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'villages'; A.setModule('listes'); });
            await page.waitForSelector('#workspace [data-h-village]', {timeout: 20000});
            assert.equal(await page.$('#workspace .h-village'), null);
        });

        await t('📑 Dépouillements, 🗓 Mon agenda, 📜 Calendrier de la famille : le même écran que Listes', async () => {
            for (const [k, mod, list] of [['depouillements', 'depouillements', 'depouillements'], ['mon_agenda', 'agenda', 'my_calendar'], ['calendrier', 'calendrier', 'genea_calendar']]) {
                await openPlus(); await dlg.locator(`[data-tp-card="${k}"] input`).check(); await page.waitForTimeout(400); await closeAll();
                await page.click(`.main-nav > .nav-item[data-module="${mod}"]`);
                await page.waitForFunction(m => window.LCNDA_APP.state.module === m && document.querySelector('#workspace .page-header, #workspace section.page') && !document.querySelector('#workspace .loading-screen'), mod, {timeout: 20000});
                await page.waitForTimeout(500);
                const inTab = await page.evaluate(() => ({hash: location.hash, cls: [...document.querySelectorAll('#workspace section.page, #workspace .page')].map(s => s.className).slice(0, 2).join('|'), h: document.querySelector('#workspace h2, #workspace h1')?.textContent || ''}));
                assert.equal(inTab.hash, '#' + mod);
                await page.evaluate(l => { const A = window.LCNDA_APP; A.state.listType = l; A.setModule('listes'); }, list);
                await page.waitForFunction(() => window.LCNDA_APP.state.module === 'listes' && document.querySelector('#workspace .page-header, #workspace section.page') && !document.querySelector('#workspace .loading-screen'), null, {timeout: 20000});
                await page.waitForTimeout(500);
                const inListes = await page.evaluate(() => ({cls: [...document.querySelectorAll('#workspace section.page, #workspace .page')].map(s => s.className).slice(0, 2).join('|'), h: document.querySelector('#workspace h2, #workspace h1')?.textContent || ''}));
                assert.equal(inTab.cls, inListes.cls, `${mod} : mêmes classes`); assert.equal(inTab.h, inListes.h, `${mod} : même titre`);
            }
        });

        await t('décocher cache l’onglet ; ↶ Annuler le remet', async () => {
            await openPlus();
            await dlg.locator('[data-tp-card="recueils"] input').uncheck();
            await page.waitForTimeout(400);
            assert.ok(!(await navShown()).includes('recueils'), 'caché');
            await undo('Recueils');
            assert.ok((await navShown()).includes('recueils'), 'revenu');
            await closeAll();
        });

        await t('« ⠿ Ordre du menu » les liste', async () => {
            await openPlus(); await dlg.locator('[data-tp-filter="order"]').click(); await dlg.locator('[data-tp-order]').waitFor();
            for (const mod of ['recueils', 'villages', 'depouillements', 'agenda', 'calendrier']) assert.equal(await dlg.locator(`[data-tp-order] .order-row[data-order-key="${mod}"]`).count(), 1, mod);
            await closeAll();
        });

        await t('390 px : rien ne déborde (onglet Recueils, onglet village)', async () => {
            await page.setViewportSize({width: 390, height: 844});
            for (const mod of ['recueils', 'villages']) {
                await page.evaluate(m => window.LCNDA_APP.setModule(m), mod);
                await page.waitForFunction(m => window.LCNDA_APP.state.module === m && !document.querySelector('#workspace .loading-screen'), mod, {timeout: 20000});
                await page.waitForTimeout(800);
                const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
                assert.ok(over <= 1, `${mod} : ${over} px de trop`);
            }
            await page.setViewportSize({width: 1440, height: 900});
        });

        await t('mode consultation : l’onglet s’ouvre aussi (même écran que Listes en consultation)', async () => {
            await page.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_APP.setModule('recueils'); });
            await page.waitForSelector('#workspace .h-rc', {timeout: 20000});
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('aucune erreur dans la console', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
    }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
