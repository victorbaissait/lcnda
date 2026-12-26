'use strict';
/**
 * Les raccourcis vers un cadre précis des Réglages (« ⚙️ Réorganiser cette barre… », « Ranger les boutons du haut », « Usage de l'app »,
 * « Tous les réglages » des blocs d'une fiche…) : la page est rangée en onglets, le bon onglet s'ouvre et le cadre est à l'écran,
 * même si l'on avait laissé la page sur un autre onglet. (Avant : la page s'ouvrait sur l'ancien onglet, le cadre demandé restait caché.)
 *   node tests/test-raccourcis-reglages.js
 */
const assert = require('assert'), attendre = require('./lib/attendre.js'), R = require('./robot-maladroit.js');
let failed = 0; const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { failed++; console.error('✗ ' + name + '\n   ' + String(e && e.message || e).slice(0, 500)); } };
/** [ce qu'on ouvre, le cadre attendu, sa page, l'onglet laissé ouvert avant] */
const CAS = [['reglage', 'lc-topbar-buttons', 'nav_menus', 'Menu'], ['reglage', 'lc-usage', 'nav_menus', 'Menu'], ['fiche', 'lc-hh-buttons', 'design_sheets', 'Internet'], ['fiche', 'fsec-blocks', 'design_sheets', 'Internet'], ['fiche', 'pf-picker-config', 'design_sheets', 'En-tête']];

(async () => {
    for (const [w, h, dark] of [[1280, 900, false], [390, 844, true]]) {
        const B = await R.start({ base: 'famille', w, h, dark }), p = B.page;
        try {
            for (const [quoi, id, page, avant] of CAS) await t(`${w} px : ${id}, la page laissée sur « ${avant} »`, async () => {
                await B.go('#dashboard'); await p.evaluate(([page, avant]) => { const st = window.LCNDA_APP.state; st.regATab = { ...(st.regATab || {}), [page]: avant }; }, [page, avant]);
                await p.evaluate(([quoi, id, page]) => { if (quoi === 'fiche') window.LCNDA_SECTIONS.openSheetsPage(id); else window.LCNDA_APP.openReglage(page, id); }, [quoi, id, page]);
                await attendre(p, id => { const e = document.getElementById(id); if (!e?.getClientRects().length) return false; const r = e.getBoundingClientRect(); return r.top < innerHeight * 0.6 && r.bottom > 60; }, id, { timeout: 15000 });
                assert.equal(await p.evaluate(() => window.LCNDA_APP.state.maintenanceTab), page);
            });
            await t(`${w} px : aucune erreur`, () => assert.deepEqual(B.take(), []));
        } finally { await B.stop(); }
    }
})().then(() => { if (failed) { console.error(`${failed} échec(s)`); process.exit(1); } console.log('tout est bon'); process.exit(0); }).catch(e => { console.error('✗ ' + String(e && e.stack || e).slice(0, 600)); process.exit(1); });
