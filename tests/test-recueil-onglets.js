#!/usr/bin/env node
/* 🗂 📚 Un recueil → ⋯ → « Organiser les onglets… » (heritage-recueil-onglets.js, fenêtre commune ui-onglets-organiser.js) :
 *  l'ordre des onglets (↑ ↓, ⠿) retenu pour tous les recueils, « Montrer » (au moins un), les nombres restent,
 *  ★ l'onglet ouvert au départ, « ＋ Faire un onglet à moi » (une vue des Pages : pas encore transcrites, un mot cherché ;
 *  son nombre ; ce qu'on y tape reste), ✎ / 🗑 avec ↶ Annuler, « ↺ Comme au départ », mode consultation (lecture seule),
 *  390 px, aucune erreur JS.
 *   node tests/test-recueil-onglets.js */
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
const KEY = 'genealogie-recueil-onglets';

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rc-onglets-'));
    fs.mkdirSync(path.join(tmp, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    // 4 pages : deux transcrites (MAZAUD, LACOMBE), deux à faire (dont une avec une note)
    const seed = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start) VALUES(1,'Pierre','MAZAUD','male','deceased',1)");
foreach (range(1, 4) as $id) { $im = imagecreatetruecolor(200, 260); imagefill($im, 0, 0, imagecolorallocate($im, 230, 215, 180)); imagepng($im, MEDIA_DIR . "/m$id.png"); }
$m = $pdo->prepare("INSERT INTO media(id,title,filename,thumbnail,media_type) VALUES(?,?,?,?,'image')");
foreach (range(1, 4) as $id) { $m->execute([$id, "Registre, vue $id", "m$id.png", "m$id.png"]); }
$r = save_recueil($pdo, ['title' => 'Registre paroissial de Sancoins', 'reference' => '3 E 1234', 'date_text' => '1789-1792']);
recueil_add_images($pdo, ['recueil_id' => $r['id'], 'version_id' => (int) $pdo->query('SELECT id FROM recueil_versions')->fetchColumn(), 'mode' => 'new_pages', 'media_ids' => [1, 2, 3, 4]]);
$ids = array_map('intval', $pdo->query('SELECT id FROM recueil_pages ORDER BY position')->fetchAll(PDO::FETCH_COLUMN));
save_recueil_page($pdo, ['id' => $ids[0], 'transcription' => "Baptême de Jean MAZAUD, fils de Pierre MAZAUD"]);
save_recueil_page($pdo, ['id' => $ids[1], 'transcription' => "Le même jour a été inhumé Louis LACOMBE"]);
save_recueil_page($pdo, ['id' => $ids[3], 'notes' => 'photo floue, à refaire']);
echo json_encode(['ok' => 1, 'rid' => $r['id'], 'ids' => $ids]);`], {cwd: root, encoding: 'utf8', env});
    if (seed.status !== 0 || !/"ok"/.test(seed.stdout)) { console.error(seed.stderr || seed.stdout); process.exit(1); }
    const {rid} = JSON.parse(seed.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await chromium.launch();
    const newCtx = async (w = 1440, h = 900) => {
        const ctx = await browser.newContext({viewport: {width: w, height: h}});
        const p = await ctx.newPage(); const errs = []; p.setDefaultTimeout(15000);
        p.on('pageerror', e => errs.push(e.message));
        return {ctx, p, errs};
    };
    const openR = async p => {
        await p.goto('about:blank'); await p.goto(base);
        await p.waitForFunction(() => window.LCNDA_EXT?.openRecueil && window.LCNDA_EXT?.recueilOnglets && window.LCNDA_UI?.tabsOrganizer && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
        await p.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid);
        await p.waitForSelector('.h-rc-one [data-rc-tab].is-active');
        await p.waitForTimeout(200);
    };
    const tabs = p => p.$$eval('.h-rc-tabs [data-rc-tab]', bs => bs.map(b => b.dataset.rcTab));
    const active = p => p.$eval('.h-rc-tabs [data-rc-tab].is-active', b => b.dataset.rcTab);
    const setting = p => p.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
    const openOrg = async p => {
        await p.click('.h-rc-one .ui-ph-more > summary');
        await p.click('.ui-actmenu .ui-actmenu-i:has-text("Organiser les onglets")');
        await p.waitForSelector('dialog[open] [data-so-panel]');
    };
    const closeDlg = async p => { await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await p.waitForTimeout(150); };
    const rows = p => p.$$eval('dialog[open] [data-so-list="tabs"] [data-so-row]', ls => ls.map(l => l.dataset.soRow.split(':')[1]));
    const undo = async p => { await p.locator('.toast button, [class*="toast"] button').filter({hasText: /Annuler/}).first().click(); await p.waitForTimeout(200); };

    try {
        const {ctx, p, errs} = await newCtx();
        let natural = [];
        await t('le recueil : la rangée d’onglets avec ses nombres, et ⋯ → « Organiser les onglets… »', async () => {
            await openR(p);
            natural = await tabs(p);
            assert.deepEqual(natural.slice(0, 1), ['summary']); assert.ok(natural.includes('pages') && natural.includes('links'), natural.join(','));
            assert.equal((await p.textContent('[data-rc-tab="pages"] small')).trim(), '4');
            await openOrg(p);
            assert.deepEqual(await rows(p), natural);
        });
        await t('↑ ↓ et ⠿ : l’ordre change tout de suite, retenu pour tous les recueils après un rechargement ; les nombres restent', async () => {
            await p.click('dialog[open] [data-so-up="tabs:pages"]');
            const want = [...natural]; const i = want.indexOf('pages'); [want[i - 1], want[i]] = [want[i], want[i - 1]];
            assert.deepEqual(await rows(p), want); assert.deepEqual(await tabs(p), want, 'la rangée suit');
            await p.dragAndDrop('dialog[open] [data-so-row="tabs:links"]', 'dialog[open] [data-so-row="tabs:summary"]');
            const r2 = await rows(p); assert.equal(r2[0], 'links', 'glisser : ' + r2.join(','));
            await closeDlg(p);
            await openR(p);
            assert.deepEqual(await tabs(p), r2, 'après un rechargement');
            assert.equal((await p.textContent('[data-rc-tab="pages"] small')).trim(), '4', 'le nombre de pages');
            assert.deepEqual((await setting(p)).tabs.order, r2);
            const keys = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8') + fs.readFileSync(path.join(root, 'api.php'), 'utf8');
            assert.equal((keys.match(/'genealogie-recueil-onglets'/g) || []).length, 2, 'SITE_DEFAULT_KEYS');
            assert.equal(await p.evaluate(k => window.LCNDA_EXT.settingsRegistry?.isAllKey(k), KEY), true, '« 💾 Réglages enregistrés : toute l’app » garde la clé');
        });
        await t('« Montrer » : Versions masqué (retenu) ; le dernier montré reste ; ★ l’onglet ouvert au départ', async () => {
            await openOrg(p);
            await p.uncheck('dialog[open] [data-so-show="tabs:versions"]');
            assert.ok(!(await tabs(p)).includes('versions'));
            for (const k of natural.filter(k => k !== 'versions' && k !== 'pages')) await p.uncheck(`dialog[open] [data-so-show="tabs:${k}"]`);
            assert.equal(await p.isDisabled('dialog[open] [data-so-show="tabs:pages"]'), true, 'le dernier reste');
            assert.deepEqual(await tabs(p), ['pages']);
            for (const k of natural.filter(k => k !== 'versions' && k !== 'pages')) await p.check(`dialog[open] [data-so-show="tabs:${k}"]`);
            await p.click('dialog[open] [data-so-def="tabs:links"]');
            await closeDlg(p);
            await openR(p);
            assert.equal(await active(p), 'links', '★ au départ : Rattachements');
            assert.ok(!(await tabs(p)).includes('versions'), 'Versions toujours masqué');
        });
        let UID = '';
        await t('« ＋ Faire un onglet à moi » : les pages pas encore transcrites (2), puis un mot cherché retenu ; ✎ Modifier', async () => {
            await openOrg(p);
            await p.click('dialog[open] [data-so-new]');
            await p.waitForSelector('dialog[open]:last-of-type [name=so_name]');
            await p.fill('dialog[open]:last-of-type [name=so_name]', 'À transcrire');
            await p.fill('dialog[open]:last-of-type [name=so_icon]', '✍️');
            await p.selectOption('dialog[open]:last-of-type [name=so_only]', 'todo');
            await p.click('dialog[open]:last-of-type .modal-actions [type=submit]');
            await p.waitForFunction(() => !document.querySelector('dialog[open]'));
            UID = (await setting(p)).custom[0].id;
            await p.waitForSelector(`[data-rc-tab="${UID}"].is-active`);
            assert.match(await p.textContent(`[data-rc-tab="${UID}"]`), /✍️ À transcrire\s*2/);
            assert.equal(await p.locator('.h-rc-body [data-rc-page]').count(), 2, 'les deux pages à faire');
            await p.fill('.h-rc-body [data-rc-q2]', 'floue');
            await p.waitForFunction(() => document.querySelectorAll('.h-rc-body [data-rc-page]').length === 1); // « photo floue » : la note de la page 4
            assert.equal((await setting(p)).custom[0].q, 'floue', 'le mot reste dans l’onglet');
            await p.fill('.h-rc-body [data-rc-q2]', '');
            await p.waitForFunction(() => document.querySelectorAll('.h-rc-body [data-rc-page]').length === 2);
            // ✎ Modifier : « Avec une note » → 1 page
            await openOrg(p);
            await p.click(`dialog[open] [data-so-ren="${UID}"]`);
            await p.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 2);
            await p.selectOption('dialog[open]:last-of-type [name=so_only]', 'notes');
            await p.click('dialog[open]:last-of-type .modal-actions [type=submit]');
            await p.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 1);
            await closeDlg(p);
            await p.waitForFunction(id => /\b1\b/.test(document.querySelector(`[data-rc-tab="${id}"] small`)?.textContent || ''), UID);
            assert.equal(await p.locator('.h-rc-body [data-rc-page]').count(), 1);
            // une page ouverte depuis l'onglet à moi, puis retour
            await p.click('.h-rc-body [data-rc-page]');
            await p.waitForSelector(`[data-rc-tab="${UID}"].is-active`);
            assert.deepEqual(errs, []);
        });
        await t('🗑 Supprimer (pas de question) puis ↶ Annuler ; « ↺ Comme au départ » (l’onglet à moi reste, à la fin) ; ↶ Annuler', async () => {
            await openR(p);
            let asked = 0; p.on('dialog', d => { asked++; d.dismiss(); });
            await openOrg(p);
            await p.click(`dialog[open] [data-so-del="${UID}"]`);
            assert.equal(asked, 0);
            assert.equal((await setting(p)).custom.length, 0);
            assert.ok(!(await tabs(p)).includes(UID));
            await closeDlg(p); await undo(p);
            assert.equal((await setting(p)).custom[0].id, UID, '↶ Annuler');
            await openOrg(p);
            await p.click('dialog[open] [data-so-reset]');
            assert.deepEqual(await rows(p), [...natural, UID]);
            const s = await setting(p); assert.deepEqual(s.tabs, {order: [], hidden: [], def: ''}); assert.equal(s.custom.length, 1);
            await closeDlg(p); await undo(p);
            assert.equal((await setting(p)).tabs.def, 'links', '↶ Annuler le remet');
            await openOrg(p); await p.click('dialog[open] [data-so-reset]'); await closeDlg(p);
            assert.deepEqual(errs, [], 'aucune erreur JS');
        });
        await ctx.close();

        await t('390 px : la rangée, la fenêtre, sans défilement de côté', async () => {
            const {ctx: c2, p: p2, errs: e2} = await newCtx(390, 844);
            await openR(p2);
            assert.equal(await p2.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), true);
            await openOrg(p2);
            assert.equal(await p2.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= window.innerWidth + 1; }), true);
            await closeDlg(p2);
            assert.deepEqual(e2, []); await c2.close();
        });
        await t('mode consultation : les onglets à moi se voient, rien ne s’organise (pas d’entrée ⋯, fenêtre refusée)', async () => {
            const {ctx: c3, p: p3, errs: e3} = await newCtx();
            await p3.goto(base); await p3.waitForFunction(() => window.LCNDA_EXT?.recueilOnglets && window.LCNDA_APP?.state?.csrf, null, {timeout: 30000});
            await p3.evaluate(k => localStorage.setItem(k, JSON.stringify({v: 1, tabs: {order: [], hidden: [], def: ''}, custom: [{id: 'u_k1', name: 'Transcrites', icon: '✅', only: 'done', q: '', view: 'grid'}]})), KEY);
            await p3.evaluate(id => window.LCNDA_EXT.openRecueil(id), rid);
            await p3.waitForSelector('.h-rc-one [data-rc-tab="u_k1"]');
            await p3.evaluate(() => document.body.classList.add('is-kiosk')); // la rangée redessinée en mode consultation
            await p3.click('[data-rc-tab="u_k1"]'); await p3.waitForSelector('[data-rc-tab="u_k1"].is-active');
            assert.equal(await p3.locator('.h-rc-body [data-rc-page]').count(), 2, 'la vue à moi se voit (les 2 transcrites)');
            assert.match(await p3.textContent('[data-rc-tab="u_k1"]'), /2/);
            assert.equal(await p3.locator('[data-rc-org]').count(), 0, 'pas d’entrée');
            const before = await p3.evaluate(k => localStorage.getItem(k), KEY);
            assert.equal(await p3.evaluate(() => window.LCNDA_EXT.recueilOnglets.open([['summary', '📋', 'Résumé', '']], () => {})), null);
            assert.equal(await p3.evaluate(async () => window.LCNDA_EXT.recueilOnglets.editCustom(null)), null);
            await p3.evaluate(() => window.LCNDA_EXT.recueilOnglets.remember('u_k1', {q: 'x'}));
            assert.equal(await p3.evaluate(k => localStorage.getItem(k), KEY), before, 'rien d’écrit');
            assert.deepEqual(e3, []); await c3.close();
        });
        await t('le réglage est vérifié (JSON abîmé, onglet à moi piégé)', async () => {
            const {ctx: c4, p: p4} = await newCtx();
            await p4.goto(base); await p4.waitForFunction(() => window.LCNDA_EXT?.recueilOnglets, null, {timeout: 30000});
            const c = await p4.evaluate(() => { const O = window.LCNDA_EXT.recueilOnglets; return [O.clean('{x'), O.clean({tabs: {order: ['pages', '<b>'], def: 'a b'}, custom: [{id: 'u_a1', name: '<img src=x onerror=alert(1)>', icon: '<b>✅</b>', only: 'evil', view: 'x'}, {id: 'bad'}]})]; });
            assert.deepEqual(c[0], {v: 1, tabs: {order: [], hidden: [], def: ''}, custom: []});
            assert.deepEqual(c[1].tabs.order, ['pages']); assert.equal(c[1].tabs.def, ''); assert.equal(c[1].custom.length, 1);
            assert.deepEqual([c[1].custom[0].icon, c[1].custom[0].only, c[1].custom[0].view], ['✅', '', 'grid']);
            await c4.close();
        });
    } finally { await browser.close(); proc.kill(); }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
