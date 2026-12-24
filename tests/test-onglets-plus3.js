#!/usr/bin/env node
/* ＋ Ajouter un onglet : les 24 propositions de plus (docs/design/onglets-proposer.html) et « Ranger la fenêtre ».
 *  1. sans navigateur : 71 entrées, identifiants uniques, chaque liste visée existe (app-listes.js), chaque thème est valide,
 *     le champ « rec » a 11 lettres Y/R/P/N, les préférences de rangement sont nettoyées ;
 *  2. le navigateur (Playwright) : sans clé et avec une base déjà utilisée → l'ancienne fenêtre et la question ; le choix est gardé ;
 *     un onglet masqué disparaît puis revient ; pendant une recherche tous les groupes s'ouvrent ; cocher 🗂 Sources l'ajoute au menu ;
 *     rien ne déborde à 390 px ; aucune erreur dans la console.
 *   node tests/test-onglets-plus3.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
const TP = require('../assets/js/app-onglets-plus.js');

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 4).join('\n  ')); } };

(async () => {
    const C = TP.CATALOG;
    await t('71 entrées, identifiants et clés uniques', () => {
        assert.equal(C.length, 71);
        assert.equal(new Set(C.map(c => c.k)).size, 71, 'clés uniques');
        assert.equal(new Set(C.map(TP.idOf)).size, 71, 'identifiants fixes uniques (deux clics ne font jamais deux onglets)');
        assert.equal(new Set(C.filter(c => c.target).map(c => c.target)).size, C.filter(c => c.target).length, 'une cible = une entrée');
    });
    await t('chaque liste visée existe (app-listes.js ; 🎧 Mes podcasts : app-podcasts.js ; 📒 Carnets de la vie : app-carnets-vie.js ; 📚 Ranger ce qu’on a trouvé : app-ranger-trouve.js)', () => {
        const listes = fs.readFileSync(path.join(root, 'assets/js/app-listes.js'), 'utf8'), pods = fs.readFileSync(path.join(root, 'assets/js/app-podcasts.js'), 'utf8'), carnets = fs.readFileSync(path.join(root, 'assets/js/app-carnets-vie.js'), 'utf8'), ranger = fs.readFileSync(path.join(root, 'assets/js/app-ranger-trouve.js'), 'utf8');
        C.filter(c => /^list:/.test(c.target || '')).forEach(c => {
            const k = c.target.slice(5);
            if (k === 'podcasts') assert.match(pods, /const LIST = \['podcasts'/); else if (k === 'carnets_vie') assert.match(carnets, /const LIST = 'carnets_vie'/); else if (k === 'ranger_trouve') assert.match(ranger, /const LIST = 'ranger_trouve'/); else assert.ok(listes.includes(`'${k}'`), `${c.k} → ${k} absent de app-listes.js`);
        });
        const outils = fs.readFileSync(path.join(root, 'assets/js/heritage-shortcuts.js'), 'utf8');
        C.filter(c => /^tool:/.test(c.target || '')).forEach(c => assert.ok(outils.includes(`['${c.target.slice(5)}', `), `${c.k} : outil ${c.target} inconnu`));
    });
    await t('thème, usage, mots : chaque entrée est complète', () => {
        const TH = ['famille', 'lieux', 'archives', 'recherche', 'histoire', 'creer', 'loisirs', 'animaux'];
        assert.deepEqual(TP.THEMES.map(x => x[0]), TH);
        C.forEach(c => {
            assert.ok(TH.includes(c.th), `${c.k} : thème ${c.th}`);
            assert.match(c.rec, /^[YRPN]{11}$/, `${c.k} : rec`);
            assert.equal(c.rec.length, TP.USAGE_ORDER.length);
            assert.ok(c.name && c.desc && c.icon && c.words, c.k);
            assert.ok([1, 2, 3].includes(c.g), c.k);
            assert.ok(c.module || c.target, c.k);
        });
        const k = x => C.find(c => c.k === x);
        assert.equal(TP.status(k('creations'), ['artiste']), 'rec', 'Créations conseillé pour « artiste »');
        assert.equal(TP.status(k('cousinades'), ['genealogie']), 'rec', 'Cousinades conseillé pour « genealogie »');
        TP.USAGE_ORDER.forEach(u => assert.equal(TP.status(k('sources'), [u]), 'rec', 'Sources partout'));
        ['battues', 'tableaux', 'atelier', 'cousinades', 'ecouter', 'vols_trains'].forEach(x => assert.ok(k(x).need, `${x} : caché tant que son écran n'est pas là`));
        assert.deepEqual(['familles', 'doutes', 'histoire', 'poilus', 'objets', 'entraide'].map(x => k(x).target), ['list:families_list', 'list:doutes', 'list:world_events', 'list:poilus_list', 'list:family_objects', 'list:help_requests']);
    });
    await t('préférences de rangement nettoyées ; fenêtre par défaut', () => {
        const r = TP.cleanRg({th: 'zzz', sort: 'x', view: 'compact', hidden: ['sources', 'nope', 'sources'], fold: {lieux: 1, bad: 1}, asked: 99});
        assert.deepEqual(r, {th: '', fold: {lieux: 1}, sort: 'theme', view: 'compact', hidden: ['sources'], showHidden: false, asked: 9});
        assert.equal(TP.defaultWin(true, 0), 'old'); assert.equal(TP.defaultWin(false, 0), 'new'); assert.equal(TP.defaultWin(false, 3), 'old');
    });
    await t('les clés vont dans les deux listes des défauts du site', () => {
        const app = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), api = fs.readFileSync(path.join(root, 'api.php'), 'utf8');
        for (const k of [TP.WIN_KEY, TP.RG_KEY]) { assert.ok(app.includes(`'${k}'`), 'app.js ' + k); assert.ok(api.includes(`'${k}'`), 'api.php ' + k); }
    });

    if (process.env.SKIP_BROWSER) { console.log(fails ? `${fails} échec(s)` : 'tout est vert'); process.exit(fails ? 1 : 0); }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
    const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-onglets-plus3-'));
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
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const page = await ctx.newPage();
        page.on('pageerror', e => errs.push(e.message));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|favicon/.test(m.text())) errs.push(m.text()); });
        const ready = () => page.waitForFunction(() => window.LCNDA_EXT?.tabsPlus && window.LCNDA_APP?.orderedMenuKeys && document.querySelector('.main-nav > .nav-add-tab'), null, {timeout: 30000});
        await page.goto(base + '#dashboard', {waitUntil: 'load'}); await ready();
        // une base déjà utilisée : un ordre du menu réglé à la main ; pas encore de choix de fenêtre
        await page.evaluate(() => { localStorage.setItem('genealogie-menu-order', JSON.stringify(window.LCNDA_APP.orderedMenuKeys())); localStorage.removeItem('genealogie-onglets-fenetre'); localStorage.removeItem('genealogie-onglets-rangement'); });
        await page.reload({waitUntil: 'load'}); await ready();
        const dlg = page.locator('dialog[open]:has([data-tp-cat])');
        const closeAll = async () => { for (let i = 0; i < 4 && await page.$('dialog[open]'); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
        const openPlus = async () => { await closeAll(); await page.click('.main-nav > .nav-add-tab'); await page.waitForSelector('dialog[open] [data-tp-cat]'); };

        await t('sans clé, base déjà utilisée : l’ancienne fenêtre, avec la question en haut', async () => {
            await openPlus();
            assert.equal(await dlg.locator('[data-tp-ask]').count(), 1, 'la question');
            assert.equal(await dlg.locator('.tp-themes').count(), 0, 'pas de puces : ancienne fenêtre');
            assert.equal(await dlg.locator('[data-tp-ask] input[type=radio]').count(), 2);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-onglets-fenetre')), null, 'fermer sans répondre ne change rien');
            await closeAll(); await openPlus();
            assert.equal(await dlg.locator('[data-tp-ask]').count(), 1, 'la question revient');
        });
        await t('le choix est gardé : « La nouvelle fenêtre rangée » → puces de thèmes, plus de question, même après rechargement', async () => {
            await dlg.locator('[data-tp-ask] input[value="new"]').click(); // la question disparaît aussitôt (pas de check() : la case n'est plus là pour être relue)
            await dlg.locator('.tp-themes').waitFor();
            assert.equal(await dlg.locator('[data-tp-ask]').count(), 0);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-onglets-fenetre')), 'new');
            await closeAll(); await page.reload({waitUntil: 'load'}); await ready(); await openPlus();
            assert.equal(await dlg.locator('.tp-themes').count(), 1); assert.equal(await dlg.locator('[data-tp-ask]').count(), 0);
            assert.match(await dlg.locator('[data-tp-win]').textContent(), /ancienne/);
            assert.ok(await dlg.locator('.tp-fold .tp-count').count() >= 6, 'groupes par thème avec « cochés / tous »');
        });
        await t('pendant une recherche, tous les groupes s’ouvrent', async () => {
            await dlg.locator('[data-tp-th=""]').click();
            assert.ok(await dlg.locator('.tp-fold[aria-expanded="false"]').count() > 0, 'au départ, des groupes pliés');
            await dlg.locator('[data-tp-q]').fill('a');
            await page.waitForTimeout(200);
            assert.equal(await dlg.locator('.tp-fold[aria-expanded="false"]').count(), 0);
            assert.ok(await dlg.locator('.tp-fold').count() >= 4);
            await dlg.locator('[data-tp-q]').fill('');
        });
        await t('un onglet masqué disparaît puis revient (↶ Annuler et « Montrer aussi ceux que j’ai masqués »)', async () => {
            await dlg.locator('[data-tp-th="archives"]').click();
            const g = dlg.locator('[data-tp-fold="archives"]');
            if (await g.getAttribute('aria-expanded') === 'false') await g.click();
            const card = dlg.locator('[data-tp-card="sources"]');
            await card.waitFor();
            await card.locator('[data-tp-hide]').click();
            await page.waitForTimeout(200);
            assert.equal(await dlg.locator('[data-tp-card="sources"]').count(), 0, 'masqué');
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-onglets-rangement')).hidden.includes('sources')), true);
            assert.equal(await page.evaluate(() => window.LCNDA_EXT.tabsPlus.inMenu(window.LCNDA_EXT.tabsPlus.catalog().find(c => c.k === 'sources'))), false, 'masquer ne touche pas au menu');
            await page.locator('.toast', {hasText: 'proposé'}).locator('button', {hasText: 'Annuler'}).first().click();
            await page.waitForTimeout(300);
            assert.equal(await dlg.locator('[data-tp-card="sources"]').count(), 1, '↶ Annuler le remet');
            await dlg.locator('[data-tp-card="sources"] [data-tp-hide]').click(); await page.waitForTimeout(200);
            assert.equal(await dlg.locator('[data-tp-card="sources"]').count(), 0);
            await dlg.locator('[data-tp-arrange] > summary').click();
            await dlg.locator('[data-tp-showhid]').check(); await page.waitForTimeout(200);
            assert.equal(await dlg.locator('[data-tp-card="sources"] .tp-hide.is-hidden').count(), 1, 'montré, grisé, avec ↺');
            await dlg.locator('[data-tp-card="sources"] [data-tp-hide]').click(); await page.waitForTimeout(200);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-onglets-rangement')).hidden.length), 0, 'proposé de nouveau');
        });
        await t('cocher 🗂 Sources : l’onglet arrive dans le menu (une seule fois), et ouvre Listes → Sources', async () => {
            await dlg.locator('[data-tp-item="sources"]').check(); await page.waitForTimeout(300);
            await dlg.locator('[data-tp-item="sources"]').uncheck(); await page.waitForTimeout(200);
            await dlg.locator('[data-tp-item="sources"]').check(); await page.waitForTimeout(300);
            const tabs = await page.evaluate(() => window.LCNDA_APP.customTabs().filter(x => x.target === 'list:sources_list'));
            assert.equal(tabs.length, 1, 'deux clics ne font jamais deux onglets'); assert.equal(tabs[0].id, 'ct_addsources');
            const b = page.locator('.main-nav .nav-custom-tab[data-board="ct_addsources"]');
            assert.equal(await b.count(), 1);
            await closeAll(); await b.click();
            await page.waitForFunction(() => window.LCNDA_APP.state.module === 'listes' && window.LCNDA_APP.state.listType === 'sources_list', null, {timeout: 15000});
        });
        await t('les entrées dont l’écran n’est pas chargé restent cachées, sans erreur (✈️ Vols et trains)', async () => {
            const st = await page.evaluate(() => ({vt: window.LCNDA_EXT.tabsPlus.ready('vols_trains'), bat: window.LCNDA_EXT.tabsPlus.ready('battues'), cous: window.LCNDA_EXT.tabsPlus.ready('cousinades'), has: typeof window.LCNDA_EXT.volsTrains?.open === 'function'}));
            assert.equal(st.vt, st.has); assert.equal(st.bat, true); assert.equal(st.cous, true);
            await openPlus(); await dlg.locator('[data-tp-th=""]').click(); await dlg.locator('[data-tp-q]').fill('train');
            await page.waitForTimeout(200);
            assert.equal(await dlg.locator('[data-tp-card="vols_trains"]').count(), st.has ? 1 : 0);
            await dlg.locator('[data-tp-q]').fill('');
        });
        await t('liste serrée, puis « Revenir à l’ancienne fenêtre » tout en haut, et « Passer à la nouvelle fenêtre » au même endroit', async () => {
            await dlg.locator('[data-tp-arrange] > summary').click().catch(() => {});
            if (!(await dlg.locator('input[name="tp-view"][value="compact"]').isVisible())) await dlg.locator('[data-tp-arrange] > summary').click();
            await dlg.locator('input[name="tp-view"][value="compact"]').check(); await page.waitForTimeout(200);
            assert.equal(await dlg.locator('.tp-new.is-compact').count(), 1);
            await dlg.locator('button[data-tp-win="old"]').click(); await page.waitForTimeout(200);
            assert.equal(await dlg.locator('.tp-themes').count(), 0);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-onglets-fenetre')), 'old');
            const seen = () => page.evaluate(() => { const b = document.querySelector('dialog[open] button[data-tp-win]'), r = b.getBoundingClientRect(), q = document.querySelector('dialog[open] [data-tp-q]').getBoundingClientRect(); return {text: b.textContent.trim(), left: Math.round(r.right), top: Math.round(r.top), above: r.bottom < q.top, focus: document.activeElement === b}; });
            const old = await seen(); assert.ok(/Passer à la nouvelle fenêtre/.test(old.text) && old.above && old.focus, 'visible sans descendre, le clavier y reste : ' + JSON.stringify(old));
            await dlg.locator('button[data-tp-win="new"]').click(); await page.waitForTimeout(200);
            const now = await seen(); assert.ok(/Revenir à l’ancienne fenêtre/.test(now.text) && now.above); assert.ok(Math.abs(now.left - old.left) <= 2 && Math.abs(now.top - old.top) <= 2, 'au même endroit : ' + JSON.stringify([old, now]));
        });
        await t('390 px, sombre : rien ne déborde', async () => {
            await closeAll();
            await page.setViewportSize({width: 390, height: 844});
            await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await page.evaluate(() => window.LCNDA_EXT.tabsPlus.open()); await page.waitForSelector('dialog[open] [data-tp-cat]');
            const over = await page.evaluate(() => { const d = document.querySelector('dialog[open]'); return [...d.querySelectorAll('.tp-cat *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).map(e => e.className || e.tagName).slice(0, 5); });
            assert.deepEqual(over, []);
            if (process.env.SHOTS) await page.screenshot({path: path.join(process.env.SHOTS, 'onglets-plus3-390.png')});
        });
        await t('Réglages → Menus → ⚙️ Réglages avancés : le même choix', async () => {
            await closeAll(); await page.setViewportSize({width: 1440, height: 900});
            await page.evaluate(() => { window.LCNDA_APP.state.maintenanceTab = 'nav_menus'; window.LCNDA_APP.setModule('maintenance'); });
            await page.waitForSelector('[data-tp-settings] input[name="tp-win-set"]', {state: 'attached', timeout: 20000});
            assert.equal(await page.$eval('[data-tp-settings] input[name="tp-win-set"][value="new"]', i => i.checked), true);
            await page.locator('[data-tp-settings] .tp-adv > summary').click();
            await page.locator('[data-tp-settings] input[name="tp-win-set"][value="old"]').check(); await page.waitForTimeout(200);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-onglets-fenetre')), 'old');
        });
        await t('mode consultation : pas de fenêtre', async () => {
            await page.evaluate(() => document.body.classList.add('is-kiosk'));
            await page.evaluate(() => window.LCNDA_EXT.tabsPlus.open());
            await page.waitForTimeout(200);
            assert.equal(await page.locator('dialog[open] [data-tp-cat]').count(), 0);
            await page.evaluate(() => document.body.classList.remove('is-kiosk'));
        });
        await t('aucune erreur dans la console', () => assert.deepEqual(errs, []));
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} échec(s)` : 'tout est vert');
    process.exit(fails ? 1 : 0);
})();
