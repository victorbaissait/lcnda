#!/usr/bin/env node
/* ⊞ Comparer : la planche de cartes qui bougent ensemble (assets/js/heritage-cartes-comparer.js ; maquette docs/design/cartes-comparer.html).
 *  1) Node : le nettoyage des réglages (le même côté serveur pour Mes cartes : mcp_clean_planche) ;
 *  2) le navigateur : ouverte depuis la Carte, 2 / 3 / 4 / 6 cases, déplacement et zoom liés (et pas liés), seulement le déplacement,
 *     la croix du curseur dans toutes les cases, les dispositions (grande carte, rideau = « ⇆ Comparer deux époques » repris),
 *     titres modifiables, réglages gardés (ce navigateur ; Mes cartes : avec la carte), ⤓ Exporter ;
 *     ouverte aussi depuis Mes cartes, une petite carte (fiche d'un lieu / météo : le fond seulement), le suivi des animaux, la Carte à dessiner,
 *     une carte des Graphiques, la fiche d'une personne, les petites cartes par période, le ⋯ d'un widget carte ;
 *     consultation (le propriétaire cache les vivants) : aucune personne vivante, rien d'enregistré ; 390 px en sombre sans débordement ;
 *     aucune erreur JavaScript.
 *   flock /tmp/…/browser2.lock node tests/test-cartes-comparer.js
 * Noms inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE. */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const {spawnSync} = require('child_process');
const root = path.join(__dirname, '..');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n   ' + (e && e.stack || e).toString().split('\n').slice(0, 5).join('\n   ')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
    /* ═════════ 1) Node : les réglages propres ═════════ */
    const C = require(path.join(root, 'assets/js/app-cartes-perso-core.js'));
    await t('réglages : nombre de cases, liaison, disposition et variantes nettoyés (comme le serveur)', () => {
        const p = C.cleanPlanche({n: 5, link: 'tout', layout: 'rideau', big: 9, cells: [{v: 'p:c18', title: 'Le XVIIIᵉ\u0007'}, {v: '<script>', title: 3}, ...Array(9).fill({v: 'all'})]});
        assert.deepStrictEqual([p.n, p.link, p.layout, p.big, p.cells.length], [2, 'all', 'rideau', 5, 6]);
        assert.deepStrictEqual(p.cells[0], {v: 'p:c18', title: 'Le XVIIIᵉ'}); assert.strictEqual(p.cells[1].v, ''); assert.strictEqual(p.cells[1].title, '3');
        const d = C.cleanDef({layers: [], planche: {n: 4, link: 'pan', layout: 'big', cells: []}});
        assert.deepStrictEqual(d.planche, {n: 4, link: 'pan', layout: 'big', big: 0, cells: []});
        assert.strictEqual('planche' in C.cleanDef({layers: []}), false, 'pas de planche : rien d’ajouté');
    });
    await t('serveur : mcp_clean_def garde la planche, propre', () => {
        const {findPhp, phpRuntimeArgs, devBundledPhp} = require(path.join(root, 'electron/php-server.js'));
        const phpPath = findPhp([devBundledPhp()]) || 'php';
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/cartes_perso.php'; echo json_encode(mcp_clean_def(['layers' => [], 'planche' => ['n' => 6, 'link' => 'x', 'layout' => 'big', 'big' => 3, 'cells' => [['v' => 'b:father', 'title' => 'Père'], ['v' => 'a b']]]])['planche']);`], {cwd: root, encoding: 'utf8'});
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        assert.deepStrictEqual(JSON.parse(r.stdout), {n: 6, link: 'all', layout: 'big', big: 3, cells: [{v: 'b:father', title: 'Père'}, {v: '', title: ''}]});
    });

    /* ═════════ 2) le navigateur ═════════ */
    const {start} = require(path.join(root, 'tests/prendre-depuis-seed.js'));
    const B = await start();
    const {page, ctx, api} = B;
    const jsErrs = [];
    page.on('pageerror', e => jsErrs.push(e.message));
    page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) jsErrs.push(m.text()); });
    // pas de réseau ici : les tuiles reçoivent une petite image fabriquée (et on compte les demandes vers l'extérieur)
    const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
    const outside = [];
    await ctx.route(u => !/^http:\/\/127\.0\.0\.1/.test(String(u)), r => { outside.push(r.request().url()); return r.fulfill({status: 200, contentType: 'image/png', body: PNG, headers: {'access-control-allow-origin': '*'}}); });
    await page.evaluate(() => { try { localStorage.setItem('genealogie-design', JSON.stringify({...window.LCNDA_APP.readDesignSettings(), mapBackground: 'osmfr'})); } catch (_) {} });

    const dlg = 'dialog.mpl-dlg[open]';
    const closeAll = () => page.evaluate(() => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); });
    const views = () => page.evaluate(() => window.LCNDA_EXT.mapPlanche.current().views());
    const cells = () => page.$$eval(`${dlg} .mpl-cell`, e => e.length);
    const waitDrawn = (n = 1) => page.waitForFunction(n => { const c = [...document.querySelectorAll('dialog.mpl-dlg[open] .mpl-cell')]; return c.length && c.slice(0, n).every(x => x.querySelector('.mpl-wait')?.hasAttribute('hidden')); }, n, {timeout: 20000});
    /** glisse la carte de la case i de (dx, dy) pixels */
    const drag = async (i, dx, dy) => {
        const b = await page.$eval(`${dlg} .mpl-cell[data-mpl-cell="${i}"] .mpl-map`, e => { const r = e.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; });
        await page.mouse.move(b.x, b.y); await page.mouse.down(); await page.mouse.move(b.x + dx / 2, b.y + dy / 2, {steps: 3}); await page.mouse.move(b.x + dx, b.y + dy, {steps: 3}); await page.mouse.up(); await sleep(120);
    };
    const near = (a, b, eps = 1e-6) => Math.abs(a - b) < eps;

    const openFromCarte = async () => {
        await closeAll(); await B.go('carte', {mapMode: 'standard'});
        await page.waitForSelector('.map-layout [data-mpl-carte]', {timeout: 30000});
        await page.click('.map-layout [data-mpl-carte]');
        await page.waitForSelector(dlg, {timeout: 20000}); await waitDrawn(2);
    };

    await t('🗺 la Carte : « ⊞ Comparer » ouvre une planche de 2 cartes vivantes (points, tuiles, légende commune)', async () => {
        await page.evaluate(() => { try { Object.keys(localStorage).filter(k => k.startsWith('lcnda-map-planche')).forEach(k => localStorage.removeItem(k)); } catch (_) {} });
        await openFromCarte();
        assert.strictEqual(await cells(), 2);
        const info = await page.evaluate(() => { const d = document.querySelector('dialog.mpl-dlg[open]'); return {
            title: d.querySelector('.eyebrow').textContent, circles: [...d.querySelectorAll('.mpl-cell')].map(c => c.querySelectorAll('svg.mpl-svg circle').length),
            tiles: d.querySelectorAll('.mpl-cell img.map-tile').length, groups: [...d.querySelector('.mpl-cell select').querySelectorAll('optgroup')].map(g => g.label),
            vals: [...d.querySelectorAll('.mpl-cell select')].map(s => s.value), legend: d.querySelector('[data-mpl-legend]').textContent,
            link: d.querySelector('[data-mpl-link]').checked, adv: !!d.querySelector('details.mpl-det .mpl-pc') }; });
        assert.ok(/COMPARER/.test(info.title), info.title);
        assert.ok(info.circles.some(n => n > 0), 'des points : ' + info.circles);
        assert.ok(info.tiles > 0, 'les tuiles du fond');
        for (const g of ['La période', 'Le fond', 'La branche', 'Ce qu’on montre']) assert.ok(info.groups.some(x => x.includes(g)), g + ' dans ' + info.groups.join(' | '));
        assert.ok(info.vals.every(v => /^p:/.test(v)) && info.vals[0] !== info.vals[1], 'deux périodes différentes d’office : ' + info.vals);
        assert.ok(/même échelle/.test(info.legend) && /OpenStreetMap/.test(info.legend), info.legend);
        assert.ok(info.link, '🔗 Bouger ensemble coché d’office'); assert.ok(info.adv, '✓ · ✗ dans les réglages');
    });
    await t('cases : 3, 4 et 6, puis 2 (le choix reste dans ce navigateur)', async () => {
        for (const n of [3, 4, 6, 2]) {
            await page.selectOption(`${dlg} [data-mpl-n]`, String(n)); await waitDrawn(n);
            assert.strictEqual(await cells(), n, n + ' cases');
            if (n === 6) {
                const vals = await page.$$eval(`${dlg} .mpl-cell select[data-mpl-v]`, e => e.map(x => x.value));
                assert.strictEqual(new Set(vals).size, 6, 'six variantes différentes : ' + vals);
                const cols = await page.$eval(`${dlg} .mpl-board`, e => getComputedStyle(e).gridTemplateColumns.split(' ').length); assert.strictEqual(cols, 3, '6 cases : 3 colonnes');
            }
        }
        await sleep(400);
        const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lcnda-map-planche:carte')));
        assert.strictEqual(saved.n, 2); assert.strictEqual(saved.cells.length, 6);
    });
    await t('🔗 bouger ensemble : on glisse une case, les autres suivent ; ＋ zoome toutes les cases', async () => {
        await page.selectOption(`${dlg} [data-mpl-n]`, '3'); await waitDrawn(3);
        const v0 = await views();
        await drag(1, 120, 60); const v1 = await views();
        assert.ok(!near(v1[1].lon, v0[1].lon, 1e-4), 'la case glissée a bougé');
        for (const i of [0, 2]) assert.ok(near(v1[i].lon, v1[1].lon) && near(v1[i].lat, v1[1].lat) && v1[i].z === v1[1].z, `case ${i} suit`);
        const tr = await page.$$eval(`${dlg} .mpl-cell .mpl-tiles img`, e => e.length); assert.ok(tr > 0);
        await page.click(`${dlg} [data-mpl-zoom="1"]`); await sleep(150); const v2 = await views();
        assert.ok(v2.slice(0, 3).every(v => v.z === v1[1].z + 1), 'zoom partout : ' + v2.slice(0, 3).map(v => v.z));
        // la molette sur une case : le même zoom partout
        const b = await page.$eval(`${dlg} .mpl-cell[data-mpl-cell="2"] .mpl-map`, e => { const r = e.getBoundingClientRect(); return {x: r.x + r.width / 3, y: r.y + r.height / 3}; });
        await page.mouse.move(b.x, b.y); await page.mouse.wheel(0, 200); await sleep(200); const v3 = await views();
        assert.ok(v3.slice(0, 3).every(v => v.z === v2[0].z - 1 && near(v.lat, v3[0].lat)), 'molette : ' + JSON.stringify(v3.slice(0, 3)));
    });
    await t('✚ le curseur : une petite croix au même endroit dans toutes les cases', async () => {
        const b = await page.$eval(`${dlg} .mpl-cell[data-mpl-cell="0"] .mpl-map`, e => { const r = e.getBoundingClientRect(); return {x: r.x + r.width * .3, y: r.y + r.height * .6}; });
        await page.mouse.move(b.x, b.y); await sleep(80);
        const d = await page.$$eval(`${dlg} .mpl-cell .mpl-cross`, e => e.map(x => x.getAttribute('d')));
        assert.strictEqual(d.length, 3); assert.ok(d.every(x => /^M[\d.-]+ [\d.-]+H/.test(x)), d.join(' | '));
        const num = x => x.match(/-?[\d.]+/g).map(Number), [a0, a1, a2] = d.map(num);
        assert.ok(a0.every((v, k) => Math.abs(v - a1[k]) <= 1.5 && Math.abs(v - a2[k]) <= 1.5), 'même endroit dans les cases liées (même cadrage) : ' + d.join(' | '));
    });
    await t('rien de lié : une case bouge seule ; seulement le déplacement : chacune garde son zoom', async () => {
        await page.click(`${dlg} details.mpl-det:not([data-mpl-laydet]) > summary`);
        await page.check(`${dlg} input[name="mpl-lnk"][value="none"]`); await sleep(100);
        assert.strictEqual(await page.$eval(`${dlg} [data-mpl-link]`, e => e.checked), false, 'la case 🔗 suit');
        const v0 = await views(); await drag(0, -150, 40); const v1 = await views();
        assert.ok(!near(v1[0].lon, v0[0].lon, 1e-4), 'la case 0 a bougé');
        assert.ok(near(v1[1].lon, v0[1].lon) && near(v1[2].lat, v0[2].lat), 'les autres n’ont pas bougé');
        await page.check(`${dlg} input[name="mpl-lnk"][value="pan"]`); await sleep(100);
        await page.click(`${dlg} .mpl-cell[data-mpl-cell="1"] .mpl-ft .mpl-n`); // la case 1 devient la case choisie (＋ － agissent sur elle)
        assert.ok(await page.$eval(`${dlg} .mpl-cell[data-mpl-cell="1"]`, e => e.classList.contains('is-sel')));
        const z0 = (await views()).map(v => v.z);
        await page.click(`${dlg} [data-mpl-zoom="1"]`); await sleep(120); const v2 = await views();
        assert.strictEqual(v2[1].z, z0[1] + 1, 'la case choisie zoome'); assert.strictEqual(v2[0].z, z0[0], 'la case 0 garde son zoom');
        await drag(1, 80, 0); const v3 = await views();
        assert.ok(near(v3[0].lon, v3[1].lon) && near(v3[2].lon, v3[1].lon), 'le déplacement suit'); assert.strictEqual(v3[0].z, z0[0]);
        await page.check(`${dlg} input[name="mpl-lnk"][value="all"]`); await sleep(100);
        assert.strictEqual(await page.$eval(`${dlg} [data-mpl-link]`, e => e.checked), true);
    });
    await t('une variante choisie, un titre changé ; ⋯ d’une case', async () => {
        const opts = await page.$$eval(`${dlg} .mpl-cell[data-mpl-cell="0"] select option`, e => e.map(x => x.value));
        const fond = opts.find(v => v.startsWith('f:') && v !== 'f:osmfr'); assert.ok(fond, 'un autre fond : ' + opts.join(' '));
        await page.selectOption(`${dlg} .mpl-cell[data-mpl-cell="0"] select[data-mpl-v]`, fond); await waitDrawn(3);
        const src = await page.$eval(`${dlg} .mpl-cell[data-mpl-cell="0"] img.map-tile`, e => e.src); assert.ok(src.length > 10);
        await page.fill(`${dlg} [data-mpl-title="2"]`, 'Côté VALOMBRE'); await sleep(400);
        const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('lcnda-map-planche:carte')));
        assert.strictEqual(saved.cells[2].title, 'Côté VALOMBRE'); assert.strictEqual(saved.cells[0].v, fond);
        await page.click(`${dlg} [data-mpl-more="2"]`); await page.waitForSelector('.ui-actmenu', {timeout: 5000});
        const items = await page.$$eval('.ui-actmenu button, .ui-actmenu [role="menuitem"]', e => e.map(x => x.textContent.trim()));
        assert.ok(items.some(x => /Renommer/.test(x)) && items.some(x => /Tout voir/.test(x)), items.join(' | '));
        await page.keyboard.press('Escape'); await page.evaluate(() => document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()));
    });
    await t('disposition : une grande carte et des petites', async () => {
        await page.click(`${dlg} details[data-mpl-laydet] > summary`);
        await page.check(`${dlg} input[name="mpl-lay"][value="big"]`); await waitDrawn(3);
        assert.ok(await page.$(`${dlg} .mpl-board.is-big .mpl-cell.is-big`), 'une case en grand');
        const w = await page.$$eval(`${dlg} .mpl-cell`, e => e.map(x => Math.round(x.getBoundingClientRect().width)));
        assert.ok(w[0] > w[1] * 1.8, 'la grande est plus large : ' + w);
    });
    await t('disposition : rideau entre deux cartes = « ⇆ Comparer deux époques » repris (trait, côte à côte, ×)', async () => {
        await page.check(`${dlg} input[name="mpl-lay"][value="rideau"]`);
        await page.waitForSelector(`${dlg} .mpl-cell.is-rid .mpl-map .cp-cmp .cp-cmp-b`, {timeout: 15000});
        assert.strictEqual(await cells(), 1); assert.strictEqual(await page.$$eval(`${dlg} .mpl-cell.is-rid select[data-mpl-v]`, e => e.length), 2, 'un menu à gauche, un à droite');
        assert.ok(await page.$(`${dlg} .cp-cmp .cp-cmp-handle`), 'le trait à glisser de mapCompare');
        assert.ok(await page.$(`${dlg} .cp-cmp .cp-cmp-b svg.mpl-svg-b`), 'les points de droite sous le rideau');
        assert.ok(await page.$eval(`${dlg} .cp-cmp-b`, e => /inset/.test(e.style.clipPath)));
        // glisser le trait
        const h = await page.$eval(`${dlg} .cp-cmp-handle`, e => { const r = e.getBoundingClientRect(); return {x: r.x + r.width / 2, y: r.y + r.height / 2}; });
        await page.mouse.move(h.x, h.y); await page.mouse.down(); await page.mouse.move(h.x - 80, h.y, {steps: 4}); await page.mouse.up();
        assert.ok((await page.evaluate(() => JSON.parse(localStorage.getItem('lcnda-map-planche-rideau')).pos)) < .5, 'trait déplacé');
        // côte à côte
        await page.click(`${dlg} .cp-cmp-bar [data-cp-cmp-mode="side"]`); await page.waitForSelector(`${dlg} .cp-cmp-half.is-b svg.mpl-svg-b`);
        await page.click(`${dlg} .cp-cmp-bar [data-cp-cmp-mode="swipe"]`); await page.waitForSelector(`${dlg} .cp-cmp-handle`);
        // le déplacement : on glisse la carte sous le rideau
        const v0 = await views(); await drag(0, 90, 0); const v1 = await views(); assert.ok(!near(v0[0].lon, v1[0].lon, 1e-4) && near(v1[1].lon, v1[0].lon));
        // × du rideau : retour à la grille
        await page.click(`${dlg} [data-cp-cmp-off]`); await page.waitForFunction(() => document.querySelector('dialog.mpl-dlg[open] .mpl-board.is-grid'));
        assert.strictEqual(await page.$eval(`${dlg} input[name="mpl-lay"][value="grid"]`, e => e.checked), true);
    });
    await t('⤓ Exporter ▾ : la fenêtre commune ; une image PNG de la planche', async () => {
        await page.click(`${dlg} [data-mpl-export]`); await page.waitForSelector('dialog[open] [data-exp-go], dialog[open].ui-export, dialog[open] .exp-formats, dialog[open] [data-exp-format]', {timeout: 8000}).catch(() => null);
        const has = await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].some(d => !d.classList.contains('mpl-dlg')));
        assert.ok(has, 'la fenêtre d’export s’ouvre');
        await page.evaluate(() => [...document.querySelectorAll('dialog[open]')].filter(d => !d.classList.contains('mpl-dlg')).forEach(d => d.close()));
        const img = await page.evaluate(async () => { const c = await window.LCNDA_EXT.mapPlanche.current().canvas(1); return {w: c.width, h: c.height, url: c.toDataURL('image/png').length}; });
        assert.ok(img.w > 300 && img.h > 200 && img.url > 2000, 'l’image de la planche : ' + JSON.stringify(img));
        assert.ok(await page.$(`${dlg} [data-mpl-layout]`), '📐 l’atelier de mise en page');
    });
    await t('rouvrir : la planche revient comme on l’a laissée (cases, titres, variantes)', async () => {
        await closeAll(); await openFromCarte();
        const vals = await page.$$eval(`${dlg} .mpl-cell select[data-mpl-v]`, e => e.map(x => x.value));
        assert.strictEqual(vals.length, 3); assert.ok(/^f:/.test(vals[0]), vals.join(' '));
        assert.strictEqual(await page.$eval(`${dlg} [data-mpl-title="2"]`, e => e.value), 'Côté VALOMBRE');
    });
    await t('🧮 petites cartes par période : « ⊞ Comparer » les ouvre en cartes vivantes', async () => {
        await closeAll();
        const ok = await page.evaluate(() => { const b = document.createElement('button'); b.dataset.cplMiniPlanche = '4'; b.id = 'mpl-mini-test'; document.body.appendChild(b); return true; });
        assert.ok(ok); await page.click('#mpl-mini-test'); await page.waitForSelector(dlg); await waitDrawn(4);
        assert.strictEqual(await cells(), 4);
        const vals = await page.$$eval(`${dlg} .mpl-cell select[data-mpl-v]`, e => e.map(x => x.value)); assert.ok(vals.every(v => /^p:/.test(v)), vals.join(' '));
        await page.evaluate(() => document.getElementById('mpl-mini-test')?.remove());
        // le bouton est bien dans le panneau « petites cartes » (heritage-carte-ajouts.js)
        assert.ok(/data-cpl-mini-planche/.test(fs.readFileSync(path.join(root, 'assets/js/heritage-carte-ajouts.js'), 'utf8')));
    });

    await t('🗺 Mes cartes : les couches côte à côte, la planche gardée avec la carte', async () => {
        await closeAll();
        const r = await page.evaluate(async () => { const A = window.LCNDA_APP; return A.api('cartes_perso_write', {}, {method: 'POST', body: {op: 'save', name: 'Planche MAZAUD', def: {time: {mode: 'cumul'}, layers: [{kind: 'births', id: 'nais', name: 'Naissances'}, {kind: 'deaths', id: 'dec', name: 'Décès'}]}}}); });
        const id = r.map.id; assert.ok(id);
        await page.evaluate(id => window.LCNDA_EXT.mesCartes.open(id), id);
        await page.waitForSelector('.map-layout [data-mpl-carte]', {timeout: 30000});
        await page.waitForFunction(id => String(window.LCNDA_EXT.mesCartes.state?.map?.id) === String(id) && window.LCNDA_EXT.mesCartes.state.data, id, {timeout: 20000});
        await page.click('.map-layout [data-mpl-carte]'); await page.waitForSelector(dlg); await waitDrawn(2);
        const vals = await page.$$eval(`${dlg} .mpl-cell select[data-mpl-v]`, e => e.map(x => x.value));
        assert.deepStrictEqual(vals, ['l:nais', 'l:dec']);
        assert.ok(await page.$$eval(`${dlg} .mpl-cell svg.mpl-svg *`, e => e.length) > 0, 'les couches dessinées');
        await page.selectOption(`${dlg} [data-mpl-n]`, '4'); await waitDrawn(4);
        await page.waitForFunction(id => window.LCNDA_EXT.mesCartes.state.map.def.planche?.n === 4, id, {timeout: 8000});
        await sleep(900);
        const back = await api('cartes_perso', {op: 'get', id});
        const def = (back.map || back).def || {}; assert.strictEqual(def.planche?.n, 4, 'gardée sur le serveur : ' + JSON.stringify(def.planche));
        assert.strictEqual(await page.evaluate(() => localStorage.getItem('lcnda-map-planche:mescartes')), null, 'rien dans ce navigateur');
        await closeAll(); await page.evaluate(() => { window.LCNDA_APP.state.mapMode = 'standard'; });
    });
    await t('👤 la fiche d’une personne : sa vie, génération par génération', async () => {
        await closeAll();
        const pid = await page.evaluate(async () => { const r = await window.LCNDA_APP.api('map', {tag: 'all', limit: 50}); return Number(r.points[0].person_id); });
        await page.evaluate(pid => { const b = document.createElement('button'); b.dataset.mplPerson = String(pid); b.id = 'mpl-p-test'; document.body.appendChild(b); }, pid);
        await page.click('#mpl-p-test'); await page.waitForSelector(dlg, {timeout: 20000}); await waitDrawn(2);
        const opts = await page.$$eval(`${dlg} .mpl-cell select option`, e => e.map(x => x.value));
        for (const v of ['p:a0', 'p:a1', 'p:a2', 'p:a3']) assert.ok(opts.includes(v), v);
        await page.evaluate(() => document.getElementById('mpl-p-test')?.remove());
        assert.ok(/data-mpl-person/.test(fs.readFileSync(path.join(root, 'assets/js/app.js'), 'utf8')), 'le bouton de la carte de la fiche');
    });
    await t('📍 la fiche d’un lieu : le même endroit sur plusieurs fonds (les fonds anciens d’office)', async () => {
        await closeAll();
        const pl = await page.evaluate(async () => { const r = await window.LCNDA_APP.api('map', {tag: 'all', limit: 50}); return Number(r.points.find(p => p.place_id).place_id); });
        await page.evaluate(pl => window.LCNDA_EXT.mapPlanche.fromPlace(pl, 'Treignac'), pl);
        await page.waitForSelector(dlg, {timeout: 20000}); await waitDrawn(2);
        const vals = await page.$$eval(`${dlg} .mpl-cell select[data-mpl-v]`, e => e.map(x => x.value));
        assert.ok(vals.every(v => v.startsWith('f:')) && vals[0] !== vals[1], 'deux fonds : ' + vals);
        assert.strictEqual((await views())[0].z, 14);
        assert.ok(/data-mpl-place/.test(fs.readFileSync(path.join(root, 'assets/js/app-fiche-lieu.js'), 'utf8')), 'le bouton de la fiche d’un lieu');
        await closeAll();
    });
    await t('🗺 une petite carte (fiche d’un lieu, vols et trains…) : son ⊞ ; la météo : le fond seulement', async () => {
        await closeAll();
        await page.evaluate(() => { const d = document.createElement('div'); d.id = 'mm-cmp'; d.style.cssText = 'position:fixed;left:10px;top:10px;width:700px;z-index:5;background:#fff';
            d.innerHTML = window.LCNDA_EXT.miniMap([{lat: 45.54, lon: 1.8, label: 'Treignac', grp: 'a', grpLabel: '✈️ AF12'}, {lat: 45.6, lon: 1.75, label: 'Chamberet', grp: 'b', grpLabel: '🚆 TER 5'}], [], {height: 300, compare: {kind: 'vols-trains', title: 'Vols et trains'}});
            document.body.appendChild(d); });
        await page.waitForSelector('#mm-cmp [data-mm-ready] [data-mpl-mini], #mm-cmp [data-mpl-mini]', {timeout: 15000});
        await page.click('#mm-cmp [data-mpl-mini]'); await page.waitForSelector(dlg); await waitDrawn(2);
        const vals = await page.$$eval(`${dlg} .mpl-cell select[data-mpl-v]`, e => e.map(x => x.value));
        assert.deepStrictEqual(vals, ['g:a', 'g:b'], 'deux trajets');
        await closeAll(); await page.evaluate(() => document.getElementById('mm-cmp')?.remove());
        await page.evaluate(() => { const d = document.createElement('div'); d.id = 'mm-cmp'; d.style.cssText = 'position:fixed;left:10px;top:10px;width:700px;z-index:5;background:#fff';
            d.innerHTML = window.LCNDA_EXT.miniMap([{lat: 45.54, lon: 1.8, label: 'Treignac'}], [], {height: 300, compare: {kind: 'meteo', title: 'Météo', fondOnly: true, note: 'Le fond seulement.'}}); document.body.appendChild(d); });
        await page.waitForSelector('#mm-cmp [data-mpl-mini]', {timeout: 15000});
        await page.click('#mm-cmp [data-mpl-mini]'); await page.waitForSelector(dlg); await waitDrawn(2);
        const groups = await page.$$eval(`${dlg} .mpl-cell[data-mpl-cell="0"] select optgroup`, e => e.map(x => x.label));
        assert.ok(groups.length <= 2 && groups.some(g => /fond/.test(g)), groups.join(' | '));
        assert.ok(/Le fond seulement/.test(await page.$eval(`${dlg} .mpl-note`, e => e.textContent)));
        await closeAll(); await page.evaluate(() => document.getElementById('mm-cmp')?.remove());
    });
    await t('🐾 suivi des animaux : deux promenades, deux saisons', async () => {
        await closeAll();
        await page.evaluate(() => window.LCNDA_EXT.mapPlanche.fromSeries({title: 'Promenades', series: [
            {name: 'Rex', color: '#c62828', line: true, points: [{lat: 45.5, lon: 1.8, t: Date.UTC(2026, 3, 2) / 1000}, {lat: 45.52, lon: 1.82, t: Date.UTC(2026, 3, 3) / 1000}]},
            {name: 'Mirza', color: '#1565c0', line: true, points: [{lat: 45.55, lon: 1.78, t: Date.UTC(2026, 6, 2) / 1000}, {lat: 45.56, lon: 1.79, t: Date.UTC(2026, 6, 4) / 1000}]}]}));
        await page.waitForSelector(dlg); await waitDrawn(2);
        const vals = await page.$$eval(`${dlg} .mpl-cell select[data-mpl-v]`, e => e.map(x => x.value)); assert.deepStrictEqual(vals, ['g:0', 'g:1']);
        const opts = await page.$$eval(`${dlg} .mpl-cell[data-mpl-cell="0"] select option`, e => e.map(x => x.value));
        assert.ok(opts.includes('p:spring') && opts.includes('p:summer'), opts.join(' '));
        assert.ok(await page.$(`${dlg} .mpl-cell[data-mpl-cell="0"] svg.mpl-svg polyline`), 'le trajet');
        assert.ok(/data-sv-planche/.test(fs.readFileSync(path.join(root, 'assets/js/heritage-suivi.js'), 'utf8')), 'le bouton du suivi');
    });
    await t('🖌 la Carte à dessiner : deux calques ou deux styles ; 📊 une carte des Graphiques : deux réglages', async () => {
        await closeAll();
        await page.evaluate(() => window.LCNDA_EXT.carteLibre.open());
        await page.waitForSelector('dialog.cl-tool[open] [data-cl-cmd="planche"]', {timeout: 30000});
        await page.waitForFunction(() => { const s = document.querySelector('dialog.cl-tool [data-cl-map] svg'); return s && !s.getAttribute('data-cl-pending'); }, null, {timeout: 20000}); await sleep(500);
        await page.click('dialog.cl-tool[open] [data-cl-cmd="planche"]');
        await page.waitForSelector(dlg, {timeout: 20000}); await waitDrawn(2);
        assert.ok(await page.$(`${dlg} .mpl-cell svg.mpl-svg g.mpl-v svg`), 'la carte dessinée dans la case');
        const v0 = await views(); await drag(0, 60, 30); const v1 = await views();
        assert.ok(v1[0].x !== v0[0].x && near(v1[1].x, v1[0].x), 'les cases dessinées bougent ensemble aussi');
        await page.click(`${dlg} [data-mpl-zoom="1"]`); await sleep(100); const v2 = await views(); assert.ok(v2[0].k > 1 && near(v2[1].k, v2[0].k));
        await closeAll();
        await page.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.close({silent: true}));
        await page.evaluate(() => window.LCNDA_EXT.openDiagramEditor(null, {kind: 'nearestmap'}));
        await page.waitForSelector('dialog[open].h-dg-dlg [data-dg-planche]:not([hidden])', {timeout: 30000});
        await page.click('dialog[open].h-dg-dlg [data-dg-planche]'); await page.waitForSelector(dlg, {timeout: 20000}); await waitDrawn(2);
        assert.ok(await page.$(`${dlg} .mpl-cell svg.mpl-svg g.mpl-v svg`), 'le diagramme dans la case');
        await closeAll();
    });
    await t('🧩 tableau de bord : le ⋯ d’un widget carte propose « Comparer » (la planche s’ouvre en grand)', async () => {
        const items = await page.evaluate(() => (window.LCNDA_EXT.widgetMenuExtra || []).flatMap(f => f({type: 'map_overview', id: 'x'}, null)).map(x => x.label));
        assert.deepStrictEqual(items, ['Comparer']);
        assert.deepStrictEqual(await page.evaluate(() => (window.LCNDA_EXT.widgetMenuExtra || []).flatMap(f => f({type: 'stats', id: 'y'}, null)).length), 0, 'pas pour un widget sans carte');
        await page.evaluate(() => window.LCNDA_EXT.mapPlanche.fromWidget({type: 'map_overview', id: 'x'}, null));
        await page.waitForSelector(dlg, {timeout: 20000}); await waitDrawn(2); assert.strictEqual(await cells(), 2);
        await closeAll();
    });
    await t('🗺 la Battue : « ⊞ Comparer » est dans la barre « Sur la carte »', async () => {
        assert.ok(/data-bc-planche/.test(fs.readFileSync(path.join(root, 'assets/js/heritage-battue-carte.js'), 'utf8')));
    });

    await t('390 px en thème sombre : rien ne déborde, 2 colonnes', async () => {
        await page.setViewportSize({width: 390, height: 844});
        await page.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
        await openFromCarte();
        await page.selectOption(`${dlg} [data-mpl-n]`, '4'); await waitDrawn(4); await sleep(300);
        const r = await page.evaluate(() => { const d = document.querySelector('dialog.mpl-dlg[open]'), dr = d.getBoundingClientRect();
            const over = [...d.querySelectorAll('*')].filter(e => { const b = e.getBoundingClientRect(); return b.width && !e.closest('.mpl-map') && (b.right > dr.right + 1 || b.left < dr.left - 1); }).map(e => e.className || e.tagName).slice(0, 5);
            return {sw: document.documentElement.scrollWidth, dw: dr.width, right: dr.right, over, cols: getComputedStyle(d.querySelector('.mpl-board')).gridTemplateColumns.split(' ').length, bg: getComputedStyle(d).backgroundColor}; });
        assert.ok(r.sw <= 391, 'défilement de côté : ' + r.sw); assert.ok(r.right <= 390, 'fenêtre : ' + r.right);
        assert.deepStrictEqual(r.over, [], 'débordement : ' + r.over.join(', ')); assert.strictEqual(r.cols, 2);
        assert.notStrictEqual(r.bg, 'rgb(255, 255, 255)', 'fond sombre');
        await closeAll(); await page.evaluate(() => { delete document.documentElement.dataset.theme; }); await page.setViewportSize({width: 1440, height: 900});
    });

    await t('consultation (le propriétaire cache les vivants) : aucune personne vivante, rien d’enregistré, pas d’atelier', async () => {
        const {findPhp, phpRuntimeArgs, devBundledPhp} = require(path.join(root, 'electron/php-server.js'));
        const phpPath = findPhp([devBundledPhp()]) || 'php';
        const env = {...process.env, GENEALOGY_DATA_DIR: B.tmp, GENEALOGY_MEDIA_DIR: path.join(B.tmp, 'media'), GENEALOGY_SKIP_REFERENCE: '1', GENEALOGY_TEST: '1'};
        const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require 'lib/paths.php'; require 'lib/bootstrap.php'; $pdo = db(); ${code}`], {cwd: root, encoding: 'utf8', env}); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout.trim(); };
        // une personne vivante, née à Treignac (même lieu que les autres)
        php(`$pl = (int) $pdo->query("SELECT place_id FROM events WHERE place_id IS NOT NULL LIMIT 1")->fetchColumn(); $et = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
            $pdo->exec("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES('Odilette','VALOMBRE','female','living')"); $id = (int) $pdo->lastInsertId();
            $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,year,date_text,place_id) VALUES('person',?,?,1988,'1988',?)")->execute([$id, $et, $pl]);`);
        const on = await page.evaluate(() => window.LCNDA_APP.api('vis_guests', {}, {method: 'POST', body: {hide: 1}}));
        assert.ok(on && !on.error, JSON.stringify(on));
        const kioskFile = php('echo kiosk_path();'), hash = php(`echo password_hash('mot-de-passe-essai', PASSWORD_DEFAULT);`);
        fs.writeFileSync(kioskFile, JSON.stringify({hash, since: '2026-12-20'}));
        try {
            await page.evaluate(() => { try { localStorage.removeItem('lcnda-map-planche:carte'); } catch (_) {} });
            await page.reload(); await page.waitForFunction(() => window.LCNDA_APP?.state?.csrf !== undefined && window.LCNDA_EXT?.mapPlanche && document.body.classList.contains('is-kiosk'), null, {timeout: 60000});
            outside.length = 0;
            await openFromCarte();
            await page.selectOption(`${dlg} [data-mpl-n]`, '3'); await waitDrawn(3);
            const txt = await page.evaluate(() => { const d = document.querySelector('dialog.mpl-dlg[open]'); return d.textContent + [...d.querySelectorAll('title, option')].map(x => x.textContent).join(' '); });
            assert.ok(!/Odilette|1988/.test(txt), 'aucune trace de la personne vivante');
            const ds = await page.evaluate(() => window.LCNDA_EXT.mapPlanche.current().state());
            const all = await page.evaluate(async () => (await window.LCNDA_APP.api('map', {tag: 'all', limit: 20000})).points.filter(p => /Odilette/.test(p.first_name || '')).length); assert.strictEqual(all, 0, 'le serveur ne l’envoie pas');
            assert.ok(ds.n === 3);
            assert.strictEqual(await page.$(`${dlg} [data-mpl-layout]`), null, 'pas d’atelier en consultation');
            assert.ok(await page.$eval(`${dlg} .mpl-title`, e => e.readOnly), 'titres en lecture seule');
            assert.ok(/rien n’est enregistré/.test(await page.$eval(`${dlg} .mpl-ro`, e => e.textContent)));
            await sleep(400); assert.strictEqual(await page.evaluate(() => localStorage.getItem('lcnda-map-planche:carte')), null, 'rien d’enregistré');
            const fonds = await page.$$eval(`${dlg} .mpl-cell[data-mpl-cell="0"] select option[value^="f:"]`, e => e.map(x => x.value));
            assert.ok(fonds.length <= 2 && fonds.every(v => ['f:osmfr', 'f:offline'].includes(v)), 'fonds proposés aux invités : ' + fonds.join(' '));
            const hosts = [...new Set(outside.map(u => new URL(u).host))];
            assert.ok(hosts.every(h => /tile|openstreetmap|osm/.test(h)), 'seulement les tuiles du fond de l’écran : ' + hosts.join(' '));
            await closeAll();
        } finally { fs.rmSync(kioskFile, {force: true}); }
    });

    await t('aucune erreur JavaScript', () => { assert.deepStrictEqual(jsErrs, []); });
    await B.stop();
    console.log(fails ? `\n${fails} échec(s)` : '\nTout est bon.');
    process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
