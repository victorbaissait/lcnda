/* LCNDA — 🗺 « Sur la carte » de la Battue (maquette validée : docs/design/battue-ajouts.html, section « 🗺 Sur la carte », 7 ajouts).
 * Sur la carte d'une battue (app-enquetes.js battueMapHtml, en SVG avec les contours des communes), une barre « 🗺 Sur la carte » :
 *  1) 🗺 Un fond sous les communes : carte de Cassini (XVIIIᵉ), carte de l'état-major (XIXᵉ), routes d'aujourd'hui (Plan IGN) ;
 *     en plus, à superposer : relief ombré et rivières (IGN). CHOIX : les tuiles sont dessinées DANS le SVG, sous les contours, avec
 *     la même projection que la carte (x = longitude, y = latitude, en ligne droite) : chaque tuile (Web Mercator) est posée par ses
 *     4 coins exacts ; à l'échelle d'une tuile, l'écart entre Mercator et la carte est bien plus petit qu'un pixel. Ainsi la carte
 *     de la battue garde tout ce qu'elle sait déjà (clic, survol, couleurs, filtre, impression) : pas besoin de passer sur une autre
 *     carte. Les adresses des tuiles sont celles de l'app (LCNDA_APP.mapTileUrl : hors ligne, la tuile de secours de l'app ;
 *     ext.mapBackgrounds.ign_relief et .ta_hydro) ; l'attribution exacte, avec son lien ↗, est écrite sous la carte (textes repris
 *     de heritage-carte-libre-sources.js et heritage-fonds-libres.js). Licence : Licence Ouverte 2.0 (Etalab) pour toutes ces couches
 *     de la Géoplateforme (sans clé ; conditions : cartes.gouv.fr/cgu).
 *  2) 📏 Les niveaux en kilomètres (cercles à 5, 10, 20 km, réglables, autour du centre de la commune de départ) ou en temps de
 *     marche (le « chemin le plus facile à pied » de la Carte à dessiner : ext.carteLibreQgis2.timeFrom sur la carte du relief
 *     installée ; sans relief : une estimation à 5 km/h avec 30 % de détours, et on le dit). Par frontière commune : le défaut.
 *  3) 🔥 Où chercher en premier ? Les communes où la famille a déjà des événements, et la distance habituelle entre les lieux de
 *     naissance des conjoints (api battue_carte) ; la commune conseillée ensuite, avec sa phrase. Une aide, pas une certitude.
 *  4) ⛪ Les paroisses d'avant 1792 : la couche « zones des paroisses » des diagrammes (api diagram_lot_c&what=parishes, la zone
 *     autour de chaque église) ; elle vient des paroisses notées dans tes lieux, donc elle ne couvre que ces endroits-là.
 *  5) 🏷 Les noms et le nombre de registres faits écrits sur la carte (lisibles à l'impression), masqués tout seuls quand ils se
 *     chevauchent ou qu'il y a trop de communes ; la légende des couleurs en dessous.
 *  6) 🎞 L'avancement qui se rejoue : ▶ / ❚❚, vitesse, d'après les dates (updated_at des états, created_at des annotations) ;
 *     🎬 vidéo par l'outil qui existe déjà (ext.diagramPerso.recordSvgs : le navigateur enregistre ; aucun FFmpeg).
 *  7) 🧭 Plusieurs battues sur une même carte : les communes faites ou commencées pour une autre battue ouverte, hachurées.
 *  + 📐 Améliorer dans l'atelier de mise en page (ext.v2bToLayout.image).
 * Réglages : gardés avec chaque battue dans « genealogie-enquetes-prefs » (clé existante) → battueCarte[id] = {bg, relief, rivers,
 *   dim, rings, km, walkStep, heat, parishes, labels, others, speed}. Invités, consultation, kiosque : on regarde, rien n'est enregistré.
 * Accroche : app-enquetes.js renderBattueDetail appelle LCNDA_EXT.battueCarte.mount(page, data, {bounds, w, h}).
 * API : window.LCNDA_EXT.battueCarte = {mount, proj, tileZoom, tilesFor, kmEllipse, centerOf, layoutLabels, heat, spouseSentence,
 *   timeline, stateAt, voronoi, othersIndex, walkBands, prefsFor, DEF, LAYERS}
 * Essai : tests/test-battue-carte.js ; textes : assets/i18n/src/battue-carte.tsv ; styles : assets/css/battue-carte.css
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const A = () => root.LCNDA_APP || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const isF = Number.isFinite;
    const r1 = v => Math.round(v * 10) / 10;
    const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const hasDoc = typeof document !== 'undefined';
    const ro = () => hasDoc && (!!document.body?.classList.contains('is-kiosk') || !!document.documentElement?.classList.contains('base-readonly') || !!root.LCNDA_GUEST);
    const toast = (m, k) => A().toast?.(m, k);

    /* ═════════ les réglages (avec chaque battue) ═════════ */
    const PKEY = 'genealogie-enquetes-prefs';
    const DEF = {bg: '', relief: false, rivers: false, dim: 45, rings: 'border', km: [5, 10, 20], walkStep: 60, heat: false, parishes: false, labels: 'auto', others: false, speed: 1};
    const MEM = new Map(); // invités et consultation : gardé le temps de la page seulement
    const readAll = () => { try { const v = JSON.parse(root.localStorage?.getItem(PKEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };
    function clean(p) {
        const o = {...DEF, ...(p && typeof p === 'object' ? p : {})};
        o.bg = ['', 'cassini', 'etatmajor', 'ign_planv2'].includes(o.bg) ? o.bg : '';
        o.rings = ['border', 'km', 'walk'].includes(o.rings) ? o.rings : 'border';
        o.km = (Array.isArray(o.km) ? o.km : DEF.km).map(Number).filter(v => isF(v) && v > 0 && v <= 200).slice(0, 5); if (!o.km.length) o.km = DEF.km.slice();
        o.walkStep = [30, 60, 120].includes(Number(o.walkStep)) ? Number(o.walkStep) : 60;
        o.dim = clamp(Number(o.dim) || DEF.dim, 10, 100);
        o.labels = ['auto', 'on', 'off'].includes(o.labels) ? o.labels : 'auto';
        o.speed = [0.5, 1, 2, 4].includes(Number(o.speed)) ? Number(o.speed) : 1;
        ['relief', 'rivers', 'heat', 'parishes', 'others'].forEach(k => { o[k] = o[k] === true; });
        return o;
    }
    function prefsFor(id) { const k = String(id); if (MEM.has(k)) return clean(MEM.get(k)); return clean(readAll().battueCarte?.[k]); }
    function savePrefs(id, patch) {
        const k = String(id), next = clean({...prefsFor(id), ...patch});
        if (ro()) { MEM.set(k, next); return next; }
        try { const all = readAll(), bc = all.battueCarte && typeof all.battueCarte === 'object' ? all.battueCarte : {}; bc[k] = next; const keys = Object.keys(bc); if (keys.length > 200) delete bc[keys[0]]; root.localStorage?.setItem(PKEY, JSON.stringify({...all, battueCarte: bc})); } catch (_) { MEM.set(k, next); }
        return next;
    }

    /* ═════════ la projection de la carte (celle d'app-enquetes.js battuePathForRing) ═════════ */
    const proj = (b, w, h) => ({x: lon => (lon - b.minLon) / (b.maxLon - b.minLon) * w, y: lat => h - (lat - b.minLat) / (b.maxLat - b.minLat) * h});
    const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
    const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z; };
    const x2lon = (x, z) => x / 2 ** z * 360 - 180;
    const y2lat = (y, z) => { const n = Math.PI - 2 * Math.PI * y / 2 ** z; return 180 / Math.PI * Math.atan(Math.sinh(n)); };
    /** le zoom des tuiles : environ une tuile de 256 px pour 256 px affichés, sans dépasser maxTiles */
    function tileZoom(b, px = 1000, [zMin, zMax] = [0, 18], maxTiles = 48) {
        let z = Math.floor(Math.log2(Math.max(1, px) / 256 * 360 / Math.max(1e-9, b.maxLon - b.minLon)));
        z = clamp(z, zMin, zMax);
        const count = zz => (Math.floor(lon2x(b.maxLon, zz)) - Math.floor(lon2x(b.minLon, zz)) + 1) * (Math.floor(lat2y(b.minLat, zz)) - Math.floor(lat2y(b.maxLat, zz)) + 1);
        while (z > zMin && count(z) > maxTiles) z--;
        return z;
    }
    /** les tuiles qui couvrent le cadre, chacune posée par ses coins exacts dans la projection de la carte */
    function tilesFor(b, w, h, z) {
        const P = proj(b, w, h), out = [];
        const x0 = Math.floor(lon2x(b.minLon, z)), x1 = Math.floor(lon2x(b.maxLon, z)), y0 = Math.floor(lat2y(b.maxLat, z)), y1 = Math.floor(lat2y(b.minLat, z));
        for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
            if (y < 0 || y >= 2 ** z) continue;
            const X = P.x(x2lon(x, z)), X2 = P.x(x2lon(x + 1, z)), Y = P.y(y2lat(y, z)), Y2 = P.y(y2lat(y + 1, z));
            out.push({z, x: ((x % 2 ** z) + 2 ** z) % 2 ** z, y, X, Y, W: X2 - X, H: Y2 - Y});
        }
        return out;
    }
    /** un cercle de km kilomètres autour de [lon, lat] : une ellipse dans la carte (les degrés de longitude sont plus courts) */
    function kmEllipse(c, km, b, w, h) {
        const P = proj(b, w, h), kx = 111.32 * Math.max(.1, Math.cos(c[1] * Math.PI / 180));
        return {cx: P.x(c[0]), cy: P.y(c[1]), rx: km / kx / (b.maxLon - b.minLon) * w, ry: km / 111.32 / (b.maxLat - b.minLat) * h};
    }
    /** le centre d'une commune : son centroïde s'il est connu, sinon le milieu de son cadre */
    const centerOf = c => { const la = Number(c.centroid_lat), lo = Number(c.centroid_lon); if (isF(la) && isF(lo) && (la || lo)) return [lo, la]; return [(Number(c.min_lon) + Number(c.max_lon)) / 2, (Number(c.min_lat) + Number(c.max_lat)) / 2]; };
    const kmBetween = (a, b) => { const r = Math.PI / 180, s = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 6371.0088 * 2 * Math.atan2(Math.sqrt(s), Math.sqrt(Math.max(0, 1 - s))); };

    /* ═════════ 🏷 les noms : les plus importants d'abord, sans se chevaucher ═════════ */
    /** items [{id, x, y, lines: [texte], prio}] ; fs : taille du texte (unités de la carte) → les items gardés (avec leur cadre) */
    function layoutLabels(items, {fs = 12, w = 1000, h = 560, max = 400} = {}) {
        const placed = [], out = [];
        [...items].sort((a, b) => b.prio - a.prio).forEach(it => {
            if (out.length >= max || !isF(it.x) || !isF(it.y)) return;
            const tw = Math.max(...it.lines.map((t, i) => String(t).length * fs * (i ? .5 : .56))), th = it.lines.length * fs * 1.15;
            const box = [it.x - tw / 2 - 2, it.y - th / 2 - 2, it.x + tw / 2 + 2, it.y + th / 2 + 2];
            if (box[0] < 0 || box[2] > w || box[1] < 0 || box[3] > h) return;
            if (placed.some(p => !(box[2] < p[0] || box[0] > p[2] || box[3] < p[1] || box[1] > p[3]))) return;
            placed.push(box); out.push({...it, box});
        });
        return out;
    }

    /* ═════════ 🔥 où chercher en premier ═════════ */
    /** « 80 % venaient de moins de 12 km » (la distance entre les lieux de naissance des deux conjoints) */
    function spouseSentence(sp) {
        if (!sp || !(sp.n >= 3) || !isF(sp.p80)) return '';
        return i18n('{pct} % des conjoints de ta famille venaient de moins de {km} km l’un de l’autre ({n} couples).', {pct: 80, km: fr(Math.max(1, Math.ceil(sp.p80))), n: sp.n});
    }
    /** la part des couples nés à plus de d km l'un de l'autre (la courbe de la base, sinon une décroissance douce) */
    const beyond = (sp, d) => { if (sp && sp.n >= 3 && Array.isArray(sp.cdf) && sp.cdf.length) { const k = clamp(d, 0, sp.cdf.length - 1), i = Math.floor(k), f = k - i; const c = sp.cdf[i] + ((sp.cdf[Math.min(sp.cdf.length - 1, i + 1)] ?? sp.cdf[i]) - sp.cdf[i]) * f; return Math.max(.02, 1 - c); } return Math.exp(-d / 10); };
    /** les scores : chaque commune pas encore faite reçoit le poids des événements de la famille autour (plus près = plus) et du départ
     *  → {scores: {insee: 0..1}, best, why: {km, famName, famN, famKm}} */
    function heat(communes, family = {}, sp = null, startInsee = '') {
        const C = communes.map(c => ({c, insee: String(c.insee_code), at: centerOf(c)})).filter(x => isF(x.at[0]) && isF(x.at[1]));
        const start = C.find(x => x.insee === String(startInsee)) || C.find(x => Number(x.c.level) === 0) || C[0];
        const fam = C.filter(x => Number(family[x.insee]) > 0);
        const raw = {};
        C.forEach(x => {
            let s = start ? 2 * beyond(sp, kmBetween(x.at, start.at)) : 0;
            fam.forEach(f => { s += Math.min(20, Number(family[f.insee])) * beyond(sp, kmBetween(x.at, f.at)); });
            raw[x.insee] = s;
        });
        const max = Math.max(1e-9, ...Object.values(raw)), scores = {};
        Object.entries(raw).forEach(([k, v]) => { scores[k] = Math.round(v / max * 1000) / 1000; });
        const open = C.filter(x => !['done'].includes(x.c.commune_status || 'not_started'));
        const best = open.sort((a, b) => raw[b.insee] - raw[a.insee] || Number(a.c.level) - Number(b.c.level) || String(a.c.name).localeCompare(String(b.c.name), 'fr'))[0] || null;
        let why = null;
        if (best) {
            const pull = x => Number(family[x.f.insee]) * beyond(sp, x.d), nearFam = fam.map(f => ({f, d: kmBetween(best.at, f.at)})).sort((a, z) => pull(z) - pull(a))[0];
            why = {km: start ? kmBetween(best.at, start.at) : 0, famName: nearFam ? nearFam.f.c.name : '', famN: nearFam ? Number(family[nearFam.f.insee]) : 0, famKm: nearFam ? nearFam.d : 0, here: Number(family[best.insee]) || 0};
        }
        return {scores, best: best ? best.insee : '', bestName: best ? best.c.name : '', why};
    }
    function heatSentence(H, sp) {
        if (!H.best) return i18n('Toutes les communes sont faites : rien à conseiller.');
        const w = H.why || {}, parts = [i18n('Conseillée ensuite : {name}.', {name: H.bestName})];
        if (w.km > .5) parts.push(i18n('Elle est à {km} km du départ.', {km: fr(w.km, w.km < 10 ? 1 : 0)}));
        if (w.here) parts.push(i18n('Événements de ta famille déjà notés ici : {n}.', {n: w.here}));
        else if (w.famN) parts.push(i18n('Événements de ta famille à {name}, à {km} km : {n}.', {n: w.famN, name: w.famName, km: fr(w.famKm, w.famKm < 10 ? 1 : 0)}));
        const s = spouseSentence(sp); if (s) parts.push(s);
        return parts.join(' ');
    }

    /* ═════════ 🎞 l'avancement dans le temps ═════════ */
    const dayOf = s => String(s || '').slice(0, 10);
    /** dates {statuses: [[insee, status, updated_at]], items: [[insee, status, created_at, updated_at]]} → {days: [AAAA-MM-JJ], first: {insee: jour}, last: {insee: [jour, état]}} */
    function timeline(dates) {
        const first = {}, last = {}, days = new Set();
        (dates?.items || []).forEach(([insee, , created]) => { const d = dayOf(created); if (!/^\d{4}-\d\d-\d\d$/.test(d)) return; if (!first[insee] || d < first[insee]) first[insee] = d; days.add(d); });
        (dates?.statuses || []).forEach(([insee, status, upd]) => { const d = dayOf(upd); if (!/^\d{4}-\d\d-\d\d$/.test(d)) return; last[insee] = [d, status]; days.add(d); });
        return {days: [...days].sort(), first, last};
    }
    /** l'état d'une commune le jour d : son état enregistré dès sa date ; avant, « commencée » dès sa première annotation */
    function stateAt(T, insee, d) {
        const L = T.last[insee]; if (L && L[0] <= d) return L[1];
        const F = T.first[insee]; if (F && F <= d) return 'unfinished';
        return 'not_started';
    }

    /* ═════════ ⛪ les zones des paroisses (même méthode que les diagrammes : la cellule de Voronoï de chaque église) ═════════ */
    function voronoi(pts, w, h) {
        const G = ext.diagramCartes?.voronoi; if (typeof G === 'function') return G(pts, w, h);
        const clip = (poly, ax, ay, bx, by) => { const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, side = (x, y) => (x - mx) * dx + (y - my) * dy, out = [];
            for (let k = 0; k < poly.length; k++) { const [x1, y1] = poly[k], [x2, y2] = poly[(k + 1) % poly.length], s1 = side(x1, y1), s2 = side(x2, y2);
                if (s1 <= 0) out.push([x1, y1]); if ((s1 < 0 && s2 > 0) || (s1 > 0 && s2 < 0)) { const t = s1 / (s1 - s2); out.push([x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]); } }
            return out; };
        return pts.map((a, i) => { let poly = [[-2, -2], [w + 2, -2], [w + 2, h + 2], [-2, h + 2]];
            const near = pts.map((b, j) => [j, (b.x - a.x) ** 2 + (b.y - a.y) ** 2]).filter(([j]) => j !== i).sort((p, q) => p[1] - q[1]);
            for (const [j, d2] of near) { const r = Math.max(...poly.map(([x, y]) => (x - a.x) ** 2 + (y - a.y) ** 2)); if (d2 > 4 * r) break; if (d2 < 1e-6) continue; poly = clip(poly, a.x, a.y, pts[j].x, pts[j].y); if (poly.length < 3) break; }
            return poly; });
    }

    /* ═════════ 🧭 les autres battues ═════════ */
    /** others [{id, title, communes: {insee: [état, annotations, faites]}}] → {insee: [{id, title, status, n, d}]} */
    function othersIndex(others) {
        const idx = {};
        (others || []).forEach(o => Object.entries(o.communes || {}).forEach(([insee, v]) => { (idx[insee] ||= []).push({id: o.id, title: o.title, status: v[0], n: Number(v[1]) || 0, d: Number(v[2]) || 0}); }));
        return idx;
    }

    /* ═════════ 📏 temps de marche : les tranches ═════════ */
    const fmtMin = m => { if (!isF(m)) return '—'; const t = Math.round(m); return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`; };
    /** la tranche d'une durée (minutes) : 0 = moins d'un pas, 1 = un à deux pas… (5 au plus) */
    const walkBands = (min, step) => (isF(min) ? Math.min(5, Math.floor(min / step)) : -1);

    /* ═════════ les couches de fond ═════════ */
    const LO = 'https://www.etalab.gouv.fr/licence-ouverte-open-licence/';
    const LAYERS = {
        cassini: {label: 'Carte de Cassini (XVIIIᵉ siècle)', z: [6, 14], attr: '© BnF / IGN — Géoplateforme, carte de Cassini · Licence Ouverte 2.0', url: LO},
        etatmajor: {label: 'Carte de l’état-major (XIXᵉ siècle)', z: [6, 15], attr: '© IGN — Géoplateforme, carte de l’état-major (1820-1866) · Licence Ouverte 2.0', url: LO},
        ign_planv2: {label: 'Routes d’aujourd’hui (Plan IGN)', z: [0, 18], attr: '© IGN — Géoplateforme · Licence Ouverte 2.0', url: 'https://cartes.gouv.fr/cgu'},
        ign_relief: {label: 'Relief ombré', z: [0, 15], attr: '© IGN — Géoplateforme, estompage (BD ALTI®) · Licence Ouverte 2.0', url: 'https://cartes.gouv.fr/rechercher-une-donnee/dataset/IGNF_BD-ALTI', overlay: true},
        ta_hydro: {label: 'Rivières', z: [6, 18], attr: '© IGN — Géoplateforme · Licence Ouverte 2.0', url: 'https://cartes.gouv.fr/cgu', overlay: true},
    };
    /** l'attribution exacte d'une couche : celle des fichiers de l'app quand ils sont là */
    function attrOf(key) {
        const old = ext.carteLibreSources?.defs?.vieux_plan?.choices?.[key]; if (old?.attribution) return [old.attribution, old.url || LO];
        const f = ext.fondsLibres?.attributionOf?.(key === 'ign_planv2' || key === 'ta_hydro' ? 'ign' : key); if (f && f[0]) return [f[0], f[1] || LO];
        return [LAYERS[key].attr, LAYERS[key].url];
    }
    function tileUrl(key, z, x, y) {
        if (key === 'ign_relief' || key === 'ta_hydro') { const u = ext.mapBackgrounds?.[key]?.url?.(z, x, y); return u && !/^data:/.test(u) ? u : ''; }
        return A().mapTileUrl ? A().mapTileUrl(key, z, x, y) : '';
    }

    /* ═════════════════ l'écran ═════════════════ */
    const NS = 'http://www.w3.org/2000/svg';
    const STATUS_FILL = {not_started: '#d9d9d9', unfinished: '#f0a050', done: '#3fa35f', doubt: '#e6c84a'};
    const STATUS_WORDS = {not_started: 'À faire', unfinished: 'En cours', done: 'Terminé', doubt: 'Exploré avec doute'};
    const pc = (good, bad) => `<small class="bc-pc"><b>✓</b> ${esc(i18n(good))} · <i>✗</i> ${esc(i18n(bad))}</small>`;
    const cache = new Map(); // id → Promise des données api battue_carte
    const loadExtra = id => { if (!cache.has(id)) cache.set(id, Promise.resolve(A().api?.('battue_carte', {id})).then(r => r || {}).catch(e => { cache.delete(id); throw e; })); return cache.get(id); };
    let parishP = null;
    const loadParishes = () => (parishP ||= Promise.resolve(A().api?.('diagram_lot_c', {what: 'parishes', count: 'all', own: '0'})).then(r => r || {}).catch(e => { parishP = null; throw e; }));

    function barHtml(p, id) {
        const opt = (v, l, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(i18n(l))}</option>`;
        const tg = (k, icon, label, on) => `<button type="button" class="button small secondary bc-tg" data-bc-toggle="${k}" aria-pressed="${on ? 'true' : 'false'}">${icon} ${esc(i18n(label))}</button>`;
        return `<div class="bc-bar" data-bc-bar="${esc(id)}" role="group" aria-label="${esc(i18n('Sur la carte'))}">
            <span class="eyebrow">${esc(i18n('🗺 SUR LA CARTE'))}</span>
            <div class="bc-row">
                <label class="bc-f">${esc(i18n('Fond'))} <select data-bc="bg">${opt('', 'Aucun (contours seuls)', p.bg)}${['cassini', 'etatmajor', 'ign_planv2'].map(k => opt(k, LAYERS[k].label, p.bg)).join('')}</select></label>
                <label class="bc-f">${esc(i18n('Niveaux', {ctx: 'battue'}))} <select data-bc="rings">${opt('border', 'Par frontière commune', p.rings)}${opt('km', 'En kilomètres', p.rings)}${opt('walk', 'En temps de marche', p.rings)}</select></label>
                ${tg('heat', '🔥', 'Où chercher en premier ?', p.heat)}${tg('parishes', '⛪', 'Paroisses d’avant 1792', p.parishes)}${tg('labels', '🏷', 'Noms et numéros', p.labels !== 'off')}${tg('others', '🧭', 'Autres battues', p.others)}
                <button type="button" class="button small secondary" data-bc-play>🎞 ${esc(i18n('Rejouer l’avancement'))}</button>
                ${ext.mapPlanche ? `<button type="button" class="button small secondary" data-bc-planche title="${esc(i18n('L’avancement à deux dates, ou deux fonds, côte à côte'))}">${esc(i18n('⊞ Comparer'))}</button>` : ''}
                <button type="button" class="button small secondary" data-bc-layout>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>
            </div>
            <details class="bc-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><div class="bc-adv-b">
                <p class="bc-o"><b>${esc(i18n('Fond sous les communes'))}</b> ${pc('on voit les vallées, les chemins, les villages d’autrefois', 'plus lourd à afficher, il faut Internet')}</p>
                <div class="bc-row"><label class="bc-chk"><input type="checkbox" data-bc="relief"${p.relief ? ' checked' : ''}> ${esc(i18n('Relief ombré'))}</label><label class="bc-chk"><input type="checkbox" data-bc="rivers"${p.rivers ? ' checked' : ''}> ${esc(i18n('Rivières'))}</label>
                    <label class="bc-f">${esc(i18n('Couleur des communes'))} <input type="range" min="10" max="100" step="5" value="${p.dim}" data-bc="dim" aria-label="${esc(i18n('Couleur des communes sur le fond'))}"></label></div>
                <p class="bc-o"><b>${esc(i18n('Niveaux en kilomètres ou en heures de marche'))}</b> ${pc('plus proche de la vraie vie d’autrefois', 'les niveaux par frontière restent utiles pour les registres')}</p>
                <div class="bc-row"><span class="bc-f">${esc(i18n('Cercles (km)'))} ${[0, 1, 2].map(i => `<input type="number" min="1" max="200" step="1" value="${esc(p.km[i] ?? '')}" data-bc-km="${i}" aria-label="${esc(i18n('Cercle {n} en km', {n: i + 1}))}">`).join('')}</span>
                    <label class="bc-f">${esc(i18n('Tranches de marche'))} <select data-bc="walkStep">${opt(30, '30 min', p.walkStep)}${opt(60, '1 h', p.walkStep)}${opt(120, '2 h', p.walkStep)}</select></label></div>
                <p class="bc-o"><b>${esc(i18n('Noms et numéros'))}</b> ${pc('lisible à l’impression', 'chargé quand il y a beaucoup de communes')}</p>
                <div class="bc-row"><label class="bc-f">${esc(i18n('Noms des communes'))} <select data-bc="labels">${opt('auto', 'Automatique (masqués s’ils se chevauchent)', p.labels)}${opt('on', 'Toujours, le plus possible', p.labels)}${opt('off', 'Jamais', p.labels)}</select></label></div>
                <p class="bc-o"><b>${esc(i18n('Où chercher en premier ?'))}</b> ${pc('on cherche d’abord là où c’est probable', 'seulement une aide, pas une certitude')}</p>
                <p class="bc-o"><b>${esc(i18n('Paroisses d’avant 1792'))}</b> ${pc('les registres d’avant la Révolution sont par paroisse', 'les données de paroisses ne couvrent pas tout')}</p>
                <p class="bc-o"><b>${esc(i18n('Autres battues'))}</b> ${pc('évite de revenir deux fois aux mêmes registres', 'carte plus chargée')}</p>
                <p class="bc-o"><b>${esc(i18n('L’avancement qui se rejoue'))}</b> ${pc('motivant, joli à montrer', 'les dates sont celles du dernier changement de chaque commune')}</p>
                <div class="bc-row"><label class="bc-f">${esc(i18n('Vitesse'))} <select data-bc="speed">${opt(0.5, '× 0,5', p.speed)}${opt(1, '× 1', p.speed)}${opt(2, '× 2', p.speed)}${opt(4, '× 4', p.speed)}</select></label></div>
                ${ro() ? `<p class="muted bc-ro">${esc(i18n('Mode consultation : tu regardes, rien n’est enregistré.'))}</p>` : ''}
            </div></details>
            <div class="bc-player" data-bc-player hidden><button type="button" class="button small" data-bc-pp aria-label="${esc(i18n('Lecture'))}">▶</button><input type="range" min="0" max="0" value="0" data-bc-frame aria-label="${esc(i18n('Jour'))}"><b data-bc-day></b><span class="bc-sp"></span><button type="button" class="button small secondary" data-bc-video hidden>🎬 ${esc(i18n('Vidéo'))}</button><button type="button" class="button small secondary" data-bc-stop>✕ ${esc(i18n('Fermer'))}</button></div>
            <div class="bc-msgs" data-bc-msgs aria-live="polite"></div>
        </div>`;
    }

    /** monter la barre et les calques sur la carte d'une battue */
    function mount(page, data, geo) {
        if (!hasDoc || !page || !data?.battue) return;
        const panel = page.querySelector('.battue-map-panel'), svg = panel?.querySelector('svg.battue-map'); if (!panel || !svg) return;
        const id = Number(data.battue.id), communes = data.communes || [], b = geo?.bounds, w = geo?.w || 1000, h = geo?.h || 560; if (!b) return;
        page.querySelector('[data-bc-bar]')?.remove();
        let p = prefsFor(id);
        panel.insertAdjacentHTML('beforebegin', barHtml(p, id));
        const bar = page.querySelector('[data-bc-bar]');
        const mk = (cls, first) => { let g = svg.querySelector(`:scope > g.${cls}`); if (!g) { g = document.createElementNS(NS, 'g'); g.setAttribute('class', cls); if (first) svg.insertBefore(g, svg.firstChild); else svg.appendChild(g); } return g; };
        const gUnder = mk('bc-under', true), gOver = mk('bc-over', false), gReplay = mk('bc-replay', false), gLabels = mk('bc-labels', false);
        gReplay.setAttribute('hidden', '');
        let attrib = panel.querySelector('.bc-attrib'); if (!attrib) { attrib = document.createElement('div'); attrib.className = 'bc-attrib'; panel.appendChild(attrib); }
        let legend = panel.querySelector('.bc-legend'); if (!legend) { legend = document.createElement('div'); legend.className = 'bc-legend'; panel.appendChild(legend); }
        const msgs = bar.querySelector('[data-bc-msgs]');
        const msg = (k, html) => { let el = msgs.querySelector(`[data-bc-msg="${k}"]`); if (!html) { el?.remove(); return; } if (!el) { el = document.createElement('p'); el.dataset.bcMsg = k; el.className = 'bc-msg'; msgs.appendChild(el); } el.innerHTML = html; };
        const P = proj(b, w, h), byInsee = new Map(communes.map(c => [String(c.insee_code), c]));
        const start = communes.find(c => String(c.insee_code) === String(data.battue.start_insee_code)) || communes.find(c => Number(c.level) === 0) || communes[0];
        const pathsOf = insee => [...svg.querySelectorAll(`.battue-map-shape[data-map-commune="${CSS.escape(String(insee))}"]`)].map(x => x.getAttribute('d')).join(' ');
        const set = patch => { p = savePrefs(id, patch); };
        const el = (tag, attrs = {}, text = '') => { const e = document.createElementNS(NS, tag); Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, String(v))); if (text) e.textContent = text; return e; };

        /* — 1) le fond — */
        function drawBg() {
            gUnder.replaceChildren(); svg.classList.toggle('bc-has-bg', !!p.bg || p.relief || p.rivers); svg.style.setProperty('--bc-dim', String(p.dim / 100));
            const keys = [p.bg, p.relief && 'ign_relief', p.rivers && 'ta_hydro'].filter(Boolean);
            const px = Math.max(600, (svg.getBoundingClientRect().width || 1000) * Math.min(2, root.devicePixelRatio || 1));
            keys.forEach(key => {
                const L = LAYERS[key], z = tileZoom(b, px, L.z), g = el('g', {class: `bc-tiles bc-${key}`, 'pointer-events': 'none'});
                tilesFor(b, w, h, z).forEach(t => { const u = tileUrl(key, t.z, t.x, t.y); if (!u) return; const im = el('image', {x: r1(t.X), y: r1(t.Y), width: r1(t.W + .4), height: r1(t.H + .4), preserveAspectRatio: 'none'}); im.setAttribute('href', u); g.appendChild(im); });
                gUnder.appendChild(g);
            });
            attrib.innerHTML = keys.map(k => { const [t, u] = attrOf(k); return root.LCNDA_UI?.extLink ? root.LCNDA_UI.extLink(u, `${t} ↗`) : `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)} ↗</a>`; }).join(' · ');
            attrib.hidden = !keys.length;
            if (keys.length && root.navigator?.onLine === false) msg('bg', esc(i18n('Pas d’Internet : le fond de carte se télécharge, la carte montre le fond hors ligne de l’app à la place.'))); else msg('bg', '');
        }

        /* — 2) km et marche — */
        let walk = null; // {minutes: {insee: min}, relief: bool}
        async function walkTimes() {
            if (walk) return walk;
            const at0 = centerOf(start), out = {}; let relief = false;
            try {
                const kit = ext.diagramLoinDe?.kit, Q = ext.carteLibreQgis2;
                if (kit?.reliefState && kit.reliefFor && Q?.timeFrom && Q.sampleT && (await kit.reliefState())?.installed) {
                    const R = await kit.reliefFor([b.minLon, b.minLat, b.maxLon, b.maxLat]);
                    if (R?.covered) { const Tm = Q.timeFrom(R, at0, 1); communes.forEach(c => { const v = Q.sampleT(R, Tm, ...centerOf(c)); if (isF(v)) out[c.insee_code] = v; }); relief = Object.keys(out).length > 0; }
                }
            } catch (_) { relief = false; }
            if (!relief) { const detour = ext.carteLibreQgis2?.DETOUR || 1.3, kmh = ext.carteLibreQgis2?.WALK_KMH || 5; communes.forEach(c => { out[c.insee_code] = kmBetween(centerOf(c), at0) * detour / kmh * 60; }); }
            return (walk = {minutes: out, relief});
        }
        async function drawRings() {
            gOver.querySelectorAll('.bc-rings, .bc-walk').forEach(x => x.remove()); msg('walk', '');
            if (p.rings === 'km' && start) {
                const g = el('g', {class: 'bc-rings', 'pointer-events': 'none'}), c0 = centerOf(start);
                [...p.km].sort((a, z) => a - z).forEach(km => { const E = kmEllipse(c0, km, b, w, h); g.appendChild(el('ellipse', {cx: r1(E.cx), cy: r1(E.cy), rx: r1(E.rx), ry: r1(E.ry), class: 'bc-ring'})); g.appendChild(el('text', {x: r1(E.cx), y: r1(E.cy - E.ry - 4), class: 'bc-ring-t', 'text-anchor': 'middle'}, `${fr(km)} km`)); });
                g.appendChild(el('circle', {cx: r1(P.x(c0[0])), cy: r1(P.y(c0[1])), r: 4, class: 'bc-ring-c'}));
                gOver.appendChild(g);
            } else if (p.rings === 'walk' && start) {
                const W = await walkTimes(); if (p.rings !== 'walk') return;
                const g = el('g', {class: 'bc-walk', 'pointer-events': 'none'});
                communes.forEach(c => { const band = walkBands(W.minutes[c.insee_code], p.walkStep), d = pathsOf(c.insee_code); if (band < 0 || !d) return; g.appendChild(el('path', {d, class: `bc-wband bc-wb${band}`})); });
                gOver.insertBefore(g, gOver.firstChild);
                msg('walk', esc(W.relief ? i18n('Temps de marche depuis le centre de {name}, selon la pente (la carte du relief installée). Une estimation, pas le vrai chemin de l’époque.', {name: start.name})
                    : i18n('Pas de carte du relief installée (Réglages → 🌦 Météo d’autrefois) : temps estimé à 5 km/h avec 30 % de détours, depuis le centre de {name}.', {name: start.name})));
            }
            drawLegend(); drawLabels();
        }

        /* — 3) où chercher en premier — */
        let H = null;
        async function drawHeat() {
            gOver.querySelectorAll('.bc-heat').forEach(x => x.remove()); msg('heat', ''); H = null;
            if (!p.heat) { drawLegend(); return; }
            msg('heat', esc(i18n('Je regarde les événements de ta famille…')));
            let X; try { X = await loadExtra(id); } catch (e) { msg('heat', esc(e.message || String(e))); return; }
            if (!p.heat) return;
            H = heat(communes, X.family || {}, X.spouses || null, data.battue.start_insee_code);
            const g = el('g', {class: 'bc-heat', 'pointer-events': 'none'});
            communes.forEach(c => { const s = H.scores[c.insee_code] || 0, d = pathsOf(c.insee_code); if (!d || s < .05) return; g.appendChild(el('path', {d, class: 'bc-heat-z', 'fill-opacity': r1(.12 + s * .5)})); });
            communes.forEach(c => { const n = Number(X.family?.[c.insee_code]) || 0; if (!n) return; const [lo, la] = centerOf(c); g.appendChild(el('text', {x: r1(P.x(lo)), y: r1(P.y(la) - 14), class: 'bc-fam-t', 'text-anchor': 'middle'}, `🌳 ${n}`)); });
            if (H.best) { const d = pathsOf(H.best); if (d) g.appendChild(el('path', {d, class: 'bc-best'})); }
            gOver.appendChild(g);
            msg('heat', `<b>🔥 ${esc(i18n('Où chercher en premier ?'))}</b> ${esc(heatSentence(H, X.spouses))} <em>${esc(i18n('C’est une aide, pas une certitude : l’acte peut être ailleurs.'))}</em>${H.best ? ` <button type="button" class="button small secondary" data-bc-goto="${esc(H.best)}">${esc(i18n('Voir cette commune'))}</button>` : ''}`);
            msgs.querySelector('[data-bc-goto]')?.addEventListener('click', e => document.getElementById(`battue-commune-${e.currentTarget.dataset.bcGoto}`)?.scrollIntoView({behavior: 'smooth', block: 'center'}));
            drawLegend();
        }

        /* — 4) paroisses — */
        async function drawParishes() {
            gOver.querySelectorAll('.bc-par').forEach(x => x.remove()); svg.querySelector('#bc-clip-' + id)?.remove(); msg('par', '');
            if (!p.parishes) { drawLegend(); return; }
            let r; try { r = await loadParishes(); } catch (e) { msg('par', esc(e.message || String(e))); return; }
            if (!p.parishes) return;
            const mX = (b.maxLon - b.minLon) * .25, mY = (b.maxLat - b.minLat) * .25;
            const sites = (r.sites || []).filter(s => isF(Number(s.lon)) && isF(Number(s.lat)) && s.lon >= b.minLon - mX && s.lon <= b.maxLon + mX && s.lat >= b.minLat - mY && s.lat <= b.maxLat + mY);
            const pts = sites.map(s => ({name: s.name, x: P.x(Number(s.lon)), y: P.y(Number(s.lat)), places: s.places || []}));
            const cover = esc(i18n('La couche des paroisses vient des paroisses d’Ancien Régime notées dans tes lieux (comme les « zones des paroisses » des diagrammes) : elle ne couvre que les endroits où tu les as notées, pas toute la France.'));
            if (!pts.length) { msg('par', `⛪ ${esc(i18n('Aucune paroisse d’avant 1792 notée dans tes lieux de ce coin.'))} ${cover}`); drawLegend(); return; }
            const cells = voronoi(pts, w, h), all = communes.map(c => pathsOf(c.insee_code)).join(' ');
            const clip = el('clipPath', {id: 'bc-clip-' + id}); clip.appendChild(el('path', {d: all})); let defs = svg.querySelector(':scope > defs'); if (!defs) { defs = el('defs'); svg.insertBefore(defs, svg.firstChild); } defs.appendChild(clip);
            const g = el('g', {class: 'bc-par', 'pointer-events': 'none'}), gz = el('g', {'clip-path': `url(#bc-clip-${id})`});
            pts.forEach((q, i) => { const c = cells[i]; if (!c || c.length < 3) return; const pz = el('path', {d: `M${c.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L')}Z`, class: 'bc-par-z'}); pz.appendChild(el('title', {}, q.name)); gz.appendChild(pz); });
            g.appendChild(gz);
            pts.forEach(q => { if (q.x < 0 || q.x > w || q.y < 0 || q.y > h) return; g.appendChild(el('path', {d: `M${r1(q.x)} ${r1(q.y - 6)}v12M${r1(q.x - 4)} ${r1(q.y - 2)}h8`, class: 'bc-par-c'})); g.appendChild(el('text', {x: r1(q.x), y: r1(q.y + 16), class: 'bc-par-t', 'text-anchor': 'middle'}, q.name)); });
            gOver.appendChild(g);
            msg('par', `⛪ ${esc(i18n('Paroisses d’avant 1792 sur la carte : {n}.', {n: pts.length}))} ${cover}`);
            drawLegend();
        }

        /* — 7) autres battues — */
        async function drawOthers() {
            gOver.querySelectorAll('.bc-oth').forEach(x => x.remove()); msg('oth', '');
            if (!p.others) { drawLegend(); return; }
            let X; try { X = await loadExtra(id); } catch (e) { msg('oth', esc(e.message || String(e))); return; }
            if (!p.others) return;
            const idx = othersIndex(X.others), g = el('g', {class: 'bc-oth'});
            let defs = svg.querySelector(':scope > defs'); if (!defs) { defs = el('defs'); svg.insertBefore(defs, svg.firstChild); }
            if (!svg.querySelector('#bc-hatch')) { const pat = el('pattern', {id: 'bc-hatch', width: 8, height: 8, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)'}); pat.appendChild(el('rect', {width: 3, height: 8, class: 'bc-hatch-l'})); defs.appendChild(pat); }
            let n = 0;
            const tip = list => list.map(o => i18n('« {t} » : {s}, {d}/{n} registres', {t: o.title, s: i18n(STATUS_WORDS[o.status] || 'En cours'), d: o.d, n: o.n})).join('\n');
            Object.entries(idx).forEach(([insee, list]) => {
                const d = byInsee.has(insee) ? pathsOf(insee) : ''; let dd = d;
                if (!dd && X.extra?.[insee]?.geometry) { const gg = X.extra[insee].geometry, rings = gg.type === 'Polygon' ? [gg.coordinates?.[0]] : gg.type === 'MultiPolygon' ? (gg.coordinates || []).map(pl => pl?.[0]) : []; dd = rings.filter(Array.isArray).map(rg => rg.map((pt, i) => `${i ? 'L' : 'M'}${r1(P.x(Number(pt[0])))} ${r1(P.y(Number(pt[1])))}`).join(' ') + ' Z').join(' '); }
                if (!dd) return; n++;
                const pa = el('path', {d: dd, class: `bc-oth-z${d ? '' : ' is-out'}`, fill: 'url(#bc-hatch)'}); pa.appendChild(el('title', {}, `${byInsee.get(insee)?.name || X.extra?.[insee]?.name || insee}\n${tip(list)}`)); g.appendChild(pa);
            });
            gOver.appendChild(g);
            const titles = [...new Set((X.others || []).map(o => o.title))];
            msg('oth', `🧭 ${esc(n ? i18n('Communes déjà commencées ou faites pour une autre battue ouverte ({list}) : {n}. On peut y chercher deux choses à la fois.', {n, list: titles.slice(0, 4).join(', ') + (titles.length > 4 ? '…' : '')}) : i18n('Aucune autre battue ouverte ne passe par ces communes.'))}`);
            drawLegend();
        }

        /* — 5) noms et numéros — */
        function drawLabels() {
            gLabels.replaceChildren(); if (p.labels === 'off') return;
            const scale = (svg.getBoundingClientRect().width || 1000) / w, fs = clamp(11 / Math.max(.2, scale), 11, 30);
            const items = communes.map(c => { const it = c.items || [], done = it.filter(i => (i.status || 'todo') !== 'todo').length, [lo, la] = centerOf(c);
                const lines = [String(c.name || '')]; if (it.length) lines.push(i18n('{d}/{n} reg.', {d: done, n: it.length}));
                if (p.rings === 'walk' && walk?.minutes?.[c.insee_code] != null) lines.push(fmtMin(walk.minutes[c.insee_code]));
                const area = (Number(c.max_lon) - Number(c.min_lon)) * (Number(c.max_lat) - Number(c.min_lat));
                return {id: c.insee_code, x: P.x(lo), y: P.y(la), lines, prio: (Number(c.level) === 0 ? 1e6 : 0) + (it.length ? 1e3 : 0) + area * 1e4 - Number(c.level) * 10}; });
            const max = p.labels === 'on' ? 400 : communes.length > 120 ? 30 : 400;
            layoutLabels(items, {fs, w, h, max}).forEach(it => { const t = el('text', {x: r1(it.x), y: r1(it.y - (it.lines.length - 1) * fs * .55), class: 'bc-lab', 'text-anchor': 'middle', 'font-size': r1(fs)});
                it.lines.forEach((s, i) => { const sp = el('tspan', {x: r1(it.x), dy: i ? r1(fs * 1.1) : 0, class: i ? 'bc-lab-n' : 'bc-lab-name'}, s); t.appendChild(sp); }); gLabels.appendChild(t); });
        }

        /* — la légende de ce qui est en plus — */
        function drawLegend() {
            const L = [];
            if (p.rings === 'km') L.push(`<span><i class="bc-lg-ring"></i>${esc(i18n('Cercles : {list} km autour du départ', {list: p.km.join(', ')}))}</span>`);
            if (p.rings === 'walk') for (let k = 0; k <= 5; k++) L.push(`<span><i class="bc-wb${k}"></i>${esc(k < 5 ? i18n('{a} à {b} de marche', {a: fmtMin(k * p.walkStep), b: fmtMin((k + 1) * p.walkStep)}) : i18n('plus de {a}', {a: fmtMin(5 * p.walkStep)}))}</span>`);
            if (p.heat) L.push(`<span><i class="bc-lg-heat"></i>${esc(i18n('🔥 plus probable'))}</span><span><i class="bc-lg-best"></i>${esc(i18n('conseillée ensuite'))}</span><span>🌳 ${esc(i18n('événements de ta famille'))}</span>`);
            if (p.parishes) L.push(`<span><i class="bc-lg-par"></i>${esc(i18n('⛪ paroisse d’avant 1792'))}</span>`);
            if (p.others) L.push(`<span><i class="bc-lg-oth"></i>${esc(i18n('🧭 fait pour une autre battue'))}</span>`);
            if (p.labels !== 'off') L.push(`<span class="muted">${esc(i18n('🏷 nom · registres faits/annotés'))}</span>`);
            legend.innerHTML = L.join(''); legend.hidden = !L.length;
        }

        /* — 6) l'avancement qui se rejoue — */
        let T = null, frame = 0, timer = 0, playing = false;
        const player = bar.querySelector('[data-bc-player]'), range = player.querySelector('[data-bc-frame]'), dayOut = player.querySelector('[data-bc-day]'), pp = player.querySelector('[data-bc-pp]');
        const fmtDay = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'fr', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return d; } };
        function paintFrame() {
            if (!T) return; const d = T.days[frame] || ''; gReplay.replaceChildren();
            communes.forEach(c => { const dd = pathsOf(c.insee_code); if (!dd) return; const st = stateAt(T, String(c.insee_code), d); gReplay.appendChild(el('path', {d: dd, class: `bc-rp commune-status-${st}`, fill: STATUS_FILL[st] || STATUS_FILL.not_started})); });
            range.value = String(frame); dayOut.textContent = fmtDay(d);
        }
        const stopPlay = () => { playing = false; clearTimeout(timer); pp.textContent = '▶'; pp.setAttribute('aria-label', i18n('Lecture')); };
        const tick = () => { if (!playing) return; if (frame >= T.days.length - 1) { stopPlay(); return; } frame++; paintFrame(); timer = setTimeout(tick, 700 / p.speed); };
        async function openPlayer() {
            let X; try { X = await loadExtra(id); } catch (e) { toast(e.message || String(e), 'error'); return; }
            T = timeline(X.dates); if (!T.days.length) { toast(i18n('Rien à rejouer : aucune commune n’a encore d’état ni d’annotation.')); return; }
            T.days.push(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)); T.days = [...new Set(T.days)].sort();
            player.hidden = false; gReplay.removeAttribute('hidden'); range.max = String(T.days.length - 1); frame = 0; paintFrame();
            player.querySelector('[data-bc-video]').hidden = !ext.diagramPerso?.recordSvgs;
            playing = true; pp.textContent = '❚❚'; pp.setAttribute('aria-label', i18n('Pause')); timer = setTimeout(tick, 700 / p.speed);
        }
        const closePlayer = () => { stopPlay(); player.hidden = true; gReplay.setAttribute('hidden', ''); gReplay.replaceChildren(); };
        pp.addEventListener('click', () => { if (playing) { stopPlay(); return; } if (frame >= T.days.length - 1) frame = 0; playing = true; pp.textContent = '❚❚'; pp.setAttribute('aria-label', i18n('Pause')); paintFrame(); timer = setTimeout(tick, 700 / p.speed); });
        range.addEventListener('input', () => { stopPlay(); frame = Number(range.value) || 0; paintFrame(); });
        player.querySelector('[data-bc-stop]').addEventListener('click', closePlayer);
        player.querySelector('[data-bc-video]').addEventListener('click', async e => {
            const rec = ext.diagramPerso?.recordSvgs, btn = e.currentTarget; if (!rec || !T) return; stopPlay(); btn.disabled = true; const old = btn.textContent;
            try {
                const frames = T.days.map(d => standaloneSvg({day: d}));
                const r = await rec(frames, {per: Math.round(700 / p.speed), hold: 1200, maxW: 1400, onProgress: f => { btn.textContent = `🎬 ${Math.round(f * 100)} %`; }});
                const a = document.createElement('a'); a.href = URL.createObjectURL(r.blob); a.download = `${(data.battue.title || 'battue').replace(/[\\/:*?"<>|]+/g, '-').slice(0, 60)}-avancement.${r.ext}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
            } catch (err) { toast(err.message || String(err), 'error'); } finally { btn.disabled = false; btn.textContent = old; }
        });

        /* — une image de la carte, seule (vidéo, atelier) : les couleurs écrites dans le dessin — */
        function standaloneSvg({day = null, tiles = null, tl = T} = {}) {
            const fillOf = pth => { const cs = getComputedStyle(pth); return cs.fill && cs.fill !== 'none' ? cs.fill : '#cccccc'; };
            let body = tiles || '';
            svg.querySelectorAll('.battue-map-shape').forEach(pth => { const st = day ? stateAt(tl, pth.dataset.mapCommune, day) : null;
                body += `<path d="${pth.getAttribute('d')}" fill="${esc(day ? STATUS_FILL[st] : fillOf(pth))}" fill-opacity="${day ? 1 : esc(getComputedStyle(pth).fillOpacity || 1)}" stroke="#111" stroke-width="1.2"/>`; });
            if (!day) [gOver, gLabels].forEach(g => { const c = g.cloneNode(true); inlineStyles(g, c); body += new XMLSerializer().serializeToString(c); });
            else body += `<text x="${w - 12}" y="${h - 14}" text-anchor="end" font-family="sans-serif" font-size="26" font-weight="800" fill="#111" stroke="#fff" stroke-width="4" paint-order="stroke">${esc(fmtDay(day))}</text>`;
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="#ffffff"/>${body}</svg>`;
        }
        function inlineStyles(src, dst) {
            const a = src.querySelectorAll('*'), z = dst.querySelectorAll('*');
            a.forEach((n, i) => { const cs = getComputedStyle(n), t = z[i]; if (!t) return; ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'font-size', 'font-weight', 'font-family', 'paint-order'].forEach(k => { const v = cs.getPropertyValue(k); if (v) t.setAttribute(k, v); }); });
        }
        async function tilesInline() {
            let out = '';
            for (const im of gUnder.querySelectorAll('image')) {
                try { const r = await fetch(im.getAttribute('href'), {mode: 'cors', referrerPolicy: 'no-referrer'}); if (!r.ok) continue; const bl = await r.blob(); const du = await new Promise((ok, ko) => { const fr2 = new FileReader(); fr2.onload = () => ok(fr2.result); fr2.onerror = ko; fr2.readAsDataURL(bl); });
                    out += `<image x="${im.getAttribute('x')}" y="${im.getAttribute('y')}" width="${im.getAttribute('width')}" height="${im.getAttribute('height')}" preserveAspectRatio="none" href="${du}"/>`; } catch (_) { /* une tuile qu'on ne peut pas copier : l'image se fait sans elle */ }
            }
            return out;
        }

        /* — 📐 l'atelier de mise en page — */
        bar.querySelector('[data-bc-layout]').addEventListener('click', async e => {
            const V = ext.v2bToLayout; if (!V?.image || !V.svgToCanvas) { toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; }
            const btn = e.currentTarget; btn.disabled = true;
            try {
                const tiles = gUnder.childNodes.length ? await tilesInline() : '';
                const c = await V.svgToCanvas(standaloneSvg({tiles}), w * 2, h * 2, '#ffffff');
                const cap = [i18n('Départ : {name}', {name: data.battue.start_name || start?.name || ''}), [...gUnder.querySelectorAll('g.bc-tiles')].map(g => attrOf(g.getAttribute('class').replace('bc-tiles bc-', ''))[0]).join(' · ')].filter(Boolean).join(' — ');
                await V.image({src: c.toDataURL('image/jpeg', .9), title: data.battue.title || i18n('Battue'), caption: cap, w, h});
            } catch (err) { toast(err.message || String(err), 'error'); } finally { btn.disabled = false; }
        });

        /* — ⊞ Comparer (heritage-cartes-comparer.js) : l'avancement à plusieurs dates, ou plusieurs fonds, côte à côte — */
        bar.querySelector('[data-bc-planche]')?.addEventListener('click', async () => {
            const P = ext.mapPlanche; if (!P) return;
            let X = {}; try { X = await loadExtra(id); } catch (_) { /* sans dates : les fonds seulement */ }
            const tl = timeline(X.dates || []), today = new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
            let days = [...new Set([...tl.days, today])].sort();
            if (days.length > 12) days = days.filter((d, i) => i === days.length - 1 || i % Math.ceil(days.length / 11) === 0);
            const kiosk = ro();
            const V = [{id: 'all', label: i18n('La carte telle quelle'), group: 'all'}, ...(tl.days.length ? days.map(d => ({id: `d:${d}`, label: fmtDay(d), group: 'date'})) : []),
                ...['', 'cassini', 'etatmajor', 'ign_planv2'].filter(k => !kiosk || k === p.bg || k === '').map(k => ({id: `f:${k || 'none'}`, label: k ? LAYERS[k].label : i18n('Aucun (contours seuls)'), group: 'fond'}))];
            const tilesOf = key => { if (!key || !LAYERS[key]) return ''; const z = tileZoom(b, 1000, LAYERS[key].z); return tilesFor(b, w, h, z).map(t => { const u = tileUrl(key, t.z, t.x, t.y); return u ? `<image x="${r1(t.X)}" y="${r1(t.Y)}" width="${r1(t.W + .4)}" height="${r1(t.H + .4)}" preserveAspectRatio="none" href="${esc(u)}"/>` : ''; }).join(''); };
            const render = async vid => {
                let m, out;
                if ((m = /^d:(\d{4}-\d\d-\d\d)$/.exec(vid))) out = standaloneSvg({day: m[1], tl});
                else if ((m = /^f:(\w+)$/.exec(vid))) out = standaloneSvg({tiles: tilesOf(m[1] === 'none' ? '' : m[1])});
                else out = standaloneSvg({tiles: tilesOf(p.bg)});
                return {...P.svgCell(out, `mpl${Math.random().toString(36).slice(2, 7)}-`), count: svg.querySelectorAll('.battue-map-shape').length};
            };
            const legend = tl.days.length ? Object.entries(STATUS_FILL).map(([k, c]) => `<span><i style="background:${c}"></i>${esc(i18n(STATUS_WORDS[k]))}</span>`).join('') : '';
            P.open({kind: 'battue', title: data.battue.title || i18n('Battue'), variants: V, render, legend, unit: 'commune',
                defaults: tl.days.length ? [`d:${days[0]}`, `d:${days[days.length - 1]}`, ...days.slice(1, -1).map(d => `d:${d}`)] : V.filter(v => v.group === 'fond').map(v => v.id),
                note: tl.days.length ? '' : i18n('Aucune commune n’a encore d’état daté : les cases montrent deux fonds.')});
        });

        /* — la barre — */
        bar.querySelectorAll('select[data-bc], input[data-bc]').forEach(inp => inp.addEventListener('change', () => {
            const k = inp.dataset.bc, v = inp.type === 'checkbox' ? inp.checked : inp.type === 'range' ? Number(inp.value) : inp.value;
            set({[k]: k === 'walkStep' || k === 'speed' ? Number(v) : v});
            if (k === 'bg' || k === 'relief' || k === 'rivers' || k === 'dim') drawBg();
            else if (k === 'rings' || k === 'walkStep') drawRings();
            else if (k === 'labels') { bar.querySelector('[data-bc-toggle="labels"]').setAttribute('aria-pressed', p.labels !== 'off' ? 'true' : 'false'); drawLabels(); drawLegend(); }
        }));
        bar.querySelector('input[data-bc="dim"]')?.addEventListener('input', e => svg.style.setProperty('--bc-dim', String(Number(e.target.value) / 100)));
        bar.querySelectorAll('[data-bc-km]').forEach(inp => inp.addEventListener('change', () => { const km = [...bar.querySelectorAll('[data-bc-km]')].map(x => Number(x.value)).filter(v => v > 0); set({km}); if (p.rings === 'km') drawRings(); else drawLegend(); }));
        bar.querySelectorAll('[data-bc-toggle]').forEach(btn => btn.addEventListener('click', () => {
            const k = btn.dataset.bcToggle, on = btn.getAttribute('aria-pressed') !== 'true'; btn.setAttribute('aria-pressed', on ? 'true' : 'false');
            if (k === 'labels') { set({labels: on ? (p.labels === 'off' ? 'auto' : p.labels) : 'off'}); const s = bar.querySelector('select[data-bc="labels"]'); if (s) s.value = p.labels; drawLabels(); drawLegend(); return; }
            set({[k]: on}); ({heat: drawHeat, parishes: drawParishes, others: drawOthers})[k]?.();
        }));
        bar.querySelector('[data-bc-play]').addEventListener('click', () => (player.hidden ? openPlayer() : closePlayer()));

        // un état changé dans la liste : les numéros et la carte « chaleur » suivent
        page.addEventListener('change', e => { if (!e.target.closest?.('[data-battue-commune-status]')) return; setTimeout(() => { drawLabels(); if (p.heat) drawHeat(); }, 60); });
        // la taille du texte suit la largeur de la carte (lisible à 390 px comme à l'impression)
        if (root.ResizeObserver) { let rt = 0, lastW = 0; const ob = new ResizeObserver(() => { const cw = Math.round(svg.getBoundingClientRect().width); if (!svg.isConnected) { ob.disconnect(); return; } if (Math.abs(cw - lastW) < 40) return; lastW = cw; clearTimeout(rt); rt = setTimeout(drawLabels, 120); }); ob.observe(svg); }

        drawBg(); drawRings(); if (p.heat) drawHeat(); if (p.parishes) drawParishes(); if (p.others) drawOthers(); drawLabels(); drawLegend();
    }

    ext.battueCarte = {mount, proj, tileZoom, tilesFor, kmEllipse, centerOf, kmBetween, layoutLabels, heat, heatSentence, spouseSentence, timeline, stateAt, voronoi, othersIndex, walkBands, fmtMin, prefsFor, savePrefs, clean, DEF, LAYERS};
    if (typeof module !== 'undefined' && module.exports) module.exports = ext.battueCarte;
})();
