'use strict';
/**
 * 🖌 Carte à dessiner — sept outils « façon QGIS 3 » (assets/js/heritage-carte-libre-qgis3.js) :
 *     node tests/test-carte-libre-qgis3.js        (CL_NOBROWSER=1 : sans la partie navigateur)
 * 1. Sans navigateur : ✂️ opérations entre zones (trous, plusieurs morceaux, cas dégénérés, surfaces), points et traits coupés ;
 *    ⛰ pentes et orientation sur une surface connue ; ☀️ position du Soleil (valeurs de référence de la NOAA), ombre sur un relief inventé,
 *    heures de soleil ; 🌡 inverse de la distance exacte aux relevés, triangulation exacte pour un plan ; 🌍 projections (aller-retour,
 *    points de référence, surfaces justes, globe) et ancienne carte dessinée à l'identique ; 📄 PDF géolocalisé relu par pdf-lib ;
 *    🗺 MBTiles relu par SQLite de PHP ; ▦ grille (surfaces, comptes) ; traductions.
 * 2. Navigateur (Playwright) : 1440 px clair et 390 px sombre : chaque outil, ↶ Annuler, consultation en lecture seule, rien ne déborde,
 *    aucune erreur JavaScript. Serveur PHP de l'essai : port 20931.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const PORT = 20931;
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const J = x => JSON.parse(JSON.stringify(x));
const near = (a, b, eps, m) => assert.ok(Math.abs(a - b) <= eps, `${m || ''} : ${a} ≠ ${b} (± ${eps})`);

/* ── 1. Bac à sable ── */
const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, Math, JSON, Date, Promise, TextDecoder, TextEncoder, Blob, Response};
sb.window.LCNDA_APP = {api: async () => ({points: []})};
sb.window.LCNDA_EXT = {};
sb.window.LCNDA_SHEET = require(path.join(appRoot, 'assets/js/app-tableur-engine.js'));
vm.createContext(sb);
const load = f => vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-libre.js', 'heritage-carte-libre-outils.js', 'heritage-carte-libre-sig.js']) { try { load(f); } catch (e) { if (f !== 'heritage-diagram-cartes.js') throw e; } }
const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, S = ext.carteLibreSig;
const norm = svg => svg.replace(/\bcl[0-9a-z]+-/g, 'clX-');
const OLD = {title: 'Valombre', view: {bbox: [1.18, 45.76, 1.42, 45.92]}, layers: [{id: 'z', type: 'source', name: 'Zone', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.2, 45.8], [1.4, 45.8], [1.4, 45.9], [1.2, 45.8]]]}, properties: {name: 'MAZAUD'}}]}, style: {role: 'land'}}]};
const before = norm(C.renderSync(C.normalize(OLD))), beforeL93 = norm(C.renderSync(C.normalize({...OLD, view: {...OLD.view, projection: 'lambert93'}})));
load('heritage-carte-libre-qgis3.js');
const Q = ext.carteLibreQgis3;
const PC = require(path.join(appRoot, 'assets/vendor/polygon-clipping/polygon-clipping.umd.min.js'));
const PDFLib = require(path.join(appRoot, 'assets/vendor/pdf-lib/pdf-lib.min.js'));
const F = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
const FCx = features => ({type: 'FeatureCollection', features});
const ring = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const sq = (x0, y0, x1, y1, p = {}) => F({type: 'Polygon', coordinates: [ring(x0, y0, x1, y1)]}, p);
const haOf = (x0, y0, x1, y1) => S.geomAreaKm2({type: 'Polygon', coordinates: [ring(x0, y0, x1, y1)]}) * 100;
const pt = (x, y, p = {}) => F({type: 'Point', coordinates: [x, y]}, p);

const sandbox = async () => {
    await t('✂️ zones : ∩ ∪ ∖ ⊕ avec les surfaces justes (ha), trous, zones en plusieurs morceaux, champs des deux calques', async () => {
        const A = FCx([sq(1, 45, 1.2, 45.2, {name: 'Forêt MAZAUD'})]), B = FCx([sq(1.1, 45.1, 1.3, 45.3, {name: 'Commune VALOMBRE', code: 87})]);
        const i = await Q.overlay(PC, 'inter', A, B); assert.equal(i.n, 1); near(i.ha, haOf(1.1, 45.1, 1.2, 45.2), 1, '∩');
        assert.equal(i.fc.features[0].properties.name, 'Forêt MAZAUD'); assert.equal(i.fc.features[0].properties.name_2, 'Commune VALOMBRE'); assert.equal(i.fc.features[0].properties.code, 87);
        const u = await Q.overlay(PC, 'union', A, B); near(u.ha, haOf(1, 45, 1.2, 45.2) + haOf(1.1, 45.1, 1.3, 45.3) - haOf(1.1, 45.1, 1.2, 45.2), 2, '∪');
        const d = await Q.overlay(PC, 'diff', A, B); near(d.ha, haOf(1, 45, 1.2, 45.2) - haOf(1.1, 45.1, 1.2, 45.2), 2, '∖');
        const x = await Q.overlay(PC, 'xor', A, B); near(x.ha, u.ha - i.ha, 2, '⊕ = ∪ − ∩'); assert.deepEqual([...new Set(x.fc.features.map(f => f.properties.cote))].sort(), ['A', 'B']);
        // un trou : la couronne ∩ un carré qui couvre le trou → seulement la couronne
        const donut = FCx([F({type: 'Polygon', coordinates: [ring(0, 45, 1, 46), ring(.25, 45.25, .75, 45.75)]}, {name: 'Couronne'})]);
        const di = await Q.overlay(PC, 'inter', donut, FCx([sq(.2, 45.2, .8, 45.8)])); near(di.ha, haOf(.2, 45.2, .8, 45.8) - haOf(.25, 45.25, .75, 45.75), 3, 'le trou n’est pas compté');
        // plusieurs morceaux
        const multi = FCx([F({type: 'MultiPolygon', coordinates: [[ring(0, 45, .1, 45.1)], [ring(.5, 45, .6, 45.1)]]}, {name: 'Deux bois'})]);
        const mi = await Q.overlay(PC, 'inter', multi, FCx([sq(-1, 44, 2, 46)])); near(mi.ha, haOf(0, 45, .1, 45.1) + haOf(.5, 45, .6, 45.1), 2, 'les deux morceaux'); assert.equal(mi.fc.features[0].geometry.type, 'MultiPolygon');
    });
    await t('✂️ cas dégénérés : bords qui se touchent, zones identiques, anneau non fermé, points répétés, sommets en trop ; refus clairs', async () => {
        const A = FCx([sq(0, 45, 1, 46)]);
        assert.equal((await Q.overlay(PC, 'inter', A, FCx([sq(1, 45, 2, 46)]))).n, 0, 'bord commun : rien en commun');
        near((await Q.overlay(PC, 'union', A, FCx([sq(1, 45, 2, 46)]))).ha, haOf(0, 45, 2, 46), 3, 'bord commun : réunis en un');
        assert.equal((await Q.overlay(PC, 'diff', A, FCx([sq(0, 45, 1, 46)]))).n, 0, 'identiques : rien ne reste');
        near((await Q.overlay(PC, 'inter', A, FCx([sq(0, 45, 1, 46)]))).ha, haOf(0, 45, 1, 46), 2, 'identiques : tout');
        const open = FCx([F({type: 'Polygon', coordinates: [[[0, 45], [0, 45], [.5, 45], [.5, 45.5], [0, 45.5]]]})]); // non fermé, point répété
        near((await Q.overlay(PC, 'inter', open, A)).ha, haOf(0, 45, .5, 45.5), 2, 'anneau réparé');
        const spike = FCx([F({type: 'Polygon', coordinates: [[[0, 45], [1, 45], [1, 45], [1, 46], [.5, 46], [0, 46], [0, 45]]]})]);
        near((await Q.overlay(PC, 'inter', spike, A)).ha, haOf(0, 45, 1, 46), 2, 'sommet en double');
        await assert.rejects(() => Q.overlay(PC, 'inter', FCx([pt(0, 0)]), FCx([pt(1, 1)])), /zones/);
        await assert.rejects(() => Q.overlay(PC, 'union', FCx([pt(.5, 45.5)]), A), /Réunir/);
        await assert.rejects(() => Q.overlay(PC, 'inter', A, A, {maxVerts: 5}), /Trop lourd/);
        let stopped = false; await assert.rejects(() => Q.overlay(PC, 'diff', FCx([sq(0, 45, 1, 46), sq(2, 45, 3, 46)]), A, {tick: async () => { stopped = true; throw new Error('Arrêté.'); }}), /Arrêté/); assert.ok(stopped, '■ Arrêter interrompt');
        const evil = JSON.parse('{"__proto__": {"pollue": 1}, "constructor": 2, "nom": "x"}');
        const m = Q.mergeProps(evil, evil); assert.equal(m.pollue, undefined); assert.equal(({}).pollue, undefined); assert.equal(m.nom, 'x'); assert.equal(m.nom_2, 'x');
    });
    await t('✂️ points dans les zones (∩ / ∖) et traits coupés au bord, longueur en km', async () => {
        const Z = FCx([sq(0, 45, 1, 46, {name: 'Paroisse LACOMBE'})]), P = FCx([pt(.5, 45.5, {name: 'DURAND'}), pt(2, 45.5, {name: 'VALOMBRE'})]);
        const i = await Q.overlay(PC, 'inter', P, Z); assert.deepEqual(J(i.fc.features.map(f => f.properties.name)), ['DURAND']); assert.equal(i.fc.features[0].properties.name_2, 'Paroisse LACOMBE');
        const sw = await Q.overlay(PC, 'inter', Z, P); assert.equal(sw.swapped, true, 'zones puis points : retournés'); assert.equal(sw.n, 1);
        assert.deepEqual(J((await Q.overlay(PC, 'diff', P, Z)).fc.features.map(f => f.properties.name)), ['VALOMBRE']);
        const L = FCx([F({type: 'LineString', coordinates: [[-1, 45.5], [2, 45.5]]}, {name: 'Chemin'})]);
        const li = await Q.overlay(PC, 'inter', L, Z); assert.equal(li.fc.features[0].geometry.type, 'LineString'); assert.deepEqual(J(li.fc.features[0].geometry.coordinates.map(c => c[0])), [0, 1]);
        near(li.km, S.lineKm([[0, 45.5], [1, 45.5]]), .01, 'longueur dedans');
        const lo = await Q.overlay(PC, 'diff', L, Z); assert.equal(lo.fc.features[0].geometry.type, 'MultiLineString'); assert.equal(lo.fc.features[0].geometry.coordinates.length, 2, 'deux morceaux dehors');
        const hole = FCx([F({type: 'Polygon', coordinates: [ring(0, 45, 1, 46), ring(.4, 45.4, .6, 45.6)]})]);
        assert.equal((await Q.overlay(PC, 'inter', L, hole)).fc.features[0].geometry.coordinates.length, 2, 'le trait sort par le trou');
    });
    await t('⛰ pentes et orientation (Horn) sur des plans connus : 10 % vers l’ouest, 20 % vers le sud, plat', () => {
        const mk = f => { const R = {rows: 21, cols: 21, s: 45, n: 45.02, w: 1, e: 1.03, z: []}; const dLat = (R.n - R.s) / 20, dLon = (R.e - R.w) / 20;
            for (let r = 0; r < 21; r++) for (let c = 0; c < 21; c++) { const lat = R.n - r * dLat, east = c * dLon * Math.PI / 180 * 6371008.8 * Math.cos(lat * Math.PI / 180), north = (lat - R.s) * Math.PI / 180 * 6371008.8; R.z.push(f(east, north)); } return R; };
        const at = (R, sa, k) => sa[k][10 * 21 + 10];
        let R = mk(e => 100 + .1 * e), sa = Q.slopeAspect(R); near(at(R, sa, 'slope'), 10, .05, 'pente 10 %'); near(at(R, sa, 'aspect'), 270, .2, 'monte vers l’est : regarde l’ouest');
        R = mk((e, nn) => 300 + .2 * nn); sa = Q.slopeAspect(R); near(at(R, sa, 'slope'), 20, .05, 'pente 20 %'); near(at(R, sa, 'aspect'), 180, .2, 'monte vers le nord : regarde le sud');
        R = mk((e, nn) => 50 - .05 * e - .05 * nn); sa = Q.slopeAspect(R); near(at(R, sa, 'slope'), 7.071, .05, 'diagonale'); near(at(R, sa, 'aspect'), 45, .3, 'regarde le nord-est');
        R = mk(() => 12); sa = Q.slopeAspect(R); assert.equal(at(R, sa, 'slope'), 0); assert.ok(Number.isNaN(at(R, sa, 'aspect')), 'plat : pas d’orientation');
        assert.equal(Q.aspectClass(0), 0); assert.equal(Q.aspectClass(180), 4); assert.equal(Q.aspectClass(350), 0); assert.equal(Q.slopeClass(12), 2); assert.equal(Q.slopeClass(80), 5);
        const ras = Q.rasterOf(R, () => [1, 2, 3, 255]); assert.equal(ras.rgba.length, 21 * 21 * 4); assert.ok(ras.bbox[0] < 1 && ras.bbox[2] > 1.03, 'une demi-case de marge');
    });
    await t('☀️ position du Soleil : valeurs de référence de la NOAA (déclinaison, équation du temps, midi, lever)', () => {
        near(Q.sunPosition(Date.UTC(2024, 5, 20, 20, 51), 45, 0).declination, 23.44, .02, 'solstice de juin 2024');
        near(Q.sunPosition(Date.UTC(2024, 2, 20, 3, 6), 45, 0).declination, 0, .02, 'équinoxe de mars 2024');
        near(Q.sunPosition(Date.UTC(2024, 10, 3, 12), 45, 0).eqTime, 16.4, .25, 'équation du temps le 3 novembre');
        near(Q.sunPosition(Date.UTC(2024, 1, 11, 12), 45, 0).eqTime, -14.2, .25, 'équation du temps le 11 février');
        const noon = Q.utcOf(2024, 3, 20, 12, 'solaire', 0); const p = Q.sunPosition(noon, 45, 0, {refraction: false}); near(p.elevation, 45, .2, 'midi solaire à l’équinoxe, 45° N'); near(p.azimuth, 180, .5, 'plein sud');
        const rise = Q.sunPosition(Date.UTC(2024, 5, 21, 3, 47), 48.8566, 2.3522, {refraction: false}); near(rise.elevation, -.833, .25, 'lever à Paris le 21 juin à 5 h 47 (heure d’été)'); assert.ok(rise.azimuth > 45 && rise.azimuth < 60, 'au nord-est : ' + rise.azimuth);
        assert.equal(Q.frOffset(2024, 7, 14), 2); assert.equal(Q.frOffset(2024, 12, 25), 1); assert.equal(Q.frOffset(2024, 3, 31), 2); assert.equal(Q.frOffset(2024, 3, 30), 1);
        near(Q.hourIn(Q.utcOf(2024, 6, 21, 9.5, 'france', 2), 2024, 6, 21, 'france', 2), 9.5, 1e-9, 'aller-retour de l’heure');
    });
    await t('☀️ ombre sur un relief inventé : un mur à l’est cache le Soleil du matin, pas celui du soir ; heures de soleil', async () => {
        const R = {rows: 41, cols: 81, s: 45, n: 45.02, w: 1, e: 1.06, z: []}; for (let r = 0; r < 41; r++) for (let c = 0; c < 81; c++) R.z.push(c >= 60 && c <= 62 ? 500 : 100);
        const z0 = 101; assert.equal(Q.horizonBlocked(R, 20, 50, z0, 10, 90), true, 'Soleil bas à l’est : caché par le mur');
        assert.equal(Q.horizonBlocked(R, 20, 50, z0, 10, 270), false, 'Soleil à l’ouest : rien ne le cache');
        assert.equal(Q.horizonBlocked(R, 20, 50, z0, 80, 90), false, 'Soleil haut : il passe au-dessus');
        assert.equal(Q.horizonBlocked(R, 20, 20, z0, 2, 90), true, 'loin du mur, Soleil très bas : caché aussi');
        const sh = await Q.shadowMap(R, {elevation: 10, azimuth: 90});
        assert.equal(sh[20 * 81 + 55], 1, 'juste à l’ouest du mur : ombre portée'); assert.equal(sh[20 * 81 + 70], 0, 'à l’est du mur : soleil'); assert.equal(sh[20 * 81 + 63], 0, 'face est du mur : soleil');
        assert.equal(sh[20 * 81 + 59], 2, 'face ouest du mur : versant à l’ombre');
        assert.ok((await Q.shadowMap(R, {elevation: -3, azimuth: 90})).every(v => v === 3), 'nuit partout');
        const lon = R.w + 50 * (R.e - R.w) / 80, h = Q.sunHours(R, lon, 45.01, 2024, 6, 21, {mode: 'solaire'});
        assert.ok(h.minutes > 0 && h.minutes < h.sky, `le mur prend des heures de soleil : ${h.minutes} sur ${h.sky}`); assert.ok(h.intervals[0][0] > h.rise, 'le Soleil arrive après son lever'); near(h.sky / 60, 15.5, .6, 'durée du jour le 21 juin à 45° N');
    });
    await t('🌡 inverse de la distance exacte à chaque relevé ; triangulation exacte pour un plan ; rien hors de l’enveloppe ; zone', async () => {
        const P = [{x: 0, y: 0, v: 4}, {x: 10, y: 0, v: 9}, {x: 5, y: 8, v: 14}, {x: 2, y: 6, v: 11}];
        P.forEach(p => assert.equal(Q.idwAt(P, p.x, p.y, 2), p.v, 'exact au relevé'));
        const m = Q.idwAt(P, 4, 3, 2); assert.ok(m > 4 && m < 14, 'entre le min et le max');
        // la grille : 4 × 4 cases centrées exactement sur les relevés
        const bbox = [1, 45, 1.04, 45.04], pts = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) pts.push({lon: 1 + (c + .5) * .01, lat: 45.04 - (r + .5) * .01, v: r * 10 + c});
        const g = await Q.interpolateGrid(pts, {bbox, cols: 4, rows: 4, method: 'idw', power: 3}); g.forEach((v, i) => near(v, pts[i].v, 1e-6, 'case ' + i));
        const lin = (x, y) => 2 * (x - 100) + 3 * (y - 4500) + 1, rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
        const tp = Array.from({length: 40}, () => { const lon = 1 + rnd() * .1, lat = 45 + rnd() * .1; return {lon, lat, v: lin(lon * 100, lat * 100)}; });
        assert.ok(Q.delaunay(tp.map(p => ({x: p.lon, y: p.lat}))).length >= 40, 'triangles');
        const tb = [1, 45, 1.1, 45.1], tg = await Q.interpolateGrid(tp, {bbox: tb, cols: 30, rows: 30, method: 'tin'}); let k = 0, nan = 0;
        tg.forEach((v, i) => { if (!Number.isFinite(v)) { nan++; return; } const r = Math.floor(i / 30), c = i % 30, lon = 1 + (c + .5) * .1 / 30, lat = 45.1 - (r + .5) * .1 / 30; near(v, lin(lon * 100, lat * 100), 1e-4, 'plan reproduit (nombres à 7 chiffres)'); k++; });
        assert.ok(k > 500 && nan > 0, `dedans ${k}, dehors ${nan}`);
        const zg = await Q.interpolateGrid(pts, {bbox, cols: 4, rows: 4, zone: [{polys: [[ring(1, 45, 1.02, 45.04)]], box: [1, 45, 1.02, 45.04]}]}); assert.ok(Number.isNaN(zg[3]) && Number.isFinite(zg[0]), 'découpée à la zone');
        assert.deepEqual(J(Q.numericFields(FCx([pt(0, 0, {t: '12,5', nom: 'MAZAUD', a: 3})]))).sort(), ['a', 't']);
        await assert.rejects(() => Q.interpolateGrid([pts[0]], {bbox, cols: 4, rows: 4, method: 'tin'}), /3 points/);
    });
    await t('🌍 projections : aller-retour, Lambert-93 (méridien de 3° E droit), surfaces justes, Equal Earth en entier, globe sans NaN', () => {
        for (const ty of ['mercator', 'lambert93', 'laea', 'equalearth', 'ortho@3,46']) {
            const pr = C.project([-5, 41, 10, 51.5], 900, 620, ty);
            for (const [lo, la] of [[2.35, 48.85], [-1.68, 48.11], [5.37, 43.3], [7.75, 48.58]]) { const q = pr.p(lo, la), b = pr.inv(q[0], q[1]); near(b[0], lo, 1e-6, ty + ' lon'); near(b[1], la, 1e-6, ty + ' lat'); }
        }
        const l = C.project([-5, 41, 10, 51.5], 900, 620, 'lambert93'); near(l.p(3, 43)[0], l.p(3, 50)[0], 1e-6, 'le méridien de 3° E est droit en Lambert-93');
        assert.ok(Math.abs(l.p(-4, 43)[0] - l.p(-4, 50)[0]) > 5, 'les autres penchent');
        for (const ty of ['laea', 'equalearth']) { const pr = C.project([-10, 35, 30, 65], 900, 620, ty), area = (lo, la) => { const a = pr.p(lo, la), b = pr.p(lo + 1, la), c = pr.p(lo + 1, la + 1), d = pr.p(lo, la + 1); return Math.abs((a[0] * b[1] - b[0] * a[1]) + (b[0] * c[1] - c[0] * b[1]) + (c[0] * d[1] - d[0] * c[1]) + (d[0] * a[1] - a[0] * d[1])) / 2; };
            const sph = la => Math.sin((la + 1) * Math.PI / 180) - Math.sin(la * Math.PI / 180); near(area(5, 60) / area(5, 40), sph(60) / sph(40), .006, ty + ' : surfaces justes'); }
        const w = C.project([-180, -85, 180, 85], 900, 620, 'equalearth'); assert.ok(w.view[3] - w.view[1] > 150, 'planisphère : la vue couvre le monde ' + JSON.stringify(w.view));
        const g = C.project([-180, -85, 180, 85], 900, 620, 'ortho@3,46'); near(g.p(3, 46)[0], 450, 1e-6); near(g.p(3, 46)[1], 310, 1e-6);
        const far = g.p(-177, -46); assert.ok(far.every(Number.isFinite), 'derrière le globe : posé sur le bord'); near(Math.hypot(far[0] - 450, far[1] - 310), 310, 1, 'sur le bord du disque');
        assert.ok(g.inv(0, 0).every(Number.isFinite), 'un coin hors du globe : pas de NaN');
        const fc = FCx([pt(3, 46), pt(-177, -46), sq(-179, -50, -170, -40)]); assert.equal(Q.globeFilter(fc, {}, {spec: {view: {projection: 'ortho@3,46', bbox: [-180, -85, 180, 85]}}}).features.length, 1, 'ce qui est derrière n’est pas dessiné');
        const svg = C.renderSync(C.normalize({...OLD, view: {bbox: [-180, -85, 180, 85], projection: 'ortho@3,46'}})); assert.ok(!/NaN/.test(svg), 'pas de NaN dans le dessin du globe'); assert.ok(/data-q3-globe/.test(svg), 'le bord du globe');
        assert.ok(/data-q3-scalenote/.test(svg), 'note « échelle juste au centre »'); assert.ok(/rotate\(/.test(norm(C.renderSync(C.normalize({...OLD, view: {bbox: [-5, 41, 10, 51.5], projection: 'lambert93'}, deco: {north: {x: 840, y: 60}}})))), 'le nord penche en Lambert-93 au bord est');
    });
    await t('🌍 une carte existante se dessine à l’identique (projection par défaut), les fonds en tuiles sont cachés hors projection du web', () => {
        assert.equal(norm(C.renderSync(C.normalize(OLD))), before, 'carte par défaut identique, avec le module chargé');
        assert.equal(norm(C.renderSync(C.normalize({...OLD, view: {...OLD.view, projection: 'lambert93'}}))).replace(/<text data-q3-scalenote[^>]*>[^<]*<\/text>/, ''), beforeL93, 'Lambert-93 : seulement la note sur l’échelle en plus');
        C.registerSource('essai-tuiles', {label: 'Tuiles', kind: 'image', needsNet: true, bbox: true, loadSync: () => ({type: 'FeatureCollection', features: [], image: {tiles: [{href: 'data:image/png;base64,AA', bbox: [1.18, 45.76, 1.42, 45.92]}]}})});
        const sp = {...OLD, layers: [{id: 'tu', type: 'source', source: 'essai-tuiles', name: 'Fond', style: {}}, ...OLD.layers]};
        assert.ok(/<image/.test(C.renderSync(C.normalize(sp))), 'projection du web : le fond est là');
        const svg = C.renderSync(C.normalize({...sp, view: {...sp.view, projection: 'laea'}}), {tool: true}); assert.ok(!/<image/.test(svg), 'surfaces justes : le fond en tuiles est caché'); assert.ok(/data-q3-tilenote/.test(svg), 'avec la raison');
    });
    await t('▦ grille : carrés de 5 km (25 km² chacun), hexagones, comptes des points, zone et découpe au bord', async () => {
        const bbox = [1.1, 45.7, 1.5, 45.95];
        const sqr = await Q.makeGrid({bbox, shape: 'square', km: 5}); assert.ok(sqr.cells > 20 && sqr.cells < 60, 'cases : ' + sqr.cells);
        sqr.fc.features.forEach(f => near(f.properties.surface_ha, 2500, 2500 * .004, 'carré de 5 km'));
        const hex = await Q.makeGrid({bbox, shape: 'hex', km: 5}); hex.fc.features.forEach(f => near(f.properties.surface_ha, 2500 * Math.sqrt(3) / 2, 25, 'hexagone de 5 km'));
        for (const g of [sqr, hex]) { // un point au centre de chaque case, deux dans la première
            const cen = g.fc.features.map(f => { const r = f.geometry.coordinates[0]; const c = r.slice(0, -1).reduce((a, q) => [a[0] + q[0], a[1] + q[1]], [0, 0]); return [c[0] / (r.length - 1), c[1] / (r.length - 1)]; });
            const r = await Q.makeGrid({bbox, shape: g === hex ? 'hex' : 'square', km: 5, points: [...cen, cen[0], [40, 10]]});
            assert.deepEqual(J(r.fc.features.map(f => f.properties.n)), J(cen.map((_, i) => (i ? 1 : 2))), (g === hex ? 'hexagones' : 'carrés') + ' : un point par case, deux dans la première');
        }
        const zone = [{polys: [[ring(1.2, 45.75, 1.3, 45.85)]], box: [1.2, 45.75, 1.3, 45.85]}];
        const z = await Q.makeGrid({bbox: zone[0].box, shape: 'square', km: 2, zone}); const zc = await Q.makeGrid({bbox: zone[0].box, shape: 'square', km: 2, zone, clip: true, PC});
        assert.equal(z.cells, zc.cells); near(zc.fc.features.reduce((s2, f) => s2 + f.properties.surface_ha, 0), haOf(1.2, 45.75, 1.3, 45.85), 5, 'découpées au bord : la surface de la zone');
        await assert.rejects(() => Q.makeGrid({bbox: [-5, 41, 10, 51], km: 1}), /Trop de cases/);
    });
    await t('📄 PDF géolocalisé : /VP /Measure /GEO avec /GPTS (lat, lon des coins), /LPTS et /GCS, relu par pdf-lib', async () => {
        const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
        const corners = {bl: [1.18, 45.76], tl: [1.18, 45.92], tr: [1.42, 45.92], br: [1.42, 45.76]};
        const bytes = await Q.geoPdf(PDFLib, {image: new Uint8Array(png), pw: 675, ph: 465, corners, title: 'Valombre'});
        const doc = await PDFLib.PDFDocument.load(bytes), page = doc.getPage(0), N = k => PDFLib.PDFName.of(k);
        const vp = page.node.lookup(N('VP'), PDFLib.PDFArray).lookup(0, PDFLib.PDFDict), me = vp.lookup(N('Measure'), PDFLib.PDFDict);
        assert.equal(String(vp.get(N('Type'))), '/Viewport'); assert.equal(String(me.get(N('Subtype'))), '/GEO');
        const gp = me.lookup(N('GPTS'), PDFLib.PDFArray).asArray().map(x => x.asNumber()); assert.deepEqual(gp, [45.76, 1.18, 45.92, 1.18, 45.92, 1.42, 45.76, 1.42]);
        assert.deepEqual(me.lookup(N('LPTS'), PDFLib.PDFArray).asArray().map(x => x.asNumber()), [0, 0, 0, 1, 1, 1, 1, 0]);
        assert.match(me.lookup(N('GCS'), PDFLib.PDFDict).lookup(N('WKT')).decodeText(), /^GEOGCS\["WGS 84"/);
        assert.deepEqual(vp.lookup(N('BBox'), PDFLib.PDFArray).asArray().map(x => x.asNumber()), [0, 0, 675, 465]);
    });
    await t('🗺 MBTiles : un vrai fichier SQLite (relu par PHP) : metadata, tuiles en TMS, tuiles identiques gardées une fois', () => {
        assert.equal(Q.tilesCount([1.18, 45.76, 1.42, 45.92], 12, 12), (() => { const r = Q.tileRange([1.18, 45.76, 1.42, 45.92], 12); return (r.x1 - r.x0 + 1) * (r.y1 - r.y0 + 1); })());
        const r = Q.tileRange([1.18, 45.76, 1.42, 45.92], 10); assert.deepEqual([r.x0, r.y0], [515, 364], 'tuile de Limoges au zoom 10');
        const b = Q.tileBBox(515, 364, 10); assert.ok(b[0] <= 1.18 && b[2] >= 1.18 && b[1] < 45.92 && b[3] > 45.76);
        const big = new Uint8Array(9000).map((_, i) => i % 251), tiles = [{z: 10, x: 515, y: 364, data: big}, {z: 10, x: 516, y: 364, data: big.slice()}, {z: 11, x: 1031, y: 727, data: new Uint8Array([1, 2, 3])}];
        const db = Q.mbtilesFile(tiles, {name: 'Valombre', bounds: '1.18,45.76,1.42,45.92', minzoom: 10, maxzoom: 11});
        assert.equal(Buffer.from(db.slice(0, 15)).toString(), 'SQLite format 3');
        const php = spawnSync('php', ['-m'], {encoding: 'utf8'}); if (php.status !== 0 || !/pdo_sqlite/i.test(php.stdout)) { console.log('  … pas de PDO SQLite : relecture sautée'); return; }
        const f = path.join(os.tmpdir(), `lcnda-q3-${process.pid}.mbtiles`); fs.writeFileSync(f, db);
        const o = JSON.parse(spawnSync('php', ['-r', `$p = new PDO('sqlite:' . $argv[1]); echo json_encode(['ic' => $p->query('PRAGMA integrity_check')->fetchColumn(), 'meta' => $p->query('SELECT name, value FROM metadata')->fetchAll(PDO::FETCH_KEY_PAIR),
            'tiles' => $p->query('SELECT zoom_level, tile_column, tile_row, length(tile_data) FROM tiles ORDER BY zoom_level, tile_column')->fetchAll(PDO::FETCH_NUM), 'images' => (int) $p->query('SELECT count(*) FROM images')->fetchColumn(),
            'one' => bin2hex($p->query('SELECT tile_data FROM tiles WHERE zoom_level = 11')->fetchColumn())]);`, f], {encoding: 'utf8'}).stdout || '{}');
        fs.rmSync(f, {force: true});
        assert.equal(o.ic, 'ok'); assert.equal(o.meta.format, 'png'); assert.equal(o.meta.name, 'Valombre'); assert.equal(o.meta.minzoom, '10'); assert.equal(o.meta.bounds, '1.18,45.76,1.42,45.92');
        assert.deepEqual(o.tiles, [[10, 515, 1023 - 364, 9000], [10, 516, 1023 - 364, 9000], [11, 1031, 2047 - 727, 3]], 'rangées en TMS'); assert.equal(o.images, 2, 'tuiles identiques gardées une fois'); assert.equal(o.one, '010203');
    });
    await t('traductions : chaque T(« … ») et chaque libellé d’outil est traduit (en, es, de, it, pt, pl, nl) ; ni eval ni Function', () => {
        const js = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-carte-libre-qgis3.js'), 'utf8'), keys = new Set();
        for (const m of js.matchAll(/\bT\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, '\''));
        for (const m of js.matchAll(/\['q3-[a-z]+', '[^']*', '([^']+)', '([^']+)'/g)) { keys.add(m[1]); keys.add(m[2]); }
        for (const m of js.matchAll(/(?:pc|PROJS[^\n]*?)\(\s*'([^']+)', '([^']+)'\)/g)) { keys.add(m[1]); keys.add(m[2]); }
        const lists = ['ops', 'PROJS', 'SLOPE_CLASSES', 'ASPECTS', 'SHADE'];
        for (const l of lists) { const i = js.indexOf(`const ${l} = [`); if (i < 0) continue; const seg = js.slice(i, js.indexOf('];', i)); for (const m of seg.matchAll(/'((?:[^'\\]|\\.)*)'/g)) if (!/^(#[0-9a-f]{3,6}|inter|union|diff|xor|auto|lambert93|laea|equalearth|ortho)$/.test(m[1])) keys.add(m[1]); }
        for (const m of js.matchAll(/label: '([^']+)', icon: '[^']+', hint: '([^']+)'/g)) { keys.add(m[1]); keys.add(m[2]); }
        assert.ok(keys.size > 150, 'textes trouvés : ' + keys.size);
        for (const lang of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) { const d = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n', lang + '.json'), 'utf8')); const miss = [...keys].filter(k => !(k in d)); assert.deepEqual(miss, [], lang + ' : textes sans traduction'); }
        assert.ok(!/\beval\s*\(|new Function\s*\(/.test(js), 'ni eval ni Function');
        assert.ok(fs.existsSync(path.join(appRoot, 'assets/vendor/polygon-clipping/LICENSE.md')) && /MIT/.test(fs.readFileSync(path.join(appRoot, 'assets/vendor/polygon-clipping/LICENSE.md'), 'utf8')), 'licence libre livrée');
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1', LCNDA_TEST_CL_DIR: path.join(d, 'site')});
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD"], ["Marie", "LACOMBE"], ["Louis", "DURAND"], ["Rose", "VALOMBRE"], ["Paul", "MAZAUD"], ["Anne", "DURAND"]] as [$f, $l]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $k % 2 ? "female" : "male"]); $p = (int) $pdo->lastInsertId();
  foreach ([["BIRT", 1760 + $k * 17], ["DEAT", 1820 + $k * 13], ["RESI", 1790 + $k * 14]] as $j => [$t, $y]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag($t), (string) $y, $y, "$y-01-01", $pl[($k + $j) % 3]]);
  $k++; }
echo "ok";`;
/** une grille d'altitude .asc inventée autour de Valombre (une colline, un mur à l'est) */
const ASC = (() => { const nc = 60, nr = 40, out = [`ncols ${nc}`, `nrows ${nr}`, 'xllcorner 1.18', 'yllcorner 45.76', 'cellsize 0.004', 'NODATA_value -9999'];
    for (let r = 0; r < nr; r++) { const row = []; for (let c = 0; c < nc; c++) row.push(Math.round(300 + 250 * Math.exp(-((c - 20) ** 2 + (r - 20) ** 2) / 90) + (c > 45 ? 200 : 0))); out.push(row.join(' ')); } return out.join('\n') + '\n'; })();
const BASE = {title: 'Valombre', view: {bbox: [1.18, 45.76, 1.42, 45.92], width: 900, height: 620}, layers: [
    {id: 'foret', type: 'source', name: 'Forêts 1760', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.2, 45.78], [1.3, 45.78], [1.3, 45.88], [1.2, 45.88], [1.2, 45.78]]]}, properties: {name: 'Bois MAZAUD'}}]}, style: {role: 'park'}, meta: {kind: 'polygons'}, visible: true},
    {id: 'commune', type: 'source', name: 'Commune', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.25, 45.8], [1.38, 45.8], [1.38, 45.9], [1.25, 45.9], [1.25, 45.8]]]}, properties: {name: 'VALOMBRE'}}]}, style: {role: 'land'}, meta: {kind: 'polygons'}, visible: true},
    {id: 'releves', type: 'points', name: 'Relevés', data: {type: 'FeatureCollection', features: [[1.22, 45.8, 4], [1.4, 45.81, 9], [1.3, 45.86, 14], [1.24, 45.9, 11], [1.36, 45.9, 6], [1.33, 45.84, 12]].map(([x, y, v], i) => ({type: 'Feature', geometry: {type: 'Point', coordinates: [x, y]}, properties: {name: ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE', 'MAZAUD', 'DURAND'][i], temperature: v}}))}, style: {size: 5}, visible: true}]};

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-q3-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true}); fs.mkdirSync(path.join(dir, 'site'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const ascFile = path.join(dir, 'valombre.asc'); fs.writeFileSync(ascFile, ASC);
    const base = `http://127.0.0.1:${PORT}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${PORT}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base), rt => rt.abort()); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreQgis3 && window.LCNDA_EXT?.carteLibreSigUi, null, {timeout: 40000}).catch(async e => {
        const w = await p.evaluate(() => ({boot: !!window.LCNDA_APP?.state?.bootstrap, cl: !!window.LCNDA_EXT?.carteLibre, q3: !!window.LCNDA_EXT?.carteLibreQgis3, ui: !!window.LCNDA_EXT?.carteLibreSigUi})).catch(() => ({})); throw new Error('page pas prête : ' + JSON.stringify(w) + ' ' + errors.join(' | ')); }); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const toolOpen = p => p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
    const toolSpec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec());
    const openBase = (p, b = BASE) => p.evaluate(x => { const C = window.LCNDA_EXT.carteLibre; C.open(C.normalize(JSON.parse(JSON.stringify(x)))); }, b).then(() => toolOpen(p));
    const tool = async (p, label) => { await p.click('.cl-tool [data-cl-cmd="tools"]'); await p.getByText(label, {exact: true}).first().click(); };
    const dlgOpen = p => p.waitForSelector('dialog.clo-dlg[open]');
    const ok = async p => { await p.click('dialog.clo-dlg[open] [data-clo-ok]'); };
    const closed = p => until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée', 40000);
    const nLayers = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length);
    const undo = async (p, n0) => { await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k, n0, '↶ retire le calque'); };
    const over = (p, sel) => p.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.right > window.innerWidth + 1 || r.left < -1 ? `${s} ${e.className} : ${e.scrollWidth}/${e.clientWidth} [${Math.round(r.left)}, ${Math.round(r.right)}]` : ''; }).filter(Boolean), sel);
    const pageFits = p => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p); await ready(p); await openBase(p);
        await t('navigateur 1440 : 🧰 Outils propose les sept outils', async () => {
            await p.click('.cl-tool [data-cl-cmd="tools"]');
            for (const l of ['Opérations entre deux calques…', 'Pentes et orientation des versants…', 'Ensoleillement et ombre du relief…', 'Surface à partir de points chiffrés…', 'Choix de la projection…', 'Emporter sur le téléphone…', 'Grille régulière en calque…']) assert.ok(await p.getByText(l, {exact: true}).count() > 0, l);
            await p.keyboard.press('Escape');
        });
        await t('navigateur : ✂️ ∩ Commun entre deux calques → un calque avec sa surface en ha ; ↶ l’enlève', async () => {
            const n0 = await nLayers(p); await tool(p, 'Opérations entre deux calques…'); await dlgOpen(p);
            await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'foret'); await p.selectOption('dialog.clo-dlg[open] [name="b"]', 'commune'); await ok(p); await closed(p);
            const s = await toolSpec(p), L = s.layers[s.layers.length - 1]; assert.equal(s.layers.length, n0 + 1); assert.match(L.name, /∩/); const ha = L.data.features[0].properties.surface_ha;
            assert.ok(ha > 2000 && ha < 4000, 'surface ' + ha); await undo(p, n0);
            await tool(p, 'Opérations entre deux calques…'); await dlgOpen(p); await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'foret'); await p.selectOption('dialog.clo-dlg[open] [name="b"]', 'commune');
            await p.check('dialog.clo-dlg[open] [name="op"][value="xor"]'); await ok(p); await closed(p); const s2 = await toolSpec(p); assert.match(s2.layers[s2.layers.length - 1].name, /⊕/); await undo(p, n0);
        });
        await t('navigateur : ⛰ pentes depuis un fichier .asc (aperçu, puis calque image avec sa légende) ; ↶', async () => {
            const n0 = await nLayers(p); await tool(p, 'Pentes et orientation des versants…'); await dlgOpen(p);
            await p.setInputFiles('dialog.clo-dlg[open] [data-q3-rfile]', ascFile); await p.check('dialog.clo-dlg[open] [name="what"][value="both"]');
            await until(p, () => { const c = document.querySelector('dialog.clo-dlg[open] [data-q3-prev]'); if (!c) return false; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 4) if (d[i]) return true; return false; }, null, 'aperçu dessiné');
            await ok(p); await closed(p); const s = await toolSpec(p); assert.equal(s.layers.length, n0 + 2, 'pentes et orientation');
            assert.ok(s.layers.slice(-2).every(L => L.type === 'image' && /^data:image\/png/.test(L.style.href) && L.style.q3legend.rows.length >= 6));
            assert.ok(await p.locator('dialog.cl-tool [data-q3-legend]').count() >= 2, 'légendes dessinées'); await undo(p, n0);
        });
        await t('navigateur : ☀️ ombre à une heure (le fichier déjà lu), ▶ la journée, heures de soleil au centre ; ↶', async () => {
            const n0 = await nLayers(p); await tool(p, 'Ensoleillement et ombre du relief…'); await dlgOpen(p);
            assert.match(await p.textContent('dialog.clo-dlg[open] [data-q3-rname]'), /valombre\.asc/); await p.check('dialog.clo-dlg[open] [name="rel"][value="file"]');
            await p.fill('dialog.clo-dlg[open] [name="hour"]', '8'); await p.dispatchEvent('dialog.clo-dlg[open] [name="hour"]', 'input');
            await until(p, () => /Soleil|couché/.test(document.querySelector('dialog.clo-dlg[open] [data-clo-msg]')?.textContent || ''), null, 'position du Soleil');
            await p.click('dialog.clo-dlg[open] [data-q3-play]'); await p.waitForTimeout(600); await p.click('dialog.clo-dlg[open] [data-q3-play]');
            assert.equal(await p.getAttribute('dialog.clo-dlg[open] [data-q3-play]', 'aria-pressed'), 'false', '▶ s’arrête');
            await p.fill('dialog.clo-dlg[open] [name="hour"]', '10'); await ok(p); await closed(p);
            let s = await toolSpec(p); assert.equal(s.layers.length, n0 + 1); assert.match(s.layers[s.layers.length - 1].name, /Ombre du relief/);
            await tool(p, 'Ensoleillement et ombre du relief…'); await dlgOpen(p); await p.check('dialog.clo-dlg[open] [name="rel"][value="file"]'); await p.check('dialog.clo-dlg[open] [name="what"][value="point"]'); await p.fill('dialog.clo-dlg[open] [name="place"]', 'centre');
            await ok(p); await closed(p); s = await toolSpec(p); const L = s.layers[s.layers.length - 1]; assert.equal(L.type, 'points'); const h = L.data.features[0].properties.heures_soleil; assert.ok(h > 5 && h < 16.5, 'heures de soleil ' + h);
            await undo(p, n0 + 1); await undo(p, n0);
        });
        await t('navigateur : 🌡 surface (triangulation puis douce) sur « temperature » ; ↶', async () => {
            const n0 = await nLayers(p); await tool(p, 'Surface à partir de points chiffrés…'); await dlgOpen(p);
            await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'releves'); await until(p, () => document.querySelector('dialog.clo-dlg[open] [data-q3-field]')?.value === 'temperature', null, 'colonne chiffrée trouvée');
            await p.check('dialog.clo-dlg[open] [name="m"][value="tin"]'); await ok(p); await closed(p); const s = await toolSpec(p), L = s.layers[s.layers.length - 1];
            assert.equal(L.type, 'image'); assert.match(L.name, /temperature/); assert.ok(L.style.q3legend.rows.length >= 3); await undo(p, n0);
        });
        await t('navigateur : ▦ grille d’hexagones de 2 km avec les relevés comptés (colorée par n) ; ↶', async () => {
            const n0 = await nLayers(p); await tool(p, 'Grille régulière en calque…'); await dlgOpen(p);
            await p.check('dialog.clo-dlg[open] [name="shape"][value="hex"]'); await p.selectOption('dialog.clo-dlg[open] [name="km"]', '2'); await p.selectOption('dialog.clo-dlg[open] [name="pts"]', 'releves');
            assert.match(await p.textContent('dialog.clo-dlg[open] [data-q3-est]'), /cases/); await ok(p); await closed(p);
            const s = await toolSpec(p), L = s.layers[s.layers.length - 1]; assert.equal(L.style.valueBy, 'n'); assert.equal(L.data.features.reduce((a, f) => a + f.properties.n, 0), 6, 'les 6 relevés comptés');
            assert.ok(await p.locator(`dialog.cl-tool [data-cl-layer="${L.id}"] path`).count() > 50, 'cases dessinées'); await undo(p, n0);
        });
        await t('navigateur : 🌍 Lambert-93 puis globe centré sur un point, puis retour à la projection du web (cadre d’avant) ; ↶', async () => {
            const b0 = (await toolSpec(p)).view.bbox;
            await tool(p, 'Choix de la projection…'); await dlgOpen(p); await p.check('dialog.clo-dlg[open] [name="pj"][value="lambert93"]'); await ok(p); await closed(p);
            assert.equal((await toolSpec(p)).view.projection, 'lambert93'); assert.ok(await p.locator('dialog.cl-tool [data-q3-scalenote]').count() === 1, 'note sur l’échelle');
            await tool(p, 'Choix de la projection…'); await dlgOpen(p); await p.check('dialog.clo-dlg[open] [name="pj"][value="ortho"]'); await p.fill('dialog.clo-dlg[open] [name="ctr"]', '46, 3'); await ok(p); await closed(p);
            const s = await toolSpec(p); assert.equal(s.view.projection, 'ortho@3,46'); assert.equal(s.view.lock, true); assert.ok(await p.locator('dialog.cl-tool [data-q3-globe]').count() === 1, 'le globe');
            assert.ok(!(await p.innerHTML('dialog.cl-tool [data-cl-map]')).includes('NaN'), 'pas de NaN');
            await tool(p, 'Choix de la projection…'); await dlgOpen(p); await p.check('dialog.clo-dlg[open] [name="pj"][value="auto"]'); await ok(p); await closed(p);
            const s2 = await toolSpec(p); assert.equal(s2.view.projection, 'auto'); assert.deepEqual(s2.view.bbox, b0, 'le cadre d’avant le globe'); assert.ok(!s2.view.lock);
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, () => /^ortho/.test(window.LCNDA_EXT.carteLibre.current().spec().view.projection), null, '↶ remet le globe');
            await p.click('.cl-tool [data-cl-cmd="undo"]'); await p.click('.cl-tool [data-cl-cmd="undo"]'); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().view.projection === 'auto', null, '↶ remet la projection du web');
        });
        await t('navigateur : 📱 PDF géolocalisé et MBTiles téléchargés (sans personne vivante), estimation avant, refus au-delà du plafond', async () => {
            await tool(p, 'Emporter sur le téléphone…'); await dlgOpen(p);
            assert.match(await p.textContent('dialog.clo-dlg[open] [data-q3-mest]'), /tuiles/);
            await p.selectOption('dialog.clo-dlg[open] [name="z0"]', '1'); await p.selectOption('dialog.clo-dlg[open] [name="z1"]', '18'); assert.equal(await p.isDisabled('dialog.clo-dlg[open] [data-q3-go="mbt"]'), true, 'plafond');
            await p.selectOption('dialog.clo-dlg[open] [name="z0"]', '11'); await p.selectOption('dialog.clo-dlg[open] [name="z1"]', '12'); assert.equal(await p.isDisabled('dialog.clo-dlg[open] [data-q3-go="mbt"]'), false);
            const [d1] = await Promise.all([p.waitForEvent('download', {timeout: 60000}), p.click('dialog.clo-dlg[open] [data-q3-go="pdf"]')]); assert.match(d1.suggestedFilename(), /\.pdf$/);
            const pdf = fs.readFileSync(await d1.path()); assert.ok(/\/GPTS/.test(pdf.toString('latin1')) && /\/Subtype \/GEO/.test(pdf.toString('latin1')), 'PDF géolocalisé');
            const [d2] = await Promise.all([p.waitForEvent('download', {timeout: 120000}), p.click('dialog.clo-dlg[open] [data-q3-go="mbt"]')]); assert.match(d2.suggestedFilename(), /\.mbtiles$/);
            const mb = fs.readFileSync(await d2.path()); assert.equal(mb.slice(0, 15).toString(), 'SQLite format 3');
            const pm = spawnSync('php', ['-m'], {encoding: 'utf8'}); if (/pdo_sqlite/i.test(pm.stdout)) { const f = path.join(dir, 'x.mbtiles'); fs.writeFileSync(f, mb);
                const o = JSON.parse(spawnSync('php', ['-r', `$p = new PDO('sqlite:' . $argv[1]); echo json_encode([$p->query('PRAGMA integrity_check')->fetchColumn(), (int) $p->query('SELECT count(*) FROM tiles')->fetchColumn(), substr(bin2hex($p->query('SELECT tile_data FROM tiles LIMIT 1')->fetchColumn()), 0, 8)]);`, f], {encoding: 'utf8'}).stdout);
                assert.equal(o[0], 'ok'); assert.ok(o[1] >= 2, 'tuiles : ' + o[1]); assert.equal(o[2], '89504e47', 'des PNG'); }
            await p.click('dialog.clo-dlg[open] [data-clo-x]'); await closed(p);
        });
        await ctx.close();
        await t('navigateur : consultation (kiosque) : aucun outil ne modifie la carte, rien ne part', async () => {
            const c2 = await newCtx({viewport: {width: 1280, height: 900}}), q = await c2.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(() => document.body.classList.add('is-kiosk')); await openBase(q); const s0 = JSON.stringify(await toolSpec(q));
                for (const l of ['Opérations entre deux calques…', 'Pentes et orientation des versants…', 'Ensoleillement et ombre du relief…', 'Surface à partir de points chiffrés…', 'Choix de la projection…', 'Emporter sur le téléphone…', 'Grille régulière en calque…']) {
                    await tool(q, l); await q.waitForTimeout(150); assert.equal(await q.locator('dialog.clo-dlg[open]').count(), 0, l + ' : pas de fenêtre'); }
                const r2 = await q.evaluate(async () => { try { await window.LCNDA_EXT.carteLibreQgis3.buildGeoPdf(window.LCNDA_EXT.carteLibre.current().spec()); return 'parti'; } catch (e) { return e.message; } });
                assert.match(r2, /consultation/, 'le PDF ne part pas'); assert.equal(JSON.stringify(await toolSpec(q)), s0, 'la carte n’a pas changé');
            } finally { await c2.close(); }
        });
        for (const theme of ['light', 'dark']) await t(`navigateur : 390 px, thème ${theme === 'dark' ? 'sombre' : 'clair'} : chaque fenêtre tient en largeur`, async () => {
            const c3 = await newCtx({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, colorScheme: theme}), q = await c3.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(th => { document.documentElement.dataset.theme = th; }, theme); await openBase(q);
                for (const fn of ['openOps', 'openSlope', 'openSun', 'openIdw', 'openProj', 'openPhone', 'openGrid']) {
                    await q.evaluate(f => window.LCNDA_EXT.carteLibreQgis3[f](window.LCNDA_EXT.carteLibre.current()), fn); await dlgOpen(q); await q.waitForTimeout(200);
                    await q.evaluate(() => document.querySelectorAll('dialog.clo-dlg[open] details').forEach(d => { d.open = true; }));
                    if (theme === 'dark') assert.notEqual(await q.evaluate(() => getComputedStyle(document.querySelector('dialog.clo-dlg[open]')).backgroundColor), 'rgb(255, 255, 255)', fn + ' : fenêtre sombre');
                    assert.deepEqual(await over(q, 'dialog.clo-dlg[open], dialog.clo-dlg[open] .clo-body, dialog.clo-dlg[open] .q3-opt, dialog.clo-dlg[open] .clo-row'), [], fn); assert.ok(await pageFits(q), fn + ' : la page ne défile pas en largeur');
                    await q.click('dialog.clo-dlg[open] [data-clo-x]'); await closed(q);
                }
            } finally { await c3.close(); }
        });
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner, 7 outils SIG : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
