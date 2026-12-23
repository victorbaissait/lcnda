/**
 * 🎚️ Retouche plus pro — les calculs (purs : aussi pour Node ; l'écran est dans heritage-retouche-pro.js).
 *   1 plage de couleurs · 2 tracés de Bézier (aplatir, longueur, cercle) · 3 texte sur un tracé · 4 pot de peinture ·
 *   6 déformation libre (perspective, inclinaison, grille) · 7 LUT .cube (lecture et cuisson : celles du montage,
 *   app-outils-v3a-engine.js ; application trilinéaire ici) · 8 noir et blanc réglable · 9 pipette de blanc / gris ·
 *   10 désembuer (canal sombre) · 11 profil sRGB (fait ici, aucun fichier tiers) dans PNG et JPEG, OpenRaster .ora ·
 *   12 peau en un clic (séparation de fréquences) · 14 règles et magnétisme · 15 cadre, passe-partout, légende ·
 *   16 impression en taille réelle · 17 historique sans limite (ce qu'on compacte, ce qu'on range).
 * Images : {width, height, data: Uint8ClampedArray RVBA}.  window.LCNDA_EXT.rtProEngine = module.exports = {...}
 * Essai : tests/test-retouche-pro.js.
 */
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
    const mk = (W, H) => ({width: W, height: H, data: new Uint8ClampedArray(W * H * 4)});
    const copy = im => ({width: im.width, height: im.height, data: new Uint8ClampedArray(im.data)});

    /* ═════════ 1 🎨 plage de couleurs ═════════ */
    const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const c = i / 255; lin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    const fLab = t => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
    /** sRGB (0…255) → Lab (D65) */
    function lab(r, g, b) {
        const R = lin[r | 0], G = lin[g | 0], B = lin[b | 0];
        const x = fLab((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = fLab(0.2126 * R + 0.7152 * G + 0.0722 * B), z = fLab((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
        return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
    }
    /** le masque (0…255 par point) des couleurs proches d'au moins un échantillon « + » et d'aucun « − » ; tol : écart Lab (≈ 0…100) ;
     *  au-delà de tol, une marge douce (fuzz) pour des bords propres */
    function colorRangeMask(img, samples, tol = 30, {fuzz = 0.5} = {}) {
        const N = img.width * img.height, d = img.data, out = new Uint8ClampedArray(N), add = [], sub = [];
        (samples || []).forEach(s => (s.sub ? sub : add).push(lab(s.r, s.g, s.b)));
        if (!add.length) return out;
        const t = Math.max(0.5, tol), soft = Math.max(0.5, t * fuzz), cache = new Map();
        const score = (L, list) => { let best = Infinity; for (const q of list) { const e = Math.hypot(L[0] - q[0], L[1] - q[1], L[2] - q[2]); if (e < best) best = e; } return best <= t ? 1 : best >= t + soft ? 0 : 1 - (best - t) / soft; };
        for (let p = 0; p < N; p++) {
            const i = p * 4, key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; let v = cache.get(key);
            if (v === undefined) { const L = lab(d[i], d[i + 1], d[i + 2]); v = score(L, add); if (v > 0 && sub.length) v *= 1 - score(L, sub); v = Math.round(v * 255); if (cache.size < 200000) cache.set(key, v); }
            out[p] = d[i + 3] ? v : 0;
        }
        return out;
    }
    /** deux masques (0…255) : 'new' | 'add' | 'sub' | 'inter' */
    function maskCombine(a, b, how = 'new') {
        if (how === 'new' || !a) return new Uint8ClampedArray(b);
        const o = new Uint8ClampedArray(b.length);
        for (let i = 0; i < b.length; i++) o[i] = how === 'add' ? Math.max(a[i], b[i]) : how === 'sub' ? Math.max(0, a[i] - b[i]) : Math.min(a[i], b[i]);
        return o;
    }

    /* ═════════ 2 ✒️ tracés de Bézier ═════════
       un tracé : {id, name, closed, nodes: [{x, y, ix, iy, ox, oy}]} en coordonnées relatives (0…1) ; ix/iy : poignée d'entrée, ox/oy : de sortie */
    function pathClean(p) {
        if (!p || typeof p !== 'object') return null;
        const nodes = (Array.isArray(p.nodes) ? p.nodes : []).slice(0, 2000).map(n => { const x = clamp(num(n?.x, 0), -2, 3), y = clamp(num(n?.y, 0), -2, 3); return {x, y, ix: clamp(num(n?.ix, x), -2, 3), iy: clamp(num(n?.iy, y), -2, 3), ox: clamp(num(n?.ox, x), -2, 3), oy: clamp(num(n?.oy, y), -2, 3)}; });
        if (!nodes.length) return null;
        return {id: String(p.id || 'p').replace(/[^\w-]/g, '').slice(0, 16) || 'p', name: String(p.name || 'Tracé').slice(0, 60), closed: !!p.closed && nodes.length > 2, nodes};
    }
    const cub = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
    /** le tracé en points (pixels), assez serrés pour paraître courbe : [[x, y], …] */
    function flatten(path, W = 1, H = 1, step = 2) {
        const P = pathClean(path); if (!P) return [];
        const n = P.nodes, segs = P.closed ? n.length : n.length - 1, out = [[n[0].x * W, n[0].y * H]];
        for (let s = 0; s < segs; s++) {
            const a = n[s], b = n[(s + 1) % n.length], pts = [[a.x * W, a.y * H], [a.ox * W, a.oy * H], [b.ix * W, b.iy * H], [b.x * W, b.y * H]];
            const len = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) + Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]) + Math.hypot(pts[3][0] - pts[2][0], pts[3][1] - pts[2][1]);
            const k = Math.max(1, Math.min(400, Math.ceil(len / step)));
            for (let i = 1; i <= k; i++) { const t = i / k; out.push([cub(pts[0][0], pts[1][0], pts[2][0], pts[3][0], t), cub(pts[0][1], pts[1][1], pts[2][1], pts[3][1], t)]); }
        }
        return out;
    }
    /** longueurs cumulées d'une ligne brisée */
    function cumLen(poly) { const c = [0]; for (let i = 1; i < poly.length; i++) c.push(c[i - 1] + Math.hypot(poly[i][0] - poly[i - 1][0], poly[i][1] - poly[i - 1][1])); return c; }
    /** le point (et la direction, en radians) à la distance s le long de la ligne */
    function pointAt(poly, cum, s) {
        if (poly.length < 2) return {x: poly[0]?.[0] || 0, y: poly[0]?.[1] || 0, a: 0};
        s = clamp(s, 0, cum[cum.length - 1]); let lo = 0, hi = cum.length - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
        const seg = cum[hi] - cum[lo] || 1, t = (s - cum[lo]) / seg, a = poly[lo], b = poly[hi];
        return {x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, a: Math.atan2(b[1] - a[1], b[0] - a[0])};
    }
    /** un cercle (ou une ellipse) en 4 nœuds de Bézier, sens horaire en partant du haut */
    function circlePath(cx, cy, rx, ry = rx) {
        const k = 0.5522847498, P = [[cx, cy - ry, 1, 0], [cx + rx, cy, 0, 1], [cx, cy + ry, -1, 0], [cx - rx, cy, 0, -1]];
        return {id: 'cercle', name: 'Cercle', closed: true, nodes: P.map(([x, y, dx, dy]) => ({x, y, ix: x - dx * k * rx, iy: y - dy * k * ry, ox: x + dx * k * rx, oy: y + dy * k * ry}))};
    }
    /** un arc (demi-cercle du haut) : pour un prénom au-dessus d'un portrait */
    function arcPath(cx, cy, rx, ry = rx) {
        const k = 0.5522847498;
        return {id: 'arc', name: 'Arc', closed: false, nodes: [{x: cx - rx, y: cy, ix: cx - rx, iy: cy, ox: cx - rx, oy: cy - k * ry}, {x: cx, y: cy - ry, ix: cx - k * rx, iy: cy - ry, ox: cx + k * rx, oy: cy - ry}, {x: cx + rx, y: cy, ix: cx + rx, iy: cy - k * ry, ox: cx + rx, oy: cy}]};
    }

    /* ═════════ 3 🔤 texte sur un tracé ═════════
       advances : la largeur de chaque lettre (pixels) ; renvoie, pour chaque lettre, son centre et son angle (ou null : hors du tracé) */
    function layoutOnPath(poly, advances, {start = 0, align = 'left', spacing = 0, closed = false} = {}) {
        const cum = cumLen(poly), L = cum[cum.length - 1] || 0, total = advances.reduce((s, w) => s + w, 0) + spacing * Math.max(0, advances.length - 1);
        let s = align === 'center' ? (L - total) / 2 : align === 'right' ? L - total : 0;
        s += clamp(num(start, 0), -1, 1) * L;
        return advances.map(w => {
            let mid = s + w / 2; s += w + spacing;
            if (closed && L > 0) mid = ((mid % L) + L) % L;
            if (mid < 0 || mid > L) return null;
            const p = pointAt(poly, cum, mid); return {x: p.x, y: p.y, a: p.a};
        });
    }

    /* ═════════ 4 🪣 pot de peinture ═════════
       le masque (1 = à remplir) des points proches (écart ≤ tol sur chaque couche, transparence comprise) de celui cliqué ;
       contiguous : seulement ceux qui le touchent (sinon : tous ceux de la même couleur dans l'image) */
    function floodFill(img, x, y, tol = 32, contiguous = true) {
        const W = img.width, H = img.height, d = img.data, m = new Uint8Array(W * H);
        x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= W || y >= H) return m;
        const i0 = (y * W + x) * 4, r0 = d[i0], g0 = d[i0 + 1], b0 = d[i0 + 2], a0 = d[i0 + 3];
        const near = p => { const i = p * 4; return Math.abs(d[i] - r0) <= tol && Math.abs(d[i + 1] - g0) <= tol && Math.abs(d[i + 2] - b0) <= tol && Math.abs(d[i + 3] - a0) <= tol; };
        if (!contiguous) { for (let p = 0; p < W * H; p++) if (near(p)) m[p] = 1; return m; }
        const st = [[x, y]];
        while (st.length) {
            let [cx, cy] = st.pop(); let p = cy * W + cx;
            while (cx >= 0 && !m[p] && near(p)) { cx--; p--; }
            cx++; p++; let up = false, dn = false;
            while (cx < W && !m[p] && near(p)) {
                m[p] = 1;
                if (cy > 0) { const q = p - W; if (!m[q] && near(q)) { if (!up) { st.push([cx, cy - 1]); up = true; } } else up = false; }
                if (cy < H - 1) { const q = p + W; if (!m[q] && near(q)) { if (!dn) { st.push([cx, cy + 1]); dn = true; } } else dn = false; }
                cx++; p++;
            }
        }
        return m;
    }

    /* ═════════ 6 🔀 déformation libre ═════════ */
    /** l'homographie qui envoie le carré unité (0,0)(1,0)(1,1)(0,1) sur le quadrilatère q (4 points [x, y]) */
    function squareToQuad(q) {
        const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
        if (Math.abs(sx) < 1e-12 && Math.abs(sy) < 1e-12) return [x1 - x0, x2 - x1, x0, y1 - y0, y2 - y1, y0, 0, 0];
        const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
        return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h];
    }
    /** le point (u, v) du carré unité, envoyé par l'homographie */
    function mapH(Hm, u, v) { const [a, b, c, d, e, f, g, h] = Hm, w = g * u + h * v + 1; return [(a * u + b * v + c) / w, (d * u + e * v + f) / w]; }
    /** la boîte (relative) déformée : 'quad' (4 coins : perspective ou inclinaison) ou 'grid' (n × n points, bilinéaire par case) ;
     *  renvoie le maillage de destination (cols+1)×(rows+1) points, en relatif, pour des triangles */
    function warpMesh(warp, div = 12) {
        const w = warp || {}, cols = div, rows = div, pts = [];
        if (w.kind === 'grid' && w.grid?.pts?.length) {
            const n = Math.max(2, Math.round(Math.sqrt(w.grid.pts.length))), G = w.grid.pts;
            const at = (u, v) => { const fx = u * (n - 1), fy = v * (n - 1), ix = Math.min(n - 2, Math.floor(fx)), iy = Math.min(n - 2, Math.floor(fy)), kx = fx - ix, ky = fy - iy, P = (a, b) => G[b * n + a];
                // Catmull-Rom serait plus doux ; le bilinéaire par case suffit à « plaquer » et reste prévisible
                const a = P(ix, iy), b = P(ix + 1, iy), c = P(ix, iy + 1), d = P(ix + 1, iy + 1);
                return [(a[0] * (1 - kx) + b[0] * kx) * (1 - ky) + (c[0] * (1 - kx) + d[0] * kx) * ky, (a[1] * (1 - kx) + b[1] * kx) * (1 - ky) + (c[1] * (1 - kx) + d[1] * kx) * ky]; };
            for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pts.push(at(i / cols, j / rows));
        } else {
            const q = w.q && w.q.length === 4 ? w.q : [[0, 0], [1, 0], [1, 1], [0, 1]], Hm = squareToQuad(q);
            for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) pts.push(mapH(Hm, i / cols, j / rows));
        }
        return {cols, rows, pts};
    }
    /** une grille n × n de départ, sur la boîte */
    function gridOf(box, n = 4) { const pts = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) pts.push([box.x + box.w * i / (n - 1), box.y + box.h * j / (n - 1)]); return {n, pts}; }
    /** les 4 coins de la boîte */
    const quadOf = b => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
    /** incliner : les coins d'un parallélogramme (sx, sy : décalage horizontal du haut, vertical de la droite, en fraction de la boîte) */
    function skewQuad(b, sx = 0, sy = 0) { const dx = sx * b.w, dy = sy * b.h; return [[b.x + dx, b.y], [b.x + b.w + dx, b.y + dy], [b.x + b.w - dx, b.y + b.h + dy], [b.x - dx, b.y + b.h]]; }
    function warpClean(w) {
        if (!w || typeof w !== 'object') return null;
        const P = a => (Array.isArray(a) && a.length === 2 ? [clamp(num(a[0], 0), -3, 4), clamp(num(a[1], 0), -3, 4)] : null);
        const box = w.box && typeof w.box === 'object' ? {x: clamp(num(w.box.x, 0), -1, 2), y: clamp(num(w.box.y, 0), -1, 2), w: clamp(num(w.box.w, 1), 0.001, 3), h: clamp(num(w.box.h, 1), 0.001, 3)} : null; if (!box) return null;
        if (w.kind === 'grid') { const pts = (w.grid?.pts || []).map(P); const n = Math.round(Math.sqrt(pts.length)); if (n < 2 || n > 8 || n * n !== pts.length || pts.some(p => !p)) return null; return {kind: 'grid', box, grid: {n, pts}}; }
        const q = (w.q || []).map(P); if (q.length !== 4 || q.some(p => !p)) return null;
        return {kind: 'quad', box, q, mode: w.mode === 'skew' ? 'skew' : 'persp'};
    }

    /* ═════════ 7 🧪 LUT (.cube) ═════════
       la lecture et la cuisson en grille d'octets viennent du montage (app-outils-v3a-engine.js : parseCube, lutBake, b64) ;
       ici : appliquer la grille {n, data} à une image, en trilinéaire (pas d'escalier), dosée par amt (0…1) */
    function lutApply(img, L, amt = 1) {
        const n = L.n, D = L.data, d = img.data, a = clamp(amt, 0, 1), s = (n - 1) / 255, I = (r, g, b) => ((b * n + g) * n + r) * 3;
        for (let i = 0; i < d.length; i += 4) {
            const fr = d[i] * s, fg = d[i + 1] * s, fb = d[i + 2] * s, r0 = Math.min(n - 2, fr | 0), g0 = Math.min(n - 2, fg | 0), b0 = Math.min(n - 2, fb | 0), kr = fr - r0, kg = fg - g0, kb = fb - b0;
            for (let c = 0; c < 3; c++) {
                const c00 = D[I(r0, g0, b0) + c] * (1 - kr) + D[I(r0 + 1, g0, b0) + c] * kr, c10 = D[I(r0, g0 + 1, b0) + c] * (1 - kr) + D[I(r0 + 1, g0 + 1, b0) + c] * kr;
                const c01 = D[I(r0, g0, b0 + 1) + c] * (1 - kr) + D[I(r0 + 1, g0, b0 + 1) + c] * kr, c11 = D[I(r0, g0 + 1, b0 + 1) + c] * (1 - kr) + D[I(r0 + 1, g0 + 1, b0 + 1) + c] * kr;
                const v = (c00 * (1 - kg) + c10 * kg) * (1 - kb) + (c01 * (1 - kg) + c11 * kg) * kb; d[i + c] = d[i + c] + (v - d[i + c]) * a;
            }
        }
        return img;
    }

    /* ═════════ 8 ⚫ noir et blanc réglable ═════════
       comme Photoshop : gris = min + (moyen − min) × poids de la couleur secondaire + (max − moyen) × poids de la primaire ;
       un gris reste le même gris, quels que soient les poids */
    const BW_KEYS = ['reds', 'yellows', 'greens', 'cyans', 'blues', 'magentas'];
    const BW_PRESETS = {
        defaut: ['Par défaut', {reds: 40, yellows: 60, greens: 40, cyans: 60, blues: 20, magentas: 80}],
        rouge: ['Filtre rouge (ciels sombres)', {reds: 120, yellows: 110, greens: -10, cyans: -50, blues: -50, magentas: 120}],
        jaune: ['Filtre jaune (doux)', {reds: 120, yellows: 110, greens: 40, cyans: -30, blues: 0, magentas: 70}],
        vert: ['Filtre vert (feuillages, peau)', {reds: 40, yellows: 120, greens: 120, cyans: 0, blues: 0, magentas: -10}],
        bleu: ['Filtre bleu (brume)', {reds: 0, yellows: 0, greens: 0, cyans: 110, blues: 120, magentas: 110}],
        contraste: ['Plus de contraste', {reds: 70, yellows: 90, greens: 30, cyans: 40, blues: 0, magentas: 90}],
        infrarouge: ['Infrarouge', {reds: -40, yellows: 235, greens: 144, cyans: -68, blues: -3, magentas: -107}],
    };
    function bwClean(o) {
        const p = o && typeof o === 'object' ? o : {}, w = {};
        BW_KEYS.forEach(k => { w[k] = clamp(Math.round(num(p.w?.[k], BW_PRESETS.defaut[1][k])), -200, 300); });
        const tint = p.tint && typeof p.tint === 'object' && p.tint.on ? {on: true, hue: clamp(num(p.tint.hue, 35), 0, 360), sat: clamp(num(p.tint.sat, 20), 0, 100)} : null;
        return {w, ...(tint ? {tint} : {})};
    }
    function bwGray(r, g, b, W) {
        let mx, md, mn, prim, sec;
        if (r >= g && r >= b) { mx = r; if (g >= b) { md = g; mn = b; sec = W.yellows; } else { md = b; mn = g; sec = W.magentas; } prim = W.reds; }
        else if (g >= r && g >= b) { mx = g; if (r >= b) { md = r; mn = b; sec = W.yellows; } else { md = b; mn = r; sec = W.cyans; } prim = W.greens; }
        else { mx = b; if (r >= g) { md = r; mn = g; sec = W.magentas; } else { md = g; mn = r; sec = W.cyans; } prim = W.blues; }
        return mn + (md - mn) * sec / 100 + (mx - md) * prim / 100;
    }
    /** HSL (h en degrés, s et l de 0 à 1) → RVB 0…255 */
    function hsl(h, s, l) { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2, k = Math.floor(((h % 360) + 360) % 360 / 60); const [r, g, b] = [[c, x, 0], [x, c, 0], [0, c, x], [0, x, c], [x, 0, c], [c, 0, x]][k]; return [(r + m) * 255, (g + m) * 255, (b + m) * 255]; }
    function bwApply(img, opts) {
        const o = bwClean(opts), W = o.w, d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const y = clamp(bwGray(d[i], d[i + 1], d[i + 2], W), 0, 255);
            if (o.tint) { const [r, g, b] = hsl(o.tint.hue, o.tint.sat / 100, y / 255); d[i] = r; d[i + 1] = g; d[i + 2] = b; } else d[i] = d[i + 1] = d[i + 2] = y;
        }
        return img;
    }

    /* ═════════ 9 ⚪ pipette de blanc / gris ═════════
       les gains (R, V, B) qui rendent neutre la couleur prise autour de (x, y) ; 'gray' garde la luminosité, 'white' la porte au blanc */
    function sampleAt(img, x, y, r = 2) {
        const W = img.width, H = img.height, d = img.data; let s = [0, 0, 0], n = 0;
        for (let yy = Math.max(0, Math.floor(y) - r); yy <= Math.min(H - 1, Math.floor(y) + r); yy++) for (let xx = Math.max(0, Math.floor(x) - r); xx <= Math.min(W - 1, Math.floor(x) + r); xx++) { const i = (yy * W + xx) * 4; s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; }
        return n ? s.map(v => v / n) : [128, 128, 128];
    }
    function neutralGains(rgb, mode = 'gray') {
        const [r, g, b] = rgb.map(v => Math.max(1, v)), y = 0.299 * r + 0.587 * g + 0.114 * b, t = mode === 'white' ? 250 : y;
        return [r, g, b].map(v => clamp(t / v, 0.25, 4));
    }
    function gainsApply(img, k) { const d = img.data; for (let i = 0; i < d.length; i += 4) { d[i] *= k[0]; d[i + 1] *= k[1]; d[i + 2] *= k[2]; } return img; }

    /* ═════════ 10 🌫️ désembuer ═════════
       le « canal sombre » (He et al.) : dans une photo nette, chaque petit carré a un point presque noir dans une couleur ;
       le voile relève ce minimum. On estime la lumière du voile (A) et la transmission t, puis J = (I − A) / t + A.
       strength de −100 (ajouter un voile) à 100 (le retirer) ; calcul sur une grille réduite, transmission lissée puis étirée */
    function dehaze(img, strength = 50) {
        const s = clamp(num(strength, 0), -100, 100) / 100; if (!s) return img;
        const W = img.width, H = img.height, d = img.data, bs = Math.max(2, Math.round(Math.max(W, H) / 96)), gw = Math.ceil(W / bs), gh = Math.ceil(H / bs);
        // 1. le minimum de chaque carré (toutes couleurs), et la couleur moyenne des carrés
        const mn = new Float32Array(gw * gh).fill(255), mean = new Float32Array(gw * gh * 3), cnt = new Float32Array(gw * gh);
        for (let y = 0; y < H; y++) { const gy = (y / bs | 0) * gw; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, g = gy + (x / bs | 0), m = Math.min(d[i], d[i + 1], d[i + 2]); if (m < mn[g]) mn[g] = m; mean[g * 3] += d[i]; mean[g * 3 + 1] += d[i + 1]; mean[g * 3 + 2] += d[i + 2]; cnt[g]++; } }
        for (let g = 0; g < gw * gh; g++) for (let c = 0; c < 3; c++) mean[g * 3 + c] /= cnt[g] || 1;
        const minF = a => { const o = new Float32Array(a.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = 255; for (let yy = Math.max(0, y - 1); yy <= Math.min(gh - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(gw - 1, x + 1); xx++) m = Math.min(m, a[yy * gw + xx]); o[y * gw + x] = m; } return o; };
        const dark = minF(mn);
        // 2. la lumière du voile : la moyenne des carrés les plus voilés (1 % des plus hauts canaux sombres)
        const idx = [...dark.keys()].sort((a, b) => dark[b] - dark[a]).slice(0, Math.max(1, Math.round(dark.length * 0.01)));
        const A = [0, 1, 2].map(c => clamp(idx.reduce((sum, g) => sum + mean[g * 3 + c], 0) / idx.length, 60, 255));
        // 3. la transmission (grille), lissée deux fois
        let t = new Float32Array(gw * gh); const Amin = Math.min(...A);
        for (let g = 0; g < t.length; g++) t[g] = 1 - 0.95 * Math.abs(s) * clamp(dark[g] / Amin, 0, 1);
        const blur = a => { const o = new Float32Array(a.length); for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let sum = 0, n = 0; for (let yy = Math.max(0, y - 1); yy <= Math.min(gh - 1, y + 1); yy++) for (let xx = Math.max(0, x - 1); xx <= Math.min(gw - 1, x + 1); xx++) { sum += a[yy * gw + xx]; n++; } o[y * gw + x] = sum / n; } return o; };
        t = blur(blur(t));
        const tAt = (x, y) => { const fx = clamp(x / bs - 0.5, 0, gw - 1), fy = clamp(y / bs - 0.5, 0, gh - 1), ix = Math.min(gw - 2, Math.floor(fx)), iy = Math.min(gh - 2, Math.floor(fy)); if (gw < 2 || gh < 2) return t[0]; const kx = fx - ix, ky = fy - iy; return (t[iy * gw + ix] * (1 - kx) + t[iy * gw + ix + 1] * kx) * (1 - ky) + (t[(iy + 1) * gw + ix] * (1 - kx) + t[(iy + 1) * gw + ix + 1] * kx) * ky; };
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4, tt = Math.max(0.12, tAt(x, y));
            for (let c = 0; c < 3; c++) d[i + c] = s > 0 ? (d[i + c] - A[c]) / tt + A[c] : d[i + c] * tt + A[c] * (1 - tt);
        }
        return img;
    }

    /* ═════════ 12 ✨ peau en un clic ═════════
       séparation de fréquences faite pour toi : les tons (basses fréquences) sont lissés en respectant les contours,
       la texture (hautes fréquences) est gardée ; seulement sur la peau (ou dans le masque donné : les visages) */
    function boxBlurF(src, W, H, ch, r) {
        const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
        for (let y = 0; y < H; y++) for (let c = 0; c < ch; c++) { let s = 0; const row = y * W; for (let x = -r; x <= r; x++) s += src[(row + clamp(x, 0, W - 1)) * ch + c]; for (let x = 0; x < W; x++) { tmp[(row + x) * ch + c] = s / (2 * r + 1); s += src[(row + Math.min(W - 1, x + r + 1)) * ch + c] - src[(row + Math.max(0, x - r)) * ch + c]; } }
        for (let x = 0; x < W; x++) for (let c = 0; c < ch; c++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[(clamp(y, 0, H - 1) * W + x) * ch + c]; for (let y = 0; y < H; y++) { out[(y * W + x) * ch + c] = s / (2 * r + 1); s += tmp[(Math.min(H - 1, y + r + 1) * W + x) * ch + c] - tmp[(Math.max(0, y - r) * W + x) * ch + c]; } }
        return out;
    }
    function skinSmooth(img, amount = 50, {radius = 0, mask = null, skinOnly = true} = {}) {
        const k = clamp(num(amount, 0), 0, 100) / 100; if (!k) return img;
        const W = img.width, H = img.height, d = img.data, N = W * H, r = radius || Math.max(2, Math.round(Math.min(W, H) / 160)), f = new Float32Array(N * 3);
        for (let p = 0; p < N; p++) { f[p * 3] = d[p * 4]; f[p * 3 + 1] = d[p * 4 + 1]; f[p * 3 + 2] = d[p * 4 + 2]; }
        const low = boxBlurF(boxBlurF(f, W, H, 3, r), W, H, 3, r), wide = boxBlurF(boxBlurF(low, W, H, 3, r * 2), W, H, 3, r * 2);
        const V = root.LCNDA_EXT?.visages || (typeof require === 'function' ? (() => { try { return require('./app-visages-engine.js'); } catch (_) { return null; } })() : null);
        const colour = !V || V.isColour(img);
        for (let p = 0; p < N; p++) {
            let w = mask ? mask[p] / 255 : 1;
            if (!mask && skinOnly && colour && V) w = V.skinness(d[p * 4], d[p * 4 + 1], d[p * 4 + 2]);
            if (!w) continue;
            for (let c = 0; c < 3; c++) {
                const q = p * 3 + c, lo = low[q], wd = wide[q], diff = wd - lo, keepEdge = Math.exp(-(diff * diff) / (2 * 22 * 22)); // un contour (œil, lèvre) : on n'y lisse pas
                const lo2 = lo + diff * keepEdge * k, hi = f[q] - lo, out = lo2 + hi * (1 - 0.3 * k);
                d[p * 4 + c] = d[p * 4 + c] + (out - d[p * 4 + c]) * w;
            }
        }
        return img;
    }
    /** un masque (0…255) en ellipses d'après les cases des visages (en %) */
    function ellipseMask(W, H, boxes) {
        const m = new Uint8ClampedArray(W * H);
        for (const b of boxes || []) { const cx = (b.x + b.w / 2) / 100 * W, cy = (b.y + b.h / 2) / 100 * H, rx = b.w / 200 * W, ry = b.h / 200 * H; if (rx < 1 || ry < 1) continue;
            for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(H, Math.ceil(cy + ry)); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(W, Math.ceil(cx + rx)); x++) { const e = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (e < 1) m[y * W + x] = Math.max(m[y * W + x], Math.round(255 * clamp((1 - e) / 0.35, 0, 1))); } }
        return m;
    }

    /* ═════════ 11 🎛️ profil sRGB (ICC v2), fait ici : aucun fichier de profil tiers ═════════ */
    let iccCache = null;
    function srgbIcc() {
        if (iccCache) return iccCache;
        const enc = s => [...s].map(c => c.charCodeAt(0) & 255), tags = [];
        const xyz = (x, y, z) => { const b = new Uint8Array(20), v = new DataView(b.buffer); b.set(enc('XYZ '), 0); [x, y, z].forEach((t, i) => v.setInt32(8 + i * 4, Math.round(t * 65536))); return b; };
        const desc = s => { const a = enc(s), b = new Uint8Array(12 + a.length + 1 + 4 + 4 + 2 + 1 + 67), v = new DataView(b.buffer); b.set(enc('desc'), 0); v.setUint32(8, a.length + 1); b.set(a, 12); return b; };
        const text = s => { const a = enc(s), b = new Uint8Array(8 + a.length + 1); b.set(enc('text'), 0); b.set(a, 8); return b; };
        const N = 1024, curv = new Uint8Array(12 + N * 2), cv = new DataView(curv.buffer); curv.set(enc('curv'), 0); cv.setUint32(8, N);
        for (let i = 0; i < N; i++) { const c = i / (N - 1); cv.setUint16(12 + i * 2, Math.round(65535 * (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)))); }
        tags.push(['desc', desc('sRGB IEC61966-2.1 (LCNDA)')], ['cprt', text('No copyright, use freely (CC0)')], ['wtpt', xyz(0.9505, 1, 1.089)],
            ['rXYZ', xyz(0.4360747, 0.2225045, 0.0139322)], ['gXYZ', xyz(0.3850649, 0.7168786, 0.0971045)], ['bXYZ', xyz(0.1430804, 0.0606169, 0.7141733)], ['rTRC', curv], ['gTRC', curv], ['bTRC', curv]);
        let off = 128 + 4 + tags.length * 12; const place = new Map(), parts = [];
        tags.forEach(([, data]) => { if (place.has(data)) return; place.set(data, off); parts.push([off, data]); off += data.length; off = (off + 3) & ~3; });
        const out = new Uint8Array(off), v = new DataView(out.buffer);
        v.setUint32(0, off); v.setUint32(8, 0x02100000); out.set(enc('mntr'), 12); out.set(enc('RGB '), 16); out.set(enc('XYZ '), 20);
        [2026, 1, 1, 0, 0, 0].forEach((n, i) => v.setUint16(24 + i * 2, n)); out.set(enc('acsp'), 36);
        [0.9642, 1, 0.8249].forEach((t, i) => v.setInt32(68 + i * 4, Math.round(t * 65536)));
        v.setUint32(128, tags.length);
        tags.forEach(([sig, data], i) => { out.set(enc(sig), 132 + i * 12); v.setUint32(136 + i * 12, place.get(data)); v.setUint32(140 + i * 12, data.length); });
        parts.forEach(([o, data]) => out.set(data, o));
        return (iccCache = out);
    }
    let crcT = null;
    function crc32(b, c = 0xffffffff) { if (!crcT) { crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let x = n; for (let k = 0; k < 8; k++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1; crcT[n] = x >>> 0; } } for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 0xff] ^ (c >>> 8); return c; }
    const crc = b => (crc32(b) ^ 0xffffffff) >>> 0;
    function adler32(b) { let a = 1, s = 0; for (let i = 0; i < b.length; i++) { a = (a + b[i]) % 65521; s = (s + a) % 65521; } return ((s << 16) | a) >>> 0; }
    /** un flux zlib « stocké » (sans compression) : lisible par tous, sans bibliothèque */
    function zlibStore(data) {
        const blocks = Math.max(1, Math.ceil(data.length / 65535)), out = new Uint8Array(2 + data.length + blocks * 5 + 4); let o = 0; out[o++] = 0x78; out[o++] = 0x01;
        for (let k = 0; k < blocks; k++) { const a = k * 65535, len = Math.min(65535, data.length - a); out[o++] = k === blocks - 1 ? 1 : 0; out[o++] = len & 255; out[o++] = len >> 8; out[o++] = ~len & 255; out[o++] = (~len >> 8) & 255; out.set(data.subarray(a, a + len), o); o += len; }
        const ad = adler32(data); out[o++] = ad >>> 24; out[o++] = (ad >>> 16) & 255; out[o++] = (ad >>> 8) & 255; out[o++] = ad & 255; return out;
    }
    const be32 = n => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    /** les morceaux d'un PNG : [{type, start, end}] */
    function pngChunks(u8) { const out = []; let p = 8; while (p + 12 <= u8.length) { const len = ((u8[p] << 24) | (u8[p + 1] << 16) | (u8[p + 2] << 8) | u8[p + 3]) >>> 0, type = String.fromCharCode(u8[p + 4], u8[p + 5], u8[p + 6], u8[p + 7]); out.push({type, start: p, end: p + 12 + len}); p += 12 + len; if (type === 'IEND') break; } return out; }
    /** le PNG avec le profil sRGB (iCCP) ; les morceaux de couleur déjà là (sRGB, gAMA, cHRM, iCCP) sont remplacés */
    function pngWithIcc(u8, profile = srgbIcc()) {
        if (!(u8[0] === 0x89 && u8[1] === 0x50)) return u8;
        const ch = pngChunks(u8); if (!ch.length || ch[0].type !== 'IHDR') return u8;
        const name = [...'sRGB'].map(c => c.charCodeAt(0)), z = zlibStore(profile), body = new Uint8Array(4 + name.length + 2 + z.length);
        body.set([0x69, 0x43, 0x43, 0x50], 0); body.set(name, 4); body[4 + name.length] = 0; body[5 + name.length] = 0; body.set(z, 6 + name.length);
        const chunk = new Uint8Array([...be32(body.length - 4), ...body, ...be32(crc(body))]);
        const keep = ch.filter(c => !['sRGB', 'gAMA', 'cHRM', 'iCCP'].includes(c.type)), size = 8 + keep.reduce((s, c) => s + c.end - c.start, 0) + chunk.length, out = new Uint8Array(size);
        out.set(u8.subarray(0, 8)); let o = 8; keep.forEach((c, i) => { out.set(u8.subarray(c.start, c.end), o); o += c.end - c.start; if (i === 0) { out.set(chunk, o); o += chunk.length; } });
        return out;
    }
    /** le JPEG avec le profil (segment APP2 « ICC_PROFILE ») juste après l'en-tête JFIF ; rien si un profil y est déjà */
    function jpegWithIcc(u8, profile = srgbIcc()) {
        if (!(u8[0] === 0xff && u8[1] === 0xd8) || hasIcc(u8)) return u8;
        const sig = [...'ICC_PROFILE'].map(c => c.charCodeAt(0)).concat([0, 1, 1]), len = 2 + sig.length + profile.length; if (len > 65535) return u8;
        let at = 2; if (u8[2] === 0xff && u8[3] === 0xe0) at = 4 + ((u8[4] << 8) | u8[5]);
        const seg = new Uint8Array(2 + len); seg.set([0xff, 0xe2, len >> 8, len & 255]); seg.set(sig, 4); seg.set(profile, 4 + sig.length);
        const out = new Uint8Array(u8.length + seg.length); out.set(u8.subarray(0, at)); out.set(seg, at); out.set(u8.subarray(at), at + seg.length); return out;
    }
    /** le fichier porte-t-il déjà un profil ? (PNG : iCCP ; JPEG : APP2 ICC_PROFILE) */
    function hasIcc(u8) {
        if (u8[0] === 0x89 && u8[1] === 0x50) return pngChunks(u8).some(c => c.type === 'iCCP');
        if (u8[0] === 0xff && u8[1] === 0xd8) { let p = 2; while (p + 4 < u8.length && u8[p] === 0xff && u8[p + 1] !== 0xda) { const len = (u8[p + 2] << 8) | u8[p + 3]; if (u8[p + 1] === 0xe2 && String.fromCharCode(...u8.subarray(p + 4, p + 15)) === 'ICC_PROFILE') return true; p += 2 + len; } }
        return false;
    }

    /* ═════════ 11 🗂 OpenRaster (.ora) : format libre avec calques (GIMP, Krita, MyPaint) ═════════ */
    const ORA_OPS = {'source-over': 'svg:src-over', multiply: 'svg:multiply', screen: 'svg:screen', overlay: 'svg:overlay', darken: 'svg:darken', lighten: 'svg:lighten', 'color-dodge': 'svg:color-dodge', 'color-burn': 'svg:color-burn', 'hard-light': 'svg:hard-light', 'soft-light': 'svg:soft-light', difference: 'svg:difference', exclusion: 'svg:exclusion', hue: 'svg:hue', saturation: 'svg:saturation', color: 'svg:color', luminosity: 'svg:luminosity', lighter: 'svg:plus'};
    const xmlEsc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]));
    /** stack.xml : layers du bas vers le haut [{name, src, x, y, opacity, visible, blend}] (le fichier les liste du haut vers le bas) */
    function oraStack(layers, W, H) {
        return `<?xml version="1.0" encoding="UTF-8"?>\n<image version="0.0.5" w="${W | 0}" h="${H | 0}" xres="72" yres="72"><stack>`
            + [...layers].reverse().map(l => `<layer name="${xmlEsc(l.name)}" src="${xmlEsc(l.src)}" x="${l.x | 0}" y="${l.y | 0}" opacity="${clamp(num(l.opacity, 1), 0, 1).toFixed(3)}" visibility="${l.visible === false ? 'hidden' : 'visible'}" composite-op="${ORA_OPS[l.blend] || 'svg:src-over'}"/>`).join('')
            + '</stack></image>';
    }
    /** les fichiers de l'archive, dans l'ordre exigé (mimetype d'abord, sans compression) ; pngs : Uint8Array par calque */
    function oraFiles(layers, W, H, {merged, thumb} = {}) {
        const L = layers.map((l, i) => ({...l, src: `data/layer${i}.png`}));
        return [{name: 'mimetype', data: 'image/openraster', store: true}, {name: 'stack.xml', data: oraStack(L, W, H)},
            ...L.map(l => ({name: l.src, data: l.png, store: true})), ...(merged ? [{name: 'mergedimage.png', data: merged, store: true}] : []), ...(thumb ? [{name: 'Thumbnails/thumbnail.png', data: thumb, store: true}] : [])];
    }
    const attr = (s, k) => { const m = new RegExp(`\\s${k}\\s*=\\s*"([^"]*)"`).exec(s) || new RegExp(`\\s${k}\\s*=\\s*'([^']*)'`).exec(s); return m ? m[1].replace(/&(amp|lt|gt|quot|apos);/g, (x, e) => ({amp: '&', lt: '<', gt: '>', quot: '"', apos: "'"}[e])) : null; };
    /** stack.xml lu (sans DOM, sans entités extérieures) → {W, H, layers du bas vers le haut} ; les sous-piles sont aplaties */
    function oraParse(xml) {
        const s = String(xml || ''); if (s.length > 2e6 || /<!DOCTYPE|<!ENTITY/i.test(s)) throw new Error('stack.xml refusé');
        const im = /<image\b[^>]*>/i.exec(s); if (!im) throw new Error('stack.xml illisible');
        const W = Math.round(num(attr(im[0], 'w'), 0)), H = Math.round(num(attr(im[0], 'h'), 0)); if (!(W > 0 && H > 0 && W <= 30000 && H <= 30000)) throw new Error('taille illisible');
        const rev = Object.fromEntries(Object.entries(ORA_OPS).map(([a, b]) => [b, a])), out = [];
        const re = /<layer\b[^>]*>/gi; let m; while ((m = re.exec(s)) && out.length < 500) {
            const t = m[0], src = attr(t, 'src'); if (!src || /(^|\/)\.\.(\/|$)/.test(src) || /^[a-z]+:/i.test(src)) continue;
            out.push({name: (attr(t, 'name') || 'Calque').slice(0, 120), src, x: Math.round(num(attr(t, 'x'), 0)), y: Math.round(num(attr(t, 'y'), 0)), opacity: clamp(num(attr(t, 'opacity'), 1), 0, 1), visible: attr(t, 'visibility') !== 'hidden', blend: rev[attr(t, 'composite-op')] || 'source-over'});
        }
        return {W, H, layers: out.reverse()};
    }

    /* ═════════ 14 📏 règles, repères, magnétisme ═════════ */
    const UNITS = {px: 1, cm: 1 / 2.54, mm: 1 / 25.4};
    /** des graduations : pas « rond » pour qu'il y ait environ un trait tous les minPx points à l'écran ; renvoie [{v (en unités), px (en pixels de l'image), major}] */
    function ticks(lenPx, unit = 'px', dpi = 300, screenK = 1, minPx = 48) {
        const perUnit = unit === 'px' ? 1 : dpi * UNITS[unit], need = minPx / Math.max(1e-6, screenK) / perUnit, steps = [1, 2, 5]; let step = 1;
        for (let e = -3; e < 9; e++) { const s = steps.find(k => k * 10 ** e >= need); if (s) { step = s * 10 ** e; break; } }
        const out = []; for (let v = 0, i = 0; v * perUnit <= lenPx + 1e-6 && i < 2000; v += step / 5, i++) { const major = i % 5 === 0; out.push({v: Math.round(v * 1e6) / 1e6, px: v * perUnit, major}); }
        return out;
    }
    /** l'aimant : la boîte b (relative) déplacée de (dx, dy) s'accroche aux repères, au centre et aux bords si elle en est à moins de thr ;
     *  guides : {v: [x…], h: [y…]} relatifs ; renvoie [dx, dy] corrigés et les lignes accrochées */
    function snapBox(b, dx, dy, guides = {}, thr = 0.012, {center = true, edges = true} = {}) {
        const vx = [...(guides.v || [])], hy = [...(guides.h || [])]; if (center) { vx.push(0.5); hy.push(0.5); } if (edges) { vx.push(0, 1); hy.push(0, 1); }
        const best = (cands, lines) => { let r = null; for (const c of cands) for (const l of lines) { const e = l - c; if (Math.abs(e) <= thr && (!r || Math.abs(e) < Math.abs(r.e))) r = {e, l}; } return r; };
        const x0 = b.x + dx, y0 = b.y + dy, sx = best([x0, x0 + b.w / 2, x0 + b.w], vx), sy = best([y0, y0 + b.h / 2, y0 + b.h], hy);
        return {dx: dx + (sx ? sx.e : 0), dy: dy + (sy ? sy.e : 0), lines: {v: sx ? [sx.l] : [], h: sy ? [sy.l] : []}};
    }

    /* ═════════ 15 🖼️ cadre, passe-partout, légende ═════════ */
    function frameClean(f) {
        if (!f || typeof f !== 'object') return null;
        const col = (v, d) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v.toLowerCase() : d);
        const o = {mat: clamp(num(f.mat, 0), 0, 40), matColor: col(f.matColor, '#f4efe4'), border: clamp(num(f.border, 0), 0, 15), borderColor: col(f.borderColor, '#1a1a1a'), line: !!f.line,
            caption: String(f.caption || '').slice(0, 200), capSize: clamp(num(f.capSize, 3.2), 1, 10), capColor: col(f.capColor, '#222222'), capFont: ['serif', 'sans', 'script'].includes(f.capFont) ? f.capFont : 'serif',
            wm: String(f.wm || '').slice(0, 120), wmPos: ['br', 'bl', 'tr', 'tl', 'c', 'tile'].includes(f.wmPos) ? f.wmPos : 'br', wmSize: clamp(num(f.wmSize, 3), 1, 30), wmOpacity: clamp(num(f.wmOpacity, 45), 5, 100), wmColor: col(f.wmColor, '#ffffff')};
        return o.mat || o.border || o.caption || o.wm ? o : null;
    }
    /** les dimensions : la photo (W × H) dans sa marge, puis la légende, puis le cadre ; tailles en % du plus petit côté */
    function frameLayout(W, H, f) {
        const o = frameClean(f) || {mat: 0, border: 0, caption: '', capSize: 3}, u = Math.min(W, H) / 100, m = Math.round(o.mat * u), b = Math.round(o.border * u);
        const capH = o.caption ? Math.round(o.capSize * u * 2.4) : 0, mb = o.caption ? Math.max(m, capH + Math.round(m * 0.4)) : m;
        const OW = W + 2 * m + 2 * b, OH = H + m + mb + 2 * b;
        return {W: OW, H: OH, photo: {x: b + m, y: b + m, w: W, h: H}, caption: o.caption ? {x: OW / 2, y: b + m + H + (mb - (o.mat ? Math.round(m * 0.15) : 0)) / 2, size: Math.max(6, o.capSize * u)} : null, border: b, mat: m};
    }

    /* ═════════ 16 🖨 impression en taille réelle ═════════ */
    const PAPERS = {A4: [210, 297], A5: [148, 210], A3: [297, 420], letter: [215.9, 279.4], '10x15': [102, 152], '13x18': [127, 178]};
    const PHOTO_SIZES = {'3.5x4.5': [35, 45], '6x9': [60, 90], '9x13': [89, 127], '10x15': [102, 152], '13x18': [127, 178], '15x21': [152, 210], '18x24': [180, 240], '20x30': [203, 305], A4: [210, 297]};
    /** la planche : combien de photos (w × h mm) tiennent sur la page, couchées ou non ; centrées ; renvoie les cases en mm */
    function printPlan({paper = 'A4', landscape = false, photo = '10x15', custom = null, margin = 6, gap = 3, count = 0} = {}) {
        let [PW, PH] = PAPERS[paper] || PAPERS.A4; if (landscape) [PW, PH] = [PH, PW];
        const [w0, h0] = custom && custom[0] > 0 && custom[1] > 0 ? custom : PHOTO_SIZES[photo] || PHOTO_SIZES['10x15'];
        const m = clamp(num(margin, 6), 0, 40), g = clamp(num(gap, 3), 0, 40), fit = (w, h) => { const cols = Math.max(0, Math.floor((PW - 2 * m + g) / (w + g))), rows = Math.max(0, Math.floor((PH - 2 * m + g) / (h + g))); return {cols, rows, n: cols * rows, w, h}; };
        const a = fit(w0, h0), b = fit(h0, w0), best = b.n > a.n ? {...b, rot: true} : {...a, rot: false};
        const n = count > 0 ? Math.min(count, best.n) : best.n, cells = [];
        if (n) { const cols = Math.min(best.cols, n), rows = Math.ceil(n / cols), tw = cols * best.w + (cols - 1) * g, th = rows * best.h + (rows - 1) * g, x0 = (PW - tw) / 2, y0 = (PH - th) / 2;
            for (let i = 0; i < n; i++) { const c = i % cols, r = Math.floor(i / cols); cells.push({x: x0 + c * (best.w + g), y: y0 + r * (best.h + g), w: best.w, h: best.h, rot: best.rot}); } }
        return {page: {w: PW, h: PH}, cells, max: best.n, rot: best.rot, fits: best.n > 0};
    }

    /* ═════════ 17 🕘 historique sans limite ═════════
       les étapes récentes restent telles quelles ; les plus anciennes sont gardées en texte (JSON, bien plus léger) ;
       au-delà du budget, les plus anciennes partent dans la base du navigateur (IndexedDB) et reviennent quand on clique dessus */
    function histPlan(entries, hpos, {live = 40, budget = 64e6} = {}) {
        const pack = [], evict = []; let bytes = 0;
        for (let i = entries.length - 1; i >= 0; i--) {
            const e = entries[i], near = Math.abs(i - hpos) <= live || i >= entries.length - live;
            const size = e.bytes || 0; bytes += size;
            if (!near && !e.packed && !e.stored) pack.push(i);
            if (!near && bytes > budget && !e.stored) evict.push(i);
        }
        return {pack: pack.reverse(), evict: evict.reverse(), bytes};
    }

    const api = {clamp, mk, copy, lab, colorRangeMask, maskCombine, pathClean, flatten, cumLen, pointAt, circlePath, arcPath, layoutOnPath, floodFill,
        squareToQuad, mapH, warpMesh, gridOf, quadOf, skewQuad, warpClean, lutApply, BW_KEYS, BW_PRESETS, bwClean, bwGray, bwApply, hsl, sampleAt, neutralGains, gainsApply,
        dehaze, boxBlurF, skinSmooth, ellipseMask, srgbIcc, crc, adler32, zlibStore, pngChunks, pngWithIcc, jpegWithIcc, hasIcc, ORA_OPS, oraStack, oraFiles, oraParse,
        UNITS, ticks, snapBox, frameClean, frameLayout, PAPERS, PHOTO_SIZES, printPlan, histPlan};
    if (typeof module === 'object' && module.exports) module.exports = api;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.rtProEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);
