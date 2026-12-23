/* LCNDA — 🎢 Vidéos d'évolution : les dessins (fonctions 1 à 6, 9, 12 et 15 de docs/design/videos-evolution.html).
 *  Six VRAIES sortes de ext.diagramRender.KINDS, éditées comme les autres :
 *   barrace (existe : heritage-diagram-lot17.js) et bubblemove (existe aussi) : enrichies SEULEMENT si spec.o.course ou spec.o.motion est là ;
 *     sans eux, c'est l'ancien dessin, au caractère près (essai : tests/test-course-diagrammes.js) ;
 *   coursecols (colonnes), courselines (courbes), coursering (anneau, camembert, aires), coursemap (carte et classement).
 *  Les calculs (rangs qui glissent, valeurs entre deux dates, %, base 100…) sont dans app-course-core.js : ce fichier ne fait que dessiner un instant.
 *  L'instant : spec.o.__year (curseur ▶, vidéo), sinon « Année montrée à l'arrêt » (o.at), sinon la dernière année.
 *
 *  ext.courseDraw = {fit(spec, [w, h], largeur) → SVG à la taille exacte, ready(spec) → promesse (fonds de carte chargés), on(spec) (nouvelle course ?), colorOf, …}
 *  L'onglet 🎢 Mouvement (heritage-diagram-course-mouvement.js) pose l'année, la carte du premier et les bulles par-dessus l'image. Une autre page peut
 *   en ajouter : ext.courseDecor = ({spec, st, table, W, H, fs, format, box}) → {svg, noYear} : ce qui se pose sur le dessin
 *   (carte du premier, cadran, frise, bulles) ; noYear : ne pas écrire la grande année du fond. Repères dans le SVG : data-crs-bar, data-crs-line,
 *   data-crs-part, data-crs-bubble, data-crs-point (le nom), data-course-img (l'image au bout), data-crs-year.
 *  ext.barShapes : 🔷 les formes de barres (rondes, biseautées, flèches, fines à pastille, petites images répétées), lues par
 *   heritage-diagram-perso-plus2.js (« 📊 Barres et parts ») pour TOUS les diagrammes de barres, qui bougent ou non.
 *  Textes : assets/i18n/src/course.tsv. */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const i18n = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = ext.diagramRender, X = ext.course; if (!R?.KINDS || !X?.build) return;
    const K = R.KINDS, GC = () => ext.diagramCartes;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round((Number.isFinite(v) ? v : 0) * 10) / 10, r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const num = X.num, str = (v, n = 160) => (v !== null && typeof v === 'object' ? '' : String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, n);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const INK = '#1d1d1f', LINE = '#c8cdd3', GREY = '#a9b0b8';
    const NF = [0, 1, 2].map(d => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: d}));
    const fmt = (v, d) => NF[clamp(d ?? (Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2), 0, 2)].format(Number(v) || 0);
    /** le nombre qui défile : entier quand les chiffres le sont */
    const whole0 = new WeakMap(), fmtOf = table => { let whole = whole0.get(table); if (whole === undefined) whole0.set(table, whole = ['n', 'cumul'].includes(table.calc) && table.series.every(s => s.pts.every(p => Number.isInteger(p[1])))); return v => (whole ? fmt(Math.round(v), 0) : fmt(v, ['pct', 'base100'].includes(table.calc) ? 1 : undefined)); };
    const yearWord = y => String(Math.floor(y + 1e-6));
    const textW = (s, fs) => R.textW(String(s ?? ''), fs) * 1.04; // les noms sont en gras : un peu plus larges que l'estimation commune
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s, fs) + fs * .9 > max) s = s.slice(0, -1); return s.length > 1 ? s.trimEnd() + '…' : ''; }; // « … » est large : presque un cadratin
    /** en n lignes au plus ; un nom trop long passe aussi à la ligne après un trait d'union (DURAND-VALOMBRE, Saint-Martin-la-Méanne) */
    const wrap = (s, max, f, n = 2) => { const out = []; let cur = ''; String(s ?? '').split(/\s+/).filter(Boolean).flatMap(w => (textW(w, f) > max && /-./.test(w) ? w.match(/[^-]*-+|[^-]+$/g).map((x, i) => (i ? '\u0001' + x : x)) : [w])).forEach(w => { const glue = w[0] === '\u0001'; if (glue) w = w.slice(1); const t = cur ? cur + (glue ? '' : ' ') + w : w; if (cur && textW(t, f) > max) { out.push(cur); cur = w; } else cur = t; }); if (cur) out.push(cur); const l = out.slice(0, n).map(x => cut(x, max, f)); if (out.length > n) l[n - 1] = cut(l[n - 1] + '…', max, f); return l; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', op = 0, rotate = 0, halo = '', extra = ''} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="middle" font-weight="${weight}" fill="${esc(fill)}"${op ? ` fill-opacity="${op}"` : ''}${halo ? ` stroke="${halo}" stroke-width="${r2(size / 4)}" stroke-linejoin="round" paint-order="stroke"` : ''}${rotate ? ` transform="rotate(${r2(rotate)} ${r2(x)} ${r2(y)})"` : ''}${extra}>${esc(s)}</text>`;
    const tip = s => `<title>${esc(s)}</title>`;
    const hex = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const rgb = c => (hex(c) ? [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) : null);
    const contrast = c => { const a = rgb(c); return a && (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 140 ? INK : '#ffffff'; };
    const mix = (c, d, t) => { const a = rgb(c), b = rgb(d); return a && b ? '#' + a.map((v, i) => Math.round(v + (b[i] - v) * clamp(t, 0, 1)).toString(16).padStart(2, '0')).join('') : c; };
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    let seq = 0; const uid = p => p + (++seq).toString(36);
    const NOTE_BG = o => (o.bg === 'custom' && hex(o.bgColor) ? o.bgColor : o.bg === 'transparent' ? '' : '#ffffff');

    /* ═════════ 🔷 Les formes de barres (toutes les barres et colonnes, qui bougent ou non) ═════════ */
    const SHAPES = {round: 'Rondes', bevel: 'Biseautées', arrow: 'Flèches', thin: 'Fines à pastille', images: 'Petites images répétées'};
    const okImg = u => { u = String(u || ''); return /^data:image\/(?:png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(u) && u.length < 400000 ? u : /^media\/[^"'<>\\]+$/.test(u) && !u.includes('..') ? u : ''; };
    /** b : {horiz, x, y, w, h, fill, v, attrs, tip, img?} → SVG, ou null (la barre ordinaire : trop petite, empilée) */
    function shape(kind, b, p2 = {}) {
        if (!SHAPES[kind] || b.stacked) return null;
        const {x, y, w, h, fill} = b, H = !!b.horiz, len = H ? w : h, th = H ? h : w, neg = b.v < 0; if (!(len > .5) || !(th > 1)) return null;
        // dans le repère de la barre : l du pied au bout, c en travers ; pt(l, c) → « x,y »
        const pt = (l, c) => (H ? `${r2(neg ? x + w - l : x + l)},${r2(y + c)}` : `${r2(x + c)},${r2(neg ? y + l : y + h - l)}`);
        const g = s => `<g class="crs-shape crs-${kind}"${b.attrs || ''}>${b.tip || ''}${s}</g>`, poly = pts => `<polygon points="${pts.map(p => pt(...p)).join(' ')}" fill="${fill}"/>`;
        if (kind === 'round') { const r = Math.min(th / 2, len); return g(`<path d="M${pt(0, 0)}L${pt(len - r, 0)}Q${pt(len, 0)} ${pt(len, th / 2)}Q${pt(len, th)} ${pt(len - r, th)}L${pt(0, th)}Z" fill="${fill}"/>`); }
        if (kind === 'bevel') { const k = Math.min(th * .32, len); return g(poly([[0, 0], [len - k, 0], [len, k], [len, th - k], [len - k, th], [0, th]])); }
        if (kind === 'arrow') { const k = Math.min(th * .6, len), s = th * .14; return g(poly([[0, s], [len - k, s], [len - k, 0], [len, th / 2], [len - k, th], [len - k, th - s], [0, th - s]])); }
        if (kind === 'thin') { const t = Math.max(1.5, th * .16), r = Math.min(th * .42, Math.max(2, len / 2)), c = pt(Math.max(r, len - r), th / 2).split(','); return g(poly([[0, th / 2 - t / 2], [Math.max(0, len - r), th / 2 - t / 2], [Math.max(0, len - r), th / 2 + t / 2], [0, th / 2 + t / 2]]) + `<circle cx="${c[0]}" cy="${c[1]}" r="${r2(r)}" fill="${fill}"/>`); }
        // 🖼 petites images répétées : une tous les « s », la dernière coupée au bout de la barre (la longueur reste juste)
        const s = th * .92, n = Math.min(80, Math.ceil(len / s - 1e-6)), img = okImg(b.img) || okImg(p2.shapeImg), ic = ext.diagramPerso2?.ICONS || {}, d = (ic[p2.picto?.icon] || ic.person || ['', 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20z'])[1], id = uid('crsb'); let out = '';
        if (len / s > 80) return null;
        for (let i = 0; i < n; i++) { const [cx, cy] = pt(s * (i + .5), th / 2).split(',').map(Number); out += img ? `<image href="${esc(img)}" x="${r2(cx - s * .46)}" y="${r2(cy - s * .46)}" width="${r2(s * .92)}" height="${r2(s * .92)}" preserveAspectRatio="xMidYMid slice"/>` : `<path d="${d}" transform="translate(${r2(cx - s * .46)} ${r2(cy - s * .46)}) scale(${r2(s * .92 / 24 * 100) / 100})" fill="${fill}"/>`; }
        return g(`<clipPath id="${id}"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}"/></clipPath><g clip-path="url(#${id})">${out}</g>`);
    }
    /** une image (fichier ou adresse de l'app) → petite image gardée dans le diagramme (120 px au plus, quelques Ko) */
    async function shrink(src, max = 120) {
        const url = typeof src === 'string' ? src : URL.createObjectURL(src);
        try { const img = await new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ko(new Error('image')); i.src = url; }), k = Math.min(1, max / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)), cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round((img.naturalWidth || max) * k)); cv.height = Math.max(1, Math.round((img.naturalHeight || max) * k)); cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
            const w = cv.toDataURL('image/webp', .82); return /^data:image\/webp/.test(w) ? w : cv.toDataURL('image/png'); } finally { if (typeof src !== 'string') URL.revokeObjectURL(url); }
    }
    /** choisir une image de l'app → son adresse, ou '' */
    async function pick(title = '') { const P = root.LCNDA_PICKER; if (!P?.openMediaPicker) return ''; const m0 = await P.openMediaPicker({types: ['image'], title: title || i18n('Choisir une image')}), m = Array.isArray(m0) ? m0[0] : m0; return !m ? '' : m.thumb || (m.filename ? 'media/' + String(m.filename).split('/').map(encodeURIComponent).join('/') : ''); }
    ext.barShapes = {SHAPES, draw: shape, okImg, shrink, pick};

    /* ═════════ Ce que les dessins ont en commun ═════════ */
    /** la nouvelle course ? (barrace et bubblemove gardent leur ancien dessin sans o.course ni o.motion) */
    const on = spec => (spec?.kind === 'barrace' || spec?.kind === 'bubblemove' ? !!(spec.o && ((spec.o.course && typeof spec.o.course === 'object') || (spec.o.motion && typeof spec.o.motion === 'object'))) : X.KINDS.includes(spec?.kind));
    /** la couleur d'un nom (app-course-core.js : la sienne, sinon la palette dans l'ordre des plus grands) */
    const colorOf = (spec, table, r) => R.color(r.color, '#4e79a7');
    const imgOf = (spec, r) => okImg(r.img) || okImg(obj(obj(spec.o?.course).imgs)[r.name]);
    const pic = (u, x, y, s, name, op = 1) => (u ? `<g data-course-img="${esc(name)}"${op < 1 ? ` opacity="${r2(op)}"` : ''}><image href="${esc(u)}" x="${r2(x)}" y="${r2(y)}" width="${r2(s)}" height="${r2(s)}" preserveAspectRatio="xMidYMid slice"/><rect x="${r2(x)}" y="${r2(y)}" width="${r2(s)}" height="${r2(s)}" fill="none" stroke="${INK}" stroke-width=".8"/></g>` : '');
    const shown = (o, t) => (Number.isFinite(o.__year) ? clamp(o.__year, t.from, t.to) : String(o.at ?? '').trim() !== '' && Number.isFinite(num(o.at)) ? clamp(num(o.at), t.from, t.to) : t.to);
    const empty = (W, fs, msg) => ({h: Math.max(60, fs * 5), svg: T(W / 2, fs * 2.5, i18n(msg), {size: fs, anchor: 'middle', op: .7}), legend: [], desc: i18n(msg)});
    /** l'entrée et la sortie d'un nom : un décalage et une opacité */
    function going(m, r, box) {
        const way = r.going === 'out' ? m.exit : m.enter, k = 1 - r.alpha; if (k <= 0 || r.none) return {dx: 0, dy: 0, op: r.none ? .25 : 1};
        return {dx: way === 'left' ? -box.W * k : way === 'right' ? box.W * k : 0, dy: way === 'top' ? -box.H * k : 0, op: way === 'none' ? (r.alpha >= .5 ? 1 : 0) : r.alpha, scale: way === 'grow' ? r.alpha : 1};
    }
    const wrapG = (attr, r, g, s) => `<g ${attr}="${esc(r.name)}"${r.src ? ` data-crs-src="${esc(r.src)}"` : ''}${g.op < 1 ? ` opacity="${r2(g.op)}"` : ''}${g.dx || g.dy ? ` transform="translate(${r2(g.dx)} ${r2(g.dy)})"` : ''}>${s}</g>`;
    const valueText = (table, r, F) => (r.none ? '—' : (r.missing ? '≈ ' : '') + F(r.value) + (table.calc === 'pct' ? ' %' : ''));
    const tipOf = (table, st, r, F) => tip(`${r.label} : ${valueText(table, r, F)}${table.unit && table.unit !== '%' ? ' ' + table.unit : ''} (${yearWord(st.year)})${r.computed ? ' — ' + i18n('valeur calculée entre deux dates') : ''}`);
    /** une barre : la forme choisie dans « 📊 Barres et parts », les pictogrammes, sinon un rectangle */
    function bar(spec, b, stroke = true) {
        const p2 = obj(spec.o?.p2), alt = spec.o?.p2 && R.p2?.bar ? R.p2.bar(spec, b) : null; if (alt) return alt;
        void p2; return `<rect x="${r2(b.x)}" y="${r2(b.y)}" width="${r2(b.w)}" height="${r2(b.h)}" fill="${b.fill}"${stroke ? ` stroke="${INK}" stroke-width=".8"` : ''}>${b.tip || ''}</rect>`;
    }
    const thickOf = o => 1 - (Number.isFinite(num(obj(o.p2).gap)) ? clamp(num(obj(o.p2).gap), 0, 80) : 24) / 100; // « Espace entre les groupes » de 📊 Barres et parts
    const tickSet = (hi, n) => { const t = R.ticks(0, hi || 1, n); return t.ticks.filter(v => v >= 0 && v <= hi * 1.0001); };
    /** la plus grande valeur de l'échelle à cet instant */
    const topOf = (o, table, st) => (o.scale === 'fixed' ? table.max : st.rows.reduce((a, r) => Math.max(a, r.value * Math.min(1, r.alpha * 3)), 0)) || 1;

    /* ─── La place gardée pour la carte du premier et l'année : 🎢 Mouvement les pose sur l'image entière ; zone = {leader, year}, {x, y, w, h} en coordonnées du dessin ─── */
    const boxes = zone => [zone?.leader, zone?.year].filter(Boolean);
    /** jusqu'où aller à droite entre deux hauteurs */
    const limAt = (Z, a, b, W, gap) => Math.min(W, ...Z.filter(z => a < z.y + z.h + gap * .5 && b > z.y - gap * .5).map(z => z.x - gap));
    const ratMem = new WeakMap();
    /** la plus grande part de l'échelle prise à chaque place (1er, 2e…) pendant tout le film : rien ne passe sous la carte, et rien ne saute d'une image à l'autre */
    function ratios(table, fixed) {
        let m = ratMem.get(table); if (!m) ratMem.set(table, m = {}); const k = fixed ? 'f' : 's'; if (m[k]) return m[k];
        const ys = new Set([table.from, table.to]), P = table.years || [], every = Math.max(1, Math.ceil(P.length / 120)), out = []; P.forEach((y, i) => { if (i % every === 0) ys.add(y); }); for (let i = 1; i < 60; i++) ys.add(table.from + (table.to - table.from) * i / 60);
        ys.forEach(y => { const rows = X.atYear(table, y, {overtake: 'snap'}).rows, hi = fixed ? table.max : rows.reduce((a, r) => Math.max(a, r.value), 0); if (hi > 0) rows.forEach(r => { const i = Math.round(r.rank); out[i] = Math.max(out[i] || 0, r.value / hi); }); });
        return m[k] = out;
    }
    /** deux noms qui se croisent : celui qui passe derrière s'efface un instant, les textes ne se mélangent pas ; need : l'écart de rang où ils ne se touchent plus */
    const cross = (rows, r, need) => { let d = 9; rows.forEach(q => { if (q !== r && q.alpha > .3 && (q.rank < r.rank || (q.rank === r.rank && q.i < r.i))) d = Math.min(d, Math.abs(q.rank - r.rank)); }); return need > .05 ? clamp(d / Math.min(need, .95) * 2 - 1, 0, 1) : 1; };
    /* ═════════ 🏁 Course de barres ═════════ */
    function drawBars(spec, table, st, box) {
        // sous la carte du premier et l'année : des barres plus courtes (elles s'arrêtent à gauche), ou un dessin moins haut (il s'arrête au-dessus) — ce qui perd le moins de place, pour tout le film
        const Z0 = boxes(box.zone), a = Z0.length ? barsIn(spec, table, st, box) : null, stop = Z0.length ? Math.min(...Z0.map(z => z.y)) - box.fs * .5 : 0; if (!a) return barsIn(spec, table, st, {...box, zone: null});
        return a.kept >= .999 || a.kept >= stop / box.H || stop < box.fs * 1.3 * Math.min(table.top, table.series.length) + box.fs * 1.5 ? a : {...barsIn(spec, table, st, {...box, H: Math.min(box.H, stop), zone: null}), corner: [box.W, box.H]};
    }
    function barsIn(spec, table, st, {W, H, fs, m, compact = false, zone}) {
        const o = spec.o || {}, F = fmtOf(table), n = Math.min(table.top, Math.max(1, table.series.length)), axis = o.axis === false ? 0 : fs * 1.5, slot = (H - axis) / n, bh = slot * thickOf(o), f = clamp(Math.min(fs * .95, bh * .8), fs * .5, fs * 1.3);
        const imgs = st.rows.some(r => imgOf(spec, r)), names = o.names === 'in' ? 'in' : 'left', lw = names === 'left' ? clamp(table.series.reduce((a, s) => Math.max(a, textW(s.label, f)), 0) + f, W * .12, W * (compact ? .38 : .32)) : 0;
        const vw = textW(F(table.max) + '≈  %', f) + (imgs ? bh + 4 : 0) + 6, x0 = lw, tail = o.values === false ? (imgs ? bh + 6 : 4) : vw, max = topOf(o, table, st), Z = boxes(zone), gz = fs * .6;
        let svg = '', x1 = W - tail; const full = x1 - x0; if (Z.length) { const rat = ratios(table, o.scale === 'fixed'); for (let k = 0; k < n; k++) { const y = axis + slot * k + (slot - bh) / 2, lim = limAt(Z, y, y + bh, W, gz); if (lim < W && rat[k] > 0) x1 = Math.min(x1, x0 + Math.max(full * .2, (lim - tail - x0) / rat[k])); } } x1 = Math.max(x0 + 20, x1);
        if (axis) tickSet(max, Math.max(2, Math.round((x1 - x0) / (fs * 9)))).forEach(v => { const x = x0 + (x1 - x0) * v / max; svg += `<line class="dg-grid" x1="${r1(x)}" y1="${r1(axis - fs * .3)}" x2="${r1(x)}" y2="${r1(H)}" stroke="${LINE}" stroke-width=".7"/>` + T(x, fs * .5, fmt(v), {size: fs * .72, anchor: v ? 'middle' : 'start', op: .7}); });
        // les premiers dessus : celui qui double passe devant
        [...st.rows].sort((a, b) => b.rank - a.rank).forEach(r => {
            const g = going(m, r, {W, H}), y = axis + slot * r.rank + (slot - bh) / 2, w = Math.max(r.value > 0 ? 1.5 : 0, (x1 - x0) * clamp(r.value / max, 0, 1) * (g.scale ?? 1)), c = colorOf(spec, table, r), im = imgOf(spec, r), seen = cross(st.rows, r, f * 1.2 / slot), lim = Z.length ? limAt(Z, y, y + bh, W, gz) : W; let s = '';
            s += bar(spec, {horiz: true, x: x0, y, w, h: bh, fill: c, v: r.value, img: im, attrs: '', tip: tipOf(table, st, r, F)});
            const inside = names === 'in', l = r.label; let ex = x0 + w + fs * .3;
            const op = seen < 1 ? seen : 0; if (names === 'left' && seen > .02) s += T(x0 - f * .45, y + bh / 2, cut(l, lw - f * .6, f), {size: f, anchor: 'end', weight: 600, op});
            else if (inside) { const tw = textW(l, f) + f; if (w > tw) s += T(x0 + w - f * .45, y + bh / 2, l, {size: f, anchor: 'end', weight: 600, fill: contrast(c)}); else { if (seen > .02) s += T(ex, y + bh / 2, cut(l, lim - ex - vw, f), {size: f, weight: 600, op}); ex += Math.min(tw, Math.max(0, lim - ex - vw)); } }
            if (im) { s += pic(im, ex, y, bh, r.name); ex += bh + fs * .3; }
            if (o.values !== false && seen > .02) s += T(ex, y + bh / 2, valueText(table, r, F), {size: f * .92, op: .85 * seen, extra: ' class="dg-val"'});
            svg += wrapG('data-crs-bar', r, g, s);
        });
        svg += `<line x1="${r1(x0)}" y1="${r1(axis)}" x2="${r1(x0)}" y2="${r1(H)}" stroke="currentColor" stroke-width="1"/>`;
        const cid = uid('crs'); // un nom qui sort par le bas ne déborde jamais du dessin
        return {svg: `<clipPath id="${cid}"><rect x="0" y="0" width="${r1(W)}" height="${r1(H)}"/></clipPath><g clip-path="url(#${cid})">${svg}</g>`, corner: [W, H], kept: (x1 - x0) / (full || 1)};
    }
    /* ═════════ 📊 Colonnes qui se dépassent ═════════ */
    function drawCols(spec, table, st, box) {
        // la carte et l'année sont en haut à droite : des colonnes moins hautes, ou serrées à gauche — ce qui perd le moins de place, pour tout le film
        const Z0 = boxes(box.zone).filter(z => z.y + z.h < box.H * .8), a = colsIn(spec, table, st, {...box, zone: Z0.length ? box.zone : null}); if (!Z0.length || a.kept >= .999) return a;
        const left = Math.min(...Z0.map(z => z.x)) - box.fs * .6, n = Math.min(table.top, table.series.length), slot = (left - textW(fmt(table.max), box.fs * .72) - box.fs * .7) / n;
        return a.kept >= left / box.W || slot < textW(fmtOf(table)(table.max), box.fs * .8) + 4 ? a : {...colsIn(spec, table, st, {...box, W: left, zone: null}), corner: a.corner};
    }
    function colsIn(spec, table, st, {W, H, fs, m, zone}) {
        const o = spec.o || {}, F = fmtOf(table), n = Math.min(table.top, Math.max(1, table.series.length)), max = topOf(o, table, st), ax = o.axis === false ? 0 : textW(fmt(max), fs * .72) + fs * .7, slot = (W - ax) / n, bw = slot * thickOf(o);
        const f = clamp(Math.min(fs * .9, slot * .3), fs * .62, fs), long = table.series.reduce((a, s) => Math.max(a, textW(s.label, f)), 0), turn = long > slot * 1.9, foot = turn ? Math.min(H * .36, long * .72 + f * 1.8) : f * 2.8, imgs = st.rows.some(r => imgOf(spec, r)), is = Math.min(bw, fs * 3), top = fs * 1.5 + (imgs ? is + 4 : 0), y0 = H - foot, Z = boxes(zone).filter(z => z.y + z.h < y0 - fs * 2);
        const need = turn ? f * 1.6 / slot : (Math.max(0, ...st.rows.flatMap(r => wrap(r.label, slot * .98, f, 2)).map(l => textW(l, f))) + f * .5) / slot; let svg = '', ph = Math.max(20, y0 - top); const full = ph, fv = Math.min(fs * .85, slot * .34 + 3), needV = (textW(F(table.max), fv) + fv * .5) / slot;
        if (Z.length) { const rat = ratios(table, o.scale === 'fixed'); for (let k = 0; k < n; k++) { const a = ax + slot * k + (slot - bw) / 2; Z.forEach(z => { if (a + bw > z.x - fs * .4 && a < z.x + z.w + fs * .4 && rat[k] > 0) ph = Math.min(ph, Math.max(full * .3, (y0 - top - z.y - z.h) / rat[k])); }); } }
        if (ax) tickSet(max, Math.max(2, Math.round(ph / (fs * 4)))).forEach(v => { const y = y0 - ph * v / max; svg += `<line class="dg-grid" x1="${r1(ax)}" y1="${r1(y)}" x2="${r1(W)}" y2="${r1(y)}" stroke="${LINE}" stroke-width=".7"/>` + T(ax - fs * .35, y, fmt(v), {size: fs * .72, anchor: 'end', op: .7}); });
        [...st.rows].sort((a, b) => b.rank - a.rank).forEach(r => {
            const g = going(m, r, {W, H}), x = ax + slot * r.rank + (slot - bw) / 2, h = Math.max(r.value > 0 ? 1.5 : 0, ph * clamp(r.value / max, 0, 1) * (g.scale ?? 1)), c = colorOf(spec, table, r), im = imgOf(spec, r), cx = x + bw / 2, seen = cross(st.rows, r, need), op = seen < 1 ? seen : 0;
            let s = bar(spec, {horiz: false, x, y: y0 - h, w: bw, h, fill: c, v: r.value, img: im, attrs: '', tip: tipOf(table, st, r, F)});
            if (im) s += pic(im, cx - is / 2, y0 - h - is - 3, is, r.name);
            const sv = cross(st.rows, r, needV); if (o.values !== false && sv > .02) s += T(cx, y0 - h - (im ? is + 3 : 0) - fs * .7, valueText(table, r, F), {size: fv, anchor: 'middle', op: sv < 1 ? sv : 0, extra: ' class="dg-val"'});
            if (seen > .02) s += turn ? T(cx, y0 + f * .9, cut(r.label, Math.min((foot - f * 1.7) / .7, Math.max(f * 4, (cx - f * .3) / .72)), f), {size: f, anchor: 'end', weight: 600, op, rotate: -45}) : wrap(r.label, slot * .98, f, 2).map((l, i) => T(cx, y0 + f * (.95 + i * 1.12), l, {size: f, anchor: 'middle', weight: 600, op})).join('');
            svg += wrapG('data-crs-bar', r, g, s);
        });
        svg += `<line x1="${r1(ax)}" y1="${r1(y0)}" x2="${r1(W)}" y2="${r1(y0)}" stroke="currentColor" stroke-width="1"/>`;
        const cid = uid('crs');
        return {svg: `<clipPath id="${cid}"><rect x="0" y="0" width="${r1(W)}" height="${r1(H)}"/></clipPath><g clip-path="url(#${cid})">${svg}</g>`, corner: [W, H * .42], kept: ph / full};
    }
    /* ═════════ L'axe des années (courbes, aires) ═════════ */
    function yearsAxis(table, x, y, y1, fs) {
        const w = x(table.to) - x(table.from), t = R.ticks(table.from, table.to, Math.max(2, Math.round(w / (fs * 6)))); let s = `<line x1="${r1(x(table.from))}" y1="${r1(y)}" x2="${r1(x(table.to))}" y2="${r1(y)}" stroke="currentColor" stroke-width="1"/>`;
        t.ticks.filter(v => v >= table.from - 1e-6 && v <= table.to + 1e-6 && Number.isInteger(v)).forEach(v => { s += `<line class="dg-grid" x1="${r1(x(v))}" y1="${r1(y1)}" x2="${r1(x(v))}" y2="${r1(y)}" stroke="${LINE}" stroke-width=".5"/>` + T(x(v), y + fs * .9, String(v), {size: fs * .75, anchor: 'middle', op: .75}); });
        return s;
    }
    /** les points d'une courbe jusqu'à l'année Y : morceaux [{pts, dash}] ; dash : plusieurs années manquent */
    function pathOf(table, s, Y) {
        const out = []; let cur = null; const push = (p, dash) => { if (!cur || cur.dash !== dash) { const last = cur?.pts[cur.pts.length - 1]; cur = {dash, pts: last ? [last] : []}; out.push(cur); } cur.pts.push(p); };
        const P = s.pts, wide = table.step * 1.5;
        for (let i = 0; i < P.length && P[i][0] <= Y + 1e-9; i++) {
            const gap = i > 0 && P[i][0] - P[i - 1][0] > wide;
            if (gap && table.gap === 'empty') { cur = null; push(P[i], false); }
            else if (gap && table.gap === 'hold') { push([P[i][0] - table.step, P[i - 1][1]], true); push(P[i], true); }
            else push(P[i], gap);
        }
        const last = P.filter(p => p[0] <= Y + 1e-9).pop(), v = X.valueAt(P, Y, table.gap, table.step);
        if (last && v && Y > last[0] + 1e-9) push([Y, v.v], !!v.missing);
        return out;
    }
    /** la place libre à droite : la carte du premier et l'année (posées par 🎢 Mouvement sur l'image entière) ne cachent ni une courbe ni son nom */
    const freeX = (zone, x1, W, fs) => { const l = boxes(zone).map(z => z.x - fs * 1.1); /* l'année écrite au bout de l'axe dépasse un peu */ const f = Math.min(x1, ...l); return f > W * .4 ? f : x1; };
    /** les noms au bout des courbes [{y}] → ly : rangés de haut en bas, écartés de hL, et à côté des zones (t : 0 loin d'elles, 1 à leur hauteur — en douceur, rien ne saute) */
    function spread(ends, hL, hi, zones = [], t = 0) {
        const m = hL * .75, run = Z => { const bad = y => Z.find(z => y > z.y - m && y < z.y + z.h + m), out = []; let prev = -Infinity;
            ends.forEach(e => { let y = Math.max(e.y, prev + hL); const z = bad(y); if (z) y = e.y < z.y + z.h / 2 && z.y - m >= prev + hL ? z.y - m : z.y + z.h + m; out.push(prev = y); });
            for (let i = out.length - 1, lim = hi; i >= 0; i--) { let y = Math.min(out[i], lim); for (let k = 0, z; k < 3 && (z = bad(y)); k++) y = z.y - m; out[i] = y; lim = y - hL; } return out; };
        const a = run([]), b = t > 0 && zones.length ? run(zones) : a; ends.forEach((e, i) => { e.ly = a[i] + (b[i] - a[i]) * t; });
    }
    const near = (zone, px, w) => { const l = boxes(zone); return l.length ? {zones: l, t: clamp((px + w - Math.min(...l.map(z => z.x))) / (w * .35 || 1) + 1, 0, 1)} : {zones: [], t: 0}; };
    /* ═════════ 📈 Courbes qui avancent ensemble ═════════ */
    function drawLines(spec, table, st, {W, H, fs, m, zone}) {
        const o = spec.o || {}, F = fmtOf(table), rows = st.rows.filter(r => !r.none), names = rows.length ? rows : [], f = fs * .85, imgs = names.some(r => imgOf(spec, r)), is = fs * 1.8;
        const lab = (r, max) => { const v = o.values === false ? '' : ' · ' + valueText(table, r, F); return cut(r.label, Math.max(f * 2, max - textW(v, f)), f) + v; };
        const top10 = [...table.series].sort((a, b) => b.max - a.max).slice(0, Math.max(table.top, 1)), right = clamp(top10.reduce((a, s) => Math.max(a, textW(s.label + (o.values === false ? '' : ' · ≈ ' + F(s.max) + (table.calc === 'pct' ? ' %' : '')), f)), 0) + fs + (imgs ? is + 4 : 0), W * .12, W * .42);
        let max = 0; if (o.scale === 'fixed') max = table.max; else rows.forEach(r => { const s = table.series[r.i] || {}, S = s.key === r.key ? s : table.series.find(x => x.key === r.key); S.pts.forEach(p => { if (p[0] <= st.year) max = Math.max(max, p[1]); }); max = Math.max(max, r.value); }); max = (max || 1) * 1.04;
        const ax = textW(fmt(max), fs * .72) + fs * .7, x0 = ax, x1 = Math.max(x0 + 20, freeX(zone, W - right, W, fs)), y0 = H - fs * 1.7, y1 = fs * .6, sx = y => x0 + (x1 - x0) * (y - table.from) / ((table.to - table.from) || 1), sy = v => y0 - (y0 - y1) * v / max;
        let svg = yearsAxis(table, sx, y0, y1, fs);
        tickSet(max, Math.max(2, Math.round((y0 - y1) / (fs * 4)))).forEach(v => { svg += `<line class="dg-grid" x1="${r1(x0)}" y1="${r1(sy(v))}" x2="${r1(x1)}" y2="${r1(sy(v))}" stroke="${LINE}" stroke-width=".7"/>` + T(x0 - fs * .35, sy(v), fmt(v), {size: fs * .72, anchor: 'end', op: .7}); });
        const px = sx(st.year), wd = clamp(num(o.lineW) || 3, .5, 12) * clamp(fs / 13, .7, 3);
        // les étiquettes au bout ne se chevauchent pas : rangées de haut en bas, puis écartées
        const ends = rows.map(r => ({r, y: sy(r.value), ly: 0})).sort((a, b) => a.y - b.y || a.r.i - b.r.i), hL = Math.max(f * 1.2, imgs ? is + 2 : 0), nz = near(zone, px, right); spread(ends, hL, H - f * .7, nz.zones, nz.t);
        ends.forEach(e => {
            const r = e.r, c = colorOf(spec, table, r), g = {dx: 0, dy: 0, op: r.alpha}, s = table.series.find(x => x.key === r.key), im = imgOf(spec, r); let t = '';
            pathOf(table, s, st.year).forEach(p => { t += `<polyline points="${p.pts.map(q => `${r1(sx(q[0]))},${r1(sy(q[1]))}`).join(' ')}" fill="none" stroke="${c}" stroke-width="${r2(wd)}" stroke-linejoin="round" stroke-linecap="round"${p.dash ? ` stroke-dasharray="${r1(wd * 2)} ${r1(wd * 2)}"` : ''}/>`; });
            if (o.points) s.pts.filter(p => p[0] <= st.year + 1e-9).forEach(p => { t += `<circle cx="${r1(sx(p[0]))}" cy="${r1(sy(p[1]))}" r="${r1(wd * .9)}" fill="${c}"/>`; });
            t += `<circle cx="${r1(px)}" cy="${r1(e.y)}" r="${r1(wd * 1.6)}" fill="${c}" stroke="${INK}" stroke-width=".8">${tipOf(table, st, r, F)}</circle>`;
            let lx = px + wd * 1.6 + 5; if (Math.abs(e.ly - e.y) > f * .6) t += `<line x1="${r1(px + wd * 1.6)}" y1="${r1(e.y)}" x2="${r1(lx + 2)}" y2="${r1(e.ly)}" stroke="${c}" stroke-width=".8"/>`; lx += 4;
            if (im) { t += pic(im, lx, e.ly - is / 2, is, r.name); lx += is + 4; }
            t += T(lx, e.ly, lab(r, W - lx), {size: f, weight: 600});
            svg += wrapG('data-crs-line', r, g, t);
        });
        void m; return {svg, corner: [x0 + (x1 - x0) * .98, y0 - fs * 1.5]};
    }
    /* ═════════ 🍩 Anneau, camembert et aires ═════════ */
    /** les parts à cet instant : les premiers, puis « Autres » (tout le reste est compté, jamais oublié) */
    function partsOf(table, st) {
        let list = st.rows.filter(r => !r.none).map(r => ({r, v: Math.max(0, r.value) * r.alpha})), all = 0;
        [...table.series, ...(table.rest || [])].forEach(s => { all += Math.max(0, X.valueAt(s.pts, st.year, table.gap, table.step)?.v || 0); });
        const sum = list.reduce((a, p) => a + p.v, 0), others = Math.max(0, all - sum); list = list.sort((a, b) => a.r.i - b.r.i);
        return {list, others: others > all * 1e-6 ? others : 0, all: Math.max(all, sum)};
    }
    function drawRing(spec, table, st, box) {
        const o = spec.o || {}; if (o.view === 'area' || o.view === 'area100') return drawArea(spec, table, st, box);
        const {W, H, fs, zone} = box, F = fmtOf(table), P = partsOf(table, st), side = W > H * 1.25;
        // la liste des noms garde ses lignes (les noms montrés, « Autres », et celui qui passe) : l'anneau ne change jamais de taille en route
        const more = table.series.length > table.top, nS = Math.min(table.top, table.series.length) + (more || table.rest?.length ? 1 : 0), nR = nS + (more ? 1 : 0), f0 = fs * .92, need = clamp(table.series.reduce((a, s) => Math.max(a, textW(s.label, f0)), 0), fs * 5, fs * 16) + f0 * 3 + (o.values === false ? 0 : textW('100,0 %', f0));
        const Z = boxes(zone), zT = Z.length ? Math.max(H * .3, Math.min(H, ...Z.map(z => z.y - fs * .5))) : H, zL = Z.length ? Math.min(W, ...Z.map(z => z.x - fs * .8)) : W, gridOf = w => { const cols = clamp(Math.floor(w / need), 1, 3), lines = Math.ceil(nR / cols); return {cols, lines, w, h: lines * fs * 1.6}; };
        let G, Rr, cx, cy, lx, ys, bottom; // G : la grille des noms ; dessous, elle va au-dessus de la carte du premier, ou à sa gauche : là où l'anneau reste le plus grand
        if (side) { Rr = Math.max(20, Math.min(W * .28, H * .47)); cx = Rr + fs; cy = H / 2; lx = cx + Rr + fs * 1.6; const beside = zL - lx > Math.min(need, fs * 12); bottom = beside ? H : zT; const w = Math.min((beside ? zL : W) - lx, need + fs * 1.5); G = {cols: 1, lines: nR, w}; }
        else { const a = gridOf(W), b = Z.length && zL > W * .45 ? gridOf(zL) : null, ra = Math.min(W * .44, (zT - a.h - fs * 1.4) / 2), rb = b ? Math.min(W * .44, zT / 2 - fs * .4, (H - b.h - fs * 1.4) / 2) : 0, left = rb > ra + 1; G = left ? b : a; bottom = left ? H : zT; Rr = Math.max(20, Math.min(W, H) * .2, left ? rb : ra); cx = W / 2; cy = Rr + fs * .3 + Math.max(0, Math.min(bottom - Rr * 2 - fs * 1.4 - G.h, zT - Rr * 2 - fs * .8) / 2); lx = left ? 0 : Math.max(0, (W - Math.min(W, G.cols * need * 1.25)) / 2); G.w -= lx * 2; }
        const ri = o.view === 'pie' ? 0 : Rr * clamp(num(o.hole) || 58, 20, 85) / 100;
        const parts = [...P.list.map(p => ({...p, c: colorOf(spec, table, p.r), l: p.r.label})), ...(P.others ? [{v: P.others, c: GREY, l: i18n('Autres'), other: true}] : [])], tot = P.all || 1; let a = -Math.PI / 2, svg = '';
        const arc = (r, t) => `${r2(cx + r * Math.cos(t))} ${r2(cy + r * Math.sin(t))}`;
        parts.forEach(p => { const d = p.v / tot * Math.PI * 2, b = a + d; if (d < 1e-4) { a = b; return; } const big = d > Math.PI ? 1 : 0, name = p.l, full = d > Math.PI * 2 - 1e-4;
            const path = full ? `M${arc(Rr, a)}A${r2(Rr)} ${r2(Rr)} 0 1 1 ${arc(Rr, a + Math.PI)}A${r2(Rr)} ${r2(Rr)} 0 1 1 ${arc(Rr, a)}Z${ri ? `M${arc(ri, a)}A${r2(ri)} ${r2(ri)} 0 1 0 ${arc(ri, a + Math.PI)}A${r2(ri)} ${r2(ri)} 0 1 0 ${arc(ri, a)}Z` : ''}`
                : `M${arc(Rr, a)}A${r2(Rr)} ${r2(Rr)} 0 ${big} 1 ${arc(Rr, b)}L${ri ? `${arc(ri, b)}A${r2(ri)} ${r2(ri)} 0 ${big} 0 ${arc(ri, a)}` : `${r2(cx)} ${r2(cy)}`}Z`;
            const mid = a + d / 2, rm = ri ? (Rr + ri) / 2 : Rr * .65, im = p.r && imgOf(spec, p.r), is = Math.min(fs * 2.4, (Rr - ri) * .7);
            svg += `<g data-crs-part="${esc(p.r?.name ?? name)}"><path d="${path}" fill="${p.c}" stroke="${NOTE_BG(o) || '#ffffff'}" stroke-width="1.5" fill-rule="evenodd">${tip(`${name} : ${F(p.v)}${table.unit && table.unit !== '%' ? ' ' + table.unit : ''} · ${fmt(p.v / tot * 100, 1)} % (${yearWord(st.year)})`)}</path>${im && d * rm > is * 1.1 ? pic(im, cx + rm * Math.cos(mid) - is / 2, cy + rm * Math.sin(mid) - is / 2, is, p.r.name) : d * rm > fs * 2.6 ? T(cx + rm * Math.cos(mid), cy + rm * Math.sin(mid), fmt(p.v / tot * 100, 0) + ' %', {size: Math.min(fs, (Rr - ri) * .4), anchor: 'middle', weight: 700, fill: contrast(p.c)}) : ''}</g>`; a = b; });
        if (!P.all) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rr)}" fill="none" stroke="${LINE}"/>`;
        // la liste des noms à côté (ou dessous) : elle ne saute pas, l'ordre reste le même
        const y0 = side ? 0 : cy + Rr + fs, lh = clamp((bottom - y0) / Math.max(1, G.lines), fs * .8, fs * (side ? 1.7 : 1.6)), cw = G.w / G.cols, f = Math.min(f0, lh * .8); ys = side ? Math.max(0, Math.min(bottom / 2 - nS * lh / 2, bottom - nR * lh)) : y0;
        parts.forEach((p, i) => { const x = lx + (i % G.cols) * cw, y = ys + Math.floor(i / G.cols) * lh + lh / 2, v = o.values === false ? '' : `${fmt(p.v / tot * 100, 1)} %`; svg += `<rect x="${r1(x)}" y="${r1(y - f * .45)}" width="${r1(f * .9)}" height="${r1(f * .9)}" fill="${p.c}"/>` + T(x + f * 1.3, y, cut(p.l, cw - f * 2 - textW(v + '  ', f), f), {size: f, weight: 600}) + (v ? T(x + cw - f * .5, y, v, {size: f, anchor: 'end'}) : ''); });
        if (ri > fs * 2.4 && table.calc !== 'pct') svg += T(cx, box.noYear ? cy : cy + fs * 2, F(P.all) + (table.unit ? ' ' + table.unit : ''), {size: Math.min(fs * (box.noYear ? 1.1 : .85), ri * 2 / Math.max(1, textW(F(P.all) + ' ' + table.unit, 1)) * .85), anchor: 'middle', op: .8});
        return {svg, year: ri > fs * 2 ? {x: cx, y: cy - fs * .5, size: Math.min(ri * .6, fs * 4), anchor: 'middle', op: .9} : null, corner: [W, H]};
    }
    function drawArea(spec, table, st, {W, H, fs, zone}) {
        const o = spec.o || {}, F = fmtOf(table), S = [...table.series].sort((a, b) => b.max - a.max || a.i - b.i), keep = S.slice(0, table.top).sort((a, b) => a.i - b.i), rest = [...S.slice(table.top), ...(table.rest || [])], pc = o.view === 'area100';
        const ys = [...new Set([table.from, ...table.years.filter(y => y < st.year), st.year])].sort((a, b) => a - b), val = (s, y) => Math.max(0, X.valueAt(s.pts, y, table.gap, table.step)?.v || 0), cols = ys.map(y => { const v = keep.map(s => val(s, y)); if (rest.length) v.push(rest.reduce((t, s) => t + val(s, y), 0)); return v; });
        const tot = cols.map(c => c.reduce((a, b) => a + b, 0)); let max = pc ? 100 : Math.max(...tot, 0); if (!pc && o.scale === 'fixed') table.years.forEach(y => { max = Math.max(max, keep.reduce((t, s) => t + val(s, y), 0) + rest.reduce((t, s) => t + val(s, y), 0)); }); max = (max || 1) * (pc ? 1 : 1.03);
        const f = fs * .85, labs = keep.map(s => s.label), right = clamp(labs.reduce((a, l) => Math.max(a, textW(l, f)), 0) + fs * 1.2, W * .12, W * .34), x0 = textW(fmt(max), fs * .72) + fs * .7, x1 = Math.max(x0 + 20, freeX(zone, W - right, W, fs)), y0 = H - fs * 1.7, y1 = fs * .5, sx = y => x0 + (x1 - x0) * (y - table.from) / ((table.to - table.from) || 1), sy = v => y0 - (y0 - y1) * v / max;
        let svg = '', acc = cols.map(() => 0); const ends = [];
        tickSet(max, Math.max(2, Math.round((y0 - y1) / (fs * 4)))).forEach(v => { svg += T(x0 - fs * .35, sy(v), fmt(v) + (pc ? ' %' : ''), {size: fs * .72, anchor: 'end', op: .7}); });
        [...keep, ...(rest.length ? [null] : [])].forEach((s, j) => { const lo = acc.slice(); acc = acc.map((a, i) => a + (pc ? (tot[i] ? cols[i][j] / tot[i] * 100 : 0) : cols[i][j])); const c = s ? colorOf(spec, table, s) : GREY, l = s ? s.label : i18n('Autres'), v = cols[cols.length - 1][j];
            svg += `<g data-crs-part="${esc(s ? s.name : l)}"><polygon points="${[...ys.map((y, i) => `${r1(sx(y))},${r1(sy(acc[i]))}`), ...ys.map((y, i) => `${r1(sx(y))},${r1(sy(lo[i]))}`).reverse()].join(' ')}" fill="${c}" fill-opacity=".88" stroke="${INK}" stroke-width=".6">${tip(`${l} : ${F(v)}${table.unit ? ' ' + table.unit : ''} (${yearWord(st.year)})`)}</polygon></g>`;
            if (v > 0) ends.push({l, c, y: (sy(acc[acc.length - 1]) + sy(lo[lo.length - 1])) / 2}); });
        const px = sx(st.year), nz = near(zone, px, right); ends.sort((a, b) => a.y - b.y); spread(ends, f * 1.15, H - f * .6, nz.zones, nz.t); ends.forEach(e => { svg += `<line x1="${r1(px)}" y1="${r1(e.y)}" x2="${r1(px + fs * .6)}" y2="${r1(e.ly)}" stroke="${e.c}" stroke-width="1.2"/>` + T(px + fs * .8, e.ly, cut(e.l, W - px - fs * .8, f), {size: f, weight: 600}); });
        svg += yearsAxis(table, sx, y0, y1, fs);
        return {svg, corner: [x1, y1 + fs * 3]};
    }
    /* ═════════ 🫧 Bulles qui voyagent ═════════ */
    const bubMem = new Map();
    /** quatre courbes par nom (→, ↑, taille, couleur) : prises dans les colonnes x, y, size du tableau, ou dans plusieurs données (o.course.axes = {x, y, size, color} : l'id d'une donnée) */
    function bubbleData(spec, table) {
        const rows = (Array.isArray(spec.rows) ? spec.rows : []).filter(r => r && typeof r === 'object'), ax = obj(obj(spec.o?.course).axes), native = rows.some(r => String(r.x ?? '') !== '' && String(r.y ?? '') !== '');
        const hit = bubMem.get(table); if (hit && hit.a === JSON.stringify(ax)) return hit.d;
        const m = new Map(), of = n => { let e = m.get(n); if (!e) m.set(n, e = {name: n, i: m.size, color: '', group: '', img: '', x: [], y: [], s: [], c: []}); return e; };
        if (native) rows.forEach(r => { const n = str(r.name, 120), y = X.yearOf(r.year), a = num(r.x), b = num(r.y), s = num(r.size); if (!n || y === null || !Number.isFinite(a) || !Number.isFinite(b)) return; const e = of(n); e.x.push([y, a]); e.y.push([y, b]); e.s.push([y, Number.isFinite(s) ? Math.max(0, s) : 1]); if (Number.isFinite(num(r.tint))) e.c.push([y, num(r.tint)]); e.color ||= R.color(r.color, ''); e.group ||= str(r.group, 80); e.img ||= r.img || ''; });
        else { const ids = [...new Set(table.series.map(s => s.src))], pickS = k => (ids.includes(ax[k]) ? ax[k] : undefined), sx = pickS('x') ?? ids[0], sy = pickS('y') ?? ids[1], ss = ax.size === '' ? undefined : pickS('size') ?? ids[2], sc = pickS('color');
            if (sy !== undefined) table.series.forEach(s => { const e = of(s.name); [['x', sx], ['y', sy], ['s', ss], ['c', sc]].forEach(([k, id]) => { if (id !== undefined && s.src === id) e[k] = s.pts; }); e.color ||= s.own ? R.color(s.own, '') : ''; /* sans couleur à elle : celle de son groupe, sinon la palette */ e.group ||= s.group; e.img ||= s.img; }); }
        const lab = k => { if (ax[k] === '') return ''; const id = ax[k] ?? undefined, ids = [...new Set(table.series.map(s => s.src))], i = {x: 0, y: 1, size: 2, color: 9}[k], S = table.sources.find(s => s.id === (id || ids[i])); return S ? [S.label, S.meta.unit].filter(Boolean).join(' — ') : ''; };
        const list = [...m.values()].filter(e => e.x.length && e.y.length); list.forEach(e => ['x', 'y', 's', 'c'].forEach(k => { e[k] = [...e[k]].sort((a, b) => a[0] - b[0]); }));
        const d = {list, labels: {x: lab('x'), y: lab('y'), size: lab('size'), color: lab('color')}, native, noSize: native ? !rows.some(r => Number.isFinite(num(r.size))) : !list.some(e => e.s.length), from: Math.min(...list.flatMap(e => [e.x[0][0]])), to: Math.max(...list.flatMap(e => [e.x[e.x.length - 1][0]]))};
        d.max = list.reduce((a, e) => Math.max(a, ...e.s.map(p => p[1])), 0) || 1; d.top = new Set([...list].sort((a, b) => Math.max(0, ...b.s.map(p => p[1])) - Math.max(0, ...a.s.map(p => p[1]))).slice(0, table.top).map(e => e.name));
        bubMem.set(table, {a: JSON.stringify(ax), d}); if (bubMem.size > 8) bubMem.delete(bubMem.keys().next().value); return d;
    }
    function drawBubbles(spec, table, st, {W, H, fs, zone}) {
        const o = spec.o || {}, D = bubbleData(spec, table), L = D.list.filter(e => D.top.has(e.name)); if (!L.length) return empty(W, fs, 'Les bulles demandent deux données : une pour aller de gauche à droite, une pour monter. Ajoute-les dans « Partir des données ».');
        const Y = st.year, log = !!o.logX, step = table.step, at = (p, y) => X.valueAt(p, y, table.gap, step), xs = L.flatMap(e => e.x.map(p => p[1])).filter(v => !log || v > 0), vs = L.flatMap(e => e.y.map(p => p[1])); if (!xs.length) return empty(W, fs, 'L’échelle logarithmique demande des valeurs plus grandes que 0.');
        const pad = (a, b) => { const d = (b - a) || Math.abs(a) || 1; return [a >= 0 && a - d * .12 < 0 ? 0 : a - d * .12, b + d * .14]; }, lx = log ? [Math.log10(Math.min(...xs)) - .1, Math.log10(Math.max(...xs)) + .1] : pad(Math.min(...xs), Math.max(...xs)), ly = pad(Math.min(...vs), Math.max(...vs)), tx = R.ticks(lx[0], lx[1], Math.max(3, Math.round(W / (fs * 10)))), ty = R.ticks(ly[0], ly[1], Math.max(3, Math.round(H / (fs * 5))));
        const yz = zone?.year, x0 = fs * 3.8, x1 = W - fs * .5, y1 = fs * .3, y0 = Math.min(H - fs * 3, yz && yz.y > H * .55 ? yz.y - fs * 2.9 : H), sx = v => x0 + ((log ? Math.log10(Math.max(v, 1e-9)) : v) - tx.lo) / ((tx.hi - tx.lo) || 1) * (x1 - x0), sy = v => y0 - (v - ty.lo) / ((ty.hi - ty.lo) || 1) * (y0 - y1), rM = clamp(Math.min(W, H) * .1, 8, 90) * clamp(num(o.bubble) || 1, .3, 3);
        const groups = [...new Set(L.map(e => e.group).filter(Boolean))], tints = L.flatMap(e => e.c.map(p => p[1])), cLo = Math.min(...tints), cHi = Math.max(...tints), col = e => { const c = e.c.length ? at(e.c, Y) : null; if (c && cHi > cLo) return mix(hex(o.tint1) ? o.tint1 : '#ffe08a', hex(o.tint2) ? o.tint2 : '#b3261e', (c.v - cLo) / (cHi - cLo)); if (e.color) return e.color; const s = table.series.find(x => x.name === (e.group ? L.find(q => q.group === e.group).name : e.name)); return s ? colorOf(spec, table, s) : '#4e79a7'; };
        let svg = '';
        tx.ticks.forEach(t => { const v = log ? 10 ** t : t, x = sx(v); if (x < x0 - 1 || x > x1 + 1) return; svg += `<line class="dg-grid" x1="${r1(x)}" y1="${r1(y1)}" x2="${r1(x)}" y2="${r1(y0)}" stroke="${LINE}" stroke-width=".6"/>` + T(x, y0 + fs * .85, fmt(v), {size: fs * .75, anchor: 'middle', op: .75}); });
        ty.ticks.forEach(v => { const y = sy(v); if (y < y1 - 1 || y > y0 + 1) return; svg += `<line class="dg-grid" x1="${r1(x0)}" y1="${r1(y)}" x2="${r1(x1)}" y2="${r1(y)}" stroke="${LINE}" stroke-width=".6"/>` + T(x0 - fs * .3, y, fmt(v), {size: fs * .75, anchor: 'end', op: .75}); });
        svg += `<rect x="${r1(x0)}" y="${r1(y1)}" width="${r1(x1 - x0)}" height="${r1(y0 - y1)}" fill="none" stroke="currentColor" stroke-width="1"/>` + T((x0 + x1) / 2, y0 + fs * 2.1, cut(str(o.xLabel, 90) || D.labels.x || 'x', x1 - x0, fs * .85), {size: fs * .85, anchor: 'middle', weight: 700}) + T(fs * .6, (y0 + y1) / 2, cut(str(o.yLabel, 90) || D.labels.y || 'y', y0 - y1, fs * .85), {size: fs * .85, anchor: 'middle', weight: 700, rotate: -90});
        const now = L.map(e => ({e, x: at(e.x, Y), y: at(e.y, Y), s: e.s.length ? at(e.s, Y) : {v: D.max * .25}})).filter(p => p.x && p.y && p.s && (!log || p.x.v > 0)).sort((a, b) => b.s.v - a.s.v || a.e.i - b.e.i), cid = uid('crs');
        let trail = '', bub = ''; now.forEach(p => { const e = p.e, c = col(e), r = Math.max(3, Math.sqrt(Math.max(0, p.s.v) / D.max) * rM), x = sx(p.x.v), y = sy(p.y.v), im = okImg(e.img) || imgOf(spec, e), comp = p.x.computed || p.y.computed;
            if (o.trails !== false) { const T0 = e.x.filter(q => q[0] <= Y + 1e-9).map(q => { const b = at(e.y, q[0]); return b ? [sx(q[1]), sy(b.v)] : null; }).filter(Boolean); T0.push([x, y]); if (T0.length > 1) trail += `<polyline points="${T0.map(q => `${r1(q[0])},${r1(q[1])}`).join(' ')}" fill="none" stroke="${c}" stroke-width="1.4" stroke-opacity=".5"/>`; }
            const u = D.labels, id = uid('crs'); bub += `<g data-crs-bubble="${esc(e.name)}">${tip(`${e.name} (${yearWord(Y)}) : ${str(o.xLabel, 60) || u.x || 'x'} ${fmt(p.x.v)} · ${str(o.yLabel, 60) || u.y || 'y'} ${fmt(p.y.v)} · ${str(o.sizeLabel, 60) || u.size || i18n('taille')} ${fmt(p.s.v)}${comp ? ' — ' + i18n('valeur calculée entre deux dates') : ''}`)}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${c}" fill-opacity=".78" stroke="${INK}" stroke-width=".9"/>${im && r > 8 ? `<clipPath id="${id}"><circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r * .86)}"/></clipPath><g clip-path="url(#${id})"><image href="${esc(im)}" x="${r1(x - r * .86)}" y="${r1(y - r * .86)}" width="${r1(r * 1.72)}" height="${r1(r * 1.72)}" preserveAspectRatio="xMidYMid slice"/></g>` : ''}${o.names === false ? '' : T(x, Math.max(y1 + fs * .5, y - r - fs * .55), cut(e.name, W * .3, fs * .8), {size: fs * .8, anchor: 'middle', weight: 600, halo: NOTE_BG(o)})}</g>`; });
        svg += `<clipPath id="${cid}"><rect x="${r1(x0)}" y="${r1(y1)}" width="${r1(x1 - x0)}" height="${r1(y0 - y1)}"/></clipPath><g clip-path="url(#${cid})">${trail}${bub}</g>`;
        const legend = tints.length && cHi > cLo ? [{label: `${D.labels.color} : ${fmt(cLo)}`, color: hex(o.tint1) ? o.tint1 : '#ffe08a'}, {label: fmt(cHi), color: hex(o.tint2) ? o.tint2 : '#b3261e'}] : groups.map(g => ({label: g, color: col(L.find(e => e.group === g))}));
        return {svg, legend, foot: !D.noSize ? [] : [{k: 'note', text: i18n('Pas de donnée pour la taille : toutes les bulles ont la même.')}], year: {x: (x0 + x1) / 2, y: (y0 + y1) / 2, size: clamp((y0 - y1) * .3, 24, 220), anchor: 'middle', op: .12, back: true}, corner: [W, H]};
    }
    /* ═════════ 🗺️ Carte et classement ensemble ═════════ */
    function drawMap(spec, table, st, box) {
        const {W, H, fs, m, zone} = box, o = spec.o || {}, G = GC(), side = W > H * .95 && W > 520, mw = side ? W * clamp(num(o.mapW) || 58, 30, 75) / 100 : W, gap = fs * 1.4, mh = side ? H : H * .55;
        const under = Math.min(...boxes(zone).filter(z => z.x + z.w > mw + gap).map(z => z.y - fs * .5), H), above = side && under > H * .4, dx = side ? mw + gap : 0, dy = side ? 0 : mh + gap, by = z => (z ? {...z, x: z.x - dx, y: z.y - dy} : null); // à côté de la carte, le classement s'arrête au-dessus de ce qui est posé ; dessous, ses barres s'arrêtent à gauche
        const rk = {W: side ? W - mw - gap : W, H: side ? (above ? under : H) : H - mh - gap, fs, m, compact: true, zone: above ? null : {leader: by(zone?.leader), year: by(zone?.year)}}, B = rk.W > 80 ? drawBars(spec, table, st, rk) : {svg: ''}, ranking = `<g transform="translate(${side ? r1(mw + gap) : 0} ${side ? 0 : r1(mh + gap)})">${B.svg}</g>`;
        if (!G?.fitView) return {svg: ranking, corner: [W, H], foot: [{k: 'warn', text: i18n('Le fond de carte n’est pas chargé.')}]};
        const S = {...spec, o: {...o, height: mh}, places: spec.places}, M = G.MAPS[G.mapOf(o)], pre = G.viewOf(o), b0 = G.baseIdOf(S.o, pre), c0 = G.ctxIdOf(S.o, b0, pre);
        const w0 = G.needBases(spec, mw, [b0, c0, 'monde-110m']); if (w0) return {svg: `<g>${w0.svg}</g>` + ranking, corner: [W, H], wait: true};
        const list = [G.loaded(b0), c0 ? G.loaded(c0) : null, G.loaded('monde-110m')].filter(Boolean), zones = o.mapStyle === 'zones', pos = new Map(), lost = [];
        table.series.forEach(s => { if (Number.isFinite(s.lat)) { pos.set(s.key, {p: [s.lon, s.lat]}); if (!zones) return; } const z = G.matchZone(list[0], s.name), q = pos.get(s.key) || (z ? {p: z.label} : G.placeOf(spec, s.name, list) ? {p: G.placeOf(spec, s.name, list)} : null); if (q) pos.set(s.key, {...q, z: z?.id}); else lost.push(s.label); });
        const pts = [...pos.values()].map(q => ({p: q.p})), view = G.viewOf(o, (!o.frame && o.fit !== false && pts.length ? G.fitView(pts, o) : null) || M.view), bid = G.baseIdOf(S.o, view), cid = G.ctxIdOf(S.o, bid, view), w1 = G.needBases(spec, mw, [bid, cid]); if (w1) return {svg: `<g>${w1.svg}</g>` + ranking, corner: [W, H], wait: true};
        const base = G.loaded(bid), ctx = cid ? G.loaded(cid) : null, id = uid('crsm'), pr = G.fitProj(G.projOf(o, view), view, mw, mh, false); pr.allOutre = true;
        const cur = st.rows.filter(r => !r.none), max = topOf(o, table, st), byZ = new Map(); if (zones) cur.forEach(r => { const z = pos.get(r.key)?.z; if (z !== undefined && z !== null) byZ.set(z, r); });
        const land = R.color(o.zoneColor, G.LAND), F = fmtOf(table), B0 = G.drawBase({...S, o: {...S.o, borderColor: o.borderColor || '#b9b3a4'}}, base, ctx, pr, mw, pr.h, z => { const r = byZ.get(z.id); return r ? {fill: mix(land, colorOf(spec, table, r), (.25 + .75 * clamp(r.value / max, 0, 1)) * r.alpha), title: `${r.label} : ${valueText(table, r, F)}`} : {fill: land, title: ''}; }, id);
        let dots = '', words = ''; const rM = clamp(Math.min(mw, mh) * .11, 8, 80) * clamp(num(o.bubble) || 1, .3, 3);
        [...cur].filter(r => !(zones && byZ.get(pos.get(r.key)?.z) === r)).sort((a, b) => b.value - a.value || a.i - b.i).forEach(r => { const q = pos.get(r.key); if (!q) return; const [x, y] = pr.p(q.p[0], q.p[1]); if (!Number.isFinite(x) || !Number.isFinite(y)) return; const rr = Math.max(2.5, Math.sqrt(clamp(r.value / max, 0, 1)) * rM), im = imgOf(spec, r);
            dots += wrapG('data-crs-point', r, {dx: 0, dy: 0, op: r.alpha}, `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(rr)}" fill="${colorOf(spec, table, r)}" fill-opacity=".78" stroke="${INK}" stroke-width=".9">${tipOf(table, st, r, F)}</circle>${im ? pic(im, x - fs * .8, y - fs * .8, fs * 1.6, r.name) : ''}`); if (o.names !== false) words += `<g${r.alpha < 1 ? ` opacity="${r2(r.alpha)}"` : ''}>${T(x, y - rr - fs * .5, cut(r.label, mw * .35, fs * .75), {size: fs * .75, anchor: 'middle', weight: 600, halo: '#ffffffcc', fill: INK})}</g>`; });
        const attr = G.attrOf(base, ctx), svg = `<g data-geo-map="${id}">${B0.svg}<g clip-path="url(#${id}c)">${dots}${words}</g><text x="${r1(mw - 4)}" y="${r1(pr.h - 4)}" font-size="${r2(clamp(fs * .55, 6, 14))}" text-anchor="end" fill="#555">${esc(cut(attr, mw * .95, clamp(fs * .55, 6, 14)))}</text><rect data-geo-hit="1" width="${r1(mw)}" height="${r1(pr.h)}" fill="none" stroke="${INK}" stroke-width=".8"/></g>` + ranking;
        return {svg, geo: {uid: id, pr, w: mw, h: pr.h}, corner: [W, H], foot: lost.length ? [{k: 'warn', text: i18n('⚠ Lieux sans position : {list}', {list: lost.slice(0, 6).join(', ') + (lost.length > 6 ? '…' : '')})}] : []};
    }

    /* ═════════ L'assemblage : un dessin, ou un par donnée (une seule horloge), l'année, les notes ═════════ */
    const DRAW = {barrace: drawBars, coursecols: drawCols, courselines: drawLines, coursering: drawRing, bubblemove: drawBubbles, coursemap: drawMap};
    /** la hauteur du dessin quand elle n'est pas imposée par un format */
    function bodyH(spec, table, W, fs) {
        const o = spec.o || {}, k = spec.kind, own = num(o.bodyH); if (own > 0) return clamp(own, 120, 4000);
        const n = Math.min(table.top, Math.max(1, table.series.length));
        const h = k === 'barrace' ? n * clamp(fs * 2.3, 18, 60) + fs * 1.5 : k === 'coursemap' ? (W > 520 ? W * .58 : W * 1.5) : k === 'coursering' && !String(o.view || '').startsWith('area') ? (W > 520 ? W * .5 : W * 1.35) : W > 520 ? clamp(W * .56, 240, 900) : W * (k === 'coursecols' ? 1.3 : .8); // sur un téléphone, plus haut que large : les colonnes gardent leur place sous l'année
        return clamp(h, 160, 2400);
    }
    const CALC_NOTE = {pct: 'En pour cent du total de chaque année.', per100: 'Pour 100 habitants.', base100: 'Base 100 : la première année connue de chaque nom vaut 100.', cumul: 'Total qui s’ajoute depuis la première année.', avg: 'Moyenne sur {n} ans.'};
    /** les notes du bas : l'unité, le calcul, les valeurs calculées, ce qui n'est pas montré, les sources ; les mêmes à chaque image (rien ne saute) */
    function footNotes(spec, table) {
        const o = spec.o || {}, out = [], u = str(table.unit, 90);
        const bits = []; if (spec.kind !== 'bubblemove') { if (table.calc !== 'n') bits.push(i18n(CALC_NOTE[table.calc], {n: String(table.window)})); if (u && u !== '%' && table.calc !== 'per100' && table.calc !== 'base100') { if (!table.split) bits.push(i18n('Unité : {u}.', {u})); } else if (!u && !o.unit && !table.split) bits.push(i18n('Unité : nombre.')); }
        if (table.series.some(s => s.pts.length > 1)) bits.push(i18n({smooth: 'Entre deux dates connues, les valeurs sont calculées.', hold: 'Entre deux dates connues, les valeurs sont calculées ; quand des années manquent, la dernière valeur est gardée.', empty: 'Entre deux dates connues, les valeurs sont calculées ; quand des années manquent, rien n’est montré.'}[table.gap]) + (table.holes && table.gap !== 'empty' ? ' ' + i18n('Le signe ≈ marque les années manquantes.') : ''));
        if (bits.length) out.push({k: 'note', text: bits.join(' ')});
        // le vrai nombre de noms : une donnée très fournie n'en garde que les plus grands (meta.names dit combien elle en avait)
        const by = new Map(), names = table.ranked || table.series; names.forEach(s => by.set(s.src, (by.get(s.src) || 0) + 1)); const had = s => num(s.meta.names) || 0, all = table.cfg.merge ? Math.max(names.length, ...table.sources.map(had)) : names.length + table.sources.reduce((t, s) => t + (by.has(s.id) ? Math.max(0, had(s) - by.get(s.id)) : 0), 0);
        if (all > table.top && spec.kind !== 'coursering' && !table.split) out.push({k: 'note', text: i18n('{n} noms en tout ; les {k} premiers sont montrés.', {n: fmt(all, 0), k: String(table.top)})});
        if (table.splitMore) out.push({k: 'note', text: i18n('Quatre dessins au plus sur une image : {n} autres données ne sont pas montrées.', {n: String(table.splitMore)})});
        if (table.noPop?.length) out.push({k: 'warn', text: i18n('Pas de population pour : {list}. Choisis-la dans « Partir des données ».', {list: table.noPop.slice(0, 4).join(', ')})});
        const src = [...new Set(table.sources.map(s => str(s.meta.source || s.source, 160) || s.label).filter(Boolean))]; if (src.length && !o.source) out.push({k: 'src', text: i18n('Source : {s}', {s: src.slice(0, 8).join(' ; ') + (src.length > 8 ? ' ; ' + i18n('et {n} autres', {n: String(src.length - 8)}) : '')})}); // beaucoup de données : les huit premières sources et le nombre des autres ; la liste entière est dans « Partir des données »
        return out;
    }
    function render(spec, W, fs) {
        const o = spec.o || {}, table = X.build(spec), kind = spec.kind, live = obj(o.__course), m = X.motionOf(live.live ? o.motion : {...obj(o.motion), overtake: 'snap'}); // image fixe : chaque nom à sa place, sans dépassement en cours
        if (!table.series.length && !(kind === 'bubblemove' && (spec.rows || []).length)) return empty(W, fs, table.noPop?.length ? 'Pas de population : choisis-la dans « Partir des données » pour compter pour 100 habitants.' : 'Ajoute des lignes : un nom, une année, une valeur.');
        const Y = shown(o, table), st = X.atYear(table, Y, m), H = live.h > 0 ? live.h : bodyH(spec, table, W, fs), draw = DRAW[kind] || drawBars; let svg = '', legend = [], foot = [], D, geo;
        if (table.split?.length > 1 && kind !== 'bubblemove') { // 🪟 un dessin par donnée, une seule horloge
            const n = table.split.length, cols = table.cfg.dir === 'col' || W < 480 || (!table.cfg.dir && live.h > 0 && H > W * 1.05 && n < 4) ? 1 : n === 4 ? 2 : W / n < 230 ? 2 : n, lines = Math.ceil(n / cols), g = fs * 1.6, cw = (W - g * (cols - 1)) / cols, all = live.h > 0 ? H : lines * (kind === 'barrace' ? H : H * .8) + g * (lines - 1), yz = live.zone?.year, high = yz && yz.y + yz.h / 2 < all * .5, y9 = yz && high && yz.y + yz.h < all * .4 ? yz.y + yz.h + fs * .4 : 0, end = yz && !high && yz.y > all * .6 ? Math.min(all, yz.y - fs * .2) : all, ch = (end - y9 - g * (lines - 1)) / lines, th = fs * 1.7, f2 = fs * (cols > 1 ? .88 : 1); // l'année garde sa bande : elle ne passe sur aucun dessin
            table.split.forEach((t2, i) => { const x = (i % cols) * (cw + g), y = y9 + Math.floor(i / cols) * (ch + g), s2 = X.atYear(t2, Y, m), d = draw(spec, t2, s2, {W: cw, H: ch - th, fs: f2, m, noYear: true}); foot.push(...(d.foot || [])); legend = legend.length ? legend : d.legend || [];
                svg += `<g data-crs-split="${esc(t2.src)}" transform="translate(${r1(x)} ${r1(y)})">${T(0, fs * .6, cut(t2.label || i18n('Donnée {n}', {n: i + 1}), cw * (t2.unit ? .68 : 1), fs * .95), {size: fs * .95, weight: 700})}${t2.unit ? T(cw, fs * .6, cut(t2.unit, cw * .3, fs * .75), {size: fs * .75, anchor: 'end', op: .75}) : ''}<g transform="translate(0 ${r1(th)})">${d.svg}</g></g>`; });
            D = {corner: [W, all]};
        } else {
            const z0 = live.zone, wide = z0?.year && z0.year.w > z0.year.h * 5 && z0.year.y > H * .55, zone = wide ? {...z0, year: null} : z0; // une frise prend toute la largeur : le dessin s'arrête au-dessus
            D = draw(spec, table, st, {W, H: wide ? Math.min(H, z0.year.y - fs * .5) : H, fs, m, zone, noYear: !!live.noYear}); if (D.h) return D; svg = D.svg; legend = D.legend || []; foot = D.foot || []; geo = D.geo; }
        const HH = D.corner && table.split?.length > 1 && kind !== 'bubblemove' ? Math.max(D.corner[1], live.h > 0 ? H : 0) : H;
        // l'année en grand dans le fond ; l'onglet 🎢 Mouvement peut la remplacer (cadran, compteur, frise) et poser la carte du premier, les bulles
        let dec = null; try { dec = typeof ext.courseDecor === 'function' ? ext.courseDecor({spec, st, table, W, H: HH, fs, format: str(live.format, 10), kind}) : null; } catch (e) { console.error(e); }
        const yOff = obj(obj(o.motion).year).on === false || dec?.noYear || live.noYear; let back = '';
        if (!yOff) { const y0 = D.year || {x: D.corner[0] - fs * .2, y: D.corner[1] - fs * 1.7, size: clamp(fs * 3.6, 20, W * .13), anchor: 'end', op: .24}, t = T(y0.x, y0.y, yearWord(st.year), {size: y0.size, anchor: y0.anchor, weight: 800, op: y0.op, extra: ' data-crs-year="1"'}); if (y0.back) back = t; else svg += t; }
        svg = back + svg + (dec?.svg || '');
        const low = boxes(live.zone).filter(z => z.y + z.h > HH + fs * .3), footW = low.length ? Math.min(...low.map(z => z.x)) - fs : 0; // les notes passent à la ligne avant l'année
        return {h: HH, ...(footW > W * .35 ? {footW} : {}), svg: `<g data-crs="${esc(kind)}" data-crs-at="${r2(st.year)}">${svg}</g>`, legend, foot: [...footNotes(spec, table), ...foot], ...(geo ? {geo} : {}), desc: i18n('{what}, année {y} : {list}.', {what: i18n(K[kind]?.label || ''), y: yearWord(st.year), list: st.rows.slice(0, 5).map(r => `${r.label} ${fmt(r.value)}`).join(', ')})};
    }

    /* ═════════ La taille exacte d'un format (vidéo, image, impression) ═════════ */
    const fitMem = new Map(), sizeOf = svg => { const x = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/); return x ? [Number(x[1]), Number(x[2])] : null; };
    /** où commence le dessin dans l'image entière : [x, y] */
    const offsetOf = svg => { const i = svg.indexOf('<g data-crs="'), l = i < 0 ? [] : [...svg.slice(0, i).matchAll(/<g[^>]* transform="translate\((-?[\d.]+)[ ,]+(-?[\d.]+)\)([^"]*)"/g)]; return !l.length || l.some(x => /scale/.test(x[3])) ? null : l.reduce((a, x) => [a[0] + Number(x[1]), a[1] + Number(x[2])], [0, 0]); };
    /** 🎢 Mouvement pose la carte du premier et l'année ? Alors chaque dessin leur laisse la place */
    const wantsZone = spec => !!ext.courseMouvement?.decor && !!obj(spec.o?.__course).noYear;
    const realMotion = o => obj(obj(o.motion).__real || o.motion);
    const zoneMem = new Map();
    /** la place de la carte et de l'année, en coordonnées du dessin : {leader, year} ({x, y, w, h} ou null : pas montrée, ou mise ailleurs à la souris — on la laisse où on l'a voulue) */
    function zonesOf(spec, W, H, format, [ox, oy]) {
        const CM = ext.courseMouvement, o = spec.o || {}, m0 = realMotion(o), f = CM.FORMATS?.[format] ? format : CM.formatOf?.(spec) || '16:9';
        const key = JSON.stringify([spec.kind, W, H, f, r1(ox), r1(oy), m0.leader, m0.year, obj(m0.place)[f], o.scale]); if (zoneMem.has(key)) return zoneMem.get(key); let out = null;
        try {
            const m = CM.norm(m0), P = m.place[f] || {}, d = CM.decor({...spec, rows: [], o: {...o, motion: {...m0, __real: undefined, bubbles: []}}}, {year: 1888, leader: {key: 'x', label: 'X', value: 1, color: '#000000'}}, {W, H, format: f, range: [1800, 2000]});
            const boxOf = k => { const g = (d.match(new RegExp(`data-course-place="${k}"[^>]*>([\\s\\S]*?)</g>`)) || [])[1] || ''; let a = Infinity, b = Infinity, c = -Infinity, e = -Infinity; const add = (x, y, w, h) => { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x + w); e = Math.max(e, y + h); }, n = (s, q) => Number((s.match(new RegExp(` ${q}="(-?[\\d.]+)"`)) || [])[1]);
                (g.match(/<(?:rect|circle|text)\b[^>]*>[^<]*/g) || []).forEach(s => { if (s.startsWith('<rect')) return add(n(s, 'x'), n(s, 'y'), n(s, 'width'), n(s, 'height')); if (s.startsWith('<circle')) { const r = n(s, 'r'); return add(n(s, 'cx') - r, n(s, 'cy') - r, r * 2, r * 2); }
                    const q = n(s, 'font-size'), w = q * .67 * s.slice(s.indexOf('>') + 1).length, an = /anchor="end"/.test(s) ? w : /anchor="middle"/.test(s) ? w / 2 : 0; add(n(s, 'x') - an, n(s, 'y') - q * .75, w, q * .8); });
                return [a, b, c, e].every(Number.isFinite) ? {x: a - ox, y: b - oy, w: c - a, h: e - b} : null; };
            out = {leader: m.leader.on && !P.leader && !X.build(spec).split ? boxOf('leader') : null, year: m.year.on && !P.year ? boxOf('year') : null};
        } catch (e) { console.error(e); }
        zoneMem.set(key, out); if (zoneMem.size > 60) zoneMem.delete(zoneMem.keys().next().value); return out;
    }
    /** le titre sur deux lignes : [ligne 1, ligne 2], les plus égales possible */
    const halves = s => { const w = s.split(' '); let b = null; for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(textW(l[0], 1), textW(l[1], 1)); if (!b || m < b.m) b = {l, m}; } return b; };
    /** un titre plus large que l'image rapetisse un peu, passe sur deux lignes, et n'est coupé qu'au-delà (le cadre commun l'écrit sur une seule) ; les légendes des bulles passent en haut, l'année est en bas */
    function dress(spec, W) {
        const o = spec.o || {}, fs = 12 * clamp(num(o.fontScale) || num(o.scale) || 1, .5, 3), tx = obj(o.tx), out = {...o};
        [['title', 'title', 1.6], ['subtitle', 'sub', 1.05]].forEach(([k, t, size]) => { const s = str(o[k], 400); if (!s) return; const k0 = clamp(num(obj(tx[t]).size) || 1, .3, 6), w = textW(s, fs * size * k0) * 1.02, max = W - 32; if (w <= max) return;
            const h = k === 'title' && max / w < .8 ? halves(s) : null; if (h) { const k2 = k0 * clamp(max / (h.m * fs * size * k0 * 1.02), .5, 1), f = fs * size * k2; out.tx = {...obj(out.tx), title: {...obj(tx.title), size: k2 * 1.86}}; out.__t2 = {lines: h.l.map(x => cut(x, max, f)), f, up: fs * .9 * k2 * .86}; return; } // la hauteur de deux lignes est demandée au cadre, puis le texte est remis en deux (lines2)
            const z = Math.max(.5, max / w) * k0; out.tx = {...obj(out.tx), [t]: {...obj(tx[t]), size: z}}; if (max / w < .5) out[k] = cut(s, max, fs * size * z); });
        if (spec.kind === 'bubblemove' && !o.legend && wantsZone(spec) && realMotion(o).year?.on !== false) out.legend = 'top';
        return {...spec, o: out};
    }
    const lines2 = (svg, t) => (!t ? svg : svg.replace(/(<g class="dg-title"[^>]*>\s*)(<text\b[^>]*>)[^<]*<\/text>/, (all, g, tag) => { const y = Number((tag.match(/ y="(-?[\d.]+)"/) || [])[1]); if (!Number.isFinite(y)) return all; return g + t.lines.map((l, i) => tag.replace(/ y="-?[\d.]+"/, ` y="${r2(y - t.up + i * t.f * 1.18)}"`).replace(/ font-size="[\d.]+"/, ` font-size="${r2(t.f)}"`) + esc(l) + '</text>').join(''); }));
    /** ce qui change la taille d'un dessin (la clé des mesures gardées) */
    const sizeKey = (spec, tb, a, b) => { const o = spec.o || {}, m = realMotion(o); return JSON.stringify([spec.kind, a, b, footNotes(spec, tb).map(x => x.text), tb.series.length, spec.kind === 'coursemap' ? tb.series.map(x => x.name) : 0, wantsZone(spec) ? [m.year, m.leader, m.place, obj(o.__course).format] : 0, Object.entries(o).filter(([x]) => !x.startsWith('__') && x !== 'p2h' && x !== 'motion').map(([x, v]) => [x, typeof v === 'string' && v.length > 500 ? v.length : v])]) + (spec.rows?.length || 0); };
    const keep = (mem, k, v) => { mem.set(k, v); if (mem.size > 40) mem.delete(mem.keys().next().value); };
    const natMem = new Map();
    /** le dessin à sa taille naturelle (aperçu) : mesuré une fois, puis dessiné en laissant leur place à la carte et à l'année */
    function natural(spec, width = 0) {
        const W = width || clamp(num(spec.o?.width) || 900, 200, 4000), s = dress(spec, W); if (!wantsZone(spec)) return lines2(R.svg(s, W), s.o.__t2);
        const key = sizeKey(spec, X.build(spec), W, 0), draw = zone => lines2(R.svg({...s, o: {...s.o, __course: {...obj(s.o.__course), zone}}}, W), s.o.__t2); let zone = natMem.get(key), v = '';
        if (!zone) { let h = 0; for (let i = 0; i < 4; i++) { v = draw(zone); const d = sizeOf(v), at = offsetOf(v); if (!d || !at) return v; if (d[1] === h) break; h = d[1]; zone = zonesOf(spec, d[0], h, '', at); } if (/data-geo-wait/.test(v)) return v; keep(natMem, key, zone || {}); } // la place de l'année dépend de la hauteur, et la hauteur des notes : deux ou trois tours suffisent
        return draw(zone);
    }
    /** le même dessin en w × h : la hauteur du dessin est ajustée (gardée pour les images suivantes), les textes suivent la taille de l'image */
    function fit(spec, [w, h], width = 0) {
        const o = spec.o || {}, k = Math.sqrt(w * h) / 600, base = num(o.fontScale) || num(o.scale) || 1, s = dress({...spec, o: {...o, width: w, format: undefined, fontScale: clamp(base * k, .5, 3), __course: {...obj(o.__course), h: 0}}}, w);
        const key = sizeKey(spec, X.build(spec), w, h), draw = (v, zone) => { s.o.__course = {...s.o.__course, h: v, zone}; return lines2(R.svg(s, w), s.o.__t2); };
        let hit = fitMem.get(key), svg = '';
        if (!hit) { let bh = h * .72, zone = null; const settle = () => { for (let i = 0; i < 4; i++) { const z = sizeOf(svg = draw(bh, zone)); if (!z || Math.abs(z[1] - h) <= 1) break; bh = Math.max(60, bh + h - z[1]); } };
            settle(); const at = wantsZone(spec) ? offsetOf(svg) : null; if (at) { zone = zonesOf(spec, w, h, str(obj(o.__course).format, 10), at); settle(); } hit = [bh, zone]; if (!/data-geo-wait/.test(svg)) keep(fitMem, key, hit); }
        svg = draw(...hit); const W2 = width > 0 ? width : w, H2 = Math.round(W2 * h / w);
        return svg.replace(/viewBox="0 0 [\d.]+ [\d.]+" width="[\d.]+" height="[\d.]+"/, `viewBox="0 0 ${w} ${h}" width="${W2}" height="${H2}"`);
    }
    /** tout ce qu'il faut avant de dessiner hors de l'écran (les fonds de carte) */
    async function ready(spec) { if (spec?.kind !== 'coursemap' || !GC()?.pending) return true; for (let i = 0; i < 4; i++) { if (!/data-geo-wait/.test(R.svg({...spec, o: {...spec.o, time: undefined}}, 900))) return true; await GC().pending(); } return false; }

    /* ═════════ Le temps : le curseur ▶, les vidéos ═════════ */
    const time = {range: spec => { const t = X.build(spec); if (spec.kind === 'bubblemove') { const d = bubbleData(spec, t); return [d.from, d.to]; } return [t.from, t.to]; }, at: (spec, y) => { spec.o = {...(spec.o || {}), __year: y, __course: {...obj(spec.o?.__course), live: true}}; return spec; }};

    /* ═════════ Le catalogue ═════════ */
    const PAL = C('palette', 'Couleurs', 'select', {choices: [['', 'Vives'], ['pastel', 'Pastel']]}), SCALE = C('scale', 'Échelle', 'select', {choices: [['', 'Suit la plus grande valeur'], ['fixed', 'Fixe (la plus grande de toutes les années)']]}), VAL = C('values', 'Écrire les valeurs', 'check', {def: true}), AT = C('at', 'Année montrée à l’arrêt (vide = la dernière)', 'number'), UNIT = C('unit', 'Unité'), HGT = C('bodyH', 'Hauteur du dessin (vide = toute seule)', 'number', {unit: 'px', min: 120, max: 4000}), AXIS = C('axis', 'Montrer l’échelle', 'check', {def: true});
    const GRID = (extra = []) => [{key: 'rows', label: 'Les valeurs (un nom, une année, une valeur)', cols: [C('name', 'Nom'), C('year', 'Année'), C('value', 'Valeur', 'number'), C('color', 'Couleur', 'color'), ...extra]}];
    const MULTI = 'more', base = {group: 'Évolution', render, vector: true, noCrit: true, time, multi: MULTI, course: true};
    const NEW = {
        coursecols: {...base, icon: '📊', label: 'Colonnes qui se dépassent (année après année)', noLegend: true, help: 'La course de barres, debout : les colonnes grandissent et changent de place, classées ou dans un ordre fixe. Bien pour les siècles et les âges ; les noms longs sont penchés.', grids: GRID(), options: [SCALE, VAL, AXIS, UNIT, AT, HGT, PAL], sample: () => X.sample('coursecols')},
        courselines: {...base, icon: '📈', label: 'Courbes qui avancent ensemble', noLegend: true, help: 'Chaque courbe avance d’année en année, avec son nom et son image au bout : on voit aussi le passé. Au-delà de 8 courbes, on ne lit plus.', grids: GRID(), options: [SCALE, VAL, C('points', 'Montrer les années connues (points)', 'check'), C('lineW', 'Épaisseur des lignes', 'range', {min: .5, max: 12, step: .5, def: 3}), UNIT, AT, HGT, PAL], sample: () => X.sample('courselines')},
        coursering: {...base, icon: '🍩', label: 'Anneau et aires en mouvement (la part de chacun)', noLegend: true, help: 'Les parts grandissent et rétrécissent en douceur : un anneau, un camembert ou des aires qui se remplissent. Montre la part de chacun, avec « Autres » pour tout le reste ; moins précis que des barres.', grids: GRID(),
            options: [C('view', 'Forme', 'select', {choices: [['', 'Anneau'], ['pie', 'Camembert'], ['area', 'Aires empilées'], ['area100', 'Aires empilées, en %']]}), C('hole', 'Trou de l’anneau', 'range', {unit: '%', min: 20, max: 85, def: 58, when: s => !s.o?.view}), {...SCALE, when: s => s.o?.view === 'area'}, {...VAL, when: s => !String(s.o?.view || '').startsWith('area')}, UNIT, AT, HGT, PAL], sample: () => X.sample('coursering')},
        coursemap: {...base, icon: '🗺️', label: 'Carte et classement ensemble (année après année)', legend: 'none', noLegend: true, render: (s, W, fs) => (GC()?.remember ? GC().remember(render)(s, W, fs) : render(s, W, fs)), help: 'La carte change et le classement bouge à côté, avec les mêmes couleurs : le où et le combien. Un nom de commune, de département ou de pays est placé tout seul ; sinon, écris sa latitude et sa longitude. En format vertical, la carte est au-dessus.', grids: GRID([C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]),
            options: [C('mapStyle', 'Sur la carte', 'select', {choices: [['', 'Des ronds (taille = valeur)'], ['zones', 'Les zones colorées (départements, pays…)']]}), C('mapW', 'Largeur de la carte', 'range', {unit: '%', min: 30, max: 75, def: 58}), C('bubble', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), C('names', 'Écrire les noms sur la carte', 'check', {def: true}), SCALE, VAL, UNIT, AT, HGT, PAL, ...(GC()?.mapOpts?.() || []), C('fit', 'Cadrer tout seul sur les lieux', 'check', {def: true, when: s => !s.o?.frame})], sample: () => X.sample('coursemap'),
            resolve: async spec => { const G = GC(); let s = spec; try { s = G?.resolve ? await G.resolve(spec) : spec; } catch (_) { s = spec; } await ready(s); return s; }},
    };
    const isMapOpt = new Set(['title', 'subtitle', 'source', 'width', 'scale', 'bg', 'bgColor', 'fg']);
    Object.entries(NEW).forEach(([k, d]) => { K[k] = {...d, options: [...d.options, ...(R.COMMON || []).filter(x => !d.options.some(y => y.k === x.k))]}; }); void isMapOpt;
    /* ─── Les deux sortes qui existaient : mêmes tableaux, mêmes réglages ; les nouveaux réglages ne se montrent que dans la nouvelle course ─── */
    const upgrade = (k, more, hidden = []) => {
        const d = K[k]; if (!d || d.__course) return; const old = d.render, t0 = d.time;
        d.__course = old; d.multi = MULTI; d.render = (s, W, fs) => (on(s) ? render(s, W, fs) : old(s, W, fs));
        d.time = {range: s => (on(s) ? time.range(s) : t0.range(s)), at: (s, y) => (on(s) ? time.at(s, y) : t0.at(s, y))};
        const have = new Set(d.options.map(x => x.k)); d.options = [...d.options.map(x => (hidden.includes(x.k) ? {...x, when: s => !on(s)} : x))]; const i = d.options.findIndex(x => x.k === 'palette'); d.options.splice(i < 0 ? d.options.length : i, 0, ...more.filter(x => !have.has(x.k)).map(x => ({...x, when: s => on(s) && (!x.when || x.when(s))})));
    };
    upgrade('barrace', [C('names', 'Les noms', 'select', {choices: [['', 'À gauche'], ['in', 'Dans la barre']]}), VAL, AXIS, HGT], ['cumul', 'top']);
    // le tableau « Données » des bulles : x, y et taille sur une ligne, ou (plusieurs données combinées) un nom, une année, une valeur
    const oneLine = s => !on(s) || !(s.rows || []).length || s.rows.some(r => String(r?.x ?? '') !== '' || String(r?.y ?? '') !== '');
    if (K.bubblemove && !K.bubblemove.__course) K.bubblemove.grids = K.bubblemove.grids.map(g => (g.key !== 'rows' ? g : {...g, cols: [...g.cols.slice(0, 2), C('value', 'Valeur', 'number', {when: s => !oneLine(s)}), ...g.cols.slice(2).map(c => (['x', 'y', 'size'].includes(c.k) ? {...c, when: oneLine} : c))]}));
    upgrade('bubblemove', [C('tint1', 'Couleur des petites valeurs', 'color', {def: '#ffe08a', when: s => !!s.o?.course?.axes?.color}), C('tint2', 'Couleur des grandes valeurs', 'color', {def: '#b3261e', when: s => !!s.o?.course?.axes?.color}), HGT]);

    ext.courseDraw = {on, fit, natural, ready, render, colorOf, imgOf, okImg, bubbleData, partsOf, pathOf, footNotes, DRAW, NEW: Object.keys(NEW)};
})();
