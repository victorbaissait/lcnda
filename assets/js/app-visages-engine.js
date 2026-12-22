/**
 * 🙈 Visages, aidé — calculs communs (Retouche « 🙈 Flouter les visages, aidé » ; le Montage peut s'en servir aussi).
 *   Tout se passe sur l'ordinateur : JAMAIS en ligne, AUCUNE reconnaissance (on ne cherche pas « qui », seulement « où »),
 *   rien n'est gardé à part les rectangles validés par la personne.
 *   - detect(canvas) : la détection du navigateur (FaceDetector, sur l'ordinateur) si elle existe, sinon des propositions
 *     approximatives d'après les teintes de peau (photos en couleur seulement) ; toujours à vérifier à la main ;
 *   - fromDetect / clean / merge : des cases en % de l'image, agrandies un peu (le flou déborde le visage) ;
 *   - skinCandidates(img) : les zones couleur peau, rondes, d'une taille plausible (calcul pur, aussi pour Node) ;
 *   - apply(img, boxes, mode, amt) : flou, gros pixels ou noir, directement sur les pixels (vrai masquage).
 * Aucune bibliothèque ni modèle téléchargé : rien de tiers ici.  Essai : tests/test-retouche-pro.js.
 *   window.LCNDA_EXT.visages = module.exports = {...}
 */
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const num = (v, d) => { const n = Number(v); return Number.isFinite(n) ? n : d; };
    const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    const MODES = ['blur', 'pixel', 'black'];

    /** une case propre : {id, x, y, w, h (en % de l'image), ok (validée par la personne), src ('auto'|'main')} */
    function clean(list, max = 60) {
        return (Array.isArray(list) ? list : []).filter(isObj).slice(0, max).map((b, i) => {
            const w = clamp(num(b.w, 10), 0.5, 100), h = clamp(num(b.h, 12), 0.5, 100);
            return {id: String(b.id || `v${i}`).replace(/[^\w-]/g, '').slice(0, 12) || `v${i}`, x: clamp(num(b.x, 0), -w / 2, 100 - w / 2), y: clamp(num(b.y, 0), -h / 2, 100 - h / 2), w, h, ok: b.ok === true, src: b.src === 'main' ? 'main' : 'auto'};
        });
    }
    /** cases en pixels (FaceDetector : boundingBox) → % de l'image, agrandies de grow (le flou couvre cheveux et menton) */
    function fromDetect(list, W, H, grow = 0.25) {
        return clean((list || []).map((r, i) => { const bb = r.boundingBox || r, w = bb.width * (1 + grow), h = bb.height * (1 + grow * 1.2); return {id: `v${i}`, x: (bb.x - (w - bb.width) / 2) / W * 100, y: (bb.y - (h - bb.height) / 2) / H * 100, w: w / W * 100, h: h / H * 100, src: 'auto'}; }));
    }
    const area = b => b.w * b.h;
    const inter = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    /** deux cases presque l'une sur l'autre n'en font qu'une (la plus grande) */
    function merge(list, over = 0.5) {
        const out = [];
        [...list].sort((a, b) => area(b) - area(a)).forEach(b => { if (!out.some(o => inter(o, b) > over * Math.min(area(o), area(b)))) out.push(b); });
        return out;
    }
    /** la peau (YCbCr, règle classique, assez large) : 0…1 */
    function skinness(r, g, b) {
        const y = 0.299 * r + 0.587 * g + 0.114 * b, cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b, cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (y < 45 || y > 250) return 0;
        const dcb = Math.max(0, Math.abs(cb - 105) - 18) / 12, dcr = Math.max(0, Math.abs(cr - 152) - 15) / 10;
        return clamp(1 - Math.max(dcb, dcr), 0, 1);
    }
    /** l'image a-t-elle des couleurs (sinon pas de peau à chercher : photo en noir et blanc, sépia léger) */
    function isColour(img) {
        const d = img.data, step = Math.max(4, Math.floor(d.length / 4 / 20000)) * 4; let s = 0, n = 0;
        for (let i = 0; i < d.length; i += step) { s += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); n++; }
        return n > 0 && s / n > 14;
    }
    /** propositions d'après la peau : composantes connexes sur une grille réduite, gardées si rondes, assez pleines, de taille plausible */
    function skinCandidates(img, {maxSide = 160} = {}) {
        const W0 = img.width, H0 = img.height; if (!isColour(img)) return [];
        const k = Math.min(1, maxSide / Math.max(W0, H0)), W = Math.max(4, Math.round(W0 * k)), H = Math.max(4, Math.round(H0 * k)), m = new Uint8Array(W * H), d = img.data;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
            const sx = Math.min(W0 - 1, Math.floor((x + 0.5) / k)), sy = Math.min(H0 - 1, Math.floor((y + 0.5) / k)), i = (sy * W0 + sx) * 4;
            m[y * W + x] = skinness(d[i], d[i + 1], d[i + 2]) > 0.5 ? 1 : 0;
        }
        const lab = new Int32Array(W * H), out = []; let cur = 0;
        for (let p = 0; p < W * H; p++) {
            if (!m[p] || lab[p]) continue; cur++; const st = [p]; lab[p] = cur; let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
            while (st.length) { const q = st.pop(), x = q % W, y = (q - x) / W; n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
                for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; const r = ny * W + nx; if (m[r] && !lab[r]) { lab[r] = cur; st.push(r); } } }
            const bw = x1 - x0 + 1, bh = y1 - y0 + 1, fill = n / (bw * bh), ratio = bh / bw, rel = bw * bh / (W * H);
            if (n >= 12 && fill > 0.45 && ratio > 0.7 && ratio < 2.2 && rel > 0.002 && rel < 0.5) out.push({x: x0 / W * 100, y: y0 / H * 100, w: bw / W * 100, h: bh / H * 100, src: 'auto'});
        }
        return merge(clean(out.map(b => ({...b, x: b.x - b.w * 0.12, y: b.y - b.h * 0.15, w: b.w * 1.24, h: b.h * 1.3}))));
    }
    /** la détection : le navigateur s'il sait (sur l'ordinateur), sinon la peau ; {boxes, how: 'browser'|'skin'|'none'} */
    async function detect(canvas) {
        const W = canvas.width, H = canvas.height;
        if (root.FaceDetector) {
            try { const fd = new root.FaceDetector({fastMode: false, maxDetectedFaces: 40}), found = await fd.detect(canvas); return {boxes: fromDetect(found, W, H), how: 'browser'}; } catch (_) { /* pas disponible sur ce système */ }
        }
        const g = canvas.getContext('2d', {willReadFrequently: true}), img = g.getImageData(0, 0, W, H), boxes = skinCandidates(img);
        return {boxes, how: boxes.length || isColour(img) ? 'skin' : 'none'};
    }
    /** le masquage, sur les pixels mêmes : 'black' (le plus sûr), 'pixel' (gros carrés), 'blur' (flou fort, fait sur des carrés : on ne peut pas « déflouter ») */
    function apply(img, boxes, mode = 'blur', amt = 18) {
        const W = img.width, H = img.height, d = img.data; mode = MODES.includes(mode) ? mode : 'blur';
        for (const b of boxes) {
            const x0 = clamp(Math.floor(b.x / 100 * W), 0, W), y0 = clamp(Math.floor(b.y / 100 * H), 0, H), x1 = clamp(Math.ceil((b.x + b.w) / 100 * W), 0, W), y1 = clamp(Math.ceil((b.y + b.h) / 100 * H), 0, H);
            if (x1 <= x0 || y1 <= y0) continue;
            if (mode === 'black') { for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 0; d[i + 3] = 255; } continue; }
            const blk = Math.max(3, Math.round(Math.max(x1 - x0, y1 - y0) / (mode === 'pixel' ? 9 : 12)));
            // la moyenne par gros carré (le détail est perdu pour de bon)
            const cw = Math.ceil((x1 - x0) / blk), ch = Math.ceil((y1 - y0) / blk), avg = new Float32Array(cw * ch * 3);
            for (let by = 0; by < ch; by++) for (let bx = 0; bx < cw; bx++) { let r = 0, g = 0, bl = 0, n = 0; for (let y = y0 + by * blk; y < Math.min(y1, y0 + (by + 1) * blk); y++) for (let x = x0 + bx * blk; x < Math.min(x1, x0 + (bx + 1) * blk); x++) { const i = (y * W + x) * 4; r += d[i]; g += d[i + 1]; bl += d[i + 2]; n++; } const o = (by * cw + bx) * 3; avg[o] = r / n; avg[o + 1] = g / n; avg[o + 2] = bl / n; }
            for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
                const i = (y * W + x) * 4; let r, g, bl;
                if (mode === 'pixel') { const o = (Math.floor((y - y0) / blk) * cw + Math.floor((x - x0) / blk)) * 3; r = avg[o]; g = avg[o + 1]; bl = avg[o + 2]; }
                else { // flou : les carrés lissés entre eux (bilinéaire), plus fort avec amt
                    const fx = clamp((x - x0) / blk - 0.5, 0, cw - 1), fy = clamp((y - y0) / blk - 0.5, 0, ch - 1), ix = Math.min(cw - 2, Math.floor(fx)), iy = Math.min(ch - 2, Math.floor(fy));
                    if (cw < 2 || ch < 2) { const o = 0; r = avg[o]; g = avg[o + 1]; bl = avg[o + 2]; }
                    else { const kx = fx - ix, ky = fy - iy, at = (xx, yy, c) => avg[(yy * cw + xx) * 3 + c], L = c => (at(ix, iy, c) * (1 - kx) + at(ix + 1, iy, c) * kx) * (1 - ky) + (at(ix, iy + 1, c) * (1 - kx) + at(ix + 1, iy + 1, c) * kx) * ky; r = L(0); g = L(1); bl = L(2); }
                    const mix = clamp(0.55 + amt / 60 * 0.45, 0.55, 1); r = d[i] * (1 - mix) + r * mix; g = d[i + 1] * (1 - mix) + g * mix; bl = d[i + 2] * (1 - mix) + bl * mix;
                    // le reste du détail, brouillé : le visage reste méconnaissable même à faible force
                    if (mix < 1) { const o = (Math.floor((y - y0) / blk) * cw + Math.floor((x - x0) / blk)) * 3; r = (r + avg[o]) / 2; g = (g + avg[o + 1]) / 2; bl = (bl + avg[o + 2]) / 2; }
                }
                d[i] = r; d[i + 1] = g; d[i + 2] = bl;
            }
        }
        return img;
    }
    const api = {MODES, clean, fromDetect, merge, skinness, isColour, skinCandidates, detect, apply};
    if (typeof module === 'object' && module.exports) module.exports = api;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    ext.visages = api;
})(typeof window !== 'undefined' ? window : globalThis);
