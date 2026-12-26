'use strict';
/**
 * 🎨 Design des arbres ++ : les catalogues et panneaux de assets/js/app-arbre-design-formes.js (LCNDA_EXT.treeDesignShapes)
 *     node tests/test-arbre-design-formes.js        (TDF_SHOTS=dossier pour garder des captures, TDF_PORT=port, TDF_TMP=dossier)
 * 1. Sans navigateur (bac à sable) : les choix d'avant sont là, en tête, mêmes clés, même dessin ; chaque entrée dessine quelque chose ;
 *    validation stricte (couleur non HEX, tracé trop gros ou piégé, mauvais id, champs inconnus) ; « Mes … » : ajouter, supprimer,
 *    ↶ défaire, gardé dans 'genealogie-tree-design-mine' ; textes traduits.
 * 2. Navigateur (Playwright + PHP ; sinon partie sautée), dans la vraie app (« php -S » à lui, base vide) : toutes les vignettes,
 *    import d'un SVG piégé (script, image, lien jetés), « Mes … » avec ↶ Annuler, chaque panneau « Créer le mien » posé, qui appelle
 *    onChange (segments, curseurs, sélecteur de couleurs de l'app ; aucun select ni input type=color), 390 px en thème sombre sans
 *    débordement ; console propre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const FILE = path.join(appRoot, 'assets/js/app-arbre-design-formes.js');
const SHOTS = process.env.TDF_SHOTS || '';
let failed = 0;
const t = async (name, fn) => { try { await fn(); console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const TRAP = '<img src=x onerror=alert(1)>"\'&';

function sandbox(store = {}) {
    const ls = {getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; }};
    const win = {LCNDA_EXT: {}};
    const sb = {window: win, localStorage: ls, console, Date, Math, JSON};
    vm.createContext(sb);
    vm.runInContext(fs.readFileSync(FILE, 'utf8'), sb, {filename: 'app-arbre-design-formes.js'});
    return {S: win.LCNDA_EXT.treeDesignShapes, store};
}
const keys = l => l.map(x => x.k);
const J = v => JSON.parse(JSON.stringify(v));
const deq = (a, b, m) => assert.deepEqual(J(a), J(b), m); // les tableaux du bac à sable viennent d'un autre « monde »

(async () => {
    /* ── 1. Bac à sable ── */
    await t('les choix d’avant sont tous là, en tête de chaque catalogue, avec les mêmes clés', () => {
        const {S} = sandbox();
        const want = {linkShape: [S.LINK_SHAPES, ['elbow', 'straight', 'curve', 'bracket', 'none']], linkStyle: [S.LINK_STYLES, ['solid', 'dashed', 'dotted']], box: [S.BOX_SHAPES, ['rect', 'round', 'pill', 'cut', 'oval']],
            ns: [S.NS_KINDS, ['dashed', 'outline', 'hatch', 'dot', 'color', 'fade', 'text']], bg: [S.BG_KINDS, ['plain', 'grad', 'paper', 'grid']], bandDraw: [S.BAND_DRAW, ['band', 'stripes', 'label', 'ruler']], bandNames: [S.BAND_NAMES, ['num', 'word', 'sosa']]};
        for (const [n, [list, old]] of Object.entries(want)) {
            deq(keys(list).slice(0, old.length), old, n + ' : en tête');
            assert.ok(list.slice(0, old.length).every(x => x.old), n + ' : marqués old');
            assert.ok(list.length > old.length, n + ' : des nouveaux après');
            assert.equal(new Set(keys(list)).size, list.length, n + ' : sans doublon');
            deq([...S.OLD_KEYS[n]], old, n + ' : OLD_KEYS');
        }
        deq([S.LINK_SHAPES.length, S.LINK_STYLES.length, S.BOX_SHAPES.length, S.NS_KINDS.length, S.BG_KINDS.length, S.BAND_DRAW.length, S.BAND_NAMES.length], [13, 11, 20, 17, 16, 16, 6]);
    });
    await t('les choix d’avant gardent leur dessin (liens, fonds, « sans source », bandes, coins)', () => {
        const {S} = sandbox();
        assert.equal(S.linkGeo('elbow', 10, 100, 50, 20), 'M10 100 V60 H50 V20');
        assert.equal(S.linkGeo('elbow', 0, 10, 80, 40, {horiz: true}), 'M0 10 H40 V40 H80');
        assert.equal(S.linkGeo('straight', 0, 0, 10, 50), 'M0 0 L10 50');
        assert.equal(S.linkGeo('curve', 0, 0, 10, 50, {curve: 50}), 'M0 0 C0 25 10 25 10 50');
        assert.equal(S.linkGeo('bracket', 0, 100, 40, 0, {curve: 50}), 'M0 100 V56 Q0 50 6 50 H34 Q40 50 40 44 V0');
        assert.equal(S.linkGeo('none', 0, 0, 1, 1), '');
        deq(S.strokeLayers('dashed', '#123456', 2).map(l => l.dash), ['6 4']); deq(S.strokeLayers('dotted', '#123456', 2).map(l => l.dash), ['2 3']);
        assert.equal(S.bgCss({kind: 'grad', c1: '#ffffff', c2: '#000000'}), 'linear-gradient(180deg,#ffffff,#000000)');
        assert.equal(S.bgCss({kind: 'paper', c1: '', c2: '#e2c595'}), 'radial-gradient(circle at 30% 20%,var(--white, #fff),#e2c595)');
        assert.equal(S.bgCss({kind: 'grid', c1: '#ffffff', c2: '#eef4ff'}), 'linear-gradient(#eef4ff 1px,transparent 1px) 0 0/20px 20px,linear-gradient(90deg,#eef4ff 1px,transparent 1px) 0 0/20px 20px,#ffffff');
        assert.equal(S.bgCss({kind: 'plain', c1: ''}), 'transparent');
        assert.equal(S.nsLook('dashed', '#d6336c', {width: 3}).boxCss, 'outline:3px dashed #d6336c;outline-offset:2px;');
        assert.equal(S.nsLook('hatch', '#d6336c').boxCss, 'background-image:repeating-linear-gradient(45deg,#d6336c40 0 4px,transparent 4px 9px);');
        assert.equal(S.nsLook('fade', '#d6336c', {opacity: 45}).boxCss, 'opacity:0.45;');
        assert.match(S.nsLook('dot', '#d6336c').html, /class="td-ns-badge" style="background:#d6336c"/);
        assert.match(S.nsLook('text', '#d6336c', {text: 'à sourcer'}).html, /td-ns-label.*à sourcer/);
        assert.equal(S.bandLook('stripes', 1, null, {}).css, 'background:rgba(5,93,255,.08);'); assert.equal(S.bandLook('ruler', 0, null, {}).css, 'border-top:1px dashed #888;');
        assert.match(S.bandLook('ruler', 0, null, {label: 'Moi', years: 'vers 1932'}).html, /vers 1932/);
        assert.equal(S.shapeOf('pill', 150, 60, 2).css, 'border-radius:30px;', 'une vraie pilule jusqu’à 60 de haut, au-delà les textes restent dans la case'); assert.equal(S.shapeOf('oval', 150, 60, 2).css, 'border-radius:50%;text-align:center;');
        assert.match(S.shapeOf('cut', 150, 60, 2).css, /clip-path:polygon\(10px 0,100% 0/); assert.equal(S.shapeOf('round', 150, 60, 2, null, {radius: 2}).css, 'border-radius:4px;');
        assert.equal(S.bandLabel({layout: {band: {label: 'sosa'}}}, 2), 'Sosa 4–7', 'design v1 : label');
        assert.equal(S.bandLabel({names: 'preset:num'}, 0), 'Génération 1'); assert.equal(S.bandLabel({names: 'word'}, 1), 'Parents');
    });
    await t('chaque entrée de chaque catalogue dessine quelque chose, sans erreur', () => {
        const {S} = sandbox();
        for (const b of S.BAND_NAMES) for (let g = 0; g < 6; g++) assert.ok(b.names(g) && S.bandLabel({names: 'preset:' + b.k, num: 'roman', numPos: 'after'}, g), 'nom ' + b.k);
        for (const b of S.BAND_DRAW) for (let g = 0; g < 3; g++) { const L = S.bandLook(b.k, g, null, {color: '#0066cc', label: 'Moi'}); assert.match(L.html, /Moi/, b.k); }
        assert.ok(S.bandLook('custom', 1, {fill: '#ff0000', pattern: 'points'}, {label: 'x'}).css.includes('radial-gradient'));
        for (const s of S.LINK_SHAPES) { const v = S.linksSvg([[32, 34, 12, 9], [32, 34, 52, 9]], {shape: s.k, w: 64, h: 40}); assert.match(v, /^<svg/); if (s.k !== 'none') { assert.ok(S.linkGeo(s.k, 32, 34, 12, 9, {bh: 10}).length > 5, s.k); assert.ok(S.linkGeo(s.k, 0, 10, 80, 40, {horiz: true}).length > 5, s.k + ' (horizontal)'); assert.match(v, /<path d="M/, s.k); } }
        for (const s of S.LINK_STYLES) { const v = S.linksSvg([[6, 26, 58, 14]], {shape: 'curve', style: s.k}); assert.match(v, /<path d="M/, s.k); assert.ok(S.strokeLayers(s.k, '#000000', 2).length >= 1); }
        const cu = S.linksSvg([[0, 50, 40, 0], [0, 50, 80, 0]], {shape: 'elbow', style: 'custom', mk: {dash: [2, 1], start: 'arrow', end: 'dot', junction: 'ring', radius: 6}, uid: 'x1'});
        assert.match(cu, /marker-start="url\(#x1-arrow\)"/); assert.match(cu, /stroke-dasharray="4 2"/); assert.equal((cu.match(/<circle cx="0"/g) || []).length, 1, 'un seul point de rencontre');
        for (const s of S.BOX_SHAPES) { const sh = S.shapeOf(s.k, 150, 60, 2); assert.match(sh.svg, /<svg class="td-shape"[^>]*><path d="M/, s.k); assert.ok(sh.d.length > 5 && sh.css.length > 5, s.k); }
        for (const mode of ['corners', 'points', 'path']) { const sh = S.shapeOf('custom', 150, 60, 2, {mode, path: 'M0 0L100 0L50 100Z', double: true, inner: true, corners: [{t: 'rond', s: 8}, {t: 'coupe', s: 8}, {t: 'creux', s: 8}, {t: 'encoche', s: 8}]}); assert.match(sh.svg, /<path d="M/, mode); }
        for (const n of S.NS_KINDS) { const L = S.nsLook(n.k, '#d6336c', {w: 150, h: 60}); assert.ok(L.boxCss || L.nameCss || L.svg || L.html, n.k); }
        assert.ok(S.nsLook('custom', '#d6336c', {}, {contour: 'ondule', pattern: 'hachures', badge: 'q', text: TRAP}).html.includes('&lt;img') === false, 'texte nettoyé');
        for (const b of S.BG_KINDS) assert.ok(S.bgCss({kind: b.k, c1: '#ffffff', c2: '#c8b48c'}).length > 3, b.k);
        const lay = S.bgCss({kind: 'custom', layers: [{t: 'color', c: '#ff0000', op: 50}, {t: 'grad', type: 'radial', stops: [['#ffffff', 0], ['#000000', 100]]}, {t: 'pattern', m: 'points', c: '#000000', size: 10}], img: {media: {id: 4, file: 'abc.jpg', name: 'Maison'}, fit: 'contain', opacity: 40}});
        assert.match(lay, /^linear-gradient\(rgba\(255,255,255,0.6\)[^)]*\)\),url\("media\/abc\.jpg"\) center\/contain no-repeat,linear-gradient\(rgba\(255,0,0,0.5\)/);
        for (const [c, list] of [['bandName', S.BAND_NAMES], ['band', S.BAND_DRAW], ['linkShape', S.LINK_SHAPES], ['link', S.LINK_STYLES], ['box', S.BOX_SHAPES], ['ns', S.NS_KINDS], ['bg', S.BG_KINDS]]) for (const x of list) assert.match(S.tile(c, x.k), /tds-pv/, c + ':' + x.k);
        assert.match(S.linkCss({link: {dash: 'dotted', width: 3, color: '#123456', shape: 'elbow'}}), /--td-link-color:#123456;--td-link-w:3px;--td-link-style:dotted;--td-radius:0px;/);
        assert.match(S.linkCss({style: 'custom', mk: {dash: [6, 3], radius: 9}, width: 2}), /--td-link-style:dashed;--td-radius:9px/);
    });
    await t('validation stricte : couleur non HEX, tracé piégé ou trop gros, mauvais id, champs inconnus', () => {
        const {S} = sandbox();
        for (const bad of ['red', '#fff', 'url(x)', '#12345g', 'javascript:1', '#1234567']) assert.equal(S.clean.color(bad), '', bad);
        assert.equal(S.clean.color('#A0B1C2'), '#a0b1c2');
        assert.equal(S.clean.path('M0 0L10 10Z<script>alert(1)</script>'), ''); assert.equal(S.clean.path('M0 0 url(x)'), ''); assert.equal(S.clean.path('M0 0L1e9 1'), '', 'pas d’exposant');
        assert.equal(S.clean.path('M0 0' + 'L1 1'.repeat(5000)), '', 'trop gros (> 16 Ko)'); assert.equal(S.clean.path('M0 0L10 0L5 10Z'), 'M0 0L10 0L5 10Z');
        for (const bad of ['../x', 'AB12', 'abc', 'a'.repeat(25), '__proto__', 'ab-12', 12345]) assert.equal(S.clean.id(bad), '', String(bad));
        assert.equal(S.clean.id('ab12cd'), 'ab12cd');
        const b = S.clean.band({fill: 'red;x', width: 99, opacity: -4, pos: 'zz', pattern: '<b>', extra: 1});
        assert.equal(b.fill, '#eaf2ff'); assert.equal(b.width, 6); assert.equal(b.opacity, 0); assert.equal(b.pos, 'left'); assert.equal(b.pattern, 'none'); assert.equal(b.extra, undefined);
        const l = S.clean.link({dash: '4 x 1e3 -2 3', cap: 'evil', start: 'url(#x)', radius: 1e6}); deq([...l.dash], [4, 3]); assert.equal(l.cap, 'round'); assert.equal(l.start, 'none'); assert.equal(l.radius, 20);
        const bx = S.clean.box({path: '<svg onload=alert(1)>', points: [[2, -1], ['x', 1], [0.5, 0.5]], corners: [{t: 'x', s: 99}]});
        assert.equal(bx.path, ''); deq(bx.points.map(p => [...p]), [[1, 0], [0.5, 0.5]]); assert.equal(bx.corners.length, 4); assert.equal(bx.mode, 'corners', 'deux points : pas une forme');
        const ns = S.clean.ns({text: TRAP, badge: 'bomb', opacity: 5}); assert.doesNotMatch(ns.text, /[<>]/); assert.equal(ns.badge, 'warn'); assert.equal(ns.opacity, 20);
        const bg = S.clean.bg({layers: [{t: 'color', c: 'red'}, {t: 'grad', stops: [['#ffffff', 0]]}, {t: 'script'}, {t: 'pattern', m: 'points', c: '#000000', size: 999}], img: {media: {id: 3, file: '../../etc/passwd'}}});
        assert.equal(bg.layers.length, 1); assert.equal(bg.layers[0].size, 40); assert.equal(bg.img, null);
        assert.equal(S.clean.media({id: 0, file: 'a.jpg'}), null); assert.equal(S.clean.media({id: 2, file: 'a/b.jpg'}), null); assert.equal(S.clean.media({id: 2, file: 'a.jpg'}).file, 'a.jpg');
        assert.equal(S.clean.ref('box', 'hex'), 'hex'); assert.equal(S.clean.ref('box', 'mine:zzzz'), '', 'Mes formes : id inconnu'); assert.equal(S.clean.ref('bg', 'fond:kraft'), 'fond:kraft'); assert.equal(S.clean.ref('bg', 'fond:../x'), ''); assert.equal(S.clean.ref('link', TRAP), '');
        const st = S.clean.store({box: {'__proto__': {name: 'x'}, 'BAD!': {}, abcd1: {name: TRAP, mk: {path: 'M0 0L1 1Z'}}}, evil: {}});
        deq(Object.keys(st).sort(), ['band', 'bg', 'box', 'link', 'ns']); deq(Object.keys(st.box), ['abcd1']); assert.doesNotMatch(st.box.abcd1.name, /[<>]/);
        assert.equal(S.bgCss({kind: 'grad', c1: 'red;x:url(y)', c2: '}'}), 'linear-gradient(180deg,var(--white, #fff),#eef4ff)', 'couleurs piégées : défaut');
        assert.doesNotMatch(S.linksSvg([[0, 0, 10, 10]], {color: '"><script>', uid: '"><x'}), /<script|"><x/);
        assert.doesNotMatch(S.bandLook('custom', 0, null, {label: TRAP}).html, /<img/);
    });
    await t('« Mes … » : ajouter, supprimer, défaire — gardé dans genealogie-tree-design-mine', () => {
        const store = {}, {S} = sandbox(store);
        const id = S.mine.add('box', 'Écu de la famille MAZAUD', {mode: 'corners', corners: [{t: 'rond', s: 12}, {t: 'droit', s: 0}, {t: 'rond', s: 12}, {t: 'droit', s: 0}], hack: 1});
        assert.match(id, /^[a-z0-9]{4,24}$/);
        const saved = JSON.parse(store['genealogie-tree-design-mine']); deq(Object.keys(saved).sort(), ['band', 'bg', 'box', 'link', 'ns']);
        assert.equal(saved.box[id].name, 'Écu de la famille MAZAUD'); assert.equal(saved.box[id].mk.hack, undefined);
        const id2 = S.mine.add('link', 'Trait du faire-part', {dash: [4, 2]}); S.mine.add('link', 'Autre', {dash: []});
        deq(S.mine.list('link').map(x => x.name), ['Trait du faire-part', 'Autre']); assert.equal(S.mine.list('link')[0].ref, 'mine:' + id2);
        assert.match(S.shapeOf('mine:' + id, 150, 60, 2).svg, /A12 12/, 'mine:<id> dessiné');
        assert.match(S.linksSvg([[0, 0, 10, 10]], {style: 'mine:' + id2, uid: 'u'}), /stroke-dasharray="8 4"/);
        assert.equal(S.clean.ref('box', 'mine:' + id), 'mine:' + id);
        const undo = S.mine.remove('link', id2);
        deq(S.mine.list('link').map(x => x.name), ['Autre']); assert.equal(JSON.parse(store['genealogie-tree-design-mine']).link[id2], undefined);
        assert.equal(S.mine.undo(undo), true); deq(S.mine.list('link').map(x => x.name), ['Trait du faire-part', 'Autre'], 'remis à sa place');
        assert.ok(JSON.parse(store['genealogie-tree-design-mine']).link[id2]);
        assert.equal(S.mine.add('nope', 'x', {}), ''); assert.equal(S.mine.remove('box', 'zzzz'), null); assert.equal(S.mine.undo({cat: 'box', id: '../x', item: {}}), false);
        assert.equal(S.mine.rename('box', id, TRAP), true); assert.doesNotMatch(S.mine.get('box', id).name, /[<>]/);
        store['genealogie-tree-design-mine'] = '{"box":{"abcd":{"name":"<b>","mk":{"path":"javascript:x"}}},"x":1}';
        assert.equal(S.mine.get('box', 'abcd').mk.path, ''); assert.equal(S.mine.list('box')[0].name, 'b');
        store['genealogie-tree-design-mine'] = 'pas du json'; deq(S.mine.list('box'), []);
    });
    await t('textes traduits : chaque t(…) et N(…) existe dans en.json', () => {
        const src = fs.readFileSync(FILE, 'utf8'), en = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n/en.json'), 'utf8'));
        const ks = new Set([...src.matchAll(/\b(?:t|N)\('((?:\\.|[^'\\])*)'/g)].map(m => m[1].replace(/\\'/g, "'")));
        const miss = [...ks].filter(k => !(k in en) && !/^\d+$/.test(k)); deq(miss, []); assert.ok(ks.size > 150);
        assert.doesNotMatch(src, /<select|type=["']?color/, 'ni select ni input type=color');
        assert.doesNotMatch(src, /https?:\/\/(?!www\.w3\.org)/, 'rien de l’extérieur');
    });

    /* ── 2. Navigateur ── */
    let chromium = null;
    for (const p of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { ({chromium} = require(p)); break; } catch (_) { chromium = null; } }
    const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
    if (!chromium || !php) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); process.exit(failed ? 1 : 0); }
    const tmpRoot = process.env.TDF_TMP || os.tmpdir(); fs.mkdirSync(tmpRoot, {recursive: true});
    const tmp = fs.mkdtempSync(path.join(tmpRoot, 'lcnda-tdf-'));
    const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
    const freePort = () => new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
    const exe = ['/opt/pw-browsers/chromium-1194/chrome-linux/chrome'].find(p => fs.existsSync(p));
    fs.mkdirSync(path.join(tmp, 'media'), {recursive: true});
    const init = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db();'], {cwd: appRoot, encoding: 'utf8', env: envFor(tmp)});
    if (init.status !== 0) { console.error(init.stderr || init.stdout); process.exit(1); }
    const port = Number(process.env.TDF_PORT) || await freePort();
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(tmp), stdio: 'ignore'});
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch(exe ? {executablePath: exe} : {});
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.undoLocalChange && window.LCNDA_EXT?.treeDesignShapes && window.LCNDA_UI?.colorField && window.LCNDA_UI?.segmented, null, {timeout: 30000}); await p.waitForTimeout(300); };
    const shot = async (p, name) => { if (!SHOTS) return; fs.mkdirSync(SHOTS, {recursive: true}); await p.screenshot({path: path.join(SHOTS, name + '.png'), fullPage: false}); };
    // le banc : une fenêtre de l'app avec un panneau « Créer le mien » posé dedans ; chaque onChange est compté
    const mount = (p, kind, mk = null) => p.evaluate(([kind, mk]) => {
        document.querySelectorAll('dialog.tdf-bench').forEach(d => d.remove());
        const dlg = document.createElement('dialog'); dlg.className = 'modal tdf-bench'; dlg.innerHTML = '<div class="tdf-root" style="padding:10px"></div>'; document.body.appendChild(dlg); dlg.showModal();
        window.__tdf = {n: 0, last: null};
        window.__tdfApi = window.LCNDA_EXT.treeDesignShapes.makers[kind](dlg.querySelector('.tdf-root'), mk, m => { window.__tdf.n++; window.__tdf.last = m; });
        return !!window.__tdfApi?.el?.isConnected;
    }, [kind, mk]);
    const calls = p => p.evaluate(() => window.__tdf);
    const overflow = p => p.evaluate(() => { const vw = document.documentElement.clientWidth, bad = [];
        document.querySelectorAll('.tdf-bench *').forEach(e => { const r = e.getBoundingClientRect(); if (r.width && (r.right > vw + 1 || r.left < -1)) bad.push(`${e.tagName}.${e.className?.baseVal ?? e.className} ${Math.round(r.left)}–${Math.round(r.right)}`); });
        return {bad: bad.slice(0, 5), sw: document.documentElement.scrollWidth, vw}; });
    try {
        const ctx = await browser.newContext({viewport: {width: 1280, height: 900}});
        const p = await ctx.newPage(); watch(p); await ready(p);
        await t('dans l’app : l’API est là, avant l’éditeur, et toutes les vignettes se dessinent', async () => {
            const r = await p.evaluate(() => { const S = window.LCNDA_EXT.treeDesignShapes, box = document.createElement('div'); box.className = 'tdf-tiles'; document.body.appendChild(box); let n = 0, empty = [];
                for (const [c, list] of [['bandName', S.BAND_NAMES], ['band', S.BAND_DRAW], ['linkShape', S.LINK_SHAPES], ['link', S.LINK_STYLES], ['box', S.BOX_SHAPES], ['ns', S.NS_KINDS], ['bg', S.bgAll()]]) for (const x of list) {
                    const el = document.createElement('span'); el.innerHTML = S.tile(c, x.k); box.appendChild(el); n++; const r = el.firstElementChild.getBoundingClientRect(); if (!(r.width > 10 && r.height > 10)) empty.push(c + ':' + x.k); }
                const fonds = S.bgAll().filter(x => x.k.startsWith('fond:')); const fcss = fonds.map(x => S.bgCss({kind: x.k, c1: '#ffffff', c2: '#6b4a2b'}));
                const probe = document.createElement('div'); document.body.appendChild(probe); const okCss = fcss.filter(c => { probe.style.background = ''; probe.style.background = c; return probe.style.background !== ''; }).length;
                box.remove(); probe.remove();
                return {n, empty, fonds: fonds.length, okCss, order: [...document.scripts].map(s => s.src).filter(s => /app-arbre-design/.test(s)).map(s => s.replace(/.*\/|\?.*/g, ''))}; });
            assert.deepEqual(r.empty, []); assert.ok(r.n > 120, String(r.n)); assert.ok(r.fonds >= 30, 'les fonds de l’app : ' + r.fonds); assert.equal(r.okCss, r.fonds, 'chaque fond de l’app donne un CSS valide');
            assert.deepEqual(r.order, ['app-arbre-design-formes.js', 'app-arbre-design.js']);
        });
        await t('import d’un SVG : seuls les tracés sont gardés (script, image, lien, texte jetés), 16 Ko au plus', async () => {
            const r = await p.evaluate(() => { const S = window.LCNDA_EXT.treeDesignShapes; window.__pwned = 0;
                const evil = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 200 100" onload="window.__pwned=1"><script>window.__pwned=2</script><a xlink:href="javascript:window.__pwned=3"><path d="M0 0H200V100H0Z"/></a><image href="x.png" onerror="window.__pwned=4"/><text>Bonjour</text><foreignObject><div>x</div></foreignObject><path d="M10 10L190 10L100 90Z" onclick="window.__pwned=5"/><circle cx="50" cy="50" r="20"/></svg>';
                const a = S.importSvgShape(evil), big = S.importSvgShape(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${Array.from({length: 50}, (_, i) => `<circle cx="${i * 2}" cy="50" r="40"/>`).join('')}</svg>`);
                return {a, bad: [S.importSvgShape('<html><script>1</script></html>'), S.importSvgShape(''), S.importSvgShape('<svg xmlns="http://www.w3.org/2000/svg"><text>rien</text></svg>')], pwned: window.__pwned, bigLen: big?.path.length || 0, bigOk: !!big && S.clean.path(big.path) === big.path}; });
            assert.ok(r.a && r.a.path, 'gardé'); assert.match(r.a.path, /^[MLZ0-9. ]+$/, 'seulement des points'); assert.ok(r.a.kept >= 2 && r.a.dropped >= 3, JSON.stringify([r.a.kept, r.a.dropped]));
            assert.deepEqual(r.bad, [null, null, null]); assert.equal(r.pwned, 0, 'aucun script lancé'); assert.ok(r.bigOk && r.bigLen <= 16384, String(r.bigLen));
        });
        await t('« Mes … » dans l’app : supprimer puis ↶ Annuler du toast (genealogie-tree-design-mine)', async () => {
            const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-tree-design-mine') || 'null'));
            const id = await p.evaluate(() => window.LCNDA_EXT.treeDesignShapes.mine.addUndoable('bg', 'Vieux registre VALOMBRE', {layers: [{t: 'color', c: '#efe2c2', op: 100}]}));
            assert.equal((await read()).bg[id].name, 'Vieux registre VALOMBRE');
            await p.evaluate(id => window.LCNDA_EXT.treeDesignShapes.mine.removeUndoable('bg', id), id);
            assert.equal((await read()).bg[id], undefined);
            const toast = await p.evaluate(() => [...document.querySelectorAll('.toast, .ui-toast, [class*=toast]')].map(x => x.textContent).join(' | '));
            assert.match(toast, /Vieux registre VALOMBRE/); assert.doesNotMatch(toast, /#\s?\d+/);
            await p.click('.ui-toast .ui-toast-acts button:has-text("Annuler") >> nth=-1'); await p.waitForTimeout(200);
            assert.equal((await read()).bg[id]?.name, 'Vieux registre VALOMBRE', 'remis');
            assert.match(await p.evaluate(id => window.LCNDA_EXT.treeDesignShapes.bgCss({kind: 'mine:' + id}), id), /239,226,194/);
        });
        await t('chaque panneau « Créer le mien » se pose et appelle onChange (segments, curseurs, couleurs de l’app)', async () => {
            for (const kind of ['band', 'link', 'box', 'ns', 'bg']) {
                assert.ok(await mount(p, kind), kind + ' posé');
                const info = await p.evaluate(() => ({native: document.querySelectorAll('.tdf-bench select, .tdf-bench input[type=color]').length, colors: document.querySelectorAll('.tdf-bench .ui-color .ui-color-btn').length, segs: document.querySelectorAll('.tdf-bench .segmented button').length, ranges: document.querySelectorAll('.tdf-bench input[type=range]').length}));
                assert.equal(info.native, 0, kind + ' : ni select ni input type=color'); assert.ok(info.segs >= 2 || kind === 'bg', kind + ' : segments');
                if (info.ranges) { const n0 = (await calls(p)).n; await p.evaluate(() => { const r = document.querySelector('.tdf-bench input[type=range]'); r.value = r.min; r.dispatchEvent(new Event('input', {bubbles: true})); }); assert.ok((await calls(p)).n > n0, kind + ' : curseur → onChange'); }
                if (info.segs) { const n0 = (await calls(p)).n; await p.click('.tdf-bench .segmented button:not(.is-active) >> nth=-1'); await p.waitForTimeout(40); assert.ok((await calls(p)).n > n0, kind + ' : segment → onChange'); }
                if (info.colors && await p.$('.tdf-bench .ui-color .ui-color-btn')) {
                    const n0 = (await calls(p)).n; await p.click('.tdf-bench .ui-color .ui-color-btn >> nth=0');
                    await p.waitForSelector('.ui-colorbox', {state: 'visible', timeout: 3000});
                    await p.click('.ui-colorbox .ui-sw-btn[data-c]:not([data-c=""]) >> nth=3'); await p.waitForTimeout(80);
                    if (await p.$('.ui-colorbox')) await p.keyboard.press('Escape');
                    const c = await calls(p); assert.ok(c.n > n0, kind + ' : couleur → onChange'); assert.doesNotMatch(JSON.stringify(c.last), /"(?!#[0-9a-f]{6}")#[^"]*"/, 'couleurs HEX');
                }
            }
            // le trait : pointillé à moi (texte) et puces
            await mount(p, 'link'); await p.fill('.tdf-bench [data-tds-txt="dash"]', '5 x 2'); assert.deepEqual((await calls(p)).last.dash, [5, 2]);
            await p.click('.tdf-bench [data-tds-dash="1 6"]'); assert.deepEqual((await calls(p)).last.dash, [1, 6]);
            // la forme : coin par coin, puis points (clic = un point de plus), puis import SVG
            await mount(p, 'box'); await p.click('.tdf-bench [data-tds-seg="corners.0.t"] button[data-v="encoche"]'); assert.equal((await calls(p)).last.corners[0].t, 'encoche');
            await p.click('.tdf-bench [data-tds-seg="mode"] button[data-v="points"]'); const n0 = (await calls(p)).last.points.length;
            const bb = await p.$eval('.tdf-bench .tds-polyed', e => { const r = e.getBoundingClientRect(); return [r.left + r.width * .5, r.top + r.height * .5]; });
            await p.mouse.click(bb[0], bb[1]); await p.waitForTimeout(60); assert.equal((await calls(p)).last.points.length, n0 + 1, 'un point ajouté');
            await p.click('.tdf-bench [data-tds-seg="mode"] button[data-v="path"]');
            const svgFile = path.join(tmp, 'blason.svg'); fs.writeFileSync(svgFile, '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 120"><script>alert(1)</script><path d="M0 0H100V60Q100 110 50 120Q0 110 0 60Z"/></svg>');
            await p.setInputFiles('.tdf-bench [data-tds-file]', svgFile); await p.waitForTimeout(250);
            const last = (await calls(p)).last; assert.equal(last.mode, 'path'); assert.match(last.path, /^M[0-9. LMZ]+$/); assert.match(await p.textContent('.tdf-bench [data-tds-svginfo]'), /1 tracé/);
            // le fond : une couche en plus, supprimée puis ↶
            await mount(p, 'bg'); const L0 = (await calls(p)).last?.layers?.length ?? 2;
            await p.click('.tdf-bench [data-tds-layer="add:grad"]'); assert.equal((await calls(p)).last.layers.length, L0 + 1); assert.equal((await calls(p)).last.layers[0].t, 'grad');
            await p.click('.tdf-bench [data-tds-layer="del:0"]'); assert.equal((await calls(p)).last.layers.length, L0);
            assert.match(await p.$eval('.tdf-bench', d => d.querySelector('[data-tds-act="media"]').textContent), /Choisir dans mes médias/);
            await p.evaluate(() => document.querySelectorAll('dialog.tdf-bench').forEach(d => d.remove()));
        });
        await t('390 px, thème sombre : aucun panneau ne déborde', async () => {
            const m = await ctx.newPage(); watch(m); await m.setViewportSize({width: 390, height: 844}); await ready(m);
            await m.evaluate(() => { document.documentElement.dataset.theme = 'dark'; });
            for (const kind of ['band', 'link', 'box', 'ns', 'bg']) {
                const modes = kind === 'box' ? ['corners', 'points', 'path'] : [''];
                for (const md of modes) {
                    await mount(m, kind, kind === 'box' ? {mode: md, path: 'M0 0L100 0L50 100Z', corners: [{t: 'rond', s: 8}, {t: 'coupe', s: 8}, {t: 'creux', s: 8}, {t: 'encoche', s: 8}]} : kind === 'bg' ? {layers: [{t: 'grad', stops: [['#ffffff', 0], ['#000000', 100]]}, {t: 'pattern', m: 'points', c: '#000000'}, {t: 'color', c: '#ff0000'}], img: {media: {id: 1, file: 'a.jpg', name: 'Maison DURAND'}}} : kind === 'ns' ? {badge: 'q'} : null);
                    const o = await overflow(m); assert.deepEqual(o.bad, [], `${kind} ${md}`); assert.ok(o.sw <= o.vw + 1, `${kind} ${md} : défilement horizontal`);
                    const dark = await m.$eval('.tdf-bench .tds-maker', e => getComputedStyle(e).backgroundColor); assert.notEqual(dark, 'rgb(255, 255, 255)', 'panneau sombre');
                }
                if (kind === 'box') await shot(m, 'tdf-390-sombre-box');
            }
            await m.close();
        });
        await t('console propre', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
    process.exit(failed ? 1 : 0);
})();
