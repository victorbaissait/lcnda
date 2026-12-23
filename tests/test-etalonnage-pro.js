'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * 🎨 Étalonnage pro (docs/design/etalonnage-pro.html) — les calculs (Node) puis, dans le navigateur, chaque outil une fois sur un
 * montage fabriqué (ffmpeg) : thème sombre, 390 px sans débordement, aucune erreur, CSP.        node tests/test-etalonnage-pro.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn, spawnSync } = require('node:child_process');
const E = require('../assets/js/app-etalonnage-engine.js');
const V3 = require('../assets/js/app-outils-v3a-engine.js');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, count = 0, proc = null, browser = null, before = null;
const t = async (name, fn) => { try { if (before) await before(); await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
let seed = 7; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const read = f => fs.readFileSync(path.join(appRoot, f), 'utf8');

(async () => {
    /* ═════════ les calculs ═════════ */
    await t('1 📊 forme d’onde et parade : chaque colonne au bon niveau, chaque couleur dans sa partie', () => {
        const W = 8, H = 4, d = new Uint8ClampedArray(W * H * 4);
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (x < 4) { d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; } else { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; } d[i + 3] = 255; }
        const s = E.scopeData(d, W, H, { cols: 8, rows: 64 });
        assert.equal(E.columnMean(s.y, 64, 0), 0); assert.equal(E.columnMean(s.y, 64, 7), 255);
        for (let c = 0; c < 4; c++) assert.equal(s.y[c * 64], 4, 'noir en bas'); for (let c = 4; c < 8; c++) assert.equal(s.y[c * 64 + 63], 4, 'blanc en haut');
        const red = new Uint8ClampedArray(16 * 4); for (let i = 0; i < 16; i++) { red[i * 4] = 200; red[i * 4 + 3] = 255; }
        const p = E.scopeData(red, 4, 4, { cols: 4, rows: 64 });
        assert.ok(Math.abs(E.columnMean(p.r, 64, 1) - 200) < 3); assert.equal(E.columnMean(p.g, 64, 1), 0); assert.equal(E.columnMean(p.b, 64, 1), 0);
        assert.ok(Math.abs(E.columnMean(p.y, 64, 2) - 0.2126 * 200) < 3, 'luminosité BT.709');
    });
    await t('2 🚦 fausses couleurs, zébrures, couleurs trop fortes, peau', () => {
        const px = v => { const d = new Uint8ClampedArray([v, v, v, 255]); E.falseColor(d); return [...d.slice(0, 3)]; };
        assert.deepEqual(px(0), [110, 30, 160]); assert.deepEqual(px(255), [255, 0, 0]); assert.deepEqual(px(110), [60, 180, 70], 'gris moyen en vert');
        const z = new Uint8ClampedArray(16 * 16 * 4).fill(250), share = E.zebra(z, 16, 16, 0.9, 0); assert.equal(share, 1);
        assert.ok(z.some((v, i) => i % 4 === 0 && v === 0) && z.some((v, i) => i % 4 === 0 && v === 255), 'rayures noires et blanches');
        assert.equal(E.zebra(new Uint8ClampedArray(64).fill(100), 4, 4, 0.9, 0), 0);
        assert.ok(E.illegal(1, 1, 0), 'jaune pur : trop fort'); assert.ok(!E.illegal(0.5, 0.5, 0.5), 'gris : légal'); assert.ok(!E.illegal(0.75, 0.6, 0.5));
        const skin = new Uint8ClampedArray(64 * 4); for (let i = 0; i < 64; i++) skin.set([224, 172, 138, 255], i * 4); assert.ok(E.skinShare(skin) > 0.9);
    });
    await t('4 🎯 une seule couleur : la sélection suit la couleur, sa tolérance, les tons chair protégés', () => {
        const q = E.qualFromPick(40, 110, 220);
        assert.ok(E.matteOf(q, 40 / 255, 110 / 255, 220 / 255) > 0.99, 'la couleur cliquée'); assert.ok(E.matteOf(q, 50 / 255, 120 / 255, 210 / 255) > 0.8, 'une voisine');
        assert.ok(E.matteOf(q, 0.9, 0.2, 0.1) < 0.01, 'le rouge, non'); assert.ok(E.matteOf(q, 0.5, 0.5, 0.5) < 0.05, 'le gris, non');
        const wide = E.qualClean({ ...q, ht: 180, st: 1, lt: 1 }); const sk = [224 / 255, 172 / 255, 138 / 255];
        assert.ok(E.matteOf(wide, ...sk) > 0.5, 'tolérance large : la peau est prise'); assert.ok(E.matteOf({ ...wide, skin: true }, ...sk) < 0.05, '… sauf si on la protège');
        const d = new Uint8ClampedArray([40, 110, 220, 255, 230, 30, 20, 255]); E.matteImage(d, q); assert.ok(d[0] > 250 && d[4] < 5, `matte ${[...d]}`);
        // la correction ne touche que la couleur choisie
        const f = E.nodeFn({ id: 'a', sat: 0, q }), o = [0, 0, 0];
        f(40 / 255, 110 / 255, 220 / 255, o); assert.ok(Math.abs(o[0] - o[2]) < 0.02, 'le bleu devient gris');
        f(0.9, 0.2, 0.1, o); assert.deepEqual(o.map(v => Math.round(v * 255)), [230, 51, 26], 'le rouge ne bouge pas');
    });
    await t('5 〰️ courbes teinte → teinte, teinte → saturation, luminosité → saturation', () => {
        const o = [0, 0, 0], hsl = [0, 0, 0];
        const hh = E.nodeFn({ id: 'a', hh: [[120, 40]] }); hh(0.2, 0.8, 0.2, o); E.rgb2hsl(...o, hsl); assert.ok(hsl[0] > 150 && hsl[0] < 170, `vert → plus bleu : ${hsl[0]}`);
        const hs = E.nodeFn({ id: 'a', hs: [[0, 0], [120, 1], [240, 1]] }); hs(0.9, 0.1, 0.1, o); assert.ok(Math.abs(o[0] - o[1]) < 0.02, 'le rouge désaturé'); hs(0.1, 0.1, 0.9, o); E.rgb2hsl(...o, hsl); assert.ok(hsl[1] > 0.5, 'le bleu garde sa saturation');
        const ls = E.nodeFn({ id: 'a', ls: [[0, 0], [0.4, 1]] }); ls(0.2, 0.05, 0.05, o); E.rgb2hsl(...o, hsl); assert.ok(hsl[1] < 0.35, `ombre désaturée ${hsl[1]}`); ls(0.95, 0.6, 0.6, o); E.rgb2hsl(...o, hsl); assert.ok(hsl[1] > 0.7, 'claire : gardée');
        const t1 = E.hcTable('hh', [[0, 30], [180, -30]]); assert.equal(t1.length, 360); assert.ok(Math.abs(t1[0] - 30) < 1e-6 && Math.abs(t1[180] + 30) < 1e-6 && Math.abs(t1[90]) < 1e-3 && Math.abs(t1[270]) < 1e-3, 'circulaire, sans bosse');
        assert.equal(E.hcClean('hs', [[10, 1], [200, 1]]), null, 'à plat : rien');
    });
    await t('6 🧱 étapes : ordre, marche / arrêt, masque de forme à part', () => {
        const g = E.gradeClean({ nodes: [{ id: 'a', name: '1. Équilibre', exp: 1 }, { id: 'b', name: 'Ciel', sat: 0, mask: 'pm' }, { id: 'c', on: false, exp: -3 }, { id: 'd', con: 0.3 }], film: { look: 'slide' } });
        assert.equal(g.nodes.length, 4); assert.equal(g.nodes[2].on, false);
        const st = E.stages(g); assert.deepEqual(st.map(s => s.mask), ['', 'pm', ''], 'avant le masque, le masque, après (avec le tirage)');
        const o = [0, 0, 0]; st[0].fn(0.25, 0.25, 0.25, o); assert.ok(Math.abs(o[0] - 0.5) < 1e-6, '+1 diaphragme');
        assert.equal(E.gradeClean({ nodes: [{ id: 'x' }] }).nodes.length, 1); assert.equal(E.gradeClean({}), null); assert.equal(E.gradeClean([]), null, 'un tableau vide (PHP) : rien');
        assert.equal(E.gradeClean({ nodes: Array.from({ length: 30 }, (_, i) => ({ id: 'n' + i })) }).nodes.length, E.NODE_MAX);
    });
    await t('7 📷 LOG : le gris moyen revient vers le milieu, les noirs ne sont pas bouchés ; LUT d’entrée lue en virgule', () => {
        const mid = E.logToDisplay(0.41); assert.ok(mid > 0.35 && mid < 0.55, `gris ${mid}`);
        assert.ok(E.logToDisplay(0.1) < 0.08 && E.logToDisplay(0.95) > 0.9, 'étendue rendue'); assert.ok(E.logToDisplay(0.41, { exp: 1 }) > mid + 0.05);
        let prev = -1; for (let v = 0; v <= 1; v += 0.01) { const y = E.logToDisplay(v, { con: 0.3 }); assert.ok(y >= prev - 1e-9, 'toujours croissante'); prev = y; }
        const L = V3.lutBake(V3.parseCube(V3.sampleCube(9))), f = E.inputFn({ inp: { mode: 'cube', lut: 'x' } }, id => (id === 'x' ? L : null)), o = [0, 0, 0];
        f(1, 1, 1, o); assert.ok(o[2] < 0.9 && o[0] > 0.95, `chaud doux ${o}`);
    });
    await t('8 🎞️ couleurs passées : une image fanée (couche par couche) retrouve ses couleurs', () => {
        const N = 40000, d = new Uint8ClampedArray(N * 4); for (let i = 0; i < N; i++) d.set([rnd() * 255, rnd() * 255, rnd() * 255, 255], i * 4);
        const lo = [0.22, 0.1, 0.15], hi = [0.95, 0.72, 0.62], gm = [0.8, 1, 1.25], f = d.slice();
        for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) f[i * 4 + c] = Math.round((lo[c] + Math.pow(d[i * 4 + c] / 255, gm[c]) * (hi[c] - lo[c])) * 255);
        const err = a => { let e = 0; for (let i = 0; i < N * 4; i++) if (i % 4 < 3) e += Math.abs(a[i] - d[i]); return e / N / 3; };
        const P = E.fadeAnalyze(f), Tb = E.fadeTables(P), r = f.slice(); for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) r[i * 4 + c] = Math.round(Tb[c][f[i * 4 + c]] * 255);
        assert.ok(err(f) > 25, `fanée : ${err(f)}`); assert.ok(err(r) < 6, `ravivée : ${err(r).toFixed(2)} (fanée ${err(f).toFixed(1)})`);
        const half = E.fadeTables({ ...P, amt: 0.5 }); assert.ok(Math.abs(half[0][128] - (128 / 255 + Tb[0][128]) / 2) < 1e-6, 'force à moitié');
        const bal = E.fadeTables({ ...P, bal: [0.5, 0, 0] }); assert.ok(bal[0][128] > Tb[0][128], 'retouche à la main : plus de rouge');
    });
    await t('9 🌫️ rendu film : tirages, grain selon la sensibilité (le même à l’export), hautes lumières', () => {
        const o = [0, 0, 0]; E.printFn('silver')(0.9, 0.2, 0.1, o); assert.ok(Math.abs(o[0] - o[1]) < 0.06, 'noir et blanc');
        const flat = () => new Uint8ClampedArray(64 * 64 * 4).fill(128), sd = a => { let s = 0, q = 0, n = 0; for (let i = 0; i < a.length; i += 4) { s += a[i]; q += a[i] * a[i]; n++; } return Math.sqrt(q / n - (s / n) ** 2); };
        const a = E.grain(flat(), 64, 64, 100, 1), b = E.grain(flat(), 64, 64, 1600, 1); assert.ok(sd(b) > sd(a) * 2 && sd(a) > 0.5, `${sd(a)} < ${sd(b)}`);
        assert.deepEqual([...E.grain(flat(), 64, 64, 400, 5)], [...E.grain(flat(), 64, 64, 400, 5)], 'même image → même grain'); assert.notDeepEqual([...E.grain(flat(), 64, 64, 400, 5)], [...E.grain(flat(), 64, 64, 400, 6)]);
        const h = E.highlights(new Uint8ClampedArray([255, 255, 255, 255, 60, 60, 60, 255]), new Uint8ClampedArray(8), 0.75); assert.ok(h[0] > 200 && h[4] === 0);
        assert.deepEqual(E.filmClean({ look: 'nope', iso: 123 }), null);
    });
    await t('11 💾 LUT .cube : relue par le lecteur commun (montage, retouche photo), même rendu ; masques et grain signalés', () => {
        const g = { inp: { mode: 'log', exp: 0.3 }, nodes: [{ id: 'a', exp: 0.4, sat: 1.3, hs: [[120, 0.4]] }, { id: 'b', q: { on: true, h: 210, s: 0.6, l: 0.5 }, hue: 20 }, { id: 'c', exp: 2, mask: 'v3' }], film: { look: 'warm60', iso: 400 } };
        const rc = E.colorFn(g); assert.deepEqual(rc.skipped, ['c']); assert.equal(rc.spatial, true);
        const txt = E.cubeText(E.bakeTable(rc.fn, 33), 33, 'Essai « 1 »'), L = V3.parseCube(txt);
        assert.equal(L.size, 33); assert.equal(L.kind, '3d'); assert.equal(L.data.length, 33 ** 3 * 3); assert.match(txt, /^TITLE "Essai « 1 »"\n/);
        let worst = 0; const o = [0, 0, 0], p = [0, 0, 0];
        for (let i = 0; i < 400; i++) { const r = rnd(), gg = rnd(), b = rnd(); rc.fn(r, gg, b, o); E.sampleTable(L.data, 33, r, gg, b, p); worst = Math.max(worst, ...o.map((v, k) => Math.abs(v - p[k]))); }
        assert.ok(worst < 0.03, `écart ${worst}`);
        const id = E.cubeText(E.bakeTable((r, gg, b, q) => { q[0] = r; q[1] = gg; q[2] = b; return q; }, 33), 33), Li = V3.parseCube(id), bk = V3.lutBake(Li);
        assert.ok(bk.data.every((v, i) => { const n = bk.n, k = i % 3, j = Math.floor(i / 3), x = k === 0 ? j % n : k === 1 ? Math.floor(j / n) % n : Math.floor(j / n / n); return Math.abs(v - Math.round(x / (n - 1) * 255)) <= 1; }), 'LUT neutre : rien ne bouge');
        assert.match(read('assets/js/heritage-retouche-pro.js'), /parseCube|V3\(\)/, 'la retouche photo lit le même format');
    });
    await t('12 🔬 virgule et tramage : moins de bandes dans un dégradé écrasé', () => {
        const W = 2048, src = new Uint8ClampedArray(W * 4), ideal = new Float32Array(W);
        for (let x = 0; x < W; x++) { const v = Math.round(x / (W - 1) * 255); src.set([v, v, v, 255], x * 4); ideal[x] = 0.3 + 0.06 * v / 255; }
        const tb = E.bakeTable((r, g, b, o) => { o[0] = 0.3 + 0.06 * r; o[1] = 0.3 + 0.06 * g; o[2] = 0.3 + 0.06 * b; return o; }, 33);
        const f = E.applyTableF(src, true, tb, 33, new Float32Array(W * 3));
        const row = q => { const a = new Float32Array(W); for (let x = 0; x < W; x++) a[x] = q[x * 4]; return a; };
        const plain = E.bandingScore(row(E.quantize(f, new Uint8ClampedArray(W * 4))), ideal, 63), dith = E.bandingScore(row(E.quantize(f, new Uint8ClampedArray(W * 4), { dither: true, seed: 3 })), ideal, 63);
        assert.ok(dith.mean < plain.mean * 0.5 && dith.worst < plain.worst, `bandes : ${JSON.stringify(plain)} → ${JSON.stringify(dith)}`);
        // deux arrondis à 8 bits (l'ancien chemin) s'écartent plus du calcul exact que la virgule gardée
        const two = src.slice(), k1 = E.bakeTable((r, g, b, o) => { o[0] = r * 0.5; o[1] = g * 0.5; o[2] = b * 0.5; return o; }, 33), k2 = E.bakeTable((r, g, b, o) => { o[0] = Math.min(1, r * 1.9); o[1] = Math.min(1, g * 1.9); o[2] = Math.min(1, b * 1.9); return o; }, 33);
        const step8 = (d, tab) => { const o = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) { E.sampleTable(tab, 33, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, o); d[i] = Math.round(o[0] * 255); } return d; };
        step8(step8(two, k1), k2); const fl = E.applyTableF(E.applyTableF(src, true, k1, 33, new Float32Array(W * 3)), false, k2, 33, new Float32Array(W * 3)), q = E.quantize(fl, new Uint8ClampedArray(W * 4));
        let d8 = 0, df = 0; for (let x = 0; x < W; x++) { const ex = Math.min(255, x / (W - 1) * 255 * 0.95); d8 += Math.abs(two[x * 4] - ex); df += Math.abs(q[x * 4] - ex); } assert.ok(df < d8, `${df} < ${d8}`);
    });
    await t('réglages perso et images de référence : remis en état', () => {
        assert.deepEqual(E.prefsClean({ aid: 'x', zebra: 300, hp: 1, scope: 'bad' }), { aid: '', zebra: 100, hp: true, scope: 'parade', skin: true, split: 0.5 });
        assert.equal(E.stillsClean([{ url: 'javascript:alert(1)' }, { url: 'data:image/jpeg;base64,AAAA', name: 'a' }]).length, 1);
    });
    await t('branché : chargé à la demande, crochets du montage, clé de réglages déclarée, aucun nom de marque', () => {
        const lazy = read('assets/js/app-a-la-demande.js'), html = read('index.php'), av = read('assets/js/heritage-studio-av.js'), ui = read('assets/js/heritage-etalonnage-pro.js');
        assert.match(lazy, /etalonnage: \['app-etalonnage-engine\.js\?v=\d+', 'heritage-etalonnage-pro\.js\?v=\d+'\]/);
        assert.ok(!html.includes('assets/js/heritage-etalonnage-pro.js') && !html.includes('assets/js/app-etalonnage-engine.js'), 'pas dans index.php');
        for (const k of ['montageGrade.prepIn(', 'montageGrade.prep(', 'montageGrade.overlay(', "LCNDA_LAZY.load('etalonnage')", "a === 'grade'", 'montageGrade?.paneHtml', 'montageGrade?.attach']) assert.ok(av.includes(k), k);
        for (const k of ['montageGrade?.scopeExtra?.(', 'montageGrade?.frame?.()']) assert.ok(read('assets/js/heritage-montage-plus.js').includes(k), 'vectorscope : ' + k);
        assert.ok(read('assets/js/app.js').includes("'genealogie-etalonnage-pro'") && read('api.php').includes("'genealogie-etalonnage-pro'"));
        assert.doesNotMatch(ui + read('assets/js/app-etalonnage-engine.js'), /\b(S-?Log|V-?Log|C-?Log|F-?Log|N-?Log|D-?Log|Kodak|Fuji|Sony|Canon|Panasonic|Nikon|DJI|ARRI|RED|Blackmagic|Resolve|Premiere|Kodachrome|Ektachrome)\b/, 'aucune marque');
        assert.doesNotMatch(ui, /\son[a-z]+=|\beval\(|new Function|confirm\(|prompt\(|alert\(/, 'CSP et pas de boîtes du navigateur');
    });
    await t('panneau dessiné sans navigateur (vm) : 5 sections, sous-parties gardées ouvertes, données brutes sans « NaN », projet nettoyé, menus', () => {
        const vm = require('node:vm'), store = {};
        const el = () => ({ style: {}, dataset: {}, classList: { contains: () => false, add() {}, remove() {} }, appendChild() {}, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], setAttribute() {}, remove() {} });
        const sb = { console, setTimeout, clearTimeout, matchMedia: () => ({ matches: false }), navigator: {},
            localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
            document: { getElementById: () => null, createElement: el, head: el(), body: el(), documentElement: el(), querySelector: () => null, querySelectorAll: () => [] } };
        sb.window = sb; sb.self = sb; vm.createContext(sb);
        for (const f of ['app-outils-v3a-engine.js', 'app-montage-pro-engine.js', 'app-etalonnage-engine.js', 'heritage-etalonnage-pro.js']) vm.runInContext(read('assets/js/' + f), sb, { filename: f });
        const G = sb.LCNDA_EXT.montageGrade, P = { v1: [], v2: [], luts: [] };
        const ok = (label, h) => { assert.equal(typeof h, 'string', label); assert.doesNotMatch(h, /undefined|NaN|\[object /, `${label} : ${(h.match(/.{0,60}(undefined|NaN|\[object ).{0,40}/) || [''])[0]}`); return h; };
        const h0 = ok('sans étalonnage', G.paneHtml({ id: 'va' }, P, 'v1', false));
        for (const k of ['nodes', 'log', 'fade', 'film', 'keep']) assert.ok(h0.includes(`data-etp-sec="${k}"`), k);
        assert.equal(G.paneHtml({ id: 'va' }, P, 't', false) || '', '', 'pas sur une piste de textes');
        const grade = { inp: { mode: 'log', exp: 0.5 }, fade: { on: true }, film: { look: 'silver', iso: 400 },
            nodes: [{ id: 'b', name: 'Ciel', q: { on: true, h: 210 }, hs: [[0, 0.5], [120, 1.2]], mask: 'pm' }, { id: 'a', name: 'Équilibre', exp: 0.2 }] };
        const h1 = ok('données brutes incomplètes', G.paneHtml({ id: 'vb', grade }, P, 'v1', false));
        assert.match(h1, /data-etp-det="q" open/); assert.match(h1, /data-etp-det="hc" open/); assert.ok(h1.includes('data-etp-det="node"') && h1.includes('data-etp-det="fade"'));
        assert.ok(h1.includes('etp-nbtns') && h1.includes('⚠️'), 'boutons des étapes groupés ; masque dessiné absent signalé');
        const h2 = ok('étape sans couleur', G.paneHtml({ id: 'vc', grade: { nodes: [{ id: 'a', name: 'Équilibre' }] } }, P, 'v1', false));
        assert.doesNotMatch(h2, /data-etp-det="q" open|data-etp-det="hc" open/);
        const d = { v1: [{ id: 'x', grade: { nodes: [{ id: 'z', exp: 'abc', q: { h: 999 } }], inp: { mode: 'marque' } }, gradeVer: 'C' }], v2: [{ id: 'y', grade: 42 }],
            gradeStills: [{ url: 'javascript:alert(1)' }, { url: 'data:image/svg+xml;base64,AAAA' }, { url: 'data:image/png;base64,AAAA', name: 'ok' }] };
        const Q = { v1: JSON.parse(JSON.stringify(d.v1)), v2: JSON.parse(JSON.stringify(d.v2)) }; G.clean(Q, d);
        assert.equal(Q.gradeStills.length, 1); const n0 = Q.v1[0].grade?.nodes?.[0];
        assert.ok(n0 && !n0.q && !('exp' in n0) && !Q.v1[0].grade.inp && Q.v1[0].gradeVer !== 'C' && !Q.v2[0].grade, JSON.stringify(Q));
        for (const k of ['file', 'fx', 'view']) assert.ok(G.menu(k).length, k);
        assert.equal(G.frame(), null, 'sans aide : les instruments lisent l’aperçu lui-même');
    });

    /* ═════════ dans le navigateur ═════════ */
    let chromium = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright']) { try { ({ chromium } = require(m)); break; } catch (_) {} }
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const phpPath = findPhp([devBundledPhp()]), ffmpeg = ['/usr/bin/ffmpeg', 'ffmpeg'].find(f => spawnSync(f, ['-version']).status === 0);
    if (!chromium || !phpPath || !ffmpeg) { console.log('— navigateur : Playwright, PHP ou ffmpeg absent, essai sauté'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'carnet-etalonnage-')), mediaDir = path.join(tmp, 'media'); fs.mkdirSync(mediaDir);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: mediaDir, GENEALOGY_SKIP_REFERENCE: '1' };
    const ff = args => { const r = spawnSync(ffmpeg, ['-y', '-loglevel', 'error', ...args], { encoding: 'utf8' }); if (r.status !== 0) throw new Error('ffmpeg : ' + r.stderr); };
    try {
        // moitié rouge / moitié bleue ; un dégradé gris (de gauche à droite)
        ff(['-f', 'lavfi', '-i', 'color=c=red:s=320x180:r=25:d=3', '-vf', 'drawbox=x=160:y=0:w=160:h=180:color=blue:t=fill', '-c:v', 'libvpx', '-b:v', '800k', '-an', path.join(mediaDir, 'rb.webm')]);
        ff(['-f', 'lavfi', '-i', 'color=c=gray:s=320x180:r=25:d=3', '-c:v', 'libvpx', '-b:v', '400k', '-an', path.join(mediaDir, 'gris.webm')]);
        const project = { sources: [{ src: 'media/rb.webm', title: 'Rouge et bleu', kind: 'video', dur: 3, w: 320, h: 180 }, { src: 'media/gris.webm', title: 'Gris', kind: 'video', dur: 3, w: 320, h: 180 }],
            v1: [{ id: 'va', s: 0, from: 0, to: 3, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }, { id: 'vb', s: 1, from: 0, to: 3, tr: { type: 'none', d: 1 }, look: {}, vol: 1 }], v2: [], texts: [], audio: [],
            tracks: [{ id: 'V1', kind: 'main', name: 'Vidéo 1' }, { id: 'T1', kind: 't', name: 'Textes 1' }, { id: 'A1', kind: 'a', name: 'Son 1' }] };
        const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $p = db(); $p->exec("INSERT INTO persons(first_name,last_name,gender) VALUES('Jeanne','MAZAUD','female')"); $p->prepare("INSERT INTO montage_projects(name, data_json) VALUES(?, ?)")->execute(["Essai étalonnage", $argv[1]]); echo $p->lastInsertId();`, JSON.stringify(project)], { cwd: appRoot, encoding: 'utf8', env });
        if (r.status !== 0) throw new Error(r.stderr || r.stdout);
        const projId = Number(r.stdout.trim().split('\n').pop());
        const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
        proc = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
        const base = `http://127.0.0.1:${port}/`;
        for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
        browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
        const ctx = await browser.newContext({ viewport: { width: 1500, height: 1000 }, acceptDownloads: true, colorScheme: 'dark' });
        await ctx.addInitScript(() => { try { localStorage.removeItem('genealogie-etalonnage-pro'); localStorage.removeItem('genealogie-montage-pro'); localStorage.setItem('genealogie-theme', 'dark'); } catch (_) {} });
        const p = await ctx.newPage(), errors = [], csp = [];
        p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        p.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
        const until = async (fn, arg, opts = {}) => { const t0 = Date.now(), ms = opts.timeout || 30000; for (;;) { if (await p.evaluate(fn, arg).catch(() => false)) return; if (Date.now() - t0 > ms) throw new Error('délai dépassé : ' + String(fn).slice(0, 120)); await p.waitForTimeout(100); } };
        const resp = await p.goto(base, { timeout: 180000 }); // machine chargée
        await until(() => window.LCNDA_APP?.state?.csrf && window.LCNDA_EXT?.openMontageProject && window.LCNDA_LAZY, null, { timeout: 90000 }).catch(async e => { throw new Error(e.message + ' · erreurs : ' + JSON.stringify(errors.concat(csp)).slice(0, 600) + ' · état : ' + JSON.stringify(await p.evaluate(() => ({ csrf: !!window.LCNDA_APP?.state?.csrf, open: !!window.LCNDA_EXT?.openMontageProject, lazy: !!window.LCNDA_LAZY, url: location.href }))).slice(0, 300)); });
        const lazyBefore = await p.evaluate(() => ({ ready: window.LCNDA_LAZY.ready('etalonnage'), grade: !!window.LCNDA_EXT.montageGrade }));
        await p.evaluate(id => window.LCNDA_EXT.openMontageProject(id), projId);
        await p.waitForSelector('[data-mt-canvas]'); await until(() => document.querySelector('dialog[open]')?.__montage?.eng);
        const MD = '[...document.querySelectorAll("dialog[open]")].find(d => d.__montage)', mt = `${MD}.__montage`, top = '[...document.querySelectorAll("dialog[open]")].at(-1)';
        const px = (fx = 0.5, fy = 0.5) => p.evaluate(([fx, fy]) => { const c = document.querySelector('[data-mt-canvas]'); return [...c.getContext('2d').getImageData(Math.floor(c.width * fx), Math.floor(c.height * fy), 1, 1).data].slice(0, 3); }, [fx, fy]);
        const cmd = k => p.evaluate(k => [...document.querySelectorAll('dialog[open]')].find(d => d.__montage).querySelector(`[data-mt-cmd="${k}"]`).click(), k);
        const set = (fn, arg) => p.evaluate(([m, f, a]) => { const X = eval(m); (0, eval)(`(${f})`)(X, a); return X.eng.seek(X.eng.t); }, [mt, fn.toString(), arg ?? null]);
        const G = 'window.LCNDA_EXT.gradeEngine';
        before = () => p.evaluate(() => document.querySelectorAll('dialog[open]').forEach(d => { if (!d.__montage) d.close(); })).catch(() => {});
        const closeTop = () => p.evaluate(s => { const d = eval(s); if (!d.__montage) d.close(); }, top);
        await p.evaluate(m => eval(m).eng.seek(1), mt);
        await t('chargé à la demande (pas à l’ouverture de l’app) ; CSP stricte ; les menus ont les 12 outils', async () => {
            assert.deepEqual(lazyBefore, { ready: false, grade: false });
            assert.ok(await p.evaluate(() => window.LCNDA_LAZY.ready('etalonnage') && !!window.LCNDA_EXT.montageGrade));
            assert.match(resp.headers()['content-security-policy'] || '', /script-src-attr 'none'/);
            const ks = await p.evaluate(m => [...eval(m).querySelectorAll('[data-mt-cmd^="grade:"]')].map(b => b.dataset.mtCmd), MD);
            for (const k of ['grade:scope', 'grade:aids', 'grade:screen', 'grade:qual', 'grade:huec', 'grade:nodes', 'grade:log', 'grade:fade', 'grade:film', 'grade:copy', 'grade:gallery', 'grade:lut', 'grade:hp']) assert.ok(ks.includes(k), k);
        });
        await t('1 📊 forme d’onde et parade : le rouge à gauche, le bleu à droite', async () => {
            await cmd('grade:scope'); await p.waitForSelector('.etp-scope canvas'); await p.waitForTimeout(500);
            const s = await p.evaluate(() => window.LCNDA_EXT.montageGrade.lastScope); assert.ok(s && /Dominante|dominante/.test(s.dom), JSON.stringify(s));
            assert.ok(s.means[0] > 60 && s.means[2] > 60 && s.means[1] < 30, JSON.stringify(s.means));
            await p.selectOption('[data-etp-scopek]', 'wave'); await p.waitForTimeout(300); await p.click('[data-etp-scopex]'); assert.equal(await p.$('.etp-scope'), null);
        });
        await t('2 🚦 aides : fausses couleurs, zébrures, couleurs trop fortes (aperçu seulement) ; ligne des tons chair', async () => {
            await cmd('grade:aids'); await p.waitForSelector('dialog[open] [data-etp-pref]');
            const a = await px(0.25, 0.4);
            await p.check('dialog[open] [data-etp-pref][value="false"]'); const b = await px(0.25, 0.4); assert.notDeepEqual(a, b, `fausses couleurs ${a} → ${b}`);
            const fr = await p.evaluate(() => { const f = window.LCNDA_EXT.montageGrade.frame(); return f ? [...f.getContext('2d').getImageData(Math.floor(f.width * 0.25), Math.floor(f.height * 0.4), 1, 1).data].slice(0, 3) : null; });
            assert.deepEqual(fr, a, 'forme d’onde, vectorscope, pipette et références lisent l’image sans les fausses couleurs');
            await p.check('dialog[open] [data-etp-pref][value="illegal"]'); await p.check('dialog[open] [data-etp-pref][value="zebra"]');
            await p.evaluate(() => document.querySelector('dialog[open] [data-etp-do="vscope"]').click()); await p.waitForTimeout(400);
            await p.check('dialog[open] [data-etp-pref][value=""]'); await p.click('dialog[open] [data-etp-x2]');
            assert.deepEqual(await px(0.25, 0.4), a, 'revenu');
            assert.ok(await p.evaluate(() => !!document.querySelector('.h-mt-scope'))); await p.evaluate(() => document.querySelector('[data-mt-scopex]')?.click());
        });
        await t('3 🖥️ deuxième écran : une fenêtre qui recopie l’aperçu', async () => {
            const [pop] = await Promise.all([p.waitForEvent('popup'), cmd('grade:screen')]);
            await p.evaluate(m => eval(m).eng.redraw(), mt); await p.waitForTimeout(200);
            const info = await pop.evaluate(() => { const c = document.querySelector('canvas'); const d = c.getContext('2d').getImageData(Math.floor(c.width * 0.25), Math.floor(c.height / 2), 1, 1).data; return { w: c.width, r: d[0], b: d[2], btn: !!document.querySelector('button') }; });
            assert.ok(info.w > 100 && info.r > 150 && info.b < 100 && info.btn, JSON.stringify(info)); await pop.close();
        });
        await t('6 🧱 étapes : ajouter, régler, éteindre, changer l’ordre (dans le panneau)', async () => {
            await set(X => { X.select('v1', 'va'); }); await cmd('grade:nodes'); await p.waitForSelector('[data-etp-sec="nodes"] .etp-node');
            const a = await px(0.25, 0.5);
            await p.evaluate(() => { const r = document.querySelector('[data-etp-sec="nodes"] [data-etp-k="n.exp"]'); r.value = '-2'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
            await p.waitForTimeout(200); const b = await px(0.25, 0.5); assert.ok(b[0] < a[0] - 60, `plus sombre ${a} → ${b}`);
            await p.click('[data-etp-do="add"]'); await until(m => eval(m).P.v1[0].grade.nodes.length === 2, mt);
            await p.waitForSelector('.etp-nodes li:nth-child(2) [data-etp-do^="up:"]', { state: 'attached' }); await p.waitForTimeout(400);
            await p.$eval('.etp-nodes li:nth-child(2) [data-etp-do^="up:"]', b => b.click()); await p.waitForTimeout(150); // à la souris, ⠿ remplace ↑ ↓ (gardées pour le doigt et le clavier)
            assert.equal(await p.evaluate(m => eval(m).P.v1[0].grade.nodes[1].exp, mt), -2, 'ordre changé');
            await p.uncheck('.etp-nodes li:nth-child(2) [data-etp-k^="non."]'); await p.waitForTimeout(200); const c = await px(0.25, 0.5); assert.ok(Math.abs(c[0] - a[0]) < 25, `éteinte ${a} / ${c}`);
            await set(X => { delete X.P.v1[0].grade; });
        });
        await t('4 🎯 une seule couleur : le bleu change, le rouge reste ; sélection en noir et blanc', async () => {
            await set(X => { X.P.v1[0].grade = { nodes: [{ id: 'q', name: 'Ciel', sat: 0, q: { on: true, h: 240, s: 1, l: 0.5, ht: 25, st: 0.5, lt: 0.4, soft: 0.2 } }] }; X.select('v1', 'va'); });
            const R = await px(0.25, 0.5), B = await px(0.75, 0.5); assert.ok(R[0] > 180 && R[1] < 70, `rouge gardé ${R}`); assert.ok(Math.abs(B[0] - B[2]) < 40, `bleu devenu gris ${B}`);
            await cmd('grade:qual'); await p.waitForTimeout(300); await p.evaluate(() => { const s = document.querySelector('[data-etp-sec="nodes"]'); if (s) s.open = true; }); await p.waitForTimeout(150); await p.evaluate(() => { const d = document.querySelectorAll('[data-etp-sec="nodes"] .etp-node > details')[1]; if (d) d.open = true; });
            await p.click('label.ui-toggle:has([data-etp-k="q.view"])'); await until(() => document.querySelector('[data-etp-k="q.view"]')?.checked); await p.waitForTimeout(200); const m1 = await px(0.75, 0.5), m0 = await px(0.25, 0.5);
            assert.ok(m1[0] > 200 && m1[1] > 200 && m0[0] < 40 && m0[1] < 40, `sélection ${m0} / ${m1}`); await p.click('label.ui-toggle:has([data-etp-k="q.view"])'); await until(() => !document.querySelector('[data-etp-k="q.view"]')?.checked);
            assert.ok(await p.$('[data-etp-do="qpick"]')); assert.ok(await p.$('[data-etp-sec="nodes"] [data-etp-k="q.skin"]'));
        });
        await t('5 〰️ courbe teinte → saturation : double-clic ajoute un point', async () => {
            await set(X => { X.P.v1[0].grade = { nodes: [{ id: 'h', name: 'Teintes' }] }; X.select('v1', 'va'); });
            await cmd('grade:huec'); await p.waitForTimeout(300); await p.evaluate(() => { const s = document.querySelector('[data-etp-sec="nodes"]'); if (s) s.open = true; const d = document.querySelectorAll('[data-etp-sec="nodes"] .etp-node > details')[2]; if (d) d.open = true; });
            await p.check('[data-etp-hcm][value="hs"]'); await p.waitForSelector('[data-etp-hc="hs"]');
            const box = await p.locator('[data-etp-hc="hs"]').boundingBox(); await p.mouse.dblclick(box.x + box.width * (6 / 372), box.y + box.height * 0.9);
            await until(m => (eval(m).P.v1[0].grade?.nodes?.[0]?.hs || []).length === 1, mt);
            await set(X => { X.P.v1[0].grade.nodes[0].hs = [[0, 0], [240, 1]]; }); const R = await px(0.25, 0.5); assert.ok(Math.abs(R[0] - R[1]) < 40, `rouge désaturé ${R}`);
            await set(X => { delete X.P.v1[0].grade; });
        });
        await t('7 📷 LOG : courbe générique et LUT d’entrée importée (rangée avec les LUT du projet)', async () => {
            await set(X => { X.P.v1[0].s = 1; X.select('v1', 'va'); }); await p.waitForTimeout(250); const a = await px();
            await set(X => { X.P.v1[0].grade = { inp: { mode: 'log', exp: 0, con: 0 } }; }); const b = await px(); assert.ok(Math.abs(b[0] - a[0]) > 5, `LOG ${a} → ${b}`);
            await p.evaluate(() => { const s = document.querySelector('[data-etp-sec="log"]'); if (s) s.open = true; });
            await p.setInputFiles('[data-etp-cube]', { name: 'appareil.cube', mimeType: 'text/plain', buffer: Buffer.from(V3.sampleCube(9)) });
            await until(m => eval(m).P.v1[0].grade?.inp?.mode === 'cube' && eval(m).P.luts?.length === 1, mt);
            const c = await px(); assert.ok(c[2] < c[0], `LUT d’entrée posée ${c}`);
            await set(X => { delete X.P.v1[0].grade; X.P.v1[0].s = 0; });
        });
        await t('8 🎞️ raviver : la correction automatique remet un gris fané au neutre', async () => {
            await set(X => { X.P.v1[0].s = 1; X.P.v1[0].pc = { wb: { r: 1.3, g: 1, b: 0.7 } }; X.select('v1', 'va'); }); await p.waitForTimeout(250);
            await set(X => { X.P.v1[0].grade = { fade: { on: true, lo: [0, 0, 0], hi: [1, 1, 1], gam: [0.7, 1, 1.4] } }; }); const f = await px(); assert.ok(f[0] - f[2] > 30, `fané ${f}`);
            await set(X => { delete X.P.v1[0].grade; delete X.P.v1[0].pc; });
            await p.evaluate(() => { const s = document.querySelector('[data-etp-sec="fade"]'); if (s) s.open = true; }); await p.click('[data-etp-do="fadeauto"]');
            await until(m => !!eval(m).P.v1[0].grade?.fade, mt); const g = await p.evaluate(m => eval(m).P.v1[0].grade.fade, mt); assert.equal(g.on, true); assert.ok(await p.$('[data-etp-k="fade.amt"]'));
            await set(X => { delete X.P.v1[0].grade; X.P.v1[0].s = 0; });
        });
        await t('9 🌫️ rendu film : tirage noir et blanc, grain, halo', async () => {
            await set(X => { X.P.v1[0].grade = { film: { look: 'silver', iso: 800, hal: 0.6, bloom: 0.5 } }; X.select('v1', 'va'); });
            const R = await px(0.25, 0.5); assert.ok(Math.abs(R[0] - R[2]) < 40, `noir et blanc ${R}`);
            assert.ok(await p.$('[data-etp-sec="film"] [data-etp-k="film.iso"]')); await set(X => { delete X.P.v1[0].grade; });
        });
        await t('10 📋 copier / coller, versions A / B, images de référence côte à côte', async () => {
            await set(X => { X.P.v1[0].grade = { nodes: [{ id: 'a', name: 'Chaud', temp: 0.8 }] }; X.select('v1', 'va'); });
            await cmd('grade:copy'); await set(X => { X.select('v1', 'vb'); }); await cmd('grade:paste');
            await until(m => eval(m).P.v1[1].grade?.nodes?.[0]?.temp === 0.8, mt);
            await p.evaluate(() => { const s = document.querySelector('[data-etp-sec="keep"]'); if (s) s.open = true; });
            await p.click('[data-etp-do="ver:B"]'); await until(m => eval(m).P.v1[1].gradeVer === 'B' && !eval(m).P.v1[1].grade, mt);
            await p.click('[data-etp-do="ver:A"]'); await until(m => eval(m).P.v1[1].grade?.nodes?.[0]?.temp === 0.8, mt);
            await p.click('[data-etp-do="still"]'); await until(m => eval(m).P.gradeStills?.length === 1, mt);
            await cmd('grade:gallery'); await p.waitForSelector('dialog[open] [data-etp-cmpc]'); await p.check('dialog[open] [data-etp-cmp][value="wipe"]');
            assert.ok(await p.evaluate(() => document.querySelector('dialog[open] [data-etp-cmpc]').width === 960)); await closeTop();
        });
        await t('11 💾 LUT .cube : le fichier se relit (montage et retouche photo)', async () => {
            await set(X => { X.select('v1', 'va'); X.P.v1[0].grade = { nodes: [{ id: 'a', exp: 0.5 }, { id: 'b', exp: 1, mask: 'pm' }], film: { iso: 400 } }; });
            await cmd('grade:lut'); await p.waitForSelector('dialog[open] [data-etp-lutgo]');
            assert.equal(await p.evaluate(() => document.querySelectorAll('dialog[open] .etp-warn').length), 2, 'masque et grain signalés');
            const [dl] = await Promise.all([p.waitForEvent('download'), p.click('dialog[open] [data-etp-lutgo]')]);
            const txt = fs.readFileSync(await dl.path(), 'utf8'), L = V3.parseCube(txt); assert.equal(L.size, 33); assert.match(dl.suggestedFilename(), /\.cube$/);
            const mid = L.data[(16 * 33 * 33 + 16 * 33 + 16) * 3]; assert.ok(mid > 0.6, `+0,5 diaph : ${mid}`);
            assert.ok(await p.evaluate(t => { try { window.LCNDA_EXT.v3aEngine.parseCube(t); return true; } catch (_) { return false; } }, txt), 'le lecteur de l’app le lit');
            await set(X => { delete X.P.v1[0].grade; });
        });
        await t('12 🔬 haute précision : carte graphique ou repli, même image à peu près', async () => {
            await set(X => { X.P.v1[0].grade = { nodes: [{ id: 'a', exp: 0.6, con: 0.2 }] }; }); const a = await px(0.25, 0.5);
            await cmd('grade:hp'); await p.evaluate(m => eval(m).eng.redraw(), mt); const b = await px(0.25, 0.5);
            const gl = await p.evaluate(() => window.LCNDA_EXT.montageGrade.glOk()); console.log('   ', gl ? 'WebGL 2 : calcul sur la carte graphique' : 'pas de WebGL 2 : calcul en virgule sur le processeur');
            assert.ok(Math.abs(a[0] - b[0]) < 12 && Math.abs(a[2] - b[2]) < 12, `${a} ≈ ${b}`); assert.equal(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-etalonnage-pro')).hp), true);
            await cmd('grade:hp'); await set(X => { delete X.P.v1[0].grade; });
        });
        await t('le projet garde l’étalonnage et les images de référence (enregistré puis relu)', async () => {
            await set(X => { X.P.v1[0].grade = { nodes: [{ id: 'a', name: 'Équilibre', exp: 0.3 }] }; });
            const P2 = await p.evaluate(([m, g]) => { const P = JSON.parse(JSON.stringify(eval(m).P)); const Q = { v1: [], v2: [] }; Q.v1 = P.v1; window.LCNDA_EXT.montageGrade.clean(Q, P); return { v: Q.v1[0].grade, s: (Q.gradeStills || []).length }; }, [mt, G]);
            assert.equal(P2.v.nodes[0].name, 'Équilibre'); assert.equal(P2.s, 1);
        });
        await t('390 px, thème sombre : le panneau et les fenêtres ne débordent pas', async () => {
            await p.setViewportSize({ width: 390, height: 844 });
            assert.equal(await p.evaluate(() => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : '')), 'dark');
            for (const k of ['grade:aids', 'grade:gallery', 'grade:lut']) {
                await cmd(k); await p.waitForTimeout(250);
                const o = await p.evaluate(s => { const d = eval(s); return { own: !d.__montage, w: d.scrollWidth, c: d.clientWidth, r: d.getBoundingClientRect().right, doc: document.documentElement.scrollWidth }; }, top);
                assert.ok(o.own && o.w <= o.c + 1 && o.r <= 391 && o.doc <= 391, `${k} : ${JSON.stringify(o)}`); await closeTop();
            }
            await p.setViewportSize({ width: 1500, height: 1000 });
        });
        await t('aucune erreur JS, aucune règle CSP enfreinte', async () => { assert.deepEqual(errors, []); assert.deepEqual(csp, []); });
    } catch (e) { failed++; console.error('✗ préparation', e && e.stack || e); }
    finally { try { await browser?.close(); } catch (_) {} try { proc?.kill(); } catch (_) {} fs.rmSync(tmp, { recursive: true, force: true }); }
    finish();
})();
function finish() { console.log(`${failed ? '✗' : '✓'} étalonnage pro : ${count} vérifications${failed ? `, ${failed} en échec` : ''}`); process.exit(failed ? 1 : 0); }
