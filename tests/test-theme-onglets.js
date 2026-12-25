'use strict';
/**
 * 🎨 Réglages → « Thème et couleurs » en onglets (maquette validée docs/design/theme-couleurs-onglets.html), comme « Menus, colonne et listes ».
 *   flock …/browser.lock node tests/test-theme-onglets.js
 *  1. le code : sept onglets, dans l'ordre (maquette look-navigation-bilan.html), chacun ses morceaux ; « Le reste » reçoit ce qui n'a pas d'onglet ;
 *  2. dans l'app : chaque cadre dans son onglet et dans lui seul ; les boutons du bas sous chaque onglet, sous ses cadres ;
 *     rien ne se perd (un cadre sans onglet, posé avant ou après coup, va dans « Le reste ») ; l'onglet est gardé ;
 *     ← → Début Fin au clavier ; « Chercher un réglage… » ouvre le bon onglet ; les liens vers un réglage précis aussi ;
 *     ↺ Remettre comme au départ marche toujours ; 390 px sans débordement ; thème sombre ; la présentation d'avant inchangée.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

// maquette look-navigation-bilan.html : « Langue » fusionnée avec « Noms, dates, unités » ; « Le reste » vidé (prénom et nom → Menus et colonne › Boutons du haut ;
// lecteur → Visionneuse et lecteur) : il ne s’affiche que s’il reçoit un cadre sans onglet (ici, l’essai posé plus bas)
const TABS = ['Thème', 'Cadres', 'Fonds', 'Texte et liens', 'Langue, noms, dates, unités', 'Icône de l’app', 'Le reste'];
const LNDU = 'Langue, noms, dates, unités';
// ce que chaque onglet montre (et que les autres cachent)
const WHERE = {
    'Thème': ['#lc-theme-follow', 'f:preset', 'f:blue', 'f:cardBackground', '#my-presets > .item-title-row', '#my-presets > .my-presets-manage', '#lnv-theme-extra'],
    'Cadres': ['[data-cadres-app]', '[data-cadres-all]'],
    'Fonds': ['#lc-fond'],
    'Texte et liens': ['#lnv-font', 'f:fontScale', '#lc-liens-panel'], // la police : #lnv-font (une seule police), qui écrit fontFamily (gardé caché dans le formulaire)
    'Langue, noms, dates, unités': ['f:interfaceLanguage', '#lnv-print-lang', '#lc-noms-dates', 'f:defaultCalendar', '#lc-distances', '#lc-accord'],
    'Icône de l’app': ['#lc-icone-app'],
    'Le reste': ['#essai-sans-onglet'],
};
const GONE = ['f:ownerFirst', 'f:ownerLast', 'f:avSkipSeconds', 'f:fontFamily']; // partis ailleurs (ou remplacés par des cases) : sous aucun onglet de Thème et couleurs
const FOOT = ['#reset-design', '#save-site-defaults', '#apply-site-defaults', '.lc-theme-foot > .ui-presets'];

(async () => {
    /* ═════ 1. le code ═════ */
    const app = read('assets/js/app.js');
    await t('le code : sept onglets dans l’ordre de la maquette, le reste dans le dernier, les boutons du bas à part', async () => {
        const m = app.match(/look_theme:\[(\['Thème'[\s\S]*?)\],\n\s*look_portraits:/); assert.ok(m, 'REGLAGES_A_PIECES.look_theme en onglets');
        assert.deepEqual([...m[1].matchAll(/\[(?:'([^']+)'|SENS\('([^']+)',\s*'[^']+'\)),\s*\[/g)].map(x => x[1] || x[2]), TABS); // « Le reste » : ['Le reste',[],…] (vide : il reçoit ce qui n’a pas d’onglet)
        assert.match(app, /const last=plan\[plan\.length-1\]\[1\];last\.push\(\.\.\.rest/, 'ce qui n’a pas d’onglet va dans « Le reste »');
        assert.match(app, /foot\.className='lc-theme-foot'/);
        assert.match(app, /look_theme:\['Thème et couleurs','Le thème, les cadres, les fonds, le texte et les liens, la langue et l’écriture, l’icône\. Un onglet par sujet\. « Le reste » ne s’affiche que s’il reste quelque chose sans onglet\.'\]/);
        assert.ok(!/la langue tout en haut/.test(app), 'plus de langue déplacée tout en haut');
        assert.match(read('assets/css/ui.css'), /\.lc-theme-foot \{/);
        const tsv = read('assets/i18n/src/reglages.tsv');
        for (const k of ['reglages-onglet|Fonds ¦', 'reglages-onglet|Cadres ¦', 'Texte et liens ¦', 'Noms, dates, unités ¦', 'Le thème et tes thèmes, les cadres']) assert.ok(tsv.includes(k), k);
        const tsv2 = read('assets/i18n/src/look-navigation.tsv');
        for (const k of ['Langue, noms, dates, unités ¦', 'Le thème, les cadres, les fonds, le texte et les liens, la langue et l’écriture']) assert.ok(tsv2.includes(k), k);
        assert.equal(JSON.parse(read('assets/i18n/en.json'))['reglages-onglet|Fonds'], 'Backgrounds', '« Fonds » (du papier), pas le fonds d’archives');
    });

    /* ═════ 2. dans l'app ═════ */
    let start; try { ({start} = require('./prendre-depuis-seed.js')); } catch (_) { start = null; }
    let B = null; try { B = start ? await start({empty: true}) : null; } catch (e) { console.log('— navigateur : base d’essai impossible, partie sautée', e.message); }
    if (!B) { console.log(`${failed ? '✗' : '✓'} Thème et couleurs en onglets : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
    const {page} = B;
    // un cadre de plus sans onglet (comme un réglage nouveau) : il doit arriver dans « Le reste »
    await page.evaluate(() => { const ext = window.LCNDA_EXT = window.LCNDA_EXT || {}; (ext.designPanels = ext.designPanels || []).push(() => '<section class="person-block-config" id="essai-sans-onglet"><header><span class="eyebrow">APPARENCE</span><h3>Essai sans onglet</h3></header><p>rien</p></section>'); });
    const open = async (tab) => {
        await page.evaluate(() => { const pg = document.querySelector('#workspace > .page'); if (pg) pg.dataset.essaiAvant = '1'; });
        await B.go('maintenance', {maintenanceTab: 'look_theme', regATab: tab ? {look_theme: tab} : {}});
        await page.waitForFunction(() => document.querySelector('#workspace > .page:not([data-essai-avant]) .reg-a-tabs'), null, {timeout: 20000}); await sleep(900); };
    const tabs = () => page.evaluate(() => [...document.querySelectorAll('.reg-a-tabs [data-reg-a-tab]')].map(b => ({label: b.textContent, title: b.title, on: b.getAttribute('aria-selected') === 'true', ti: b.tabIndex, top: Math.round(b.getBoundingClientRect().top)})));
    const click = async label => { await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: label}).first().click(); await sleep(250); };
    // ce qui se voit : un sélecteur (« f:nom » = un champ du formulaire)
    const seen = sels => page.evaluate(sels => { const q = s => s.startsWith('f:') ? document.querySelector(`#design-form .design-primary-grid > label [name="${s.slice(2)}"]`)?.closest('label') : document.querySelector(`#workspace ${s}`);
        return Object.fromEntries(sels.map(s => { const el = q(s); return [s, !!el && el.getClientRects().length > 0]; })); }, sels);
    const ALL = Object.values(WHERE).flat();
    try {
        await t('sept onglets dans l’ordre, noms courts sur une ligne, le nom complet dans la bulle ; la phrase de la page', async () => {
            await open('');
            const ts = await tabs();
            assert.deepEqual(ts.map(x => x.label), TABS);
            assert.ok(ts.every(x => x.title.length > 8), 'chaque onglet a son nom complet');
            assert.equal(new Set(ts.map(x => x.top)).size, 1, 'une seule ligne');
            assert.ok(ts[0].on, 'le premier, au départ');
            assert.match(await page.locator('#workspace .page-header p').first().innerText(), /Le thème, les cadres, les fonds, le texte et les liens, la langue et l’écriture, l’icône\. Un onglet par sujet\./);
        });
        await t('chaque cadre dans son onglet et dans lui seul (les boutons du bas sous chacun, tout en bas)', async () => {
            for (const label of TABS) {
                await click(label);
                const s = await seen([...ALL, ...FOOT]);
                for (const sel of ALL) assert.equal(s[sel], WHERE[label].includes(sel), `${label} : ${sel} ${WHERE[label].includes(sel) ? 'doit se voir' : 'ne doit pas se voir'}`);
                const g = await seen(GONE); for (const sel of GONE) assert.equal(g[sel], false, `${label} : ${sel} n’est plus dans Thème et couleurs`);
                for (const sel of FOOT) assert.equal(s[sel], true, `${label} : ${sel} sous l’onglet`);
                const r = await page.evaluate(() => { const pg = document.querySelector('#workspace > .page'), foot = pg.querySelector(':scope > .lc-theme-foot');
                    const blocks = [...pg.children].filter(el => el !== foot && !el.matches('.page-header, .reg-a-tabs, .ui-l6') && el.getClientRects().length);
                    return {last: pg.lastElementChild === foot, footTop: foot.getBoundingClientRect().top, maxBottom: Math.max(...blocks.map(b => b.getBoundingClientRect().bottom)), n: blocks.length,
                        inForm: !!document.querySelector('#design-form .design-actions, #design-form .ui-presets')}; });
                assert.ok(r.last, `${label} : le pied est le dernier de la page`); assert.ok(!r.inForm, 'les boutons du bas ne sont plus dans le formulaire');
                assert.ok(r.n >= 1, `${label} : au moins un cadre`); assert.ok(r.footTop >= r.maxBottom - 1, `${label} : les boutons du bas sous les cadres (${r.footTop} ≥ ${r.maxBottom})`);
            }
        });
        await t('un réglage d’un onglet caché au départ est habillé quand on l’ouvre (« Couleur du motif » → « à moi » : la pastille de l’app)', async () => {
            await click('Fonds'); await page.locator('#lc-fond .lcf-own').scrollIntoViewIfNeeded(); await sleep(700);
            assert.equal(await page.evaluate(() => !!document.querySelector('#lc-fond .lcf-own .ui-color [data-lcf-own]')), true);
        });
        await t('« Langue, noms, dates, unités » : noms et dates, distances, accord dans l’ordre de la maquette ; la langue puis le calendrier', async () => {
            await click(LNDU);
            const y = await page.evaluate(() => ['#lc-noms-dates', '#lc-distances', '#lc-accord'].map(s => document.querySelector(s).getBoundingClientRect().top));
            assert.ok(y[0] < y[1] && y[1] < y[2], y.join(' < '));
            const order = names => page.evaluate(names => names.map(n => { const r = document.querySelector(`#design-form [name="${n}"]`).closest('label').getBoundingClientRect(); return r.top * 10000 + r.left; }), names);
            const o = await order(['interfaceLanguage', 'defaultCalendar']); assert.ok(o[0] < o[1]);
        });
        await t('rien ne se perd : un cadre sans onglet (posé avec la page ou après coup, ou dans « Mes thèmes ») va dans « Le reste »', async () => {
            await click('Thème');
            assert.deepEqual(await seen(['#essai-sans-onglet']), {'#essai-sans-onglet': false});
            await click('Le reste'); assert.deepEqual(await seen(['#essai-sans-onglet']), {'#essai-sans-onglet': true});
            await click('Fonds');
            await page.evaluate(() => { const pg = document.querySelector('#workspace > .page'); pg.querySelector('#lc-icone-app').insertAdjacentHTML('afterend', '<section class="person-block-config" id="essai-tard"><header><span class="eyebrow">APPARENCE</span><h3>Essai posé après coup</h3></header></section>');
                document.querySelector('#my-presets').insertAdjacentHTML('beforeend', '<div class="essai-dans-mes-themes"><h4>Essai dans Mes thèmes</h4></div>'); });
            await sleep(500);
            assert.deepEqual(await seen(['#essai-tard', '.essai-dans-mes-themes', '#lc-fond']), {'#essai-tard': false, '.essai-dans-mes-themes': false, '#lc-fond': true}, 'pas dans « Fonds »');
            assert.equal((await tabs()).find(x => x.on).label, 'Fonds', 'on reste sur l’onglet');
            await click('Le reste'); const s = await seen(['#essai-tard', '#essai-sans-onglet', '.essai-dans-mes-themes']); assert.deepEqual(s, {'#essai-tard': true, '#essai-sans-onglet': true, '.essai-dans-mes-themes': true});
            await click('Thème'); assert.deepEqual(await seen(['.essai-dans-mes-themes', '#my-presets > .item-title-row']), {'.essai-dans-mes-themes': false, '#my-presets > .item-title-row': true}, '« Mes thèmes » garde ses morceaux, pas l’ajout');
        });
        await t('l’onglet choisi est gardé (par son nom) en revenant sur la page', async () => {
            await click('Icône de l’app');
            await B.go('maintenance', {maintenanceTab: 'look_portraits'}); await sleep(900);
            await page.evaluate(() => { const pg = document.querySelector('#workspace > .page'); if (pg) pg.dataset.essaiAvant = '1'; });
            await B.go('maintenance', {maintenanceTab: 'look_theme'});
            await page.waitForFunction(() => document.querySelector('#workspace > .page:not([data-essai-avant]) .reg-a-tabs'), null, {timeout: 20000}); await sleep(900);
            assert.equal((await tabs()).find(x => x.on).label, 'Icône de l’app');
            assert.deepEqual(await seen(['#lc-icone-app', '#lc-fond']), {'#lc-icone-app': true, '#lc-fond': false});
        });
        await t('au clavier : ← → Début Fin, une seule touche Tab pour la barre (tabindex), le focus suit', async () => {
            await click('Thème');
            await page.focus('.reg-a-tabs [aria-selected="true"]');
            const cur = () => page.evaluate(() => ({on: document.querySelector('.reg-a-tabs [aria-selected="true"]')?.textContent, focus: document.activeElement?.textContent, tabbable: [...document.querySelectorAll('.reg-a-tabs [data-reg-a-tab]')].filter(b => b.tabIndex === 0).length}));
            await page.keyboard.press('ArrowRight'); await sleep(200); assert.deepEqual(await cur(), {on: 'Cadres', focus: 'Cadres', tabbable: 1});
            assert.deepEqual(await seen(['[data-cadres-app]', '#lc-theme-follow']), {'[data-cadres-app]': true, '#lc-theme-follow': false});
            await page.keyboard.press('End'); await sleep(200); assert.equal((await cur()).on, 'Le reste');
            await page.keyboard.press('ArrowRight'); await sleep(200); assert.equal((await cur()).on, 'Thème', 'après le dernier, le premier');
            await page.keyboard.press('ArrowLeft'); await sleep(200); assert.equal((await cur()).on, 'Le reste', 'avant le premier, le dernier');
            await page.keyboard.press('Home'); await sleep(200); assert.deepEqual(await cur(), {on: 'Thème', focus: 'Thème', tabbable: 1});
            await page.keyboard.press('Enter'); await sleep(200); assert.equal((await cur()).on, 'Thème');
        });
        await t('« Chercher un réglage… » (la colonne) : la page choisie s’ouvre sur l’onglet qui contient le mot', async () => {
            await click('Thème');
            await B.go('maintenance', {maintenanceTab: 'look_portraits'}); await sleep(900);
            for (const [word, want] of [['style des liens', 'Texte et liens'], ['accord des mots', LNDU], ['fond des pages', 'Fonds'], ['dock', 'Icône de l’app']]) {
                await page.fill('[data-mt-search]', word); await sleep(250);
                await page.evaluate(() => { const pg = document.querySelector('#workspace > .page'); if (pg) pg.dataset.essaiAvant = '1'; });
                await page.locator('[data-side-value="look_theme"]:visible').first().click();
                await page.waitForFunction(() => document.querySelector('#workspace > .page:not([data-essai-avant]) .reg-a-tabs'), null, {timeout: 20000}); await sleep(900);
                assert.equal((await tabs()).find(x => x.on).label, want, word);
                await page.fill('[data-mt-search]', ''); await B.go('maintenance', {maintenanceTab: 'look_portraits'}); await sleep(700);
            }
        });
        await t('les liens vers un réglage précis ouvrent le bon onglet (Accessibilité → « Taille typographique », regAReveal)', async () => {
            await B.go('maintenance', {maintenanceTab: 'accessibilite'}); await sleep(1200);
            const link = page.locator('[data-a11y-go-theme]').first();
            if (await link.count()) {
                await link.click(); await sleep(1800);
                assert.equal(await page.evaluate(() => window.LCNDA_APP.state.maintenanceTab), 'look_theme');
                assert.equal((await tabs()).find(x => x.on).label, 'Texte et liens');
                assert.deepEqual(await seen(['f:fontScale']), {'f:fontScale': true});
            }
            await open('Thème');
            assert.equal(await page.evaluate(() => window.LCNDA_APP.regAReveal(document.querySelector('#lc-distances [name="cd_unit"]'))), true);
            await sleep(200); assert.equal((await tabs()).find(x => x.on).label, LNDU);
            assert.equal(await page.evaluate(() => window.LCNDA_APP.regAReveal(document.body)), false, 'rien hors des onglets');
        });
        await t('« ↺ Remettre comme au départ » (en bas) marche toujours, et la page revient sur le même onglet', async () => {
            await open(LNDU);
            await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.fontScale = '1.2'; localStorage.setItem('genealogie-design', JSON.stringify(d)); });
            await page.evaluate(() => { const pg = document.querySelector('#workspace > .page'); if (pg) pg.dataset.essaiAvant = '1'; });
            await page.click('.lc-theme-foot #reset-design');
            await page.waitForFunction(() => document.querySelector('#workspace > .page:not([data-essai-avant]) .reg-a-tabs'), null, {timeout: 20000}); await sleep(900);
            assert.ok(['1', undefined].includes(await page.evaluate(() => JSON.parse(localStorage.getItem('genealogie-design') || '{}').fontScale)), 'la taille revient comme au départ');
            assert.equal(await page.evaluate(() => document.documentElement.style.fontSize || '100%'), '100%');
            assert.equal((await tabs()).find(x => x.on).label, LNDU);
            assert.deepEqual(await seen(FOOT), Object.fromEntries(FOOT.map(s => [s, true])));
        });
        await t('390 px : pas de défilement de côté, la barre d’onglets défile en elle-même ; chaque onglet', async () => {
            await page.setViewportSize({width: 390, height: 844}); await open('Thème');
            for (const label of TABS) {
                await page.locator('.reg-a-tabs [data-reg-a-tab]', {hasText: label}).first().scrollIntoViewIfNeeded(); await click(label);
                const r = await page.evaluate(() => { const bar = document.querySelector('.reg-a-tabs'); return {doc: document.documentElement.scrollWidth, win: window.innerWidth, bar: bar.getBoundingClientRect().right, scrolls: bar.scrollWidth > bar.clientWidth}; });
                assert.ok(r.doc <= r.win + 1, `${label} : ${r.doc} > ${r.win}`); assert.ok(r.bar <= r.win + 1, `${label} : la barre déborde`);
                if (label === 'Thème') assert.ok(r.scrolls, 'la barre défile (huit onglets)');
            }
            await page.setViewportSize({width: 1440, height: 900});
        });
        await t('thème sombre : la barre et le pied se lisent (onglet choisi bien contrasté), le pied a son trait', async () => {
            await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); d.preset = 'dark'; localStorage.setItem('genealogie-design', JSON.stringify(d)); window.LCNDA_APP.applyDesign?.(); });
            await open('Fonds');
            const r = await page.evaluate(() => {
                const rgb = c => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number), lum = c => { const v = rgb(c).map(x => x / 255).map(x => x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * v[0] + .7152 * v[1] + .0722 * v[2]; };
                const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
                const bgOf = el => { for (let e = el; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return 'rgb(255,255,255)'; };
                const on = document.querySelector('.reg-a-tabs [aria-selected="true"]'), off = document.querySelector('.reg-a-tabs [aria-selected="false"]'), foot = document.querySelector('.lc-theme-foot'), reset = foot.querySelector('#reset-design');
                return {dark: document.documentElement.dataset.theme || '', on: ratio(getComputedStyle(on).color, bgOf(on)), off: ratio(getComputedStyle(off).color, bgOf(off)), reset: ratio(getComputedStyle(reset).color, bgOf(reset)), line: getComputedStyle(foot).borderTopWidth, page: bgOf(document.querySelector('#workspace > .page'))};
            });
            assert.ok(r.on >= 4.5, `onglet choisi ${r.on.toFixed(2)}`); assert.ok(r.off >= 4.5, `autre onglet ${r.off.toFixed(2)}`); assert.ok(r.reset >= 4.5, `↺ ${r.reset.toFixed(2)}`);
            assert.equal(r.line, '2px');
            await page.evaluate(() => { localStorage.removeItem('genealogie-design'); window.LCNDA_APP.applyDesign?.(); });
        });
        await t('les autres pages ne changent pas : « Portraits et avatars » sans pied ; la présentation d’avant garde la page « Apparence » entière', async () => {
            await B.go('maintenance', {maintenanceTab: 'look_portraits'}); await sleep(1200);
            assert.equal(await page.locator('#workspace .lc-theme-foot').count(), 0);
            await page.evaluate(async () => { window.LCNDA_APP.setReglagesA(false); window.LCNDA_APP.renderSidebar(); await window.LCNDA_APP.renderMaintenance(); }); await sleep(1000);
            await B.go('maintenance', {maintenanceTab: 'design'}); await sleep(1500);
            const r = await page.evaluate(() => ({foot: !!document.querySelector('.lc-theme-foot'), tabs: document.querySelectorAll('.reg-a-tabs').length, actions: !!document.querySelector('#design-form > .design-actions #reset-design'), presets: !!document.querySelector('#design-form > .ui-presets'),
                shown: ['#lc-fond', '#lc-icone-app', '#lc-liens-panel', '#lc-accord', '#my-presets'].filter(s => document.querySelector(s)?.getClientRects().length).length}));
            assert.deepEqual(r, {foot: false, tabs: 0, actions: true, presets: true, shown: 5});
            await page.evaluate(async () => { window.LCNDA_APP.setReglagesA(true); window.LCNDA_APP.renderSidebar(); await window.LCNDA_APP.renderMaintenance(); }); await sleep(800);
        });
        await t('aucune erreur JavaScript', async () => assert.deepEqual(B.errs, []));
    } finally { await B.stop(); }
    console.log(`${failed ? '✗' : '✓'} Thème et couleurs en onglets : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
