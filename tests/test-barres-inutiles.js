#!/usr/bin/env node
/* ↔ Barres inutiles : avec de vraies barres de défilement (Windows, Linux, Mac à souris ; les navigateurs d'essai les cachent),
 * aucun écran ne doit montrer une barre en travers pour quelques points de trop (1 à 19) : le contenu tient, passe à la ligne,
 * ou défile pour de bon. Trouvé par un tour des 680 écrans : un bandeau de liens gardé sur une seule ligne, une grille à deux
 * colonnes plus large que la page, un tableau trop large de 3 points.
 *   node tests/test-barres-inutiles.js      les écrans principaux et ceux qui en avaient une, à 1440, 1180 et 1000 px (≈ 1 min)
 *   ECRANS=motif : seulement ces écrans · TOUT=1 : tous les écrans de l'app (≈ 12 min) */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const R = require('./robot-maladroit.js');

const TAILLES = [[1440, 900], [1180, 780], [1000, 700]], TROP = 19;
const COURT = [['module', 'dashboard'], ['module', 'personnes'], ['module', 'listes'], ['module', 'graphiques'], ['module', 'carte'], ['module', 'recherche'], ['module', 'enquetes'], ['module', 'maintenance'],
    ['réglage', 'calendar_measures'], ['réglage', 'arbres_en_ligne'], ['liste', 'houses'], ['liste', 'placements_list'], ['liste', 'data_tk_cerisiers'], ['liste', 'data_tq_glaciers'], ['liste', 'data_tm_legendes']];
const motif = process.env.ECRANS ? new RegExp(process.env.ECRANS) : null;

(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 900, barres: true, workers: 6}), pages = [B.page], mal = new Map();
    let vus = 0;
    try {
        while (pages.length < 3) {
            const p = await B.page.context().newPage(); pages.push(p);
            await p.goto(B.url + '#listes'); await p.waitForFunction(() => window.LCNDA_EXT && window.LCNDA_APP?.state?.csrf, null, {timeout: 60000});
        }
        assert.ok(await B.page.evaluate(() => { const d = document.createElement('div'); d.style.cssText = 'width:80px;height:80px;overflow:scroll;position:fixed'; document.body.append(d); const l = d.offsetWidth - d.clientWidth; d.remove(); return l; }) > 8, 'le navigateur montre de vraies barres');
        let L = COURT;
        if (process.env.TOUT) {
            const src = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'app.js'), 'utf8'), d = src.search(/defaultGraphDiagramItems *=/);
            const n = await B.page.evaluate(() => ({mods: [...new Set([...document.querySelectorAll('[data-module]')].map(b => b.dataset.module))], tabs: window.LCNDA_APP.defaultMaintenanceTabs.map(t => t[0]), lists: window.LCNDA_APP.defaultListTypes.map(t => t[0])}));
            L = [...n.mods.map(m => ['module', m]), ...new Set([...src.slice(d, src.indexOf('];', d)).matchAll(/\[\s*'([a-z_0-9]+)'/g)].map(x => x[1]))].map(x => Array.isArray(x) ? x : ['graphique', x]).concat(n.lists.map(m => ['liste', m]), n.tabs.map(m => ['réglage', m]));
        }
        L = L.filter(x => !motif || motif.test(x.join(' ')));
        let k = 0;
        await Promise.all(pages.map(async p => {
            while (k < L.length) {
                const [sorte, nom] = L[k++];
                await p.setViewportSize({width: 1440, height: 900});
                await p.evaluate(([s, m]) => {
                    document.querySelectorAll('dialog[open]').forEach(d => d.close()); const A = window.LCNDA_APP;
                    if (s === 'module') return void A.setModule(m);
                    if (s === 'graphique') { A.state.graphTab = 'types'; A.state.graphMode = m; return void A.setModule('graphiques'); }
                    if (s === 'liste') { A.state.listType = m; return void A.setModule('listes'); }
                    A.state.maintenanceTab = m; A.setModule('maintenance');
                }, [sorte, nom]);
                await p.waitForTimeout(1500);
                for (const [w, h] of TAILLES) {
                    await p.setViewportSize({width: w, height: h}); await p.waitForTimeout(420);
                    const l = await p.evaluate(max => [...document.querySelectorAll('body *')].filter(e => {
                        const trop = e.scrollWidth - e.clientWidth; if (trop < 1 || trop > max || e.clientWidth < 90 || !/auto|scroll/.test(getComputedStyle(e).overflowX)) return false;
                        const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && e.checkVisibility?.() !== false;
                    }).map(e => `${e.tagName.toLowerCase()}.${String(e.className?.baseVal ?? e.className).trim().split(/\s+/).slice(0, 2).join('.')} +${e.scrollWidth - e.clientWidth}`), TROP);
                    for (const x of l) { const c = `${w} px : ${x}`; mal.set(c, [...(mal.get(c) || []), `${sorte} ${nom}`]); }
                }
                vus++;
            }
        }));
        for (const [c, v] of mal) console.log(`✗ ${c} ← ${v.slice(0, 4).join(', ')}${v.length > 4 ? ` et ${v.length - 4} autres` : ''}`);
        assert.strictEqual(vus, L.length); assert.strictEqual(mal.size, 0, `${mal.size} barre(s) pour quelques points de trop`);
        console.log(`✓ barres inutiles : ${vus} écrans à ${TAILLES.length} largeurs, aucune barre en travers pour quelques points de trop`);
    } catch (e) { console.log('✗ ' + String(e.stack || e).slice(0, 700)); process.exitCode = 1; } finally { await B.stop(); }
})();
