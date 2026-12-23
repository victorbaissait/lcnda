'use strict';
/**
 * 🎬 Montage plus pro — les calculs, sans navigateur.   node tests/test-montage-pro-engine.js
 * Courbes, balance des blancs, miroir, égaliseur, courbe de vitesse, silences et changements de plan (données fabriquées),
 * slip / slide / roll, séquences imbriquées, historique au-delà de 300 étapes, restauration (images fabriquées), cadences 16 / 18 i/s.
 * La fin du chantier : visages cherchés sur toute la vidéo (images fabriquées), silences coupés sur toutes les pistes ensemble, groupes sur plusieurs
 * pistes, vieux film restauré au fil de l'eau (exactement pareil que d'un coup).
 */
const assert = require('node:assert/strict');
const E = require('../assets/js/app-montage-pro-engine.js');

let failed = 0, count = 0;
const t = async (name, fn) => { try { await fn(); count++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
/* la frise du montage (heritage-studio-av.js : layoutV1), et ce qu'on voit / entend à un moment du film : [piste, source, place dans la source] */
const TR_OVER = new Set(['cross']);
const layoutV1 = P => { let t = 0; return P.v1.map((c, k) => { const len = Math.max(0.05, E.lenOf(c)), d = k && TR_OVER.has(c.tr?.type) ? Math.min(c.tr.d || 1, len / 2, E.lenOf(P.v1[k - 1]) / 2) : 0, at = Math.max(0, t - d); t = at + len; return {c, at, end: at + len, cross: d}; }); };
const V3 = require('../assets/js/app-outils-v3a-engine.js');
const placeOf = (c, dt) => (c.freeze ? c.from : c.scurve ? E.scurveLocal(c, dt) : V3.localAt(c, dt));
const what = (P, t) => [...layoutV1(P).map(x => ({n: 'V1', c: x.c, at: x.at, len: x.end - x.at})), ...P.v2.map(c => ({n: c.track, c, at: c.at, len: E.lenOf(c)})), ...P.audio.map(c => ({n: c.track, c, at: c.at, len: E.lenOf(c)})), ...P.texts.map(c => ({n: c.track, c, at: c.at, len: c.dur, x: true}))]
    .filter(o => t > o.at + 0.004 && t < o.at + o.len - 0.004).map(o => [o.n, o.x ? o.c.text : o.c.s, o.x || P.sources[o.c.s].kind === 'image' ? 0 : placeOf(o.c, t - o.at)]).sort((a, b) => String(a).localeCompare(String(b)));
const edge = (P, t) => [...layoutV1(P).flatMap(x => [x.at, x.end]), ...[...P.v2, ...P.audio].flatMap(c => [c.at, c.at + E.lenOf(c)]), ...P.texts.flatMap(c => [c.at, c.at + c.dur])].some(e => Math.abs(e - t) < 0.02);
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
        const mus = Float32Array.from({length: sr * 10}, (_, i) => (0.25 + 0.08 * Math.sin(i / 9000)) * Math.sin(i * 0.3)); for (const k of [1.5, 3, 8]) assert.deepEqual(E.silenceRanges(mus, sr, {minS: 0.5, keep: 0, k}), [], `une musique régulière n’a pas de blanc (sensibilité ${k})`); assert.equal(E.silenceRanges(x.map((_, i) => 0.0005 * Math.sin(i)), sr, {minS: 1, keep: 0}).length, 1, 'tout est muet : un seul grand blanc');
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
    /* ── 8 suite : les visages sur toute la vidéo ── */
    const VIS = require('../assets/js/app-visages-engine.js');
    const scene = (faces, W = 160, H = 90) => { const data = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4, f = faces.some(q => ((x - q.x) / q.r) ** 2 + ((y - q.y) / (q.r * 1.3)) ** 2 < 1); [data[o], data[o + 1], data[o + 2]] = f ? [215, 160, 130] : [30, 70, 190]; data[o + 3] = 255; } return {width: W, height: H, getContext: () => ({getImageData: () => ({data, width: W, height: H})})}; };
    const covers = (b, q, W = 160, H = 90) => !!b && b.x <= (q.x - q.r * 0.9) / W * 100 && b.x + b.w >= (q.x + q.r * 0.9) / W * 100 && b.y <= (q.y - q.r * 1.15) / H * 100 && b.y + b.h >= (q.y + q.r * 1.15) / H * 100;
    await t('8 visages sur toute la vidéo : l’app les cherche elle-même (sans détecteur du navigateur), le flou suit ENTRE deux images regardées, un visage parti n’est plus flouté', async () => {
        assert.equal(globalThis.FaceDetector, undefined, 'pas de détecteur ici');
        const where = t => [{x: 30 + 12 * t, y: 40 + 2 * t, r: 10 + t}, ...(t < 3.2 ? [{x: 130, y: 60, r: 9}] : [])], plan = E.faceTimes(0, 6, 0.5); assert.deepEqual(plan.times.slice(0, 3), [0, 0.5, 1]); assert.equal(plan.times.at(-1), 5.98);
        const steps = []; let rest = 0; const res = await E.scanFaces(plan.times, async t => scene(where(t)), im => VIS.detect(im), {onStep: p => steps.push(p), breathe: async () => { rest++; }});
        assert.equal(res.stopped, false); assert.equal(res.frames.length, plan.times.length); assert.equal(res.frames[0].how, 'skin'); assert.equal(steps.at(-1), 1); assert.equal(rest, plan.times.length, 'la main est rendue après chaque image');
        const F = E.faceLink(res.frames); assert.equal(F.length, 2, 'deux visages, pas un par image');
        const saved = E.facesClean({on: true, boxes: F}), [m, still] = saved.boxes; assert.ok(m.track.length >= 2 && m.track.length <= plan.times.length && m.src === 'auto');
        for (let t = 0; t <= 5.95; t += 0.05) assert.ok(covers(E.faceAt(m, t), where(t)[0]), `le visage qui avance est couvert à ${t.toFixed(2)} s : ${JSON.stringify(E.faceAt(m, t))}`);
        for (let t = 0; t <= 3.15; t += 0.05) assert.ok(covers(E.faceAt(still, t), where(t)[1]), `l’autre visage est couvert à ${t.toFixed(2)} s`);
        assert.equal(E.faceAt(still, 4.2), null, 'parti : plus de flou'); assert.ok(E.faceAt(still, 3.3), 'le temps de l’image suivante, on déborde plutôt que d’en montrer');
        assert.deepEqual(E.facesClean(JSON.parse(JSON.stringify(saved))), saved, 'relu à l’identique');
    });
    await t('8 visages : une image ratée au milieu est comblée ; ✕ Arrêter garde ce qui est trouvé ; une zone s’agrandit et se déplace avec tout son chemin ; un ancien projet ne change pas', async () => {
        const box = (x, w = 10) => ({x, y: 20, w, h: 14}), fr = [0, 1, 2, 3, 4].map(i => ({t: i, boxes: i === 2 ? [] : [box(10 + 5 * i)]})), F = E.faceLink(fr); assert.equal(F.length, 1); near(E.faceAt(F[0], 2).x + 5, 25, 1.3, 'au milieu du trou');
        assert.equal(E.faceLink([{t: 0, boxes: [box(5)]}, {t: 0.5, boxes: [box(80)]}]).length, 2, 'trop loin : un autre visage'); assert.equal(E.faceLink([{t: 0, boxes: [box(5)]}, {t: 9, boxes: [box(5)]}]).length, 2, 'longtemps après : à revoir');
        let n = 0; const half = await E.scanFaces([0, 1, 2, 3, 4, 5], async t => t, async t => { n++; return {boxes: [box(10 + t)], how: 'skin'}; }, {stopped: () => n >= 3}); assert.equal(half.stopped, true); assert.equal(half.frames.length, 3); assert.equal(n, 3, 'plus rien n’est calculé'); assert.equal(E.faceLink(half.frames).length, 1);
        const b = F[0], big = E.faceEdit(b, {kw: 2}), mv = E.faceEdit(b, {dx: 3, dy: -2}); for (const t of [0, 1.5, 3.7]) { const p = E.faceAt(b, t), q = E.faceAt(big, t), r = E.faceAt(mv, t); near(q.w, p.w * 2, 1e-6); near(q.x + q.w / 2, p.x + p.w / 2, 1e-6, 'agrandie sur place'); near(r.x, p.x + 3, 1e-6); near(r.y, p.y - 2, 1e-6); }
        const old = {on: true, boxes: [{id: 'f0', x: 10, y: 10, w: 20, h: 20, track: [{t: 0, fx: 0.2, fy: 0.2}, {t: 2, fx: 0.4, fy: 0.2}]}, {id: 'f1', x: 50, y: 50, w: 9, h: 9}], amt: 18}, c = E.facesClean(JSON.parse(JSON.stringify(old)));
        assert.deepEqual(c.boxes, old.boxes, 'rien d’ajouté'); const o1 = E.faceAt(c.boxes[0], 1), o99 = E.faceAt(c.boxes[0], 99); [[o1.x, 20], [o1.y, 10], [o1.w, 20], [o1.h, 20], [o99.x, 30], [o99.w, 20]].forEach(([u, v]) => near(u, v, 1e-9, 'comme avant ; sans borne : toujours là'));
        const fix = E.faceLink(Array.from({length: 2000}, (_, i) => ({t: i * 0.25, boxes: [box(40), box(5 + (i < 1000 ? i : 2000 - i) * 0.03)]}))); assert.deepEqual(fix.map(f => f.track.length <= 12), [true, true], `chemins allégés : ${fix.map(f => f.track.length)} points au lieu de 2 000`); near(E.faceAt(fix.find(f => f.x < 20), 125).x, 5 + 500 * 0.03, 0.5, 'et la place reste juste');
        const long = E.faceTimes(0, 3 * 3600, 0.25); assert.ok(long.times.length <= E.FACE_PTS && long.step > 2.6, 'trois heures : le pas s’allonge, le nombre d’images reste borné');
    });

    /* ── 15 suite : couper les silences sur la piste choisie, ou partout ── */
    const film = () => ({sources: [{kind: 'video'}, {kind: 'image'}, {kind: 'audio'}], tracks: [{id: 'V1', kind: 'main'}, {id: 'V2', kind: 'v'}, {id: 'T1', kind: 't'}, {id: 'A1', kind: 'a'}, {id: 'A2', kind: 'a'}],
        v1: [{id: 'a', s: 0, from: 0, to: 10, fadeIn: 1, fadeOut: 1, detached: 'son'}, {id: 'b', s: 0, from: 20, to: 32, speed: 2, tr: {type: 'cross', d: 1}}, {id: 'p', s: 1, from: 0, to: 4, tr: {type: 'none', d: 1}}, {id: 'r', s: 0, from: 40, to: 52, ramp: {a: 1, b: 3}, tr: {type: 'fade', d: 1}}, {id: 'k', s: 0, from: 60, to: 70, scurve: [{u: 0, v: 1}, {u: 0.4, v: 0.5}, {u: 1, v: 2}]}, {id: 'z', s: 0, from: 80, to: 86, rev: true}],
        v2: [{id: 'i1', s: 0, track: 'V2', at: 3, from: 5, to: 25, fade: true}, {id: 'i2', s: 1, track: 'V2', at: 28, from: 0, to: 5}], audio: [{id: 'son', s: 0, track: 'A1', at: 0, from: 0, to: 10, fadeOut: 2}, {id: 'mus', s: 2, track: 'A2', at: 0, from: 0, to: 44, fadeIn: 2, fadeOut: 3}],
        texts: [{id: 't1', track: 'T1', at: 2, dur: 6, text: 'Titre', kf: {x: [{t: 0, v: 0}, {t: 5, v: 50}]}}, {id: 't2', track: 'T1', at: 30, dur: 3, text: 'Fin'}], chapters: [{t: 0}, {t: 21}], markers: [{t: 12.5}, {t: 35}], adj: [{at: 1, dur: 20}], groups: []});
    const nider = () => { let k = 0; return p => `${p}#${++k}`; }, isImg = P => c => P.sources[c.s]?.kind === 'image';
    await t('15 durée et places d’un morceau : comme le montage (arrêt, rampe, vitesse, à l’envers) ; un bout de morceau montre la même image au même moment', () => {
        for (const c of [{from: 0, to: 9}, {from: 2, to: 9, speed: 2.5}, {from: 1, to: 9, ramp: {a: 0.5, b: 3}}, {from: 1, to: 9, ramp: {a: 2, b: 2}, rev: true}, {from: 0, to: 4, freeze: 3}, {from: 0, to: 4, freeze: 99}]) near(E.lenOf(c), V3.clipLen(c), 1e-9, JSON.stringify(c));
        for (const c of [{from: 2, to: 12}, {from: 2, to: 12, speed: 1.7}, {from: 2, to: 12, rev: true, speed: 2}, {from: 2, to: 12, ramp: {a: 0.4, b: 3}}, {from: 2, to: 12, ramp: {a: 3, b: 1}, rev: true}, {from: 2, to: 12, scurve: [{u: 0, v: 1}, {u: 0.35, v: 0.3}, {u: 0.7, v: 2.5}, {u: 1, v: 1}]}, {from: 2, to: 12, rev: true, scurve: [{u: 0, v: 0.5}, {u: 1, v: 4}]}]) {
            const D = E.lenOf(c), a = D * 0.23, b = D * 0.81, x = E.clipPart(c, a, b); near(E.lenOf(x), b - a, 2e-3, `durée du bout ${JSON.stringify(c)}`);
            for (const f of [0.02, 0.3, 0.5, 0.77, 0.98]) near(placeOf(x, f * (b - a)), placeOf(c, a + f * (b - a)), 5e-3, `même image ${JSON.stringify(c)}`);
            for (const dt of [0, D * 0.4, D]) near(E.dtOf(c, placeOf(c, dt)), dt, 1e-4, 'aller-retour source ↔ frise');
        }
    });
    await t('15 silences sur TOUTES les pistes : hors des blancs, on voit et on entend exactement la même chose ensemble (images, sons, titres), chapitres et marqueurs suivent', () => {
        const P = film(), P0 = film(), end = Math.max(layoutV1(P0).at(-1).end, 44), R = [{a: 4, b: 5.5}, {a: 11.2, b: 12.4}, {a: 17, b: 18}, {a: 23, b: 24.5}, {a: 29, b: 31}, {a: 36, b: 37.1}];
        const r = E.cutTimeline(P, R, {how: 'all', nid: nider(), layoutV1, isImg: isImg(P)}); assert.equal(r.n, 6); near(r.sec, 8.3, 1e-6); const m = E.cutMap(r.ranges); let seen = 0;
        for (let t = 0.05; t < end; t += 0.1) { if (r.ranges.some(q => t > q.a - 0.02 && t < q.b + 0.02) || edge(P0, t)) continue; const w0 = what(P0, t), w1 = what(P, m(t)); assert.deepEqual(w1.map(q => q.slice(0, 2)), w0.map(q => q.slice(0, 2)), `à ${t.toFixed(2)} s (devenu ${m(t).toFixed(2)})`); w0.forEach((q, i) => near(w1[i][2], q[2], 0.02, `${q[0]} à ${t.toFixed(2)} s`)); seen++; }
        assert.ok(seen > 250, `${seen} moments comparés`);
        near(P.chapters[1].t, m(21), 1e-9); near(P.markers[1].t, m(35), 1e-9); near(P.adj[0].dur, m(21) - m(1), 1e-6); assert.equal(new Set([...P.v1, ...P.v2, ...P.audio, ...P.texts].map(c => c.id)).size, P.v1.length + P.v2.length + P.audio.length + P.texts.length, 'un numéro par morceau');
        const mus = P.audio.filter(c => c.s === 2).sort((x, y) => x.at - y.at); assert.equal(mus.length, 7); assert.deepEqual(mus.map(c => [c.fadeIn || 0, c.fadeOut || 0]), [[2, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 3]], 'les fondus au vrai début et à la vraie fin seulement');
        assert.equal(P.v1.filter(c => c.s === 1).length, 1, 'une photo raccourcit, elle n’est pas coupée en deux'); assert.equal(P.texts.length, 2); near(P.texts[0].kf.x[1].t, 3.5, 1e-6, 'l’image clé du titre suit');
        const a = P.v1.filter(c => c.detached), au = new Map(P.audio.map(c => [c.id, c])); assert.equal(a.length, 2); a.forEach(c => near(au.get(c.detached).from, c.from, 0.02, 'chaque bout d’image garde son bout de son'));
    });
    await t('15 silences : jamais dans un fondu enchaîné, pas de miette de morceau ; une seule piste : les autres ne bougent pas d’un cheveu', () => {
        const P = film(), L = layoutV1(P), x = L[1]; assert.ok(x.cross > 0); const R = E.cutRanges(L, [{a: x.at - 0.5, b: x.at + 4}]); assert.ok(R.every(r => r.a >= x.at + 2 * x.cross - 1e-9), 'le fondu est laissé entier');
        const P2 = {v1: [{id: 'a', s: 0, from: 0, to: 5}, {id: 'b', s: 0, from: 0, to: 5}]}; assert.deepEqual(E.cutRanges(layoutV1(P2), [{a: 3, b: 4.97}]), [{a: 3, b: 5}], 'les 3 centièmes restants partent avec le blanc');
        const one = film(), ref = film(); E.cutTimeline(one, [{a: 10, b: 12}, {a: 20, b: 21}], {how: 'one', track: 'A2', nid: nider(), layoutV1, isImg: isImg(one)}); const mus = one.audio.filter(c => c.track === 'A2');
        assert.deepEqual([one.v1, one.v2, one.texts, one.markers, one.chapters, one.adj, one.audio.filter(c => c.track === 'A1')], [ref.v1, ref.v2, ref.texts, ref.markers, ref.chapters, ref.adj, ref.audio.filter(c => c.track === 'A1')]); assert.deepEqual(mus.map(c => [c.at, c.from, c.to]), [[0, 0, 10], [10, 12, 20], [18, 21, 44]], 'sa suite se resserre');
        const hole = film(); E.cutTimeline(hole, [{a: 10, b: 12}], {how: 'hole', track: 'A2', nid: nider(), layoutV1}); assert.deepEqual(hole.audio.filter(c => c.track === 'A2').map(c => [c.at, c.from, c.to]), [[0, 0, 10], [12, 12, 44]], 'un trou, rien ne se décale'); assert.deepEqual(hole.v1, ref.v1);
        const v1 = film(); E.cutTimeline(v1, [{a: 4, b: 5}], {how: 'one', track: 'V1', nid: nider(), layoutV1, isImg: isImg(v1)}); assert.deepEqual([v1.v2, v1.audio.map(c => c.at), v1.texts], [ref.v2, ref.audio.map(c => c.at), ref.texts]); near(layoutV1(v1).at(-1).end, layoutV1(ref).at(-1).end - 1, 1e-6);
        const none = film(); assert.equal(E.cutTimeline(none, [], {nid: nider(), layoutV1}).n, 0); assert.deepEqual(none, film());
    });

    /* ── 21 suite : groupes sur plusieurs pistes, morceaux collés ou non ── */
    const pick = l => l.map(x => { const [list, id] = x.split(':'); return {list, id}; }), G1 = ['v1:a', 'v1:p', 'v2:i1', 'audio:son', 'texts:t2'];
    const offs = (P, gid) => { const L = layoutV1(P), M = E.groupMembers(P, gid), at = m => (m.list === 'v1' ? L.find(x => x.c === m.c).at : m.c.at), a0 = at(M[0]); return M.map(m => Math.round((at(m) - a0) * 1e4) / 1e4); };
    await t('21 groupe sur plusieurs pistes, morceaux non collés : regrouper ne bouge rien ; dégrouper rend EXACTEMENT l’état d’avant (même repris à d’autres groupes)', () => {
        const P = film(); E.makeGroup(P, 1, 2, 'Avant', 'g0'); P.groups[0].pc = {exp: 1}; E.groupAny(P, pick(['v2:i2', 'texts:t1']), 'Autre', 'g9', layoutV1(P)); const before = JSON.stringify(P);
        const g = E.groupAny(P, pick([...G1, 'v1:b', 'texts:t1']), 'Mariage', 'g1', layoutV1(P)); assert.equal(E.groupMembers(P, 'g1').length, 7); assert.equal(g.multi, true); assert.deepEqual(P.groups.map(x => x.id), ['g9', 'g1'], 'un groupe vidé s’en va'); assert.deepEqual(layoutV1(P).map(x => x.at), layoutV1(film()).map(x => x.at));
        const Q = JSON.parse(JSON.stringify(P)); E.groupsClean(Q, {groups: Q.groups}); assert.deepEqual(Q.groups, P.groups, 'enregistré puis relu'); E.followGroups(Q, layoutV1(Q)); E.ungroup(Q, 'g1'); assert.deepEqual(Q, JSON.parse(before), 'dégroupé après relecture : l’état d’avant');
        E.ungroup(P, 'g1'); assert.equal(JSON.stringify(P), before); assert.equal(E.groupAny(P, [], 'x', 'gz'), null);
    });
    await t('21 groupe : quand Vidéo 1 bouge (morceau ajouté avant, bloc déplacé, dupliqué), les autres pistes gardent leurs places entre elles', () => {
        const P = film(); E.groupAny(P, pick(G1), 'Mariage', 'g1', layoutV1(P)); const o0 = offs(P, 'g1'), free = P.audio.find(c => c.id === 'mus').at;
        P.v1.unshift({id: 'neuf', s: 0, from: 0, to: 2.5}); assert.equal(E.followGroups(P, layoutV1(P)), true); assert.deepEqual(offs(P, 'g1'), o0); near(P.v2[0].at, 5.5, 1e-6); assert.equal(P.audio.find(c => c.id === 'mus').at, free, 'un son hors du groupe ne bouge pas'); assert.equal(E.followGroups(P, layoutV1(P)), false, 'une fois suffit');
        assert.equal(E.moveGroup(P, 'g1', -1), true); assert.deepEqual(P.v1.map(c => c.id), ['a', 'b', 'p', 'neuf', 'r', 'k', 'z'], 'le bloc entier, avec le morceau pris entre deux'); E.followGroups(P, layoutV1(P)); assert.deepEqual(offs(P, 'g1'), o0); near(P.v2[0].at, 3, 1e-6);
        P.v2[0].at = 4; E.followGroups(P, layoutV1(P)); P.v1.unshift({id: 'n2', s: 0, from: 0, to: 1}); E.followGroups(P, layoutV1(P)); near(P.v2[0].at, 5, 1e-6, 'posé ailleurs à la main : sa nouvelle place est gardée');
        const o1 = offs(P, 'g1'), nid = nider(), ng = E.dupGroup(P, 'g1', nid, layoutV1); assert.deepEqual(offs(P, ng.id), o1, 'la copie garde les mêmes écarts'); assert.deepEqual(offs(P, 'g1'), o1); const cp = P.v1.find(c => c.grp === ng.id && c.detached); assert.equal(P.audio.find(c => c.id === cp.detached)?.grp, ng.id, 'le son détaché de la copie est celui de la copie');
        P.v1 = P.v1.filter(c => c.id !== 'a'); const keep = P.v2[0].at; E.followGroups(P, layoutV1(P)); assert.equal(P.v2[0].at, keep, 'son premier morceau enlevé : rien ne saute');
        const K = film(); E.groupAny(K, pick(G1), 'x', 'g4', layoutV1(K)); K.tracks[1].locked = true; K.v1.unshift({id: 'avant', s: 0, from: 0, to: 2}); E.followGroups(K, layoutV1(K)); assert.deepEqual([K.v2[0].at, K.audio[0].at], [3, 2], '🔒 une piste verrouillée ne bouge pas, les autres suivent');
    });
    await t('21 groupe sans morceau de Vidéo 1 : tout glisse du même écart, jamais avant 0 ; la copie trouve une place libre ; un ancien groupe se relit tel quel', () => {
        const P = film(); E.groupAny(P, pick(['v2:i1', 'audio:son', 'texts:t1']), 'Voix', 'g2', layoutV1(P)); const o0 = offs(P, 'g2'); assert.equal(E.placeGroup(P, 'g2', 7, layoutV1), true); assert.deepEqual(offs(P, 'g2'), o0); assert.deepEqual([P.audio[0].at, P.v2[0].at], [7, 10]); E.placeGroup(P, 'g2', -5, layoutV1); assert.equal(P.audio[0].at, 0); assert.deepEqual(offs(P, 'g2'), o0);
        P.v2.push({id: 'i3', s: 1, track: 'V2', at: 40, from: 0, to: 30}); const ng = E.dupGroup(P, 'g2', nider(), layoutV1); assert.deepEqual(offs(P, ng.id), o0); for (const l of ['v2', 'audio']) for (const c of P[l].filter(x => x.grp === ng.id)) for (const q of P[l].filter(x => x !== c && x.track === c.track)) assert.ok(c.at >= q.at + E.lenOf(q) - 1e-6 || q.at >= c.at + E.lenOf(c) - 1e-6, 'pas l’un sur l’autre');
        const Q = film(); E.groupAny(Q, pick(G1), 'x', 'g3', layoutV1(Q)); const oq = offs(Q, 'g3'); E.placeGroup(Q, 'g3', 999, layoutV1); assert.deepEqual(Q.v1.map(c => c.id), ['r', 'k', 'z', 'a', 'b', 'p']); assert.deepEqual(offs(Q, 'g3'), oq);
        const O = {v1: [{id: 'a', from: 0, to: 1, grp: 'g1'}, {id: 'b', from: 0, to: 1}], v2: [{id: 'i', at: 3, from: 0, to: 1, grp: 'g1'}], audio: [], texts: []}, og = [{id: 'g1', name: 'Vieux', pc: {exp: 1}}]; E.groupsClean(O, {groups: og}); assert.deepEqual(O.groups, og); assert.equal(E.groupMembers(O, 'g1').length, 1, 'un ancien groupe reste sur Vidéo 1'); O.v1.reverse(); assert.equal(E.followGroups(O, layoutV1(O)), false); assert.equal(O.v2[0].at, 3); assert.deepEqual(O.groups, og);
    });

    /* ── 23 suite : un film de n'importe quelle longueur ── */
    await t('15 · 21 silences coupés dans un projet qui a un groupe (400 projets au hasard) : la frise redessinée ne déplace rien de plus', () => {
        let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, lay = P => { let u = 0; return P.v1.map(c => { const at = u; u += E.lenOf(c); return {c, at, end: u, cross: 0}; }); }; let n = 0;
        while (n < 400) {
            const P = {sources: [{kind: 'video', dur: 60}], tracks: [{id: 'V1', kind: 'main'}, {id: 'V2', kind: 'v'}, {id: 'T1', kind: 't'}, {id: 'A1', kind: 'a'}], v1: [0, 1, 2, 3].map(i => ({id: 'v' + i, s: 0, from: 0, to: 2 + Math.round(R() * 6)})), v2: [{id: 'i', s: 0, track: 'V2', at: Math.round(R() * 10), from: 0, to: 4}], texts: [{id: 't', track: 'T1', at: Math.round(R() * 12), dur: 3, text: 'x'}], audio: [{id: 'a', s: 0, track: 'A1', at: Math.round(R() * 5), from: 0, to: 15}], groups: [], markers: [], chapters: [], adj: []};
            const pris = [['v1', 'v0'], ['v1', 'v1'], ['v1', 'v2'], ['v1', 'v3'], ['v2', 'i'], ['texts', 't'], ['audio', 'a']].filter(() => R() < 0.55).map(([list, id]) => ({list, id})); if (pris.length < 2 || !E.groupAny(P, pris, 'g', 'g1', lay(P))) continue;
            const cuts = E.mergeRanges([1, 2].map(() => { const a = R() * 14; return {a, b: a + 0.5 + R() * 2}; }), 0), how = ['all', 'all', 'one', 'hole'][Math.floor(R() * 4)], track = how === 'hole' ? ['V2', 'A1'][Math.floor(R() * 2)] : how === 'one' ? ['V1', 'V2', 'A1'][Math.floor(R() * 3)] : 'V1';
            E.cutTimeline(P, cuts, {how, track, nid: nider(), layoutV1: lay, isImg: () => false}); const ou = () => JSON.stringify([P.v1, P.v2, P.texts, P.audio].map(l => l.map(c => [c.id, c.at == null ? null : Math.round(c.at * 1e4) / 1e4, c.from, c.to, c.dur])));
            const avant = ou(); E.followGroups(P, lay(P)); assert.equal(ou(), avant, `${how} ${track}, groupe de ${pris.map(x => x.id)}`); n++;
        }
    });
    await t('23 restauration au fil de l’eau : point par point la même que d’un seul coup ; reprise au milieu ; dix images en mémoire au plus ; plus de limite de 1 500 images', async () => {
        const W = 96, H = 72, N = 40, rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), frame = i => { const d = new Uint8ClampedArray(W * H * 4), dx = Math.round(3 * Math.sin(i * 2.1)), dy = Math.round(2 * Math.cos(i * 1.7)); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const q = (y * W + x) * 4, X = x - dx, Y = y - dy, v = (Math.floor(X / 9) + Math.floor(Y / 7)) % 2 ? 210 : 40 + ((X * 3) & 31); d[q] = v; d[q + 1] = v * 0.9; d[q + 2] = v * 0.7; d[q + 3] = 255; } for (let k = 0; k < 6; k++) { const q = Math.floor(rnd() * W * H) * 4; d[q] = d[q + 1] = d[q + 2] = 255; } for (let y = 0; y < H; y++) { const q = (y * W + 30) * 4; d[q] = d[q + 1] = d[q + 2] = 245; } return d; };
        const src = Array.from({length: N}, (_, i) => frame(i)), copy = () => src.map(d => new Uint8ClampedArray(d));
        for (const opt of [{dust: 0.6, stab: true, scratch: true}, {dust: 0.6, stab: false, scratch: false}, {dust: 0, stab: true, scratch: false}]) {
            const ref = await E.restoreFrames(copy(), W, H, opt), R = E.makeRestorer(W, H, opt), out = []; copy().forEach(d => out.push(...R.push(d))); out.push(...R.end());
            assert.equal(out.length, N); out.forEach((o, i) => assert.ok(Buffer.compare(Buffer.from(o.d), Buffer.from(ref.frames[i])) === 0, `image ${i} ${JSON.stringify(opt)}`)); assert.equal(R.dust, ref.dust); assert.ok(R.most <= 10, `${R.most} images en mémoire`);
            const s = 17, R2 = E.makeRestorer(W, H, opt), o2 = []; src.slice(s - E.REST_BACK).forEach(d => o2.push(...R2.push(new Uint8ClampedArray(d)))); o2.push(...R2.end()); o2.slice(E.REST_BACK).forEach((o, i) => assert.ok(Buffer.compare(Buffer.from(o.d), Buffer.from(ref.frames[s + i])) === 0, `reprise : image ${s + i} ${JSON.stringify(opt)}`));
        }
        const pl = E.restorePlan(0, 20 * 60, 18, 1440, 1080, {dur: 20 * 60}); assert.equal(pl.n, 21600, 'vingt minutes à 18 i/s : toutes les images'); assert.deepEqual([pl.W, pl.H, pl.reduced], [1440, 1080, false]); assert.ok((pl.size + 10) * pl.W * pl.H * 4 < 180 * 1048576, 'une tranche tient en mémoire'); assert.equal(pl.slices, Math.ceil(21600 / pl.size));
        const uhd = E.restorePlan(0, 10, 18, 3840, 2160, {dur: 10}); assert.deepEqual([uhd.W, uhd.H, uhd.reduced], [1920, 1080, true]); for (const i of [0, 1, 77, 179]) assert.equal(uhd.index(uhd.time(i)), i, 'le moment retrouve son image'); assert.equal(E.restoreClean({side: 640}).side, 640); assert.equal(E.restoreClean({side: 99}).side, undefined);
    });
    await t('23 restauration par tranches : on reprend où on en était, un morceau recoupé ne recalcule pas ; les tranches recollées donnent le film entier, à l’identique', async () => {
        const W = 48, H = 36, N = 61, src = Array.from({length: N}, (_, i) => { const d = new Uint8ClampedArray(W * H * 4); for (let q = 0; q < d.length; q += 4) { const x = (q / 4) % W, y = Math.floor(q / 4 / W); d[q] = d[q + 1] = d[q + 2] = ((x + Math.round(2 * Math.sin(i))) * 11 + y * 5) % 200 + (q === (i * 97 % (W * H)) * 4 ? 55 : 0); d[q + 3] = 255; } return d; }), opt = {dust: 0.7, stab: true, scratch: true};
        const ref = await E.restoreFrames(src.map(d => new Uint8ClampedArray(d)), W, H, opt), pl = {...E.restorePlan(0, 6.1, 10, W, H, {dur: 6.1}), size: 8}; assert.equal(pl.N, N); pl.s1 = Math.floor(60 / 8); const done = new Set([2, 3, 6]), runs = E.restoreRuns(pl, done);
        assert.deepEqual(runs.map(r => [r.a, r.b]), [[0, 16], [32, 48], [56, 61]], 'seulement ce qui manque'); assert.deepEqual([runs[1].warm, runs[1].tail], [24, 56]);
        for (const r of runs) { const R = E.makeRestorer(W, H, opt), out = []; for (let i = r.warm; i < r.tail; i++) out.push(...R.push(new Uint8ClampedArray(src[i]))); if (r.tail >= pl.N) out.push(...R.end()); for (let i = r.a; i < r.b; i++) assert.ok(Buffer.compare(Buffer.from(out[i - r.warm].d), Buffer.from(ref.frames[i])) === 0, `image ${i}`); }
        const cut = E.restorePlan(2, 4, 15, 1440, 1080, {dur: 60}), all = E.restorePlan(0, 60, 15, 1440, 1080, {dur: 60}); assert.equal(cut.size, all.size); assert.deepEqual([cut.i0, cut.i1], [30, 59]); assert.deepEqual(E.restoreRuns(cut, new Set(Array.from({length: all.slices}, (_, i) => i))), [], 'recoupé après le calcul : rien à refaire');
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
