/**
 * 🗺 Carte libre — les SOURCES de données (agent « données » ; le moteur et l'outil : assets/js/heritage-carte-libre.js).
 * Serveur : lib/carte_libre.php (api.php : cl_streets, cl_places, cl_about). Fichier livré : assets/data/geo/fr-arrondissements-plm.json
 * (refait par scripts/build-geo-arr-plm.js). Essai : tests/test-carte-libre-sources.js.
 *
 * Les sources (chacune : {label, group, attribution, licence, url, needsNet, async load(ctx) → FeatureCollection}) :
 *  - arr_plm, arr_paris, arr_lyon, arr_marseille : arrondissements municipaux (Paris 20, Lyon 9, Marseille 16), livrés avec l'app.
 *        IGN ADMIN EXPRESS COG CARTO, Licence Ouverte 2.0 (https://www.data.gouv.fr/fr/datasets/admin-express/). Sans réseau.
 *        ctx.events (ou ctx.rows) : chaque zone reçoit properties.count (un événement « Paris 12e », le code 75112 ou 75012,
 *        ou un point dans l'arrondissement compte dans 75112 — voir arrOf).
 *  - osm_rail, osm_buildings, osm_poi (🏙) : voies ferrées et gares, bâtiments, culte / cimetières / écoles — même chemin, &extra=… ;
 *  - osm_streets, osm_water, osm_parks, osm_boundary : rues (k = avenue | rue | chemin), eau, parcs et bois, limite de la commune —
 *        OpenStreetMap par Overpass (serveur, gardé sur l'ordinateur). On n'envoie QUE ctx.bbox (et ctx.insee pour la limite).
 *        © contributeurs OpenStreetMap, ODbL 1.0. options.oldNames (oui par défaut) : « rue X (anc. rue Y) » à Paris
 *        (anciens noms de la Ville de Paris, ODbL, déjà livrés pour « 📍 Les anciens noms des rues » : br-paris.json.gz).
 *  - vieux_plan : une vieille carte en fond (calque « image ») — les fonds de carte historiques de l'app (état-major, Cassini,
 *        IGN 1950…), en tuiles calées sur le cadre : FeatureCollection vide + fc.image = {bg, z, tiles:[{href, bbox}], attribution}.
 *  - famille_adresses : les lieux de la famille à l'adresse (événements et recensements transcrits ; seulement de vrais points).
 *        options.unknown = 'mid' (défaut : point au milieu de la rue, « ≈ ») | 'street' (la rue seulement, surlignée) | 'none'.
 *        options.geocode (oui par défaut) : adresses sans point cherchées d'abord dans la base, puis dans ce qui a déjà été
 *        cherché, puis (options.online, oui par défaut) à la Base Adresse Nationale — par le serveur, qui n'envoie que
 *        numéro + rue + commune, jamais pour un vivant ou un confidentiel, jamais en mode consultation.
 *  - rues_ancetres : les rues où vivait la famille, surlignées (rues d'OpenStreetMap reconnues par leur nom).
 * Une source ne lance jamais d'erreur pour « pas de réseau », « consultation » ou « cadre trop grand » : elle rend une collection
 * (vide ou gardée) avec fc.notice = {kind: 'offline' | 'kiosk' | 'too_big' | 'nobbox', text}. Toujours fc.attribution, fc.licence, fc.url.
 *
 * ── Enregistrement (le moteur peut arriver avant OU après ce fichier) ──
 *  - si window.LCNDA_EXT.carteLibre.registerSource existe : enregistré tout de suite ;
 *  - sinon, les définitions attendent dans window.LCNDA_EXT.carteLibrePending (tableau de [clé, def]) et sont enregistrées
 *    dès que le moteur est là : à l'événement « lcnda:carte-libre-ready » (sur document ou window), au chargement de la page,
 *    ou au plus tard 200 ms après (on réessaie pendant 60 s). Le moteur peut aussi, à son démarrage, lire et vider
 *    LCNDA_EXT.carteLibrePending lui-même, ou appeler LCNDA_EXT.carteLibreSources.flush(). Une clé n'est jamais enregistrée deux fois
 *    (ni si carteLibre.sources[clé] existe déjà).
 *  Le moteur appelle load(ctx) avec ctx = {bbox, params, layer, spec} : les options d'une source sont lues dans ctx.params
 *  (aussi ctx.options). Les sources qui dépendent du cadre ont bbox: true.
 *  En plus : defs.famille_adresses.placer est enregistré par carteLibre.registerPlacer (« placer à l'adresse » pour la source
 *  « famille » du moteur, seulement si params.atAddress) ; defs.vieux_plan.imageLayers(bbox, {bg, width, opacity}) → des calques
 *  « image » du moteur (un par tuile, style.href + style.bbox), pour poser une vieille carte de l'app en fond.
 *   window.LCNDA_EXT.carteLibreSources = {defs, flush, pending, …calculs}   (Node : module.exports, calculs + makeSources)
 */
(function (root) {
    'use strict';
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));

    /* ═════════════ calculs (sans écran : aussi pour Node) ═════════════ */
    const fold = s => String(s ?? '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, ' ');
    const STOP = new Set(['de', 'du', 'des', 'la', 'le', 'les', 'l', 'd', 'a', 'au', 'aux', 'en', 'et']);
    const ABBR = {r: 'rue', av: 'avenue', bd: 'boulevard', bld: 'boulevard', boul: 'boulevard', pl: 'place', imp: 'impasse', pass: 'passage', fg: 'faubourg', fbg: 'faubourg', faub: 'faubourg', sq: 'square', all: 'allee', ch: 'chemin', crs: 'cours', st: 'saint', ste: 'sainte', gd: 'grand', gde: 'grande'};
    /** « R. de la Paix » = « rue Paix » ; la même clé que heritage-boussole-rues.js quand il est là */
    const ownStreetKey = s => fold(s).replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/).filter(Boolean).map((x, i) => (ABBR[x] && (i === 0 || ['st', 'ste', 'gd', 'gde', 'fg', 'fbg', 'faub'].includes(x)) ? ABBR[x] : x)).filter(x => !STOP.has(x)).join(' ');
    const BR = () => root.LCNDA_EXT?.boussoleRues || null;
    const streetKey = s => (BR()?.streetKey ? BR().streetKey(s) : ownStreetKey(s));

    /* ── 1. les arrondissements ── */
    const CITY = {'75056': 'Paris', '69123': 'Lyon', '13055': 'Marseille'};
    const ARR_N = {Paris: 20, Lyon: 9, Marseille: 16};
    const ARR_BASE = {Paris: 75100, Lyon: 69380, Marseille: 13200};
    const ROMAN = {i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10, xi: 11, xii: 12, xiii: 13, xiv: 14, xv: 15, xvi: 16, xvii: 17, xviii: 18, xix: 19, xx: 20};
    const arrCode = (city, n) => (ARR_N[city] && n >= 1 && n <= ARR_N[city] ? String(ARR_BASE[city] + n) : '');
    const cityOfText = f => (/\bparis\b/.test(f) ? 'Paris' : /\blyon\b/.test(f) ? 'Lyon' : /\bmarseille\b/.test(f) ? 'Marseille' : '');
    /** le code INSEE de l'arrondissement dit par un texte : « Paris 12e », « Paris XIIe », « 12e arrondissement de Paris »,
     *  « Lyon 3 », un code INSEE (75112) ou postal (75012, 69003, 13006) ; '' sinon */
    function arrCodeFromText(text) {
        const f = fold(text).replace(/[^a-z0-9]+/g, ' ').trim(); if (!f) return '';
        let m = f.match(/\b(751(?:0[1-9]|1\d|20)|6938[1-9]|132(?:0[1-9]|1[0-6]))\b/); if (m) return m[1];
        m = f.match(/\b(750(?:0[1-9]|1\d|20)|75116|6900[1-9]|130(?:0[1-9]|1[0-6]))\b/);
        if (m) { const c = m[1]; if (c === '75116') return '75116'; const n = Number(c.slice(3)); return c.startsWith('75') ? arrCode('Paris', n) : c.startsWith('69') ? arrCode('Lyon', n) : arrCode('Marseille', n); }
        const city = cityOfText(f); if (!city) return '';
        const c = fold(city);
        m = f.match(new RegExp(`\\b${c}\\s+(\\d{1,2})\\s*(?:e|er|eme|ieme|re)?\\b`)) || f.match(/\b(\d{1,2})\s*(?:e|er|eme|ieme)\s+(?:arr|arrondissement)\b/);
        if (m) return arrCode(city, Number(m[1]));
        m = f.match(new RegExp(`\\b${c}\\s+([ivx]{1,5})(?:e|er|eme)?\\b`)) || f.match(/\b([ivx]{1,5})(?:e|er|eme)\s+(?:arr|arrondissement)\b/);
        if (m && ROMAN[m[1]]) return arrCode(city, ROMAN[m[1]]);
        return '';
    }
    /** TopoJSON du fond (format des diagrammes) → FeatureCollection GeoJSON */
    function decodeTopo(raw) {
        const t = raw?.topo; if (!t || !Array.isArray(t.arcs) || !Array.isArray(t.objects?.z?.geometries)) throw new Error(T('Fond de carte illisible.'));
        const [sx, sy] = t.transform?.scale || [1, 1], [tx, ty] = t.transform?.translate || [0, 0];
        const arcs = t.arcs.map(a => { let x = 0, y = 0; return a.map(([dx, dy]) => { x += dx; y += dy; return [Math.round((x * sx + tx) * 1e6) / 1e6, Math.round((y * sy + ty) * 1e6) / 1e6]; }); });
        const ring = idx => { const out = []; idx.forEach(i => { const a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; a.forEach((p, j) => { if (j === 0 && out.length) return; out.push(p); }); }); if (out.length && (out[0][0] !== out[out.length - 1][0] || out[0][1] !== out[out.length - 1][1])) out.push(out[0].slice()); return out; };
        const features = t.objects.z.geometries.map(g => {
            const p = g.properties || {}, polys = (g.type === 'Polygon' ? [g.arcs] : g.arcs).map(pp => pp.map(ring));
            return {type: 'Feature', id: String(p.i), geometry: {type: 'MultiPolygon', coordinates: polys},
                properties: {code: String(p.i), name: String(p.s || p.n), city: String(p.c || CITY[p.p] || ''), label: String(p.n), parent: String(p.p || ''), alt: Array.isArray(p.a) ? p.a : [], labelPoint: p.l || null}};
        });
        return {type: 'FeatureCollection', features, bbox: raw.bbox, attribution: raw.attr, source: raw.src, licence: raw.licence, licenceUrl: raw.licence_url, url: raw.url};
    }
    function inRing(x, y, r) { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
    const polysOf = g => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
    const inFeature = (f, lon, lat) => polysOf(f.geometry).some(p => inRing(lon, lat, p[0]) && !p.slice(1).some(h => inRing(lon, lat, h)));
    const num = v => (v === null || v === undefined || v === '' ? NaN : Number(v));
    /** l'arrondissement d'un événement {insee, place, address, lat, lon} : le code d'abord, puis le texte, puis le point */
    function arrOf(e, fc) {
        const codes = new Set(fc.features.map(f => f.properties.code));
        const ins = String(e?.insee ?? e?.code ?? '').trim(); if (codes.has(ins)) return ins;
        for (const s of [e?.place, e?.place_name, e?.zone, e?.label, e?.address]) { const c = arrCodeFromText(s); if (c && codes.has(c)) return c; }
        const lat = num(e?.lat ?? e?.precise_lat), lon = num(e?.lon ?? e?.precise_lon);
        if (Number.isFinite(lat) && Number.isFinite(lon)) { const f = fc.features.find(ff => inFeature(ff, lon, lat)); if (f) return f.properties.code; }
        return '';
    }
    /** compte les événements par arrondissement : properties.count sur chaque zone ; → {byCode, unplaced} */
    function countByArr(events, fc) {
        const byCode = new Map(); let unplaced = 0;
        (events || []).forEach(e => { const c = arrOf(e, fc); if (c) byCode.set(c, (byCode.get(c) || 0) + (Number(e?.n) > 0 ? Number(e.n) : 1)); else unplaced++; });
        fc.features.forEach(f => { f.properties.count = byCode.get(f.properties.code) || 0; });
        return {byCode, unplaced};
    }

    /* ── 2. les rues ── */
    const kmBetween = ([x1, y1], [x2, y2]) => { const k = Math.cos((y1 + y2) / 2 * Math.PI / 180); return Math.hypot((x2 - x1) * k, y2 - y1) * 111.32; };
    const linesOf = g => (!g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []);
    const lineLength = l => l.reduce((t, p, i) => (i ? t + kmBetween(l[i - 1], p) : 0), 0);
    /** le point au milieu d'une ligne (à mi-longueur) */
    function lineMiddle(l) {
        const half = lineLength(l) / 2; let run = 0;
        for (let i = 1; i < l.length; i++) { const d = kmBetween(l[i - 1], l[i]); if (run + d >= half) { const t = d ? (half - run) / d : 0; return [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * t, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * t]; } run += d; }
        return l[0] ? l[0].slice() : null;
    }
    /** les rues d'OpenStreetMap par clé de nom */
    function streetIndex(fc) { const m = new Map(); (fc?.features || []).forEach(f => { const n = f.properties?.name; if (!n || f.properties.layer !== 'street') return; const k = streetKey(n); if (!m.has(k)) m.set(k, []); m.get(k).push(f); }); return m; }
    const PARIS_BOX = [2.224, 48.815, 2.47, 48.903];
    const inBox = ([x, y], b) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
    /** l'ancien nom (le plus récent) d'une rue d'aujourd'hui à Paris, d'après la nomenclature de la Ville de Paris ; '' sinon */
    function oldNameOf(name, P) {
        if (!P || !name) return '';
        if (BR()?.prepareParis) BR().prepareParis(P); else if (!P._k) prepareParisLocal(P);
        const idx = (P._k.get(streetKey(name)) || [])[0]; if (idx === undefined) return '';
        const olds = (P._to.get(idx) || []).map(j => P.old[j]).filter(o => o && !o.part && fold(o.n) !== fold(name));
        if (!olds.length) return '';
        olds.sort((a, b) => String(b.d || '').localeCompare(String(a.d || '')));
        return olds[0].n;
    }
    function prepareParisLocal(P) { P._k = new Map(); P._o = new Map(); P._to = new Map(); P.streets.forEach((s, i) => { const k = streetKey(s.n); if (!P._k.has(k)) P._k.set(k, []); P._k.get(k).push(i); }); P.old.forEach((o, i) => { const k = streetKey(o.n); if (!P._o.has(k)) P._o.set(k, []); P._o.get(k).push(i); if (o.to != null) { if (!P._to.has(o.to)) P._to.set(o.to, []); P._to.get(o.to).push(i); } }); return P; }
    /** « Rue X (anc. rue Y) » sur chaque rue de Paris dont on connaît l'ancien nom */
    function addOldNames(fc, P) {
        let n = 0;
        (fc?.features || []).forEach(f => { const p = f.properties; if (p?.layer !== 'street' || !p.name) return; p.label = p.name; const first = linesOf(f.geometry)[0]?.[0]; if (!first || !inBox(first, PARIS_BOX)) return;
            const old = oldNameOf(p.name, P); if (old) { p.old = old; p.label = T('{rue} (anc. {old})', {rue: p.name, old}); n++; } else p.label = p.name; });
        return n;
    }
    /** les clés possibles de la rue d'une adresse (avec son nom d'aujourd'hui si c'est un ancien nom de Paris) */
    function addressKeys(street, year, P) {
        const keys = new Set([streetKey(street)]);
        if (P && BR()?.parisStreetAt) { try { const r = BR().parisStreetAt(P, street, year); if (r?.street?.n) keys.add(streetKey(r.street.n)); } catch (_) { /* rien */ } }
        else if (P) { if (!P._o) prepareParisLocal(P); (P._o.get(streetKey(street)) || []).forEach(j => { const o = P.old[j]; if (o?.to != null && P.streets[o.to]) keys.add(streetKey(P.streets[o.to].n)); }); }
        keys.delete(''); return [...keys];
    }
    /** les rues d'OpenStreetMap qui portent ce nom (la plus longue en premier) */
    function matchStreets(idx, keys) { const out = []; keys.forEach(k => (idx.get(k) || []).forEach(f => { if (!out.includes(f)) out.push(f); })); return out.sort((a, b) => linesOf(b.geometry).reduce((t, l) => t + lineLength(l), 0) - linesOf(a.geometry).reduce((t, l) => t + lineLength(l), 0)); }

    /* ── 5. les lieux de la famille ── */
    const UNKNOWN = ['mid', 'street', 'none'];
    const whoOf = it => (it.persons || []).map(p => p.name).filter(Boolean);
    /**
     * les lieux de la famille (réponse de cl_places) → des objets GeoJSON : seulement de vrais points.
     *  - point exact (base, ou BAN au numéro) : un point ;
     *  - rue seule (pas de numéro, ou numéro pas trouvé) : selon unknown — 'mid' un point au milieu de la rue, marqué ≈ (approx) ;
     *    'street' la rue surlignée, sans point ; 'none' rien ;
     *  - pas de rue du tout : rien (on n'invente pas).
     * opts : {unknown, streets: FeatureCollection d'OpenStreetMap, paris: nomenclature (br-paris), hideLiving}
     */
    function placeItems(items, opts = {}) {
        const unknown = UNKNOWN.includes(opts.unknown) ? opts.unknown : 'mid', idx = streetIndex(opts.streets), out = [], lit = new Map();
        const P = opts.paris || null;
        for (const it of items || []) {
            if (opts.hideLiving && it.living) continue;
            const base = {kind: 'famille', key: it.key, year: it.year ?? null, tag: it.tag || '', type: it.type || '', address: it.address || '', street: it.street || '', house: it.house || '',
                place: it.place || '', persons: whoOf(it), ids: (it.persons || []).map(p => p.id), living: !!it.living, via: it.via || ''};
            if (it.precision === 'exact' && Number.isFinite(num(it.lat)) && Number.isFinite(num(it.lon))) {
                out.push({type: 'Feature', geometry: {type: 'Point', coordinates: [Number(it.lon), Number(it.lat)]}, properties: {...base, approx: false, label: it.address || it.place || ''}});
                continue;
            }
            if (!it.street || unknown === 'none') continue;
            const keys = addressKeys(it.street, it.year, P && Number.isFinite(num(it.plat)) && inBox([Number(it.plon), Number(it.plat)], PARIS_BOX) ? P : null), streets = matchStreets(idx, keys);
            if (unknown === 'street') {
                streets.forEach(f => { const e = lit.get(f) || {...base, persons: [], ids: [], years: []}; e.persons.push(...base.persons); e.ids.push(...base.ids); if (base.year) e.years.push(base.year); lit.set(f, e); });
                continue;
            }
            let at = null, via = '';
            if (it.precision === 'street' && Number.isFinite(num(it.lat))) { at = [Number(it.lon), Number(it.lat)]; via = it.via || 'ban'; }
            if (!at && streets.length) { at = lineMiddle(linesOf(streets[0].geometry).sort((a, b) => lineLength(b) - lineLength(a))[0]); via = 'osm'; }
            if (!at && P && Number.isFinite(num(it.plat)) && inBox([Number(it.plon), Number(it.plat)], PARIS_BOX)) { // Paris : le point de la rue dans la nomenclature
                if (!P._k) (BR()?.prepareParis || prepareParisLocal)(P);
                for (const k of keys) { const i = (P._k.get(k) || [])[0]; const s = i !== undefined ? P.streets[i] : null; if (s?.p) { at = [s.p[1], s.p[0]]; via = 'paris'; break; } }
            }
            if (!at) continue;
            out.push({type: 'Feature', geometry: {type: 'Point', coordinates: at.map(v => Math.round(v * 1e6) / 1e6)}, properties: {...base, approx: true, via, label: `≈ ${it.street}${it.place ? ', ' + it.place.replace(/\s*,.*$/, '') : ''}`}});
        }
        lit.forEach((e, f) => out.push({type: 'Feature', geometry: f.geometry, properties: {...e, kind: 'rue_famille', highlight: true, name: f.properties.name, label: f.properties.label || f.properties.name, persons: [...new Set(e.persons)], ids: [...new Set(e.ids)], years: [...new Set(e.years)].sort()}}));
        return out;
    }
    /** les rues où vivait la famille (toutes les adresses connues), surlignées : une ligne par rue, avec les personnes et les années */
    function familyStreets(items, streetsFc, P) {
        const idx = streetIndex(streetsFc), by = new Map();
        (items || []).forEach(it => { if (!it.street) return; const pp = P && Number.isFinite(num(it.plat)) && inBox([Number(it.plon), Number(it.plat)], PARIS_BOX) ? P : null;
            matchStreets(idx, addressKeys(it.street, it.year, pp)).forEach(f => { const e = by.get(f) || {persons: new Set(), ids: new Set(), years: new Set(), n: 0}; whoOf(it).forEach(w => e.persons.add(w)); (it.persons || []).forEach(p => e.ids.add(p.id)); if (it.year) e.years.add(it.year); e.n++; e.living ||= !!it.living; by.set(f, e); }); });
        return [...by].map(([f, e]) => ({type: 'Feature', geometry: f.geometry, properties: {kind: 'rue_famille', highlight: true, name: f.properties.name, label: f.properties.label || f.properties.name, persons: [...e.persons], ids: [...e.ids], years: [...e.years].sort(), count: e.n, living: !!e.living}}));
    }

    /* ── 4. la vieille carte en fond : les tuiles qui couvrent le cadre ── */
    const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
    const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
    const x2lon = (x, z) => x / 2 ** z * 360 - 180;
    const y2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / 2 ** z; return 180 / Math.PI * Math.atan(Math.sinh(n)); };
    /** le zoom des tuiles pour ce cadre et cette largeur (en pixels), sans dépasser maxTiles */
    function zoomFor(bbox, width = 1024, [zMin, zMax] = [0, 18], maxTiles = 64) {
        const [w, s, e, n] = bbox; let z = Math.floor(Math.log2(Math.max(1, width) / 256 * 360 / Math.max(1e-9, e - w)));
        z = Math.max(zMin, Math.min(zMax, z));
        while (z > zMin && tileCover(bbox, z).length > maxTiles) z--;
        return z;
    }
    function tileCover(bbox, z) {
        const [w, s, e, n] = bbox, x0 = Math.floor(lon2x(w, z)), x1 = Math.floor(lon2x(e, z)), y0 = Math.floor(lat2y(n, z)), y1 = Math.floor(lat2y(s, z)), out = [];
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push({z, x, y, bbox: [x2lon(x, z), y2lat(y + 1, z), x2lon(x + 1, z), y2lat(y, z)]});
        return out;
    }
    // les vieilles cartes de l'app (mêmes clés que le menu « Fond » : app.js mapTileUrl) ; licence telle que l'app la montre
    const LO = {licence: 'Licence Ouverte 2.0 (Etalab)', url: 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/'};
    const OLD_MAPS = {
        etatmajor: {label: 'Carte de l’état-major (France, 1820-1866)', z: [6, 15], attribution: '© IGN — Géoplateforme, carte de l’état-major (1820-1866) · Licence Ouverte 2.0', ...LO},
        cassini: {label: 'Carte de Cassini (18e siècle)', z: [6, 14], attribution: '© BnF / IGN — Géoplateforme, carte de Cassini · Licence Ouverte 2.0', ...LO},
        cassini_royal: {label: 'Carte de Cassini, exemplaire du roi', z: [0, 14], attribution: '© Archives nationales / IGN — Géoplateforme, carte de Cassini · Licence Ouverte 2.0', ...LO},
        ign_scan50_1950: {label: 'Carte IGN de 1950 (SCAN 50 historique)', z: [6, 15], attribution: '© IGN — Géoplateforme, SCAN 50 historique (1950) · Licence Ouverte 2.0', ...LO},
        ign_ortho_1950: {label: 'Photographies aériennes 1950-1965 (IGN)', z: [6, 18], attribution: '© IGN — Géoplateforme, photographies aériennes 1950-1965 · Licence Ouverte 2.0', ...LO},
        ohm: {label: 'OpenHistoricalMap', z: [0, 18], attribution: '© contributeurs OpenHistoricalMap (CC0)', licence: 'CC0 1.0', url: 'https://www.openhistoricalmap.org/copyright'},
    };

    /* ═════════════ les définitions des sources ═════════════
     * deps : {api(action, params) → Promise<json>, kiosk() → bool, loadArr() → Promise<raw>, loadParis() → Promise<P|null>, tileUrl(bg, z, x, y) → url} */
    function makeSources(deps) {
        const OSM = {attribution: '© contributeurs OpenStreetMap', licence: 'ODbL 1.0', url: 'https://www.openstreetmap.org/copyright'};
        const IGN = {attribution: 'Fond : IGN ADMIN EXPRESS (Licence Ouverte 2.0)', licence: 'Licence Ouverte 2.0 (Etalab)', url: 'https://www.data.gouv.fr/fr/datasets/admin-express/'};
        const BAN = {attribution: 'Adresses : Base Adresse Nationale (Licence Ouverte 2.0)', licence: 'Licence Ouverte 2.0 (etalab-2.0)', url: 'https://adresse.data.gouv.fr/donnees-nationales'};
        const optsOf = ctx => ({...(ctx?.options || {}), ...(ctx?.layer?.options || {}), ...(ctx?.layer?.params || {}), ...(ctx?.params || {})}); // le moteur passe ctx.params (= calque.params)
        const bboxOf = ctx => { const b = ctx?.bbox || ctx?.view?.bbox || ctx?.spec?.view?.bbox; return Array.isArray(b) && b.length === 4 && b.every(Number.isFinite) && b[0] < b[2] && b[1] < b[3] ? b.map(Number) : null; };
        const fcOf = (features, meta, extra = {}) => ({type: 'FeatureCollection', features, attribution: meta.attribution, licence: meta.licence, url: meta.url, ...extra});
        const notice = (kind, text) => ({kind, text});

        let arrP = null;
        const arrFc = () => (arrP ||= Promise.resolve(deps.loadArr()).then(decodeTopo).catch(e => { arrP = null; throw e; }));
        const arrSource = (key, city) => ({
            label: city ? T('Arrondissements de {ville}', {ville: city}) : T('Arrondissements de Paris, Lyon et Marseille'), group: T('Fonds livrés avec l’app'), needsNet: false, kind: 'polygons', ...IGN,
            async load(ctx = {}) {
                const all = await arrFc(), features = all.features.filter(f => !city || f.properties.city === city).map(f => ({...f, properties: {...f.properties}}));
                const fc = fcOf(features, IGN, {source: all.source});
                const ev = ctx.events || ctx.rows; if (Array.isArray(ev)) fc.counts = countByArr(ev, fc);
                return fc;
            }});

        // ── rues : une requête au serveur par cadre, gardée en mémoire, partagée par les quatre calques ──
        const streetsMem = new Map();
        async function streets(ctx, extra = '') {
            const b = bboxOf(ctx); if (!b) return {ok: false, notice: notice('nobbox', T('Choisis d’abord la ville ou le cadre de la carte.'))};
            const insee = !extra && /^\d[\dAB]\d{3}$/.test(String(ctx?.insee || '')) ? String(ctx.insee) : '';
            const k = b.map(v => v.toFixed(4)).join(',') + '|' + insee + (optsOf(ctx).fresh ? '|f' : '') + (extra ? '|' + extra : '');
            let p = streetsMem.get(k);
            if (!p) {
                p = Promise.resolve(deps.api('cl_streets', {bbox: b.map(v => v.toFixed(4)).join(','), ...(insee ? {insee} : {}), ...(extra ? {extra} : {}), ...(optsOf(ctx).fresh ? {fresh: 1} : {})})).then(r => {
                    if (!r || r.ok === false) { streetsMem.delete(k); return {ok: false, features: [], notice: notice(r?.kiosk ? 'kiosk' : r?.too_big ? 'too_big' : 'offline', r?.message || r?.error || T('Pas de connexion à Internet : réessaie quand tu seras connecté.'))}; }
                    return {ok: true, features: r.features || [], cached: !!r.cached, stale: !!r.stale, fetchedAt: r.fetched_at || 0, truncated: !!r.truncated};
                }, e => { streetsMem.delete(k); return {ok: false, features: [], notice: notice('offline', e?.message || T('Pas de connexion à Internet : réessaie quand tu seras connecté.'))}; });
                streetsMem.set(k, p); if (streetsMem.size > 12) streetsMem.delete(streetsMem.keys().next().value);
            }
            return p;
        }
        const EXTRA = {rail: 'rail', building: 'building', poi: 'poi'}; // 🏙 une requête à part (lib/carte_libre.php CL_EXTRA)
        const osmLayer = (layer, label) => ({
            label, group: T('Rues et paysage (OpenStreetMap)'), needsNet: true, bbox: true, kind: layer === 'street' || layer === 'boundary' || layer === 'rail' ? 'lines' : 'polygons', ...OSM,
            async load(ctx = {}) {
                const r = await streets(ctx, EXTRA[layer] || '');
                const features = (r.features || []).filter(f => f.properties?.layer === layer).map(f => ({...f, properties: {...f.properties}}));
                const fc = fcOf(features, OSM, {cached: !!r.cached, stale: !!r.stale, fetchedAt: r.fetchedAt || 0, truncated: !!r.truncated});
                if (r.notice) fc.notice = r.notice;
                else if (r.stale) fc.notice = notice('offline', T('Pas de connexion : les rues gardées sur l’ordinateur sont montrées.'));
                if (layer === 'street') {
                    features.forEach(f => { f.properties.label = f.properties.name || ''; });
                    if (optsOf(ctx).oldNames !== false && features.length) { const P = await Promise.resolve(deps.loadParis?.()).catch(() => null); if (P) fc.oldNames = addOldNames(fc, P); }
                }
                return fc;
            }});

        // ── lieux de la famille ──
        async function familyItems(ctx) {
            const o = optsOf(ctx), b = bboxOf(ctx), kiosk = !!deps.kiosk?.();
            const r = await deps.api('cl_places', {...(b ? {bbox: b.map(v => v.toFixed(4)).join(',')} : {}), geocode: o.geocode === false ? 0 : 1, online: o.online === false || kiosk ? 0 : 1});
            if (!r || r.ok === false) throw new Error(r?.error || r?.message || T('Lieux de la famille indisponibles.'));
            return r;
        }
        const family = {
            label: T('Lieux de la famille à l’adresse'), group: T('Ma famille'), needsNet: false, bbox: true, kind: 'points', ...BAN,
            options: {unknown: {label: T('Adresse inconnue (rue seule)'), choices: [['mid', T('Point au milieu de la rue, avec « ≈ »')], ['street', T('Rue seulement surlignée')], ['none', T('Rien')]], def: 'mid'}},
            async load(ctx = {}) {
                const o = optsOf(ctx), r = await familyItems(ctx), unknown = UNKNOWN.includes(o.unknown) ? o.unknown : 'mid';
                const needStreets = (r.items || []).some(it => it.precision !== 'exact' && it.street) && unknown !== 'none';
                const st = needStreets ? await streets(ctx) : {features: []};
                const P = await Promise.resolve(deps.loadParis?.()).catch(() => null);
                const fc = fcOf(placeItems(r.items, {unknown, streets: {features: st.features || []}, paris: P, hideLiving: !!o.hideLiving}), BAN, {sent: r.sent || 0});
                if (r.kiosk) fc.notice = notice('kiosk', T('Mode consultation : aucune adresse n’est cherchée en ligne.'));
                return fc;
            }};
        const ancestorsStreets = {
            label: T('Rues où vivait la famille (surlignées)'), group: T('Ma famille'), needsNet: true, bbox: true, kind: 'lines', ...OSM,
            async load(ctx = {}) {
                const [r, st, P] = await Promise.all([familyItems({...ctx, options: {...optsOf(ctx), online: false}}), streets(ctx), Promise.resolve(deps.loadParis?.()).catch(() => null)]);
                const fc = fcOf(familyStreets(optsOf(ctx).hideLiving ? r.items.filter(i => !i.living) : r.items, {features: st.features || []}, P), OSM);
                if (st.notice) fc.notice = st.notice;
                return fc;
            }};

        // ── la vieille carte en fond ──
        const oldMap = {
            label: T('Vieille carte en fond'), group: T('Fonds de carte'), needsNet: true, bbox: true, kind: 'image', licence: LO.licence, url: LO.url, attribution: OLD_MAPS.etatmajor.attribution,
            options: {bg: {label: T('Carte'), choices: Object.entries(OLD_MAPS).map(([k, m]) => [k, T(m.label)]), def: 'etatmajor'}},
            choices: OLD_MAPS,
            async load(ctx = {}) {
                const b = bboxOf(ctx), o = optsOf(ctx), bg = OLD_MAPS[o.bg] ? o.bg : 'etatmajor', M = OLD_MAPS[bg];
                if (!b) return fcOf([], M, {notice: notice('nobbox', T('Choisis d’abord la ville ou le cadre de la carte.')), image: null});
                const z = zoomFor(b, Number(ctx.width || ctx.spec?.view?.width) || 1024, M.z, Number(o.maxTiles) || 64);
                const tiles = tileCover(b, z).map(t => ({...t, href: deps.tileUrl(bg, t.z, t.x, t.y) || ''})).filter(t => t.href);
                return fcOf([], M, {image: {kind: 'tiles', bg, label: T(M.label), z, tiles, attribution: M.attribution, licence: M.licence, url: M.url}});
            }};

        /** « placer à l'adresse » pour la source « famille » du moteur (registerPlacer) : seulement si params.atAddress ;
         *  un point exact (base, BAN au numéro) remplace le point de la commune ; rue seule + unknown 'mid' : le point de la rue, marqué ≈ */
        async function placer(features, {params = {}} = {}) {
            if (!params.atAddress || !Array.isArray(features) || !features.length) return features;
            const r = await deps.api('cl_places', {geocode: 1, online: params.online === false || deps.kiosk?.() ? 0 : 1}).catch(() => null);
            if (!r?.items) return features;
            const by = new Map(r.items.filter(i => i.kind === 'event').map(i => [i.id, i])), unknown = UNKNOWN.includes(params.unknown) ? params.unknown : 'mid';
            return features.map(f => {
                const p = f.properties || {}, it = by.get(Number(p.id)); if (p.precise || !it || !Number.isFinite(num(it.lat))) return f;
                if (it.precision === 'exact') return {...f, geometry: {type: 'Point', coordinates: [Number(it.lon), Number(it.lat)]}, properties: {...p, atAddress: true, approx: false, via: it.via}};
                if (it.precision === 'street' && unknown === 'mid') return {...f, geometry: {type: 'Point', coordinates: [Number(it.lon), Number(it.lat)]}, properties: {...p, atAddress: true, approx: true, via: it.via, label: `≈ ${p.label || it.street}`}};
                return f;
            });
        }
        /** la vieille carte en calques « image » du moteur (un par tuile : style.href + style.bbox), à poser sous les autres */
        async function oldMapImageLayers(bbox, {bg = 'etatmajor', width = 1024, opacity = 0.6} = {}) {
            const fc = await oldMap.load({bbox, width, params: {bg}});
            return (fc.image?.tiles || []).map((t, i) => ({id: `vp-${bg}-${t.z}-${t.x}-${t.y}`, type: 'image', name: i ? `${fc.image.label} (${i + 1})` : fc.image.label, source: null, visible: true, locked: true, opacity, blend: 'normal',
                style: {href: t.href, bbox: t.bbox, fit: 'fill', attribution: fc.image.attribution}}));
        }
        Object.defineProperty(oldMap, 'imageLayers', {value: oldMapImageLayers, enumerable: false});
        Object.defineProperty(family, 'placer', {value: placer, enumerable: false});
        return {
            arr_plm: arrSource('arr_plm', ''), arr_paris: arrSource('arr_paris', 'Paris'), arr_lyon: arrSource('arr_lyon', 'Lyon'), arr_marseille: arrSource('arr_marseille', 'Marseille'),
            osm_streets: osmLayer('street', T('Rues (avenues, rues, chemins)')), osm_water: osmLayer('water', T('Eau (rivières, canaux, étangs)')), osm_parks: osmLayer('park', T('Parcs et bois')), osm_boundary: osmLayer('boundary', T('Limite de la commune')),
            osm_rail: osmLayer('rail', T('Voies ferrées et gares')), osm_buildings: osmLayer('building', T('Bâtiments')), osm_poi: osmLayer('poi', T('Lieux de culte, cimetières, écoles')),
            famille_adresses: family, rues_ancetres: ancestorsStreets, vieux_plan: oldMap,
        };
    }

    /* ═════════════ l'enregistrement auprès du moteur (qu'il soit là avant ou après) ═════════════ */
    function installRegistration(ext, defs, {timers = true} = {}) {
        const pending = ext.carteLibrePending = Array.isArray(ext.carteLibrePending) ? ext.carteLibrePending : [];
        const done = new Set();
        Object.entries(defs).forEach(([k, d]) => { if (!pending.some(([pk]) => pk === k)) pending.push([k, d]); });
        function flush() {
            const cl = ext.carteLibre; if (!cl || typeof cl.registerSource !== 'function') return false;
            if (!done.has('@placer') && typeof cl.registerPlacer === 'function' && defs.famille_adresses?.placer) { cl.registerPlacer(defs.famille_adresses.placer); done.add('@placer'); }
            while (pending.length) {
                const [k, d] = pending.shift();
                if (done.has(k) || (cl.sources && Object.prototype.hasOwnProperty.call(cl.sources, k))) continue;
                try { cl.registerSource(k, d); done.add(k); } catch (e) { if (typeof console !== 'undefined') console.error(e); }
            }
            return true;
        }
        if (!flush() && timers) {
            const on = () => { if (flush()) stop(); };
            let tries = 0; const iv = setInterval(() => { on(); if (++tries > 300) clearInterval(iv); }, 200);
            const stop = () => { clearInterval(iv); if (typeof document !== 'undefined') document.removeEventListener('lcnda:carte-libre-ready', on); if (typeof root.removeEventListener === 'function') root.removeEventListener('lcnda:carte-libre-ready', on); };
            if (typeof document !== 'undefined') { document.addEventListener('lcnda:carte-libre-ready', on); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', on, {once: true}); }
            if (typeof root.addEventListener === 'function') root.addEventListener('lcnda:carte-libre-ready', on);
        }
        return {flush, pending, done};
    }

    const core = {fold, streetKey, ownStreetKey, arrCodeFromText, decodeTopo, inFeature, arrOf, countByArr, lineMiddle, lineLength, streetIndex, oldNameOf, addOldNames, addressKeys,
        placeItems, familyStreets, zoomFor, tileCover, OLD_MAPS, CITY, makeSources, installRegistration};
    if (typeof module === 'object' && module.exports) { module.exports = core; return; }

    /* ═════════════ dans la page ═════════════ */
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {};
    const kiosk = () => !!(root.document?.body?.classList.contains('is-kiosk') || root.document?.body?.classList.contains('ms-on'));
    const fetchJson = url => fetch(url, {credentials: 'same-origin'}).then(r => { if (!r.ok) throw new Error(T('Fichier introuvable : {f}', {f: url.split('?')[0]})); return r.json(); });
    const defs = makeSources({
        api: (action, params) => A().api(action, params),
        kiosk,
        loadArr: () => fetchJson('assets/data/geo/fr-arrondissements-plm.json?v=1'),
        loadParis: () => (BR()?.load ? BR().load('paris').then(P => (BR().prepareParis ? BR().prepareParis(P) : P)).catch(() => null) : Promise.resolve(null)),
        tileUrl: (bg, z, x, y) => (A().mapTileUrl ? A().mapTileUrl(bg, z, x, y) : ''),
    });
    const reg = installRegistration(ext, defs);
    ext.carteLibreSources = {...core, defs, flush: reg.flush, pending: reg.pending};
})(typeof window !== 'undefined' ? window : globalThis);
