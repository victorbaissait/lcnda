/* LCNDA — 📊 Huit diagrammes de plus (ajoutés au catalogue de heritage-diagrams-render.js) :
 *  🪭 éventail de descendance · 🧬 génogramme · 🔁 consanguinité couple par couple · 👪 taille des familles par époque
 *  🧶 tresse des lignées · 🏛️ notre famille et l'Histoire · 〰️ courbes compactes (horizon) · ⚖️ comparer deux familles.
 * Chaque sorte : {icon, label, group, help, render(spec, W, fs) → {h, svg, legend, desc}, grids, options, sample, fromApp}.
 * Données de l'app : GET diagram_nouveaux1&what=base (lib/diagram_nouveaux1.php, une lecture pour les huit), et pour l'Histoire
 * la liste « Le monde autour » (GET world_events, lib/monde_autour.php : seulement les événements qui ont une source).
 * Les calculs (éventail, génogramme, coefficient F de Wright avec LCNDA_DIAGPLUS.inbreeding, tailles des familles, fils de la
 * tresse, bandes de l'horizon, indicateurs comparés) sont dans ext.diagramNouveaux1 et testés dans Node
 * (tests/test-diagramme-nouveaux1.js). Tout texte passe par esc() ; couleurs vérifiées (R.color) ; tailles et nombres bornés.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const A = () => window.LCNDA_APP;
    const K = R.KINDS;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = v => (typeof v === 'number' ? (Number.isFinite(v) ? v : 0) : R.num(v));
    const has = v => v !== '' && v != null && Number.isFinite(typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')));
    const color = (c, d) => R.color(c, d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const NF = [0, 1, 2].map(d => new Intl.NumberFormat('fr-FR', {maximumFractionDigits: d}));
    const fmt = (n, d = 1) => NF[clamp(d, 0, 2)].format(Number(n) || 0);
    const TAU = Math.PI * 2;
    const BASE_PAL = R.PALETTES.vive;
    const pal = spec => (Array.isArray(spec.o?.colors) && spec.o.colors.length ? spec.o.colors.map(c => color(c, '')).filter(Boolean) : null) || R.PALETTES[spec.o?.palette] || BASE_PAL;
    const pick = (spec, i, c) => { const p = pal(spec); return color(c, p[((i % p.length) + p.length) % p.length]); };
    const textW = (s, fs) => R.textW(s, fs);
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', rotate = 0, baseline = 'middle', style = '', op = 0} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="${baseline}" font-weight="${weight}" fill="${fill}"${op ? ` fill-opacity="${op}"` : ''}${rotate ? ` transform="rotate(${r2(rotate)} ${r2(x)} ${r2(y)})"` : ''}${style ? ` font-style="${style}"` : ''}>${esc(s)}</text>`;
    const rgb = c => { const m = String(c).match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i); if (!m) return null; let h = m[1]; if (h.length === 3) h = h.replace(/./g, x => x + x); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
    const hex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    const mix = (c1, c2, t) => { const a = rgb(c1), b = rgb(c2); if (!a || !b) return t < .5 ? c1 : c2; return hex(a.map((v, i) => v + (b[i] - v) * clamp(t, 0, 1))); };
    const contrast = c => { const a = rgb(c); if (!a) return '#1d1d1f'; return (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 150 ? '#1d1d1f' : '#ffffff'; };
    const rows = (spec, key = 'rows') => (Array.isArray(spec?.[key]) ? spec[key] : []).filter(r => r && typeof r === 'object' && !Array.isArray(r));
    const str = (v, n = 200) => (v && typeof v === 'object' ? '' : String(v ?? '')).trim().slice(0, n);
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const empty = (W, fs, msg) => { msg = i18n(msg); return {h: 60, svg: T(W / 2, 30, msg, {anchor: 'middle', size: fs, fill: '#888'}), legend: [], desc: msg}; };
    const yearOf = v => { const t = str(v, 40); if (!t) return null; const w = R.when(t, false); return w == null || !Number.isFinite(w) || Math.abs(w) > 3000 ? null : w; };
    const fold = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
    const SEX = s => { const t = fold(s); return /^(h|m|homme|male|masculin|garcon|♂)/.test(t) ? 'h' : /^(f|femme|female|feminin|fille|♀)/.test(t) ? 'f' : ''; };
    const yes = v => { const t = fold(v); return t !== '' && !/^(0|non|no|false|faux)$/.test(t); };
    const SEXCOL = {h: '#4e79a7', f: '#e15759', '': '#9aa3ad'};
    const pidAttr = v => { const n = Math.floor(num(v)); return n > 0 && n < 1e9 ? ` data-dfa-pid="${n}"` : ''; };
    const P = (cx, cy, r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const NOW = new Date().getFullYear();

    /* ── parts d'anneau et texte dans une part (comme l'éventail d'ascendance, heritage-diagram-genea.js) ── */
    function wedge(cx, cy, r0, r1, a0, a1) {
        if (a1 - a0 >= TAU - 1e-6) { const ring = r => `M${r2(cx + r)} ${r2(cy)}A${r2(r)} ${r2(r)} 0 1 1 ${r2(cx - r)} ${r2(cy)}A${r2(r)} ${r2(r)} 0 1 1 ${r2(cx + r)} ${r2(cy)}Z`; return r0 > .5 ? ring(r1) + ring(r0) : ring(r1); }
        const lg = a1 - a0 > Math.PI ? 1 : 0, [x1, y1] = P(cx, cy, r1, a0), [x2, y2] = P(cx, cy, r1, a1);
        if (r0 <= .5) return `M${r2(cx)} ${r2(cy)}L${r2(x1)} ${r2(y1)}A${r2(r1)} ${r2(r1)} 0 ${lg} 1 ${r2(x2)} ${r2(y2)}Z`;
        const [x3, y3] = P(cx, cy, r0, a1), [x4, y4] = P(cx, cy, r0, a0);
        return `M${r2(x1)} ${r2(y1)}A${r2(r1)} ${r2(r1)} 0 ${lg} 1 ${r2(x2)} ${r2(y2)}L${r2(x3)} ${r2(y3)}A${r2(r0)} ${r2(r0)} 0 ${lg} 0 ${r2(x4)} ${r2(y4)}Z`;
    }
    function wedgeText(cx, cy, r0, r1, a0, a1, lines, fs, fill) {
        lines = lines.map(s => String(s ?? '').trim()).filter(Boolean); if (!lines.length) return '';
        const am = (a0 + a1) / 2, rm = (r0 + r1) / 2, arc = rm * (a1 - a0), depth = r1 - r0, n = lines.length;
        const deg = ((am * 180 / Math.PI) % 360 + 360) % 360;
        let rot, maxW, f;
        if (arc > depth * 1.1) { rot = deg + 90; if (deg > 0 && deg < 180) rot -= 180; maxW = Math.min(arc * .9, rm * 2 * .9); f = Math.min(fs, depth * .78 / n / 1.12); }
        else { rot = deg; if (deg > 90 && deg < 270) rot += 180; maxW = depth * .9; f = Math.min(fs, arc * .78 / n / 1.12); }
        if (f < 4.5) return '';
        const [x, y] = P(cx, cy, rm, am);
        const parts = lines.map((s, i) => { const t = cut(s, maxW, f); return t ? T(x, y + (i - (n - 1) / 2) * f * 1.12, t, {size: f, anchor: 'middle', fill, weight: i === 0 ? 600 : 400}) : ''; }).join('');
        return parts ? `<g transform="rotate(${r2(rot)} ${r2(x)} ${r2(y)})">${parts}</g>` : '';
    }
    /** un axe des années (graduations) entre x0 et x1 */
    function yearAxis(lo, hi, x0, x1, y, fs, tickH = 4) {
        const tk = R.ticks(lo, hi, clamp(Math.floor((x1 - x0) / (fs * 4.2)), 2, 12)), X = v => x0 + (v - lo) / ((hi - lo) || 1) * (x1 - x0);
        let s = `<line x1="${r2(x0)}" y1="${r2(y)}" x2="${r2(x1)}" y2="${r2(y)}" stroke="currentColor" stroke-opacity=".5"/>`;
        tk.ticks.filter(v => v >= lo - 1e-9 && v <= hi + 1e-9).forEach(v => { s += `<line x1="${r2(X(v))}" y1="${r2(y)}" x2="${r2(X(v))}" y2="${r2(y + tickH)}" stroke="currentColor" stroke-opacity=".5"/>` + T(X(v), y + tickH + fs * .7, String(Math.round(v)), {size: fs * .8, anchor: 'middle', fill: '#777'}); });
        return s;
    }

    /* ═════════ 1. 🪭 Éventail de descendance ═════════ */
    const SHAPES = {half: [Math.PI, Math.PI], three: [Math.PI * .75, Math.PI * 1.5], full: [-Math.PI / 2, TAU]};
    /** les descendants (lignes id → parent) jusqu'à « gens » générations, avec la place de chacun dans l'éventail */
    function descLayout(spec) {
        const o = spec.o || {}, gens = clamp(Math.round(num(o.gens)) || 4, 1, 8);
        const list = rows(spec).slice(0, 6000).map((r, i) => ({id: str(r.id, 60) || String(i + 1), parent: str(r.parent, 60), name: str(r.name, 120), sex: SEX(r.sex), years: str(r.years, 40), pid: r.pid, i, kids: []}));
        const by = new Map(); list.forEach(n => { if (!by.has(n.id)) by.set(n.id, n); });
        const root = [...by.values()].find(n => !n.parent || !by.has(n.parent) || n.parent === n.id);
        if (!root) return {root: null, sectors: [], gens};
        by.forEach(n => { if (n !== root && n.parent && n.parent !== n.id && by.has(n.parent)) by.get(n.parent).kids.push(n); });
        const seen = new Set([root]); const sectors = [];
        const weight = (n, d) => { if (d >= gens || !n.kids.length) return 1; let w = 0; for (const k of n.kids) { if (seen.has(k)) continue; seen.add(k); k.d = d + 1; w += weight(k, d + 1); } n.w = w || 1; return n.w; };
        root.d = 0; const total = weight(root, 0);
        const equal = o.size === 'equal';
        const place = (n, a0, a1, branch) => {
            const kids = n.kids.filter(k => k.d === n.d + 1 && n.d < gens);
            const sum = kids.reduce((s, k) => s + (k.w || 1), 0) || 1; let a = a0;
            kids.forEach((k, j) => { const w = equal ? (a1 - a0) / kids.length : (a1 - a0) * (k.w || 1) / sum; const b = n === root ? j : branch; sectors.push({n: k, gen: k.d, a0: a, a1: a + w, branch: b}); place(k, a, a + w, b); a += w; });
        };
        place(root, 0, 1, 0);
        return {root, sectors, gens, total, branches: root.kids.filter(k => k.d === 1)};
    }
    function descFan(spec, W, fs) {
        const o = spec.o || {}, L = descLayout(spec);
        if (!L.root) return empty(W, fs, 'Ajoute des personnes : un numéro, le numéro du parent (vide pour la personne au centre) et le nom.');
        const shape = SHAPES[o.shape] ? o.shape : 'half', [a0, span] = SHAPES[shape];
        const depth = Math.max(1, ...L.sectors.map(s => s.gen)), kh = shape === 'half' ? 1 : shape === 'three' ? 1 + Math.SQRT1_2 : 2;
        const hMax = num(o.height) > 80 ? num(o.height) : 1e9;
        const Rm = Math.max(40, Math.min(W / 2 - 2, (hMax - (shape === 'half' ? fs * 2 : 0)) / kh)), cx = W / 2, cy = Rm + 1;
        const r0 = Rm * clamp(num(o.center) || 18, 6, 40) / 100, ring = (Rm - r0) / depth, by = o.colorBy || 'branch';
        const stroke = o.border === false ? 'none' : '#ffffff', mode = o.labels || 'name';
        const lines = n => mode === 'none' ? [] : mode === 'both' ? [n.name, n.years] : [n.name];
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null; if (av !== null) AX.sayGen(av, depth + 1); // 🎬 un anneau de plus à chaque génération (o.avance)
        let svg = '';
        for (const s of av === null ? L.sectors : L.sectors.slice().sort((a, b) => b.gen - a.gen)) { // (l'anneau qui pousse sort de derrière les autres)
            const at0 = svg.length, ri = r0 + (s.gen - 1) * ring, b0 = a0 + span * s.a0, b1 = a0 + span * s.a1;
            const fill = by === 'sex' ? mix(SEXCOL[s.n.sex], '#ffffff', .15 + (s.gen - 1) * .08) : by === 'gen' ? pick(spec, s.gen - 1) : mix(pick(spec, s.branch), '#ffffff', Math.min(.6, (s.gen - 1) * .13));
            svg += `<path data-n1d="${s.gen}" d="${wedge(cx, cy, ri, ri + ring, b0, b1)}" fill="${fill}" stroke="${stroke}" stroke-width="${s.gen > 5 ? .5 : 1}" fill-rule="evenodd"${pidAttr(s.n.pid)}><title>${esc(`${s.n.name}${s.n.years ? ' · ' + s.n.years : ''} · ${i18n('génération {n}', {n: s.gen})}`)}</title></path>`;
            svg += wedgeText(cx, cy, ri, ri + ring, b0, b1, lines(s.n), fs * (s.gen > 3 ? .85 : 1), contrast(fill));
            if (av !== null) svg = svg.slice(0, at0) + AX.ringOut(AX.prog(av, s.gen - 1, depth), cx, cy, ri, ri + ring, svg.slice(at0));
        }
        const rf = '#8882';
        svg += shape === 'full' ? `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r0)}" fill="${rf}"${pidAttr(L.root.pid)}/>` : `<path d="${wedge(cx, cy, 0, r0, a0, a0 + span)}" fill="${rf}"${pidAttr(L.root.pid)}/>`;
        if (mode !== 'none') {
            const f = Math.min(fs * 1.05, r0 / 3.2), y0 = shape === 'half' ? cy - r0 * .42 : cy;
            const l = [L.root.name, L.root.years].map(s => cut(s, r0 * 1.7, f)).filter(Boolean);
            l.forEach((s, i) => { svg += T(cx, y0 + (i - (l.length - 1) / 2) * f * 1.15, s, {size: f, anchor: 'middle', weight: i ? 400 : 700}); });
        }
        const H = shape === 'half' ? Rm + fs * 2 : shape === 'three' ? Rm * kh + 2 : Rm * 2 + 2;
        if (shape === 'half') svg += T(cx, cy + fs * 1.1, i18n('{n} descendants sur {g} générations', {n: L.sectors.length, g: depth}), {size: fs * .85, anchor: 'middle', fill: '#777'});
        const legend = by === 'sex' ? [['h', 'Homme'], ['f', 'Femme'], ['', 'Inconnu']].map(([k, l]) => ({label: i18n(l), color: SEXCOL[k]}))
            : by === 'gen' ? Array.from({length: depth}, (_, g) => ({label: i18n('Génération {n}', {n: g + 1}), color: pick(spec, g)}))
                : L.branches.slice(0, 16).map((b, j) => ({label: b.name, color: pick(spec, j)}));
        return {h: H, svg, legend, desc: i18n('Éventail de descendance de {name} : {n} descendants sur {g} générations.', {name: L.root.name, n: L.sectors.length, g: depth})};
    }
    function sampleDesc() {
        const out = [{id: '1', parent: '', name: 'Jean MAZAUD', sex: 'h', years: '1801–1870'}]; let id = 1;
        const kids = [['Pierre', 'h', 3], ['Marie', 'f', 2], ['Louis', 'h', 4], ['Rose', 'f', 1]];
        const FM = ['Antoine', 'Léon', 'Jules', 'Henri', 'Paul', 'Émile'], FF = ['Jeanne', 'Louise', 'Anna', 'Berthe', 'Lucie', 'Alice'];
        kids.forEach(([f, s, n], i) => { const me = String(++id); out.push({id: me, parent: '1', name: `${f} ${s === 'f' ? 'MAZAUD' : 'MAZAUD'}`, sex: s, years: `${1828 + i * 3}–${1890 + i * 4}`});
            for (let j = 0; j < n; j++) { const c = String(++id), cs = (i + j) % 2 ? 'f' : 'h'; out.push({id: c, parent: me, name: `${(cs === 'h' ? FM : FF)[(i + j) % 6]} ${s === 'f' ? (i ? 'DURAND' : 'LACOMBE') : 'MAZAUD'}`, sex: cs, years: `${1855 + j * 3}–`});
                for (let k = 0; k < (i + j) % 3 + 1; k++) { const g = String(++id), gs = (k + j) % 2 ? 'h' : 'f'; out.push({id: g, parent: c, name: `${(gs === 'h' ? FM : FF)[(k + i) % 6]}`, sex: gs, years: `${1882 + k * 2}–`}); } } });
        return out;
    }

    /* ═════════ 2. 🧬 Génogramme ═════════ */
    const UNION_ST = {m: 'm', mariage: 'm', marie: 'm', maries: 'm', married: 'm', u: 'u', union: 'u', 'union libre': 'u', concubinage: 'u', s: 's', separe: 's', separes: 's', separation: 's', d: 'd', divorce: 'd', divorces: 'd'};
    const ust = v => UNION_ST[fold(v)] || (/divor/.test(fold(v)) ? 'd' : /separ/.test(fold(v)) ? 's' : /libre|concub|union/.test(fold(v)) ? 'u' : 'm');
    /** les personnes, leurs générations autour de la personne choisie, l'ordre et la place de chacune */
    function genoLayout(spec, {unit = 60} = {}) {
        const o = spec.o || {}, top = o.gens === 'g4' ? -2 : -1;
        const all = new Map();
        rows(spec).slice(0, 4000).forEach((r, i) => { const id = str(r.id, 60) || String(i + 1); if (all.has(id)) return;
            all.set(id, {id, name: str(r.name, 120), sex: SEX(r.sex), years: str(r.years, 40), dead: yes(r.dead), fa: str(r.father, 60), mo: str(r.mother, 60), adopted: yes(r.adopted), twin: str(r.twin, 40), health: str(r.health, 120), still: yes(r.still), focus: yes(r.focus), pid: r.pid, i, by: yearOf(String(r.years || '').split(/[–-]/)[0])}); });
        const unions = []; const ukey = (a, b) => [a, b].sort().join('|');
        const seenU = new Map();
        const addU = (a, b, st, year) => { if (!a || !b || a === b || !all.has(a) || !all.has(b)) return; const k = ukey(a, b); if (seenU.has(k)) { if (st) seenU.get(k).st = st; return; } const u = {a, b, st: st || 'm', year: str(year, 20), k}; seenU.set(k, u); unions.push(u); };
        rows(spec, 'unions').slice(0, 2000).forEach(u => addU(str(u.a, 60), str(u.b, 60), ust(u.status), u.year));
        all.forEach(p => { if (p.fa && p.mo) addU(p.fa, p.mo, '', ''); });
        const focus = [...all.values()].find(p => p.focus) || all.values().next().value;
        if (!focus) return {people: [], unions: [], focus: null};
        const spouses = id => unions.filter(u => u.a === id || u.b === id).map(u => (u.a === id ? u.b : u.a));
        const kidsOf = id => [...all.values()].filter(p => p.fa === id || p.mo === id);
        // qui entre dans le dessin : les ancêtres jusqu'en haut, tous leurs descendants jusqu'aux enfants de la personne, les conjoints
        const lvl = new Map([[focus.id, 0]]);
        let frontier = [focus.id];
        for (let L = 0; L > top; L--) { const next = []; frontier.forEach(id => { const p = all.get(id); [p.fa, p.mo].forEach(x => { if (x && all.has(x) && !lvl.has(x)) { lvl.set(x, L - 1); next.push(x); } }); }); frontier = next; }
        const tops = [...lvl.entries()].filter(([, L]) => L === top).map(([id]) => id);
        const stack = tops.map(id => [id, top]);
        const walked = new Set();
        while (stack.length && lvl.size < 160) { const [id, L] = stack.pop(); if (L >= 1 || walked.has(id)) continue; walked.add(id); for (const k of kidsOf(id)) { if (!lvl.has(k.id)) lvl.set(k.id, L + 1); if (lvl.get(k.id) === L + 1) stack.push([k.id, L + 1]); } }
        [...lvl.entries()].forEach(([id, L]) => { if (lvl.size >= 160) return; spouses(id).forEach(s => { if (!lvl.has(s) && lvl.size < 160) lvl.set(s, L); }); });
        // l'ordre de chaque rangée : les enfants sous leurs parents, chacun suivi de ses conjoints venus d'ailleurs
        const levels = []; for (let L = top; L <= 1; L++) levels.push(L);
        const inSet = id => lvl.has(id);
        const hasParents = p => (p.fa && inSet(p.fa) && lvl.get(p.fa) === lvl.get(p.id) - 1) || (p.mo && inSet(p.mo) && lvl.get(p.mo) === lvl.get(p.id) - 1);
        const order = new Map(); const rowsOf = {};
        const byBirth = (x, y) => (x.by ?? 9999) - (y.by ?? 9999) || x.i - y.i;
        // les conjoints venus d'ailleurs (sans parents dans le dessin) : à gauche du premier enfant d'une fratrie, à droite des autres
        const placeWithSpouses = (row, id, L, left = false) => { if (row.includes(id)) return; const sp = spouses(id).filter(s => inSet(s) && lvl.get(s) === L && !hasParents(all.get(s)) && !row.includes(s));
            if (sp.length >= 2) row.push(sp[0], id, ...sp.slice(1)); else if (left) row.push(...sp, id); else row.push(id, ...sp); }; // remariage : un conjoint de chaque côté
        levels.forEach((L, li) => {
            const row = [];
            if (li === 0) { const tp = [...lvl.keys()].filter(id => lvl.get(id) === L).map(id => all.get(id)).sort(byBirth);
                // en haut : le côté du père d'abord, puis celui de la mère ; les hommes d'abord
                const anc = (y, d) => { const p = all.get(y); if (!y || !p || d > 3) return []; return [y, ...anc(p.fa, d + 1), ...anc(p.mo, d + 1)]; };
                const pat = new Set(anc(focus.fa, 0)), side = id => (pat.has(id) ? 0 : 1);
                tp.sort((x, y) => side(x.id) - side(y.id) || (x.sex === 'h' ? 0 : 1) - (y.sex === 'h' ? 0 : 1) || byBirth(x, y)).forEach(p => placeWithSpouses(row, p.id, L));
            } else {
                const prev = rowsOf[levels[li - 1]];
                const parentUnits = []; prev.forEach(id => { const u = unions.filter(u2 => (u2.a === id || u2.b === id) && prev.includes(u2.a) && prev.includes(u2.b)); u.forEach(x => { if (!parentUnits.includes(x)) parentUnits.push(x); }); parentUnits.push(id); });
                const unitIdx = new Map(); parentUnits.forEach((u, k) => { if (!unitIdx.has(u)) unitIdx.set(u, k); });
                const kidsHere = [...lvl.keys()].filter(id => lvl.get(id) === L).map(id => all.get(id)).filter(hasParents);
                const unitOf = p => { const u = unions.find(x => (x.a === p.fa && x.b === p.mo) || (x.a === p.mo && x.b === p.fa)); return u && unitIdx.has(u) ? u : (unitIdx.has(p.fa) ? p.fa : p.mo); };
                const groups = new Map(); kidsHere.forEach(p => { const u = unitOf(p); if (!groups.has(u)) groups.set(u, []); groups.get(u).push(p); });
                [...groups.keys()].sort((x, y) => (unitIdx.get(x) ?? 0) - (unitIdx.get(y) ?? 0)).forEach(u => {
                    const g = groups.get(u).sort(byBirth), k = unitIdx.get(u) ?? 0;
                    // un enfant marié à quelqu'un d'une famille plus loin à droite passe en dernier (et l'inverse en premier)
                    const pull = p => { const sp = spouses(p.id).map(s => all.get(s)).find(s => s && hasParents(s) && lvl.get(s.id) === L); if (!sp) return 0; const ks = unitIdx.get(unitOf(sp)) ?? k; return ks > k ? 1 : ks < k ? -1 : 0; };
                    g.sort((x, y) => pull(x) - pull(y)).forEach((p, j) => placeWithSpouses(row, p.id, L, j === 0 && g.length > 1));
                });
                [...lvl.keys()].filter(id => lvl.get(id) === L && !row.includes(id)).forEach(id => placeWithSpouses(row, id, L));
            }
            rowsOf[L] = row; row.forEach((id, k) => order.set(id, k));
        });
        // les places : de bas en haut, les parents au-dessus de leurs enfants, sans chevauchement
        const X = new Map(), gap = unit;
        for (let li = levels.length - 1; li >= 0; li--) {
            const L = levels[li], row = rowsOf[L]; let prevX = -Infinity, prevId = null;
            row.forEach(id => {
                const p = all.get(id); let want = null;
                const ks = (rowsOf[L + 1] || []).filter(k => { const c = all.get(k); return c.fa === id || c.mo === id; }).map(k => X.get(k));
                if (ks.length) { const mid = (Math.min(...ks) + Math.max(...ks)) / 2; const sp = spouses(id).find(s => row.includes(s) && (rowsOf[L + 1] || []).some(k => { const c = all.get(k); return (c.fa === id && c.mo === s) || (c.mo === id && c.fa === s); }));
                    want = sp ? (row.indexOf(sp) > row.indexOf(id) ? mid - gap / 2 : mid + gap / 2) : mid; }
                const isSpouse = prevId && spouses(id).includes(prevId);
                const minX = prevX + (isSpouse || !prevId ? gap : gap * 1.25);
                const x = want == null ? (prevX === -Infinity ? 0 : minX) : Math.max(want, minX);
                X.set(id, x); prevX = x; prevId = id; void p;
            });
        }
        const xs = [...X.values()], minX = Math.min(...xs);
        X.forEach((v, k) => X.set(k, v - minX));
        const people = [...lvl.keys()].map(id => ({...all.get(id), level: lvl.get(id), x: X.get(id), self: id === focus.id}));
        const ids = new Set(people.map(p => p.id));
        const us = unions.filter(u => ids.has(u.a) && ids.has(u.b) && lvl.get(u.a) === lvl.get(u.b));
        return {people, unions: us, focus, levels, span: Math.max(0, ...people.map(p => p.x)), top};
    }
    function genogram(spec, W, fs) {
        const o = spec.o || {}, unit = 60, G = genoLayout(spec, {unit});
        if (!G.focus) return empty(W, fs, 'Ajoute des personnes : un numéro, le nom, le sexe, le père et la mère (leurs numéros).');
        const showHealth = o.health !== false, showYears = o.years !== false;
        const k = Math.min(1.8, (W - fs * 2) / Math.max(unit, G.span + unit)), s = clamp(unit * k * .26, 6, 20), ox = (W - G.span * k) / 2;
        // le nombre de couples d'une personne (2e, 3e couple : un trait plus bas) ; les noms passent sous le trait le plus bas de la rangée
        const deep = new Map(); G.unions.forEach(u => { const n = Math.max(deep.get(u.a) || 0, deep.get(u.b) || 0); u.n = n; deep.set(u.a, n + 1); deep.set(u.b, n + 1); });
        const lvDeep = new Map(); G.people.forEach(p => lvDeep.set(p.level, Math.max(lvDeep.get(p.level) || 0, deep.get(p.id) || 0)));
        const maxDeep = Math.max(0, ...lvDeep.values()), labTop = s + 8 + maxDeep * 7;
        const rowH = s * 2 + labTop + fs * 3.4 + (showHealth ? fs : 0), y0 = s + 4;
        const pos = new Map(G.people.map(p => [p.id, {x: ox + p.x * k, y: y0 + (p.level - G.top) * rowH, p}]));
        let lines = '', syms = '', labels = '';
        const sw = 1.6, ln = (x1, y1, x2, y2, extra = '') => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="currentColor" stroke-width="${sw}"${extra}/>`;
        // les couples : un trait sous les deux symboles (plus bas pour un 2e, 3e couple)
        const uY = new Map();
        G.unions.forEach(u => { const A1 = pos.get(u.a), B1 = pos.get(u.b), n = u.n || 0;
            const y = A1.y + s + 6 + n * 7, xa = A1.x, xb = B1.x, dash = u.st === 'u' ? ' stroke-dasharray="5 4"' : '';
            lines += `<g data-union="${u.st}">${ln(xa, A1.y + s, xa, y, dash)}${ln(xb, B1.y + s, xb, y, dash)}${ln(xa, y, xb, y, dash)}`;
            const mx = (xa + xb) / 2, sx0 = Math.min(xa, xb) + Math.abs(xb - xa) * .28; // les barres de séparation : à côté du trait des enfants
            if (u.st === 's' || u.st === 'd') lines += ln(sx0 - 3, y + 6, sx0 + 3, y - 6, ` data-slash="${u.st}"`);
            if (u.st === 'd') lines += ln(sx0 + 3, y + 6, sx0 + 9, y - 6, ' data-slash="d"');
            if (u.year && Math.abs(xb - xa) - s * 2 > textW(u.year, fs * .72) + 4) lines += T(mx, y - fs * .5, u.year, {size: fs * .72, anchor: 'middle', fill: '#777'});
            lines += '</g>'; uY.set(u, {x: mx, y}); });
        // les enfants : un trait de fratrie, puis un trait par enfant (pointillé : adopté ; jumeaux : traits qui se rejoignent)
        const groups = new Map();
        G.people.forEach(c => { if (!pos.has(c.fa) && !pos.has(c.mo)) return; if (c.level <= G.top) return;
            const u = G.unions.find(x => (x.a === c.fa && x.b === c.mo) || (x.a === c.mo && x.b === c.fa));
            const key = u ? 'u' + u.k : 'p' + (pos.has(c.fa) ? c.fa : c.mo); if (!groups.has(key)) groups.set(key, {u, solo: u ? null : (pos.has(c.fa) ? c.fa : c.mo), kids: []}); groups.get(key).kids.push(c); });
        groups.forEach(g => {
            const from = g.u ? uY.get(g.u) : {x: pos.get(g.solo).x, y: pos.get(g.solo).y + s};
            const kids = g.kids.map(c => pos.get(c.id)), ky = kids[0].y - s - fs * .9;
            const twins = new Map(); g.kids.forEach(c => { if (c.twin) { if (!twins.has(c.twin)) twins.set(c.twin, []); twins.get(c.twin).push(c); } });
            const anchorX = c => { const t = c.twin && twins.get(c.twin)?.length > 1 ? twins.get(c.twin) : null; return t ? t.reduce((a, x) => a + pos.get(x.id).x, 0) / t.length : pos.get(c.id).x; };
            const xsAll = [...g.kids.map(anchorX), from.x], xa = Math.min(...xsAll), xb = Math.max(...xsAll);
            lines += ln(from.x, from.y, from.x, ky) + ln(xa, ky, xb, ky);
            g.kids.forEach(c => { const q = pos.get(c.id), ax = anchorX(c), tw = ax !== q.x;
                lines += tw ? `<line data-twin="1" x1="${r2(ax)}" y1="${r2(ky)}" x2="${r2(q.x)}" y2="${r2(q.y - s)}" stroke="currentColor" stroke-width="${sw}"${c.adopted ? ' stroke-dasharray="4 3" data-adopt="1"' : ''}/>`
                    : ln(q.x, ky, q.x, q.y - s, c.adopted ? ' stroke-dasharray="4 3" data-adopt="1"' : ''); });
        });
        // les symboles : carré (homme), rond (femme), losange (inconnu) ; une croix si décédé ; double contour : la personne choisie
        const healthCol = color(o.healthColor, '#c0392b');
        const S0 = s; // 👶 enfant sans vie : le symbole en plus petit, barré (la convention du génogramme)
        G.people.forEach(p => {
            const s = p.still ? S0 * .55 : S0;
            const {x, y} = pos.get(p.id), sh = p.health && showHealth;
            const shape = (r, extra) => p.sex === 'h' ? `<rect x="${r2(x - r)}" y="${r2(y - r)}" width="${r2(r * 2)}" height="${r2(r * 2)}"${extra}/>` : p.sex === 'f' ? `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}"${extra}/>` : `<polygon points="${r2(x)},${r2(y - r * 1.2)} ${r2(x + r * 1.2)},${r2(y)} ${r2(x)},${r2(y + r * 1.2)} ${r2(x - r * 1.2)},${r2(y)}"${extra}/>`;
            syms += `<g data-sym="${p.sex || 'u'}"${p.dead ? ' data-dead="1"' : ''}${pidAttr(p.pid)}><title>${esc([p.name, p.years, p.health && showHealth ? '🩺 ' + p.health : ''].filter(Boolean).join(' · '))}</title>`;
            if (p.self) syms += shape(s + 4, ' fill="none" stroke="currentColor" stroke-width="1.2"');
            syms += shape(s, ` fill="${sh ? mix(healthCol, '#ffffff', .55) : '#ffffff'}" stroke="currentColor" stroke-width="${sw + .4}"`);
            if (sh) syms += `<path data-health="1" d="M${r2(x - s * .55)} ${r2(y + s * .1)}h${r2(s * 1.1)}v${r2(s * .5)}h${r2(-s * 1.1)}Z" fill="${healthCol}"/>`;
            if (p.dead) { const d = p.sex === 'u' || !p.sex ? s * .85 : s * .8; syms += `<path d="M${r2(x - d)} ${r2(y - d)}L${r2(x + d)} ${r2(y + d)}M${r2(x + d)} ${r2(y - d)}L${r2(x - d)} ${r2(y + d)}" stroke="currentColor" stroke-width="${sw}"/>`; }
            if (p.adopted) syms += T(x - s - 5, y, '[', {size: s * 1.9, anchor: 'middle', fill: '#777', weight: 300}) + T(x + s + 5, y, ']', {size: s * 1.9, anchor: 'middle', fill: '#777', weight: 300});
            syms += '</g>';
            const mw = Math.max(fs * 3, unit * k * .94), f = fs * .82;
            let ly = y + labTop + f * .2;
            labels += T(x, ly, cut(p.name, mw, f), {size: f, anchor: 'middle', weight: p.self ? 700 : 500}); ly += f * 1.15;
            if (showYears && p.years) { labels += T(x, ly, cut(p.years, mw, f * .9), {size: f * .9, anchor: 'middle', fill: '#777'}); ly += f * 1.1; }
            if (sh) labels += T(x, ly, cut(p.health, mw, f * .85), {size: f * .85, anchor: 'middle', fill: healthCol, style: 'italic'});
        });
        let h = y0 + (G.levels.length - 1) * rowH + labTop + fs * 2.6 + (showHealth ? fs : 0);
        // la légende des symboles (dessinée : ce sont des formes, pas des couleurs)
        const used = {h: G.people.some(p => p.sex === 'h'), f: G.people.some(p => p.sex === 'f'), u: G.people.some(p => !p.sex), dead: G.people.some(p => p.dead), u2: G.unions.some(u => u.st === 'u'), s: G.unions.some(u => u.st === 's'), d: G.unions.some(u => u.st === 'd'), tw: G.people.some(p => p.twin), ad: G.people.some(p => p.adopted), he: showHealth && G.people.some(p => p.health), sb: G.people.some(p => p.still)};
        const items = [];
        const ls = fs * .7, lx = (x, y) => [x + ls, y];
        if (o.legendSyms !== false) {
            items.push([i18n('Homme'), (x, y) => `<rect x="${r2(x)}" y="${r2(y - ls)}" width="${r2(ls * 2)}" height="${r2(ls * 2)}" fill="#fff" stroke="currentColor" stroke-width="1.4"/>`]);
            items.push([i18n('Femme'), (x, y) => `<circle cx="${r2(x + ls)}" cy="${r2(y)}" r="${r2(ls)}" fill="#fff" stroke="currentColor" stroke-width="1.4"/>`]);
            if (used.u) items.push([i18n('Sexe inconnu'), (x, y) => { const [cx] = lx(x, y); return `<polygon points="${r2(cx)},${r2(y - ls * 1.1)} ${r2(cx + ls * 1.1)},${r2(y)} ${r2(cx)},${r2(y + ls * 1.1)} ${r2(cx - ls * 1.1)},${r2(y)}" fill="#fff" stroke="currentColor" stroke-width="1.4"/>`; }]);
            if (used.dead) items.push([i18n('Décédé'), (x, y) => `<rect x="${r2(x)}" y="${r2(y - ls)}" width="${r2(ls * 2)}" height="${r2(ls * 2)}" fill="#fff" stroke="currentColor" stroke-width="1.4"/><path d="M${r2(x)} ${r2(y - ls)}L${r2(x + ls * 2)} ${r2(y + ls)}M${r2(x + ls * 2)} ${r2(y - ls)}L${r2(x)} ${r2(y + ls)}" stroke="currentColor"/>`]);
            items.push([i18n('Mariage'), (x, y) => ln(x, y, x + ls * 3, y)]);
            if (used.u2) items.push([i18n('Union libre'), (x, y) => ln(x, y, x + ls * 3, y, ' stroke-dasharray="5 4"')]);
            if (used.s) items.push([i18n('Séparation'), (x, y) => ln(x, y, x + ls * 3, y) + ln(x + ls * 1.5 - 3, y + 6, x + ls * 1.5 + 3, y - 6)]);
            if (used.d) items.push([i18n('Divorce'), (x, y) => ln(x, y, x + ls * 3, y) + ln(x + ls - 3, y + 6, x + ls + 3, y - 6) + ln(x + ls + 3, y + 6, x + ls + 9, y - 6)]);
            if (used.tw) items.push([i18n('Jumeaux'), (x, y) => ln(x + ls * 1.5, y - ls, x, y + ls) + ln(x + ls * 1.5, y - ls, x + ls * 3, y + ls)]);
            if (used.sb) { const q = ls * .6; items.push([i18n('Enfant sans vie'), (x, y) => `<rect x="${r2(x + ls - q)}" y="${r2(y - q)}" width="${r2(q * 2)}" height="${r2(q * 2)}" fill="#fff" stroke="currentColor" stroke-width="1.4"/><path d="M${r2(x + ls - q)} ${r2(y - q)}L${r2(x + ls + q)} ${r2(y + q)}M${r2(x + ls + q)} ${r2(y - q)}L${r2(x + ls - q)} ${r2(y + q)}" stroke="currentColor" stroke-width="1.2"/>`]); }
            if (used.ad) items.push([i18n('Adopté'), (x, y) => ln(x + ls * 1.5, y - ls, x + ls * 1.5, y + ls, ' stroke-dasharray="3 3"')]);
            if (used.he) items.push([i18n('Santé notée'), (x, y) => `<rect x="${r2(x)}" y="${r2(y - ls)}" width="${r2(ls * 2)}" height="${r2(ls * 2)}" fill="${mix(healthCol, '#ffffff', .55)}" stroke="currentColor" stroke-width="1.4"/><rect x="${r2(x + ls * .3)}" y="${r2(y)}" width="${r2(ls * 1.4)}" height="${r2(ls * .6)}" fill="${healthCol}"/>`]);
            let x = 0, y = h + fs, legend = '';
            items.forEach(([lab, draw]) => { const w = ls * 3 + 6 + textW(lab, fs * .85) + fs; if (x > 0 && x + w > W) { x = 0; y += fs * 1.8; } legend += `<g data-leg="1">${draw(x, y)}${T(x + ls * 3 + 6, y, lab, {size: fs * .85})}</g>`; x += w; });
            labels += legend; h = y + fs * 1.4;
        }
        return {h, svg: `<g data-geno="1">${lines}${syms}${labels}</g>`, legend: [], desc: i18n('Génogramme autour de {name} : {n} personnes, {u} couples.', {name: G.focus.name, n: G.people.length, u: G.unions.length})};
    }
    function sampleGeno() {
        return {rows: [
            {id: '1', name: 'Jean MAZAUD', sex: 'h', years: '1880–1950', dead: '1'}, {id: '2', name: 'Marie LACOMBE', sex: 'f', years: '1884–1930', dead: '1', health: i18n('tuberculose')},
            {id: '3', name: 'Rose DURAND', sex: 'f', years: '1890–1972', dead: '1'},
            {id: '4', name: 'Pierre MAZAUD', sex: 'h', years: '1908–1980', dead: '1', father: '1', mother: '2'}, {id: '5', name: 'Louise MAZAUD', sex: 'f', years: '1910–1995', dead: '1', father: '1', mother: '2'},
            {id: '6', name: 'Paul MAZAUD', sex: 'h', years: '1912–1914', dead: '1', father: '1', mother: '2', twin: 'a'}, {id: '7', name: 'Henri MAZAUD', sex: 'h', years: '1912–1975', dead: '1', father: '1', mother: '2', twin: 'a'},
            {id: '8', name: 'Anna DURAND', sex: 'f', years: '1911–1999', dead: '1'}, {id: '9', name: 'Léon MAZAUD', sex: 'h', years: '1920–2001', dead: '1', father: '1', mother: '3'},
            {id: '10', name: 'Claude MAZAUD', sex: 'h', years: '1935', focus: '1', father: '4', mother: '8'}, {id: '11', name: 'Jeanne MAZAUD', sex: 'f', years: '1938', father: '4', mother: '8'},
            {id: '12', name: 'Lucie LACOMBE', sex: 'f', years: '1937'}, {id: '13', name: 'Alice MAZAUD', sex: 'f', years: '1940', father: '4', mother: '8', adopted: '1'},
            {id: '14', name: 'Hélène MAZAUD', sex: 'f', years: '1962', father: '10', mother: '12'}, {id: '15', name: 'Marc MAZAUD', sex: 'h', years: '1965', father: '10', mother: '12'}, {id: '16', name: 'Dominique', sex: '', years: '1968', father: '10', mother: '12'}],
        unions: [{a: '1', b: '2', status: 'm', year: '1906'}, {a: '1', b: '3', status: 'm', year: '1918'}, {a: '4', b: '8', status: 'm', year: '1933'}, {a: '10', b: '12', status: 'd', year: '1960'}]};
    }

    /* ═════════ 3. 🔁 Consanguinité couple par couple ═════════ */
    const DP = () => window.LCNDA_DIAGPLUS || (typeof globalThis !== 'undefined' ? globalThis.LCNDA_DIAGPLUS : null);
    /** chaque couple dont les deux époux ont un ancêtre commun : F (Wright), ses boucles ; le plus fort d'abord */
    function inbreedCouples(spec, {max = 400} = {}) {
        const Pk = DP(); if (!Pk?.inbreeding) return {list: [], names: new Map(), missing: true};
        const ids = new Map(); let next = 1;
        const idOf = k => { if (!ids.has(k)) ids.set(k, next++); return ids.get(k); };
        const names = new Map(), nodes = {}, pidOf = new Map();
        rows(spec).slice(0, 20000).forEach((r, i) => { const k = str(r.id, 60) || String(i + 1), id = idOf(k); if (nodes[id]) return; names.set(id, str(r.name, 120) || k); pidOf.set(id, r.pid);
            nodes[id] = {p: [str(r.father, 60), str(r.mother, 60)].filter(Boolean).map(idOf), s: SEX(r.sex) }; });
        Object.values(nodes).forEach(n => { n.p = n.p.filter(p => nodes[p]); });
        const couples = new Map(); const add = (a, b) => { if (!a || !b || a === b || !nodes[a] || !nodes[b]) return; const [x, y] = nodes[a].s === 'f' && nodes[b].s !== 'f' ? [b, a] : [a, b]; const key = x + '-' + y; if (!couples.has(key)) couples.set(key, [x, y]); };
        rows(spec, 'unions').forEach(u => add(ids.get(str(u.a, 60)), ids.get(str(u.b, 60))));
        Object.values(nodes).forEach(n => { if (n.p.length === 2) add(n.p[0], n.p[1]); });
        const anc = new Map(); const ancOf = id => { if (anc.has(id)) return anc.get(id); const out = new Set(); let lv = [id]; for (let g = 0; g < 16 && lv.length && out.size < 20000; g++) { const nx = []; lv.forEach(x => (nodes[x]?.p || []).forEach(p => { if (!out.has(p)) { out.add(p); nx.push(p); } })); lv = nx; } anc.set(id, out); return out; };
        const G = Pk.normGraph(nodes), V = 1e11, list = [];
        for (const [key, [a, b]] of couples) {
            const A1 = ancOf(a), B1 = ancOf(b); let common = false; for (const x of A1) if (B1.has(x)) { common = true; break; }
            if (!common) continue;
            G.nodes.set(V, {id: V, p: [a, b], sp: [], s: ''});
            const r = Pk.inbreeding(G, V, {maxDepth: 16, maxPaths: 3000}); G.nodes.delete(V);
            if (!(r.F > 0)) continue;
            const exact = r.loops.every(l => !(l.fa > 0)), fr = exact ? Pk.fraction(r.loops.map(l => l.n1 + l.n2 + 1)) : null;
            list.push({key, a, b, F: r.F, loops: r.loops.map(l => ({anc: l.anc, up: [...l.up], down: [...l.down], c: l.c})), fraction: fr ? fr.text : ''});
            if (list.length >= max) break;
        }
        list.sort((x, y) => y.F - x.F || names.get(x.a).localeCompare(names.get(y.a)));
        // la clé d'un couple pour les réglages : les numéros du tableau (id du tableau)
        const back = new Map([...ids.entries()].map(([k, v]) => [v, k]));
        list.forEach(c => { c.key = back.get(c.a) + '-' + back.get(c.b); });
        return {list, names, pidOf, back};
    }
    const pctF = F => `${fmt(F * 100, F * 100 < 10 ? 2 : 1)} %`;
    function inbreed(spec, W, fs) {
        const o = spec.o || {}, I = inbreedCouples(spec);
        if (I.missing) return empty(W, fs, 'Le calcul de consanguinité n’est pas chargé.');
        if (!I.list.length) return empty(W, fs, 'Aucun couple dont les deux époux ont un ancêtre commun connu (F = 0).');
        const top = clamp(Math.round(num(o.top)) || 12, 1, 60), list = I.list.slice(0, top), name = id => I.names.get(id) || '?';
        const sel = list.find(c => c.key === str(o.couple, 60)) || I.list.find(c => c.key === str(o.couple, 60)) || list[0];
        const barCol = color(o.barColor, '#b07aa1'), selCol = color(o.selColor, '#e15759');
        const narrow = W < 520, labW = narrow ? W : Math.min(W * .45, Math.max(...list.map(c => textW(`${name(c.a)} ⚭ ${name(c.b)}`, fs * .85))) + 10);
        const barH = fs * 1.6, maxF = Math.max(...list.map(c => c.F)), bx = narrow ? 0 : labW, bw = W - bx - fs * 7.5;
        let svg = '', y = 0;
        list.forEach(c => {
            const isSel = c === sel, lab = `${name(c.a)} ⚭ ${name(c.b)}`;
            if (narrow) { svg += T(0, y + fs * .55, cut(lab, W, fs * .85), {size: fs * .85, weight: isSel ? 700 : 400}); y += fs * 1.2; }
            else svg += T(labW - 8, y + barH / 2, cut(lab, labW - 10, fs * .85), {size: fs * .85, anchor: 'end', weight: isSel ? 700 : 400});
            const w = Math.max(2, bw * c.F / maxF);
            svg += `<rect data-f="${r2(c.F * 1e6) / 1e6}" x="${r2(bx)}" y="${r2(y + barH * .15)}" width="${r2(w)}" height="${r2(barH * .7)}" rx="2" fill="${isSel ? selCol : barCol}"><title>${esc(`${lab} : F = ${c.fraction ? c.fraction + ' = ' : ''}${pctF(c.F)}`)}</title></rect>`;
            svg += T(bx + w + 6, y + barH / 2, `${c.fraction ? c.fraction + ' · ' : ''}${pctF(c.F)}`, {size: fs * .8, fill: '#666'});
            y += barH + (narrow ? fs * .3 : 0);
        });
        if (I.list.length > top) { svg += T(0, y + fs * .7, i18n('… et {n} autres couples', {n: I.list.length - top}), {size: fs * .8, fill: '#777', style: 'italic'}); y += fs * 1.4; }
        // le chemin du couple choisi : chaque ancêtre commun en haut, une branche vers chaque époux
        y += fs * 1.6;
        svg += T(W / 2, y, i18n('{a} ⚭ {b} : F = {f}', {a: name(sel.a), b: name(sel.b), f: `${sel.fraction ? sel.fraction + ' = ' : ''}${pctF(sel.F)}`}), {size: fs * 1.05, anchor: 'middle', weight: 700}); y += fs * 1.5;
        const loops = sel.loops.slice(0, narrow ? 2 : 4), colW = W / loops.length, bh = fs * 1.9, step = fs * 2.8;
        const depth = Math.max(...loops.map(l => Math.max(l.up.length, l.down.length)));
        const node = (x, yy, id, w, hot) => `<g${pidAttr(I.pidOf?.get(id))}><rect data-path-node="1" x="${r2(x - w / 2)}" y="${r2(yy - bh / 2)}" width="${r2(w)}" height="${r2(bh)}" rx="${r2(bh / 2)}" fill="${hot ? mix(selCol, '#ffffff', .75) : '#ffffff'}" stroke="${hot ? selCol : 'currentColor'}" stroke-opacity="${hot ? 1 : .5}"/>${T(x, yy, cut(name(id), w - 8, fs * .78), {size: fs * .78, anchor: 'middle', weight: hot ? 700 : 400, fill: '#1d1d1f'})}</g>`;
        loops.forEach((l, j) => {
            const cx = colW * (j + .5), nw = Math.min(colW * .46, fs * 11), apexY = y + bh / 2, botY = y + bh / 2 + depth * step;
            const left = l.up.slice(1).reverse(), right = l.down.slice(1).reverse(), /* sans les deux époux (en bas) */ xl = cx - colW * .25, xr = cx + colW * .25;
            const chain = (list2, xx) => list2.map((id, k) => [xx, apexY + (k + 1) * (botY - apexY) / (list2.length + 1)]);
            const L1 = chain(left, xl), R1 = chain(right, xr);
            const path = (pts, end) => { let d = `M${r2(cx)} ${r2(apexY)}`; [...pts, end].forEach(([x2, y2]) => { d += `L${r2(x2)} ${r2(y2)}`; }); return `<path data-path="1" d="${d}" fill="none" stroke="${selCol}" stroke-width="2" stroke-opacity=".7"/>`; };
            svg += path(L1, [xl, botY]) + path(R1, [xr, botY]);
            svg += node(cx, apexY, l.anc, nw, true);
            L1.forEach(([x2, y2], k) => { svg += node(x2, y2, left[k], nw, false); });
            R1.forEach(([x2, y2], k) => { svg += node(x2, y2, right[k], nw, false); });
            svg += node(xl, botY, sel.a, nw, false) + node(xr, botY, sel.b, nw, false) + T(cx, botY, '⚭', {size: fs, anchor: 'middle'});
            svg += T(cx, botY + bh, `(½)^${l.up.length + l.down.length + 1} = ${fmt(l.c * 100, 2)} %`, {size: fs * .75, anchor: 'middle', fill: '#777'});
        });
        y += depth * step + bh * 1.6 + fs;
        if (sel.loops.length > loops.length) { svg += T(W / 2, y, i18n('… et {n} autres chemins', {n: sel.loops.length - loops.length}), {size: fs * .8, anchor: 'middle', fill: '#777', style: 'italic'}); y += fs * 1.2; }
        return {h: y, svg, legend: [], desc: i18n('Consanguinité : {n} couples dont les époux ont un ancêtre commun ; le plus fort : F = {f}.', {n: I.list.length, f: pctF(I.list[0].F)})};
    }
    function sampleInbreed() {
        // deux couples de cousins (germains : F = 1/16 ; issus de germains : F = 1/64)
        const r = (id, name, sex, father = '', mother = '') => ({id, name, sex, father, mother});
        return {rows: [r('1', 'Jean MAZAUD', 'h'), r('2', 'Anne LACOMBE', 'f'), r('3', 'Pierre MAZAUD', 'h', '1', '2'), r('4', 'Marie MAZAUD', 'f', '1', '2'), r('5', 'Rose DURAND', 'f'), r('6', 'Louis DURAND', 'h'),
            r('7', 'Jules MAZAUD', 'h', '3', '5'), r('8', 'Berthe DURAND', 'f', '6', '4'), r('9', 'Léon MAZAUD', 'h', '7', '8'),
            r('10', 'Antoine LACOMBE', 'h'), r('11', 'Jeanne DURAND', 'f'), r('12', 'Paul LACOMBE', 'h', '10', '11'), r('13', 'Lucie LACOMBE', 'f', '10', '11'),
            r('14', 'Émile LACOMBE', 'h', '12', ''), r('15', 'Alice MAZAUD', 'f', '', '13'), r('16', 'Henri LACOMBE', 'h', '14', ''), r('17', 'Louise MAZAUD', 'f', '', '15'), r('18', 'Anna LACOMBE', 'f', '16', '17')], unions: []};
    }

    /* ═════════ 4. 👪 Taille des familles par époque ═════════ */
    const qtile = (s, q) => { if (!s.length) return 0; const p = (s.length - 1) * q, i = Math.floor(p); return s[i] + (s[Math.min(s.length - 1, i + 1)] - s[i]) * (p - i); };
    const box = list => { const s = [...list].sort((a, b) => a - b); return {n: s.length, min: s[0] ?? 0, q1: qtile(s, .25), med: qtile(s, .5), q3: qtile(s, .75), max: s[s.length - 1] ?? 0, mean: s.length ? s.reduce((a, b) => a + b, 0) / s.length : 0}; };
    /** les couples rangés par période (quart de siècle, demi-siècle, siècle) : enfants, et ceux arrivés à 15 ans */
    function famStats(spec) {
        const o = spec.o || {}, step = [10, 25, 50, 100].includes(Number(o.step)) ? Number(o.step) : 25;
        const by = new Map();
        rows(spec).slice(0, 50000).forEach(r => { const y = yearOf(r.year); if (y == null || !has(r.kids)) return; const kids = clamp(Math.round(num(r.kids)), 0, 40);
            const b = Math.floor(y / step) * step; if (!by.has(b)) by.set(b, {from: b, to: b + step - 1, kids: [], adults: [], kidsKnown: []});
            const g = by.get(b); g.kids.push(kids); if (has(r.adults)) { g.adults.push(clamp(Math.round(num(r.adults)), 0, kids)); g.kidsKnown.push(kids); } });
        return [...by.values()].sort((a, b) => a.from - b.from).map(g => ({...g, label: step === 100 ? i18n('{n}e siècle', {n: Math.floor(g.from / 100) + 1}) : `${g.from}–${g.to}`, k: box(g.kids), a: box(g.adults), kk: box(g.kidsKnown)}));
    }
    function famSize(spec, W, fs) {
        const o = spec.o || {}, S = famStats(spec);
        if (!S.length) return empty(W, fs, 'Ajoute des couples : l’année (mariage), le nombre d’enfants, et ceux arrivés à 15 ans si tu le sais.');
        const style = o.style === 'bars' ? 'bars' : 'box', ca = color(o.kidsColor, '#4e79a7'), cb = color(o.adultsColor, '#59a14f'), cd = color(o.youngColor, '#e15759');
        const anyA = S.some(g => g.a.n), x0 = fs * 2.6, x1 = W - 4, ph = clamp(num(o.height) || W * .42, 140, 900), top = fs * 1.6;
        const yMax = Math.max(1, ...S.map(g => style === 'box' ? g.k.max : g.k.mean)), tk = R.ticks(0, yMax, 5), Y = v => top + ph - v / (tk.hi || 1) * ph;
        const band = (x1 - x0) / S.length, bw = Math.min(band * (anyA ? .36 : .6), fs * 4);
        let svg = '';
        tk.ticks.forEach(v => { svg += `<line x1="${r2(x0)}" y1="${r2(Y(v))}" x2="${r2(x1)}" y2="${r2(Y(v))}" stroke="currentColor" stroke-opacity=".12"/>` + T(x0 - 5, Y(v), fmt(v), {size: fs * .8, anchor: 'end', fill: '#777'}); });
        svg += T(0, top - fs * .9, i18n('Enfants par couple'), {size: fs * .8, fill: '#777'});
        const boxSvg = (cx, b, col, tag) => { if (!b.n) return ''; const w = bw;
            return `<g data-box="${tag}" data-med="${r2(b.med)}" data-n="${b.n}"><line x1="${r2(cx)}" y1="${r2(Y(b.min))}" x2="${r2(cx)}" y2="${r2(Y(b.max))}" stroke="${col}" stroke-width="1.5"/>`
                + `<rect x="${r2(cx - w / 2)}" y="${r2(Y(b.q3))}" width="${r2(w)}" height="${r2(Math.max(1, Y(b.q1) - Y(b.q3)))}" fill="${mix(col, '#ffffff', .55)}" stroke="${col}" stroke-width="1.5"/>`
                + `<line x1="${r2(cx - w / 2)}" y1="${r2(Y(b.med))}" x2="${r2(cx + w / 2)}" y2="${r2(Y(b.med))}" stroke="${col}" stroke-width="3"/>`
                + `<path d="M${r2(cx)} ${r2(Y(b.mean) - 4)}l4 4l-4 4l-4 -4Z" fill="#ffffff" stroke="${col}"/><title>${esc(i18n('{n} couples · médiane {m} · moyenne {a} · de {lo} à {hi}', {n: b.n, m: fmt(b.med), a: fmt(b.mean), lo: fmt(b.min), hi: fmt(b.max)}))}</title></g>`; };
        S.forEach((g, i) => {
            const cx = x0 + band * (i + .5);
            if (style === 'box') { svg += boxSvg(anyA ? cx - bw * .6 : cx, g.k, ca, 'kids'); if (anyA) svg += boxSvg(cx + bw * .6, g.a, cb, 'adults'); }
            else {
                const w = bw * (anyA ? 1.4 : 1), mk = g.k.mean, ma = g.a.n ? g.a.mean : null, mkk = g.kk.mean;
                if (ma != null) {
                    svg += `<rect data-bar="adults" x="${r2(cx - w / 2)}" y="${r2(Y(ma))}" width="${r2(w)}" height="${r2(Y(0) - Y(ma))}" fill="${cb}"><title>${esc(i18n('Arrivés à 15 ans : {a} en moyenne ({n} couples)', {a: fmt(ma), n: g.a.n}))}</title></rect>`
                        + `<rect data-bar="young" x="${r2(cx - w / 2)}" y="${r2(Y(mkk))}" width="${r2(w)}" height="${r2(Math.max(0, Y(ma) - Y(mkk)))}" fill="${cd}" fill-opacity=".75"><title>${esc(i18n('Morts avant 15 ans : {a} en moyenne ({n} couples)', {a: fmt(mkk - ma), n: g.a.n}))}</title></rect>`;
                    if (mk > mkk + .05) svg += `<rect data-bar="kids" x="${r2(cx - w / 2)}" y="${r2(Y(mk))}" width="${r2(w)}" height="${r2(Y(mkk) - Y(mk))}" fill="${ca}" fill-opacity=".55"><title>${esc(i18n('Enfants : {a} en moyenne ({n} couples)', {a: fmt(mk), n: g.k.n}))}</title></rect>`; }
                else svg += `<rect data-bar="kids" x="${r2(cx - w / 2)}" y="${r2(Y(mk))}" width="${r2(w)}" height="${r2(Y(0) - Y(mk))}" fill="${ca}"><title>${esc(i18n('Enfants : {a} en moyenne ({n} couples)', {a: fmt(mk), n: g.k.n}))}</title></rect>`;
                svg += T(cx, Y(mk) - fs * .6, fmt(mk), {size: fs * .78, anchor: 'middle', weight: 600});
            }
            const lab = cut(g.label, band * .98, fs * .78);
            svg += T(cx, top + ph + fs * .9, lab || g.label.slice(0, 4), {size: fs * .78, anchor: 'middle'});
            if (o.counts !== false) svg += T(cx, top + ph + fs * 2.1, `n = ${g.k.n}${anyA ? ` · ${g.a.n}` : ''}`, {size: fs * .7, anchor: 'middle', fill: '#777', weight: g.k.n < 5 ? 700 : 400});
        });
        svg += `<line x1="${r2(x0)}" y1="${r2(Y(0))}" x2="${r2(x1)}" y2="${r2(Y(0))}" stroke="currentColor" stroke-opacity=".5"/>`;
        const legend = style === 'box' ? [{label: i18n('Enfants par couple'), color: ca}, ...(anyA ? [{label: i18n('Arrivés à 15 ans'), color: cb}] : [])]
            : anyA ? [{label: i18n('Arrivés à 15 ans'), color: cb}, {label: i18n('Morts avant 15 ans'), color: cd}, {label: i18n('Enfants (sans savoir)'), color: ca}] : [{label: i18n('Enfants par couple'), color: ca}];
        const total = S.reduce((s, g) => s + g.k.n, 0);
        return {h: top + ph + fs * 3, svg, legend, desc: i18n('Taille des familles : {n} couples sur {p} périodes.', {n: total, p: S.length})};
    }
    function sampleFam() {
        const out = []; const names = ['MAZAUD', 'LACOMBE', 'DURAND'];
        for (let i = 0; i < 90; i++) { const y = 1700 + (i * 37) % 250, base = y < 1800 ? 6 : y < 1880 ? 5 : y < 1920 ? 3 : 2, kids = Math.max(0, base + ((i * 7) % 5) - 2);
            const dead = y < 1800 ? Math.round(kids * .45) : y < 1900 ? Math.round(kids * .25) : Math.round(kids * .05);
            out.push({label: `${names[i % 3]} ${i + 1}`, year: String(y), kids: String(kids), adults: i % 4 === 3 ? '' : String(kids - dead)}); }
        return out;
    }

    /* ═════════ 5. 🧶 Tresse des lignées ═════════ */
    const surnameOf = n => { const w = String(n || '').trim().split(/\s+/); const up = w.filter(x => /^\p{Lu}[\p{Lu}'’-]+$/u.test(x)); return (up.length ? up.join(' ') : w[w.length - 1] || '').replace(/[()]/g, ''); };
    /** les fils : un par ancêtre du haut (quartiers 4 / 8 / 16, ou lignées d'une génération choisie), leur place à chaque génération */
    function braidThreads(spec) {
        const o = spec.o || {}, mode = ['q4', 'q8', 'q16', 'patri'].includes(o.mode) ? o.mode : 'q8';
        const Tg = mode === 'q4' ? 2 : mode === 'q8' ? 3 : mode === 'q16' ? 4 : clamp(Math.round(num(o.gens)) || 5, 3, 7) - 1;
        const by = new Map(); rows(spec).slice(0, 5000).forEach(r => { const s = Math.floor(num(r.sosa)); if (s >= 1 && s < 2 ** 12 && !by.has(s)) by.set(s, {s, name: str(r.name, 120), years: str(r.years, 40), line: str(r.line, 60), pid: r.pid}); });
        if (!by.has(1)) return {threads: [], Tg, mode, by};
        const weave = o.weave !== false;
        const ord = (g, s) => { if (g === Tg) return [s]; const l = ord(g + 1, 2 * s), r = ord(g + 1, 2 * s + 1); if (!weave || g % 2 === 0) return [...l, ...r]; const out = []; for (let i = 0; i < Math.max(l.length, r.length); i++) { if (i < l.length) out.push(l[i]); if (i < r.length) out.push(r[i]); } return out; };
        const first = 2 ** Tg, tops = Array.from({length: first}, (_, k) => first + k);
        let threads = tops.map(t => ({top: t, known: by.has(t), name: by.get(t)?.name || '', line: by.get(t)?.line || surnameOf(by.get(t)?.name) || '?'}));
        if (mode === 'patri') threads = threads.filter(t => t.known);
        const keep = new Set(threads.map(t => t.top));
        // à chaque génération, l'ordre des fils dans le nœud de chaque ancêtre (ils se croisent quand « tisser » est coché)
        const at = []; for (let g = 0; g <= Tg; g++) { const m = new Map(); for (let s = 2 ** g; s < 2 ** (g + 1); s++) { const l = ord(g, s).filter(t => keep.has(t)); l.forEach((t, i) => m.set(t, [s, i, l.length])); } at.push(m); }
        return {threads, Tg, mode, by, at};
    }
    function braid(spec, W, fs) {
        const o = spec.o || {}, B = braidThreads(spec);
        if (!B.threads.length) return empty(W, fs, 'Ajoute des ancêtres : leur numéro Sosa (1 = la personne en bas) et leur nom.');
        const {Tg, at, threads, by} = B, genH = clamp(num(o.genH) || fs * 6.5, fs * 3, 260), topPad = fs * (W < 500 ? 7.5 : 7), H = topPad + Tg * genH + fs * 3;
        const tw = clamp(num(o.thick) || Math.min(10, W / threads.length / 2.2), 1.5, 24);
        const colorKey = t => B.mode === 'patri' ? fold(t.line) : String(t.top);
        const keys = [...new Set(threads.map(colorKey))], colOf = t => t.known ? pick(spec, keys.indexOf(colorKey(t))) : '#bbbbbb';
        const yOf = g => topPad + (Tg - g) * genH;
        const xOf = (g, t) => { const [s, i, n] = at[g].get(t.top); const slotW = W / 2 ** g, x = (s - 2 ** g + .5) * slotW, sp = Math.min(tw * 1.15, slotW * .8 / Math.max(1, n)); return x + (i - (n - 1) / 2) * sp; };
        let under = '', over = '';
        threads.forEach(t => {
            let d = `M${r2(xOf(Tg, t))} ${r2(yOf(Tg) - fs)}L${r2(xOf(Tg, t))} ${r2(yOf(Tg))}`;
            for (let g = Tg - 1; g >= 0; g--) { const xa = xOf(g + 1, t), ya = yOf(g + 1), xb = xOf(g, t), yb = yOf(g), ym = (ya + yb) / 2; d += `C${r2(xa)} ${r2(ym)} ${r2(xb)} ${r2(ym)} ${r2(xb)} ${r2(yb)}`; }
            d += `L${r2(xOf(0, t))} ${r2(yOf(0) + fs * 1.2)}`;
            under += `<path d="${d}" fill="none" stroke="#ffffff" stroke-width="${r2(tw + 2.5)}" stroke-linecap="round"/>`;
            over += `<path data-thread="${t.top}" d="${d}" fill="none" stroke="${colOf(t)}" stroke-width="${r2(tw)}" stroke-linecap="round"${t.known ? '' : ' stroke-dasharray="2 5"'}><title>${esc(t.known ? `${t.name} · ${t.line}` : i18n('Ancêtre pas encore trouvé (n° {n})', {n: t.top}))}</title></path>`;
        });
        // les noms : en haut (les fils), et à chaque génération les ancêtres (si la place le permet)
        let lab = '';
        const fTop = Math.min(fs * .82, Math.max(6, W / threads.length * .9));
        threads.forEach(t => { const x = xOf(Tg, t), y = yOf(Tg) - fs * 1.4; const s = t.known ? t.name : '?'; lab += T(x, y, cut(s, Math.min((topPad - fs * 1.8) / Math.sin(55 * Math.PI / 180), (W + 14 - x) / Math.cos(55 * Math.PI / 180)), fTop), {size: fTop, anchor: 'start', rotate: -55, fill: t.known ? 'currentColor' : '#999'}); });
        if (o.labels !== 'top') for (let g = 0; g < Tg; g++) { const slotW = W / 2 ** g; for (let s = 2 ** g; s < 2 ** (g + 1); s++) { const p = by.get(s); if (!p) continue; const x = (s - 2 ** g + .5) * slotW, y = yOf(g); const f = fs * (g ? .75 : .95), t = cut(p.name, slotW * .92, f); if (!t) continue; const w = textW(t, f) + 8;
            lab += `<g${pidAttr(p.pid)}><rect x="${r2(x - w / 2)}" y="${r2(y - f * .8)}" width="${r2(w)}" height="${r2(f * 1.6)}" rx="${r2(f * .8)}" fill="#ffffff" fill-opacity=".92" stroke="currentColor" stroke-opacity=".25"/>${T(x, y, t, {size: f, anchor: 'middle', weight: g ? 500 : 700, fill: '#1d1d1f'})}</g>`; } }
        const legend = B.mode === 'patri' ? keys.slice(0, 24).map(k => { const t = threads.find(x => colorKey(x) === k); return {label: t.line, color: colOf(t)}; })
            : threads.filter(t => t.known).slice(0, 16).map(t => ({label: t.name, color: colOf(t)}));
        return {h: H, svg: under + over + lab, legend, desc: i18n('Tresse des lignées : {n} fils sur {g} générations.', {n: threads.length, g: Tg + 1})};
    }
    function sampleBraid() {
        const FM = ['Jean', 'Pierre', 'Louis', 'Antoine', 'Jules', 'Henri', 'Léon', 'Paul'], FF = ['Marie', 'Anne', 'Rose', 'Louise', 'Jeanne', 'Lucie', 'Berthe', 'Alice'];
        const LN = ['MAZAUD', 'LACOMBE', 'DURAND', 'MAZAUD', 'LACOMBE', 'DURAND', 'MAZAUD', 'DURAND'], last = {1: 'MAZAUD'}, out = [];
        for (let s = 1; s < 32; s++) { const g = Math.floor(Math.log2(s)); if (s > 1) last[s] = s % 2 === 0 ? last[s >> 1] : LN[(s * 3) % 8]; if (s === 27) continue; const f = s % 2 === 1 && s > 1;
            out.push({sosa: String(s), name: `${s === 1 ? 'Jean' : (f ? FF : FM)[(s * 5) % 8]} ${last[s]}`, years: String(1990 - g * 30)}); }
        return out;
    }

    /* ═════════ 6. 🏛️ Notre famille et l'Histoire ═════════ */
    const CATS = {guerre: ['Guerres et batailles', '#555555'], épidémie: ['Épidémies', '#b5523b'], famine: ['Famines et disettes', '#b8860b'], hiver: ['Climat, hivers, catastrophes', '#3d7fb8'], crise: ['Crises', '#7a5c99'],
        régime: ['Rois, empires et républiques', '#1f4e8c'], loi: ['Lois et administration', '#2f6f4f'], invention: ['Inventions', '#c27c0e'], découverte: ['Sciences et découvertes', '#0e7c86'], religion: ['Religion', '#7d4b8a'], société: ['Vie quotidienne et société', '#8a5a32'], monde: ['Le monde', '#3b6ea5']};
    const THEMES = {guerre: ['guerre'], sante: ['épidémie', 'famine', 'hiver'], politique: ['régime', 'loi', 'crise'], sciences: ['invention', 'découverte'], societe: ['société', 'religion', 'monde']};
    const catKey = c => { const f = fold(c); return Object.keys(CATS).find(k => fold(k) === f) || 'monde'; };
    /** les événements historiques gardés : ceux qui ont une source (titre ou adresse), du bon thème, dans la période */
    function historyEvents(spec, lo = -1e9, hi = 1e9) {
        const o = spec.o || {}, th = THEMES[o.theme] || null;
        return rows(spec, 'hist').slice(0, 2000).map(r => ({from: yearOf(r.from), to: yearOf(r.to), title: str(r.title, 140), cat: catKey(r.cat), src: str(r.src, 160), url: /^https?:\/\/[^\s"'<>]+$/i.test(str(r.url, 400)) ? str(r.url, 400) : ''}))
            .filter(e => e.title && e.from != null && (e.src || e.url) && (!th || th.includes(e.cat)))
            .map(e => ({...e, to: e.to != null && e.to >= e.from ? e.to : e.from})).filter(e => e.to >= lo && e.from <= hi).sort((a, b) => a.from - b.from || a.to - b.to);
    }
    /** des bandes sans chevauchement (lanes) */
    const lanes = (items, gap) => { const ends = []; return items.map(it => { let l = ends.findIndex(e => e + gap <= it.x0); if (l < 0) { l = ends.length; ends.push(-Infinity); } ends[l] = it.x1; return l; }); };
    function history(spec, W, fs) {
        const o = spec.o || {};
        const lives = rows(spec).slice(0, 200).map(r => ({name: str(r.name, 120), a: yearOf(r.start), b: yearOf(r.end) ?? (yes(r.living) ? NOW : null), pid: r.pid})).filter(l => l.name && l.a != null).map(l => ({...l, b: l.b != null && l.b >= l.a ? l.b : l.a}));
        const marks = rows(spec, 'marks').slice(0, 300).map(r => ({y: yearOf(r.date), label: str(r.label, 80)})).filter(m => m.y != null && m.label);
        let lo = Math.min(...lives.map(l => l.a), ...marks.map(m => m.y)), hi = Math.max(...lives.map(l => l.b), ...marks.map(m => m.y));
        const allHist = historyEvents(spec);
        if (!Number.isFinite(lo)) { if (!allHist.length) return empty(W, fs, 'Ajoute des vies (nom, naissance, décès) et des événements historiques avec leur source.'); lo = allHist[0].from; hi = Math.max(...allHist.map(e => e.to)); }
        if (num(o.from)) lo = num(o.from); if (num(o.to) > lo) hi = num(o.to);
        if (hi - lo < 10) { lo -= 5; hi += 5; }
        const pad = (hi - lo) * .03; lo = Math.floor(lo - pad); hi = Math.ceil(hi + pad);
        const maxH = clamp(Math.round(num(o.maxHist)) || 24, 1, 120), hist = historyEvents(spec, lo, hi).slice(0, maxH);
        const x0 = W < 500 ? 4 : fs * 1, x1 = W - 4, X = v => x0 + (v - lo) / (hi - lo) * (x1 - x0);
        const famCol = color(o.famColor, '#4e79a7'), laneH = fs * 1.55;
        let svg = '', y = 0;
        svg += T(0, y + fs * .6, i18n('Notre famille'), {size: fs * .95, weight: 700}); y += fs * 1.5;
        const famTop = y;
        // les vies : une barre par personne, le nom dedans ou à droite
        const L = lives.sort((a, b) => a.a - b.a).map(l => ({...l, x0: X(l.a), x1: Math.max(X(l.b), X(l.a) + 3)}));
        const items = L.map(l => ({...l, x1: Math.max(l.x1, l.x0 + textW(l.name, fs * .8) + 10)}));
        const ln = lanes(items, 6);
        L.forEach((l, i) => { const yy = y + ln[i] * laneH, w = l.x1 - l.x0, inside = textW(l.name, fs * .8) + 8 < w;
            svg += `<g data-life="1"${pidAttr(l.pid)}><rect x="${r2(l.x0)}" y="${r2(yy)}" width="${r2(w)}" height="${r2(laneH * .78)}" rx="3" fill="${famCol}" fill-opacity=".85"><title>${esc(`${l.name} : ${Math.round(l.a)}–${Math.round(l.b)}`)}</title></rect>`
                + T(inside ? l.x0 + 4 : l.x1 + 4, yy + laneH * .4, inside ? l.name : cut(l.name, Math.max(20, x1 - l.x1 - 6), fs * .8), {size: fs * .8, fill: inside ? contrast(famCol) : 'currentColor'}) + '</g>'; });
        y += (L.length ? Math.max(...ln) + 1 : 0) * laneH;
        // les événements de la famille (mariages, départs…) : des losanges
        if (marks.length) { const mi = marks.sort((a, b) => a.y - b.y).map(m => ({...m, x0: X(m.y) - 5, x1: X(m.y) + textW(m.label, fs * .72) + 8})); const ml = lanes(mi, 4); y += fs * .4;
            mi.forEach((m, i) => { const yy = y + ml[i] * fs * 1.3 + fs * .5, x = X(m.y); svg += `<path data-mark="1" d="M${r2(x)} ${r2(yy - 5)}l5 5l-5 5l-5 -5Z" fill="${famCol}"><title>${esc(`${Math.round(m.y)} · ${m.label}`)}</title></path>` + T(x + 8, yy, m.label, {size: fs * .72}); });
            y += (Math.max(...ml) + 1) * fs * 1.3 + fs * .3; }
        const famBot = y;
        y += fs * .6; svg += yearAxis(lo, hi, x0, x1, y, fs); const axisY = y; y += fs * 2.2;
        svg += T(0, y + fs * .6, i18n('L’Histoire'), {size: fs * .95, weight: 700}); y += fs * 1.5;
        const histTop = y;
        // les grands événements : des barres (une durée) ou des points, numérotés ; leur source en dessous
        const hi2 = hist.map((e, k) => ({...e, k: k + 1, x0: X(e.from), x1: Math.max(X(e.to), X(e.from) + 4)})).map(e => ({...e, pt: e.to - e.from < (hi - lo) / 300})).map(e => ({...e, lx1: Math.min(x1 + 40, (e.pt ? e.x0 + laneH * .4 : e.x1) + 10 + textW(`${e.k}. ${e.title}`, fs * .75))}));
        const hl = lanes(hi2.map(e => ({x0: e.x0, x1: e.lx1})), 6);
        hi2.forEach((e, i) => { const yy = y + hl[i] * laneH, c = CATS[e.cat][1], point = e.pt;
            svg += `<g data-hist="${e.k}">${point ? `<circle cx="${r2(e.x0)}" cy="${r2(yy + laneH * .39)}" r="${r2(laneH * .3)}" fill="${c}"/>` : `<rect x="${r2(e.x0)}" y="${r2(yy)}" width="${r2(e.x1 - e.x0)}" height="${r2(laneH * .78)}" rx="3" fill="${c}" fill-opacity=".85"/>`}<title>${esc(`${Math.round(e.from)}${e.to > e.from ? '–' + Math.round(e.to) : ''} · ${e.title} · ${i18n('Source')} : ${e.src || e.url}`)}</title>`
                + T((point ? e.x0 + laneH * .4 : e.x1) + 4, yy + laneH * .4, cut(`${e.k}. ${e.title}`, Math.max(30, x1 - e.x1 - 6), fs * .75), {size: fs * .75}) + '</g>';
            if (o.guides !== false) svg += `<line x1="${r2(e.x0)}" y1="${r2(famTop)}" x2="${r2(e.x0)}" y2="${r2(yy)}" stroke="${c}" stroke-opacity=".28" stroke-dasharray="2 3"/>`; });
        y += (hi2.length ? Math.max(...hl) + 1 : 0) * laneH;
        if (!hist.length) { svg += T(W / 2, y + fs, i18n('Aucun événement historique avec une source pour ces années et ce thème.'), {size: fs * .85, anchor: 'middle', fill: '#888'}); y += fs * 2; }
        void famBot; void axisY; void histTop;
        // les sources ↗
        if (hist.length && o.sources !== false) { y += fs * .8; svg += T(0, y, i18n('Sources ↗'), {size: fs * .8, weight: 700}); y += fs * 1.2;
            hist.forEach((e, k) => { svg += `<text data-src="${k + 1}" x="0" y="${r2(y)}" font-size="${r2(fs * .7)}" dominant-baseline="middle" fill="#666">${esc(cut(`${k + 1}. ${e.title} — ${e.src || e.url} ↗`, W, fs * .7))}<title>${esc(e.url || e.src)}</title></text>`; y += fs * 1.05; }); }
        const catsUsed = [...new Set(hist.map(e => e.cat))];
        return {h: y + 4, svg, legend: [{label: i18n('Notre famille'), color: famCol}, ...catsUsed.map(c => ({label: i18n(CATS[c][0]), color: CATS[c][1]}))],
            desc: i18n('Notre famille et l’Histoire : {n} vies, {h} événements historiques avec leur source, de {a} à {b}.', {n: L.length, h: hist.length, a: lo, b: hi})};
    }
    function sampleHistory() {
        const W2 = 'Wikipédia : ';
        return {rows: [{name: 'Jean MAZAUD', start: '1842', end: '1916'}, {name: 'Marie LACOMBE', start: '1848', end: '1921'}, {name: 'Pierre MAZAUD', start: '1872', end: '1944'}, {name: 'Louise DURAND', start: '1878', end: '1960'}, {name: 'Henri MAZAUD', start: '1898', end: '1918'}, {name: 'Rose MAZAUD', start: '1903', end: '1987'}],
            marks: [{date: '1870', label: i18n('Jean part soldat')}, {date: '1897', label: i18n('Mariage de Pierre')}, {date: '1923', label: i18n('Départ pour Paris')}],
            hist: [{from: '1849', to: '1849', title: 'Choléra de 1849', cat: 'épidémie', src: W2 + 'Épidémie de choléra de 1849'}, {from: '1870', to: '1871', title: 'Guerre franco-allemande de 1870', cat: 'guerre', src: W2 + 'Guerre franco-allemande de 1870'},
                {from: '1882', to: '1882', title: 'Lois Jules Ferry', cat: 'loi', src: W2 + 'Lois Jules Ferry'}, {from: '1914', to: '1918', title: 'Première Guerre mondiale', cat: 'guerre', src: W2 + 'Première Guerre mondiale'},
                {from: '1918', to: '1919', title: 'Grippe espagnole', cat: 'épidémie', src: W2 + 'Grippe de 1918'}, {from: '1936', to: '1936', title: 'Congés payés', cat: 'société', src: W2 + 'Congés payés en France'},
                {from: '1939', to: '1945', title: 'Seconde Guerre mondiale', cat: 'guerre', src: W2 + 'Seconde Guerre mondiale'}, {from: '1890', to: '1890', title: i18n('Sans source : n’apparaît pas'), cat: 'société', src: ''}]};
    }

    /* ═════════ 7. 〰️ Courbes compactes (horizon) ═════════ */
    /** une valeur repliée en bandes : [part de la bande 1, de la bande 2, …] (chacune de 0 à 1) */
    function horizonFold(v, bands, max) { const n = clamp(Math.round(bands), 1, 6), b = (max > 0 ? max : 1) / n, a = Math.abs(Number(v) || 0); return Array.from({length: n}, (_, k) => clamp((a - k * b) / b, 0, 1)); }
    function horizonData(spec) {
        const o = spec.o || {}, series = (Array.isArray(spec.series) ? spec.series : []).slice(0, 60).map((s, j) => ({name: str(s?.name, 80) || i18n('Série {n}', {n: j + 1}), j}));
        const R0 = rows(spec).slice(0, 5000), labels = R0.map(r => str(r.label, 40));
        const numeric = labels.length > 1 && labels.every(l => yearOf(l) != null) ? labels.map(yearOf) : null;
        let S = series.map(s => ({...s, v: R0.map(r => (has(r['s' + s.j]) ? num(r['s' + s.j]) : null))}));
        if (o.measure === 'dev') S = S.map(s => { const vs = s.v.filter(x => x != null), m = vs.length ? vs.reduce((a, b) => a + b, 0) / vs.length : 0; return {...s, mean: m, v: s.v.map(x => (x == null ? null : x - m))}; });
        return {S, labels, numeric};
    }
    function horizon(spec, W, fs) {
        const o = spec.o || {}, {S, labels, numeric} = horizonData(spec);
        if (!S.length || labels.length < 2) return empty(W, fs, 'Ajoute au moins deux dates (une ligne chacune) et une série (une colonne).');
        const bands = clamp(Math.round(num(o.bands)) || 3, 2, 4), rowH = clamp(num(o.rowH) || fs * 2.4, 12, 120), narrow = W < 520;
        const labW = narrow ? 0 : Math.min(W * .3, Math.max(...S.map(s => textW(s.name, fs * .85))) + 12), x0 = labW, x1 = W - 2;
        const lo = numeric ? Math.min(...numeric) : 0, hi = numeric ? Math.max(...numeric) : labels.length - 1;
        const X = i => x0 + ((numeric ? numeric[i] : i) - lo) / ((hi - lo) || 1) * (x1 - x0);
        const pos = color(o.posColor, '#2b6cb0'), neg = color(o.negColor, '#c0392b');
        const shade = (c, k) => mix('#ffffff', c, (k + 1) / bands);
        const gMax = Math.max(1e-9, ...S.flatMap(s => s.v.filter(v => v != null).map(Math.abs)));
        let svg = '', y = 0;
        S.forEach(s => {
            const max = o.scale === 'own' ? Math.max(1e-9, ...s.v.filter(v => v != null).map(Math.abs)) : gMax;
            const top = narrow ? y + fs * 1.2 : y, base = top + rowH;
            if (narrow) svg += T(0, y + fs * .5, s.name, {size: fs * .8, weight: 600}); else svg += T(labW - 8, top + rowH / 2, cut(s.name, labW - 10, fs * .85), {size: fs * .85, anchor: 'end'});
            svg += `<rect x="${r2(x0)}" y="${r2(top)}" width="${r2(x1 - x0)}" height="${r2(rowH)}" fill="#8881"/>`;
            for (const sign of [1, -1]) for (let k = 0; k < bands; k++) {
                // une aire par bande : la part de la valeur qui dépasse k bandes, ramenée à la hauteur de la ligne
                let d = '', on = false, any = false;
                s.v.forEach((v, i) => { if (v == null) { if (on) { d += `L${r2(X(i - 1))} ${r2(base)}Z`; on = false; } return; } const f = sign * v > 0 ? horizonFold(v, bands, max)[k] : 0, yy = base - f * rowH; if (f > 0) any = true;
                    if (!on) { d += `M${r2(X(i))} ${r2(base)}L${r2(X(i))} ${r2(yy)}`; on = true; } else d += `L${r2(X(i))} ${r2(yy)}`; });
                if (on) { let li = s.v.length - 1; while (li > 0 && s.v[li] == null) li--; d += `L${r2(X(li))} ${r2(base)}Z`; }
                if (d && any) svg += `<path data-band="${sign > 0 ? '+' : '-'}${k + 1}" d="${d}" fill="${shade(sign > 0 ? pos : neg, k)}"/>`;
            }
            const vs = s.v.filter(v => v != null), vmax = vs.length ? Math.max(...vs) : 0;
            svg += `<rect x="${r2(x0)}" y="${r2(top)}" width="${r2(x1 - x0)}" height="${r2(rowH)}" fill="none"><title>${esc(`${s.name} : ${i18n('le plus haut {v}', {v: fmt(o.measure === 'dev' ? vmax + (s.mean || 0) : vmax)})}`)}</title></rect>`;
            y = base + (narrow ? fs * .5 : 3);
        });
        if (numeric) svg += yearAxis(lo, hi, x0, x1, y + 2, fs);
        else { const every = Math.max(1, Math.ceil(labels.length / Math.max(2, (x1 - x0) / (fs * 4)))); labels.forEach((l, i) => { if (i % every === 0) svg += T(X(i), y + fs * .9, cut(l, fs * 4 * every, fs * .75), {size: fs * .75, anchor: 'middle', fill: '#777'}); }); }
        y += fs * 2;
        const step = (o.scale === 'own' ? null : gMax / bands);
        const legend = [...Array.from({length: bands}, (_, k) => ({label: step ? `${o.measure === 'dev' ? '+' : ''}${fmt(step * k)} → ${fmt(step * (k + 1))}` : i18n('Bande {n}', {n: k + 1}), color: shade(pos, k)})),
            ...(S.some(s => s.v.some(v => v != null && v < 0)) ? Array.from({length: bands}, (_, k) => ({label: step ? `−${fmt(step * k)} → −${fmt(step * (k + 1))}` : i18n('Bande {n} (en dessous)', {n: k + 1}), color: shade(neg, k)})) : [])];
        return {h: y, svg, legend, desc: i18n('Courbes compactes : {n} séries pliées en {b} bandes.', {n: S.length, b: bands})};
    }
    function sampleHorizon() {
        const vil = ['Saint-Martin', 'Les Granges', 'Valmont', 'Beaulieu', 'La Roche', 'Pré-Haut'], rows0 = [];
        for (let y = 1700; y <= 1950; y += 10) { const r = {label: String(y)}; vil.forEach((_, j) => { r['s' + j] = String(Math.max(0, Math.round(6 + 5 * Math.sin((y - 1700) / (25 + j * 7) + j) + (y > 1850 && j === 2 ? 6 : 0) - (y > 1900 && j === 4 ? 5 : 0)))); }); rows0.push(r); }
        return {rows: rows0, series: vil.map(name => ({name}))};
    }

    /* ═════════ 16. ⚖️ Comparer deux familles ═════════ */
    const MIN_N = 5;
    const km = (a, b) => { const P0 = DP(); if (P0?.km) return P0.km(a[0], a[1], b[0], b[1]); const R1 = Math.PI / 180, x = Math.sin((b[0] - a[0]) * R1 / 2) ** 2 + Math.cos(a[0] * R1) * Math.cos(b[0] * R1) * Math.sin((b[1] - a[1]) * R1 / 2) ** 2; return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(x))); };
    /** les mêmes indicateurs pour un groupe de personnes de la base (D = {people (Map), families, places}) */
    function groupStats(ids, D, head = 0) {
        const P0 = ids.map(id => D.byId.get(id)).filter(Boolean), set = new Set(P0.map(p => p.id));
        const ages = P0.filter(p => !p.liv && p.by && p.dy && p.dy >= p.by && p.dy - p.by < 120).map(p => p.dy - p.by);
        const fams = (D.families || []).filter(f => set.has(f.a) || set.has(f.b)), kids = fams.map(f => (f.kids || []).filter(k => !k[1]).length);
        const coord = id => { const pl = D.places?.[id] || D.places?.[String(id)]; return pl && pl[1] != null && pl[2] != null ? [pl[1], pl[2]] : null; };
        let cradle = head && D.byId.get(head)?.bp ? coord(D.byId.get(head).bp) : null;
        if (!cradle) { const f = new Map(); P0.forEach(p => { if (p.bp && coord(p.bp)) f.set(p.bp, (f.get(p.bp) || 0) + 1); }); const best = [...f.entries()].sort((a, b) => b[1] - a[1])[0]; cradle = best ? coord(best[0]) : null; }
        const dist = cradle ? P0.map(p => (p.bp ? coord(p.bp) : null)).filter(Boolean).map(c => km(cradle, c)) : [];
        const sg = P0.filter(p => p.sg === 0 || p.sg === 1), mob = P0.filter(p => p.bp && p.dp);
        const occ = new Map(); P0.forEach(p => { const o = str(p.occ, 60).toLowerCase(); if (o) occ.set(o, (occ.get(o) || 0) + 1); });
        const topOcc = [...occ.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
        const mean = l => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0);
        return {people: P0.length, age: {v: mean(ages), n: ages.length}, kids: {v: mean(kids), n: kids.length}, dist: {v: mean(dist), n: dist.length}, sign: {v: sg.length ? 100 * sg.filter(p => p.sg === 1).length / sg.length : 0, n: sg.length},
            mob: {v: mob.length ? 100 * mob.filter(p => p.bp !== p.dp).length / mob.length : 0, n: mob.length}, occ: {v: topOcc.map(([o, c]) => `${o} (${c})`).join(', '), n: [...occ.values()].reduce((a, b) => a + b, 0)}};
    }
    const INDIC = [['age', 'Âge moyen au décès', 'ans', 'num'], ['kids', 'Enfants par couple', '', 'num'], ['dist', 'Distance au berceau', 'km', 'num'], ['sign', 'Savaient signer', '%', 'pct'], ['occ', 'Métiers principaux', '', 'text'], ['mob', 'Mobilité : morts ailleurs qu’à leur naissance', '%', 'pct']];
    function compareRows(a, b) { return INDIC.map(([k, label, unit, kind]) => ({label: i18n(label), unit, kind, a: kind === 'text' ? a[k].v : String(Math.round(a[k].v * 10) / 10), na: String(a[k].n), b: kind === 'text' ? b[k].v : String(Math.round(b[k].v * 10) / 10), nb: String(b[k].n)})); }
    function compare(spec, W, fs) {
        const o = spec.o || {}, list = rows(spec).slice(0, 40).map(r => ({label: str(r.label, 80), unit: str(r.unit, 12), kind: ['num', 'pct', 'text'].includes(r.kind) ? r.kind : 'num', a: r.a, b: r.b, na: has(r.na) ? Math.round(num(r.na)) : null, nb: has(r.nb) ? Math.round(num(r.nb)) : null})).filter(r => r.label);
        if (!list.length) return empty(W, fs, 'Ajoute des indicateurs : un nom, la valeur et le nombre de personnes pour chaque famille.');
        const nameA = str(o.nameA, 60) || i18n('Famille A'), nameB = str(o.nameB, 60) || i18n('Famille B'), ca = color(o.colorA, '#4e79a7'), cb = color(o.colorB, '#f28e2b');
        const minN = clamp(Math.round(num(o.minN)) || MIN_N, 1, 100), cx = W / 2, half = W / 2 - 4, rowH = fs * 3.4;
        let svg = T(cx - fs, fs * .7, cut(nameA, half - fs, fs * 1.05), {size: fs * 1.05, anchor: 'end', weight: 700, fill: ca}) + T(cx + fs, fs * .7, cut(nameB, half - fs, fs * 1.05), {size: fs * 1.05, weight: 700, fill: cb});
        let y = fs * 1.8; const tooFew = [];
        list.forEach(r => {
            svg += T(cx, y + fs * .55, r.label + (r.unit && r.kind !== 'pct' ? ` (${r.unit})` : ''), {size: fs * .85, anchor: 'middle', weight: 600});
            const by = y + fs * 1.15, bh = fs * 1.3;
            if (r.kind === 'text') {
                const side = (v, n, x, anchor, c, tag) => (n != null && n < minN ? (tooFew.push(tag), T(x, by + bh / 2, i18n('trop peu (n = {n})', {n}), {size: fs * .78, anchor, fill: '#999', style: 'italic'})) : T(x, by + bh / 2, cut(str(v, 200) || '—', half - fs, fs * .78), {size: fs * .78, anchor, fill: c}));
                svg += side(r.a, r.na, cx - fs * .6, 'end', 'currentColor', 'a') + side(r.b, r.nb, cx + fs * .6, 'start', 'currentColor', 'b');
            } else {
                const va = has(r.a) ? clamp(num(r.a), -1e12, 1e12) : null, vb = has(r.b) ? clamp(num(r.b), -1e12, 1e12) : null, max = r.kind === 'pct' ? 100 : Math.max(1e-9, Math.abs(va || 0), Math.abs(vb || 0)), room = half - fs * 7.5;
                const bar = (v, n, dir, c, tag) => {
                    if (v == null || (n != null && n < minN)) { tooFew.push(tag); return T(cx + dir * fs * .6, by + bh / 2, n != null && n < minN ? i18n('trop peu (n = {n})', {n}) : '—', {size: fs * .78, anchor: dir < 0 ? 'end' : 'start', fill: '#999', style: 'italic'}); }
                    const w = Math.max(1, room * Math.abs(v) / max), x = dir < 0 ? cx - fs * .3 - w : cx + fs * .3;
                    return `<rect data-cmp="${tag}" data-v="${r2(v)}" x="${r2(x)}" y="${r2(by)}" width="${r2(w)}" height="${r2(bh)}" rx="2" fill="${c}"><title>${esc(`${dir < 0 ? nameA : nameB} · ${r.label} : ${fmt(v)}${r.unit ? ' ' + r.unit : ''}${n != null ? ` (n = ${n})` : ''}`)}</title></rect>`
                        + T(dir < 0 ? x - 5 : x + w + 5, by + bh / 2, `${fmt(v)}${r.unit === '%' ? ' %' : r.unit ? ' ' + r.unit : ''}${n != null ? ` · n = ${n}` : ''}`, {size: fs * .75, anchor: dir < 0 ? 'end' : 'start'}); };
                svg += bar(va, r.na, -1, ca, 'a') + bar(vb, r.nb, 1, cb, 'b');
            }
            y += rowH;
        });
        svg += `<line x1="${r2(cx)}" y1="${r2(fs * 1.6)}" x2="${r2(cx)}" y2="${r2(y - fs * .6)}" stroke="currentColor" stroke-opacity=".25"/>`;
        svg += T(cx, y + fs * .2, i18n('« trop peu » : moins de {n} personnes comptées', {n: minN}), {size: fs * .7, anchor: 'middle', fill: '#888', style: 'italic'}); y += fs * 1.2;
        return {h: y, svg, legend: [{label: nameA, color: ca}, {label: nameB, color: cb}], desc: i18n('Comparaison de {a} et {b} : {n} indicateurs, {t} trop peu renseignés.', {a: nameA, b: nameB, n: list.length, t: tooFew.length})};
    }
    function sampleCompare() {
        return {o: {nameA: i18n('Descendants de Jean MAZAUD'), nameB: i18n('Descendants de Pierre LACOMBE')}, rows: [
            {label: i18n('Âge moyen au décès'), unit: 'ans', kind: 'num', a: '58.4', na: '41', b: '63.1', nb: '27'}, {label: i18n('Enfants par couple'), unit: '', kind: 'num', a: '5.2', na: '18', b: '3.9', nb: '11'},
            {label: i18n('Distance au berceau'), unit: 'km', kind: 'num', a: '12.5', na: '44', b: '86', nb: '30'}, {label: i18n('Savaient signer'), unit: '%', kind: 'pct', a: '35', na: '20', b: '72', nb: '4'},
            {label: i18n('Métiers principaux'), unit: '', kind: 'text', a: 'laboureur (9), tisserand (4), meunier (2)', na: '25', b: 'cordonnier (5), instituteur (3)', nb: '12'},
            {label: i18n('Mobilité : morts ailleurs qu’à leur naissance'), unit: '%', kind: 'pct', a: '22', na: '30', b: '48', nb: '21'}]};
    }

    /* ═════════ « Depuis l'app » : une lecture de la base pour les huit ═════════ */
    let base = null;
    const loadBase = (share = '') => { const k = share ? 's' : 'n'; if (base?.k === k && Date.now() - base.t < 60000) return base.p;
        const p = A().api('diagram_nouveaux1', {what: 'base', share}).then(d => ({...d, byId: new Map((d.people || []).map(x => [x.id, x]))})).catch(e => { base = null; throw e; }); base = {k, t: Date.now(), p}; return p; };
    /** enfant → [père, mère] ; parent → enfants (depuis les couples de la base) */
    function links(D) {
        if (D.__links) return D.__links;
        const par = new Map(), kids = new Map(), spouses = new Map();
        (D.families || []).forEach(f => { const pa = [f.a, f.b].filter(Boolean); pa.forEach(x => { if (!spouses.has(x)) spouses.set(x, []); pa.forEach(y => { if (y !== x && !spouses.get(x).includes(y)) spouses.get(x).push(y); }); });
            (f.kids || []).forEach(([c, ad]) => { if (!par.has(c) || (par.get(c).ad && !ad)) { const sA = D.byId.get(f.a)?.s, father = sA === 'f' ? f.b : f.a, mother = sA === 'f' ? f.a : f.b; par.set(c, {fa: father || 0, mo: mother || 0, ad, f: f.id}); }
                pa.forEach(x => { if (!kids.has(x)) kids.set(x, []); if (!kids.get(x).includes(c)) kids.get(x).push(c); }); }); });
        return (D.__links = {par, kids, spouses});
    }
    const descendants = (D, root, gens = 8, max = 6000) => { const {kids} = links(D), out = [root], seen = new Set([root]), gen = new Map([[root, 0]]); for (let i = 0; i < out.length && out.length < max; i++) { const x = out[i]; if (gen.get(x) >= gens) continue; (kids.get(x) || []).forEach(c => { if (!seen.has(c)) { seen.add(c); gen.set(c, gen.get(x) + 1); out.push(c); } }); } return {ids: out, gen}; };
    const ancestors = (D, root, gens = 16, max = 6000) => { const {par} = links(D), out = new Map([[1, root]]); let lv = [[1, root]]; for (let g = 1; g < gens && lv.length && out.size < max; g++) { const nx = []; lv.forEach(([s, id]) => { const p = par.get(id); if (!p) return; if (p.fa) { out.set(2 * s, p.fa); nx.push([2 * s, p.fa]); } if (p.mo) { out.set(2 * s + 1, p.mo); nx.push([2 * s + 1, p.mo]); } }); lv = nx; } return out; };
    const yrs = p => (p.by || p.dy ? `${p.by || '?'}–${p.dy || (p.liv ? '' : '?')}` : '');
    const sx = p => (p?.s === 'h' ? 'h' : p?.s === 'f' ? 'f' : '');

    const dataOf = {
        n1descfan: (D, q) => { const r = q.root || D.root; const {ids, gen} = descendants(D, r, q.gens || 4, 3000); if (ids.length < 2) throw new Error(i18n('Aucun descendant trouvé pour cette personne.'));
            const {par} = links(D), up = id => { const pp = par.get(id); return [pp?.fa, pp?.mo].find(x => x && gen.has(x)) || 0; };
            const kept = q.keep ? new Set(ids.filter(id => id === r || q.keep(id))) : null, shown = kept ? ids.filter(id => kept.has(id)) : ids;
            const parentOf = id => { let x = up(id); while (kept && x && !kept.has(x)) x = up(x); return x; };
            return {rows: shown.map(id => { const p = D.byId.get(id) || {}; const parent = id === r ? '' : String(parentOf(id) || ''); return {id: String(id), parent, name: p.n || '?', sex: sx(p), years: yrs(p), pid: p.pid ? String(p.pid) : ''}; }),
                o: {gens: q.gens || 4}, title: i18n('Descendance de {name}', {name: D.byId.get(r)?.n || ''}), msg: i18n('{n} descendants pris dans ta base.', {n: ids.length - 1})}; },
        n1genogram: (D, q) => { const r = q.root || D.root, {par, kids, spouses} = links(D); if (!D.byId.has(r)) throw new Error(i18n('Choisis d’abord une personne.'));
            const keep = new Set([r]); const up = q.gens === 'g4' ? 2 : 1; let lv = [r];
            for (let g = 0; g < up; g++) { const nx = []; lv.forEach(x => { const p = par.get(x); [p?.fa, p?.mo].forEach(y => { if (y && !keep.has(y)) { keep.add(y); nx.push(y); } }); }); lv = nx; }
            const tops = [...lv]; const st = tops.map(x => [x, 0]), walked = new Set(); while (st.length && keep.size < 150) { const [x, d] = st.pop(); if (d >= up + 1 || walked.has(x)) continue; walked.add(x); (kids.get(x) || []).forEach(c => { keep.add(c); st.push([c, d + 1]); }); }
            [...keep].forEach(x => (spouses.get(x) || []).forEach(s => { if (keep.size < 160) keep.add(s); }));
            if (q.keep) [...keep].forEach(x => { if (x !== r && !q.keep(x)) keep.delete(x); });
            // les jumeaux : mêmes parents, même jour de naissance
            const twinKey = id => { const p = D.byId.get(id), pp = par.get(id); return p?.bd && pp ? `${pp.f}|${p.bd}` : ''; }; const tc = new Map(); keep.forEach(id => { const k = twinKey(id); if (k) tc.set(k, (tc.get(k) || 0) + 1); });
            const rows0 = [...keep].map(id => { const p = D.byId.get(id) || {}, pp = par.get(id); const tk = twinKey(id); return {id: String(id), name: p.n || '?', sex: sx(p), years: yrs(p), dead: p.liv ? '' : '1', father: pp?.fa && keep.has(pp.fa) ? String(pp.fa) : '', mother: pp?.mo && keep.has(pp.mo) ? String(pp.mo) : '', adopted: pp?.ad ? '1' : '', twin: tk && tc.get(tk) > 1 ? tk : '', health: (p.hl || []).join(', '), still: p.sb ? '1' : '', focus: id === r ? '1' : '', pid: p.pid ? String(p.pid) : ''}; });
            const unions = (D.families || []).filter(f => f.a && f.b && keep.has(f.a) && keep.has(f.b)).map(f => ({a: String(f.a), b: String(f.b), status: f.st, year: f.my ? String(f.my) : ''}));
            return {rows: rows0, unions, o: {gens: q.gens || 'g3'}, title: i18n('Génogramme de {name}', {name: D.byId.get(r)?.n || ''}), msg: i18n('{n} personnes prises dans ta base.', {n: rows0.length})}; },
        n1inbreed: (D, q = {}) => { const {par} = links(D), nodes = new Map(); D.people.forEach(p => { const pp = par.get(p.id); nodes.set(p.id, {p: [pp?.fa, pp?.mo].filter(Boolean)}); });
            const all = D.people.map(p => { const pp = par.get(p.id); return {id: String(p.id), name: p.n, sex: sx(p), father: pp?.fa ? String(pp.fa) : '', mother: pp?.mo ? String(pp.mo) : '', pid: p.pid ? String(p.pid) : ''}; });
            const tmp = {rows: all, unions: (D.families || []).filter(f => f.a && f.b).map(f => ({a: String(f.a), b: String(f.b)}))};
            const I = inbreedCouples(tmp, {max: 300}); if (q.keep) I.list = I.list.filter(c => q.keep(Number(I.back.get(c.a))) || q.keep(Number(I.back.get(c.b)))); if (!I.list.length) throw new Error(i18n('Aucun couple dont les deux époux ont un ancêtre commun connu (F = 0).'));
            // on ne garde que les couples consanguins et leurs ancêtres (le tableau reste petit)
            const keep = new Set(); const addAnc = id => { const st = [id]; while (st.length && keep.size < 4000) { const x = st.pop(); if (keep.has(x)) continue; keep.add(x); (nodes.get(x)?.p || []).forEach(y => st.push(y)); } };
            I.list.forEach(c => { addAnc(Number(I.back.get(c.a))); addAnc(Number(I.back.get(c.b))); });
            const rows0 = all.filter(r => keep.has(Number(r.id))).map(r => ({...r, father: keep.has(Number(r.father)) ? r.father : '', mother: keep.has(Number(r.mother)) ? r.mother : ''}));
            const unions = I.list.map(c => ({a: c.key.split('-')[0], b: c.key.split('-')[1]}));
            return {rows: rows0, unions, o: {couple: I.list[0].key}, title: i18n('Consanguinité couple par couple'), msg: i18n('{n} couples dont les époux ont un ancêtre commun.', {n: I.list.length})}; },
        n1famsize: (D, q) => { const {kids: kd} = links(D); const inScope = q.scope === 'desc' && q.root ? new Set(descendants(D, q.root, 12).ids) : null;
            const rows0 = [];
            (D.families || []).forEach(f => { if (inScope && !inScope.has(f.a) && !inScope.has(f.b)) return; if (q.keep && !q.keep(f.a) && !q.keep(f.b)) return; const ks = (f.kids || []).filter(k => !k[1]).map(k => D.byId.get(k[0])).filter(Boolean);
                const y = f.my || (ks.length ? Math.min(...ks.map(k => k.by || 9999)) - 1 : null); if (!y || y > 3000 || (!ks.length && !f.my)) return;
                let adults = 0, unknown = 0; ks.forEach(k => { if (k.by && k.dy) { if (k.dy - k.by >= 15) adults++; } else if ((kd.get(k.id) || []).length || (links(D).spouses.get(k.id) || []).length || (k.liv && k.by && NOW - k.by >= 15)) adults++; else unknown++; });
                const nm = [D.byId.get(f.a)?.n, D.byId.get(f.b)?.n].filter(Boolean).join(' & ');
                rows0.push({label: nm, year: String(y), kids: String(ks.length), adults: unknown ? '' : String(adults)}); });
            if (!rows0.length) throw new Error(i18n('Aucun couple daté dans ta base (mariage ou naissance d’un enfant).'));
            return {rows: rows0.slice(0, 20000), o: {step: q.step || 25}, title: i18n('Taille des familles par époque'), msg: i18n('{n} couples pris dans ta base.', {n: rows0.length})}; },
        n1braid: (D, q) => { const r = q.root || D.root, mode = q.mode || 'q8', gens = mode === 'q4' ? 3 : mode === 'q8' ? 4 : mode === 'q16' ? 5 : (q.gens || 5); const S = ancestors(D, r, gens);
            if (S.size < 3) throw new Error(i18n('Aucun ancêtre trouvé pour cette personne.'));
            const rows0 = [...S.entries()].map(([s, id]) => { const p = D.byId.get(id) || {}; return {sosa: String(s), name: p.n || '?', years: yrs(p), line: p.l ? p.l.toUpperCase() : '', pid: p.pid ? String(p.pid) : ''}; });
            return {rows: rows0, o: {mode, gens}, title: i18n('Les lignées de {name}', {name: D.byId.get(r)?.n || ''}), msg: i18n('{n} ancêtres pris dans ta base.', {n: rows0.length - 1})}; },
        n1history: async (D, q) => { const r = q.root || D.root; let ids = [];
            if (q.who === 'desc') ids = descendants(D, r, 3, 40).ids; else if (q.who === 'one') ids = [r]; else ids = [...ancestors(D, r, q.who === 'anc3' ? 4 : 3).values()];
            const P0 = ids.map(id => D.byId.get(id)).filter(p => p && p.by && (!q.keep || p.id === r || q.keep(p.id))).slice(0, 40); if (!P0.length) throw new Error(i18n('Aucune personne datée pour ce choix.'));
            const lo = Math.min(...P0.map(p => p.by)), hi = Math.max(...P0.map(p => p.dy || (p.liv ? NOW : p.by + 60)));
            const set = new Set(P0.map(p => p.id)), marks = (D.families || []).filter(f => f.my && (set.has(f.a) || set.has(f.b))).slice(0, 20).map(f => ({date: String(f.my), label: i18n('Mariage de {name}', {name: (D.byId.get(set.has(f.a) ? f.a : f.b)?.n || '').split(' ')[0]})}));
            const w = await A().api('world_events', {from: lo, to: Math.min(hi, NOW)});
            const hist = (w.events || []).filter(e => str(e.src) || str(e.url)).filter(e => !(Number(e.level) > 1) || q.all).map(e => ({from: String(e.from), to: String(e.to || e.from), title: str(e.title, 140), cat: str(e.cat, 30), src: str(e.src, 160), url: str(e.url, 400)}));
            return {rows: P0.map(p => ({name: p.n, start: String(p.by), end: p.dy ? String(p.dy) : '', living: p.liv ? '1' : '', pid: p.pid ? String(p.pid) : ''})), marks, hist, title: i18n('Notre famille et l’Histoire'), msg: i18n('{n} vies et {h} événements historiques (avec leur source).', {n: P0.length, h: hist.length})}; },
        n1horizon: (D, q) => { const step = Number(q.step) || 10, top = clamp(Number(q.top) || 8, 2, 30), by = q.by === 'surname' ? 'surname' : 'place', meas = q.meas || 'both';
            const pts = []; D.people.forEach(p => { if (q.keep && !q.keep(p.id)) return; const key = by === 'surname' ? (p.l || '').toUpperCase() : null;
                if ((meas === 'births' || meas === 'both') && p.by) pts.push([key ?? (p.bp ? D.places[p.bp]?.[0] : ''), p.by]); if ((meas === 'deaths' || meas === 'both') && p.dy) pts.push([key ?? (p.dp ? D.places[p.dp]?.[0] : ''), p.dy]); });
            const cnt = new Map(); pts.forEach(([k]) => { if (k) cnt.set(k, (cnt.get(k) || 0) + 1); });
            const keys = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, top).map(([k]) => k); if (!keys.length) throw new Error(i18n('Aucun événement daté avec un lieu ou un nom dans ta base.'));
            const ys = pts.filter(([k]) => keys.includes(k)).map(([, y]) => y), lo = Math.floor(Math.min(...ys) / step) * step, hi = Math.floor(Math.max(...ys) / step) * step;
            if ((hi - lo) / step > 400) throw new Error(i18n('Période trop longue : choisis un pas plus grand.'));
            const rows0 = []; for (let y = lo; y <= hi; y += step) { const r = {label: String(y)}; keys.forEach((_, j) => { r['s' + j] = '0'; }); rows0.push(r); }
            pts.forEach(([k, y]) => { const j = keys.indexOf(k); if (j < 0) return; const r = rows0[Math.floor((Math.floor(y / step) * step - lo) / step)]; if (r) r['s' + j] = String(Number(r['s' + j]) + 1); });
            return {rows: rows0, series: keys.map(name => ({name})), title: by === 'surname' ? i18n('Naissances et décès par nom') : i18n('Naissances et décès par village'), msg: i18n('{n} séries prises dans ta base.', {n: keys.length})}; },
        n1compare: (D, q) => {
            let ga, gb, na, nb, ha = 0, hb = 0;
            if (q.how === 'surname') { const f = s => fold(s); const sa = f(q.sa), sb = f(q.sb); if (!sa || !sb) throw new Error(i18n('Écris les deux noms de famille.'));
                ga = D.people.filter(p => f(p.l) === sa).map(p => p.id); gb = D.people.filter(p => f(p.l) === sb).map(p => p.id); na = String(q.sa).toUpperCase(); nb = String(q.sb).toUpperCase(); }
            else { if (!q.a || !q.b) throw new Error(i18n('Choisis les deux personnes dans les menus.')); ga = descendants(D, q.a, 10).ids; gb = descendants(D, q.b, 10).ids; ha = q.a; hb = q.b;
                na = i18n('Descendants de {name}', {name: D.byId.get(q.a)?.n || ''}); nb = i18n('Descendants de {name}', {name: D.byId.get(q.b)?.n || ''}); }
            if (q.keep) { ga = ga.filter(q.keep); gb = gb.filter(q.keep); }
            if (!ga.length || !gb.length) throw new Error(i18n('Une des deux familles est vide dans ta base.'));
            const A1 = groupStats(ga, D, ha), B1 = groupStats(gb, D, hb);
            return {rows: compareRows(A1, B1), o: {nameA: na, nameB: nb}, title: i18n('{a} et {b}', {a: na, b: nb}), msg: i18n('{a} et {b} personnes comparées.', {a: A1.people, b: B1.people})}; },
    };
    const PK = (name, o = {}) => (window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField({name, kind: 'person', ...o}) : `<input name="${esc(name)}" inputmode="numeric" placeholder="${esc(i18n('n° de fiche'))}">`);
    const startId = () => Number(A()?.state?.bootstrap?.startPersonId) || null;
    const sel = (k, opts, def = '') => `<select data-n1="${k}">${opts.map(([x, l]) => `<option value="${esc(x)}" ${String(x) === String(def) ? 'selected' : ''}>${esc(i18n(l))}</option>`).join('')}</select>`;
    const SHARE = `<label class="ui-toggle"><input type="checkbox" data-n1="share"><i></i>${esc(i18n('🔒 Pour partager : sans les noms des personnes en vie'))}</label>`;
    const ROOT = (label = 'Personne de départ') => `<span class="pk-lab">${esc(i18n(label))}</span>${PK('n1_root', {value: startId()})}`;
    const FORMS = {
        n1descfan: ['🪭 La descendance d’une personne', 'Chaque enfant devient une part sous son parent ; la taille d’une part suit le nombre de ses descendants.', () => `${ROOT('Ancêtre au centre')}<label>${esc(i18n('Générations'))}${sel('gens', [2, 3, 4, 5, 6, 7, 8].map(n => [n, String(n)]), 4)}</label>${SHARE}`],
        n1genogram: ['🧬 Le génogramme d’une personne', 'Ses parents (et grands-parents), ses frères et sœurs, ses enfants, avec les mariages, divorces, jumeaux et adoptions. La santé n’apparaît que si « Santé de la famille » est montrée dans les Réglages, et jamais pour une personne en vie.', () => `${ROOT()}<label>${esc(i18n('Générations'))}${sel('gens', [['g3', 'Parents → enfants (3)'], ['g4', 'Grands-parents → enfants (4)']], 'g3')}</label>${SHARE}`],
        n1inbreed: ['🔁 Les couples de ma base', 'L’app cherche les couples dont les deux époux ont un ancêtre commun, et calcule le coefficient F de leurs enfants (méthode de Wright).', () => SHARE],
        n1famsize: ['👪 Les couples de ma base', 'Pour chaque couple : l’année du mariage (sinon celle du premier enfant), le nombre d’enfants, et ceux arrivés à 15 ans quand les dates le disent.', () => `<label>${esc(i18n('Couples comptés'))}${sel('scope', [['', 'Toute ma base'], ['desc', 'Les descendants de la personne de départ']])}</label>${ROOT()}<label>${esc(i18n('Périodes'))}${sel('step', [[25, 'Quart de siècle'], [50, 'Demi-siècle'], [100, 'Siècle']], 25)}</label>`],
        n1braid: ['🧶 Les lignées d’une personne', 'Chaque fil part d’un ancêtre du haut et descend jusqu’à la personne : les fils se rejoignent à chaque mariage.', () => `${ROOT()}<label>${esc(i18n('Fils'))}${sel('mode', [['q4', '4 quartiers (grands-parents)'], ['q8', '8 quartiers'], ['q16', '16 quartiers'], ['patri', 'Lignées par nom (génération choisie)']], 'q8')}</label><label>${esc(i18n('Générations'))}${sel('gens', [3, 4, 5, 6, 7].map(n => [n, String(n)]), 5)}</label>${SHARE}`],
        n1history: ['🏛️ Des vies de ma base et l’Histoire', 'En haut, les vies choisies ; en bas, les grands événements de la liste « Le monde autour », seulement ceux qui ont une source.', () => `${ROOT()}<label>${esc(i18n('Qui'))}${sel('who', [['anc2', 'La personne, ses parents et grands-parents'], ['anc3', 'Et ses arrière-grands-parents'], ['desc', 'Ses descendants'], ['one', 'Seulement elle']], 'anc2')}</label><label class="ui-toggle"><input type="checkbox" data-n1="all"><i></i>${esc(i18n('Aussi les petits événements'))}</label>${SHARE}`],
        n1horizon: ['〰️ Des séries de ma base', 'Une ligne par village ou par nom, le nombre d’événements à chaque période.', () => `<label>${esc(i18n('Une ligne par'))}${sel('by', [['place', 'Village'], ['surname', 'Nom de famille']])}</label><label>${esc(i18n('Ce qu’on compte'))}${sel('meas', [['both', 'Naissances et décès'], ['births', 'Naissances'], ['deaths', 'Décès']])}</label><label>${esc(i18n('Pas'))}${sel('step', [[5, '5 ans'], [10, '10 ans'], [25, '25 ans']], 10)}</label><label>${esc(i18n('Lignes'))}${sel('top', [4, 6, 8, 12, 16, 20].map(n => [n, String(n)]), 8)}</label>`],
        n1compare: ['↔ Deux familles de ma base', 'Deux branches côte à côte avec les mêmes indicateurs ; « trop peu » quand moins de 5 personnes sont comptées.', () => `<label>${esc(i18n('Comparer'))}${sel('how', [['desc', 'Les descendants de deux personnes'], ['surname', 'Deux noms de famille']])}</label><div data-n1-for="desc"><span class="pk-lab">${esc(i18n('Première personne'))}</span>${PK('n1_a', {value: startId()})}<span class="pk-lab">${esc(i18n('Deuxième personne'))}</span>${PK('n1_b')}</div><div data-n1-for="surname" hidden><label>${esc(i18n('Premier nom'))}<input data-n1="sa" type="text" maxlength="60"></label><label>${esc(i18n('Deuxième nom'))}<input data-n1="sb" type="text" maxlength="60"></label></div>${SHARE}`],
    };
    const appOf = k => ({
        html: () => { const [h, p, f] = FORMS[k]; return `<div class="h-dg-app gn-app"><h4>${esc(i18n(h))}</h4><p class="muted">${esc(i18n(p))}</p>${f()}<button type="button" class="button small" data-n1-go>${esc(i18n('Prendre dans ma base'))}</button><p class="muted" data-n1-msg aria-live="polite"></p></div>`; },
        bind: (pane, io) => {
            const btn = pane.querySelector('[data-n1-go]'), msg = pane.querySelector('[data-n1-msg]'); if (!btn) return;
            // 〰️ courbes compactes : aussi « 🧮 Compter dans ma base » (le bloc commun : une ligne par date regroupée, une courbe par série ou par donnée en plus)
            if (k === 'n1horizon') ext.diagramAppOpts?.countBlock?.(pane, k, io, res => { const {names, rows} = ext.diagramAppOpts.countSeries(res);
                return {rows: rows.map(r => ({label: r.label, ...Object.fromEntries(names.map((_, i) => ['s' + i, r.values[i] === null || r.values[i] === undefined ? '' : r.values[i]]))})), series: names.map(n => ({name: n}))}; });
            const v = key => pane.querySelector(`[data-n1="${key}"]`), field = name => Number(pane.querySelector(`[name="${name}"]`)?.value) || 0;
            const how = () => pane.querySelectorAll('[data-n1-for]').forEach(d => { d.hidden = d.dataset.n1For !== (v('how')?.value || 'desc'); });
            v('how')?.addEventListener('change', how);
            btn.addEventListener('click', async () => {
                btn.disabled = true; if (msg) msg.innerHTML = window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n('Lecture de ta généalogie…'), {inline: true}) : esc(i18n('Lecture de ta généalogie…'));
                try {
                    const D = await loadBase(v('share')?.checked ? '1' : '');
                    if (pane._critReady) await pane._critReady; // « ＋ Ajouter un critère » (heritage-diagrams.js) : les personnes qui répondent
                    const crit = pane._critIds || null; if (crit && k !== 'n1braid') pane._critUsed = true;
                    const q = {root: field('n1_root') || startId() || D.root, gens: v('gens') ? (/^g/.test(v('gens').value) ? v('gens').value : Number(v('gens').value)) : 0, scope: v('scope')?.value || '', step: Number(v('step')?.value) || 0, mode: v('mode')?.value || '', who: v('who')?.value || '', all: !!v('all')?.checked,
                        by: v('by')?.value || '', meas: v('meas')?.value || '', top: Number(v('top')?.value) || 0, how: v('how')?.value || '', a: field('n1_a'), b: field('n1_b'), sa: v('sa')?.value || '', sb: v('sb')?.value || '',
                        keep: crit ? id => crit.has(Number(id)) : null};
                    const r = await dataOf[k](D, q), s = io.spec();
                    ['rows', 'unions', 'marks', 'hist', 'series'].forEach(key => { if (r[key]) s[key] = r[key]; });
                    s.o = {...(s.o || {}), ...(r.o || {})}; if (!s.o.title || s.o.title === K[k].sample().o?.title) s.o.title = r.title;
                    io.apply(s); A().toast?.(r.msg || i18n('Données prises dans ta base.')); if (msg?.isConnected) msg.textContent = '';
                } catch (e) { if (msg) msg.textContent = '⚠️ ' + (e.message || e); } finally { btn.disabled = false; }
            });
        },
    });

    /* ═════════ Les types ═════════ */
    const H_OPT = C('height', 'Hauteur au plus', 'number', {unit: 'px', min: 80, max: 2400});
    const KINDS = {
        n1descfan: {icon: '🪭', label: 'Éventail de descendance', group: 'Généalogie', render: descFan, legend: 'bottom', help: 'Les descendants d’une personne en éventail : une part par enfant, de génération en génération.',
            grids: [{key: 'rows', label: 'Les personnes (numéro → numéro du parent)', cols: [C('id', 'Numéro'), C('parent', 'Numéro du parent (vide = au centre)'), C('name', 'Nom'), C('sex', 'Sexe (h, f)'), C('years', 'Dates')]}],
            options: [C('gens', 'Générations', 'range', {min: 1, max: 8, def: 4}), C('shape', 'Forme', 'select', {choices: [['half', 'Demi-cercle'], ['three', 'Trois quarts'], ['full', 'Cercle complet']], def: 'half'}),
                C('colorBy', 'Couleurs', 'select', {choices: [['branch', 'Une par branche (enfant de la personne)'], ['sex', 'Selon le sexe'], ['gen', 'Une par génération']], def: 'branch'}),
                C('size', 'Taille des parts', 'select', {choices: [['', 'Selon le nombre de descendants'], ['equal', 'Égale entre frères et sœurs']]}), C('labels', 'Dans les parts', 'select', {choices: [['', 'Le nom'], ['both', 'Le nom et les dates'], ['none', 'Rien']]}),
                C('center', 'Taille du centre', 'range', {unit: '%', min: 6, max: 40, def: 18}), C('border', 'Traits blancs entre les parts', 'check', {def: true}), H_OPT],
            sample: () => ({o: {title: i18n('Descendance de Jean MAZAUD'), gens: 3, labels: 'name'}, rows: sampleDesc()}), fromApp: appOf('n1descfan')},
        n1genogram: {icon: '🧬', label: 'Génogramme', group: 'Généalogie', render: genogram, noLegend: true, help: 'Trois générations autour d’une personne, avec les symboles du génogramme : mariages, divorces, jumeaux, adoptions, décès.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('id', 'Numéro'), C('name', 'Nom'), C('sex', 'Sexe (h, f)'), C('years', 'Dates'), C('dead', 'Décédé (1)'), C('father', 'Numéro du père'), C('mother', 'Numéro de la mère'), C('adopted', 'Adopté (1)'), C('twin', 'Jumeaux (même lettre)'), C('still', 'Enfant sans vie (1)'), C('health', 'Santé (facultatif)'), C('focus', 'Personne choisie (1)')]},
                {key: 'unions', label: 'Les couples', cols: [C('a', 'Numéro A'), C('b', 'Numéro B'), C('status', 'Lien (mariage, union, séparés, divorcés)'), C('year', 'Année')]}],
            options: [C('gens', 'Générations', 'select', {choices: [['g3', 'Parents → enfants (3)'], ['g4', 'Grands-parents → enfants (4)']], def: 'g3'}), C('years', 'Écrire les dates', 'check', {def: true}),
                C('health', 'Montrer la santé notée', 'check', {def: true}), C('healthColor', 'Couleur de la santé', 'color', {def: '#c0392b'}), C('legendSyms', 'Légende des symboles', 'check', {def: true})],
            sample: () => ({o: {title: i18n('Génogramme de Claude MAZAUD'), gens: 'g4'}, ...sampleGeno()}), fromApp: appOf('n1genogram')},
        n1inbreed: {icon: '🔁', label: 'Consanguinité couple par couple', group: 'Généalogie', render: inbreed, noLegend: true, help: 'Pour chaque couple dont les époux ont un ancêtre commun : le coefficient F (Wright), du plus fort au plus faible, et le chemin du couple choisi.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('id', 'Numéro'), C('name', 'Nom'), C('sex', 'Sexe (h, f)'), C('father', 'Numéro du père'), C('mother', 'Numéro de la mère')]},
                {key: 'unions', label: 'Couples sans enfant noté (facultatif)', cols: [C('a', 'Numéro A'), C('b', 'Numéro B')]}],
            options: [C('couple', 'Couple montré (numéros « A-B », vide = le plus fort)'), C('top', 'Couples dans la liste', 'range', {min: 1, max: 60, def: 12}), C('barColor', 'Couleur des barres', 'color', {def: '#b07aa1'}), C('selColor', 'Couleur du couple montré', 'color', {def: '#e15759'})],
            sample: () => ({o: {title: i18n('Consanguinité couple par couple'), couple: '7-8'}, ...sampleInbreed()}), fromApp: appOf('n1inbreed')},
        n1famsize: {icon: '👪', label: 'Taille des familles par époque', group: 'Couples et familles', render: famSize, legend: 'bottom', help: 'Le nombre d’enfants par couple, période par période (boîtes ou barres), et combien sont arrivés à 15 ans.',
            grids: [{key: 'rows', label: 'Les couples', cols: [C('label', 'Couple'), C('year', 'Année (mariage)'), C('kids', 'Enfants', 'number'), C('adults', 'Arrivés à 15 ans (vide = on ne sait pas)', 'number')]}],
            options: [C('step', 'Périodes', 'select', {choices: [[25, 'Quart de siècle'], [50, 'Demi-siècle'], [100, 'Siècle'], [10, 'Décennie']], def: 25}), C('style', 'Dessin', 'select', {choices: [['box', 'Boîtes (médiane, quartiles)'], ['bars', 'Barres empilées (moyennes)']], def: 'box'}),
                C('counts', 'Écrire le nombre de couples', 'check', {def: true}), C('kidsColor', 'Couleur des enfants', 'color', {def: '#4e79a7'}), C('adultsColor', 'Couleur des « arrivés à 15 ans »', 'color', {def: '#59a14f'}), C('youngColor', 'Couleur des « morts avant 15 ans »', 'color', {def: '#e15759'}), H_OPT],
            sample: () => ({o: {title: i18n('Enfants par couple, quart de siècle par quart de siècle'), step: 25}, rows: sampleFam()}), fromApp: appOf('n1famsize')},
        n1braid: {icon: '🧶', label: 'Tresse des lignées', group: 'Généalogie', render: braid, legend: 'bottom', help: 'Chaque lignée est un fil de couleur qui descend jusqu’à toi : les fils se rejoignent et se croisent à chaque mariage. Joli à imprimer.',
            grids: [{key: 'rows', label: 'Les ancêtres (numéro Sosa)', cols: [C('sosa', 'N° Sosa', 'number'), C('name', 'Nom'), C('years', 'Dates'), C('line', 'Lignée (nom, facultatif)')]}],
            options: [C('mode', 'Fils', 'select', {choices: [['q4', '4 quartiers (grands-parents)'], ['q8', '8 quartiers'], ['q16', '16 quartiers'], ['patri', 'Lignées par nom']], def: 'q8'}), C('gens', 'Générations (lignées par nom)', 'range', {min: 3, max: 7, def: 5, when: s => s.o?.mode === 'patri'}),
                C('weave', 'Tisser (les fils se croisent)', 'check', {def: true}), C('labels', 'Noms', 'select', {choices: [['', 'En haut et à chaque génération'], ['top', 'Seulement en haut']]}), C('thick', 'Épaisseur des fils', 'range', {min: 1.5, max: 24, step: .5, def: 8}), C('genH', 'Hauteur d’une génération', 'range', {unit: 'px', min: 36, max: 260, def: 80})],
            sample: () => ({o: {title: i18n('Les huit quartiers de Jean MAZAUD'), mode: 'q8'}, rows: sampleBraid()}), fromApp: appOf('n1braid')},
        n1history: {icon: '🏛️', label: 'Notre famille et l’Histoire', group: 'Frises', render: history, legend: 'bottom', help: 'Deux bandes : en haut les vies et événements de la famille, en bas les grands événements de l’Histoire (seulement ceux qui ont une source).',
            grids: [{key: 'rows', label: 'Les vies', cols: [C('name', 'Nom'), C('start', 'Naissance'), C('end', 'Décès'), C('living', 'En vie (1)')]}, {key: 'marks', label: 'Événements de la famille', cols: [C('date', 'Date'), C('label', 'Quoi')]},
                {key: 'hist', label: 'Événements historiques (avec leur source)', cols: [C('from', 'Début'), C('to', 'Fin'), C('title', 'Titre'), C('cat', 'Sorte (guerre, épidémie…)'), C('src', 'Source'), C('url', 'Adresse de la source')]}],
            options: [C('theme', 'Thème', 'select', {choices: [['', 'Tous'], ['guerre', 'Guerres'], ['sante', 'Épidémies, famines, climat'], ['politique', 'Régimes, lois, crises'], ['sciences', 'Inventions et découvertes'], ['societe', 'Société et religion']]}),
                C('maxHist', 'Événements historiques au plus', 'range', {min: 1, max: 120, def: 24}), C('from', 'Début (année, vide = auto)', 'number'), C('to', 'Fin (année, vide = auto)', 'number'), C('guides', 'Traits de repère entre les bandes', 'check', {def: true}), C('sources', 'Liste des sources', 'check', {def: true}), C('famColor', 'Couleur de la famille', 'color', {def: '#4e79a7'})],
            sample: () => ({o: {title: i18n('Notre famille et l’Histoire')}, ...sampleHistory()}), fromApp: appOf('n1history')},
        n1horizon: {icon: '〰️', label: 'Courbes compactes (horizon)', group: 'Chiffres', render: horizon, legend: 'bottom', help: 'Beaucoup de courbes dans peu de place : chaque série est pliée en bandes de couleur (plus foncé = plus haut).',
            grids: [{key: 'rows', label: 'Les dates (une ligne chacune) et une colonne par série', series: true, cols: [C('label', 'Date')]}],
            options: [C('bands', 'Bandes', 'range', {min: 2, max: 4, def: 3}), C('measure', 'Mesure', 'select', {choices: [['', 'Les nombres'], ['dev', 'L’écart à la moyenne de la série']]}), C('scale', 'Échelle', 'select', {choices: [['', 'La même pour toutes'], ['own', 'Une par série']]}),
                C('rowH', 'Hauteur d’une ligne', 'range', {unit: 'px', min: 12, max: 120, def: 30}), C('posColor', 'Couleur (au-dessus)', 'color', {def: '#2b6cb0'}), C('negColor', 'Couleur (en dessous)', 'color', {def: '#c0392b'})],
            sample: () => ({o: {title: i18n('Naissances et décès par village'), bands: 3}, ...sampleHorizon()}), fromApp: appOf('n1horizon')},
        n1compare: {icon: '↔', label: 'Comparer deux familles', group: 'Couples et familles', render: compare, legend: 'bottom', help: 'Deux branches côte à côte avec les mêmes indicateurs : âge au décès, enfants, distance au berceau, signature, métiers, mobilité.',
            grids: [{key: 'rows', label: 'Les indicateurs', cols: [C('label', 'Indicateur'), C('unit', 'Unité'), C('kind', 'Sorte (num, pct, text)'), C('a', 'Famille A'), C('na', 'Comptés A', 'number'), C('b', 'Famille B'), C('nb', 'Comptés B', 'number')]}],
            options: [C('nameA', 'Nom de la famille A'), C('nameB', 'Nom de la famille B'), C('colorA', 'Couleur A', 'color', {def: '#4e79a7'}), C('colorB', 'Couleur B', 'color', {def: '#f28e2b'}), C('minN', '« Trop peu » en dessous de', 'number', {min: 1, max: 100, def: 5})],
            sample: () => ({o: {title: i18n('Comparer deux familles'), ...sampleCompare().o}, rows: sampleCompare().rows}), fromApp: appOf('n1compare')},
    };
    Object.assign(K, KINDS);
    // « Graphique » en tête de « Partir des données » : des points de départ tout prêts (heritage-diagram-graphique.js)
    const S1 = k => `[data-n1="${k}"]`, SHARED = {[S1('share')]: true};
    const PRESETS = {
        n1descfan: [['Enfants et petits-enfants', {[S1('gens')]: '2'}], ['Sur 4 générations', {[S1('gens')]: '4'}], ['Le plus loin possible (8 générations)', {[S1('gens')]: '8'}], ['Pour partager (sans les vivants)', {[S1('gens')]: '4', ...SHARED}]],
        n1genogram: [['Parents → enfants (3)', {[S1('gens')]: 'g3'}], ['Grands-parents → enfants (4)', {[S1('gens')]: 'g4'}], ['Pour partager (sans les vivants)', {[S1('gens')]: 'g3', ...SHARED}]],
        n1inbreed: [['Toute ma base', {[S1('share')]: false}], ['Pour partager (sans les vivants)', SHARED]],
        n1famsize: [['Toute ma base, par quart de siècle', {[S1('scope')]: '', [S1('step')]: '25'}], ['Toute ma base, par siècle', {[S1('scope')]: '', [S1('step')]: '100'}], ['Mes descendants, par quart de siècle', {[S1('scope')]: 'desc', [S1('step')]: '25'}]],
        n1braid: [['4 quartiers (grands-parents)', {[S1('mode')]: 'q4'}], ['8 quartiers', {[S1('mode')]: 'q8'}], ['16 quartiers', {[S1('mode')]: 'q16'}], ['Lignées par nom sur 6 générations', {[S1('mode')]: 'patri', [S1('gens')]: '6'}]],
        n1history: [['La personne, ses parents et grands-parents', {[S1('who')]: 'anc2'}], ['Et ses arrière-grands-parents', {[S1('who')]: 'anc3'}], ['Ses descendants', {[S1('who')]: 'desc'}]],
        n1horizon: [['Naissances et décès par village', {[S1('by')]: 'place', [S1('meas')]: 'both'}], ['Naissances par nom de famille', {[S1('by')]: 'surname', [S1('meas')]: 'births'}], ['Décès par village, par 25 ans', {[S1('by')]: 'place', [S1('meas')]: 'deaths', [S1('step')]: '25'}]], // + ceux de « Compter dans ma base » : heritage-diagram-graphique.js (MORE)
        n1compare: [['Les descendants de deux personnes', {[S1('how')]: 'desc'}], ['Deux noms de famille', {[S1('how')]: 'surname'}]],
    };
    const panels = () => { const P0 = ext.diagramGraphique?.PANELS; if (!P0) return false; Object.entries(PRESETS).forEach(([k, v]) => { if (!P0[k]) P0[k] = v.map(([l, set]) => [i18n(l), set]); }); return true; };
    if (!panels() && typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', panels, {once: true});
    ext.diagramNouveaux1 = {KINDS: Object.keys(KINDS), descLayout, genoLayout, inbreedCouples, famStats, braidThreads, historyEvents, horizonFold, horizonData, groupStats, compareRows, dataOf, links, descendants, ancestors, loadBase, reset: () => { base = null; }};
})();
