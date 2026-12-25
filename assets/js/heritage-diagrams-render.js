/* LCNDA — 📊 Mes diagrammes : le dessin (SVG), sans interface. Interface : heritage-diagrams.js.
 * Un diagramme = {kind, o: {réglages}, rows: [...], series: [...], roles: [...], events: [...], sets: [...]}.
 * ext.diagramRender.svg(spec) → '<svg …>' ; ext.diagramRender.KINDS : les types, leurs tableaux de données et réglages.
 * Types : parlement (hémicycle, arc, fer à cheval, Westminster, cercle, salle), frise des membres d'un groupe
 * (façon Wikipédia, aussi frise de vies et planning), frise chronologique, colonnes, barres, empilés, courbe, aire,
 * camembert, anneau, demi-anneau, mosaïque, radar, entonnoir, carte proportionnelle, pyramide, carte de chaleur,
 * nuage de points / bulles, flux (Sankey), organigramme, Venn, nuage de mots, jauges, pictogrammes.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const plural = (n, one, many) => (window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, one, many) : `${n} ${Math.abs(n) < 2 ? one : many || one + 's'}`);
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const PALETTE = ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac', '#1f77b4', '#d62728', '#2ca02c', '#9467bd', '#17becf', '#bcbd22'];
    const PALETTES = {vive: PALETTE, pastel: ['#8ab6e8', '#f2a97f', '#96d1a8', '#c0a8ec', '#ef9a9a', '#e6cf7a', '#86d0d8', '#f0a8c8', '#aab4be', '#c5e1a5', '#ffcc80', '#9fa8da'],
        terre: ['#8d5524', '#c68642', '#a0522d', '#6b8e23', '#556b2f', '#b8860b', '#7f4f24', '#936639', '#a68a64', '#656d4a', '#414833', '#c2a878'],
        mer: ['#03045e', '#023e8a', '#0077b6', '#0096c7', '#00b4d8', '#48cae4', '#90e0ef', '#2a9d8f', '#264653', '#457b9d', '#1d3557', '#a8dadc'],
        sepia: ['#4b3621', '#6f4e37', '#8b6f47', '#a0826d', '#b5967a', '#c8ad8d', '#d9c3a5', '#704214', '#5c4033', '#987654', '#c19a6b', '#e0cda9'],
        gris: ['#222222', '#444444', '#666666', '#888888', '#aaaaaa', '#cccccc']};
    const FONT = 'Inter, system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    /** la police du dessin : celle d'un style (o.font, choisie avec la liste des polices E5), sinon celle de l'app ; rien qui puisse sortir de l'attribut */
    // ⚙️ Personnaliser ++ (heritage-diagram-perso-plus2.js) : o.p2 → ext.diagramRender.p2 = {geom, stats, fill, bar, labels, font} ; sans o.p2, rien ne change
    const P2 = spec => { const h = ext.diagramRender?.p2, p = spec?.o?.p2; return h && p && typeof p === 'object' && !Array.isArray(p) && Object.keys(p).length ? h : null; };
    // ⚙️ Personnaliser +++ (heritage-diagram-perso-plus3.js) : o.p3 → ext.diagramRender.p3 = {tick, cart, point, shapeKey} ; sans o.p3, rien ne change
    const P3 = spec => { const h = ext.diagramRender?.p3, p = spec?.o?.p3; return h && p && typeof p === 'object' && !Array.isArray(p) && Object.keys(p).length ? h : null; };
    const fontOf = o => { const b = o?.p2 && ext.diagramRender?.p2?.font?.(o, 'body'); if (b) return b; const f = String(o?.font || '').replace(/[^\p{L}\p{N} _\-]/gu, '').trim().slice(0, 60); return f ? `'${f}', ${FONT}` : FONT; };

    /* ─── Petits outils ─── */
    /** un tableau collé d'un tableur allemand ou anglais : « 1.234,56 », « 1,234.56 », « 1,234,567 » (les milliers par groupes de trois) */
    const thousands = s => (/^[-+]?\d{1,3}(\.\d{3})+,\d/.test(s) || /^[-+]?\d{1,3}(\.\d{3}){2,}(?!\d)/.test(s) ? s.replace(/\./g, '') : /^[-+]?\d{1,3}(,\d{3})+\.\d/.test(s) || /^[-+]?\d{1,3}(,\d{3}){2,}(?!\d)/.test(s) ? s.replace(/,/g, '') : s);
    const num = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : 0; let s = String(v ?? '').replace(/[\s  ]/g, ''); if (/[.,]\d{3}[.,]/.test(s)) s = thousands(s); const n = parseFloat(s.replace(',', '.')); return Number.isFinite(n) ? n : 0; };
    const fmt = (n, d = 2) => Number(n || 0).toLocaleString('fr-FR', {maximumFractionDigits: d});
    const yr = v => Number(v || 0).toLocaleString('fr-FR', {maximumFractionDigits: 1, useGrouping: false}); // une année : « 1978 », jamais « 1 978 »
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const r2 = v => Math.round(v * 100) / 100;
    /** une couleur sûre (rien qui puisse sortir de l'attribut) */
    const color = (c, fb = '#888') => { const t = String(c || '').trim(); return /^#[0-9a-f]{3,8}$/i.test(t) || /^[a-z]{3,20}$/i.test(t) || /^(rgb|hsl)a?\([\d\s.,%]+\)$/i.test(t) ? t : fb; };
    // ⚙️ Personnaliser (heritage-diagram-perso.js) : une palette à soi (o.colors, celle d'un style enregistré) passe devant les palettes nommées
    const ownColors = spec => { const c = spec.o?.colors; if (!Array.isArray(c)) return null; const l = c.map(x => color(x, '')).filter(Boolean).slice(0, 24); return l.length ? l : null; };
    const pal = spec => ownColors(spec) || PALETTES[spec.o?.palette] || PALETTE;
    const pick = (spec, i, c) => color(c, pal(spec)[i % pal(spec).length]);
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : .55), 0) * fs;
    const contrast = c => { const m = String(c).match(/^#([0-9a-f]{6}|[0-9a-f]{3})\b/i); if (!m) return '#fff'; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000 > 150 ? '#1d1d1f' : '#fff'; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', rotate = 0, baseline = 'middle', style = ''} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="${baseline}" font-weight="${weight}" fill="${fill}"${rotate ? ` transform="rotate(${rotate} ${r2(x)} ${r2(y)})"` : ''}${style ? ` font-style="${style}"` : ''}>${esc(s)}</text>`;
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; /* un texte très long : le gros du surplus d’un coup */ const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s + '…'; };
    function ticks(min, max, count = 5) {
        if (!(max > min)) max = min + Math.max(1, Math.abs(min) * 1e-6); // un nombre énorme + 1 reste le même nombre
        const step0 = (max - min) / count, mag = 10 ** Math.floor(Math.log10(step0)), e = step0 / mag;
        const step = (e >= 7.5 ? 10 : e >= 3.5 ? 5 : e >= 1.5 ? 2 : 1) * mag;
        const lo = Math.floor(min / step + 1e-9) * step, hi = Math.ceil(max / step - 1e-9) * step, out = [];
        for (let v = lo, i = 0; v <= hi + step / 2 && i < 200; v += step, i++) out.push(+v.toFixed(10));
        return {lo, hi, step, ticks: out};
    }
    /** « 1987 », « 1987-05 », « 12/05/1987 », « mai 1987 », « auj. » → année décimale */
    const MONTHS = ['janv', 'févr', 'mars', 'avr', 'mai', 'juin', 'juil', 'août', 'sept', 'oct', 'nov', 'déc'];
    function when(v, now = true) {
        const t = String(v ?? '').trim().toLowerCase(); if (!t) return null;
        if (/^(auj|aujourd|présent|present|now|en cours|à ce jour|\.\.\.|…)/.test(t)) { const d = new Date(); return now ? d.getFullYear() + d.getMonth() / 12 + (d.getDate() - 1) / 365 : null; }
        let m;
        if ((m = t.match(/^(-?\d{1,4})-(\d{1,2})(?:-(\d{1,2}))?/))) return +m[1] + (clamp(+m[2], 1, 12) - 1) / 12 + (m[3] ? (clamp(+m[3], 1, 31) - 1) / 365 : 0);
        if ((m = t.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{3,4})/))) return +m[3] + (clamp(+m[2], 1, 12) - 1) / 12 + (clamp(+m[1], 1, 31) - 1) / 365;
        if ((m = t.match(/^(\d{1,2})[/.](\d{3,4})/))) return +m[2] + (clamp(+m[1], 1, 12) - 1) / 12;
        const mi = MONTHS.findIndex(x => t.includes(x)); const y = t.match(/-?\d{3,4}/);
        if (y) return +y[0] + (mi >= 0 ? mi / 12 : 0);
        if ((m = t.match(/^-?\d+(?:[.,]\d+)?$/))) return num(t);
        return null;
    }
    const rows = (spec, key = 'rows') => (Array.isArray(spec[key]) ? spec[key] : []).filter(r => r && typeof r === 'object');

    /* ─── Légende ─── */
    /** st : le style de la légende (o.tx.leg, « 🔤 Textes autour du dessin ») = {size (taille des noms), sw (× la taille des carrés), fill, font, weight} */
    function legendSvg(items, x, y, maxW, fs, vertical = false, st = {}) {
        const ls = st.size || fs, sw = clamp(num(st.sw) || 1, .3, 4), sq = ls * sw, ta = txtAttrs(st);
        let cx = x, cy = y, out = '', lineH = Math.max(ls, sq) * 1.7, w = 0;
        for (const it of items) {
            const lw = sq * 1.3 + 6 + textW(it.label, ls);
            if (!vertical && cx > x && cx + lw > x + maxW) { cx = x; cy += lineH; }
            const mid = cy + lineH / 2;
            if (it.type === 'line' || it.type === 'dash') out += `<line x1="${r2(cx)}" y1="${r2(mid)}" x2="${r2(cx + sq * 1.3)}" y2="${r2(mid)}" stroke="${color(it.color, '#000')}" stroke-width="${it.width || 2}"${it.type === 'dash' ? ' stroke-dasharray="4 3"' : ''}/>`;
            else out += `<rect x="${r2(cx)}" y="${r2(mid - sq / 2)}" width="${r2(sq * 1.3)}" height="${r2(sq)}" rx="2" fill="${color(it.color)}"/>`;
            out += `<text x="${r2(cx + sq * 1.3 + 6)}" y="${r2(mid)}" font-size="${r2(ls)}" dominant-baseline="middle"${ta}>${esc(it.label)}</text>`;
            w = Math.max(w, cx - x + lw);
            if (vertical) cy += lineH; else cx += lw + ls * 1.2;
        }
        return {svg: out, h: items.length ? (vertical ? cy - y : cy - y + lineH) : 0, w};
    }

    /* ─── ✎ Les textes autour du dessin : légende, légende des groupes, note, source (o.tx) ───
     * o.tx = {leg|grp|note|src: {hide, text (note), size (× la taille de départ), color, font (clé de la liste commune, app-fonts.js),
     *         weight, align (left | center | right), sw (× la taille des carrés : leg, grp)}, pos (below | above | left | right : où se
     *         posent groupes, note et source), gap (× l'espacement), min (taille minimale en unités du dessin : le Studio d'animation)}.
     * Une sorte rend ses petits textes du bas dans render(…).foot = [{k: 'grp', items: [{label, color, op}], cls?}, {k: 'note' | 'warn' | 'src', text}]
     * au lieu de les écrire dans son dessin ; o.source (la source à moi) remplace la sienne ; o.tx.note.text, sa note (ou en ajoute une).
     * {k: 'src', text, keep: true} : un crédit que la licence de l'image demande (IGN, NASA…). Il reste, même avec ma source ou la source cachée. */
    const TX_KEYS = ['leg', 'grp', 'note', 'src'], TX_POS = ['below', 'above', 'left', 'right'], TX_W = [300, 400, 500, 600, 700, 800, 900];
    const txc = (o, k) => { const t = o?.tx?.[k]; return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; };
    const txSize = (o, k, base) => Math.max(base * clamp(num(txc(o, k).size) || 1, .3, 6), clamp(num(o?.tx?.min) || 0, 0, 400));
    /** le style d'un texte : {fill, font (pile CSS), weight, italic} → attributs SVG */
    const txStyle = (o, k, fill) => { const c = txc(o, k); return {fill: /^#[0-9a-f]{6}$/i.test(c.color || '') ? c.color : fill, font: window.LCNDA_FONTS?.stack?.(c.font) || '', weight: TX_W.includes(Number(c.weight)) ? Number(c.weight) : 0}; };
    const txtAttrs = st => `${st.weight ? ` font-weight="${st.weight}"` : ''} fill="${esc(st.fill || 'currentColor')}"${st.font ? ` font-family="${esc(st.font)}"` : ''}${st.italic ? ' font-style="italic"' : ''}`;
    /** couper un texte en lignes de largeur w ; une espace insécable tient (« 12 km », « la suite : »), sauf si le morceau est plus large que w */
    const wrapW = (s, w, fs) => { const out = []; let cur = ''; String(s ?? '').split(/[^\S\u00a0\u202f]+/).filter(Boolean).flatMap(m => (textW(m, fs) > w ? m.split(/\s+/).filter(Boolean) : [m])).forEach(word => { const t = cur ? cur + ' ' + word : word; if (cur && textW(t, fs) > w) { out.push(cur); cur = word; } else cur = t; }); if (cur) out.push(cur); return out.slice(0, 8); };
    /** les petits textes d'une sorte, avec la source et la note à moi */
    function footOf(o, body) {
        let f = (Array.isArray(body?.foot) ? body.foot : []).filter(x => x && typeof x === 'object' && ['grp', 'note', 'warn', 'src'].includes(x.k) && !(x.k === 'warn' && o.tx?.nowarn)); // nowarn : le Studio d'animation (les avertissements de l'éditeur, qui vont et viennent d'une année à l'autre, feraient sauter le dessin)
        if (o.source) f = [...f.filter(x => x.k !== 'src'), {k: 'src', text: String(o.source), own: true}, ...f.filter(x => x.k === 'src' && x.keep)];
        const nt = String(txc(o, 'note').text || '').trim();
        if (nt && !f.some(x => x.k === 'note')) { const i = f.findIndex(x => x.k === 'src'); f.splice(i < 0 ? f.length : i, 0, {k: 'note', text: nt}); }
        return f;
    }
    /** les petits textes posés dans un cadre (x, y, largeur w) → {svg, h} */
    function footSvg(items, o, x0, y0, w, fs, fg, ink = '') {
        const gap = clamp(Number.isFinite(Number(o.tx?.gap)) && o.tx?.gap !== '' && o.tx?.gap != null ? Number(o.tx.gap) : 1, 0, 4);
        let y = y0, out = '', firstNote = true, n = 0;
        const ax = (c, lw) => (c.align === 'center' ? x0 + (w - lw) / 2 : c.align === 'right' ? x0 + w - lw : x0);
        items.forEach(it => {
            const k = it.k === 'warn' ? 'note' : it.k, c = txc(o, k); if (c.hide && !it.keep) return;
            if (n++) y += fs * .35 * gap;
            if (it.k === 'grp') {
                const sz = txSize(o, 'grp', fs * .78), st = txStyle(o, 'grp', ink || '#333'), sq = sz * 1.05 * clamp(num(c.sw) || 1, .3, 4), lh = Math.max(sz, sq) * 1.45, rows = [[]];
                let rw = 0; const L = (it.items || []).map(g => ({...g, lw: sq + sz * .45 + textW(g.label, sz)}));
                L.forEach(g => { const add = (rows[rows.length - 1].length ? sz * 1.2 : 0) + g.lw; if (rows[rows.length - 1].length && rw + add > w) { rows.push([]); rw = 0; } rw += (rows[rows.length - 1].length ? sz * 1.2 : 0) + g.lw; rows[rows.length - 1].push(g); });
                let s2 = '';
                rows.forEach((row, ri) => { const tw = row.reduce((a, g, j) => a + g.lw + (j ? sz * 1.2 : 0), 0), cy = y + ri * lh + lh / 2; let x = ax(c, tw);
                    row.forEach(g => { const gc = color(g.color, '#888'); s2 += `<rect x="${r2(x)}" y="${r2(cy - sq / 2)}" width="${r2(sq)}" height="${r2(sq)}" fill="${gc}"${g.op < 1 ? ` fill-opacity="${r2(g.op)}"` : ''} stroke="${gc}" stroke-width="1.5"/><text class="dg-ft" x="${r2(x + sq + sz * .45)}" y="${r2(cy)}" font-size="${r2(sz)}" dominant-baseline="middle"${txtAttrs(st)}>${esc(g.label)}</text>`; x += g.lw + sz * 1.2; }); });
                out += `<g class="${esc(it.cls || 'dg-grpkey')}">${s2}</g>`; y += rows.length * lh; // la classe de la sorte (cq3-grpkey) ou dg-grpkey
                return;
            }
            const base = k === 'src' ? (it.own ? .85 : .78) : it.k === 'warn' ? .78 : .75, sz = txSize(o, k, fs * base);
            const st = {...txStyle(o, k, ink || (it.k === 'warn' ? '#a5552a' : it.own ? fg : '#555')), italic: !!it.own};
            const text = it.k === 'note' && firstNote && String(c.text || '').trim() ? String(c.text).trim().slice(0, 400) : it.text; if (it.k === 'note') firstNote = false;
            const lines = wrapW(text, w, sz), lh = sz * 1.3, anchor = c.align === 'center' ? 'middle' : c.align === 'right' ? 'end' : 'start', tx = c.align === 'center' ? x0 + w / 2 : c.align === 'right' ? x0 + w : x0;
            out += `<g class="${k === 'src' ? 'dg-src' : (it.k === 'warn' ? 'dg-fnote dg-fwarn' : 'dg-fnote')}">${lines.map((l, j) => `<text class="dg-ft" x="${r2(tx)}" y="${r2(y + j * lh + lh / 2)}" font-size="${r2(sz)}" text-anchor="${anchor}" dominant-baseline="middle"${txtAttrs(st)}>${esc(l)}</text>`).join('')}</g>`;
            y += lines.length * lh;
        });
        return {svg: out, h: y - y0};
    }

    /* ─── Assemblage : titre, sous-titre, dessin, légende, source ─── */
    let styleSeq = 0;
    function compose(spec, kind, W) {
        // o.fontScale : la taille des textes (⚙️ Personnaliser) quand la sorte se sert d'o.scale pour autre chose (échelle, dégradé…) ; sinon o.scale, comme avant
        const o = spec.o || {}, fs = 12 * clamp(num(o.fontScale) || num(o.scale) || 1, .5, 3), pad = 16;
        const fg = color(o.fg, '#1d1d1f'), bgv = o.bg === 'transparent' ? '' : color(o.bg === 'custom' ? o.bgColor : '#ffffff', '#ffffff');
        let y = pad, head = '';
        // ✎ le Studio d'animation (o.__ae) : chaque élément dans son groupe (titre, sous-titre, légende, source), pour le régler à part
        // 🗂 Calques d'une carte (o.cq, heritage-diagram-calques.js) : titre, légende, source dans leur groupe (masquer, ordre, police, glisser)
        const cq = o.cq && typeof o.cq === 'object' && !Array.isArray(o.cq) ? o.cq : null, cqHide = k => !!(cq?.L?.[k]?.h);
        const tagOn = !!(o.__ae || o.__rd || cq || kind.group === 'Cartes'); // __rd : 🎨 Refaire le dessin (le titre, la légende, la source sont des morceaux comme les autres)
        const tag = (cls, s) => (tagOn && s ? `<g class="${cls}">${s}</g>` : s);
        // 🔤 titre et sous-titre, chacun réglé à part (o.tx.title, o.tx.sub : taille, couleur, police, graisse ; alignement : o.titleAlign, o.tx.sub.align)
        const ttl = txc(o, 'title'), sub = txc(o, 'sub'), kT = clamp(num(ttl.size) || 1, .3, 6), kS = clamp(num(sub.size) || 1, .3, 6);
        const alT = ['left', 'right'].includes(o.titleAlign) ? o.titleAlign : '', alS = ['left', 'right', 'center'].includes(sub.align) ? (sub.align === 'center' ? '' : sub.align) : alT;
        const axT = a => (a === 'left' ? pad : a === 'right' ? W - pad : W / 2), anT = a => (a === 'left' ? 'start' : a === 'right' ? 'end' : 'middle');
        // 🛰 un paysage « vu d'en haut » (kind.bleed, ou l'habillage choisi) : le dessin remplit toute l'image ; le titre, la légende et la source sont posés dessus
        const full = isBleed(spec), ink = full ? ext.vuHaut?.ink?.(spec) || '#ffffff' : '';
        const styT = (c, el) => { const st = txStyle(o, el, ink); if (!st.font && o.p2) st.font = ext.diagramRender?.p2?.font?.(o, 'title') || ''; const ff = st.font ? ` font-family="${esc(st.font)}"` : ''; return {st, ff}; };
        const withFont = (svgText, ff) => (ff ? svgText.replace('<text ', `<text${ff} `) : svgText);
        // un titre (ou un sous-titre) plus long que le dessin passe à la ligne, au lieu d'être coupé des deux côtés (téléphone) ; o.__t2 : une course met le sien en deux lignes elle-même
        const inLines = (text, x, y0, size, opt) => {
            const s = String(text), max = W - pad * 2; if (o.__t2 || W < 200 || textW(s, size) <= max) return {svg: T(x, y0, text, {size, ...opt}), dy: 0};
            const l = wrapW(s, max, size), big = Math.max(...l.map(t => textW(t, size))), f = big > max ? Math.max(size * .5, size * max / big) : size;
            return {svg: T(x, y0, '\u0001', {size: f, ...opt}).replace('\u0001', l.map((t, i) => `<tspan x="${r2(x)}" dy="${i ? r2(f * 1.2) : 0}">${esc(t)}</tspan>`).join('')), dy: (l.length - 1) * f * 1.2};
        };
        if (o.title && !cqHide('titre')) { const {st, ff} = styT(ttl, 'title'), L = inLines(o.title, axT(alT), y + fs * .9 * kT, fs * 1.6 * kT, {weight: st.weight || 700, anchor: anT(alT), ...(st.fill ? {fill: esc(st.fill)} : {})}); head += tag('dg-title', withFont(L.svg, ff)); y += fs * 2.2 * kT + L.dy; }
        if (o.subtitle && !cqHide('titre')) { const {st, ff} = styT(sub, 'sub'), L = inLines(o.subtitle, axT(alS), y + fs * .6 * kS, fs * 1.05 * kS, {anchor: anT(alS), fill: st.fill ? esc(st.fill) : fg, style: 'italic', ...(st.weight ? {weight: st.weight} : {})}); head += tag('dg-subtitle', withFont(L.svg, ff)); y += fs * 1.8 * kS + L.dy; }
        if (o.title || o.subtitle) y += fs * .4;
        const legPos = kind.noLegend || txc(o, 'leg').hide || cqHide('legende') ? 'none' : (o.legend || kind.legend || 'bottom');
        const legSt = {size: txSize(o, 'leg', fs), sw: txc(o, 'leg').sw, ...txStyle(o, 'leg', ink)}; if (!legSt.fill) delete legSt.fill;
        const fpos = TX_POS.includes(o.tx?.pos) ? o.tx.pos : 'below';
        const footOf2 = (oo, b) => { const f = footOf(oo, b); return cqHide('source') ? f.filter(x => x.k !== 'src' || x.keep) : f; };
        // 🏷 la légende : son ordre (o.pp.legO : rev, az, za) et son titre (o.pp.legT) — ⚙️ Personnaliser → Légende
        const pp = o.pp && typeof o.pp === 'object' ? o.pp : {};
        const legFix = b => { if (!b || !Array.isArray(b.legend) || !b.legend.length) return b; let L = b.legend.slice();
            if (pp.legO === 'rev') L.reverse(); else if (pp.legO === 'az' || pp.legO === 'za') { L.sort((a, c) => String(a.label).localeCompare(String(c.label), 'fr', {numeric: true})); if (pp.legO === 'za') L.reverse(); }
            return L === b.legend ? b : {...b, legend: L}; };
        if (full) return composeFull();
        let body = legFix(kind.render(spec, W - pad * 2, fs)), foot = footOf2(o, body);
        let legW = 0, colW = 0;
        if (legPos === 'right' && body.legend?.length) legW = Math.min(W * .4, Math.max(...body.legend.map(it => legSt.size * 1.3 * clamp(num(legSt.sw) || 1, .3, 4) + 8 + textW(it.label, legSt.size))) + 10);
        if ((fpos === 'left' || fpos === 'right') && foot.some(x => !txc(o, x.k === 'warn' ? 'note' : x.k).hide)) colW = Math.round(clamp(W * .3, Math.min(W * .45, fs * 12), W * .45));
        const bodyW = W - pad * 2 - (legW ? legW + pad : 0) - (colW ? colW + pad : 0), bodyX = pad + (fpos === 'left' && colW ? colW + pad : 0);
        if (legW || colW) { body = legFix(kind.render(spec, bodyW, fs)); foot = footOf2(o, body); }
        const legT = String(pp.legT || '').trim().slice(0, 80), legTH = legT && body.legend?.length && legPos !== 'none' ? legSt.size * 1.5 : 0;
        const legTitle = (x, y0, anchor = 'start') => (legTH ? `<text class="dg-legtitle" x="${r2(x)}" y="${r2(y0 + legSt.size * .9)}" font-size="${r2(legSt.size)}" font-weight="700" text-anchor="${anchor}"${txtAttrs({...legSt, weight: 0})}>${esc(legT)}</text>` : '');
        if (legPos === 'top' && body.legend?.length) { const L0 = legendSvg(body.legend, 0, 0, bodyW, fs, false, legSt), lx = Math.max(bodyX, bodyX + (bodyW - L0.w) / 2); const t0 = legTitle(lx, y); const L = legendSvg(body.legend, lx, y + legTH, bodyW, fs, false, legSt); head += tag('dg-legend', t0 + L.svg); y += legTH + L.h + fs * .6; }
        let out = '';
        if (fpos === 'above' && foot.length) { const F = footSvg(foot, o, pad, y, W - pad * 2, fs, fg); if (F.h) { out += F.svg; y += F.h + fs * .8; } }
        const top = y;
        out += `<g transform="translate(${r2(bodyX)} ${r2(y)})">${body.svg}</g>`;
        let bottom = y + body.h;
        if (body.legend?.length && legPos !== 'none' && legPos !== 'top') {
            if (legPos === 'right') { const ly = y + Math.max(0, body.h / 2 - body.legend.length * legSt.size * .85); const L = legendSvg(body.legend, bodyX + bodyW + pad, ly + legTH, legW, fs, true, legSt); out += tag('dg-legend', legTitle(bodyX + bodyW + pad, ly) + L.svg); bottom = Math.max(bottom, ly + legTH + L.h); }
            else { const L0 = legendSvg(body.legend, 0, 0, bodyW, fs, false, legSt), lx = Math.max(bodyX, bodyX + (bodyW - L0.w) / 2); const t0 = legTitle(lx, bottom + fs * .8); const L = legendSvg(body.legend, lx, bottom + fs * .8 + legTH, bodyW, fs, false, legSt); out += tag('dg-legend', t0 + L.svg); bottom += fs * .8 + legTH + L.h; }
        }
        if (fpos === 'below' && foot.length) { const F = footSvg(foot, o, pad, bottom + fs * .7, body.footW > 0 ? Math.min(W - pad * 2, body.footW) : W - pad * 2, fs, fg); /* footW : la place laissée par le dessin (l'année d'une course, à droite) */ if (F.h) bottom += fs * .7 + F.h + fs * .3; out += F.svg; }
        if (colW && foot.length) { const F = footSvg(foot, o, fpos === 'left' ? pad : W - pad - colW, top, colW, fs, fg); out += F.svg; bottom = Math.max(bottom, top + F.h); }
        return assemble(out, body, Math.ceil(bottom + pad), bodyX, top);

        /** 🛰 le dessin jusqu'au bord : ses textes sont posés dessus ; il sait la place qu'ils prennent (o.__zone = {t, b}) et dessine autour ; deux passes au plus */
        function composeFull() {
            const w = W - pad * 2, legOn = b => legPos !== 'none' && b.legend?.length, haut = o.title || o.subtitle ? y : 0, legT = String(pp.legT || '').trim().slice(0, 80), th = legT ? legSt.size * 1.5 : 0;
            const oF = fpos === 'right' ? {...o, tx: {...o.tx, ...Object.fromEntries(['grp', 'note', 'src'].map(k => [k, {align: 'right', ...txc(o, k)}]))}} : o;
            const leg = (b, x, y0, mw, col) => tag('dg-legend', (legT ? `<text class="dg-legtitle" x="${r2(x)}" y="${r2(y0 + legSt.size * .9)}" font-size="${r2(legSt.size)}" font-weight="700"${txtAttrs({...legSt, weight: 0})}>${esc(legT)}</text>` : '') + legendSvg(b.legend, x, y0 + th, mw, fs, col, legSt).svg);
            const poses = (b, H) => {
                const f = footOf2(o, b); let s = '', yh = haut || pad * .7, yb = H - pad * .7;
                if (f.length) { const h = footSvg(f, oF, 0, 0, w, fs, ink, ink).h; if (h) { if (fpos === 'above') { s += footSvg(f, oF, pad, yh, w, fs, ink, ink).svg; yh += h + fs * .5; } else { yb -= h; s += footSvg(f, oF, pad, yb, w, fs, ink, ink).svg; yb -= fs * .5; } } }
                if (legOn(b)) { const col = legPos === 'right', L = legendSvg(b.legend, 0, 0, col ? W * .4 : w, fs, col, legSt), h = L.h + th, lw = Math.max(L.w, legT ? textW(legT, legSt.size) : 0);
                    if (col) { const x = W - pad - lw, y0 = Math.max(yh, (H - h) / 2); s += tag('dg-legend', `<rect x="${r2(x - fs * .6)}" y="${r2(y0 - fs * .5)}" width="${r2(lw + fs * 1.2)}" height="${r2(h + fs)}" rx="3" fill="${ext.vuHaut?.lum?.(ink) > 128 ? '#0c141f' : '#ffffff'}" fill-opacity=".62"/>`) + leg(b, x, y0, W * .4, true); }
                    else { const x = Math.max(pad, pad + (w - lw) / 2); if (legPos === 'top') { s += leg(b, x, yh, w, false); yh += h + fs * .4; } else { yb -= h; s += leg(b, x, yb, w, false); yb -= fs * .4; } } }
                return {s, z: {t: s && yh > (haut || pad * .7) ? r2(yh) : r2(haut), b: yb < H - pad * .7 ? r2(H - yb) : 0}};
            };
            const rend = z => legFix(kind.render({...spec, o: {...o, __zone: z}}, W, fs));
            let zone = {t: r2(haut), b: 0}, b = rend(zone), P = poses(b, b.h);
            if ((P.z.t !== zone.t || P.z.b !== zone.b) && !/data-geo-wait=/.test(b.svg)) { zone = P.z; b = rend(zone); P = poses(b, b.h); }
            const H0 = Math.ceil(b.h), veil = ext.vuHaut?.veil?.(spec, W, H0, P.z) || '', halo = s => (s ? `<g stroke="${ext.vuHaut?.lum?.(ink) > 128 ? '#05080f' : '#ffffff'}" stroke-opacity=".6" stroke-width="${r2(fs * .2)}" stroke-linejoin="round" paint-order="stroke">${s}</g>` : '');
            head = halo(head); // un fin contour sombre (ou clair) : les textes se lisent aussi sur une ville éclairée ou un champ
            return assemble(b.svg + veil + halo(P.s), b, H0, 0, 0, true);
        }
        function assemble(out, body, H, bodyX, top, over) {
        // ⚙️ Personnaliser (heritage-diagram-perso.js) : les axes du dessin (lignes de repère, annotations à une date), puis ce qu'on pose dessus
        // 🗂 la carte dessinée (sa projection, sa place dans l'image) : lue par les calques (échelle, nord, masques) juste après, dans finish
        try { if (ext.diagramRender) ext.diagramRender.__last = {geo: body.geo || null, x: bodyX, y: top, W: Math.ceil(W), H, fs}; } catch (_) {}
        const shift = a => a && {...a, x0: a.x0 + bodyX, y0: a.y0 + top, ...(Array.isArray(a.points) ? {points: a.points.map(([t, x]) => [t, x + bodyX])} : {})};
        const R0 = ext.diagramRender, ctx = {W: Math.ceil(W), H, fs, pad, top, axis: shift(body.axis), time: shift(body.time)};
        let deco = ''; if (typeof R0?.overlay === 'function') { try { deco = R0.overlay(spec, ctx) || ''; } catch (e) { console.error(e); } }
        const scope = 'dgs' + (++styleSeq), css = typeof R0?.styleCss === 'function' ? R0.styleCss(o, scope) : '';
        out += deco;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W)} ${H}" width="${Math.ceil(W)}" height="${H}" font-family="${fontOf(o)}"${css ? ` class="${scope}"` : ''} color="${fg}" style="color:${fg}" role="img"${over ? ' data-plein="1"' : ''}${ext.vuHaut?.plat?.(spec) ? ' data-plat="1"' : ''} aria-label="${esc(o.title || kind.label || 'Diagramme')}">${o.subtitle || o.source || body.desc ? `<desc>${esc([o.subtitle, body.desc, o.source].filter(Boolean).join(' — '))}</desc>` : ''}${css ? `<style>${css}</style>` : ''}${bgv ? `<rect class="dg-bg" width="100%" height="100%" fill="${bgv}"/>` : ''}${over ? out + head : head + out}</svg>`; // titre et description pour les lecteurs d'écran
        }
    }

    /* ═════════ 🏛️ Parlements ═════════ */
    function seatsOf(spec) {
        let list = rows(spec).map((r, i) => ({name: String(r.name || `Groupe ${i + 1}`), n: clamp(Math.round(num(r.seats)), 0, 5000), color: pick(spec, i, r.color), side: r.side || '', i}));
        if (spec.o?.sort === 'desc') list = [...list].sort((a, b) => b.n - a.n);
        return list;
    }
    /** répartit n en parts proportionnelles aux poids (plus forts restes) */
    function apportion(n, weights) {
        const tot = weights.reduce((a, b) => a + b, 0) || 1, raw = weights.map(w => n * w / tot), out = raw.map(Math.floor);
        let left = n - out.reduce((a, b) => a + b, 0);
        raw.map((v, i) => [v - Math.floor(v), i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left > 0) { out[i]++; left--; } });
        return out;
    }
    /** sièges d'un arc (hémicycle 180°, arc élargi, cercle 360°) : rangées, places le long de chaque rangée */
    function arcSeats(N, deg, inner, rowsWanted) {
        const th = clamp(deg, 60, 360) * Math.PI / 180, full = deg >= 359;
        const cap = R => { const dr = (1 - inner) / Math.max(1, R - 1); let c = 0; for (let i = 0; i < R; i++) { const r = R === 1 ? 1 : inner + i * dr; c += Math.floor(th * r / (R === 1 ? (1 - inner) || .3 : dr)) + (full ? 0 : 1); } return c; };
        let R = clamp(Math.round(rowsWanted) || 0, 0, 60);
        if (!R) { R = 1; while (R < 60 && cap(R) < N) R++; }
        const radii = Array.from({length: R}, (_, i) => R === 1 ? 1 : inner + i * (1 - inner) / (R - 1));
        const per = apportion(N, radii);
        const seats = [];
        radii.forEach((r, i) => { const n = per[i]; for (let k = 0; k < n; k++) {
            const t = full ? k / n : n === 1 ? .5 : k / (n - 1);
            const a = full ? Math.PI / 2 - 2 * Math.PI * t : Math.PI / 2 + th / 2 - th * t;
            seats.push({x: r * Math.cos(a), y: -r * Math.sin(a), t, r});
        } });
        const dr = R === 1 ? .25 : (1 - inner) / (R - 1);
        let size = dr * .82; radii.forEach((r, i) => { if (per[i] > 1) size = Math.min(size, th * r / (per[i] - (full ? 0 : 1)) * .86); });
        seats.sort((a, b) => a.t - b.t || a.r - b.r);
        return {seats, size, rows: R};
    }
    /** fer à cheval : chaque rangée est un U (deux bancs droits et un arrondi), places espacées régulièrement */
    function horseshoeSeats(N, inner, arm, rowsWanted) {
        const len = r => 2 * arm + Math.PI * r;
        const cap = R => { const dr = (1 - inner) / Math.max(1, R - 1); let c = 0; for (let i = 0; i < R; i++) c += Math.floor(len(R === 1 ? 1 : inner + i * dr) / dr) + 1; return c; };
        let R = clamp(Math.round(rowsWanted) || 0, 0, 60);
        if (!R) { R = 1; while (R < 60 && cap(R) < N) R++; }
        const radii = Array.from({length: R}, (_, i) => R === 1 ? 1 : inner + i * (1 - inner) / (R - 1));
        const per = apportion(N, radii.map(len)), seats = [];
        radii.forEach((r, i) => { const n = per[i], L = len(r); for (let k = 0; k < n; k++) {
            const t = n === 1 ? .5 : k / (n - 1); let s = t * L, x, y;
            if (s <= arm) { x = -r; y = arm - s; } else if (s <= arm + Math.PI * r) { const a = Math.PI - (s - arm) / r; x = r * Math.cos(a); y = -r * Math.sin(a); } else { x = r; y = s - arm - Math.PI * r; }
            seats.push({x, y, t, r});
        } });
        const dr = R === 1 ? .25 : (1 - inner) / (R - 1);
        let size = dr * .82; radii.forEach((r, i) => { if (per[i] > 1) size = Math.min(size, len(r) / (per[i] - 1) * .86); });
        seats.sort((a, b) => a.t - b.t || a.r - b.r);
        return {seats, size, rows: R};
    }
    /** un bloc de sièges en grille, rempli colonne par colonne (les groupes forment des bandes) */
    function gridBlock(n, rowsN, x0, y0, s, fromBottom = false) {
        const out = [], R = Math.max(1, Math.min(rowsN, n || 1));
        for (let k = 0; k < n; k++) { const c = Math.floor(k / R), rr = k % R; out.push({x: x0 + c * s, y: y0 + (fromBottom ? R - 1 - rr : rr) * s}); }
        return {seats: out, w: Math.ceil(n / R) * s, h: R * s};
    }
    function parliament(spec, W, fs) {
        const o = spec.o || {}, parties = seatsOf(spec), N = parties.reduce((a, p) => a + p.n, 0);
        const layout = o.layout || 'hemicycle', gap = clamp(num(o.gap ?? 15), 0, 60) / 100;
        const shape = o.shape || 'circle';
        const colorAt = []; parties.forEach(p => { for (let k = 0; k < p.n; k++) colorAt.push(p); });
        const legend = parties.filter(p => p.n > 0 || o.showEmpty).map(p => ({label: o.legendSeats === false ? p.name : `${p.name} (${fmt(p.n, 0)})`, color: p.color}));
        if (!N) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des groupes et leur nombre de sièges.'), {anchor: 'middle', size: fs, fill: '#888'}), legend};
        const seatSvg = (x, y, d, p, extra = '') => { const s = d * (1 - gap), tip = `<title>${esc(p.name)} — ${plural(p.n, 'siège')}</title>`;
            if (shape === 'square' || shape === 'rounded') return `<rect x="${r2(x - s / 2)}" y="${r2(y - s / 2)}" width="${r2(s)}" height="${r2(s)}" rx="${shape === 'rounded' ? r2(s * .25) : 0}" fill="${p.color}"${extra}>${tip}</rect>`;
            return `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(s / 2)}" fill="${p.color}"${extra}>${tip}</circle>`; };
        const stroke = o.outline ? ` stroke="${color(o.outlineColor, '#333')}" stroke-width="1"` : '';
        const majority = Math.floor(N / 2) + 1;
        let svg = '', h;
        if (['hemicycle', 'arc', 'circle', 'horseshoe'].includes(layout)) {
            const deg = layout === 'hemicycle' ? 180 : layout === 'circle' ? 360 : clamp(num(o.angle) || 220, 60, 359);
            const inner = clamp(num(o.inner ?? (layout === 'circle' ? 45 : 38)), 5, 90) / 100;
            const L = layout === 'horseshoe' ? horseshoeSeats(N, inner, clamp(num(o.arm ?? 80), 10, 300) / 100, num(o.rows)) : arcSeats(N, deg, inner, num(o.rows));
            const half = L.size / 2; let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
            for (const q of L.seats) { if (q.x < minX) minX = q.x; if (q.x > maxX) maxX = q.x; if (q.y < minY) minY = q.y; if (q.y > maxY) maxY = q.y; }
            minX -= half; maxX += half; minY -= half; maxY += half;
            const k = Math.min(W / (maxX - minX), (num(o.maxHeight) || W * 1.2) / (maxY - minY));
            const ox = (W - (maxX - minX) * k) / 2 - minX * k, oy = -minY * k;
            L.seats.forEach((s, i) => { svg += seatSvg(ox + s.x * k, oy + s.y * k, L.size * k, colorAt[i], stroke); });
            h = (maxY - minY) * k;
            const cx = ox, cy = layout === 'horseshoe' ? oy + (clamp(num(o.arm ?? 80), 10, 300) / 100) * k * .45 : layout === 'circle' ? oy : oy - L.size * k * .1;
            if (o.total !== false) {
                const big = Math.min(inner * k * (layout === 'circle' ? .9 : .75), fs * 6);
                svg += T(cx, layout === 'circle' ? cy : cy - big * .45, o.centerText || fmt(N, 0), {size: big, anchor: 'middle', weight: 800});
                if (o.centerSub) svg += T(cx, layout === 'circle' ? cy + big * .7 : cy + big * .25, o.centerSub, {size: fs, anchor: 'middle'});
            }
            if (o.majority === 'line' && layout !== 'circle') svg += `<line x1="${r2(cx)}" y1="${r2(oy - k * 1.04)}" x2="${r2(cx)}" y2="${r2(oy - inner * k * .95)}" stroke="currentColor" stroke-width="1.5" stroke-dasharray="5 4"/>`;
        } else if (layout === 'westminster') {
            const lead = [...parties].sort((a, b) => b.n - a.n)[0]?.i, side = p => p.side || (p.i === lead ? 'gov' : 'opp');
            const groups = {speaker: [], gov: [], opp: [], cross: []};
            parties.forEach(p => { (groups[side(p)] || groups.opp).push(p); });
            const count = g => groups[g].reduce((a, p) => a + p.n, 0);
            const benchR = clamp(Math.round(num(o.rows)) || Math.max(1, Math.ceil(Math.sqrt(Math.max(count('gov'), count('opp')) / 6))), 1, 40);
            const crossC = Math.max(1, Math.ceil(Math.sqrt(count('cross') / 2)));
            const colsMain = Math.max(Math.ceil(count('gov') / benchR), Math.ceil(count('opp') / benchR), 1);
            const units = (count('speaker') ? 2 : 0) + colsMain + (count('cross') ? crossC + 1.5 : 0);
            const s = Math.min(W / units, fs * 3), sp = count('speaker') ? 2 * s : 0;
            const seq = g => { const a = []; groups[g].forEach(p => { for (let k = 0; k < p.n; k++) a.push(p); }); return a; };
            const gov = gridBlock(count('gov'), benchR, sp + s / 2, s / 2, s, true), oppY = gov.h + s * 1.6;
            const opp = gridBlock(count('opp'), benchR, sp + s / 2, oppY + s / 2, s);
            const sG = seq('gov'), sO = seq('opp'), sS = seq('speaker'), sC = seq('cross');
            gov.seats.forEach((q, i) => { svg += seatSvg(q.x, q.y, s, sG[i], stroke); });
            opp.seats.forEach((q, i) => { svg += seatSvg(q.x, q.y, s, sO[i], stroke); });
            const totalH = oppY + opp.h;
            sS.forEach((p, i) => { svg += seatSvg(s / 2, totalH / 2 + (i - (count('speaker') - 1) / 2) * s, s, p, stroke); });
            if (count('cross')) { const cx0 = sp + colsMain * s + s * 1.5, cr = Math.ceil(count('cross') / crossC); sC.forEach((p, i) => { svg += seatSvg(cx0 + (i % crossC) * s + s / 2, totalH / 2 - cr * s / 2 + Math.floor(i / crossC) * s + s / 2, s, p, stroke); }); }
            h = totalH;
            if (o.total !== false) svg += T(sp + colsMain * s / 2, gov.h + s * .8, o.centerText || i18n('{n} sièges', {n: fmt(N, 0)}), {size: fs * 1.1, anchor: 'middle', weight: 700});
        } else { // salle de classe / amphithéâtre droit, face à la tribune
            const R = clamp(Math.round(num(o.rows)) || Math.max(1, Math.round(Math.sqrt(N / 2.4))), 1, 80), C = Math.ceil(N / R);
            const s = Math.min(W / C, fs * 3), x0 = (W - C * s) / 2, top = s * 2.2;
            svg += `<rect x="${r2(W / 2 - s * 3)}" y="0" width="${r2(s * 6)}" height="${r2(s * 1.1)}" rx="${r2(s * .2)}" fill="none" stroke="currentColor" stroke-width="1.2"/>` + T(W / 2, s * .58, o.centerText || i18n('Tribune · {n} sièges', {n: fmt(N, 0)}), {size: Math.min(fs, s * .55), anchor: 'middle'});
            for (let i = 0; i < N; i++) { const c = Math.floor(i / R), rr = i % R; svg += seatSvg(x0 + c * s + s / 2, top + rr * s + s / 2, s, colorAt[i], stroke); }
            h = top + R * s;
        }
        if (o.majority && o.majority !== 'none') { svg += T(W / 2, h + fs * 1.2, i18n('Majorité absolue : {n} sièges', {n: fmt(majority, 0)}), {size: fs, anchor: 'middle'}); h += fs * 2; }
        return {h, svg, legend};
    }

    /* ═════════ 🎸 Frise des membres (façon Wikipédia), frise de vies, planning ═════════ */
    function memberTimeline(spec, W, fs) {
        const o = spec.o || {};
        const roles = rows(spec, 'roles').map((r, i) => ({name: String(r.role || '').trim(), color: pick(spec, i, r.color)})).filter(r => r.name);
        const roleOf = name => { const k = name.trim().toLowerCase(); let r = roles.find(x => x.name.toLowerCase() === k); if (!r) { r = {name: name.trim(), color: pick(spec, roles.length)}; roles.push(r); } return r; };
        const lines = [];
        for (const m of rows(spec)) {
            const name = String(m.name || '').trim(); if (!name) continue;
            const a = when(m.start), b = String(m.end || '').trim() ? when(m.end) : (o.openEnd === 'start' ? a : when('auj'));
            if (a === null) continue;
            const rl = String(m.roles || '').split(/[,;/+]/).map(s => s.trim()).filter(Boolean).map(roleOf);
            let line = lines.find(l => l.name === name); if (!line) lines.push(line = {name, stints: []});
            line.stints.push({a: Math.min(a, b ?? a), b: Math.max(a, b ?? a), roles: rl.length ? rl : [roleOf(o.defaultRole || 'Membre')], note: m.note || ''});
        }
        if (o.order === 'start') lines.sort((x, y) => Math.min(...x.stints.map(s => s.a)) - Math.min(...y.stints.map(s => s.a)));
        const evs = rows(spec, 'events').map(e => ({at: when(e.date, false), label: String(e.label || ''), kind: e.kind || 'album', color: e.color})).filter(e => e.at !== null);
        const all = [...lines.flatMap(l => l.stints.flatMap(s => [s.a, s.b])), ...evs.map(e => e.at)];
        if (!all.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des lignes : un nom, des rôles, une date de début et de fin.'), {anchor: 'middle', size: fs, fill: '#888'}), legend: []};
        let from = when(o.from, false) ?? Math.floor(Math.min(...all)), to = when(o.to, false) ?? Math.ceil(Math.max(...all) + .001);
        if (to <= from) to = from + 1;
        const nameW = Math.min(W * .35, Math.max(...lines.map(l => textW(l.name, fs)), 20) + 12);
        const x0 = nameW, pw = W - nameW - 8, X = v => x0 + (clamp(v, from, to) - from) / (to - from) * pw;
        const bh = clamp(num(o.barHeight) || 18, 6, 60), rowH = bh + clamp(num(o.rowGap ?? 6), 0, 40);
        const topLabels = o.eventLabels && evs.some(e => e.label) ? Math.max(...evs.map(e => textW(e.label, fs * .85))) * .75 + 8 : 0;
        const y0 = topLabels + 4, plotH = lines.length * rowH;
        let svg = '';
        const tk = ticks(from, to, clamp(Math.round(pw / 70), 2, 30)); const step = Math.max(num(o.step) > 0 ? num(o.step) : Math.max(1, tk.step), (to - from) / 200); // au plus 200 repères
        for (let v = Math.ceil(from / step) * step; v <= to + 1e-9; v += step) {
            const x = X(v); svg += `<line x1="${r2(x)}" y1="${r2(y0)}" x2="${r2(x)}" y2="${r2(y0 + plotH)}" stroke="currentColor" stroke-opacity=".15"/>` + T(x, y0 + plotH + fs, String(Math.round(v * 100) / 100), {size: fs * .9, anchor: 'middle'});
        }
        lines.forEach((l, i) => {
            const y = y0 + i * rowH + (rowH - bh) / 2;
            svg += T(nameW - 8, y + bh / 2, cut(l.name, nameW - 10, fs), {size: fs, anchor: 'end'});
            for (const s of l.stints) {
                const xa = X(s.a), w = Math.max(1.5, X(s.b) - xa), tip = `<title>${esc(l.name)} — ${esc(s.roles.map(r => r.name).join(', '))} (${yr(s.a)} – ${yr(s.b)})${s.note ? ' — ' + esc(s.note) : ''}</title>`;
                svg += `<rect x="${r2(xa)}" y="${r2(y)}" width="${r2(w)}" height="${r2(bh)}" fill="${s.roles[0].color}">${tip}</rect>`;
                const extra = s.roles.slice(1);
                if (extra.length) { const sh = bh / (2 * extra.length + 1); extra.forEach((r, k) => { svg += `<rect x="${r2(xa)}" y="${r2(y + bh / 2 - extra.length * sh / 2 + k * sh)}" width="${r2(w)}" height="${r2(sh)}" fill="${r.color}">${tip}</rect>`; }); }
            }
        });
        const KIND = {album: ['#000', 1.6, ''], live: ['#888', 1.4, ''], single: ['#bbb', 1, ''], tour: ['#c33', 1.2, '4 3'], autre: ['#36c', 1.2, '2 3']};
        evs.forEach(e => { const [c, sw, dash] = KIND[e.kind] || KIND.autre, x = X(e.at);
            svg += `<line x1="${r2(x)}" y1="${r2(y0)}" x2="${r2(x)}" y2="${r2(y0 + plotH)}" stroke="${color(e.color, c)}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}><title>${esc(e.label)}</title></line>`;
            if (topLabels && e.label) svg += T(x, y0 - 4, e.label, {size: fs * .85, rotate: -45, baseline: 'auto'}); });
        const KL = {album: 'Album studio', live: 'Album live', single: 'Single', tour: 'Tournée', autre: 'Autre événement'};
        const legend = [...roles.filter(r => lines.some(l => l.stints.some(s => s.roles.includes(r)))).map(r => ({label: r.name, color: r.color})),
            ...[...new Set(evs.map(e => e.kind))].map(k => ({label: (o.kindLabels || {})[k] || KL[k] || k, color: (KIND[k] || KIND.autre)[0], type: (KIND[k] || KIND.autre)[2] ? 'dash' : 'line', width: 2}))];
        return {h: y0 + plotH + fs * 1.8, svg, legend, time: {x0, y0, w: pw, h: plotH, from, to}}; // time : l'axe des années (annotations à une date, heritage-diagram-perso.js)
    }

    /* ═════════ 📅 Frise chronologique ═════════ */
    function chrono(spec, W, fs) {
        const o = spec.o || {}, evs = rows(spec).map((e, i) => ({at: when(e.date, false), date: String(e.date || ''), label: String(e.label || ''), color: pick(spec, i, e.color)})).filter(e => e.at !== null).sort((a, b) => a.at - b.at);
        if (!evs.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des dates et ce qui s’est passé.'), {anchor: 'middle', size: fs, fill: '#888'})};
        let from = evs[0].at, to = evs[evs.length - 1].at; if (to - from < 1) { from -= .5; to += .5; }
        if (Number.isFinite(o.__t0) && Number.isFinite(o.__t1) && o.__t1 > o.__t0) { from = o.__t0; to = o.__t1; } // ▶ lecture dans le temps : la frise garde toute sa longueur
        const padX = Math.min(W * .12, 80), X = v => padX + (v - from) / (to - from) * (W - 2 * padX);
        const lanes = clamp(Math.round(num(o.lanes) || 3), 1, 8), laneH = fs * 3.2, mid = lanes * laneH + 10;
        let svg = `<line x1="0" y1="${mid}" x2="${W}" y2="${mid}" stroke="currentColor" stroke-width="2"/>`;
        const tk = ticks(from, to, clamp(Math.round(W / 90), 2, 20));
        tk.ticks.filter(v => v >= from && v <= to).forEach(v => { svg += `<line x1="${r2(X(v))}" y1="${mid - 4}" x2="${r2(X(v))}" y2="${mid + 4}" stroke="currentColor"/>` + T(X(v), mid + fs * 1.2, String(v), {size: fs * .85, anchor: 'middle', fill: '#888'}); });
        const lastEnd = [[], []]; let maxY = mid + fs * 2, minY = mid;
        evs.forEach((e, i) => {
            const up = o.side === 'below' ? 1 : o.side === 'above' ? 0 : i % 2, x = X(e.at), w = Math.max(textW(e.label, fs), textW(e.date, fs * .85)) + 10;
            let lane = 0; while (lane < lanes - 1 && (lastEnd[up][lane] ?? -1e9) > x - w / 2) lane++;
            lastEnd[up][lane] = x + w / 2;
            const ly = up ? mid + fs * 2.4 + lane * laneH : mid - fs * .8 - lane * laneH - fs * 1.4; maxY = Math.max(maxY, ly + fs * 1.8); minY = Math.min(minY, ly - fs);
            svg += `<line x1="${r2(x)}" y1="${mid}" x2="${r2(x)}" y2="${r2(up ? ly - fs * .5 : ly + fs * 1.6)}" stroke="${e.color}" stroke-width="1.2"/><circle cx="${r2(x)}" cy="${mid}" r="5" fill="${e.color}"/>`;
            svg += T(x, ly, e.date, {size: fs * .85, anchor: 'middle', weight: 700, fill: e.color}) + T(x, ly + fs * 1.1, e.label, {size: fs, anchor: 'middle'});
        });
        return {h: maxY - minY + 4, svg: `<g transform="translate(0 ${r2(4 - minY)})">${svg}</g>`, time: {x0: padX, y0: 0, w: W - 2 * padX, h: maxY - minY + 4, from, to}};
    }

    /* ═════════ 📊 Tableaux de chiffres (catégories × séries) ═════════ */
    function table(spec) {
        const series = (Array.isArray(spec.series) && spec.series.length ? spec.series : [{name: 'Valeur'}]).map((s, j) => ({name: String(s?.name || `Série ${j + 1}`), color: pick(spec, j, s?.color)}));
        // ids / ids0, ids1… : les personnes derrière une barre ou une part (« Compter dans ma base ») → un clic ouvre leur liste (heritage-diagram-famille.js)
        const idl = v => String(v ?? '').split(',').map(x => Math.floor(Number(x))).filter(x => x > 0 && x < 1e9).slice(0, 400);
        // __off : une catégorie gardée à sa place mais pas encore dessinée (▶ lecture dans le temps, heritage-diagram-perso.js)
        const cats = rows(spec).map((r, i) => ({label: String(r.label ?? ''), color: pick(spec, i, r.color), v: series.map((_, j) => num(r['s' + j])), ids: series.map((_, j) => idl(r['ids' + j] ?? (j === 0 ? r.ids : ''))), off: r.__off === true}));
        return {series, cats};
    }
    const pidAttr = (c, j, label) => (c.ids?.[j]?.length ? ` data-dfa-pids="${c.ids[j].join(',')}" data-dfa-t="${esc(label)}" style="cursor:pointer"` : '');
    const seriesLegend = (series, cats, single) => single ? cats.map(c => ({label: c.label, color: c.color})) : series.map(s => ({label: s.name, color: s.color}));
    /** les repères d'une échelle logarithmique (puissances de 10, et 2 et 5 quand il y a peu de décades) */
    function logTicks(lo, hi) {
        const a = Math.floor(Math.log10(lo) + 1e-9), b = Math.ceil(Math.log10(hi) - 1e-9), out = [], few = b - a <= 2;
        for (let e = a; e <= Math.max(b, a + 1) && out.length < 60; e++) [1, ...(few ? [2, 5] : [])].forEach(m => { const v = m * 10 ** e; if (v <= 10 ** Math.max(b, a + 1) + 1e-9) out.push(+v.toPrecision(12)); });
        return {lo: 10 ** a, hi: 10 ** Math.max(b, a + 1), ticks: out};
    }
    function cartesian(spec, W, fs, mode) {
        const o = spec.o || {}, {series, cats} = table(spec), horiz = mode === 'bars', stacked = mode === 'stacked' || mode === 'stacked100', pct = mode === 'stacked100';
        if (!cats.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des lignes de chiffres.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const single = series.length === 1 && !['line', 'area'].includes(mode);
        const vals = cats.map(c => pct ? c.v.map(v => { const t = c.v.reduce((a, b) => a + Math.max(0, b), 0) || 1; return Math.max(0, v) / t * 100; }) : c.v);
        // ⚙️ deuxième axe (à droite) : une série dessinée en courbe, avec sa propre échelle (colonnes, courbe, aire)
        const y2 = !horiz && !stacked && series.length > 1 && o.y2 !== undefined && o.y2 !== '' && o.y2 !== null && Number.isInteger(Number(o.y2)) ? clamp(Number(o.y2), 0, series.length - 1) : -1;
        const main = (v, j) => j !== y2, live = cats.map(c => !c.off);
        const flatMain = vals.flatMap((v, i) => live[i] ? v.filter((_, j) => main(v, j)) : []);
        const sums = vals.map(v => v.reduce((a, b) => a + Math.max(0, b), 0)), negs = vals.map(v => v.reduce((a, b) => a + Math.min(0, b), 0));
        let lo = Math.min(0, ...(stacked ? negs : flatMain)), hi = Math.max(0, ...(stacked ? sums : flatMain));
        // ⚙️ fourchette (courbe avec marge) : colonnes basse et haute, ou une colonne ± écart, dessinées en bande (lot B)
        const fk = mode === 'line' || mode === 'area' ? fourchette(o, series.length, vals, live) : null;
        if (fk) { lo = Math.min(lo, ...fk.ext); hi = Math.max(hi, ...fk.ext); }
        if (num(o.min) || o.min === '0') lo = num(o.min); if (o.max !== undefined && o.max !== '') hi = num(o.max) || hi;
        // ⚙️ même échelle imposée (petits multiples, lecture dans le temps) : l'axe ne bouge pas d'un dessin à l'autre
        if (Number.isFinite(o.__lo) && Number.isFinite(o.__hi) && o.__hi > o.__lo) { lo = o.__lo; hi = o.__hi; }
        if (pct) { lo = 0; hi = 100; }
        const p2 = P2(spec), pg = p2 ? p2.geom(spec, mode) : null, labs = p2 ? [] : null, pts = p2 ? [] : null, st2 = p2 ? p2.stats(spec, flatMain) : null;
        // ⚙️ axe coupé (o.p2.ax.brk) : l'axe des valeurs commence près du plus petit, pas à 0
        const brk = !!pg?.brk && !stacked && !pct && !o.log && flatMain.length > 0 && Math.min(...flatMain) > 0 && !(num(o.min) || o.min === '0') && !(Number.isFinite(o.__lo) && Number.isFinite(o.__hi));
        if (brk) { const mn = Math.min(...flatMain); lo = Math.max(0, mn - (hi - mn) * .15); }
        // ⚙️ échelle logarithmique : seulement pour des valeurs toutes positives, sans empilement
        const pos = flatMain.filter(v => v > 0), log = !!o.log && !stacked && !pct && pos.length > 0 && flatMain.every(v => v > 0);
        const tk = log ? logTicks(Math.min(...pos, Number.isFinite(o.__lo) && o.__lo > 0 ? o.__lo : Infinity), Math.max(...pos, Number.isFinite(o.__hi) ? o.__hi : 0)) : ticks(lo, hi, 5); lo = tk.lo; hi = tk.hi;
        const p3 = P3(spec), b3 = p3 ? [] : null; // ⚙️ o.p3 : monnaies et mesures anciennes sur l'axe (p3.tick), portraits et blasons (p3.cart)
        const unit = o.unit ? ' ' + o.unit : '', tl = v => (p3 ? p3.tick(spec, v, pct) : null) ?? fmt(v) + (pct ? ' %' : '');
        const V = log ? v => (Math.log10(Math.max(v, lo)) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo) || 1) : v => (v - lo) / (hi - lo || 1);
        let tk2 = null, V2 = null;
        if (y2 >= 0) { const v2 = vals.filter((_, i) => live[i]).map(v => v[y2]); tk2 = ticks(Math.min(0, ...v2), Math.max(0, ...v2), 5); V2 = v => (v - tk2.lo) / (tk2.hi - tk2.lo || 1); }
        const catLab = horiz ? Math.min(W * .32, Math.max(...cats.map(c => textW(c.label, fs))) + 10) : Math.max(...tk.ticks.map(v => textW(tl(v), fs * .85))) + 10;
        const right = tk2 ? Math.max(...tk2.ticks.map(v => textW(fmt(v), fs * .85))) + 12 : 0;
        const plotW = W - catLab - 6 - right, n = cats.length;
        const slot = (horiz ? 0 : plotW) / n;
        const rotD = !horiz && pg && pg.rot !== null ? pg.rot : !horiz && Math.max(...cats.map(c => textW(c.label, fs * .9))) > slot * .95 ? 40 : 0, rot = rotD > 0;
        const bottom = horiz ? fs * 1.6 : rot ? Math.min(rotD >= 80 ? 160 : 140, Math.max(...cats.map(c => textW(c.label, fs * .9))) * (rotD >= 80 ? 1 : .72) + fs) : fs * 1.8;
        const plotH = horiz ? n * clamp(fs * 2.2 * Math.max(1, stacked ? 1 : series.length * .7), 14, 80) : clamp(num(o.height) || W * .45, 120, 1600);
        const x0 = catLab, y0 = 6, lw = clamp(num(o.lineW) || 2.5, .5, 12);
        let svg = '';
        tk.ticks.forEach(v => { const grid = v === 0 ? '' : ' class="dg-grid"'; if (horiz) { const x = x0 + V(v) * plotW; svg += `<line${grid} x1="${r2(x)}" y1="${y0}" x2="${r2(x)}" y2="${r2(y0 + plotH)}" stroke="currentColor" stroke-opacity="${v === 0 ? .5 : .12}"/>` + T(x, y0 + plotH + fs, tl(v), {size: fs * .85, anchor: 'middle'}); }
            else { const y = y0 + plotH - V(v) * plotH; svg += `<line${grid} x1="${x0}" y1="${r2(y)}" x2="${r2(x0 + plotW)}" y2="${r2(y)}" stroke="currentColor" stroke-opacity="${v === 0 ? .5 : .12}"/>` + T(x0 - 6, y, tl(v), {size: fs * .85, anchor: 'end'}); } });
        if (tk2) tk2.ticks.forEach(v => { const y = y0 + plotH - V2(v) * plotH; svg += T(x0 + plotW + 6, y, fmt(v), {size: fs * .85, fill: series[y2].color}); });
        if (brk && lo > 0) { const m = fs * .45; svg += horiz ? `<g class="dg-brk"><rect x="${r2(x0 - m * .5)}" y="${r2(y0 + plotH - m * 2.2)}" width="${r2(m)}" height="${r2(m * 1.6)}" fill="${o.bg === 'custom' ? color(o.bgColor, '#fff') : '#fff'}"/><path d="M${r2(x0 - m)} ${r2(y0 + plotH - m * .6)}l${r2(m * 2)} ${r2(-m * .7)}M${r2(x0 - m)} ${r2(y0 + plotH - m * 1.4)}l${r2(m * 2)} ${r2(-m * .7)}" stroke="currentColor" stroke-width="1.2" fill="none"/></g>`
            : `<g class="dg-brk"><rect x="${r2(x0 - m)}" y="${r2(y0 + plotH - m * 1.6)}" width="${r2(m * 2)}" height="${r2(m)}" fill="${o.bg === 'custom' ? color(o.bgColor, '#fff') : '#fff'}"/><path d="M${r2(x0 - m)} ${r2(y0 + plotH - m * .9)}l${r2(m * 2)} ${r2(-m * .7)}M${r2(x0 - m)} ${r2(y0 + plotH - m * 1.6)}l${r2(m * 2)} ${r2(-m * .7)}" stroke="currentColor" stroke-width="1.2" fill="none"/></g>`; }
        const band = (horiz ? plotH : plotW) / n;
        const showV = o.values !== false;
        // ⚙️ o.p2 : les nombres écrits sont posés à la fin (étiquettes qui ne se chevauchent pas, max / min / dernier) ; ax, ay : le point qu'ils désignent
        const VAL = (x, y, s, opt, ax = x, ay = y) => { if (labs) labs.push({x, y, s, ...opt, ax, ay}); else svg += T(x, y, s, opt); };
        const curve = (s, j, VV) => {
            const ps = cats.map((c, i) => c.off ? null : [x0 + band * (i + .5), y0 + plotH - VV(vals[i][j]) * plotH]);
            let d = '', pen = false; ps.forEach(p => { if (!p) { pen = false; return; } d += (pen ? 'L' : 'M') + r2(p[0]) + ' ' + r2(p[1]) + ' '; pen = true; });
            const on = ps.filter(Boolean), base = r2(y0 + plotH - VV(Math.max(VV === V ? lo : tk2.lo, 0)) * plotH);
            if (mode === 'area' && VV === V && on.length) svg += `<path d="${d}L${r2(on[on.length - 1][0])} ${base} L${r2(on[0][0])} ${base} Z" fill="${s.color}" fill-opacity=".25"/>`;
            if (d) svg += `<path d="${d.trim()}" fill="none" stroke="${s.color}" stroke-width="${lw}" stroke-linejoin="round"${VV !== V ? ' stroke-dasharray="6 3"' : ''}/>`;
            ps.forEach((p, i) => { if (!p) return; const pc = p2 ? p2.fill(spec, vals[i][j], s.color, st2) : s.color; if (pts) pts.push({x: p[0], y: p[1], v: vals[i][j], i, j, cat: cats[i].label, ser: s.name, color: pc});
                svg += `<circle cx="${r2(p[0])}" cy="${r2(p[1])}" r="3.5" fill="${pc}"${pidAttr(cats[i], j, cats[i].label)}><title>${esc(cats[i].label)} — ${esc(s.name)} : ${fmt(vals[i][j])}${esc(unit)}</title></circle>`; if (showV && n <= 24) VAL(p[0], p[1] - fs * .8, fmt(vals[i][j]), {size: fs * .8, anchor: 'middle'}, p[0], p[1]); });
        };
        if (fk) { const pts = cats.map((c, i) => (c.off || !fk.at(i) ? null : [x0 + band * (i + .5), ...fk.at(i).map(v => y0 + plotH - V(v) * plotH)])).filter(Boolean), fc = color(o.bandColor, series[fk.of].color);
            if (pts.length > 1) svg += `<path d="M${pts.map(p => `${r2(p[0])} ${r2(p[2])}`).join('L')}L${[...pts].reverse().map(p => `${r2(p[0])} ${r2(p[1])}`).join('L')}Z" fill="${fc}" fill-opacity="${r2(clamp(num(o.bandOp) || 22, 5, 90) / 100)}" stroke="none"><title>${esc(fk.label)}</title></path>`; }
        if (mode === 'line' || mode === 'area') series.forEach((s, j) => { if (j !== y2 && !fk?.skip.has(j)) curve(s, j, V); });
        else {
            const bars = series.map((s, j) => [s, j]).filter(([, j]) => j !== y2);
            cats.forEach((c, i) => {
                if (c.off) return;
                let accP = 0, accN = 0;
                const gw = band * (pg ? 1 - pg.gap : .78), bw = stacked ? gw : gw / bars.length, bk = pg ? 1 - pg.inner : .92; // ⚙️ o.p2.gap, o.p2.inner : l'espace entre les groupes, entre les barres d'un groupe
                bars.forEach(([s, j], jj) => {
                    const v = vals[i][j]; let a, b;
                    if (stacked) { if (v >= 0) { a = accP; b = accP += v; } else { a = accN; b = accN += v; } } else { a = 0; b = v; }
                    const pa = V(Math.max(lo, Math.min(a, b))), pb = V(Math.min(hi, Math.max(a, b))), fill0 = single ? c.color : s.color, fill = p2 ? p2.fill(spec, v, fill0, st2) : fill0;
                    const tip = `<title>${esc(c.label)}${single ? '' : ' — ' + esc(s.name)} : ${fmt(c.v[j])}${esc(unit)}${pct ? ` (${fmt(v, 1)} %)` : ''}</title>`;
                    // ⚙️ o.p2 : une barre peut être faite de pictogrammes (p2.bar) ; pts : le bout de chaque barre (max, min, dernier)
                    const bar = (bx, by, bwd, bht, end) => { const alt = p2 ? p2.bar(spec, {horiz, x: bx, y: by, w: bwd, h: bht, fill, v, stacked, attrs: pidAttr(c, j, c.label), tip}) : null;
                        if (pts && !stacked) pts.push({x: end[0], y: end[1], v, i, j, cat: c.label, ser: s.name, color: fill}); if (b3) b3.push({x: bx, y: by, w: bwd, h: bht, i, j, v, end, fill, stacked}); return alt || `<rect x="${r2(bx)}" y="${r2(by)}" width="${r2(bwd)}" height="${r2(bht)}" fill="${fill}"${pidAttr(c, j, c.label)}>${tip}</rect>`; };
                    if (horiz) { const y = y0 + band * i + (band - gw) / 2 + (stacked ? 0 : jj * bw); svg += bar(x0 + pa * plotW, y, Math.max(0, (pb - pa) * plotW), bw * bk, [x0 + pb * plotW, y + bw * bk / 2]);
                        if (showV && !stacked && v) VAL(x0 + pb * plotW + 4, y + bw * bk / 2, fmt(v) + unit, {size: fs * .8}, x0 + pb * plotW, y + bw * bk / 2); }
                    else { const x = x0 + band * i + (band - gw) / 2 + (stacked ? 0 : jj * bw); svg += bar(x, y0 + plotH - pb * plotH, bw * bk, Math.max(0, (pb - pa) * plotH), [x + bw * bk / 2, y0 + plotH - pb * plotH]);
                        if (showV && v && (stacked ? (pb - pa) * plotH > fs * 1.2 : true) && bw > fs * 1.2) { if (stacked) VAL(x + bw * bk / 2, y0 + plotH - (pa + pb) / 2 * plotH, fmt(v, pct ? 0 : 2), {size: fs * .75, anchor: 'middle', fill: contrast(fill)}); else VAL(x + bw * bk / 2, y0 + plotH - pb * plotH - fs * .6, fmt(v), {size: fs * .78, anchor: 'middle'}, x + bw * bk / 2, y0 + plotH - pb * plotH); } }
                });
            });
        }
        if (y2 >= 0) curve(series[y2], y2, V2);
        if (p2) svg += p2.labels(spec, labs, pts, {fs, horiz, x0, y0, w: plotW, h: plotH, mode, unit: pct ? '%' : o.unit || ''});
        if (p3) svg += p3.cart(spec, {bars: b3, rows: rows(spec), cats, horiz, rot, rotD, x0, y0, w: plotW, h: plotH, band, fs, catLab, mode});
        cats.forEach((c, i) => { if (horiz) svg += T(x0 - 6, y0 + band * (i + .5), cut(c.label, catLab - 8, fs), {size: fs, anchor: 'end'});
            else svg += rot ? T(x0 + band * (i + .5), y0 + plotH + 8, cut(c.label, rotD >= 80 ? 150 : 130, fs * .9), {size: fs * .9, anchor: 'end', rotate: -rotD, baseline: rotD >= 80 ? 'middle' : 'hanging'}) : T(x0 + band * (i + .5), y0 + plotH + fs, cut(c.label, band, fs * .9), {size: fs * .9, anchor: 'middle'}); });
        if (o.yLabel) svg += T(horiz ? x0 + plotW / 2 : 2, horiz ? y0 + plotH + fs * 2.4 : y0 - 2, o.yLabel, {size: fs * .85, anchor: horiz ? 'middle' : 'start', weight: 600});
        // ⚙️ les axes, pour ce qu'on pose dessus (lignes de repère, annotations à une date) : heritage-diagram-perso.js
        const perSeries = series.map((s, j) => ({name: s.name, color: s.color, values: vals.filter((_, i) => live[i]).map(v => v[j])})).filter((_, j) => !fk?.skip.has(j));
        const axis = {dir: horiz ? 'x' : 'y', x0, y0, w: plotW, h: plotH, lo, hi, log, unit: pct ? '%' : o.unit || '', series: perSeries.map((s, j) => (j === y2 ? {...s, right: true} : s)), totals: stacked && !pct ? sums.filter((_, i) => live[i]) : null};
        const yrs = horiz ? [] : cats.map((c, i) => (/^\s*-?\d{3,4}(?!\d)/.test(c.label) ? [when(c.label, false), x0 + band * (i + .5)] : null)).filter(p => p && p[0] !== null);
        const time = yrs.length >= 2 && yrs.length === cats.length && yrs.every((p, i) => !i || p[0] > yrs[i - 1][0]) ? {x0, y0, w: plotW, h: plotH, points: yrs} : null;
        return {h: y0 + plotH + bottom + (o.yLabel && horiz ? fs * 1.4 : 0), svg, legend: single ? [] : [...seriesLegend(series, cats, false).map((l, j) => j === y2 ? {...l, label: l.label + ' (axe de droite)', type: 'dash', width: 2} : l).filter((_, j) => !fk?.skip.has(j)), ...(fk ? [{label: fk.label, color: color(o.bandColor, series[fk.of].color)}] : [])], axis, time};
    }
    /** la fourchette d'une courbe : o.band = cols (o.bandLo, o.bandHi : n° des colonnes basse et haute) ou pm (o.bandPm : l'écart, autour de o.bandOf) */
    function fourchette(o, n, vals, live) {
        const col = (v, d) => { const k = Math.round(num(v) || d) - 1; return k >= 0 && k < n ? k : -1; };
        let lo = -1, hi = -1, pm = -1, of = 0;
        if (o.band === 'cols') { lo = col(o.bandLo, 2); hi = col(o.bandHi, 3); if (lo < 0 || hi < 0 || lo === hi) return null; of = [...Array(n).keys()].find(j => j !== lo && j !== hi) ?? lo; }
        else if (o.band === 'pm') { pm = col(o.bandPm, 2); of = col(o.bandOf, 1); if (pm < 0 || of < 0 || pm === of) return null; }
        else return null;
        const at = i => { const v = vals[i]; if (!v) return null; const a = pm >= 0 ? v[of] - Math.abs(v[pm]) : v[lo], b = pm >= 0 ? v[of] + Math.abs(v[pm]) : v[hi]; return Number.isFinite(a) && Number.isFinite(b) ? [Math.min(a, b), Math.max(a, b)] : null; };
        const ext = vals.flatMap((_, i) => (live[i] && at(i) ? at(i) : []));
        return {at, ext: ext.length ? ext : [0], of, skip: new Set(pm >= 0 ? [pm] : [lo, hi]), label: i18n(pm >= 0 ? 'Marge (±)' : 'Marge (basse – haute)')};
    }
    function pie(spec, W, fs, mode) {
        const o = spec.o || {}, {cats} = table(spec), items = cats.filter(c => c.v[0] > 0), tot = items.reduce((a, c) => a + c.v[0], 0);
        if (!tot) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des valeurs positives.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const half = mode === 'halfdonut', R = Math.min(W / 2 - 4, (Math.max(0, num(o.height)) || W * (half ? .3 : .42)) / (half ? 1 : 2)), cx = W / 2, cy = half ? R + 4 : R + 4;
        const hole = mode === 'pie' ? 0 : clamp(num(o.hole ?? 55), 10, 90) / 100 * R, span = half ? Math.PI : 2 * Math.PI;
        let a = half ? Math.PI : -Math.PI / 2, svg = '';
        const P = (ang, r) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)];
        // ⚙️ o.p2 (heritage-diagram-perso-plus2.js) : couleur selon une règle, espace entre les parts, étiquettes posées à la fin
        const p2 = P2(spec), pg = p2 ? p2.geom(spec, mode) : null, st2 = p2 ? p2.stats(spec, items.map(c => c.v[0])) : null, labs = p2 ? [] : null, pts = p2 ? [] : null;
        items.forEach(c => {
            const d = c.v[0] / tot * span, b = a + d, large = d > Math.PI ? 1 : 0, [x1, y1] = P(a, R), [x2, y2] = P(b, R), [x3, y3] = P(b, hole), [x4, y4] = P(a, hole);
            const path = d >= 2 * Math.PI - 1e-6 ? `M${cx - R} ${cy}a${R} ${R} 0 1 0 ${2 * R} 0a${R} ${R} 0 1 0 ${-2 * R} 0${hole ? `M${cx - hole} ${cy}a${hole} ${hole} 0 1 1 ${2 * hole} 0a${hole} ${hole} 0 1 1 ${-2 * hole} 0` : ''}`
                : `M${r2(x1)} ${r2(y1)}A${r2(R)} ${r2(R)} 0 ${large} 1 ${r2(x2)} ${r2(y2)}` + (hole ? `L${r2(x3)} ${r2(y3)}A${r2(hole)} ${r2(hole)} 0 ${large} 0 ${r2(x4)} ${r2(y4)}Z` : `L${cx} ${cy}Z`);
            const pc = p2 ? p2.fill(spec, c.v[0], c.color, st2) : c.color, sep = pg ? pg.pgap : 1.2;
            svg += `<path d="${path}" fill="${pc}" fill-rule="evenodd" stroke="${o.bg === 'transparent' ? 'none' : o.bg === 'custom' && pg ? color(o.bgColor, '#fff') : '#fff'}" stroke-width="${sep}"${pidAttr(c, 0, c.label)}><title>${esc(c.label)} : ${fmt(c.v[0])} (${fmt(c.v[0] / tot * 100, 1)} %)</title></path>`;
            if (pts) { const [px, py] = P(a + d / 2, R); pts.push({x: px, y: py, v: c.v[0], i: items.indexOf(c), j: 0, cat: c.label, ser: '', color: pc}); }
            if (o.values !== false && d > .25) { const [lx, ly] = P(a + d / 2, hole ? (hole + R) / 2 : R * .64), t = o.pieLabel === 'value' ? fmt(c.v[0]) : `${fmt(c.v[0] / tot * 100, 0)} %`, op = {size: fs * .9, anchor: 'middle', fill: contrast(pc), weight: 600}; if (labs) labs.push({x: lx, y: ly, s: t, ...op, ax: lx, ay: ly}); else svg += T(lx, ly, t, op); }
            a = b;
        });
        if (p2) svg += p2.labels(spec, labs, pts, {fs, pie: true, cx, cy, R, mode});
        if (hole && o.total !== false) svg += T(cx, half ? cy - fs * 1.2 : cy, o.centerText || fmt(tot), {size: Math.min(hole * .6, fs * 2.6), anchor: 'middle', weight: 800});
        return {h: half ? R + 10 : 2 * R + 8, svg, legend: items.map(c => ({label: c.label, color: c.color}))};
    }
    function waffle(spec, W, fs) {
        const o = spec.o || {}, {cats} = table(spec), items = cats.filter(c => c.v[0] > 0), tot = items.reduce((a, c) => a + c.v[0], 0);
        if (!tot) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des valeurs positives.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const cols = clamp(Math.round(num(o.cols) || 10), 2, 50), cells = cols * clamp(Math.round(num(o.cellRows) || 10), 1, 50);
        const per = apportion(cells, items.map(c => c.v[0])), s = Math.min(W / cols, fs * 3.2);
        let k = 0, svg = '';
        items.forEach((c, i) => { for (let j = 0; j < per[i]; j++, k++) svg += `<rect x="${r2((k % cols) * s + (W - cols * s) / 2)}" y="${r2(Math.floor(k / cols) * s)}" width="${r2(s * .88)}" height="${r2(s * .88)}" rx="${r2(s * .15)}" fill="${c.color}"><title>${esc(c.label)} : ${fmt(c.v[0])} (${fmt(c.v[0] / tot * 100, 1)} %)</title></rect>`; });
        return {h: Math.ceil(cells / cols) * s, svg, legend: items.map(c => ({label: `${c.label} (${fmt(c.v[0] / tot * 100, 0)} %)`, color: c.color}))};
    }
    function radar(spec, W, fs) {
        const o = spec.o || {}, {series, cats} = table(spec);
        if (cats.length < 3) return {h: 60, svg: T(W / 2, 30, 'Il faut au moins 3 lignes (les axes).', {anchor: 'middle', size: fs, fill: '#888'})};
        const max = num(o.max) || ticks(0, Math.max(...cats.flatMap(c => c.v)), 4).hi || 1;
        const labW = Math.min(W * .35, Math.max(...cats.map(c => textW(c.label, fs)))), R = Math.min(W / 2 - labW - 10, Math.max(0, num(o.height)) / 2 || W * .3), cx = W / 2, cy = R + fs * 1.5; // des noms trop longs sont coupés : le cercle garde sa place
        const ang = i => -Math.PI / 2 + i * 2 * Math.PI / cats.length;
        let svg = '';
        [.25, .5, .75, 1].forEach(f => { svg += `<polygon points="${cats.map((_, i) => `${r2(cx + R * f * Math.cos(ang(i)))},${r2(cy + R * f * Math.sin(ang(i)))}`).join(' ')}" fill="none" stroke="currentColor" stroke-opacity=".15"/>` + T(cx + 3, cy - R * f, fmt(max * f), {size: fs * .75, fill: '#888'}); });
        cats.forEach((c, i) => { const x = cx + R * Math.cos(ang(i)), y = cy + R * Math.sin(ang(i)); svg += `<line x1="${cx}" y1="${cy}" x2="${r2(x)}" y2="${r2(y)}" stroke="currentColor" stroke-opacity=".2"/>` + T(cx + (R + 8) * Math.cos(ang(i)), cy + (R + 10) * Math.sin(ang(i)), cut(c.label, labW + .01, fs), {size: fs, anchor: Math.abs(Math.cos(ang(i))) < .2 ? 'middle' : Math.cos(ang(i)) > 0 ? 'start' : 'end'}); });
        series.forEach((s, j) => { svg += `<polygon points="${cats.map((c, i) => { const f = clamp(c.v[j] / max, 0, 1.2); return `${r2(cx + R * f * Math.cos(ang(i)))},${r2(cy + R * f * Math.sin(ang(i)))}`; }).join(' ')}" fill="${s.color}" fill-opacity=".22" stroke="${s.color}" stroke-width="2"><title>${esc(s.name)}</title></polygon>`; });
        return {h: 2 * R + fs * 3, svg, legend: series.length > 1 ? seriesLegend(series) : []};
    }
    function funnel(spec, W, fs) {
        const {cats} = table(spec), max = Math.max(0, ...cats.map(c => c.v[0]));
        if (!max) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des valeurs.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const h = fs * 2.6, cx = W / 2; let svg = '';
        cats.forEach((c, i) => { const w = Math.max(4, c.v[0] / max * W * .9), nw = i < cats.length - 1 ? Math.max(4, cats[i + 1].v[0] / max * W * .9) : w * .8, y = i * (h + 3);
            svg += `<path d="M${r2(cx - w / 2)} ${r2(y)}H${r2(cx + w / 2)}L${r2(cx + nw / 2)} ${r2(y + h)}H${r2(cx - nw / 2)}Z" fill="${c.color}"><title>${esc(c.label)} : ${fmt(c.v[0])}</title></path>` ; const lab = `${c.label} — ${fmt(c.v[0])}${i ? ` (${fmt(c.v[0] / (cats[0].v[0] || 1) * 100, 0)} %)` : ''}`;
            svg += textW(lab, fs) < Math.min(w, nw) - 12 ? T(cx, y + h / 2, lab, {size: fs, anchor: 'middle', fill: contrast(c.color)}) : T(cx + Math.max(w, nw) / 2 + 8, y + h / 2, lab, {size: fs}); });
        return {h: cats.length * (h + 3), svg};
    }
    /** carte proportionnelle (« treemap ») : rectangles presque carrés */
    function squarify(items, x, y, w, h, out = []) {
        if (!items.length) return out;
        const tot = items.reduce((a, b) => a + b.v, 0); if (tot <= 0 || w <= 0 || h <= 0) return out;
        const scale = w * h / tot, side = Math.min(w, h), worst = (rowA, s) => { const sum = rowA.reduce((a, b) => a + b.v * scale, 0), mx = Math.max(...rowA.map(r => r.v * scale)), mn = Math.min(...rowA.map(r => r.v * scale)); return Math.max(side * side * mx / (sum * sum), sum * sum / (side * side * mn)); };
        let row = [items[0]], i = 1;
        while (i < items.length && worst([...row, items[i]]) <= worst(row)) row.push(items[i++]);
        const sum = row.reduce((a, b) => a + b.v * scale, 0), thick = sum / side;
        let off = 0;
        row.forEach(r => { const len = r.v * scale / thick; out.push(w >= h ? {...r, x, y: y + off, w: thick, h: len} : {...r, x: x + off, y, w: len, h: thick}); off += len; });
        return squarify(items.slice(i), w >= h ? x + thick : x, w >= h ? y : y + thick, w >= h ? w - thick : w, w >= h ? h : h - thick, out);
    }
    function treemap(spec, W, fs) {
        const o = spec.o || {}, {cats} = table(spec), items = cats.filter(c => c.v[0] > 0).map(c => ({...c, v: c.v[0]})).sort((a, b) => b.v - a.v), tot = items.reduce((a, b) => a + b.v, 0);
        if (!tot) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des valeurs positives.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const H = clamp(num(o.height) || W * .55, 100, 2000); let svg = '';
        squarify(items, 0, 0, W, H).forEach(r => { svg += `<rect x="${r2(r.x + 1)}" y="${r2(r.y + 1)}" width="${r2(Math.max(0, r.w - 2))}" height="${r2(Math.max(0, r.h - 2))}" fill="${r.color}"><title>${esc(r.label)} : ${fmt(r.v)} (${fmt(r.v / tot * 100, 1)} %)</title></rect>`;
            if (r.w > fs * 3 && r.h > fs * 2.4) svg += T(r.x + 6, r.y + fs, cut(r.label, r.w - 10, fs), {size: fs, weight: 600, fill: contrast(r.color)}) + T(r.x + 6, r.y + fs * 2.2, `${fmt(r.v)} · ${fmt(r.v / tot * 100, 0)} %`, {size: fs * .85, fill: contrast(r.color)}); });
        return {h: H, svg};
    }
    function pyramid(spec, W, fs) {
        const o = spec.o || {}, {series, cats} = table(spec);
        if (!cats.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des tranches (âges…) et deux séries (hommes, femmes…).'), {anchor: 'middle', size: fs, fill: '#888'})};
        const list = o.firstBottom === false ? cats : [...cats].reverse();
        const len = v => Math.abs(v || 0), max = ticks(0, Math.max(1, ...cats.flatMap(c => [len(c.v[0]), len(c.v[1])])), 3).hi, labW = Math.min(W * .4, Math.max(...cats.map(c => textW(c.label, fs))) + 14); // des valeurs en moins (les hommes, dans un tableur) : la même longueur de barre
        const half = (W - labW) / 2, bh = clamp(fs * 1.7, 10, 30); let svg = '';
        const colL = series[0]?.color, colR = series[1]?.color || pick(spec, 1);
        list.forEach((c, i) => { const y = i * (bh + 2), wl = len(c.v[0]) / max * half, wr = len(c.v[1]) / max * half;
            svg += `<rect x="${r2(half - wl)}" y="${r2(y)}" width="${r2(wl)}" height="${r2(bh)}" fill="${colL}"><title>${esc(c.label)} — ${esc(series[0]?.name)} : ${fmt(c.v[0])}</title></rect>`;
            svg += `<rect x="${r2(half + labW)}" y="${r2(y)}" width="${r2(wr)}" height="${r2(bh)}" fill="${colR}"><title>${esc(c.label)} — ${esc(series[1]?.name || '')} : ${fmt(c.v[1] || 0)}</title></rect>`;
            svg += T(half + labW / 2, y + bh / 2, cut(c.label, labW - 14 + .01, fs), {size: fs * .9, anchor: 'middle'});
            if (o.values !== false) { if (c.v[0]) svg += T(half - wl - 4, y + bh / 2, fmt(c.v[0]), {size: fs * .78, anchor: 'end'}); if (c.v[1]) svg += T(half + labW + wr + 4, y + bh / 2, fmt(c.v[1]), {size: fs * .78}); } });
        return {h: list.length * (bh + 2), svg, legend: [{label: series[0]?.name || 'Gauche', color: colL}, {label: series[1]?.name || 'Droite', color: colR}]};
    }
    function heatmap(spec, W, fs) {
        const o = spec.o || {}, {series, cats} = table(spec);
        if (!cats.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des lignes et des colonnes de chiffres.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const all = cats.flatMap(c => c.v), mn = Math.min(...all), mx = Math.max(...all);
        const hex = h => { const m = color(h, '#000').match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [0, 0, 0]; };
        const lo = hex(color(o.lowColor, '#eef3ff').length === 7 ? color(o.lowColor, '#eef3ff') : '#eef3ff'), hi = hex(color(o.highColor, '#1e4fd8').length === 7 ? color(o.highColor, '#1e4fd8') : '#1e4fd8');
        const mix = f => '#' + lo.map((c, i) => Math.round(c + (hi[i] - c) * f).toString(16).padStart(2, '0')).join('');
        const labW = Math.min(W * .3, Math.max(...cats.map(c => textW(c.label, fs))) + 10), cw = (W - labW) / series.length, ch = clamp(fs * 2.2, 14, 50), top = fs * 2;
        let svg = '';
        series.forEach((s, j) => { svg += T(labW + cw * (j + .5), top / 2, cut(s.name, cw - 4, fs * .9), {size: fs * .9, anchor: 'middle', weight: 600}); });
        cats.forEach((c, i) => { svg += T(labW - 6, top + ch * (i + .5), cut(c.label, labW - 8, fs), {size: fs, anchor: 'end'});
            c.v.forEach((v, j) => { const f = mx > mn ? (v - mn) / (mx - mn) : .5, col = mix(f); svg += `<rect x="${r2(labW + cw * j + 1)}" y="${r2(top + ch * i + 1)}" width="${r2(cw - 2)}" height="${r2(ch - 2)}" fill="${col}"><title>${esc(c.label)} × ${esc(series[j].name)} : ${fmt(v)}</title></rect>`;
                if (o.values !== false && cw > fs * 2) svg += T(labW + cw * (j + .5), top + ch * (i + .5), fmt(v), {size: fs * .85, anchor: 'middle', fill: contrast(col)}); }); });
        return {h: top + cats.length * ch, svg};
    }
    function scatter(spec, W, fs) {
        const o = spec.o || {}, pts = rows(spec).map((r, i) => ({label: String(r.label || ''), x: num(r.x), y: num(r.y), s: Math.max(0, num(r.size)), color: pick(spec, o.oneColor ? 0 : i, r.color), g: String(r.group ?? '').trim()}));
        if (!pts.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des points : X, Y (et une taille pour des bulles).'), {anchor: 'middle', size: fs, fill: '#888'})};
        const tx = ticks(Math.min(...pts.map(p => p.x)), Math.max(...pts.map(p => p.x)), 6), ty = ticks(Math.min(...pts.map(p => p.y)), Math.max(...pts.map(p => p.y)), 5);
        const left = Math.max(...ty.ticks.map(v => textW(fmt(v), fs * .85))) + 12, H = clamp(num(o.height) || W * .5, 120, 1600), plotW = W - left - 10;
        const X = v => left + (v - tx.lo) / (tx.hi - tx.lo || 1) * plotW, Y = v => H - (v - ty.lo) / (ty.hi - ty.lo || 1) * H;
        const smax = Math.max(1e-9, ...pts.map(p => p.s)), rmax = clamp(num(o.maxBubble) || fs * 2.4, 4, 120);
        let svg = '';
        tx.ticks.forEach(v => { svg += `<line x1="${r2(X(v))}" y1="0" x2="${r2(X(v))}" y2="${H}" stroke="currentColor" stroke-opacity=".1"/>` + T(X(v), H + fs, fmt(v), {size: fs * .85, anchor: 'middle'}); });
        ty.ticks.forEach(v => { svg += `<line x1="${left}" y1="${r2(Y(v))}" x2="${r2(left + plotW)}" y2="${r2(Y(v))}" stroke="currentColor" stroke-opacity=".1"/>` + T(left - 6, Y(v), fmt(v), {size: fs * .85, anchor: 'end'}); });
        const p3 = P3(spec); // ⚙️ o.p3.shapes : la forme des points selon le groupe (p3.point, p3.shapeKey)
        [...pts].sort((a, b) => b.s - a.s).forEach(p => { const r = p.s ? Math.max(3, Math.sqrt(p.s / smax) * rmax) : 5, tip3 = `<title>${esc(p.label)}${p.g ? ' (' + esc(p.g) + ')' : ''} — X ${fmt(p.x)}, Y ${fmt(p.y)}${p.s ? `, taille ${fmt(p.s)}` : ''}</title>`, sh = p3 ? p3.point(spec, p, X(p.x), Y(p.y), r, tip3, pts) : null; svg += sh || `<circle cx="${r2(X(p.x))}" cy="${r2(Y(p.y))}" r="${r2(r)}" fill="${p.color}" fill-opacity=".7" stroke="${p.color}"><title>${esc(p.label)} — X ${fmt(p.x)}, Y ${fmt(p.y)}${p.s ? `, taille ${fmt(p.s)}` : ''}</title></circle>`;
            if (o.values !== false && p.label) svg += T(X(p.x) + r + 3, Y(p.y), p.label, {size: fs * .85}); });
        if (p3) svg += p3.shapeKey(spec, pts, {x: left, w: plotW, fs});
        if (o.xLabel) svg += T(left + plotW / 2, H + fs * 2.4, o.xLabel, {size: fs * .9, anchor: 'middle', weight: 600});
        if (o.yLabel) svg += T(10, H / 2, o.yLabel, {size: fs * .9, anchor: 'middle', weight: 600, rotate: -90});
        return {h: H + fs * (o.xLabel ? 3.2 : 2), svg};
    }
    /* ═════════ 🔀 Flux (Sankey) ═════════ */
    function sankey(spec, W, fs) {
        const o = spec.o || {}, links = rows(spec).map(r => ({s: String(r.from || '').trim(), t: String(r.to || '').trim(), v: Math.max(0, num(r.value)), color: r.color})).filter(l => l.s && l.t && l.v > 0 && l.s !== l.t).slice(0, 400);
        if (!links.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des flux : de, vers, combien.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const names = [...new Set(links.flatMap(l => [l.s, l.t]))], N = new Map(names.map((n, i) => [n, {name: n, i, col: 0, inV: 0, outV: 0, color: pick(spec, i)}]));
        links.forEach(l => { N.get(l.s).outV += l.v; N.get(l.t).inV += l.v; });
        for (let pass = 0; pass < names.length; pass++) { let moved = false; links.forEach(l => { const a = N.get(l.s), b = N.get(l.t); if (b.col < a.col + 1 && a.col + 1 < names.length) { b.col = a.col + 1; moved = true; } }); if (!moved) break; } // une boucle s'arrête d'elle-même
        const cols = Math.max(...[...N.values()].map(n => n.col)) + 1, H = clamp(num(o.height) || W * .55, 120, 2000), nodeW = clamp(fs * 1.1, 8, 24), gapY = fs * .9;
        const byCol = Array.from({length: cols}, (_, c) => [...N.values()].filter(n => n.col === c));
        const k = Math.min(...byCol.map(list => (H - gapY * (list.length - 1)) / (list.reduce((a, n) => a + Math.max(n.inV, n.outV), 0) || 1)));
        const labelRoom = Math.max(...names.map(n => textW(n, fs))) + 8, colX = c => cols === 1 ? 0 : c * (W - nodeW - labelRoom) / (cols - 1);
        byCol.forEach((list, c) => { let y = 0; list.forEach(n => { n.x = colX(c); n.y = y; n.h = Math.max(1, Math.max(n.inV, n.outV) * k); n.oy = 0; n.iy = 0; y += n.h + gapY; }); });
        let svg = '';
        links.forEach(l => { const a = N.get(l.s), b = N.get(l.t), w = l.v * k, y1 = a.y + a.oy + w / 2, y2 = b.y + b.iy + w / 2; a.oy += w; b.iy += w;
            const x1 = a.x + nodeW, x2 = b.x, mx = (x1 + x2) / 2;
            svg += `<path d="M${r2(x1)} ${r2(y1)}C${r2(mx)} ${r2(y1)} ${r2(mx)} ${r2(y2)} ${r2(x2)} ${r2(y2)}" fill="none" stroke="${color(l.color, a.color)}" stroke-opacity=".38" stroke-width="${r2(Math.max(1, w))}"><title>${esc(l.s)} → ${esc(l.t)} : ${fmt(l.v)}</title></path>`; });
        N.forEach(n => { svg += `<rect x="${r2(n.x)}" y="${r2(n.y)}" width="${nodeW}" height="${r2(n.h)}" fill="${n.color}"><title>${esc(n.name)} : ${fmt(Math.max(n.inV, n.outV))}</title></rect>`;
            const right = n.col < cols - 1 || cols === 1; svg += T(right ? n.x + nodeW + 5 : n.x - 5, n.y + n.h / 2, `${n.name}${o.values !== false ? ` (${fmt(Math.max(n.inV, n.outV))})` : ''}`, {size: fs * .9, anchor: right ? 'start' : 'end'}); });
        return {h: Math.max(...[...N.values()].map(n => n.y + n.h)), svg};
    }
    /* ═════════ 🧭 Organigramme / arbre ═════════ */
    function orgchart(spec, W, fs) {
        const o = spec.o || {}, list = rows(spec).map((r, i) => ({name: String(r.name || '').trim(), parent: String(r.parent || '').trim(), detail: String(r.detail || ''), color: pick(spec, o.oneColor ? 0 : i, r.color), kids: []})).filter(n => n.name);
        if (!list.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des cases : un nom et, pour chacune, sa case « au-dessus ».'), {anchor: 'middle', size: fs, fill: '#888'})};
        const by = new Map(); list.forEach(n => { if (!by.has(n.name)) by.set(n.name, n); });
        const roots = [];
        list.forEach(n => { const p = n.parent && n.parent !== n.name ? by.get(n.parent) : null; let a = p, safe = 0; while (a && a !== n && safe++ < 500) a = a.parent ? by.get(a.parent) : null; (p && a !== n ? p.kids : roots).push(n); });
        const horiz = o.direction === 'right', bw = clamp(num(o.boxWidth) || Math.max(...list.map(n => Math.max(textW(n.name, fs), textW(n.detail, fs * .85)))) + 18, 50, 320), bh = fs * (list.some(n => n.detail) ? 3.2 : 2.2);
        const gx = horiz ? bw + fs * 3 : bw + fs, gy = horiz ? bh + fs * .8 : bh + fs * 2.6;
        let leaf = 0; const seen = new Set();
        const place = (n, d) => { if (seen.has(n)) return; seen.add(n); n.d = d; if (!n.kids.length) { n.p = leaf++; return; } n.kids.forEach(k => place(k, d + 1)); n.p = (n.kids[0].p + n.kids[n.kids.length - 1].p) / 2; };
        roots.forEach(r => place(r, 0));
        const maxD = Math.max(...list.map(n => n.d || 0));
        const sx = horiz ? Math.min(1, W / ((maxD + 1) * gx)) : Math.min(1, W / (leaf * gx)), pos = n => horiz ? [n.d * gx * sx, n.p * gy] : [n.p * gx * sx + (W - leaf * gx * sx) / 2, n.d * gy];
        let svg = '';
        list.forEach(n => n.kids.forEach(k => { const [x1, y1] = pos(n), [x2, y2] = pos(k), w = bw * sx;
            svg += horiz ? `<path d="M${r2(x1 + w)} ${r2(y1 + bh / 2)}H${r2((x1 + w + x2) / 2)}V${r2(y2 + bh / 2)}H${r2(x2)}" fill="none" stroke="currentColor" stroke-opacity=".5"/>` : `<path d="M${r2(x1 + w / 2)} ${r2(y1 + bh)}V${r2((y1 + bh + y2) / 2)}H${r2(x2 + w / 2)}V${r2(y2)}" fill="none" stroke="currentColor" stroke-opacity=".5"/>`; }));
        list.forEach(n => { if (n.d === undefined) return; const [x, y] = pos(n), w = bw * sx, f = Math.min(fs, fs * sx * 1.1);
            svg += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(bh)}" rx="6" fill="${n.color}"/>` + T(x + w / 2, y + (n.detail ? bh * .36 : bh / 2), cut(n.name, w - 6, f), {size: f, anchor: 'middle', weight: 700, fill: contrast(n.color)});
            if (n.detail) svg += T(x + w / 2, y + bh * .7, cut(n.detail, w - 6, f * .85), {size: f * .85, anchor: 'middle', fill: contrast(n.color)}); });
        return {h: horiz ? leaf * gy : (maxD + 1) * gy - fs * 2.6 + 4, svg};
    }
    /* ═════════ ⭕ Venn ═════════ */
    function venn(spec, W, fs) {
        const o = spec.o || {}, sets = rows(spec, 'sets').map((s, i) => ({name: String(s.name || `Ensemble ${'ABC'[i]}`), color: pick(spec, i, s.color)})).slice(0, 3);
        if (sets.length < 2) return {h: 60, svg: T(W / 2, 30, 'Il faut 2 ou 3 ensembles.', {anchor: 'middle', size: fs, fill: '#888'})};
        const reg = {}; rows(spec).forEach(r => { reg[String(r.region || '').replace(/\s/g, '')] = String(r.value ?? ''); });
        const R = Math.min(W * (sets.length === 3 ? .24 : .3), Math.max(0, num(o.height)) / 3 || 220), cx = W / 2, three = sets.length === 3;
        const C = three ? [[cx - R * .55, R * 1.05], [cx + R * .55, R * 1.05], [cx, R * 1.95]] : [[cx - R * .6, R * 1.05], [cx + R * .6, R * 1.05]];
        let svg = sets.map((s, i) => `<circle cx="${r2(C[i][0])}" cy="${r2(C[i][1])}" r="${r2(R)}" fill="${s.color}" fill-opacity=".35" stroke="${s.color}" stroke-width="2"><title>${esc(s.name)}</title></circle>`).join('');
        sets.forEach((s, i) => { const dx = C[i][0] - cx, dy = three ? C[i][1] - R * 1.35 : 0, d = Math.hypot(dx, dy) || 1; svg += T(C[i][0] + dx / d * R * .9, (three ? C[i][1] + dy / d * R * .9 : R * .02) + (three ? 0 : 0), s.name, {size: fs * 1.05, anchor: 'middle', weight: 700, baseline: three ? 'middle' : 'hanging'}); });
        const at = three ? {A: [C[0][0] - R * .35, C[0][1] - R * .2], B: [C[1][0] + R * .35, C[1][1] - R * .2], C: [C[2][0], C[2][1] + R * .4], AB: [cx, C[0][1] - R * .35], AC: [cx - R * .5, R * 1.65], BC: [cx + R * .5, R * 1.65], ABC: [cx, R * 1.38]}
            : {A: [C[0][0] - R * .4, C[0][1]], B: [C[1][0] + R * .4, C[1][1]], AB: [cx, C[0][1]]};
        Object.entries(at).forEach(([k, [x, y]]) => { const v = reg[k] ?? reg[k.split('').join('∩')] ?? ''; if (v !== '') svg += T(x, y, v, {size: fs * 1.05, anchor: 'middle', weight: 600}); });
        return {h: three ? R * 3.05 : R * 2.15, svg, legend: []};
    }
    /* ═════════ ☁️ Nuage de mots ═════════ */
    function wordcloud(spec, W, fs) {
        const o = spec.o || {}, words = rows(spec).map((r, i) => ({w: String(r.word || '').trim(), v: Math.max(0, num(r.weight) || 1), color: pick(spec, i, r.color)})).filter(x => x.w).sort((a, b) => b.v - a.v).slice(0, 200);
        if (!words.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des mots (noms, prénoms, lieux…) et leur poids.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const H = clamp(num(o.height) || W * .5, 100, 1600), max = words[0].v, min = words[words.length - 1].v, placed = []; let svg = '';
        const big = clamp(num(o.maxFont) || W / 9, 12, 140), small = Math.max(9, big / 7);
        words.forEach((x, i) => {
            const size = small + (big - small) * (max > min ? Math.sqrt((x.v - min) / (max - min)) : 1), w = textW(x.w, size), h = size * 1.05;
            for (let t = 0; t < 3000; t += 1) { const a = t * .35, rad = 2.2 * a, px = W / 2 + rad * Math.cos(a) * (W / H) - w / 2, py = H / 2 + rad * Math.sin(a) - h / 2;
                if (px < 0 || py < 0 || px + w > W || py + h > H) { if (rad > Math.max(W, H)) break; continue; }
                if (placed.some(b => px < b.x + b.w && px + w > b.x && py < b.y + b.h && py + h > b.y)) continue;
                placed.push({x: px, y: py, w, h}); svg += `<g><title>${esc(x.w)} : ${fmt(x.v)}</title>${T(px + w / 2, py + h / 2, x.w, {size, anchor: 'middle', weight: i < 5 ? 700 : 500, fill: x.color})}</g>`; break; }
        });
        return {h: H, svg};
    }
    /* ═════════ ⏱️ Jauges ═════════ */
    function gauges(spec, W, fs) {
        const list = rows(spec).map((r, i) => ({label: String(r.label || ''), v: num(r.value), max: num(r.max) || 100, color: pick(spec, i, r.color)})).slice(0, 24);
        if (!list.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute une jauge : un nom, une valeur, un maximum.'), {anchor: 'middle', size: fs, fill: '#888'})};
        const per = clamp(Math.floor(W / Math.max(140, fs * 12)), 1, list.length), w = W / per, R = Math.min(w * .42, 140); let svg = '';
        list.forEach((g, i) => { const cx = w * (i % per) + w / 2, cy = Math.floor(i / per) * (R * 1.5 + fs * 2) + R + 4, f = clamp(g.v / g.max, 0, 1);
            const arc = (a0, a1, col, sw) => { const p = a => [cx + R * Math.cos(Math.PI + a * Math.PI), cy + R * Math.sin(Math.PI + a * Math.PI)], [x1, y1] = p(a0), [x2, y2] = p(a1); return `<path d="M${r2(x1)} ${r2(y1)}A${r2(R)} ${r2(R)} 0 0 1 ${r2(x2)} ${r2(y2)}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`; };
            svg += arc(0, 1, '#8884', R * .22) + (f > 0 ? arc(0, Math.max(.001, f), g.color, R * .22) : '') + T(cx, cy - R * .3, `${fmt(g.v)}`, {size: R * .34, anchor: 'middle', weight: 800}) + T(cx, cy - R * .02, `${fmt(f * 100, 0)} % de ${fmt(g.max)}`, {size: fs * .8, anchor: 'middle', fill: '#888'}) + T(cx, cy + fs * 1.4, cut(g.label, w - 8, fs), {size: fs, anchor: 'middle', weight: 600}); });
        return {h: Math.ceil(list.length / per) * (R * 1.5 + fs * 2) - R * .4 + fs * 1.4, svg};
    }
    /* ═════════ 👤 Pictogrammes ═════════ */
    function pictogram(spec, W, fs) {
        const o = spec.o || {}, list = rows(spec).map((r, i) => ({label: String(r.label || ''), v: Math.max(0, num(r.value)), icon: String(r.icon || '●').slice(0, 4), color: pick(spec, i, r.color)})).slice(0, 60);
        if (!list.length) return {h: 60, svg: T(W / 2, 30, i18n('Ajoute des lignes : un nom, un nombre, un symbole (👤, 👶, ⚓…).'), {anchor: 'middle', size: fs, fill: '#888'})};
        const unit = num(o.unit) > 0 ? num(o.unit) : 1, s = clamp(num(o.iconSize) || fs * 1.8, 8, 60), labW = Math.min(W * .32, Math.max(...list.map(x => textW(x.label, fs))) + 12);
        const perRow = Math.max(1, Math.floor((W - labW - 60) / s)); let y = 0, svg = '';
        list.forEach(x => { const n = Math.min(2000, x.v / unit), whole = Math.floor(n), part = n - whole, lines = Math.max(1, Math.ceil(Math.ceil(n) / perRow));
            svg += T(labW - 8, y + s / 2, cut(x.label, labW - 10, fs), {size: fs, anchor: 'end'});
            for (let k = 0; k < Math.ceil(n); k++) { const px = labW + (k % perRow) * s + s / 2, py = y + Math.floor(k / perRow) * s + s / 2, frac = k === whole ? part : 1;
                svg += frac < 1 ? `<clipPath id="pc${r2(px)}_${r2(py)}"><rect x="${r2(px - s / 2)}" y="${r2(py - s / 2)}" width="${r2(s * frac)}" height="${r2(s)}"/></clipPath><g clip-path="url(#pc${r2(px)}_${r2(py)})">${T(px, py, x.icon, {size: s * .85, anchor: 'middle', fill: x.color})}</g>` : T(px, py, x.icon, {size: s * .85, anchor: 'middle', fill: x.color}); }
            svg += T(labW + Math.min(Math.ceil(n), perRow) * s + 8, y + s / 2, fmt(x.v), {size: fs * .9, weight: 600});
            y += lines * s + fs * .5; });
        return {h: y, svg, legend: unit !== 1 ? [{label: `1 symbole = ${fmt(unit)}`, color: '#8880'}] : []};
    }

    /* ═════════ Les types : leurs tableaux de données et leurs réglages ═════════ */
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const SIDES = [['', 'auto'], ['gov', 'Majorité (banc du haut)'], ['opp', 'Opposition (banc du bas)'], ['cross', 'Non-inscrits (bout)'], ['speaker', 'Présidence']];
    const TABLE_GRID = {key: 'rows', label: 'Les chiffres', series: true, cols: [C('label', 'Catégorie'), C('color', 'Couleur', 'color')]};
    const ONE_SERIES = {key: 'rows', label: 'Les chiffres', series: 1, cols: [C('label', 'Catégorie'), C('color', 'Couleur', 'color')]};
    const O = {
        values: C('values', 'Afficher les valeurs', 'check', {def: true}),
        height: C('height', 'Hauteur du dessin', 'number', {unit: 'px', min: 80, max: 2000}),
        unit: C('unit', 'Unité (ex. : personnes, €)'),
        yLabel: C('yLabel', 'Nom de l’axe des valeurs'),
        hole: C('hole', 'Trou au centre', 'range', {unit: '%', min: 10, max: 90, def: 55}),
        centerText: C('centerText', 'Texte au centre (sinon le total)'),
        total: C('total', 'Total au centre', 'check', {def: true}),
    };
    // 📏 la courbe avec marge (lot B) : la fourchette basse / haute, ou ± écart
    const onBand = s => s.o?.band === 'cols' || s.o?.band === 'pm';
    const BAND_OPTS = [C('band', 'Fourchette (marge autour de la courbe)', 'select', {choices: [['', 'Aucune'], ['cols', 'Deux colonnes : basse et haute'], ['pm', 'Une colonne ± écart']]}),
        C('bandLo', 'Colonne basse (n°)', 'number', {min: 1, max: 24, def: 2, when: s => s.o?.band === 'cols'}), C('bandHi', 'Colonne haute (n°)', 'number', {min: 1, max: 24, def: 3, when: s => s.o?.band === 'cols'}),
        C('bandPm', 'Colonne de l’écart (n°)', 'number', {min: 1, max: 24, def: 2, when: s => s.o?.band === 'pm'}), C('bandOf', 'Autour de la colonne (n°)', 'number', {min: 1, max: 24, def: 1, when: s => s.o?.band === 'pm'}),
        C('bandOp', 'Opacité de la marge', 'range', {unit: '%', min: 5, max: 80, def: 22, when: onBand}), C('bandColor', 'Couleur de la marge', 'color', {when: onBand})];
    const KINDS = {
        parliament: {icon: '🏛️', label: 'Parlement, assemblée, conseil', group: 'Assemblées', render: parliament, legend: 'bottom',
            grids: [{key: 'rows', label: 'Les groupes (de gauche à droite)', cols: [C('name', 'Groupe / parti'), C('seats', 'Sièges', 'number'), C('color', 'Couleur', 'color'), C('side', 'Côté (Westminster)', 'select', {choices: SIDES, when: s => s.o?.layout === 'westminster'})]}],
            options: [C('layout', 'Disposition', 'select', {choices: [['hemicycle', 'Hémicycle (demi-cercle)'], ['arc', 'Arc élargi (angle au choix)'], ['horseshoe', 'Fer à cheval'], ['westminster', 'Westminster (bancs face à face)'], ['circle', 'Cercle complet'], ['classroom', 'Salle (rangées face à la tribune)']], def: 'hemicycle'}),
                C('angle', 'Angle de l’arc', 'range', {unit: '°', min: 90, max: 350, def: 220, when: s => s.o?.layout === 'arc'}), C('arm', 'Longueur des bancs droits', 'range', {unit: '%', min: 10, max: 300, def: 80, when: s => s.o?.layout === 'horseshoe'}),
                C('inner', 'Trou au centre', 'range', {unit: '%', min: 5, max: 90, def: 38, when: s => ['hemicycle', 'arc', 'horseshoe', 'circle', undefined].includes(s.o?.layout)}),
                C('rows', 'Nombre de rangées (0 = automatique)', 'number', {min: 0, max: 80, def: 0}), C('shape', 'Forme des sièges', 'select', {choices: [['circle', 'Ronds'], ['square', 'Carrés'], ['rounded', 'Carrés arrondis']], def: 'circle'}),
                C('gap', 'Espace entre les sièges', 'range', {unit: '%', min: 0, max: 60, def: 15}), C('outline', 'Contour des sièges', 'check'), C('sort', 'Ordre', 'select', {choices: [['', 'Comme dans le tableau'], ['desc', 'Du plus grand au plus petit']]}),
                O.total, C('centerText', 'Texte au centre (sinon le nombre de sièges)'), C('centerSub', 'Petit texte sous le nombre'), C('majority', 'Majorité absolue', 'select', {choices: [['none', 'Ne pas montrer'], ['text', 'En texte'], ['line', 'En texte et ligne au milieu']], def: 'none'}),
                C('legendSeats', 'Sièges dans la légende', 'check', {def: true})],
            sample: () => ({o: {layout: 'hemicycle', title: 'Assemblée', majority: 'text'}, rows: [['Gauche radicale', 22, '#dd0000'], ['Socialistes', 66, '#ff8080'], ['Écologistes', 23, '#00c000'], ['Centre gauche', 18, '#dda0dd'], ['Centre', 30, '#ffeb00'], ['Libéraux', 16, '#0000c0'], ['Majorité', 98, '#00ffff'], ['Droite', 62, '#0066cc'], ['Droite nationale', 11, '#0d378a'], ['Non-inscrits', 2, '#eeeeee']].map(([name, seats, color]) => ({name, seats, color}))})},
        timeline: {icon: '🎸', label: 'Frise des membres (groupe de musique, association…)', group: 'Frises', render: memberTimeline, legend: 'bottom',
            grids: [{key: 'rows', label: 'Les membres (une ligne par période ; même nom = même ligne)', cols: [C('name', 'Nom'), C('roles', 'Rôles (séparés par des virgules)'), C('start', 'Début', 'text', {ph: '1987 ou 03/1987'}), C('end', 'Fin (vide = aujourd’hui)'), C('note', 'Note')]},
                {key: 'roles', label: 'Les rôles et leur couleur', cols: [C('role', 'Rôle'), C('color', 'Couleur', 'color')]},
                {key: 'events', label: 'Les traits verticaux (albums, tournées, événements)', cols: [C('date', 'Date'), C('label', 'Nom'), C('kind', 'Sorte', 'select', {choices: [['album', 'Album studio (noir)'], ['live', 'Album live (gris)'], ['single', 'Single (gris clair)'], ['tour', 'Tournée (rouge, pointillés)'], ['autre', 'Autre (bleu, pointillés)']]}), C('color', 'Couleur', 'color')]}],
            options: [C('from', 'Début de la frise (vide = auto)'), C('to', 'Fin de la frise (vide = auto)'), C('step', 'Un repère tous les … ans (vide = auto)', 'number'), C('barHeight', 'Épaisseur des barres', 'range', {min: 6, max: 60, def: 18}), C('rowGap', 'Espace entre les lignes', 'range', {min: 0, max: 40, def: 6}),
                C('order', 'Ordre des lignes', 'select', {choices: [['', 'Comme dans le tableau'], ['start', 'Par date d’arrivée']]}), C('eventLabels', 'Écrire le nom des traits verticaux', 'check'), C('defaultRole', 'Rôle par défaut (si vide)')],
            sample: () => ({o: {title: i18n('Les Cousins — membres')}, rows: [{name: 'Paul', roles: 'Chant, Guitare rythmique', start: '1978', end: ''}, {name: 'Marc', roles: 'Guitare solo', start: '1978', end: '1986'}, {name: 'Marc', roles: 'Guitare solo, Chœurs', start: '1994', end: ''}, {name: 'Léa', roles: 'Basse', start: '1980', end: '2001'}, {name: 'Hugo', roles: 'Basse', start: '2001', end: ''}, {name: 'Jean', roles: 'Batterie', start: '1978', end: '1990'}, {name: 'Sam', roles: 'Batterie', start: '1990', end: ''}],
                roles: [{role: 'Chant', color: '#e15759'}, {role: 'Guitare rythmique', color: '#59a14f'}, {role: 'Guitare solo', color: '#76b7b2'}, {role: 'Chœurs', color: '#f2c94c'}, {role: 'Basse', color: '#4e79a7'}, {role: 'Batterie', color: '#b07aa1'}],
                events: [{date: '1981', label: 'Premier album', kind: 'album'}, {date: '1984', label: 'Deuxième', kind: 'album'}, {date: '1988', label: 'Live à l’Olympia', kind: 'live'}, {date: '1996', label: 'Retour', kind: 'album'}, {date: '2005', label: 'Tournée', kind: 'tour'}, {date: '2012', label: 'Dernier album', kind: 'album'}]})},
        chrono: {icon: '📅', label: 'Frise chronologique (dates clés)', group: 'Frises', render: chrono, noLegend: true,
            grids: [{key: 'rows', label: 'Les événements', cols: [C('date', 'Date'), C('label', 'Ce qui s’est passé'), C('color', 'Couleur', 'color')]}],
            options: [C('side', 'Textes', 'select', {choices: [['', 'En alternance dessus / dessous'], ['above', 'Tous au-dessus'], ['below', 'Tous en dessous']]}), C('lanes', 'Étages au plus (pour éviter les chevauchements)', 'range', {min: 1, max: 8, def: 3})],
            sample: () => ({o: {title: i18n('La famille Martin')}, rows: [{date: '1792', label: 'Naissance de Jean'}, {date: '1815', label: 'Mariage à Rennes'}, {date: '1832', label: 'Départ pour Nantes'}, {date: '1848', label: 'Achat de la ferme'}, {date: '1870', label: 'Guerre'}, {date: '1889', label: 'Décès de Jean'}]})},
        columns: {icon: '📊', label: 'Colonnes', group: 'Chiffres', render: (s, W, fs) => cartesian(s, W, fs, 'columns'), grids: [TABLE_GRID], options: [O.values, O.height, O.unit, O.yLabel, C('min', 'Axe : minimum'), C('max', 'Axe : maximum')], sample: () => sampleTable(true)},
        bars: {icon: '📶', label: 'Barres horizontales', group: 'Chiffres', render: (s, W, fs) => cartesian(s, W, fs, 'bars'), grids: [TABLE_GRID], options: [O.values, O.unit, O.yLabel], sample: () => sampleTable(false)},
        stacked: {icon: '🧱', label: 'Colonnes empilées', group: 'Chiffres', render: (s, W, fs) => cartesian(s, W, fs, 'stacked'), grids: [TABLE_GRID], options: [O.values, O.height, O.unit, O.yLabel], sample: () => sampleTable(true)},
        stacked100: {icon: '💯', label: 'Colonnes empilées à 100 %', group: 'Chiffres', render: (s, W, fs) => cartesian(s, W, fs, 'stacked100'), grids: [TABLE_GRID], options: [O.values, O.height], sample: () => sampleTable(true)},
        line: {icon: '📈', label: 'Courbe', group: 'Chiffres', render: (s, W, fs) => cartesian(s, W, fs, 'line'), grids: [TABLE_GRID], options: [O.values, O.height, O.unit, O.yLabel, C('min', 'Axe : minimum'), C('max', 'Axe : maximum'), ...BAND_OPTS], sample: () => sampleTable(true)},
        area: {icon: '⛰️', label: 'Aire (courbe remplie)', group: 'Chiffres', render: (s, W, fs) => cartesian(s, W, fs, 'area'), grids: [TABLE_GRID], options: [O.values, O.height, O.unit, O.yLabel], sample: () => sampleTable(true)},
        pie: {icon: '🥧', label: 'Camembert', group: 'Parts', render: (s, W, fs) => pie(s, W, fs, 'pie'), grids: [ONE_SERIES], legend: 'right', options: [O.values, C('pieLabel', 'Sur les parts', 'select', {choices: [['', 'Pourcentage'], ['value', 'Valeur']]}), O.height], sample: () => sampleParts()},
        donut: {icon: '🍩', label: 'Anneau', group: 'Parts', render: (s, W, fs) => pie(s, W, fs, 'donut'), grids: [ONE_SERIES], legend: 'right', options: [O.values, O.hole, O.total, O.centerText, O.height], sample: () => sampleParts()},
        halfdonut: {icon: '🌗', label: 'Demi-anneau', group: 'Parts', render: (s, W, fs) => pie(s, W, fs, 'halfdonut'), grids: [ONE_SERIES], options: [O.values, O.hole, O.total, O.centerText, O.height], sample: () => sampleParts()},
        waffle: {icon: '🧇', label: 'Mosaïque (100 carrés)', group: 'Parts', render: waffle, grids: [ONE_SERIES], options: [C('cols', 'Carrés par ligne', 'range', {min: 2, max: 50, def: 10}), C('cellRows', 'Nombre de lignes', 'range', {min: 1, max: 50, def: 10})], sample: () => sampleParts()},
        treemap: {icon: '🟪', label: 'Carte proportionnelle (rectangles)', group: 'Parts', render: treemap, noLegend: true, grids: [ONE_SERIES], options: [O.height], sample: () => ({o: {title: i18n('Lieux de naissance')}, series: [{name: 'Naissances'}], rows: [['Rennes', 42], ['Nantes', 25], ['Vitré', 14], ['Fougères', 9], ['Redon', 7], ['Saint-Malo', 5], ['Paris', 3]].map(([label, s0]) => ({label, s0}))})},
        funnel: {icon: '🔻', label: 'Entonnoir', group: 'Parts', render: funnel, noLegend: true, grids: [ONE_SERIES], options: [], sample: () => ({o: {title: i18n('Où en sont mes recherches')}, series: [{name: 'Personnes'}], rows: [['Personnes trouvées', 820], ['Avec une date de naissance', 610], ['Avec un acte', 402], ['Acte vérifié', 255], ['Sourcées', 140]].map(([label, s0]) => ({label, s0}))})},
        radar: {icon: '🕸️', label: 'Radar (toile)', group: 'Chiffres', render: radar, grids: [TABLE_GRID], options: [C('max', 'Maximum de l’échelle (vide = auto)'), O.height], sample: () => ({o: {title: i18n('Complétude par branche')}, series: [{name: 'Paternelle'}, {name: 'Maternelle'}], rows: [['Naissances', 90, 70], ['Mariages', 80, 85], ['Décès', 60, 75], ['Recensements', 40, 55], ['Militaire', 30, 20], ['Photos', 50, 35]].map(([label, s0, s1]) => ({label, s0, s1}))})},
        pyramid: {icon: '🔺', label: 'Pyramide (des âges…)', group: 'Chiffres', render: pyramid, grids: [{...TABLE_GRID, series: 2}], options: [O.values, C('firstBottom', 'Première ligne en bas', 'check', {def: true})], sample: () => ({o: {title: i18n('Âge au décès')}, series: [{name: 'Hommes', color: '#4e79a7'}, {name: 'Femmes', color: '#e15759'}], rows: [['0-9', 31, 28], ['10-19', 6, 7], ['20-29', 9, 12], ['30-39', 10, 13], ['40-49', 11, 10], ['50-59', 13, 12], ['60-69', 15, 16], ['70-79', 12, 15], ['80+', 6, 9]].map(([label, s0, s1]) => ({label, s0, s1}))})},
        heatmap: {icon: '🟧', label: 'Carte de chaleur (tableau coloré)', group: 'Chiffres', render: heatmap, noLegend: true, grids: [TABLE_GRID], options: [O.values, C('lowColor', 'Couleur des petites valeurs', 'color', {def: '#eef3ff'}), C('highColor', 'Couleur des grandes valeurs', 'color', {def: '#1e4fd8'})],
            sample: () => ({o: {title: i18n('Naissances par mois et par siècle')}, series: ['XVIIe', 'XVIIIe', 'XIXe'].map(name => ({name})), rows: ['Janv.', 'Févr.', 'Mars', 'Avril', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'].map(m => i18n(m)).map((label, i) => ({label, s0: 3 + (i * 7) % 9, s1: 8 + (i * 5) % 11, s2: 12 + (i * 3) % 10}))})},
        scatter: {icon: '🫧', label: 'Nuage de points / bulles', group: 'Chiffres', render: scatter, noLegend: true, grids: [{key: 'rows', label: 'Les points', cols: [C('label', 'Nom'), C('x', 'X', 'number'), C('y', 'Y', 'number'), C('size', 'Taille (bulles)', 'number'), C('color', 'Couleur', 'color'), C('group', 'Groupe (forme des points)')]}],
            options: [O.values, O.height, C('xLabel', 'Nom de l’axe X'), C('yLabel', 'Nom de l’axe Y'), C('maxBubble', 'Taille de la plus grosse bulle', 'range', {min: 4, max: 120, def: 30}), C('oneColor', 'Une seule couleur', 'check')],
            sample: () => ({o: {title: i18n('Âge au mariage et nombre d’enfants'), xLabel: 'Âge au mariage', yLabel: 'Enfants'}, rows: [['Jean', 24, 8, 3], ['Marie', 19, 11, 2], ['Pierre', 31, 4, 1], ['Anne', 22, 9, 4], ['Louis', 27, 6, 2], ['Rose', 35, 2, 1]].map(([label, x, y, size]) => ({label, x, y, size}))})},
        sankey: {icon: '🔀', label: 'Flux (Sankey) : migrations, métiers…', group: 'Liens', render: sankey, noLegend: true, grids: [{key: 'rows', label: 'Les flux', cols: [C('from', 'De'), C('to', 'Vers'), C('value', 'Combien', 'number'), C('color', 'Couleur', 'color')]}], options: [O.values, O.height],
            sample: () => ({o: {title: i18n('D’où venaient les conjoints')}, rows: [['Bretagne', 'Rennes', 30], ['Bretagne', 'Nantes', 12], ['Normandie', 'Rennes', 8], ['Normandie', 'Paris', 10], ['Anjou', 'Nantes', 9], ['Rennes', 'Paris', 6]].map(([from, to, value]) => ({from, to, value}))})},
        orgchart: {icon: '🧭', label: 'Organigramme / arbre', group: 'Liens', render: orgchart, noLegend: true, grids: [{key: 'rows', label: 'Les cases', cols: [C('name', 'Nom (unique)'), C('parent', 'Au-dessus (nom de la case)'), C('detail', 'Détail'), C('color', 'Couleur', 'color')]}],
            options: [C('direction', 'Sens', 'select', {choices: [['', 'De haut en bas'], ['right', 'De gauche à droite']]}), C('boxWidth', 'Largeur des cases (vide = auto)', 'number'), C('oneColor', 'Une seule couleur', 'check')],
            sample: () => ({o: {title: i18n('Association des Amis du village'), oneColor: true}, rows: [['Présidente', '', 'Marie Durand'], ['Trésorier', 'Présidente', 'Paul Martin'], ['Secrétaire', 'Présidente', 'Anne Petit'], ['Archives', 'Secrétaire', '3 bénévoles'], ['Fêtes', 'Trésorier', '5 bénévoles']].map(([name, parent, detail]) => ({name, parent, detail}))})},
        venn: {icon: '⭕', label: 'Diagramme de Venn (2 ou 3 ensembles)', group: 'Liens', render: venn, noLegend: true,
            grids: [{key: 'sets', label: 'Les ensembles (2 ou 3)', max: 3, cols: [C('name', 'Nom'), C('color', 'Couleur', 'color')]}, {key: 'rows', label: 'Ce qu’on écrit dans chaque zone', fixed: ['A', 'B', 'C', 'AB', 'AC', 'BC', 'ABC'], cols: [C('region', 'Zone', 'readonly'), C('value', 'Texte ou nombre')]}],
            options: [O.height], sample: () => ({o: {title: i18n('Mes sources')}, sets: [{name: 'État civil'}, {name: 'Registres paroissiaux'}, {name: 'Notaires'}], rows: [['A', '120'], ['B', '85'], ['C', '30'], ['AB', '40'], ['AC', '12'], ['BC', '9'], ['ABC', '5']].map(([region, value]) => ({region, value}))})},
        wordcloud: {icon: '☁️', label: 'Nuage de mots', group: 'Liens', render: wordcloud, noLegend: true, grids: [{key: 'rows', label: 'Les mots', cols: [C('word', 'Mot'), C('weight', 'Poids', 'number'), C('color', 'Couleur', 'color')]}], options: [O.height, C('maxFont', 'Taille du plus gros mot', 'range', {min: 12, max: 140, def: 80})],
            sample: () => ({o: {title: i18n('Les noms de famille')}, rows: [['Martin', 40], ['Durand', 28], ['Petit', 22], ['Lefèvre', 18], ['Moreau', 15], ['Garnier', 12], ['Roux', 10], ['Fournier', 9], ['Girard', 8], ['Bonnet', 7], ['Lambert', 6], ['Fontaine', 5], ['Chevalier', 5], ['Robin', 4], ['Masson', 3]].map(([word, weight]) => ({word, weight}))})},
        gauge: {icon: '⏱️', label: 'Jauges (objectifs)', group: 'Parts', render: gauges, noLegend: true, grids: [{key: 'rows', label: 'Les jauges', cols: [C('label', 'Nom'), C('value', 'Valeur', 'number'), C('max', 'Maximum', 'number'), C('color', 'Couleur', 'color')]}], options: [],
            sample: () => ({o: {title: i18n('Mes objectifs')}, rows: [['Ancêtres trouvés (8 générations)', 180, 255], ['Actes numérisés', 320, 500], ['Photos légendées', 90, 120]].map(([label, value, max]) => ({label, value, max}))})},
        pictogram: {icon: '👤', label: 'Pictogrammes (symboles répétés)', group: 'Parts', render: pictogram, grids: [{key: 'rows', label: 'Les lignes', cols: [C('label', 'Nom'), C('value', 'Nombre', 'number'), C('icon', 'Symbole (👤 👶 ⚓ ✝…)'), C('color', 'Couleur', 'color')]}],
            options: [C('unit', 'Un symbole vaut', 'number', {def: 1}), C('iconSize', 'Taille des symboles', 'range', {min: 8, max: 60, def: 22})],
            sample: () => ({o: {title: i18n('Enfants par couple')}, rows: [['Jean et Marie', 11, '👶'], ['Pierre et Anne', 7, '👶'], ['Louis et Rose', 3, '👶']].map(([label, value, icon]) => ({label, value, icon}))})},
    };
    function sampleTable(time) {
        return time ? {o: {title: 'Baptêmes et sépultures'}, series: [{name: 'Baptêmes'}, {name: 'Sépultures'}], rows: [['1700', 32, 25], ['1710', 28, 41], ['1720', 35, 22], ['1730', 38, 27], ['1740', 30, 36], ['1750', 41, 24]].map(([label, s0, s1]) => ({label, s0, s1}))}
            : {o: {title: 'Métiers les plus fréquents'}, series: [{name: 'Personnes'}], rows: [['Laboureur', 64], ['Journalier', 41], ['Tisserand', 22], ['Meunier', 9], ['Charpentier', 7], ['Marchand', 6]].map(([label, s0]) => ({label, s0}))};
    }
    const sampleParts = () => ({o: {title: 'Femmes et hommes'}, series: [{name: 'Personnes'}], rows: [['Femmes', 512, '#e15759'], ['Hommes', 498, '#4e79a7'], ['Inconnu', 23, '#bab0ac']].map(([label, s0, color]) => ({label, s0, color}))});
    // réglages communs à tous
    const COMMON = [C('title', 'Titre'), C('subtitle', 'Sous-titre'), C('source', 'Source / note en bas'), C('titleAlign', 'Alignement du titre', 'select', {choices: [['', 'Centré'], ['left', 'À gauche'], ['right', 'À droite']]}),
        C('legend', SENS('Légende', 'legend'), 'select', {choices: [['', 'Selon le type'], ['bottom', 'En bas'], ['top', 'En haut'], ['right', 'À droite'], ['none', 'Aucune']]}), C('palette', 'Couleurs par défaut', 'select', {choices: [['', 'Vives'], ['pastel', 'Pastel'], ['terre', 'Terre'], ['mer', 'Mer'], ['sepia', 'Sépia (ancien)'], ['gris', 'Gris']]}),
        C('width', 'Largeur de l’image', 'number', {unit: 'px', min: 300, max: 4000, def: 900}), C('scale', 'Taille des textes', 'range', {min: .6, max: 2.5, step: .1, def: 1}),
        C('bg', 'Fond', 'select', {choices: [['', 'Blanc'], ['transparent', 'Transparent'], ['custom', 'Couleur…']]}), C('bgColor', 'Couleur du fond', 'color', {def: '#fdf8ee', when: s => s.o?.bg === 'custom'}), C('fg', 'Couleur des textes', 'color', {def: '#1d1d1f'})];

    // 🎨 Refaire le dessin (app-refaire-core.js) : les retouches gardées dans le diagramme (o.rd) sont posées sur le dessin nu, avant les finitions (format, matières, calques…).
    // marked(dessiner) : l'écran de retouche demande aussi la liste des morceaux et le dessin d'origine ; un dessin dans un dessin (petits multiples) ne repasse pas les mêmes retouches (rdOn)
    let want = null; const rdOn = [];
    const seenRd = rd => rdOn.some(x => x === rd || JSON.stringify(x) === JSON.stringify(rd));
    function marked(draw, {bare = false} = {}) { const w = want = {pieces: [], raw: '', W: 0, bare}; // bare : le dessin d'avant les retouches (« Voir avant »)
        try { const out = draw(); return {...w, out}; } finally { if (want === w) want = null; } }
    function svg(spec, width) {
        let kind = KINDS[spec?.kind] || KINDS.columns, s = {...spec, o: {...(spec?.o || {})}};
        const W = clamp(num(width || s.o.width) || 900, 200, 4000);
        if (Array.isArray(kind.options)) kind.options.forEach(x => { if (x.type === 'select' && typeof s.o[x.k] === 'string' && s.o[x.k] in Object.prototype) delete s.o[x.k]; }); // « constructor » dans un fichier abîmé n'est pas un choix : celui de départ
        // ⚙️ Personnaliser (heritage-diagram-perso.js) : le style par défaut, les petits multiples → prepare(spec, sorte, largeur) = {spec, kind} ou rien
        const R0 = ext.diagramRender; if (typeof R0?.prepare === 'function') { try { const p = R0.prepare(s, kind, W); if (p) { s = p.spec || s; kind = p.kind || kind; } } catch (e) { console.error(e); } }
        // finish(svg, spec) : le format 16:9, A4, carré (heritage-diagram-donnees.js)
        // les caractères de contrôle d'un texte collé (PDF, Word) sont interdits dans un fichier SVG : retirés du dessin ; et la moitié d'un émoji coupé par un texte raccourci (l'image et la mise en page la refusent)
        const w = want, RC = ext.refaireCore, rd = RC && s.o.rd && !seenRd(s.o.rd) ? s.o.rd : null; want = null; if (rd) rdOn.push(rd); if (rd || w) s.o.__rd = 1;
        try {
            let out = compose(s, kind, W); if (w) { w.raw = out; w.W = W; }
            if (rd || (w && RC)) out = RC.apply(out, w?.bare ? null : rd, {W, pieces: w ? w.pieces : null, noms: kind.pieces || {}});
            return String(typeof R0?.finish === 'function' ? R0.finish(out, s) : out).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|[\ud800-\udbff](?![\udc00-\udfff])/g, '').replace(/([\ud800-\udbff])?[\udc00-\udfff]/g, (m, a) => (a ? m : ''));
        } catch (e) { console.error(e); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} 60" width="${W}" height="60"><text x="10" y="35" font-size="14" fill="#c00">Dessin impossible : ${esc(e.message)}</text></svg>`; } finally { if (rd) rdOn.pop(); }
    }
    /** 🛰 le dessin remplit-il toute l'image, jusqu'au bord (vu d'en haut) ? sa forme, c'est lui qui la prend : ni marge ajoutée (format), ni bord blanc (imprimeur) */
    function isBleed(spec) { return KINDS[spec?.kind]?.bleed === true || ext.diagramTard?.lookDef?.(spec)?.bleed === true; }
    ext.diagramRender = {svg, marked, isBleed, KINDS, COMMON, PALETTES, when, num, ticks, logTicks, apportion, arcSeats, horseshoeSeats, squarify, color, textW, FONT, TX_KEYS, TX_POS, footOf};
})();
