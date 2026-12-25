#!/usr/bin/env node
/* 📊 Graphiques et 📈 Diagrammes réunis (assets/js/app-graphiques-onglets.js ; maquette VALIDÉE docs/design/graphiques-diagrammes-fusion.html).
 *  1. la colonne de Graphiques : trois onglets « Graphiques | Diagrammes | Enregistrées » (role="tablist") ; « Graphiques » = l'ancien
 *     onglet « Diagrammes » (19 graphiques, 39 statistiques, Mes graphiques, Mes diagrammes, le pied de colonne) ;
 *  2. l'entrée « 📈 Diagrammes » du menu du haut : visible au départ, à côté de Graphiques (même numéro 03) ;
 *  3. l'onglet « Diagrammes » : tout l'écran Diagrammes (sa colonne garde les trois onglets) ; « Enregistrées » : la liste commune (#diagrammes/enregistrees) ;
 *  4. au clavier : ← → Début Fin passent d'un onglet à l'autre, le focus suit ;
 *  5. « ＋ Créer un diagramme » ouvre l'onglet Diagrammes, sur « Nouveau diagramme » ;
 *  6. les anciennes adresses et les liens (#diagrammes, #diagrammes/corbeille, setModule('diagrammes'), ext.openDiagram, Je veux…) arrivent au bon endroit ;
 *  7. « 📊 Aussi en diagramme » (éventail, statistiques) → un nouveau diagramme de la même sorte ; « 🌳 Aussi en graphique » en face ;
 *     pas de lien quand il n'y a pas d'équivalent ;
 *  8. l'entrée du haut cachée dans Réglages → Menus : « Graphiques » s'allume quand on est dans les diagrammes ; remise de la même façon ;
 *  9. 390 px en sombre : les trois onglets sur une ligne, rien ne déborde ; aucune erreur.
 * Base : tests/prendre-depuis-seed.js (familles MAZAUD, LACOMBE, DURAND ; un diagramme « Métiers des VALOMBRE »).
 *   node tests/test-graphiques-diagrammes-fusion.js */
'use strict';
const assert = require('assert');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    const B = await start();
    const p = B.page;
    try {
        const DO = (fn, arg) => p.evaluate(fn, arg);
        const idle = async (ms = 500) => { await sleep(ms); await p.waitForFunction(() => !document.querySelector('#workspace .loading-screen'), null, {timeout: 30000}).catch(() => {}); await sleep(250); };
        const st = () => DO(() => ({module: window.LCNDA_APP.state.module, hash: location.hash, graphTab: window.LCNDA_APP.state.graphTab, graphMode: window.LCNDA_APP.state.graphMode,
            nav: document.querySelector('.main-nav .nav-item.is-active')?.dataset.module || '', title: document.getElementById('sidebar-title')?.textContent.trim() || '',
            page: document.querySelector('#workspace [data-dgo-page]')?.dataset.dgoPage || '',
            tabs: [...document.querySelectorAll('#sidebar-content .gd-tabs [role="tab"]')].map(b => [b.dataset.graphTab, b.textContent.trim(), b.getAttribute('aria-selected')])}));
        const selected = s => s.tabs.find(x => x[2] === 'true')?.[0] || '';
        const closeAll = () => DO(() => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); });
        await p.waitForFunction(() => window.LCNDA_EXT?.graphTabs && window.LCNDA_EXT?.diagrammesOnglet && window.LCNDA_EXT?.diagramsInternals?.presetSpec, null, {timeout: 30000});
        const D1 = await DO(async () => { const r = await window.LCNDA_APP.api('save_diagram', {}, {method: 'POST', body: {name: 'Métiers des VALOMBRE', kind: 'columns', spec: {kind: 'columns', rows: [{label: 'laboureur', v: 3}, {label: 'tisserand', v: 2}]}}}); const l = await window.LCNDA_EXT.diagramList?.(true) || []; return Number(r?.id || l.find(d => d.name === 'Métiers des VALOMBRE')?.id || 0); });
        assert.ok(D1 > 0, 'le diagramme d’essai');
        const goGraph = async (extra = {}) => { await DO(e => { const A = window.LCNDA_APP; Object.assign(A.state, {graphTab: 'types', graphMode: 'ancestors', currentPersonId: 1}, e); A.setModule('graphiques'); }, extra); await idle(); };

        await t('Graphiques : trois onglets « Graphiques | Diagrammes | Enregistrées », « Graphiques » = l’ancien onglet (19 graphiques, 40 statistiques, Mes graphiques, Mes diagrammes, le pied)', async () => {
            await goGraph();
            const s = await st();
            assert.deepStrictEqual(s.tabs.map(x => x.slice(0, 2)), [['types', 'Graphiques'], ['diagrams', 'Diagrammes'], ['saved', 'Enregistrées']]);
            assert.strictEqual(selected(s), 'types');
            assert.strictEqual(await DO(() => document.querySelector('#sidebar-content .gd-tabs').getAttribute('role')), 'tablist');
            const side = await DO(() => [...document.querySelectorAll('#sidebar-content .side-menu-item')].map(b => b.textContent.replace(/\s+/g, ' ').trim()));
            assert.strictEqual(side.filter(x => /^\d\d/.test(x)).length, 19, '19 graphiques');
            assert.strictEqual(side.filter(x => /^S\d+/.test(x)).length, 40, '40 statistiques');
            assert.ok(side.some(x => /Créer un graphique/.test(x)) && side.some(x => /Créer un diagramme/.test(x)), side.slice(-6).join(' | '));
            assert.ok(side.some(x => /Métiers des VALOMBRE/.test(x)), 'Mes diagrammes');
            const foot = await DO(() => [...document.querySelectorAll('#sidebar-footer button')].map(b => b.textContent.trim()));
            for (const w of ['Arbre décoratif à imprimer', 'Couleurs des statistiques', 'Réordonner les graphiques']) assert.ok(foot.some(x => x.includes(w)), w);
        });

        await t('l’entrée « 📈 Diagrammes » du menu du haut : visible au départ, juste après Graphiques, même numéro 03', async () => {
            const s = await DO(() => ({hidden: window.LCNDA_APP.menuHiddenKeys?.() || [], btn: document.querySelector('.main-nav .nav-item[data-module="diagrammes"]')?.textContent.trim(),
                vis: !!document.querySelector('.main-nav .nav-item[data-module="diagrammes"]')?.getClientRects().length, g: document.querySelector('.main-nav .nav-item[data-module="graphiques"]')?.textContent.trim(),
                on: window.LCNDA_EXT.diagrammesOnglet.on(), shown: window.LCNDA_EXT.diagrammesOnglet.shown()}));
            assert.ok(!s.hidden.includes('diagrammes'), 'pas caché au départ'); assert.ok(s.vis, 'visible'); assert.strictEqual(s.shown, true);
            assert.match(s.btn, /^03\s*📈?\s*Diagrammes$/); assert.match(s.g, /^03\s*Graphiques$/);
            assert.strictEqual(s.on, false, 'hors de l’écran Diagrammes et sans l’avoir allumé soi-même : les diagrammes posés s’ouvrent comme avant');
        });

        await t('onglet « Diagrammes » : tout l’écran Diagrammes (colonne + page), sa colonne garde les trois onglets ; « Enregistrées » ouvre la liste commune', async () => {
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="diagrams"]'); await idle();
            let s = await st();
            assert.deepStrictEqual([s.module, s.hash, s.page, selected(s)], ['diagrammes', '#diagrammes', 'home', 'diagrams']);
            assert.strictEqual(s.nav, 'diagrammes', 'l’entrée du haut (visible) s’allume');
            assert.ok(await p.$('#sidebar-content [data-side-value="new"]'), '＋ Nouveau diagramme');
            assert.ok(await p.$('#sidebar-content [data-side-value="nav:all"]'), '🗂 Tous mes diagrammes');
            assert.ok(await p.$('#sidebar-content [data-dgo-q]'), 'chercher');
            for (const g of ['fav', 'rec', 'fold', 'st', 'mod', 'tr']) assert.ok(await p.$(`#sidebar-content details[data-dgo-grp="${g}"]`), 'le groupe ' + g);
            assert.ok(await p.$('#sidebar-content [data-dgo-newfolder]'), '＋ Nouveau dossier');
            assert.ok(await p.$('#sidebar-footer [data-dgo-reorder]'), 'Réordonner');
            for (const sel of ['[data-dgo-new]', '[data-dgo-settings]', '[data-dgo-view="grid"]', '[data-dgo-view="list"]', '[data-dgo-sort]', '[data-dgo-fpanel]', '[data-dgo-multi]', `[data-dgo-star="${D1}"]`, `[data-dgo-more="${D1}"]`])
                assert.ok(await p.$('#workspace ' + sel), 'la page : ' + sel);
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="saved"]'); await idle();
            s = await st(); assert.deepStrictEqual([s.module, s.hash, selected(s)], ['diagrammes', '#diagrammes/enregistrees', 'saved']);
            assert.ok(await p.$('#workspace [data-dgo-kind="graph"]'), 'la liste commune, avec « Tout · Graphiques · Diagrammes »');
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="types"]'); await idle(300);
            s = await st(); assert.deepStrictEqual([s.module, s.graphTab, selected(s)], ['graphiques', 'types', 'types']);
        });

        await t('on quitte Graphiques, on y revient par le menu du haut : le dernier des trois onglets choisi (Diagrammes, Enregistrées, Graphiques)', async () => {
            const back = async () => { await DO(() => window.LCNDA_APP.setModule('personnes')); await idle(); await p.click('.main-nav [data-module="graphiques"]'); await idle(600); return st(); };
            await goGraph(); await p.click('#sidebar-content .gd-tabs [data-graph-tab="diagrams"]'); await idle();
            let s = await back(); assert.deepStrictEqual([s.module, selected(s)], ['diagrammes', 'diagrams'], 'Diagrammes retenu');
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="saved"]'); await idle();
            s = await back(); assert.deepStrictEqual([s.module, s.hash, selected(s)], ['diagrammes', '#diagrammes/enregistrees', 'saved'], 'Enregistrées retenu');
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="types"]'); await idle();
            s = await back(); assert.deepStrictEqual([s.module, s.graphTab, selected(s)], ['graphiques', 'types', 'types'], 'Graphiques retenu');
            // un lien vers un graphique précis (Je veux…, statistique…) : l'onglet « Graphiques », même si « Diagrammes » était retenu
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="diagrams"]'); await idle();
            await DO(() => { const A = window.LCNDA_APP; A.state.graphMode = 'ancestors'; A.setModule('graphiques'); }); await idle();
            s = await st(); assert.deepStrictEqual([s.module, s.graphTab, selected(s)], ['graphiques', 'types', 'types']);
        });

        await t('au clavier : → ← Début Fin passent d’un onglet à l’autre, le focus suit (y compris dans la colonne des diagrammes)', async () => {
            await p.focus('#sidebar-content .gd-tabs [data-graph-tab="types"]');
            await p.keyboard.press('ArrowRight'); await idle();
            let s = await st(); assert.deepStrictEqual([s.module, selected(s)], ['diagrammes', 'diagrams']);
            await p.waitForFunction(() => document.activeElement?.dataset?.graphTab === 'diagrams', null, {timeout: 5000});
            await p.keyboard.press('ArrowRight'); await idle();
            s = await st(); assert.deepStrictEqual([s.module, selected(s)], ['diagrammes', 'saved']);
            await p.waitForFunction(() => document.activeElement?.dataset?.graphTab === 'saved', null, {timeout: 5000});
            await p.keyboard.press('ArrowRight'); await idle(300); // le dernier → le premier
            s = await st(); assert.strictEqual(selected(s), 'types');
            await p.keyboard.press('ArrowLeft'); await idle(300);
            s = await st(); assert.strictEqual(selected(s), 'saved');
            await p.keyboard.press('Home'); await idle(300);
            s = await st(); assert.strictEqual(selected(s), 'types');
            await p.waitForFunction(() => document.activeElement?.dataset?.graphTab === 'types', null, {timeout: 5000});
            assert.strictEqual(await DO(() => [...document.querySelectorAll('#sidebar-content .gd-tabs [role="tab"]')].map(b => b.tabIndex).join(',')), '0,-1,-1', 'un seul onglet dans l’ordre de tabulation');
        });

        await t('« ＋ Créer un diagramme » (Graphiques) ouvre l’onglet Diagrammes, sur « Nouveau diagramme »', async () => {
            await goGraph();
            await p.click('#sidebar-content [data-open-diagram-new]'); await idle();
            const s = await st(); assert.strictEqual(s.module, 'diagrammes'); assert.strictEqual(s.page, 'new'); assert.match(s.hash, /^#diagrammes\/nouveau/);
            assert.strictEqual(selected(s), 'diagrams'); assert.strictEqual(await DO(() => document.querySelectorAll('dialog[open]').length), 0, 'pas de fenêtre');
            assert.strictEqual(await p.$$eval('#workspace [data-dgo-door]', a => a.length), 3, 'les trois façons de commencer');
        });

        await t('les liens d’avant : #diagrammes, #diagrammes/corbeille, setModule, ext.openDiagram, Je veux… arrivent au bon endroit', async () => {
            await DO(() => { location.hash = '#diagrammes/corbeille'; }); await idle(800);
            let s = await st(); assert.deepStrictEqual([s.module, s.page, selected(s)], ['diagrammes', 'trash', 'diagrams']);
            await DO(() => { location.hash = '#diagrammes'; }); await idle(800);
            s = await st(); assert.deepStrictEqual([s.module, s.page], ['diagrammes', 'home']);
            await goGraph(); await DO(() => window.LCNDA_APP.setModule('diagrammes')); await idle();
            s = await st(); assert.deepStrictEqual([s.module, selected(s)], ['diagrammes', 'diagrams']);
            await goGraph(); await DO(id => window.LCNDA_EXT.openDiagram(id), D1); await idle(1000);
            s = await st(); assert.deepStrictEqual([s.module, s.graphMode], ['graphiques', 'diagram'], 'un diagramme posé, hors de l’écran Diagrammes : comme avant');
            await DO(() => window.LCNDA_APP.setModule('diagrammes')); await idle();
            await DO(id => window.LCNDA_EXT.openDiagram(id), D1); await idle(1000);
            s = await st(); assert.deepStrictEqual([s.module, s.hash, s.page], ['diagrammes', `#diagrammes/${D1}`, 'edit'], 'dans l’écran Diagrammes : il s’ouvre dedans');
            await DO(() => window.LCNDA_EXT.diagrammesOnglet.go({view: 'home', nav: 'all'})); await idle();
            // 🧭 Je veux… « faire un diagramme » : l'onglet Diagrammes, « Je veux représenter… »
            await goGraph();
            const ok = await DO(async () => { const J = window.LCNDA_EXT; await J.jeVeux.load(); const it = J.jeVeuxEngine.hand().find(x => x.id === 'diagram'); if (!it?.go) return 'absent'; await it.go({q: ''}); return 'ok'; });
            assert.strictEqual(ok, 'ok', 'l’intention « Faire un diagramme »');
            if (ok === 'ok') { await idle(800); s = await st(); assert.strictEqual(s.module, 'diagrammes', 'Je veux… → onglet Diagrammes'); assert.strictEqual(s.page, 'new'); }
        });

        await t('« 📊 Aussi en diagramme » : éventail → un nouveau diagramme « éventail » dans l’onglet Diagrammes ; en face « 🌳 Aussi en graphique » ramène à l’éventail', async () => {
            await goGraph({graphMode: 'ancestors'});
            assert.ok(!(await p.$('#workspace [data-gd-asdiagram]')), 'l’arbre des ascendants : pas d’équivalent, pas de lien');
            await goGraph({graphMode: 'fan'});
            await p.waitForSelector('#workspace [data-gd-asdiagram]', {timeout: 15000});
            assert.match(await p.textContent('#workspace [data-gd-asdiagram]'), /📊 Aussi en diagramme/);
            await p.click('#workspace [data-gd-asdiagram]'); await idle(1200);
            let s = await st(); assert.deepStrictEqual([s.module, s.page, selected(s)], ['diagrammes', 'edit', 'diagrams']);
            await p.waitForSelector('#workspace .h-dg-inline, #workspace .dgo-edhost', {timeout: 15000});
            const kind = await DO(() => window.LCNDA_EXT.diagrammesOnglet.current?.());
            assert.strictEqual(kind.view, 'edit');
            await p.waitForSelector('#workspace [data-dgo-page="edit"] [data-gd-asgraph="g:fan"]', {timeout: 10000});
            await p.click('#workspace [data-gd-asgraph="g:fan"]'); await idle();
            s = await st(); assert.deepStrictEqual([s.module, s.graphMode, selected(s)], ['graphiques', 'fan', 'types']);
        });

        await t('statistiques : « Causes de décès » → le diagramme en anneaux ; « Noms » → la statistique tenue à jour ; « Taille des ancêtres » : pas de lien', async () => {
            await goGraph({graphMode: 'stats', graphStatsType: 'death_causes'});
            await p.waitForSelector('#workspace [data-gd-asdiagram]', {timeout: 15000});
            const map = await DO(() => window.LCNDA_EXT.graphTabs.diagramFor({graphMode: 'stats', graphStatsType: 'death_causes'}));
            assert.deepStrictEqual(map, {tpl: 'causesun'});
            await goGraph({graphMode: 'stats', graphStatsType: 'heights'});
            assert.ok(!(await p.$('#workspace [data-gd-asdiagram]')), 'Taille des ancêtres : pas d’équivalent');
            await goGraph({graphMode: 'stats', graphStatsType: 'surnames'});
            await p.waitForSelector('#workspace [data-gd-asdiagram]', {timeout: 15000});
            await p.click('#workspace [data-gd-asdiagram]'); await idle(1500);
            const s = await st(); assert.deepStrictEqual([s.module, s.page], ['diagrammes', 'edit']);
            await p.waitForSelector('#workspace [data-dgo-page="edit"] [data-gd-asgraph="s:surnames"]', {timeout: 10000});
            // les correspondances vont dans les deux sens et chaque sorte existe vraiment
            const bad = await DO(() => { const G = window.LCNDA_EXT.graphTabs, M = G.MAP, ids = new Set(window.LCNDA_EXT.diagramsInternals.TEMPLATES().map(t => t.kind + (t.o?.layout ? ':' + t.o.layout : t.preset ? ':' + t.preset : ''))), out = [];
                Object.entries(M.GRAPH_TO_TPL).forEach(([g, k]) => { if (!ids.has(k)) out.push(k); if (G.graphFor({kind: k})?.mode !== g) out.push('←' + g); });
                Object.entries(M.STAT_TO_TPL).forEach(([s, k]) => { if (!ids.has(k)) out.push(k); if (G.graphFor({kind: k})?.stat !== s) out.push('←' + s); });
                return out; });
            assert.deepStrictEqual(bad, []);
        });

        await t('l’entrée du haut cachée dans Réglages → Menus : « Graphiques » s’allume dans les diagrammes ; recochée, elle revient', async () => {
            const reglages = async () => { await closeAll(); await DO(() => { window.LCNDA_APP.state.maintenanceTab = 'nav_menus'; window.LCNDA_APP.setModule('maintenance'); }); await p.waitForSelector('#menu-order .order-row[data-order-key="diagrammes"]', {state: 'attached', timeout: 20000}); };
            await reglages();
            assert.strictEqual(await p.$eval('#menu-order .order-row[data-order-key="diagrammes"] .order-visible input', i => i.checked), true, 'coché au départ');
            await p.$eval('#menu-order .order-row[data-order-key="diagrammes"] .order-visible input', i => { i.checked = false; i.dispatchEvent(new Event('change', {bubbles: true})); });
            await p.$eval('[data-order-save="menu-order"]', b => b.click()); await sleep(600);
            assert.strictEqual(await DO(() => !!document.querySelector('.main-nav .nav-item[data-module="diagrammes"]')?.getClientRects().length), false, 'caché');
            await goGraph(); await p.click('#sidebar-content .gd-tabs [data-graph-tab="diagrams"]'); await idle();
            let s = await st(); assert.deepStrictEqual([s.module, s.nav, selected(s)], ['diagrammes', 'graphiques', 'diagrams']);
            assert.strictEqual(s.title, 'Graphiques');
            assert.match(await p.textContent('#sidebar-index'), /^03/);
            await reglages();
            assert.strictEqual(await p.$eval('#menu-order .order-row[data-order-key="diagrammes"] .order-visible input', i => i.checked), false, 'toujours dans la liste, décoché');
            await p.$eval('#menu-order .order-row[data-order-key="diagrammes"] .order-visible input', i => { i.checked = true; i.dispatchEvent(new Event('change', {bubbles: true})); });
            await p.$eval('[data-order-save="menu-order"]', b => b.click()); await sleep(600);
            assert.strictEqual(await DO(() => !!document.querySelector('.main-nav .nav-item[data-module="diagrammes"]')?.getClientRects().length), true, 'revenu');
            await DO(() => window.LCNDA_APP.setModule('diagrammes')); await idle();
            s = await st(); assert.strictEqual(s.nav, 'diagrammes');
        });

        await t('390 px en sombre : les trois onglets sur une ligne, dans la colonne ; rien ne déborde (Graphiques et Diagrammes)', async () => {
            await p.setViewportSize({width: 390, height: 844}); await DO(() => document.documentElement.setAttribute('data-theme', 'dark'));
            for (const go of [() => goGraph({graphMode: 'fan'}), async () => { await DO(() => window.LCNDA_APP.setModule('diagrammes')); await idle(); }]) {
                await go();
                const r = await DO(() => { const bar = document.querySelector('#sidebar-content .gd-tabs'), bs = [...bar.querySelectorAll('[role="tab"]')].map(b => b.getBoundingClientRect()), side = document.getElementById('sidebar-content').getBoundingClientRect();
                    return {tops: bs.map(b => Math.round(b.top)), right: Math.max(...bs.map(b => b.right)), left: Math.min(...bs.map(b => b.left)), sideR: side.right, sideL: side.left, over: document.documentElement.scrollWidth - innerWidth, bg: getComputedStyle(bar.querySelector('[aria-selected="true"]')).backgroundColor, h: bs[0].height}; });
                assert.strictEqual(new Set(r.tops).size, 1, 'une seule ligne : ' + r.tops.join(','));
                if (r.h > 0) { assert.ok(r.right <= r.sideR + 1 && r.left >= r.sideL - 1, JSON.stringify(r)); }
                assert.ok(r.over <= 0, 'la page déborde de ' + r.over + ' px');
                assert.notStrictEqual(r.bg, 'rgba(0, 0, 0, 0)', 'l’onglet choisi se voit');
            }
            await p.setViewportSize({width: 1440, height: 900});
        });

        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
