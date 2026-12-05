#!/usr/bin/env node
/* 📁 Dossiers et sous-dossiers de « Mes fiches » (assets/js/heritage-fiches.js ; l'arbre : LCNDA_SIDE_FOLDERS.tree, assets/js/app-side-folders.js ;
 *  serveur : lib/topic_sheets.php — topic_folders_ensure, topic_folders_clean, save_topic_folders, colonne topic_sheets.folder).
 *  1. Serveur : l'arbre nettoyé (ids, noms, parents, boucles), une fiche rangée puis son dossier supprimé revient à la racine ;
 *     en consultation, ranger est refusé.
 *  2. Navigateur : le 3e affichage « 📁 Dossiers » (retenu après rechargement) ; créer un dossier, un sous-dossier (tout ↶ Annuler) ;
 *     renommer (↶) ; ranger une fiche en la glissant sur un dossier (↶) et par « 📁 Ranger dans… » (↶) ; supprimer un dossier : ses fiches
 *     remontent d'un niveau, rien n'est supprimé (↶ remet tout) ; jamais de confirm() ; consultation : on parcourt, rien ne se range ;
 *     390 px clair et sombre sans débordement ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.
 *   node tests/test-fiches-dossiers.js */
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

(async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-fdos-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim().split('\n').pop(); };
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Pierre','MAZAUD','male','deceased')");
$ids = [];
foreach (['mazaud' => 'Les MAZAUD de Tulle', 'lacombe' => 'Les LACOMBE meuniers', 'durand' => 'Les DURAND au village', 'valombre' => 'Le moulin VALOMBRE'] as $k => $title) { $ids[$k] = save_topic_sheet($pdo, ['title' => $title, 'icon' => '📒', 'blocks' => [['type' => 'text', 'title' => 'En bref', 'text' => $title]]])['id']; }
echo json_encode($ids);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/mazaud/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const kioskFile = php('echo kiosk_path();');
    const kioskOn = on => { if (on) fs.writeFileSync(kioskFile, JSON.stringify({hash: 'essai', since: '2026-12-05'})); else fs.rmSync(kioskFile, {force: true}); };

    /* ═════════ 1. serveur ═════════ */
    await t('serveur : l’arbre nettoyé (ids f_…, nom borné, parent inconnu → racine, pas de boucle), le dossier de chaque fiche', async () => {
        const out = JSON.parse(php(String.raw`
$r = save_topic_folders($pdo, ['folders' => [
  ['id' => 'f_a', 'name' => "  Les   métiers\n", 'parent' => ''], ['id' => 'f_b', 'name' => 'Meuniers', 'parent' => 'f_a'], ['id' => 'f_c', 'name' => 'Sous', 'parent' => 'f_b'],
  ['id' => 'f_x', 'name' => 'Boucle 1', 'parent' => 'f_y'], ['id' => 'f_y', 'name' => 'Boucle 2', 'parent' => 'f_x'], ['id' => 'f_z', 'name' => 'Orphelin', 'parent' => 'f_inconnu'],
  ['id' => 'pas bon', 'name' => 'x'], ['id' => 'f_a', 'name' => 'doublon'], ['id' => 'f_long', 'name' => str_repeat('é', 200)]],
  'of' => ['${ID.mazaud}' => 'f_c', '${ID.lacombe}' => 'f_b', '${ID.durand}' => 'f_rien']]);
$list = array_column(topic_sheets_list($pdo), 'folder', 'id');
echo json_encode(['r' => $r, 'list' => $list], JSON_UNESCAPED_UNICODE);`));
        const f = Object.fromEntries(out.r.folders.map(x => [x.id, x]));
        assert.deepStrictEqual(Object.keys(f).sort(), ['f_a', 'f_b', 'f_c', 'f_long', 'f_x', 'f_y', 'f_z']);
        assert.strictEqual(f.f_a.name, 'Les métiers', 'espaces et retours à la ligne nettoyés');
        assert.strictEqual(f.f_c.parent, 'f_b'); assert.strictEqual(f.f_z.parent, null, 'parent inconnu : racine');
        assert.ok(!f.f_x.parent || !f.f_y.parent, 'une boucle est cassée');
        assert.ok([...f.f_long.name].length <= 60, 'nom borné');
        assert.strictEqual(out.list[ID.mazaud], 'f_c'); assert.strictEqual(out.list[ID.lacombe], 'f_b'); assert.strictEqual(out.list[ID.durand], '', 'dossier inconnu : racine');
        // le dossier f_b disparaît : la fiche qui y était revient à la racine
        const out2 = JSON.parse(php(String.raw`save_topic_folders($pdo, ['folders' => [['id' => 'f_a', 'name' => 'Les métiers', 'parent' => '']], 'of' => []]); echo json_encode(array_column(topic_sheets_list($pdo), 'folder', 'id'));`));
        assert.strictEqual(out2[ID.lacombe], ''); assert.strictEqual(out2[ID.mazaud], '');
        php(String.raw`save_topic_folders($pdo, ['folders' => [], 'of' => []]);`);
    });

    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        p.on('dialog', d => { errs.push('dialogue du navigateur : ' + d.message()); d.dismiss().catch(() => {}); }); // jamais de confirm()
        p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) console.log('  [console] ' + m.text().slice(0, 300)); });
        await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_SIDE_FOLDERS?.tree && window.LCNDA_EXT?.fiches?.render, null, {timeout: 30000});
        const api = (x, q = {}) => p.evaluate(([y, z]) => window.LCNDA_APP.api(y, z).catch(e => ({error: e.message})), [x, q]);
        const folders = async () => (await api('topic_folders')).folders;
        const folderOfSheet = async id => ((await api('topic_sheets')).sheets.find(s => s.id === id) || {}).folder;
        const fid = async name => (await folders()).find(f => f.name === name)?.id;
        const openIndex = async () => { await p.evaluate(() => { const A = window.LCNDA_APP; A.state.ficheId = 0; A.setModule('fiches'); }); await p.waitForSelector('#workspace .h-fi-index', {timeout: 20000}); await sleep(300); };
        const ask = async value => { await p.waitForSelector('dialog.ask-text-dialog[open] input'); await p.fill('dialog.ask-text-dialog[open] input', value); await p.click('dialog.ask-text-dialog[open] [data-ask-ok]'); await sleep(700); };
        const toastUndo = async re => { await p.waitForFunction(r => [...document.querySelectorAll('.ui-toast')].some(x => new RegExp(r).test(x.textContent) && x.querySelector('button')), re, {timeout: 10000});
            await p.evaluate(r => [...document.querySelectorAll('.ui-toast')].reverse().find(x => new RegExp(r).test(x.textContent) && x.querySelector('button')).querySelector('button').click(), re); await sleep(1000); };
        const menuPick = async re => { await p.waitForSelector('.ui-actmenu [data-i]'); await p.evaluate(r => [...document.querySelectorAll('.ui-actmenu [data-i]')].find(b => new RegExp(r).test(b.textContent)).click(), re); await sleep(800); };
        const sel = async id => { await p.click(`#workspace [data-fi-fsel="${id}"]`); await sleep(300); };

        await t('📁 Dossiers : le 3e affichage de « Mes fiches », retenu après rechargement', async () => {
            await openIndex();
            await p.waitForSelector('#sidebar-content .ui-viewtoggle [data-view="folders"]', {timeout: 10000});
            assert.deepStrictEqual(await p.$$eval('#sidebar-content .ui-viewtoggle [data-view]', bs => bs.map(b => b.dataset.view)), ['list', 'cards', 'folders']);
            await p.click('#sidebar-content .ui-viewtoggle [data-view="folders"]');
            await p.waitForSelector('#workspace .h-fi-folders .h-fi-ftree', {timeout: 10000});
            assert.strictEqual(await p.evaluate(() => localStorage.getItem('lcnda-view:fiches')), 'folders');
            assert.strictEqual(await p.$$eval('#workspace .h-fi-fcard', x => x.length), 4, 'sans dossier : les 4 fiches');
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.fiches?.render, null, {timeout: 30000});
            await openIndex(); await p.waitForSelector('#workspace .h-fi-folders', {timeout: 10000});
            assert.ok(await p.$('#sidebar-content .ui-viewtoggle [data-view="folders"].is-active'), 'le choix est allumé');
        });

        await t('créer un dossier et un sous-dossier (↶ Annuler retire, ↷ remet), renommer (↶)', async () => {
            await p.click('#workspace [data-fi-fnew]'); await ask('Les métiers');
            assert.ok(await fid('Les métiers'), 'dossier créé');
            await toastUndo('Dossier « Les métiers » créé'); assert.ok(!await fid('Les métiers'), '↶ le retire');
            await p.click('#workspace [data-fi-fnew]'); await ask('Les métiers');
            const a = await fid('Les métiers'); assert.ok(a);
            await p.click(`#workspace [data-fi-fmenu="${a}"]`); await menuPick('Nouveau sous-dossier'); await ask('Meuniers');
            const b = await fid('Meuniers'); assert.ok(b); assert.strictEqual((await folders()).find(f => f.id === b).parent, a, 'sous-dossier');
            await p.click(`#workspace [data-fi-fmenu="${b}"]`); await menuPick('Nouveau sous-dossier'); await ask('Au moulin');
            const c = await fid('Au moulin'); assert.strictEqual((await folders()).find(f => f.id === c).parent, b, 'sous-sous-dossier (profondeur libre)');
            await p.waitForSelector(`#workspace [data-fi-fsel="${c}"]`);
            await p.click(`#workspace [data-fi-fmenu="${b}"]`); await menuPick('Renommer'); await ask('Les meuniers');
            assert.ok(await fid('Les meuniers')); await toastUndo('Dossier renommé'); assert.ok(await fid('Meuniers'), '↶ remet le nom');
            assert.ok(await p.$(`#workspace [data-fi-ftog="${a}"]`), 'un dossier avec des sous-dossiers se replie');
            await p.click(`#workspace [data-fi-ftog="${a}"]`); await sleep(300);
            assert.ok(!await p.$(`#workspace [data-fi-fsel="${b}"]`), 'replié'); await p.click(`#workspace [data-fi-ftog="${a}"]`); await sleep(300);
        });

        await t('ranger une fiche en la glissant sur un dossier (↶), et par « 📁 Ranger dans… » au clavier (↶)', async () => {
            const a = await fid('Les métiers'), b = await fid('Meuniers');
            await sel('');
            await p.dragAndDrop(`#workspace [data-fi-fdrag="${ID.lacombe}"]`, `#workspace .h-fi-ftree [data-fi-fdrop="${b}"]`);
            await sleep(1200);
            assert.strictEqual(await folderOfSheet(ID.lacombe), b, 'glissée dans « Meuniers »');
            assert.match(await p.$eval(`#workspace .h-fi-ftree [data-fi-fdrop="${a}"] .h-fi-fn`, e => e.textContent), /^1$/, 'le compte du dossier parent inclut ses sous-dossiers');
            await toastUndo('rangé dans'); assert.strictEqual(await folderOfSheet(ID.lacombe), '', '↶ la remet à la racine');
            await p.dragAndDrop(`#workspace [data-fi-fdrag="${ID.lacombe}"]`, `#workspace .h-fi-ftree [data-fi-fdrop="${b}"]`); await sleep(1200);
            assert.strictEqual(await folderOfSheet(ID.lacombe), b);
            // au clavier : le bouton « 📁 Ranger dans… », puis le menu
            await p.focus(`#workspace [data-fi-frange="${ID.mazaud}"]`); await p.keyboard.press('Enter');
            await menuPick('Les métiers'); assert.strictEqual(await folderOfSheet(ID.mazaud), a, 'rangée par le menu');
            await toastUndo('rangé dans'); assert.strictEqual(await folderOfSheet(ID.mazaud), '');
            await p.click(`#workspace [data-fi-frange="${ID.mazaud}"]`); await menuPick('Les métiers'); assert.strictEqual(await folderOfSheet(ID.mazaud), a);
            await sel(a);
            assert.deepStrictEqual(await p.$$eval('#workspace .h-fi-fmain .h-fi-fcard [data-fi-open] strong', x => x.map(e => e.textContent.trim())), ['📒 Les MAZAUD de Tulle'], 'à droite : les fiches du dossier choisi');
            assert.ok(await p.$(`#workspace .h-fi-fsubs [data-fi-fsel="${b}"]`), 'ses sous-dossiers en haut');
        });

        await t('☰ Liste dans un dossier (retenu) ; les dossiers aussi dans la colonne de gauche (repliables, un clic ouvre le dossier)', async () => {
            const a = await fid('Les métiers'), b = await fid('Meuniers');
            await sel(a);
            await p.click('#workspace [data-fi-flook="list"]'); await sleep(300);
            assert.deepStrictEqual(await p.$$eval('#workspace .h-fi-flist .h-fi-flrow', x => x.map(e => (e.classList.contains('is-folder') ? 'D:' : '') + e.querySelector('strong').textContent.trim())), ['D:Meuniers', 'Les MAZAUD de Tulle'], 'liste : les sous-dossiers puis les fiches');
            assert.ok(await p.$(`#workspace .h-fi-flist .is-folder [data-fi-fsel="${b}"]`), 'le sous-dossier est une ligne de la liste');
            assert.ok(await p.$(`#workspace .h-fi-flist [data-fi-open="${ID.mazaud}"]`) && await p.$(`#workspace .h-fi-flist [data-fi-frange="${ID.mazaud}"]`), 'la fiche, avec « Ranger dans… »');
            assert.ok(!await p.$('#workspace .h-fi-fmain .h-fi-fcards'), 'plus de cartes');
            await p.reload(); await p.waitForSelector('#workspace .h-fi-flist', {timeout: 20000});
            assert.ok(await p.$(`#workspace .h-fi-flist [data-fi-open="${ID.mazaud}"]`), 'retenu après rechargement');
            await p.click('#workspace [data-fi-flook="cards"]'); await sleep(300);
            assert.ok(await p.$('#workspace .h-fi-fmain .h-fi-fcards'), 'retour aux cartes');
            // à gauche : le dossier, et la fiche rangée dedans, plus haut que les fiches sans dossier
            await p.waitForSelector(`#sidebar-content [data-fi-sfsel="${a}"]`, {timeout: 10000});
            const side = await p.$$eval('#sidebar-content [data-fi-rows] > *, #sidebar-content .h-fi-sfolders > *', x => x.map(e => e.dataset.fiSfsel ? 'D:' + e.dataset.fiSfsel : e.querySelector?.('[data-fi-sfsel]') ? 'D:' + e.querySelector('[data-fi-sfsel]').dataset.fiSfsel : e.dataset.fiOpen ? 'F:' + e.dataset.fiOpen : ''));
            assert.ok(side.indexOf('D:' + a) >= 0 && side.indexOf('F:' + ID.mazaud) > side.indexOf('D:' + a), 'la fiche sous son dossier : ' + side.join(' '));
            await p.click(`#sidebar-content [data-fi-stog="${a}"]`); await sleep(300);
            assert.ok(!await p.$(`#sidebar-content [data-fi-open="${ID.mazaud}"]`), 'replié à gauche');
            await p.click(`#sidebar-content [data-fi-stog="${a}"]`); await sleep(300);
            assert.ok(await p.$(`#sidebar-content [data-fi-open="${ID.mazaud}"]`), 'déplié à gauche');
            const over = await p.$$eval('#sidebar-content .h-fi-side .h-fi-sitem, #sidebar-content .h-fi-sfold', (x) => { const box = document.querySelector('#sidebar-content [data-fi-rows]').getBoundingClientRect(); return x.filter(e => e.getBoundingClientRect().right > box.right + 1).map(e => e.textContent.trim()); });
            assert.deepStrictEqual(over, [], 'rien ne dépasse à droite dans la colonne');
            await p.click(`#sidebar-content [data-fi-sfsel="${b}"]`); await sleep(600);
            assert.ok(await p.$(`#workspace .h-fi-frow.is-sel [data-fi-fsel="${b}"]`), 'un clic à gauche ouvre le dossier à droite');
            await sel(a);
        });

        await t('supprimer un dossier : ses fiches et sous-dossiers remontent d’un niveau, rien n’est supprimé ; ↶ remet tout', async () => {
            const a = await fid('Les métiers'), b = await fid('Meuniers'), c = await fid('Au moulin');
            await p.click(`#workspace [data-fi-fmenu="${b}"]`); await menuPick('Supprimer le dossier');
            const fs1 = await folders();
            assert.ok(!fs1.some(f => f.id === b), 'dossier supprimé'); assert.strictEqual(fs1.find(f => f.id === c).parent, a, 'son sous-dossier remonte');
            assert.strictEqual(await folderOfSheet(ID.lacombe), a, 'sa fiche remonte dans le parent');
            assert.strictEqual((await api('topic_sheets')).sheets.length, 4, 'aucune fiche supprimée');
            await toastUndo('supprimé');
            const fs2 = await folders();
            assert.strictEqual(fs2.find(f => f.id === b)?.parent, a, '↶ remet le dossier'); assert.strictEqual(fs2.find(f => f.id === c).parent, b);
            assert.strictEqual(await folderOfSheet(ID.lacombe), b, '↶ remet la fiche dans son dossier');
        });

        await t('consultation : on parcourt les dossiers, rien ne se range (ni ⋯, ni glisser, ni « Ranger », serveur refusé)', async () => {
            const a = await fid('Les métiers');
            kioskOn(true);
            try {
                await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.fiches?.render, null, {timeout: 30000});
                await openIndex(); await p.waitForSelector('#workspace .h-fi-folders');
                assert.strictEqual(await p.$$eval('#workspace [data-fi-fmenu], #workspace [data-fi-fnew], #workspace [data-fi-frange], #workspace [draggable="true"]', x => x.length), 0, 'aucun outil');
                await sel(a); assert.ok(await p.$(`#workspace .h-fi-frow.is-sel[data-fi-fdrop="${a}"]`), 'on ouvre un dossier');
                const r = await p.evaluate(async () => { try { await window.LCNDA_APP.api('save_topic_folders', {}, {method: 'POST', body: {folders: [], of: {}}}); return 'ok'; } catch (e) { return e.message; } });
                assert.match(r, /consultation/i, 'le serveur refuse');
                assert.ok((await folders()).length >= 2, 'rien n’a bougé');
            } finally { kioskOn(false); }
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && !document.body.classList.contains('is-kiosk') && window.LCNDA_EXT?.fiches?.render, null, {timeout: 30000});
        });

        await t('390 px, clair et sombre : rien ne déborde', async () => {
            for (const theme of ['light', 'dark']) {
                const c2 = await browser.newContext({viewport: {width: 390, height: 844}});
                const q = await c2.newPage(); q.on('pageerror', e => errs.push(e.message));
                await q.goto(base); await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.fiches?.render, null, {timeout: 30000});
                await q.evaluate(th => { localStorage.setItem('lcnda-view:fiches', 'folders'); document.documentElement.dataset.theme = th; const A = window.LCNDA_APP; A.state.ficheId = 0; A.setModule('fiches'); }, theme);
                await q.waitForSelector('#workspace .h-fi-folders .h-fi-ftree', {timeout: 20000}); await sleep(500);
                await q.evaluate(() => document.documentElement.dataset.theme = document.documentElement.dataset.theme); // garder le thème
                const over = await q.evaluate(() => ({doc: document.documentElement.scrollWidth - window.innerWidth, bad: [...document.querySelectorAll('#workspace .h-fi-folders *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1; }).slice(0, 5).map(e => e.className || e.tagName)}));
                assert.ok(over.doc <= 1 && !over.bad.length, `${theme} : débordement ${JSON.stringify(over)}`);
                if (theme === 'dark') { const bg = await q.$eval('#workspace .h-fi-ftree', e => getComputedStyle(e).backgroundColor); assert.ok(!/255, 255, 255/.test(bg), 'fond sombre : ' + bg); }
                await c2.close();
            }
        });

        await t('aucune erreur JavaScript, jamais de dialogue du navigateur', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill();
        fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `\n${fails} essai(s) en échec` : '\nTous les essais passent.');
    process.exit(fails ? 1 : 0);
})();
