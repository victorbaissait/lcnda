'use strict';
/** 📐 Cartes — la géométrie d'édition (assets/js/app-carte-geometrie-core.js), sans navigateur. Lancé seul ou par tests/test-carte-moteurs.js. */
const assert = require('node:assert/strict');
const path = require('node:path');
const J = f => path.join(__dirname, '..', 'assets/js', f);
const G = require(J('app-carte-geometrie-core.js'));
const Q2 = globalThis.LCNDA_EXT.carteLibreQgis2 || require(J('heritage-carte-libre-qgis2.js'));
const PC = require(path.join(__dirname, '..', 'assets/vendor/polygon-clipping/polygon-clipping.umd.min.js'));
let ok = 0, bad = 0; const queue = []; const t = (n, f) => queue.push([n, f]);
const near = (a, b, eps, m = '') => assert.ok(Math.abs(a - b) <= eps, `${m} : ${a} ≠ ${b} (± ${eps})`);
const rel = (a, b, r, m) => near(a, b, Math.abs(b) * r, m);
const Pol = (...rings) => ({type: 'Polygon', coordinates: rings}), F = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
const rng = s => () => { s |= 0; s = s + 0x6d2b79f5 | 0; let x = Math.imul(s ^ s >>> 15, 1 | s); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; };
const sum = L => L.reduce((s, g) => s + G.areaM2(g), 0), clone = x => JSON.parse(JSON.stringify(x));
/** une petite commune inventée : bord en étoile irrégulière */
const star = (cx, cy, r, n, R) => { const c = Array.from({length: n}, (_, i) => { const a = i / n * 2 * Math.PI, k = r * (.6 + .4 * R()); return [cx + k * 1.4 * Math.cos(a), cy + k * Math.sin(a)]; }); return Pol([...c, c[0]]); };
/** un quadrillage de parcelles aux bords communs, un peu tordus */
function parcels(n, R, k = 6) { // chaque bord a k points intermédiaires, partagés
    const P = [], node = (i, j) => (P[j * (n + 1) + i] = P[j * (n + 1) + i] || [1.3 + i * .01 + (R() - .5) * .003, 45.8 + j * .007 + (R() - .5) * .002]), M = new Map();
    const edge = (a, b) => { const A = node(...a), B = node(...b), key = [a, b].map(String).sort().join('|'), fwd = String(a) < String(b); if (!M.has(key)) { const [p, q] = fwd ? [A, B] : [B, A]; M.set(key, Array.from({length: k}, (_, i) => { const u = (i + 1) / (k + 1); return [p[0] + (q[0] - p[0]) * u + (R() - .5) * .0004, p[1] + (q[1] - p[1]) * u + (R() - .5) * .0004]; })); } const m = M.get(key); return [A, ...(fwd ? m : m.slice().reverse())]; };
    const out = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = [...edge([i, j], [i + 1, j]), ...edge([i + 1, j], [i + 1, j + 1]), ...edge([i + 1, j + 1], [i, j + 1]), ...edge([i, j + 1], [i, j])]; out.push(F(Pol([...r, r[0]].map(c => c.slice())), {nom: `Parcelle ${out.length + 1}`, famille: ['MAZAUD', 'LACOMBE', 'DURAND'][(i + j) % 3], bande: j, valeur: i + 1})); } return out;
}

t('surface d’un carré d’un degré à l’équateur : formule exacte de la sphère', () => rel(G.areaM2(Pol(rect(0, 0, 1, 1))), 6371008.8 ** 2 * Math.PI / 180 * Math.sin(Math.PI / 180), 1e-9));
t('sommets : déplacer, ajouter, retirer ; le bord reste fermé ; rien n’est modifié sur place', () => {
    const g = Pol(rect(1, 45, 2, 46)), s = JSON.stringify(g), m = G.moveVertex(g, {part: 0, ring: 0, vertex: 0}, [.9, 44.9]);
    assert.deepEqual(m.coordinates[0][0], [.9, 44.9]); assert.deepEqual(m.coordinates[0][4], [.9, 44.9]); assert.equal(JSON.stringify(g), s);
    const i = G.insertVertex(g, {part: 0, ring: 0, vertex: 3}, [.8, 45.5]); assert.equal(G.vertices(i).length, 5); assert.deepEqual(i.coordinates[0][4], [.8, 45.5]); assert.deepEqual(i.coordinates[0][5], [1, 45]);
    assert.deepEqual(G.deleteVertex(i, {part: 0, ring: 0, vertex: 4}), g); const d = G.deleteVertex(g, {part: 0, ring: 0, vertex: 0}); assert.deepEqual(d.coordinates[0][0], d.coordinates[0][3]);
    assert.throws(() => G.deleteVertex(d, {part: 0, ring: 0, vertex: 0}), /3 points/); assert.throws(() => G.moveVertex(g, {vertex: 99}, [1, 1]), /existe pas/); assert.throws(() => G.moveVertex(g, {vertex: 0}, [NaN, 1]), /fausse/);
});
t('couper une zone : les morceaux font la surface d’origine (carré, trou traversé, étoiles au hasard)', () => {
    const sq = Pol(rect(1, 45, 2, 46)), r = G.splitPolygon(sq, [[.5, 45.5], [2.5, 45.5]]); assert.equal(r.length, 2); r.forEach(g => assert.equal(G.vertices(g).length, 4)); rel(sum(r), G.areaM2(sq), 1e-9);
    const h = Pol(rect(1, 45, 2, 46), rect(1.4, 45.4, 1.6, 45.6)), k = G.splitPolygon(h, [[.5, 45.5], [2.5, 45.5]]); assert.equal(k.length, 2); rel(sum(k), G.areaM2(h), 1e-9); assert.ok(k.every(g => g.coordinates.length === 1));
    // 1e-6 : un point ajouté au milieu d’un bord oblique change un peu la formule de la sphère (bord droit en lon/lat)
    const R = rng(5); for (let i = 0; i < 40; i++) { const g = star(1.5, 45.7, .1, 30, R), a = R() * 6.28, l = [[1.5 - Math.cos(a), 45.7 - Math.sin(a)], [1.5 + R() * .02, 45.7], [1.5 + Math.cos(a), 45.7 + Math.sin(a)]], p = G.splitPolygon(g, l); assert.ok(p.length >= 2); rel(sum(p), G.areaM2(g), 1e-6, 'étoile ' + i); }
    assert.equal(G.splitPolygon(sq, [[1.2, 45.5], [1.8, 45.5]]).length, 1, 'ligne dedans : rien'); assert.equal(G.splitPolygon(sq, [[.5, 45.5], [1.5, 45.5]]).length, 1, 'ligne à moitié : rien');
});
t('couper en partant d’un sommet exact, et le long d’un bord', () => { const sq = Pol(rect(1, 45, 2, 46)); const r = G.splitPolygon(sq, [[1, 45], [2, 46]]); assert.equal(r.length, 2); r.forEach(g => assert.equal(G.vertices(g).length, 3)); assert.equal(G.splitPolygon(sq, [[.5, 45], [2.5, 45]]).length, 1); });
t('couper des voisines : le point ajouté l’est aussi chez la voisine non coupée', () => {
    const a = F(Pol(rect(1, 45, 2, 46))), b = F(Pol(rect(2, 45, 3, 46))), r = G.splitFeatures([a, b], [[.5, 45.5], [2.5, 45.5]], {only: [0]}); assert.equal(r.features.length, 3); assert.deepEqual(r.cut, [0]);
    assert.ok(G.vertices(r.features[2].geometry).some(v => v.c[0] === 2 && Math.abs(v.c[1] - 45.5) < 1e-12)); assert.equal(G.sharedEdges(r.features).filter(e => e.b === 2).length, 2);
});
t('couper un trait ; longueur gardée', () => { const l = {type: 'LineString', coordinates: [[1, 45], [1.01, 45], [1.01, 45.01]]}, r = G.splitLine(l, [[1.005, 44.99], [1.005, 45.005], [1.02, 45.005]]); assert.equal(r.length, 3); near(r.reduce((s, x) => s + G.lengthM(x), 0), G.lengthM(l), 1e-4); });
t('trou, île, morceaux', () => {
    const sq = Pol(rect(1, 45, 2, 46)), h = G.addHole(sq, rect(1.2, 45.2, 1.4, 45.4)); assert.equal(h.coordinates.length, 2); rel(G.areaM2(h), G.areaM2(sq) - G.areaM2(Pol(rect(1.2, 45.2, 1.4, 45.4))), 1e-9);
    rel(G.areaM2(G.removeHole(h, {part: 0, ring: 1})), G.areaM2(sq), 1e-12); assert.throws(() => G.addHole(sq, rect(1.8, 45.2, 2.4, 45.4)), /entièrement/); assert.throws(() => G.removeHole(sq, {part: 0, ring: 1}), /existe pas/);
    const m = G.addPart(h, rect(1.25, 45.25, 1.3, 45.3)); assert.equal(m.type, 'MultiPolygon'); assert.equal(m.coordinates.length, 2); assert.equal(G.addPart(sq, rect(1.5, 45.5, 2.5, 45.8)).type, 'Polygon', 'qui touche : réuni'); assert.equal(G.removePart(m, 1).coordinates.length, 1); assert.throws(() => G.removePart(sq, 0), /dernier/);
});
t('remodeler un bord (zone et trait)', () => {
    const sq = Pol(rect(1, 45, 2, 46)), g = G.reshape(sq, [[1.9, 45.2], [2.3, 45.3], [2.3, 45.7], [1.9, 45.8]]); assert.ok(G.areaM2(g) > G.areaM2(sq)); assert.ok(G.vertices(g).some(v => v.c[0] === 2.3)); assert.equal(g.type, 'Polygon');
    const k = G.reshape(sq, [[2.1, 45.2], [1.7, 45.3], [1.7, 45.7], [2.1, 45.8]]); assert.ok(G.areaM2(k) < G.areaM2(sq) && G.areaM2(k) > G.areaM2(sq) * .7);
    const l = G.reshape({type: 'LineString', coordinates: [[1, 45], [2, 45], [3, 45]]}, [[1.5, 44.9], [1.5, 45.5], [2.5, 45.5], [2.5, 44.9]]); assert.deepEqual(l.coordinates[0], [1, 45]); assert.deepEqual(l.coordinates.at(-1), [3, 45]); assert.ok(l.coordinates.some(c => c[1] === 45.5)); assert.throws(() => G.reshape(sq, [[0, 0], [1, 1]]), /deux endroits/);
});
t('décalage d’une zone : aire connue (carré, coins ronds : a² + 4ad + πd²)', () => {
    const P = G.plane([1.5, 45.7]), sq = m => Pol([[-m, -m], [m, -m], [m, m], [-m, m], [-m, -m]].map(P.inv)), g = sq(500);
    rel(G.areaM2(G.offset(g, 100)), 1000 ** 2 + 4 * 1000 * 100 + Math.PI * 1e4, 2e-4); rel(G.areaM2(G.offset(g, 100, {join: 'mitre'})), 1200 ** 2, 1e-4); rel(G.areaM2(G.offset(g, -100)), 800 ** 2, 1e-4); assert.equal(G.offset(g, -600), null, 'disparaît');
    const h = Pol(g.coordinates[0], sq(200).coordinates[0]); rel(G.areaM2(G.offset(h, 100, {join: 'mitre'})), 1200 ** 2 - 200 ** 2, 1e-4); assert.equal(G.offset(h, 250, {join: 'mitre'}).coordinates.length, 1, 'le trou se bouche');
    const R = rng(9), s = star(1.5, 45.7, .02, 24, R), o = G.offset(s, 150), b = Q2.bufferGeoms([s], .15); rel(G.areaM2(o), b.polys.reduce((x, p) => x + G.areaM2(p), 0), .01, 'comme le tampon existant (à 1 %)');
    const u = Pol([[0, 0], [1000, 0], [1000, 1000], [600, 1000], [600, 400], [400, 400], [400, 1000], [0, 1000], [0, 0]].map(P.inv)), v = G.offset(u, -120, {join: 'mitre'}); rel(G.areaM2(v), 760 * 160 + 2 * 160 * 600, 1e-3, 'U rétréci');
});
t('décalage d’un trait : à gauche, à la bonne distance partout', () => {
    const P = G.plane([1.5, 45.7]), l = {type: 'LineString', coordinates: [[0, 0], [1000, 0], [1000, 800], [400, 800]].map(P.inv)}, a = G.offset(l, 50), q = a.coordinates.map(P.f); near(q[0][1], 50, .1); q.forEach(p => assert.ok(p[0] < 951 && p[1] > 49)); const b = G.offset(l, -50, {join: 'mitre'}); assert.deepEqual(b.coordinates.map(P.f).map(p => p.map(Math.round)), [[0, -50], [1050, -50], [1050, 850], [400, 850]]);
});
t('simplifier : bords communs identiques, aucune fente, surface totale gardée', async () => {
    const f = parcels(5, rng(3), 12), r = await G.simplify(f, 25); assert.ok(r.after < r.before / 2, `${r.before} → ${r.after}`); assert.equal(G.sharedEdges(r.features).length, G.sharedEdges(f).length); const c = await G.check(r.features, {overlapMinM2: 1e-4}); assert.deepEqual(c.counts, {}); const u = G.union(r.features.map(x => x.geometry)); rel(G.areaM2(u), sum(r.features.map(x => x.geometry)), 1e-9);
    assert.equal(JSON.stringify(f), JSON.stringify(parcels(5, rng(3), 12)), 'entrée intacte'); const big = await G.simplify(f, 5000); assert.ok(big.features.every(x => G.vertices(x.geometry).length >= 3 && G.areaM2(x.geometry) > 0));
});
t('simplifier garde une île et le trou qu’elle remplit identiques', async () => { const R = rng(8), i = star(1.5, 45.7, .02, 60, R), o = Pol(rect(1.4, 45.6, 1.6, 45.8), i.coordinates[0].slice().reverse()), r = await G.simplify([F(o), F(i)], 200); const a = r.features[0].geometry.coordinates[1].map(String).sort(), b = r.features[1].geometry.coordinates[0].map(String).sort(); assert.deepEqual([...new Set(a)].sort(), [...new Set(b)].sort()); assert.ok(b.length < 40); });
t('accrochage : sommet d’abord, puis trait ; tolérance en mètres', () => {
    const f = [F(Pol(rect(1, 45, 2, 46))), F({type: 'Point', coordinates: [1.5, 45.5]})], I = G.snapIndex(f), P = G.plane([2, 45]); let s = G.snap(P.inv([6, 5]), I, {tolM: 10}); assert.equal(s.kind, 'vertex'); assert.deepEqual(s.c, [2, 45]); near(s.distM, Math.hypot(6, 5), .01);
    s = G.snap([1.5, 45 + 5 / 111195], I, {tolM: 10}); assert.equal(s.kind, 'segment'); near(s.distM, 5, .01); near(s.c[1], 45, 1e-9); assert.equal(s.vertex, 0); s = G.snap([1.5, 45 + 5 / 111195], I, {tolM: 10, midpoints: true}); assert.equal(s.kind, 'midpoint'); assert.equal(G.snap([1.5, 45.4], I, {tolM: 10}), null); assert.equal(G.snap([1.50001, 45.5], I).feature, 1); assert.equal(G.snap([1.5, 45.5], I, {except: 1}), null);
});
t('bords partagés : trouver, bouger ensemble, recoller des voisines presque jointes', () => {
    const f = parcels(3, rng(4)), e = G.sharedEdges(f); assert.equal(e.length, 12); const p = f[0].geometry.coordinates[0][7], r = G.moveShared(f, p, [p[0] + .001, p[1]]); assert.ok(r.moved.length >= 2); assert.equal(G.sharedEdges(r.features).length, 12);
    const m = e[0].coords.slice(0, 2), q = G.moveSharedEdge(f, m, [.0002, .0001]); assert.equal(G.sharedEdges(q.features).length, 12); const u = L => G.areaM2(G.union(L.map(x => x.geometry)));
    const a = F(Pol(rect(1, 45, 1.01, 45.01))), b = F(Pol([[1.010002, 45.000001], [1.02, 45], [1.02, 45.01], [1.009998, 45.01], [1.010001, 45.005], [1.010002, 45.000001]])); assert.equal(G.sharedEdges([a, b]).length, 0); const n = G.nodeTopology([a, b], {tolM: 1}); assert.equal(n.added, 1); assert.equal(G.sharedEdges(n.features).length, 1); assert.ok(u(q.features) > 0);
});
t('précision : cap et longueur ; 1° de méridien ; aller-retour ; angles droits', () => {
    near(G.distanceM([2, 45], [2, 46]), 6371008.8 * Math.PI / 180, 1e-3); const d = G.destination([1.4, 45.3], 37, 1234); near(G.distanceM([1.4, 45.3], d), 1234, 1e-6); near(G.bearing([1.4, 45.3], d), 37, 1e-6);
    const c = G.constrain([1.4, 45.3], [1.41, 45.31], {angle: 90, lengthM: 250}); near(c.bearing, 90, 1e-9); near(c.lengthM, 250, 1e-9); const a = [1.4, 45.3], b = G.destination(a, 20, 300), r = G.constrain(b, G.destination(b, 100, 100), {prev: a, right: true}); near(Math.min(r.turn, 360 - r.turn), 90, .01); near(G.bearing(b, r.c), 110, .01); near(r.lengthM, 100 * Math.cos(10 * Math.PI / 180), .01);
});
t('deux distances connues : triangle 3-4-5 ; impossible → rien ; deux caps', () => {
    const P = G.plane([1.4, 45.3]), a = [1.4, 45.3], b = P.inv([500, 0]), r = G.twoDistances(a, 300, b, 400); assert.equal(r.length, 2); r.forEach(p => { near(G.distanceM(a, p), 300, 1e-6); near(G.distanceM(b, p), 400, 1e-6); }); near(P.f(r[0])[0], 180, .1); near(P.f(r[0])[1], 240, .1); near(P.f(r[1])[1], -240, .1); assert.deepEqual(G.twoDistances(a, 100, b, 100), []); assert.deepEqual(G.twoDistances(a, 1000, b, 100), []);
    const x = P.inv([200, 300]), y = G.twoBearings(a, G.bearing(a, x), b, G.bearing(b, x)); near(G.distanceM(x, y), 0, .001); assert.equal(G.twoBearings(a, 200, b, 160), null);
});
t('équerrer : un carré tordu a des angles droits', () => { const P = G.plane([1.4, 45.3]), g = Pol([[0, 0], [100, 4], [97, 60], [-2, 58], [0, 0]].map(P.inv)), q = G.orthogonalize(g).coordinates[0].map(P.f); for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; near((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]), 0, .01); } rel(G.areaM2(G.orthogonalize(g)), G.areaM2(g), .02); });
t('vérifier : chaque sorte de faute est trouvée une fois, puis réparée', async () => {
    const bow = F(Pol([[5, 45], [6, 46], [6, 45], [5, 46], [5, 45]])), A = F(Pol(rect(1, 45, 2, 46))), B = F(Pol(rect(1.9, 45, 3, 46))), C = F(Pol(rect(1, 46.1, 3, 47))), D = F(Pol(rect(.9, 45, 1, 47))), D2 = F(Pol(rect(3, 45, 3.1, 47))), few = F(Pol([[7, 45], [7.1, 45], [7, 45]])), bad = F({type: 'Point', coordinates: [500, 12]}), dn = F({type: 'LineString', coordinates: [[8, 45], [8, 45], [9, 45]]}), H = F(Pol(rect(10, 45, 11, 46), rect(10.4, 45.4, 10.6, 45.6)));
    const top = F(Pol(rect(.9, 47, 3.1, 47.1))), L = [A, B, C, D, D2, bow, clone(A), few, bad, dn, H, top], r = await G.check(L); assert.deepEqual(r.counts, {bad: 1, few: 1, dup: 1, dupnode: 1, self: 1, overlap: 1, gap: 1, hole: 1}, JSON.stringify(r.counts)); const by = k => r.issues.find(i => i.kind === k);
    assert.deepEqual(by('overlap').features, [0, 1]); rel(by('overlap').areaM2, G.areaM2(Pol(rect(1.9, 45, 2, 46))), 1e-6); assert.deepEqual(by('self').at.map(v => +v.toFixed(9)), [5.5, 45.5]); rel(by('gap').areaM2, G.areaM2(Pol(rect(1, 46, 3, 46.1))), 1e-6);
    const x = await G.repair(L, r.issues); assert.equal(x.left.length, 1); assert.match(x.left[0].why, /voulu/); assert.equal(x.features.length, 9); const again = await G.check(x.features); assert.deepEqual(again.counts, {hole: 1}, JSON.stringify(again.issues.map(i => [i.kind, i.features, i.areaM2])));
    rel(sum(x.features.slice(0, 3).map(f => f.geometry)), G.areaM2(Pol(rect(1, 45, 3, 47))), 1e-3);
});
t('un nœud papillon réparé garde ses deux triangles', () => { const g = G.makeValid(Pol([[0, 0], [1, 1], [1, 0], [0, 1], [0, 0]])); assert.equal(g.type, 'MultiPolygon'); assert.equal(g.coordinates.length, 2); rel(G.areaM2(g), G.areaM2(Pol(rect(0, 0, 1, 1))) / 2, 1e-4); });
t('réunir, retirer, croiser : mêmes surfaces que polygon-clipping (60 couples au hasard)', () => {
    const R = rng(11), pc = p => (p.length ? G.areaM2({type: 'MultiPolygon', coordinates: p}) : 0), ar = g => (g ? G.areaM2(g) : 0); for (let i = 0; i < 60; i++) { const a = star(1.5, 45.7, .1, 25, R), b = star(1.5 + R() * .1, 45.7 + R() * .1, .1, 25, R), A = a.coordinates, B = b.coordinates, T = G.areaM2(a) * 1e-6; near(ar(G.union([a, b])), pc(PC.union(A, B)), T, 'union ' + i); near(ar(G.difference(a, b)), pc(PC.difference(A, B)), T, 'différence ' + i); near(ar(G.intersection(a, b)), pc(PC.intersection(A, B)), T, 'croisement ' + i); }
});
t('regrouper par une colonne : surface, sommes, contours sans bord intérieur', async () => {
    const f = parcels(6, rng(2)), r = await G.dissolveBy({features: f}, 'bande', {sum: ['valeur']}); assert.equal(r.features.length, 6); r.features.forEach(x => { assert.equal(x.geometry.type, 'Polygon'); assert.equal(x.geometry.coordinates.length, 1); assert.equal(x.properties.n, 6); assert.equal(x.properties.somme_valeur, 21); }); rel(sum(r.features.map(x => x.geometry)), sum(f.map(x => x.geometry)), 1e-9); const all = await G.dissolveBy(f, ''); assert.equal(all.features.length, 1); assert.equal(all.features[0].geometry.coordinates.length, 1); const q = await G.dissolveBy(f, 'famille'); assert.equal(q.features.length, 3); rel(sum(q.features.map(x => x.geometry)), sum(f.map(x => x.geometry)), 1e-9);
    const ring = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]].map(([i, j]) => Pol(rect(1 + i * .1, 45 + j * .1, 1.1 + i * .1, 45.1 + j * .1))); assert.equal(G.union(ring.map(clone).map(g => ({...g, coordinates: g.coordinates.map(r2 => r2.map(c => c.map(v => +v.toFixed(6))))}))).coordinates.length, 2, 'un anneau garde son trou');
});
t('enveloppe creuse : un C reste creux ; ratio 1 = enveloppe convexe', () => {
    const p = []; for (let i = 0; i <= 10; i++) for (let j = 0; j <= 10; j++) if (!(i > 3 && j > 3 && j < 7)) p.push([1 + i * .01, 45 + j * .007]); const full = G.areaM2(G.concaveHull(p, {ratio: 1})), c = G.concaveHull(p, {ratio: .05}); rel(full, G.areaM2(Pol(rect(1, 45, 1.1, 45.07))), 1e-6); assert.ok(G.areaM2(c) < full * .82, 'creux'); assert.ok(p.every(q => { const s = G.snap(q, [F(c)], {tolM: .1}); return s || G.intersection(c, Pol(rect(q[0] - 1e-6, q[1] - 1e-6, q[0] + 1e-6, q[1] + 1e-6))); }), 'tous les points dedans'); assert.equal(G.concaveHull([[1, 1], [2, 2]]), null); assert.equal(G.concaveHull([[1, 1], [2, 2], [3, 3]]), null);
});
t('triangles de Delaunay : 2n − 2 − bord ; ils pavent l’enveloppe', () => { const R = rng(6), p = Array.from({length: 200}, () => [1 + R(), 45 + R()]), d = G.delaunay({features: p.map(c => F({type: 'Point', coordinates: c}))}), hull = G.concaveHull(p, {ratio: 1}); assert.equal(d.features.length, 2 * 200 - 2 - G.vertices(hull).length); rel(sum(d.features.map(f => f.geometry)), G.areaM2(hull), 1e-3); });
t('centre et point dedans : le centre d’un C est dehors, l’autre dedans ; île et trou comptés', () => {
    const c = Pol([[0, 0], [10, 0], [10, 1], [1, 1], [1, 9], [10, 9], [10, 10], [0, 10], [0, 0]].map(([x, y]) => [1 + x * .001, 45 + y * .001])), inside = p => !!G.intersection(c, Pol(rect(p[0] - 1e-7, p[1] - 1e-7, p[0] + 1e-7, p[1] + 1e-7))); assert.ok(!inside(G.centroid(c))); assert.ok(inside(G.pointOnSurface(c))); const h = Pol(rect(0, 0, 1, 1), rect(.5, 0.25, .9, .75)), q = G.centroid(h); near(q[0], (.5 - .2 * .7) / .8, 1e-6); near(q[1], .5, 1e-6); assert.equal(G.centroids({features: [F(c, {nom: 'VALOMBRE'})]}, {inside: true}).features[0].properties.nom, 'VALOMBRE');
});
t('gros calque : 1 600 parcelles vérifiées et réunies vite ; arrêt possible', async () => {
    const f = parcels(40, rng(1), 5), t0 = Date.now(), c = await G.check(f); assert.deepEqual(c.counts, {}); const u = G.union(f.map(x => x.geometry)); assert.equal(u.type, 'Polygon'); assert.ok(Date.now() - t0 < 15000, `${Date.now() - t0} ms`); await assert.rejects(G.check(f, {cancel: () => true}), e => e.stopped);
});

module.exports = (async () => { for (const [n, f] of queue) { try { await f(); ok++; console.log('✓', n); } catch (e) { bad++; console.error('✗', n, '\n ', e && e.stack || e); } } console.log(`géométrie : ${ok} réussis, ${bad} ratés`); if (bad) process.exitCode = 1; return {ok, bad}; })();
