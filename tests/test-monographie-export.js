'use strict';
/**
 * ⤓ Exporter la monographie d'une commune (Graphiques) : la vignette et le PDF portent ce qu'on lit (titre, chiffres, actes…), pas les commandes de
 * l'écran (filtres, champs, boutons) ; l'écran, lui, garde les siennes.
 *   node tests/test-monographie-export.js
 */
const assert = require('assert'), attendre = require('./lib/attendre.js'), R = require('./robot-maladroit.js');
const COMMANDES = '.place-monograph-filter, .button, .icon-button, input, select, textarea';

(async () => {
    const B = await R.start({ base: 'famille', w: 1280, h: 900 }), p = B.page;
    try {
        const lieu = (await B.sql('SELECT place_id FROM events WHERE place_id IS NOT NULL GROUP BY place_id ORDER BY COUNT(*) DESC LIMIT 1'))[0][0];
        const nom = (await B.sql(`SELECT name FROM places WHERE id = ${Number(lieu)}`))[0][0];
        await p.evaluate(() => { const A = window.LCNDA_APP; A.state.graphMode = 'place_monograph'; return A.setModule('graphiques'); });
        await attendre(p, () => !!window.LCNDA_APP.state.graphPlaceMonograph || !!document.querySelector('.place-monograph-stage'), null, { timeout: 20000 });
        await p.evaluate(id => { const A = window.LCNDA_APP; A.state.graphPlaceMonograph = { ...(A.state.graphPlaceMonograph || {}), placeId: id, place_id: id, id }; return A.setModule('graphiques'); }, lieu);
        await attendre(p, () => document.querySelectorAll('.place-monograph-stage .place-monograph-section').length > 1, null, { timeout: 20000 });
        // une partie sans donnée est là, mais cachée ; une partie qui se remplit encore porte .no-export (elle n'est pas exportée) : on compte avant et après
        const visibles = () => p.evaluate(() => [...document.querySelectorAll('.place-monograph-layout .place-monograph-section')].filter(e => !e.hidden && !e.closest('.no-export')).length);
        await p.evaluate(() => { window.__pdf = ''; window.LCNDA_UI.printDocument = d => { window.__pdf = String(d); }; });
        await p.click('[data-graph-export="dialog"]');
        await attendre(p, () => !!document.querySelector('dialog[open] .ui-export-prev .place-monograph-title'), null, { timeout: 20000 });
        const v = await p.evaluate(q => { const e = document.querySelector('.place-monograph-layout .place-monograph-stage'), w = document.querySelector('dialog[open] .ui-export-prev'); return { ecran: e.querySelectorAll(q).length, vignette: w.querySelectorAll(q).length, titre: w.querySelector('.place-monograph-title').textContent.trim() }; }, COMMANDES);
        assert.ok(v.ecran > 5, `l'écran garde ses commandes (${v.ecran})`); assert.equal(v.vignette, 0, 'aucune commande dans la vignette'); assert.equal(v.titre, nom);
        console.log(`✓ la vignette : ${nom}, sans aucune des ${v.ecran} commandes de l'écran`);
        const avant = await visibles();
        await p.evaluate(() => [...document.querySelectorAll('dialog[open] button')].find(b => /Exporter en PDF/.test(b.textContent)).click());
        await attendre(p, () => window.__pdf.length > 1000, null, { timeout: 30000 });
        const d = await p.evaluate(q => { const x = new DOMParser().parseFromString(window.__pdf, 'text/html').body; return { commandes: x.querySelectorAll(q).length, parties: [...x.querySelectorAll('.place-monograph-section')].filter(e => !e.hidden).length, chiffres: x.querySelectorAll('.place-monograph-metrics > *').length, titre: x.querySelector('.place-monograph-title')?.textContent.trim() }; }, COMMANDES);
        const apres = await visibles(); assert.deepEqual({ commandes: d.commandes, titre: d.titre }, { commandes: 0, titre: nom });
        assert.ok(avant > 1 && d.parties >= avant && d.parties <= apres, `toutes les parties affichées sont dans le PDF (${avant} ≤ ${d.parties} ≤ ${apres})`); assert.ok(d.chiffres >= 3, `les chiffres y sont (${d.chiffres})`);
        console.log(`✓ le PDF : ${d.parties} parties, ${d.chiffres} chiffres, aucune commande`);
        assert.deepEqual(B.take(), []); console.log('✓ aucune erreur');
    } finally { await B.stop(); }
    console.log('tout est bon'); process.exit(0);
})().catch(e => { console.error('✗ ' + String(e && e.stack || e).slice(0, 700)); process.exit(1); });
