#!/usr/bin/env node
/* La bande « Parents / Conjoints / Enfants / Fratrie » d'une fiche : dans une petite fenêtre (vu sur un vrai Windows), quatre colonnes trop
 * étroites écrasaient les noms (« Lé… ») à côté de « Prouvé ». Quatre colonnes si elles tiennent, sinon deux ; une seule sur un téléphone.
 *  Et le rappel « 🛟 Pense à une copie hors de cet ordinateur » ne vient plus le tout premier jour, mais bien à partir du lendemain.
 *   node tests/test-bande-famille.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 600)}`); } };
(async () => {
    const B = await R.start({base: 'famille', w: 1008, h: 760}), p = B.page;
    try {
        for (const [w, colonnes] of [[1008, 2], [1130, 2], [1280, 2], [1440, 4], [390, 1]]) await t(`${w} px : ${colonnes} colonne(s), aucun mot coupé`, async () => {
            await p.setViewportSize({width: w, height: 760});
            await p.evaluate(async () => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); await LCNDA_APP.openPersonById(3); });
            await p.waitForFunction(() => LCNDA_APP.state.currentPerson?.person?.id === 3 && document.querySelector('.relations-strip .relation-chip strong'));
            const d = await p.evaluate(() => { const s = document.querySelector('.relations-strip'), g = [...s.querySelectorAll('.relation-group')].filter(x => x.checkVisibility()).map(x => x.getBoundingClientRect());
                return {colonnes: new Set(g.map(r => Math.round(r.left))).size, deborde: s.scrollWidth > s.clientWidth + 1, noms: [...s.querySelectorAll('.relation-chip strong')].filter(x => x.checkVisibility()).map(x => { const c = x.closest('.relation-chip').getBoundingClientRect(), r = x.getBoundingClientRect(); const h = document.createRange(); h.selectNodeContents(x); const lignes = new Set([...h.getClientRects()].map(q => Math.round(q.top))).size; return {t: x.textContent.trim(), l: Math.round(c.width), lignes, coupe: x.scrollWidth > x.clientWidth + 1 || r.right > c.right + 1}; })}; });
            assert.equal(d.colonnes, colonnes); assert.equal(d.deborde, false); assert.ok(d.noms.length >= 3, 'des noms sont montrés'); assert.deepEqual(d.noms.filter(x => x.coupe || x.lignes > x.t.split(/\s+/).length), []);
        });
        await t('le rappel de copie laisse passer le premier jour, puis vient', async () => {
            await p.setViewportSize({width: 1440, height: 900}); const rappel = () => p.evaluate(() => [...document.querySelectorAll('.ui-toast, .toast')].some(x => /🛟/.test(x.textContent))), cle = () => p.evaluate(() => localStorage.getItem('lcnda-offsite-warned'));
            await p.evaluate(() => localStorage.removeItem('lcnda-offsite-warned')); await p.reload(); await p.waitForFunction(() => localStorage.getItem('lcnda-offsite-warned'), null, {timeout: 60000}); assert.equal(await rappel(), false, 'rien le premier jour');
            const jours = await p.evaluate(() => Math.round((Date.parse(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)) - Date.parse(localStorage.getItem('lcnda-offsite-warned'))) / 864e5)); assert.equal(jours, 6, `noté : ${await cle()}`);
            await p.reload(); await p.waitForTimeout(9000); assert.equal(await rappel(), false, 'ni en rouvrant le même jour');
            await p.evaluate(() => localStorage.setItem('lcnda-offsite-warned', new Date(Date.now() - 9 * 864e5).toISOString().slice(0, 10))); await p.reload(); await p.waitForFunction(() => [...document.querySelectorAll('.ui-toast, .toast')].some(x => /🛟/.test(x.textContent)), null, {timeout: 60000});
        });
    } finally { await B.stop(); }
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})();
