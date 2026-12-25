/* LCNDA — 📊 Diagrammes : « ⚙️ Personnaliser ++ », dix réglages de plus, pour tous les diagrammes (sections ajoutées par ext.diagramPersoExtra).
 *  Tout est gardé DANS le diagramme (spec.o.p2 ; l'historique : spec.o.p2h), repris par les styles enregistrés (heritage-diagram-perso.js :
 *  STYLE_KEYS contient « p2 », nettoyé par clean ci-dessous) et dessiné par le rendu commun : aperçu, export SVG / PNG / PDF, impression.
 *   🌈 Dégradés : aucun / vertical / horizontal, deux couleurs (UI.colorField) ou, sans couleurs, de la couleur de chaque barre vers plus clair.
 *   📊 Barres et parts : forme des barres (p2.shape : rondes, biseautées, flèches, fines à pastille, petites images répétées — dessinées par
 *      ext.barShapes, heritage-diagram-course.js ; p2.shapeImg : l'image répétée), barres en petits pictogrammes (1 pictogramme = N ; personne, rond, carré, étoile, maison, cœur, dessinés en SVG),
 *      espace entre les groupes et entre les barres d'un groupe, espace entre les parts d'un camembert.
 *   🎯 Valeurs : couleur selon une règle (au-dessus / en dessous de la moyenne ou d'une valeur), le plus grand, le plus petit et la dernière
 *      valeur marqués tout seuls (étiquette et point), étiquettes qui ne se chevauchent jamais (décalées, avec un petit trait de rappel).
 *   🔠 Deux polices : celle du titre et celle du texte (la fenêtre commune des polices, app-fonts.js).
 *   📐 Axes : années écrites en décennies ou en siècles, étiquettes du bas penchées (0 / 45 / 90°), axe coupé, quadrillage en pointillés,
 *      de couleur, seulement horizontal ou vertical.
 *   🖼 Couleurs prises d'une image : une photo ou un document de l'app, ou un fichier → palette (k-moyennes, calculée sur cet ordinateur).
 *   🕘 Versions : les 10 derniers états des réglages, avec leur heure ; « ↶ Revenir à cette version ».
 * Branchement : ext.diagramRender.p2 = {geom, stats, fill, bar, labels, font} (lu par heritage-diagrams-render.js : colonnes, barres,
 * empilés, courbe, aire, camembert, anneau) et R.finish (dégradés, quadrillage, années) ; sans spec.o.p2, le dessin ne change pas.
 * Textes : assets/i18n/src/diagrammes-perso-plus2.tsv. Test : tests/test-diagram-perso-plus2.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const I = () => root.LCNDA_I18N;
    const i18n = (s, v) => (I() ? I().t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const R = () => ext.diagramRender;
    const A = () => root.LCNDA_APP;
    const UI = () => root.LCNDA_UI;
    const hasDom = typeof document !== 'undefined' && !!document.createElement && typeof document.querySelectorAll === 'function';
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const num = v => { if (typeof v === 'number') return Number.isFinite(v) ? v : NaN; const t = String(v ?? '').replace(/[\s  ]/g, '').replace(',', '.'); return t === '' ? NaN : Number(t); };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round(v * 100) / 100;
    const hexOk = c => /^#[0-9a-f]{6}$/i.test(String(c || ''));
    const kiosk = () => hasDom && !!(document.body?.classList?.contains('is-kiosk') || document.documentElement?.classList?.contains('base-readonly'));
    const p2Of = o => (o?.p2 && typeof o.p2 === 'object' && !Array.isArray(o.p2) ? o.p2 : {});
    const lang = () => I()?.getLang?.() || 'fr';
    const locale = () => { try { return I()?.intlLocale?.(lang()) || 'fr-FR'; } catch (_) { return 'fr-FR'; } };
    const fmtV = v => Number(v || 0).toLocaleString('fr-FR', {maximumFractionDigits: 2});
    const textW = (s, fs) => (R()?.textW ? R().textW(s, fs) : String(s ?? '').length * fs * .55);
    let seq = 0;

    const CART = new Set(['columns', 'bars', 'stacked', 'stacked100', 'line', 'area']);
    const BARK = new Set(['columns', 'bars', 'stacked', 'stacked100']);
    const RACE = new Set(['barrace', 'coursecols']), raceOn = s => RACE.has(String(s?.kind || '')) && !!ext.courseDraw?.on?.(s); // 🎢 les courses (heritage-diagram-course.js)
    const PIEK = new Set(['pie', 'donut', 'halfdonut']);
    const VERT = new Set(['columns', 'stacked', 'stacked100', 'line', 'area']);

    /* ═════════ Les pictogrammes (dessinés dans un carré de 24) ═════════ */
    const ICONS = {
        person: ['Personne', 'M12 2a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9zM3.5 23c0-5.2 3.8-10 8.5-10s8.5 4.8 8.5 10z'],
        circle: ['Rond', 'M12 2a10 10 0 1 1 0 20a10 10 0 1 1 0-20z'],
        square: ['Carré', 'M3 3h18v18H3z'],
        star: ['Étoile', 'M12 1.5l3.1 6.9 7.4.7-5.6 5 1.6 7.4L12 17.7l-6.5 3.8 1.6-7.4-5.6-5 7.4-.7z'],
        house: ['Maison', 'M12 2.5l10 9h-3v10h-5v-6.5h-4v6.5H5v-10H2z'],
        heart: ['Cœur', 'M12 21.5l-1.6-1.4C4.8 15.1 1.5 12.1 1.5 8.4 1.5 5.4 3.9 3 6.9 3c1.8 0 3.6.9 5.1 2.4C13.5 3.9 15.3 3 17.1 3c3 0 5.4 2.4 5.4 5.4 0 3.7-3.3 6.7-8.9 11.7z'],
    };
    const iconSvg = (k, size = 18, fill = 'currentColor') => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true"><path d="${(ICONS[k] || ICONS.person)[1]}" fill="${fill}"/></svg>`;

    /* ═════════ Nettoyage : rien qui puisse sortir d'un attribut, des valeurs bornées ═════════ */
    const fontKey = v => String(v ?? '').replace(/[^\p{L}\p{N} _:.\-]/gu, '').trim().slice(0, 80);
    function clean(v) {
        const p = v && typeof v === 'object' && !Array.isArray(v) ? v : {}, out = {};
        const g = p.grad; if (g && typeof g === 'object' && ['v', 'h'].includes(g.dir)) { out.grad = {dir: g.dir}; if (hexOk(g.c1)) out.grad.c1 = g.c1.toLowerCase(); if (hexOk(g.c2)) out.grad.c2 = g.c2.toLowerCase(); }
        const pc = p.picto; if (pc && typeof pc === 'object' && pc.on) { out.picto = {on: true, icon: ICONS[pc.icon] ? pc.icon : 'person'}; if (num(pc.per) > 0) out.picto.per = clamp(num(pc.per), .001, 1e9); }
        [['gap', 0, 90], ['inner', 0, 90], ['pgap', 0, 12], ['imgK', 2, 12]].forEach(([k, a, b]) => { if (p[k] !== '' && p[k] !== null && Number.isFinite(num(p[k]))) out[k] = clamp(num(p[k]), a, b); });
        if (['round', 'bevel', 'arrow', 'thin', 'images'].includes(p.shape)) { out.shape = p.shape; const im = ext.barShapes?.okImg?.(p.shapeImg); if (p.shape === 'images' && im) out.shapeImg = im; }
        const ru = p.rule; if (ru && typeof ru === 'object' && ru.on) { out.rule = {on: true, ref: ru.ref === 'value' ? 'value' : 'mean'}; if (Number.isFinite(num(ru.v))) out.rule.v = num(ru.v); if (hexOk(ru.hi)) out.rule.hi = ru.hi.toLowerCase(); if (hexOk(ru.lo)) out.rule.lo = ru.lo.toLowerCase(); }
        const mk = p.mark; if (mk && typeof mk === 'object') { const m = {}; ['max', 'min', 'last'].forEach(k => { if (mk[k]) m[k] = true; }); if (Object.keys(m).length) out.mark = m; }
        if (p.noOverlap) out.noOverlap = true;
        ['fontT', 'fontB'].forEach(k => { const f = fontKey(p[k]); if (f) out[k] = f; });
        const ax = p.ax; if (ax && typeof ax === 'object') { const a = {};
            if (['decade', 'century'].includes(ax.dates)) a.dates = ax.dates;
            if (['0', '45', '90'].includes(String(ax.rot ?? ''))) a.rot = String(ax.rot);
            if (ax.brk) a.brk = true; if (ax.gdash) a.gdash = true; if (hexOk(ax.gcol)) a.gcol = ax.gcol.toLowerCase();
            if (['h', 'v'].includes(ax.gonly)) a.gonly = ax.gonly;
            if (Object.keys(a).length) out.ax = a; }
        return out;
    }

    /* ═════════ Les points d'entrée du dessin (heritage-diagrams-render.js) ═════════ */
    function geom(spec) {
        const p = p2Of(spec?.o), rot = String(p.ax?.rot ?? '');
        return {gap: (Number.isFinite(num(p.gap)) ? clamp(num(p.gap), 0, 90) : 22) / 100, inner: (Number.isFinite(num(p.inner)) ? clamp(num(p.inner), 0, 90) : 8) / 100,
            rot: ['0', '45', '90'].includes(rot) ? Number(rot) : null, brk: !!p.ax?.brk && !p.picto?.on, pgap: Number.isFinite(num(p.pgap)) ? clamp(num(p.pgap), 0, 12) : 1.2};
    }
    const stats = (spec, vals) => { const v = (vals || []).filter(Number.isFinite); return {mean: v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN}; };
    const RULE_HI = '#2e8b57', RULE_LO = '#d1495b';
    /** 🎯 couleur selon une règle : au-dessus (ou égal) / en dessous de la moyenne ou d'une valeur */
    function fill(spec, v, f, st) {
        const ru = p2Of(spec?.o).rule; if (!ru?.on || !Number.isFinite(v)) return f;
        const t = ru.ref === 'value' ? num(ru.v) : st?.mean; if (!Number.isFinite(t)) return f;
        return v >= t ? (hexOk(ru.hi) ? ru.hi : RULE_HI) : (hexOk(ru.lo) ? ru.lo : RULE_LO);
    }
    /** 📊 une barre en pictogrammes : chaque pictogramme vaut « per » ; le dernier est coupé à la longueur de la barre */
    function bar(spec, b) {
        const pc = p2Of(spec?.o).picto; if (!pc?.on && p2Of(spec?.o).shape && ext.barShapes) return ext.barShapes.draw(p2Of(spec.o).shape, b, p2Of(spec.o));
        if (!pc?.on || b.stacked || !(b.v > 0)) return null;
        const per = num(pc.per) > 0 ? num(pc.per) : 1, count = b.v / per; if (!(count > 0) || count > 600) return null;
        const len = b.horiz ? b.w : b.h, thick = b.horiz ? b.h : b.w; if (len < 2 || thick < 3) return null;
        const slot = len / count, s = Math.min(thick, slot) * .9; if (s < 3) return null;
        const d = (ICONS[pc.icon] || ICONS.person)[1], id = 'dgp2c' + (++seq), n = Math.ceil(count - 1e-9);
        let icons = '';
        for (let k = 0; k < n; k++) {
            const cx = b.horiz ? b.x + slot * (k + .5) : b.x + thick / 2, cy = b.horiz ? b.y + thick / 2 : b.y + b.h - slot * (k + .5);
            icons += `<path d="${d}" transform="translate(${r2(cx - s / 2)} ${r2(cy - s / 2)}) scale(${r2(s / 24 * 1000) / 1000})" fill="${b.fill}"/>`;
        }
        return `<g class="dgp2-picto"${b.attrs || ''}>${b.tip || ''}<clipPath id="${id}"><rect x="${r2(b.x)}" y="${r2(b.y)}" width="${r2(b.w)}" height="${r2(b.h)}"/></clipPath><g clip-path="url(#${id})">${icons}</g></g>`;
    }
    const MARK_L = {max: 'Max', min: 'Min', last: 'Dernier'};
    /** une étiquette : comme T() du dessin commun, avec la classe dg-val */
    const textEl = (l, halo = '') => `<text class="${l.cls || 'dg-val'}" x="${r2(l.x)}" y="${r2(l.y)}" font-size="${r2(l.size || 12)}" text-anchor="${l.anchor || 'start'}" dominant-baseline="${l.baseline || 'middle'}" font-weight="${l.weight || 400}" fill="${l.fill || 'currentColor'}"${halo}>${esc(l.s)}</text>`;
    const boxOf = (l, x, y) => { const w = textW(l.s, l.size || 12) + 3, h = (l.size || 12) * 1.15, x0 = l.anchor === 'middle' ? x - w / 2 : l.anchor === 'end' ? x - w : x; return {x0, y0: y - h / 2, x1: x0 + w, y1: y + h / 2, h}; };
    const hit = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
    /** 🎯 les nombres écrits, les repères max / min / dernier, puis le placement sans chevauchement → SVG */
    function labels(spec, labs, pts, box) {
        const o = spec?.o || {}, p = p2Of(o), fs = box?.fs || 12, mk = p.mark || {}, unit = box?.unit ? (box.unit === '%' ? ' %' : ' ' + box.unit) : '';
        let L = (labs || []).map(l => ({...l, pri: 0}));
        const live = (pts || []).filter(q => Number.isFinite(q.v)), chosen = new Map();
        const add = (q, k) => { if (!q) return; const key = q.i + ':' + q.j; const m = chosen.get(key) || {q, kinds: []}; if (!m.kinds.includes(k)) m.kinds.push(k); chosen.set(key, m); };
        if (live.length) {
            if (mk.max) add(live.reduce((a, b) => (b.v > a.v ? b : a)), 'max');
            if (mk.min) add(live.reduce((a, b) => (b.v < a.v ? b : a)), 'min');
            if (mk.last) { const multi = box?.mode === 'line' || box?.mode === 'area'; const js = [...new Set(live.map(q => q.j))].slice(0, multi ? 24 : 1);
                js.forEach(j => add(live.filter(q => q.j === j).reduce((a, b) => (b.i > a.i ? b : a)), 'last')); }
        }
        const bg = o.bg === 'custom' && hexOk(o.bgColor) ? o.bgColor : '#ffffff';
        let dots = '';
        chosen.forEach(({q, kinds}) => {
            let x = q.x, y = q.y, anchor = 'middle';
            if (box?.pie) { const f = .66; x = box.cx + (q.x - box.cx) * f; y = box.cy + (q.y - box.cy) * f; L = L.filter(l => Math.hypot(l.ax - x, l.ay - y) > box.R * .3); }
            else { L = L.filter(l => Math.hypot(l.ax - q.x, l.ay - q.y) > .5); if (box?.horiz) { x = q.x + fs * .7; anchor = 'start'; } else y = q.y - fs * 1.1; }
            dots += `<circle class="dgp2-mark" cx="${r2(q.x)}" cy="${r2(q.y)}" r="${r2(fs * .4)}" fill="${hexOk(q.color) ? q.color : '#1d1d1f'}" stroke="${bg}" stroke-width="2"/>`;
            const t = kinds.map(k => i18n(MARK_L[k])).join(' · ') + ' : ' + fmtV(q.v) + unit;
            L.unshift({x, y, s: t, size: fs * .82, anchor, weight: 700, fill: 'currentColor', ax: q.x, ay: q.y, pri: 1, cls: 'dg-val dgp2-marklab', halo: true});
        });
        const halo = l => (l.halo ? ` stroke="${bg}" stroke-width="3" paint-order="stroke"` : '');
        let out = '';
        if (!p.noOverlap) { L.forEach(l => { out += textEl(l, halo(l)); }); return dots + out; }
        // ⚙️ jamais de chevauchement : chaque étiquette prend la première place libre (plus haut, plus bas…), sinon elle n'est pas écrite
        const placed = [], ordered = [...L].sort((a, b) => b.pri - a.pri), lines = [];
        ordered.forEach(l => {
            const b0 = boxOf(l, l.x, l.y), step = b0.h * 1.05;
            for (let k = 0; k <= 16; k++) {
                const dy = k === 0 ? 0 : (k % 2 ? -1 : 1) * Math.ceil(k / 2) * step, b = boxOf(l, l.x, l.y + dy);
                if (placed.some(q => hit(q, b))) continue;
                placed.push(b);
                const moved = Math.abs(dy) > b0.h * .55, ll = {...l, y: l.y + dy};
                if (moved) { ll.fill = l.fill === 'currentColor' || !l.fill ? l.fill : 'currentColor'; ll.halo = true;
                    const ey = dy < 0 ? b.y1 : b.y0, ex = clamp(l.ax, b.x0, b.x1);
                    lines.push(`<line class="dgp2-lead" x1="${r2(l.ax)}" y1="${r2(l.ay)}" x2="${r2(ex)}" y2="${r2(ey)}" stroke="currentColor" stroke-opacity=".55" stroke-width="1"/>`); }
                out += textEl(ll, halo(ll));
                return;
            }
        });
        return dots + lines.join('') + out;
    }
    /** 🔠 la police du titre ou du texte : la pile CSS de la liste commune */
    function font(o, which) {
        const p = p2Of(o), k = which === 'title' ? p.fontT : p.fontB; if (!k) return '';
        const st = root.LCNDA_FONTS?.stack?.(fontKey(k)) || ''; return String(st).replace(/"/g, "'").replace(/[<>&]/g, '');
    }

    /* ═════════ R.finish : dégradés, quadrillage, années ═════════ */
    const mix = (c, w, k) => { const a = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), b = [1, 3, 5].map(i => parseInt(w.slice(i, i + 2), 16)); return '#' + a.map((x, i) => Math.round(x + (b[i] - x) * k).toString(16).padStart(2, '0')).join(''); };
    const HEAD_RE = /^<svg\b[^>]*>/;
    function gradients(svg, g) {
        if (!g || !['v', 'h'].includes(g.dir)) return svg;
        const both = hexOk(g.c1) || hexOk(g.c2), ids = new Map(), base = 'dgp2g' + (++seq); let defs = '';
        const out = svg.replace(/<(rect|path|polygon|circle|ellipse)\b([^>]*?)\sfill="(#[0-9a-fA-F]{6})"/g, (all, tag, attrs, c) => {
            if (/class="(?:dg-bg|dgd-frame|dgpp-[a-z]+|dgp2-mark)"|width="100%"/.test(attrs)) return all;
            const lc = c.toLowerCase(); if (lc === '#ffffff') return all;
            const key = both ? '*' : lc;
            if (!ids.has(key)) { const id = `${base}-${ids.size}`; ids.set(key, id);
                const c1 = both ? (hexOk(g.c1) ? g.c1 : lc) : mix(lc, '#ffffff', .45), c2 = both ? (hexOk(g.c2) ? g.c2 : lc) : lc;
                defs += `<linearGradient id="${id}" x1="0" y1="0" x2="${g.dir === 'h' ? 1 : 0}" y2="${g.dir === 'v' ? 1 : 0}"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>`; }
            return `<${tag}${attrs} fill="url(#${ids.get(key)})"`;
        });
        return defs ? out.replace(HEAD_RE, m => `${m}<defs>${defs}</defs>`) : svg;
    }
    const ROMAN = n => { let s = '', x = n; [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([v, r]) => { while (x >= v) { s += r; x -= v; } }); return s; };
    /** 1715 → « années 1710 » ou « XVIIIe s. » */
    const yearLabel = (y, mode) => (mode === 'century' ? i18n('{n}e s.', {n: ROMAN(Math.floor(y / 100) + 1)}) : i18n('années {n}', {n: String(Math.floor(y / 10) * 10)}));
    function axes(svg, ax) {
        let out = svg;
        if (ax.gdash || ax.gcol || ax.gonly) out = out.replace(/<line\b([^>]*?)\/>/g, (all, a) => {
            if (!/class="dg-grid"|stroke-opacity="\.(?:12|15|1)"/.test(a)) return all;
            const g = k => Number((a.match(new RegExp(`\\s${k}="([-\\d.]+)"`)) || [])[1]);
            const vert = Math.abs(g('x1') - g('x2')) < .01, horiz = Math.abs(g('y1') - g('y2')) < .01;
            if ((ax.gonly === 'h' && vert && !horiz) || (ax.gonly === 'v' && horiz && !vert)) return '';
            let b = a; if (ax.gcol) b = b.replace(/\sstroke="[^"]*"/, ` stroke="${ax.gcol}"`).replace(/\sstroke-opacity="[^"]*"/, ' stroke-opacity=".55"');
            if (ax.gdash) b += ' stroke-dasharray="4 4"';
            return `<line${b}/>`;
        });
        if (ax.dates) { let last = null;
            out = out.replace(/(<text\b([^>]*)>)\s*(-?\d{3,4})\s*(<\/text>)/g, (all, open, attrs, yy, close) => {
                if (/class="[^"]*dg-val|font-weight="[6-9]00"/.test(attrs)) return all;
                const y = Number(yy); if (!(y >= 500 && y <= 2200)) return all;
                const t = yearLabel(y, ax.dates); if (t === last) return open + close; last = t; return open + esc(t) + close; }); }
        return out;
    }
    function finish(svg, spec) {
        const p = p2Of(spec?.o); if (typeof svg !== 'string' || !Object.keys(p).length) return svg;
        let out = svg;
        if (p.ax) out = axes(out, p.ax);
        if (p.grad) out = gradients(out, p.grad);
        return out;
    }

    /* ═════════ 🖼 Couleurs prises d'une image : k-moyennes ═════════ */
    /** px : [[r, g, b], …] → les k couleurs (de la plus présente à la moins présente), '#rrggbb' ; graine fixe : même image, même palette */
    function kmeans(px, k = 6, iters = 14) {
        const P = (px || []).filter(p => Array.isArray(p) && p.length >= 3); if (!P.length) return [];
        k = clamp(Math.round(k), 1, Math.min(16, P.length));
        let s = 7; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
        const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
        const C = [P[Math.floor(rnd() * P.length)].slice(0, 3)];
        while (C.length < k) { const D = P.map(p => Math.min(...C.map(c => d2(p, c)))), tot = D.reduce((a, b) => a + b, 0); if (!tot) break;
            let r = rnd() * tot, i = 0; while (i < D.length - 1 && (r -= D[i]) > 0) i++; C.push(P[i].slice(0, 3)); }
        let lab = new Array(P.length).fill(0);
        for (let it = 0; it < iters; it++) {
            lab = P.map(p => { let bi = 0, bd = Infinity; C.forEach((c, j) => { const d = d2(p, c); if (d < bd) { bd = d; bi = j; } }); return bi; });
            const sum = C.map(() => [0, 0, 0, 0]); P.forEach((p, i) => { const q = sum[lab[i]]; q[0] += p[0]; q[1] += p[1]; q[2] += p[2]; q[3]++; });
            let moved = false; sum.forEach((q, j) => { if (!q[3]) return; const nc = [q[0] / q[3], q[1] / q[3], q[2] / q[3]]; if (d2(nc, C[j]) > .25) moved = true; C[j] = nc; });
            if (!moved) break;
        }
        const cnt = C.map(() => 0); lab.forEach(j => { cnt[j]++; });
        const hex = c => '#' + c.map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
        const seen = new Set();
        return C.map((c, j) => ({c: hex(c), n: cnt[j]})).filter(x => x.n > 0).sort((a, b) => b.n - a.n).map(x => x.c).filter(c => (seen.has(c) ? false : seen.add(c)));
    }
    function loadImage(src) {
        return new Promise((ok, ko) => { const img = new Image(); img.onload = () => ok(img); img.onerror = () => ko(new Error(i18n('Image illisible.'))); img.src = src; });
    }
    /** une image (URL de l'app ou fichier) → palette ; tout reste sur cet ordinateur */
    async function paletteFrom(src, k) {
        const img = await loadImage(src), m = Math.min(1, 72 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        const c = document.createElement('canvas'); c.width = Math.max(1, Math.round((img.naturalWidth || 1) * m)); c.height = Math.max(1, Math.round((img.naturalHeight || 1) * m));
        const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
        const d = g.getImageData(0, 0, c.width, c.height).data, px = [];
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) px.push([d[i], d[i + 1], d[i + 2]]);
        if (!px.length) throw new Error(i18n('Pas de couleur trouvée dans cette image.'));
        return kmeans(px, k);
    }
    /** la palette posée sur le diagramme (o.colors, la palette d'un style) → avant, pour ↶ */
    function applyPalette(spec, pal) {
        const o = spec.o = spec.o || {}, before = {colors: o.colors, palette: o.palette, style: o.style};
        o.colors = pal.slice(0, 16); delete o.palette;
        if (!o.style || o.style === 'none' || o.style === 'default') o.style = 'custom'; else if (!String(o.style).endsWith('*') && o.style !== 'custom') o.style = String(o.style) + '*';
        return before;
    }
    const putBack = (o, b) => { ['colors', 'palette', 'style'].forEach(k => { if (b[k] === undefined) delete o[k]; else o[k] = clone(b[k]); }); };

    /* ═════════ 🕘 Versions des réglages (spec.o.p2h : [{t, o}], 10 au plus) ═════════ */
    const KEEP = '⁣keep', BIG = 4000, HMAX = 10;
    /** les réglages du diagramme sans l'historique ni l'état passager ; une longue chaîne (image) n'est pas recopiée */
    const snapOf = o => { const out = {}; Object.entries(o || {}).forEach(([k, v]) => { if (k === 'p2h' || k.startsWith('__')) return; out[k] = v; }); return JSON.parse(JSON.stringify(out, (k, v) => (typeof v === 'string' && v.length > BIG ? KEEP : v))); };
    const unsnap = (a, cur) => { if (Array.isArray(a)) return a.map((x, i) => unsnap(x, cur?.[i])).filter(x => x !== undefined); if (a && typeof a === 'object') { const r = {}; Object.keys(a).forEach(k => { const v = unsnap(a[k], cur?.[k]); if (v !== undefined) r[k] = v; }); return r; } if (a === KEEP) return typeof cur === 'string' ? cur : undefined; return a; };
    const histOf = o => (Array.isArray(o?.p2h) ? o.p2h.filter(h => h && typeof h === 'object' && h.o && typeof h.o === 'object' && Number.isFinite(Number(h.t))).slice(-HMAX) : []);
    /** une version de plus (la plus récente à la fin) ; la même que la dernière : rien */
    function pushVersion(spec, snap, t = Date.now()) {
        const o = spec.o = spec.o || {}, h = histOf(o), j = JSON.stringify(snap);
        if (j.length > 60000) return false;
        if (h.length && JSON.stringify(h[h.length - 1].o) === j) return false;
        h.push({t: Math.round(Number(t)), o: snap}); o.p2h = h.slice(-HMAX); return true;
    }
    const diffCount = (a, b) => { const ks = new Set([...Object.keys(a || {}), ...Object.keys(b || {})]); let n = 0; ks.forEach(k => { if (k === 'p2h' || k.startsWith('__')) return; if (JSON.stringify(a?.[k]) !== JSON.stringify(b?.[k])) n++; }); return n; };
    /** revenir à la version i : l'état d'avant devient lui-même une version (et ↶ le remet) → l'état d'avant, complet */
    function restoreVersion(spec, i) {
        const o = spec.o = spec.o || {}, h = histOf(o), v = h[i]; if (!v) return null;
        const before = clone(o), target = unsnap(clone(v.o), o), keep = Object.fromEntries(Object.entries(o).filter(([k]) => k.startsWith('__')));
        pushVersion(spec, snapOf(o));
        spec.o = {...target, ...keep, p2h: histOf(spec.o)};
        return before;
    }

    /* ═════════ ⚙️ Les sections ═════════ */
    const ro = () => (kiosk() ? ' disabled' : '');
    const sel = (attr, list, v) => `<select ${attr}>${list.map(([k, l]) => `<option value="${esc(k)}"${String(v ?? '') === String(k) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>`;
    const row = (label, ctl) => `<label class="h-dgp-row"><span>${esc(i18n(label))}</span>${ctl}</label>`;
    const rowDiv = (label, ctl) => `<div class="h-dgp-row"><span>${esc(i18n(label))}</span>${ctl}</div>`;
    const tog = (attr, on, label) => `<label class="ui-toggle"><input type="checkbox" ${attr}${on ? ' checked' : ''}${ro()}><i></i>${esc(i18n(label))}</label>`;
    const range = (path, v, min, max, step, unit) => `<input type="range" min="${min}" max="${max}" step="${step}" value="${esc(v)}" data-dgp2="${path}" data-unit="${esc(unit)}"${ro()}>`;
    /** une couleur : posée par UI.colorField au montage (bind) */
    const cf = (path, v, label, none = true) => `<span class="dgp2-cf" data-dgp2-cf="${path}" data-v="${esc(hexOk(v) ? v : '')}"${none ? ' data-none' : ''} aria-label="${esc(i18n(label))}"></span>`;
    const grp = (title, body) => `<div class="dgpp-grp"><h5>${esc(i18n(title))}</h5>${body}</div>`;
    const kindOf = s => String(s?.kind || '');

    function gradHtml(s) {
        const g = p2Of(s.o).grad || {};
        return `<div class="dgpp dgp2" data-dgp2-pane>${row('Dégradé', sel(`data-dgp2="grad.dir"${ro()}`, [['', 'Aucun'], ['v', 'Vertical (de haut en bas)'], ['h', 'Horizontal (de gauche à droite)']], g.dir))}
            ${g.dir ? `${rowDiv('Première couleur', cf('grad.c1', g.c1, 'Première couleur'))}${rowDiv('Deuxième couleur', cf('grad.c2', g.c2, 'Deuxième couleur'))}
            <p class="ui-hint">${esc(i18n('Sans couleur choisie : chaque barre, part ou zone va de sa couleur à une teinte plus claire.'))}</p>` : ''}</div>`;
    }
    function barsHtml(s) {
        const p = p2Of(s.o), k = kindOf(s), pc = p.picto || {}, nser = Array.isArray(s.series) ? s.series.length : 1, G = geom(s);
        const pictoOk = k === 'columns' || k === 'bars' || raceOn(s), shapeOk = pictoOk && !!ext.barShapes && !pc.on;
        const icons = () => `<div class="h-dgp-row"><span>${esc(i18n('Pictogramme'))}</span><span class="dgp2-icons" role="radiogroup" aria-label="${esc(i18n('Pictogramme'))}">${Object.entries(ICONS).map(([id, [l]]) => `<button type="button" class="dgp2-ic${(pc.icon || 'person') === id ? ' is-on' : ''}" role="radio" aria-checked="${(pc.icon || 'person') === id}" data-dgp2-icon="${id}" title="${esc(i18n(l))}" aria-label="${esc(i18n(l))}"${ro()}>${iconSvg(id)}</button>`).join('')}</span></div>`;
        const SHAPE_L = [['', 'Carrées', 'la longueur se lit au plus juste', 'plus ordinaires'], ['round', 'Rondes', 'plus douces', 'le bout arrondi se lit moins bien'], ['bevel', 'Biseautées', 'un bout net, taillé', 'peu visible sur des barres fines'], ['arrow', 'Flèches', 'montrent le sens', 'la pointe prend de la place'], ['thin', 'Fines à pastille', 'légères quand il y a beaucoup de barres', 'la couleur se voit moins'], ['images', 'Petites images répétées', 'parlent tout de suite', 'arrondissent un peu ; la dernière est coupée']];
        return `<div class="dgpp dgp2" data-dgp2-pane>
            ${shapeOk ? grp('Forme des barres', `<div class="dgp2-shapes" role="radiogroup" aria-label="${esc(i18n('Forme des barres'))}">${SHAPE_L.map(([v, l, plus, minus]) => `<label class="dgp2-shape"><input type="radio" name="dgp2-shape" data-dgp2="shape" value="${v}"${(p.shape || '') === v ? ' checked' : ''}${ro()}><span><b>${esc(i18n(l))}</b><small>✓ ${esc(i18n(plus))} · ✗ ${esc(i18n(minus))}</small></span></label>`).join('')}</div>
              ${p.shape === 'images' ? `${p.shapeImg ? `<div class="h-dgp-row"><span>${esc(i18n('Image répétée'))}</span><span><img class="dgp2-shimg" src="${esc(ext.barShapes.okImg(p.shapeImg))}" alt=""> <button type="button" class="link-button" data-dgp2-shimgdel${ro()}>× ${esc(i18n('Retirer'))}</button></span></div>` : icons()}${kiosk() ? '' : `<div class="dgd-perso-act"><button type="button" class="button small secondary" data-dgp2-shimgapp>🖼 ${esc(i18n('Une image de l’app'))}</button><label class="button small secondary dgp2-file">⤒ ${esc(i18n('Un fichier image'))}<input type="file" accept="image/png,image/jpeg,image/webp" data-dgp2-shimgfile hidden></label></div>`}` : ''}`) : ''}
            ${pictoOk ? grp('Pictogrammes', `${tog('data-dgp2="picto.on"', !!pc.on, 'Barres faites de petits pictogrammes')}
              ${pc.on ? `${icons()}
              ${row('Un pictogramme vaut', `<input type="number" min="0" step="any" value="${esc(pc.per ?? '')}" placeholder="1" data-dgp2="picto.per"${ro()}>`)}
              <p class="ui-hint">${esc(i18n('Le dernier pictogramme est coupé : sa part dit le reste.'))}</p>` : ''}`) : ''}
            ${BARK.has(k) || raceOn(s) ? grp('Espacement et largeur', `${row('Espace entre les groupes', range('gap', Math.round(G.gap * 100), 0, 80, 1, '%'))}
              ${nser > 1 && !raceOn(s) && k !== 'stacked' && k !== 'stacked100' ? row('Espace entre les barres d’un groupe', range('inner', Math.round(G.inner * 100), 0, 60, 1, '%')) : ''}
              <p class="ui-hint">${esc(i18n('Moins d’espace : des barres plus larges.'))}</p>`) : ''}
            ${PIEK.has(k) ? grp('Espacement des parts', `${row('Espace entre les parts', range('pgap', G.pgap, 0, 12, .4, 'px'))}
              ${k !== 'pie' ? `<p class="ui-hint">${esc(i18n('L’épaisseur de l’anneau : « Trou au centre », dans Réglages.'))}</p>` : ''}`) : ''}</div>`;
    }
    function valuesHtml(s) {
        const p = p2Of(s.o), ru = p.rule || {}, mk = p.mark || {};
        return `<div class="dgpp dgp2" data-dgp2-pane>
            ${grp('Couleur selon une règle', `${tog('data-dgp2="rule.on"', !!ru.on, 'Colorer selon une règle')}
              ${ru.on ? `${row('Comparer à', sel(`data-dgp2="rule.ref"${ro()}`, [['mean', 'La moyenne'], ['value', 'Une valeur']], ru.ref || 'mean'))}
                ${ru.ref === 'value' ? row('Valeur', `<input type="number" step="any" value="${esc(ru.v ?? '')}" data-dgp2="rule.v"${ro()}>`) : ''}
                ${rowDiv('Au-dessus (ou égal)', cf('rule.hi', ru.hi || RULE_HI, 'Au-dessus (ou égal)', false))}${rowDiv('En dessous', cf('rule.lo', ru.lo || RULE_LO, 'En dessous', false))}` : ''}`)}
            ${grp('Marquer tout seul', `${tog('data-dgp2="mark.max"', !!mk.max, 'Le plus grand (étiquette et point)')}${tog('data-dgp2="mark.min"', !!mk.min, 'Le plus petit (étiquette et point)')}${tog('data-dgp2="mark.last"', !!mk.last, 'La dernière valeur (étiquette et point)')}`)}
            ${grp('Étiquettes', `${tog('data-dgp2="noOverlap"', !!p.noOverlap, 'Étiquettes qui ne se chevauchent jamais')}<p class="ui-hint">${esc(i18n('Une étiquette gênée se décale, avec un petit trait vers son point ; sans place libre, elle n’est pas écrite.'))}</p>`)}</div>`;
    }
    const fontLabel = k => { if (!k) return i18n('Comme le diagramme'); try { return root.LCNDA_FONTS?.label?.(k) || (k.startsWith('local:') ? k.slice(6) : k); } catch (_) { return k; } };
    function fontsHtml(s) {
        const p = p2Of(s.o);
        const one = (k, label) => rowDiv(label, `<span class="dgp2-font"><button type="button" class="button small secondary" data-dgp2-font="${k}"${p[k] && font(s.o, k === 'fontT' ? 'title' : 'body') ? ` style="font-family:${esc(font(s.o, k === 'fontT' ? 'title' : 'body'))}"` : ''}${ro()}>Aa ${esc(fontLabel(p[k]))}</button>${p[k] ? `<button type="button" class="link-button" data-dgp2-fontreset="${k}"${ro()}>${esc(i18n('↺ Comme le diagramme'))}</button>` : ''}</span>`);
        return `<div class="dgpp dgp2" data-dgp2-pane>${one('fontT', 'Police du titre')}${one('fontB', 'Police du texte')}
            <p class="ui-hint">${esc(i18n('Le titre et le sous-titre prennent la première, tout le reste la seconde. Une police choisie pour un texte précis (« 🔤 Textes autour du dessin ») passe devant.'))}</p></div>`;
    }
    function axesHtml(s) {
        const ax = p2Of(s.o).ax || {}, k = kindOf(s);
        return `<div class="dgpp dgp2" data-dgp2-pane>
            ${row('Années écrites en', sel(`data-dgp2="ax.dates"${ro()}`, [['', 'Années (comme avant)'], ['decade', 'Décennies (années 1710)'], ['century', 'Siècles (XVIIIe s.)']], ax.dates))}
            ${VERT.has(k) ? row('Étiquettes du bas', sel(`data-dgp2="ax.rot"${ro()}`, [['', 'Penchées si besoin'], ['0', 'Droites (0°)'], ['45', 'Penchées (45°)'], ['90', 'Debout (90°)']], ax.rot)) : ''}
            ${CART.has(k) && k !== 'stacked' && k !== 'stacked100' ? `${tog('data-dgp2="ax.brk"', !!ax.brk, 'Axe coupé (ne commence pas à 0)')}<p class="ui-hint">${esc(i18n('Pour des valeurs toutes assez grandes : l’axe commence près de la plus petite, un signe ≈ le dit.'))}</p>` : ''}
            ${grp('Quadrillage', `${tog('data-dgp2="ax.gdash"', !!ax.gdash, 'En pointillés')}${rowDiv('Couleur du quadrillage', cf('ax.gcol', ax.gcol, 'Couleur du quadrillage'))}
              ${row(SENS('Lignes', 'lines'), sel(`data-dgp2="ax.gonly"${ro()}`, [['', 'Toutes'], ['h', 'Seulement horizontales'], ['v', 'Seulement verticales']], ax.gonly))}
              <p class="ui-hint">${esc(i18n('Le quadrillage léger ou marqué : « 🎨 Style ».'))}</p>`)}</div>`;
    }
    function imageHtml(s) {
        const p = p2Of(s.o), c = Array.isArray(s.o?.colors) ? s.o.colors.filter(hexOk) : [], k = Number.isFinite(num(p.imgK)) ? p.imgK : 6;
        return `<div class="dgpp dgp2" data-dgp2-pane>
            <p class="dgp2-acts"><button type="button" class="button small secondary" data-dgp2-imgapp${ro()}>${esc(i18n('🖼 Une photo ou un document de l’app'))}</button>
            <label class="button small secondary dgpp-file">${esc(i18n('📁 Un fichier de l’ordinateur'))}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-dgp2-imgfile hidden${ro()}></label></p>
            ${row('Nombre de couleurs', range('imgK', k, 3, 10, 1, ''))}
            ${c.length ? `<p class="dgp2-pal" aria-label="${esc(i18n('Palette du diagramme'))}">${c.slice(0, 16).map(x => `<i style="background:${esc(x)}" title="${esc(x)}"></i>`).join('')}</p>` : ''}
            <p class="ui-hint">${esc(i18n('Les couleurs les plus présentes deviennent la palette du diagramme (retouche-les dans « 🎨 Style »). Tout se calcule sur cet ordinateur ; l’image n’est pas gardée.'))}</p></div>`;
    }
    function versionsList(s) {
        const h = histOf(s.o), cur = snapOf(s.o);
        if (!h.length) return `<p class="muted" data-dgp2-versions>${esc(i18n('Pas encore de version : chaque série de changements dans ⚙️ Personnaliser en garde une (10 au plus).'))}</p>`;
        const when = t => { try { return new Date(Number(t)).toLocaleString(locale(), {day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'}); } catch (_) { return new Date(Number(t)).toISOString(); } };
        return `<ol class="dgp2-vers" data-dgp2-versions>${h.map((v, i) => [v, i]).reverse().map(([v, i]) => { const n = diffCount(v.o, cur);
            return `<li><span><b>${esc(when(v.t))}</b><small>${esc(n ? i18n(n > 1 ? '{n} réglages différents' : '{n} réglage différent', {n}) : i18n('comme maintenant'))}</small></span><button type="button" class="button small secondary" data-dgp2-restore="${i}"${n ? '' : ' disabled'}${ro()}>${esc(i18n('↶ Revenir à cette version'))}</button></li>`; }).join('')}</ol>`;
    }
    function versionsHtml(s) {
        return `<div class="dgpp dgp2" data-dgp2-pane>${versionsList(s)}<p><button type="button" class="button small secondary" data-dgp2-snap${ro()}>${esc(i18n('💾 Garder cette version maintenant'))}</button></p></div>`;
    }

    /* ─── écrire un réglage : o.p2.a.b = v (vide : effacé ; o.p2 vide : disparaît) ─── */
    function setPath(s, path, v) {
        s.o = s.o || {}; const p = clone(p2Of(s.o)), keys = path.split('.');
        let cur = p; for (let i = 0; i < keys.length - 1; i++) { if (!cur[keys[i]] || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {}; cur = cur[keys[i]]; }
        const last = keys[keys.length - 1];
        if (v === '' || v === null || v === undefined || v === false) delete cur[last]; else cur[last] = v;
        const c = clean(p);
        if (Object.keys(c).length) s.o.p2 = c; else delete s.o.p2;
    }
    const NUMERIC = new Set(['gap', 'inner', 'pgap', 'imgK', 'picto.per', 'rule.v']);

    function bind(el, api, sig) {
        if (el._dgp2Bound) return; el._dgp2Bound = true; sig?.signal?.addEventListener?.('abort', () => { el._dgp2Bound = false; mo?.disconnect?.(); clearTimeout(burst.timer); });
        // 🎨 les couleurs : UI.colorField à la place de chaque emplacement (le panneau est redessiné à chaque changement)
        const mount = () => { el.querySelectorAll?.('[data-dgp2-cf]').forEach(ph => {
            const path = ph.dataset.dgp2Cf, v = ph.dataset.v || '', none = ph.hasAttribute('data-none'), U = UI();
            let f; if (U?.colorField) { f = U.colorField({value: v, allowNone: none, compact: true}); f.input.dataset.dgp2 = path; f.input.dataset.dgp2Color = '1'; if (kiosk()) f.querySelectorAll?.('button').forEach(b => { b.disabled = true; }); }
            else { f = document.createElement('input'); f.type = 'color'; f.value = v || '#888888'; f.dataset.dgp2 = path; f.dataset.dgp2Color = '1'; }
            f.setAttribute?.('aria-label', ph.getAttribute('aria-label') || ''); ph.replaceWith(f); }); };
        let mo = null; try { mo = new MutationObserver(() => mount()); mo.observe(el, {childList: true, subtree: true}); } catch (_) {}
        mount();
        // 🕘 versions : l'état d'avant chaque série de changements (1,5 s sans rien toucher clôt la série)
        const burst = {snap: null, timer: 0};
        const closeBurst = () => { burst.timer = 0; const s0 = burst.snap; burst.snap = null; if (!s0 || kiosk()) return; let s; try { s = api.spec(); } catch (_) { return; } if (!s?.o) return;
            if (JSON.stringify(snapOf(s.o)) === JSON.stringify(s0)) return;
            if (pushVersion(s, s0)) refreshVersions(); };
        const openBurst = e => { if (kiosk() || e.target?.closest?.('[data-dgp2-versions], [data-dgp2-snap]')) return; if (e.type === 'click' && !e.target?.closest?.('button')) return;
            let s; try { s = api.spec(); } catch (_) { return; } if (!burst.snap) burst.snap = snapOf(s?.o); clearTimeout(burst.timer); burst.timer = setTimeout(closeBurst, 1500); };
        ['input', 'change', 'click'].forEach(t => el.addEventListener(t, openBurst, {...(sig || {}), capture: true}));
        const refreshVersions = () => { const box = el.querySelector?.('[data-dgp2-versions]'); if (box) box.outerHTML = versionsList(api.spec()); };

        const val = t => { if (t.type === 'checkbox') return t.checked || ''; const p = t.dataset.dgp2; if (NUMERIC.has(p)) return t.value === '' ? '' : Number(String(t.value).replace(',', '.')); return t.value; };
        el.addEventListener('input', e => { const t = e.target; if (!t?.dataset?.dgp2 || kiosk()) return; if (t.type === 'range' || t.dataset.dgp2Color) { setPath(api.spec(), t.dataset.dgp2, val(t)); api.changed(false); } }, sig);
        el.addEventListener('change', e => {
            const t = e.target; if (kiosk()) return;
            if (t?.dataset?.dgp2) { setPath(api.spec(), t.dataset.dgp2, val(t)); return api.changed(t.tagName === 'SELECT' || t.type === 'checkbox' || t.type === 'radio'); }
            if (t?.hasAttribute?.('data-dgp2-shimgfile') && t.files?.[0]) { const f = t.files[0]; t.value = ''; return shapeImage(f); }
            if (t?.hasAttribute?.('data-dgp2-imgfile') && t.files?.[0]) { const f = t.files[0]; t.value = '';
                if (!/^image\//.test(f.type)) return A()?.toast?.(i18n('Choisis une image PNG, JPEG ou WebP.'), 'error');
                const url = URL.createObjectURL(f); fromImage(url, f.name).finally(() => URL.revokeObjectURL(url)); }
        }, sig);
        /** 🔷 l'image répétée dans les barres : réduite et gardée dans le diagramme */
        const shapeImage = async src => { try { const u = await ext.barShapes.shrink(src); setPath(api.spec(), 'shapeImg', u); api.changed(); } catch (_) { A()?.toast?.(i18n('Image illisible.'), 'error'); } };
        const fromImage = async (src, name) => {
            const s = api.spec(), k = Number.isFinite(num(p2Of(s.o).imgK)) ? p2Of(s.o).imgK : 6;
            try { const pal = await paletteFrom(src, k); if (!pal.length) throw new Error(i18n('Pas de couleur trouvée dans cette image.'));
                const s2 = api.spec(), before = applyPalette(s2, pal); api.changed();
                const msg = i18n('{n} couleurs prises de « {name} ».', {n: pal.length, name: String(name || '').slice(0, 60)});
                if (A()?.undoToast) A().undoToast(msg, {undo: () => { putBack(api.spec().o, before); api.changed(); }, redo: () => { applyPalette(api.spec(), pal); api.changed(); }}); else A()?.toast?.(msg);
            } catch (err) { A()?.toast?.(err?.message || i18n('Image illisible.'), 'error'); }
        };
        el.addEventListener('click', async e => {
            const b = e.target.closest?.('button'); if (!b || !el.contains(b) || !b.closest('[data-dgp2-pane]') || kiosk()) return;
            const s = api.spec(); s.o = s.o || {};
            if (b.dataset.dgp2Icon) { setPath(s, 'picto.icon', b.dataset.dgp2Icon); return api.changed(); }
            if (b.dataset.dgp2Font) { const k = b.dataset.dgp2Font, F = root.LCNDA_FONTS;
                const r = F?.open ? await F.open({value: p2Of(s.o)[k] || '', format: 'key', first: i18n('Comme le diagramme'), sample: s.o.title || i18n('Baptêmes et sépultures'), title: i18n(k === 'fontT' ? 'Police du titre' : 'Police du texte')}) : null;
                if (r) { setPath(api.spec(), k, r.value || ''); api.changed(); } return; }
            if (b.dataset.dgp2Fontreset) { setPath(s, b.dataset.dgp2Fontreset, ''); return api.changed(); }
            if (b.hasAttribute('data-dgp2-shimgdel')) { setPath(s, 'shapeImg', ''); return api.changed(); }
            if (b.hasAttribute('data-dgp2-shimgapp')) { const u = await ext.barShapes.pick(); return u ? shapeImage(u) : undefined; }
            if (b.hasAttribute('data-dgp2-imgapp')) { const P = root.LCNDA_PICKER;
                const m0 = P?.openMediaPicker ? await P.openMediaPicker({types: ['image', 'document'], title: i18n('Prendre les couleurs d’une image')}) : null, m = Array.isArray(m0) ? m0[0] : m0;
                if (!m) return;
                const src = m.thumb || (m.filename ? 'media/' + String(m.filename).split('/').map(encodeURIComponent).join('/') : '');
                if (!src) return A()?.toast?.(i18n('Pas d’image dans ce document.'), 'error');
                return fromImage(src, m.title || m.filename || ''); }
            if (b.hasAttribute('data-dgp2-snap')) { clearTimeout(burst.timer); burst.snap = null; if (pushVersion(s, snapOf(s.o))) { refreshVersions(); A()?.toast?.(i18n('Version gardée.')); } else A()?.toast?.(i18n('Cette version est déjà gardée.')); return; }
            if (b.dataset.dgp2Restore !== undefined) { clearTimeout(burst.timer); burst.snap = null;
                const i = Number(b.dataset.dgp2Restore), h = histOf(s.o), when = h[i] ? new Date(Number(h[i].t)).toLocaleTimeString(locale(), {hour: '2-digit', minute: '2-digit'}) : '';
                const before = restoreVersion(s, i); if (!before) return; const after = clone(api.spec().o); api.changed();
                const back = o2 => { const sp = api.spec(); sp.o = clone(o2); api.changed(); };
                if (A()?.undoToast) A().undoToast(i18n('Réglages de {t} remis.', {t: when}), {undo: () => back(before), redo: () => back(after)}); else A()?.toast?.(i18n('Réglages de {t} remis.', {t: when}));
            }
        }, sig);
    }

    const has = s => CART.has(kindOf(s)) || PIEK.has(kindOf(s));
    const SECTIONS = [
        {id: 'p2-grad', title: '🌈 ' + i18n('Dégradés'), html: gradHtml},
        {id: 'p2-bars', title: '📊 ' + i18n('Barres et parts'), when: s => BARK.has(kindOf(s)) || PIEK.has(kindOf(s)) || raceOn(s), html: barsHtml},
        {id: 'p2-values', title: '🎯 ' + i18n('Valeurs : règle, repères, étiquettes'), when: has, html: valuesHtml},
        {id: 'p2-fonts', title: '🔠 ' + i18n('Deux polices : titre et texte'), html: fontsHtml},
        {id: 'p2-axes', title: '📐 ' + i18n('Axes et quadrillage'), html: axesHtml},
        {id: 'p2-image', title: '🖼 ' + i18n('Couleurs prises d’une image'), html: imageHtml},
        {id: 'p2-versions', title: '🕘 ' + i18n('Versions des réglages'), hint: i18n('Les 10 derniers états des réglages de ce diagramme, gardés avec lui.'), html: versionsHtml},
    ];
    SECTIONS.forEach((x, i) => (ext.diagramPersoExtra = ext.diagramPersoExtra || []).push({...x, bind: i === 0 ? bind : undefined}));

    /* ═════════ Branchement ═════════ */
    const HOOK = {geom, stats, fill, bar, labels, font};
    function install() {
        const DR = R(); if (!DR) return false;
        DR.p2 = HOOK;
        if (!DR.__p2Finish) { DR.__p2Finish = true; const before = typeof DR.finish === 'function' ? DR.finish : null;
            // avant les autres : le dessin brut (le cadre, la signature, le format viennent ensuite)
            DR.finish = (svg, spec) => { let a = svg; if (!api.off && spec?.o?.p2) { try { a = finish(svg, spec); } catch (e) { console.error(e); a = svg; } } return before ? before(a, spec) : a; }; }
        return true;
    }
    if (!install() && hasDom) document.addEventListener('DOMContentLoaded', install);
    const api = ext.diagramPerso2 = {off: false, clean, geom, stats, fill, bar, labels, font, finish, gradients, axes, yearLabel, kmeans, paletteFrom, applyPalette,
        snapOf, unsnap, pushVersion, restoreVersion, histOf, diffCount, setPath, SECTIONS, ICONS, install, HMAX};
})();
