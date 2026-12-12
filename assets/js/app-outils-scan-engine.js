/* LCNDA — 📠 🔦 📏 Les calculs du Scanner de documents, du Révélateur d'acte et de « Mesurer sur une image » (sans page ni réseau).
 * window.LCNDA_SCAN (aussi require() dans Node pour les essais : tests/test-outils-scan.js). L'écran : heritage-outils-scan.js.
 * Une image = {width, height, data} (RGBA 0–255, comme un ImageData) ; les coins sont relatifs (0–1), dans l'ordre
 * haut gauche, haut droit, bas droit, bas gauche.
 *  - Scanner : findCorners (le document sur un fond : seuil d'Otsu, la tache qui contient le centre, son enveloppe, le plus grand
 *    quadrilatère), warp (homographie, la même idée que la perspective de la Retouche), flattenPage (la courbure d'une double page :
 *    les bords haut et bas remis droits colonne par colonne), findGutter / splitAt (la reliure, deux pages), adaptiveBW (seuil
 *    adaptatif de Sauvola : noir et blanc lisible même avec un éclairage inégal), grayLevels, rotate90.
 *  - Révélateur : reveal(image, réglages, {verso}) — séparer encre et taches (le papier estimé puis divisé), encre pâlie,
 *    verso qui transparaît (avec la photo du verso en miroir, sinon une estimation), décorrélation des couleurs (façon DStretch),
 *    canaux (R, V, B, composantes principales), fausses couleurs, inversion.
 *  - Mesure : dist, polyLength, polyArea, angleAt, calibrate, toUnit, compound (12 toises 3 pieds 4 pouces).
 *    Les unités anciennes viennent de l'app (LCNDA_AUTREFOIS.regions(), heritage-calendar-more.js) : rien n'est recopié ici.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_SCAN = api;
})(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const mk = (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)});
    const copy = img => ({width: img.width, height: img.height, data: new Uint8ClampedArray(img.data)});

    /* ═════════ Outils communs ═════════ */
    function lum(img) {
        const n = img.width * img.height, g = new Float32Array(n), d = img.data;
        for (let p = 0, i = 0; p < n; p++, i += 4) g[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        return g;
    }
    function fromGray(g, w, h) {
        const o = mk(w, h), d = o.data;
        for (let p = 0, i = 0; p < g.length; p++, i += 4) { const v = g[p]; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
        return o;
    }
    /** réduit l'image (moyenne des points) pour que le plus grand côté fasse au plus max */
    function scaleTo(img, max) {
        const W = img.width, H = img.height, k = max / Math.max(W, H);
        if (k >= 1) return img;
        const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), o = mk(w, h), s = img.data, d = o.data;
        for (let y = 0; y < h; y++) {
            const y0 = Math.floor(y * H / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * H / h));
            for (let x = 0; x < w; x++) {
                const x0 = Math.floor(x * W / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * W / w));
                let r = 0, g = 0, b = 0, a = 0, n = 0;
                for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const i = (yy * W + xx) * 4; r += s[i]; g += s[i + 1]; b += s[i + 2]; a += s[i + 3]; n++; }
                const j = (y * w + x) * 4; d[j] = r / n; d[j + 1] = g / n; d[j + 2] = b / n; d[j + 3] = a / n;
            }
        }
        return o;
    }
    /** un point de l'image entre les pixels (bilinéaire), écrit dans out[oi..oi+3] ; hors de l'image : blanc */
    function sample(img, sx, sy, out, oi) {
        const W = img.width, H = img.height, s = img.data;
        if (sx < -1 || sy < -1 || sx > W || sy > H) { out[oi] = out[oi + 1] = out[oi + 2] = out[oi + 3] = 255; return; }
        const x0 = Math.floor(sx), y0 = Math.floor(sy), fx = sx - x0, fy = sy - y0;
        const xa = clamp(x0, 0, W - 1), xb = clamp(x0 + 1, 0, W - 1), ya = clamp(y0, 0, H - 1), yb = clamp(y0 + 1, 0, H - 1);
        const a = (ya * W + xa) * 4, b = (ya * W + xb) * 4, c = (yb * W + xa) * 4, d = (yb * W + xb) * 4;
        for (let k = 0; k < 4; k++) out[oi + k] = (s[a + k] * (1 - fx) + s[b + k] * fx) * (1 - fy) + (s[c + k] * (1 - fx) + s[d + k] * fx) * fy;
    }
    /** agrandit ou réduit un tableau de valeurs (w × h) en W × H (bilinéaire) */
    function resizeField(f, w, h, W, H) {
        const o = new Float32Array(W * H);
        for (let y = 0; y < H; y++) {
            const sy = clamp((y + 0.5) * h / H - 0.5, 0, h - 1), y0 = Math.floor(sy), y1 = Math.min(h - 1, y0 + 1), fy = sy - y0;
            for (let x = 0; x < W; x++) {
                const sx = clamp((x + 0.5) * w / W - 0.5, 0, w - 1), x0 = Math.floor(sx), x1 = Math.min(w - 1, x0 + 1), fx = sx - x0;
                o[y * W + x] = (f[y0 * w + x0] * (1 - fx) + f[y0 * w + x1] * fx) * (1 - fy) + (f[y1 * w + x0] * (1 - fx) + f[y1 * w + x1] * fx) * fy;
            }
        }
        return o;
    }
    /** moyenne sur un carré de côté 2r+1 (image intégrale) */
    function boxBlur(g, w, h, r) {
        if (r < 1) return Float32Array.from(g);
        const I = new Float64Array((w + 1) * (h + 1)), o = new Float32Array(w * h);
        for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + row; } }
        for (let y = 0; y < h; y++) {
            const ya = Math.max(0, y - r), yb = Math.min(h, y + r + 1);
            for (let x = 0; x < w; x++) {
                const xa = Math.max(0, x - r), xb = Math.min(w, x + r + 1);
                o[y * w + x] = (I[yb * (w + 1) + xb] - I[ya * (w + 1) + xb] - I[yb * (w + 1) + xa] + I[ya * (w + 1) + xa]) / ((yb - ya) * (xb - xa));
            }
        }
        return o;
    }
    /** le plus clair d'un voisinage (2r+1), en deux passes */
    function maxFilter(g, w, h, r) {
        const t = new Float32Array(w * h), o = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let i = Math.max(0, x - r), e = Math.min(w - 1, x + r); i <= e; i++) { const v = g[y * w + i]; if (v > m) m = v; } t[y * w + x] = m; }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let m = 0; for (let j = Math.max(0, y - r), e = Math.min(h - 1, y + r); j <= e; j++) { const v = t[j * w + x]; if (v > m) m = v; } o[y * w + x] = m; }
        return o;
    }
    /** le seuil d'Otsu de valeurs 0–255 */
    function otsu(g) {
        const hist = new Float64Array(256); for (let i = 0; i < g.length; i++) hist[clamp(Math.round(g[i]), 0, 255)]++;
        let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
        let sB = 0, wB = 0, best = 0, t = 127; const n = g.length;
        for (let i = 0; i < 256; i++) {
            wB += hist[i]; if (!wB) continue; const wF = n - wB; if (!wF) break;
            sB += i * hist[i]; const mB = sB / wB, mF = (sum - sB) / wF, v = wB * wF * (mB - mF) * (mB - mF);
            if (v > best) { best = v; t = i; }
        }
        return t;
    }
    /** la valeur sous laquelle se trouve une part q (0–1) des valeurs */
    function quantile(g, q, step = 1) {
        const hist = new Float64Array(256); let n = 0;
        for (let i = 0; i < g.length; i += step) { hist[clamp(Math.round(g[i]), 0, 255)]++; n++; }
        let acc = 0; for (let i = 0; i < 256; i++) { acc += hist[i]; if (acc >= q * n) return i; }
        return 255;
    }
    const dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

    /* ═════════ 📠 Scanner : trouver le document ═════════ */
    const DEFAULT_CORNERS = [[0.03, 0.03], [0.97, 0.03], [0.97, 0.97], [0.03, 0.97]];
    function hull(pts) { // enveloppe convexe (chaîne monotone)
        const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        if (p.length < 3) return p;
        const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
        const lo = [], up = [];
        for (const q of p) { while (lo.length >= 2 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
        for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
        lo.pop(); up.pop(); return lo.concat(up);
    }
    function polyArea(pts) { let s = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
    /** les 4 coins rangés : haut gauche, haut droit, bas droit, bas gauche */
    function orderCorners(q) {
        const cx = q.reduce((s, p) => s + p[0], 0) / q.length, cy = q.reduce((s, p) => s + p[1], 0) / q.length;
        const byAngle = q.slice().sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx)); // sens des aiguilles (y vers le bas)
        let k = 0; byAngle.forEach((p, i) => { if (p[0] + p[1] < byAngle[k][0] + byAngle[k][1]) k = i; });
        return [0, 1, 2, 3].map(i => byAngle[(k + i) % 4]);
    }
    /**
     * findCorners(image) → {corners: [[x, y]×4] relatifs, found, score} : le document (plus clair ou plus foncé que le fond) qui
     * contient le centre de la photo. found = false : pas de bord net, les coins sont posés près des bords de la photo.
     */
    function findCorners(img) {
        const s = scaleTo(img, 320), w = s.width, h = s.height;
        const g = boxBlur(lum(s), w, h, 1), t = otsu(g);
        let on = 0, nn = 0;
        for (let y = Math.floor(h * 0.4); y < Math.ceil(h * 0.6); y++) for (let x = Math.floor(w * 0.4); x < Math.ceil(w * 0.6); x++) { on += g[y * w + x] > t ? 1 : 0; nn++; }
        const bright = on * 2 >= nn, m = new Uint8Array(w * h);
        for (let p = 0; p < m.length; p++) m[p] = (g[p] > t) === bright ? 1 : 0;
        // les trous fins (la reliure foncée d'une double page, un pli) sont bouchés : les deux pages restent une seule tache
        const gap = Math.max(2, Math.round(Math.max(w, h) * 0.035)), fillRuns = (len, at) => { let last = -1; for (let i = 0; i < len; i++) if (m[at(i)]) { if (last >= 0 && i - last > 1 && i - last - 1 <= gap) for (let j = last + 1; j < i; j++) m[at(j)] = 2; last = i; } };
        for (let y = 0; y < h; y++) fillRuns(w, x => y * w + x);
        for (let x = 0; x < w; x++) fillRuns(h, y => y * w + x);
        // le point de départ : le plus proche du centre dans la bonne classe
        let seed = -1;
        for (let r = 0; r < Math.max(w, h) / 2 && seed < 0; r++) for (let dy = -r; dy <= r && seed < 0; dy++) for (let dx = -r; dx <= r; dx++) {
            const x = (w >> 1) + dx, y = (h >> 1) + dy; if (x < 0 || y < 0 || x >= w || y >= h) continue; if (m[y * w + x]) { seed = y * w + x; break; }
        }
        const none = {corners: DEFAULT_CORNERS.map(p => p.slice()), found: false, score: 0};
        if (seed < 0) return none;
        const c = new Uint8Array(w * h), stack = [seed]; c[seed] = 1; let count = 0;
        const minX = new Int32Array(h).fill(-1), maxX = new Int32Array(h).fill(-1);
        while (stack.length) {
            const p = stack.pop(), x = p % w, y = (p - x) / w; count++;
            if (minX[y] < 0 || x < minX[y]) minX[y] = x; if (x > maxX[y]) maxX[y] = x;
            if (x > 0 && m[p - 1] && !c[p - 1]) { c[p - 1] = 1; stack.push(p - 1); }
            if (x < w - 1 && m[p + 1] && !c[p + 1]) { c[p + 1] = 1; stack.push(p + 1); }
            if (y > 0 && m[p - w] && !c[p - w]) { c[p - w] = 1; stack.push(p - w); }
            if (y < h - 1 && m[p + w] && !c[p + w]) { c[p + w] = 1; stack.push(p + w); }
        }
        if (count < 0.08 * w * h) return none;
        const pts = []; for (let y = 0; y < h; y++) if (minX[y] >= 0) { pts.push([minX[y], y], [maxX[y] + 1, y], [minX[y], y + 1], [maxX[y] + 1, y + 1]); }
        let H = hull(pts);
        if (H.length > 44) { const k = H.length / 44; H = Array.from({length: 44}, (_, i) => H[Math.floor(i * k)]); }
        if (H.length < 4) return none;
        let best = 0, bq = null; const n = H.length;
        for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let cc = b + 1; cc < n; cc++) for (let d = cc + 1; d < n; d++) {
            const ar = polyArea([H[a], H[b], H[cc], H[d]]); if (ar > best) { best = ar; bq = [H[a], H[b], H[cc], H[d]]; }
        }
        if (!bq) return none;
        const q = orderCorners(bq).map(([x, y]) => [clamp(x / w, 0, 1), clamp(y / h, 0, 1)]);
        let span = 0; for (let y = 0; y < h; y++) if (minX[y] >= 0) span += maxX[y] - minX[y] + 1; // les lignes d'écriture (trous dans la tache) comptent
        const fill = span / Math.max(1, best); // le document remplit bien son quadrilatère : bord net
        const whole = best > 0.97 * w * h; // tout est de la même couleur : pas de bord trouvé
        return {corners: q, found: !whole && fill > 0.8, score: Math.round(clamp(fill, 0, 1) * 100) / 100};
    }

    /* ═════════ 📠 Remettre à plat (perspective) ═════════ */
    function solve8(A, B) { // élimination de Gauss avec pivot
        const n = 8, M = A.map((r, i) => [...r, B[i]]);
        for (let c = 0; c < n; c++) {
            let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
            [M[c], M[p]] = [M[p], M[c]]; const v = M[c][c] || 1e-12;
            for (let r = 0; r < n; r++) { if (r === c) continue; const f = M[r][c] / v; if (!f) continue; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
        }
        return M.map((r, i) => r[n] / (r[i] || 1e-12));
    }
    /** l'homographie qui envoie 4 points sur 4 points : x' = (a x + b y + c) / (g x + h y + 1) */
    function homography(from, to) {
        const A = [], B = [];
        for (let i = 0; i < 4; i++) { const [x, y] = from[i], [X, Y] = to[i]; A.push([x, y, 1, 0, 0, 0, -x * X, -y * X]); B.push(X); A.push([0, 0, 0, x, y, 1, -x * Y, -y * Y]); B.push(Y); }
        return solve8(A, B);
    }
    const project = (m, x, y) => { const w = m[6] * x + m[7] * y + 1; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
    /** la taille du document remis à plat (en pixels), d'après ses côtés */
    function warpSize(corners, W, H, max = 2400) {
        const p = corners.map(([x, y]) => [x * W, y * H]);
        let w = Math.max(dist(p[0], p[1]), dist(p[3], p[2])), h = Math.max(dist(p[0], p[3]), dist(p[1], p[2]));
        const k = Math.min(1, max / Math.max(w, h, 1)); w = Math.max(8, Math.round(w * k)); h = Math.max(8, Math.round(h * k));
        return [w, h];
    }
    /** le quadrilatère des 4 coins (relatifs) remis en rectangle outW × outH */
    function warp(img, corners, outW, outH) {
        const W = img.width, H = img.height;
        if (!outW || !outH) [outW, outH] = warpSize(corners, W, H);
        const m = homography([[0, 0], [outW, 0], [outW, outH], [0, outH]], corners.map(([x, y]) => [x * W, y * H]));
        const o = mk(outW, outH), d = o.data;
        for (let y = 0; y < outH; y++) for (let x = 0; x < outW; x++) { const [sx, sy] = project(m, x + 0.5, y + 0.5); sample(img, sx - 0.5, sy - 0.5, d, (y * outW + x) * 4); }
        return o;
    }
    function crop(img, x, y, w, h) {
        x = clamp(Math.round(x), 0, img.width - 1); y = clamp(Math.round(y), 0, img.height - 1); w = clamp(Math.round(w), 1, img.width - x); h = clamp(Math.round(h), 1, img.height - y);
        const o = mk(w, h); for (let r = 0; r < h; r++) o.data.set(img.data.subarray(((y + r) * img.width + x) * 4, ((y + r) * img.width + x + w) * 4), r * w * 4);
        return o;
    }
    /** un quart de tour (turns = 1 : vers la droite) */
    function rotate90(img, turns = 1) {
        const t = ((turns % 4) + 4) % 4; if (!t) return img;
        const W = img.width, H = img.height, o = t === 2 ? mk(W, H) : mk(H, W), s = img.data, d = o.data, ow = o.width;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const [nx, ny] = t === 1 ? [H - 1 - y, x] : t === 2 ? [W - 1 - x, H - 1 - y] : [y, W - 1 - x];
            const i = (y * W + x) * 4, j = (ny * ow + nx) * 4; d[j] = s[i]; d[j + 1] = s[i + 1]; d[j + 2] = s[i + 2]; d[j + 3] = s[i + 3];
        }
        return o;
    }
    function smooth1(a, r) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { let s = 0, n = 0; for (let j = Math.max(0, i - r); j <= Math.min(a.length - 1, i + r); j++) { s += a[j]; n++; } o[i] = s / n; } return o; }
    function median1(a, r) { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i++) { const v = []; for (let j = Math.max(0, i - r); j <= Math.min(a.length - 1, i + r); j++) v.push(a[j]); v.sort((x, y) => x - y); o[i] = v[v.length >> 1]; } return o; }
    /**
     * flattenPage(image) → {img, changed, top, bottom} : une double page de registre photographiée ouverte bombe vers la reliure ;
     * son bord du haut et son bord du bas (le fond plus foncé au-dessus et au-dessous) sont remis droits, colonne par colonne.
     */
    function flattenPage(img, {band = 0.3} = {}) {
        const W = img.width, H = img.height, g = lum(img), t = otsu(g), lim = Math.round(H * band), run = Math.max(2, Math.round(H / 200));
        const paper = (x, y) => { for (let k = 0; k < run; k++) { const yy = y + k; if (yy < 0 || yy >= H || g[yy * W + x] <= t) return false; } return true; };
        const paperUp = (x, y) => { for (let k = 0; k < run; k++) { const yy = y - k; if (yy < 0 || yy >= H || g[yy * W + x] <= t) return false; } return true; };
        let top = new Float32Array(W), bot = new Float32Array(W);
        for (let x = 0; x < W; x++) {
            let y = 0; while (y < lim && !paper(x, y)) y++; top[x] = y >= lim ? 0 : y;
            let z = H - 1; while (z > H - 1 - lim && !paperUp(x, z)) z--; bot[x] = z <= H - 1 - lim ? H : z + 1;
        }
        const r = Math.max(2, Math.round(W / 40));
        top = smooth1(median1(top, r), r); bot = smooth1(median1(bot, r), r);
        let tmax = 0, bmin = H; for (let x = 0; x < W; x++) { if (top[x] > tmax) tmax = top[x]; if (bot[x] < bmin) bmin = bot[x]; }
        if (tmax < 2 && bmin > H - 2) return {img, changed: false, top, bottom: bot};
        const o = mk(W, H), d = o.data;
        for (let x = 0; x < W; x++) { const a = top[x], b = Math.max(a + 4, bot[x]); for (let y = 0; y < H; y++) sample(img, x, a + (y + 0.5) / H * (b - a) - 0.5, d, (y * W + x) * 4); }
        return {img: o, changed: true, top, bottom: bot};
    }
    /** findGutter(image) → {x (0–1), sure} : la reliure d'une double page, la bande verticale la plus foncée au milieu */
    function findGutter(img) {
        const W = img.width, H = img.height, g = lum(img), col = new Float32Array(W);
        const y0 = Math.floor(H * 0.1), y1 = Math.ceil(H * 0.9);
        for (let x = 0; x < W; x++) { let s = 0; for (let y = y0; y < y1; y++) s += g[y * W + x]; col[x] = s / Math.max(1, y1 - y0); }
        const sm = smooth1(col, Math.max(1, Math.round(W / 120)));
        let best = Math.round(W / 2); for (let x = Math.floor(W * 0.35); x < Math.ceil(W * 0.65); x++) if (sm[x] < sm[best]) best = x;
        const sorted = Array.from(sm).sort((a, b) => a - b), med = sorted[sorted.length >> 1] || 1;
        return {x: best / W, sure: (med - sm[best]) / Math.max(1, med) > 0.08};
    }
    /** deux pages : à gauche et à droite de x (0–1) */
    function splitAt(img, fx) { const x = clamp(Math.round(img.width * fx), 1, img.width - 1); return [crop(img, 0, 0, x, img.height), crop(img, x, 0, img.width - x, img.height)]; }
    /** niveaux de gris, du plus foncé (1 %) au plus clair (99 %) */
    function grayLevels(img) {
        const g = lum(img), lo = quantile(g, 0.01, 3), hi = Math.max(lo + 10, quantile(g, 0.99, 3));
        for (let i = 0; i < g.length; i++) g[i] = clamp((g[i] - lo) * 255 / (hi - lo), 0, 255);
        return fromGray(g, img.width, img.height);
    }
    /**
     * adaptiveBW(image, {force, size}) : noir et blanc lisible (seuil de Sauvola) — chaque point comparé à son voisinage.
     * force 0–100 (plus haut : plus de blanc, les taches pâles partent), size : la taille du voisinage en % du plus grand côté.
     */
    function adaptiveBW(img, {force = 30, size = 3} = {}) {
        const W = img.width, H = img.height, g = lum(img), r = Math.max(4, Math.round(Math.max(W, H) * size / 200)), k = 0.05 + clamp(force, 0, 100) / 100 * 0.45;
        const I = new Float64Array((W + 1) * (H + 1)), I2 = new Float64Array((W + 1) * (H + 1));
        for (let y = 0; y < H; y++) { let a = 0, b = 0; for (let x = 0; x < W; x++) { const v = g[y * W + x]; a += v; b += v * v; const j = (y + 1) * (W + 1) + x + 1; I[j] = I[j - W - 1] + a; I2[j] = I2[j - W - 1] + b; } }
        const o = mk(W, H), d = o.data;
        for (let y = 0; y < H; y++) {
            const ya = Math.max(0, y - r), yb = Math.min(H, y + r + 1);
            for (let x = 0; x < W; x++) {
                const xa = Math.max(0, x - r), xb = Math.min(W, x + r + 1), n = (yb - ya) * (xb - xa);
                const A = yb * (W + 1) + xb, B = ya * (W + 1) + xb, C = yb * (W + 1) + xa, D = ya * (W + 1) + xa;
                const m = (I[A] - I[B] - I[C] + I[D]) / n, v = Math.max(0, (I2[A] - I2[B] - I2[C] + I2[D]) / n - m * m), sd = Math.sqrt(v);
                const thr = m * (1 + k * (sd / 128 - 1)), p = y * W + x, ink = g[p] < thr && g[p] < 235;
                const i = p * 4; d[i] = d[i + 1] = d[i + 2] = ink ? 0 : 255; d[i + 3] = 255;
            }
        }
        return o;
    }
    /** toute la chaîne d'une page du scanner → une ou deux images : {corners, rot, flatten, split, gutter, mode, force} */
    function processPage(img, o = {}) {
        let out = warp(img, o.corners || DEFAULT_CORNERS, ...(o.size || warpSize(o.corners || DEFAULT_CORNERS, img.width, img.height, o.max || 2400)));
        if (o.rot) out = rotate90(out, o.rot);
        if (o.flatten) out = flattenPage(out).img;
        let pages = [out];
        if (o.split) pages = splitAt(out, o.gutter > 0.2 && o.gutter < 0.8 ? o.gutter : findGutter(out).x);
        if (o.mode === 'gray') pages = pages.map(grayLevels);
        else if (o.mode === 'bw') pages = pages.map(p => adaptiveBW(p, {force: o.force ?? 30}));
        return pages;
    }

    /* ═════════ 🔦 Révélateur ═════════ */
    /** le papier (sans l'écriture) : le plus clair de chaque voisinage, adouci ; calculé petit puis agrandi */
    function paperOf(ch, W, H) {
        const k = Math.min(1, 300 / Math.max(W, H)), w = Math.max(4, Math.round(W * k)), h = Math.max(4, Math.round(H * k));
        const s = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const x0 = Math.floor(x * W / w), x1 = Math.max(x0 + 1, Math.floor((x + 1) * W / w)), y0 = Math.floor(y * H / h), y1 = Math.max(y0 + 1, Math.floor((y + 1) * H / h));
            let m = 0; for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const v = ch[yy * W + xx]; if (v > m) m = v; } s[y * w + x] = m;
        }
        const r = Math.max(2, Math.round(Math.max(w, h) * 0.025));
        const bg = boxBlur(maxFilter(s, w, h, r), w, h, r);
        return resizeField(bg, w, h, W, H);
    }
    const channels = img => { const n = img.width * img.height, d = img.data, c = [new Float32Array(n), new Float32Array(n), new Float32Array(n)]; for (let p = 0, i = 0; p < n; p++, i += 4) { c[0][p] = d[i]; c[1][p] = d[i + 1]; c[2][p] = d[i + 2]; } return c; };
    /** séparer l'encre et les taches : chaque couleur divisée par le papier estimé → {ink (papier blanc), stains (le papier seul)} */
    function separate(img) {
        const W = img.width, H = img.height, c = channels(img), bg = c.map(ch => paperOf(ch, W, H));
        const ink = mk(W, H), st = mk(W, H);
        for (let p = 0, i = 0; p < W * H; p++, i += 4) {
            for (let k = 0; k < 3; k++) { ink.data[i + k] = clamp(c[k][p] * 255 / Math.max(24, bg[k][p]), 0, 255); st.data[i + k] = bg[k][p]; }
            ink.data[i + 3] = st.data[i + 3] = 255;
        }
        return {ink, stains: st};
    }
    /** une luminance changée (0–255) posée sur les couleurs d'une image */
    function setLum(img, L0, L1) {
        const d = img.data;
        for (let p = 0, i = 0; p < L0.length; p++, i += 4) {
            const a = L0[p], b = L1[p];
            if (a < 12) { d[i] = d[i + 1] = d[i + 2] = b; continue; }
            const k = b / a; d[i] = clamp(d[i] * k, 0, 255); d[i + 1] = clamp(d[i + 1] * k, 0, 255); d[i + 2] = clamp(d[i + 2] * k, 0, 255);
        }
        return img;
    }
    /** encre pâlie : l'écriture foncée sur un papier blanc, les traits faibles renforcés (amount 0–100) */
    function fadedInk(img, amount = 60) {
        const L = lum(img), n = L.length, dk = new Float32Array(n);
        for (let p = 0; p < n; p++) dk[p] = 255 - L[p];
        const floor = quantile(dk, 0.5, 2) + 2, hi = Math.max(floor + 12, quantile(dk, 0.995, 2)), gam = 1 - clamp(amount, 0, 100) / 100 * 0.55;
        const L1 = new Float32Array(n);
        for (let p = 0; p < n; p++) { const t = clamp((dk[p] - floor) / (hi - floor), 0, 1); L1[p] = 255 * (1 - Math.pow(t, gam)); }
        return setLum(img, L, L1);
    }
    /** miroir gauche ↔ droite, mis à la taille W × H et décalé de (dx, dy) en % : la photo du verso posée sur le recto */
    function versoOn(verso, W, H, dx = 0, dy = 0) {
        const o = mk(W, H), d = o.data, vw = verso.width, vh = verso.height, ox = dx / 100 * W, oy = dy / 100 * H;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) sample(verso, (W - 1 - x - ox + 0.5) * vw / W - 0.5, (y - oy + 0.5) * vh / H - 0.5, d, (y * W + x) * 4);
        return o;
    }
    /**
     * le verso qui transparaît : avec la photo du verso (en miroir), ce qui suit ses traits et reste pâle est éclairci ;
     * sans elle, une estimation : les traits pâles (moins foncés que la vraie écriture) partent vers le papier. amount 0–100.
     */
    function removeBleed(img, amount = 70, verso = null, {dx = 0, dy = 0} = {}) {
        const W = img.width, H = img.height, L = lum(img), n = L.length, a = clamp(amount, 0, 100) / 100, d = new Float32Array(n);
        for (let p = 0; p < n; p++) d[p] = 1 - L[p] / 255; // l'image est déjà sur papier blanc (séparée des taches)
        const L1 = new Float32Array(n);
        if (verso) {
            const v = separate(versoOn(verso, W, H, dx, dy)).ink, Lv = lum(v), dv = new Float32Array(n);
            for (let p = 0; p < n; p++) dv[p] = 1 - Lv[p] / 255;
            const ratios = []; for (let p = 0; p < n; p += 3) if (dv[p] > 0.25 && d[p] > 0.02) ratios.push(d[p] / dv[p]);
            ratios.sort((x, y) => x - y); const beta = clamp(ratios.length ? ratios[Math.floor(ratios.length * 0.4)] : 0.3, 0.05, 0.85);
            for (let p = 0; p < n; p++) {
                const e = beta * dv[p]; let x = d[p];
                if (e > 0.02 && x < e * 1.6 + 0.06) x = Math.max(0, x - a * Math.min(x, e * 1.35 + 0.03));
                L1[p] = 255 * (1 - x);
            }
        } else {
            const vals = []; for (let p = 0; p < n; p += 2) if (d[p] > 0.05) vals.push(d[p] * 255);
            const tb = vals.length > 20 ? otsu(Float32Array.from(vals)) / 255 : 0.35;
            const e0 = tb * 0.75, e1 = tb * 1.08;
            for (let p = 0; p < n; p++) { const x = d[p], w = x <= e0 ? 0 : x >= e1 ? 1 : (x - e0) / (e1 - e0); L1[p] = 255 * (1 - (x * w + x * (1 - a) * (1 - w))); }
        }
        return setLum(img, L, L1);
    }
    /** valeurs et vecteurs propres d'une matrice 3 × 3 symétrique (Jacobi) */
    function eig3(S) {
        const a = S.map(r => r.slice()), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
        for (let it = 0; it < 60; it++) {
            let p = 0, q = 1; if (Math.abs(a[0][2]) > Math.abs(a[p][q])) { p = 0; q = 2; } if (Math.abs(a[1][2]) > Math.abs(a[p][q])) { p = 1; q = 2; }
            if (Math.abs(a[p][q]) < 1e-9) break;
            const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
            for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
            for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
            for (let k = 0; k < 3; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
        }
        const vals = [a[0][0], a[1][1], a[2][2]], order = [0, 1, 2].sort((i, j) => vals[j] - vals[i]);
        return {values: order.map(i => vals[i]), vectors: order.map(i => [v[0][i], v[1][i], v[2][i]])}; // vectors[k] : le k-ième vecteur propre
    }
    const toYuv = (r, g, b) => [0.299 * r + 0.587 * g + 0.114 * b, -0.14713 * r - 0.28886 * g + 0.436 * b, 0.615 * r - 0.51499 * g - 0.10001 * b];
    const fromYuv = (y, u, v) => [y + 1.13983 * v, y - 0.39465 * u - 0.5806 * v, y + 2.03211 * u];
    function stats(img, space) {
        const d = img.data, n = img.width * img.height, step = Math.max(1, Math.floor(n / 60000)), m = [0, 0, 0], S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let k = 0;
        const conv = space === 'yuv' ? toYuv : (r, g, b) => [r, g, b];
        for (let p = 0; p < n; p += step) { const x = conv(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); for (let i = 0; i < 3; i++) m[i] += x[i]; k++; }
        for (let i = 0; i < 3; i++) m[i] /= k;
        for (let p = 0; p < n; p += step) { const x = conv(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] += (x[i] - m[i]) * (x[j] - m[j]); }
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) S[i][j] /= Math.max(1, k - 1);
        return {mean: m, cov: S, conv};
    }
    /** décorrélation des couleurs (façon DStretch) : les couleurs presque pareilles (encre effacée sur papier jauni) écartées. amount 0–100 */
    function dstretch(img, {space = 'rgb', amount = 60} = {}) {
        const {mean, cov, conv} = stats(img, space), {values, vectors: V} = eig3(cov), target = 30 + clamp(amount, 0, 100) * 0.5;
        const s = values.map(l => target / Math.sqrt(Math.max(l, 0.5)));
        const T = [0, 1, 2].map(i => [0, 1, 2].map(j => V[0][i] * s[0] * V[0][j] + V[1][i] * s[1] * V[1][j] + V[2][i] * s[2] * V[2][j]));
        const back = space === 'yuv' ? fromYuv : (a, b, c) => [a, b, c], aim = space === 'yuv' ? [128, 0, 0] : [128, 128, 128];
        const o = mk(img.width, img.height), d = img.data, od = o.data;
        for (let p = 0, i = 0; p < img.width * img.height; p++, i += 4) {
            const x = conv(d[i], d[i + 1], d[i + 2]), c = [x[0] - mean[0], x[1] - mean[1], x[2] - mean[2]];
            const y = [0, 1, 2].map(r => T[r][0] * c[0] + T[r][1] * c[1] + T[r][2] * c[2] + aim[r]), rgb = back(y[0], y[1], y[2]);
            od[i] = clamp(rgb[0], 0, 255); od[i + 1] = clamp(rgb[1], 0, 255); od[i + 2] = clamp(rgb[2], 0, 255); od[i + 3] = 255;
        }
        return o;
    }
    /** un seul canal en gris, étiré : r, g, b ou une composante principale pc1, pc2, pc3 (souvent l'encre effacée dans pc2) */
    function channel(img, ch) {
        const n = img.width * img.height, d = img.data, g = new Float32Array(n);
        if (/^pc[123]$/.test(ch)) {
            const {mean, cov} = stats(img, 'rgb'), vec = eig3(cov).vectors[Number(ch[2]) - 1];
            for (let p = 0, i = 0; p < n; p++, i += 4) g[p] = (d[i] - mean[0]) * vec[0] + (d[i + 1] - mean[1]) * vec[1] + (d[i + 2] - mean[2]) * vec[2];
            let lo = Infinity, hi = -Infinity; const sorted = Array.from(g.filter((_, i) => i % 7 === 0)).sort((a, b) => a - b);
            lo = sorted[Math.floor(sorted.length * 0.01)] ?? -1; hi = sorted[Math.floor(sorted.length * 0.99)] ?? 1; if (hi - lo < 1e-3) hi = lo + 1;
            // le papier (le plus fréquent) clair : on retourne si besoin
            const med = sorted[sorted.length >> 1] ?? 0, flip = (med - lo) < (hi - med);
            for (let p = 0; p < n; p++) { const t = clamp((g[p] - lo) / (hi - lo), 0, 1); g[p] = 255 * (flip ? 1 - t : t); }
            return fromGray(g, img.width, img.height);
        }
        const k = {r: 0, g: 1, b: 2}[ch] ?? 1;
        for (let p = 0; p < n; p++) g[p] = d[p * 4 + k];
        const lo = quantile(g, 0.01, 3), hi = Math.max(lo + 8, quantile(g, 0.99, 3));
        for (let p = 0; p < n; p++) g[p] = clamp((g[p] - lo) * 255 / (hi - lo), 0, 255);
        return fromGray(g, img.width, img.height);
    }
    const PALETTES = {
        thermal: [[0, 0, 0, 0], [0.25, 50, 0, 150], [0.5, 210, 0, 90], [0.75, 255, 150, 0], [1, 255, 255, 210]],
        rainbow: [[0, 40, 0, 140], [0.2, 0, 90, 255], [0.4, 0, 200, 170], [0.6, 120, 220, 0], [0.8, 255, 170, 0], [1, 220, 0, 0]],
        ink: [[0, 0, 0, 90], [0.35, 0, 70, 200], [0.6, 120, 200, 255], [1, 255, 255, 240]],
    };
    /** fausses couleurs : chaque gris remplacé par une couleur d'une palette (thermal, rainbow, ink) */
    function falseColor(img, pal = 'thermal') {
        const P = PALETTES[pal] || PALETTES.thermal, g = lum(img), lo = quantile(g, 0.01, 3), hi = Math.max(lo + 8, quantile(g, 0.99, 3)), o = mk(img.width, img.height), d = o.data;
        for (let p = 0, i = 0; p < g.length; p++, i += 4) {
            const t = clamp((g[p] - lo) / (hi - lo), 0, 1); let k = 1; while (k < P.length - 1 && P[k][0] < t) k++;
            const a = P[k - 1], b = P[k], f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
            d[i] = a[1] + (b[1] - a[1]) * f; d[i + 1] = a[2] + (b[2] - a[2]) * f; d[i + 2] = a[3] + (b[3] - a[3]) * f; d[i + 3] = 255;
        }
        return o;
    }
    function invert(img) { const o = copy(img), d = o.data; for (let i = 0; i < d.length; i += 4) { d[i] = 255 - d[i]; d[i + 1] = 255 - d[i + 1]; d[i + 2] = 255 - d[i + 2]; } return o; }
    /** les réglages du Révélateur, nettoyés (projet enregistré, essais) */
    function cleanRecipe(r = {}) {
        const n = (v, a, b, d) => (Number.isFinite(Number(v)) ? clamp(Math.round(Number(v)), a, b) : d);
        return {stains: !!r.stains, show: r.show === 'stains' ? 'stains' : 'ink', faded: n(r.faded, 0, 100, 0), bleed: n(r.bleed, 0, 100, 0), dx: n(r.dx, -20, 20, 0), dy: n(r.dy, -20, 20, 0),
            dstretch: n(r.dstretch, 0, 100, 0), space: r.space === 'yuv' ? 'yuv' : 'rgb', channel: ['r', 'g', 'b', 'pc1', 'pc2', 'pc3'].includes(r.channel) ? r.channel : '',
            false: PALETTES[r.false] ? r.false : '', invert: !!r.invert};
    }
    /** reveal(image, réglages, {verso}) : la chaîne du Révélateur, toujours dans le même ordre */
    function reveal(img, recipe, {verso = null} = {}) {
        const r = cleanRecipe(recipe);
        let out = copy(img);
        if (r.stains || r.faded || r.bleed) { const s = separate(out); if (r.stains && r.show === 'stains') return s.stains; out = s.ink; }
        if (r.bleed) out = removeBleed(out, r.bleed, verso, {dx: r.dx, dy: r.dy});
        if (r.faded) out = fadedInk(out, r.faded);
        if (r.dstretch) out = dstretch(out, {space: r.space, amount: r.dstretch});
        if (r.channel) out = channel(out, r.channel);
        if (r.false) out = falseColor(out, r.false);
        if (r.invert) out = invert(out);
        return out;
    }

    /* ═════════ 📏 Mesure ═════════ */
    const polyLength = (pts, closed = false) => { let s = 0; for (let i = 1; i < pts.length; i++) s += dist(pts[i - 1], pts[i]); if (closed && pts.length > 2) s += dist(pts[pts.length - 1], pts[0]); return s; };
    /** l'angle en b (degrés, 0–180) entre ba et bc */
    function angleAt(a, b, c) { const u = [a[0] - b[0], a[1] - b[1]], v = [c[0] - b[0], c[1] - b[1]], d = Math.hypot(...u) * Math.hypot(...v); return d ? Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / d, -1, 1)) * 180 / Math.PI : 0; }
    /** étalonnage : deux points (pixels de l'image) et leur longueur connue (en mètres) → mètres par pixel */
    const calibrate = (a, b, meters) => { const p = dist(a, b); return p > 0 && meters > 0 ? meters / p : 0; };
    const METRIC = [{id: 'mm', label: 'mm', kind: 'long', value: 0.001}, {id: 'cm', label: 'cm', kind: 'long', value: 0.01}, {id: 'm', label: 'm', kind: 'long', value: 1}, {id: 'km', label: 'km', kind: 'long', value: 1000},
        {id: 'm2', label: 'm²', kind: 'surf', value: 1}, {id: 'a', label: 'a', kind: 'surf', value: 100}, {id: 'ha', label: 'ha', kind: 'surf', value: 10000}];
    /** la mesure d'une forme : {kind: 'long' | 'surf' | 'angle', base (m, m² ou degrés), px} */
    function measure(shape, mpp) {
        const p = shape.pts || [];
        if (shape.t === 'angle') return {kind: 'angle', base: p.length >= 3 ? angleAt(p[0], p[1], p[2]) : 0};
        if (shape.t === 'area') { const a = p.length >= 3 ? polyArea(p) : 0; return {kind: 'surf', px: a, base: a * mpp * mpp, perimeter: polyLength(p, true) * mpp}; }
        const l = polyLength(p); return {kind: 'long', px: l, base: l * mpp};
    }
    const toUnit = (base, unit) => (unit && unit.value ? base / unit.value : base);
    /** compound(1.95 + 0.33, [toise, pied, pouce]) → [{unit, n}] : « 1 toise 1 pied » (le dernier arrondi au dixième) */
    function compound(base, units) {
        const us = units.filter(u => u && u.value > 0).slice().sort((a, b) => b.value - a.value), out = []; let rest = base;
        us.forEach((u, i) => {
            if (i === us.length - 1) { const n = Math.round(rest / u.value * 10) / 10; if (n || !out.length) out.push({unit: u, n}); return; }
            const n = Math.floor(rest / u.value + 1e-9); if (n > 0) { out.push({unit: u, n}); rest -= n * u.value; }
        });
        return out;
    }

    return {clamp, mk, copy, lum, fromGray, scaleTo, boxBlur, otsu, quantile, hull, polyArea, orderCorners, findCorners, DEFAULT_CORNERS, homography, project, warpSize, warp, crop, rotate90,
        flattenPage, findGutter, splitAt, grayLevels, adaptiveBW, processPage, paperOf, separate, fadedInk, versoOn, removeBleed, eig3, dstretch, channel, PALETTES, falseColor, invert, cleanRecipe, reveal,
        dist, polyLength, angleAt, calibrate, METRIC, measure, toUnit, compound};
});
