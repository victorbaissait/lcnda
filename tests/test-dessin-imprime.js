#!/usr/bin/env node
/* 🎨 Le dessin choisi pour l'arbre (Graphiques › 🎨 Design) part dans tout ce qui sort de l'écran : 🖨 la feuille, ⤓ le fichier SVG, 🧩 le grand format à assembler.
 * Avant, la couleur et l'épaisseur des traits droits, la police et le fond restaient à l'écran : la feuille sortait en traits noirs sur du blanc, et la case « Sans le fond » n'était jamais proposée.
 *  - les traits, la police et le fond de la copie sont ceux de l'écran ; un fond garde une marge autour des cases ;
 *  - « Sans le fond (moins d'encre) » : du blanc, les traits restent ; le dessin de départ, sans fond : pas de case, pas de marge.
 *  - la couleur d'accent, celles des hommes et des femmes et la police choisies partent aussi, sur un graphique comme sur une fiche (un éventail en couleurs sortait en blanc) ;
 *    en thème sombre, la feuille reste claire.
 *   node tests/test-dessin-imprime.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 600)}`); } };
const ROUGE = 'rgb(208, 24, 47)', SABLE = 'rgb(243, 230, 200)';
/** ce qu'on voit d'un arbre (à l'écran, sur la feuille, dans le fichier) : ses traits, sa police, son fond, la marge autour des cases */
const lire = () => {
    const arbre = document.querySelector('.tree'), cadre = arbre.parentElement.closest('.td-on'), li = arbre.querySelector('ul ul > li:last-child:not(:first-child)'), av = getComputedStyle(li, '::before'), b = cadre?.getBoundingClientRect(), k = [...arbre.querySelectorAll('.tree-card')].map(x => x.getBoundingClientRect());
    const z = arbre.getBoundingClientRect().width / arbre.offsetWidth || 1; // la feuille réduit le dessin
    return {trait: av.borderTopColor, epais: av.borderTopWidth, police: getComputedStyle(arbre.querySelector('.tree-card')).fontFamily.split(',')[0].replace(/["']/g, ''), fond: cadre ? getComputedStyle(cadre).backgroundColor : '', motif: cadre ? getComputedStyle(cadre).backgroundImage.slice(0, 8) : '',
        cases: k.length, bord: cadre ? getComputedStyle(cadre).paddingLeft : '', marge: b ? Math.round(Math.min(...k.map(r => Math.min(r.left - b.left, b.right - r.right, r.top - b.top, b.bottom - r.bottom))) / z) : null};
};
(async () => {
    const B = await R.start({base: 'vide', w: 1440, h: 900, seed: "require_once APP_ROOT . '/lib/exemple.php'; if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) { exemple_build($pdo, MEDIA_DIR); }"}), p = B.page;
    const qui = async n => (await B.sql(`SELECT id FROM persons WHERE first_name='${n}' AND last_name='Lavaudrin' LIMIT 1`))[0][0], jean = await qui('Jean'), aieul = await qui('Léon');
    const dessin = async o => { await p.evaluate(o => { const T = LCNDA_EXT.treeDesign, d = T.fromStart('lcnda'); if (o) { d.link = {...d.link, ...o.link}; d.bg = {...d.bg, ...o.bg}; if (o.police) d.font.name.f = o.police; } localStorage.setItem(T.KEY, JSON.stringify(d)); }, o);
        await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf); await B.quiet(400, 4000); };
    const montrer = async (mode, prof = 3) => { await p.evaluate(([m, q, d]) => { document.querySelectorAll('dialog[open]').forEach(x => x.close()); const A = LCNDA_APP; Object.assign(A.state, {currentPersonId: q, graphMode: m, graphTab: 'types', graphDepth: d, graphZoom: 1}); A.setModule('graphiques'); }, [mode, mode === 'descendants' ? aieul : jean, prof]); await p.waitForSelector('.tree-scale-content .tree-card'); await B.quiet(700, 5000); };
    const apercu = async ouvre => { await ouvre(); await p.waitForFunction(() => /page/.test(document.querySelector('dialog.k-print [data-k-sum]')?.textContent || '')); await B.quiet(300, 3000); };
    const cases = () => p.evaluate(() => [...document.querySelectorAll('dialog.k-print input[type=checkbox]')].map(x => (x.closest('label')?.textContent || '').trim()));
    const sansFond = async () => { const doc = () => p.evaluate(() => document.querySelector('dialog.k-print [data-k-prev] iframe').srcdoc.length), a = await doc(); await p.locator('dialog.k-print label', {hasText: 'Sans le fond'}).locator('input').check({force: true}); await p.waitForFunction(n => document.querySelector('dialog.k-print [data-k-prev] iframe')?.srcdoc.length !== n, a); };
    const feuille = async (f = lire) => { const doc = await p.evaluate(() => document.querySelector('dialog.k-print [data-k-prev] iframe').srcdoc); return ouvrir(doc, f); };
    const ouvrir = async (doc, f) => { const q = await p.context().newPage(); try { await q.goto(B.url + 'favicon.ico').catch(() => {}); await q.setContent(doc, {waitUntil: 'load'}); return await q.evaluate(f); } finally { await q.close(); } };
    const fermer = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(x => x.close()));
    const imprimer = () => p.evaluate(() => document.querySelector('[data-gp-print]').click());
    const choisi = {link: {color: '#d0182f', width: 4, shape: 'elbow'}, bg: {kind: 'plain', c1: '#f3e6c8'}, police: 'serif'};
    try {
        await dessin(choisi);
        for (const mode of ['ancestors', 'descendants', 'hourglass']) await t(`${mode} : traits, police et fond de la feuille sont ceux de l'écran`, async () => {
            await montrer(mode); const e = await p.evaluate(lire); assert.equal(e.trait, ROUGE); assert.equal(e.epais, '4px'); assert.equal(e.fond, SABLE);
            await apercu(imprimer); assert.ok((await cases()).some(x => /Sans le fond/.test(x)), 'la case « Sans le fond »'); const f = await feuille();
            for (const k of ['trait', 'epais', 'police', 'fond', 'cases']) assert.equal(f[k], e[k], k); assert.ok(f.marge >= 16, `marge ${f.marge}`);
        });
        await t('« Sans le fond » : du blanc, les traits restent', async () => { await montrer('ancestors'); await apercu(imprimer); await sansFond(); const f = await feuille(); assert.equal(f.fond, 'rgb(255, 255, 255)'); assert.equal(f.trait, ROUGE); assert.equal(f.bord, '0px'); });
        await t('⤓ le fichier SVG : traits, police, fond et marge', async () => {
            await montrer('ancestors'); await p.evaluate(() => { const c = URL.createObjectURL; URL.createObjectURL = b => { if (/svg/.test(b.type)) b.text().then(x => { window.__svg = x; }); return c.call(URL, b); }; document.querySelector('[data-graph-export="dialog"]').click(); });
            await p.waitForSelector('dialog.ui-export .ui-export-fmt[data-fmt="svg"]'); await p.evaluate(() => document.querySelector('dialog.ui-export .ui-export-fmt[data-fmt="svg"]').click()); await p.evaluate(() => { window.__svg = ''; document.querySelector('dialog.ui-export[open] [data-ui-go]').click(); });
            await p.waitForFunction(() => window.__svg); const svg = await p.evaluate(() => window.__svg), f = await ouvrir(`<!doctype html><body style="margin:0">${svg.replace(/<!\[CDATA\[|\]\]>/g, '')}</body>`, lire);
            assert.equal(f.trait, ROUGE); assert.equal(f.epais, '4px'); assert.equal(f.fond, SABLE); assert.ok(f.marge >= 16, `marge ${f.marge}`); const l = Number(svg.match(/<svg[^>]* width="(\d+)"/)[1]); assert.ok(l >= 640, String(l));
        });
        await t('🧩 le grand format à assembler : les mêmes traits, le même fond ; la case est là', async () => {
            await montrer('ancestors', 4); await apercu(() => p.evaluate(() => document.querySelector('[data-gp-poster]').click())); assert.ok((await cases()).some(x => /Sans le fond/.test(x)));
            const f = await feuille(() => { const s = [...document.querySelectorAll('.gpp-src')], c = s.map(x => x.querySelector('.td-on')), li = c[0]?.querySelector('ul ul > li:last-child:not(:first-child)'); return {n: s.length, cadres: c.filter(Boolean).length, fond: c[0] && getComputedStyle(c[0]).backgroundColor, trait: li && getComputedStyle(li, '::before').borderTopColor}; });
            assert.ok(f.n >= 2, `${f.n} feuilles`); assert.equal(f.cadres, f.n); assert.equal(f.fond, SABLE); assert.equal(f.trait, ROUGE);
        });
        await t('des traits courbes (dessinés à part) restent attachés aux cases, sur la feuille et en grand format', async () => {
            await fermer(); await dessin({...choisi, link: {color: '#d0182f', width: 4, shape: 'curve'}}); await montrer('ancestors');
            // chaque trait part du bas d'une case et arrive en haut d'une autre
            const attaches = () => { const a = document.querySelector('.tree'), k = [...a.querySelectorAll('.tree-card')].map(x => x.getBoundingClientRect()), z = a.getBoundingClientRect().width / a.offsetWidth || 1; let n = 0, loin = 0;
                a.querySelectorAll('svg path').forEach(c => { const l = c.getTotalLength?.() || 0, m = c.getScreenCTM?.(); if (l < 20 || !m || getComputedStyle(c).stroke !== 'rgb(208, 24, 47)') return; n++; for (const q of [c.getPointAtLength(0), c.getPointAtLength(l)]) { const x = m.a * q.x + m.c * q.y + m.e, y = m.b * q.x + m.d * q.y + m.f; if (!k.some(r => x > r.left - 8 * z && x < r.right + 8 * z && y > r.top - 8 * z && y < r.bottom + 8 * z)) loin++; } }); return {n, loin}; };
            const e = await p.evaluate(attaches); assert.ok(e.n >= 4, `${e.n} traits à l'écran`); assert.equal(e.loin, 0, 'à l\'écran');
            await apercu(imprimer); assert.deepEqual(await feuille(attaches), e); await fermer(); await apercu(() => p.evaluate(() => document.querySelector('[data-gp-poster]').click())); assert.deepEqual(await feuille(attaches), e, 'grand format');
        });
        await t('un fond du catalogue part aussi', async () => { await fermer(); await dessin({...choisi, bg: {kind: 'fond:kraft'}}); await montrer('ancestors'); assert.equal((await p.evaluate(lire)).motif, 'url("dat'); await apercu(imprimer); assert.equal((await feuille()).motif, 'url("dat'); await sansFond(); assert.equal((await feuille()).motif, 'none'); });
        await t('le dessin de départ : pas de case, pas de marge en plus', async () => { await fermer(); await dessin(null); await montrer('ancestors'); await apercu(imprimer); assert.ok(!(await cases()).some(x => /Sans le fond/.test(x))); assert.equal((await feuille()).bord, '0px'); });
        const couleurs = async sombre => { await fermer(); await p.evaluate(s => { localStorage.setItem('genealogie-gender-colors', JSON.stringify({male: {bg: '#cfe8ff', text: '#102040'}, female: {bg: '#ffd9ec', text: '#401028'}})); localStorage.setItem('genealogie-design', JSON.stringify({...LCNDA_APP.readDesignSettings(), preset: s ? 'dark' : 'default', ...(s ? {} : {blue: '#8a2be2'}), fontFamily: 'times'})); }, sombre); await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf); await B.quiet(400, 4000); };
        const vues = () => { const t = {}; document.querySelectorAll('.fan-chart-radial *').forEach(e => { const c = getComputedStyle(e).fill; t[c] = (t[c] || 0) + 1; }); const h = getComputedStyle(document.documentElement); return {hommes: t['rgb(207, 232, 255)'] || 0, femmes: t['rgb(255, 217, 236)'] || 0, accent: h.getPropertyValue('--blue').trim(), police: h.getPropertyValue('--font-family').trim().slice(0, 17), papier: getComputedStyle(document.body).backgroundColor}; };
        await t('un éventail garde les couleurs des hommes et des femmes, l\'accent et la police', async () => {
            await couleurs(false); await p.evaluate(q => { Object.assign(LCNDA_APP.state, {currentPersonId: q, graphMode: 'fan', graphTab: 'types', graphDepth: 4, graphZoom: 1}); LCNDA_APP.setModule('graphiques'); }, jean); await p.waitForSelector('.fan-chart-radial svg'); await B.quiet(700, 5000);
            const e = await p.evaluate(vues); assert.ok(e.hommes > 4 && e.femmes > 4, JSON.stringify(e)); await apercu(imprimer); const f = await feuille(vues); for (const k of ['hommes', 'femmes', 'accent', 'police']) assert.equal(f[k], e[k], k); assert.equal(f.accent, '#8a2be2');
        });
        await t('une fiche imprimée garde l\'accent et la police', async () => { await fermer(); await p.evaluate(q => LCNDA_APP.openPersonById(q), jean); await p.waitForSelector('#workspace [data-pblock="identity"]'); await B.quiet(700, 6000); await apercu(() => p.evaluate(() => { LCNDA_UI.printPage('Fiche'); })); const f = await feuille(vues); assert.equal(f.accent, '#8a2be2'); assert.match(f.police, /Times New Roman/); });
        await t('en thème sombre : la feuille reste claire, les couleurs choisies restent', async () => {
            await couleurs(true); await p.evaluate(q => { Object.assign(LCNDA_APP.state, {currentPersonId: q, graphMode: 'fan', graphTab: 'types', graphDepth: 4, graphZoom: 1}); LCNDA_APP.setModule('graphiques'); }, jean); await p.waitForSelector('.fan-chart-radial svg'); await B.quiet(700, 5000); await apercu(imprimer);
            const f = await feuille(vues); assert.ok(f.hommes > 4 && f.femmes > 4, JSON.stringify(f)); assert.equal(f.papier, 'rgb(255, 255, 255)'); assert.equal(f.accent, '#0066cc');
        });
        await t('aucune erreur', () => assert.deepEqual(B.take().filter(x => !/Blocked script execution in 'about:srcdoc'/.test(x)), []));
    } finally { await B.stop(); }
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})();
