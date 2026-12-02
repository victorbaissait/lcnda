#!/usr/bin/env node
/* ⭐ Favoris et ensembles de la galerie des diagrammes (assets/js/heritage-diagram-ensembles.js ; la galerie : heritage-diagrams.js
 *  chooseType, et « 📊 Partir des données » : heritage-diagram-donnees.js ; réglage genealogie-diagram-ensembles).
 *  1. « Tous » est l'onglet du départ ; plus de « Conseillés » ;
 *  2. ☆ ajoute aux favoris (à la souris et au clavier, avec un aria-label) et c'est gardé après rechargement ;
 *  3. un ensemble : créé depuis ⋯ (« ＋ Nouvel ensemble… »), 3 dessins (« Ajouter à l'ensemble… »), réordonnés (↑ ↓ et glisser) ;
 *  4. masquer puis remontrer un ensemble (⚙ Onglets) ; 5. « ⭐ Ouvrir sur cet onglet » ; 6. réordonner les onglets (↑ ↓ et glisser) ;
 *  7. supprimer un ensemble sans question, puis ↶ Annuler ; 8. un ensemble vide dit comment le remplir ;
 *  9. un JSON abîmé ou faux ne casse rien (un dessin qui n'existe plus est sauté) ; 10. la clé est dans SITE_DEFAULT_KEYS ;
 * 11. 390 px en sombre : rien ne déborde ; 12. aucune erreur JavaScript.
 *  node tests/test-diagram-ensembles.js */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {start, sleep} = require('./prendre-depuis-seed.js');
const {detect} = require('./test-rien-de-colle.js');
const root = path.join(__dirname, '..');
const KEY = 'genealogie-diagram-ensembles';
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    await t('la clé est gardée avec le défaut du site (api.php et app.js) ; le module est chargé par index.php', () => {
        const app = fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1];
        const api = fs.readFileSync(path.join(root, 'api.php'), 'utf8').match(/function site_defaults_allowed_keys\(\): array\s*\{[^\[]*return \[([\s\S]*?)\];/)[1];
        assert.ok(app.includes(`'${KEY}'`) && api.includes(`'${KEY}'`));
        const idx = fs.readFileSync(path.join(root, 'index.php'), 'utf8');
        assert.match(idx, /heritage-diagram-ensembles\.js\?v=\d+/); assert.match(idx, /heritage-diagram-ensembles\.css\?v=\d+/);
    });

    const B = await start();
    const p = B.page;
    const G = 'dialog.h-dg-gallery[open]';
    const E = (fn, arg) => p.evaluate(fn, arg);
    const store = () => E(k => JSON.parse(localStorage.getItem(k) || 'null'), KEY);
    const closeAll = () => E(() => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }); });
    const open = async () => { await closeAll(); await E(() => { window.LCNDA_EXT.diagramsInternals.chooseType({}); }); await p.waitForSelector(`${G} .dgs-tw`, {timeout: 15000}); await sleep(150); };
    const active = () => p.$eval(`${G} [data-dgs-tab].is-active`, b => b.dataset.dgsTab);
    const tabs = () => p.$$eval(`${G} [data-dgs-tab]`, a => a.map(b => b.dataset.dgsTab));
    const shownItems = () => p.$$eval(`${G} .dgs-body [data-dgs-item]`, a => a.map(x => x.dataset.dgsItem));
    const menuItem = async label => { const b = p.locator('.ui-actmenu button', {hasText: label}).first(); await b.waitFor({timeout: 5000}); await b.click(); await sleep(250); };
    const ready = () => p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.diagramSets && window.LCNDA_EXT?.diagramsInternals, null, {timeout: 60000});
    try {
        await ready(); await E(k => localStorage.removeItem(k), KEY);
        let ids = [];

        await t('1. « Tous » est l’onglet du départ ; ⭐ Favoris à côté ; plus de « Conseillés »', async () => {
            await open();
            assert.strictEqual(await active(), 'all');
            assert.deepStrictEqual(await tabs(), ['fav', 'all']);
            const txt = await p.$eval(`${G} .dgs-tabs`, e => e.textContent); assert.match(txt, /⭐ Favoris \(0\)/); assert.match(txt, /Tous \(\d+\)/);
            assert.doesNotMatch(await p.$eval(G, e => e.textContent), /Conseillés/);
            assert.ok(!(await p.$(`${G} [data-dg-galall]`)), 'plus d’onglet « Conseillés »');
            ids = await shownItems(); assert.ok(ids.length > 40, 'Tous : le catalogue entier (' + ids.length + ')');
            assert.strictEqual(await p.$$eval(`${G} .dgs-tw .dgs-star[aria-label]`, a => a.length), ids.length, 'une ☆ avec son aria-label sur chaque vignette');
            assert.strictEqual(await E(() => document.querySelectorAll('dialog[open]').length), 1);
        });

        await t('2. ☆ ajoute aux favoris (souris et clavier) ; gardé après rechargement', async () => {
            const A0 = ids[0], A1 = ids[1];
            const star = id => `${G} .dgs-body .dgs-star[data-dgs-star="${id}"]`;
            assert.match(await p.$eval(star(A0), b => b.getAttribute('aria-label')), /Ajouter « .+ » aux favoris/);
            await p.click(star(A0)); await sleep(150);
            assert.strictEqual(await p.$eval(star(A0), b => b.getAttribute('aria-pressed')), 'true');
            assert.match(await p.$eval(star(A0), b => b.getAttribute('aria-label')), /Retirer « .+ » des favoris/);
            assert.deepStrictEqual((await store()).fav, [A0]);
            // au clavier : Entrée sur l'étoile (le focus reste dessus après le redessin)
            await p.focus(star(A1)); await p.keyboard.press('Enter'); await sleep(150);
            assert.deepStrictEqual((await store()).fav, [A0, A1]);
            assert.strictEqual(await E(() => document.activeElement?.dataset?.dgsStar || ''), A1, 'le focus reste sur l’étoile');
            await p.keyboard.press('Space'); await sleep(150);
            assert.deepStrictEqual((await store()).fav, [A0]);
            assert.match(await p.$eval(`${G} [data-dgs-tab="fav"]`, b => b.textContent), /\(1\)/);
            await p.reload(); await ready(); await open();
            assert.strictEqual(await active(), 'all', 'toujours « Tous » au départ');
            await p.click(`${G} [data-dgs-tab="fav"]`); await sleep(150);
            assert.strictEqual(await active(), 'fav');
            assert.deepStrictEqual(await shownItems(), [A0], 'le favori est revenu après rechargement');
            assert.strictEqual(await p.$eval(star(A0), b => b.textContent.trim()), '★');
        });

        let SET = '';
        await t('3. un ensemble : ⋯ → « ＋ Nouvel ensemble… », 3 dessins, réordonnés par ↑ ↓ et en glissant', async () => {
            const [a, b, c] = [ids[2], ids[3], ids[4]];
            await p.click(`${G} [data-dgs-tab="all"]`); await sleep(150);
            await p.click(`${G} .dgs-body [data-dgs-more="${a}"]`); await menuItem('Nouvel ensemble…');
            await p.waitForSelector('dialog.dgs-ask[open]'); await p.fill('dialog.dgs-ask [name=name]', 'Mes cartes'); await p.fill('dialog.dgs-ask [name=icon]', '🗺️'); await p.click('dialog.dgs-ask [data-dgs-ok]'); await sleep(250);
            let s = await store(); assert.strictEqual(s.sets.length, 1); SET = s.sets[0].id;
            assert.deepStrictEqual({name: s.sets[0].name, icon: s.sets[0].icon, items: s.sets[0].items}, {name: 'Mes cartes', icon: '🗺️', items: [a]});
            for (const x of [b, c]) { await p.click(`${G} .dgs-body [data-dgs-more="${x}"]`); await menuItem('Ajouter à l’ensemble…'); await menuItem('Mes cartes'); }
            assert.deepStrictEqual((await store()).sets[0].items, [a, b, c]);
            assert.deepStrictEqual(await tabs(), ['fav', SET, 'all'], 'l’onglet de l’ensemble, avant « Tous »');
            assert.match(await p.$eval(`${G} [data-dgs-tab="${SET}"]`, e => e.textContent), /🗺️ Mes cartes \(3\)/);
            await p.click(`${G} [data-dgs-tab="${SET}"]`); await sleep(150);
            assert.deepStrictEqual(await shownItems(), [a, b, c]);
            await p.click(`${G} [data-dgs-arrange]`); await sleep(150);
            assert.strictEqual(await p.$$eval(`${G} .dgs-order li`, l => l.length), 3);
            await p.click(`${G} [data-dgs-down="${a}"]`); await sleep(150);
            assert.deepStrictEqual((await store()).sets[0].items, [b, a, c], '↓');
            await p.click(`${G} [data-dgs-up="${c}"]`); await sleep(150);
            assert.deepStrictEqual((await store()).sets[0].items, [b, c, a], '↑');
            await p.dragAndDrop(`${G} .dgs-order li[data-dgs-item="${a}"]`, `${G} .dgs-order li[data-dgs-item="${b}"]`); await sleep(200);
            assert.deepStrictEqual((await store()).sets[0].items, [a, b, c], 'glisser');
            await p.click(`${G} [data-dgs-arrange]`); await sleep(150);
            assert.deepStrictEqual(await shownItems(), [a, b, c], 'les vignettes suivent l’ordre');
            // glisser une vignette sur une autre
            await p.dragAndDrop(`${G} .dgs-body .dgs-tw[data-dgs-item="${c}"]`, `${G} .dgs-body .dgs-tw[data-dgs-item="${a}"]`); await sleep(200);
            assert.deepStrictEqual((await store()).sets[0].items, [c, a, b], 'glisser une vignette');
        });

        await t('4. masquer puis remontrer un ensemble (⚙ Onglets)', async () => {
            await p.click(`${G} [data-dgs-tab="${SET}"]`); await sleep(100);
            await p.click(`${G} [data-dgs-hide="${SET}"]`); await sleep(200);
            assert.deepStrictEqual(await tabs(), ['fav', 'all'], 'plus d’onglet');
            assert.strictEqual(await active(), 'all');
            assert.deepStrictEqual((await store()).hidden, [SET]);
            await p.click(`${G} [data-dgs-cfg]`); await sleep(150);
            assert.ok(await p.$(`${G} [data-dgs-panel]`));
            assert.strictEqual(await p.$eval(`${G} [data-dgs-show="all"]`, c => c.disabled), true, '« Tous » ne se masque pas');
            await p.click(`${G} [data-dgs-show="${SET}"]`); await sleep(150);
            assert.deepStrictEqual(await tabs(), ['fav', SET, 'all'], 'revenu');
            assert.deepStrictEqual((await store()).hidden, []);
            // Favoris aussi peut se masquer
            await p.click(`${G} [data-dgs-show="fav"]`); await sleep(150);
            assert.deepStrictEqual(await tabs(), [SET, 'all']);
            await p.click(`${G} [data-dgs-show="fav"]`); await sleep(150);
            assert.deepStrictEqual(await tabs(), ['fav', SET, 'all']);
        });

        await t('5. « ⭐ Ouvrir sur cet onglet » : la galerie s’ouvre ensuite sur cet ensemble', async () => {
            await p.click(`${G} [data-dgs-tab="${SET}"]`); await sleep(100);
            const b = p.locator(`${G} .dgs-tools [data-dgs-def="${SET}"]`); assert.match(await b.textContent(), /⭐ Ouvrir sur cet onglet/); await b.click(); await sleep(150);
            assert.strictEqual((await store()).def, SET);
            assert.match(await p.$eval(`${G} .dgs-tools`, e => e.textContent), /S’ouvre sur cet onglet/);
            await open(); assert.strictEqual(await active(), SET);
            await p.reload(); await ready(); await open(); assert.strictEqual(await active(), SET, 'après rechargement aussi');
        });

        await t('6. réordonner les onglets : ↑ ↓ dans ⚙ Onglets, et en glissant', async () => {
            await p.click(`${G} [data-dgs-cfg]`); await sleep(150);
            await p.click(`${G} [data-dgs-tabup="${SET}"]`); await sleep(150);
            assert.deepStrictEqual(await tabs(), [SET, 'fav', 'all']);
            await p.click(`${G} [data-dgs-tabdown="fav"]`); await sleep(150);
            assert.deepStrictEqual(await tabs(), [SET, 'all', 'fav']);
            await p.dragAndDrop(`${G} .dgs-tabs [data-dgs-tab="fav"]`, `${G} .dgs-tabs [data-dgs-tab="${SET}"]`); await sleep(200);
            assert.deepStrictEqual(await tabs(), ['fav', SET, 'all'], 'glisser un onglet');
            await p.dragAndDrop(`${G} .dgs-plist [data-dgs-row="all"]`, `${G} .dgs-plist [data-dgs-row="${SET}"]`); await sleep(200);
            assert.deepStrictEqual(await tabs(), ['fav', 'all', SET], 'glisser une ligne du panneau');
            assert.deepStrictEqual((await store()).order, ['fav', 'all', SET]);
        });

        await t('7. supprimer un ensemble : aucune question, puis ↶ Annuler le remet (dessins, onglet du départ)', async () => {
            const before = await store();
            await p.click(`${G} [data-dgs-tab="${SET}"]`); await sleep(100);
            await p.click(`${G} [data-dgs-del="${SET}"]`); await sleep(250);
            assert.strictEqual(await E(() => document.querySelectorAll('dialog[open]').length), 1, 'pas de boîte de confirmation');
            let s = await store(); assert.strictEqual(s.sets.length, 0); assert.strictEqual(s.def, 'all');
            assert.deepStrictEqual(await tabs(), ['fav', 'all']); assert.strictEqual(await active(), 'all');
            const u = p.locator('.toast button, .ui-toast button', {hasText: '↶'}).last(); await u.waitFor({timeout: 8000}); await u.click(); await sleep(400);
            s = await store(); assert.deepStrictEqual(s, before, 'tout est revenu');
            assert.deepStrictEqual(await tabs(), ['fav', 'all', SET]);
        });

        await t('8. ⧉ dupliquer, ✎ renommer ; un ensemble vide dit comment y ajouter des dessins', async () => {
            await p.click(`${G} [data-dgs-tab="${SET}"]`); await sleep(100);
            await p.click(`${G} .dgs-tools [data-dgs-dup="${SET}"]`); await sleep(200);
            let s = await store(); assert.strictEqual(s.sets.length, 2); const copy = s.sets[1];
            assert.match(copy.name, /Mes cartes \(copie\)/); assert.deepStrictEqual(copy.items, s.sets[0].items);
            assert.strictEqual(await active(), copy.id);
            await p.click(`${G} .dgs-tools [data-dgs-ren="${copy.id}"]`); await p.waitForSelector('dialog.dgs-ask[open]');
            await p.fill('dialog.dgs-ask [name=name]', 'Pour le livret'); await p.fill('dialog.dgs-ask [name=icon]', '📖'); await p.click('dialog.dgs-ask [data-dgs-ok]'); await sleep(200);
            s = await store(); assert.deepStrictEqual([s.sets[1].name, s.sets[1].icon], ['Pour le livret', '📖']);
            assert.match(await p.$eval(`${G} [data-dgs-tab="${copy.id}"]`, e => e.textContent), /📖 Pour le livret/);
            if (!(await p.$(`${G} [data-dgs-panel]`))) { await p.click(`${G} [data-dgs-cfg]`); await sleep(100); }
            await p.click(`${G} [data-dgs-new]`); await p.waitForSelector('dialog.dgs-ask[open]');
            await p.fill('dialog.dgs-ask [name=name]', 'Vide'); await p.click('dialog.dgs-ask [data-dgs-ok]'); await sleep(200);
            const msg = await p.$eval(`${G} .dgs-body`, e => e.textContent);
            assert.match(msg, /Cet ensemble est vide\. Pour y ranger un dessin : onglet « Tous », bouton ⋯ de sa vignette → « Ajouter à l’ensemble… »/);
            await p.click(`${G} [data-dgs-tab="fav"]`); await sleep(100);
            await p.click(`${G} .dgs-body [data-dgs-out], ${G} .dgs-body .dgs-star`); await sleep(150); // le dernier favori retiré
            assert.match(await p.$eval(`${G} .dgs-body`, e => e.textContent), /Pas encore de favori\. Clique ☆/);
        });

        await t('9. un JSON abîmé ou faux ne casse rien ; un dessin qui n’existe plus est sauté', async () => {
            for (const bad of ['{pas du json', '"texte"', '[1,2,3]', 'null', '{"fav": "x", "sets": "y", "order": 3, "hidden": {}, "def": []}']) {
                await E(([k, v]) => localStorage.setItem(k, v), [KEY, bad]); await open();
                assert.strictEqual(await active(), 'all', bad); assert.deepStrictEqual(await tabs(), ['fav', 'all'], bad);
            }
            const good = ids[5];
            await E(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, {fav: [1, '<img src=x onerror=alert(1)>', good, good, 'n_existe_plus'], order: ['zzz', 'all'], hidden: ['all', 'fav2'], def: 'e_absent',
                sets: [{id: 'x'}, null, 7, {id: 'e_ok', name: 5, icon: '<b>💥</b>', items: 'non'}, {id: 'e_deux', name: '  Mes   cartes  ', items: ['n_existe_plus', good, {}, good]}, {id: 'e_deux', name: 'doublon'}]}]);
            await open();
            assert.strictEqual(await active(), 'all');
            assert.deepStrictEqual(await tabs(), ['fav', 'e_ok', 'e_deux', 'all']);
            assert.match(await p.$eval(`${G} [data-dgs-tab="e_ok"]`, e => e.textContent), /Sans nom \(0\)/);
            assert.ok(!(await p.$(`${G} .dgs-tabs b`)), 'pas de HTML venu du réglage');
            await p.click(`${G} [data-dgs-tab="fav"]`); await sleep(100); assert.deepStrictEqual(await shownItems(), [good], 'le dessin disparu est sauté');
            await p.click(`${G} [data-dgs-tab="e_deux"]`); await sleep(100); assert.deepStrictEqual(await shownItems(), [good]);
            assert.match(await p.$eval(`${G} [data-dgs-tab="e_deux"]`, e => e.textContent), /Mes cartes \(1\)/);
            const s = await E(() => window.LCNDA_EXT.diagramSets.load());
            assert.deepStrictEqual(s.fav, [good, 'n_existe_plus']); assert.strictEqual(s.def, 'all'); assert.deepStrictEqual(s.hidden, []);
            assert.strictEqual(s.sets.length, 2); assert.strictEqual(s.sets[0].icon, '💥');
            // un clic sur un dessin d'un ensemble ouvre toujours ce dessin
            await p.click(`${G} .dgs-body .h-dg-tile`); await sleep(200); assert.strictEqual(await E(() => document.querySelectorAll('dialog.h-dg-gallery[open]').length), 0, 'le dessin est choisi');
        });

        await t('10. « 📊 Partir des données » : les mêmes onglets (Tous au départ), le même réglage', async () => {
            const s = await E(() => { const D = window.LCNDA_EXT.diagramData; return {G: D.GALLERY.map(g => g.id)}; });
            assert.ok(s.G.length >= 10);
            const src = fs.readFileSync(path.join(root, 'assets/js/heritage-diagram-donnees.js'), 'utf8');
            assert.doesNotMatch(src, /data-dgd-galall|Conseillés/, 'plus d’onglet « Conseillés »');
            assert.match(src, /diagramSets/);
        });

        await t('11. 390 px en sombre : les onglets nombreux défilent, rien ne dépasse de l’écran', async () => {
            const many = {fav: ids.slice(0, 3), sets: Array.from({length: 12}, (_, i) => ({id: 'e_n' + i, name: `Ensemble numéro ${i + 1} avec un nom assez long`, icon: '📁', items: ids.slice(i, i + 3)})), def: 'all'};
            await E(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, many]);
            await p.setViewportSize({width: 390, height: 844}); await E(() => { document.documentElement.dataset.theme = 'dark'; });
            try {
                for (const [label, prep] of [['Tous', async () => {}], ['⚙ Onglets', async () => { await p.click(`${G} [data-dgs-cfg]`); await sleep(150); }], ['un ensemble', async () => { await p.click(`${G} [data-dgs-tab="e_n4"]`); await sleep(150); }], ['↕ Ranger', async () => { await p.click(`${G} [data-dgs-arrange]`); await sleep(150); }]]) {
                    if (label === 'Tous') await open(); await prep();
                    const o = await E(sel => { const d = document.querySelector(sel), r = d.getBoundingClientRect(), tabs = d.querySelector('.dgs-tabs').getBoundingClientRect();
                        const out = [...d.querySelectorAll('.dgs *, .dgs-body *')].filter(e => !e.closest('.dgs-tabs, svg') && e.getBoundingClientRect().width > 0 && e.getBoundingClientRect().right > innerWidth + 1).map(e => e.className || e.tagName);
                        return {doc: document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth, dlg: d.scrollWidth - d.clientWidth, right: r.right - innerWidth, tabsRight: tabs.right - innerWidth, out}; }, G);
                    assert.ok(o.doc <= 1 && o.dlg <= 1 && o.right <= 1 && o.tabsRight <= 1 && !o.out.length, `${label} : déborde ${JSON.stringify(o)}`);
                    for (const r of ['.dgs', '.dgs-body']) { const bad = await p.evaluate(detect, {root: `${G} ${r}`, min: 4});
                        assert.deepStrictEqual(bad.map(b => `${b.item} dans ${b.box} : ${b.bad.map(x => x.kind + x.side).join(',')}`), [], `${label} ${r}`); }
                }
                assert.ok(await p.$eval(`${G} .dgs-tabs`, e => e.scrollWidth > e.clientWidth && /auto|scroll/.test(getComputedStyle(e).overflowX)), 'les onglets défilent');
                const bg = await p.$eval(`${G} .dgs-tab:not(.is-active)`, e => getComputedStyle(e).backgroundColor);
                assert.ok(!/rgb\(255, 255, 255\)/.test(bg), 'les onglets suivent le mode sombre : ' + bg);
            } finally { await p.setViewportSize({width: 1440, height: 900}); await E(() => { delete document.documentElement.dataset.theme; }); await closeAll(); }
        });

        await t('12. aucune erreur JavaScript', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await E(k => localStorage.removeItem(k), KEY).catch(() => {}); await B.stop(); }
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})();
