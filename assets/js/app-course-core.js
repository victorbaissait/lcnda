/* LCNDA — 🎢 Vidéos d'évolution : les calculs, sans écran (chargé aussi par Node : tests/test-course-core.js).
 * Maquette validée : docs/design/videos-evolution.html. Dessins : heritage-diagram-course.js ; données : heritage-diagram-course-donnees.js.
 *
 *  Les chiffres d'une course sont des lignes {name, year, value, color, img, group, src, rest} (spec.rows), quelle que soit leur source :
 *   ext.course.build(spec)             → la table : {series: [{key, name, label, src, i, color, img, group, pts: [[année, valeur]]}], from, to, step, unit, …}
 *   ext.course.at(table, t, motion)    → l'instant t (0 à 1) : {year, rows: [{key, label, value, rank, color, img, computed, missing, alpha}], leader, bubbles}
 *   ext.course.atYear(table, an, motion) → le même instant, demandé par son année ; yearAt / tOf : du temps à l'année, et retour
 *   ext.course.overtakes(table)        → les passages en tête : [{year, key, label, prev, prevLabel, value}]
 *   ext.course.svgAt(spec, t, {format, transparent}) → le dessin de cet instant (SVG) ; total(motion) : la durée en secondes, arrêt final compris
 *   ext.course.KINDS                   → les six sortes
 *  L'image à l'instant t ne dépend jamais de l'image d'avant : le rang « qui glisse » est la moyenne des rangs autour de t.
 *  Les champs inconnus sont ignorés, les absents ont une valeur par défaut. */
(function (root) {
    'use strict';
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const str = (v, n = 160) => (v !== null && typeof v === 'object' ? '' : String(v ?? '')).replace(/\s+/g, ' ').trim().slice(0, n);
    const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
    const KINDS = ['barrace', 'bubblemove', 'coursecols', 'courselines', 'coursering', 'coursemap'];
    const SEP = '\u0001', EPS = 1e-6;
    const MAX_KEYS = 400, MAX_SPLIT = 4, MAX_SOURCES = 200; // 200 données dans une course : le nombre est écrit à l'écran

    /** « 1 234,5 », « 12 % » → nombre ; vide ou illisible → NaN */
    function num(v) {
        if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
        if (v === null || v === undefined || typeof v === 'object') return NaN;
        let t = String(v).replace(/[\s\u00a0\u202f%€]/g, ''); if (!t) return NaN;
        if (/,/.test(t) && /\./.test(t)) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '');
        else t = t.replace(',', '.');
        const n = Number(t); return Number.isFinite(n) ? n : NaN;
    }
    const ROM = {I: 1, V: 5, X: 10, L: 50}, roman = s => [...s].reduce((a, c, i, l) => a + (ROM[c] < (ROM[l[i + 1]] || 0) ? -ROM[c] : ROM[c]), 0);
    /** une date écrite comme on veut → année décimale : 1850, 1850-06-12, 12/06/1850, « 1850–59 », « années 1850 », « XIXe siècle » ; sinon null */
    function yearOf(v) {
        if (typeof v === 'number') return Number.isFinite(v) && Math.abs(v) <= 3000 ? v : null;
        const t = str(v, 60); if (!t) return null; if (/^\d{4}$/.test(t)) return +t <= 3000 ? +t : null; let m;
        if ((m = t.match(/^(-?\d{3,4})-(\d{1,2})(?:-(\d{1,2}))?(?!\d)/)) && +m[2] <= 12) return +m[1] + (clamp(+m[2], 1, 12) - 1) / 12 + (m[3] ? (clamp(+m[3], 1, 31) - 1) / 365 : 0);
        if ((m = t.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{3,4})/))) return +m[3] + (clamp(+m[2], 1, 12) - 1) / 12 + (clamp(+m[1], 1, 31) - 1) / 365;
        if ((m = t.match(/^(\d{1,2})[/.](\d{3,4})$/))) return +m[2] + (clamp(+m[1], 1, 12) - 1) / 12;
        if ((m = t.match(/^([IVXL]{1,6}|\d{1,2})\s?(?:e|ème|eme|er)?\s+(?:siècle|siecle|s\.)/i))) { const n = /^\d/.test(m[1]) ? +m[1] : roman(m[1].toUpperCase()); return n >= 1 && n <= 21 ? (n - 1) * 100 : null; }
        if ((m = t.match(/^([IVXL]{2,6})e$/))) return (roman(m[1]) - 1) * 100;
        if ((m = t.match(/(?:^|[^\d])(-?\d{3,4})(?!\d)/))) { const y = +m[1]; return y >= -3000 && y <= 3000 ? y : null; }
        return null;
    }
    const r2 = v => Math.round(v * 100) / 100;

    /* ═════════ Les réglages : ceux qui manquent ont une valeur par défaut ═════════ */
    const CALCS = ['n', 'pct', 'per100', 'base100', 'cumul', 'avg'], GAPS = ['smooth', 'hold', 'empty'];
    /** un vieux diagramme (barrace, bubblemove) sans o.course : ses propres réglages (top, cumul) valent */
    function courseOf(spec) {
        const o = obj(spec?.o), c = obj(o.course);
        return {sources: (Array.isArray(c.sources) ? c.sources : []).filter(s => s && typeof s === 'object').slice(0, MAX_SOURCES).map((s, i) => ({...s, id: str(s.id, 40) || 's' + (i + 1), type: ['tree', 'list', 'ask', 'table', 'diagram'].includes(s.type) ? s.type : 'table', label: str(s.label, 120), meta: obj(s.meta)})),
            show: c.show === 'split' ? 'split' : 'one', dir: ['row', 'col'].includes(c.dir) ? c.dir : '', calc: CALCS.includes(c.calc) ? c.calc : (o.cumul && !o.course ? 'cumul' : 'n'),
            window: clamp(num(c.window) || 10, 1, 200), gap: GAPS.includes(c.gap) ? c.gap : 'smooth', top: clamp(Math.round(num(c.top) || num(o.top) || 10), 1, 60),
            order: c.order === 'fixed' ? 'fixed' : 'rank', merge: !!c.merge && spec?.kind !== 'bubblemove', colorBy: c.colorBy === 'src' && spec?.kind !== 'bubblemove' ? 'src' : 'key', from: yearOf(c.from), to: yearOf(c.to), hide: Array.isArray(c.hide) ? c.hide.map(x => str(x, 160)) : []};
    }
    const EASE = {__proto__: null, none: 'none', linear: 'none', in: 'in', out: 'out', both: 'both', inout: 'both', smooth: 'both'}, OVER = ['slide', 'snap', 'slow'];
    function motionOf(m) {
        m = obj(m);
        return {...m, dur: clamp(num(m.dur) || 20, 1, 600), ease: EASE[m.ease] || 'none', enter: str(m.enter, 20) || 'bottom', exit: str(m.exit, 20) || 'bottom',
            overtake: OVER.includes(m.overtake) ? m.overtake : 'slide', hold: clamp(Number.isFinite(num(m.hold)) ? num(m.hold) : 0, 0, 60),
            slow: (Array.isArray(m.slow) ? m.slow : []).map(s => ({from: yearOf(s?.from), to: yearOf(s?.to), k: clamp(num(s?.k) || 1, .1, 20)})).filter(s => s.from !== null && s.to !== null && s.to > s.from).slice(0, 20),
            bubbles: (Array.isArray(m.bubbles) ? m.bubbles : []).filter(b => b && typeof b === 'object')};
    }
    /** la durée totale, en secondes : la lecture puis l'arrêt sur la dernière image */
    const total = m => { m = motionOf(m); return m.dur + m.hold; };

    /* ═════════ La table : lignes → courbes, calculs, années manquantes ═════════ */
    /** l'écart le plus courant entre deux années connues */
    function stepOf(series) {
        const n = new Map(); series.forEach(s => { for (let i = 1; i < s.pts.length; i++) { const d = r2(s.pts[i][0] - s.pts[i - 1][0]); if (d > 0) n.set(d, (n.get(d) || 0) + 1); } });
        let best = 0, d0 = 1; n.forEach((c, d) => { if (c > best || (c === best && d < d0)) { best = c; d0 = d; } }); return d0;
    }
    /** la valeur d'une courbe à l'année y : {v, computed, missing} ou null (rien à montrer) */
    function valueAt(pts, y, gap = 'smooth', step = 1) {
        const n = pts.length; if (!n || y < pts[0][0] - EPS) return null;
        let lo = 0, hi = n - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (pts[m][0] <= y + EPS) lo = m; else hi = m - 1; }
        const [a, va] = pts[lo]; if (Math.abs(a - y) <= EPS) return {v: va, computed: false, missing: false};
        const wide = step * 1.5;
        if (lo === n - 1) { const far = y - a > wide; return far && gap === 'empty' ? null : {v: va, computed: true, missing: far}; }
        const [b, vb] = pts[lo + 1], far = b - a > wide;
        if (far && gap === 'empty') return y - a <= step / 2 ? {v: va, computed: true, missing: false} : null;
        if (far && gap === 'hold') return y > b - step ? {v: va + (vb - va) * (y - b + step) / step, computed: true, missing: true} : {v: va, computed: true, missing: true};
        return {v: va + (vb - va) * (y - a) / (b - a), computed: true, missing: far};
    }
    /** les années où une courbe a un vrai chiffre, réunies et rangées */
    const knots = list => [...new Set(list.flatMap(s => s.pts.map(p => p[0])))].sort((a, b) => a - b);
    const sumAt = (list, y, gap, step) => list.reduce((t, s) => t + Math.max(0, valueAt(s.pts, y, gap, step)?.v || 0), 0);
    /** 🧮 rendre comparable : la même courbe en %, pour 100 habitants, base 100, total qui s'ajoute, moyenne sur plusieurs années */
    function calcPts(s, C, ctx) {
        const p = s.pts; if (!p.length) return p;
        if (C.calc === 'cumul') { let t = 0; return p.map(([y, v]) => [y, r2(t += v)]); }
        if (C.calc === 'base100') { const b = p.find(x => x[1] > 0); return b ? p.filter(x => x[0] >= b[0]).map(([y, v]) => [y, v / b[1] * 100]) : []; }
        if (C.calc === 'avg') { const h = C.window / 2; let i = 0, j = 0, t = 0; return p.map(([y]) => { while (j < p.length && p[j][0] <= y + h + EPS) t += p[j++][1]; while (p[i][0] < y - h - EPS) t -= p[i++][1]; return [y, t / (j - i)]; }); }
        if (C.calc === 'pct') return ctx.knots(s).filter(y => y >= p[0][0] - EPS && y <= p[p.length - 1][0] + EPS).map(y => { const v = valueAt(p, y, C.gap, ctx.step), all = ctx.sum(s, y); return v && all > 0 ? [y, v.v / all * 100] : null; }).filter(Boolean);
        if (C.calc === 'per100') return p.map(([y, v]) => { const pop = ctx.pop(s, y); return pop > 0 ? [y, v / pop * 100] : null; }).filter(Boolean);
        return p;
    }
    /* La table est gardée tant que rien ne change. Le dessin commun recopie les lignes à chaque image : on compare donc le contenu, case par case.
     * Deux textes déjà vus se comparent presque pour rien ; relire chaque lettre coûtait l'essentiel d'une image quand il y a beaucoup de données. */
    const mem = [], NC = 14, NO = {}, dif = (a, b) => a !== b && (a === a || b === b);
    const flat = rows => { const a = []; for (const x of rows) { const r = x || NO; a.push(r.name ?? r.label, r.year, r.value, r.color, r.src, r.img, r.group, r.lat, r.lon, r.x, r.y, r.size, r.tint, r.rest); } return a; };
    function same(rows, a) {
        if (rows.length * NC !== a.length) return false;
        for (let i = 0, k = 0; i < rows.length; i++, k += NC) { const r = rows[i] || NO; if (dif(r.value, a[k + 2]) || dif(r.name ?? r.label, a[k]) || dif(r.year, a[k + 1]) || dif(r.color, a[k + 3]) || dif(r.src, a[k + 4]) || dif(r.img, a[k + 5]) || dif(r.group, a[k + 6]) || dif(r.lat, a[k + 7]) || dif(r.lon, a[k + 8]) || dif(r.x, a[k + 9]) || dif(r.y, a[k + 10]) || dif(r.size, a[k + 11]) || dif(r.tint, a[k + 12]) || dif(r.rest, a[k + 13])) return false; }
        return true;
    }
    /** build(spec) → la table (gardée tant que les lignes et les réglages ne changent pas) */
    function build(spec) {
        const rows = Array.isArray(spec?.rows) ? spec.rows : [], C = courseOf(spec), O = obj(spec?.o), c = obj(O.course), imgs = Object.entries(obj(c.imgs)).flat();
        const id = JSON.stringify([{...C, sources: 0}, C.sources.map(({recipe, meta, ...s}) => [s, {...meta, dates: 0, groups: 0}]), spec?.kind === 'bubblemove', {...c, sources: 0, imgs: 0}, O.unit, O.palette, O.pp?.hl ? 0 : O.colors]);
        const k = mem.findIndex(e => e.id === id && e.imgs.length === imgs.length && !imgs.some((v, i) => v !== e.imgs[i]) && same(rows, e.rows)); if (k >= 0) { const e = mem[k]; if (k) { mem.splice(k, 1); mem.unshift(e); } return e.t; }
        const t = build0(spec, rows, C); mem.unshift({id, imgs, rows: flat(rows), t}); if (mem.length > 12) mem.pop(); return t;
    }
    function build0(spec, rows, C) {
        const by = new Map(), srcs = new Map(C.sources.map(s => [s.id, s])), used = new Set(), bub = spec?.kind === 'bubblemove';
        rows.forEach(r => {
            if (!r || typeof r !== 'object') return; const name = str(r.name ?? r.label, 120), y = yearOf(r.year); let v = num(r.value ?? r.size); if (bub && !Number.isFinite(v) && Number.isFinite(num(r.x)) && Number.isFinite(num(r.y))) v = 1; // une bulle sans taille : toutes pareilles
            if (!name || y === null || !Number.isFinite(v)) return;
            const src = str(r.src, 40), key = (C.merge ? '' : src) + SEP + name; used.add(src);
            let e = by.get(key); if (!e) by.set(key, e = {key, name, label: name, src, i: by.size, color: '', img: '', group: '', rest: false, m: new Map()});
            e.m.set(y, (e.m.get(y) || 0) + v); if (!e.color) e.color = str(r.color, 40); if (!e.img) e.img = str(r.img, 200000); if (!e.group) e.group = str(r.group, 80); if (r.rest) e.rest = true;
            const la = num(r.lat), lo = num(r.lon); if (e.lat === undefined && Number.isFinite(la) && Number.isFinite(lo)) { e.lat = la; e.lon = lo; }
        });
        let series = [...by.values()];
        // une donnée qu'on compte (naissances, écoles ouvertes…) : une année sans ligne vaut 0, ce n'est pas un trou
        series.forEach(e => { const z = srcs.get(e.src)?.meta; if (z?.zero && num(z.step) > 0 && Number.isFinite(num(z.from)) && Number.isFinite(num(z.to))) for (let y = num(z.from), k = 0; y <= num(z.to) + EPS && k < 4000; y += num(z.step), k++) if (!e.m.has(r2(y))) e.m.set(r2(y), 0);
            e.pts = [...e.m.entries()].sort((a, b) => a[0] - b[0]); delete e.m; });
        const pops = new Set(C.sources.map(s => str(s.popOf, 40)).filter(Boolean)); // la population d'une donnée : elle divise, elle ne court pas (sauf « la montrer aussi »)
        const step = stepOf(series), all = series, same = src => all.filter(s => s.src === src);
        const many = [...used].length > 0 && [...used].every(u => same(u).length > 1);
        const kn = new Map(), pool = s => (many ? same(s.src) : all.filter(x => !(C.calc === 'per100' && pops.has(x.src)))), gk = s => (many ? s.src : '*');
        const sums = new Map(), ctx = {step, knots: s => { const k = gk(s); if (!kn.has(k)) kn.set(k, knots(pool(s))); return kn.get(k); }, sum: (s, y) => { const k = gk(s) + SEP + y; if (!sums.has(k)) sums.set(k, sumAt(pool(s), y, C.gap, step)); return sums.get(k); },
            pop: (s, y) => { const S = srcs.get(s.src), n = num(S?.pop); if (S?.popOf && srcs.has(S.popOf)) return sumAt(same(S.popOf), y, 'smooth', step); return n > 0 ? n : NaN; }};
        const noPop = C.calc === 'per100' ? [...new Set(series.filter(s => !pops.has(s.src) && !(srcs.get(s.src)?.popOf || num(srcs.get(s.src)?.pop) > 0)).map(s => srcs.get(s.src)?.label || s.src))] : [];
        const out = series.map(s => ({...s, raw: s.pts, pts: calcPts(s, C, ctx)})).filter(s => s.pts.length && !s.rest && !C.hide.includes(s.label) && !(C.calc === 'per100' && pops.has(s.src)));
        // le même nom dans deux données : on dit laquelle
        const seen = new Map(); out.forEach(s => seen.set(s.name, (seen.get(s.name) || 0) + 1)); out.forEach(s => { if (!bub && seen.get(s.name) > 1) { const l = srcs.get(s.src)?.label; if (l) s.label = `${s.name} (${l})`; } });
        out.forEach((s, i) => { s.i = i; s.max = s.pts.reduce((a, p) => Math.max(a, p[1]), 0); if (C.colorBy === 'src') s.color = str(srcs.get(s.src)?.color, 40) || s.color; });
        // la couleur : la sienne, sinon la palette dans l'ordre des plus grands (les premiers ne se ressemblent pas) ; l'image : celle de la ligne, sinon celle choisie pour ce nom
        const O = obj(spec?.o), PALS = ext.diagramRender?.PALETTES || {}, mine = !O.pp?.hl && Array.isArray(O.colors) ? O.colors.filter(c => /^#[0-9a-f]{3,8}$/i.test(String(c))) : [], pal = mine.length ? mine : PALS[O.palette] || PALS.vive || ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7', '#9c755f'];
        // des bulles faites de plusieurs données : le premier est celui de la taille (sinon celui de la hauteur), jamais un mélange d'unités ; une couleur par nom
        const ax = obj(obj(O.course).axes), ids = [...new Set(out.map(s => s.src))], lead = bub && ids.length > 1 ? [ax.size === '' ? null : ax.size ?? ids[2], ax.y ?? ids[1], ids[0]].find(x => ids.includes(x)) : undefined;
        const big = [...out].sort((a, b) => b.max - a.max || a.i - b.i), rankOf = new Map(); if (lead !== undefined) [...big.filter(s => s.src === lead), ...out].forEach(s => { if (!rankOf.has(s.name)) rankOf.set(s.name, rankOf.size); });
        const imgs = obj(obj(O.course).imgs), cols = obj(obj(O.course).cols); big.forEach((s, k0) => { const k = rankOf.get(s.name) ?? k0; if (C.colorBy !== 'src' && /^#[0-9a-f]{6}$/i.test(String(cols[s.name] || ''))) s.color = cols[s.name]; s.own = /^#[0-9a-f]{3,8}$/i.test(s.color) ? s.color : ''; if (!s.own) s.color = pal[k % pal.length]; if (!s.img && typeof imgs[s.name] === 'string') s.img = imgs[s.name]; });
        const ys = knots(out), from = C.from ?? (ys.length ? ys[0] : NaN), to = C.to ?? (ys.length ? ys[ys.length - 1] : NaN);
        const units = [...new Set(C.sources.map(s => str(s.meta.unit, 60)).filter(Boolean))], u0 = str(spec?.o?.unit, 60) || (units.length === 1 ? units[0] : '');
        const unit = {pct: '%', per100: T('pour 100 habitants'), base100: T('base 100')}[C.calc] || u0;
        const table = {series: out, from, to: to > from ? to : from, years: ys.filter(y => y >= from - EPS && y <= to + EPS), step, unit, unit0: u0, calc: C.calc, gap: C.gap, top: C.top, order: C.order, window: C.window, noPop, rest: C.calc === 'pct' || C.calc === 'n' || C.calc === 'cumul' ? series.filter(s => s.rest).map(s => ({...s, raw: s.pts, pts: calcPts(s, C, ctx)})) : [], own: many && used.size > 1,
            max: out.reduce((a, s) => Math.max(a, s.max), 0), sources: C.sources, cfg: C, holes: out.some(s => s.pts.some((p, i) => i && p[0] - s.pts[i - 1][0] > step * 1.5))};
        if (lead !== undefined) table.ranked = out.filter(s => s.src === lead);
        if (C.order === 'fixed') [...out].sort((a, b) => b.max - a.max || a.i - b.i).slice(0, C.top).sort((a, b) => a.i - b.i).forEach((s, k) => { s.fixed = k; });
        table.split = C.show === 'split' && used.size > 1 ? [...used].filter(u => out.some(s => s.src === u)).slice(0, MAX_SPLIT).map(u => { const l = out.filter(s => s.src === u).map(s => ({...s, label: s.name})), S = srcs.get(u), t2 = {...table, series: l, rest: table.rest.filter(s => s.src === u), max: l.reduce((a, s) => Math.max(a, s.max), 0), label: S?.label || '', src: u, unit: table.calc === 'n' || table.calc === 'cumul' || table.calc === 'avg' ? str(S?.meta?.unit, 60) || u0 : unit, split: null, ranked: null};
            if (C.order === 'fixed') { t2.series = l.map(s => ({...s, fixed: undefined})); [...t2.series].sort((a, b) => b.max - a.max || a.i - b.i).slice(0, C.top).sort((a, b) => a.i - b.i).forEach((s, k) => { s.fixed = k; }); } return t2; }) : null;
        table.splitMore = C.show === 'split' ? Math.max(0, used.size - MAX_SPLIT) : 0;
        return table;
    }

    /* ═════════ Du temps à l'année ═════════ */
    const easeF = {none: x => x, in: x => x * x * (3 - x) / 2, out: x => { const z = 1 - x; return 1 - z * z * (3 - z) / 2; }, both: x => x * x * (3 - 2 * x)};
    /** les tranches d'années, avec leur poids (un ralenti ×2 prend deux fois plus de temps) */
    function pieces(table, m) {
        const cuts = [...new Set([table.from, table.to, ...m.slow.flatMap(s => [s.from, s.to])])].filter(y => y >= table.from && y <= table.to).sort((a, b) => a - b); let t = 0;
        const list = []; for (let i = 1; i < cuts.length; i++) { const a = cuts[i - 1], b = cuts[i], k = m.slow.reduce((x, s) => (s.from <= a + EPS && s.to >= b - EPS ? x * s.k : x), 1), w = (b - a) * k; list.push({a, b, k, w0: t, w}); t += w; }
        return {list, t: t || 1};
    }
    function yearAt(table, t, motion) {
        const m = motionOf(motion); if (!(table.to > table.from)) return table.to;
        const x = clamp(num(t) * (m.dur + m.hold) / m.dur, 0, 1), P = pieces(table, m), w = easeF[m.ease](x) * P.t;
        const p = P.list.find(q => w <= q.w0 + q.w + 1e-12) || P.list[P.list.length - 1]; return clamp(p.a + (w - p.w0) / p.k, table.from, table.to);
    }
    /** l'instant (0 à 1) où l'on passe à cette année */
    function tOf(table, year, motion) { const m = motionOf(motion); if (!(table.to > table.from) || year <= table.from) return 0; let a = 0, b = m.dur / (m.dur + m.hold); if (year >= table.to) return b; for (let i = 0; i < 40; i++) { const c = (a + b) / 2; if (yearAt(table, c, m) < year) a = c; else b = c; } return (a + b) / 2; }

    /* ═════════ L'instant : valeurs, rangs qui glissent, premier ═════════ */
    const cMem = new WeakMap();
    /** 🏃 les noms qui peuvent être à l'écran entre les années a et b. Entre deux dates connues une courbe monte, descend ou s'arrête, sans détour :
     *  qui reste sous les (top + 2) premiers n'y entre pas. Avec des milliers de noms, une image ne regarde qu'une poignée d'entre eux ; le résultat est le même. */
    function near(table, a, b) {
        const L = table.ranked || table.series; if (L.length <= 80) return L;
        let M = cMem.get(table); if (!M) cMem.set(table, M = {ys: [...new Set([table.from, ...table.years, table.to])].sort((p, q) => p - q), parts: []});
        const ys = M.ys, n = ys.length; if (n < 2) return L; const val = (s, y) => valueAt(s.pts, y, table.gap, table.step)?.v || 0;
        const part = k => { if (M.parts[k]) return M.parts[k]; const p = ys[k], q = ys[k + 1], z = q - (q - p) * 1e-3, V = L.map(s => { const v = [val(s, p), val(s, q)]; if (table.gap === 'empty') v.push(val(s, z)); return {s, lo: Math.min(...v), hi: Math.max(...v)}; });
            const min = V.map(x => x.lo).sort((x, y) => y - x)[table.top + 1] || 0; return (M.parts[k] = V.filter(x => x.hi >= min - EPS).map(x => x.s)); };
        let i = 0; while (i < n - 2 && ys[i + 1] < a - EPS) i++; let j = i; while (j < n - 2 && ys[j + 1] < b + EPS) j++;
        if (i === j) return part(i); const all = new Set(); for (let k = i; k <= j; k++) part(k).forEach(s => all.add(s)); return [...all];
    }
    const order = (table, y, list = near(table, y, y)) => list.map(s => ({s, r: valueAt(s.pts, y, table.gap, table.step)})).filter(x => x.r && (x.r.v > 0 || x.s.fixed !== undefined)).sort((p, q) => q.r.v - p.r.v || p.s.i - q.s.i);
    function atYear(table, y, motion) {
        const m = motionOf(motion), top = table.top; y = clamp(num(y), table.from, table.to);
        const half = table.order === 'fixed' || m.overtake === 'snap' ? 0 : (table.to - table.from) / m.dur * (m.overtake === 'slow' ? .8 : .35), list = near(table, y - half, y + half), now = order(table, y, list); let rows;
        if (table.order === 'fixed') rows = table.series.filter(s => s.fixed !== undefined).map(s => { const r = valueAt(s.pts, y, table.gap, table.step); return {s, r: r || {v: 0, computed: false, missing: true, none: true}, rank: s.fixed, alpha: r ? 1 : .25}; });
        else {
            // le rang glissant : la moyenne des rangs autour de y, sur 0,7 s de film (rien n'est accumulé d'une image à l'autre)
            const S = 8, acc = new Map(), n1 = now.length;
            now.forEach((x, k) => acc.set(x.s, {x, k, sum: 0, w: 0, d: 0}));
            for (let j = -S; j <= S; j++) { if (!half && j) continue; const w = 1 - Math.abs(j) / (S + 1), yy = clamp(y + half * j / S, table.from, table.to), l = j ? order(table, yy, list) : now, pos = new Map(l.map((q, k) => [q.s, k])); acc.forEach((e, s) => { const q = Math.min(pos.has(s) ? pos.get(s) : n1, top + 1); e.sum += w * q; e.w += w; e.d += Math.sign(j) * q; }); }
            rows = [...acc.values()].map(e => ({s: e.x.s, r: e.x.r, rank: e.w ? e.sum / e.w : e.k, k: e.k, going: e.d > 0 ? 'out' : 'in'})).map(e => ({...e, alpha: clamp(top - e.rank, 0, 1)})).filter(e => e.alpha > .001).sort((p, q) => p.rank - q.rank || p.k - q.k);
        }
        const out = rows.map(({s, r, rank, alpha, going}) => ({key: s.key, name: s.name, label: s.label, src: s.src, group: s.group, value: r.v, rank, alpha, ...(going ? {going} : {}), color: s.color, img: s.img, i: s.i, computed: !!r.computed, missing: !!r.missing, none: !!r.none, lat: s.lat, lon: s.lon}));
        let leader = null; if (now.length && !table.split) { /* un dessin par donnée : chacun a son premier, il n'y en a pas un pour tous */ const L = now[0]; leader = {key: L.s.key, label: L.s.label, value: L.r.v, color: L.s.color, img: L.s.img, i: L.s.i, computed: L.r.computed, since: leaderSince(table, y)}; }
        const span = (table.to - table.from) / m.dur * 3; // une bulle reste trois secondes à l'écran
        const bubbles = m.bubbles.map(b => ({...b, at: yearOf(b.at), text: str(b.text, 300)})).filter(b => b.at !== null && b.text && y >= b.at - EPS && y <= b.at + span + EPS).map(b => ({...b, alpha: clamp(Math.min((y - b.at) / (span * .12) + .15, (b.at + span - y) / (span * .15) + .05), 0, 1)}));
        return {year: y, rows: out, leader, bubbles, computed: out.some(r => r.computed), missing: out.some(r => r.missing && !r.none)};
    }
    const at = (table, t, motion) => { const m = motionOf(motion); return {...atYear(table, yearAt(table, t, m), m), t: clamp(num(t), 0, 1)}; };

    /* ═════════ Les passages en tête ═════════ */
    const oMem = new WeakMap();
    function overtakes(table) {
        if (oMem.has(table)) return oMem.get(table);
        if (table.split) { const l = table.split.flatMap(overtakes).sort((a, b) => a.year - b.year); oMem.set(table, l); return l; } // un dessin par donnée : les passages en tête de chacun
        const out = [], ys = table.years.length ? [...new Set([table.from, ...table.years, table.to])].sort((a, b) => a - b) : [];
        const head = y => { let b = null; for (const s of near(table, y, y)) { const r = valueAt(s.pts, y, table.gap, table.step); if (r && r.v > 0 && (!b || r.v > b.v || (r.v === b.v && s.i < b.s.i))) b = {s, v: r.v}; } return b; };
        const push = (y, h, p) => out.push({year: r2(y), key: h.s.key, label: h.s.label, color: h.s.color, value: h.v, prev: p?.s.key || '', prevLabel: p?.s.label || ''});
        const dig = (a, ha, b, hb, d) => { // entre deux années : où le premier change (par moitiés)
            if ((ha?.s || null) === (hb?.s || null)) return; if (d <= 0 || b - a < .02) { if (hb) push(b, hb, ha); return; }
            const c = (a + b) / 2, hc = head(c); dig(a, ha, c, hc, d - 1); dig(c, hc, b, hb, d - 1); };
        let prev = null, py = ys[0]; ys.forEach((y, i) => { const h = head(y); if (!i) { if (h) push(y, h, null); } else dig(py, prev, y, h, 12); prev = h; py = y; });
        oMem.set(table, out); return out;
    }
    const leaderSince = (table, y) => { let v = table.from; for (const o of overtakes(table)) { if (o.year <= y + EPS) v = o.year; else break; } return v; };

    /* ═════════ Donner une date et une forme à tout : lignes d'une liste, tableau collé, autre diagramme ═════════ */
    /** 📅 les colonnes qui peuvent servir de date : [{key, label, n, ratio, from, to}], la meilleure d'abord */
    function dateFields(fields, rows) {
        const L = (rows || []).slice(0, 3000); if (!L.length) return [];
        return (fields || []).map((f, k) => { let n = 0, a = Infinity, b = -Infinity, full = 0; const isNum = f.type === 'number';
            L.forEach(r => { let v = r?.[f.key]; if (Array.isArray(v)) v = v[0]; if (v === '' || v == null) return; full++; const txt = String(v).trim();
                if (f.type !== 'date' && !/^-?\d{3,4}(?:$|[-–/ .])|^\d{1,2}[/.]\d{1,2}[/.]\d{4}|siècle|^années/i.test(txt)) return; const y = yearOf(v); if (y === null || (f.type !== 'date' && (y < 500 || y > 2100))) return; n++; a = Math.min(a, y); b = Math.max(b, y); });
            const named = /ann[ée]e|date|ouvert|construi|ferm|naiss|d[ée]c[èe]s|cr[ée]|fond|d[ée]but|fin|mise en service|inscri|class/i.test(`${f.key} ${f.label || ''}`) || f.type === 'date';
            return {key: f.key, label: f.label || f.key, n, full, ratio: full ? n / full : 0, from: a, to: b, named, isNum, k}; })
            .filter(c => c.n >= 2 && c.ratio >= .6 && (c.named || (!c.isNum && c.ratio >= .9)) && c.to > c.from)
            .sort((p, q) => (q.named - p.named) || (q.n - p.n) || (p.k - q.k)).map(({k, isNum, ...c}) => c);
    }
    /** des lignes [{y, end?, key, v}] → les lignes de la course : une valeur par pas d'années et par nom
     *  agg : n (combien), sum, avg, open (combien existent cette année-là, entre leur début et leur fin) */
    function aggregate(items, {step = 0, agg = 'n', max = 60, others = ''} = {}) {
        const L = (items || []).filter(x => x && Number.isFinite(x.y) && x.key != null && x.key !== '');
        if (!L.length) return {rows: [], meta: {step: 1, zero: agg !== 'avg', from: NaN, to: NaN}, keys: 0, n: 0};
        let a = Infinity, b = -Infinity; L.forEach(x => { a = Math.min(a, x.y); b = Math.max(b, Number.isFinite(x.end) && agg === 'open' ? x.end : x.y); });
        const span = b - a; step = step > 0 ? step : span <= 40 ? 1 : span <= 120 ? 5 : span <= 500 ? 10 : 50;
        const f = y => Math.floor(y / step + EPS) * step, cells = new Map(), tot = new Map();
        const add = (k, y, v) => { let c = cells.get(k); if (!c) cells.set(k, c = new Map()); const e = c.get(y) || [0, 0]; e[0] += v; e[1]++; c.set(y, e); };
        L.forEach(x => { const k = String(x.key), v = agg === 'n' || agg === 'open' ? 1 : num(x.v); if (!Number.isFinite(v)) return; tot.set(k, (tot.get(k) || 0) + Math.abs(v));
            if (agg === 'open') { const e = Number.isFinite(x.end) ? x.end : b; for (let y = f(x.y), i = 0; y <= e + EPS && i < 2000; y += step, i++) add(k, y, 1); } else add(k, f(x.y), v); });
        const keys = [...tot.entries()].sort((p, q) => q[1] - p[1] || String(p[0]).localeCompare(String(q[0]), 'fr')).map(x => x[0]), keep = keys.slice(0, clamp(max, 1, MAX_KEYS)), rest = keys.slice(keep.length), rows = [];
        keep.forEach(k => [...cells.get(k).entries()].sort((p, q) => p[0] - q[0]).forEach(([y, [s, n]]) => rows.push({name: k, year: String(r2(y)), value: String(r2(agg === 'avg' ? s / n : s))})));
        if (rest.length && agg !== 'avg') { const c = new Map(); rest.forEach(k => cells.get(k).forEach(([s], y) => c.set(y, (c.get(y) || 0) + s))); [...c.entries()].sort((p, q) => p[0] - q[0]).forEach(([y, v]) => rows.push({name: others || T('Autres'), year: String(r2(y)), value: String(r2(v)), rest: 1})); }
        return {rows, meta: {step, zero: agg !== 'avg', from: f(a), to: f(b)}, keys: keys.length, n: L.length};
    }
    const looksYears = l => { const ys = l.map(v => (/^\s*(?:années\s+)?-?\d{3,4}(?!\d)|siècle|^[IVX]{2,5}e$/i.test(String(v)) ? yearOf(v) : null)); return l.length >= 2 && ys.every(y => y !== null && y <= 2200) && ys.filter(y => y >= 1000).length >= l.length / 2 && new Set(ys).size >= 2; };
    /** un tableau (lignes de cases, titres en premier) → lignes de la course ; {rows, how} ou {rows: [], why} */
    function fromCells(cells) {
        const L = (cells || []).map(r => (Array.isArray(r) ? r : []).map(c => str(c, 200))).filter(r => r.some(Boolean)); if (L.length < 2) return {rows: [], why: T('Il faut au moins deux lignes.')};
        const head = L[0], body = L.slice(1), W = Math.max(...L.map(r => r.length)), rows = [], col = j => body.map(r => r[j] ?? '').filter(v => v !== ''), allNum = l => l.length > 0 && l.every(v => Number.isFinite(num(v)));
        const push = (name, y, v, color = '') => { const yy = yearOf(y), n = num(v); if (name && yy !== null && Number.isFinite(n) && rows.length < 60000) rows.push({name, year: String(y), value: String(n), ...(color ? {color} : {})}); };
        // une colonne par année : nom ¦ 1800 ¦ 1810 ¦ …
        if (looksYears(head.slice(1).filter(Boolean))) { body.forEach(r => head.forEach((h, j) => { if (j && h && r[j] !== undefined && r[j] !== '') push(r[0], h, r[j]); })); return {rows, how: 'cols'}; }
        const yc = Array.from({length: W}, (_, j) => j).filter(j => col(j).length >= body.length * .8 && looksYears([...new Set(col(j))])), yj = yc.find(j => /ann|date|year|jahr|año|ano|rok/i.test(head[j] || '')) ?? yc[0];
        if (yj === undefined) return {rows: [], why: T('Aucune colonne d’années n’a été trouvée : il faut une colonne « Année », ou une colonne par année.')};
        const txt = Array.from({length: W}, (_, j) => j).find(j => j !== yj && col(j).length && !allNum(col(j)) && !col(j).every(v => /^#[0-9a-f]{3,8}$/i.test(v))), nums = Array.from({length: W}, (_, j) => j).filter(j => j !== yj && j !== txt && allNum(col(j)));
        if (txt !== undefined && nums.length) { const cj = head.findIndex(h => /couleur|colou?r/i.test(h)); body.forEach(r => nums.length === 1 ? push(r[txt], r[yj], r[nums[0]], cj >= 0 ? r[cj] : '') : nums.forEach(j => push(`${r[txt]} · ${head[j] || j}`, r[yj], r[j]))); return {rows, how: 'long'}; }
        if (nums.length) { body.forEach(r => nums.forEach(j => push(head[j] || T('Série {n}', {n: j}), r[yj], r[j]))); return {rows, how: 'rows'}; }
        if (txt !== undefined) { const A = aggregate(body.map(r => ({y: yearOf(r[yj]), key: r[txt]}))); return {rows: A.rows, meta: A.meta, how: 'count'}; }
        return {rows: [], why: T('Aucune colonne de chiffres n’a été trouvée.')};
    }
    /** 🎞 un diagramme déjà fait → lignes de la course ; {ok, rows, meta?, how} ou {ok: false, why} */
    function fromSpec(spec) {
        const rows = (Array.isArray(spec?.rows) ? spec.rows : []).filter(r => r && typeof r === 'object'), ser = Array.isArray(spec?.series) && spec.series.length ? spec.series : [{name: ''}];
        const no = why => ({ok: false, rows: [], why}), yes = (out, x = {}) => (out.length >= 2 && new Set(out.map(r => yearOf(r.year))).size >= 2 ? {ok: true, rows: out, ...x} : no(T('Il faut au moins deux années différentes.')));
        if (!rows.length) return no(T('Ce diagramme n’a pas de chiffres.'));
        if (KINDS.includes(spec.kind) || rows.every(r => r.year !== undefined && r.value !== undefined && (r.name || r.label))) return yes(rows.map(r => ({name: r.name ?? r.label, year: r.year, value: r.value ?? r.size, ...(r.color ? {color: r.color} : {}), ...(r.img ? {img: r.img} : {}), ...(r.lat !== undefined ? {lat: r.lat, lon: r.lon} : {})})), {how: 'long'});
        const labels = rows.map(r => r.label).filter(v => v !== undefined && v !== '');
        if (labels.length && rows.some(r => r.s0 !== undefined)) {
            const val = (r, j) => { const v = num(r['s' + j]); return Number.isFinite(v) ? v : null; };
            if (looksYears(labels)) { const out = []; rows.forEach(r => ser.forEach((s, j) => { const v = val(r, j); if (v !== null) out.push({name: str(s?.name, 120) || str(spec.o?.title, 120) || T('Valeur'), year: r.label, value: String(v), ...(s?.color ? {color: s.color} : {})}); })); return yes(out, {how: 'rows'}); }
            if (looksYears(ser.map(s => s?.name || ''))) { const out = []; rows.forEach(r => ser.forEach((s, j) => { const v = val(r, j); if (v !== null) out.push({name: str(r.label, 120), year: s.name, value: String(v), ...(r.color ? {color: r.color} : {})}); })); return yes(out, {how: 'cols'}); }
        }
        // des périodes (qui était là, avec quel rôle) : combien sont là chaque année ; des dates : combien par sorte
        if (rows.some(r => r.start) && rows.some(r => r.name)) { const now = new Date().getFullYear(), A = aggregate(rows.map(r => ({y: yearOf(r.start), end: yearOf(r.end) ?? now, key: str(r.roles, 80).split(/[,;/]/)[0].trim() || T('Présents')})), {agg: 'open'}); return yes(A.rows, {how: 'open', meta: A.meta}); }
        const dk = ['date', 'year', 'when'].find(k => rows.filter(r => yearOf(r[k]) !== null).length >= Math.max(2, rows.length * .5));
        if (dk) { const gk = ['kind', 'group', 'cat', 'type'].find(k => rows.some(r => str(r[k]))), A = aggregate(rows.map(r => ({y: yearOf(r[dk]), key: gk ? str(r[gk], 80) : str(spec.o?.title, 80) || T('Événements')}))); return yes(A.rows, {how: 'count', meta: A.meta}); }
        return no(T('Ce diagramme n’a pas de dates : il compte des noms ou des catégories, sans dire l’année. Refais-le à partir de tes données avec des années, ou choisis un diagramme par année, par décennie ou par siècle.'));
    }

    /* ═════════ Un exemple (noms inventés) ═════════ */
    function sample(kind = 'barrace') {
        const N = [['MAZAUD', '#4e79a7', 45.27, 1.77], ['LACOMBE', '#f28e2b', 45.83, 1.26], ['DURAND', '#59a14f', 44.45, 1.44], ['VALOMBRE', '#e15759', 46.17, 2.4], ['MAZAUD-LACOMBE', '#b07aa1', 45.4, 3.1], ['DURAND-VALOMBRE', '#76b7b2', 44.6, 2.75]], rows = [];
        N.forEach(([name, color, lat, lon], i) => { for (let y = 1750, k = 0; y <= 1900; y += 10, k++) { const v = Math.round(6 + 5 * Math.sin(k / (2.2 + i * .35) + i * 1.3) + (i % 2 ? k * (.5 + i * .09) : (15 - k) * (.75 - i * .06))); rows.push({name, year: String(y), value: String(Math.max(1, v)), color, ...(kind === 'coursemap' ? {lat, lon} : {})}); } });
        return {kind, o: {title: T('Naissances par famille, de 1750 à 1900'), unit: T('naissances'), source: T('Exemple inventé'), course: {sources: [], show: 'one', calc: 'n', gap: 'smooth', top: 6, order: 'rank'}, motion: {dur: 20, hold: 2}}, rows};
    }

    /* ═════════ Le dessin d'un instant ═════════ */
    const FORMATS = {'16:9': [1280, 720], '1:1': [1080, 1080], '9:16': [720, 1280], '4:3': [1200, 900]};
    /** svgAt(spec, t, {format, transparent, year}) → SVG. Les chiffres « tenus à jour » sont relus avant (ext.course.resolve). */
    function svgAt(spec, t, {format = '', transparent = false, year = null, width = 0} = {}) {
        const R = ext.diagramRender, tb = build(spec), m = obj(spec?.o).motion, y = Number.isFinite(year) ? year : yearAt(tb, t, m), F = FORMATS[format] || null;
        const s = {...spec, o: {...obj(spec?.o), time: undefined, __ae: 1, __year: y, __course: {t: clamp(num(t), 0, 1), year: y, format, live: true, noYear: !!ext.courseMouvement}}}; if (transparent) s.o.bg = 'transparent';
        if (!R?.svg) { const st = atYear(tb, y, m), W = F?.[0] || 900, H = F?.[1] || 500, k = (H - 60) / Math.max(1, tb.top), e = v => String(v).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
            return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${st.rows.map(r => `<rect x="160" y="${r2(30 + r.rank * k)}" width="${r2(r.value / (tb.max || 1) * (W - 260))}" height="${r2(k * .7)}" fill="${e(r.color || '#4e79a7')}"/><text x="150" y="${r2(30 + r.rank * k + k * .4)}" text-anchor="end">${e(r.label)}</text>`).join('')}</svg>`; }
        if (!F) return ext.courseDraw?.natural ? ext.courseDraw.natural(s, width) : R.svg(s, width || undefined);
        return ext.courseDraw?.fit ? ext.courseDraw.fit(s, F, width) : R.svg({...s, o: {...s.o, width: F[0]}}, F[0]);
    }

    ext.course = Object.assign(ext.course || {}, {KINDS, FORMATS, CALCS, GAPS, MAX_SOURCES, build, at, atYear, yearAt, tOf, total, overtakes, svgAt, courseOf, motionOf, valueAt, yearOf, num, stepOf, dateFields, aggregate, fromCells, fromSpec, looksYears, sample, fold});
    if (typeof module === 'object' && module.exports) module.exports = ext.course;
})(typeof window !== 'undefined' ? window : globalThis);
