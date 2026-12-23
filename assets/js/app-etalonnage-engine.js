/* LCNDA — 🎨 Étalonnage pro : les CALCULS, sans écran (aussi pour Node et les essais). Maquette : docs/design/etalonnage-pro.html.
 * L'écran : heritage-etalonnage-pro.js (chargé à la demande avec ce fichier : app-a-la-demande.js, groupe « etalonnage »).
 *   1 📊 forme d'onde et parade RVB · 2 🚦 fausses couleurs, zébrures, couleurs trop fortes pour une télé, part des tons chair
 *   4 🎯 correction d'une seule couleur (sélection teinte / saturation / luminosité, tolérance, bord adouci, tons chair protégés)
 *   5 〰️ courbes teinte → teinte, teinte → saturation, luminosité → saturation · 6 🧱 étapes nommées (ordre, marche / arrêt)
 *   7 📷 vidéos « LOG » : courbe générique (exposition, contraste) ou LUT .cube importée (lue par app-outils-v3a-engine.js)
 *   8 🎞️ couleurs passées : étirement couche par couche (centiles) + équilibre des gris · 9 🌫️ tirages anciens, grain selon la sensibilité
 *   11 💾 LUT .cube 33³ (tout ce qui ne dépend que de la couleur) · 12 🔬 calcul en virgule flottante, tramage avant les 8 bits.
 * Rien n'est envoyé sur Internet ; aucune LUT de fabricant n'est fournie (on importe la sienne).
 *   window.LCNDA_EXT.gradeEngine = module.exports = {...}
 */
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
    const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
    const r3 = v => Math.round(v * 1000) / 1000;
    const luma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b; // BT.709 (0…1 ou 0…255)

    /* ═════════ 1 📊 forme d'onde et parade ═════════ */
    /** RGBA → {cols, rows, y, r, g, b} : pour chaque colonne de l'image, combien de pixels à chaque niveau (0 en bas, rows − 1 en haut) */
    function scopeData(d, W, H, {cols = 192, rows = 128, step = 1} = {}) {
        const y = new Uint32Array(cols * rows), R = new Uint32Array(cols * rows), G = new Uint32Array(cols * rows), B = new Uint32Array(cols * rows), k = (rows - 1) / 255;
        for (let yy = 0; yy < H; yy += step) for (let x = 0; x < W; x += step) {
            const i = (yy * W + x) * 4; if (d[i + 3] < 8) continue; const c = Math.min(cols - 1, (x * cols / W) | 0) * rows;
            y[c + Math.round(luma(d[i], d[i + 1], d[i + 2]) * k)]++; R[c + Math.round(d[i] * k)]++; G[c + Math.round(d[i + 1] * k)]++; B[c + Math.round(d[i + 2] * k)]++;
        }
        return {cols, rows, y, r: R, g: G, b: B};
    }
    /** le niveau moyen (0…255) d'une colonne d'une forme d'onde */
    function columnMean(a, rows, c) { let s = 0, n = 0; for (let j = 0; j < rows; j++) { const v = a[c * rows + j]; s += v * j; n += v; } return n ? s / n * 255 / (rows - 1) : 0; }

    /* ═════════ 2 🚦 aides à l'exposition ═════════ */
    /** fausses couleurs : [jusqu'à (0…1 de luminosité), couleur] ; le gris garde la luminosité */
    const FALSE_COLORS = [[0.025, [110, 30, 160], 'Noir bouché'], [0.1, [30, 70, 255], 'Très sombre'], [0.2, [40, 170, 210], 'Ombres'], [0.38, null], [0.45, [60, 180, 70], 'Gris moyen'], [0.53, null],
        [0.63, [255, 140, 180], 'Tons chair'], [0.77, null], [0.84, [255, 225, 80], 'Clair'], [0.94, [255, 160, 30], 'Très clair'], [0.975, [255, 70, 30], 'Presque brûlé'], [1.01, [255, 0, 0], 'Brûlé']];
    function falseColorOf(y) { for (const [lim, c] of FALSE_COLORS) if (y < lim) return c; return [255, 0, 0]; }
    function falseColor(d) {
        for (let i = 0; i < d.length; i += 4) { const y = luma(d[i], d[i + 1], d[i + 2]) / 255, c = falseColorOf(y); if (c) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; } else { const v = Math.round(y * 255); d[i] = v; d[i + 1] = v; d[i + 2] = v; } }
        return d;
    }
    /** zébrures : rayures en biais là où la luminosité dépasse thr (0…1) ; rend la part de l'image concernée */
    function zebra(d, W, H, thr = 0.95, phase = 0) {
        let n = 0; const T = thr * 255;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (luma(d[i], d[i + 1], d[i + 2]) < T) continue; n++; if (((x + y + phase) >> 2) & 1) { d[i] = 0; d[i + 1] = 0; d[i + 2] = 0; } else { d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; } }
        return n / Math.max(1, W * H);
    }
    /** une couleur trop forte pour une télé : le signal composite (Y ± chroma) sort de −20 … 120 IRE */
    function illegal(r, g, b) { const y = 0.299 * r + 0.587 * g + 0.114 * b, u = 0.492 * (b - y), v = 0.877 * (r - y), c = Math.hypot(u, v); return y + c > 1.2 || y - c < -0.2; }
    /** marque (damier magenta et noir) les couleurs trop fortes ; rend leur part */
    function markIllegal(d, W, H, phase = 0) {
        let n = 0;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (!illegal(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255)) continue; n++; const on = (((x >> 2) + (y >> 2) + phase) & 1); d[i] = on ? 255 : 0; d[i + 1] = 0; d[i + 2] = on ? 255 : 0; }
        return n / Math.max(1, W * H);
    }
    /** la teinte des tons chair (degrés, sur la roue HSL) et la part des pixels colorés qui tombent près d'elle */
    const SKIN_HUE = 22;
    function skinShare(d, tol = 12) {
        let n = 0, s = 0; const o = [0, 0, 0];
        for (let i = 0; i < d.length; i += 16) { rgb2hsl(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255, o); if (o[1] < 0.12 || o[2] < 0.08 || o[2] > 0.95) continue; n++; if (hueDist(o[0], SKIN_HUE) <= tol) s++; }
        return n ? s / n : 0;
    }

    /* ═════════ couleurs : TSL (teinte 0…360, saturation et luminosité 0…1) ═════════ */
    function rgb2hsl(r, g, b, o) {
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn; let h = 0, s = 0;
        if (dd > 1e-9) { s = dd / (1 - Math.abs(2 * l - 1) || 1e-9); h = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h *= 60; if (h < 0) h += 360; }
        o[0] = h; o[1] = clamp(s, 0, 1); o[2] = l; return o;
    }
    function hsl2rgb(h, s, l, o) {
        const c = (1 - Math.abs(2 * l - 1)) * s, hh = ((h % 360) + 360) % 360 / 60, x = c * (1 - Math.abs(hh % 2 - 1)), m = l - c / 2; let r = 0, g = 0, b = 0;
        if (hh < 1) { r = c; g = x; } else if (hh < 2) { r = x; g = c; } else if (hh < 3) { g = c; b = x; } else if (hh < 4) { g = x; b = c; } else if (hh < 5) { r = x; b = c; } else { r = c; b = x; }
        o[0] = r + m; o[1] = g + m; o[2] = b + m; return o;
    }
    const hueDist = (a, b) => { const x = Math.abs(a - b) % 360; return x > 180 ? 360 - x : x; };
    const smooth = (e0, e1, x) => { if (e1 <= e0) return x < e0 ? 0 : 1; const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };

    /* ═════════ 4 🎯 une seule couleur : la sélection ═════════ */
    /** q = {h, s, l (la couleur visée), ht (tolérance de teinte, degrés), st, lt (0…1), soft (bord adouci 0…1), skin (tons chair protégés)} */
    function qualClean(q) {
        if (!isObj(q) || !q.on) return null;
        return {on: true, h: r3(((num(q.h, 210) % 360) + 360) % 360), s: r3(clamp(num(q.s, 0.5), 0, 1)), l: r3(clamp(num(q.l, 0.5), 0, 1)), ht: r3(clamp(num(q.ht, 25), 1, 180)), st: r3(clamp(num(q.st, 0.45), 0.01, 1)), lt: r3(clamp(num(q.lt, 0.45), 0.01, 1)), soft: r3(clamp(num(q.soft, 0.4), 0, 1)), skin: !!q.skin, inv: !!q.inv};
    }
    /** « peau » : teinte chaude, saturation et luminosité moyennes (0…1) */
    function skinness(h, s, l) { return (1 - smooth(14, 26, hueDist(h, SKIN_HUE))) * smooth(0.08, 0.18, s) * (1 - smooth(0.7, 0.9, s)) * smooth(0.12, 0.25, l) * (1 - smooth(0.85, 0.95, l)); }
    const HSL = [0, 0, 0];
    /** la sélection d'une couleur (0 … 1) */
    function matteOf(q, r, g, b) {
        const o = rgb2hsl(r, g, b, HSL), h = o[0], s = o[1], l = o[2], sf = q.soft;
        // une couleur presque grise n'a pas de teinte sûre : on lui demande seulement d'être assez près en saturation
        const mh = 1 - smooth(q.ht, q.ht + 4 + sf * 60, hueDist(h, q.h)), hw = smooth(0.02, 0.1, Math.min(s, q.s) + 0.02);
        const ms = 1 - smooth(q.st, q.st + 0.01 + sf * 0.3, Math.abs(s - q.s)), ml = 1 - smooth(q.lt, q.lt + 0.01 + sf * 0.3, Math.abs(l - q.l));
        let m = (mh * hw + (1 - hw)) * ms * ml; if (q.skin) m *= 1 - skinness(h, s, l); if (q.inv) m = 1 - m;
        return clamp(m, 0, 1);
    }
    /** l'image de la sélection (blanc : choisi, noir : pas touché) */
    function matteImage(d, q0) { const q = qualClean({...q0, on: true}); for (let i = 0; i < d.length; i += 4) { const v = Math.round(matteOf(q, d[i] / 255, d[i + 1] / 255, d[i + 2] / 255) * 255); d[i] = v; d[i + 1] = v; d[i + 2] = v; } return d; }
    /** la couleur cliquée → une sélection de départ */
    function qualFromPick(r, g, b) { const o = rgb2hsl(r / 255, g / 255, b / 255, [0, 0, 0]); return qualClean({on: true, h: o[0], s: o[1], l: o[2], ht: 22, st: 0.4, lt: 0.4, soft: 0.4}); }

    /* ═════════ 5 〰️ courbes de teinte ═════════ */
    // hh : teinte → décalage (−90 … 90°) ; hs : teinte → saturation (× 0 … 2) ; ls : luminosité → saturation (× 0 … 2)
    const HUE_CURVES = {hh: {lo: -90, hi: 90, one: 0, wrap: true}, hs: {lo: 0, hi: 2, one: 1, wrap: true}, ls: {lo: 0, hi: 2, one: 1, wrap: false}};
    function hcClean(kind, pts) {
        const K = HUE_CURVES[kind]; if (!K || !Array.isArray(pts)) return null; const X = K.wrap ? 360 : 1;
        let p = pts.filter(q => Array.isArray(q) && q.length >= 2 && Number.isFinite(Number(q[0])) && Number.isFinite(Number(q[1]))).map(q => [r3(K.wrap ? ((Number(q[0]) % 360) + 360) % 360 : clamp(Number(q[0]), 0, 1)), r3(clamp(Number(q[1]), K.lo, K.hi))]);
        p.sort((a, b) => a[0] - b[0]); p = p.filter((q, i) => !i || Math.abs(q[0] - p[i - 1][0]) > X / 1000).slice(0, 16);
        return p.some(q => Math.abs(q[1] - K.one) > 1e-3) ? p : null;
    }
    /** la courbe → une table (360 cases pour une teinte, 256 pour la luminosité), lissée sans bosse entre deux points */
    function hcTable(kind, pts) {
        const K = HUE_CURVES[kind], p = hcClean(kind, pts), N = K.wrap ? 360 : 256, t = new Float32Array(N).fill(K.one); if (!p) return null;
        const X = K.wrap ? 360 : 1, ease = u => (1 - Math.cos(Math.PI * u)) / 2;
        for (let i = 0; i < N; i++) {
            const x = K.wrap ? i : i / 255; let a = null, b = null;
            if (K.wrap) {
                if (p.length === 1) { t[i] = p[0][1]; continue; }
                for (let j = 0; j < p.length; j++) if (p[j][0] <= x) a = p[j]; for (let j = p.length - 1; j >= 0; j--) if (p[j][0] >= x) b = p[j];
                if (!a) a = [p.at(-1)[0] - X, p.at(-1)[1]]; if (!b) b = [p[0][0] + X, p[0][1]];
            } else {
                // les bouts : la valeur « sans effet » si aucun point ne s'y trouve
                const q = [...(p[0][0] > 0 ? [[0, K.one]] : []), ...p, ...(p.at(-1)[0] < 1 ? [[1, K.one]] : [])];
                for (const j of q) if (j[0] <= x) a = j; for (let j = q.length - 1; j >= 0; j--) if (q[j][0] >= x) b = q[j];
                a = a || q[0]; b = b || q.at(-1);
            }
            t[i] = b[0] === a[0] ? a[1] : a[1] + (b[1] - a[1]) * ease((x - a[0]) / (b[0] - a[0]));
        }
        return t;
    }

    /* ═════════ 6 🧱 une étape d'étalonnage ═════════ */
    const NODE_MAX = 12;
    const MASKS = ['', 'pm', 'pm-out', 'v3', 'v3-out']; // aucun · dans / hors du masque dessiné · dans / hors du masque ⬭
    function nodeClean(n, i = 0) {
        if (!isObj(n)) return null;
        const o = {id: String(n.id || `n${i}`).replace(/[^\w-]/g, '').slice(0, 16) || `n${i}`, name: String(n.name ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 60), on: n.on !== false};
        const f = (k, a, b, d) => { const v = clamp(num(n[k], d), a, b); if (Math.abs(v - d) > 1e-4) o[k] = r3(v); };
        f('exp', -4, 4, 0); f('con', -1, 1, 0); f('pivot', 0.1, 0.9, 0.45); f('sat', 0, 2, 1); f('temp', -1, 1, 0); f('tint', -1, 1, 0); f('hue', -180, 180, 0); f('mix', 0, 1, 1);
        ['hh', 'hs', 'ls'].forEach(k => { const c = hcClean(k, n[k]); if (c) o[k] = c; });
        const q = qualClean(n.q); if (q) o.q = q;
        if (MASKS.includes(n.mask) && n.mask) o.mask = n.mask;
        return o;
    }
    /** la fonction d'une étape : (r, g, b) 0…1 → out (sans le masque de forme, qui se pose ensuite) ; null si elle ne change rien */
    function nodeFn(n0) {
        const n = nodeClean(n0); if (!n || !n.on) return null;
        const ex = Math.pow(2, n.exp || 0), te = n.temp || 0, ti = n.tint || 0, gr = ex * (1 + te * 0.18 + Math.max(0, ti) * 0.06), gg = ex * (1 - ti * 0.12), gb = ex * (1 - te * 0.22 + Math.max(0, ti) * 0.06);
        const con = 1 + (n.con || 0), pv = n.pivot ?? 0.45, sat = n.sat ?? 1, hue = n.hue || 0;
        const HH = n.hh ? hcTable('hh', n.hh) : null, HS = n.hs ? hcTable('hs', n.hs) : null, LS = n.ls ? hcTable('ls', n.ls) : null;
        const q = n.q || null, mix = n.mix ?? 1, needHsl = hue || HH || HS || LS, t = [0, 0, 0];
        const lin = Math.abs(ex - 1) > 1e-6 || te || ti || n.con || Math.abs(sat - 1) > 1e-6 || needHsl;
        if (!lin) return null;
        return (r, g, b, out) => {
            let R = r * gr, G = g * gg, B = b * gb;
            if (con !== 1) { R = pv + (R - pv) * con; G = pv + (G - pv) * con; B = pv + (B - pv) * con; }
            if (sat !== 1) { const y = luma(R, G, B); R = y + (R - y) * sat; G = y + (G - y) * sat; B = y + (B - y) * sat; }
            R = clamp(R, 0, 1); G = clamp(G, 0, 1); B = clamp(B, 0, 1);
            if (needHsl) {
                const y0 = luma(R, G, B); rgb2hsl(R, G, B, t); let h = t[0] + hue, s = t[1];
                const hi = ((Math.round(t[0]) % 360) + 360) % 360;
                if (HS) s *= HS[hi]; if (LS) s *= LS[clamp(Math.round(y0 * 255), 0, 255)]; if (HH) h += HH[hi] * smooth(0, 0.08, t[1]);
                hsl2rgb(h, clamp(s, 0, 1), t[2], t); R = t[0]; G = t[1]; B = t[2];
            }
            let m = mix; if (q) m *= matteOf(q, r, g, b);
            out[0] = r + (R - r) * m; out[1] = g + (G - g) * m; out[2] = b + (B - b) * m; return out;
        };
    }

    /* ═════════ 7 📷 LOG → image normale ═════════ */
    /** une courbe LOG générique (gris moyen 18 % vers 0,41, 14 diaphragmes) ramenée à l'écran : exposition (diaphs), contraste (−1 … 1) */
    function logToDisplay(x, {exp = 0, con = 0} = {}) {
        let L = 0.18 * Math.pow(2, (x - 0.41) * 14); L = 0.18 * Math.pow(2, Math.log2(Math.max(1e-6, L) / 0.18) * (1 + con)) * Math.pow(2, exp);
        const a = L * 0.6, t = clamp((a * (2.51 * a + 0.03)) / (a * (2.43 * a + 0.59) + 0.14), 0, 1); // tonalité « film » (sans bosse, jamais brûlée d'un coup)
        return t <= 0.0031308 ? 12.92 * t : 1.055 * Math.pow(t, 1 / 2.4) - 0.055;
    }
    /** la LUT d'entrée (gardée par app-outils-v3a-engine.js : {n, data octets n³ × 3}) lue en virgule (interpolation trilinéaire) */
    function cubeBytesFn(L) {
        if (!L || !L.data || !(L.n >= 2)) return null; const n = L.n, D = L.data, I = (r, g, b) => ((b * n + g) * n + r) * 3;
        return (r, g, b, out) => {
            const fr = clamp(r, 0, 1) * (n - 1), fg = clamp(g, 0, 1) * (n - 1), fb = clamp(b, 0, 1) * (n - 1), r0 = Math.min(n - 2, fr | 0), g0 = Math.min(n - 2, fg | 0), b0 = Math.min(n - 2, fb | 0), kr = fr - r0, kg = fg - g0, kb = fb - b0;
            for (let c = 0; c < 3; c++) {
                const c00 = D[I(r0, g0, b0) + c] * (1 - kr) + D[I(r0 + 1, g0, b0) + c] * kr, c10 = D[I(r0, g0 + 1, b0) + c] * (1 - kr) + D[I(r0 + 1, g0 + 1, b0) + c] * kr;
                const c01 = D[I(r0, g0, b0 + 1) + c] * (1 - kr) + D[I(r0 + 1, g0, b0 + 1) + c] * kr, c11 = D[I(r0, g0 + 1, b0 + 1) + c] * (1 - kr) + D[I(r0 + 1, g0 + 1, b0 + 1) + c] * kr;
                out[c] = ((c00 * (1 - kg) + c10 * kg) * (1 - kb) + (c01 * (1 - kg) + c11 * kg) * kb) / 255;
            }
            return out;
        };
    }

    /* ═════════ 8 🎞️ couleurs passées ═════════ */
    /** centiles par couche ; kind : 'film' (Super 8, 8 mm) ou 'slide' (diapositive : on garde plus de noir et de blanc) */
    function fadeAnalyze(d, {kind = 'film', step = 1} = {}) {
        const h = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)]; let n = 0;
        for (let i = 0; i < d.length; i += 4 * step) { if (d[i + 3] < 8) continue; h[0][d[i]]++; h[1][d[i + 1]]++; h[2][d[i + 2]]++; n++; }
        if (!n) return null; const pLo = kind === 'slide' ? 0.002 : 0.005, pHi = kind === 'slide' ? 0.998 : 0.995;
        const pct = (H, p) => { let s = 0; const T = p * n; for (let v = 0; v < 256; v++) { s += H[v]; if (s >= T) return v; } return 255; };
        const lo = h.map(H => pct(H, pLo) / 255), hi = h.map((H, c) => Math.max(lo[c] + 0.08, pct(H, pHi) / 255));
        // l'équilibre des gris : après étirement, chaque couche doit avoir la même moyenne (un exposant par couche : les bouts ne bougent pas)
        const mean = h.map((H, c) => { let s = 0; for (let v = 0; v < 256; v++) s += H[v] * clamp((v / 255 - lo[c]) / (hi[c] - lo[c]), 0.001, 0.999); return s / n; });
        const T = (mean[0] + mean[1] + mean[2]) / 3, gam = mean.map(m => clamp(Math.log(T) / Math.log(m), 0.4, 2.5));
        return fadeClean({on: true, kind, lo, hi, gam, amt: 1});
    }
    function fadeClean(f) {
        if (!isObj(f) || !f.on) return null; const a3 = (v, d, a, b) => (Array.isArray(v) && v.length === 3 ? v.map(x => r3(clamp(num(x, d), a, b))) : [d, d, d]);
        const lo = a3(f.lo, 0, 0, 0.9), hi = a3(f.hi, 1, 0.1, 1).map((v, c) => Math.max(v, lo[c] + 0.05));
        return {on: true, kind: f.kind === 'slide' ? 'slide' : 'film', lo, hi, gam: a3(f.gam, 1, 0.3, 3), bal: a3(f.bal, 0, -1, 1), amt: r3(clamp(num(f.amt, 1), 0, 1))};
    }
    /** les trois tables (256 → 0…1) de la correction ; bal : la retouche à la main, par couche (−1 … 1 : moins … plus) */
    function fadeTables(f0) {
        const f = fadeClean(f0); if (!f) return null;
        return [0, 1, 2].map(c => { const t = new Float32Array(256), g = f.gam[c] * Math.pow(2, -f.bal[c] * 0.8); for (let v = 0; v < 256; v++) { const x = v / 255, y = Math.pow(clamp((x - f.lo[c]) / (f.hi[c] - f.lo[c]), 0, 1), g); t[v] = x + (y - x) * f.amt; } return t; });
    }
    const tableAt = (t, x) => { const f = clamp(x, 0, 1) * 255, i = Math.min(254, f | 0), k = f - i; return t[i] * (1 - k) + t[i + 1] * k; };

    /* ═════════ 9 🌫️ rendu film ═════════ */
    const PRINTS = [['', 'Aucun'], ['warm60', 'Tirage chaud des années 60'], ['slide', 'Diapositive saturée'], ['faded70', 'Tirage passé des années 70'], ['nobleach', 'Sans blanchiment (argent gardé)'], ['silver', 'Noir et blanc argentique']];
    const S = (x, k) => { const a = 1 / (1 + Math.exp(-k * (x - 0.5))), lo = 1 / (1 + Math.exp(k * 0.5)), hi = 1 / (1 + Math.exp(-k * 0.5)); return (a - lo) / (hi - lo); };
    function printFn(id, amt = 1) {
        if (!id || !PRINTS.some(p => p[0] === id) || !(amt > 0)) return null; const k = clamp(amt, 0, 1);
        const f = {
            warm60: (r, g, b) => { const y = luma(r, g, b); return [0.03 + 0.95 * S(r, 5.2) * 1.02, 0.025 + 0.95 * S(g, 5) * 0.98, 0.04 + 0.92 * S(b, 4.6) * 0.86].map((v, i) => y + (v - y) * 1.1); },
            slide: (r, g, b) => { const R = S(r, 7.5), G = S(g, 7.5), B = S(b, 7.2) * 0.97 + 0.02, y = luma(R, G, B); return [R, G, B].map(v => y + (v - y) * 1.3); },
            faded70: (r, g, b) => { const y = luma(r, g, b); return [0.1 + 0.84 * r * 1.04, 0.08 + 0.8 * g, 0.12 + 0.72 * b].map(v => y * 0.2 + v * 0.8); },
            nobleach: (r, g, b) => { const R = S(r, 6.5), G = S(g, 6.5), B = S(b, 6.5), y = luma(R, G, B); return [R, G, B].map(v => y + (v - y) * 0.5); },
            silver: (r, g, b) => { const y = S(luma(r, g, b), 5.5); return [y * 1.02 + 0.005, y * 0.995 + 0.004, y * 0.95 + 0.01]; },
        }[id];
        return (r, g, b, out) => { const v = f(r, g, b); out[0] = clamp(r + (v[0] - r) * k, 0, 1); out[1] = clamp(g + (v[1] - g) * k, 0, 1); out[2] = clamp(b + (v[2] - b) * k, 0, 1); return out; };
    }
    const ISOS = [0, 50, 100, 200, 400, 800, 1600, 3200];
    const hash = (x, y, s) => { let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
    /** le grain (en place) : plus la sensibilité est haute, plus il est fort et gros ; plus marqué dans les tons moyens ; seed : l'image (il bouge) */
    function grain(d, W, H, iso, seed = 0, scale = 1) {
        iso = Number(iso) || 0; if (iso <= 0) return d; const amp = 2.6 * Math.sqrt(iso / 100), cell = Math.max(1, (0.8 + iso / 1600) * scale);
        for (let y = 0; y < H; y++) {
            const fy = y / cell, y0 = Math.floor(fy), ky = fy - y0;
            for (let x = 0; x < W; x++) {
                const fx = x / cell, x0 = Math.floor(fx), kx = fx - x0;
                const n = cell > 1.05 ? (hash(x0, y0, seed) * (1 - kx) + hash(x0 + 1, y0, seed) * kx) * (1 - ky) + (hash(x0, y0 + 1, seed) * (1 - kx) + hash(x0 + 1, y0 + 1, seed) * kx) * ky : hash(x, y, seed);
                const i = (y * W + x) * 4, v = luma(d[i], d[i + 1], d[i + 2]) / 255, w = 0.25 + 3 * v * (1 - v), e = (n - 0.5) * 2 * amp * w;
                d[i] = clamp(d[i] + e, 0, 255); d[i + 1] = clamp(d[i + 1] + e, 0, 255); d[i + 2] = clamp(d[i + 2] + e, 0, 255);
            }
        }
        return d;
    }
    /** les hautes lumières seules (pour le halo et le flou des hautes lumières) : ce qui dépasse thr, gardé avec sa couleur */
    function highlights(src, dst, thr = 0.75, tint = null) {
        for (let i = 0; i < src.length; i += 4) {
            const y = luma(src[i], src[i + 1], src[i + 2]) / 255, k = y > thr ? Math.pow((y - thr) / (1 - thr), 1.5) : 0;
            dst[i] = src[i] * k * (tint ? tint[0] : 1); dst[i + 1] = src[i + 1] * k * (tint ? tint[1] : 1); dst[i + 2] = src[i + 2] * k * (tint ? tint[2] : 1); dst[i + 3] = 255;
        }
        return dst;
    }
    function filmClean(f) {
        if (!isObj(f)) return null; const o = {};
        if (PRINTS.some(p => p[0] === f.look) && f.look) { o.look = f.look; o.amt = r3(clamp(num(f.amt, 1), 0, 1)); }
        const iso = Math.round(num(f.iso, 0)); if (ISOS.includes(iso) && iso) o.iso = iso;
        const hal = clamp(num(f.hal, 0), 0, 1), bloom = clamp(num(f.bloom, 0), 0, 1); if (hal > 1e-3) o.hal = r3(hal); if (bloom > 1e-3) o.bloom = r3(bloom);
        return Object.keys(o).length ? o : null;
    }

    /* ═════════ l'étalonnage d'un morceau ═════════ */
    /** c.grade = {inp: {mode: ''|'log'|'cube', exp, con, lut}, fade, nodes: [...], film} ; null s'il ne fait rien */
    function gradeClean(g) {
        if (!isObj(g)) return null; const o = {};
        if (isObj(g.inp)) {
            if (g.inp.mode === 'log') o.inp = {mode: 'log', exp: r3(clamp(num(g.inp.exp, 0), -3, 3)), con: r3(clamp(num(g.inp.con, 0), -0.6, 0.6))};
            else if (g.inp.mode === 'cube' && g.inp.lut) o.inp = {mode: 'cube', lut: String(g.inp.lut).replace(/[^\w-]/g, '').slice(0, 20)};
        }
        const f = fadeClean(g.fade); if (f) o.fade = f;
        const nodes = (Array.isArray(g.nodes) ? g.nodes : []).slice(0, NODE_MAX).map(nodeClean).filter(Boolean);
        const seen = new Set(); nodes.forEach((n, i) => { if (seen.has(n.id)) n.id = `n${i}x${seen.size}`; seen.add(n.id); });
        if (nodes.length) o.nodes = nodes;
        const fl = filmClean(g.film); if (fl) o.film = fl;
        return Object.keys(o).length ? o : null;
    }
    /** l'entrée (LOG, couleurs passées) : se pose AVANT les autres réglages du morceau */
    function inputFn(g0, luts = null) {
        const g = gradeClean(g0); if (!g) return null; const fs = [];
        if (g.inp?.mode === 'log') { const t = new Float32Array(256); for (let v = 0; v < 256; v++) t[v] = logToDisplay(v / 255, g.inp); fs.push((r, gg, b, o) => { o[0] = tableAt(t, r); o[1] = tableAt(t, gg); o[2] = tableAt(t, b); return o; }); }
        if (g.inp?.mode === 'cube') { const L = luts?.(g.inp.lut); const f = cubeBytesFn(L); if (f) fs.push(f); }
        if (g.fade) { const T = fadeTables(g.fade); fs.push((r, gg, b, o) => { o[0] = tableAt(T[0], r); o[1] = tableAt(T[1], gg); o[2] = tableAt(T[2], b); return o; }); }
        return compose(fs);
    }
    const compose = fs => { fs = fs.filter(Boolean); if (!fs.length) return null; if (fs.length === 1) return fs[0]; const t = [0, 0, 0]; return (r, g, b, out) => { t[0] = r; t[1] = g; t[2] = b; for (const f of fs) f(t[0], t[1], t[2], t); out[0] = t[0]; out[1] = t[1]; out[2] = t[2]; return out; }; };
    /** les étapes et le tirage, en morceaux : [{fn, mask}] — les étapes sans masque de forme et le tirage se suivent dans une seule fonction */
    function stages(g0) {
        const g = gradeClean(g0); if (!g) return []; const out = []; let run = [];
        const flush = () => { const f = compose(run); if (f) out.push({fn: f, mask: ''}); run = []; };
        for (const n of g.nodes || []) { const f = nodeFn(n); if (!f) continue; if (n.mask) { flush(); out.push({fn: f, mask: n.mask, id: n.id}); } else run.push(f); }
        if (g.film?.look) run.push(printFn(g.film.look, g.film.amt ?? 1));
        flush(); return out;
    }
    /** tout ce qui ne dépend que de la couleur (pour une LUT) : entrée, autres fonctions données (courbes du morceau…), étapes sans masque de forme, tirage */
    function colorFn(g0, {luts = null, middle = null} = {}) {
        const g = gradeClean(g0) || {}, skipped = [];
        const st = stages(g).filter(s => { if (s.mask) skipped.push(s.id); return !s.mask; });
        return {fn: compose([inputFn(g, luts), middle, ...st.map(s => s.fn)]) || ((r, gg, b, o) => { o[0] = r; o[1] = gg; o[2] = b; return o; }), skipped, spatial: !!(g.film?.iso || g.film?.hal || g.film?.bloom)};
    }

    /* ═════════ 11 💾 LUT 3D ═════════ */
    /** une grille n³ (Float32, rouge le plus rapide) */
    function bakeTable(fn, n = 33) {
        const t = new Float32Array(n * n * n * 3), o = [0, 0, 0];
        for (let b = 0; b < n; b++) for (let g = 0; g < n; g++) for (let r = 0; r < n; r++) { fn(r / (n - 1), g / (n - 1), b / (n - 1), o); const i = ((b * n + g) * n + r) * 3; t[i] = clamp(o[0], 0, 1); t[i + 1] = clamp(o[1], 0, 1); t[i + 2] = clamp(o[2], 0, 1); }
        return t;
    }
    /** le fichier .cube (format ouvert, lu par les logiciels de montage et de photo, et par app-outils-v3a-engine.js parseCube) */
    function cubeText(table, n = 33, title = 'Étalonnage LCNDA') {
        const L = [`TITLE "${String(title).replace(/["\r\n]/g, ' ').slice(0, 60)}"`, '# Fait avec LCNDA (étalonnage pro)', `LUT_3D_SIZE ${n}`, 'DOMAIN_MIN 0.0 0.0 0.0', 'DOMAIN_MAX 1.0 1.0 1.0'];
        for (let i = 0; i < table.length; i += 3) L.push(`${table[i].toFixed(6)} ${table[i + 1].toFixed(6)} ${table[i + 2].toFixed(6)}`);
        return L.join('\n') + '\n';
    }
    /** une grille → une valeur, en virgule (trilinéaire) */
    function sampleTable(T, n, r, g, b, out) {
        const fr = clamp(r, 0, 1) * (n - 1), fg = clamp(g, 0, 1) * (n - 1), fb = clamp(b, 0, 1) * (n - 1), r0 = Math.min(n - 2, fr | 0), g0 = Math.min(n - 2, fg | 0), b0 = Math.min(n - 2, fb | 0), kr = fr - r0, kg = fg - g0, kb = fb - b0;
        const n3 = n * 3, n23 = n * n * 3, i0 = ((b0 * n + g0) * n + r0) * 3;
        for (let c = 0; c < 3; c++) {
            const i = i0 + c, c00 = T[i] + (T[i + 3] - T[i]) * kr, c10 = T[i + n3] + (T[i + n3 + 3] - T[i + n3]) * kr, c01 = T[i + n23] + (T[i + n23 + 3] - T[i + n23]) * kr, c11 = T[i + n23 + n3] + (T[i + n23 + n3 + 3] - T[i + n23 + n3]) * kr;
            out[c] = (c00 + (c10 - c00) * kg) + ((c01 + (c11 - c01) * kg) - (c00 + (c10 - c00) * kg)) * kb;
        }
        return out;
    }

    /* ═════════ 12 🔬 virgule flottante, tramage ═════════ */
    /** RGBA octets → Float32 (0…1, trois couches) */
    function toFloat(d) { const f = new Float32Array(d.length / 4 * 3); for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { f[j] = d[i] / 255; f[j + 1] = d[i + 1] / 255; f[j + 2] = d[i + 2] / 255; } return f; }
    /** une grille posée sur des pixels : src Float32 (3 couches) ou octets RGBA ; dst Float32 (3 couches) */
    function applyTableF(src, isBytes, T, n, dst) {
        const o = [0, 0, 0], N = isBytes ? src.length / 4 : src.length / 3;
        for (let p = 0; p < N; p++) { const i = isBytes ? p * 4 : p * 3, k = 1 / (isBytes ? 255 : 1); sampleTable(T, n, src[i] * k, src[i + 1] * k, src[i + 2] * k, o); dst[p * 3] = o[0]; dst[p * 3 + 1] = o[1]; dst[p * 3 + 2] = o[2]; }
        return dst;
    }
    /** Float32 (3 couches) → octets RGBA (alpha gardé) ; dither : un tramage triangulaire d'un pas (les dégradés restent lisses) */
    function quantize(f, d, {dither = false, seed = 0} = {}) {
        for (let p = 0, i = 0; i < d.length; p += 3, i += 4) {
            if (dither) { const q = i >> 2; for (let c = 0; c < 3; c++) { const e = hash(q, c, seed) + hash(q, c + 3, seed + 7) - 1; d[i + c] = clamp(Math.round(f[p + c] * 255 + e), 0, 255); } }
            else { d[i] = clamp(Math.round(f[p] * 255), 0, 255); d[i + 1] = clamp(Math.round(f[p + 1] * 255), 0, 255); d[i + 2] = clamp(Math.round(f[p + 2] * 255), 0, 255); }
        }
        return d;
    }
    /** l'écart entre une rangée 8 bits vue de loin (moyennée sur `win` pixels) et le dégradé idéal (0…1) : grand = des bandes */
    function bandingScore(row8, ideal, win = 15) {
        let worst = 0, sum = 0; const h = win >> 1;
        for (let x = h; x < row8.length - h; x++) { let s = 0, t = 0; for (let k = -h; k <= h; k++) { s += row8[x + k]; t += ideal[x + k]; } const e = Math.abs(s - t * 255) / win; sum += e; if (e > worst) worst = e; }
        return {worst, mean: sum / Math.max(1, row8.length - 2 * h)};
    }

    /* ═════════ réglages perso ═════════ */
    const PREF_KEY = 'genealogie-etalonnage-pro';
    const AIDS = ['', 'false', 'zebra', 'illegal'];
    function prefsClean(v) {
        v = isObj(v) ? v : {};
        return {aid: AIDS.includes(v.aid) ? v.aid : '', zebra: clamp(Math.round(num(v.zebra, 95)), 70, 100), hp: !!v.hp, scope: ['wave', 'parade'].includes(v.scope) ? v.scope : 'parade', skin: v.skin !== false, split: clamp(num(v.split, 0.5), 0.05, 0.95)};
    }
    const STILLS_MAX = 12;
    function stillsClean(list) {
        return (Array.isArray(list) ? list : []).filter(x => isObj(x) && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(String(x.url || '')) && String(x.url).length < 400000).slice(0, STILLS_MAX)
            .map((x, i) => ({id: String(x.id || `s${i}`).replace(/[^\w-]/g, '').slice(0, 16) || `s${i}`, name: String(x.name || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, 80), t: r3(Math.max(0, num(x.t, 0))), url: String(x.url)}));
    }
    /** une étape de départ ; name vient de l'écran (traduit) */
    const newNode = (id, name, extra = {}) => ({id, name, on: true, ...extra});

    const api = {clamp, luma, scopeData, columnMean, FALSE_COLORS, falseColorOf, falseColor, zebra, illegal, markIllegal, SKIN_HUE, skinShare,
        rgb2hsl, hsl2rgb, hueDist, qualClean, skinness, matteOf, matteImage, qualFromPick, HUE_CURVES, hcClean, hcTable,
        NODE_MAX, MASKS, nodeClean, nodeFn, newNode, logToDisplay, cubeBytesFn, fadeAnalyze, fadeClean, fadeTables, tableAt,
        PRINTS, printFn, ISOS, grain, highlights, filmClean, gradeClean, inputFn, compose, stages, colorFn,
        bakeTable, cubeText, sampleTable, toFloat, applyTableF, quantize, bandingScore, hash, PREF_KEY, AIDS, prefsClean, STILLS_MAX, stillsClean};
    if (typeof module === 'object' && module.exports) module.exports = api;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.gradeEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
