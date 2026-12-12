/* LCNDA — 🎚️ Retouche, outils v3b : les calculs (sans page ni réseau ; aussi require() dans Node pour les essais : tests/test-outils-v3b.js).
 * window.LCNDA_RTO. Une image = {width, height, data} (RGBA 0–255, comme un ImageData). L'écran : heritage-retouch-outils.js.
 *  22 👁 yeux rouges : redEye (un cercle), findRedEyes (cherche les taches rouges et rondes)
 *  23 ☀ densité − / ● densité + / 🧽 éponge / 👆 doigt : dab (un coup de pinceau doux)
 *  24 🎛 mélangeur de couches (channelMix), couleur sélective (selectiveColor), balance des couleurs (colorBalance)
 *  25 📊 histogramme (histogram) et pipette d'infos (infoAt : RVB, TSL, hexadécimal)
 *  26 🔭 correction d'objectif (lens : distorsion en barillet / coussinet, aberration chromatique, vignetage)
 *  27 🧵 séparation de fréquences (freqSplit / freqMerge, pinceaux smoothLow / flattenHigh)
 *  28 🗂 plusieurs photos scannées ensemble (detectPhotos : le fond de la vitre, les taches, le plus petit rectangle tourné)
 *  29 🌗 fusion HDR (exposureFusion, façon Mertens) et 🎯 empilement de netteté (focusStack) ; alignShift (décalage simple)
 * Tout reste sur l'ordinateur ; rien n'est inventé (les fusions prennent seulement des pixels des photos données).
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_RTO = api;
})(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const c255 = v => (v < 0 ? 0 : v > 255 ? 255 : v);
    const mk = (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)});
    const copy = img => ({width: img.width, height: img.height, data: new Uint8ClampedArray(img.data)});
    const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a || 1), 0, 1); return t * t * (3 - 2 * t); };

    /* ═════════ couleurs ═════════ */
    function rgbToHsl(r, g, b) {
        r /= 255; g /= 255; b /= 255;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
        if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
            h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
        return [h, s, l];
    }
    function hslToRgb(h, s, l) {
        if (!s) { const v = l * 255; return [v, v, v]; }
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q, hk = h / 360;
        const f = t => { t = t < 0 ? t + 1 : t > 1 ? t - 1 : t; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
        return [f(hk + 1 / 3) * 255, f(hk) * 255, f(hk - 1 / 3) * 255];
    }
    const hex = (r, g, b) => '#' + [r, g, b].map(v => Math.round(c255(v)).toString(16).padStart(2, '0')).join('');
    const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;

    /* ═════════ 22. yeux rouges ═════════ */
    /** rougeur : le rouge comparé à la moyenne du vert et du bleu */
    const redness = (r, g, b) => r / Math.max(8, (g + b) / 2);
    /** corrige les pixels rouges d'un cercle (cx, cy, r en pixels) : le rouge ramené au niveau du vert et du bleu, un peu assombri ; bord doux.
        → nombre de pixels changés */
    function redEye(img, cx, cy, rad, {strength = 1, thresh = 1.6, darken = 0.15} = {}) {
        const {width: W, height: H, data: d} = img; let n = 0;
        const x0 = Math.max(0, Math.floor(cx - rad)), x1 = Math.min(W - 1, Math.ceil(cx + rad)), y0 = Math.max(0, Math.floor(cy - rad)), y1 = Math.min(H - 1, Math.ceil(cy + rad));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
            const dd = Math.hypot(x - cx, y - cy) / rad; if (dd > 1) continue;
            const i = (y * W + x) * 4, r = d[i], g = d[i + 1], b = d[i + 2], k = redness(r, g, b);
            if (k < thresh * 0.85 || r < 50) continue;
            const w = strength * smooth(thresh * 0.85, thresh * 1.15, k) * (1 - smooth(0.75, 1, dd)); if (w <= 0) continue;
            const m = (g + b) / 2, dk = 1 - darken * w;
            d[i] = (r + (m - r) * w) * dk; d[i + 1] = g * dk; d[i + 2] = b * dk; n++;
        }
        return n;
    }
    /** cherche les yeux rouges : des taches très rouges, petites et à peu près rondes → [{x, y, r}] (en pixels) */
    function findRedEyes(img, {thresh = 1.8, maxN = 12} = {}) {
        const {width: W, height: H, data: d} = img, N = W * H, on = new Uint8Array(N);
        for (let p = 0, i = 0; p < N; p++, i += 4) if (d[i] > 80 && redness(d[i], d[i + 1], d[i + 2]) > thresh) on[p] = 1;
        const lab = new Int32Array(N), out = [], st = [], minSide = Math.min(W, H);
        let n = 0;
        for (let p0 = 0; p0 < N; p0++) {
            if (!on[p0] || lab[p0]) continue; n++; lab[p0] = n; st.push(p0);
            let sz = 0, sx = 0, sy = 0, xa = W, xb = 0, ya = H, yb = 0;
            while (st.length) { const p = st.pop(), x = p % W, y = (p - x) / W; sz++; sx += x; sy += y; if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y;
                if (x > 0 && on[p - 1] && !lab[p - 1]) { lab[p - 1] = n; st.push(p - 1); } if (x < W - 1 && on[p + 1] && !lab[p + 1]) { lab[p + 1] = n; st.push(p + 1); }
                if (y > 0 && on[p - W] && !lab[p - W]) { lab[p - W] = n; st.push(p - W); } if (y < H - 1 && on[p + W] && !lab[p + W]) { lab[p + W] = n; st.push(p + W); } }
            const bw = xb - xa + 1, bh = yb - ya + 1, fill = sz / (bw * bh), ratio = Math.min(bw, bh) / Math.max(bw, bh);
            if (sz < 4 || Math.max(bw, bh) > minSide * 0.12 || ratio < 0.5 || fill < 0.45) continue; // trop gros (une robe rouge), trop long, trop creux
            out.push({x: sx / sz, y: sy / sz, r: Math.max(bw, bh) * 0.75 + 1, size: sz});
        }
        return out.sort((a, b) => b.size - a.size).slice(0, maxN);
    }

    /* ═════════ 23. densité −, densité +, éponge, doigt ═════════ */
    /** le poids d'une plage de tons (l de 0 à 1) */
    const rangeW = (range, l) => (range === 'shadows' ? (1 - l) * (1 - l) : range === 'highlights' ? l * l : 1 - (2 * l - 1) * (2 * l - 1));
    /** un coup de pinceau doux en (x, y), rayon rad, force 0–1 ; o : {range, sponge: 'desat'|'sat', hard (0–1), carry (doigt : [r,g,b] porté)}
        → la boîte touchée {x0, y0, x1, y1} ou null */
    function dab(img, tool, x, y, rad, force, o = {}) {
        const {width: W, height: H, data: d} = img, hard = clamp(o.hard ?? 0.3, 0, 0.95);
        const x0 = Math.max(0, Math.floor(x - rad)), x1 = Math.min(W - 1, Math.ceil(x + rad)), y0 = Math.max(0, Math.floor(y - rad)), y1 = Math.min(H - 1, Math.ceil(y + rad));
        if (x0 > x1 || y0 > y1) return null;
        let carry = o.carry;
        if (tool === 'smudge' && !carry) { const i = (clamp(Math.round(y), 0, H - 1) * W + clamp(Math.round(x), 0, W - 1)) * 4; carry = o.carry = [d[i], d[i + 1], d[i + 2]]; }
        let ar = 0, ag = 0, ab = 0, an = 0;
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) {
            const dd = Math.hypot(xx - x, yy - y) / rad; if (dd > 1) continue;
            const f = force * (1 - smooth(hard, 1, dd)); if (f <= 0) continue;
            const i = (yy * W + xx) * 4; let r = d[i], g = d[i + 1], b = d[i + 2];
            if (tool === 'dodge' || tool === 'burn') {
                const w = f * rangeW(o.range || 'midtones', lumOf(r, g, b) / 255) * 0.5;
                if (tool === 'dodge') { r += (255 - r) * w; g += (255 - g) * w; b += (255 - b) * w; } else { r -= r * w; g -= g * w; b -= b * w; }
            } else if (tool === 'sponge') {
                const [h, s, l] = rgbToHsl(r, g, b), s2 = o.sponge === 'sat' ? s + (1 - s) * f * 0.5 : s * (1 - f * 0.5);
                [r, g, b] = hslToRgb(h, s2, l);
            } else if (tool === 'smudge') {
                ar += r; ag += g; ab += b; an++;
                r += (carry[0] - r) * f; g += (carry[1] - g) * f; b += (carry[2] - b) * f;
            } else continue;
            d[i] = r; d[i + 1] = g; d[i + 2] = b;
        }
        if (tool === 'smudge' && an) { const k = 1 - clamp(force, 0, 1) * 0.9; o.carry = [carry[0] + (ar / an - carry[0]) * k, carry[1] + (ag / an - carry[1]) * k, carry[2] + (ab / an - carry[2]) * k]; }
        return {x0, y0, x1, y1};
    }

    /* ═════════ 24. mélangeur de couches, couleur sélective, balance des couleurs ═════════ */
    const MIX0 = () => ({r: [100, 0, 0, 0], g: [0, 100, 0, 0], b: [0, 0, 100, 0], mono: false});
    /** m : {r: [part du rouge, du vert, du bleu, constante], g: […], b: […], mono} en % ; mono : le gris d'après la ligne r */
    function channelMix(img, m) {
        const d = img.data, R = m.r || [100, 0, 0, 0], G = m.g || [0, 100, 0, 0], B = m.b || [0, 0, 100, 0];
        for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], row = (k) => (k[0] * r + k[1] * g + k[2] * b) / 100 + k[3] * 2.55;
            if (m.mono) { const v = row(R); d[i] = d[i + 1] = d[i + 2] = v; } else { d[i] = row(R); d[i + 1] = row(G); d[i + 2] = row(B); }
        }
        return img;
    }
    const SEL_KEYS = ['reds', 'yellows', 'greens', 'cyans', 'blues', 'magentas', 'whites', 'neutrals', 'blacks'];
    /** la part de chaque famille de couleur dans un pixel (0–255) */
    function selWeights(r, g, b) {
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b), md = r + g + b - mx - mn;
        return {reds: r === mx ? mx - md : 0, yellows: b === mn ? md - mn : 0, greens: g === mx && r !== mx ? mx - md : 0, cyans: r === mn ? md - mn : 0,
            blues: b === mx && r !== mx && g !== mx ? mx - md : 0, magentas: g === mn && b !== mn && r !== mn ? md - mn : 0,
            whites: mn > 128 ? (mn - 128) * 2 : 0, neutrals: Math.max(0, 255 - (Math.abs(mx - 128) + Math.abs(mn - 128))), blacks: mx < 128 ? (128 - mx) * 2 : 0};
    }
    /** adj : {reds: {c, m, y, k}, …} de −100 à 100 ; relative : en proportion de l'encre déjà là (comme « Relative » de Photoshop) */
    function selectiveColor(img, adj, {relative = true} = {}) {
        const d = img.data, keys = SEL_KEYS.filter(k => adj[k] && ['c', 'm', 'y', 'k'].some(c => Number(adj[k][c])));
        if (!keys.length) return img;
        for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], W = selWeights(r, g, b), v = [r / 255, g / 255, b / 255], ch = [0, 0, 0];
            for (const k of keys) {
                const w = W[k] / 255; if (!w) continue; const a = adj[k], K = (Number(a.k) || 0) / 100;
                ['c', 'm', 'y'].forEach((c, j) => { const A0 = (Number(a[c]) || 0) / 100, ink = 1 - v[j]; // encre de la couleur complémentaire
                    const t = relative ? (A0 + K) * ink : A0 + K;
                    ch[j] += t * w; });
            }
            d[i] = c255(r - ch[0] * 255); d[i + 1] = c255(g - ch[1] * 255); d[i + 2] = c255(b - ch[2] * 255);
        }
        return img;
    }
    /** bal : {shadows: [cyan↔rouge, magenta↔vert, jaune↔bleu], midtones, highlights} de −100 à 100 ; keepLum : garder la luminosité */
    function colorBalance(img, bal, {keepLum = true} = {}) {
        const d = img.data, a = 0.25, b0 = 0.333, sc = 0.7;
        const S = bal.shadows || [0, 0, 0], M = bal.midtones || [0, 0, 0], Hh = bal.highlights || [0, 0, 0];
        if (![...S, ...M, ...Hh].some(Number)) return img;
        for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], l = lumOf(r, g, b) / 255;
            const ws = clamp((l - b0) / -a + 0.5, 0, 1) * sc, wm = clamp((l - b0) / a + 0.5, 0, 1) * clamp((l + b0 - 1) / -a + 0.5, 0, 1) * sc, wh = clamp((l + b0 - 1) / a + 0.5, 0, 1) * sc;
            let o = [0, 1, 2].map(j => [r, g, b][j] + ((S[j] || 0) * ws + (M[j] || 0) * wm + (Hh[j] || 0) * wh) / 100 * 255 * 0.5);
            if (keepLum) { const l0 = lumOf(r, g, b), l1 = lumOf(o[0], o[1], o[2]), dl = l0 - l1; o = o.map(v => v + dl); }
            d[i] = c255(o[0]); d[i + 1] = c255(o[1]); d[i + 2] = c255(o[2]);
        }
        return img;
    }

    /* ═════════ 25. histogramme et pipette ═════════ */
    function chanStats(h, n) {
        let s = 0, s2 = 0, mn = -1, mx = 0, acc = 0, med = 0, gaps = 0;
        for (let v = 0; v < 256; v++) { const c = h[v]; s += v * c; s2 += v * v * c; if (c) { if (mn < 0) mn = v; mx = v; } }
        for (let v = 0; v < 256; v++) { acc += h[v]; if (acc >= n / 2) { med = v; break; } }
        for (let v = Math.max(0, mn) + 1; v < mx; v++) if (!h[v]) gaps++;
        const mean = n ? s / n : 0;
        return {mean, median: med, sd: n ? Math.sqrt(Math.max(0, s2 / n - mean * mean)) : 0, min: Math.max(0, mn), max: mx, clipLow: n ? h[0] / n : 0, clipHigh: n ? h[255] / n : 0, gaps};
    }
    /** {r, g, b, l : Uint32Array(256), n, stats: {r, g, b, l}} ; step : un pixel sur step (grandes images) ; inside : masque 0–255 facultatif */
    function histogram(img, {step = 1, inside = null} = {}) {
        const d = img.data, H = {r: new Uint32Array(256), g: new Uint32Array(256), b: new Uint32Array(256), l: new Uint32Array(256)}; let n = 0;
        for (let p = 0, i = 0; i < d.length; p += step, i = p * 4) {
            if (d[i + 3] < 8 || (inside && inside[p] < 128)) continue;
            H.r[d[i]]++; H.g[d[i + 1]]++; H.b[d[i + 2]]++; H.l[Math.round(lumOf(d[i], d[i + 1], d[i + 2]))]++; n++;
        }
        return {...H, n, stats: {r: chanStats(H.r, n), g: chanStats(H.g, n), b: chanStats(H.b, n), l: chanStats(H.l, n)}};
    }
    /** les valeurs autour d'un point (moyenne d'un carré de côté 2·rad+1) : RVB, TSL (°, %), hexadécimal, luminosité */
    function infoAt(img, x, y, rad = 0) {
        const {width: W, height: H, data: d} = img; let r = 0, g = 0, b = 0, a = 0, n = 0;
        for (let yy = Math.max(0, Math.round(y) - rad); yy <= Math.min(H - 1, Math.round(y) + rad); yy++) for (let xx = Math.max(0, Math.round(x) - rad); xx <= Math.min(W - 1, Math.round(x) + rad); xx++) {
            const i = (yy * W + xx) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; a += d[i + 3]; n++; }
        if (!n) return null; r /= n; g /= n; b /= n; a /= n;
        const [h, s, l] = rgbToHsl(r, g, b);
        return {x: Math.round(x), y: Math.round(y), r: Math.round(r), g: Math.round(g), b: Math.round(b), a: Math.round(a), hex: hex(r, g, b), h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100), lum: Math.round(lumOf(r, g, b))};
    }

    /* ═════════ 26. correction d'objectif ═════════ */
    function bilinear(d, W, H, x, y, c) {
        x = clamp(x, 0, W - 1); y = clamp(y, 0, H - 1);
        const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1), fx = x - x0, fy = y - y0;
        const v = (xx, yy) => d[(yy * W + xx) * 4 + c];
        return (v(x0, y0) * (1 - fx) + v(x1, y0) * fx) * (1 - fy) + (v(x0, y1) * (1 - fx) + v(x1, y1) * fx) * fy;
    }
    /** o : distort (−100 coussinet … +100 barillet corrigé), caRed / caBlue (‰ d'agrandissement du rouge / du bleu, −20…20),
        vignette (−100 … 100 : éclaircir les coins), mid (0–100 : où commence le vignetage), fill (agrandir pour ne pas voir de bord vide) */
    function lens(img, {distort = 0, caRed = 0, caBlue = 0, vignette = 0, mid = 50, fill = true} = {}) {
        const {width: W, height: H, data: d} = img, o = mk(W, H), od = o.data, cx = (W - 1) / 2, cy = (H - 1) / 2, R = Math.hypot(cx, cy) || 1, k = distort / 100 * 0.35;
        const fwd = rn => 1 + k * rn * rn; // le rayon de la source pour un rayon de sortie
        const sR = 1 + caRed / 1000, sB = 1 + caBlue / 1000;
        // au coin, la source doit rester dans l'image : on agrandit juste ce qu'il faut (barillet corrigé, aberration)
        const zoom = fill ? Math.max(1, (k > 0 ? 1 + k : 1) * Math.max(1, sR, sB)) : 1;
        const vg = vignette / 100, pw = 2 + (100 - clamp(mid, 0, 100)) / 25;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const ux = (x - cx) / zoom, uy = (y - cy) / zoom, rn = Math.hypot(ux, uy) / R, f = fwd(rn), gain = 1 + vg * Math.pow(Math.min(1, Math.hypot(x - cx, y - cy) / R), pw);
            const i = (y * W + x) * 4;
            od[i] = bilinear(d, W, H, cx + ux * f * sR, cy + uy * f * sR, 0) * gain;
            od[i + 1] = bilinear(d, W, H, cx + ux * f, cy + uy * f, 1) * gain;
            od[i + 2] = bilinear(d, W, H, cx + ux * f * sB, cy + uy * f * sB, 2) * gain;
            od[i + 3] = bilinear(d, W, H, cx + ux * f, cy + uy * f, 3);
        }
        return o;
    }

    /* ═════════ flou gaussien (3 boîtes) sur un plan de nombres ═════════ */
    function boxPass(src, dst, W, H, r, horiz) {
        const L = horiz ? W : H, M = horiz ? H : W, inv = 1 / (2 * r + 1);
        for (let m = 0; m < M; m++) {
            const at = k => (horiz ? m * W + clamp(k, 0, L - 1) : clamp(k, 0, L - 1) * W + m);
            let acc = 0; for (let k = -r; k <= r; k++) acc += src[at(k)];
            for (let k = 0; k < L; k++) { dst[horiz ? m * W + k : k * W + m] = acc * inv; acc += src[at(k + r + 1)] - src[at(k - r)]; }
        }
    }
    function blurF(a, W, H, sigma) {
        if (sigma < 0.5) return Float32Array.from(a);
        const n = 3, wIdeal = Math.sqrt(12 * sigma * sigma / n + 1); let wl = Math.floor(wIdeal); if (wl % 2 === 0) wl--; const wu = wl + 2;
        const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4)), sizes = [0, 1, 2].map(i => (i < m ? wl : wu));
        let x = Float32Array.from(a), t = new Float32Array(a.length);
        for (const s of sizes) { const r = (s - 1) >> 1; boxPass(x, t, W, H, r, true); boxPass(t, x, W, H, r, false); }
        return x;
    }
    const planes = img => { const N = img.width * img.height, P = [new Float32Array(N), new Float32Array(N), new Float32Array(N)]; for (let p = 0, i = 0; p < N; p++, i += 4) { P[0][p] = img.data[i]; P[1][p] = img.data[i + 1]; P[2][p] = img.data[i + 2]; } return P; };

    /* ═════════ 27. séparation de fréquences ═════════ */
    /** low : les couleurs et les tons (flou de rayon radius) ; high : le grain, la peau, les détails (image − flou) */
    function freqSplit(img, radius = 6) {
        const W = img.width, H = img.height, P = planes(img), low = P.map(c => blurF(c, W, H, radius)), high = P.map((c, j) => { const o = new Float32Array(c.length); for (let p = 0; p < c.length; p++) o[p] = c[p] - low[j][p]; return o; });
        const alpha = new Uint8ClampedArray(W * H); for (let p = 0; p < W * H; p++) alpha[p] = img.data[p * 4 + 3];
        return {W, H, low, high, alpha, radius};
    }
    /** recompose : low + high (exactement l'image de départ tant qu'on n'a rien peint) ; view : 'result' | 'low' | 'high' */
    function freqMerge(fs, view = 'result') {
        const {W, H, low, high, alpha} = fs, o = mk(W, H), d = o.data;
        for (let p = 0, i = 0; p < W * H; p++, i += 4) {
            for (let j = 0; j < 3; j++) d[i + j] = view === 'low' ? low[j][p] : view === 'high' ? 128 + high[j][p] * 2 : low[j][p] + high[j][p];
            d[i + 3] = alpha[p];
        }
        return o;
    }
    /** pinceau « lisser les tons » : les basses fréquences rapprochées d'un flou plus fort (taches de couleur, rougeurs) */
    function smoothLow(fs, x, y, rad, force, blurred) {
        const {W, H, low} = fs, x0 = Math.max(0, Math.floor(x - rad)), x1 = Math.min(W - 1, Math.ceil(x + rad)), y0 = Math.max(0, Math.floor(y - rad)), y1 = Math.min(H - 1, Math.ceil(y + rad));
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const dd = Math.hypot(xx - x, yy - y) / rad; if (dd > 1) continue; const f = force * (1 - smooth(0.3, 1, dd)), p = yy * W + xx;
            for (let j = 0; j < 3; j++) low[j][p] += (blurred[j][p] - low[j][p]) * f; }
        return {x0, y0, x1, y1};
    }
    /** pinceau « adoucir la texture » (f > 0 : la texture s'efface vers 0) ou « renforcer » (f < 0) */
    function flattenHigh(fs, x, y, rad, force) {
        const {W, H, high} = fs, x0 = Math.max(0, Math.floor(x - rad)), x1 = Math.min(W - 1, Math.ceil(x + rad)), y0 = Math.max(0, Math.floor(y - rad)), y1 = Math.min(H - 1, Math.ceil(y + rad));
        for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) { const dd = Math.hypot(xx - x, yy - y) / rad; if (dd > 1) continue; const f = force * (1 - smooth(0.3, 1, dd)), p = yy * W + xx;
            for (let j = 0; j < 3; j++) high[j][p] *= 1 - f * 0.5; }
        return {x0, y0, x1, y1};
    }

    /* ═════════ 28. plusieurs photos sur la vitre du scanner ═════════ */
    function hull(pts) {
        const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
        const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
        for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
        for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
        lo.pop(); up.pop(); return lo.concat(up);
    }
    /** le plus petit rectangle (tourné) qui contient les points → 4 coins (haut gauche, haut droit, bas droit, bas gauche) */
    function minAreaRect(pts) {
        const h = hull(pts); if (h.length < 3) return null;
        let best = null;
        for (let i = 0; i < h.length; i++) {
            const a = h[i], b = h[(i + 1) % h.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
            let mn1 = Infinity, mx1 = -Infinity, mn2 = Infinity, mx2 = -Infinity;
            for (const q of h) { const s = q[0] * ux + q[1] * uy, t = -q[0] * uy + q[1] * ux; if (s < mn1) mn1 = s; if (s > mx1) mx1 = s; if (t < mn2) mn2 = t; if (t > mx2) mx2 = t; }
            const area = (mx1 - mn1) * (mx2 - mn2);
            if (!best || area < best.area) best = {area, ux, uy, mn1, mx1, mn2, mx2};
        }
        const {ux, uy, mn1, mx1, mn2, mx2} = best, P = (s, t) => [s * ux - t * uy, s * uy + t * ux];
        return orderCorners([P(mn1, mn2), P(mx1, mn2), P(mx1, mx2), P(mn1, mx2)]);
    }
    function orderCorners(q) {
        const c = q.reduce((s, p) => [s[0] + p[0] / q.length, s[1] + p[1] / q.length], [0, 0]);
        const s = q.slice().sort((a, b) => Math.atan2(a[1] - c[1], a[0] - c[0]) - Math.atan2(b[1] - c[1], b[0] - c[0]));
        let k = 0, best = Infinity; s.forEach((p, i) => { const v = p[0] + p[1]; if (v < best) { best = v; k = i; } });
        return [0, 1, 2, 3].map(i => s[(k + i) % 4]);
    }
    /** cherche les photos posées sur la vitre → [{corners: [[x, y]…] relatifs, area (part de l'image), angle (°)}] ;
        sens (0–100) : plus haut, plus de différence avec le fond est prise ; minArea : la plus petite photo (part de l'image) */
    function detectPhotos(img, {sens = 50, minArea = 0.015, max = 600} = {}) {
        const W0 = img.width, H0 = img.height, k = Math.min(1, max / Math.max(W0, H0)), W = Math.max(8, Math.round(W0 * k)), H = Math.max(8, Math.round(H0 * k)), N = W * H;
        const s = mk(W, H); // réduction par moyenne
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const xa = Math.floor(x / k), ya = Math.floor(y / k), xb = Math.min(W0, Math.max(xa + 1, Math.floor((x + 1) / k))), yb = Math.min(H0, Math.max(ya + 1, Math.floor((y + 1) / k)));
            let r = 0, g = 0, b = 0, n = 0; for (let yy = ya; yy < yb; yy++) for (let xx = xa; xx < xb; xx++) { const i = (yy * W0 + xx) * 4; r += img.data[i]; g += img.data[i + 1]; b += img.data[i + 2]; n++; }
            const o = (y * W + x) * 4; s.data[o] = r / n; s.data[o + 1] = g / n; s.data[o + 2] = b / n; s.data[o + 3] = 255; }
        // le fond : la médiane du bord (le couvercle du scanner, blanc ou noir)
        const border = [[], [], []]; for (let x = 0; x < W; x++) for (const y of [0, 1, H - 2, H - 1]) for (let j = 0; j < 3; j++) border[j].push(s.data[(y * W + x) * 4 + j]);
        for (let y = 0; y < H; y++) for (const x of [0, 1, W - 2, W - 1]) for (let j = 0; j < 3; j++) border[j].push(s.data[(y * W + x) * 4 + j]);
        const bg = border.map(a => a.sort((p, q) => p - q)[a.length >> 1]);
        const diff = new Float32Array(N); for (let p = 0, i = 0; p < N; p++, i += 4) diff[p] = Math.max(Math.abs(s.data[i] - bg[0]), Math.abs(s.data[i + 1] - bg[1]), Math.abs(s.data[i + 2] - bg[2]));
        const sm = blurF(diff, W, H, 1.2), th = 6 + (100 - clamp(sens, 0, 100)) * 0.5;
        let on = new Uint8Array(N); for (let p = 0; p < N; p++) on[p] = sm[p] > th ? 1 : 0;
        // fermer les trous (une photo claire avec un ciel blanc) puis ouvrir (poussières)
        const morph = (a, r, dil) => { const f = new Float32Array(N); for (let p = 0; p < N; p++) f[p] = a[p]; const b = blurF(f, W, H, r), o = new Uint8Array(N); for (let p = 0; p < N; p++) o[p] = dil ? (b[p] > 0.05 ? 1 : 0) : (b[p] > 0.95 ? 1 : 0); return o; };
        const r0 = Math.max(1, Math.round(Math.min(W, H) / 120));
        on = morph(morph(on, r0 * 2, true), r0 * 2, false); on = morph(morph(on, r0, false), r0, true);
        // les taches
        const lab = new Int32Array(N), st = [], out = []; let n = 0;
        for (let p0 = 0; p0 < N; p0++) {
            if (!on[p0] || lab[p0]) continue; n++; lab[p0] = n; st.push(p0); const pts = []; let sz = 0;
            while (st.length) { const p = st.pop(), x = p % W, y = (p - x) / W; sz++;
                const edge = !(x > 0 && on[p - 1] && x < W - 1 && on[p + 1] && y > 0 && on[p - W] && y < H - 1 && on[p + W]); if (edge) pts.push([x + 0.5, y + 0.5]);
                if (x > 0 && on[p - 1] && !lab[p - 1]) { lab[p - 1] = n; st.push(p - 1); } if (x < W - 1 && on[p + 1] && !lab[p + 1]) { lab[p + 1] = n; st.push(p + 1); }
                if (y > 0 && on[p - W] && !lab[p - W]) { lab[p - W] = n; st.push(p - W); } if (y < H - 1 && on[p + W] && !lab[p + W]) { lab[p + W] = n; st.push(p + W); } }
            if (sz < minArea * N) continue;
            const rc = minAreaRect(pts); if (!rc) continue;
            const ang = Math.atan2(rc[1][1] - rc[0][1], rc[1][0] - rc[0][0]) * 180 / Math.PI;
            out.push({corners: rc.map(([x, y]) => [clamp(x / W, 0, 1), clamp(y / H, 0, 1)]), area: sz / N, angle: Math.round(ang * 10) / 10});
        }
        // de gauche à droite, puis de haut en bas (l'ordre de lecture)
        const cOf = q => q.corners.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
        return out.sort((a, b) => { const A0 = cOf(a), B0 = cOf(b); return Math.abs(A0[1] - B0[1]) > 0.15 ? A0[1] - B0[1] : A0[0] - B0[0]; });
    }
    /** resserrer un quadrilatère vers son centre (part : 0–0.2) pour couper un liseré du fond */
    function shrinkQuad(q, part) { const c = q.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); return q.map(([x, y]) => [x + (c[0] - x) * part, y + (c[1] - y) * part]); }

    /* ═════════ 29. fusion HDR et empilement de netteté (pyramides de Laplace) ═════════ */
    function down(a, W, H) { const w = Math.max(1, (W + 1) >> 1), h = Math.max(1, (H + 1) >> 1), b = blurF(a, W, H, 1), o = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) o[y * w + x] = b[Math.min(H - 1, y * 2) * W + Math.min(W - 1, x * 2)]; return {a: o, W: w, H: h}; }
    function up(a, w, h, W, H) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const sx = Math.min(w - 1, x / 2), sy = Math.min(h - 1, y / 2), x0 = Math.floor(sx), y0 = Math.floor(sy), x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), fx = sx - x0, fy = sy - y0;
        o[y * W + x] = (a[y0 * w + x0] * (1 - fx) + a[y0 * w + x1] * fx) * (1 - fy) + (a[y1 * w + x0] * (1 - fx) + a[y1 * w + x1] * fx) * fy; } return o; }
    function gaussPyr(a, W, H, L) { const p = [{a, W, H}]; for (let l = 1; l < L; l++) { const q = p[l - 1]; p.push(down(q.a, q.W, q.H)); } return p; }
    function lapPyr(a, W, H, L) { const g = gaussPyr(a, W, H, L), p = []; for (let l = 0; l < L - 1; l++) { const u = up(g[l + 1].a, g[l + 1].W, g[l + 1].H, g[l].W, g[l].H), o = new Float32Array(u.length); for (let i = 0; i < u.length; i++) o[i] = g[l].a[i] - u[i]; p.push({a: o, W: g[l].W, H: g[l].H}); } p.push(g[L - 1]); return p; }
    function collapse(p) { let cur = p[p.length - 1].a; for (let l = p.length - 2; l >= 0; l--) { const u = up(cur, p[l + 1].W, p[l + 1].H, p[l].W, p[l].H); for (let i = 0; i < u.length; i++) u[i] += p[l].a[i]; cur = u; } return cur; }
    /** mélange plusieurs images d'après des poids (un par pixel et par image), sans couture */
    function pyrBlend(imgs, weights) {
        const W = imgs[0].width, H = imgs[0].height, N = W * H, L = Math.max(1, Math.min(7, Math.floor(Math.log2(Math.min(W, H))) - 2));
        const sum = new Float32Array(N).fill(1e-12); weights.forEach(w => { for (let p = 0; p < N; p++) sum[p] += w[p]; });
        const wn = weights.map(w => { const o = new Float32Array(N); for (let p = 0; p < N; p++) o[p] = w[p] / sum[p]; return gaussPyr(o, W, H, L); });
        const out = mk(W, H);
        for (let c = 0; c < 3; c++) {
            let acc = null;
            imgs.forEach((im, k) => { const P = new Float32Array(N); for (let p = 0; p < N; p++) P[p] = im.data[p * 4 + c] / 255; const lp = lapPyr(P, W, H, L);
                if (!acc) acc = lp.map(l => ({a: new Float32Array(l.a.length), W: l.W, H: l.H}));
                lp.forEach((l, li) => { const w = wn[k][li].a, A2 = acc[li].a; for (let i = 0; i < A2.length; i++) A2[i] += l.a[i] * w[i]; }); });
            const r = collapse(acc); for (let p = 0; p < N; p++) out.data[p * 4 + c] = r[p] * 255;
        }
        for (let p = 0; p < N; p++) out.data[p * 4 + 3] = 255;
        return out;
    }
    function grayF(img) { const N = img.width * img.height, g = new Float32Array(N); for (let p = 0, i = 0; p < N; p++, i += 4) g[p] = lumOf(img.data[i], img.data[i + 1], img.data[i + 2]) / 255; return g; }
    function laplace(g, W, H) { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = y * W + x, l = x > 0 ? g[p - 1] : g[p], r = x < W - 1 ? g[p + 1] : g[p], u = y > 0 ? g[p - W] : g[p], d = y < H - 1 ? g[p + W] : g[p]; o[p] = Math.abs(l + r + u + d - 4 * g[p]); } return o; }
    const sameSize = imgs => imgs.every(i => i.width === imgs[0].width && i.height === imgs[0].height);
    /** 🌗 plusieurs expositions de la même vue → une image où chaque partie vient de la photo la mieux exposée (contraste, saturation, exposition) */
    function exposureFusion(imgs, {wC = 1, wS = 1, wE = 1} = {}) {
        if (imgs.length < 2 || !sameSize(imgs)) throw new Error('Il faut au moins deux images de la même taille.');
        const W = imgs[0].width, H = imgs[0].height, N = W * H;
        const weights = imgs.map(im => { const g = grayF(im), C = laplace(g, W, H), w = new Float32Array(N);
            for (let p = 0, i = 0; p < N; p++, i += 4) { const r = im.data[i] / 255, gg = im.data[i + 1] / 255, b = im.data[i + 2] / 255, m = (r + gg + b) / 3, S = Math.sqrt(((r - m) ** 2 + (gg - m) ** 2 + (b - m) ** 2) / 3);
                const E = Math.exp(-((r - 0.5) ** 2) / 0.08) * Math.exp(-((gg - 0.5) ** 2) / 0.08) * Math.exp(-((b - 0.5) ** 2) / 0.08);
                w[p] = Math.pow(C[p] + 1e-3, wC) * Math.pow(S + 1e-3, wS) * Math.pow(E + 1e-6, wE); }
            return w; });
        return pyrBlend(imgs, weights);
    }
    /** 🎯 plusieurs photos avec une mise au point différente → une image nette partout (chaque endroit pris dans la plus nette) */
    function focusStack(imgs, {radius = 3, power = 6} = {}) {
        if (imgs.length < 2 || !sameSize(imgs)) throw new Error('Il faut au moins deux images de la même taille.');
        const W = imgs[0].width, H = imgs[0].height;
        const energy = imgs.map(im => { const L = laplace(grayF(im), W, H); for (let p = 0; p < L.length; p++) L[p] *= L[p]; return blurF(L, W, H, radius); });
        const weights = energy.map(e => { const w = new Float32Array(e.length); for (let p = 0; p < e.length; p++) w[p] = Math.pow(e[p] + 1e-9, power / 2); return w; });
        const mxw = new Float32Array(W * H); weights.forEach(w => { for (let p = 0; p < w.length; p++) if (w[p] > mxw[p]) mxw[p] = w[p]; });
        weights.forEach(w => { for (let p = 0; p < w.length; p++) w[p] /= mxw[p] || 1; });
        return pyrBlend(imgs, weights);
    }
    /** le décalage (dx, dy en pixels) à donner à b (shift(b, dx, dy)) pour le poser sur a (corrélation des contours, sur une réduction) */
    function alignShift(a, b, {max = 0.05, side = 300} = {}) {
        const k = Math.min(1, side / Math.max(a.width, a.height)), W = Math.max(8, Math.round(a.width * k)), H = Math.max(8, Math.round(a.height * k));
        const red = im => { const o = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (Math.min(im.height - 1, Math.floor(y / k)) * im.width + Math.min(im.width - 1, Math.floor(x / k))) * 4; o[y * W + x] = lumOf(im.data[i], im.data[i + 1], im.data[i + 2]); } return laplace(blurF(o, W, H, 1), W, H); };
        const A0 = red(a), B0 = red(b), M = Math.max(1, Math.round(Math.max(W, H) * max)); let best = [0, 0], bv = -Infinity;
        for (let dy = -M; dy <= M; dy++) for (let dx = -M; dx <= M; dx++) { let s = 0, n = 0; for (let y = Math.max(0, dy); y < Math.min(H, H + dy); y++) for (let x = Math.max(0, dx); x < Math.min(W, W + dx); x++) { s += A0[y * W + x] * B0[(y - dy) * W + (x - dx)]; n++; } s /= n || 1; if (s > bv) { bv = s; best = [dx, dy]; } }
        return [Math.round(best[0] / k), Math.round(best[1] / k)];
    }
    /** décaler une image (les bords sont répétés) */
    function shift(img, dx, dy) { const {width: W, height: H, data: d} = img, o = mk(W, H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const sx = clamp(x - dx, 0, W - 1), sy = clamp(y - dy, 0, H - 1), i = (y * W + x) * 4, j = (sy * W + sx) * 4; o.data[i] = d[j]; o.data[i + 1] = d[j + 1]; o.data[i + 2] = d[j + 2]; o.data[i + 3] = d[j + 3]; } return o; }

    return {clamp, mk, copy, rgbToHsl, hslToRgb, hex, lumOf, redness, redEye, findRedEyes, rangeW, dab, MIX0, channelMix, SEL_KEYS, selWeights, selectiveColor, colorBalance,
        histogram, chanStats, infoAt, bilinear, lens, blurF, planes, freqSplit, freqMerge, smoothLow, flattenHigh, hull, minAreaRect, orderCorners, detectPhotos, shrinkQuad,
        pyrBlend, grayF, laplace, exposureFusion, focusStack, alignShift, shift};
});
