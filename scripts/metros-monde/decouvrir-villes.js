#!/usr/bin/env node
'use strict';
/**
 * 🚇 Métros, trams et gares du monde : refait la liste des VILLES (scripts/metros-monde/villes.json → « villes » et « extraits »)
 * à partir de Wikidata (CC0), puis choisit pour chacune le plus petit extrait OpenStreetMap de Geofabrik qui contient son cercle.
 *   node scripts/metros-monde/decouvrir-villes.js [--geofabrik <index-v1.json | URL>] [--wikidata <réponses.json>] [--sec] [--sortie <villes.json>]
 *     --geofabrik : l'index des extraits (par défaut https://download.geofabrik.de/index-v1.json, avec ses polygones) ;
 *     --wikidata  : les réponses déjà obtenues (essai sans réseau, tests/test-metros.js) ; sinon le service officiel de requêtes ;
 *     --sec       : ne rien écrire, seulement dire ce qui changerait ;
 *     --extraits  : sans Wikidata : seulement l'extrait de chaque ville et de chaque pays refait d'après l'index du jour (l'atelier le
 *                   fait à chaque lancement : un extrait renommé ou déplacé chez Geofabrik est suivi sans rien écrire à la main).
 * Ce qui est pris : les réseaux EN SERVICE (pas de date de fermeture P576/P3999/P730 ; état P5817 « en service », « en service
 * partiel », « en reconstruction », « fermé pour un temps », ou pas d'état) dont la nature (P31) est une de METRO ou TRAM ci-dessous ;
 * leur lieu (P131 : la ville dont le nom est dans celui du réseau, sinon la plus peuplée), sa position (P625), sa population (P1082),
 * son pays (P17 → P297), ses noms dans les 8 langues de l'app. Les réseaux fermés ne font pas de ville (les packs pays gardent les
 * réseaux de tram d'autrefois). Une ville à moins de la moitié du rayon d'une plus grande du même pays s'y ajoute.
 * Stable : les villes déjà au catalogue gardent leur nom court (p), leur nom et leur centre (les packs installés en dépendent) ;
 * une ville que Wikidata ne donne plus reste au catalogue. Un nouveau nom court : 2 à 8 lettres a-z, unique, jamais réutilisé.
 * Requêtes polies : peu de requêtes (3 ou 4), une à la fois, User-Agent descriptif, reprise après 429/5xx.
 */
const fs = require('node:fs');
const path = require('node:path');

const UA = 'LCNDA-metros-monde/1.0 (+https://github.com/victorbaissait/lcnda; genealogy app, city list of metro and tram systems)';
const SPARQL = 'https://query.wikidata.org/sparql';
const GEOFABRIK = 'https://download.geofabrik.de/index-v1.json';
const LANGS = ['fr', 'en', 'es', 'de', 'it', 'pt', 'pl', 'nl'];
// natures Wikidata (P31) : métro (rapid transit et ses sous-classes utiles) ; tram (réseau de tramway, tram-train, métro léger, Stadtbahn)
const METRO = ['Q5503', 'Q207842', 'Q25615850', 'Q113455515', 'Q115755619'];
const TRAM = ['Q12162186', 'Q844054', 'Q2393012', 'Q11480750', 'Q30749148', 'Q1268865', 'Q2140646', 'Q1425942'];
const IN_USE = new Set(['Q55654238', 'Q109551035', 'Q63187954', 'Q55653430']); // en service, partiel, en reconstruction, fermé pour un temps
const THIS_YEAR = new Date().getUTCFullYear();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const qid = v => String(v?.value || '').replace(/^https?:\/\/www\.wikidata\.org\/entity\//, '');

/* ───────── continents (par pays ; la Russie et la Turquie selon la longitude) ───────── */
const CONT = {
    eu: 'AD AL AT AX BA BE BG BY CH CY CZ DE DK EE ES FI FO FR GB GG GI GR HR HU IE IM IS IT JE LI LT LU LV MC MD ME MK MT NL NO PL PT RO RS SE SI SK SM UA VA XK',
    as: 'AE AF AM AZ BD BH BN BT CN GE HK ID IL IN IQ IR JO JP KG KH KP KR KW KZ LA LB LK MM MN MO MV MY NP OM PH PK PS QA SA SG SY TH TJ TL TM TW UZ VN YE',
    af: 'AO BF BI BJ BW CD CF CG CI CM CV DJ DZ EG EH ER ET GA GH GM GN GQ GW KE KM LR LS LY MA MG ML MR MU MW MZ NA NE NG RE RW SC SD SL SN SO SS ST SZ TD TG TN TZ UG YT ZA ZM ZW',
    na: 'AG AI AW BB BL BM BQ BS BZ CA CR CU CW DM DO GD GL GP GT HN HT JM KN KY LC MF MQ MS MX NI PA PM PR SV SX TC TT US VC VG VI',
    sa: 'AR BO BR CL CO EC FK GF GY PE PY SR UY VE',
    oc: 'AS AU CK FJ FM GU KI MH MP NC NF NR NU NZ PF PG PN PW SB TK TO TV VU WF WS',
};
const CC2K = Object.fromEntries(Object.entries(CONT).flatMap(([k, l]) => l.split(' ').map(c => [c, k])));
const continentOf = (cc, lon) => (cc === 'RU' ? (lon < 60 ? 'eu' : 'as') : cc === 'TR' ? (lon < 29.1 ? 'eu' : 'as') : CC2K[cc] || '');

/* ───────── géométrie ───────── */
const km = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
/** 16 points sur le cercle (et le centre) : [lon, lat] */
function circle(lat, lon, r, n = 16) {
    const pts = [[lon, lat]], dl = r / 111, dw = r / (111 * Math.max(0.05, Math.cos(lat * Math.PI / 180)));
    for (let i = 0; i < n; i++) { const a = 2 * Math.PI * i / n; pts.push([lon + dw * Math.cos(a), lat + dl * Math.sin(a)]); }
    return pts;
}
function inRing(pt, ring) {
    let ins = false; const [x, y] = pt;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) ins = !ins; }
    return ins;
}
function inGeom(pt, g) {
    if (!g) return false;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    return polys.some(p => inRing(pt, p[0]) && !p.slice(1).some(h => inRing(pt, h)));
}
/** aire approchée (km²) d'une géométrie : pour classer les extraits quand leur poids n'est pas connu */
function areaOf(g) {
    const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : [];
    let s = 0;
    for (const p of polys) p.forEach((ring, k) => { let a = 0; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [x1, y1] = ring[j], [x2, y2] = ring[i]; a += (x1 * 111.32 * Math.cos(((y1 + y2) / 2) * Math.PI / 180)) * (y2 * 110.57) - (x2 * 111.32 * Math.cos(((y1 + y2) / 2) * Math.PI / 180)) * (y1 * 110.57); } s += (k ? -1 : 1) * Math.abs(a / 2); });
    return s;
}
function bbox(g) {
    const polys = g?.type === 'Polygon' ? [g.coordinates] : g?.type === 'MultiPolygon' ? g.coordinates : []; const b = [180, 90, -180, -90];
    for (const p of polys) for (const [x, y] of p[0]) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
    return b;
}

/* ───────── les extraits de Geofabrik ───────── */
/** « europe/france/ile-de-france/ile-de-france » → « europe/france/ile-de-france » : la copie de l'index livrée avec pyrosm
 *  (servie quand Geofabrik refuse la connexion) répète le dernier nom ; Geofabrik n'a aucun chemin ainsi fait */
const onePath = p => String(p || '').replace(/(^|\/)([a-z0-9-]+)\/\2$/, '$1$2');
/** index-v1.json → [{path, id, bytes, area, geometry, box}] ; le chemin vient de la chaîne des parents (europe/france/ile-de-france) */
function extractsOf(gj) {
    const byId = new Map((gj?.features || []).map(f => [f.properties?.id, f]));
    const pathOf = (id, seen = new Set()) => { const f = byId.get(id); if (!f || seen.has(id)) return ''; seen.add(id); const last = String(id).split('/').pop(), par = f.properties.parent; return par && byId.has(par) ? `${pathOf(par, seen)}/${last}` : last; };
    return (gj?.features || []).filter(f => f.geometry && f.properties?.id).map(f => {
        let p = pathOf(f.properties.id); const u = String(f.properties.urls?.pbf || f.properties.pbf || '');
        const m = u.match(/^https:\/\/download\.geofabrik\.de\/(.+)-latest\.osm\.pbf$/); if (m && m[1].split('/').pop() === p.split('/').pop() && f.properties.urls) p = m[1];
        p = onePath(p);
        return {path: p, id: f.properties.id, bytes: Number(f.properties.bytes) || 0, area: areaOf(f.geometry), geometry: f.geometry, box: bbox(f.geometry)};
    }).filter(e => /^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(e.path));
}
/** le plus petit extrait qui contient tout le cercle (sinon : le centre et au moins 12 points sur 16, s'il est bien plus petit) */
function pickExtract(ext, lat, lon, r) {
    const pts = circle(lat, lon, r), weight = e => e.bytes || e.area * 2e4; // ≈ 20 ko par km² quand le poids n'est pas connu
    const cand = ext.filter(e => lon >= e.box[0] && lon <= e.box[2] && lat >= e.box[1] && lat <= e.box[3] && inGeom(pts[0], e.geometry))
        .map(e => ({e, n: pts.slice(1).filter(p => inGeom(p, e.geometry)).length})).sort((a, b) => weight(a.e) - weight(b.e));
    if (!cand.length) return null;
    // jamais plus de 4 fois le poids du plus petit extrait qui contient le centre : parmi ceux-là, celui qui contient le plus du cercle
    const cap = weight(cand[0].e) * 4, best = cand.filter(c => weight(c.e) <= cap).reduce((a, c) => (c.n > a.n ? c : a));
    return {path: best.e.path, bytes: best.e.bytes, whole: best.n === 16};
}

/* ───────── Wikidata ───────── */
let gap = 2000; // pause après chaque requête ; une minute dès que le service dit 429 (« 1 requête par minute » pendant ses pannes)
async function sparql(q, tries = 6) {
    for (let i = 0; ; i++) {
        let r;
        try { r = await fetch(SPARQL, {method: 'POST', headers: {'User-Agent': UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded'}, body: 'query=' + encodeURIComponent(q)}); }
        catch (e) { if (i >= tries) throw e; await sleep(10000 * (i + 1)); continue; }
        if (r.ok) { try { const j = await r.json(); await sleep(gap); return j; } catch (e) { if (i >= tries) throw e; await sleep(10000 * (i + 1)); continue; } }
        if (r.status === 429) { if (gap < 61000) console.error('Wikidata : une requête par minute (429)'); gap = 61000; }
        if ((r.status === 429 || r.status >= 500) && i < tries) { await sleep(Math.max((Number(r.headers.get('retry-after')) || 0) * 1000, r.status === 429 ? 61000 : 15000 * (i + 1))); continue; }
        throw new Error(`Wikidata HTTP ${r.status}`);
    }
}
const qSystems = () => `SELECT ?s ?sLabel ?t ?loc ?coord ?end ?state ?open WHERE { VALUES ?t { ${[...METRO, ...TRAM].map(x => 'wd:' + x).join(' ')} } ?s wdt:P31 ?t .
  OPTIONAL { ?s wdt:P131 ?loc } OPTIONAL { ?s wdt:P625 ?coord } OPTIONAL { ?s wdt:P576|wdt:P3999|wdt:P730 ?end } OPTIONAL { ?s wdt:P5817 ?state } OPTIONAL { ?s wdt:P1619 ?open }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "en,fr,mul". } }`;
const qPlaces = ids => `SELECT ?p ?coord ?pop ?cc ${LANGS.map(l => `?l_${l}`).join(' ')} ?l_mul WHERE { VALUES ?p { ${ids.map(x => 'wd:' + x).join(' ')} }
  OPTIONAL { ?p wdt:P625 ?coord } OPTIONAL { ?p wdt:P1082 ?pop } OPTIONAL { ?p wdt:P17/(wdt:P17|wdt:P361)?/wdt:P297 ?cc . }
  ${[...LANGS, 'mul'].map(l => `OPTIONAL { ?p rdfs:label ?l_${l} . FILTER(LANG(?l_${l}) = "${l}") }`).join(' ')} }`;
/** la nature des lieux (P31, en anglais) : une ville, ou une région trop grande pour être « la ville » du réseau */
const qClasses = ids => `SELECT ?p ?tl WHERE { VALUES ?p { ${ids.map(x => 'wd:' + x).join(' ')} } ?p wdt:P31 ?t . ?t rdfs:label ?tl . FILTER(LANG(?tl) = "en") }`;
/** le lieu peuplé le plus grand à moins de 20 km de la position du réseau (quand son lieu P131 est une région, ou manque) */
/** le lieu peuplé qui porte le nom du réseau sans ses mots de mode (« Edmonton Light Rail Transit » → Edmonton), dans le pays */
const MODE_WORDS = /\b(light rail( transit)?|metro(rail)?|subway|underground|u-bahn|s-bahn|stadtbahn|tram(way)?s?|streetcar|trolley|lrt|mrt|rapid transit|transit|system|network|line|rail|monorail|in|the|of|de|du|la|le)\b/gi;
const bareName = l => String(l || '').replace(MODE_WORDS, ' ').replace(/[^\p{L}\p{M}' .-]/gu, ' ').replace(/\s+/g, ' ').trim();
/** les noms à essayer pour un réseau, du plus long au plus court : son nom sans les mots de mode, puis les premiers mots de son nom
 *  (« Vienna Pre-metro » → Vienna ; « The Hague semi-metro » → The Hague ; « Huai'an Modern Tram » → Huai'an Modern, Huai'an) */
const nameTries = label => {
    const w = String(label || '').replace(/[,()/]/g, ' ').split(/\s+/).map(x => x.replace(/-.*$/, '')).filter(Boolean), out = [];
    const bare = bareName(label); if (bare.length > 2 && !/-$/.test(bare)) out.push(bare);
    for (let k = Math.min(3, w.length - 1); k >= 1; k--) { const n = w.slice(0, k).join(' '); if (n.length > 2 && !/^(the|la|le|les|el|il|de|der|die|das|new|great|greater)$/i.test(n)) out.push(n); }
    return [...new Set(out)];
};
const qByName = names => `SELECT ?p ?name WHERE { VALUES ?name { ${names.map(n => JSON.stringify(n) + '@en').join(' ')} } ?p rdfs:label ?name . }`;
/** les réseaux restés sans ville : leurs années (P1619, P571), état, pays (P17), lieux servis (P931), lieu (P276), et la chaîne P131 vers le haut */
const qRescue = ids => `SELECT ?sys ?k ?p ?y ?state ?cc WHERE { VALUES ?sys { ${ids.map(x => 'wd:' + x).join(' ')} }
  { ?sys wdt:P1619|wdt:P571 ?y . BIND("y" AS ?k) } UNION { ?sys wdt:P5817 ?state . BIND("state" AS ?k) } UNION { ?sys wdt:P17/(wdt:P17|wdt:P361)?/wdt:P297 ?cc . BIND("cc" AS ?k) }
  UNION { ?sys wdt:P931 ?p . BIND("serves" AS ?k) } UNION { ?sys wdt:P276 ?p . BIND("loc" AS ?k) } UNION { ?sys wdt:P131/wdt:P131* ?p . BIND("up" AS ?k) } }`;
/** le centre de leurs stations (P16 réseau, P361 partie de, P1192 desservi par, P81 ligne ; ou les stations de leurs lignes) */
const qStations = ids => `SELECT ?sys (COUNT(DISTINCT ?st) AS ?n) (AVG(?lat) AS ?la) (AVG(?lon) AS ?lo) WHERE { VALUES ?sys { ${ids.map(x => 'wd:' + x).join(' ')} }
  { ?st wdt:P16|wdt:P361|wdt:P1192|wdt:P81 ?sys . } UNION { ?line wdt:P361|wdt:P16 ?sys . ?st wdt:P81 ?line . }
  ?st p:P625/psv:P625 ?v . ?v wikibase:geoLatitude ?lat ; wikibase:geoLongitude ?lon . } GROUP BY ?sys`;
const qNear = pt => `SELECT ?p ?pop ?tl WHERE { SERVICE wikibase:around { ?p wdt:P625 ?c . bd:serviceParam wikibase:center "Point(${pt.lon} ${pt.lat})"^^geo:wktLiteral . bd:serviceParam wikibase:radius "20" . }
  ?p wdt:P1082 ?pop . FILTER(?pop > 20000) ?p wdt:P31 ?t . ?t rdfs:label ?tl . FILTER(LANG(?tl) = "en") } ORDER BY DESC(?pop) LIMIT 40`;
const CITY_RE = /\b(city|town|municipality|commune|comune|capital|metropolis|megacity|settlement|village|borough|gemeinde|urban district|district with city status)\b/i;
const REGION_RE = /\b(state|province|county|region|department|prefecture|oblast|krai|territory|governorate|regional unit|metropolitan area|federal subject|canton|voivodeship|rural district|country|island|agglomeration|conurbation|division|district of (india|germany|austria|taiwan))\b/i;
const PROPER_RE = /^(big city|city|town|million city|capital city|national capital|metropolis|megacity)$/i;
/** pour classer : une vraie ville passe avant la commune ou le district qui la contient (Sofia avant « Stolichna obshtina ») */
const rank = p => p.pop * ([...(p.cls || [])].some(c => PROPER_RE.test(c)) ? 1.5 : 1);
/** une ville (et pas une région) d'après les natures de Wikidata */
const isCity = cls => { const c = [...(cls || [])]; return !c.length || c.some(x => CITY_RE.test(x)) || !c.some(x => REGION_RE.test(x)); };

const OLD_CC = new Set(['SU', 'YU', 'CS', 'DD', 'SUHH', 'AN']);
const pointOf = s => { const m = String(s || '').match(/Point\(([-\d.eE]+) ([-\d.eE]+)\)/); return m ? {lon: Number(m[1]), lat: Number(m[2])} : null; };
/** les réponses → les réseaux en service : {id, label, modes:Set, locs:[qid], coord} */
function systemsOf(rows) {
    const m = new Map();
    for (const b of rows) {
        const id = qid(b.s); let e = m.get(id);
        if (!e) m.set(id, e = {id, label: b.sLabel?.value || '', modes: new Set(), locs: new Set(), coord: null, end: false, states: new Set(), open: 0});
        const t = qid(b.t); if (METRO.includes(t)) e.modes.add('metro'); if (TRAM.includes(t)) e.modes.add('tram');
        if (b.loc) e.locs.add(qid(b.loc)); if (b.coord && !e.coord) e.coord = pointOf(b.coord.value); if (b.end) e.end = true; if (b.state) e.states.add(qid(b.state));
        if (b.open) { const y = Number(String(b.open.value).slice(0, 4)); if (y) e.open = Math.max(e.open, y); }
    }
    return [...m.values()].filter(e => !e.end && (!e.states.size || [...e.states].some(s => IN_USE.has(s))) && !(e.open > THIS_YEAR))
        .map(e => ({...e, locs: [...e.locs].filter(x => /^Q\d+$/.test(x))}));
}
function placesOf(rows) {
    const m = new Map();
    for (const b of rows) {
        const id = qid(b.p); let e = m.get(id); if (!e) m.set(id, e = {id, pt: null, pop: 0, cc: '', names: {}, cls: new Set()});
        if (b.tl) { e.cls.add(b.tl.value); continue; }
        if (b.coord && !e.pt) e.pt = pointOf(b.coord.value); if (b.pop) e.pop = Math.max(e.pop, Number(b.pop.value) || 0); if (b.cc && (!e.cc || OLD_CC.has(e.cc))) e.cc = b.cc.value.toUpperCase();
        for (const l of [...LANGS, 'mul']) if (b['l_' + l] && !e.names[l]) e.names[l] = b['l_' + l].value;
    }
    return m;
}


/**
 * les réseaux encore sans ville, par ordre : leur position (P625, déjà essayée), le centre de leurs stations → la ville la plus
 * peuplée à moins de 20 km ; la chaîne P131 vers le haut (un quartier → sa ville) ; les lieux servis (P931) ou le lieu (P276) ;
 * le nom du réseau sans ses mots de mode, dans son pays. Un réseau sans état (P5817) ouvert avant 1950 est pris pour un réseau
 * d'autrefois (pas une ville). → {near: {réseau: lieu}, cover: {réseau: [lat, lon]}, why: {réseau: raison}, places: [lignes]}
 */
async function rescue(systems, places, near, ask = sparql) {
    const pl0 = placesOf(places), left = systems.filter(s => !placeOfSystem(s, pl0, near));
    const out = {near: {}, cover: {}, why: {}, places: []};
    if (!left.length) return out;
    const ids = left.map(s => s.id), info = new Map(ids.map(id => [id, {y: [], state: [], cc: '', serves: [], loc: [], up: []}]));
    for (let i = 0; i < ids.length; i += 200) for (const b of (await ask(qRescue(ids.slice(i, i + 200)))).results.bindings) {
        const e = info.get(qid(b.sys)); if (!e) continue; const k = b.k.value;
        if (k === 'y') { const y = Number(String(b.y.value).slice(0, 4)); if (y) e.y.push(y); } else if (k === 'state') e.state.push(qid(b.state)); else if (k === 'cc') e.cc = e.cc || b.cc.value.toUpperCase(); else e[k].push(qid(b.p));
    }
    const cen = new Map();
    for (let i = 0; i < ids.length; i += 200) for (const b of (await ask(qStations(ids.slice(i, i + 200)))).results.bindings) { const n = Number(b.n.value) || 0; if (n >= 2) cen.set(qid(b.sys), {lat: Number(b.la.value), lon: Number(b.lo.value), n}); }
    const pids = [...new Set([...info.values()].flatMap(e => [...e.serves, ...e.loc, ...e.up]))].filter(q => !pl0.has(q)), extra = [];
    for (let i = 0; i < pids.length; i += 300) { extra.push(...(await ask(qPlaces(pids.slice(i, i + 300)))).results.bindings); extra.push(...(await ask(qClasses(pids.slice(i, i + 300)))).results.bindings); }
    let pl = placesOf([...places, ...extra]);
    const cityish = p => p && p.pt && p.cc && p.pop && [...p.cls].some(c => CITY_RE.test(c)) && isCity(p.cls);
    // sans stations, une « ville-préfecture » chinoise (grande comme un département) ne dit pas où est le réseau : Wuyi → Nanping, à 120 km
    const local = p => cityish(p) && ![...p.cls].some(c => /^prefecture-level city( of china)?$/i.test(c));
    const byName = [];
    for (const s of left) {
        const e = info.get(s.id), first = e.y.length ? Math.min(...e.y) : 0;
        if (!e.state.length && first && first < 1950) { out.why[s.id] = `réseau d'autrefois ? (ouvert en ${first}, pas d'état P5817)`; continue; }
        const c = cen.get(s.id);
        if (c) {
            const by = new Map(); for (const b of (await ask(qNear(c))).results.bindings) { const q = qid(b.p); if (!by.has(q)) by.set(q, {pop: Number(b.pop.value) || 0, cls: new Set()}); by.get(q).cls.add(b.tl.value); }
            const best = [...by.entries()].filter(([, v]) => [...v.cls].some(x => CITY_RE.test(x))).sort((a, b) => b[1].pop - a[1].pop)[0];
            if (best) { out.near[s.id] = best[0]; out.cover[s.id] = [Math.round(c.lat * 1e4) / 1e4, Math.round(c.lon * 1e4) / 1e4]; continue; }
        }
        // sans stations, il faut un réseau d'aujourd'hui (un état P5817, ou ouvert depuis 1950) : « Trams in A Coruña » (fermé en 1962,
        // sans date de fin dans Wikidata) n'est pas une ville à trams
        const current = e.state.length || first >= 1950;
        // un quartier → sa ville : la plus petite ville (en population) de la chaîne P131
        const up = current && e.up.map(q => pl.get(q)).filter(local).sort((a, b) => a.pop - b.pop)[0];
        if (up) { out.near[s.id] = up.id; continue; }
        const served = current && [...e.serves, ...e.loc].map(q => pl.get(q)).filter(local).sort((a, b) => b.pop - a.pop)[0];
        if (served) { out.near[s.id] = served.id; continue; }
        const cc = e.cc || s.locs.map(q => pl.get(q)?.cc).find(Boolean), bare = nameTries(s.label);
        if (cc && bare.length && current && !/^Q\d+$/.test(s.label)) byName.push({s, cc, bare});
        else out.why[s.id] = c ? 'aucune ville de plus de 20 000 habitants à moins de 20 km de ses stations' : !cc || !bare.length || /^Q\d+$/.test(s.label) ? 'ni position, ni stations, ni ville dans Wikidata' : 'ni position, ni stations, ni lieu ; ni état ni date d’ouverture (réseau d’autrefois ?)';
    }
    if (byName.length) {
        const named = new Map();
        const allNames = [...new Set(byName.flatMap(y => y.bare))];
        for (let i = 0; i < allNames.length; i += 150) for (const b of (await ask(qByName(allNames.slice(i, i + 150)))).results.bindings) { const n = b.name.value; if (!named.has(n)) named.set(n, new Set()); named.get(n).add(qid(b.p)); }
        const nids = [...new Set([...named.values()].flatMap(v => [...v]))].filter(q => !pl.has(q));
        for (let i = 0; i < nids.length; i += 300) { extra.push(...(await ask(qPlaces(nids.slice(i, i + 300)))).results.bindings); extra.push(...(await ask(qClasses(nids.slice(i, i + 300)))).results.bindings); }
        pl = placesOf([...places, ...extra]);
        for (const {s, cc, bare} of byName) {
            // le nom le plus long qui est une ville du pays (« The Hague semi-metro » → The Hague, pas Hague) ; à égalité la plus peuplée
            let best = null;
            for (const n of bare) { best = [...(named.get(n) || [])].map(q => pl.get(q)).filter(p => cityish(p) && p.cc === cc).sort((a, b) => b.pop - a.pop)[0]; if (best) break; }
            if (best) out.near[s.id] = best.id; else out.why[s.id] = `aucune ville du pays (${cc}) nommée ${bare.slice(0, 3).map(n => `« ${n} »`).join(', ')} dans Wikidata`;
        }
    }
    // les villes trouvées autour des stations : leurs noms, position, pays et nature
    const fetchIds = [...new Set(Object.values(out.near))].filter(q => !pl.has(q));
    for (let i = 0; i < fetchIds.length; i += 300) { extra.push(...(await ask(qPlaces(fetchIds.slice(i, i + 300)))).results.bindings); extra.push(...(await ask(qClasses(fetchIds.slice(i, i + 300)))).results.bindings); }
    const used = new Set(Object.values(out.near));
    out.places = extra.filter(b => used.has(qid(b.p)));
    return out;
}

/** la position du réseau n'est que celle d'un de ses lieux P131 (région, comté) recopiée */
const regionCopy = (s, places) => !!s.coord && s.locs.some(q => { const p = places.get(q); return p && p.pt && km(p.pt.lat, p.pt.lon, s.coord.lat, s.coord.lon) < 1; });

/* ───────── villes ───────── */
const fold = s => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const radiusOf = (pop, metro) => { const r = pop >= 1e7 ? 30 : pop >= 5e6 ? 25 : pop >= 2e6 ? 20 : pop >= 1e6 ? 15 : pop >= 5e5 ? 12 : pop >= 2e5 ? 10 : pop >= 1e5 ? 8 : pop ? 6 : 8; return metro ? Math.max(r, 10) : r; };
/** le lieu d'un réseau : celui dont le nom est dans le nom du réseau, sinon le plus peuplé (avec une position) */
function placeOfSystem(s, places, near = {}) {
    let L = s.locs.map(q => places.get(q)).filter(p => p && p.pt && p.cc && isCity(p.cls));
    if (!L.length && near[s.id]) L = [places.get(near[s.id])].filter(p => p && p.pt && p.cc);
    if (!L.length) return null;
    const sl = fold(s.label), named = L.filter(p => Object.values(p.names).some(n => n.length > 2 && sl.includes(fold(n).replace(/,.*$/, '').replace(/ (municipality|city|kommune|gemeente)$/, ''))));
    return (named.length ? named : L).slice().sort((a, b) => b.pop - a.pop)[0];
}
/** « Ville d'Édimbourg », « City of Nottingham », « dème de Thessalonique », « Bergen Municipality » → le nom de la ville */
const clean = n => String(n || '').replace(/^(ville d['’]|ville de |bourg de |city of |town of |resort town of |dème de |district de |municipio de |municipalité de |gmina |comune di |municipality of )/i, '')
    .replace(/ (municipality|kommune|kommun|gemeente|municipalité|city municipality|metropolitan municipality|urban district)$/i, '').trim() || String(n || '');
const nameOf = p => clean(p.names.fr || p.names.mul || p.names.en || Object.values(p.names)[0] || p.id);
/** les noms dans les autres langues de l'app, seulement s'ils diffèrent du nom français */
function namesOf(p, n) { const o = {}; for (const l of LANGS.slice(1)) { const x = clean(p.names[l] || p.names.mul); if (x && x !== n) o[l] = x; } return o; }
/** un nom court nouveau (2 à 8 lettres a-z), qui n'est pas déjà pris */
function newId(label, cc, taken) {
    const base = fold(label).replace(/[^a-z]/g, '') || 'ville', c = String(cc).toLowerCase().replace(/[^a-z]/g, '');
    const tries = [base.slice(0, 8), (base.slice(0, 6) + c).slice(0, 8)];
    for (const x of 'abcdefghijklmnopqrstuvwxyz') tries.push(base.slice(0, 7) + x);
    for (const x of 'abcdefghijklmnopqrstuvwxyz') for (const y of 'abcdefghijklmnopqrstuvwxyz') tries.push(base.slice(0, 6) + x + y);
    const id = tries.find(t => /^[a-z]{2,8}$/.test(t) && !taken.has(t)); taken.add(id); return id;
}

/**
 * le catalogue mis à jour : {villes, extraits, report}
 * old : le catalogue actuel ; systems : systemsOf(...) ; places : placesOf(...) ; ext : extractsOf(...) (vide : extraits gardés)
 */
function merge(old, systems, places, ext, {retired = [], near = {}, cover = {}} = {}) {
    const report = {systems: systems.length, noPlace: [], added: [], merged: [], kept: [], extractChanged: [], partial: []};
    // 1. un candidat par lieu Wikidata
    const cand = new Map();
    for (const s of systems) {
        const p = placeOfSystem(s, places, near); if (!p) { report.noPlace.push(`${s.id} ${s.label}`); continue; }
        let c = cand.get(p.id); if (!c) cand.set(p.id, c = {wd: p.id, place: p, modes: new Set(), sys: []});
        s.modes.forEach(m => c.modes.add(m)); c.sys.push(s.id);
        // un réseau trouvé par le centre de ses stations : le cercle doit aller deux fois plus loin que ce centre (Tenerife : Santa Cruz et La Laguna)
        if (cover[s.id] && p.pt) c.reach = Math.max(c.reach || 0, Math.min(30, Math.ceil(2 * km(p.pt.lat, p.pt.lon, cover[s.id][0], cover[s.id][1]))));
    }
    // 2. les plus peuplés d'abord ; un lieu à moins de la moitié du rayon d'un plus grand du même pays s'y ajoute
    const list = [...cand.values()].sort((a, b) => rank(b.place) - rank(a.place) || a.wd.localeCompare(b.wd));
    const villes = (old.villes || []).map(v => ({...v})), taken = new Set([...villes.map(v => v.p), ...retired]);
    const byWd = new Map(villes.filter(v => v.wd).map(v => [v.wd, v]));
    for (const c of list) {
        const {pt, cc, pop} = c.place;
        let v = byWd.get(c.wd);
        if (!v) v = villes.filter(x => x.c === cc && km(x.lat, x.lon, pt.lat, pt.lon) < Math.max(x.r * 0.5, 4)).sort((a, b) => km(a.lat, a.lon, pt.lat, pt.lon) - km(b.lat, b.lon, pt.lat, pt.lon))[0];
        if (v) {
            const modes = new Set([...(v.m || []), ...c.modes]); v.m = ['metro', 'tram'].filter(m => modes.has(m));
            if (!v.wd) { v.wd = c.wd; byWd.set(c.wd, v); report.kept.push(v.p); } else if (v.wd !== c.wd) report.merged.push(`${nameOf(c.place)} → ${v.p}`);
            if (!v.k) v.k = continentOf(v.c, v.lon);
            if (!v.pop && pop) v.pop = pop;
            if (c.reach > v.r && v.wd === c.wd) v.r = c.reach;
            // les autres noms seulement si le lieu Wikidata porte bien le nom de la ville (pas « District fédéral » pour Brasília)
            if (!v.ns && v.wd === c.wd && fold(nameOf(c.place)) === fold(v.n)) { const ns = namesOf(c.place, v.n); if (Object.keys(ns).length) v.ns = ns; }
            continue;
        }
        const n = nameOf(c.place), metro = c.modes.has('metro');
        const nv = {p: newId(clean(c.place.names.en || c.place.names.mul) || n, cc, taken), c: cc, n, lat: Math.round(pt.lat * 1e4) / 1e4, lon: Math.round(pt.lon * 1e4) / 1e4, r: Math.max(radiusOf(pop, metro), c.reach || 0), geofabrik: '',
            wd: c.wd, k: continentOf(cc, pt.lon), m: ['metro', 'tram'].filter(m => c.modes.has(m)), pop: pop || 0};
        const ns = namesOf(c.place, n); if (Object.keys(ns).length) nv.ns = ns;
        villes.push(nv); byWd.set(c.wd, nv); report.added.push(`${nv.p} ${cc} ${n}`);
    }
    for (const v of villes) { if (!v.k) v.k = continentOf(v.c, v.lon); if (!Array.isArray(v.m) || !v.m.length) v.m = ['tram']; }
    // 3. l'extrait Geofabrik de chaque ville (le plus petit qui contient le cercle)
    const extraits = {...(old.extraits || {})};
    if (ext.length) for (const v of villes) {
        const e = pickExtract(ext, v.lat, v.lon, v.r); if (!e) continue;
        if (v.geofabrik && v.geofabrik !== e.path) report.extractChanged.push(`${v.p} : ${v.geofabrik} → ${e.path}`);
        if (!e.whole) report.partial.push(`${v.p} (${e.path})`);
        v.geofabrik = e.path; if (e.bytes) extraits[e.path] = e.bytes;
    }
    // les pays : leur extrait doit exister dans l'index du jour (Geofabrik renomme parfois : great-britain/… → united-kingdom/…) ;
    // sinon l'extrait du même nom (dernier segment) ailleurs dans l'arbre
    const pays = (old.pays || []).map(p => ({...p}));
    if (ext.length) { const paths = new Set(ext.map(e => e.path));
        for (const p of pays) { if (paths.has(p.geofabrik)) continue; const last = String(p.geofabrik).split('/').pop(), alt = ext.filter(e => e.path.split('/').pop() === last).sort((a, b) => a.path.length - b.path.length)[0];
            report.extractChanged.push(`pays ${p.c} : ${p.geofabrik} → ${alt ? alt.path : '(introuvable)'}`); if (alt) p.geofabrik = alt.path; } }
    for (const p of pays) { const e = ext.find(x => x.path === p.geofabrik); if (e?.bytes) extraits[p.geofabrik] = e.bytes; }
    const used = new Set([...villes.map(v => v.geofabrik), ...pays.map(p => p.geofabrik)]);
    for (const k of Object.keys(extraits)) if (!used.has(k)) delete extraits[k];
    return {villes: villes.filter(v => v.geofabrik), pays, extraits, report, missing: villes.filter(v => !v.geofabrik).map(v => v.p)};
}

async function getJson(src) {
    if (!/^https:\/\//.test(src)) return JSON.parse(fs.readFileSync(src, 'utf8'));
    const r = await fetch(src, {headers: {'User-Agent': UA}}); if (!r.ok) throw new Error(`HTTP ${r.status} : ${src}`); return r.json();
}
/** le poids des extraits qui ne l'ont pas (index officiel : pas de poids) : une demande HEAD par extrait, une à la fois */
async function sizes(paths, known) {
    for (const p of paths) {
        if (known[p]) continue;
        try { const r = await fetch(`https://download.geofabrik.de/${p}-latest.osm.pbf`, {method: 'HEAD', headers: {'User-Agent': UA}}); const n = Number(r.headers.get('content-length')) || 0; if (r.ok && n) known[p] = n; } catch (_) {}
        await sleep(1000);
    }
}

async function main() {
    const a = process.argv.slice(2), opt = k => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : ''; };
    const catF = opt('--sortie') || process.env.LCNDA_METROS_CATALOGUE || path.join(__dirname, 'villes.json');
    const cat = JSON.parse(fs.readFileSync(catF, 'utf8'));
    let rows;
    // --extraits : seulement les extraits Geofabrik refaits d'après l'index du jour (contours), sans Wikidata (chaque lancement de l'atelier)
    if (a.includes('--extraits')) rows = {systems: [], places: [], near: {}};
    else if (opt('--wikidata')) rows = await getJson(opt('--wikidata'));
    else {
        const s = await sparql(qSystems()); const systems = systemsOf(s.results.bindings);
        const ids = [...new Set(systems.flatMap(x => x.locs))], places = [];
        for (let i = 0; i < ids.length; i += 300) places.push(...(await sparql(qPlaces(ids.slice(i, i + 300)))).results.bindings);
        for (let i = 0; i < ids.length; i += 300) places.push(...(await sparql(qClasses(ids.slice(i, i + 300)))).results.bindings);
        // les réseaux sans ville (lieu absent, ou seulement une région) mais avec une position : la ville la plus peuplée à moins de 20 km
        const pl = placesOf(places), near = {}, more = new Set(), byName = [];
        for (const x of systems) {
            if (x.locs.some(q => pl.get(q)?.pt && pl.get(q)?.cc && isCity(pl.get(q).cls))) continue;
            const cc = x.locs.map(q => pl.get(q)?.cc).find(Boolean), bare = bareName(x.label);
            // une position recopiée de sa région (à moins d'1 km du point de son lieu P131) ne situe pas le réseau : le tram d'Aarhus
            // porte le point du Jutland-Central, à 15 km de Silkeborg et 40 km d'Aarhus ; il est repris par le centre de ses stations
            if (x.coord && regionCopy(x, pl)) continue;
            if (!x.coord) { if (cc && bare.length > 2) byName.push({x, cc, bare}); continue; }
            const by = new Map(); for (const b of (await sparql(qNear(x.coord))).results.bindings) { const q = qid(b.p); if (!by.has(q)) by.set(q, {pop: Number(b.pop.value) || 0, cls: new Set()}); by.get(q).cls.add(b.tl.value); }
            const best = [...by.entries()].filter(([, v]) => [...v.cls].some(c => CITY_RE.test(c))).sort((a, b) => b[1].pop - a[1].pop)[0];
            if (best) { near[x.id] = best[0]; if (!pl.has(best[0])) more.add(best[0]); }
        }
        // sans position : le lieu qui porte le nom du réseau (« Edmonton Light Rail Transit » → Edmonton), du même pays, une ville, le plus peuplé
        const named = new Map();
        for (let i = 0; i < byName.length; i += 100) for (const b of (await sparql(qByName([...new Set(byName.slice(i, i + 100).map(y => y.bare))]))).results.bindings) { const n = b.name.value; if (!named.has(n)) named.set(n, new Set()); named.get(n).add(qid(b.p)); }
        const nids = [...new Set([...named.values()].flatMap(v => [...v]))].filter(q => !pl.has(q)), extra = [];
        for (let i = 0; i < nids.length; i += 300) { extra.push(...(await sparql(qPlaces(nids.slice(i, i + 300)))).results.bindings); extra.push(...(await sparql(qClasses(nids.slice(i, i + 300)))).results.bindings); }
        const pl2 = placesOf([...places, ...extra]);
        for (const {x, cc, bare} of byName) {
            // dans la région du réseau (à moins de 150 km de son lieu P131), pas une homonyme à l'autre bout du pays
            const around = x.locs.map(q => pl.get(q)?.pt).filter(Boolean), inRegion = p => !around.length || around.some(a => km(a.lat, a.lon, p.pt.lat, p.pt.lon) < 150);
            const best = [...(named.get(bare) || [])].map(q => pl2.get(q)).filter(p => p && p.pt && p.cc === cc && p.pop && inRegion(p) && [...p.cls].some(c => CITY_RE.test(c))).sort((a, b) => b.pop - a.pop)[0];
            if (best) near[x.id] = best.id;
        }
        places.push(...extra.filter(b => Object.values(near).includes(qid(b.p))));
        const mids = [...more];
        for (let i = 0; i < mids.length; i += 300) { places.push(...(await sparql(qPlaces(mids.slice(i, i + 300)))).results.bindings); places.push(...(await sparql(qClasses(mids.slice(i, i + 300)))).results.bindings); }
        rows = {systems: s.results.bindings, places, near};
    }
    // les réseaux encore sans ville : centre des stations, chaîne P131, lieux servis, nom (une fois ; --secours le refait sur un cache)
    if (!a.includes('--extraits') && (!rows.secours || a.includes('--secours'))) {
        const sec = await rescue(systemsOf(rows.systems), rows.places, rows.near || {});
        rows = {...rows, near: {...(rows.near || {}), ...sec.near}, cover: {...(rows.cover || {}), ...sec.cover}, places: [...rows.places, ...sec.places], secours: sec.why};
    }
    if (opt('--garder')) fs.writeFileSync(opt('--garder'), JSON.stringify(rows));
    const systems = systemsOf(rows.systems), places = placesOf(rows.places);
    let ext = [];
    try { ext = extractsOf(await getJson(opt('--geofabrik') || GEOFABRIK)); if (ext.length < 100) throw new Error(`${ext.length} extraits seulement`); } catch (e) { ext = []; console.error(`index Geofabrik illisible (${e.message}) : les extraits déjà choisis sont gardés, les nouvelles villes attendent`); }
    const res = merge(cat, systems, places, ext, {retired: cat.retires || [], near: rows.near || {}, cover: rows.cover || {}});
    if (ext.length && !a.includes('--sec') && !opt('--geofabrik')?.match(/^\//)) await sizes([...new Set([...res.villes, ...res.pays].map(v => v.geofabrik))], res.extraits);
    const r = res.report;
    console.log(`Wikidata : ${r.systems} réseaux en service ; ${r.noPlace.length} sans lieu (laissés) ; ${r.added.length} villes nouvelles ; ${r.kept.length} villes du catalogue reconnues ; ${r.merged.length} lieux ajoutés à une ville proche`);
    console.log(`Villes : ${res.villes.length} (métro ${res.villes.filter(v => v.m.includes('metro')).length}, tram ${res.villes.filter(v => v.m.includes('tram')).length}) ; extraits : ${new Set(res.villes.map(v => v.geofabrik)).size}`);
    for (const x of r.noPlace) console.log(`sans ville : ${x}${rows.secours?.[x.split(' ')[0]] ? ' — ' + rows.secours[x.split(' ')[0]] : ''}`);
    if (r.extractChanged.length) console.log('extrait changé : ' + r.extractChanged.join(' ; '));
    if (r.partial.length) console.log('cercle pas tout entier dans l’extrait : ' + r.partial.join(' ; '));
    if (res.missing.length) console.log('sans extrait (attendent) : ' + res.missing.join(', '));
    if (a.includes('--sec')) return;
    const out = {_: cat._, liensSeulement: cat.liensSeulement, villes: res.villes.map(order), extraits: Object.fromEntries(Object.entries(res.extraits).sort()), pays: res.pays};
    if (cat.retires) out.retires = cat.retires;
    fs.writeFileSync(catF, stringify(out));
    console.log('écrit : ' + catF);
}
const KEYS = ['p', 'c', 'n', 'lat', 'lon', 'r', 'geofabrik', 'wd', 'k', 'm', 'pop', 'ns'];
const order = v => Object.fromEntries(KEYS.filter(k => v[k] !== undefined && v[k] !== '').map(k => [k, v[k]]).concat(Object.entries(v).filter(([k]) => !KEYS.includes(k))));
/** une ville par ligne (le fichier reste lisible et les différences petites) */
function stringify(cat) {
    const top = Object.entries(cat).map(([k, v]) => {
        if (k === 'villes') return ` "villes": [\n${v.map(x => '  ' + JSON.stringify(x)).join(',\n')}\n ]`;
        if (k === 'extraits') return ` "extraits": {\n${Object.entries(v).map(([p, n]) => `  ${JSON.stringify(p)}: ${n}`).join(',\n')}\n }`;
        return ` ${JSON.stringify(k)}: ${JSON.stringify(v, null, 1).replace(/\n/g, '\n ')}`;
    });
    return `{\n${top.join(',\n')}\n}\n`;
}

module.exports = {onePath, systemsOf, placesOf, merge, rescue, regionCopy, qRescue, qStations, bareName, nameTries, isCity, qClasses, qNear, extractsOf, pickExtract, newId, radiusOf, continentOf, circle, inGeom, stringify, qSystems, qPlaces, METRO, TRAM};
if (require.main === module) main().catch(e => { console.error(e.stack || e); process.exit(1); });
