#!/usr/bin/env node
/* 🖨 Imprimer un graphique. Un dessin (arbre, éventail, génogramme, arbre des métiers…) tient entier sur la feuille : avant, un arbre plus large qu'une feuille
 * sortait coupé à droite, l'aperçu n'en montrait qu'un morceau et un génogramme laissait une deuxième page presque vide.
 *  - le bouton 🖨 et la fenêtre d'export (PDF) donnent la même feuille ; une page de statistiques coule sur plusieurs, comme avant ;
 *  - la feuille suit le format et le sens choisis ; un texte agrandi ne fait rien sortir ; le document imprimé a une seule page.
 *   node tests/test-impression-graphiques.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 600)}`); } };
(async () => {
    const B = await R.start({base: 'vide', w: 1440, h: 900, seed: "require_once APP_ROOT . '/lib/exemple.php'; if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) { exemple_build($pdo, MEDIA_DIR); exemple_diagrams($pdo); }"}), p = B.page;
    const jean = (await B.sql("SELECT id FROM persons WHERE first_name='Jean' AND last_name='Lavaudrin' LIMIT 1"))[0][0];
    const montrer = async (mode, prof = 5) => { await p.evaluate(([m, q, d]) => { document.querySelectorAll('dialog[open]').forEach(x => x.close()); const A = LCNDA_APP; Object.assign(A.state, {currentPersonId: q, graphMode: m, graphTab: 'types', graphDepth: d}); return A.setModule('graphiques'); }, [mode, jean, prof]); await p.waitForFunction(() => document.querySelector('.tree-scale-content > *, .stats-stage') && document.querySelector('[data-gp-print]')); await B.quiet(400, 4000); };
    /** ouvre la fenêtre d'impression, attend l'aperçu ; rend ce qu'elle dit */
    const fenetre = async ouvre => { await ouvre(); await p.waitForFunction(() => /page/.test(document.querySelector('dialog.k-print [data-k-sum]')?.textContent || '')); return p.evaluate(() => { const d = document.querySelector('dialog.k-print'); return {resume: d.querySelector('[data-k-sum]').textContent, pages: !d.querySelector('[data-k-pages]').hidden, info: d.querySelector('.ui-export-main').textContent, papiers: [...d.querySelectorAll('[data-k-paper]')].map(b => b.dataset.kPaper)}; }); };
    /** « Imprimer » : le document qui part à l'imprimante (repris au vol), mis en page à part */
    const document_ = () => p.evaluate(async () => { let d = ''; const a = document.body.appendChild; document.body.appendChild = function (n) { if (n.tagName === 'IFRAME' && n.srcdoc) { d = n.srcdoc; return n; } return a.call(this, n); }; try { document.querySelector('dialog.k-print [data-k-go]').click(); const t0 = Date.now(); while (!d && Date.now() - t0 < 30000) await new Promise(r => setTimeout(r, 50)); } finally { delete document.body.appendChild; } return d; });
    const feuille = async doc => { const q = await p.context().newPage(); try { await q.goto(B.url + 'favicon.ico').catch(() => {}); await q.setContent(doc, {waitUntil: 'load'}); const pdf = (await q.pdf({preferCSSPageSize: true, printBackground: true})).toString('latin1');
        const m = await q.evaluate(() => { const f = [...document.querySelectorAll('.k-sheet')], b = f[0]?.getBoundingClientRect(), k = [...document.querySelectorAll('.tree-card, .diagram-person, .occ-card, svg.fan-svg, .fan-chart-radial svg, .distribution-diagram svg')].filter(x => x.getBoundingClientRect().width).map(x => x.getBoundingClientRect());
            return {feuilles: f.length, l: Math.round(b?.width || 0), h: Math.round(b?.height || 0), cases: k.length, dehors: b ? k.filter(r => r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1).length : k.length, prend: b ? Math.max(document.querySelector('.k-fit').getBoundingClientRect().width / (b.width - 75), document.querySelector('.k-fit').getBoundingClientRect().height / (b.height - 75)) : 0}; });
        return {...m, pages: Number(pdf.match(/\/Type\s*\/Pages[\s\S]{0,400}?\/Count\s+(\d+)/)?.[1] || pdf.match(/\/Count\s+(\d+)/)?.[1] || 0)}; } finally { await q.close(); } };
    const bouton = () => p.evaluate(() => document.querySelector('[data-gp-print]').click());
    try {
        for (const mode of ['ancestors', 'hourglass', 'fan', 'occtree', 'distribution', 'symmetric', 'genogram']) await t(`${mode} : tout le dessin sur une feuille, une seule page`, async () => {
            await montrer(mode); const f = await fenetre(bouton); assert.match(f.resume, /^1 page/); assert.equal(f.pages, false, 'pas de « Toutes (2) »'); assert.deepEqual(f.papiers.slice(0, 3), ['A4', 'A3', 'A5']);
            const d = await feuille(await document_()); assert.equal(d.feuilles, 1); assert.equal(d.pages, 1, 'le PDF'); assert.ok(d.cases > 0, 'des cases'); assert.equal(d.dehors, 0, `rien hors de la feuille (${JSON.stringify(d)})`); assert.ok(d.prend > .9 || d.cases < 4, `la feuille est bien remplie (${d.prend})`);
        });
        await t('un grand arbre : la fenêtre rappelle le grand format à assembler ; pas un petit', async () => {
            await montrer('ancestors', 5); assert.match((await fenetre(bouton)).info, /🧩/); await montrer('ancestors', 2); assert.ok(!/🧩/.test((await fenetre(bouton)).info));
        });
        await t('A3 portrait : la feuille suit', async () => {
            await montrer('ancestors'); await fenetre(bouton); await p.click('dialog.k-print [data-k-paper="A3"]'); await p.click('dialog.k-print [data-k-or="portrait"]'); await p.waitForFunction(() => /A3 portrait/.test(document.querySelector('dialog.k-print [data-k-sum]').textContent)); await B.quiet(500, 5000);
            const d = await feuille(await document_()); assert.ok(Math.abs(d.l - 297 * 96 / 25.4) < 3 && d.h > d.l, JSON.stringify(d)); assert.equal(d.dehors, 0); assert.equal(d.pages, 1);
        });
        await t('la fenêtre d\'export (PDF) donne la même feuille', async () => {
            await montrer('genogram'); await p.evaluate(() => document.querySelector('[data-graph-export="dialog"]').click()); await p.waitForSelector('dialog.ui-export .ui-export-fmt[data-fmt="pdf"]'); await p.evaluate(() => document.querySelector('dialog.ui-export .ui-export-fmt[data-fmt="pdf"]').click());
            const f = await fenetre(() => p.evaluate(() => document.querySelector('dialog.ui-export[open]:not(.k-print) [data-ui-go]').click())); assert.match(f.resume, /^1 page · A4 paysage/); const d = await feuille(await document_()); assert.equal(d.feuilles, 1); assert.equal(d.dehors, 0);
        });
        for (const taille of ['1.5', '0.82']) await t(`texte à ${Math.round(taille * 100)} % : rien ne sort`, async () => {
            const poser = v => p.evaluate(v => { localStorage.setItem('genealogie-design', JSON.stringify({...LCNDA_APP.readDesignSettings(), fontScale: v})); LCNDA_APP.applyDesign(); }, v);
            await poser(taille); try { await montrer('ancestors', 4); await fenetre(bouton); const d = await feuille(await document_()); assert.equal(d.dehors, 0, JSON.stringify(d)); assert.equal(d.pages, 1); } finally { await poser('1'); }
        });
        await t('une page de statistiques coule sur ses pages', async () => { await montrer('stats'); await fenetre(bouton); const d = await feuille(await document_()); assert.equal(d.feuilles, 0); assert.ok(d.pages >= 1); });
        await t('aucune erreur', () => assert.deepEqual(B.take().filter(x => !/Blocked script execution in 'about:srcdoc'/.test(x)), [])); // (l'aperçu est un cadre où aucun script ne tourne : le navigateur le dit)
    } finally { await B.stop(); }
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})();
