/* LCNDA — 🖌 Carte à dessiner, vague « façon QGIS 3 » : sept outils SIG avancés (maquette validée : docs/design/carte-dessiner-qgis3.html).
 *  Se branche sur le moteur (heritage-carte-libre.js) par son API seulement : registerTool, registerExporter, addHook (hide, filter, overlay).
 *  · ✂️ opérations entre deux calques : ∩ commun, ∪ réunir, ∖ dans l'un pas l'autre, ⊕ l'un ou l'autre — zones (trous, plusieurs morceaux),
 *    points dans les zones, traits coupés aux zones ; surfaces en hectares (sur la Terre ronde). Le calcul des zones : polygon-clipping
 *    (MIT, assets/vendor/polygon-clipping, chargé à la demande) ; les traits et les points : ici.
 *  · ⛰ pentes (%) et orientation des versants (méthode de Horn) ; ☀️ position du Soleil (algorithme de la NOAA), ombre portée du relief
 *    (rayon lancé vers le Soleil, case par case, rotondité de la Terre et réfraction k = 0,13) et heures de soleil d'un jour en un point.
 *    Relief : celui de l'app (Météo d'autrefois, api cartes_outils&op=relief, rien en ligne) ou une grille .asc / GeoTIFF de l'ordinateur.
 *  · 🌡 surface à partir de points chiffrés : inverse de la distance (puissance 1 à 6 ; le calcul de heritage-diagram-cartes-plus7.js)
 *    ou triangulation de Delaunay (interpolation linéaire, rien hors de l'enveloppe des points) ; découpée à une zone ; légende.
 *  · 🌍 projection : Mercator du web, Lambert-93, Lambert azimutale équivalente, Equal Earth, globe (« ortho@lon,lat ») ; les fonds en
 *    tuiles ne suivent que la projection du web (cachés ailleurs, avec la raison) ; flèche du nord penchée ; note « échelle juste au centre ».
 *  · 📱 téléphone : PDF géolocalisé (ISO 32000 : /VP /Measure /GEO /GPTS /LPTS /GCS) et carte hors ligne MBTiles (un fichier SQLite écrit
 *    ici : heritage-carte-libre-sig.js, sqliteDb) ; jamais de personne vivante ni confidentielle (carteLibreExport.prepare) ; rien en consultation.
 *  · ▦ grille régulière (carrés ou hexagones de N km, sur une projection équivalente centrée) en vrai calque ; points comptés par case.
 *  Chaque ajout passe par la poignée de l'outil (tool.set) : « ↶ Annuler ». Calculs longs : par morceaux, avec l'avancement et « ■ Arrêter ».
 *  API : window.LCNDA_EXT.carteLibreQgis3 = {overlay, clipLine, slopeAspect, sunPosition, shadowMap, sunHours, idwAt, delaunay, interpolateGrid,
 *        laea, makeGrid, tileRange, tilesCount, mbtilesFile, geoPdf, parseProj, …}
 *  Textes : assets/i18n/src/carte-libre-qgis3.tsv. Styles : assets/css/carte-libre-qgis3.css. Essai : tests/test-carte-libre-qgis3.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const A = () => root.LCNDA_APP || {}, UI = () => root.LCNDA_UI || {};
    const C = () => ext.carteLibre, S = () => ext.carteLibreSig, O = () => ext.carteLibreOutils, SU = () => ext.carteLibreSigUi, Q2 = () => ext.carteLibreQgis2;
    const RAD = Math.PI / 180, R_KM = 6371.0088;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const num = (v, d = 0) => (v !== '' && v !== null && v !== undefined && Number.isFinite(+String(v).replace(',', '.')) ? +String(v).replace(',', '.') : d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, num(v, a)));
    const FC = (features, extra = {}) => ({type: 'FeatureCollection', features: features || [], ...extra});
    const feat = (geometry, properties = {}) => ({type: 'Feature', geometry, properties});
    const r7 = v => Math.round(v * 1e7) / 1e7, r2 = v => Math.round(v * 100) / 100;
    const BAD = new Set(['__proto__', 'constructor', 'prototype']);
    const hasDoc = () => typeof document !== 'undefined' && !!document.body;
    const kiosk = () => hasDoc() && (document.body.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!root.LCNDA_GUEST);
    const fr = (v, d = 0) => Number(v).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const stop = () => { const e = new Error(T('Arrêté.')); e.stopped = true; return e; };

    /* ═════════════ Géométrie commune ═════════════ */
    const polysOf = g => (!g ? [] : g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []);
    const linesOf = g => (!g ? [] : g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : []);
    const ptsOf = g => (!g ? [] : g.type === 'Point' ? [g.coordinates] : g.type === 'MultiPoint' ? g.coordinates : []);
    const geomOf = polys => (polys.length === 1 ? {type: 'Polygon', coordinates: polys[0]} : {type: 'MultiPolygon', coordinates: polys});
    const kindOf = fc => { const k = {pts: false, lines: false, polys: false}; (fc?.features || []).forEach(f => { const t = f.geometry?.type || ''; if (/Point$/.test(t)) k.pts = true; else if (/LineString$/.test(t)) k.lines = true; else if (/Polygon$/.test(t)) k.polys = true; }); return k; };
    function bboxOf(g) { const b = [Infinity, Infinity, -Infinity, -Infinity]; const walk = c => { if (typeof c[0] === 'number') { if (c[0] < b[0]) b[0] = c[0]; if (c[0] > b[2]) b[2] = c[0]; if (c[1] < b[1]) b[1] = c[1]; if (c[1] > b[3]) b[3] = c[1]; } else c.forEach(walk); }; if (g?.coordinates) walk(g.coordinates); return b; }
    const boxHit = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
    const inRing = (pt, ring) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j]; if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    const inPolys = (pt, polys) => polys.some(p => inRing(pt, p[0]) && !p.slice(1).some(h => inRing(pt, h)));
    /** la surface (hectares) sur la Terre ronde : celle de heritage-carte-libre-sig.js ; sinon un plan local */
    function areaHa(g) {
        if (S()?.geomAreaKm2) return S().geomAreaKm2(g) * 100;
        let km2 = 0; polysOf(g).forEach(p => p.forEach((r, i) => { const lat0 = r[0][1] * RAD; let a = 0; for (let k = 0; k < r.length - 1; k++) a += r[k][0] * r[k + 1][1] - r[k + 1][0] * r[k][1]; km2 += (i ? -1 : 1) * Math.abs(a / 2) * (RAD * R_KM) ** 2 * Math.cos(lat0); }));
        return km2 * 100;
    }
    const lineKm = c => (S()?.lineKm ? S().lineKm(c) : 0);
    /** un polygone propre : nombres, sans points répétés, anneaux fermés d'au moins 4 points ; null si l'extérieur ne tient pas */
    function cleanPoly(poly) {
        const rings = poly.map(r => { const o = []; for (const p of r || []) { if (!Array.isArray(p)) continue; const x = +p[0], y = +p[1]; if (!Number.isFinite(x) || !Number.isFinite(y)) continue; const l = o[o.length - 1]; if (!l || l[0] !== x || l[1] !== y) o.push([x, y]); }
            if (o.length > 2 && (o[0][0] !== o[o.length - 1][0] || o[0][1] !== o[o.length - 1][1])) o.push(o[0].slice()); return o; });
        if (!rings[0] || rings[0].length < 4) return null;
        return [rings[0], ...rings.slice(1).filter(r => r.length >= 4)];
    }
    const vertsOf = fc => (fc?.features || []).reduce((t, f) => { let n = 0; const w = c => { if (typeof c[0] === 'number') n++; else c.forEach(w); }; if (f.geometry?.coordinates) w(f.geometry.coordinates); return t + n; }, 0);
    const roundPolys = ps => ps.map(p => p.map(r => r.map(q => [r7(q[0]), r7(q[1])])));
    /** les champs de deux entités réunis (ceux du second, en cas de doublon, prennent « _2 ») ; jamais __proto__ ni constructor */
    function mergeProps(a, b) {
        const out = {}; for (const [k, v] of Object.entries(a || {})) if (!BAD.has(k)) out[k] = v;
        for (const [k, v] of Object.entries(b || {})) { if (BAD.has(k) || k.startsWith('_')) continue; let kk = k, n = 2; while (Object.prototype.hasOwnProperty.call(out, kk)) kk = `${k}_${n++}`; out[kk] = v; }
        return out;
    }
    const ownProps = p => { const o = {}; for (const [k, v] of Object.entries(p || {})) if (!BAD.has(k)) o[k] = v; return o; };

    /* ═════════════ ✂️ Opérations entre deux calques ═════════════ */
    const OPS = {inter: 'intersection', union: 'union', diff: 'difference', xor: 'xor'};
    const OP_SIGN = {inter: '∩', union: '∪', diff: '∖', xor: '⊕'};
    /** les intersections d'un segment p→q avec les côtés d'anneaux (paramètres t de 0 à 1) */
    function cutParams(p, q, rings, ts) {
        const dx = q[0] - p[0], dy = q[1] - p[1];
        for (const r of rings) for (let i = 0; i < r.length - 1; i++) {
            const a = r[i], b = r[i + 1], ex = b[0] - a[0], ey = b[1] - a[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-18) continue;
            const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den, u = ((a[0] - p[0]) * dy - (a[1] - p[1]) * dx) / den;
            if (t > 1e-12 && t < 1 - 1e-12 && u >= -1e-12 && u <= 1 + 1e-12) ts.push(t);
        }
    }
    /** ✂ un trait coupé par des zones [{polys, box}] → {inside: [[pts]], outside: [[pts]]} (les morceaux dedans et dehors) */
    function clipLine(coords, zones) {
        const inside = [], outside = []; let cur = null, curIn = null;
        const isIn = pt => zones.some(z => pt[0] >= z.box[0] && pt[0] <= z.box[2] && pt[1] >= z.box[1] && pt[1] <= z.box[3] && inPolys(pt, z.polys));
        const push = (a, b, inn) => { if (cur && curIn === inn) cur.push(b); else { if (cur && cur.length > 1) (curIn ? inside : outside).push(cur); cur = [a, b]; curIn = inn; } };
        for (let i = 0; i < coords.length - 1; i++) {
            const p = coords[i], q = coords[i + 1], sb = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1])], ts = [0, 1];
            zones.forEach(z => { if (boxHit(sb, z.box)) z.polys.forEach(poly => cutParams(p, q, poly, ts)); });
            const u = [...new Set(ts)].sort((a, b) => a - b), at = t => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
            for (let k = 0; k < u.length - 1; k++) { if (u[k + 1] - u[k] < 1e-12) continue; push(at(u[k]), at(u[k + 1]), isIn(at((u[k] + u[k + 1]) / 2))); }
        }
        if (cur && cur.length > 1) (curIn ? inside : outside).push(cur);
        return {inside, outside};
    }
    /**
     * ✂️ l'opération op ('inter' | 'union' | 'diff' | 'xor') entre le calque A et le calque B (des zones) → {fc, kind, n, ha, km, failed, swapped}.
     * Zones × zones : polygon-clipping (PC). Points × zones : dedans / dehors. Traits × zones : coupés au bord. tick(i, n) : avancement (peut arrêter).
     */
    async function overlay(PC, op, fcA, fcB, {tick = null, maxVerts = 400000, maxPairs = 250000} = {}) {
        if (!OPS[op]) throw new Error(T('Opération inconnue.'));
        let A0 = fcA || FC([]), B0 = fcB || FC([]), swapped = false;
        if (!kindOf(B0).polys && kindOf(A0).polys && op === 'inter') { [A0, B0] = [B0, A0]; swapped = true; }
        if (!kindOf(B0).polys) throw new Error(T('Il faut des zones dans le second calque (ou dans les deux).'));
        const verts = vertsOf(A0) + vertsOf(B0); if (verts > maxVerts) throw new Error(T('Trop lourd : {n} sommets (au plus {m}). Prends moins d’éléments ou découpe d’abord les calques.', {n: fr(verts), m: fr(maxVerts)}));
        const zonesOf = fc => fc.features.map(f => { const polys = polysOf(f.geometry).map(cleanPoly).filter(Boolean); return polys.length ? {f, polys, box: bboxOf({coordinates: polys})} : null; }).filter(Boolean);
        const zones = zonesOf(B0), ka = kindOf(A0); let failed = 0;
        const out = [], t0 = {n: 0};
        const step = async (i, n) => { if (tick) await tick(i, n); };
        const safe = (fn, ...g) => { try { return PC[fn](...g); } catch (_) { try { return PC[fn](...g.map(x => roundPolys(x.map(p => p.map(r => r.map(q => [Math.round(q[0] * 1e9) / 1e9, Math.round(q[1] * 1e9) / 1e9])))))); } catch (__) { failed++; return []; } } };
        if (ka.polys) {
            if (!PC) throw new Error(T('Le module des opérations entre zones n’est pas chargé.'));
            const As = zonesOf(A0);
            const addPoly = (polys, props) => { const ps = roundPolys(polys).filter(p => p[0]?.length >= 4); if (!ps.length) return; const g = geomOf(ps), ha = areaHa(g); if (ha < 1e-6) return; out.push(feat(g, {...props, surface_ha: r2(ha)})); };
            if (op === 'union') {
                const all = [...As, ...zones].flatMap(z => z.polys.map(p => [p])); let res = null;
                for (let i = 0; i < all.length; i += 40) { const ch = all.slice(i, i + 40); res = res ? safe('union', res, ...ch) : safe('union', ch[0], ...ch.slice(1)); await step(i, all.length); }
                if (res?.length) addPoly(res, {name: T('Réunion')});
            } else {
                const diffOf = async (list, others, side) => {
                    for (let i = 0; i < list.length; i++) { const a = list[i], cand = others.filter(z => boxHit(a.box, z.box)).map(z => z.polys); t0.n += cand.length; if (t0.n > maxPairs) throw new Error(T('Trop de croisements ({n}) : prends moins d’éléments.', {n: fr(t0.n)}));
                        const r = cand.length ? safe('difference', a.polys, ...cand) : a.polys; addPoly(r, side ? {...ownProps(a.f.properties), cote: side} : ownProps(a.f.properties)); await step(i, list.length); }
                };
                if (op === 'inter') {
                    for (let i = 0; i < As.length; i++) { const a = As[i];
                        for (const z of zones) { if (!boxHit(a.box, z.box)) continue; if (++t0.n > maxPairs) throw new Error(T('Trop de croisements ({n}) : prends moins d’éléments.', {n: fr(t0.n)}));
                            const r = safe('intersection', a.polys, z.polys); if (r.length) addPoly(r, mergeProps(a.f.properties, z.f.properties)); }
                        await step(i, As.length); }
                } else if (op === 'diff') await diffOf(As, zones, '');
                else { await diffOf(As, zones, 'A'); await diffOf(zones, As, 'B'); }
            }
            return {fc: FC(out), kind: 'polys', n: out.length, ha: r2(out.reduce((t, f) => t + f.properties.surface_ha, 0)), failed, swapped};
        }
        if (op === 'union') throw new Error(T('∪ Réunir ne s’applique qu’à des zones : pour des points ou des traits, choisis ∩ ou ∖.'));
        const keepIn = op === 'inter';
        if (ka.lines) {
            const lines = A0.features.filter(f => linesOf(f.geometry).length);
            for (let i = 0; i < lines.length; i++) { const f = lines[i], parts = [];
                linesOf(f.geometry).forEach(c => { const r = clipLine(c.filter(q => Array.isArray(q) && Number.isFinite(+q[0]) && Number.isFinite(+q[1])), zones); parts.push(...(keepIn ? r.inside : r.outside)); });
                if (parts.length) { const g = parts.length === 1 ? {type: 'LineString', coordinates: parts[0].map(q => [r7(q[0]), r7(q[1])])} : {type: 'MultiLineString', coordinates: parts.map(p => p.map(q => [r7(q[0]), r7(q[1])]))};
                    out.push(feat(g, {...ownProps(f.properties), longueur_km: Math.round(parts.reduce((t, p) => t + lineKm(p), 0) * 1000) / 1000})); }
                await step(i, lines.length); }
            return {fc: FC(out), kind: 'lines', n: out.length, km: Math.round(out.reduce((t, f) => t + f.properties.longueur_km, 0) * 1000) / 1000, failed, swapped};
        }
        const pts = A0.features.filter(f => ptsOf(f.geometry).length);
        for (let i = 0; i < pts.length; i++) { const f = pts[i];
            ptsOf(f.geometry).forEach(c => { const z = zones.find(zz => c[0] >= zz.box[0] && c[0] <= zz.box[2] && c[1] >= zz.box[1] && c[1] <= zz.box[3] && inPolys(c, zz.polys));
                if (keepIn && z) out.push(feat({type: 'Point', coordinates: [c[0], c[1]]}, mergeProps(f.properties, z.f.properties))); else if (!keepIn && !z) out.push(feat({type: 'Point', coordinates: [c[0], c[1]]}, ownProps(f.properties))); });
            if (i % 500 === 0) await step(i, pts.length); }
        return {fc: FC(out), kind: 'pts', n: out.length, failed, swapped};
    }

    /* ═════════════ ⛰ Relief : la grille R = {rows, cols, z, s, w, n, e} (ligne 0 au nord, nœuds aux bords) ═════════════ */
    const zv = v => (v === null || v === undefined || !Number.isFinite(+v) ? NaN : +v);
    const stepsOf = R => { const dLon = (R.e - R.w) / Math.max(1, R.cols - 1), dLat = (R.n - R.s) / Math.max(1, R.rows - 1), dy = dLat * RAD * R_KM * 1000;
        return {dLon, dLat, dy, dx: r => dLon * RAD * R_KM * 1000 * Math.cos((R.n - dLat * r) * RAD)}; };
    /** l'altitude en (r, c) flottants (bilinéaire ; NaN dehors ou dans un trou) */
    function zAtRC(R, r, c) {
        if (r < 0 || c < 0 || r > R.rows - 1 || c > R.cols - 1) return NaN;
        const r0 = Math.floor(r), c0 = Math.floor(c), r1 = Math.min(R.rows - 1, r0 + 1), c1 = Math.min(R.cols - 1, c0 + 1), a = r - r0, b = c - c0;
        let s = 0, w = 0; const add = (rr, cc, wt) => { if (wt <= 0) return; const v = zv(R.z[rr * R.cols + cc]); if (Number.isFinite(v)) { s += v * wt; w += wt; } };
        add(r0, c0, (1 - a) * (1 - b)); add(r0, c1, (1 - a) * b); add(r1, c0, a * (1 - b)); add(r1, c1, a * b);
        return w > .2 ? s / w : NaN;
    }
    const rcOf = (R, lon, lat) => [(R.n - lat) / ((R.n - R.s) / Math.max(1, R.rows - 1)), (lon - R.w) / ((R.e - R.w) / Math.max(1, R.cols - 1))];
    /** ⛰ pentes (en %) et orientation (vers où regarde le versant : 0 = nord, 90 = est… ; NaN si plat) — méthode de Horn */
    function slopeAspect(R) {
        const {rows, cols} = R, N = rows * cols, slope = new Float32Array(N).fill(NaN), aspect = new Float32Array(N).fill(NaN), st = stepsOf(R);
        for (let r = 0; r < rows; r++) { const dx = st.dx(r), dy = st.dy;
            for (let c = 0; c < cols; c++) {
                const z0 = zv(R.z[r * cols + c]); if (!Number.isFinite(z0)) continue;
                const v = (i, j) => { const rr = Math.max(0, Math.min(rows - 1, r + i)), cc = Math.max(0, Math.min(cols - 1, c + j)), q = zv(R.z[rr * cols + cc]); return Number.isFinite(q) ? q : z0; };
                const a = v(-1, -1), b = v(-1, 0), cc = v(-1, 1), d = v(0, -1), f = v(0, 1), g = v(1, -1), h = v(1, 0), i = v(1, 1);
                const dzdx = ((cc + 2 * f + i) - (a + 2 * d + g)) / (8 * dx), dzdy = ((a + 2 * b + cc) - (g + 2 * h + i)) / (8 * dy); // dzdy : vers le nord
                const s = Math.hypot(dzdx, dzdy) * 100; slope[r * cols + c] = s;
                if (s >= .5) aspect[r * cols + c] = (Math.atan2(-dzdx, -dzdy) / RAD + 360) % 360;
            }
        }
        return {slope, aspect};
    }
    const SLOPE_CLASSES = [[5, '#1a9850', '0 à 5 %'], [10, '#91cf60', '5 à 10 %'], [20, '#fee08b', '10 à 20 %'], [35, '#fc8d59', '20 à 35 %'], [60, '#d73027', '35 à 60 %'], [Infinity, '#7b3294', 'plus de 60 %']];
    const ASPECTS = [['Nord', '#2f6bff'], ['Nord-est', '#4fb3d9'], ['Est', '#50b464'], ['Sud-est', '#c8d23c'], ['Sud', '#ff5a36'], ['Sud-ouest', '#ffb43c'], ['Ouest', '#a050c8'], ['Nord-ouest', '#6e5adc']];
    const FLAT = '#bdbdbd';
    const slopeClass = s => SLOPE_CLASSES.findIndex(k => s < k[0]);
    const aspectClass = a => (Number.isFinite(a) ? Math.floor(((a + 22.5) % 360) / 45) : -1);
    const hexRgb = h => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); const v = m ? parseInt(m[1], 16) : 0; return [v >> 16 & 255, v >> 8 & 255, v & 255]; };
    const rgbHex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
    const mix = (a, b, t) => { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); };
    /** une image RGBA de la grille (une case par nœud) et son cadre [o, s, e, n] (une demi-case de marge) ; col(i) → [r, g, b, a] | null */
    function rasterOf(R, col) {
        const rgba = new Uint8ClampedArray(R.rows * R.cols * 4); for (let i = 0; i < R.rows * R.cols; i++) { const c = col(i); if (c) rgba.set(c, i * 4); }
        const st = stepsOf(R); return {rgba, w: R.cols, h: R.rows, bbox: [R.w - st.dLon / 2, R.s - st.dLat / 2, R.e + st.dLon / 2, R.n + st.dLat / 2]};
    }
    const slopeRaster = (R, sa) => rasterOf(R, i => { const s = sa.slope[i]; if (!Number.isFinite(s)) return null; return [...hexRgb(SLOPE_CLASSES[slopeClass(s)][1]), 255]; });
    const aspectRaster = (R, sa) => rasterOf(R, i => { if (!Number.isFinite(sa.slope[i])) return null; const k = aspectClass(sa.aspect[i]); return [...hexRgb(k < 0 ? FLAT : ASPECTS[k][1]), 255]; });
    /** une grille de l'ordinateur (parseASC / parseGeoTIFF) → R sur le cadre bbox : celle de heritage-carte-libre-qgis2.js si elle est là ;
     *  sinon ici, par la transformation pixel → lon, lat de la grille (gridGeoref, juste pour une dalle de quelques dizaines de km) */
    function gridToR(g, bbox, size = 260) {
        if (Q2()?.gridToR) { try { const r = Q2().gridToR(g, bbox, size); if (r) return r; } catch (_) {} }
        const gr = S().gridGeoref(g, g.crs), m = gr.m, det = m[0] * m[4] - m[1] * m[3]; if (!Number.isFinite(det) || Math.abs(det) < 1e-18) return null;
        const gb = S().georefBox(gr), b = bbox ? [Math.max(gb[0], bbox[0]), Math.max(gb[1], bbox[1]), Math.min(gb[2], bbox[2]), Math.min(gb[3], bbox[3])] : gb; if (!(b[2] > b[0] && b[3] > b[1])) return null;
        const kx = Math.cos((b[1] + b[3]) / 2 * RAD), wide = (b[2] - b[0]) * kx >= b[3] - b[1];
        const cols = wide ? size : Math.max(8, Math.round(size * (b[2] - b[0]) * kx / (b[3] - b[1]))), rows = wide ? Math.max(8, Math.round(size * (b[3] - b[1]) / ((b[2] - b[0]) * kx))) : size, z = new Array(rows * cols).fill(null);
        let have = 0;
        for (let r = 0; r < rows; r++) { const lat = b[3] - (b[3] - b[1]) * r / (rows - 1); for (let c = 0; c < cols; c++) { const lon = b[0] + (b[2] - b[0]) * c / (cols - 1), X = lon - m[2], Y = lat - m[5];
            const px = (m[4] * X - m[1] * Y) / det - .5, py = (-m[3] * X + m[0] * Y) / det - .5; if (px < 0 || py < 0 || px > g.w - 1 || py > g.h - 1) continue;
            const v = zAtRC({rows: g.h, cols: g.w, z: g.z}, py, px); if (Number.isFinite(v)) { z[r * cols + c] = Math.round(v * 10) / 10; have++; } } }
        return {rows, cols, z, s: b[1], w: b[0], n: b[3], e: b[2], covered: have / (rows * cols)};
    }
    const zRange = R => { let lo = Infinity, hi = -Infinity; for (const v of R.z) { const x = zv(v); if (Number.isFinite(x)) { if (x < lo) lo = x; if (x > hi) hi = x; } } return [lo, hi]; };

    /* ═════════════ ☀️ Le Soleil (algorithme de la NOAA) et l'ombre du relief ═════════════ */
    /** la position du Soleil à l'instant ms (UTC) vu de (lat, lon) → {elevation, azimuth (0 = nord, 90 = est), declination, eqTime (minutes)} */
    function sunPosition(ms, lat, lon, {refraction = true} = {}) {
        const jd = ms / 86400000 + 2440587.5, Tc = (jd - 2451545) / 36525;
        const L0 = ((280.46646 + Tc * (36000.76983 + Tc * .0003032)) % 360 + 360) % 360, M = 357.52911 + Tc * (35999.05029 - .0001537 * Tc), e = .016708634 - Tc * (.000042037 + .0000001267 * Tc);
        const Cc = Math.sin(M * RAD) * (1.914602 - Tc * (.004817 + .000014 * Tc)) + Math.sin(2 * M * RAD) * (.019993 - .000101 * Tc) + Math.sin(3 * M * RAD) * .000289;
        const om = 125.04 - 1934.136 * Tc, lam = L0 + Cc - .00569 - .00478 * Math.sin(om * RAD);
        const eps0 = 23 + (26 + (21.448 - Tc * (46.815 + Tc * (.00059 - Tc * .001813))) / 60) / 60, eps = eps0 + .00256 * Math.cos(om * RAD);
        const decl = Math.asin(Math.sin(eps * RAD) * Math.sin(lam * RAD)) / RAD, y = Math.tan(eps * RAD / 2) ** 2;
        const eqTime = 4 / RAD * (y * Math.sin(2 * L0 * RAD) - 2 * e * Math.sin(M * RAD) + 4 * e * y * Math.sin(M * RAD) * Math.cos(2 * L0 * RAD) - .5 * y * y * Math.sin(4 * L0 * RAD) - 1.25 * e * e * Math.sin(2 * M * RAD));
        const minutes = ((ms / 60000) % 1440 + 1440) % 1440, tst = ((minutes + eqTime + 4 * lon) % 1440 + 1440) % 1440, ha = tst / 4 - 180;
        const cz = Math.max(-1, Math.min(1, Math.sin(lat * RAD) * Math.sin(decl * RAD) + Math.cos(lat * RAD) * Math.cos(decl * RAD) * Math.cos(ha * RAD)));
        let el = 90 - Math.acos(cz) / RAD;
        const az = (Math.atan2(Math.sin(ha * RAD), Math.cos(ha * RAD) * Math.sin(lat * RAD) - Math.tan(decl * RAD) * Math.cos(lat * RAD)) / RAD + 180 + 360) % 360;
        if (refraction && el > -.575 && el <= 85) { const te = Math.tan(el * RAD); el += (el > 5 ? 58.1 / te - .07 / te ** 3 + .000086 / te ** 5 : 1735 + el * (-518.2 + el * (103.4 + el * (-12.79 + el * .711)))) / 3600; }
        else if (refraction && el <= -.575) el += -20.774 / Math.tan(el * RAD) / 3600;
        return {elevation: el, azimuth: az, declination: decl, eqTime, hourAngle: ha};
    }
    /** le dernier dimanche d'un mois (jour du mois) */
    const lastSunday = (y, m) => { const d = new Date(Date.UTC(y, m, 0)); return d.getUTCDate() - d.getUTCDay(); };
    /** l'heure de France d'aujourd'hui : UTC + 2 du dernier dimanche de mars au dernier dimanche d'octobre, UTC + 1 sinon */
    const frOffset = (y, m, d) => { const a = Date.UTC(y, 2, lastSunday(y, 3)), b = Date.UTC(y, 9, lastSunday(y, 10)), t = Date.UTC(y, m - 1, d); return t >= a && t < b ? 2 : 1; };
    /** une heure du jour (mode 'solaire' : midi = Soleil au plus haut ; 'france' ; 'utc') → l'instant UTC (ms) */
    function utcOf(y, m, d, hour, mode, lon) {
        const day = Date.UTC(y, m - 1, d);
        if (mode === 'utc') return day + hour * 3600000;
        if (mode === 'france') return day + (hour - frOffset(y, m, d)) * 3600000;
        const eq = sunPosition(day + 12 * 3600000 - lon * 240000, 0, lon, {refraction: false}).eqTime;
        return day + (hour * 60 - 4 * lon - eq) * 60000;
    }
    const hourIn = (ms, y, m, d, mode, lon) => (ms - utcOf(y, m, d, 0, mode, lon)) / 3600000;
    /** le Soleil est-il caché par le relief vu de (r0, c0) (cases flottantes), à l'altitude z0 ? (rayon vers le Soleil, pas qui s'allongent) */
    function horizonBlocked(R, r0, c0, z0, el, az, ctx = null) {
        const st = ctx?.st || stepsOf(R), zmax = ctx?.zmax ?? zRange(R)[1], tanE = Math.tan(el * RAD), sE = Math.sin(az * RAD), sN = Math.cos(az * RAD);
        const dx = st.dx(Math.max(0, Math.min(R.rows - 1, r0))), base = Math.min(dx, st.dy) * .7, Re = R_KM * 1000 / (1 - .13);
        let dist = base;
        for (let i = 0; i < 4000; i++) {
            const c = c0 + dist * sE / dx, r = r0 - dist * sN / st.dy; if (r < 0 || c < 0 || r > R.rows - 1 || c > R.cols - 1) return false;
            const h = z0 + dist * tanE - dist * dist / (2 * Re); if (h > zmax + 1) return false;
            const zz = zAtRC(R, r, c); if (Number.isFinite(zz) && zz > h + .5) return true;
            dist += base * Math.max(1, dist / (40 * base));
        }
        return false;
    }
    /** l'ombre de tout le relief pour une position du Soleil → Uint8Array : 0 soleil, 1 ombre portée, 2 versant tourné à l'ombre, 3 nuit, 255 sans relief */
    async function shadowMap(R, sun, {tick = null} = {}) {
        const N = R.rows * R.cols, out = new Uint8Array(N).fill(255), st = stepsOf(R), zmax = zRange(R)[1], ctx = {st, zmax};
        const sa = slopeAspect(R), zen = (90 - sun.elevation) * RAD;
        for (let r = 0; r < R.rows; r++) {
            for (let c = 0; c < R.cols; c++) { const i = r * R.cols + c, z0 = zv(R.z[i]); if (!Number.isFinite(z0)) continue;
                if (sun.elevation <= 0) { out[i] = 3; continue; }
                const s = Math.atan((sa.slope[i] || 0) / 100), inc = Math.cos(zen) * Math.cos(s) + Math.sin(zen) * Math.sin(s) * Math.cos((sun.azimuth - (Number.isFinite(sa.aspect[i]) ? sa.aspect[i] : 0)) * RAD);
                out[i] = inc <= 0 ? 2 : horizonBlocked(R, r, c, z0 + 1, sun.elevation, sun.azimuth, ctx) ? 1 : 0; }
            if (tick) await tick(r, R.rows);
        }
        return out;
    }
    const SHADE = [['#ffe28c', 'Au soleil'], ['#46506e', 'Ombre du relief'], ['#7c86a6', 'Versant tourné à l’ombre'], ['#1d2238', 'Nuit']];
    const shadeRaster = (R, sh) => rasterOf(R, i => (sh[i] === 255 ? null : [...hexRgb(SHADE[sh[i]][0]), sh[i] === 0 ? 150 : 210]));
    /** ☀️ les heures de soleil d'un jour en un point (relief compris) → {minutes, intervals: [[début, fin]] en heures du mode, rise, set, sky} */
    function sunHours(R, lon, lat, y, m, d, {stepMin = 5, mode = 'solaire', eye = 2} = {}) {
        const [r0, c0] = rcOf(R, lon, lat), z0 = zAtRC(R, r0, c0); if (!Number.isFinite(z0)) throw new Error(T('Ce point est hors du relief.'));
        const st = stepsOf(R), ctx = {st, zmax: zRange(R)[1]}, t0 = utcOf(y, m, d, 0, mode, lon), out = []; let lit = 0, sky = 0, cur = null, rise = null, set = null;
        for (let t = 0; t < 1440; t += stepMin) {
            const ms = t0 + t * 60000, p = sunPosition(ms, lat, lon), up = p.elevation > 0; if (up) { sky += stepMin; if (rise == null) rise = t / 60; set = (t + stepMin) / 60; }
            const ok = up && !horizonBlocked(R, r0, c0, z0 + eye, p.elevation, p.azimuth, ctx);
            if (ok) { lit += stepMin; if (cur) cur[1] = (t + stepMin) / 60; else { cur = [t / 60, (t + stepMin) / 60]; out.push(cur); } } else cur = null;
        }
        return {minutes: lit, sky, intervals: out, rise, set, z: z0};
    }
    const hm = h => { const m = Math.round(((h % 24) + 24) % 24 * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };

    /* ═════════════ 🌡 Surface à partir de points chiffrés ═════════════ */
    const P7 = () => ext.diagramCartesPlus7?.P7;
    /** l'inverse de la distance (celle des cartes des diagrammes : au point d'un relevé, sa valeur exacte) */
    function idwAt(pts, x, y, power = 2) {
        if (P7()?.idw) return P7().idw(pts, x, y, power);
        let sw = 0, sv = 0; for (const s of pts) { const d2 = (s.x - x) ** 2 + (s.y - y) ** 2; if (d2 < 1e-9) return s.v; const wt = 1 / Math.pow(d2, power / 2); sw += wt; sv += wt * s.v; } return sw ? sv / sw : NaN;
    }
    /** △ la triangulation de Delaunay (Bowyer-Watson) de points {x, y} → [[i, j, k]] */
    function delaunay(P) {
        const n = P.length; if (n < 3) return [];
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; P.forEach(p => { x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y); });
        const dm = Math.max(x1 - x0, y1 - y0) || 1, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        const V = P.map(p => [p.x, p.y]).concat([[mx - 20 * dm, my - dm], [mx, my + 20 * dm], [mx + 20 * dm, my - dm]]);
        const circ = (a, b, c) => { const A0 = V[a], B0 = V[b], C0 = V[c], d = 2 * (A0[0] * (B0[1] - C0[1]) + B0[0] * (C0[1] - A0[1]) + C0[0] * (A0[1] - B0[1])); if (Math.abs(d) < 1e-300) return {x: 0, y: 0, r2: Infinity};
            const a2 = A0[0] ** 2 + A0[1] ** 2, b2 = B0[0] ** 2 + B0[1] ** 2, c2 = C0[0] ** 2 + C0[1] ** 2, x = (a2 * (B0[1] - C0[1]) + b2 * (C0[1] - A0[1]) + c2 * (A0[1] - B0[1])) / d, y = (a2 * (C0[0] - B0[0]) + b2 * (A0[0] - C0[0]) + c2 * (B0[0] - A0[0])) / d;
            return {x, y, r2: (A0[0] - x) ** 2 + (A0[1] - y) ** 2}; };
        let tris = [{v: [n, n + 1, n + 2], ...circ(n, n + 1, n + 2)}];
        for (let i = 0; i < n; i++) {
            const [px, py] = V[i], bad = [], keep = [];
            for (const t of tris) ((px - t.x) ** 2 + (py - t.y) ** 2 <= t.r2 * (1 + 1e-12) ? bad : keep).push(t);
            const edges = new Map(); bad.forEach(t => [[t.v[0], t.v[1]], [t.v[1], t.v[2]], [t.v[2], t.v[0]]].forEach(([a, b]) => { const k = a < b ? `${a},${b}` : `${b},${a}`; edges.set(k, edges.has(k) ? null : [a, b]); }));
            for (const e of edges.values()) if (e) keep.push({v: [e[0], e[1], i], ...circ(e[0], e[1], i)});
            tris = keep;
        }
        return tris.filter(t => t.v.every(k => k < n)).map(t => t.v);
    }
    /**
     * 🌡 la grille interpolée : pts = [{lon, lat, v}], g = {bbox, cols, rows} (cases centrées, ligne 0 au nord) → Float32Array (NaN : pas de valeur).
     * method 'idw' (power 1 à 6) ou 'tin' (triangles, linéaire, seulement dans l'enveloppe des points) ; zone : [[polygones]] (facultatif).
     */
    async function interpolateGrid(pts0, {bbox, cols, rows, method = 'idw', power = 2, zone = null, tick = null} = {}) {
        const lat0 = (bbox[1] + bbox[3]) / 2, kx = Math.cos(lat0 * RAD) * RAD * R_KM, ky = RAD * R_KM, lon0 = (bbox[0] + bbox[2]) / 2;
        const by = new Map(); pts0.forEach(p => { if (!Number.isFinite(p.lon) || !Number.isFinite(p.lat) || !Number.isFinite(p.v)) return; const k = `${p.lon.toFixed(7)},${p.lat.toFixed(7)}`, o = by.get(k); if (o) { o.s += p.v; o.n++; } else by.set(k, {lon: p.lon, lat: p.lat, s: p.v, n: 1}); });
        const P = [...by.values()].map(p => ({x: (p.lon - lon0) * kx, y: (p.lat - lat0) * ky, v: p.s / p.n}));
        if (P.length < (method === 'tin' ? 3 : 1)) throw new Error(T('Il faut au moins {n} points avec un nombre.', {n: method === 'tin' ? 3 : 1}));
        const out = new Float32Array(cols * rows).fill(NaN), cx = c => bbox[0] + (c + .5) * (bbox[2] - bbox[0]) / cols, cy = r => bbox[3] - (r + .5) * (bbox[3] - bbox[1]) / rows;
        const inZone = (lon, lat) => !zone || zone.some(z => lon >= z.box[0] && lon <= z.box[2] && lat >= z.box[1] && lat <= z.box[3] && inPolys([lon, lat], z.polys));
        if (method === 'tin') {
            const tri = delaunay(P);
            for (let t = 0; t < tri.length; t++) { const [a, b, c] = tri[t].map(i => P[i]), det = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y); if (Math.abs(det) < 1e-12) continue;
                const xs = [a.x, b.x, c.x], ys = [a.y, b.y, c.y], lo = Math.min(...xs) / kx + lon0, hi = Math.max(...xs) / kx + lon0, la = Math.min(...ys) / ky + lat0, ha = Math.max(...ys) / ky + lat0;
                const c0 = Math.max(0, Math.floor((lo - bbox[0]) / (bbox[2] - bbox[0]) * cols - .5)), c1 = Math.min(cols - 1, Math.ceil((hi - bbox[0]) / (bbox[2] - bbox[0]) * cols - .5));
                const rr0 = Math.max(0, Math.floor((bbox[3] - ha) / (bbox[3] - bbox[1]) * rows - .5)), rr1 = Math.min(rows - 1, Math.ceil((bbox[3] - la) / (bbox[3] - bbox[1]) * rows - .5));
                for (let r = rr0; r <= rr1; r++) for (let q = c0; q <= c1; q++) { const i = r * cols + q; if (Number.isFinite(out[i])) continue; const x = (cx(q) - lon0) * kx, y = (cy(r) - lat0) * ky;
                    const l1 = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / det, l2 = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / det, l3 = 1 - l1 - l2;
                    if (l1 >= -1e-9 && l2 >= -1e-9 && l3 >= -1e-9 && inZone(cx(q), cy(r))) out[i] = l1 * a.v + l2 * b.v + l3 * c.v; }
                if (tick && t % 200 === 0) await tick(t, tri.length); }
            return out;
        }
        const pw = clamp(power, 1, 6);
        for (let r = 0; r < rows; r++) { for (let c = 0; c < cols; c++) { const lon = cx(c), lat = cy(r); if (inZone(lon, lat)) out[r * cols + c] = idwAt(P, (lon - lon0) * kx, (lat - lat0) * ky, pw); } if (tick) await tick(r, rows); }
        return out;
    }
    /** les valeurs d'un calque de points : [{lon, lat, v}] et les colonnes chiffrées */
    function numericFields(fc) { const cnt = new Map(); (fc?.features || []).slice(0, 2000).forEach(f => { for (const [k, v] of Object.entries(f.properties || {})) { if (BAD.has(k) || k.startsWith('_') || v === '' || v == null || typeof v === 'boolean') continue; if (Number.isFinite(num(v, NaN))) cnt.set(k, (cnt.get(k) || 0) + 1); } }); return [...cnt.entries()].sort((a, b) => b[1] - a[1]).map(x => x[0]); }
    const pointsOf = (fc, field) => (fc?.features || []).flatMap(f => ptsOf(f.geometry).map(c => ({lon: +c[0], lat: +c[1], v: num(f.properties?.[field], NaN)}))).filter(p => Number.isFinite(p.v));
    /** les bornes des classes : rondes (breaks du moteur) si tout est positif, sinon des écarts égaux */
    function classBreaks(vals, n) { const v = vals.filter(Number.isFinite); if (!v.length) return []; const lo = Math.min(...v), hi = Math.max(...v); if (lo > 0 && C()?.breaks) { const b = C().breaks(v, n); if (b.length >= 2) return b; } if (hi === lo) return [hi]; return Array.from({length: n}, (_, i) => r2(lo + (hi - lo) * (i + 1) / n)); }

    /* ═════════════ ▦ Grille régulière ═════════════ */
    /** Lambert azimutale équivalente (sphère) centrée sur (lon0, lat0), en km : des cases de même surface partout */
    function laea(lon0, lat0) {
        const l0 = lon0 * RAD, p0 = lat0 * RAD, sp0 = Math.sin(p0), cp0 = Math.cos(p0);
        return {f: (lon, lat) => { const l = lon * RAD - l0, p = lat * RAD, k = Math.sqrt(2 / Math.max(1e-12, 1 + sp0 * Math.sin(p) + cp0 * Math.cos(p) * Math.cos(l))); return [R_KM * k * Math.cos(p) * Math.sin(l), R_KM * k * (cp0 * Math.sin(p) - sp0 * Math.cos(p) * Math.cos(l))]; },
            inv: (x, y) => { x /= R_KM; y /= R_KM; const rho = Math.hypot(x, y); if (rho < 1e-15) return [lon0, lat0]; const c = 2 * Math.asin(Math.min(1, rho / 2)), sc = Math.sin(c), cc = Math.cos(c);
                return [(l0 + Math.atan2(x * sc, rho * cp0 * cc - y * sp0 * sc)) / RAD, Math.asin(Math.max(-1, Math.min(1, cc * sp0 + y * sc * cp0 / rho))) / RAD]; }};
    }
    /**
     * ▦ une grille de carrés ou d'hexagones de km kilomètres (côté du carré ; largeur de l'hexagone, d'un côté plat à l'autre) sur bbox,
     * gardée sur une zone ([{polys, box}]) ou coupée au bord (clip, avec PC) ; points comptés par case (champ n) → {fc, cells}
     */
    async function makeGrid({bbox, shape = 'square', km = 5, zone = null, clip = false, PC = null, points = null, maxCells = 20000, tick = null} = {}) {
        if (!(km > 0)) throw new Error(T('Taille des cases illisible.'));
        const pj = laea((bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (let i = 0; i <= 16; i++) for (const [lo, la] of [[bbox[0] + (bbox[2] - bbox[0]) * i / 16, bbox[1]], [bbox[0] + (bbox[2] - bbox[0]) * i / 16, bbox[3]], [bbox[0], bbox[1] + (bbox[3] - bbox[1]) * i / 16], [bbox[2], bbox[1] + (bbox[3] - bbox[1]) * i / 16]]) { const q = pj.f(lo, la); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
        const hex = shape === 'hex', s = km / Math.sqrt(3), dyH = 1.5 * s;
        const est = hex ? ((x1 - x0) / km + 2) * ((y1 - y0) / dyH + 2) : ((x1 - x0) / km + 1) * ((y1 - y0) / km + 1);
        if (est > maxCells * 4) throw new Error(T('Trop de cases (environ {n}) : prends des cases plus grandes (au plus {m}).', {n: fr(est), m: fr(maxCells)}));
        const cells = [];
        const dens = ring => { const o = []; const k = km >= 20 ? 4 : 1; for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < k; j++) o.push([ring[i][0] + (ring[i + 1][0] - ring[i][0]) * j / k, ring[i][1] + (ring[i + 1][1] - ring[i][1]) * j / k]); o.push(o[0]); return o; };
        if (!hex) { for (let j = Math.floor(y0 / km); j * km < y1; j++) for (let i = Math.floor(x0 / km); i * km < x1; i++) cells.push({i, j, cx: (i + .5) * km, cy: (j + .5) * km, ring: [[i * km, j * km], [(i + 1) * km, j * km], [(i + 1) * km, (j + 1) * km], [i * km, (j + 1) * km], [i * km, j * km]]}); }
        else { for (let j = Math.floor(y0 / dyH) - 1; (j - 1) * dyH < y1; j++) { const off = (j & 1) ? km / 2 : 0; for (let i = Math.floor((x0 - off) / km) - 1; i * km + off - km / 2 < x1; i++) { const cx = i * km + off, cy = j * dyH;
            const ring = [0, 1, 2, 3, 4, 5].map(k => { const a = Math.PI / 3 * k + Math.PI / 6; return [cx + s * Math.cos(a), cy + s * Math.sin(a)]; }); ring.push(ring[0]);
            if (cx + km / 2 < x0 || cx - km / 2 > x1 || cy + s < y0 || cy - s > y1) continue; cells.push({i, j, cx, cy, ring}); } } }
        if (cells.length > maxCells * 4) throw new Error(T('Trop de cases (environ {n}) : prends des cases plus grandes (au plus {m}).', {n: fr(cells.length), m: fr(maxCells)}));
        const zoneIn = (pt) => zone.some(z => pt[0] >= z.box[0] && pt[0] <= z.box[2] && pt[1] >= z.box[1] && pt[1] <= z.box[3] && inPolys(pt, z.polys));
        const out = [], byKey = new Map();
        for (let n = 0; n < cells.length; n++) { const cl = cells[n], ring = dens(cl.ring).map(q => { const ll = pj.inv(q[0], q[1]); return [r7(ll[0]), r7(ll[1])]; }), cen = pj.inv(cl.cx, cl.cy), cb = bboxOf({coordinates: ring});
            if (!zone && !boxHit(cb, bbox)) continue;
            let polys = [[ring]];
            if (zone) { const hit = zoneIn(cen) || ring.some(q => zoneIn(q)) || zone.some(z => boxHit(cb, z.box) && z.polys.some(p => p[0].some(q => q[0] >= cb[0] && q[0] <= cb[2] && q[1] >= cb[1] && q[1] <= cb[3] && inRing(q, ring)))); if (!hit) continue;
                if (clip && PC) { try { polys = roundPolys(PC.intersection([ring], zone.filter(z => boxHit(cb, z.box)).flatMap(z => z.polys))); } catch (_) { polys = [[ring]]; } if (!polys.length) continue; } }
            if (out.length >= maxCells) throw new Error(T('Trop de cases (environ {n}) : prends des cases plus grandes (au plus {m}).', {n: fr(cells.length), m: fr(maxCells)}));
            const g = geomOf(polys); byKey.set(`${cl.i},${cl.j}`, out.length);
            out.push(feat(g, {id: `${cl.i}:${cl.j}`, surface_ha: r2(areaHa(g)), ...(points ? {n: 0} : {})}));
            if (tick && n % 500 === 0) await tick(n, cells.length);
        }
        if (points) {
            const hexOf = (x, y) => { const q = (Math.sqrt(3) / 3 * x - y / 3) / s, r = (2 / 3 * y) / s; let rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r); const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r);
                if (dx > dy && dx > dz) rx = -ry - rz; else if (dy <= dz) rz = -rx - ry; const j = rz, i = rx + (j - (j & 1)) / 2; return [i, j]; };
            points.forEach(c => { const q = pj.f(c[0], c[1]); const [i, j] = hex ? hexOf(q[0], q[1]) : [Math.floor(q[0] / km), Math.floor(q[1] / km)]; const k = byKey.get(`${i},${j}`); if (k == null) return;
                const f = out[k]; if (clip && zone && !polysOf(f.geometry).length) return; if (clip && zone && !inPolys(c, polysOf(f.geometry))) return; f.properties.n++; });
        }
        return {fc: FC(out), cells: out.length};
    }

    /* ═════════════ 📱 Carte hors ligne (MBTiles) et PDF géolocalisé ═════════════ */
    const tileX = (lon, z) => (lon + 180) / 360 * 2 ** z;
    const tileY = (lat, z) => { const l = Math.max(-85.0511, Math.min(85.0511, lat)) * RAD; return (1 - Math.log(Math.tan(l) + 1 / Math.cos(l)) / Math.PI) / 2 * 2 ** z; };
    const tileLon = (x, z) => x / 2 ** z * 360 - 180, tileLat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) / RAD;
    const tileRange = (b, z) => { const n = 2 ** z; return {x0: Math.max(0, Math.floor(tileX(b[0], z))), x1: Math.min(n - 1, Math.floor(tileX(b[2], z) - 1e-9)), y0: Math.max(0, Math.floor(tileY(b[3], z))), y1: Math.min(n - 1, Math.floor(tileY(b[1], z) - 1e-9))}; };
    const tilesCount = (b, z0, z1) => { let n = 0; for (let z = z0; z <= z1; z++) { const r = tileRange(b, z); n += Math.max(0, r.x1 - r.x0 + 1) * Math.max(0, r.y1 - r.y0 + 1); } return n; };
    const tileBBox = (x, y, z) => [tileLon(x, z), tileLat(y + 1, z), tileLon(x + 1, z), tileLat(y, z)];
    /** 🗺 un fichier MBTiles (SQLite) : tiles = [{z, x, y, data: PNG}] (rangée XYZ, retournée en TMS), meta = {name, bounds, …} ; tuiles identiques gardées une fois */
    function mbtilesFile(tiles, meta = {}) {
        const db = S()?.sqliteDb; if (!db) throw new Error(T('Le module des fichiers SQLite n’est pas chargé.'));
        const ids = new Map(), images = [], map = [];
        const key = b => { let h = 2166136261; for (let i = 0; i < b.length; i += Math.max(1, b.length >> 12)) h = Math.imul(h ^ b[i], 16777619); return `${b.length}:${h >>> 0}`; };
        const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
        tiles.forEach(t => { const k = key(t.data); let list = ids.get(k); if (!list) ids.set(k, list = []); let id = list.find(x => same(images[x - 1], t.data)); if (!id) { images.push(t.data); id = images.length; list.push(id); }
            map.push([t.z, t.x, 2 ** t.z - 1 - t.y, id]); });
        map.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
        const md = Object.entries({format: 'png', type: 'baselayer', version: '1.1', scheme: 'tms', ...meta}).filter(([, v]) => v != null && v !== '').map(([k, v]) => [String(k), String(v)]);
        return db([
            {name: 'metadata', sql: 'CREATE TABLE metadata (name text, value text)', rows: md.map((r, i) => [i + 1, r])},
            {name: 'map', sql: 'CREATE TABLE map (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_id INTEGER)', rows: map.map((r, i) => [i + 1, r])},
            {name: 'images', sql: 'CREATE TABLE images (tile_id INTEGER PRIMARY KEY, tile_data BLOB)', rows: images.map((b, i) => [i + 1, [null, b]])},
            {name: 'tiles', view: true, sql: 'CREATE VIEW tiles AS SELECT map.zoom_level AS zoom_level, map.tile_column AS tile_column, map.tile_row AS tile_row, images.tile_data AS tile_data FROM map JOIN images ON images.tile_id = map.tile_id'},
        ]);
    }
    const WKT84 = 'GEOGCS["WGS 84",DATUM["WGS_1984",SPHEROID["WGS 84",6378137,298.257223563,AUTHORITY["EPSG","7030"]],AUTHORITY["EPSG","6326"]],PRIMEM["Greenwich",0],UNIT["degree",0.0174532925199433],AUTHORITY["EPSG","4326"]]';
    /**
     * 📄 un PDF géolocalisé (ISO 32000-2, 12.9 « Geospatial features ») : une page, l'image de la carte, et sa fenêtre géographique
     * /VP [<< /Type /Viewport /BBox /Measure << /Subtype /GEO /GPTS (lat, lon des 4 coins) /LPTS /GCS (WKT) >> >>] — PDFLib : pdf-lib.
     */
    async function geoPdf(PDFLib, {image, kind = 'png', pw, ph, corners, title = ''}) {
        const {PDFDocument, PDFName, PDFString} = PDFLib, doc = await PDFDocument.create();
        doc.setTitle(String(title || 'Carte')); doc.setCreator('LCNDA'); doc.setProducer('LCNDA');
        const img = kind === 'jpeg' ? await doc.embedJpg(image) : await doc.embedPng(image), page = doc.addPage(); page.setSize(pw, ph);
        page.drawImage(img, {x: 0, y: 0, width: pw, height: ph});
        const ctx = doc.context, g = q => [r7(q[1]), r7(q[0])]; // GPTS : latitude, longitude
        const gcs = ctx.obj({Type: 'GEOGCS', EPSG: 4326, WKT: PDFString.of(WKT84)});
        const measure = ctx.obj({Type: 'Measure', Subtype: 'GEO', Bounds: [0, 0, 0, 1, 1, 1, 1, 0], GPTS: [...g(corners.bl), ...g(corners.tl), ...g(corners.tr), ...g(corners.br)], LPTS: [0, 0, 0, 1, 1, 1, 1, 0], GCS: gcs, PDU: ['M', 'SQM', 'DEG']});
        const vp = ctx.obj({Type: 'Viewport', BBox: [0, 0, pw, ph], Name: PDFString.of(String(title || 'Carte').slice(0, 120)), Measure: measure});
        page.node.set(PDFName.of('VP'), ctx.obj([vp]));
        return doc.save({useObjectStreams: false});
    }

    /* ═════════════ 🌍 Projections : « ortho@lon,lat » ; les fonds en tuiles seulement dans celle du web ═════════════ */
    const WEB = new Set(['auto', 'mercator', 'equirect', '']);
    // « …/sud » : ⬇ Sud en haut (la carte tournée d'un demi-tour, les textes restent droits)
    const parseProj = s => { const t = String(s || ''), south = /\/sud$/.test(t), u = t.replace(/\/sud$/, ''), m = /^([a-z0-9]+)@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/i.exec(u);
        return m ? {kind: m[1], lon: +m[2], lat: +m[3], south} : {kind: u || 'auto', south}; };
    const isWeb = spec => { const p = parseProj(spec?.view?.projection); return WEB.has(p.kind) && !p.south; };
    const isTiled = L => L?.type === 'source' && C()?.sources?.[L.source]?.kind === 'image';
    const hideTiles = (L, spec) => !isWeb(spec) && isTiled(L);
    /** le centre du globe (ou null) */
    const globeOf = spec => { const p = parseProj(spec?.view?.projection); if (p.kind !== 'ortho') return null; const b = spec.view.bbox || [0, 0, 0, 0]; return {lon: Number.isFinite(p.lon) ? p.lon : (b[0] + b[2]) / 2, lat: Number.isFinite(p.lat) ? p.lat : (b[1] + b[3]) / 2}; };
    const behind = (g0, lon, lat) => Math.sin(lat * RAD) * Math.sin(g0.lat * RAD) + Math.cos(lat * RAD) * Math.cos(g0.lat * RAD) * Math.cos((lon - g0.lon) * RAD) < 0;
    /** sur le globe : un point derrière l'horizon n'est pas dessiné ; une forme entièrement derrière non plus */
    function globeFilter(fc, L, ctx) {
        const g0 = globeOf(ctx?.spec); if (!g0 || !fc?.features?.length) return fc;
        const allBehind = c => (typeof c[0] === 'number' ? behind(g0, c[0], c[1]) : c.every(allBehind));
        const out = fc.features.filter(f => !f.geometry?.coordinates || !allBehind(f.geometry.coordinates));
        return out.length === fc.features.length ? fc : {...fc, features: out};
    }
    /** par-dessus la carte : la légende des calques en image (pentes, ombre, surface), le bord du globe, la note d'échelle, les fonds cachés */
    function overlayHook(spec, c) {
        const {W, H, pr, th, tool} = c; let out = '';
        const D = spec.deco || {}, ink = th.ink || '#222', bg = th.bg || '#fff', font = c.fontStack ? c.fontStack(th.font) : 'system-ui';
        const g0 = globeOf(spec);
        if (g0) { const q0 = pr.p(g0.lon, g0.lat), q1 = pr.p(g0.lon, Math.max(-89.9, Math.min(89.9, g0.lat + (g0.lat > 0 ? -89.9 : 89.9)))), r = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
            if (Number.isFinite(r) && r > 4) out += `<circle data-q3-globe="1" cx="${q0[0].toFixed(1)}" cy="${q0[1].toFixed(1)}" r="${r.toFixed(1)}" fill="none" stroke="${esc(ink)}" stroke-width="1.2" pointer-events="none"/>`; }
        if (D.visible !== false && D.legend?.show !== false) { let y = num(D.title?.show !== false && (spec.title || spec.subtitle) ? 86 : 26, 26);
            (spec.layers || []).filter(L => L.visible !== false && L.style?.q3legend?.rows?.length).forEach(L => { const lg = L.style.q3legend, rows = lg.rows.slice(0, 10), w = Math.max(90, ...[lg.title || '', ...rows.map(r => r[1])].map(s => String(s).length * 6.2 + 30)), h = 22 + rows.length * 15;
                out += `<g data-q3-legend="${esc(L.id)}" pointer-events="none" transform="translate(16 ${y})"><rect width="${w.toFixed(0)}" height="${h}" fill="${esc(bg)}" fill-opacity=".92" stroke="${esc(ink)}" stroke-width="1"/><text x="8" y="15" font-family="${esc(font)}" font-size="11" font-weight="700" fill="${esc(ink)}">${esc(lg.title || L.name || '')}</text>`
                    + rows.map((r, i) => `<rect x="8" y="${22 + i * 15}" width="16" height="11" fill="${esc(r[0])}" stroke="${esc(ink)}" stroke-width=".5"/><text x="30" y="${31 + i * 15}" font-family="${esc(font)}" font-size="10.5" fill="${esc(ink)}">${esc(r[1])}</text>`).join('') + '</g>';
                y += h + 8; }); }
        if (!isWeb(spec)) {
            if (D.visible !== false && D.scale?.show !== false) out += `<text data-q3-scalenote="1" x="${num(D.scale?.x, 24).toFixed(1)}" y="${(num(D.scale?.y, H - 34) + 30).toFixed(1)}" font-family="${esc(font)}" font-size="9" fill="${esc(ink)}" opacity=".8" pointer-events="none">${esc(T('échelle juste au centre de la carte'))}</text>`;
            const hid = (spec.layers || []).filter(L => L.visible !== false && isTiled(L));
            if (tool && hid.length) out += `<g data-q3-tilenote="1" pointer-events="none"><rect x="${(W / 2 - 230).toFixed(0)}" y="8" width="460" height="22" fill="${esc(bg)}" fill-opacity=".92" stroke="${esc(ink)}"/><text x="${W / 2}" y="23" text-anchor="middle" font-family="system-ui,sans-serif" font-size="11" fill="${esc(ink)}">${esc(T('Fond en tuiles caché : il ne suit que la projection du web ({n}).', {n: hid.map(L => L.name || '').filter(Boolean).join(', ') || hid.length}))}</text></g>`;
        }
        return out;
    }

    /* ═════════════════════════════ Les fenêtres ═════════════════════════════ */
    const toast = (m, k) => A().toast?.(m, k);
    const dlg = (title, body, o) => (O()?.dlg ? O().dlg(title, body, o) : null);
    const msg = (el, t, bad) => O()?.msg?.(el, t, bad);
    const RO = 'Mode consultation : rien ne peut être ajouté.';
    const roStop = tool => { if (tool?.ro || kiosk()) { toast(T(RO)); return true; } return false; };
    const layer = (type, o = {}) => ({id: `q3${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, type, name: '', visible: true, locked: false, opacity: 1, blend: 'normal', style: {}, ...o});
    const lname = L => L?.name || T(C()?.sources?.[L?.source]?.label || L?.type || '');
    const opts = (list, cur) => list.map(L => `<option value="${esc(L.id)}"${L.id === cur ? ' selected' : ''}>${esc(lname(L))}</option>`).join('');
    const pc = (plus, minus) => `<span class="q3-pc"><b>✓</b> ${esc(T(plus))} · <i>✗</i> ${esc(T(minus))}</span>`;
    const adv = inner => `<details class="q3-adv"><summary>${esc(T('⚙️ Réglages avancés ▸'))}</summary>${inner}</details>`;
    const dataLayers = tool => tool.spec().layers.filter(L => ['source', 'points', 'heat', 'hex'].includes(L.type));
    async function fcOf(tool, lid) { if (SU()?.fcOf) return SU().fcOf(tool, lid); let fc = tool.dataOf?.(lid); if (!fc) fc = await tool.load?.(lid).catch(() => null); return fc && Array.isArray(fc.features) ? fc : FC([]); }
    const viewBox = tool => { const s = tool.spec(), pr = C().project(s.view.bbox, s.view.width, s.view.height, s.view.projection), v = pr.view; return [Math.max(-180, Math.min(v[0], v[2])), Math.max(-85, Math.min(v[1], v[3])), Math.min(180, Math.max(v[0], v[2])), Math.min(85, Math.max(v[1], v[3]))]; };
    function addLayers(tool, add, label) {
        if (SU()?.addLayers) return SU().addLayers(tool, add, {label});
        const s = tool.spec(); s.layers.push(...add); tool.set(s);
        if (A().undoToast) A().undoToast(label, {undo: () => tool.el.querySelector('[data-cl-cmd="undo"]')?.click()}); else toast(label);
    }
    /** l'avancement et « ■ Arrêter » dans le pied d'une fenêtre ; tick(i, n) rend la main à la page toutes les 30 ms */
    function progress(D, label) {
        const foot = D.el.querySelector('.clo-foot'); let b = D.el.querySelector('[data-q3-stop]'), stopped = false;
        if (!b && foot) { b = document.createElement('button'); b.type = 'button'; b.className = 'cl-tb'; b.dataset.q3Stop = '1'; b.textContent = `■ ${T('Arrêter')}`; foot.insertBefore(b, foot.querySelector('[data-clo-x]')); }
        b.hidden = false; const onStop = () => { stopped = true; }; b.addEventListener('click', onStop);
        let t = Date.now();
        return {tick: async (i, n) => { if (stopped) throw stop(); if (Date.now() - t > 30) { msg(D.el, `${label} ${Math.min(99, Math.round(100 * i / Math.max(1, n)))} %`); await new Promise(r => setTimeout(r, 0)); t = Date.now(); if (stopped) throw stop(); } },
            done: () => { b.hidden = true; b.removeEventListener('click', onStop); }};
    }
    const imgHref = ras => { const cv = document.createElement('canvas'); cv.width = ras.w; cv.height = ras.h; cv.getContext('2d').putImageData(new ImageData(ras.rgba, ras.w, ras.h), 0, 0); return cv.toDataURL('image/png'); };
    const imageLayer = (name, ras, legend, o = {}) => layer('image', {name, opacity: .75, locked: true, style: {href: imgHref(ras), bbox: ras.bbox.map(r7), fit: 'fill', q3legend: legend, ...o.style}, ...o.layer});
    function preview(cv, ras) { if (!cv) return; const g = cv.getContext('2d'), t = document.createElement('canvas'); t.width = ras.w; t.height = ras.h; t.getContext('2d').putImageData(new ImageData(ras.rgba, ras.w, ras.h), 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false; const k = Math.min(cv.width / ras.w, cv.height / ras.h); g.drawImage(t, (cv.width - ras.w * k) / 2, (cv.height - ras.h * k) / 2, ras.w * k, ras.h * k); }
    const colorSlot = (key, val) => `<span class="q3-color" data-q3-color="${esc(key)}" data-val="${esc(val)}"></span>`;
    function mountColors(el) { el.querySelectorAll('[data-q3-color]').forEach(sl => { const U = UI(); if (!U.colorField) { sl.innerHTML = `<input type="hidden" name="${esc(sl.dataset.q3Color)}" value="${esc(sl.dataset.val)}">`; return; } const f = U.colorField({name: sl.dataset.q3Color, value: sl.dataset.val, compact: true}); sl.appendChild(f); }); }
    const fval = (el, name) => el.querySelector(`[name="${name}"]`)?.value ?? '';
    const zoneOf = fc => (fc?.features || []).map(f => { const polys = polysOf(f.geometry).map(cleanPoly).filter(Boolean); return polys.length ? {polys, box: bboxOf({coordinates: polys})} : null; }).filter(Boolean);

    /* ── ✂️ opérations ── */
    let pcP = null;
    function loadPC() {
        if (root.polygonClipping) return Promise.resolve(root.polygonClipping);
        if (!hasDoc()) return Promise.reject(new Error(T('Le module des opérations entre zones n’est pas chargé.')));
        return pcP || (pcP = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'assets/vendor/polygon-clipping/polygon-clipping.umd.min.js?v=1'; s.onload = () => (root.polygonClipping ? ok(root.polygonClipping) : ko(new Error(T('Le module des opérations entre zones n’est pas chargé.')))); s.onerror = () => { pcP = null; ko(new Error(T('Le module des opérations entre zones n’est pas chargé.'))); }; document.head.appendChild(s); }));
    }
    function openOps(tool) {
        if (roStop(tool)) return null;
        const all = dataLayers(tool); if (all.length < 2) { toast(T('Il faut au moins deux calques de données sur la carte.')); return null; }
        const ops = [['inter', '∩ Commun', 'ce qui est dans les deux, avec les champs des deux', 'le reste disparaît'], ['union', '∪ Réunir', 'une seule zone, sans les frontières intérieures', 'les champs ne sont pas gardés'],
            ['diff', '∖ Dans le premier, pas dans le second', 'retirer une zone d’une autre', 'l’ordre des calques compte'], ['xor', '⊕ L’un ou l’autre, pas les deux', 'ce qui a changé entre deux époques', 'beaucoup de petits morceaux']];
        const body = `<div class="clo-grid"><label>${esc(T('Premier calque'))}<select name="a">${opts(all, all[all.length - 2].id)}</select></label><label>${esc(T('Second calque (des zones)'))}<select name="b">${opts(all, all[all.length - 1].id)}</select></label></div>
            <fieldset class="q3-opts"><legend>${esc(T('Opération'))}</legend>${ops.map(([k, l, p, m], i) => `<label class="q3-opt"><input type="radio" name="op" value="${k}"${i ? '' : ' checked'}><b>${esc(T(l))}</b>${pc(p, m)}</label>`).join('')}</fieldset>
            <p class="cl-mini">${esc(T('Zones avec zones : surfaces en hectares. Points ou traits avec des zones : ce qui est dedans (∩) ou dehors (∖).'))}</p>
            ${adv(`<div class="clo-row"><span>${esc(T('Couleur du résultat'))}</span>${colorSlot('color', '#2f6bff')}</div>`)}`;
        const D = dlg(T('✂️ Opérations entre deux calques'), body, {wide: true, ok: T('Calculer et ajouter'), onOk: async el => {
            const a = fval(el, 'a'), b = fval(el, 'b'), op = el.querySelector('[name="op"]:checked')?.value || 'inter'; if (a === b) throw new Error(T('Choisis deux calques différents.'));
            const s = tool.spec(), LA = s.layers.find(L => L.id === a), LB = s.layers.find(L => L.id === b), P = progress(D, T('Calcul…'));
            try {
                const [fa, fb] = await Promise.all([fcOf(tool, a), fcOf(tool, b)]), PC = kindOf(fa).polys && kindOf(fb).polys ? await loadPC() : null;
                const r = await overlay(PC, op, fa, fb, {tick: P.tick});
                if (!r.n) throw new Error(T('Rien en commun : le résultat est vide.'));
                const [n1, n2] = r.swapped ? [lname(LB), lname(LA)] : [lname(LA), lname(LB)], col = fval(el, 'color') || '#2f6bff';
                const meta = {kind: r.kind === 'polys' ? 'polygons' : r.kind === 'lines' ? 'lines' : 'points', origin: 'q3-ops', fields: r.kind === 'polys' ? [{key: 'surface_ha', label: T('Surface (ha)'), type: 'number'}] : r.kind === 'lines' ? [{key: 'longueur_km', label: T('Longueur (km)'), type: 'number'}] : []};
                const L = layer(r.kind === 'pts' ? 'points' : 'source', {name: `${n1} ${OP_SIGN[op]} ${n2}`, source: null, data: r.fc, meta, style: r.kind === 'polys' ? {role: 'land', fill: col, fillOpacity: .55, stroke: '#111111', strokeWidth: 1} : r.kind === 'lines' ? {role: 'line', stroke: col, strokeWidth: 2.5} : {mode: 'points', color: col, size: 5}});
                const sum = r.kind === 'polys' ? T('{n} zone(s), {ha} ha au total', {n: r.n, ha: fr(r.ha, 2)}) : r.kind === 'lines' ? T('{n} trait(s), {km} km au total', {n: r.n, km: fr(r.km, 2)}) : T('{n} point(s)', {n: r.n});
                addLayers(tool, [L], `${OP_SIGN[op]} ${sum}${r.failed ? ' · ' + T('{n} morceau(x) impossibles à calculer, laissés de côté', {n: r.failed}) : ''}`);
                return true;
            } finally { P.done(); }
        }});
        if (D) mountColors(D.el);
        return D;
    }

    /* ── ⛰ ☀️ le relief commun aux deux outils ── */
    let reliefState = null, lastFile = null;
    async function installedRelief() {
        if (reliefState) return reliefState;
        try { const r = await A().api('cartes_outils', {op: 'relief', s: 46, w: 2, n: 46.05, e: 2.05, size: 16}); reliefState = {installed: !!r?.installed}; } catch (_) { reliefState = {installed: false}; }
        return reliefState;
    }
    const reliefBlock = () => `<fieldset class="q3-rel" data-q3-rel><legend>${esc(T('Le relief'))}</legend>
        <label class="q3-opt"><input type="radio" name="rel" value="app" data-q3-relapp disabled><b>${esc(T('Le relief installé dans l’app'))}</b>${pc('rien à chercher', 'précision moyenne (environ 100 m)')}<small class="cl-mini" data-q3-relwhy>${esc(T('Je regarde s’il est installé…'))}</small></label>
        <label class="q3-opt"><input type="radio" name="rel" value="file"><b>${esc(T('Un fichier d’altitude (.asc ou GeoTIFF)'))}</b>${pc('précis, jusqu’au mètre', 'à télécharger d’abord')}</label>
        <div class="clo-row"><label class="cl-tb clo-pick">⤒ ${esc(T('Choisir le fichier d’altitude…'))}<input type="file" data-q3-rfile accept=".asc,.txt,.tif,.tiff"></label><span class="cl-mini" data-q3-rname>${lastFile ? esc(T('Déjà lu : {n}', {n: lastFile.name})) : ''}</span></div></fieldset>`;
    function wireRelief(el, onChange) {
        let file = null;
        installedRelief().then(st => { const r = el.querySelector('[data-q3-relapp]'), why = el.querySelector('[data-q3-relwhy]'); if (!r) return; r.disabled = !st.installed;
            why.textContent = st.installed ? '' : T('Pas installé : Météo d’autrefois → installer le relief, ou choisis un fichier.');
            const cur = el.querySelector('[name="rel"]:checked'); if (!cur) { const pick = st.installed ? r : el.querySelector('[name="rel"][value="file"]'); pick.checked = true; } onChange(); });
        el.querySelector('[data-q3-rfile]').addEventListener('change', e => { file = e.target.files?.[0] || null; el.querySelector('[data-q3-rname]').textContent = file ? file.name : ''; if (file) { el.querySelector('[name="rel"][value="file"]').checked = true; } onChange(); });
        el.querySelectorAll('[name="rel"]').forEach(x => x.addEventListener('change', onChange));
        return () => file;
    }
    /** la grille R pour le cadre bbox : le relief de l'app (≤ 200 nœuds de côté) ou le fichier choisi (lu une fois) */
    async function reliefFor(el, bbox, getFile, size = 220) {
        const src = el.querySelector('[name="rel"]:checked')?.value;
        if (src === 'app') {
            const r = await A().api('cartes_outils', {op: 'relief', s: bbox[1].toFixed(4), w: bbox[0].toFixed(4), n: bbox[3].toFixed(4), e: bbox[2].toFixed(4), size: Math.min(200, size)});
            if (!r?.installed || !r.rows || !r.covered) throw new Error(T('Pas de relief pour cet endroit dans l’app : choisis un fichier d’altitude.'));
            return {rows: r.rows, cols: r.cols, z: r.z, s: r.s, w: r.w, n: r.n, e: r.e, covered: r.covered};
        }
        const f = getFile();
        if (f && (!lastFile || lastFile.file !== f)) { if (f.size > 150 * 1048576) throw new Error(T('Fichier trop gros ({n} Mo au plus).', {n: 150})); const buf = new Uint8Array(await f.arrayBuffer()), tif = (buf[0] === 0x49 && buf[1] === 0x49) || (buf[0] === 0x4d && buf[1] === 0x4d);
            const g = tif ? await S().parseGeoTIFF(buf) : S().parseASC(new TextDecoder().decode(buf)); lastFile = {file: f, name: f.name, g: {...S().downsample(g, 900), crs: g.crs}}; }
        if (!lastFile) throw new Error(T('Choisis d’abord le fichier d’altitude.'));
        const R = gridToR(lastFile.g, bbox, size); if (!R || !(R.covered > .02)) throw new Error(T('Le fichier d’altitude ne couvre pas la vue : déplace la carte dessus.'));
        return R;
    }

    /* ── ⛰ pentes et orientation ── */
    const slopeLegend = () => ({title: T('Pente'), rows: SLOPE_CLASSES.map(k => [k[1], T(k[2])])});
    const aspectLegend = () => ({title: T('Orientation du versant'), rows: [...ASPECTS.map(k => [k[1], T(k[0])]), [FLAT, T('Plat')]]});
    function openSlope(tool) {
        if (roStop(tool)) return null;
        const body = `${reliefBlock()}<fieldset class="q3-opts"><legend>${esc(T('Ce qu’on montre'))}</legend>
            <label class="q3-opt"><input type="radio" name="what" value="slope" checked><b>${esc(T('Pentes (%)'))}</b>${pc('voir où c’est raide', 'ne dit pas vers où')}</label>
            <label class="q3-opt"><input type="radio" name="what" value="aspect"><b>${esc(T('Orientation (vers où regarde le versant)'))}</b>${pc('voir les versants au sud', 'les endroits plats sont gris')}</label>
            <label class="q3-opt"><input type="radio" name="what" value="both"><b>${esc(T('Les deux (deux calques)'))}</b>${pc('comparer', 'deux calques à régler')}</label></fieldset>
            <canvas class="q3-prev" data-q3-prev width="330" height="170" aria-label="${esc(T('Aperçu'))}"></canvas>
            ${adv(`<div class="clo-grid"><label>${esc(T('Finesse'))}<select name="size"><option value="140">${esc(T('Rapide'))}</option><option value="220" selected>${esc(T('Normale'))}</option><option value="320">${esc(T('Fine (plus long)'))}</option></select></label><label>${esc(T('Opacité'))}<input type="number" name="op" min="0.2" max="1" step="0.05" value="0.75"></label></div>`)}`;
        let R = null, seq = 0;
        const D = dlg(T('⛰ Pentes et orientation des versants'), body, {wide: true, ok: T('Ajouter à la carte'), onOk: async el => {
            R = await reliefFor(el, viewBox(tool), getFile, num(fval(el, 'size'), 220));
            const sa = slopeAspect(R), what = el.querySelector('[name="what"]:checked')?.value || 'slope', o = clamp(fval(el, 'op'), .2, 1), add = [];
            if (what !== 'aspect') add.push(imageLayer(T('Pentes (%)'), slopeRaster(R, sa), slopeLegend(), {layer: {opacity: o}}));
            if (what !== 'slope') add.push(imageLayer(T('Orientation des versants'), aspectRaster(R, sa), aspectLegend(), {layer: {opacity: o}}));
            addLayers(tool, add, T('⛰ Relief de {a} à {b} m : {n} calque(s) ajouté(s)', {a: Math.round(zRange(R)[0]), b: Math.round(zRange(R)[1]), n: add.length}));
            return true;
        }});
        if (!D) return null;
        const draw = async () => { const k = ++seq; try { msg(D.el, T('Lecture du relief…')); const RR = await reliefFor(D.el, viewBox(tool), getFile, 140); if (k !== seq) return; const sa = slopeAspect(RR), w = D.el.querySelector('[name="what"]:checked')?.value; preview(D.el.querySelector('[data-q3-prev]'), w === 'aspect' ? aspectRaster(RR, sa) : slopeRaster(RR, sa)); msg(D.el, ''); } catch (e) { if (k === seq) msg(D.el, e.message, true); } };
        const getFile = wireRelief(D.el, draw);
        D.el.querySelectorAll('[name="what"]').forEach(x => x.addEventListener('change', draw));
        return D;
    }

    /* ── ☀️ ensoleillement ── */
    function openSun(tool) {
        if (roStop(tool)) return null;
        const y0 = new Date().getFullYear(), days = [['12-21', '21 décembre'], ['03-21', '21 mars'], ['06-21', '21 juin'], ['09-21', '21 septembre']];
        const body = `${reliefBlock()}
            <div class="clo-grid"><label>${esc(T('Le jour'))}<select name="day">${days.map(([v, l], i) => `<option value="${y0}-${v}"${i === 2 ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}<option value="other">${esc(T('Une autre date…'))}</option></select></label>
              <label data-q3-other hidden>${esc(T('Date'))}<input type="date" name="date" value="${y0}-06-21"></label>
              <label>${esc(T('L’heure'))} <b data-q3-hour>10 h 00</b><input type="range" name="hour" min="0" max="24" step="0.25" value="10" aria-label="${esc(T('L’heure'))}"></label></div>
            <fieldset class="q3-opts"><legend>${esc(T('Ce qu’on calcule'))}</legend>
              <label class="q3-opt"><input type="radio" name="what" value="map" checked><b>${esc(T('L’ombre sur toute la carte à cette heure'))}</b>${pc('voir les versants dans l’ombre', 'une heure à la fois')}</label>
              <label class="q3-opt"><input type="radio" name="what" value="point"><b>${esc(T('Les heures de soleil ce jour-là, en un point'))}</b>${pc('la maison était-elle à l’ombre l’hiver ?', 'un seul endroit')}</label>
              <div class="clo-row"><input type="text" name="place" list="q3-places" autocomplete="off" placeholder="${esc(T('Un lieu, « centre » ou « 45,83, 1,26 »'))}" aria-label="${esc(T('Le point'))}"><datalist id="q3-places"></datalist></div></fieldset>
            <canvas class="q3-prev" data-q3-prev width="330" height="170" aria-label="${esc(T('Aperçu'))}"></canvas>
            <div class="clo-row"><button type="button" class="cl-tb" data-q3-play aria-pressed="false">▶ ${esc(T('La journée'))}</button><span class="cl-mini" data-q3-sunres aria-live="polite"></span></div>
            ${adv(`<div class="clo-grid"><label>${esc(T('L’heure est'))}<select name="mode"><option value="solaire">${esc(T('l’heure solaire (midi : Soleil au plus haut)'))}</option><option value="france">${esc(T('l’heure de France d’aujourd’hui (été + 2, hiver + 1)'))}</option><option value="utc">${esc(T('l’heure UTC'))}</option></select></label>
              <label>${esc(T('Finesse'))}<select name="size"><option value="140">${esc(T('Rapide'))}</option><option value="200" selected>${esc(T('Normale'))}</option><option value="300">${esc(T('Fine (plus long)'))}</option></select></label></div>
              <p class="q3-pc"><b>✓</b> ${esc(T('heure solaire : juste pour toutes les époques'))} · <i>✗</i> ${esc(T('pas celle des horloges'))}</p>`)}`;
        let playing = null, seq = 0, Rp = null, RpKey = '';
        const dateOf = el => { const v = fval(el, 'day') === 'other' ? fval(el, 'date') : fval(el, 'day'); const m = /^(\d{1,4})-(\d{2})-(\d{2})$/.exec(v || ''); if (!m) throw new Error(T('Date illisible.')); return [+m[1], +m[2], +m[3]]; };
        const centreOf = R => [(R.w + R.e) / 2, (R.s + R.n) / 2];
        const sunAt = (el, R) => { const [y, mo, d] = dateOf(el), [lon, lat] = centreOf(R), ms = utcOf(y, mo, d, num(fval(el, 'hour'), 10), fval(el, 'mode') || 'solaire', lon); return sunPosition(ms, lat, lon); };
        const placeOf = async el => { const t = fval(el, 'place').trim(); if (O()?.resolvePlace) return O().resolvePlace(t || 'centre', tool.spec()); const b = viewBox(tool); return {name: T('le centre de la carte'), lon: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2}; };
        const pointText = r => (r.minutes ? T('☀️ {h} de soleil ce jour-là (Soleil levé {s} : de {a} à {b})', {h: hm(r.minutes / 60).replace(' 00', ''), s: hm(r.sky / 60), a: hm(r.rise), b: hm(r.set)}) + (r.intervals.length ? ' · ' + T('au soleil : {l}', {l: r.intervals.map(([a, b]) => `${hm(a)}–${hm(b)}`).join(', ')}) : '') : T('Pas de soleil ce jour-là à cet endroit (relief compris).'));
        const D = dlg(T('☀️ Ensoleillement et ombre du relief'), body, {wide: true, ok: T('Ajouter à la carte'), onOk: async el => {
            playing = null; const what = el.querySelector('[name="what"]:checked')?.value, [y, mo, d] = dateOf(el), mode = fval(el, 'mode') || 'solaire';
            const R = await reliefFor(el, viewBox(tool), getFile, num(fval(el, 'size'), 200)), P = progress(D, T('Calcul de l’ombre…'));
            try {
                if (what === 'point') { const pl = await placeOf(el), r = sunHours(R, pl.lon, pl.lat, y, mo, d, {mode}), txt = pointText(r);
                    el.querySelector('[data-q3-sunres]').textContent = txt;
                    addLayers(tool, [layer('points', {name: T('Soleil le {d} — {p}', {d: `${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`, p: pl.name}), source: null, data: FC([feat({type: 'Point', coordinates: [pl.lon, pl.lat]}, {name: `${pl.name} : ${hm(r.minutes / 60)}`, heures_soleil: r2(r.minutes / 60), altitude: Math.round(r.z)})]), meta: {kind: 'points', origin: 'q3-sun', fields: [{key: 'heures_soleil', label: T('Heures de soleil'), type: 'number'}]}, style: {mode: 'points', color: '#f2a900', size: 7, labels: true}})], txt);
                    return true; }
                const sun = sunAt(el, R), sh = await shadowMap(R, sun, {tick: P.tick}), hr = hm(num(fval(el, 'hour'), 10));
                addLayers(tool, [imageLayer(T('Ombre du relief — {d} à {h}', {d: `${String(d).padStart(2, '0')}/${String(mo).padStart(2, '0')}/${y}`, h: hr}), shadeRaster(R, sh), {title: T('Soleil à {h} (hauteur {e}°)', {h: hr, e: Math.round(sun.elevation)}), rows: SHADE.map(k => [k[0], T(k[1])])}, {layer: {opacity: .8, blend: 'multiply'}})], T('☀️ Ombre ajoutée : Soleil à {e}° au-dessus de l’horizon, venant du {a}', {e: Math.round(sun.elevation), a: T(ASPECTS[aspectClass(sun.azimuth)][0]).toLowerCase()}));
                return true;
            } finally { P.done(); }
        }});
        if (!D) return null;
        const el = D.el;
        const draw = async () => { const k = ++seq; try { el.querySelector('[data-q3-hour]').textContent = hm(num(fval(el, 'hour'), 10)); const key = el.querySelector('[name="rel"]:checked')?.value + (lastFile?.name || '') + viewBox(tool).join();
            if (!Rp || RpKey !== key) { msg(el, T('Lecture du relief…')); Rp = await reliefFor(el, viewBox(tool), getFile, 110); RpKey = key; } if (k !== seq) return;
            const sun = sunAt(el, Rp), sh = await shadowMap(Rp, sun); if (k !== seq) return; preview(el.querySelector('[data-q3-prev]'), shadeRaster(Rp, sh));
            msg(el, sun.elevation > 0 ? T('Soleil à {e}° au-dessus de l’horizon, azimut {a}°', {e: Math.round(sun.elevation), a: Math.round(sun.azimuth)}) : T('Le Soleil est couché.')); } catch (e) { if (k === seq) msg(el, e.message, true); } };
        const getFile = wireRelief(el, () => { Rp = null; draw(); });
        el.querySelector('[name="day"]').addEventListener('change', () => { el.querySelector('[data-q3-other]').hidden = fval(el, 'day') !== 'other'; draw(); });
        ['hour', 'date', 'mode'].forEach(n => el.querySelector(`[name="${n}"]`).addEventListener('input', draw));
        el.querySelector('[data-q3-play]').addEventListener('click', e => { const b = e.currentTarget; if (playing) { playing = null; b.setAttribute('aria-pressed', 'false'); b.textContent = `▶ ${T('La journée')}`; return; }
            const me = playing = {}; b.setAttribute('aria-pressed', 'true'); b.textContent = `■ ${T('Arrêter')}`; const h = el.querySelector('[name="hour"]');
            (async () => { for (let v = 5; v <= 21 && playing === me && el.isConnected; v += .5) { h.value = String(v); await draw(); await new Promise(r => setTimeout(r, 120)); } if (playing === me) { playing = null; b.setAttribute('aria-pressed', 'false'); b.textContent = `▶ ${T('La journée')}`; } })(); });
        el.querySelector('[name="place"]').addEventListener('focus', () => { O()?.familyPlaces?.().then(list => { const d = el.querySelector('#q3-places'); if (d && !d.children.length) d.innerHTML = list.slice(0, 2000).map(p => `<option value="${esc(p.name)}">`).join(''); }).catch(() => {}); }, {once: true});
        return D;
    }

    /* ── 🌡 surface à partir de points ── */
    function openIdw(tool) {
        if (roStop(tool)) return null;
        const all = dataLayers(tool), pts = all; if (!all.length) { toast(T('Aucun calque de points sur la carte.')); return null; }
        const zones = all.filter(L => L.type === 'source');
        const body = `<div class="clo-grid"><label>${esc(T('Les points'))}<select name="a">${opts(pts, (pts.find(L => L.type === 'points') || pts[pts.length - 1]).id)}</select></label><label>${esc(T('Le nombre à étendre'))}<select name="field" data-q3-field></select></label></div>
            <fieldset class="q3-opts"><legend>${esc(T('Méthode'))}</legend>
              <label class="q3-opt"><input type="radio" name="m" value="idw2" checked><b>${esc(T('Doux (moyenne pondérée)'))}</b>${pc('une carte continue partout', 'arrondit les extrêmes')}</label>
              <label class="q3-opt"><input type="radio" name="m" value="idw4"><b>${esc(T('Net (le point le plus proche compte plus)'))}</b>${pc('respecte chaque relevé', 'des taches autour des points')}</label>
              <label class="q3-opt"><input type="radio" name="m" value="tin"><b>${esc(T('Triangulation (en ligne droite entre les points)'))}</b>${pc('simple à expliquer', 'rien hors de l’enveloppe des points')}</label></fieldset>
            <p class="cl-mini">${esc(T('Une estimation entre les points : elle ne remplace pas un relevé.'))}</p>
            ${adv(`<div class="clo-grid"><label>${esc(T('Puissance (1 à 6)'))}<input type="number" name="pow" min="1" max="6" step="0.5" placeholder="${esc(T('auto'))}"></label>
              <label>${esc(T('Découper à la zone'))}<select name="zone"><option value="">${esc(T('la vue de la carte'))}</option>${opts(zones, '')}</select></label>
              <label>${esc(T('Couleurs'))}<select name="cls"><option value="0">${esc(T('Dégradé continu'))}</option><option value="5" selected>${esc(T('5 classes'))}</option><option value="7">${esc(T('7 classes'))}</option></select></label>
              <label>${esc(T('Finesse'))}<select name="size"><option value="120">${esc(T('Rapide'))}</option><option value="220" selected>${esc(T('Normale'))}</option><option value="340">${esc(T('Fine (plus long)'))}</option></select></label></div>
              <div class="clo-row"><span>${esc(T('Du plus bas'))}</span>${colorSlot('c0', '#2f6bff')}<span>${esc(T('au plus haut'))}</span>${colorSlot('c1', '#d7301f')}</div>`)}`;
        const D = dlg(T('🌡 Surface à partir de points chiffrés'), body, {wide: true, ok: T('Calculer et ajouter'), onOk: async el => {
            const s = tool.spec(), LA = s.layers.find(L => L.id === fval(el, 'a')), field = fval(el, 'field'); if (!field) throw new Error(T('Ce calque n’a pas de colonne chiffrée.'));
            const P0 = pointsOf(await fcOf(tool, LA.id), field); if (!P0.length) throw new Error(T('Aucun point avec un nombre dans « {c} ».', {c: field})); if (P0.length > 5000) throw new Error(T('Trop de points ({n}, au plus {m}).', {n: fr(P0.length), m: '5 000'}));
            const m = el.querySelector('[name="m"]:checked')?.value || 'idw2', zid = fval(el, 'zone'), zone = zid ? zoneOf(await fcOf(tool, zid)) : null;
            let bbox = viewBox(tool); if (zone?.length) { const zb = zone.reduce((b, z) => [Math.min(b[0], z.box[0]), Math.min(b[1], z.box[1]), Math.max(b[2], z.box[2]), Math.max(b[3], z.box[3])], [Infinity, Infinity, -Infinity, -Infinity]); bbox = zb; }
            const size = num(fval(el, 'size'), 220), kx = Math.cos((bbox[1] + bbox[3]) / 2 * RAD), wide = (bbox[2] - bbox[0]) * kx >= bbox[3] - bbox[1];
            const cols = wide ? size : Math.max(8, Math.round(size * (bbox[2] - bbox[0]) * kx / (bbox[3] - bbox[1]))), rows = wide ? Math.max(8, Math.round(size * (bbox[3] - bbox[1]) / ((bbox[2] - bbox[0]) * kx))) : size;
            const P = progress(D, T('Calcul…'));
            try {
                const pw = num(fval(el, 'pow'), m === 'idw4' ? 4 : 2), grid = await interpolateGrid(P0, {bbox, cols, rows, method: m === 'tin' ? 'tin' : 'idw', power: pw, zone: zone?.length ? zone : null, tick: P.tick});
                const vals = [...grid].filter(Number.isFinite); if (!vals.length) throw new Error(T('Rien à dessiner dans ce cadre.'));
                const lo = Math.min(...P0.map(p => p.v)), hi = Math.max(...P0.map(p => p.v)), c0 = fval(el, 'c0') || '#2f6bff', c1 = fval(el, 'c1') || '#d7301f', ncl = num(fval(el, 'cls'), 5), br = ncl ? classBreaks(vals, ncl) : [];
                const colOf = v => { if (br.length) { let k = br.findIndex(b => v <= b); if (k < 0) k = br.length - 1; return mix(c0, c1, br.length > 1 ? k / (br.length - 1) : 1); } return mix(c0, c1, hi > lo ? (v - lo) / (hi - lo) : 1); };
                const ras = {rgba: new Uint8ClampedArray(cols * rows * 4), w: cols, h: rows, bbox}; grid.forEach((v, i) => { if (Number.isFinite(v)) ras.rgba.set([...hexRgb(colOf(v)), 255], i * 4); });
                const f2 = v => fr(v, Math.abs(hi - lo) < 10 ? 2 : 0), rowsL = br.length ? br.map((b, i) => [mix(c0, c1, br.length > 1 ? i / (br.length - 1) : 1), i ? T('{a} à {b}', {a: f2(br[i - 1]), b: f2(b)}) : T('jusqu’à {b}', {b: f2(b)})]) : [[c0, f2(lo)], [mix(c0, c1, .5), f2((lo + hi) / 2)], [c1, f2(hi)]];
                const nm = `${field} — ${m === 'tin' ? T('triangulation') : T('moyenne pondérée (puissance {p})', {p: pw})}`;
                addLayers(tool, [imageLayer(nm, ras, {title: field, rows: rowsL}, {layer: {opacity: .7}})], T('🌡 Surface de {n} points ajoutée (de {a} à {b})', {n: P0.length, a: f2(lo), b: f2(hi)}));
                return true;
            } finally { P.done(); }
        }});
        if (!D) return null;
        const fill = async () => { const sel = D.el.querySelector('[data-q3-field]'); sel.innerHTML = ''; const fs = numericFields(await fcOf(tool, fval(D.el, 'a'))); sel.innerHTML = fs.length ? fs.map(k => `<option value="${esc(k)}">${esc(k)}</option>`).join('') : `<option value="">${esc(T('(aucune colonne chiffrée)'))}</option>`; };
        D.el.querySelector('[name="a"]').addEventListener('change', fill); fill(); mountColors(D.el);
        return D;
    }

    /* ── 🌍 projection ── */
    const PROJS = [['auto', 'Projection du web (comme avant)', 'les fonds en ligne s’affichent', 'les surfaces grossissent vers le nord'], ['lambert93', 'Lambert-93 (France officielle)', 'la carte de France officielle', 'faite pour la France seulement'],
        ['laea', 'Surfaces justes (Europe)', 'des surfaces comparables', 'les formes s’étirent sur les bords'], ['equalearth', 'Surfaces justes (monde entier)', 'un planisphère honnête', 'les pays du bord penchent'], ['ortho', 'Globe vu de l’espace', 'beau pour situer un pays', 'on ne voit qu’une moitié de la Terre']];
    /** ✨ les projections surprenantes (celles des cartes des diagrammes, chargées à la demande) : [clé, nom, ✓, ✗] */
    const surprenantes = () => { const G = ext.diagramCartes; if (!G?.PROJS || !G.D3P) return [];
        return G.PROJS.filter(x => G.D3P.has(x[0])).map(x => { const m = /^✓\s*(.*?)\s*·\s*✗\s*(.*)$/.exec(String(x[3] || '')); return [x[0], x[1], m ? m[1] : '', m ? m[2] : '', x[2]]; }); };
    const allProjs = () => PROJS.concat(surprenantes());
    /** celles qui se posent sur un lieu (le centre se choisit ici) : le globe, ✨ le village à la loupe, la vue de satellite, la loxodromique */
    const CENTRED = new Set(['ortho', 'village', 'satellite', 'loximuthal', 'planet', 'ribbon', 'twopoint', 'retro', 'trimetric', 'twopointaz', 'airy', 'complexlog', 'roussilhe', 'geostat', 'schoolconic', 'imw']);
    function openProj(tool) {
        if (roStop(tool)) return null;
        const s0 = tool.spec(), cur = parseProj(s0.view.projection), curK = WEB.has(cur.kind) ? 'auto' : cur.kind, sur = surprenantes();
        const radio = ([k, l, p, m]) => `<label class="q3-opt" data-q3-pjk="${esc(k)}"><input type="radio" name="pj" value="${k}"${k === curK ? ' checked' : ''}><b>${esc(T(l))}</b>${pc(p, m)}<small class="cl-mini" data-q3-pjold hidden></small></label>`;
        const body = `${ext.diagramCartes?.projFind ? `<label class="q3-pjfind">${esc(T('Chercher une projection, même par son ancien nom'))}<input type="search" data-q3-pjfind maxlength="60" autocomplete="off" placeholder="${esc(T('🔤 Chercher, même par un ancien nom : Sanson-Flamsteed, carte plate…'))}"></label>
            <p class="cl-mini" data-q3-pjnone hidden role="status">${esc(T('Aucune projection de ce nom.'))}</p>` : ''}
            <fieldset class="q3-opts"><legend>${esc(T('Projection'))}</legend>${PROJS.map(radio).join('')}</fieldset>
            ${(ext.diagramCartes?.PROJ_GROUPS || ['✨ Surprenantes']).map((g, gi, all) => { const l = sur.filter(x => (all.length > 1 ? x[4] === gi : true)); return l.length ? `<fieldset class="q3-opts"><legend>${esc(T(g))}</legend>${l.map(radio).join('')}</fieldset>` : ''; }).join('')}
            <fieldset class="q3-opts"><legend>${esc(T('Orientation'))}</legend><label class="q3-opt"><input type="radio" name="pjs" value=""${cur.south ? '' : ' checked'}><b>${esc(T('⬆ Nord en haut'))}</b>${pc('la carte comme on a l’habitude de la lire', 'une habitude, pas une vérité : la Terre n’a pas de haut')}</label>
            <label class="q3-opt"><input type="radio" name="pjs" value="1"${cur.south ? ' checked' : ''}><b>${esc(T('⬇ Sud en haut'))}</b>${pc('un autre regard sur le monde, comme certaines cartes anciennes', 'déroutant au premier coup d’œil ; les textes restent droits')}</label></fieldset>
            <div class="clo-row" data-q3-ortho${CENTRED.has(curK) ? '' : ' hidden'}><label>${esc(T('Centre du globe'))} <input type="text" name="ctr" list="q3-places2" autocomplete="off" value="${CENTRED.has(cur.kind) && Number.isFinite(cur.lat) ? esc(`${cur.lat}, ${cur.lon}`) : ''}" placeholder="${esc(T('Un lieu, « centre » ou « 45,83, 1,26 »'))}"></label><datalist id="q3-places2"></datalist></div>
            <p class="cl-mini">${esc(T('Les fonds en ligne en tuiles ne suivent que la projection du web : ailleurs, ils sont cachés (les contours de l’app restent).'))}</p>`;
        const D = dlg(T('🌍 Le choix de la projection'), body, {ok: T('Appliquer'), onOk: async el => {
            const k = el.querySelector('[name="pj"]:checked')?.value || 'auto', south = el.querySelector('[name="pjs"]:checked')?.value === '1', s = tool.spec(), prev = s.view.q3prev || null;
            const G = ext.diagramCartes; if (G?.D3P?.has(k) && G.loadD3Proj && !G.d3Ready?.()) { try { await G.loadD3Proj(); } catch (_) { toast(T('Les projections surprenantes n’ont pas pu être chargées.')); return false; } }
            if (CENTRED.has(k)) { const t = fval(el, 'ctr').trim(), b = s.view.bbox; let c = {lon: (b[0] + b[2]) / 2, lat: (b[1] + b[3]) / 2};
                if (t && O()?.resolvePlace) c = await O().resolvePlace(t, s);
                if (!prev) s.view.q3prev = {bbox: s.view.bbox.slice(), lock: !!s.view.lock, projection: s.view.projection || 'auto'};
                s.view.projection = `${k}@${r2(Math.max(-180, Math.min(180, c.lon)))},${r2(Math.max(-89, Math.min(89, c.lat)))}`; s.view.bbox = [-180, -85, 180, 85]; s.view.lock = true;
            } else { if (prev) { s.view.bbox = prev.bbox; s.view.lock = prev.lock; delete s.view.q3prev; } s.view.projection = k; }
            if (south) s.view.projection += '/sud';
            tool.set(s);
            const L = allProjs().find(x => x[0] === k) || PROJS[0]; if (A().undoToast) A().undoToast(T('🌍 Projection : {p}', {p: T(L[1])}), {undo: () => tool.el.querySelector('[data-cl-cmd="undo"]')?.click()});
            return true;
        }});
        if (!D) return null;
        D.el.querySelectorAll('[name="pj"]').forEach(x => x.addEventListener('change', () => { D.el.querySelector('[data-q3-ortho]').hidden = !CENTRED.has(D.el.querySelector('[name="pj"]:checked')?.value); }));
        // 🔤 chercher par nom ou ancien nom (« Sanson-Flamsteed » → la sinusoïdale) : seules les projections trouvées restent visibles
        D.el.querySelector('[data-q3-pjfind]')?.addEventListener('input', e => {
            const q = String(e.target.value || '').slice(0, 60).trim(), G = ext.diagramCartes, fold = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
            const hits = q.length >= 2 && G?.projFind ? new Map(G.projFind(q, 200).map(h => [h[0], h[2]])) : null;
            D.el.querySelectorAll('[data-q3-pjk]').forEach(lb => { const k = lb.dataset.q3Pjk, own = !G?.D3P?.has(k) && fold(lb.textContent).includes(fold(q)), on = !hits || hits.has(k) || own, old = lb.querySelector('[data-q3-pjold]');
                lb.hidden = !on; if (old) { const al = hits?.get(k); old.hidden = !al; old.textContent = al ? T('ancien nom : {name}', {name: al}) : ''; } });
            D.el.querySelectorAll('.q3-opts').forEach(fs => { if (fs.querySelector('[data-q3-pjk]')) fs.hidden = ![...fs.querySelectorAll('[data-q3-pjk]')].some(lb => !lb.hidden); });
            const none = D.el.querySelector('[data-q3-pjnone]'); if (none) none.hidden = !hits || D.el.querySelectorAll('[data-q3-pjk]:not([hidden])').length > 0;
        });
        O()?.familyPlaces?.().then(list => { const d = D.el.querySelector('#q3-places2'); if (d) d.innerHTML = list.slice(0, 2000).map(p => `<option value="${esc(p.name)}">`).join(''); }).catch(() => {});
        return D;
    }

    /* ── ▦ grille ── */
    function openGrid(tool) {
        if (roStop(tool)) return null;
        const all = dataLayers(tool), zones = all.filter(L => L.type === 'source'), pts = all.filter(L => L.type !== 'source' || false);
        const body = `<fieldset class="q3-opts q3-row"><legend>${esc(T('Forme des cases'))}</legend>
              <label class="q3-opt"><input type="radio" name="shape" value="square" checked><b>${esc(T('▦ Carrés'))}</b>${pc('faciles à lire', 'les coins faussent un peu les voisins')}</label>
              <label class="q3-opt"><input type="radio" name="shape" value="hex"><b>${esc(T('⬡ Hexagones'))}</b>${pc('des voisins tous à même distance', 'moins habituel')}</label></fieldset>
            <div class="clo-grid"><label>${esc(T('Taille'))}<select name="km">${[1, 2, 5, 10, 20, 50].map(v => `<option value="${v}"${v === 5 ? ' selected' : ''}>${v} km</option>`).join('')}</select></label>
              <label>${esc(T('Sur'))}<select name="zone"><option value="">${esc(T('la vue de la carte'))}</option>${opts(zones, '')}</select></label>
              <label>${esc(T('Compter les points de'))}<select name="pts"><option value="">${esc(T('(ne pas compter)'))}</option>${opts(pts, '')}</select></label></div>
            <p class="cl-mini" data-q3-est aria-live="polite"></p>
            ${adv(`<div class="clo-grid"><label>${esc(T('Autre taille (km)'))}<input type="number" name="kmx" min="0.1" max="500" step="0.1" placeholder="${esc(T('auto'))}"></label></div>
              <label class="q3-opt"><input type="checkbox" name="clip"><b>${esc(T('Découper les cases au bord de la zone'))}</b>${pc('un bord net', 'des cases incomplètes, plus lent')}</label>`)}`;
        const kmOf = el => num(fval(el, 'kmx'), 0) > 0 ? num(fval(el, 'kmx'), 5) : num(fval(el, 'km'), 5);
        const D = dlg(T('▦ Une grille régulière en vrai calque'), body, {wide: true, ok: T('Calculer et ajouter'), onOk: async el => {
            const km = kmOf(el), shape = el.querySelector('[name="shape"]:checked')?.value || 'square', zid = fval(el, 'zone'), pid = fval(el, 'pts'), clip = !!el.querySelector('[name="clip"]')?.checked;
            const zone = zid ? zoneOf(await fcOf(tool, zid)) : null; if (zid && !zone.length) throw new Error(T('Ce calque n’a pas de zones.'));
            const bbox = zone ? zone.reduce((b, z) => [Math.min(b[0], z.box[0]), Math.min(b[1], z.box[1]), Math.max(b[2], z.box[2]), Math.max(b[3], z.box[3])], [Infinity, Infinity, -Infinity, -Infinity]) : viewBox(tool);
            const points = pid ? (await fcOf(tool, pid)).features.flatMap(f => ptsOf(f.geometry)).filter(c => Number.isFinite(+c[0]) && Number.isFinite(+c[1])) : null;
            const P = progress(D, T('Calcul…'));
            try {
                const r = await makeGrid({bbox, shape, km, zone, clip, PC: clip && zone ? await loadPC() : null, points, tick: P.tick}); if (!r.cells) throw new Error(T('Aucune case.'));
                const nmP = pid ? lname(tool.spec().layers.find(L => L.id === pid)) : '';
                const fields = [{key: 'id', label: T('Case'), type: 'text'}, {key: 'surface_ha', label: T('Surface (ha)'), type: 'number'}, ...(points ? [{key: 'n', label: T('Points'), type: 'number'}] : [])];
                const L = layer('source', {name: `${shape === 'hex' ? '⬡' : '▦'} ${T('Grille de {k} km', {k: fr(km, 1)})}${nmP ? ` — ${nmP}` : ''}`, source: null, data: r.fc, meta: {kind: 'polygons', origin: 'q3-grid', fields},
                    style: points ? {role: 'land', valueBy: 'n', ramp: 'bleus', fillOpacity: .75, strokeWidth: .4, stroke: '#555555'} : {role: 'none', strokeWidth: .6, stroke: '#2f6bff', fillOpacity: 0}});
                const tot = points ? r.fc.features.reduce((t, f) => t + f.properties.n, 0) : 0;
                addLayers(tool, [L], points ? T('▦ {n} cases ; {p} point(s) comptés', {n: fr(r.cells), p: fr(tot)}) : T('▦ {n} cases ajoutées', {n: fr(r.cells)}));
                return true;
            } finally { P.done(); }
        }});
        if (!D) return null;
        const est = () => { const km = kmOf(D.el), b = viewBox(tool), w = (b[2] - b[0]) * 111.32 * Math.cos((b[1] + b[3]) / 2 * RAD), h = (b[3] - b[1]) * 110.57, hex = D.el.querySelector('[name="shape"]:checked')?.value === 'hex', n = Math.round(w * h / (hex ? km * km * Math.sqrt(3) / 2 : km * km));
            D.el.querySelector('[data-q3-est]').textContent = fval(D.el, 'zone') ? T('Les cases qui touchent la zone choisie.') : n > 20000 ? T('Environ {n} cases sur la vue : trop (au plus {m}) ; prends des cases plus grandes.', {n: fr(n), m: fr(20000)}) : T('Environ {n} cases sur la vue.', {n: fr(n)}); };
        D.el.addEventListener('change', est); D.el.addEventListener('input', est); est();
        return D;
    }

    /* ── 📱 téléphone ── */
    let pdfP = null;
    function loadPdfLib() { if (root.PDFLib) return Promise.resolve(root.PDFLib); return pdfP || (pdfP = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'assets/vendor/pdf-lib/pdf-lib.min.js?v=1'; s.onload = () => ok(root.PDFLib); s.onerror = () => { pdfP = null; ko(new Error(T('Le module PDF (pdf-lib) est introuvable.'))); }; document.head.appendChild(s); })); }
    const save = (bytes, name, type) => { const a = document.createElement('a'), url = URL.createObjectURL(new Blob([bytes], {type})); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); };
    const fileName = (spec, ext2) => `${(A().safeExportFilename ? A().safeExportFilename(spec.title || 'carte', 'carte') : String(spec.title || 'carte').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'carte')}.${ext2}`;
    /** la Spec qui part : figée, sans les personnes vivantes ni les fiches confidentielles (heritage-carte-libre-export.js) */
    async function cleanSpec(spec) {
        const X = ext.carteLibreExport; if (!X?.prepare) throw new Error(T('Le module d’export n’est pas chargé : rien ne part.'));
        if (kiosk() || (X.canSend && !X.canSend())) throw new Error(T('Mode consultation : rien ne part de l’app.'));
        return X.prepare(spec, {hideLiving: true});
    }
    const blobBytes = async b => new Uint8Array(await b.arrayBuffer());
    async function buildGeoPdf(spec0, {scale = 2} = {}) {
        const P = await cleanSpec(spec0), s = P.spec, W = s.view.width, H = s.view.height;
        s.view.projection = 'equirect'; // une carte « plate » : la position GPS tombe juste partout sur la page
        const pr = C().project(s.view.bbox, W, H, 'equirect'), png = await blobBytes(await C().exportAs('png', s, {download: false, dpr: scale}));
        const corners = {bl: pr.inv(0, H), tl: pr.inv(0, 0), tr: pr.inv(W, 0), br: pr.inv(W, H)};
        return {bytes: await geoPdf(await loadPdfLib(), {image: png, kind: 'png', pw: W * .75, ph: H * .75, corners, title: s.title || T('Carte')}), removed: P.removed, corners};
    }
    async function buildMbtiles(spec0, {z0, z1, tick = null} = {}) {
        const P = await cleanSpec(spec0), s = P.spec, b = viewBox({spec: () => spec0}), tiles = [];
        s.deco.visible = false; s.deco.attribution = false; s.title = ''; s.subtitle = ''; s.layers.forEach(L => { if (isTiled(L)) L.visible = false; });
        const total = tilesCount(b, z0, z1); let done = 0;
        for (let z = z0; z <= z1; z++) { const r = tileRange(b, z);
            for (let my = r.y0; my <= r.y1; my += 4) for (let mx = r.x0; mx <= r.x1; mx += 4) { // des blocs de 4 × 4 tuiles dessinés d'un coup (moins de coupures)
                const nx = Math.min(4, r.x1 - mx + 1), ny = Math.min(4, r.y1 - my + 1), bb = [tileLon(mx, z), tileLat(my + ny, z), tileLon(mx + nx, z), tileLat(my, z)];
                const t = {...s, view: {...s.view, bbox: bb, width: Math.max(256, nx * 256), height: Math.max(256, ny * 256), projection: 'mercator'}};
                const img = await createImageBitmap(await C().exportAs('png', t, {download: false, dpr: 1})), cv = document.createElement('canvas'); cv.width = 256; cv.height = 256; const g = cv.getContext('2d');
                for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { g.clearRect(0, 0, 256, 256); g.drawImage(img, i * 256 * img.width / (nx * 256), j * 256 * img.height / (ny * 256), 256 * img.width / (nx * 256), 256 * img.height / (ny * 256), 0, 0, 256, 256);
                    tiles.push({z, x: mx + i, y: my + j, data: await blobBytes(await new Promise(res => cv.toBlob(res, 'image/png')))}); done++; }
                if (tick) await tick(done, total);
            } }
        const c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
        return {bytes: mbtilesFile(tiles, {name: s.title || spec0.title || T('Carte'), description: T('Carte à dessiner (LCNDA), sans personne vivante ni fiche confidentielle'), bounds: b.map(v => r7(v)).join(','), center: `${r7(c[0])},${r7(c[1])},${z0}`, minzoom: z0, maxzoom: z1, attribution: [...new Set(s.layers.filter(L => L.visible !== false).map(L => C().sources[L.source]?.attribution).filter(Boolean))].join(' · ')}), tiles: tiles.length, removed: P.removed};
    }
    function openPhone(tool, focus = '') {
        if (kiosk() || tool?.ro) { toast(T('Mode consultation : rien ne part de l’app.')); return null; }
        const spec = tool.spec(), z = Math.round(S()?.zoomOf ? S().zoomOf(spec) : 12), zs = Array.from({length: 19}, (_, i) => i);
        const body = `<section class="q3-fmt" data-q3-fmt="pdf"><h4>📄 ${esc(T('PDF géolocalisé'))}</h4><p class="cl-mini">${esc(T('S’ouvre dans les applis de carte libres : le point bleu montre où tu es sur ta carte.'))}</p>${pc('un seul fichier, simple', 'zoom limité à celui de l’export')}
              <div class="clo-row"><label>${esc(T('Netteté'))} <select name="scale"><option value="2" selected>${esc(T('Normale'))}</option><option value="3">${esc(T('Grande (fichier plus lourd)'))}</option></select></label><button type="button" class="cl-tb cl-pri" data-q3-go="pdf">📄 ${esc(T('Fabriquer le PDF'))}</button></div></section>
            <section class="q3-fmt" data-q3-fmt="mbt"><h4>🗺 ${esc(T('Carte hors ligne (MBTiles)'))}</h4><p class="cl-mini">${esc(T('Pour les applis de randonnée libres, plusieurs niveaux de zoom.'))}</p>${pc('on zoome librement sur place', 'fichier plus lourd, plus long à préparer')}
              <div class="clo-row"><label>${esc(T('Zoom de'))} <select name="z0">${zs.map(v => `<option${v === Math.max(1, z - 1) ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label>${esc(T('à'))} <select name="z1">${zs.map(v => `<option${v === Math.min(18, z + 2) ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
              <button type="button" class="cl-tb cl-pri" data-q3-go="mbt">🗺 ${esc(T('Fabriquer la carte hors ligne'))}</button></div><p class="cl-mini" data-q3-mest aria-live="polite"></p></section>
            <p class="cl-mini">${esc(T('Jamais de personne vivante ni confidentielle dans le fichier exporté.'))} ${esc(T('Les fonds en ligne en tuiles ne vont pas dans la carte hors ligne.'))}</p>`;
        const D = dlg(T('📱 Emporter sa carte sur le téléphone'), body, {wide: true});
        if (!D) return null;
        const el = D.el, MAXT = 3000;
        const est = () => { const z0 = num(fval(el, 'z0'), 0), z1 = num(fval(el, 'z1'), 0), n = z1 >= z0 ? tilesCount(viewBox(tool), z0, z1) : 0, b = el.querySelector('[data-q3-go="mbt"]');
            el.querySelector('[data-q3-mest]').textContent = z1 < z0 ? T('Le zoom de fin doit être après celui du début.') : n > MAXT ? T('{n} tuiles : trop (au plus {m}) ; enlève un niveau de zoom ou resserre la vue.', {n: fr(n), m: fr(MAXT)}) : T('≈ {n} tuiles, ≈ {mo} Mo, environ {s} s à préparer.', {n: fr(n), mo: fr(Math.max(.1, n * 22 / 1024), 1), s: fr(Math.max(1, Math.ceil(n / 25)))});
            b.disabled = z1 < z0 || n > MAXT || !n; };
        el.addEventListener('change', est); est();
        if (focus) el.querySelector(`[data-q3-fmt="${focus}"]`)?.classList.add('is-focus');
        el.addEventListener('click', async e => { const b = e.target.closest('[data-q3-go]'); if (!b || b.disabled) return; const all = el.querySelectorAll('[data-q3-go]'); all.forEach(x => { x.disabled = true; });
            const P = progress(D, T('Préparation…'));
            try {
                const s = tool.spec();
                if (b.dataset.q3Go === 'pdf') { msg(el, T('Préparation…')); const r = await buildGeoPdf(s, {scale: num(fval(el, 'scale'), 2)}); save(r.bytes, fileName(s, 'pdf'), 'application/pdf');
                    msg(el, T('📄 PDF géolocalisé prêt') + (r.removed ? ' · ' + T('{n} événement(s) de personnes vivantes ou confidentielles laissés de côté', {n: r.removed}) : '')); }
                else { const r = await buildMbtiles(s, {z0: num(fval(el, 'z0'), 10), z1: num(fval(el, 'z1'), 12), tick: P.tick}); save(r.bytes, fileName(s, 'mbtiles'), 'application/vnd.sqlite3');
                    msg(el, T('🗺 Carte hors ligne prête : {n} tuiles', {n: fr(r.tiles)}) + (r.removed ? ' · ' + T('{n} événement(s) de personnes vivantes ou confidentielles laissés de côté', {n: r.removed}) : '')); }
            } catch (err) { msg(el, err.message || String(err), true); } finally { P.done(); all.forEach(x => { x.disabled = false; }); est(); } });
        return D;
    }

    /* ═════════════ enregistrements ═════════════ */
    const TOOLS = [
        ['q3-ops', '✂️', 'Opérations entre deux calques…', 'commun, réunir, retirer, l’un ou l’autre ; surfaces en hectares', openOps],
        ['q3-slope', '⛰', 'Pentes et orientation des versants…', 'où c’est raide, vers où regarde le versant', openSlope],
        ['q3-sun', '☀️', 'Ensoleillement et ombre du relief…', 'un jour, une heure ; les heures de soleil en un point', openSun],
        ['q3-idw', '🌡', 'Surface à partir de points chiffrés…', 'une carte continue entre des relevés', openIdw],
        ['q3-proj', '🌍', 'Choix de la projection…', 'Lambert-93, surfaces justes, globe', openProj],
        ['q3-phone', '📱', 'Emporter sur le téléphone…', 'PDF géolocalisé ou carte hors ligne (MBTiles)', openPhone],
        ['q3-grid', '▦', 'Grille régulière en calque…', 'carrés ou hexagones de N km ; compter les points', openGrid],
    ];
    function install() {
        const CL = C(); if (!CL?.addHook || install.done) return !!install.done; install.done = true;
        CL.addHook('hide', hideTiles); CL.addHook('filter', globeFilter); CL.addHook('overlay', overlayHook);
        // ✨ une carte enregistrée avec une projection surprenante : on charge ses outils (d3) puis on redessine ; ⬇ Sud en haut : la rose des vents
        const needD3 = spec => { const G = ext.diagramCartes; return !!(G?.D3P?.has(parseProj(spec?.view?.projection).kind) && G.loadD3Proj && !G.d3Ready?.()); };
        CL.addHook('prepare', spec => (needD3(spec) ? ext.diagramCartes.loadD3Proj() : null));
        CL.addHook('draw', api => { const s = api?.spec?.(); if (needD3(s) && !api.__d3wait) { api.__d3wait = 1; ext.diagramCartes.loadD3Proj().then(() => { if (api.el?.isConnected) api.drawMap(); }).catch(() => {}); } });
        CL.addHook('overlay', (spec, {W, H}) => (parseProj(spec?.view?.projection).south && ext.diagramCartes?.compassRose ? ext.diagramCartes.compassRose(W, H) : ''));
        if (hasDoc()) {
            TOOLS.forEach(([k, icon, label, hint, fn]) => CL.registerTool(k, {label, icon, hint, run: (spec, {tool} = {}) => { if (tool) fn(tool); return null; }}));
            CL.registerExporter('q3-geopdf', {label: 'PDF géolocalisé (téléphone)…', icon: '📱', hint: 'le point bleu du GPS sur ta carte', run: (spec, o = {}) => { if (o.tool) openPhone(o.tool, 'pdf'); else toast(T('Ouvre la carte pour l’exporter.')); return null; }});
            CL.registerExporter('q3-mbtiles', {label: 'Carte hors ligne MBTiles (téléphone)…', icon: '🗺', hint: 'pour les applis de randonnée libres', run: (spec, o = {}) => { if (o.tool) openPhone(o.tool, 'mbt'); else toast(T('Ouvre la carte pour l’exporter.')); return null; }});
        }
        return true;
    }
    const api = {overlay, clipLine, cleanPoly, mergeProps, slopeAspect, SLOPE_CLASSES, ASPECTS, slopeClass, aspectClass, rasterOf, gridToR, zAtRC, rcOf, sunPosition, frOffset, utcOf, hourIn, horizonBlocked, shadowMap, sunHours,
        idwAt, delaunay, interpolateGrid, numericFields, pointsOf, classBreaks, laea, makeGrid, tileRange, tilesCount, tileBBox, mbtilesFile, geoPdf, WKT84, parseProj, isWeb, isTiled, hideTiles, globeFilter, overlayHook,
        loadPC, openOps, openSlope, openSun, openIdw, openProj, openGrid, openPhone, buildGeoPdf, buildMbtiles, TOOLS, install};
    ext.carteLibreQgis3 = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    if (!install() && typeof document !== 'undefined') { document.addEventListener('lcnda:carte-libre-ready', install, {once: true}); document.addEventListener('DOMContentLoaded', () => install()); }
})();
