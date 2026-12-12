/* LCNDA — 🌄 Photo animée en relief (2,5D) : LE moteur commun du ✂️ Montage vidéo (12) et du 🎞 Studio d'animation (147).
 * Une photo de l'app reçoit une carte de profondeur faite ici, sans rien envoyer (aucune « IA » en ligne) :
 *   - le bas de l'image est plus près que le haut (le sol avance vers nous), le ciel clair du haut part au loin ;
 *   - ce qui est net (détails) est plutôt devant, le flou plutôt derrière ;
 *   - le sujet montré d'un clic (un visage, une personne) passe franchement devant.
 * Puis chaque image du film déplace les pixels selon leur profondeur (parallaxe) : le devant bouge plus que le fond,
 * le travelling avant grossit le devant plus vite. Le trou laissé derrière le sujet est comblé en étirant le fond (pas d'invention).
 * Mémoire bornée : l'image de travail tient dans RELIEF_PIXELS (0,9 Mpx au plus), le rendu suit la taille de travail.
 *   window.LCNDA_EXT.relief25d = module.exports = {MOVES, depthFrom, renderInto, prepare (navigateur), frame (navigateur), depthCanvas, clean}
 */
(function (root) {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const RELIEF_PIXELS = 900000;
    const MOVES = [['right', 'Glisse vers la droite'], ['left', 'Glisse vers la gauche'], ['up', 'Monte'], ['down', 'Descend'], ['in', 'Avance (travelling avant)'], ['out', 'Recule (travelling arrière)'], ['orbit', 'Tourne autour (petit cercle)']];
    /** réglages revérifiés : {on, move, amt (0,1…1), zoom (0…0,5), sx, sy, sr (sujet, parts de l'image ; sr 0 = pas de sujet)} */
    function clean(o) {
        if (!o || typeof o !== 'object') return null; const n = (v, d) => (Number.isFinite(Number(v)) ? Number(v) : d);
        return {on: o.on !== false, move: MOVES.some(m => m[0] === o.move) ? o.move : 'right', amt: clamp(n(o.amt, 0.5), 0.05, 1), zoom: clamp(n(o.zoom, 0.12), 0, 0.5),
            sx: clamp(n(o.sx, 0.5), 0, 1), sy: clamp(n(o.sy, 0.45), 0, 1), sr: clamp(n(o.sr, 0), 0, 0.6)};
    }
    /** flou en boîte (séparable), en place, r pixels, deux passes ≈ gaussien */
    function boxBlur(a, w, h, r) {
        if (r < 1) return a; const tmp = new Float32Array(a.length);
        for (let pass = 0; pass < 2; pass++) {
            for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { tmp[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
            for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { a[y * w + x] = s / (2 * r + 1); s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
        }
        return a;
    }
    /** la profondeur (0 = loin, 1 = près) d'une image RGBA w × h ; subject {x, y, r} en parts de l'image (facultatif) */
    function depthFrom(d, w, h, {subject = null} = {}) {
        const N = w * h, lum = new Float32Array(N), sharp = new Float32Array(N), D = new Float32Array(N);
        for (let i = 0; i < N; i++) lum[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; sharp[i] = Math.abs(4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w]); }
        boxBlur(sharp, w, h, Math.max(2, Math.round(Math.max(w, h) / 40)));
        let mx = 1e-6; for (let i = 0; i < N; i++) if (sharp[i] > mx) mx = sharp[i];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x, v = y / (h - 1 || 1), r = d[i * 4], g = d[i * 4 + 1], b = d[i * 4 + 2];
            const sky = v < 0.5 && lum[i] > 150 && b >= r - 8 ? (0.5 - v) * 1.2 : 0; // un ciel clair (bleuté ou blanc) en haut : au loin
            D[i] = 0.5 * v + 0.38 * Math.sqrt(sharp[i] / mx) - sky;
        }
        if (subject && subject.r > 0) { const sx = subject.x * w, sy = subject.y * h, R = subject.r * Math.max(w, h);
            for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const q = Math.hypot((x - sx) / R, (y - sy) / (R * 1.25)); if (q < 1.6) D[y * w + x] += 0.75 * Math.exp(-q * q * 1.8); } }
        boxBlur(D, w, h, Math.max(2, Math.round(Math.max(w, h) / 70)));
        let lo = Infinity, hi = -Infinity; for (let i = 0; i < N; i++) { if (D[i] < lo) lo = D[i]; if (D[i] > hi) hi = D[i]; }
        const k = hi - lo > 1e-6 ? 1 / (hi - lo) : 0; for (let i = 0; i < N; i++) D[i] = (D[i] - lo) * k;
        return D;
    }
    /** une image du mouvement : src (RGBA w × h), depth, out (RGBA w × h, rempli) ; u de 0 à 1 dans la durée ; o = clean() */
    function renderInto(src, depth, out, w, h, u, o) {
        const s = clean(o) || clean({}), p = clamp(u, 0, 1) * 2 - 1, A = s.amt * 0.045 * Math.max(w, h);
        let dx = 0, dy = 0, z = 0;
        if (s.move === 'right') dx = A * p; else if (s.move === 'left') dx = -A * p; else if (s.move === 'up') dy = -A * p * 0.8; else if (s.move === 'down') dy = A * p * 0.8;
        else if (s.move === 'orbit') { const a = clamp(u, 0, 1) * Math.PI * 2; dx = A * 0.8 * Math.cos(a); dy = A * 0.5 * Math.sin(a); }
        if (s.move === 'in') z = s.zoom * clamp(u, 0, 1) + s.amt * 0.06 * clamp(u, 0, 1); else if (s.move === 'out') z = (s.zoom + s.amt * 0.06) * (1 - clamp(u, 0, 1)); else z = s.zoom * 0.35 * clamp(u, 0, 1);
        const base = 1 + s.amt * 0.06 + Math.max(Math.abs(dx) / w, Math.abs(dy) / h) * 1.1, cx = w / 2, cy = h / 2;
        const S32 = new Uint32Array(src.buffer, src.byteOffset, w * h), O32 = new Uint32Array(out.buffer, out.byteOffset, w * h);
        for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
                // l'image d'arrivée vient d'où ? on suppose la profondeur du point visé, et on corrige deux fois
                let Dq = depth[y * w + x], sx = x, sy = y;
                for (let it = 0; it < 2; it++) {
                    const sc = base * (1 + z * (0.35 + 0.65 * Dq));
                    sx = cx + (x - cx) / sc - dx * (Dq - 0.35); sy = cy + (y - cy) / sc - dy * (Dq - 0.35);
                    const ix = clamp(sx | 0, 0, w - 1), iy = clamp(sy | 0, 0, h - 1); Dq = depth[iy * w + ix];
                }
                O32[y * w + x] = S32[clamp(Math.round(sy), 0, h - 1) * w + clamp(Math.round(sx), 0, w - 1)];
            }
        }
        return out;
    }

    const api = {RELIEF_PIXELS, MOVES, clean, boxBlur, depthFrom, renderInto};
    if (typeof module === 'object' && module.exports) { module.exports = api; return; }
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    /* ── navigateur : préparer une image (une fois, gardée), puis dessiner une image du mouvement ── */
    const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const memo = new Map(); // clé (image + sujet) → préparation ; les 4 dernières seulement
    /** img : <img>, <canvas>, ImageBitmap ; key : pour la garder (nom du fichier) → {w, h, src, depth, cv, out} */
    function prepare(img, {key = '', subject = null, maxPixels = RELIEF_PIXELS} = {}) {
        const iw = img.naturalWidth || img.videoWidth || img.width, ih = img.naturalHeight || img.videoHeight || img.height; if (!iw || !ih) return null;
        const sub = subject && subject.r > 0 ? subject : null, k = key ? `${key}|${sub ? [sub.x, sub.y, sub.r].map(v => v.toFixed(3)).join(',') : '-'}|${maxPixels}` : '';
        if (k && memo.has(k)) { const m = memo.get(k); memo.delete(k); memo.set(k, m); return m; }
        const sc = Math.min(1, Math.sqrt(clamp(maxPixels, 20000, RELIEF_PIXELS) / (iw * ih))), w = Math.max(8, Math.round(iw * sc)), h = Math.max(8, Math.round(ih * sc));
        const c = mk(w, h), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, 0, 0, w, h);
        const id = g.getImageData(0, 0, w, h), depth = depthFrom(id.data, w, h, {subject: sub});
        const P = {w, h, src: id.data, depth, cv: c, out: g.createImageData(w, h)};
        if (k) { memo.set(k, P); while (memo.size > 4) memo.delete(memo.keys().next().value); }
        return P;
    }
    /** une image du mouvement (u de 0 à 1) sur le canvas de la préparation → ce canvas */
    function frame(P, u, o) { renderInto(P.src, P.depth, P.out.data, P.w, P.h, u, o); P.cv.getContext('2d').putImageData(P.out, 0, 0); return P.cv; }
    /** la carte de profondeur en gris (pour la montrer) */
    function depthCanvas(P) { const c = mk(P.w, P.h), g = c.getContext('2d'), id = g.createImageData(P.w, P.h); for (let i = 0; i < P.w * P.h; i++) { const v = Math.round(P.depth[i] * 255); id.data.set([v, v, v, 255], i * 4); } g.putImageData(id, 0, 0); return c; }
    ext.relief25d = {...api, prepare, frame, depthCanvas, forget: () => memo.clear()};
})(typeof window !== 'undefined' ? window : globalThis);
