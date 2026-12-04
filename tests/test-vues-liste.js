#!/usr/bin/env node
/* ☰ Liste | ▦ Fiches sur six pages (UI.listTableHtml / UI.listTableSort, assets/js/app-ui.js ; assets/css/ui.css « ☰ Liste ») :
 *  🔍 Enquêtes et 🔦 Battues (assets/js/app-enquetes.js), 📷 Enquêtes photo (app-enquetes-six.js), 📚 Atelier de recherche (heritage-research.js),
 *  📒 Mes fiches et ⭐ Mes modèles (heritage-fiches.js), 🧩 Tableaux (heritage-boards.js).
 *  - le choix « Liste | Fiches » est dans la colonne de gauche, et retenu après rechargement (lcnda-listbar / lcnda-view, comme les autres listes) ;
 *  - en liste : un tableau (vignette, nom qui ouvre, colonnes, ⋯ comme sur la fiche) ; un clic sur un titre de colonne range
 *    (le nom et la date choisissent le tri de « Trier » quand la page en a un) ; les autres colonnes rangent à l'écran, retenu ;
 *  - à 390 px en thème sombre : le nom et une ligne grise, rien ne déborde ; consultation : pas de ⋯ ni de modèles ; aucune erreur JS.
 *   node tests/test-vues-liste.js        (SHOT=dossier : captures d'écran)
 */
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
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SHOT = process.env.SHOT || '';

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-vues-liste-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    ['p1', 'p2', 'p3'].forEach(n => fs.writeFileSync(path.join(tmp, 'media', n + '.png'), png));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $g]); return (int) $pdo->lastInsertId(); };
$a = $per('Pierre', 'MAZAUD', 'male'); $b = $per('Marie', 'LACOMBE', 'female'); $c = $per('Louis', 'DURAND', 'male');
$inv = function ($pid, $title, $st, $date) use ($pdo) { $pdo->prepare("INSERT INTO investigations(person_id,title,status,question,created_at) VALUES(?,?,?,?,?)")->execute([$pid, $title, $st, 'Où et quand ?', $date]); return (int) $pdo->lastInsertId(); };
$i1 = $inv($a, 'Baptême de Pierre MAZAUD', 'open', '2026-03-01 10:00:00'); $i2 = $inv($b, 'Contrat de Marie LACOMBE', 'paused', '2026-01-01 10:00:00'); $i3 = $inv($c, 'Armée de Louis DURAND', 'closed', '2026-02-01 10:00:00');
$m = []; foreach (['p1' => 'Noce à VALOMBRE', 'p2' => 'Classe de 1920', 'p3' => 'Moulin'] as $f => $t) { $pdo->prepare("INSERT INTO media(title,filename,media_type) VALUES(?,?,'image')")->execute([$t, "$f.png"]); $m[] = (int) $pdo->lastInsertId(); }
$pdo->prepare('INSERT INTO commune_contours(insee_code,name,geometry_json,min_lon,min_lat,max_lon,max_lat) VALUES(?,?,?,?,?,?,?)')->execute(['19272', 'Tulle', json_encode(['type' => 'Polygon', 'coordinates' => [[[1.7, 45.2], [1.8, 45.2], [1.8, 45.3], [1.7, 45.3], [1.7, 45.2]]]]), 1.7, 45.2, 1.8, 45.3]);
foreach ([['Naissance de Pierre MAZAUD', 'naissance', 'open', '2026-03-01 10:00:00', 0], ['Mariage de Marie LACOMBE', 'mariage', 'paused', '2026-01-01 10:00:00', 2], ['Décès de Louis DURAND', 'deces', 'closed', '2026-02-01 10:00:00', 1]] as [$t, $ty, $st, $d, $n]) {
    $pdo->prepare("INSERT INTO battues(title,target_type,start_insee_code,max_level,status,created_at) VALUES(?,?,'19272',1,?,?)")->execute([$t, $ty, $st, $d]); $bid = (int) $pdo->lastInsertId();
    for ($k = 0; $k < $n; $k++) $pdo->prepare("INSERT INTO battue_search_items(battue_id,insee_code,record_type,period,status) VALUES(?,?,?,?,?)")->execute([$bid, '19272', $ty, '1850-1860', 'todo']); }
echo json_encode(compact('a', 'b', 'c', 'i1', 'i2', 'i3', 'm'));`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"i1"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        await ctx.addInitScript(() => { try { if (!sessionStorage.getItem('t-init')) { sessionStorage.setItem('t-init', '1'); localStorage.setItem('genealogie-menu-fiches', '1'); localStorage.setItem('genealogie-menu-hidden', '[]'); } } catch (_) {} });
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_PARTS?.renderInvestigations && window.LCNDA_EXT?.enqSix && window.LCNDA_EXT?.atelier && window.LCNDA_EXT?.fiches && window.LCNDA_UI?.listTableHtml, null, {timeout: 40000});
        await p.goto(base); await ready();
        const post = (a, b) => p.evaluate(async ([x, y]) => { try { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; } catch (e) { return {error: e.message}; } }, [a, b]);
        for (const [i, title] of [[0, 'Noce à VALOMBRE'], [1, 'Classe de 1920 à Tulle'], [2, 'Le moulin des DURAND']]) { const r = await post('ep_write', {op: 'create', media_ids: [ID.m[i]], title}); assert.ok(r.id, JSON.stringify(r)); }
        for (const [title, kind, sub] of [['Les meuniers de VALOMBRE', 'these', 'XVIIIe-XIXe siècles'], ['La famille LACOMBE', 'livre', ''], ['Bataillons de Tulle', 'article', '1914-1918']]) { const r = await post('save_atelier_project', {title, kind, subtitle: sub, status: 'active', folders: [{name: 'Sources'}]}); assert.ok(r.id, JSON.stringify(r)); }
        for (const [title, sub] of [['Le métier de meunier', 'Moulins à eau'], ['Valombre au XIXe siècle', ''], ['Agriculture en Corrèze', 'Seigle et châtaignes']]) { const r = await post('save_topic_sheet', {title, subtitle: sub, icon: '📒', blocks: [{id: 'b1', type: 'text', text: 'Texte'}]}); assert.ok(r.id, JSON.stringify(r)); }
        for (const [title, part, n] of [['Mur de VALOMBRE', 'Piste 1', 2], ['Frise LACOMBE', '', 0], ['Les meuniers MAZAUD', 'Les témoins', 1]]) { const r = await post('save_board', {title, part, data: {items: Array.from({length: n}, (_, i) => ({id: 'n' + i, type: 'note', text: 'Note', x: i * 220, y: 0, w: 200, h: 140}))}}); assert.ok(r.id, JSON.stringify(r)); }
        { const r = await post('save_topic_sheet', {title: 'Modèle village', subtitle: 'Pour chaque commune', icon: '🏘️', template: true, blocks: [{id: 'b1', type: 'text', text: ''}]}); assert.ok(r.id, JSON.stringify(r)); }

        const goEnq = async tab => { await p.evaluate(k => { const A = window.LCNDA_APP; if (A.state.atelier) A.state.atelier.project = 0; Object.assign(A.state, {enquetesTab: k, currentInvestigationId: 0, currentBattueId: 0, currentBoardId: 0, investigationFolderId: 0}); A.setModule('enquetes'); }, tab); await sleep(300); };
        const goFiches = async () => { await p.evaluate(() => { const A = window.LCNDA_APP; A.state.ficheId = 0; A.setModule('fiches'); }); await p.waitForSelector('#workspace .h-fi-index', {timeout: 20000}); await sleep(200); };
        const PAGES = {
            enquetes: {go: () => goEnq('enquetes'), page: '#workspace .enq-list-page', toggle: '#sidebar-content [data-enq-bar] .ui-viewtoggle', names: ['Armée de Louis DURAND', 'Baptême de Pierre MAZAUD', 'Contrat de Marie LACOMBE']},
            photo: {go: () => goEnq('photo'), page: '#workspace .enq-photo-page', toggle: '#sidebar-content [data-enq-bar] .ui-viewtoggle', names: ['Classe de 1920 à Tulle', 'Le moulin des DURAND', 'Noce à VALOMBRE']},
            atelier: {go: () => goEnq('atelier'), page: '#workspace .h-at', toggle: '#sidebar-content [data-at-viewbar] .ui-viewtoggle', names: ['Bataillons de Tulle', 'La famille LACOMBE', 'Les meuniers de VALOMBRE']},
            fiches: {go: goFiches, page: '#workspace .h-fi-index', toggle: '#sidebar-content .ui-listbar .ui-viewtoggle', names: ['Agriculture en Corrèze', 'Le métier de meunier', 'Valombre au XIXe siècle']},
            battue: {go: () => goEnq('battue'), page: '#workspace .battue-page', toggle: '#sidebar-content [data-enq-bar] .ui-viewtoggle', names: ['Décès de Louis DURAND', 'Mariage de Marie LACOMBE', 'Naissance de Pierre MAZAUD']},
            tableaux: {go: () => goEnq('tableaux'), page: '#workspace .h-boards', toggle: '#sidebar-content [data-bd-viewbar] .ui-viewtoggle', names: ['Frise LACOMBE', 'Les meuniers MAZAUD', 'Mur de VALOMBRE']},
        };
        const rowNames = sel => p.$$eval(`${sel} table.ui-ltab:not(.is-models) tbody tr.ui-ltab-row .ui-ltab-title, ${sel} .h-fi-ltab:not(.is-models) tbody tr.ui-ltab-row .ui-ltab-title`, l => [...new Set(l.map(x => (x.querySelector('button') || x).textContent.trim()))]);
        const names = async k => { const sel = PAGES[k].page; await p.waitForSelector(`${sel} table.ui-ltab tbody tr`, {timeout: 20000}); return p.$$eval(`${sel} .ui-ltab-wrap:not(.is-models) tbody tr.ui-ltab-row`, l => l.map(r => { const b = r.querySelector('.ui-ltab-name button.table-link, .ui-ltab-name .ui-ltab-title'); return (b.querySelector?.('button') || b).textContent.replace(/^⭐\s*/, '').trim(); })); };
        const clickHead = async (k, key) => { await p.click(`${PAGES[k].page} .ui-ltab-wrap:not(.is-models) thead [data-sort-key="${key}"]`); await sleep(500); };
        const toList = async k => { await PAGES[k].go(); await p.waitForSelector(`${PAGES[k].toggle} [data-view="list"]`, {timeout: 20000}); await p.click(`${PAGES[k].toggle} [data-view="list"]`); await p.waitForSelector(`${PAGES[k].page} table.ui-ltab`, {timeout: 20000}); await sleep(300); };

        for (const k of Object.keys(PAGES)) {
            await t(`${k} : « Liste | Fiches » dans la colonne ; Liste → un tableau trié par clic sur les titres`, async () => {
                await PAGES[k].go();
                await p.waitForSelector(`${PAGES[k].toggle} [data-view="cards"]`, {timeout: 20000});
                await p.click(`${PAGES[k].toggle} [data-view="cards"]`); await sleep(500);
                assert.strictEqual(await p.$(`${PAGES[k].page} table.ui-ltab`), null, 'en fiches : pas de tableau');
                await toList(k);
                const heads = await p.$$eval(`${PAGES[k].page} .ui-ltab-wrap:not(.is-models) thead th`, l => l.map(x => x.textContent.trim()));
                assert.ok(heads.length >= 4, heads.join('|'));
                const ariaName = () => p.$eval(`${PAGES[k].page} .ui-ltab-wrap:not(.is-models) thead [data-sort-key="name"]`, b => b.closest('th').getAttribute('aria-sort'));
                await clickHead(k, 'name'); if (await ariaName() !== 'ascending') await clickHead(k, 'name');
                const asc = await names(k); assert.deepStrictEqual(asc, PAGES[k].names, 'A → Z');
                await clickHead(k, 'name');
                assert.deepStrictEqual(await names(k), [...PAGES[k].names].reverse(), 'Z → A');
                assert.strictEqual(await p.$eval(`${PAGES[k].page} .ui-ltab-wrap:not(.is-models) thead [data-sort-key="name"]`, b => b.closest('th').getAttribute('aria-sort')), 'descending');
                const sel = await p.$(`#sidebar-content .ui-listbar select`);
                if (sel && k !== 'atelier') assert.match(await sel.evaluate(s => s.value), /alpha_desc|^za$/, 'le titre de colonne choisit le tri de « Trier »');
                // le titre ouvre (bouton au clavier)
                assert.ok(await p.$eval(`${PAGES[k].page} tbody tr.ui-ltab-row .ui-ltab-name button.table-link, ${PAGES[k].page} tbody tr.ui-ltab-row button.ui-ltab-title`, b => b.tagName === 'BUTTON' && b.tabIndex >= 0));
                if (SHOT) { fs.mkdirSync(SHOT, {recursive: true}); await p.screenshot({path: path.join(SHOT, `${k}-1440-liste.png`)}); }
            });
        }

        await t('une colonne sans « Trier » (📚 Atelier : Éléments ; 📷 Images) range à l’écran, et c’est retenu après rechargement', async () => {
            await toList('atelier');
            await post('save_atelier_project', {title: 'Zéro élément', kind: 'autre', status: 'active'});
            await goEnq('atelier'); await p.waitForSelector('#workspace .h-at table.ui-ltab');
            await clickHead('atelier', 'kind');
            const kinds = await p.$$eval('#workspace .h-at tbody tr.ui-ltab-row [data-ltab-col="kind"]', l => l.map(x => x.textContent.trim()));
            assert.deepStrictEqual(kinds, [...kinds].sort((a, b) => a.localeCompare(b, 'fr')), kinds.join());
            await p.reload(); await ready(); await goEnq('atelier'); await p.waitForSelector('#workspace .h-at table.ui-ltab', {timeout: 20000});
            assert.deepStrictEqual(await p.$$eval('#workspace .h-at tbody tr.ui-ltab-row [data-ltab-col="kind"]', l => l.map(x => x.textContent.trim())), kinds, 'le tri est retenu');
            assert.strictEqual(await p.$eval('#workspace .h-at thead [data-sort-key="kind"]', b => b.closest('th').getAttribute('aria-sort')), 'ascending');
            // le projet s'ouvre par son nom
            await p.click('#workspace .h-at tbody tr.ui-ltab-row button.ui-ltab-title');
            await p.waitForFunction(() => Number(window.LCNDA_APP.state.atelier?.project) > 0, null, {timeout: 10000});
            // 🧩 Tableaux (pas de « Trier ») : « Éléments » range à l'écran, retenu ; ⋯ = 🗑 Supprimer (comme la fiche) ; le nom ouvre le tableau
            await toList('tableaux'); await clickHead('tableaux', 'items');
            const its = () => p.$$eval('#workspace .h-boards tbody tr.ui-ltab-row [data-ltab-col="items"]', l => l.map(x => x.textContent.trim()));
            assert.deepStrictEqual(await its(), ['0', '1', '2']);
            assert.deepStrictEqual(await names('tableaux'), ['Frise LACOMBE', 'Les meuniers MAZAUD', 'Mur de VALOMBRE']);
            await p.reload(); await ready(); await goEnq('tableaux'); await p.waitForSelector('#workspace .h-boards table.ui-ltab', {timeout: 20000});
            assert.deepStrictEqual(await its(), ['0', '1', '2'], 'le tri est retenu');
            const acts = await p.$$eval('#workspace .h-boards tbody tr.ui-ltab-row:first-child .ui-ltab-act .ui-ph-menu > *', l => l.map(x => x.textContent.trim()));
            assert.ok(acts.some(x => /Supprimer/.test(x)), acts.join('|'));
            assert.ok(await p.$eval('#workspace .h-boards thead', h => /Rangé dans/.test(h.textContent) && /Partie/.test(h.textContent)));
            await p.click('#workspace .h-boards tbody tr.ui-ltab-row button.ui-ltab-title');
            await p.waitForFunction(() => Number(window.LCNDA_APP.state.currentBoardId) > 0, null, {timeout: 10000});
            // 🔦 Battues : ⋯ comme la fiche (même bouton), colonnes Recherche · État · Annotations
            await goEnq('battue'); await p.waitForSelector('#workspace .battue-page table.ui-ltab', {timeout: 20000});
            assert.ok(await p.$('#workspace .battue-page tbody tr.ui-ltab-row [data-enq-menu^="battue:"]'));
            await clickHead('battue', 'notes');
            assert.deepStrictEqual(await p.$$eval('#workspace .battue-page tbody tr.ui-ltab-row [data-ltab-col="notes"]', l => l.map(x => x.textContent.trim())), ['0', '1', '2']);
            await clickHead('battue', 'name'); if (await p.$eval('#workspace .battue-page thead [data-sort-key="name"]', b => b.closest('th').getAttribute('aria-sort')) !== 'ascending') await clickHead('battue', 'name');
        });

        await t('après rechargement : chaque page revient en liste ; 📷 le tri « Trier » vient du clic de colonne', async () => {
            await p.reload(); await ready();
            for (const k of Object.keys(PAGES)) {
                await PAGES[k].go();
                await p.waitForSelector(`${PAGES[k].page} table.ui-ltab`, {timeout: 20000});
                assert.strictEqual(await p.$eval(`${PAGES[k].toggle} [data-view="list"]`, b => b.classList.contains('is-active') || b.getAttribute('aria-pressed') === 'true'), true, k);
            }
            await goEnq('photo'); await p.waitForSelector('#workspace .enq-photo-page table.ui-ltab');
            assert.deepStrictEqual(await names('photo'), [...PAGES.photo.names].reverse(), 'Z → A gardé (Trier)');
        });

        await t('📷 ⋯ d’une ligne : les mêmes actions que la fiche (Renommer, Supprimer) ; 📒 les modèles aussi en liste ; la recherche range l’accueil', async () => {
            await goEnq('photo'); await p.waitForSelector('#workspace .enq-photo-page table.ui-ltab');
            const acts = await p.$$eval('#workspace .enq-photo-page tbody tr.ui-ltab-row:first-child .ui-ltab-act .ui-ph-menu > *', l => l.map(x => x.textContent.trim()));
            assert.ok(acts.some(x => /Renommer/.test(x)) && acts.some(x => /Supprimer/.test(x)), acts.join('|'));
            await p.click('#workspace .enq-photo-page tbody tr.ui-ltab-row:first-child .ui-ltab-act summary');
            assert.ok(await p.$eval('#workspace .enq-photo-page tbody tr.ui-ltab-row:first-child .ui-ltab-act .ui-ph-menu', m => m.getBoundingClientRect().height > 20));
            await p.keyboard.press('Escape');
            await goFiches();
            assert.ok(await p.$('#workspace .h-fi-index .ui-ltab-wrap.is-models tbody tr.ui-ltab-row'), 'les modèles en liste');
            await p.fill('#sidebar-content .ui-listbar input[type=search]', 'meunier'); await sleep(900);
            assert.deepStrictEqual(await names('fiches'), ['Le métier de meunier']);
            await p.fill('#sidebar-content .ui-listbar input[type=search]', ''); await sleep(900);
        });

        await t('390 px, thème sombre : le nom et une ligne grise, rien ne déborde', async () => {
            // le vrai thème sombre de l'app (genealogie-design), avec les choix « Liste » de la première fenêtre
            const keep = await p.evaluate(() => JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k => /^lcnda-(view|listbar|sort):|^genealogie-menu-|^genealogie-baissait-ui-v2$/.test(k)).map(k => [k, localStorage.getItem(k)]))));
            const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            await c2.addInitScript(j => { try { if (sessionStorage.getItem('t2')) return; sessionStorage.setItem('t2', '1'); Object.entries(JSON.parse(j)).forEach(([k, v]) => localStorage.setItem(k, v)); localStorage.setItem('genealogie-menu-hidden', '[]'); localStorage.setItem('genealogie-design', JSON.stringify({preset: 'dark'})); } catch (_) {} }, keep);
            const p2 = await c2.newPage(); p2.on('pageerror', e => errs.push(e.message));
            await p2.goto(base); await p2.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.enqSix && window.LCNDA_EXT?.atelier && window.LCNDA_EXT?.fiches && window.LCNDA_EXT?.boards && window.LCNDA_UI?.listTableHtml, null, {timeout: 40000});
            const go2 = {
                enquetes: () => p2.evaluate(() => { const A = window.LCNDA_APP; Object.assign(A.state, {enquetesTab: 'enquetes', currentInvestigationId: 0}); A.setModule('enquetes'); }),
                photo: () => p2.evaluate(() => { const A = window.LCNDA_APP; Object.assign(A.state, {enquetesTab: 'photo', currentInvestigationId: 0}); A.setModule('enquetes'); }),
                atelier: () => p2.evaluate(() => { const A = window.LCNDA_APP; if (A.state.atelier) A.state.atelier.project = 0; Object.assign(A.state, {enquetesTab: 'atelier', currentInvestigationId: 0}); A.setModule('enquetes'); }),
                fiches: () => p2.evaluate(() => { const A = window.LCNDA_APP; A.state.ficheId = 0; A.setModule('fiches'); }),
                battue: () => p2.evaluate(() => { const A = window.LCNDA_APP; Object.assign(A.state, {enquetesTab: 'battue', currentInvestigationId: 0, currentBattueId: 0}); A.setModule('enquetes'); }),
                tableaux: () => p2.evaluate(() => { const A = window.LCNDA_APP; Object.assign(A.state, {enquetesTab: 'tableaux', currentInvestigationId: 0, currentBoardId: 0}); A.setModule('enquetes'); }),
            };
            try {
                for (const k of Object.keys(PAGES)) {
                    await go2[k](); await p2.waitForSelector(`${PAGES[k].page} table.ui-ltab tbody tr`, {timeout: 20000}); await sleep(400);
                    const r = await p2.$eval(`${PAGES[k].page} tbody tr.ui-ltab-row`, tr => ({head: getComputedStyle(tr.closest('table').tHead).display, sub: tr.querySelector('.ui-ltab-sub') ? getComputedStyle(tr.querySelector('.ui-ltab-sub')).display : getComputedStyle(tr.querySelector('.ui-ltab-text'), '::after').display,
                        cols: [...tr.querySelectorAll('td.ui-ltab-c')].filter(x => getComputedStyle(x).display !== 'none').length, h: tr.getBoundingClientRect().height}));
                    assert.strictEqual(r.head, 'none', k); assert.strictEqual(r.sub, 'block', k); assert.strictEqual(r.cols, 0, k); assert.ok(r.h < 90, k + ' ' + r.h);
                    const over = await p2.evaluate(sel => [...document.querySelectorAll(`${sel} *`)].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > window.innerWidth + 1 && !e.closest('.ui-ph-menu'); }).map(e => e.className || e.tagName).slice(0, 4), PAGES[k].page);
                    assert.deepStrictEqual(over, [], k);
                    assert.ok(await p2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), k + ' : pas de défilement de côté');
                    const lum = await p2.$eval(`${PAGES[k].page} .ui-ltab-wrap`, e => { const m = getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 3; });
                    assert.ok(lum < 90, k + ' fond sombre : ' + lum);
                    const lumT = await p2.$eval(`${PAGES[k].page} tbody tr.ui-ltab-row .ui-ltab-title`, e => { const m = getComputedStyle(e).color.match(/\d+/g).map(Number); return (m[0] + m[1] + m[2]) / 3; });
                    assert.ok(lumT > 150, k + ' nom lisible : ' + lumT);
                    if (SHOT) { await p2.$eval(`${PAGES[k].page} .ui-ltab-wrap`, e => e.scrollIntoView({block: 'center'})); await sleep(200); await p2.screenshot({path: path.join(SHOT, `${k}-390-sombre.png`)}); }
                }
            } finally { await c2.close(); }
        });

        await t('consultation : en liste comme en fiches — pas de ⋯ Supprimer (📷), pas de modèles (📒)', async () => {
            const kin = await post('kiosk_enter', {password: 'secret-1234'}); assert.ok(!kin.error, JSON.stringify(kin));
            await p.goto(base); await p.waitForFunction(() => document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.enqSix && window.LCNDA_UI?.listTableHtml, null, {timeout: 30000});
            await goEnq('photo'); await p.waitForSelector('#workspace .enq-photo-page table.ui-ltab', {timeout: 20000});
            assert.strictEqual(await p.$('#workspace .enq-photo-page [data-eps-del]'), null);
            assert.strictEqual(await p.$('#workspace .enq-photo-page [data-eps-new]'), null);
            await goFiches(); await p.waitForSelector('#workspace .h-fi-index table.ui-ltab', {timeout: 20000});
            assert.strictEqual(await p.$('#workspace .h-fi-index .is-models'), null);
            // 🧩 en liste comme en fiches : pas de 🗑 ni de ＋ Nouveau tableau
            await goEnq('tableaux'); await p.waitForSelector('#workspace .h-boards table.ui-ltab', {timeout: 20000});
            assert.strictEqual(await p.$('#workspace .h-boards [data-bd-del], #workspace .h-boards [data-bd-new], #new-board'), null);
            await p.click('#sidebar-content [data-bd-viewbar] [data-view="cards"]'); await p.waitForSelector('#workspace .h-boards .h-bd-grid', {timeout: 20000});
            assert.strictEqual(await p.$('#workspace .h-boards [data-bd-del], #workspace .h-boards [data-bd-new]'), null);
            await p.click('#sidebar-content [data-bd-viewbar] [data-view="list"]'); await p.waitForSelector('#workspace .h-boards table.ui-ltab', {timeout: 20000});
            await goEnq('battue'); await p.waitForSelector('#workspace .battue-page table.ui-ltab', {timeout: 20000});
            assert.strictEqual(await p.$('#workspace .battue-page [data-enq-new]'), null);
            await post('kiosk_exit', {password: 'secret-1234'});
        });
        assert.deepStrictEqual(errs, [], 'erreurs JS : ' + errs.join(' | '));
    } catch (e) { fails++; console.log('✗ ' + (e.stack || e)); }
    finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    console.log(fails ? `${fails} échec(s)` : 'tout est bon'); process.exit(fails ? 1 : 0);
})();
