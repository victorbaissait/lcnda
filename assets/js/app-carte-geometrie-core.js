/* LCNDA — 📐 Cartes : la GÉOMÉTRIE d'édition (calculs purs, sans fenêtre ni DOM ; se charge à la demande ; marche aussi dans un worker et dans Node).
 *  Utilisé par les écrans de dessin de la carte libre ; essayé par tests/test-carte-moteurs.js.
 *  Dépend de (déjà chargés avec la carte libre) : LCNDA_EXT.carteLibreSig (surfaces et longueurs sur la sphère), carteLibreQgis2 (simplifyLine),
 *  carteLibreQgis3 (delaunay). Dans Node : require() les charge tout seuls. Aucune bibliothèque extérieure.
 *
 *  MESURES : jamais « en degrés ». Distances et surfaces sur la sphère de rayon moyen 6 371,0088 km (écart ≤ 0,5 % avec l'ellipsoïde) ;
 *  accrochage, décalage, simplification : plan local équirectangulaire centré sur l'objet, en MÈTRES (écart < 0,1 % jusqu'à ~50 km de large,
 *  hors des pôles). Les bords restent des droites en lon/lat, comme partout dans l'app. Coordonnées : [lon, lat] en degrés.
 *  Rien n'est modifié sur place : chaque fonction rend une NOUVELLE géométrie. Erreur = Error avec un message en français (traduit).
 *
 *  ADRESSE d'un sommet : {part, ring, vertex} — part : morceau (0 si simple), ring : 0 = bord, 1… = trous (0 pour un trait), vertex : rang.
 *  o (options) des fonctions longues : {progress(0…1), cancel() → true pour arrêter (l'erreur a .stopped = true)} ; elles sont « async ».
 *
 *  API : window.LCNDA_EXT.carteGeometrie = {
 *   — Sommets
 *    vertices(geom) → [{part, ring, vertex, c: [lon, lat]}]                      (sans le point de fermeture)
 *    moveVertex(geom, adr, [lon, lat]) → geom                                    (le point de fermeture suit)
 *    insertVertex(geom, adr, [lon, lat]) → geom                                  (juste APRÈS le sommet adr)
 *    deleteVertex(geom, adr) → geom                                              (refus sous 3 sommets pour une zone, 2 pour un trait)
 *   — Couper, trouer, ajouter
 *    splitPolygon(geom, ligne) → [geom, …]     ligne = [[lon, lat], …] ; un seul morceau rendu = la ligne ne traverse pas
 *    splitLine(geom, ligne) → [geom, …]
 *    splitFeatures(features, ligne, {only: [i…]}) → {features, cut: [i…], added: n}   (points communs ajoutés aux voisines : pas de fente)
 *    addHole(geom, anneau) → geom ; removeHole(geom, {part, ring}) → geom
 *    addPart(geom, coords) → geom              « île » : anneau pour une zone, ligne pour un trait, point pour des points
 *    removePart(geom, part) → geom
 *    reshape(geom, ligne) → geom               remplace le bord entre le 1er et le dernier passage de la ligne (zone ou trait)
 *   — Décaler, simplifier, équerrer
 *    offset(geom, metres, {join: 'round'|'mitre'|'bevel', mitreLimit: 5}) → geom | null
 *        trait : > 0 à GAUCHE du sens du tracé, < 0 à droite ; zone : > 0 agrandit, < 0 rétrécit (null si elle disparaît)
 *    simplify(features, toleranceM, {topo: true, …o}) → async {features, before, after, fixed}   bords communs simplifiés UNE fois ;
 *        before/after : nombre de sommets ; fixed : bords gardés plus fins pour éviter un croisement
 *    orthogonalize(geom, {maxDeg: 20}) → geom  angles presque droits rendus droits
 *   — Accrochage et bords communs
 *    snapIndex(features) → index               à garder tant que les données ne changent pas
 *    snap(point, index|features, {tolM: 10, vertices: true, segments: true, midpoints: false, except: feature|null})
 *        → {c, kind: 'vertex'|'midpoint'|'segment', distM, feature, part, ring, vertex} | null    (sommet d'abord, puis milieu, puis trait)
 *    nodeTopology(features, {tolM: .5}) → {features, moved, added}    colle les sommets proches et ajoute les sommets communs manquants
 *    sharedEdges(features) → [{a, b, coords: [[lon, lat], …]}]        a, b : rangs des deux zones ; coords : ligne commune
 *    whereVertex(features, [lon, lat], {tolM: .01}) → [{feature, part, ring, vertex}]
 *    moveShared(features, [lon, lat], nouveau, {tolM: .01}) → {features, moved: [{feature, part, ring, vertex}]}   tous les sommets posés là
 *    moveSharedEdge(features, [p, q], [dLon, dLat], {tolM: .01}) → {features, moved}                               le bord p–q dans toutes les zones
 *   — Dessin de précision (sur la sphère, exact)
 *    destination(point, capDeg, metres) → [lon, lat] ; bearing(a, b) → cap de 0 à 360 (0 = nord, 90 = est) ; distanceM(a, b)
 *    constrain(from, curseur, {prev, angle, angleFrom: 'nord'|'trait', lengthM, stepDeg, right}) → {c, lengthM, bearing, turn}
 *        angle et/ou longueur imposés ; right : angles droits par rapport à prev→from ; stepDeg : cap arrondi au pas (15, 45…)
 *    twoDistances(a, rayonA_m, b, rayonB_m) → [] | [p] | [pGauche, pDroite]    « à 120 m du puits et 80 m de la croix »
 *    twoBearings(a, capA, b, capB) → [lon, lat] | null
 *   — Vérifier et réparer
 *    check(features, {gapMaxM2: Infinity, overlapMinM2: 1, dupTolM: .01, …o}) → async {issues, truncated, counts: {kind: n}}
 *        issue = {id, kind, label, features: [i…], at: [lon, lat], areaM2, geometry, fixable}
 *        kind : 'self' formes croisées · 'overlap' recouvrement · 'gap' vide entre voisines · 'hole' trou dans une seule zone (info)
 *               · 'dup' même forme deux fois · 'dupnode' point répété · 'few' trop peu de points · 'bad' coordonnées fausses
 *    repair(features, issue|issues, {overlapTo: 'first'|'largest', …o}) → async {features, done: [id…], left: [{id, why}]}
 *        overlap : la partie commune reste à une seule zone ; gap : donné à la voisine au plus long bord commun ; dup, few, bad : retirés
 *    makeValid(geom) → geom | null             règle pair-impair ; mêmes sommets + points de croisement
 *   — Outils de formes
 *    dissolveBy(features, champ|'' , {sum: [champs], …o}) → async FeatureCollection   ({champ, n, somme_…}) ; '' = tout réunir
 *    union(geoms) → geom | null ; difference(geomA, geomB) → geom | null ; intersection(geomA, geomB) → geom | null
 *    concaveHull(points, {ratio: .3, maxEdgeKm}) → geom | null        ratio 1 = enveloppe convexe, 0 = au plus creux
 *    delaunay(fc) → FeatureCollection de triangles {a, b, c : rangs des points, km2}
 *    centroid(geom) → [lon, lat] ; pointOnSurface(geom) → [lon, lat] (toujours DANS la zone)
 *    centroids(fc, {inside: false}) → FeatureCollection de points (propriétés recopiées)
 *    areaM2(geom) ; lengthM(geom) ; cover(features) → nombre de sommets
 *    arrange(lignes [{c, tag}], {nodeOnly, cross}) ; buildArcs(features)    briques internes (réseau, TopoJSON)
 *    LIMITS                                     {segments: 400000, issues: 2000, points: 20000}
 *   }
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const NODE = typeof module === 'object' && !!module.exports && typeof require === 'function';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const dep = (k, file) => ext[k] || (NODE ? (require('./' + file), ext[k]) : null);
    const S = () => dep('carteLibreSig', 'heritage-carte-libre-sig.js'), Q2 = () => { S(); return dep('carteLibreQgis2', 'heritage-carte-libre-qgis2.js'); }, Q3 = () => { S(); return dep('carteLibreQgis3', 'heritage-carte-libre-qgis3.js'); };
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const R_M = 6371008.8, RAD = Math.PI / 180, EPS = 1e-9; // EPS en degrés : 0,1 mm
    const LIMITS = {segments: 400000, issues: 2000, points: 20000};
    const isPt = c => Array.isArray(c) && Number.isFinite(c[0]) && Number.isFinite(c[1]);
    const err = (m, v) => new Error(T(m, v));
    const stopped = () => { const e = err('Arrêté.'); e.stopped = true; return e; };
    /** rend la main toutes les ~20 ms (interface vivante), avance, arrêt */
    function pacer(o = {}) { let last = Date.now(); return async p => { if (o.cancel?.()) throw stopped(); if (Date.now() - last < 20) return; o.progress?.(Math.max(0, Math.min(1, p))); await new Promise(ok => setTimeout(ok, 0)); last = Date.now(); if (o.cancel?.()) throw stopped(); }; }
    const FC = features => ({type: 'FeatureCollection', features});
    const feat = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
    const same = (a, b) => a[0] === b[0] && a[1] === b[1];
    const open = r => (r.length > 1 && same(r[0], r[r.length - 1]) ? r.slice(0, -1) : r.slice());
    const close = r => (r.length && !same(r[0], r[r.length - 1]) ? [...r, r[0].slice()] : r);
    const isPoly = g => g?.type === 'Polygon' || g?.type === 'MultiPolygon', isLine = g => g?.type === 'LineString' || g?.type === 'MultiLineString', isPoint = g => g?.type === 'Point' || g?.type === 'MultiPoint';
    /** toute géométrie simple → des morceaux : [[anneau ou ligne, trous…]] ; et retour */
    function parts(g) {
        switch (g?.type) {
        case 'Point': return [[[g.coordinates]]];
        case 'MultiPoint': return g.coordinates.map(c => [[c]]);
        case 'LineString': return [[g.coordinates]];
        case 'MultiLineString': return g.coordinates.map(l => [l]);
        case 'Polygon': return [g.coordinates];
        case 'MultiPolygon': return g.coordinates;
        default: throw err('Cette sorte de forme ne se modifie pas ici.');
        }
    }
    function rebuild(g, ps) {
        const multi = ps.length > 1;
        if (isPoly(g)) return multi || g.type === 'MultiPolygon' ? {type: 'MultiPolygon', coordinates: ps} : {type: 'Polygon', coordinates: ps[0] || []};
        if (isLine(g)) return multi || g.type === 'MultiLineString' ? {type: 'MultiLineString', coordinates: ps.map(p => p[0])} : {type: 'LineString', coordinates: ps[0]?.[0] || []};
        return multi || g.type === 'MultiPoint' ? {type: 'MultiPoint', coordinates: ps.map(p => p[0][0])} : {type: 'Point', coordinates: ps[0]?.[0]?.[0]};
    }
    const polyGeom = ps => (!ps.length ? null : ps.length === 1 ? {type: 'Polygon', coordinates: ps[0]} : {type: 'MultiPolygon', coordinates: ps});
    const copyParts = g => parts(g).map(p => p.map(r => r.map(c => c.slice())));
    const okC = c => { if (!isPt(c) || Math.abs(c[0]) > 540 || Math.abs(c[1]) > 90) throw err('Position fausse.'); return [+c[0], +c[1]]; };

    /* ═════ mesures ═════ */
    const distanceM = (a, b) => S().kmBetween(a, b) * 1000;
    const areaM2 = g => S().geomAreaKm2(g) * 1e6;
    const lengthM = g => S().geomLengthKm(g) * 1000;
    /** plan local en mètres autour de c0 (équirectangulaire, même sphère que les mesures) */
    function plane(c0) { const kx = R_M * RAD * Math.max(1e-6, Math.cos(c0[1] * RAD)), ky = R_M * RAD; return {f: c => [(c[0] - c0[0]) * kx, (c[1] - c0[1]) * ky], inv: q => [c0[0] + q[0] / kx, c0[1] + q[1] / ky], kx, ky}; }
    function boxOf(g) { const b = [Infinity, Infinity, -Infinity, -Infinity]; parts(g).forEach(p => p.forEach(r => r.forEach(c => { if (c[0] < b[0]) b[0] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] > b[3]) b[3] = c[1]; }))); return b; }
    const midOf = g => { const b = boxOf(g); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; };
    const ringA = r => { let s = 0; const o = r[0]; if (!o) return 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] - o[0]) * (r[i][1] - o[1]) - (r[i][0] - o[0]) * (r[j][1] - o[1]); return s / 2; }; // signe : > 0 = sens inverse des aiguilles
    const inRing = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const inRings = (p, rs) => inRing(p, rs[0]) && !rs.slice(1).some(h => inRing(p, h));

    /* ═════ sommets ═════ */
    const vertices = g => { const out = []; parts(g).forEach((p, part) => p.forEach((r, ring) => { const n = isPoly(g) && r.length > 1 && same(r[0], r[r.length - 1]) ? r.length - 1 : r.length; for (let vertex = 0; vertex < n; vertex++) out.push({part, ring, vertex, c: r[vertex]}); })); return out; };
    function at(ps, a) { const r = ps[a?.part ?? 0]?.[a?.ring ?? 0]; if (!r || !Number.isInteger(a?.vertex ?? 0) || (a.vertex ?? 0) < 0 || (a.vertex ?? 0) >= r.length) throw err('Ce point n’existe pas.'); return r; }
    function editRing(g, a, fn) {
        const ps = copyParts(g), r = at(ps, a), poly = isPoly(g), o = poly ? open(r) : r, v = poly && a.vertex === o.length ? 0 : a.vertex ?? 0, out = fn(o, v);
        ps[a.part ?? 0][a.ring ?? 0] = poly ? close(out) : out; return rebuild(g, ps);
    }
    const moveVertex = (g, a, c) => { const q = okC(c); return editRing(g, a, (r, v) => { r[v] = q; return r; }); };
    const insertVertex = (g, a, c) => { if (isPoint(g)) throw err('Un point n’a pas de bord.'); const q = okC(c); return editRing(g, a, (r, v) => { r.splice(v + 1, 0, q); return r; }); };
    const deleteVertex = (g, a) => {
        if (isPoint(g)) return removePart(g, a.part ?? 0);
        return editRing(g, a, (r, v) => { if (r.length <= (isPoly(g) ? 3 : 2)) throw err(isPoly(g) ? 'Une zone a besoin d’au moins 3 points.' : 'Un trait a besoin d’au moins 2 points.'); r.splice(v, 1); return r; });
    };

    /* ═════ couples de segments proches (grille) ═════ */
    /** segs : [[x1, y1, x2, y2], …] ; fn(i, j) pour chaque couple dont les boîtes se touchent (un couple peut revenir : fn doit le supporter) */
    function eachPair(segs, fn, pad = EPS) {
        const n = segs.length; if (n < 2) return; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, tot = 0;
        for (const s of segs) { x0 = Math.min(x0, s[0], s[2]); y0 = Math.min(y0, s[1], s[3]); x1 = Math.max(x1, s[0], s[2]); y1 = Math.max(y1, s[1], s[3]); tot += Math.abs(s[2] - s[0]) + Math.abs(s[3] - s[1]); }
        const W = Math.max(x1 - x0, y1 - y0, 1e-12), cell = Math.max(W / 2000, tot / n, W / Math.max(4, Math.sqrt(n) * 2)), NX = Math.floor((x1 - x0) / cell) + 1, cells = new Map();
        const box = segs.map(s => [Math.min(s[0], s[2]) - pad, Math.min(s[1], s[3]) - pad, Math.max(s[0], s[2]) + pad, Math.max(s[1], s[3]) + pad]);
        const cxOf = x => Math.floor((x - x0) / cell), cyOf = y => Math.floor((y - y0) / cell);
        for (let i = 0; i < n; i++) {
            const s = segs[i], b = box[i], dx = s[2] - s[0], ca = cxOf(b[0]), cb = cxOf(b[2]);
            for (let cx = ca; cx <= cb; cx++) {
                let lo = b[1], hi = b[3]; // la hauteur du segment dans cette colonne
                if (cb > ca && dx) { const xa = x0 + cx * cell, ya = s[1] + (Math.max(b[0], xa) - s[0]) / dx * (s[3] - s[1]), yb = s[1] + (Math.min(b[2], xa + cell) - s[0]) / dx * (s[3] - s[1]); lo = Math.max(lo, Math.min(ya, yb) - pad - cell * 1e-6); hi = Math.min(hi, Math.max(ya, yb) + pad + cell * 1e-6); }
                for (let cy = cyOf(lo); cy <= cyOf(hi); cy++) {
                    const k = cy * (NX + 3) + cx, L = cells.get(k); if (!L) { cells.set(k, [i]); continue; }
                    for (const j of L) { const c = box[j]; if (c[0] > b[2] || c[2] < b[0] || c[1] > b[3] || c[3] < b[1]) continue; fn(j, i); }
                    L.push(i);
                }
            }
        }
    }
    /** un registre de nœuds : deux points à moins de eps sont le même */
    function nodeSet(eps) {
        const X = [], Y = [], H = new Map(), key = (a, b) => (a % 94906249) * 94906249 + b % 94906249, cx = v => Math.floor(v / (eps * 2));
        return {X, Y, add(x, y) {
            const i = cx(x), j = cx(y); let best = -1, bd = eps * eps;
            for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const L = H.get(key(a, b)); if (L) for (const n of L) { const d = (X[n] - x) ** 2 + (Y[n] - y) ** 2; if (d <= bd) { bd = d; best = n; } } }
            if (best >= 0) return best; const n = X.length; X.push(x); Y.push(y); const k = key(i, j), L = H.get(k); if (L) L.push(n); else H.set(k, [n]); return n;
        }};
    }

    /* ═════ l'ARRANGEMENT : tous les traits coupés les uns par les autres → des faces (le cœur des calculs de zones) ═════ */
    /** lines : [{c: [[x, y], …], tag}] ; tag gardé sur chaque bord, avec son sens. Rend nœuds, demi-bords, faces (dehors = −1), croisements */
    function arrange(lines, {eps = EPS, crossings = null, nodeOnly = false, cross = true} = {}) {
        const N = nodeSet(eps), segs = [], sa = [], sb = [], st = [];
        lines.forEach(l => { let p = -1; for (const c of l.c) { const q = N.add(c[0], c[1]); if (p >= 0 && q !== p) { segs.push([N.X[p], N.Y[p], N.X[q], N.Y[q]]); sa.push(p); sb.push(q); st.push(l.tag); } p = q; } });
        if (segs.length > LIMITS.segments) throw err('Trop de points d’un coup ({n}) : simplifie ou choisis moins de zones.', {n: segs.length});
        const cuts = new Map(), cut = (i, t, n) => { if (n === sa[i] || n === sb[i]) return; const L = cuts.get(i); if (L) { if (!L.some(q => q[1] === n)) L.push([t, n]); } else cuts.set(i, [[t, n]]); };
        const on = (i, n) => { const s = segs[i], dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy, x = N.X[n] - s[0], y = N.Y[n] - s[1], t = (x * dx + y * dy) / L2; if (t <= 0 || t >= 1) return false; const d = x * dy - y * dx; if (d * d > eps * eps * L2) return false; cut(i, t, n); return true; };
        eachPair(segs, (i, j) => {
            const a = segs[i], b = segs[j], a1 = sa[i], a2 = sb[i], b1 = sa[j], b2 = sb[j]; let touch = a1 === b1 || a1 === b2 || a2 === b1 || a2 === b2;
            if (b1 !== a1 && b1 !== a2 && on(i, b1)) touch = true; if (b2 !== a1 && b2 !== a2 && on(i, b2)) touch = true;
            if (a1 !== b1 && a1 !== b2 && on(j, a1)) touch = true; if (a2 !== b1 && a2 !== b2 && on(j, a2)) touch = true;
            if (touch || !cross) return;
            const dx = a[2] - a[0], dy = a[3] - a[1], ex = b[2] - b[0], ey = b[3] - b[1], den = dx * ey - dy * ex; if (!den) return;
            const t = ((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) / den, u = ((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / den; if (t <= 0 || t >= 1 || u <= 0 || u >= 1) return;
            const n = N.add(a[0] + t * dx, a[1] + t * dy); cut(i, t, n); cut(j, u, n); crossings?.push([st[i], st[j], n]);
        });
        const E = new Map(), ea = [], eb = [], tags = [];
        for (let i = 0; i < segs.length; i++) {
            const L = (cuts.get(i) || []).sort((p, q) => p[0] - q[0]); let p = sa[i];
            for (const n of [...L.map(q => q[1]), sb[i]]) { if (n === p) continue; const lo = Math.min(p, n), hi = Math.max(p, n), k = lo * 67108864 + hi; let e = E.get(k); if (e === undefined) { e = ea.length; E.set(k, e); ea.push(lo); eb.push(hi); tags.push([]); } tags[e].push([st[i], p === lo ? 1 : -1]); p = n; }
        }
        const alive = new Uint8Array(ea.length).fill(1), nodes = N.X.length, A = {X: N.X, Y: N.Y, ea, eb, tags, alive};
        if (nodeOnly) return A; // les bords seulement (réseau de chemins) : pas de faces
        let face, rings;
        for (let guard = 0; guard < 1000; guard++) {
            const deg = new Int32Array(nodes), inc = Array.from({length: nodes}, () => []);
            for (let e = 0; e < ea.length; e++) if (alive[e]) { deg[ea[e]]++; deg[eb[e]]++; inc[ea[e]].push(e); inc[eb[e]].push(e); }
            const q = []; for (let n = 0; n < nodes; n++) if (deg[n] === 1) q.push(n);
            while (q.length) { const n = q.pop(); if (deg[n] !== 1) continue; const e = inc[n].find(x => alive[x]); alive[e] = 0; deg[n]--; const m = ea[e] === n ? eb[e] : ea[e]; if (--deg[m] === 1) q.push(m); }
            // demi-bord h = 2e (ea → eb) ou 2e + 1 (eb → ea) ; à chaque nœud, rangés par angle
            const pos = new Int32Array(ea.length * 2), outs = inc.map((L, n) => { const o = L.filter(e => alive[e]).map(e => (ea[e] === n ? 2 * e : 2 * e + 1)); if (!o.length) return o; const an = new Map(o.map(h => { const m = h & 1 ? ea[h >> 1] : eb[h >> 1]; return [h, Math.atan2(N.Y[m] - N.Y[n], N.X[m] - N.X[n])]; })); o.sort((x, y) => an.get(x) - an.get(y)); o.forEach((h, i) => { pos[h] = i; }); return o; });
            face = new Int32Array(ea.length * 2).fill(-2); rings = [];
            const headOf = h => (h & 1 ? ea[h >> 1] : eb[h >> 1]), next = h => { const v = outs[headOf(h)], i = pos[h ^ 1]; return v[(i - 1 + v.length) % v.length]; };
            for (let h0 = 0; h0 < face.length; h0++) { if (!alive[h0 >> 1] || face[h0] !== -2) continue; const hs = []; let h = h0; do { face[h] = rings.length; hs.push(h); h = next(h); } while (h !== h0); rings.push(hs); }
            let bridge = false; for (let e = 0; e < ea.length; e++) if (alive[e] && face[2 * e] === face[2 * e + 1]) { alive[e] = 0; bridge = true; }
            A.outs = outs; A.pos = pos; if (!bridge) break;
        }
        const tail = h => (h & 1 ? eb[h >> 1] : ea[h >> 1]); A.tail = tail; A.pt = n => [N.X[n], N.Y[n]];
        // morceaux reliés (un anneau « dehors » appartient à la face qui contient son morceau)
        const up = Int32Array.from({length: nodes}, (_, i) => i), find = x => { while (up[x] !== x) x = up[x] = up[up[x]]; return x; };
        for (let e = 0; e < ea.length; e++) if (alive[e]) up[find(ea[e])] = find(eb[e]);
        const faces = [], negs = [], toFace = new Int32Array(rings.length).fill(-1);
        rings.forEach((hs, i) => { const c = hs.map(h => A.pt(tail(h))), a = ringA(c); if (a > 0) { toFace[i] = faces.length; let b = [Infinity, Infinity, -Infinity, -Infinity]; c.forEach(q => { b = [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[0]), Math.max(b[3], q[1])]; }); faces.push({rings: [c], a, b, comp: find(tail(hs[0])), hs: [hs]}); } else negs.push({i, c, hs, a: -a, comp: find(tail(hs[0]))}); });
        const order = faces.map((_, i) => i).sort((x, y) => faces[x].a - faces[y].a);
        negs.forEach(n => { const p = n.c[0]; for (const k of order) { const f = faces[k]; if (f.a <= n.a || f.comp === n.comp || p[0] < f.b[0] || p[0] > f.b[2] || p[1] < f.b[1] || p[1] > f.b[3] || !inRing(p, f.rings[0])) continue; toFace[n.i] = k; f.rings.push(n.c); f.hs.push(n.hs); break; } });
        A.face = face.map(r => (r < 0 ? -1 : toFace[r])); A.faces = faces; return A;
    }
    /** une valeur par face, de proche en proche depuis le dehors ; cross(valeur, bord, sens) : on passe à GAUCHE du bord orienté (sens 1) */
    function spread(A, start, cross) {
        const val = new Array(A.faces.length), adj = A.faces.map(() => []), out = []; const add = (f, x) => (f < 0 ? out : adj[f]).push(x);
        for (let e = 0; e < A.ea.length; e++) { if (!A.alive[e]) continue; const l = A.face[2 * e], r = A.face[2 * e + 1]; if (l === r) continue; add(r, [l, e, 1]); add(l, [r, e, -1]); }
        const q = []; const go = (v, L) => { for (const [f, e, s] of L) if (f >= 0 && val[f] === undefined) { val[f] = cross(v, A.tags[e], s); q.push(f); } };
        go(start, out); for (let i = 0; i < q.length; i++) go(val[q[i]], adj[q[i]]);
        return val.map(v => (v === undefined ? start : v));
    }
    /** pour chaque face : les étiquettes (rangs) qui la couvrent, règle pair-impair par étiquette */
    const coverSets = A => spread(A, [], (v, tags) => { const s = new Set(v); for (const [t] of tags) if (t !== null && t !== undefined) { if (s.has(t)) s.delete(t); else s.add(t); } return [...s]; });
    /** les faces gardées, réunies → [[anneau, trous…], …] */
    function facesToPolys(A, keep) {
        const ok = h => A.alive[h >> 1] && A.face[h] >= 0 && keep(A.face[h]) && !(A.face[h ^ 1] >= 0 && keep(A.face[h ^ 1])), used = new Set(), loops = [];
        const head = h => A.tail(h ^ 1);
        for (let h0 = 0; h0 < A.ea.length * 2; h0++) {
            if (used.has(h0) || !ok(h0)) continue; const ns = []; let h = h0, guard = 0;
            do { used.add(h); ns.push(A.tail(h)); const L = A.outs[head(h)]; let i = A.pos[h ^ 1], k = -1; for (let s = 0; s < L.length; s++) { i = (i - 1 + L.length) % L.length; if (ok(L[i])) { k = L[i]; break; } } if (k < 0) break; h = k; } while (h !== h0 && guard++ < 1e7);
            // un anneau qui repasse par un nœud → plusieurs boucles simples
            const stack = [], where = new Map(); for (const n of ns) { if (where.has(n)) { const p = where.get(n), loop = stack.splice(p); loop.forEach(x => where.delete(x)); if (loop.length > 2) loops.push(loop); } where.set(n, stack.length); stack.push(n); } if (stack.length > 2) loops.push(stack);
        }
        const outer = [], holes = []; loops.forEach(l => { const c = l.map(A.pt), a = ringA(c); if (a > 0) outer.push({c, a, holes: []}); else if (a < 0) holes.push({c, a: -a}); });
        outer.sort((x, y) => x.a - y.a);
        holes.forEach(h => { const p = surfacePt([close(h.c)]), o = outer.find(x => x.a > h.a && inRing(p, x.c)); if (o) o.holes.push(h.c); });
        return outer.map(o => [close(o.c), ...o.holes.map(close)]);
    }
    const linesOf = (g, tag) => parts(g).flatMap(p => p.map(r => ({c: isPoly(g) ? close(r) : r, tag})));
    /** opération entre groupes de formes : keep(ensemble des rangs qui couvrent la face) */
    function combine(geoms, keep) { const gs = geoms.map((g, i) => [g, i]).filter(x => isPoly(x[0])); if (!gs.length) return null; const A = arrange(gs.flatMap(([g, i]) => parts(g).flatMap((p, k) => p.map(r => ({c: close(r), tag: i * 65536 + k}))))), cov = coverSets(A).map(s => [...new Set(s.map(t => Math.floor(t / 65536)))]); return polyGeom(facesToPolys(A, f => keep(cov[f]))); }
    const union = gs => combine(gs, s => s.length > 0);
    const difference = (a, b) => combine([a, b], s => s.includes(0) && !s.includes(1));
    const intersection = (a, b) => combine([a, b], s => s.length === 2);

    /** un point toujours dedans : sur la ligne du milieu, au centre du plus large passage */
    function surfacePt(rings) {
        const ys = [...new Set(rings.flatMap(r => r.map(c => c[1])))].sort((a, b) => a - b); let best = null, bw = -1; const mid = (ys[0] + ys[ys.length - 1]) / 2;
        const cand = []; for (let i = 1; i < ys.length; i++) cand.push([(ys[i] + ys[i - 1]) / 2, ys[i] - ys[i - 1]]);
        cand.sort((a, b) => b[1] - a[1]); const list = [...cand.slice(0, 6), ...cand.filter(c => Math.abs(c[0] - mid) <= c[1]).slice(0, 2)];
        for (const [y, dy] of list) { const xs = []; rings.forEach(r => { for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[i], b = r[j]; if ((a[1] > y) !== (b[1] > y)) xs.push((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]); } }); xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) { const w = Math.min(xs[i + 1] - xs[i], dy * 4); if (w > bw) { bw = w; best = [(xs[i] + xs[i + 1]) / 2, y]; } } }
        return best || rings[0][0].slice();
    }
    const pointOnSurface = g => { if (isPoint(g)) return parts(g)[0][0][0].slice(); if (isLine(g)) { const l = parts(g).map(p => p[0]).sort((a, b) => S().lineKm(b) - S().lineKm(a))[0], half = S().lineKm(l) / 2; let d = 0; for (let i = 1; i < l.length; i++) { const k = S().kmBetween(l[i - 1], l[i]); if (d + k >= half && k) { const t = (half - d) / k; return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]; } d += k; } return l[0].slice(); } return surfacePt(parts(g).slice().sort((a, b) => Math.abs(ringA(b[0])) - Math.abs(ringA(a[0])))[0].map(close)); };
    /** centre de gravité (trous et morceaux compris), dans le plan local */
    function centroid(g) {
        const P = plane(midOf(g)); let a = 0, x = 0, y = 0;
        if (isPoly(g)) { parts(g).forEach(p => p.forEach((r, k) => { const q = r.map(P.f), s0 = ringA(q), s = (k ? -1 : 1) * Math.abs(s0) / (s0 || 1); let cx = 0, cy = 0; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const c = q[j][0] * q[i][1] - q[i][0] * q[j][1]; cx += (q[j][0] + q[i][0]) * c; cy += (q[j][1] + q[i][1]) * c; } a += s * s0; x += s * cx / 6; y += s * cy / 6; })); if (a) return P.inv([x / a, y / a]); }
        if (isLine(g)) { parts(g).forEach(p => { const q = p[0].map(P.f); for (let i = 1; i < q.length; i++) { const d = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); a += d; x += d * (q[i][0] + q[i - 1][0]) / 2; y += d * (q[i][1] + q[i - 1][1]) / 2; } }); if (a) return P.inv([x / a, y / a]); }
        const v = vertices(g); return [v.reduce((s, q) => s + q.c[0], 0) / v.length, v.reduce((s, q) => s + q.c[1], 0) / v.length];
    }
    const centroids = (fc, {inside = false} = {}) => FC((fc?.features || []).filter(f => f?.geometry && f.geometry.type !== 'GeometryCollection').map(f => feat({type: 'Point', coordinates: inside ? pointOnSurface(f.geometry) : centroid(f.geometry)}, {...(f.properties || {})})));

    /* ═════ couper, trouer, ajouter ═════ */
    const okLine = l => { const o = (l || []).filter(isPt).map(okC).filter((c, i, a) => !i || !same(c, a[i - 1])); if (o.length < 2) throw err('Trace une ligne d’au moins 2 points.'); return o; };
    function splitPolygon(g, line) {
        if (!isPoly(g)) throw err('Ce n’est pas une zone.'); const l = okLine(line), out = [];
        parts(g).forEach(p => { const A = arrange([...p.map(r => ({c: close(r), tag: 0})), {c: l, tag: null}]), cov = coverSets(A), ins = A.faces.map((_, i) => i).filter(i => cov[i].length); if (ins.length < 2) { out.push([p, 0]); return; } ins.forEach(i => out.push([facesToPolys(A, f => f === i)[0], 1])); });
        if (!out.some(x => x[1])) return [g];
        const cut = out.filter(x => x[1]).map(x => ({type: 'Polygon', coordinates: x[0]})), rest = out.filter(x => !x[1]).map(x => x[0]);
        cut.sort((a, b) => areaM2(b) - areaM2(a)); if (rest.length) cut[0] = polyGeom([cut[0].coordinates, ...rest]); // les îles non coupées restent avec le plus grand morceau
        return cut;
    }
    /** les croisements d'une suite de points avec une ligne : [{i (segment), t, c}] dans l'ordre */
    function crossingsOf(c, l) {
        const out = []; for (let i = 1; i < c.length; i++) for (let j = 1; j < l.length; j++) { const a = c[i - 1], b = c[i], p = l[j - 1], q = l[j], dx = b[0] - a[0], dy = b[1] - a[1], ex = q[0] - p[0], ey = q[1] - p[1], den = dx * ey - dy * ex; if (!den) continue; const t = ((p[0] - a[0]) * ey - (p[1] - a[1]) * ex) / den, u = ((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) / den; if (t < -1e-12 || t > 1 + 1e-12 || u < -1e-12 || u > 1 + 1e-12) continue; const tt = Math.max(0, Math.min(1, t)); out.push({i, t: tt, j, u: Math.max(0, Math.min(1, u)), c: tt === 0 ? a.slice() : tt === 1 ? b.slice() : [a[0] + dx * tt, a[1] + dy * tt]}); }
        out.sort((x, y) => x.i - y.i || x.t - y.t); return out.filter((x, k) => !k || Math.hypot(x.c[0] - out[k - 1].c[0], x.c[1] - out[k - 1].c[1]) > EPS);
    }
    function splitLine(g, line) {
        if (!isLine(g)) throw err('Ce n’est pas un trait.'); const l = okLine(line), out = [];
        parts(g).forEach(([c]) => { let cur = [c[0]], k = 1; const X = crossingsOf(c, l); for (const x of X) { while (k < x.i) cur.push(c[k++]); if (!same(cur[cur.length - 1], x.c)) cur.push(x.c); if (cur.length > 1) out.push(cur); cur = [x.c]; } while (k < c.length) { if (!same(cur[cur.length - 1], c[k])) cur.push(c[k]); k++; } if (cur.length > 1) out.push(cur); });
        return out.length > parts(g).length ? out.map(c => ({type: 'LineString', coordinates: c})) : [g];
    }
    /** ajoute aux zones et traits voisins les sommets nouveaux posés sur leurs bords */
    function plantVertices(features, pts, eps = EPS * 3) {
        if (!pts.length) return features; pts = [...new Map(pts.map(p => [kOf(p), p])).values()];
        return features.map(f => { const g = f?.geometry; if (!isPoly(g) && !isLine(g)) return f; const b = boxOf(g), P = pts.filter(p => p[0] >= b[0] - eps && p[0] <= b[2] + eps && p[1] >= b[1] - eps && p[1] <= b[3] + eps); if (!P.length) return f; let ch = false;
            const ps = parts(g).map(pt => pt.map(r => { const o = [r[0]]; for (let i = 1; i < r.length; i++) { const a = r[i - 1], c = r[i], dx = c[0] - a[0], dy = c[1] - a[1], L2 = dx * dx + dy * dy; if (L2) P.map(p => [((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2, p]).filter(([t, p]) => t > 0 && t < 1 && !same(p, a) && !same(p, c) && Math.abs((p[0] - a[0]) * dy - (p[1] - a[1]) * dx) <= eps * Math.sqrt(L2) && Math.hypot(p[0] - a[0], p[1] - a[1]) > eps && Math.hypot(p[0] - c[0], p[1] - c[1]) > eps).sort((x, y) => x[0] - y[0]).forEach(([, p]) => { o.push(p.slice()); ch = true; }); o.push(c); } return o; }));
            return ch ? {...f, geometry: rebuild(g, ps)} : f; });
    }
    function splitFeatures(features, line, {only = null} = {}) {
        const l = okLine(line), out = [], cut = [], news = []; let added = 0;
        features.forEach((f, i) => { const g = f?.geometry; if ((only && !only.includes(i)) || (!isPoly(g) && !isLine(g))) { out.push(f); return; } const r = isPoly(g) ? splitPolygon(g, l) : splitLine(g, l); if (r.length < 2) { out.push(f); return; } cut.push(i); added += r.length - 1; const old = new Set(vertices(g).map(v => v.c.join())); r.forEach(x => { vertices(x).forEach(v => { if (!old.has(v.c.join())) { old.add(v.c.join()); news.push(v.c); } }); out.push({...f, geometry: x, properties: {...(f.properties || {})}}); }); });
        return {features: plantVertices(out, news), cut, added};
    }
    const okRing = r => { const o = open((r || []).filter(isPt).map(okC)).filter((c, i, a) => !i || !same(c, a[i - 1])); if (o.length < 3) throw err('Une zone a besoin d’au moins 3 points.'); return close(o); };
    function addHole(g, ring) {
        if (!isPoly(g)) throw err('Ce n’est pas une zone.'); const r = okRing(ring), ps = copyParts(g), i = ps.findIndex(p => r.every(c => inRing(c, p[0]) || onRing(c, p[0])) && !p.slice(1).some(h => inRing(surfacePt([r]), h)));
        if (i < 0) throw err('Le trou doit être entièrement dans la zone.'); const res = difference({type: 'Polygon', coordinates: ps[i]}, {type: 'Polygon', coordinates: [r]}); if (!res) throw err('Le trou prendrait toute la zone.');
        ps.splice(i, 1, ...parts(res)); return rebuild(g, ps);
    }
    const onRing = (c, r) => { for (let i = 1; i < r.length; i++) { const a = r[i - 1], b = r[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / L2)) : 0; if (Math.hypot(a[0] + t * dx - c[0], a[1] + t * dy - c[1]) <= EPS) return true; } return false; };
    const removeHole = (g, a) => { const ps = copyParts(g), p = ps[a?.part ?? 0]; if (!isPoly(g) || !p || !(a.ring > 0) || !p[a.ring]) throw err('Ce trou n’existe pas.'); p.splice(a.ring, 1); return rebuild(g, ps); };
    function addPart(g, c) {
        const ps = copyParts(g); if (isPoint(g)) return rebuild(g, [...ps, [[okC(c)]]]); if (isLine(g)) return rebuild(g, [...ps, [okLine(c)]]);
        const r = okRing(c), n = {type: 'Polygon', coordinates: [r]}; if (intersection(g, n)) return union([g, n]); return rebuild(g, [...ps, [r]]);
    }
    const removePart = (g, k) => { const ps = copyParts(g); if (!ps[k]) throw err('Ce morceau n’existe pas.'); if (ps.length < 2) throw err('C’est le dernier morceau : supprime plutôt la forme.'); ps.splice(k, 1); return rebuild(g, ps); };
    /** la ligne remplace le bord entre son premier et son dernier passage ; pour une zone, on garde le côté le plus long */
    function reshape(g, line) {
        const l = okLine(line), ps = copyParts(g); if (isPoint(g)) throw err('Un point n’a pas de bord.');
        let best = null; ps.forEach((p, a) => p.forEach((r, b) => { const X = crossingsOf(r, l); if (X.length >= 2 && (!best || X.length > best.X.length)) best = {X, a, b, r}; }));
        if (!best) throw err('La ligne doit traverser le bord en deux endroits.');
        const X = best.X.slice().sort((x, y) => x.j - y.j || x.u - y.u), f = X[0], e = X[X.length - 1], mid = [f.c]; for (let j = f.j; j < e.j; j++) mid.push(l[j]); mid.push(e.c); const r = best.r;
        const walk = (p, q) => { const o = []; for (let i = p.i; i < q.i; i++) o.push(r[i]); return o; }; // sommets entre deux passages, dans le sens du tracé
        const clean = o => o.filter((c, i) => !i || !same(c, o[i - 1])), before = (x, y) => x.i < y.i || (x.i === y.i && x.t <= y.t), [s, t] = before(f, e) ? [f, e] : [e, f], M = s === f ? mid : mid.slice().reverse();
        if (isLine(g)) ps[best.a][best.b] = clean([...r.slice(0, s.i), ...M, ...r.slice(t.i)]);
        else {
            const o = open(r), n = o.length, inner = walk(s, t), outer = []; for (let i = t.i; i < s.i + n; i++) outer.push(o[i % n]);
            const len = c => S().lineKm(c), keepOuter = len([t.c, ...outer, s.c]) >= len([s.c, ...inner, t.c]);
            const c = clean(keepOuter ? [...M, ...outer] : [...M.slice().reverse(), ...inner]); ps[best.a][best.b] = close(open(c)); if (open(c).length < 3) throw err('Une zone a besoin d’au moins 3 points.');
        }
        const res = rebuild(g, ps); return isPoly(g) ? makeValid(res) || res : res;
    }

    /* ═════ décaler, équerrer ═════ */
    /** le bord décalé de d (mètres, à DROITE du sens) d'une suite de points du plan ; les coins rentrants repassent par le sommet */
    function rawOffset(q, d, closed, {join = 'round', mitreLimit = 5} = {}) {
        const n = q.length, out = [], N = []; const m = closed ? n : n - 1;
        for (let i = 0; i < m; i++) { const a = q[i], b = q[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; N.push([(b[1] - a[1]) / L, -(b[0] - a[0]) / L]); }
        const off = (p, k) => [p[0] + k[0] * d, p[1] + k[1] * d];
        if (!closed) out.push(off(q[0], N[0]));
        for (let i = closed ? 0 : 1; i < (closed ? n : n - 1); i++) {
            const p = q[i], k = N[(i - 1 + m) % m], l = N[i], cr = k[0] * l[1] - k[1] * l[0], dt = k[0] * l[0] + k[1] * l[1];
            if (Math.abs(cr) < 1e-12 && dt > 0) { out.push(off(p, l)); continue; }
            if (cr * d < 0) { out.push(off(p, k), p.slice(), off(p, l)); continue; }
            if (join === 'mitre' && 1 / Math.max(1e-12, Math.sqrt((1 + dt) / 2)) <= mitreLimit) { const s = 1 / (1 + dt); out.push([p[0] + (k[0] + l[0]) * d * s, p[1] + (k[1] + l[1]) * d * s]); continue; }
            out.push(off(p, k)); if (join === 'round') { const a0 = Math.atan2(k[1], k[0]); let da = Math.atan2(cr, dt); if (Math.abs(da) > Math.PI - 1e-9) da = Math.PI * Math.sign(d); const st = Math.ceil(Math.abs(da) / (Math.PI / 48)); for (let s = 1; s < st; s++) { const t = a0 + da * s / st; out.push([p[0] + Math.cos(t) * d, p[1] + Math.sin(t) * d]); } } out.push(off(p, l));
        }
        if (!closed) out.push(off(q[n - 1], N[N.length - 1])); return out;
    }
    const dedupe = c => c.filter((p, i) => !i || !same(p, c[i - 1]));
    function offset(g, metres, o = {}) {
        const d = Number(metres); if (!Number.isFinite(d)) throw err('Donne une distance en mètres.'); if (!d) return g; if (isPoint(g)) throw err('Un point n’a pas de bord.');
        const P = plane(midOf(g)), eps = Math.max(1e-6, Math.abs(d) * 1e-7);
        if (isPoly(g)) {
            const lines = parts(g).flatMap(p => p.map((r, k) => { let q = dedupe(open(r)).map(P.f); if ((ringA(q) > 0) === !!k) q = q.reverse(); const w = rawOffset(q, d, true, o); return {c: [...w, w[0]], tag: 0}; }));
            const A = arrange(lines, {eps}), w = spread(A, 0, (v, tags, s) => v + s * tags.reduce((t, x) => t + x[1], 0)); return polyGeom(facesToPolys(A, f => w[f] > 0).map(p => p.map(r => close(open(r).map(P.inv)))));
        }
        const out = []; parts(g).forEach(([c]) => {
            const q = dedupe(c).map(P.f); if (q.length < 2) return; const raw = rawOffset(q, -d, false, o), base = q; // à gauche = l'opposé de la droite
            const cuts = raw.map(() => []); const segs = raw.slice(1).map((b, i) => [raw[i][0], raw[i][1], b[0], b[1]]);
            eachPair(segs, (i, j) => { if (Math.abs(i - j) < 2) return; const a = segs[i], b = segs[j], dx = a[2] - a[0], dy = a[3] - a[1], ex = b[2] - b[0], ey = b[3] - b[1], den = dx * ey - dy * ex; if (!den) return; const t = ((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) / den, u = ((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / den; if (t < 0 || t > 1 || u < 0 || u > 1) return; const p = [a[0] + t * dx, a[1] + t * dy]; cuts[i].push([t, p]); cuts[j].push([u, p]); }, eps);
            const far = p => { let m = Infinity; for (let i = 1; i < base.length; i++) { const a = base[i - 1], b = base[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2)) : 0; m = Math.min(m, Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1])); } return m; };
            let cur = null; const lim = Math.abs(d) * (o.join === 'bevel' ? .7 : .998);
            segs.forEach((s, i) => { let a = [s[0], s[1]]; [...cuts[i].sort((x, y) => x[0] - y[0]).map(x => x[1]), [s[2], s[3]]].forEach(b => { if (Math.hypot(b[0] - a[0], b[1] - a[1]) < eps) return; if (far([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]) >= lim) { if (cur && Math.hypot(cur[cur.length - 1][0] - a[0], cur[cur.length - 1][1] - a[1]) < eps * 4) cur.push(b); else { cur = [a, b]; out.push({cur, P}); } } a = b; }); });
        });
        const L = out.map(x => x.cur.map(x.P.inv)); return !L.length ? null : L.length === 1 ? {type: 'LineString', coordinates: L[0]} : {type: 'MultiLineString', coordinates: L};
    }
    function orthogonalize(g, {maxDeg = 20} = {}) {
        if (!isPoly(g)) throw err('Ce n’est pas une zone.'); const P = plane(midOf(g)), max = Math.min(45, Math.max(0, maxDeg)) * RAD;
        return rebuild(g, parts(g).map(p => p.map(r => {
            const q = dedupe(open(r)).map(P.f), n = q.length; if (n < 3) return r; let sx = 0, sy = 0; const E = q.map((a, i) => { const b = q[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], an = Math.atan2(dy, dx), L = Math.hypot(dx, dy); sx += L * Math.cos(4 * an); sy += L * Math.sin(4 * an); return {m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], an}; });
            const base = Math.atan2(sy, sx) / 4; E.forEach(e => { const k = Math.round((e.an - base) / (Math.PI / 2)), to = base + k * Math.PI / 2; if (Math.abs(e.an - to) <= max) e.an = to; });
            const out = q.map((v, i) => { const a = E[(i - 1 + n) % n], b = E[i], ax = Math.cos(a.an), ay = Math.sin(a.an), bx = Math.cos(b.an), by = Math.sin(b.an), den = ax * by - ay * bx; if (Math.abs(den) < .02) { const t = (v[0] - b.m[0]) * bx + (v[1] - b.m[1]) * by; return [b.m[0] + t * bx, b.m[1] + t * by]; } const t = ((b.m[0] - a.m[0]) * by - (b.m[1] - a.m[1]) * bx) / den; return [a.m[0] + t * ax, a.m[1] + t * ay]; });
            return close(out.map(P.inv));
        })));
    }

    /* ═════ bords communs, simplification ═════ */
    const kOf = c => `${Math.round(c[0] * 1e9)},${Math.round(c[1] * 1e9)}`;
    /** les arcs : morceaux de bord entre deux jonctions, chacun une seule fois → {arcs: [[points]], rings: [{f, part, ring, refs: [[arc, à l'envers]]}]} */
    function buildArcs(features) {
        const nb = new Map(), junction = new Set(), list = [];
        features.forEach((f, fi) => { const g = f?.geometry; if (!isPoly(g) && !isLine(g)) return; parts(g).forEach((p, part) => p.forEach((r, ring) => { const poly = isPoly(g), c = dedupe(poly ? open(r) : r), k = c.map(kOf), n = c.length; if (!n) return; list.push({f: fi, part, ring, poly, c, k});
            for (let i = 0; i < n; i++) { if (!poly && (i === 0 || i === n - 1)) { junction.add(k[i]); continue; } const a = k[(i - 1 + n) % n], b = k[(i + 1) % n], s = a < b ? a + '|' + b : b + '|' + a, old = nb.get(k[i]); if (old === undefined) nb.set(k[i], s); else if (old !== s) junction.add(k[i]); } })); });
        const arcs = [], ids = new Map(), rings = list.map(L => {
            const {c, k, poly} = L, n = c.length, refs = [], put = (cs, ks) => { const rev = ks[0] > ks[ks.length - 1] || (ks[0] === ks[ks.length - 1] && ks[1] > ks[ks.length - 2]), K = (rev ? ks.slice().reverse() : ks).join(';'); let id = ids.get(K); if (id === undefined) { id = arcs.length; ids.set(K, id); arcs.push(rev ? cs.slice().reverse() : cs); } refs.push([id, rev]); };
            if (!poly) { let s = 0; for (let i = 1; i < n; i++) if (junction.has(k[i]) || i === n - 1) { put(c.slice(s, i + 1), k.slice(s, i + 1)); s = i; } }
            else { let s = k.findIndex(x => junction.has(x)); if (s < 0) { s = 0; for (let i = 1; i < n; i++) if (k[i] < k[s]) s = i; } let cs = [c[s]], ks = [k[s]]; for (let q = 1; q <= n; q++) { const i = (s + q) % n; cs.push(c[i]); ks.push(k[i]); if (q === n || junction.has(k[i])) { put(cs, ks); cs = [c[i]]; ks = [k[i]]; } } }
            return {f: L.f, part: L.part, ring: L.ring, poly, refs};
        });
        return {arcs, rings, junction};
    }
    const joinArcs = (refs, arcs) => { const o = []; refs.forEach(([a, rev]) => { const c = rev ? arcs[a].slice().reverse() : arcs[a]; c.forEach((p, i) => { if (i || !o.length) o.push(p); }); }); return o; };
    async function simplify(features, tolM, o = {}) {
        const step = pacer(o), tol = Number(tolM); if (!(tol >= 0)) throw err('Donne une distance en mètres.');
        const B = o.topo === false ? null : buildArcs(features), T0 = B || (() => { const arcs = [], rings = []; features.forEach((f, fi) => { const g = f?.geometry; if (isPoly(g) || isLine(g)) parts(g).forEach((p, part) => p.forEach((r, ring) => { rings.push({f: fi, part, ring, poly: isPoly(g), refs: [[arcs.length, false]]}); arcs.push(r); })); }); return {arcs, rings}; })();
        const {arcs, rings} = T0; if (!arcs.length) return {features, before: 0, after: 0, fixed: 0};
        const planes = arcs.map(a => plane(a[a.length >> 1])), simp = (i, t) => { const a = arcs[i]; if (!(t > 0) || a.length < 3) return a; const P = planes[i], pts = a.map(c => { const q = P.f(c); q.c = c; return q; }), DP = Q2().simplifyLine; let out;
            if (kOf(a[0]) === kOf(a[a.length - 1])) { let far = 0, fd = -1; pts.forEach((q, k) => { const d = (q[0] - pts[0][0]) ** 2 + (q[1] - pts[0][1]) ** 2; if (d > fd) { fd = d; far = k; } }); out = [...DP(pts.slice(0, far + 1), t), ...DP(pts.slice(far), t).slice(1)]; if (out.length < 4) { let m = -1, md = -1; const u = pts[far]; pts.forEach((q, k) => { const d = Math.abs((q[0] - pts[0][0]) * (u[1] - pts[0][1]) - (q[1] - pts[0][1]) * (u[0] - pts[0][0])); if (k && k !== far && k !== pts.length - 1 && d > md) { md = d; m = k; } }); if (m > 0) out = (m < far ? [pts[0], pts[m], u, pts[pts.length - 1]] : [pts[0], u, pts[m], pts[pts.length - 1]]); } } else out = DP(pts, t); return out.map(q => q.c); };
        const tols = arcs.map(() => tol), out = arcs.map((_, i) => simp(i, tol)), touched = new Set();
        const ownerRings = arcs.map(() => []); rings.forEach((r, i) => r.refs.forEach(([a]) => ownerRings[a].push(i)));
        for (let round = 0; round < 12; round++) {
            await step(round / 12); const bad = new Set();
            rings.forEach(r => { if (!r.poly) return; const c = joinArcs(r.refs, out); if (new Set(c.map(kOf)).size < 3) r.refs.forEach(([a]) => { if (out[a].length < arcs[a].length) bad.add(a); }); });
            const segs = [], own = []; out.forEach((a, i) => { for (let k = 1; k < a.length; k++) { segs.push([a[k - 1][0], a[k - 1][1], a[k][0], a[k][1]]); own.push(i); } });
            if (segs.length > LIMITS.segments * 2) throw err('Trop de points d’un coup ({n}) : simplifie ou choisis moins de zones.', {n: segs.length});
            eachPair(segs, (i, j) => { const u = own[i], v = own[j]; if (out[u].length === arcs[u].length && out[v].length === arcs[v].length) return; const a = segs[i], b = segs[j], dx = a[2] - a[0], dy = a[3] - a[1], ex = b[2] - b[0], ey = b[3] - b[1], den = dx * ey - dy * ex; if (!den) return;
                const shared = (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[2] && a[1] === b[3]) || (a[2] === b[0] && a[3] === b[1]) || (a[2] === b[2] && a[3] === b[3]); if (shared) return; const t = ((b[0] - a[0]) * ey - (b[1] - a[1]) * ex) / den, w = ((b[0] - a[0]) * dy - (b[1] - a[1]) * dx) / den; if (t < 0 || t > 1 || w < 0 || w > 1) return; bad.add(u); bad.add(v); });
            if (!bad.size) break; bad.forEach(a => { touched.add(a); tols[a] = round > 6 ? 0 : tols[a] / 2; out[a] = simp(a, tols[a]); });
        }
        const res = features.slice(), by = new Map(); rings.forEach(r => { let c = joinArcs(r.refs, out); if (r.poly) c = close(open(c)); const g = by.get(r.f) || by.set(r.f, []).get(r.f); (g[r.part] = g[r.part] || [])[r.ring] = c; });
        by.forEach((ps, i) => { res[i] = {...features[i], geometry: rebuild(features[i].geometry, ps)}; }); o.progress?.(1);
        return {features: res, before: cover(features), after: cover(res), fixed: touched.size};
    }
    const cover = features => features.reduce((n, f) => { try { return n + (f?.geometry ? vertices(f.geometry).length : 0); } catch (_) { return n; } }, 0);
    /** le même système que les écrans : une liste ou une FeatureCollection */
    const listOf = x => (Array.isArray(x) ? x : x?.features || []);
    function nodeTopology(features, {tolM = .5} = {}) {
        const L = listOf(features).map(f => f?.geometry).filter(g => isPoly(g) || isLine(g)); if (!L.length) return {features: listOf(features), moved: 0, added: 0};
        const b = [Infinity, Infinity, -Infinity, -Infinity]; L.forEach(g => { const q = boxOf(g); b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[2]); b[3] = Math.max(b[3], q[3]); }); const P = plane([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]), tol = Math.max(1e-4, tolM), N = nodeSet(tol), src = []; let moved = 0, added = 0;
        const feats = listOf(features).map(f => { const g = f?.geometry; if (!isPoly(g) && !isLine(g)) return null; return parts(g).map(p => p.map(r => { const c = isPoly(g) ? close(r) : r; return c.map(q => { const m = P.f(q), n = N.add(m[0], m[1]); if (!src[n]) src[n] = q; else if (!same(src[n], q)) moved++; return n; }).filter((n, i, a) => !i || n !== a[i - 1]); })); });
        const segs = [], ref = []; feats.forEach((ps, f) => ps?.forEach((p, a) => p.forEach((r, k) => { for (let i = 1; i < r.length; i++) { segs.push([N.X[r[i - 1]], N.Y[r[i - 1]], N.X[r[i]], N.Y[r[i]]]); ref.push([r, i]); } }))); const nSeg = segs.length, ins = new Map(); for (let n = 0; n < N.X.length; n++) segs.push([N.X[n], N.Y[n], N.X[n], N.Y[n]]);
        eachPair(segs, (i, j) => { if ((i < nSeg) === (j < nSeg)) return; const s = Math.min(i, j), n = Math.max(i, j) - nSeg, [r, k] = ref[s]; if (r[k - 1] === n || r[k] === n) return; const a = segs[s], dx = a[2] - a[0], dy = a[3] - a[1], L2 = dx * dx + dy * dy, x = N.X[n] - a[0], y = N.Y[n] - a[1], t = L2 ? (x * dx + y * dy) / L2 : -1; if (t <= 0 || t >= 1 || Math.abs(x * dy - y * dx) > tol * Math.sqrt(L2)) return; const l = ins.get(s) || ins.set(s, []).get(s); if (!l.some(z => z[1] === n)) l.push([t, n]); }, tol);
        const byRing = new Map(); ins.forEach((l, s) => { const [r, k] = ref[s]; (byRing.get(r) || byRing.set(r, new Map()).get(r)).set(k, l.sort((x, y) => x[0] - y[0]).map(z => z[1])); });
        const res = listOf(features).map((f, fi) => { const ps = feats[fi]; if (!ps) return f; const g = f.geometry, min = isPoly(g) ? 4 : 2; let small = false; const np = ps.map((p, a) => p.map((r, k) => { const m = byRing.get(r); let o = r; if (m) { o = []; r.forEach((n, i) => { if (i && m.has(i)) { const q = m.get(i); added += q.length; o.push(...q); } o.push(n); }); } if (o.length < min) { small = true; return parts(g)[a][k]; } return o.map(n => src[n].slice()); })); return small && np.every(p => p.every(r => r.length < min)) ? f : {...f, geometry: rebuild(g, np)}; });
        return {features: res, moved, added};
    }
    function sharedEdges(features) {
        const E = new Map(); listOf(features).forEach((f, i) => { const g = f?.geometry; if (isPoly(g)) parts(g).forEach(p => p.forEach(r => { const c = close(r); for (let k = 1; k < c.length; k++) { const a = kOf(c[k - 1]), b = kOf(c[k]); if (a === b) continue; const key = a < b ? a + '|' + b : b + '|' + a, e = E.get(key); if (!e) E.set(key, {fs: [i], s: [c[k - 1], c[k]]}); else if (!e.fs.includes(i)) e.fs.push(i); } })); });
        const pairs = new Map(); E.forEach(e => { for (let i = 0; i < e.fs.length; i++) for (let j = i + 1; j < e.fs.length; j++) { const k = `${Math.min(e.fs[i], e.fs[j])}|${Math.max(e.fs[i], e.fs[j])}`; (pairs.get(k) || pairs.set(k, []).get(k)).push(e.s); } });
        const out = []; pairs.forEach((segs, k) => { const [a, b] = k.split('|').map(Number); chain(segs).forEach(coords => out.push({a, b, coords})); }); return out;
    }
    function chain(segs) {
        const at0 = new Map(), used = new Uint8Array(segs.length), add = (k, i) => (at0.get(k) || at0.set(k, []).get(k)).push(i); segs.forEach((s, i) => { add(kOf(s[0]), i); add(kOf(s[1]), i); }); const out = [];
        const starts = segs.map((_, i) => i).sort((x, y) => Math.min(...segs[x].map(p => at0.get(kOf(p)).length)) - Math.min(...segs[y].map(p => at0.get(kOf(p)).length)));
        for (const i of starts) { if (used[i]) continue; used[i] = 1; const l = segs[i].slice(); for (const end of [1, 0]) for (;;) { const tip = end ? l[l.length - 1] : l[0], L = at0.get(kOf(tip)), j = L.length === 2 ? L.find(x => !used[x]) : undefined; if (j === undefined) break; used[j] = 1; const s = segs[j], n = kOf(s[0]) === kOf(tip) ? s[1] : s[0]; if (end) l.push(n); else l.unshift(n); } out.push(l); } return out;
    }
    function whereVertex(features, c, {tolM = .01} = {}) { const P = plane(c), out = []; listOf(features).forEach((f, feature) => { let v; try { v = f?.geometry ? vertices(f.geometry) : []; } catch (_) { v = []; } v.forEach(q => { const m = P.f(q.c); if (Math.hypot(m[0], m[1]) <= tolM) out.push({feature, part: q.part, ring: q.ring, vertex: q.vertex}); }); }); return out; }
    function moveShared(features, from, to, o = {}) { const res = listOf(features).slice(), moved = whereVertex(res, from, o); okC(to); moved.forEach(a => { res[a.feature] = {...res[a.feature], geometry: moveVertex(res[a.feature].geometry, a, to)}; }); return {features: res, moved}; }
    function moveSharedEdge(features, [p, q], [dx, dy], o = {}) { const L = listOf(features), A = whereVertex(L, p, o), B = whereVertex(L, q, o), res = L.slice(); for (const [list, c] of [[A, p], [B, q]]) list.forEach(a => { res[a.feature] = {...res[a.feature], geometry: moveVertex(res[a.feature].geometry, a, [c[0] + dx, c[1] + dy])}; }); return {features: res, moved: [...A, ...B]}; }

    /* ═════ accrochage ═════ */
    function snapIndex(features) {
        const L = listOf(features), segs = []; let n = 0, b = [Infinity, Infinity, -Infinity, -Infinity];
        L.forEach((f, feature) => { const g = f?.geometry; if (!g || g.type === 'GeometryCollection') return; parts(g).forEach((p, part) => p.forEach((r, ring) => { const c = isPoly(g) ? close(r) : r, N = isPoly(g) ? c.length - 1 : c.length; if (isPoint(g)) segs.push({a: c[0], b: null, feature, part, ring, vertex: 0}); for (let i = 0; i + 1 < c.length; i++) segs.push({a: c[i], b: c[i + 1], feature, part, ring, vertex: i, next: (i + 1) % N}); })); });
        segs.forEach(s => { for (const c of [s.a, s.b || s.a]) { b = [Math.min(b[0], c[0]), Math.min(b[1], c[1]), Math.max(b[2], c[0]), Math.max(b[3], c[1])]; } n++; });
        const cell = Math.max(1e-6, Math.max(b[2] - b[0], b[3] - b[1]) / Math.max(1, Math.min(1000, Math.sqrt(n)))), H = new Map(), big = [];
        segs.forEach((s, i) => { const e = s.b || s.a, x0 = Math.floor(Math.min(s.a[0], e[0]) / cell), x1 = Math.floor(Math.max(s.a[0], e[0]) / cell), y0 = Math.floor(Math.min(s.a[1], e[1]) / cell), y1 = Math.floor(Math.max(s.a[1], e[1]) / cell); if ((x1 - x0 + 1) * (y1 - y0 + 1) > 64) { big.push(i); return; } for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = `${x},${y}`, l = H.get(k); if (l) l.push(i); else H.set(k, [i]); } });
        return {snapIndex: true, segs, H, big, cell};
    }
    function snap(c, index, {tolM = 10, vertices: V = true, segments = true, midpoints = false, except = null} = {}) {
        const I = index?.snapIndex ? index : snapIndex(index), P = plane(c), dx = tolM / P.kx, dy = tolM / P.ky, ids = new Set(I.big), nx = Math.ceil(2 * dx / I.cell) + 1, ny = Math.ceil(2 * dy / I.cell) + 1;
        if (nx * ny > 40000) I.segs.forEach((_, i) => ids.add(i)); else for (let x = Math.floor((c[0] - dx) / I.cell); x <= Math.floor((c[0] + dx) / I.cell); x++) for (let y = Math.floor((c[1] - dy) / I.cell); y <= Math.floor((c[1] + dy) / I.cell); y++) (I.H.get(`${x},${y}`) || []).forEach(i => ids.add(i));
        let best = null; const RANK = {vertex: 0, midpoint: 1, segment: 2}, tryIt = (kind, p, s, vertex) => { const d = Math.hypot(p[0], p[1]); if (d > tolM) return; if (!best || RANK[kind] < RANK[best.kind] || (kind === best.kind && d < best.distM - 1e-9)) best = {kind, distM: d, p, s, vertex}; };
        ids.forEach(i => { const s = I.segs[i]; if (except != null && s.feature === except) return; const a = P.f(s.a); if (V) tryIt('vertex', a, s, s.vertex); if (!s.b) return; const b = P.f(s.b); if (V) tryIt('vertex', b, s, s.next); if (midpoints) tryIt('midpoint', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s, s.vertex); if (segments) { const ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey, t = L2 ? Math.max(0, Math.min(1, -(a[0] * ex + a[1] * ey) / L2)) : 0; tryIt('segment', [a[0] + t * ex, a[1] + t * ey], s, s.vertex); } });
        if (!best) return null; const {s} = best, vc = best.kind === 'vertex' ? (best.vertex === s.vertex ? s.a : s.b).slice() : P.inv(best.p); return {c: vc, kind: best.kind, distM: best.distM, feature: s.feature, part: s.part, ring: s.ring, vertex: best.vertex};
    }

    /* ═════ dessin de précision, sur la sphère ═════ */
    const norm = a => ((a % 360) + 360) % 360, wrap = l => ((l + 540) % 360 + 360) % 360 - 180;
    function destination(p, brg, m) { const d = m / R_M, t = brg * RAD, f = p[1] * RAD, s = Math.asin(Math.sin(f) * Math.cos(d) + Math.cos(f) * Math.sin(d) * Math.cos(t)), l = p[0] * RAD + Math.atan2(Math.sin(t) * Math.sin(d) * Math.cos(f), Math.cos(d) - Math.sin(f) * Math.sin(s)); return [wrap(l / RAD), s / RAD]; }
    const bearing = (a, b) => { const l = (b[0] - a[0]) * RAD, f = a[1] * RAD, g = b[1] * RAD; return norm(Math.atan2(Math.sin(l) * Math.cos(g), Math.cos(f) * Math.sin(g) - Math.sin(f) * Math.cos(g) * Math.cos(l)) / RAD); };
    function constrain(from, cur, {prev = null, angle = null, angleFrom = 'nord', lengthM = null, stepDeg = 0, right = false} = {}) {
        const has = v => v !== null && v !== undefined && v !== '' && Number.isFinite(+v), back = prev ? norm(bearing(from, prev) + 180) : 0, base = (angleFrom === 'trait' || right) && prev ? back : 0; let b = bearing(from, cur), free = distanceM(from, cur), fixed = false;
        if (has(angle)) { b = norm(base * (angleFrom === 'trait' ? 1 : 0) + +angle); fixed = true; } else if (right || stepDeg > 0) { const st = right ? 90 : +stepDeg, c = b; b = norm(base + Math.round((b - base) / st) * st); fixed = Math.abs(c - b) > 1e-12; }
        if (fixed) free = Math.max(0, free * Math.cos((bearing(from, cur) - b) * RAD)); const L = has(lengthM) ? Math.abs(+lengthM) : free; return {c: destination(from, b, L), lengthM: L, bearing: b, turn: prev ? norm(b - back) : null};
    }
    const vec = p => [Math.cos(p[1] * RAD) * Math.cos(p[0] * RAD), Math.cos(p[1] * RAD) * Math.sin(p[0] * RAD), Math.sin(p[1] * RAD)], unvec = v => [Math.atan2(v[1], v[0]) / RAD, Math.atan2(v[2], Math.hypot(v[0], v[1])) / RAD], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    /** les deux points à ra de a et rb de b : à gauche puis à droite quand on va de a vers b */
    function twoDistances(a, ra, b, rb) {
        const D = distanceM(a, b), ka = ra / R_M, kb = rb / R_M, d = D / R_M; if (!(ra > 0) || !(rb > 0) || !(D > 0)) return []; const gap = Math.max(D - ra - rb, Math.abs(ra - rb) - D); if (gap > Math.max(1e-3, D * 1e-9)) return [];
        // demi-angle (les cosinus perdraient des microns sur les petites distances)
        const h = (ka + kb + d) / 2, q = Math.sin(h - ka) * Math.sin(h - d) / (Math.sin(ka) * Math.sin(d)), t = 2 * Math.asin(Math.sqrt(Math.max(0, Math.min(1, q)))) / RAD, c = 90 - t, base = bearing(a, b); if (gap > -1e-6) return [destination(a, base + (c < 0 ? 180 : 0), ra)]; return [destination(a, base - t, ra), destination(a, base + t, ra)];
    }
    function twoBearings(a, ca, b, cb) {
        const pole = (p, c) => cross(vec(p), vec(destination(p, c, 1e6))), x = cross(pole(a, ca), pole(b, cb)), L = Math.hypot(...x); if (L < 1e-12) return null;
        for (const s of [1, -1]) { const p = unvec(x.map(v => v * s / L)), ok = (q, c) => { const d = Math.abs(((bearing(q, p) - c) % 360 + 540) % 360 - 180); return d < 1; }; if (ok(a, ca) && ok(b, cb) && distanceM(a, p) < 5e6) return p; } return null;
    }

    /* ═════ vérifier et réparer ═════ */
    const makeValid = g => { if (!isPoly(g)) return g; const A = arrange(parts(g).flatMap((p, k) => p.filter(r => r.length > 2).map(r => ({c: close(r), tag: k})))), cov = coverSets(A); return polyGeom(facesToPolys(A, f => cov[f].length > 0)); };
    const LABELS = {self: 'La forme se croise elle-même', overlap: 'Deux zones se recouvrent', gap: 'Un vide entre des zones voisines', hole: 'Un trou dans la zone', dup: 'La même forme deux fois', dupnode: 'Un point répété', few: 'Pas assez de points', bad: 'Des coordonnées fausses'};
    function canon(g, tol) { const P = 1 / Math.max(1e-9, tol / 111195), k = c => `${Math.round(c[0] * P)},${Math.round(c[1] * P)}`; const one = r => { if (!isPoly(g)) { const a = r.map(k), b = a.slice().reverse(); return a.join(' ') < b.join(' ') ? a.join(' ') : b.join(' '); } const a = open(r).map(k); let m = 0; a.forEach((x, i) => { if (x < a[m]) m = i; }); const f = [...a.slice(m), ...a.slice(0, m)], b = [f[0], ...f.slice(1).reverse()]; return f.join(' ') < b.join(' ') ? f.join(' ') : b.join(' '); }; return `${isPoly(g) ? 'P' : isLine(g) ? 'L' : 'p'}:${parts(g).map(p => p.map(one).sort().join('/')).sort().join('//')}`; }
    async function check(features, {gapMaxM2 = Infinity, overlapMinM2 = 1, dupTolM = .01, ...o} = {}) {
        const step = pacer(o), L = listOf(features), issues = []; let truncated = false; const add = (kind, fs, at0, x = {}) => { if (issues.length >= LIMITS.issues) { truncated = true; return; } issues.push({id: `${kind}-${issues.length + 1}`, kind, label: T(x.label || LABELS[kind]), features: fs, at: at0, areaM2: x.areaM2 ?? null, geometry: x.geometry || null, fixable: kind !== 'hole'}); };
        const seen = new Map(), lines = [], skip = new Set();
        for (let i = 0; i < L.length; i++) {
            if (!(i % 200)) await step(i / L.length * .3); const g = L[i]?.geometry; if (!g) { add('few', [i], null); continue; } if (g.type === 'GeometryCollection') continue; let bad = null, few = false, P; try { P = parts(g); } catch (_) { add('bad', [i], null); continue; }
            P.forEach(p => { if (!Array.isArray(p) || !p.length) { few = true; return; } p.forEach(r => { if (!Array.isArray(r)) { bad = bad || true; return; } r.forEach(c => { if (!isPt(c) || Math.abs(c[0]) > 180 || Math.abs(c[1]) > 90) bad = bad || c || true; }); }); });
            if (bad) { add('bad', [i], isPt(bad) ? bad : null); continue; }
            P.forEach(p => p.forEach(r => { const n = isPoly(g) ? new Set(open(r).map(kOf)).size : new Set(r.map(kOf)).size; if (n < (isPoly(g) ? 3 : isLine(g) ? 2 : 1)) few = true; else if (!isPoint(g)) for (let k = 1; k < r.length; k++) if (same(r[k], r[k - 1])) { add('dupnode', [i], r[k]); break; } })); if (few) { add('few', [i], P[0]?.[0]?.[0] || null); continue; }
            const k = canon(g, dupTolM); if (seen.has(k)) { add('dup', [seen.get(k), i], pointOnSurface(g), {geometry: g}); skip.add(i); continue; } seen.set(k, i);
            if (isPoly(g)) { P.forEach(p => p.forEach(r => { lines.push({c: close(r), tag: i}); const at0 = new Map(), c = open(r); c.forEach((q, a) => { const h = kOf(q); if (at0.has(h) && a - at0.get(h) > 1 && !(at0.get(h) === 0 && a === c.length - 1)) add('self', [i], q, {label: 'Le bord se touche en un point'}); at0.set(h, a); }); })); }
            else if (isLine(g)) P.forEach(p => { const s = p[0].slice(1).map((b, j) => [p[0][j][0], p[0][j][1], b[0], b[1]]); let one = false; eachPair(s, (a, b) => { if (one || Math.abs(a - b) < 2) return; const u = s[a], v = s[b], dx = u[2] - u[0], dy = u[3] - u[1], ex = v[2] - v[0], ey = v[3] - v[1], den = dx * ey - dy * ex; if (!den) return; const t = ((v[0] - u[0]) * ey - (v[1] - u[1]) * ex) / den, w = ((v[0] - u[0]) * dy - (v[1] - u[1]) * dx) / den; if (t > 1e-9 && t < 1 - 1e-9 && w > 1e-9 && w < 1 - 1e-9) { one = true; add('self', [i], [u[0] + t * dx, u[1] + t * dy], {label: 'Le trait se croise lui-même'}); issues[issues.length - 1].fixable = false; } }); });
        }
        if (lines.length) {
            await step(.35); const X = [], A = arrange(lines, {crossings: X}), done = new Set(); await step(.7); X.forEach(([a, b, n]) => { if (a === b && !done.has(a + ':' + n)) { done.add(a + ':' + n); add('self', [a], A.pt(n)); } });
            const cov = coverSets(A), nei = A.faces.map(() => new Set()); for (let e = 0; e < A.ea.length; e++) if (A.alive[e]) for (const h of [2 * e, 2 * e + 1]) { const f = A.face[h], g = A.face[h ^ 1]; if (f >= 0 && !cov[f].length && g >= 0) cov[g].forEach(x => nei[f].add(x)); }
            const nOf = new Set(X.filter(x => x[0] === x[1]).map(x => x[0]));
            for (let f = 0; f < A.faces.length; f++) { if (!(f % 500)) await step(.7 + .3 * f / A.faces.length); const s = cov[f]; if (s.length === 1) continue; const geometry = {type: 'Polygon', coordinates: A.faces[f].rings.map(close)}, a = areaM2(geometry), p = () => surfacePt(geometry.coordinates);
                if (s.length > 1) { if (a >= overlapMinM2) add('overlap', s.slice().sort((x, y) => x - y), p(), {areaM2: a, geometry}); } else { const n = [...nei[f]].sort((x, y) => x - y); if (n.length > 1) { if (a <= gapMaxM2) add('gap', n, p(), {areaM2: a, geometry}); } else if (n.length === 1 && !nOf.has(n[0])) add('hole', n, p(), {areaM2: a, geometry}); } }
        }
        o.progress?.(1); const counts = {}; issues.forEach(i => { counts[i.kind] = (counts[i.kind] || 0) + 1; }); return {issues, truncated, counts};
    }
    async function repair(features, issues, {overlapTo = 'first', ...o} = {}) {
        const step = pacer(o), res = listOf(features).slice(), dead = new Set(), done = [], left = [], order = ['bad', 'few', 'dupnode', 'dup', 'self', 'overlap', 'gap', 'hole'], list = [].concat(issues).slice().sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind)); let k = 0;
        const set = (i, g) => { if (g) res[i] = {...res[i], geometry: g}; else dead.add(i); }; const plant = [];
        for (const it of list) {
            await step(k++ / list.length); try {
                const fs = it.features.filter(i => !dead.has(i) && res[i]); if (it.kind === 'hole') { left.push({id: it.id, why: T('Un trou peut être voulu : retire-le à la main.')}); continue; } if (!fs.length) { done.push(it.id); continue; }
                if (it.kind === 'bad') dead.add(fs[0]);
                else if (it.kind === 'few') { const g = res[fs[0]].geometry; if (!g || !isPoly(g) && !isLine(g)) dead.add(fs[0]); else { const min = isPoly(g) ? 3 : 2, ps = parts(g).filter(p => p?.[0] && new Set(p[0].map(kOf)).size >= min).map(p => p.filter(r => new Set(r.map(kOf)).size >= min)); set(fs[0], ps.length ? rebuild(g, ps) : null); } }
                else if (it.kind === 'dupnode') { const g = res[fs[0]].geometry; set(fs[0], rebuild(g, parts(g).map(p => p.map(dedupe)))); }
                else if (it.kind === 'dup') { if (it.features.every(i => !dead.has(i))) dead.add(it.features[1]); }
                else if (it.kind === 'self') { const g = res[fs[0]].geometry; if (!isPoly(g)) { left.push({id: it.id, why: T('Un trait peut se croiser : à toi de voir.')}); continue; } set(fs[0], makeValid(g)); }
                else if (it.kind === 'overlap') { const keep = overlapTo === 'largest' ? fs.slice().sort((a, b) => areaM2(res[b].geometry) - areaM2(res[a].geometry))[0] : fs[0]; fs.forEach(i => { if (i !== keep) set(i, difference(res[i].geometry, it.geometry)); }); plant.push(...vertices(it.geometry).map(v => v.c)); }
                else if (it.kind === 'gap') { const segs = new Map(); const b = linesOf(it.geometry, null); let best = fs[0], bl = -1; fs.forEach(i => { const A = arrange([...b.map(l => ({c: l.c, tag: 'g'})), ...linesOf(res[i].geometry, 'f')]); let len = 0; A.tags.forEach((t, e) => { if (t.some(x => x[0] === 'g') && t.some(x => x[0] === 'f')) len += distanceM(A.pt(A.ea[e]), A.pt(A.eb[e])); }); segs.set(i, len); if (len > bl) { bl = len; best = i; } }); set(best, union([res[best].geometry, it.geometry])); plant.push(...vertices(it.geometry).map(v => v.c)); }
                done.push(it.id);
            } catch (e) { if (e.stopped) throw e; left.push({id: it.id, why: e.message}); }
        }
        const out = plantVertices(res, plant).filter((_, i) => !dead.has(i)); o.progress?.(1); return {features: out, done, left};
    }

    /* ═════ outils de formes ═════ */
    async function dissolveBy(fc, field, {sum = [], ...o} = {}) {
        const step = pacer(o), G = new Map(), get = S().fieldOf; listOf(fc).forEach(f => { if (!isPoly(f?.geometry)) return; const v = field ? get(f.properties, field) : ''; const k = String(v ?? ''); (G.get(k) || G.set(k, []).get(k)).push([f, v]); }); if (!G.size) throw err('Il faut un calque de zones.');
        const out = []; let i = 0; for (const [, L] of G) { await step(i++ / G.size); const p = field ? {[field]: L[0][1] ?? null} : {}; p.n = L.length; sum.forEach(s => { const v = L.map(([f]) => Number(String(get(f.properties, s) ?? '').replace(',', '.'))).filter((x, j) => Number.isFinite(x) && get(L[j]?.[0]?.properties, s) !== null); p[`somme_${s}`] = v.reduce((a, b) => a + b, 0); }); if (field && p.name === undefined) p.name = String(L[0][1] ?? ''); const g = L.length === 1 ? makeValid(L[0][0].geometry) : union(L.map(x => x[0].geometry)); if (g) out.push(feat(g, p)); }
        o.progress?.(1); return FC(out);
    }
    const toPts = x => (Array.isArray(x) && (!x.length || isPt(x[0])) ? x : listOf(x).flatMap(f => (isPoint(f?.geometry) ? parts(f.geometry).map(p => p[0][0]) : f?.geometry ? [centroid(f.geometry)] : []))).filter(isPt);
    function triangles(pts) {
        if (pts.length > LIMITS.points) throw err('Trop de points d’un coup ({n}) : simplifie ou choisis moins de zones.', {n: pts.length}); const seen = new Set(), ids = []; pts.forEach((c, i) => { const k = kOf(c); if (!seen.has(k)) { seen.add(k); ids.push(i); } }); if (ids.length < 3) return {tris: [], q: []};
        const P = plane([pts.reduce((s, c) => s + c[0], 0) / pts.length, pts.reduce((s, c) => s + c[1], 0) / pts.length]), q = pts.map(P.f); return {q, tris: Q3().delaunay(ids.map(i => ({x: q[i][0], y: q[i][1]}))).map(t => t.map(k => ids[k])).filter(([a, b, c]) => Math.abs((q[b][0] - q[a][0]) * (q[c][1] - q[a][1]) - (q[b][1] - q[a][1]) * (q[c][0] - q[a][0])) > 1e-6)};
    }
    const delaunay = fc => { const pts = toPts(fc), {tris} = triangles(pts); return FC(tris.map(([a, b, c]) => { const r = [pts[a], pts[b], pts[c]]; if (ringA(r) < 0) r.reverse(); const g = {type: 'Polygon', coordinates: [close(r.map(p => p.slice(0, 2)))]}; return feat(g, {a, b, c, km2: areaM2(g) / 1e6}); })); };
    function concaveHull(points, {ratio = .3, maxEdgeKm = null} = {}) {
        const pts = toPts(points), {tris, q} = triangles(pts); if (!tris.length) return null; const E = new Map(), len = (a, b) => Math.hypot(q[a][0] - q[b][0], q[a][1] - q[b][1]), key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a); let lo = Infinity, hi = 0; const alive = new Uint8Array(tris.length).fill(1);
        tris.forEach((t, i) => { for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], K = key(a, b), l = len(a, b); lo = Math.min(lo, l); hi = Math.max(hi, l); (E.get(K) || E.set(K, []).get(K)).push(i); } });
        const max = maxEdgeKm ? maxEdgeKm * 1000 : lo + Math.max(0, Math.min(1, ratio)) * (hi - lo), border = new Set(), heap = []; const push = (a, b, t) => { heap.push([len(a, b), a, b, t]); }; E.forEach((ts, K) => { if (ts.length === 1) { const a = Math.floor(K / 4194304), b = K % 4194304; border.add(a); border.add(b); push(a, b, ts[0]); } }); heap.sort((x, y) => x[0] - y[0]);
        while (heap.length) { const [l, a, b, t] = heap.pop(); if (l <= max) break; if (!alive[t]) continue; const c = tris[t].find(v => v !== a && v !== b); if (border.has(c)) continue; alive[t] = 0; border.add(c); for (const [u, v] of [[a, c], [b, c]]) { const o = E.get(key(u, v)).find(x => alive[x]); if (o === undefined) continue; const L = len(u, v); let i = heap.length; while (i > 0 && heap[i - 1][0] > L) i--; heap.splice(i, 0, [L, u, v, o]); } }
        const N = new Map(); tris.forEach((t, i) => { if (!alive[i]) return; for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3]; if (E.get(key(a, b)).filter(x => alive[x]).length === 1) { (N.get(a) || N.set(a, []).get(a)).push(b); (N.get(b) || N.set(b, []).get(b)).push(a); } } });
        const s = N.keys().next().value, ring = [s]; let p = -1, c = s; for (let g = 0; g < pts.length * 2; g++) { const n = N.get(c).find(x => x !== p) ?? s; if (n === s) break; ring.push(n); p = c; c = n; } const r = ring.map(i => pts[i].slice(0, 2)); if (ringA(r) < 0) r.reverse(); return {type: 'Polygon', coordinates: [close(r)]};
    }

    const api = {vertices, moveVertex, insertVertex, deleteVertex, splitPolygon, splitLine, splitFeatures, addHole, removeHole, addPart, removePart, reshape, offset, simplify, orthogonalize, snapIndex, snap, nodeTopology, sharedEdges, whereVertex, moveShared, moveSharedEdge,
        destination, bearing, distanceM, constrain, twoDistances, twoBearings, check, repair, makeValid, dissolveBy, union, difference, intersection, concaveHull, delaunay, centroid, pointOnSurface, centroids, areaM2, lengthM, cover, arrange, buildArcs, plantVertices, plane, LIMITS};
    ext.carteGeometrie = api;
    if (NODE) module.exports = api;
})();
