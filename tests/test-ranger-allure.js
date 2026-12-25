'use strict';
/**
 * 📊 Diagrammes → « ⚙️ Personnaliser » → « ✎ Ranger la liste » → « 🖼 Allure de la liste »
 * (assets/js/heritage-diagram-perso-rangement.js, assets/css/heritage-diagram-perso.css ; maquette docs/design/ranger-liste-cadres.html).
 *     flock …/browser.lock node tests/test-ranger-allure.js        (RLA_SHOTS=<dossier> pour les captures)
 * 1. Sans navigateur : validation stricte de l'allure (liste fermée, nombres bornés, couleur #hex, trait connu, cadre validé par
 *    heritage-cadres.js), gardée avec le rangement (pour tous / pour une sorte), « 💾 Mes allures » nettoyées.
 * 2. Navigateur (base d'essai tests/prendre-depuis-seed.js) : rien de réglé = la liste exactement comme avant ; chaque allure
 *    (sans cadre, trait fin, cadre, cartes) ; ⚙️ réglages avancés (épaisseur, puces, trait simple, dessiné, ✏️ à moi, ✏️ Créer mon trait,
 *    couleur, ★ à part, trait après les ★ même avec un trait dessiné, couleur par famille, icônes, taille des titres, 🖌 tout régler
 *    en détail) ; 💾 Mes allures (garder, poser, renommer, supprimer, ↶ Annuler) ; ↺ Comme au départ (↶ Annuler) ; pour tous / pour
 *    cette sorte ; consultation ; 390 px en sombre sans défilement de côté ; aucune erreur.
 *  Noms inventés : MAZAUD, LACOMBE.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = v => JSON.parse(JSON.stringify(v));
const KEY = 'genealogie-diagram-perso-rangement';

/* ── 1. Bac à sable ── */
const store = {};
const sb = {window: {localStorage: {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }}}, console, setTimeout, clearTimeout, performance, Intl, MutationObserver: class { observe() {} }, CSS: {escape: s => s}, fetch: () => new Promise(() => {}), document: {documentElement: {}, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({})}};
sb.localStorage = sb.window.localStorage;
sb.window.LCNDA_APP = {state: {bootstrap: {startPersonId: 1}}};
vm.createContext(sb);
for (const f of ['heritage-cadres.js', 'heritage-diagrams-render.js', 'heritage-diagram-perso.js', 'heritage-diagram-perso-rangement.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const T = sb.window.LCNDA_EXT.diagramPersoTidy, LK = T.look;

const sandbox = async () => {
    await t('allure : validation stricte, seul ce qui change est gardé', () => {
        assert.equal(LK.clean(null), null); assert.equal(LK.clean({}), null);
        assert.equal(LK.clean(J(LK.DEF)), null, 'le départ = rien à garder');
        assert.deepEqual(J(LK.clean({m: 'card', bw: 2.5, bs: 'wave', bc: '#AA0000', bg: 'alt', sh: 'soft', br: 6, pd: 'a', gap: 12, favx: true, openx: false, hovx: true, famx: true, sepx: true, ic: 'h', fs: 115})),
            {m: 'card', bg: 'alt', sh: 'soft', pd: 'a', ic: 'h', favx: true, openx: false, famx: true, sepx: true, bw: 2.5, br: 6, gap: 12, fs: 115, bs: 'wave', bc: '#aa0000'});
        const bad = LK.clean({m: 'cadre;x', bw: 9, br: -1, gap: 31, fs: 87, bs: 'url(x)', bc: 'red', bg: 'image', sh: 'none; color:red', favx: 'oui', ic: 'g ', cadre: {bw: 99, bc: 'javascript:1', bs: 'zz'}, extra: 1});
        assert.equal(bad, null, 'tout est refusé : ' + JSON.stringify(bad));
        assert.equal(LK.clean({bw: 0.25}), null, 'épaisseur : par pas de 0,5');
        assert.deepEqual(J(LK.clean({bs: 'perso:feuil1'})), {bs: 'perso:feuil1'}, 'un trait à moi');
        assert.deepEqual(J(LK.clean({cadre: {bw: 3, bc: 'bleu', head: 'color', zz: 1}})), {cadre: {bw: 3, bc: 'bleu'}}, 'le cadre en détail : validé par heritage-cadres.js');
    });
    await t('allure gardée avec le rangement : pour tous, pour une sorte, et le rangement la garde', () => {
        for (const k of Object.keys(store)) delete store[k];
        LK.set('columns', 'all', {m: 'box'});
        let pf = T.prefs(); assert.deepEqual(J(pf.all), {order: [], hide: [], fav: [], look: {m: 'box'}});
        assert.equal(LK.of('pie').m, 'box', 'une autre sorte : l’allure commune');
        LK.set('pie', 'kind', {m: 'line', bw: 4});
        pf = T.prefs(); assert.deepEqual(J(pf.kinds.pie.look), {m: 'line', bw: 4}); assert.equal(pf.all.look.m, 'box', 'le commun ne bouge pas');
        T.saveLayout('columns', 'all', {order: ['notes', 'style'], hide: [], fav: ['notes']}, ['style', 'notes']);
        assert.equal(T.prefs().all.look.m, 'box', 'ranger garde l’allure');
        T.saveLayout('bars', 'kind', {order: ['style'], hide: [], fav: []}, ['style']);
        assert.equal(T.prefs().kinds.bars.look.m, 'box', 'pour cette sorte : part de l’allure commune');
        LK.set('columns', 'all', null);
        pf = T.prefs(); assert.equal(pf.all.look, undefined); assert.deepEqual(J(pf.all.fav), ['notes'], 'le rangement reste');
        LK.set('pie', 'kind', null); assert.equal(T.prefs().kinds.pie, undefined, 'plus rien pour la sorte : retirée');
    });
    await t('💾 Mes allures : nettoyées (noms, doubles, 30 au plus, allure validée)', () => {
        store[KEY] = JSON.stringify({looks: [{name: '  Cartes   aérées ', look: {m: 'card', gap: 14}}, {name: 'Cartes aérées', look: {m: 'box'}}, {name: '', look: {}}, {name: '<b>x</b>\u0007', look: {m: 'zz'}}, 'non',
            ...Array.from({length: 40}, (_, i) => ({name: 'L' + i, look: {m: 'line'}}))]});
        const l = T.prefs().looks;
        assert.equal(l[0].name, 'Cartes aérées'); assert.deepEqual(J(l[0].look), {m: 'card', gap: 14});
        assert.equal(l.filter(x => x.name === 'Cartes aérées').length, 1, 'sans double');
        assert.equal(l[1].name, '<b>x</b>', 'gardé comme texte (échappé à l’affichage)'); assert.deepEqual(J(l[1].look), {});
        assert.ok(l.length <= 30);
        store[KEY] = JSON.stringify({looks: 'tout'}); assert.deepEqual(J(T.prefs().looks), []);
    });
};

/* ── 2. Navigateur ── */
const COLS = {kind: 'columns', o: {title: 'Baptêmes MAZAUD'}, series: [{name: 'Baptêmes'}, {name: 'Sépultures'}], rows: [['1750', 32, 25], ['1760', 28, 41], ['1770', 35, 22], ['1780', 38, 27]].map(([label, s0, s1]) => ({label, s0, s1}))};
const BARS = {...COLS, kind: 'bars', o: {title: 'Mariages LACOMBE'}};
const TRAIT = {id: 'feuil', nom: 'Feuillage', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36"><path d="M18 2 C24 10 24 26 18 34 C12 26 12 10 18 2 Z" fill="currentColor"/></svg>', tranche: 12};

const browserPart = async () => {
    let B;
    try { B = await require('./prendre-depuis-seed.js').start(); } catch (e) { console.log('… navigateur ou PHP indisponible : partie navigateur sautée (' + (e.message || e).split('\n')[0] + ')'); return; }
    const errors = [];
    const SHOTS = process.env.RLA_SHOTS || '';
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|tile\.openstreetmap|ERR_TUNNEL|net::/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPersoTidy?.look && window.LCNDA_EXT?.cadres, null, {timeout: 30000}); await p.waitForTimeout(300); };
    const shot = async (p, name, sel = '.h-dg-dlg') => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); const el = sel ? await p.$(sel) : null; await (el || p).screenshot({path: path.join(SHOTS, name + '.png')}); };
    const closeEditor = p => p.evaluate(() => { document.querySelectorAll('.cadre-pop').forEach(x => x.remove()); document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }); });
    const openSpec = async (p, spec) => { await closeEditor(p); await p.evaluate(s => { window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: 'Essai'}); }, spec); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
    const perso = async p => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp] [data-dgp-q]'); };
    const until = (p, fn, arg, what) => p.waitForFunction(fn, arg, {timeout: 8000}).catch(() => { throw new Error('attente : ' + what); });
    const prefs = p => p.evaluate(k => { try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch (_) { return {}; } }, KEY);
    const clearPrefs = p => p.evaluate(k => localStorage.removeItem(k), KEY);
    const undo = p => p.locator('.toast button:has-text("Annuler"), .ui-toast button:has-text("Annuler")').last().click();
    const edit = async p => { await p.click('.h-dg-dlg [data-dgr-go]'); await p.waitForSelector('.h-dg-dlg [data-dgr-list]'); };
    const lookTab = async p => { await p.click('.h-dg-dlg [data-dgr-tab="look"]'); await p.waitForSelector('.h-dg-dlg [data-dgl-panel]'); };
    const adv = async p => { const open = await p.$eval('.h-dg-dlg [data-dgl-adv]', d => d.open); if (!open) await p.click('.h-dg-dlg [data-dgl-adv] > summary'); };
    const done = async p => { await p.click('.h-dg-dlg [data-dgr-ok]'); await until(p, () => !document.querySelector('.h-dg-dlg [data-dgr]'), null, 'fin du rangement'); };
    const mode = (p, m) => p.check(`.h-dg-dlg [data-dgl="m"][value="${m}"]`);
    const setRange = (p, k, v) => p.$eval(`.h-dg-dlg input[type=range][data-dgl="${k}"]`, (r, x) => { r.value = String(x); r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }, v);
    const pick = (p, k, v) => p.selectOption(`.h-dg-dlg select[data-dgl="${k}"]`, v);
    const sec = (p, id, fn) => p.$eval(`.h-dg-dlg [data-dgp-sec="${id}"]`, fn);
    const css = (p, id, props) => p.$eval(`.h-dg-dlg [data-dgp-sec="${id}"]`, (d, ps) => { const c = getComputedStyle(d); return Object.fromEntries(ps.map(x => [x, c[x]])); }, props);
    const PROPS = ['borderTopWidth', 'borderBottomWidth', 'borderTopStyle', 'borderTopColor', 'borderRadius', 'boxShadow', 'backgroundColor', 'marginTop', 'borderImageSource'];
    try {
        const p = B.page; watch(p); await ready(p);

        let before;
        await t('navigateur : rien de réglé = la liste exactement comme avant (même en ouvrant l’onglet 🖼)', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p);
            before = {style: await css(p, 'style', PROPS), notes: await css(p, 'notes', PROPS), sum: await p.$eval('.h-dg-dlg [data-dgp-sec="notes"] > summary', s => { const c = getComputedStyle(s); return [c.fontSize, c.paddingTop, c.backgroundColor, s.textContent]; })};
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.hasAttribute('data-dgl') || [...b.classList].some(c => c.startsWith('is-dgl'))), false, 'aucune allure posée');
            assert.equal(before.sum[3].includes('✏️ Annotations'), true, 'le titre garde son icône');
            await edit(p); await lookTab(p);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl="m"][value="none"]', e => e.checked), true, '« Sans cadre » choisi au départ');
            assert.equal(await sec(p, 'style', d => !!d.getClientRects().length), true, 'les vraies sections restent visibles (aperçu en direct)');
            const pcs = await p.$$eval('.h-dg-dlg [data-dgl-panel] .h-dgl-pc', l => l.map(x => x.textContent));
            assert.ok(pcs.length >= 10 && pcs.every(x => /✓/.test(x) && /✗/.test(x)), 'chaque choix : ✓ avantage · ✗ inconvénient');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-adv]', d => d.open), false, 'réglages avancés repliés');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-reset]', b => b.disabled), true, '↺ grisé : rien à remettre');
            await shot(p, '01-allure');
            await done(p);
            assert.deepEqual(await prefs(p), {}, 'rien de gardé');
            assert.deepEqual({style: await css(p, 'style', PROPS), notes: await css(p, 'notes', PROPS)}, {style: before.style, notes: before.notes}, 'mêmes styles qu’avant');
        });

        await t('navigateur : chaque allure (trait fin, cadre, cartes, sans cadre) change la vraie liste tout de suite', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p); await lookTab(p);
            await mode(p, 'line');
            let c = await css(p, 'notes', PROPS);
            assert.equal(c.borderBottomWidth, '2px'); assert.equal(c.borderTopWidth, '0px'); assert.equal(c.borderBottomWidth, '2px');
            assert.equal((await prefs(p)).all.look.m, 'line', 'gardé tout de suite, pour tous');
            await mode(p, 'box');
            c = await css(p, 'notes', PROPS);
            assert.equal(c.borderTopWidth, '2px'); assert.equal(c.borderRadius, '0px'); assert.equal(c.borderTopStyle, 'solid');
            await mode(p, 'card');
            c = await css(p, 'notes', PROPS);
            assert.match(c.boxShadow, /3px 3px 0px/, 'ombre décalée : ' + c.boxShadow); assert.ok(parseFloat(c.marginTop) >= 10, 'cartes espacées : ' + c.marginTop);
            await shot(p, '02-cartes');
            await mode(p, 'none');
            { const pf = await prefs(p); assert.equal(pf.all, undefined, 'retour à « Sans cadre » sans rien d’autre : plus rien de gardé'); assert.equal(pf.kinds, undefined); }
            assert.deepEqual(await css(p, 'notes', PROPS), before.notes, 'comme avant');
            await done(p);
        });

        await t('navigateur : ⚙️ réglages avancés — épaisseur, puces, trait simple, dessiné, couleur, coins, espace', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p); await lookTab(p); await mode(p, 'box'); await adv(p);
            await setRange(p, 'bw', 5);
            assert.equal((await css(p, 'notes', PROPS)).borderTopWidth, '5px');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-out="bw"]', o => o.textContent), '5 px');
            await setRange(p, 'bw', 0.5);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-out="bw"]', o => o.textContent), '0,5 px');
            await p.click('.h-dg-dlg [data-dgl-set="bw"][data-v="6"]');
            assert.equal((await css(p, 'notes', PROPS)).borderTopWidth, '6px', 'puce « Très épais »');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-set="bw"][data-v="6"]', b => b.getAttribute('aria-pressed')), 'true');
            assert.equal(await p.$eval('.h-dg-dlg input[type=range][data-dgl="bw"]', r => r.value), '6', 'le curseur suit');
            await pick(p, 'bs', 'dashed');
            assert.equal((await css(p, 'notes', PROPS)).borderTopStyle, 'dashed');
            const groups = await p.$$eval('.h-dg-dlg select[data-dgl="bs"] optgroup', l => l.map(g => [g.label, g.children.length]));
            assert.equal(groups.length, 3, 'Simples, Dessinés, Mes traits : ' + JSON.stringify(groups)); assert.ok(groups[1][1] >= 10, 'les traits dessinés qui existent déjà');
            await pick(p, 'bs', 'wave');
            const c0 = await css(p, 'notes', PROPS);
            assert.match(c0.borderImageSource, /svg/, 'trait dessiné : border-image');
            assert.equal(c0.borderTopWidth, '18px', 'un trait dessiné assez large pour se voir (3 × l’épaisseur)');
            await p.$eval('.h-dg-dlg [data-dgl="bc"]', i => { i.value = '#aa0000'; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); });
            assert.equal((await prefs(p)).all.look.bc, '#aa0000', 'couleur par UI.colorField');
            assert.match(decodeURIComponent((await css(p, 'notes', PROPS)).borderImageSource), /#aa0000/, 'le trait dessiné prend la couleur');
            await pick(p, 'bs', 'solid');
            assert.equal((await css(p, 'notes', PROPS)).borderTopColor, 'rgb(170, 0, 0)');
            await setRange(p, 'br', 12); assert.equal((await css(p, 'notes', PROPS)).borderRadius, '12px');
            await setRange(p, 'gap', 20); assert.equal((await css(p, 'notes', PROPS)).marginTop, '20px');
            await pick(p, 'bg', 'soft');
            assert.notEqual((await css(p, 'notes', PROPS)).backgroundColor, before.notes.backgroundColor, 'fond léger');
            await pick(p, 'pd', 'a');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="notes"] > summary', s => getComputedStyle(s).paddingTop), '16px', 'aéré');
            await pick(p, 'ic', 'h');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="notes"] .h-dgl-ic', s => getComputedStyle(s).display), 'none', 'icônes cachées');
            await pick(p, 'ic', 'g');
            await setRange(p, 'fs', 130);
            const fs1 = await p.$eval('.h-dg-dlg [data-dgp-sec="notes"] > summary', s => parseFloat(getComputedStyle(s).fontSize));
            assert.ok(fs1 > parseFloat(before.sum[0]) * 1.2, 'titres plus grands : ' + fs1);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-out="fs"]', o => o.textContent), '130 %');
            const L = (await prefs(p)).all.look;
            assert.deepEqual(L, {m: 'box', bg: 'soft', pd: 'a', ic: 'g', bw: 6, br: 12, gap: 20, fs: 130, bc: '#aa0000'});
            await shot(p, '03-avance');
            await done(p);
        });

        await t('navigateur : ✏️ mon trait dans la liste, et « ✏️ Créer mon trait… » ouvre l’éditeur qui existe', async () => {
            await p.evaluate(tr => window.LCNDA_EXT.cadres.traits.write([tr]), TRAIT);
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p); await lookTab(p); await mode(p, 'card'); await adv(p);
            const mine = await p.$$eval('.h-dg-dlg select[data-dgl="bs"] optgroup:last-child option', l => l.map(o => [o.value, o.textContent]));
            assert.deepEqual(mine, [['perso:feuil', 'Feuillage']]);
            await pick(p, 'bs', 'perso:feuil');
            assert.match((await css(p, 'notes', PROPS)).borderImageSource, /svg/, 'mon trait posé');
            assert.equal((await prefs(p)).all.look.bs, 'perso:feuil');
            await p.click('.h-dg-dlg [data-dgl-trait]');
            await until(p, () => !!document.querySelector('dialog.cadre-tr-dlg[open]'), null, 'l’éditeur des traits');
            await p.keyboard.press('Escape');
            await until(p, () => !document.querySelector('dialog.cadre-tr-dlg[open]'), null, 'éditeur fermé');
            assert.ok(await p.$('.h-dg-dlg [data-dgl-panel]'), 'le panneau reste');
            // mon trait effacé : un trait plein, sans casse
            await p.evaluate(() => window.LCNDA_EXT.cadres.traits.write([]));
            await p.click('.h-dg-dlg [data-dgr-tab="order"]'); await lookTab(p);
            assert.equal((await css(p, 'notes', PROPS)).borderImageSource, 'none');
            await done(p);
        });

        await t('navigateur : ★ à part, trait entre les ★ et le reste (visible même avec un trait dessiné), couleur par famille, section ouverte', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p);
            await p.click('.h-dg-dlg [data-dgr-list] > li[data-dgr-id="time"] [data-dgr-a="fav"]');
            await lookTab(p); await mode(p, 'box'); await adv(p);
            await pick(p, 'bs', 'zigzag');
            await p.check('.h-dg-dlg [data-dgl="sepx"]');
            const hr = await p.$eval('.h-dg-dlg [data-dgp] > .h-dgl-sep', h => ({prev: h.previousElementSibling?.dataset.dgpSec, w: getComputedStyle(h).borderTopWidth, vis: h.getBoundingClientRect().width > 50}));
            assert.deepEqual(hr, {prev: 'time', w: '3px', vis: true}, 'le filet après le dernier ★');
            await p.check('.h-dg-dlg [data-dgl="favx"]');
            const fav = await css(p, 'time', PROPS);
            assert.equal(fav.borderImageSource, 'none', 'le ★ a son propre cadre plein'); assert.equal(fav.borderTopWidth, '3px');
            assert.notEqual(fav.borderTopColor, (await css(p, 'notes', PROPS)).borderTopColor);
            await p.check('.h-dg-dlg [data-dgl="famx"]');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-fams]', e => e.hidden), false, 'la légende des familles');
            const fam = await p.$$eval('.h-dg-dlg [data-dgp] > details', l => l.map(d => [d.dataset.dgpSec || d.dataset.dgpXsec, d.dataset.dglF || '']).filter(x => ['style', 'notes', 'refs', 'time'].includes(x[0])));
            assert.deepEqual(Object.fromEntries(fam), {time: 'e', style: 'a', notes: 'b', refs: 'c'});
            assert.match((await css(p, 'notes', PROPS)).boxShadow, /inset/, 'la bande de couleur');
            await p.evaluate(() => { const d = document.querySelector('.h-dg-dlg [data-dgp-sec="refs"]'); d.open = true; });
            const op = await p.$eval('.h-dg-dlg [data-dgp-sec="refs"] > summary', s => getComputedStyle(s).backgroundColor);
            const cl = await p.$eval('.h-dg-dlg [data-dgp-sec="facet"] > summary', s => getComputedStyle(s).backgroundColor);
            assert.notEqual(op, cl, 'la section ouverte mise en valeur');
            await p.uncheck('.h-dg-dlg [data-dgl="openx"]');
            // la couleur change en douceur : on lit la couleur d'arrivée, une fois le fondu fini
            await p.waitForFunction(() => !document.querySelector('.h-dg-dlg [data-dgp-sec="refs"] > summary').getAnimations().some(a => a.playState === 'running'), null, {timeout: 5000});
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp-sec="refs"] > summary', s => getComputedStyle(s).backgroundColor), cl);
            await shot(p, '04-favoris');
            await done(p);
        });

        await t('navigateur : « 🖌 Tout régler en détail… » ouvre l’éditeur des cadres, posé par-dessus', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p); await lookTab(p); await mode(p, 'box'); await adv(p);
            await p.click('.h-dg-dlg [data-dgl-detail]');
            await p.waitForSelector('.cadre-pop');
            await p.$eval('.cadre-pop [data-cadre-range="br"]', r => { r.value = '9'; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(p, () => /"cadre"/.test(localStorage.getItem('genealogie-diagram-perso-rangement') || ''), null, 'cadre gardé');
            assert.deepEqual((await prefs(p)).all.look.cadre, {br: 9});
            assert.equal(await sec(p, 'notes', d => d.classList.contains('has-cadre')), true, 'posé sur chaque section');
            assert.equal((await css(p, 'notes', PROPS)).borderRadius, '9px', 'par-dessus l’allure');
            await p.keyboard.press('Escape');
            await until(p, () => !document.querySelector('.cadre-pop'), null, 'éditeur fermé');
            await p.click('.h-dg-dlg [data-dgl-nodetail]');
            assert.equal((await prefs(p)).all.look.cadre, undefined);
            assert.equal(await sec(p, 'notes', d => d.classList.contains('has-cadre')), false, 'retiré');
            await undo(p); await p.waitForTimeout(150);
            assert.deepEqual((await prefs(p)).all.look.cadre, {br: 9}, '↶ Annuler');
            await done(p);
        });

        await t('navigateur : 💾 Mes allures — garder, poser, renommer, supprimer (↶ Annuler) ; ↺ Comme au départ (↶ Annuler)', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p); await lookTab(p);
            await mode(p, 'card'); await adv(p); await setRange(p, 'gap', 14);
            await p.click('.h-dg-dlg [data-dgl-save]');
            await p.waitForSelector('.h-dg-dlg [data-dgl-name]');
            assert.equal(await p.evaluate(() => document.activeElement?.hasAttribute('data-dgl-name')), true, 'le champ du nom a le focus');
            await p.fill('.h-dg-dlg [data-dgl-name]', 'Cartes aérées'); await p.press('.h-dg-dlg [data-dgl-name]', 'Enter');
            await until(p, () => !document.querySelector('.h-dg-dlg [data-dgl-name]'), null, 'nom gardé');
            let pf = await prefs(p);
            assert.deepEqual(pf.looks, [{name: 'Cartes aérées', look: {m: 'card', gap: 14}}]);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-preset]', s => s.selectedOptions[0].textContent), 'Cartes aérées');
            await p.click('.h-dg-dlg [data-dgl-reset]');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.hasAttribute('data-dgl')), false, '↺ Comme au départ');
            assert.equal((await prefs(p)).all, undefined);
            await undo(p); await p.waitForTimeout(150);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.getAttribute('data-dgl')), 'card', '↶ Annuler rend l’allure');
            await mode(p, 'line');
            await p.selectOption('.h-dg-dlg [data-dgl-preset]', '0');
            await until(p, () => document.querySelector('.h-dg-dlg [data-dgp]')?.getAttribute('data-dgl') === 'card', null, 'allure posée');
            assert.deepEqual((await prefs(p)).all.look, {m: 'card', gap: 14});
            await undo(p); await p.waitForTimeout(150);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.getAttribute('data-dgl')), 'line', '↶ Annuler : l’allure d’avant');
            // renommer
            await p.selectOption('.h-dg-dlg [data-dgl-preset]', '0');
            await p.click('.h-dg-dlg [data-dgl-ren]');
            await p.fill('.h-dg-dlg [data-dgl-name]', 'Sobre <b>trait</b>'); await p.click('.h-dg-dlg [data-dgl-nameok]');
            pf = await prefs(p); assert.equal(pf.looks[0].name, 'Sobre <b>trait</b>');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl-preset]', s => s.selectedOptions[0].textContent), 'Sobre <b>trait</b>', 'affiché tel quel, jamais en HTML');
            assert.equal(await p.$('.h-dg-dlg [data-dgl-panel] b b'), null);
            // supprimer
            await p.click('.h-dg-dlg [data-dgl-del]');
            assert.equal((await prefs(p)).looks, undefined, 'supprimée');
            await until(p, () => [...document.querySelectorAll('.toast, .ui-toast')].some(x => /supprimée/.test(x.textContent)), null, 'message');
            await undo(p); await p.waitForTimeout(150);
            assert.equal((await prefs(p)).looks?.[0]?.name, 'Sobre <b>trait</b>', '↶ Annuler la rend');
            // Échap dans le nom : renonce sans fermer le rangement
            await p.click('.h-dg-dlg [data-dgl-save]'); await p.press('.h-dg-dlg [data-dgl-name]', 'Escape');
            assert.ok(await p.$('.h-dg-dlg [data-dgl-panel]'), 'le panneau reste'); assert.equal(await p.$('.h-dg-dlg [data-dgl-name]'), null);
            await done(p);
        });

        await t('navigateur : pour cette sorte seulement (colonnes), l’allure commune ailleurs (barres)', async () => {
            await clearPrefs(p); await openSpec(p, COLS); await perso(p); await edit(p); await lookTab(p);
            await mode(p, 'line');
            await p.check('.h-dg-dlg [data-dgr-scope][value="kind"]');
            assert.ok(await p.$('.h-dg-dlg [data-dgl-panel]'), 'on reste sur l’allure');
            await mode(p, 'box');
            let pf = await prefs(p);
            assert.equal(pf.all.look.m, 'line'); assert.equal(pf.kinds.columns.look.m, 'box');
            await done(p);
            await openSpec(p, BARS); await perso(p);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.getAttribute('data-dgl')), 'line', 'barres : l’allure commune');
            await openSpec(p, COLS); await perso(p);
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.getAttribute('data-dgl')), 'box', 'colonnes : la sienne');
            await edit(p); await lookTab(p);
            await p.check('.h-dg-dlg [data-dgr-scope][value="all"]');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.getAttribute('data-dgl')), 'line', 'le commun revient');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgl="m"][value="line"]', e => e.checked), true);
            await done(p);
            pf = await prefs(p); assert.equal(pf.kinds, undefined);
        });

        await t('navigateur : en consultation, pas de rangement mais l’allure gardée s’applique', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await openSpec(p, COLS); await perso(p);
            assert.equal(await p.$('.h-dg-dlg [data-dgr-go]'), null, 'pas de « ✎ Ranger la liste »');
            assert.equal(await p.$eval('.h-dg-dlg [data-dgp]', b => b.getAttribute('data-dgl')), 'line');
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        await t('navigateur : 390 px, sombre, sans défilement de côté, cibles assez grandes', async () => {
            const ctx = await B.browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'});
            const pm = await ctx.newPage(); watch(pm);
            await pm.goto(B.base); await ready(pm);
            await pm.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            await openSpec(pm, COLS); await perso(pm); await edit(pm); await lookTab(pm); await mode(pm, 'card'); await adv(pm);
            await pm.evaluate(() => { document.querySelector('.h-dg-dlg [data-dgl="famx"]').click(); document.querySelector('.h-dg-dlg [data-dgl-save]').click(); });
            await pm.waitForSelector('.h-dg-dlg [data-dgl-name]');
            const over = await pm.evaluate(() => { const d = document.querySelector('.h-dg-dlg .h-dgp'); return d ? d.scrollWidth - d.clientWidth : -1; });
            assert.ok(over <= 2, 'pas de défilement de côté : ' + over);
            const wide = await pm.evaluate(() => [...document.querySelectorAll('.h-dg-dlg .h-dgl-opt, .h-dg-dlg .h-dgl-row, .h-dg-dlg .h-dgl-f, .h-dg-dlg .h-dgr-tabs, .h-dg-dlg .h-dgl-chips')].filter(s => s.scrollWidth - s.clientWidth > 2).map(s => s.className));
            assert.deepEqual(wide, [], 'chaque ligne tient');
            const small = await pm.evaluate(() => [...document.querySelectorAll('.h-dg-dlg .h-dgr-tabs button, .h-dg-dlg .h-dgl-row button, .h-dg-dlg .h-dgl-chips button')].filter(b => b.getBoundingClientRect().height < 38).length);
            assert.equal(small, 0, 'cibles d’au moins 38 px de haut');
            const bg = await pm.$eval('.h-dg-dlg .h-dgl-opt', e => getComputedStyle(e).backgroundColor);
            assert.ok(bg.match(/\d+/g).slice(0, 3).map(Number).reduce((a, b) => a + b, 0) < 300, 'fond sombre : ' + bg);
            const sbg = await pm.$eval('.h-dg-dlg [data-dgp-sec="notes"]', e => getComputedStyle(e).backgroundColor);
            const sm = (sbg.match(/[\d.]+/g) || [0, 0, 0, 1]).map(Number);
            assert.ok(sm.slice(0, 3).reduce((a, b) => a + b, 0) < 300 || (sm.length > 3 && sm[3] < 0.2), 'section sombre (ou presque transparente sur le fond sombre) : ' + sbg);
            await shot(pm, '05-390-sombre', null);
            await pm.press('.h-dg-dlg [data-dgl-name]', 'Escape');
            await done(pm);
            const over2 = await pm.evaluate(() => { const d = document.querySelector('.h-dg-dlg .h-dgp'); return d.scrollWidth - d.clientWidth; });
            assert.ok(over2 <= 2, 'après : ' + over2);
            await ctx.close();
        });

        await t('navigateur : données gardées abîmées, sans casse ni CSS glissé', async () => {
            await p.evaluate(k => localStorage.setItem(k, JSON.stringify({all: {order: [], hide: [], fav: [], look: {m: 'box', bc: 'red;background:url(x)', bs: 'url(javascript:1)', bw: '3', br: 1e9, cadre: {bc: 'expression(1)'}}}, looks: [{name: '<img src=x onerror=alert(1)>', look: {m: '<b>'}}]})), KEY);
            await openSpec(p, COLS); await perso(p);
            const st = await p.$eval('.h-dg-dlg [data-dgp]', b => [b.getAttribute('data-dgl'), b.style.getPropertyValue('--dgl-bc'), b.style.getPropertyValue('--dgl-bs')]);
            assert.deepEqual(st, ['box', 'var(--ink, #111)', 'solid'], 'seul ce qui est permis');
            await edit(p); await lookTab(p);
            assert.equal(await p.$('.h-dg-dlg [data-dgl-panel] img'), null, 'le nom reste du texte');
            await done(p);
            await clearPrefs(p);
        });

        await t('aucune erreur dans la console', () => { assert.deepEqual(errors.filter(e => !/tile\.openstreetmap|ERR_/.test(e)), []); });
    } finally {
        await B.stop();
    }
};

(async () => {
    await sandbox();
    if (!process.env.RLA_NO_BROWSER) await browserPart().catch(e => { failed++; console.error('✗ partie navigateur', e); });
    console.log(`${failed ? '✗' : '✓'} Ranger la liste → allure de la liste : ${n} vérifications${failed ? `, ${failed} en échec` : ''}`);
    process.exit(failed ? 1 : 0);
})();
