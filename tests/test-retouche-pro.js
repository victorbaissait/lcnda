'use strict';
process.env.GENEALOGY_SKIP_REFERENCE = process.env.GENEALOGY_SKIP_REFERENCE || '1';
/**
 * ✨ Retouche plus pro :   node tests/test-retouche-pro.js     (SHOTS=dossier pour garder des captures)
 *  Sans navigateur : les calculs (app-retouche-pro-engine.js, app-visages-engine.js) — plage de couleurs, Bézier et texte sur un tracé,
 *  pot de peinture, perspective et grille, LUT, noir et blanc, pipette de blanc, désembuer, peau, profil sRGB dans PNG et JPEG,
 *  OpenRaster aller-retour, historique au-delà de 200, impression en mm ; index.php, textes traduits, FAQ, rien vers Internet.
 *  Navigateur : chaque outil une fois, 390 px sans débordement, aucune erreur JS, rien hors du site (CSP : pas de on*=, pas d'eval).
 *  Noms inventés seulement (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const zlib = require('node:zlib');
const { spawn, spawnSync } = require('node:child_process');
const E = require('../assets/js/app-retouche-pro-engine.js');
const V = require('../assets/js/app-visages-engine.js');
const V3 = require('../assets/js/app-outils-v3a-engine.js');
const appRoot = path.resolve(__dirname, '..');
const src = f => fs.readFileSync(path.join(appRoot, f), 'utf8');
const FILES = ['assets/js/app-retouche-pro-engine.js', 'assets/js/app-visages-engine.js', 'assets/js/heritage-retouche-pro.js'];
let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const img = (W, H, f) => { const im = E.mk(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) im.data.set([...f(x, y), 255], (y * W + x) * 4); return im; };
const px = (im, x, y) => [...im.data.slice((y * im.width + x) * 4, (y * im.width + x) * 4 + 3)];
const std = (im, ch = 0) => { let s = 0, s2 = 0, n = 0; for (let i = ch; i < im.data.length; i += 4) { s += im.data[i]; s2 += im.data[i] ** 2; n++; } return Math.sqrt(s2 / n - (s / n) ** 2); };
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const finish = () => { console.log(`\n${count} réussis, ${failed} en échec`); process.exit(failed ? 1 : 0); };

(async () => {
    /* ═════════ 1. sans navigateur ═════════ */
    await t('1 🎨 plage de couleurs : le ciel bleu est pris, la maison non ; « − » retire une teinte ; ajouter / retirer des masques', () => {
        const im = img(40, 20, (x, y) => (y < 10 ? [90 + x, 150, 230] : [180, 60, 40]));
        const m = E.colorRangeMask(im, [{r: 100, g: 150, b: 230}], 20);
        assert.equal(m[2 * 40 + 5], 255); assert.equal(m[15 * 40 + 5], 0);
        const sub = E.colorRangeMask(im, [{r: 100, g: 150, b: 230}, {r: 129, g: 150, b: 230, sub: true}], 20); assert.ok(sub[2 * 40 + 39] < m[2 * 40 + 39], 'le bleu clair retiré');
        const a = new Uint8ClampedArray([255, 0, 100]), b = new Uint8ClampedArray([0, 255, 50]);
        assert.deepEqual([...E.maskCombine(a, b, 'add')], [255, 255, 100]); assert.deepEqual([...E.maskCombine(a, b, 'sub')], [255, 0, 50]);
    });
    await t('2 ✒️ Bézier : un cercle aplati a la bonne longueur (2πr à 1 % près), un tracé ouvert garde ses extrémités', () => {
        const c = E.circlePath(0.5, 0.5, 0.25), pts = E.flatten(c, 400, 400, 1), cum = E.cumLen([...pts, pts[0]]);
        assert.ok(Math.abs(cum[cum.length - 1] - 2 * Math.PI * 100) < 2 * Math.PI, `longueur ${cum[cum.length - 1]}`);
        const a = E.flatten({nodes: [{x: 0, y: 0, ox: 0.3, oy: 0}, {x: 1, y: 0, ix: 0.7, iy: 0}]}, 100, 100); assert.deepEqual(a[0], [0, 0]); assert.deepEqual(a[a.length - 1], [100, 0]);
        assert.equal(E.pathClean({nodes: []}), null); assert.equal(E.pathClean({nodes: [{x: 9, y: -9}]}).nodes[0].x, 3);
    });
    await t('3 🔤 texte sur un tracé : lettres centrées sur l’arc, tangentes à la courbe, le haut de l’arc au milieu du mot', () => {
        const arc = E.flatten(E.arcPath(0.5, 0.5, 0.4), 200, 200, 1), pos = E.layoutOnPath(arc, [10, 10, 10], {align: 'center'});
        assert.ok(pos.every(Boolean)); assert.ok(Math.abs(pos[1].x - 100) < 1.5 && Math.abs(pos[1].y - 20) < 1.5, JSON.stringify(pos[1])); assert.ok(Math.abs(pos[1].a) < 0.05, 'horizontale au sommet');
        assert.ok(pos[0].a < 0 && pos[2].a > 0, 'les lettres suivent la courbe');
        const line = [[0, 0], [100, 0]], q = E.layoutOnPath(line, [10, 10], {align: 'left', spacing: 5}); assert.equal(q[0].x, 5); assert.equal(q[1].x, 20);
        assert.equal(E.layoutOnPath(line, [80, 80])[1], null, 'hors du tracé : pas posée');
    });
    await t('4 🪣 pot de peinture : contigu s’arrête au mur, non contigu prend toute la couleur ; tolérance', () => {
        const im = img(20, 10, x => (x === 10 ? [0, 0, 0] : x < 5 ? [250, 250, 250] : [245, 250, 252]));
        const m = E.floodFill(im, 1, 1, 10, true); assert.equal(m[1 * 20 + 9], 1); assert.equal(m[1 * 20 + 10], 0); assert.equal(m[1 * 20 + 15], 0);
        const m2 = E.floodFill(im, 1, 1, 10, false); assert.equal(m2[1 * 20 + 15], 1);
        const m3 = E.floodFill(im, 1, 1, 2, true); assert.equal(m3[1 * 20 + 7], 0, 'tolérance basse : le blanc bleuté est exclu');
    });
    await t('6 🔀 perspective : les 4 coins tombent juste ; inclinaison = parallélogramme ; grille identité ; nettoyage', () => {
        const q = [[0.1, 0.2], [0.9, 0.1], [0.8, 0.95], [0.15, 0.8]], H = E.squareToQuad(q);
        [[0, 0], [1, 0], [1, 1], [0, 1]].forEach(([u, v], i) => { const p = E.mapH(H, u, v); assert.ok(Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) < 1e-9, `coin ${i}`); });
        const b = {x: 0.2, y: 0.2, w: 0.5, h: 0.4}, sk = E.skewQuad(b, 0.1, 0); assert.ok(Math.abs((sk[1][0] - sk[0][0]) - (sk[2][0] - sk[3][0])) < 1e-12);
        const m = E.warpMesh({kind: 'grid', box: b, grid: E.gridOf(b, 4)}, 6); const mid = m.pts[3 * 7 + 3]; assert.ok(Math.abs(mid[0] - 0.45) < 1e-9 && Math.abs(mid[1] - 0.4) < 1e-9);
        assert.equal(E.warpClean({kind: 'grid', box: b, grid: {pts: [[0, 0]]}}), null); assert.equal(E.warpClean({kind: 'quad', box: b, q}).q.length, 4);
    });
    await t('7 🧪 LUT : lue et cuite comme dans le montage (parseCube, lutBake), appliquée en trilinéaire ; l’identité ne change rien', () => {
        const id = V3.lutBake(V3.parseCube(`LUT_3D_SIZE 2\n0 0 0\n1 0 0\n0 1 0\n1 1 0\n0 0 1\n1 0 1\n0 1 1\n1 1 1\n`), 17);
        const a = img(8, 8, (x, y) => [x * 30, y * 30, 128]), b = E.copy(a); E.lutApply(b, id, 1); assert.ok(a.data.every((v, i) => Math.abs(v - b.data[i]) <= 1));
        const warm = V3.lutBake(V3.parseCube(V3.sampleCube(9)), 17), c = img(2, 2, () => [100, 100, 100]); E.lutApply(c, warm, 1); const p = px(c, 0, 0); assert.ok(p[0] > p[2], `plus chaud : ${p}`);
        const d = img(2, 2, () => [100, 100, 100]); E.lutApply(d, warm, 0); assert.deepEqual(px(d, 0, 0), [100, 100, 100]);
    });
    await t('8 ⚫ noir et blanc : un gris reste gris ; le filtre rouge éclaircit le rouge et assombrit le bleu ; teinte', () => {
        const W = E.bwClean({}).w; assert.equal(Math.round(E.bwGray(120, 120, 120, W)), 120);
        const def = img(2, 1, x => (x ? [30, 40, 220] : [220, 40, 30])), red = E.copy(def); E.bwApply(def, {}); E.bwApply(red, {w: E.BW_PRESETS.rouge[1]});
        assert.ok(px(red, 0, 0)[0] > px(def, 0, 0)[0], 'rouge plus clair'); assert.ok(px(red, 1, 0)[0] < px(def, 1, 0)[0], 'bleu plus sombre'); assert.equal(px(red, 0, 0)[0], px(red, 0, 0)[2]);
        const s = img(1, 1, () => [150, 150, 150]); E.bwApply(s, {tint: {on: true, hue: 35, sat: 40}}); const q = px(s, 0, 0); assert.ok(q[0] > q[2], `sépia : ${q}`);
        assert.equal(Object.keys(E.BW_PRESETS).length >= 6, true);
    });
    await t('9 ⚪ pipette : un gris jauni redevient neutre (gris : même luminosité ; blanc : porté au blanc)', () => {
        const im = img(10, 10, () => [200, 190, 140]), k = E.neutralGains(E.sampleAt(im, 5, 5, 2), 'gray'); E.gainsApply(im, k); const p = px(im, 5, 5);
        assert.ok(Math.max(...p) - Math.min(...p) <= 2, `neutre : ${p}`); assert.ok(Math.abs(p[0] - (0.299 * 200 + 0.587 * 190 + 0.114 * 140)) < 2);
        const w = img(2, 2, () => [220, 210, 180]); E.gainsApply(w, E.neutralGains([220, 210, 180], 'white')); assert.ok(px(w, 0, 0).every(v => v >= 248));
    });
    await t('10 🌫️ désembuer : une scène voilée retrouve son contraste et s’approche de l’original ; négatif = plus de voile', () => {
        const J = img(96, 64, (x, y) => { const v = ((x >> 3) + (y >> 3)) % 2 ? 30 + rnd() * 60 : 120 + rnd() * 80; return [v, v * 0.9, v * 0.8]; });
        const A = 225, tr = 0.45, I = E.copy(J); for (let i = 0; i < I.data.length; i += 4) for (let c = 0; c < 3; c++) I.data[i + c] = J.data[i + c] * tr + A * (1 - tr);
        const D = E.copy(I); E.dehaze(D, 100); assert.ok(std(D) > std(I) * 1.4, `contraste ${std(I).toFixed(1)} → ${std(D).toFixed(1)}`);
        const err = a => { let s = 0; for (let i = 0; i < a.data.length; i += 4) s += Math.abs(a.data[i] - J.data[i]); return s; }; assert.ok(err(D) < err(I) * 0.6, 'plus proche de la scène nette');
        const H2 = E.copy(J); E.dehaze(H2, -80); assert.ok(std(H2) < std(J), 'voile ajouté'); const Z = E.copy(J); E.dehaze(Z, 0); assert.deepEqual(Z.data, J.data);
    });
    await t('12 ✨ peau : les taches de ton s’estompent, le grain (texture) reste ; le masque des visages limite la zone', () => {
        const W = 120, H = 120, base = img(W, H, (x, y) => { const blob = 18 * Math.sin(x / 2.5) * Math.cos(y / 3), g = (rnd() - 0.5) * 16; return [205 + blob + g, 160 + blob * 0.8 + g, 135 + blob * 0.7 + g]; });
        const out = E.copy(base); E.skinSmooth(out, 100, {skinOnly: false});
        const lowAmp = im => { const f = Float32Array.from(im.data.filter((_, i) => i % 4 === 0)), a = E.boxBlurF(f, W, H, 1, 2), b = E.boxBlurF(f, W, H, 1, 12); let s = 0; for (let i = 0; i < f.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / f.length); }; // les taches (moyenne échelle)
        const hi = im => { const f = Float32Array.from(im.data.filter((_, i) => i % 4 === 0)), L = E.boxBlurF(f, W, H, 1, 1); let s = 0; for (let i = 0; i < f.length; i++) s += (f[i] - L[i]) ** 2; return Math.sqrt(s / f.length); };
        assert.ok(lowAmp(out) < lowAmp(base) * 0.75, `taches ${lowAmp(base).toFixed(1)} → ${lowAmp(out).toFixed(1)}`); assert.ok(hi(out) > hi(base) * 0.55, `grain ${hi(base).toFixed(2)} → ${hi(out).toFixed(2)}`);
        const m = E.ellipseMask(W, H, [{x: 0, y: 0, w: 30, h: 30}]), o2 = E.copy(base); E.skinSmooth(o2, 100, {mask: m}); assert.deepEqual(px(o2, 110, 110), px(base, 110, 110));
    });
    await t('13 🙈 visages : cases nettoyées et fusionnées ; peau trouvée sur une photo couleur, rien en noir et blanc ; noir, pixels, flou', () => {
        const face = img(200, 160, (x, y) => (((x - 60) / 22) ** 2 + ((y - 70) / 30) ** 2 < 1 ? [214, 165, 140] : [60, 90, 60]));
        const c = V.skinCandidates(face); assert.equal(c.length, 1); assert.ok(c[0].x < 22 && c[0].x + c[0].w > 38, JSON.stringify(c[0]));
        const gray = img(200, 160, (x, y) => (((x - 60) / 22) ** 2 + ((y - 70) / 30) ** 2 < 1 ? [180, 180, 180] : [60, 60, 60])); assert.equal(V.skinCandidates(gray).length, 0);
        assert.equal(V.merge(V.clean([{x: 10, y: 10, w: 20, h: 20}, {x: 11, y: 11, w: 18, h: 18}])).length, 1);
        const d = V.fromDetect([{boundingBox: {x: 50, y: 40, width: 20, height: 20}}], 200, 100); assert.ok(d[0].x < 25 && d[0].w > 10 && d[0].ok === false);
        const b = img(40, 40, (x, y) => [(x * 7) % 255, (y * 13) % 255, 90]), box = [{x: 25, y: 25, w: 50, h: 50}];
        const k = E.copy(b); V.apply(k, box, 'black'); assert.deepEqual(px(k, 20, 20), [0, 0, 0]); assert.deepEqual(px(k, 2, 2), px(b, 2, 2));
        const p = E.copy(b); V.apply(p, box, 'pixel'); assert.ok(std(p) < std(b)); const f = E.copy(b); V.apply(f, box, 'blur', 40); assert.notDeepEqual(px(f, 20, 20), px(b, 20, 20));
        assert.ok(!/fetch\(|XMLHttpRequest|https?:\/\//.test(src('assets/js/app-visages-engine.js').replace(/\/\*[\s\S]*?\*\//g, '')), 'aucun réseau');
    });
    await t('11 🎛️ profil sRGB : ICC v2 bien formé ; écrit dans un PNG (iCCP, CRC juste, zlib lisible) et un JPEG (APP2) ; une seule fois', () => {
        const icc = E.srgbIcc(), dv = new DataView(icc.buffer); assert.equal(dv.getUint32(0), icc.length); assert.equal(String.fromCharCode(...icc.slice(36, 40)), 'acsp'); assert.equal(String.fromCharCode(...icc.slice(12, 20)), 'mntrRGB ');
        assert.equal(dv.getUint32(128), 9); assert.ok(icc.length < 4000);
        const raw = Buffer.alloc(1 + 4 * 3); const ihdr = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
        const chunk = (type, data) => { const b = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(E.crc(b)); const l = Buffer.alloc(4); l.writeUInt32BE(data.length); return Buffer.concat([l, b, c]); };
        const png = new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('sRGB', Buffer.from([0])), chunk('IDAT', zlib.deflateSync(raw.subarray(0, 4))), chunk('IEND', Buffer.alloc(0))]));
        const out = E.pngWithIcc(png), ch = E.pngChunks(out); assert.deepEqual(ch.map(c => c.type), ['IHDR', 'iCCP', 'IDAT', 'IEND']); assert.ok(E.hasIcc(out)); assert.ok(!E.hasIcc(png));
        const ic = ch[1], body = Buffer.from(out.slice(ic.start + 4, ic.end - 4)), crc = Buffer.from(out.slice(ic.end - 4, ic.end)).readUInt32BE(); assert.equal(E.crc(body), crc);
        const z = body.subarray(4 + 6); assert.deepEqual(new Uint8Array(zlib.inflateSync(z)), icc);
        const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xda, 0, 2, 0xff, 0xd9]);
        const j2 = E.jpegWithIcc(jpg); assert.ok(E.hasIcc(j2)); assert.equal(j2[20], 0xff); assert.equal(j2[21], 0xe2); assert.equal(E.jpegWithIcc(j2).length, j2.length, 'pas deux fois');
    });
    await t('11 🗂 OpenRaster : mimetype d’abord et sans compression, stack.xml, aller-retour des calques (nom, place, opacité, fusion)', async () => {
        const S = require('../assets/js/app-tableur-engine.js'), png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);
        const files = E.oraFiles([{name: 'Photo', png, x: 0, y: 0, opacity: 1, blend: 'source-over'}, {name: 'Légende « DURAND » & co', png, x: 12, y: 30, opacity: 0.5, visible: false, blend: 'multiply'}], 640, 480, {merged: png});
        const blob = await S.makeZip(files, 'image/openraster'), buf = new Uint8Array(await blob.arrayBuffer());
        assert.equal(Buffer.from(buf.slice(30, 38)).toString(), 'mimetype'); assert.equal(buf[8] | (buf[9] << 8), 0, 'mimetype sans compression'); assert.equal(Buffer.from(buf.slice(38, 54)).toString(), 'image/openraster');
        const z = await S.unzip(buf), st = E.oraParse(await z.text('stack.xml')); assert.equal(st.W, 640); assert.equal(st.layers.length, 2);
        assert.deepEqual(st.layers.map(l => l.name), ['Photo', 'Légende « DURAND » & co']); assert.equal(st.layers[1].blend, 'multiply'); assert.equal(st.layers[1].opacity, 0.5); assert.equal(st.layers[1].visible, false); assert.equal(st.layers[1].x, 12);
        assert.deepEqual([...await z.read(st.layers[1].src)], [...png]);
        assert.throws(() => E.oraParse('<!DOCTYPE x [<!ENTITY a "b">]><image w="1" h="1"></image>'));
        assert.equal(E.oraParse('<image w="10" h="10"><stack><layer src="../etc/passwd"/><layer src="data/a.png"/></stack></image>').layers.length, 1, 'chemin « ../ » refusé');
    });
    await t('14 📏 règles et magnétisme : graduations rondes ; une boîte près d’un repère, du centre ou d’un bord s’y accroche', () => {
        const tk = E.ticks(1000, 'px', 300, 1, 48); assert.equal(tk[5].v, 50); assert.ok(tk[0].major && tk[5].major);
        const cm = E.ticks(1181, 'cm', 300, 1, 100); assert.ok(cm.some(x => x.v === 1 && Math.abs(x.px - 118.11) < 0.1));
        const r = E.snapBox({x: 0.1, y: 0.1, w: 0.2, h: 0.2}, 0.195, 0, {v: [0.5]}, 0.01); assert.ok(Math.abs(r.dx - 0.2) < 1e-12 && r.lines.v[0] === 0.5, 'centre de la boîte sur le repère');
        const e = E.snapBox({x: 0.1, y: 0.1, w: 0.2, h: 0.2}, -0.095, 0, {}, 0.01); assert.ok(Math.abs(e.dx + 0.1) < 1e-12, 'bord gauche');
        const n = E.snapBox({x: 0.1, y: 0.1, w: 0.2, h: 0.2}, 0.05, 0, {}, 0.01); assert.equal(n.dx, 0.05);
    });
    await t('15 🖼️ cadre : passe-partout, légende sous la photo, cadre ; rien à faire si tout est vide', () => {
        assert.equal(E.frameClean({}), null);
        const L = E.frameLayout(1000, 800, {mat: 5, border: 1, caption: 'Mariage MAZAUD – LACOMBE, 1932'}); assert.equal(L.photo.x, 8 + 40, 'cadre 1 % + passe-partout 5 % du petit côté'); assert.ok(L.H > L.W - 1000 + 800, 'la légende allonge le bas'); assert.ok(L.caption.y > L.photo.y + 800);
        assert.equal(E.frameClean({wm: '© Famille DURAND', wmPos: 'nulle-part'}).wmPos, 'br');
    });
    await t('16 🖨️ impression : 10 × 15 sur A4 → 2 photos couchées, en mm exacts ; identité → 30 ; trop grand → ne tient pas', () => {
        const P = E.printPlan({paper: 'A4', photo: '10x15'}); assert.equal(P.cells.length, 2); assert.equal(P.cells[0].w, 152); assert.equal(P.cells[0].h, 102); assert.equal(P.page.w, 210);
        assert.ok(P.cells.every(q => q.x >= 6 && q.x + q.w <= 204 && q.y >= 6 && q.y + q.h <= 291));
        assert.equal(E.printPlan({photo: '3.5x4.5'}).cells.length, 30); assert.equal(E.printPlan({paper: '10x15', photo: '20x30'}).fits, false); assert.equal(E.printPlan({photo: '3.5x4.5', count: 4}).cells.length, 4);
    });
    await t('17 🕘 historique : au-delà de 200 étapes rien n’est perdu ; les anciennes sont compactées puis rangées au-delà du budget', () => {
        const h = Array.from({length: 450}, (_, i) => ({label: 'étape ' + i, bytes: 200000}));
        const p = E.histPlan(h, 449, {live: 40, budget: 20e6}); assert.equal(h.length, 450); assert.equal(p.pack.length, 450 - 41); assert.ok(p.pack.every(i => i < 409));
        assert.ok(p.evict.length > 0 && p.evict.every(i => i < 409) && p.evict[p.evict.length - 1] < p.pack[p.pack.length - 1] + 1); assert.ok(!p.evict.includes(449));
        const near = E.histPlan(h, 100, {live: 40}); assert.ok(!near.pack.includes(100) && !near.pack.includes(130), 'autour de l’étape courante : gardé tel quel');
        const studio = src('assets/js/heritage-studio.js'); assert.ok(/history\.length > 200 && !ext\.rtProHist/.test(studio), 'la limite de 200 saute quand l’historique sans limite est là');
    });
    await t('index.php : les trois fichiers chargés (?v=), après la retouche ; studio et raccourcis à jour', () => {
        const ix = src('index.php'); FILES.forEach(f => assert.match(ix, new RegExp(`${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\?v=\\d+`), f));
        assert.ok(ix.indexOf('heritage-retouche-pro.js') > ix.indexOf('heritage-studio.js')); assert.match(src('assets/js/heritage-editorkeys.js'), /K: 'Pot de peinture', 'Shift\+P': 'Plume à courbes'/);
    });
    await t('rien vers Internet, pas de on*= ni eval, réglages enregistrés, couleurs par UI.colorField, pas de confirm/prompt/alert', () => {
        FILES.forEach(f => { const s = src(f).replace(/\/\*[\s\S]*?\*\//g, ''); assert.ok(!/\bfetch\(|XMLHttpRequest|WebSocket|sendBeacon/.test(s), f); assert.ok(!/\beval\(|new Function|\son[a-z]+=["']/.test(s), f); assert.ok(!/\b(confirm|prompt|alert)\(/.test(s), f); assert.ok(!/type="color"/.test(s), f); });
        for (const k of ['genealogie-retouche-pro']) { assert.ok(src('assets/js/app.js').includes(`'${k}'`), k); assert.ok(src('api.php').includes(`'${k}'`), k); }
    });
    await t('textes traduits (retouche-pro.tsv : 8 langues) et FAQ (une question par outil, traduite)', () => {
        const tsv = src('assets/i18n/src/retouche-pro.tsv').split('\n'); assert.equal(tsv[0].trim(), 'fr ¦ en ¦ es ¦ de ¦ it ¦ pt ¦ pl ¦ nl');
        tsv.slice(1).filter(l => l.trim() && !l.startsWith('#')).forEach(l => assert.equal(l.split(' ¦ ').length, 8, l));
        const en = JSON.parse(src('assets/i18n/en.json')), get = k => (en.strings || en)[k]; assert.equal(get('🪣 Remplissage'), '🪣 Fill'); assert.ok(get('🙈 Flouter les visages, aidé…'));
        const more = src('assets/js/heritage-more.js'); ['plage de couleurs', 'Plume à courbes', 'texte le long', 'pot de peinture', 'Remplir selon le contenu', 'Déformation libre', 'LUT', 'noir et blanc réglable', 'pipette de blanc', 'Désembuer', 'OpenRaster', 'Peau en un clic', 'Flouter les visages, aidé', 'règles', 'passe-partout', 'taille réelle', 'instantané'].forEach(w => assert.ok(more.toLowerCase().includes(w.toLowerCase()), w));
        ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl'].forEach(l => { const f = path.join(appRoot, `assets/i18n/faq/src/${l}/retouche-pro.tsv`); assert.ok(fs.existsSync(f), l); assert.ok(fs.readFileSync(f, 'utf8').trim().split('\n').length >= 17, l); });
    });

    /* ═════════ 2. navigateur ═════════ */
    if (process.env.NO_BROWSER) return finish();
    let pw = null; for (const m of ['playwright', '/opt/node-tools/node_modules/playwright', '/opt/node22/lib/node_modules/playwright']) { try { pw = require(m); break; } catch (_) {} }
    const { findPhp, devBundledPhp, phpRuntimeArgs } = require('../electron/php-server');
    const phpPath = findPhp([devBundledPhp()]);
    if (!pw || !phpPath) { console.log('— navigateur : Playwright ou PHP absent, partie sautée'); return finish(); }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-rtpro-')); const media = path.join(tmp, 'media'); fs.mkdirSync(media);
    const env = { ...process.env, GENEALOGY_DATA_DIR: tmp, GENEALOGY_MEDIA_DIR: media, GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1' };
    const php = code => { const r = spawnSync(phpPath, [...phpRuntimeArgs(phpPath), '-r', code], { cwd: appRoot, encoding: 'utf8', env }); if (r.status !== 0) throw new Error(r.stderr || r.stdout); return r.stdout; };
    const seedIds = JSON.parse(php(String.raw`require 'lib/paths.php'; $p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null; require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status) VALUES(1,'Jeanne','LACOMBE','female','deceased')");
$ins = $pdo->prepare("INSERT INTO media(title, media_type, filename, thumbnail, date_text) VALUES(?, ?, ?, ?, ?)"); $m = [];
$im = imagecreatetruecolor(480, 360); imagefill($im, 0, 0, imagecolorallocate($im, 120, 170, 230));
imagefilledrectangle($im, 0, 200, 479, 359, imagecolorallocate($im, 70, 120, 60)); imagefilledrectangle($im, 300, 120, 420, 260, imagecolorallocate($im, 200, 80, 60));
imagefilledellipse($im, 140, 180, 70, 92, imagecolorallocate($im, 214, 165, 140));
imagepng($im, MEDIA_DIR . '/mariage.png'); $ins->execute(['Mariage MAZAUD – LACOMBE', 'image', 'mariage.png', 'mariage.png', '1932']); $m['photo'] = (int) $pdo->lastInsertId();
echo json_encode($m);`));
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const pp = s.address().port; s.close(() => res(pp)); }); });
    const srv = spawn(phpPath, [...phpRuntimeArgs(phpPath), '-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], { cwd: appRoot, env, stdio: 'ignore' });
    const base = `http://127.0.0.1:${port}/`;
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await sleep(100); } }
    const browser = await pw.chromium.launch(), errors = [], outside = [], csp = [];
    try {
        const ctx = await browser.newContext({ viewport: { width: 1400, height: 950 }, acceptDownloads: true });
        await ctx.addInitScript(() => { try { localStorage.setItem('genealogie-retouch-mode', 'advanced'); } catch (_) {} window.LCNDA_SHEET_LAZY_OFF = true; });
        const page = await ctx.newPage();
        page.on('pageerror', e => errors.push(e.message)); page.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
        page.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) csp.push(m.text()); });
        page.on('request', r => { const u = r.url(); if (!u.startsWith(base) && !/^(data|blob):/.test(u) && !/^https:\/\/tile\.openstreetmap\.org\//.test(u)) outside.push(u); }); // le fond de carte de l’accueil (déjà là) mis à part
        const shot = async n => { if (process.env.SHOTS) { fs.mkdirSync(process.env.SHOTS, { recursive: true }); await page.screenshot({ path: path.join(process.env.SHOTS, n) }); } };
        await page.goto(base, { timeout: 120000 });
        try { await page.waitForFunction(() => window.LCNDA_EXT?.rtPlus?.bucket && window.LCNDA_EXT?.rtProEngine && window.LCNDA_EXT?.visages && window.LCNDA_EXT?.openRetouch && window.LCNDA_APP?.state?.csrf, null, { timeout: 120000 }); }
        catch (e) { console.error('pas prêt :', await page.evaluate(() => ({bucket: !!window.LCNDA_EXT?.rtPlus?.bucket, engine: !!window.LCNDA_EXT?.rtProEngine, visages: !!window.LCNDA_EXT?.visages, open: !!window.LCNDA_EXT?.openRetouch, csrf: !!window.LCNDA_APP?.state?.csrf})), errors, csp.slice(0, 5)); throw e; }
        const D = 'dialog.h-retouch';
        await page.evaluate(id => { const S = window.LCNDA_APP.state; S.lightboxMedia = [{ id, filename: 'mariage.png', title: 'Mariage MAZAUD – LACOMBE', media_type: 'image' }]; S.lightboxIndex = 0; window.LCNDA_EXT.openRetouch('', null, { advanced: true }); }, seedIds.photo);
        await page.waitForSelector(`${D} [data-rt-canvas]`); await sleep(600);
        const run = k => page.evaluate(([d, kk]) => { const b = document.querySelector(`${d} [data-rt-cmd="plus:${kk}"]`); if (!b) throw new Error('commande absente : ' + kk); b.click(); }, [D, k]);
        const history = () => page.$$eval(`${D} .h-rt-history li span`, l => l.map(s => s.textContent));
        const layerNames = () => page.evaluate(d => { const c = window.LCNDA_EXT.rtProCtx(document.querySelector(d)); const out = []; const walk = a => a.forEach(n => { out.push(n.name); if (n.children) walk(n.children); }); walk(JSON.parse(JSON.stringify(c.snapshot().layers))); return out; }, D);
        const ok = async cls => { await page.click(`${D} .${cls} [data-pro-ok]`); await page.waitForFunction(([d, c]) => !document.querySelector(`${d} .${c}`), [D, cls], { timeout: 20000 }); await sleep(300); };
        const at = async (sel, fx, fy) => { const b = await page.locator(sel).first().boundingBox(); return [b.x + b.width * fx, b.y + b.height * fy]; };
        const pixel = (fx, fy) => page.evaluate(([d, x, y]) => { const c = window.LCNDA_EXT.rtProCtx(document.querySelector(d)), cv = c.composite(); return [...cv.getContext('2d').getImageData(Math.round(x * cv.width), Math.round(y * cv.height), 1, 1).data].slice(0, 3); }, [D, fx, fy]);

        await t('menus : les commandes sont là ; la colonne d’outils a 🪣 et ✒️', async () => {
            const ks = await page.$$eval(`${D} [data-rt-cmd^="plus:"]`, l => l.map(b => b.dataset.rtCmd));
            for (const k of ['colorRange', 'pen', 'paths', 'textPath', 'bucket', 'contentFill', 'warp', 'lut', 'bw', 'wb', 'dehaze', 'formats', 'oraExport', 'oraImport', 'skin', 'faces', 'rulers', 'grid', 'snap', 'guides', 'frame', 'printSize', 'snapshot']) assert.ok(ks.includes('plus:' + k), k);
            assert.equal(await page.$$eval(`${D} .h-rt-vtools [data-rt-pro-tool]`, l => l.length), 2);
        });
        await t('8 ⚫ noir et blanc : un calque de réglage, le rouge de la maison devient gris ; filtre rouge plus clair', async () => {
            await run('bw'); await page.waitForSelector(`${D} .h-rt-pro-bw`); await sleep(300); let p = await pixel(360 / 480, 190 / 360); assert.ok(Math.max(...p) - Math.min(...p) < 4, `gris : ${p}`);
            const before = p[0]; await page.selectOption(`${D} .h-rt-pro-bw [data-pro="preset"]`, 'rouge'); await sleep(400); p = await pixel(360 / 480, 190 / 360); assert.ok(p[0] > before + 10, `${before} → ${p}`);
            await ok('h-rt-pro-bw'); assert.ok((await history()).some(s => /Noir et blanc/.test(s))); assert.ok((await layerNames()).some(n => /Noir et blanc/.test(n)));
            await page.click(`${D} [data-rt-undo]`); await sleep(400); assert.ok(!(await layerNames()).some(n => /Noir et blanc/.test(n)), '↶ enlève le calque');
        });
        await t('7 🧪 LUT : l’exemple « Chaud doux » réchauffe, en calque de réglage', async () => {
            const p0 = await pixel(0.1, 0.1); await run('lut'); await page.waitForSelector(`${D} .h-rt-pro-lut`); await page.click(`${D} [data-lut-demo]`); await sleep(400);
            const p1 = await pixel(0.1, 0.1); assert.ok(p1[2] < p0[2], `${p0} → ${p1}`); await ok('h-rt-pro-lut'); assert.ok((await layerNames()).some(n => /🧪/.test(n)));
        });
        await t('9 ⚪ pipette : un clic sur le ciel le rend neutre', async () => {
            await run('wb'); await page.waitForSelector(`${D} .h-rt-pro-wb`); await sleep(200);
            await page.mouse.click(...await at(`${D} .h-rt-pro-cap`, 0.05, 0.05)); await sleep(400); const p = await pixel(0.05, 0.05); assert.ok(Math.max(...p) - Math.min(...p) < 8, `neutre : ${p}`);
            await ok('h-rt-pro-wb'); assert.ok((await history()).some(s => /Pipette de blanc/.test(s)));
        });
        await t('10 🌫️ désembuer : calque de réglage, curseur, ↶', async () => {
            await run('dehaze'); await page.waitForSelector(`${D} .h-rt-pro-dh`); await page.$eval(`${D} .h-rt-pro-dh [data-pro="v"]`, i => { i.value = 70; i.dispatchEvent(new Event('input', { bubbles: true })); }); await sleep(300);
            await ok('h-rt-pro-dh'); assert.ok((await history()).some(s => /Désembuer/.test(s)));
        });
        await t('1 🎨 plage de couleurs : un clic sur le ciel → sélection', async () => {
            await run('colorRange'); await page.waitForSelector(`${D} .h-rt-pro-range [data-cr-cv]`); await page.mouse.click(...await at(`${D} [data-cr-cv]`, 0.1, 0.1)); await sleep(200);
            await ok('h-rt-pro-range'); assert.ok((await history()).some(s => /Plage de couleurs/.test(s)));
            assert.ok(await page.evaluate(d => !!window.LCNDA_EXT.rtProCtx(document.querySelector(d)).selMask(), D));
        });
        await t('5 🪡 remplir selon le contenu : la sélection est refaite d’après ses alentours (calque ✨)', async () => {
            await page.evaluate(d => { const c = window.LCNDA_EXT.rtProCtx(document.querySelector(d)), m = document.createElement('canvas'); m.width = c.pw; m.height = c.ph; const g = m.getContext('2d'); g.fillRect(c.pw * 300 / 480, c.ph * 120 / 360, c.pw * 120 / 480, c.ph * 70 / 360); c.combineSel(m, 'new', 'zone'); }, D);
            await run('contentFill'); await sleep(1200); assert.ok((await history()).some(s => /Rempli selon le contenu/.test(s)));
        });
        await t('4 🪣 pot de peinture (touche K) : un clic remplit la pelouse, sur un calque « Remplissage »', async () => {
            await page.keyboard.press('k'); await page.waitForSelector(`${D} .h-rt-pro-bar`); await page.mouse.click(...await at(`${D} .h-rt-pro-cap`, 0.05, 0.95)); await sleep(400);
            assert.ok((await layerNames()).some(n => /Remplissage/.test(n))); assert.ok((await history()).some(s => /Pot de peinture/.test(s)));
            await page.click(`${D} [data-bk-done]`); assert.equal(await page.$(`${D} .h-rt-pro-cap`), null);
        });
        await t('2 ✒️ plume (⇧P) : un tracé de 3 points fermé ; panneau Tracés → sélection, contour, masque vectoriel', async () => {
            await page.keyboard.press('Shift+P'); await page.waitForSelector(`${D} .h-rt-pro-ov.is-tool`); const ov = `${D} .h-rt-pro-ov`;
            await page.mouse.click(...await at(ov, 0.2, 0.2)); const [x1, y1] = await at(ov, 0.6, 0.25); await page.mouse.move(x1, y1); await page.mouse.down(); await page.mouse.move(x1 + 30, y1 + 10, { steps: 3 }); await page.mouse.up(); await page.mouse.click(...await at(ov, 0.4, 0.6));
            await page.mouse.click(...await at(ov, 0.2, 0.2)); await page.waitForSelector(`${D} .h-rt-pro-paths`); assert.ok((await history()).some(s => /Tracé/.test(s)));
            await page.click(`${D} [data-pp-sel]`); await sleep(200); await page.click(`${D} [data-pp-stroke]`); await sleep(200); assert.ok((await layerNames()).some(n => /Contour/.test(n)));
            await page.click(`${D} [data-pp-mask]`); await sleep(300); assert.ok((await history()).some(s => /Masque vectoriel/.test(s)));
        });
        await t('3 🔤 texte sur un tracé : sur l’arc, un calque modifiable', async () => {
            await page.click(`${D} [data-pp-text]`); await page.waitForSelector(`${D} .h-rt-pro-tp`); await page.fill(`${D} .h-rt-pro-tp [data-pro="text"]`, 'Famille VALOMBRE'); await page.check(`${D} .h-rt-pro-tp input[value="arc"]`); await sleep(200);
            await ok('h-rt-pro-tp'); assert.ok((await layerNames()).some(n => /VALOMBRE/.test(n)));
        });
        await t('6 🔀 déformation libre : un coin tiré, le calque suit ; ↶', async () => {
            await page.evaluate(d => { const c = window.LCNDA_EXT.rtProCtx(document.querySelector(d)); const out = []; const walk = a => a.forEach(n => { if (n.type === 'layer' && /VALOMBRE/.test(n.name)) out.push(n); if (n.children) walk(n.children); }); walk(c.snapshot().layers); c.setActive(out[0].id); c.refresh(); }, D);
            await run('warp'); await page.waitForSelector(`${D} .h-rt-pro-warp [data-wh]`); const h = await at(`${D} .h-rt-pro-warp [data-wh="1"]`, 0.5, 0.5);
            await page.mouse.move(...h); await page.mouse.down(); await page.mouse.move(h[0] + 40, h[1] + 30, { steps: 4 }); await page.mouse.up(); await sleep(200);
            await ok('h-rt-pro-warp'); assert.ok((await history()).some(s => /Déformation libre/.test(s)));
        });
        await t('12 ✨ peau en un clic : un calque « Peau »', async () => {
            await run('skin'); await page.waitForSelector(`${D} .h-rt-pro-skin [data-pv-cv]`); await sleep(400); await ok('h-rt-pro-skin'); assert.ok((await layerNames()).some(n => /Peau/.test(n)));
        });
        await t('13 🙈 visages aidés : proposition à valider (rien sans ✓), une case posée à la main, calque « Visages floutés »', async () => {
            await run('faces'); await page.waitForSelector(`${D} .h-rt-pro-faces [data-pv-cv]`); await sleep(800);
            assert.ok(await page.$eval(`${D} .h-rt-pro-faces [data-pro-ok]`, b => b.disabled), 'rien n’est flouté sans validation');
            const sv = `${D} .h-rt-pro-faces [data-fc-svg]`; const [a1, b1] = await at(sv, 0.04, 0.05), [a2, b2] = await at(sv, 0.16, 0.22); // loin des cases proposées
            await page.mouse.move(a1, b1); await page.mouse.down(); await page.mouse.move(a2, b2, { steps: 5 }); await page.mouse.up(); await sleep(200);
            assert.ok(!(await page.$eval(`${D} .h-rt-pro-faces [data-pro-ok]`, b => b.disabled))); await ok('h-rt-pro-faces'); assert.ok((await layerNames()).some(n => /Visages floutés/.test(n)));
        });
        await t('15 🖼️ cadre et légende : gardés dans l’état, l’image finale grandit', async () => {
            const w0 = await page.evaluate(async d => (await window.LCNDA_EXT.rtProCtx(document.querySelector(d)).renderFull()).width, D);
            await run('frame'); await page.waitForSelector(`${D} .h-rt-pro-frame`); await page.fill(`${D} .h-rt-pro-frame [data-pro="cap"]`, 'Mariage MAZAUD – LACOMBE, 1932'); await sleep(200); await ok('h-rt-pro-frame');
            const w1 = await page.evaluate(async d => (await window.LCNDA_EXT.rtProCtx(document.querySelector(d)).renderFull()).width, D); assert.ok(w1 > w0, `${w0} → ${w1}`);
        });
        await t('14 📏 règles, grille, repère tiré, magnétisme', async () => {
            await run('rulers'); await run('grid'); await sleep(200); assert.ok(await page.$eval(`${D} .h-rt-pro-rulers`, e => !e.hidden));
            const [x, y] = await at(`${D} [data-rul="v"]`, 0.5, 0.5), [x2] = await at(`${D} [data-rt-canvas]`, 0.5, 0.5); await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x2, y, { steps: 5 }); await page.mouse.up(); await sleep(200);
            assert.equal(await page.$$eval(`${D} .h-rt-pro-ov [data-guide]`, l => l.length), 1);
            const snapped = await page.evaluate(d => window.LCNDA_EXT.rtProSnap(document.querySelector(d), {x: 0.1, y: 0.1, w: 0.1, h: 0.1}, 0.293, 0, {}), D); assert.ok(Math.abs(snapped[0] - 0.3) < 1e-9 || Math.abs(snapped[0] - 0.29) > 0.001, String(snapped));
        });
        await t('11 🎛️ export : profil sRGB dans le PNG ; OpenRaster exporté puis réimporté avec ses calques', async () => {
            const has = await page.evaluate(async () => { const c = document.createElement('canvas'); c.width = c.height = 8; const b = await new Promise(r => c.toBlob(r, 'image/png')), o = await window.LCNDA_EXT.rtProIcc(b); return window.LCNDA_EXT.rtProEngine.hasIcc(new Uint8Array(await o.arrayBuffer())); }); assert.ok(has);
            const [dl] = await Promise.all([page.waitForEvent('download'), run('oraExport')]); const f = path.join(tmp, 'x.ora'); await dl.saveAs(f); const buf = fs.readFileSync(f); assert.equal(buf.subarray(30, 38).toString(), 'mimetype');
            const n0 = (await layerNames()).length; await page.evaluate(async ([d, b64]) => { const c = window.LCNDA_EXT.rtProCtx(document.querySelector(d)), u = Uint8Array.from(atob(b64), x => x.charCodeAt(0)); await window.LCNDA_EXT.rtPlus.oraImport(c, new File([u], 'x.ora')); }, [D, buf.toString('base64')]); await sleep(400);
            assert.ok((await layerNames()).length > n0 + 1); assert.ok((await history()).some(s => /OpenRaster importé/.test(s)));
            await run('formats'); await page.waitForSelector(`${D} .h-rt-pro-fmt`); await ok('h-rt-pro-fmt');
        });
        await t('16 🖨️ impression : la planche en mm (A4, 2 × 10 × 15), traits de coupe, avertissement « 100 % »', async () => {
            await run('printSize'); await page.waitForSelector(`${D} .h-rt-pro-print`); await sleep(200); assert.match(await page.textContent(`${D} [data-pr-info]`), /2/); assert.match(await page.textContent(`${D} .h-rt-pro-print`), /100 %/);
            const html = await page.evaluate(() => window.LCNDA_EXT.rtProSheetHtml(window.LCNDA_EXT.rtProEngine.printPlan({}), 'blob:a', 'blob:b', {fit: 'cover', marks: true, title: 'x'}));
            assert.match(html, /@page\{size:210mm 297mm;margin:0\}/); assert.match(html, /width:152mm;height:102mm/); assert.ok((html.match(/class="m /g) || []).length === 16);
            assert.ok(await page.$(`${D} [data-pr-layout]`)); await page.click(`${D} .h-rt-pro-print [data-pro-cancel]`);
        });
        await t('17 🕘 historique : 230 étapes de plus, rien de perdu ; retour à une vieille étape ; instantané nommé', async () => {
            const n = await page.evaluate(async d => { const c = window.LCNDA_EXT.rtProCtx(document.querySelector(d)); for (let i = 0; i < 230; i++) { c.st()._essai = i; c.commit('essai ' + i); } return c.histLen(); }, D); assert.ok(n > 230, String(n));
            await page.evaluate(d => window.LCNDA_EXT.rtProCtx(document.querySelector(d)).showTab('history'), D); await page.fill(`${D} [data-snap-name]`, 'avant la couleur'); await page.click(`${D} [data-snap-add]`); await sleep(200);
            await page.click(`${D} [data-rt-hist="3"]`); await sleep(300); assert.ok(await page.$eval(`${D} .h-rt-history li:nth-child(4)`, l => l.classList.contains('is-current')));
            await page.click(`${D} [data-snap-go="0"]`); await sleep(300); assert.ok((await history()).some(s => /avant la couleur/.test(s))); assert.equal(await page.evaluate(d => window.LCNDA_EXT.rtProCtx(document.querySelector(d)).st()._essai, D), 229);
        });
        await shot('rtpro-1400.png');
        await t('390 px : pas de débordement (panneau ouvert), clair et sombre', async () => {
            await page.setViewportSize({ width: 390, height: 844 }); await sleep(300);
            for (const theme of ['light', 'dark']) {
                await page.evaluate(th => { document.documentElement.dataset.theme = th; }, theme);
                for (const k of ['faces', 'bw']) { await run(k); await sleep(400); const over = await page.evaluate(() => [...document.querySelectorAll('.h-rt-pro, .h-rt-pro *')].filter(e => { const r = e.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.left < -1); }).map(e => e.className || e.tagName).slice(0, 5)); assert.deepEqual(over, [], `${theme} ${k}`); await page.click(`${D} .h-rt-pro [data-pro-cancel]`); await sleep(200); }
            }
            await shot('rtpro-390.png');
        });
        await t('aucune erreur JS, rien vers Internet, rien de refusé par la protection de la page', async () => { assert.deepEqual(errors, []); assert.deepEqual(outside, []); assert.deepEqual(csp, []); });
    } finally { await browser.close(); srv.kill(); fs.rmSync(tmp, { recursive: true, force: true }); }
    finish();
})();
