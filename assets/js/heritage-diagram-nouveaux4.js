/* LCNDA — 📊 Quatre diagrammes de plus (catalogue de datavizcatalogue.com ; ajoutés à heritage-diagrams-render.js) :
 *  ± barres d'erreur (une valeur et sa marge : « vers 45 ans ± 5 », « entre 1780 et 1785 », moyenne ± écart-type par siècle)
 *  ┤ barres OHLC (ouverture, haut, bas, clôture : la variante en traits des 🕯 chandeliers, mêmes données)
 *  ⌐ graphique Kagi (le prix ne tourne que si l'écart dépasse le seuil ; trait épais au-dessus de l'ancienne épaule, fin sous l'ancienne taille)
 *  ✕ point et figure (colonnes de X qui montent et de O qui descendent, une case = un pas de prix, retournement à 3 cases).
 * Les trois derniers prennent le tableau des chandeliers (date, ouverture, clôture, plus bas, plus haut) et leurs
 * « 🌳 Des données de mon arbre » (heritage-diagram-graphique.js) : on passe de l'un à l'autre sans rien retaper.
 * Pas ajoutés : « colonnes groupées » (les 📊 Colonnes et 📶 Barres mettent déjà plusieurs séries côte à côte).
 * Chaque sorte : {icon, label, group, help, render(spec, W, fs) → {h, svg, legend, desc}, grids, options, sample}.
 * Calculs purs exposés pour les essais : ext.diagramNouveaux4 = {errorOf, kagi, pnf, autoBox}.
 * Tout texte passe par esc() ; couleurs vérifiées (R.color) ; tailles et nombres bornés.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const K = R.KINDS;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const isNum = v => v !== '' && v !== null && v !== undefined && typeof v !== 'object' && Number.isFinite(typeof v === 'number' ? v : parseFloat(String(v).replace(/[\s  ]/g, '').replace(',', '.')));
    const num = v => { const n = typeof v === 'number' ? v : R.num(v); return Number.isFinite(n) ? n : 0; };
    const color = (c, d) => R.color(c, d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const NF = [0, 1, 2].map(d => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: d}));
    const fmt = (n, d = 2) => NF[clamp(d, 0, 2)].format(Number(n) || 0);
    const pal = spec => (Array.isArray(spec.o?.colors) && spec.o.colors.length ? spec.o.colors : null) || R.PALETTES?.[spec.o?.palette] || R.PALETTES?.vive || ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948'];
    const pick = (spec, i, c) => { const p = pal(spec); return color(c, color(p[((i % p.length) + p.length) % p.length], '#4e79a7')); };
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : .55), 0) * fs;
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', baseline = 'middle', op = 0, rotate = 0} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="${baseline}" font-weight="${weight}" fill="${esc(fill)}"${op ? ` fill-opacity="${op}"` : ''}${rotate ? ` transform="rotate(${r2(rotate)} ${r2(x)} ${r2(y)})"` : ''}>${esc(s)}</text>`;
    const tip = s => `<title>${esc(s)}</title>`;
    const L = (x1, y1, x2, y2, c, w, extra = '') => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${c}" stroke-width="${r2(w)}"${extra}/>`;
    const rowsOf = (spec, key = 'rows', max = 3000) => (Array.isArray(spec?.[key]) ? spec[key] : []).filter(r => r && typeof r === 'object' && !Array.isArray(r)).slice(0, max);
    const str = (v, n = 120) => (v && typeof v === 'object' ? '' : String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, n);
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const empty = (W, fs, msg) => { msg = i18n(msg); return {h: 60, svg: T(W / 2, 30, msg, {anchor: 'middle', size: fs, fill: '#888888'}), legend: [], desc: msg}; };
    const H_OPT = C('height', 'Hauteur du dessin (0 = automatique)', 'range', {unit: 'px', min: 0, max: 1600, step: 10, def: 0});
    const PAL_NAMES = {vive: 'Vives', pastel: 'Pastel', terre: 'Terre', mer: 'Mer', sepia: 'Sépia (ancien)', gris: 'Gris'};
    const PALETTE = C('palette', 'Couleurs', 'select', {choices: Object.keys(R.PALETTES || {vive: 1}).map(k => [k, PAL_NAMES[k] || k])});
    const when = v => { const t = str(v, 40); if (!t) return null; const y = R.when ? R.when(t, false) : (t.match(/-?\d{3,4}/) ? Number(t.match(/-?\d{3,4}/)[0]) : null); return y === null || !Number.isFinite(y) || y < -3000 || y > 3000 ? null : y; };
    const unitOf = o => str(o.unitFree, 20) || (o.unit === 'none' ? '' : i18n(str(o.unit, 20) || 'livres'));
    /** des étiquettes en bas, sans qu'elles se marchent dessus : une sur « every » */
    const everyOf = (n, room, fs) => Math.max(1, Math.ceil(n / Math.max(1, Math.floor(room / (fs * 3.4)))));

    /* ═════════════════════ ± Barres d'erreur ═════════════════════ */
    /** une ligne → {value, lo, hi} : la valeur ± la marge, ou le bas et le haut écrits (marge pas pareille des deux côtés, « entre 1780 et 1785 ») */
    function errorOf(r) {
        const hasV = isNum(r.value), hasLo = isNum(r.low), hasHi = isNum(r.high), m = isNum(r.margin) ? Math.abs(num(r.margin)) : null;
        let v = hasV ? num(r.value) : hasLo && hasHi ? (num(r.low) + num(r.high)) / 2 : hasLo ? num(r.low) : hasHi ? num(r.high) : null;
        if (v === null) return null;
        let lo = hasLo ? num(r.low) : m !== null ? v - m : v, hi = hasHi ? num(r.high) : m !== null ? v + m : v;
        if (lo > hi) [lo, hi] = [hi, lo];
        return {value: v, lo: Math.min(lo, v), hi: Math.max(hi, v), guessed: !hasV};
    }
    function errorbars(spec, W, fs) {
        const o = spec.o || {}, horiz = o.orient === 'h', groups = [];
        const list = rowsOf(spec, 'rows', 400).map((r, i) => { const e = errorOf(r); if (!e) return null; const g = str(r.group, 40);
            if (g && !groups.includes(g)) groups.push(g); return {...e, i, label: str(r.label, 60) || String(i + 1), group: g, color: r.color}; }).filter(Boolean);
        if (!list.length) return empty(W, fs, 'Ajoute des lignes : un nom, une valeur et sa marge (± 5), ou le bas et le haut.');
        const by = o.colorBy || 'group', one = color(o.barColor, '#4e79a7');
        list.forEach(x => { x.c = by === 'one' ? one : by === 'row' ? pick(spec, x.i, x.color) : x.group ? pick(spec, groups.indexOf(x.group)) : color(x.color, one); });
        const unit = str(o.unit, 20), d = o.decimals === undefined || o.decimals === '' ? 1 : clamp(Math.round(num(o.decimals)), 0, 2);
        let lo = Math.min(...list.map(x => x.lo)), hi = Math.max(...list.map(x => x.hi));
        if (o.bars) lo = Math.min(lo, 0), hi = Math.max(hi, 0);
        if (isNum(o.min)) lo = Math.min(num(o.min), lo); if (isNum(o.max)) hi = Math.max(num(o.max), hi);
        if (!(hi > lo)) { hi = lo + 1; lo -= 1; }
        const tk = R.ticks(lo, hi, 6); lo = tk.lo; hi = Math.max(tk.hi, lo + 1e-9);
        const n = list.length, showV = o.values !== false, whisk = o.whiskers !== false, mean = o.mean !== false, capF = clamp(num(o.capW) || 40, 5, 100) / 100;
        const dot = clamp(num(o.dot) || 4, 1, 14), lw = clamp(num(o.lineW) || 2, .5, 8);
        const txt = x => `${fmt(x.value, d)}${x.hi - x.value === x.value - x.lo && x.hi > x.lo ? ` ± ${fmt(x.hi - x.value, d)}` : x.hi > x.lo ? ` (${fmt(x.lo, d)} – ${fmt(x.hi, d)})` : ''}${unit ? ' ' + unit : ''}`;
        let svg = '';
        if (horiz) {
            const labW = Math.min(W * .32, Math.max(...list.map(x => textW(x.label, fs))) + 10), valW = showV ? Math.min(W * .3, Math.max(...list.map(x => textW(txt(x), fs * .78))) + 8) : 6;
            const plotW = Math.max(40, W - labW - valW), row = clamp(fs * 2.1, 14, 60), plotH = n * row, X = v => labW + (v - lo) / (hi - lo) * plotW;
            tk.ticks.forEach(t => { svg += `<line class="dg-grid" x1="${r2(X(t))}" x2="${r2(X(t))}" y1="0" y2="${r2(plotH)}" stroke="currentColor" stroke-opacity="${t === 0 ? .45 : .12}"/>` + T(X(t), plotH + fs * .9, fmt(t, 2), {size: fs * .78, anchor: 'middle', op: .8}); });
            list.forEach((x, k) => { const y = row * (k + .5), cap = row * capF / 2;
                svg += T(labW - 6, y, cut(x.label, labW - 8, fs), {size: fs, anchor: 'end'});
                svg += `<g data-n4-eb="${k}" data-v="${r2(x.value)}" data-lo="${r2(x.lo)}" data-hi="${r2(x.hi)}" data-plo="${r2(X(x.lo))}" data-pv="${r2(X(x.value))}" data-phi="${r2(X(x.hi))}">${tip(`${x.label} — ${txt(x)}`)}`;
                if (o.bars) svg += `<rect x="${r2(Math.min(X(0), X(x.value)))}" y="${r2(y - row * .32)}" width="${r2(Math.abs(X(x.value) - X(0)))}" height="${r2(row * .64)}" fill="${x.c}" fill-opacity=".35"/>`;
                svg += L(X(x.lo), y, X(x.hi), y, x.c, lw);
                if (whisk && x.hi > x.lo) svg += L(X(x.lo), y - cap, X(x.lo), y + cap, x.c, lw, ' class="n4-cap"') + L(X(x.hi), y - cap, X(x.hi), y + cap, x.c, lw, ' class="n4-cap"');
                if (mean) svg += `<circle class="n4-mean" cx="${r2(X(x.value))}" cy="${r2(y)}" r="${r2(dot)}" fill="${x.guessed ? 'none' : x.c}" stroke="${x.c}" stroke-width="1.5"/>`;
                svg += '</g>';
                if (showV) svg += T(X(x.hi) + 6, y, txt(x), {size: fs * .78, op: .85}); });
            if (unit) svg += T(W, plotH + fs * 2.1, unit, {size: fs * .72, anchor: 'end', op: .7});
            return {h: Math.ceil(plotH + fs * (unit ? 2.8 : 1.8)), svg, legend: groups.length > 1 && by === 'group' ? groups.map((g, i) => ({label: g, color: pick(spec, i)})) : [],
                desc: i18n('Barres d’erreur : {n} valeurs avec leur marge.', {n})};
        }
        const left = Math.max(...tk.ticks.map(t => textW(fmt(t, 2), fs * .78))) + 10, plotW = Math.max(40, W - left - 4), bw = plotW / n;
        const rot = n > 1 && Math.max(...list.map(x => textW(x.label, fs * .8))) > bw * .95, bottom = rot ? Math.min(100, Math.max(...list.map(x => textW(x.label, fs * .8))) * .72 + fs) : fs * 1.8;
        const top = unit ? fs * 1.4 : fs * .6 + (showV ? fs : 0), ph = clamp(num(o.height) || Math.max(200, W * .45), 120, 2000) - top - bottom, Y = v => top + ph - (v - lo) / (hi - lo) * ph;
        tk.ticks.forEach(t => { svg += `<line class="dg-grid" x1="${r2(left)}" x2="${r2(W)}" y1="${r2(Y(t))}" y2="${r2(Y(t))}" stroke="currentColor" stroke-opacity="${t === 0 ? .45 : .12}"/>` + T(left - 5, Y(t), fmt(t, 2), {size: fs * .78, anchor: 'end', op: .8}); });
        const every = rot ? 1 : everyOf(n, plotW, fs);
        list.forEach((x, k) => { const cx = left + bw * (k + .5), cap = Math.max(2, bw * capF / 2);
            svg += `<g data-n4-eb="${k}" data-v="${r2(x.value)}" data-lo="${r2(x.lo)}" data-hi="${r2(x.hi)}" data-plo="${r2(Y(x.lo))}" data-pv="${r2(Y(x.value))}" data-phi="${r2(Y(x.hi))}">${tip(`${x.label} — ${txt(x)}`)}`;
            if (o.bars) svg += `<rect x="${r2(cx - bw * .32)}" y="${r2(Math.min(Y(0), Y(x.value)))}" width="${r2(bw * .64)}" height="${r2(Math.abs(Y(0) - Y(x.value)))}" fill="${x.c}" fill-opacity=".35"/>`;
            svg += L(cx, Y(x.lo), cx, Y(x.hi), x.c, lw);
            if (whisk && x.hi > x.lo) svg += L(cx - cap, Y(x.lo), cx + cap, Y(x.lo), x.c, lw, ' class="n4-cap"') + L(cx - cap, Y(x.hi), cx + cap, Y(x.hi), x.c, lw, ' class="n4-cap"');
            if (mean) svg += `<circle class="n4-mean" cx="${r2(cx)}" cy="${r2(Y(x.value))}" r="${r2(dot)}" fill="${x.guessed ? 'none' : x.c}" stroke="${x.c}" stroke-width="1.5"/>`;
            svg += '</g>';
            if (showV && bw > fs * 2.2) svg += T(cx, Y(x.hi) - fs * .7, cut(txt(x), bw * 1.1, fs * .72), {size: fs * .72, anchor: 'middle', op: .85});
            if (k % every === 0) svg += rot ? T(cx, top + ph + 6, cut(x.label, 100, fs * .8), {size: fs * .8, anchor: 'end', rotate: -45, baseline: 'hanging'}) : T(cx, top + ph + fs * .9, cut(x.label, bw * every, fs * .8), {size: fs * .8, anchor: 'middle'}); });
        if (unit) svg += T(2, 1, unit, {size: fs * .72, op: .7, baseline: 'hanging'});
        return {h: Math.ceil(top + ph + bottom), svg, legend: groups.length > 1 && by === 'group' ? groups.map((g, i) => ({label: g, color: pick(spec, i)})) : [],
            desc: i18n('Barres d’erreur : {n} valeurs avec leur marge.', {n})};
    }
    const sampleErr = () => ({o: {title: i18n('Âge au décès, par siècle'), subtitle: i18n('Le point : la moyenne ; le trait : un écart-type de chaque côté'), unit: i18n('ans')},
        rows: [['XVIe', 52, 14, 'Famille MAZAUD'], ['XVIIe', 49, 15, 'Famille MAZAUD'], ['XVIIIe', 54, 13, 'Famille MAZAUD'], ['XIXe', 61, 12, 'Famille MAZAUD'], ['XXe', 72, 10, 'Famille MAZAUD']]
            .map(([label, value, margin, group]) => ({label: i18n(label), value: String(value), margin: String(margin), group}))});

    /* ═════════════════════ Les prix (même tableau que les 🕯 chandeliers) ═════════════════════ */
    function pricesOf(spec) {
        return rowsOf(spec, 'rows', 3000).map(r => { const op = isNum(r.open) ? num(r.open) : null, cl = isNum(r.close) ? num(r.close) : null; if (op === null && cl === null) return null;
            const a = op ?? cl, b = cl ?? op, lo = isNum(r.low) ? num(r.low) : Math.min(a, b), hi = isNum(r.high) ? num(r.high) : Math.max(a, b);
            return {label: str(r.label, 40), open: a, close: b, low: Math.min(lo, a, b), high: Math.max(hi, a, b)}; }).filter(r => r && r.label);
    }
    /** l'axe des prix à gauche, les repères, l'unité : {svg, Y, left, top, ph, h, bottom} */
    function priceFrame(W, fs, o, lo, hi, labels, nCols, autoH) {
        const tk = R.ticks(lo, hi, 6); lo = tk.lo; hi = Math.max(tk.hi, lo + 1e-9);
        const unit = unitOf(o), left = Math.max(...tk.ticks.map(t => textW(fmt(t, 2), fs * .78))) + 10, plotW = Math.max(40, W - left - 6), bw = plotW / Math.max(1, nCols);
        const rot = nCols > 1 && Math.max(0, ...labels.map(l => textW(l, fs * .75))) > bw * .95 && nCols * fs * 1.2 <= plotW, bottom = labels.some(Boolean) ? (rot ? Math.min(90, Math.max(...labels.map(l => textW(l, fs * .75))) * .75 + fs) : fs * 1.8) : fs * .6;
        const top = unit ? fs * 1.4 : 8, h = clamp(num(o.height) || autoH || Math.max(220, W * .48), 140, 2000), ph = h - top - bottom, Y = v => top + ph - (v - lo) / (hi - lo) * ph;
        let svg = '';
        tk.ticks.forEach(t => { svg += `<line class="dg-grid" x1="${r2(left)}" x2="${r2(W - 4)}" y1="${r2(Y(t))}" y2="${r2(Y(t))}" stroke="currentColor" stroke-opacity=".12"/>` + T(left - 5, Y(t), fmt(t, 2), {size: fs * .78, anchor: 'end', op: .8}); });
        const every = rot ? Math.max(1, Math.ceil(nCols * fs * 1.2 / plotW)) : everyOf(nCols, plotW, fs);
        labels.forEach((l, i) => { if (!l || i % every) return; const x = left + bw * (i + .5);
            svg += rot ? T(x, top + ph + 6, cut(l, 90, fs * .75), {size: fs * .75, anchor: 'end', rotate: -45, baseline: 'hanging'}) : T(x, top + ph + fs * .9, cut(l, bw * every, fs * .75), {size: fs * .75, anchor: 'middle'}); });
        if (unit) svg += T(2, 1, unit, {size: fs * .72, op: .7, baseline: 'hanging'});
        return {svg, Y, left, top, ph, h, bw, unit, lo, hi};
    }
    /** les années à part (disette, guerre), en bandes derrière : comme les chandeliers */
    function bandsSvg(spec, o, list, f, fs) {
        if (o.bands === false) return '';
        let svg = '';
        rowsOf(spec, 'bands', 40).forEach(b => { const a = when(b.from), z = when(b.to) ?? a, label = str(b.label, 60); if (a === null) return;
            const idx = list.map((r, i) => [when(r.label), i]).filter(([y]) => y !== null && y >= a && y <= z + .999).map(([, i]) => i); if (!idx.length) return;
            const x0 = f.left + f.bw * Math.min(...idx), x1 = f.left + f.bw * (Math.max(...idx) + 1), c = color(b.color, color(o.bandColor, '#edc948'));
            svg += `<rect x="${r2(x0)}" y="${r2(f.top)}" width="${r2(x1 - x0)}" height="${r2(f.ph)}" fill="${c}" fill-opacity=".18">${tip(label)}</rect>` + (label ? T(x0 + 3, f.top + fs * .8, cut(label, Math.max(x1 - x0 - 4, fs * 5), fs * .7), {size: fs * .7, weight: 600, op: .85}) : ''); });
        return svg;
    }

    /* ═════════════════════ ┤ Barres OHLC ═════════════════════ */
    function ohlc(spec, W, fs) {
        const o = spec.o || {}, list = pricesOf(spec);
        if (!list.length) return empty(W, fs, 'Ajoute des périodes : la date, le prix d’ouverture, de clôture, le plus bas et le plus haut.');
        const up = color(o.upColor, '#2e7d32'), down = color(o.downColor, '#c62828');
        const f = priceFrame(W, fs, o, Math.min(...list.map(r => r.low)), Math.max(...list.map(r => r.high)), list.map(r => r.label), list.length);
        let svg = bandsSvg(spec, o, list, f, fs) + f.svg;
        const tick = clamp(num(o.tickW) || 40, 10, 100) / 100, lw = clamp(num(o.lineW) || clamp(f.bw * .1, 1, 3), .5, 8), one = o.oneColor ? color(o.lineColor, '#4e79a7') : '';
        list.forEach((r, i) => { const x = f.left + f.bw * (i + .5), c = one || (r.close >= r.open ? up : down), tw = Math.max(2, f.bw * tick / 2);
            const t = `${r.label} — ${i18n('ouverture')} ${fmt(r.open)}, ${i18n('plus haut')} ${fmt(r.high)}, ${i18n('plus bas')} ${fmt(r.low)}, ${i18n('clôture', {ctx: 'close'})} ${fmt(r.close)}${f.unit ? ' ' + f.unit : ''}`;
            svg += `<g data-n4-ohlc="${i}">${tip(t)}${L(x, f.Y(r.high), x, f.Y(r.low), c, lw, ' class="n4-hl"')}${L(x - tw, f.Y(r.open), x, f.Y(r.open), c, lw, ' class="n4-open"')}${L(x, f.Y(r.close), x + tw, f.Y(r.close), c, lw, ' class="n4-close"')}</g>`; });
        const legend = one ? [] : [{label: i18n('Hausse (clôture plus haute)'), color: up}, {label: i18n('Baisse (clôture plus basse)'), color: down}];
        const n = clamp(Math.round(num(o.ma)), 0, 60);
        if (n >= 2 && list.length > n) { const mc = color(o.maColor, '#1f5fa8'), pts = list.map((r, i) => (i + 1 >= n ? [f.left + f.bw * (i + .5), f.Y(list.slice(i + 1 - n, i + 1).reduce((s, x) => s + x.close, 0) / n)] : null)).filter(Boolean);
            svg += `<polyline points="${pts.map(p => `${r2(p[0])},${r2(p[1])}`).join(' ')}" fill="none" stroke="${mc}" stroke-width="2.2" stroke-linejoin="round"/>`; legend.push({label: i18n('Moyenne mobile sur {n} périodes', {n}), color: mc, type: 'line'}); }
        return {h: Math.ceil(f.h), svg, legend, desc: i18n('Barres OHLC : {n} périodes, de {a} à {b}.', {n: list.length, a: list[0].label, b: list[list.length - 1].label})};
    }

    /* ═════════════════════ ⌐ Kagi ═════════════════════ */
    /** prix → colonnes {dir: 1 | -1, start, end, from (n° de la période où elle commence)} : on ne tourne que si le prix revient d'au moins le seuil
     *  (rev en % du dernier extrême si pct, sinon dans l'unité du prix) ; puis les traits épais / fins : on passe en épais quand une colonne
     *  qui monte dépasse l'épaule d'avant (le haut de la colonne montante précédente), en fin quand une colonne qui descend passe sous la taille d'avant. */
    function kagi(prices, rev, pct = false) {
        const p = (prices || []).map(Number).filter(Number.isFinite), cols = [];
        if (p.length < 2) return {cols, segs: []};
        const thr = x => (pct ? Math.abs(x) * Math.abs(rev) / 100 : Math.abs(rev)) - 1e-9;
        let cur = {dir: 0, start: p[0], end: p[0], from: 0};
        for (let i = 1; i < p.length; i++) { const v = p[i];
            if (!cur.dir) { if (v !== cur.start) { cur.dir = v > cur.start ? 1 : -1; cur.end = v; } continue; }
            if (cur.dir > 0 ? v > cur.end : v < cur.end) cur.end = v;
            else if (Math.abs(cur.end - v) >= thr(cur.end) && Math.abs(cur.end - v) > 0) { cols.push(cur); cur = {dir: -cur.dir, start: cur.end, end: v, from: i}; } }
        if (cur.dir) cols.push(cur);
        // épaisseur : on part épais si ça monte d'abord, fin sinon ; le départ sert de première taille (ou épaule)
        let thick = cols[0]?.dir > 0, shoulder = cols[0]?.dir < 0 ? cols[0].start : null, waist = cols[0]?.dir > 0 ? cols[0].start : null;
        const segs = [];
        cols.forEach((c, i) => { c.thickStart = thick;
            if (c.dir > 0 && !thick && shoulder !== null && c.end > shoulder) { segs.push({col: i, y0: c.start, y1: shoulder, thick: false}, {col: i, y0: shoulder, y1: c.end, thick: true}); thick = true; }
            else if (c.dir < 0 && thick && waist !== null && c.end < waist) { segs.push({col: i, y0: c.start, y1: waist, thick: true}, {col: i, y0: waist, y1: c.end, thick: false}); thick = false; }
            else segs.push({col: i, y0: c.start, y1: c.end, thick});
            c.thickEnd = thick;
            if (c.dir > 0) shoulder = c.end; else waist = c.end; });
        return {cols, segs};
    }
    function kagiDraw(spec, W, fs) {
        const o = spec.o || {}, list = pricesOf(spec);
        if (list.length < 2) return empty(W, fs, 'Ajoute au moins deux périodes : la date et le prix (clôture).');
        const price = r => o.price === 'mid' ? (r.high + r.low) / 2 : r.close, pct = o.revMode !== 'abs', rev = pct ? clamp(num(o.revPct) || 4, .1, 90) : Math.max(1e-6, Math.abs(num(o.revAbs)) || 1);
        const {cols, segs} = kagi(list.map(price), rev, pct);
        if (!cols.length) return empty(W, fs, 'Le prix ne bouge pas : rien à dessiner.');
        const all = cols.flatMap(c => [c.start, c.end]), thickC = color(o.thickColor, '#2e7d32'), thinC = color(o.thinColor, '#c62828');
        const f = priceFrame(W, fs, o, Math.min(...all), Math.max(...all), o.labels === false ? [] : cols.map(c => list[c.from]?.label || ''), cols.length);
        const tw = clamp(num(o.thickW) || 4, 1, 14), nw = clamp(num(o.thinW) || 1.4, .4, 8), X = i => f.left + f.bw * (i + .5);
        let svg = f.svg;
        // les petits traits couchés : d'une colonne à la suivante, au niveau du tournant (épaisseur : celle du bout de la colonne d'avant)
        cols.forEach((c, i) => { if (i) svg += L(X(i - 1), f.Y(c.start), X(i), f.Y(c.start), cols[i - 1].thickEnd ? thickC : thinC, cols[i - 1].thickEnd ? tw : nw, ' stroke-linecap="square"'); });
        segs.forEach(s => { svg += L(X(s.col), f.Y(s.y0), X(s.col), f.Y(s.y1), s.thick ? thickC : thinC, s.thick ? tw : nw, ` class="n4-kagi-${s.thick ? 'thick' : 'thin'}" stroke-linecap="square"`); });
        if (o.values) cols.forEach((c, i) => { svg += T(X(i), f.Y(c.end) + (c.dir > 0 ? -fs * .7 : fs * .8), fmt(c.end), {size: fs * .7, anchor: 'middle', op: .85}); });
        cols.forEach((c, i) => { svg += `<rect data-n4-kagi="${i}" x="${r2(f.left + f.bw * i)}" y="${r2(f.Y(Math.max(c.start, c.end)))}" width="${r2(f.bw)}" height="${r2(Math.abs(f.Y(c.start) - f.Y(c.end)) + 1)}" fill="transparent">${tip(`${list[c.from]?.label || ''} : ${fmt(c.start)} → ${fmt(c.end)}${f.unit ? ' ' + f.unit : ''}`)}</rect>`; });
        return {h: Math.ceil(f.h), svg, legend: [{label: i18n('Trait épais : au-dessus de l’ancienne épaule (le prix tient)'), color: thickC, type: 'line', width: tw}, {label: i18n('Trait fin : sous l’ancienne taille (le prix lâche)'), color: thinC, type: 'line', width: nw}],
            desc: i18n('Graphique Kagi : {n} tournants, seuil {s}.', {n: cols.length - 1, s: pct ? fmt(rev) + ' %' : fmt(rev) + (f.unit ? ' ' + f.unit : '')})};
    }

    /* ═════════════════════ ✕ Point et figure ═════════════════════ */
    /** une case automatique : un pas « rond » d'environ 1/20 de l'écart entre le plus bas et le plus haut */
    function autoBox(lo, hi) { const span = Math.abs(hi - lo) || Math.abs(hi) || 1, s0 = span / 20, mag = 10 ** Math.floor(Math.log10(s0)), e = s0 / mag; return (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 2.25 ? 2.5 : e >= 1.5 ? 2 : 1) * mag; }
    /** périodes ({close} ou {high, low}) → colonnes {type: 'X' | 'O', from, to (n° de case : case k = prix k × box), at (n° de période)}.
     *  Une colonne X monte d'une case quand le prix atteint la case suivante ; on tourne en O quand il redescend d'au moins « rev » cases
     *  (la nouvelle colonne commence une case sous le haut) ; et inversement. */
    function pnf(periods, box, rev = 3, hl = false) {
        const b = Math.abs(Number(box)) || 1, k = Math.max(1, Math.round(Number(rev) || 3)), E = 1e-9, cols = [];
        const P = (periods || []).map(x => (typeof x === 'number' ? {high: x, low: x} : hl ? {high: Number(x.high), low: Number(x.low)} : {high: Number(x.close), low: Number(x.close)})).filter(x => Number.isFinite(x.high) && Number.isFinite(x.low));
        if (P.length < 2) return cols;
        const up = v => Math.floor(v / b + E), dn = v => Math.ceil(v / b - E);
        let ref = Math.round((P[0].high + P[0].low) / 2 / b), cur = null;
        for (let i = hl ? 0 : 1; i < P.length; i++) { const {high, low} = P[i];
            if (!cur) { if (up(high) >= ref + 1) cur = {type: 'X', from: ref + 1, to: up(high), at: i}; else if (dn(low) <= ref - 1) cur = {type: 'O', from: ref - 1, to: dn(low), at: i}; continue; }
            if (cur.type === 'X') { if (up(high) > cur.to) cur.to = up(high); else if (dn(low) <= cur.to - k) { cols.push(cur); cur = {type: 'O', from: cur.to - 1, to: dn(low), at: i}; } }
            else if (dn(low) < cur.to) cur.to = dn(low); else if (up(high) >= cur.to + k) { cols.push(cur); cur = {type: 'X', from: cur.to + 1, to: up(high), at: i}; } }
        if (cur) cols.push(cur);
        return cols;
    }
    function pnfDraw(spec, W, fs) {
        const o = spec.o || {}, list = pricesOf(spec);
        if (list.length < 2) return empty(W, fs, 'Ajoute au moins deux périodes : la date et le prix (clôture).');
        const hl = o.method === 'hl', lo0 = Math.min(...list.map(r => hl ? r.low : r.close)), hi0 = Math.max(...list.map(r => hl ? r.high : r.close));
        let box = Math.abs(num(o.box)) || autoBox(lo0, hi0); if ((hi0 - lo0) / box > 400) box = autoBox(lo0, hi0);
        box = Math.max(box, Math.abs(lo0) / 1e12, Math.abs(hi0) / 1e12); // des nombres de 17 chiffres : compter case par case ne finirait jamais
        const rev = clamp(Math.round(num(o.rev) || 3), 1, 9), cols = pnf(list, box, rev, hl);
        if (!cols.length) return empty(W, fs, 'Le prix bouge moins d’une case : prends une case plus petite.');
        const minL = Math.min(...cols.map(c => Math.min(c.from, c.to))), maxL = Math.max(...cols.map(c => Math.max(c.from, c.to))), levels = maxL - minL + 1;
        const xC = color(o.xColor, '#2e7d32'), oC = color(o.oColor, '#c62828'), unit = unitOf(o), d = box < 1 ? 2 : box % 1 ? 1 : 0;
        const labW = Math.max(textW(fmt(maxL * box, d), fs * .78), textW(fmt(minL * box, d), fs * .78)) + 10, top = unit ? fs * 1.4 : 6;
        const showL = o.labels !== false, plotW = Math.max(40, W - labW - 4), cw = Math.min(plotW / cols.length, fs * 2);
        const ch = num(o.height) > 0 ? clamp((num(o.height) - top - (showL ? fs * 4 : fs)) / levels, 2, 60) : clamp(Math.min(cw, 1500 / levels), 2, fs * 2), gh = ch * levels, bottom = showL ? Math.min(90, fs * 4) : fs * .6;
        const X = i => labW + cw * (i + .5), Yc = lv => top + (maxL - lv + .5) * ch;
        let svg = '';
        const every = Math.max(1, Math.ceil(levels / Math.max(2, Math.floor(gh / (fs * 1.4)))));
        for (let lv = minL; lv <= maxL; lv++) {
            if (o.grid !== false) svg += `<line class="dg-grid" x1="${r2(labW)}" x2="${r2(labW + cw * cols.length)}" y1="${r2(Yc(lv) + ch / 2)}" y2="${r2(Yc(lv) + ch / 2)}" stroke="currentColor" stroke-opacity=".1"/>`;
            if ((maxL - lv) % every === 0) svg += T(labW - 5, Yc(lv), fmt(lv * box, d), {size: fs * .78, anchor: 'end', op: .8}); }
        const m = ch * .38, mw = cw * .38, sw = clamp(Math.min(ch, cw) * .12, .8, 3);
        let nx = 0, no = 0;
        cols.forEach((c, i) => { const x = X(i), a = Math.min(c.from, c.to), z = Math.max(c.from, c.to);
            svg += `<g data-n4-pf="${i}" data-type="${c.type}" data-from="${c.from}" data-to="${c.to}">${tip(`${list[c.at]?.label || ''} : ${c.type === 'X' ? '↑' : '↓'} ${fmt(c.from * box, d)} → ${fmt(c.to * box, d)}${unit ? ' ' + unit : ''} (${z - a + 1} × ${fmt(box, 2)})`)}`;
            for (let lv = a; lv <= z; lv++) { const y = Yc(lv);
                if (c.type === 'X') { nx++; svg += `<path class="n4-x" d="M${r2(x - mw)} ${r2(y - m)}L${r2(x + mw)} ${r2(y + m)}M${r2(x + mw)} ${r2(y - m)}L${r2(x - mw)} ${r2(y + m)}" stroke="${xC}" stroke-width="${r2(sw)}" stroke-linecap="round"/>`; }
                else { no++; svg += `<ellipse class="n4-o" cx="${r2(x)}" cy="${r2(y)}" rx="${r2(mw)}" ry="${r2(m)}" fill="none" stroke="${oC}" stroke-width="${r2(sw)}"/>`; } }
            svg += '</g>'; });
        if (showL) { const ev = Math.max(1, Math.ceil(cols.length * fs * 1.2 / plotW));
            cols.forEach((c, i) => { if (i % ev === 0 && list[c.at]) svg += T(X(i), top + gh + 6, cut(list[c.at].label, 80, fs * .72), {size: fs * .72, anchor: 'end', rotate: -60, baseline: 'middle', op: .85}); }); }
        if (unit) svg += T(2, 1, unit, {size: fs * .72, op: .7, baseline: 'hanging'});
        return {h: Math.ceil(top + gh + bottom), svg, legend: [{label: i18n('X : le prix monte (une case = {b})', {b: fmt(box, 2) + (unit ? ' ' + unit : '')}), color: xC}, {label: i18n('O : le prix baisse (on tourne après {n} cases)', {n: rev}), color: oC}],
            desc: i18n('Point et figure : {n} colonnes, {x} X et {o} O.', {n: cols.length, x: nx, o: no})};
    }

    /* ═════════════════════ L'exemple des prix : un marché inventé, 40 ans ═════════════════════ */
    function samplePrices(title) {
        const rows = []; let p = 14, seed = 7;
        const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
        const shock = {1768: 3, 1769: 4, 1770: 3, 1771: -4, 1775: 4, 1776: -5, 1784: 2, 1788: 4, 1789: 5, 1790: -6, 1793: 3, 1794: 5, 1795: -4};
        for (let y = 1760; y < 1800; y++) { const op = p, cl = Math.max(8, Math.round((p + (rnd() - .5) * 3 + (shock[y] || 0)) * 2) / 2);
            const lo = Math.round((Math.min(op, cl) - rnd() * 1.6) * 2) / 2, hi = Math.round((Math.max(op, cl) + rnd() * 2) * 2) / 2;
            rows.push({label: String(y), open: String(op), close: String(cl), low: String(lo), high: String(hi)}); p = cl; }
        return {o: {title, subtitle: i18n('Marché du bourg (exemple inventé)'), unit: 'livres'}, rows,
            bands: [{label: i18n('Disette'), from: '1769', to: '1770', color: '#edc948'}, {label: i18n('Guerre des farines'), from: '1775', to: '1775', color: '#e15759'}, {label: i18n('Grande cherté'), from: '1788', to: '1789', color: '#e15759'}]};
    }

    /* ═════════════════════ Les sortes ═════════════════════ */
    const PRICE_GRIDS = [{key: 'rows', label: 'Les périodes (date, ouverture, clôture, plus bas, plus haut)', cols: [C('label', 'Date ou période'), C('open', 'Ouverture', 'number'), C('close', 'Clôture', 'number'), C('low', 'Plus bas', 'number'), C('high', 'Plus haut', 'number')]}];
    const BANDS_GRID = {key: 'bands', label: 'Les années à part (disette, guerre…)', cols: [C('label', 'Nom'), C('from', 'De (année)'), C('to', 'À (année)'), C('color', 'Couleur', 'color')]};
    const UNIT_OPTS = [C('unit', 'Unité', 'select', {choices: [['livres', 'livres'], ['sols', 'sols'], ['deniers', 'deniers'], ['francs', 'francs'], ['none', 'aucune']], def: 'livres'}), C('unitFree', 'Autre unité (écrite)')];
    const NEW = {
        errorbars: {icon: '±', label: 'Barres d’erreur (valeur et sa marge)', group: 'Chiffres', render: errorbars, legend: 'bottom',
            help: 'Pour chaque ligne : une valeur (le point) et sa marge (le trait) : « vers 45 ans ± 5 », « entre 1780 et 1785 », une moyenne ± un écart-type par siècle.',
            grids: [{key: 'rows', label: 'Les valeurs (la marge, ou le bas et le haut si elle n’est pas la même des deux côtés)', cols: [C('label', 'Nom'), C('value', 'Valeur', 'number'), C('margin', 'Marge (±)', 'number'), C('low', 'Bas (facultatif)', 'number'), C('high', 'Haut (facultatif)', 'number'), C('group', 'Groupe (couleur)'), C('color', 'Couleur', 'color')]}],
            options: [C('orient', 'Sens', 'select', {choices: [['v', 'Debout (de bas en haut)'], ['h', 'Couché (de gauche à droite)']], def: 'v'}),
                C('whiskers', 'Petits traits au bout (moustaches)', 'check', {def: true}), C('capW', 'Largeur des moustaches', 'range', {unit: '%', min: 5, max: 100, def: 40, when: s => s.o?.whiskers !== false}),
                C('mean', 'Montrer le point de la valeur', 'check', {def: true}), C('dot', 'Taille du point', 'range', {min: 1, max: 14, step: .5, def: 4, when: s => s.o?.mean !== false}),
                C('bars', 'Colonne sous la valeur', 'check'), C('values', 'Écrire la valeur et sa marge', 'check', {def: true}), C('decimals', 'Chiffres après la virgule', 'range', {min: 0, max: 2, def: 1}),
                C('colorBy', 'Couleur', 'select', {choices: [['group', 'Une par groupe'], ['row', 'Une par ligne'], ['one', 'Une seule']], def: 'group'}), C('barColor', 'Couleur (une seule)', 'color', {def: '#4e79a7'}), PALETTE,
                C('lineW', 'Épaisseur des traits', 'range', {min: .5, max: 8, step: .5, def: 2}), C('unit', 'Unité (ans, livres…)'), C('min', 'Axe : minimum'), C('max', 'Axe : maximum'), H_OPT],
            sample: sampleErr},
        ohlc: {icon: '┤', label: 'Barres OHLC (ouverture, haut, bas, clôture)', group: 'Chiffres', render: ohlc, legend: 'bottom',
            help: 'Comme les chandeliers, en traits : le trait va du plus bas au plus haut ; le petit trait à gauche, c’est l’ouverture ; à droite, la clôture.',
            grids: [...PRICE_GRIDS, BANDS_GRID],
            options: [...UNIT_OPTS, C('upColor', 'Couleur de la hausse', 'color', {def: '#2e7d32'}), C('downColor', 'Couleur de la baisse', 'color', {def: '#c62828'}),
                C('oneColor', 'Une seule couleur', 'check'), C('lineColor', 'Couleur (une seule)', 'color', {def: '#4e79a7', when: s => !!s.o?.oneColor}),
                C('tickW', 'Longueur des petits traits', 'range', {unit: '%', min: 10, max: 100, def: 40}), C('lineW', 'Épaisseur des traits (0 = auto)', 'range', {min: 0, max: 8, step: .5, def: 0}),
                C('ma', 'Moyenne mobile (périodes, 0 = non)', 'range', {min: 0, max: 24, def: 0}), C('maColor', 'Couleur de la moyenne', 'color', {def: '#1f5fa8'}),
                C('bands', 'Années à part en bandes', 'check', {def: true}), C('bandColor', 'Couleur des bandes', 'color', {def: '#edc948'}), H_OPT],
            sample: () => samplePrices(i18n('Prix du setier de blé'))},
        kagi: {icon: '⌐', label: 'Graphique Kagi (le prix ne tourne qu’au-delà d’un seuil)', group: 'Chiffres', render: kagiDraw, legend: 'bottom',
            help: 'Pour les prix (mercuriales) : le trait monte ou descend avec le prix et ne change de sens que si le prix revient d’au moins le seuil. Il devient épais quand le prix passe au-dessus de l’ancien sommet, fin quand il passe sous l’ancien creux. Le temps ne compte pas : seulement les tournants.',
            grids: PRICE_GRIDS,
            options: [C('revMode', 'Seuil pour tourner', 'select', {choices: [['pct', 'En % du prix'], ['abs', 'Dans l’unité du prix']], def: 'pct'}),
                C('revPct', 'Seuil', 'range', {unit: '%', min: .5, max: 50, step: .5, def: 4, when: s => s.o?.revMode !== 'abs'}), C('revAbs', 'Seuil (unité du prix)', 'number', {def: 1, min: 0, when: s => s.o?.revMode === 'abs'}),
                C('price', 'Prix suivi', 'select', {choices: [['close', 'La clôture'], ['mid', 'Le milieu (plus bas + plus haut) ÷ 2']], def: 'close'}),
                C('thickColor', 'Couleur du trait épais', 'color', {def: '#2e7d32'}), C('thinColor', 'Couleur du trait fin', 'color', {def: '#c62828'}),
                C('thickW', 'Épaisseur du trait épais', 'range', {min: 1, max: 14, step: .5, def: 4}), C('thinW', 'Épaisseur du trait fin', 'range', {min: .4, max: 8, step: .2, def: 1.4}),
                C('values', 'Écrire le prix à chaque tournant', 'check'), C('labels', 'Date sous chaque tournant', 'check', {def: true}), ...UNIT_OPTS, H_OPT],
            sample: () => { const s = samplePrices(i18n('Prix du blé (Kagi, seuil 8 %)')); delete s.bands; s.o.revPct = 8; return s; }},
        pnf: {icon: '✕', label: 'Point et figure (colonnes de X et de O)', group: 'Chiffres', render: pnfDraw, legend: 'bottom',
            help: 'Pour les prix (mercuriales) : une case = un pas de prix. Une colonne de X quand le prix monte, de O quand il baisse ; on change de colonne seulement quand il revient d’au moins 3 cases. Les petits bruits disparaissent.',
            grids: PRICE_GRIDS,
            options: [C('box', 'Taille d’une case (0 = automatique)', 'number', {min: 0, def: 0}), C('rev', 'Cases pour tourner', 'range', {min: 1, max: 9, def: 3}),
                C('method', 'Prix suivi', 'select', {choices: [['close', 'La clôture'], ['hl', 'Le plus haut et le plus bas']], def: 'close'}),
                C('xColor', 'Couleur des X', 'color', {def: '#2e7d32'}), C('oColor', 'Couleur des O', 'color', {def: '#c62828'}),
                C('grid', 'Grille', 'check', {def: true}), C('labels', 'Date sous chaque colonne', 'check', {def: true}), ...UNIT_OPTS, H_OPT],
            sample: () => { const s = samplePrices(i18n('Prix du blé en point et figure')); delete s.bands; Object.assign(s.o, {box: 1, rev: 3}); return s; }},
    };
    // ± barres d'erreur : « 🌳 Des données de mon arbre » = l'âge au décès, au mariage, au premier enfant, moyenne et sa marge par quart de siècle
    // de naissance (les calculs de la courbe avec marge, heritage-diagram-lot-b.js ; lecture seule)
    const LB = () => ext.diagramLotB;
    Object.defineProperty(NEW.errorbars, 'app', {enumerable: true, configurable: true, get() { const lb = LB(); if (!lb?.MARGIN_SRC || !lb.marginRows || !lb.tree) return undefined;
        return {sources: lb.MARGIN_SRC.map(([k, l]) => [k, i18n('📏 Moyenne et marge : {x}', {x: l.split(', ').map(x => i18n(x)).join(', ')})]),
            fill: async (spec, key) => { const src = lb.MARGIN_SRC.find(s => s[0] === key); if (!src) throw new Error(i18n('Données inconnues.')); const {w, c, p, wl} = src[2];
                const tr = await lb.tree(), start = Number(window.LCNDA_APP?.state?.bootstrap?.startPersonId) || tr.people.find(x => x.start)?.id || tr.people[0]?.id;
                const out = lb.marginRows(tr, p === 'anc' ? lb.walk(tr, start, true) : null, w, c, 25);
                if (!out.length) throw new Error(i18n('Pas assez de personnes datées (au moins 3 par période).'));
                spec.rows = out.map(r => ({label: `${r.label}–${Number(r.label) + 24}`, value: r.s0, low: r.s1, high: r.s2}));
                spec.o = {...(spec.o || {}), unit: i18n('ans'), title: i18n('{x} : moyenne et marge', {x: i18n(wl)}), subtitle: i18n(c === 'ci95' ? 'Marge : intervalle de confiance à 95 % de la moyenne, par quart de siècle de naissance' : 'Marge : un écart-type de part et d’autre, par quart de siècle de naissance')};
                return spec; }}; }, set(v) { Object.defineProperty(NEW.errorbars, 'app', {value: v, writable: true, enumerable: true, configurable: true}); }});
    // les prix : les « 🌳 Des données de mon arbre » des chandeliers (heritage-diagram-graphique.js), lus au moment où on les demande
    for (const k of ['ohlc', 'kagi', 'pnf']) { let own; Object.defineProperty(NEW[k], 'app', {enumerable: true, configurable: true, get: () => own || K.candles?.app, set: v => { own = v; }}); }
    for (const [k, kind] of Object.entries(NEW)) { if (!K[k]) K[k] = kind; }
    ext.diagramNouveaux4 = {KINDS: Object.keys(NEW), errorOf, kagi, pnf, autoBox, pricesOf};
})();
