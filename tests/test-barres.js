#!/usr/bin/env node
/* ⚙ Barres d'actions à la carte (assets/js/app-barres.js, UI.bars ; l'en-tête K5 : assets/js/app-pages.js ; règle : docs/REGLES-INTERFACE.md
 *  « Barres d'actions : ⚙ Réorganiser dans ⋯, une ligne sur grand écran, débordement dans ⋯ »).
 *  1. Sans navigateur : le module est chargé après app-pages.js ; chaque barre d'en-tête de page avec un ⋯ a une clé (data-bar-key) :
 *     l'en-tête commun en donne une, les pages principales la leur (fiche, enquete, diagramme, document) ; aucun en-tête écrit à la main
 *     avec un ⋯ sans clé ; la fiche personne a « ⚙ Réorganiser cette barre… » ; les textes passent par barres.tsv.
 *  2. Navigateur (1440 px) : une fiche, en lecture et en organisation : les mêmes boutons à la même place, « ＋ Bloc » en lecture passe en
 *     organisation et ouvre « Ajouter un bloc » ; ⋯ → « ⚙ Réorganiser cette barre… » : ranger au clavier (↑) et en glissant (⠿), « Dans ⋯ »,
 *     « Masqué » (nulle part, mais toujours dans la fenêtre), « ↺ Réinitialiser » — chacun avec « ↶ Annuler » ; gardé après rechargement ;
 *     une seule ligne, ce qui ne tient pas passe dans ⋯ (plus étroit : davantage) ; une enquête : la même barre qu'une fiche (même
 *     ordre, même allure ; ✎ et ⏱ dans ⋯), « ⚙ Réorganiser » ouvre « Boutons du haut » ; d'autres pages (clé auto) ; la fiche personne ; 390 px clair et sombre sans
 *     débordement ; consultation : la barre gardée, sans « ⚙ Réorganiser » ; aucune erreur JavaScript, jamais de dialogue du navigateur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-barres.js */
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
    const jsFiles = fs.readdirSync(path.join(root, 'assets/js')).filter(f => f.endsWith('.js'));
    await t('le module des barres : chargé après l’en-tête commun, avec sa feuille de style', () => {
        const idx = read('index.php');
        const at = f => idx.indexOf(`assets/js/${f}?v=`);
        assert.ok(at('app-barres.js') > at('app-pages.js') && at('app-pages.js') > 0, 'app-barres.js après app-pages.js');
        assert.ok(idx.includes('assets/css/barres.css?v='), 'barres.css');
        const b = read('assets/js/app-barres.js');
        assert.match(b, /UI\.bars = \{/); assert.match(b, /ResizeObserver/); assert.match(b, /autoSaveDialog/); assert.match(b, /data-bar-cfg/);
        assert.match(b, /const KEY = 'genealogie-barres'/); // dans la base et « Réglages enregistrés » (avant : « lcnda-barres », repris une fois)
        assert.match(read('assets/js/app.js'), /'lcnda-barres':'genealogie-barres'/, 'l’ancien nom est repris (SETTING_RENAMES)');
        assert.ok(read('docs/reglages-inventaire.md').includes('`genealogie-barres`') && read('docs/reglages-inventaire.md').includes('`lcnda-barres`'), 'inventaire des réglages');
        assert.ok(read('docs/REGLES-INTERFACE.md').includes('Barres d\'actions : ⚙ Réorganiser dans ⋯, une ligne sur grand écran, débordement dans ⋯'), 'la règle');
    });
    await t('chaque barre d’en-tête de page avec un ⋯ a une clé (data-bar-key)', () => {
        const pages = read('assets/js/app-pages.js');
        assert.match(pages, /B\.autoKey\(head\)/, 'l’en-tête commun donne une clé à toute barre sans clé');
        assert.match(pages, /acts\.setAttribute\('data-bar-key', key\)/);
        assert.match(pages, /data-bar-key="\$\{esc\(o\.barKey\)\}"/, 'UI.pageHeader({barKey})');
        assert.match(read('assets/js/heritage-fiches.js'), /pageHeader\(\{[^\n]*barKey: 'fiche'/);
        assert.match(read('assets/js/app-enquetes.js'), /pageHeader\(\{barKey:'enquete',attrs:'data-bar-own'/);
        assert.match(read('assets/js/heritage-enquete-perso.js'), /row\.setAttribute\('data-bar-key', 'enquete'\); row\.setAttribute\('data-bar-own', ''\); row\._barOpen = openButtonsDialog/);
        assert.match(read('assets/js/app-diagrammes-onglet.js'), /data-dgo-page="view"><header class="page-header" data-bar-key="diagramme">/);
        assert.match(read('assets/js/heritage-onglets-documents.js'), /barKey: 'document'/);
        // un en-tête de page écrit à la main avec son ⋯ (details.ui-ph-more) mais sans clé : à signaler
        const bad = [];
        for (const f of jsFiles) read('assets/js/' + f).split('\n').forEach((l, i) => { if (/class="page-header/.test(l) && /ui-ph-more/.test(l) && !/data-bar-key/.test(l)) bad.push(`${f}:${i + 1}`); });
        assert.deepStrictEqual(bad, [], 'en-têtes avec ⋯ sans data-bar-key');
        // la fiche personne : le même nom dans son ⋯ (la fenêtre « Boutons de l’en-tête »)
        assert.match(read('assets/js/app-sections.js'), /key: 'head-buttons', icon: '⚙', label: 'Réorganiser cette barre…'/);
        assert.match(read('assets/js/app-apparence.js'), /NO_HIDE = 'm_head-buttons'/);
    });
    await t('les textes passent par la traduction (barres.tsv, 8 langues)', () => {
        const tsv = read('assets/i18n/src/barres.tsv').split('\n').filter(Boolean);
        assert.strictEqual(tsv[0], 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        assert.ok(tsv.slice(1).every(l => l.split(' ¦ ').length === 8), 'chaque ligne : 8 langues');
        const en = JSON.parse(read('assets/i18n/en.json'));
        assert.strictEqual(en['Réorganiser cette barre…'], 'Rearrange this bar…');
        for (const s of ['Réorganiser cette barre…', 'BARRE D’ACTIONS', 'Barre d’actions']) assert.ok(read('assets/js/app-barres.js').includes(`T('${s}')`), s);
    });

    /* ═════════ 2. navigateur ═════════ */
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null, phpRuntimeArgs = null;
    try { const ps = require('../electron/php-server.js'); phpPath = ps.findPhp([ps.devBundledPhp()]); phpRuntimeArgs = ps.phpRuntimeArgs; } catch (_) { phpPath = null; }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(fails ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-barres-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased'),('Marie','LACOMBE','female','deceased')");
$fiche = save_topic_sheet($pdo, ['title' => 'Les MAZAUD de Tulle', 'icon' => '📒', 'blocks' => [['type' => 'text', 'title' => 'En bref', 'text' => 'Les DURAND et les VALOMBRE, voisins.']]])['id'];
$pdo->prepare("INSERT INTO investigations(person_id,title,status) VALUES(1,?,'open')")->execute(['Le mariage de Pierre MAZAUD']); $inv = (int) $pdo->lastInsertId();
echo json_encode(['fiche' => $fiche, 'inv' => $inv]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/fiche/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const READY = () => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.fiches?.render && window.LCNDA_UI?.bars && window.LCNDA_EXT?.enqPerso;
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        const watch = pg => {
            pg.on('pageerror', e => errs.push(e.message));
            pg.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); }); // jamais de confirm()
            pg.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        };
        watch(p);
        await p.goto(base); await p.waitForFunction(READY, null, {timeout: 30000});
        const BAR = '#workspace .h-fi-head .ui-ph-actions', DLG = 'dialog.bar-cfg-dlg[open]';
        const openFiche = async (pg = p) => { await pg.evaluate(id => { const A = window.LCNDA_APP; A.state.ficheId = id; A.setModule('fiches'); }, ID.fiche); await pg.waitForSelector(BAR + '[data-bar-key="fiche"] [data-bar-cfg], ' + BAR + '[data-bar-key="fiche"] details.ui-ph-more', {state: 'attached', timeout: 20000}); await sleep(500); };
        const bar = (pg = p, sel = BAR) => pg.evaluate(s => { const r = document.querySelector(s); if (!r) return null; const vis = e => getComputedStyle(e).display !== 'none' && !e.hidden;
            return {key: r.dataset.barKey, row: [...r.children].filter(e => e.dataset.barItem && vis(e)).map(e => e.dataset.barItem), menu: [...r.querySelectorAll(':scope > details.ui-ph-more > .ui-ph-menu > *')].filter(e => e.dataset.barItem && vis(e)).map(e => e.dataset.barItem),
                hidden: [...r.querySelectorAll('[data-bar-hidden]')].map(e => e.dataset.barItem), over: [...r.querySelectorAll('[data-bar-over]')].map(e => e.dataset.barItem),
                lastMenu: r.querySelector(':scope > details.ui-ph-more > .ui-ph-menu')?.lastElementChild?.hasAttribute('data-bar-cfg') || false,
                cfg: !!r.querySelector('[data-bar-cfg]'), tops: [...new Set([...r.children].filter(vis).map(e => Math.round(e.getBoundingClientRect().top + e.getBoundingClientRect().height / 2)))],
                right: Math.max(...[...r.children].filter(vis).map(e => e.getBoundingClientRect().right)), left: Math.min(...[...r.children].filter(vis).map(e => e.getBoundingClientRect().left)),
                headL: r.parentElement.getBoundingClientRect().left, headR: r.parentElement.getBoundingClientRect().right, doc: document.documentElement.scrollWidth - innerWidth}; }, sel);
        const oneLine = b => b.tops.length === 1 || Math.max(...b.tops) - Math.min(...b.tops) <= 6;
        const pickMore = async (pg, sel, re) => { await pg.click(`${sel} > details.ui-ph-more > summary`); await pg.waitForSelector('.ui-actmenu'); await pg.locator('.ui-actmenu button', {hasText: re}).click(); }; // ⋯ : le menu de l'app (K14)
        const openCfg = async (pg = p, sel = BAR) => { await pickMore(pg, sel, 'Réorganiser cette barre'); await pg.waitForSelector(DLG + ' .order-row', {timeout: 10000}); await sleep(200); };
        const closeCfg = async (pg = p) => { if (await pg.$(DLG)) await pg.evaluate(() => document.querySelector('dialog.bar-cfg-dlg[open]')?.close()); await sleep(300); };
        const rows = (pg = p) => pg.$$eval(DLG + ' .order-row[data-order-key]', rs => rs.map(r => ({k: r.dataset.orderKey, st: r.querySelector('[data-hh-st].is-active')?.dataset.hhSt, name: r.querySelector('b')?.textContent.trim()})));
        const setSt = async (id, st, pg = p) => { await pg.click(`${DLG} .order-row[data-order-key="${id}"] [data-hh-st="${st}"]`); await sleep(500); };
        const toastUndo = async (re, pg = p) => { await pg.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await pg.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(800); };
        const clearToasts = () => p.evaluate(() => document.querySelectorAll('.ui-toast').forEach(x => x.remove()));
        const prefs = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-barres') || '{}'));

        let readRow = [];
        await t('une fiche en lecture : une seule ligne « ✏️ Organiser · ＋ Bloc · ⤓ Exporter ▾ · 🖨 Imprimer · ⋯ · ⭐ », « ⚙ Réorganiser » au bout du ⋯', async () => {
            await p.evaluate(() => localStorage.removeItem('genealogie-barres'));
            await openFiche();
            const b = await bar();
            assert.strictEqual(b.key, 'fiche');
            readRow = b.row; assert.deepStrictEqual(b.row, ['mode', 'add', 'export', 'print'], JSON.stringify(b));
            assert.ok(b.menu.includes('fi-props') && b.menu.includes('fi-delete'), 'le reste dans ⋯');
            assert.ok(b.lastMenu, '« ⚙ Réorganiser cette barre… » au bout du ⋯');
            assert.ok(oneLine(b), 'une seule ligne : ' + JSON.stringify(b.tops));
            assert.ok(b.right <= b.headR + 1 && b.left >= b.headL - 1 && b.doc <= 0, 'dans l’en-tête');
            assert.ok(await p.$(`${BAR} > .h-sc-star`), '⭐ au bout de la ligne');
        });
        await t('en organisation : les mêmes boutons, à la même place (une seule clé « fiche »)', async () => {
            await p.click(`${BAR} [data-fi-mode]`); await p.waitForSelector('#workspace .h-fi.is-editing'); await sleep(500);
            const b = await bar();
            assert.deepStrictEqual(b.row, readRow); assert.strictEqual(b.key, 'fiche'); assert.ok(oneLine(b));
            assert.match(await p.$eval(`${BAR} [data-fi-mode]`, e => e.textContent), /Terminé/);
            await p.click(`${BAR} [data-fi-mode]`); await p.waitForSelector('#workspace .h-fi:not(.is-editing)'); await sleep(400);
        });
        await t('« ＋ Bloc » en lecture : passe en organisation et ouvre « Ajouter un bloc »', async () => {
            await p.click(`${BAR} [data-fi-add]`);
            await p.waitForSelector('#workspace .h-fi.is-editing', {timeout: 10000});
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] h2')].some(h => /Ajouter un bloc/.test(h.textContent)), null, {timeout: 10000});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
            await p.click(`${BAR} [data-fi-mode]`); await p.waitForSelector('#workspace .h-fi:not(.is-editing)'); await sleep(400);
        });
        await t('⚙ Réorganiser cette barre… : la fenêtre liste chaque bouton, trois états (Affiché, Dans ⋯, Masqué)', async () => {
            await openCfg();
            const R = await rows();
            assert.deepStrictEqual(R.slice(0, 4).map(r => r.k), ['mode', 'add', 'export', 'print']);
            assert.ok(R.slice(0, 4).every(r => r.st === 'button') && R.find(r => r.k === 'fi-delete').st === 'menu', JSON.stringify(R));
            assert.deepStrictEqual(await p.$$eval(`${DLG} .order-row:first-child [data-hh-st]`, bs => bs.map(b => b.textContent.trim())), ['Affiché', 'Dans ⋯', 'Masqué']);
            assert.ok(!R.some(r => /Réorganiser/.test(r.name || '')), '⚙ Réorganiser n’est pas dans la liste (jamais caché)');
            assert.ok(await p.$(`${DLG} [data-bar-reset]`), '↺ Réinitialiser');
            assert.ok(await p.$(`${DLG} .order-grip[draggable="true"]`) && await p.$(`${DLG} [data-hh-move="-1"]`), '⠿ et ↑ / ↓');
        });
        await t('au clavier (bouton ↑, puis Alt + ↓ sur ⠿) : « 🖨 Imprimer » avant « ⤓ Exporter » dans la barre ; ↶ Annuler le remet', async () => {
            await clearToasts();
            assert.ok(await p.isVisible(`${DLG} .order-row[data-order-key="print"] [data-hh-move="-1"]`), 'les boutons ↑ / ↓ se voient');
            await p.focus(`${DLG} .order-row[data-order-key="print"] [data-hh-move="-1"]`); await p.keyboard.press('Enter'); await sleep(600);
            assert.deepStrictEqual((await bar()).row, ['mode', 'add', 'print', 'export']);
            assert.deepStrictEqual((await rows()).slice(0, 4).map(r => r.k), ['mode', 'add', 'print', 'export']);
            await toastUndo('Barre d’actions');
            assert.deepStrictEqual((await bar()).row, ['mode', 'add', 'export', 'print'], '↶');
            assert.deepStrictEqual((await rows()).slice(0, 4).map(r => r.k), ['mode', 'add', 'export', 'print'], 'la fenêtre suit');
            // Alt + ↓ sur la poignée ⠿ (la règle des listes à ranger de l'app)
            await clearToasts();
            await p.focus(`${DLG} .order-row[data-order-key="mode"] .order-grip`); await p.keyboard.press('Alt+ArrowDown'); await sleep(700);
            assert.deepStrictEqual((await bar()).row.slice(0, 2), ['add', 'mode'], 'Alt + ↓');
            await toastUndo('Barre d’actions');
            assert.deepStrictEqual((await bar()).row, ['mode', 'add', 'export', 'print'], '↶');
        });
        await t('en glissant ⠿ : « ⤓ Exporter » en premier ; ↶ Annuler le remet', async () => {
            await clearToasts();
            await p.dragAndDrop(`${DLG} .order-row[data-order-key="export"] .order-grip`, `${DLG} .order-row[data-order-key="mode"]`, {targetPosition: {x: 30, y: 3}}); await sleep(700);
            assert.strictEqual((await bar()).row[0], 'export', JSON.stringify(await bar()));
            await toastUndo('Barre d’actions');
            assert.deepStrictEqual((await bar()).row, ['mode', 'add', 'export', 'print'], '↶');
        });
        await t('« Dans ⋯ » : « ＋ Bloc » passe dans le menu ; ↶ Annuler le remet dans la barre', async () => {
            await clearToasts();
            await setSt('add', 'menu');
            let b = await bar(); assert.ok(!b.row.includes('add') && b.menu.includes('add'), JSON.stringify(b));
            assert.ok(!await p.$eval(`${BAR} [data-fi-add]`, e => e.classList.contains('button') && e.dataset.barCls === '1'), 'dans ⋯ : un élément du menu');
            await toastUndo('Barre d’actions');
            b = await bar(); assert.ok(b.row.includes('add') && !b.menu.includes('add'));
            // un élément du ⋯ « Affiché » : un vrai bouton dans la barre
            await setSt('fi-copy', 'button'); b = await bar(); assert.ok(b.row.includes('fi-copy'), JSON.stringify(b));
            assert.ok(await p.$eval(`${BAR} [data-fi-copy]`, e => e.classList.contains('button')), 'il a l’air d’un bouton');
            await toastUndo('Barre d’actions'); b = await bar(); assert.ok(b.menu.includes('fi-copy') && !b.row.includes('fi-copy'));
        });
        await t('« Masqué » : « 🖨 Imprimer » n’est plus nulle part, mais reste dans la fenêtre ; ↶ Annuler le remet', async () => {
            await clearToasts();
            await setSt('print', 'hidden');
            let b = await bar(); assert.ok(!b.row.includes('print') && !b.menu.includes('print') && b.hidden.includes('print'), JSON.stringify(b));
            assert.strictEqual(await p.$eval(`${BAR} [data-fi-print]`, e => getComputedStyle(e).display), 'none');
            await p.evaluate(() => document.querySelector('dialog.bar-cfg-dlg[open]').style.visibility = 'hidden'); // (la fenêtre reste ouverte : on regarde le ⋯ derrière)
            await p.evaluate(s => document.querySelector(`${s} > details.ui-ph-more > summary`).click(), BAR); await p.waitForSelector('.ui-actmenu');
            const labels = await p.$$eval('.ui-actmenu button', bs => bs.map(b => b.textContent.trim()));
            assert.ok(!labels.some(l => /Imprimer/.test(l)) && labels.some(l => /Réorganiser/.test(l)), 'pas dans le menu ⋯ : ' + labels.join(' | '));
            await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelector('.ui-actmenu')?.remove()); await p.evaluate(() => document.querySelector('dialog.bar-cfg-dlg[open]').style.visibility = '');
            assert.strictEqual((await rows()).find(r => r.k === 'print').st, 'hidden', 'on le remet ici');
            await toastUndo('Barre d’actions');
            b = await bar(); assert.ok(b.row.includes('print') && !b.hidden.length);
            assert.strictEqual((await rows()).find(r => r.k === 'print').st, 'button');
        });
        await t('↺ Réinitialiser : tout comme au départ ; ↶ Annuler remet les choix', async () => {
            await clearToasts();
            await setSt('print', 'menu'); await setSt('fi-versions', 'button');
            let b = await bar(); assert.ok(b.menu.includes('print') && b.row.includes('fi-versions'));
            await clearToasts();
            await p.click(`${DLG} [data-bar-reset]`); await sleep(600);
            b = await bar(); assert.deepStrictEqual(b.row, ['mode', 'add', 'export', 'print']); assert.ok(!(await prefs()).fiche, 'plus rien de gardé');
            assert.strictEqual((await rows()).find(r => r.k === 'print').st, 'button', 'la fenêtre suit');
            await toastUndo('remis comme au départ');
            b = await bar(); assert.ok(b.menu.includes('print') && b.row.includes('fi-versions'), '↶ ' + JSON.stringify(b));
        });
        await t('gardé après rechargement (sur cet appareil)', async () => {
            await closeCfg();
            assert.strictEqual((await prefs()).fiche.st.print, 'menu');
            await p.reload(); await p.waitForFunction(READY, null, {timeout: 30000}); await openFiche();
            const b = await bar(); assert.ok(b.menu.includes('print') && b.row.includes('fi-versions'), JSON.stringify(b));
            await p.click(`${BAR} [data-fi-mode]`); await p.waitForSelector('#workspace .h-fi.is-editing'); await sleep(400);
            const b2 = await bar(); assert.deepStrictEqual(b2.row, b.row, 'en organisation aussi');
            await p.click(`${BAR} [data-fi-mode]`); await p.waitForSelector('#workspace .h-fi:not(.is-editing)'); await sleep(300);
        });
        await t('une seule ligne : ce qui ne tient pas passe tout seul dans ⋯ (et davantage quand c’est plus étroit)', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-barres', JSON.stringify({fiche: {order: [], st: {'fi-props': 'button', 'fi-cadreall': 'button', 'fi-copy': 'button', 'fi-versions': 'button', 'fi-delete': 'button'}}})));
            await openFiche();
            let b = await bar();
            assert.ok(oneLine(b), 'une ligne : ' + JSON.stringify(b.tops)); assert.ok(b.right <= b.headR + 1 && b.left >= b.headL - 1 && b.doc <= 0, JSON.stringify(b));
            const wide = b.over.length;
            await p.setViewportSize({width: 900, height: 900}); await sleep(900);
            b = await bar();
            assert.ok(b.over.length > wide || (wide === 0 && b.over.length > 0), `plus étroit : davantage dans ⋯ (${wide} → ${b.over.length})`);
            assert.ok(oneLine(b), 'toujours une ligne : ' + JSON.stringify(b.tops)); assert.ok(b.right <= b.headR + 1 && b.left >= b.headL - 1 && b.doc <= 0, JSON.stringify(b));
            assert.deepStrictEqual(b.menu.slice(0, b.over.length), b.over, 'ce qui déborde : en tête du ⋯, dans l’ordre de la barre');
            await p.setViewportSize({width: 1440, height: 900}); await sleep(900);
            b = await bar(); assert.strictEqual(b.over.length, wide, 'de nouveau large : ils reviennent');
            await p.evaluate(() => localStorage.removeItem('genealogie-barres'));
        });
        await t('une enquête : la même barre qu’une fiche (« ✏️ Organiser · ＋ Bloc · ⤓ Exporter ▾ · 🖨 Imprimer · ⋯ · ⭐ », même ordre, même allure) ; ✎ et ⏱ dans ⋯ ; « ⚙ Réorganiser » ouvre « Boutons du haut »', async () => {
            // la barre telle qu'on la voit : le texte de chaque place (⋯, ⭐), et combien de boutons bleus
            const seen = (pg, sel) => pg.evaluate(s => { const r = document.querySelector(s); const vis = e => getComputedStyle(e).display !== 'none' && !e.hidden;
                const kids = [...r.children].filter(vis);
                return {row: kids.map(e => (e.matches('details.ui-ph-more') ? '⋯' : e.matches('.h-sc-star, [data-sc-star]') ? '⭐' : e.textContent.replace(/\s+/g, ' ').trim())), blue: kids.filter(e => e.matches('.button:not(.secondary):not(.h-sc-star)')).length,
                    h: [...new Set(kids.map(e => Math.round(e.getBoundingClientRect().height)))]}; }, sel);
            const keep = await p.evaluate(() => localStorage.getItem('genealogie-barres')); await p.evaluate(() => localStorage.removeItem('genealogie-barres'));
            await openFiche(); const fi = await seen(p, BAR);
            if (keep) await p.evaluate(v => localStorage.setItem('genealogie-barres', v), keep);
            await p.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv);
            await p.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(800);
            const EB = '#workspace .investigation-detail > .page-header > .ui-ph-actions';
            const en = await seen(p, EB);
            assert.deepStrictEqual(fi.row, ['✏️ Organiser', '＋ Bloc', '⤓ Exporter ▾', '🖨 Imprimer', '⋯', '⭐'], 'la fiche : ' + JSON.stringify(fi));
            const PORTE = '📚 Ranger ce qu’on a trouvé'; // l'enquête a ce bouton en plus, juste avant ⋯ (demandé le 24 décembre 2026)
            assert.deepStrictEqual(en.row, [...fi.row.slice(0, 4), PORTE, ...fi.row.slice(4)], 'l’enquête : le même ordre que la fiche, avec 📚 avant ⋯');
            assert.deepStrictEqual([en.blue, fi.blue], [0, 0], 'aucun bouton bleu');
            assert.deepStrictEqual(en.h, fi.h, 'la même hauteur de boutons');
            const m = await p.evaluate(s => { const r = document.querySelector(s), menu = r.querySelector(':scope > details.ui-ph-more > .ui-ph-menu');
                return {key: r.dataset.barKey, own: r.hasAttribute('data-bar-own'), edit: !!menu.querySelector(':scope > #edit-investigation'), ch: !!menu.querySelector(':scope > [data-enq-chrono]'), first: [...menu.children].slice(0, 2).map(e => e.dataset.enqHk), last: menu.lastElementChild.hasAttribute('data-bar-cfg'), second: !!document.querySelector('.investigation-detail > .enq-meta-bar'), doc: document.documentElement.scrollWidth - innerWidth}; }, EB);
            assert.deepStrictEqual(m, {key: 'enquete', own: true, edit: true, ch: true, first: ['edit', 'chrono'], last: true, second: false, doc: 0}, JSON.stringify(m));
            await pickMore(p, EB, 'Réorganiser cette barre');
            await p.waitForFunction(() => [...document.querySelectorAll('dialog[open] h2')].some(h => /Boutons du haut/.test(h.textContent)), null, {timeout: 10000});
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
            // plus étroit : ce qui ne tient pas passe dans son ⋯, la ligne reste dans l'en-tête
            await p.setViewportSize({width: 900, height: 900}); await sleep(900);
            const n = await p.evaluate(s => { const r = document.querySelector(s); const vis = [...r.children].filter(e => getComputedStyle(e).display !== 'none' && !e.hidden); const hr = r.parentElement.getBoundingClientRect();
                return {over: r.querySelectorAll('[data-bar-over]').length, left: Math.min(...vis.map(e => e.getBoundingClientRect().left)) - hr.left, right: hr.right - Math.max(...vis.map(e => e.getBoundingClientRect().right))}; }, EB);
            assert.ok(n.left >= -1 && n.right >= -1, 'rien ne sort de l’en-tête : ' + JSON.stringify(n));
            await p.setViewportSize({width: 1440, height: 900}); await sleep(600);
        });
        await t('d’autres pages : chaque ⋯ d’en-tête a une clé et « ⚙ Réorganiser cette barre… » (clé auto)', async () => {
            const seen = [];
            for (const mod of ['chronologie', 'fiches', 'enquetes', 'listes', 'dashboard']) {
                await p.evaluate(m => { const A = window.LCNDA_APP; if (m === 'fiches') A.state.ficheId = 0; if (m === 'enquetes') A.state.currentInvestigationId = 0; A.setModule(m); }, mod);
                await sleep(1500);
                const r = await p.evaluate(() => [...document.querySelectorAll('#workspace .page-header details.ui-ph-more')].map(d => ({key: d.closest('[data-bar-key]')?.dataset.barKey || '', cfg: !!d.querySelector('.ui-ph-menu > [data-bar-cfg]')})));
                r.forEach(x => { seen.push(`${mod}:${x.key}`); assert.ok(x.key, `${mod} : un ⋯ sans data-bar-key`); assert.ok(x.cfg, `${mod} : ⋯ sans « ⚙ Réorganiser »`); });
            }
            assert.ok(seen.some(s => /:auto:/.test(s)), 'au moins une clé auto : ' + seen.join(', '));
        });
        await t('la fiche personne : ⋯ → « ⚙ Réorganiser cette barre… » ouvre « Boutons de l’en-tête »', async () => {
            await p.evaluate(() => window.LCNDA_APP.openPerson ? window.LCNDA_APP.openPerson(1) : (window.LCNDA_APP.state.currentPersonId = 1, window.LCNDA_APP.setModule('personnes')));
            await p.waitForSelector('#workspace .person-hero-actions [data-fsec-hero-more]', {timeout: 20000}); await sleep(500);
            await p.click('#workspace .person-hero-actions [data-fsec-hero-more]'); await p.waitForSelector('.ui-actmenu');
            await p.locator('.ui-actmenu button', {hasText: 'Réorganiser cette barre'}).click();
            await p.waitForSelector('dialog.lc-hh-modal[open] .order-row', {timeout: 10000});
            assert.ok(await p.$('dialog.lc-hh-modal[open] [data-order-key="m_head-buttons"] [data-hh-st="hidden"][disabled]'), '« ⚙ Réorganiser » ne peut pas être caché');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await sleep(300);
        });
        await t('390 px, clair et sombre : la barre passe à la ligne, rien ne déborde (la fenêtre non plus)', async () => {
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); watch(q);
                await q.goto(base); await q.waitForFunction(READY, null, {timeout: 30000});
                await q.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                await openFiche(q);
                const b = await bar(q);
                assert.ok(b.doc <= 0 && b.right <= 391 && b.left >= -1, `${theme} : ${JSON.stringify(b)}`);
                // chaque place : son texte, sa ligne (0, 1…), et si elle tient dans l'écran — l'enquête passe à la ligne comme la fiche
                const lines = sel => q.evaluate(s => { const r = document.querySelector(s); const kids = [...r.children].filter(e => getComputedStyle(e).display !== 'none' && !e.hidden);
                    const tops = [...new Set(kids.map(e => Math.round(e.getBoundingClientRect().top)))].sort((x, y) => x - y);
                    return {row: kids.map(e => [e.matches('details.ui-ph-more') ? '⋯' : e.matches('.h-sc-star, [data-sc-star]') ? '⭐' : e.textContent.replace(/\s+/g, ' ').trim(), tops.findIndex(t => Math.abs(t - Math.round(e.getBoundingClientRect().top)) <= 6)]),
                        out: kids.filter(e => { const x = e.getBoundingClientRect(); return x.right > innerWidth + 1 || x.left < -1; }).length, doc: document.documentElement.scrollWidth - innerWidth}; }, sel);
                const fl = await lines(BAR);
                await q.evaluate(i => { const A = window.LCNDA_APP; A.state.enquetesTab = 'enquetes'; A.state.currentInvestigationId = i; A.state.investigationFolderId = 0; A.setModule('enquetes'); }, ID.inv);
                await q.waitForSelector('.investigation-detail [data-enq-grid]', {timeout: 20000}); await sleep(800);
                const el = await lines('#workspace .investigation-detail > .page-header > .ui-ph-actions');
                const noms = r => r.row.map(x => x[0]), PORTE = '📚 Ranger ce qu’on a trouvé'; // le même ordre que la fiche, avec 📚 avant ⋯ : une ligne de plus au téléphone, pas davantage
                assert.deepStrictEqual([noms(el), el.row.slice(0, 4), el.out, el.doc], [[...noms(fl).slice(0, 4), PORTE, ...noms(fl).slice(4)], fl.row.slice(0, 4), fl.out, fl.doc], `${theme} : l’enquête à 390 px comme la fiche ${JSON.stringify([el, fl])}`);
                assert.ok(Math.max(...el.row.map(x => x[1])) <= Math.max(...fl.row.map(x => x[1])) + 1, `${theme} : une ligne de plus au téléphone, pas davantage`);
                assert.ok(!el.out && el.doc <= 0, `${theme} : rien ne déborde`);
                await openFiche(q);
                await openCfg(q);
                const over = await q.evaluate(() => ({doc: document.documentElement.scrollWidth - innerWidth, bad: [...document.querySelectorAll('dialog.bar-cfg-dlg[open] *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).slice(0, 5).map(e => e.className || e.tagName)}));
                assert.ok(over.doc <= 0 && !over.bad.length, `${theme} : la fenêtre déborde ${JSON.stringify(over)}`);
                if (theme === 'dark') { const bg = await q.$eval('dialog.bar-cfg-dlg[open]', e => getComputedStyle(e).backgroundColor); assert.ok(!/255, 255, 255/.test(bg), 'fenêtre sombre : ' + bg); }
                await c2.close();
            }
        });
        await t('consultation : la barre telle qu’elle a été rangée, sans « ⚙ Réorganiser »', async () => {
            await p.evaluate(() => localStorage.setItem('genealogie-barres', JSON.stringify({fiche: {order: ['print', 'export'], st: {print: 'button'}}})));
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.fiches?.render && window.LCNDA_UI?.bars, null, {timeout: 30000});
                await p.evaluate(id => { const A = window.LCNDA_APP; A.state.ficheId = id; A.setModule('fiches'); }, ID.fiche);
                await p.waitForSelector(BAR, {timeout: 20000}); await sleep(800);
                const b = await bar();
                assert.ok(!b.cfg && !await p.$('#workspace [data-bar-cfg]'), 'pas de « ⚙ Réorganiser »');
                assert.deepStrictEqual(b.row.slice(0, 2), ['print', 'export'], 'le rangement gardé : ' + JSON.stringify(b));
                assert.ok(!b.row.includes('add') && !b.row.includes('mode'), 'rien à modifier');
            } finally { kioskOn(false); }
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && !document.body.classList.contains('is-kiosk'), null, {timeout: 30000});
            await p.evaluate(() => localStorage.removeItem('genealogie-barres'));
        });
        await t('aucune erreur JavaScript, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
