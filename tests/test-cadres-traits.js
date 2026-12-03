#!/usr/bin/env node
/* ✏️ Les traits des cadres (assets/js/heritage-cadres.js, heritage-cadres-traits.js, assets/css/cadres.css, lib/cadres.php) :
 *    node tests/test-cadres-traits.js
 *  1. sans navigateur : les nouveaux traits dessinés (groupes Lignes / Motifs / Ornements), validés et posés en border-image ;
 *     le SVG d'un trait à soi assaini par liste blanche (script, on…, href, foreignObject, style, url(…), DOCTYPE : jetés ou refusés ; 8 Ko au plus) ;
 *  2. le serveur : cadre_clean garde chaque nouveau style et « perso:<id> », même dessin qu'à l'écran, même assainissement que le JS,
 *     cadre_inline d'un trait à soi ; la clé dans SITE_DEFAULT_KEYS (api.php et app.js), le script dans index.php, les traductions ;
 *  3. le navigateur (base de tests/prendre-depuis-seed.js) : les groupes fermés au départ, ouvert d'office celui du style choisi, ▸ / ▾
 *     accessibles ; chaque nouveau style a son aperçu et se pose ; « ✏️ Créer mon trait » : un trait vierge dessiné (rectangle, cercle,
 *     miroir), un trait « À partir de… » la vague, appliqués, rechargés ; renommer, dupliquer, supprimer et « ↶ Annuler » ; exporter puis
 *     importer un fichier ; un fichier piégé refusé ; le défaut du site assaini par le serveur ; la clé gardée par « toute l'app »
 *     (ext.settingsRegistry.isAllKey) ; « Nouveau trait » et ses options (outils, couleurs, opacité, pointillés, symétries, gomme, 🪣, ↶ ↷,
 *     retourner, grille, image SVG importée et nettoyée, copie, aperçus, poids) ; 390 px : rien ne déborde ; aucune erreur JavaScript.
 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');
const {spawnSync} = require('child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
let fails = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓ ' + name); } catch (e) { fails++; console.log('✗ ' + name + '\n  ' + String(e && e.stack || e).split('\n').slice(0, 10).join('\n  ')); } };
const J = v => JSON.parse(JSON.stringify(v));
const SHOTS = process.env.LCNDA_SHOTS || '';
const NEW = ['english', 'longdashdot', 'dwave', 'dotbar', 'chevrons', 'sqdots', 'cord', 'stars', 'hearts', 'flowers', 'crossstitch', 'ivy', 'laurel', 'wheat', 'artdeco', 'baroque', 'guilloche', 'postage', 'film', 'torn', 'ribbon'];
const BAD = /script|onload|onclick|href|foreignObject|style|url\(|javascript|<a[\s>]|image|use[\s>]/i;
/** des SVG piégés */
const TRAPS = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" onload="alert(1)"><script>alert(1)</script><rect width="10" height="10" fill="currentColor" onclick="alert(2)" style="fill:url(https://example.org/x)"/></svg>',
    '<svg viewBox="0 0 36 36"><foreignObject width="36" height="36"><div xmlns="http://www.w3.org/1999/xhtml"><img src="x" onerror="alert(1)"/></div></foreignObject><circle cx="5" cy="5" r="3"/></svg>',
    '<svg viewBox="0 0 36 36" xmlns:xlink="http://www.w3.org/1999/xlink"><a href="javascript:alert(1)"><rect width="9" height="9"/></a><use xlink:href="#x"/><image href="https://example.org/x.png"/><path d="M0 0 L5 5" fill="url(#g)" stroke="currentColor"/></svg>',
    '<svg viewBox="0 0 36 36"><rect width="4" height="4" transform="translate(1,2) url(x)" fill="#ff0000"/><g fill="javascript:alert(1)"><line x1="0" y1="0" x2="3" y2="3" stroke="currentColor"/></g></svg>',
];
const REFUSED = ['<!DOCTYPE svg [<!ENTITY x "y">]><svg viewBox="0 0 36 36"><rect width="3" height="3"/></svg>', '<rect width="3" height="3"/>', '<svg viewBox="0 0 36 36"><g></svg>',
    '<svg><rect width="3" height="3"/></svg>', '<svg viewBox="0 0 36 36"></svg><svg viewBox="0 0 36 36"></svg>', `<svg viewBox="0 0 36 36">${'<rect width="1" height="1" fill="currentColor"/>'.repeat(200)}</svg>`, '<svg viewBox="0 0 36 36"><rect < /></svg>'];

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const window = {LCNDA_EXT: {}};
    vm.createContext(Object.assign(window, {window, console}));
    vm.runInContext(read('assets/js/heritage-cadres.js'), window);
    const C = window.LCNDA_EXT.cadres, TR = C.traits;
    let jsClean = {};

    await t('les nouveaux traits : ≥ 20 de plus, rangés en groupes (Lignes, Motifs, Ornements), validés, posés en border-image (sans guillemet double)', () => {
        const keys = C.DRAWN.map(d => d.k);
        NEW.forEach(k => assert.ok(keys.includes(k), k));
        assert.ok(C.DRAWN.length >= 42, 'au moins 42 traits dessinés : ' + C.DRAWN.length);
        assert.deepStrictEqual(J(C.DRAWN_GROUPS).map(g => g.k), ['l', 'm', 'n']);
        C.DRAWN.forEach(d => assert.ok(['l', 'm', 'n'].includes(d.group), d.k + ' : un groupe'));
        ['l', 'm', 'n'].forEach(g => assert.ok(C.DRAWN.filter(d => d.group === g).length >= 10, g + ' : au moins 10'));
        NEW.forEach(k => {
            assert.strictEqual(C.clean({bs: k}).bs, k, k);
            const a = C.attrs({bs: k, bc: 'rouge'}); assert.match(a.cls, /has-cadre-bi/, k); assert.match(a.css, /--cadre-bi:url\('data:image\/svg\+xml,/, k); assert.ok(!a.css.includes('"'), k);
            assert.match(C.inline({bs: k, bc: 'rouge', bw: 4}), /^border:4px solid #d0182f;border-image:url\(/, k);
            assert.ok(!/<script|on\w+=/i.test(C.drawnSvg(k, '#d0182f')), k);
        });
    });
    await t('SVG d’un trait à soi : liste blanche (script, on…, href, foreignObject, style, url(…) jetés), réécrit, 8 Ko au plus', () => {
        TRAPS.forEach((s, i) => { const c = TR.cleanSvg(s); assert.ok(c.startsWith('<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">'), i + ' : ' + c); assert.ok(!BAD.test(c), i + ' : ' + c); assert.strictEqual(TR.cleanSvg(c), c, i + ' : stable'); });
        assert.match(TR.cleanSvg(TRAPS[0]), /<rect width="10" height="10" fill="currentColor"\/>/, 'la forme reste, sans ses attributs piégés');
        assert.match(TR.cleanSvg(TRAPS[3]), /<line x1="0" y1="0" x2="3" y2="3" stroke="currentColor"\/>/, 'ce qu’il y a sous un attribut refusé reste');
        REFUSED.forEach((s, i) => assert.strictEqual(TR.cleanSvg(s), '', 'refusé ' + i));
        assert.strictEqual(TR.cleanSvg('<svg viewBox="0 0 36 36">' + '<rect width="1" height="1" fill="currentColor"/>'.repeat(170) + '</svg>'), '', '> 8 Ko : refusé');
        assert.strictEqual(TR.clean({id: 'x1', nom: 'Piège', svg: TRAPS[1]}).svg.includes('foreignObject'), false);
        assert.strictEqual(TR.clean({id: 'X!', svg: TRAPS[0]}), null, 'id refusé');
        assert.strictEqual(TR.clean({id: 'a', svg: '<svg viewBox="0 0 36 36"><rect/>'}), null, 'SVG mal fermé');
        assert.deepStrictEqual(J(TR.clean({id: 'a', nom: '  <b>Bord</b>\u0007 ', svg: '<svg viewBox="0 0 30 30"/>', tranche: 99})), {id: 'a', nom: 'bBord/b', svg: '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 30 30"/>', tranche: 15}, 'nom nettoyé, tranche bornée');
        const tile = TR.tile('wave'); assert.ok(tile && !/use|href|defs/.test(tile), 'une tuile simple (sans <use>)'); assert.strictEqual(TR.cleanSvg(tile), tile);
        C.DRAWN.forEach(d => assert.ok(TR.tile(d.k), d.k + ' : « À partir de… » possible'));
        assert.deepStrictEqual(J(C.clean({bs: 'perso:abc123'})), {bs: 'perso:abc123'}); ['perso:', 'perso:../x', 'perso:ABC', 'perso:a;b', 'Perso:abc'].forEach(v => assert.deepStrictEqual(J(C.clean({bs: v})), {}, v));
        assert.strictEqual(C.inline({bs: 'perso:inconnu', bw: 3}), 'border:3px solid #080808', 'un trait inconnu ici : un trait plein');
        jsClean = Object.fromEntries([...TRAPS, ...REFUSED, tile, TR.tile('ribbon'), TR.tile('photo')].map((s, i) => [String(i), [s, TR.cleanSvg(s)]]));
    });

    /* ═════════ 2. le serveur et les fichiers ═════════ */
    const php = findPhp([devBundledPhp()]) || 'php';
    await t('serveur : chaque nouveau style et « perso:<id> » gardés, même dessin, même assainissement que le JS, cadre_inline d’un trait à soi', () => {
        const css = Object.fromEntries(C.DRAWN.map(d => [d.k, C.drawnCss(d.k, '#d0182f')]));
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/cadres.php'; $j = json_decode(stream_get_contents(STDIN), true);
            $bad = []; foreach ($j['css'] as $k => $v) { if (cadre_drawn_css($k, '#d0182f') !== $v || (cadre_clean(['bs' => $k])['bs'] ?? '') !== $k) { $bad[] = $k; } }
            $svg = []; foreach ($j['svg'] as $i => [$in, $out]) { if (cadre_trait_svg_clean($in) !== $out) { $svg[] = [$i, cadre_trait_svg_clean($in), $out]; } }
            $tile = $j['svg']['11'][1];
            cadre_traits_set([['id' => 'abc', 'nom' => 'Le mien', 'svg' => $tile, 'tranche' => 12], ['id' => 'bad!', 'svg' => $tile], ['id' => 'x', 'svg' => '<rect/>']]);
            echo json_encode(['bad' => $bad, 'svg' => $svg, 'perso' => cadre_clean(['bs' => 'perso:abc']), 'evil' => [cadre_clean(['bs' => 'perso:../x']), cadre_clean(['bs' => 'perso:A'])],
                'inline' => cadre_inline(['bs' => 'perso:abc', 'bc' => 'rouge', 'bw' => 4]), 'none' => cadre_inline(['bs' => 'perso:zz', 'bw' => 3]),
                'list' => cadre_traits_clean([['id' => 'a1', 'nom' => '<i>x</i>', 'svg' => $j['svg']['0'][0]], ['id' => 'a1', 'svg' => $tile], 'x']),
                'attr' => cadre_from_attr(cadre_to_attr(['bs' => 'perso:abc', 'bw' => 2]))]);`], {cwd: root, encoding: 'utf8', input: JSON.stringify({css, svg: jsClean})});
        assert.strictEqual(r.status, 0, r.stderr + r.stdout);
        const o = JSON.parse(r.stdout);
        assert.deepStrictEqual(o.bad, [], 'chaque style : gardé et même dessin');
        assert.deepStrictEqual(o.svg, [], 'même assainissement que le JS');
        assert.deepStrictEqual(o.perso, {bs: 'perso:abc'}); assert.deepStrictEqual(o.evil, [[], []]);
        const want = C.traits.css({svg: jsClean['11'][1], tranche: 12}, '#d0182f');
        assert.strictEqual(o.inline, `border:4px solid #d0182f;border-image:${want}`, 'même border-image qu’à l’écran');
        assert.strictEqual(o.none, 'border:3px solid #080808');
        assert.strictEqual(o.list.length, 1, 'doublon et intrus jetés'); assert.strictEqual(o.list[0].nom, 'ix/i'); assert.ok(!BAD.test(o.list[0].svg));
        assert.deepStrictEqual(o.attr, {bw: 2, bs: 'perso:abc'});
    });
    await t('fichiers : script dans index.php, clé dans SITE_DEFAULT_KEYS (api.php et app.js), traductions', () => {
        assert.match(read('index.php'), /heritage-cadres-traits\.js\?v=\d+/);
        assert.ok(read('api.php').includes("'genealogie-cadres-traits'"), 'api.php');
        assert.ok(read('assets/js/app.js').match(/const SITE_DEFAULT_KEYS = \[([\s\S]*?)\];/)[1].includes("'genealogie-cadres-traits'"), 'app.js');
        const en = JSON.parse(read('assets/i18n/en.json')), all = JSON.stringify(en);
        ['Ornaments', 'Create my line', 'Thick-and-thin rule', 'Torn paper', 'Mirror in the 4 corners', 'My lines'].forEach(s => assert.ok(all.includes(s), s));
    });

    /* ═════════ 3. le navigateur ═════════ */
    const {start, sleep} = require('./prendre-depuis-seed.js');
    const B = await start();
    const p = B.page;
    const errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-traits-'));
    const shot = async name => { if (SHOTS) await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    /** ouvre le panneau du cadre sur une boîte d'essai */
    const openPop = async (style = {}) => {
        await p.evaluate(st => {
            const C = window.LCNDA_EXT.cadres; C.close();
            let box = document.getElementById('tr-box');
            if (!box) { box = document.createElement('div'); box.id = 'tr-box'; box.style.cssText = 'position:fixed;left:20px;top:90px;width:220px;height:90px;z-index:5;background:var(--card-bg, #fff)'; box.textContent = 'Essai'; document.body.appendChild(box); }
            C.apply(box, st); window.__cur = st;
            C.editor(box, st, s => { window.__cur = s; }, {preview: box, title: 'Essai'});
        }, style);
        await p.waitForSelector('.cadre-pop');
    };
    const boxImg = () => p.$eval('#tr-box', el => getComputedStyle(el).borderImageSource);
    const traits = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-traits') || '[]'));
    const grpState = () => p.$$eval('.cadre-pop [data-cadre-grp]', bs => bs.map(b => [b.dataset.cadreGrp, b.tagName, b.getAttribute('aria-expanded'), document.getElementById(b.getAttribute('aria-controls'))?.hidden, b.textContent.trim().slice(0, 1)]));
    /** dessine dans la tuile : d'un point à un autre (en fraction de la tuile) */
    const drawOn = async (a, b) => {
        const r = await p.$eval('.cadre-tr-dlg [data-tr-canvas]', el => { const q = el.getBoundingClientRect(); return {x: q.left, y: q.top, w: q.width, h: q.height}; });
        await p.mouse.move(r.x + a[0] * r.w, r.y + a[1] * r.h); await p.mouse.down();
        await p.mouse.move(r.x + (a[0] + b[0]) / 2 * r.w, r.y + (a[1] + b[1]) / 2 * r.h, {steps: 3});
        await p.mouse.move(r.x + b[0] * r.w, r.y + b[1] * r.h, {steps: 3}); await p.mouse.up();
    };
    try {
        await p.evaluate(() => { localStorage.removeItem('genealogie-cadres-traits'); window.LCNDA_APP.setModule('accueil'); });
        await sleep(800);
        await t('groupes : fermés au départ (▸), boutons aria-expanded ; ouvert d’office celui du style choisi ; « Classiques » toujours là', async () => {
            await openPop({});
            assert.deepStrictEqual(await grpState(), [['l', 'BUTTON', 'false', true, '▸'], ['m', 'BUTTON', 'false', true, '▸'], ['n', 'BUTTON', 'false', true, '▸'], ['mine', 'BUTTON', 'false', true, '▸']]);
            assert.ok(await p.isVisible('.cadre-pop [data-cadre-set="bs"][data-v="dashed"]'), 'Classiques ouverts');
            assert.ok(!(await p.isVisible('.cadre-pop [data-cadre-set="bs"][data-v="stars"]')), 'Motifs fermés');
            await openPop({bs: 'stars', bw: 5});
            assert.deepStrictEqual((await grpState()).map(x => x.slice(2)), [['false', true, '▸'], ['true', false, '▾'], ['false', true, '▸'], ['false', true, '▸']], 'Motifs ouverts : ils ont les étoiles');
            assert.ok(await p.isVisible('.cadre-pop [data-cadre-set="bs"][data-v="stars"][aria-pressed="true"]'));
            await p.focus('.cadre-pop [data-cadre-grp="n"]'); await p.keyboard.press('Enter');
            assert.strictEqual(await p.getAttribute('.cadre-pop [data-cadre-grp="n"]', 'aria-expanded'), 'true', 'au clavier');
            await p.click('.cadre-pop [data-cadre-grp="m"]');
            assert.strictEqual(await p.getAttribute('.cadre-pop [data-cadre-grp="m"]', 'aria-expanded'), 'false', 'refermé à la main');
            await p.click('.cadre-pop [data-cadre-set="bs"][data-v="artdeco"]');
            assert.match(await boxImg(), /svg/, 'posé en direct');
            assert.deepStrictEqual((await grpState()).map(x => x[2]), ['false', 'false', 'true', 'false'], 'après le choix : Ornements ouverts, Motifs restent fermés');
            assert.deepStrictEqual(J(await p.evaluate(() => window.__cur)), {bs: 'artdeco', bw: 5});
            await shot('traits-groupes');
        });
        await t('chaque nouveau style a son aperçu dans la grille et se pose en border-image visible', async () => {
            await openPop({});
            for (const g of ['l', 'm', 'n']) await p.click(`.cadre-pop [data-cadre-grp="${g}"]`);
            const tiles = await p.$$eval('.cadre-pop .cadre-bsx button[data-v]', bs => Object.fromEntries(bs.map(b => [b.dataset.v, (b.querySelector('i')?.getAttribute('style') || '').includes('border-image:url(') && b.offsetWidth > 0])));
            NEW.forEach(k => assert.ok(tiles[k], k + ' : son aperçu'));
            const r = await p.evaluate(keys => { const C = window.LCNDA_EXT.cadres, box = document.getElementById('tr-box'); const out = keys.map(k => { C.apply(box, {bs: k, bw: 6, bc: 'rouge'}); const c = getComputedStyle(box); return [k, c.borderImageSource.includes('svg'), c.borderTopStyle, c.borderTopWidth]; }); C.apply(box, {}); return out; }, NEW);
            r.forEach(([k, img, st, w]) => { assert.ok(img, k); assert.strictEqual(st, 'solid', k); assert.strictEqual(w, '6px', k); });
            await shot('traits-tous-ouverts');
        });
        let blankId = '', waveId = '';
        await t('✏️ Créer mon trait — vierge : rectangle, cercle en miroir, nom ; « Enregistrer et utiliser » → appliqué', async () => {
            await openPop({bw: 8, bc: 'rouge'});
            await p.click('.cadre-pop [data-cadre-grp="mine"]');
            assert.match(await p.textContent('.cadre-pop [data-cadre-trait]'), /Créer mon trait/);
            await p.click('.cadre-pop [data-cadre-trait]');
            await p.waitForSelector('dialog.cadre-tr-dlg[open]');
            assert.ok(await p.$('.cadre-pop'), 'le panneau du cadre reste ouvert dessous');
            await p.click('.cadre-tr-dlg [data-tr-blank]');
            await p.waitForSelector('.cadre-tr-dlg [data-tr-canvas]');
            await drawOn([0.05, 0.05], [0.3, 0.3]); // un rectangle dans le coin
            await p.click('.cadre-tr-dlg [data-tr-tool="circle"]');
            await p.selectOption('.cadre-tr-dlg [data-tr-sym]', 'mirror');
            await drawOn([0.5, 0.15], [0.5, 0.25]); // un cercle en haut, en miroir
            await p.click('.cadre-tr-dlg [data-tr-tool="line"]');
            await drawOn([0.1, 0.9], [0.9, 0.9]);
            await p.click('.cadre-tr-dlg [data-tr-eundo]'); // ↶ la ligne
            await p.fill('.cadre-tr-dlg [data-tr-nom]', 'Mon essai');
            assert.match(await p.$eval('.cadre-tr-dlg [data-tr-pv]', el => getComputedStyle(el).borderImageSource), /svg/, 'aperçu en direct');
            await shot('traits-editeur');
            await p.click('.cadre-tr-dlg [data-tr-saveuse]');
            await p.waitForSelector('dialog.cadre-tr-dlg', {state: 'detached'});
            const l = await traits();
            assert.strictEqual(l.length, 1); blankId = l[0].id;
            assert.strictEqual(l[0].nom, 'Mon essai'); assert.strictEqual(l[0].tranche, 12);
            assert.match(l[0].svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="36" height="36" viewBox="0 0 36 36"><rect x="\d+" y="\d+" width="\d+" height="\d+" fill="currentColor"\/><g><circle /);
            assert.match(l[0].svg, /matrix\(-1 0 0 -1 36 36\)/, 'miroir aux 4 coins'); assert.ok(!/<line/.test(l[0].svg), '↶ a retiré la ligne');
            assert.deepStrictEqual(J(await p.evaluate(() => window.__cur)), {bw: 8, bc: 'rouge', bs: 'perso:' + blankId});
            assert.match(await boxImg(), /svg/, 'appliqué');
            assert.match(decodeURIComponent(await boxImg()), /#d0182f/, 'la couleur choisie remplace currentColor');
            assert.strictEqual(await p.getAttribute(`.cadre-pop [data-cadre-set="bs"][data-v="perso:${blankId}"]`, 'aria-pressed'), 'true', 'dans « Mes traits », choisi');
            assert.strictEqual(await p.getAttribute('.cadre-pop [data-cadre-grp="mine"]', 'aria-expanded'), 'true');
        });
        await t('✏️ « À partir de… » la vague : prérempli avec son dessin, enregistré, appliqué', async () => {
            await p.click('.cadre-pop [data-cadre-trait]'); await p.waitForSelector('dialog.cadre-tr-dlg[open]');
            await p.selectOption('.cadre-tr-dlg [data-tr-from]', 'wave');
            await p.click('.cadre-tr-dlg [data-tr-fromgo]');
            await p.waitForSelector('.cadre-tr-dlg [data-tr-canvas]');
            assert.match(await p.innerHTML('.cadre-tr-dlg [data-tr-art]'), /<path d="M0 6 Q12 -1 24 6 T48 6"/, 'la vague est là');
            assert.match(await p.inputValue('.cadre-tr-dlg [data-tr-nom]'), /Vague/);
            await p.click('.cadre-tr-dlg [data-tr-tool="rect"]');
            await drawOn([0.45, 0.45], [0.55, 0.55]);
            await p.click('.cadre-tr-dlg [data-tr-saveuse]');
            await p.waitForSelector('dialog.cadre-tr-dlg', {state: 'detached'});
            const l = await traits(); assert.strictEqual(l.length, 2); waveId = l[1].id;
            assert.strictEqual(l[1].svg.split('viewBox="0 0 72 72"').length, 2, 'la tuile de la vague (72)');
            assert.match(l[1].svg, /T48 6/); assert.match(l[1].svg, /<rect x="3\d"/);
            assert.strictEqual((await p.evaluate(() => window.__cur)).bs, 'perso:' + waveId);
            await p.click('.cadre-pop .cadre-foot [data-cadre-close]');
        });
        await t('renommer, ⧉ dupliquer, 🗑 supprimer sans confirmation, « ↶ Annuler »', async () => {
            await p.evaluate(() => window.LCNDA_EXT.cadresTraits.open({}));
            await p.waitForSelector('dialog.cadre-tr-dlg[open] .cadre-tr-list');
            const names0 = (await traits()).map(x => x.nom);
            await p.fill(`.cadre-tr-dlg [data-tr-name="${blankId}"]`, 'Bord de fête');
            await p.$eval(`.cadre-tr-dlg [data-tr-name="${blankId}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true})));
            assert.strictEqual((await traits())[0].nom, 'Bord de fête');
            await p.click(`.cadre-tr-dlg [data-tr-dup="${blankId}"]`);
            let l = await traits(); assert.strictEqual(l.length, 3); assert.strictEqual(l[1].nom, 'Bord de fête (copie)'); assert.strictEqual(l[1].svg, l[0].svg); assert.notStrictEqual(l[1].id, blankId);
            await p.click(`.cadre-tr-dlg [data-tr-del="${l[1].id}"]`);
            assert.strictEqual((await traits()).length, 2, 'supprimé tout de suite');
            await p.click(`.cadre-tr-dlg [data-tr-del="${waveId}"]`);
            assert.deepStrictEqual((await traits()).map(x => x.id), [blankId]);
            await p.click('.cadre-tr-dlg [data-tr-undo]');
            assert.deepStrictEqual((await traits()).map(x => x.id), [blankId, waveId], '↶ remet le trait supprimé');
            for (let i = 0; i < 3; i++) await p.click('.cadre-tr-dlg [data-tr-undo]'); // ↶ la 1re suppression, ↶ la copie, ↶ le nom
            assert.ok(await p.isDisabled('.cadre-tr-dlg [data-tr-undo]'), 'plus rien à annuler');
            l = await traits(); assert.deepStrictEqual(l.map(x => x.nom), names0, '↶ ↶ : copie retirée, ancien nom'); assert.strictEqual(l.length, 2);
            await shot('traits-liste');
        });
        await t('⤓ exporter puis ⤒ importer un fichier ; un fichier piégé est nettoyé ou refusé', async () => {
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click(`.cadre-tr-dlg [data-tr-export="${blankId}"]`)]);
            const f = path.join(tmp, 'export.json'); await dl.saveAs(f);
            const o = JSON.parse(fs.readFileSync(f, 'utf8'));
            assert.strictEqual(o.format, 'lcnda-cadre-trait'); assert.strictEqual(o.nom, 'Mon essai'); assert.strictEqual(o.svg, (await traits())[0].svg);
            await p.setInputFiles('.cadre-tr-dlg [data-tr-file]', f);
            await p.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cadres-traits') || '[]').length === 3);
            const l = await traits(); assert.strictEqual(l[2].svg, l[0].svg); assert.notStrictEqual(l[2].id, l[0].id);
            const evil = path.join(tmp, 'piege.svg'); fs.writeFileSync(evil, TRAPS[0]);
            await p.setInputFiles('.cadre-tr-dlg [data-tr-file]', evil);
            await p.waitForFunction(() => JSON.parse(localStorage.getItem('genealogie-cadres-traits') || '[]').length === 4);
            const e = (await traits())[3]; assert.strictEqual(e.nom, 'piege'); assert.ok(!BAD.test(e.svg), e.svg);
            const evil2 = path.join(tmp, 'piege.json'); fs.writeFileSync(evil2, JSON.stringify({nom: 'x', svg: REFUSED[0]}));
            await p.setInputFiles('.cadre-tr-dlg [data-tr-file]', evil2);
            await p.waitForSelector('.cadre-tr-dlg .cadre-tr-msg');
            assert.match(await p.textContent('.cadre-tr-dlg .cadre-tr-msg'), /pas un trait/); assert.strictEqual((await traits()).length, 4, 'refusé');
            await p.evaluate(id => { const C = window.LCNDA_EXT.cadres.traits; C.write(C.read().slice(0, 2)); }, null);
            await p.click('.cadre-tr-dlg .modal-actions [data-tr-x]'); await p.waitForSelector('dialog.cadre-tr-dlg', {state: 'detached'});
        });
        await t('un trait piégé glissé dans le réglage (localStorage) est nettoyé à la lecture', async () => {
            const r = await p.evaluate(traps => {
                const C = window.LCNDA_EXT.cadres, before = localStorage.getItem('genealogie-cadres-traits');
                localStorage.setItem('genealogie-cadres-traits', JSON.stringify([{id: 'zz', nom: 'P', svg: traps[0]}, {id: 'yy', svg: traps[1]}, {id: '<x>', svg: traps[0]}]));
                const l = C.traits.read(); localStorage.setItem('genealogie-cadres-traits', before); C.traits.read();
                return l;
            }, TRAPS);
            assert.deepStrictEqual(r.map(x => x.id), ['zz', 'yy']); r.forEach(x => assert.ok(!BAD.test(x.svg), x.svg));
        });
        await t('rechargé : les traits restent, appliqués et nommés ; la clé est gardée par « toute l’app » (isAllKey)', async () => {
            await p.reload(); await p.waitForFunction(() => window.LCNDA_EXT?.cadres?.traits && window.LCNDA_EXT?.cadresTraits && window.LCNDA_EXT?.settingsRegistry, null, {timeout: 60000});
            const r = await p.evaluate(([a, b]) => {
                const C = window.LCNDA_EXT.cadres, box = document.createElement('div'); box.style.cssText = 'width:200px;height:80px'; document.body.appendChild(box);
                C.apply(box, {bs: 'perso:' + a, bw: 6, bc: 'bleuclair'}); const one = getComputedStyle(box).borderImageSource;
                C.apply(box, {bs: 'perso:' + b, bw: 6}); const two = getComputedStyle(box).borderImageSource; box.remove();
                return {one, two, n: C.traits.read().length, lab: C.label({bs: 'perso:' + a, bw: 2}), all: window.LCNDA_EXT.settingsRegistry.isAllKey('genealogie-cadres-traits'), why: window.LCNDA_EXT.settingsRegistry.whyNot('genealogie-cadres-traits')};
            }, [blankId, waveId]);
            assert.strictEqual(r.n, 2); assert.match(r.one, /svg/); assert.match(decodeURIComponent(r.one), /#3c78d8/); assert.match(decodeURIComponent(r.two), /T48 6/);
            assert.match(r.lab, /Mon essai/); assert.strictEqual(r.all, true, 'isAllKey'); assert.strictEqual(r.why, '');
            await openPop({bs: 'perso:' + waveId});
            assert.strictEqual(await p.getAttribute('.cadre-pop [data-cadre-grp="mine"]', 'aria-expanded'), 'true', 'Mes traits ouverts d’office (le style choisi est dedans)');
            assert.strictEqual(await p.$$eval('.cadre-pop [data-cadre-grpbox="mine"] [data-cadre-set="bs"]', x => x.length), 2);
            await p.click('.cadre-pop .cadre-foot [data-cadre-close]');
        });
        await t('défaut du site : le serveur garde la clé et repasse chaque SVG par la liste blanche', async () => {
            const r = await p.evaluate(async traps => {
                const A = window.LCNDA_APP, v = JSON.stringify([{id: 'ok1', nom: 'Bon', svg: traps[2], tranche: 9}, {id: 'BAD', svg: traps[0]}, {id: 'ko', svg: '<rect/>'}]);
                await A.api('save_site_defaults', {}, {method: 'POST', body: {settings: {'genealogie-cadres-traits': v}}});
                const s = (await A.api('bootstrap')).siteDefaults.settings['genealogie-cadres-traits'];
                await A.api('save_site_defaults', {}, {method: 'POST', body: {settings: {}}});
                return s;
            }, TRAPS);
            const l = JSON.parse(r); assert.deepStrictEqual(l.map(x => [x.id, x.nom, x.tranche]), [['ok1', 'Bon', 9]]); assert.ok(!BAD.test(l[0].svg), l[0].svg);
        });
        await t('✏️ Nouveau trait — plus d’options : ellipse, courbe, polygone en étoile, pinceau rond, couleurs à soi, opacité, pointillés, lissé, symétries, gomme, 🪣, ↶ ↷, retourner, grille, import SVG nettoyé, copie, aperçus, poids', async () => {
            const before = await traits();
            try {
            await p.evaluate(() => { window.__used = null; window.LCNDA_EXT.cadresTraits.open({color: '#0b5394', onUse: id => { window.__used = id; }}); });
            await p.waitForSelector('dialog.cadre-tr-dlg[open]'); await p.click('.cadre-tr-dlg [data-tr-blank]'); await p.waitForSelector('.cadre-tr-dlg [data-tr-canvas]');
            const art = () => p.innerHTML('.cadre-tr-dlg [data-tr-art]');
            const n = async () => (await art()).match(/<(?:rect|circle|ellipse|line|path|polyline|polygon|g)\b/g)?.length || 0;
            const tops = () => p.$eval('.cadre-tr-dlg [data-tr-art]', g => g.children.length);
            const tool = async k => { await p.click(`.cadre-tr-dlg [data-tr-tool="${k}"]`); assert.strictEqual(await p.getAttribute(`.cadre-tr-dlg [data-tr-tool="${k}"]`, 'aria-pressed'), 'true', k); };
            // les outils : 10, chacun avec son aide sous la tuile
            assert.deepStrictEqual(await p.$$eval('.cadre-tr-dlg [data-tr-tool]', b => b.map(x => x.dataset.trTool)), ['rect', 'circle', 'ellipse', 'line', 'curve', 'path', 'polygon', 'dot', 'bucket', 'eraser']);
            assert.match(await p.textContent('.cadre-tr-dlg [data-tr-help]'), /Glisse d’un coin à l’autre/);
            await tool('ellipse'); await drawOn([0.05, 0.05], [0.3, 0.2]);
            assert.match(await art(), /^<ellipse cx="[\d.]+" cy="[\d.]+" rx="[\d.]+" ry="[\d.]+" fill="currentColor"><\/ellipse>$/, 'ellipse remplie, couleur du cadre');
            // une couleur à soi pour le trait, à demi transparent, en tirets, bout carré
            await p.selectOption('.cadre-tr-dlg [data-tr-colmode="stroke"]', 'pick');
            await p.$eval('.cadre-tr-dlg [data-tr-col="stroke"]', i => { i.value = '#d0182f'; i.dispatchEvent(new Event('change', {bubbles: true})); });
            await p.$eval('.cadre-tr-dlg [data-tr-op]', i => { i.value = '50'; i.dispatchEvent(new Event('input', {bubbles: true})); i.dispatchEvent(new Event('change', {bubbles: true})); });
            assert.match(await p.textContent('.cadre-tr-dlg [data-tr-opo]'), /50 %/);
            await p.selectOption('.cadre-tr-dlg [data-tr-dash]', 'dash'); await p.selectOption('.cadre-tr-dlg [data-tr-cap]', 'square');
            await tool('line'); await drawOn([0.1, 0.5], [0.9, 0.5]);
            assert.match(await art(), /<line x1="4" y1="18" x2="32" y2="18" stroke="#d0182f" stroke-width="2" stroke-linecap="square" stroke-dasharray="6 4" opacity="0.5"><\/line>/);
            // remis à la couleur du cadre, plein, opaque
            await p.selectOption('.cadre-tr-dlg [data-tr-colmode="stroke"]', ''); await p.selectOption('.cadre-tr-dlg [data-tr-dash]', '');
            await p.$eval('.cadre-tr-dlg [data-tr-op]', i => { i.value = '100'; i.dispatchEvent(new Event('change', {bubbles: true})); });
            // polygone : une étoile à 6 branches (12 pointes)
            await tool('polygon'); await p.fill('.cadre-tr-dlg [data-tr-sides]', '6'); await p.dispatchEvent('.cadre-tr-dlg [data-tr-sides]', 'change'); await p.check('.cadre-tr-dlg [data-tr-star]');
            await drawOn([0.75, 0.25], [0.75, 0.1]);
            const poly = /<polygon points="([^"]+)" fill="currentColor"><\/polygon>/.exec(await art()); assert.ok(poly, await art()); assert.strictEqual(poly[1].split(' ').length, 12, 'étoile : 12 pointes');
            // courbe en miroir gauche-droite
            await p.selectOption('.cadre-tr-dlg [data-tr-sym]', 'h'); await tool('curve'); await drawOn([0.1, 0.8], [0.3, 0.8]);
            assert.match(await art(), /<g><path d="M4 29Q[\d. -]+ 11 29" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"><\/path><g transform="matrix\(-1 0 0 1 36 0\)"><path d="M4 29Q/, 'courbe + miroir gauche-droite');
            await p.selectOption('.cadre-tr-dlg [data-tr-sym]', '');
            // tracé lissé : des courbes (Q) ; décoché : une ligne brisée
            await tool('path'); await drawOn([0.4, 0.6], [0.6, 0.7]);
            assert.match(await art(), /<path d="M[\d. ]+(?:Q[\d. ]+)+L[\d. ]+" fill="none"[^>]*stroke-linejoin="round"/, 'tracé lissé');
            await p.uncheck('.cadre-tr-dlg [data-tr-smooth]'); await drawOn([0.4, 0.4], [0.6, 0.45]);
            assert.match(await art(), /<polyline points="[^"]+" fill="none"/, 'tracé non lissé');
            // pinceau rond : un clic = un point de la taille de l'épaisseur
            await tool('dot'); const r0 = await p.$eval('.cadre-tr-dlg [data-tr-canvas]', el => { const q = el.getBoundingClientRect(); return {x: q.left, y: q.top, w: q.width, h: q.height}; });
            await p.mouse.click(r0.x + 0.5 * r0.w, r0.y + 0.9 * r0.h);
            assert.match(await art(), /<circle cx="18" cy="32\.5" r="1" fill="currentColor"><\/circle>$/, 'un point rond');
            const k7 = await tops(); assert.strictEqual(k7, 7, 'sept formes');
            // ⌫ gomme sur l'ellipse, ↶ la remet, ↷ la reprend
            await tool('eraser'); await p.mouse.click(r0.x + (0.05 + 0.3) / 2 * r0.w, r0.y + (0.05 + 0.2) / 2 * r0.h);
            assert.strictEqual(await tops(), 6); assert.ok(!/<ellipse/.test(await art()), 'ellipse effacée');
            await p.click('.cadre-tr-dlg [data-tr-eundo]'); assert.match(await art(), /^<ellipse/, '↶ la remet');
            await p.click('.cadre-tr-dlg [data-tr-eredo]'); assert.ok(!/<ellipse/.test(await art()), '↷ l’efface de nouveau');
            await p.keyboard.press('Control+z'); assert.match(await art(), /^<ellipse/, 'Ctrl+Z');
            await p.keyboard.press('Control+y'); assert.ok(!/<ellipse/.test(await art()), 'Ctrl+Y');
            assert.ok(await p.isDisabled('.cadre-tr-dlg [data-tr-eredo]'), 'plus rien à rétablir');
            // 🪣 remplir : un rectangle en contour devient vert
            await tool('rect'); await p.uncheck('.cadre-tr-dlg [data-tr-fill]'); await drawOn([20 / 36, 2 / 36], [30 / 36, 10 / 36]);
            assert.match(await art(), /<rect x="20" y="2" width="10" height="8" fill="none" stroke="currentColor" stroke-width="2"><\/rect>$/);
            await p.selectOption('.cadre-tr-dlg [data-tr-colmode="fill"]', 'pick');
            await p.$eval('.cadre-tr-dlg [data-tr-col="fill"]', i => { i.value = '#2b8a3e'; i.dispatchEvent(new Event('change', {bubbles: true})); });
            await tool('bucket'); await p.mouse.click(r0.x + 20 / 36 * r0.w, r0.y + 6 / 36 * r0.h);
            assert.match(await art(), /<rect x="20" y="2" width="10" height="8" fill="#2b8a3e" stroke="currentColor" stroke-width="2"><\/rect>$/, '🪣 rempli de la couleur choisie');
            // retourner tout le dessin : deux fois = comme avant (pas de groupes empilés)
            const a0 = await art();
            await p.click('.cadre-tr-dlg [data-tr-flip="h"]'); const a1 = await art();
            assert.notStrictEqual(a1, a0); assert.match(a1, /^<g transform="matrix\(-1 0 0 1 36 0\)">/);
            await p.click('.cadre-tr-dlg [data-tr-flip="h"]'); assert.strictEqual(await art(), a0, 'retourné deux fois : comme avant');
            for (let i = 0; i < 4; i++) await p.click('.cadre-tr-dlg [data-tr-flip="r"]');
            assert.strictEqual(await art(), a0, 'quatre quarts de tour : comme avant');
            // la grille : pas de 2, aimantée → des coordonnées paires ; sans aimant → au dixième
            await p.selectOption('.cadre-tr-dlg [data-tr-grid]', '2'); await tool('rect'); await p.check('.cadre-tr-dlg [data-tr-fill]');
            await drawOn([0.62, 0.62], [0.71, 0.73]);
            const g2 = /<rect x="(\d+)" y="(\d+)" width="(\d+)" height="(\d+)" fill="#2b8a3e"><\/rect>$/.exec(await art()); assert.ok(g2, await art()); g2.slice(1).forEach(v => assert.strictEqual(Number(v) % 2, 0, 'pas de 2 : ' + g2[0]));
            await p.click('.cadre-tr-dlg [data-tr-eundo]');
            // ⤒ une image SVG piégée : nettoyée (ni script ni onload), posée dans la tuile
            const svgF = path.join(tmp, 'motif.svg'); fs.writeFileSync(svgF, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 50" onload="window.__pwn=1"><script>window.__pwn=2</script><path d="M0 0L100 0L50 50Z" fill="currentColor" onclick="window.__pwn=3" style="fill:url(https://example.org/x)"/><a href="javascript:window.__pwn=4"><rect width="9" height="9"/></a></svg>');
            const nb = await tops(); await p.setInputFiles('.cadre-tr-dlg [data-tr-svgfile]', svgF);
            await p.waitForFunction(k => document.querySelector('.cadre-tr-dlg [data-tr-art]').children.length === k + 1, nb);
            const imp = await p.$eval('.cadre-tr-dlg [data-tr-art]', g => g.lastElementChild.outerHTML);
            assert.match(imp, /^<g transform="matrix\(0\.36 0 0 0\.36 0 9\)"><path d="M0 0L100 0L50 50Z" fill="currentColor"><\/path><\/g>$/, imp);
            assert.ok(!BAD.test(await art()), 'rien de piégé dans la tuile'); assert.strictEqual(await p.evaluate(() => window.__pwn), undefined, 'rien ne s’est exécuté');
            const junk = path.join(tmp, 'rien.svg'); fs.writeFileSync(junk, '<html><script>window.__pwn=5</script></html>');
            await p.setInputFiles('.cadre-tr-dlg [data-tr-svgfile]', junk); await p.waitForSelector('.cadre-tr-dlg .cadre-tr-msg.is-err');
            assert.match(await p.textContent('.cadre-tr-dlg .cadre-tr-msg'), /SVG/); assert.strictEqual(await tops(), nb + 1, 'refusée, rien d’ajouté');
            // l'aperçu : fond sombre, couleur d'essai, trois épaisseurs ; le poids et sa jauge
            await p.click('.cadre-tr-dlg [data-tr-bg="dark"]');
            assert.ok(await p.$('.cadre-tr-dlg .cadre-tr-pvwrap.is-dark') && await p.$('.cadre-tr-dlg [data-tr-canvas].is-dark'), 'fond sombre');
            await p.$eval('.cadre-tr-dlg [data-tr-pvc]', i => { i.value = '#f0e442'; i.dispatchEvent(new Event('change', {bubbles: true})); });
            const pvs = await p.$$eval('.cadre-tr-dlg [data-tr-pv], .cadre-tr-dlg [data-tr-pvs] [data-w]', els => els.map(e => [getComputedStyle(e).borderTopWidth, decodeURIComponent(getComputedStyle(e).borderImageSource).includes('#f0e442')]));
            assert.deepStrictEqual(pvs, [['10px', true], ['4px', true], ['20px', true]], 'trois aperçus à la couleur d’essai');
            assert.match(await p.textContent('.cadre-tr-dlg [data-tr-kb]'), /^\d+,\d Ko sur 8$/); assert.ok(await p.$('.cadre-tr-dlg .cadre-tr-kbbar i'), 'la jauge');
            await p.fill('.cadre-tr-dlg [data-tr-nom]', 'Options en tout genre');
            await shot('traits-options');
            await p.click('.cadre-tr-dlg [data-tr-save]'); await p.waitForSelector('.cadre-tr-dlg .cadre-tr-list');
            let l = await traits(); assert.strictEqual(l.length, before.length + 1); const mine = l[l.length - 1];
            assert.strictEqual(mine.nom, 'Options en tout genre');
            ['<line ', 'stroke="#d0182f"', 'opacity="0.5"', 'stroke-dasharray="6 4"', '<polygon ', 'fill="#2b8a3e"', 'matrix(0.36 0 0 0.36 0 9)', 'matrix(-1 0 0 1 36 0)'].forEach(x => assert.ok(mine.svg.includes(x), x));
            assert.ok(!BAD.test(mine.svg)); assert.ok(!mine.svg.includes('<ellipse'), 'l’ellipse effacée (↷) n’y est pas'); assert.strictEqual(await p.evaluate(s => window.LCNDA_EXT.cadres.traits.cleanSvg(s), mine.svg), mine.svg, 'déjà propre : la liste blanche le garde tel quel');
            const srv = spawnSync(php, [...phpRuntimeArgs(php), '-r', `require 'lib/cadres.php'; echo cadre_trait_svg_clean(stream_get_contents(STDIN));`], {cwd: root, encoding: 'utf8', input: mine.svg});
            assert.strictEqual(srv.stdout, mine.svg, 'le serveur le garde tel quel aussi');
            // ⧉ Enregistrer une copie (depuis l'éditeur), puis ⤓ Exporter depuis l'éditeur
            await p.click(`.cadre-tr-dlg [data-tr-edit="${mine.id}"]`); await p.waitForSelector('.cadre-tr-dlg [data-tr-canvas]');
            assert.strictEqual(await tops(), nb + 1, 'repris forme par forme');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.cadre-tr-dlg [data-tr-eexport]')]);
            const ef = path.join(tmp, 'ed-export.json'); await dl.saveAs(ef); assert.strictEqual(JSON.parse(fs.readFileSync(ef, 'utf8')).svg, mine.svg);
            await p.click('.cadre-tr-dlg [data-tr-savecopy]'); await p.waitForSelector('.cadre-tr-dlg .cadre-tr-list');
            l = await traits(); assert.strictEqual(l.length, before.length + 2); assert.strictEqual(l[l.length - 1].nom, 'Options en tout genre (copie)'); assert.strictEqual(l[l.length - 1].svg, mine.svg);
            assert.notStrictEqual(l[l.length - 1].id, mine.id);
            await p.click('.cadre-tr-dlg [data-tr-undo]'); assert.strictEqual((await traits()).length, before.length + 1, '↶ retire la copie');
            await p.click('.cadre-tr-dlg .modal-actions [data-tr-x]'); await p.waitForSelector('dialog.cadre-tr-dlg', {state: 'detached'});
            } finally { await p.evaluate(b => { document.querySelector('dialog.cadre-tr-dlg')?.close(); window.LCNDA_EXT.cadres.traits.write(b); }, before); }
        });
        await t('390 px en sombre : le panneau (groupes ouverts) et la fenêtre « Mes traits » tiennent dans l’écran, rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 844});
            await p.evaluate(() => { document.documentElement.dataset.theme = 'dark'; document.documentElement.classList.add('dark'); });
            await openPop({bs: 'perso:' + blankId, bw: 4});
            for (const g of ['l', 'm', 'n']) await p.click(`.cadre-pop [data-cadre-grp="${g}"]`);
            const pop = await p.$eval('.cadre-pop', el => { const r = el.getBoundingClientRect(); return {l: r.left, r: r.right, sw: el.scrollWidth, cw: el.clientWidth, doc: document.documentElement.scrollWidth}; });
            assert.ok(pop.l >= 0 && pop.r <= 390, JSON.stringify(pop)); assert.ok(pop.sw <= pop.cw + 1, JSON.stringify(pop)); assert.ok(pop.doc <= 390, JSON.stringify(pop));
            await p.$eval('.cadre-pop [data-cadre-grp="n"]', el => el.scrollIntoView());
            await shot('traits-390-panneau');
            await p.click('.cadre-pop [data-cadre-trait]'); await p.waitForSelector('dialog.cadre-tr-dlg[open]');
            const over = () => p.$eval('dialog.cadre-tr-dlg', d => { const r = d.getBoundingClientRect(); const bad = [...d.querySelectorAll('*')].filter(x => { const q = x.getBoundingClientRect(); return q.width && (q.right > r.right + 1 || q.left < r.left - 1); }).map(x => x.className || x.tagName).slice(0, 5); return {l: r.left, r: r.right, sw: d.scrollWidth, cw: d.clientWidth, bad}; });
            let o = await over(); assert.ok(o.l >= 0 && o.r <= 390 && o.sw <= o.cw + 1 && !o.bad.length, JSON.stringify(o));
            await shot('traits-390-liste');
            await p.click(`.cadre-tr-dlg [data-tr-edit="${blankId}"]`); await p.waitForSelector('.cadre-tr-dlg [data-tr-canvas]');
            o = await over(); assert.ok(o.l >= 0 && o.r <= 390 && o.sw <= o.cw + 1 && !o.bad.length, JSON.stringify(o));
            await shot('traits-390-editeur');
            await p.click('.cadre-tr-dlg .modal-head [data-tr-x]'); await p.click('.cadre-pop .cadre-foot [data-cadre-close]');
            await p.evaluate(() => { delete document.documentElement.dataset.theme; document.documentElement.classList.remove('dark'); });
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('aucune erreur JavaScript', () => { assert.deepStrictEqual(errs, []); });
    } finally {
        try { await p.evaluate(() => localStorage.removeItem('genealogie-cadres-traits')); } catch (_) {}
        await B.stop?.();
        try { fs.rmSync(tmp, {recursive: true, force: true}); } catch (_) {}
    }
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
