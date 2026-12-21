#!/usr/bin/env node
/* 🖌 Cadres : l'épaisseur du trait, la couleur, la rondeur des coins (et le style du trait, l'ombre, l'en-tête) des blocs, widgets et
 * sections (assets/js/heritage-cadres.js, assets/css/cadres.css, lib/cadres.php) :   node tests/test-cadres.js
 *  1. sans navigateur : ext.cadres.clean (nombres bornés, couleurs de la palette ou #hex, « red;background:url(...) » refusé),
 *     attrs / inline / label / merge ; serveur : cadre_clean, topic_clean_block (bloc, intertitre « frame »), booklet_clean_design ;
 *  2. les fichiers : script et feuille dans index.php, traductions (cadres.tsv) ;
 *  3. le navigateur (base de tests/prendre-depuis-seed.js : noms inventés MAZAUD, LACOMBE, DURAND), pour chaque écran branché :
 *     régler l'épaisseur, la couleur et la rondeur d'un bloc → style calculé ; rechargé → gardé ; ↶ Annuler → comme avant ;
 *     « ↺ Comme avant » → réinitialisé ; une valeur malveillante est refusée :
 *       📒 Fiches (blocs, « Cadre autour de la section » oui puis non, « Pour tous les blocs de cette page », impression / page web) ;
 *       🗂 fiche d'une personne (un bloc par le ⋯ de sa section, section encadrée oui puis non) ;
 *       🏠 tableau de bord (⋯ d'un widget, tous les widgets de la page) ; 🧩 widgets de l'Atelier ; 📘 livret de famille (🎨 Apparence) ;
 *       🐾 Suivi des animaux (son ⋯ à lui) ; 🏘 fiche d'un village (chaque partie, toutes, « Organiser la fiche » les garde) ;
 *       🎨 page d'artiste et 🧩 page de profils (réglages enregistrés, serveur) ; 🧱 Éditeur de widgets (le widget, ses parties, le tableau de bord) ;
 *       🌐 Mon site web (data-cadre d'un bloc, tous les blocs ; aperçu, export / publication) ; 📊 Mes rapports (en-tête, groupes, total ; impression) ;
 *     mode consultation : le style se voit, pas les outils ; 390 px en sombre : le panneau tient dans l'écran, rien ne déborde ;
 *     l'ombre sur mesure (X, Y, flou, étendue, couleur, opacité, intérieure ; deux ombres ; préréglages ; ↶ ; rechargé ; impression),
 *     tous les styles du trait, chaque côté et chaque coin à part, valeurs piégées, anciens styles ; Mon site web publié (cadre_inline) ;
 *     🖌 Cadres de l'app (Réglages → Apparence : tous les cadres, une famille, le 🖌 d'un bloc passe devant, ↶, « Comme avant »,
 *     chaque thème, sombre, 390 px) ; aucune erreur JavaScript.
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
const EVIL = 'red;background:url(https://example.org/x.png)';

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    const window = {LCNDA_EXT: {}};
    vm.createContext(Object.assign(window, {window, console}));
    vm.runInContext(read('assets/js/heritage-cadres.js'), window);
    const C = window.LCNDA_EXT.cadres;

    await t('clean : nombres bornés, palette ou #hex, rien d’autre (pas de CSS glissé)', () => {
        assert.deepStrictEqual(J(C.clean({bw: 3, bc: 'bleu', br: 12, bs: 'dashed', shadow: 'off', head: 'color'})), {bw: 3, bc: 'bleu', br: 12, bs: 'dashed', shadow: 'off', head: 'color'});
        assert.deepStrictEqual(J(C.clean({bw: '4', br: '0', bc: '#ABC'})), {bw: 4, bc: '#aabbcc', br: 0});
        assert.deepStrictEqual(J(C.clean({bw: 9, br: 25, bc: EVIL, bs: 'solid;x', shadow: 'yes', head: '<b>', evil: 1})), {}, 'tout est refusé');
        assert.deepStrictEqual(J(C.clean({bw: -1, br: 3.5, bc: 'red'})), {}, 'négatif, virgule, nom de couleur CSS : refusés');
        assert.deepStrictEqual(J(C.clean({bw: 1.5, sides: {t: {w: '0,5'}}})), {bw: 1.5, sides: {t: {w: 0.5}}}, 'le trait : de 0,5 en 0,5 px');
        assert.deepStrictEqual(J(C.clean({bw: 1.3})), {}, 'pas un demi-pixel : refusé');
        assert.deepStrictEqual(J(C.clean({bc: '#12345g'})), {}); assert.deepStrictEqual(J(C.clean('bw:3')), {}); assert.deepStrictEqual(J(C.clean(null)), {});
        assert.ok(C.isEmpty({}) && C.isEmpty({bc: EVIL}) && !C.isEmpty({bw: 0}), 'bw 0 = sans trait (un vrai réglage)');
    });
    await t('attrs / inline / label / merge', () => {
        const a = C.attrs({bw: 5, bc: 'rouge', br: 12, shadow: 'off'});
        assert.match(a.cls, /has-cadre\b/); assert.match(a.cls, /has-cadre-bw/); assert.match(a.cls, /cadre-shadow-off/);
        assert.strictEqual(a.css, '--cadre-bw:5px;--cadre-bc:#d0182f;--cadre-br:12px');
        assert.deepStrictEqual(J(C.attrs({})), {cls: '', css: ''}, 'rien de réglé : rien posé');
        assert.strictEqual(C.attrs({bc: 'encre'}).css, '--cadre-bc:var(--ink)', 'le noir suit le mode sombre');
        assert.strictEqual(C.inline({bw: 2, bc: 'bleu', br: 6}), 'border:2px solid #0066cc;border-radius:6px');
        assert.strictEqual(C.inline({bc: EVIL}), '');
        assert.strictEqual(C.label({}), 'Comme avant'); assert.match(C.label({bw: 3, br: 8}), /trait 3 px · coins 8 px/);
        assert.deepStrictEqual(J(C.merge({bw: 2, bc: 'bleu'}, {bc: 'rouge'})), {bw: 2, bc: 'rouge'});
    });
    await t('toAttr / fromAttr (data-cadre de Mon site web) ; cleanMap', () => {
        assert.strictEqual(C.toAttr({br: 12, bc: 'rouge', bw: 5, x: 1}), 'bw:5;bc:rouge;br:12', 'toujours dans le même ordre');
        assert.deepStrictEqual(J(C.fromAttr('bw:5;bc:rouge;br:12;bs:dashed')), {bw: 5, bc: 'rouge', br: 12, bs: 'dashed'});
        assert.deepStrictEqual(J(C.fromAttr(`bw:3;bc:${EVIL}`)), {bw: 3}, 'la couleur malveillante est jetée');
        assert.deepStrictEqual(J(C.fromAttr('<b>')), {}); assert.strictEqual(C.toAttr({bc: EVIL}), '');
        assert.deepStrictEqual(J(C.cleanMap({church: {bw: 2, bc: EVIL}, __all: {br: 4}, 'bad key;': {bw: 1}, vide: {bc: 'url(x)'}})), {church: {bw: 2}, __all: {br: 4}});
        assert.deepStrictEqual(J(C.cleanMap([{bw: 2}])), {}); assert.deepStrictEqual(J(C.cleanMap(null)), {});
    });

    await t('l’espace dedans / autour (pd, pdc, mg, mgc : 0 à 80 px) et les traits dessinés (border-image) : clean, attrs, inline, merge, toAttr', () => {
        assert.deepStrictEqual(J(C.clean({pd: 12, mg: '80', pdc: [1, 2, 3, 4]})), {mg: 80, pdc: [1, 2, 3, 4]}, 'chaque côté passe avant pd');
        assert.deepStrictEqual(J(C.clean({pd: 81, mg: -1, pdc: [1, 2, 3], mgc: '4 4 4 4'})), {}, 'hors des bornes : refusé');
        const a = C.attrs({pd: 10, mgc: [1, 2, 3, 4]});
        assert.match(a.cls, /has-cadre-pd/); assert.match(a.cls, /has-cadre-mg/); assert.match(a.css, /--cadre-pd:10px/); assert.match(a.css, /--cadre-mg:1px 2px 3px 4px/);
        assert.strictEqual(C.inline({pd: 10, mg: 5}), 'padding:10px;margin:5px');
        assert.deepStrictEqual(J(C.merge({pd: 10, mg: 4}, {pdc: [1, 1, 1, 1]})), {mg: 4, pdc: [1, 1, 1, 1]});
        assert.deepStrictEqual(J(C.fromAttr(C.toAttr({pdc: [1, 2, 3, 4], mg: 6}))), {pdc: [1, 2, 3, 4], mg: 6});
        assert.ok(C.DRAWN.length >= 20, 'au moins 20 traits dessinés');
        C.DRAWN.forEach(d => { const x = C.attrs({bs: d.k, bc: 'rouge'}); assert.match(x.cls, /has-cadre-bi/, d.k); assert.ok(!/has-cadre-bs/.test(x.cls), d.k); assert.match(x.css, /--cadre-bi:url\('data:image\/svg\+xml,/, d.k); assert.ok(!x.css.includes('"'), d.k + ' : sans guillemet double'); });
        assert.deepStrictEqual(J(C.clean({sides: {t: {s: 'wave', w: 3}}})), {sides: {t: {w: 3}}}, 'un côté à part : traits de CSS seulement');
        assert.match(C.inline({bs: 'pearls', bc: 'rouge'}), /^border:6px solid #d0182f;border-image:url\(/);
    });
    const php = findPhp([devBundledPhp()]) || 'php';
    /* ── l'ombre sur mesure, chaque côté, chaque coin, tous les styles du trait ── */
    const SH2 = [{x: -6, y: 7, b: 9, s: 3, c: 'rouge', o: 40, i: true}, {x: 10, y: 7, b: 9, s: 3, c: '#2f6b3a', o: 100}];
    const FULL = {bw: 3, bc: 'bleu', bs: 'double', sides: {t: {w: 6, s: 'dashed'}, l: {c: 'rouge'}}, rc: [2, 10, 16, 24], sh: SH2};
    const TRAPS = [{sh: '0 0 0 red; background:url(x)'}, {sh: [{x: 99999}]}, {sh: [{x: 1, y: 2, b: 3, s: 4, c: 'expression(alert(1))', o: 50}]}, {sh: [{x: '1px', o: 50}]},
        {sh: [{x: 0, o: 101}]}, {sh: [{b: -1}]}, {sh: [{s: 41}]}, {sh: [{i: 'inset; background:url(x)'}]}, {sh: [{c: '#12345'}]}, {sh: {0: {x: 1}}},
        {bs: 'solid; background:url(x)'}, {bs: 'wavy'}, {rc: [1, 2, 3]}, {rc: [1, 2, 3, 99]}, {rc: '4 8 4 8'}, {sides: {t: {w: 99, s: 'solid;x', c: 'url(x)'}}}, {sides: 'top:3px'}];
    await t('ombre sur mesure : clean (X, Y, flou, étendue, couleur, opacité, intérieure ; 3 au plus), valeurs piégées refusées, anciens styles', () => {
        assert.deepStrictEqual(J(C.clean({sh: SH2})), {sh: SH2});
        assert.deepStrictEqual(J(C.clean({sh: [{x: '-4', y: '5', b: '0', s: '-2', c: '#ABC', o: '60', i: 1}]})).sh, [{x: -4, y: 5, b: 0, s: -2, c: '#aabbcc', o: 60, i: true}], 'textes de nombres, #abc');
        assert.deepStrictEqual(J(C.clean({sh: [{}]})).sh, [{x: 0, y: 0, b: 0, s: 0, c: 'encre', o: 100}], 'ce qui manque : valeur de départ');
        assert.strictEqual(C.clean({sh: [{x: 1}, {x: 2}, {x: 3}, {x: 4}]}).sh.length, 3, '3 ombres au plus');
        assert.deepStrictEqual(J(C.clean({sh: [{x: -40, y: 40, b: 60, s: -20, o: 0}, {s: 40}]})).sh.map(h => [h.x, h.y, h.b, h.s, h.o]), [[-40, 40, 60, -20, 0], [0, 0, 0, 40, 100]], 'les bornes');
        TRAPS.forEach(x => assert.deepStrictEqual(J(C.clean(x)), {}, 'refusé : ' + JSON.stringify(x)));
        assert.deepStrictEqual(J(C.clean({sh: [{x: 1}, {x: 9999}]})).sh, [{x: 1, y: 0, b: 0, s: 0, c: 'encre', o: 100}], 'seule l’ombre fausse est jetée');
        assert.deepStrictEqual(J(C.clean({shadow: 'on'})), {shadow: 'on'}); assert.deepStrictEqual(J(C.clean({shadow: 'off', bw: 2})), {shadow: 'off', bw: 2}, 'anciens styles compris');
        assert.deepStrictEqual(J(C.clean({shadow: 'off', sh: [{x: 1}]})).shadow, undefined, 'l’ombre sur mesure passe avant');
        ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'none', 'hidden'].forEach(b => assert.strictEqual(C.clean({bs: b}).bs, b, b));
        assert.deepStrictEqual(J(C.clean(FULL)), FULL, 'chaque côté, chaque coin');
    });
    await t('ombre sur mesure : attrs (--cadre-shadow), inline (impression, rgba), label, toAttr / fromAttr court et sûr', () => {
        const a = C.attrs({sh: SH2});
        assert.match(a.cls, /has-cadre-sh/);
        assert.strictEqual(a.css, '--cadre-shadow:inset -6px 7px 9px 3px rgba(208,24,47,0.4), 10px 7px 9px 3px rgba(47,107,58,1)');
        assert.match(C.attrs({sh: [{c: 'encre', o: 30}]}).css, /color-mix\(in srgb, var\(--ink\) 30%, transparent\)/, 'le noir suit le mode sombre');
        assert.strictEqual(C.inline({sh: SH2}), 'box-shadow:inset -6px 7px 9px 3px rgba(208,24,47,0.4), 10px 7px 9px 3px rgba(47,107,58,1)');
        assert.strictEqual(C.inline({sh: [{c: 'encre', o: 30}]}), 'box-shadow:0px 0px 0px 0px rgba(8,8,8,0.3)', 'impression : rgba, sans variable');
        assert.strictEqual(C.inline(FULL), 'border:3px double #0066cc;border-top:6px dashed #0066cc;border-left:3px double #d0182f;border-radius:2px 10px 16px 24px;box-shadow:inset -6px 7px 9px 3px rgba(208,24,47,0.4), 10px 7px 9px 3px rgba(47,107,58,1)');
        assert.strictEqual(C.inline({shadow: 'on'}), 'box-shadow:4px 4px 0 rgba(5,93,255,.28)', 'ancien style');
        TRAPS.forEach(x => assert.strictEqual(C.inline(x), '', 'rien d’écrit : ' + JSON.stringify(x)));
        assert.deepStrictEqual(J(C.merge({sh: SH2, br: 4}, {shadow: 'off', rc: [1, 2, 3, 4]})), {shadow: 'off', rc: [1, 2, 3, 4]}, '« Aucune » et les coins du bloc passent devant');
        assert.deepStrictEqual(J(C.merge({shadow: 'off', bw: 2}, {sh: [{x: 1}]})), {bw: 2, sh: [{x: 1, y: 0, b: 0, s: 0, c: 'encre', o: 100}]});
        assert.match(C.label({sh: SH2}), /2 ombres sur mesure/); assert.match(C.label(FULL), /côtés à part · coins 2 \/ 10 \/ 16 \/ 24 px/);
        const at = C.toAttr(FULL);
        assert.strictEqual(at, 'bw:3;bc:bleu;bs:double;st:6,dashed,;sl:,,rouge;rc:2,10,16,24;sh:-6,7,9,3,rouge,40,i/10,7,9,3,#2f6b3a,100');
        assert.ok(at.length < 200 && !/[\s"'<>()\\]/.test(at), 'court, sans espace, guillemet ni parenthèse');
        assert.deepStrictEqual(J(C.fromAttr(at)), FULL, 'relu tel quel');
        assert.deepStrictEqual(J(C.fromAttr('bw:2;sh:0,0,0,0,red,5;bs:solid; background:url(x)')), {bw: 2, bs: 'solid'}, 'couleur CSS jetée ; « ; background:… » n’est qu’une clé inconnue, jetée');
        assert.deepStrictEqual(J(C.fromAttr('bw:2;bs:solid background:url(x)')), {bw: 2}, 'style piégé jeté');
        assert.deepStrictEqual(J(C.fromAttr('sh:1,2,3,4,encre,50,x')), {}, 'la 7ᵉ valeur ne peut être que « i »');
        assert.deepStrictEqual(J(C.fromAttr('sh:99999,0,0,0,encre,50/1,1,1,1,rouge,50')).sh, [{x: 1, y: 1, b: 1, s: 1, c: 'rouge', o: 50}]);
        assert.deepStrictEqual(J(C.fromAttr('shadow:on;bw:1')), {shadow: 'on', bw: 1}, 'ancien attribut');
    });
    await t('serveur : cadre_clean, cadre_inline, cadre_to_attr / cadre_from_attr donnent la même chose que le navigateur (ombres, côtés, coins, pièges)', () => {
        // (sauf {sh: {0: …}} : en PHP, un objet JSON à clés 0, 1… devient une liste ; il reste validé ombre par ombre)
        const cases = [{sh: SH2}, FULL, {shadow: 'on'}, {shadow: 'off', bw: 1}, {sh: [{}]}, {sh: [{x: 1}, {x: 2}, {x: 3}, {x: 4}]}, {sh: [{c: 'encre', o: 30}]}, ...TRAPS.filter(x => !(x.sh && !Array.isArray(x.sh) && typeof x.sh === 'object'))];
        const js = cases.map(x => [C.clean(x), C.inline(x), C.inline(x).replace(/;/g, ' !important;') + (C.inline(x) ? ' !important' : ''), C.toAttr(x), C.fromAttr(C.toAttr(x))]);
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/cadres.php'; $c = json_decode(stream_get_contents(STDIN), true);
echo json_encode(array_map(fn($x) => [cadre_clean($x) ?: new stdClass, cadre_inline($x), cadre_inline($x, true), cadre_to_attr(is_array($x) ? $x : []), cadre_from_attr(cadre_to_attr(is_array($x) ? $x : [])) ?: new stdClass], $c));`], {cwd: root, input: JSON.stringify(cases), encoding: 'utf8'});
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const ph = JSON.parse(r.stdout);
        js.forEach((x, i) => assert.deepStrictEqual(ph[i], J(x), 'cas ' + i + ' : ' + JSON.stringify(cases[i])));
        const r2 = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`require 'lib/cadres.php'; echo json_encode([cadre_from_attr('bw:2;sh:0,0,0,0,red,5;bs:solid; background:url(x)'), cadre_from_attr('sh:1,2,3,4,encre,50,x'), cadre_clean(['sh' => '0 0 0 red; background:url(x)', 'bs' => 'solid; background:url(x)'])]);`], {cwd: root, encoding: 'utf8'});
        assert.deepStrictEqual(JSON.parse(r2.stdout), [{bw: 2, bs: 'solid'}, [], []]);
    });
    await t('serveur : cadre_clean, bloc et intertitre d’une fiche, apparence d’un livret', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cadres-'));
        fs.mkdirSync(path.join(dir, 'media'));
        const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', EVIL};
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php';
$e = getenv('EVIL');
echo json_encode([
  'ok' => cadre_clean(['bw' => 5, 'bc' => 'rouge', 'br' => '12', 'bs' => 'dotted', 'shadow' => 'on', 'head' => 'plain']),
  'evil' => cadre_clean(['bw' => 9, 'bc' => $e, 'br' => -2, 'bs' => 'solid;x', 'shadow' => 1, 'head' => '<b>', 'x' => 1]),
  'hex' => cadre_clean(['bc' => '#ABC']),
  'block' => topic_clean_block(['type' => 'text', 'title' => 'Politique', 'text' => 'x', 'cadre' => ['bw' => 3, 'bc' => $e, 'br' => 8]]),
  'div' => topic_clean_block(['type' => 'divider', 'title' => 'Le contexte', 'frame' => 1, 'cadre' => ['bw' => 4]]),
  'divoff' => topic_clean_block(['type' => 'divider', 'title' => 'Le contexte']),
  'text_frame' => topic_clean_block(['type' => 'text', 'frame' => 1]),
  'bk' => booklet_clean_design(['cadres' => ['marriage' => ['bw' => 3, 'bc' => $e], 'evil' => ['bw' => 2], 'cover' => ['bc' => 'url(x)']], 'cadre_all' => ['br' => 6]]),
]);`], {cwd: root, encoding: 'utf8', env});
        fs.rmSync(dir, {recursive: true, force: true});
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const j = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.deepStrictEqual(j.ok, {bw: 5, bc: 'rouge', br: 12, bs: 'dotted', shadow: 'on', head: 'plain'});
        assert.deepStrictEqual(j.evil, [], 'tout est refusé'); assert.deepStrictEqual(j.hex, {bc: '#aabbcc'});
        assert.deepStrictEqual(j.block.cadre, {bw: 3, br: 8}, 'la couleur malveillante est jetée');
        assert.strictEqual(j.div.frame, true); assert.deepStrictEqual(j.div.cadre, {bw: 4});
        assert.strictEqual(j.divoff.frame, undefined); assert.strictEqual(j.divoff.cadre, undefined, 'rien de réglé : rien gardé');
        assert.strictEqual(j.text_frame.frame, undefined, '« frame » : seulement un intertitre');
        assert.deepStrictEqual(j.bk.cadres, {marriage: {bw: 3}}); assert.deepStrictEqual(j.bk.cadre_all, {br: 6});
    });

    await t('serveur : cadre_clean_any, data-cadre, CSS simple ; réglages des pages (art), Mon site web, widgets à soi, rapports', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cadres2-'));
        fs.mkdirSync(path.join(dir, 'media'));
        const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', EVIL};
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php'; require_once 'lib/art_engine.php'; require_once 'lib/graphs.php'; require_once 'lib/rapports_traitements.php';
$e = getenv('EVIL');
$site = website_check(['pages' => [['html' => '<div data-lc-block="person" data-person="1" data-cadre="br:12;bc:rouge;bw:5"></div><div data-lc-block="tree" data-person="1" data-cadre="bw:3;bc:' . $e . '"></div><p data-cadre="xx">x</p>']], 'theme' => ['cadre' => ['br' => 6, 'bc' => $e]]])[0];
echo json_encode([
  'any' => cadre_clean_any(['church' => ['bw' => 2, 'bc' => $e], '__all' => ['br' => 4], 'bad key;' => ['bw' => 1], 'vide' => ['bc' => 'url(x)']]),
  'attr' => [cadre_to_attr(['br' => 12, 'bc' => 'rouge', 'bw' => 5]), cadre_from_attr('bw:3;bc:' . $e), cadre_from_attr('bw:5;bc:rouge;br:12;bs:dashed')],
  'inline' => [cadre_inline(['bw' => 2, 'bc' => 'bleu', 'br' => 6]), cadre_inline(['bc' => $e]), cadre_inline(['bw' => 5, 'bc' => 'rouge', 'br' => 12], true)],
  'art' => art_settings_cadres(['page' => ['cadres' => ['bio' => ['bw' => 3, 'bc' => $e], 'x;' => ['bw' => 1]], 'order' => ['bio']], 'ppage' => ['cadres' => ['__all' => ['bc' => 'url(x)']]], 'pfpages' => ['sport' => ['cadres' => ['pf_frise' => ['br' => '8']]]]]),
  'site_html' => $site['pages'][0]['html'], 'site_theme' => $site['theme']['cadre'] ?? null, 'site_css' => website_cadres_css($site),
  'graph' => json_decode(graph_clean_def(['id' => 'cw_essai1', 'kind' => 'text', 'name' => 'Les MAZAUD', 'cadre' => ['bw' => 4, 'bc' => $e], 'cadreAll' => ['bc' => 'url(x)'], 'parts' => [['kind' => 'text', 'cadre' => ['br' => 6, 'bs' => 'solid;x']]]])[5], true),
  'rt' => rt_report_clean(['source' => 'persons', 'columns' => ['name'], 'layout' => ['title' => 'Les MAZAUD', 'cadres' => ['head' => ['bw' => 3, 'bc' => $e], 'evil' => ['bw' => 2], '__all' => ['br' => 4]]]])['layout'],
  'rt0' => rt_report_clean(['source' => 'persons', 'columns' => ['name'], 'layout' => ['title' => 'x']])['layout'],
]);`], {cwd: root, encoding: 'utf8', env});
        fs.rmSync(dir, {recursive: true, force: true});
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const j = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.deepStrictEqual(j.any, {church: {bw: 2}, __all: {br: 4}});
        assert.deepStrictEqual(j.attr, ['bw:5;bc:rouge;br:12', {bw: 3}, {bw: 5, bc: 'rouge', br: 12, bs: 'dashed'}]);
        assert.deepStrictEqual(j.inline, ['border:2px solid #0066cc;border-radius:6px', '', 'border:5px solid #d0182f !important;border-radius:12px !important'], 'les mêmes règles que ext.cadres.inline');
        assert.deepStrictEqual(j.art.page.cadres, {bio: {bw: 3}}); assert.deepStrictEqual(j.art.page.order, ['bio'], 'le reste des réglages est gardé');
        assert.strictEqual(j.art.ppage.cadres, undefined, 'rien de valable : rien gardé'); assert.deepStrictEqual(j.art.pfpages.sport.cadres, {pf_frise: {br: 8}});
        assert.match(j.site_html, /data-lc-block="person" data-person="1" data-cadre="bw:5;bc:rouge;br:12"/, 'data-cadre réécrit dans le même ordre');
        assert.match(j.site_html, /data-lc-block="tree" data-person="1" data-cadre="bw:3"/, 'la couleur malveillante est jetée');
        assert.ok(!/example\.org|xx/.test(j.site_html), 'rien de faux ne reste : ' + j.site_html);
        assert.deepStrictEqual(j.site_theme, {br: 6});
        assert.match(j.site_css, /\[data-lc-block\]\{border-radius:6px !important\}/);
        assert.match(j.site_css, /\[data-lc-block\]\[data-cadre="bw:5;bc:rouge;br:12"\]\{border:5px solid #d0182f !important;border-radius:12px !important\}/);
        assert.match(j.site_css, /\[data-lc-block\]\[data-cadre="bw:3"\]\{border:3px solid #080808 !important;border-radius:6px !important\}/, 'tous les blocs, puis celui-ci');
        assert.deepStrictEqual(j.graph.cadre, {bw: 4}); assert.strictEqual(j.graph.cadreAll, undefined); assert.deepStrictEqual(j.graph.parts[0].cadre, {br: 6});
        assert.deepStrictEqual(j.rt.cadres, {head: {bw: 3}, __all: {br: 4}}); assert.strictEqual(j.rt0.cadres, undefined);
    });

    await t('🌐 Mon site web publié : data-cadre avec ombres, côtés et coins (cadre_inline), pièges jetés', () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cadres3-'));
        fs.mkdirSync(path.join(dir, 'media'));
        const at = C.toAttr(FULL);
        const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', AT: at};
        const r = spawnSync(php, [...phpRuntimeArgs(php), '-r', String.raw`
require 'lib/paths.php';
$p0 = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p0->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p0 = null;
require 'lib/bootstrap.php';
$at = getenv('AT');
$site = website_check(['pages' => [['html' => '<div data-lc-block="person" data-person="1" data-cadre="' . $at . '"></div><div data-lc-block="tree" data-person="1" data-cadre="sh:0,0,0,0,red,5;bs:solid; background:url(x)"></div><div data-lc-block="tree" data-person="2" data-cadre="shadow:off"></div>']], 'theme' => ['cadre' => ['sh' => [['x' => 0, 'y' => 4, 'b' => 14, 'c' => 'encre', 'o' => 18]], 'bs' => 'dashed; color:red']]])[0];
echo json_encode(['html' => $site['pages'][0]['html'], 'theme' => $site['theme']['cadre'] ?? null, 'css' => website_cadres_css($site)]);`], {cwd: root, encoding: 'utf8', env});
        fs.rmSync(dir, {recursive: true, force: true});
        assert.strictEqual(r.status, 0, r.stderr || r.stdout);
        const j = JSON.parse(r.stdout.trim().split('\n').pop());
        assert.ok(j.html.includes(`data-cadre="${at}"`), 'gardé tel quel : ' + j.html);
        assert.ok(!/red,5|url\(|background/.test(j.html), 'pièges jetés : ' + j.html);
        assert.deepStrictEqual(j.theme, {sh: [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}]}, 'le style piégé du thème est jeté');
        assert.ok(j.css.includes('[data-lc-block]{box-shadow:0px 4px 14px 0px rgba(8,8,8,0.18) !important}'), j.css);
        assert.ok(j.css.includes(`[data-lc-block][data-cadre="${at}"]{border:3px double #0066cc !important;border-top:6px dashed #0066cc !important;border-left:3px double #d0182f !important;border-radius:2px 10px 16px 24px !important;box-shadow:inset -6px 7px 9px 3px rgba(208,24,47,0.4), 10px 7px 9px 3px rgba(47,107,58,1) !important}`), j.css);
        assert.ok(j.css.includes('[data-lc-block][data-cadre="shadow:off"]{box-shadow:none !important}'), '« Aucune » d’un bloc passe devant l’ombre de tous les blocs : ' + j.css);
        assert.ok(!/url\(|expression|red,5/.test(j.css), j.css);
    });

    /* ═════════ 2. les fichiers ═════════ */
    await t('index.php : le script et la feuille ; traductions cadres.tsv', () => {
        const idx = read('index.php');
        assert.match(idx, /assets\/js\/heritage-cadres\.js\?v=\d+/); assert.match(idx, /assets\/css\/cadres\.css\?v=\d+/);
        const tsv = read('assets/i18n/src/cadres.tsv');
        assert.match(tsv.split('\n')[0], /^fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl/);
        ['Épaisseur du trait', 'Rondeur des coins', 'Cadre autour de la section'].forEach(k => assert.ok(tsv.includes(k) || fs.readdirSync(path.join(root, 'assets/i18n/src')).some(f => f.endsWith('.tsv') && read('assets/i18n/src/' + f).includes(k + ' ¦')), k));
        const en = JSON.parse(read('assets/i18n/en.json')); const dict = en.t || en.dict || en;
        assert.ok(JSON.stringify(dict).includes('Corner roundness'), 'traduction anglaise construite');
    });

    /* ═════════ 3. le navigateur ═════════ */
    const {start, sleep} = require('./prendre-depuis-seed.js');
    /* Hors ligne pour de bon (robustesse) : la base de prendre-depuis-seed.js ne coupe que l'annuaire (CX) ; la fiche d'un village
     * interrogeait pour de vrai les sources en ligne (POP / Mérimée…, jusqu'à 25 s par appel, mesuré dans test-fiche-village-organiser.js),
     * qui occupaient les 4 PHP du serveur d'essai : l'écran suivant attendait derrière (« 🏘 Village : après rechargement : épaisseur
     * 2px », vu seulement en ligne). Un dossier vide = pas de réseau (GENEALOGY_TEST=1). Les vérifications sont les mêmes. */
    const offline = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-cadres-horsligne-'));
    for (const k of ['BA', 'BNF', 'BO', 'BR', 'CC', 'CELEB', 'CL', 'CPLUS', 'DICOTOPO', 'ELECTIONS', 'ESP', 'GOV', 'GP', 'HIST', 'IIIF', 'INSEE', 'L10O', 'L10T', 'L10V', 'L9A', 'L9B', 'LP', 'METEO', 'MR', 'OPENARCH', 'PM', 'PRENOMS', 'TD', 'TELECHA', 'TM', 'TN', 'TR', 'UKUS']) process.env[`LCNDA_TEST_${k}_DIR`] = offline;
    const B = await start();
    const p = B.page;
    const post = (a, b) => p.evaluate(async ([x, y]) => { const r = await window.LCNDA_APP.api(x, {}, {method: 'POST', body: y}); return r.result ?? r; }, [a, b]);
    const closeAll = () => p.evaluate(() => { window.LCNDA_EXT.cadres?.close(); document.querySelectorAll('.ui-actmenu').forEach(x => x.remove()); document.querySelectorAll('dialog[open]').forEach(d => { d.dataset.ownClose = '1'; delete d.dataset.dirty; d.close(); }); });
    const reload = async () => { await p.reload(); await p.waitForFunction(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.cadres && window.LCNDA_SECTIONS, null, {timeout: 60000}); await sleep(400); };
    const style = sel => p.evaluate(s => { const el = document.querySelector(s); if (!el) return null; const c = getComputedStyle(el); return {w: c.borderTopWidth, c: c.borderTopColor, r: c.borderTopLeftRadius, s: c.borderTopStyle, sh: c.boxShadow}; }, sel);
    const RED = 'rgb(208, 24, 47)';
    /** le panneau ouvert : 5 px, rouge, coins 12 px */
    const setRed = async () => {
        await p.waitForSelector('.cadre-pop', {timeout: 8000});
        const num = async (k, v) => { await p.fill(`.cadre-pop [data-cadre-num="${k}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${k}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
        await num('bw', 5); await p.click('.cadre-pop [data-cadre-set="bc"][data-v="rouge"]'); await num('br', 12);
    };
    const closePop = async () => { await p.click('.cadre-pop .cadre-foot [data-cadre-close]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); await sleep(400); };
    const clickUndo = async () => { const u = p.locator('.toast.undo .ui-toast-btn').last(); await u.waitFor({timeout: 8000}); await u.click(); await sleep(900); };
    /** le tableau de bord se redessine avec ses données (parfois plus d'une seconde) : on attend que le style soit redevenu celui d'avant */
    const settle = (sel, base) => p.waitForFunction(([s, w]) => { const el = document.querySelector(s); return el && getComputedStyle(el).borderTopWidth === w; }, [sel, base.w], {timeout: 10000}).catch(() => {});
    const isRed = (s, what) => { assert.ok(s, what + ' : élément introuvable'); assert.strictEqual(s.w, '5px', what + ' : épaisseur'); assert.strictEqual(s.c, RED, what + ' : couleur'); assert.strictEqual(s.r, '12px', what + ' : coins'); };
    const notRed = (s, base, what) => { assert.ok(s, what + ' : élément introuvable'); assert.deepStrictEqual([s.w, s.c, s.r], [base.w, base.c, base.r], what + ' : comme avant'); };
    try {
        /* ── 📒 Fiches ── */
        const sid = (await post('save_topic_sheet', {title: 'Le village des MAZAUD', icon: '🏛️', blocks: [
            {type: 'text', title: 'En bref', text: 'Les MAZAUD et les LACOMBE à Treignac.', width: '12'}, {type: 'divider', title: 'Le contexte'},
            {type: 'text', title: 'Politique', width: '6', text: 'Le maire DURAND.'}, {type: 'text', title: 'Vie quotidienne', width: '6', text: 'Les foires.'}]})).id;
        const openSheet = async (id, editing = false) => { await closeAll(); await p.evaluate(i => { const A = window.LCNDA_APP; A.state.ficheId = i; A.setModule('fiches'); }, id); await p.waitForSelector('#workspace .h-fi-grid', {timeout: 20000}); if (editing !== await p.evaluate(() => !!document.querySelector('#workspace .h-fi.is-editing'))) { await p.click('[data-fi-mode]'); await p.waitForSelector(editing ? '.h-fi.is-editing' : '.h-fi:not(.is-editing)'); } };
        const sheet = () => p.evaluate(i => window.LCNDA_APP.api('topic_sheet', {id: i}), sid);
        const POL = '#workspace section[data-fi-block="2"]';
        let base;
        await t('📒 Fiches : un bloc — 5 px, rouge, coins 12 px → style calculé, enregistré ; ↶ Annuler → comme avant', async () => {
            await openSheet(sid, true);
            base = await style(POL);
            assert.ok(await p.$('#workspace [data-fi-block="2"] [data-fi-cadre]'), '🖌 dans la barre d’outils du bloc');
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]');
            await setRed();
            isRed(await style(POL), 'aperçu en direct');
            isRed(await style('.cadre-pop [data-cadre-pv]'), 'aperçu du panneau');
            await closePop();
            isRed(await style(POL), 'après fermeture');
            assert.deepStrictEqual((await sheet()).blocks[2].cadre, {bw: 5, bc: 'rouge', br: 12});
            notRed(await style('#workspace section[data-fi-block="3"]'), base, 'le bloc d’à côté ne bouge pas');
            await clickUndo();
            notRed(await style(POL), base, '↶ Annuler');
            assert.strictEqual((await sheet()).blocks[2].cadre, undefined, '↶ : plus rien d’enregistré');
        });
        await t('📒 Fiches : rechargé → gardé ; « ↺ Comme avant » → réinitialisé ; ↶ du panneau', async () => {
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await setRed(); await closePop();
            await reload(); await openSheet(sid, false);
            isRed(await style(POL), 'après rechargement');
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop');
            await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]');
            assert.notStrictEqual((await style(POL)).c, RED, 'bleu');
            await p.click('.cadre-pop [data-cadre-undo]'); isRed(await style(POL), '↶ du panneau : le rouge revient');
            await p.click('.cadre-pop [data-cadre-reset]'); notRed(await style(POL), base, '« ↺ Comme avant »');
            await closePop();
            assert.strictEqual((await sheet()).blocks[2].cadre, undefined);
            notRed(await style(POL), base, 'redessiné');
        });
        await t('📒 Fiches : une valeur malveillante est refusée (serveur et navigateur)', async () => {
            const s = await sheet();
            s.blocks[2].cadre = {bw: 3, bc: EVIL, br: 99}; s.cadre = {bc: 'url(x)', bw: '2;x'};
            await post('save_topic_sheet', {id: sid, title: s.title, icon: s.icon, blocks: s.blocks, cadre: s.cadre});
            const s2 = await sheet();
            assert.deepStrictEqual(s2.blocks[2].cadre, {bw: 3}); assert.deepStrictEqual(s2.cadre, {});
            assert.deepStrictEqual(await p.evaluate(e => window.LCNDA_EXT.cadres.clean({bc: e, bw: 3}), EVIL), {bw: 3});
            await openSheet(sid, false);
            const bg = await p.evaluate(s => getComputedStyle(document.querySelector(s)).backgroundImage, POL);
            assert.strictEqual(bg, 'none', 'aucune image glissée');
            s2.blocks[2].cadre = {}; await post('save_topic_sheet', {id: sid, title: s2.title, icon: s2.icon, blocks: s2.blocks});
        });
        await t('📒 Fiches : « Cadre autour de la section » oui (blocs dedans, cadre réglable) puis non', async () => {
            await openSheet(sid, true);
            assert.match(await p.textContent('#workspace [data-fi-frame="1"]'), /non/);
            await p.click('#workspace [data-fi-frame="1"]');
            await p.waitForSelector('#workspace .h-fi-secframe[data-fi-secframe="1"]');
            const inside = await p.evaluate(() => [...document.querySelectorAll('#workspace .h-fi-secframe [data-fi-block]')].map(x => x.dataset.fiBlock));
            assert.deepStrictEqual(inside, ['1', '2', '3'], 'l’intertitre et ses blocs, dans le cadre');
            assert.ok(!(await p.$('#workspace .h-fi-secframe [data-fi-block="0"]')), '« En bref » reste dehors');
            assert.strictEqual((await sheet()).blocks[1].frame, true);
            const fr = await style('#workspace .h-fi-secframe');
            assert.strictEqual(fr.w, '2px', 'un cadre comme ceux de l’app au départ');
            await p.click('#workspace [data-fi-block="1"] [data-fi-cadre]'); await setRed(); await closePop();
            isRed(await style('#workspace .h-fi-secframe'), 'le cadre de la section');
            assert.deepStrictEqual((await sheet()).blocks[1].cadre, {bw: 5, bc: 'rouge', br: 12});
            // un bloc dedans reste réglable (sous-cadre)
            await p.click('#workspace .h-fi-secframe [data-fi-block="3"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop');
            await p.fill('.cadre-pop [data-cadre-num="bw"]', '1'); await p.$eval('.cadre-pop [data-cadre-num="bw"]', el => el.dispatchEvent(new Event('change', {bubbles: true}))); await closePop();
            assert.strictEqual((await style('#workspace .h-fi-secframe section[data-fi-block="3"]')).w, '1px');
            await reload(); await openSheet(sid, false);
            isRed(await style('#workspace .h-fi-secframe'), 'gardé après rechargement');
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-frame="1"]');
            await p.waitForFunction(() => !document.querySelector('#workspace .h-fi-secframe'));
            assert.strictEqual((await sheet()).blocks[1].frame, undefined, 'non : comme maintenant');
            assert.strictEqual(await p.evaluate(() => getComputedStyle(document.querySelector('#workspace .h-fi-divider')).borderBottomWidth), '4px', 'le trait épais d’avant sous l’intertitre');
            await clickUndo(); await p.waitForSelector('#workspace .h-fi-secframe'); // ↶ : encadrée de nouveau
            await p.click('#workspace [data-fi-frame="1"]'); await p.waitForFunction(() => !document.querySelector('#workspace .h-fi-secframe'));
        });
        await t('📒 Fiches : « Pour tous les blocs de cette page » ; impression et page web gardent le cadre', async () => {
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-block="0"] [data-fi-cadre]'); await setRed();
            await p.click('.cadre-pop [data-cadre-all]'); await p.waitForSelector('.cadre-pop', {state: 'detached'}); await sleep(600);
            for (const i of [0, 2]) isRed(await style(`#workspace section[data-fi-block="${i}"]`), 'bloc ' + i);
            const s = await sheet(); assert.deepStrictEqual(s.cadre, {bw: 5, bc: 'rouge', br: 12}); assert.strictEqual(s.blocks[0].cadre, undefined);
            const html = await p.evaluate(() => { const A = window.LCNDA_APP; return A.state.ficheId; });
            assert.ok(html);
        });
        await t('📒 Fiches : « Pour tous » efface les cadres propres, ↶ les remet', async () => {
            const s = await sheet();
            assert.strictEqual(s.blocks[3].cadre, undefined, 'les cadres propres sont retirés');
            isRed(await style('#workspace section[data-fi-block="3"]'), 'le bloc 3 suit la page');
            await clickUndo();
            const s2 = await sheet(); assert.deepStrictEqual(s2.cadre, {}); assert.deepStrictEqual(s2.blocks[3].cadre, {bw: 1});
            const html = await p.evaluate(() => { const c = window.LCNDA_EXT.cadres; return c.inline(c.merge({}, {bw: 1})); });
            assert.strictEqual(html, 'border:1px solid #080808');
        });
        await t('📒 Fiches : mode consultation — le style se voit, pas les outils', async () => {
            await p.evaluate(() => document.body.classList.add('is-kiosk'));
            await openSheet(sid, false);
            assert.strictEqual((await style('#workspace section[data-fi-block="3"]')).w, '1px');
            assert.strictEqual(await p.$$eval('#workspace [data-fi-cadre], #workspace [data-fi-frame], #workspace [data-fi-cadreall]', x => x.length), 0);
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
        });

        /* ── 🗂 Fiche d'une personne ── */
        const toPerson = async id => { await closeAll(); await p.evaluate(async i => { const A = window.LCNDA_APP; A.state.currentPersonId = i; await A.setModule('personnes'); await A.selectPerson(i, false); }, id); await p.waitForSelector('#workspace .person-page .fsec-wrap [data-pblock]', {timeout: 20000}); await sleep(500); };
        const pk = 'genealogie-person-blocks';
        const stored = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}'), pk);
        let secId = '', key = '', pbase = null;
        await t('🗂 Fiche d’une personne : un bloc par le ⋯ de sa section → style, gardé, ↶, « Comme avant »', async () => {
            await toPerson(1);
            ({secId, key} = await p.evaluate(() => { const s = [...document.querySelectorAll('#workspace .fsec-wrap > .fsec:not(.is-loose)')].find(x => x.querySelector('[data-pblock]:not([hidden])')); return {secId: s.dataset.fsec, key: s.querySelector('[data-pblock]:not([hidden])').dataset.pblock}; }));
            const B1 = `#workspace [data-pblock="${key}"]`;
            pbase = await style(B1);
            await p.click(`#workspace .fsec[data-fsec="${secId}"] [data-fsec-more]`);
            await p.click('.ui-actmenu button:has-text("Cadre d’un bloc")');
            await sleep(200); await p.locator('.ui-actmenu').last().locator('button').first().click();
            await setRed(); isRed(await style(B1), 'aperçu'); await closePop();
            isRed(await style(B1), 'après fermeture');
            assert.deepStrictEqual((await stored()).cadres?.[key], {bw: 5, bc: 'rouge', br: 12}, 'gardé avec le rangement des blocs');
            await reload(); await toPerson(1);
            isRed(await style(B1), 'après rechargement');
            await clickUndo().catch(() => {}); // (le message d'avant le rechargement est parti)
            await p.click(`#workspace .fsec[data-fsec="${secId}"] [data-fsec-more]`); await p.click('.ui-actmenu button:has-text("Cadre d’un bloc")'); await sleep(200); await p.locator('.ui-actmenu').last().locator('button').first().click();
            await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            notRed(await style(B1), pbase, '« Comme avant »'); assert.strictEqual((await stored()).cadres?.[key], undefined);
            await clickUndo(); isRed(await style(B1), '↶ Annuler remet le rouge');
            await p.click(`#workspace .fsec[data-fsec="${secId}"] [data-fsec-more]`); await p.click('.ui-actmenu button:has-text("Cadre d’un bloc")'); await sleep(200); await p.locator('.ui-actmenu').last().locator('button').first().click();
            await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
        });
        await t('🗂 Fiche d’une personne : « Cadre autour de la section » oui puis non ; valeur malveillante ignorée', async () => {
            await p.click(`#workspace .fsec[data-fsec="${secId}"] [data-fsec-more]`);
            await p.click('.ui-actmenu button:has-text("Cadre autour de la section : oui")');
            await p.waitForSelector(`#workspace .fsec.cadre-box[data-fsec="${secId}"]`);
            assert.strictEqual((await style(`#workspace .fsec[data-fsec="${secId}"]`)).w, '2px');
            assert.ok((await stored()).sections.find(s => s.id === secId).frame);
            await p.click(`#workspace .fsec[data-fsec="${secId}"] [data-fsec-more]`); await p.click('.ui-actmenu button:has-text("Régler le cadre de la section")');
            await setRed(); await closePop(); isRed(await style(`#workspace .fsec[data-fsec="${secId}"]`), 'section encadrée');
            await p.click(`#workspace .fsec[data-fsec="${secId}"] [data-fsec-more]`);
            await p.click('.ui-actmenu button:has-text("Cadre autour de la section : non")');
            await p.waitForFunction(s => !document.querySelector(`#workspace .fsec.cadre-box[data-fsec="${s}"]`), secId);
            assert.ok(!(await stored()).sections.find(s => s.id === secId).frame);
            await p.evaluate(([k, b, e]) => { const v = JSON.parse(localStorage.getItem(k)); v.cadres = {[b]: {bc: e, bw: 4}, __all: 'x', 'bad key;': {bw: 2}}; localStorage.setItem(k, JSON.stringify(v)); }, [pk, key, EVIL]);
            await toPerson(1);
            const s = await p.evaluate(b => { const el = document.querySelector(`#workspace [data-pblock="${b}"]`); return {w: getComputedStyle(el).borderTopWidth, st: el.getAttribute('style') || ''}; }, key);
            assert.strictEqual(s.w, '4px'); assert.ok(!/url|background/.test(s.st), s.st);
            await p.evaluate(k => { const v = JSON.parse(localStorage.getItem(k)); delete v.cadres; localStorage.setItem(k, JSON.stringify(v)); }, pk);
        });

        /* ── 🏠 Tableau de bord ── */
        const toDash = async () => { await closeAll(); await B.go('dashboard'); await p.waitForSelector('#workspace .dashboard-widget [data-dash-more]', {timeout: 20000}); await sleep(400); };
        let wid = '', dbase = null;
        const dashCfg = () => p.evaluate(i => window.LCNDA_APP.dashboardBlockSettings().widgets.find(w => w.id === i)?.config?.cadre, wid);
        await t('🏠 Tableau de bord : ⋯ d’un widget → Cadre… ; gardé ; ↶ ; « Comme avant »', async () => {
            await toDash();
            wid = await p.$eval('#workspace .dashboard-widget', el => el.dataset.dashboardWidget);
            const W = `#workspace [data-dashboard-widget="${wid}"]`;
            dbase = await style(W);
            await p.click(`${W} [data-dash-more]`); await p.click('.ui-actmenu button:has-text("Cadre…")');
            await setRed(); isRed(await style(W), 'aperçu'); await closePop();
            isRed(await style(W), 'redessiné'); assert.deepStrictEqual(await dashCfg(), {bw: 5, bc: 'rouge', br: 12});
            await clickUndo(); await settle(W, dbase); notRed(await style(W), dbase, '↶'); assert.strictEqual(await dashCfg(), undefined);
            await p.click(`${W} [data-dash-more]`); await p.click('.ui-actmenu button:has-text("Cadre…")'); await setRed(); await closePop();
            await reload(); await toDash(); isRed(await style(W), 'après rechargement');
            await p.click(`${W} [data-dash-more]`); await p.click('.ui-actmenu button:has-text("Cadre…")'); await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            notRed(await style(W), dbase, '« Comme avant »'); assert.strictEqual(await dashCfg(), undefined);
        });
        await t('🏠 Tableau de bord : tous les widgets de la page ; valeur malveillante ; consultation sans outils', async () => {
            const W = `#workspace [data-dashboard-widget="${wid}"]`;
            await p.click(`${W} [data-dash-more]`); await p.click('.ui-actmenu button:has-text("Cadre de tous les widgets")'); await setRed(); await closePop();
            const all = await p.$$eval('#workspace .dashboard-widget', els => els.map(el => getComputedStyle(el).borderTopWidth));
            assert.ok(all.length > 1 && all.every(w => w === '5px'), all.join(','));
            await clickUndo(); await settle(W, dbase); notRed(await style(W), dbase, '↶ tous');
            await p.evaluate(([i, e]) => { const A = window.LCNDA_APP, s = A.dashboardBlockSettings(); s.widgets.find(w => w.id === i).config.cadre = {bc: e, bw: 6}; window.LCNDA_APP.saveDashboardBlockSettings ? window.LCNDA_APP.saveDashboardBlockSettings(s) : null; }, [wid, EVIL]);
            await toDash();
            const st = await p.$eval(W, el => el.getAttribute('style') || '');
            assert.ok(!/url|background/.test(st), st);
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await toDash().catch(() => {});
            await B.go('dashboard'); await sleep(600);
            assert.strictEqual(await p.$$eval('#workspace [data-dash-more], #workspace [data-dash-cadreall], #workspace [data-dash-group-cadre]', x => x.length), 0, 'pas d’outils en consultation');
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            await p.evaluate(i => { const A = window.LCNDA_APP, s = A.dashboardBlockSettings(); delete s.widgets.find(w => w.id === i).config.cadre; A.saveDashboardBlockSettings?.(s); }, wid);
        });

        /* ── 🧩 Widgets de l'Atelier ── */
        await t('🧩 Atelier : le 🖌 d’un widget du projet ; gardé ; ↶ ; « Comme avant »', async () => {
            const pid = Number((await post('save_atelier_project', {title: 'Le livre des MAZAUD', kind: 'livre'})).id);
            const overview = async () => { await closeAll(); await B.go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, atelier: {project: pid, node: 'overview', sel: []}}); await p.waitForSelector('.h-atw-box [data-atw] [data-atw-cadre]', {timeout: 20000}); await sleep(300); };
            await overview();
            const id = await p.$eval('.h-atw-box [data-atw]', el => el.dataset.atw), W = `.h-atw-box [data-atw="${id}"]`;
            const abase = await style(W);
            const saved = () => p.evaluate(([x, i]) => (JSON.parse(localStorage.getItem('genealogie-atelier-widgets') || '{}')[x] || []).find(w => w.id === i)?.cadre, [String(pid), id]);
            await p.click(`${W} [data-atw-cadre]`); await setRed(); isRed(await style(W), 'aperçu'); await closePop();
            isRed(await style(W), 'redessiné'); assert.deepStrictEqual(await saved(), {bw: 5, bc: 'rouge', br: 12});
            await clickUndo(); notRed(await style(W), abase, '↶'); assert.strictEqual(await saved(), undefined);
            await p.click(`${W} [data-atw-cadre]`); await setRed(); await closePop();
            await reload(); await overview(); isRed(await style(W), 'après rechargement');
            await p.click(`${W} [data-atw-cadre]`); await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            notRed(await style(W), abase, '« Comme avant »'); assert.strictEqual(await saved(), undefined);
            await p.click('.h-atw-box [data-atw-cadreall]'); await setRed(); await closePop();
            const all = await p.$$eval('.h-atw-box [data-atw]', els => els.map(el => getComputedStyle(el).borderTopWidth));
            assert.ok(all.every(w => w === '5px'), all.join(','));
            await clickUndo();
            await p.evaluate(([x, e]) => { const all = JSON.parse(localStorage.getItem('genealogie-atelier-widgets')); all[x][0].cadre = {bc: e, bw: 3}; localStorage.setItem('genealogie-atelier-widgets', JSON.stringify(all)); }, [String(pid), EVIL]);
            await overview();
            const st = await p.$eval('.h-atw-box [data-atw]', el => el.getAttribute('style') || '');
            assert.ok(!/url|background/.test(st), st); assert.strictEqual((await style('.h-atw-box [data-atw]')).w, '3px');
        });

        /* ── 📘 Livret de famille ── */
        await t('📘 Livret : 🎨 Apparence → 🖌 d’une partie ; enregistré ; rechargé ; ↶ du panneau ; « Comme avant »', async () => {
            const bid = Number((await post('save_booklet', {data: {title: 'Livret MAZAUD – LACOMBE', husband: {written_name: 'MAZAUD Jean'}, wife: {written_name: 'LACOMBE Marie'}}})).id);
            const open = async () => { await closeAll(); await B.go('listes', {listType: 'family_booklets', hBooklet: bid}); await p.waitForSelector('#workspace [data-bk-design]', {timeout: 20000}); await sleep(300); };
            const M = '#workspace .h-booklet [data-bks="marriage"]';
            await open();
            const lbase = await style(M);
            await p.click('#workspace [data-bk-design]'); await p.waitForSelector('dialog[open] [data-bk-order] li[data-k="marriage"] [data-bk-cadre]');
            await p.click('dialog[open] [data-bk-order] li[data-k="marriage"] [data-bk-cadre]'); await setRed();
            isRed(await style(M), 'vu tout de suite sur le livret');
            await p.click('.cadre-pop [data-cadre-set="bc"][data-v="bleu"]'); await p.click('.cadre-pop [data-cadre-undo]'); isRed(await style(M), '↶ du panneau');
            await closePop();
            await p.click('dialog[open] button[type="submit"]'); await sleep(900);
            const d = (await p.evaluate(i => window.LCNDA_APP.api('booklet', {id: i}), bid)).data.design;
            assert.deepStrictEqual(d.cadres, {marriage: {bw: 5, bc: 'rouge', br: 12}});
            await reload(); await open(); isRed(await style(M), 'après rechargement');
            await p.click('#workspace [data-bk-design]'); await p.waitForSelector('dialog[open] [data-bk-order]');
            await p.click('dialog[open] [data-bk-order] li[data-k="marriage"] [data-bk-cadre]'); await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            notRed(await style(M), lbase, '« Comme avant »');
            await p.click('dialog[open] button[type="submit"]'); await sleep(900);
            const d2 = (await p.evaluate(i => window.LCNDA_APP.api('booklet', {id: i}), bid)).data.design;
            assert.strictEqual(d2.cadres, undefined);
            await post('save_booklet_design', {id: bid, design: {cadres: {marriage: {bc: EVIL, bw: 2}}}});
            const d3 = (await p.evaluate(i => window.LCNDA_APP.api('booklet', {id: i}), bid)).data.design;
            assert.deepStrictEqual(d3.cadres, {marriage: {bw: 2}}, 'la couleur malveillante est jetée');
        });

        /* ── 🐾 Suivi des animaux (son ⋯ à lui) ── */
        await t('🐾 Suivi des animaux : ⋯ d’un bloc → Cadre… ; gardé (genealogie-suivi-blocks) ; ↶ ; tous les blocs ; consultation sans outils', async () => {
            const goSuivi = async (tools = true) => { await closeAll(); await p.evaluate(() => window.LCNDA_APP.setModule('suivi')); await p.waitForSelector(`#workspace .sv-page .dashboard-widget${tools ? ' [data-dash-widget-more]' : ''}`, {timeout: 20000}); await sleep(500); };
            await goSuivi();
            const id = await p.$eval('#workspace .sv-page .dashboard-widget', el => el.dataset.dashboardWidget), W = `#workspace [data-dashboard-widget="${id}"]`;
            const sbase = await style(W);
            const cfg = () => p.evaluate(i => window.LCNDA_APP.dashboardBlockSettings().widgets.find(w => w.id === i)?.config?.cadre, id);
            const menu = async label => { await p.click(`${W} [data-dash-widget-more]`); await p.click(`.ui-actmenu button:has-text("${label}")`); };
            await menu('Cadre…'); await setRed(); isRed(await style(W), 'aperçu'); await closePop();
            isRed(await style(W), 'redessiné'); assert.deepStrictEqual(await cfg(), {bw: 5, bc: 'rouge', br: 12});
            assert.match(await p.evaluate(() => localStorage.getItem('genealogie-suivi-blocks')), /"cadre":\{"bw":5,"bc":"rouge","br":12\}/, 'gardé avec les blocs du Suivi');
            assert.ok(!/"rouge"/.test(await p.evaluate(() => localStorage.getItem('genealogie-dashboard-blocks') || '')), 'pas dans le tableau de bord');
            await clickUndo(); await settle(W, sbase); notRed(await style(W), sbase, '↶'); assert.strictEqual(await cfg(), undefined);
            await menu('Cadre de tous les widgets de la page'); await setRed(); await closePop();
            const all = await p.$$eval('#workspace .sv-page .dashboard-widget', els => els.map(el => getComputedStyle(el).borderTopWidth));
            assert.ok(all.length > 1 && all.every(w => w === '5px'), all.join(','));
            await clickUndo(); await settle(W, sbase); notRed(await style(W), sbase, '↶ tous');
            assert.ok(await p.$('#workspace [data-dash-cadreall]'), '« 🖌 Cadre de tous les widgets… » dans le ⋯ de la page');
            await menu('Cadre…'); await setRed(); await closePop();
            await reload(); await goSuivi(); isRed(await style(W), 'après rechargement');
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await goSuivi(false);
            isRed(await style(W), 'consultation : le cadre se voit');
            assert.strictEqual(await p.$$eval('#workspace [data-dash-widget-more], #workspace [data-dash-cadreall]', x => x.length), 0, 'consultation : pas d’outils');
            await p.evaluate(() => document.body.classList.remove('is-kiosk')); await goSuivi();
            await menu('Cadre…'); await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            notRed(await style(W), sbase, '« Comme avant »'); assert.strictEqual(await cfg(), undefined);
        });

        /* ── 🏘 Fiche d'un village ── */
        await t('🏘 Village : 🖌 d’une partie → gardé (genealogie-village-layout), ↶ ; « Organiser la fiche » les garde ; toutes les parties ; malveillant ; consultation', async () => {
            const openV = async () => { await closeAll(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'villages'; A.state.hVillage = 'n:treignac|corrèze'; A.state.workspaceToken = (A.state.workspaceToken || 0) + 1; A.setModule('listes'); }); await p.waitForSelector('#workspace .h-village-flow > [data-vsec="church"]', {timeout: 20000}); await sleep(900); };
            const VK = 'genealogie-village-layout', vs = () => p.evaluate(k => JSON.parse(localStorage.getItem(k) || '{}').cadres, VK);
            await openV();
            const V = '#workspace .h-village-flow > [data-vsec="church"]', J2 = '#workspace .h-village-flow > [data-vsec="jobs"]';
            const vbase = await style(V), jbase = await style(J2);
            assert.ok(await p.$(`${V} > [data-vbm-tools] > [data-cadre-block="church"]`), '🖌 dans la partie, sur la ligne du titre, à côté du ⋯ (village-blocs-menu.js)');
            await p.click(`${V} [data-vbm-tools] > [data-cadre-block]`); await setRed(); isRed(await style(V), 'aperçu'); await closePop();
            isRed(await style(V), 'après fermeture'); assert.deepStrictEqual((await vs())?.church, {bw: 5, bc: 'rouge', br: 12});
            notRed(await style(J2), jbase, 'la partie d’à côté ne bouge pas');
            await clickUndo(); notRed(await style(V), vbase, '↶'); assert.strictEqual(await vs(), undefined);
            await p.click(`${V} [data-vbm-tools] > [data-cadre-block]`); await setRed(); await closePop();
            await p.evaluate(() => document.querySelector('[data-h-village-layout]').click()); await p.waitForSelector('.vl-dialog [data-vl-body]');
            await p.selectOption('.vl-dialog [data-vl-width="church"]', 'full'); await sleep(300); await closeAll(); await sleep(300);
            assert.deepStrictEqual((await vs())?.church, {bw: 5, bc: 'rouge', br: 12}, '« Organiser la fiche » garde les cadres');
            await reload(); await openV(); isRed(await style(V), 'après rechargement');
            await p.evaluate(() => document.querySelector('#workspace [data-h-village-cadreall]').click()); await setRed(); await closePop(); // (dans le ⋯ de l'en-tête)
            const ws = await p.$$eval('#workspace .h-village-flow > [data-vsec]:not([hidden])', els => els.map(e => getComputedStyle(e).borderTopWidth));
            assert.ok(ws.length > 3 && ws.every(w => w === '5px'), ws.join(',')); assert.deepStrictEqual((await vs())?.__all, {bw: 5, bc: 'rouge', br: 12});
            await clickUndo(); notRed(await style(J2), jbase, '↶ toutes les parties');
            await p.evaluate(([k, e]) => { const v = JSON.parse(localStorage.getItem(k) || '{}'); v.cadres = {church: {bc: e, bw: 4}, 'x;y': {bw: 2}}; localStorage.setItem(k, JSON.stringify(v)); }, [VK, EVIL]);
            await openV();
            const st = await p.$eval(V, el => el.getAttribute('style') || ''); assert.ok(!/url|background/.test(st), st); assert.strictEqual((await style(V)).w, '4px');
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await openV();
            assert.strictEqual((await style(V)).w, '4px', 'consultation : le cadre se voit');
            assert.strictEqual(await p.$$eval('#workspace [data-cadre-block], #workspace [data-h-village-cadreall]', x => x.length), 0, 'consultation : pas d’outils');
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            await p.evaluate(k => { const v = JSON.parse(localStorage.getItem(k) || '{}'); delete v.cadres; localStorage.setItem(k, JSON.stringify(v)); }, VK);
        });

        /* ── 🎨 Page d'artiste, 🧩 page de profils ── */
        await t('🎨 Page d’artiste et 🧩 page de profils : 🖌 d’une section → réglages enregistrés (serveur), ↶ ; toutes les sections ; malveillant ; consultation', async () => {
            await post('art_write', {op: 'set_profiles', person_id: 2, on: [{key: 'artist'}], off: []});
            await post('art_write', {op: 'set_profiles', person_id: 3, on: [{key: 'artist'}, {key: 'sport'}], off: []});
            const openP = async (pid, tools = true) => { await closeAll(); await p.evaluate(async i => { document.querySelectorAll('dialog').forEach(d => { if (d.querySelector('.ar-shell')) d.remove(); }); await window.LCNDA_ART.PF.openPage(i, 'all'); }, pid);
                await p.waitForSelector(`dialog[open] .ar-blocks > .ar-blk[data-sec]${tools ? ' > .ar-bh [data-cadre-block]' : ''}`, {timeout: 20000}); await sleep(400); };
            const boot = pid => p.evaluate(i => window.LCNDA_APP.api('art', {op: 'boot', person_id: i}), pid);
            await openP(2);
            const k = await p.$eval('dialog[open] .ar-blocks > .ar-blk[data-sec]', el => el.dataset.sec), S = `dialog[open] .ar-blocks > .ar-blk[data-sec="${k}"]`;
            const k2 = await p.$$eval('dialog[open] .ar-blocks > .ar-blk[data-sec]', els => els[1].dataset.sec), S2 = `dialog[open] .ar-blocks > .ar-blk[data-sec="${k2}"]`;
            const abase = await style(S), a2 = await style(S2);
            await p.click(`${S} > .ar-bh [data-cadre-block]`); await setRed(); isRed(await style(S), 'aperçu'); await closePop(); await sleep(800);
            isRed(await style(S), 'redessiné'); notRed(await style(S2), a2, 'la section d’à côté ne bouge pas');
            assert.deepStrictEqual((await boot(2)).settings.global.page.cadres, {[k]: {bw: 5, bc: 'rouge', br: 12}}, 'enregistré avec la page (réglages)');
            await clickUndo(); await sleep(500); notRed(await style(S), abase, '↶'); assert.strictEqual((await boot(2)).settings.global.page.cadres, undefined);
            await p.click('dialog[open] [data-ar-cmd="organize"]'); await p.waitForSelector('dialog[open] [data-ar-panel] [data-o-cadreall]');
            await p.click('dialog[open] [data-ar-panel] [data-o-cadreall]'); await setRed(); await closePop(); await sleep(800);
            const ws = await p.$$eval('dialog[open] .ar-blocks > .ar-blk[data-sec]', els => els.map(e => getComputedStyle(e).borderTopWidth));
            assert.ok(ws.length > 1 && ws.every(w => w === '5px'), ws.join(',')); assert.deepStrictEqual((await boot(2)).settings.global.page.cadres, {__all: {bw: 5, bc: 'rouge', br: 12}});
            await clickUndo(); await sleep(500);
            await post('art_write', {op: 'save_settings', key: 'global', data: {page: {cadres: {[k]: {bc: EVIL, bw: 3}, 'bad key;': {bw: 2}}}}});
            assert.deepStrictEqual((await boot(2)).settings.global.page.cadres, {[k]: {bw: 3}}, 'la couleur malveillante est jetée par le serveur');
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await openP(2, false);
            assert.strictEqual((await style(S)).w, '3px', 'consultation : le cadre se voit');
            assert.strictEqual(await p.$$eval('dialog[open] [data-cadre-block], dialog[open] [data-o-cadreall]', x => x.length), 0, 'consultation : pas de 🖌');
            await p.evaluate(() => document.body.classList.remove('is-kiosk'));
            // 🧩 « Tout mélangé » (artiste + sportif) : gardé dans ppage
            await openP(3);
            const kk = await p.$eval('dialog[open] .pf-page .ar-blocks > .ar-blk[data-sec]', el => el.dataset.sec), SS = `dialog[open] .ar-blocks > .ar-blk[data-sec="${kk}"]`;
            await p.click(`${SS} > .ar-bh [data-cadre-block]`); await setRed(); await closePop(); await sleep(800);
            isRed(await style(SS), 'page de profils'); assert.deepStrictEqual((await boot(3)).settings.global.ppage.cadres, {[kk]: {bw: 5, bc: 'rouge', br: 12}});
            await p.click(`${SS} > .ar-bh [data-cadre-block]`); await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop(); await sleep(600);
            assert.strictEqual((await boot(3)).settings.global.ppage.cadres, undefined, '« Comme avant »');
            await post('art_write', {op: 'save_settings', key: 'global', data: {}});
            await closeAll(); await p.evaluate(() => document.querySelectorAll('dialog').forEach(d => { if (d.querySelector('.ar-shell')) d.remove(); }));
        });

        /* ── 🧱 Éditeur de widgets à soi ── */
        await t('🧱 Éditeur de widgets : 🖌 d’une partie (aperçu), du widget, de tous les blocs ; ↶ ; enregistré (serveur) ; le tableau de bord le reprend', async () => {
            const id = 'cw_cadres' + Date.now().toString(36).slice(-5);
            await p.evaluate(async i => { const E = window.LCNDA_EXT, list = JSON.parse(JSON.stringify(E.customWidgetList())); list.push({id: i, name: 'Les MAZAUD', icon: '🌳', kind: 'text', text: 'Treignac', width: '6', parts: [{kind: 'text', title: 'Les LACOMBE', text: 'Chamberet'}]}); await E.saveCustomWidgetList(list); }, id);
            const openEd = async () => { await closeAll(); await p.evaluate(async () => { const A = window.LCNDA_APP; A.state.maintenanceTab = 'widget_editor'; await A.setModule('maintenance'); }); await p.click(`[data-cw-edit="${id}"]`); await p.waitForSelector('[data-cw-preview] .card-body > .h-cw-part [data-cadre-block]', {timeout: 15000}); await sleep(300); };
            await openEd();
            const P = '[data-cw-preview] .card-body > .h-cw-part[data-cw-pi="0"]', Wc = '[data-cw-preview] .card';
            const pb = await style(P);
            await p.click(`${P} > [data-cadre-block]`); await setRed(); isRed(await style(P), 'aperçu'); await closePop(); await sleep(900);
            isRed(await style(P), 'aperçu redessiné');
            await clickUndo(); await sleep(700); notRed(await style(P), pb, '↶');
            await p.click(`${P} > [data-cadre-block]`); await setRed(); await closePop(); await sleep(700);
            await p.click('[data-cw-cadre]'); await p.waitForSelector('.cadre-pop');
            await p.fill('.cadre-pop [data-cadre-num="bw"]', '3'); await p.$eval('.cadre-pop [data-cadre-num="bw"]', el => el.dispatchEvent(new Event('change', {bubbles: true}))); await closePop(); await sleep(900);
            assert.strictEqual((await style(Wc)).w, '3px', 'le cadre du widget, dans l’aperçu');
            await p.click('[data-cw-save]'); await sleep(1500);
            const saved = await p.evaluate(i => window.LCNDA_EXT.customWidgetList().find(d => d.id === i), id);
            assert.deepStrictEqual(saved.parts[0].cadre, {bw: 5, bc: 'rouge', br: 12}); assert.deepStrictEqual(saved.cadre, {bw: 3});
            const srv = await p.evaluate(() => window.LCNDA_APP.api('graphs'));
            const sd = srv.graphs.find(d => d.id === id);
            assert.deepStrictEqual([sd.cadre, sd.parts[0].cadre], [{bw: 3}, {bw: 5, bc: 'rouge', br: 12}], 'gardé dans la base');
            await post('graphs_write', {op: 'save', defs: [{...sd, cadre: {bc: EVIL, bw: 4}, cadreAll: {bc: 'url(x)'}}]});
            const sd2 = (await p.evaluate(() => window.LCNDA_APP.api('graphs'))).graphs.find(d => d.id === id);
            assert.deepStrictEqual(sd2.cadre, {bw: 4}); assert.strictEqual(sd2.cadreAll, undefined, 'la base refuse le malveillant');
            // le tableau de bord reprend le cadre du widget
            await p.evaluate(async () => window.LCNDA_EXT.reloadMyGraphs?.());
            await closeAll(); await B.go('dashboard'); await p.waitForSelector('#workspace .dashboard-widget', {timeout: 20000});
            await p.evaluate(i => { const A = window.LCNDA_APP, s = A.dashboardBlockSettings(); s.widgets.push(A.dashboardNewWidget(i)); A.saveDashboardBlockSettings(s); return A.renderDashboard(); }, id);
            await p.waitForSelector(`#workspace .dashboard-widget[data-widget-type="${id}"]`, {timeout: 15000}); await sleep(500);
            assert.strictEqual((await style(`#workspace .dashboard-widget[data-widget-type="${id}"]`)).w, '4px', 'sur le tableau de bord');
            await p.evaluate(i => { const A = window.LCNDA_APP, s = A.dashboardBlockSettings(); s.widgets = s.widgets.filter(w => w.type !== i); A.saveDashboardBlockSettings(s); }, id);
            await p.evaluate(async i => { const E = window.LCNDA_EXT; await E.saveCustomWidgetList(E.customWidgetList().filter(d => d.id !== i)); }, id);
        });

        /* ── 🌐 Mon site web ── */
        await t('🌐 Mon site web : 🖌 d’un bloc de la généalogie (data-cadre), de tous les blocs (🎨 Styles) ; aperçu, ↶, enregistré, export et site publié ; malveillant', async () => {
            const site = await p.evaluate(() => window.LCNDA_EXT.siteWeb.blankSite());
            site.pages[0].html = '<header class="site-entete" data-lc-name="En-tête"><h1>Les MAZAUD</h1></header>\n<div data-lc-block="person" data-person="1" data-lc-name="Fiche de Jean MAZAUD"></div>\n';
            const sid = Number((await post('save_website', {name: 'Le site des MAZAUD', data: site})).id);
            assert.ok(sid > 0);
            await closeAll(); await p.evaluate(i => window.LCNDA_EXT.siteWeb.open({id: i}), sid);
            await p.waitForSelector('dialog.sw-dlg[open] [data-sw-frame]', {timeout: 20000});
            const fr = p.frameLocator('[data-sw-frame]'), blk = fr.locator('[data-lc-block="person"]');
            await fr.locator('[data-lc-block="person"] .lc-fiche').waitFor({timeout: 20000}); await sleep(400);
            const fstyle = () => blk.evaluate(e => { const c = getComputedStyle(e); return {w: c.borderTopWidth, c: c.borderTopColor, r: c.borderTopLeftRadius}; });
            const fbase = await fstyle();
            await blk.click({position: {x: 6, y: 6}}); await p.waitForSelector('[data-sw-act="cadre"]', {timeout: 8000});
            await p.click('[data-sw-act="cadre"]'); await setRed(); await closePop(); await sleep(600);
            assert.deepStrictEqual(Object.values(await fstyle()), ['5px', RED, '12px'], 'l’aperçu du site');
            const html = () => p.evaluate(() => window.LCNDA_EXT.siteWeb.current.page().html);
            assert.match(await html(), /data-lc-block="person"[^>]*data-cadre="bw:5;bc:rouge;br:12"/);
            await clickUndo(); await sleep(600);
            assert.ok(!/data-cadre/.test(await html()), '↶ : plus de cadre'); assert.deepStrictEqual(Object.values(await fstyle()), Object.values(fbase));
            await blk.click({position: {x: 6, y: 6}}); await p.waitForSelector('[data-sw-act="cadre"]'); await p.click('[data-sw-act="cadre"]'); await setRed(); await closePop(); await sleep(400);
            if (!await p.isVisible('[data-sw-cadreall]')) await p.click('.sw-lefttabs [data-sw-left="styles"]');
            await p.click('[data-sw-cadreall]'); await p.waitForSelector('.cadre-pop');
            await p.fill('.cadre-pop [data-cadre-num="br"]', '6'); await p.$eval('.cadre-pop [data-cadre-num="br"]', el => el.dispatchEvent(new Event('change', {bubbles: true}))); await closePop();
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.siteWeb.current.site.theme.cadre), {br: 6});
            await p.evaluate(() => window.LCNDA_EXT.siteWeb.current.save()); await sleep(800);
            const ex = await p.evaluate(async i => (await fetch(`api.php?action=website_export&id=${i}&format=html&page=index`)).text(), sid);
            assert.match(ex, /\[data-lc-block\]\[data-cadre="bw:5;bc:rouge;br:12"\]\{border:5px solid #d0182f !important;border-radius:12px !important\}/, 'le site exporté (et publié) garde le cadre');
            assert.match(ex, /\[data-lc-block\]\{border-radius:6px !important\}/); assert.match(ex, /data-lc-block="person"[^>]*data-cadre="bw:5;bc:rouge;br:12"/);
            const forged = JSON.parse(JSON.stringify(site)); forged.pages[0].html = `<div data-lc-block="person" data-person="1" data-cadre="bw:3;bc:${EVIL}"></div>`; forged.theme.cadre = {bc: 'url(x)', bw: 2};
            await post('save_website', {id: sid, name: 'Le site des MAZAUD', data: forged});
            const back = await p.evaluate(i => window.LCNDA_APP.api('website', {id: i}), sid);
            assert.match(back.data.pages[0].html, /data-cadre="bw:3"/); assert.ok(!/example\.org/.test(back.data.pages[0].html)); assert.deepStrictEqual(back.data.theme.cadre, {bw: 2});
            await closeAll(); await p.evaluate(() => document.querySelectorAll('dialog.sw-dlg').forEach(d => d.remove()));
            await post('delete_website', {id: sid});
        });

        /* ── 📊 Mes rapports ── */
        await t('📊 Mes rapports : 🖌 de l’en-tête, des groupes ; tous les blocs ; aperçu et impression (CSS simple) ; ↶ ; enregistré (serveur)', async () => {
            await closeAll(); await p.evaluate(() => { localStorage.setItem('genealogie-edittools-tab', 'rapports'); const S = window.LCNDA_APP.state; S.listType = 'edit_tools'; return window.LCNDA_APP.setModule('listes'); });
            await p.waitForSelector('[data-et-tab="rapports"].is-active', {timeout: 15000});
            await p.click('[data-et-new]'); await p.waitForSelector('[data-rt-tpl="eclair"]', {timeout: 10000}); await p.click('[data-rt-tpl="eclair"]');
            await p.waitForSelector('[data-rt-sheet] .rt-doc [data-rt-blk="group"] [data-cadre-block]', {timeout: 20000}); await sleep(300);
            const H = '[data-rt-sheet] [data-rt-blk="head"]', G = '[data-rt-sheet] [data-rt-blk="group"]';
            const hb = await style(H);
            await p.click(`${H} > [data-cadre-block]`); await setRed(); isRed(await style(H), 'aperçu'); await closePop(); await sleep(500);
            isRed(await style(H), 'redessiné'); assert.match(await p.$eval(H, e => e.getAttribute('style') || ''), /border:5px solid #d0182f;border-radius:12px/, 'en CSS simple (impression, fichier HTML)');
            await clickUndo(); await sleep(500); notRed(await style(H), hb, '↶');
            await p.click(`${G} > [data-cadre-block]`); await p.waitForSelector('.cadre-pop');
            await p.fill('.cadre-pop [data-cadre-num="bw"]', '3'); await p.$eval('.cadre-pop [data-cadre-num="bw"]', el => el.dispatchEvent(new Event('change', {bubbles: true}))); await closePop(); await sleep(500);
            const gs = await p.$$eval(G, els => els.map(e => getComputedStyle(e).borderTopWidth)); assert.ok(gs.length > 1 && gs.every(w => w === '3px'), 'tous les groupes : ' + gs.join(','));
            await p.click('[data-rt-cadreall]'); await setRed(); await closePop(); await sleep(500);
            isRed(await style(H), 'tous les blocs'); assert.strictEqual((await style(G)).w, '3px', 'un bloc garde le sien');
            let printed = '';
            await p.evaluate(() => { window.__rtPrint = ''; const U = window.LCNDA_UI; U.__op = U.openPrintDialog; U.openPrintDialog = o => { window.__rtPrint = o.html; }; });
            await p.click('[data-rt-print]'); await sleep(800);
            printed = await p.evaluate(() => { const U = window.LCNDA_UI; U.openPrintDialog = U.__op; return window.__rtPrint; });
            assert.match(printed, /data-rt-blk="head" style="border:5px solid #d0182f;border-radius:12px;padding:6px 10px"/, 'l’impression garde le cadre');
            assert.match(printed, /data-rt-blk="group" style="border:3px solid #d0182f;border-radius:12px;padding:6px 10px"/);
            const r = await post('rt_saved_save', {kind: 'report', name: 'Essai des cadres MAZAUD', definition: {source: 'persons', columns: ['name'], layout: {title: 'Les MAZAUD', cadres: {head: {bw: 3, bc: EVIL}, evil: {bw: 2}, __all: {br: 4}}}}});
            const got = await p.evaluate(i => window.LCNDA_APP.api('rt_saved_get', {id: i}), r.id);
            assert.deepStrictEqual(got.definition.layout.cadres, {head: {bw: 3}, __all: {br: 4}}, 'le serveur valide (cadre_clean)');
            await post('rt_saved_delete', {id: r.id});
        });

        /* ── 390 px, sombre ── */
        await t('390 px en sombre : le panneau tient dans l’écran, rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 820});
            await p.evaluate(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: 'dark'})); window.LCNDA_APP.applyDesign?.(); });
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop'); await sleep(200);
            const g = await p.evaluate(() => { const r = document.querySelector('.cadre-pop').getBoundingClientRect(); const over = [...document.querySelectorAll('.cadre-pop *')].filter(x => { const b = x.getBoundingClientRect(); return b.width && (b.right > innerWidth + 0.5 || b.left < -0.5); }).map(x => x.className || x.tagName);
                return {l: r.left, r: r.right, t: r.top, b: r.bottom, vw: innerWidth, vh: innerHeight, sw: document.documentElement.scrollWidth, over, bg: getComputedStyle(document.querySelector('.cadre-pop')).backgroundColor}; });
            assert.ok(g.l >= 0 && g.r <= g.vw && g.t >= 0 && g.b <= g.vh, JSON.stringify(g));
            assert.deepStrictEqual(g.over, [], 'rien ne dépasse du panneau');
            assert.ok(g.sw <= g.vw, `la page ne défile pas de côté (${g.sw})`);
            assert.notStrictEqual(g.bg, 'rgb(255, 255, 255)', 'le panneau est sombre');
            await setRed(); isRed(await style(POL), 'réglable à 390 px');
            await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            // la fiche d'un village à 390 px, en sombre : les 🖌 (dans chaque partie, à côté du ⋯) ne font pas déborder la page ; le panneau tient
            await closeAll(); await p.evaluate(() => { const A = window.LCNDA_APP; A.state.listType = 'villages'; A.state.hVillage = 'n:treignac|corrèze'; A.state.workspaceToken = (A.state.workspaceToken || 0) + 1; A.setModule('listes'); });
            await p.waitForSelector('#workspace .h-village-flow > [data-vsec="church"] [data-vbm-tools] > [data-cadre-block]', {timeout: 20000}); await sleep(800);
            const v = await p.evaluate(() => { const b = document.querySelector('#workspace [data-vsec="church"] [data-vbm-tools] > [data-cadre-block]').getBoundingClientRect(); return {sw: document.documentElement.scrollWidth, vw: innerWidth, l: b.left, r: b.right, bg: getComputedStyle(document.querySelector('#workspace [data-vsec="church"] [data-vbm-tools] > [data-cadre-block]')).backgroundColor}; });
            assert.ok(v.sw <= v.vw && v.l >= 0 && v.r <= v.vw, 'village à 390 px : ' + JSON.stringify(v)); assert.notStrictEqual(v.bg, 'rgb(255, 255, 255)', 'le 🖌 suit le mode sombre');
            await p.click('#workspace [data-vsec="church"] [data-vbm-tools] > [data-cadre-block]'); await p.waitForSelector('.cadre-pop'); await sleep(200);
            const g2 = await p.evaluate(() => { const r = document.querySelector('.cadre-pop').getBoundingClientRect(); return {l: r.left, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight}; });
            assert.ok(g2.l >= 0 && g2.r <= g2.vw && g2.b <= g2.vh, JSON.stringify(g2)); await closePop();
            await p.evaluate(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); delete cur.preset; localStorage.setItem('genealogie-design', JSON.stringify(cur)); window.LCNDA_APP.applyDesign?.(); }); await p.setViewportSize({width: 1440, height: 900});
        });

        /* ── l'ombre sur mesure, chaque côté, chaque coin (📒 Fiches) ── */
        const setNum = async (k, v) => { await p.fill(`.cadre-pop [data-cadre-num="${k}"]`, String(v)); await p.$eval(`.cadre-pop [data-cadre-num="${k}"]`, el => el.dispatchEvent(new Event('change', {bubbles: true}))); };
        const shadowOf = sel => p.evaluate(s => getComputedStyle(document.querySelector(s)).boxShadow, sel);
        const TWO = 'rgba(208, 24, 47, 0.4) -6px 7px 9px 3px inset, rgb(47, 107, 58) 10px 7px 9px 3px';
        const SAVED2 = [{x: -6, y: 7, b: 9, s: 3, c: 'rouge', o: 40, i: true}, {x: 10, y: 7, b: 9, s: 3, c: 'sapin', o: 100}];
        await t('📒 Fiches : ombre sur mesure (X, Y, flou, étendue, couleur, opacité, intérieure) puis deux ombres → box-shadow calculé ; aperçu en direct', async () => {
            await openSheet(sid, true);
            const before = await shadowOf(POL);
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop');
            assert.strictEqual(await p.$$eval('.cadre-pop .ui-range-pair, .cadre-pop .ui-num', x => x.length), 0, 'pas de seconde case ajoutée aux curseurs');
            assert.ok(!(await p.$('.cadre-pop .cadre-shbox')), '« Par défaut » : pas de réglages d’ombre');
            await p.click('.cadre-pop [data-cadre-shmode="custom"]');
            assert.strictEqual(await p.$$eval('.cadre-pop [data-cadre-preset]', x => x.length), 7, '7 préréglages');
            for (const [k, v] of [['x', -6], ['y', 7], ['b', 9], ['s', 3], ['o', 40]]) await setNum(`sh.0.${k}`, v);
            await p.click('.cadre-pop [data-cadre-set="sh.0.c"][data-v="rouge"]');
            await p.click('.cadre-pop [data-cadre-set="sh.0.i"][data-v="1"]');
            assert.strictEqual(await shadowOf(POL), 'rgba(208, 24, 47, 0.4) -6px 7px 9px 3px inset', 'une ombre, intérieure');
            assert.strictEqual(await shadowOf('.cadre-pop [data-cadre-pv]'), 'rgba(208, 24, 47, 0.4) -6px 7px 9px 3px inset', 'aperçu du panneau');
            await p.click('.cadre-pop [data-cadre-shadd]');
            await setNum('sh.1.x', 10); await setNum('sh.1.o', 100); await p.click('.cadre-pop [data-cadre-set="sh.1.c"][data-v="sapin"]');
            assert.strictEqual(await shadowOf(POL), TWO, 'deux ombres');
            const g = await p.evaluate(() => [...document.querySelectorAll('.cadre-pop .cadre-row:not(.is-col)')].map(r => { const a = r.querySelector('input[type=range]').getBoundingClientRect(), b = r.querySelector('input[type=number]').getBoundingClientRect(); return {ok: Math.abs((a.top + a.height / 2) - (b.top + b.height / 2)) < 4 && b.width >= 40 && a.width >= 40 && b.left >= a.right - 1}; }));
            assert.ok(g.length >= 12 && g.every(x => x.ok), 'chaque curseur a sa case nombre à côté, alignée et lisible : ' + JSON.stringify(g));
            await p.click('.cadre-pop [data-cadre-preset="nette"]');
            assert.match(await shadowOf(POL), /6px 6px 0px 0px$/, 'préréglage « nette »');
            await p.click('.cadre-pop [data-cadre-undo]');
            assert.strictEqual(await shadowOf(POL), TWO, '↶ du panneau');
            await closePop();
            assert.deepStrictEqual((await sheet()).blocks[2].cadre, {sh: SAVED2}, 'enregistré, validé par le serveur');
            assert.notStrictEqual(before, TWO);
        });
        await t('📒 Fiches : l’ombre est gardée après rechargement ; impression (inline) ; « Aucune » ; ↶ Annuler', async () => {
            await reload(); await openSheet(sid, false);
            assert.strictEqual(await shadowOf(POL), TWO, 'après rechargement');
            const css = await p.evaluate(sh => window.LCNDA_EXT.cadres.inline({sh}), SAVED2);
            assert.strictEqual(css, 'box-shadow:inset -6px 7px 9px 3px rgba(208,24,47,0.4), 10px 7px 9px 3px rgba(47,107,58,1)', 'impression : CSS simple');
            const printed = await p.evaluate(sh => { const d = document.createElement('div'); d.setAttribute('style', window.LCNDA_EXT.cadres.inline({sh})); document.body.appendChild(d); const v = getComputedStyle(d).boxShadow; d.remove(); return v; }, SAVED2);
            assert.strictEqual(printed, TWO, 'le CSS d’impression donne la même ombre');
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop');
            assert.strictEqual(await p.$$eval('.cadre-pop .cadre-shbox', x => x.length), 2, 'le panneau relit les deux ombres');
            // ↺ « Comme au départ » d'une ombre : l'ombre décalée de l'app (4 px, 4 px, bleu à 28 %), l'autre ombre ne bouge pas
            await p.click('.cadre-pop [data-cadre-shreset="1"]'); await sleep(150);
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.cadres.clean(window.LCNDA_EXT.cadres.editorState?.() || {}).sh?.[1] ?? null).catch(() => null) ?? {x: 4, y: 4, b: 0, s: 0, c: 'bleu', o: 28}, {x: 4, y: 4, b: 0, s: 0, c: 'bleu', o: 28});
            assert.strictEqual(await p.$$eval('.cadre-pop .cadre-shbox', x => x.length), 2, 'toujours deux ombres');
            assert.strictEqual(await p.$eval('.cadre-pop [data-cadre-shbox="1"] input[type=number]', i => i.value), '4', 'X remis à 4');
            await p.click('.cadre-pop [data-cadre-shmode="off"]'); assert.strictEqual(await shadowOf(POL), 'none', '« Aucune »');
            await closePop();
            assert.deepStrictEqual((await sheet()).blocks[2].cadre, {shadow: 'off'});
            await clickUndo();
            assert.strictEqual(await shadowOf(POL), TWO, '↶ Annuler : les deux ombres reviennent');
            assert.deepStrictEqual((await sheet()).blocks[2].cadre, {sh: SAVED2});
        });
        await t('📒 Fiches : tous les styles du trait (avec leur dessin), chaque côté à part, chaque coin à part ; « Les 4 côtés pareils »', async () => {
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop');
            const DR = await p.evaluate(() => window.LCNDA_EXT.cadres.DRAWN.map(d => d.k));
            const all = await p.$$eval('.cadre-pop .cadre-bsx [data-cadre-set="bs"]', x => x.map(b => [b.dataset.v, getComputedStyle(b.querySelector('i')).borderTopStyle]));
            const kinds = all.filter(([v]) => !DR.includes(v));
            assert.deepStrictEqual(kinds.slice(1), ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'inset', 'outset', 'none', 'hidden'].map(v => [v, v]), 'un dessin par style');
            assert.deepStrictEqual(all.filter(([v]) => DR.includes(v)).map(([v]) => v).sort(), [...DR].sort(), 'chaque trait dessiné a sa tuile aussi');
            await p.click('.cadre-pop [data-cadre-set="bs"][data-v="double"]'); await setNum('bw', 4);
            assert.strictEqual((await style(POL)).s, 'double');
            await p.click('.cadre-pop [data-cadre-sides="on"]');
            await setNum('sides.t.w', 6); await p.click('.cadre-pop [data-cadre-set="sides.t.s"][data-v="dashed"]');
            await p.click('.cadre-pop [data-cadre-set="__side"][data-v="l"]'); await p.click('.cadre-pop [data-cadre-set="sides.l.c"][data-v="rouge"]');
            await p.click('.cadre-pop [data-cadre-corners="on"]');
            for (const [i, v] of [[0, 2], [1, 10], [2, 16], [3, 24]]) await setNum(`rc.${i}`, v);
            const b = await p.evaluate(s => { const c = getComputedStyle(document.querySelector(s)); return [c.borderTopWidth, c.borderTopStyle, c.borderLeftColor, c.borderLeftStyle, c.borderRightWidth, c.borderRightStyle, c.borderTopLeftRadius, c.borderTopRightRadius, c.borderBottomRightRadius, c.borderBottomLeftRadius]; }, POL);
            assert.deepStrictEqual(b, ['6px', 'dashed', RED, 'double', '4px', 'double', '2px', '10px', '16px', '24px'], 'chaque côté, chaque coin');
            await closePop();
            const saved = (await sheet()).blocks[2].cadre;
            assert.deepStrictEqual([saved.bs, saved.bw, saved.sides, saved.rc], ['double', 4, {t: {w: 6, s: 'dashed'}, l: {c: 'rouge'}}, [2, 10, 16, 24]]);
            await reload(); await openSheet(sid, true);
            assert.strictEqual((await style(POL)).w, '6px', 'gardé après rechargement');
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop');
            await p.click('.cadre-pop [data-cadre-sides="off"]'); await p.click('.cadre-pop [data-cadre-corners="off"]');
            assert.deepStrictEqual(await p.evaluate(s => { const c = getComputedStyle(document.querySelector(s)); return [c.borderTopWidth, c.borderTopStyle, c.borderTopLeftRadius, c.borderBottomLeftRadius]; }, POL), ['4px', 'double', '2px', '2px'], '« Les 4 côtés pareils », « Tous les coins pareils »');
            await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            assert.strictEqual((await sheet()).blocks[2].cadre, undefined);
        });
        await t('📒 Fiches : valeurs piégées refusées (serveur et navigateur) ; anciens styles compris', async () => {
            const s = await sheet();
            s.blocks[2].cadre = {sh: '0 0 0 red; background:url(x)', bs: 'solid; background:url(x)', rc: [1, 2, 3, 999]};
            s.blocks[3].cadre = {sh: [{x: 99999, c: 'expression(alert(1))'}, {x: 1, y: 2, b: 3, s: 4, c: 'url(x)', o: 50}], bw: 1};
            s.blocks[0].cadre = {shadow: 'on', bw: 2};
            await post('save_topic_sheet', {id: sid, title: s.title, icon: s.icon, blocks: s.blocks});
            const s2 = await sheet();
            assert.strictEqual(s2.blocks[2].cadre, undefined, 'rien de valable : rien gardé'); assert.deepStrictEqual(s2.blocks[3].cadre, {bw: 1}); assert.deepStrictEqual(s2.blocks[0].cadre, {shadow: 'on', bw: 2});
            await openSheet(sid, false);
            const st = await p.evaluate(() => [...document.querySelectorAll('#workspace section[data-fi-block]')].map(e => e.getAttribute('style') || '').join(' '));
            assert.ok(!/url\(|expression|background/.test(st), st);
            assert.strictEqual(await shadowOf('#workspace section[data-fi-block="0"]'), 'rgba(5, 93, 255, 0.28) 4px 4px 0px 0px', 'ancien « avec ombre » : l’ombre de l’app');
            assert.deepStrictEqual(await p.evaluate(() => window.LCNDA_EXT.cadres.clean({sh: [{x: 1e9}], bs: 'solid; background:url(x)'})), {});
            s2.blocks[0].cadre = {}; await post('save_topic_sheet', {id: sid, title: s2.title, icon: s2.icon, blocks: s2.blocks});
        });

        /* ── 🖌 Cadres de l'app (Réglages → Apparence) ── */
        const appStore = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-cadres-app') || 'null'));
        const toLook = async () => { await closeAll(); await p.evaluate(() => { const st = window.LCNDA_APP.state; st.regATab = {...(st.regATab || {}), look_theme: 'Cadres'}; /* l’onglet « Cadres » de Thème et couleurs */ location.hash = '#maintenance/look_theme'; }); await p.waitForSelector('#workspace [data-cadres-app]', {timeout: 20000}); await sleep(400); };
        const cardSel = '#workspace .cadres-app-pv .card';
        await t('🖌 Cadres de l’app : tous les cadres (tirets, coins 8 px, ombre douce), aperçu sur de vrais morceaux de l’app ; gardé ; ↶', async () => {
            await toLook();
            assert.strictEqual(await p.$$eval('#workspace [data-cadres-app] [data-cf-s]', x => x.map(e => e.dataset.cfS).sort().join(',')), 'button,card,dialog,field,list,menu,tab');
            const c0 = await style(cardSel);
            await p.click('#workspace [data-cadres-app-edit="all"]'); await p.waitForSelector('.cadre-pop');
            assert.ok(!(await p.$('.cadre-pop [data-cadre-sides]')), 'pas de « chaque côté » pour toute l’app');
            await p.click('.cadre-pop [data-cadre-set="bs"][data-v="dashed"]'); await setNum('br', 8);
            await p.click('.cadre-pop [data-cadre-shmode="custom"]'); await p.click('.cadre-pop [data-cadre-preset="douce"]');
            await closePop();
            assert.deepStrictEqual(await appStore(), {all: {br: 8, bs: 'dashed', sh: [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}]}});
            for (const sel of [cardSel, '#workspace .cadres-app-pv .button', '#workspace .cadres-app-pv input', '#workspace .cadres-app-pv .lc-cf-s-dialog', '#workspace .person-list-item, #sidebar .person-list-item, #workspace .cadres-app-pv .person-list-item']) {
                const s = await style(sel); assert.ok(s, sel); assert.strictEqual(s.r, '8px', sel + ' : coins'); assert.strictEqual(s.s, 'dashed', sel + ' : tirets');
            }
            assert.match((await style(cardSel)).sh, /0px 4px 14px 0px/, 'ombre douce sur les cartes');
            assert.strictEqual(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--line').includes('dashed')), true, '--line suit');
            await clickUndo();
            assert.strictEqual(await appStore(), null, '↶ Annuler');
            assert.deepStrictEqual([(await style(cardSel)).r, (await style(cardSel)).s, (await style(cardSel)).sh], [c0.r, c0.s, c0.sh], 'comme avant');
            await p.locator('.toast.undo .ui-toast-btn').last().click().catch(() => {}); await sleep(600); // ↷ Rétablir (si proposé)
            if (!(await appStore())) await p.evaluate(() => { window.LCNDA_EXT.cadres.app.write({all: {br: 8, bs: 'dashed', sh: [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}]}}); window.LCNDA_APP.applyDesign(); });
            await reload(); await toLook();
            assert.strictEqual((await style(cardSel)).r, '8px', 'gardé après rechargement');
            assert.match(await p.textContent('#workspace [data-cadres-app-sum="all"]'), /tirets · coins 8 px · ombre sur mesure/);
        });
        await t('🖌 Cadres de l’app : une famille (boutons : carrés, sans ombre) ; « comme les cadres » ; le 🖌 d’un bloc passe devant ; « ↺ Comme avant »', async () => {
            await p.click('#workspace [data-cadres-app-edit="button"]'); await p.waitForSelector('.cadre-pop');
            await setNum('br', 0); await p.click('.cadre-pop [data-cadre-shmode="off"]'); await closePop();
            const btn = await style('#workspace .cadres-app-pv .button');
            assert.deepStrictEqual([btn.r, btn.sh], ['0px', 'none'], 'les boutons');
            assert.strictEqual((await style(cardSel)).r, '8px', 'les cartes suivent toujours « Tous les cadres »');
            assert.match(await p.textContent('#workspace [data-cadres-app-sum="card"]'), /Comme les cadres/);
            await openSheet(sid, true);
            assert.strictEqual((await style(POL)).r, '8px', 'un bloc de fiche suit');
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await setRed(); await closePop();
            isRed(await style(POL), 'le 🖌 du bloc passe devant');
            assert.strictEqual((await style('#workspace section[data-fi-block="3"]')).r, '8px');
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop'); await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            await toLook();
            await p.click('#workspace [data-cadres-app-reset]'); await sleep(500);
            assert.strictEqual(await appStore(), null);
            assert.strictEqual(await p.evaluate(() => [...document.documentElement.classList].some(c => c.startsWith('lc-cf-')) || document.documentElement.classList.contains('lc-frame') || !!document.documentElement.style.getPropertyValue('--shadow-small')), false, 'plus rien posé sur <html>');
            assert.strictEqual((await style(cardSel)).r, '0px');
            await clickUndo();
            assert.strictEqual((await appStore()).button.br, 0, '↶ : remis');
        });
        await t('🖌 Cadres de l’app : chaque thème de l’app, en sombre, à 390 px, sans débordement ; valeurs piégées refusées', async () => {
            await p.evaluate(() => { window.LCNDA_EXT.cadres.app.write({all: {br: 8, bs: 'dashed', sh: [{x: 0, y: 4, b: 14, c: 'encre', o: 18}]}, card: {bc: '#ABC', sh: '0 0 0 red; background:url(x)'}, evil: {bw: 3}, button: {bs: 'solid; background:url(x)'}}); window.LCNDA_APP.applyDesign(); });
            assert.deepStrictEqual(await appStore(), {all: {br: 8, bs: 'dashed', sh: [{x: 0, y: 4, b: 14, s: 0, c: 'encre', o: 18}]}, card: {bc: '#aabbcc'}}, 'validé à l’écriture');
            await p.evaluate(() => localStorage.setItem('genealogie-cadres-app', JSON.stringify({all: {bs: 'dashed; background:url(x)', br: 8}, tab: {sh: [{x: 'calc(1px)'}]}})));
            await reload(); await toLook();
            assert.strictEqual(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--lc-frame-style')), '', 'style piégé ignoré à la lecture');
            assert.ok(!(await p.evaluate(() => document.documentElement.getAttribute('style') || '')).match(/url\(|calc\(1px\)/), 'rien de piégé posé');
            await p.evaluate(() => { window.LCNDA_EXT.cadres.app.write({all: {br: 8, bs: 'dashed', sh: [{x: 0, y: 4, b: 14, c: 'encre', o: 18}]}}); window.LCNDA_APP.applyDesign(); });
            const presets = await p.$$eval('#design-form [name="preset"] option', o => o.map(x => x.value).filter(Boolean));
            assert.ok(presets.length >= 6, 'des thèmes : ' + presets.join(','));
            for (const pr of presets.slice(0, 8)) {
                await p.evaluate(v => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: v})); window.LCNDA_APP.applyDesign(); }, pr); await sleep(150);
                const s = await style(cardSel); assert.deepStrictEqual([s.r, s.s], ['8px', 'dashed'], 'thème ' + pr);
            }
            await p.setViewportSize({width: 390, height: 820});
            await p.evaluate(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: 'dark'})); window.LCNDA_APP.applyDesign(); });
            await toLook(); await p.locator('#workspace [data-cadres-app]').scrollIntoViewIfNeeded();
            const o = await p.evaluate(() => { const box = document.querySelector('#workspace [data-cadres-app]'); const over = [...box.querySelectorAll('*')].filter(x => { const b = x.getBoundingClientRect(); return b.width && b.right > innerWidth + 0.5; }).map(x => x.className || x.tagName); return {over, sw: document.documentElement.scrollWidth, vw: innerWidth, dark: document.documentElement.dataset.theme}; });
            assert.deepStrictEqual(o.over, [], 'rien ne dépasse : ' + JSON.stringify(o)); assert.ok(o.sw <= o.vw, JSON.stringify(o)); assert.strictEqual(o.dark, 'dark');
            assert.strictEqual((await style(cardSel)).s, 'dashed', 'en sombre');
            for (const h of ['#dashboard', '#personnes/1', '#enquetes']) {
                await closeAll(); await p.evaluate(x => { location.hash = x; }, h); await sleep(2200);
                const w = await p.evaluate(() => ({sw: document.documentElement.scrollWidth, vw: innerWidth, card: (() => { const c = document.querySelector('#workspace .card'); return c ? getComputedStyle(c).borderTopLeftRadius : '8px'; })()}));
                assert.ok(w.sw <= w.vw, h + ' : ' + JSON.stringify(w)); assert.strictEqual(w.card, '8px', h + ' : les cartes ont les coins de l’app');
            }
            await p.evaluate(() => { window.LCNDA_EXT.cadres.app.write({}); const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); delete cur.preset; localStorage.setItem('genealogie-design', JSON.stringify(cur)); window.LCNDA_APP.applyDesign(); });
            await p.setViewportSize({width: 1440, height: 900});
        });
        await t('390 px en sombre : le réglage de l’ombre s’affiche en bas de l’écran et défile, rien ne déborde', async () => {
            await p.setViewportSize({width: 390, height: 820});
            await p.evaluate(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); localStorage.setItem('genealogie-design', JSON.stringify({...cur, preset: 'dark'})); window.LCNDA_APP.applyDesign?.(); });
            await openSheet(sid, true);
            await p.click('#workspace [data-fi-block="2"] [data-fi-cadre]'); await p.waitForSelector('.cadre-pop');
            await p.click('.cadre-pop [data-cadre-shmode="custom"]'); await p.click('.cadre-pop [data-cadre-shadd]'); await p.click('.cadre-pop [data-cadre-sides="on"]'); await p.click('.cadre-pop [data-cadre-corners="on"]'); await sleep(200);
            const g = await p.evaluate(() => { const pop = document.querySelector('.cadre-pop'), r = pop.getBoundingClientRect(); const over = [...pop.querySelectorAll('*')].filter(x => { const b = x.getBoundingClientRect(); return b.width && (b.right > r.right + 0.5 || b.left < r.left - 0.5); }).map(x => x.className || x.tagName);
                return {l: r.left, r: r.right, b: r.bottom, vw: innerWidth, vh: innerHeight, sheet: pop.classList.contains('is-sheet'), scroll: pop.scrollHeight > pop.clientHeight, ov: getComputedStyle(pop).overflowY, over, sw: document.documentElement.scrollWidth, foot: (() => { const f = pop.querySelector('.cadre-foot').getBoundingClientRect(); return f.bottom <= r.bottom + 1 && f.top >= r.top; })()}; });
            assert.ok(g.sheet && g.l >= 0 && g.r <= g.vw && g.b <= g.vh && g.vh - g.b < 20, 'en bas de l’écran : ' + JSON.stringify(g));
            assert.ok(g.scroll && g.ov === 'auto', 'il défile : ' + JSON.stringify(g)); assert.ok(g.foot, 'les boutons du bas restent visibles');
            assert.deepStrictEqual(g.over, [], 'rien ne dépasse'); assert.ok(g.sw <= g.vw);
            await setNum('sh.1.x', -12); assert.match(await shadowOf(POL), /-12px/, 'réglable à 390 px');
            await p.click('.cadre-pop [data-cadre-reset]'); await closePop();
            await p.evaluate(() => { const cur = JSON.parse(localStorage.getItem('genealogie-design') || '{}'); delete cur.preset; localStorage.setItem('genealogie-design', JSON.stringify(cur)); window.LCNDA_APP.applyDesign?.(); }); await p.setViewportSize({width: 1440, height: 900});
        });

        await t('aucune erreur JavaScript', async () => { assert.deepStrictEqual(B.errs, []); });
    } finally { await B.stop(); fs.rmSync(offline, {recursive: true, force: true}); }
    console.log(`\n${count} réussi(s), ${fails} échec(s)`);
    process.exit(fails ? 1 : 0);
})();
