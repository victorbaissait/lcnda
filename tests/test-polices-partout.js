'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🔤 Toutes les polices, partout (assets/js/app-fonts.js : LCNDA_FONTS, la liste unique et le sélecteur commun) :
 *   node tests/test-polices-partout.js          (POL_SHOTS=dossier : des captures, deviceScaleFactor 2)
 *  A. sans navigateur : la liste réunit celles de tous les outils (familles, polices embarquées), les 17 clés d'avant restent,
 *     une ancienne valeur gardée (clé, nom, pile CSS, « local:Nom », style propre à un outil) reste choisie, « Autre police… »
 *     et « Polices de mon ordinateur… » sont au bout de chaque menu.
 *  B. dans l'app : chaque outil qui fait choisir une police propose TOUTE la liste (autant que LCNDA_FONTS.all()) et garde
 *     l'ancienne valeur : Réglages → Apparence, Accessibilité, Trésors (🎨 Design, ciel, fond d'écran, faire-part, coloriage),
 *     Horloges, Carte à dessiner, Studio d'animation, et la fenêtre commune (Keynote, Mise en page, Montage, Tableur, Traitement
 *     de texte, Vectoriel, Site web, Tableaux…). Le bouton « Aa… » et « Autre police… » ouvrent la fenêtre commune (recherche,
 *     familles, aperçu, ★ favorites, récentes) ; la valeur, l'événement change, le clavier ; 390 px et thème sombre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.POL_SHOTS || '';
let failed = 0, count = 0;
const T0 = Date.now(); const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name, `(${Math.round((Date.now() - T0) / 1000)} s)`); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`${failed ? '✗' : '✓'} polices partout : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); };

(async () => {
    /* ═════ A. sans navigateur ═════ */
    const F = require('../assets/js/app-fonts.js');
    const OLD17 = ['', 'system', 'georgia', 'garamond', 'palatino', 'times', 'didot', 'arial', 'helvetica', 'verdana', 'trebuchet', 'tahoma', 'courier', 'script', 'comicsans', 'legible', 'dys'];
    const vals = h => [...h.matchAll(/<option value="([^"]*)"/g)].map(m => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&'));
    const selected = h => (h.match(/<option value="([^"]*)"[^>]* selected/) || [])[1]?.replace(/&quot;/g, '"');
    await t('la liste unique : toutes les polices des outils, en six familles, sans doublon ; les 17 clés d’avant restent', async () => {
        const keys = F.LIST.map(x => x[0]);
        assert.ok(F.LIST.length >= 90, `${F.LIST.length} polices`);
        assert.equal(new Set(keys).size, keys.length, 'clés uniques');
        const names = F.LIST.slice(1).map(r => F.nameOf(r[0]).toLowerCase()); assert.equal(new Set(names).size, names.length, 'noms uniques');
        OLD17.forEach(k => assert.ok(keys.includes(k), k));
        assert.deepEqual(F.GROUPS.map(g => g[0]), ['serif', 'sans', 'script', 'mono', 'deco', 'a11y']);
        F.GROUPS.forEach(([g]) => assert.ok(F.LIST.some(r => r[3] === g), g));
        // les listes d'avant : app-ui (APP_FONTS, COMMON_FONTS), Keynote, Mise en page, Livrets, Traitement de texte, Accessibilité, mode simple
        for (const n of ['Baskerville', 'Bodoni 72', 'Futura', 'Gill Sans', 'Optima', 'Avenir Next', 'Snell Roundhand', 'Zapfino', 'Lucida Handwriting', 'American Typewriter', 'Copperplate', 'Papyrus', 'Impact',
            'Calibri', 'Candara', 'Segoe UI', 'Old English Text MT', 'Consolas', 'Menlo', 'Luciole', 'Inter', 'Atkinson Hyperlegible', 'OpenDyslexic', 'Comic Sans MS', 'Courier New', 'Brush Script MT', 'Palatino Linotype', 'serif', 'monospace', 'cursive'])
            assert.ok(F.rowOf(n, 'name') && F.rowOf(n, 'name')[3] !== 'mine', 'dans la liste : ' + n);
        assert.ok(F.EMBED['Atkinson Hyperlegible'] && F.EMBED.OpenDyslexic, 'polices embarquées');
        assert.equal(F.count(), F.LIST.length - 1, 'sans « mes polices », tout = la liste');
    });
    await t('options() : en familles, une ancienne valeur reste choisie (clé, nom, pile CSS, local:, style d’un outil) ; « Autre police… » au bout', async () => {
        const h = F.options('georgia'); assert.equal(selected(h), 'georgia');
        const v = vals(h); assert.deepEqual(v.slice(0, -2), F.LIST.map(x => x[0]), 'la liste entière, dans l’ordre'); assert.deepEqual(v.slice(-2), [F.ACT_OTHER, F.ACT_PC]);
        assert.equal((h.match(/<optgroup /g) || []).length, 7, 'six familles + « Plus de polices »');
        assert.equal(selected(F.options('local:Ma Police', {first: null})), 'local:Ma Police');
        assert.equal(selected(F.options('baton', {first: null})), 'baton', 'une clé inconnue reste');
        assert.equal(selected(F.options('baton', {first: null, extra: [['baton', 'Bâton']], extraTop: true})), 'baton');
        assert.equal(selected(F.options('Garamond, "EB Garamond", Georgia, serif', {format: 'stack', first: null})), 'Garamond, "EB Garamond", Georgia, serif', 'pile d’un livret');
        assert.equal(selected(F.options('"Palatino Linotype", Palatino, serif', {format: 'stack', first: null})), '"Palatino Linotype", Palatino, serif', 'pile écrite autrement : gardée telle quelle');
        assert.equal(selected(F.options('Palatino', {format: 'name', first: null})), 'Palatino');
        assert.equal(selected(F.options('Ma Police', {format: 'name', first: null})), 'Ma Police');
        assert.equal(F.stack('local:Ma Police'), '"Ma Police",system-ui,sans-serif'); assert.equal(F.stack('legible'), '"Atkinson Hyperlegible",Verdana,Tahoma,"DejaVu Sans",sans-serif');
        assert.equal(F.stack('serif'), '', 'les clés gardées par d’autres outils (serif, mono, rounded…) ne sont pas prises');
        assert.doesNotMatch(F.options('', {actions: false}), /__lcf/);
    });

    /* ═════ B. dans l'app ═════ */
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— Playwright ou PHP absent : partie navigateur sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-polices-')); fs.mkdirSync(path.join(tmp, 'media'));
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: path.join(tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4' };
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), path.join(__dirname, 'tresors-design-seed.php')], { cwd: appRoot, encoding: 'utf8', env });
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch(), errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message + ' @ ' + String(e.stack || '').split('\n').slice(1, 3).join(' '))); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile|ERR_/.test(m.text())) errors.push(m.text()); }); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, { timeout }).catch(() => { throw new Error('attente : ' + what); });
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, name + '.png') }); };
    /** un menu de polices : ses polices (clés de la liste), sa valeur, son bouton « Aa… », ses deux lignes « Autre police… » */
    const menu = (p, sel) => p.$eval(sel, s => ({ keys: [...s.querySelectorAll('option[data-lcf-k]')].map(o => o.dataset.lcfK), value: s.value, n: s.querySelectorAll('option:not([data-lcf-act])').length,
        acts: [...s.querySelectorAll('option[data-lcf-act]')].map(o => o.dataset.lcfAct), btn: !!s.parentElement.querySelector(':scope > .lcf-btn'), all: window.LCNDA_FONTS.all().map(r => r[0]) }));
    const full = (m, what) => { const miss = m.all.filter(k => !m.keys.includes(k)); assert.equal(miss.length, 0, `${what} : il manque ${miss.slice(0, 5).join(', ')}`); assert.ok(m.n >= m.all.length, `${what} : ${m.n} ≥ ${m.all.length}`); };
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, deviceScaleFactor: SHOTS ? 2 : 1 });
        const page = await ctx.newPage(); watch(page);
        await page.goto(base);
        await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FONTS?.open && window.LCNDA_EXT?.tresors && window.LCNDA_EXT.tresorDesign, null, { timeout: 30000 });
        // des valeurs gardées avant ce changement (elles doivent rester choisies)
        await page.evaluate(() => {
            const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({ ...d, fontFamily: 'palatino' }));
            localStorage.setItem('lcnda-fond-ecran', JSON.stringify({ font: 'machine' })); localStorage.setItem('lcnda-coloriage', JSON.stringify({ font: 'ecole' }));
            localStorage.setItem('genealogie-horloges-style', JSON.stringify({ font: 'rounded' })); localStorage.setItem('genealogie-menu-tresors', '1');
            localStorage.setItem('genealogie-layout-fonts', JSON.stringify(['Police De Keynote'])); // « mes polices » d'avant (Keynote, Mise en page)
        });
        await page.reload(); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FONTS?.open && window.LCNDA_EXT?.tresors, null, { timeout: 30000 });
        const N = await page.evaluate(() => window.LCNDA_FONTS.count());
        await t(`« mes polices » d’avant (Keynote, Mise en page) sont dans la liste commune : ${N} polices`, async () => {
            assert.equal(N, F.LIST.length); assert.ok(await page.evaluate(() => window.LCNDA_FONTS.all().some(r => r[0] === 'local:Police De Keynote')));
        });

        await t('Réglages → Apparence : toute la liste, la police d’avant (Palatino) gardée ; « Aa » ouvre la fenêtre commune', async () => {
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'look_theme'; (A.state.regATab ||= {}).look_theme = 'Texte et liens'; A.setModule('maintenance'); });
            await page.waitForSelector('#font-family-select', { state: 'attached', timeout: 20000 });
            const m = await menu(page, '#font-family-select'); full(m, 'apparence'); assert.equal(m.value, 'palatino');
            // un seul endroit pour la police : le cadre « La police et la taille » (#lnv-font) ; le menu d’avant reste rempli derrière lui
            await page.click('#lnv-font [data-lnv-font-pick]'); await page.waitForSelector('dialog.lcf-dlg[open] .lcf-row');
            const ids = await page.$$eval('dialog.lcf-dlg .lcf-row', l => [...new Set(l.map(x => x.dataset.lcfId))]);
            assert.ok(ids.length >= N, `${ids.length} lignes`);
            assert.equal(await page.$eval('dialog.lcf-dlg .lcf-row.on', e => e.dataset.lcfId), 'palatino', 'la police en cours, marquée');
            await page.fill('dialog.lcf-dlg [data-lcf-q]', 'basker'); await page.waitForTimeout(200);
            await shot(page, 'fenetre-recherche-1400');
            const cut = await page.$$eval('dialog.lcf-dlg .lcf-row small, dialog.lcf-dlg .lcf-row .lcf-miss-t', l => l.filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent));
            assert.deepEqual(cut, [], 'aucune mention coupée (« pas sur cet ordinateur », « TAPÉE »)');
            assert.match(await page.$eval('dialog.lcf-dlg .lcf-row .lcf-name i', e => e.textContent), /Jeanne VALOMBRE — 1850/, 'l’aperçu : un nom de nos familles');
            await page.keyboard.press('Enter'); await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' });
            assert.equal(await page.inputValue('#font-family-select'), 'baskerville');
            await until(page, () => /Baskerville/.test(getComputedStyle(document.documentElement).getPropertyValue('--font-family')), null, 'appliquée à l’app');
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-recent-fonts'))[0]), 'Baskerville', 'récente');
            await page.evaluate(() => { const s = document.querySelector('#font-family-select'); s.value = 'palatino'; s.dispatchEvent(new Event('change', { bubbles: true })); });
        });

        await t('la fenêtre commune (UI.openFontPicker : Keynote, Mise en page, Montage, Tableur…) : familles, ★ favorite, recherche, « Autre police… »', async () => {
            await page.evaluate(() => { window.__pick = window.LCNDA_UI.openFontPicker({ value: 'Georgia', sample: 'Louise Borie' }); });
            await page.waitForSelector('dialog.ui-fontpick.lcf-dlg[open] .lcf-row');
            const r = await page.evaluate(() => ({ heads: [...document.querySelectorAll('dialog.lcf-dlg .lcf-gh')].map(x => x.textContent), n: document.querySelectorAll('dialog.lcf-dlg .lcf-row').length,
                font: getComputedStyle(document.querySelector('dialog.lcf-dlg .lcf-row[data-lcf-id="zapfino"] .lcf-name')).fontFamily }));
            for (const g of ['Avec empattement', 'Sans empattement', 'Écriture / manuscrite', 'Machine / chasse fixe', 'Décoratives / anciennes', 'Accessibilité', 'Mes polices']) assert.ok(r.heads.includes(g), g);
            assert.ok(r.n >= N, `${r.n} ≥ ${N}`); assert.match(r.font, /Zapfino/, 'chaque nom dans sa police');
            await page.click('dialog.lcf-dlg .lcf-row[data-lcf-id="didot"] [data-lcf-star]');
            assert.deepEqual(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-polices-favorites'))), ['didot']);
            await page.selectOption('dialog.lcf-dlg [data-lcf-fam]', 'fav'); await page.waitForTimeout(100);
            assert.deepEqual(await page.$$eval('dialog.lcf-dlg .lcf-row', l => l.map(x => x.dataset.lcfId)), ['didot'], '★ Favorites');
            await page.selectOption('dialog.lcf-dlg [data-lcf-fam]', ''); await page.fill('dialog.lcf-dlg [data-lcf-other]', 'Ma Belle Police'); await page.click('dialog.lcf-dlg [data-lcf-use]');
            assert.equal(await page.evaluate(() => window.__pick), 'Ma Belle Police', 'un nom tapé');
            assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-layout-fonts')).includes('Ma Belle Police')), 'gardée dans « mes polices »');
        });

        await t('Accessibilité : le raccourci « Aa Police » mène au seul choix (Texte et liens) → la fenêtre commune → la police de toute l’app', async () => {
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'accessibilite'; A.setModule('maintenance'); });
            await page.waitForSelector('[data-a11y-go-font]', { timeout: 20000 }); assert.equal(await page.locator('.a11y-font-other').count(), 0, 'pas un deuxième choix de police ici');
            await page.click('[data-a11y-go-font]'); await page.waitForSelector('#lnv-font [data-lnv-font-pick]', { timeout: 20000 });
            await page.click('#lnv-font [data-lnv-font-pick]'); await page.waitForSelector('dialog.lcf-dlg[open] .lcf-row');
            await page.click('dialog.lcf-dlg .lcf-row[data-lcf-id="optima"]'); await page.click('dialog.lcf-dlg [data-lcf-ok]');
            await until(page, () => /Optima/.test(getComputedStyle(document.documentElement).getPropertyValue('--font-family')), null, 'appliquée à l’app');
            await until(page, () => /Optima/.test(document.querySelector('#lnv-font [data-lnv-font-now]')?.textContent || ''), null, '« Police choisie : Optima »');
            await page.evaluate(() => { const s = document.querySelector('#font-family-select'); s.value = 'palatino'; s.dispatchEvent(new Event('change', { bubbles: true })); });
        });
        await t('Réglages « comme avant » : Accessibilité → « Une autre police » → la fenêtre commune → la police de toute l’app', async () => {
            await page.evaluate(() => { localStorage.setItem('genealogie-reglages-presentation', 'old'); const A = window.LCNDA_APP; A.state.maintenanceTab = 'accessibilite'; A.setModule('maintenance'); });
            await page.waitForSelector('.a11y-font-other [data-a11y-font-pick]', { timeout: 20000 });
            await page.click('.a11y-font-other [data-a11y-font-pick]'); await page.waitForSelector('dialog.lcf-dlg[open] .lcf-row');
            await page.click('dialog.lcf-dlg .lcf-row[data-lcf-id="optima"]'); await page.click('dialog.lcf-dlg [data-lcf-ok]');
            await until(page, () => /Optima/.test(document.documentElement.style.getPropertyValue('--a11y-font')), null, '--a11y-font');
            await page.waitForSelector('.a11y-font-other.is-on');
            await page.click('.a11y-font-card input[value="app"]', { force: true }); await until(page, () => !document.documentElement.style.getPropertyValue('--a11y-font'), null, 'retour');
            await page.evaluate(() => localStorage.setItem('genealogie-reglages-presentation', 'a'));
        });

        const openTr = async key => { await page.evaluate(k => window.LCNDA_EXT.tresors.open(k), key); await page.waitForSelector(`[data-tr-page="${key}"] [data-tr-body] > *`, { timeout: 20000 }); await page.waitForTimeout(500); };
        await t('Trésors : 🎨 Design, ciel, fond d’écran, faire-part, coloriage — toute la liste, les styles d’avant gardés', async () => {
            await openTr('ciel'); const c = await menu(page, '[data-tr-page="ciel"] select[name="font"]'); full(c, 'ciel'); assert.equal(c.value, 'georgia'); assert.ok(c.btn, '« Aa… »'); assert.deepEqual(c.acts, ['other', 'pc']);
            await page.selectOption('[data-tr-page="ciel"] select[name="font"]', 'legible'); await page.waitForTimeout(300); // embarquée : chargée puis redessinée
            assert.ok(await page.evaluate(() => document.fonts.check('20px "Atkinson Hyperlegible"')), 'police embarquée chargée pour le canevas');
            await openTr('fond-ecran'); const w = await menu(page, '[data-tr-page="fond-ecran"] select[name="font"]'); full(w, 'fond d’écran'); assert.equal(w.value, 'machine', 'style d’avant');
            await openTr('faire-part'); const fp = await menu(page, '[data-tr-page="faire-part"] select[name="font"]'); full(fp, 'faire-part'); assert.equal(fp.value, 'style');
            await openTr('coloriage'); const co = await menu(page, '[data-tr-page="coloriage"] select[name="font"]'); full(co, 'coloriage'); assert.equal(co.value, 'ecole', 'style d’avant');
            await page.selectOption('[data-tr-page="coloriage"] select[name="font"]', 'zapfino'); await page.waitForTimeout(300);
            assert.match(await page.$eval('[data-tr-page="coloriage"] svg text', e => e.getAttribute('font-family')), /Zapfino/);
            await openTr('prenoms-sauts');
            await page.click('[data-tr-page] .page-header details.ui-ph-more > summary');
            await page.locator('.ui-actmenu .ui-actmenu-i:visible', { hasText: 'Design de ce trésor' }).first().click(); await page.waitForSelector('.trd-pop [data-trd-font]');
            const d = await menu(page, '.trd-pop [data-trd-font]'); full(d, '🎨 design'); assert.ok(d.btn);
            await page.click('.trd-pop [data-trd-close]').catch(() => {});
        });

        await t('Horloges : toute la liste, « Arrondie » d’avant gardée', async () => {
            await page.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'world_clocks'; A.setModule('listes'); });
            await page.waitForSelector('.hz-page [data-hz-style-open]', { timeout: 20000 }); await page.click('.hz-page [data-hz-style-open]');
            const h = await menu(page, '.hz-style select[data-hz-s="font"]'); full(h, 'horloges'); assert.equal(h.value, 'rounded');
            await page.keyboard.press('Escape');
        });

        await t('Carte à dessiner (sans toucher à son code) : toute la liste, « Aa… », « Autre police… » au clavier, la valeur et change', async () => {
            await page.evaluate(() => { location.hash = '#diagrammes/nouveau/dessin'; });
            const tile = page.locator('.h-dg-tile', { hasText: 'Carte à dessiner' }).first(); await tile.waitFor({ timeout: 60000 }); await tile.click();
            await page.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', { timeout: 30000 });
            // (une carte neuve est vierge, sans titre : la police se voit sur les textes posés sur la carte, l'échelle, le nord)
            await page.click('.cl-tool [data-cl-li="_fond"] [data-cl-pick]'); const S = '.cl-tool select[data-cl-k="theme.font"]'; await page.waitForSelector(S);
            const m = await menu(page, S); full(m, 'carte à dessiner'); assert.ok(m.btn, 'bouton « Aa… » posé tout seul'); assert.deepEqual(m.acts, ['other', 'pc']);
            await shot(page, 'carte-a-dessiner-1400');
            const v0 = m.value;
            await page.selectOption(S, '__lcf:autre'); await page.waitForSelector('dialog.lcf-dlg[open] [data-lcf-other]');
            assert.equal(await page.inputValue(S), v0, 'la valeur d’avant revient tout de suite');
            assert.equal(await page.evaluate(() => document.activeElement?.matches('[data-lcf-other]')), true, 'le curseur dans « Autre police… »');
            await page.keyboard.type('Police Carte Test'); await page.keyboard.press('Enter'); await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' });
            assert.equal(await page.inputValue(S), 'local:Police Carte Test');
            await until(page, () => [...document.querySelectorAll('.cl-tool svg [data-cl-drag] [font-family], .cl-tool svg [data-cl-drag][font-family]')].some(e => /Police Carte Test/.test(e.getAttribute('font-family'))), null, 'police des textes de la carte');
            await page.click(`${S} + .lcf-btn`); await page.waitForSelector('dialog.lcf-dlg[open] .lcf-row');
            await page.fill('dialog.lcf-dlg [data-lcf-q]', 'didot'); await page.waitForTimeout(150); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
            await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' }); assert.equal(await page.inputValue(S), 'didot');
            await until(page, () => [...document.querySelectorAll('.cl-tool svg [data-cl-drag] [font-family], .cl-tool svg [data-cl-drag][font-family]')].some(e => /Didot/.test(e.getAttribute('font-family'))), null, 'Didot');
            await page.keyboard.press('Escape'); await page.waitForTimeout(300);
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('Studio d’animation (sans toucher à son code) : toute la liste, « Aa… » change la police du film', async () => {
            await page.evaluate(() => { const K = window.LCNDA_EXT.diagramRender.KINDS.columns; window.LCNDA_EXT.openAnimStudio({ diagram: { spec: { kind: 'columns', ...K.sample() }, name: 'Essai' } }); });
            await page.waitForSelector('.an-dlg [data-an-tab="film"]', { timeout: 30000 }); await page.click('.an-dlg [data-an-tab="film"]');
            const S = '.an-dlg [data-an-f="font"]'; await page.waitForSelector(S);
            const m = await menu(page, S); full(m, 'studio (film)'); assert.ok(m.btn);
            await page.click(`${S} + .lcf-btn`); await page.waitForSelector('dialog.lcf-dlg[open] .lcf-row');
            await shot(page, 'studio-animation-fenetre-1400');
            await page.fill('dialog.lcf-dlg [data-lcf-q]', 'Optima'); await page.waitForTimeout(150); await page.keyboard.press('Enter');
            await page.waitForSelector('dialog.lcf-dlg', { state: 'detached' }); await until(page, s => document.querySelector(s)?.value === 'optima', S, 'Optima choisie');
            await page.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
        });

        await t('390 px et thème sombre : la fenêtre ne déborde pas', async () => {
            const q = await ctx.newPage(); watch(q); await q.setViewportSize({ width: 390, height: 844 });
            await q.goto(base); await q.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_FONTS?.open, null, { timeout: 30000 });
            for (const theme of ['light', 'dark']) {
                await q.evaluate(th => { document.documentElement.dataset.theme = th; window.LCNDA_FONTS.open({ value: 'georgia' }); }, theme);
                await q.waitForSelector('dialog.lcf-dlg[open] .lcf-row');
                const o = await q.evaluate(() => { const W = document.documentElement.clientWidth, out = []; document.querySelectorAll('dialog.lcf-dlg, dialog.lcf-dlg *').forEach(e => { const b = e.getBoundingClientRect(); if (b.width && (b.right > W + 1 || b.left < -1) && !e.closest('.lcf-list')) out.push(e.className || e.tagName); });
                    const bg = getComputedStyle(document.querySelector('dialog.lcf-dlg .lcf-list')).backgroundColor; return { out: out.slice(0, 5), scroll: document.documentElement.scrollWidth - W, bg }; });
                assert.deepEqual(o.out, [], theme + ' : rien ne dépasse'); assert.ok(o.scroll <= 0);
                assert.deepEqual(await q.$$eval('dialog.lcf-dlg .lcf-row > small:not(.lcf-miss)', l => l.filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)), [], theme + ' : mentions entières');
                assert.ok(await q.$eval('dialog.lcf-dlg .lcf-miss', e => e.title === 'pas sur cet ordinateur' && /⚠/.test(e.textContent)), '⚠ avec infobulle');
                if (theme === 'dark') assert.equal(o.bg, 'rgb(36, 36, 36)', 'liste sombre');
                if (SHOTS) await q.screenshot({ path: path.join(SHOTS, `fenetre-390-${theme}.png`) });
                await q.keyboard.press('Escape'); await q.waitForSelector('dialog.lcf-dlg', { state: 'detached' });
            }
            await q.close();
        });

        await t('aucune erreur dans la page', async () => { // les erreurs nées dans le code du Studio d'animation lui-même (heritage-anim-*.js, travail en cours ailleurs) ne sont pas de ce test
            assert.deepEqual(errors.filter(e => !/net::|404|ResizeObserver/.test(e) && !/@ .*heritage-anim-[a-z-]+\.js/.test(e)), []); });
    } finally {
        await browser.close(); srv.kill();
        fs.rmSync(tmp, { recursive: true, force: true });
    }
    finish();
})().catch(e => { console.error(e); process.exit(1); });
