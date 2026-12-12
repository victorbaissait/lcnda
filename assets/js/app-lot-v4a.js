/* LCNDA — ⚙️ Traitements par lot de fichiers : les étapes v4a (window.LCNDA_LOT_V4A ; aussi require() dans Node pour les essais).
 *  51 🔤 OCR : le texte des images lu sur cet ordinateur (le lecteur Tesseract de l'app : A().loadOcrEngine) ; un fichier .txt dans le ZIP,
 *     ou ajouté à la transcription du média (« ↶ Annuler » le retire). Le moteur se télécharge la 1re fois : l'image, elle, ne part jamais.
 *  52 📐 redresser (angle trouvé par le profil des lignes) et niveaux automatiques (0,5 % des points coupés de chaque côté) ;
 *  53 📖 couper les doubles pages (la reliure cherchée entre 35 et 65 % de la largeur, sinon au milieu) ;
 *  54 👯 doublons d'images (les empreintes LCNDA_IMGPRINT, calculées ici ; le regroupement : LCNDA_BATCH.dupOf) : laissés de côté ou seulement signalés ;
 *  55 🎧 sons : normaliser, raccourcir les blancs, fondus, réduction de bruit (le moteur du son de l'app, ext.audioEngine) ;
 *  56 🔪 netteté (masque flou).
 * Les cartes et l'aperçu sont dans app-lot-engine.js, le travail sur les fichiers dans heritage-lot.js. Essai : tests/test-outils-v4a.js
 */
(function (root, factory) {
    const m = factory();
    if (typeof module === 'object' && module.exports) module.exports = m;
    if (typeof window !== 'undefined') window.LCNDA_LOT_V4A = m;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const i18n = s => { const I = (typeof window !== 'undefined' ? window : globalThis).LCNDA_I18N; return I ? I.t(s) : s; };

    /* ═════ calculs sur des pixels (RGBA) ═════ */
    function grayOf(rgba, w, h) { const g = new Uint8ClampedArray(w * h); for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 1000; return g; }
    /** l'angle (en degrés) qui rend les lignes de texte horizontales : la rotation dont le profil des lignes a le plus de contraste */
    function deskewAngle(gray, w, h, {max = 5, step = 0.25} = {}) {
        let sum = 0; for (let i = 0; i < gray.length; i++) sum += gray[i];
        const thr = Math.min(160, (sum / Math.max(1, gray.length)) * 0.75), pts = [];
        const sx = Math.max(1, Math.floor(w / 400)), sy = Math.max(1, Math.floor(h / 400));
        for (let y = 0; y < h; y += sy) for (let x = 0; x < w; x += sx) if (gray[y * w + x] < thr) pts.push(x, y);
        if (pts.length < 40 || pts.length > 400000) return 0;
        let best = 0, bestScore = -1, base = -1;
        for (let a = -max; a <= max + 1e-9; a += step) {
            const t = Math.tan(a * Math.PI / 180), bins = new Float64Array(h * 2 + 4);
            for (let i = 0; i < pts.length; i += 2) { const yy = Math.round(pts[i + 1] - pts[i] * t) + h; if (yy >= 0 && yy < bins.length) bins[yy]++; }
            let s = 0; for (let i = 1; i < bins.length; i++) { const d = bins[i] - bins[i - 1]; s += d * d; }
            if (Math.abs(a) < 1e-9) base = s;
            if (s > bestScore) { bestScore = s; best = a; }
        }
        return base > 0 && bestScore < base * 1.05 ? 0 : Math.round(best * 100) / 100; // gain trop faible : on ne touche à rien
    }
    /** les niveaux automatiques : les bornes basse et haute (luminosité) après avoir coupé clip (0,5 %) de chaque côté */
    function levelBounds(rgba, clip = 0.005) {
        const hist = new Uint32Array(256); let n = 0;
        for (let i = 0; i < rgba.length; i += 4) { hist[(rgba[i] * 299 + rgba[i + 1] * 587 + rgba[i + 2] * 114) / 1000 | 0]++; n++; }
        const cut = n * clip; let lo = 0, hi = 255, acc = 0;
        for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > cut) { lo = v; break; } }
        acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > cut) { hi = v; break; } }
        return hi - lo < 8 ? {lo: 0, hi: 255} : {lo, hi};
    }
    function applyLevels(rgba, {lo, hi}) {
        if (lo <= 0 && hi >= 255) return rgba;
        const lut = new Uint8ClampedArray(256), k = 255 / Math.max(1, hi - lo);
        for (let v = 0; v < 256; v++) lut[v] = (v - lo) * k;
        for (let i = 0; i < rgba.length; i += 4) { rgba[i] = lut[rgba[i]]; rgba[i + 1] = lut[rgba[i + 1]]; rgba[i + 2] = lut[rgba[i + 2]]; }
        return rgba;
    }
    /** la reliure d'une double page : x (en pixels) ; au milieu si rien de net */
    function splitPoint(gray, w, h) {
        const a = Math.floor(w * 0.35), b = Math.ceil(w * 0.65), mean = new Float64Array(w);
        const sy = Math.max(1, Math.floor(h / 300));
        for (let x = a; x < b; x++) { let s = 0, n = 0; for (let y = 0; y < h; y += sy) { s += gray[y * w + x]; n++; } mean[x] = s / Math.max(1, n); }
        const band = [...mean.slice(a, b)].sort((x, y) => x - y), med = band[band.length >> 1] ?? 0;
        let bx = Math.round(w / 2), dev = 0;
        for (let x = a + 2; x < b - 2; x++) { const v = (mean[x - 2] + mean[x - 1] + mean[x] + mean[x + 1] + mean[x + 2]) / 5, d = Math.abs(v - med); if (d > dev) { dev = d; bx = x; } }
        return dev < 12 ? Math.round(w / 2) : bx;
    }
    /** netteté : masque flou (flou en boîte de rayon r, puis original + amount × (original − flou)) */
    function sharpen(rgba, w, h, amount = 60, radius = 1) {
        const r = clamp(Math.round(radius), 1, 4), k = clamp(amount, 0, 300) / 100; if (!k) return rgba;
        const src = new Uint8ClampedArray(rgba), tmp = new Float32Array(w * h * 3);
        for (let y = 0; y < h; y++) for (let c = 0; c < 3; c++) { let s = 0; for (let x = -r; x <= r; x++) s += src[(y * w + clamp(x, 0, w - 1)) * 4 + c];
            for (let x = 0; x < w; x++) { tmp[(y * w + x) * 3 + c] = s / (2 * r + 1); s += src[(y * w + clamp(x + r + 1, 0, w - 1)) * 4 + c] - src[(y * w + clamp(x - r, 0, w - 1)) * 4 + c]; } }
        for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[(clamp(y, 0, h - 1) * w + x) * 3 + c];
            for (let y = 0; y < h; y++) { const i = (y * w + x) * 4 + c, bl = s / (2 * r + 1); rgba[i] = src[i] + k * (src[i] - bl); s += tmp[(clamp(y + r + 1, 0, h - 1) * w + x) * 3 + c] - tmp[(clamp(y - r, 0, h - 1) * w + x) * 3 + c]; } }
        return rgba;
    }
    /** 🎧 le rack d'effets du moteur du son pour une carte « sons » */
    function soundRack(p, E) {
        const r = [];
        if (p.denoise) r.push(E.newFx('denoise', {reduction: clamp(Number(p.denoise) || 0, 0, 100)}));
        if (p.silences) r.push(E.newFx('silences', {min: clamp(Number(p.silMin) || 2, 0.5, 10), keep: 0.5}));
        if (p.normalize) r.push(E.newFx('normalize', {peak: clamp(Number(p.peak) || -1, -12, 0)}));
        if (p.fade) r.push(E.newFx('fade', {in: clamp(Number(p.fade) || 0, 0, 30), out: clamp(Number(p.fade) || 0, 0, 30)}));
        return r.filter(x => E.FX?.[x.type]);
    }
    /** les langues que le lecteur de texte sait lire (codes Tesseract) */
    const OCR_LANGS = [['fra', 'Français'], ['fra+lat', 'Français et latin'], ['eng', 'Anglais'], ['deu', 'Allemand'], ['ita', 'Italien'], ['spa', 'Espagnol'], ['nld', 'Néerlandais'], ['pol', 'Polonais'], ['por', 'Portugais']];

    /* ═════ dans le navigateur : sur un canvas ═════ */
    const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
    const pixels = c => c.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, c.width, c.height);
    /** 📐 redresser puis niveaux */
    function opAutofix(src, p) {
        let c = src;
        if (p.deskew) {
            const k = Math.min(1, 900 / Math.max(c.width, c.height)), sm = canvas(c.width * k, c.height * k); sm.getContext('2d').drawImage(c, 0, 0, sm.width, sm.height);
            const im = pixels(sm), a = deskewAngle(grayOf(im.data, sm.width, sm.height), sm.width, sm.height, {max: clamp(Number(p.maxAngle) || 5, 1, 10)});
            if (a) { const o = canvas(c.width, c.height), x = o.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, o.width, o.height); x.translate(o.width / 2, o.height / 2); x.rotate(-a * Math.PI / 180); x.imageSmoothingQuality = 'high'; x.drawImage(c, -c.width / 2, -c.height / 2); c = o; }
        }
        if (p.levels && c.width * c.height <= 40e6) { /* au-delà : trop grand pour la mémoire (comme la netteté), niveaux laissés tels quels */ if (c === src) { const o = canvas(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); c = o; } const im = pixels(c); applyLevels(im.data, levelBounds(im.data)); c.getContext('2d').putImageData(im, 0, 0); }
        return c;
    }
    /** 📖 une moitié d'une double page (part 0 : la page de gauche, 1 : de droite ; « droite d'abord » pour le japonais, l'hébreu…) */
    function opSplit(src, p, part = 0) {
        let x = Math.round(src.width / 2);
        if (p.mode !== 'middle') { const k = Math.min(1, 800 / src.width), sm = canvas(src.width * k, src.height * k); sm.getContext('2d').drawImage(src, 0, 0, sm.width, sm.height); x = Math.round(splitPoint(grayOf(pixels(sm).data, sm.width, sm.height), sm.width, sm.height) / k); }
        const left = (p.order === 'rl' ? 1 - part : part) === 0, w = left ? x : src.width - x, o = canvas(w, src.height);
        o.getContext('2d').drawImage(src, left ? 0 : x, 0, w, src.height, 0, 0, w, src.height);
        return o;
    }
    /** 🔪 netteté */
    function opSharpen(src, p) {
        const o = canvas(src.width, src.height), x = o.getContext('2d'); x.drawImage(src, 0, 0);
        if (src.width * src.height > 40e6) return o; // trop grand pour la mémoire : laissé tel quel
        const im = x.getImageData(0, 0, o.width, o.height); sharpen(im.data, o.width, o.height, p.amount, p.radius); x.putImageData(im, 0, 0); return o;
    }
    /** 👯 l'empreinte d'une image (ImageBitmap ou canvas) : LCNDA_IMGPRINT.fromPixels sur l'image ramenée à 512 px */
    function printOf(img) {
        const P = typeof window !== 'undefined' && window.LCNDA_IMGPRINT; if (!P || !img?.width) return null;
        try { const s = P.workSize(img.width, img.height), c = canvas(s.w, s.h); c.getContext('2d').drawImage(img, 0, 0, s.w, s.h); const f = P.fromPixels(pixels(c).data, s.w, s.h, {w: img.width, h: img.height}); return {d: f.d, p: f.p}; }
        catch (_) { return null; }
    }
    /** 🔤 le texte d'une image (canvas ou Blob) ; le lecteur de l'app (Tesseract) */
    async function ocr(img, lang = 'fra') {
        const A = typeof window !== 'undefined' && window.LCNDA_APP;
        if (!A?.loadOcrEngine) throw new Error(i18n('Le lecteur de texte (OCR) n’est pas disponible dans cette version.'));
        const T = await A.loadOcrEngine();
        const r = await T.recognize(img, OCR_LANGS.some(l => l[0] === lang) ? lang : 'fra');
        return String(r?.data?.text || '').replace(/\r/g, '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    return {grayOf, deskewAngle, levelBounds, applyLevels, splitPoint, sharpen, soundRack, OCR_LANGS, opAutofix, opSplit, opSharpen, printOf, ocr};
});
