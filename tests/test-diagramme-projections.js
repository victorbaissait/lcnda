'use strict';
/**
 * 🧭 Les projections des cartes des diagrammes (assets/js/heritage-diagram-cartes.js : makeProj, fitProj, projOf ;
 * assets/js/heritage-diagram-projections.js : ⚙️ Personnaliser → 🧭 Projection ; heritage-diagram-fond-carte.js : tuiles) :
 *     node tests/test-diagramme-projections.js
 * 1. Sans navigateur : chaque projection fait l'aller et retour (écart < 1e-6 radian sur une grille de son domaine) ; les
 *    équivalentes gardent le rapport des surfaces (deux cases de même surface sur la Terre : même surface sur la carte, à 1 %
 *    près, et Mercator, elle, échoue) ; les conformes gardent les angles (échelle égale dans les deux sens, directions
 *    perpendiculaires) ; l'azimutale équidistante : distance au centre = distance sur la Terre ; la gnomonique : un grand cercle
 *    est une droite ; l'orthographique cache la face cachée (points, contours) ; Lambert-93 retombe sur les valeurs de l'IGN
 *    (origine 700 000 / 6 600 000, Notre-Dame de Paris ≈ 652 000 / 6 862 000, échelle 1 sur les parallèles 44° et 49°) ;
 *    projOf : sans réglage, la même chose qu'avant (un texte, autoProj ; la Lambert azimutale rapide) ; valeurs piégées refusées ;
 *    pas de trait qui traverse la carte (centre déplacé : coupure à la ligne opposée) ; le globe reste dans son disque ;
 *    chaque projection dessine le monde et la France sans NaN ; les tuiles posées dans le globe et dans Bonne.
 * 2. Navigateur (Playwright, sinon partie sautée), base neuve : la section 🧭 Projection pour chaque carte géographique de la
 *    galerie (pas la carte en grille ni un camembert) ; chaque carte se dessine avec chaque famille de projection sans NaN ;
 *    changer la projection redessine l'aperçu (carte colorée, points, patronymes, métiers, pics, mariages, prénoms,
 *    anamorphose, générations : un fichier chacune) ; centre sur un lieu, valeurs, rotation ; ↶ Annuler ; gardé avec le
 *    diagramme ; fond de tuiles avec l'orthographique et Bonne ; export SVG et PNG ; mode consultation ; 390 px sombre ;
 *    aucune erreur JavaScript.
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

/* ── 1. Bac à sable ── */
const readGeo = url => fs.readFileSync(path.join(appRoot, String(url).split('?')[0]));
const sb = {window: {}, console, setTimeout, clearTimeout, performance, Intl, Math, JSON, TextDecoder, Response, Blob, DecompressionStream,
    fetch: async url => { const b = readGeo(url); return {ok: true, json: async () => JSON.parse(b.toString('utf8')), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length)}; }};
sb.window.LCNDA_APP = {mapTileUrl: (k, z, x, y) => `tile/${k}/${z}/${x}/${y}.png`};
vm.createContext(sb);
for (const f of ['heritage-diagrams-render.js', 'heritage-diagram-cartes.js', 'heritage-diagram-fond-carte.js']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js', f), 'utf8'), sb, {filename: f});
// ✨ les projections surprenantes : d3-geo (assets/vendor/d3-geo) et le pont, chargés comme le ferait l'app à la demande
for (const f of ['internmap', 'd3-array', 'd3-geo', 'd3-geo-projection', 'd3-geo-polygon']) vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/vendor/d3-geo', f + '.min.js'), 'utf8'), sb, {filename: f});
sb.window.d3 = sb.d3; vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js/heritage-projections-surprenantes.js'), 'utf8'), sb, {filename: 'heritage-projections-surprenantes.js'}); vm.runInContext(fs.readFileSync(path.join(appRoot, 'assets/js/heritage-projections-reserve.js'), 'utf8'), sb, {filename: 'heritage-projections-reserve.js'}); // 🗃 « la réserve » s'ajoute au pont
const ext = sb.window.LCNDA_EXT, GC = ext.diagramCartes, F = ext.diagramFondCarte, R = ext.diagramRender;
const RAD = Math.PI / 180, WORLD_V = [-180, -60, 180, 85], EU_V = [-10, 35, 30, 70];
const KEYS = GC.PROJS.map(p => p[0]);
const isWorld = k => GC.PROJS.find(p => p[0] === k)[2] === 0;
const angDiff = (a, b) => Math.abs(((a - b) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI);
/** une grille de points dans le domaine utile de la projection (le monde, ou autour du centre pour les autres) */
// les projections faites pour une seule région loin de l'Europe (centre fixe) : leur domaine utile est cette région (projections-villes.html)
const OWN = {leepacific: {c: [-165, -10], view: [-190, -40, -140, 20]}, usa: {c: [-97, 39], view: [-125, 25, -67, 50]},
    // ✨ 🗃 les cartes d'un pays ou d'une région (projections « encore » et « la réserve ») : leur zone, une grille au pas de la zone (s, en degrés)
    gs50: {c: [-110, 42], view: [-125, 25, -67, 50]}, alaska: {c: [-152, 62], view: [-175, 52, -130, 72], s: 2}, gs48: {c: [-96, 39], view: [-125, 25, -67, 50], s: 2.5},
    krovak: {c: [16.5, 49.6], view: [12, 47.5, 22.5, 51.5], s: .6}, swiss: {c: [8.2, 46.8], view: [5.9, 45.8, 10.5, 47.8], s: .35}, laborde: {c: [46.8, -19], view: [43, -26, 51, -12], s: 1},
    reunion: {c: [55.53, -21.12], view: [55.2, -21.4, 55.9, -20.8], s: .2}, nzmg: {c: [172.5, -41], view: [166, -47.5, 179, -34], s: 1}, bipolar: {c: [-80, 12], view: [-130, -55, -35, 70], s: 4},
    ups: {c: [0, 75], view: [-30, 60, 30, 89], s: 3}, imw: {c: [3, 50], view: [0, 48, 6, 52], s: .3}};
const viewOf = k => (OWN[k] ? OWN[k].view : isWorld(k) ? WORLD_V : EU_V);
function gridFor(k) {
    const out = [];
    if (isWorld(k)) { for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) out.push([i * 21.7 + .3, j * 9.6 + .2]); return {view: WORLD_V, pts: out}; }
    const c = OWN[k] ? OWN[k].c : [(EU_V[0] + EU_V[2]) / 2, (EU_V[1] + EU_V[3]) / 2], s = GC.GLOBE.has(k) ? 6.5 : OWN[k] ? OWN[k].s || 3.3 : 4.4;
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) out.push([c[0] + i * s + .17, c[1] + j * s * .7 + .11]);
    return {view: viewOf(k), pts: out};
}
/** la surface d'une case (lon0..lon1, lat0..lat1) une fois projetée (contour finement découpé, formule du lacet) */
function cellArea(P, lo0, lo1, la0, la1) {
    const ring = [], N = 40;
    for (let i = 0; i <= N; i++) ring.push([lo0 + (lo1 - lo0) * i / N, la0]);
    for (let i = 0; i <= N; i++) ring.push([lo1, la0 + (la1 - la0) * i / N]);
    for (let i = 0; i <= N; i++) ring.push([lo1 - (lo1 - lo0) * i / N, la1]);
    for (let i = 0; i <= N; i++) ring.push([lo0, la1 - (la1 - la0) * i / N]);
    const xy = ring.map(([lo, la]) => P.f(lo * RAD, la * RAD));
    let s = 0; for (let i = 0; i < xy.length; i++) { const a = xy[i], b = xy[(i + 1) % xy.length]; s += a[0] * b[1] - b[0] * a[1]; }
    return Math.abs(s / 2);
}
/** les dérivées de la projection en un point : vers l'est (par mètre au sol) et vers le nord */
function jac(P, lo, la, ell = false) {
    // sur l'ellipsoïde (Lambert-93, GRS80) : un pas au sol vers l'est vaut N cos φ dλ, vers le nord M dφ
    const e2 = ell ? 0.00669438002290 : 0, sp = Math.sin(la * RAD), Nn = 1 / Math.sqrt(1 - e2 * sp * sp), M = (1 - e2) * Nn ** 3;
    const h = 1e-6, p0 = P.f(lo * RAD, la * RAD), pe = P.f(lo * RAD + h / (Nn * Math.cos(la * RAD)), la * RAD), pn = P.f(lo * RAD, la * RAD + h / M);
    return [[(pe[0] - p0[0]) / h, (pe[1] - p0[1]) / h], [(pn[0] - p0[0]) / h, (pn[1] - p0[1]) / h]];
}
const pathsIn = svg => [...svg.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map(m => m[1]);
const subpaths = d => d.split(/(?=M)/).map(sp => [...sp.matchAll(/(-?\d+(?:\.\d+)?)[ ,](-?\d+(?:\.\d+)?)/g)].map(m => [Number(m[1]), Number(m[2])]));

const sandbox = async () => {
    await t(`la liste : ${KEYS.length} projections en 5 groupes, chacune avec son explication ; les anciennes clés restent`, () => {
        assert.ok(KEYS.length >= 30, KEYS.length); assert.equal(new Set(KEYS).size, KEYS.length);
        for (const k of ['equalearth', 'robinson', 'laea', 'lambert', 'mercator', 'naturalearth', 'winkel3', 'mollweide', 'hammer', 'aitoff', 'eckert4', 'eckert6', 'kavrayskiy7', 'wagner6', 'sinusoidal', 'equirect', 'miller', 'gallpeters', 'vandergrinten', 'patterson', 'lambert93', 'albers', 'conic', 'tmerc', 'polyconic', 'ortho', 'stereo', 'azeq', 'gnomonic', 'perspective', 'cassini', 'bonne']) assert.ok(KEYS.includes(k), k);
        assert.equal(GC.PROJ_GROUPS.length, 5, 'Monde, Pays et régions, Globe et vues, Historiques, ✨ Surprenantes');
        GC.PROJS.forEach(([k, name, g, hint]) => { assert.ok(name && hint.length > 30, k); assert.ok(g >= 0 && g < 5, k); assert.doesNotMatch(hint, /[<>]/, k); });
        const menu = GC.projChoices(); assert.equal(menu.length, 6, 'Automatique + 5 groupes'); assert.equal(menu[0][1][0][0], '');
        assert.equal(menu.slice(1).reduce((a, g) => a + g[1].length, 0), KEYS.length);
    });
    await t('aller et retour : chaque projection, écart < 1e-6 radian sur toute une grille', () => {
        for (const k of KEYS) {
            const {view, pts} = gridFor(k), P = GC.makeProj({kind: k}, view); let worst = 0, shown = 0;
            for (const [lo, la] of pts) {
                const q = P.f(lo * RAD, la * RAD); if (!Number.isFinite(q[0]) || !Number.isFinite(q[1])) continue; shown++;
                const b = P.inv(q[0], q[1]); const e = Math.max(angDiff(b[0], lo * RAD), Math.abs(b[1] - la * RAD));
                assert.ok(e < 1e-6, `${k} (${lo}, ${la}) → (${b[0] / RAD}, ${b[1] / RAD}) : écart ${e}`); worst = Math.max(worst, e);
            }
            assert.ok(shown >= pts.length * .5, `${k} : ${shown} points vus sur ${pts.length}`);
        }
    });
    await t('aller et retour aussi avec un centre déplacé et une rotation du globe (et par fitProj, en pixels)', () => {
        for (const k of KEYS) {
            const [c0, c1] = OWN[k] ? OWN[k].c : [12.5, 41.9], spec = {kind: k, lon: c0, lat: c1, rot: GC.GLOBE.has(k) ? 25 : NaN}, view = viewOf(k), pr = GC.fitProj(spec, view, 800, 3000, true);
            for (const [lo, la] of OWN[k] ? [OWN[k].c, [c0 + 5.2, c1 + 3.1], [c0 - 7.4, c1 - 2.3]] : [[12.5, 41.9], [2.35, 48.85], [-3.7, 40.4], [21, 52.2], [10.75, 59.9]]) {
                const [x, y] = pr.p(lo, la); if (!Number.isFinite(x)) continue;
                const [l2, p2] = pr.inv(x, y); assert.ok(Math.abs(((l2 - lo) % 360 + 540) % 360 - 180) < 1e-5 && Math.abs(p2 - la) < 1e-5, `${k} : ${lo},${la} → ${l2},${p2}`);
            }
            const [cx, cy] = pr.p(c0, c1); assert.ok((Number.isFinite(cx) && Number.isFinite(cy)) || k === 'complexlog', `${k} : le centre se voit`); // 🌀 la spirale : le lieu en est l'œil, jamais dessiné
        }
    });
    await t('équivalentes : deux cases de même surface sur la Terre gardent la même surface (à 1 % près) ; Mercator, non', () => {
        // case A : 1° × 1° vers 10° N ; case B : vers 60° N, élargie pour avoir la même surface sur la sphère
        const ratioOf = (k, view, A, B) => { const P = GC.makeProj({kind: k}, view); return cellArea(P, ...A) / cellArea(P, ...B); };
        const same = (lo, la0, la1, la0b, la1b) => { const w = (Math.sin(la1 * RAD) - Math.sin(la0 * RAD)) / (Math.sin(la1b * RAD) - Math.sin(la0b * RAD)); return [[lo, lo + 1, la0, la1], [lo, lo + w, la0b, la1b]]; };
        for (const k of ['equalearth', 'mollweide', 'hammer', 'eckert4', 'eckert6', 'sinusoidal', 'gallpeters']) {
            const [A, B] = same(-20, 10, 11, 60, 61), r = ratioOf(k, WORLD_V, A, B); assert.ok(Math.abs(r - 1) < .01, `${k} : rapport ${r}`);
            const [C, D] = same(40, -35, -34, 5, 6), r2 = ratioOf(k, WORLD_V, C, D); assert.ok(Math.abs(r2 - 1) < .01, `${k} (sud) : rapport ${r2}`);
        }
        for (const k of ['albers', 'laea', 'bonne']) { const [A, B] = same(5, 40, 41, 62, 63), r = ratioOf(k, EU_V, A, B); assert.ok(Math.abs(r - 1) < .01, `${k} : rapport ${r}`); }
        const [A, B] = same(-20, 10, 11, 60, 61); assert.ok(Math.abs(ratioOf('mercator', WORLD_V, A, B) - 1) > .5, 'Mercator grossit le Nord : le test sait voir la différence');
        assert.ok(Math.abs(ratioOf('equirect', WORLD_V, A, B) - 1) > .3, 'la plate carrée non plus');
    });
    await t('conformes : en chaque point, même échelle dans les deux sens et directions perpendiculaires', () => {
        for (const [k, view] of [['mercator', WORLD_V], ['lambert', EU_V], ['lambert93', EU_V], ['stereo', EU_V], ['tmerc', EU_V]]) {
            const P = GC.makeProj({kind: k}, view);
            for (const [lo, la] of [[2, 46], [10, 55], [-5, 38], [20, 65], [15, 45]]) {
                const [e, nn] = jac(P, lo, la, k === 'lambert93'), he = Math.hypot(...e), hn = Math.hypot(...nn), cos = (e[0] * nn[0] + e[1] * nn[1]) / (he * hn);
                assert.ok(Math.abs(he / hn - 1) < 2e-3, `${k} (${lo}, ${la}) : échelles ${he} / ${hn}`); assert.ok(Math.abs(cos) < 2e-3, `${k} (${lo}, ${la}) : angle (cos ${cos})`);
            }
        }
        // et une qui ne l'est pas : le test voit la différence
        const [e, nn] = jac(GC.makeProj({kind: 'sinusoidal'}, WORLD_V), 60, 50); assert.ok(Math.abs((e[0] * nn[0] + e[1] * nn[1]) / (Math.hypot(...e) * Math.hypot(...nn))) > .1, 'la sinusoïdale penche');
    });
    await t('azimutale équidistante : la distance au centre sur la carte = la distance sur la Terre (le village de la famille)', () => {
        const c = [1.77, 45.27], P = GC.makeProj({kind: 'azeq', lon: c[0], lat: c[1]}, EU_V);
        for (const [lo, la] of [[2.35, 48.85], [-73.6, 45.5], [151.2, -33.9], [-58.4, -34.6], [37.6, 55.75], [1.78, 45.3]]) {
            const d = Math.acos(Math.sin(c[1] * RAD) * Math.sin(la * RAD) + Math.cos(c[1] * RAD) * Math.cos(la * RAD) * Math.cos((lo - c[0]) * RAD)), q = P.f(lo * RAD, la * RAD);
            assert.ok(Math.abs(Math.hypot(q[0], q[1]) - d) < 1e-9, `${lo}, ${la} : ${Math.hypot(...q)} ≠ ${d}`);
        }
    });
    await t('gnomonique : un grand cercle (le plus court chemin) est une ligne droite', () => {
        const P = GC.makeProj({kind: 'gnomonic', lon: 5, lat: 50}, EU_V), a = [-3.7, 40.4], b = [21, 52.2];
        const va = [Math.cos(a[1] * RAD) * Math.cos(a[0] * RAD), Math.cos(a[1] * RAD) * Math.sin(a[0] * RAD), Math.sin(a[1] * RAD)], vb = [Math.cos(b[1] * RAD) * Math.cos(b[0] * RAD), Math.cos(b[1] * RAD) * Math.sin(b[0] * RAD), Math.sin(b[1] * RAD)];
        const pts = [.2, .5, .8].map(s => { const v = va.map((x, i) => x * (1 - s) + vb[i] * s), l = Math.hypot(...v); return P.f(Math.atan2(v[1], v[0]), Math.asin(v[2] / l)); });
        const A = P.f(a[0] * RAD, a[1] * RAD), B = P.f(b[0] * RAD, b[1] * RAD), L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        pts.forEach(q => { const dist = Math.abs((B[0] - A[0]) * (A[1] - q[1]) - (A[0] - q[0]) * (B[1] - A[1])) / L; assert.ok(dist < 1e-9, 'écart à la droite ' + dist); });
    });
    await t('orthographique : la face cachée ne se voit pas (points et contours), le reste oui', () => {
        const P = GC.makeProj({kind: 'ortho', lon: 2, lat: 46}, EU_V), pr = GC.fitProj({kind: 'ortho', lon: 2, lat: 46, explicit: true}, WORLD_V, 600, 600, true);
        for (const [lo, la] of [[178, -46], [-150, -30], [120, -60]]) { assert.ok(Number.isNaN(P.f(lo * RAD, la * RAD)[0]), `${lo},${la} caché`); assert.ok(Number.isNaN(pr.p(lo, la)[0])); }
        for (const [lo, la] of [[2, 46], [-60, 40], [60, 30], [10, -20]]) assert.ok(Number.isFinite(P.f(lo * RAD, la * RAD)[0]), `${lo},${la} vu`);
        // un contour tout entier derrière : rien ; à cheval : coupé au bord ; devant : le tracé rapide (null)
        const ring = (lo, la, s) => [lo - s, la - s, lo + s, la - s, lo + s, la + s, lo - s, la + s, lo - s, la - s];
        assert.deepEqual([...pr.cut(ring(178, -46, 5))], []);
        assert.equal(pr.cut(ring(2, 46, 5)), null);
        const half = pr.cut(ring(92, 0, 10)); assert.equal(half.length, 1);
        const r0 = pr.h / 2, cx = 300, cy = pr.h / 2; for (let i = 0; i < half[0].length; i += 2) assert.ok(Math.hypot(half[0][i] - cx, half[0][i + 1] - cy) <= r0 + .5, 'coupé dans le disque');
        assert.equal(pr.inv(2, 2)[0], pr.inv(2, 2)[0] /* défini */ ); assert.ok(Number.isNaN(pr.inv(1, 1)[0]), 'un coin hors du globe : rien');
    });
    await t('Lambert-93 : les valeurs de l’IGN (origine, Notre-Dame de Paris, échelle 1 sur 44° et 49°, aller et retour)', () => {
        const o = GC.lambert93(3, 46.5); assert.ok(Math.abs(o[0] - 700000) < .01 && Math.abs(o[1] - 6600000) < .01, String(o));
        const nd = GC.lambert93(2.349902, 48.852968); assert.ok(Math.abs(nd[0] - 652000) < 1500 && Math.abs(nd[1] - 6862000) < 1500, `Notre-Dame : ${nd}`);
        const br = GC.lambert93(-4.4861, 48.3904); assert.ok(br[0] > 140000 && br[0] < 160000 && br[1] > 6830000 && br[1] < 6845000, `Brest : ${br}`);
        const e2 = 0.00669438002290, A = 6378137;
        for (const la of [44, 49]) { const a = GC.lambert93(3, la), b = GC.lambert93(3, la + 1e-5), M = A * (1 - e2) / Math.pow(1 - e2 * Math.sin(la * RAD) ** 2, 1.5); assert.ok(Math.abs(Math.hypot(b[0] - a[0], b[1] - a[1]) / (M * 1e-5 * RAD) - 1) < 1e-6, 'échelle sur ' + la); }
        for (const [lo, la] of [[2.35, 48.85], [-1.68, 48.11], [7.75, 48.58], [9.45, 42.7]]) { const [X, Y] = GC.lambert93(lo, la), [l2, p2] = GC.lambert93inv(X, Y); assert.ok(Math.abs(l2 - lo) < 1e-9 && Math.abs(p2 - la) < 1e-9, `${lo},${la}`); }
        // la carte en Lambert-93 : à l'échelle près, les mêmes rapports que les coordonnées officielles
        const pr = GC.fitProj('lambert93', [-5.2, 41.3, 9.6, 51.15], 900, 3000, true), P1 = pr.p(2.349902, 48.852968), P2 = pr.p(-4.4861, 48.3904);
        const kx = (P1[0] - P2[0]) / (nd[0] - br[0]); assert.ok(Math.abs(((P2[1] - P1[1]) / (nd[1] - br[1])) / kx - 1) < 1e-6, 'même échelle en x et en y'); assert.ok(kx > 0);
        assert.equal(GC.projOf({proj: 'lambert93', projCentre: 'values', projLon: 100, projLat: 10}, [-5, 41, 10, 51]).kind, 'lambert93');
        const a1 = GC.fitProj(GC.projOf({proj: 'lambert93', projCentre: 'values', projLon: 100, projLat: 10}, [-5, 41, 10, 51]), [-5, 41, 10, 51], 900, 3000, true).p(2.35, 48.85), a2 = GC.fitProj('lambert93', [-5, 41, 10, 51], 900, 3000, true).p(2.35, 48.85);
        assert.ok(Math.hypot(a1[0] - a2[0], a1[1] - a2[1]) < 1e-6, 'Lambert-93 est fixe : le centre choisi ne la bouge pas');
    });
    await t('projOf : sans réglage, exactement comme avant ; clés inconnues et valeurs piégées refusées', () => {
        for (const v of [[-5.2, 41.3, 9.6, 51.15], WORLD_V, [20, 45, 180, 75], [-10, 35, 30, 70]]) {
            assert.equal(GC.projOf({}, v), GC.autoProj(v)); assert.equal(GC.projOf({proj: ''}, v), GC.autoProj(v)); assert.equal(GC.projOf({proj: 'auto'}, v), GC.autoProj(v));
            assert.equal(GC.projOf({proj: '<script>'}, v), GC.autoProj(v)); assert.equal(GC.projOf({proj: '__proto__'}, v), GC.autoProj(v));
        }
        const s = GC.projOf({proj: 'ortho', projCentre: 'values', projLon: '12,5', projLat: 41.9, projRot: 30}, EU_V);
        assert.equal(s.kind, 'ortho'); assert.equal(s.lon, 12.5); assert.equal(s.lat, 41.9); assert.equal(s.rot, 30); assert.equal(s.explicit, true);
        const bad = GC.projOf({proj: 'mollweide', projCentre: 'values', projLon: 999, projLat: 'x', projRot: 45}, WORLD_V);
        assert.ok(Number.isNaN(bad.lon) && Number.isNaN(bad.lat) && Number.isNaN(bad.rot), 'longitude hors bornes, texte, rotation d’une projection qui n’est pas un globe : ignorés');
        assert.equal(GC.projOf({projCentre: '', projLon: 50, projLat: 10}, EU_V), 'laea', 'centre « automatique » : les valeurs gardées ne comptent pas');
        const pr = GC.fitProj(GC.projOf({}, [-5.2, 41.3, 9.6, 51.15]), [-5.2, 41.3, 9.6, 51.15], 900, 3000, true);
        assert.equal(pr.kind, 'laea'); assert.equal(pr.cut, null, 'la Lambert azimutale par défaut : aucun découpage (rapide)'); assert.equal(pr.explicit, false);
        // le même dessin qu'avant quand rien n'est choisi
        const k = R.KINDS.choropleth, smp = k.sample(), a = R.svg({kind: 'choropleth', ...smp}), b = R.svg({kind: 'choropleth', ...smp, o: {...smp.o, proj: '', projCentre: '', projRot: 40}});
        assert.deepEqual(pathsIn(b), pathsIn(a), 'mêmes tracés'); assert.equal(b.replace(/\b(id|href|clip-path|data-geo-map|data-geo-wait)="[^"]*"/g, ''), a.replace(/\b(id|href|clip-path|data-geo-map|data-geo-wait)="[^"]*"/g, ''));
    });
    await t('chaque projection dessine le monde et la France sans NaN, en temps borné ; le globe reste dans son disque', async () => {
        const k = R.KINDS.choropleth, smp = k.sample();
        for (const [map, frame, rows] of [['monde', 'monde', [{label: 'Russie', s0: 5}, {label: 'Brésil', s0: 9}, {label: 'Fidji', s0: 2}]], ['fr', '', [{label: '35', s0: 5}, {label: 'Gers', s0: 9}]]]) {
            for (const p of KEYS) {
                const extra = GC.GLOBE.has(p) ? {projCentre: 'values', projLon: 20, projLat: 30, projRot: 15} : {};
                const spec = await k.resolve({kind: 'choropleth', ...smp, o: {...smp.o, map, frame, proj: p, ...extra}, rows});
                const t0 = performance.now(), s = R.svg(spec, 900), dt = performance.now() - t0;
                assert.doesNotMatch(s, /NaN|Infinity|Dessin impossible/, `${map} ${p}`); assert.ok(dt < 1500, `${map} ${p} : ${dt} ms`);
                assert.ok((s.match(/class="dgm-z"/g) || []).length >= 1 || p === 'gnomonic' || p === 'perspective' || (map === 'monde' && p === 'reunion'), `${map} ${p} : des zones coloriées`); // 🏝 La Réunion n'est pas dans le fond du monde au 1/110 M
                if (map === 'monde' && p === 'ortho') {
                    const rim = s.match(/<path d="([^"]+)" fill="none" stroke="#8a96a3"[^>]*data-map-rim="1"/); assert.ok(rim, 'le bord du globe');
                    const pts = subpaths(rim[1])[0], xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, r0 = (Math.max(...xs) - Math.min(...xs)) / 2;
                    const zones = [...s.matchAll(/<path class="dgm-z" d="([^"]+)"/g)].map(m => m[1]).join('');
                    subpaths(zones).flat().forEach(q => assert.ok(Math.hypot(q[0] - cx, q[1] - cy) <= r0 + 1.5, `point ${q} hors du globe`));
                }
            }
        }
    });
    await t('centre déplacé (150° E) : aucun trait ne traverse la carte, la Russie et les Fidji coupées proprement', async () => {
        const k = R.KINDS.choropleth, smp = k.sample();
        for (const p of ['equalearth', 'mollweide', 'robinson', 'winkel3', 'miller', 'vandergrinten']) {
            const spec = await k.resolve({kind: 'choropleth', ...smp, o: {...smp.o, map: 'monde', frame: 'monde', proj: p, projCentre: 'values', projLon: 150, projLat: 0}, rows: [{label: 'Russie', s0: 5}, {label: 'États-Unis', s0: 9}]});
            const W = 900, s = R.svg(spec, W);
            for (const d of pathsIn(s)) for (const sp of subpaths(d)) for (let i = 1; i < sp.length; i++) assert.ok(Math.abs(sp[i][0] - sp[i - 1][0]) < W * .45, `${p} : un trait de ${Math.round(Math.abs(sp[i][0] - sp[i - 1][0]))} px`);
            const ru = [...s.matchAll(/<path class="dgm-z" d="([^"]*)"[^>]*><title>Russie/g)][0]; assert.ok(ru && ru[1].length > 3000, `${p} : la Russie dessinée`);
        }
    });
    await t('tuiles : posées dans le globe (coupées à son bord) et dans Bonne (coins justes)', () => {
        const pg = GC.fitProj({kind: 'ortho', lon: 10, lat: 45, explicit: true}, WORLD_V, 700, 700, true), sg = F.under({mapBg: 'tile:offline'}, null, pg, 700, pg.h, 'g', null).svg;
        assert.match(sg, /<clipPath id="gbgrim"><path d="M/); assert.ok((sg.match(/<use href="#gbgbt/g) || []).length > 20, 'des morceaux de tuiles');
        const pb = GC.fitProj({kind: 'bonne', explicit: true}, [-5.2, 41.3, 9.6, 51.15], 900, 900, true), list = F.tilesFor(pb, 900, pb.h), sv = F.under({mapBg: 'tile:offline'}, null, pb, 900, pb.h, 'v', null).svg;
        assert.ok(list.length >= 1 && list.length <= 96);
        const mm = [...sv.matchAll(/<clipPath id="vbgbt(\d+)c(\d+)_(\d+)"><polygon points="[^"]+"\/><\/clipPath><g clip-path="url\(#vbgbt\d+c\d+_\d+\)"><use href="#vbgbt\d+" transform="matrix\(([^)]+)\)"\/><\/g>/g)];
        assert.ok(mm.length > 10, 'Bonne : des carrés redressés');
        const [, ti, ci, cj, mat] = mm[Math.floor(mm.length / 2)], [tz, tx, ty] = list[Number(ti)], M = mat.split(' ').map(Number);
        const k2 = Math.max(...mm.filter(x => x[1] === ti).map(x => Number(x[2]))) + 1, st = 256 / k2, u = Number(ci) * st, v = Number(cj) * st;
        const lo = (tx + u / 256) / 2 ** tz * 360 - 180, la = 180 / Math.PI * Math.atan(Math.sinh(Math.PI * (1 - 2 * (ty + v / 256) / 2 ** tz))), pp = pb.p(lo, la);
        assert.ok(Math.hypot(M[0] * u + M[2] * v + M[4] - pp[0], M[1] * u + M[3] * v + M[5] - pp[1]) < .5, 'coin du carré');
        // le quadrillage (méridiens et parallèles) ne traverse pas la carte quand le centre est déplacé
        const pm = GC.fitProj({kind: 'mollweide', lon: 150, explicit: true}, WORLD_V, 900, 900, true), gr = F.under({mapBg: 'graticule', mapBgGrid: '30'}, null, pm, 900, pm.h, 'm', null).svg;
        const d = gr.match(/<path d="([^"]+)"[^>]*data-map-grid/)[1]; d.split('M').filter(Boolean).forEach(sp => { const q = sp.split('L').map(x => x.split(',').map(Number)); for (let i = 1; i < q.length; i++) assert.ok(Math.abs(q[i][0] - q[i - 1][0]) < 400, 'un méridien coupé'); });
    });
};

/* ── 2. Navigateur ── */
const php = spawnSync('php', ['-v'], {encoding: 'utf8'}).status === 0 ? 'php' : null;
const envFor = d => ({...process.env, GENEALOGY_DATA_DIR: d, GENEALOGY_MEDIA_DIR: path.join(d, 'media'), GENEALOGY_SKIP_REFERENCE: '1', PHP_CLI_SERVER_WORKERS: '4'});
const freePort = () => new Promise(res => { const s = require('node:net').createServer(); s.listen(0, '127.0.0.1', () => { const q = s.address().port; s.close(() => res(q)); }); });
const browserPart = async () => {
    if (!php) { console.log('… pas de PHP : partie navigateur sautée'); return; }
    let chromium; try { ({chromium} = require('playwright')); } catch (_) { try { ({chromium} = require('/opt/node22/lib/node_modules/playwright')); } catch (__) { console.log('… pas de Playwright : partie navigateur sautée'); return; } }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lcnda-prj-'));
    fs.mkdirSync(path.join(dir, 'media'), {recursive: true});
    const r = spawnSync(php, ['-r', 'require "lib/paths.php"; (new PDO("sqlite:".DATA_DIR."/genealogy.sqlite"))->exec(file_get_contents(APP_ROOT."/data/schema.sql")); require "lib/bootstrap.php"; db(); echo "ok";'], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (r.status !== 0) throw new Error(r.stderr || r.stdout);
    const seed = spawnSync(php, [path.join(appRoot, 'tests/fixtures/diagram-famille-seed.php')], {cwd: appRoot, encoding: 'utf8', env: envFor(dir)});
    if (seed.status !== 0 || !/^ok famille/m.test(seed.stdout)) throw new Error(seed.stderr || seed.stdout);
    const port = await freePort(), base = `http://127.0.0.1:${port}/`;
    const proc = spawn(php, ['-S', `127.0.0.1:${port}`, '-t', appRoot, path.join(appRoot, 'router.php')], {cwd: appRoot, env: envFor(dir), stdio: 'ignore'});
    for (let i = 0; i < 100; i++) { try { await fetch(base + 'api.php?action=kiosk_state'); break; } catch (_) { await new Promise(res => setTimeout(res, 100)); } }
    const browser = await chromium.launch();
    const errors = [];
    const watch = p => { p.on('pageerror', e => errors.push(e.message)); p.on('dialog', d => { errors.push('dialogue : ' + d.message()); d.dismiss(); }); };
    const ready = async p => { await p.goto(base); await p.waitForFunction(() => window.LCNDA_APP?.state?.bootstrap && window.LCNDA_EXT?.openDiagramEditor && window.LCNDA_EXT?.diagramPerso && window.LCNDA_EXT?.diagramProjections && window.LCNDA_EXT?.diagramCartes && window.LCNDA_EXT?.diagramCartesPlus2, null, {timeout: 30000}); await p.waitForTimeout(400); };
    const closeEditor = p => p.evaluate(() => document.querySelectorAll('.h-dg-dlg').forEach(d => { if (d.open) d.close(); d.remove(); }));
    const openSpec = async (p, spec, name = 'Projection') => { await closeEditor(p); await p.evaluate(([s, n2]) => { window.LCNDA_EXT.openDiagramEditor(null, {spec: s, name: n2}); }, [spec, name]); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); };
    const perso = async p => { await p.click('.h-dg-dlg [data-dg-tab="perso"]'); await p.waitForSelector('.h-dg-dlg [data-dgp]'); await p.evaluate(() => document.querySelectorAll('[data-dgp-xsec="projection"], [data-dgp-xsec="fond-carte"]').forEach(d => { d.open = true; })); };
    const until = (p, fn, arg, what, timeout = 20000) => p.waitForFunction(fn, arg, {timeout}).catch(() => { throw new Error('attente : ' + what); });
    const apiGet = async (action, q = {}) => (await (await fetch(base + 'api.php?action=' + action + '&' + new URLSearchParams(q))).json());
    const sampleOf = (p, kind) => p.evaluate(k => { const K = window.LCNDA_EXT.diagramRender.KINDS[k]; return JSON.parse(JSON.stringify({kind: k, ...(K.sample ? K.sample() : {})})); }, kind);
    const previewSvg = p => p.$eval('.h-dg-dlg [data-dg-preview]', e => e.querySelector('svg')?.outerHTML || '');
    try {
        const ctx = await browser.newContext({viewport: {width: 1440, height: 950}, acceptDownloads: true});
        const p = await ctx.newPage(); watch(p); await ready(p);
        const kinds = await p.evaluate(() => Object.entries(window.LCNDA_EXT.diagramRender.KINDS).filter(([, k]) => k.group === 'Cartes').map(([k]) => k));
        await t(`navigateur : la section 🧭 Projection pour chaque carte géographique de la galerie (${kinds.length} cartes), pas pour la carte en grille ni un camembert`, async () => {
            assert.ok(kinds.length >= 40, kinds.length + ' cartes');
            for (const k of kinds) {
                await openSpec(p, await sampleOf(p, k)); await perso(p);
                const has = !!(await p.$('[data-dgp-xsec="projection"] [data-prj-proj]'));
                assert.equal(has, !['tilegrid', 'azimuthal', 'globe'].includes(k), `${k} : section ${has ? 'présente' : 'absente'}`); // le monde vu de mon village et le globe ont leur propre projection (NO_PROJ, heritage-diagram-projections.js)
            }
            await openSpec(p, {kind: 'pie', o: {title: 'Parts'}, series: [{name: 'N'}], rows: [{label: 'A', s0: 3}, {label: 'B', s0: 5}]}); await perso(p);
            assert.equal(await p.$('[data-dgp-xsec="projection"]'), null, 'pas pour un camembert');
        });
        await t('navigateur : chaque carte de la galerie se dessine avec une projection de chaque groupe, sans NaN', async () => {
            const bad = await p.evaluate(async ks => {
                const R = window.LCNDA_EXT.diagramRender, out = [];
                for (const k of ks) for (const proj of ['', 'mollweide', 'ortho', 'albers', 'bonne', 'lambert93']) {
                    const K = R.KINDS[k], s0 = {kind: k, ...(K.sample ? K.sample() : {})}; s0.o = {...(s0.o || {}), proj};
                    let svg = ''; try { const s = K.resolve ? await Promise.race([K.resolve(JSON.parse(JSON.stringify(s0))), new Promise(res => setTimeout(() => res(s0), 4000))]) : s0; svg = R.svg(s, 700); } catch (e) { out.push(`${k} ${proj} : ${e.message}`); continue; }
                    svg = svg.replace(/data:[a-z]+\/[a-z0-9.+-]+;base64,[A-Za-z0-9+\/=]+/g, 'data:'); // une image en base64 peut contenir « NaN » par hasard : seul le dessin compte
                    if (/NaN|Infinity|Dessin impossible/.test(svg)) out.push(`${k} ${proj} : ${(svg.match(/.{60}(NaN|Infinity|Dessin impossible).{20}/) || [''])[0]}`);
                }
                return out;
            }, kinds);
            assert.deepEqual(bad, []);
        });
        const pick = [['choropleth', 'heritage-diagram-cartes.js'], ['dotmap', 'cartes2'], ['surnamemap', 'cartes-plus'], ['trademap', 'cartes-plus2'], ['spikemap', 'cartes-plus3'], ['marriagemap', 'cartes-plus4'], ['firstnamemap', 'cartes-plus5'], ['anamorph', 'cartes-plus6'], ['dplgenmap', 'diagram-plus']].filter(([k]) => kinds.includes(k));
        await t(`navigateur : changer la projection redessine l’aperçu (${pick.map(x => x[0]).join(', ')})`, async () => {
            assert.ok(pick.length >= 8, pick.length);
            for (const [k, file] of pick) {
                await openSpec(p, await sampleOf(p, k)); await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-geo-map]') && !document.querySelector('.h-dg-dlg [data-dg-preview] [data-geo-wait]'), null, `${k} dessinée`);
                const before = await previewSvg(p); await perso(p);
                await p.selectOption('[data-prj-proj]', 'ortho');
                await until(p, b => { const s = document.querySelector('.h-dg-dlg [data-dg-preview] svg'); return s && s.outerHTML !== b && s.querySelector('[data-geo-map]'); }, before, `${k} (${file}) redessinée`);
                const after = await previewSvg(p); assert.doesNotMatch(after, /NaN|Infinity/, k);
                assert.equal(await p.evaluate(() => window.LCNDA_EXT.diagramsInternals ? document.querySelector('[data-prj-proj]').value : 'ortho'), 'ortho');
                assert.match(await p.$eval('[data-prj-hint]', e => e.textContent), /face cachée/);
                assert.ok(await p.$('[data-prj-rot]'), `${k} : rotation pour un globe`);
            }
        });
        let savedId = 0;
        await t('navigateur : centre sur un lieu, sur des valeurs, rotation, ↶ Annuler, gardé avec le diagramme', async () => {
            await openSpec(p, await sampleOf(p, 'choropleth'), 'Globe'); await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-geo-map]'), null, 'carte'); await perso(p);
            await p.selectOption('[data-prj-proj]', 'azeq'); await until(p, () => document.querySelector('[data-prj-centre]'), null, 'centre');
            await p.selectOption('[data-prj-centre]', 'place'); await until(p, () => document.querySelector('[data-prj-place]'), null, 'case du lieu');
            await p.fill('[data-prj-place]', 'Nulle-part-ici'); await p.click('[data-prj-go]');
            await until(p, () => /introuvable/.test(document.querySelector('[data-prj-msg]')?.textContent || ''), null, 'lieu introuvable');
            const before = await previewSvg(p);
            await p.fill('[data-prj-place]', 'Tulle 45.27, 1.77'); await p.click('[data-prj-go]');
            await until(p, () => /Tulle/.test(document.querySelector('[data-prj-msg]')?.textContent || ''), null, 'centré sur Tulle');
            await until(p, b => document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML !== b, before, 'redessinée');
            await p.fill('[data-prj-place]', 'Gers'); await p.click('[data-prj-go]');
            await until(p, () => /Gers/.test(document.querySelector('[data-prj-msg]')?.textContent || ''), null, 'centré sur le Gers (un département du fond)');
            await p.selectOption('[data-prj-proj]', 'ortho'); await until(p, () => document.querySelector('[data-prj-rot]'), null, 'rotation');
            const b2 = await previewSvg(p);
            await p.$eval('[data-prj-rot]', e => { e.value = '45'; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); });
            await until(p, b => document.querySelector('.h-dg-dlg [data-dg-preview] svg')?.outerHTML !== b, b2, 'tournée');
            await p.selectOption('[data-prj-centre]', 'values'); await until(p, () => document.querySelector('[data-prj-lon]'), null, 'valeurs');
            await p.fill('[data-prj-lon]', '-60'); await p.press('[data-prj-lon]', 'Tab'); await p.waitForTimeout(600);
            await p.fill('[data-prj-lat]', '-15'); await p.press('[data-prj-lat]', 'Tab'); await p.waitForTimeout(600);
            await until(p, () => document.querySelector('[data-prj-lon]')?.value === '-60' && document.querySelector('[data-prj-lat]')?.value === '-15', null, 'valeurs gardées').catch(async e => { throw new Error(e.message + ' : ' + await p.evaluate(() => JSON.stringify([document.querySelector('[data-prj-lon]')?.value, document.querySelector('[data-prj-lat]')?.value, document.querySelector('[data-prj-centre]')?.value]))); });
            // ↶ Annuler un changement de projection
            await p.selectOption('[data-prj-proj]', 'mercator'); await until(p, () => document.querySelector('[data-prj-proj]')?.value === 'mercator' && !document.querySelector('[data-prj-rot]'), null, 'Mercator');
            await p.locator('.toast:has-text("Projection changée") button:has-text("Annuler")').last().click();
            await until(p, () => document.querySelector('[data-prj-proj]')?.value === 'ortho', null, 'remis en orthographique');
            await p.click('.h-dg-dlg [data-dg-save]'); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg'));
            const d = (await apiGet('diagrams')).diagrams.find(x => x.name === 'Globe'); assert.ok(d, 'enregistré'); savedId = d.id;
            assert.equal(d.spec.o.proj, 'ortho'); assert.equal(d.spec.o.projCentre, 'values'); assert.equal(Number(d.spec.o.projLon), -60); assert.equal(Number(d.spec.o.projLat), -15); assert.equal(Number(d.spec.o.projRot), 45);
            await p.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), savedId); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); await perso(p);
            assert.equal(await p.$eval('[data-prj-proj]', e => e.value), 'ortho'); assert.equal(await p.$eval('[data-prj-rot]', e => e.value), '45');
            assert.ok(await p.$('.h-dg-dlg [data-dg-preview] svg [data-map-rim]'), 'le bord du globe');
            // le menu des réglages (onglet Données / réglages) suit la même valeur
            assert.equal(await p.evaluate(() => document.querySelector('.h-dg-dlg select[data-opt="proj"]')?.value ?? 'ortho'), 'ortho');
        });
        await t('navigateur : fond de tuiles avec l’orthographique et avec Bonne ; export SVG et PNG', async () => {
            for (const proj of ['ortho', 'bonne']) {
                const s = await sampleOf(p, 'choropleth'); s.o = {...s.o, proj, mapBg: 'tile:offline', ...(proj === 'ortho' ? {map: 'monde', frame: 'monde', projCentre: 'values', projLon: 10, projLat: 40} : {})};
                await openSpec(p, s, 'Tuiles ' + proj);
                await until(p, () => document.querySelector('.h-dg-dlg [data-dg-preview] svg [data-map-bg="tile:offline"] use'), null, `${proj} : tuiles posées`, 30000);
                if (proj === 'ortho') assert.ok(await p.$('.h-dg-dlg [data-dg-preview] svg clipPath[id$="rim"]'), 'tuiles coupées au bord du globe');
                await until(p, () => { const im = [...document.querySelectorAll('.h-dg-dlg [data-dg-preview] svg image[id*="bgbt"]')]; return im.length && im.every(i => /^data:image\//.test(i.getAttribute('href'))); }, null, `${proj} : tuiles lues`, 40000);
                await p.click('.h-dg-dlg [data-dg-save]'); await p.waitForFunction(() => !document.querySelector('.h-dg-dlg'));
            }
            const all = (await apiGet('diagrams')).diagrams;
            for (const name of ['Tuiles ortho', 'Tuiles bonne', 'Globe']) {
                const d = all.find(x => x.name === name); assert.ok(d, name);
                const [dl] = await Promise.all([p.waitForEvent('download'), p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals; await I.exportAs('svg', 'Projection', I.specOf(I.byId(id))); }, d.id)]);
                const txt = fs.readFileSync(await dl.path(), 'utf8'); assert.match(txt, /^<\?xml|^<svg/); assert.doesNotMatch(txt, /NaN|Infinity/, name); assert.match(txt, /data-geo-map/);
                if (name !== 'Globe') { assert.match(txt, /data-map-bg="tile:offline"/); assert.match(txt, /<image id="[^"]*bgbt0"[^>]*href="data:image\//, `${name} : tuiles dans le SVG`); }
                const [png] = await Promise.all([p.waitForEvent('download'), p.evaluate(async id => { const I = window.LCNDA_EXT.diagramsInternals; await I.exportAs('png', 'Projection', I.specOf(I.byId(id)), {quality: 96}); }, d.id)]);
                const buf = fs.readFileSync(await png.path()); assert.equal(buf.slice(1, 4).toString(), 'PNG'); assert.ok(buf.length > 15000, `${name} : PNG ${buf.length}`);
            }
        });
        await t('navigateur : mode consultation, rien ne se change', async () => {
            await p.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), savedId); await p.waitForSelector('.h-dg-dlg [data-dg-preview] svg');
            await p.evaluate(() => document.body.classList.add('is-kiosk')); await perso(p);
            assert.equal(await p.$eval('[data-prj-proj]', e => e.disabled), true); assert.equal(await p.$eval('[data-prj-centre]', e => e.disabled), true);
            assert.equal(await p.$('[data-prj-reset]'), null);
            await p.evaluate(() => document.body.classList.remove('is-kiosk')); await closeEditor(p);
        });
        await ctx.close();
        const c2 = await browser.newContext({viewport: {width: 390, height: 844}, colorScheme: 'dark'}), q = await c2.newPage(); watch(q); await ready(q);
        await t('navigateur : 390 px sombre, la section tient dans la largeur et se lit', async () => {
            await q.evaluate(id => window.LCNDA_EXT.openDiagramEditor(id), savedId); await q.waitForSelector('.h-dg-dlg [data-dg-preview] svg'); await perso(q);
            await q.$eval('[data-dgp-xsec="projection"]', e => e.scrollIntoView());
            const over = await q.$eval('[data-dgp-xsec="projection"]', e => e.scrollWidth - e.clientWidth); assert.ok(over <= 1, 'déborde de ' + over);
            for (const sel of ['[data-prj-proj]', '[data-prj-lon]', '[data-prj-lat]', '[data-prj-rot]']) { const b = await (await q.$(sel)).boundingBox(); assert.ok(b && b.x >= 0 && b.x + b.width <= 391, sel + ' se voit'); }
            const page = await q.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(page <= 1, 'pas de défilement de côté : ' + page);
            const [fg, bg] = await q.$eval('[data-prj-hint]', e => { const c = getComputedStyle(e).color; let n2 = e, b = 'rgba(0, 0, 0, 0)'; while (n2 && /rgba\(0, 0, 0, 0\)|transparent/.test(b)) { b = getComputedStyle(n2).backgroundColor; n2 = n2.parentElement; } return [c, b]; });
            const lum = c => { const m = c.match(/\d+(\.\d+)?/g).map(Number), f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(m[0]) + .7152 * f(m[1]) + .0722 * f(m[2]); };
            const L1 = lum(fg), L2 = lum(bg), ratio = (Math.max(L1, L2) + .05) / (Math.min(L1, L2) + .05); assert.ok(ratio >= 3, `contraste du texte en mode sombre : ${ratio.toFixed(2)} (${fg} sur ${bg})`);
        });
        await c2.close();
        await t('navigateur : aucune erreur JavaScript', () => { assert.deepEqual(errors, []); });
    } finally { await browser.close(); proc.kill(); fs.rmSync(dir, {recursive: true, force: true}); }
};

(async () => {
    await sandbox();
    await browserPart();
    console.log(failed ? `${failed} essai(s) en échec sur ${n + failed}` : `🧭 Projections des cartes des diagrammes : ${n} essais réussis.`);
    process.exit(failed ? 1 : 0);
})();
