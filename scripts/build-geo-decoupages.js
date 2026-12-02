'use strict';
/**
 * 🗳 Circonscriptions législatives et anciens découpages de la France, pour les diagrammes « Cartes » (niveaux de détail
 * de la carte « France ») — voisin de scripts/build-geo-maps.js et scripts/build-geo-communes.js :
 *   NODE_PATH=chemin/node_modules node scripts/build-geo-decoupages.js dossier-des-sources
 * Modules npm (dans NODE_PATH) : topojson-server, topojson-simplify, topojson-client (ISC). Node 22.
 * Fichiers du dossier des sources (téléchargés tels quels, sources et licences dans assets/data/geo/LICENCES.txt, point 7) :
 *   circonscriptions-legislatives-p20.geojson ← data.gouv.fr, « Contours géographiques des circonscriptions législatives »
 *       (J. Desbœufs, équipe data.gouv.fr, 13 juin 2024, Licence Ouverte 2.0 ; d'après le Ministère de l'Intérieur et l'INSEE)
 *   LG07_Bvot_T1T2.txt ← data.gouv.fr, « Elections législatives 2007 – Résultats par bureaux de vote » (Ministère de l'Intérieur, Licence Ouverte)
 *   legislatives-2007-candidatures-france-entiere-tour-1-2024-06-21-10h54.csv ← data.gouv.fr, « Elections législatives des 10 et
 *       17 juin 2007 - Listes des candidats » (Ministère de l'Intérieur, Licence Ouverte 2.0)
 *   comsimp2014.txt, canton2014.txt, arrond2014.txt, reg2014.txt ← INSEE, Code officiel géographique 2014
 *       (https://www.insee.fr/fr/information/2560563, Licence Ouverte)
 *   v_departement_2025.csv ← INSEE, Code officiel géographique 2025 (articles des noms de départements)
 * Fichiers de l'app relus : assets/data/geo/fr-communes.json.gz (tracés des communes), assets/data/communes-decoupage.json.gz
 * (anciens codes → communes d'aujourd'hui), assets/data/dp-ancien-regime.json.gz (Atlas d'Ancien Régime, 1789).
 *
 * Sorties (assets/data/geo/, JSON compressé en gzip, même forme que les autres fonds : {v, id, name, attr, codes, bbox, topo}
 * + period [de, à] (années, à = null : encore en vigueur), byParent (encarts d'outre-mer regroupés par département)) :
 *   fr-circo-2012.json.gz      circonscriptions législatives depuis 2012 (ordonnance 2009-935, loi 2010-165) : les tracés de data.gouv.fr
 *   fr-circo-1988.json.gz      circonscriptions de la loi 86-1197 (élections de 1988 à 2007) : les communes réunies d'après les
 *                              bureaux de vote de 2007 (chaque bureau → la circonscription de ses candidats)
 *   fr-cantons-2014.json.gz    cantons avant le redécoupage de 2015 (COG 2014), communes réunies
 *   fr-arrondissements-2014.json.gz  arrondissements au 1er janvier 2014 (COG 2014)
 *   fr-regions-2015.json.gz    les 22 régions de métropole et 5 d'outre-mer, avant 2016 (COG 2014)
 *   fr-1789-generalites / -provinces / -dioceses / -bailliages.json.gz  la France de 1789 (Atlas d'Ancien Régime)
 * Aucun tracé n'est dessiné à la main : les zones anciennes sont des communes d'aujourd'hui (tracés IGN 2018) réunies
 * (topojson merge), puis simplifiées en gardant les limites partagées (TopoJSON, topojson-simplify), coordonnées quantifiées.
 * Une commune partagée entre plusieurs circonscriptions ou cantons (grandes villes) devient une zone à elle seule, dont le nom
 * dit le partage (« Paris : 1re à 21e circonscriptions ») : les sources n'ont pas de tracé plus fin pour ces découpages-là.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const {topology} = require('topojson-server');
const {presimplify, simplify, quantile} = require('topojson-simplify');
const {feature, merge, quantize, neighbors} = require('topojson-client');

const SRC = process.argv[2];
if (!SRC) { console.error('Usage : NODE_PATH=… node scripts/build-geo-decoupages.js dossier-des-sources'); process.exit(1); }
const ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'assets', 'data', 'geo');
const only = new Set(process.argv.slice(3));
const want = k => !only.size || only.has(k);
const gz = f => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, f))).toString('utf8'));
const src = (f, enc = 'utf8') => { const b = fs.readFileSync(path.join(SRC, f)); return enc === 'latin1' ? b.toString('latin1') : b.toString('utf8').replace(/^﻿/, ''); };
const tsv = (f, enc) => { const L = src(f, enc).split(/\r?\n/).filter(Boolean), h = L[0].split('\t'); return L.slice(1).map(l => { const r = l.split('\t'), o = {}; h.forEach((k, i) => { o[k] = (r[i] ?? '').trim(); }); return o; }); };
const csv = (f, sep = ';') => { const L = src(f).split(/\r?\n/).filter(Boolean), row = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
    const h = row(L[0]); return L.slice(1).map(l => { const r = row(l), o = {}; h.forEach((k, i) => { o[k] = r[i] ?? ''; }); return o; }); };
const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/* ── outils géométriques (en degrés), comme scripts/build-geo-maps.js ── */
const ringArea = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j][0] - r[i][0]) * (r[j][1] + r[i][1]); return a / 2; };
const polysOf = g => !g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
const inPoly = (x, y, p) => inRing(x, y, p[0]) && !p.slice(1).some(h => inRing(x, y, h));
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; t = Math.max(0, Math.min(1, t)); const x = ax + t * dx - px, y = ay + t * dy - py; return Math.sqrt(x * x + y * y); }
function labelPoint(g) {
    const polys = polysOf(g); if (!polys.length) return null;
    const big = polys.map(p => [p, Math.abs(ringArea(p[0]))]).sort((a, b) => b[1] - a[1])[0][0];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; big[0].forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
    const k = Math.cos(((y0 + y1) / 2) * Math.PI / 180) || 1; let best = null, bd = -1;
    for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) {
        const x = x0 + (x1 - x0) * (i + .5) / 25, y = y0 + (y1 - y0) * (j + .5) / 25; if (!inPoly(x, y, big)) continue;
        let d = Infinity; big.forEach(r => { for (let a = 0, b = r.length - 1; a < r.length; b = a++) d = Math.min(d, segDist(x * k, y, r[a][0] * k, r[a][1], r[b][0] * k, r[b][1])); });
        if (d > bd) { bd = d; best = [x, y]; }
    }
    return (best || [(x0 + x1) / 2, (y0 + y1) / 2]).map(v => Math.round(v * 1000) / 1000);
}
const bboxOf = feats => { let b = [Infinity, Infinity, -Infinity, -Infinity]; feats.forEach(f => polysOf(f.geometry).forEach(p => p[0].forEach(([x, y]) => { b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; }))); return b.map(v => Math.round(v * 100) / 100); };

/** des zones GeoJSON → un fichier .json.gz : TopoJSON (limites partagées), simplifié (garde « keep » des points), quantifié */
function write(id, meta, feats, {keep = .2, q = 1e5} = {}) {
    feats = feats.filter(f => f.geometry && polysOf(f.geometry).length);
    let topo = topology({z: {type: 'FeatureCollection', features: feats}}, q);
    if (keep < 1) { topo = presimplify(topo); topo = simplify(topo, quantile(topo, keep)); topo = quantize(topo, q); }
    const simple = feature(topo, topo.objects.z).features;
    topo.objects.z.geometries.forEach((g, i) => { const p = g.properties || {}; const l = labelPoint(simple[i]?.geometry); if (l) p.l = l; Object.keys(p).forEach(k => { if (p[k] === undefined || p[k] === '' || (Array.isArray(p[k]) && !p[k].length)) delete p[k]; }); g.properties = p; delete g.id; });
    topo.objects.z.geometries = topo.objects.z.geometries.filter(g => g.type);
    const out = {v: 1, id, ...meta, bbox: bboxOf(feats), topo};
    const file = path.join(OUT, id + '.json.gz');
    fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(out), {level: 9}));
    console.log(`${id} : ${topo.objects.z.geometries.length} zones, ${(fs.statSync(file).size / 1024).toFixed(0)} Ko`);
    return topo.objects.z.geometries.length;
}

/* ── les départements : noms et articles (COG 2025 : TNCC) ── */
const DEPS = {}; csv('v_departement_2025.csv', ',').forEach(r => { DEPS[r.DEP] = {n: r.LIBELLE || r.NCCENR, t: Number(r.TNCC) || 0}; });
const DOM_DEP = {971: 'Guadeloupe', 972: 'Martinique', 973: 'Guyane', 974: 'La Réunion', 975: 'Saint-Pierre-et-Miquelon', 976: 'Mayotte'};
Object.entries(DOM_DEP).forEach(([k, n]) => { if (!DEPS[k]) DEPS[k] = {n, t: k === '975' ? 0 : 3}; });
/** « de la Corrèze », « du Nord », « des Landes », « de l'Ain », « de Paris » (articles du COG : TNCC) */
function ofDep(code) {
    const d = DEPS[code]; if (!d) return code; const n = d.n;
    const base = n.replace(/^(Le |La |Les |L')/, '');
    return [`de ${n}`, `d'${n}`, `du ${base}`, `de la ${base}`, `des ${base}`, `de l'${base}`, `des ${base}`, `de las ${base}`, `de los ${base}`][d.t] || `de ${n}`;
}
const ord = n => n === 1 ? '1re' : `${n}e`;
const circoName = (dep, n) => `${ord(n)} circonscription ${ofDep(dep)}`;
const circoAlt = (dep, n) => [`${dep}${String(n).padStart(2, '0')}`, `${dep}-${n}`, `${DEPS[dep]?.n || dep} ${n}`, `${DEPS[dep]?.n || dep} ${ord(n)}`];
const rangeList = nums => { const s = [...new Set(nums)].sort((a, b) => a - b), parts = []; for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1] === s[j] + 1) j++; parts.push(j - i >= 2 ? `${ord(s[i])} à ${ord(s[j])}` : j > i ? `${ord(s[i])}, ${ord(s[j])}` : ord(s[i])); i = j + 1; }
    return parts.length > 1 ? parts.slice(0, -1).join(', ') + ' et ' + parts[parts.length - 1] : parts[0]; };
const isOutre = dep => /^97/.test(dep);
/** « de Tulle », « d'Ussel », « du Havre », « des Andelys », « de la Souterraine », « de l'Isle-Adam » */
const deName = n => /^Le /.test(n) ? 'du ' + n.slice(3) : /^Les /.test(n) ? 'des ' + n.slice(4) : /^La /.test(n) ? 'de la ' + n.slice(3) : /^L'/.test(n) ? "de l'" + n.slice(2) : /^[AEIOUYÉÈÊÂÎÔH]/i.test(n) ? "d'" + n : 'de ' + n;

/* ═════════ 1. Circonscriptions depuis 2012 : les tracés de data.gouv.fr ═════════ */
const ZDOM = {ZA: '971', ZB: '972', ZC: '973', ZD: '974', ZS: '975', ZM: '976', ZN: '988', ZP: '987', ZW: '986', ZX: '977'};
if (want('circo2012')) {
    const g = JSON.parse(src('circonscriptions-legislatives-p20.geojson'));
    const feats = g.features.map(f => {
        const p = f.properties, dep = ZDOM[p.codeDepartement] || p.codeDepartement, n = Number(String(p.codeCirconscription).slice(-2));
        return {type: 'Feature', geometry: f.geometry, properties: {i: `${dep}-${String(n).padStart(2, '0')}`, n: circoName(dep, n), a: circoAlt(dep, n), p: dep, k: n, d: DEPS[dep]?.n || p.nomDepartement, o: isOutre(dep) ? 1 : undefined}};
    });
    write('fr-circo-2012', {name: 'France — circonscriptions législatives (depuis 2012)', period: [2012, null], byParent: 1, parentBase: 'fr-departements',
        attr: 'data.gouv.fr (J. Desbœufs, 2024) d’après Ministère de l’Intérieur et INSEE, Licence Ouverte 2.0',
        codes: 'département-numéro (19-01) ; 577 circonscriptions : 559 tracées (métropole et 5 départements d’outre-mer + Saint-Pierre-et-Miquelon), 7 de collectivités d’outre-mer et 11 des Français de l’étranger sans tracé',
        missing: {etranger: 11, com: ['977-01 Saint-Barthélemy et Saint-Martin', '986-01 Wallis-et-Futuna', '987-01', '987-02', '987-03 Polynésie française', '988-01', '988-02 Nouvelle-Calédonie']}}, feats, {keep: .18});
}

/* ═════════ Les communes d'aujourd'hui (tracés IGN 2018 réunis en communes 2025) ═════════ */
const FRC = gz('assets/data/geo/fr-communes.json.gz');
const TOPOS = [FRC.topo, ...(FRC.more || [])];
const COMS = new Map(); // code → {t: index de la topologie, g: géométrie}
TOPOS.forEach((t, ti) => t.objects.z.geometries.forEach(g => { if (g.properties?.i) COMS.set(String(g.properties.i), {t: ti, g}); }));
const SUCC = gz('assets/data/communes-decoupage.json.gz').succ || {};
const today = code => { let c = String(code), guard = 0; while (!COMS.has(c) && SUCC[c] && guard++ < 10) c = SUCC[c]; return COMS.has(c) ? c : null; };
/** les communes réunies par groupe : assign = Map(code 2025 → clé du groupe) ; props(clé) → propriétés ; les communes sans groupe
 *  prennent celui de la plupart de leurs voisines (trous des sources) */
function dissolve(assign, props, fill = true) {
    // voisines : pour boucher les trous (communes absentes de la source) ; pas pour 1789 (hors du royaume : rien)
    if (fill) TOPOS.forEach(t => { const G = t.objects.z.geometries, nb = neighbors(G); let left = true, pass = 0;
        while (left && pass++ < 6) { left = false; G.forEach((g, i) => { const c = String(g.properties?.i || ''); if (!c || assign.has(c)) return; const cnt = new Map(); nb[i].forEach(j => { const k = assign.get(String(G[j].properties?.i)); if (k && !String(k).startsWith('S:')) cnt.set(k, (cnt.get(k) || 0) + 1); }); if (!cnt.size) { left = true; return; } assign.set(c, [...cnt].sort((a, b) => b[1] - a[1])[0][0]); filled++; }); } });
    const groups = new Map(); assign.forEach((k, c) => { const e = COMS.get(c); if (!e) return; const key = k + '|' + e.t; if (!groups.has(key)) groups.set(key, {k, t: e.t, gs: []}); groups.get(key).gs.push(e.g); });
    const byKey = new Map(); groups.forEach(G => { const geom = merge(TOPOS[G.t], G.gs); const prev = byKey.get(G.k); if (prev) prev.geometry.coordinates.push(...geom.coordinates); else byKey.set(G.k, {type: 'Feature', geometry: geom, properties: props(G.k)}); });
    return [...byKey.values()].filter(f => f.properties);
}
let filled = 0;

/* ═════════ 2. Circonscriptions 1988–2007 (loi 86-1197) : bureaux de vote de 2007 → circonscription de leurs candidats ═════════ */
if (want('circo1988')) {
    const DOM = {ZA: '971', ZB: '972', ZC: '973', ZD: '974', ZM: '976'};
    const cand = new Map();
    csv('legislatives-2007-candidatures-france-entiere-tour-1-2024-06-21-10h54.csv').forEach(r => { let d = r['Code département']; if (/^\d$/.test(d)) d = '0' + d; cand.set(`${d}|${norm(r['Nom du candidat'])}|${norm(r['Prénom du candidat'])}`, r['Code circonscription']); });
    const bureaux = new Map(); let lost = 0;
    src('LG07_Bvot_T1T2.txt', 'latin1').split(/\r?\n/).forEach(l => { if (!l || l.startsWith('--')) return; const f = l.split(';'); if (f[0] !== '1') return;
        const d = DOM[f[1]] || f[1], c = cand.get(`${d}|${norm(f[9])}|${norm(f[10])}`); if (!c) { lost++; return; }
        const k = `${d}|${f[2]}|${f[4]}`; const m = bureaux.get(k) || new Map(); m.set(c, (m.get(c) || 0) + 1); bureaux.set(k, m); });
    // une commune de 2007 → ses circonscriptions (bureaux comptés)
    const com07 = new Map();
    bureaux.forEach((m, k) => { const [d, c] = k.split('|'), insee = d.length === 3 ? d + c.slice(-2) : d + c, best = [...m].sort((a, b) => b[1] - a[1])[0][0]; const e = com07.get(insee) || new Map(); e.set(best, (e.get(best) || 0) + 1); com07.set(insee, e); });
    const circNum = c => Number(String(c).slice(-2)), depOf = insee => /^97/.test(insee) ? insee.slice(0, 3) : insee.slice(0, 2);
    // les communes d'aujourd'hui
    const votes = new Map(), split = new Map();
    com07.forEach((m, c07) => { const c = today(c07); if (!c) return; const dep = depOf(c07);
        if (m.size > 1) { split.set(c, {dep, nums: [...m.keys()].map(circNum)}); return; }
        const key = `${dep}-${String(circNum([...m.keys()][0])).padStart(2, '0')}`, v = votes.get(c) || new Map(); v.set(key, (v.get(key) || 0) + [...m.values()][0]); votes.set(c, v); });
    const assign = new Map();
    votes.forEach((v, c) => { if (!split.has(c)) assign.set(c, [...v].sort((a, b) => b[1] - a[1])[0][0]); });
    split.forEach((s, c) => assign.set(c, 'S:' + c));
    filled = 0;
    const feats = dissolve(assign, k => {
        if (k.startsWith('S:')) { const c = k.slice(2), s = split.get(c), nm = COMS.get(c).g.properties.n;
            const codes = s.nums.map(n => `${s.dep}-${String(n).padStart(2, '0')}`); // pas de code à montrer : « S-75056 » et les circonscriptions en autres noms
            return {n: `${nm} : ${rangeList(s.nums)} circonscriptions`, a: [nm, `S-${c}`, ...codes], p: s.dep, k: 0, s: codes, o: isOutre(s.dep) ? 1 : undefined}; }
        const [dep, n] = k.split('-'); return {i: k, n: circoName(dep, Number(n)), a: circoAlt(dep, Number(n)), p: dep, k: Number(n), d: DEPS[dep]?.n || dep, o: isOutre(dep) ? 1 : undefined};
    });
    const circs = new Set(); com07.forEach((m, c) => m.forEach((_, k) => circs.add(`${depOf(c)}-${circNum(k)}`)));
    console.log(`circonscriptions 1988–2007 : ${circs.size} circonscriptions vues dans les bureaux de 2007 (${lost} lignes de vote sans candidat retrouvé), ${split.size} communes partagées, ${filled} communes sans bureau prises chez leurs voisines`);
    write('fr-circo-1988', {name: 'France — circonscriptions législatives de 1988 à 2007', period: [1988, 2011], byParent: 1, parentBase: 'fr-departements',
        attr: 'Ministère de l’Intérieur (législatives 2007 par bureau de vote, candidats), IGN, INSEE, Licence Ouverte',
        codes: `département-numéro (19-01) ; ${circs.size} circonscriptions (555 en métropole + 15 d'outre-mer dans les départements, 7 des collectivités d'outre-mer sans tracé) ; S-<code INSEE> : commune partagée entre plusieurs circonscriptions`,
        split: split.size}, feats, {keep: .3});
}

/* ═════════ 3. Cantons, arrondissements et régions d'avant 2015-2016 (COG 2014) ═════════ */
if (want('cog2014')) {
    const com14 = tsv('comsimp2014.txt', 'latin1'), can14 = tsv('canton2014.txt', 'latin1'), arr14 = tsv('arrond2014.txt', 'latin1'), reg14 = tsv('reg2014.txt', 'latin1');
    const insee14 = r => r.DEP.length === 3 ? r.DEP + r.COM.slice(-2) : r.DEP + r.COM;
    const nameArt = r => { const a = (r.ARTMIN || '').replace(/[()]/g, ''); return a ? (a.endsWith("'") ? a + r.NCCENR : a + ' ' + r.NCCENR) : r.NCCENR; };
    const CAN = new Map(can14.map(r => [`${r.DEP}-${r.CANTON}`, nameArt(r)])), ARR = new Map(arr14.map(r => [`${r.DEP}-${r.AR}`, nameArt(r)])), REG = new Map(reg14.map(r => [r.REGION, r.NCCENR]));
    const run = (id, keyOf, props, meta, keep) => { const votes = new Map(), split = new Map();
        com14.forEach(r => { const c = today(insee14(r)); if (!c) return; const k = keyOf(r); if (!k) return; if (k.startsWith('S:')) { split.set(c, r); return; } const v = votes.get(c) || new Map(); v.set(k, (v.get(k) || 0) + 1); votes.set(c, v); });
        const assign = new Map(); votes.forEach((v, c) => { if (!split.has(c)) assign.set(c, [...v].sort((a, b) => b[1] - a[1])[0][0]); }); split.forEach((r, c) => assign.set(c, 'S:' + c));
        filled = 0; const feats = dissolve(assign, props); console.log(`${id} : ${split.size} communes partagées, ${filled} communes prises chez leurs voisines`); return write(id, meta, feats, {keep}); };
    const DEPNAME = d => DEPS[d]?.n || d;
    run('fr-cantons-2014', r => !r.CT ? '' : CAN.has(`${r.DEP}-${r.CT}`) ? `${r.DEP}-${r.CT}` : 'S:', k => { // CT 90 à 99 : commune partagée entre plusieurs cantons (pseudo-canton)
        if (k.startsWith('S:')) { const c = k.slice(2), nm = COMS.get(c).g.properties.n, dep = /^97/.test(c) ? c.slice(0, 3) : c.slice(0, 2); return {n: `${nm} (plusieurs cantons)`, a: [nm, `S-${c}`], p: dep, o: isOutre(dep) ? 1 : undefined}; }
        const [dep, ct] = k.split('-'), nm = CAN.get(k) || k; return {i: k, n: `Canton ${deName(nm)}`, a: [`${nm} (${dep})`, `${nm}, ${DEPNAME(dep)}`], p: dep, o: isOutre(dep) ? 1 : undefined, k: ct};
    }, {name: 'France — cantons avant 2015', period: [1801, 2014], byParent: 1, parentBase: 'fr-departements', attr: 'INSEE COG 2014, IGN Admin Express, Licence Ouverte',
        codes: 'département-canton (19-25) au 1er janvier 2014 ; S-<code INSEE> : commune partagée entre plusieurs cantons'}, .22);
    run('fr-arrondissements-2014', r => r.AR ? `${r.DEP}-${r.AR}` : '', k => { const [dep] = k.split('-'), nm = ARR.get(k) || k; return {i: k, n: `Arrondissement ${deName(nm)}`, a: [`${nm} (${dep})`], p: dep, o: isOutre(dep) ? 1 : undefined}; },
        {name: 'France — arrondissements en 2014', period: [1926, 2016], byParent: 1, parentBase: 'fr-departements', attr: 'INSEE COG 2014, IGN Admin Express, Licence Ouverte', codes: 'département-arrondissement (19-2) au 1er janvier 2014'}, .2);
    run('fr-regions-2015', r => r.REG || '', k => ({i: k, n: REG.get(k) || k, o: Number(k) < 10 ? 1 : undefined}),
        {name: 'France — régions avant 2016 (22 en métropole)', period: [1982, 2015], attr: 'INSEE COG 2014, IGN Admin Express, Licence Ouverte', codes: 'code INSEE des régions de 2014 (11 Île-de-France… 01 Guadeloupe)'}, .12);
}

/* ═════════ 4. La France de 1789 (Atlas d'Ancien Régime, déjà dans l'app : dp-ancien-regime.json.gz) ═════════ */
if (want('1789')) {
    const AR = gz('assets/data/dp-ancien-regime.json.gz');
    const LAYERS = [['g', 'generalites', 'généralités', n => `Généralité ${deName(n)}`], ['p', 'provinces', 'provinces', n => n], ['d', 'dioceses', 'diocèses', n => `Diocèse ${deName(n)}`], ['b', 'bailliages', 'bailliages et sénéchaussées', n => n]];
    LAYERS.forEach(([k, id, word, nameOf]) => {
        const li = AR.layers.indexOf(k), ents = AR.ents[k], assign = new Map();
        Object.entries(AR.c).forEach(([insee, r]) => { const j = r[3 + li]; if (!(j >= 0)) return; const c = today(insee); if (c && !assign.has(c)) assign.set(c, String(j)); });
        filled = 0;
        const feats = dissolve(assign, j => { const e = ents[Number(j)]; return e ? {n: nameOf(e.n), a: [e.id, e.n, ...(e.nb && e.nb !== e.n ? [e.nb] : [])], ...(e.lic ? {li: e.lic} : {})} : null; }, false); // l'identifiant de l'Atlas en autre nom (pas montré dans les bulles)
        const lic = [...new Set(ents.map(e => e.lic).filter(Boolean))].join(', ');
        write(`fr-1789-${id}`, {name: `France — ${word} en 1789`, period: [1789, 1789], attr: `Atlas d’Ancien Régime (Th. Fressin, ${AR.atlas_version}), ${lic} ; IGN`,
            codes: `identifiants de l’Atlas d’Ancien Régime (${ents[0]?.id}…) ; communes d’aujourd’hui réunies`, licence: lic, source: AR.url}, feats, {keep: k === 'b' ? .14 : .1});
    });
}
