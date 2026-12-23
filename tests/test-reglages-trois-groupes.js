'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Réglages → Apparence et affichage en trois groupes (Look, Navigation, Écrans), et retour à la présentation d'avant.
 *   node tests/test-reglages-trois-groupes.js
 *  1. par défaut : les trois groupes, chaque page montre ses cadres et seulement eux (rien de la page Apparence ne se perd) ;
 *  2. les onglets de « Menus, colonne et listes » (noms courts, une ligne) et de « Fiches personnes et animaux » ;
 *  3. un réglage changé sur une page découpée est bien enregistré ;
 *  4. le bouton du bas : la présentation d'avant (la page « Apparence » entière), puis retour.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const finish = () => { console.log(`${failed ? '✗' : '✓'} réglages en trois groupes : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); };

(async () => {
    let chromium = null;
    try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { chromium = null; } }
    let phpPath = null;
    try { const {findPhp, devBundledPhp} = require('../electron/php-server'); phpPath = findPhp([devBundledPhp()]); } catch (_) { phpPath = null; }
    if (!chromium || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); finish(); return; }
    const {phpRuntimeArgs} = require('../electron/php-server');
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-3groupes-')); fs.mkdirSync(path.join(dir, 'media'));
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1'};
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$p->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Louise','BORIE','female','deceased')");
$p = null; require 'lib/bootstrap.php'; db(); echo 'ok';`], {cwd: root, encoding: 'utf8', env});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', root, path.join(root, 'router.php')], {cwd: root, env, stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const page = await browser.newPage({viewport: {width: 1440, height: 950}});
    const errs = []; page.on('pageerror', e => errs.push(e.message));
    try {
        await page.goto(base); await page.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap);
        await page.evaluate(() => { location.hash = '#maintenance'; }); await page.waitForTimeout(1200);
        // la page est redessinée après un aller-retour au serveur : on attend la nouvelle (machine chargée), puis son découpage en onglets (refait à 0 et 400 ms)
        const go = async k => {
            await page.evaluate(() => { const pg = document.querySelector('#workspace > .page'); if (pg) pg.dataset.essaiAvant = '1'; });
            await page.locator(`[data-side-value="${k}"]`).first().click();
            await page.waitForFunction(k => window.LCNDA_APP.state.maintenanceTab === k && document.querySelector('#workspace > .page:not([data-essai-avant])'), k, {timeout: 20000});
            await page.waitForTimeout(1200); };
        // ce qui se voit sur la page : cadres (par leur titre) et champs du formulaire (par leur nom)
        const seen = () => page.evaluate(() => { const pg = document.querySelector('#workspace > .page'), v = el => !!(el.offsetWidth || el.offsetHeight), out = [];
            const name = el => (el.querySelector(':scope > header h3, :scope > header h2, :scope > h3, h3, summary, legend')?.textContent || '').trim().replace(/\s*\?$/, ''); // le « ? » d'aide arrive parfois un peu après
            const walk = el => { if (!v(el)) return; if (el.matches('.design-primary-grid > label')) { out.push('f:' + (el.querySelector('[name]')?.name || '')); return; } if (el.matches('section, .local-lock-inline, .ui-presets, .design-actions')) { out.push(name(el) || el.className); return; } [...el.children].forEach(walk); };
            [...pg.children].forEach(walk); return out; });
        const has = (list, re) => list.some(x => re.test(x));
        // une page en onglets : ce qui se voit sous l'un ou l'autre
        const seenAllTabs = async () => { const all = new Set(), n = await page.locator('[data-reg-a-tab]').count(); for (let i = 0; i < Math.max(1, n); i++) { if (n) { await page.click(`[data-reg-a-tab="${i}"]`); await page.waitForTimeout(150); } (await seen()).forEach(x => all.add(x)); } return [...all]; };
        const tabFields = async label => { await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: label}).first().click(); await page.waitForTimeout(200); return (await seen()).filter(x => x.startsWith('f:')); };
        const tabSeen = async label => { await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: label}).first().click(); await page.waitForTimeout(200); return seen(); };

        await t('par défaut : trois groupes Look, Navigation, Écrans, sans la page « Apparence » d’avant', async () => {
            const g = await page.evaluate(() => [...document.querySelectorAll('.mt-group .mt-glabel')].map(x => x.textContent));
            assert.deepEqual(g.slice(0, 4), ['Look', 'Navigation', 'Pour vérifier', 'Écrans']); // 🧾 « Pour vérifier » (✓ Les 25 changements, Où est passé…) : après Navigation, comme dans la maquette look-navigation-bilan.html
            assert.equal(await page.locator('[data-side-value="design"]').count(), 0);
            assert.ok(await page.locator('[data-side-value="look_theme"]').count());
        });
        await t('Thème et couleurs : les champs du look (dont prénom et nom du logo), Mes thèmes, et pas les menus ni les fiches', async () => {
            await go('look_theme'); const s = await seenAllTabs(); // en onglets (Thème, Cadres, Fonds, Texte et liens…) : tout ce qu'ils montrent
            for (const f of ['f:preset', 'f:blue', 'f:fontScale', 'f:cardBackground', 'f:interfaceLanguage', 'f:defaultCalendar']) assert.ok(s.includes(f), f);
            assert.ok(has(s, /Mes thèmes/));
            assert.ok(has(s, /^🔤 La police et la taille/), 'la police : une seule, dans « Texte et liens » (elle écrit fontFamily, gardé caché)');
            // maquette look-navigation-bilan.html : prénom et nom du logo → Menus et colonne › Boutons du haut ; le lecteur → Visionneuse et lecteur ; la police → les cases « 🔤 La police et la taille »
            for (const f of ['f:navPosition', 'f:avatarShape', 'f:eventDisplayMode', 'f:fontFamily', 'f:ownerFirst', 'f:ownerLast', 'f:avSkipSeconds']) assert.ok(!s.includes(f), f);
            assert.ok(!has(s, /Ordre et noms du menu principal|Formes des avatars|Messages après une action/));
        });
        await t('Portraits et avatars : une seule forme (avec « Gérer les formes »), puis le portrait ; plus la colonne de gauche', async () => {
            await go('look_portraits'); const s = await seen();
            assert.ok(has(s, /^Portraits et avatars/)); assert.ok(!has(s, /Colonne de gauche/));
            assert.ok(!has(s, /Mes thèmes/)); assert.ok(!s.includes('f:preset'));
            const r = await page.evaluate(() => ({tiles: [...document.querySelectorAll('#lc-portraits [data-lck-shape]')].map(b => b.dataset.lckShape), manage: !!document.querySelector('#lc-portraits [data-lck-shape-slot] #lc-avatar-shapes'), sel: !!document.querySelector('#lc-portraits select[form="design-form"][name="avatarShape"]')}));
            for (const k of ['tilted', 'square', 'rounded', 'circle', 'diamond']) assert.ok(r.tiles.includes(k), k);
            assert.ok(r.manage, '« ⚙️ Gérer les formes » rangé dans « 1 · La forme »'); assert.ok(r.sel, 'le menu d’avant reste dans le formulaire (caché)');
        });
        await t('une seule forme : un clic l’enregistre pour les carrés numérotés et pour les portraits', async () => {
            await page.click('#lc-portraits [data-lck-shape="circle"]'); await page.waitForTimeout(300);
            const r = await page.evaluate(() => ({av: JSON.parse(localStorage.getItem('genealogie-design') || '{}').avatarShape, root: document.documentElement.dataset.avatarShape, p: window.LCNDA_PORTRAITS.read().shape, on: !!document.querySelector('#lc-portraits [data-lck-shape="circle"].is-active')}));
            assert.deepEqual(r, {av: 'circle', root: 'circle', p: 'rond', on: true});
            await page.click('#lc-portraits [data-lck-pmode="carre"]'); await page.waitForTimeout(300);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-design') || '{}').avatarShape), 'square', 'le carré de la fiche choisit aussi la forme');
            await page.click('#lc-portraits [data-lck-pmode="avant"]'); await page.click('#lc-portraits [data-lck-shape="tilted"]'); await page.waitForTimeout(300);
        });
        await t('une forme à soi choisie reste choisie en revenant sur la page', async () => {
            await page.evaluate(() => localStorage.setItem('genealogie-avatar-shapes', JSON.stringify({custom: {shp_nuage: {name: 'Nuage', kind: 'poly', pts: [[0, 0], [1, 0], [1, 1], [0, 1], [.5, .5]]}}, order: [], hidden: []})));
            await go('look_theme'); await go('look_portraits');
            await page.click('#lc-portraits [data-lck-shape="shp_nuage"]'); await page.waitForTimeout(600);
            await go('look_theme'); await go('look_portraits');
            assert.equal(await page.locator('select[form="design-form"][name="avatarShape"]').inputValue(), 'shp_nuage');
            assert.ok(await page.locator('#lc-portraits [data-lck-shape="shp_nuage"].is-active').count(), 'la tuile de sa forme est choisie');
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-design') || '{}').avatarShape), 'shp_nuage');
        });
        await t('Notifications : les messages ; la forme des boutons (A6) dans « Formes et tailles » → Boutons (maquette look-navigation-bilan.html)', async () => {
            const lab = await page.locator('[data-side-value="look_msgs"]').first().innerText(); assert.match(lab, /Notifications/); assert.doesNotMatch(lab, /boutons/);
            await go('look_msgs'); let s = await seen(); assert.ok(has(s, /Messages après une action/)); assert.ok(!has(s, /Forme des boutons/)); assert.ok(!has(s, /Mes thèmes/));
            await go('look_formes'); s = await tabSeen('Boutons'); await page.waitForSelector('#lc-a6-host #lcd-a6-emb [data-lcd-v]', {timeout: 15000});
            s = await seen(); assert.ok(has(s, /Forme des boutons/)); assert.ok(!has(s, /Messages après une action|Mes thèmes/));
        });
        await t('Langue, dates et lecteur : un réglage changé ici est enregistré', async () => {
            // maquette look-navigation-bilan.html : « Le reste » vidé — prénom et nom → Menus et colonne › Boutons du haut ; le lecteur → Visionneuse et lecteur
            await go('nav_menus'); assert.deepEqual(await tabFields('Boutons du haut'), ['f:ownerFirst', 'f:ownerLast']);
            await go('viewer_prefs'); assert.ok(await page.locator('#lb-av-skip [data-lb-av-skip]').isVisible(), '⏯ Lecteur audio / vidéo : avancer et reculer de');
            await go('look_theme'); // dans Thème et couleurs, en onglets : 🌐 la langue puis le calendrier dans « Langue, noms, dates, unités »
            assert.equal(await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: 'Le reste'}).count(), 0, '« Le reste » vide : caché');
            assert.deepEqual(await tabFields('Langue, noms, dates, unités'), ['f:interfaceLanguage', 'f:defaultCalendar'], 'la langue en premier');
            const v = await page.evaluate(() => { const sel = document.querySelector('select[name="defaultCalendar"]'); return [...sel.options].map(o => o.value).find(x => x !== sel.value); });
            await page.selectOption('select[name="defaultCalendar"]', v); await page.waitForTimeout(900);
            assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-design') || '{}').defaultCalendar), v);
        });
        await t('Menus et colonne : noms courts sur une ligne, un onglet par sujet, chacun ses cadres (maquette look-navigation-bilan.html : Listes, Icônes, Densité → Formes et tailles)', async () => {
            assert.match(await page.locator('[data-side-value="nav_menus"]').first().innerText(), /Menus et colonne/);
            await go('nav_menus');
            const tabs = await page.locator('[data-reg-a-tab]').allTextContents();
            assert.deepEqual(tabs, ['Menu', 'Écrans montrés', 'Colonne', 'Boutons du haut', 'Ouverture']); // 🚪 Ouverture : l’écran d’ouverture (app-ouverture.js, tests/test-reglages-ouverture-theme.js) // Listes = la forme des listes (A8) ; l'ordre des listes : dans Listes → Réordonner ; l'ordre des pages : Réglages → Réordonner ; // les types de recherche : dans Recherche → Réordonner ; les graphiques : dans Graphiques → ⠿ Réordonner
            assert.equal(await page.locator('[data-reg-a-tab="2"]').getAttribute('title'), 'La colonne de gauche : où, son dessin');
            assert.equal(await page.evaluate(() => new Set([...document.querySelectorAll('[data-reg-a-tab]')].map(b => Math.round(b.getBoundingClientRect().top))).size), 1, 'une seule ligne');
            // « Où est le menu » : des cases ✓ · ✗ qui écrivent navPosition et brandDisplay (gardés cachés dans le formulaire)
            await page.click('[data-reg-a-tab="0"]'); await page.waitForFunction(() => { const h = [...document.querySelectorAll('#workspace h3')].find(x => /^Ordre et noms du menu principal/.test(x.textContent.trim())); return !!h && !!h.closest('section').getClientRects().length; }, null, {timeout: 10000}).catch(() => {});
            let s = await seen(); assert.ok(await page.evaluate(() => { const h = [...document.querySelectorAll('#workspace h3')].find(x => /^Ordre et noms du menu principal/.test(x.textContent.trim())); return !!h && !!h.closest('section').getClientRects().length; }), 'Ordre et noms du menu principal (sous « ⚙️ Réglages avancés »)'); assert.ok(has(s, /^Où est le menu/)); assert.ok(!s.includes('f:navPosition')); assert.ok(!s.includes('f:sidebarPosition')); assert.ok(!s.includes('f:ownerFirst')); assert.ok(!has(s, /Ordre des listes/));
            await page.click('[data-reg-a-tab="1"]'); s = await seen(); assert.ok(await page.locator('#lc-usage').isVisible(), '🧭 Usage de l’app'); assert.ok(!has(s, /menu principal|^Colonne de gauche/));
            await page.click('[data-reg-a-tab="2"]'); s = await seen(); assert.ok(has(s, /^Colonne de gauche/)); assert.ok(!has(s, /Lignes cachées/)); assert.ok(!has(s, /menu principal/));
            for (let i = 0; i < 5; i++) { await page.click(`[data-reg-a-tab="${i}"]`); s = await seen(); assert.ok(!has(s, /Types de recherche|Graphiques — |Ordre des listes|Ordre des pages/), `onglet ${i}`); assert.ok(!has(s, /Forme des listes/), `forme des listes, onglet ${i}`); }
            await go('look_formes'); assert.deepEqual(await page.locator('[data-reg-a-tab]').allTextContents(), ['Boutons', 'Interrupteurs', 'Listes', 'Icônes', 'Densité']);
            s = await tabSeen('Listes'); await page.waitForSelector('#lc-a8-host .lcd-embed'); s = await seen(); assert.ok(has(s, /Forme des listes/)); assert.ok(has(s, /Lignes cachées/)); assert.ok(!has(s, /^Colonne de gauche|menu principal/));
        });
        await t('Colonne : « Où ? », « Partir de », 9 styles d’entrées posés sur la vraie colonne, aperçu', async () => {
            await go('nav_menus'); await page.click('[data-reg-a-tab="2"]'); // « Colonne » : 3ᵉ onglet (après « Écrans montrés », maquette look-navigation-bilan.html)
            const n = await page.locator('#lc-colonne [data-lck-c="style"]').count(); assert.equal(n, 9);
            assert.ok(await page.locator('#lc-colonne [data-lck-c="style"][data-v="boutons"].is-active').count(), 'boutons encadrés par défaut');
            await page.click('#lc-colonne [data-lck-cmode="nouveau"]'); await page.waitForTimeout(250);
            let r = await page.evaluate(() => ({S: window.LCNDA_COLUMN.read(), style: document.documentElement.getAttribute('data-lc-col-style'), look: document.documentElement.getAttribute('data-lc-col-look')}));
            assert.equal(r.S.style, 'boutons'); assert.equal(r.S.numstyle, 'suite'); assert.equal(r.style, null); assert.equal(r.look, null);
            for (const [v, attr] of [['plat', 'look'], ['classeur', 'look'], ['doux', 'look'], ['continue', 'style']]) {
                await page.click(`#lc-colonne [data-lck-c="style"][data-v="${v}"]`); await page.waitForTimeout(150);
                r = await page.evaluate(() => ({style: document.documentElement.getAttribute('data-lc-col-style'), look: document.documentElement.getAttribute('data-lc-col-look'), prev: document.querySelector('#lck-c-prev .lck-c-side')?.className || '', mod: !!document.querySelector('#lc-colonne [data-lck-cmode="nouveau"].is-mod')}));
                assert.equal(r[attr], v, v); assert.equal(r[attr === 'look' ? 'style' : 'look'], null, v); assert.match(r.prev, new RegExp('st-' + v)); assert.ok(r.mod, '« retouché »');
            }
            await page.click('#lc-colonne [data-lck-c="nums"][data-v="aucun"]'); await page.waitForTimeout(150);
            assert.equal(await page.evaluate(() => window.LCNDA_COLUMN.read().nums), false);
            await page.click('#lc-colonne [data-lck-side="right"]'); await page.waitForTimeout(250);
            r = await page.evaluate(() => ({pos: JSON.parse(localStorage.getItem('genealogie-design') || '{}').sidebarPosition, cls: document.documentElement.classList.contains('side-right'), sel: document.querySelector('select[form="design-form"][name="sidebarPosition"]')?.value, prev: !!document.querySelector('#lck-c-prev .lck-colprev.is-right')}));
            assert.deepEqual(r, {pos: 'right', cls: true, sel: 'right', prev: true});
            await page.click('#lc-colonne [data-lck-side="left"]'); await page.click('#lck-c-reset'); await page.waitForTimeout(250);
            assert.equal(await page.evaluate(() => window.LCNDA_COLUMN.read().mode), 'avant');
        });
        await t('Listes › « Réordonner » ouvre une fenêtre, sans quitter Listes', async () => {
            await page.evaluate(() => { window.LCNDA_APP.state.listType = 'persons'; window.LCNDA_APP.setModule('listes'); }); await page.waitForSelector('#list-reorder');
            await page.click('#list-reorder'); await page.waitForSelector('dialog[open].mt-reorder');
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.module), 'listes');
            // ☑ la case d'un groupe masque / affiche toutes ses listes d'un coup ; une seule décochée → case « à moitié »
            if (await page.$('dialog[open].mt-reorder [data-gvis]')) {
                const sec = 'dialog[open].mt-reorder [data-gi="1"]';
                await page.click(`${sec} [data-gvis]`); await page.waitForTimeout(150);
                assert.ok(await page.$$eval(`${sec} [data-vis]`, x => x.length > 0 && x.every(i => !i.checked)), 'tout le groupe masqué');
                await page.click(`${sec} [data-gvis]`); await page.waitForTimeout(150);
                assert.ok(await page.$$eval(`${sec} [data-vis]`, x => x.every(i => i.checked)), 'tout le groupe remis');
                await page.click(`${sec} [data-vis] >> nth=0`); await page.waitForTimeout(100);
                assert.ok(await page.$eval(`${sec} [data-gvis]`, i => i.indeterminate), 'case du groupe « à moitié »');
            } else assert.fail('la case de groupe « tout masquer » manque');
            await page.click('dialog[open].mt-reorder [data-close]'); await page.waitForTimeout(200);
            await page.evaluate(() => window.LCNDA_APP.setModule('maintenance')); await page.waitForTimeout(800);
        });
        await t('Fiches personnes et animaux : cinq onglets ; recensements, badges et Sosa y sont', async () => {
            await go('design_sheets');
            assert.equal(await page.locator('[data-reg-a-tab]').count(), 5);
            await page.click('[data-reg-a-tab="2"]'); let s = await seen();
            for (const f of ['f:eventDisplayMode', 'f:censusDetailsDefault', 'f:censusSpecialOrder', 'f:defaultMortPourLaFrance']) assert.ok(s.includes(f), f);
            assert.ok(has(s, /Couleurs des badges/));
            await page.click('[data-reg-a-tab="3"]'); s = await seen(); assert.ok(s.some(x => /local-lock-inline/.test(x)));
        });
        await t('aucun cadre de l’ancienne page « Apparence » ne se perd', async () => {
            const all = new Set();
            for (const k of ['look_theme', 'look_portraits', 'look_formes', 'look_msgs', 'look_layouts', 'nav_menus', 'design_sheets', 'design_maps']) {
                await go(k); const n = await page.locator('[data-reg-a-tab]').count();
                for (let i = 0; i < Math.max(1, n); i++) { if (n) { await page.click(`[data-reg-a-tab="${i}"]`); await page.waitForTimeout(150); } (await seen()).forEach(x => all.add(x)); }
            }
            await page.evaluate(async () => { window.LCNDA_APP.setReglagesA(false); window.LCNDA_APP.renderSidebar(); await window.LCNDA_APP.renderMaintenance(); }); await page.waitForTimeout(1300); // plus de bouton : l'ancienne présentation par le code
            await go('design'); const old = await seen();
            // maquette look-navigation-bilan.html : ces champs d’avant sont remplacés par des cases (ils restent cachés dans le formulaire, et les cases les écrivent)
            const REPL = {'f:navPosition': /^Où est le menu/, 'f:brandDisplay': /^Où est le menu/, 'f:fontFamily': /^🔤 La police et la taille/};
            for (const [f, re] of Object.entries(REPL)) assert.ok([...all].some(x => re.test(x)), f + ' → ' + re);
            const tagless = x => x.replace(/\s+(Fusionné|Nouveau|Plus clair|Déplacé ici|Inchangé)$/, ''); // la pastille de la maquette au bout du titre
            const allN = new Set([...all].map(tagless));
            const lost = old.filter(x => !allN.has(x) && !REPL[x] && x !== 'f:avSkipSeconds' && !/Ordre des listes|Ordre des pages|Types de recherche|Graphiques — |Bibliothèque des widgets|Widgets posés|TABLEAU DE BORD|dashboard/i.test(x)); // rangés dans Recherche → Réordonner, Graphiques → ⠿ Réordonner, Tableau de bord → 🧩 Bibliothèque et Réordonner les widgets ; avSkipSeconds : Visionneuse et lecteur (vu plus haut)
            assert.deepEqual(lost, []);
        });
        await t('présentation d’avant : la page « Apparence » entière, puis retour aux trois groupes', async () => {
            assert.equal(await page.evaluate(() => localStorage.getItem('genealogie-reglages-presentation')), 'old');
            assert.ok(await page.locator('[data-side-value="design"]').count());
            assert.equal(await page.locator('[data-side-value="look_theme"]').count(), 0);
            const s = await seen(); assert.ok(s.includes('f:preset') && s.includes('f:navPosition') && s.includes('f:eventDisplayMode'));
            assert.equal(await page.locator('#reglages-presentation').count(), 0, 'plus de bouton « présentation d’avant »');
            await page.evaluate(async () => { window.LCNDA_APP.setReglagesA(true); window.LCNDA_APP.renderSidebar(); await window.LCNDA_APP.renderMaintenance(); }); await page.waitForTimeout(1300);
            assert.equal(await page.evaluate(() => window.LCNDA_APP.state.maintenanceTab), 'look_theme');
            assert.ok(await page.locator('[data-side-value="look_theme"]').count());
        });
        await t('aucune erreur JavaScript', async () => assert.deepEqual(errs, []));
    } finally { await browser.close(); proc.kill(); }
    finish();
})();
