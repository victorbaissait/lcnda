/* LCNDA — 🗺 « Loin de… (distance au plus proche) », dans Graphiques → Diagrammes → Nouveau diagramme → Cartes
 * (maquette validée : maquette-carte-distance.html ; l'idée : l'affiche « la distance à l'arrêt de bus le plus proche » en Angleterre).
 *  Pour chaque point de la carte, la distance (à vol d'oiseau, ou le temps à pied ou à cheval avec la pente si la carte du relief
 *  est installée) jusqu'au plus proche des lieux d'une donnée choisie, en couleurs continues :
 *   « Loin de quoi ? » (« Depuis l'app ») : les lieux de la famille (naissances, mariages, décès, résidences ; toute la base, les
 *     ancêtres, un côté), les lieux d'une personne, CHAQUE liste de 🧰 Données qui a des coordonnées (trouvées toutes seules dans
 *     LCNDA_EXT.dataLists : gares, métros, châteaux, moulins, mines et usines, phares, monuments aux morts, cimetières, archives,
 *     musées…, et les listes faites soi-même ; celles pas installées : « à installer », avec le lien), un panier 🧺 ;
 *   « À l'année » : seulement ce qui existait cette année-là (si la donnée a des dates : ouverture / fermeture, construction…) ;
 *   « Zone » : autour des lieux de la famille (boîte élargie), un département, une région, un pays (les contours de l'app) ;
 *   « Comment mesurer » : à vol d'oiseau (km) ; à pied (loi de Tobler : la pente compte) et à cheval / en diligence, seulement si
 *     la carte du relief est installée (Météo d'autrefois : api.php?action=cartes_outils&op=relief) — sinon grisé, avec pourquoi.
 *  Calcul : une grille sur la carte (≈ 3 px par case), dans le navigateur : pour chaque case, le lieu le plus proche (points
 *  triés en x, recherche partie du voisin : quelques millisecondes pour des milliers de lieux ; gardée en mémoire), coupée au
 *  contour de la zone ; temps : Dijkstra sur la grille du relief. L'image est mise dans le dessin (data:) : PNG, SVG, PDF la gardent.
 *  Habillage (heritage-diagram-habillage.js, réutilisable) : loupe, « les 5 plus loin », phrase-chiffre, affiche ; clic sur la carte.
 *  Rien ne part sur Internet. Les lieux de la famille : jamais un vivant ni une fiche confidentielle (cartes_plus7 / cartes_plus9,
 *  filtrés côté serveur). Mode consultation et invités du wifi : on regarde seulement.
 *  Réglages : spec.o (comme tous les diagrammes) ; les derniers choix d'allure aussi dans « genealogie-carte-loin-de » (💾 Réglages enregistrés).
 *  Essai : tests/test-carte-loin-de.js. API : LCNDA_EXT.diagramLoinDe = {core, sample, sourcesList, loadSource}
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, HB = ext.mapHabillage; if (!P2 || !HB) return;
    const {T, esc, num, clamp, r1, r2, fmt, str, C, pl, yearOf, emptyMsg, bindGo, sel, val, startId, personField, pickedId, mapOpts, REC, i18n, A, DR, GC, color} = P2.H;
    const RAD = Math.PI / 180, KMD = 111.195, LS_KEY = 'genealogie-carte-loin-de', MAX_PTS = 40000;
    const kiosk = HB.kiosk;
    let seq = 0;

    /* ═════════════════════════ Les calculs (aussi pour les essais : ext.diagramLoinDe.core) ═════════════════════════ */
    const hav = (lon1, lat1, lon2, lat2) => { const a = Math.sin((lat2 - lat1) * RAD / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin((lon2 - lon1) * RAD / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.min(1, Math.sqrt(a))); };
    /** les points, rangés de gauche à droite (en km, projection sinusoïdale autour de lon0) */
    function index(pts, lon0) {
        const n = pts.length, X = new Float64Array(n), Y = new Float64Array(n);
        pts.forEach((p, i) => { X[i] = (p.lon - lon0) * Math.cos(p.lat * RAD) * KMD; Y[i] = p.lat * KMD; });
        const ord = Array.from({length: n}, (_, i) => i).sort((a, b) => X[a] - X[b]);
        return {n, lon0, xs: Float64Array.from(ord, i => X[i]), ys: Float64Array.from(ord, i => Y[i]), id: Int32Array.from(ord)};
    }
    /** le plus proche de (x, y) : [distance en km, rang dans l'index] ; hint : le rang trouvé pour la case d'à côté */
    function nearest(I, x, y, hint = -1) {
        if (!I.n) return [Infinity, -1];
        let lo = 0, hi = I.n; while (lo < hi) { const m = (lo + hi) >> 1; if (I.xs[m] < x) lo = m + 1; else hi = m; }
        let best = Infinity, bi = -1;
        if (hint >= 0 && hint < I.n) { const dx = I.xs[hint] - x, dy = I.ys[hint] - y; best = dx * dx + dy * dy; bi = hint; }
        for (let k = lo; k < I.n; k++) { const dx = I.xs[k] - x; if (dx * dx >= best) break; const dy = I.ys[k] - y, d = dx * dx + dy * dy; if (d < best) { best = d; bi = k; } }
        for (let k = lo - 1; k >= 0; k--) { const dx = x - I.xs[k]; if (dx * dx >= best) break; const dy = I.ys[k] - y, d = dx * dx + dy * dy; if (d < best) { best = d; bi = k; } }
        return [Math.sqrt(best), bi];
    }
    /** la grille : pour chaque case (centre), la distance au plus proche ; inside(lon, lat) facultatif (sinon mask) */
    function grid({pr, w, h, cols, I, mask = null, inside = null}) {
        cols = Math.round(clamp(cols, 8, 800)); const g = w / cols, rows = Math.max(1, Math.ceil(h / g)), N = cols * rows;
        const D = new Float32Array(N).fill(NaN), NI = new Int32Array(N).fill(-1), M = new Uint8Array(N), LON = new Float32Array(N).fill(NaN), LAT = new Float32Array(N).fill(NaN);
        let up = -1;
        for (let j = 0; j < rows; j++) {
            let hint = up;
            for (let i = 0; i < cols; i++) {
                const k = j * cols + i, [lon, lat] = pr.inv((i + .5) * g, (j + .5) * g); if (!Number.isFinite(lon) || !Number.isFinite(lat)) { hint = -1; continue; }
                LON[k] = lon; LAT[k] = lat;
                const [d, b] = nearest(I, (lon - I.lon0) * Math.cos(lat * RAD) * KMD, lat * KMD, hint); hint = b; if (i === 0) up = b;
                D[k] = d; NI[k] = b >= 0 ? I.id[b] : -1;
                M[k] = mask ? mask[k] : inside ? (inside(lon, lat) ? 1 : 0) : 1;
            }
        }
        return {cols, rows, g, D, NI, M, LON, LAT};
    }
    /** les plus hauts sommets (maxima locaux), écartés d'au moins sep cases */
    function maxima(Gd, n = 5, sep = 8, r = 2) {
        const {cols, rows, D, M} = Gd, cand = [];
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
            const k = j * cols + i, v = D[k]; if (!M[k] || !Number.isFinite(v) || v <= 0) continue; let ok = true;
            for (let dj = -r; dj <= r && ok; dj++) for (let di = -r; di <= r; di++) { const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= cols || jj >= rows) continue; const kk = jj * cols + ii; if (M[kk] && D[kk] > v) { ok = false; break; } }
            if (ok) cand.push(k);
        }
        cand.sort((a, b) => D[b] - D[a]); const out = [];
        for (const k of cand) { const i = k % cols, j = (k - i) / cols; if (out.every(o => Math.hypot(o.i - i, o.j - j) >= sep)) out.push({k, i, j, x: (i + .5) * Gd.g, y: (j + .5) * Gd.g, v: D[k], lon: Gd.LON[k], lat: Gd.LAT[k]}); if (out.length >= n) break; }
        return out;
    }
    /** la part de la zone (cases dedans) à moins de chaque seuil */
    function shares(Gd, steps) { let n = 0; const c = steps.map(() => 0); for (let k = 0; k < Gd.D.length; k++) { if (!Gd.M[k] || !Number.isFinite(Gd.D[k])) continue; n++; steps.forEach((t, i) => { if (Gd.D[k] <= t) c[i]++; }); } return {n, pct: c.map(x => (n ? x / n * 100 : 0))}; }
    /** existait en l'an Y : ouvert (ou construit) avant, pas encore fermé ; sans date : gardé */
    const existsIn = (p, Y) => (p.from === null || p.from <= Y) && (p.to === null || p.to >= Y);
    /** la loi de Tobler : la vitesse à pied (km/h) selon la pente (dénivelé / distance) */
    const tobler = s => 6 * Math.exp(-3.5 * Math.abs(s + .05));
    const SPEED = {walk: 1, horse: 2}; // 🐴 à cheval, en diligence : à peu près deux fois le pas d'un marcheur, la pente compte de même
    /** le temps (minutes) depuis le plus proche des lieux, sur la grille du relief R = {rows, cols, z, s, w, n, e} (Dijkstra, 8 voisins) */
    function costSurface(R, seeds, k = 1) {
        const {rows, cols, z} = R, N = rows * cols, Tm = new Float64Array(N).fill(Infinity), dLat = (R.n - R.s) / Math.max(1, rows - 1), dLon = (R.e - R.w) / Math.max(1, cols - 1);
        const hk = new Float64Array(N * 2 + 16), hi = new Int32Array(N * 2 + 16); let hn = 0;
        const push = (t, i) => { let p = hn++; while (p > 0) { const q = (p - 1) >> 1; if (hk[q] <= t) break; hk[p] = hk[q]; hi[p] = hi[q]; p = q; } hk[p] = t; hi[p] = i; };
        const pop = () => { const t0 = hk[0], i0 = hi[0], t = hk[--hn], ii = hi[hn]; let p = 0; for (;;) { let c = 2 * p + 1; if (c >= hn) break; if (c + 1 < hn && hk[c + 1] < hk[c]) c++; if (hk[c] >= t) break; hk[p] = hk[c]; hi[p] = hi[c]; p = c; } hk[p] = t; hi[p] = ii; return [t0, i0]; };
        const ok = i => z[i] !== null && z[i] !== undefined && Number.isFinite(Number(z[i]));
        seeds.forEach(([lon, lat]) => { const r = Math.round((R.n - lat) / dLat), c = Math.round((lon - R.w) / dLon); if (r < 0 || c < 0 || r >= rows || c >= cols) return; const i = r * cols + c; if (!ok(i) || Tm[i] === 0) return; Tm[i] = 0; push(0, i); });
        while (hn > 0) {
            const [t, i] = pop(); if (t > Tm[i]) continue; const r = (i / cols) | 0, c = i - r * cols, lat = R.n - r * dLat, kx = dLon * KMD * Math.cos(lat * RAD), ky = dLat * KMD;
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= rows || cc >= cols) continue; const j = rr * cols + cc; if (!ok(j)) continue;
                const dist = Math.hypot(dc * kx, dr * ky), sl = (Number(z[j]) - Number(z[i])) / 1000 / Math.max(1e-6, dist), t2 = t + dist / (tobler(sl) * k) * 60; if (t2 < Tm[j]) { Tm[j] = t2; push(t2, j); } }
        }
        return Tm;
    }
    /** la valeur de la grille du relief au point (lon, lat), interpolée */
    function sampleSurface(R, Tm, lon, lat) {
        const fr = (R.n - lat) / ((R.n - R.s) / Math.max(1, R.rows - 1)), fc = (lon - R.w) / ((R.e - R.w) / Math.max(1, R.cols - 1)); if (fr < 0 || fc < 0 || fr > R.rows - 1 || fc > R.cols - 1) return NaN;
        const r0 = Math.floor(fr), c0 = Math.floor(fc), r1_ = Math.min(R.rows - 1, r0 + 1), c1 = Math.min(R.cols - 1, c0 + 1), a = fr - r0, b = fc - c0; let s = 0, wsum = 0;
        [[r0, c0, (1 - a) * (1 - b)], [r0, c1, (1 - a) * b], [r1_, c0, a * (1 - b)], [r1_, c1, a * b]].forEach(([r, c, wt]) => { const v = Tm[r * R.cols + c]; if (Number.isFinite(v) && wt > 0) { s += v * wt; wsum += wt; } });
        return wsum > .2 ? s / wsum : NaN;
    }
    const niceMax = v => { if (!(v > 0)) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map(k => k * p).find(k => k >= v * .999) || 10 * p; };
    const hexRgb = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [128, 128, 128]; };
    const SCALES = {'': ['#1b1b4b', '#5a2a8a', '#b23a7a', '#f2703a', '#ffd27a', '#fff3d6'], bleurouge: ['#2c7bb6', '#abd9e9', '#ffffbf', '#fdae61', '#d7191c'], gris: ['#f7f7f7', '#cccccc', '#969696', '#525252', '#111111']};
    const stopsOf = o => (o.scale === 'perso' ? [color(o.c0, '#10243e'), color(o.c1, '#c2185b'), color(o.c2, '#fff3d6')] : SCALES[o.scale] || SCALES['']).map(hexRgb);
    const ramp = (st, t) => { t = clamp(t, 0, 1) * (st.length - 1); const i = Math.min(st.length - 2, Math.floor(t)), f = t - i, a = st[i], b = st[i + 1]; return [0, 1, 2].map(c => Math.round(a[c] + (b[c] - a[c]) * f)); };
    const parseSteps = (s, def) => { const v = String(s ?? '').split(/[;,\s]+/).map(x => Number(x.replace(',', '.'))).filter(x => Number.isFinite(x) && x > 0).slice(0, 6); return (v.length ? v : def).sort((a, b) => a - b); };
    const core = {hav, index, nearest, grid, maxima, shares, existsIn, tobler, costSurface, sampleSurface, niceMax, ramp, parseSteps, SCALES};

    /* ═════════ Les points de la donnée : spec.rows = [{name, lat, lon, from, to}] ═════════ */
    const yr = v => { const y = yearOf(v); return y === null ? null : y; };
    function ptsOf(spec) {
        const out = [];
        (Array.isArray(spec.rows) ? spec.rows : []).slice(0, MAX_PTS).forEach(r => { if (!r || typeof r !== 'object') return; const lat = num(r.lat), lon = num(r.lon);
            if (String(r.lat ?? '').trim() === '' || String(r.lon ?? '').trim() === '' || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || (lat === 0 && lon === 0)) return;
            out.push({lat, lon, name: str(r.name, 120), from: yr(r.from), to: yr(r.to), prec: Number(r.prec) > 0 ? Math.min(50, Number(r.prec)) : 0}); }); // prec : 📍 rayon d'incertitude du lieu (km, lieux-precision.js)
        return out;
    }
    const famPl = spec => (Array.isArray(spec.famPl) ? spec.famPl : []).filter(p => Array.isArray(p) && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]))).slice(0, 5000);
    const bboxOf = list => { let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity; list.forEach(([lon, lat]) => { w = Math.min(w, lon); e = Math.max(e, lon); s = Math.min(s, lat); n = Math.max(n, lat); }); return Number.isFinite(w) ? [w, s, e, n] : null; };
    const padBox = (b, k = .15) => { const dx = Math.max(.08, (b[2] - b[0]) * k), dy = Math.max(.06, (b[3] - b[1]) * k); return [clamp(b[0] - dx, -180, 180), clamp(b[1] - dy, -85, 85), clamp(b[2] + dx, -180, 180), clamp(b[3] + dy, -85, 85)]; };
    const ZONE_BASE = {dep: 'fr-departements', reg: 'fr-regions', pays: 'monde-50m'};
    const zoneRef = o => { const m = String(o.zone || '').match(/^(dep|reg|pays):(.{1,40})$/); return m ? {lvl: m[1], id: m[2], baseId: ZONE_BASE[m[1]]} : null; };
    const zoneObj = ref => (ref ? (GC.loaded(ref.baseId)?.zones || []).find(z => String(z.id) === ref.id) || null : null);
    /** la boîte d'une zone : celle de son plus grand morceau (la France sans l'outre-mer) */
    const zoneBox = z => { let best = null, area = -1; z.polys.forEach(pp => { const r = pp[0]; if (!r) return; let b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < r.length; i += 2) { b = [Math.min(b[0], r[i]), Math.min(b[1], r[i + 1]), Math.max(b[2], r[i]), Math.max(b[3], r[i + 1])]; } const a = (b[2] - b[0]) * (b[3] - b[1]); if (a > area) { area = a; best = b; } }); return best || z.bbox; };
    /** la boîte de la zone choisie : zone de l'app, sinon les lieux de la famille, sinon les points */
    function boxOf(spec, all) {
        const o = spec.o || {}, ref = zoneRef(o), z = zoneObj(ref); if (z) return {box: padBox(zoneBox(z), .04), z};
        const fb = Array.isArray(spec.famBox) && spec.famBox.length === 4 && spec.famBox.every(Number.isFinite) ? spec.famBox : null;
        const b = o.zone === 'pts' || !fb ? bboxOf(all.map(p => [p.lon, p.lat])) : fb;
        // core : là où l'on cherche les coins les plus loin et où l'on compte la phrase (sinon ce seraient toujours les bords de la boîte élargie)
        return {box: b ? padBox(b) : [-5.2, 41.3, 9.6, 51.15], z: null, core: b ? padBox(b, .03) : null};
    }
    const inFrance = b => b && b[0] > -5.6 && b[2] < 10 && b[1] > 41.2 && b[3] < 51.3;

    /* ═════════ La carte du relief (installée avec la Météo d'autrefois ; rien en ligne) ═════════ */
    const RELIEF = {state: null, grids: new Map()};
    async function reliefState() {
        if (RELIEF.state) return RELIEF.state;
        if (!A()?.api) return {installed: false, countries: []}; // l'app n'est pas encore prête : on redemandera
        try { const r = await A().api('cartes_outils', {op: 'relief', s: 46, w: 2, n: 46.05, e: 2.05, size: 16}); RELIEF.state = {installed: !!r?.installed, countries: Array.isArray(r?.countries) ? r.countries : []}; }
        catch (_) { RELIEF.state = {installed: false, countries: []}; }
        return RELIEF.state;
    }
    const reliefKey = b => b.map(v => Math.round(v * 100) / 100).join(',');
    async function reliefFor(b) {
        const k = reliefKey(b); if (RELIEF.grids.has(k)) return RELIEF.grids.get(k);
        let g = null; try { const r = await A().api('cartes_outils', {op: 'relief', s: b[1].toFixed(4), w: b[0].toFixed(4), n: b[3].toFixed(4), e: b[2].toFixed(4), size: 160}); if (r?.installed && r.rows && r.cols && Array.isArray(r.z) && r.covered) g = {rows: r.rows, cols: r.cols, z: r.z, s: r.s, w: r.w, n: r.n, e: r.e, covered: r.covered}; } catch (_) {}
        RELIEF.grids.set(k, g); if (RELIEF.grids.size > 6) RELIEF.grids.delete(RELIEF.grids.keys().next().value); return g;
    }
    const measureOf = (o, box) => (SPEED[o.measure] && RELIEF.grids.get(reliefKey(box)) ? o.measure : '');

    /* ═════════ Les nombres en mots ═════════ */
    const fmtKmOnly = d => (!Number.isFinite(d) ? '—' : d < 10 ? `${fmt(Math.round(d * 10) / 10)} km` : `${fmt(Math.round(d))} km`);
    const fmtKm = d => (globalThis.LCNDA_DIST && Number.isFinite(d) ? globalThis.LCNDA_DIST.wrap(d, fmtKmOnly(d)) : fmtKmOnly(d)); // 📏 km, miles ou les deux (app-distances.js)
    const fmtMin = m => { if (!Number.isFinite(m)) return '—'; const t = Math.round(m); return t < 60 ? `${t} min` : `${Math.floor(t / 60)} h ${String(t % 60).padStart(2, '0')}`; };

    /* ═════════ Le fond (celui des cartes de Graphiques ; le 🗺 fond de ⚙️ Personnaliser passe par drawBase) ═════════ */
    function frame(spec, W, box) {
        const o = spec.o || {}, M = GC.MAPS[GC.mapOf(o)];
        const view = GC.viewOf(o, !o.frame ? box : M.view), baseId = GC.baseIdOf(o, view), ctxId = GC.ctxIdOf(o, baseId, view);
        const wait = GC.needBases(spec, W, [baseId, ctxId]); if (wait) return {wait};
        const base = GC.loaded(baseId), ctx = ctxId ? GC.loaded(ctxId) : null, id = 'ld' + (++seq).toString(36);
        const pr = GC.fitProj(typeof GC.projOf === 'function' ? GC.projOf(o, view) : GC.autoProj(view), view, W, clamp(num(o.height) || 2400, 120, 3000), !num(o.height)); pr.allOutre = true;
        const land = color(o.zoneColor, GC.LAND), B = GC.drawBase({...spec, o: {...o, borderColor: o.borderColor || '#cfcabe'}}, base, ctx, pr, W, pr.h, () => ({fill: land, title: ''}), id);
        const landD = (B.zones || []).filter(x => !x.z.outre || GC.mapOf(o) === 'monde').map(x => x.d).join('');
        return {pr, w: W, h: pr.h, uid: id, base, ctx, landD, open: `<g data-geo-map="${id}">${B.svg}<g clip-path="url(#${id}c)">`,
            close: `</g><rect data-geo-hit="1" width="${r1(W)}" height="${r1(pr.h)}" fill="none" stroke="#c8cdd3" stroke-width=".6"/></g>`, geo: {uid: id, pr, w: W, h: pr.h}};
    }
    const ringsPath = (z, pr) => { let d = ''; z.polys.forEach(pp => pp.forEach(r => { let s = '', n = 0; for (let i = 0; i < r.length; i += 2) { const [x, y] = pr.p(r[i], r[i + 1]); if (!Number.isFinite(x)) continue; s += (n++ ? 'L' : 'M') + r1(x) + ' ' + r1(y); } if (n > 2) d += s + 'Z'; })); return d; };
    /** le dedans de la zone, case par case : le tracé dessiné sur une petite toile (navigateur), sinon le calcul point par point */
    function maskOf(d, cols, rows, g) {
        if (!d || typeof document === 'undefined' || typeof Path2D === 'undefined') return null;
        try { const cv = document.createElement('canvas'); cv.width = cols; cv.height = rows; const cx = cv.getContext('2d', {willReadFrequently: true}); if (!cx) return null; cx.setTransform(1 / g, 0, 0, 1 / g, 0, 0); cx.fillStyle = '#000'; cx.fill(new Path2D(d), 'evenodd');
            const a = cx.getImageData(0, 0, cols, rows).data, m = new Uint8Array(cols * rows); for (let k = 0; k < m.length; k++) m[k] = a[k * 4 + 3] > 110 ? 1 : 0; return m; } catch (_) { return null; }
    }
    function rasterHref(Gd, colOf) {
        if (typeof document === 'undefined') return '';
        try { const cv = document.createElement('canvas'); cv.width = Gd.cols; cv.height = Gd.rows; const cx = cv.getContext('2d'); if (!cx) return ''; const im = cx.createImageData(Gd.cols, Gd.rows), px = im.data;
            for (let k = 0; k < Gd.D.length; k++) { const v = Gd.D[k]; if (!Number.isFinite(v)) continue; const c = colOf(v); px[k * 4] = c[0]; px[k * 4 + 1] = c[1]; px[k * 4 + 2] = c[2]; px[k * 4 + 3] = 255; }
            cx.putImageData(im, 0, 0); const u = cv.toDataURL('image/png'); return /^data:image\/png;base64,/.test(u) ? u : ''; } catch (_) { return ''; }
    }
    /** sans toile (essais dans Node) : des bandes de cases de même teinte */
    function rasterRects(Gd, colOf) { let s = ''; for (let j = 0; j < Gd.rows; j++) { let run = null; const flush = () => { if (run) s += `<rect x="${r1(run.i * Gd.g)}" y="${r1(j * Gd.g)}" width="${r1(run.n * Gd.g + .3)}" height="${r1(Gd.g + .3)}" fill="${run.c}"/>`; run = null; };
        for (let i = 0; i < Gd.cols; i++) { const v = Gd.D[j * Gd.cols + i]; if (!Number.isFinite(v)) { flush(); continue; } const c = '#' + colOf(v).map(x => (x & 0xf0).toString(16).padStart(2, '0')).join(''); if (run && run.c === c) run.n++; else { flush(); run = {i, n: 1, c}; } } flush(); } return s; }

    /* ═════════ Le dessin ═════════ */
    const MEMO = new Map();
    const memo = (key, fn) => { if (MEMO.has(key)) return MEMO.get(key); const v = fn(); MEMO.set(key, v); if (MEMO.size > 8) MEMO.delete(MEMO.keys().next().value); return v; };
    const yearRange = spec => { const ys = []; ptsOf(spec).forEach(p => { if (p.from !== null) ys.push(p.from); if (p.to !== null) ys.push(p.to); else if (p.from !== null) ys.push(new Date().getFullYear()); }); return ys.length ? [Math.min(...ys), Math.max(...ys)] : null; };
    const yearOfSpec = spec => { const o = spec.o || {}, r = yearRange(spec); if (!r || o.yearOn === false) return null; const y = String(o.year ?? '').trim() === '' ? NaN : Math.round(num(o.year)); return Number.isFinite(y) ? clamp(y, r[0], r[1]) : null; };
    /** le nom d'un point : un lieu de la famille tout près (lieu-dit), sinon la commune (contours de l'app), sinon « à N km de… » */
    function nameAt(spec, lon, lat, P) {
        let best = null; famPl(spec).forEach(p => { const d = hav(lon, lat, Number(p[1]), Number(p[0])); if (!best || d < best.d) best = {d, n: str(p[2], 80)}; });
        if (best && best.d <= 2.5 && best.n) return best.n;
        const com = GC.loaded('fr-communes'); if (com && GC.zoneAt) { try { const z = GC.zoneAt(com, lon, lat); if (z?.name) return z.name; } catch (_) {} }
        if (best?.n) return i18n('à {km} de {name}', {km: fmtKm(best.d), name: best.n});
        let b2 = null; (P || []).forEach(p => { const d = hav(lon, lat, p.lon, p.lat); if (p.name && (!b2 || d < b2.d)) b2 = {d, n: p.name}; });
        return b2 ? i18n('à {km} de {name}', {km: fmtKm(b2.d), name: b2.n}) : `${fmt(Math.round(lat * 100) / 100)}, ${fmt(Math.round(lon * 100) / 100)}`;
    }
    const nearList = (P, lon, lat, k) => P.map(p => ({p, d: hav(lon, lat, p.lon, p.lat)})).sort((a, b) => a.d - b.d).slice(0, k);

    /* 📍 la précision des lieux (lieux-precision.js) : zones en pointillés, « à N km près », la liste de ceux qui ne sont pas des points */
    function precZones(P, pr, w, h) {
        const Z = P.filter(p => p.prec > 0); if (!Z.length) return '';
        return '<g class="ld-prec">' + Z.slice(0, 3000).map(p => { const [x, y] = pr.p(p.lon, p.lat), [x1, y1] = pr.p(p.lon, p.lat + 1 / KMD), r = Math.max(4, p.prec * Math.hypot(x1 - x, y1 - y));
            return Number.isFinite(x) && x > -r && y > -r && x < w + r && y < h + r ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="#2f6bff" fill-opacity=".12" stroke="#1b1b4b" stroke-width="1.2" stroke-dasharray="4 3"><title>${esc(p.name)} — ${esc(ext.lieuxPrecision?.nearText(p.prec) || '')}</title></circle>` : ''; }).join('') + '</g>';
    }
    const precNote = (P, mode) => { const m = Math.max(0, ...P.map(p => p.prec || 0)); return m > 0 && !mode ? ' ' + i18n('Distances {near} pour les lieux imprécis (en pointillés).', {near: ext.lieuxPrecision?.nearText(m) || ''}) : ''; };
    function precListed(spec, fs) {
        const L = (Array.isArray(spec.lprListed) ? spec.lprListed : []).map(x => str(x, 60)).filter(Boolean).slice(0, 12); if (!L.length) return '';
        return `<text class="ld-prec-listed" x="4" y="${r1(clamp(fs * .6, 7, 11) + 3)}" font-size="${r2(clamp(fs * .6, 7, 11))}" fill="#ffffff" stroke="rgba(0,0,0,.6)" stroke-width="2" paint-order="stroke">${esc(i18n('Pas dessinés (connus seulement au département ou au pays) : {l}', {l: L.join(', ')}))}</text>`;
    }
    function loindist(spec, W, fs) {
        const o = spec.o || {}, all = ptsOf(spec), Y = yearOfSpec(spec), P = Y === null ? all : all.filter(p => existsIn(p, Y));
        const ref = zoneRef(o); if (ref) { const w0 = GC.needBases(spec, W, [ref.baseId]); if (w0) return w0; }
        const {box, z, core} = boxOf(spec, all), o2 = {...o, map: o.map || (inFrance(box) ? 'fr' : 'monde')}, s2 = {...spec, o: o2};
        const F = frame(s2, W, box); if (F.wait) return F.wait;
        const {pr, w, h} = F, mode = measureOf(o, box), unit = mode ? 'min' : 'km', fV = mode ? fmtMin : fmtKm;
        const clipD = z ? ringsPath(z, pr) : F.landD, cols = Math.round(clamp(w / (o.res === 'fin' ? 2 : 3.2), 60, 520));
        const lon0 = (box[0] + box[2]) / 2, key = JSON.stringify([P.length, P.length ? [P[0].lon, P[0].lat, P[P.length - 1].lon, P[P.length - 1].lat, P[P.length >> 1].lon] : 0, Y, pr.kind, pr.view, r1(w), r1(h), cols, o.zone || '', mode, clipD.length]);
        const Gd = memo(key, () => {
            const I = index(P, lon0), g0 = w / cols, rows = Math.max(1, Math.ceil(h / g0)), mk = clipD ? maskOf(clipD, cols, rows, g0) : null;
            const inside = mk || !clipD ? null : z ? (lon, lat) => GC.inZone(z, lon, lat) : (() => { const L = (F.base?.zones || []).filter(zz => !zz.outre); return (lon, lat) => L.some(zz => lon >= zz.bbox[0] && lon <= zz.bbox[2] && lat >= zz.bbox[1] && lat <= zz.bbox[3] && GC.inZone(zz, lon, lat)); })();
            const G0 = grid({pr, w, h, cols, I, mask: mk, inside});
            if (mode) { const R = RELIEF.grids.get(reliefKey(box)), Tm = costSurface(R, P.map(p => [p.lon, p.lat]), SPEED[mode]); for (let k = 0; k < G0.D.length; k++) G0.D[k] = Number.isFinite(G0.LON[k]) ? sampleSurface(R, Tm, G0.LON[k], G0.LAT[k]) : NaN; }
            return G0;
        });
        const Gc = core ? memo(key + '|core', () => { const M = Uint8Array.from(Gd.M); for (let k = 0; k < M.length; k++) if (M[k] && !(Gd.LON[k] >= core[0] && Gd.LON[k] <= core[2] && Gd.LAT[k] >= core[1] && Gd.LAT[k] <= core[3])) M[k] = 0; return M.some(Boolean) ? {...Gd, M} : Gd; }) : Gd;
        let mx = 0; for (let k = 0; k < Gc.D.length; k++) if (Gc.M[k] && Number.isFinite(Gc.D[k]) && Gc.D[k] > mx) mx = Gc.D[k];
        const top = num(o.scaleMax) > 0 ? num(o.scaleMax) : niceMax(mx), st = stopsOf(o), colOf = v => ramp(st, v / top);
        const href = P.length ? rasterHref(Gd, colOf) : '';
        let svg = `<g data-c2-total="${P.length}" data-ld-max="${r2(mx)}" data-ld-unit="${unit}"></g>`;
        if (clipD) svg += `<defs><clipPath id="${F.uid}Z"><path d="${clipD}" clip-rule="evenodd"/></clipPath></defs>`;
        svg += F.open + `<g class="ld-raster"${clipD ? ` clip-path="url(#${F.uid}Z)"` : ''}>`;
        if (P.length) svg += href ? `<image href="${href}" x="0" y="0" width="${r1(Gd.cols * Gd.g)}" height="${r1(Gd.rows * Gd.g)}" preserveAspectRatio="none"/>` : `<g shape-rendering="crispEdges">${rasterRects(Gd, colOf)}</g>`;
        svg += '</g>';
        if (z) svg += `<path d="${clipD}" fill="none" stroke="#000000" stroke-width="1.2" fill-rule="evenodd"/>`;
        if (o.showPts !== false && P.length) { const s = P.length > 3000 ? 1 : clamp(w / 420, 1.2, 2.6); let d = ''; P.forEach(p => { const [x, y] = pr.p(p.lon, p.lat); if (Number.isFinite(x) && x >= -2 && y >= -2 && x <= w + 2 && y <= h + 2) d += `M${r1(x - s / 2)} ${r1(y - s / 2)}h${r2(s)}v${r2(s)}h${r2(-s)}z`; }); svg += `<path class="ld-pts" d="${d}" fill="${color(o.ptColor, '#cfd3ff')}" stroke="#1b1b4b" stroke-width=".25"/>`; }
        svg += precZones(P, pr, w, h); // 📍 un lieu connu seulement à la paroisse, à la commune… : sa zone d'incertitude en pointillés (lieux-precision.js)
        svg += F.close + precListed(spec, fs) + `<text x="${r1(w - 4)}" y="${r1(h - 4)}" font-size="${r2(clamp(fs * .62, 7, 12))}" text-anchor="end" fill="#ffffff" fill-opacity=".85" stroke="rgba(0,0,0,.6)" stroke-width="2" paint-order="stroke">${esc(GC.attrOf(F.base, F.ctx))}</text>`;
        if (!P.length) svg += emptyMsg(w, h, fs, all.length ? 'Aucun lieu n’existait cette année-là.' : 'Choisis « Loin de quoi ? » dans « Depuis l’app ».');
        // ce qu'on montre autour : le classement, la loupe, la phrase, l'échelle, l'affiche
        const sep = Math.max(6, Math.round(Gd.cols * .09)), N = Math.round(clamp(num(o.hbTopN) || 5, 3, 10));
        const exact = (lon, lat) => { if (mode) { const k = cellAt(Gd, pr, lon, lat); return k >= 0 ? Gd.D[k] : NaN; } const n = nearList(P, lon, lat, 1)[0]; return n ? n.d : NaN; };
        const items = P.length ? maxima(Gc, N, sep).map(m => ({...m, v: mode ? m.v : exact(m.lon, m.lat), name: nameAt(spec, m.lon, m.lat, P)})).sort((a, b) => b.v - a.v) : [];
        const steps = parseSteps(o.hbSteps, mode ? [15, 30, 60] : [1, 5, 15]), sh = shares(Gc, steps), what = str(o.dsLabel, 80) || i18n('ces lieux');
        const pc = v => fmt(v >= 99.5 && v < 100 ? Math.floor(v * 10) / 10 : Math.round(v)), wd = t => (mode ? fmtMin(t) : fmtKm(t));
        const phrase = P.length && sh.n ? i18n('{p0} % de la zone est à moins de {t0} du plus proche ({what})', {p0: pc(sh.pct[0]), t0: wd(steps[0]), what}) + steps.slice(1).map((t, i) => i18n(', {p} % à moins de {t}', {p: pc(sh.pct[i + 1]), t: wd(t)})).join('') + '.'
            + (items[0] ? ' ' + i18n('Le point le plus loin : {v}, {name}.', {v: fV(items[0].v), name: items[0].name}) : '') + precNote(P, mode) : '';
        const scale = {h: clamp(fs * 2.6, 26, 40), svg: (x, y, sw, dark) => { const gid = F.uid + 'G', bw = Math.min(sw, 520), hgt = clamp(fs * .9, 8, 12), tc = dark ? '#aab0c0' : '#444444';
            let s = `<g class="ld-scale" data-ld-top="${r2(top)}"><defs><linearGradient id="${gid}">${Array.from({length: 11}, (_, i) => `<stop offset="${i * 10}%" stop-color="rgb(${ramp(st, i / 10).join(',')})"/>`).join('')}</linearGradient></defs><rect x="${r1(x)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(hgt)}" fill="url(#${gid})" stroke="#333333" stroke-width=".8"/>`;
            [0, .2, .4, .6, .8, 1].forEach((t, i) => { s += T(x + bw * t, y + hgt + fs * .75, (mode ? fmtMin(top * t) : fmt(Math.round(top * t * 10) / 10)) + (i === 5 && !mode ? ' km' : ''), {size: clamp(fs * .72, 8, 11), anchor: i === 0 ? 'start' : i === 5 ? 'end' : 'middle', fill: tc}); });
            return s + '</g>'; }};
        const srcs = [...(Array.isArray(spec.srcs) ? spec.srcs : []).slice(0, 8).map(x => ({label: str(x?.label, 160), url: /^https?:\/\//.test(String(x?.url || '')) ? String(x.url).slice(0, 300) : ''})).filter(x => x.label),
            {label: GC.attrOf(F.base, F.ctx), url: ''}, ...(mode ? [{label: i18n('Altitudes : Copernicus DEM GLO-90 (grille de 30″), © DLR / Airbus, Copernicus.'), url: ''}] : [])];
        const howW = mode === 'walk' ? i18n('Temps à pied (loi de Tobler, avec la pente)') : mode === 'horse' ? i18n('Temps à cheval ou en diligence (avec la pente)') : i18n('Distance à vol d’oiseau');
        const sub = i18n('{how} de chaque point au plus proche des {n} lieux ({what}){year}.', {how: howW, n: fmt(P.length), what, year: Y !== null ? ' ' + i18n('existant en {y}', {y: String(Y)}) : ''});
        const kpx = (lon, lat) => { const [x0, y0] = pr.p(lon, lat), [x1, y1] = pr.p(lon, lat + 1 / KMD); return Math.hypot(x1 - x0, y1 - y0); };
        const res = {h, svg, geo: F.geo};
        HB.register(F.uid, {pr, w, h, info: (lon, lat) => { const v = exact(lon, lat), nn = nearList(P, lon, lat, 1)[0]; return {title: nameAt(spec, lon, lat, P), lines: [Number.isFinite(v) ? i18n('{v} du plus proche : {name}', {v: fV(v), name: nn?.p.name || '—'}) + (!mode && nn?.p.prec > 0 ? ` (${ext.lieuxPrecision?.nearText(nn.p.prec) || ''})` : '') : i18n('Hors de la zone calculée.')]}; }});
        const out = HB.decorate({spec, fs, res, items, fmtV: fV, rankTitle: i18n('Les {n} coins les plus loin', {n: String(N)}), phrase, scale, sources: srcs, defs: DEFS,
            title: i18n('Le plus loin que l’on puisse être : {what}', {what}), sub,
            near: tg => nearList(P, tg.lon, tg.lat, 6).map(x => { const [px, py] = pr.p(x.p.lon, x.p.lat); return {x: px, y: py, name: x.p.name || '—'}; }),
            radius: tg => (mode ? 0 : (Number.isFinite(tg.v) ? tg.v : exact(tg.lon, tg.lat)) * kpx(tg.lon, tg.lat)),
            valueAt: (lon, lat) => ({v: exact(lon, lat), name: nameAt(spec, lon, lat, P)})});
        const desc = i18n('Loin de… : {what}, {n} lieux ; le plus loin {v}.', {what, n: fmt(P.length), v: items[0] ? fV(items[0].v) : '—'});
        return {h: out.h, svg: `<g class="ld-map" data-ld-mode="${mode || 'km'}" data-ld-year="${Y ?? ''}" data-ld-n="${P.length}">${out.svg}</g>`, geo: {...F.geo, mapY: out.mapY}, legend: [], desc};
    }
    const cellAt = (Gd, pr, lon, lat) => { const [x, y] = pr.p(lon, lat); const i = Math.floor(x / Gd.g), j = Math.floor(y / Gd.g); return i >= 0 && j >= 0 && i < Gd.cols && j < Gd.rows ? j * Gd.cols + i : -1; };

    /* ═════════ Avant de dessiner : les fonds, les communes (noms), le relief ═════════ */
    async function resolve(spec) {
        const s = JSON.parse(JSON.stringify(spec || {})), o = s.o || {};
        await Promise.all(['monde-110m', 'fr-departements', 'fr-regions', 'monde-50m'].map(id => GC.load(id).catch(() => {})));
        const ref = zoneRef(o); if (ref) await GC.load(ref.baseId).catch(() => {});
        const {box} = boxOf(s, ptsOf(s)), o2 = {...o, map: o.map || (inFrance(box) ? 'fr' : 'monde')}, view = GC.viewOf(o2, !o2.frame ? box : GC.MAPS[GC.mapOf(o2)].view), b = GC.baseIdOf(o2, view);
        await Promise.all([b, GC.ctxIdOf(o2, b, view)].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        if ((o.hbTop !== false || o.hbLoupe !== false) && box[0] < 10 && box[2] > -5.6 && box[1] < 51.3 && box[3] > 41.2) await GC.load('fr-communes').catch(() => {}); // les noms des communes (livrés avec l'app)
        await reliefState(); if (SPEED[o.measure] && RELIEF.state?.installed) await reliefFor(box);
        return s;
    }
    function afterDraw(prev, api) {
        P2.H.afterDraw(prev, api); HB.bind(prev, api);
        if (kiosk()) return; // 💾 les derniers choix d'allure, pour les prochaines cartes (et dans « Réglages enregistrés »)
        try { const o = api.spec().o || {}, keep = {}; ['scale', 'c0', 'c1', 'c2', 'measure', 'hbSteps', 'hbLoupe', 'hbTop', 'hbPhrase', 'hbPoster', 'hbDark', 'hbZoom', 'hbTopN', 'showPts', 'res'].forEach(k => { if (o[k] !== undefined && o[k] !== '') keep[k] = o[k]; }); localStorage.setItem(LS_KEY, JSON.stringify(keep)); } catch (_) {}
    }
    const saved = () => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; } catch (_) { return {}; } };

    /* ═════════ « Loin de quoi ? » : toutes les données qui ont des coordonnées ═════════ */
    const E = () => ext.dataListsEngine || null;
    const ONLINE = /\(en ligne\)|en ligne\)|\bonline\b/i;
    /** les listes de 🧰 Données qui ont une position (trouvées toutes seules : une nouvelle liste apparaît ici sans rien changer) */
    const geoLists = () => (E()?.list?.() || []).filter(d => d && typeof d.geo === 'function' && !d.link && !d.online && !d.needsNet && !ONLINE.test(String(d.label || '')) && (E().shown ? E().shown(d) : true));
    const nameOfRow = (d, r) => { try { const t = d.cardTitle?.(r); if (t) return str(t, 120); } catch (_) {} for (const k of ['name', 'nom', 'label', 'title', 'titre']) if (r[k]) return str(r[k], 120); const f = (d.fields || []).find(x => (x.type || 'text') === 'text' && r[x.key]); return f ? str(r[f.key], 120) : ''; };
    const periodRaw = (d, r) => { try { const p = d.period?.(r); if (!p) return [null, null]; const a = p[0] === '' || p[0] == null ? null : Math.round(Number(p[0])), b = p[1] === '' || p[1] == null ? null : Math.round(Number(p[1])); return [Number.isFinite(a) ? a : null, Number.isFinite(b) ? b : null]; } catch (_) { return [null, null]; } };
    async function listRows(d) {
        const eng = E(); let rows = [];
        if (d.query) { let total = Infinity; while (rows.length < Math.min(total, MAX_PTS)) { const p = await eng.fetchPage(d, eng.blank(), rows.length, 2000); total = p.total; if (!p.rows.length) break; rows.push(...p.rows); } }
        else rows = (await eng.loadAll(d)) || [];
        const out = [];
        for (const r of rows) { const g = eng.geoOf ? eng.geoOf(d, r) : d.geo(r); if (!g) continue; const [a, b] = periodRaw(d, r); out.push({name: nameOfRow(d, r), lat: Math.round(g[0] * 1e5) / 1e5, lon: Math.round(g[1] * 1e5) / 1e5, from: a ?? '', to: b ?? ''}); if (out.length >= MAX_PTS) break; }
        return out;
    }
    const EVS = [['births', 'Naissances'], ['marriages', 'Mariages'], ['deaths', 'Décès'], ['residences', 'Résidences et recensements']];
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    /** les lieux de la famille : un point par lieu, de la première année connue (jamais un vivant ni une fiche confidentielle : filtré par le serveur) */
    async function famRows(q) {
        const r = await A().api('cartes_plus7', {what: 'events', ev: q.ev || 'births,marriages,deaths,residences', pop: q.pop || 'all', root: startId()}); if (r.error) throw new Error(r.error);
        const by = new Map();
        (r.rows || []).forEach(([, plc, d]) => { const p = r.places?.[plc]; if (!p || !Number.isFinite(Number(p[2])) || !Number.isFinite(Number(p[3]))) return; const y = yearOf(d), e = by.get(plc) || {name: String(p[0] || ''), lat: Number(p[2]), lon: Number(p[3]), from: null, n: 0}; e.n++; if (y !== null) e.from = e.from === null ? y : Math.min(e.from, y); by.set(plc, e); });
        const LP = ext.lieuxPrecision, lv = LP ? await LP.levels([...by.keys()].map(Number)).catch(() => new Map()) : new Map(); // 📍 précision enregistrée : zone (km) ; département / pays : pas un point
        const out = []; by.forEach((e, plc) => { const l = lv.get(Number(plc)) || ''; if (LP?.isListed(l)) { famRows.listed.push(e.name); return; } out.push({name: e.name, lat: e.lat, lon: e.lon, from: e.from ?? '', to: '', ...(LP?.isZone(l) ? {prec: LP.radiusKm(l)} : {})}); });
        return out;
    }
    famRows.listed = [];
    async function personRows(pid) {
        const r = await A().api('cartes_plus9', {what: 'life', root: pid}); if (r.error) throw new Error(r.error);
        const by = new Map(); (r.steps || []).forEach(([, , y, , plc]) => { const p = r.places?.[plc]; if (!p || !Number.isFinite(Number(p[1])) || !Number.isFinite(Number(p[2])) || p[1] === null) return; const e = by.get(plc) || {name: String(p[0] || ''), lat: Number(p[1]), lon: Number(p[2]), from: null}; if (y) e.from = e.from === null ? y : Math.min(e.from, y); by.set(plc, e); });
        return {name: r.name || '', rows: [...by.values()].map(e => ({...e, from: e.from ?? '', to: ''}))};
    }
    const LATK = /^(lat|latitude)$/i, LONK = /^(lon|lng|long|longitude)$/i;
    const ll = s => { const m = String(s ?? '').match(/(-?\d{1,2}(?:[.,]\d+))\s*[,;/ ]\s*(-?\d{1,3}(?:[.,]\d+))/); if (!m) return null; const a = Number(m[1].replace(',', '.')), b = Number(m[2].replace(',', '.')); return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? [a, b] : null; };
    /** 🧺 un panier : les lieux (fiche de lieu) et les lignes qui portent une latitude et une longitude */
    async function basketRows(bid) {
        const r = await A().api('cx_basket', {basket_id: bid}); if (r.error) throw new Error(r.error);
        const out = [], places = [];
        (r.items || []).forEach(it => {
            if (it.kind === 'place' && Number(it.ref_id) > 0) { places.push([Number(it.ref_id), str(it.title, 120)]); return; }
            const dt = it.data || {}, cols = Array.isArray(dt.columns) ? dt.columns.map(String) : [], put = (row, nm) => { const i = cols.findIndex(c => LATK.test(c.trim())), j = cols.findIndex(c => LONK.test(c.trim()));
                const g = i >= 0 && j >= 0 ? [Number(String(row[i]).replace(',', '.')), Number(String(row[j]).replace(',', '.'))] : row.map(ll).find(Boolean) || null;
                if (g && Number.isFinite(g[0]) && Number.isFinite(g[1])) out.push({name: str(nm, 120), lat: g[0], lon: g[1], from: '', to: ''}); };
            if (Array.isArray(dt.row)) put(dt.row, it.title); else if (Array.isArray(dt.rows)) dt.rows.slice(0, 5000).forEach(rw => Array.isArray(rw) && put(rw, rw[0])); else if (Number.isFinite(Number(dt.lat)) && Number.isFinite(Number(dt.lon))) out.push({name: str(it.title, 120), lat: Number(dt.lat), lon: Number(dt.lon), from: '', to: ''});
        });
        for (const [id, t] of places.slice(0, 300)) { try { const p = await A().api('cartes_plus9', {what: 'place', id}); if (Number.isFinite(Number(p?.lat)) && Number.isFinite(Number(p?.lon)) && p.lat !== null) out.push({name: p.name || t, lat: Number(p.lat), lon: Number(p.lon), from: '', to: ''}); } catch (_) {} }
        return {name: (r.baskets || []).find(b => Number(b.id) === Number(r.basket_id))?.name || '', rows: out};
    }
    /** les lieux de la famille (pour la zone « autour » et les noms des lieux-dits) */
    async function famContext() {
        try { const r = await A().api('cartes_plus9', {what: 'places'}); const pl0 = Object.entries(r.places || {}).map(([, p]) => [Number(p[1]), Number(p[2]), String(p[0] || '')]).filter(p => Number.isFinite(p[0]) && Number.isFinite(p[1]) && !(p[0] === 0 && p[1] === 0)).slice(0, 5000);
            return {famPl: pl0.map(p => [Math.round(p[0] * 1e5) / 1e5, Math.round(p[1] * 1e5) / 1e5, p[2].slice(0, 80)]), famBox: bboxOf(pl0.map(p => [p[1], p[0]]))}; } catch (_) { return {famPl: [], famBox: null}; }
    }
    /** une source → {rows, label, srcs} */
    async function loadSource(src) {
        let rows = [], label = '', srcs = [], listed = [];
        if (src.kind === 'fam') { famRows.listed = []; rows = await famRows(src); listed = famRows.listed.slice(0, 40); const evs = String(src.ev || '').split(',').filter(Boolean); label = evs.length === 1 ? i18n((EVS.find(e => e[0] === evs[0]) || EVS[0])[1]) + ' ' + i18n('de la famille') : i18n('Lieux de la famille'); srcs = [{label: i18n('ta généalogie (LCNDA)'), url: ''}]; }
        else if (src.kind === 'pers') { const r = await personRows(src.pid); rows = r.rows; label = i18n('les lieux de {name}', {name: r.name}); srcs = [{label: i18n('ta généalogie (LCNDA)'), url: ''}]; }
        else if (src.kind === 'list') { const d = geoLists().find(x => x.id === src.id); if (!d) throw new Error(i18n('Cette liste n’existe plus.'));
            const st = await (E().installState ? E().installState(d) : {ok: true}); if (st.err) throw new Error(st.err); if (!st.ok) throw new Error(i18n('« {name} » n’est pas installée : installe-la d’abord (📦).', {name: i18n(d.label)}));
            rows = await listRows(d); label = i18n(d.label); srcs = [{label: `${i18n(d.label)}${d.source ? ' — ' + d.source : ''}`, url: d.sourceUrl || ''}]; }
        else if (src.kind === 'basket') { const r = await basketRows(src.id); rows = r.rows; label = i18n('le panier « {name} »', {name: r.name}); srcs = [{label: i18n('ta généalogie (LCNDA)'), url: ''}]; }
        return {rows: rows.filter(r => Number.isFinite(r.lat) && Number.isFinite(r.lon)).slice(0, MAX_PTS), label, srcs, listed};
    }

    const fromApp = {
        html: () => `<div class="h-dg-app cq-app ld-app"><h4>🗺 ${esc(i18n('Loin de quoi ?'))}</h4><p class="muted">${esc(i18n('Toutes les données de l’app qui ont une position. Rien ne part sur Internet ; jamais un vivant ni une fiche confidentielle.'))}</p>
            <div class="ld-kinds" role="radiogroup" aria-label="${esc(i18n('Loin de quoi ?'))}">${[['fam', '👪', 'Les lieux de la famille'], ['pers', '👤', 'Les lieux d’une personne'], ['list', '🧰', 'Une donnée (gares, châteaux, moulins…)'], ['basket', '🧺', 'Un panier']].map(([k, ic, l], i) => `<label class="ld-kind"><input type="radio" name="ld-kind" value="${k}" data-ld-kind${i ? '' : ' checked'}> ${ic} ${esc(i18n(l))}</label>`).join('')}</div>
            <div class="c2-form">
             <div data-ld-part="fam">${sel('pop', 'Qui', POP)}<fieldset><legend>${esc(i18n('Événements'))}</legend><div class="cq-checks">${EVS.map(([k, l]) => `<label class="checkbox-line"><input type="checkbox" data-cq="ev" value="${k}" checked> ${esc(i18n(l))}</label>`).join('')}</div></fieldset></div>
             <div data-ld-part="pers" hidden>${personField('ldp', 'La personne')}</div>
             <div data-ld-part="list" hidden><div data-ld-picker></div><p class="ld-inst" data-ld-inst role="status"></p></div>
             <div data-ld-part="basket" hidden><label>${esc(i18n('Le panier'))}<select data-ld-basket><option value="">${esc(i18n('Lecture…'))}</option></select></label></div>
             <button type="button" class="button small" data-cq-go>${esc(i18n('Prendre ces données'))}</button><p class="muted cq-hint">${esc(i18n('Rien n’est pris tant que tu ne cliques pas.'))}</p><p class="c2-msg" data-cq-msg role="status"></p></div></div>`,
        bind: (box, io) => {
            let kind = 'fam', pick = '';
            const show = () => box.querySelectorAll('[data-ld-part]').forEach(p => { p.hidden = p.dataset.ldPart !== kind; });
            box.querySelectorAll('[data-ld-kind]').forEach(r => r.addEventListener('change', () => { if (r.checked) { kind = r.value; show(); if (kind === 'basket') baskets(); } }));
            const inst = box.querySelector('[data-ld-inst]'), hostP = box.querySelector('[data-ld-picker]');
            const onPick = async d => { pick = d.id; inst.textContent = ''; const st = await (E()?.installState ? E().installState(d) : {ok: true}); if (pick !== d.id || !inst.isConnected) return;
                if (st.err) inst.textContent = '⚠ ' + st.err;
                else if (!st.ok) inst.innerHTML = `<span class="ld-tag">📦 ${esc(i18n('à installer'))}</span> ${esc(i18n('« {name} » n’est pas encore sur cet ordinateur.', {name: i18n(d.label)}))} <button type="button" class="button small secondary" data-ld-install="${esc(d.id)}"${kiosk() ? ` disabled title="${esc(i18n('Mode consultation : on regarde seulement.'))}"` : ''}>📦 ${esc(i18n('L’installer'))}</button>`;
                else inst.textContent = '✓ ' + i18n('« {name} » est installée.', {name: i18n(d.label)}); };
            if (ext.dataListPicker && hostP) ext.dataListPicker(hostP, {compact: true, filter: d => geoLists().includes(d), onPick});
            box.addEventListener('click', e => { const b = e.target.closest('[data-ld-install]'); if (!b || kiosk()) return; e.preventDefault(); E()?.open?.(b.dataset.ldInstall); }); // la page de la liste, avec son « 📦 Installer » (comme partout dans l'app)
            let bLoaded = false;
            const baskets = async () => { if (bLoaded) return; bLoaded = true; const s = box.querySelector('[data-ld-basket]');
                try { const r = await A().api('cx_basket', {}); const L = (r.baskets || []).filter(b => !Number(b.archived)); s.innerHTML = L.length ? L.map(b => `<option value="${Number(b.id)}">${esc(b.name || i18n('Panier'))} (${Number(b.n) || 0})</option>`).join('') : `<option value="">${esc(i18n('Aucun panier'))}</option>`; }
                catch (e) { s.innerHTML = `<option value="">${esc('⚠ ' + (e.message || e))}</option>`; } };
            bindGo(box, async () => {
                let src;
                if (kind === 'fam') src = {kind, pop: val(box, 'pop') || 'all', ev: [...box.querySelectorAll('[data-cq="ev"]:checked')].map(x => x.value).join(',') || 'births'};
                else if (kind === 'pers') { const pid = pickedId(box, 'ldp') || startId(); if (!pid) throw new Error(i18n('Choisis d’abord une personne.')); src = {kind, pid}; }
                else if (kind === 'list') { if (!pick) throw new Error(i18n('Choisis d’abord une donnée.')); src = {kind, id: pick}; }
                else { const id = Number(box.querySelector('[data-ld-basket]')?.value) || 0; if (!id) throw new Error(i18n('Choisis d’abord un panier.')); src = {kind, id}; }
                const [r, fc] = await Promise.all([loadSource(src), famContext()]);
                if (!r.rows.length) throw new Error(i18n('Aucun lieu avec une position pour ce choix.'));
                const s = io.spec(); s.rows = r.rows; s.srcs = r.srcs; s.famPl = fc.famPl; s.famBox = fc.famBox; s.lprListed = r.listed || []; // 📍 pas dessinés (département, pays)
                s.o = {...(s.o || {}), ds: `${src.kind}:${src.id || src.pid || src.pop || ''}`, dsLabel: r.label, year: '', hbLoupeAt: '', hbPins: []};
                io.apply(s); return pl(r.rows.length, 'lieu', 'lieux');
            });
        },
    };

    /* ═════════ L'exemple (familles inventées : MAZAUD, LACOMBE, DURAND, VALOMBRE) ═════════ */
    const NAMES = ['Combes', 'Le Puy-Haut', 'Valombre', 'La Sagne', 'Mazaud-Bas', 'Lacombe', 'Durandie', 'Les Fraux', 'Saint-Ours', 'Pradel', 'Rochebrune', 'Le Gué', 'Fontfreyde', 'Bellegarde'];
    function sample() {
        let a = 7; const rnd = () => (a = (a * 9301 + 49297) % 233280) / 233280, rows = [];
        for (let i = 0; i < 42; i++) rows.push({name: `${NAMES[i % NAMES.length]}${i >= NAMES.length ? ' ' + (1 + Math.floor(i / NAMES.length)) : ''}`, lat: Math.round((44.95 + rnd() * .75) * 1e4) / 1e4, lon: Math.round((1.35 + rnd() * 1.1) * 1e4) / 1e4, from: String(1700 + Math.floor(rnd() * 200)), to: ''});
        const famPl = rows.map(r => [r.lat, r.lon, r.name]);
        return {o: {dsLabel: i18n('les lieux de la famille MAZAUD-VALOMBRE'), ...saved()}, rows, famPl, famBox: bboxOf(rows.map(r => [r.lon, r.lat])), srcs: [{label: i18n('ta généalogie (LCNDA)'), url: ''}]};
    }

    /* ═════════ Les réglages ═════════ */
    const DEFS = {hbLoupe: true, hbTop: true, hbPhrase: true, hbPoster: true, hbDark: true};
    const groupsZone = () => {
        const list = (id, pre) => (GC.loaded(id)?.zones || []).filter(z => !z.outre || pre === 'pays').map(z => [`${pre}:${z.id}`, pre === 'dep' ? `${z.id} · ${z.name}` : z.name]).sort((x, y) => x[1].localeCompare(y[1], 'fr'));
        return [[i18n('Autour'), [['', i18n('Autour des lieux de la famille')], ['pts', i18n('Autour des points de la donnée')]]], [i18n('Départements'), list('fr-departements', 'dep')], [i18n('Régions'), list('fr-regions', 'reg')], [i18n('Pays'), list('monde-50m', 'pays')]].filter(g => g[1].length);
    };
    const measureHtml = spec => {
        const st = RELIEF.state, ok = !!st?.installed, v = spec.o?.measure || '';
        const why = st === null ? i18n('Je regarde si la carte du relief est installée…') : ok ? i18n('Le temps à pied suit la loi de Tobler (la pente ralentit, en montée comme en descente) ; à cheval ou en diligence, à peu près deux fois plus vite. Le relief : Copernicus DEM, installé ici.')
            : i18n('Le temps à pied (avec la pente, loi de Tobler) et à cheval demandent la carte du relief : elle vient avec la Météo d’autrefois (Réglages → 🌦 Météo d’autrefois). Rien n’est cherché sur Internet.');
        return `<label>${esc(i18n('Comment mesurer'))}<select data-opt="measure">${[['', 'À vol d’oiseau (km)'], ['walk', 'Temps à pied (avec le relief)'], ['horse', 'Temps à cheval ou en diligence (avec le relief)']].map(([k, l]) => `<option value="${k}"${v === k ? ' selected' : ''}${k && !ok ? ' disabled' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label><small class="ui-hint" data-ld-why>${esc(why)}</small>`;
    };
    const yearHtml = spec => { const r = yearRange(spec); if (!r || spec.o?.yearOn === false) return ''; const y = yearOfSpec(spec);
        return `<label class="ld-year">${esc(i18n('À l’année'))} <output>${y ?? esc(i18n('toutes'))}</output><input type="range" data-opt="year" min="${r[0]}" max="${r[1]}" step="1" value="${y ?? r[1]}"></label>`; };
    const OPTIONS = [REC,
        C('yearOn', 'Seulement ce qui existait à l’année choisie', 'check', {def: true, when: s => !!yearRange(s)}),
        C('yearUi', '', 'html', {html: yearHtml}), C('year', 'À l’année', 'range', {min: 1000, max: 2100, step: 1, when: () => false}),
        C('zone', 'Zone', 'select', {groups: groupsZone, search: 'Chercher un département, une région, un pays…', choices: [['', 'Autour des lieux de la famille'], ['pts', 'Autour des points de la donnée']]}),
        C('measureUi', '', 'html', {html: measureHtml}), C('measure', 'Comment mesurer', 'select', {choices: [['', 'À vol d’oiseau (km)'], ['walk', 'Temps à pied (avec le relief)'], ['horse', 'Temps à cheval ou en diligence (avec le relief)']], when: () => false}),
        C('scale', 'Couleurs', 'select', {choices: [['', 'Nuit → soleil'], ['bleurouge', 'Bleu → rouge'], ['gris', 'Gris (pour imprimer)'], ['perso', 'Mes couleurs…']]}),
        C('c0', 'Couleur de « tout près »', 'color', {def: '#10243e', when: s => s.o?.scale === 'perso'}), C('c1', 'Couleur du milieu', 'color', {def: '#c2185b', when: s => s.o?.scale === 'perso'}), C('c2', 'Couleur de « très loin »', 'color', {def: '#fff3d6', when: s => s.o?.scale === 'perso'}),
        C('scaleMax', 'Haut de l’échelle (vide = automatique)', 'number', {min: 0, max: 100000}),
        C('showPts', 'Montrer les lieux', 'check', {def: true}), C('ptColor', 'Couleur des lieux', 'color', {def: '#cfd3ff', when: s => s.o?.showPts !== false}),
        C('res', 'Finesse de la grille', 'select', {choices: [['', 'Normale (rapide)'], ['fin', 'Fine (plus lent)']]}),
        ...HB.options({defs: DEFS, steps: '1, 5, 15', topLabel: 'Classement « les 5 coins les plus loin »', loupeLabel: 'Loupe sur le point le plus loin (ou un point choisi d’un clic)'}),
        ...mapOpts.filter(x => x.k !== 'fit'), C('zoneColor', 'Couleur des terres', 'color', {def: GC.LAND}), C('borderColor', 'Couleur des limites', 'color', {def: '#cfcabe'})];

    P2.add('loindist', {icon: '🗺', label: 'Loin de… (distance au plus proche)', render: GC.remember(loindist), noLegend: true, resolve, afterDraw, multi: false, multiWhy: 'Une seule donnée à la fois : la distance au plus proche de ses lieux.',
        grids: [{key: 'rows', label: 'Les lieux (un par ligne)', cols: [C('name', 'Nom'), C('lat', 'Latitude', 'number', {ph: '45.2694'}), C('lon', 'Longitude', 'number', {ph: '1.7680'}), C('from', 'Depuis (année)', 'text', {ph: '1850'}), C('to', 'Jusqu’à (année)', 'text', {ph: '1938'})]}],
        options: OPTIONS, sample, fromApp, describe: spec => i18n('Loin de… : {n}.', {n: pl(ptsOf(spec).length, 'lieu', 'lieux')})});

    if (typeof document !== 'undefined') {
        const css = `.ld-app .ld-kinds{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}.ld-app .ld-kind{display:inline-flex;align-items:center;gap:6px;border:2px solid var(--ink,#111);border-radius:0;padding:4px 8px;background:var(--white,#fff);box-shadow:2px 2px 0 var(--blue,#2b59c3);max-width:100%;cursor:pointer}
.ld-app .ld-kind:has(input:checked){background:var(--blue-soft,#e6edfb)}.ld-app [data-ld-picker]{max-height:340px;overflow:auto;border:2px solid var(--ink,#111);padding:6px;margin-bottom:6px}
.ld-year .ui-num.is-auto>input.ui-num-input.ui-num-input,.cx-year .ui-num.is-auto>input.ui-num-input.ui-num-input{width:6.4ch;min-width:52px}
.ld-tag{display:inline-block;border:1.5px solid var(--ink,#111);padding:0 6px;background:#ffe9a8;color:#111;font-size:.85em}.ld-inst{overflow-wrap:anywhere}.ld-year output{font-weight:800}
[data-theme="dark"] .ld-app .ld-kind{background:var(--card-bg,#1c1f24)}`;
        const put = () => { if (document.getElementById('ld-css') || !document.head) return; const st = document.createElement('style'); st.id = 'ld-css'; st.textContent = css; document.head.appendChild(st); };
        if (document.head) put(); else document.addEventListener?.('DOMContentLoaded', put);
    }
    // les outils du dessin, repris par les cartes complexes (heritage-diagram-cartes-plus10.js) : fond, zone, toile, relief, couleurs
    const kit = {precZones, precNote, precListed, frame, maskOf, rasterHref, rasterRects, ringsPath, zoneRef, zoneObj, zoneBox, padBox, bboxOf, inFrance, groupsZone, reliefState, reliefFor, reliefKey, RELIEF, stopsOf, hexRgb, nameAt, famContext, fmtKm, fmtMin, listRows, E};
    // « Graphique » : des points de départ tout prêts dans « Depuis l'app » (heritage-diagram-graphique.js), comme les autres cartes
    const PRESETS = [['Loin des lieux de toute ma base', {'[data-ld-kind]': ['fam'], '[data-cq="pop"]': 'all'}], ['Loin des lieux de mes ancêtres', {'[data-ld-kind]': ['fam'], '[data-cq="pop"]': 'anc'}],
        ['Loin des naissances de mes ancêtres', {'[data-ld-kind]': ['fam'], '[data-cq="pop"]': 'anc', '[data-cq="ev"]': ['births']}],
        ['Loin des lieux de ma branche paternelle', {'[data-ld-kind]': ['fam'], '[data-cq="pop"]': 'pat'}], ['Loin des lieux de ma branche maternelle', {'[data-ld-kind]': ['fam'], '[data-cq="pop"]': 'mat'}],
        ['Loin des lieux d’un panier', {'[data-ld-kind]': ['basket']}]];
    const presets = () => { const G = ext.diagramGraphique; if (G?.PANELS && !G.PANELS.loindist) G.PANELS.loindist = PRESETS.map(([l, set]) => [i18n(l), set]); };
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets);
    ext.diagramLoinDe = {core, kit, sample, loadSource, geoLists, famRows, basketRows, ptsOf, KIND: 'loindist'};
})();
