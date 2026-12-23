'use strict';
/* 🌗 Thème qui suit l’ordinateur, 🚪 écran d’ouverture, 👓 confort de lecture de la page de la famille, ↕ ordre des listes de la
 * colonne de gauche qui suit la base (maquette validée docs/design/reglages-noms-dates-theme.html, parties 3 à 6).
 *     node tests/test-reglages-ouverture-theme.js        (OUVERTURE_SHOTS=dossier pour garder des captures)
 * A. code : clés rangées (défauts du site, registre « toute l’app », inventaire), aucun script en ligne ni on…=, ni confirm / prompt / alert.
 * B. navigateur (Playwright, si présent ; noms fictifs MAZAUD, LACOMBE, DURAND, VALOMBRE) :
 *    1. 🌗 « Mon thème, toujours » au départ (l’ordinateur sombre ne change rien) ; « Suivre l’ordinateur » : sombre / clair en direct
 *       (page.emulateMedia, sans recharger) ; thème de nuit au choix (avancé) ; « ↶ Annuler ».
 *    2. 🚪 « Là où j’en étais » au départ ; « Toujours sur » tableau de bord, ma fiche, l’arbre, la carte, une fiche, un onglet à moi ;
 *       un lien direct gagne toujours ; le réglage dans Réglages → Menus, colonne et listes → Ouverture, avec « ↶ Annuler ».
 *    3. ↕ l’ancien « lcnda-side-order » (un seul ordinateur) est repris une fois sous « genealogie-side-order », qui part dans la base.
 *    4. 👓 page de la famille à 390 px : A+ jusqu’à 200 %, ◐ Contraste (aria-pressed), rien ne déborde, retenu après rechargement.
 *    5. aucune erreur JavaScript.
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
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`${failed ? '✗' : '✓'} réglages ouverture, thème, confort : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); };

(async () => {
    /* ═════ A. le code ═════ */
    await t('A. genealogie-start-screen : défaut du site (app.js et api.php), gardé par « toute l’app », dans l’inventaire', () => {
        assert.ok(read('assets/js/app.js').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1].includes("'genealogie-start-screen'"));
        assert.ok(read('api.php').match(/function site_defaults_allowed_keys\(\): array\s*\{[^\[]*return \[([\s\S]*?)\];/)[1].includes("'genealogie-start-screen'"));
        const inv = read('docs/reglages-inventaire.md');
        for (const k of ['genealogie-start-screen', 'genealogie-side-order', 'lcnda-famille-lecture-ici', 'themeMode']) assert.ok(inv.includes(k), k);
        assert.match(read('assets/js/heritage-studio.js'), /'lcnda-famille-lecture-ici', \/\/ /, 'le confort de lecture d’un proche n’entre pas dans « toute l’app »');
        assert.match(read('assets/js/app-reordonner.js'), /const KEY = 'genealogie-side-order';/);
        assert.match(read('assets/js/app.js'), /'lcnda-side-order':'genealogie-side-order'/, 'l’ancien nom est repris (SETTING_RENAMES)');
    });
    await t('A. pas de script en ligne, ni on…=, ni confirm / prompt / alert ; fichiers chargés avec leur ?v=', () => {
        for (const f of ['assets/js/app-ouverture.js', 'assets/js/app-famille.js']) {
            const s = read(f);
            assert.ok(!/\bon(click|change|input|load|error)\s*=/.test(s), `${f} : pas d’attribut on…=`);
            assert.ok(!/[^.\w](confirm|prompt|alert)\(/.test(s), `${f} : ni confirm, ni prompt, ni alert`);
        }
        const idx = read('index.php');
        assert.match(idx, /assets\/js\/app-ouverture\.js\?v=\d+/); assert.match(idx, /assets\/css\/reglages-ouverture\.css\?v=\d+/);
        assert.ok(!/style="/.test(read('assets/js/app-ouverture.js')), 'app-ouverture.js : pas de style en ligne');
    });

    /* ═════ B. le navigateur ═════ */
    const phpPath = findPhp([devBundledPhp()]);
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); finish(); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-ouverture-'));
    const shots = process.env.OUVERTURE_SHOTS || '';
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status,is_start) VALUES('Jeanne','MAZAUD','female','deceased',1),('Paul','LACOMBE','male','deceased',0),('Rose','DURAND','female','deceased',0),('Louis','VALOMBRE','male','deceased',0)"); $p = null;
require 'lib/bootstrap.php'; db();
echo 'ok';`], {cwd: root, encoding: 'utf8', env: envFor(tmp)});
    if (r.status !== 0) { console.error(r.stderr || r.stdout); process.exit(1); }
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const port = Number(process.env.OUVERTURE_PORT) || await freePort();
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env: envFor(tmp), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errs = [];
    const watch = (page, tag) => {
        page.on('pageerror', e => errs.push(`${tag} : ${e.message}`));
        page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile\.openstreetmap|Content Security Policy.*(tile|osm)/i.test(m.text())) errs.push(`${tag} console : ${m.text()}`); });
        page.on('dialog', d => { errs.push(`${tag} : une boîte du navigateur (${d.type()})`); d.dismiss(); });
    };
    const shot = async (page, name) => { if (shots) { fs.mkdirSync(shots, {recursive: true}); await page.screenshot({path: path.join(shots, name)}); } };
    const S = page => page.evaluate(() => { const st = window.LCNDA_APP.state; return {module: st.module, person: Number(st.currentPersonId) || 0, board: st.dashboardBoard || '', tab: st.maintenanceTab || '', graphMode: st.graphMode || ''}; });
    const theme = page => page.evaluate(() => ({dark: document.documentElement.dataset.theme === 'dark', bg: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()}));
    const setLS = (page, k, v) => page.evaluate(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); }, [k, v]);
    const ready = page => page.waitForFunction(() => window.LCNDA_APP?.state?.hasRendered, null, {timeout: 20000}).then(() => page.waitForTimeout(900));
    const toastUndo = async (page, re) => { const toast = page.locator('.toast', {hasText: re}).last(); await toast.waitFor({timeout: 4000}); await toast.locator('button', {hasText: 'Annuler'}).click(); await page.waitForTimeout(900); };
    try {
        /* ── 1. 🌗 thème ── */ // (OUVERTURE_SEUL=famille : seulement la page de la famille, pour aller vite)
        if (process.env.OUVERTURE_SEUL !== 'famille') {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 900}, colorScheme: 'light'});
        const page = await ctx.newPage(); watch(page, '1440');
        await page.goto(base, {waitUntil: 'load'}); await ready(page);
        await t('B1. au départ « Mon thème, toujours » : l’ordinateur passe en sombre, l’app ne change pas (comme avant)', async () => {
            assert.equal((await theme(page)).dark, false);
            await page.emulateMedia({colorScheme: 'dark'}); await page.waitForTimeout(400);
            assert.equal((await theme(page)).dark, false, 'aucun changement sans le choisir');
            await page.emulateMedia({colorScheme: 'light'});
        });
        await t('B1. Réglages → Thème et couleurs : « 🌗 Thème » en haut, trois choix avec « ✓ · ✗ » (dont « À heures fixes », maquette look-navigation-bilan.html), « Mon thème, toujours » coché, avancé replié', async () => {
            await page.goto(base + '#maintenance/look_theme'); await ready(page);
            await page.waitForSelector('#lc-theme-follow', {state: 'visible'});
            const info = await page.$eval('#lc-theme-follow', el => ({checked: el.querySelector('[name="themeMode"]:checked')?.value, n: el.querySelectorAll('[name="themeMode"]').length, pm: [...el.querySelectorAll('.lc-tf-pm')].map(x => x.textContent), adv: el.querySelector('details.lc-tf-adv')?.open, night: el.querySelector('[name="themeNight"]')?.value, day: el.querySelector('[name="themeDay"]')?.value, inForm: !!el.closest('#design-form')}));
            assert.deepEqual({checked: info.checked, n: info.n, adv: info.adv, night: info.night, day: info.day, inForm: info.inForm}, {checked: 'fixe', n: 3, adv: false, night: 'dark', day: '', inForm: true});
            assert.ok(await page.$eval('#lc-theme-follow', el => !!el.querySelector('[name="themeMode"][value="heures"]')), '« À heures fixes »');
            assert.ok(info.pm.every(x => /^✓ .+ · ✗ .+/.test(x)), info.pm.join(' | '));
        });
        await t('B1. « Suivre l’ordinateur » : sombre le soir, clair le jour, en direct (sans recharger) ; « ↶ Annuler »', async () => {
            await page.check('#lc-theme-follow [name="themeMode"][value="auto"]'); await page.waitForTimeout(1200);
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-design'))).themeMode, 'auto');
            const nav = await page.evaluate(() => (window.__navs = (window.__navs || 0) + 1));
            await page.emulateMedia({colorScheme: 'dark'}); await page.waitForTimeout(400);
            assert.equal((await theme(page)).dark, true, 'l’ordinateur passe en sombre → thème Sombre');
            assert.match(await page.textContent('#lc-theme-follow [data-tf-note]'), /🌙 soir/);
            await page.emulateMedia({colorScheme: 'light'}); await page.waitForTimeout(400);
            assert.equal((await theme(page)).dark, false, 'et revient en clair');
            assert.equal(await page.evaluate(() => window.__navs), nav, 'sans recharger la page');
            await page.emulateMedia({colorScheme: 'dark'}); await page.waitForTimeout(300);
            await toastUndo(page, /Réglage changé/);
            assert.equal((await theme(page)).dark, false, '↶ Annuler : de nouveau « Mon thème, toujours »');
            await page.emulateMedia({colorScheme: 'light'});
        });
        await t('B1. avancé : le thème de nuit au choix (Archive papier), suivi en direct ; retour au Sombre', async () => {
            await page.waitForSelector('#lc-theme-follow', {state: 'visible'});
            await page.check('#lc-theme-follow [name="themeMode"][value="auto"]'); await page.waitForTimeout(500);
            await page.click('#lc-theme-follow details.lc-tf-adv > summary');
            await page.selectOption('#lc-theme-follow [name="themeNight"]', 'archive'); await page.waitForTimeout(1200);
            await page.emulateMedia({colorScheme: 'dark'}); await page.waitForTimeout(400);
            const th = await theme(page);
            assert.equal(th.dark, false, 'Archive papier est un thème clair'); assert.equal(th.bg, '#f6f1e8');
            assert.match(await page.textContent('#lc-theme-follow [data-tf-sun-n]'), /Archive papier/);
            await page.selectOption('#lc-theme-follow [name="themeNight"]', 'dark'); await page.waitForTimeout(1200);
            assert.equal((await theme(page)).dark, true);
            await shot(page, 'theme-suivre-1440-sombre.png');
            await page.emulateMedia({colorScheme: 'light'}); await page.waitForTimeout(300);
            assert.equal((await theme(page)).dark, false);
        });
        await t('B1. le carré 🌓 Clair / sombre choisit à la main : il repasse en « Mon thème, toujours »', async () => {
            assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-design'))).themeMode, 'auto');
            assert.match(read('assets/js/app-carres-plus.js'), /themeMode: 'fixe', preset: 'dark'/);
        });
        // on remet « Mon thème, toujours » pour la suite
        await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.themeMode = 'fixe'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign(); });

        /* ── 2. 🚪 écran d’ouverture ── */
        const reopen = async (hash = '') => { await page.waitForTimeout(1300); await page.goto('about:blank'); await page.goto(base + hash, {waitUntil: 'load'}); await ready(page); return S(page); };
        await t('B2. au départ « Là où j’en étais » : l’app rouvre la dernière page (comme avant)', async () => {
            await page.goto(base + '#listes'); await ready(page);
            const s = await reopen();
            assert.equal(s.module, 'listes');
        });
        await t('B2. « Toujours sur : » le tableau de bord, ma fiche (⭐ MAZAUD), l’arbre centré sur elle, la carte, une fiche (DURAND), un onglet à moi', async () => {
            await setLS(page, 'genealogie-start-screen', {mode: 'fixed', target: 'dashboard'}); let s = await reopen();
            assert.equal(s.module, 'dashboard'); assert.equal(s.board, '');
            await setLS(page, 'genealogie-start-screen', {mode: 'fixed', target: 'me'}); s = await reopen();
            assert.deepEqual([s.module, s.person], ['personnes', 1]);
            await page.goto(base + '#personnes/2'); await ready(page);
            await setLS(page, 'genealogie-start-screen', {mode: 'fixed', target: 'tree'}); s = await reopen();
            assert.deepEqual([s.module, s.person], ['graphiques', 1], 'l’arbre, centré sur la personne de départ');
            assert.ok(['ancestors', 'descendants', 'hourglass', 'fan', 'lineage'].includes(s.graphMode), s.graphMode);
            await setLS(page, 'genealogie-start-screen', {mode: 'fixed', target: 'map'}); s = await reopen();
            assert.equal(s.module, 'carte');
            await setLS(page, 'genealogie-start-screen', {mode: 'fixed', target: 'person', person: {id: 3, name: 'Rose DURAND'}}); s = await reopen();
            assert.deepEqual([s.module, s.person], ['personnes', 3]);
            await setLS(page, 'genealogie-custom-tabs', [{id: 'ct_valombre1', name: 'Branche VALOMBRE', icon: '🌿'}]);
            await setLS(page, 'genealogie-start-screen', {mode: 'fixed', target: 'tab', tab: 'ct_valombre1'}); s = await reopen();
            assert.deepEqual([s.module, s.board], ['dashboard', 'ct_valombre1']);
        });
        await t('B2. un lien direct gagne toujours (#listes, #personnes/2)', async () => {
            await setLS(page, 'genealogie-start-screen', {mode: 'fixed', target: 'map'});
            let s = await reopen('#listes'); assert.equal(s.module, 'listes');
            s = await reopen('#personnes/2'); assert.deepEqual([s.module, s.person], ['personnes', 2]);
            s = await reopen(); assert.equal(s.module, 'carte', 'sans lien : le réglage');
        });
        await t('B2. Réglages → Menus, colonne et listes → « Ouverture » : choisir, aperçu (nom, jamais « Personne #id »), « ↶ Annuler »', async () => {
            await setLS(page, 'genealogie-start-screen', null);
            await page.goto(base + '#maintenance/nav_menus'); await ready(page);
            await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Ouverture'}).click(); await page.waitForTimeout(300);
            await page.waitForSelector('#lc-start-screen', {state: 'visible'});
            assert.equal(await page.$eval('#lc-start-screen [name="lc_start_mode"]:checked', e => e.value), 'last');
            assert.equal(await page.$$eval('#lc-start-screen .lc-tf-pm', els => els.filter(e => /^✓ .+ · ✗ .+/.test(e.textContent)).length), 2);
            await page.selectOption('#lc-start-screen [data-ss-target]', 'tree'); await page.waitForTimeout(700);
            assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem('genealogie-start-screen'))), {mode: 'fixed', target: 'tree'});
            assert.equal(await page.$eval('#lc-start-screen [name="lc_start_mode"]:checked', e => e.value), 'fixed');
            await page.waitForFunction(() => /MAZAUD/.test(document.querySelector('#lc-start-screen [data-ss-prev]')?.textContent || ''), null, {timeout: 5000});
            assert.ok(!/Personne #/.test(await page.textContent('#lc-start-screen')));
            await toastUndo(page, /L’app s’ouvrira sur l’arbre/);
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-start-screen')), null, '↶ Annuler : comme avant');
            assert.equal(await page.$eval('#lc-start-screen [name="lc_start_mode"]:checked', e => e.value), 'last');
            assert.equal(await page.$eval('#lc-start-screen', e => !e.classList.contains('reg-a-off') && e.offsetParent !== null), true, 'le cadre reste visible');
            // les autres onglets ne le montrent pas
            await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Menu'}).first().click(); await page.waitForTimeout(300);
            assert.equal(await page.$eval('#lc-start-screen', e => e.offsetParent === null), true);
        });
        await t('B2. 390 px : le cadre « Ouverture » ne déborde pas', async () => {
            const p2 = await ctx.newPage(); watch(p2, '390'); await p2.setViewportSize({width: 390, height: 844});
            await p2.goto(base + '#maintenance/nav_menus'); await ready(p2);
            await p2.evaluate(() => { const A = window.LCNDA_APP; A.state.regATab = {...(A.state.regATab || {}), nav_menus: 'Ouverture'}; A.renderDesignTools(); });
            await p2.waitForSelector('#lc-start-screen', {state: 'visible'}); await p2.waitForTimeout(500);
            const o = await p2.evaluate(() => { const b = document.getElementById('lc-start-screen').getBoundingClientRect(); return {right: b.right, w: document.documentElement.clientWidth, sw: document.documentElement.scrollWidth}; });
            assert.ok(o.right <= o.w + 1 && o.sw <= o.w + 1, JSON.stringify(o));
            await shot(p2, 'ouverture-390.png');
            await p2.close();
        });

        /* ── 3. ↕ ordre des listes de la colonne de gauche ── */
        await t('B3. l’ancien « lcnda-side-order » (un seul ordinateur) est repris une fois sous « genealogie-side-order », qui suit la base', async () => {
            const v = JSON.stringify({chronologie: {order: ['b', 'a'], hidden: ['c']}});
            await page.evaluate(() => { localStorage.removeItem('genealogie-side-order'); });
            await page.waitForTimeout(1500); // la suppression part dans la base
            await page.goto('about:blank');
            const p3 = await ctx.newPage(); watch(p3, 'reprise');
            await p3.addInitScript(v => { if (!sessionStorage.getItem('t-side')) { sessionStorage.setItem('t-side', '1'); localStorage.setItem('lcnda-side-order', v); localStorage.removeItem('genealogie-side-order'); localStorage.removeItem('lcnda-settings-renamed-v1'); } }, v);
            await p3.goto(base, {waitUntil: 'load'}); await ready(p3);
            assert.equal(await p3.evaluate(() => localStorage.getItem('genealogie-side-order')), v, 'repris sous le nouveau nom');
            assert.equal(await p3.evaluate(() => localStorage.getItem('lcnda-side-order')), v, 'l’ancien nom lit le nouveau');
            await p3.waitForTimeout(1800); // envoyé à la base (~1 s)
            await p3.close();
            const ctx2 = await browser.newContext({viewport: {width: 1200, height: 800}}); // « un autre ordinateur » : rien dans son navigateur
            const p4 = await ctx2.newPage(); watch(p4, 'autre ordinateur');
            await p4.goto(base, {waitUntil: 'load'}); await ready(p4);
            assert.equal(await p4.evaluate(() => (window.LCNDA_SETTINGS || {})['genealogie-side-order']), v, 'dans la base');
            assert.equal(await p4.evaluate(() => localStorage.getItem('genealogie-side-order')), v, 'et sur l’autre ordinateur');
            await ctx2.close();
        });
        await ctx.close();
        }

        /* ── 4. 👓 la page de la famille ── */
        await t('B4. page de la famille à 390 px : A− A+ ◐ Contraste (44 px), jusqu’à 200 % sans débordement, retenu après rechargement', async () => {
            const fctx = await browser.newContext({viewport: {width: 390, height: 844}});
            const fp = await fctx.newPage(); watch(fp, 'famille 390');
            const person = {person: {id: 7, name: 'Paul Antoine Marcel LACOMBE-VALOMBRE', last_name: 'LACOMBE', years: '1890 – 1962', locked: 0, pending: 0,
                facts: [{field: 'BIRT', label: 'Naissance', type: 'event', value: {date: '12 mars 1890', place: 'Saint-Germain-les-Belles-Filles-sur-Briance (Haute-Vienne)'}}, {field: 'occupation', label: 'Métier', type: 'text', value: 'Cultivateur, sabotier et marchand de bestiaux'}, {field: 'BURI', label: 'Inhumation', type: 'event', value: {date: '1962', place: 'Naves'}}],
                events: [{label: 'Recensement', date: '1906', place: 'Naves'}], parents: [{id: 8, name: 'Jeanne MAZAUD', years: '1860 – 1931'}], couples: [{spouse: {id: 9, name: 'Rose DURAND', years: '1895 – 1980'}, marriage: {date: '1919', place: 'Tulle'}, children: [{id: 10, name: 'Louis VALOMBRE', years: '1921 – 2001'}]}], photos: [], notes: ['Souvenir de la cousinade VALOMBRE : une très longue note sans espace-pour-voir-si-le-texte-passe-bien-à-la-ligne-même-à-deux-cents-pour-cent.']},
                can: {edit: 0, propose: 1, attach: 0}};
            // famille.php ne répond qu’aux appareils de la famille (réseau local) : la page est rendue ici comme fc_page() la rend
            // (mêmes fichiers, même CSP stricte : aucun script ni style en ligne), et ses réponses sont simulées
            await fp.route(/famille\.php$/, route => route.fulfill({status: 200, contentType: 'text/html; charset=utf-8',
                headers: {'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"},
                body: '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>👪 La famille</title><link rel="stylesheet" href="assets/css/famille.css?v=t"><script src="assets/js/app-i18n.js?v=t"></script></head><body class="fam-body"><main id="fam" class="fam" aria-live="polite"></main><script src="assets/js/app-famille.js?v=t"></script></body></html>'}));
            assert.match(read('lib/comptes_famille.php'), /<body class="fam-body"><main id="fam" class="fam" aria-live="polite"><\/main>/, 'la page simulée est celle de fc_page()');
            await fp.route(/famille\.php\?action=/, route => {
                const a = new URL(route.request().url()).searchParams.get('action');
                const body = a === 'state' ? {genealogy: 'Famille LACOMBE', g: 'x', device: 'Tablette de Paul', csrf: 'c', idle_min: 30, logged: true, account: {name: 'Paul', role: 'proposer', can_propose: 1}, home: 7} : a === 'person' ? person : {};
                route.fulfill({status: 200, contentType: 'application/json', body: JSON.stringify(body)});
            });
            await fp.goto(base + 'famille.php', {waitUntil: 'load'});
            await fp.waitForSelector('.fam-person h1'); await fp.waitForTimeout(300);
            const bar = await fp.$$eval('.fam-read button', els => els.map(b => ({t: b.textContent, w: b.getBoundingClientRect().width, h: b.getBoundingClientRect().height, p: b.getAttribute('aria-pressed')})));
            assert.deepEqual(bar.map(b => b.t), ['A−', 'A+', '◐ Contraste']);
            assert.ok(bar.every(b => b.w >= 44 && b.h >= 44), JSON.stringify(bar));
            assert.equal(bar[2].p, 'false');
            assert.equal(await fp.$eval('.fam-read', e => e.getAttribute('role')), 'toolbar');
            const over = () => fp.evaluate(() => ({sw: document.documentElement.scrollWidth, w: document.documentElement.clientWidth, wide: [...document.querySelectorAll('.fam-page *, .fam-top *, .fam-read *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth + 1 && !e.closest('.fam-tw')).map(e => e.className || e.tagName).slice(0, 5)}));
            const before = await fp.$eval('.fam-person h1', e => parseFloat(getComputedStyle(e).fontSize));
            for (let i = 0; i < 5; i++) { await fp.click('.fam-read [data-fam-fs="1"]'); await fp.waitForTimeout(80); } // 100 → 200 %, pas de 20
            assert.equal(await fp.evaluate(() => document.documentElement.classList.contains('fam-fs-200')), true, '200 % au plus');
            assert.equal(await fp.$eval('.fam-read [data-fam-fs="1"]', e => e.getAttribute('aria-disabled')), 'true');
            const after = await fp.$eval('.fam-person h1', e => parseFloat(getComputedStyle(e).fontSize));
            assert.ok(Math.abs(after / before - 2) < 0.01, `texte × 2 (${before} → ${after})`);
            assert.ok(await fp.locator('.fam-toast', {hasText: '200'}).locator('button', {hasText: 'Annuler'}).count(), '« ↶ Annuler »');
            await fp.click('.fam-read [data-fam-hc]'); await fp.waitForTimeout(150);
            assert.equal(await fp.$eval('.fam-read [data-fam-hc]', e => e.getAttribute('aria-pressed')), 'true');
            const hc = await fp.evaluate(() => ({bg: getComputedStyle(document.body).backgroundColor, ink: getComputedStyle(document.body).color, h1: getComputedStyle(document.querySelector('.fam-person h1')).color}));
            assert.deepEqual(hc, {bg: 'rgb(0, 0, 0)', ink: 'rgb(255, 255, 255)', h1: 'rgb(255, 225, 77)'});
            let o = await over(); assert.ok(o.sw <= o.w + 1 && !o.wide.length, '390 px à 200 % : rien ne déborde ' + JSON.stringify(o));
            await fp.click('.fam-pen'); await fp.waitForTimeout(200); // l’éditeur d’une ligne, à 200 %
            o = await over(); assert.ok(o.sw <= o.w + 1 && !o.wide.length, 'éditeur à 200 % ' + JSON.stringify(o));
            await shot(fp, 'famille-390-200-contraste.png');
            await fp.reload({waitUntil: 'load'}); await fp.waitForSelector('.fam-person h1'); await fp.waitForTimeout(200);
            assert.deepEqual(await fp.evaluate(() => ({fs: document.documentElement.classList.contains('fam-fs-200'), hc: document.documentElement.classList.contains('fam-hc'), pressed: document.querySelector('.fam-read [data-fam-hc]').getAttribute('aria-pressed'), key: JSON.parse(localStorage.getItem('lcnda-famille-lecture-ici'))})), {fs: true, hc: true, pressed: 'true', key: {fs: 200, hc: true}});
            await fp.click('.fam-read [data-fam-fs="-1"]'); await fp.waitForTimeout(100);
            assert.equal(await fp.evaluate(() => document.documentElement.classList.contains('fam-fs-180')), true, 'A− : 180 %');
            await fp.locator('.fam-toast button', {hasText: 'Annuler'}).click(); await fp.waitForTimeout(150);
            assert.equal(await fp.evaluate(() => document.documentElement.classList.contains('fam-fs-200')), true, '↶ Annuler : 200 %');
            await fctx.close();
        });
        await t('B4. rien ne change pour le propriétaire : l’app principale n’a ni les boutons ni la clé', async () => {
            const c = await browser.newContext({viewport: {width: 1200, height: 800}}); const p = await c.newPage(); watch(p, 'propriétaire');
            await p.goto(base, {waitUntil: 'load'}); await ready(p);
            assert.equal(await p.$('.fam-read'), null); assert.equal(await p.evaluate(() => document.documentElement.className.includes('fam-')), false);
            await c.close();
        });
        await t('B5. aucune erreur JavaScript, aucune boîte du navigateur', () => { assert.deepEqual(errs, []); });
    } finally {
        await browser.close().catch(() => {});
        proc.kill();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    finish();
})();
