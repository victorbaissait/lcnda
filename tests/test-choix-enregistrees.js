#!/usr/bin/env node
/* 💾 Une seule liste « Enregistrées » pour les graphiques et les diagrammes (#diagrammes/enregistrees).
 *  1. l'onglet « Enregistrées » de la colonne ouvre la liste commune : les vues des Graphiques et les diagrammes ;
 *  2. « Tout · Graphiques · Diagrammes » ; l'écran Diagrammes seul (#diagrammes) : la même liste, filtrée sur les diagrammes ;
 *  3. chercher ; le ⋯ d'une vue (Ouvrir · Modifier · Monter · Descendre · Supprimer + ↶) ; celui d'un diagramme comme avant ;
 *  4. ouvrir une vue revient dans Graphiques avec ses réglages ; l'entrée « Graphiques » du haut rouvre la liste ;
 *  5. 390 px en sombre : rien ne déborde ; aucune erreur.
 * Base : tests/prendre-depuis-seed.js.   node tests/test-choix-enregistrees.js */
'use strict';
const assert = require('assert');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 6).join('\n  ')); } };

(async () => {
    const B = await start();
    const p = B.page;
    p.setDefaultTimeout(30000);
    try {
        const DO = (fn, arg) => p.evaluate(fn, arg);
        const idle = async (ms = 500) => { await sleep(ms); await p.waitForFunction(() => !document.querySelector('#workspace .loading-screen'), null, {timeout: 30000}).catch(() => {}); await sleep(250); };
        await p.waitForFunction(() => window.LCNDA_EXT?.graphTabs && window.LCNDA_EXT?.diagrammesOnglet && window.LCNDA_EXT?.openGraphView && window.LCNDA_EXT?.diagramsInternals?.presetSpec, null, {timeout: 30000});
        const ids = await DO(async () => {
            const A = window.LCNDA_APP, post = (a, body) => A.api(a, {}, {method: 'POST', body});
            const id = r => Number(r.result?.id || r.id);
            const d = id(await post('save_diagram', {name: 'Métiers des VALOMBRE', kind: 'columns', spec: {kind: 'columns', rows: [{label: 'laboureur', v: 3}]}}));
            const v1 = id(await post('save_view', {module: 'graph', name: 'Arbre MAZAUD', config: {mode: 'ancestors', depth: 3, personId: 1}}));
            const v2 = id(await post('save_view', {module: 'graph', name: 'Prénoms de Montval', config: {mode: 'stats', statsType: 'firstnames'}}));
            await A.reloadBootstrap(); await window.LCNDA_EXT.diagramList(true); // saisis par l’API : la liste gardée en mémoire est relue
            return {d, v1, v2};
        });
        const st = () => DO(() => ({module: window.LCNDA_APP.state.module, hash: location.hash,
            tab: document.querySelector('#sidebar-content .gd-tabs [aria-selected="true"]')?.dataset.graphTab || '',
            title: document.querySelector('#workspace [data-dgo-page] h2')?.textContent.replace(/\s+/g, ' ').trim() || '',
            kind: document.querySelector('#workspace [data-dgo-kind].is-active, #workspace [data-dgo-kind][aria-pressed="true"]')?.dataset.dgoKind || '',
            cards: [...document.querySelectorAll('#workspace [data-dgo-card] .dgo-name, #workspace [data-dgo-card] .dgo-nm:not(.dgo-fin)')].map(x => x.textContent.trim())}));
        const has = (s, ...names) => names.every(n => s.cards.some(c => c.includes(n)));
        const none = (s, ...names) => !names.some(n => s.cards.some(c => c.includes(n)));
        const kind = async k => { await p.click(`#workspace [data-dgo-kind="${k}"]`); await idle(300); return st(); };
        const goSaved = async () => { await DO(() => window.LCNDA_EXT.graphTabs.select('saved')); await idle(); };
        const menu = () => p.$$eval('.ui-actmenu .ui-actmenu-i', x => x.map(b => b.textContent.trim()));
        const closeMenus = async () => { await p.keyboard.press('Escape'); await DO(() => document.querySelectorAll('.ui-actmenu').forEach(x => x.remove())); };
        const pick = async label => { await p.click(`.ui-actmenu .ui-actmenu-i:has-text("${label}")`); await idle(300); };

        await t('colonne de Graphiques : « Enregistrées » ouvre une seule liste, graphiques et diagrammes ensemble', async () => {
            await DO(() => window.LCNDA_APP.setModule('graphiques')); await idle();
            assert.strictEqual(await p.$('#sidebar-content .saved-list'), null);
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="saved"]'); await idle(800);
            const s = await st();
            assert.deepStrictEqual([s.module, s.hash, s.tab, s.kind], ['diagrammes', '#diagrammes/enregistrees', 'saved', 'all']);
            assert.ok(/Enregistrées/.test(s.title), s.title);
            assert.ok(has(s, 'Arbre MAZAUD', 'Prénoms de Montval', 'Métiers des VALOMBRE'), s.cards.join('|'));
        });

        await t('« Tout · Graphiques · Diagrammes » filtre la même liste', async () => {
            let s = await kind('graph');
            assert.ok(has(s, 'Arbre MAZAUD', 'Prénoms de Montval') && none(s, 'VALOMBRE'), s.cards.join('|'));
            s = await kind('diagram');
            assert.ok(has(s, 'VALOMBRE') && none(s, 'MAZAUD', 'Montval'), s.cards.join('|'));
            s = await kind('all');
            assert.ok(has(s, 'MAZAUD', 'Montval', 'VALOMBRE'), s.cards.join('|'));
        });

        await t('l’écran Diagrammes seul (#diagrammes) : la même liste, filtrée sur les diagrammes ; « Graphiques » y montre les vues', async () => {
            await DO(() => window.LCNDA_APP.setModule('personnes')); await idle();
            await DO(() => { location.hash = '#diagrammes'; }); await idle(800);
            let s = await st();
            assert.deepStrictEqual([s.module, s.hash, s.tab, s.kind], ['diagrammes', '#diagrammes', 'diagrams', 'diagram']);
            assert.ok(has(s, 'VALOMBRE') && none(s, 'MAZAUD', 'Montval'), s.cards.join('|'));
            s = await kind('graph');
            assert.strictEqual(s.hash, '#diagrammes/enregistrees');
            assert.ok(has(s, 'MAZAUD', 'Montval') && none(s, 'VALOMBRE'), s.cards.join('|'));
            await p.click('#sidebar-content .gd-tabs [data-graph-tab="diagrams"]'); await idle(600);
            s = await st(); assert.deepStrictEqual([s.hash, s.kind], ['#diagrammes', 'diagram']);
        });

        await t('chercher trouve un graphique ou un diagramme ; la vue Liste montre les mêmes', async () => {
            await goSaved(); await kind('all');
            await p.fill('#sidebar-content [data-dgo-q]', 'mazaud'); await idle(300);
            let s = await st(); assert.ok(has(s, 'MAZAUD') && none(s, 'Montval', 'VALOMBRE'), s.cards.join('|'));
            await p.fill('#sidebar-content [data-dgo-q]', ''); await idle(300);
            await p.click('#workspace [data-dgo-view="list"]'); await idle(300);
            s = await st(); assert.ok(has(s, 'MAZAUD', 'Montval', 'VALOMBRE'), s.cards.join('|'));
            await p.click('#workspace [data-dgo-view="grid"]'); await idle(300);
        });

        await t('⋯ d’une vue : mon ordre gardé (Monter, Descendre), Modifier renomme, Supprimer + ↶ Annuler', async () => {
            let s = await kind('graph');
            assert.ok(s.cards[0].includes('MAZAUD'), 'mon ordre au départ : ' + s.cards.join('|'));
            await p.click(`#workspace [data-dgo-vmore="${ids.v1}"]`); await p.waitForSelector('.ui-actmenu');
            const m = await menu();
            for (const w of ['Ouvrir', 'Modifier', 'Descendre', 'Supprimer']) assert.ok(m.some(x => x.includes(w)), w + ' dans ' + m.join('|'));
            await pick('Descendre'); await idle(600);
            s = await st(); assert.ok(s.cards[0].includes('Montval'), s.cards.join('|'));
            await p.click(`#workspace [data-dgo-vmore="${ids.v1}"]`); await p.waitForSelector('.ui-actmenu'); await pick('Modifier');
            await p.waitForSelector('#view-dialog[open]');
            await p.fill('#view-form [name="name"]', 'Arbre LACOMBE'); await p.click('#view-form button[type="submit"]'); await idle(1200);
            s = await st(); assert.ok(has(s, 'LACOMBE') && none(s, 'MAZAUD'), s.cards.join('|'));
            await p.click(`#workspace [data-dgo-vmore="${ids.v1}"]`); await p.waitForSelector('.ui-actmenu'); await pick('Supprimer'); await idle(900);
            s = await st(); assert.ok(none(s, 'LACOMBE'), s.cards.join('|'));
            await p.click('button:has-text("Annuler"):visible'); await idle(1200);
            s = await st(); assert.ok(has(s, 'LACOMBE'), s.cards.join('|'));
        });

        await t('⋯ d’un diagramme : tout ce qu’il y avait (Ouvrir, Dupliquer, Renommer, Déplacer, Exporter, corbeille)', async () => {
            await kind('all');
            await p.click(`#workspace [data-dgo-more="${ids.d}"]`); await p.waitForSelector('.ui-actmenu');
            const m = await menu();
            for (const w of ['Ouvrir', 'Dupliquer', 'Renommer', 'Déplacer', 'Exporter', 'corbeille']) assert.ok(m.some(x => x.includes(w)), w + ' dans ' + m.join('|'));
            await closeMenus();
        });

        await t('l’entrée « Graphiques » du haut rouvre la liste ; ouvrir une vue la remet dans Graphiques avec ses réglages', async () => {
            await goSaved();
            await DO(() => window.LCNDA_APP.setModule('personnes')); await idle();
            await p.click('.main-nav [data-module="graphiques"]'); await idle(800);
            let s = await st(); assert.deepStrictEqual([s.module, s.hash, s.tab], ['diagrammes', '#diagrammes/enregistrees', 'saved']);
            await p.click(`#workspace .dgo-name[data-dgo-vopen="${ids.v1}"]`); await idle(1200);
            const g = await DO(() => ({module: window.LCNDA_APP.state.module, mode: window.LCNDA_APP.state.graphMode, depth: window.LCNDA_APP.state.graphDepth, tab: document.querySelector('#sidebar-content .gd-tabs [aria-selected="true"]')?.dataset.graphTab}));
            assert.deepStrictEqual(g, {module: 'graphiques', mode: 'ancestors', depth: 3, tab: 'types'});
        });

        await t('390 px en sombre : rien ne déborde, rien de collé au bord', async () => {
            await p.setViewportSize({width: 390, height: 800});
            await DO(() => document.documentElement.setAttribute('data-theme', 'dark'));
            await goSaved(); await kind('all');
            const r = await DO(() => { const w = document.documentElement.clientWidth, b = document.querySelector('#workspace .dgo-kind')?.getBoundingClientRect();
                return {over: document.documentElement.scrollWidth - w, left: b ? Math.round(b.left) : -1, right: b ? Math.round(w - b.right) : -1}; });
            assert.ok(r.over <= 1, 'déborde de ' + r.over);
            assert.ok(r.left >= 8 && r.right >= 8, JSON.stringify(r));
            if (process.env.CAPTURE) await p.screenshot({path: process.env.CAPTURE});
        });

        await t('aucune erreur dans la page', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally {
        await B.stop();
    }
    console.log(fails ? fails + ' essai(s) en échec' : 'tout passe');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
