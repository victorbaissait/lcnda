'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🌗 🎨 🖱 🌐 Diagrammes : thème clair ou sombre, style de départ par sorte, chiffres au survol, export en page web
 * (maquette docs/design/diagrammes-theme-survol-web.html ; assets/js/heritage-diagram-theme-survol.js)
 *     flock …/browser.lock node tests/test-diagrammes-theme-survol.js
 *  0. serveur : genealogie-diagrammes-affichage et genealogie-diagrammes-styles-sortes nettoyés (lib/settings.php), dans les
 *     réglages par défaut du site (app.js SITE_DEFAULT_KEYS et api.php site_defaults_allowed_keys) ;
 *  1. thème : « Comme l’app » suit le thème de l’app tout de suite (fond, textes ; les couleurs des séries ne bougent pas),
 *     « Toujours clair » garde le clair dans l’app sombre ; « Comme à l’écran » à l’export écrit les couleurs dans le fichier ;
 *  2. style par sorte : Réglages → Écrans → 📊 Diagrammes, une sorte prend un style (un nouveau diagramme de cette sorte le prend,
 *     pas les autres sortes) ; « 💾 Ce style pour cette sorte » dans ⚙️ Personnaliser ; « ↺ Tout comme au départ » et « ↶ Annuler » ;
 *  3. survol : valeur, %, 3 personnes au plus puis « et N autres » ; la vivante (Zoé VALOMBRE) et la fiche confidentielle
 *     (Notaire VALOMBRE) jamais nommées ; Tab → aria-label avec les mêmes chiffres ; rien à l’impression ; « Un clic ouvre la liste
 *     complète » (coupé au départ, éteint en consultation) ;
 *  4. ⤓ Exporter → 🌐 Page web (.html) : un seul fichier, règle CSP sans réseau, aucune adresse http(s), aucun nom ; dans un
 *     navigateur : aucune requête, la bulle au survol, le zoom, la légende qui cache une série ; 📐 l’atelier proposé à côté ;
 *  5. 390 px (sombre) : la page Réglages et ⚙️ Personnaliser ne débordent pas ; aucune erreur JavaScript.
 * Noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {start, sleep} = require('./prendre-depuis-seed.js');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const root = path.join(__dirname, '..');
let failed = 0, passed = 0;
const t = async (name, fn) => { try { await fn(); passed++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const SECRET = /VALOMBRE|Zoé|Notaire/;
const NAMES = /MAZAUD|LACOMBE|DURAND|VALOMBRE/;
const KEY = 'genealogie-diagrammes-affichage', SKEY = 'genealogie-diagrammes-styles-sortes';
// les naissances de 1780 : 6 personnes, dont la vivante (2) et la fiche confidentielle (4)
const COLS = {kind: 'columns', o: {title: 'Naissances et décès'}, series: [{name: 'Naissances'}, {name: 'Décès'}],
    rows: [{label: '1780', s0: 6, s1: 1, ids: '1,2,3,4,5,7'}, {label: '1790', s0: 2, s1: 3, ids: '9,11'}, {label: '1800', s0: 4, s1: 2}]};
const PIE = {kind: 'pie', o: {title: 'Les branches', style: 'vives'}, series: [{name: 'Personnes'}], rows: [{label: 'MAZAUD', s0: 12}, {label: 'Autres', s0: 30}]};

(async () => {
    const php = findPhp([devBundledPhp()]) || 'php';
    /* ═════ 0. Serveur ═════ */
    await t('serveur : les deux réglages sont nettoyés et font partie des réglages par défaut du site', async () => {
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
require 'lib/settings.php';
echo json_encode([
  diagrammes_affichage_clean_value('{"theme":"dark","x":1,"pct":false,"exp":"zz","click":"oui"}'),
  diagrammes_affichage_clean_value('[1]'),
  diagrammes_styles_sortes_clean_value('{"bars":"archive","parts":{"name":"Mon <b>","v":{"font":"Georgia","bad":{"x":[1,{"y":2}]}}},"zz":"vives","maps":"<script>"}'),
]);`], {cwd: root, encoding: 'utf8', env: {...process.env, GENEALOGY_SKIP_REFERENCE: '1'}});
        assert.equal(r.status, 0, r.stderr || r.stdout);
        const [a, b, c] = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.deepEqual(JSON.parse(a), {theme: 'dark', pct: false}, 'seulement les clés connues');
        assert.equal(b, null, 'une liste est refusée');
        const k = JSON.parse(c); assert.equal(k.bars, 'archive'); assert.equal(k.zz, undefined, 'sorte inconnue enlevée'); assert.equal(k.maps, undefined, 'un nom avec < > refusé');
        assert.equal(k.parts.v.font, 'Georgia');
        const app = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8'), apiPhp = fs.readFileSync(path.join(root, 'api.php'), 'utf8');
        for (const key of [KEY, SKEY]) { assert.ok(app.includes(`'${key}'`), 'app.js SITE_DEFAULT_KEYS : ' + key); assert.ok(apiPhp.includes(`'${key}'`), 'api.php : ' + key); }
    });

    const B = await start({viewport: {width: 1280, height: 900}});
    const {page: p, errs} = B;
    p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap/.test(m.text())) errs.push('console : ' + m.text()); });
    try {
        // une vivante et une fiche confidentielle dans la base d’essai
        const env = {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
        const up = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("UPDATE persons SET first_name='Zoé', last_name='VALOMBRE', living_status='living' WHERE id=2");
$pdo->exec("UPDATE persons SET first_name='Notaire', last_name='VALOMBRE', is_private=1 WHERE id=4"); echo 'ok';`], {cwd: root, encoding: 'utf8', env});
        assert.ok(String(up.stdout).includes('ok'), up.stderr || up.stdout);
        await p.waitForFunction(() => window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramTheme && window.LCNDA_EXT?.diagramPerso, null, {timeout: 30000});
        await p.waitForLoadState('networkidle').catch(() => {}); await sleep(1200);
        const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.diagramBulle?.close?.(); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); document.querySelectorAll('dialog.h-dg-dlg, dialog.dts-list-dlg, dialog.dfa-people').forEach(d => d.remove()); });
        const openSpec = async spec => { await closeAll(); await p.evaluate(s => window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Essai'}), spec); await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg'); await sleep(300); };
        const setTheme = mode => p.evaluate(m => { document.documentElement.dataset.theme = m; }, mode);
        const prev = 'dialog.h-dg-dlg[open] [data-dg-preview] svg[role="img"]';
        const svgState = () => p.$eval(prev, s => { const bg = s.querySelector('rect.dg-bg'); const bar = [...s.querySelectorAll('rect')].find(r => /1780/.test(r.querySelector('title')?.textContent || ''));
            return {th: s.getAttribute('data-lc-th'), bg: bg ? getComputedStyle(bg).fill : '', bgAttr: bg?.getAttribute('fill') || '', color: getComputedStyle(s).color, bar: bar ? getComputedStyle(bar).fill : ''}; });
        const lumOf = c => { const m = String(c).match(/(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)[ ,]+(\d+(?:\.\d+)?)/); return m ? (+m[1] + +m[2] + +m[3]) / 3 : -1; };
        await p.evaluate(([k, s]) => { localStorage.removeItem(k); localStorage.removeItem(s); }, [KEY, SKEY]);

        /* ═════ 1. Thème ═════ */
        await t('thème « Comme l’app » : clair puis sombre tout de suite ; les couleurs des séries ne changent pas', async () => {
            await setTheme('light'); await openSpec(COLS);
            const a = await svgState(); assert.equal(a.th, 'light'); assert.ok(lumOf(a.bg) > 200, 'fond clair : ' + a.bg);
            await setTheme('dark'); await p.waitForFunction(s => document.querySelector(s)?.getAttribute('data-lc-th') === 'dark', prev);
            const b = await svgState(); assert.ok(lumOf(b.bg) < 60, 'fond sombre : ' + b.bg); assert.ok(lumOf(b.color) > 180, 'texte clair : ' + b.color);
            assert.equal(b.bar, a.bar, 'la couleur de la série reste la même'); assert.equal(b.bgAttr, a.bgAttr, 'le dessin lui-même n’est pas réécrit (seulement à l’écran)');
            await setTheme('light'); await p.waitForFunction(s => document.querySelector(s)?.getAttribute('data-lc-th') === 'light', prev);
        });
        await t('thème : Réglages → Écrans → 📊 Diagrammes, radios « Comme l’app / Toujours clair / Toujours sombre » ; ✓ / ✗ ; export', async () => {
            await closeAll(); await B.go('maintenance', {maintenanceTab: 'design_diagrams'}); await p.waitForSelector('#workspace [data-dts-page] [data-dts-theme]');
            const radios = await p.$$eval('#workspace [data-dts-theme]', l => l.map(i => [i.value, i.checked, i.type]));
            assert.deepEqual(radios.map(r => r[0]), ['auto', 'light', 'dark']); assert.ok(radios[0][1], '« Comme l’app » au départ'); assert.ok(radios.every(r => r[2] === 'radio'));
            const txt = await p.$eval('#workspace [data-dts-page]', e => e.textContent);
            for (const s of ['Comme l’app', 'Toujours clair', 'Toujours sombre', 'Clair (pour imprimer)', 'Comme à l’écran', '✓', '✗', 'Réglages avancés']) assert.ok(txt.includes(s), s);
            assert.equal(await p.$eval('#workspace [data-dts-exp]', e => e.value), 'light', 'export clair au départ');
            assert.ok(await p.evaluate(() => (window.LCNDA_APP.defaultMaintenanceTabs || []).some(x => x[0] === 'design_diagrams')), 'onglet des Réglages');
            await p.check('#workspace [data-dts-theme][value="light"]');
            assert.deepEqual(await p.evaluate(k => JSON.parse(localStorage.getItem(k)), KEY), {theme: 'light'});
            await setTheme('dark'); await openSpec(COLS);
            const s = await svgState(); assert.equal(s.th, 'light', '« Toujours clair » dans l’app sombre'); assert.ok(lumOf(s.bg) > 200);
            // « Comme à l’écran » : écrit dans le fichier (attributs) ; clair : rien ne change
            const ex = await p.evaluate(spec => { const R = window.LCNDA_EXT.diagramRender, svg = R.svg(spec); return {dark: window.LCNDA_EXT.diagramTheme.exportSvg(svg, 'dark'), light: window.LCNDA_EXT.diagramTheme.exportSvg(svg, 'light'), raw: svg}; }, COLS);
            assert.match(ex.dark, /fill="#171a22"/, 'fond sombre écrit'); assert.doesNotMatch(ex.light, /#171a22/);
            const fills = x => (x.match(/fill="#[0-9a-f]{6}"/gi) || []).filter(f => !/171a22|ffffff|1d1d1f|e9edf5/i.test(f)).sort().join();
            assert.equal(fills(ex.dark), fills(ex.raw), 'les couleurs des séries restent');
            await p.evaluate(k => localStorage.removeItem(k), KEY); await setTheme('light');
        });

        /* ═════ 2. Style par sorte ═════ */
        await t('style par sorte : les colonnes prennent « Archive », pas les camemberts ; ↺ Tout comme au départ et ↶ Annuler', async () => {
            await closeAll(); await B.go('maintenance', {maintenanceTab: 'design_diagrams'}); await p.waitForSelector('#workspace [data-dts-fam="bars"]');
            const fams = await p.$$eval('#workspace [data-dts-fam]', l => l.map(s => s.dataset.dtsFam)); assert.deepEqual(fams, ['bars', 'parts', 'maps', 'trees', 'lines']);
            await p.selectOption('#workspace [data-dts-fam="bars"]', 'archive');
            assert.deepEqual(await p.evaluate(k => JSON.parse(localStorage.getItem(k)), SKEY), {bars: 'archive'});
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.diagramKindStyle('columns')?.id), 'archive');
            assert.equal(await p.evaluate(() => window.LCNDA_EXT.diagramKindStyle('pie')), null, 'les camemberts gardent le style de tous');
            await openSpec(COLS); assert.equal((await svgState()).bgAttr.toLowerCase(), '#f5ecd8', 'un nouveau diagramme en colonnes prend « Archive »');
            await openSpec({...PIE, o: {title: 'Parts'}}); assert.notEqual((await svgState()).bgAttr.toLowerCase(), '#f5ecd8', 'un camembert ne le prend pas');
            await closeAll(); await B.go('maintenance', {maintenanceTab: 'design_diagrams'}); await p.waitForSelector('#workspace [data-dts-kindreset]');
            await p.evaluate(() => document.querySelectorAll('.toast-region > *').forEach(x => x.remove())); // seulement le toast de ↺
            await p.click('#workspace [data-dts-kindreset]');
            assert.equal(await p.evaluate(k => localStorage.getItem(k), SKEY), null, 'tout comme au départ');
            const undo = await p.waitForSelector('.toast-region button:has-text("Annuler")', {timeout: 5000}); await undo.click(); await undo.dispose();
            await p.waitForFunction(k => /archive/.test(localStorage.getItem(k) || ''), SKEY);
            assert.equal(await p.$eval('#workspace [data-dts-fam="bars"]', s => s.value), 'archive', 'la liste suit ↶ Annuler');
            await p.evaluate(k => localStorage.removeItem(k), SKEY);
        });
        await t('style par sorte : « 💾 Ce style pour cette sorte » dans ⚙️ Personnaliser → 🎨 Style', async () => {
            await openSpec(PIE); await p.click('.h-dg-dlg [data-dg-tab="perso"]');
            await p.evaluate(() => document.querySelectorAll('.h-dg-dlg details').forEach(d => { d.open = true; }));
            await p.waitForSelector('.h-dg-dlg [data-dts-kindsave="parts"]', {timeout: 10000});
            await p.click('.h-dg-dlg [data-dts-kindsave="parts"]');
            assert.deepEqual(await p.evaluate(k => JSON.parse(localStorage.getItem(k)), SKEY), {parts: 'vives'});
            assert.ok(await p.$('.h-dg-dlg [data-dts-themebox]'), 'le thème aussi, dans le style');
            await p.evaluate(k => localStorage.removeItem(k), SKEY);
        });

        /* ═════ 3. Survol ═════ */
        const barSel = '[data-dts-bar="1780"]';
        const markBar = () => p.evaluate(s => { const svg = document.querySelector(s); const el = [...svg.querySelectorAll('rect')].find(r => /^1780/.test(r.querySelector('title')?.textContent || r.getAttribute('aria-label') || '') && /Naissances/.test(r.querySelector('title')?.textContent || r.getAttribute('aria-label') || ''));
            if (!el) return false; el.setAttribute('data-dts-bar', '1780'); el.scrollIntoView({block: 'center'}); const r = el.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2}; }, prev);
        await t('survol : valeur, %, 3 personnes puis « et N autres » ; la vivante et la fiche confidentielle jamais nommées', async () => {
            await openSpec(COLS); await p.waitForFunction(() => window.LCNDA_EXT.diagramBulle, null, {timeout: 15000}).catch(() => {});
            const at = await markBar(); assert.ok(at, 'la colonne 1780');
            await p.mouse.move(at.x - 3, at.y); await p.mouse.move(at.x, at.y);
            await p.waitForSelector('#dts-tip:not([hidden])'); await p.waitForFunction(() => !/…/.test(document.querySelector('#dts-tip [data-dts-people]')?.textContent || '…'), null, {timeout: 10000});
            const txt = await p.$eval('#dts-tip', e => e.textContent.replace(/\s+/g, ' '));
            assert.match(txt, /1780/); assert.match(txt, /6/); assert.match(txt, /%/); assert.match(txt, /et 3 autres/, txt);
            assert.match(txt, /LACOMBE|MAZAUD|DURAND/); assert.doesNotMatch(txt, SECRET, 'jamais la vivante ni la fiche confidentielle');
            assert.equal(await p.$eval('#dts-tip', e => e.getAttribute('role')), 'tooltip');
            await p.emulateMedia({media: 'print'}); assert.equal(await p.$eval('#dts-tip', e => getComputedStyle(e).display), 'none', 'rien à l’impression'); await p.emulateMedia({media: 'screen'});
            assert.equal(await p.$eval(prev, s => /dts-tip/.test(s.outerHTML)), false, 'la bulle n’est pas dans le dessin');
            await p.mouse.move(5, 5); await sleep(150);
        });
        await t('survol au clavier : Tab arrive sur la colonne, aria-label avec la valeur et le %, la bulle liée', async () => {
            const info = await p.$eval(barSel, e => ({tab: e.getAttribute('tabindex'), label: e.getAttribute('aria-label') || '', role: e.getAttribute('role')}));
            assert.equal(info.tab, '0'); assert.match(info.label, /1780/); assert.match(info.label, /%/); assert.doesNotMatch(info.label, NAMES);
            await p.focus(barSel); await p.waitForSelector('#dts-tip:not([hidden])');
            assert.equal(await p.$eval(barSel, e => e.getAttribute('aria-describedby')), 'dts-tip');
            await p.keyboard.press('Escape'); await p.waitForFunction(() => document.querySelector('#dts-tip')?.hidden !== false);
        });
        await t('survol : réglages (pourcentage, personnes) ; « Un clic ouvre la liste complète » sans les secrets ; éteint en consultation', async () => {
            await p.evaluate(k => localStorage.setItem(k, JSON.stringify({pct: false, people: false})), KEY);
            await openSpec(COLS);
            let at = await markBar(); await p.mouse.move(at.x - 2, at.y); await p.mouse.move(at.x, at.y); await p.waitForSelector('#dts-tip:not([hidden])');
            const txt = await p.$eval('#dts-tip', e => e.textContent); assert.doesNotMatch(txt, /%/); assert.doesNotMatch(txt, NAMES);
            await p.mouse.move(5, 5);
            await p.evaluate(k => localStorage.setItem(k, JSON.stringify({click: true})), KEY);
            at = await markBar(); await p.mouse.click(at.x, at.y);
            await p.waitForSelector('dialog.dts-list-dlg[open] [data-dts-open]', {timeout: 10000});
            const list = await p.$eval('dialog.dts-list-dlg[open]', e => e.textContent); assert.match(list, /LACOMBE|MAZAUD|DURAND/); assert.doesNotMatch(list, SECRET);
            await p.evaluate(() => document.querySelectorAll('dialog.dts-list-dlg').forEach(d => d.remove()));
            await closeAll(); await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await B.go('maintenance', {maintenanceTab: 'design_diagrams'}); await p.waitForSelector('#workspace [data-dts-sv="click"]', {state: 'attached'});
            const k = await p.$eval('#workspace [data-dts-sv="click"]', e => ({d: e.disabled, c: e.checked})); assert.deepEqual(k, {d: true, c: false}, 'éteint en consultation');
            assert.ok(await p.$eval('#workspace [data-dts-theme][value="dark"]', e => e.disabled), 'rien ne se change en consultation');
            await p.evaluate(() => document.body.classList.remove('is-kiosk')); await p.evaluate(k2 => localStorage.removeItem(k2), KEY);
        });

        /* ═════ 4. Page web ═════ */
        await t('⤓ Exporter → 🌐 Page web (.html) : un seul fichier, sans réseau ni adresse, sans noms ; 📐 l’atelier à côté', async () => {
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            await openSpec(COLS); await p.click('.h-dg-dlg [data-dg-expdlg]'); await p.waitForSelector('dialog.ui-export[open] .ui-export-fmt[data-fmt="page"]');
            const fmts = await p.$$eval('dialog.ui-export[open] .ui-export-fmt', l => l.map(b => b.dataset.fmt));
            assert.ok(fmts.includes('page')); assert.ok(fmts.includes('layout'), '📐 Atelier de mise en page : ' + fmts);
            await p.click('dialog.ui-export[open] .ui-export-fmt[data-fmt="page"]');
            assert.match(await p.$eval('dialog.ui-export[open] [data-ui-go]', e => e.textContent), /Page web \(\.html\)/);
            assert.equal(await p.$eval('dialog.ui-export[open] [data-ui-field="theme"]', e => e.hidden), false, '« À l’export : clair / comme à l’écran »');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog.ui-export[open] [data-ui-go]')]);
            const file = path.join(B.tmp, 'page.html'); await dl.saveAs(file); await dl.delete().catch(() => {});
            const html = fs.readFileSync(file, 'utf8');
            assert.match(html, /^<!doctype html>/i); assert.match(html, /<svg/); assert.match(html, /Content-Security-Policy" content="default-src 'none'/);
            assert.doesNotMatch(html, /https?:\/\//i, 'aucune adresse'); assert.doesNotMatch(html, NAMES, 'aucun nom'); assert.doesNotMatch(html, /Zoé|Notaire/);
            assert.doesNotMatch(html, /<(img|iframe|link|object|embed)\b/i); assert.doesNotMatch(html, /\bdata-(dfa|bl)-/); assert.doesNotMatch(html, /\son(click|load|error|mouseover)=/i);
            // dans un navigateur, hors de l’app
            const ctx2 = await B.browser.newContext({viewport: {width: 390, height: 844}}), q = await ctx2.newPage(), reqs = [], perr = [];
            q.on('request', r => { if (r.url() !== 'file://' + file) reqs.push(r.url()); }); q.on('pageerror', e => perr.push(e.message));
            await q.goto('file://' + file); await sleep(300);
            const m = await q.evaluate(() => { const el = [...document.querySelectorAll('[data-tip]')].find(x => /1780/.test(x.getAttribute('data-tip'))); el.scrollIntoView({block: 'center'}); const r = el.getBoundingClientRect(); return {x: r.left + r.width / 2, y: r.top + r.height / 2, label: el.getAttribute('aria-label'), tab: el.getAttribute('tabindex')}; });
            assert.match(m.label, /1780/); assert.equal(m.tab, '0');
            await q.mouse.move(m.x, m.y); await q.waitForSelector('#tip:not([hidden])');
            assert.match(await q.$eval('#tip', e => e.textContent), /1780/);
            const legend = await q.$$eval('#lg button', l => l.map(b => [b.textContent.trim(), b.getAttribute('aria-pressed')]));
            assert.ok(legend.length >= 2, 'légende : ' + JSON.stringify(legend));
            await q.click('#lg button >> nth=1'); assert.equal(await q.$eval('#lg button >> nth=1', b => b.getAttribute('aria-pressed')), 'false', 'la série se cache');
            assert.ok(await q.$eval('#c', c => c.querySelectorAll('.off').length > 0), 'des marques cachées');
            const w0 = await q.$eval('#c svg', s => s.getBoundingClientRect().width); await q.click('#zin'); const w1 = await q.$eval('#c svg', s => s.getBoundingClientRect().width);
            assert.ok(w1 > w0, `zoom ${w0} → ${w1}`);
            assert.ok(await q.$('h1'), 'titre'); assert.ok(await q.$('figcaption, #d'), 'source ou description');
            assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'page web à 390 px sans défilement de côté');
            assert.deepEqual(reqs, [], 'aucune requête'); assert.deepEqual(perr, [], 'aucune erreur dans la page');
            await ctx2.close();
        });

        /* ═════ 5. 390 px, sombre ═════ */
        await t('390 px en sombre : Réglages → 📊 Diagrammes et ⚙️ Personnaliser ne débordent pas', async () => {
            await closeAll(); await p.setViewportSize({width: 390, height: 844}); await setTheme('dark');
            await B.go('maintenance', {maintenanceTab: 'design_diagrams'}); await p.waitForSelector('#workspace [data-dts-page]');
            await p.evaluate(() => document.querySelectorAll('#workspace details').forEach(d => { d.open = true; })); await sleep(200);
            const over = () => p.evaluate(() => ({doc: document.documentElement.scrollWidth, win: innerWidth, wide: [...document.querySelectorAll('[data-dts-page] *, .h-dg-dlg [data-dts-themebox] *, .h-dg-dlg [data-dts-svbox] *')].filter(e => e.getClientRects().length && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.tagName + '.' + e.className).slice(0, 5)}));
            let o = await over(); assert.ok(o.doc <= o.win + 1, JSON.stringify(o)); assert.deepEqual(o.wide, []);
            await openSpec(COLS); await p.click('.h-dg-dlg [data-dg-tab="perso"]');
            await p.evaluate(() => document.querySelectorAll('.h-dg-dlg details').forEach(d => { d.open = true; })); await sleep(300);
            o = await over(); assert.ok(o.doc <= o.win + 1, JSON.stringify(o)); assert.deepEqual(o.wide, []);
            await closeAll(); await setTheme('light'); await p.setViewportSize({width: 1280, height: 900});
        });
        await t('aucune erreur JavaScript', async () => { assert.deepEqual(errs.filter(e => !/tile\.openstreetmap|ERR_TUNNEL|net::/.test(e)), []); });
    } finally { await B.stop(); }
    console.log(`${failed ? '✗' : '✓'} diagrammes (thème, style par sorte, survol, page web) : ${passed} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
