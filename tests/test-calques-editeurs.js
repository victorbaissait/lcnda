#!/usr/bin/env node
/* 🗂 Les panneaux de calques des éditeurs, au design de l'app, et la liste des objets de la Mise en page
 * (le composant commun LCNDA_UI.objectsPanel, assets/js/ui-objets.js ; styles : assets/css/ui-objets.css) :
 *  1. 📐 Mise en page (heritage-layout.js) : l'onglet Calques = calques et objets de la page (le haut = devant) ; une ligne choisit
 *     l'objet, l'objet choisi surligne sa ligne ; l'ordre par ⠿ glissé, ↑ ↓ au clavier et la barre « Ordre de la sélection » ;
 *     👁 masqué : ni sur la page ni dans l'export (impression / PDF) ; 🔒 verrouillé ; un objet glissé sur un autre calque ;
 *     ↶ défait chaque action ; gardé tel quel par le nettoyage d'enregistrement (cleanDoc) ; coins carrés ; 390 px en sombre ;
 *  2. ✒ Dessin vectoriel (heritage-vector.js) : l'arbre des calques aux coins carrés, ligne choisie bordée (pas de fond arrondi) ;
 *     clic droit sur un objet : Premier plan, Avancer, Reculer, Arrière-plan ;
 *  3. 🖼 Retouche (heritage-studio.js) : lignes de calques carrées ; ⇈ premier plan et ⇊ arrière-plan ; à 390 px en sombre, la photo
 *     et le panneau tiennent dans l'écran ;
 *  4. aucune erreur JS.
 * Base : tests/prendre-depuis-seed.js (base vide ; noms fictifs).   node tests/test-calques-editeurs.js   (SHOTS=dossier : captures) */
'use strict';
const assert = require('assert');
const path = require('path');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };
const shots = process.env.SHOTS || '';

(async () => {
    const B = await start({empty: true});
    const p = B.page;
    const closeAll = () => p.evaluate(() => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { d.close(); d.remove(); }); });
    const radius = sel => p.$eval(sel, e => getComputedStyle(e).borderTopLeftRadius);
    try {
        /* ═════ 📐 Mise en page ═════ */
        const LY = 'dialog.ly-editor';
        const doc = () => p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.layoutInternals.doc)));
        const items = async () => (await doc()).pages[0].items;
        const byId = async id => (await items()).find(i => i.id === id);
        // l'ordre réel d'un calque, du devant vers le fond (le dernier du tableau est devant)
        const stack = async L => (await items()).filter(i => i.layer === L).map(i => i.id).reverse();
        const rows = L => p.$$eval(`${LY} .ui-ob [data-ob-layer="${L}"] [data-ob-item]`, a => a.map(x => x.dataset.obItem));
        const row = id => `${LY} .ui-ob [data-ob-item="${id}"]`;
        const undo = () => p.evaluate(() => document.querySelector('dialog.ly-editor [data-ly-cmd="undo"]').click()).then(() => sleep(300));
        const openLayout = async () => {
            await p.evaluate(() => { const K = window.LCNDA_EXT.layoutKit;
                const its = [K.textItem({id: 'tx1', html: '<p>Chapitre MAZAUD</p>', layer: 'L1', x: 20, y: 20, w: 100, h: 20}), K.shapeItem('rect', {id: 'r1', layer: 'L2', x: 30, y: 60, w: 60, h: 40, fill: '#ff0000'}),
                    K.shapeItem('ellipse', {id: 'e1', layer: 'L1', x: 40, y: 120, w: 40, h: 40}), K.shapeItem('rect', {id: 'r2', layer: 'L1', x: 100, y: 120, w: 40, h: 40})];
                K.openEditor({name: 'Calques MAZAUD', doc: {layers: [{id: 'L2', name: 'Dessus', color: '#ff4a6e'}, {id: 'L1', name: 'Fond'}], pages: [{id: 'p1', items: its}]}}); });
            await p.waitForSelector(LY, {timeout: 30000}); await sleep(600);
            await p.evaluate(() => document.querySelector('dialog.ly-editor [data-ly-panel="layers"]').click()); await p.waitForSelector(`${LY} .ui-ob [data-ob-item]`); await sleep(200);
        };
        await t('📐 Mise en page : l’onglet Calques montre calques et objets (le haut = devant), au design de l’app', async () => {
            await openLayout();
            assert.deepStrictEqual(await p.$$eval(`${LY} .ui-ob [data-ob-layer]`, a => a.map(x => x.dataset.obLayer)), ['L2', 'L1']);
            assert.deepStrictEqual(await rows('L1'), ['r2', 'e1', 'tx1']); assert.deepStrictEqual(await rows('L2'), ['r1']);
            assert.match(await p.textContent(`${row('tx1')} .ui-ob-name`), /Chapitre MAZAUD/);
            assert.ok(await p.$(`${LY} .ui-ob.is-inline`), 'posé dans le panneau, pas flottant');
            for (const s of ['.ui-ob', '.ui-ob-group', '.ui-ob-item', '[data-ob-newlayer]']) assert.strictEqual(await radius(`${LY} ${s}`), '0px', s);
            assert.ok(await p.$eval(`${LY} [data-ob-newlayer]`, b => b.matches('.button')));
            assert.strictEqual(await p.$eval(`${LY} .ui-ob`, e => getComputedStyle(e).borderTopWidth), '2px');
        });
        await t('📐 sélection dans les deux sens', async () => {
            await p.click(`${row('e1')} [data-ob-pick]`); await sleep(200);
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.layoutInternals.sel), ['e1']);
            assert.ok(await p.$(`${LY} .ly-selbox[data-for="e1"]`), 'choisi sur la page');
            assert.ok(await p.$(`${row('e1')}.is-sel`));
            const bb = await p.locator(`${LY} .ly-item[data-id="r2"]`).boundingBox(); await p.mouse.click(bb.x + bb.width / 2, bb.y + bb.height / 2); await sleep(300);
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.layoutInternals.sel), ['r2']);
            assert.ok(await p.$(`${row('r2')}.is-sel`), 'la ligne de l’objet choisi sur la page'); assert.ok(!(await p.$(`${row('e1')}.is-sel`)));
        });
        await t('📐 l’ordre : ⠿ glissé, ↑ ↓ au clavier, la barre « Ordre de la sélection » ; ↶', async () => {
            const a = await p.locator(`${row('tx1')} [data-ob-grip]`).boundingBox(), b = await p.locator(row('r2')).boundingBox();
            await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2, a.y + 20, {steps: 3}); await p.mouse.move(b.x + b.width / 2, b.y + 4, {steps: 8}); await p.mouse.up(); await sleep(300);
            assert.deepStrictEqual(await stack('L1'), ['tx1', 'r2', 'e1'], 'glissé tout devant');
            assert.deepStrictEqual(await rows('L1'), await stack('L1'));
            await p.focus(`${row('tx1')} [data-ob-grip]`); await p.keyboard.press('ArrowDown'); await sleep(250);
            assert.deepStrictEqual(await stack('L1'), ['r2', 'tx1', 'e1'], '↓');
            await undo(); assert.deepStrictEqual(await stack('L1'), ['tx1', 'r2', 'e1'], '↶');
            await p.click(`${row('e1')} [data-ob-pick]`); await sleep(150);
            await p.click(`${LY} .ui-ob [data-ob-order="front"]`); await sleep(250); assert.strictEqual((await stack('L1'))[0], 'e1', '⇈');
            await p.click(`${LY} .ui-ob [data-ob-order="down"]`); await sleep(250); assert.strictEqual((await stack('L1'))[1], 'e1', '↓ un cran');
            await p.click(`${LY} .ui-ob [data-ob-order="back"]`); await sleep(250); assert.strictEqual((await stack('L1')).at(-1), 'e1', '⇊');
            await p.click(`${LY} .ui-ob [data-ob-order="up"]`); await sleep(250); assert.strictEqual((await stack('L1')).at(-2), 'e1', '↑ un cran');
        });
        await t('📐 👁 masqué : ni sur la page ni dans l’export ; 🔒 verrouillé ; ↶', async () => {
            const exportHas = id => p.evaluate(i => window.LCNDA_EXT.layoutKit.printHtml(window.LCNDA_EXT.layoutInternals.doc, 'x', false).includes(`data-id="${i}"`), id);
            assert.ok(await exportHas('r1'), 'dans l’export avant');
            await p.click(`${row('r1')} [data-ob-toggle="hidden"]`); await sleep(250);
            assert.strictEqual((await byId('r1')).hidden, true);
            assert.ok(!(await p.$(`${LY} .ly-board .ly-item[data-id="r1"]`)), 'plus sur la page');
            assert.ok(!(await exportHas('r1')), 'ni dans l’export');
            assert.ok(await p.$(`${row('r1')}.is-hidden`));
            await undo(); assert.ok(!(await byId('r1')).hidden, '↶'); assert.ok(await exportHas('r1'));
            await p.click(`${row('r2')} [data-ob-toggle="locked"]`); await sleep(250);
            assert.strictEqual((await byId('r2')).locked, true); assert.ok(await p.$(`${LY} .ly-item.is-locked[data-id="r2"]`));
            const x0 = (await byId('r2')).x, bb = await p.locator(`${LY} .ly-item[data-id="r2"]`).boundingBox();
            await p.mouse.move(bb.x + 5, bb.y + 5); await p.mouse.down(); await p.mouse.move(bb.x + 80, bb.y + 60, {steps: 6}); await p.mouse.up(); await sleep(250);
            assert.strictEqual((await byId('r2')).x, x0, 'pas bougé');
            await undo(); assert.ok(!(await byId('r2')).locked, '↶');
        });
        await t('📐 d’un calque à l’autre (glissé, ↑ au bord) ; gardé par le nettoyage d’enregistrement', async () => {
            const a = await p.locator(`${row('tx1')} [data-ob-grip]`).boundingBox(), b = await p.locator(`${LY} .ui-ob [data-ob-layer="L2"] > .ui-ob-lrow`).boundingBox();
            await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down(); await p.mouse.move(a.x + a.width / 2, a.y - 10, {steps: 3}); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, {steps: 8}); await p.mouse.up(); await sleep(300);
            assert.strictEqual((await byId('tx1')).layer, 'L2'); assert.deepStrictEqual(await rows('L2'), ['tx1', 'r1']);
            await undo(); assert.strictEqual((await byId('tx1')).layer, 'L1', '↶');
            const top = (await rows('L1'))[0]; await p.focus(`${row(top)} [data-ob-grip]`); await p.keyboard.press('ArrowUp'); await sleep(250);
            assert.strictEqual((await byId(top)).layer, 'L2', '↑ au bord : sur le calque du dessus'); assert.strictEqual((await rows('L2')).at(-1), top);
            await p.click(`${row('e1')} [data-ob-toggle="hidden"]`); await sleep(200);
            const kept = await p.evaluate(() => { const K = window.LCNDA_EXT.layoutKit, d = K.cleanDoc(JSON.parse(JSON.stringify(window.LCNDA_EXT.layoutInternals.doc))); return d.pages[0].items.map(i => [i.id, i.layer, !!i.hidden, !!i.locked]); });
            const now = (await items()).map(i => [i.id, i.layer, !!i.hidden, !!i.locked]);
            assert.deepStrictEqual(kept, now, 'ordre, calque, masqué gardés');
        });
        await t('📐 390 px, mode sombre : le panneau tient dans l’écran', async () => {
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(400);
            const d = await p.$eval(`${LY} .ui-ob`, e => { const r = e.getBoundingClientRect(), bg = getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0, 3).map(Number); return {l: r.left, r: r.right, sw: e.scrollWidth, cw: e.clientWidth, bg: bg.reduce((a, b) => a + b, 0)}; });
            assert.ok(d.l >= 0 && d.r <= 391, `dans l’écran : ${d.l}..${d.r}`); assert.ok(d.sw <= d.cw + 1, 'rien ne déborde'); assert.ok(d.bg < 200, 'fond sombre');
            if (shots) await p.screenshot({path: path.join(shots, 'calques-miseenpage-390-sombre.png')});
            await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
            await closeAll(); await sleep(300);
        });
        /* ═════ ✒ Dessin vectoriel ═════ */
        await t('✒ Dessin vectoriel : l’arbre des calques aux coins carrés, ligne choisie bordée ; clic droit : l’ordre', async () => {
            await p.evaluate(() => window.LCNDA_EXT.openVectorEditor({doc: {w: 600, h: 400, objs: [{id: 'g1', type: 'group', layer: true, name: 'Calque 1', children: [{id: 'a', type: 'rect', x: 20, y: 20, w: 100, h: 60, fill: '#bde0fe', name: 'Blason'}]}, {id: 'c', type: 'rect', x: 200, y: 200, w: 80, h: 80, fill: '#ffc9c9', name: 'Carré'}]}, name: 'Essai'}));
            await p.waitForSelector('.vx-dlg [data-vx-stage]'); await sleep(500);
            await p.evaluate(() => document.querySelector('.vx-dlg [data-vx-tab="layers"]').click()); await p.waitForSelector('.vx-dlg .vx-layer'); await sleep(200);
            await p.locator('.vx-dlg .vx-layer[data-vx-layer="c"] input').click({force: true}); await sleep(250);
            assert.ok(await p.$('.vx-dlg .vx-layer.is-sel[data-vx-layer="c"]'), 'choisi');
            for (const s of ['.vx-layers', '.vx-layer.is-sel', '.vx-layer.is-sel button']) assert.strictEqual(await radius(`.vx-dlg ${s}`), '0px', s);
            const st = await p.$eval('.vx-dlg .vx-layer.is-sel', e => { const cs = getComputedStyle(e); return {sh: cs.boxShadow, ol: cs.outlineStyle + ' ' + cs.outlineWidth}; });
            assert.match(st.sh, /inset/, 'barre bleue à gauche'); assert.strictEqual(st.ol, 'solid 2px', 'trait noir');
            assert.strictEqual(await p.$eval('.vx-dlg .vx-layers', e => getComputedStyle(e).borderTopWidth), '2px');
            const bb = await p.locator('.vx-dlg [data-vx-stage]').boundingBox(); await p.mouse.click(bb.x + 20, bb.y + 20, {button: 'right'}); await sleep(300);
            const labels = await p.$$eval('.ui-actmenu button', a => a.map(x => x.textContent.trim()));
            for (const rx of [/Premier plan/, /Avancer/, /Reculer/, /Arrière-plan/]) assert.ok(labels.some(l => rx.test(l)), `${rx} dans ${labels.join(' | ')}`);
            if (shots) await p.screenshot({path: path.join(shots, 'calques-vectoriel-1440.png')});
            await closeAll(); await sleep(300);
        });
        /* ═════ 🖼 Retouche ═════ */
        await t('🖼 Retouche : lignes de calques carrées ; ⇈ premier plan, ⇊ arrière-plan ; 390 px en sombre dans l’écran', async () => {
            await p.evaluate(() => window.LCNDA_EXT.newBlankCanvas()); await p.waitForSelector('dialog[open] [name=bg]');
            await p.fill('dialog[open] [name=w]', '400'); await p.fill('dialog[open] [name=h]', '300');
            await p.click('dialog[open] .modal-actions .button:not(.secondary)'); await p.waitForSelector('dialog.h-retouch [data-rt-canvas]'); await sleep(500);
            await p.evaluate(() => document.querySelector('dialog.h-retouch [data-rt-tab="layers"]').click()); await sleep(200);
            for (let i = 0; i < 2; i++) { await p.evaluate(() => document.querySelector('dialog.h-retouch [data-rt-ladd]').click()); await sleep(250); }
            const names = () => p.$$eval('dialog.h-retouch .h-rt-layers > li [data-rt-lname]', a => a.map(x => x.value));
            const n0 = await names(); assert.ok(n0.length >= 2, n0.join());
            assert.strictEqual(await radius('dialog.h-retouch .h-rt-layers > li'), '0px');
            assert.strictEqual(await p.$eval('dialog.h-retouch .h-rt-layers > li.is-active', e => getComputedStyle(e).borderTopWidth), '2px', 'ligne choisie : trait de 2 px');
            const top = n0[0];
            await p.evaluate(() => document.querySelector('dialog.h-retouch .h-rt-layers > li [data-rt-lmove="bottom"]').click()); await sleep(300);
            assert.strictEqual((await names()).at(-1), top, '⇊ tout en bas');
            await p.evaluate(n => [...document.querySelectorAll('dialog.h-retouch .h-rt-layers > li')].find(li => li.querySelector('[data-rt-lname]')?.value === n).querySelector('[data-rt-lmove="top"]').click(), top); await sleep(300);
            assert.strictEqual((await names())[0], top, '⇈ tout en haut');
            await p.setViewportSize({width: 390, height: 844}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(500);
            const r = await p.evaluate(() => { const c = document.querySelector('dialog.h-retouch .h-rt-stage').getBoundingClientRect(), s = document.querySelector('dialog.h-retouch .h-rt-side').getBoundingClientRect(); return {cw: c.width, sl: s.left, sr: s.right}; });
            assert.ok(r.cw > 200, 'la photo a de la place : ' + r.cw); assert.ok(r.sl >= 0 && r.sr <= 391, `le panneau dans l’écran : ${r.sl}..${r.sr}`);
            if (shots) await p.screenshot({path: path.join(shots, 'calques-retouche-390-sombre.png')});
            await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
            await closeAll();
        });
        await t('aucune erreur JS', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
