'use strict';
/* Boutons de l'en-tête de la fiche ← actions du menu « ⋯ » (Réglages → Fiches → « Ordre et visibilité des boutons », app-apparence.js ;
 * le menu : ext.personMenuItems dans app-sections.js, avec les actions des modules : ext.personMoreItems).
 *     node tests/test-boutons-entete-menu.js        (BOUTONS_MENU_SHOTS=dossier pour garder des captures)
 * - Chaque ligne : ⠿, icône et nom, et un choix en trois états « Bouton / Dans ⋯ / Caché » (.segmented).
 * - Toutes les actions du menu ⋯ sont dans la liste, « Dans ⋯ » au départ ; 🔎 ⤓ 🖨 (déjà dans l'en-tête) aussi, « Bouton ».
 * - Par défaut, rien ne change sur la fiche ; une action montrée en bouton n'est pas répétée dans le menu (🖨, 🔎).
 * - Cocher « Carte de sa vie » → un bouton carré 🗺 (bulle « Carte de sa vie »), absent du menu ⋯, le clic ouvre la carte.
 * - « ↶ Annuler » (K2) ; ordre changé (Alt + ↑) gardé après rechargement ; un module ajouté plus tard vient tout seul (décoché).
 * - 🖨 « Dans ⋯ » : « Imprimer » revient dans le menu ⋯ ; « Caché » : nulle part. ⋯ ne peut pas être caché (toujours là tant qu'il reste une action).
 * - ⋯ → « ⚙ Réorganiser cette barre… » (anciennement « ⚙️ Boutons de l'en-tête… », le nom commun des barres, app-barres.js) : la fenêtre, sur la fiche ; tout s'applique tout de suite (bouton, Dans ⋯, Caché, ordre dans la
 *   rangée et dans le menu), ↶ Annuler, « ↺ Comme au départ », clavier (← →) ; « Plus de réglages » → le bon cadre des Réglages.
 * - Un ancien réglage (sans v : 🖨 décoché) est relu « Dans ⋯ ».
 * - 390 px : tout en bouton, l'en-tête ne déborde pas ; la fenêtre en sombre à 390 px. Aucune erreur dans la console.
 */
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const KEY = 'genealogie-person-header';

(async () => {
    const phpPath = findPhp([devBundledPhp()]);
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, essai sauté'); process.exit(0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-boutons-menu-'));
    const shots = process.env.BOUTONS_MENU_SHOTS || '';
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Jean','MAZAUD','male','deceased'),('Marie','LACOMBE','female','deceased'),('Paul','DURAND','male','living')"); $p = null;
require 'lib/bootstrap.php'; db();
echo 'ok';`], {cwd: root, encoding: 'utf8', env: envFor(tmp)});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = Number(process.env.BOUTONS_MENU_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env: envFor(tmp), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errs = [];
    const open = async w => {
        const page = await browser.newPage({viewport: {width: w, height: 900}});
        page.on('pageerror', e => errs.push(`${w}px : ${e.message}`)); page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(`${w}px console : ${m.text()}`); });
        page.on('dialog', d => d.dismiss());
        await page.goto(base, {waitUntil: 'load', timeout: 90000}); await page.waitForTimeout(2000);
        return page;
    };
    const toPerson = async (page, id) => {
        await page.evaluate(async i => { const A = window.LCNDA_APP; A.state.currentPersonId = i; await A.setModule('personnes'); await A.selectPerson(i, false); }, id);
        await page.waitForSelector('#workspace .person-hero-actions [data-fsec-hero-more]', {timeout: 15000}); await page.waitForTimeout(400);
    };
    const toSettings = async page => {
        await page.evaluate(() => window.LCNDA_SECTIONS.openSheetsPage('lc-person-header'));
        await page.waitForSelector('#lc-hh-order .order-row', {timeout: 15000}); await page.waitForTimeout(600);
    };
    const heroBtns = page => page.$$eval('#workspace .person-hero-actions > *', els => els.filter(e => !e.classList.contains('lc-hide') && getComputedStyle(e).display !== 'none').map(e => e.dataset.lcMb ? 'm_' + e.dataset.lcMb : e.matches('[data-fsec-hero-more]') ? 'more' : e.matches('[data-print-person]') ? 'print' : e.matches('[data-ts-hero]') ? 'search' : e.matches('[data-pa-export-menu]') ? 'export' : e.matches('[data-toggle-bookmark]') ? 'bookmark' : e.matches('[data-person-history]') ? 'history' : (e.getAttribute('aria-label') || e.textContent).trim()));
    const menuLeft = page => page.evaluate(() => window.LCNDA_EXT.personMenuLeft(window.LCNDA_APP.state.currentPerson).map(x => (x === '-' ? '-' : x.key)));
    const menuLabels = async page => {
        await page.click('#workspace .person-hero-actions [data-fsec-hero-more]'); await page.waitForSelector('.ui-actmenu');
        const l = await page.$$eval('.ui-actmenu button', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
        await page.keyboard.press('Escape'); await page.waitForTimeout(200);
        return l;
    };
    const rows = (page, list = '#lc-hh-order') => page.$$eval(`${list} .order-row`, els => els.map(e => ({k: e.dataset.orderKey, st: e.querySelector('.segmented [data-hh-st].is-active')?.dataset.hhSt, on: e.querySelector('[data-hh-st].is-active')?.dataset.hhSt === 'button',
        locked: [...e.querySelectorAll('[data-hh-st]')].filter(b => b.disabled).map(b => b.dataset.hhSt), grip: !!e.querySelector('.order-grip'), ico: e.querySelector('.lc-hh-ico')?.textContent, name: e.querySelector('b')?.textContent.trim()})));
    const setSt = async (page, k, st, list = '#lc-hh-order') => { await page.click(`${list} [data-order-key="${k}"] [data-hh-st="${st}"]`); await page.waitForTimeout(700); };
    const DLG = 'dialog.lc-hh-modal [data-hh-list]';
    const cfg = page => page.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
    const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await page.screenshot({path: path.join(shots, name), fullPage: false}); } };
    try {
        const page = await open(1440);
        let before = [];
        await t('par défaut : la fiche comme avant, pas de doublon entre les boutons et le menu ⋯ (🖨, 🔎)', async () => {
            await toPerson(page, 1);
            before = await heroBtns(page);
            assert.equal(await page.$$eval('[data-lc-mb]', e => e.length), 0, 'aucune action du menu en bouton');
            for (const k of ['search', 'print', 'export', 'more']) assert.ok(before.includes(k), k + ' dans l’en-tête');
            const m = await menuLabels(page);
            assert.ok(m.some(x => /Carte de sa vie/.test(x)), 'Carte de sa vie dans le menu');
            assert.ok(!m.some(x => /^🖨|Imprimer/.test(x)), '🖨 déjà en bouton : pas répété dans le menu');
            assert.ok(!m.some(x => /Tout ce qui le concerne/.test(x)), '🔎 déjà en bouton : pas répété dans le menu');
            assert.equal(await cfg(page), null, 'rien d’enregistré');
        });
        // 📖 « Raconter sa vie » (heritage-outils-ecran.js) était posé dans l'en-tête sans ligne dans « Boutons de l'en-tête » : impossible à ranger
        await t('chaque bouton de l’en-tête a sa ligne dans la liste (rangé, mis dans ⋯ ou caché), 📖 « Raconter sa vie » compris', async () => {
            const orphans = await page.evaluate(() => { const sels = window.LCNDA_APPARENCE.HEAD_BUTTONS.map(b => b[3]), bar = document.querySelector('#workspace .person-page .person-hero-actions');
                return [...bar.children].filter(el => el.matches('button, a, .icon-action') && !el.hasAttribute('data-lc-mb') && !sels.some(s => el.matches(s))).map(el => el.getAttribute('aria-label') || el.title || el.textContent.trim()); });
            assert.deepEqual(orphans, []);
            assert.ok(await page.$('#workspace .person-hero-actions > [data-oe-recit-person]'), '📖 dans l’en-tête');
            assert.ok(await page.evaluate(() => window.LCNDA_APPARENCE.HEAD_BUTTONS.some(b => b[0] === 'recit')), '📖 dans la liste');
        });
        await t('la liste : toutes les actions du menu ⋯ (« Dans ⋯ »), 🔎 ⤓ 🖨 (« Bouton »), ⋯ qu’on ne peut pas cacher ; trois états sur chaque ligne', async () => {
            await toSettings(page);
            const R = await rows(page);
            const all = await page.evaluate(() => { const E = window.LCNDA_EXT; return E.personMenuItems({person: {id: -1, kind: 'human', living_status: 'deceased'}, events: [], heritage: {}}).filter(x => x && x !== '-' && !['print', 'toutsur'].includes(x.key)).map(x => 'm_' + x.key); });
            assert.ok(all.length >= 10, 'des actions dans le menu : ' + all.join(', '));
            for (const k of all) { const row = R.find(x => x.k === k); assert.ok(row, k + ' dans la liste'); assert.equal(row.st, 'menu', k + ' « Dans ⋯ » au départ'); }
            for (const k of ['search', 'print', 'export']) assert.equal(R.find(x => x.k === k)?.st, 'button', k + ' « Bouton »');
            assert.equal(R.find(x => x.k === 'profils')?.st, 'hidden', '🧩 caché au départ');
            const more = R.find(x => x.k === 'more'); assert.ok(more.on && more.locked.includes('hidden') && more.locked.includes('menu'), '⋯ « Bouton », « Dans ⋯ » et « Caché » grisés');
            for (const r of R) { assert.ok(r.grip && r.ico, r.k + ' : ⠿ et icône'); assert.equal(await page.$$eval(`#lc-hh-order [data-order-key="${r.k}"] .segmented[role="radiogroup"] [role="radio"]`, e => e.map(x => x.textContent.trim()).join('|')), 'Bouton|Dans ⋯|Caché', r.k + ' : trois états'); }
            assert.ok(R.find(x => x.k === 'm_carte-de-sa-vie')?.name.includes('Carte de sa vie'));
            assert.equal(R.filter(x => /Imprimer/.test(x.name)).length, 1, 'une seule ligne 🖨');
            assert.equal(await page.$eval('#lc-hh-order [data-order-key="m_carte-de-sa-vie"] .lc-hh-ico', e => e.textContent), '🗺');
        });
        await t('« Carte de sa vie » → « Bouton » : enregistré tout seul, « ↶ Annuler » le retire', async () => {
            await setSt(page, 'm_carte-de-sa-vie', 'button'); await page.waitForTimeout(200);
            assert.deepEqual((await cfg(page)).on, ['m_carte-de-sa-vie']);
            assert.ok(await page.$('[data-hh-preview] .lc-hh-btn'), 'aperçu');
            assert.ok((await page.$$eval('[data-hh-preview] .lc-hh-btn', e => e.map(x => x.textContent))).includes('🗺'), 'aperçu : 🗺');
            const toast = page.locator('.toast', {hasText: 'Réglage changé'}).last();
            await toast.locator('button', {hasText: 'Annuler'}).click(); await page.waitForTimeout(1200);
            assert.deepEqual((await cfg(page))?.on || [], [], '↶ Annuler : plus en bouton');
            assert.equal((await rows(page)).find(x => x.k === 'm_carte-de-sa-vie').st, 'menu');
            await setSt(page, 'm_carte-de-sa-vie', 'button'); await page.waitForTimeout(200);
            assert.deepEqual((await cfg(page)).on, ['m_carte-de-sa-vie']);
        });
        await t('monter « Carte de sa vie » en premier (Alt + ↑, ou les boutons ↑ de la ligne)', async () => {
            const n = (await rows(page)).findIndex(x => x.k === 'm_carte-de-sa-vie');
            for (let i = 0; i < n; i++) { await page.focus('#lc-hh-order [data-order-key="m_carte-de-sa-vie"] .order-grip').catch(() => {}); await page.keyboard.press('Alt+ArrowUp'); await page.waitForTimeout(150); }
            await page.waitForTimeout(500);
            if ((await rows(page))[0].k !== 'm_carte-de-sa-vie') { // sans Alt + ↑ ici : les boutons ↑ de la ligne (même enregistrement)
                for (let i = 0; i < n + 2; i++) { await page.click('#lc-hh-order [data-order-key="m_carte-de-sa-vie"] [data-hh-move="-1"]'); await page.waitForTimeout(150); }
            }
            await page.waitForTimeout(600);
            assert.equal((await rows(page))[0].k, 'm_carte-de-sa-vie');
            assert.equal(await page.$eval('#lc-hh-order .order-row .order-number', e => e.textContent), '01');
            assert.equal((await cfg(page)).order[0], 'm_carte-de-sa-vie');
            await page.locator('#lc-person-header').scrollIntoViewIfNeeded(); await shot(page, 'reglage-1440.png');
        });
        await t('après rechargement : 🗺 en premier dans l’en-tête, bulle, absent du menu ⋯, le clic ouvre la carte', async () => {
            await page.reload(); await page.waitForTimeout(2000);
            await toPerson(page, 1);
            const b = await heroBtns(page);
            assert.equal(b[0], 'm_carte-de-sa-vie', 'en premier : ' + b.join(' '));
            assert.deepEqual(b.slice(1), before, 'les autres boutons comme avant');
            assert.deepEqual(await page.$eval('[data-lc-mb="carte-de-sa-vie"]', e => [e.textContent, e.title, e.getAttribute('aria-label')]), ['🗺', 'Carte de sa vie', 'Carte de sa vie']);
            const m = await menuLabels(page);
            assert.ok(!m.some(x => /Carte de sa vie/.test(x)), 'plus dans le menu');
            assert.ok(m.some(x => /Arbre des métiers/.test(x)), 'les autres actions restent');
            await shot(page, 'fiche-1440.png');
            await page.click('[data-lc-mb="carte-de-sa-vie"]');
            await page.waitForSelector('dialog.lv-dlg[open]', {timeout: 15000});
            await page.keyboard.press('Escape'); await page.waitForTimeout(300);
        });
        await t('🖨 « Dans ⋯ » : « Imprimer » revient dans le menu ⋯ ; « Caché » : nulle part ; puis « Bouton »', async () => {
            await toSettings(page);
            await setSt(page, 'print', 'menu');
            assert.ok((await cfg(page)).inMenu.includes('print'));
            assert.ok(!(await cfg(page)).hidden.includes('print'));
            await toPerson(page, 1);
            assert.ok(!(await heroBtns(page)).includes('print'));
            assert.equal((await menuLabels(page)).filter(x => /Imprimer/.test(x)).length, 1, 'Imprimer dans le menu, une fois');
            await toSettings(page);
            await setSt(page, 'print', 'hidden');
            assert.ok((await cfg(page)).hidden.includes('print') && !(await cfg(page)).inMenu.includes('print'));
            await toPerson(page, 1);
            assert.ok(!(await heroBtns(page)).includes('print'), 'pas en bouton');
            assert.ok(!(await menuLabels(page)).some(x => /Imprimer/.test(x)), 'ni dans le menu');
            await toSettings(page);
            await setSt(page, 'print', 'button');
            assert.ok(!(await cfg(page)).hidden.includes('print') && !(await cfg(page)).inMenu.includes('print'));
        });
        await t('un module ajouté plus tard au menu ⋯ : dans la liste tout seul (« Dans ⋯ »), puis en bouton', async () => {
            await page.evaluate(() => window.LCNDA_EXT.personMoreItems.push(d => (d?.person?.id ? {icon: '🧪', label: 'Action d’essai', run: () => { window.__essai = (window.__essai || 0) + 1; }} : null)));
            await toSettings(page);
            const row = (await rows(page)).find(x => x.k === 'm_action-d-essai');
            assert.ok(row && row.st === 'menu', 'nouvelle ligne, « Dans ⋯ »');
            await setSt(page, 'm_action-d-essai', 'button');
            await toPerson(page, 1);
            await page.click('[data-lc-mb="action-d-essai"]'); await page.waitForTimeout(200);
            assert.equal(await page.evaluate(() => window.__essai), 1, 'même action que dans le menu');
        });
        await t('tout en « Bouton » : ⋯ s’efface quand le menu est vide', async () => {
            await toSettings(page);
            for (const k of (await rows(page)).filter(x => x.k.startsWith('m_') && !x.on).map(x => x.k)) { await page.click(`#lc-hh-order [data-order-key="${k}"] [data-hh-st="button"]`); await page.waitForTimeout(250); }
            await page.waitForTimeout(600);
            await toPerson(page, 1).catch(() => {}); await page.waitForTimeout(400);
            const left = await page.evaluate(() => window.LCNDA_EXT.personMenuLeft(window.LCNDA_APP.state.currentPerson).filter(x => x !== '-').map(x => x.label));
            const b = await heroBtns(page);
            assert.equal(b.includes('more'), left.length > 0, `⋯ ${b.includes('more') ? 'montré' : 'caché'}, menu : ${left.join(', ')}`);
            assert.ok(b.length >= 15, `${b.length} boutons`);
        });
        await t('390 px : tous les boutons passent à la ligne, rien ne déborde', async () => {
            const ph = await browser.newPage({viewport: {width: 390, height: 844}});
            ph.on('pageerror', e => errs.push(`390px : ${e.message}`)); ph.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(`390px console : ${m.text()}`); });
            await ph.goto(base, {waitUntil: 'load', timeout: 90000}); await ph.waitForTimeout(2000);
            await ph.evaluate(async () => { const A = window.LCNDA_APP; A.state.currentPersonId = 1; await A.setModule('personnes'); await A.selectPerson(1, false); });
            await ph.waitForSelector('#workspace .person-hero-actions [data-lc-mb]', {timeout: 15000}); await ph.waitForTimeout(500);
            const m = await ph.evaluate(() => { const a = document.querySelector('#workspace .person-hero-actions'), h = document.querySelector('#workspace .person-hero'), hr = h.getBoundingClientRect(), W = document.documentElement.clientWidth;
                const bs = [...a.children].filter(e => getComputedStyle(e).display !== 'none').map(e => e.getBoundingClientRect());
                return {over: document.documentElement.scrollWidth - W, right: Math.max(...bs.map(r => r.right)), left: Math.min(...bs.map(r => r.left)), hero: hr.right, W, lines: new Set(bs.map(r => Math.round(r.top))).size, n: bs.length}; });
            assert.ok(m.over <= 0, `la page déborde de ${m.over} px`);
            assert.ok(m.right <= Math.min(m.hero, m.W) + 1 && m.left >= 0, `boutons hors du cadre : ${JSON.stringify(m)}`);
            assert.ok(m.lines >= 2, 'sur plusieurs lignes');
            if (shots) { await ph.locator('#workspace .person-hero').scrollIntoViewIfNeeded(); await ph.screenshot({path: path.join(shots, 'fiche-390.png')}); }
            await ph.close();
        });
        // ── ⋯ → « ⚙️ Boutons de l'en-tête… » : la fenêtre, sur la fiche ──
        const openDlg = async page => {
            await page.click('#workspace .person-hero-actions [data-fsec-hero-more]'); await page.waitForSelector('.ui-actmenu');
            await page.locator('.ui-actmenu button', {hasText: 'Réorganiser cette barre'}).click(); // (« ⚙️ Boutons de l’en-tête… » s’appelle maintenant comme dans toutes les barres)
            await page.waitForSelector(`${DLG} .order-row`, {timeout: 10000}); await page.waitForTimeout(300);
        };
        const closeDlg = async page => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.$('dialog.lc-hh-modal[open]')) { await page.click('dialog.lc-hh-modal [data-h-close]'); await page.waitForTimeout(300); } };
        let metiers = '';
        await t('⋯ → « Boutons de l’en-tête… » : la fenêtre s’ouvre sur la fiche, avec la liste à trois états', async () => {
            await page.evaluate(k => localStorage.removeItem(k), KEY);
            await page.reload(); await page.waitForTimeout(2000); await toPerson(page, 1);
            await openDlg(page);
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'personnes', 'toujours sur la fiche');
            assert.ok(await page.$('#workspace .person-page .person-hero'), 'la fiche est derrière');
            const R = await rows(page, DLG);
            assert.ok(R.length >= 20, R.length + ' lignes');
            assert.ok(R.every(r => r.grip && r.ico && ['button', 'menu', 'hidden'].includes(r.st)), 'chaque ligne : ⠿, icône, état');
            assert.deepEqual(R.find(x => x.k === 'more').locked.sort(), ['hidden', 'menu'], '⋯ ne peut pas être caché');
            metiers = R.find(x => /Arbre des métiers/.test(x.name))?.k || '';
            assert.ok(metiers, 'Arbre des métiers dans la liste');
            assert.ok(await page.$('dialog.lc-hh-modal [data-hh-settings]'), 'lien vers les Réglages');
            assert.ok(await page.$('dialog.lc-hh-modal [data-ui-reset]'), '↺ Comme au départ');
        });
        await t('dans la fenêtre : une action passée en « Bouton » sort du ⋯ et devient un bouton carré, tout de suite', async () => {
            await setSt(page, metiers, 'button', DLG);
            assert.ok(await page.$(`#workspace .person-hero-actions > [data-lc-mb="${metiers.slice(2)}"]:not(.lc-hide)`), 'bouton carré dans l’en-tête');
            assert.ok(!(await menuLeft(page)).includes(metiers.slice(2)), 'plus dans le menu ⋯');
            assert.ok((await cfg(page)).on.includes(metiers));
        });
        await t('un bouton passé en « Dans ⋯ » apparaît dans le menu ; « Caché » ne l’affiche nulle part', async () => {
            await setSt(page, 'bookmark', 'menu', DLG);
            assert.ok(!(await heroBtns(page)).includes('bookmark'), '🔖 plus en bouton');
            assert.ok((await menuLeft(page)).includes('hb-bookmark'), '🔖 dans le menu ⋯');
            await setSt(page, 'history', 'hidden', DLG);
            assert.ok(!(await heroBtns(page)).includes('history'), '🕘 plus en bouton');
            assert.ok(!(await menuLeft(page)).includes('hb-history'), '🕘 pas dans le menu');
            const arr = await rows(page, DLG); assert.equal(arr.find(x => x.k === 'history').st, 'hidden');
            await setSt(page, 'history', 'menu', DLG);
            assert.ok((await menuLeft(page)).includes('hb-history'), '🕘 « Dans ⋯ » : dans le menu');
            const c = await cfg(page); assert.ok(c.inMenu.includes('bookmark') && c.inMenu.includes('history') && c.v === 2);
            await closeDlg(page);
            const m = await menuLabels(page);
            assert.ok(m.some(x => /🔖/.test(x)), '🔖 dans le vrai menu : ' + m.join(' | '));
            // le clic depuis le menu : la même action que le bouton (le bouton caché est pressé)
            const was = await page.$eval('[data-toggle-bookmark]', e => e.outerHTML);
            await page.click('#workspace .person-hero-actions [data-fsec-hero-more]'); await page.waitForSelector('.ui-actmenu');
            await page.locator('.ui-actmenu button', {hasText: '🔖'}).first().click(); await page.waitForTimeout(1200);
            const now = await page.$eval('#workspace [data-toggle-bookmark]', e => e.outerHTML).catch(() => '');
            assert.notEqual(now, was, 'le signet a changé');
        });
        await t('l’ordre de la liste : dans la rangée et dans le menu ⋯', async () => {
            await openDlg(page);
            // 🕘 (Dans ⋯) monte au-dessus de 🔖 (Dans ⋯) : l'ordre du menu suit
            let L = await menuLeft(page); assert.ok(L.indexOf('hb-bookmark') < L.indexOf('hb-history'), 'au départ : 🔖 avant 🕘 ' + L.join(','));
            for (let i = 0; i < 6; i++) { await page.$eval(`${DLG} [data-order-key="history"] [data-hh-move="-1"]`, b => b.click()); await page.waitForTimeout(120); }
            await page.waitForTimeout(600);
            const R = (await rows(page, DLG)).map(x => x.k); assert.ok(R.indexOf('history') < R.indexOf('bookmark'), 'dans la liste');
            L = await menuLeft(page); assert.ok(L.indexOf('hb-history') < L.indexOf('hb-bookmark'), 'dans le menu : 🕘 avant 🔖 ' + L.join(','));
            // une action du menu (Dans ⋯) montée au-dessus des boutons de base : en tête du menu
            const firstMenu = R.find(k => k.startsWith('m_') && k !== metiers && !['m_head-buttons'].includes(k));
            const i0 = (await rows(page, DLG)).findIndex(x => x.k === firstMenu);
            for (let i = 0; i < i0; i++) { await page.$eval(`${DLG} [data-order-key="${firstMenu}"] [data-hh-move="-1"]`, b => b.click()); await page.waitForTimeout(80); }
            await page.waitForTimeout(600);
            L = (await menuLeft(page)).filter(x => x !== '-'); assert.equal(L[0], firstMenu.slice(2), 'en tête du menu : ' + L.join(','));
            // la rangée : « Arbre des métiers » (Bouton) monté en premier → premier bouton de l'en-tête
            const j0 = (await rows(page, DLG)).findIndex(x => x.k === metiers);
            for (let i = 0; i < j0; i++) { await page.$eval(`${DLG} [data-order-key="${metiers}"] [data-hh-move="-1"]`, b => b.click()); await page.waitForTimeout(80); }
            await page.waitForTimeout(600);
            const H = await heroBtns(page); assert.equal(H[0], metiers, 'premier bouton : ' + H.join(' '));
            const want = (await rows(page, DLG)).filter(x => x.st === 'button' && x.k !== 'profils' && x.k !== 'obs').map(x => x.k).filter(k => H.includes(k));
            assert.deepEqual(H.filter(k => want.includes(k)), want, 'la rangée suit la liste');
        });
        await t('↶ Annuler (dans la fenêtre) remet le réglage d’avant, sur la fiche aussi', async () => {
            await setSt(page, 'export', 'hidden', DLG);
            assert.ok(!(await heroBtns(page)).includes('export'));
            const toast = page.locator('.toast', {hasText: 'Boutons de l’en-tête'}).last();
            await toast.locator('button', {hasText: 'Annuler'}).click(); await page.waitForTimeout(900);
            assert.ok(!(await cfg(page)).hidden.includes('export'), 'plus caché');
            assert.equal((await rows(page, DLG)).find(x => x.k === 'export').st, 'button', 'la fenêtre suit');
            assert.ok((await heroBtns(page)).includes('export'), 'la fiche suit');
        });
        await t('clavier : ← → change l’état de la ligne', async () => {
            await page.focus(`${DLG} [data-order-key="write"] [data-hh-st].is-active`);
            await page.keyboard.press('ArrowRight'); await page.waitForTimeout(700);
            assert.equal((await rows(page, DLG)).find(x => x.k === 'write').st, 'menu');
            assert.equal(await page.evaluate(() => document.activeElement?.dataset.hhSt), 'menu', 'le focus suit');
            assert.ok((await cfg(page)).inMenu.includes('write'));
            await page.keyboard.press('ArrowLeft'); await page.waitForTimeout(700);
            assert.ok(!(await cfg(page)).inMenu.includes('write'));
        });
        await t('« ↺ Comme au départ » : les boutons comme au départ, la fiche aussi', async () => {
            await page.click('dialog.lc-hh-modal [data-ui-reset]'); await page.waitForTimeout(900);
            const c = await cfg(page) || {};
            for (const k of ['order', 'hidden', 'inMenu', 'on', 'off']) assert.equal(c[k], undefined, k + ' effacé');
            assert.deepEqual(await heroBtns(page), before, 'l’en-tête comme au départ');
            assert.equal((await rows(page, DLG)).find(x => x.k === metiers).st, 'menu');
        });
        await t('« Plus de réglages de l’en-tête (Réglages) » : le cadre « Ordre et visibilité des boutons », défilé et mis en évidence', async () => {
            await page.click('dialog.lc-hh-modal [data-hh-settings]');
            await page.waitForSelector('#lc-hh-buttons #lc-hh-order .order-row', {timeout: 15000}); await page.waitForTimeout(250);
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.maintenanceTab), 'design_sheets');
            assert.ok(await page.$('#lc-hh-buttons.fsec-spot'), 'mis en évidence');
            await page.waitForTimeout(900);
            const r = await page.$eval('#lc-hh-buttons', e => { const b = e.getBoundingClientRect(); return {top: b.top, h: innerHeight}; });
            assert.ok(r.top >= -5 && r.top < r.h * 0.5, 'en haut de l’écran : ' + JSON.stringify(r));
            assert.match(await page.$eval('#lc-hh-buttons h3', e => e.textContent), /Ordre et visibilité des boutons/);
        });
        await t('un ancien réglage (sans v : 🖨 et 🔖 décochés, une action cochée) est relu correctement', async () => {
            await page.evaluate(([k, m]) => localStorage.setItem(k, JSON.stringify({frame: 'show', order: [], hidden: ['print', 'bookmark'], lay: 'r2', pf: 'button', on: [m], names: {}})), [KEY, metiers]);
            await page.reload(); await page.waitForTimeout(2000); await toPerson(page, 1);
            const H = await heroBtns(page);
            assert.ok(!H.includes('print') && !H.includes('bookmark'), '🖨 et 🔖 pas en bouton');
            assert.ok(H.includes(metiers), 'l’action cochée reste un bouton');
            const L = await menuLeft(page);
            assert.ok(L.includes('print'), '🖨 décoché autrefois : dans le menu ⋯, comme avant');
            assert.ok(!L.includes('hb-bookmark'), '🔖 décoché autrefois : toujours caché');
            await openDlg(page);
            const R = await rows(page, DLG);
            assert.equal(R.find(x => x.k === 'print').st, 'menu'); assert.equal(R.find(x => x.k === 'bookmark').st, 'hidden'); assert.equal(R.find(x => x.k === metiers).st, 'button');
            await closeDlg(page);
            await page.evaluate(k => localStorage.removeItem(k), KEY);
        });
        await t('390 px en sombre : la fenêtre tient dans l’écran, les trois états lisibles', async () => {
            const ph = await browser.newPage({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            ph.on('pageerror', e => errs.push(`390px sombre : ${e.message}`)); ph.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errs.push(`390px sombre console : ${m.text()}`); });
            await ph.goto(base, {waitUntil: 'load', timeout: 90000}); await ph.waitForTimeout(2000);
            await ph.evaluate(() => { localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); window.LCNDA_APP.applyDesign?.(); });
            await toPerson(ph, 1);
            assert.equal(await ph.evaluate(() => document.documentElement.dataset.theme), 'dark', 'mode sombre');
            await openDlg(ph);
            const m = await ph.evaluate(() => { const d = document.querySelector('dialog.lc-hh-modal'), W = document.documentElement.clientWidth;
                const segs = [...d.querySelectorAll('.lc-hh-seg')].map(s => s.getBoundingClientRect());
                const act = d.querySelector('.lc-hh-seg .is-active'), idle = d.querySelector('.lc-hh-seg button:not(.is-active):not(:disabled)');
                return {W, over: Math.max(...[...d.querySelectorAll('.order-row, .order-row *')].map(e => e.getBoundingClientRect().right)) - W, dlgOver: d.scrollWidth - d.clientWidth, segRight: Math.max(...segs.map(r => r.right)),
                    act: getComputedStyle(act).backgroundColor, idle: getComputedStyle(idle).backgroundColor, idleInk: getComputedStyle(idle).color}; });
            assert.ok(m.over <= 1 && m.dlgOver <= 1 && m.segRight <= m.W, 'rien ne déborde : ' + JSON.stringify(m));
            assert.notEqual(m.act, m.idle, 'l’état choisi se voit');
            const lum = c => { const [r, g, b] = (c.match(/\d+/g) || [255, 255, 255]).map(Number); return (r + g + b) / 3; };
            assert.ok(lum(m.idle) < 110 && lum(m.idleInk) > 140, 'boutons sombres, texte clair : ' + JSON.stringify(m));
            await setSt(ph, 'star', 'menu', DLG);
            assert.ok((await menuLeft(ph)).includes('hb-star'));
            if (shots) await ph.screenshot({path: path.join(shots, 'fenetre-390-sombre.png')});
            await ph.evaluate(k => { localStorage.removeItem(k); localStorage.removeItem('genealogie-design'); }, KEY);
            await ph.close();
        });
        await t('aucune erreur dans la console', () => { assert.deepEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(`${failed ? '✗' : '✓'} boutons de l’en-tête ← menu ⋯ : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})();
