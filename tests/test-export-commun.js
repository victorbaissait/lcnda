#!/usr/bin/env node
/* ⤓ La fenêtre d'export commune (app-fiche-exports.js → window.LCNDA_EXPORT_PLUS, branchée dans UI.openExportDialog({…, content})) :
 *  les formats d'un document (PDF, page web, Markdown, Word, LibreOffice, RTF, texte, LaTeX, JSON, ePub ; CSV et Excel s'il y a des lignes),
 *  « ⚙ Choisir ce qu'on prend » et « 📤 Ou l'envoyer dans un outil de l'app », sur les écrans qui l'utilisent :
 *  1. une fiche thématique (⤓ Exporter ▾ → Tous les formats…) : les blocs choisis, dans l'ordre ; 📤 Traitement de texte ;
 *  2. la fiche familiale : une case par union ; page web ; 📤 Tableur ;
 *  3. une liste (UI.exportRows) : une case par colonne ; Markdown avec les colonnes choisies ; 📤 Présentation ;
 *  4. 390 px en mode sombre, sans erreur JavaScript. Noms inventés (MAZAUD, LACOMBE, DURAND).
 *   node tests/test-export-commun.js */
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

let fails = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 7).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-xpc-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$per = function ($f, $l, $g, $st, $by) use ($pdo) { $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,?)")->execute([$f, $l, $g, $st]); return (int) $pdo->lastInsertId(); };
$fam = function ($a, $b, $kids) use ($pdo) { $pdo->prepare('INSERT INTO families(partner1_id, partner2_id) VALUES(?,?)')->execute([$a, $b ?: null]); $f = (int) $pdo->lastInsertId(); foreach ($kids as $i => $k) { $pdo->prepare('INSERT INTO family_children(family_id, child_id, position) VALUES(?,?,?)')->execute([$f, $k, $i]); } return $f; };
$me = $per('Jean', 'MAZAUD', 'male', 'deceased', 1850);
$w1 = $per('Marie', 'LACOMBE', 'female', 'deceased', 1852);
$w2 = $per('Louise', 'DURAND', 'female', 'deceased', 1860);
$c1 = $per('Pierre', 'MAZAUD', 'male', 'deceased', 1875);
$c2 = $per('Anne', 'MAZAUD', 'female', 'deceased', 1890);
$fam($me, $w1, [$c1]); $fam($me, $w2, [$c2]);
echo json_encode(['me' => $me]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"me"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const ID = JSON.parse(seed.stdout.trim().split('\n').pop());
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const errs = [];
    const X = 'dialog.ui-export[open]';
    const DOC = ['pdf', 'print', 'html', 'md', 'docx', 'odt', 'rtf', 'txt', 'tex', 'json', 'epub'];
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        const p = await ctx.newPage();
        p.on('pageerror', e => errs.push(e.message));
        await p.goto(base + '#personnes');
        await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXPORT_PLUS && window.LCNDA_UI?.openExportDialog && window.LCNDA_EXT?.fiches, null, {timeout: 30000});
        await p.waitForFunction(() => { const L = window.LCNDA_EXT?.sendTargets || []; return ['textdoc', 'keynote', 'sheet'].every(k => L.find(x => x.key === k)?.ready()); }, null, {timeout: 30000});
        // chaque fichier « téléchargé » est gardé (le Blob), pour être lu
        await p.evaluate(() => { window.__blobs = []; const o = URL.createObjectURL; URL.createObjectURL = b => { window.__blobs.push(b); return o.call(URL, b); }; });
        const closeAll = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        const lastFile = async (fmt, before = null) => {
            const n = await p.evaluate(() => window.__blobs.length);
            await p.click(`${X} .ui-export-fmt[data-fmt="${fmt}"]`); if (before) await before();
            await p.click(`${X} [data-ui-go]`); await p.waitForFunction(k => window.__blobs.length > k, n, {timeout: 15000});
            return p.evaluate(async () => { const b = window.__blobs.at(-1); return {type: b.type, size: b.size, text: /^(text|application\/(json|x-tex))/.test(b.type) ? await b.text() : ''}; });
        };
        // (le bouton ⤓ de la fiche thématique peut être rangé dans le menu ⋯ de l’en-tête : il est pressé par le code)
        const fmts = () => p.$$eval(`${X} .ui-export-fmt`, l => l.map(b => b.dataset.fmt));

        await t('fiche thématique : « Tous les formats… » → les formats d’un document et ses lignes ; une case par bloc ; le bloc décoché n’est pas dans le Markdown', async () => {
            const id = await p.evaluate(async () => { const r = await window.LCNDA_APP.api('save_topic_sheet', {}, {method: 'POST', body: {title: 'Les MAZAUD de Tulle', subtitle: '', icon: '📒', color: '', blocks: [
                {id: 'bA', type: 'text', title: 'Origines', width: '12', text: 'Les MAZAUD viennent de Tulle.'}, {id: 'bB', type: 'text', title: 'Secret LACOMBE', width: '12', text: 'Texte à ne pas exporter.'}]}});
                const n = Number(r.result?.id || r.id); window.LCNDA_APP.state.ficheId = n; window.LCNDA_APP.setModule('fiches'); return n; });
            assert.ok(id > 0);
            await p.waitForSelector('#workspace [data-fi-export]', {timeout: 15000, state: 'attached'});
            await p.evaluate(() => document.querySelector('#workspace [data-fi-export]').click()); await p.locator('.ui-actmenu button', {hasText: 'Tous les formats'}).click(); await p.waitForSelector(X);
            assert.deepEqual(await fmts(), [...DOC, 'csv', 'xlsx']);
            await p.click(`${X} details.ui-xp summary`);
            assert.deepEqual(await p.$$eval(`${X} [data-xp-key] > label > span`, l => l.map(x => x.textContent.trim())), ['Origines', 'Secret LACOMBE']);
            await p.locator(`${X} [data-xp-key]`, {hasText: 'Secret LACOMBE'}).locator('input[data-xp-on]').first().uncheck();
            const md = await lastFile('md'); assert.match(md.text, /Les MAZAUD viennent de Tulle/); assert.ok(!md.text.includes('ne pas exporter'), 'bloc décoché absent');
            await p.evaluate(() => document.querySelector('#workspace [data-fi-export]').click()); await p.locator('.ui-actmenu button', {hasText: 'Tous les formats'}).click(); await p.waitForSelector(X);
            assert.equal(await p.locator(`${X} [data-xp-key]`, {hasText: 'Secret LACOMBE'}).locator('input[data-xp-on]').first().isChecked(), false, 'le choix est retenu');
            const docx = await lastFile('docx'); assert.ok(docx.size > 1000, 'un .docx');
        });
        await t('fiche thématique : 📤 vers le Traitement de texte ouvre un document avec les blocs choisis', async () => {
            await closeAll();
            await p.evaluate(() => document.querySelector('#workspace [data-fi-export]').click()); await p.locator('.ui-actmenu button', {hasText: 'Tous les formats'}).click(); await p.waitForSelector(`${X} [data-xp-tool="textdoc"]`);
            const cards = await p.$$eval(`${X} [data-xp-tool]`, l => l.map(b => b.dataset.xpTool));
            for (const k of ['textdoc', 'keynote', 'sheet', 'other']) assert.ok(cards.includes(k), `${k} dans ${cards}`);
            await p.click(`${X} [data-xp-tool="textdoc"]`); await p.waitForSelector('dialog.wp-dlg[open]', {timeout: 20000}); await sleep(400);
            const txt = await p.$eval('dialog.wp-dlg[open]', d => d.textContent + [...d.querySelectorAll('input')].map(i => i.value).join(' '));
            assert.match(txt, /Les MAZAUD viennent de Tulle/); assert.ok(!txt.includes('ne pas exporter'));
            await closeAll();
        });
        await t('fiche familiale : ⤓ Exporter → tous les formats, une case par union ; la page web n’a que l’union choisie ; 📤 vers le Tableur', async () => {
            await p.evaluate(i => window.LCNDA_APP.openFamilySheetDialog(i), ID.me);
            await p.waitForSelector('#pa-family-sheet-dialog [data-pa-fs-export]'); await p.waitForFunction(() => /LACOMBE/.test(document.querySelector('#pa-family-sheet-dialog')?.textContent || ''), null, {timeout: 15000});
            await p.click('#pa-family-sheet-dialog [data-pa-fs-export]'); await p.waitForSelector(X);
            assert.deepEqual(await fmts(), [...DOC, 'csv', 'xlsx']);
            await p.click(`${X} details.ui-xp summary`);
            const unions = await p.$$eval(`${X} [data-xp-key] > label > span`, l => l.map(x => x.textContent.trim()));
            assert.equal(unions.length, 2); assert.match(unions[0], /Union 1 : Jean MAZAUD × Marie LACOMBE/);
            await p.uncheck(`${X} [data-xp-on="u1"]`);
            const html = await lastFile('html'); assert.match(html.text, /Pierre MAZAUD/); assert.ok(!html.text.includes('Anne MAZAUD') && !html.text.includes('DURAND'), 'union décochée absente');
            assert.ok(!/<button/.test(html.text), 'pas de bouton dans le fichier');
            await p.click('#pa-family-sheet-dialog [data-pa-fs-export]'); await p.waitForSelector(`${X} [data-xp-tool="sheet"]`);
            await p.click(`${X} [data-xp-tool="sheet"]`); await p.waitForSelector('.xl-dlg[open]', {timeout: 20000}); await sleep(400);
            const xl = await p.$eval('.xl-dlg[open]', d => d.textContent + [...d.querySelectorAll('input, textarea')].map(i => i.value).join(' '));
            assert.match(xl, /Pierre MAZAUD/);
            await p.evaluate(() => localStorage.removeItem('lcnda-export-choix-fiche-familiale')); await closeAll();
        });
        await t('liste (UI.exportRows) : ses formats d’abord ; une case par colonne ; Markdown avec les colonnes choisies ; 📤 vers la Présentation', async () => {
            await p.evaluate(() => { window.LCNDA_UI.exportRows({title: 'Essai', name: 'Familles DURAND', rows: () => [['Nom', 'Ville', 'Note'], ['MAZAUD', 'Tulle', 'secret'], ['DURAND', 'Brive', 'secret']]}); });
            await p.waitForSelector(X);
            const f = await fmts(); assert.deepEqual(f.slice(0, 3), ['csv', 'sheet', 'xlsx']); for (const k of DOC) assert.ok(f.includes(k), k);
            await p.click(`${X} details.ui-xp summary`); await p.uncheck(`${X} [data-xp-on="c2"]`);
            const md = await lastFile('md'); assert.match(md.text, /\| Nom \| Ville \|/); assert.ok(!md.text.includes('secret'), 'colonne décochée absente');
            await p.evaluate(() => { window.LCNDA_UI.exportRows({title: 'Essai', name: 'Familles DURAND', rows: () => [['Nom', 'Ville', 'Note'], ['MAZAUD', 'Tulle', 'secret'], ['DURAND', 'Brive', 'secret']]}); });
            await p.waitForSelector(X);
            const csv = await lastFile('csv'); assert.ok(!csv.text.includes('secret'), 'le CSV suit aussi le choix');
            await p.evaluate(() => { window.LCNDA_UI.exportRows({title: 'Essai', name: 'Familles DURAND', rows: () => [['Nom', 'Ville', 'Note'], ['MAZAUD', 'Tulle', 'secret']]}); });
            await p.waitForSelector(`${X} [data-xp-tool="keynote"]`); await p.click(`${X} [data-xp-tool="keynote"]`);
            await p.waitForSelector('.kn-dlg[open]', {timeout: 20000}); await sleep(400);
            assert.match(await p.$eval('.kn-dlg[open] [data-kn-name]', e => e.value), /Familles DURAND/);
            await p.evaluate(() => localStorage.removeItem('lcnda-export-choix-liste-familles-durand')); await closeAll();
        });
        await t('390 px en mode sombre : la fenêtre commune tient (repli ouvert, cartes), sans défilement de côté', async () => {
            await p.setViewportSize({width: 390, height: 800}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await p.evaluate(i => window.LCNDA_APP.openFamilySheetDialog(i), ID.me); await p.waitForSelector('#pa-family-sheet-dialog [data-pa-fs-export]');
            await p.waitForFunction(() => /LACOMBE/.test(document.querySelector('#pa-family-sheet-dialog')?.textContent || ''), null, {timeout: 15000});
            await p.click('#pa-family-sheet-dialog [data-pa-fs-export]'); await p.waitForSelector(X); await p.click(`${X} details.ui-xp summary`);
            const r = await p.evaluate(() => { const d = document.querySelector('dialog.ui-export[open]'); const cards = [...d.querySelectorAll('.ui-xp-card')].map(c => c.getBoundingClientRect().right); return {w: d.getBoundingClientRect().width, sw: document.documentElement.scrollWidth, dw: d.scrollWidth, cw: d.clientWidth, max: Math.max(0, ...cards), bg: getComputedStyle(d.querySelector('.ui-xp-card')).backgroundColor}; });
            assert.ok(r.w <= 390 && r.sw <= 392 && r.dw <= r.cw + 1 && r.max <= 390, JSON.stringify(r)); assert.notEqual(r.bg, 'rgb(255, 255, 255)', 'cartes sombres');
            if (process.env.SHOT) await p.screenshot({path: process.env.SHOT + '-famille-390.png'});
            await closeAll(); await p.evaluate(() => document.documentElement.removeAttribute('data-theme')); await p.setViewportSize({width: 1280, height: 900});
        });
        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(errs, []); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    console.log(fails ? `${fails} essai(s) en échec sur ${passed + fails}` : `La fenêtre d’export commune marche (${passed} essais).`);
    process.exit(fails ? 1 : 0);
})();
