'use strict';
/**
 * Les cinq départements d'outre-mer, avec toutes leurs îles et un contour qui se tient quand on les agrandit :
 *   node scripts/build-geo-outre-mer.js
 * Entrée : assets/data/geo/fr-communes.json.gz (« more » : une topologie par département d'outre-mer, scripts/build-geo-communes.js).
 * Sortie : assets/data/geo/fr-outre-mer.json, au format des autres fonds ({v, id, name, attr, codes, bbox, topo}).
 * Les communes de chaque département sont réunies (les bords que deux communes partagent disparaissent), puis le trait est simplifié
 * (Visvalingam : on retire le point qui change le moins la surface). Aucun tracé nouveau.
 * Sert à la carte à pastilles (assets/js/heritage-diagram-pastilles.js), où l'outre-mer est dessiné en grand sous la carte.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const GEO = path.resolve(__dirname, '..', 'assets', 'data', 'geo');
const POINTS = 110; // au plus, pour toutes les îles d'un département
const src = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(GEO, 'fr-communes.json.gz'))));
const NOMS = {971: ['Guadeloupe', '01'], 972: ['Martinique', '02'], 973: ['Guyane', '03'], 974: ['La Réunion', '04'], 976: ['Mayotte', '06']};
const aire = r => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; };

/** les bords qu'une seule commune emprunte, mis bout à bout */
function contour(t) {
    const [sx, sy] = t.transform.scale, [tx, ty] = t.transform.translate;
    const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(p => { x += p[0]; y += p[1]; return [x * sx + tx, y * sy + ty]; }); });
    const n = new Map();
    t.objects.z.geometries.forEach(g => (g.type === 'Polygon' ? [g.arcs] : g.arcs).flat(2).forEach(i => { const k = i < 0 ? ~i : i; n.set(k, (n.get(k) || 0) + 1); }));
    const cle = p => p[0].toFixed(7) + ',' + p[1].toFixed(7), reste = [...n].filter(([, v]) => v === 1).map(([k]) => arcs[k]).filter(a => a.length > 1);
    const bouts = new Map(), met = (p, a) => { const k = cle(p); (bouts.get(k) || bouts.set(k, []).get(k)).push(a); };
    const rings = [], vus = new Set();
    reste.forEach(a => { if (cle(a[0]) === cle(a[a.length - 1])) { rings.push(a.slice(0, -1)); vus.add(a); } else { met(a[0], a); met(a[a.length - 1], a); } });
    reste.forEach(a0 => {
        if (vus.has(a0)) return;
        vus.add(a0); const l = [...a0], debut = cle(a0[0]);
        for (;;) {
            const k = cle(l[l.length - 1]); if (k === debut) break;
            const a = (bouts.get(k) || []).find(x => !vus.has(x)); if (!a) break;
            vus.add(a); l.push(...(cle(a[0]) === k ? a : [...a].reverse()).slice(1));
        }
        if (l.length > 3) rings.push(l.slice(0, -1));
    });
    return rings;
}
/** Visvalingam sur toutes les îles à la fois : elles gardent la même finesse */
function simplifie(rings, max) {
    const R = rings.map(r => r.map(p => ({p}))); let total = R.reduce((s, r) => s + r.length, 0);
    const tri = (a, b, c) => Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;
    while (total > max) {
        let best = null, bv = Infinity;
        R.forEach(r => { if (r.length > 5) r.forEach((q, i) => { const v = tri(r[(i - 1 + r.length) % r.length].p, q.p, r[(i + 1) % r.length].p); if (v < bv) { bv = v; best = [r, i]; } }); });
        if (!best) break;
        best[0].splice(best[1], 1); total--;
    }
    return R.map(r => r.map(q => q.p));
}

const arcs = [], geometries = [], q = 1e4; let bbox = [Infinity, Infinity, -Infinity, -Infinity];
src.more.forEach(t => {
    const dep = String(t.objects.z.geometries[0].properties.i).slice(0, 3), [nom, reg] = NOMS[dep], tous = contour(t).sort((a, b) => aire(b) - aire(a));
    const gros = tous.filter(r => aire(r) >= aire(tous[0]) * .002), l = simplifie(gros, POINTS), polys = [];
    l.forEach(r => {
        const e = r.map(p => [Math.round(p[0] * q), Math.round(p[1] * q)]).filter((p, i, a) => { const b = a[(i + a.length - 1) % a.length]; return p[0] !== b[0] || p[1] !== b[1]; });
        if (e.length < 4) return;
        e.forEach(([x, y]) => { bbox = [Math.min(bbox[0], x / q), Math.min(bbox[1], y / q), Math.max(bbox[2], x / q), Math.max(bbox[3], y / q)]; });
        const f = [...e, e[0]], d = f.map((p, i) => (i ? [p[0] - f[i - 1][0], p[1] - f[i - 1][1]] : p)); polys.push([[arcs.length]]); arcs.push(d);
    });
    geometries.push({type: 'MultiPolygon', arcs: polys, properties: {i: dep, n: nom, a: [reg], o: 1}});
    console.log(dep, nom, ':', tous.length, 'morceaux,', polys.length, 'gardés,', l.reduce((s, r) => s + r.length, 0), 'points');
});
const out = {v: 1, id: 'fr-outre-mer', name: 'France — outre-mer (contours des départements)', attr: src.attr, codes: 'INSEE (971, 972…)', bbox, topo: {type: 'Topology', transform: {scale: [1 / q, 1 / q], translate: [0, 0]}, arcs, objects: {z: {type: 'GeometryCollection', geometries}}}};
const f = path.join(GEO, 'fr-outre-mer.json'); fs.writeFileSync(f, JSON.stringify(out)); console.log(f, (fs.statSync(f).size / 1024).toFixed(1), 'Ko');
