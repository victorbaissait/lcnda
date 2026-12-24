'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔎 Enquête photo : ranger les onglets du panneau de droite (heritage-enquete-photo-onglets.js, la fenêtre commune UI.menus.open) :
 *   node tests/test-enquete-photo-onglets.js            (SHOTS=dossier pour garder des captures)
 *  - au bout des onglets, « ⋯ » → « ⚙ Réorganiser les onglets… » : ↑ sur « Aides » (avant « Recherches »), puis ↶ Annuler ;
 *  - « Indices » Masqué, « Recherches » Dans ⋯, « Aides » remonté : les onglets suivent tout de suite ; « Recherches » s'ouvre
 *    depuis le ⋯ et reste visible tant qu'il est ouvert ; un onglet masqué ouvert par une aide reste visible ;
 *  - « ↺ Réinitialiser » puis ↶ Annuler ; gardé dans la base (« genealogie-enquete-photo-onglets ») : après rechargement, et sur un
 *    autre navigateur (sans rien en mémoire) ; dans la liste des « 💾 Réglages enregistrés » ;
 *  - consultation : les choix s'appliquent, pas de « ⚙ Réorganiser » ; 390 px clair et sombre : rien ne déborde, coins carrés ;
 *  - en anglais ; jamais de confirm() ; aucune erreur JS.
 * Noms inventés (DURAND).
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
const KEY = 'genealogie-enquete-photo-onglets';

(async () => {
    if (!chromium) { console.log('SKIP : Playwright absent'); return; }
    const phpPath = findPhp([devBundledPhp()]);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-epon-'));
    const dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), { recursive: true });
    const env = { ...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seed = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Jean','DURAND','male','deceased',1)");
$im = imagecreatetruecolor(800, 520); imagefill($im, 0, 0, imagecolorallocate($im, 150, 140, 120)); imagepng($im, MEDIA_DIR . '/ferme.png');
$pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail) VALUES('Ferme DURAND', 'image', 'ferme.png', 'ferme.png')")->execute();
echo json_encode(['m' => (int) $pdo->lastInsertId()]);`));
    const dbValue = () => php(String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $s = db()->prepare('SELECT value FROM app_settings WHERE key=?'); $s->execute(['${KEY}']); echo (string) $s->fetchColumn();`).trim();
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const browser = await chromium.launch();
    const out = {}, errs = [], dialogs = [];
    const D = 'dialog.ep-dlg', DLG = 'dialog.menu-cfg-dlg[data-menu-for="ep:tabs"][open]';
    try {
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
        const page = async (lang = '') => {
            const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
            if (lang) await ctx.addCookies([{ name: 'lcnda_lang', value: lang, url: base }]);
            const p = await ctx.newPage();
            p.on('pageerror', e => errs.push(e.message));
            p.on('dialog', d => { dialogs.push(d.type()); d.dismiss().catch(() => {}); });
            await p.addInitScript(l => { window.LCNDA_SHEET_LAZY_OFF = true; try { if (l) localStorage.setItem('lcnda-langue', l); } catch (_) {} }, lang);
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhoto && window.LCNDA_EXT?.enquetePhotoOnglets && window.LCNDA_UI?.menus && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
            if (lang) { if (await p.evaluate(() => window.LCNDA_I18N?.lang) !== lang) await p.evaluate(l => window.LCNDA_I18N.setLang?.(l), lang); await p.waitForFunction(l => window.LCNDA_I18N?.lang === l, lang, { timeout: 10000 }); }
            return p;
        };
        let p = await page();
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await p.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        const q = await p.evaluate(([m]) => window.LCNDA_APP.api('ep_write', {}, { method: 'POST', body: { op: 'create', media_ids: [m], title: 'La ferme DURAND' } }), [seed.m]);
        const openInq = async () => { await p.evaluate(() => document.querySelector('dialog.ep-dlg')?.close()); await sleep(200); await p.evaluate(id => window.LCNDA_EXT.enquetePhoto.open(id), q.id); await p.waitForSelector(`${D} .ep-tabs [data-ep-panel]`, { timeout: 15000 }); await sleep(300); };
        const tabs = () => p.$$eval(`${D} .ep-tabs [data-ep-panel]:not([hidden])`, l => l.map(b => b.dataset.epPanel + (b.classList.contains('is-active') ? '*' : '') + (b.classList.contains('is-temp') ? '~' : '')));
        const menuItems = () => p.$$eval('.ui-actmenu .ui-actmenu-i, .ui-actmenu [data-menu-cfg]', l => l.map(b => b.textContent.replace(/\s+/g, ' ').trim()));
        const openMenu = async () => { await p.click(`${D} [data-ep-tabs-more]`); await p.waitForSelector('.ui-actmenu', { timeout: 5000 }); await sleep(100); };
        const pick = async re => { await p.evaluate(src => { const r = new RegExp(src); [...document.querySelectorAll('.ui-actmenu .ui-actmenu-i')].find(b => r.test(b.textContent))?.click(); }, re.source); await sleep(400); };
        const openReorg = async () => { await openMenu(); await pick(/Réorganiser les onglets|Rearrange the tabs/); await p.waitForSelector(DLG, { timeout: 5000 }); await sleep(200); };
        const rows = () => p.$$eval(`${DLG} .menu-cfg-row`, l => l.map(r => r.dataset.menuKey + (r.classList.contains('is-hidden') ? ':h' : r.classList.contains('is-more') ? ':m' : '')));
        const setSt = async (k, st) => { await p.click(`${DLG} .menu-cfg-row[data-menu-key="${k}"] [data-mc-st="${st}"]`); await sleep(500); };
        const lastUndo = async () => { await sleep(150); const ok = await p.evaluate(() => { const b = [...document.querySelectorAll('.toast button, [class*="toast"] button')].reverse().find(x => /Annuler|Undo/.test(x.textContent)); b?.click(); return !!b; }); await sleep(600); return ok; };
        const stored = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
        const closeDlg = async () => { await p.evaluate(d => document.querySelector(d)?.close(), DLG); await sleep(300); };

        await p.evaluate(k => localStorage.removeItem(k), KEY);
        await openInq();
        out.tabs0 = await tabs();
        out.moreBtn0 = await p.$eval(`${D} [data-ep-tabs-more]`, b => ({ text: b.textContent.trim(), radius: getComputedStyle(b).borderRadius }));
        await openMenu(); out.menu0 = await menuItems(); await p.keyboard.press('Escape'); await sleep(200);

        /* ↑ sur « Aides » : avant « Recherches » ; ↶ Annuler revient */
        await openReorg();
        out.dlg = await p.evaluate(d => { const g = document.querySelector(d); return { head: g.querySelector('h2')?.textContent || '', states: [...g.querySelectorAll('.menu-cfg-row:first-child [data-mc-st]')].map(b => b.textContent.trim()), reset: g.querySelector('[data-menu-reset]')?.textContent.trim() }; }, DLG);
        out.rows0 = await rows();
        await p.click(`${DLG} .menu-cfg-row[data-menu-key="aides"] [data-mc-move="-1"]`); await sleep(600);
        out.tabsUp = await tabs(); out.storedUp = await stored();
        out.undoUp = await lastUndo();
        out.tabsUndo = await tabs(); out.storedUndo = await stored(); out.rowsUndo = await rows();
        await shot('onglets-dlg.png');

        /* Indices masqué, Recherches dans ⋯, Aides remonté */
        await setSt('clues', 'hidden'); await setSt('search', 'more');
        await p.click(`${DLG} .menu-cfg-row[data-menu-key="aides"] [data-mc-move="-1"]`); await sleep(600);
        out.rows1 = await rows(); out.stored1 = await stored(); out.tabs1 = await tabs();
        await closeDlg();
        out.badge = await p.$eval(`${D} [data-ep-tabs-more]`, b => b.textContent.trim());
        out.hiddenBtns = await p.$$eval(`${D} .ep-tabs [data-ep-panel][hidden]`, l => l.map(b => b.dataset.epPanel));
        await openMenu(); out.menu1 = await menuItems();
        await pick(/Recherches/);
        out.tabsSearch = await tabs();
        await p.click(`${D} [data-ep-panel="questions"]`); await sleep(300);
        out.tabsBack = await tabs();
        // une aide ouvre « Indices » (masqué) : il reste visible tant qu'il est ouvert
        await p.evaluate(d => document.querySelector(`${d} [data-ep-panel="clues"]`)?.click(), D); await sleep(300);
        out.tabsClues = await tabs();
        await p.click(`${D} [data-ep-panel="questions"]`); await sleep(300);
        await shot('onglets-ranges.png');

        /* ↺ Réinitialiser, puis ↶ Annuler */
        await openReorg();
        await p.click(`${DLG} [data-menu-reset]`); await sleep(500);
        out.reset = { stored: await stored(), tabs: await tabs(), rows: await rows() };
        out.undoReset = await lastUndo();
        out.afterUndoReset = { stored: await stored(), tabs: await tabs(), rows: await rows() };
        await closeDlg();

        /* gardé dans la base : rechargement, puis un autre navigateur */
        await sleep(2500);
        out.db = dbValue();
        await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.enquetePhotoOnglets && window.LCNDA_APP?.state?.csrf, null, { timeout: 30000 });
        await openInq(); out.tabsReload = await tabs();
        out.savedList = ['assets/js/app.js', 'api.php'].map(f => fs.readFileSync(path.join(appRoot, f), 'utf8').includes(`'${KEY}'`));
        p = await page();
        await openInq(); out.tabsOther = await tabs(); out.storedOther = await stored();

        /* consultation : les choix s'appliquent, pas de ⚙ */
        await p.evaluate(() => document.querySelector('dialog.ep-dlg')?.close()); await sleep(300);
        await p.evaluate(() => document.body.classList.add('is-kiosk'));
        await openInq();
        out.kioskTabs = await tabs();
        await openMenu(); out.kioskMenu = await menuItems(); await p.keyboard.press('Escape'); await sleep(200);
        out.kioskOpen = await p.evaluate(() => !!window.LCNDA_EXT.enquetePhotoOnglets.open({ all: [['questions', 'Questions']], shown: [], more: [] }, () => {}));
        await p.evaluate(() => { document.querySelector('dialog.ep-dlg')?.close(); document.body.classList.remove('is-kiosk'); });

        /* 390 px, clair puis sombre : la rangée d'onglets et la fenêtre ne débordent pas */
        const narrow = async (dark) => {
            await p.setViewportSize({ width: 390, height: 844 }); await p.emulateMedia({ colorScheme: dark ? 'dark' : 'light' });
            await p.evaluate(dk => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: dk ? 'dark' : 'portfolio' })); A.applyDesign(); }, dark); await sleep(300);
            await openInq();
            const bar = await p.evaluate(d => { const g = document.querySelector(d), bar = g.querySelector('.ep-tabbar'); const bad = [...bar.querySelectorAll('*'), bar].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
                const m = bar.querySelector('[data-ep-tabs-more]'); return { bad, page: document.documentElement.scrollWidth <= window.innerWidth, radius: getComputedStyle(m).borderRadius, bg: getComputedStyle(m).backgroundColor, color: getComputedStyle(m).color }; }, D);
            await openReorg();
            await shot(`onglets-390-${dark ? 'sombre' : 'clair'}.png`);
            const dlg = await p.evaluate(d => { const g = document.querySelector(d); const bad = [...g.querySelectorAll('.menu-cfg-row, .menu-cfg-row *')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > window.innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5);
                return { bad, shadow: getComputedStyle(g).boxShadow, radius: getComputedStyle(g).borderRadius }; }, DLG);
            await closeDlg();
            return { bar, dlg };
        };
        out.light = await narrow(false); out.dark = await narrow(true);
        await p.setViewportSize({ width: 1440, height: 900 }); await p.emulateMedia({ colorScheme: 'light' }); await p.evaluate(() => { const A = window.LCNDA_APP; localStorage.setItem('genealogie-design', JSON.stringify({ ...A.readDesignSettings(), preset: 'portfolio' })); A.applyDesign(); });
        await p.evaluate(() => document.querySelector('dialog.ep-dlg')?.close());

        /* en anglais */
        p = await page('en');
        await openInq();
        await openMenu(); out.enMenu = await menuItems(); await p.keyboard.press('Escape'); await sleep(200);
        await openReorg();
        out.en = await p.evaluate(d => { const g = document.querySelector(d); return { head: g.querySelector('h2')?.textContent || '', states: [...g.querySelectorAll('.menu-cfg-row:first-child [data-mc-st]')].map(b => b.textContent.trim()), intro: g.querySelector('.menu-cfg > p')?.textContent || '', reset: g.querySelector('[data-menu-reset]')?.textContent.trim() }; }, DLG);
        await closeDlg();
    } finally { await browser.close(); proc.kill(); }
    out.errs = errs; out.dialogs = dialogs;
    console.log(JSON.stringify(out));
    const base0 = out.tabs0.map(t => t.replace(/[*~]/g, ''));
    assert.deepEqual(base0.slice(0, 4), ['questions', 'clues', 'search', 'aides'], 'les onglets d’origine ' + out.tabs0);
    assert.match(out.moreBtn0.text, /⋯/); assert.equal(out.moreBtn0.radius, '0px', 'coins carrés');
    assert.ok(out.menu0.some(t => /⚙\s*Réorganiser les onglets…/.test(t)), 'le ⋯ propose « ⚙ Réorganiser les onglets… » ' + out.menu0);
    assert.ok(!out.menu0.some(t => /Réorganiser ce menu/.test(t)), 'pas de « Réorganiser ce menu » en plus');
    assert.match(out.dlg.head, /Réorganiser les onglets/); assert.deepEqual(out.dlg.states, ['Affiché', 'Dans ⋯', 'Masqué']); assert.match(out.dlg.reset, /↺\s*Remettre comme au départ/);
    assert.deepEqual(out.rows0.slice(0, 4), ['questions', 'clues', 'search', 'aides']);
    assert.deepEqual(out.tabsUp.slice(0, 4).map(t => t.replace(/[*~]/g, '')), ['questions', 'clues', 'aides', 'search'], '↑ : Aides avant Recherches');
    assert.ok(out.storedUp && out.storedUp.order.indexOf('aides') < out.storedUp.order.indexOf('search'));
    assert.ok(out.undoUp, '« ↶ Annuler »'); assert.equal(out.storedUndo, null, '↶ : comme au départ');
    assert.deepEqual(out.tabsUndo, out.tabs0); assert.deepEqual(out.rowsUndo.slice(0, 4), ['questions', 'clues', 'search', 'aides'], 'la fenêtre suit ↶');
    assert.deepEqual(out.rows1.slice(0, 4), ['questions', 'clues:h', 'aides', 'search:m']);
    assert.deepEqual(out.stored1.hidden, ['clues']); assert.deepEqual(out.stored1.more, ['search']);
    assert.deepEqual(out.tabs1.slice(0, 2), ['questions*', 'aides'], 'Indices masqué, Recherches dans ⋯ ' + out.tabs1);
    assert.ok(!out.tabs1.some(t => /^(clues|search)/.test(t)));
    assert.match(out.badge, /⋯\s*1/, 'le ⋯ compte les onglets rangés');
    assert.deepEqual(out.hiddenBtns.sort(), ['clues', 'search']);
    assert.ok(out.menu1[0].includes('Recherches'), 'Recherches dans le ⋯ ' + out.menu1);
    assert.ok(out.tabsSearch.includes('search*~'), 'ouvert depuis ⋯ : visible tant qu’il est ouvert ' + out.tabsSearch);
    assert.ok(!out.tabsBack.some(t => t.startsWith('search')), 'refermé : de nouveau dans ⋯');
    assert.ok(out.tabsClues.includes('clues*~'), 'un onglet masqué ouvert reste visible ' + out.tabsClues);
    assert.equal(out.reset.stored, null, '↺ Réinitialiser'); assert.deepEqual(out.reset.tabs, out.tabs0);
    assert.ok(out.undoReset); assert.deepEqual(out.afterUndoReset.stored, out.stored1, '↶ après ↺'); assert.deepEqual(out.afterUndoReset.tabs, out.tabs1);
    assert.deepEqual(JSON.parse(out.db || 'null'), out.stored1, 'gardé dans la base');
    assert.deepEqual(out.tabsReload, out.tabs1, 'après rechargement');
    assert.deepEqual(out.savedList, [true, true], 'dans les « 💾 Réglages enregistrés » (app.js, api.php)');
    assert.deepEqual(out.tabsOther, out.tabs1, 'un autre navigateur : la base'); assert.deepEqual(out.storedOther, out.stored1);
    assert.deepEqual(out.kioskTabs, out.tabs1, 'consultation : les choix s’appliquent');
    assert.ok(out.kioskMenu.some(t => /Recherches/.test(t)) && !out.kioskMenu.some(t => /Réorganiser/.test(t)), 'consultation : pas de ⚙ ' + out.kioskMenu);
    assert.equal(out.kioskOpen, false);
    for (const k of ['light', 'dark']) {
        const r = out[k];
        assert.ok(r.bar.page && !r.bar.bad.length, `390 px ${k} : ` + JSON.stringify(r.bar));
        assert.ok(!r.dlg.bad.length, `390 px ${k}, fenêtre : ` + JSON.stringify(r.dlg));
        assert.equal(r.bar.radius, '0px'); assert.equal(r.dlg.radius, '0px');
    }
    assert.notEqual(out.dark.bar.bg, 'rgb(255, 255, 255)', 'sombre : le ⋯ suit le thème');
    assert.ok(out.enMenu.some(t => /Rearrange the tabs…/.test(t)), 'en anglais ' + out.enMenu);
    assert.match(out.en.head, /Rearrange the tabs/);
    assert.ok(out.en.states.length === 3 && !/Affiché|Dans|Masqué/.test(out.en.states.join(' ')), 'les choix traduits ' + out.en.states);
    assert.match(out.en.intro, /For each tab/); assert.match(out.en.reset, /↺/);
    assert.deepEqual(dialogs, [], 'jamais de confirm()');
    assert.deepEqual(errs, [], 'aucune erreur JS');
    console.log('OK test-enquete-photo-onglets');
})().catch(e => { console.error(e); process.exit(1); });
