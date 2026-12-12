/* LCNDA — 🔎 Enquête photo, outils v3b : les calculs (sans page ni réseau ; aussi require() dans Node : tests/test-outils-v3b.js).
 * window.LCNDA_EPO. Une image = {width, height, data} (RGBA 0–255). Les écrans : heritage-enquete-photo-outils.js, heritage-enquete-son.js.
 *  153 🕵 retouche repérée : ela (écart après une nouvelle compression JPEG, par blocs) et cloneZones (des morceaux recopiés ailleurs
 *      dans la même image) — des indices, jamais des preuves (les limites sont écrites à l'écran)
 *  154 📊 histogramme RVB et niveaux : histogram, readHistogram (ce que la courbe laisse penser), autoLevels, levels
 *  155 🔍 déflouter : deconvolve (Richardson-Lucy, flou rond ou bougé), unsharp ; rien n'est inventé, seulement ce que le flou cachait
 *  157 📄 makePdf : un PDF de pages-images avec des liens cliquables (les sources ↗)
 *  158 🎙 enquête sur un son : fft, spectrogram, analyseSound (bruit de fond, ronflement du secteur 50 / 60 Hz, souffle, craquements,
 *      bande passante, coupure nette d'un MP3, silence numérique), SUPPORTS et guessSupports (le support d'origine et ses dates)
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    if (root) root.LCNDA_EPO = api;
})(typeof window !== 'undefined' ? window : null, function () {
    'use strict';
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const mk = (w, h) => ({width: w, height: h, data: new Uint8ClampedArray(w * h * 4)});
    const lumOf = (r, g, b) => 0.299 * r + 0.587 * g + 0.114 * b;
    const W = p => `https://fr.wikipedia.org/wiki/${p}`;

    /* ═════════ 153. ELA et zones recopiées ═════════ */
    /** orig et again (la même image recompressée en JPEG) → {img (l'écart amplifié), mean, cols, rows, block, cells (moyenne par bloc), outliers} */
    function ela(orig, again, {amp = 15, block = 16} = {}) {
        const w = orig.width, h = orig.height, o = mk(w, h), cols = Math.ceil(w / block), rows = Math.ceil(h / block), cells = new Float32Array(cols * rows), cnt = new Uint32Array(cols * rows);
        let sum = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4, e = (Math.abs(orig.data[i] - again.data[i]) + Math.abs(orig.data[i + 1] - again.data[i + 1]) + Math.abs(orig.data[i + 2] - again.data[i + 2])) / 3;
            o.data[i] = Math.abs(orig.data[i] - again.data[i]) * amp; o.data[i + 1] = Math.abs(orig.data[i + 1] - again.data[i + 1]) * amp; o.data[i + 2] = Math.abs(orig.data[i + 2] - again.data[i + 2]) * amp; o.data[i + 3] = 255;
            const c = Math.floor(y / block) * cols + Math.floor(x / block); cells[c] += e; cnt[c]++; sum += e;
        }
        for (let c = 0; c < cells.length; c++) cells[c] /= cnt[c] || 1;
        const mean = sum / (w * h || 1), sorted = Array.from(cells).sort((a, b) => a - b), med = sorted[sorted.length >> 1] || 0;
        const mad = (Array.from(cells).map(v => Math.abs(v - med)).sort((a, b) => a - b)[cells.length >> 1] || 0) * 1.4826 + 0.05;
        const outliers = [];
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const v = cells[r * cols + c], z = (v - med) / mad; if (z > 4 && v > med + 0.6) outliers.push({x: c * block / w, y: r * block / h, w: block / w, h: block / h, z: Math.round(z * 10) / 10}); }
        return {img: o, mean, median: med, cols, rows, block, cells, outliers};
    }
    /** des morceaux identiques à deux endroits de la même image (tampon de duplication, objet recopié) → {groups: [{dx, dy, n, a: [boîtes], b: [boîtes]}]} relatifs */
    function cloneZones(img, {maxSide = 360, block = 8, minDist = 0.06, minPairs = 10, flat = 5} = {}) {
        const k = Math.min(1, maxSide / Math.max(img.width, img.height)), w = Math.max(16, Math.round(img.width * k)), h = Math.max(16, Math.round(img.height * k)), g = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (Math.min(img.height - 1, Math.floor(y / k)) * img.width + Math.min(img.width - 1, Math.floor(x / k))) * 4; g[y * w + x] = lumOf(img.data[i], img.data[i + 1], img.data[i + 2]); }
        const B = block, half = B >> 1, buckets = new Map(), feats = [];
        for (let y = 0; y + B <= h; y += 2) for (let x = 0; x + B <= w; x += 2) {
            let s = 0, s2 = 0; const q = [0, 0, 0, 0];
            for (let yy = 0; yy < B; yy++) for (let xx = 0; xx < B; xx++) { const v = g[(y + yy) * w + x + xx]; s += v; s2 += v * v; q[(yy >= half ? 2 : 0) + (xx >= half ? 1 : 0)] += v; }
            const n = B * B, m = s / n, sd = Math.sqrt(Math.max(0, s2 / n - m * m)); if (sd < flat) continue; // le ciel, un mur uni : tout se ressemble, on ne regarde pas
            const key = [Math.round(m / 6), Math.round(sd / 3), ...q.map(v => Math.round((v / (n / 4) - m) / 4))].join(',');
            const id = feats.length; feats.push({x, y}); const b = buckets.get(key); if (b) b.push(id); else buckets.set(key, [id]);
        }
        const sad = (a, b) => { let s = 0; for (let yy = 0; yy < B; yy++) for (let xx = 0; xx < B; xx++) s += Math.abs(g[(a.y + yy) * w + a.x + xx] - g[(b.y + yy) * w + b.x + xx]); return s / (B * B); };
        const votes = new Map(), md = minDist * Math.max(w, h);
        for (const ids of buckets.values()) {
            if (ids.length < 2 || ids.length > 24) continue; // trop de pareils : une texture répétée (papier peint, tissu), pas une copie
            for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
                const a = feats[ids[i]], b = feats[ids[j]], dx = b.x - a.x, dy = b.y - a.y; if (Math.hypot(dx, dy) < md) continue;
                if (sad(a, b) > 3.5) continue;
                const sx = dx < 0 || (dx === 0 && dy < 0) ? -1 : 1, key = `${Math.round(dx * sx / 2) * 2},${Math.round(dy * sx / 2) * 2}`;
                const v = votes.get(key) || []; v.push(sx > 0 ? [a, b] : [b, a]); votes.set(key, v);
            }
        }
        const groups = [];
        for (const [key, pairs] of votes) {
            if (pairs.length < minPairs) continue; const [dx, dy] = key.split(',').map(Number);
            const box = p => ({x: p.x / w, y: p.y / h, w: B / w, h: B / h});
            groups.push({dx: dx / w, dy: dy / h, n: pairs.length, a: pairs.map(p => box(p[0])), b: pairs.map(p => box(p[1]))});
        }
        return {groups: groups.sort((a, b) => b.n - a.n).slice(0, 6), scanned: feats.length};
    }

    /* ═════════ 154. histogramme et niveaux ═════════ */
    function histogram(img, step = 1) {
        const d = img.data, H = {r: new Uint32Array(256), g: new Uint32Array(256), b: new Uint32Array(256), l: new Uint32Array(256)}; let n = 0;
        for (let p = 0, i = 0; i < d.length; p += step, i = p * 4) { if (d[i + 3] < 8) continue; H.r[d[i]]++; H.g[d[i + 1]]++; H.b[d[i + 2]]++; H.l[Math.round(lumOf(d[i], d[i + 1], d[i + 2]))]++; n++; }
        const st = h => { let s = 0, s2 = 0, mn = -1, mx = 0, gaps = 0; for (let v = 0; v < 256; v++) { s += v * h[v]; s2 += v * v * h[v]; if (h[v]) { if (mn < 0) mn = v; mx = v; } } for (let v = Math.max(0, mn) + 1; v < mx; v++) if (!h[v]) gaps++; const m = n ? s / n : 0; return {mean: m, sd: n ? Math.sqrt(Math.max(0, s2 / n - m * m)) : 0, min: Math.max(0, mn), max: mx, low: n ? h[0] / n : 0, high: n ? h[255] / n : 0, gaps}; };
        return {...H, n, stats: {r: st(H.r), g: st(H.g), b: st(H.b), l: st(H.l)}};
    }
    /** ce que l'histogramme laisse penser → [{k, text, why}] (en français, traduit à l'écran) */
    function readHistogram(h) {
        const S = h.stats, out = [], gray = Math.abs(S.r.mean - S.g.mean) < 2.5 && Math.abs(S.g.mean - S.b.mean) < 2.5;
        if (S.l.low > 0.02 || S.l.high > 0.02) out.push({k: 'clip', text: 'Noirs ou blancs « bouchés » : une partie du détail est perdue (exposition, ou contraste poussé à la retouche).', why: `${Math.round(S.l.low * 100)} % noir pur · ${Math.round(S.l.high * 100)} % blanc pur`});
        const range = S.l.max - S.l.min;
        if (S.l.gaps > 25 && range > 60) out.push({k: 'comb', text: 'Histogramme « en peigne » (des valeurs manquantes à intervalles) : l’image a déjà été étirée en contraste ou en niveaux, souvent par une retouche ou un scan corrigé.', why: `${S.l.gaps} valeurs vides entre ${S.l.min} et ${S.l.max}`});
        if (range < 140 && !S.l.low && !S.l.high) out.push({k: 'flat', text: 'Peu de contraste : photo délavée ou passée ; les niveaux automatiques la rendront plus lisible.', why: `de ${S.l.min} à ${S.l.max}`});
        if (gray) out.push({k: 'bw', text: 'Les trois couleurs sont presque pareilles : photo en noir et blanc (ou numérisée en gris).', why: `R ${Math.round(S.r.mean)} · V ${Math.round(S.g.mean)} · B ${Math.round(S.b.mean)}`});
        else if (S.r.mean > S.g.mean + 4 && S.g.mean > S.b.mean + 4 && Math.abs(S.r.sd - S.b.sd) < 25) out.push({k: 'sepia', text: 'Dominante chaude régulière (rouge > vert > bleu) : virage sépia, jaunissement du papier, ou tirage ancien en couleurs passées.', why: `R ${Math.round(S.r.mean)} · V ${Math.round(S.g.mean)} · B ${Math.round(S.b.mean)}`});
        else if (S.b.mean > S.r.mean + 10) out.push({k: 'cool', text: 'Dominante bleue : lumière du jour à l’ombre, tirage couleur virant au cyan, ou balance des blancs de l’appareil.', why: `B ${Math.round(S.b.mean)} > R ${Math.round(S.r.mean)}`});
        else if (S.r.mean > S.b.mean + 18 && S.g.mean > S.b.mean + 8) out.push({k: 'warm', text: 'Dominante jaune-orange : lumière d’ampoule, ou tirage couleur des années 1970-1980 dont les colorants ont passé.', why: `R ${Math.round(S.r.mean)} · B ${Math.round(S.b.mean)}`});
        if (!out.length) out.push({k: 'ok', text: 'Rien de particulier : histogramme régulier, sans perte ni dominante marquée.', why: ''});
        return out;
    }
    /** niveaux automatiques : le noir et le blanc de chaque couleur (en écartant clip % des pixels) */
    function autoLevels(h, clip = 0.005, each = true) {
        const cut = (hh, q) => { let a = 0; for (let v = 0; v < 256; v++) { a += hh[v]; if (a >= h.n * q) return v; } return 255; };
        const one = hh => ({black: cut(hh, clip), white: Math.max(cut(hh, clip) + 8, cut(hh, 1 - clip)), gamma: 1});
        if (!each) { const L = one(h.l); return {r: L, g: L, b: L}; }
        return {r: one(h.r), g: one(h.g), b: one(h.b)};
    }
    /** lv : {r: {black, white, gamma}, g, b} → l'image corrigée (nouvelle) */
    function levels(img, lv) {
        const o = mk(img.width, img.height), lut = ['r', 'g', 'b'].map(c => { const L = lv[c] || {black: 0, white: 255, gamma: 1}, t = new Uint8ClampedArray(256), span = Math.max(1, L.white - L.black);
            for (let v = 0; v < 256; v++) t[v] = Math.pow(clamp((v - L.black) / span, 0, 1), 1 / (L.gamma || 1)) * 255; return t; });
        for (let i = 0; i < img.data.length; i += 4) { o.data[i] = lut[0][img.data[i]]; o.data[i + 1] = lut[1][img.data[i + 1]]; o.data[i + 2] = lut[2][img.data[i + 2]]; o.data[i + 3] = img.data[i + 3]; }
        return o;
    }

    /* ═════════ 155. déflouter ═════════ */
    function gaussK(sigma) { const r = Math.max(1, Math.ceil(sigma * 3)), k = new Float32Array(2 * r + 1); let s = 0; for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-(i * i) / (2 * sigma * sigma)); s += k[i + r]; } for (let i = 0; i < k.length; i++) k[i] /= s; return {k, r}; }
    /** flou d'un plan : psf {type: 'gauss', sigma} (mise au point) ou {type: 'line', len, angle (°)} (bougé) */
    function conv(a, w, h, psf) {
        const o = new Float32Array(w * h);
        if (psf.type === 'line') {
            const n = Math.max(1, Math.round(psf.len)), ang = (psf.angle || 0) * Math.PI / 180, ux = Math.cos(ang), uy = Math.sin(ang);
            for (let t = 0; t < n; t++) { const s = t - (n - 1) / 2, ox = s * ux, oy = s * uy, x0 = Math.floor(ox), y0 = Math.floor(oy), fx = ox - x0, fy = oy - y0;
                for (let y = 0; y < h; y++) { const ya = clamp(y + y0, 0, h - 1), yb = clamp(y + y0 + 1, 0, h - 1); for (let x = 0; x < w; x++) { const xa = clamp(x + x0, 0, w - 1), xb = clamp(x + x0 + 1, 0, w - 1);
                    o[y * w + x] += ((a[ya * w + xa] * (1 - fx) + a[ya * w + xb] * fx) * (1 - fy) + (a[yb * w + xa] * (1 - fx) + a[yb * w + xb] * fx) * fy) / n; } } }
            return o;
        }
        const {k, r} = gaussK(Math.max(0.3, psf.sigma || 1)), t = new Float32Array(w * h);
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += a[y * w + clamp(x + i, 0, w - 1)] * k[i + r]; t[y * w + x] = s; }
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -r; i <= r; i++) s += t[clamp(y + i, 0, h - 1) * w + x] * k[i + r]; o[y * w + x] = s; }
        return o;
    }
    /** Richardson-Lucy : retrouver ce que le flou a étalé (sans rien inventer) ; iters 5–40 ; renvoie une nouvelle image */
    function deconvolve(img, psf, {iters = 15} = {}) {
        const {width: w, height: h} = img, N = w * h, o = mk(w, h);
        for (let c = 0; c < 3; c++) {
            const obs = new Float32Array(N); for (let p = 0; p < N; p++) obs[p] = img.data[p * 4 + c] + 1;
            let est = Float32Array.from(obs);
            for (let it = 0; it < iters; it++) {
                const cv = conv(est, w, h, psf), ratio = new Float32Array(N); for (let p = 0; p < N; p++) ratio[p] = clamp(obs[p] / Math.max(1e-3, cv[p]), 0.2, 5);
                const corr = conv(ratio, w, h, psf); for (let p = 0; p < N; p++) est[p] = clamp(est[p] * corr[p], 0, 512);
            }
            for (let p = 0; p < N; p++) o.data[p * 4 + c] = est[p] - 1;
        }
        for (let p = 0; p < N; p++) o.data[p * 4 + 3] = img.data[p * 4 + 3];
        return o;
    }
    /** masque flou (netteté simple) : amount 0–3 */
    function unsharp(img, sigma = 1.2, amount = 1) {
        const {width: w, height: h} = img, N = w * h, o = mk(w, h);
        for (let c = 0; c < 3; c++) { const a = new Float32Array(N); for (let p = 0; p < N; p++) a[p] = img.data[p * 4 + c]; const b = conv(a, w, h, {type: 'gauss', sigma}); for (let p = 0; p < N; p++) o.data[p * 4 + c] = a[p] + (a[p] - b[p]) * amount; }
        for (let p = 0; p < N; p++) o.data[p * 4 + 3] = img.data[p * 4 + 3];
        return o;
    }
    /** la netteté d'une image (variance du laplacien) : pour dire « plus net » ou non */
    function sharpness(img) {
        const {width: w, height: h, data: d} = img; let s = 0, s2 = 0, n = 0; const L = (x, y) => lumOf(d[(y * w + x) * 4], d[(y * w + x) * 4 + 1], d[(y * w + x) * 4 + 2]);
        for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const v = L(x - 1, y) + L(x + 1, y) + L(x, y - 1) + L(x, y + 1) - 4 * L(x, y); s += v; s2 += v * v; n++; }
        return n ? s2 / n - (s / n) ** 2 : 0;
    }

    /* ═════════ 157. un PDF de pages-images, avec des liens ═════════ */
    /** pages : [{jpeg: Uint8Array, imgW, imgH, w, h (points), links: [{x, y, w, h (points, depuis le haut à gauche), url}]}] → Uint8Array */
    function makePdf(pages, {title = 'Rapport'} = {}) {
        const enc = new TextEncoder(), parts = [], offs = []; let len = 0;
        const push = x => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
        const pdfStr = s => '(' + String(s).replace(/[^\x20-\x7e]/g, c => ({'é': 'e', 'è': 'e', 'ê': 'e', 'à': 'a', 'â': 'a', 'ç': 'c', 'ô': 'o', 'î': 'i', 'ù': 'u', 'û': 'u', 'É': 'E', '’': "'", '«': '"', '»': '"'}[c] || '')).replace(/[\\()]/g, m => '\\' + m) + ')';
        const okUrl = u => /^https?:\/\/[^\s<>"'\\]+$/i.test(String(u || '')); // les parenthèses (« Histogramme_(imagerie_numérique) ») sont échappées par pdfStr
        const uri = u => String(u).replace(/[^\x21-\x7e]/g, c => encodeURIComponent(c)); // « Répondeur » → R%C3%A9pondeur (pdfStr enlèverait les accents)
        push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
        const nP = pages.length, obj = (n, body) => { offs[n] = len; push(`${n} 0 obj\n`); if (typeof body === 'string') push(body); else body(); push('\nendobj\n'); };
        // 1 catalogue, 2 pages, 3 infos ; puis pour chaque page : page, contenu, image, puis ses liens
        let next = 4; const ids = pages.map(p => { const o = {page: next++, content: next++, image: next++, links: (p.links || []).filter(l => okUrl(l.url)).map(() => next++)}; return o; });
        obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
        obj(2, `<< /Type /Pages /Count ${nP} /Kids [${ids.map(o => `${o.page} 0 R`).join(' ')}] >>`);
        obj(3, `<< /Title ${pdfStr(title)} /Producer (LCNDA) >>`);
        pages.forEach((p, k) => {
            const o = ids[k], links = (p.links || []).filter(l => okUrl(l.url));
            obj(o.page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.w} ${p.h}] /Resources << /XObject << /Im${k} ${o.image} 0 R >> >> /Contents ${o.content} 0 R${links.length ? ` /Annots [${o.links.map(n => `${n} 0 R`).join(' ')}]` : ''} >>`);
            const cs = `q ${p.w} 0 0 ${p.h} 0 0 cm /Im${k} Do Q`;
            obj(o.content, `<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`);
            obj(o.image, () => { push(`<< /Type /XObject /Subtype /Image /Width ${p.imgW} /Height ${p.imgH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`); push(p.jpeg); push('\nendstream'); });
            links.forEach((l, j) => obj(o.links[j], `<< /Type /Annot /Subtype /Link /Rect [${l.x.toFixed(1)} ${(p.h - l.y - l.h).toFixed(1)} ${(l.x + l.w).toFixed(1)} ${(p.h - l.y).toFixed(1)}] /Border [0 0 0] /A << /S /URI /URI ${pdfStr(uri(l.url))} >> >>`));
        });
        const xref = len, n = next;
        push(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i = 1; i < n; i++) push(`${String(offs[i] || 0).padStart(10, '0')} 00000 n \n`);
        push(`trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
        const out = new Uint8Array(len); let at = 0; for (const u of parts) { out.set(u, at); at += u.length; } return out;
    }

    /* ═════════ 158. un enregistrement sonore ═════════ */
    /** FFT sur place (taille puissance de 2) */
    function fft(re, im) {
        const n = re.length;
        for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
        for (let len = 2; len <= n; len <<= 1) { const a = -2 * Math.PI / len, wr = Math.cos(a), wi = Math.sin(a);
            for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const k = i + j + len / 2, tr = re[k] * cr - im[k] * ci, ti = re[k] * ci + im[k] * cr;
                re[k] = re[i + j] - tr; im[k] = im[i + j] - ti; re[i + j] += tr; im[i + j] += ti; const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr; } } }
    }
    const hann = n => { const w = new Float32Array(n); for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1)); return w; };
    /** la puissance de chaque fréquence d'une fenêtre de x à partir de start (taille n) */
    function power(x, start, n, win) { const re = new Float32Array(n), im = new Float32Array(n); for (let i = 0; i < n; i++) re[i] = (x[start + i] || 0) * win[i]; fft(re, im); const p = new Float32Array(n / 2); for (let i = 0; i < n / 2; i++) p[i] = (re[i] * re[i] + im[i] * im[i]) / n; return p; }
    const dB = v => 10 * Math.log10(v + 1e-20);
    /** le spectrogramme : cols colonnes (temps) × size/2 fréquences, en dB → {cols, bins, data: Float32Array, sr, hz (par case)} */
    function spectrogram(x, sr, {size = 1024, cols = 600} = {}) {
        const win = hann(size), n = Math.max(1, Math.min(cols, Math.floor((x.length - size) / (size / 4)) + 1)), bins = size / 2, data = new Float32Array(n * bins), step = Math.max(1, (x.length - size) / Math.max(1, n - 1));
        for (let c = 0; c < n; c++) { const p = power(x, Math.round(c * step), size, win); for (let b = 0; b < bins; b++) data[c * bins + b] = dB(p[b]); }
        return {cols: n, bins, data, sr, hz: sr / size};
    }
    /** ch : les voies (Float32Array, −1…1), sr : fréquence d'échantillonnage → les mesures et des constats */
    function analyseSound(ch, sr, {maxFrames = 500} = {}) {
        const L = ch[0].length, x = new Float32Array(L); ch.forEach(c => { for (let i = 0; i < L; i++) x[i] += c[i] / ch.length; });
        let peak = 0, s2 = 0, dc = 0, clip = 0; for (let i = 0; i < L; i++) { const v = x[i], a = Math.abs(v); if (a > peak) peak = a; s2 += v * v; dc += v; if (a > 0.995) clip++; }
        const out = {duration: L / sr, sr, channels: ch.length, peakDb: dB(peak * peak), rmsDb: dB(s2 / (L || 1)), dc: dc / (L || 1), clip: clip / (L || 1)};
        if (ch.length > 1) { let ab = 0, aa = 0, bb = 0; for (let i = 0; i < L; i += 4) { ab += ch[0][i] * ch[1][i]; aa += ch[0][i] ** 2; bb += ch[1][i] ** 2; } out.stereoCorr = ab / Math.sqrt(aa * bb + 1e-20); }
        const N = 4096, win = hann(N), nF = Math.max(1, Math.min(maxFrames, Math.floor(L / N))), stp = Math.max(N, Math.floor((L - N) / Math.max(1, nF - 1))), frames = [];
        for (let f = 0; f < nF; f++) { const st = Math.min(Math.max(0, L - N), f * stp); let e = 0; for (let i = 0; i < N; i++) e += x[st + i] ** 2; frames.push({st, e: e / N}); }
        const bins = N / 2, hz = sr / N, avg = new Float64Array(bins);
        const spec = frames.map(fr => power(x, fr.st, N, win));
        spec.forEach(p => { for (let b = 0; b < bins; b++) avg[b] += p[b] / spec.length; });
        const digital = frames.filter(f => f.e < 1e-13).length / frames.length; out.digitalSilence = digital;
        const live = frames.map((f, i) => ({...f, i})).filter(f => f.e >= 1e-13).sort((a, b) => a.e - b.e), quiet = live.slice(0, Math.max(1, Math.round(live.length * 0.1)));
        const noise = new Float64Array(bins); quiet.forEach(f => { const p = spec[f.i]; for (let b = 0; b < bins; b++) noise[b] += p[b] / quiet.length; });
        out.silence = frames.filter(f => dB(f.e) < -60).length / frames.length;
        out.noiseDb = quiet.length ? dB(quiet.reduce((s, f) => s + f.e, 0) / quiet.length) : -120;
        // la bande passante : jusqu'où montent les aigus utiles ; une coupure nette (−25 dB en moins de 600 Hz) trahit un MP3 ou un filtre
        const sm = Array.from(avg, (v, b) => { let s = 0, n = 0; for (let j = Math.max(1, b - 4); j <= Math.min(bins - 1, b + 4); j++) { s += avg[j]; n++; } return dB(s / n); });
        const at = f => sm[clamp(Math.round(f / hz), 1, bins - 1)];
        let ref = -Infinity; for (let f = 200; f <= 4000; f += hz) ref = Math.max(ref, at(f));
        let top = 0, low = 0; for (let b = bins - 1; b > 0; b--) if (sm[b] > ref - 55) { top = b * hz; break; }
        for (let b = 1; b < bins; b++) if (sm[b] > ref - 40) { low = b * hz; break; }
        out.bandwidth = Math.round(top); out.lowCut = Math.round(low);
        let cut = null; for (let b = Math.round(3000 / hz); b < bins - Math.round(600 / hz); b++) { const d = sm[b] - sm[b + Math.round(600 / hz)]; if (d > 25 && sm[b] > ref - 50) { cut = Math.round(b * hz); break; } }
        out.sharpCut = cut;
        // souffle : le bruit de fond dans les aigus (4–10 kHz) comparé aux médiums
        const nb = f0 => { let s = 0, n = 0; for (let b = Math.round(f0[0] / hz); b <= Math.min(bins - 1, Math.round(f0[1] / hz)); b++) { s += noise[b]; n++; } return dB(s / (n || 1)); };
        out.hissDb = Math.round(nb([4000, Math.min(10000, sr / 2 - 100)]) - nb([300, 1500]));
        out.noiseHigh = Math.round(nb([4000, Math.min(10000, sr / 2 - 100)]));
        // ronflement du secteur : 50 Hz (Europe…) ou 60 Hz (Amérique du Nord…), avec ses harmoniques ; FFT longue sur les passages calmes
        const NL = 1 << Math.min(16, Math.max(12, Math.floor(Math.log2(sr * 0.5)) + 1)), winL = hann(NL), hzL = sr / NL, quietL = live.slice(0, 6).filter(f => f.st + NL <= L);
        if (quietL.length && L >= NL) {
            const pL = new Float64Array(NL / 2); quietL.forEach(f => { const p = power(x, Math.min(f.st, L - NL), NL, winL); for (let b = 0; b < NL / 2; b++) pL[b] += p[b]; });
            const prom = f0 => { let best = -Infinity; for (let b = Math.round((f0 - 1.5) / hzL); b <= Math.round((f0 + 1.5) / hzL); b++) best = Math.max(best, dB(pL[b] || 0)); const ring = []; for (let b = Math.round((f0 - 12) / hzL); b <= Math.round((f0 + 12) / hzL); b++) if (Math.abs(b * hzL - f0) > 4) ring.push(dB(pL[b] || 0)); ring.sort((a, b) => a - b); return best - (ring[ring.length >> 1] ?? best); };
            const s50 = prom(50) + Math.max(0, prom(100)) * 0.5 + Math.max(0, prom(150)) * 0.5, s60 = prom(60) + Math.max(0, prom(120)) * 0.5 + Math.max(0, prom(180)) * 0.5;
            out.hum = Math.max(s50, s60) > 12 ? {hz: s50 >= s60 ? 50 : 60, db: Math.round(Math.max(s50, s60))} : null;
        } else out.hum = null;
        // craquements : des pics brefs, bien plus forts que le signal autour (disque, ou coupures)
        const nd = Math.max(0, L - 1), dif = i => Math.abs(x[i + 1] - x[i]); // sans tableau de plus (15 minutes de son : des millions d'échantillons)
        const sample = []; for (let i = 0; i < nd; i += Math.max(1, Math.floor(nd / 20000))) sample.push(dif(i)); sample.sort((a, b) => a - b);
        const thr = Math.max(0.02, (sample[sample.length >> 1] || 0) * 1.4826 * 12); let clicks = 0, last = -1e9;
        for (let i = 0; i < nd; i++) if (dif(i) > thr && i - last > sr * 0.005) { clicks++; last = i; }
        out.clicksPerMin = Math.round(clicks / Math.max(1 / 60, out.duration / 60));
        out.noiseProfile = Array.from(noise, v => dB(v)); out.avgSpectrum = sm; out.hz = hz;
        return out;
    }
    /** les supports d'enregistrement, avec leurs dates (années d'usage courant) et une source ↗ */
    const SUPPORTS = [
        {k: 'cylindre', n: 'Cylindre de phonographe', from: 1888, to: 1929, bw: [1500, 5000], clicks: true, url: W('Cylindre_phonographique')},
        {k: '78t', n: 'Disque 78 tours', from: 1898, to: 1960, bw: [3500, 9000], clicks: true, url: W('Disque_78_tours')},
        {k: 'fil', n: 'Enregistreur à fil', from: 1946, to: 1956, bw: [2500, 7000], hiss: true, url: W('Enregistreur_à_fil')},
        {k: 'bande', n: 'Bande magnétique (magnétophone à bobines)', from: 1950, to: 1990, bw: [9000, 17000], hiss: true, url: W('Magnétophone')},
        {k: 'cassette', n: 'Cassette audio', from: 1965, to: 2005, bw: [8000, 15000], hiss: true, url: W('Cassette_audio')},
        {k: 'micro', n: 'Microcassette (dictaphone)', from: 1969, to: 2010, bw: [3000, 7000], hiss: true, url: W('Microcassette')},
        {k: 'tel', n: 'Téléphone ou répondeur', from: 1950, to: 2026, bw: [3000, 4000], lowcut: 250, url: W('Répondeur_téléphonique')},
        {k: 'vinyle', n: 'Disque microsillon (33 ou 45 tours)', from: 1948, to: 2026, bw: [12000, 20000], clicks: true, url: W('Disque_microsillon')},
        {k: 'cd', n: 'Numérique sans perte (CD, enregistreur numérique)', from: 1982, to: 2026, bw: [18500, 24000], digital: true, url: W('Disque_compact')},
        {k: 'mp3', n: 'Fichier compressé (MP3, téléphone portable)', from: 1995, to: 2026, cut: true, digital: true, url: W('MPEG-1/2_Audio_Layer_III')}];
    /** les supports qui collent le mieux aux mesures → [{…support, score, why: [textes]}] (les 3 meilleurs) */
    function guessSupports(a) {
        return SUPPORTS.map(s => {
            let sc = 0; const why = [];
            if (s.bw) { const [lo, hi] = s.bw; if (a.bandwidth >= lo && a.bandwidth <= hi) { sc += 3; why.push('bw'); } else if (a.bandwidth >= lo * 0.75 && a.bandwidth <= hi * 1.25) sc += 1; else sc -= 2; }
            if (s.cut) { if (a.sharpCut && a.sharpCut >= 10000 && a.sharpCut <= 20500) { sc += 5; why.push('cut'); } else sc -= 3; }
            if (s.lowcut) { if (a.lowCut >= s.lowcut) { sc += 2; why.push('low'); } else sc -= 1; }
            if (s.clicks) { if (a.clicksPerMin > 20) { sc += 2; why.push('clicks'); } else sc -= 1; }
            if (s.hiss) { if (a.hissDb > -12) { sc += 1; why.push('hiss'); } }
            if (s.digital) { if (a.digitalSilence > 0.01 || a.noiseDb < -80) { sc += 2; why.push('digital'); } }
            else if (a.digitalSilence > 0.05) sc -= 2;
            return {...s, score: sc, why};
        }).sort((p, q) => q.score - p.score).slice(0, 3);
    }

    return {clamp, mk, lumOf, ela, cloneZones, histogram, readHistogram, autoLevels, levels, gaussK, conv, deconvolve, unsharp, sharpness, makePdf, fft, hann, power, dB, spectrogram, analyseSound, SUPPORTS, guessSupports};
});
