#!/usr/bin/env node
/* 🌳 Les arbres dessinés à des places précises : symétrique, carré, circulaire, fractal, génogramme.
 * Le dessin des cases (🎨 Design) les avait décrochées de leurs traits : elles s'empilaient les unes sous les autres. Chaque case doit rester à sa place,
 * sans en recouvrir une autre, son texte dedans, et l'arbre s'ouvrir sur la personne de départ. Le génogramme garde ses formes (carré, rond, losange).
 * Le fichier exporté contient tout le graphique (celui d'un génogramme n'avait que sa légende) et ses photos.
 * Et, dans une petite fenêtre (1 280 et 1 000 points) : la distribution, le saint du jour, un événement, les réglages et les actes à demander restent dans leur cadre.
 *   node tests/test-arbres-speciaux.js */
'use strict';
const assert = require('assert'), R = require('./robot-maladroit.js');
let rates = 0;
const t = async (nom, f) => { try { await f(); console.log('✓ ' + nom); } catch (e) { rates++; console.log(`✗ ${nom}\n  ${String(e?.message || e).slice(0, 700)}`); } };
const LEA = 15, CINQ = ['symmetric', 'square', 'circular', 'fractal', 'genogram'];

(async () => {
    const B = await R.start({base: 'famille', w: 1280, h: 860}), p = B.page;
    /** ce qu'on voit d'un de ces arbres, au moment où il s'ouvre */
    const ouvrir = async (genre, generations = 4) => {
        await p.evaluate(([g, id, n]) => { document.querySelector('.special-diagram')?.remove(); Object.assign(LCNDA_APP.state, {currentPersonId: id, graphMode: g, graphTab: 'types', graphDepth: n, graphZoom: 1}); LCNDA_APP.setModule('graphiques'); }, [genre, LEA, generations]);
        await p.waitForSelector(`.special-diagram.${genre} .diagram-person.level-3`, {state: 'attached'}); await B.quiet(500, 5000);
        return p.evaluate(() => {
            const dessin = document.querySelector('.special-diagram'), o = dessin.getBoundingClientRect(), cadre = document.querySelector('#workspace .tree-stage').getBoundingClientRect(), depart = dessin.querySelector('.level-0').getBoundingClientRect();
            const croise = (a, b, n) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > n && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > n;
            const cases = [...dessin.querySelectorAll('.diagram-person')].map(c => {
                const r = c.getBoundingClientRect(), textes = [...c.querySelectorAll('strong, small, .td-line, .genogram-person-convention')].filter(x => x.checkVisibility() && x.textContent.trim()).map(x => { const z = document.createRange(); z.selectNodeContents(x); return [x, z.getBoundingClientRect()]; });
                return {nom: c.querySelector('strong')?.textContent.trim() || c.textContent.trim().slice(0, 24), r, ecart: Math.hypot(r.left + r.width / 2 - o.left - parseFloat(c.style.left), r.top + r.height / 2 - o.top - parseFloat(c.style.top)),
                    dehors: textes.some(([, q]) => q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1), melange: textes.some(([x, a], i) => textes.some(([y, b], j) => j > i && !x.contains(y) && !y.contains(x) && croise(a, b, 3)))};
            });
            const dessus = []; cases.forEach((a, i) => cases.forEach((b, j) => { if (j > i && croise(a.r, b.r, 2)) dessus.push(a.nom + ' / ' + b.nom); }));
            return {cases: cases.map(({nom, r, ecart, dehors, melange}) => ({nom, haut: r.height, ecart, dehors, melange})), dessus, design: !!document.querySelector('#gp-design'), depart: depart.left >= cadre.left && depart.right <= cadre.right && depart.top >= cadre.top - 1 && depart.bottom <= cadre.bottom + 1};
        });
    };
    const bon = (d, quoi) => {
        assert.ok(d.cases.length >= 7, `${quoi} : les ancêtres sont là (${d.cases.length} cases)`);
        assert.deepEqual(d.cases.filter(c => c.ecart > 2).map(c => `${c.nom} à ${Math.round(c.ecart)} points de sa place`), [], quoi);
        assert.deepEqual(d.dessus, [], `${quoi} : aucune case sur une autre`);
        assert.deepEqual(d.cases.filter(c => c.dehors || c.melange).map(c => c.nom), [], `${quoi} : chaque texte dans sa case, aucun sur un autre`);
        assert.ok(d.depart, `${quoi} : la personne de départ est visible à l'ouverture`);
    };
    const theme = o => p.evaluate(o => { localStorage.setItem('genealogie-design', JSON.stringify({...LCNDA_APP.readDesignSettings(), ...o})); LCNDA_APP.applyDesign(); }, o);
    try {
        await p.evaluate(() => { localStorage.setItem('lcnda-offsite-warned', new Date().toISOString().slice(0, 10)); });
        for (const g of CINQ) await t(`${g} : chaque case au bout de ses traits`, async () => {
            const d = await ouvrir(g); bon(d, g);
            assert.equal(d.design, g === 'symmetric' || g === 'square', 'le bouton « 🎨 Design » n’est là que s’il change quelque chose');
        });
        await t('un dessin de cases plus grand (avec photo) : l’arbre s’écarte, rien ne se recouvre', async () => {
            const avant = await p.evaluate(() => { const T = LCNDA_EXT.treeDesign, v = localStorage.getItem(T.KEY); localStorage.setItem(T.KEY, JSON.stringify(T.fromStart('photo'))); return [T.KEY, v]; });
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf); await B.quiet(400, 5000);
            for (const g of ['symmetric', 'square']) { const d = await ouvrir(g); bon(d, g + ' avec photo'); assert.ok(Math.max(...d.cases.map(c => c.haut)) > 100, 'les cases sont bien les grandes'); }
            await p.evaluate(([k, v]) => { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); }, avant); await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf); await B.quiet(400, 5000);
        });
        await t('génogramme : un carré, un rond, et un losange dont le nom et les dates ne se chevauchent pas', async () => {
            B.sql("UPDATE persons SET gender = 'unknown' WHERE first_name IN ('Simone', 'Suzanne')");
            const d = await ouvrir('genogram'); bon(d, 'génogramme');
            const f = await p.evaluate(() => ['male', 'female', 'unknown'].map(g => { const c = document.querySelector(`.genogram .diagram-person.gender-${g}`), s = getComputedStyle(c), a = getComputedStyle(c, '::after'); return {rond: parseFloat(s.borderRadius) >= 50 || s.borderRadius === '50%', losange: a.content !== 'none' && /matrix\(0\.7/.test(a.transform), large: c.offsetWidth, haut: c.offsetHeight}; }));
            assert.deepEqual(f.map(x => [x.rond, x.losange]), [[false, false], [true, false], [false, true]]); assert.equal(f[1].large, f[1].haut, 'le rond est rond'); assert.equal(f[2].large, f[2].haut, 'le losange est droit');
            B.sql("UPDATE persons SET gender = 'female' WHERE first_name IN ('Simone', 'Suzanne')");
        });
        await t('le fichier d’un génogramme : la légende, toutes les personnes, et les photos dedans', async () => {
            await ouvrir('genogram'); await p.locator('[data-graph-export="dialog"]').first().click(); await p.locator('dialog.ui-export[open] .ui-export-fmt[data-fmt="svg"]').click();
            const [d] = await Promise.all([p.waitForEvent('download'), p.locator('dialog.ui-export[open] [data-ui-go]').click()]), svg = require('fs').readFileSync(await d.path(), 'utf8'), images = svg.match(/<img\b[^>]*>/g) || [];
            assert.ok(/class="genogram-legend"/.test(svg), 'la légende'); assert.ok((svg.match(/<button[^>]*data-tree-person/g) || []).length >= 9, 'les personnes');
            assert.ok(images.length >= 1, 'une photo'); assert.deepEqual(images.filter(x => !/src="data:image\//.test(x)).map(x => x.slice(0, 120)), [], 'aucune photo ne dépend de l’app ouverte');
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(x => x.close()));
        });
        await t('thème sombre : plus de grand fond clair derrière les cases', async () => {
            await theme({preset: 'dark'});
            for (const g of CINQ) { const d = await ouvrir(g); bon(d, g + ' sombre'); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.special-diagram')).backgroundColor), 'rgba(0, 0, 0, 0)', g); }
            await theme({preset: 'default'});
        });
        await t('distribution : le titre n’est pas collé au bord du cadre', async () => {
            await p.evaluate(() => { LCNDA_APP.state.graphMode = 'distribution'; LCNDA_APP.setModule('graphiques'); }); await p.waitForSelector('.distribution-diagram header h2'); await B.quiet(500, 5000);
            const m = await p.evaluate(() => Math.round(document.querySelector('.distribution-diagram header h2').getBoundingClientRect().left - document.querySelector('#workspace .tree-stage').getBoundingClientRect().left)); assert.ok(m >= 12, `${m} points à gauche du titre`);
        });
        await t('prénom et saint du jour : les tableaux tiennent dans leur cadre à 1 280 et 1 000 points', async () => {
            const S = await R.screens(B); await R.show(B, S.find(x => (x.id || x.hash) === 'graphiques/stats:saint_names')); await p.waitForSelector('.saint-stats-table'); await B.quiet(400, 5000);
            for (const w of [1280, 1000]) { await p.setViewportSize({width: w, height: 860}); await p.waitForTimeout(300); assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.saint-stats-table')].map(x => [x.getBoundingClientRect(), x.closest('.maintenance-panel').getBoundingClientRect()]).filter(([a, b]) => a.right > b.right - 8).map(([a, b]) => Math.round(a.right - b.right))), [], `${w} points`); }
        });
        await t('une petite fenêtre (1 000 points) : types d’événements, notifications et actes à demander restent dans leur cadre', async () => {
            await p.setViewportSize({width: 1000, height: 860}); const S = await R.screens(B);
            for (const e of ['maintenance/event_types', 'maintenance/look_msgs', 'listes/courriers']) {
                await R.show(B, S.find(x => (x.id || x.hash) === e)); await p.waitForSelector('#workspace .maintenance-panel', {state: 'attached'}); await B.quiet(400, 5000);
                const dehors = await p.evaluate(() => [...document.querySelectorAll('#workspace .maintenance-panel :is(button, input, select, label, table)')].filter(x => x.checkVisibility()).map(x => [x, Math.round(x.getBoundingClientRect().right - x.closest('.maintenance-panel').getBoundingClientRect().right)]).filter(([, n]) => n > 1).map(([x, n]) => `${x.tagName} « ${x.textContent.trim().slice(0, 30)} » ${n}`));
                assert.deepEqual(dehors.slice(0, 5), [], e);
            }
        });
        await t('un bloc « Événements » étroit (un animal) : ses boutons ne débordent pas sur le bloc voisin', async () => {
            const animal = Number(B.sql('SELECT person_id FROM pets ORDER BY person_id LIMIT 1')[0][0]);
            for (const w of [1280, 1000]) { await p.setViewportSize({width: w, height: 860}); await p.evaluate(id => LCNDA_APP.openPersonById(id), animal); await p.waitForFunction(id => LCNDA_APP.state.currentPerson?.person?.id === id, animal); await p.evaluate(() => window.LCNDA_SHEET_LAZY?.showAll?.()); await p.waitForSelector('[data-pblock="events"] .event-row .icon-action', {state: 'attached'}); await B.quiet(400, 5000);
                assert.deepEqual(await p.evaluate(() => { const b = document.querySelector('[data-pblock="events"]').getBoundingClientRect(); return [...document.querySelectorAll('[data-pblock="events"] .event-row *')].map(x => Math.round(x.getBoundingClientRect().right - b.right)).filter(x => x > 1); }), [], `${w} points`); }
        });
        assert.deepEqual(B.take().filter(x => /pageerror|TypeError|ReferenceError/.test(String(x.text || x))), [], 'aucune erreur dans la page');
    } finally { await B.stop(); }
    console.log(rates ? `✗ ${rates} en échec` : 'Tout est bon.'); process.exit(rates ? 1 : 0);
})().catch(e => { console.error(String(e?.stack || e).slice(0, 900)); process.exit(1); });
