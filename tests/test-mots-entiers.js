#!/usr/bin/env node
/* Aucun mot coupé en deux (« Événement/s »), aucun champ collé à son libellé (« Lieux[    ] »), aucun interrupteur collé au suivant :
 * la colonne de gauche avec un texte agrandi dans une petite fenêtre, une statistique en cases étroites, les écrans ADN, des pages de réglages, deux fenêtres à cartes.
 *   node tests/test-mots-entiers.js */
'use strict';
const assert = require('assert');
const R = require('./robot-maladroit.js');
let fails = 0;
const t = async (nom, fn) => { try { await fn(); console.log('✓ ' + nom); } catch (e) { fails++; console.log('✗ ' + nom + '\n  ' + String(e.message).split('\n').slice(0, 12).join('\n  ')); } };

/** les mots (4 lettres et plus) qui commencent sur une ligne et finissent sur une autre, dans les éléments demandés */
const coupes = sel => [...document.querySelectorAll(sel)].flatMap(e => {
    const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), casse = []; let x;
    while ((x = w.nextNode())) for (const m of x.data.matchAll(/[\p{L}]{4,}/gu)) { const g = document.createRange(); g.setStart(x, m.index); g.setEnd(x, m.index + m[0].length); if (new Set([...g.getClientRects()].filter(r => r.width > 1).map(r => Math.round(r.top / 4))).size > 1) casse.push(m[0]); }
    return casse; });
/** l'écart (px) entre un libellé et le champ posé sur la même ligne, quand il est trop petit */
const colles = sel => [...document.querySelectorAll(sel)].flatMap(l => {
    const f = l.querySelector('input:not([type=checkbox]):not([type=radio]):not([type=hidden]), select'), n = f && [...l.childNodes].find(x => x.nodeType === 3 && x.data.trim()); if (!f || !n || !f.checkVisibility()) return [];
    const g = document.createRange(); g.selectNodeContents(n); const a = [...g.getClientRects()].at(-1), b = f.getBoundingClientRect(); if (!a || Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) < 6) return [];
    return b.left - a.right < 4 ? [`${n.data.trim().slice(0, 30)} : ${Math.round(b.left - a.right)} px`] : []; });

(async () => {
    const B = await R.start({base: 'famille', w: 1000, h: 860}), p = B.page, S = await R.screens(B);
    const taille = async k => { await p.evaluate(e => { localStorage.setItem('genealogie-design', JSON.stringify({...LCNDA_APP.readDesignSettings(), fontScale: e})); LCNDA_APP.applyDesign(); }, k); await B.quiet(300, 2500); };
    try {
        for (const k of ['1.13', '1.19', '1.25', '1.38', '1.5']) await t(`colonne de gauche, 1 000 px, texte à ${Math.round(k * 100)} % : aucun mot coupé, rien ne sort`, async () => { await taille(k);
            for (const h of ['#listes', '#maintenance', '#adn', '#documents', '#enquetes']) { await B.go(h); await B.quiet(250, 3000);
                assert.deepEqual(await p.evaluate(coupes, '#sidebar-content .side-label, #sidebar-content .ong-mode button'), [], h);
                assert.ok(await p.evaluate(() => { const c = document.querySelector('#sidebar-content'); return c.scrollWidth - c.clientWidth; }) <= 1, `${h} : la colonne glisse sur le côté`); }
        });
        await taille('1'); await p.setViewportSize({width: 1280, height: 860});
        await t('statistique « centre de gravité » : le nom sur sa ligne, « 15 événements » dessous, aucun mot coupé', async () => {
            const s = S.find(x => (x.id || x.hash) === 'graphiques/stats:family_gravity_migration'); assert.ok(s, 'écran introuvable'); await R.show(B, s); await p.waitForSelector('.stats-metric-row');
            assert.deepEqual(await p.evaluate(coupes, '.stats-metric-row'), []); const x = await p.$$eval('.stats-metric-row', l => l.map(e => e.textContent)); assert.ok(x.every(y => /\d événements?$/.test(y)), x.slice(0, 3).join(' · '));
        });
        await t('liste des drapeaux, tableau de dix colonnes : le nom du pays est écrit en entier, pas lettre par lettre', async () => {
            const s = S.find(x => (x.id || x.hash) === 'donnees/data_epg_flags'); assert.ok(s, 'écran introuvable'); await R.show(B, s); await p.waitForSelector('table .ldg-nm');
            assert.deepEqual(await p.evaluate(coupes, 'table .ldg-nm'), []); const l = await p.evaluate(() => document.querySelector('table .ldg-nm').getBoundingClientRect().width); assert.ok(l >= 60, `${Math.round(l)} px`);
        });
        await t('ADN : aucun champ collé à son libellé', async () => {
            for (const h of ['place', 'calc', 'phasing', 'settings', 'auto']) { const s = S.find(x => (x.id || x.hash) === 'adn/' + h); assert.ok(s, h); await R.show(B, s); await B.quiet(250, 2500);
                assert.deepEqual(await p.evaluate(colles, ':is(.h-dna-filters, .h-dna-phase-tools, .h-dna-calc, .h-dna-settings) label'), [], h); }
        });
        await t('« Où est passé ce réglage ? », texte à 125 % : le bouton « ↗ Y aller » tient sur une ligne', async () => {
            await taille('1.25'); const s = S.find(x => (x.id || x.hash) === 'maintenance/look_ou'); assert.ok(s, 'écran introuvable'); await R.show(B, s); await p.waitForSelector('.lnv-table .button');
            assert.deepEqual(await p.evaluate(coupes, '.lnv-table .button'), []); await taille('1');
        });
        await t('réglages : un interrupteur par ligne', async () => {
            for (const m of ['archives_dispo', 'recherche_fr', 'gov']) { await B.go('#maintenance/' + m); await B.quiet(500, 5000);
                const x = await p.evaluate(() => { const l = [...document.querySelectorAll('#workspace label.ui-toggle')].filter(e => e.checkVisibility()).map(e => ({n: e.textContent.trim().slice(0, 40), r: e.getBoundingClientRect()})); return {n: l.length, colles: l.filter((a, i) => i && a.r.top < l[i - 1].r.bottom - 2 && a.r.left - l[i - 1].r.right < 8 && a.r.left > l[i - 1].r.left).map(a => a.n)}; });
                assert.ok(x.n >= 2, `${m} : ${x.n} interrupteur(s)`); assert.deepEqual(x.colles, [], m); }
        });
        await t('aucune erreur dans la page', () => assert.deepEqual(B.take().filter(x => !/HTTP 404 GET assets\/data\//.test(x)), [])); // un gros paquet facultatif, pas installé ici
    } finally { await B.stop(); }
    console.log(fails ? `${fails} échec(s)` : 'Tout est bon.'); process.exit(fails ? 1 : 0);
})().catch(e => { console.error(String(e.stack || e).slice(0, 600)); process.exit(1); });
