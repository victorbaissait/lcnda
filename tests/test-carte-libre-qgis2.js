'use strict';
/**
 * 🖌 Carte à dessiner — vague « façon QGIS 2 » (assets/js/heritage-carte-libre-qgis2.js, heritage-carte-libre-qgis2-ui.js,
 * heritage-profil-altitude.js) :
 *     node tests/test-carte-libre-qgis2.js        (CL_NOBROWSER=1 : sans la partie navigateur)
 * 1. Sans navigateur : systèmes de coordonnées (constantes et jeux d'essai publiés par l'IGN, exemple UTM de Snyder, allers-retours,
 *    devinette .prj / ordre de grandeur), tampon, jointure par lieu, calage polynomial et plaque mince, chemin le plus facile (A*) et
 *    ce qu'on voyait (MNT synthétiques), tracer une couleur (image synthétique), suites (validation stricte, refus du JSON malveillant,
 *    étapes reconnues), couronne des points écartés, profil et tableau des distances, traductions.
 * 2. Navigateur (Playwright, 1440 clair et 390 clair / sombre) : chaque outil marche, « ↶ Annuler » défait, la consultation (kiosque)
 *    ne change rien, rien ne déborde, aucune erreur JavaScript. Serveur PHP : un port libre.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };
const near = (a, b, eps, m) => assert.ok(Math.abs(a - b) <= eps, `${m || ''} : ${a} ≠ ${b} (± ${eps})`);
const RAD = Math.PI / 180;
const J = v => JSON.parse(JSON.stringify(v)); // les tableaux du bac à sable viennent d'un autre « royaume »

/* ── 1. Bac à sable ── */
const sb = {window: {}, console, setTimeout, clearTimeout, setInterval, clearInterval, Intl, Math, JSON, Date, Promise, TextDecoder, TextEncoder, Blob, Response, DecompressionStream, CompressionStream};
sb.window.LCNDA_APP = {api: async () => ({points: []})};
sb.window.LCNDA_EXT = {};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-carte-libre.js', 'heritage-carte-libre-outils.js', 'heritage-carte-libre-sig.js', 'heritage-profil-altitude.js', 'heritage-carte-libre-qgis2.js']) {
    try { vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f}); } catch (e) { if (f !== 'heritage-diagram-cartes.js') throw e; }
}
const ext = sb.window.LCNDA_EXT, C = ext.carteLibre, O = ext.carteLibreOutils, S = ext.carteLibreSig, Q = ext.carteLibreQgis2, PA = ext.profilAltitude;
const F = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
const FCx = features => ({type: 'FeatureCollection', features});
const sq = (x0, y0, x1, y1, p = {}) => F({type: 'Polygon', coordinates: [[[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]]]}, p);
const pt = (x, y, p = {}) => F({type: 'Point', coordinates: [x, y]}, p);
/** une grille R (ligne 0 au nord) : fz(colonne, ligne) → altitude */
const grid = (rows, cols, box, fz) => { const z = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) z.push(fz(c, r)); return {rows, cols, z, w: box[0], s: box[1], e: box[2], n: box[3]}; };

const sandbox = async () => {
    await t('🧭 Lambert : constantes de l’IGN (Lambert-93, zones I à IV, II étendu) recalculées à partir des paramètres', () => {
        const K = Q.lambertConstants();
        // valeurs publiées : IGN, « Projection cartographique conique conforme de Lambert » (NT/G 71) et fiches des projections RGF93 / NTF
        const ref = {l93: [0.7256077650, 11754255.426, 12655612.0499], lz1: [0.7604059656, 11603796.977, 5657616.674], lz2: [0.7289686274, 11745793.393, 6199695.768],
            l2e: [0.7289686274, 11745793.393, 8199695.768], lz3: [0.6959127966, 11947992.525, 6791905.085], lz4: [0.6712679322, 12136281.986, 7239161.542]};
        for (const [k, [nn, c, ys]] of Object.entries(ref)) { near(K[k].n, nn, 1e-9, k + ' n'); near(K[k].c, c, .01, k + ' C'); near(K[k].ys, ys, .01, k + ' Ys'); }
        near(K.lz4.xs, 234.358, 1e-3, 'lz4 Xs');
    });
    await t('🧭 jeux d’essai de l’IGN (NT/G 71) : ALG0003, ALG0004, ALG0009, ALG0012', () => {
        const P = Q.lambertConstants().lz1;
        // ALG0003 (Lambert I) : λ = 0,145512099 rad, φ = 0,872664626 rad → X = 1 029 705,0818 m, Y = 272 723,851 m
        const [x, y] = P.fwd(0.145512099, 0.872664626); near(x, 1029705.0818, .01, 'ALG0003 X'); near(y, 272723.851, .01, 'ALG0003 Y');
        // ALG0004 (inverse) : X = 1 029 705,083, Y = 272 723,849 → λ = 0,145512099 rad, φ = 0,872664626 rad
        const [l, p] = P.inv(1029705.083, 272723.849); near(l, 0.145512099, 1e-9, 'ALG0004 λ'); near(p, 0.872664626, 1e-9, 'ALG0004 φ');
        // ALG0009 (Clarke 1880 IGN) : λ = 0,01745329248, φ = 0,02036217457, h = 100 m → X = 6 376 064,6955, Y = 111 294,6230, Z = 128 984,7250
        const g = Q.geoToXYZ(0.01745329248, 0.02036217457, 100, 'clarkeIGN'); near(g[0], 6376064.6955, .01, 'X'); near(g[1], 111294.6230, .01, 'Y'); near(g[2], 128984.7250, .01, 'Z');
        // ALG0012 : X = 6 376 064,695, Y = 111 294,623, Z = 128 984,725 → λ = 0,01745329248, φ = 0,02036217457, h = 99,9995 m
        const q = Q.xyzToGeo(6376064.695, 111294.623, 128984.725, 'clarkeIGN'); near(q[0], 0.01745329248, 1e-10, 'λ'); near(q[1], 0.02036217457, 1e-10, 'φ'); near(q[2], 99.9995, 1e-3, 'h');
    });
    await t('🧭 Lambert-93 identique à l’import d’avant, NTF → GPS (translation IGN −168, −60, +320 : 1 à 2 m), UTM : exemple de Snyder, allers-retours', () => {
        // la tour Eiffel en Lambert-93 (648 237,3 ; 6 862 271,7) → l'ancienne conversion de l'import (heritage-carte-libre-outils.js)
        const a = O.lambert93ToWgs84(648237.3, 6862271.7), b = Q.crsOf('l93').toLL(648237.3, 6862271.7); near(a[0], b[0], 1e-7, 'lon'); near(a[1], b[1], 1e-7, 'lat');
        assert.deepEqual([...Q.NTF_T], [-168, -60, 320]);
        // la tour Eiffel en Lambert II étendu : (596 914,6 ; 2 428 893,6) à ± 3 m (translation à 3 paramètres)
        const e = Q.crsOf('l2e').fromLL(2.294481, 48.858370); near(e[0], 596914.6, 3, 'L2E X'); near(e[1], 2428893.6, 3, 'L2E Y');
        // J. P. Snyder, « Map Projections — A Working Manual » (USGS 1395, 1987), exemple de Mercator transverse ellipsoïdal :
        // Clarke 1866 (a = 6 378 206,4 m ; e² = 0,00676866), φ = 40°30′ N, λ = 73°30′ O, méridien central 75° O, k0 = 0,9996
        // → x = 127 106,5 m (+ 500 000 m de fausse origine), y = 4 484 124,4 m
        const U = Q.utm(18, {a: 6378206.4, e2: 0.00676866}), [ux, uy] = U.fwd(-73.5 * RAD, 40.5 * RAD); near(ux, 627106.5, .5, 'Snyder x'); near(uy, 4484124.4, .5, 'Snyder y');
        const [il, ip] = U.inv(ux, uy); near(il / RAD, -73.5, 1e-7, 'Snyder inverse λ'); near(ip / RAD, 40.5, 1e-7, 'Snyder inverse φ');
        for (const k of ['l93', 'l2e', 'lz1', 'lz2', 'lz3', 'lz4', 'lc1', 'lc3', 'lc4', 'utm28', 'utm30', 'utm31', 'utm33', 'webmerc']) {
            const P = Q.crsOf(k); assert.ok(P, k); const ll = k === 'utm28' ? [-15.2, 28.1] : k === 'utm33' ? [14.9, 45.3] : k === 'utm30' ? [-1.5, 47.2] : [2.6, k === 'lz4' || k === 'lc4' ? 42.2 : k === 'lz1' || k === 'lc1' ? 49.8 : 46.4];
            const xy = P.fromLL(ll[0], ll[1]), back = P.toLL(xy[0], xy[1]); near(back[0], ll[0], 2e-8, k + ' lon'); near(back[1], ll[1], 2e-8, k + ' lat');
        }
        assert.equal(Q.crsList().length, 17); assert.ok(Q.crsList().every(c => c && c.label && c.epsg));
    });
    await t('🧭 deviner le système : texte du .prj (EPSG, noms ESRI), sinon l’ordre de grandeur ; « replacer » revient aux nombres du fichier', () => {
        const g = (prj, box) => Q.crsGuess(prj, box)?.key;
        assert.equal(g('PROJCS["RGF93_Lambert_93",GEOGCS["GCS_RGF_1993"]]'), 'l93');
        assert.equal(g('PROJCS["NTF_Paris_Lambert_II_etendu",GEOGCS["GCS_NTF_Paris"],PROJECTION["Lambert_Conformal_Conic"]]'), 'l2e');
        assert.equal(g('PROJCS["NTF (Paris) / Lambert zone III",AUTHORITY["EPSG","27563"]]'), 'lz3');
        assert.equal(g('PROJCS["NTF_Paris_Lambert",PARAMETER["latitude_of_origin",49.5],PARAMETER["false_northing",200000.0]]'), 'lz1');
        assert.equal(g('PROJCS["WGS_1984_UTM_Zone_30N",GEOGCS["GCS_WGS_1984"]]'), 'utm30');
        assert.equal(g('PROJCS["WGS 84 / Pseudo-Mercator",AUTHORITY["EPSG","3857"]]'), 'webmerc');
        assert.equal(g('GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984"]]'), 'wgs84');
        assert.equal(g('', [1.2, 45.7, 1.4, 45.9]), 'wgs84'); assert.equal(g('', [560000, 6520000, 580000, 6540000]), 'l93'); assert.equal(g('', [500000, 2050000, 530000, 2090000]), 'l2e');
        assert.equal(Q.crsGuess('', [500000, 2050000, 530000, 2090000]).why, 'nombres');
        // l'import (heritage-carte-libre-outils.js → crsFix) : un fichier en Lambert II étendu arrive en degrés, au bon endroit
        const xy = Q.crsOf('l2e').fromLL(1.26, 45.83), r = Q.crsFix([pt(xy[0], xy[1])], '');
        assert.equal(r.crsKey, 'l2e'); near(r.features[0].geometry.coordinates[0], 1.26, 1e-5); near(r.features[0].geometry.coordinates[1], 45.83, 1e-5);
        assert.equal(Q.crsFix([pt(648237.3, 6862271.7)], '').crs, 'Lambert-93', 'le libellé court d’avant reste');
        // replacer : lu comme du Lambert-93 alors que c'était du Lambert II étendu → on revient aux nombres puis on relit
        const wrong = FCx([pt(...Q.crsOf('l93').toLL(xy[0], xy[1] + 4.3e6))]), raw = Q.crsOf('l93').fromLL(...wrong.features[0].geometry.coordinates);
        near(raw[1], xy[1] + 4.3e6, .01, 'nombres du fichier');
        const back = Q.reproject(Q.reproject(FCx([pt(1.26, 45.83)]), 'l2e', 'l93'), 'l93', 'l2e').features[0].geometry.coordinates; near(back[0], 1.26, 2e-6); near(back[1], 45.83, 2e-6);
        assert.throws(() => Q.reproject(FCx([]), 'l93', 'nimporte'));
    });
    await t('⭕ tampon : surface juste sur la sphère (trait, point), réunion, points dedans ; carrés marchants : trous', () => {
        // trait de 0,5° de longitude à 45° N (≈ 39,36 km), 2 km de chaque côté : 2 × 2 × L + π × 2² ≈ 170 km²
        const L = 0.5 * 111.32 * Math.cos(45 * RAD), want = 4 * L + Math.PI * 4;
        const r = Q.buffer(FCx([F({type: 'LineString', coordinates: [[1, 45], [1.5, 45]]})]), 2, {points: FCx([pt(1.2, 45.01), pt(1.2, 45.05), pt(1.52, 45), pt(0.97, 45)])});
        near(r.km2, want, want * .025, 'surface'); assert.deepEqual(J(r.inside), [0, 2], 'points à moins de 2 km'); assert.equal(r.fc.features[0].properties.points, 2);
        const c = Q.buffer(FCx([pt(2, 46)]), 3); near(c.km2, Math.PI * 9, Math.PI * 9 * .03, 'disque de 3 km');
        const two = Q.buffer(FCx([pt(2, 46, {name: 'MAZAUD'}), pt(2.02, 46, {name: 'LACOMBE'})]), 2, {dissolve: false});
        assert.equal(two.fc.features.length, 2, 'sans réunir : un tampon par élément'); assert.equal(two.fc.features[0].properties.name, 'MAZAUD');
        const one = Q.buffer(FCx([pt(2, 46), pt(2.02, 46)]), 2); assert.equal(one.fc.features.length, 1, 'réunis'); assert.ok(one.km2 < two.km2, 'la partie commune compte une fois');
        // une zone (2 × 2 km environ) avec 1 km autour
        const z = Q.buffer(FCx([sq(2, 46, 2.026, 46.018)]), 1); assert.ok(z.km2 > 4 + 4 * 2 && z.km2 < 4 + 8 + Math.PI + 1.5, 'zone + 1 km : ' + z.km2);
        // un long trait est simplifié d'abord : 3 000 sommets vont vite
        const long = []; for (let i = 0; i <= 3000; i++) long.push([1 + i * 1e-4, 45 + Math.sin(i / 40) * .01]);
        const t0 = Date.now(); Q.buffer(FCx([F({type: 'LineString', coordinates: long})]), 1); assert.ok(Date.now() - t0 < 4000, 'rapide');
        // un anneau avec un trou
        const v = new Float32Array(20 * 20); for (let y = 2; y < 18; y++) for (let x = 2; x < 18; x++) v[y * 20 + x] = (x > 7 && x < 12 && y > 7 && y < 12) ? 0 : 1;
        const polys = Q.ringsToPolys(Q.contourField(v, 20, 20, .5)); assert.equal(polys.length, 1); assert.equal(polys[0].length, 2, 'contour + trou');
        assert.throws(() => Q.buffer(FCx([]), 1));
    });
    await t('🏷 jointure par lieu : chaque point reçoit le nom (ou un champ) de sa zone ; la colonne sert aux questions ; le filtre du moteur suit les données', () => {
        const zones = FCx([sq(1, 45, 2, 46, {name: 'Valombre', canton: 'Nord'}), sq(2, 45, 3, 46, {name: 'Lacombe', canton: 'Sud'})]);
        const pts = FCx([pt(1.5, 45.5, {name: 'DURAND'}), pt(2.5, 45.2, {name: 'MAZAUD'}), pt(5, 5, {name: 'VALOMBRE'})]);
        const r = Q.joinPoints(pts, zones, 'name', 'paroisse'); assert.equal(r.hit, 2); assert.deepEqual(J(r.fc.features.map(f => f.properties.paroisse)), ['Valombre', 'Lacombe', null]);
        assert.deepEqual(J(Q.joinPoints(pts, zones, 'canton', 'canton').fc.features.map(f => f.properties.canton)), ['Nord', 'Sud', null]);
        assert.equal(S.compile("paroisse = 'Valombre'").value(r.fc.features[0], 0), true, 'la colonne marche dans les ❓ questions');
        for (const bad of ['__proto__', 'constructor', '_x', '']) assert.throws(() => Q.joinPoints(pts, zones, 'name', bad), bad);
        assert.equal(Object.prototype.paroisse, undefined);
        const data = {z: zones}, L = {id: 'p', qjoin: [{zones: 'z', field: 'name', as: 'paroisse'}]};
        const out = Q.joinFilter(pts, L, {dataOf: id => data[id]}); assert.equal(out.features[1].properties.paroisse, 'Lacombe');
        assert.equal(Q.joinFilter(pts, L, {dataOf: id => data[id]}), out, 'mis en mémoire (même résultat)');
        assert.equal(Q.joinFilter(pts, {qjoin: [{zones: 'z', field: 'name', as: '__proto__'}]}, {dataOf: id => data[id]}), pts, 'nom interdit : rien');
    });
    await t('🗺 calage souple : polynôme d’ordre 2 exact sur une déformation d’ordre 2, plaque mince collée aux repères, assez de repères exigés, maillage', () => {
        const P = []; for (const px of [0, 300, 600, 900]) for (const py of [0, 230, 470, 700]) P.push({px, py, lon: 1.2 + 4e-4 * px + 3e-8 * px * py, lat: 45.9 - 3e-4 * py + 4e-8 * px * px});
        const f = Q.fitAll(P);
        assert.ok(f.affine.ok && f.poly2.ok && f.poly3.ok && f.tps.ok);
        assert.ok(f.affine.rms > 50, 'd’un bloc : écart ' + f.affine.rms); assert.ok(f.poly2.rms < .5, 'polynôme 2 : ' + f.poly2.rms); assert.ok(f.tps.rms < .01, 'plaque mince : ' + f.tps.rms);
        assert.ok(f.poly2.loo < f.affine.loo, 'contrôle (repère retiré) meilleur');
        const ev = f.poly2.model.ev(450, 175); near(ev[0], 1.2 + 4e-4 * 450 + 3e-8 * 450 * 175, 1e-6); near(ev[1], 45.9 - 3e-4 * 175 + 4e-8 * 450 * 450, 1e-6);
        const few = Q.fitAll(P.slice(0, 5)); assert.equal(few.poly2.ok, false); assert.equal(few.poly2.need, 6); assert.equal(few.poly3.need, 10); assert.equal(Q.fitAll(P.slice(0, 9)).poly3.ok, false);
        const M = Q.meshOf(f.poly2.model, 900, 700, 12); assert.equal(M.V.length, 13 * (M.ny + 1)); assert.ok(M.box[2] > M.box[0] && M.box[3] > M.box[1]);
        const tf = Q.triAffine([0, 0], [10, 0], [0, 10], [5, 5], [25, 5], [5, 25]); assert.deepEqual(J(tf.map(v => Math.round(v * 1e6) / 1e6)), [2, 0, 0, 2, 5, 5]);
    });
    await t('🥾 chemin le plus facile (A*, loi de Tobler) : un mur avec un col → le chemin passe par le col ; temps, montée, ligne droite', () => {
        const R = grid(41, 41, [1, 45, 1.2, 45.2], (c, r) => (c === 20 && !(r >= 30 && r <= 33) ? 2500 : 100));
        const res = Q.leastCostPath(R, [1.025, 45.1], [1.175, 45.1]); assert.ok(res, 'un chemin');
        assert.ok(res.pts.some(p => Math.abs(p[0] - 1.1) < 1e-6 && p[1] <= 45.0501 && p[1] >= 45.034), 'passe par le col');
        assert.ok(res.km > res.straightKm * 1.2, 'plus long que la ligne droite'); assert.equal(res.up, 0, 'pas de montée (le col est plat)');
        near(res.straightKm, 0.15 * 111.32 * Math.cos(45.1 * RAD), .05);
        // sur le plat : la vitesse de Tobler (≈ 5 km/h) ; une pente coûte
        const flat = grid(21, 21, [1, 45, 1.1, 45.1], () => 200), fr = Q.leastCostPath(flat, [1, 45.05], [1.1, 45.05]); near(fr.minutes / 60, fr.km / Q.tobler(0), .02, 'temps sur le plat');
        const hill = grid(21, 21, [1, 45, 1.1, 45.1], c => 200 + c * 80), hr = Q.leastCostPath(hill, [1, 45.05], [1.1, 45.05]); assert.ok(hr.minutes > fr.minutes * 1.5, 'la montée ralentit'); near(hr.up, 1600, 1);
        assert.equal(Q.leastCostPath(R, [0, 0], [1.1, 45.1]), null, 'hors du relief');
        const Tm = Q.timeFrom(flat, [1, 45.05]); near(Q.sampleT(flat, Tm, 1.1, 45.05), fr.minutes, fr.minutes * .02, 'surface de temps');
    });
    await t('👁 ce qu’on voyait : un mur cache ce qui est derrière ; la rotondité de la Terre cache le plat au loin (1,6 m → horizon ≈ 4,8 km)', () => {
        const R = grid(41, 41, [1, 45, 1.2, 45.2], c => (c === 22 ? 200 : 0)), v = Q.viewshed(R, [1.05, 45.1], {h: 1.6, range: 30});
        const at = (c, r) => v.mask[r * 41 + c]; assert.equal(at(15, 20), 1, 'devant le mur : vu'); assert.equal(at(22, 20), 1, 'le haut du mur : vu'); assert.equal(at(30, 20), 0, 'derrière le mur : caché');
        const v2 = Q.viewshed(R, [1.05, 45.1], {h: 1.6, range: 30, target: 600}); assert.equal(v2.mask[20 * 41 + 30], 1, 'une tour de 600 m derrière le mur se voit');
        const plain = grid(81, 81, [1.5, 45.6, 2.5, 46.4], () => 100), o = [2, 46];
        const curved = Q.viewshed(plain, o, {h: 1.6, range: 20}), flat = Q.viewshed(plain, o, {h: 1.6, range: 20, k: 1});
        const idx = (lon, lat) => Math.round((46.4 - lat) / .01) * 81 + Math.round((lon - 1.5) / (1 / 80));
        assert.equal(curved.mask[idx(2.025, 46)], 1, '2 km : vu'); assert.equal(curved.mask[idx(2.2, 46)], 0, '15 km : sous l’horizon'); assert.equal(flat.mask[idx(2.2, 46)], 1, 'sans rotondité : vu');
        assert.equal(curved.mask[idx(1.5, 46.4)], 255, 'hors de portée');
        const polys = Q.maskToPolys(R, v.mask, 1); assert.ok(polys.length >= 1 && polys.every(p => p.type === 'Polygon'));
        assert.equal(Q.viewshed(R, [5, 5], {}), null);
    });
    await t('🖍 tracer une couleur : masque (ΔE), taches retirées, contours en lon/lat, surface en ha, comparaison', () => {
        const w = 60, h = 40, data = new Uint8ClampedArray(w * h * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, g = x >= 10 && x < 30 && y >= 5 && y < 25; data[i] = g ? 60 : 240; data[i + 1] = g ? 140 : 235; data[i + 2] = g ? 70 : 220; data[i + 3] = 255; }
        data[(35 * w + 50) * 4] = 60; data[(35 * w + 50) * 4 + 1] = 140; data[(35 * w + 50) * 4 + 2] = 70; // une tache isolée
        const m = Q.colorMask(data, w, h, [62, 138, 72], 12, {minCells: 5}); assert.equal(m.reduce((a, b) => a + b, 0), 400, '20 × 20 pixels, sans la tache');
        const M = [0.001, 0, 1.2, 0, -0.001, 45.9], polys = Q.maskToGeo(m, w, h, M, {minCells: 5}); assert.equal(polys.length, 1);
        const km2 = S.geomAreaKm2(polys[0]); near(km2, 400 * Q.pixelKm2(M, w, h), 400 * Q.pixelKm2(M, w, h) * .08, 'surface');
        const other = FCx([sq(1.21, 45.865, 1.23, 45.895)]); near(Q.areaOnImage(other, M, w, h), 600 * Q.pixelKm2(M, w, h), 30 * Q.pixelKm2(M, w, h), 'l’autre calque sur les mêmes pixels');
        assert.equal(Q.rgbHex([60, 140, 70]), '#3c8c46'); assert.deepEqual(J(Q.hexRgb('#3c8c46')), [60, 140, 70]);
    });
    await t('🧪 suites : validation stricte (aucun code, liste des étapes, formes des réglages), refus du JSON malveillant, étapes reconnues', () => {
        const ok = {v: 1, kind: 'lcnda-suite', name: 'Naissances par canton', steps: [{k: 'source', source: 'clo-genea', type: 'points', name: 'Naissances', params: {what: ['BIRT'], families: ['MAZAUD'], branch: 0}},
            {k: 'filter', expr: 'année < 1800', keep: true}, {k: 'rules', rules: [{when: "métier = 'tisserand'", color: '#aa3300'}]}, {k: 'count', zones: {name: 'Cantons'}, field: '', cat: '', color: true},
            {k: 'buffer', km: 2, dissolve: true, count: true, of: {name: 'Rivière'}}, {k: 'join', zones: {name: 'Paroisses'}, field: 'name', as: 'paroisse'}]};
        const v = Q.validateSuite(JSON.stringify(ok)); assert.equal(v.steps.length, 6); assert.equal(Q.validateSuite(v).name, 'Naissances par canton');
        assert.ok(v.steps.every(s => Q.stepLabel(s) !== '?'));
        const bads = ['{"__proto__":{"polluted":1},"v":1,"steps":[{"k":"filter","expr":"année < 1800"}]}', '{"v":1,"steps":[{"k":"eval","code":"alert(1)"}]}',
            '{"v":1,"steps":[{"k":"filter","expr":"constructor"}]}', '{"v":1,"steps":[{"k":"filter","expr":"année < 1800","onload":"x"}]}',
            '{"v":1,"steps":[{"k":"source","source":"clo-genea","params":{"__proto__":{"x":1}}}]}', '{"v":1,"steps":[{"k":"source","source":"../../etc","params":{}}]}',
            '{"v":1,"steps":[{"k":"rules","rules":[{"when":"année < 1800","color":"red;background:url(x)"}]}]}', '{"v":1,"steps":[{"k":"buffer","km":1e9}]}',
            '{"v":1,"steps":[{"k":"join","zones":{"name":"Z"},"as":"__proto__"}]}', '{"v":2,"steps":[{"k":"filter","expr":"année < 1800"}]}', '{"v":1,"steps":[]}', 'pas du json', '[1,2]',
            JSON.stringify({v: 1, steps: Array.from({length: 21}, () => ({k: 'filter', expr: 'année < 1800'}))}), 'x'.repeat(100001)];
        for (const b of bads) assert.throws(() => Q.validateSuite(b), e => e.suite === true || /refus/i.test(e.message), b.slice(0, 60));
        assert.equal(Object.prototype.polluted, undefined); assert.equal(({}).x, undefined);
        const src = ['heritage-carte-libre-qgis2.js', 'heritage-carte-libre-qgis2-ui.js', 'heritage-profil-altitude.js'].map(f => fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8')).join('\n');
        assert.ok(!/\beval\s*\(|new Function\s*\(|\bFunction\s*\(/.test(src), 'ni eval ni Function');
        // ce qui a changé sur la carte → les étapes
        const srcKey = Object.keys(C.sources).find(k => !C.sources[k].bbox && C.sources[k].load); assert.ok(srcKey, 'une source sans cadre');
        const a = {layers: [{id: 'z', type: 'source', name: 'Paroisses', data: FCx([sq(1, 45, 2, 46)])}, {id: 'p', type: 'points', source: srcKey, params: {}, style: {rules: []}}]};
        const b = JSON.parse(JSON.stringify(a)); b.layers[1].style.rules = [{when: 'non (année < 1800)', hide: true}, {when: "métier = 'tisserand'", color: '#112233'}]; b.layers[1].qjoin = [{zones: 'z', field: 'name', as: 'paroisse'}];
        b.layers.push({id: 'q', type: 'points', source: srcKey, params: {families: ['LACOMBE']}, name: 'LACOMBE'}, {id: 'bf', type: 'source', data: FCx([]), meta: {qgis2: {op: 'buffer', km: 1.5, dissolve: true, count: false, of: 'Paroisses'}}, style: {fill: '#2f6bff'}});
        b.layers.push({id: 'c', type: 'source', data: FCx([{...sq(1, 45, 2, 46), properties: {n: 4}}]), style: {rules: [{when: 'n > 2', color: '#ff0000'}]}});
        const st = Q.diffSteps(a, b, id => a.layers.find(L => L.id === id)?.data);
        assert.deepEqual(J(st.map(s => s.k)), ['filter', 'rules', 'join', 'source', 'buffer', 'count']);
        assert.deepEqual(J(st[0]), {k: 'filter', expr: 'année < 1800', keep: true}); assert.equal(st[2].zones.name, 'Paroisses'); assert.deepEqual(J(st[3].params), {families: ['LACOMBE']});
        assert.equal(st[4].of.name, 'Paroisses'); assert.equal(st[5].zones.name, 'Paroisses'); assert.equal(st[5].color, true);
        Q.validateSuite({v: 1, name: 'x', steps: st});
    });
    await t('🕸 points écartés (règle de la Carte : < 14 px, rayon max(30, 7 n), le premier en haut) ; 📈 profil ; 🔢 distances', () => {
        assert.equal(Q.SPIDER_NEAR, 14);
        const r3 = Q.spiderRing(3, 100, 100); near(r3[0][0], 100, 1e-9); near(r3[0][1], 70, 1e-9); r3.forEach(p => near(Math.hypot(p[0] - 100, p[1] - 100), 30, 1e-9));
        Q.spiderRing(10, 0, 0).forEach(p => near(Math.hypot(...p), 70, 1e-9));
        const R = grid(21, 21, [1, 45, 1.1, 45.1], c => 200 + c * 10), prof = Q.profileAlong([[1, 45.05], [1.1, 45.05]], R);
        assert.ok(prof.length > 20); near(prof[0].e, 200, .1); near(prof[prof.length - 1].e, 400, .1);
        const s = PA.stats(prof); near(s.up, 200, .5); near(s.down, 0, .5); near(s.min, 200, .1); near(s.max, 400, .1); near(s.km, 0.1 * 111.32 * Math.cos(45.05 * RAD), .05);
        const svg = PA.svg([{t: {i: 0, color: '#2f6bff'}, out: prof}], {x0: 50, y0: 20, pw: 500, ph: 150, fs: 12, text: (x, y, tx) => `<text>${tx}</text>`, title: 'Profil', attr: 'data-q2-profile'});
        assert.match(svg, /data-q2-profile="1"/); assert.match(svg, /400 m/);
        const pts = [{name: 'Valombre', lon: 1.26, lat: 45.83}, {name: 'Lacombe', lon: 1.3, lat: 45.83}, {name: 'Mazaud', lon: 1.6, lat: 45.9}];
        const d = Q.distMatrix(pts); assert.equal(d.unit, 'km'); near(d.M[0][1], S.kmBetween([1.26, 45.83], [1.3, 45.83]), 1e-9); assert.deepEqual(J(d.nearest), [1, 0, 1]); assert.equal(d.M[1][1], 0);
        const c = Q.distMatrix(pts, {mode: 'chemin'}); near(c.M[0][1], d.M[0][1] * 1.3, 1e-9); near(c.minutes[0][1], d.M[0][1] * 1.3 / 5 * 60, 1e-9);
        const flat = grid(41, 41, [1.2, 45.8, 1.7, 46], () => 100), tb = Q.distMatrix(pts, {mode: 'tobler', R: flat}); assert.equal(tb.unit, 'min'); near(tb.M[0][1] / 60, d.M[0][1] / Q.tobler(0), .1);
        assert.throws(() => Q.distMatrix(pts, {mode: 'tobler'})); assert.equal(Q.distMatrix(Array.from({length: 80}, (_, i) => ({name: 'L' + i, lon: 1 + i / 100, lat: 45}))).names.length, 60, '60 lieux au plus');
    });
    await t('📈 le profil d’altitude est mis en commun avec le parcours GPS (pas recopié) ; sans lui, plus9 ne plante pas', () => {
        const p9 = fs.readFileSync(path.join(appRoot, 'assets/js/heritage-diagram-cartes-plus9.js'), 'utf8');
        assert.match(p9, /ext\.profilAltitude\?\.svg/); assert.match(p9, /ext\.profilAltitude\.svg\(prof/); assert.ok(!/fill="#f6f7f9" stroke="#c8cdd3"/.test(p9), 'pas de copie du dessin du profil dans plus9');
        const idx = fs.readFileSync(path.join(appRoot, 'index.php'), 'utf8');
        assert.ok(idx.indexOf('heritage-profil-altitude.js') > 0 && idx.indexOf('heritage-profil-altitude.js') < idx.indexOf('heritage-diagram-cartes-plus9.js'), 'chargé avant plus9');
        assert.ok(idx.indexOf('heritage-carte-libre-qgis2.js') > idx.indexOf('heritage-carte-libre-sig-ui.js') && idx.indexOf('heritage-carte-libre-qgis2-ui.js') > idx.indexOf('heritage-carte-libre-qgis2.js'), 'après les autres fichiers de la carte');
        assert.match(idx, /carte-libre-qgis2\.css\?v=\d+/);
    });
    await t('traductions : chaque T(« … ») et chaque libellé d’outil de la vague est traduit (en, es, de, it, pt, pl, nl)', () => {
        const js = ['heritage-carte-libre-qgis2.js', 'heritage-carte-libre-qgis2-ui.js'].map(f => fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8')).join('\n');
        const keys = new Set(); for (const m of js.matchAll(/\bT\(\s*'((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, '\''));
        for (const m of js.matchAll(/\bpc\(\s*'([^']+)',\s*'([^']+)'\)/g)) { keys.add(m[1]); keys.add(m[2]); }
        for (const m of js.matchAll(/\['q2-[a-z]+', '[^']*', '([^']+)', '([^']+)'/g)) { keys.add(m[1]); keys.add(m[2]); }
        for (const m of js.matchAll(/\['(?:affine|poly2|poly3|tps)', '([^']+)', '([^']+)', '([^']+)'\]/g)) { keys.add(m[1]); keys.add(m[2]); keys.add(m[3]); }
        for (const k of ['affine', 'poly2', 'poly3', 'tps']) keys.delete(k);
        for (const m of js.matchAll(/addCrs\('(?:wgs84|l93|l2e|webmerc)', '([^']+)'/g)) keys.add(m[1]);
        assert.ok(keys.size > 280, 'textes trouvés : ' + keys.size);
        for (const lang of ['en', 'es', 'de', 'it', 'pt', 'pl', 'nl']) {
            const d = JSON.parse(fs.readFileSync(path.join(appRoot, 'assets/i18n', lang + '.json'), 'utf8'));
            const miss = [...keys].filter(k => !(k in d)); assert.deepEqual(miss, [], lang + ' : textes sans traduction');
        }
    });
};

/* ── 2. Navigateur ── */
const php = (() => { const r = spawnSync('php', ['-v'], {encoding: 'utf8'}); return r.status === 0 ? 'php' : null; })();
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', GENEALOGY_TEST: '1'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
/** une petite base (personnes fictives MAZAUD, LACOMBE, DURAND, VALOMBRE, toutes décédées) : la même que tests/test-carte-libre-sig.js */
const SEED = `require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; $pdo = db();
$tag = function ($t) use ($pdo) { $s = $pdo->prepare("SELECT id FROM event_types WHERE gedcom_tag=? ORDER BY id LIMIT 1"); $s->execute([$t]); return (int) $s->fetchColumn(); };
$pl = []; foreach ([["Valombre", 45.83, 1.26], ["Saint-Lacombe", 45.9, 1.4], ["Mazaud-le-Bas", 45.78, 1.33]] as [$n, $la, $lo]) { $pdo->prepare("INSERT INTO places(name,county,state,country,latitude,longitude) VALUES(?,'Haute-Vienne','Nouvelle-Aquitaine','France',?,?)")->execute([$n, $la, $lo]); $pl[] = (int) $pdo->lastInsertId(); }
$k = 0; foreach ([["Jean", "MAZAUD"], ["Marie", "LACOMBE"], ["Louis", "DURAND"], ["Rose", "VALOMBRE"], ["Paul", "MAZAUD"], ["Anne", "DURAND"]] as [$f, $l]) {
  $pdo->prepare("INSERT INTO persons(first_name,last_name,gender,living_status) VALUES(?,?,?,'deceased')")->execute([$f, $l, $k % 2 ? "female" : "male"]); $p = (int) $pdo->lastInsertId();
  foreach ([["BIRT", 1760 + $k * 17], ["DEAT", 1820 + $k * 13], ["RESI", 1790 + $k * 14]] as $j => [$t, $y]) $pdo->prepare("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES('person',?,?,?,?,?,?)")->execute([$p, $tag($t), (string) $y, $y, "$y-01-01", $pl[($k + $j) % 3]]);
  $k++; }
echo "ok";`;
/** une colline (300 → 700 m) en grille ASCII, en degrés, autour de Valombre (1,26 ; 45,83) */
const ASC = (() => { const nc = 80, nr = 60, x0 = 1.15, y0 = 45.76, cs = 0.0025; let s = `ncols ${nc}\nnrows ${nr}\nxllcorner ${x0}\nyllcorner ${y0}\ncellsize ${cs}\nNODATA_value -9999\n`;
    for (let r = 0; r < nr; r++) { const row = []; for (let c = 0; c < nc; c++) { const lon = x0 + (c + .5) * cs, lat = y0 + (nr - r - .5) * cs, d2 = ((lon - 1.26) / .03) ** 2 + ((lat - 45.83) / .02) ** 2; row.push((300 + 400 * Math.exp(-d2)).toFixed(1)); } s += row.join(' ') + '\n'; }
    return s; })();
const BASE = {title: 'Valombre', view: {bbox: [1.17, 45.77, 1.35, 45.9], width: 900, height: 640}, layers: [
    {id: 'zones', type: 'source', name: 'Paroisses', data: {type: 'FeatureCollection', features: [
        {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.17, 45.77], [1.26, 45.77], [1.26, 45.9], [1.17, 45.9], [1.17, 45.77]]]}, properties: {name: 'Valombre'}},
        {type: 'Feature', geometry: {type: 'Polygon', coordinates: [[[1.26, 45.77], [1.35, 45.77], [1.35, 45.9], [1.26, 45.9], [1.26, 45.77]]]}, properties: {name: 'Lacombe'}}]}, style: {role: 'land', fillOpacity: .1}, visible: true},
    {id: 'riv', type: 'source', name: 'La Ruisse', data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'LineString', coordinates: [[1.18, 45.8], [1.24, 45.82], [1.3, 45.81], [1.34, 45.85]]}, properties: {name: 'La Ruisse'}}]}, style: {role: 'water', strokeWidth: 3}, visible: true},
    {id: 'pts', type: 'points', name: 'Actes', data: {type: 'FeatureCollection', features: [
        ...[0, 1, 2].map(i => ({type: 'Feature', geometry: {type: 'Point', coordinates: [1.22, 45.86]}, properties: {name: ['Jean MAZAUD', 'Marie LACOMBE', 'Louis DURAND'][i], place: 'Mazaud-le-Bas', year: 1780 + i}})),
        {type: 'Feature', geometry: {type: 'Point', coordinates: [1.24, 45.815]}, properties: {name: 'Rose VALOMBRE', place: 'Valombre', year: 1801}},
        {type: 'Feature', geometry: {type: 'Point', coordinates: [1.31, 45.84]}, properties: {name: 'Paul MAZAUD', place: 'Saint-Lacombe', year: 1820}},
        {type: 'Feature', geometry: {type: 'Point', coordinates: [1.3, 45.79]}, properties: {name: 'Anne DURAND', place: 'Durand-les-Prés', year: 1830}}]}, style: {size: 5}, visible: true},
]};

const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-q2-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', SEED], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0 || !/ok$/.test(r.stdout)) throw new Error(r.stderr || r.stdout);
    const ascFile = path.join(dir, 'colline.asc'); fs.writeFileSync(ascFile, ASC);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|tile|ERR_FAILED/i.test(m.text())) errors.push('console : ' + m.text()); }); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const newCtx = async o => { const c = await browser.newContext({acceptDownloads: true, ...o}); await c.route(u => !String(u).startsWith(base), rt => rt.abort()); return c; };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.carteLibre && window.LCNDA_EXT?.carteLibreQgis2Ui && window.LCNDA_EXT?.carteLibre.tools['q2-buffer'], null, {timeout: 40000}); await p.waitForTimeout(300); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const toolOpen = p => p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
    const toolSpec = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec());
    const nLayers = p => p.evaluate(() => window.LCNDA_EXT.carteLibre.current().spec().layers.length);
    /** ce qui reste ouvert d'un essai raté (fenêtre, panneau) ne gêne pas le suivant */
    const clean = p => p.evaluate(() => { document.querySelectorAll('dialog.clo-dlg[open]').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }); document.querySelector('.sig-dock [data-sig-close]')?.click(); });
    const tool = async (p, label) => { await clean(p); await p.click('.cl-tool [data-cl-cmd="tools"]'); await p.getByText(label, {exact: true}).first().click(); };
    const okDlg = async p => { await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await until(p, () => !document.querySelector('dialog.clo-dlg[open]'), null, 'fenêtre fermée', 30000).catch(async e => { throw new Error(e.message + ' : ' + await p.evaluate(() => document.querySelector('dialog.clo-dlg[open] [data-clo-msg]')?.textContent)); }); };
    const undo = p => p.click('.cl-tool [data-cl-cmd="undo"]');
    const openBase = (p, extra = null) => p.evaluate(([b, x]) => { const C = window.LCNDA_EXT.carteLibre, s = JSON.parse(JSON.stringify(b)); if (x) s.layers.push(...x); C.open(C.normalize(s)); }, [BASE, extra]).then(() => toolOpen(p));
    /** un clic sur la carte à (lon, lat) */
    const clickLL = async (p, lon, lat) => { const xy = await p.evaluate(([lo, la]) => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(), P = window.LCNDA_EXT.carteLibre.project(s.view.bbox, s.view.width, s.view.height, s.view.projection), q = P.p(lo, la);
        const svg = document.querySelector('dialog.cl-tool [data-cl-map] svg'); svg.scrollIntoView({block: 'center', inline: 'center'}); const pt = new DOMPoint(q[0], q[1]).matrixTransform(svg.getScreenCTM()); return [pt.x, pt.y]; }, [lon, lat]); await p.mouse.click(xy[0], xy[1]); };
    /** une image (vieille carte) : un pré vert sur du papier, calée de 1,17 à 1,35 ; ses repères suivent une déformation douce (ordre 2) */
    const IMG = () => window.LCNDA_EXT && (() => { const cv = document.createElement('canvas'); cv.width = 300; cv.height = 200; const g = cv.getContext('2d'); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 300, 200); g.fillStyle = '#3c8c46'; g.fillRect(90, 60, 80, 50);
        const pts = []; for (const px of [0, 100, 200, 300]) for (const py of [0, 100, 200]) pts.push({px, py, lon: 1.17 + 6e-4 * px + 2e-8 * px * py, lat: 45.9 - 6.5e-4 * py + 3e-9 * px * px});
        return {id: 'img', type: 'image', name: 'Cassini 1760', visible: true, opacity: .8, style: {href: cv.toDataURL('image/png'), georef: {w: 300, h: 200, m: [6e-4, 0, 1.17, 0, -6.5e-4, 45.9], pts, method: 'affine'}}}; })();
    try {
        const ctx = await newCtx({viewport: {width: 1440, height: 950}}), p = await ctx.newPage(); watch(p); await ready(p);
        const img = await p.evaluate(`(${IMG.toString()})()`);
        await openBase(p, [img]);
        await t('navigateur : 🧰 Outils propose les outils de la vague (et ⚙️ Réglages avancés ▸ → 🧪 suite)', async () => {
            await p.click('.cl-tool [data-cl-cmd="tools"]');
            for (const l of ['Tampon autour d’un trait ou d’une zone…', 'Le nom de la zone où tombe chaque point…', 'Système de coordonnées d’un calque…', 'Calage souple d’une vieille carte…', 'Chemin le plus facile à pied…', 'Ce qu’on voyait depuis un point…', 'Tracer une couleur d’une vieille carte…', 'Profil du relief le long d’un trait…', 'Tableau des distances…', 'Écarter les points superposés au clic', 'Réglages avancés ▸'])
                assert.ok(await p.getByText(l, {exact: true}).count() > 0, l);
            await p.keyboard.press('Escape');
        });
        await t('navigateur : ⭕ tampon de 2 km autour de la rivière, points comptés, ↶ l’enlève', async () => {
            const n0 = await nLayers(p); await tool(p, 'Tampon autour d’un trait ou d’une zone…'); await p.waitForSelector('dialog.clo-dlg[open] [name="km"]');
            assert.ok(await p.locator('dialog.clo-dlg[open] .q2-adv').count() === 1, '⚙️ Réglages avancés ▸'); assert.ok(await p.locator('dialog.clo-dlg[open] [name="color"]').count() === 1, 'couleur par le champ de l’app');
            await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'riv'); await p.selectOption('dialog.clo-dlg[open] [name="b"]', 'pts'); await p.fill('dialog.clo-dlg[open] [name="km"]', '2');
            await okDlg(p); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k + 1, n0, 'tampon ajouté');
            const s = await toolSpec(p), L = s.layers.find(x => x.meta?.qgis2?.op === 'buffer'); assert.ok(L, 'calque tampon'); assert.ok(/Polygon/.test(L.data.features[0].geometry.type));
            assert.ok(L.data.features[0].properties.points >= 2, 'points dedans : ' + L.data.features[0].properties.points);
            await undo(p); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k, n0, '↶');
        });
        await t('navigateur : 🏷 jointure : colonne « paroisse » sur les actes ; elle marche dans une question ; ↶', async () => {
            await tool(p, 'Le nom de la zone où tombe chaque point…'); await p.waitForSelector('dialog.clo-dlg[open] [data-q2-jfield] option[value="name"]', {state: 'attached'});
            await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'pts'); await p.selectOption('dialog.clo-dlg[open] [name="b"]', 'zones'); await p.fill('dialog.clo-dlg[open] [name="as"]', 'paroisse');
            await okDlg(p); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'pts').qjoin?.length === 1, null, 'jointure enregistrée');
            const vals = await p.evaluate(() => { const C = window.LCNDA_EXT.carteLibre, T = C.current(), s = T.spec(), L = s.layers.find(x => x.id === 'pts'); let fc = T.dataOf('pts'); for (const fn of C.hooks.filter) { const r = fn(fc, L, {spec: s, tool: T, dataOf: T.dataOf}); if (r?.features) fc = r; } return fc.features.map(f => f.properties.paroisse); });
            assert.deepEqual(vals, ['Valombre', 'Valombre', 'Valombre', 'Valombre', 'Lacombe', 'Lacombe']);
            const hidden = await p.evaluate(() => { const C = window.LCNDA_EXT.carteLibre, T = C.current(), s = T.spec(), L = s.layers.find(x => x.id === 'pts'); L.style.rules = [{when: "paroisse = 'Lacombe'", hide: true}]; let fc = T.dataOf('pts'); for (const fn of C.hooks.filter) { const r = fn(fc, L, {spec: s, tool: T, dataOf: T.dataOf}); if (r?.features) fc = r; } return fc.features.length; });
            assert.equal(hidden, 4, 'question « paroisse = Lacombe » : 2 cachés');
            await undo(p); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'pts').qjoin?.length, null, '↶');
        });
        await t('navigateur : 🧭 un calque de fichier lu en Lambert-93 → Lambert II étendu : la carte replace les données ; ↶', async () => {
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(), Q = window.LCNDA_EXT.carteLibreQgis2, raw = Q.crsOf('l2e').fromLL(1.26, 45.83), ll = Q.crsOf('l93').toLL(raw[0], raw[1]);
                s.layers.push({id: 'fic', type: 'source', name: 'moulins.shp', visible: true, style: {}, meta: {origin: 'fichier', crsKey: 'l93', crs: 'Lambert-93', crsWhy: 'nombres'}, data: {type: 'FeatureCollection', features: [{type: 'Feature', geometry: {type: 'Point', coordinates: ll}, properties: {name: 'Moulin VALOMBRE'}}]}}); T.set(s); T.select('fic'); });
            await until(p, () => !!document.querySelector('dialog.cl-tool [data-q2-crs="fic"]'), null, 'le panneau du calque montre son système');
            await tool(p, 'Système de coordonnées d’un calque…'); await p.waitForSelector('dialog.clo-dlg[open] [name="crs"]');
            await p.selectOption('dialog.clo-dlg[open] [name="a"]', 'fic'); await p.selectOption('dialog.clo-dlg[open] [name="crs"]', 'l2e'); await okDlg(p);
            const L = (await toolSpec(p)).layers.find(x => x.id === 'fic'); assert.equal(L.meta.crsKey, 'l2e'); const c = L.data.features[0].geometry.coordinates;
            assert.ok(Math.abs(c[0] - 1.26) < 1e-4 && Math.abs(c[1] - 45.83) < 1e-4, 'au bon endroit : ' + c);
            await undo(p); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === 'fic')?.meta.crsKey === 'l93', null, '↶');
            await p.evaluate(() => { const d = document.querySelector('dialog.cl-tool [data-q2-crs="fic"]').closest('details'); if (d) d.open = true; document.querySelector('dialog.cl-tool [data-q2-crs="fic"]').scrollIntoView({block: 'center'}); });
            await p.selectOption('dialog.cl-tool [data-q2-crs="fic"]', 'l2e'); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === 'fic')?.meta.crsKey === 'l2e', null, 'par le panneau');
            await undo(p); await undo(p); await until(p, () => !window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === 'fic'), null, '↶ ↶');
        });
        await t('navigateur : 🗺 calage souple : écart en mètres pour chaque façon, « souple, doux » déforme l’image (maillage), ↶ revient au bloc', async () => {
            await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().select('img'));
            await tool(p, 'Calage souple d’une vieille carte…'); await p.waitForSelector('.sig-dock [name="q2m"][value="poly2"]');
            const cells = await p.$$eval('.sig-dock .q2-tab tbody tr td:nth-child(2)', xs => xs.map(x => x.textContent)); assert.ok(cells.some(c => / m$/.test(c)), 'écarts : ' + cells);
            await p.check('.sig-dock [name="q2m"][value="poly2"]'); await p.click('.sig-dock [data-q2-wok]');
            await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'img').style.georef.method === 'poly2', null, 'calé en polynôme', 30000);
            const g = (await toolSpec(p)).layers.find(L => L.id === 'img').style; assert.ok(/^data:image\//.test(g.href) && g.georef.src && g.georef.rmsBy.affine > g.georef.rmsBy.poly2, 'image déformée, l’originale gardée');
            await undo(p); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(L => L.id === 'img').style.georef.method === 'affine', null, '↶');
        });
        await t('navigateur : 🖍 tracer la couleur du pré : surface, calque retouchable (✏), ↶', async () => {
            const n0 = await nLayers(p); await tool(p, 'Tracer une couleur d’une vieille carte…'); await p.waitForSelector('.sig-dock [data-q2-ctol]');
            await clickLL(p, 1.17 + 6e-4 * 130, 45.9 - 6.5e-4 * 85);
            await until(p, () => /ha|km²|m²/.test(document.querySelector('.sig-dock [data-q2-cres]')?.textContent || ''), null, 'surface');
            assert.match(await p.textContent('.sig-dock [data-q2-chex]'), /^#3[a-f0-9]8[a-f0-9]4[a-f0-9]$/i);
            await p.click('.sig-dock [data-q2-cok]'); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k + 1, n0, 'tracé ajouté');
            const L = (await toolSpec(p)).layers.at(-1); assert.equal(L.meta.drawn, true); // le pré : 80 × 50 pixels de 6e-4° × 6,5e-4° (≈ 46,5 m × 72,3 m) → ≈ 1 345 ha
            assert.ok(L.meta.qgis2.ha > 1150 && L.meta.qgis2.ha < 1500, 'surface du pré : ' + L.meta.qgis2.ha + ' ha');
            await p.click('.sig-dock [data-q2-cedit]'); await p.waitForSelector('.sig-dock [data-sig-geom]');
            await p.click('.sig-dock [data-sig-close]'); await undo(p); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k, n0, '↶');
        });
        await t('navigateur : 🥾 sans relief, l’outil dit pourquoi ; avec une grille .asc choisie : chemin (temps, montée, ligne droite), gardé, ↶', async () => {
            await tool(p, 'Chemin le plus facile à pied…'); await p.waitForSelector('.sig-dock [data-q2-rstat]');
            await until(p, () => document.querySelector('.sig-dock [data-q2-rstat]')?.classList.contains('is-bad'), null, 'pas de relief : grisé, avec la raison');
            await p.setInputFiles('.sig-dock [data-q2-rfile]', ascFile); await until(p, () => /colline\.asc/.test(document.querySelector('.sig-dock [data-q2-rstat]')?.textContent || ''), null, 'grille lue');
            await clickLL(p, 1.2, 45.83); await clickLL(p, 1.32, 45.83);
            await until(p, () => /montée/.test(document.querySelector('.sig-dock [data-q2-pres]')?.textContent || ''), null, 'chemin calculé', 30000);
            assert.ok(await p.locator('dialog.cl-tool .q2-over .q2-line').count() >= 2, 'chemin et ligne droite dessinés');
            const n0 = await nLayers(p); await p.click('.sig-dock [data-q2-pkeep]'); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k + 2, n0, 'gardé');
            const L = (await toolSpec(p)).layers.at(-1); assert.ok(L.data.features[0].properties.minutes > 0 && L.data.features[0].properties.km > 9, 'temps et distance');
            await undo(p); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k, n0, '↶');
        });
        await t('navigateur : 📈 profil du relief le long de la rivière : D+ / D−, le point survolé se montre sur la carte', async () => {
            await p.evaluate(() => window.LCNDA_EXT.carteLibre.current().select('riv'));
            await tool(p, 'Profil du relief le long d’un trait…'); await p.waitForSelector('.sig-dock [data-q2-profile]', {timeout: 20000});
            assert.match(await p.textContent('.sig-dock [data-q2-pst]'), /D\+ \d+ m/);
            await p.locator('.sig-dock [data-q2-psvg]').scrollIntoViewIfNeeded(); const b = await p.locator('.sig-dock [data-q2-psvg]').boundingBox(); await p.mouse.move(b.x + b.width * .5, b.y + b.height * .5);
            await until(p, () => !!document.querySelector('dialog.cl-tool .q2-over .q2-mark.is-hover'), null, 'point survolé sur la carte');
        });
        await t('navigateur : 👁 ce qu’on voyait depuis le haut de la colline (clocher 18 m) : part vue, zone gardée, ↶', async () => {
            await tool(p, 'Ce qu’on voyait depuis un point…'); await p.waitForSelector('.sig-dock [data-q2-vh]');
            await clickLL(p, 1.26, 45.83); await until(p, () => /%/.test(document.querySelector('.sig-dock [data-q2-vres]')?.textContent || ''), null, 'part vue', 30000);
            assert.ok(await p.locator('dialog.cl-tool .q2-over .q2-vis').count() >= 1, 'zone vue dessinée');
            const n0 = await nLayers(p); await p.click('.sig-dock [data-q2-vkeep]'); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k + 1, n0, 'gardée');
            await undo(p); await until(p, k => window.LCNDA_EXT.carteLibre.current().spec().layers.length === k, n0, '↶');
        });
        await t('navigateur : 🔢 tableau des distances : lieux de la carte, le plus proche en gras, rangé par colonne, avec le relief (Tobler), export CSV', async () => {
            await tool(p, 'Tableau des distances…'); await p.selectOption('.sig-dock [data-q2-dlay]', 'pts'); await p.waitForSelector('.sig-dock .q2-dist tbody tr');
            assert.equal(await p.locator('.sig-dock .q2-dist tbody tr').count(), 4, 'les lieux (un par endroit)'); assert.ok(await p.locator('.sig-dock .q2-dist td.is-near').count() === 4);
            await p.click('.sig-dock [data-q2-dsort="0"]'); assert.equal(await p.textContent('.sig-dock .q2-dist tbody tr:first-child td:nth-child(2)'), '·', 'rangé : le lieu lui-même d’abord');
            await p.selectOption('.sig-dock [data-q2-dmode]', 'chemin'); await until(p, () => / min| h /.test(document.querySelector('.sig-dock .q2-dist tbody')?.textContent || ''), null, 'temps à 5 km/h');
            const dl = p.waitForEvent('download'); await p.click('.sig-dock [data-q2-dcsv]'); const d = await dl; assert.match(d.suggestedFilename(), /^distances-.*\.csv$/);
            const txt = fs.readFileSync(await d.path(), 'utf8'); assert.ok(/Valombre/.test(txt) && /Mazaud-le-Bas/.test(txt), 'CSV');
        });
        await t('navigateur : 🕸 trois actes au même endroit s’écartent en couronne au clic ; l’option s’arrête et ↶ la remet', async () => {
            await clickLL(p, 1.22, 45.86); await until(p, () => document.querySelectorAll('dialog.cl-tool .q2-sp-it').length === 3, null, 'trois points écartés');
            await p.locator('dialog.cl-tool .q2-sp-it').first().click(); await until(p, () => !!document.querySelector('dialog.cl-tool .q2-sp-bubble'), null, 'bulle du point');
            await tool(p, 'Écarter les points superposés au clic'); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().qgis2?.spider === false, null, 'arrêté');
            await undo(p); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().qgis2?.spider !== false, null, '↶');
        });
        await t('navigateur : 🧪 suite : j’enregistre un tampon, je la garde (réglages + carte), je la rejoue ; un JSON malveillant est refusé', async () => {
            await tool(p, 'Réglages avancés ▸'); await p.getByText('Suite d’outils rejouable…', {exact: true}).first().click(); await p.waitForSelector('.sig-dock [data-q2-rec]');
            await p.click('.sig-dock [data-q2-rec]');
            await p.evaluate(() => { const T = window.LCNDA_EXT.carteLibre.current(), s = T.spec(), L = s.layers.find(x => x.id === 'pts'); L.style.rules = [{when: 'année < 1825', hide: true}]; T.set(s); });
            await until(p, () => document.querySelectorAll('.sig-dock [data-q2-steps] li:not(.is-empty)').length === 1, null, 'une étape enregistrée');
            await p.click('.sig-dock [data-q2-rec]'); await p.fill('.sig-dock [data-q2-sname]', 'Les récents');
            await p.click('.sig-dock [data-q2-ssave]'); await until(p, () => (window.LCNDA_EXT.carteLibre.current().spec().qgis2?.suites || []).some(x => x.name === 'Les récents'), null, 'gardée dans la carte');
            assert.ok(await p.evaluate(() => JSON.parse(localStorage.getItem('genealogie-carte-libre') || '{}').suites?.some(x => x.name === 'Les récents')), 'gardée dans les réglages');
            await p.selectOption('.sig-dock [data-q2-tgt]', 'layer'); await p.waitForSelector('.sig-dock [data-q2-tlay]'); await p.selectOption('.sig-dock [data-q2-tlay]', 'pts');
            await p.click('.sig-dock [data-q2-play]'); await until(p, () => window.LCNDA_EXT.carteLibre.current().spec().layers.find(x => x.id === 'pts').style.rules.length === 2, null, 'rejouée');
            const bad = path.join(dir, 'suite.json'); fs.writeFileSync(bad, '{"__proto__":{"polluted":1},"v":1,"name":"x","steps":[{"k":"eval","code":"alert(1)"}]}');
            await p.setInputFiles('.sig-dock [data-q2-simp]', bad); await until(p, () => /refus/i.test(document.querySelector('.sig-dock [data-q2-smsg]')?.textContent || ''), null, 'refusée');
            assert.equal(await p.evaluate(() => ({}).polluted), undefined);
            await p.click('.sig-dock [data-sig-close]');
        });
        await ctx.close();
        await t('navigateur : mode consultation (kiosque) : aucun outil ne change la carte ; points écartés, profil et distances se lisent', async () => {
            const c2 = await newCtx({viewport: {width: 1280, height: 900}}), q = await c2.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(() => document.body.classList.add('is-kiosk')); const im = await q.evaluate(`(${IMG.toString()})()`); await openBase(q, [im]);
                const s0 = JSON.stringify(await toolSpec(q));
                for (const l of ['Tampon autour d’un trait ou d’une zone…', 'Le nom de la zone où tombe chaque point…', 'Calage souple d’une vieille carte…', 'Tracer une couleur d’une vieille carte…', 'Écarter les points superposés au clic']) { await tool(q, l); await q.waitForTimeout(150); }
                assert.equal(await q.locator('dialog.clo-dlg[open]').count(), 0, 'aucune fenêtre qui modifie');
                await tool(q, 'Chemin le plus facile à pied…'); await q.waitForSelector('.sig-dock [data-q2-rstat]'); assert.equal(await q.locator('.sig-dock [data-q2-rfile], .sig-dock [data-q2-pkeep]').count(), 0, 'ni fichier ni « garder »');
                await tool(q, 'Tableau des distances…'); await q.selectOption('.sig-dock [data-q2-dlay]', 'pts'); await q.waitForSelector('.sig-dock .q2-dist');
                await tool(q, 'Réglages avancés ▸'); await q.getByText('Suite d’outils rejouable…', {exact: true}).first().click(); await q.waitForSelector('.sig-dock [data-q2-slist]');
                assert.equal(await q.locator('.sig-dock [data-q2-rec], .sig-dock [data-q2-play], .sig-dock [data-q2-simp]').count(), 0, 'la suite se lit seulement');
                await q.click('.sig-dock [data-sig-close]');
                await clickLL(q, 1.22, 45.86); await until(q, () => document.querySelectorAll('dialog.cl-tool .q2-sp-it').length === 3, null, 'points écartés en consultation');
                assert.equal(JSON.stringify(await toolSpec(q)), s0, 'la carte n’a pas changé');
            } finally { await c2.close(); }
        });
        for (const theme of ['light', 'dark']) await t(`navigateur : 390 px, thème ${theme === 'dark' ? 'sombre' : 'clair'} : tampon, chemin, distances, calage, suite : rien ne déborde`, async () => {
            const c3 = await newCtx({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true, colorScheme: theme}), q = await c3.newPage(); watch(q); await ready(q);
            try {
                await q.evaluate(th => { document.documentElement.dataset.theme = th; }, theme); const im = await q.evaluate(`(${IMG.toString()})()`); await openBase(q, [im]);
                const over = sel => q.evaluate(s => [...document.querySelectorAll(s)].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 1 || r.right > window.innerWidth + 1 || r.left < -1 ? `${s} ${e.className} : ${e.scrollWidth}/${e.clientWidth} [${Math.round(r.left)}, ${Math.round(r.right)}]` : null; }).filter(Boolean), sel);
                const page = () => q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
                await q.evaluate(() => window.LCNDA_EXT.carteLibreQgis2Ui.openBuffer(window.LCNDA_EXT.carteLibre.current())); await q.waitForSelector('dialog.clo-dlg[open] [name="km"]'); await q.waitForTimeout(150);
                assert.deepEqual(await over('dialog.clo-dlg[open]'), [], 'tampon'); assert.ok(await page(), 'tampon : la page ne défile pas en largeur');
                await q.click('dialog.clo-dlg[open] [data-clo-x]');
                for (const [fn, sel] of [['openPath', '[data-q2-rstat]'], ['openDist', '.q2-dist'], ['openWarp', '.q2-tab'], ['openSuite', '[data-q2-slist]'], ['openColor', '[data-q2-ctol]']]) {
                    await q.evaluate(f => { const T = window.LCNDA_EXT.carteLibre.current(); if (f === 'openWarp' || f === 'openColor') T.select('img'); window.LCNDA_EXT.carteLibreQgis2Ui[f](T); }, fn); await q.waitForSelector('.sig-dock ' + sel); await q.waitForTimeout(150);
                    assert.deepEqual(await over('.sig-dock, .sig-dock .sig-dock-b'), [], fn); assert.ok(await page(), fn + ' : la page ne défile pas en largeur');
                    await q.click('.sig-dock [data-sig-close]');
                }
                if (theme === 'dark') assert.notEqual(await q.evaluate(() => getComputedStyle(document.querySelector('dialog.cl-tool')).backgroundColor), 'rgb(255, 255, 255)', 'fenêtre sombre');
            } finally { await c3.close(); }
        });
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.env.CL_NOBROWSER) await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🖌 Carte à dessiner, façon QGIS 2 : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
