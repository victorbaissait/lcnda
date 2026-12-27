/* 👪 Les écrans principaux avec la famille d'exemple (lib/exemple.php) : rien ne sort de son cadre, et les traits d'un arbre se rejoignent.
 * Ce que ces essais gardent :
 *   1. l'arbre : d'un frère à l'autre le trait est continu, il arrive jusqu'à un enfant seul, et cet enfant est sous ses parents ;
 *   2. un arbre exporté en dessin SVG garde la police de l'app ;
 *   3. sous une photo, « Léon avait 29 ans » reste dans le cadre des médias ;
 *   4. « 📮 Actes à demander à la mairie » : la colonne des boutons reste dans son cadre ;
 *   5. un bloc qui se replie, sur un téléphone : son titre ne passe pas sous le ⋯ ;
 *   6. Trésors : « Gérer mes trésors › » n'est pas collé au titre.
 * node tests/test-famille-exemple.js */
'use strict';
const assert = require('node:assert/strict'), fs = require('node:fs');
const R = require('./robot-maladroit.js');
const SEED = "require_once APP_ROOT . '/lib/exemple.php'; if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) { exemple_build($pdo, MEDIA_DIR); }";
let ok = 0, ko = 0;
const t = async (nom, f) => { try { await f(); ok++; console.log('  ✓ ' + nom); } catch (e) { ko++; console.log('  ✗ ' + nom + '\n      ' + String(e.message).split('\n').slice(0, 6).join('\n      ')); } };

(async () => {
    const B = await R.start({base: 'vide', w: 1440, h: 960, seed: SEED, context: {acceptDownloads: true}}), p = B.page;
    try {
        await p.evaluate(() => localStorage.setItem('lcnda-offsite-warned', new Date().toISOString().slice(0, 10)));
        const id = async w => Number((await B.sql(`SELECT id FROM persons WHERE ${w} ORDER BY id LIMIT 1`))[0][0]);
        const francois = await id("first_name='François' AND last_name='Lavaudrin'"), jean = await id("first_name='Jean' AND last_name='Lavaudrin'"), leon = await id("first_name='Léon'");
        /** les défauts des traits d'un arbre : un trou entre deux frères, un enfant seul décalé ou que le trait n'atteint pas */
        const traits = async (mode, qui, zoom) => {
            await p.evaluate(([m, q, z]) => { Object.assign(window.LCNDA_APP.state, {currentPersonId: q, graphMode: m, graphTab: 'types', graphDepth: 4, graphZoom: z}); return window.LCNDA_APP.setModule('graphiques'); }, [mode, qui, zoom]);
            await p.waitForSelector('#workspace .tree .tree-card'); await B.quiet(600);
            return p.evaluate(z => {
                const out = [], groupes = [...document.querySelectorAll('#workspace .tree li > ul')]; let seuls = 0, freres = 0;
                for (const ul of groupes) {
                    const lis = [...ul.children].filter(x => x.getClientRects().length); if (!lis.length) continue;
                    const u = ul.getBoundingClientRect(), milieu = u.left + u.width / 2, centre = x => { const b = x.getBoundingClientRect(); return (b.left + b.right) / 2; };
                    if (ul.children.length === 1) {
                        seuls++; const haut = lis[0].querySelector('.tree-card').getBoundingClientRect().top - u.top, trait = parseFloat(getComputedStyle(ul, '::before').height) * z;
                        if (Math.abs(centre(lis[0]) - milieu) > 1.5) out.push(`enfant seul décalé de ${(centre(lis[0]) - milieu).toFixed(1)} px`);
                        if (haut - trait > 1.5) out.push(`trait trop court de ${(haut - trait).toFixed(1)} px`);
                    } else {
                        freres++; const ecart = parseFloat(getComputedStyle(ul).columnGap) || 0;
                        for (const x of lis) { const deborde = parseFloat(getComputedStyle(x, '::after').width) - x.offsetWidth / 2; if (deborde * 2 < ecart) out.push(`trou de ${(ecart - 2 * deborde).toFixed(1)} px entre deux frères`); }
                        if (milieu < centre(lis[0]) - 1 || milieu > centre(lis[lis.length - 1]) + 1) out.push('le trait des parents tombe à côté');
                    }
                }
                return {seuls, freres, defauts: [...new Set(out)]};
            }, zoom);
        };
        await t('arbre des descendants : les traits se rejoignent, jusqu’à l’enfant seul', async () => { const r = await traits('descendants', francois, 1); assert.ok(r.seuls >= 1 && r.freres >= 3, JSON.stringify(r)); assert.deepEqual(r.defauts, []); });
        await t('arbre des ascendants, réduit à moitié : les traits se rejoignent', async () => { const r = await traits('ancestors', jean, .5); assert.ok(r.freres >= 7, JSON.stringify(r)); assert.deepEqual(r.defauts, []); });
        await t('sablier : les traits se rejoignent', async () => { const r = await traits('hourglass', leon, 1); assert.ok(r.freres >= 3, JSON.stringify(r)); assert.deepEqual(r.defauts, []); });
        await t('un arbre exporté en dessin SVG garde la police de l’app', async () => {
            await traits('descendants', francois, 1); const police = await p.evaluate(() => getComputedStyle(document.body).fontFamily);
            await p.evaluate(() => document.querySelector('[data-graph-export="dialog"]').click()); await p.click('dialog.ui-export .ui-export-fmt[data-fmt="svg"]');
            const [d] = await Promise.all([p.waitForEvent('download'), p.click('dialog.ui-export[open] [data-ui-go]')]), svg = fs.readFileSync(await d.path(), 'utf8');
            const q = await p.context().newPage();
            try {
                await q.setContent('<!doctype html><meta charset="utf-8">'); // le dessin seul dans une page nue : rien ne lui prête la police de l'app
                const lue = await q.evaluate(s => { const x = new DOMParser().parseFromString(s, 'image/svg+xml'); document.body.append(document.importNode(x.documentElement, true)); return getComputedStyle(document.querySelector('.graph-export-snapshot .tree-card')).fontFamily; }, svg);
                assert.equal(lue, police);
            } finally { await q.close(); }
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(x => x.close()));
        });
        /** ce qui sort de son cadre, en pixels (bas et droite) */
        const dehors = (quoi, cadre) => p.evaluate(([q, c]) => [...document.querySelectorAll(q)].filter(e => e.checkVisibility()).map(e => { const a = e.getBoundingClientRect(), b = e.closest(c).getBoundingClientRect(); return [Math.round(a.bottom - b.bottom), Math.round(a.right - b.right)]; }), [quoi, cadre]);
        await t('fiche : l’âge écrit sous chaque photo reste dans son cadre', async () => {
            await p.evaluate(i => { location.hash = `#personnes/${i}/documents`; }, leon); await p.waitForSelector('.pa-media-age'); await B.quiet(700);
            const r = await dehors('.pa-media-age', '.person-portraits, .card'); assert.ok(r.length >= 5, `${r.length} légendes seulement`); assert.deepEqual(r.filter(([bas, droite]) => bas > 0 || droite > 0), []);
        });
        for (const w of [1440, 1100]) await t(`« Actes à demander à la mairie » à ${w} px : le tableau et ses boutons restent dans leur cadre`, async () => {
            await p.setViewportSize({width: w, height: 960}); await p.evaluate(() => { window.LCNDA_APP.state.listType = 'courriers'; return window.LCNDA_APP.setModule('listes'); }); await p.waitForSelector('.h-acts-table [data-h-act-letter]'); await B.quiet(600);
            const r = await dehors('.h-acts-table, .h-acts-table [data-h-act-letter], .h-acts-table [data-h-act-remind]', '.h-acts'); assert.ok(r.length > 5); assert.deepEqual(r.filter(([, droite]) => droite > 0), []);
        });
        await t('un bloc qui se replie, sur un téléphone : son titre ne passe pas sous le ⋯', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => { window.LCNDA_APP.state.listType = 'courriers'; return window.LCNDA_APP.setModule('listes'); });
            await p.waitForSelector('details.h-acts > summary > .pb-more', {state: 'attached'}); await B.quiet(600);
            const r = await p.evaluate(() => { const s = document.querySelector('details.h-acts > summary'), b = s.querySelector('.pb-more').getBoundingClientRect(), w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT), out = []; let n, lus = 0;
                while ((n = w.nextNode())) { if (!n.data.trim() || n.parentElement.closest('.pb-more')) continue; const q = document.createRange(); q.selectNodeContents(n); for (const x of q.getClientRects()) { lus++; if (Math.min(b.right, x.right) - Math.max(b.left, x.left) > 1 && Math.min(b.bottom, x.bottom) - Math.max(b.top, x.top) > 1) out.push(n.data.trim()); } }
                return {lus, out, bouton: Math.round(b.width)}; });
            assert.ok(r.lus >= 2 && r.bouton >= 20, JSON.stringify(r)); assert.deepEqual(r.out, []); await p.setViewportSize({width: 1440, height: 960});
        });
        await t('Trésors : « Gérer mes trésors › » est à l’écart du titre, et se voit comme un lien', async () => {
            await p.evaluate(() => window.LCNDA_APP.setModule('tresors')); await p.waitForSelector('.h-tr-manage'); await B.quiet(500);
            const r = await p.evaluate(() => { const b = document.querySelector('.h-tr-manage'), h = b.closest('.h-tr-group'), q = document.createRange(); q.setStart(h, 0); q.setEndBefore(b); const x = q.getBoundingClientRect(), y = b.getBoundingClientRect(); return {ecart: Math.round(y.left - x.right), memeCouleur: getComputedStyle(b).color === getComputedStyle(h).color}; });
            assert.ok(r.ecart >= 8, `écart de ${r.ecart} px`); assert.equal(r.memeCouleur, false);
        });
        const err = B.take().filter(x => !/agent-proxy|openstreetmap/.test(String(x))); await t('aucune erreur dans la page', async () => assert.deepEqual(err, []));
    } finally { await B.stop(); }
    console.log(ko ? `${ok} ✓ · ${ko} ✗` : `${ok} ✓ — tout est bon`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
