/* LCNDA — 🔤 Calligraphie et sceaux : la signature d'un ancêtre détourée sur l'image d'un acte (le papier, les taches et les
 * lignes s'effacent, l'encre devient des tracés vectoriels nets) ; des monogrammes (initiales entrelacées), des cachets de cire,
 * des tampons et des ex-libris, avec une légende qui tourne autour. Tout s'ouvre dans le dessin vectoriel pour être retouché,
 * puis imprimé, exporté ou rangé dans les médias d'une fiche. Listes → Outils de modification → « 🔤 Signatures et sceaux ».
 * 🧰 v2a : 81 🪞 miroir pour graver un tampon, 82 🗂 ses signatures et leur frise, 83 ⚖️ comparer deux signatures, 84 📊 savait signer
 * (lib/outils_v2a.php), 85 🎗 banderole de devise ; 📐 atelier de mise en page partout.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const api = (...a) => A().api(...a);
    const toast = (...a) => A().toast(...a);
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s); // 🌐 docs/I18N.md
    const n2 = v => Math.round((Number(v) || 0) * 100) / 100;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const mediaUrl = f => `media/${encodeURIComponent(f)}`;
    let seq = 0; const uid = () => 's' + Date.now().toString(36) + (++seq).toString(36);

    const INKS = [['#1b1a2e', 'Encre noire'], ['#4a2e1a', 'Sépia (encre ferro-gallique)'], ['#1f3a7a', 'Encre bleue'], ['#6b1a1a', 'Encre rouge'], ['orig', 'Couleur d’origine']];

    /* ═════════ ✍️ La signature : l'encre séparée du papier ═════════ */
    // le seuil d'Otsu : la valeur qui sépare le mieux l'encre (foncée) du papier (clair)
    function otsu(v) {
        const h = new Array(256).fill(0); v.forEach(x => h[x]++);
        let sum = 0; for (let i = 0; i < 256; i++) sum += i * h[i];
        let sB = 0, wB = 0, best = 0, thr = 128; const tot = v.length;
        for (let i = 0; i < 256; i++) { wB += h[i]; if (!wB) continue; const wF = tot - wB; if (!wF) break; sB += i * h[i]; const mB = sB / wB, mF = (sum - sB) / wF, b = wB * wF * (mB - mF) ** 2; if (b > best) { best = b; thr = i; } }
        return thr;
    }
    /** l'image recadrée → niveaux de gris « aplatis » (le fond du papier, taché ou jauni, ramené au blanc) */
    function flatten(img, crop) {
        const k = clamp(900 / Math.max(crop.w, crop.h), .5, 4), W = Math.max(8, Math.round(crop.w * k)), H = Math.max(8, Math.round(crop.h * k));
        const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', {willReadFrequently: true});
        g.imageSmoothingQuality = 'high'; g.drawImage(img, crop.x, crop.y, crop.w, crop.h, 0, 0, W, H);
        const px = g.getImageData(0, 0, W, H).data;
        // le fond : l'image réduite fortement puis agrandie (l'encre, fine, disparaît ; le papier reste)
        const s = document.createElement('canvas'), sw = Math.max(2, Math.round(W / 24)), sh = Math.max(2, Math.round(H / 24)); s.width = sw; s.height = sh;
        const sg = s.getContext('2d', {willReadFrequently: true}); sg.imageSmoothingQuality = 'high'; sg.filter = 'blur(1px)'; sg.drawImage(c, 0, 0, sw, sh);
        const b = document.createElement('canvas'); b.width = W; b.height = H; const bg = b.getContext('2d', {willReadFrequently: true}); bg.imageSmoothingQuality = 'high'; bg.drawImage(s, 0, 0, W, H);
        const bp = bg.getImageData(0, 0, W, H).data, gray = new Uint8Array(W * H), rgb = new Uint8ClampedArray(W * H * 3);
        for (let i = 0; i < W * H; i++) {
            const l = .299 * px[i * 4] + .587 * px[i * 4 + 1] + .114 * px[i * 4 + 2], lb = Math.max(40, .299 * bp[i * 4] + .587 * bp[i * 4 + 1] + .114 * bp[i * 4 + 2]);
            gray[i] = clamp(Math.round(l / lb * 255), 0, 255); rgb[i * 3] = px[i * 4]; rgb[i * 3 + 1] = px[i * 4 + 1]; rgb[i * 3 + 2] = px[i * 4 + 2];
        }
        return {W, H, gray, rgb, k};
    }
    /** le masque de l'encre : seuil, petites taches enlevées, traits épaissis ou affinés */
    function inkMask(f, {thr, speck = 12, grow = 0, lines = false}) {
        const {W, H, gray} = f, n = W * H; let m = new Uint8Array(n);
        for (let i = 0; i < n; i++) m[i] = gray[i] < thr ? 1 : 0;
        // les lignes réglées du registre : une rangée presque entièrement foncée, très longue et fine
        // (une rangée où l'encre couvre plus du tiers de la largeur, même coupée par la signature) ; on garde ce qui la traverse
        if (lines) { const dense = new Uint8Array(H); for (let y = 0; y < H; y++) { let c = 0; for (let x = 0; x < W; x++) c += m[y * W + x]; dense[y] = c > W * .35 ? 1 : 0; }
            const near = (y, d) => { for (let k = 1; k <= 5; k++) { const yy = y + d * k; if (yy < 0 || yy >= H) return -1; if (!dense[yy]) return yy; } return -1; }, src = m.slice();
            for (let y = 0; y < H; y++) if (dense[y]) { const ya = near(y, -1), yb = near(y, 1); for (let x = 0; x < W; x++) if (!(ya >= 0 && yb >= 0 && src[ya * W + x] && src[yb * W + x])) m[y * W + x] = 0; } }
        // les taches isolées (poussière, moisissure, points du papier) : composantes trop petites
        const lab = new Int32Array(n), stack = []; let id = 0;
        for (let i = 0; i < n; i++) {
            if (!m[i] || lab[i]) continue; id++; const pts = [i]; lab[i] = id; stack.length = 0; stack.push(i);
            while (stack.length) { const p = stack.pop(), x = p % W, y = (p - x) / W; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue; const q = yy * W + xx; if (m[q] && !lab[q]) { lab[q] = id; stack.push(q); pts.push(q); } } }
            if (pts.length < speck * f.k) pts.forEach(p => { m[p] = 0; });
        }
        for (let r = 0; r < Math.abs(grow); r++) { const o = new Uint8Array(n), on = grow > 0 ? 1 : 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; let v = m[i]; if (v !== on) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < W && yy < H && m[yy * W + xx] === on) { v = on; break; } } o[i] = v; } m = o; }
        return m;
    }
    const avgInk = (f, m) => { let r = 0, g = 0, b = 0, c = 0; for (let i = 0; i < m.length; i++) if (m[i]) { r += f.rgb[i * 3]; g += f.rgb[i * 3 + 1]; b += f.rgb[i * 3 + 2]; c++; } if (!c) return '#1b1a2e'; const h = v => Math.round(v / c * .8).toString(16).padStart(2, '0'); return `#${h(r)}${h(g)}${h(b)}`; };
    function maskCanvas(f, m, color) {
        const c = document.createElement('canvas'); c.width = f.W; c.height = f.H; const g = c.getContext('2d'), d = g.createImageData(f.W, f.H);
        const rgb = color === 'orig' ? null : [1, 3, 5].map(k => parseInt(color.slice(k, k + 2), 16));
        for (let i = 0; i < m.length; i++) if (m[i]) { d.data[i * 4] = rgb ? rgb[0] : f.rgb[i * 3]; d.data[i * 4 + 1] = rgb ? rgb[1] : f.rgb[i * 3 + 1]; d.data[i * 4 + 2] = rgb ? rgb[2] : f.rgb[i * 3 + 2]; d.data[i * 4 + 3] = 255; }
        g.putImageData(d, 0, 0); return c;
    }
    /** le masque → des tracés vectoriels (l'outil Vectoriser du dessin) → un document */
    async function signatureDoc(f, m, {ink, caption, name}) {
        const V = ext.vectorInternals; if (!V?.vectorizeImage) throw new Error('Le dessin vectoriel n’est pas chargé.');
        const c = document.createElement('canvas'); c.width = f.W + 8; c.height = f.H + 8; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
        g.drawImage(maskCanvas(f, m, '#000000'), 4, 4);
        const r = await V.vectorizeImage(c.toDataURL('image/png'), {threshold: 128, eps: .8, smooth: true, maxSize: 1600});
        if (!r.layers.length) throw new Error('Aucune encre trouvée : baisse le seuil ou agrandis le cadre.');
        const color = ink === 'orig' ? avgInk(f, m) : ink, W = 900, k = W / r.W, H = Math.round(r.H * k), capH = caption ? 70 : 0;
        const path = {id: uid(), type: 'svgpath', name: 'Signature', d: V.loopsD(r.layers[0].loops), fill: color, stroke: color, sw: .4, join: 'round', evenodd: true};
        V.mapObj(path, (x, y) => [x * k, y * k + 10]);
        const objs = [{id: uid(), type: 'group', layer: true, name: 'Signature', children: [path]}];
        if (caption) objs.push({id: uid(), type: 'group', layer: true, name: 'Légende', children: [{id: uid(), type: 'text', name: 'Légende', text: caption, x: W / 2, y: H + 10 + capH * .6, size: 26, font: 'Georgia, serif', italic: true, align: 'middle', fill: '#3b3b3b', sw: 0}]});
        return {w: W, h: H + 20 + capH, bg: 'transparent', kind: 'seal', objs, name};
    }

    /* ═════════ 🔏 Monogrammes, cachets, tampons, ex-libris ═════════ */
    const LETTERS = {
        script: {label: 'Anglaise entrelacée', font: '"Snell Roundhand", "Apple Chancery", "Edwardian Script ITC", "Brush Script MT", cursive', italic: false, overlap: .42},
        ronde: {label: 'Ronde (calligraphie scolaire)', font: '"Apple Chancery", "Lucida Calligraphy", "Brush Script MT", cursive', italic: false, overlap: .3},
        gothique: {label: 'Gothique', font: '"UnifrakturMaguntia", "Old English Text MT", "Goudy Text MT", "Blackletter", serif', italic: false, overlap: .18},
        romaine: {label: 'Capitales romaines', font: '"Trajan Pro", "Optima", Didot, "Bodoni 72", Georgia, serif', italic: false, overlap: .08},
        didone: {label: 'Didot (Empire)', font: 'Didot, "Bodoni 72", "Bodoni MT", Georgia, serif', italic: true, overlap: .22},
    };
    const SHAPES = {
        wax: {label: '🔴 Cachet de cire', legend: true},
        stamp: {label: '🟦 Tampon encreur', legend: true},
        circle: {label: '⭕ Médaillon rond', legend: true},
        oval: {label: '🥚 Médaillon ovale', legend: true},
        shield: {label: '🛡️ Écu', legend: false},
        lozenge: {label: '🔷 Losange', legend: false},
        exlibris: {label: '📚 Ex-libris', legend: false},
        none: {label: '— Lettres seules', legend: false},
    };
    const COLORS = {
        waxred: {label: 'Cire rouge', main: '#9b1c1c', light: '#c94a3a', dark: '#5e0f0f'},
        waxgreen: {label: 'Cire verte', main: '#2f5a2a', light: '#5a8a4a', dark: '#1a3317'},
        waxblack: {label: 'Cire noire (deuil)', main: '#262222', light: '#575050', dark: '#0e0b0b'},
        gold: {label: 'Or', main: '#a8812e', light: '#e8cf7a', dark: '#6b4e14'},
        blue: {label: 'Encre bleue', main: '#1f3a7a', light: '#5f78b8', dark: '#132650'},
        violet: {label: 'Encre violette (administration)', main: '#5b3a8a', light: '#8a6ab8', dark: '#3a2358'},
        black: {label: 'Encre noire', main: '#1b1a1e', light: '#55545a', dark: '#000000'},
        sepia: {label: 'Sépia', main: '#5a3b1e', light: '#8a6a44', dark: '#3a2410'},
    };
    const P = (d, o = {}) => ({id: uid(), type: 'svgpath', name: o.name || 'Forme', d, fill: o.fill || 'none', stroke: o.stroke || 'none', sw: n2(o.sw || 0), join: 'round', cap: 'round', ...(o.grad ? {grad: o.grad} : {}), ...(o.op ? {op: o.op} : {}), ...(o.dash ? {dash: o.dash} : {}), ...(o.evenodd ? {evenodd: true} : {})});
    const circleD = (cx, cy, rx, ry = rx) => `M${n2(cx - rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 0 ${n2(cx + rx)} ${n2(cy)}A${n2(rx)} ${n2(ry)} 0 1 0 ${n2(cx - rx)} ${n2(cy)}Z`;
    // un bord de cire écrasée : un cercle bosselé (régulier d'un tirage à l'autre grâce à la graine)
    const waxD = (cx, cy, R, seed = 3) => { const N = 96, pts = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = R * (1 + .045 * Math.sin(5 * a + seed) + .03 * Math.sin(11 * a + seed * 2) + .018 * Math.sin(23 * a + seed * 3)); pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return 'M' + pts.map(p => `${n2(p[0])} ${n2(p[1])}`).join('L') + 'Z'; };
    const shieldD = (cx, cy, w, h) => { const x = cx - w / 2, y = cy - h / 2; return `M${n2(x)} ${n2(y)}H${n2(x + w)}V${n2(y + h * .55)}C${n2(x + w)} ${n2(y + h * .8)} ${n2(cx + w * .2)} ${n2(y + h * .92)} ${n2(cx)} ${n2(y + h)}C${n2(cx - w * .2)} ${n2(y + h * .92)} ${n2(x)} ${n2(y + h * .8)} ${n2(x)} ${n2(y + h * .55)}Z`; };
    const T = (text, x, y, size, font, fill, o = {}) => ({id: uid(), type: 'text', name: o.name || text, text, x: n2(x), y: n2(y), size: n2(size), font, align: 'middle', fill, sw: 0, ...(o.italic ? {italic: true} : {}), ...(o.bold ? {bold: true} : {}), ...(o.rot ? {rot: n2(o.rot)} : {}), ...(o.op ? {op: o.op} : {}), ...(o.ls ? {ls: o.ls} : {})});
    let mc = null; const measure = (t, font, size, it) => { mc = mc || document.createElement('canvas').getContext('2d'); mc.font = `${it ? 'italic ' : ''}${size}px ${font}`; return mc.measureText(t).width; };

    /** une légende qui tourne autour d'un cercle (une lettre par objet, chacune tournée) ; bottom : lue de gauche à droite en bas */
    function ringText(text, cx, cy, r, size, font, fill, {bottom = false, spread = 0} = {}) {
        const chars = [...String(text)], widths = chars.map(ch => measure(ch, font, size) + size * .08), total = widths.reduce((a, b) => a + b, 0);
        const ang = spread || Math.min(Math.PI * 1.9, total / r); let a = (bottom ? Math.PI : 0) + (bottom ? ang / 2 : -ang / 2);
        const out = [];
        chars.forEach((ch, i) => { const step = widths[i] / total * ang, mid = a + (bottom ? -step / 2 : step / 2); a += bottom ? -step : step; if (!ch.trim()) return;
            const px = cx + r * Math.sin(mid), py = cy - r * Math.cos(mid), deg = mid * 180 / Math.PI + (bottom ? 180 : 0);
            out.push(T(ch, px, py + size * .4, size, font, fill, {rot: ((deg % 360) + 360) % 360, name: ch})); });
        return {id: uid(), type: 'group', name: `Légende : ${String(text).slice(0, 24)}`, children: out};
    }
    /** les initiales entrelacées : la lettre du nom au milieu, plus grande (usage français) */
    function monogram(letters, cx, cy, size, st, fill, o = {}) {
        const L = LETTERS[st] || LETTERS.script, ch = [...String(letters).replace(/[^\p{L}&]/gu, '')].slice(0, 4);
        if (!ch.length) return [];
        const sizes = ch.map((_, i) => ch.length === 3 && o.bigMiddle && i === 1 ? size * 1.25 : size), ws = ch.map((c, i) => measure(c, L.font, sizes[i], L.italic));
        const step = ws.map(w => w * (1 - L.overlap)), total = step.reduce((a, b) => a + b, 0) - step[step.length - 1] + ws[ws.length - 1];
        let x = cx - total / 2; const out = [];
        ch.forEach((c, i) => { const s = sizes[i], y = cy + s * .33 + (ch.length === 3 && o.bigMiddle && i !== 1 ? -s * .02 : 0), tx = x + ws[i] / 2;
            if (o.emboss) { out.push(T(c, tx + s * .025, y + s * .025, s, L.font, o.emboss.dark, {italic: L.italic, op: .85, name: `${c} (ombre)`}), T(c, tx - s * .018, y - s * .018, s, L.font, o.emboss.light, {italic: L.italic, op: .7, name: `${c} (reflet)`})); }
            out.push(T(c, tx, y, s, L.font, fill, {italic: L.italic, name: c})); x += step[i]; });
        return [{id: uid(), type: 'group', name: `Monogramme ${ch.join('')}`, children: out}];
    }
    /** une couronne de laurier : deux branches qui montent de part et d'autre (span : la part du tour couverte) */
    function laurel(cx, cy, rx, ry, color, span = .62) {
        const leaves = [], n = 9;
        [-1, 1].forEach(sd => { for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = Math.PI / 2 + sd * (t * span * Math.PI), px = cx + rx * Math.cos(a), py = cy + ry * Math.sin(a), lw = rx * .06 * (1 - t * .4), lh = rx * .16 * (1 - t * .4), tang = a * 180 / Math.PI + (sd > 0 ? 0 : 180);
            [-1, 1].forEach(side => { const off = side * lh * .45, ox = px + off * Math.cos(a), oy = py + off * Math.sin(a) * ry / rx; leaves.push({id: uid(), type: 'ellipse', name: 'Feuille', x: n2(ox - lw / 2), y: n2(oy - lh / 2), w: n2(lw), h: n2(lh), rot: n2(tang + side * 35), fill: color, sw: 0}); }); }
            const a0 = Math.PI / 2 + sd * .02, a1 = Math.PI / 2 + sd * span * Math.PI; leaves.push(P(`M${n2(cx + rx * Math.cos(a0))} ${n2(cy + ry * Math.sin(a0))}A${n2(rx)} ${n2(ry)} 0 0 ${sd > 0 ? 1 : 0} ${n2(cx + rx * Math.cos(a1))} ${n2(cy + ry * Math.sin(a1))}`, {stroke: color, sw: 1.6, name: 'Tige'})); });
        return {id: uid(), type: 'group', name: 'Couronne de laurier', children: leaves};
    }
    function buildSeal(o) {
        const S = 600, cx = S / 2, cy = S / 2, C = COLORS[o.color] || COLORS.waxred, shape = SHAPES[o.shape] ? o.shape : 'wax', st = LETTERS[o.letters] ? o.letters : 'script', L = LETTERS[st];
        const back = [], mid = [], legend = [];
        const top = String(o.top || '').trim(), bot = String(o.bottom || '').trim(), hasLeg = SHAPES[shape].legend && (top || bot);
        let R = S * .4, ringRy = 1, mono = S * (hasLeg ? .26 : .36), emboss = null, ink = C.main, legFont = 'Didot, "Bodoni 72", Georgia, serif';
        if (shape === 'wax') {
            back.push(P(waxD(cx + 6, cy + 9, R * 1.08, Number(o.seed) || 3), {fill: '#000000', op: .22, name: 'Ombre portée'}), P(waxD(cx, cy, R * 1.08, Number(o.seed) || 3), {fill: C.main, grad: {type: 'radial', c1: C.light, c2: C.dark}, name: 'Cire'}));
            back.push(P(circleD(cx, cy, R * .8), {fill: C.main, stroke: C.dark, sw: 6, name: 'Empreinte'}), P(circleD(cx - 2, cy - 2, R * .8), {stroke: C.light, sw: 2, op: .6, name: 'Reflet de l’empreinte'}));
            emboss = {dark: C.dark, light: C.light}; ink = C.main; R = R * .66;
        } else if (shape === 'stamp') {
            back.push(P(circleD(cx, cy, R), {stroke: C.main, sw: 7, op: .9, name: 'Cercle extérieur'}), P(circleD(cx, cy, R * .93), {stroke: C.main, sw: 2, op: .9, name: 'Filet'}));
            if (hasLeg) back.push(P(circleD(cx, cy, R * .66), {stroke: C.main, sw: 3, op: .9, name: 'Cercle intérieur'}));
            R = R * .8;
        } else if (shape === 'circle' || shape === 'oval') {
            const ry = shape === 'oval' ? 1.18 : 1; ringRy = ry; // la légende suit l'ovale, entre ses deux filets
            back.push(P(circleD(cx, cy, R, R * ry), {stroke: C.main, sw: 5, name: 'Cadre'}), P(circleD(cx, cy, R * .94, R * .94 * ry), {stroke: C.main, sw: 1.5, name: 'Filet'}));
            if (hasLeg) { back.push(P(circleD(cx, cy, R * .68, R * .68 * ry), {stroke: C.main, sw: 1.5, name: 'Filet intérieur'})); }
            if (!hasLeg) back.push(laurel(cx, cy, R * .8, R * .8 * ry, C.main));
            [0, 1, 2, 3].forEach(i => { const a = i * Math.PI / 2 + Math.PI / 4; if (hasLeg) back.push(P(circleD(cx + R * .81 * Math.cos(a), cy + R * .81 * ry * Math.sin(a), 4), {fill: C.main, name: 'Point'})); });
            R = R * .81;
        } else if (shape === 'shield') {
            back.push(P(shieldD(cx, cy, S * .62, S * .74), {fill: C.light, op: .25, stroke: C.main, sw: 6, name: 'Écu'}), P(shieldD(cx, cy - 4, S * .56, S * .66), {stroke: C.main, sw: 1.5, name: 'Filet'})); mono = S * .3;
        } else if (shape === 'lozenge') {
            const r = S * .42; back.push(P(`M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`, {stroke: C.main, sw: 5, name: 'Losange'}), P(`M${cx} ${cy - r * .9}L${cx + r * .9} ${cy}L${cx} ${cy + r * .9}L${cx - r * .9} ${cy}Z`, {stroke: C.main, sw: 1.5, name: 'Filet'})); mono = S * .3;
        } else if (shape === 'exlibris') {
            const w = S * .78, h = S * .9, x = cx - w / 2, y = cy - h / 2;
            back.push({id: uid(), type: 'rect', name: 'Cadre', x, y, w, h, fill: 'none', stroke: C.main, sw: 4}, {id: uid(), type: 'rect', name: 'Filet', x: x + 10, y: y + 10, w: w - 20, h: h - 20, fill: 'none', stroke: C.main, sw: 1.2});
            [[x + 10, y + 10], [x + w - 10, y + 10], [x + 10, y + h - 10], [x + w - 10, y + h - 10]].forEach(([px, py]) => back.push(P(circleD(px, py, 6), {fill: C.main, name: 'Coin'})));
            legend.push(T('EX LIBRIS', cx, y + 64, 34, legFont, C.main, {ls: 6})); if (top || bot) legend.push(T([top, bot].filter(Boolean).join(' '), cx, y + h - 46, 28, L.font, C.main, {italic: true}));
            legend.push(laurel(cx, cy + 6, S * .27, S * .27, C.main, .55)); mono = S * .26;
        }
        // le monogramme
        mid.push(...monogram(o.initials || '', cx, shape === 'exlibris' ? cy + 6 : cy, mono, st, ink, {bigMiddle: o.bigMiddle !== false, emboss}));
        // la légende autour
        if (hasLeg) { const ls = shape === 'wax' ? 22 : 26, lr = R; const lf = shape === 'wax' ? C.light : C.main;
            // ➰ un texte qui suit le cercle (modifiable ensuite : texte, police, position) ; sinon, une lettre par objet
            const V = ext.vectorInternals, ring = (t, bottom) => V?.ringPts ? {id: uid(), type: 'textpath', name: bottom ? 'Légende du bas' : 'Légende du haut', text: t, pts: V.ringPts(cx, cy, lr, lr * ringRy), closed: true, start: 25, align: 'middle', side: bottom ? 'bottom' : 'top', offset: n2(-ls * .36), size: ls, font: legFont, fill: lf, sw: 0, ls: n2(ls * .1)} : ringText(t, cx, cy, lr, ls, legFont, lf, {bottom});
            if (top) legend.push(ring(top.toLocaleUpperCase('fr-FR'), false));
            if (bot) legend.push(ring(bot.toLocaleUpperCase('fr-FR'), true));
            if (top && bot) [-1, 1].forEach(sd => legend.push(T('✦', cx + sd * lr, cy + 7, 16, legFont, lf, {name: 'Étoile'})));
        }
        const motto = o.banner && String(o.motto || '').trim() ? banner(String(o.motto).trim(), cx, S + 34, C, legFont) : null; // 🧰 85 la banderole de devise, sous le sceau
        return {w: S, h: motto ? S + 96 : S, bg: 'transparent', kind: 'seal', objs: [{id: uid(), type: 'group', layer: true, name: 'Fond et cadre', children: back}, {id: uid(), type: 'group', layer: true, name: 'Monogramme', children: mid}, ...(legend.length ? [{id: uid(), type: 'group', layer: true, name: 'Légende', children: legend}] : []), ...(motto ? [{id: uid(), type: 'group', layer: true, name: 'Devise', children: motto}] : [])]};
    }
    /** 🎗 85 une banderole (listel) : un ruban qui s'incurve, deux bouts fendus repliés derrière, la devise qui suit la courbe */
    function banner(text, cx, y0, C, font, {w = 440, h = 54, sag = 26} = {}) {
        const x0 = cx - w / 2, x1 = cx + w / 2, L = w / 3, t = y0 - h / 2, b = y0 + h / 2, dn = 16;
        const tail = sd => { const xe = sd < 0 ? x0 : x1, xi = xe - sd * 26, xo = xe + sd * 62, xn = xe + sd * 42; return [P(`M${n2(xi)} ${n2(t + dn)}H${n2(xo)}L${n2(xn)} ${n2(y0 + dn)}L${n2(xo)} ${n2(b + dn)}H${n2(xi)}Z`, {fill: C.dark, stroke: C.dark, sw: 1.5, name: 'Bout du ruban'}), P(`M${n2(xe)} ${n2(b)}L${n2(xe - sd * 26)} ${n2(b + dn)}L${n2(xe - sd * 26)} ${n2(b)}Z`, {fill: '#000000', op: .35, name: 'Pli'})]; };
        const band = P(`M${n2(x0)} ${n2(t)}C${n2(x0 + L)} ${n2(t + sag)} ${n2(x1 - L)} ${n2(t + sag)} ${n2(x1)} ${n2(t)}L${n2(x1)} ${n2(b)}C${n2(x1 - L)} ${n2(b + sag)} ${n2(x0 + L)} ${n2(b + sag)} ${n2(x0)} ${n2(b)}Z`, {fill: C.main, stroke: C.dark, sw: 2, name: 'Ruban'});
        const size = Math.max(12, Math.min(30, 30 * (w * .86) / Math.max(1, measure(text.toLocaleUpperCase('fr-FR'), font, 30) * 1.12))), mid = y0 + sag * .75;
        const tp = {id: uid(), type: 'textpath', name: 'Devise', text: text.toLocaleUpperCase('fr-FR'), pts: [{x: x0, y: y0, i: null, o: [x0 + L, y0 + sag]}, {x: x1, y: y0, i: [x1 - L, y0 + sag], o: null}], closed: false, start: 50, align: 'middle', side: 'top', offset: n2(-size * .36), size: n2(size), font, fill: '#ffffff', sw: 0, ls: n2(size * .08)};
        return [...tail(-1), ...tail(1), band, ext.vectorInternals ? tp : T(text.toLocaleUpperCase('fr-FR'), cx, mid + size * .35, size, font, '#ffffff', {name: 'Devise'})];
    }
    /** « de Jean », « d’Antoine » */
    const deName = n => `${/^[aeiouyhàâäéèêëîïôöûùüœæ]/i.test(String(n || '').trim()) ? 'd’' : 'de '}${String(n || '').trim()}`;
    const initialsOf = (first, last) => { const f = String(first || '').split(/[\s-]+/).filter(Boolean).map(w => w[0]).slice(0, 2), l = String(last || '').trim()[0] || ''; return f.length >= 2 ? `${f[0]}${l}${f[1]}` : `${f[0] || ''}${l}`; };

    /* ═════════ La fenêtre ═════════ */
    function open(onDone, opts = {}) {
        let mode = opts.mode || 'sign', img = null, imgName = '', crop = null, f = null, person = null, autoThr = 140;
        const PK = () => window.LCNDA_PICKER || A();
        const pickPersonHtml = pre => `<span class="h-fp-who" data-who="${pre}">${PK().pickerField({name: pre + '_person', kind: 'person'})}<button type="button" class="button small secondary" data-${pre}-cur>Fiche affichée</button></span>`;
        // opts.src : une image (adresse media/…, data: ou blob:, ou un Blob) déjà recadrée sur la signature (Atelier de transcription…) ; opts.title : son nom ; opts.personId : la personne qui signe
        if (opts.src instanceof Blob) opts = {...opts, src: URL.createObjectURL(opts.src)};
        const dlgEl = ext.openDialog({eyebrow: 'CALLIGRAPHIE ET SCEAUX', title: '🔤 Signatures et sceaux', wide: true, submitLabel: 'Créer et ouvrir dans le dessin',
            body: `<div class="h-sl">
                <div class="h-sl-tabs" role="tablist"><button type="button" data-sl-mode="sign">✍️ La signature d’un acte</button><button type="button" data-sl-mode="seal">🔏 Monogramme, cachet, tampon</button><button type="button" data-sl-mode="gallery">🗂 ${esc(i18n('Ses signatures'))}</button></div>
                <section data-sl-pane="sign">
                    <p class="muted">${i18n('Choisis l’image d’un acte, puis {b} en glissant. Le papier, les taches et les lignes s’effacent ; l’encre devient un tracé net, à agrandir sans perte, à imprimer ou à graver.', {b: `<b>${i18n('encadre la signature')}</b>`})}</p>
                    <div class="h-sl-src"><button type="button" class="button small" data-sl-media>📷 Un acte des médias…</button><button type="button" class="button small secondary" data-sl-known title="Une signature déjà encadrée dans la visionneuse (Signatures identifiées)">✍️ Une signature déjà repérée…</button><label class="button small secondary">💻 De l’ordinateur<input type="file" accept="image/*" data-sl-file hidden></label><span class="muted" data-sl-name></span></div>
                    <div class="h-sl-work"><div class="h-sl-stage" data-sl-stage><p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🖼️</span><span class="empty-line-text">Aucune image pour l’instant.</span></p></div>
                        <div class="h-sl-side"><div class="h-sl-prev" data-sl-prev><p class="muted">L’aperçu de la signature s’affiche ici.</p></div>
                            <label><span data-help="Plus à droite : plus de gris devient de l’encre (un trait pâle réapparaît) ; plus à gauche : seulement l’encre la plus foncée (les taches disparaissent). Réglé tout seul au départ.">Encre ↔ papier</span> <small class="muted" data-sl-thrv></small><input type="range" name="thr" min="40" max="250" value="140"></label>
                            <label><span data-help="Les points d’encre plus petits que cette taille sont effacés (poussières, piqûres du papier).">Effacer les petites taches</span><input type="range" name="speck" min="0" max="120" value="14"></label>
                            <label>Épaisseur du trait<select name="grow"><option value="-1">Plus fin</option><option value="0" selected>Comme l’original</option><option value="1">Plus épais</option><option value="2">Bien plus épais</option></select></label>
                            <label class="checkbox-line"><input type="checkbox" name="lines"> <span data-help="Retire les longues lignes droites imprimées ou tracées du registre qui traversent la signature.">Effacer les lignes du registre</span></label>
                            <label>Couleur<select name="ink">${INKS.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
                            <div><span class="pk-lab">De qui est cette signature ?</span>${pickPersonHtml('sl')}</div>
                            <label>Légende sous la signature (facultatif)<input name="caption" placeholder="ex. Jean Martin, 1832 — acte de mariage"></label>
                            <label class="checkbox-line"><input type="checkbox" name="tomedia" checked> Ranger aussi l’image (fond transparent) dans les médias de la personne</label>
                            <button type="button" class="button small secondary" data-sl-mirror>🪞 ${esc(i18n('Miroir pour graver un tampon…'))}</button></div></div>
                </section>
                <section data-sl-pane="seal" hidden><div data-sl-presets></div>
                    <div class="h-sl-work"><div class="h-sl-sealprev" data-sl-sprev></div>
                        <div class="h-sl-side"><div><span class="pk-lab">D’après une personne</span>${pickPersonHtml('sl2')}</div>
                            <div class="form-grid"><label>Initiales<input name="initials" value="JM" maxlength="6"></label><label>${i18n('Lettres', {ctx: 'alphabet'})}<select name="letters">${Object.entries(LETTERS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select></label>
                                <label>${i18n('Forme')}<select name="shape">${Object.entries(SHAPES).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select></label><label>Couleur<select name="color">${Object.entries(COLORS).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select></label>
                                <label class="span-2">Légende du haut<input name="top" placeholder="ex. FAMILLE MARTIN"></label><label class="span-2">Légende du bas<input name="bottom" placeholder="ex. TULLE · 1832"></label></div>
                            <label class="checkbox-line"><input type="checkbox" name="bigMiddle" checked> La lettre du nom au milieu, plus grande (3 initiales)</label>
                            <label><span data-help="Le bord d’un cachet de cire est irrégulier : chaque variante l’écrase autrement.">Variante du bord de cire</span><input type="range" name="seed" min="1" max="9" value="3"></label>
                            <label class="checkbox-line"><input type="checkbox" name="banner"> 🎗 ${esc(i18n('Banderole de devise sous le sceau'))}</label>
                            <label data-sl-motto hidden>${esc(i18n('Devise'))}<input name="motto" maxlength="60" placeholder="${esc(i18n('ex. Toujours fidèles'))}"></label>
                            <button type="button" class="button small secondary" data-sl-mirror>🪞 ${esc(i18n('Miroir pour graver un tampon…'))}</button></div></div>
                </section>
                <section data-sl-pane="gallery" hidden>${galleryHtml(pickPersonHtml)}</section></div>`,
            onOpen: dg => {
                const $ = s => dg.querySelector(s), form = dg.querySelector('form');
                const setMode = m => { mode = m; dg.querySelectorAll('[data-sl-mode]').forEach(b => b.classList.toggle('active', b.dataset.slMode === m)); dg.querySelectorAll('[data-sl-pane]').forEach(p => { p.hidden = p.dataset.slPane !== m; }); if (m === 'seal') sealPrev(); dg.querySelectorAll('[type=submit], [data-sl-send]').forEach(b => { b.hidden = m === 'gallery'; }); };
                dg.querySelectorAll('[data-sl-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.slMode)));
                /* — la personne (les deux volets) — */
                // le menu de choix unique ; « Fiche affichée » le remplit avec la personne ouverte
                const bindWho = (pre, onPick, onClear = () => {}) => { const box = $(`[data-who="${pre}"]`), field = box.querySelector('.pk');
                    const use = (id, p) => { PK().pickerSet(field, id); onPick({id, first: p.first_name, last: p.last_name, name: A().personName(p), year: p.birth_year}); };
                    box.addEventListener('cp-pick', async e => { const {id, name} = e.detail; if (!id) return onClear(); const p = (await api('person', {id}).catch(() => null))?.person; if (p) onPick({id, first: p.first_name, last: p.last_name, name: A().personName(p), year: p.birth_year}); else onPick({id, first: '', last: name, name, year: ''}); });
                    $(`[data-${pre}-cur]`).addEventListener('click', async () => { const id = Number(A().state.currentPersonId) || 0; if (!id) { toast('Aucune fiche affichée : cherche la personne.', 'error'); box.querySelector('.pk-search:not([hidden]) .pk-input')?.focus(); return; } const p = (await api('person', {id}).catch(() => null))?.person; if (p) use(id, p); }); };
                bindWho('sl', p => { person = p; const cap = form.elements.caption; if (!cap.value) cap.value = p.name; }, () => { person = null; });
                bindWho('sl2', p => { form.elements.initials.value = initialsOf(p.first, p.last).toLocaleUpperCase('fr-FR'); form.elements.top.value = `Famille ${p.last || ''}`.trim().toLocaleUpperCase('fr-FR'); sealPrev(); });
                /* — la signature — */
                const stage = $('[data-sl-stage]');
                const loadImg = (src, name) => new Promise(ok => { const i = new Image(); i.onload = () => { img = i; imgName = name; crop = null; f = null; $('[data-sl-name]').textContent = name; drawStage(); preview(); ok(); }; i.onerror = () => { toast('Image illisible.', 'error'); ok(); }; i.src = src; });
                function drawStage() {
                    if (!img) return; stage.innerHTML = '<canvas></canvas><div class="h-sl-crop" hidden></div><p class="muted h-sl-tip">Glisse pour encadrer la signature.</p>';
                    const c = stage.querySelector('canvas'), maxW = stage.clientWidth || 640, k = Math.min(maxW / img.naturalWidth, 520 / img.naturalHeight, 1);
                    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); c._k = k;
                    const box = stage.querySelector('.h-sl-crop'); let st = null;
                    const show = () => { if (!crop) { box.hidden = true; return; } box.hidden = false; Object.assign(box.style, {left: `${c.offsetLeft + crop.x * k}px`, top: `${c.offsetTop + crop.y * k}px`, width: `${crop.w * k}px`, height: `${crop.h * k}px`}); };
                    const pt = e => { const r = c.getBoundingClientRect(); return [clamp((e.clientX - r.left) / k, 0, img.naturalWidth), clamp((e.clientY - r.top) / k, 0, img.naturalHeight)]; };
                    c.addEventListener('pointerdown', e => { st = pt(e); c.setPointerCapture(e.pointerId); });
                    c.addEventListener('pointermove', e => { if (!st) return; const [x, y] = pt(e); crop = {x: Math.min(x, st[0]), y: Math.min(y, st[1]), w: Math.abs(x - st[0]), h: Math.abs(y - st[1])}; show(); });
                    c.addEventListener('pointerup', () => { st = null; if (crop && (crop.w < 8 || crop.h < 8)) crop = null; show(); f = null; preview(true); });
                    show();
                }
                let tm = 0;
                function preview(newCrop) {
                    clearTimeout(tm); tm = setTimeout(() => {
                        const box = $('[data-sl-prev]'); if (!img) return;
                        const cr = crop || {x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight};
                        if (!f) { f = flatten(img, cr); autoThr = clamp(otsu(f.gray) + 12, 60, 235); if (newCrop || !form.elements.thr.dataset.touched) form.elements.thr.value = autoThr; }
                        const m = inkMask(f, {thr: Number(form.elements.thr.value), speck: Number(form.elements.speck.value), grow: Number(form.elements.grow.value), lines: form.elements.lines.checked});
                        $('[data-sl-thrv]').textContent = Number(form.elements.thr.value) === autoThr ? '(réglé tout seul)' : '';
                        box.innerHTML = ''; const pc = maskCanvas(f, m, form.elements.ink.value); box.appendChild(pc); box._m = m;
                    }, 60);
                }
                form.elements.thr.addEventListener('input', e => { e.target.dataset.touched = '1'; preview(); });
                ['speck', 'grow', 'lines', 'ink'].forEach(n => form.elements[n].addEventListener(n === 'speck' ? 'input' : 'change', () => preview()));
                $('[data-sl-file]').addEventListener('change', e => { const file = e.target.files?.[0]; if (!file) return; const r = new FileReader(); r.onload = () => loadImg(r.result, file.name); r.readAsDataURL(file); });
                $('[data-sl-media]').addEventListener('click', async () => { const m = await pickMedia(); if (m) await loadImg(mediaUrl(m.filename), m.title || m.filename); });
                // une signature repérée : l'image, le cadre (en % de l'image) et la personne viennent tout seuls
                const useKnown = async r => { await loadImg(mediaUrl(r.filename), r.title || r.document_title || r.filename); if (!img) return;
                    const W = img.naturalWidth, H = img.naturalHeight, pad = .015; crop = {x: Math.max(0, (Number(r.x) / 100 - pad) * W), y: Math.max(0, (Number(r.y) / 100 - pad) * H), w: Math.min(W, (Number(r.w) / 100 + 2 * pad) * W), h: Math.min(H, (Number(r.h) / 100 + 2 * pad) * H)}; crop.w = Math.min(crop.w, W - crop.x); crop.h = Math.min(crop.h, H - crop.y);
                    f = null; drawStage(); preview(true);
                    if (r.person_id) { const p = (await api('person', {id: r.person_id}).catch(() => null))?.person; if (p) { PK().pickerSet($('[data-who="sl"] .pk'), Number(r.person_id)); person = {id: Number(r.person_id), first: p.first_name, last: p.last_name, name: A().personName(p), year: p.birth_year}; if (!form.elements.caption.value) form.elements.caption.value = [person.name, r.date_text].filter(Boolean).join(', '); } } };
                $('[data-sl-known]').addEventListener('click', async () => { const r = await pickKnownSignature(); if (r) await useKnown(r); });
                if (opts.signature) useKnown(opts.signature); else if (opts.src) loadImg(String(opts.src), opts.title || i18n('Acte'));
                if (!opts.signature && Number(opts.personId) > 0) api('person', {id: Number(opts.personId)}).then(r => { const p = r?.person; if (!p) return; PK().pickerSet($('[data-who="sl"] .pk'), Number(opts.personId)); person = {id: Number(opts.personId), first: p.first_name, last: p.last_name, name: A().personName(p), year: p.birth_year}; if (!form.elements.caption.value) form.elements.caption.value = [person.name, opts.caption || ''].filter(Boolean).join(', '); }).catch(() => {});
                else if (opts.caption && !form.elements.caption.value) form.elements.caption.value = String(opts.caption).slice(0, 200);
                // 📤 créer et envoyer vers… (à côté de « Créer et ouvrir dans le dessin »)
                const sub = dg.querySelector('[type=submit]');
                if (sub && ext.sendTo && !dg.querySelector('[data-sl-send]')) { const sb = document.createElement('button'); sb.type = 'button'; sb.className = 'button secondary'; sb.dataset.slSend = ''; sb.title = i18n('Le dessin va dans un autre outil : un livre de la Mise en page, une page de mon site, le Dessin vectoriel…'); sb.textContent = `📤 ${i18n('Créer et envoyer vers…')}`; sub.before(sb); sb.addEventListener('click', () => makeAndSend(form, sb)); }
                /* — le sceau — */
                const sp = $('[data-sl-sprev]');
                function sealPrev() { const o = Object.fromEntries(new FormData(form)); o.bigMiddle = form.elements.bigMiddle.checked; o.banner = form.elements.banner.checked; const V = ext.vectorInternals; if (!V?.docSvg) { sp.innerHTML = '<p class="muted">Aperçu indisponible.</p>'; return; } try { sp.innerHTML = V.docSvg(buildSeal(o)); } catch (e) { sp.innerHTML = `<p class="muted">${esc(e.message)}</p>`; } }
                dg.querySelector('[data-sl-pane="seal"]').addEventListener('input', () => sealPrev());
                dg.querySelector('[data-sl-pane="seal"]').addEventListener('change', () => sealPrev());
                // 💾 réglages enregistrés du sceau (lettres, forme, couleur, légendes) et du détourage
                const pbox = ext.vectorPresets?.({tool: 'sceau', label: 'ces réglages du sceau', toolName: 'les signatures et sceaux',
                    get: () => { const e = form.elements; return {initials: e.initials.value, letters: e.letters.value, shape: e.shape.value, color: e.color.value, top: e.top.value, bottom: e.bottom.value, bigMiddle: e.bigMiddle.checked, banner: e.banner.checked, motto: e.motto.value, seed: e.seed.value, speck: e.speck.value, grow: e.grow.value, lines: e.lines.checked, ink: e.ink.value}; },
                    set: d => { const e = form.elements; ['initials', 'letters', 'shape', 'color', 'top', 'bottom', 'motto', 'seed', 'speck', 'grow', 'ink'].forEach(k => { const el = e[k]; if (el && d[k] !== undefined && (el.tagName !== 'SELECT' || [...el.options].some(op => op.value === String(d[k])))) el.value = String(d[k]).slice(0, 120); });
                        e.bigMiddle.checked = d.bigMiddle !== false; e.lines.checked = !!d.lines; e.banner.checked = !!d.banner; $('[data-sl-motto]').hidden = !d.banner; sealPrev(); if (img) preview(); }});
                // 🧰 v2a : banderole, miroir, l'onglet « Ses signatures »
                form.elements.banner.addEventListener('change', () => { $('[data-sl-motto]').hidden = !form.elements.banner.checked; });
                dg.querySelectorAll('[data-sl-mirror]').forEach(b => b.addEventListener('click', async () => { const r = await makeDoc(form, {noMedia: true}); if (r) openMirror(r.doc, r.name); }));
                bindGallery(dg, bindWho);
                if (pbox) $('[data-sl-presets]').appendChild(pbox);
                // E4 : une image d'acte déposée (ou collée) sur la zone entre dans les médias, puis s'ouvre ici
                const U = window.LCNDA_UI || A().ui, P2 = window.LCNDA_PICKER || A();
                U?.bindFileDrop?.(stage, async files => { const f2 = files[0]; if (!f2) return; try { const m = P2?.importMediaFile ? await P2.importMediaFile(f2, ['image']) : null; if (m?.filename) { await loadImg(mediaUrl(m.filename), m.title || f2.name); toast('Image rangée dans les médias.'); return; } } catch (e) { toast(i18n('Pas rangée dans les médias : {err}', {err: e.message}), 'error'); }
                    const r = new FileReader(); r.onload = () => loadImg(r.result, f2.name); r.readAsDataURL(f2); }, {accept: 'image/*'});
                if (!img) stage.innerHTML = '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">🖼️</span><span class="empty-line-text">' + i18n('Aucune image pour l’instant : choisis un acte, ou glisse une image ici (⌘V pour la coller).') + '</span></p>';
                setMode(mode);
            },
            onSubmit: async form => {
                const r = await makeDoc(form); if (!r) return false;
                ext.openVectorEditor({doc: r.doc, name: r.name, onSaved: onDone, onClose: onDone});
            }});
        /** le dessin fabriqué (sceau, ou signature détourée) → {doc, name} ; null si rien à faire (le message est déjà montré) */
        async function makeDoc(form, {noMedia = false} = {}) {
            const o = Object.fromEntries(new FormData(form));
            if (mode === 'gallery') return null;
            if (mode === 'seal') { o.bigMiddle = form.elements.bigMiddle.checked; o.banner = form.elements.banner.checked; return {doc: buildSeal(o), name: `Sceau ${o.initials || ''}`.trim()}; }
            if (!img) { window.LCNDA_UI.fail(form.querySelector('[data-sl-file], [data-sl-media], input[type=file]'), 'Choisis d’abord l’image d’un acte.'); return null; }
            const cr = crop || {x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight}; f = f || flatten(img, cr);
            const m = inkMask(f, {thr: Number(o.thr), speck: Number(o.speck), grow: Number(o.grow), lines: !!o.lines});
            try {
                const name = person ? `Signature ${deName(person.name)}` : 'Signature', doc = await signatureDoc(f, m, {ink: o.ink, caption: String(o.caption || '').trim(), name});
                if (person && o.tomedia && !noMedia) await toMedia(maskCanvas(f, m, o.ink), person, name).catch(e => toast(i18n('Image non rangée : {err}', {err: e.message}), 'error'));
                return {doc, name};
            } catch (e) { toast(e.message, 'error'); return null; }
        }
        /** 📤 créer, puis le menu commun « Envoyer vers… » (le dessin en SVG : Mise en page, Mon site web, Dessin vectoriel…) */
        async function makeAndSend(form, anchor) {
            const V = ext.vectorInternals; if (!V?.docSvg || !ext.sendTo) return toast(i18n('L’envoi vers les autres outils n’est pas chargé.'), 'error');
            const r = await makeDoc(form); if (!r) return null;
            const svg = V.docSvg(r.doc), list = ext.sendTargetsFor ? ext.sendTargetsFor('svg') : [];
            // la fenêtre se ferme quand on a choisi où envoyer (l'outil choisi s'ouvre par-dessus la page)
            if (!list.length || !window.LCNDA_UI?.menuAt) return ext.sendTo('svg', {svg, name: r.name}, {anchor, title: r.name});
            window.LCNDA_UI.menuAt(anchor, list.map(t => ({icon: t.icon, label: i18n(t.label), run: () => { form.closest('dialog')?.close(); return ext.sendTo('svg', {svg, name: r.name}, {title: r.name, to: t.key}); }})), {title: i18n('Envoyer le dessin vers…')});
            return null;
        }
        return dlgEl;
    }
    /* ═════════ 🧰 Outils v2a — 81 miroir, 82 galerie et frise, 83 comparer deux signatures, 84 « savait signer » ═════════ */
    const PREF = 'genealogie-sceau-plus';
    const sprefs = () => { try { return JSON.parse(localStorage.getItem(PREF) || '{}') || {}; } catch (_) { return {}; } };
    const ssave = p => { try { localStorage.setItem(PREF, JSON.stringify({...sprefs(), ...p})); } catch (_) {} };
    const U = () => window.LCNDA_UI || {};
    const yearOf = t => { const m = String(t || '').match(/\b(1[0-9]{3}|20[0-9]{2})\b/); return m ? Number(m[1]) : null; };
    const download = (blob, name) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); };
    const fileName = (n, def) => (A().safeExportFilename ? A().safeExportFilename(n || def, def) : String(n || def).replace(/[^\p{L}\d]+/gu, '-'));
    const svgSize = svg => { const vb = (svg.match(/viewBox="([-\d.\s]+)"/) || [])[1]?.trim().split(/\s+/).map(Number); return vb && vb.length === 4 ? vb : [0, 0, 600, 600]; };
    /** 🪞 le dessin retourné gauche-droite (un tampon s'imprime à l'envers) ; noir : toute l'encre en noir pur, pour la gravure */
    function mirrorSvg(svg, {black = false} = {}) {
        const [x, , w] = svgSize(svg), m = String(svg).match(/^([\s\S]*?<svg[^>]*>)([\s\S]*)(<\/svg>\s*)$/); if (!m) return svg;
        const f = black ? '<defs><filter id="lcnda-noir"><feColorMatrix type="matrix" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"/></filter></defs>' : '';
        return `${m[1]}${f}<g transform="translate(${n2(2 * x + w)} 0) scale(-1 1)"${black ? ' filter="url(#lcnda-noir)"' : ''}>${m[2]}</g>${m[3]}`;
    }
    const svgPng = (svg, px) => new Promise((ok, ko) => { const [, , w, h] = svgSize(svg), k = px / Math.max(w, h), im = new Image();
        im.onload = () => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.toBlob(b => (b ? ok(b) : ko(new Error(i18n('Image trop grande pour le navigateur.')))), 'image/png'); };
        im.onerror = () => ko(new Error(i18n('Ce navigateur ne sait pas faire une image du dessin.'))); im.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg))); });
    /** 📐 Améliorer dans l'atelier de mise en page : des images (SVG ou data:) posées sur une page A4, chacune avec sa légende */
    async function toLayout(title, pics, {cols = 1, wmm = 0} = {}) {
        const K = ext.layoutKit; if (!K?.openEditor) throw new Error(i18n('L’atelier de mise en page n’est pas disponible ici.'));
        const pw = 210, ph = 297, mg = 15, cw = (pw - 2 * mg - (cols - 1) * 6) / cols, items = [K.textItem({x: mg, y: mg, w: pw - 2 * mg, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: i18n('Titre')})];
        let y = mg + 20, col = 0, rowH = 0;
        pics.forEach(p => { const w = wmm ? Math.min(wmm, cw) : cw, h = Math.min(ph - mg - y - 10, w / (p.ar || 1)); if (h < 10) return; const x = mg + col * (cw + 6) + (cw - w) / 2;
            items.push(K.shapeItem('frame', {x, y, w, h, src: p.src, srcName: p.caption || title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: p.caption || title}));
            if (p.caption) items.push(K.textItem({x: mg + col * (cw + 6), y: y + h + 1, w: cw, h: 8, html: `<p data-ps="ps-caption">${esc(p.caption)}</p>`, name: i18n('Légende')}));
            rowH = Math.max(rowH, h + 12); col++; if (col >= cols) { col = 0; y += rowH; rowH = 0; } });
        const df = K.defaults(), th = {titleFont: df.titleFont, bodyFont: df.bodyFont, bodySize: df.bodySize, lead: df.lead, accent: df.accent, paper: df.paper};
        const doc = {type: 'lcnda-mise-en-page', version: 1, title, page: {w: pw, h: ph, facing: false, margin: {t: mg, b: mg, i: mg, o: mg}, columns: 1, gutter: 4, bleed: 3, slug: 0, paper: 'sw-paper', start: 1},
            swatches: K.baseSwatches(th), paraStyles: K.baseStyles(th), charStyles: [], layers: [{id: 'L1', name: 'Calque 1', visible: true, locked: false, color: '#4a7dff'}],
            masters: [{id: 'B', name: 'B-Sans folio', items: []}], pages: [{id: 'p1', master: 'B', items}], uid: 'd' + Date.now().toString(36), fn: {place: 'block', restart: 'none'}, notes: {}, review: {comments: []}};
        await K.openEditor({id: 0, name: title, doc});
    }
    const svgSrc = svg => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
    const layoutBtn = () => `<button type="button" class="button small secondary" data-x="layout">📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button>`;

    /** 🪞 81 Miroir pour graver : aperçu retourné, taille réelle, noir pur ; SVG, PNG, impression à la taille, atelier */
    function openMirror(doc, name) {
        const V = ext.vectorInternals; if (!V?.docSvg) return toast(i18n('Le dessin vectoriel n’est pas chargé.'), 'error');
        let host = null; const base = V.docSvg(doc), pf = sprefs().mirror || {}, cur = () => { const f = host.querySelector('form') || host; return {black: f.querySelector('[name=mblack]').checked, mm: clamp(Number(f.querySelector('[name=mmm]').value) || 40, 5, 300), flip: f.querySelector('[name=mflip]').checked}; };
        const out = () => { const c = cur(); return c.flip ? mirrorSvg(base, {black: c.black}) : (c.black ? mirrorSvg(mirrorSvg(base), {black: true}) : base); };
        return ext.openDialog({eyebrow: 'SIGNATURES ET SCEAUX', title: `🪞 ${i18n('Miroir pour graver un tampon')}`, submitLabel: i18n('Fermer'), wide: true,
            body: `<div class="h-sl-mir"><div class="h-sl-mirprev" data-mprev></div><div class="h-sl-side">
                <p class="muted small">${esc(i18n('Un tampon (caoutchouc, laiton, cachet de cire) se grave à l’envers : il imprime ensuite à l’endroit. Donne ce fichier au graveur.'))}</p>
                <label class="checkbox-line"><input type="checkbox" name="mflip" ${pf.flip === false ? '' : 'checked'}> 🪞 ${esc(i18n('Retourné (miroir)'))}</label>
                <label class="checkbox-line"><input type="checkbox" name="mblack" ${pf.black === false ? '' : 'checked'}> ⬛ ${esc(i18n('Noir pur (pour la gravure)'))}</label>
                <label>${esc(i18n('Largeur réelle du tampon'))}<input type="number" data-unit="mm" name="mmm" min="5" max="300" step="1" value="${esc(pf.mm || 40)}"></label>
                <div class="h-sl-btns"><button type="button" class="button small" data-x="svg">⤓ SVG</button><button type="button" class="button small secondary" data-x="png">⤓ PNG</button><button type="button" class="button small secondary" data-x="print">🖨 ${esc(i18n('Imprimer à la taille'))}</button>${layoutBtn()}</div></div></div>`,
            onOpen: dg => { host = dg; const paint = () => { dg.querySelector('[data-mprev]').innerHTML = out(); const c = cur(); ssave({mirror: {black: c.black, mm: c.mm, flip: c.flip}}); };
                dg.addEventListener('change', paint); dg.addEventListener('input', e => { if (e.target.name === 'mmm') paint(); }); paint();
                dg.addEventListener('click', async e => { const b = e.target.closest('[data-x]'); if (!b) return; const svg = out(), c = cur(), nm = `${name || 'Tampon'} — ${i18n('miroir')}`;
                    try {
                        if (b.dataset.x === 'svg') { const [, , w, h] = svgSize(svg); download(new Blob([svg.replace(/<svg\b[^>]*>/, t => t.replace(/\s(width|height)="[^"]*"/g, '').replace(/^<svg/, `<svg width="${c.mm}mm" height="${n2(c.mm * h / w)}mm"`))], {type: 'image/svg+xml'}), `${fileName(nm, 'tampon')}.svg`); }
                        else if (b.dataset.x === 'png') download(await svgPng(svg, Math.round(c.mm / 25.4 * 1200)), `${fileName(nm, 'tampon')}-1200dpi.png`);
                        else if (b.dataset.x === 'print') { const html = `<div style="padding:10mm"><div style="width:${c.mm}mm">${svg.replace(/width="[\d.]+" height="[\d.]+"/, 'width="100%" height="auto"')}</div><p style="font:9pt Georgia,serif">${esc(nm)} — ${c.mm} mm</p></div>`;
                            if (U().openPrintDialog) U().openPrintDialog({title: nm, key: 'sceau-miroir', paper: 'A4', photos: false, html}); else toast(i18n('L’impression n’est pas encore prête.'), 'error'); }
                        else if (b.dataset.x === 'layout') { const [, , w, h] = svgSize(svg); await toLayout(nm, [{src: svgSrc(svg), ar: w / h}], {wmm: c.mm}); dg.close(); }
                    } catch (err) { toast(err.message || String(err), 'error'); } }); },
            onSubmit: () => true});
    }

    /** ✂ une signature repérée (pourcentages x, y, w, h sur l'image) découpée en image (data:) ; null si l'image ne s'ouvre pas */
    const cropCache = new Map();
    function cropSig(r, max = 520) {
        const key = `${r.filename}|${r.x}|${r.y}|${r.w}|${r.h}|${max}`; if (cropCache.has(key)) return cropCache.get(key);
        const p = new Promise(ok => { const im = new Image(); im.onload = () => { const W = im.naturalWidth, H = im.naturalHeight, sx = W * (Number(r.x) || 0) / 100, sy = H * (Number(r.y) || 0) / 100, sw = Math.max(1, W * (Number(r.w) || 100) / 100), sh = Math.max(1, H * (Number(r.h) || 100) / 100), k = Math.min(1, max / Math.max(sw, sh));
            const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(sw * k)); c.height = Math.max(1, Math.round(sh * k)); c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height); ok({canvas: c, src: c.toDataURL('image/png'), ar: c.width / c.height}); };
            im.onerror = () => ok(null); im.src = mediaUrl(r.filename); });
        cropCache.set(key, p); return p;
    }
    const sigLabel = r => [yearOf(r.date_text) || '', r.document_title || r.title || ''].filter(Boolean).join(' · ');

    /* 🗂 82 L'onglet « Ses signatures » : la personne → toutes ses signatures repérées, rangées dans le temps (frise) */
    function galleryHtml(pickPersonHtml) {
        return `<p class="muted">${esc(i18n('Toutes les signatures repérées d’une personne sur les actes (visionneuse → Signatures identifiées), rangées par année : on voit la main changer avec l’âge.'))}</p>
            <div><span class="pk-lab">${esc(i18n('La personne'))}</span>${pickPersonHtml('slg')}</div>
            <div class="h-sl-gbar"><button type="button" class="button small secondary" data-g="compare" disabled>↔ ${esc(i18n('Comparer les deux cochées'))}</button><button type="button" class="button small secondary" data-g="compare2">⚖️ ${esc(i18n('Comparer deux signatures…'))}</button><button type="button" class="button small secondary" data-g="stats">📊 ${esc(i18n('Savait signer : statistiques'))}</button><button type="button" class="button small secondary" data-g="print" disabled>🖨 ${esc(i18n('Imprimer la frise'))}</button><button type="button" class="button small secondary" data-g="layout" disabled>📐 ${esc(i18n('Améliorer dans l’atelier de mise en page'))}</button></div>
            <div class="h-sl-frise" data-g-frise></div><div class="h-sl-gal" data-g-list><p class="empty-line"><span class="empty-line-ico" aria-hidden="true">✍️</span><span class="empty-line-text">${esc(i18n('Choisis une personne.'))}</span></p></div>`;
    }
    function bindGallery(dg, bindWho) {
        let rows = [], who = null; const sel = new Set(), $ = s => dg.querySelector(s);
        const paint = async () => {
            const list = $('[data-g-list]'), fr = $('[data-g-frise]');
            ['print', 'layout'].forEach(k => { dg.querySelector(`[data-g="${k}"]`).disabled = !rows.length; }); dg.querySelector('[data-g="compare"]').disabled = sel.size !== 2;
            if (!who) return;
            if (!rows.length) { list.innerHTML = `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">✍️</span><span class="empty-line-text">${esc(i18n('Aucune signature repérée pour {name}. Dans la visionneuse, « Signatures identifiées » permet d’en encadrer une sur un acte.', {name: who.name}))}</span></p>`; fr.innerHTML = ''; return; }
            list.innerHTML = rows.map((r, i) => `<label class="h-sl-gi ${sel.has(i) ? 'is-on' : ''}"><input type="checkbox" data-gi="${i}" ${sel.has(i) ? 'checked' : ''}><span class="h-sl-gim" data-gim="${i}"></span><small>${esc(sigLabel(r) || i18n('Sans date'))}</small></label>`).join('');
            rows.forEach(async (r, i) => { const c = await cropSig(r, 300), el = list.querySelector(`[data-gim="${i}"]`); if (el && c) el.innerHTML = `<img alt="" src="${c.src}">`; });
            // la frise : une graduation des années, chaque signature à sa place
            const ys = rows.map(r => yearOf(r.date_text)).filter(Boolean);
            if (ys.length < 1) { fr.innerHTML = `<p class="muted small">${esc(i18n('Ajoute une date aux images des actes pour voir la frise.'))}</p>`; return; }
            const y0 = Math.min(...ys), y1 = Math.max(...ys), span = Math.max(1, y1 - y0), born = Number(who.year) || null;
            fr.innerHTML = `<div class="h-sl-fline">${rows.map((r, i) => { const y = yearOf(r.date_text); if (!y) return ''; const left = ys.length === 1 ? 50 : 4 + 92 * (y - y0) / span;
                return `<span class="h-sl-fpt" style="left:${n2(left)}%" title="${esc(sigLabel(r))}"><span class="h-sl-fim" data-fim="${i}"></span><b>${y}</b>${born && y > born ? `<small>${esc(i18n('{n} ans', {n: y - born}))}</small>` : ''}</span>`; }).join('')}</div>`;
            rows.forEach(async (r, i) => { const c = await cropSig(r, 200), el = fr.querySelector(`[data-fim="${i}"]`); if (el && c) el.innerHTML = `<img alt="" src="${c.src}">`; });
        };
        bindWho('slg', async p => { who = p; sel.clear(); const r = await api('person', {id: p.id}).catch(() => null); rows = (r?.signatures || []).slice().sort((a, b) => (yearOf(a.date_text) || 9999) - (yearOf(b.date_text) || 9999)); paint(); }, () => { who = null; rows = []; sel.clear(); paint(); });
        dg.addEventListener('change', e => { const i = e.target.dataset?.gi; if (i === undefined) return; if (e.target.checked) { if (sel.size >= 2) { e.target.checked = false; return toast(i18n('Deux signatures au plus : décoches-en une.'), 'error'); } sel.add(Number(i)); } else sel.delete(Number(i)); e.target.closest('.h-sl-gi').classList.toggle('is-on', e.target.checked); dg.querySelector('[data-g="compare"]').disabled = sel.size !== 2; });
        dg.addEventListener('click', async e => { const b = e.target.closest('[data-g]'); if (!b) return;
            try {
                if (b.dataset.g === 'compare') { const [a, c] = [...sel].sort((x, y) => x - y).map(i => rows[i]); openSigCompare(a, c); }
                else if (b.dataset.g === 'compare2') openSigCompare(null, null);
                else if (b.dataset.g === 'stats') openSignStats();
                else if (b.dataset.g === 'print' || b.dataset.g === 'layout') {
                    const pics = (await Promise.all(rows.map(async r => { const c = await cropSig(r, 900); return c ? {src: c.src, ar: c.ar, caption: sigLabel(r) || i18n('Sans date')} : null; }))).filter(Boolean), title = i18n('Les signatures de {name}', {name: who?.name || ''});
                    if (b.dataset.g === 'layout') { await toLayout(title, pics, {cols: 2}); dg.close(); return; }
                    const html = `<h1 style="font:18pt Georgia,serif">${esc(title)}</h1><div style="display:grid;grid-template-columns:1fr 1fr;gap:8mm">${pics.map(p => `<figure style="margin:0;break-inside:avoid"><img alt="" src="${p.src}" style="max-width:100%;max-height:45mm"><figcaption style="font:10pt Georgia,serif">${esc(p.caption)}</figcaption></figure>`).join('')}</div>`;
                    if (U().openPrintDialog) U().openPrintDialog({title, key: 'sceau-frise', paper: 'A4', photos: false, html}); else toast(i18n('L’impression n’est pas encore prête.'), 'error');
                }
            } catch (err) { toast(err.message || String(err), 'error'); } });
    }

    /** ⚖️ 83 Deux signatures côte à côte, ou l'une sur l'autre (transparence, encre seule en deux couleurs, taille et décalage) */
    function openSigCompare(a0, b0) {
        const pf = sprefs().cmp || {}, side = {a: a0, b: b0}, im = {a: null, b: null};
        const dlg = ext.openDialog({eyebrow: 'SIGNATURES', title: `↔ ${i18n('Comparer deux signatures')}`, submitLabel: i18n('Fermer'), wide: true,
            body: `<div class="h-sl-cmp"><div class="h-sl-cmpbar"><div class="segmented" role="group"><button type="button" data-cm="side">◫ ${esc(i18n('Côte à côte'))}</button><button type="button" data-cm="over">◐ ${esc(i18n('Superposées'))}</button></div>
                <button type="button" class="button small secondary" data-pick="a">A : ${esc(i18n('choisir…'))}</button><button type="button" class="button small secondary" data-pick="b">B : ${esc(i18n('choisir…'))}</button></div>
                <canvas class="h-sl-cmpcv" data-cv width="900" height="420"></canvas>
                <div class="h-sl-cmpset"><label>${esc(i18n('Transparence de B'))}<input type="range" name="cop" min="0" max="100" value="${esc(pf.op ?? 50)}"></label><label>${esc(i18n('Taille de B'))}<input type="range" name="csc" min="50" max="200" value="100"></label>
                    <label>${esc(i18n('Décaler B (gauche, droite)'))}<input type="range" name="cdx" min="-200" max="200" value="0"></label><label>${esc(i18n('Décaler B (haut, bas)'))}<input type="range" name="cdy" min="-120" max="120" value="0"></label>
                    <label class="checkbox-line"><input type="checkbox" name="cink" ${pf.ink === false ? '' : 'checked'}> ${esc(i18n('Encre seule : A en bleu, B en rouge'))}</label>
                    <p class="muted small">${esc(i18n('Une ressemblance de la main n’est pas une preuve : compare aussi les dates, les lieux et les autres actes.'))}</p>
                    <div class="h-sl-btns"><button type="button" class="button small secondary" data-x="png">⤓ PNG</button>${layoutBtn()}</div></div></div>`,
            onOpen: dg => {
                let mode = pf.mode === 'over' ? 'over' : 'side'; const cv = dg.querySelector('[data-cv]'), F = dg.querySelector('form') || dg, v = n => Number(F.querySelector(`[name=${n}]`).value);
                const tint = (c, color) => { const f = flatten(c, {x: 0, y: 0, w: c.width, h: c.height}); return maskCanvas(f, inkMask(f, {thr: otsu(f.gray), speck: 8}), color); };
                const prep = async k => { im[k] = side[k] ? await cropSig(side[k], 700) : null; if (im[k] && F.querySelector('[name=cink]').checked) { try { im[k] = {...im[k], ink: tint(im[k].canvas, k === 'a' ? '#1f3a9a' : '#b3261e')}; } catch (_) {} }
                    const b = dg.querySelector(`[data-pick="${k}"]`); b.textContent = `${k.toUpperCase()} : ${side[k] ? (side[k].person_name || sigLabel(side[k]) || i18n('signature')) : i18n('choisir…')}`; };
                const draw = () => { const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
                    dg.querySelectorAll('[data-cm]').forEach(b => b.classList.toggle('is-active', b.dataset.cm === mode));
                    const pic = k => im[k] ? (im[k].ink || im[k].canvas) : null, fit = (c, bw, bh) => { const s = Math.min(bw / c.width, bh / c.height) * .92; return [c.width * s, c.height * s]; };
                    if (mode === 'side') { ['a', 'b'].forEach((k, i) => { const c = pic(k); if (!c) return; const [w, h] = fit(c, W / 2, H); g.drawImage(c, i * W / 2 + (W / 2 - w) / 2, (H - h) / 2, w, h); }); g.fillStyle = '#888'; g.fillRect(W / 2 - 1, 10, 2, H - 20); }
                    else { const A0 = pic('a'), B0 = pic('b'); if (A0) { const [w, h] = fit(A0, W, H); g.drawImage(A0, (W - w) / 2, (H - h) / 2, w, h); }
                        if (B0) { const [w0, h0] = fit(B0, W, H), k = v('csc') / 100, w = w0 * k, h = h0 * k; g.globalAlpha = v('cop') / 100; g.drawImage(B0, (W - w) / 2 + v('cdx'), (H - h) / 2 + v('cdy'), w, h); g.globalAlpha = 1; } }
                    g.font = '700 14px system-ui, sans-serif'; g.fillStyle = '#1f3a9a'; g.fillText('A', 10, 20); g.fillStyle = '#b3261e'; g.fillText('B', mode === 'side' ? W / 2 + 10 : 30, 20); };
                const all = async () => { await prep('a'); await prep('b'); draw(); };
                dg.addEventListener('input', e => { if (['cop', 'csc', 'cdx', 'cdy'].includes(e.target.name)) { draw(); if (e.target.name === 'cop') ssave({cmp: {...(sprefs().cmp || {}), op: v('cop')}}); } });
                dg.addEventListener('change', e => { if (e.target.name === 'cink') { ssave({cmp: {...(sprefs().cmp || {}), ink: e.target.checked}}); all(); } });
                dg.addEventListener('click', async e => { const b = e.target.closest('button'); if (!b) return;
                    if (b.dataset.cm) { mode = b.dataset.cm; ssave({cmp: {...(sprefs().cmp || {}), mode}}); draw(); }
                    else if (b.dataset.pick) { const r = await pickKnownSignature(); if (r) { side[b.dataset.pick] = r; await prep(b.dataset.pick); draw(); } }
                    else if (b.dataset.x === 'png') cv.toBlob(bl => bl && download(bl, `${fileName(i18n('Comparer deux signatures'), 'signatures')}.png`), 'image/png');
                    else if (b.dataset.x === 'layout') { try { await toLayout(i18n('Comparer deux signatures'), [{src: cv.toDataURL('image/png'), ar: cv.width / cv.height, caption: [side.a, side.b].filter(Boolean).map((r, i) => `${'AB'[i]} : ${r.person_name || ''} ${sigLabel(r)}`.trim()).join(' — ')}]); dg.close(); } catch (err) { toast(err.message, 'error'); } } });
                all(); },
            onSubmit: () => true});
        return dlg;
    }

    /** 📊 84 Savait signer : les actes où la signature est notée (et les signatures repérées), par génération, sexe, lieu ou époque */
    const GROUPS = [['gen', 'Génération'], ['gender', 'Sexe'], ['place', 'Lieu'], ['q', 'Époque (25 ans)'], ['c', 'Siècle'], ['from', 'D’où vient l’information']];
    function signGroups(rows, by, {onlyAnc = false} = {}) {
        const key = r => by === 'gen' ? (r.gen ? i18n('Génération {n}', {n: r.gen}) : '') : by === 'gender' ? (r.gender === 'female' ? i18n('Femmes') : r.gender === 'male' ? i18n('Hommes') : i18n('Sexe inconnu'))
            : by === 'place' ? String(r.place || '').trim() || i18n('Lieu inconnu') : by === 'q' ? (r.year ? `${Math.floor(r.year / 25) * 25} – ${Math.floor(r.year / 25) * 25 + 24}` : i18n('Date inconnue'))
            : by === 'c' ? (r.year ? i18n('{n}e siècle', {n: Math.floor((r.year - 1) / 100) + 1}) : i18n('Date inconnue')) : ({acte: i18n('Actes'), 'témoin': i18n('Témoins'), image: i18n('Signatures repérées')}[r.from] || r.from);
        // une personne compte une fois par groupe : elle « sait signer » si un acte au moins porte sa signature
        const g = new Map(); rows.filter(r => !onlyAnc || r.gen).forEach(r => { const k = key(r); if (!k) return; const m = g.get(k) || new Map(); m.set(r.pid, Math.max(m.get(r.pid) ?? 0, r.signed ? 1 : 0)); g.set(k, m); });
        const out = [...g.entries()].map(([k, m]) => { const yes = [...m.values()].filter(Boolean).length, n = m.size; return {k, yes, no: n - yes, n, pct: n ? Math.round(yes / n * 100) : 0}; });
        const num = s => { const x = String(s).match(/\d+/); return x ? Number(x[0]) : 1e9; };
        return out.sort((a, b) => (['gen', 'q', 'c'].includes(by) ? num(a.k) - num(b.k) : b.n - a.n || a.k.localeCompare(b.k, 'fr')));
    }
    const statsSvg = (list, title) => { const W = 640, rh = 26, H = 50 + list.length * rh, lw = 190, bw = W - lw - 70;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Georgia, serif"><rect width="${W}" height="${H}" fill="#ffffff"/><text x="10" y="26" font-size="17" font-weight="700" fill="#111">${esc(title)}</text>`
            + list.map((r, i) => { const y = 44 + i * rh; return `<text x="${lw - 8}" y="${y + 15}" font-size="12" text-anchor="end" fill="#111">${esc(String(r.k).slice(0, 28))}</text><rect x="${lw}" y="${y + 3}" width="${bw}" height="16" fill="#e6e1d6"/><rect x="${lw}" y="${y + 3}" width="${n2(bw * r.pct / 100)}" height="16" fill="#2c4a7a"/><text x="${lw + bw + 6}" y="${y + 15}" font-size="12" fill="#111">${r.pct} % (${r.yes}/${r.n})</text>`; }).join('') + '</svg>'; };
    async function openSignStats() {
        const pf = sprefs().stats || {}; let data = null;
        const dlg = ext.openDialog({eyebrow: 'SIGNATURES', title: `📊 ${i18n('Savait signer')}`, submitLabel: i18n('Fermer'), wide: true,
            body: `<div class="h-sl-st"><div class="form-grid"><label>${esc(i18n('Regrouper par'))}<select name="sby">${GROUPS.map(([k, l]) => `<option value="${k}" ${pf.by === k ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select></label>
                <label class="checkbox-line"><input type="checkbox" name="sanc" ${pf.anc ? 'checked' : ''}> ${esc(i18n('Seulement les ancêtres de la personne de départ'))}</label></div>
                <div data-sres><div class="loading-block">${esc(i18n('Chargement…'))}</div></div>
                <p class="muted small">${esc(i18n('Compté depuis les actes où « a signé » ou « n’a pas signé » est noté (époux, épouses, témoins) et les signatures repérées sur les images. Une personne compte une fois par groupe. Les personnes vivantes et confidentielles ne sont pas comptées.'))}</p>
                <div class="h-sl-btns"><button type="button" class="button small secondary" data-x="csv">${esc(i18n('⤓ Exporter en CSV'))}</button><button type="button" class="button small secondary" data-x="print">🖨 ${esc(i18n('Imprimer'))}</button>${layoutBtn()}</div></div>`,
            onOpen: async dg => { const F = dg.querySelector('form') || dg, cur = () => ({by: F.querySelector('[name=sby]').value, anc: F.querySelector('[name=sanc]').checked});
                const title = () => i18n('Savait signer — par {what}', {what: i18n(GROUPS.find(g => g[0] === cur().by)?.[1] || '').toLocaleLowerCase('fr-FR')});
                const list = () => signGroups(data?.rows || [], cur().by, {onlyAnc: cur().anc});
                const paint = () => { const box = dg.querySelector('[data-sres]'), l = list(); ssave({stats: cur()});
                    if (!l.length) { box.innerHTML = `<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">✍️</span><span class="empty-line-text">${esc(i18n('Rien à compter : note « a signé » ou « n’a pas signé » sur les actes de mariage (fiche → événement → témoins et signatures).'))}</span></p>`; return; }
                    const tot = l.reduce((s, r) => s + r.n, 0);
                    box.innerHTML = `<div class="h-sl-stbars">${l.map(r => `<div class="h-sl-strow"><span class="h-sl-stk">${esc(r.k)}</span><span class="h-sl-stbar"><i style="width:${r.pct}%"></i></span><b>${r.pct} %</b><small class="muted">${esc(i18n('{yes} sur {n}', {yes: r.yes, n: r.n}))}</small></div>`).join('')}</div><p class="small">${esc(i18n('{n} personnes comptées.', {n: tot}))}</p>`; };
                try { data = await api('outils_v2a', {what: 'signstats'}); } catch (e) { dg.querySelector('[data-sres]').innerHTML = `<p class="muted">${esc(e.message)}</p>`; return; }
                dg.addEventListener('change', paint); paint();
                dg.addEventListener('click', async e => { const b = e.target.closest('[data-x]'); if (!b) return; const l = list();
                    try {
                        if (b.dataset.x === 'csv') download(new Blob(['﻿' + [[i18n('Groupe'), i18n('Ont signé'), i18n('N’ont pas signé'), i18n('Personnes'), '%'], ...l.map(r => [r.k, r.yes, r.no, r.n, r.pct])].map(r => r.map(x => `"${String(A()?.csvSafe ? A().csvSafe(x) : x).replace(/"/g, '""')}"`).join(';')).join('\r\n')], {type: 'text/csv'}), `${fileName(title(), 'savait-signer')}.csv`);
                        else if (b.dataset.x === 'print') { const html = `<div style="padding:8mm">${statsSvg(l, title()).replace(/width="\d+" height="\d+"/, 'width="100%"')}</div>`; if (U().openPrintDialog) U().openPrintDialog({title: title(), key: 'sceau-stats', paper: 'A4', photos: false, html}); else toast(i18n('L’impression n’est pas encore prête.'), 'error'); }
                        else if (b.dataset.x === 'layout') { const svg = statsSvg(l, title()), [, , w, h] = svgSize(svg); await toLayout(title(), [{src: svgSrc(svg), ar: w / h}]); dg.close(); }
                    } catch (err) { toast(err.message || String(err), 'error'); } }); },
            onSubmit: () => true});
        return dlg;
    }
    if (!document.getElementById('h-sl-v2a-css')) { const stl = document.createElement('style'); stl.id = 'h-sl-v2a-css';
        stl.textContent = '.h-sl-mir{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,280px);gap:12px}.h-sl-mirprev{border:1px solid var(--line,#111);background:#fff;min-height:200px;display:flex;align-items:center;justify-content:center;padding:12px}.h-sl-mirprev svg{max-width:100%;max-height:340px;height:auto}'
            + '.h-sl-btns,.h-sl-gbar,.h-sl-cmpbar{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0}.h-sl-gal{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}.h-sl-gi{display:grid;gap:4px;border:1px solid var(--line,#111);padding:6px;background:var(--panel,#fff);cursor:pointer;min-width:0}.h-sl-gi.is-on{box-shadow:4px 4px 0 #1473e6}.h-sl-gim{background:#fff;min-height:60px;display:flex;align-items:center;justify-content:center}.h-sl-gim img{max-width:100%;max-height:90px}'
            + '.h-sl-frise{position:relative;margin:12px 0 4px;min-height:0}.h-sl-fline{position:relative;height:120px;border-bottom:2px solid var(--ink,#111);margin:0 8px 26px}.h-sl-fpt{position:absolute;bottom:-24px;transform:translateX(-50%);display:grid;justify-items:center;gap:2px;font-size:11px;max-width:90px}.h-sl-fim{background:#fff;border:1px solid var(--line,#111);width:80px;height:44px;display:flex;align-items:center;justify-content:center}.h-sl-fim img{max-width:100%;max-height:100%}'
            + '.h-sl-cmpcv{width:100%;height:auto;border:1px solid var(--line,#111);background:#fff;display:block}.h-sl-cmpset{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin-top:8px}.h-sl-cmpset label{display:grid;gap:4px;min-width:0}.h-sl-cmpset label.checkbox-line{display:flex}.h-sl-cmpset p,.h-sl-cmpset .h-sl-btns{grid-column:1/-1}'
            + '.h-sl-stbars{display:grid;gap:6px;margin:10px 0}.h-sl-strow{display:grid;grid-template-columns:minmax(0,160px) minmax(0,1fr) auto auto;gap:6px;align-items:center}.h-sl-stk{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.h-sl-stbar{height:14px;border:1px solid var(--line,#111);background:var(--panel,#fff)}.h-sl-stbar i{display:block;height:100%;background:#2c4a7a}'
            + '@media (max-width:620px){.h-sl-mir{grid-template-columns:1fr}.h-sl-strow{grid-template-columns:minmax(0,1fr) auto}.h-sl-stbar{grid-column:1/-1;order:3}.h-sl-fpt small{display:none}.h-sl-fim{width:56px;height:32px}}';
        document.head.appendChild(stl); }

    /* une image transparente de la signature, rangée dans les médias de la personne */
    async function toMedia(canvas, person, title) {
        const blob = await new Promise(ok => canvas.toBlob(ok, 'image/png')); if (!blob) throw new Error('image vide');
        const fd = new FormData(); fd.append('person_id', person.id); fd.append('title', title); fd.append('csrf', A().state.csrf); fd.append('files[]', new File([blob], `${title.replace(/[^\p{L}\d]+/gu, '-').toLowerCase()}.png`, {type: 'image/png'}));
        const r = await fetch('upload.php', {method: 'POST', body: fd}); const j = await r.json().catch(() => ({error: 'Réponse illisible du serveur'}));
        if (!r.ok || j.error) throw new Error(j.error || 'envoi impossible');
        toast(i18n(/^d’/.test(deName(person.name)) ? 'Signature rangée dans les médias d’{name}.' : 'Signature rangée dans les médias de {name}.', {name: String(person.name || '').trim()}));
    }
    const pickMedia = () => ext.pickImage({eyebrow: 'SIGNATURES', title: 'L’image d’un acte', intro: 'Clique sur l’image ; tu encadreras ensuite la signature. Le filtre « Avec une signature repérée » montre les actes où une signature a déjà été identifiée.'});
    /** ✍️ les signatures déjà repérées sur les images (visionneuse → Signatures identifiées) */
    function pickKnownSignature() {
        return new Promise(res => { let rows = [], done = false;
            ext.openDialog({eyebrow: 'SIGNATURES', title: '✍️ Une signature déjà repérée', submitLabel: 'Fermer', wide: true,
                body: '<div class="h-rt-pick-bar"><div class="pk h-pick-q"><div class="pk-box"><span class="pk-ico" aria-hidden="true">✍️</span><input type="text" class="pk-input" data-q placeholder="Nom de la personne, titre de l’acte…" autocomplete="off" spellcheck="false" aria-label="Chercher une signature"></div></div></div><div class="mpk-grid size-big h-sl-known" data-grid role="listbox"><div class="loading-block">Chargement…</div></div><p class="muted small">Ce sont les signatures identifiées dans la visionneuse (colonne de droite → « Signatures identifiées ») et dans Listes → Signatures.</p>',
                onOpen: dg => { const q = dg.querySelector('[data-q]'), grid = dg.querySelector('[data-grid]'); let tm = 0;
                    const go = async () => { const r0 = await api('list', {type: 'signatures', q: q.value.trim(), limit: 120}).catch(() => ({rows: []})); rows = r0.rows || r0.data || [];
                        grid.innerHTML = rows.map((r, i) => `<button type="button" class="mpk-tile" role="option" data-i="${i}" title="${esc(r.person_name || 'Sans nom')}"><span class="mpk-im h-sl-sigthumb" style="background-image:url('${esc(mediaUrl(r.filename))}');background-size:${(100 / Math.max(1, r.w)) * 100}% auto;background-position:${r.w >= 100 ? 0 : (r.x / (100 - r.w)) * 100}% ${r.h >= 100 ? 0 : (r.y / (100 - r.h)) * 100}%"></span><span class="mpk-ty">SIGNATURE</span><span class="mpk-tt"><b>${esc(r.person_name || 'Sans nom')}</b><small>${esc(r.title || r.document_title || r.filename || '') || '&nbsp;'}</small></span></button>`).join('') || '<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">👤</span><span class="empty-line-text">Aucune signature repérée. Dans la visionneuse, « Signatures identifiées » permet d’en encadrer une sur un acte.</span></p>'; };
                    q.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(go, 220); }); go();
                    grid.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b) return; done = true; res(rows[Number(b.dataset.i)]); dg.close(); });
                    dg.addEventListener('close', () => { if (!done) res(null); }, {once: true}); },
                onSubmit: () => true});
        });
    }

    // dans la visionneuse (Signatures identifiées) : 🔤 pour détourer et vectoriser la signature encadrée
    const sealBtns = list => list.querySelectorAll('.tag-list-item').forEach(row => { if (row.querySelector('.tag-seal-btn')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'icon-button tag-seal-btn'; b.title = 'Détourer cette signature (Signatures et sceaux) : un tracé net, à imprimer ou graver'; b.textContent = '🔤';
        b.addEventListener('click', e => { e.stopPropagation(); const S = A().state, tag = (S.lightboxTags || []).find(t => Number(t.id) === Number(row.dataset.tagId)), it = S.lightboxMedia?.[S.lightboxIndex]; if (!tag || !it) return;
            open(null, {signature: {...tag, filename: it.filename, title: it.title || it.filename, date_text: it.date_text || ''}}); });
        row.querySelector('.tag-edit-btn')?.before(b); });
    const sigWatch = () => { const list = document.getElementById('lightbox-signatures-list'); if (!list) return setTimeout(sigWatch, 600); sealBtns(list); new MutationObserver(() => sealBtns(list)).observe(list, {childList: true}); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sigWatch); else sigWatch();

    ext.openSeals = open;
    ext.sealPlus = {openMirror, mirrorSvg, openSigCompare, openSignStats, signGroups, statsSvg, banner, cropSig};
    ext.sealInternals = {otsu, flatten, inkMask, maskCanvas, signatureDoc, buildSeal, monogram, ringText, initialsOf, deName, LETTERS, SHAPES, COLORS};
    ext.editToolsExtra = ext.editToolsExtra || [];
    ext.editToolsExtra.push({key: 'seals', icon: '🔤', label: 'Signatures et sceaux', what: 'signature ou sceau',
        load: async () => ((await api('vector_docs')).docs || []).filter(d => d.kind === 'seal').map(d => ({id: d.id, name: d.name, date: d.updated_at, thumb: d.thumb ? `<img src="${esc(d.thumb)}" alt="">` : '<span class="h-et-ico">🔤</span>', info: 'Dessin vectoriel'})),
        open: (id, again) => ext.openVectorEditor?.({id, onSaved: again, onClose: again}),
        create: again => open(again),
        rename: (id, name) => api('rename_vector_doc', {}, {method: 'POST', body: {id, name}}),
        remove: id => (ext.projectDelUndo ? ext.projectDelUndo('delete_vector_doc')(id) : api('delete_vector_doc', {}, {method: 'POST', body: {id}})), undo: true, createLabel: '＋ Signature ou sceau',
        extra: '<button type="button" class="button small secondary" data-et-x="seal">🔏 Monogramme, cachet…</button>', onExtra: (k, again) => open(again, {mode: 'seal'})});
})();
