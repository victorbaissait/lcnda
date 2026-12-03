#!/usr/bin/env node
/* ⚙︎ « Disposition des blocs » dans chaque onglet d'un dossier de succession (ui-page-blocs.js, réglage genealogie-succ-blocs) :
 *  - 📁 Dossier, 👥 Héritiers, ⚖️ Droit et parts, 🖨 Pour le notaire : ranger (↑ ↓, ⠿), la largeur, masquer, puis recharger → gardé ;
 *  - « ↺ Comme au départ » et « ↶ Annuler » (sans question) ; un bloc masqué reste dans la fenêtre ;
 *  - ✥ « Ranger sur la page » (⠿ glisser, ↑ ↓, la largeur, Montrer, sur le bloc lui-même) ;
 *  - 🖼 « Cadre… » dans le ⋯ de chaque bloc, une clé de cadre stable ;
 *  - la clé dans SITE_DEFAULT_KEYS (app.js, api.php), gardée par « 💾 toute l’app » (isAllKey), dans docs/reglages-inventaire.md ;
 *  - mode consultation : la disposition se voit, rien ne se change ; 390 px : rien ne dépasse, dans les 12 onglets.
 *   node tests/test-succ-blocs.js   (captures : SHOTS=/chemin node tests/test-succ-blocs.js) */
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

let fails = 0;
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null; /* pour relancer une partie seulement (par défaut : tout) */
const t = async (name, fn) => { if (ONLY && !ONLY.test(name) && !/^un dossier de succession|^aucune erreur/.test(name)) return; try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

(async () => {
    const phpPath = findPhp([devBundledPhp()]) || 'php';
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-succ-blocs-'));
    const env = {...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'};
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$ins = $pdo->prepare('INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(?,?,?,?,?)');
foreach ([[1,'Louis','MAZAUD','male','deceased'],[2,'Hélène','PEYRAT','female','deceased'],[10,'Marcel','MAZAUD','male','deceased'],[21,'Paul','MAZAUD','male','living'],[22,'Suzanne','MAZAUD','female','living'],[50,'Pierre','DURAND','male','living']] as $x) { $ins->execute($x); }
$tag = fn($t) => (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='$t' ORDER BY id LIMIT 1")->fetchColumn();
$ev = $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year) VALUES('person',?,?,?,?)");
foreach ([[1,'1900'],[2,'1902'],[10,'1938'],[21,'1940'],[22,'1941']] as $b) { $ev->execute([$b[0],$tag('BIRT'),$b[1],(int)$b[1]]); }
foreach ([[1,'1980'],[2,'1990'],[10,'3 mars 2026']] as $d) { $ev->execute([$d[0],$tag('DEAT'),$d[1],(int)substr($d[1],-4)]); }
$pdo->exec("INSERT INTO families(id,partner1_id,partner2_id) VALUES(100,1,2)");
$pdo->exec("INSERT INTO family_children(family_id,child_id) VALUES(100,10),(100,21),(100,22)");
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
    const open = async (w, h, tab = 'dossier') => {
        const ctx = await browser.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1});
        await ctx.addInitScript(() => { try { if (!localStorage.getItem('genealogie-usage')) { localStorage.setItem('genealogie-usage', JSON.stringify({usages: ['genealogie', 'successoral'], start: 'last'})); localStorage.setItem('genealogie-menu-successoral', '1'); } } catch (_) {} });
        const pg = await ctx.newPage(); const errs = [];
        pg.on('pageerror', e => errs.push(e.message));
        await pg.goto(base + '#successoral', {timeout: 120000}); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral && window.LCNDA_EXT?.succPlus2?.cfg, null, {timeout: 60000});
        await pg.evaluate(async () => { await window.LCNDA_EXT.succPlus2.loadSettings?.(true); });
        await pg.evaluate(([id, k]) => window.LCNDA_EXT.successoral.openCase(id, k), [CID, tab]);
        await pg.waitForSelector(`[data-succ-tab="${tab}"].is-active`, {timeout: 15000, state: "attached"}); await pg.waitForTimeout(300);
        return {ctx, pg, errs};
    };
    const noSide = pg => pg.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    const KEY = 'genealogie-succ-blocs';
    const tb = '[data-succ-tabbody]';
    const go = async (pg, tab) => {
        await pg.evaluate(([id, k]) => window.LCNDA_EXT.successoral.openCase(id, k), [CID, tab]);
        await pg.waitForSelector(`[data-succ-tab="${tab}"].is-active`, {timeout: 15000, state: 'attached'});
        await pg.waitForSelector(`${tb}.pb-flow[data-pb-root="${tab}"]`, {timeout: 15000, state: 'attached'}); await pg.waitForTimeout(250);
        if (tab === 'dossier') await pg.waitForSelector(`${tb} [data-bloc-key="ce_case"].pb-b`, {state: 'attached', timeout: 15000}).catch(() => {});
    };
    /** les blocs dans l'ordre montré : [{k, span, off}] */
    const blocks = pg => pg.evaluate(sel => [...document.querySelectorAll(`${sel} .pb-b`)].filter(el => el.closest('[data-succ-tabbody]') === document.querySelector(sel))
        .sort((a, b) => Number(a.style.order) - Number(b.style.order)).map(el => ({k: el.dataset.blocKey, span: el.style.getPropertyValue('--pb-span'), off: el.hidden})), tb);
    const shown = async pg => (await blocks(pg)).filter(b => !b.off).map(b => b.k);
    const setting = pg => pg.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), KEY);
    const reload = async (pg, tab) => { await pg.reload({timeout: 120000}); await pg.waitForFunction(() => window.LCNDA_EXT?.successoral && window.LCNDA_EXT?.pageBlocs, null, {timeout: 30000}); await pg.evaluate(async () => { await window.LCNDA_EXT.succPlus2?.loadSettings?.(true); }); await go(pg, tab); };
    const blockMenu = async (pg, k) => { const m = pg.locator(`${tb} [data-bloc-key="${k}"] .pb-more`).first(); await m.scrollIntoViewIfNeeded(); await m.click({force: true}); await pg.waitForSelector('.ui-actmenu', {timeout: 5000}).catch(async e => { throw new Error(`le ⋯ de « ${k} » : ${await pg.evaluate(k => { const b = document.querySelector(`[data-succ-tabbody] [data-bloc-key="${k}"] .pb-more`); const r = b.getBoundingClientRect(); const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return `${JSON.stringify(r)} ${at?.outerHTML.slice(0, 160)}`; }, k)}`); }); return pg.$$eval('.ui-actmenu .ui-actmenu-i', bs => bs.map(b => (b.querySelector('.ui-actmenu-l, b, span:nth-child(2)')?.textContent || b.textContent).trim())); };
    const pick = async (pg, re) => { const items = pg.locator('.ui-actmenu .ui-actmenu-i'); const n = await items.count(); for (let i = 0; i < n; i++) { if (re.test(await items.nth(i).innerText())) { await items.nth(i).click(); await pg.waitForTimeout(250); return true; } } throw new Error('pas d’entrée ' + re); };
    const closeMenu = async pg => { await pg.keyboard.press('Escape'); await pg.waitForTimeout(120); if (await pg.locator('.ui-actmenu').count()) await pg.mouse.click(5, 5); };
    const openDlg = async pg => { await pg.evaluate(() => window.LCNDA_EXT.pageBlocs.open(document.querySelector('[data-succ-tabbody]'))); await pg.waitForSelector('dialog[open] [data-pb-body]', {timeout: 5000}); };
    const closeDlg = async pg => { await pg.keyboard.press('Escape'); await pg.waitForTimeout(200); };
    const rowsDlg = pg => pg.$$eval('dialog[open] [data-pb-row]', rs => rs.map(r => r.dataset.pbRow));
    try {
        await t('un dossier de succession pour les essais', async () => {
            const c = await post({op: 'save', deceased_id: 10, notary_person_id: 50, number: '2026-014', opened_at: '2026-04-02'});
            assert.equal(c.status, 200, JSON.stringify(c.body)); CID = c.body.result.id;
        });
        const {ctx, pg, errs} = await open(1440, 900);

        await t('📁 Dossier : chaque bloc a sa clé stable (Chargé du dossier, Le défunt, Le mandat, Étude de notaire, Échéances, les 4 tuiles), ⋯ sur chacun', async () => {
            await pg.waitForSelector(`${tb} [data-bloc-key="ce_case"].pb-b`, {state: 'attached', timeout: 15000}); // 🏛 posée un peu après (heritage-complements.js) : rangée quand même
            const b = await blocks(pg), keys = b.map(x => x.k);
            for (const k of ['succ_au_box', 'defunt', 'mandat', 'ce_case', 'echeances', 'succ_tab_heirs', 'succ_tab_pieces', 'succ_tab_contacts', 'succ_dlgo']) assert.ok(keys.includes(k), `bloc ${k} : ${keys}`);
            assert.equal(b.find(x => x.k === 'defunt').span, '6'); assert.equal(b.find(x => x.k === 'succ_tab_heirs').span, '3'); assert.equal(b.find(x => x.k === 'echeances').span, '12');
            assert.equal(await pg.locator(`${tb} .pb-b`).count(), await pg.locator(`${tb} .pb-b .pb-more`).count(), 'un ⋯ par bloc');
            assert.equal(await pg.locator('[data-pb-open]').count(), 1, '« ⚙︎ Disposition des blocs… » dans le ⋯ d’en-tête du dossier');
            await shot(pg, 'succ-blocs-1-dossier');
        });

        await t('📁 Dossier, la fenêtre : ↓, largeur ⅓, « Montrer » décoché, ⠿ glisser ; le bloc masqué reste listé ; gardé après un rechargement', async () => {
            await pg.locator('[data-pb-open]').evaluate(b => b.click());
            await pg.waitForSelector('dialog[open] [data-pb-body]');
            const r0 = await rowsDlg(pg);
            assert.deepEqual(r0.slice(0, 3), ['succ_au_box', 'defunt', 'mandat']);
            await pg.click('dialog[open] [data-pb-down="succ_au_box"]');
            assert.deepEqual((await rowsDlg(pg)).slice(0, 2), ['defunt', 'succ_au_box']);
            await pg.click('dialog[open] [data-pb-wk="mandat"][data-pb-w="4"]');
            assert.equal(await pg.getAttribute('dialog[open] [data-pb-wk="mandat"][data-pb-w="4"]', 'aria-pressed'), 'true');
            await pg.uncheck('dialog[open] [data-pb-show="ce_case"]');
            assert.ok(await pg.locator('dialog[open] [data-pb-row="ce_case"].is-off').count(), 'le bloc masqué reste dans la liste');
            await pg.dragAndDrop('dialog[open] [data-pb-row="succ_dlgo"]', 'dialog[open] [data-pb-row="echeances"]');
            const r1 = await rowsDlg(pg); assert.ok(r1.indexOf('succ_dlgo') < r1.indexOf('echeances'), 'glisser : ' + r1);
            await shot(pg, 'succ-blocs-2-fenetre');
            await closeDlg(pg);
            const st = await setting(pg);
            assert.equal(st.dossier.width.mandat, '4'); assert.deepEqual(st.dossier.hidden, ['ce_case']); assert.equal(st.dossier.order[0], 'defunt');
            assert.ok(!(await shown(pg)).includes('ce_case'));
            await reload(pg, 'dossier');
            const b = await blocks(pg), s = b.filter(x => !x.off).map(x => x.k);
            assert.equal(s[0], 'defunt'); assert.equal(s[1], 'succ_au_box'); assert.ok(!s.includes('ce_case'));
            assert.ok(s.indexOf('succ_dlgo') < s.indexOf('echeances'));
            assert.equal(b.find(x => x.k === 'mandat').span, '4');
            await shot(pg, 'succ-blocs-3-dossier-range');
        });

        await t('↺ Comme au départ (sans question), puis ↶ Annuler : la disposition revient', async () => {
            await openDlg(pg);
            const before = await setting(pg);
            await pg.click('dialog[open] [data-pb-reset]');
            assert.equal(await pg.locator('dialog[open]').count(), 1, 'pas de question');
            assert.equal((await setting(pg)).dossier, undefined, 'plus rien de gardé pour cet onglet');
            assert.deepEqual((await rowsDlg(pg)).slice(0, 3), ['succ_au_box', 'defunt', 'mandat']);
            assert.ok((await shown(pg)).includes('ce_case'));
            await pg.click('dialog[open] [data-pb-undo]');
            assert.deepEqual(await setting(pg), before, '↶ Annuler');
            assert.ok(!(await shown(pg)).includes('ce_case'));
            assert.equal((await blocks(pg)).find(x => x.k === 'mandat').span, '4');
            await closeDlg(pg);
        });

        await t('👥 Héritiers, sur la page : ⋯ → Descendre, Largeur ½, Masquer (↶ Annuler dans le message) ; gardé après un rechargement', async () => {
            await go(pg, 'heirs');
            const k0 = (await shown(pg));
            assert.ok(['conjoint', 'ordres', 'heritiers', 'branches', 'hypothese', 'degres'].every(k => k0.includes(k)), String(k0));
            await blockMenu(pg, 'conjoint'); await pick(pg, /Descendre/);
            let s = await shown(pg); assert.ok(s.indexOf('ordres') < s.indexOf('conjoint'), String(s));
            await blockMenu(pg, 'branches'); await pick(pg, /Largeur/); await pick(pg, /1\/2/);
            await blockMenu(pg, 'degres'); await pick(pg, /Masquer/);
            assert.ok(!(await shown(pg)).includes('degres'));
            assert.ok(await pg.locator('.toast, [class*="toast"]').filter({hasText: /Annuler/}).count(), 'un « ↶ Annuler »');
            await reload(pg, 'heirs');
            s = await shown(pg); assert.ok(s.indexOf('ordres') < s.indexOf('conjoint')); assert.ok(!s.includes('degres'));
            assert.equal((await blocks(pg)).find(x => x.k === 'branches').span, '6');
            await openDlg(pg); assert.ok((await rowsDlg(pg)).includes('degres'), 'le bloc masqué reste dans la fenêtre'); await closeDlg(pg);
            await shot(pg, 'succ-blocs-4-heritiers');
        });

        await t('⚖️ Droit et parts : ✥ Ranger sur la page (⠿ glisser, ↑ ↓, largeur, Montrer sur le bloc) ; gardé après un rechargement', async () => {
            await go(pg, 'droit');
            const s0 = await shown(pg);
            assert.ok(['loi', 'notoriete', 'cascade', 'regime', 'testament', 'droits', 'etranger'].every(k => s0.includes(k)), String(s0));
            await blockMenu(pg, 'loi'); await pick(pg, /Ranger sur la page/);
            assert.ok(await pg.locator(`${tb}.is-pb-arranging .pb-note`).count(), 'le mode ranger');
            assert.equal(await pg.locator(`${tb} .pb-b > .pb-bar`).count(), await pg.locator(`${tb} .pb-b`).count(), 'une barre par bloc');
            await shot(pg, 'succ-blocs-5-ranger-sur-la-page');
            await pg.click(`${tb} [data-bloc-key="loi"] > .pb-bar [data-pb-bmove="1"]`);
            let s = await shown(pg);
            assert.equal(await pg.locator(`${tb} .ord-row, ${tb} .pb-b > .dnd-grip`).count(), 0, 'le ⠿ commun (heritage-dnd.js) ne touche pas aux blocs');
            assert.equal(s.indexOf('loi'), s0.indexOf('loi') + 1, 'loi descend d’un cran');
            await pg.selectOption(`${tb} [data-bloc-key="regime"] > .pb-bar [data-pb-bwidth]`, '6');
            await pg.uncheck(`${tb} [data-bloc-key="etranger"] > .pb-bar [data-pb-bshow]`);
            assert.ok(await pg.locator(`${tb} [data-bloc-key="etranger"].is-pb-ghost`).count(), 'masqué : grisé tant qu’on range');
            await pg.setViewportSize({width: 1440, height: 1800}); // les deux blocs à l'écran : la page ne défile pas pendant qu'on glisse
            await pg.locator(`${tb} [data-bloc-key="cascade"]`).evaluate(el => el.scrollIntoView({block: 'start'})); await pg.evaluate(() => window.scrollBy(0, -200)); await pg.waitForTimeout(150);
            const bb = await pg.locator(`${tb} [data-bloc-key="cascade"]`).boundingBox();
            await pg.dragAndDrop(`${tb} [data-bloc-key="testament"] > .pb-bar .pb-grip`, `${tb} [data-bloc-key="cascade"]`, {targetPosition: {x: 200, y: Math.max(8, bb.height * 0.4)}});
            await pg.setViewportSize({width: 1440, height: 900});
            s = (await blocks(pg)).map(x => x.k); assert.ok(s.indexOf('testament') < s.indexOf('cascade'), 'glisser : ' + s);
            await pg.click(`${tb} [data-pb-done]`);
            assert.equal(await pg.locator(`${tb} .pb-bar, ${tb} .pb-note`).count(), 0);
            await reload(pg, 'droit');
            const b = await blocks(pg), sh = b.filter(x => !x.off).map(x => x.k);
            assert.ok(!sh.includes('etranger')); assert.equal(b.find(x => x.k === 'regime').span, '6'); assert.ok(sh.indexOf('testament') < sh.indexOf('cascade')); assert.equal(sh.indexOf('loi'), s0.indexOf('loi') + 1);
        });

        await t('🖨 Pour le notaire : ordre, largeur, masquer par la fenêtre ; gardé après un rechargement', async () => {
            await go(pg, 'notary');
            const s0 = await shown(pg); assert.ok(s0.length >= 3 && s0.includes('pdf'), String(s0));
            await openDlg(pg);
            await pg.click(`dialog[open] [data-pb-up="pdf"]`);
            await pg.click('dialog[open] [data-pb-wk="pdf"][data-pb-w="8"]');
            await pg.uncheck(`dialog[open] [data-pb-show="${s0[s0.length - 1]}"]`);
            await closeDlg(pg);
            await reload(pg, 'notary');
            const b = await blocks(pg), sh = b.filter(x => !x.off).map(x => x.k);
            assert.equal(sh.indexOf('pdf'), s0.indexOf('pdf') - 1); assert.ok(!sh.includes(s0[s0.length - 1])); assert.equal(b.find(x => x.k === 'pdf').span, '8');
            const st = await setting(pg); assert.deepEqual(Object.keys(st).sort(), ['dossier', 'droit', 'heirs', 'notary'], 'un réglage par onglet, dans une seule clé');
        });

        await t('🖼 « Cadre… » dans le ⋯ de chaque bloc des 12 onglets ; la clé du cadre est stable (la même après un rechargement)', async () => {
            const tabs = await pg.$$eval('[data-succ-tab]', bs => [...new Set(bs.map(b => b.dataset.succTab))]);
            assert.ok(tabs.length >= 12, String(tabs));
            const fk = {};
            for (const tab of tabs) {
                await go(pg, tab);
                const keys = (await blocks(pg)).filter(x => !x.off).map(x => x.k);
                assert.ok(keys.length, 'des blocs dans ' + tab);
                for (const k of keys) {
                    const items = await blockMenu(pg, k);
                    assert.ok(items.some(x => /Cadre/.test(x)), `${tab}/${k} : ${items}`);
                    assert.equal(items.filter(x => /Cadre/.test(x)).length, 1, 'une seule entrée cadre');
                    await closeMenu(pg);
                    fk[`${tab}/${k}`] = await pg.evaluate(k => window.LCNDA_EXT.cadresPages.frameKey(document.querySelector(`[data-succ-tabbody] [data-bloc-key="${k}"]`)), k);
                    assert.ok(fk[`${tab}/${k}`], `clé de cadre de ${tab}/${k}`);
                }
            }
            await reload(pg, 'dossier');
            for (const tab of ['dossier', 'heirs', 'journal']) { await go(pg, tab); for (const [id, v] of Object.entries(fk).filter(([id]) => id.startsWith(tab + '/'))) assert.equal(await pg.evaluate(k => window.LCNDA_EXT.cadresPages.frameKey(document.querySelector(`[data-succ-tabbody] [data-bloc-key="${k}"]`)), id.split('/')[1]), v, id); }
            // un cadre posé sur « Le mandat » (seulement ici) : retrouvé et dessiné après un rechargement
            await go(pg, 'dossier');
            await blockMenu(pg, 'mandat'); await pick(pg, /^🖼|Cadre/);
            await pg.waitForSelector('.cadre-pop', {timeout: 5000});
            await shot(pg, 'succ-blocs-6-cadre');
            await closeMenu(pg); await pg.keyboard.press('Escape');
        });

        await t('la clé : SITE_DEFAULT_KEYS (app.js et api.php), « 💾 toute l’app » (isAllKey), l’inventaire ; aucune clé en -<nombre>', async () => {
            const keys = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8') + fs.readFileSync(path.join(root, 'api.php'), 'utf8');
            assert.equal((keys.match(/'genealogie-succ-blocs'/g) || []).length, 2);
            assert.equal(await pg.evaluate(k => window.LCNDA_EXT.settingsRegistry?.isAllKey(k), KEY), true);
            assert.ok(fs.readFileSync(path.join(root, 'docs/reglages-inventaire.md'), 'utf8').includes('`genealogie-succ-blocs`'));
            const ls = await pg.evaluate(() => Object.keys(localStorage));
            assert.deepEqual(ls.filter(k => /blocs/.test(k) && /-\d+$/.test(k)), []);
            const idx = fs.readFileSync(path.join(root, 'index.php'), 'utf8');
            assert.ok(/ui-page-blocs\.js\?v=\d+/.test(idx) && /page-blocs\.css\?v=\d+/.test(idx));
        });

        await t('un réglage abîmé ne casse rien (JSON faux, clés et largeurs inconnues ignorées)', async () => {
            await pg.evaluate(k => localStorage.setItem(k, JSON.stringify({dossier: {order: ['<x>', 'mandat', 5], hidden: 'echeances', width: {mandat: '7', defunt: '<b>'}}, '<p>': {}})), KEY);
            await go(pg, 'heirs'); await go(pg, 'dossier');
            const b = await blocks(pg); assert.ok(b.findIndex(x => x.k === 'mandat') >= 0); assert.ok(!b.find(x => x.k === 'echeances').off, 'hidden : pas une liste'); assert.equal(b.find(x => x.k === 'mandat').span, '6', 'largeur 7 refusée');
            await pg.evaluate(k => localStorage.setItem(k, '{pas du json'), KEY);
            await go(pg, 'heirs'); await go(pg, 'dossier');
            assert.ok((await blocks(pg)).length >= 9);
            await pg.evaluate(k => localStorage.setItem(k, JSON.stringify({dossier: {order: ['defunt', 'succ_au_box'], hidden: ['ce_case'], width: {mandat: '4'}}})), KEY);
        });

        await t('mode consultation : la disposition se voit, ni ⋯ ni fenêtre, rien ne change', async () => {
            const {ctx: c2, pg: p2, errs: e2} = await open(1440, 900);
            await p2.evaluate(k => localStorage.setItem(k, JSON.stringify({dossier: {order: ['defunt', 'succ_au_box'], hidden: ['ce_case'], width: {mandat: '4'}}})), KEY);
            await go(p2, 'heirs'); await go(p2, 'dossier');
            await p2.evaluate(() => { document.body.classList.add('is-kiosk'); });
            await p2.waitForSelector(`${tb}.pb-flow.is-pb-ro`, {state: 'attached'}); await p2.waitForTimeout(300);
            const before = await p2.evaluate(k => localStorage.getItem(k), KEY);
            const s = await shown(p2); assert.equal(s[0], 'defunt'); assert.ok(!s.includes('ce_case'));
            assert.equal(await p2.locator(`${tb} .pb-more, ${tb} .pb-bar`).count(), 0, 'pas de ⋯');
            if (await p2.locator('[data-pb-open]').count()) { await p2.locator('[data-pb-open]').evaluate(b => b.click()); await p2.waitForTimeout(200); assert.equal(await p2.locator('dialog[open]').count(), 0, 'l’entrée du ⋯ d’en-tête n’ouvre rien'); }
            const r = await p2.evaluate(() => { const P = window.LCNDA_EXT.pageBlocs, rt = document.querySelector('[data-succ-tabbody]'); const d = P.open(rt); P.arrange(rt, true); return [d, !!document.querySelector('dialog[open]'), rt.classList.contains('is-pb-arranging')]; });
            assert.deepEqual(r, [null, false, false]);
            await p2.evaluate(() => { window.LCNDA_GUEST = true; document.body.classList.remove('is-kiosk'); });
            await p2.waitForTimeout(400);
            assert.equal(await p2.locator(`${tb} .pb-more`).count(), 0, 'LCNDA_GUEST');
            assert.equal(await p2.evaluate(() => window.LCNDA_EXT.pageBlocs.open(document.querySelector('[data-succ-tabbody]'))), null);
            assert.equal(await p2.evaluate(k => localStorage.getItem(k), KEY), before);
            assert.deepEqual(e2, []); await c2.close();
        });

        await t('390 px : rien ne dépasse dans les 12 onglets (ni en rangeant sur la page, ni dans la fenêtre)', async () => {
            const {ctx: c3, pg: p3, errs: e3} = await open(390, 844);
            const tabs = await p3.$$eval('[data-succ-tab]', bs => [...new Set(bs.map(b => b.dataset.succTab))]);
            for (const tab of tabs) {
                await go(p3, tab);
                assert.ok(await noSide(p3), 'débordement : ' + tab);
                const wide = await p3.evaluate(sel => [...document.querySelectorAll(`${sel} .pb-b`)].filter(el => !el.hidden && el.getBoundingClientRect().right > window.innerWidth + 1).map(el => el.dataset.blocKey), tb);
                assert.deepEqual(wide, [], tab);
            }
            await go(p3, 'dossier');
            await shot(p3, 'succ-blocs-7-telephone');
            await p3.evaluate(() => window.LCNDA_EXT.pageBlocs.arrange(document.querySelector('[data-succ-tabbody]'), true)); await p3.waitForTimeout(200);
            assert.ok(await noSide(p3), 'en rangeant');
            await shot(p3, 'succ-blocs-8-telephone-ranger');
            await p3.evaluate(() => window.LCNDA_EXT.pageBlocs.arrange(document.querySelector('[data-succ-tabbody]'), false));
            await openDlg(p3);
            assert.ok(await p3.evaluate(() => { const d = document.querySelector('dialog[open]'); return d.scrollWidth <= d.clientWidth + 1 && d.getBoundingClientRect().right <= window.innerWidth + 1; }), 'la fenêtre');
            await shot(p3, 'succ-blocs-9-telephone-fenetre');
            await closeDlg(p3);
            assert.deepEqual(e3, []); await c3.close();
        });

        /* ── Partout ailleurs : le même rangement sur chaque page qui n'en a pas (genealogie-page-blocs) ── */
        const AKEY = 'genealogie-page-blocs';
        const goMod = async (p, m, set = {}) => { await p.evaluate(async ([m, set]) => { Object.assign(window.LCNDA_APP.state, set); await window.LCNDA_APP.setModule(m); }, [m, set]); await p.waitForTimeout(900); };
        const autoRoot = p => p.evaluate(() => { const r = document.querySelector('#workspace [data-pb-root][data-pb-auto]'); return r ? {page: r.dataset.pbRoot, flow: r.classList.contains('pb-flow'), keys: [...r.querySelectorAll(':scope > .pb-b, :scope .pb-unwrap > .pb-b')].sort((a, b) => Number(a.style.order || 0) - Number(b.style.order || 0)).map(b => b.dataset.blocKey), more: r.querySelectorAll('.pb-more').length} : null; });
        await t('Réglages → Connexions : rangé comme ailleurs (⋯ sur chaque bloc, « Disposition des blocs… » dans le ⋯ d’en-tête) ; la page reste dessinée comme avant tant que rien n’est rangé', async () => {
            await goMod(pg, 'maintenance', {maintenanceTab: 'connexions'});
            await pg.waitForSelector('#workspace [data-pb-root][data-pb-auto]', {state: 'attached', timeout: 15000});
            const a = await autoRoot(pg);
            assert.equal(a.page, 'maintenance.connexions'); assert.ok(a.keys.length >= 3, String(a.keys)); assert.equal(a.more, a.keys.length, 'un ⋯ par bloc');
            assert.equal(a.flow, false, 'rien de rangé : pas de grille, la page comme avant');
            assert.equal(await pg.locator('#workspace .page-header [data-pb-open]').count(), 1, 'entrée dans le ⋯ d’en-tête');
        });
        await t('Réglages → Connexions : ↓, largeur ½, masquer, puis recharger → gardé (genealogie-page-blocs) ; ↺ puis ↶', async () => {
            const a = await autoRoot(pg), [k0, k1, k2] = a.keys;
            await pg.locator('#workspace .page-header [data-pb-open]').evaluate(b => b.click());
            await pg.waitForSelector('dialog[open] [data-pb-body]');
            await pg.click(`dialog[open] [data-pb-down="${k0}"]`);
            await pg.click(`dialog[open] [data-pb-wk="${k2}"][data-pb-w="6"]`);
            await pg.uncheck(`dialog[open] [data-pb-show="${k1}"]`);
            await shot(pg, 'succ-blocs-10-reglages-fenetre');
            await closeDlg(pg);
            let st = await pg.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), AKEY);
            assert.ok(st['maintenance.connexions'], JSON.stringify(st)); assert.deepEqual(st['maintenance.connexions'].hidden, [k1]); assert.equal(st['maintenance.connexions'].width[k2], '6');
            await pg.reload({timeout: 120000}); await pg.waitForFunction(() => window.LCNDA_EXT?.pageBlocs && window.LCNDA_APP?.setModule, null, {timeout: 60000});
            await goMod(pg, 'maintenance', {maintenanceTab: 'connexions'});
            await pg.waitForSelector('#workspace [data-pb-root][data-pb-auto].pb-flow', {state: 'attached', timeout: 15000});
            const b = await autoRoot(pg), vis = await pg.evaluate(() => [...document.querySelectorAll('#workspace [data-pb-auto] .pb-b')].filter(x => !x.hidden).map(x => x.dataset.blocKey));
            assert.ok(!vis.includes(k1), 'masqué'); assert.ok(b.keys.indexOf(k1) >= 0, 'toujours listé');
            assert.ok(b.keys.indexOf(k1) < b.keys.indexOf(k0), 'ordre (↓) : ' + b.keys);
            assert.equal(await pg.evaluate(k => document.querySelector(`#workspace [data-bloc-key="${k}"]`).style.getPropertyValue('--pb-span'), k2), '6');
            assert.ok(await noSide(pg));
            await shot(pg, 'succ-blocs-11-reglages-range');
            await pg.evaluate(() => window.LCNDA_EXT.pageBlocs.open(document.querySelector('#workspace [data-pb-auto]'))); await pg.waitForSelector('dialog[open] [data-pb-body]');
            const before = await pg.evaluate(k => localStorage.getItem(k), AKEY);
            await pg.click('dialog[open] [data-pb-reset]');
            assert.equal((await pg.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), AKEY))['maintenance.connexions'], undefined);
            assert.equal((await autoRoot(pg)).flow, false, '↺ : la page comme avant');
            await pg.click('dialog[open] [data-pb-undo]');
            assert.equal(await pg.evaluate(k => localStorage.getItem(k), AKEY), before, '↶ Annuler');
            await closeDlg(pg);
            assert.equal(await pg.evaluate(k => window.LCNDA_EXT.settingsRegistry?.isAllKey(k), AKEY), true);
            const keys = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8') + fs.readFileSync(path.join(root, 'api.php'), 'utf8');
            assert.equal((keys.match(/'genealogie-page-blocs'/g) || []).length, 2);
            assert.ok(fs.readFileSync(path.join(root, 'docs/reglages-inventaire.md'), 'utf8').includes('`genealogie-page-blocs`'));
            await pg.evaluate(k => localStorage.setItem(k, '{}'), AKEY);
        });
        await t('inventaire : chaque onglet de l’app — rangé ici, déjà rangé avant, ou pas de blocs à ranger ; jamais de débordement, jamais d’erreur', async () => {
            const OWN = {dashboard: 'tableau de bord (widgets)', personnes: 'fiche d’une personne (sections et blocs)', animaux: 'fiche d’un animal (sections et blocs)', fiches: '📒 Fiches (✏️ Organiser)', graphiques: 'arbre : une seule grande surface', carte: 'carte : une seule grande surface', successoral: 'dossier de succession (ici, plus haut)'};
            const rows = [];
            for (const m of ['recherche', 'documents', 'donnees', 'tresors', 'paniers', 'diagrammes', 'chronologie', 'comparaison', 'catalogue', 'suivi', 'adn', 'enquetes', 'maintenance', ...Object.keys(OWN)]) {
                await goMod(pg, m, m === 'enquetes' ? {enquetesTab: 'battue', currentInvestigationId: 0} : m === 'maintenance' ? {maintenanceTab: 'connexions'} : {});
                const a = await autoRoot(pg), ex = await pg.evaluate(() => !!document.querySelector('#workspace [data-pb-root]:not([data-pb-auto])'));
                rows.push(`${m} : ${OWN[m] ? 'déjà rangé — ' + OWN[m] : a ? `rangé (${a.page}, ${a.keys.length} blocs)` : ex ? 'rangé (explicite)' : 'pas de blocs à ranger ici (vide, une liste ou une seule surface)'}`);
                assert.ok(await noSide(pg), 'débordement : ' + m);
            }
            console.log('    ' + rows.join('\n    '));
        });
        await t('mode consultation (pages de l’app) : ni ⋯ ni entrée', async () => {
            await goMod(pg, 'maintenance', {maintenanceTab: 'connexions'});
            await pg.waitForSelector('#workspace [data-pb-root][data-pb-auto]', {state: 'attached', timeout: 15000});
            await pg.evaluate(() => document.body.classList.add('is-kiosk')); await pg.waitForTimeout(500);
            assert.equal(await pg.locator('#workspace [data-pb-auto] .pb-more').count(), 0);
            assert.equal(await pg.evaluate(() => window.LCNDA_EXT.pageBlocs.open(document.querySelector('#workspace [data-pb-auto]'))), null);
            await pg.evaluate(() => document.body.classList.remove('is-kiosk')); await pg.waitForTimeout(300);
        });

        await t('aucune erreur JavaScript', async () => { assert.deepEqual(errs, []); });
        await ctx.close();
    } finally { await browser.close(); proc.kill(); }
    console.log(fails ? `✗ ${fails} en échec` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
