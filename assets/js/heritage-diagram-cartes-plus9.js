/* LCNDA — 🗺️ Cartes en plus (vague 9), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes :
 *  🚩 flagmap  — Carte aux drapeaux : chaque zone (pays, États des États-Unis, provinces, régions, départements, Länder… tous les
 *                niveaux des cartes de Graphiques) remplie par un drapeau, découpé à la forme de la zone (clipPath + image
 *                « slice »), avec la légende « Drapeaux présents ». Trois façons : (1) le pays d'origine le plus fréquent de ceux
 *                qui ont vécu, se sont mariés ou sont morts dans la zone (le 2e en petit dans un coin) ; (2) le drapeau de chaque
 *                zone (pays : flag-icons livré avec l'app ; États, provinces, régions… : les packs de drapeaux installés de
 *                🔎 Enquête photo → 🖼 Galeries → 🚩 Drapeaux, sinon « drapeau non installé ») ; (3) à la main (un drapeau par zone).
 *                Les images sont mises dans le dessin (data:) : l'export SVG / PNG / PDF les garde, rien n'est demandé en ligne.
 *  🥾 gpstrack — Parcours GPS : traces et points lus dans le navigateur (GPX 1.0/1.1, KML, KMZ, GeoJSON, TCX, FIT, IGC, NMEA 0183,
 *                OziExplorer .plt/.wpt, OSM, WKT, CSV/TSV, historique des positions Google (Takeout), photos JPEG avec position
 *                EXIF, coordonnées collées : décimales, DMS, degrés-minutes, liens Google Maps, geo:, Plus Codes) ; simplifiés
 *                (Douglas–Peucker, ≤ 5 000 points par parcours) ; tracé coloré (une couleur, vitesse, altitude, heure), départ ●
 *                et arrivée ⚑, bornes kilométriques, repères (reliés si on veut à une personne ou un lieu de la base), profil
 *                d'altitude, distance, D+ / D−, durée, vitesse. « Depuis l'app » : l'itinéraire d'une vie, les lieux de la famille.
 * Fonds, projections, cadrages : ceux des cartes de Graphiques (ext.diagramCartes ; drawBase : le 🗺 fond de ⚙️ Personnaliser
 * s'applique, relief, Cassini, État-major compris). Données de l'app : api.php?action=cartes_plus9 (lib/cartes_plus9.php) — jamais
 * un vivant ni une fiche confidentielle (filtrés côté serveur). Les fichiers GPS ne quittent jamais l'ordinateur.
 * Test : tests/test-diagramme-cartes-plus9.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2; if (!P2) return;
    const {T, esc, num, clamp, r1, r2, fmt, fold, rows, str, C, pl, tip, opt, optN, yearOf, KM, frame, emptyMsg, pane: pane0, bindGo, sel, val, startId, personField, pickedId,
        mapOpts, COMMON, REC, i18n, A, DR, GC, color} = P2.H;
    const K = DR.KINDS;
    const pane = (...a) => { presets(); return pane0(...a); };
    const get9 = q => A().api('cartes_plus9', q);
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const kiosk = () => typeof document !== 'undefined' && (document.body?.classList.contains('is-kiosk') || !!window.LCNDA_GUEST);
    const PAL = ['#e8590c', '#1f6fd1', '#2f9e44', '#c2255c', '#7b4fb0', '#0e7f99', '#d9480f', '#495057'];
    let seq = 0;

    /* ═════════ Ce qui se charge à part (drapeaux, packs) : une fois, le dessin se refait tout seul ═════════ */
    const DATA = new Map(), waiting = new Map(); let wseq = 0;
    function want(key, loader) {
        const hit = DATA.get(key); if (hit && 'data' in hit) return hit.data; if (hit) return null;
        const promise = Promise.resolve().then(loader).then(d => { DATA.set(key, {data: d}); redraw(); return d; }).catch(e => { DATA.set(key, {data: null, error: String(e?.message || e)}); redraw(); return null; });
        DATA.set(key, {promise}); return null;
    }
    const isReady = key => { const h = DATA.get(key); return !!h && 'data' in h; };
    async function load(key, loader) { want(key, loader); const h = DATA.get(key); if (h?.promise) await h.promise; return DATA.get(key)?.data ?? null; }
    function waitSvg(spec, W, msg) {
        const tok = 'p9w' + (++wseq); waiting.set(tok, {spec: clone(spec), width: W + 32}); if (waiting.size > 200) waiting.delete(waiting.keys().next().value);
        const h = Math.round(W * .62);
        return {h, svg: `<g data-p9-wait="${tok}"><rect width="${r1(W)}" height="${h}" rx="10" fill="#eef2f6"/>${T(W / 2, h / 2, msg, {anchor: 'middle', size: Math.max(11, W / 40), fill: '#667'})}</g>`};
    }
    function redraw() {
        clearTimeout(redraw.t); redraw.t = setTimeout(() => {
            if (typeof document === 'undefined') return;
            document.querySelectorAll('[data-p9-wait]').forEach(el => { const tok = el.getAttribute('data-p9-wait'), w = waiting.get(tok), root = el.closest('svg'); if (!w || !root?.parentNode) return; waiting.delete(tok); try { root.outerHTML = DR.svg(w.spec, w.width); } catch (_) {} });
        }, 30);
    }
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    function b64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 3) { const a = u8[i], b = u8[i + 1], c = u8[i + 2], n = (a << 16) | ((b || 0) << 8) | (c || 0); s += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < u8.length ? B64[(n >> 6) & 63] : '=') + (i + 2 < u8.length ? B64[n & 63] : '='); } return s; }
    const utf8 = s => new TextEncoder().encode(String(s));
    const IMG_OK = /^data:image\/(png|jpeg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
    /** un SVG ou une image trop lourde → une petite image PNG (dans le navigateur seulement ; sinon telle quelle) */
    async function shrink(url, max = 40000) {
        if (url.length <= max || typeof document === 'undefined' || typeof Image === 'undefined') return url;
        try { const im = new Image(); im.src = url; await im.decode(); const w = 192, h = Math.max(1, Math.round(w * (im.naturalHeight || 3) / (im.naturalWidth || 4)));
            const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(im, 0, 0, w, h); const out = cv.toDataURL('image/png'); return IMG_OK.test(out) && out.length < url.length ? out : url; } catch (_) { return url; }
    }
    /** l'image d'un drapeau en data: (rien n'est lu ailleurs que dans l'app) + son rapport largeur / hauteur */
    function aspectOf(url) {
        const m = /^data:image\/svg\+xml;base64,/.test(url) ? (() => { try { return String.fromCharCode(...b64dec(url.slice(26, 26 + 1400))); } catch (_) { return ''; } })() : '';
        const vb = m.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i); return vb && Number(vb[1]) > 0 && Number(vb[2]) > 0 ? Number(vb[1]) / Number(vb[2]) : 1.5;
    }
    function b64dec(s) { s = s.replace(/[^A-Za-z0-9+/]/g, ''); s = s.slice(0, s.length - (s.length % 4)); const out = []; for (let i = 0; i < s.length; i += 4) { const n = (B64.indexOf(s[i]) << 18) | (B64.indexOf(s[i + 1]) << 12) | (B64.indexOf(s[i + 2]) << 6) | B64.indexOf(s[i + 3]); out.push((n >> 16) & 255, (n >> 8) & 255, n & 255); } return out; }

    /* ═══════════════════════════ 🥾 PARCOURS GPS : la lecture des fichiers (ici, dans le navigateur) ═══════════════════════════ */
    const FILE_MAX = 20 * 1024 * 1024, STORE_MAX = 1200000, MAXPTS = 5000, RAW_MAX = 3000000;
    const FORMATS = 'GPX (Strava, Komoot, Wikiloc, Garmin…), KML et KMZ (Google Earth), GeoJSON, TCX et FIT (Garmin), IGC (parapente, vol à voile), NMEA 0183, OziExplorer (.plt, .wpt), OSM, WKT, CSV ou TSV (latitude, longitude, altitude, heure, nom), l’historique des positions Google (Takeout), des photos JPEG avec leur position, ou des coordonnées collées (45°16′N 1°46′E, 45.27, 1.77, liens Google Maps, geo:, Plus Codes)';
    const bad = msg => { const e = new Error(i18n(msg)); e.p9 = true; return e; };
    const okLL = (lat, lon) => Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);
    const nOrNull = v => { if (v === null || v === undefined || String(v).trim() === '') return null; const x = Number(String(v).trim().replace(',', '.')); return Number.isFinite(x) ? x : null; };
    /** une heure écrite → millisecondes (UTC si rien n'est dit), null sinon */
    function timeOf(v) {
        if (v === null || v === undefined) return null;
        if (typeof v === 'number') return Number.isFinite(v) ? (v > 1e11 ? v : v * 1000) : null;
        let s = String(v).trim(); if (!s) return null;
        if (/^\d{10}(\.\d+)?$/.test(s)) return Number(s) * 1000; if (/^\d{13}$/.test(s)) return Number(s);
        let m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/); // 12/06/2024 10:15 (jour d'abord)
        if (m) return Date.UTC(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
        m = s.match(/^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/); if (m) return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]); // EXIF
        if (/^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) s = s.replace(' ', 'T') + 'Z';
        if (/^\d{4}-\d{2}-\d{2}$/.test(s)) s += 'T00:00:00Z';
        const t = Date.parse(s); return Number.isFinite(t) && t > -6e13 && t < 7e12 ? t : null;
    }

    /* ── un petit lecteur XML (sans entités externes ni scripts : rien n'est exécuté) ── */
    const ENT = {lt: '<', gt: '>', amp: '&', quot: '"', apos: "'"};
    const ent = s => s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, k) => k[0] === '#' ? (() => { const c = k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10); return c > 0 && c < 0x110000 ? String.fromCodePoint(c) : ''; })() : ENT[k.toLowerCase()] ?? m);
    const local = n => n.replace(/^.*:/, '').toLowerCase();
    function xml(s) {
        const root = {n: '#', a: {}, c: [], t: ''}, st = [root]; let m, count = 0;
        const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<[?!][^>]*>|<\/\s*([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
        while ((m = re.exec(s))) {
            const cur = st[st.length - 1];
            if (m[1] !== undefined) cur.t += m[1];
            else if (m[2]) { const nm = local(m[2]); for (let i = st.length - 1; i > 0; i--) if (st[i].n === nm) { st.length = i; break; } }
            else if (m[3]) {
                const a = {}; (m[4] || '').replace(/([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g, (x, k, q, v1, v2) => { a[local(k)] = ent(v1 ?? v2 ?? ''); return ''; });
                const node = {n: local(m[3]), a, c: [], t: ''}; cur.c.push(node); if (++count > RAW_MAX * 2) throw bad('Ce fichier a trop de points.');
                if (!m[5]) st.push(node);
            } else if (m[6] !== undefined && cur !== root) cur.t += ent(m[6]);
        }
        return root;
    }
    const kids = (n, name) => (n?.c || []).filter(x => x.n === name);
    const kid = (n, name) => (n?.c || []).find(x => x.n === name) || null;
    const txt = n => (n?.t || '').trim();
    function desc(n, name) { const out = [], walk = x => { for (const y of x.c) { if (y.n === name) out.push(y); else walk(y); } }; walk(n); return out; }
    const P = (lon, lat, ele = null, t = null) => [Number(lon), Number(lat), ele === null || ele === undefined || !Number.isFinite(Number(ele)) ? null : Number(ele), t];

    function fromGpx(root) {
        const g = desc(root, 'gpx')[0] || root, tracks = [], wpts = [];
        const pt = n => P(nOrNull(n.a.lon), nOrNull(n.a.lat), nOrNull(txt(kid(n, 'ele'))), timeOf(txt(kid(n, 'time'))));
        desc(g, 'trk').forEach((trk, i) => tracks.push({name: txt(kid(trk, 'name')) || i18n('Parcours {n}', {n: String(i + 1)}), segs: kids(trk, 'trkseg').map(s => kids(s, 'trkpt').map(pt))}));
        desc(g, 'rte').forEach((r, i) => tracks.push({name: txt(kid(r, 'name')) || i18n('Itinéraire {n}', {n: String(i + 1)}), segs: [kids(r, 'rtept').map(pt)]}));
        kids(g, 'wpt').forEach(w => { const p = pt(w); wpts.push({name: txt(kid(w, 'name')) || txt(kid(w, 'desc')), lon: p[0], lat: p[1], ele: p[2], t: p[3], desc: txt(kid(w, 'desc'))}); });
        return {tracks, wpts};
    }
    const kmlCoords = s => String(s || '').trim().split(/\s+/).map(c => { const [lo, la, el] = c.split(','); return P(nOrNull(lo), nOrNull(la), nOrNull(el), null); });
    function fromKml(root) {
        const tracks = [], wpts = [];
        desc(root, 'placemark').forEach((pm, i) => {
            const name = txt(kid(pm, 'name')) || i18n('Parcours {n}', {n: String(i + 1)}), segs = [];
            desc(pm, 'linestring').forEach(ls => segs.push(kmlCoords(txt(kid(ls, 'coordinates')))));
            desc(pm, 'track').forEach(tr => { const when = kids(tr, 'when').map(w => timeOf(txt(w))), co = kids(tr, 'coord'); segs.push(co.map((c, j) => { const [lo, la, el] = txt(c).split(/\s+/); return P(nOrNull(lo), nOrNull(la), nOrNull(el), when[j] ?? null); })); });
            if (segs.length) tracks.push({name, segs});
            const t = timeOf(txt(desc(pm, 'when')[0]));
            desc(pm, 'point').forEach(pt => { const [p] = kmlCoords(txt(kid(pt, 'coordinates'))); if (p) wpts.push({name: txt(kid(pm, 'name')), lon: p[0], lat: p[1], ele: p[2], t: segs.length ? null : t, desc: txt(kid(pm, 'description')).replace(/<[^>]*>/g, ' ').slice(0, 200)}); });
        });
        return {tracks, wpts};
    }
    function fromTcx(root) {
        const tracks = [], wpts = [];
        [...desc(root, 'activity'), ...desc(root, 'course')].forEach((a, i) => {
            const name = txt(kid(a, 'name')) || txt(kid(a, 'id')) || i18n('Parcours {n}', {n: String(i + 1)});
            const segs = desc(a, 'track').map(tr => kids(tr, 'trackpoint').map(tp => { const pos = kid(tp, 'position'); return pos ? P(nOrNull(txt(kid(pos, 'longitudedegrees'))), nOrNull(txt(kid(pos, 'latitudedegrees'))), nOrNull(txt(kid(tp, 'altitudemeters'))), timeOf(txt(kid(tp, 'time')))) : null; }).filter(Boolean));
            if (segs.length) tracks.push({name, segs});
            kids(a, 'coursepoint').forEach(cp => { const pos = kid(cp, 'position'); if (pos) wpts.push({name: txt(kid(cp, 'name')), lat: nOrNull(txt(kid(pos, 'latitudedegrees'))), lon: nOrNull(txt(kid(pos, 'longitudedegrees'))), ele: nOrNull(txt(kid(cp, 'altitudemeters'))), t: timeOf(txt(kid(cp, 'time')))}); });
        });
        return {tracks, wpts};
    }
    function fromOsm(root) {
        const o = desc(root, 'osm')[0] || root, nodes = new Map(), used = new Set(), tracks = [], wpts = [];
        const tagOf = (n, k) => kids(n, 'tag').find(t => t.a.k === k)?.a.v || '';
        kids(o, 'node').forEach(n => nodes.set(n.a.id, n));
        kids(o, 'way').forEach((w, i) => { const pts = kids(w, 'nd').map(nd => { used.add(nd.a.ref); const n = nodes.get(nd.a.ref); return n ? P(nOrNull(n.a.lon), nOrNull(n.a.lat), nOrNull(tagOf(n, 'ele'))) : null; }).filter(Boolean);
            if (pts.length > 1) tracks.push({name: tagOf(w, 'name') || i18n('Chemin {n}', {n: String(i + 1)}), segs: [pts]}); });
        nodes.forEach((n, id) => { const nm = tagOf(n, 'name'); if (nm && !used.has(id)) wpts.push({name: nm, lat: nOrNull(n.a.lat), lon: nOrNull(n.a.lon), ele: nOrNull(tagOf(n, 'ele'))}); });
        return {tracks, wpts};
    }
    function fromGeoJson(j) {
        const tracks = [], wpts = [];
        const feats = j.type === 'FeatureCollection' ? (Array.isArray(j.features) ? j.features : []) : j.type === 'Feature' ? [j] : [{type: 'Feature', geometry: j, properties: {}}];
        const cp = (c, t) => Array.isArray(c) ? P(nOrNull(c[0]), nOrNull(c[1]), nOrNull(c[2]), timeOf(t ?? null)) : null;
        feats.forEach((f, i) => {
            const pr = f?.properties && typeof f.properties === 'object' ? f.properties : {}, name = str(pr.name ?? pr.title ?? pr.Name ?? pr.nom, 120);
            const times = pr.coordTimes || pr.coordinateProperties?.times || pr.times || null;
            const geo = (g, k = 0) => {
                if (!g || typeof g !== 'object') return;
                if (g.type === 'GeometryCollection') return (g.geometries || []).forEach((x, n) => geo(x, n));
                const c = g.coordinates;
                if (g.type === 'LineString') { const tt = Array.isArray(times?.[0]) ? times[k] : times; return add([(c || []).map((x, n) => cp(x, tt?.[n]))]); }
                if (g.type === 'MultiLineString') return add((c || []).map((ln, a) => (ln || []).map((x, n) => cp(x, Array.isArray(times?.[a]) ? times[a][n] : null))));
                if (g.type === 'Point') { const p = cp(c, pr.time ?? pr.date ?? pr.timestamp); if (p) wpts.push({name, lon: p[0], lat: p[1], ele: p[2], t: p[3], desc: str(pr.description ?? pr.desc, 200)}); return; }
                if (g.type === 'MultiPoint') (c || []).forEach(x => { const p = cp(x); if (p) wpts.push({name, lon: p[0], lat: p[1], ele: p[2], t: null}); });
            };
            const segs = [], add = s => segs.push(...s);
            geo(f?.geometry); if (segs.length) tracks.push({name: name || i18n('Parcours {n}', {n: String(i + 1)}), segs});
        });
        return {tracks, wpts};
    }
    /** « 48.85°, 2.35° », « geo:48.85,2.35 » (historique Google sur téléphone) */
    const llText = s => { const m = String(s || '').match(/(-?\d+(?:\.\d+)?)°?\s*,\s*(-?\d+(?:\.\d+)?)/); return m ? [Number(m[2]), Number(m[1])] : null; };
    const e7 = (o, a, b) => { const la = Number(o?.[a]), lo = Number(o?.[b]); return Number.isFinite(la) && Number.isFinite(lo) ? [lo / 1e7, la / 1e7] : null; };
    function fromTakeout(j) {
        const tracks = [], wpts = [], name = i18n('Historique des positions');
        if (Array.isArray(j.locations)) { // Records.json
            const pts = j.locations.map(l => { const c = e7(l, 'latitudeE7', 'longitudeE7'); return c ? P(c[0], c[1], nOrNull(l.altitude), timeOf(l.timestamp ?? (l.timestampMs ? Number(l.timestampMs) : null))) : null; }).filter(Boolean);
            pts.sort((a, b) => (a[3] ?? 0) - (b[3] ?? 0)); if (pts.length) tracks.push({name, segs: [pts]});
        }
        const segs = [];
        (Array.isArray(j.timelineObjects) ? j.timelineObjects : []).forEach(o => { // Semantic Location History
            const a = o.activitySegment, v = o.placeVisit;
            if (a) { let pts = (a.simplifiedRawPath?.points || []).map(p => { const c = e7(p, 'latE7', 'lngE7'); return c ? P(c[0], c[1], null, timeOf(p.timestamp ?? (p.timestampMs ? Number(p.timestampMs) : null))) : null; }).filter(Boolean);
                if (pts.length < 2) pts = [e7(a.startLocation, 'latitudeE7', 'longitudeE7'), ...(a.waypointPath?.waypoints || []).map(w => e7(w, 'latE7', 'lngE7')), e7(a.endLocation, 'latitudeE7', 'longitudeE7')].filter(Boolean).map(c => P(c[0], c[1]));
                if (pts.length > 1) { pts[0][3] ??= timeOf(a.duration?.startTimestamp ?? (a.duration?.startTimestampMs ? Number(a.duration.startTimestampMs) : null)); pts[pts.length - 1][3] ??= timeOf(a.duration?.endTimestamp ?? null); segs.push(pts); } }
            if (v) { const c = e7(v.location, 'latitudeE7', 'longitudeE7'); if (c) wpts.push({name: str(v.location?.name || v.location?.address, 120), lon: c[0], lat: c[1], t: timeOf(v.duration?.startTimestamp ?? (v.duration?.startTimestampMs ? Number(v.duration.startTimestampMs) : null))}); }
        });
        const sem = Array.isArray(j.semanticSegments) ? j.semanticSegments : Array.isArray(j) ? j : [];
        sem.forEach(o => { // Timeline.json (téléphone)
            if (Array.isArray(o?.timelinePath)) { const t0 = timeOf(o.startTime); const pts = o.timelinePath.map(p => { const c = llText(p.point); return c ? P(c[0], c[1], null, timeOf(p.time) ?? (t0 !== null && Number.isFinite(Number(p.durationMinutesOffsetFromStartTime)) ? t0 + Number(p.durationMinutesOffsetFromStartTime) * 60000 : null)) : null; }).filter(Boolean); if (pts.length > 1) segs.push(pts); }
            const vc = o?.visit?.topCandidate; if (vc) { const c = llText(vc.placeLocation?.latLng ?? vc.placeLocation); if (c) wpts.push({name: str(vc.semanticType && vc.semanticType !== 'UNKNOWN' ? vc.semanticType : i18n('Visite'), 60), lon: c[0], lat: c[1], t: timeOf(o.startTime)}); }
            const ac = o?.activity; if (ac?.start && ac?.end) { const a = llText(ac.start.latLng ?? ac.start), b = llText(ac.end.latLng ?? ac.end); if (a && b) segs.push([P(a[0], a[1], null, timeOf(o.startTime)), P(b[0], b[1], null, timeOf(o.endTime))]); }
        });
        if (segs.length) { segs.sort((a, b) => (a[0][3] ?? 0) - (b[0][3] ?? 0)); tracks.push({name: i18n('Mes trajets (historique Google)'), segs}); }
        return {tracks, wpts};
    }

    /* ── CSV, TSV, point-virgule : colonnes reconnues par leur nom (français compris), sinon lat, lon, alt, heure, nom ── */
    const COLS = {lat: /^(lat|latitude|latitud|breite|y|lat deg)$/, lon: /^(lon|lng|long|longitude|longitud|laenge|lange|x|lon deg)$/, ele: /^(ele|elevation|alt|altitude|altitud|hoehe|height|hauteur|z)( m| metres| meters)?$/,
        time: /^(time|datetime|timestamp|heure|horodatage|date heure|date et heure|utc|zeit|hora)( utc)?$/, date: /^(date|jour|datum|fecha)$/, name: /^(name|nom|label|titre|title|description|desc|lieu|nombre)$/, track: /^(track|trace|parcours|segment|trk|route)( name| nom)?$/, type: /^(type)$/};
    function splitLine(l, d) { const out = []; let cur = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (q) { if (ch === '"') { if (l[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; } else if (ch === '"') q = true; else if (ch === d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(x => x.trim()); }
    function fromCsv(text) {
        const lines = text.split(/\r?\n/).filter(l => l.trim() && !l.trim().startsWith('#'));
        if (!lines.length) return null;
        const head = lines.slice(0, 6), dl = ['\t', ';', ',', '|'].find(d => { const n = head.map(l => splitLine(l, d).length); return n[0] >= 2 && n.every(x => x === n[0]); });
        if (!dl) return null;
        const h0 = splitLine(lines[0], dl).map(x => fold(x)), idx = {}; let start = 1;
        Object.entries(COLS).forEach(([k, re]) => { const i = h0.findIndex(x => re.test(x)); if (i >= 0) idx[k] = i; });
        if (idx.lat === undefined || idx.lon === undefined) { // sans en-tête : lat, lon[, alt][, heure][, nom]
            const f = splitLine(lines[0], dl); if (!(nOrNull(f[0]) !== null && nOrNull(f[1]) !== null)) return null;
            Object.assign(idx, {lat: 0, lon: 1}); start = 0;
            f.slice(2).forEach((v, j) => { const i = j + 2; if (idx.ele === undefined && idx.time === undefined && nOrNull(v) !== null) idx.ele = i; else if (idx.time === undefined && timeOf(v) !== null) idx.time = i; else if (idx.name === undefined && v) idx.name = i; });
        }
        const deci = v => dl === ',' ? nOrNull(v) : nOrNull(String(v).replace(',', '.'));
        const groups = new Map(), wpts = [];
        lines.slice(start).forEach(l => {
            const f = splitLine(l, dl), la = deci(f[idx.lat]), lo = deci(f[idx.lon]); if (la === null || lo === null) return;
            const t = idx.time !== undefined ? timeOf(idx.date !== undefined ? `${f[idx.date]} ${f[idx.time]}` : f[idx.time]) : idx.date !== undefined ? timeOf(f[idx.date]) : null;
            const name = idx.name !== undefined ? str(f[idx.name], 120) : '', ele = idx.ele !== undefined ? deci(f[idx.ele]) : null;
            if (idx.type !== undefined && /^(wpt|waypoint|point|repere|poi)$/.test(fold(f[idx.type]))) { wpts.push({name, lat: la, lon: lo, ele, t}); return; }
            const g = idx.track !== undefined ? str(f[idx.track], 80) : ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push({p: P(lo, la, ele, t), name});
        });
        const tracks = [];
        groups.forEach((list, g) => {
            // tous nommés et peu nombreux, sans heure : une liste de lieux (des repères), pas un parcours
            if (list.length <= 100 && list.every(x => x.name) && list.every(x => x.p[3] === null) && idx.track === undefined) { list.forEach(x => wpts.push({name: x.name, lon: x.p[0], lat: x.p[1], ele: x.p[2], t: null})); return; }
            tracks.push({name: g || i18n('Parcours'), segs: [list.map(x => x.p)]});
        });
        return {tracks, wpts};
    }
    /* ── NMEA 0183 : $GPGGA (heure, position, altitude) et $GPRMC (date) ── */
    function fromNmea(text) {
        const nm = (v, h) => { const x = Number(v); if (!Number.isFinite(x) || !v) return null; const d = Math.floor(x / 100), r = d + (x - d * 100) / 60; return /[SW]/.test(h) ? -r : r; };
        const ok = l => { const m = l.match(/^\$([^*]+)\*([0-9A-F]{2})\s*$/i); if (!m) return !l.includes('*'); let c = 0; for (const ch of m[1]) c ^= ch.charCodeAt(0); return c === parseInt(m[2], 16); };
        let day = null; const pts = new Map(), order = [];
        const at = (hms, f) => { const m = String(hms).match(/^(\d{2})(\d{2})(\d{2}(?:\.\d+)?)/); return m ? ((+m[1]) * 3600 + (+m[2]) * 60 + Number(m[3])) * 1000 : null; };
        text.split(/\r?\n/).map(l => l.trim()).filter(l => /^\$G[A-Z]{4},/.test(l) && ok(l)).forEach(l => {
            const f = l.replace(/\*.*$/, '').split(','), ty = f[0].slice(3);
            if (ty === 'RMC') { if (f[2] !== 'A') return; const d = f[9]?.match(/^(\d{2})(\d{2})(\d{2})$/); if (d) day = Date.UTC(2000 + Number(d[3]), Number(d[2]) - 1, Number(d[1])); const s = at(f[1]); const k = String(s);
                if (!pts.has(k)) { const la = nm(f[3], f[4]), lo = nm(f[5], f[6]); if (la !== null && lo !== null) { pts.set(k, P(lo, la, null, s !== null && day !== null ? day + s : null)); order.push(k); } } else if (day !== null && s !== null) pts.get(k)[3] = day + s; }
            if (ty === 'GGA') { if (f[6] === '0') return; const s = at(f[1]), k = String(s), la = nm(f[2], f[3]), lo = nm(f[4], f[5]); if (la === null || lo === null) return;
                const p = pts.get(k) || P(lo, la, null, s !== null && day !== null ? day + s : null); p[2] = nOrNull(f[9]); if (!pts.has(k)) { pts.set(k, p); order.push(k); } }
        });
        const list = order.map(k => pts.get(k)); return list.length ? {tracks: [{name: i18n('Parcours NMEA'), segs: [list]}], wpts: []} : null;
    }
    /* ── IGC (vol libre) : enregistrements B ── */
    function fromIgc(text) {
        const d = text.match(/HFDTE(?:DATE:)?(\d{2})(\d{2})(\d{2})/), base = d ? Date.UTC((Number(d[3]) < 80 ? 2000 : 1900) + Number(d[3]), Number(d[2]) - 1, Number(d[1])) : null;
        const pilot = (text.match(/HFPLT[^:]*:([^\r\n]*)/) || [])[1]?.trim(), pts = []; let last = -1, add = 0;
        text.split(/\r?\n/).forEach(l => { const m = l.match(/^B(\d{2})(\d{2})(\d{2})(\d{2})(\d{5})([NS])(\d{3})(\d{5})([EW])([AV])([-\d]\d{4})([-\d]\d{4})/); if (!m) return;
            const s = (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]); if (s < last) add += 86400; last = s;
            const la = (+m[4] + (+m[5]) / 60000) * (m[6] === 'S' ? -1 : 1), lo = (+m[7] + (+m[8]) / 60000) * (m[9] === 'W' ? -1 : 1), gps = Number(m[12]), baro = Number(m[11]);
            pts.push(P(lo, la, gps || baro || null, base !== null ? base + (s + add) * 1000 : null)); });
        return pts.length ? {tracks: [{name: pilot ? i18n('Vol de {who}', {who: pilot}) : i18n('Vol'), segs: [pts]}], wpts: []} : null;
    }
    /* ── OziExplorer : .plt (trace) et .wpt (points) ── */
    const ole = d => { const x = Number(d); return Number.isFinite(x) && x > 1 ? Math.round((x - 25569) * 86400000) : null; };
    const feet = v => { const x = Number(v); return Number.isFinite(x) && x !== -777 ? Math.round(x * .3048 * 10) / 10 : null; };
    function fromOzi(text) {
        const L = text.split(/\r?\n/);
        if (/^OziExplorer Track/i.test(L[0])) {
            const name = (L[4] || '').split(',')[3]?.trim() || i18n('Parcours'), segs = [[]];
            L.slice(6).forEach(l => { const f = l.split(','); if (f.length < 4) return; const la = nOrNull(f[0]), lo = nOrNull(f[1]); if (la === null || lo === null) return; if (f[2]?.trim() === '1' && segs[segs.length - 1].length) segs.push([]); segs[segs.length - 1].push(P(lo, la, feet(f[3]), ole(f[4]))); });
            return {tracks: [{name, segs}], wpts: []};
        }
        const wpts = []; L.slice(4).forEach(l => { const f = l.split(','); if (f.length < 5) return; const la = nOrNull(f[2]), lo = nOrNull(f[3]); if (la !== null && lo !== null) wpts.push({name: str(f[1], 80), lat: la, lon: lo, ele: feet(f[14]), t: ole(f[4]), desc: str(f[10], 120)}); });
        return {tracks: [], wpts};
    }
    /* ── WKT : LINESTRING, MULTILINESTRING, POINT, MULTIPOINT ── */
    function fromWkt(text) {
        const tracks = [], wpts = [], re = /(MULTILINESTRING|LINESTRING|MULTIPOINT|POINT)\s*(?:ZM|Z|M)?\s*(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))/gi; let m, k = 0;
        const pts = s => s.replace(/[()]/g, ' ').split(',').map(c => { const [x, y, z] = c.trim().split(/\s+/).map(Number); return P(x, y, Number.isFinite(z) ? z : null); });
        while ((m = re.exec(text))) {
            const ty = m[1].toUpperCase(), body = m[2].slice(1, -1);
            if (ty === 'LINESTRING') tracks.push({name: i18n('Parcours {n}', {n: String(++k)}), segs: [pts(body)]});
            else if (ty === 'MULTILINESTRING') tracks.push({name: i18n('Parcours {n}', {n: String(++k)}), segs: (body.match(/\([^()]*\)/g) || []).map(pts)});
            else pts(body).forEach(p => wpts.push({name: '', lon: p[0], lat: p[1], ele: p[2], t: null}));
        }
        return tracks.length || wpts.length ? {tracks, wpts} : null;
    }
    /* ── FIT (Garmin, binaire) : les messages « record » (position en semi-cercles, altitude, heure) et « course_point » ── */
    function fromFit(u8) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), hs = u8[0];
        if (u8.length < 14 || hs < 12 || hs > u8.length || String.fromCharCode(u8[8], u8[9], u8[10], u8[11]) !== '.FIT') throw bad('Fichier FIT illisible.');
        const end = Math.min(u8.length, hs + dv.getUint32(4, true)), defs = [], pts = [], wpts = []; let p = hs, lastTs = 0, guard = 0;
        const SIZE = {0: 1, 1: 1, 2: 1, 3: 2, 4: 2, 5: 4, 6: 4, 7: 1, 8: 4, 9: 8, 10: 1, 11: 2, 12: 4, 13: 1, 14: 8, 15: 8, 16: 8};
        const read = (q, size, bt, le) => { const b = bt & 0x1f;
            if (b === 7) { let s = ''; for (let i = 0; i < size && u8[q + i]; i++) s += String.fromCharCode(u8[q + i]); try { return new TextDecoder().decode(u8.subarray(q, q + s.length)); } catch (_) { return s; } }
            if (SIZE[b] !== size) return null;
            switch (b) { case 1: return dv.getInt8(q); case 0: case 2: case 10: case 13: return u8[q]; case 3: return dv.getInt16(q, le); case 4: case 11: return dv.getUint16(q, le); case 5: return dv.getInt32(q, le); case 6: case 12: return dv.getUint32(q, le); case 8: return dv.getFloat32(q, le); case 9: return dv.getFloat64(q, le); default: return null; } };
        const semi = v => (v === null || v === 0x7FFFFFFF || v === -0x80000000 ? null : v * 180 / 2147483648);
        while (p < end) {
            if (++guard > RAW_MAX) break;
            const h = u8[p++]; let local, ts = null;
            if (h & 0x80) { local = (h >> 5) & 3; const off = h & 0x1f; if (lastTs) { ts = (lastTs & ~0x1f) + off + (off < (lastTs & 0x1f) ? 0x20 : 0); lastTs = ts; } }
            else if (h & 0x40) {
                local = h & 0x0f; if (p + 5 > end) break;
                const le = u8[p + 1] === 0, gnum = dv.getUint16(p + 2, le), nf = u8[p + 4]; p += 5; const fields = [];
                for (let i = 0; i < nf; i++) { if (p + 3 > end) throw bad('Fichier FIT illisible.'); fields.push([u8[p], u8[p + 1], u8[p + 2]]); p += 3; }
                let devSize = 0; if (h & 0x20) { if (p >= end) break; const nd = u8[p++]; for (let i = 0; i < nd; i++) { if (p + 3 > end) throw bad('Fichier FIT illisible.'); devSize += u8[p + 1]; p += 3; } }
                defs[local] = {le, gnum, fields, devSize}; continue;
            } else local = h & 0x0f;
            const d = defs[local]; if (!d) throw bad('Fichier FIT illisible.');
            const rec = {}; for (const [n, size, bt] of d.fields) { if (p + size > end) { p = end; break; } rec[n] = read(p, size, bt, d.le); p += size; }
            p += d.devSize;
            if (rec[253] !== undefined && rec[253] !== null && rec[253] !== 0xFFFFFFFF) { ts = rec[253]; lastTs = ts; }
            const t = ts ? (ts + 631065600) * 1000 : null;
            if (d.gnum === 20) { const la = semi(rec[0]), lo = semi(rec[1]); if (la === null || lo === null) continue;
                const ea = rec[78] !== undefined && rec[78] !== null && rec[78] !== 0xFFFFFFFF ? rec[78] / 5 - 500 : rec[2] !== undefined && rec[2] !== null && rec[2] !== 0xFFFF ? rec[2] / 5 - 500 : null;
                pts.push(P(lo, la, ea === null ? null : Math.round(ea * 10) / 10, t)); }
            if (d.gnum === 32) { const la = semi(rec[2]), lo = semi(rec[3]); if (la !== null && lo !== null) wpts.push({name: str(rec[6], 80), lat: la, lon: lo, t}); }
        }
        return {tracks: pts.length ? [{name: i18n('Parcours FIT'), segs: [pts]}] : [], wpts};
    }
    /* ── EXIF : la position d'une photo JPEG (GPSLatitude, GPSLongitude, GPSAltitude, DateTimeOriginal) ── */
    function exifOf(u8) {
        if (u8[0] !== 0xFF || u8[1] !== 0xD8) return null;
        let p = 2;
        while (p + 4 <= u8.length) {
            if (u8[p] !== 0xFF) return null; const mk = u8[p + 1]; if (mk === 0xDA || mk === 0xD9) return null; const len = (u8[p + 2] << 8) | u8[p + 3];
            if (mk === 0xE1 && p + 10 <= u8.length && String.fromCharCode(...u8.subarray(p + 4, p + 8)) === 'Exif') return tiff(u8, p + 10, Math.min(u8.length, p + 2 + len));
            p += 2 + len;
        }
        return null;
    }
    function tiff(u8, s, e) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), le = u8[s] === 0x49, in_ = (o, n) => s + o >= s && s + o + n <= e;
        const u16 = o => (in_(o, 2) ? dv.getUint16(s + o, le) : null), u32 = o => (in_(o, 4) ? dv.getUint32(s + o, le) : null);
        const ifd = off => { const out = {}, n = u16(off); if (n === null || n > 500) return out;
            for (let i = 0; i < n; i++) { const o = off + 2 + i * 12, tag = u16(o), type = u16(o + 2), cnt = u32(o + 4); if (tag === null || cnt === null || cnt > 100000) continue; const sz = ({1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8}[type] || 1) * cnt; out[tag] = {type, cnt, at: sz <= 4 ? o + 8 : u32(o + 8)}; } return out; };
        const rat = (f, i = 0) => { if (!f || f.type !== 5) return null; const a = u32(f.at + i * 8), b = u32(f.at + i * 8 + 4); return a !== null && b ? a / b : null; };
        const ascii = f => { if (!f || f.type !== 2 || !in_(f.at, f.cnt)) return ''; let x = ''; for (let i = 0; i < f.cnt && u8[s + f.at + i]; i++) x += String.fromCharCode(u8[s + f.at + i]); return x; };
        const i0 = ifd(u32(4) ?? 0), gp = i0[0x8825] ? ifd(u32(i0[0x8825].at)) : {}, ex = i0[0x8769] ? ifd(u32(i0[0x8769].at)) : {};
        const dms = f => { const d = rat(f, 0), m = rat(f, 1), x = rat(f, 2); return d === null ? null : d + (m || 0) / 60 + (x || 0) / 3600; };
        let la = dms(gp[2]), lo = dms(gp[4]); if (la !== null && /S/i.test(ascii(gp[1]))) la = -la; if (lo !== null && /W/i.test(ascii(gp[3]))) lo = -lo;
        let ele = rat(gp[6]); if (ele !== null && gp[5] && u8[s + gp[5].at] === 1) ele = -ele;
        const t = timeOf(ascii(ex[0x9003]) || ascii(i0[0x0132]));
        return {lat: la, lon: lo, ele: ele === null ? null : Math.round(ele * 10) / 10, t};
    }
    /* ── KMZ : une archive zip ; le premier .kml, décompressé ici (DecompressionStream) ── */
    async function unzipKml(u8) {
        const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength); let p = 0;
        while (p + 30 <= u8.length && dv.getUint32(p, true) === 0x04034b50) {
            const flags = dv.getUint16(p + 6, true), method = dv.getUint16(p + 8, true); let size = dv.getUint32(p + 18, true); const nl = dv.getUint16(p + 26, true), xl = dv.getUint16(p + 28, true);
            const name = new TextDecoder().decode(u8.subarray(p + 30, p + 30 + nl)), at = p + 30 + nl + xl;
            if (flags & 8 && !size) { // taille écrite après les données : on la lit dans le répertoire central
                let c = -1; for (let i = u8.length - 46; i > at; i--) if (dv.getUint32(i, true) === 0x02014b50 && new TextDecoder().decode(u8.subarray(i + 46, i + 46 + dv.getUint16(i + 28, true))) === name) { c = i; break; } if (c < 0) break; size = dv.getUint32(c + 20, true); }
            if (at + size > u8.length) break;
            if (/\.kml$/i.test(name)) {
                const raw = u8.subarray(at, at + size);
                if (method === 0) return new TextDecoder().decode(raw);
                if (method === 8 && typeof DecompressionStream !== 'undefined') return new TextDecoder().decode(new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
                throw bad('Ce fichier KMZ ne peut pas être ouvert ici.');
            }
            p = at + size + (flags & 8 ? (dv.getUint32(at + size, true) === 0x08074b50 ? 16 : 12) : 0);
        }
        throw bad('Pas de fichier KML dans ce KMZ.');
    }

    /* ── des coordonnées tapées : décimales, DMS, DDM, N45 16.2 E1 46.5, Google Maps, geo:, Plus Codes ── */
    const PC = '23456789CFGHJMPQRVWX';
    function plusCode(code) {
        const c = code.toUpperCase().replace('+', '').replace(/0+$/, ''); if (c.length < 8 || [...c].some(ch => !PC.includes(ch))) return null;
        let la = -90, lo = -180, res = 20;
        for (let i = 0; i < Math.min(10, c.length); i += 2) { la += PC.indexOf(c[i]) * res; lo += PC.indexOf(c[i + 1] ?? '2') * res; if (i + 2 < Math.min(10, c.length)) res /= 20; }
        let rla = res, rlo = res;
        for (let i = 10; i < c.length; i++) { rla /= 5; rlo /= 4; const k = PC.indexOf(c[i]); la += Math.floor(k / 4) * rla; lo += (k % 4) * rlo; }
        return [lo + rlo / 2, la + rla / 2];
    }
    const HEM = {n: 'N', s: 'S', e: 'E', w: 'W', o: 'W', nord: 'N', sud: 'S', est: 'E', ouest: 'W', north: 'N', south: 'S', east: 'E', west: 'W'};
    /** une ligne → {lat, lon, ele, name} ou null */
    function coordOf(line) {
        const s = String(line || '').trim(); if (!s) return null;
        const out = (lat, lon, ele = null, name = '') => (okLL(lat, lon) ? {lat, lon, ele, name: str(name, 120)} : null);
        let m = s.match(/geo:\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)(?:\s*,\s*(-?\d+(?:\.\d+)?))?/i); if (m) return out(+m[1], +m[2], m[3] ? +m[3] : null, s.slice(0, m.index).replace(/[\s:–-]+$/, ''));
        if (/https?:\/\/|maps\./i.test(s)) {
            m = s.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) || s.match(/[@=](-?\d+(?:\.\d+)?)\s*(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i);
            if (m) return out(+m[1], +m[2], null, s.replace(/https?:\/\/\S+/g, '').trim()); return null;
        }
        m = s.match(/(^|\s)([23456789CFGHJMPQRVWX]{8}\+[23456789CFGHJMPQRVWX]{2,7})(\s|$)/i); if (m) { const c = plusCode(m[2]); return c ? out(c[1], c[0], null, (s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length)).trim()) : null; }
        const t = s.replace(/[″”“]|''|′′/g, '"').replace(/[′’`‘]/g, "'").replace(/[º˚]/g, '°');
        const toks = []; t.replace(/(-?\d+(?:[.,]\d+)?)|([A-Za-zÀ-ÿ]+)/g, (x, n, w, i) => { toks.push(n !== undefined ? {k: 'n', v: Number(n.replace(',', '.')), i, e: i + x.length} : {k: HEM[w.toLowerCase()] && (w.length === 1 ? /^[NSEWO]$/.test(w) || /^[nsewo]$/.test(w) : true) ? 'h' : 'w', v: HEM[w.toLowerCase()], i, e: i + x.length}); return x; });
        let j = toks.length; while (j > 0 && toks[j - 1].k !== 'w') j--;
        let tail = toks.slice(j), name = t.slice(0, tail[0]?.i ?? t.length);
        if (!tail.some(x => x.k === 'n')) { let k = 0; while (k < toks.length && toks[k].k !== 'w') k++; tail = toks.slice(0, k); name = t.slice(tail[k - 1]?.e ?? 0); }
        if (!tail.some(x => x.k === 'n')) return null;
        name = name.replace(/^[\s:,;–-]+|[\s:,;–(-]+$/g, '');
        const val3 = g => { if (!g.length || g.length > 3) return null; const [d, mi = 0, se = 0] = g; if (mi < 0 || mi >= 60 || se < 0 || se >= 60 || (g.length > 1 && !Number.isInteger(d))) return null; const a = Math.abs(d) + mi / 60 + se / 3600; return d < 0 || Object.is(d, -0) ? -a : a; };
        const hs = tail.filter(x => x.k === 'h');
        if (hs.length === 2) {
            const prefix = tail[0].k === 'h', groups = [[], []]; let g = prefix ? -1 : 0;
            tail.forEach(x => { if (x.k === 'h') { if (prefix) g++; else g++; } else if (g >= 0 && g < 2) groups[g].push(x.v); });
            const H = hs.map(x => x.v), v = groups.map(val3); if (v.some(x => x === null)) return null;
            const sign = (x, h) => (h === 'S' || h === 'W' ? -Math.abs(x) : Math.abs(x));
            const iLat = H.findIndex(h => h === 'N' || h === 'S'), iLon = H.findIndex(h => h === 'E' || h === 'W'); if (iLat < 0 || iLon < 0 || iLat === iLon) return null;
            return out(sign(v[iLat], H[iLat]), sign(v[iLon], H[iLon]), null, name);
        }
        if (hs.length) return null;
        const n = tail.map(x => x.v);
        if (n.length === 2 || n.length === 3) return out(n[0], n[1], n.length === 3 ? n[2] : null, name);
        if (n.length === 4) { const a = val3(n.slice(0, 2)), b = val3(n.slice(2)); return a === null || b === null ? null : out(a, b, null, name); }
        if (n.length === 6) { const a = val3(n.slice(0, 3)), b = val3(n.slice(3)); return a === null || b === null ? null : out(a, b, null, name); }
        return null;
    }
    function fromText(text) {
        const pts = [], wpts = []; let bad0 = 0;
        text.split(/\r?\n|;(?=\s*[A-Za-z]*\s*-?\d)/).map(l => l.trim()).filter(Boolean).forEach(l => { const c = coordOf(l); if (!c) { bad0++; return; } if (c.name) wpts.push({name: c.name, lat: c.lat, lon: c.lon, ele: c.ele, t: null}); else pts.push(P(c.lon, c.lat, c.ele)); });
        if (pts.length === 1) { wpts.push({name: '', lat: pts[0][1], lon: pts[0][0], ele: pts[0][2], t: null}); pts.length = 0; }
        return pts.length || wpts.length ? {tracks: pts.length ? [{name: i18n('Mes coordonnées'), segs: [pts]}] : [], wpts, skipped: bad0} : null;
    }

    /** le format, d'après le contenu (et le nom du fichier en dernier recours) */
    function detect(u8, name = '') {
        if (u8.length >= 4 && u8[0] === 0x50 && u8[1] === 0x4B && u8[2] === 3 && u8[3] === 4) return 'kmz';
        if (u8.length >= 12 && String.fromCharCode(u8[8], u8[9], u8[10], u8[11]) === '.FIT') return 'fit';
        if (u8[0] === 0xFF && u8[1] === 0xD8) return 'jpeg';
        const head = new TextDecoder().decode(u8.subarray(0, 4000)).replace(/^\uFEFF/, '').trim();
        if (head.startsWith('<')) { const r = (head.match(/<(?!\?|!)([A-Za-z_][\w.:-]*)/) || [])[1]; const n = r ? local(r) : ''; return n === 'gpx' ? 'gpx' : n === 'kml' ? 'kml' : n === 'trainingcenterdatabase' ? 'tcx' : n === 'osm' ? 'osm' : 'xml'; }
        if (head.startsWith('{') || head.startsWith('[')) return 'json';
        if (/^OziExplorer (Track|Waypoint)/i.test(head)) return 'ozi';
        if (/^B\d{13}[NS]\d{8}[EW]/m.test(head) || /^AX\w{2}|^HFDTE/m.test(head)) return 'igc';
        if (/^\$G[A-Z]{4},/m.test(head)) return 'nmea';
        if (/^\s*(GEOMETRYCOLLECTION\s*\(\s*)?(MULTI)?(LINESTRING|POINT)\s*(ZM|Z|M)?\s*\(/i.test(head)) return 'wkt';
        if (/\.(csv|tsv)$/i.test(name)) return 'csv';
        const first = head.split(/\r?\n/)[0] || ''; if (/[;\t]/.test(first) || (/,/.test(first) && /lat|lon|lng/i.test(first))) return 'csv';
        return 'text';
    }
    const FMT_NAME = {gpx: 'GPX', kml: 'KML', kmz: 'KMZ', tcx: 'TCX', osm: 'OSM', fit: 'FIT', igc: 'IGC', nmea: 'NMEA', ozi: 'OziExplorer', wkt: 'WKT', csv: 'CSV', json: 'GeoJSON', takeout: 'Google Takeout', jpeg: 'JPEG (EXIF)', text: 'texte'};
    /** un fichier (ou un texte collé) → {format, tracks, wpts} ; refuse ce qui est trop gros ou illisible, avec un message clair */
    async function parse(input, name = '') {
        let u8 = typeof input === 'string' ? utf8(input) : input instanceof Uint8Array ? input : new Uint8Array(input);
        if (u8.length > FILE_MAX) throw bad('Ce fichier est trop gros (plus de 20 Mo) : exporte une partie seulement du parcours.');
        if (!u8.length) throw bad('Ce fichier est vide.');
        let fmt = detect(u8, name), res = null;
        try {
            if (fmt === 'fit') res = fromFit(u8);
            else if (fmt === 'jpeg') { const e = exifOf(u8); if (!e || !okLL(e.lat, e.lon)) throw bad('Cette photo n’a pas de position GPS.'); res = {tracks: [], wpts: [{name: str(name, 80) || i18n('Photo'), ...e, photo: true}]}; }
            else {
                const text = fmt === 'kmz' ? await unzipKml(u8) : new TextDecoder().decode(u8).replace(/^\uFEFF/, '');
                if (fmt === 'kmz' || fmt === 'kml') res = fromKml(xml(text));
                else if (fmt === 'gpx') res = fromGpx(xml(text));
                else if (fmt === 'tcx') res = fromTcx(xml(text));
                else if (fmt === 'osm') res = fromOsm(xml(text));
                else if (fmt === 'xml') { const r = xml(text); res = desc(r, 'trkpt').length || desc(r, 'wpt').length ? fromGpx(r) : fromKml(r); }
                else if (fmt === 'json') { let j; try { j = JSON.parse(text); } catch (_) { throw bad('Ce fichier JSON est abîmé.'); }
                    const tk = j && (Array.isArray(j.locations) || Array.isArray(j.timelineObjects) || Array.isArray(j.semanticSegments) || (Array.isArray(j) && j.some(x => x && (x.timelinePath || x.visit || x.activity))));
                    if (tk) { fmt = 'takeout'; res = fromTakeout(j); } else if (j && typeof j === 'object' && j.type) res = fromGeoJson(j); else throw bad('Ce fichier JSON n’est ni du GeoJSON ni un historique des positions.'); }
                else if (fmt === 'ozi') res = fromOzi(text);
                else if (fmt === 'igc') res = fromIgc(text);
                else if (fmt === 'nmea') res = fromNmea(text);
                else if (fmt === 'wkt') res = fromWkt(text);
                else if (fmt === 'csv') { res = fromCsv(text); if (!res) { fmt = 'text'; res = fromText(text); } }
                else res = fromText(text) || fromCsv(text);
            }
        } catch (e) { if (e.p9) throw e; throw bad('Ce fichier est abîmé ou dans un format inconnu.'); }
        return clean(res, fmt);
    }
    /** les points hors des bornes (latitude ±90°, longitude ±180°, 0,0) sont écartés ; les noms coupés */
    function clean(res, fmt) {
        if (!res) throw bad('Aucune position trouvée dans ce fichier.');
        let n = 0; const tracks = (res.tracks || []).map(t => ({name: str(t.name, 120), segs: (t.segs || []).map(s => (s || []).filter(p => p && okLL(p[1], p[0]) && (++n <= RAW_MAX))).filter(s => s.length)})).filter(t => t.segs.length && t.segs.some(s => s.length > 1));
        if (n > RAW_MAX) throw bad('Ce fichier a trop de points.');
        const wpts = (res.wpts || []).filter(w => w && okLL(Number(w.lat), Number(w.lon))).slice(0, 2000).map(w => ({...w, name: str(w.name, 120), desc: str(w.desc, 200), lat: Number(w.lat), lon: Number(w.lon)}));
        if (!tracks.length && !wpts.length) throw bad('Aucune position trouvée dans ce fichier.');
        return {format: fmt, formatName: FMT_NAME[fmt] || fmt, tracks, wpts, skipped: res.skipped || 0};
    }

    /* ── les calculs : distance (haversine), D+ / D−, durée, vitesse ; simplification (Douglas–Peucker) ── */
    const hav = (a, b) => KM([a[0], a[1]], [b[0], b[1]]);
    /** D+ et D− : on ne compte un changement qu'au-delà de th mètres (le bruit du GPS ne s'additionne pas) */
    function climb(eles, th = 3) { let up = 0, down = 0, a = null; for (const e of eles) { if (e === null || !Number.isFinite(e)) continue; if (a === null) { a = e; continue; } if (e - a >= th) { up += e - a; a = e; } else if (a - e >= th) { down += a - e; a = e; } } return {up, down}; }
    function statsOf(segs) {
        let km = 0, up = 0, down = 0, t0 = null, t1 = null, n = 0, ele = false;
        segs.forEach(s => { for (let i = 0; i < s.length; i++) { n++; if (i) km += hav(s[i - 1], s[i]); const t = s[i][3]; if (t !== null && t !== undefined) { if (t0 === null || t < t0) t0 = t; if (t1 === null || t > t1) t1 = t; } if (s[i][2] !== null) ele = true; }
            const c = climb(s.map(p => p[2])); up += c.up; down += c.down; });
        const dur = t0 !== null && t1 !== null ? t1 - t0 : null;
        return {km, up: Math.round(up), down: Math.round(down), t0, dur, speed: dur ? km / (dur / 3600000) : null, n, ele};
    }
    /** Douglas–Peucker (sans récursion) : les points gardés, à la tolérance eps (mètres) ; le premier et le dernier toujours */
    function dp(pts, eps) {
        const n = pts.length; if (n < 3) return pts.slice();
        const la0 = pts[0][1] * Math.PI / 180, kx = 111320 * Math.cos(la0), ky = 110540, X = i => pts[i][0] * kx, Y = i => pts[i][1] * ky;
        const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1; const st = [[0, n - 1]];
        while (st.length) { const [a, b] = st.pop(); if (b - a < 2) continue; const ax = X(a), ay = Y(a), dx = X(b) - ax, dy = Y(b) - ay, L = Math.hypot(dx, dy); let best = -1, bi = -1;
            for (let i = a + 1; i < b; i++) { const d = L ? Math.abs(dy * (X(i) - ax) - dx * (Y(i) - ay)) / L : Math.hypot(X(i) - ax, Y(i) - ay); if (d > best) { best = d; bi = i; } }
            if (best > eps) { keep[bi] = 1; st.push([a, bi], [bi, b]); } }
        const out = []; for (let i = 0; i < n; i++) if (keep[i]) out.push(pts[i]); return out;
    }
    /** au plus max points pour tout le parcours (ses morceaux ensemble) : la tolérance monte jusqu'à ce que ça tienne */
    function simplify(segs, max = MAXPTS) {
        const total = s => s.reduce((a, x) => a + x.length, 0); if (total(segs) <= max) return segs.map(s => s.slice());
        let eps = .5, out = segs;
        for (let i = 0; i < 60; i++) { out = segs.map(s => dp(s, eps)); if (total(out) <= max) return out; eps *= 1.5; }
        return out.map(s => s.length > 2 ? [s[0], s[s.length - 1]] : s);
    }
    /** un parcours lu → une ligne du tableau « Les parcours » (points serrés : [lon, lat, alt, secondes depuis le départ]) */
    function packTrack(t, i, extra = {}) {
        const st = statsOf(t.segs), kept = simplify(t.segs), t0 = st.t0;
        const segs = kept.map(s => s.map(p => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5, p[2] === null ? null : Math.round(p[2] * 10) / 10, p[3] === null || p[3] === undefined || t0 === null ? null : Math.round((p[3] - t0) / 1000)]));
        const n = kept.reduce((a, s) => a + s.length, 0);
        return {name: str(t.name, 120) || i18n('Parcours {n}', {n: String(i + 1)}), color: PAL[i % PAL.length], info: `${pl(st.n, 'point')} · ${fmt(r1(st.km))} km`,
            t0: t0 === null ? null : new Date(t0).toISOString(), km: r2(st.km), up: st.up, down: st.down, dur: st.dur === null ? null : Math.round(st.dur / 1000), n0: st.n, n, segs, ...extra};
    }
    /** une ligne du tableau → {name, color, segs: [[[lon, lat, alt, t ms]]], stats} */
    function unpack(r, i) {
        const t0 = r.t0 ? Date.parse(r.t0) : null;
        const segs = (Array.isArray(r.segs) ? r.segs : []).map(s => (Array.isArray(s) ? s : []).filter(p => Array.isArray(p) && okLL(Number(p[1]), Number(p[0]))).slice(0, MAXPTS * 2)
            .map(p => [Number(p[0]), Number(p[1]), p[2] === null || p[2] === undefined || !Number.isFinite(Number(p[2])) ? null : Number(p[2]), t0 !== null && Number.isFinite(Number(p[3])) && p[3] !== null ? t0 + Number(p[3]) * 1000 : null])).filter(s => s.length);
        const calc = statsOf(segs), st = Number.isFinite(Number(r.km)) && r.km !== null && r.km !== '' ? {...calc, km: Number(r.km), up: Number(r.up) || calc.up, down: Number(r.down) || calc.down, dur: Number.isFinite(Number(r.dur)) && r.dur !== null ? Number(r.dur) * 1000 : calc.dur} : calc;
        if (st.dur) st.speed = st.km / (st.dur / 3600000);
        return {i, name: str(r.name, 120) || i18n('Parcours {n}', {n: String(i + 1)}), color: color(r.color, PAL[i % PAL.length]), segs, st, life: r.kind === 'life'};
    }
    const sizeOf = s => { try { return JSON.stringify(s).length; } catch (_) { return Infinity; } };
    /** ce qui a été lu → ajouté au diagramme (ou à la place) ; refuse si le diagramme devient trop gros */
    function addParsed(spec, list, keep = true) {
        const s = clone(spec) || {}; s.tracks = keep ? rows(s, 'tracks', 40) : []; s.rows = keep ? rows(s, 'rows', 3000) : [];
        list.forEach(res => {
            res.tracks.forEach(t => { if (s.tracks.length < 40) s.tracks.push(packTrack(t, s.tracks.length)); });
            res.wpts.forEach(w => { if (s.rows.length < 3000) s.rows.push({name: w.name, lat: r1(w.lat * 1e4) / 1e4, lon: r1(w.lon * 1e4) / 1e4, ele: w.ele === null || w.ele === undefined ? '' : String(r1(w.ele)), date: w.t ? new Date(w.t).toISOString().slice(0, 19).replace('T', ' ') : '', ...(w.img ? {img: w.img} : {}), ...(w.desc ? {note: w.desc} : {})}); });
        });
        if (sizeOf(s) > STORE_MAX) throw bad('C’est trop pour un seul diagramme (plus d’environ 1 Mo de points) : garde moins de parcours, ou un parcours plus court.');
        return s;
    }
    /** plusieurs photos : un parcours dans l'ordre des dates, chaque photo un repère avec sa vignette */
    function photosToTrack(list) {
        const ph = list.flatMap(r => r.wpts.filter(w => w.photo)).sort((a, b) => (a.t ?? 0) - (b.t ?? 0));
        if (ph.length < 2) return list;
        return [...list.map(r => ({...r, wpts: r.wpts.filter(w => !w.photo)})), {format: 'jpeg', tracks: [{name: i18n('Le parcours des photos'), segs: [ph.map(w => P(w.lon, w.lat, w.ele, w.t))]}], wpts: ph}];
    }
    async function thumb(file) {
        try { if (typeof createImageBitmap === 'undefined' || typeof document === 'undefined') return ''; const bm = await createImageBitmap(file); const w = 96, h = Math.max(1, Math.round(w * bm.height / bm.width));
            const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(bm, 0, 0, w, h); bm.close?.(); const u = cv.toDataURL('image/jpeg', .7); return IMG_OK.test(u) ? u : ''; } catch (_) { return ''; }
    }
    async function readFiles(files) {
        const list = [];
        for (const f of [...files].slice(0, 60)) {
            if (f.size > FILE_MAX) throw bad('Ce fichier est trop gros (plus de 20 Mo) : exporte une partie seulement du parcours.');
            const res = await parse(new Uint8Array(await f.arrayBuffer()), f.name);
            if (res.format === 'jpeg') { const img = await thumb(f); res.wpts.forEach(w => { if (img) w.img = img; }); }
            list.push(res);
        }
        return photosToTrack(list);
    }

    /* ═════════ 🥾 Le dessin du parcours ═════════ */
    const RAMP = ['#2c7bb6', '#00a6ca', '#00ccbc', '#90eb9d', '#ffff8c', '#f9d057', '#f29e2e', '#e76818', '#d7191c'];
    const rampAt = t => GC.rampAt ? GC.rampAt(RAMP, t) : RAMP[Math.round(clamp(t, 0, 1) * (RAMP.length - 1))];
    const BY = {speed: 'Vitesse', ele: 'Altitude', time: 'Heure'};
    const wptsOf = spec => rows(spec, 'rows', 3000).map((r, i) => { const la = nOrNull(r.lat), lo = nOrNull(r.lon); return okLL(la, lo) ? {i, r, lat: la, lon: lo, name: str(r.name, 120), ele: nOrNull(r.ele)} : null; }).filter(Boolean);
    /** la valeur de chaque point pour la couleur (vitesse en km/h lissée, altitude en m, heure en ms) */
    function valuesOf(t, by) {
        return t.segs.map(s => s.map((p, i) => {
            if (by === 'ele') return p[2];
            if (by === 'time') return p[3];
            if (by === 'speed') { const a = s[Math.max(0, i - 2)], b = s[Math.min(s.length - 1, i + 2)]; if (a[3] === null || b[3] === null || b[3] <= a[3]) return null; let d = 0; for (let k = Math.max(0, i - 2) + 1; k <= Math.min(s.length - 1, i + 2); k++) d += hav(s[k - 1], s[k]); return d / ((b[3] - a[3]) / 3600000); }
            return null; }));
    }
    const pct = (arr, q) => { const s = arr.filter(Number.isFinite).sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * q)))] : NaN; };
    const niceStep = (span, n) => { const raw = span / Math.max(1, n), p = Math.pow(10, Math.floor(Math.log10(raw || 1))); return [1, 2, 2.5, 5, 10].map(k => k * p).find(k => k >= raw) || 10 * p; };
    const durWord = ms => { if (!Number.isFinite(ms) || ms <= 0) return ''; const m = Math.round(ms / 60000); if (m < 60) return `${m} min`; const h = Math.floor(m / 60); if (h < 48) return `${h} h ${String(m % 60).padStart(2, '0')}`; const d = Math.floor(h / 24); return d < 730 ? i18n('{d} j {h} h', {d: String(d), h: String(h % 24)}) : i18n('{y} ans', {y: String(Math.round(d / 365.25))}); };
    const loc = () => window.LCNDA_I18N?.locale?.() || 'fr-FR';
    const dateWord = ms => { try { return new Intl.DateTimeFormat(loc(), {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC'}).format(new Date(ms)); } catch (_) { return new Date(ms).toISOString().slice(0, 10); } };
    const coordWord = (lat, lon, how) => {
        if (how === 'dms') { const f = (v, p, n) => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 60); return `${d}°${String(m).padStart(2, '0')}′${String(s).padStart(2, '0')}″ ${v < 0 ? n : p}`; }; return `${f(lat, 'N', 'S')} ${f(lon, 'E', i18n('O'))}`; }
        const nf = v => new Intl.NumberFormat('fr-FR', {minimumFractionDigits: 4, maximumFractionDigits: 4}).format(Math.abs(v)); return `${nf(lat)}° ${lat < 0 ? 'S' : 'N'} · ${nf(lon)}° ${lon < 0 ? i18n('O') : 'E'}`;
    };
    function wrapLines(lines, y, fs, W) {
        let svg = '', h = 0; const max = Math.max(24, Math.floor(W / (fs * .8 * .56)));
        lines.forEach(([s, o2 = {}]) => { const size = fs * (o2.size || .8); let cur = ''; const parts = []; String(s).split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > max) { parts.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) parts.push(cur);
            parts.forEach(pt => { svg += T(0, y + h + fs * .9, pt, {size, fill: o2.fill || '#333', weight: o2.weight || 400}); h += size * 1.35; }); });
        return {svg, h: h ? h + fs * .4 : 0};
    }
    function gpstrack(spec, W, fs) {
        const o = spec.o || {}, TR = rows(spec, 'tracks', 40).map(unpack).filter(t => t.segs.length), WP = wptsOf(spec);
        const sample = []; TR.forEach(t => t.segs.forEach(s => { const k = Math.max(1, Math.floor(s.length / 200)); for (let i = 0; i < s.length; i += k) sample.push([s[i][0], s[i][1]]); sample.push([s[s.length - 1][0], s[s.length - 1][1]]); }));
        WP.forEach(w => sample.push([w.lon, w.lat]));
        const F = frame(gpsSpec(spec, sample), W, fs, sample); if (F.wait) return F.wait;
        const {pr, w, h} = F, by = BY[o.colorBy] ? o.colorBy : '', lw = clamp(w / 300, 1.6, 4.5) * clamp(num(o.lineW) || 1, .3, 3);
        // la gamme de couleurs commune à tous les parcours
        const VAL = TR.map(t => (by ? valuesOf(t, by) : null)), flat = VAL.flatMap(v => (v ? v.flat() : [])).filter(Number.isFinite);
        const lo = by === 'speed' ? pct(flat, .02) : Math.min(...flat), hi = by === 'speed' ? pct(flat, .98) : Math.max(...flat), grad = by && flat.length > 1 && hi > lo;
        const colAt = (t, v) => (grad && Number.isFinite(v) ? rampAt((v - lo) / (hi - lo)) : t.color);
        let svg = `<g data-c2-total="${TR.reduce((a, t) => a + t.st.n, 0)}"></g>` + F.open + '<g class="p9-trk" stroke-linecap="round" stroke-linejoin="round" fill="none">';
        // 🎞 __progress (0 → 1) : chaque parcours dessiné jusque-là (à l'heure si on l'a, sinon à la distance), un repère au bout
        const prog = progOf(o), CUT = prog === null ? null : TR.map(t => cutTrack(t, prog)), DR0 = CUT ? TR.map((t, k) => ({...t, segs: CUT[k].segs})) : TR;
        const XY = DR0.map(t => t.segs.map(s => s.map(p => pr.p(p[0], p[1]))));
        DR0.forEach((t, k) => {
            XY[k].forEach((xy, j) => {
                const d = xy.filter(q => Number.isFinite(q[0])).map((q, i) => `${i ? 'L' : 'M'}${r1(q[0])},${r1(q[1])}`).join(''); if (!d) return;
                svg += `<path d="${d}" stroke="#ffffff" stroke-opacity=".85" stroke-width="${r2(lw + 2.4)}"${t.life ? ' stroke-dasharray="0"' : ''}/>`;
                if (!grad) { svg += `<path data-p9-track="${k}" d="${d}" stroke="${t.color}" stroke-width="${r2(lw)}"${t.life ? ` stroke-dasharray="${r2(lw * 3)} ${r2(lw * 2)}"` : ''}>${tip(t.name)}</path>`; return; }
                // dégradé : un trait par suite de points de la même teinte (12 teintes)
                const v = VAL[k][j]; let run = '', bin = null, cur = null;
                const flush = () => { if (run) svg += `<path data-p9-track="${k}" d="${run}" stroke="${cur}" stroke-width="${r2(lw)}"/>`; };
                xy.forEach((q, i) => { if (!Number.isFinite(q[0])) return; const b = Number.isFinite(v[i]) ? Math.round(clamp((v[i] - lo) / (hi - lo), 0, 1) * 11) : -1;
                    if (b !== bin) { if (run) { run += `L${r1(q[0])},${r1(q[1])}`; flush(); } bin = b; cur = b < 0 ? t.color : rampAt(b / 11); run = `M${r1(q[0])},${r1(q[1])}`; } else run += `L${r1(q[0])},${r1(q[1])}`; });
                flush();
            });
        });
        svg += '</g>';
        // bornes kilométriques, départ ●, arrivée ⚑
        let ends = '';
        const kmTot = Math.max(0, ...TR.filter(t => !t.life).map(t => t.st.km)), auto = kmTot ? niceStep(kmTot, 8) : 0, step = o.kmStep === 'none' ? 0 : Number(o.kmStep) > 0 ? Number(o.kmStep) : auto;
        DR0.forEach((t, k) => {
            if (!t.segs.length || !t.segs[0].length) return;
            if (step && !t.life) { let acc = 0, next = step, n = 0; t.segs.forEach(s => { for (let i = 1; i < s.length && n < 200; i++) { const d = hav(s[i - 1], s[i]); while (acc + d >= next && n < 200) { const f = d ? (next - acc) / d : 0, [x, y] = pr.p(s[i - 1][0] + (s[i][0] - s[i - 1][0]) * f, s[i - 1][1] + (s[i][1] - s[i - 1][1]) * f);
                if (Number.isFinite(x)) svg += `<g data-p9-km="${r2(next)}"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(fs * .62)}" fill="#ffffff" stroke="${t.color}" stroke-width="1.2"/>${T(x, y, fmt(next), {anchor: 'middle', size: fs * .55, weight: 700, fill: '#1d1d1f'})}</g>`; next += step; n++; } acc += d; } }); }
            const s0 = t.segs[0][0], sl = t.segs[t.segs.length - 1], e0 = sl[sl.length - 1], [ax, ay] = pr.p(s0[0], s0[1]), [bx, by2] = pr.p(e0[0], e0[1]), r = clamp(fs * .45, 3.5, 8);
            if (Number.isFinite(ax)) ends += `<circle data-p9-start="${k}" cx="${r1(ax)}" cy="${r1(ay)}" r="${r2(r)}" fill="#2f9e44" stroke="#ffffff" stroke-width="1.6">${tip(i18n('Départ : {name}', {name: t.name}))}</circle>`;
            if (CUT && prog < 1) { const c = CUT[k], [tx, ty] = pr.p(c.tip[0], c.tip[1]); if (Number.isFinite(tx)) ends += `<g data-p9-tip="${k}" data-x="${r1(tx)}" data-y="${r1(ty)}"><circle cx="${r1(tx)}" cy="${r1(ty)}" r="${r2(r * 1.25)}" fill="${t.color}" stroke="#ffffff" stroke-width="2"/>${c.tip[3] !== null ? T(tx + r * 2, ty - r * 1.6, timeWord(c.tip[3], t.st), {size: clamp(fs * .75, 8, 15), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)'}) : ''}</g>`; return; }
            if (Number.isFinite(bx)) ends += `<g data-p9-end="${k}"><line x1="${r1(bx)}" y1="${r1(by2)}" x2="${r1(bx)}" y2="${r1(by2 - r * 3)}" stroke="#1d1d1f" stroke-width="1.4"/><path d="M${r1(bx)},${r1(by2 - r * 3)}l${r2(r * 2)},${r2(r * .6)}l${r2(-r * 2)},${r2(r * .6)}Z" fill="#c92a2a" stroke="#ffffff" stroke-width=".6"/>${tip(i18n('Arrivée : {name}', {name: t.name}))}</g>`;
        });
        // les repères (et les photos)
        const how = o.coords || '', showImg = o.photos !== false, many = WP.length > 40;
        WP.forEach(p => {
            const [x, y] = pr.p(p.lon, p.lat); if (!Number.isFinite(x)) return;
            const pid = Number(p.r.pid) > 0 ? Number(p.r.pid) : 0, who = str(p.r.who, 120), img = showImg && IMG_OK.test(String(p.r.img || '')) ? p.r.img : '';
            const label = [p.name, how && how !== 'none' ? coordWord(p.lat, p.lon, how) : ''].filter(Boolean).join(' · '), info = [p.name, who ? (pid ? '👤 ' : '📍 ') + who : '', coordWord(p.lat, p.lon, how || 'dec'), p.ele !== null ? `${fmt(Math.round(p.ele))} m` : '', str(p.r.date, 30), str(p.r.note, 200)].filter(Boolean).join(' · ');
            svg += `<g class="p9-wpt" data-p9-wpt="${p.i}"${pid ? ` data-cq-person="${pid}" role="button" tabindex="0"` : ''}>${tip(info)}`;
            if (img) { const s = clamp(fs * 2.6, 22, 54); svg += `<rect x="${r1(x - s / 2 - 1.5)}" y="${r1(y - s - 9.5)}" width="${r1(s + 3)}" height="${r1(s * .75 + 3)}" fill="#ffffff" stroke="#555" stroke-width=".6"/><image href="${img}" x="${r1(x - s / 2)}" y="${r1(y - s - 8)}" width="${r1(s)}" height="${r1(s * .75)}" preserveAspectRatio="xMidYMid slice"/>`; }
            svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(clamp(fs * .38, 3, 7))}" fill="${pid || who ? '#f59f00' : '#ffffff'}" stroke="#1f4e79" stroke-width="1.6"/>`;
            if (label && o.labels !== 'none' && (!many || o.labels === 'all' || p.i < 40)) svg += T(x + fs * .6, y - fs * .5, (pid ? '👤 ' : who ? '📍 ' : '') + label, {size: clamp(fs * .7, 7, 14), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)'});
            svg += '</g>';
        });
        svg += ends + F.close;
        let H = h;
        if (!TR.length && !WP.length) { svg += emptyMsg(w, h, fs, 'Importe un fichier GPS ou prends les lieux de ta généalogie (« Depuis l’app »).'); return {h: H, svg, legend: [], geo: F.geo, desc: ''}; }
        // le dégradé : sa légende
        if (grad) {
            const gid = F.uid + 'g', bw = Math.min(w * .6, 320), x0 = 0, y0 = H + fs * .8, unit = by === 'speed' ? ' km/h' : by === 'ele' ? ' m' : '';
            const lab = v => by === 'time' ? (hi - lo > 2 * 86400000 ? new Date(v).toISOString().slice(0, 10) : new Date(v).toISOString().slice(11, 16)) : fmt(Math.round(v)) + unit;
            svg += `<g data-p9-grad="${by}"><defs><linearGradient id="${gid}">${RAMP.map((c, i) => `<stop offset="${r2(i / (RAMP.length - 1))}" stop-color="${c}"/>`).join('')}</linearGradient></defs>${T(x0, y0 + fs * .5, i18n(BY[by]), {size: fs * .8, weight: 700})}`
                + `<rect x="${r1(x0 + fs * 6)}" y="${r1(y0)}" width="${r1(bw)}" height="${r1(fs * .9)}" rx="3" fill="url(#${gid})"/>${T(x0 + fs * 6, y0 + fs * 1.6, lab(lo), {size: fs * .72})}${T(x0 + fs * 6 + bw, y0 + fs * 1.6, lab(hi), {size: fs * .72, anchor: 'end'})}</g>`;
            H += fs * 2.8;
        }
        // le profil d'altitude : distance en bas, altitude à gauche, mêmes couleurs
        const withEle = TR.filter(t => !t.life && t.segs.some(s => s.some(p => p[2] !== null)));
        if (withEle.length && o.profile !== false) {
            const ph = clamp(w * .2, 90, 220), pad = fs * 3, x0 = pad, pw = w - pad - fs, y0 = H + fs * 2.2, prof = withEle.map(t => { let acc = 0; const out = []; t.segs.forEach((s, j) => s.forEach((p, i) => { if (i) acc += hav(s[i - 1], p); out.push({d: acc, e: p[2], v: by ? VAL[TR.indexOf(t)]?.[j]?.[i] : null}); })); return {t, out}; });
            const all = prof.flatMap(p => p.out.map(x => x.e)).filter(Number.isFinite), eLo = Math.min(...all), eHi = Math.max(...all), dMax = Math.max(...prof.map(p => p.out[p.out.length - 1]?.d || 0)) || 1;
            const es = niceStep(Math.max(10, eHi - eLo), 4), yLo = Math.floor(eLo / es) * es, yHi = Math.max(yLo + es, Math.ceil(eHi / es) * es), X = d => x0 + d / dMax * pw, Y = e => y0 + ph - (e - yLo) / (yHi - yLo) * ph;
            svg += `<g data-p9-profile="${withEle.length}">${T(0, y0 - fs * 1.1, i18n('Profil d’altitude'), {size: fs * .85, weight: 700})}<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(pw)}" height="${r1(ph)}" fill="#f6f7f9" stroke="#c8cdd3" stroke-width=".6"/>`;
            for (let e = yLo; e <= yHi + 1e-9; e += es) svg += `<line x1="${r1(x0)}" x2="${r1(x0 + pw)}" y1="${r1(Y(e))}" y2="${r1(Y(e))}" stroke="#dde1e6" stroke-width=".6"/>${T(x0 - 4, Y(e), `${fmt(e)} m`, {size: fs * .62, anchor: 'end', fill: '#555'})}`;
            const ds = niceStep(dMax, 6); for (let d = 0; d <= dMax + 1e-9; d += ds) svg += `<line x1="${r1(X(d))}" x2="${r1(X(d))}" y1="${r1(y0 + ph)}" y2="${r1(y0 + ph + 3)}" stroke="#888"/>${T(X(d), y0 + ph + fs * .8, `${fmt(d)} km`, {size: fs * .62, anchor: 'middle', fill: '#555'})}`;
            prof.forEach(({t, out}) => {
                const pts = out.filter(x => Number.isFinite(x.e)); if (pts.length < 2) return;
                svg += `<path d="M${r1(X(pts[0].d))},${r1(y0 + ph)}${pts.map(x => `L${r1(X(x.d))},${r1(Y(x.e))}`).join('')}L${r1(X(pts[pts.length - 1].d))},${r1(y0 + ph)}Z" fill="${t.color}" fill-opacity=".14"/>`;
                let run = '', cur = null; const flush = () => { if (run) svg += `<path data-p9-prof="${t.i}" d="${run}" fill="none" stroke="${cur}" stroke-width="${r2(clamp(lw * .7, 1.2, 3))}" stroke-linejoin="round"/>`; };
                pts.forEach((x, i) => { const c = colAt(t, x.v), q = `${r1(X(x.d))},${r1(Y(x.e))}`; if (c !== cur) { if (run) { run += 'L' + q; flush(); } cur = c; run = 'M' + q; } else run += (i ? 'L' : 'M') + q; }); flush();
            });
            if (CUT) prof.forEach(({t}) => { const c = CUT[TR.indexOf(t)]; if (!c) return; const x = X(Math.min(dMax, c.km)); svg += `<line data-p9-pcursor="${t.i}" x1="${r1(x)}" x2="${r1(x)}" y1="${r1(y0)}" y2="${r1(y0 + ph)}" stroke="${t.color}" stroke-width="1.6" stroke-dasharray="3 2"/>`; });
            svg += '</g>'; H = y0 + ph + fs * 1.6;
        }
        // les chiffres de chaque parcours
        const lines = [];
        TR.forEach(t => { const st = t.st;
            const bits = t.life ? [i18n('{n} lieux', {n: String(t.segs.reduce((a, s) => a + s.length, 0))}), i18n('{km} km à vol d’oiseau', {km: fmt(r1(st.km))}), st.t0 !== null && st.dur ? `${new Date(st.t0).getUTCFullYear()}–${new Date(st.t0 + st.dur).getUTCFullYear()}` : '']
                : [`${fmt(r1(st.km))} km`, st.ele ? `D+ ${fmt(st.up)} m · D− ${fmt(st.down)} m` : '', st.dur ? i18n('durée {d}', {d: durWord(st.dur)}) : '', st.speed ? i18n('{v} km/h de moyenne', {v: fmt(r1(st.speed))}) : '', st.t0 !== null ? dateWord(st.t0) : ''];
            lines.push([`● ${t.name} : ${bits.filter(Boolean).join(' · ')}`, {fill: t.color === '#ffffff' ? '#333' : t.color, weight: 600}]); });
        if (WP.length) lines.push([i18n('Repères : {n}', {n: String(WP.length)}) + (WP.some(p => Number(p.r.pid) > 0) ? ' · 👤 ' + i18n('reliés à une personne de ta base') : ''), {}]);
        const L = wrapLines(lines, H, fs, w); svg += `<g data-p9-stats="1">${L.svg}</g>`; H += L.h;
        return {h: H, svg, legend: [], geo: F.geo, desc: i18n('Parcours GPS : {a}, {b}.', {a: pl(TR.length, 'parcours', 'parcours'), b: pl(WP.length, 'repère')})};
    }
    /** le cadrage au plus près du parcours (une marche de 5 km : pas une marge d'un dixième de degré) */
    function tightGps(pts) {
        let w0 = Infinity, s0 = Infinity, e0 = -Infinity, n0 = -Infinity; pts.forEach(p => { if (!okLL(p[1], p[0])) return; w0 = Math.min(w0, p[0]); e0 = Math.max(e0, p[0]); s0 = Math.min(s0, p[1]); n0 = Math.max(n0, p[1]); });
        if (!Number.isFinite(w0)) return null; let dx = Math.max(.04, (e0 - w0) * .15), dy = Math.max(.03, (n0 - s0) * .15);
        // pas trop en hauteur : la largeur (en km) au moins la hauteur
        const k = Math.cos((s0 + n0) / 2 * Math.PI / 180) || 1, wk = (e0 - w0 + 2 * dx) * k, hk = n0 - s0 + 2 * dy; if (wk < hk) dx += (hk - wk) / k / 2;
        return [clamp(w0 - dx, -180, 180), clamp(s0 - dy, -85, 85), clamp(e0 + dx, -180, 180), clamp(n0 + dy, -85, 85)].map(v => Math.round(v * 1e4) / 1e4);
    }
    /** le réglage du dessin : cadrage serré ; une petite zone (une marche, un village) se dessine sur les communes (les départements
     *  sont trop simplifiés à cette échelle) */
    function gpsSpec(spec, pts) {
        const o = spec.o || {}, v = !o.frame && o.fit !== false ? tightGps(pts) : null; if (!v) return spec;
        const small = v[2] - v[0] < 1.2 && v[3] - v[1] < 1.2 && ['fr', 'be', 'ch', 'lu'].includes(GC.mapOf(o));
        return {...spec, o: {...o, frame: 'custom', view: v.join(','), ...(small ? {level: 'com', parentLines: o.parentLines ?? true} : {})}};
    }
    const progOf = o => (o.__progress === undefined || o.__progress === null || o.__progress === '' || !Number.isFinite(Number(o.__progress)) ? null : clamp(Number(o.__progress), 0, 1));
    /** un parcours coupé à la fraction p (à l'heure si tous les bouts en ont une, sinon à la distance) : {segs, tip [lon, lat, alt, t], km} */
    function cutTrack(t, p) {
        const all = t.segs.flat(), timed = all.length > 1 && all.every(q => q[3] !== null) && all[all.length - 1][3] > all[0][3];
        let total = 0; t.segs.forEach(s => { for (let i = 1; i < s.length; i++) total += hav(s[i - 1], s[i]); });
        const goal = timed ? all[0][3] + p * (all[all.length - 1][3] - all[0][3]) : p * total, out = []; let km = 0, tip = all[0];
        for (const s of t.segs) {
            const part = [s[0]]; if (timed ? s[0][3] > goal : km >= goal && out.length) break;
            let done = false;
            for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], d = hav(a, b), reach = timed ? b[3] >= goal : km + d >= goal;
                if (reach) { const f = timed ? (b[3] > a[3] ? (goal - a[3]) / (b[3] - a[3]) : 1) : (d ? (goal - km) / d : 1), q = clamp(f, 0, 1);
                    tip = [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] !== null && b[2] !== null ? a[2] + (b[2] - a[2]) * q : a[2], a[3] !== null && b[3] !== null ? a[3] + (b[3] - a[3]) * q : null]; part.push(tip); km += d * q; done = true; break; }
                part.push(b); km += d; tip = b; }
            out.push(part); if (done) break;
        }
        return {segs: out, tip, km};
    }
    /** l'heure (ou la date, pour une vie) au bout du parcours */
    const timeWord = (ms, st) => { const d = new Date(ms); if (!Number.isFinite(d.getTime())) return ''; return st.dur && st.dur > 3 * 86400000 ? (st.dur > 3 * 365 * 86400000 ? String(d.getUTCFullYear()) : d.toISOString().slice(0, 10)) : d.toISOString().slice(11, 16); };
    /** avant le dessin : le fond qui va avec les points (et le cadrage serré) */
    async function resolveGps(spec) {
        const s = await GC.resolve(spec), pts = [];
        rows(s, 'tracks', 40).forEach(r => (r.segs || []).forEach(sg => (sg || []).forEach((p, i) => { if (i % 25 === 0 || i === sg.length - 1) pts.push([Number(p[0]), Number(p[1])]); })));
        wptsOf(s).forEach(w => pts.push([w.lon, w.lat]));
        const o2 = gpsSpec(s, pts.filter(p => okLL(p[1], p[0]))).o || {}, v = GC.viewOf(o2), b = GC.baseIdOf(o2, v);
        await Promise.all([b, GC.ctxIdOf(o2, b, v)].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        return s;
    }
    /** « 🌍 la carte qui va » à des points (France, un pays, l'Europe) */
    async function mapFor(s) { try { const pts = []; rows(s, 'tracks', 40).forEach(r => (r.segs || []).forEach(sg => sg.forEach((p, i) => { if (i % 50 === 0) pts.push([p[0], p[1]]); }))); wptsOf(s).forEach(w => pts.push([w.lon, w.lat])); const m = await GC.mapForPoints?.(pts); if (m) s.o = {...(s.o || {}), ...m}; else if (pts.length) s.o = {...(s.o || {}), map: 'monde'}; } catch (_) {} return s; }

    /** l'exemple : une marche inventée de Tulle à Naves (Corrèze), avec l'altitude et l'heure, et trois repères */
    function GPS_SAMPLE() {
        const a = [1.768, 45.2694], b = [1.7521, 45.3118], n = 90, t0 = Date.UTC(2024, 5, 12, 8, 30), pts = [];
        for (let i = 0; i < n; i++) { const f = i / (n - 1), wig = Math.sin(f * Math.PI * 5) * .004, lon = a[0] + (b[0] - a[0]) * f + wig, lat = a[1] + (b[1] - a[1]) * f + Math.cos(f * Math.PI * 3) * .002;
            const ele = 215 + 230 * Math.sin(f * Math.PI) + 25 * Math.sin(f * Math.PI * 6); pts.push(P(lon, lat, Math.round(ele * 10) / 10, t0 + Math.round(i * 75000 * (1 + .4 * Math.sin(f * 9))))); }
        const tr = packTrack({name: i18n('De Tulle à Naves, sur les pas de Jean MAZAUD'), segs: [pts]}, 0);
        return {o: {title: i18n('Sur les pas de la famille'), map: 'fr', colorBy: 'ele', source: i18n('Exemple inventé : un parcours GPS imaginaire.')}, tracks: [tr],
            rows: [{name: i18n('Maison natale de Jean MAZAUD'), lat: 45.3118, lon: 1.7521, ele: '450', who: 'Jean MAZAUD'}, {name: i18n('Église Saint-Pierre'), lat: 45.2702, lon: 1.7655, ele: '215'}, {name: i18n('Le vieux moulin'), lat: 45.2905, lon: 1.7622, ele: '380'}]};
    }
    const SRC_OPTS = [['file', '📂 Un fichier GPS (GPX, KML, FIT, CSV, photos…)'], ['paste', '⌨️ Des coordonnées tapées ou collées'], ['life', '🧭 L’itinéraire d’une vie (une personne de ta base)'], ['places', '📍 Les lieux de la famille et leurs coordonnées GPS']];
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const TAG_WORD = {BIRT: 'naissance', CHR: 'baptême', BAPM: 'baptême', RESI: 'domicile', CENS: 'recensement', OCCU: 'métier', EDUC: 'études', GRAD: 'diplôme', MARR: 'mariage', DIV: 'divorce', NATU: 'naturalisation', IMMI: 'arrivée', EMIG: 'départ', MILI: 'service militaire', PROP: 'propriété', RETI: 'retraite', DEAT: 'décès', BURI: 'inhumation', CREM: 'crémation'};
    const ymd = (sd, y) => { const m = String(sd || '').match(/^(\d{4})-(\d{2})-(\d{2})/); if (m && +m[1] > 0) return Date.UTC(+m[1], Math.max(0, +m[2] - 1), Math.max(1, +m[3])); return Number.isFinite(Number(y)) && y ? Date.UTC(Number(y), 6, 1) : null; };
    /** 🧭 la réponse « life » → un parcours (les lieux dans l'ordre des dates) et un repère par étape */
    function lifeToSpec(spec, r, keep) {
        const pts = [], wp = [];
        (r.steps || []).forEach(([tag, dt, y, sd, pid]) => { const p = r.places?.[pid]; if (!p || p[1] === null || p[2] === null) return; const t = ymd(sd, y), last = pts[pts.length - 1];
            if (!last || last[0] !== p[2] || last[1] !== p[1]) pts.push(P(p[2], p[1], null, t));
            wp.push({name: `${p[0]} — ${i18n(TAG_WORD[tag] || 'événement')}${dt || y ? ` (${dt || y})` : ''}`, lat: p[1], lon: p[2], ele: null, t}); });
        if (!wp.length) throw bad('Aucun lieu avec des coordonnées dans la vie de cette personne.');
        const s = clone(spec) || {}; s.tracks = keep ? rows(s, 'tracks', 40) : []; s.rows = keep ? rows(s, 'rows', 3000) : [];
        if (pts.length > 1) s.tracks.push(packTrack({name: i18n('Itinéraire de {name}', {name: r.name || '?'}), segs: [pts]}, s.tracks.length, {kind: 'life'}));
        wp.forEach(w => s.rows.push({name: w.name, lat: r1(w.lat * 1e4) / 1e4, lon: r1(w.lon * 1e4) / 1e4, ele: '', date: w.t ? new Date(w.t).toISOString().slice(0, 10) : '', pid: r.id, who: r.name}));
        s.o = {...(s.o || {}), title: i18n('L’itinéraire de {name}', {name: r.name || '?'}), colorBy: 'time', kmStep: 'none', source: i18n('Source : ta généalogie (LCNDA), sans les vivants ni les fiches confidentielles.')};
        return s;
    }
    function placesToSpec(spec, r, keep) {
        const s = clone(spec) || {}; s.tracks = keep ? rows(s, 'tracks', 40) : []; s.rows = keep ? rows(s, 'rows', 3000) : [];
        (r.rows || []).forEach(([id, n, y0, y1]) => { const p = r.places?.[id]; if (!p || p[1] === null) return; s.rows.push({name: p[0], lat: p[1], lon: p[2], ele: '', date: y0 ? (y1 && y1 !== y0 ? `${y0}–${y1}` : String(y0)) : '', note: pl(n, 'événement'), placeId: id}); });
        if (!s.rows.length) throw bad('Aucun lieu de ta base n’a de coordonnées GPS.');
        s.o = {...(s.o || {}), title: i18n('Les lieux de la famille et leurs coordonnées GPS'), coords: s.o?.coords || 'dec', source: i18n('Source : ta généalogie (LCNDA), sans les vivants ni les fiches confidentielles.')};
        return s;
    }
    const gpsApp = {
        html: () => pane('🥾 Tes parcours GPS', 'Une trace de randonnée, de vélo, de voyage sur les pas des ancêtres, ou les lieux de ta base. Les fichiers sont lus ici, dans l’ordinateur : rien ne part sur Internet.',
            `${sel('src', 'Prendre', SRC_OPTS)}
            <div data-p9-for="file"><label>${esc(i18n('Fichiers (un ou plusieurs)'))}<input type="file" data-p9-file multiple accept=".gpx,.kml,.kmz,.geojson,.json,.csv,.tsv,.txt,.tcx,.fit,.igc,.nmea,.nma,.log,.plt,.wpt,.osm,.wkt,.jpg,.jpeg"></label><p class="muted p9-fmt">${esc(i18n('Formats lus : {list}.', {list: i18n(FORMATS)}))}</p></div>
            <div data-p9-for="paste" hidden><label>${esc(i18n('Coordonnées (une par ligne, un nom devant si tu veux)'))}<textarea data-p9-paste rows="4" placeholder="Maison natale 45°16′12″N 1°46′05″E&#10;45.2694, 1.7680&#10;geo:45.31,1.75"></textarea></label></div>
            <div data-p9-for="life" hidden>${personField('p9who', 'La personne (sinon la personne de départ)')}</div>
            <div data-p9-for="places" hidden>${sel('pop', 'Qui', POP)}</div>
            <label class="p9-chk"><input type="checkbox" data-cq="keep"> ${esc(i18n('Garder ce qui est déjà là (ajouter)'))}</label>`)
            + `<details class="p9-link"><summary>${esc(i18n('🔗 Relier un repère à une personne ou à un lieu de ta base'))}</summary><div class="c2-form"><label>${esc(i18n('Repère'))}<select data-p9-wsel></select></label>${personField('p9lp', 'Personne')}<button type="button" class="button small secondary" data-p9-linkp>${esc(i18n('Relier à cette personne'))}</button>
            <div class="cq-pick" data-cq-pk="p9ll"><span class="pk-lab">${esc(i18n('Lieu'))}</span>${(window.LCNDA_PICKER || A())?.pickerField?.({name: 'p9ll', hiddenName: false, kind: 'place'}) || ''}</div><button type="button" class="button small secondary" data-p9-linkl>${esc(i18n('Relier à ce lieu'))}</button><p class="c2-msg" data-p9-lmsg role="status"></p></div></details>`,
        bind: (box, io) => {
            const show = () => { const v = val(box, 'src') || 'file'; box.querySelectorAll('[data-p9-for]').forEach(el => { el.hidden = el.dataset.p9For !== v; }); };
            box.querySelector('[data-cq="src"]')?.addEventListener('change', show); box.querySelector('[data-cq="src"]')?.addEventListener('input', show); show();
            const keep = () => !!box.querySelector('[data-cq="keep"]')?.checked;
            const apply = async s => { if (!s.o?.map || s.o.map === 'fr') await mapFor(s); if (s.o?.map !== 'fr') delete s.o.level; io.apply(s); };
            const fillW = () => { const ws = box.querySelector('[data-p9-wsel]'); if (!ws) return; const list = rows(io.spec(), 'rows', 3000); ws.innerHTML = list.length ? list.slice(0, 500).map((r, i) => `<option value="${i}">${esc(str(r.name, 60) || `#${i + 1}`)}</option>`).join('') : `<option value="">${esc(i18n('Aucun repère pour l’instant'))}</option>`; };
            box.querySelector('.p9-link')?.addEventListener('toggle', fillW);
            async function run() {
                if (kiosk()) throw new Error(i18n('Mode consultation : on regarde seulement.'));
                const src = val(box, 'src') || 'file', base = io.spec();
                if (src === 'file') { const f = box.querySelector('[data-p9-file]')?.files; if (!f?.length) throw new Error(i18n('Choisis d’abord un fichier.'));
                    const list = await readFiles(f), s = addParsed(base, list, keep()); s.o = {...(s.o || {}), title: s.o?.title && keep() ? s.o.title : list[0]?.tracks?.[0]?.name || i18n('Mes parcours GPS')}; await apply(s);
                    return i18n('{a} lus ({fmt}) : {b}, {c}', {a: pl(list.length, 'fichier'), fmt: [...new Set(list.map(r => r.formatName))].join(', '), b: pl(list.reduce((n, r) => n + r.tracks.length, 0), 'parcours', 'parcours'), c: pl(list.reduce((n, r) => n + r.wpts.length, 0), 'repère')}); }
                if (src === 'paste') { const res = await parse(box.querySelector('[data-p9-paste]')?.value || ''); const s = addParsed(base, [res], keep()); await apply(s); return pl(res.wpts.length + res.tracks.reduce((n, t) => n + t.segs[0].length, 0), 'point') + (res.skipped ? ' · ' + i18n('{n} ligne(s) pas comprise(s)', {n: String(res.skipped)}) : ''); }
                if (src === 'life') { const r = await get9({what: 'life', root: pickedId(box, 'p9who') || startId()}); if (r.error) throw new Error(r.error); const s = lifeToSpec(base, r, keep()); if (sizeOf(s) > STORE_MAX) throw bad('C’est trop pour un seul diagramme (plus d’environ 1 Mo de points) : garde moins de parcours, ou un parcours plus court.'); await apply(s); return i18n('L’itinéraire de {name}', {name: r.name}); }
                const r = await get9({what: 'places', pop: val(box, 'pop'), root: startId()}); if (r.error) throw new Error(r.error); const s = placesToSpec(base, r, keep()); await apply(s); return pl(s.rows.length, 'lieu', 'lieux');
            }
            bindGo(box, run);
            box.querySelector('[data-p9-file]')?.addEventListener('change', () => box.querySelector('[data-cq-go]')?.click());
            const lmsg = box.querySelector('[data-p9-lmsg]');
            const link = async (kind) => {
                try { if (kiosk()) throw new Error(i18n('Mode consultation : on regarde seulement.')); const i = Number(box.querySelector('[data-p9-wsel]')?.value); const s = io.spec(); const r0 = rows(s, 'rows', 3000)[i]; if (!r0) throw new Error(i18n('Choisis d’abord un repère.'));
                    const id = pickedId(box, kind === 'p' ? 'p9lp' : 'p9ll'); if (!id) throw new Error(i18n(kind === 'p' ? 'Choisis d’abord une personne.' : 'Choisis d’abord un lieu.'));
                    const r = await get9({what: kind === 'p' ? 'person' : 'place', id}); if (r.error) throw new Error(r.error);
                    s.rows[i] = kind === 'p' ? {...r0, pid: r.id, who: r.name} : {...r0, placeId: r.id, who: r.name, pid: ''};
                    if (kind === 'l' && Number.isFinite(r.lat) && (r0.lat === '' || r0.lat === undefined)) Object.assign(s.rows[i], {lat: r.lat, lon: r.lon});
                    io.set ? io.set(s) : io.apply(s); if (lmsg) lmsg.textContent = '✓ ' + i18n('« {a} » relié à {b}', {a: str(r0.name, 60), b: r.name}); } catch (e) { if (lmsg) lmsg.textContent = '⚠️ ' + (e.message || e); }
            };
            box.querySelector('[data-p9-linkp]')?.addEventListener('click', () => link('p')); box.querySelector('[data-p9-linkl]')?.addEventListener('click', () => link('l'));
            if (kiosk()) box.querySelectorAll('input[type=file], textarea, [data-cq-go], [data-p9-linkp], [data-p9-linkl]').forEach(el => { el.disabled = true; });
        },
    };
    P2.add('gpstrack', {icon: '🥾', label: 'Parcours GPS (traces, repères, profil d’altitude)', render: GC.remember(gpstrack), noLegend: true, resolve: resolveGps,
        grids: [{key: 'tracks', label: 'Les parcours (importés : « Depuis l’app »)', cols: [C('name', 'Nom'), C('color', 'Couleur', 'color'), C('info', 'Points', 'readonly')]},
            {key: 'rows', label: 'Les repères (un par ligne)', cols: [C('name', 'Nom'), C('lat', 'Latitude', 'number', {ph: '45.2694'}), C('lon', 'Longitude', 'number', {ph: '1.7680'}), C('ele', 'Altitude (m)', 'number'), C('date', 'Date ou heure'), C('who', 'Relié à (personne ou lieu de ta base)', 'readonly')]}],
        options: [REC, C('colorBy', 'Couleur du tracé', 'select', {choices: [['', 'Une couleur par parcours'], ['speed', 'Selon la vitesse'], ['ele', 'Selon l’altitude'], ['time', 'Selon l’heure (ou la date)']]}),
            C('kmStep', 'Bornes kilométriques', 'select', {choices: [['', 'Automatique'], ['1', 'Tous les 1 km'], ['2', 'Tous les 2 km'], ['5', 'Tous les 5 km'], ['10', 'Tous les 10 km'], ['50', 'Tous les 50 km'], ['none', 'Aucune']]}),
            C('profile', 'Profil d’altitude sous la carte', 'check', {def: true}), C('coords', 'Coordonnées des repères', 'select', {choices: [['', 'Pas écrites'], ['dec', 'En degrés décimaux'], ['dms', 'En degrés, minutes, secondes'], ['none', 'Jamais']]}),
            C('labels', 'Noms des repères', 'select', {choices: [['', 'Les 40 premiers'], ['all', 'Tous'], ['none', 'Aucun']]}), C('photos', 'Vignettes des photos', 'check', {def: true}),
            C('lineW', 'Épaisseur du tracé', 'range', {min: .3, max: 3, step: .1, def: 1}), ...mapOpts, ...COMMON],
        sample: GPS_SAMPLE, fromApp: gpsApp,
        animParams: [{key: 'progress', label: 'Avancée du parcours', min: 0, max: 1, step: .005, default: 0, apply: (sp, v) => ({...sp, o: {...(sp.o || {}), __progress: v}})}], describe: spec => i18n('Parcours GPS : {a}, {b}.', {a: pl(rows(spec, 'tracks').length, 'parcours', 'parcours'), b: pl(rows(spec).length, 'repère')})});

    /* ═══════════════════════════ 🚩 CARTE AUX DRAPEAUX ═══════════════════════════ */
    const FI_DIR = 'assets/vendor/flag-icons/';
    const FI_LOAD = async () => { const r = await fetch(FI_DIR + 'countries.json', {credentials: 'same-origin'}); if (!r.ok) throw new Error('flag-icons'); const j = await r.json(); return new Map(j.map(([c, en, cont, iso]) => [c, {code: c, en, iso: !!iso}])); }, fiList = () => load('fi', FI_LOAD);
    let DN = null; const regionName = cc => { try { DN ||= new Intl.DisplayNames([loc()], {type: 'region'}); const n = DN.of(cc.toUpperCase()); return n && n !== cc.toUpperCase() ? n : ''; } catch (_) { return ''; } };
    /** le nom d'un drapeau : le pays dans la langue de l'app, sinon le nom anglais, sinon celui du pack */
    function flagName(key) {
        if (key.startsWith('fi:')) { const c = key.slice(3), e = DATA.get('fi')?.data?.get(c); return (c.length === 2 && regionName(c)) || GC.loaded('monde-50m')?.index.get(c)?.name || e?.en || c.toUpperCase(); }
        const r = packIdx()?.byQ.get(key.slice(2)); return r ? str(r.place || r.name, 80) : key;
    }
    /** les packs de drapeaux installés (🔎 Enquête photo → 🖼 Galeries → 🚩 Drapeaux), lus une fois */
    const PACK_LOAD = async () => { const G = ext.enquetePhotoGalleries; if (!G?.load) return []; const d = await G.load('flags'); return (d?.rows || []).filter(r => r && !String(r.id || '').startsWith('fi-') && IMG_OK.test(String(r.src || ''))); }, packRows = () => load('packs', PACK_LOAD);
    const STRIP = /^(drapeau|bannière|banniere|flag|bandera|bandiera|flagge|vlag|bandeira|flaga)\s+(?:(?:of|de|du|des|de la|de l|d|del|della|dello|von|van|do|da|dos|das|der)\s+)?(?:the\s+|la\s+|le\s+|l\s+)?/;
    const ADMIN = /^(etat|state|province|provincia|region|regione|departement|department|canton|land|comte|county|territoire|territory)\s+(?:(?:of|de|du|des|de la|de l|d|del)\s+)?/;
    const keysOf = s => { const f = fold(s).replace(/\s*\(.*$/, ''), a = f.replace(STRIP, '').trim(), b = a.replace(ADMIN, '').trim(); return [...new Set([f, a, b].filter(x => x.length > 1))]; };
    let PIDX = null, PIDX_SRC = null;
    function packIdx() {
        const list = DATA.get('packs')?.data; if (!list) return null; if (PIDX && PIDX_SRC === list) return PIDX;
        const byKey = new Map(), byQ = new Map();
        list.forEach(r => { if (r.q && (!byQ.has(r.q) || (r.to === null && byQ.get(r.q).to !== null))) byQ.set(r.q, r); [r.place, r.name].forEach(n => keysOf(n).forEach(k => { const l = byKey.get(k); if (l) l.push(r); else byKey.set(k, [r]); })); });
        PIDX_SRC = list; return (PIDX = {byKey, byQ});
    }
    /** le pays d'une zone de fond (pour « sans ceux nés dans le pays même » et le choix du pack) */
    const zoneCC = (base, z) => { const id = String(base?.id || ''); if (/^monde/.test(id)) return z.id; const m = id.match(/^(?:adm1|reg|nuts3)-([A-Z]{2})$/); if (m) return m[1]; if (/^fr-/.test(id)) return 'FR'; if (/^be-/.test(id)) return 'BE'; if (/^ch-/.test(id)) return 'CH'; if (/^lu-/.test(id)) return 'LU'; if (/^us-/.test(id)) return 'US'; if (/^eu-/.test(id)) { const c = z.id.slice(0, 2); return c === 'EL' ? 'GR' : c === 'UK' ? 'GB' : c; } return ''; };
    const countryLevel = base => /^monde/.test(String(base?.id || ''));
    /** 🚩 le drapeau d'une zone : flag-icons (pays, Angleterre, Écosse, Catalogne…) ou un pack installé ; null sinon */
    function ownFlag(base, z) {
        const FI = DATA.get('fi')?.data; if (!FI) return null;
        if (countryLevel(base)) { const c = z.id.toLowerCase(); return FI.has(c) ? 'fi:' + c : null; }
        const names = [z.name, ...(z.alt || [])].flatMap(keysOf), cc = zoneCC(base, z).toLowerCase();
        for (const [c, e] of FI) if (!e.iso && c.startsWith(cc + '-') && names.includes(fold(e.en))) return 'fi:' + c;
        const I = packIdx(); if (!I) return null;
        const cand = [...new Set(names.flatMap(k => I.byKey.get(k) || []))].filter(r => !r.cc || !cc || r.cc === cc).filter(r => r.cat !== 'ville' || /^(fr|be|ch|lu)-/.test(String(base.id)) === false);
        if (!cand.length) return null;
        cand.sort((a, b) => (a.to === null ? 0 : 1) - (b.to === null ? 0 : 1) || (a.cat === 'region' ? 0 : 1) - (b.cat === 'region' ? 0 : 1) || String(a.name).length - String(b.name).length);
        return 'q:' + cand[0].q;
    }
    /** ce qu'on tape dans la colonne « Drapeau » : « it », « gb-sct », « Italie », « Q1234 » (un drapeau d'un pack), « Texas » */
    function flagOfText(v) {
        const s = str(v, 120); if (!s) return null; const FI = DATA.get('fi')?.data;
        if (/^(fi|q):/i.test(s)) return /^q:/i.test(s) ? 'q:' + s.slice(2).toUpperCase() : s.toLowerCase();
        if (/^Q\d+$/i.test(s)) return 'q:' + s.toUpperCase();
        if (FI?.has(s.toLowerCase())) return 'fi:' + s.toLowerCase();
        const w = GC.loaded('monde-50m'), z = w && GC.matchZone(w, s); if (z && FI?.has(z.id.toLowerCase())) return 'fi:' + z.id.toLowerCase();
        if (FI) for (const [c, e] of FI) if (fold(e.en) === fold(s) || (c.length === 2 && fold(regionName(c)) === fold(s))) return 'fi:' + c;
        const I = packIdx(), hit = I && keysOf(s).map(k => I.byKey.get(k)?.[0]).find(Boolean); return hit ? 'q:' + hit.q : null;
    }
    /** l'image d'un drapeau, en data: (fichier de l'app ou image du pack), au besoin réduite */
    const IMG_LOAD = key => async () => {
        if (key.startsWith('fi:')) { const c = key.slice(3); if (!/^[a-z]{2}(-[a-z0-9]{2,4})?$|^[a-z]{3,6}$/.test(c)) return null; const r = await fetch(`${FI_DIR}4x3/${c}.svg`, {credentials: 'same-origin'}); if (!r.ok) return null;
            const url = 'data:image/svg+xml;base64,' + b64(new Uint8Array(await r.arrayBuffer())); const out = await shrink(url); return {url: out, ar: 4 / 3}; }
        const row = (await packRows(), packIdx())?.byQ.get(key.slice(2)); if (!row) return null; const url = await shrink(String(row.src), 60000); return IMG_OK.test(url) ? {url, ar: aspectOf(url)} : null;
    }, imgOf = key => load('img:' + key, IMG_LOAD(key));
    /** les zones et leur drapeau : Map(zone → {key, name, n, second, tie}), les drapeaux qui manquent, ce qu'on n'a pas su lire */
    function assign(spec, base) {
        const o = spec.o || {}, mode = ['own', 'hand'].includes(o.mode) ? o.mode : '', Z = new Map(), miss = [], unknown = new Set(); let people = 0;
        if (mode === 'own') { base.zones.forEach(z => { if (z.old) return; const k = ownFlag(base, z); if (k) Z.set(z, {key: k, n: 1}); else if (!z.outre) miss.push(z.name); }); return {mode, Z, miss, unknown: [], people}; }
        if (mode === 'hand') {
            rows(spec, 'hand', 5000).forEach(r => { const zl = str(r.zone, 120); if (!zl) return; const z = GC.zoneOfRow ? GC.zoneOfRow(spec, base, zl).z : GC.matchZone(base, zl); if (!z) { unknown.add(zl.slice(0, 40)); return; }
                const k = flagOfText(r.flag); if (!k) { if (str(r.flag)) miss.push(`${z.name} (${str(r.flag, 30)})`); return; } Z.set(z, {key: k, n: 1}); });
            return {mode, Z, miss, unknown: [...unknown], people};
        }
        // le pays d'origine le plus fréquent de ceux qui ont vécu, se sont mariés ou sont morts dans la zone
        const world = GC.loaded('monde-50m') || GC.loaded('monde-110m'), FI = DATA.get('fi')?.data, memoC = new Map(), memoZ = new Map(), excl = o.native !== true;
        const ccOf = r => { const k = `${str(r.origin, 80)}|${str(r.born, 120)}`; if (memoC.has(k)) return memoC.get(k); let c = null;
            const t = str(r.origin, 80); if (t) { if (/^[A-Za-z]{2}$/.test(t)) c = t.toUpperCase(); else { const z = world && GC.matchZone(world, t); if (z) c = z.id; } }
            if (!c && r.born && world) { const p = GC.placeOf(spec, str(r.born, 120), []); if (p) { const z = GC.zoneOfPlace(world, {lat: p[1], lon: p[0], name: '', country: ''}); if (z) c = z.id; } }
            memoC.set(k, c); return c; };
        const zoneOf = r => { const k = `${str(r.label, 120)}|${str(r.state, 80)}`; if (memoZ.has(k)) return memoZ.get(k); let z = null; const p = GC.placeOf(spec, str(r.label, 120), []);
            if (p) z = GC.zoneOfPlace(base, {lat: p[1], lon: p[0], name: p[2], country: str(r.country, 60), state: str(r.state, 60), county: '', code: ''}) || nameNear(base, p) || nearZone(base, p[0], p[1]);
            if (!z && (r.state || r.label)) z = GC.matchZone(base, str(r.state, 80) || str(r.label, 120)) || null;
            memoZ.set(k, z); return z; };
        const by = new Map(), seen = new Set(), first = new Map();
        rows(spec, 'rows', 60000).forEach(r => {
            const z = zoneOf(r); if (!z) { if (str(r.label)) unknown.add(str(r.label, 40)); return; }
            const c = ccOf(r); if (!c) return; if (excl && zoneCC(base, z) === c) return;
            const who = `${r.pid || str(r.name, 120)}|${z.i}`; if (seen.has(who)) return; seen.add(who);
            let e = by.get(z); if (!e) by.set(z, e = new Map()); e.set(c, (e.get(c) || 0) + 1); people++;
            const y = yearOf(r.date); if (y !== null && (!first.has(z) || y < first.get(z))) first.set(z, y);
        });
        const min = Math.round(optN(o, 'minN', 1, 1, 1000));
        by.forEach((m, z) => { const list = [...m].sort((a, b) => b[1] - a[1] || flagName('fi:' + a[0].toLowerCase()).localeCompare(flagName('fi:' + b[0].toLowerCase()), 'fr')); const tot = list.reduce((a, x) => a + x[1], 0); if (list[0][1] < min) return;
            const key = c => (FI?.has(c.toLowerCase()) ? 'fi:' + c.toLowerCase() : null), k0 = key(list[0][0]); if (!k0) { miss.push(list[0][0]); return; }
            Z.set(z, {key: k0, n: list[0][1], tot, second: list[1] && key(list[1][0]) ? {key: key(list[1][0]), n: list[1][1]} : null, tie: !!list[1] && list[1][1] === list[0][1], y: first.get(z) ?? null}); });
        return {mode, Z, miss, unknown: [...unknown], people};
    }
    /** un point tout près d'une côte (contours simplifiés : New York, Venise…) → la zone la plus proche, à moins de 0,4° */
    function nearZone(base, lon, lat) {
        if (base.communes) return null; let best = null, bd = Infinity;
        for (const z of base.zones) { if (z.old || lon < z.bbox[0] - .4 || lon > z.bbox[2] + .4 || lat < z.bbox[1] - .4 || lat > z.bbox[3] + .4) continue;
            for (const poly of z.polys) { const r = poly[0]; for (let i = 0; i < r.length; i += 2) { const d = (r[i] - lon) ** 2 + (r[i + 1] - lat) ** 2; if (d < bd) { bd = d; best = z; } } } }
        return bd <= .16 ? best : null;
    }
    /** « New York » tout près de l'État de New York (et pas de son voisin) : le nom l'emporte s'il désigne une zone toute proche */
    const nameNear = (base, p) => { if (base.communes) return null; const z = GC.matchZone(base, p[2]); return z && p[0] >= z.bbox[0] - .4 && p[0] <= z.bbox[2] + .4 && p[1] >= z.bbox[1] - .4 && p[1] <= z.bbox[3] + .4 ? z : null; };
    const revealOf = o => (o.__reveal === undefined || o.__reveal === null || o.__reveal === '' || !Number.isFinite(Number(o.__reveal)) ? null : clamp(Number(o.__reveal), 0, 1));
    /** l'ordre d'arrivée des drapeaux : la première année connue, puis le nom de la zone */
    const revealOrder = Z => [...Z.keys()].sort((a, b) => { const ya = Z.get(a).y ?? Infinity, yb = Z.get(b).y ?? Infinity; return ya - yb || String(a.name).localeCompare(String(b.name), 'fr'); });
    /** les morceaux d'un tracé « M…Z M…Z » : leurs boîtes (une image par grand morceau ; les trous et enclaves restent dans le découpage) */
    function piecesOf(d) {
        const out = []; String(d).split('M').forEach(p => { if (!p) return; const n = p.match(/-?\d+(?:\.\d+)?/g); if (!n || n.length < 6) return; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i + 1 < n.length; i += 2) { const x = +n[i], y = +n[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } out.push([x0, y0, x1, y1]); });
        out.sort((a, b) => (b[2] - b[0]) * (b[3] - b[1]) - (a[2] - a[0]) * (a[3] - a[1]));
        const keep = []; for (const b of out) { if ((b[2] - b[0]) * (b[3] - b[1]) < 4) break; if (keep.some(k => b[0] >= k[0] - .5 && b[1] >= k[1] - .5 && b[2] <= k[2] + .5 && b[3] <= k[3] + .5)) continue; keep.push(b); if (keep.length >= 6) break; }
        return keep;
    }
    function flagmap(spec, W, fs) {
        const o = spec.o || {}, mode = ['own', 'hand'].includes(o.mode) ? o.mode : '', view = GC.viewOf(o), baseId = GC.baseIdOf(o, view), ctxId = GC.ctxIdOf(o, baseId, view);
        const wait = GC.needBases(spec, W, [baseId, ctxId, mode === '' ? 'monde-50m' : '', mode === 'hand' ? 'monde-50m' : ''].filter(Boolean)); if (wait) return wait;
        want('fi', FI_LOAD); if (mode !== '') want('packs', PACK_LOAD);
        if (!isReady('fi') || (mode !== '' && !isReady('packs'))) return waitSvg(spec, W, '🚩 ' + i18n('Chargement des drapeaux…'));
        const base = GC.loaded(baseId), ctx = ctxId ? GC.loaded(ctxId) : null, A0 = assign(spec, base);
        const keys = [...new Set([...A0.Z.values()].flatMap(e => [e.key, (o.second !== false || e.tie) && e.second ? e.second.key : null]).filter(Boolean))];
        keys.forEach(k => want('img:' + k, IMG_LOAD(k)));
        if (keys.some(k => !isReady('img:' + k))) return waitSvg(spec, W, '🚩 ' + i18n('Chargement des drapeaux…'));
        const IMG = new Map(keys.map(k => [k, DATA.get('img:' + k)?.data]).filter(([, v]) => v?.url));
        // 🎞 __reveal (0 → 1) : les drapeaux arrivent zone par zone (première date d'arrivée des personnes comptées, sinon par ordre alphabétique)
        const rv = revealOf(o); if (rv !== null) { const order = revealOrder(A0.Z), n = Math.round(rv * order.length); A0.Z = new Map(order.slice(0, n).map(z => [z, A0.Z.get(z)])); }
        const fz = clamp(num(o.flagSize) || 1, .5, 3);
        const uid = 'p9f' + (++seq), land = color(o.zoneColor, GC.LAND), line = color(o.flagLine, '#2b2b2b');
        const pr = GC.fitProj(GC.projOf(o, view), view, W, clamp(num(o.height) || 2400, 120, 3000), !num(o.height));
        const fillOf = z => { const e = A0.Z.get(z); return e ? {fill: '#efece4', title: `${z.name} : ${flagName(e.key)}${e.tot ? ` (${e.n} / ${e.tot})` : ''}${e.tie ? ' · ' + i18n('à égalité') : ''}`} : {fill: land, title: ''}; };
        const B = GC.drawBase({...spec, o: {...o, borderColor: o.borderColor || '#cfcabe'}}, base, ctx, pr, W, pr.h, fillOf, uid);
        // les drapeaux : un symbole par drapeau (l'image une seule fois), découpé par chaque zone
        let defs = '', body = '', borders = ''; const used = new Map(), sym = k => { if (!used.has(k)) { const im = IMG.get(k), id = `${uid}s${used.size}`, vw = 120, vh = Math.round(120 / (im.ar || 1.5));
            defs += `<symbol id="${id}" viewBox="0 0 ${vw} ${vh}" preserveAspectRatio="xMidYMid slice"><image href="${im.url}" width="${vw}" height="${vh}" preserveAspectRatio="xMidYMid slice"/></symbol>`; used.set(k, id); } return used.get(k); };
        const count = new Map(), corner = [];
        B.zones.forEach(({z, d}, j) => {
            const e = A0.Z.get(z); if (!e || !IMG.has(e.key)) return;
            const c = count.get(e.key) || {zones: 0, n: 0}; c.zones++; c.n += e.n || 0; count.set(e.key, c);
            const cid = `${uid}z${j}`, ps = piecesOf(d), s = sym(e.key);
            defs += `<clipPath id="${cid}"><path d="${d}" clip-rule="evenodd"/></clipPath>`;
            body += `<g class="p9-flag" data-p9-flag="${esc(e.key)}" data-p9-zone="${esc(z.id || z.name)}"${e.tie ? ' data-p9-tie="1"' : ''} clip-path="url(#${cid})">${tip(fillOf(z).title)}${ps.map(b => `<use href="#${s}" x="${r1(b[0])}" y="${r1(b[1])}" width="${r1(Math.max(1, b[2] - b[0]))}" height="${r1(Math.max(1, b[3] - b[1]))}"/>`).join('')}</g>`;
            borders += d;
            if (e.second && IMG.has(e.second.key) && (o.second !== false || e.tie) && ps[0]) corner.push({z, e, b: ps[0]});
        });
        let top = '';
        if (borders) top += `<path d="${borders}" fill="none" stroke="${line}" stroke-opacity=".85" stroke-width="${r2(clamp(num(o.flagLineW) || .8, .2, 4))}" stroke-linejoin="round" pointer-events="none"/>`;
        corner.forEach(({z, e, b}) => { const fw = clamp(fs * 1.5, 10, 26) * fz, fh = fw * .7; if (b[2] - b[0] < fw * 2.2 || b[3] - b[1] < fh * 2.2) return; let [x, y] = pr.p(z.label[0], z.label[1]); if (!Number.isFinite(x)) return; x += fw * .2; y += fh * .2;
            top += `<g data-p9-second="${esc(e.second.key)}"><rect x="${r1(x - .8)}" y="${r1(y - .8)}" width="${r1(fw + 1.6)}" height="${r1(fh + 1.6)}" fill="#ffffff"/><use href="#${sym(e.second.key)}" x="${r1(x)}" y="${r1(y)}" width="${r1(fw)}" height="${r1(fh)}"/>${tip(i18n('En 2e : {name} ({n})', {name: flagName(e.second.key), n: String(e.second.n)}))}</g>`;
            const c = count.get(e.second.key) || {zones: 0, n: 0}; c.small = (c.small || 0) + 1; count.set(e.second.key, c); });
        if (o.names) B.zones.forEach(({z}) => { if (!A0.Z.get(z)) return; const [x, y] = pr.p(z.label[0], z.label[1]); if (Number.isFinite(x)) top += T(x, y, z.name, {anchor: 'middle', size: clamp(fs * .62, 6, 12), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)'}); });
        let H = pr.h, after = '';
        if (!A0.Z.size) after += emptyMsg(W, pr.h, fs, mode === 'hand' ? 'Choisis un drapeau pour chaque zone (onglet Données, ou « Depuis l’app »).' : mode === 'own' ? 'Aucun drapeau trouvé pour ces zones : installe les drapeaux des régions.' : 'Prends les lieux de naissance de ta généalogie (« Depuis l’app »).');
        // la légende « Drapeaux présents » : chaque drapeau, son nom, ses zones (et ses personnes)
        const items = [...count].filter(([, c]) => c.zones || c.small).sort((a, b) => b[1].zones - a[1].zones || b[1].n - a[1].n);
        if (items.length) {
            const fw = fs * 1.6 * fz, fh = fs * 1.15 * fz, gap = fs, y0 = H + fs * .6, cw = Math.min(W, fw + fs * .8 + Math.max(...items.slice(0, 60).map(([k, c]) => DR.textW(`${flagName(k)} · ${pl(c.zones || 1, 'zone')}, ${pl(c.n || 10, 'personne')}${c.small ? ', ' + i18n('{n} fois en 2e', {n: '10'}) : ''}`, fs * .75)))), cols = Math.max(1, Math.floor(W / cw)), shown = items.slice(0, 60);
            after += `<g data-p9-legend="${items.length}">${T(0, y0 + fs * .5, i18n('Drapeaux présents'), {size: fs * .9, weight: 700})}`;
            shown.forEach(([k, c], i) => { const x = (i % cols) * cw, y = y0 + fs * 1.3 + Math.floor(i / cols) * (fh + gap * .6);
                const what = mode === '' ? [c.zones ? pl(c.zones, 'zone') : '', c.n ? pl(c.n, 'personne') : '', c.small ? i18n('{n} fois en 2e', {n: String(c.small)}) : ''].filter(Boolean).join(', ') : pl(c.zones, 'zone');
                after += `<g data-p9-item="${esc(k)}"><rect x="${r1(x - .5)}" y="${r1(y - .5)}" width="${r1(fw + 1)}" height="${r1(fh + 1)}" fill="none" stroke="#999" stroke-width=".5"/><use href="#${sym(k)}" x="${r1(x)}" y="${r1(y)}" width="${r1(fw)}" height="${r1(fh)}"/>${T(x + fw + fs * .4, y + fh / 2, `${flagName(k)} · ${what}`, {size: fs * .75})}</g>`; });
            after += '</g>'; H = y0 + fs * 1.3 + Math.ceil(shown.length / cols) * (fh + gap * .6) + fs * .2;
        }
        let svg = `<g data-c2-total="${A0.people || A0.Z.size}"></g><g data-geo-map="${uid}">${B.svg}<defs>${defs}</defs><g clip-path="url(#${uid}c)">${body}${top}</g>`
            + `<text x="${r1(W - 4)}" y="${r1(pr.h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#555" fill-opacity=".85">${esc(GC.attrOf(base, ctx) + ' · ' + i18n('drapeaux : flag-icons (MIT), Wikimedia Commons'))}</text><rect data-geo-hit="1" width="${r1(W)}" height="${r1(pr.h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>` + after;
        // les drapeaux qui manquent, ce qu'on n'a pas su placer
        const foot = [];
        if (A0.miss.length) foot.push([`🚩 ${i18n('Drapeau non installé : {list}', {list: A0.miss.slice(0, 8).join(', ') + (A0.miss.length > 8 ? '… (' + A0.miss.length + ')' : '')})}${kiosk() ? '' : ' · 📦 ' + i18n('Installer (Enquête photo → Galeries → Drapeaux)')}`, {fill: '#a5552a', install: true}]);
        if (A0.unknown.length) foot.push([`⚠ ${i18n('Pas trouvé sur cette carte : {list}', {list: A0.unknown.slice(0, 6).join(', ') + (A0.unknown.length > 6 ? '…' : '')})}`, {fill: '#a5552a'}]);
        if (mode === '' && A0.Z.size) foot.push([o.native === true ? i18n('Le pays de naissance le plus fréquent de ceux qui ont vécu, se sont mariés ou sont morts dans chaque zone.') : i18n('Le pays de naissance le plus fréquent de ceux qui ont vécu, se sont mariés ou sont morts dans chaque zone (sans ceux nés dans le pays même).'), {}]);
        if (foot.length) { const L = wrapLines(foot.map(([s, x]) => [s, x]), H, fs, W); svg += A0.miss.length ? `<g class="p9-inst" data-p9-install="1" role="button" tabindex="0">${L.svg}</g>` : L.svg; H += L.h; }
        return {h: H, svg, legend: [], geo: {uid, pr, w: W, h: pr.h}, desc: i18n('Carte aux drapeaux : {a}, {b}.', {a: pl(A0.Z.size, 'zone'), b: pl(items.length, 'drapeau', 'drapeaux')})};
    }
    async function resolveFlags(spec) {
        const s = await GC.resolve(spec), o = s.o || {}, mode = ['own', 'hand'].includes(o.mode) ? o.mode : '';
        await Promise.all([fiList(), GC.load('monde-50m').catch(() => {}), mode !== '' ? packRows() : null]);
        const view = GC.viewOf(o), base = await GC.load(GC.baseIdOf(o, view)).catch(() => null);
        if (base) { const A0 = assign(s, base); await Promise.all([...new Set([...A0.Z.values()].flatMap(e => [e.key, e.second?.key]).filter(Boolean))].map(imgOf)); }
        return s;
    }
    const STATES = {NY: ['Albany', 42.6526, -73.7562], MA: ['Boston', 42.3601, -71.0589], LA: ['La Nouvelle-Orléans', 29.9511, -90.0715], MN: ['Minneapolis', 44.9778, -93.265], TX: ['San Antonio', 29.4241, -98.4936], CA: ['Los Angeles', 34.0522, -118.2437],
        IL: ['Chicago', 41.8781, -87.6298], PA: ['Pittsburgh', 40.4406, -79.9959], WI: ['Milwaukee', 43.0389, -87.9065], ME: ['Lewiston', 44.1004, -70.2148], RI: ['Providence', 41.824, -71.4128], NJ: ['Newark', 40.7357, -74.1724], MI: ['Détroit', 42.3314, -83.0458], OH: ['Cleveland', 41.4993, -81.6944]};
    function FLAG_SAMPLE() {
        const NAMES = ['MAZAUD', 'LACOMBE', 'DURAND'], FIRST = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'Louis', 'Rose'], out = []; let k = 0;
        const add = (st, origin, n) => { const [c, la, lo] = STATES[st]; for (let i = 0; i < n; i++, k++) out.push({name: `${FIRST[k % 8]} ${NAMES[k % 3]}`, origin, label: `${c} ${la}, ${lo}`, date: String(1840 + (k * 7) % 80)}); };
        add('NY', 'Italie', 5); add('NY', 'Irlande', 3); add('MA', 'Irlande', 4); add('MA', 'Italie', 2); add('LA', 'France', 4); add('MN', 'Allemagne', 3); add('MN', 'Norvège', 2); add('TX', 'Mexique', 3); add('TX', 'Allemagne', 1);
        add('CA', 'Mexique', 4); add('CA', 'Chine', 2); add('IL', 'Pologne', 3); add('IL', 'Allemagne', 2); add('PA', 'Allemagne', 3); add('WI', 'Allemagne', 3); add('ME', 'Canada', 3); add('RI', 'Portugal', 2); add('RI', 'Italie', 2);
        add('NJ', 'Italie', 3); add('MI', 'Pologne', 2); add('MI', 'Canada', 1); add('OH', 'Hongrie', 2);
        return {o: {title: i18n('D’où venaient-ils ? Le pays d’origine le plus fréquent, État par État'), map: 'pays', country: 'US', level: 'adm1', source: i18n('Exemple inventé : des familles imaginaires.')}, rows: out,
            hand: [{zone: 'Louisiane', flag: 'fr'}, {zone: 'Texas', flag: 'mx'}]};
    }
    /** « Depuis l'app » : la réponse « origins » → une ligne par personne et par lieu où elle a vécu */
    function originsToSpec(spec, r) {
        const s = clone(spec) || {}, P0 = r.places || {}; s.places = {};
        const nm = id => { const p = P0[id]; if (!p) return ''; if (p[1] !== null && p[2] !== null) s.places[fold(p[0])] = {lat: p[1], lon: p[2], n: p[0]}; return p[0]; };
        s.rows = [];
        (r.rows || []).forEach(([pid, b, lived, years]) => { const bp = P0[b]; if (!bp) return; const origin = bp[3] || '', born = bp[1] !== null ? `${bp[0]} ${bp[1]}, ${bp[2]}` : bp[0];
            (lived || []).forEach((id, i) => { const p = P0[id]; if (!p) return; s.rows.push({name: r.people?.[pid] || '', pid, origin, born, date: years?.[i] ? String(years[i]) : '', label: p[1] !== null ? `${p[0]} ${p[1]}, ${p[2]}` : nm(id), state: p[4] || p[5] || '', country: p[3] || ''}); }); });
        s.rows = s.rows.slice(0, 60000);
        return s;
    }
    const FLAG_MODES = [['', '🌍 Le pays d’origine le plus fréquent (des lieux de naissance)'], ['own', '🏳️ Le drapeau de chaque zone'], ['hand', '✋ À la main (un drapeau par zone)']];
    const flagApp = {
        html: () => pane('🚩 Les drapeaux de ta généalogie', 'Le pays de naissance de ceux qui ont vécu, se sont mariés ou sont morts dans chaque zone. Jamais un vivant ni une fiche confidentielle.',
            `${sel('mode', 'Les drapeaux', FLAG_MODES)}${sel('pop', 'Qui', POP)}`)
            + `<details class="p9-pick"><summary>${esc(i18n('🚩 Choisir un drapeau pour une zone (à la main)'))}</summary><div class="c2-form"><label>${esc(i18n('Zone'))}<input type="text" data-p9-zone list="p9-zones" autocomplete="off" placeholder="${esc(i18n('Texas, Bretagne, Italie…'))}"><datalist id="p9-zones"></datalist></label>
            <label>${esc(i18n('Chercher un drapeau'))}<input type="search" data-p9-q autocomplete="off" placeholder="${esc(i18n('Italie, Écosse, Texas…'))}"></label><div class="p9-res" data-p9-res role="listbox" aria-label="${esc(i18n('Drapeaux'))}"></div><p class="c2-msg" data-p9-pmsg role="status"></p>
            <p class="muted">${esc(i18n('Les pays sont livrés avec l’app ; les drapeaux des régions, États et provinces viennent des packs installés (Enquête photo → Galeries → Drapeaux).'))}</p></div></details>`,
        bind: (box, io) => {
            bindGo(box, async () => {
                if (kiosk()) throw new Error(i18n('Mode consultation : on regarde seulement.'));
                const mode = val(box, 'mode'), s0 = io.spec();
                if (mode === 'own') { s0.o = {...(s0.o || {}), mode: 'own'}; io.apply(s0); return i18n('Le drapeau de chaque zone'); }
                const r = await get9({what: 'origins', pop: val(box, 'pop'), root: startId()}); if (r.error) throw new Error(r.error);
                const s = originsToSpec(s0, r); if (!s.rows.length) throw new Error(i18n('Personne avec un lieu de naissance et un lieu de vie.'));
                s.o = {...(s.o || {}), mode: mode === 'hand' ? 'hand' : '', title: s.o?.title || i18n('D’où venait la famille ? Le pays d’origine le plus fréquent'), source: i18n('Source : ta généalogie (LCNDA), sans les vivants ni les fiches confidentielles.')};
                if (mode === 'hand') { await resolveFlags({...s, o: {...s.o, mode: ''}}); const base = GC.loaded(GC.baseIdOf(s.o, GC.viewOf(s.o))); if (base) { const A0 = assign({...s, o: {...s.o, mode: ''}}, base); s.hand = [...A0.Z].map(([z, e]) => ({zone: z.name, flag: e.key.replace(/^fi:/, '').replace(/^q:/, '')})); } }
                io.apply(s); return pl(new Set(s.rows.map(x => x.pid)).size, 'personne');
            });
            const q = box.querySelector('[data-p9-q]'), res = box.querySelector('[data-p9-res]'), zin = box.querySelector('[data-p9-zone]'), pm = box.querySelector('[data-p9-pmsg]');
            box.querySelector('.p9-pick')?.addEventListener('toggle', async () => { const s = io.spec(), o = s.o || {}; try { const b = await GC.load(GC.baseIdOf(o, GC.viewOf(o))); box.querySelector('#p9-zones').innerHTML = b.zones.filter(z => !z.old).slice(0, 800).map(z => `<option value="${esc(z.name)}"></option>`).join(''); } catch (_) {} fiList(); packRows(); });
            let tq = 0;
            q?.addEventListener('input', () => { clearTimeout(tq); tq = setTimeout(async () => {
                const k = fold(q.value); if (k.length < 2) { res.innerHTML = ''; return; } const FI = await fiList(), packs = await packRows() || [], out = [];
                FI?.forEach((e, c) => { if (out.length < 40 && (fold(e.en).includes(k) || (c.length === 2 && fold(regionName(c)).includes(k)) || c === k)) out.push({key: 'fi:' + c, name: (c.length === 2 && regionName(c)) || e.en, src: `${FI_DIR}4x3/${c}.svg`}); });
                packs.forEach(r => { if (out.length < 80 && (fold(r.name).includes(k) || fold(r.place).includes(k))) out.push({key: 'q:' + r.q, name: str(r.place || r.name, 60) + (r.from || r.to ? ` (${r.from ?? '…'}–${r.to ?? '…'})` : ''), src: r.src}); });
                res.innerHTML = out.length ? out.map(x => `<button type="button" class="p9-fl" data-p9-key="${esc(x.key)}" title="${esc(x.name)}"><img src="${esc(IMG_OK.test(x.src) || /^assets\/vendor\/flag-icons\/4x3\/[a-z0-9-]+\.svg$/.test(x.src) ? x.src : '')}" alt="" width="32" height="24"><span>${esc(x.name)}</span></button>`).join('') : `<p class="muted">${esc(i18n('Aucun drapeau de ce nom (installe les packs de drapeaux pour les régions).'))}</p>`;
            }, 160); });
            res?.addEventListener('click', e => { const b = e.target.closest('[data-p9-key]'); if (!b) return; if (kiosk()) return;
                const zone = str(zin?.value, 120); if (!zone) { pm.textContent = '⚠️ ' + i18n('Écris d’abord le nom de la zone.'); zin?.focus(); return; }
                const s = io.spec(), key = b.dataset.p9Key, flag = key.startsWith('fi:') ? key.slice(3) : key.slice(2); s.hand = rows(s, 'hand', 5000).filter(r => fold(r.zone) !== fold(zone)); s.hand.push({zone, flag});
                s.o = {...(s.o || {}), mode: 'hand'}; (io.set || io.apply)(s); pm.textContent = '✓ ' + i18n('{zone} : {flag}', {zone, flag: b.title}); });
        },
    };
    P2.add('flagmap', {icon: '🚩', label: 'Carte aux drapeaux (pays d’origine, drapeau de chaque zone)', render: GC.remember(flagmap), noLegend: true, resolve: resolveFlags,
        grids: [{key: 'rows', label: 'Les personnes (pour « pays d’origine »)', cols: [C('name', 'Personne'), C('origin', 'Pays de naissance (« Italie », « IT »)'), C('label', 'Lieu où elle a vécu (« Chicago 41.88, -87.63 »)'), C('state', 'Région ou État (facultatif)'), C('date', 'Année d’arrivée (facultatif)', 'text', {ph: '1890'})]},
            {key: 'hand', label: 'À la main : un drapeau par zone', cols: [C('zone', 'Zone (« Texas », « Bretagne », « 19 »)'), C('flag', 'Drapeau (« it », « gb-sct », « Italie », ou un drapeau d’un pack)')]}],
        options: [REC, C('mode', 'Les drapeaux', 'select', {choices: FLAG_MODES}), C('second', 'Le 2e pays en petit drapeau dans un coin', 'check', {def: true, when: s => !s.o?.mode}),
            C('native', 'Compter aussi ceux nés dans le pays même', 'check', {def: false, when: s => !s.o?.mode}), C('minN', 'Un drapeau à partir de', 'number', {min: 1, max: 1000, def: 1, unit: i18n('personnes'), when: s => !s.o?.mode}),
            C('names', 'Le nom des zones', 'check', {def: false}), C('flagSize', 'Taille des petits drapeaux', 'range', {min: .5, max: 3, step: .05, def: 1}), C('flagLine', 'Couleur des limites sur les drapeaux', 'color', {def: '#2b2b2b'}), C('flagLineW', 'Épaisseur des limites', 'range', {min: .2, max: 4, step: .1, def: .8}),
            ...(GC.mapOpts?.() || mapOpts), C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe'})],
        sample: FLAG_SAMPLE, fromApp: flagApp,
        animParams: [{key: 'flagSize', label: 'Taille des petits drapeaux', min: .5, max: 3, step: .05, default: 1}, {key: '__reveal', label: 'Les drapeaux qui arrivent', unit: '%', min: 0, max: 1, step: .01, default: 0, apply: (sp, v) => ({...sp, o: {...(sp.o || {}), __reveal: v}})}], describe: spec => i18n('Carte aux drapeaux : {n}.', {n: pl(rows(spec).length || rows(spec, 'hand').length, 'ligne')})});

    /* ═════════ Les clics dans l'aperçu : « 📦 Installer » les drapeaux ═════════ */
    if (typeof document !== 'undefined') {
        document.addEventListener('click', e => { const b = e.target.closest?.('[data-p9-install]'); if (!b || b.closest('.h-dg-mini') || kiosk()) return; e.preventDefault(); ext.enquetePhotoGalleries?.open?.('flags'); });
        const css = `.p9-res{display:flex;flex-wrap:wrap;gap:6px;max-height:220px;overflow:auto}.p9-fl{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 8px;border:1px solid var(--line,#ccc);border-radius:8px;background:var(--surface,#fff);color:inherit;cursor:pointer}.p9-fl img{border:1px solid rgba(0,0,0,.25)}.p9-fl span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:14em}.p9-fmt{font-size:.85em;overflow-wrap:anywhere}.p9-app textarea{width:100%;box-sizing:border-box}.p9-link,.p9-pick{margin-top:8px}.p9-chk{display:flex;gap:6px;align-items:center}`;
        const put = () => { if (document.getElementById('p9-css') || !document.head) return; const st = document.createElement('style'); st.id = 'p9-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }

    /* ═════════ « Graphique » : des points de départ tout prêts pour « Depuis l'app » ═════════ */
    const PRESETS = {
        flagmap: [['Le pays d’origine le plus fréquent (toute ma base)', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all'}], ['Le pays d’origine de mes ancêtres', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'anc'}],
            ['Le drapeau de chaque zone', {'[data-cq="mode"]': 'own'}], ['À la main, en partant de mes données', {'[data-cq="mode"]': 'hand', '[data-cq="pop"]': 'all'}],
            // « Qui est compté » : une mesure du catalogue commun (heritage-diagram-options.js, wirePeople)
            ['Le pays d’origine des hommes', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'p_men'}], ['Le pays d’origine des femmes', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'p_women'}],
            ['Le pays d’origine des arrivants (nés ailleurs)', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'mv_arr'}], ['Le pays d’origine de mes ancêtres côté mère', {'[data-cq="mode"]': '', '[data-cq="pop"]': 'all', '@what': 'p_mat'}]],
        gpstrack: [['Importer un fichier GPS (GPX, KML, FIT…)', {'[data-cq="src"]': 'file'}], ['L’itinéraire d’une vie (la personne de départ)', {'[data-cq="src"]': 'life'}],
            ['Les lieux de la famille et leurs coordonnées GPS', {'[data-cq="src"]': 'places', '[data-cq="pop"]': 'all'}], ['Des coordonnées tapées ou collées', {'[data-cq="src"]': 'paste'}]]};
    function presets() { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v; }); }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);

    const G9 = {parse, detect, coordOf, plusCode, xml, statsOf, climb, hav, dp, simplify, packTrack, unpack, addParsed, timeOf, exifOf, fromFit, lifeToSpec, placesToSpec, photosToTrack, FILE_MAX, STORE_MAX, MAXPTS, FORMATS};
    const F9 = {assign, ownFlag, flagOfText, flagName, fiList, packRows, imgOf, piecesOf, originsToSpec, keysOf, zoneCC, _data: DATA};
    ext.diagramCartesPlus9 = {PRESETS, presets, G9, F9, KINDS: ['flagmap', 'gpstrack']};
})();
