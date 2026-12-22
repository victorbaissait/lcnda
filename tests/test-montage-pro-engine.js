'use strict';
/**
 * 🎬 Montage plus pro — les calculs, sans navigateur.   node tests/test-montage-pro-engine.js
 * Courbes, balance des blancs, miroir, égaliseur, courbe de vitesse, silences et changements de plan (données fabriquées),
 * slip / slide / roll, séquences imbriquées, historique au-delà de 300 étapes, restauration (images fabriquées), cadences 16 / 18 i/s.
 */
const assert = require('node:assert/strict');
const E = require('../assets/js/app-montage-pro-engine.js');

let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const near = (a, b, eps, msg) => assert.ok(Math.abs(a - b) <= eps, `${msg || ''} ${a} ≉ ${b} (±${eps})`);

(async () => {
    await t('1 courbes : identité → rien ; un point qui éclaircit les tons moyens ; la spline reste monotone', () => {
        assert.equal(E.curveClean([[0, 0], [255, 255]]), null);
        const L = E.curveLut([[0, 0], [128, 180], [255, 255]]);
        assert.equal(L[0], 0); assert.equal(L[255], 255); assert.equal(L[128], 180);
        for (let i = 1; i < 256; i++) assert.ok(L[i] >= L[i - 1], `monotone à ${i}`);
        const inv = E.curveLut([[0, 255], [255, 0]]); assert.equal(inv[0], 255); assert.equal(inv[255], 0);
        const luts = E.colorLuts({curves: {r: [[0, 0], [128, 200], [255, 255]]}}); const d = new Uint8ClampedArray([128, 128, 128, 255]); E.applyLuts(d, luts);
        assert.equal(d[0], 200); assert.equal(d[1], 128); assert.equal(d[2], 128);
    });
    await t('2 pipette de blanc : une feuille jaunie redevient grise ; exposition +1 diaph double ; teinte magenta baisse le vert', () => {
        const wb = E.wbFromPick(220, 200, 150); const luts = E.colorLuts({wb});
        const d = new Uint8ClampedArray([220, 200, 150, 255]); E.applyLuts(d, luts); assert.ok(Math.max(d[0], d[1], d[2]) - Math.min(d[0], d[1], d[2]) <= 2, `gris : ${[...d]}`);
        const ex = E.colorLuts({exp: 1}); assert.equal(ex.r[60], 120); assert.equal(ex.g[200], 255);
        const mg = E.colorLuts({tint: 1}); assert.ok(mg.g[128] < 120 && mg.r[128] >= 128, 'magenta');
        assert.equal(E.colorClean({tint: 0, exp: 0, wb: {r: 1, g: 1, b: 1}}), null, 'rien de réglé : null');
        const ch = E.chainLuts(E.colorLuts({exp: 1}), E.colorLuts({exp: -1})); near(ch.r[100], 100, 1, 'les deux s’annulent');
    });
    await t('3 calque de réglage : nettoyé, actif sur sa durée seulement, filtre lisible', () => {
        const A = E.adjClean([{id: 'a', at: 2, dur: 3, look: {sat: 0}, blur: 4}, {at: 'x'}]);
        assert.equal(A.length, 2); assert.equal(E.adjActive(A, 4).length, 2 - 1 + (A[1].at <= 4 && 4 < A[1].at + A[1].dur ? 1 : 0));
        assert.equal(E.adjActive([A[0]], 1.9).length, 0); assert.equal(E.adjActive([A[0]], 2).length, 1); assert.equal(E.adjActive([A[0]], 5).length, 0);
        assert.match(E.adjFilter(A[0]), /saturate\(0\)/);
    });
    await t('5 zones de sécurité : télé 93 % / 90 % ; téléphone 9:16 au milieu d’une image 16:9', () => {
        const tv = E.safeZones(1920, 1080, 'tv'); near(tv[0].w, 1920 * 0.93, 0.01); near(tv[1].h, 1080 * 0.9, 0.01);
        const ph = E.safeZones(1920, 1080, 'phone'); near(ph[0].w, 607.5, 0.01); near(ph[0].x, (1920 - 607.5) / 2, 0.01); assert.equal(ph[0].h, 1080);
        assert.equal(E.gridLines(300, 300, 'thirds').length, 4); assert.equal(E.gridLines(300, 300, 'both').length, 6);
    });
    await t('6 miroir : seulement h / v gardés', () => { assert.deepEqual(E.mirrorClean({h: 1, v: 0, x: 3}), {h: true}); assert.equal(E.mirrorClean({}), null); });
    await t('7 masque dessiné : interpolé entre deux formes, puis suit le point', () => {
        const m = E.pmaskClean({pts: [[10, 10], [20, 10], [20, 20]], kf: [{t: 0, pts: [[10, 10], [20, 10], [20, 20]]}, {t: 2, pts: [[30, 10], [40, 10], [40, 20]]}], track: [{t: 0, fx: 0.5, fy: 0.5}, {t: 2, fx: 0.6, fy: 0.5}]});
        const p = E.pmaskAt(m, 1); near(p[0][0], 20 + 5, 0.01, 'moitié de forme + moitié de suivi'); near(p[0][1], 10, 0.01);
        assert.equal(E.pmaskClean({pts: [[1, 1], [2, 2]]}), null, 'trois points au moins');
        assert.equal(E.simplify(Array.from({length: 500}, (_, i) => [i, i]), 60).length, 60);
    });
    await t('8 visages : les cases (agrandies) en % ; une case suivie avance avec son point', () => {
        const b = E.boxesFromDetect([{boundingBox: {x: 100, y: 50, width: 40, height: 40}}], 400, 200, 0); assert.deepEqual([b[0].x, b[0].y, b[0].w, b[0].h], [25, 25, 10, 20]);
        const f = E.facesClean({boxes: [{x: 10, y: 10, w: 10, h: 10, track: [{t: 0, fx: 0.1, fy: 0.1}, {t: 1, fx: 0.3, fy: 0.1}]}]});
        near(E.faceAt(f.boxes[0], 1).x, 30, 0.01); assert.equal(E.facesClean({boxes: []}), null);
    });
    await t('9 mosaïques : 4 cases sans chevauchement ; une source 16:9 remplit une case carrée (recadrée sur les côtés)', () => {
        const c = E.layoutCells('4', 0); assert.equal(c.length, 4); assert.deepEqual(c[3], {x: 50, y: 50, w: 50, h: 50});
        const pl = E.cellPlace({x: 0, y: 0, w: 50, h: 100}, 1600, 900, 1000, 500); // case 500 × 500
        near(pl.tf.ct, 0, 0.01); near(pl.tf.cl, (888.89 - 500) / 2 / 888.89 * 100, 0.05); near(pl.w, 88.89, 0.05);
        assert.equal(E.layoutCells('pip-br').length, 2);
    });
    await t('11 courbe de vitesse : constante = durée / vitesse ; ralenti au milieu = plus long ; aller-retour temps ↔ place', () => {
        const c = {from: 0, to: 10, scurve: [{u: 0, v: 2}, {u: 1, v: 2}]}; assert.equal(E.scurveClean(c.scurve), null, 'constante : vitesse simple');
        const r = {from: 0, to: 10, scurve: [{u: 0, v: 1}, {u: 1, v: 2}]}; near(E.scurveLen(r), 10 * Math.log(2), 1e-9);
        const tb = E.scurveTable(r); for (const dt of [0, 1, 3.3, tb.len]) { const loc = E.scurveLocal(r, dt), u = loc / 10, back = 10 * Math.log(1 + u); near(back, dt, 1e-6, 'inverse'); }
        near(E.scurveRate(r, 5), 1.5, 1e-9);
        const s = {from: 2, to: 6, scurve: E.SPEED_PRESETS.slowmid.map(([u, v]) => ({u, v}))}; assert.ok(E.scurveLen(s) > 4, 'plus long que la source'); near(E.scurveLocal(s, E.scurveLen(s)), 6, 1e-6);
        const rv = {...r, rev: true}; near(E.scurveLocal(rv, 0), 10, 1e-9);
    });
    await t('12 égaliseur : bande à 0 dB = plat ; +6 dB à 1 kHz → ≈ +6 dB à 1 kHz, presque rien à 50 Hz', () => {
        near(E.biquadDb('peaking', 1000, 6, 1, 1000), 6, 0.05); near(E.biquadDb('peaking', 1000, 6, 1, 50), 0, 0.2);
        near(E.biquadDb('lowshelf', 80, -12, 0.7, 20), -12, 1.2); near(E.biquadDb('highshelf', 10000, 6, 0.7, 19000), 6, 1);
        assert.equal(E.eqClean({bands: [{g: 0}]}), null); const eq = E.eqClean({bands: [{g: 0}, {g: 0}, {g: 6}]}); assert.equal(eq.bands[2].g, 6); assert.equal(eq.bands.length, 5);
        const cv = E.eqCurve(eq, 32); assert.equal(cv.length, 32); assert.ok(Math.max(...cv.map(x => x[1])) > 5);
    });
    await t('13 mixage : muet → 0, solo → les autres se taisent, panoramique gardé', () => {
        const T = [{id: 'A1', pan: -0.5}, {id: 'A2', solo: true}, {id: 'A3', mute: true}];
        assert.deepEqual(E.trackMix(T, 'A1'), {gain: 0, pan: -0.5}); assert.equal(E.trackMix(T, 'A2').gain, 1); assert.equal(E.trackMix([{id: 'A3', mute: true}], 'A3').gain, 0);
    });
    await t('14 · 15 silences : deux blancs de 2 s dans un son fabriqué sont trouvés ; les crêtes suivent le son', () => {
        const sr = 8000, x = new Float32Array(sr * 10); for (let i = 0; i < x.length; i++) { const s = i / sr; x[i] = (s >= 2 && s < 4) || (s >= 6 && s < 8) ? 0.0005 * Math.sin(i) : 0.4 * Math.sin(i * 0.3); }
        const R = E.silenceRanges(x, sr, {minS: 1.5, keep: 0.4}); assert.equal(R.length, 2); near(R[0].a, 2.2, 0.03); near(R[0].b, 3.8, 0.03); near(R[1].a, 6.2, 0.03);
        const pk = E.peaks(x, 10); assert.ok(pk[0] > 0.3 && pk[2] < 0.01);
        const parts = E.cutClip({id: 'a', from: 0, to: 10, tr: {type: 'cross', d: 1}}, R, (() => { let k = 0; return () => `n${++k}`; })());
        assert.equal(parts.length, 3); assert.equal(parts[0].id, 'a'); assert.deepEqual(parts.map(p => [p.from, p.to]), [[0, R[0].a], [R[0].b, R[1].a], [R[1].b, 10]]); assert.equal(parts[1].tr.type, 'none');
        assert.deepEqual(E.mergeRanges([{a: 1, b: 2}, {a: 2.02, b: 3}, {a: 5, b: 6}]), [{a: 1, b: 3}, {a: 5, b: 6}]);
    });
    await t('16 monter par le texte : deux phrases barrées voisines → un seul passage coupé', () => {
        const lines = [{t: 0, end: 2, text: 'Bonjour'}, {t: 2, end: 4, text: 'euh'}, {t: 4.1, end: 6, text: 'bon'}, {t: 6, end: 8, text: 'Fin'}];
        assert.deepEqual(E.struckRanges(lines, new Set([1, 2])), [{a: 2, b: 6}]);
    });
    await t('17 changements de plan : histogrammes de couleurs fabriqués, coupe au bon endroit, seuil réglable', () => {
        const img = (r, g, b) => { const d = new Uint8ClampedArray(64 * 4); for (let i = 0; i < d.length; i += 4) { d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; } return d; };
        const fr = [img(200, 30, 30), img(205, 32, 30), img(200, 30, 35), img(20, 30, 200), img(22, 30, 205), img(30, 200, 30)], H = fr.map(d => E.hist(d));
        const diffs = H.map((h, i) => (i ? E.histDiff(H[i - 1], h) : 0)), times = fr.map((_, i) => i * 0.5);
        assert.deepEqual(E.sceneCuts(diffs, times, 0.35, 0.4).map(c => c.t), [1.5, 2.5]);
        assert.deepEqual(E.sceneCuts(diffs, times, 0.35, 2).map(c => c.t), [1.5], 'un écart minimal entre deux coupes');
        assert.equal(E.sceneCuts(diffs, times, 1.01).length, 0);
    });
    await t('18 marqueurs : triés, couleur par défaut ; suivant / précédent', () => {
        const M = E.markersClean([{t: 5, note: 'b'}, {t: 1, note: 'a', color: '#00FF00'}, {t: 'x'}]); assert.deepEqual(M.map(m => m.t), [1, 5]); assert.equal(M[0].color, '#00ff00');
        assert.equal(E.nextMarker(M, 1, 1).t, 5); assert.equal(E.nextMarker(M, 5, -1).t, 1); assert.equal(E.nextMarker(M, 6, 1), null);
    });
    await t('19 navette J K L : L L L accélère, J ralentit d’abord, K arrête', () => {
        let s = E.shuttle(null, 'l'); assert.deepEqual(s, {dir: 1, rate: 1}); s = E.shuttle(s, 'l'); s = E.shuttle(s, 'l'); assert.deepEqual(s, {dir: 1, rate: 4});
        s = E.shuttle(s, 'j'); assert.deepEqual(s, {dir: 1, rate: 2}); s = E.shuttle(s, 'k'); assert.deepEqual(s, {dir: 0, rate: 1}); assert.deepEqual(E.shuttle(s, 'j'), {dir: -1, rate: 1});
        s = {dir: 1, rate: 8}; assert.equal(E.shuttle(s, 'l').rate, 8, 'plafonné');
    });
    await t('19 historique : 2 000 étapes gardées (au-delà de 300), chaque étape relue à l’identique, la mémoire bornée', () => {
        const H = E.makeHistory({maxChars: 5e6}), big = 'x'.repeat(20000), states = [];
        for (let i = 0; i < 2000; i++) { const s = JSON.stringify({v1: [{id: 'a', from: 0, to: i}], pad: big, n: i}); states.push(s); H.push(s); }
        assert.equal(H.length, 2000); for (const i of [0, 1, 299, 300, 1234, 1999]) assert.equal(H.at(i), states[i], `étape ${i}`);
        assert.ok(H.chars < 5e6, `mémoire : ${H.chars} caractères pour ${2000 * states[0].length} sans les différences`);
        H.slice(0, 1500); assert.equal(H.length, 1500); H.push('{"fin":1}'); assert.equal(H.at(1500), '{"fin":1}'); assert.equal(H.at(1499), states[1499]);
        const small = E.makeHistory({maxChars: 300000}); for (let i = 0; i < 100; i++) small.push(big + i); assert.ok(small.length < 100 && small.length > 2, 'les plus anciennes partent quand la mémoire est pleine'); assert.equal(small.at(small.length - 1), big + 99);
        const m = H.map(s => s.replace('"n"', '"k"')); assert.equal(m.length, 1501); assert.ok(m.at(10).includes('"k":10'));
    });
    await t('20 slip / slide / roll : la durée du film ne change pas, les bornes de la source sont tenues', () => {
        const len = v => v.reduce((s, c) => s + (c.to - c.from), 0), dur = () => 20;
        const v1 = [{from: 0, to: 5}, {from: 5, to: 10}, {from: 2, to: 6}];
        const c = {from: 2, to: 6}; assert.equal(E.slip(c, 3, 20), 3); assert.deepEqual([c.from, c.to], [5, 9]); assert.equal(E.slip(c, -10, 20), -5); assert.deepEqual([c.from, c.to], [0, 4]);
        const L0 = len(v1); assert.equal(E.roll(v1, 1, 1, dur), 1); assert.deepEqual([v1[0].to, v1[1].from], [6, 6]); assert.equal(len(v1), L0);
        assert.equal(E.slide(v1, 1, -2, dur), -2); assert.deepEqual([v1[0].to, v1[2].from, v1[1].from, v1[1].to], [4, 0, 6, 10]); assert.equal(len(v1), L0);
        assert.equal(E.slide(v1, 1, -1, dur), 0, 'la suite commence déjà au début de sa source');
        const sp = [{from: 0, to: 4, speed: 2}, {from: 4, to: 8, speed: 2}]; assert.equal(E.roll(sp, 1, 1, dur), 1); assert.deepEqual([sp[0].to, sp[1].from], [6, 6], '1 s de frise = 2 s de source');
    });
    await t('21 séquences imbriquées : regrouper, déplacer d’un bloc, dupliquer, dégrouper ; nettoyage', () => {
        let k = 0; const nid = p => `${p}n${++k}`, P = {v1: ['a', 'b', 'c', 'd', 'e'].map(id => ({id, from: 0, to: 1})), groups: []};
        const g = E.makeGroup(P, 1, 2, 'Mariage', 'g1'); assert.deepEqual(E.groupIdx(P, 'g1'), [1, 2]); assert.equal(g.name, 'Mariage');
        assert.ok(E.moveGroup(P, 'g1', 1)); assert.deepEqual(P.v1.map(c => c.id), ['a', 'd', 'b', 'c', 'e']);
        assert.ok(E.moveGroup(P, 'g1', -1)); assert.ok(E.moveGroup(P, 'g1', -1)); assert.deepEqual(P.v1.map(c => c.id), ['b', 'c', 'a', 'd', 'e']); assert.equal(E.moveGroup(P, 'g1', -1), false);
        const ng = E.dupGroup(P, 'g1', nid); assert.equal(P.v1.length, 7); assert.deepEqual(E.groupIdx(P, ng.id), [2, 3]); assert.notEqual(P.v1[2].id, 'b');
        E.ungroup(P, 'g1'); assert.equal(P.v1.filter(c => c.grp === 'g1').length, 0); assert.equal(P.groups.length, 1);
        const Q = {v1: [{id: 'x', grp: 'zz'}]}; E.groupsClean(Q, {groups: [{id: 'other'}]}); assert.equal(Q.v1[0].grp, undefined);
    });
    await t('22 chutier : étiquettes gardées ; filtres favoris et « pas encore utilisés »', () => {
        const P = {sources: [{src: 'media/a', title: 'Mariage', kind: 'video', fav: true, tags: ['fête']}, {src: 'media/b', title: 'Plage', kind: 'video'}, {src: 'media/c', title: 'Portrait', kind: 'image', note: 'Grand-mère VALOMBRE'}], v1: [{s: 0}], v2: [], audio: []};
        assert.deepEqual(E.binFilter(P, {unused: true}).map(x => x.i), [1, 2]); assert.deepEqual(E.binFilter(P, {fav: true}).map(x => x.i), [0]); assert.deepEqual(E.binFilter(P, {q: 'valombre'}).map(x => x.i), [2]); assert.deepEqual(E.binFilter(P, {q: 'fete'}).map(x => x.i), [0]);
        const s = E.binClean({src: 'x'}, {tags: 'a, b, a', note: 'n', fav: 1}); assert.deepEqual(s.tags, ['a', 'b']); assert.equal(s.fav, true);
    });
    await t('23 restauration : une poussière d’une image part, le reste ne bouge pas ; une rayure verticale part ; le cadre qui saute est recalé ; 16 / 18 i/s', async () => {
        const W = 48, H = 36, base = () => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, v = 60 + ((x * 7 + y * 13) % 120); d[o] = v; d[o + 1] = v; d[o + 2] = v; d[o + 3] = 255; } return d; };
        const a = base(), b = base(), c = base(); const o = (10 * W + 10) * 4; b[o] = b[o + 1] = b[o + 2] = 255; // une poussière blanche sur l'image du milieu
        const out = new Uint8ClampedArray(b.length); assert.equal(E.dustFrame(a, b, c, out, 0.6), 1); assert.equal(out[o], a[o]); assert.equal(out[o + 4], b[o + 4]);
        const s = base(); for (let y = 0; y < H; y++) { const q = (y * W + 20) * 4; s[q] = s[q + 1] = s[q + 2] = 250; } const ref = base(); // une rayure claire en colonne 20
        const flat = new Uint8ClampedArray(W * H * 4).fill(100); for (let y = 0; y < H; y++) { const q = (y * W + 20) * 4; flat[q] = flat[q + 1] = flat[q + 2] = 250; }
        assert.ok(E.scratchFrame(flat, W, H, 0.6) >= H - 1); assert.ok(Math.abs(flat[(5 * W + 20) * 4] - 100) < 5, 'la rayure est partie'); assert.ok(ref);
        // le cadre saute : des images d'un motif décalées au hasard de ±2 px, que la correction remet en place
        const W2 = 160, H2 = 120, pat = (dx, dy) => { const d = new Uint8ClampedArray(W2 * H2 * 4); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const X = x - dx, Y = y - dy, v = (Math.floor(X / 9) + Math.floor(Y / 7)) % 2 ? 220 : 40 + ((X * 3) & 31), q = (y * W2 + x) * 4; d[q] = d[q + 1] = d[q + 2] = v; d[q + 3] = 255; } return d; };
        const jit = [[0, 0], [2, -1], [-1, 2], [1, 1], [-2, 0], [0, -2], [2, 2], [-1, -1], [1, 0], [0, 1]], frames = jit.map(([x, y]) => pat(x, y));
        const r = await E.restoreFrames(frames, W2, H2, {stab: true, dust: 0});
        const resid = r.corr.map((cc, i) => [jit[i][0] + cc[0], jit[i][1] + cc[1]]), spread = k => Math.max(...resid.map(p => p[k])) - Math.min(...resid.map(p => p[k]));
        assert.ok(spread(0) <= 1 && spread(1) <= 1, `après correction, le cadre ne bouge presque plus : ${JSON.stringify(resid)}`);
        assert.equal(E.conformSpeed(16, 25), 0.64); assert.equal(E.conformSpeed(18, 25), 0.72); assert.equal(E.conformSpeed(18, 30), 0.6);
        assert.deepEqual(E.restoreClean({film: 18, file: 25, dust: 2}), {on: true, dust: 1, stab: true, scratch: false, film: 18, file: 25});
        let stop = false; await assert.rejects(E.restoreFrames(frames, W2, H2, {stab: true}, () => { stop = true; }, () => stop), /cancel/);
    });
    await t('24 · 25 export : les temps des images, les noms de la suite', () => {
        assert.deepEqual(E.frameTimes(1, 4), [0, 0.25, 0.5, 0.75]); assert.deepEqual(E.frameTimes(10, 2, 3, 4), [3, 3.5]);
        assert.equal(E.seqName('Mariage LACOMBE', 0, 20), 'Mariage-LACOMBE-0001.png'); assert.equal(E.seqName('', 41, 100000), 'image-000042.png');
    });
    await t('projet : un ancien projet se charge (rien de neuf : rien d’ajouté) ; les nouveautés relues', () => {
        const P = {sources: [{src: 'media/a.mp4', kind: 'video'}], tracks: [{id: 'A1', kind: 'a'}], v1: [{id: 'v', s: 0, from: 0, to: 2}], v2: [], audio: [], texts: [{text: 'x'}]};
        E.projectClean(P, {}); assert.deepEqual(P.markers, []); assert.deepEqual(P.adj, []); assert.deepEqual(P.groups, []); assert.deepEqual(Object.keys(P.v1[0]).sort(), ['from', 'id', 's', 'to']);
        const d = {tracks: [{id: 'A1', pan: 0.4, solo: true}], sources: [{src: 'media/a.mp4', tags: ['x'], fav: true}], markers: [{t: 1}], v1: []};
        const Q = {sources: [{src: 'media/a.mp4', kind: 'video'}], tracks: [{id: 'A1', kind: 'a'}], v1: [{id: 'v', s: 0, from: 0, to: 2, pc: {exp: 1}, mirror: {h: true}, eq: [], scurve: [{u: 0, v: 1}, {u: 1, v: 3}]}], v2: [], audio: [], texts: [{text: 'x', lower: {style: 'zz'}}]};
        E.projectClean(Q, d); assert.equal(Q.tracks[0].pan, 0.4); assert.equal(Q.tracks[0].solo, true); assert.deepEqual(Q.sources[0].tags, ['x']); assert.equal(Q.markers.length, 1);
        assert.equal(Q.v1[0].pc.exp, 1); assert.deepEqual(Q.v1[0].mirror, {h: true}); assert.equal(Q.v1[0].eq, undefined, 'un [] venu de PHP est enlevé'); assert.equal(Q.v1[0].scurve.length, 2); assert.equal(Q.texts[0].lower.style, 'band');
    });
    console.log(`\n${count} réussis, ${failed} en échec`);
    process.exit(failed ? 1 : 0);
})();
