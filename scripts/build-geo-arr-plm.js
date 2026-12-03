'use strict';
/**
 * 🗺 Arrondissements municipaux de Paris (20), Lyon (9) et Marseille (16) — un petit fond livré avec l'app :
 *   node scripts/build-geo-arr-plm.js source.geojson
 * Source (téléchargée une seule fois, telle quelle, avec un User-Agent qui dit qui on est) :
 *   IGN — ADMIN EXPRESS COG CARTO (dernière édition), couche « arrondissement_municipal », service WFS de la Géoplateforme :
 *   https://data.geopf.fr/wfs/ows?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=ADMINEXPRESS-COG-CARTO.LATEST:arrondissement_municipal&OUTPUTFORMAT=application/json&SRSNAME=EPSG:4326&COUNT=100
 *   Licence : Licence Ouverte / Open Licence 2.0 (Etalab), producteur IGN — https://www.data.gouv.fr/fr/datasets/admin-express/
 * Sortie : assets/data/geo/fr-arrondissements-plm.json, au format des fonds des diagrammes (scripts/build-geo-maps.js) :
 *   {v, id, name, attr, codes, bbox, topo, src, licence, licence_url, url, built}
 *   topo = TopoJSON quantifié, objet « z » ; chaque zone : i (code INSEE 75101…), n (« Paris 12e »), s (« 12e »), c (« Paris »),
 *   p (code de la commune : 75056, 69123, 13055), a (autres noms et codes : « Paris 12e arrondissement », « 75012 »…), l ([lon, lat] de l'étiquette).
 * Les limites communes à deux arrondissements sont simplifiées une seule fois (arcs partagés) : pas de trou ni de chevauchement.
 * Aucun tracé inventé : seulement simplifié (Douglas-Peucker, ~12 m) et quantifié.
 */
const fs = require('node:fs');
const path = require('node:path');

const SRC = process.argv[2];
if (!SRC) { console.error('Usage : node scripts/build-geo-arr-plm.js source.geojson'); process.exit(1); }
const OUT = path.resolve(__dirname, '..', 'assets', 'data', 'geo', 'fr-arrondissements-plm.json');
const TOL = Number(process.env.TOL || 0.00011); // en degrés (~12 m)
const Q = 1e5;
const CITY = {'75056': 'Paris', '69123': 'Lyon', '13055': 'Marseille'};
const ROMAN = n => { const r = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let s = ''; for (const [v, l] of r) while (n >= v) { s += l; n -= v; } return s; };

const src = JSON.parse(fs.readFileSync(SRC, 'utf8'));
const feats = (src.features || []).filter(f => f.geometry && CITY[f.properties?.code_insee_de_la_commune_de_rattach]);
if (feats.length !== 45) { console.error(`45 arrondissements attendus, ${feats.length} trouvés`); process.exit(1); }

const key = p => p[0].toFixed(6) + ',' + p[1].toFixed(6);
const polysOf = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
// les anneaux (sans le point de fermeture répété)
const rings = []; // {f, poly, k, pts}
feats.forEach((f, fi) => polysOf(f.geometry).forEach((poly, pi) => poly.forEach((ring, ri) => {
    const pts = ring.map(p => [Number(p[0].toFixed(6)), Number(p[1].toFixed(6))]);
    if (key(pts[0]) === key(pts[pts.length - 1])) pts.pop();
    rings.push({fi, pi, ri, pts});
})));
// chaque point : les anneaux qui le portent
const owners = new Map();
rings.forEach((r, i) => r.pts.forEach(p => { const k = key(p); const s = owners.get(k) || new Set(); s.add(i); owners.set(k, s); }));
const sig = p => [...owners.get(key(p))].sort((a, b) => a - b).join(' ');
// Douglas-Peucker (degrés, longitude corrigée par cos(lat))
function dp(pts) {
    if (pts.length < 3) return pts;
    const k = Math.cos(pts[0][1] * Math.PI / 180), keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
        const [a, b] = stack.pop(); let md = -1, mi = -1;
        const ax = pts[a][0] * k, ay = pts[a][1], bx = pts[b][0] * k, by = pts[b][1], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
        for (let i = a + 1; i < b; i++) {
            const px = pts[i][0] * k, py = pts[i][1]; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t));
            const d = Math.hypot(ax + t * dx - px, ay + t * dy - py); if (d > md) { md = d; mi = i; }
        }
        if (md > TOL) { keep[mi] = 1; stack.push([a, mi], [mi, b]); }
    }
    return pts.filter((_, i) => keep[i]);
}
// les arcs : morceaux d'anneau entre deux « nœuds » (là où les voisins changent), simplifiés une fois, partagés
const arcs = [], arcIdx = new Map();
function arcOf(chain) {
    const fwd = chain.map(key).join(';'), rev = chain.slice().reverse().map(key).join(';');
    if (arcIdx.has(fwd)) return arcIdx.get(fwd);
    if (arcIdx.has(rev)) return ~arcIdx.get(rev);
    const i = arcs.length; arcs.push(dp(chain)); arcIdx.set(fwd, i); return i;
}
const ringArcs = rings.map(r => {
    const n = r.pts.length, s = r.pts.map(sig);
    let nodes = [];
    for (let i = 0; i < n; i++) if (s[i] !== s[(i + n - 1) % n] || s[i] !== s[(i + 1) % n]) nodes.push(i);
    if (nodes.length < 2) nodes = [0, Math.floor(n / 3), Math.floor(2 * n / 3)];
    const out = [];
    for (let j = 0; j < nodes.length; j++) {
        const a = nodes[j], b = nodes[(j + 1) % nodes.length], chain = [];
        for (let i = a; ; i = (i + 1) % n) { chain.push(r.pts[i]); if (i === b && chain.length > 1) break; }
        out.push(arcOf(chain));
    }
    return out;
});
// quantifié et codé en différences (TopoJSON)
let bb = [Infinity, Infinity, -Infinity, -Infinity];
arcs.forEach(a => a.forEach(([x, y]) => { bb = [Math.min(bb[0], x), Math.min(bb[1], y), Math.max(bb[2], x), Math.max(bb[3], y)]; }));
const sx = (bb[2] - bb[0]) / (Q - 1), sy = (bb[3] - bb[1]) / (Q - 1);
const qArcs = arcs.map(a => { let px = 0, py = 0; const out = []; a.forEach(([x, y], i) => { const qx = Math.round((x - bb[0]) / sx), qy = Math.round((y - bb[1]) / sy); if (i && qx === px && qy === py) return; out.push([qx - px, qy - py]); px = qx; py = qy; }); return out; });

// l'étiquette : un point bien à l'intérieur de la plus grande partie
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const area = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return Math.abs(a / 2); };
function labelPoint(g) {
    const big = polysOf(g).sort((a, b) => area(b[0]) - area(a[0]))[0], r = big[0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; r.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const k = Math.cos((y0 + y1) / 2 * Math.PI / 180); let best = [(x0 + x1) / 2, (y0 + y1) / 2], bd = -1;
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) {
        const x = x0 + (x1 - x0) * (i + .5) / 25, y = y0 + (y1 - y0) * (j + .5) / 25; if (!inRing(x, y, r)) continue;
        let d = Infinity; for (let a = 0, b = r.length - 1; a < r.length; b = a++) { const [ax, ay] = r[a], [bx, by] = r[b], dx = (bx - ax) * k, dy = by - ay, l = dx * dx + dy * dy; let t = l ? (((x - ax) * k) * dx + (y - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); d = Math.min(d, Math.hypot((ax - x) * k + t * dx, ay - y + t * dy)); }
        if (d > bd) { bd = d; best = [x, y]; }
    }
    return best.map(v => Math.round(v * 10000) / 10000);
}

const geometries = feats.map((f, fi) => {
    const p = f.properties, code = String(p.code_insee), city = CITY[p.code_insee_de_la_commune_de_rattach], num = Number(code) - {Paris: 75100, Lyon: 69380, Marseille: 13200}[city]; // numero_de_l_arrondissement_municipal vaut « 81 » pour Lyon 1er
    const short = num === 1 ? '1er' : `${num}e`, cp = String(p.code_postal || '');
    const postal = city === 'Paris' ? (num === 16 ? ['75016', '75116'] : [`750${String(num).padStart(2, '0')}`]) : city === 'Lyon' ? [`6900${num}`] : [`130${String(num).padStart(2, '0')}`];
    const alt = [...new Set([`${city} ${short}`, `${city} ${num}`, `${city} ${num}e`, `${city} ${short} arrondissement`, `${short} arrondissement de ${city}`, `${city} ${ROMAN(num)}e`, `${city} ${ROMAN(num)}`,
        String(p.nom_officiel || ''), ...postal, ...(cp ? [cp] : [])])].filter(a => a && a !== `${city} ${short}`);
    const polys = [];
    rings.forEach((r, i) => { if (r.fi !== fi) return; (polys[r.pi] ||= [])[r.ri] = ringArcs[i]; });
    return {type: 'MultiPolygon', arcs: polys.filter(Boolean), properties: {i: code, n: `${city} ${short}`, s: short, c: city, p: String(p.code_insee_de_la_commune_de_rattach), a: alt, l: labelPoint(f.geometry)}};
}).sort((a, b) => a.properties.i.localeCompare(b.properties.i));

const out = {
    v: 1, id: 'fr-arrondissements-plm', name: 'Arrondissements de Paris, Lyon et Marseille',
    attr: 'Fond : IGN ADMIN EXPRESS (Licence Ouverte 2.0)',
    src: 'IGN — ADMIN EXPRESS COG CARTO, couche « arrondissement municipal » (Géoplateforme, data.geopf.fr)',
    licence: 'Licence Ouverte / Open Licence 2.0 (Etalab)', licence_url: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/',
    url: 'https://www.data.gouv.fr/fr/datasets/admin-express/', built: new Date().toISOString().slice(0, 10),
    codes: geometries.map(g => g.properties.i), bbox: bb.map(v => Math.round(v * 1e5) / 1e5),
    view: [2.22, 48.81, 2.47, 48.91],
    topo: {type: 'Topology', transform: {scale: [sx, sy], translate: [bb[0], bb[1]]}, objects: {z: {type: 'GeometryCollection', geometries}}, arcs: qArcs},
};
fs.writeFileSync(OUT, JSON.stringify(out));
console.log(`${OUT} : ${geometries.length} zones, ${arcs.length} arcs, ${arcs.reduce((t, a) => t + a.length, 0)} points, ${fs.statSync(OUT).size} octets`);
