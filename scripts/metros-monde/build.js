#!/usr/bin/env node
'use strict';
/**
 * 🚇 Métros, trams et gares du monde : fabrique UN pack (une ville ou un pays) depuis les sources préparées par sources.sh
 * (OpenStreetMap, osm.opl) et wikidata.js (wd.json, img.json), puis met à jour le sommaire (telech-u-manifest.json) et le petit
 * index livré avec l'app (metros-monde.json : nom, poids, nombres, licence ; la taille « ≈ X Mo » est dite sans Internet).
 *   node scripts/metros-monde/build.js ville <p> <dossier des sources> <dossier de sortie>
 *   node scripts/metros-monde/build.js pays <CC> <dossier des sources> <dossier de sortie>
 *   node scripts/metros-monde/build.js index <dossier de sortie>       (l'index refait depuis le catalogue, en gardant ce qui est connu)
 * Le pack (gzip, JSON) : tu-metro_<pays>_<p>.json.gz ou tu-gares_<pays>.json.gz :
 *   {v, kind: ville|pays, pack, c, n, built, source, licence, attribution, urls, osmDate,
 *    lines: [{id, ref, name, mode, colour, network, opened, closed, state, wd, osm, stops: [id de station…], geo: [[[lat, lon]…]…] (le tracé, ville),
 *            br: [[id…]…] (PACK_V 2 : chaque branche de la ligne, dans l'ordre, si elle en a plusieurs ; stops reste la plus longue),
 *            loop: true (une vraie boucle : roundtrip=yes)}] ; mode « train » (ville, PACK_V 2) : RER, Transilien, S-Bahn… (trains de banlieue),
 *    fut: {lines: [...], rows: [...]} (ville, PACK_V 2) : lignes et stations en travaux ou en projet (state construction | proposed,
 *            opened = l'année prévue) ; à part pour que les versions d'avant de l'app ne les montrent pas comme ouvertes ; PACK_V 3 : aussi
 *            les lignes qui ne sont que des voies en travaux / en projet (id « w… », osm « way/… », src: 'voies' ; trackLines),
 *    exits: {id de station: [[lat, lon, numéro, nom, fauteuil y|n|l, stairs|esc|lift, 1 = sortie seulement, osm]…]} (ville),
 *    fields: [...], rows: [[…], …] (les stations, gares, arrêts), old: [anciennes voies de tram], systems: [réseaux de tram (pays)],
 *    images: {clé: {d: data:…, a: auteur, l: licence, lu: adresse de la licence, u: page Commons}}}
 * Sources et licences (docs/telechargements-metros.md) : OpenStreetMap (ODbL 1.0, © les contributeurs d'OpenStreetMap), Wikidata
 * (CC0), Wikimedia Commons (licence de chaque image, gardée avec son auteur ; seulement les licences libres : wikidata.js).
 * Pas de logo ni de marque : seulement les noms, les couleurs des lignes (colour=), les dates et les positions.
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');

const FIELDS = ['id', 'name', 'kind', 'lat', 'lon', 'lines', 'opened', 'closed', 'state', 'wd', 'osm', 'img', 'entrances', 'place', 'src'];
const MODES = ['subway', 'light_rail', 'tram', 'trolleybus', 'funicular', 'monorail'];
const LICENCE = 'ODbL 1.0 (© les contributeurs d’OpenStreetMap) ; Wikidata : CC0 ; images : licence de chaque image (Wikimedia Commons)';
const ATTR = '© les contributeurs d’OpenStreetMap (ODbL) ; Wikidata (CC0)';
const NOW_Y = new Date().getUTCFullYear();
// la version de la fabrication : un pack déjà déposé, fait depuis la même date OpenStreetMap et la même version, n'est pas refait
// (plan.js) ; changer ce nombre quand le contenu d'un pack change (nouveau champ, autre filtre…)
const PACK_V = 3; // 2 : toutes les branches d'une ligne (br, tracé réuni), arrêts remis en ordre, trains de banlieue (train), lignes et stations futures (fut)
                 // 3 : les lignes futures qui ne sont dans OSM que des voies (railway=construction|proposed + construction=subway…) : trackLines

/* ───────── OPL (osmium cat -f opl) ───────── */
const unesc = s => String(s).replace(/%([0-9a-fA-F]+)%/g, (m, h) => String.fromCodePoint(parseInt(h, 16)));
function parseTags(s) { const t = {}; if (!s) return t; for (const kv of s.split(',')) { if (!kv) continue; const i = kv.indexOf('='); if (i < 0) continue; t[unesc(kv.slice(0, i))] = unesc(kv.slice(i + 1)); } return t; }
function parseOpl(text) {
    const nodes = new Map(), ways = new Map(), rels = new Map();
    for (const line of String(text).split('\n')) {
        if (!line || line[0] === '#') continue;
        const parts = line.split(' '), head = parts[0], type = head[0], id = Number(head.slice(1)); if (!Number.isFinite(id)) continue;
        const f = {}; for (const p of parts.slice(1)) if (p) f[p[0]] = p.slice(1);
        const tags = parseTags(f.T);
        if (type === 'n') { const lon = Number(f.x), lat = Number(f.y); nodes.set(id, {id, tags, lat: f.x ? lat : null, lon: f.x ? lon : null}); }
        else if (type === 'w') {
            const refs = [], coords = [];
            for (const n of (f.N || '').split(',')) { if (!n) continue; const m = n.match(/^n(-?\d+)(?:x(-?[\d.]+)y(-?[\d.]+))?$/); if (!m) continue; refs.push(Number(m[1])); if (m[2] !== undefined) coords.push([Number(m[2]), Number(m[3])]); }
            ways.set(id, {id, tags, refs, coords});
        } else if (type === 'r') {
            const members = []; for (const m of (f.M || '').split(',')) { if (!m) continue; const mm = m.match(/^([nwr])(-?\d+)@(.*)$/); if (mm) members.push({type: mm[1], ref: Number(mm[2]), role: unesc(mm[3])}); }
            rels.set(id, {id, tags, members});
        }
    }
    return {nodes, ways, rels};
}

/* ───────── petits outils ───────── */
const R5 = x => Math.round(x * 1e5) / 1e5;
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^(gare|station|halte|arret)\s+(de|d'|du|des)?\s*/, '').replace(/[^a-z0-9]+/g, ' ').trim();
/** « 1900-07-19 », « 1900 », « ~1900 », « 1900s », « before 1910 » → 1900 */
function yearOf(v) { const m = String(v ?? '').match(/(?:^|[^\d])(1[5-9]\d\d|20\d\d)(?!\d)/); return m ? Number(m[1]) : null; }
const centroid = cs => { if (!cs.length) return null; let a = 0, b = 0; cs.forEach(([x, y]) => { a += x; b += y; }); return [b / cs.length, a / cs.length]; };
const lenKm = cs => { let s = 0; for (let i = 1; i < cs.length; i++) s += km(cs[i - 1][1], cs[i - 1][0], cs[i][1], cs[i][0]); return s; };
const colour = c => { const s = String(c || '').trim(); if (/^#[0-9a-f]{6}$/i.test(s)) return s.toLowerCase(); if (/^#[0-9a-f]{3}$/i.test(s)) return '#' + s.slice(1).split('').map(x => x + x).join('').toLowerCase();
    const named = {red: '#e3000f', blue: '#0055a4', green: '#00a650', yellow: '#ffcd00', orange: '#f28e1c', purple: '#8e44ad', brown: '#8d5524', black: '#222222', grey: '#888888', gray: '#888888', pink: '#e86fa4', white: '#ffffff'};
    return named[s.toLowerCase()] || ''; };
const wdOf = v => { const m = String(v || '').match(/Q\d+$/); return m ? m[0] : ''; };
const fileOf = u => { const m = String(u || '').match(/Special:FilePath\/(.+)$/); return m ? decodeURIComponent(m[1]).replace(/_/g, ' ') : ''; };
const ptOf = v => { const m = String(v || '').match(/Point\((-?[\d.]+) (-?[\d.]+)\)/); return m ? [Number(m[2]), Number(m[1])] : null; };
const LIFE = ['disused', 'abandoned', 'razed', 'demolished', 'historic', 'was'];

/** une station OSM : sa sorte et son état, ou null */
const STOP_T = ['station', 'halt', 'tram_stop'];
/** une station future : en travaux ou en projet (construction:railway=station, railway=construction + construction=station, proposed…) */
function futOf(t) {
    if (STOP_T.includes(t['construction:railway']) || (t.railway === 'construction' && STOP_T.includes(t.construction))) return {base: t['construction:railway'] || t.construction, fut: 'construction'};
    if (STOP_T.includes(t['proposed:railway']) || (t.railway === 'proposed' && STOP_T.includes(t.proposed))) return {base: t['proposed:railway'] || t.proposed, fut: 'proposed'};
    return null;
}
function stationKind(t) {
    const rw = t.railway, st = t.station;
    if (rw === 'subway_entrance') return null;
    const fu = !STOP_T.includes(rw) && futOf(t);
    if (fu) { let kind = fu.base === 'tram_stop' ? 'tram' : fu.base === 'halt' ? 'halte' : 'gare'; const cs = st || t['construction:station'] || t['proposed:station'];
        if (cs === 'subway' || t.subway === 'yes') kind = 'metro'; else if (cs === 'light_rail') kind = 'lrt'; else if (cs === 'tram') kind = 'tram';
        return {kind, closed: false, fut: fu.fut}; }
    let closed = false, base = rw;
    if (!['station', 'halt', 'tram_stop'].includes(rw)) {
        for (const p of LIFE) { const v = t[`${p}:railway`]; if (['station', 'halt', 'tram_stop'].includes(v)) { base = v; closed = true; break; } }
        if (!closed && t.historic === 'railway_station') { base = 'station'; closed = true; }
        if (!closed) return null;
    }
    if (t.disused === 'yes' || t.abandoned === 'yes') closed = true;
    let kind = base === 'tram_stop' ? 'tram' : base === 'halt' ? 'halte' : 'gare';
    if (st === 'subway' || t.subway === 'yes') kind = 'metro'; else if (st === 'light_rail') kind = 'lrt'; else if (st === 'monorail') kind = 'metro'; else if (st === 'funicular' || t.funicular === 'yes') kind = 'funi'; else if (st === 'tram' && base !== 'halt') kind = 'tram';
    return {kind, closed};
}
const MODE_KIND = {subway: 'metro', light_rail: 'lrt', tram: 'tram', trolleybus: 'trolley', funicular: 'funi', monorail: 'metro'};
const compatible = (kind, mode) => { if (mode === 'train') return ['gare', 'halte', 'metro', 'lrt'].includes(kind); const k = MODE_KIND[mode]; if (!k) return true; if (k === 'trolley') return true; if (k === 'metro' || k === 'lrt') return ['metro', 'lrt', 'gare', 'halte'].includes(kind); return kind === k || (k === 'tram' && kind === 'lrt'); };

/* ───────── Wikidata ───────── */
function wdStations(wd) {
    const by = new Map();
    for (const b of wd?.stations?.results?.bindings || []) {
        const q = wdOf(b.s?.value); if (!q) continue;
        const pt = ptOf(b.coord?.value); if (!pt) continue;
        const cls = wdOf(b.t?.value), kinds = {Q928830: 'metro', Q22808403: 'metro', Q2175765: 'tram', Q55678: 'halte'};
        const x = by.get(q) || {wd: q, name: b.sLabel?.value || q, lat: pt[0], lon: pt[1], kind: kinds[cls] || 'gare', closedClass: false, open: null, close: null, img: '', osm: null, lines: new Set()};
        if (cls === 'Q4663385') x.closedClass = true;
        if (kinds[cls] && x.kind === 'gare') x.kind = kinds[cls];
        const o = yearOf(b.open?.value), c = yearOf(b.close?.value);
        if (o && (!x.open || o < x.open)) x.open = o; if (c && (!x.close || c > x.close)) x.close = c;
        // 🚧 P5817 (état d'usage) : en travaux (Q12377751), en projet (Q811683, Q30108381) ; sinon une ouverture prévue après cette année
        const use = wdOf(b.use?.value); if (use === 'Q12377751') x.use = 'construction'; else if (['Q811683', 'Q30108381'].includes(use) && !x.use) x.use = 'proposed';
        if (!x.img && b.img) x.img = fileOf(b.img.value);
        if (!x.osm && /^\d+$/.test(b.osm?.value || '')) x.osm = Number(b.osm.value);
        if (/^Q\d+$/.test(x.name)) x.name = b.sLabel?.value || x.name;
        by.set(q, x);
    }
    const lines = new Map();
    for (const b of wd?.lines?.results?.bindings || []) {
        const q = wdOf(b.s?.value), l = wdOf(b.line?.value); if (!q || !l) continue;
        by.get(q)?.lines.add(l);
        const x = lines.get(l) || {id: l, name: b.lineLabel?.value || l, opened: null, closed: null};
        const o = yearOf(b.lopen?.value), c = yearOf(b.lclose?.value); if (o && (!x.opened || o < x.opened)) x.opened = o; if (c && (!x.closed || c > x.closed)) x.closed = c;
        lines.set(l, x);
    }
    return {stations: by, lines};
}
function wdSystems(wd) {
    const by = new Map();
    for (const b of wd?.systems?.results?.bindings || []) {
        const q = wdOf(b.s?.value); if (!q) continue;
        const x = by.get(q) || {id: q, name: b.sLabel?.value || q, opened: null, closed: null, lat: null, lon: null, place: '', img: ''};
        const o = yearOf(b.open?.value), c = yearOf(b.close?.value); if (o && (!x.opened || o < x.opened)) x.opened = o; if (c && (!x.closed || c > x.closed)) x.closed = c;
        const pt = ptOf(b.coord?.value) || ptOf(b.pcoord?.value); if (pt && x.lat == null) { x.lat = R5(pt[0]); x.lon = R5(pt[1]); }
        if (!x.place && b.placeLabel?.value && !/^Q\d+$/.test(b.placeLabel.value)) x.place = b.placeLabel.value;
        if (!x.img && b.img) x.img = fileOf(b.img.value);
        by.set(q, x);
    }
    return [...by.values()].filter(x => !/^Q\d+$/.test(x.name)).sort((a, b) => (a.opened || 9999) - (b.opened || 9999) || a.name.localeCompare(b.name, 'fr'));
}

/* ───────── les anciennes voies de tram (chemins reliés par leurs nœuds, puis par nom) ───────── */
function oldTrams(ways) {
    const list = [...ways.values()].filter(w => w.coords.length > 1 && LIFE.some(p => w.tags[`${p}:railway`] === 'tram'));
    const parent = new Map(); const find = x => { while (parent.get(x) !== x) { parent.set(x, parent.get(parent.get(x))); x = parent.get(x); } return x; };
    const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent.set(a, b); };
    list.forEach(w => parent.set('w' + w.id, 'w' + w.id));
    const byNode = new Map(); list.forEach(w => [w.refs[0], w.refs[w.refs.length - 1]].forEach(n => { const k = (w.tags.name || '') + '|' + n; if (byNode.has(k)) union(byNode.get(k), 'w' + w.id); else byNode.set(k, 'w' + w.id); }));
    const named = new Map(); list.filter(w => w.tags.name).forEach(w => { const k = fold(w.tags.name); if (named.has(k)) union(named.get(k), 'w' + w.id); else named.set(k, 'w' + w.id); });
    const groups = new Map(); list.forEach(w => { const r = find('w' + w.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(w); });
    const out = [];
    for (const ws of groups.values()) {
        const len = ws.reduce((a, w) => a + lenKm(w.coords), 0); if (len < .2) continue;
        const long = ws.slice().sort((a, b) => lenKm(b.coords) - lenKm(a.coords))[0], mid = long.coords[Math.floor(long.coords.length / 2)];
        const st = LIFE.find(p => ws.some(w => w.tags[`${p}:railway`] === 'tram')) || 'abandoned';
        const from = Math.min(...ws.map(w => yearOf(w.tags.start_date || w.tags.opening_date)).filter(Boolean)), to = Math.max(...ws.map(w => yearOf(w.tags.end_date || w.tags.closing_date || w.tags[`${st}:end_date`])).filter(Boolean));
        out.push({id: 'w' + long.id, name: ws.find(w => w.tags.name)?.tags.name || '', state: st === 'was' ? 'razed' : st, from: Number.isFinite(from) ? from : null, to: Number.isFinite(to) ? to : null,
            km: Math.round(len * 10) / 10, lat: R5(mid[1]), lon: R5(mid[0]), osm: ws.slice(0, 5).map(w => 'way/' + w.id)});
    }
    return out.sort((a, b) => b.km - a.km).slice(0, 4000);
}

/* ───────── une sortie de métro (railway=subway_entrance) : numéro, nom, fauteuil, escalier / escalator / ascenseur, sortie seulement ───────── */
const num0 = v => { const m = String(v ?? '').match(/\d+/); return m ? Number(m[0]) : 9999; };
function exitRow(e) {
    const t = e.tags, w = {yes: 'y', no: 'n', limited: 'l'}[t.wheelchair] || '';
    const how = t.elevator === 'yes' || t.highway === 'elevator' ? 'lift' : (['yes', 'forward', 'backward', 'reversible'].includes(t.conveying) || t.escalator === 'yes' ? 'esc' : (t.highway === 'steps' || t.step_count || t.stairs === 'yes' ? 'stairs' : ''));
    return [R5(e.pt[0]), R5(e.pt[1]), String(t.ref || '').slice(0, 12), String(t.name || t.description || '').slice(0, 80), w, how, t.entrance === 'exit' ? 1 : 0, e.osm];
}
/* ───────── le tracé d'une ligne : les voies de sa relation, mises bout à bout puis simplifiées (≈ 8 m), en [lat, lon] ───────── */
function simplify(pts, tol) {
    if (pts.length < 3) return pts;
    const k = Math.cos(pts[0][0] * Math.PI / 180) * 111320, xy = pts.map(([la, lo]) => [lo * k, la * 110540]);
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const st = [[0, pts.length - 1]];
    while (st.length) { const [a, b] = st.pop(); let md = 0, mi = -1; const [x1, y1] = xy[a], [x2, y2] = xy[b], dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
        for (let i = a + 1; i < b; i++) { const d = Math.abs(dy * xy[i][0] - dx * xy[i][1] + x2 * y1 - y2 * x1) / L; if (d > md) { md = d; mi = i; } }
        if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); } }
    return pts.filter((_, i) => keep[i]);
}
function routeGeo(osm, routes, box = null) {
    // toutes les branches retenues : chaque voie une seule fois (le tronc commun n'est pas dessiné deux fois)
    const parts = [], seen = new Set();
    for (const r of [].concat(routes || []).filter(Boolean)) {
        let start = parts.length;
        for (const x of r.members) {
            if (x.type !== 'w' || /^(stop|platform)/.test(x.role) || seen.has(x.ref)) continue;
            const w = osm.ways.get(x.ref); if (!w || w.coords.length < 2) continue;
            seen.add(x.ref);
            const pts = w.coords.map(([lo, la]) => [la, lo]);
            const last = parts.length > start ? parts[parts.length - 1] : null, same = (a, b) => a && b && Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
            if (last && same(last[last.length - 1], pts[0])) last.push(...pts.slice(1));
            else if (last && same(last[last.length - 1], pts[pts.length - 1])) last.push(...pts.reverse().slice(1));
            else if (last && same(last[0], pts[pts.length - 1])) last.unshift(...pts.slice(0, -1));
            else if (last && same(last[0], pts[0])) last.unshift(...pts.reverse().slice(0, -1));
            else parts.push(pts);
        }
        start = parts.length;
    }
    // un train de banlieue sort de la ville : son tracé est coupé au carré de la ville (un peu plus large)
    let cut = parts;
    if (box) { const dx = (box[2] - box[0]) * .05, dy = (box[3] - box[1]) * .05, inB = p => p[1] >= box[0] - dx && p[1] <= box[2] + dx && p[0] >= box[1] - dy && p[0] <= box[3] + dy;
        cut = []; parts.forEach(p => { let cur = null; p.forEach(q => { if (inB(q)) { if (!cur) cut.push(cur = []); cur.push(q); } else cur = null; }); }); }
    return cut.map(p => simplify(p, 8).map(([la, lo]) => [R5(la), R5(lo)])).filter(p => p.length > 1).slice(0, 80);
}
/** une suite d'arrêts remise d'aplomb : un arrêt revu plus loin (quai mal rangé dans la relation, ex. T1 de Paris : Noisy-le-Sec au début ET
 *  à la fin) est gardé là où il fait le moins de détour ; le retour au premier arrêt n'est gardé que pour une vraie boucle (roundtrip=yes) */
function cleanSeq(seq, byId, loop = false) {
    const d = (a, b) => { const x = byId.get(a), y = byId.get(b); return x && y ? km(x.lat, x.lon, y.lat, y.lon) : 0; };
    let a = seq.filter((x, i) => i === 0 || x !== seq[i - 1]);
    const closed = loop && a.length > 3 && a[0] === a[a.length - 1]; if (closed) a = a.slice(0, -1);
    const occ = new Map(); a.forEach((x, i) => { if (!occ.has(x)) occ.set(x, []); occ.get(x).push(i); });
    const drop = new Set();
    occ.forEach(is => { if (is.length < 2) return; const cost = i => { const p = a[i - 1], n = a[i + 1], x = a[i]; return p && n ? d(p, x) + d(x, n) - d(p, n) : p ? d(p, x) : n ? d(x, n) : 0; };
        const keep = is.reduce((m, i) => (cost(i) < cost(m) ? i : m), is[0]); is.forEach(i => { if (i !== keep) drop.add(i); }); });
    a = a.filter((_, i) => !drop.has(i)); a = a.filter((x, i) => i === 0 || x !== a[i - 1]);
    if (closed && a.length > 2) a.push(a[0]);
    return a;
}
// 🚆 trains de banlieue : route=train de service commuter / suburban, ou d'un réseau connu (RER, Transilien, S-Bahn…) ; jamais grande ligne
const TRAIN_NET = /\b(RER|Transilien|S-?Bahn|S-?tog|Cercan[ií]as|Rodalies|Overground|Elizabeth|Thameslink|Merseyrail|Suburban[oe]?|Suburbane|Linee S|Esko|Pendelt[åa]g|Proastiakos|Comboios Urbanos|Trains? de banlieue|Commuter|Nahverkehr|Pendolino locale|Szybka Kolej Miejska|SKM|Esko|HÉV|Elektrichka|Train léger|R-Bahn)\b/i;
function isCommuter(t) {
    if (/^(high_speed|long_distance|night|car_shuttle|tourism|international)$/.test(t.service || '')) return false;
    if (/^(commuter|suburban|urban)$/.test(t.service || '')) return true;
    return TRAIN_NET.test(`${t.network || ''} ${t.name || ''} ${t.operator || ''}`);
}
/** une ligne future : state=construction|proposed, construction:route=… / proposed:route=… */
const futLine = t => (t.state === 'construction' || t['construction:route'] || t['construction:route_master'] ? 'construction' : t.state === 'proposed' || t['proposed:route'] || t['proposed:route_master'] ? 'proposed' : '');
const ALL_MODES = [...MODES, 'train'];
const modeOf = (t, kind) => { const v = t[kind] || t[`construction:${kind}`] || t[`proposed:${kind}`]; return ALL_MODES.includes(v) ? v : ''; };

/* ───────── les stations OSM (nœuds ou chemins), fondues quand elles sont deux fois là ───────── */
function osmStations(osm) {
    const rows = [], entrances = [];
    const take = (type, o, pt) => {
        if (o.tags.railway === 'subway_entrance') { if (pt) entrances.push({pt, tags: o.tags, osm: `${{n: 'node', w: 'way'}[type]}/${o.id}`}); return; }
        const k = stationKind(o.tags); if (!k || !pt) return;
        const name = o.tags.name || o.tags['name:fr'] || o.tags[`${LIFE.find(p => o.tags[p + ':name'])}:name`] || o.tags.old_name || ''; if (!name) return;
        rows.push({id: `${type}${o.id}`, name, kind: k.kind, lat: R5(pt[0]), lon: R5(pt[1]), lines: [], opened: yearOf(k.fut ? o.tags.opening_date || o.tags['construction:end_date'] || o.tags.start_date : o.tags.start_date || o.tags.opening_date), closed: yearOf(o.tags.end_date || o.tags.closing_date) || null,
            closedState: k.closed, ...(k.fut ? {fut: k.fut} : {}), wd: /^Q\d+$/.test(o.tags.wikidata || '') ? o.tags.wikidata : '', osm: `${{n: 'node', w: 'way'}[type]}/${o.id}`, img: '', entrances: 0, place: o.tags['addr:city'] || o.tags['is_in:city'] || '', src: ['osm']});
    };
    osm.nodes.forEach(n => take('n', n, n.lat != null ? [n.lat, n.lon] : null));
    osm.ways.forEach(w => take('w', w, centroid(w.coords)));
    // fondre : même nom, même sorte (ou métro / gare au même endroit), à moins de 250 m (deux quais d'un arrêt de tram, un nœud et son contour)
    const out = [];
    for (const r of rows.sort((a, b) => (b.wd ? 1 : 0) - (a.wd ? 1 : 0) || (a.id[0] === 'n' ? -1 : 1))) {
        const f = fold(r.name), same = out.find(x => fold(x.name) === f && !x.fut === !r.fut && (x.kind === r.kind || (x.kind !== 'tram' && r.kind !== 'tram' && x.kind !== 'metro' && r.kind !== 'metro')) && km(x.lat, x.lon, r.lat, r.lon) < .25);
        if (same) { same.wd ||= r.wd; same.opened ||= r.opened; same.closed ||= r.closed; same.closedState = same.closedState && r.closedState; same.place ||= r.place; continue; }
        out.push(r);
    }
    return {rows: out, entrances};
}

/* ───────── les lignes (relations route=…, réunies par route_master) ───────── */
function osmLines(osm, stations, box = null) {
    const routeOk = r => { const m = modeOf(r.tags, 'route'); return m && (r.tags.type === 'route' || !r.tags.type) && (m !== 'train' || isCommuter(r.tags)); };
    const masters = [...osm.rels.values()].filter(r => { const m = modeOf(r.tags, 'route_master'); return m && (m !== 'train' || isCommuter(r.tags)); });
    const masterOf = new Map(); masters.forEach(m => m.members.filter(x => x.type === 'r').forEach(x => masterOf.set(x.ref, m)));
    // une route=train sans réseau connu, mais dans un route_master de trains de banlieue : prise aussi
    const routes = [...osm.rels.values()].filter(r => routeOk(r) || (modeOf(r.tags, 'route') === 'train' && masterOf.has(r.id) && !/^(high_speed|long_distance|night)$/.test(r.tags.service || '')));
    const groups = new Map();
    for (const r of routes) {
        const m = masterOf.get(r.id), mode = modeOf(r.tags, 'route'), key = m ? `m${m.id}` : `${mode}|${r.tags.network || ''}|${r.tags.ref || r.tags.name || r.id}|${futLine(r.tags)}`;
        if (!groups.has(key)) groups.set(key, {master: m, mode, routes: []});
        groups.get(key).routes.push(r);
    }
    const ptOfMember = x => { if (x.type === 'n') { const n = osm.nodes.get(x.ref); return n && n.lat != null ? {pt: [n.lat, n.lon], tags: n.tags, id: 'n' + n.id} : null; } if (x.type === 'w') { const w = osm.ways.get(x.ref); const c = w && centroid(w.coords); return c ? {pt: c, tags: w.tags, id: 'w' + w.id} : null; } return null; };
    const byId = new Map(stations.map(s => [s.id, s]));
    const lines = [];
    for (const [key, g] of groups) {
        const t = {...(g.routes[0]?.tags || {}), ...(g.master?.tags || {})};
        const ref = String(t.ref || '').slice(0, 12), name = String(t.name || '').slice(0, 120); if (!ref && !name) continue;
        const id = g.master ? `r${g.master.id}` : `r${g.routes[0].id}`; // (pas key.startsWith('m') : « monorail|… » commence aussi par m)
        const fut = futLine(t) || (g.routes.every(r => futLine(r.tags)) ? futLine(g.routes[0].tags) : '');
        const cands = [];
        for (const r of g.routes) {
            if (!fut && futLine(r.tags)) continue; // une variante en projet d'une ligne ouverte : pas avec elle
            const seq = [];
            for (const x of r.members) {
                if (x.type === 'r') continue;
                const isStop = /^(stop|platform)/.test(x.role) || (x.role === '' && x.type === 'n');
                if (!isStop) continue;
                const p = ptOfMember(x); if (!p) continue;
                if (x.role === '' && !stationKind(p.tags) && !p.tags.public_transport && !p.tags.highway) continue;
                let s = byId.get(p.id);
                if (s && s.fut && !fut) s = null;
                if (!s) {
                    const nm = fold(p.tags.name); let bestD = Infinity;
                    for (const c of stations) { if (!compatible(c.kind, g.mode) || (c.fut && !fut)) continue; const d = km(c.lat, c.lon, p.pt[0], p.pt[1]); const ok = (nm && fold(c.name) === nm && d < .6) || d < .15; if (ok && d < bestD) { bestD = d; s = c; } }
                }
                if (!s && p.tags.name && ['tram', 'trolleybus', 'funicular'].includes(g.mode) && (!box || (p.pt[1] >= box[0] && p.pt[1] <= box[2] && p.pt[0] >= box[1] && p.pt[0] <= box[3]))) { // un arrêt sans station dessinée : il devient la station
                    s = {id: p.id, name: p.tags.name, kind: MODE_KIND[g.mode], lat: R5(p.pt[0]), lon: R5(p.pt[1]), lines: [], opened: null, closed: null, closedState: false, wd: '', osm: `${p.id[0] === 'n' ? 'node' : 'way'}/${p.id.slice(1)}`, img: '', entrances: 0, place: '', src: ['osm'], ...(fut ? {fut} : {})};
                    const twin = stations.find(c => c.kind === s.kind && !c.fut === !s.fut && fold(c.name) === fold(s.name) && km(c.lat, c.lon, s.lat, s.lon) < .25);
                    if (twin) s = twin; else { stations.push(s); byId.set(s.id, s); }
                }
                if (s && seq[seq.length - 1] !== s.id) seq.push(s.id);
            }
            const clean = cleanSeq(seq, byId, r.tags.roundtrip === 'yes');
            if (clean.length >= 2) cands.push({r, seq: clean, loop: r.tags.roundtrip === 'yes' && clean.length > 3 && clean[0] === clean[clean.length - 1]});
        }
        // ⑂ les branches : la plus longue d'abord, puis chaque variante qui dessert un arrêt pas encore vu (l'autre sens, les services
        // partiels n'ajoutent rien et ne sont pas gardés)
        cands.sort((a, b) => new Set(b.seq).size - new Set(a.seq).size || a.r.id - b.r.id);
        const chosen = [], covered = new Set();
        for (const c of cands) if (!chosen.length || c.seq.some(x => !covered.has(x))) { chosen.push(c); c.seq.forEach(x => covered.add(x)); }
        if (!chosen.length) continue;
        if (g.mode === 'train' && covered.size < 3) continue; // un train qui ne fait que passer au bord de la ville
        const best = chosen[0].seq;
        const life = LIFE.find(p => t[`${p}:route`] || t[`${p}:route_master`]);
        const line = {id, ref, name: name || ref, mode: g.mode, colour: colour(t.colour || t.color), network: String(t.network || '').slice(0, 80), opened: yearOf(t.opening_date || t.start_date), closed: yearOf(t.end_date || t.closing_date),
            state: fut || life || (t.disused === 'yes' ? 'disused' : 'open'), wd: /^Q\d+$/.test(t.wikidata || '') ? t.wikidata : '', osm: `relation/${id.slice(1)}`, stops: best};
        if (!fut) line.opened = yearOf(t.start_date || t.opening_date);
        if (chosen.length > 1) line.br = chosen.slice(0, 12).map(c => c.seq);
        if (chosen[0].loop) line.loop = true;
        const geo = routeGeo(osm, chosen.map(c => c.r), g.mode === 'train' ? box : null); if (geo.length) line.geo = geo;
        lines.push(line);
        covered.forEach(sid => { const s = byId.get(sid); if (s && !s.lines.includes(id)) s.lines.push(id); });
    }
    // une station future rangée « gare » mais seulement sur des lignes de métro futures : c'est une station de métro (Grand Paris Express…)
    const lineMode = new Map(lines.map(l => [l.id, l.mode]));
    stations.forEach(s => { if (s.fut && s.kind === 'gare' && s.lines.length && s.lines.every(x => ['subway', 'light_rail', 'monorail'].includes(lineMode.get(x)))) s.kind = 'metro'; });
    const ord = {subway: 0, monorail: 1, light_rail: 2, train: 3, tram: 4, funicular: 5, trolleybus: 6};
    const num = s => { const m = String(s).match(/\d+/); return m ? Number(m[0]) : 999; };
    return lines.sort((a, b) => ord[a.mode] - ord[b.mode] || num(a.ref) - num(b.ref) || a.ref.localeCompare(b.ref, 'fr') || a.name.localeCompare(b.name, 'fr'));
}

/* ───────── 🚧 les lignes futures qui ne sont que des voies (Grand Paris Express : railway=construction + construction=subway…) ───────── */
// la sorte de voie → le mode de la ligne ; « rail » seulement pour un train de banlieue (RER, S-Bahn… : isCommuter), jamais une LGV
const TRACK_MODE = {subway: 'subway', light_rail: 'light_rail', monorail: 'monorail', tram: 'tram', rail: 'train'};
const TRACK_MIN_KM = 1;      // une voie de moins d'1 km (dans le carré de la ville) : un raccordement, un atelier… pas une ligne
const TRACK_NEAR_KM = 0.3;   // une station future à moins de 300 m de la voie : une station de la ligne
const familyOf = m => (m === 'tram' ? 'tram' : m === 'train' ? 'train' : 'metro');
/** une voie future : {state, mode} ou null (pas une voie de ligne : service=siding/yard/spur…, autre sorte, grande ligne) */
function trackOf(t) {
    if (t.service) return null;
    let state = '', k = '';
    if (t.railway === 'construction') { state = 'construction'; k = t.construction || t['construction:railway']; }
    else if (t.railway === 'proposed') { state = 'proposed'; k = t.proposed || t['proposed:railway']; }
    else if (!t.railway && t['construction:railway']) { state = 'construction'; k = t['construction:railway']; }
    else if (!t.railway && t['proposed:railway']) { state = 'proposed'; k = t['proposed:railway']; }
    const mode = TRACK_MODE[k]; if (!state || !mode) return null;
    if (mode === 'train' && !TRAIN_NET.test(`${t.network || ''} ${t.name || ''} ${t.operator || ''}`)) return null;
    return {state, mode};
}
/** le numéro d'une ligne : ref, line (s'il est court), sinon pris dans le nom (« Ligne 15 Sud » → 15, « Tram T13 » → T13) */
const refOfTrack = t => { const r = String(t.ref || '').trim(); if (r) return r.slice(0, 12);
    const l = String(t.line || '').trim(); if (l && l.length <= 6 && !TRACK_MODE[l]) return l;
    const m = String(t.name || '').match(/(?:^|\s)((?:[A-Z]{1,2})?\d{1,3}[a-z]?(?:bis)?)(?=\s|$)/); return m ? m[1] : ''; };
/** des voies → des morceaux de [lat, lon] mis bout à bout (deux voies qui se touchent par un bout n'en font qu'une) */
function chainWays(ways) {
    const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-7 && Math.abs(a[1] - b[1]) < 1e-7;
    let parts = ways.filter(w => w.coords.length > 1).map(w => w.coords.map(([lo, la]) => [la, lo]));
    for (let changed = true; changed;) {
        changed = false;
        for (let i = 0; i < parts.length && !changed; i++) for (let j = i + 1; j < parts.length && !changed; j++) {
            const a = parts[i], b = parts[j]; let m = null;
            if (same(a[a.length - 1], b[0])) m = a.concat(b.slice(1)); else if (same(a[a.length - 1], b[b.length - 1])) m = a.concat(b.slice(0, -1).reverse());
            else if (same(a[0], b[b.length - 1])) m = b.concat(a.slice(1)); else if (same(a[0], b[0])) m = b.slice().reverse().concat(a.slice(1));
            if (m) { parts[i] = m; parts.splice(j, 1); changed = true; }
        }
    }
    return parts;
}
/** les morceaux mis dans l'ordre (le plus long, puis chaque fois le plus proche d'un des deux bouts) : de quoi ranger les stations */
function orderParts(parts) {
    const len = p => lenKm(p.map(([la, lo]) => [lo, la]));
    const left = parts.slice().sort((a, b) => len(b) - len(a)); if (!left.length) return [];
    const out = [left.shift()];
    while (left.length) {
        const h = out[0][0], tl = out[out.length - 1][out[out.length - 1].length - 1]; let best = null;
        left.forEach((p, i) => { [[tl, p[0], 'end', false], [tl, p[p.length - 1], 'end', true], [h, p[p.length - 1], 'head', false], [h, p[0], 'head', true]].forEach(([x, y, where, rev]) => {
            const d = km(x[0], x[1], y[0], y[1]); if (!best || d < best.d) best = {d, i, where, rev}; }); });
        const p = left.splice(best.i, 1)[0], q = best.rev ? p.slice().reverse() : p;
        if (best.where === 'end') out.push(q); else out.unshift(q);
    }
    return out;
}
/** une station sur les morceaux rangés : sa distance à la voie (km) et sa place le long de la voie (km depuis le début) */
function alongOf(ordered, lat, lon) {
    const c = Math.cos(lat * Math.PI / 180), X = p => [p[1] * c * 111.32, p[0] * 110.57], [px, py] = X([lat, lon]);
    let best = {d: Infinity, at: 0}, off = 0;
    for (const p of ordered) for (let i = 1; i < p.length; i++) {
        const [ax, ay] = X(p[i - 1]), [bx, by] = X(p[i]), dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy, L = Math.sqrt(L2);
        const u = L2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)) : 0, d = Math.hypot(ax + u * dx - px, ay + u * dy - py);
        if (d < best.d) best = {d, at: off + u * L};
        off += L;
    }
    return best;
}
/**
 * 🚧 les lignes futures faites seulement de voies (railway=construction|proposed + construction|proposed=subway|light_rail|tram|monorail,
 * ou rail pour un train de banlieue ; construction:railway=… sans railway) : voies réunies par nom (« Ligne 15 Sud »), sinon par numéro
 * (ref, line), les voies sans nom ni numéro rattachées à la ligne qu'elles touchent (sinon laissées) ; seulement dans le carré de la
 * ville, au moins TRACK_MIN_KM ; les stations futures à moins de TRACK_NEAR_KM de la voie, dans l'ordre le long de la voie ; l'année :
 * opening_date / construction:end_date des voies, sinon Wikidata (wikidata= de la voie), sinon la plus proche des stations. Une ligne
 * future déjà connue par sa relation (même nom, ou au moins deux stations en commun) n'est pas refaite : elle prend le tracé s'il lui manque.
 * Ajoute les lignes à « lines » (state construction | proposed) et leur id aux stations ; renvoie les lignes ajoutées.
 */
function trackLines(osm, stations, lines, box, wdLines = new Map()) {
    const inB = p => !box || (p[1] >= box[0] && p[1] <= box[2] && p[0] >= box[1] && p[0] <= box[3]);
    const tracks = [...osm.ways.values()].map(w => ({w, k: trackOf(w.tags)})).filter(x => x.k && x.w.coords.length > 1);
    if (!tracks.length) return [];
    // 1. les voies nommées (ou numérotées) en groupes ; 2. les autres rattachées par leurs nœuds ; 3. un groupe numéroté seul rejoint le groupe nommé du même numéro
    const groups = new Map(), byNode = new Map(), gOf = new Map();
    const put = (key, x) => { let g = groups.get(key); if (!g) groups.set(key, g = {key, ways: []}); g.ways.push(x); gOf.set(x.w.id, g); x.w.refs.forEach(n => { if (!byNode.has(n)) byNode.set(n, new Set()); byNode.get(n).add(g); }); };
    const loose = [];
    for (const x of tracks) { const t = x.w.tags, fam = familyOf(x.k.mode), nm = fold(t.name), rf = fold(refOfTrack(t));
        if (nm) put(`${fam}|n|${nm}`, x); else if (rf) put(`${fam}|r|${rf}`, x); else loose.push(x); }
    for (let more = true; more && loose.length;) { more = false;
        for (let i = loose.length - 1; i >= 0; i--) { const x = loose[i], fam = familyOf(x.k.mode);
            const g = x.w.refs.map(n => [...(byNode.get(n) || [])].find(y => y.key.startsWith(fam + '|'))).find(Boolean);
            if (g) { put(g.key, x); loose.splice(i, 1); more = true; } } }
    for (const g of [...groups.values()].filter(g => g.key.split('|')[1] === 'r')) {
        const [fam, , rf] = g.key.split('|'), named = [...groups.values()].filter(h => h !== g && h.key.startsWith(fam + '|n|') && fold(refOfTrack(h.ways[0].w.tags)) === rf);
        if (named.length === 1) { named[0].ways.push(...g.ways); groups.delete(g.key); }
    }
    const byId = new Map(stations.map(s => [s.id, s])), added = [];
    for (const g of groups.values()) {
        const tagsOf = k => g.ways.map(x => x.w.tags[k]).find(v => v && String(v).trim()) || '';
        // le mode et l'état de la ligne : ceux de la plus grande longueur de voies
        const lenBy = {}; g.ways.forEach(x => { const L = lenKm(x.w.coords); lenBy['m' + x.k.mode] = (lenBy['m' + x.k.mode] || 0) + L; lenBy['s' + x.k.state] = (lenBy['s' + x.k.state] || 0) + L; });
        const mode = Object.keys(TRACK_MODE).map(k => TRACK_MODE[k]).sort((a, b) => (lenBy['m' + b] || 0) - (lenBy['m' + a] || 0))[0];
        const state = (lenBy.sconstruction || 0) >= (lenBy.sproposed || 0) ? 'construction' : 'proposed';
        // le tracé : coupé au carré de la ville
        const cut = []; chainWays(g.ways.map(x => x.w)).forEach(p => { let cur = null; p.forEach(q => { if (inB(q)) { if (!cur) cut.push(cur = []); cur.push(q); } else cur = null; }); });
        const parts = cut.filter(p => p.length > 1), total = parts.reduce((a, p) => a + lenKm(p.map(([la, lo]) => [lo, la])), 0);
        if (total < TRACK_MIN_KM) continue;
        const ordered = orderParts(parts);
        // les stations futures près de la voie, dans l'ordre ; deux quais d'une même station (même nom, < 350 m) : la plus proche
        const near = [];
        for (const s of stations) { if (!s.fut || !compatible(s.kind, mode) || !inB([s.lat, s.lon])) continue; const a = alongOf(ordered, s.lat, s.lon); if (a.d <= TRACK_NEAR_KM) near.push({s, ...a}); }
        near.sort((a, b) => a.d - b.d);
        const kept = []; near.forEach(n => { if (!kept.some(k => fold(k.s.name) === fold(n.s.name) && km(k.s.lat, k.s.lon, n.s.lat, n.s.lon) < .35)) kept.push(n); });
        const stops = kept.sort((a, b) => a.at - b.at).map(n => n.s.id);
        if (stops.length < 2 && total < 2 * TRACK_MIN_KM) continue;
        const name = String(tagsOf('name')).slice(0, 120), ref = refOfTrack({ref: tagsOf('ref'), line: tagsOf('line'), name});
        // déjà là par sa relation (même nom, ou deux stations en commun, ou la moitié des siennes) : elle prend le tracé, rien de plus
        const fam = familyOf(mode), twin = lines.find(l => FUT_STATES.has(l.state) && familyOf(l.mode) === fam && ((name && fold(l.name) === fold(name)) || (() => { const sh = l.stops.filter(x => stops.includes(x)).length; return sh >= 2 || (sh && sh >= Math.min(l.stops.length, stops.length) / 2); })()));
        const geo = ordered.map(p => simplify(p, 8).map(([la, lo]) => [R5(la), R5(lo)])).filter(p => p.length > 1).slice(0, 80);
        let opened = Math.min(...g.ways.map(x => yearOf(x.w.tags.opening_date || x.w.tags['construction:end_date'] || x.w.tags['proposed:opening_date'])).filter(Boolean));
        const wd = /^Q\d+$/.test(tagsOf('wikidata')) ? tagsOf('wikidata') : /^Q\d+$/.test(tagsOf('line:wikidata')) ? tagsOf('line:wikidata') : '';
        if (!Number.isFinite(opened)) opened = wdLines.get(wd)?.opened || null;
        if (!opened) { const ys = stops.map(x => byId.get(x)?.opened).filter(y => y && y > NOW_Y); opened = ys.length ? Math.min(...ys) : null; }
        if (twin) { if (!twin.geo?.length && geo.length) twin.geo = geo; twin.opened ||= opened; continue; }
        const id = `w${Math.min(...g.ways.map(x => x.w.id))}`;
        const same = lines.find(l => l.ref && ref && fold(l.ref) === fold(ref) && familyOf(l.mode) === fam && l.colour);
        const line = {id, ref, name: name || ref, mode, colour: colour(tagsOf('colour') || tagsOf('color')) || same?.colour || '', network: String(tagsOf('network')).slice(0, 80), opened, closed: null,
            state, wd, osm: `way/${id.slice(1)}`, stops, src: 'voies'};
        if (!line.name) continue;
        if (geo.length) line.geo = geo;
        lines.push(line); added.push(line);
        stops.forEach(sid => { const s = byId.get(sid); if (s && !s.lines.includes(id)) s.lines.push(id); });
    }
    return added;
}
const FUT_STATES = new Set(['construction', 'proposed']);

/** les deux sources réunies : Wikidata complète OpenStreetMap (dates, image), et ajoute ce qu'OSM n'a plus (gares fermées) */
function joinWikidata(stations, W, {box = null} = {}) {
    const byWd = new Map(stations.filter(s => s.wd).map(s => [s.wd, s])), byNode = new Map(stations.filter(s => s.osm.startsWith('node/')).map(s => [Number(s.osm.slice(5)), s]));
    for (const x of W.stations.values()) {
        if (box && (x.lon < box[0] || x.lat < box[1] || x.lon > box[2] || x.lat > box[3])) continue;
        let s = byWd.get(x.wd) || (x.osm && byNode.get(x.osm));
        if (!s) { const f = fold(x.name); s = stations.find(c => !c.wd && fold(c.name) === f && km(c.lat, c.lon, x.lat, x.lon) < .5 && (c.kind === x.kind || (c.kind !== 'tram' && x.kind !== 'tram'))); }
        const fut = x.use || (x.open && x.open > NOW_Y ? 'construction' : '');
        if (!s) {
            s = {id: x.wd, name: x.name, kind: x.kind, lat: R5(x.lat), lon: R5(x.lon), lines: [], opened: null, closed: null, closedState: x.closedClass, wd: x.wd, osm: x.osm ? `node/${x.osm}` : '', img: '', entrances: 0, place: '', src: [], ...(fut ? {fut} : {})};
            stations.push(s);
        } else if (s.fut && x.use) s.fut = x.use;
        s.wd ||= x.wd; s.opened ||= x.open; s.closed ||= x.close; if (x.closedClass) s.closedState = true;
        if (!s.img && x.img) s.img = x.img;
        if (!s.src.includes('wd')) s.src.push('wd');
        x.lines.forEach(l => { if (!s.wdLines) s.wdLines = []; if (!s.wdLines.includes(l)) s.wdLines.push(l); });
    }
    return stations;
}

/* ───────── un pack ───────── */
function finish(stations, images) {
    const used = {}, rows = [];
    for (const s of stations) {
        const closed = s.closed && s.closed <= NOW_Y ? s.closed : null;
        const state = s.fut ? s.fut : s.closedState || closed ? 'closed' : 'open';
        let img = '';
        if (s.img && images[s.img]?.d) { img = s.img; used[img] = images[img]; }
        rows.push([s.id, s.name, s.kind, s.lat, s.lon, s.lines, s.opened || null, closed, state, s.wd || '', s.osm || '', img, s.entrances || 0, s.place || '', s.src]);
    }
    rows.sort((a, b) => a[1].localeCompare(b[1], 'fr'));
    return {rows, images: used};
}
function readSrc(dir) {
    const rd = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (_) { return d; } };
    return {opl: fs.existsSync(path.join(dir, 'osm.opl')) ? fs.readFileSync(path.join(dir, 'osm.opl'), 'utf8') : '', meta: rd('osm-meta.json', {}), wd: rd('wd.json', {}), img: rd('img.json', {})};
}
function boxOf(v) { const dl = v.r / 111, dw = v.r / (111 * Math.cos(Math.abs(v.lat) * Math.PI / 180)); return [v.lon - dw, v.lat - dl, v.lon + dw, v.lat + dl]; }

function buildVille(conf, src) {
    const osm = parseOpl(src.opl), box = boxOf(conf);
    const {rows: st0, entrances} = osmStations(osm);
    const st = st0.filter(s => s.lon >= box[0] && s.lon <= box[2] && s.lat >= box[1] && s.lat <= box[3]);
    const lines = osmLines(osm, st, box);
    // une gare de grande ligne sans métro ni tram dans une ville : gardée (correspondances), mais seulement si une ligne la touche ou si Wikidata la connaît
    const W = wdStations(src.wd);
    joinWikidata(st, W, {box});
    const wdLine = W.lines;
    // 🚧 les lignes futures qui ne sont que des voies (après Wikidata : ses stations futures y prennent place aussi)
    trackLines(osm, st, lines, box, wdLine);
    const lineMode = new Map(lines.map(l => [l.id, l.mode]));
    st.forEach(s => { if (s.fut && s.kind === 'gare' && s.lines.length && s.lines.every(x => ['subway', 'light_rail', 'monorail'].includes(lineMode.get(x)))) s.kind = 'metro'; });
    lines.forEach(l => { const w = l.wd && wdLine.get(l.wd); if (w) { l.opened ||= w.opened; l.closed ||= w.closed; } if (l.state === 'open' && l.opened > NOW_Y) l.state = 'construction'; });
    // les sorties de métro : comptées pour la station la plus proche (400 m)
    // et gardées une à une (exits[id de station] : [lat, lon, numéro, nom, fauteuil y|n|l|'', escalier|esc|lift|'', 1 = sortie seulement, osm])
    const exits = {};
    entrances.forEach(e => { const p = e.pt; let best = null, bd = .4; st.forEach(s => { if (s.kind !== 'metro' && s.kind !== 'gare' && s.kind !== 'lrt') return; const d = km(s.lat, s.lon, p[0], p[1]); if (d < bd) { bd = d; best = s; } }); if (!best) return; best.entrances++;
        (exits[best.id] ||= []).push(exitRow(e)); });
    // une station : ouverte avant sa première ligne ? non : sa date, sinon la plus ancienne de ses lignes (dite « au plus tard »)
    const keep = st.filter(s => s.kind !== 'gare' && s.kind !== 'halte' || s.lines.length || s.src.includes('wd'));
    const {rows: all, images} = finish(keep, src.img);
    // 🚧 en travaux, en projet : à part (fut), pour que les versions d'avant de l'app ne les prennent pas pour des lignes ouvertes
    const isF = x => x === 'construction' || x === 'proposed', rows = all.filter(r => !isF(r[8])), futRows = all.filter(r => isF(r[8]));
    const open = lines.filter(l => !isF(l.state)), futLines = lines.filter(l => isF(l.state));
    const kept = new Set(all.map(r => r[0])); Object.keys(exits).forEach(k => { if (!kept.has(k)) delete exits[k]; else exits[k].sort((a, b) => num0(a[2]) - num0(b[2]) || String(a[2]).localeCompare(String(b[2]), 'fr')).splice(40); });
    const modes = [...new Set(open.map(l => l.mode))];
    return {v: 1, kind: 'ville', p: conf.p, c: conf.c, n: conf.n, center: [conf.lat, conf.lon], r: conf.r, modes, lines: open, fields: FIELDS, rows, old: oldTrams(osm.ways), images, exits,
        ...(futLines.length || futRows.length ? {fut: {lines: futLines, rows: futRows}} : {})};
}
function buildPays(conf, src) {
    const osm = parseOpl(src.opl);
    const {rows: st} = osmStations(osm);
    const W = wdStations(src.wd);
    joinWikidata(st, W);
    st.forEach(s => { s.lines = (s.wdLines || []).slice(0, 12); });
    const lineIds = new Set(st.flatMap(s => s.lines));
    const lines = [...W.lines.values()].filter(l => lineIds.has(l.id) && !/^Q\d+$/.test(l.name)).map(l => ({id: l.id, ref: '', name: l.name, mode: 'train', colour: '', network: '', opened: l.opened, closed: l.closed, state: l.closed && l.closed <= NOW_Y ? 'closed' : 'open', wd: l.id, osm: '', stops: []}));
    const keepLines = new Set(lines.map(l => l.id)); st.forEach(s => { s.lines = s.lines.filter(l => keepLines.has(l)); });
    const systems = wdSystems(src.wd);
    const {rows: all, images} = finish(st, src.img);
    const isF = x => x === 'construction' || x === 'proposed', rows = all.filter(r => !isF(r[8])), futRows = all.filter(r => isF(r[8])); // 🚧 gares futures : à part
    systems.forEach(s => { if (s.img && src.img[s.img]?.d) images[s.img] = src.img[s.img]; else s.img = ''; });
    return {v: 1, kind: 'pays', c: conf.c, n: conf.n, modes: ['train'], lines, fields: FIELDS, rows, old: oldTrams(osm.ways), systems, images, ...(futRows.length ? {fut: {lines: [], rows: futRows}} : {})};
}

/* ───────── sommaire et index ───────── */
const readJ = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (_) { return d; } };
const packOf = (kind, id, cc) => (kind === 'ville' ? `tu-metro_${String(cc).toLowerCase()}_${id}` : `tu-gares_${String(id).toLowerCase()}`);
const ID_RE = /^tu-[a-z]+(_[a-z]{2,8}){0,2}$/;
function indexFrom(cat, old = {}) {
    const ov = new Map((old.villes || []).map(e => [e.p, e])), op = new Map((old.pays || []).map(e => [e.c, e]));
    return {v: 1, _: 'Index des packs « 🚇 Métros, trams et gares du monde » (lot U), refait par scripts/metros-monde/build.js ; size = poids du pack en octets (0 : pas encore fabriqué) ; k = continent, m = métro/tram (Wikidata), ns = le nom dans les autres langues.',
        release: 'telech-u-metros', liens: cat.liensSeulement || [],
        villes: cat.villes.map(v => ({p: v.p, c: v.c, n: v.n, ...(v.ns && Object.keys(v.ns).length ? {ns: v.ns} : {}), k: v.k || '', m: Array.isArray(v.m) ? v.m : [], pack: packOf('ville', v.p, v.c), lat: v.lat, lon: v.lon, r: v.r, size: 0, stations: 0, lines: 0, old: 0, modes: [], built: '', ...(ov.get(v.p) ? pick(ov.get(v.p)) : {})})),
        pays: cat.pays.map(p => ({c: p.c, n: p.n, pack: packOf('pays', p.c), size: 0, stations: 0, lines: 0, old: 0, systems: 0, built: '', ...(op.get(p.c) ? pick(op.get(p.c)) : {})}))};
}
/** l'index écrit une entrée par ligne (des centaines de villes : petit, et les différences restent lisibles) */
function indexText(ix) {
    const list = a => `[\n${a.map(e => '  ' + JSON.stringify(e)).join(',\n')}\n ]`;
    return `{\n${Object.entries(ix).map(([k, v]) => ` ${JSON.stringify(k)}: ${k === 'villes' || k === 'pays' ? list(v) : JSON.stringify(v)}`).join(',\n')}\n}\n`;
}
const pick = e => Object.fromEntries(Object.entries(e).filter(([k]) => ['size', 'stations', 'lines', 'old', 'systems', 'modes', 'built', 'images'].includes(k)));

function writePack(pack, outDir, meta) {
    const body = {...pack, pack: pack.kind === 'ville' ? packOf('ville', pack.p, pack.c) : packOf('pays', pack.c), built: meta.built, osmDate: meta.osmDate || '', source: 'OpenStreetMap (extrait Geofabrik) ; Wikidata ; Wikimedia Commons',
        licence: LICENCE, attribution: ATTR, urls: {osm: 'https://www.openstreetmap.org/copyright', wd: 'https://www.wikidata.org/wiki/Wikidata:Licensing', commons: 'https://commons.wikimedia.org/wiki/Commons:Licensing', extract: meta.extract || ''}};
    if (!ID_RE.test(body.pack)) throw new Error('nom de pack refusé : ' + body.pack);
    // l'ordre des clés : petit en-tête, puis les lignes (gp_check_pack cherche « "rows" »)
    const gz = zlib.gzipSync(Buffer.from(JSON.stringify(body)), {level: 9, mtime: 0});
    const name = `${body.pack}.json.gz`;
    fs.writeFileSync(path.join(outDir, name), gz);
    return {id: body.pack, name, size: gz.length, sha256: crypto.createHash('sha256').update(gz).digest('hex'), rows: body.rows.length, body};
}

function main() {
    const [kind, id, a, b] = process.argv.slice(2);
    const cat = readJ(process.env.LCNDA_METROS_CATALOGUE || path.join(__dirname, 'villes.json'), null); if (!cat) throw new Error('catalogue illisible');
    if (kind === 'index') { const out = id; fs.mkdirSync(out, {recursive: true}); const f = path.join(out, 'metros-monde.json'); fs.writeFileSync(f, indexText(indexFrom(cat, readJ(f, {})))); console.log('index : ' + f); return; }
    if (!['ville', 'pays'].includes(kind) || !id || !a || !b) { console.error('usage : build.js ville <p> | pays <CC> <sources> <sortie> ; build.js index <sortie>'); process.exit(2); }
    const conf = kind === 'ville' ? cat.villes.find(v => v.p === id) : cat.pays.find(p => p.c === id);
    if (!conf) throw new Error('inconnu dans le catalogue : ' + id);
    const src = readSrc(path.join(a, `${kind}-${id}`));
    if (!src.opl) throw new Error('pas de osm.opl : lancer sources.sh d’abord');
    const pack = kind === 'ville' ? buildVille(conf, src) : buildPays(conf, src);
    if (!pack.rows.length) throw new Error('aucune station trouvée : pack pas fabriqué');
    fs.mkdirSync(b, {recursive: true});
    const built = (process.env.LCNDA_METROS_DATE || new Date().toISOString()).slice(0, 10);
    const w = writePack(pack, b, {built, osmDate: src.meta.date || '', extract: src.meta.url || ''});
    // le sommaire de la version GitHub (les autres packs gardés)
    const mf = path.join(b, 'telech-u-manifest.json'), m = readJ(mf, {version: '', packs: {}});
    m.version = built; m.packs = m.packs || {};
    m.packs[w.id] = {name: w.name, size: w.size, sha256: w.sha256, built, rows: w.rows, licence: LICENCE, source: 'OpenStreetMap (Geofabrik) + Wikidata + Wikimedia Commons', osm: src.meta.date || '', pv: PACK_V};
    fs.writeFileSync(mf, JSON.stringify(m, null, 1) + '\n');
    // l'index livré avec l'app
    const xf = path.join(b, 'metros-monde.json'), ix = indexFrom(cat, readJ(xf, {}));
    const e = kind === 'ville' ? ix.villes.find(x => x.p === id) : ix.pays.find(x => x.c === id);
    Object.assign(e, {size: w.size, stations: w.rows, lines: pack.lines.length, old: pack.old.length, built, images: Object.keys(pack.images).length}, kind === 'ville' ? {modes: pack.modes} : {systems: pack.systems.length});
    fs.writeFileSync(xf, indexText(ix));
    // le morceau de ce pack (plan.js fusion : le dernier travail réunit les sommaires et l'index de tous les lots, sans course)
    fs.mkdirSync(path.join(b, 'parts'), {recursive: true});
    fs.writeFileSync(path.join(b, 'parts', w.id + '.json'), JSON.stringify({id: w.id, kind, key: kind === 'ville' ? id : conf.c, manifest: m.packs[w.id], index: pick(e)}) + '\n');
    console.log(`${w.id} : ${w.rows} stations, ${pack.lines.length} lignes, ${pack.old.length} anciennes voies de tram${kind === 'pays' ? `, ${pack.systems.length} réseaux de tram` : ''}, ${Object.keys(pack.images).length} images, ${(w.size / 1e6).toFixed(2)} Mo`);
}

module.exports = {parseOpl, yearOf, fold, stationKind, osmStations, osmLines, trackLines, trackOf, refOfTrack, oldTrams, wdStations, wdSystems, joinWikidata, buildVille, buildPays, indexFrom, indexText, pick, readJ, packOf, FIELDS, colour, PACK_V, LICENCE};
if (require.main === module) { try { main(); } catch (e) { console.error(e.stack || e); process.exit(1); } }
