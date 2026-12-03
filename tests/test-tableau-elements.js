#!/usr/bin/env node
/* 🗂 Tableau : le panneau « Calques et éléments » (le composant commun LCNDA_UI.objectsPanel, assets/js/ui-objets.js, branché dans
 * assets/js/heritage-boards.js) :
 *  1. 🗂 ouvre la liste : un groupe par calque (le calque du dessus en haut, le calque principal en bas), une ligne par élément
 *     (icône de sa sorte, nom court : début du texte, nom de la personne), du devant vers le fond ; design de l'app (coins carrés,
 *     trait de 2 px, ombre décalée, petits titres, .button) ;
 *  2. l'ordre d'empilement : ⠿ glissé, ↑ ↓ au clavier, la barre « Ordre de la sélection », le clic droit sur la ligne et sur l'élément
 *     (Mettre au premier plan, Monter / Descendre d'un cran, Mettre à l'arrière-plan) ;
 *  3. 👁 masquer : l'élément disparaît du tableau ET de l'image exportée ; 🔒 verrouiller : il ne bouge plus ; calque verrouillé ;
 *  4. un élément glissé d'un calque à l'autre (et ↑ au bord d'un calque) ;
 *  5. la sélection dans les deux sens ; le filtre ; ↶ défait chaque action ; tout est gardé après rechargement ;
 *  6. 390 px en mode sombre : une feuille en bas de l'écran, rien ne déborde ; Échap ferme ; aucune erreur JS.
 * Base : tests/prendre-depuis-seed.js (base vide : une fiche, Jean MAZAUD ; noms fictifs).   node tests/test-tableau-elements.js
 * SHOTS=dossier pour garder les captures. */
'use strict';
const assert = require('assert');
const path = require('path');
const {start, sleep} = require('./prendre-depuis-seed.js');
let fails = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 8).join('\n  ')); } };

(async () => {
    const B = await start({empty: true});
    const p = B.page;
    const post = (x, body) => p.evaluate(([y, b]) => window.LCNDA_APP.api(y, {}, {method: 'POST', body: b}).then(r => r?.result ?? r), [x, body]);
    const cur = () => p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.boardsInternals.current.items)));
    const byId = async id => (await cur()).find(i => i.id === id);
    const clean = () => p.evaluate(() => { document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => d.close()); document.querySelectorAll('.toast').forEach(x => x.remove()); });
    const save = async () => { await p.click('.h-board [data-bd-save]'); await sleep(1200); };
    const openBoard = async id => { await clean(); await p.evaluate(x => window.LCNDA_EXT.openBoardById(x), id); await p.waitForSelector('.h-board-stage', {timeout: 20000});
        await p.waitForFunction(x => window.LCNDA_EXT.boardsInternals?.current?.isOpen?.() && window.LCNDA_EXT.boardsInternals.current.id === x, id, {timeout: 20000}); await sleep(400); };
    const openPanel = async () => { if (!(await p.$('.ui-ob'))) await p.click('.h-board [data-bd-layers]'); await p.waitForSelector('.ui-ob .ui-ob-item', {timeout: 5000}); await sleep(150); };
    const menuPick = async rx => { await p.waitForSelector('.ui-actmenu', {timeout: 5000}); await p.locator('.ui-actmenu button').filter({hasText: rx}).first().click(); await sleep(300); };
    const undo = async () => { await p.click('.h-board [data-bd-undo]'); await sleep(350); };
    // l'ordre affiché d'un calque (du devant vers le fond) et l'ordre réel (z décroissant) des éléments de ce calque
    const rows = layer => p.$$eval(`.ui-ob [data-ob-layer="${layer}"] [data-ob-item]`, a => a.map(x => x.dataset.obItem));
    const stack = async layer => (await cur()).filter(i => (i.layer || '') === layer).sort((a, b) => b.z - a.z).map(i => i.id);
    const row = id => `.ui-ob [data-ob-item="${id}"]`;
    const dragRow = async (fromSel, toSel, where = 'above') => {
        const a = await p.locator(fromSel).boundingBox(), b = await p.locator(toSel).boundingBox();
        await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await p.mouse.down();
        await p.mouse.move(a.x + a.width / 2, a.y + a.height / 2 + 8, {steps: 3});
        const y = where === 'above' ? b.y + 4 : where === 'below' ? b.y + b.height - 4 : b.y + b.height / 2;
        await p.mouse.move(b.x + b.width / 2, y, {steps: 8}); await sleep(60); await p.mouse.up(); await sleep(350);
    };
    const shots = process.env.SHOTS || '';
    try {
        const bid = Number((await post('save_board', {title: 'Calques et éléments', data: {layers: [{id: 'lA', name: 'Indices', hidden: false, locked: false}], items: [
            {id: 'n1', type: 'note', x: 0, y: 0, w: 200, h: 120, z: 1, text: 'Témoin LACOMBE à vérifier'},
            {id: 'n2', type: 'note', x: 260, y: 0, w: 200, h: 120, z: 2, text: 'Acte de baptême 1782', layer: 'lA'},
            {id: 's1', type: 'shape', kind: 'rect', x: 0, y: 200, w: 160, h: 90, z: 3, fill: '#bde0fe'},
            {id: 't1', type: 'text', x: 260, y: 200, w: 200, h: 60, z: 4, text: 'Pistes MAZAUD'},
            {id: 'l1', type: 'line', from: 'n1', to: 's1', points: [[0, 0], [1, 1]], x: 0, y: 0, w: 4, h: 4, z: 5, color: '#111111', sw: 2, arrowEnd: true, headEnd: 'triangle'},
            {id: 'p1', type: 'person', person_id: 1, x: 520, y: 0, w: 220, h: 90, z: 6},
            {id: 'far', type: 'shape', kind: 'rect', x: 1400, y: 900, w: 200, h: 200, z: 7, fill: '#ff0000', stroke: '#ff0000'}]}})).id);
        assert.ok(bid);
        await openBoard(bid);

        await t('🗂 la liste : un groupe par calque (dessus en haut, principal en bas), une ligne par élément (icône, nom court), du devant vers le fond', async () => {
            await openPanel();
            const groups = await p.$$eval('.ui-ob [data-ob-layer]', a => a.map(x => x.dataset.obLayer));
            assert.deepStrictEqual(groups, ['lA', ''], 'Indices puis le calque principal');
            assert.deepStrictEqual(await rows('lA'), ['n2']);
            assert.deepStrictEqual(await rows(''), ['far', 'p1', 'l1', 't1', 's1', 'n1'], 'du devant (z haut) vers le fond');
            assert.match(await p.textContent(`${row('n1')} .ui-ob-name`), /Témoin LACOMBE à vérifier/);
            assert.strictEqual((await p.textContent(`${row('n1')} .ui-ob-ico`)).trim(), '🗒');
            assert.match(await p.textContent(`${row('l1')} .ui-ob-name`), /Flèche/);
            await p.waitForFunction(() => /MAZAUD/.test(document.querySelector('.ui-ob [data-ob-item="p1"] .ui-ob-name')?.textContent || ''), null, {timeout: 8000});
            assert.strictEqual((await p.textContent(`${row('p1')} .ui-ob-ico`)).trim(), '👤');
            assert.match(await p.textContent('.ui-ob [data-ob-layer="lA"] .ui-ob-count'), /^\s*1\s*$/);
            assert.match(await p.textContent('.ui-ob [data-ob-layer=""] .ui-ob-count'), /^\s*6\s*$/);
            for (const s of ['[data-ob-toggle="hidden"]', '[data-ob-toggle="locked"]', '[data-ob-grip]']) assert.ok(await p.isVisible(`${row('n1')} ${s}`), s);
        });
        await t('design de l’app : coins carrés, trait de 2 px, ombre décalée, petit titre, « ＋ Nouveau calque » en .button, rien ne déborde', async () => {
            const d = await p.$eval('.ui-ob', el => { const cs = getComputedStyle(el), l = el.querySelector('.ui-ob-list'); return {r: cs.borderTopLeftRadius, bw: cs.borderTopWidth, sh: cs.boxShadow, sw: l.scrollWidth, cw: l.clientWidth}; });
            assert.strictEqual(d.r, '0px'); assert.strictEqual(d.bw, '2px'); assert.match(d.sh, /5px 5px 0px/, d.sh);
            assert.ok(d.sw <= d.cw + 1, `la liste ne déborde pas : ${d.sw} > ${d.cw}`);
            assert.ok(await p.$eval('.ui-ob [data-ob-newlayer]', b => b.matches('.button.small') && getComputedStyle(b).borderTopLeftRadius === '0px'));
            assert.ok(await p.isVisible('.ui-ob .ui-ob-eyebrow'));
            assert.ok(await p.$eval('.ui-ob .ui-ob-seg', g => g.matches('.segmented') && g.querySelectorAll('button').length === 4));
            for (const s of ['.ui-ob-group', '.ui-ob-item', '.ui-ob-q']) assert.strictEqual(await p.$eval(`.ui-ob ${s}`, e => getComputedStyle(e).borderTopLeftRadius), '0px', s);
            if (shots) await p.screenshot({path: path.join(shots, 'tableau-elements-1440.png')});
        });
        await t('sélection dans les deux sens : clic sur une ligne → choisi sur le tableau ; choisi sur le tableau → ligne surlignée', async () => {
            await p.click(`${row('t1')} [data-ob-pick]`); await sleep(250);
            assert.ok(await p.$('.h-bi.is-sel[data-bi="t1"]'), 'choisi sur le tableau');
            assert.ok(await p.$(`${row('t1')}.is-sel`), 'sa ligne est surlignée');
            const bb = await p.locator('.h-bi[data-bi="n1"]').boundingBox(); await p.mouse.click(bb.x + 30, bb.y + 30); await sleep(300);
            assert.ok(await p.$('.ui-ob'), 'le panneau reste ouvert quand on clique le tableau');
            assert.ok(await p.$(`${row('n1')}.is-sel`), 'la ligne de la note choisie sur le tableau');
            assert.ok(!(await p.$(`${row('t1')}.is-sel`)));
            await p.click(`${row('s1')} [data-ob-pick]`, {modifiers: ['Shift']}); await sleep(250);
            assert.deepStrictEqual((await p.$$eval('.h-bi.is-sel', a => a.map(x => x.dataset.bi))).sort(), ['n1', 's1'], 'Maj : en ajouter');
        });
        await t('ordre par la liste : ⠿ glissé, ↑ ↓ au clavier, la barre « Ordre de la sélection » ; ↶ défait', async () => {
            await dragRow(`${row('n1')} [data-ob-grip]`, row('far'), 'above'); // le fond tout devant
            assert.deepStrictEqual(await stack(''), ['n1', 'far', 'p1', 'l1', 't1', 's1'], 'n1 passe devant');
            assert.deepStrictEqual(await rows(''), await stack(''), 'la liste suit');
            const zEl = id => p.$eval(`.h-bi[data-bi="${id}"]`, e => Number(e.style.zIndex));
            assert.ok(await zEl('n1') > await zEl('far'), 'devant aussi sur le tableau');
            await p.focus(`${row('n1')} [data-ob-grip]`); await p.keyboard.press('ArrowDown'); await sleep(250);
            assert.deepStrictEqual(await stack(''), ['far', 'n1', 'p1', 'l1', 't1', 's1'], '↓ : un cran plus bas');
            assert.ok(await p.$eval(`${row('n1')} [data-ob-grip]`, b => b === document.activeElement), 'le ⠿ garde le focus');
            await p.keyboard.press('ArrowUp'); await sleep(250);
            assert.deepStrictEqual((await stack('')).slice(0, 2), ['n1', 'far'], '↑ : un cran plus haut');
            await undo(); assert.deepStrictEqual((await stack('')).slice(0, 2), ['far', 'n1'], '↶');
            await undo(); await undo(); assert.deepStrictEqual(await stack(''), ['far', 'p1', 'l1', 't1', 's1', 'n1'], '↶ ↶ : comme au début');
            await p.click(`${row('t1')} [data-ob-pick]`); await sleep(200);
            await p.click('.ui-ob [data-ob-order="front"]'); await sleep(250);
            assert.strictEqual((await stack(''))[0], 't1', '⇈ premier plan');
            await p.click('.ui-ob [data-ob-order="down"]'); await sleep(250);
            assert.strictEqual((await stack(''))[1], 't1', '↓ un cran');
            await p.click('.ui-ob [data-ob-order="back"]'); await sleep(250);
            assert.strictEqual((await stack('')).at(-1), 't1', '⇊ arrière-plan');
            await p.click('.ui-ob [data-ob-order="up"]'); await sleep(250);
            assert.strictEqual((await stack('')).at(-2), 't1', '↑ un cran');
        });
        await t('ordre par le menu : clic droit sur l’élément du tableau et sur sa ligne (premier plan, un cran, arrière-plan)', async () => {
            await clean();
            const bb = await p.locator('.h-bi[data-bi="s1"]').boundingBox(); await p.mouse.click(bb.x + 20, bb.y + 20, {button: 'right'}); await sleep(250);
            for (const rx of [/Mettre au premier plan/, /Monter d’un cran/, /Descendre d’un cran/, /Mettre à l’arrière-plan/]) assert.ok(await p.locator('.ui-actmenu button').filter({hasText: rx}).count(), String(rx));
            await menuPick(/Mettre au premier plan/);
            assert.strictEqual((await stack(''))[0], 's1', 'clic droit → premier plan');
            await p.mouse.click(bb.x + 20, bb.y + 20, {button: 'right'}); await sleep(250); await menuPick(/Descendre d’un cran/);
            assert.strictEqual((await stack(''))[1], 's1', 'clic droit → un cran plus bas');
            await p.click(`${row('p1')} [data-ob-pick]`, {button: 'right'}); await sleep(250);
            await menuPick(/Mettre à l’arrière-plan/);
            assert.strictEqual((await stack('')).at(-1), 'p1', 'clic droit sur la ligne → arrière-plan');
            assert.deepStrictEqual(await rows(''), await stack(''));
        });
        await t('👁 masquer : plus sur le tableau, ni dans l’image exportée ; ↶ ; un calque masqué aussi', async () => {
            const redOf = () => p.evaluate(async () => { const url = await window.LCNDA_EXT.boardsInternals.current.thumbnail(0, 0, 1); const im = new Image(); await new Promise(r => { im.onload = r; im.src = url; });
                const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let n = 0;
                for (let i = 0; i < d.length; i += 4) if (d[i] > 220 && d[i + 1] < 40 && d[i + 2] < 40) n++; return {w: im.width, red: n}; });
            const before = await redOf();
            assert.ok(before.red > 1000, 'le carré rouge est dans l’export : ' + before.red);
            await p.click(`${row('far')} [data-ob-toggle="hidden"]`); await sleep(300);
            assert.strictEqual((await byId('far')).hidden, true);
            assert.ok(await p.$eval('.h-bi[data-bi="far"]', e => e.hidden), 'plus sur le tableau');
            assert.ok(await p.$(`${row('far')}.is-hidden`), 'la ligne le montre');
            const after = await redOf();
            assert.strictEqual(after.red, 0, 'ni dans l’export'); assert.ok(after.w < before.w, `ni dans le cadrage : ${after.w} < ${before.w}`);
            await undo(); assert.ok(!(await byId('far')).hidden, '↶'); assert.ok(!(await p.$eval('.h-bi[data-bi="far"]', e => e.hidden)));
            await p.click(`${row('far')} [data-ob-toggle="hidden"]`); await sleep(250); // masqué pour la suite (gardé après rechargement)
            await p.click('.ui-ob [data-ob-layer="lA"] > .ui-ob-lrow [data-ob-toggle="hidden"]'); await sleep(250);
            assert.ok(await p.$eval('.h-bi[data-bi="n2"]', e => e.hidden), 'calque masqué : ses éléments aussi');
            await undo(); assert.ok(!(await p.$eval('.h-bi[data-bi="n2"]', e => e.hidden)), '↶ calque');
        });
        await t('🔒 verrouiller : l’élément ne bouge plus ; ↶ ; un calque verrouillé', async () => {
            await p.click(`${row('t1')} [data-ob-toggle="locked"]`); await sleep(250);
            assert.strictEqual((await byId('t1')).locked, true);
            const x0 = (await byId('t1')).x, bb = await p.locator('.h-bi[data-bi="t1"]').boundingBox();
            await p.mouse.move(bb.x + 20, bb.y + 20); await p.mouse.down(); await p.mouse.move(bb.x + 140, bb.y + 60, {steps: 6}); await p.mouse.up(); await sleep(250);
            assert.strictEqual((await byId('t1')).x, x0, 'pas bougé');
            await p.click(`${row('t1')} [data-ob-toggle="locked"]`); await sleep(200); assert.ok(!(await byId('t1')).locked, 'déverrouillé');
            await undo(); assert.strictEqual((await byId('t1')).locked, true, '↶ : de nouveau verrouillé');
            await p.click('.ui-ob [data-ob-layer="lA"] > .ui-ob-lrow [data-ob-toggle="locked"]'); await sleep(250);
            assert.ok(await p.$('.h-bi.is-layerlocked[data-bi="n2"]'), 'calque verrouillé');
            await undo(); assert.ok(!(await p.$('.h-bi.is-layerlocked[data-bi="n2"]')), '↶ calque');
        });
        await t('d’un calque à l’autre : ⠿ glissé sur un autre calque, ↑ au bord du calque ; ↶', async () => {
            await dragRow(`${row('s1')} [data-ob-grip]`, '.ui-ob [data-ob-layer="lA"] > .ui-ob-lrow', 'into');
            assert.strictEqual((await byId('s1')).layer, 'lA', 'sur Indices');
            assert.deepStrictEqual(await rows('lA'), ['s1', 'n2'], 'tout devant dans son nouveau calque');
            const all = (await cur()).sort((a, b) => b.z - a.z).map(i => i.id); assert.ok(all.indexOf('n2') < all.indexOf('far'), 'le calque du dessus passe devant le principal');
            await undo(); assert.ok(!(await byId('s1')).layer, '↶ : revenu sur le calque principal');
            const top = (await rows(''))[0];
            await p.focus(`${row(top)} [data-ob-grip]`); await p.keyboard.press('ArrowUp'); await sleep(250);
            assert.strictEqual((await byId(top)).layer, 'lA', '↑ au bord : sur le calque du dessus');
            assert.strictEqual((await rows('lA')).at(-1), top, 'en bas de ce calque');
            await dragRow(`${row('n1')} [data-ob-grip]`, row('n2'), 'below');
            assert.strictEqual((await byId('n1')).layer, 'lA');
        });
        await t('filtre : seules les lignes qui correspondent ; Échap ferme et rend la main au bouton 🗂', async () => {
            await p.fill('.ui-ob [data-ob-q]', 'bapteme'); await sleep(200);
            assert.deepStrictEqual(await p.$$eval('.ui-ob [data-ob-item]', a => a.map(x => x.dataset.obItem)), ['n2']);
            await p.fill('.ui-ob [data-ob-q]', ''); await sleep(200);
            assert.ok((await p.$$('.ui-ob [data-ob-item]')).length >= 7);
            await p.focus(`${row('n2')} [data-ob-pick]`); await p.keyboard.press('ArrowDown'); await sleep(100);
            assert.ok(await p.evaluate(() => document.activeElement?.matches('.ui-ob [data-ob-pick]') && document.activeElement.closest('[data-ob-item]').dataset.obItem !== 'n2'), '↓ passe à la ligne suivante');
            await p.keyboard.press('Escape'); await sleep(200);
            assert.ok(!(await p.$('.ui-ob')), 'fermé');
            assert.ok(await p.$eval('.h-board [data-bd-layers]', b => b === document.activeElement), 'le focus revient au bouton');
        });
        await t('gardé après rechargement : masqué, verrouillé, calques, ordre', async () => {
            const z0 = (await cur()).map(i => [i.id, i.layer || '', i.z, !!i.hidden, !!i.locked]).sort();
            await save();
            const saved = (await B.api('board', {id: bid})).data.items.map(i => [i.id, i.layer || '', i.z, !!i.hidden, !!i.locked]).sort();
            assert.deepStrictEqual(saved, z0, 'enregistré tel quel');
            await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openBoardById, null, {timeout: 60000});
            await openBoard(bid);
            assert.ok(await p.$eval('.h-bi[data-bi="far"]', e => e.hidden), 'toujours masqué');
            assert.strictEqual((await byId('t1')).locked, true, 'toujours verrouillé');
            await openPanel();
            assert.deepStrictEqual(await rows('lA'), await stack('lA'));
            assert.deepStrictEqual(await rows(''), await stack(''));
            assert.ok(await p.$(`${row('far')}.is-hidden`));
        });
        await t('⤓ Exporter le tableau : la fenêtre commune → ses formats, + WebP ; un WebP produit ; 📤 le tableau en image vers la Présentation', async () => {
            await openBoard(bid);
            const go = async () => { await p.click('.h-board [data-bd-export]'); await p.click('.h-bd-pop [data-k="all"]'); await p.waitForSelector('dialog.ui-export[open]', {timeout: 10000}); };
            await go();
            const fm = await p.$$eval('dialog.ui-export[open] .ui-export-fmt', b => b.map(x => x.dataset.fmt));
            assert.deepStrictEqual(fm, ['pdf', 'png', 'jpg', 'print', 'file', 'file2', 'webp']);
            await p.evaluate(() => { window.__b = []; const o = URL.createObjectURL; URL.createObjectURL = b => { window.__b.push(b); return o.call(URL, b); }; });
            await p.click('dialog.ui-export[open] [data-fmt="webp"]'); await p.click('dialog.ui-export[open] [data-ui-go]');
            await p.waitForFunction(() => window.__b.some(b => b.type === 'image/webp'), null, {timeout: 20000});
            await go(); await p.waitForSelector('dialog.ui-export[open] [data-xp-tool="r-keynote"]', {timeout: 10000});
            await p.click('dialog.ui-export[open] [data-xp-tool="r-keynote"]'); await p.waitForSelector('.kn-dlg[open]', {timeout: 30000}); await sleep(400);
            const sh = await p.evaluate(() => JSON.parse(JSON.stringify(window.LCNDA_EXT.keynoteCurrent.show)));
            assert.ok(sh.slides[0].objs.some(o => o.t === 'image' && o.filename), 'le tableau est dans la présentation');
            await p.evaluate(() => document.querySelector('.kn-dlg[open]')?.close()); await sleep(300);
        });
        await t('390 px, mode sombre : une feuille en bas de l’écran, au design de l’app, rien ne déborde, tout se touche', async () => {
            await p.keyboard.press('Escape'); await sleep(150);
            await p.setViewportSize({width: 390, height: 844});
            await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark')); await sleep(300);
            await p.evaluate(() => document.querySelector('.h-board [data-bd-layers]').click()); await p.waitForSelector('.ui-ob .ui-ob-item'); await sleep(300);
            const d = await p.$eval('.ui-ob', el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return {sheet: el.classList.contains('is-sheet'), l: r.left, r: r.right, b: r.bottom, top: r.top, bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, sw: el.scrollWidth, cw: el.clientWidth}; });
            assert.ok(d.sheet, 'is-sheet'); assert.strictEqual(Math.round(d.l), 0); assert.strictEqual(Math.round(d.r), 390); assert.strictEqual(Math.round(d.b), 844);
            assert.ok(d.top > 150, 'laisse voir le tableau au-dessus : ' + d.top); assert.strictEqual(d.radius, '0px');
            assert.ok(d.sw <= d.cw + 1, 'rien ne déborde');
            const [r0, g0, b0] = d.bg.match(/\d+/g).map(Number); assert.ok(r0 + g0 + b0 < 200, 'fond sombre : ' + d.bg);
            const head = await p.$eval('.ui-ob-head', e => getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number).slice(0, 3).reduce((a, b) => a + b, 0)); assert.ok(head < 300, 'en-tête sombre aussi');
            const tg = await p.locator(`${row('n2')} [data-ob-toggle="hidden"]`).boundingBox(); assert.ok(tg.width >= 36 && tg.x + tg.width <= 390, 'bouton assez grand et dans l’écran');
            await p.click(`${row('n2')} [data-ob-pick]`); await sleep(200); assert.ok(await p.$(`${row('n2')}.is-sel`));
            if (shots) await p.screenshot({path: path.join(shots, 'tableau-elements-390-sombre.png')});
            await p.click('.ui-ob [data-ob-close]'); await sleep(150); assert.ok(!(await p.$('.ui-ob')));
            await p.setViewportSize({width: 1440, height: 900}); await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'light'));
        });
        await t('aucune erreur JS', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); }
    console.log(fails ? `✗ ${fails} échec(s)` : '✓ tout est bon');
    process.exit(fails ? 1 : 0);
})();
