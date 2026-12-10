/* LCNDA — 📷 zooms · 🎞 enquête vidéo · 📰 fragments de journal · 🔎 « Déjà dans l'app ? » : les calculs, sans page et sans Internet.
 * window.LCNDA_EPV_CORE (aussi require() dans Node et importScripts() dans assets/js/epv-worker.js). Écrans : heritage-enquete-photo-zooms.js,
 * heritage-enquete-photo-journal.js, heritage-enquete-video.js, heritage-deja-dans-app.js. Essais : tests/test-enquete-photo-video*.js.
 *
 *  🪄 placeZoom(vue d'ensemble, gros plan) : où le gros plan se trouve sur la vue d'ensemble — corrélation croisée normalisée (NCC) sur des
 *     images en gris réduites, à plusieurs échelles (grossier sur ~96 px, puis affiné sur ~320 px autour des 3 meilleures places).
 *  🎞 sharpness(gris) : variance du laplacien (plus c'est grand, plus l'image est nette) → « Image la plus nette » près d'un moment.
 *  🎨 dominantColors(rgba, masque) : les couleurs principales (k-moyennes), nommées en français.
 *  ✂ polyMask, bbox ; 🧲 edgeProfiles / matchEdges : les couleurs le long de chaque bord d'un fragment, comparées entre fragments.
 *  ✎ completions(texte) : les mots coupés au bord d'un fragment, d'après une liste locale de mots et de tournures.
 *  🗓 PRINT_TYPES, dateClues(fragments) : les indices expliqués un par un (des pistes, jamais des preuves) ; searchLinks() : liens ↗ seulement.
 *  🔄 dihedral(rgba, w, h, t) : l'image tournée ou retournée (8 façons) ; tone(print) : noir et blanc, jaunie ou en couleurs.
 * Aucune reconnaissance de visage, aucun nom : seulement des nombres et des textes faits ici.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_EPV_CORE = api;
})(typeof self !== 'undefined' ? self : (typeof window !== 'undefined' ? window : null), function () {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════════ images en gris ═════════ */
    function gray(rgba, w, h) {
        const g = new Float32Array(w * h);
        for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * rgba[j] + 0.587 * rgba[j + 1] + 0.114 * rgba[j + 2];
        return g;
    }
    /** réduit (moyenne des pixels couverts) ou agrandit (bilinéaire) une image en gris */
    function resize(src, sw, sh, dw, dh) {
        dw = Math.max(1, Math.round(dw)); dh = Math.max(1, Math.round(dh));
        const out = new Float32Array(dw * dh), fx = sw / dw, fy = sh / dh;
        if (fx >= 1 && fy >= 1) {
            for (let y = 0; y < dh; y++) {
                const y0 = Math.floor(y * fy), y1 = Math.max(y0 + 1, Math.floor((y + 1) * fy));
                for (let x = 0; x < dw; x++) {
                    const x0 = Math.floor(x * fx), x1 = Math.max(x0 + 1, Math.floor((x + 1) * fx));
                    let s = 0, n = 0;
                    for (let yy = y0; yy < y1 && yy < sh; yy++) for (let xx = x0; xx < x1 && xx < sw; xx++) { s += src[yy * sw + xx]; n++; }
                    out[y * dw + x] = n ? s / n : 0;
                }
            }
            return out;
        }
        for (let y = 0; y < dh; y++) {
            const cy = clamp((y + 0.5) * fy - 0.5, 0, sh - 1), y0 = Math.floor(cy), y1 = Math.min(sh - 1, y0 + 1), ty = cy - y0;
            for (let x = 0; x < dw; x++) {
                const cx = clamp((x + 0.5) * fx - 0.5, 0, sw - 1), x0 = Math.floor(cx), x1 = Math.min(sw - 1, x0 + 1), tx = cx - x0;
                out[y * dw + x] = (src[y0 * sw + x0] * (1 - tx) + src[y0 * sw + x1] * tx) * (1 - ty) + (src[y1 * sw + x0] * (1 - tx) + src[y1 * sw + x1] * tx) * ty;
            }
        }
        return out;
    }
    function integrals(img, w, h) {
        const S = new Float64Array((w + 1) * (h + 1)), Q = new Float64Array((w + 1) * (h + 1));
        for (let y = 0; y < h; y++) {
            let rs = 0, rq = 0;
            for (let x = 0; x < w; x++) { const v = img[y * w + x]; rs += v; rq += v * v; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + rs; Q[(y + 1) * (w + 1) + x + 1] = Q[y * (w + 1) + x + 1] + rq; }
        }
        return {S, Q, W: w + 1};
    }
    const boxSum = (I, A, x, y, w, h) => A[(y + h) * I.W + x + w] - A[y * I.W + x + w] - A[(y + h) * I.W + x] + A[y * I.W + x];
    /** le gabarit centré et réduit (moyenne 0, norme 1) */
    function zeroMean(t) {
        let m = 0; for (let i = 0; i < t.length; i++) m += t[i]; m /= t.length;
        let n = 0; const o = new Float32Array(t.length);
        for (let i = 0; i < t.length; i++) { o[i] = t[i] - m; n += o[i] * o[i]; }
        n = Math.sqrt(n) || 1; for (let i = 0; i < o.length; i++) o[i] /= n;
        return o;
    }
    /** NCC du gabarit T (tw × th, centré-réduit) posé en (x, y) sur l'image I */
    function nccAt(img, w, I, T, tw, th, x, y) {
        const n = tw * th, s = boxSum(I, I.S, x, y, tw, th), q = boxSum(I, I.Q, x, y, tw, th);
        const v = q - s * s / n; if (v <= 1e-6) return -1;
        let c = 0;
        for (let yy = 0; yy < th; yy++) { const r = (y + yy) * w + x, tr = yy * tw; for (let xx = 0; xx < tw; xx++) c += T[tr + xx] * img[r + xx]; }
        return c / Math.sqrt(v);
    }
    /**
     * 🪄 Placer le zoom tout seul. over / close : {gray: Float32Array, w, h} (ou {rgba, w, h}). → {x, y, w, h (0–1 de la vue d'ensemble), score (NCC −1…1), sure}
     * opts : minScale / maxScale (largeur du gros plan rapportée à celle de la vue d'ensemble), coarse (largeur de la passe grossière), fine.
     */
    function placeZoom(over, close, opts = {}) {
        const og = over.gray || gray(over.rgba, over.w, over.h), cg = close.gray || gray(close.rgba, close.w, close.h);
        const ar = close.h / close.w; // le gros plan garde ses proportions sur la vue d'ensemble
        const minS = opts.minScale ?? 0.06, maxS = opts.maxScale ?? 0.98;
        const W1 = Math.min(opts.coarse || 96, over.w), H1 = Math.max(4, Math.round(over.h * W1 / over.w));
        const thOf = (tw, Wn, Hn) => tw * ar * (over.w / Wn) * (Hn / over.h); // la hauteur du gros plan, en pixels de l'image réduite Wn × Hn
        const O1 = resize(og, over.w, over.h, W1, H1), I1 = integrals(O1, W1, H1);
        const cands = [];
        for (let s = minS; s <= maxS + 1e-9; s *= 1.07) {
            const tw = Math.round(s * W1), th = Math.round(thOf(tw, W1, H1));
            if (tw < 6 || th < 6 || tw > W1 || th > H1) continue;
            const T = zeroMean(resize(cg, close.w, close.h, tw, th));
            for (let y = 0; y <= H1 - th; y++) for (let x = 0; x <= W1 - tw; x++) {
                const c = nccAt(O1, W1, I1, T, tw, th, x, y);
                if (cands.length < 6 || c > cands[cands.length - 1].c) {
                    // une seule place par voisinage : on garde la meilleure
                    const near = cands.findIndex(k => Math.abs(k.x / W1 - x / W1) < 0.04 && Math.abs(k.y / H1 - y / H1) < 0.04 && Math.abs(Math.log(k.s / s)) < 0.15);
                    if (near >= 0) { if (c > cands[near].c) cands[near] = {x, y, s, c}; }
                    else cands.push({x, y, s, c});
                    cands.sort((a, b) => b.c - a.c); if (cands.length > 6) cands.length = 6;
                }
            }
        }
        if (!cands.length) return null;
        // l'affinage : ~320 px, autour des 3 meilleures, à ±8 % d'échelle
        const W2 = Math.min(opts.fine || 320, over.w), H2 = Math.max(4, Math.round(over.h * W2 / over.w)), k = W2 / W1;
        const O2 = resize(og, over.w, over.h, W2, H2), I2 = integrals(O2, W2, H2);
        let best = null;
        for (const c of cands.slice(0, 3)) {
            for (let ds = -4; ds <= 4; ds++) {
                const s = c.s * (1 + ds * 0.02), tw = Math.round(s * W2), th = Math.round(thOf(tw, W2, H2));
                if (tw < 8 || th < 8 || tw > W2 || th > H2) continue;
                const T = zeroMean(resize(cg, close.w, close.h, tw, th)), cx = Math.round(c.x * k + (c.s * W2 - tw) / 2), cy = Math.round(c.y * (H2 / H1) + (thOf(c.s * W2, W2, H2) - th) / 2);
                const R = Math.ceil(k * 1.5) + 2;
                for (let y = Math.max(0, cy - R); y <= Math.min(H2 - th, cy + R); y++) for (let x = Math.max(0, cx - R); x <= Math.min(W2 - tw, cx + R); x++) {
                    const v = nccAt(O2, W2, I2, T, tw, th, x, y);
                    if (!best || v > best.c) best = {x, y, tw, th, c: v};
                }
            }
        }
        if (!best) { const c = cands[0]; const tw = c.s * W1, th = thOf(tw, W1, H1); return {x: c.x / W1, y: c.y / H1, w: tw / W1, h: th / H1, score: c.c, sure: c.c >= 0.6}; }
        return {x: best.x / W2, y: best.y / H2, w: best.tw / W2, h: best.th / H2, score: Math.round(best.c * 1000) / 1000, sure: best.c >= 0.6, second: cands[1] ? Math.round(cands[1].c * 1000) / 1000 : null};
    }

    /* ═════════ 🎞 netteté ═════════ */
    /** variance du laplacien (4 voisins) : une image floue (bougé, mise au point) a des bords mous, donc une petite variance */
    function sharpness(g, w, h) {
        let s = 0, q = 0, n = 0;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
            const i = y * w + x, l = g[i - 1] + g[i + 1] + g[i - w] + g[i + w] - 4 * g[i];
            s += l; q += l * l; n++;
        }
        if (!n) return 0;
        const m = s / n; return q / n - m * m;
    }
    /** parmi des images [{t, gray, w, h}] : la plus nette (et le classement) */
    function sharpest(frames) {
        const r = frames.map(f => ({t: f.t, v: sharpness(f.gray || gray(f.rgba, f.w, f.h), f.w, f.h)})).sort((a, b) => b.v - a.v);
        return {best: r[0] || null, all: r};
    }

    /* ═════════ ✂ polygones ═════════ */
    function inPoly(px, py, poly) {
        let c = false;
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i], [xj, yj] = poly[j];
            if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-12) + xi)) c = !c;
        }
        return c;
    }
    /** masque w × h d'un polygone en coordonnées 0–1 */
    function polyMask(poly, w, h) {
        const m = new Uint8Array(w * h); if (!poly || poly.length < 3) { m.fill(1); return m; }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inPoly((x + 0.5) / w, (y + 0.5) / h, poly)) m[y * w + x] = 1;
        return m;
    }
    function bbox(poly) {
        if (!poly || !poly.length) return {x: 0, y: 0, w: 1, h: 1};
        let x0 = 1, y0 = 1, x1 = 0, y1 = 0; poly.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); });
        return {x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0)};
    }
    function polyArea(poly) { let a = 0; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] + poly[i][0]) * (poly[j][1] - poly[i][1]); return Math.abs(a / 2); }

    /* ═════════ 🎨 couleurs ═════════ */
    const hex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    function hsl(r, g, b) {
        r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0;
        if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
        return [h, s, l];
    }
    /** un nom de couleur simple (clé française, traduite à l'écran) */
    function colorName(r, g, b) {
        const [h, s, l] = hsl(r, g, b);
        if (l < 0.14) return 'noir'; if (l > 0.9 && s < 0.35) return 'blanc';
        if (s < 0.14) return l < 0.45 ? 'gris foncé' : 'gris';
        if (h >= 25 && h < 70 && ((s < 0.38 && l > 0.6) || (l > 0.8 && s < 0.75))) return 'crème'; // le papier : très clair, un peu jaune (en TSL, la saturation d'un ton très clair paraît forte)
        if (h < 15 || h >= 340) return l > 0.7 ? 'rose' : 'rouge';
        if (h < 40) return l < 0.4 ? 'brun' : (l > 0.72 ? 'rose' : 'orange');
        if (h < 70) return l < 0.35 ? 'olive' : 'jaune';
        if (h < 165) return 'vert'; if (h < 200) return 'bleu-vert'; if (h < 255) return 'bleu'; if (h < 290) return 'violet';
        return 'rose';
    }
    /** les couleurs principales des pixels (masque 0/1 facultatif) : k-moyennes, départ fixe (même résultat à chaque fois) */
    function dominantColors(rgba, w, h, mask = null, k = 5) {
        const px = []; const step = Math.max(1, Math.floor(Math.sqrt(w * h / 4000)));
        for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { const i = y * w + x; if (mask && !mask[i]) continue; const j = i * 4; if (rgba[j + 3] < 128) continue; px.push([rgba[j], rgba[j + 1], rgba[j + 2]]); }
        if (!px.length) return [];
        const lum = p => 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
        const sorted = px.slice().sort((a, b) => lum(a) - lum(b));
        let C = Array.from({length: Math.min(k, px.length)}, (_, i) => sorted[Math.floor((i + 0.5) * sorted.length / Math.min(k, px.length))].slice());
        let lab = new Int16Array(px.length);
        for (let it = 0; it < 12; it++) {
            const sum = C.map(() => [0, 0, 0, 0]);
            px.forEach((p, i) => { let b = 0, bd = Infinity; C.forEach((c, j) => { const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2; if (d < bd) { bd = d; b = j; } }); lab[i] = b; const s = sum[b]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; });
            C = C.map((c, j) => (sum[j][3] ? [sum[j][0] / sum[j][3], sum[j][1] / sum[j][3], sum[j][2] / sum[j][3]] : c));
        }
        const n = C.map(() => 0); lab.forEach(j => { n[j]++; });
        // deux centres presque pareils : réunis
        const out = [];
        C.forEach((c, j) => { if (!n[j]) return; const same = out.find(o => (o.c[0] - c[0]) ** 2 + (o.c[1] - c[1]) ** 2 + (o.c[2] - c[2]) ** 2 < 300); if (same) { same.n += n[j]; return; } out.push({c, n: n[j]}); });
        return out.sort((a, b) => b.n - a.n).map(o => ({hex: hex(...o.c), share: Math.round(o.n / px.length * 1000) / 1000, name: colorName(...o.c)}));
    }
    /** des points de trame ? (une illustration imprimée en similigravure a beaucoup de petites taches régulières) → 0–1 */
    function dotScreen(g, w, h, mask = null) {
        let peaks = 0, n = 0;
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
            const i = y * w + x; if (mask && !mask[i]) continue; n++;
            const v = g[i], nb = [g[i - 1], g[i + 1], g[i - w], g[i + w]];
            if (nb.every(u => v < u - 12) || nb.every(u => v > u + 12)) peaks++;
        }
        return n ? clamp(peaks / n * 8, 0, 1) : 0;
    }

    /* ═════════ 🧲 bords qui vont ensemble ═════════ */
    function rgb2lab(r, g, b) {
        const f = c => { c /= 255; return c > 0.04045 ? ((c + 0.055) / 1.055) ** 2.4 : c / 12.92; };
        const R = f(r), G = f(g), B = f(b);
        let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047, y = R * 0.2126 + G * 0.7152 + B * 0.0722, z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
        const t = v => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
        x = t(x); y = t(y); z = t(z);
        return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
    }
    /**
     * Les couleurs le long de chaque bord d'un fragment, un peu à l'intérieur (le papier, pas le bois).
     * rgba de la photo (w × h), poly en 0–1 → [{i (bord), len, samples: [[L, a, b]…] (n points, du début du bord à sa fin)}]
     */
    function edgeProfiles(rgba, w, h, poly, n = 12) {
        if (!poly || poly.length < 3) return [];
        let cx = 0, cy = 0; poly.forEach(([x, y]) => { cx += x; cy += y; }); cx /= poly.length; cy /= poly.length;
        const at = (x, y) => { const X = clamp(Math.round(x * w), 0, w - 1), Y = clamp(Math.round(y * h), 0, h - 1), j = (Y * w + X) * 4; return rgb2lab(rgba[j], rgba[j + 1], rgba[j + 2]); };
        return poly.map((p, i) => {
            const q = poly[(i + 1) % poly.length], len = Math.hypot((q[0] - p[0]) * w, (q[1] - p[1]) * h), samples = [];
            for (let k = 0; k < n; k++) {
                const t = (k + 0.5) / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
                samples.push(at(x + (cx - x) * 0.08, y + (cy - y) * 0.08)); // 8 % vers le centre
            }
            return {i, len, samples};
        });
    }
    const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    /**
     * frags : [{id, edges: edgeProfiles}] → [{a: {id, edge}, b: {id, edge}, score 0–100, dist}] du plus probable au moins probable.
     * Deux bords qui se touchaient se parcourent en sens contraire : on compare l'un à l'autre retourné (et aussi dans le même sens, un peu moins cru).
     */
    function matchEdges(frags, {max = 12} = {}) {
        const out = [];
        for (let i = 0; i < frags.length; i++) for (let j = i + 1; j < frags.length; j++) {
            for (const ea of frags[i].edges || []) for (const eb of frags[j].edges || []) {
                if (ea.len < 4 || eb.len < 4) continue;
                const n = Math.min(ea.samples.length, eb.samples.length); if (!n) continue;
                let rev = 0, fwd = 0;
                for (let k = 0; k < n; k++) { rev += dE(ea.samples[k], eb.samples[n - 1 - k]); fwd += dE(ea.samples[k], eb.samples[k]); }
                rev /= n; fwd = fwd / n + 3;
                const lr = Math.min(ea.len, eb.len) / Math.max(ea.len, eb.len), dist = Math.min(rev, fwd) + 12 * (1 - lr);
                out.push({a: {id: frags[i].id, edge: ea.i}, b: {id: frags[j].id, edge: eb.i}, dist: Math.round(dist * 10) / 10, score: Math.round(clamp(100 - dist * 2.2, 0, 100)), reversed: rev <= fwd});
            }
        }
        out.sort((x, y) => x.dist - y.dist);
        // un bord ne va qu'avec un autre : on garde la meilleure paire pour chaque bord
        const used = new Set(), kept = [];
        for (const m of out) { const ka = `${m.a.id}:${m.a.edge}`, kb = `${m.b.id}:${m.b.edge}`; if (used.has(ka) || used.has(kb)) continue; used.add(ka); used.add(kb); kept.push(m); if (kept.length >= max) break; }
        return kept;
    }

    /* ═════════ ✎ les mots coupés ═════════ */
    // une petite liste locale : mots courants de la presse illustrée d'autrefois (en capitales comme en minuscules) ; les plus fréquents d'abord
    const WORDS = ('de la le et les des à en un une du que qui dans pour par sur au pas plus est son ses aux ne se ce il elle nous vous ils sont été était avait avec mais comme tout '
        + 'moment même monde mort mois maison madame monsieur mademoiselle marché mariage mairie ministre militaire mère main matin midi mille mer mai mars '
        + 'haute haut hier heure heures homme hommes honneur hôtel histoire hiver humour hospice habitants hameau '
        + 'petit petite petits journal journaux supplément illustré illustrée illustrés dimanche lundi mardi mercredi jeudi vendredi samedi numéro centimes '
        + 'abonnement abonnements annonces annonce départements étranger paris province rédaction administration directeur gérant imprimerie imprimé édition '
        + 'semaine année jour jours janvier février avril juin juillet août septembre octobre novembre décembre '
        + 'société comité cité côte côté santé été beauté liberté fête société sainte charité nouveauté qualité nécessité vérité volonté propriété '
        + 'nouvelle nouvelles nouveau faits divers chronique roman feuilleton gravure gravures dessin dessins portrait vue scène fête village ville campagne '
        + 'commune canton préfecture rue place route gare chemin fer pont église école collège lycée théâtre musée exposition concours prix '
        + 'agriculture ferme ferme cultivateur vigne vendanges moisson récolte bois forêt rivière fleuve montagne '
        + 'enfant enfants famille père fils fille frère sœur femme mari veuve deux trois quatre cinq six sept huit neuf dix cent '
        + 'grand grande grands grandes premier première dernier dernière beau belle bon bonne vieux vieille jeune jeunes français française').split(/\s+/).filter(Boolean);
    const PHRASES = ['moment de', 'moment du', 'moment des', 'moment où', "moment d'", 'au moment de', 'haute de', 'cité de', 'côte de', 'fête de', 'société de', 'petit journal', 'supplément illustré', 'faits divers'];
    const fold = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    /**
     * Un texte lu sur un fragment (« TE DE H » / « moment d ») : le premier mot de chaque ligne et le dernier peuvent être coupés.
     * → [{line, pos: 'start' | 'end', part, options: [mot…]}] ; options : mots de la liste qui finissent (début de ligne) ou commencent (fin de ligne) par ce morceau.
     */
    function completions(text, extra = []) {
        const list = [...extra.map(String), ...WORDS], out = [];
        String(text || '').split(/\n+/).map(l => l.trim()).filter(Boolean).forEach((line, li) => {
            const toks = line.split(/\s+/); if (!toks.length) return;
            const last = toks[toks.length - 1].replace(/[^\p{L}'’-]/gu, ''), first = toks[0].replace(/[^\p{L}'’-]/gu, '');
            const prev = toks.length > 1 ? fold(toks[toks.length - 2]) : '';
            if (last && !/[.,;:!?»)]$/.test(toks[toks.length - 1])) {
                const f = fold(last).replace(/['’]$/, '');
                const ph = PHRASES.filter(p => { const w = p.split(' '); return w.length >= 2 && fold(w[w.length - 2]) === prev && fold(w[w.length - 1]).startsWith(f); }).map(p => p.split(' ').pop());
                const opts = [...new Set([...ph, ...list.filter(w => fold(w).startsWith(f) && fold(w) !== f)])].slice(0, 6);
                if (opts.length) out.push({line: li, pos: 'end', part: last, options: opts.map(w => (last === last.toUpperCase() ? w.toUpperCase() : w))});
            }
            if (first && toks.length >= 1 && first.length <= 6) {
                const f = fold(first);
                const opts = [...new Set(list.filter(w => fold(w).endsWith(f) && fold(w) !== f && w.length > f.length))].slice(0, 6);
                if (opts.length) out.push({line: li, pos: 'start', part: first, options: opts.map(w => (first === first.toUpperCase() ? w.toUpperCase() : w))});
            }
        });
        return out;
    }

    /* ═════════ 🗓 identifier et dater ═════════ */
    // les sortes d'impression : comment les reconnaître, et ce qu'elles disent de la date (des repères larges, jamais une preuve)
    const PRINT_TYPES = [
        {k: 'simili', icon: '▦', label: 'Trame de points (similigravure)', how: 'À la loupe, l’image est faite de petits points réguliers, plus gros dans les ombres.', from: 1885, to: null, color: {from: 1895, to: null, note: 'en couleurs (trois ou quatre trames superposées)'}},
        {k: 'chromo', icon: '🎨', label: 'Chromotypographie (couleurs en aplats)', how: 'De grandes plages de couleur unies, un peu décalées du trait noir ; souvent avec une trame fine.', from: 1880, to: 1925},
        {k: 'litho', icon: '🖌', label: 'Lithographie / chromolithographie', how: 'Un trait de crayon gras, des dégradés grenus, sans relief au dos du papier ; couleurs posées pierre par pierre.', from: 1820, to: 1930},
        {k: 'bois', icon: '🪵', label: 'Gravure sur bois (de bout)', how: 'Des hachures et des tailles très fines, aucun point de trame : le gris vient de lignes serrées.', from: 1830, to: 1900},
        {k: 'taille', icon: '✒', label: 'Taille-douce (cuivre, acier)', how: 'Des lignes fines et un léger creux, souvent sur papier épais ; rare dans un journal.', from: 1700, to: 1900},
        {k: 'offset', icon: '🖨', label: 'Héliogravure / offset', how: 'Une trame très fine et régulière, des tons sépia ou violets (héliogravure) ou des couleurs nettes (offset).', from: 1912, to: null},
        {k: 'typo', icon: '🔤', label: 'Texte seul (typographie)', how: 'Des lettres imprimées en relief ; le dos du papier garde parfois leur empreinte.', from: null, to: null},
        {k: 'autre', icon: '•', label: 'Autre / je ne sais pas', how: '', from: null, to: null},
    ];
    const printType = k => PRINT_TYPES.find(p => p.k === k) || null;
    /**
     * Les indices tirés des fragments, expliqués un par un. Chacun reste une piste (« Supposé ») : à confirmer par une recherche.
     * frags : [{print_type, colors: [{hex, share, name}], text}] → [{key, text (clé), vars, from, to, why (clé), certainty: 'supposed'}]
     */
    function dateClues(frags) {
        const out = [], has = k => frags.some(f => f.print_type === k);
        const colored = f => (f.colors || []).some(c => { const n = parseInt(String(c.hex).slice(1), 16), [, s] = hsl(n >> 16, (n >> 8) & 255, n & 255); return s > 0.35 && c.share > 0.06 && !['crème', 'brun', 'blanc', 'noir', 'gris', 'gris foncé'].includes(c.name); });
        const anyColor = frags.some(colored);
        if (has('simili') && anyColor) out.push({key: 'simili-couleur', text: 'Trame de points en couleurs → supplément illustré', from: 1890, to: 1914, why: 'Les suppléments illustrés en couleurs des grands quotidiens se répandent vers 1890 et deviennent rares après 1914 (guerre, pénurie de papier).'});
        else if (has('simili')) out.push({key: 'simili', text: 'Trame de points (similigravure) → pas avant les années 1880', from: 1885, to: null, why: 'La similigravure permet d’imprimer une photo dans un journal à partir des années 1880 ; elle se généralise vers 1895.'});
        if (has('chromo')) out.push({key: 'chromo', text: 'Couleurs en aplats (chromotypographie) → vers 1880–1925', from: 1880, to: 1925, why: 'Les couleurs posées en grandes plages sur une gravure, typiques des images et suppléments populaires de cette époque.'});
        if (has('bois')) out.push({key: 'bois', text: 'Gravure sur bois → plutôt avant 1900', from: 1830, to: 1900, why: 'La presse illustrée grave ses images sur bois jusqu’à ce que la photographie tramée la remplace, dans les années 1890.'});
        if (has('litho')) out.push({key: 'litho', text: 'Lithographie → 1820–1930', from: 1820, to: 1930, why: 'Rare dans un quotidien ; plutôt une image, une affiche ou un supplément à part.'});
        if (has('offset')) out.push({key: 'offset', text: 'Héliogravure ou offset → pas avant les années 1910', from: 1912, to: null, why: 'Ces procédés arrivent dans la presse illustrée à partir des années 1910–1920.'});
        const txt = frags.map(f => f.text || '').join('\n');
        if (/ſ/.test(txt)) out.push({key: 's-long', text: 'Un « s long » (ſ) → avant 1800 environ', from: null, to: 1800, why: 'Le s long disparaît des imprimés français à la fin du XVIIIe siècle.'});
        if (/\b\p{L}+ans\b/u.test(txt) && /\b(enfans|parens|savans|momens|événemens|evenemens|habitans)\b/i.test(txt)) out.push({key: 'ans', text: '« enfans », « momens » → avant 1835 environ', from: null, to: 1835, why: 'Ces pluriels sans t sont abandonnés par l’Académie en 1835.'});
        if (/\bcentimes?\b/i.test(txt) && !/\bnouveaux?\s+francs?\b/i.test(txt)) out.push({key: 'centimes', text: 'Un prix en centimes → avant 1960 (ancien franc)', from: null, to: 1960, why: 'Les journaux d’avant le nouveau franc se vendent quelques centimes.'});
        if (frags.some(f => /^[A-ZÀ-Ý\s'’.-]{4,}$/.test(String(f.text || '').split('\n')[0].trim()))) out.push({key: 'capitales', text: 'Titre en capitales à empattements → un grand titre de rubrique', from: null, to: null, why: 'Un indice sur la place du morceau dans la page, pas sur la date.'});
        return out.map(c => ({...c, certainty: 'supposed'}));
    }
    /** la fenêtre de dates proposée par les indices (le plus tard des « pas avant », le plus tôt des « pas après ») */
    function window_(clues) {
        let from = null, to = null; clues.forEach(c => { if (c.from && (from == null || c.from > from)) from = c.from; if (c.to && (to == null || c.to < to)) to = c.to; });
        return {from, to, conflict: from != null && to != null && from > to};
    }
    /** les mots à chercher : les mots entiers lus (et les complétés), sans les morceaux coupés trop courts */
    function searchWords(frags, max = 6) {
        const seen = new Set(), out = [];
        frags.forEach(f => {
            const done = (f.words || []).map(w => String(w.word || w).trim()).filter(Boolean);
            const lines = String(f.text || '').split(/\n+/);
            const whole = lines.flatMap(l => { const t = l.trim().split(/\s+/); return t.slice(1, -1).concat(t.length === 1 ? [] : []); });
            [...done, ...whole].forEach(w => { const c = w.replace(/[^\p{L}'’ -]/gu, '').trim(); if (c.length >= 4 && !seen.has(fold(c))) { seen.add(fold(c)); out.push(c); } });
            // une ligne entière courte (« moment d ») : la tournure, telle quelle
            lines.forEach(l => { const t = l.trim(); if (t.length >= 6 && t.split(/\s+/).length >= 2 && !seen.has(fold(t))) { seen.add(fold(t)); out.push(t); } });
        });
        return out.slice(0, max);
    }
    /**
     * ↗ Les recherches à faire soi-même : des adresses seulement (l'app ne les ouvre jamais d'elle-même et ne lit rien en ligne).
     * → {gallica, retronews, europeana}
     */
    function searchLinks({words = [], from = null, to = null} = {}) {
        const ws = words.map(w => String(w).trim()).filter(Boolean).slice(0, 6);
        const q = ws.map(w => (/\s/.test(w) ? `"${w}"` : w)).join(' ');
        const f = Number(from) || null, t = Number(to) || null;
        const cql = [ws.length ? '(' + ws.map(w => `gallica all "${w.replace(/"/g, '')}"`).join(' and ') + ')' : '', 'dc.type all "fascicule"', f ? `gallicapublication_date>="${f}/01/01"` : '', t ? `gallicapublication_date<="${t}/12/31"` : ''].filter(Boolean).join(' and ');
        const gallica = `https://gallica.bnf.fr/services/engine/search/sru?operation=searchRetrieve&version=1.2&query=${encodeURIComponent(cql)}`;
        const rn = new URLSearchParams({allTerms: q, sort: 'score', page: '1', searchIn: 'all', ...(f ? {startDate: `01/01/${f}`} : {}), ...(t ? {endDate: `31/12/${t}`} : {})});
        const retronews = `https://www.retronews.fr/search#${rn.toString()}`;
        const eu = new URLSearchParams({query: q || '*'}); if (f || t) eu.append('qf', `YEAR:[${f || '*'} TO ${t || '*'}]`);
        const europeana = `https://www.europeana.eu/fr/search?${eu.toString()}`;
        return {gallica, retronews, europeana, query: q, from: f, to: t};
    }

    /* ═════════ 🔄 tournée, retournée ; noir et blanc, jaunie ═════════ */
    const DIHEDRAL = ['r0', 'r90', 'r180', 'r270', 'f0', 'f90', 'f180', 'f270']; // f : retournée (miroir) puis tournée
    /** l'image RGBA w × h transformée → {data, w, h} */
    function dihedral(rgba, w, h, t) {
        const rot = Number(String(t).slice(1)) || 0, flip = String(t)[0] === 'f';
        const W = rot % 180 ? h : w, H = rot % 180 ? w : h, out = new Uint8ClampedArray(W * H * 4);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const sx = flip ? w - 1 - x : x; let X, Y;
            if (rot === 0) { X = sx; Y = y; } else if (rot === 90) { X = h - 1 - y; Y = sx; } else if (rot === 180) { X = w - 1 - sx; Y = h - 1 - y; } else { X = y; Y = w - 1 - sx; }
            const s = (y * w + x) * 4, d = (Y * W + X) * 4;
            out[d] = rgba[s]; out[d + 1] = rgba[s + 1]; out[d + 2] = rgba[s + 2]; out[d + 3] = rgba[s + 3];
        }
        return {data: out, w: W, h: H};
    }
    /** où tombe un rectangle (0–1) d'une image transformée par t, sur l'image d'origine */
    function undoDihedralRect(z, t) {
        if (!z) return z;
        const rot = Number(String(t).slice(1)) || 0, flip = String(t)[0] === 'f'; let {x, y, w, h} = z;
        // on défait la rotation (sens inverse), puis le miroir
        if (rot === 90) [x, y, w, h] = [y, 1 - x - w, h, w]; else if (rot === 180) [x, y] = [1 - x - w, 1 - y - h]; else if (rot === 270) [x, y, w, h] = [1 - y - h, x, h, w];
        if (flip) x = 1 - x - w;
        return {x, y, w, h};
    }
    /** l'allure des couleurs d'une empreinte (vignette couleurs 16 × 16 de app-image-prints.js, en base64) → {sat, warm, kind: 'couleur' | 'nb' | 'jaunie' | 'sepia'} */
    function tone(c64) {
        let bin = ''; try { bin = typeof atob === 'function' ? atob(String(c64 || '')) : Buffer.from(String(c64 || ''), 'base64').toString('binary'); } catch (_) { bin = ''; }
        if (!bin.length) return {sat: 0, warm: 0, kind: 'inconnu'};
        let s = 0, warm = 0, n = 0, order = 0;
        for (let i = 0; i + 2 < bin.length; i += 3) { const r = bin.charCodeAt(i), g = bin.charCodeAt(i + 1), b = bin.charCodeAt(i + 2); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); s += mx - mn; warm += (r + g) / 2 - b; if (r + 4 >= g && g + 4 >= b) order++; n++; }
        s /= n; warm /= n;
        // jaunie ou sépia : presque toute l'image dans les tons chauds (rouge ≥ vert ≥ bleu), sans couleur franche
        const warmOnly = order / n > 0.9 && s < 110;
        const kind = s < 10 ? 'nb' : (warm > 22 && warmOnly ? (warm > 55 ? 'sepia' : 'jaunie') : 'couleur');
        return {sat: Math.round(s), warm: Math.round(warm), kind};
    }
    /** la sorte de ressemblance à afficher : la même · recadrée / zoomée · tournée / retournée · noir et blanc / jaunie · ressemblante */
    function matchKind(r, qTone, iTone, variant) {
        if (!r || !r.kind) return null;
        if (variant && variant !== 'r0' && (r.kind === 'identique' || r.kind === 'proche' || r.kind === 'recadree')) return {k: 'tournee', sub: variant[0] === 'f' ? 'retournee' : 'tournee', crop: r.kind === 'recadree'};
        if (r.kind === 'recadree') return {k: 'recadree', sub: r.sub === 'zoom' ? 'zoom' : 'recadre'};
        if ((r.kind === 'proche' || r.kind === 'identique' || r.sub === 'couleurs') && qTone && iTone && qTone.kind !== iTone.kind && qTone.kind !== 'inconnu' && iTone.kind !== 'inconnu') {
            const changed = qTone.kind === 'couleur' ? iTone.kind : qTone.kind;
            return {k: 'ton', sub: changed === 'nb' ? 'nb' : 'jaunie'};
        }
        if (r.kind === 'identique' || r.kind === 'proche') return {k: 'meme', sub: r.sub || ''};
        return {k: 'ressemblante', sub: r.sub || ''};
    }

    /** temps « 1:12 » ; « 1:12,5 » si demandé */
    function mmss(t, dec = false) {
        if (!Number.isFinite(t)) return '–';
        const m = Math.floor(t / 60), s = t - m * 60;
        return `${m}:${String(Math.floor(s)).padStart(2, '0')}${dec ? ',' + Math.floor((s % 1) * 10) : ''}`;
    }
    function parseTime(v) {
        const s = String(v ?? '').trim().replace(',', '.'); if (!s) return null;
        const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(s); if (!m) return null;
        return (Number(m[1] || 0) * 60) + Number(m[2]);
    }

    return {gray, resize, integrals, zeroMean, placeZoom, sharpness, sharpest, inPoly, polyMask, bbox, polyArea, hex, hsl, colorName, dominantColors, dotScreen,
        rgb2lab, edgeProfiles, matchEdges, WORDS, PHRASES, completions, fold, PRINT_TYPES, printType, dateClues, dateWindow: window_, searchWords, searchLinks,
        DIHEDRAL, dihedral, undoDihedralRect, tone, matchKind, mmss, parseTime};
});
