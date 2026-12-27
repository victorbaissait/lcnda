/** 🌗 L'ombre à soi : le sens (9 cases), la distance, le flou, la couleur… de la colonne de gauche (Réglages → Menus et colonne → Colonne) et des fiches
 *  (Fiches personnes et animaux → Style des fiches) ; le même réglage que la fenêtre des cadres (heritage-cadres.js, shadowPanel).
 *  node tests/test-ombre-sens.js   (OS_SHOTS=<dossier> : garde les images) */
'use strict';
const assert = require('assert'), path = require('path'), R = require('./robot-maladroit.js');
let ok = 0, ko = 0; const T = async (n, f) => { try { await f(); ok++; console.log('  ✓ ' + n); } catch (e) { ko++; console.log('  ✗ ' + n + '\n      ' + String(e && e.message || e).split('\n').slice(0, 6).join('\n      ')); } };
const shots = process.env.OS_SHOTS || '';
(async () => {
    const B = await R.start({base: 'famille', w: 1440, h: 900}), p = B.page, err = []; p.on('pageerror', e => err.push(String(e).slice(0, 200)));
    const col = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-left-column') || 'null')), a1 = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-designs') || 'null')?.a1 || null);
    const cote = () => p.evaluate(() => { const s = document.getElementById('sidebar'), b = s.querySelector('.side-menu-item:not(.is-active)'); return {attr: s.getAttribute('data-lc-sh'), v: s.style.getPropertyValue('--lc-sh-m'), vu: b ? getComputedStyle(b).boxShadow : ''}; });
    const colonne = async () => { await p.evaluate(() => { location.hash = '#maintenance/nav_menus'; }); await p.locator('#lck-c-shp [data-cadre-sens]').first().waitFor({state: 'attached'}); await B.quiet(300).catch(() => {}); await p.evaluate(() => [...document.querySelectorAll('#workspace .reg-a-tabs [data-reg-a-tab]')].find(b => /Colonne/.test(b.textContent))?.click()); await p.locator('#lck-c-shp [data-cadre-sens]').first().waitFor(); };
    const sens = (zone, x, y) => p.locator(`${zone} [data-cadre-sens="0"][data-x="${x}"][data-y="${y}"]`);
    await colonne();
    await T('colonne : neuf choix en images ; un sens d’un clic, la même distance, et la colonne prend vraiment l’ombre', async () => {
        assert.strictEqual(await p.locator('#lck-c-sh [data-lck-sh]').count(), 9); assert.strictEqual(await col(), null);
        for (const [x, y] of [[-1, 1], [1, -1], [0, -1], [-1, 0]]) { await sens('#lck-c-shp', x, y).click(); const c = await col(); assert.strictEqual(c.sh, 'perso'); assert.deepStrictEqual([c.shp[0].x, c.shp[0].y], [x * 4, y * 4]); assert.strictEqual(await sens('#lck-c-shp', x, y).getAttribute('aria-pressed'), 'true'); assert.strictEqual(await p.evaluate(() => `${document.activeElement?.dataset.x},${document.activeElement?.dataset.y}`), `${x},${y}`, 'le clavier reste sur la flèche'); }
        const c = await cote(); assert.strictEqual(c.attr, 'douces'); assert.match(c.v, /^-4px 0px 0px 0px /); assert.match(c.vu, /-4px 0px 0px 0px/);
        assert.strictEqual(await p.locator('#lck-c-sh .is-active').getAttribute('data-lck-sh'), 'perso');
    });
    await T('distance, flou et couleur ; X et Y suivent la distance ; « tout autour » se voit même sans flou', async () => {
        await sens('#lck-c-shp', 1, 1).click(); const n = p.locator('#lck-c-shp input[type=number][data-cadre-dist]'); await n.fill('11'); await n.press('Tab'); let c = await col(); assert.deepStrictEqual([c.shp[0].x, c.shp[0].y], [11, 11]);
        await p.locator('#lck-c-shp summary').first().click(); assert.strictEqual(await p.locator('#lck-c-shp input[type=number][data-cadre-num="sh.0.x"]').inputValue(), '11');
        const b = p.locator('#lck-c-shp input[type=number][data-cadre-num="sh.0.b"]'); await b.fill('14'); await b.press('Tab'); await p.locator('#lck-c-shp [data-cadre-set="sh.0.c"][data-v="rouge"]').click(); c = await col(); assert.strictEqual(c.shp[0].b, 14); assert.strictEqual(c.shp[0].c, 'rouge');
        assert.ok(await p.locator('#lck-c-shp details').first().evaluate(d => d.open), 'les réglages avancés restent ouverts'); if (shots) await p.screenshot({path: path.join(shots, 'colonne-1440.png')});
        await b.fill('0'); await b.press('Tab'); await sens('#lck-c-shp', 0, 0).click(); c = await col(); assert.deepStrictEqual([c.shp[0].x, c.shp[0].y], [0, 0]); assert.ok(c.shp[0].s > 0, 'une étendue, sinon rien ne se verrait');
    });
    await T('une ombre prête, « Aucune ombre » (le réglage disparaît), ↶ Annuler remet, et tout est encore là après un rechargement', async () => {
        await p.locator('[data-lck-sh="creusee"]').click(); let c = await col(); assert.strictEqual(c.shp[0].i, true); assert.match((await cote()).vu, /inset/); assert.strictEqual(await p.locator('#lck-c-sh .is-active').getAttribute('data-lck-sh'), 'creusee');
        await p.locator('.toast-region .ui-toast', {hasText: 'Creusée'}).first().waitFor(); // deux gestes en moins de 0,35 s n'en font qu'un pour « ↶ Annuler » (app-pages.js) : le robot attend, comme quelqu'un
        await p.locator('[data-lck-sh="aucune"]').click(); c = await col(); assert.strictEqual(c.sh, 'aucune'); assert.strictEqual(await p.locator('#lck-c-shp').isVisible(), false); assert.strictEqual((await cote()).vu, 'none');
        const u = p.locator('.toast-region .ui-toast', {hasText: 'Aucune ombre'}).locator('.ui-toast-btn').last(); /* le ↶ de « Aucune ombre », pas celui du choix d'avant */ await u.waitFor(); await u.click(); for (let i = 0; i < 30 && (await col())?.sh !== 'perso'; i++) await p.waitForTimeout(150); assert.strictEqual((await col()).shp[0].i, true, 'l’ombre creusée est revenue');
        await p.reload(); await p.locator('#sidebar-content .side-menu-item').first().waitFor(); await B.quiet(300).catch(() => {}); assert.match((await cote()).vu, /inset/);
    });
    await T('une valeur abîmée ou piégée : jamais écrite telle quelle, la colonne reste comme avant', async () => {
        for (const shp of ['x', [{x: '9px;background:url(//ailleurs)', y: 1}], [{c: 'red;} body{display:none', x: 5, y: 5}], []]) { await p.evaluate(v => { localStorage.setItem('genealogie-left-column', JSON.stringify({mode: 'avant', sh: 'perso', shp: v})); window.LCNDA_COLUMN.apply(); }, shp); const c = await cote(); assert.doesNotMatch(c.v, /url|display|;/); }
        await p.evaluate(() => { localStorage.removeItem('genealogie-left-column'); window.LCNDA_COLUMN.apply(); }); const c = await cote(); assert.strictEqual(c.attr, null); assert.strictEqual(c.v, '');
    });
    await T('les fiches : « La mienne » ouvre le même réglage ; la fiche ouverte prend l’ombre, le clavier garde sa place', async () => {
        await p.evaluate(() => { location.hash = '#maintenance/design_sheets'; }); const s = p.locator('#lcd-a1-emb select[data-lcd-k="sh"]'); await s.waitFor(); await B.quiet(300).catch(() => {}); assert.strictEqual(await p.locator('#lcd-a1-emb [data-cadre-sens]').count(), 0, 'rien de plus tant qu’on garde les ombres de départ');
        await s.selectOption('perso'); await sens('#lcd-a1-emb', 0, -1).click(); assert.deepStrictEqual((await a1()).shp.map(h => [h.x, h.y]), [[0, -4]]); assert.strictEqual(await p.evaluate(() => `${document.activeElement?.dataset.x},${document.activeElement?.dataset.y}`), '0,-1');
        const d = p.locator('#lcd-a1-emb input[type=number][data-cadre-dist]'); await d.fill('7'); await d.press('Tab'); assert.deepStrictEqual((await a1()).shp.map(h => [h.x, h.y]), [[0, -7]]); if (shots) { await p.locator('#lcd-a1-emb [data-lcd-slot="shp"]').scrollIntoViewIfNeeded(); await p.screenshot({path: path.join(shots, 'fiches-1440.png')}); }
        await p.evaluate(() => { location.hash = '#personnes/1'; }); const f = p.locator('#workspace .person-page').first(); await f.waitFor(); for (let i = 0; i < 30 && !(await f.getAttribute('data-lc-sh')); i++) await p.waitForTimeout(150);
        assert.match(await f.evaluate(e => e.style.getPropertyValue('--lc-sh-l')), /^0px -7px /); assert.ok(await f.evaluate(e => [...e.querySelectorAll('*')].some(x => / 0px -7px 0px 0px/.test(' ' + getComputedStyle(x).boxShadow))), 'un bloc de la fiche a l’ombre'); if (shots) await p.screenshot({path: path.join(shots, 'fiche-1440.png')});
        await p.evaluate(() => { localStorage.removeItem('genealogie-designs'); window.LCNDA_DESIGNS.apply(); });
    });
    await T('la fenêtre des cadres (partout ailleurs) a le même choix du sens', async () => {
        await p.evaluate(() => { window.LCNDA_EXT.cadres.editor(document.querySelector('.topbar button'), {sh: [{x: 6, y: 6, b: 0, s: 0, c: 'bleu', o: 28}]}, st => { window.__st = st; }, {title: 'Essai'}); }); await sens('.cadre-pop', -1, -1).click(); assert.deepStrictEqual(await p.evaluate(() => [window.__st.sh[0].x, window.__st.sh[0].y]), [-6, -6]); if (shots) await p.screenshot({path: path.join(shots, 'fenetre-1440.png')});
        await p.keyboard.press('Escape');
    });
    await T('sur un téléphone en thème sombre, rien ne dépasse', async () => {
        await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await colonne(); await p.locator('#lck-c-shp summary').first().click(); await sens('#lck-c-shp', -1, 1).click();
        assert.deepStrictEqual(await p.evaluate(() => { const c = document.getElementById('lc-colonne'), f = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > f.right + 1 || r.left < f.left - 1); }).map(e => e.className || e.tagName).slice(0, 5); }), []); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (shots) { await p.locator('#lck-c-shp').scrollIntoViewIfNeeded(); await p.screenshot({path: path.join(shots, 'colonne-390.png')}); }
    });
    await T('aucune erreur dans la page', async () => { assert.deepStrictEqual(err, []); });
    await B.stop(); console.log(`\n${ok} réussis, ${ko} en échec`); process.exit(ko ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
