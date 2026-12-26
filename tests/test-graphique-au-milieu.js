/* 🌳 Un graphique s'ouvre au milieu de son cadre, avec la famille d'exemple (lib/exemple.php).
 * Avant : la barre du haut se complétait après le calcul et la marge du cadre n'était pas comptée → tout s'ouvrait 100 px trop bas,
 * l'éventail était coupé en bas avec du vide au-dessus, et même un petit arbre avait deux barres de défilement pour rien.
 * Ce que ces essais gardent :
 *   1. un dessin qui tient dans le cadre est au milieu et ne défile dans aucun sens ;
 *   2. un éventail trop grand s'ouvre sur la personne de départ, un arbre trop grand par le haut ;
 *   3. une fenêtre qui change de taille recale le dessin ; un dessin que l'on a déplacé garde son milieu ;
 *   4. la molette zoome autour de la souris : la case qui est dessous y reste ;
 *   5. dans un couple, le lien de parenté est écrit à la même taille sur les deux cases.
 * node tests/test-graphique-au-milieu.js */
'use strict';
const assert = require('node:assert/strict');
const R = require('./robot-maladroit.js');
const SEED = "require_once APP_ROOT . '/lib/exemple.php'; if ((int) $pdo->query('SELECT count(*) FROM persons')->fetchColumn() === 0) { exemple_build($pdo, MEDIA_DIR); }";
let ok = 0, ko = 0;
const t = async (nom, f) => { try { await f(); ok++; console.log('  ✓ ' + nom); } catch (e) { ko++; console.log('  ✗ ' + nom + '\n      ' + String(e.message).split('\n').slice(0, 6).join('\n      ')); } };

(async () => {
    const B = await R.start({base: 'vide', w: 1600, h: 1034, seed: SEED}), p = B.page;
    try {
        await p.evaluate(() => localStorage.setItem('lcnda-offsite-warned', new Date().toISOString().slice(0, 10)));
        const id = async w => Number((await B.sql(`SELECT id FROM persons WHERE ${w} ORDER BY id LIMIT 1`))[0][0]);
        const jean = await id("first_name='Jean' AND last_name='Lavaudrin'"), francois = await id("first_name='François' AND last_name='Lavaudrin'");
        const mesure = () => p.evaluate(() => {
            const s = document.querySelector('#workspace .tree-stage'), r = s.getBoundingClientRect(), e = [...s.querySelectorAll('.tree-card, .fan-wedge, .fan-center-label')].map(x => x.getBoundingClientRect()).filter(x => x.width);
            const h = Math.min(...e.map(x => x.top)), b = Math.max(...e.map(x => x.bottom)), g = Math.min(...e.map(x => x.left)), d = Math.max(...e.map(x => x.right)), c = s.querySelector('.fan-center-label')?.getBoundingClientRect();
            return {haut: h - r.top, bas: r.top + s.clientHeight - b, gauche: g - r.left, droite: r.left + s.clientWidth - d, defileV: s.scrollHeight - s.clientHeight, defileH: s.scrollWidth - s.clientWidth, scrollTop: s.scrollTop,
                centre: c && {x: (c.left + c.right) / 2 - r.left - s.clientWidth / 2, y: (c.top + c.bottom) / 2 - r.top - s.clientHeight / 2}};
        });
        /** attend que le dessin ne bouge plus (la barre du haut et les liens de parenté arrivent après coup) */
        const pose = async () => { let avant = ''; for (let i = 0; i < 40; i++) { const m = JSON.stringify(await mesure()); if (m === avant && i > 3) return JSON.parse(m); avant = m; await p.waitForTimeout(150); } return JSON.parse(avant); };
        const ouvre = async (mode, qui, profondeur, zoom) => {
            await p.evaluate(o => { Object.assign(window.LCNDA_APP.state, o); return window.LCNDA_APP.setModule('graphiques'); }, {currentPersonId: qui, graphMode: mode, graphTab: 'types', graphDepth: profondeur, graphZoom: zoom});
            await p.waitForSelector('#workspace .tree-stage .tree-card, #workspace .tree-stage .fan-wedge', {state: 'attached'}); await B.quiet(500); return pose();
        };
        await t('un dessin qui tient dans le cadre est au milieu, sans barre de défilement', async () => {
            for (const [mode, qui, profondeur, ecart] of [['fan', jean, 3, 6], ['ancestors', jean, 2, 60], ['ancestors', jean, 3, 60], ['descendants', francois, 3, 60]]) {
                const m = await ouvre(mode, qui, profondeur, .7), nom = `${mode} ${profondeur} : ${JSON.stringify(m)}`;
                assert.ok(m.haut > 0 && m.bas > 0 && m.gauche > 0 && m.droite > 0, 'entier — ' + nom);
                assert.ok(Math.abs(m.haut - m.bas) <= ecart, 'au milieu de haut en bas — ' + nom); assert.ok(Math.abs(m.gauche - m.droite) <= ecart, 'au milieu de gauche à droite — ' + nom);
                assert.ok(m.defileV <= 1 && m.defileH <= 1, 'rien à faire défiler — ' + nom);
            }
        });
        await t('un éventail trop grand s’ouvre sur la personne de départ ; un arbre trop grand par le haut', async () => {
            const f = await ouvre('fan', jean, 5, 1); assert.ok(f.defileV > 40, 'cet éventail doit dépasser : ' + JSON.stringify(f));
            assert.ok(Math.abs(f.centre.x) <= 4 && Math.abs(f.centre.y) <= 4, JSON.stringify(f.centre));
            const a = await ouvre('ancestors', jean, 4, 1.3); assert.ok(a.defileV > 40, JSON.stringify(a)); assert.equal(a.scrollTop, 0); assert.ok(a.haut > 0, 'la première case se voit : ' + JSON.stringify(a));
        });
        await t('la fenêtre change de taille : le dessin est recalé ; déplacé à la main, il garde son milieu', async () => {
            await ouvre('fan', jean, 5, 1.5); await p.setViewportSize({width: 1360, height: 860}); let m = await pose();
            assert.ok(Math.abs(m.centre.x) <= 4 && Math.abs(m.centre.y) <= 4, 'plus petite : ' + JSON.stringify(m));
            await p.evaluate(() => { const s = document.querySelector('#workspace .tree-stage'); s.scrollLeft += 90; s.scrollTop -= 70; }); const avant = (await pose()).centre;
            await p.setViewportSize({width: 1600, height: 1034}); m = await pose();
            assert.ok(Math.abs(m.centre.x - avant.x) <= 8 && Math.abs(m.centre.y - avant.y) <= 8, `déplacé de ${JSON.stringify(avant)}, retrouvé à ${JSON.stringify(m.centre)}`);
        });
        await t('la molette zoome autour de la souris', async () => {
            await ouvre('ancestors', jean, 4, 1);
            const case1 = () => p.evaluate(() => { const c = [...document.querySelectorAll('#workspace .tree-stage .tree-card')].map(e => e.getBoundingClientRect()).filter(r => r.top > 420 && r.bottom < 900 && r.left > 700 && r.right < 1500)[0]; return c && {x: c.left, y: c.top, w: c.width, h: c.height}; });
            const a = await case1(); assert.ok(a, 'une case bien dans le cadre'); await p.mouse.move(a.x + 3, a.y + 3);
            const sous = () => p.evaluate(([x, y]) => { const r = document.elementFromPoint(x, y)?.closest('.tree-card')?.getBoundingClientRect(); return r && {x: r.left, y: r.top}; }, [a.x + 3, a.y + 3]);
            for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, -100); await p.waitForTimeout(120); }
            const b = await sous(); assert.ok(b, 'la case n’est plus sous la souris'); assert.ok(Math.abs(b.x - a.x) <= 8 && Math.abs(b.y - a.y) <= 8, `${JSON.stringify(a)} → ${JSON.stringify(b)}`);
        });
        await t('un couple : le lien de parenté est écrit à la même taille sur les deux cases', async () => {
            await ouvre('descendants', francois, 4, 1);
            const l = await p.evaluate(() => ['.tree-partner-card', '.tree-card:not(.tree-partner-card)'].map(s => [...new Set([...document.querySelectorAll(`#workspace ${s} .pa-kin`)].map(e => getComputedStyle(e).fontSize))].join(' ')));
            assert.ok(l[0] && l[1], 'liens de parenté absents : ' + JSON.stringify(l)); assert.equal(l[0], l[1]);
        });
        await t('aucune erreur dans la page', async () => assert.deepEqual(B.take().filter(x => !/agent-proxy|openstreetmap/.test(String(x))), []));
    } finally { await B.stop(); }
    console.log(ko ? `${ok} ✓ · ${ko} ✗` : `${ok} ✓ — tout est bon`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
