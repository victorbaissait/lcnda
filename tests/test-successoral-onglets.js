#!/usr/bin/env node
/* 🗂 ⚖️ Successions → ⋯ → « Organiser les onglets… » (assets/js/heritage-successoral-onglets.js) :
 *  - l'ordre des onglets de la page (↑ ↓, glisser ⠿), retenu après un rechargement ; « Montrer » (au moins un reste) ;
 *  - « ＋ Faire un onglet à moi » : une vue de la liste « Dossiers » avec son filtre à elle (les bonnes lignes, retenu) ;
 *    ✎ Renommer, 🗑 Supprimer avec ↶ Annuler (pas de question) ;
 *  - ★ l'onglet ouvert au départ ; « ↺ Comme au départ » ; « Liste | Fiches » (ordre, montrer) ;
 *  - les onglets d'un dossier : ordre, montrer, ★ au départ ;
 *  - mode consultation : rien (lecture seule) ; 390 px sans défilement de côté ; aucune erreur JS ; un réglage abîmé ne casse rien.
 *   node tests/test-successoral-onglets.js   (captures : SHOTS=/chemin node tests/test-successoral-onglets.js) */
'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = '1';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const {spawn, spawnSync} = require('child_process');
let chromium; try { ({chromium} = require('playwright')); } catch (_) { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); }
const root = path.join(__dirname, '..');
const {findPhp, phpRuntimeArgs, devBundledPhp} = require('../electron/php-server.js');
const SHOTS = process.env.SHOTS || '';
const KEY = 'genealogie-succ-onglets';

let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    /* ═════ sans navigateur : le réglage est vérifié ═════ */
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-succ-onglets-'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[1,'Louis','MAZAUD','male','deceased'],[2,'Hélène','PEYRAT','female','deceased'],[10,'Marcel','MAZAUD','male','deceased'],[21,'Paul','MAZAUD','male','living'],[22,'Suzanne','MAZAUD','female','living'],[50,'Pierre','DURAND','male','living'],
          [30,'Jeanne','LACOMBE','female','deceased'],[31,'Luc','LACOMBE','male','living']] as $x) { $ins->execute($x); }
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)");
foreach ([[1,'1900'],[2,'1902'],[10,'1938'],[21,'1940'],[22,'1941'],[30,'1930'],[31,'1960']] as $b) { $ev->execute([$b[0],$tag('BIRT'),$b[1],(int)$b[1]]); }
foreach ([[1,'1980'],[2,'1990'],[10,'3 mars 2026'],[30,'12 janvier 2026']] as $d) { $ev->execute([$d[0],$tag('DEAT'),$d[1],(int)substr($d[1],-4)]); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(100,1,2)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,10),(100,21),(100,22)");
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(101,30,NULL)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(101,31)");
echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0 || !String(r.stdout).includes('ok')) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    let cookie = '';
    const html = await (await fetch(base).then(x => { cookie = (x.headers.get('set-cookie') || '').split(';')[0]; return x; })).text();
    const csrf = JSON.parse(html.match(/window\.INSTALL_CSRF = ("[^"]*")/)[1]);
    const post = async body => { const x = await fetch(`${base}api.php?action=successoral_write`, {method: 'POST', headers: {Cookie: cookie, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf}, body: JSON.stringify({...body, csrf})}); return {status: x.status, body: await x.json().catch(() => ({}))}; };
    const browser = await chromium.launch();
    const shot = async (pg, name) => { if (SHOTS) { fs.mkdirSync(SHOTS, {recursive: true}); await pg.screenshot({path: path.join(SHOTS, name + '.png'), fullPage: false}); } };
    let CID = 0;
    // un seul contexte (le réglage reste d'un rechargement à l'autre, comme chez l'utilisateur)
    const newCtx = async (w = 1440, h = 900) => {
        const ctx = await browser.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1});
        await ctx.addInitScript(() => { try { if (!localStorage.getItem('genealogie-usage')) { localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); } } catch (_) {} });
        const pg = await ctx.newPage(); const errs = []; pg.setDefaultTimeout(15000);
        pg.on('pageerror', e => errs.push(e.message));
        return {ctx, pg, errs};
    };
    const load = async pg => {
        await pg.goto('about:blank'); // un vrai rechargement (la même adresse avec « # » ne recharge pas)
        await pg.goto(base + '#successoral'); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral && window.LCNDA_EXT?.succOnglets && window.LCNDA_EXT?.succPlus2?.cfg, null, {timeout: 30000});
        await pg.waitForSelector('.succ-views [data-succ-view]', {timeout: 20000});
        await pg.waitForTimeout(300);
    };
    const tabs = pg => pg.$$eval('.succ-views [data-succ-view]', bs => bs.map(b => b.dataset.succView));
    const active = pg => pg.$eval('.succ-views .is-active', b => b.dataset.succView);
    const setting = pg => pg.evaluate(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
    const openOrg = async pg => {
        await pg.click('.succ-page .ui-ph-more > summary');
        await pg.click('.ui-actmenu .ui-actmenu-i:has-text("Organiser les onglets")');
        await pg.waitForSelector('dialog[open] [data-so-panel]');
    };
    const closeDlg = async pg => { await pg.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close())); await pg.waitForTimeout(150); };
    const rows = (pg, grp) => pg.$$eval(`dialog[open] [data-so-list="${grp}"] [data-so-row]`, ls => ls.map(l => l.dataset.soRow.split(':')[1]));
    const noSide = pg => pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    const boardRows = pg => pg.$$eval('[data-succ-brow]', rs => rs.map(r => r.textContent.replace(/\s+/g, ' ').trim()));

    try {
        await t('deux dossiers pour les essais (2026-014 MAZAUD chez Pierre DURAND, 2026-015 LACOMBE sans notaire)', async () => {
            const a = await post({op: 'save', deceased_id: 10, notary_person_id: 50, number: '2026-014', opened_at: '2026-04-02'});
            assert.equal(a.status, 200, JSON.stringify(a.body)); CID = a.body.result.id;
            const b = await post({op: 'save', deceased_id: 30, number: '2026-015', opened_at: '2026-05-02'});
            assert.equal(b.status, 200, JSON.stringify(b.body));
        });

        const {ctx, pg, errs} = await newCtx();
        await t('le réglage est vérifié : JSON abîmé, clés inconnues, onglet à moi piégé → rien ne casse', async () => {
            await pg.goto(base + '#successoral'); await pg.waitForFunction(() => window.LCNDA_EXT?.succOnglets, null, {timeout: 30000});
            const c = await pg.evaluate(() => { const O = window.LCNDA_EXT.succOnglets; return [O.clean('x'), O.clean({views: {order: ['cases', '<b>', 3], hidden: 'x', def: 'zz zz'}, custom: [{id: 'u_ab', base: 'cases', name: '<img src=x onerror=alert(1)>', icon: '<b>⏰</b>', lb: {q: 'a', f: {notary: 'x', bad: {o: 1}}, view: 'cards'}}, {id: 'nope', base: 'cases'}, {id: 'u_cd', base: 'evil'}]})]; });
            assert.deepEqual(c[0].views, {order: [], hidden: [], def: ''});
            assert.deepEqual(c[1].views.order, ['cases']); assert.deepEqual(c[1].views.hidden, []); assert.equal(c[1].views.def, '');
            assert.equal(c[1].custom.length, 1); assert.equal(c[1].custom[0].icon, '⏰'); assert.deepEqual(c[1].custom[0].lb.f, {notary: 'x'});
            await pg.evaluate(k => localStorage.setItem(k, '{abîmé'), KEY);
            await load(pg);
            assert.deepEqual(await tabs(pg), ['cases', 'heirs', 'mail', 'activite']);
        });

        await t('⋯ → « Organiser les onglets… » : ↓ change l’ordre tout de suite, retenu après un rechargement (réglage genealogie-*)', async () => {
            await openOrg(pg);
            assert.deepEqual(await rows(pg, 'views'), ['cases', 'heirs', 'mail', 'activite']);
            assert.equal(await pg.locator('dialog[open] [data-so-row] .dgs-grip').count(), 6, 'une poignée ⠿ par ligne (4 onglets + Liste | Fiches)');
            await shot(pg, 'org-1440');
            await pg.click('dialog[open] [data-so-down="views:cases"]');
            assert.deepEqual(await rows(pg, 'views'), ['heirs', 'cases', 'mail', 'activite']);
            assert.deepEqual(await tabs(pg), ['heirs', 'cases', 'mail', 'activite'], 'la page derrière suit');
            await pg.click('dialog[open] [data-so-up="views:activite"]');
            assert.deepEqual(await rows(pg, 'views'), ['heirs', 'cases', 'activite', 'mail']);
            // ⠿ glisser : « Courriers » sur « Héritiers à contacter »
            await pg.dragAndDrop('dialog[open] [data-so-row="views:mail"]', 'dialog[open] [data-so-row="views:heirs"]');
            assert.deepEqual(await rows(pg, 'views'), ['mail', 'heirs', 'cases', 'activite'], 'glisser');
            await closeDlg(pg);
            assert.deepEqual((await setting(pg)).views.order, ['mail', 'heirs', 'cases', 'activite']);
            await load(pg);
            assert.deepEqual(await tabs(pg), ['mail', 'heirs', 'cases', 'activite'], 'après un rechargement');
            const keys = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8') + fs.readFileSync(path.join(root, 'api.php'), 'utf8');
            assert.equal((keys.match(/'genealogie-succ-onglets'/g) || []).length, 2, 'SITE_DEFAULT_KEYS : app.js et api.php');
            assert.equal(await pg.evaluate(k => window.LCNDA_EXT.settingsRegistry?.isAllKey(k), KEY), true, '« 💾 Réglages enregistrés : toute l’app » garde la clé');
        });

        await t('« Montrer » : un onglet masqué disparaît (retenu) et revient ; le dernier montré ne peut pas être masqué', async () => {
            await openOrg(pg);
            await pg.uncheck('dialog[open] [data-so-show="views:mail"]');
            assert.deepEqual(await tabs(pg), ['heirs', 'cases', 'activite']);
            await closeDlg(pg); await load(pg);
            assert.deepEqual(await tabs(pg), ['heirs', 'cases', 'activite'], 'masqué après un rechargement');
            await openOrg(pg);
            assert.equal(await pg.isChecked('dialog[open] [data-so-show="views:mail"]'), false, 'la ligne reste dans la fenêtre');
            await pg.uncheck('dialog[open] [data-so-show="views:heirs"]'); await pg.uncheck('dialog[open] [data-so-show="views:activite"]');
            assert.equal(await pg.isDisabled('dialog[open] [data-so-show="views:cases"]'), true, 'le dernier reste');
            assert.deepEqual(await tabs(pg), ['cases']);
            for (const k of ['mail', 'heirs', 'activite']) await pg.check(`dialog[open] [data-so-show="views:${k}"]`);
            assert.deepEqual(await tabs(pg), ['mail', 'heirs', 'cases', 'activite']);
            await closeDlg(pg);
        });

        let UID = '';
        await t('« ＋ Faire un onglet à moi » : nom, emoji, la liste Dossiers ; son filtre à lui montre les bonnes lignes, retenu ; « Dossiers » garde tout', async () => {
            await pg.click('.succ-views [data-succ-view="cases"]'); await pg.waitForSelector('[data-succ-brow]');
            assert.equal((await boardRows(pg)).length, 2, 'Dossiers : les deux');
            await openOrg(pg);
            await pg.click('dialog[open] [data-so-new]');
            await pg.waitForSelector('dialog[open]:last-of-type [name=so_name]');
            await pg.click('dialog[open]:last-of-type .modal-actions [type=submit]');
            assert.equal(await pg.locator('dialog[open]:last-of-type [name=so_name]').count(), 1, 'sans nom : la fenêtre reste');
            await pg.fill('dialog[open]:last-of-type [name=so_name]', 'Chez DURAND');
            await pg.fill('dialog[open]:last-of-type [name=so_icon]', '🖋');
            await pg.selectOption('dialog[open]:last-of-type [name=so_base]', 'cases');
            await pg.uncheck('dialog[open]:last-of-type [name=so_copy]');
            await pg.click('dialog[open]:last-of-type .modal-actions [type=submit]');
            await pg.waitForFunction(() => !document.querySelector('dialog[open]'));
            await pg.waitForSelector('[data-so-banner]');
            UID = (await setting(pg)).custom[0].id;
            assert.match(UID, /^u_[a-z0-9]+$/);
            assert.equal(await active(pg), UID, 'le nouvel onglet est ouvert');
            assert.equal((await pg.textContent(`.succ-views [data-succ-view="${UID}"]`)).trim(), '🖋 Chez DURAND');
            await pg.waitForSelector('[data-succ-brow]');
            assert.equal((await boardRows(pg)).length, 2, 'au départ, sans filtre');
            // son filtre : « Filtrer ▾ » de la liste → Notaire = Pierre DURAND
            await pg.click('.ui-listbar-fbtn');
            await pg.selectOption('.ui-listbar-menu select[data-lb-f="notary"]', 'Pierre DURAND');
            await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
            let rs = await boardRows(pg);
            assert.equal(rs.length, 1, rs.join(' | ')); assert.match(rs[0], /2026-014/);
            assert.equal((await setting(pg)).custom[0].lb.f.notary, 'Pierre DURAND', 'retenu dans le réglage');
            await shot(pg, 'custom-1440');
            await load(pg);
            assert.equal(await active(pg), UID, 'rouvert sur l’onglet à moi');
            await pg.waitForSelector('[data-succ-brow]');
            rs = await boardRows(pg); assert.equal(rs.length, 1, 'filtre retenu après un rechargement'); assert.match(rs[0], /2026-014/);
            // le réglage seul suffit (une autre machine) : la barre est remplie d'après lui
            await pg.evaluate(id => localStorage.removeItem('lcnda-listbar:succ:u:' + id), UID);
            await load(pg); await pg.waitForSelector('[data-succ-brow]');
            assert.equal((await boardRows(pg)).length, 1, 'd’après le réglage');
            await pg.click('.succ-views [data-succ-view="cases"]'); await pg.waitForSelector('[data-succ-brow]');
            assert.equal((await boardRows(pg)).length, 2, '« Dossiers » garde ses filtres à lui');
            assert.equal(await pg.locator('[data-so-banner]').count(), 0);
        });

        await t('✎ Renommer, 🗑 Supprimer avec « ↶ Annuler » (pas de question)', async () => {
            await openOrg(pg);
            await pg.click(`dialog[open] [data-so-ren="${UID}"]`);
            await pg.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 2);
            assert.equal(await pg.inputValue('dialog[open]:last-of-type [name=so_name]'), 'Chez DURAND');
            await pg.fill('dialog[open]:last-of-type [name=so_name]', 'Notaire DURAND');
            await pg.click('dialog[open]:last-of-type .modal-actions [type=submit]');
            await pg.waitForFunction(id => /Notaire DURAND/.test(document.querySelector(`dialog[open] [data-so-row="views:${id}"]`)?.textContent || ''), UID);
            assert.match(await pg.textContent(`dialog[open] [data-so-row="views:${UID}"]`), /Notaire DURAND/);
            assert.match(await pg.textContent(`.succ-views [data-succ-view="${UID}"]`), /Notaire DURAND/);
            let dialogs = 0; pg.on('dialog', d => { dialogs++; d.dismiss(); });
            await pg.click(`dialog[open] [data-so-del="${UID}"]`);
            assert.equal(dialogs, 0, 'pas de question');
            assert.equal(await pg.locator(`dialog[open] [data-so-row="views:${UID}"]`).count(), 0);
            assert.equal((await setting(pg)).custom.length, 0);
            await closeDlg(pg);
            const undo = pg.locator('.toast button, [class*="toast"] button').filter({hasText: /Annuler/}).first();
            await undo.click();
            await pg.waitForTimeout(200);
            assert.equal((await setting(pg)).custom[0].id, UID, '↶ Annuler le remet');
            assert.equal((await setting(pg)).custom[0].lb.f.notary, 'Pierre DURAND', 'avec son filtre');
        });

        await t('★ l’onglet ouvert au départ (au lieu du dernier ouvert)', async () => {
            await load(pg);
            await openOrg(pg);
            await pg.click('dialog[open] [data-so-def="views:heirs"]');
            assert.equal(await pg.getAttribute('dialog[open] [data-so-def="views:heirs"]', 'aria-pressed'), 'true');
            await closeDlg(pg);
            await pg.click('.succ-views [data-succ-view="mail"]'); await pg.waitForSelector('.succ-views [data-succ-view="mail"].is-active');
            await load(pg);
            assert.equal(await active(pg), 'heirs', 'au départ : Héritiers à contacter');
        });

        await t('« Liste | Fiches » : l’ordre des deux, et « Fiches » seul (la rangée disparaît, la liste passe en fiches)', async () => {
            await pg.click('.succ-views [data-succ-view="cases"]'); await pg.waitForSelector('[data-succ-brow]');
            await openOrg(pg);
            assert.deepEqual(await rows(pg, 'kinds'), ['list', 'cards']);
            await pg.click('dialog[open] [data-so-up="kinds:cards"]');
            assert.deepEqual(await rows(pg, 'kinds'), ['cards', 'list']);
            await pg.waitForSelector('.ui-listbar .ui-viewtoggle');
            assert.deepEqual(await pg.$$eval('.ui-listbar .ui-viewtoggle button', bs => bs.map(b => b.dataset.view)), ['cards', 'list']);
            await pg.uncheck('dialog[open] [data-so-show="kinds:list"]');
            assert.equal(await pg.isDisabled('dialog[open] [data-so-show="kinds:cards"]'), true, 'au moins une façon reste');
            await closeDlg(pg);
            await pg.waitForSelector('.ui-card[data-succ-brow], [data-succ-brow].ui-card, .ui-cards [data-succ-brow]', {state: 'attached'});
            assert.equal(await pg.isVisible('.ui-listbar .ui-viewtoggle'), false, 'la rangée Liste | Fiches disparaît');
            await openOrg(pg); await pg.check('dialog[open] [data-so-show="kinds:list"]'); await closeDlg(pg);
            assert.equal(await pg.isVisible('.ui-listbar .ui-viewtoggle'), true);
        });

        await t('« ↺ Comme au départ » : l’ordre, les montrés, le départ, Liste | Fiches ; l’onglet à moi reste (à la fin) ; ↶ Annuler', async () => {
            await openOrg(pg);
            await pg.uncheck('dialog[open] [data-so-show="views:mail"]');
            await pg.click('dialog[open] [data-so-reset]');
            assert.deepEqual(await rows(pg, 'views'), ['cases', 'heirs', 'mail', 'activite', UID]);
            assert.deepEqual(await rows(pg, 'kinds'), ['list', 'cards']);
            const s = await setting(pg);
            assert.deepEqual(s.views, {order: [], hidden: [], def: ''}); assert.deepEqual(s.kinds, {order: [], hidden: []}); assert.equal(s.custom.length, 1);
            assert.deepEqual(await tabs(pg), ['cases', 'heirs', 'mail', 'activite', UID]);
            await closeDlg(pg);
            await pg.locator('.toast button, [class*="toast"] button').filter({hasText: /Annuler/}).first().click(); await pg.waitForTimeout(200);
            assert.equal((await setting(pg)).views.def, 'heirs', '↶ Annuler');
            await openOrg(pg); await pg.click('dialog[open] [data-so-reset]'); await closeDlg(pg);
        });

        await t('un dossier : ⋯ → « Organiser les onglets… » : ordre, « Montrer », ★ l’onglet ouvert au départ', async () => {
            await pg.evaluate(id => window.LCNDA_EXT.successoral.openCase(id, 'dossier'), CID);
            await pg.waitForSelector('[data-succ-tab="dossier"].is-active', {state: 'attached'});
            const caseTabs = () => pg.$$eval('.succ-tabrow > [data-succ-tab]', bs => bs.map(b => b.dataset.succTab));
            const before = await caseTabs();
            assert.ok(before.includes('journal') && before.includes('tree'), before.join(','));
            await openOrg(pg);
            assert.deepEqual(await rows(pg, 'tabs'), before);
            assert.equal(await pg.locator('dialog[open] [data-so-new]').count(), 0, 'pas d’onglet à moi dans un dossier');
            await pg.click('dialog[open] [data-so-up="tabs:tree"]');
            await pg.uncheck('dialog[open] [data-so-show="tabs:journal"]');
            await pg.click('dialog[open] [data-so-def="tabs:pieces"]');
            await closeDlg(pg);
            const now = await caseTabs();
            assert.ok(!now.includes('journal'), 'Journal masqué');
            assert.ok(now.indexOf('tree') < now.indexOf('people'), 'Arbre monté : ' + now.join(','));
            await shot(pg, 'case-1440');
            await pg.evaluate(() => window.LCNDA_EXT.successoral.openCase(0));
            await pg.waitForSelector('.succ-views');
            await pg.evaluate(id => window.LCNDA_EXT.successoral.openCase(id), CID);
            await pg.waitForSelector('[data-succ-tab="pieces"].is-active', {state: 'attached'});
            assert.equal(await pg.$eval('.succ-tabrow .is-active', b => b.dataset.succTab), 'pieces', '★ au départ');
            // réglage « par familles » : l'ordre choisi dans la famille, l'onglet masqué n'y est pas
            await post({op: 'settings_save', settings: {p2: {tabs_layout: 'families'}}});
            await pg.evaluate(async () => { await window.LCNDA_EXT.succPlus2.loadSettings?.(true); window.LCNDA_EXT.successoral.refresh(); });
            await pg.waitForSelector('[data-succ-fam="suivi"]');
            await pg.click('[data-succ-fam="suivi"]'); await pg.waitForSelector('.succ-subtabs [data-succ-tab="fees"]');
            const fam = await pg.$$eval('.succ-subtabs [data-succ-tab]', bs => bs.map(b => b.dataset.succTab));
            assert.ok(fam.includes('fees') && !fam.includes('journal'), 'famille 🕓 Suivi sans le Journal masqué : ' + fam.join(','));
            await post({op: 'settings_save', settings: {p2: {tabs_layout: 'line'}}});
            await pg.evaluate(async () => { await window.LCNDA_EXT.succPlus2.loadSettings?.(true); });
            await openOrg(pg); await pg.click('dialog[open] [data-so-reset]'); await closeDlg(pg);
            assert.deepEqual((await setting(pg)).tabs, {order: [], hidden: [], def: ''});
            await pg.evaluate(() => window.LCNDA_EXT.successoral.openCase(0));
            assert.deepEqual(errs, [], 'aucune erreur JS');
        });
        await ctx.close();

        await t('un dossier en fenêtre étroite : aucun onglet coupé ; ceux qui ne tiennent pas en entier sont dans « Plus ▾ » (le nombre juste), l’onglet ouvert reste visible', async () => {
            const {ctx: c3, pg: p3, errs: e3} = await newCtx(1400, 900);
            await p3.goto(base + '#successoral'); await p3.waitForFunction(() => window.LCNDA_EXT?.successoral, null, {timeout: 30000});
            for (const [wd, tab] of [[1400, 'dossier'], [1000, 'journal'], [760, 'dossier'], [500, 'journal']]) {
                await p3.setViewportSize({width: wd, height: 900});
                await p3.evaluate(([id, k]) => window.LCNDA_EXT.successoral.openCase(id, k), [CID, tab]);
                await p3.waitForSelector(`[data-succ-tab="${tab}"].is-active`, {state: 'attached'});
                await p3.waitForTimeout(250);
                const r = await p3.evaluate(() => { const bar = document.querySelector('.succ-tabbar[data-succ-layout="line"]'), row = bar.querySelector('.succ-tabrow'), more = bar.querySelector('[data-succ-more]');
                    const rr = row.getBoundingClientRect(), mr = more.hidden ? null : more.getBoundingClientRect(), all = [...row.children];
                    const shown = all.filter(b => b.getBoundingClientRect().width > 0), hidden = all.filter(b => !b.getBoundingClientRect().width);
                    return {cut: shown.filter(b => { const x = b.getBoundingClientRect(); return x.left < rr.left - 1 || x.right > rr.right + 1 || (mr && x.right > mr.left + 1); }).map(b => b.dataset.succTab),
                        hidden: hidden.map(b => b.dataset.succTab), n: more.hidden ? 0 : +(more.querySelector('[data-succ-moren]').textContent || 0), active: shown.some(b => b.classList.contains('is-active')), side: document.documentElement.scrollWidth > innerWidth + 1}; });
                assert.deepEqual(r.cut, [], `${wd} px : onglets coupés ${r.cut}`);
                assert.equal(r.n, r.hidden.length, `${wd} px : « Plus » compte ${r.n}, cachés ${r.hidden}`);
                assert.ok(r.active, `${wd} px : l’onglet ouvert est visible`);
                assert.ok(!r.side, `${wd} px : pas de défilement de côté`);
                if (wd === 500) assert.ok(r.hidden.length > 0, 'à 500 px, des onglets passent dans « Plus »');
            }
            assert.deepEqual(e3, []); await c3.close();
        });
        await t('390 px : la fenêtre et la page sans défilement de côté, un onglet à moi ouvert', async () => {
            const {ctx: c2, pg: p2, errs: e2} = await newCtx(390, 844);
            await p2.goto(base + '#successoral'); await p2.waitForFunction(() => window.LCNDA_EXT?.succOnglets, null, {timeout: 30000});
            await p2.evaluate(k => localStorage.setItem(k, JSON.stringify({v: 1, views: {order: ['u_abc1', 'cases'], hidden: [], def: 'u_abc1'}, custom: [{id: 'u_abc1', base: 'heirs', name: 'À relancer', icon: '⏰', lb: {q: '', f: {}, sort: 'todo', view: 'list'}}]})), KEY);
            await load(p2);
            assert.equal(await active(p2), 'u_abc1', 'ouvert sur l’onglet à moi (★)');
            await p2.waitForSelector('[data-so-banner]');
            assert.equal(await noSide(p2), true, 'la page');
            await openOrg(p2);
            assert.equal(await p2.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= window.innerWidth + 1; }), true, 'la fenêtre');
            assert.equal(await noSide(p2), true);
            await shot(p2, 'org-390');
            await closeDlg(p2);
            assert.deepEqual(e2, []); await c2.close();
        });

        await t('mode consultation : rien à organiser (lecture seule), le réglage ne change pas', async () => {
            const {ctx: c3, pg: p3, errs: e3} = await newCtx();
            await load(p3);
            const before = await p3.evaluate(k => localStorage.getItem(k), KEY);
            await p3.evaluate(() => { document.body.classList.add('is-kiosk'); window.LCNDA_EXT.successoral.render(); });
            await p3.waitForTimeout(300);
            assert.equal(await p3.locator('[data-succ-org]').count(), 0, 'pas d’entrée');
            const res = await p3.evaluate(async () => { const O = window.LCNDA_EXT.succOnglets; const d = O.open('page', [['cases', 'Dossiers']], () => {}); const c = await O.editCustom(null); return [d, c, !!document.querySelector('dialog[open]')]; });
            assert.deepEqual(res, [null, null, false]);
            await p3.evaluate(() => { window.LCNDA_GUEST = true; document.body.classList.remove('is-kiosk'); });
            assert.equal(await p3.evaluate(() => window.LCNDA_EXT.succOnglets.open('page', [['cases', 'Dossiers']], () => {})), null, 'LCNDA_GUEST');
            assert.equal(await p3.evaluate(k => localStorage.getItem(k), KEY), before);
            assert.deepEqual(e3, []); await c3.close();
        });

        await t('les fichiers : script chargé (index.php), textes traduits (TSV)', async () => {
            const idx = fs.readFileSync(path.join(root, 'index.php'), 'utf8');
            assert.match(idx, /heritage-successoral-onglets\.js\?v=\d+/);
            const tsv = fs.readFileSync(path.join(root, 'assets/i18n/src/successoral-onglets.tsv'), 'utf8');
            for (const s of ['Organiser les onglets…', '＋ Faire un onglet à moi', 'Créer l’onglet']) assert.ok(tsv.includes(s + ' ¦'), s);
        });
    } finally { await browser.close(); proc.kill(); }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
