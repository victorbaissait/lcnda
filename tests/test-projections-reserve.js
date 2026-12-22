'use strict';
/**
 * 🗃 « Projections, la réserve » (maquette docs/design/projections-reserve.html) et ✨ « Projections, encore » dans l'app :
 *     node tests/test-projections-reserve.js            (--sans-navigateur : la première partie seulement)
 * 1. Sans navigateur (d3-geo, heritage-projections-surprenantes.js, heritage-projections-reserve.js, heritage-diagram-cartes.js) :
 *    les 30 entrées (groupe, « ✓ … · ✗ … », nom court, ancien nom ; « carte officielle » pour les pays) ; chacune et chaque variante
 *    dessine le bord sans NaN et fait l'aller et retour ; des valeurs de référence :
 *     · conique bipolaire oblique : les essais de PROJ (test/gie/builtins.gie, bipc, ellipsoïde GRS80 : (2°, 1°) → 2 452 160,22 / −14 548 450,76 m) ;
 *     · NZMG (formule officielle LINZ) : l'origine 41° S 173° E en (0, 0), Auckland à ≈ 157,7 km à l'est et 459,2 km au nord ;
 *     · Krovák, Mercator oblique suisse, Laborde, Gauss-Schreiber, Roussilhe, UPS : conformes (échelle égale dans les deux sens,
 *       directions perpendiculaires), centrées sur leur origine officielle ; Krovák : Prague près du pseudo-parallèle 78° 30′ ;
 *     · équivalentes (rapport des surfaces gardé) : Wagner I, Putniņš P2, P4′, P6, P6′, Kavraïski V, Urmaev à pôles plats, Nell, Hatano,
 *       quartique authalique, Tobler-Mercator, sinusoïdale généralisée, cube sphérique quadrillé, rHEALPix, icosaèdre de Snyder ;
 *     · formules de Snyder : Winkel I (cos φ1 = 2/π : surface totale juste), Bacon (méridien 90° = cercle), Tobler-Mercator (x = λ cos² φ),
 *       cylindrique centrale (y = tan φ), Miller compacte (x = λ), les coniques d'école (le parallèle du milieu au centre) ;
 *     · satellite géostationnaire : 35 786 km, on voit jusqu'à 81,3° du point sous le satellite ; carte au millionième : la feuille
 *       de Paris est NM-31 (48–52° N, 0–6° E), ses méridiens à ±2° du centre gardent leur longueur ;
 *     · les patrons : rHEALPix (6 carrés, 5 plis, 7 languettes) et le cube quadrillé (comme le dé : 6 faces, 7 languettes).
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve, 1440 px clair et 390 px sombre : ⚙️ Personnaliser → 🧭 Projection
 *    (variantes Wagner, recherche « Sanson », Krovák choisie, feuille NM-31, 🖨 planche du cube quadrillé, de rHEALPix, des
 *    fuseaux) ; Carte libre → 🌍 Choix de la projection (recherche par ancien nom : Waldseemüller, S-JTSK ; « aucune » ; Krovák appliquée) ; sans NaN,
 *    sans défilement de côté, sans erreur JavaScript.
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const vm = require('node:vm');
const {spawn, spawnSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
let failed = 0, n = 0;
const t = async (name, fn) => { try { await fn(); n++; console.log('✓', name); } catch (e) { failed++; console.error('✗', name, '\n ', e && e.stack || e); } };

/* ═════ 1. Bac à sable ═════ */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {console, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, Response, Blob, DecompressionStream,
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
sb.window = sb; sb.globalThis = sb; sb.LCNDA_APP = {};
vm.createContext(sb);
for (const f of ['internmap', 'd3-array', 'd3-geo', 'd3-geo-projection', 'd3-geo-polygon']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/vendor/d3-geo', f + '.min.js'), 'utf8'), sb, {filename: f});
for (const f of ['heritage-projections-surprenantes.js', 'heritage-projections-reserve.js', 'heritage-diagrams-render.js', 'heritage-diagram-cartes.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
const ext = sb.LCNDA_EXT, GC = ext.diagramCartes, PS = ext.projSurprenantes, PR = ext.projReserve, d3 = sb.d3;
const RAD = Math.PI / 180;
const OFFICIAL = ['krovak', 'swiss', 'laborde', 'reunion', 'nzmg', 'roussilhe', 'gs48', 'bipolar', 'ups'];
const WORLD = ['wagnerx', 'winkel12', 'putnins', 'kavrayskiy5', 'urmaev', 'nell', 'denoyer', 'hatano', 'quarticauth', 'millercompact', 'tobmerc', 'bacon', 'adams', 'schoolconic', 'centralcyl', 'gnsinu'];
const SOLIDS = ['qsc', 'rhealpix', 'isea'], VIEWS = ['geostat', 'imw'], ALL = [...OFFICIAL, ...WORLD, ...SOLIDS, ...VIEWS];
/** le centre de l'essai : l'origine officielle, ou la région */
const CTR = {krovak: [15, 49.8], swiss: [8, 46.8], laborde: [47, -19], reunion: [55.5, -21.1], nzmg: [173, -41], roussilhe: [-6, 33], gs48: [-96, 39], bipolar: [-80, 12], ups: [0, 80],
    schoolconic: [2, 46], geostat: [10, 0], imw: [2.35, 48.85]};
const bbox = rings => { let b = [Infinity, Infinity, -Infinity, -Infinity], nan = 0; rings.forEach(r => { for (let i = 0; i + 1 < r.length; i += 2) { if (!Number.isFinite(r[i]) || !Number.isFinite(r[i + 1])) { nan++; continue; } b = [Math.min(b[0], r[i]), Math.min(b[1], r[i + 1]), Math.max(b[2], r[i]), Math.max(b[3], r[i + 1])]; } }); return {b, nan}; };
const near = (a, b, e) => Math.abs(a - b) <= e;
const lonDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
/** les échelles locales en (lon, lat) : le long du parallèle (k), du méridien (h), le cosinus de leur angle, et le facteur de surface */
function scales(P, lo, la) {
    const e = 1e-5, a = P.f(lo * RAD, la * RAD), b = P.f(lo * RAD + e, la * RAD), c = P.f(lo * RAD, la * RAD + e), cp = Math.cos(la * RAD);
    const ux = [(b[0] - a[0]) / e / cp, (b[1] - a[1]) / e / cp], uy = [(c[0] - a[0]) / e, (c[1] - a[1]) / e], k = Math.hypot(...ux), h = Math.hypot(...uy);
    return {k, h, cos: (ux[0] * uy[0] + ux[1] * uy[1]) / (k * h), area: Math.abs(ux[0] * uy[1] - ux[1] * uy[0])};
}

const sandbox = async () => {
    await t('les 30 entrées : groupe, « ✓ … · ✗ … », nom court, ancien nom, calculées par la réserve ; « carte officielle » pour les pays ; aucun nom de marque', () => {
        assert.equal(ALL.length, 30); assert.ok(PR?.ready, 'la réserve chargée'); assert.ok(GC.d3Ready());
        const byKey = new Map(GC.PROJS.map(p => [p[0], p]));
        for (const k of ALL) {
            const p = byKey.get(k); assert.ok(p, k); assert.match(p[3], /^✓ \S.* · ✗ \S.*$/, k); assert.ok(GC.PROJ_TAGS[k], k + ' : nom court'); assert.ok(GC.D3P.has(k), k);
            assert.ok(PS.KEYS.includes(k) && PR.KEYS.includes(k), k + ' : dans la réserve'); assert.ok((GC.PROJ_ALIASES[k] || []).length, k + ' : un autre nom pour la recherche');
            assert.doesNotMatch(p[1] + p[3] + GC.PROJ_TAGS[k] + (GC.PROJ_ALIASES[k] || []).join(), /Dymaxion|AuthaGraph|Craig/i, k);
        }
        for (const k of ['krovak', 'swiss', 'laborde', 'reunion', 'nzmg', 'roussilhe', 'gs48', 'ups']) assert.match(byKey.get(k)[1], /carte officielle/, k);
        OFFICIAL.forEach(k => assert.equal(byKey.get(k)[2], 1, k + ' : Pays et régions')); SOLIDS.forEach(k => assert.equal(byKey.get(k)[2], 4, k)); assert.equal(byKey.get('geostat')[2], 2);
        // 🔤 la recherche les trouve par leur ancien nom
        for (const [q, k] of [['S-JTSK', 'krovak'], ['CH1903', 'swiss'], ['Tananarive', 'laborde'], ['Piton des Neiges', 'reunion'], ['New Zealand Map Grid', 'nzmg'], ['Meteosat', 'geostat'], ['millionieme', 'imw'], ['gnomonique sinusoidale', 'gnsinu'], ['Putnins', 'putnins']])
            assert.ok(GC.projFind(q).some(r => r[0] === k), q + ' → ' + k);
    });
    await t('chacune et chaque variante : le bord sans NaN, un cadre fini, des points visibles et l’aller et retour', () => {
        const bad = [];
        for (const k of ALL) {
            const vars = (GC.PROJ_VARS[k] || [[undefined]]).map(v => v[0]);
            for (const v of vars) {
                const [l0, p0] = v === 'south' ? [0, -80] : CTR[k] || [0, 0], x = v === undefined ? {} : {v}, P = PS.make(k, l0 * RAD, p0 * RAD, x), {b, nan} = bbox(P.outlineRings()), tag = k + (v ? '/' + v : '');
                if (nan) bad.push(`${tag} : ${nan} NaN`); if (!(b[2] > b[0] && b[3] > b[1] && b[2] - b[0] < 50 && b[3] - b[1] < 50)) bad.push(`${tag} : cadre ${b}`);
                const reg = ['krovak', 'swiss', 'laborde', 'reunion', 'nzmg', 'imw', 'gs48'].includes(k), d = reg ? 2 : 50, st = reg ? .5 : 11; let tot = 0, wrong = 0;
                for (let lo = l0 - d; lo <= l0 + d; lo += st) for (let la = Math.max(-80, p0 - d * .7); la <= Math.min(80, p0 + d * .7); la += st * .8) {
                    const q = P.f(lo * RAD, la * RAD); if (!Number.isFinite(q[0]) || !Number.isFinite(q[1])) continue; tot++;
                    const z = P.inv(q[0], q[1]); if (!(lonDiff(z[0] / RAD, lo) < 1e-4 && near(z[1] / RAD, la, 1e-4))) wrong++;
                }
                if (tot < 8) bad.push(`${tag} : ${tot} points visibles`); if (wrong) bad.push(`${tag} : ${wrong}/${tot} allers et retours faux`);
            }
        }
        assert.deepEqual(bad, []);
    });
    await t('🌎 conique bipolaire oblique : les valeurs des essais de PROJ (bipc, GRS80), conforme sur les Amériques, rien ailleurs', () => {
        const raw = PR.raws.bipc(), a = 6378137;
        for (const [lo, la, X, Y] of [[2, 1, 2452160.217725756, -14548450.759654747], [2, -1, 2447915.213725341, -14763427.21279873], [-2, 1, 2021695.5229349085, -14540413.695283702]]) {
            const q = raw(lo * RAD, la * RAD); assert.ok(near(q[0] * a, X, 1e-3) && near(q[1] * a, Y, 1e-3), `(${lo}, ${la}) → ${q[0] * a}, ${q[1] * a}`);
        }
        const P = PS.make('bipolar', -80 * RAD, 12 * RAD, {});
        for (const [lo, la] of [[-100, 45], [-60, -30], [-75, 0], [-120, 60]]) { const s = scales(P, lo, la); assert.ok(near(s.k, s.h, 1e-4 * s.h) && Math.abs(s.cos) < 1e-4, `conforme en ${lo}, ${la}`); }
        assert.ok(!Number.isFinite(P.f(10 * RAD, 50 * RAD)[0]), 'l’Europe n’est pas dessinée'); assert.ok(!Number.isFinite(P.f(-115 * RAD, -25 * RAD)[0]), 'loin des sommets des cônes');
    });
    await t('🇳🇿 NZMG : origine 41° S 173° E en (0, 0), Auckland à ≈ 157,7 km E et 459,2 km N (ellipsoïde international, comme la grille)', () => {
        const raw = PR.raws.nzmg(), a = 6378388, o = raw(173 * RAD, -41 * RAD), q = raw(174.7633 * RAD, -36.8485 * RAD);
        assert.ok(Math.hypot(o[0], o[1]) < 1e-12); assert.ok(near(q[0] * a, 157666, 300) && near(q[1] * a, 459230, 300), `${q[0] * a} ${q[1] * a}`);
        // conforme sur l'ellipsoïde international (e² = 0,00672267) : les longueurs du parallèle (N cos φ dλ) et du méridien (M dφ) grandissent pareil
        const e2 = .0067226700223333, e = 1e-6;
        for (const [lo, la] of [[174.76, -36.85], [172.6, -43.5], [168.7, -45.0]]) { const p = la * RAD, w = 1 - e2 * Math.sin(p) ** 2, Nn = 1 / Math.sqrt(w), M = (1 - e2) / w ** 1.5;
            const a0 = raw(lo * RAD, p), ax = raw(lo * RAD + e, p), ay = raw(lo * RAD, p + e), k = Math.hypot(ax[0] - a0[0], ax[1] - a0[1]) / (e * Nn * Math.cos(p)), h = Math.hypot(ay[0] - a0[0], ay[1] - a0[1]) / (e * M);
            const cos = ((ax[0] - a0[0]) * (ay[0] - a0[0]) + (ax[1] - a0[1]) * (ay[1] - a0[1])) / (k * h * e * e * Nn * Math.cos(p) * M);
            assert.ok(near(k, h, 1e-5) && Math.abs(cos) < 1e-5 && near(k, 1, 1e-3), `conforme en ${lo}, ${la} (k ${k}, h ${h}, cos ${cos})`); }
    });
    await t('cartes officielles conformes, centrées sur leur origine : Krovák, Suisse, Laborde, La Réunion, Roussilhe, UPS (nord et sud), GS-48', () => {
        const cases = [['krovak', [14.42, 50.09], [17.1, 48.15]], ['swiss', [7.44, 46.95], [9.5, 46.2]], ['laborde', [47.5, -18.9], [44, -23]], ['reunion', [55.5, -21.1], [55.7, -20.9]],
            ['roussilhe', [-6, 33], [-1, 36]], ['ups', [30, 80], [-100, 70]], ['gs48', [-100, 40], [-80, 30]]];
        for (const [k, ...pts] of cases) { const [l0, p0] = CTR[k] || [0, 0], P = PS.make(k, l0 * RAD, p0 * RAD, {});
            for (const [lo, la] of pts) { const s = scales(P, lo, la); assert.ok(Number.isFinite(s.k) && near(s.k, s.h, 2e-4 * s.h) && Math.abs(s.cos) < 2e-4, `${k} conforme en ${lo}, ${la} : ${JSON.stringify(s)}`); } }
        // Berne au centre de la carte suisse ; Prague tout près du pseudo-parallèle de Krovák (78° 30′) dans le repère du cône
        const S = PS.make('swiss', 0, 0, {}); assert.ok(Math.hypot(...S.f(7.43958333 * RAD, 46.95240556 * RAD)) < 1e-9, 'Berne à l’origine');
        assert.ok(near(d3.geoRotation([-24.83333333, 30.28813975])([14.42, 50.09])[1], 78.5, .5), 'Prague sur le pseudo-parallèle');
        const N = PS.make('ups', 0, 80 * RAD, {}), Sd = PS.make('ups', 0, -80 * RAD, {}); assert.ok(Number.isFinite(N.f(0, 80 * RAD)[0]) && !Number.isFinite(N.f(0, -80 * RAD)[0]), 'UPS nord');
        assert.ok(Number.isFinite(Sd.f(0, -80 * RAD)[0]) && !Number.isFinite(Sd.f(0, 80 * RAD)[0]), 'UPS sud, choisi par le centre'); assert.ok(Number.isFinite(PS.make('ups', 0, -80 * RAD, {v: 'north'}).f(0, 80 * RAD)[0]), 'ou par la variante');
        const L = PS.make('laborde', 0, 0, {}), m = L.f(46.43722917 * RAD, -18.9 * RAD); assert.ok(Math.hypot(...m) < 1e-9, 'Laborde : l’origine officielle au centre');
    });
    await t('équivalentes : le rapport des surfaces gardé partout (Wagner I, Putniņš, Kavraïski V, Urmaev, Nell, Hatano, quartique, Tobler-Mercator, solides…)', () => {
        const EA = [['wagnerx', '1'], ['putnins', 'p2'], ['putnins', 'p4p'], ['putnins', 'p6'], ['putnins', 'p6p'], ['kavrayskiy5'], ['urmaev', 'fps'], ['nell'], ['hatano'], ['quarticauth'], ['tobmerc'], ['gnsinu'], ['qsc'], ['rhealpix'], ['isea']];
        for (const [k, v] of EA) {
            const P = PS.make(k, 0, 0, v ? {v} : {}), A = [];
            for (const [lo, la] of [[5, 3], [40, 20], [-70, -35], [100, 55], [-150, 70], [20, -60], [130, -10], [-30, 40]]) { const s = scales(P, lo, la); if (Number.isFinite(s.area)) A.push(s.area); }
            assert.ok(A.length >= 6, k); A.forEach(x => assert.ok(near(x, A[0], 2e-3 * A[0]), `${k}${v ? '/' + v : ''} : ${A.map(z => z.toFixed(5))}`));
        }
        // et une qui ne l'est pas : la Miller compacte
        const M = PS.make('millercompact', 0, 0, {}); assert.ok(scales(M, 0, 60).area > 1.5 * scales(M, 0, 0).area);
    });
    await t('formules de Snyder : Winkel I, Bacon, Tobler-Mercator, cylindrique centrale, Miller compacte, coniques d’école, Wagner III, Adams', () => {
        const W1 = PR.raws.wink1(); assert.ok(near(W1(Math.PI, 0)[0], Math.PI * (2 / Math.PI + 1) / 2, 1e-12)); // cos φ1 = 2/π
        // surface totale de Winkel I = 4π (celle de la sphère unité) : le choix de Winkel
        let A = 0; for (let i = 0; i < 2000; i++) { const p = -Math.PI / 2 + (i + .5) * Math.PI / 2000; A += 2 * W1(Math.PI, p)[0] * Math.PI / 2000; } assert.ok(near(A, 4 * Math.PI, 1e-3), 'surface ' + A);
        const B = PR.raws.bacon(); for (const la of [10, 40, 70]) { const q = B(Math.PI / 2, la * RAD); assert.ok(near(q[0], Math.PI / 2 * Math.cos(la * RAD), 1e-9) && near(q[1], Math.PI / 2 * Math.sin(la * RAD), 1e-12), 'Bacon ' + la); }
        const T = PR.raws.tobmerc(); assert.ok(near(T(1, 60 * RAD)[0], .25, 1e-12) && near(T(0, 60 * RAD)[1], Math.asinh(Math.tan(60 * RAD)), 1e-12));
        const C = PR.raws.central(); assert.ok(near(C(1, 45 * RAD)[1], 1, 1e-12) && C(1, 45 * RAD)[0] === 1);
        const M = PR.raws.comill(); assert.ok(near(M(.7, 0)[0], .7, 0) && near(M(0, 1)[1], .9902 + .1604 - .03054, 1e-12));
        const W3 = PR.raws.wag3(); assert.ok(near(W3(Math.PI, 0)[0], Math.PI, 1e-12) && near(W3(1, 30 * RAD)[0], Math.cos(20 * RAD), 1e-12));
        for (const v of ['euler', 'murd1', 'murd2', 'murd3', 'tissot', 'vitk1']) { const raw = PR.raws.sconic(v, 38 * RAD, 54 * RAD), q = raw(0, 46 * RAD); assert.ok(Math.hypot(...q) < 1e-9, v + ' : le parallèle du milieu au centre'); }
        // Euler : les méridiens gardent leur longueur (ρ = ρc − φ)
        const E = PR.raws.sconic('euler', 38 * RAD, 54 * RAD), y1 = E(0, 40 * RAD)[1], y2 = E(0, 50 * RAD)[1]; assert.ok(near(y2 - y1, 10 * RAD, 1e-9));
        // Adams : l'hémisphère tient dans un carré (posé sur la pointe), le monde dans un carré
        for (const [v, diag] of [['hemi', true], ['ws1', false]]) { const {b} = bbox(PS.make('adams', 0, 0, {v}).outlineRings()); assert.ok(near(b[2] - b[0], b[3] - b[1], 1e-3), v + ' : carré'); }
    });
    await t('🛰 satellite géostationnaire (35 786 km, au-dessus du centre) ; 🗺 carte au millionième : feuille NM-31 pour Paris, méridiens justes à ±2°', () => {
        const G = PS.make('geostat', 10 * RAD, 30 * RAD, {}), lim = Math.acos(6371 / (6371 + 35786)) / RAD; assert.ok(near(lim, 81.3, .05));
        assert.ok(Math.hypot(...G.f(10 * RAD, 0)) < 1e-9, 'sous le satellite : l’équateur à la longitude choisie (jamais la latitude)');
        assert.ok(Number.isFinite(G.f(10 * RAD, 80 * RAD)[0]) && !Number.isFinite(G.f(10 * RAD, 82 * RAD)[0]) && !Number.isFinite(G.f(-90 * RAD, 0)[0]), 'on voit jusqu’à 81,3°');
        const S = PR.imwSheet(null, 2.35, 48.85); assert.equal(S.code, 'NM-31'); assert.deepEqual([S.s, S.n, S.w, S.e], [48, 52, 0, 6]);
        assert.equal(PR.imwSheet('SH-56', 0, 0).code, 'SH-56'); assert.equal(PR.imwSheet('<b>', 2.35, 48.85).code, 'NM-31', 'feuille piégée : celle du centre');
        assert.equal(GC.projExtra({projSheet: 'nm-31'}, 'imw').sheet, 'NM-31'); assert.equal(GC.projExtra({projSheet: 'x" onload'}, 'imw'), null);
        const raw = PR.raws.imwRaw(S); for (const dl of [-2, 2]) { const a = raw(dl * RAD, 48 * RAD), b = raw(dl * RAD, 52 * RAD); assert.ok(near(Math.hypot(b[0] - a[0], b[1] - a[1]), 4 * RAD, 1e-9), 'méridien ' + dl + '° juste'); }
        const P = PS.make('imw', 2.35 * RAD, 48.85 * RAD, {}); assert.ok(Number.isFinite(P.f(3 * RAD, 50 * RAD)[0]) && !Number.isFinite(P.f(3 * RAD, 40 * RAD)[0]), 'une feuille seulement');
        const Q = PS.make('imw', 2.35 * RAD, 48.85 * RAD, {sheet: 'SH-56'}); assert.ok(Number.isFinite(Q.f(152 * RAD, -30 * RAD)[0]), 'la feuille choisie');
    });
    await t('🖨 les patrons : rHEALPix (6 carrés, 5 plis, 7 languettes) et le cube quadrillé (posé comme le dé)', () => {
        const R = PR.rhealpixNet(0); assert.equal(R.faces.length, 6); assert.equal(R.edges.filter(e => e.fold).length, 10, '5 plis vus des deux côtés'); assert.equal(R.edges.filter(e => e.tab).length, 7);
        const Q = PS.cubeNet(0, PR.qscProjection()), D = PS.cubeNet(0); assert.equal(Q.faces.length, 6); assert.equal(Q.edges.filter(e => e.tab).length, 7);
        Q.faces.forEach((F, i) => F.forEach((p, j) => assert.ok(Math.hypot(p[0] - D.faces[i][j][0], p[1] - D.faces[i][j][1]) < .02, `le coin ${i}.${j} au même endroit que celui du dé`)));
    });
};

/* ═════ 2. Navigateur ═════ */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const browserPart = async () => {
    if (!php) { console.log('— PHP absent : navigateur sauté'); return; }
    let chromium = null; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (_) {} }
    if (!chromium) { console.log('— Playwright absent : navigateur sauté'); return; }
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-reserve-')), dir = path.join(tmp, 'data'); fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const env = {...process.env, GENEALOGY_DATA_DIR: dir, GENEALOGY_MEDIA_DIR: path.join(dir, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4', LCNDA_FRONTIERES_DIR: path.join(tmp, 'frontieres')};
    const seed = spawnSync(php, ['-r', String.raw`
require 'lib/paths.php';
$p = new PDO('sqlite:'.DATA_DIR.'/genealogy.sqlite'); $p->exec(file_get_contents(APP_ROOT.'/data/schema.sql')); $p = null;
require 'lib/bootstrap.php'; $pdo = db();
$pdo->exec("INSERT INTO places(id,name,county,country,latitude,longitude) VALUES (1,'Tulle','Corrèze','France',45.2675,1.7711)");
$pdo->exec("INSERT INTO persons(id,first_name,last_name,gender,living_status,is_start,is_private,occupation) VALUES (1,'Jean','MAZAUD','male','deceased',1,0,'')");
$b = (int) $pdo->query("SELECT id FROM event_types WHERE gedcom_tag='BIRT' LIMIT 1")->fetchColumn();
$pdo->exec("INSERT INTO events(scope,person_id,event_type_id,date_text,year,sort_date,place_id) VALUES ('person',1,$b,'1850',1850,'1850-01-01',1)");
echo 'ok';`], {cwd: appRoot, encoding: 'utf8', env});
    if (seed.status !== 0 || !String(seed.stdout).includes('ok')) { console.error(seed.stderr || seed.stdout); failed++; return; }
    const port = await new Promise(res => { const s = net.createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); }), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env, stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(r => setTimeout(r, 100)); } }
    const browser = await chromium.launch();
    const closeAll = p => p.evaluate(() => document.querySelectorAll('dialog[open], .h-dg-dlg').forEach(d => { try { d.close(); } catch (_) {} d.remove(); }));
    try {
        for (const [label, opts] of [['1440 px, clair', {viewport: {width: 1440, height: 900}}], ['390 px, sombre', {viewport: {width: 390, height: 844}, colorScheme: 'dark'}]]) {
            const ctx = await browser.newContext(opts), p = await ctx.newPage(), errors = [];
            p.on('pageerror', e => errors.push(e.message));
            p.on('console', m => { if (m.type() === 'error' && !/favicon|Failed to load resource|ERR_|net::|tile/i.test(m.text())) errors.push(m.text()); });
            p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); });
            await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort()); // rien d'Internet
            await p.goto(base);
            await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.diagramRender?.KINDS?.fleuves && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.carteLibre, null, {timeout: 40000});
            if (opts.colorScheme === 'dark') await p.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
            const noSide = async () => assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'pas de défilement de côté');
            const preview = () => p.$eval('[data-dg-preview]', e => e.innerHTML);
            const settle = () => p.waitForFunction(() => document.querySelector('[data-dg-preview] svg') && !document.querySelector('[data-dg-preview] [data-geo-wait], [data-dg-preview] [data-fb-wait]'), null, {timeout: 30000});
            const open = async o => { await closeAll(p); await p.evaluate(x => { const K = window.LCNDA_EXT.diagramRender.KINDS.fleuves, s0 = {kind: 'fleuves', ...(K.sample ? K.sample() : {})}; s0.o = {...(s0.o || {}), ...(x || {})}; window.LCNDA_EXT.openDiagramEditor(null, {spec: s0, name: 'Réserve'}); }, o || null);
                await p.waitForSelector('dialog.h-dg-dlg[open] [data-dg-preview] svg', {timeout: 20000}); await settle(); };
            const perso = async () => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]'); await p.evaluate(() => document.querySelectorAll('[data-dgp-xsec="projection"]').forEach(d => { d.open = true; })); await p.waitForSelector('.h-dg-dlg [data-prj] [data-prj-proj]', {timeout: 10000}); };
            await t(`🧭 Diagrammes → Projection : les nouvelles dans la liste, variantes Wagner, recherche « Sanson », Krovák choisie, feuille NM-31 (${label})`, async () => {
                await open({proj: 'wagnerx', scale: 'monde'}); assert.doesNotMatch(await preview(), /NaN|Infinity/);
                await perso();
                const opts = await p.$$eval('dialog[open] [data-prj-proj] option', o => o.map(x => x.value)); for (const k of ALL) assert.ok(opts.includes(k), k + ' dans la liste');
                assert.equal(await p.locator('dialog[open] [data-prj-var]').count(), 4, 'Wagner I, II, III et V');
                await p.check('dialog[open] [data-prj-var][value="5"]'); await settle(); assert.doesNotMatch(await preview(), /NaN|Infinity/);
                await p.fill('dialog[open] [data-prj-find]', 'Sanson'); await p.waitForSelector('dialog[open] [data-prj-pick="sinusoidal"]', {timeout: 5000});
                assert.match(await p.textContent('dialog[open] [data-prj-found]'), /Sanson/);
                await p.fill('dialog[open] [data-prj-find]', 'Krovak'); await p.waitForSelector('dialog[open] [data-prj-pick="krovak"]', {timeout: 5000});
                await p.click('dialog[open] [data-prj-pick="krovak"]'); await p.waitForFunction(() => document.querySelector('dialog[open] [data-prj-proj]')?.value === 'krovak', null, {timeout: 10000}); await settle();
                assert.doesNotMatch(await preview(), /NaN|Infinity/); assert.match(await p.textContent('dialog[open] [data-prj]'), /✓ superposer juste une vieille carte/);
                await p.selectOption('dialog[open] [data-prj-proj]', 'imw'); await p.waitForSelector('dialog[open] [data-prj-sheet]'); await settle();
                await p.fill('dialog[open] [data-prj-sheet]', 'nm31'); await p.dispatchEvent('dialog[open] [data-prj-sheet]', 'change');
                await p.waitForFunction(() => document.querySelector('dialog[open] [data-prj-sheet]')?.value === 'NM-31', null, {timeout: 10000}); await settle(); assert.doesNotMatch(await preview(), /NaN|Infinity/);
                await noSide();
            });
            await t(`🖨 les planches : cube quadrillé (bouton), rHEALPix, 12 fuseaux avec un lieu ; sans NaN (${label})`, async () => {
                await open({proj: 'qsc', scale: 'monde'}); await perso();
                await p.click('dialog[open] [data-prj-planche="qsc"]'); await p.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some(d => /surfaces justes/.test(d.textContent) && !d.classList.contains('h-dg-dlg')), null, {timeout: 20000});
                const r = await p.evaluate(async () => { const D = window.LCNDA_EXT.diagramProjections; const q = await D.planche(0, {kind: 'qsc', svgOnly: true}), h = await D.planche(30, {kind: 'rhealpix', svgOnly: true}), f = await D.fuseaux(0, {svgOnly: true, places: [[1.77, 45.27, 'Tulle']]});
                    const c = (s, re) => (s.match(re) || []).length; return {q: [c(q, /data-languette/g), /data-planche-kind="qsc"/.test(q), /NaN/.test(q)], h: [c(h, /data-languette/g), /data-planche-kind="rhealpix"/.test(h), /NaN/.test(h)], f: [c(f, /data-fuseau="\d+"/g), c(f, /data-fuseau-lieu/g), /NaN/.test(f)]}; });
                assert.deepEqual(r.q, [7, true, false]); assert.deepEqual(r.h, [7, true, false]); assert.deepEqual(r.f, [12, 1, false]);
                await closeAll(p);
            });
            await t(`🌍 Carte libre → Choix de la projection : recherche par ancien nom, « aucune », Krovák appliquée (${label})`, async () => {
                await closeAll(p);
                await p.evaluate(() => { const C = window.LCNDA_EXT.carteLibre; C.open(C.normalize({title: 'Essai', view: {bbox: [12, 48.5, 19, 51], width: 900, height: 620}, layers: []})); });
                await p.waitForSelector('dialog.cl-tool[open] [data-cl-map] svg', {timeout: 20000});
                await p.click('.cl-tool [data-cl-cmd="tools"]'); await p.getByText('Choix de la projection…', {exact: true}).first().click(); await p.waitForSelector('dialog.clo-dlg[open] [data-q3-pjfind]', {timeout: 20000});
                // la Carte libre ne propose que les projections calculées par d3 : un ancien nom de l'une d'elles (les fuseaux de Waldseemüller, 1507)
                await p.fill('dialog.clo-dlg[open] [data-q3-pjfind]', 'Waldseemüller');
                const vis = await p.$$eval('dialog.clo-dlg[open] [data-q3-pjk]', l => l.filter(x => !x.hidden).map(x => [x.dataset.q3Pjk, x.querySelector('[data-q3-pjold]')?.textContent || '']));
                const g = vis.find(([k]) => k === 'gores'); assert.ok(g, JSON.stringify(vis)); assert.match(g[1], /Waldseemüller/); assert.ok(vis.length < 6, 'la liste filtrée');
                await p.fill('dialog.clo-dlg[open] [data-q3-pjfind]', 'S-JTSK'); assert.deepEqual(await p.$$eval('dialog.clo-dlg[open] [data-q3-pjk]', l => l.filter(x => !x.hidden).map(x => x.dataset.q3Pjk)), ['krovak']);
                await p.fill('dialog.clo-dlg[open] [data-q3-pjfind]', 'zzzz'); assert.ok(await p.isVisible('dialog.clo-dlg[open] [data-q3-pjnone]'), '« Aucune projection de ce nom. »');
                await p.fill('dialog.clo-dlg[open] [data-q3-pjfind]', 'Krovak'); await p.check('dialog.clo-dlg[open] [name="pj"][value="krovak"]');
                await noSide();
                await p.click('dialog.clo-dlg[open] [data-clo-ok]'); await p.waitForFunction(() => !document.querySelector('dialog.clo-dlg[open]'), null, {timeout: 40000});
                assert.equal(await p.evaluate(() => window.LCNDA_EXT.carteLibre.current()?.spec().view.projection), 'krovak');
                await p.waitForTimeout(400); assert.doesNotMatch(await p.$eval('dialog.cl-tool[open] [data-cl-map]', e => e.innerHTML), /NaN|Infinity/);
                await closeAll(p);
            });
            await t(`aucune erreur JavaScript (${label})`, () => { assert.deepEqual(errors, []); });
            await ctx.close();
        }
    } finally { await browser.close(); proc.kill(); fs.rmSync(tmp, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    if (!process.argv.includes('--sans-navigateur')) await browserPart();
    console.log(failed ? `\n${failed} échec(s), ${n} réussi(s)` : `\n✓ ${n} essais réussis`);
    process.exit(failed ? 1 : 0);
})();
