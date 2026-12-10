#!/usr/bin/env node
/* ⚙ Menus d'actions à la carte (assets/js/app-menus.js, UI.menus ; branché dans UI.menuAt, app-ui.js) :
 *  tout menu « ⋯ » et tout clic droit de l'app a, en dernière ligne, « ⚙ Réorganiser ce menu… » : ordre (⠿, ↑ / ↓) et « Affiché » /
 *  « Masqué » pour chaque ligne, « ↺ Revenir au réglage d’origine », « ↶ Annuler » ; gardé dans « genealogie-menus » (la base, et
 *  « 💾 Réglages enregistrés : toute l’app »).
 *  1. Sans navigateur : le module est chargé (après app-ui.js), avec sa feuille de style ; la clé suit la base (app.js, lib/settings.php) ;
 *     un nom clair dans « Ce que j’ai changé » ; les textes passent par la traduction ; la règle est écrite (docs).
 *  2. Navigateur, ✨ Trésors, ⋯ d'une carte : « ⚙ Réorganiser ce menu… » au bout ; ↓ sur « Ouvrir » le met après « Mettre en favori » ;
 *     « Masqué » retire « Créer un trésor à partir de celui-ci » ; le menu le montre ; gardé après rechargement ; arrive dans app_settings ;
 *     ↶ Annuler ; « ↺ Revenir au réglage d’origine » remet tout (↶ Annuler le rétablit) ; « Cacher ce trésor » reste rouge.
 *  3. Un autre menu (clic droit d'une ligne de Listes › Personnes) a aussi « ⚙ Réorganiser ce menu… » ; le ⋯ d'une barre (« ⚙ Réorganiser
 *     cette barre… ») n'en a pas un second. 390 px sombre : le menu et la fenêtre tiennent dans l'écran, rien ne déborde. Console propre.
 *  Noms inventés : MAZAUD, LACOMBE.
 *   node tests/test-menus-reorganiser.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('le module des menus : chargé après app-ui.js, avec sa feuille de style ; branché dans UI.menuAt', () => {
        const idx = read('index.php');
        const ui = idx.indexOf('assets/js/app-ui.js?v='), mn = idx.indexOf('assets/js/app-menus.js?v=');
        assert.ok(ui > 0 && mn > ui, 'app-menus.js chargé après app-ui.js');
        assert.ok(idx.includes('assets/css/menus.css?v='), 'menus.css');
        const m = read('assets/js/app-menus.js');
        assert.match(m, /const KEY = 'genealogie-menus'/);
        assert.match(m, /UI\.menus = \{[^}]*\bapply\b[^}]*\bopen\b/);
        assert.match(read('assets/js/app-ui.js'), /UI\.menus\.apply\(/, 'UI.menuAt range le menu');
        assert.match(read('assets/js/heritage-tresors.js'), /id: 'tresors:carte'/, 'le menu d’une carte des Trésors a un id donné');
    });
    await t('« genealogie-menus » suit la base et « 💾 Réglages enregistrés » ; un nom clair dans « Ce que j’ai changé »', () => {
        const app = read('assets/js/app.js');
        const synced = app.match(/const synced=key=>typeof key==='string'&&\(\(\/(\^genealogie-\[a-z0-9-\]\{1,80\}\$)\//);
        assert.ok(synced && new RegExp(synced[1]).test('genealogie-menus'), 'app.js (syncSettingsWithDatabase)');
        assert.ok(!/'genealogie-menus'/.test(app.match(/const LOCAL_ONLY=new Set\(\[[^\]]*\]/)[0]), 'pas « local seulement »');
        const php = read('lib/settings.php');
        assert.ok(/preg_match\('\/\^genealogie-\[a-z0-9-\]\{1,80\}\$\/'/.test(php) && !/'genealogie-menus'/.test(php.match(/APP_SETTINGS_LOCAL_ONLY = \[[^\]]*\]/)[0]), 'lib/settings.php (app_setting_key_allowed)');
        const studio = read('assets/js/heritage-studio.js');
        assert.ok(!/'genealogie-menus'/.test(studio), '« toute l’app » garde toute clé « genealogie-… » (pas d’exception)');
        const vol = read('assets/js/app-pages.js').match(/const VOLATILE = (\/.*\/);/)[1];
        assert.ok(!new Function(`return ${vol}`)().test('genealogie-menus'), 'pas dans VOLATILE (K2)');
        assert.match(read('assets/js/app-maintenance.js'), /'genealogie-menus':'Menus d’actions/, 'un nom clair');
        assert.match(read('docs/reglages-inventaire.md'), /`genealogie-menus`/, 'l’inventaire des réglages');
    });
    await t('les textes passent par la traduction (menus-reorganiser.tsv, 8 langues) ; la règle est écrite', () => {
        const tsv = read('assets/i18n/src/menus-reorganiser.tsv').trim().split('\n');
        assert.strictEqual(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).forEach(l => assert.strictEqual(l.split(' ¦ ').length, 8, l));
        const en = JSON.parse(read('assets/i18n/en.json'));
        assert.strictEqual(en['Réorganiser ce menu…'], 'Rearrange this menu…');
        assert.match(read('docs/REGLES-INTERFACE.md'), /## Menus d'actions/);
        assert.match(read('docs/UI.md'), /Réorganiser ce menu…/);
    });

    /* ═════════ 2. navigateur ═════════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null, phpRuntimeArgs = null;
    try { const ps = require('../electron/php-server.js'); phpPath = ps.findPhp([ps.devBundledPhp()]); phpRuntimeArgs = ps.phpRuntimeArgs; } catch (_) { phpPath = null; }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(fails ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-menus-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Marie','LACOMBE','female','deceased')");
echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/ok/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); fs.rmSync(tmp, {recursive: true, force: true}); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const READY = () => window.LCNDA_APP?.state?.csrf && window.LCNDA_UI?.menus?.apply && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorFeatures?.length;
    const MENU = '.ui-actmenu', CFG = '.ui-actmenu [data-menu-cfg]', DLG = 'dialog.menu-cfg-dlg[open]', CARD = 'une-vie', ID = 'tresors:carte';
    const dbSetting = k => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', "$p = new PDO('sqlite:' . getenv('GENEALOGY_DATA_DIR') . '/genealogy.sqlite'); $s = $p->prepare('SELECT value FROM app_settings WHERE key=?'); $s->execute([$argv[1]]); $v = $s->fetchColumn(); echo json_encode($v === false ? null : $v);", k], {cwd: root, encoding: 'utf8', env});
        return JSON.parse(r.stdout.trim() || 'null'); };
    try {
        const watch = pg => {
            pg.on('pageerror', e => errs.push(e.message));
            pg.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errs.push('console : ' + m.text()); });
            pg.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); });
        };
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage(); watch(p);
        await p.goto(base); await p.waitForFunction(READY, null, {timeout: 30000});
        const hub = async (pg = p) => { await pg.evaluate(() => { history.replaceState(null, '', '#tresors'); return window.LCNDA_APP.setModule('tresors'); }); await pg.waitForSelector(`#workspace [data-tr-more="${CARD}"]`, {timeout: 20000}); await sleep(300); };
        const look = (pg = p) => pg.evaluate(() => { const m = [...document.querySelectorAll('.ui-actmenu')].at(-1); if (!m) return null;
            const kids = [...m.children].filter(e => !e.matches('.ui-actmenu-t'));
            return {id: m.dataset.menuId || '', items: [...m.querySelectorAll('.ui-actmenu-i')].map(b => b.querySelector('b').textContent), keys: [...m.querySelectorAll('.ui-actmenu-i')].map(b => b.dataset.menuKey),
                danger: [...m.querySelectorAll('.ui-actmenu-i.is-danger b')].map(b => b.textContent), lastCfg: !!kids.at(-1)?.matches('[data-menu-cfg]'), cfgText: m.querySelector('[data-menu-cfg]')?.textContent.trim() || '',
                cfgN: m.querySelectorAll('[data-menu-cfg]').length, barCfg: m.querySelectorAll('[data-bar-cfg], .ui-actmenu-i').length && [...m.querySelectorAll('.ui-actmenu-i b')].some(b => /Réorganiser cette barre/.test(b.textContent)),
                seps: kids.map(e => (e.matches('hr') ? '-' : e.matches('[data-menu-cfg]') ? '⚙' : 'i')).join(''),
                box: (r => ({l: r.left, r: r.right, t: r.top, b: r.bottom, w: innerWidth, h: innerHeight}))(m.getBoundingClientRect())}; });
        const openMenu = async (pg = p) => { await pg.click(`#workspace [data-tr-more="${CARD}"]`); await pg.waitForSelector(MENU); await sleep(150); return look(pg); };
        const closeMenu = async (pg = p) => { await pg.keyboard.press('Escape'); await pg.waitForSelector(MENU, {state: 'detached', timeout: 5000}).catch(() => {}); };
        const openCfg = async (pg = p) => { await openMenu(pg); await pg.click(CFG); await pg.waitForSelector(DLG); await sleep(200); };
        const closeCfg = async (pg = p) => { await pg.keyboard.press('Escape'); await pg.waitForSelector(DLG, {state: 'detached', timeout: 5000}).catch(() => {}); await sleep(200); };
        const prefs = (pg = p) => pg.evaluate(id => (JSON.parse(localStorage.getItem('genealogie-menus') || '{}') || {})[id] || null, ID);
        const rows = (pg = p) => pg.$$eval(`${DLG} .menu-cfg-row`, l => l.map(r => ({key: r.dataset.menuKey, label: r.querySelector('b').textContent, hidden: r.classList.contains('is-hidden'), danger: r.classList.contains('is-danger')})));
        const undo = async (pg = p) => { await pg.locator('.toast button, .undo-toast button, [data-undo]', {hasText: /Annuler/}).last().click(); await sleep(400); };
        let base0 = null;

        await t('✨ Trésors, ⋯ d’une carte : « ⚙ Réorganiser ce menu… » en dernière ligne, après un trait ; un id stable (« tresors:carte »)', async () => {
            await hub();
            base0 = await openMenu();
            assert.strictEqual(base0.id, ID, JSON.stringify(base0));
            assert.ok(base0.lastCfg && base0.cfgN === 1 && /⚙\s*Réorganiser ce menu…/.test(base0.cfgText), JSON.stringify(base0));
            assert.ok(/-⚙$/.test(base0.seps), 'un trait avant ⚙ : ' + base0.seps);
            ['Ouvrir', 'Mettre en favori', 'Créer un trésor à partir de celui-ci', 'Cacher ce trésor'].forEach(x => assert.ok(base0.items.includes(x), x + ' : ' + base0.items.join(' | ')));
            assert.deepStrictEqual(base0.items.slice(0, 2), ['Ouvrir', 'Mettre en favori']);
            assert.ok(base0.danger.includes('Cacher ce trésor'), 'Cacher : en rouge');
            assert.ok(base0.keys.every(Boolean) && new Set(base0.keys).size === base0.keys.length, 'chaque ligne a une clé : ' + base0.keys.join(','));
            await closeMenu();
        });
        await t('la fenêtre : chaque ligne (⠿, ↑ / ↓, Affiché / Masqué) ; la ligne rouge reste marquée ; ⚙ n’y est pas (jamais caché)', async () => {
            await openCfg();
            const r = await rows();
            assert.deepStrictEqual(r.map(x => x.label), base0.items, 'les lignes du menu, dans son ordre');
            assert.ok(r.find(x => x.label === 'Cacher ce trésor').danger, 'Cacher : marqué (rouge)');
            assert.ok(!r.some(x => /Réorganiser ce menu/.test(x.label)), '⚙ n’est pas dans la liste');
            const n = await p.$$eval(`${DLG} .menu-cfg-row`, l => l.every(x => x.querySelector('.order-grip') && x.querySelector('[data-mc-move="-1"]') && x.querySelector('[data-mc-move="1"]') && x.querySelectorAll('[data-mc-st]').length === 2));
            assert.ok(n, '⠿, ↑, ↓, deux états sur chaque ligne');
            assert.ok(await p.$(`${DLG} [data-menu-reset]`), '« ↺ Revenir au réglage d’origine »');
        });
        await t('↓ sur « Ouvrir » : il passe après « Mettre en favori » ; le menu le montre ; ↶ Annuler le remet, ↷ non', async () => {
            await p.locator(`${DLG} .menu-cfg-row`, {hasText: 'Ouvrir'}).first().locator('[data-mc-move="1"]').click(); await sleep(500);
            assert.deepStrictEqual((await rows()).slice(0, 2).map(x => x.label), ['Mettre en favori', 'Ouvrir']);
            const pr = await prefs(); assert.ok(pr && pr.order.length && pr.order[0] !== pr.order[1], JSON.stringify(pr));
            await closeCfg();
            let L = await openMenu(); assert.deepStrictEqual(L.items.slice(0, 2), ['Mettre en favori', 'Ouvrir'], L.items.join(' | ')); assert.ok(L.lastCfg); await closeMenu();
            await undo();
            assert.strictEqual(await prefs(), null, '↶ Annuler : comme avant');
            L = await openMenu(); assert.deepStrictEqual(L.items, base0.items); await closeMenu();
            // et on le refait (pour la suite)
            await openCfg(); await p.locator(`${DLG} .menu-cfg-row`, {hasText: 'Ouvrir'}).first().locator('[data-mc-move="1"]').click(); await sleep(500);
        });
        await t('« Masqué » : « Créer un trésor à partir de celui-ci » n’est plus dans le menu, mais reste dans la fenêtre ; ↶ Annuler le remet', async () => {
            const row = p.locator(`${DLG} .menu-cfg-row`, {hasText: 'Créer un trésor à partir de celui-ci'});
            await row.locator('[data-mc-st="hidden"]').click(); await sleep(500);
            assert.ok((await rows()).find(x => x.label === 'Créer un trésor à partir de celui-ci').hidden);
            await closeCfg();
            let L = await openMenu();
            assert.ok(!L.items.includes('Créer un trésor à partir de celui-ci'), L.items.join(' | '));
            assert.deepStrictEqual(L.items.slice(0, 2), ['Mettre en favori', 'Ouvrir']); assert.ok(L.lastCfg);
            await closeMenu();
            await undo();
            L = await openMenu(); assert.ok(L.items.includes('Créer un trésor à partir de celui-ci'), '↶ Annuler le remet'); await closeMenu();
            // (deux changements de suite dans la même fenêtre — « Ouvrir ↓ » refait à la fin de l'essai d'avant, puis « Masqué » — : un seul message,
            //  et son « ↶ Annuler » remet tout comme à l'ouverture de la fenêtre, app-editeurs.js autoSaveDialog ; on refait donc les deux pour la suite)
            await openCfg(); await p.locator(`${DLG} .menu-cfg-row`, {hasText: 'Ouvrir'}).first().locator('[data-mc-move="1"]').click(); await sleep(500);
            await p.locator(`${DLG} .menu-cfg-row`, {hasText: 'Créer un trésor à partir de celui-ci'}).locator('[data-mc-st="hidden"]').click(); await sleep(500); await closeCfg();
        });
        await t('une ligne rouge peut changer de place et reste rouge ; les traits suivent les groupes', async () => {
            await openCfg();
            await p.locator(`${DLG} .menu-cfg-row`, {hasText: 'Cacher ce trésor'}).locator('[data-mc-move="-1"]').click(); await sleep(500);
            await closeCfg();
            const L = await openMenu();
            const i = L.items.indexOf('Cacher ce trésor');
            assert.ok(i >= 0 && L.danger.includes('Cacher ce trésor'), 'toujours rouge');
            assert.ok(!/--/.test(L.seps) && !/^-/.test(L.seps), 'pas de trait en double : ' + L.seps);
            await closeMenu();
            await undo(); // (on revient à « Ouvrir ↓ + Créer masqué »)
        });
        await t('gardé après rechargement ; arrive dans app_settings (« genealogie-menus »)', async () => {
            await sleep(1600);
            const mine = await prefs();
            assert.ok(mine && mine.hidden.length === 1, JSON.stringify(mine));
            await p.reload(); await p.waitForFunction(READY, null, {timeout: 30000}); await hub();
            const L = await openMenu();
            assert.deepStrictEqual(L.items.slice(0, 2), ['Mettre en favori', 'Ouvrir'], L.items.join(' | '));
            assert.ok(!L.items.includes('Créer un trésor à partir de celui-ci'));
            await closeMenu();
            const db = JSON.parse(dbSetting('genealogie-menus') || 'null');
            assert.deepStrictEqual(db?.[ID], mine, 'dans app_settings : ' + JSON.stringify(db));
        });
        await t('« ↺ Revenir au réglage d’origine » : le menu d’origine ; ↶ Annuler rétablit les choix', async () => {
            const mine = await prefs();
            await openCfg();
            await p.click(`${DLG} [data-menu-reset]`); await sleep(500);
            assert.strictEqual(await prefs(), null);
            assert.deepStrictEqual((await rows()).map(x => x.label), base0.items, 'la fenêtre aussi');
            assert.ok(await p.$eval(`${DLG} [data-menu-reset]`, b => b.disabled), '↺ grisé : rien à remettre');
            await closeCfg();
            let L = await openMenu(); assert.deepStrictEqual(L.items, base0.items); await closeMenu();
            await undo();
            assert.deepStrictEqual(await prefs(), mine, '↶ Annuler');
            L = await openMenu(); assert.deepStrictEqual(L.items.slice(0, 2), ['Mettre en favori', 'Ouvrir']); await closeMenu();
        });
        await t('une ligne ajoutée plus tard vient à sa place d’origine ; une clé inconnue est ignorée', async () => {
            const r = await p.evaluate(() => { const M = window.LCNDA_UI.menus; M.savePrefs('essai:menu', {order: ['b', 'a', 'd', 'zz'], hidden: ['yy']}); // (« n » : jamais rangée, elle vient après « a », sa voisine d'origine)
                const out = M.apply([{key: 'a', label: 'A', run() {}}, {key: 'n', label: 'Nouveau', run() {}}, {key: 'b', label: 'B', run() {}}, '-', {key: 'd', label: 'Supprimer', danger: true, run() {}}], {id: 'essai:menu'});
                M.savePrefs('essai:menu', null); return out.map(x => (typeof x === 'string' ? x : x._menuKey)); });
            assert.deepStrictEqual(r, ['b', 'a', 'n', '-', 'd', '-', '__menu-cfg']);
        });
        await t('un autre menu : le clic droit d’une ligne de Listes › Personnes a « ⚙ Réorganiser ce menu… » ; son id ne dépend pas de la ligne', async () => {
            await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'persons'; return A.setModule('listes'); });
            await p.waitForSelector('#table-target tbody tr[data-sel-id] td:nth-child(3)', {timeout: 20000}); await sleep(500);
            const trs = await p.$$('#table-target tbody tr[data-sel-id]');
            const ids = [];
            for (const tr of trs.slice(0, 2)) { const td = await tr.$('td:nth-child(3)'); await td.click({button: 'right'}); await p.waitForSelector(MENU); await sleep(150);
                const L = await look(); assert.ok(L.lastCfg && L.cfgN === 1, JSON.stringify(L)); ids.push(L.id); await closeMenu(); }
            assert.ok(ids[0] && ids[0] === ids[1], 'le même id pour chaque ligne : ' + ids.join(' / '));
            // et la fenêtre s'ouvre
            await (await trs[0].$('td:nth-child(3)')).click({button: 'right'}); await p.waitForSelector(MENU); await p.click(CFG); await p.waitForSelector(DLG);
            assert.ok((await rows()).length >= 3); await closeCfg();
        });
        await t('le ⋯ d’une barre (« ⚙ Réorganiser cette barre… ») n’a pas un second « ⚙ Réorganiser ce menu… »', async () => {
            await hub(); await p.evaluate(() => window.LCNDA_EXT.tresors.open('une-vie')); await p.waitForSelector('[data-tr-page] .page-header details.ui-ph-more > summary', {timeout: 20000}); await sleep(600);
            await p.click('[data-tr-page] .page-header details.ui-ph-more > summary'); await p.waitForSelector(MENU); await sleep(150);
            const L = await look();
            assert.strictEqual(L.cfgN, 0, JSON.stringify(L)); await closeMenu();
        });
        await t('390 px, sombre : le menu et la fenêtre tiennent dans l’écran, la page ne déborde pas', async () => {
            const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
            const q = await c2.newPage(); watch(q);
            await q.goto(base); await q.waitForFunction(READY, null, {timeout: 30000});
            await q.evaluate(() => { document.documentElement.dataset.theme = 'dark'; }); await hub(q);
            const L = await openMenu(q);
            assert.ok(L.lastCfg && L.box.l >= 0 && L.box.r <= L.box.w + 1, 'le menu tient : ' + JSON.stringify(L.box));
            const bg = await q.$eval(CFG, b => getComputedStyle(b).backgroundColor); assert.ok(!/rgb\(255, 255, 255\)/.test(bg), 'sombre : ⚙ pas blanc : ' + bg);
            await q.click(CFG); await q.waitForSelector(DLG); await sleep(300);
            const d = await q.evaluate(s => { const g = document.querySelector(s), r = g.getBoundingClientRect(), list = g.querySelector('[data-menu-list]');
                const rowsOut = [...g.querySelectorAll('.menu-cfg-row, .menu-cfg-row *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > r.right + 1 || b.left < r.left - 1); }).length;
                return {l: r.left, r: r.right, w: innerWidth, sw: list.scrollWidth - list.clientWidth, out: rowsOut, doc: document.documentElement.scrollWidth - innerWidth, red: getComputedStyle(g.querySelector('.menu-cfg-row.is-danger > b')).color}; }, DLG);
            assert.ok(d.l >= 0 && d.r <= d.w + 1 && d.sw <= 0 && d.out === 0 && d.doc <= 0, JSON.stringify(d));
            assert.ok(/255, 138, 138/.test(d.red), 'sombre : la ligne rouge se lit : ' + d.red);
            await closeCfg(q);
            assert.ok(await q.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'pas de débordement');
            await c2.close();
        });
        await t('aucune erreur JavaScript, console propre, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
