'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Design des arbres, tâche 77-3 (assets/js/app-arbre-design-formes.js, app-arbre-design.js, app-arbre-calques.js) :
 *     node tests/test-arbre-design-3.js        (TD3_SHOTS=dossier pour garder des captures)
 * 1. Sans navigateur : ✎ Ma forme de lien (départ, barre, coins, arrivée, point) dessinée par linkMeta, de bas en haut ET de gauche
 *    à droite ; « Mes formes de liens » (catégorie linkShape, validée, avec défaire) ; le design garde link.shape 'custom' / 'mine:<id>'
 *    et link.shapeMk ; les formes d'avant ne bougent pas.
 * 2. Navigateur, sur un « php -S » à lui (une ascendance fictive MAZAUD / LACOMBE / DURAND / VALOMBRE de 4 générations) :
 *    ✎ Créer la mienne (forme de lien) → aperçu de l'éditeur, grands aperçus, « Mes formes de liens » (garder, supprimer, ↶ Annuler) ;
 *    le vrai arbre de Graphiques dessine cette forme en SVG ; ✎ Mon trait : motifs dessinés, curseurs « Longueur » / « Espace »,
 *    motif avancé ; 💾 Enregistrer mon design (nom demandé sur place) → rechargement → 📂 Mes designs : appliquer, renommer,
 *    remplacer, dupliquer, supprimer puis ↶ Annuler ; « 💾 Réglages enregistrés » les montre aussi ; 390 px, thème sombre ; console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');
const {findPhp, devBundledPhp, phpRuntimeArgs} = require('../electron/php-server');

const appRoot = path.resolve(__dirname, '..');
const SHOTS = process.env.TD3_SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const TRAP = '<img src=x onerror=alert(1)>"\'&';

/* ── 1. Bac à sable ── */
function sandbox(store = {}) {
    const ls = {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const win = {addEventListener() {}, LCNDA_EXT: {}};
    const sb = {window: win, localStorage: ls, document: {documentElement: {lang: 'fr'}}, console, Date, Intl, JSON, Math, setTimeout, clearTimeout};
    win.localStorage = ls; vm.createContext(sb);
    vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js/app-arbre-design-formes.js'), 'utf8'), sb, {filename: 'app-arbre-design-formes.js'});
    vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js/app-arbre-design.js'), 'utf8'), sb, {filename: 'app-arbre-design.js'});
    return {S: win.LCNDA_EXT.treeDesignShapes, D: win.LCNDA_EXT.treeDesign, store};
}
const nums = d => (String(d).match(/-?\d+(\.\d+)?/g) || []).map(Number);

(async () => {
    await t('✎ Ma forme de lien : linkMeta dessine départ, barre, coins, arrivée et point, de bas en haut comme de gauche à droite', () => {
        const {S} = sandbox();
        // enfant (100, 100) → parent (40, 20) ; barre à 50 % : y = 60 ; coins arrondis de 8
        const a = S.linkMeta('custom', 100, 100, 40, 20, {shapeMk: {}});
        assert.equal(a.d[0], 'M100 100L100 68Q100 60 92 60L48 60Q40 60 40 52L40 20'); assert.deepEqual([...a.j], [100, 60]); assert.equal(a.dot, 'dot');
        // la même, couchée (de gauche à droite) : x et y échangés
        const h = S.linkMeta('custom', 100, 100, 20, 40, {shapeMk: {}, horiz: true});
        assert.equal(h.d[0], 'M100 100L68 100Q60 100 60 92L60 48Q60 40 52 40L20 40'); assert.deepEqual([...h.j], [60, 100]);
        // barre à 20 % (près des parents : y = 36), départ en biais, arrivée arrondie, anneau
        const b = S.linkMeta('custom', 100, 100, 40, 20, {shapeMk: {bar: 20, from: 'diag', to: 'courbe', dot: 'ring'}});
        assert.equal(b.d[0], 'M100 100Q100 36 70 36L56 36L40 20'); assert.equal(b.dot, 'ring');
        // coins coupés de 5, coins carrés
        assert.equal(S.linkMeta('custom', 100, 100, 40, 20, {shapeMk: {corner: 'coupe', size: 5}}).d[0], 'M100 100L100 65L95 60L45 60L40 55L40 20');
        assert.equal(S.linkMeta('custom', 100, 100, 40, 20, {shapeMk: {corner: 'carre'}}).d[0], 'M100 100L100 60L40 60L40 20');
        // un lien tout droit (même colonne) reste un trait
        assert.equal(S.linkMeta('custom', 50, 100, 50, 20, {shapeMk: {}}).d[0], 'M50 100L50 20');
        // dans un SVG : l'anneau au point de rencontre, une seule fois pour deux liens
        const svg = S.linksSvg([[100, 100, 40, 20], [100, 100, 160, 20]], {shape: 'custom', shapeMk: {dot: 'ring'}, uid: 'u', width: 2});
        assert.equal((svg.match(/<circle cx="100" cy="60"/g) || []).length, 1); assert.match(svg, /stroke="#080808" stroke-width="2"\/>/);
        // les formes d'avant ne bougent pas
        assert.equal(S.linkGeo('elbow', 0, 0, 40, 80), 'M0 0 V40 H40 V80');
        assert.doesNotMatch(S.linksSvg([[0, 0, 40, 80]], {shape: 'elbow', uid: 'v'}).replace(/<defs>.*<\/defs>/, ''), /<circle/, 'pas de point sur les coudés d’avant');
        // valeurs piégées : remises dans les bornes
        const m = S.clean.linkShape({from: TRAP, bar: 999, corner: 'x', size: -4, to: 'url(x)', dot: '<b>', extra: 1});
        assert.deepEqual({...m}, {from: 'droit', bar: 100, corner: 'rond', size: 0, to: 'droit', dot: 'dot'});
        assert.ok(nums(S.linkGeo('custom', 0, 80, 40, 0, {shapeMk: {bar: 'x'}})).every(Number.isFinite));
    });
    await t('« Mes formes de liens » (linkShape) : garder, lister, supprimer, défaire ; la clé n’apparaît que s’il y en a', () => {
        const store = {}, {S} = sandbox(store);
        const idBox = S.mine.add('box', 'Écu', {}); assert.ok(idBox);
        assert.deepEqual(Object.keys(JSON.parse(store['genealogie-tree-design-mine'])).sort(), ['band', 'bg', 'box', 'link', 'ns'], 'rien de plus sans forme de lien');
        const id = S.mine.add('linkShape', 'Lien des VALOMBRE ' + TRAP, {bar: 30, corner: 'coupe', hack: 1});
        assert.match(id, /^[a-z0-9]{4,24}$/);
        const st = JSON.parse(store['genealogie-tree-design-mine']); assert.ok(st.linkShape[id]); assert.equal(st.linkShape[id].mk.hack, undefined); assert.doesNotMatch(st.linkShape[id].name, /[<>]/);
        assert.equal(S.mine.list('linkShape').length, 1); assert.equal(S.clean.ref('linkShape', 'mine:' + id), 'mine:' + id); assert.equal(S.clean.ref('linkShape', 'custom'), 'custom');
        assert.equal(S.clean.ref('linkShape', 'mine:zzzz'), '');
        assert.match(S.linkGeo('mine:' + id, 100, 100, 40, 20), /^M100 100L100 52L92 44L48 44L40 36L40 20$/, 'mine:<id> dessiné avec sa barre à 30 %, coins coupés');
        const u = S.mine.remove('linkShape', id); assert.equal(S.mine.list('linkShape').length, 0);
        assert.equal(JSON.parse(store['genealogie-tree-design-mine']).linkShape, undefined, 'clé retirée quand elle est vide');
        assert.equal(S.linkGeo('mine:' + id, 0, 0, 40, 80), 'M0 0 V40 H40 V80', 'une forme supprimée : coudés d’avant');
        assert.equal(S.mine.undo(u), true); assert.equal(S.mine.list('linkShape')[0].id, id);
        assert.equal(S.mine.rename('linkShape', id, 'Lien LACOMBE'), true); assert.equal(S.mine.get('linkShape', id).name, 'Lien LACOMBE');
    });
    await t('le design garde link.shape (« custom », « mine:<id> ») et link.shapeMk, validés ; linkStyle().path suit la forme', () => {
        const store = {}, {S, D} = sandbox(store);
        const d = D.current(); d.link.shape = 'custom'; d.link.shapeMk = {bar: 25, corner: 'carre', evil: TRAP};
        const c = D.clean(d); assert.equal(c.link.shape, 'custom'); assert.deepEqual({...c.link.shapeMk}, {from: 'droit', bar: 25, corner: 'carre', size: 8, to: 'droit', dot: 'dot'});
        store['genealogie-tree-design'] = JSON.stringify(c);
        assert.equal(D.linkStyle().path(100, 100, 40, 20), 'M100 100L100 40L40 40L40 20');
        assert.equal(D.linkStyle().shapeMk.bar, 25);
        const id = S.mine.add('linkShape', 'Lien DURAND', {bar: 75, corner: 'carre'}); d.link.shape = 'mine:' + id; store['genealogie-tree-design'] = JSON.stringify(D.clean(d));
        assert.equal(D.current().link.shape, 'mine:' + id); assert.equal(D.linkStyle().path(100, 100, 40, 20), 'M100 100L100 80L40 80L40 20');
        const pv = D.previewHtml({...D.current(), layout: {...D.current().layout, orient: 'right'}}, 600); assert.match(pv, /<path d="M[^"]*L[^"]*"/, 'aperçu de gauche à droite');
        const old = D.current(); old.link.shape = 'elbow'; old.link.shapeMk = {}; assert.equal(D.clean(old).link.shape, 'elbow');
    });

    /* ── 2. Navigateur ── */
    const phpPath = findPhp([devBundledPhp()]);
    let pw = null;
    for (const m of ['playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(failed ? 1 : 0); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-td3-'));
    const dir = path.join(tmp, 'a'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1'});
    // la personne n° s est le Sosa s : son père 2s, sa mère 2s+1 (4 générations : 1 à 15)
    const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql'));
$ins = $p->prepare('INSERT INTO persons(first_name,last_name,gender) VALUES(?,?,?)');
$men = ['Pierre', 'Louis', 'Jean', 'Antoine']; $women = ['Marie', 'Rose', 'Anne', 'Odile']; $names = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
for ($s = 1; $s <= 15; $s++) { $m = $s % 2 === 0; $ins->execute([$s === 1 ? 'Jeanne' : ($m ? $men[$s % 4] : $women[$s % 4]), $names[intdiv($s, 2) % 4], $s === 1 || !$m ? 'female' : 'male']); }
$fam = $p->prepare('INSERT INTO families(partner1_id,partner2_id) VALUES(?,?)');
$kid = $p->prepare('INSERT INTO family_children(family_id,child_id,position) VALUES(?,?,?)');
for ($s = 1; $s <= 7; $s++) { $fam->execute([2 * $s, 2 * $s + 1]); $kid->execute([(int) $p->lastInsertId(), $s, 0]); }
$p = null; require 'lib/bootstrap.php'; db(); echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) { console.error(r.stderr || r.stdout); process.exit(1); }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pt = s.address().port; s.close(() => res(pt)); }); });
    const proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await pw.chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { if (d.type() === 'beforeunload') { d.accept(); return; } errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base, {timeout: 120000}); await p.waitForFunction(() => window.LCNDA_APP?.undoLocalChange && window.LCNDA_EXT?.treeDesign && window.LCNDA_EXT?.treeDesignShapes && window.LCNDA_EXT?.treeLayers && window.LCNDA_UI?.presetsFrame, null, {timeout: 60000}); await p.waitForTimeout(300); };
    const stored = p => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tree-design') || 'null'));
    const designs = p => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('genealogie-tree-designs') || '{}')).map(x => x.name).sort());
    const open = async (p, tab = 'links') => { await p.evaluate(tab => { document.querySelectorAll('dialog[open]').forEach(d => d.close()); window.LCNDA_EXT.treeDesign.openEditor({tab, name: 'Jeanne MAZAUD'}); }, tab); await p.waitForSelector('.td-editor[open] .td-preview .td-pv-canvas'); await p.waitForTimeout(150); };
    const setRange = (p, sel, v) => p.evaluate(([sel, v]) => { const r = document.querySelector(sel); r.value = v; r.dispatchEvent(new Event('input', {bubbles: true})); r.dispatchEvent(new Event('change', {bubbles: true})); }, [sel, v]).then(() => p.waitForTimeout(120));
    const undoToast = async p => { await p.click('.toast-region button:has-text("Annuler") >> nth=-1'); await p.waitForTimeout(250); };
    const noToast = p => p.evaluate(() => document.querySelectorAll('.toast-region .ui-toast, .toast-region > *').forEach(x => x.remove()));
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png')}); };
    const noError = () => assert.deepEqual(errors.splice(0), [], 'aucune erreur JavaScript');
    let ctx;
    try {
        ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        const p = await ctx.newPage(); watch(p); await ready(p);
        let mineId = '';

        await t('✎ Créer la mienne (forme de lien) : réglages clairs, grands aperçus, aperçu de l’éditeur ; gardée dans « Mes formes de liens »', async () => {
            await open(p, 'links');
            await p.click('.td-editor [data-tile="linkShape"][data-tv="custom"]');
            await p.waitForSelector('.td-editor [data-td-maker="linkShape"] .tds-maker-linkShape');
            const M = '.td-editor [data-td-maker="linkShape"]';
            assert.equal(await p.$$eval(`${M} .tds-big figure svg path`, x => x.length > 0), true, 'les deux grands aperçus dessinent');
            assert.equal(await p.$$eval(`${M} .tds-big figure`, x => x.length), 2, 'de bas en haut et de gauche à droite');
            for (const k of ['from', 'corner', 'to', 'dot']) assert.ok(await p.$$eval(`${M} [data-tds-seg="${k}"] button svg.tds-ico`, x => x.length) >= 3, k + ' : boutons dessinés');
            assert.equal((await stored(p)).link.shape, 'custom');
            await p.click(`${M} [data-tds-seg="corner"] button[data-v="carre"]`);
            await setRange(p, `${M} input[data-tds-key="bar"]`, 20);
            await p.click(`${M} [data-tds-seg="from"] button[data-v="diag"]`);
            await p.click(`${M} [data-tds-seg="dot"] button[data-v="ring"]`);
            const s = await stored(p);
            assert.deepEqual(s.link.shapeMk, {from: 'diag', bar: 20, corner: 'carre', size: 8, to: 'droit', dot: 'ring'});
            assert.match(await p.$eval(`${M} .tds-big figure svg`, e => e.innerHTML), /<circle[^>]*fill="#ffffff"/, 'l’anneau dans le grand aperçu');
            // l'aperçu de l'éditeur : chaque lien suit la forme (calculée par linkMeta), anneau compris
            await p.waitForTimeout(150);
            const pv = await p.evaluate(() => {
                const paths = [...document.querySelectorAll('.td-editor .td-pv-links > path')].map(x => x.getAttribute('d'));
                const S = window.LCNDA_EXT.treeDesignShapes, d = window.LCNDA_EXT.treeDesign.current();
                return {paths, rings: document.querySelectorAll('.td-editor .td-pv-links > circle').length, ok: paths.length === 6 && paths.every(x => /^M[\d. ]+L[\d. ]+L[\d. ]+L[\d. ]+$/.test(x)), sample: S.linkGeo('custom', 0, 100, 60, 0, {shapeMk: d.link.shapeMk})};
            });
            assert.ok(pv.ok, 'six liens « barre à 20 %, départ en biais » : ' + pv.paths.join(' | ')); assert.ok(pv.rings >= 3, 'un anneau par couple de parents');
            assert.equal(pv.sample, 'M0 100L0 20L40 20L60 0');
            // de gauche à droite aussi
            await p.click('.td-editor [data-td-tab="layout"]'); await p.click('.td-editor [data-seg="layout.orient"][data-v="right"]'); await p.waitForTimeout(200);
            const hz = await p.$$eval('.td-editor .td-pv-links > path', x => x.map(e => e.getAttribute('d')));
            assert.equal(hz.length, 6); const n = nums(hz[0]); assert.equal(n[1], n[3], 'le premier morceau est couché (même y)');
            await p.click('.td-editor [data-seg="layout.orient"][data-v="up"]'); await p.click('.td-editor [data-td-tab="links"]'); await p.waitForTimeout(150);
            // la garder sous un nom
            await p.fill('.td-editor [data-td-keepname="linkShape"]', 'Lien des VALOMBRE');
            await p.click('.td-editor [data-td-keep="linkShape"]'); await p.waitForTimeout(250);
            const mine = await p.evaluate(() => window.LCNDA_EXT.treeDesignShapes.mine.list('linkShape'));
            assert.equal(mine.length, 1); assert.equal(mine[0].name, 'Lien des VALOMBRE'); assert.equal(mine[0].mk.bar, 20); mineId = mine[0].id;
            assert.equal((await stored(p)).link.shape, 'mine:' + mineId);
            assert.match(await p.$eval('.td-editor [data-td-mine="linkShape"]', e => e.textContent), /Lien des VALOMBRE/);
            assert.match(await p.$eval('.td-editor', e => e.textContent), /Mes formes de liens/);
            await noToast(p);
            // supprimer puis ↶ Annuler : la forme et le design reviennent
            await p.click(`.td-editor [data-td-del="linkShape:${mineId}"]`); await p.waitForTimeout(200);
            assert.equal((await p.evaluate(() => window.LCNDA_EXT.treeDesignShapes.mine.list('linkShape'))).length, 0); assert.equal((await stored(p)).link.shape, 'elbow');
            await undoToast(p);
            assert.equal((await p.evaluate(() => window.LCNDA_EXT.treeDesignShapes.mine.list('linkShape'))).length, 1, 'remise par ↶ Annuler');
            assert.equal((await stored(p)).link.shape, 'mine:' + mineId);
            await shot(p, 'forme-lien'); await noToast(p);
            noError();
        });

        await t('le vrai arbre de Graphiques dessine « Mes formes de liens » en SVG (barre à 20 %, anneaux), sans les liens CSS', async () => {
            await p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => d.close()));
            await p.evaluate(async () => { const A = window.LCNDA_APP; Object.assign(A.state, {graphTab: 'types', currentPersonId: 1, graphMode: 'ancestors', graphDepth: 4, graphZoom: 1}); if (A.state.module === 'graphiques') await window.LCNDA_PARTS.renderGraph(); else await A.setModule('graphiques'); });
            await p.waitForSelector('#workspace .tree-stage .tree[data-gp-kind] svg.gp-links', {timeout: 30000}); await p.waitForTimeout(300);
            const r = await p.evaluate(id => {
                const tree = document.querySelector('#workspace .tree[data-gp-kind]'), svg = tree.querySelector('svg.gp-links'), S = window.LCNDA_EXT.treeDesignShapes;
                const paths = [...svg.querySelectorAll(':scope > g > path')], lis = [...tree.querySelectorAll('li')].filter(li => li.parentElement.closest('li'));
                const d0 = paths[0].getAttribute('d'), n = (d0.match(/-?\d+(\.\d+)?/g) || []).map(Number);
                const expect = S.linkGeo('mine:' + id, n[0], n[1], n.at(-2), n.at(-1));
                return {paths: paths.length, lis: lis.length, d0, expect, rings: svg.querySelectorAll(':scope > g > circle, :scope > circle').length, cls: tree.classList.contains('gp-svg-links'), names: tree.textContent};
            }, mineId);
            assert.equal(r.paths, r.lis, 'un lien par case'); assert.equal(r.d0, r.expect, 'le même tracé que linkMeta'); assert.ok(r.rings >= 1, 'les anneaux');
            assert.ok(r.cls, 'liens CSS cachés'); assert.doesNotMatch(r.names, /Personne #|# ?\d{2,}/);
            noError();
        });

        await t('✎ Mon trait : motifs dessinés avec leur nom, curseurs « Longueur » et « Espace » (en px), motif avancé replié, grand aperçu', async () => {
            await open(p, 'links');
            await p.click('.td-editor [data-tile="linkStyle"][data-tv="custom"]');
            const M = '.td-editor [data-td-maker="linkStyle"]';
            await p.waitForSelector(`${M} .tds-dashes`);
            const names = await p.$$eval(`${M} .tds-dashbtn`, x => x.map(b => [b.querySelector('svg path') ? 1 : 0, b.textContent.trim()]));
            assert.deepEqual(names.map(x => x[1]), ['Plein', 'Tirets', 'Tirets longs', 'Pointillés', 'Points espacés', 'Trait-point', 'Tiret-point-point']);
            assert.ok(names.every(x => x[0]), 'chaque motif est dessiné');
            await p.click(`${M} [data-tds-dash="1 6"]`); await p.waitForTimeout(100);
            assert.deepEqual((await stored(p)).link.mk.dash, [1, 6]);
            assert.equal(await p.$eval(`${M} details.tds-adv`, e => e.open), false, 'motif avancé replié pour un motif tout fait');
            // épaisseur 2 : « Longueur des traits » 12 px → 6 épaisseurs ; « Espace » 4 px → 2 épaisseurs
            await setRange(p, `${M} input[data-tds-dk="dl"]`, 12);
            assert.deepEqual((await stored(p)).link.mk.dash, [6, 6]);
            await setRange(p, `${M} input[data-tds-dk="dg"]`, 4);
            assert.deepEqual((await stored(p)).link.mk.dash, [6, 2]);
            assert.equal(await p.$eval(`${M} [data-tds-txt="dash"]`, e => e.value), '6 2', 'le motif avancé suit');
            assert.match(await p.$eval(`${M} [data-tds-dashname]`, e => e.textContent), /Motif à moi/);
            assert.match(await p.$eval(`${M} [data-tds-big]`, e => e.innerHTML), /stroke-dasharray="12 4"/, 'grand aperçu : 12 px de trait, 4 px d’espace');
            assert.match(await p.$eval('.td-editor .td-pv-links', e => e.innerHTML), /stroke-dasharray="12 4"/, 'aperçu de l’éditeur aussi');
            // Trait-point : « Longueur » agrandit les traits ensemble, « Espace » tous les espaces
            await p.click(`${M} [data-tds-dash="12 3 2 3"]`); await setRange(p, `${M} input[data-tds-dk="dl"]`, 12);
            assert.deepEqual((await stored(p)).link.mk.dash, [6, 3, 1, 3]);
            // le motif avancé reste là (rien de perdu)
            await p.click(`${M} details.tds-adv > summary`); await p.fill(`${M} [data-tds-txt="dash"]`, '5 x 2'); await p.waitForTimeout(80);
            assert.deepEqual((await stored(p)).link.mk.dash, [5, 2]);
            for (const k of ['cap', 'start', 'end', 'junction']) assert.ok(await p.$$eval(`${M} [data-tds-seg="${k}"] button svg.tds-ico`, x => x.length) >= 3, k + ' : boutons dessinés');
            await p.click(`${M} [data-tds-seg="end"] button[data-v="arrow"]`); assert.equal((await stored(p)).link.mk.end, 'arrow');
            assert.match(await p.$eval(`${M} [data-tds-big]`, e => e.innerHTML), /marker-end="url\(#tdbig[a-z0-9]+-arrow\)"/);
            await shot(p, 'mon-trait');
            noError();
        });

        await t('💾 Enregistrer mon design : toujours en bas, le nom demandé sur place ; gardé après rechargement ; 📂 Mes designs', async () => {
            await open(p, 'links'); await noToast(p);
            const foot = await p.$eval('.td-editor [data-td-savemain]', b => { const r = b.getBoundingClientRect(); return {vis: r.width > 0 && r.bottom <= innerHeight, txt: b.textContent}; });
            assert.ok(foot.vis, 'le bouton est visible sans faire défiler'); assert.match(foot.txt, /Enregistrer mon design/);
            // même tout en bas des réglages, il reste visible
            await p.$eval('.td-editor .td-pane', e => e.scrollIntoView({block: 'end'}));
            assert.ok(await p.$eval('.td-editor [data-td-savemain]', b => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.top >= 0; }));
            await p.click('.td-editor [data-td-savemain]');
            assert.equal(await p.$eval('.td-editor [data-td-savebar]', e => e.hidden), false);
            assert.equal(await p.evaluate(() => document.activeElement?.matches('[data-td-savename]')), true, 'le champ du nom a la main');
            await p.fill('.td-editor [data-td-savename]', ''); await p.click('.td-editor [data-td-saveok]'); await p.waitForTimeout(100);
            assert.deepEqual(await designs(p), [], 'sans nom : rien');
            await p.fill('.td-editor [data-td-savename]', 'Arbre du salon MAZAUD'); await p.keyboard.press('Enter'); await p.waitForTimeout(250);
            assert.deepEqual(await designs(p), ['Arbre du salon MAZAUD']);
            assert.equal(await p.$eval('.td-editor [data-td-savebar]', e => e.hidden), true);
            assert.match(await p.$eval('.td-editor [data-td-footstate]', e => e.textContent), /Enregistré : « Arbre du salon MAZAUD »/);
            assert.equal(await p.$$eval('.td-editor [data-td-designs] li', l => l.length), 1);
            assert.match(await p.$eval('.td-editor [data-td-mycount]', e => e.textContent), /\(1\)/);
            assert.match(await p.$eval('.td-editor .ui-presets-head', e => e.textContent), /💾 Réglages enregistrés \(1\)/, 'aussi dans « 💾 Réglages enregistrés »');
            await shot(p, 'enregistre');
            // rechargement : la liste et le design à l'écran sont toujours là
            await p.reload({timeout: 120000}); await p.waitForFunction(() => window.LCNDA_EXT?.treeDesign && window.LCNDA_UI?.presetsFrame && window.LCNDA_APP?.undoLocalChange, null, {timeout: 60000}); await p.waitForTimeout(300);
            await open(p, 'links');
            assert.deepEqual(await designs(p), ['Arbre du salon MAZAUD']);
            assert.equal(await p.$$eval('.td-editor [data-td-designs] li.is-current', l => l.length), 1, 'reconnu comme celui à l’écran');
            assert.match(await p.$eval('.td-editor [data-td-footstate]', e => e.textContent), /Enregistré/);
            await p.click('.td-editor [data-td-mylist]'); await p.waitForTimeout(400);
            assert.equal(await p.$eval('.td-editor [data-td-designs] .td-designs-head', e => e.getAttribute('aria-expanded')), 'true');
            noError();
        });

        await t('📂 Mes designs : appliquer, renommer, remplacer par le design actuel, dupliquer, supprimer puis ↶ Annuler', async () => {
            const L = '.td-editor [data-td-designs]';
            const act = async (name, a) => { const id = await p.$$eval(`${L} li[data-md-id]`, (l, name) => l.find(li => li.querySelector('b')?.textContent === name)?.dataset.mdId || '', name); assert.ok(id, 'la ligne « ' + name + ' »'); await p.click(`${L} li[data-md-id="${id}"] [data-md="${a}"]`); };
            // un changement, puis « Appliquer » le remet
            await setRange(p, '.td-editor input[data-k="link.width"]', 6); assert.equal((await stored(p)).link.width, 6);
            assert.match(await p.$eval('.td-editor [data-td-footstate]', e => e.textContent), /Changé depuis/);
            await act('Arbre du salon MAZAUD', 'apply'); await p.waitForTimeout(200);
            assert.equal((await stored(p)).link.width, 2); await noToast(p);
            // renommer sur place
            await act('Arbre du salon MAZAUD', 'rename');
            await p.fill(`${L} [data-md-newname]`, 'Arbre de la famille LACOMBE'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
            assert.deepEqual(await designs(p), ['Arbre de la famille LACOMBE']); assert.equal((await stored(p)).name, 'Arbre de la famille LACOMBE'); await noToast(p);
            // remplacer par le design actuel
            await setRange(p, '.td-editor input[data-k="link.width"]', 4);
            await act('Arbre de la famille LACOMBE', 'replace'); await p.waitForTimeout(200);
            assert.equal(await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem('genealogie-tree-designs')))[0].design.link.width), 4); await noToast(p);
            // dupliquer
            await act('Arbre de la famille LACOMBE', 'dup'); await p.waitForTimeout(200);
            assert.deepEqual(await designs(p), ['Arbre de la famille LACOMBE', 'Arbre de la famille LACOMBE (2)']); await noToast(p);
            assert.equal(await p.$$eval(`${L} li`, l => l.length), 2);
            // supprimer puis ↶ Annuler
            await act('Arbre de la famille LACOMBE (2)', 'del'); await p.waitForTimeout(200);
            assert.deepEqual(await designs(p), ['Arbre de la famille LACOMBE']); assert.equal(await p.$$eval(`${L} li`, l => l.length), 1);
            await undoToast(p);
            assert.deepEqual(await designs(p), ['Arbre de la famille LACOMBE', 'Arbre de la famille LACOMBE (2)'], 'remis par ↶ Annuler');
            await p.click('.td-editor [data-td-mylist]'); await p.waitForTimeout(150);
            assert.equal(await p.$$eval(`${L} li`, l => l.length), 2, 'la liste est à jour');
            assert.match(await p.$eval('.td-editor .ui-presets-head', e => e.textContent), /\(2\)/);
            noError();
        });

        await t('390 px, thème sombre : rien ne déborde (panneaux ✎, barre du nom, Mes designs) ; le bouton 💾 reste visible', async () => {
            const c2 = await browser.newContext({viewport: {width: 390, height: 800}, colorScheme: 'dark'});
            const q = await c2.newPage(); watch(q); await ready(q);
            await q.evaluate(() => { document.documentElement.setAttribute('data-theme', 'dark'); localStorage.setItem('genealogie-tree-designs', JSON.stringify({1: {name: 'Arbre du salon MAZAUD avec un nom assez long pour la ligne', date: '2026-12-09', design: {}}})); });
            await open(q, 'links');
            await q.click('.td-editor [data-tile="linkShape"][data-tv="custom"]'); await q.click('.td-editor [data-tile="linkStyle"][data-tv="custom"]');
            await q.click('.td-editor [data-td-savemain]'); await q.waitForTimeout(200);
            const ov = await q.evaluate(() => { const W = document.documentElement.clientWidth; return [...document.querySelectorAll('.td-editor *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > W + 1 || r.left < -1); }).slice(0, 6).map(e => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`); });
            assert.deepEqual(ov, [], 'rien ne dépasse');
            assert.ok(await q.$eval('.td-editor [data-td-saveok]', b => { const r = b.getBoundingClientRect(); return r.bottom <= innerHeight && r.width > 0; }), 'le bouton du nom est visible');
            const bg = await q.$eval('.td-editor .td-designs', e => getComputedStyle(e).backgroundColor); assert.notEqual(bg, 'rgb(255, 255, 255)', 'Mes designs en sombre');
            await shot(q, 'w390-dark');
            await c2.close();
            noError();
        });
        await t('console propre', async () => { noError(); });
    } finally {
        await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true});
    }
    process.exit(failed ? 1 : 0);
})();
