/* LCNDA — 📊 Six diagrammes de plus (ajoutés au catalogue de heritage-diagrams-render.js) :
 *  ⏳ sablier (ascendants au-dessus, descendants au-dessous d'une personne) · 📅 diagramme de Gantt (tâches de recherche, chantiers)
 *  🧠 carte mentale (une idée au centre, ses branches) · 🎯 barres en cercle (classement radial) · 🫧 bulles groupées (noms, métiers, lieux)
 *  ⭕ anneaux d'avancement (une branche, un objectif : où on en est).
 * Chaque sorte : {icon, label, group, render(spec, W, fs) → {h, svg, legend, desc}, grids, options, sample}.
 * Tout texte passe par esc() ; couleurs vérifiées (R.color) ; tailles et nombres bornés.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));
    const plural = (n, one, many) => (window.LCNDA_I18N?.plural ? window.LCNDA_I18N.plural(n, one, many) : `${n} ${Math.abs(n) < 2 ? one : many || one + 's'}`);
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender; if (!R?.KINDS) return;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const num = v => { const n = typeof v === 'number' ? v : R.num ? R.num(v) : Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
    const color = (c, d) => R.color(c, d);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r2 = v => Math.round((Number.isFinite(v) ? v : 0) * 100) / 100;
    const NF = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1}), fmt = n => NF.format(Number(n) || 0);
    const TAU = Math.PI * 2;
    const pal = spec => R.PALETTES?.[spec.o?.palette] || R.PALETTES?.vive || ['#4e79a7', '#f28e2b', '#e15759', '#76b7b2', '#59a14f', '#edc948', '#b07aa1', '#ff9da7', '#9c755f', '#bab0ac'];
    const pick = (spec, i, c) => color(c, pal(spec)[((i % pal(spec).length) + pal(spec).length) % pal(spec).length]);
    const textW = (s, fs) => [...String(s ?? '')].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .28 : /[mwMW@]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : .55), 0) * fs;
    const cut = (s, max, fs) => { s = String(s ?? ''); if (textW(s, fs) <= max) return s; const n = Math.max(2, Math.ceil(max / fs / .27) + 2); if (s.length > n) s = s.slice(0, n); while (s.length > 1 && textW(s + '…', fs) > max) s = s.slice(0, -1); return s.length > 1 ? s + '…' : ''; };
    const T = (x, y, s, {size = 12, anchor = 'start', weight = 400, fill = 'currentColor', baseline = 'middle', op = 0} = {}) =>
        `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="${anchor}" dominant-baseline="${baseline}" font-weight="${weight}" fill="${esc(fill)}"${op ? ` fill-opacity="${op}"` : ''}>${esc(s)}</text>`;
    const tip = s => `<title>${esc(s)}</title>`;
    const rgb = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
    const contrast = c => { const a = rgb(c); if (!a) return '#1d1d1f'; return (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000 > 150 ? '#1d1d1f' : '#ffffff'; };
    const rowsOf = (spec, key = 'rows', max = 2000) => (Array.isArray(spec[key]) ? spec[key] : []).filter(r => r && typeof r === 'object' && !Array.isArray(r)).slice(0, max);
    const str = (v, n = 120) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
    const C = (k, label, type = 'text', extra = {}) => ({k, label, type, ...extra});
    const empty = (W, fs, msg) => { msg = i18n(msg); return {h: 60, svg: T(W / 2, 30, msg, {anchor: 'middle', size: fs, fill: '#888888'}), legend: [], desc: msg}; };
    const H_OPT = C('height', 'Hauteur du dessin (0 = automatique)', 'range', {unit: 'px', min: 0, max: 1600, step: 10, def: 0});
    const P = (cx, cy, r, a) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    const arc = (cx, cy, r0, r1, a0, a1) => { if (a1 - a0 > Math.PI * 1.98) { const m = (a0 + a1) / 2; return arc1(cx, cy, r0, r1, a0, m) + arc1(cx, cy, r0, r1, m, a1); } return arc1(cx, cy, r0, r1, a0, a1); };
    const arc1 = (cx, cy, r0, r1, a0, a1) => { const big = a1 - a0 > Math.PI ? 1 : 0, [x0, y0] = P(cx, cy, r1, a0), [x1, y1] = P(cx, cy, r1, a1), [x2, y2] = P(cx, cy, r0, a1), [x3, y3] = P(cx, cy, r0, a0);
        return `M${r2(x0)} ${r2(y0)}A${r2(r1)} ${r2(r1)} 0 ${big} 1 ${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}A${r2(r0)} ${r2(r0)} 0 ${big} 0 ${r2(x3)} ${r2(y3)}Z`; };
    /** une année (« 1890 », « vers 1890 », « 1890-05-03 ») ou une date ISO → nombre d'années (décimal) */
    const yearOf = v => { const s = str(v, 40); let m = s.match(/^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?/); if (m) return +m[1] + (+m[2] - 1) / 12 + ((+m[3] || 1) - 1) / 365; m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (m) return +m[3] + (+m[2] - 1) / 12 + (+m[1] - 1) / 365; m = s.match(/-?\d{1,4}/); return m ? +m[0] : null; };

    /* ═════════ ⏳ Sablier : ascendants (générations −1, −2…) au-dessus, descendants (+1, +2…) au-dessous ═════════ */
    function hourglass(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 600).map(r => ({name: str(r.name, 80), gen: Math.round(clamp(num(r.gen), -8, 8)), dates: str(r.dates, 40), note: str(r.note, 120), sosa: Math.floor(num(r.sosa)), parent: str(r.parent, 80), value: str(r.value, 40)})).filter(r => r.name);
        if (!list.some(r => r.gen === 0)) return empty(W, fs, 'Ajoute la personne du milieu (génération 0), puis ses ascendants (−1, −2…) et ses descendants (1, 2…).');
        if (o.shape === 'fans') return doubleFan(spec, list, W, fs);
        const gens = [...new Set(list.map(r => r.gen))].sort((a, b) => a - b), rowH = clamp(num(o.rowHeight) || fs * 3.4, fs * 2.2, 140), gap = clamp(num(o.gap) || fs * 1.6, 6, 100);
        const top = clamp(num(o.top), 0, 40) || 4, cUp = color(o.upColor, '#4e79a7'), cDown = color(o.downColor, '#59a14f'), cMid = color(o.midColor, '#e15759');
        // 🎬 la construction (o.avance) : la personne, puis une génération de plus en haut et en bas
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, far = Math.max(1, ...gens.map(Math.abs)), kg = g => (av === null || !g ? 1 : AX.prog(av, Math.abs(g) - 1, far)); if (av !== null) AX.sayGen(av, far + 1);
        let svg = '', y = top; const pos = new Map(), lw = o.genLabels !== false && W > 420 ? fs * 6.2 : 0, AW = W - lw; // la place des noms de générations, à gauche
        gens.forEach(g => {
            const row = list.filter(r => r.gen === g), n = row.length, bw = Math.min(AW * .4, Math.max(fs * 4, (AW - 8) / n - 6)), total = n * bw + (n - 1) * 6, x0 = lw + (AW - total) / 2;
            row.forEach((r, i) => { const x = x0 + i * (bw + 6), c = g < 0 ? cUp : g > 0 ? cDown : cMid, ink = contrast(c);
                const at0 = svg.length;
                svg += `<g>${tip(`${r.name}${r.dates ? ' · ' + r.dates : ''}${r.note ? ' — ' + r.note : ''}`)}<rect x="${r2(x)}" y="${r2(y)}" width="${r2(bw)}" height="${r2(rowH)}" rx="${r2(clamp(num(o.radius ?? 6), 0, 30))}" fill="${c}" fill-opacity="${g === 0 ? 1 : .88}"/>`
                    + T(x + bw / 2, y + rowH * (r.dates && rowH > fs * 2.6 ? .38 : .5), cut(r.name, bw - 8, fs * (g === 0 ? 1 : .9)), {size: fs * (g === 0 ? 1 : .9), anchor: 'middle', weight: g === 0 ? 700 : 600, fill: ink})
                    + (r.dates && rowH > fs * 2.6 ? T(x + bw / 2, y + rowH * .72, cut(r.dates, bw - 8, fs * .75), {size: fs * .75, anchor: 'middle', fill: ink, op: .85}) : '') + '</g>';
                if (av !== null) svg = svg.slice(0, at0) + AX.pop(kg(g) * 2 - 1, x + bw / 2, y + rowH / 2, svg.slice(at0));
                pos.set(r, [x + bw / 2, y]); });
            if (lw && kg(g) > .5) svg += T(4, y + rowH / 2, g === 0 ? '' : g < 0 ? (-g === 1 ? i18n('Parents') : -g === 2 ? i18n('Grands-parents') : i18n('Gén. {g}', {g: String(g)})) : (g === 1 ? i18n('Enfants') : g === 2 ? i18n('Petits-enfants') : i18n('Gén. +{g}', {g: String(g)})), {size: fs * .7, op: .6});
            y += rowH + gap;
        });
        if (o.links !== false) { const mid = list.find(r => r.gen === 0), [mx, my] = pos.get(mid); let lines = '';
            list.filter(r => r.gen !== 0).forEach(r => { const [x, yy] = pos.get(r); const fromY = r.gen < 0 ? yy + rowH : yy; const toY = r.gen < 0 ? my : my + rowH, k = kg(r.gen) * 2; if (k <= 0) return; lines += `<path${k < 1 ? AX.dash(k, true) : ''} d="M${r2(x)} ${r2(fromY)}C${r2(x)} ${r2((fromY + toY) / 2)} ${r2(mx)} ${r2((fromY + toY) / 2)} ${r2(mx)} ${r2(toY)}" fill="none" stroke="currentColor" stroke-opacity=".22" stroke-width="1.2"/>`; });
            svg = lines + svg; }
        const up = list.filter(r => r.gen < 0).length, down = list.filter(r => r.gen > 0).length;
        return {h: Math.max(num(o.height) || 0, y - gap + 4), svg, legend: [{label: 'Ascendants', color: cUp}, {label: 'La personne', color: cMid}, {label: 'Descendants', color: cDown}], desc: i18n('Sablier : {a} au-dessus, {b} au-dessous.', {a: plural(up, 'ascendant'), b: plural(down, 'descendant')})};
    }
    /** ⏳ la forme « deux éventails » : les ascendants en demi-cercle au-dessus (place = n° Sosa), les descendants en demi-cercle au-dessous */
    function doubleFan(spec, list, W, fs) {
        const o = spec.o || {}, me = list.find(r => r.gen === 0), up = list.filter(r => r.gen < 0), down = list.filter(r => r.gen > 0);
        const G1 = clamp(Math.max(0, ...up.map(r => -r.gen)), 0, 8), G2 = clamp(Math.max(0, ...down.map(r => r.gen)), 0, 8), G = Math.max(1, G1, G2);
        // les ascendants : à leur place Sosa (2 = père, 3 = mère, 4…7 grands-parents) ; sans numéro, la première place libre
        const slot = new Map();
        for (let g = 1; g <= G1; g++) { const row = up.filter(r => -r.gen === g), lo = 2 ** g, hi = 2 ** (g + 1);
            row.forEach(r => { if (r.sosa >= lo && r.sosa < hi && !slot.has(r.sosa)) slot.set(r.sosa, r); else r.free = true; });
            row.filter(r => r.free).forEach(r => { for (let s0 = lo; s0 < hi; s0++) if (!slot.has(s0)) { slot.set(s0, r); break; } }); }
        // les descendants : chacun sous son parent (colonne « Parent », sinon le dernier de la génération d'avant)
        const kids = new Map([[me, []]]);
        for (let g = 1; g <= G2; g++) { const prev = g === 1 ? [me] : down.filter(r => r.gen === g - 1);
            down.filter(r => r.gen === g).forEach((r, i, row) => { const at = list.indexOf(r); const p = (r.parent && prev.find(q => q.name.toLowerCase() === r.parent.toLowerCase())) || [...prev].filter(q => list.indexOf(q) < at).pop() || prev[0]; if (!p) return; if (!kids.has(p)) kids.set(p, []); kids.get(p).push(r); kids.set(r, kids.get(r) || []); void row; }); }
        const weight = r => 1 + (kids.get(r) || []).reduce((a, k) => a + weight(k), 0);
        const gap = fs * .8, maxR = Math.max(60, Math.min(W / 2 - 6, num(o.height) > 200 ? (num(o.height) - gap) / 2 : W * .45)), r0 = clamp(maxR * .16, fs * 2.6, maxR * .3), ring = (maxR - r0) / G;
        const upR = r0 + G1 * ring, dnR = r0 + G2 * ring, cx = W / 2, cy = Math.max(upR, r0) + 4;
        const cUp = color(o.upColor, '#4e79a7'), cMat = color(o.matColor, '#b07aa1'), cDown = color(o.downColor, '#59a14f'), cMid = color(o.midColor, '#e15759'), by = o.fanColor || 'side';
        const vals = list.map(r => r.value).filter(x => x !== '' && Number.isFinite(Number(String(x).replace(',', '.')))).map(x => Number(String(x).replace(',', '.'))), vlo = Math.min(...vals), vhi = Math.max(...vals);
        const lowC = color(o.lowColor, '#fde0c5'), highC = color(o.highColor, '#b3261e');
        const tint = (c, g) => mixC(c, '#ffffff', clamp((g - 1) * .13, 0, .6));
        const fill = (r, side, g, branch) => { if (by === 'value') { const x = Number(String(r?.value ?? '').replace(',', '.')); return r && r.value !== '' && Number.isFinite(x) && vals.length ? mixC(lowC, highC, vhi > vlo ? (x - vlo) / (vhi - vlo) : 1) : '#d5d9df'; }
            if (by === 'gen') return tint(side === 'down' ? cDown : cUp, g); return side === 'down' ? tint(pick(spec, branch + 4), g) : tint(side === 'pat' ? cUp : cMat, g); };
        const label = (a0, a1, rA, rB, r, f) => { const am = (a0 + a1) / 2, rm = (rA + rB) / 2, arcL = rm * (a1 - a0), depth = rB - rA, [x, y] = P(cx, cy, rm, am);
            let deg = am * 180 / Math.PI, rot, room, size; if (arcL > depth * 1.15) { rot = deg + 90; room = arcL * .9; size = Math.min(fs * .8, depth * .36); } else { rot = deg; room = depth * .9; size = Math.min(fs * .78, arcL * .5); }
            rot = ((rot % 360) + 360) % 360; if (rot > 90 && rot < 270) rot -= 180; if (size < 5) return '';
            const t = cut(r.name, room, size); if (!t) return '';
            return `<text x="${r2(x)}" y="${r2(y)}" font-size="${r2(size)}" text-anchor="middle" dominant-baseline="middle" font-weight="600" fill="${contrast(f)}" transform="rotate(${r2(rot)} ${r2(x)} ${r2(y)})">${esc(t)}</text>`; };
        let svg = '';
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, kr = rA => (av === null ? 1 : AX.prog(av, Math.round((rA - r0) / ring), G)); if (av !== null) AX.sayGen(av, G + 1); // 🎬 un anneau de plus en haut et en bas
        const part = (a0, a1, rA, rB, r, f, dashed) => (av === null ? part1(a0, a1, rA, rB, r, f, dashed) : (rings.push([rA, AX.ringOut(kr(rA), cx, cy, rA, rB, part1(a0, a1, rA, rB, r, f, dashed))]), '')), rings = [];
        const part1 = (a0, a1, rA, rB, r, f, dashed) => `<g>${r ? tip(`${r.name}${r.dates ? ' · ' + r.dates : ''}${r.value ? ' · ' + r.value : ''}${r.note ? ' — ' + r.note : ''}`) : tip(i18n('Ancêtre à trouver'))}<path d="${arc(cx, cy, rA, rB, a0, a1)}" fill="${f}" stroke="#ffffff" stroke-width="1"${dashed ? ' fill-opacity=".25" stroke-dasharray="3 2"' : ''}/>${r ? label(a0, a1, rA, rB, r, f) : ''}</g>`;
        // en haut : de π (à gauche, côté paternel) à 2π (à droite, côté maternel)
        for (let g = 1; g <= G1; g++) { const n = 2 ** g, rA = r0 + (g - 1) * ring, rB = rA + ring - 1;
            for (let i = 0; i < n; i++) { const s0 = n + i, r = slot.get(s0), a0 = Math.PI + Math.PI * i / n, a1 = a0 + Math.PI / n, side = i < n / 2 ? 'pat' : 'mat';
                if (r) svg += part(a0, a1, rA, rB, r, fill(r, side, g));
                else if (o.emptyCells !== false && (g === 1 || slot.has(s0 >> 1))) svg += part(a0, a1, rA, rB, null, '#c9ced6', true); } }
        // en bas : de 0 à π (sens des aiguilles d'une montre, de droite à gauche en passant par le bas) ; parts égales ou selon les descendants
        const placeKids = (p, a0, a1, g, branch) => { const ks = kids.get(p) || []; if (!ks.length || g > G2) return; const tot = ks.reduce((a, k) => a + (o.fanSize === 'equal' ? 1 : weight(k)), 0); let a = a0;
            ks.forEach((k, i) => { const w = (a1 - a0) * (o.fanSize === 'equal' ? 1 : weight(k)) / tot, b = g === 1 ? i : branch, rA = r0 + (g - 1) * ring;
                svg += part(Math.PI - (a + w), Math.PI - a, rA, rA + ring - 1, k, fill(k, 'down', g, b)); placeKids(k, a, a + w, g + 1, b); a += w; }); };
        placeKids(me, 0, Math.PI, 1, 0); if (av !== null) svg += rings.sort((a, b) => b[0] - a[0]).map(x => x[1]).join(''); // l'anneau qui pousse sort de derrière les autres
        svg += `<g>${tip(`${me.name}${me.dates ? ' · ' + me.dates : ''}`)}<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r0 - 1)}" fill="${cMid}"/>${T(cx, cy - (me.dates ? fs * .45 : 0), cut(me.name, r0 * 1.8, fs * .9), {size: fs * .9, anchor: 'middle', weight: 800, fill: contrast(cMid)})}${me.dates ? T(cx, cy + fs * .6, cut(me.dates, r0 * 1.7, fs * .7), {size: fs * .7, anchor: 'middle', fill: contrast(cMid), op: .85}) : ''}</g>`;
        const legend = by === 'value' ? (vals.length ? [{label: fmt(vlo), color: lowC}, {label: fmt(vhi), color: highC}] : []) : by === 'gen' ? [{label: 'Ascendants', color: cUp}, {label: 'La personne', color: cMid}, {label: 'Descendants', color: cDown}]
            : [{label: 'Côté paternel', color: cUp}, {label: 'Côté maternel', color: cMat}, {label: 'La personne', color: cMid}];
        return {h: Math.max(num(o.height) || 0, cy + Math.max(dnR, r0) + 6), svg, legend, desc: i18n('Double éventail (ascendants : {up}, descendants : {down}).', {up: up.length, down: down.length})};
    }
    const mixC = (c1, c2, t) => { const a = rgb(c1), b = rgb(c2); if (!a || !b) return c1; return '#' + a.map((v, i) => clamp(Math.round(v + (b[i] - v) * clamp(t, 0, 1)), 0, 255).toString(16).padStart(2, '0')).join(''); };
    const sampleHour = () => ({o: {title: i18n('Le sablier de {name}', {name: 'Joseph Borie'})}, rows: [
        ['Antoine Borie', -2, '1820-1881'], ['Marie Lacoste', -2, '1824-1890'], ['Pierre Faure', -2, '1818-1870'], ['Jeanne Roux', -2, '1822-1899'],
        ['Jean Borie', -1, '1851-1919'], ['Louise Faure', -1, '1855-1932'], ['Joseph Borie', 0, '1890-1964'],
        ['Odette Borie', 1, '1921-2010'], ['Henri Borie', 1, '1924-1944'], ['René Borie', 1, '1927-1999'], ['Claire', 2, '1950', 'Odette Borie'], ['Paul', 2, '1953', 'Odette Borie'], ['Anne', 2, '1956', 'René Borie'], ['Luc', 2, '1958', 'René Borie'], ['Marc', 2, '1961', 'René Borie']].map(([name, gen, dates, parent]) => ({name, gen, dates, ...(parent ? {parent} : {})}))});

    /* ═════════ 📅 Gantt : une ligne par tâche, de son début à sa fin, avec son avancement ═════════ */
    function gantt(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 300).map(r => ({task: str(r.task, 80), group: str(r.group, 40), a: yearOf(r.start), b: yearOf(r.end), pct: clamp(num(r.done), 0, 100)})).filter(r => r.task && r.a !== null).map(r => ({...r, b: r.b === null || r.b < r.a ? r.a + (1 / 52) : r.b}));
        if (!list.length) return empty(W, fs, 'Ajoute des tâches : nom, début, fin (dates ou années), avancement en %.');
        const lo = Math.min(...list.map(r => r.a)), hi = Math.max(...list.map(r => r.b)), span = Math.max(hi - lo, 1 / 12), labW = Math.min(W * .38, Math.max(...list.map(r => textW(r.task, fs * .85))) + 12);
        const rowH = clamp(num(o.rowHeight) || fs * 2, fs * 1.4, 60), x0 = labW, x1 = W - 8, X = v => x0 + (v - lo) / span * (x1 - x0), groups = [...new Set(list.map(r => r.group))];
        const months = span < 3, top = fs * 1.8; let svg = '', y = top;
        // l'échelle : mois (courte durée) ou années
        const step = months ? 1 / 12 : span > 60 ? 10 : span > 20 ? 5 : span > 8 ? 2 : 1, M = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
        let lastX = -1e9;
        for (let v = Math.ceil(lo / step - 1e-9) * step, i = 0; v <= hi + 1e-9 && i < 400; v += step, i++) { const x = X(v); if (x - x0 < -1) continue; svg += `<line x1="${r2(x)}" x2="${r2(x)}" y1="${r2(top - 4)}" y2="${r2(top + list.length * rowH)}" stroke="currentColor" stroke-opacity=".1"/>`;
            const mo = Math.round((v - Math.floor(v + 1e-6)) * 12) % 12, lab = months ? (mo === 0 ? `${M[0]} ${Math.floor(v + 1e-6)}` : M[mo]) : String(Math.round(v)), lw2 = textW(lab, fs * .7);
            if (x - lw2 / 2 > lastX + 6 && x + lw2 / 2 < W) { svg += T(x, top - fs * .9, lab, {size: fs * .7, anchor: 'middle', op: .7}); lastX = x + lw2 / 2; } }
        const sorted = o.sort === 'start' ? [...list].sort((p, q) => p.a - q.a) : list, prog = o.progress !== false;
        sorted.forEach((r, i) => { const c = pick(spec, o.colorBy === 'task' ? i : groups.indexOf(r.group), o.colorBy === 'one' ? o.barColor : ''), xa = X(r.a), xb = Math.max(X(r.b), xa + 3), bh = rowH * .62, by = y + (rowH - bh) / 2;
            if (o.stripes !== false && i % 2) svg += `<rect x="0" y="${r2(y)}" width="${r2(W)}" height="${r2(rowH)}" fill="currentColor" fill-opacity=".04"/>`;
            svg += T(4, y + rowH / 2, cut(r.task, labW - 10, fs * .85), {size: fs * .85, weight: 600});
            svg += `<g>${tip(`${r.task}${r.group ? ' (' + r.group + ')' : ''} : ${prog ? fmt(r.pct) + ' % fait' : ''}`)}<rect x="${r2(xa)}" y="${r2(by)}" width="${r2(xb - xa)}" height="${r2(bh)}" rx="${r2(bh / 4)}" fill="${c}" fill-opacity="${prog ? .35 : .9}"/>`
                + (prog && r.pct > 0 ? `<rect x="${r2(xa)}" y="${r2(by)}" width="${r2((xb - xa) * r.pct / 100)}" height="${r2(bh)}" rx="${r2(bh / 4)}" fill="${c}"/>` : '') + '</g>';
            if (prog && o.values !== false && xb - xa > fs * 2.4) svg += T((xa + xb) / 2, by + bh / 2, `${fmt(r.pct)} %`, {size: fs * .7, anchor: 'middle', weight: 700, fill: contrast(c)});
            y += rowH; });
        const today = new Date(), tv = today.getFullYear() + today.getMonth() / 12 + (today.getDate() - 1) / 365;
        if (o.today !== false && tv >= lo && tv <= hi) svg += `<line x1="${r2(X(tv))}" x2="${r2(X(tv))}" y1="${r2(top - 6)}" y2="${r2(y)}" stroke="${color(o.todayColor, '#e15759')}" stroke-width="1.6" stroke-dasharray="4 3"/>` + T(X(tv), y + fs * .7, 'aujourd’hui', {size: fs * .65, anchor: 'middle', fill: color(o.todayColor, '#e15759')});
        const legend = o.colorBy === 'group' || !o.colorBy ? groups.filter(Boolean).map((g, i) => ({label: g, color: pick(spec, groups.indexOf(g))})) : [];
        return {h: Math.max(num(o.height) || 0, y + fs * 1.4), svg, legend, desc: i18n(list.length > 1 ? 'Diagramme de Gantt : {n} tâches.' : 'Diagramme de Gantt : {n} tâche.', {n: list.length})};
    }
    const sampleGantt = () => ({o: {title: i18n('Ma recherche sur les {name}', {name: 'Borie'})}, rows: [
        [i18n('Relevés de Naves (1700-1792)'), i18n('Archives'), '2026-01-10', '2026-03-20', 100], [i18n('État civil de Tulle'), i18n('Archives'), '2026-02-15', '2026-06-01', 70], [i18n('Notaires (contrats de mariage)'), i18n('Archives'), '2026-04-01', '2026-09-30', 30],
        [i18n('Recensements 1836-1936'), i18n('En ligne'), '2026-03-01', '2026-05-15', 90], [i18n('Registres matricules'), i18n('En ligne'), '2026-05-01', '2026-07-20', 50], [i18n('Visite à Arnac-la-Poste'), i18n('Terrain', {ctx: 'fieldwork'}), '2026-07-01', '2026-07-08', 0], [i18n('Livre de famille'), i18n('Écriture'), '2026-08-01', '2026-12-15', 10]]
        .map(([task, group, start, end, done]) => ({task, group, start, end, done}))});

    /* ═════════ 🧠 Carte mentale : une idée au centre, des branches, des feuilles ═════════ */
    function mindmap(spec, W, fs) {
        const o = spec.o || {}, center = str(o.center || spec.o?.title, 60) || i18n('Mon idée'), list = rowsOf(spec, 'rows', 300).map(r => ({branch: str(r.branch, 50), leaf: str(r.leaf, 60)})).filter(r => r.branch);
        if (!list.length) return empty(W, fs, 'Ajoute des branches (et, à côté, leurs idées).');
        const branches = [...new Set(list.map(r => r.branch))].slice(0, 16), leaves = b => list.filter(r => r.branch === b && r.leaf).map(r => r.leaf).slice(0, 12);
        const H = num(o.height) > 120 ? num(o.height) : Math.max(320, Math.min(1200, 120 + branches.reduce((s, b) => s + Math.max(1, leaves(b).length), 0) * fs * 1.25));
        const cx = W / 2, cy = H / 2, Rb = Math.min(W * .24, H * .3), Rl = Math.min(W * .44, H * .46), curve = o.curves !== false;
        let svg = '', lab = '';
        branches.forEach((b, i) => { const a = -Math.PI / 2 + i * TAU / branches.length, [bx, by] = P(cx, cy, Rb, a), c = pick(spec, i), lv = leaves(b), right = Math.cos(a) >= -1e-6;
            svg += curve ? `<path d="M${r2(cx)} ${r2(cy)}Q${r2((cx + bx) / 2 + Math.sin(a) * 20)} ${r2((cy + by) / 2 - Math.cos(a) * 20)} ${r2(bx)} ${r2(by)}" fill="none" stroke="${c}" stroke-width="${r2(clamp(num(o.thick ?? 5), 1, 16))}" stroke-linecap="round"/>` : `<line x1="${r2(cx)}" y1="${r2(cy)}" x2="${r2(bx)}" y2="${r2(by)}" stroke="${c}" stroke-width="${r2(clamp(num(o.thick ?? 5), 1, 16))}"/>`;
            const spread = Math.min(TAU / branches.length * .8, .25 * lv.length + .1);
            lv.forEach((l, j) => { const aa = a + (lv.length > 1 ? -spread / 2 + spread * j / (lv.length - 1) : 0), [lx, ly] = P(cx, cy, Rl, aa), ra = Math.cos(aa) >= 0;
                svg += curve ? `<path d="M${r2(bx)} ${r2(by)}Q${r2((bx + lx) / 2)} ${r2(ly)} ${r2(lx)} ${r2(ly)}" fill="none" stroke="${c}" stroke-opacity=".7" stroke-width="1.6"/>` : `<line x1="${r2(bx)}" y1="${r2(by)}" x2="${r2(lx)}" y2="${r2(ly)}" stroke="${c}" stroke-opacity=".7" stroke-width="1.6"/>`;
                lab += `<circle cx="${r2(lx)}" cy="${r2(ly)}" r="3" fill="${c}"/>` + T(lx + (ra ? 6 : -6), ly, cut(l, Math.max(fs * 3, ra ? W - lx - 10 : lx - 10), fs * .8), {size: fs * .8, anchor: ra ? 'start' : 'end'}); });
            const bw = Math.min(W * .3, textW(b, fs * .9) + fs * 1.4), bh = fs * 1.9;
            lab += `<g>${tip(`${b}${lv.length ? ' : ' + lv.join(', ') : ''}`)}<rect x="${r2(bx - bw / 2)}" y="${r2(by - bh / 2)}" width="${r2(bw)}" height="${r2(bh)}" rx="${r2(bh / 2)}" fill="${c}"/>${T(bx, by, cut(b, bw - fs, fs * .9), {size: fs * .9, anchor: 'middle', weight: 700, fill: contrast(c)})}</g>`;
            void right; });
        const cw = Math.min(W * .34, textW(center, fs * 1.15) + fs * 2), ch = fs * 2.6, cc = color(o.centerColor, '#1d1d1f');
        lab += `<rect x="${r2(cx - cw / 2)}" y="${r2(cy - ch / 2)}" width="${r2(cw)}" height="${r2(ch)}" rx="${r2(ch / 2)}" fill="${cc}"/>` + T(cx, cy, cut(center, cw - fs, fs * 1.15), {size: fs * 1.15, anchor: 'middle', weight: 800, fill: contrast(cc)});
        return {h: H, svg: svg + lab, legend: [], desc: i18n(branches.length > 1 ? 'Carte mentale « {name} » : {n} branches.' : 'Carte mentale « {name} » : {n} branche.', {name: center, n: branches.length})};
    }
    const sampleMind = () => ({o: {title: i18n('Mes pistes de recherche'), center: i18n('Famille {name}', {name: 'Borie'})}, rows: [
        [i18n('Archives'), i18n('Registres de Naves')], [i18n('Archives'), i18n('Notaires de Tulle')], [i18n('Archives'), i18n('Registres matricules')], [i18n('Lieux'), 'Naves'], [i18n('Lieux'), 'Arnac-la-Poste'], [i18n('Lieux'), 'Brive'],
        [i18n('Métiers'), i18n('Laboureurs')], [i18n('Métiers'), i18n('Tisserands')], [i18n('Questions'), i18n('Qui était Jeanne Roux ?')], [i18n('Questions'), i18n('Pourquoi le départ en 1902 ?')], [i18n('Photos'), i18n('Mariage 1919')], [i18n('Photos'), i18n('Maison de Naves')], [i18n('Cousins'), i18n('Branche de Paris')], [i18n('Cousins'), i18n('ADN : 3 correspondances')]].map(([branch, leaf]) => ({branch, leaf}))});

    /* ═════════ 🎯 Barres en cercle : un classement qui s'enroule ═════════ */
    function radialbar(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 60).map(r => ({label: str(r.label, 50), v: Math.max(0, num(r.value))})).filter(r => r.label);
        if (!list.length || !list.some(r => r.v > 0)) return empty(W, fs, 'Ajoute des noms et leurs chiffres.');
        const sorted = o.sort === 'none' ? list : [...list].sort((a, b) => b.v - a.v), max = num(o.max) > 0 ? num(o.max) : Math.max(...sorted.map(r => r.v)), sweep = clamp(num(o.sweep) || 270, 90, 360) * Math.PI / 180;
        const Rm = Math.max(60, Math.min(W / 2 - 8, (num(o.height) || W) / 2 - 8)), cx = W / 2, cy = Rm + 6, inner = Rm * clamp(num(o.hole ?? 25), 5, 70) / 100, band = (Rm - inner) / sorted.length, th = band * clamp(num(o.thick ?? 70), 20, 100) / 100;
        const a0 = -Math.PI / 2; let svg = '';
        sorted.forEach((r, i) => { const r1 = Rm - i * band, r0 = r1 - th, c = o.colors === 'one' ? color(o.barColor, '#4e79a7') : pick(spec, i), a1 = a0 + sweep * Math.min(1, r.v / max);
            if (o.track !== false) svg += sweep > TAU - .01 ? `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2((r0 + r1) / 2)}" fill="none" stroke="currentColor" stroke-opacity=".07" stroke-width="${r2(r1 - r0)}"/>` : `<path d="${arc(cx, cy, r0, r1, a0, a0 + sweep)}" fill="currentColor" fill-opacity=".07"/>`;
            if (r.v > 0) svg += `<path d="${arc(cx, cy, r0, r1, a0, Math.max(a0 + .01, a1))}" fill="${c}">${tip(`${r.label} : ${fmt(r.v)}${str(o.unit, 20) ? ' ' + str(o.unit, 20) : ''}`)}</path>`;
            if (band > fs * .8) svg += T(cx - 6, cy - (r0 + r1) / 2, `${cut(r.label, cx - inner - 12, fs * .75)}${o.values !== false ? ' · ' + fmt(r.v) : ''}`, {size: Math.min(fs * .75, band * .8), anchor: 'end', weight: 600}); });
        return {h: cy + Rm + 6, svg, legend: [], desc: i18n('Barres en cercle : {n} lignes, la plus longue « {name} » ({v}).', {n: sorted.length, name: sorted[0].label, v: fmt(sorted[0].v)})};
    }
    const sampleRadial = () => ({o: {title: i18n('Les prénoms les plus donnés'), unit: i18n('fois')}, rows: [['Jean', 48], ['Marie', 61], ['Pierre', 33], ['Jeanne', 29], ['Antoine', 22], ['Louise', 18], ['François', 16], ['Anne', 15], ['Joseph', 14]].map(([label, value]) => ({label, value}))});

    /* ═════════ 🫧 Bulles groupées : une bulle par nom, sa taille suit le chiffre, rangées serrées ═════════ */
    function circlepack(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 400).map(r => ({label: str(r.label, 50), v: Math.max(0, num(r.value)), group: str(r.group, 40)})).filter(r => r.label && r.v > 0).sort((a, b) => b.v - a.v);
        if (!list.length) return empty(W, fs, 'Ajoute des noms (patronymes, métiers, lieux…) et leurs chiffres.');
        const H = num(o.height) > 120 ? num(o.height) : Math.round(Math.min(900, Math.max(260, W * .7))), total = list.reduce((s, r) => s + r.v, 0), k = Math.sqrt(W * H * .5 / (Math.PI * total)), groups = [...new Set(list.map(r => r.group))];
        const placed = [], pad = clamp(num(o.gap ?? 2), 0, 12);
        list.forEach(r => { const rad = Math.max(3, Math.sqrt(r.v) * k); if (!placed.length) { placed.push({...r, x: W / 2, y: H / 2, r: rad}); return; }
            let best = null; for (let t = 0; t < 1400 && !best; t++) { const a = t * .35, d = 2 + t * .9, x = W / 2 + Math.cos(a) * d, y = H / 2 + Math.sin(a) * d * .8; if (x - rad < 0 || x + rad > W || y - rad < 0 || y + rad > H) continue; if (placed.every(p => Math.hypot(p.x - x, p.y - y) >= p.r + rad + pad)) best = {x, y}; }
            if (best) placed.push({...r, ...best, r: rad}); });
        let svg = '';
        placed.forEach((p, i) => { const c = o.colorBy === 'one' ? color(o.bubbleColor, '#4e79a7') : pick(spec, o.colorBy === 'item' ? i : groups.indexOf(p.group));
            svg += `<g>${tip(`${p.label}${p.group ? ' (' + p.group + ')' : ''} : ${fmt(p.v)}`)}<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="${r2(p.r)}" fill="${c}" fill-opacity="${r2(clamp(num(o.opacity ?? 85), 10, 100) / 100)}"/></g>`;
            if (p.r > fs * 1.2) { const s = Math.min(fs, p.r * .45); svg += T(p.x, p.y - (o.values !== false && p.r > fs * 1.8 ? s * .45 : 0), cut(p.label, p.r * 1.8, s), {size: s, anchor: 'middle', weight: 700, fill: contrast(c)}) + (o.values !== false && p.r > fs * 1.8 ? T(p.x, p.y + s * .7, fmt(p.v), {size: s * .8, anchor: 'middle', fill: contrast(c)}) : ''); } });
        const legend = (o.colorBy || 'group') === 'group' ? groups.filter(Boolean).map(g => ({label: g, color: pick(spec, groups.indexOf(g))})) : [];
        return {h: H, svg, legend, desc: placed.length < list.length ? i18n('Bulles groupées : {n} bulles ({k} trop petites pour la place).', {n: placed.length, k: list.length - placed.length}) : i18n('Bulles groupées : {n} bulles.', {n: placed.length})};
    }
    const sampleBubbles = () => ({o: {title: i18n('Les noms de famille de l’arbre')}, rows: [['Borie', 84, 'Corrèze'], ['Faure', 52, 'Corrèze'], ['Lacoste', 31, 'Corrèze'], ['Roux', 28, 'Haute-Vienne'], ['Martin', 25, 'Haute-Vienne'], ['Dupuy', 19, 'Corrèze'], ['Peyrat', 14, 'Haute-Vienne'], ['Chastang', 12, 'Corrèze'], ['Lagarde', 11, 'Lot'], ['Bourdet', 9, 'Lot'], ['Vergne', 8, 'Corrèze'], ['Mas', 6, 'Lot'], ['Rivière', 5, 'Haute-Vienne'], ['Soulier', 4, 'Lot'], ['Bos', 3, 'Corrèze']].map(([label, value, group]) => ({label, value, group}))});

    /* ═════════ ⭕ Anneaux d'avancement : un anneau par objectif (branche, registre…), plein = fini ═════════ */
    function rings(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 12).map(r => ({label: str(r.label, 50), v: clamp(num(r.value), 0, 1e12), goal: clamp(num(r.goal), 0, 1e12)})).filter(r => r.label && r.goal > 1e-9);
        if (!list.length) return empty(W, fs, 'Ajoute des objectifs : un nom, où tu en es, et le but (ex. 12 sur 16 ancêtres trouvés).');
        const side = o.layout === 'grid', n = list.length;
        if (side) { const cols = clamp(Math.round(num(o.cols) || Math.min(4, n)), 1, 6), cw = W / cols, r = Math.min(cw * .38, 90), rowH = r * 2 + fs * 3; let svg = '';
            list.forEach((it, i) => { const cx = cw * (i % cols) + cw / 2, cy = Math.floor(i / cols) * rowH + r + 6, c = pick(spec, i), f = Math.min(1, it.v / it.goal), th = r * clamp(num(o.thick ?? 22), 6, 60) / 100;
                svg += `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r - th / 2)}" fill="none" stroke="${c}" stroke-opacity=".18" stroke-width="${r2(th)}"/>` + (f > 0 ? `<path d="${arc(cx, cy, r - th, r, -Math.PI / 2, -Math.PI / 2 + Math.max(.01, f * TAU - 1e-4))}" fill="${c}">${tip(i18n('{name} : {v} sur {goal}', {name: it.label, v: fmt(it.v), goal: fmt(it.goal)}))}</path>` : '')
                    + T(cx, cy, `${Math.round(f * 100)} %`, {size: Math.min(fs * 1.4, r * .5), anchor: 'middle', weight: 800}) + T(cx, cy + r + fs * .9, cut(it.label, cw - 8, fs * .85), {size: fs * .85, anchor: 'middle', weight: 600}) + T(cx, cy + r + fs * 2, `${fmt(it.v)} / ${fmt(it.goal)}`, {size: fs * .7, anchor: 'middle', op: .7}); });
            return {h: Math.ceil(n / cols) * rowH + 6, svg, legend: [], desc: i18n('Anneaux d’avancement : {n} objectifs.', {n})}; }
        const Rm = Math.min(W * .3, 180), cx = Rm + 8, cy = Rm + 6, band = Rm * .75 / n, th = band * clamp(num(o.thick ?? 80), 30, 100) / 100; let svg = '';
        list.forEach((it, i) => { const r1 = Rm - i * band, r0 = r1 - th, c = pick(spec, i), f = Math.min(1, it.v / it.goal);
            svg += `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2((r0 + r1) / 2)}" fill="none" stroke="${c}" stroke-opacity=".16" stroke-width="${r2(r1 - r0)}"/>` + (f > 0 ? `<path d="${arc(cx, cy, r0, r1, -Math.PI / 2, -Math.PI / 2 + Math.max(.01, f * TAU - 1e-4))}" fill="${c}">${tip(i18n('{name} : {v} sur {goal}', {name: it.label, v: fmt(it.v), goal: fmt(it.goal)}))}</path>` : '');
            const ly = 10 + fs * 1.6 * i + fs; svg += `<rect x="${r2(cx + Rm + 18)}" y="${r2(ly - fs * .45)}" width="${r2(fs * .9)}" height="${r2(fs * .9)}" rx="2" fill="${c}"/>` + T(cx + Rm + 18 + fs * 1.3, ly, cut(`${it.label} — ${Math.round(f * 100)} % (${fmt(it.v)} / ${fmt(it.goal)})`, W - cx - Rm - 30 - fs, fs * .85), {size: fs * .85, weight: 600}); });
        return {h: Math.max(cy + Rm + 6, 10 + fs * 1.6 * n + fs), svg, legend: [], desc: i18n('Anneaux d’avancement : {n} objectifs, de {a} à {b} %.', {n, a: Math.round(Math.min(...list.map(r => Math.min(1, r.v / r.goal))) * 100), b: Math.round(Math.max(...list.map(r => Math.min(1, r.v / r.goal))) * 100)})};
    }
    const sampleRings = () => ({o: {title: i18n('Où j’en suis')}, rows: [[i18n('Grands-parents trouvés'), 4, 4], [i18n('Arrière-grands-parents'), 7, 8], [i18n('Trisaïeuls'), 11, 16], [i18n('Actes de naissance sourcés'), 38, 60], [i18n('Photos identifiées'), 52, 120]].map(([label, value, goal]) => ({label, value, goal}))});

    /* ═════════ « Depuis l'app » : les chiffres de mon arbre (l'arbre lu par ✨ Trésors, tresor_tree) ═════════
     * Chaque panneau combine ses réglages : ce qu'on range (branches, objectifs, classement), parmi qui (ancêtres, descendants,
     * famille proche, toute la base), sur combien de générations (1 à 10), personnes décédées seulement ou tous, le tri,
     * « Autres » pour les petits groupes. Les vivants : comme partout dans ces panneaux, le serveur les retire en mode
     * consultation (tresor_tree) ; « Décédées seulement » écarte en plus les vivants déclarés ou probables et les fiches
     * confidentielles (même règle que l'export « Pour partager » : p.sh). Barres en cercle, bulles et anneaux ont aussi
     * « 🧮 Compter dans ma base » (le bloc commun « Ce qu'on compte », heritage-diagram-options.js, api diagram_app_count). */
    const APP = () => window.LCNDA_APP;
    const DGO6 = () => ext.diagramAppOpts;
    function tree6() {
        if (ext.tresors?.T?.tree) return ext.tresors.T.tree();
        return APP().api('tresor_tree').then(d => { const byId = new Map(d.people.map(p => [p.id, p])), kids = new Map();
            d.families.forEach(f => [f.a, f.b].filter(Boolean).forEach(x => { if (!kids.has(x)) kids.set(x, []); kids.get(x).push(...f.children); })); return {...d, byId, kids}; });
    }
    const nm = p => (p ? p.name || [p.first, p.last].filter(Boolean).join(' ') || 'Sans nom' : '?');
    const life = p => (p.by || p.dy ? `${p.by || '?'}–${p.dy || (p.living ? '' : '?')}` : '');
    const v6 = (pane, k) => pane.querySelector(`[data-n6="${k}"]`)?.value || '';
    const root6 = (pane, tr) => tr.byId.get(Number(pane.querySelector('[name="n6_root"]')?.value)) || tr.byId.get(Number(APP().state?.bootstrap?.startPersonId)) || tr.people.find(p => p.start) || tr.people[0];
    const sel6 = (k, label, opts, def) => `<label>${esc(label)}<select data-n6="${k}">${opts.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(def) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
    /** vivant (déclaré ou probable) ou fiche confidentielle : écarté par « Décédées seulement » */
    const hidden6 = p => !!(p && (p.living || p.sh || p.priv));
    /** « Décédées seulement », puis « ＋ Ajouter un critère » du panneau (pane._critIds : les personnes qui répondent, heritage-diagrams.js) */
    const keepOf = pane => { const base = v6(pane, 'alive') === 'dead' ? p => !!p && !hidden6(p) : p => !!p, ids = pane?._critIds;
        if (!ids) return base; pane._critUsed = true; return p => base(p) && ids.has(Number(p.id)); };
    /** les ancêtres d'une personne : [{p, gen, side}] (gen 1 = parents ; side : 'pat' côté père, 'mat' côté mère), chacun une seule fois */
    function anc6(tr, p, max) { const out = [], seen = new Set([p.id]); let cur = [[p.id, '']];
        for (let g = 1; g <= max && cur.length; g++) { const nx = []; cur.forEach(([id, side]) => { const q = tr.byId.get(id); [[q?.father, 'pat'], [q?.mother, 'mat']].forEach(([a, s0]) => { if (!a || seen.has(a) || !tr.byId.get(a)) return; seen.add(a); const sd = side || s0; out.push({p: tr.byId.get(a), gen: g, side: sd}); nx.push([a, sd]); }); }); cur = nx; }
        return out; }
    function desc6(tr, p, max) { const out = [], seen = new Set([p.id]); let cur = [p.id];
        for (let g = 1; g <= max && cur.length; g++) { const nx = []; cur.forEach(id => (tr.kids.get(id) || []).forEach(k => { if (seen.has(k) || !tr.byId.get(k)) return; seen.add(k); out.push({p: tr.byId.get(k), gen: g, from: id}); nx.push(k); })); cur = nx; }
        return out; }
    const GEN_UP = ['Parents', 'Grands-parents', 'Arrière-grands-parents', 'Trisaïeuls', 'Quadrisaïeuls'];
    const GEN_DOWN = ['Enfants', 'Petits-enfants', 'Arrière-petits-enfants'];
    const genUp = g => (GEN_UP[g - 1] ? i18n(GEN_UP[g - 1]) : i18n('Génération {g}', {g: String(g + 1)}));
    const genDown = g => (GEN_DOWN[g - 1] ? i18n(GEN_DOWN[g - 1]) : i18n('Génération +{g}', {g: String(g)}));
    const count6 = (list, key) => { const m = new Map(); list.forEach(x => { const k = key(x); if (k) m.set(k, (m.get(k) || 0) + 1); }); return [...m].sort((a, b) => b[1] - a[1] || String(a[0]).localeCompare(String(b[0]), 'fr')); };
    const roman6 = n => { let s = '', x = n; for (const [a, b] of [[20, 'XX'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]) while (x >= a) { s += b; x -= a; } return s; };
    const century6 = y => (y ? i18n('{n}e siècle', {n: roman6(Math.ceil(y / 100))}) : '');
    /* les lieux : commune (avant la 1re virgule), département (rubrique « Département » du lieu, sinon l'avant-dernière partie), pays (la dernière) */
    const parts6 = (tr, id) => { const pl = id && tr.places?.[id]; return pl ? String(pl.name || '').split(',').map(s => s.trim()).filter(Boolean) : []; };
    const commune6 = (tr, id) => parts6(tr, id)[0] || '';
    const county6 = (tr, id) => { const pl = id && tr.places?.[id]; if (pl?.county) return String(pl.county); const a = parts6(tr, id); return a.length >= 3 ? a[a.length - 2] : a.length === 2 ? a[1] : ''; };
    const country6 = (tr, id) => { const a = parts6(tr, id); return a.length >= 2 ? a[a.length - 1] : ''; };
    /** les index de l'arbre (gardés sur l'arbre) : couples d'une personne, familles où elle est enfant, ses événements */
    function idx6(tr) {
        if (tr._i6) return tr._i6;
        const fams = new Map(), childOf = new Map(), evP = new Map(), evF = new Map();
        (tr.families || []).forEach(f => { [f.a, f.b].filter(Boolean).forEach(x => { if (!fams.has(x)) fams.set(x, []); fams.get(x).push(f); }); (f.children || []).forEach(c => { if (!childOf.has(c)) childOf.set(c, []); childOf.get(c).push(f); }); });
        (tr.events || []).forEach(e => { if (e.p) { if (!evP.has(e.p)) evP.set(e.p, []); evP.get(e.p).push(e); } if (e.f) { if (!evF.has(e.f)) evF.set(e.f, []); evF.get(e.f).push(e); } });
        return (tr._i6 = {fams, childOf, evP, evF});
    }
    const mplace6 = (tr, p) => (idx6(tr).fams.get(p.id) || []).find(f => f.mplace)?.mplace || null;
    const relig6 = (tr, p) => { const e = (idx6(tr).evP.get(p.id) || []).find(x => x.tag === 'RELI'); return e ? str(e.what || e.label, 50) : ''; };
    const cause6 = (tr, p) => { const e = (idx6(tr).evP.get(p.id) || []).find(x => (x.tag === 'DEAT' || x.tag === 'BURI') && x.cause); return e ? str(e.cause, 50) : ''; };
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const kidsN6 = (tr, p) => new Set((idx6(tr).fams.get(p.id) || []).flatMap(f => f.children || [])).size;
    /** ce qu'on peut compter ou ranger pour une personne : [clé, nom, (p, tr) → texte] */
    const KEYS6 = [
        ['first', 'Les prénoms', p => String(p.first || '').split(/[\s-]+/)[0]], ['last', 'Les noms de famille', p => p.last || ''], ['occ', 'Les métiers', p => p.occ || ''],
        ['bplace', 'Les communes de naissance', (p, tr) => commune6(tr, p.bplace)], ['mplace', 'Les communes de mariage', (p, tr) => commune6(tr, mplace6(tr, p))],
        ['dplace', 'Les communes de décès', (p, tr) => commune6(tr, p.dplace)], ['county', 'Les départements (naissance)', (p, tr) => county6(tr, p.bplace || p.dplace)],
        ['country', 'Les pays (naissance)', (p, tr) => country6(tr, p.bplace || p.dplace)], ['century', 'Les siècles de naissance', p => century6(p.by)],
        ['decade', 'Les décennies de naissance', p => (p.by ? `${Math.floor(p.by / 10) * 10}` : '')], ['bmonth', 'Les mois de naissance', p => { const m = Number(String(p.bd || '').slice(5, 7)); return m >= 1 && m <= 12 ? i18n(MONTHS[m - 1]) : ''; }],
        ['gender', 'Hommes et femmes', p => (p.gender === 'male' ? i18n('Hommes') : p.gender === 'female' ? i18n('Femmes') : '')],
        ['agedeath', 'L’âge au décès (par 10 ans)', p => (p.by && p.dy && p.dy >= p.by ? i18n('{a} à {b} ans', {a: String(Math.floor((p.dy - p.by) / 10) * 10), b: String(Math.floor((p.dy - p.by) / 10) * 10 + 9)}) : '')],
        ['kids', 'Le nombre d’enfants', (p, tr) => { const n = kidsN6(tr, p); return n ? i18n('{n} enfant(s)', {n: String(n)}) : ''; }],
        ['religion', 'Les religions et confessions', (p, tr) => relig6(tr, p)], ['cause', 'Les causes de décès', (p, tr) => cause6(tr, p)]];
    const KEY6 = new Map(KEYS6.map(k => [k[0], k]));
    /** parmi qui : [{p, gen, side, rel}] ; la personne de départ comptée avec ses ancêtres et ses descendants (rel = le lien) */
    const AMONG = [['anc', 'Ses ancêtres'], ['desc', 'Ses descendants'], ['both', 'Ses ancêtres et ses descendants'], ['pat', 'Ses ancêtres côté père'], ['mat', 'Ses ancêtres côté mère'], ['fam', 'Sa famille proche'], ['all', 'Toute ma base']];
    function among6(tr, p, who, G) {
        if (who === 'all' || !p) return tr.people.map(q => ({p: q, gen: 0}));
        if (who === 'fam') { const out = [], seen = new Set(), add = (q, rel) => { if (q && !seen.has(q.id)) { seen.add(q.id); out.push({p: q, gen: 0, rel}); } }; const I = idx6(tr);
            add(p, i18n('La personne')); [p.father, p.mother].forEach(id => add(tr.byId.get(id), i18n('Parents')));
            (I.childOf.get(p.id) || []).forEach(f => (f.children || []).forEach(id => add(tr.byId.get(id), i18n('Frères et sœurs'))));
            (I.fams.get(p.id) || []).forEach(f => { add(tr.byId.get(f.a === p.id ? f.b : f.a), i18n('Conjoints')); (f.children || []).forEach(id => add(tr.byId.get(id), i18n('Enfants'))); });
            return out; }
        const up = ['anc', 'both', 'pat', 'mat'].includes(who) ? anc6(tr, p, G).filter(x => who !== 'pat' && who !== 'mat' || x.side === who) : [];
        const down = ['desc', 'both'].includes(who) ? desc6(tr, p, G).map(x => ({...x, gen: -x.gen})) : [];
        return [...up, ...down];
    }
    const N6 = (a, b) => Array.from({length: b - a + 1}, (_, i) => [a + i, String(a + i)]);
    const GENS6 = (def, max = 10) => sel6('gens', 'Combien de générations', N6(1, max), def);
    const ALIVE6 = sel6('alive', 'Personnes', [['', 'Tous (vivants compris)'], ['dead', 'Décédées seulement (sans vivants ni fiches confidentielles)']], '');
    /** un panneau : titre, phrase, la personne (ou non), des choix, « Prendre dans mon arbre » ; run(pane, tr) → {rows, o} (ou une promesse) ;
     *  dgo : le bloc commun « Ce qu'on compte » en plus, toRows(réponse, q) → lignes du dessin */
    function app6(title, intro, fields, run, {person = true, dgo = null} = {}) {
        const dgoCfg = {fields: ['what', 'rules', 'pop', 'period', 'by', 'more', 'sort', 'limit', 'others', 'empty', 'unit'], period: 'event'}; // ＋ plusieurs données : la dernière série (souvent le calcul) est dessinée (dgoPairs)
        return {html: () => `<div class="h-dg-app n6-app"><h4>${esc(title)}</h4><p class="muted">${esc(intro)}</p>${person && APP()?.pickerField ? `<span class="pk-lab">La personne</span>${APP().pickerField({name: 'n6_root', kind: 'person', animals: false, value: Number(APP().state?.bootstrap?.startPersonId) || null})}` : ''}${fields}
                <button type="button" class="button small" data-n6-go>Prendre dans mon arbre</button><p class="muted" data-n6-msg aria-live="polite"></p>
                ${dgo && DGO6()?.html ? `<details class="n6-dgo" data-n6-dgo><summary>🧮 Ou compter dans ma base (« Ce qu’on compte » : mesures, critères, groupe, période)</summary>${DGO6().html({...DGO6().DEF, limit: 15}, {...dgoCfg, kind: dgo.kind})}<button type="button" class="button small" data-n6-dgogo>Compter dans ma base</button></details>` : ''}</div>`,
            bind: (pane, io) => { const btn = pane.querySelector('[data-n6-go]'), msg = pane.querySelector('[data-n6-msg]'); if (!btn) return;
                const put = (rows, o) => { const s = io.spec(); s.rows = rows.slice(0, 400); s.o = {...s.o, ...o}; io.apply(s); if (msg) msg.textContent = ''; APP().toast?.(i18n('{n} lignes prises dans l’arbre.', {n: rows.length > 400 ? 400 : rows.length})); };
                btn.addEventListener('click', async () => { btn.disabled = true; if (msg) msg.innerHTML = window.LCNDA_UI.spinner('Lecture de ta généalogie…', {inline: true});
                    try { if (pane._critReady) await pane._critReady; const tr = await tree6(), r = await run(pane, tr); if (!r.rows.length) throw new Error(i18n('Rien trouvé dans l’arbre pour ce choix.')); put(r.rows, r.o || {}); }
                    catch (e) { if (msg) msg.textContent = '⚠️ ' + (e.message || e); } finally { btn.disabled = false; } });
                const box = pane.querySelector('[data-n6-dgo] [data-dgo-box]'), go2 = pane.querySelector('[data-n6-dgogo]'), O = DGO6();
                if (!box || !go2 || !O) return;
                const cfg = {...dgoCfg, kind: dgo.kind}; O.bind(box, {cfg});
                go2.addEventListener('click', async () => { if (!O.check(box)) return; O.setCurrent?.(box); const q = O.read(box); go2.disabled = true;
                    if (msg) msg.innerHTML = window.LCNDA_UI.spinner('Lecture de ta généalogie…', {inline: true});
                    try { const res = await O.count(q); if (res?.error) throw new Error(res.error); const rows = dgo.toRows(res, q); if (!rows.length) throw new Error(i18n('Rien trouvé dans l’arbre pour ce choix.'));
                        put(rows, {title: str(O.summary(q, {...cfg, source: ''}), 90) || i18n('Compté dans ma base')}); }
                    catch (e) { if (msg) msg.textContent = '⚠️ ' + (e.message || e); } finally { go2.disabled = false; } }); }};
    }
    /** la réponse de « Compter dans ma base » → [[nom, chiffre]] (une seule série : la dernière, souvent le calcul) */
    const dgoPairs = res => { const names = res?.series || [], pick = res?.multi ? Math.max(0, names.length - 1) : -1;
        return (res?.rows || []).map(r => [str(r.label, 60), Number(pick >= 0 ? r.values?.[pick] : r.value)]).filter(([l, v]) => l && Number.isFinite(v)); };

    /* ─── 🧠 La carte mentale : branches et feuilles ─── */
    const MM_BY = [['kids', 'Sa descendance : enfants → petits-enfants → …'], ['ancgen', 'Ses ancêtres, génération par génération'], ['side', 'Ses ancêtres par lignée (côté père, côté mère)'],
        ['occ', 'Les métiers'], ['bplace', 'Les communes de naissance'], ['mplace', 'Les communes de mariage'], ['dplace', 'Les communes de décès'], ['county', 'Les départements'], ['country', 'Les pays'],
        ['last', 'Les noms de famille'], ['first', 'Les prénoms'], ['century', 'Les siècles de naissance'], ['spouses', 'Ses conjoints et leurs enfants'], ['siblings', 'Ses frères et sœurs et leurs familles'],
        ['docs', 'Ses sources et documents, par sorte'], ['events', 'Les événements de sa vie, par sorte'], ['moves', 'Les migrations (d’où → vers où)'], ['religion', 'Les religions et confessions'], ['cause', 'Les causes de décès']];
    const MM_AMONG = new Set(['occ', 'bplace', 'mplace', 'dplace', 'county', 'country', 'last', 'first', 'century', 'moves', 'religion', 'cause']);
    const SRC6 = {archive: 'Sources : archives', internet: 'Sources : internet', book: 'Sources : livres et registres', testimony: 'Sources : témoignages', other: 'Sources : autres'};
    const MEDIA6 = {image: 'Photos et images', photo: 'Photos et images', document: 'Documents', audio: 'Enregistrements', video: 'Vidéos', other: 'Autres médias'};
    function leaf6(tr, p, how) {
        if (how === 'dates') return life(p) ? `${nm(p)} (${life(p)})` : nm(p);
        if (how === 'occ') return p.occ ? `${nm(p)} — ${p.occ}` : nm(p);
        if (how === 'place') { const c = commune6(tr, p.bplace) || commune6(tr, p.dplace); return c ? `${nm(p)} — ${c}` : nm(p); }
        return nm(p);
    }
    /** les lignes {branch, leaf} : tri, « Autres », au plus 16 branches et 12 feuilles chacune (ce que le dessin montre) */
    function shape6(items, {sort = '', min = 0, max = 16, count = false} = {}) {
        const by = new Map(); items.forEach(it => { if (!it.b) return; if (!by.has(it.b)) by.set(it.b, []); by.get(it.b).push(it); });
        let B = [...by].map(([b, list]) => ({b, list, y: Math.min(...list.map(x => x.y || 9999))}));
        if (sort === 'az') B.sort((a, b) => a.b.localeCompare(b.b, 'fr', {numeric: true}));
        else if (sort === 'n') B.sort((a, b) => b.list.length - a.list.length || a.b.localeCompare(b.b, 'fr'));
        else if (sort === 'date') B.sort((a, b) => a.y - b.y || a.b.localeCompare(b.b, 'fr'));
        const other = i18n('Autres'); let rest = [];
        if (min > 1) { rest = B.filter(x => x.list.length < min); B = B.filter(x => x.list.length >= min); }
        if (B.length + (rest.length ? 1 : 0) > max) { rest = [...B.slice(max - 1), ...rest]; B = B.slice(0, max - 1); }
        if (rest.length) B.push({b: other, list: rest.flatMap(x => x.list.map(it => ({...it, leaf: count ? it.leaf : `${x.b} : ${it.leaf}`, _from: x.b}))), other: rest.length});
        const rows = [];
        B.forEach(x => {
            if (count) { if (x.other) rows.push({branch: x.b, leaf: i18n('{n} groupes, {k} en tout', {n: String(x.other), k: String(x.list.length)})}); else rows.push({branch: x.b, leaf: String(x.list.length)}); return; }
            let L = x.list; if (sort === 'date') L = [...L].sort((a, b) => (a.y || 9999) - (b.y || 9999)); else if (sort === 'az') L = [...L].sort((a, b) => String(a.leaf).localeCompare(String(b.leaf), 'fr'));
            const shown = L.length > 12 ? L.slice(0, 11) : L; shown.forEach(it => rows.push({branch: x.b, leaf: it.leaf || '—'}));
            if (L.length > 12) rows.push({branch: x.b, leaf: i18n('… et {n} de plus', {n: String(L.length - 11)})});
        });
        return rows;
    }
    async function mindRun(pane, tr) {
        const p = root6(pane, tr); if (!p) return {rows: []};
        const by = v6(pane, 'by') || 'kids', G = Number(v6(pane, 'gens')) || 3, how = v6(pane, 'leaf') || 'name', keep = keepOf(pane), who = v6(pane, 'among') || 'anc', I = idx6(tr);
        const lf = q => leaf6(tr, q, how), it = (b, q, extra = {}) => ({b, leaf: lf(q), y: q.by || q.dy || 0, ...extra});
        let items = [];
        if (by === 'kids') {
            const D = desc6(tr, p, G), top = new Map(); D.forEach(x => { top.set(x.p.id, x.gen === 1 ? x.p.id : top.get(x.from)); });
            D.filter(x => x.gen === 1 && keep(x.p)).forEach(x => { const b = nm(x.p), under = D.filter(y => y.gen > 1 && top.get(y.p.id) === x.p.id && keep(y.p));
                if (!under.length) items.push({b, leaf: how === 'name' ? (life(x.p) || '—') : lf(x.p), y: x.p.by || 0});
                under.forEach(y => items.push({b, leaf: (y.gen > 2 ? '·'.repeat(y.gen - 2) + ' ' : '') + lf(y.p), y: y.p.by || 0, gen: y.gen})); });
        } else if (by === 'ancgen') anc6(tr, p, G).filter(x => keep(x.p)).forEach(x => items.push(it(genUp(x.gen), x.p, {g: x.gen})));
        else if (by === 'side') anc6(tr, p, G).filter(x => keep(x.p)).forEach(x => items.push(it(x.side === 'pat' ? i18n('Côté père') : i18n('Côté mère'), x.p)));
        else if (by === 'spouses') (I.fams.get(p.id) || []).forEach(f => { const sp = tr.byId.get(f.a === p.id ? f.b : f.a);
            if (sp && !keep(sp)) return; const b = (sp ? nm(sp) : i18n('Conjoint inconnu')) + (f.my ? ` ∞ ${f.my}` : ''), kids = (f.children || []).map(id => tr.byId.get(id)).filter(keep);
            if (!kids.length) items.push({b, leaf: i18n('Pas d’enfant connu'), y: f.my || 0}); kids.forEach(k => items.push(it(b, k))); });
        else if (by === 'siblings') { const sibs = [...new Set((I.childOf.get(p.id) || []).flatMap(f => f.children || []))].filter(id => id !== p.id).map(id => tr.byId.get(id)).filter(keep);
            sibs.forEach(s => { const b = nm(s); let n = 0;
                (I.fams.get(s.id) || []).forEach(f => { const sp = tr.byId.get(f.a === s.id ? f.b : f.a); if (sp && keep(sp)) { items.push({b, leaf: `∞ ${lf(sp)}`, y: f.my || sp.by || 0}); n++; }
                    (f.children || []).map(id => tr.byId.get(id)).filter(keep).forEach(k => { items.push(it(b, k)); n++; }); });
                if (!n) items.push({b, leaf: life(s) || '—', y: s.by || 0}); }); }
        else if (by === 'events') { const fams = (I.fams.get(p.id) || []).map(f => f.id), evs = [...(I.evP.get(p.id) || []), ...fams.flatMap(id => I.evF.get(id) || [])];
            evs.forEach(e => { const c = commune6(tr, e.place); items.push({b: str(e.label || e.tag, 40), leaf: [e.y || '?', c, e.what && e.what !== e.label ? str(e.what, 40) : ''].filter(Boolean).join(' — '), y: e.y || 0}); }); }
        else if (by === 'docs') { if (!keep(p)) return {rows: []}; const r = await APP().api('diagram_branches', {what: 'docs', person: p.id});
            (r.rows || []).forEach(d => items.push({b: i18n(d.t === 'source' ? SRC6[d.k] || SRC6.other : MEDIA6[d.k] || MEDIA6.other), leaf: str(d.leaf, 60), y: 0})); }
        else if (MM_AMONG.has(by)) {
            const L = among6(tr, p, who, G).filter(x => keep(x.p));
            if (by === 'moves') L.forEach(x => { const a = commune6(tr, x.p.bplace), b = commune6(tr, x.p.dplace); if (a && b && a !== b) items.push(it(`${a} → ${b}`, x.p)); });
            else { const f = KEY6.get(by)?.[2]; if (f) L.forEach(x => { const k = f(x.p, tr); if (k) items.push(it(str(k, 50), x.p)); }); }
        }
        const rows = shape6(items, {sort: v6(pane, 'sort'), min: Number(v6(pane, 'min')) || 0, max: Number(v6(pane, 'max')) || 16, count: how === 'count'});
        const label = i18n((MM_BY.find(b => b[0] === by) || MM_BY[0])[1]), whoL = MM_AMONG.has(by) ? i18n((AMONG.find(a => a[0] === who) || AMONG[0])[1]).toLowerCase() : '';
        return {rows, o: {title: MM_AMONG.has(by) && who === 'all' ? label : whoL ? i18n('{what} — {who} de {name}', {what: label, who: whoL, name: nm(p)}) : i18n('{what} — {name}', {what: label, name: nm(p)}), center: nm(p)}};
    }

    /* ─── 🎯 🫧 Le classement : ce qu'on compte, parmi qui, combien, « Autres », % ─── */
    const RANK_AMONG = [['all', 'Toute ma base'], ...AMONG.filter(a => a[0] !== 'all')];
    function rankRun(pane, tr, kind) {
        const by = KEY6.get(v6(pane, 'by')) || KEYS6[0], n = Number(v6(pane, 'n')) || 10, who = v6(pane, 'among') || 'all', keep = keepOf(pane), G = Number(v6(pane, 'gens')) || 10;
        const p = who === 'all' ? null : root6(pane, tr); if (who !== 'all' && !p) return {rows: []};
        const L = among6(tr, p, who, G).map(x => x.p).filter(keep);
        let list = count6(L, q => str(by[2](q, tr), 60));
        if (v6(pane, 'sort') === 'az') list = [...list].sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'fr', {numeric: true}));
        const rest = list.slice(n); list = list.slice(0, n);
        if (rest.length && v6(pane, 'others') === '1') list.push([i18n('Autres'), rest.reduce((t, e) => t + e[1], 0)]);
        const pct = v6(pane, 'unit') === 'pct', tot = list.reduce((t, e) => t + e[1], 0) || 1;
        const val = v => (pct ? Math.round(v / tot * 1000) / 10 : v);
        const grpK = KEY6.get(v6(pane, 'group')), grpOf = grpK ? (() => { const m = new Map(); L.forEach(q => { const k = str(by[2](q, tr), 60), g = str(grpK[2](q, tr), 40); if (!k || !g) return; const e = m.get(k) || new Map(); e.set(g, (e.get(g) || 0) + 1); m.set(k, e); });
            return k => { const e = m.get(k); return e ? [...e].sort((a, b) => b[1] - a[1])[0][0] : ''; }; })() : () => '';
        const whoL = who === 'all' ? '' : ' — ' + i18n('{who} de {name}', {who: i18n((AMONG.find(a => a[0] === who) || AMONG[0])[1]).toLowerCase(), name: nm(p)});
        const rows = list.map(([label, value]) => (kind === 'circlepack' ? {label, value: val(value), group: grpOf(label)} : {label, value: val(value)}));
        return {rows, o: {title: i18n(by[1]) + whoL, ...(kind === 'radialbar' ? {unit: pct ? '%' : i18n('fiches')} : {})}};
    }
    const RANK_FIELDS = (kind, def) => sel6('by', 'Classer', KEYS6.map(b => [b[0], b[1]]), def) + sel6('among', 'Parmi', RANK_AMONG, 'all') + GENS6(10)
        + sel6('n', 'Combien', [[5, '5'], [8, '8'], [10, '10'], [15, '15'], [20, '20'], [30, '30'], [40, '40']], kind === 'circlepack' ? 15 : 10)
        + sel6('others', 'Le reste', [['', 'Laissé de côté'], ['1', 'Additionné dans « Autres »']], '') + sel6('sort', 'Ordre', [['', 'Du plus grand au plus petit'], ['az', 'A → Z']], '')
        + sel6('unit', 'Chiffre', [['', 'Nombre de fiches'], ['pct', 'Part en %']], '') + ALIVE6
        + (kind === 'circlepack' ? sel6('group', 'Couleur des bulles', [['', 'Une seule (pas de groupe)'], ['century', 'Le siècle le plus fréquent'], ['gender', 'Hommes ou femmes'], ['county', 'Le département le plus fréquent'], ['country', 'Le pays le plus fréquent']], '') : '');

    /* ─── ⭕ Les anneaux : où j'en suis ─── */
    const RINGS_BY = [['gens', 'Les ancêtres trouvés, génération par génération'], ['side', 'Les ancêtres trouvés, côté père et côté mère'], ['dates', 'Ancêtres avec une date de naissance, par génération'],
        ['places', 'Ancêtres avec un lieu de naissance, par génération'], ['deaths', 'Ancêtres avec une date de décès, par génération'], ['occ', 'Ancêtres avec un métier, par génération'],
        ['parents', 'Ancêtres dont les deux parents sont connus, par génération'], ['portraits', 'Ancêtres avec un portrait, par génération'], ['facts', 'Les fiches complètes (dates, lieux, métier, mariage, portrait)'],
        ['descgen', 'Descendants avec une date de naissance, par génération']];
    const HAS6 = {dates: p => !!p.by, places: p => !!p.bplace, deaths: p => !!p.dy, occ: p => !!p.occ, parents: p => !!(p.father && p.mother), portraits: p => !!p.portrait};
    function ringsRun(pane, tr) {
        const by = v6(pane, 'by') || 'gens', G = Math.min(10, Number(v6(pane, 'gens')) || 5), keep = keepOf(pane);
        if (by === 'facts') { const who = v6(pane, 'among') || 'all', p = root6(pane, tr), all = among6(tr, p, who, G).map(x => x.p).filter(keep), dead = all.filter(q => !q.living), I = idx6(tr), n = all.length;
            const rows = [['Date de naissance', all.filter(q => q.by).length, n], ['Lieu de naissance', all.filter(q => q.bplace).length, n], ['Date de décès (personnes décédées)', dead.filter(q => q.dy).length, dead.length],
                ['Lieu de décès (personnes décédées)', dead.filter(q => q.dplace).length, dead.length], ['Métier', all.filter(q => q.occ).length, n], ['Mariage daté', all.filter(q => (I.fams.get(q.id) || []).some(f => f.my)).length, n],
                ['Les deux parents connus', all.filter(q => q.father && q.mother).length, n], ['Portrait', all.filter(q => q.portrait).length, n]].filter(r => r[2]).map(([label, value, goal]) => ({label: i18n(label), value, goal}));
            return {rows, o: {title: who === 'all' ? i18n('Mes fiches complètes') : i18n('Les fiches complètes : {who} de {name}', {who: i18n((AMONG.find(a => a[0] === who) || AMONG[0])[1]).toLowerCase(), name: nm(p)})}}; }
        const p = root6(pane, tr); if (!p) return {rows: []};
        if (by === 'descgen') { const D = desc6(tr, p, G).filter(x => keep(x.p)), gs = [...new Set(D.map(x => x.gen))].sort((a, b) => a - b);
            return {rows: gs.map(g => { const L = D.filter(x => x.gen === g); return {label: genDown(g), value: L.filter(x => x.p.by).length, goal: L.length}; }), o: {title: i18n('Les descendants de {name} : dates de naissance', {name: nm(p)})}}; }
        const a = anc6(tr, p, G).filter(x => keep(x.p)), rows = [];
        for (let g = 1; g <= G; g++) { const L = a.filter(x => x.gen === g);
            if (by === 'gens') rows.push({label: genUp(g), value: L.length, goal: 2 ** g});
            else if (by === 'side') ['pat', 'mat'].forEach(sd => rows.push({label: `${genUp(g)} — ${sd === 'pat' ? i18n('côté père') : i18n('côté mère')}`, value: L.filter(x => x.side === sd).length, goal: 2 ** (g - 1)}));
            else if (L.length) rows.push({label: genUp(g), value: L.filter(x => HAS6[by]?.(x.p)).length, goal: L.length}); }
        return {rows: rows.slice(0, 12), o: {title: i18n('{what} — {name}', {what: i18n((RINGS_BY.find(b => b[0] === by) || RINGS_BY[0])[1]), name: nm(p)})}};
    }

    /* ─── 📅 Les vies côte à côte ─── */
    const GANTT_WHO = [['anc', 'Ses ancêtres directs'], ['desc', 'Ses descendants'], ['both', 'Ses ancêtres et ses descendants'], ['pat', 'Ses ancêtres côté père'], ['mat', 'Ses ancêtres côté mère'],
        ['fam', 'Sa famille proche (parents, frères et sœurs, conjoints, enfants)'], ['surname', 'Les personnes de son nom de famille'], ['born', 'Les personnes nées dans sa commune'], ['all', 'Toute ma base (les 400 plus anciennes)']];
    function ganttRun(pane, tr) {
        const p = root6(pane, tr); if (!p) return {rows: []};
        const who = v6(pane, 'who') || 'anc', G = Number(v6(pane, 'gens')) || 3, now = new Date().getFullYear(), keep = keepOf(pane), grp = v6(pane, 'group') || 'gen', lab = v6(pane, 'label') || 'occ';
        let list;
        if (who === 'surname') list = tr.people.filter(q => p.last && q.last === p.last).map(q => ({p: q, gen: 0}));
        else if (who === 'born') { const c = commune6(tr, p.bplace); list = c ? tr.people.filter(q => commune6(tr, q.bplace) === c).map(q => ({p: q, gen: 0})) : []; }
        else list = among6(tr, p, who, G);
        if (!list.some(x => x.p.id === p.id)) list = [{p, gen: 0, rel: i18n('La personne')}, ...list];
        list = list.filter(x => x.p.by && keep(x.p));
        const groupOf = x => { if (grp === 'none') return ''; if (grp === 'gen') return x.p.id === p.id ? i18n('La personne') : x.rel || (x.gen > 0 ? genUp(x.gen) : x.gen < 0 ? genDown(-x.gen) : '');
            if (grp === 'side') return x.side === 'pat' ? i18n('Côté père') : x.side === 'mat' ? i18n('Côté mère') : x.gen < 0 ? i18n('Descendants') : i18n('Autres');
            const f = KEY6.get(grp === 'place' ? 'bplace' : grp)?.[2]; return f ? str(f(x.p, tr), 40) || i18n('Inconnu') : ''; };
        const sort = v6(pane, 'sort');
        if (sort === 'birth' || who === 'all' || who === 'surname' || who === 'born') list.sort((a, b) => a.p.by - b.p.by);
        else if (sort === 'name') list.sort((a, b) => nm(a.p).localeCompare(nm(b.p), 'fr'));
        else if (sort === 'long') list.sort((a, b) => ((b.p.dy || now) - b.p.by) - ((a.p.dy || now) - a.p.by));
        const text = q => { const extra = lab === 'occ' ? q.occ : lab === 'place' ? commune6(tr, q.bplace) : lab === 'dates' ? life(q) : ''; return `${nm(q)}${extra ? ` (${extra})` : ''}`; };
        const rows = list.slice(0, 400).map(x => ({task: text(x.p), group: groupOf(x), start: String(x.p.by), end: String(x.p.dy || (x.p.living ? now : x.p.by + 1)), done: x.p.dy || x.p.living ? 100 : 0}));
        return {rows, o: {title: i18n('Les vies autour de {name}', {name: nm(p)})}};
    }

    /* ─── ⏳ Le sablier ─── */
    function hourRun(pane, tr) {
        const p = root6(pane, tr); if (!p) return {rows: []};
        const keep = keepOf(pane), val = v6(pane, 'value') || 'age', note = v6(pane, 'note'), kidsN = q => kidsN6(tr, q);
        const value = q => (val === 'age' ? (q.by && q.dy && q.dy >= q.by ? String(q.dy - q.by) : '') : val === 'birth' ? (q.by ? String(q.by) : '') : val === 'kids' ? (kidsN(q) ? String(kidsN(q)) : '') : '');
        const noteOf = q => [note === 'occ' || note === 'both' ? q.occ : '', note === 'place' || note === 'both' ? commune6(tr, q.bplace) : ''].filter(Boolean).join(' — ');
        const row = (q, extra) => ({name: nm(q), dates: life(q), value: value(q), ...(note ? {note: noteOf(q)} : {}), ...extra});
        // les ascendants avec leur numéro Sosa (père = 2 s, mère = 2 s + 1), chacun à sa première place
        const up = [], seen = new Set([p.id]); let cur = [[p.id, 1]]; const G1 = Number(v6(pane, 'up')) || 2;
        for (let g = 1; g <= G1 && cur.length; g++) { const nx = []; cur.forEach(([id, s0]) => { const q = tr.byId.get(id); [[q?.father, 2 * s0], [q?.mother, 2 * s0 + 1]].forEach(([a, s1]) => { if (!a || seen.has(a) || !tr.byId.get(a)) return; seen.add(a); const x = tr.byId.get(a); if (!keep(x)) return; up.push(row(x, {gen: -g, sosa: s1})); nx.push([a, s1]); }); }); cur = nx; }
        const down = [], seenD = new Set([p.id]); let curD = [p]; const G2 = Number(v6(pane, 'down')) || 2;
        for (let g = 1; g <= G2 && curD.length; g++) { const nx = []; curD.forEach(par => (tr.kids.get(par.id) || []).forEach(k => { if (seenD.has(k) || !tr.byId.get(k)) return; seenD.add(k); const x = tr.byId.get(k); if (!keep(x)) return; down.push(row(x, {gen: g, parent: nm(par)})); nx.push(x); })); curD = nx; }
        const shape = v6(pane, 'shape');
        return {rows: [...up, row(p, {gen: 0}), ...down], o: {title: i18n('Le sablier de {name}', {name: nm(p)}), ...(shape ? {shape} : {}), ...(shape === 'fans' && val !== 'none' && v6(pane, 'color') === 'value' ? {fanColor: 'value'} : {})}};
    }

    const FROM6 = {
        hourglass: app6('⏳ Le sablier de quelqu’un de mon arbre', 'Ses ancêtres au-dessus (place Sosa), ses descendants au-dessous (sous leur parent) ; le chiffre et la note se choisissent.',
            sel6('up', 'Générations au-dessus', [[1, '1 (parents)'], ...N6(2, 8)], 2) + sel6('down', 'Générations au-dessous', [[1, '1 (enfants)'], ...N6(2, 8)], 2) + sel6('shape', 'Forme', [['', 'Cases'], ['fans', 'Deux éventails']], '')
            + sel6('value', 'Le chiffre', [['age', 'L’âge au décès'], ['birth', 'L’année de naissance'], ['kids', 'Le nombre d’enfants'], ['none', 'Aucun']], 'age')
            + sel6('color', 'Couleur des éventails', [['', 'Le côté (paternel, maternel)'], ['value', 'Le chiffre']], '')
            + sel6('note', 'La note', [['', 'Aucune'], ['occ', 'Le métier'], ['place', 'La commune de naissance'], ['both', 'Le métier et la commune']], '') + ALIVE6,
            hourRun),
        gantt: app6('📅 Les vies côte à côte', 'Une barre par personne, de sa naissance à son décès (ou à aujourd’hui) ; qui, sur combien de générations, rangé comment.',
            sel6('who', 'Qui', GANTT_WHO, 'anc') + GENS6(3)
            + sel6('group', 'Les groupes (couleurs)', [['gen', 'La génération ou le lien'], ['side', 'Côté père, côté mère'], ['last', 'Le nom de famille'], ['century', 'Le siècle de naissance'], ['place', 'La commune de naissance'], ['occ', 'Le métier'], ['none', 'Aucun']], 'gen')
            + sel6('label', 'Le nom des barres', [['occ', 'Nom et métier'], ['name', 'Nom seul'], ['place', 'Nom et commune de naissance'], ['dates', 'Nom et dates']], 'occ')
            + sel6('sort', 'Ordre', [['', 'Par génération'], ['birth', 'Par date de naissance'], ['name', 'A → Z'], ['long', 'Les vies les plus longues d’abord']], '') + ALIVE6,
            ganttRun),
        mindmap: app6('🧠 Une personne et ses branches', 'Au centre la personne ; autour, ses branches : sa descendance, ses ancêtres, leurs métiers, leurs communes, ses conjoints, ses frères et sœurs, ses documents, les événements de sa vie…',
            sel6('by', 'Les branches', MM_BY, 'kids') + sel6('among', 'Parmi (métiers, lieux, noms, siècles, migrations…)', AMONG, 'anc') + GENS6(3)
            + sel6('leaf', 'Les feuilles', [['name', 'Le nom seul'], ['dates', 'Le nom et les dates'], ['occ', 'Le nom et le métier'], ['place', 'Le nom et le lieu'], ['count', 'Le nombre (une feuille par branche)']], 'name')
            + sel6('sort', 'Trier les branches', [['', 'Dans l’ordre de l’arbre'], ['az', 'A → Z'], ['n', 'Par nombre (les plus grosses d’abord)'], ['date', 'Par date (les plus anciennes d’abord)']], '')
            + sel6('min', 'Regrouper dans « Autres »', [[0, 'Non'], [2, 'Les branches d’une seule feuille'], [3, 'Moins de 3 feuilles'], [5, 'Moins de 5 feuilles']], 0)
            + sel6('max', 'Au plus', [[6, '6 branches'], [8, '8 branches'], [12, '12 branches'], [16, '16 branches']], 16) + ALIVE6,
            mindRun),
        radialbar: app6('🎯 Un classement de mon arbre', 'Les plus fréquents, en barres autour d’un cercle : dans toute la base, ou parmi les ancêtres, les descendants, la famille de quelqu’un.', RANK_FIELDS('radialbar', 'first'),
            (pane, tr) => rankRun(pane, tr, 'radialbar'), {dgo: {kind: 'radialbar', toRows: res => dgoPairs(res).map(([label, value]) => ({label, value}))}}),
        circlepack: app6('🫧 Les bulles de mon arbre', 'Une bulle par nom, métier, commune, siècle… : plus il y a de fiches, plus elle est grosse ; la couleur peut montrer un deuxième critère.', RANK_FIELDS('circlepack', 'last'),
            (pane, tr) => rankRun(pane, tr, 'circlepack'), {dgo: {kind: 'circlepack', toRows: res => dgoPairs(res).map(([label, value]) => ({label, value, group: ''}))}}),
        rings: app6('⭕ Où j’en suis dans mon arbre', 'Un anneau par objectif : plein, c’est fini.', sel6('by', 'Les objectifs', RINGS_BY, 'gens') + GENS6(5) + sel6('among', 'Parmi (fiches complètes)', [['all', 'Toute ma base'], ...AMONG.filter(a => a[0] !== 'all')], 'all') + ALIVE6,
            ringsRun, {dgo: {kind: 'rings', toRows: (res, q) => { const pr = dgoPairs(res).slice(0, 12), tot = q.unit === 'pct' ? 100 : pr.reduce((t, e) => t + Math.max(0, e[1]), 0); return tot > 0 ? pr.map(([label, value]) => ({label, value: Math.max(0, value), goal: tot})) : []; }}}),
    };
    ext.diagramNouveauxApp = {mindRun, rankRun, ringsRun, ganttRun, hourRun, shape6, among6, anc6, desc6, KEYS6, MM_BY, RINGS_BY, GANTT_WHO, hidden6}; // pour les essais

    /* ═════════ Les sortes : tableaux, réglages ═════════ */
    const PALETTE = C('palette', 'Couleurs', 'select', {choices: Object.keys(R.PALETTES || {vive: 1}).map(k => [k, k.charAt(0).toUpperCase() + k.slice(1)])});
    const KINDS = {
        hourglass: {icon: '⏳', label: 'Sablier (ascendants et descendants d’une personne)', group: 'Généalogie', render: hourglass, noLegend: false, legend: 'bottom',
            help: 'Une personne au milieu ; ses parents, grands-parents… au-dessus ; ses enfants, petits-enfants… au-dessous.',
            grids: [{key: 'rows', label: 'Les personnes (génération : 0 = la personne, −1 = parents, 1 = enfants…)', cols: [C('name', 'Nom'), C('gen', 'Génération', 'number'), C('dates', 'Dates'), C('note', 'Note'), C('sosa', 'N° Sosa (ascendants, éventails)', 'number'), C('parent', 'Parent (descendants, éventails)'), C('value', 'Chiffre (couleur, éventails)')]}],
            options: [C('shape', 'Forme', 'select', {choices: [['', 'Cases'], ['fans', 'Deux éventails']]}), C('upColor', 'Couleur des ascendants', 'color', {def: '#4e79a7'}), C('matColor', 'Couleur du côté maternel', 'color', {def: '#b07aa1', when: s => s.o?.shape === 'fans' && (s.o?.fanColor || 'side') === 'side'}), C('midColor', 'Couleur de la personne', 'color', {def: '#e15759'}), C('downColor', 'Couleur des descendants', 'color', {def: '#59a14f'}),
                C('fanSize', 'Taille des parts', 'select', {choices: [['', 'Selon le nombre de descendants'], ['equal', 'Égale']], when: s => s.o?.shape === 'fans'}), C('fanColor', 'Couleur des parts', 'select', {choices: [['', 'Côté (paternel, maternel, branches)'], ['gen', 'Génération'], ['value', 'Un chiffre (colonne « Chiffre »)']], when: s => s.o?.shape === 'fans'}),
                C('lowColor', 'Couleur des petits chiffres', 'color', {def: '#fde0c5', when: s => s.o?.shape === 'fans' && s.o?.fanColor === 'value'}), C('highColor', 'Couleur des grands chiffres', 'color', {def: '#b3261e', when: s => s.o?.shape === 'fans' && s.o?.fanColor === 'value'}),
                C('emptyCells', 'Cases vides pour les ancêtres à trouver', 'check', {def: true, when: s => s.o?.shape === 'fans'}), PALETTE,
                C('rowHeight', 'Hauteur d’une case', 'range', {unit: 'px', min: 24, max: 120, def: 46, when: s => s.o?.shape !== 'fans'}), C('gap', 'Écart entre générations', 'range', {unit: 'px', min: 6, max: 80, def: 22, when: s => s.o?.shape !== 'fans'}), C('radius', 'Coins arrondis', 'range', {unit: 'px', min: 0, max: 30, def: 6, when: s => s.o?.shape !== 'fans'}),
                C('links', 'Traits vers la personne', 'check', {def: true, when: s => s.o?.shape !== 'fans'}), C('genLabels', 'Nom des générations à gauche', 'check', {def: true, when: s => s.o?.shape !== 'fans'}), H_OPT],
            sample: sampleHour},
        gantt: {icon: '📅', label: 'Diagramme de Gantt (tâches, chantiers de recherche)', group: 'Frises', render: gantt, legend: 'bottom',
            help: 'Une ligne par tâche, de sa date de début à sa date de fin, avec ce qui est déjà fait.',
            grids: [{key: 'rows', label: 'Les tâches', cols: [C('task', 'Tâche'), C('group', 'Groupe'), C('start', 'Début (date ou année)'), C('end', 'Fin'), C('done', 'Fait', 'number', {unit: '%', min: 0, max: 100})]}],
            options: [C('colorBy', 'Couleur', 'select', {choices: [['group', 'Une par groupe'], ['task', 'Une par tâche'], ['one', 'Une seule']], def: 'group'}), C('barColor', 'Couleur (une seule)', 'color', {def: '#4e79a7', when: s => s.o?.colorBy === 'one'}), PALETTE,
                C('sort', 'Ordre', 'select', {choices: [['', 'Comme dans le tableau'], ['start', 'Par date de début']]}), C('rowHeight', 'Hauteur d’une ligne', 'range', {unit: 'px', min: 16, max: 60, def: 28}),
                C('progress', 'Montrer l’avancement', 'check', {def: true}), C('values', 'Écrire le %', 'check', {def: true}), C('today', 'Trait « aujourd’hui »', 'check', {def: true}), C('todayColor', 'Couleur du trait « aujourd’hui »', 'color', {def: '#e15759'}), C('stripes', 'Une ligne sur deux grisée', 'check', {def: true}), H_OPT],
            sample: sampleGantt},
        mindmap: {icon: '🧠', label: 'Carte mentale (une idée, ses branches)', group: 'Liens', render: mindmap, noLegend: true,
            help: 'Une idée au centre, des branches autour, et les idées de chaque branche.',
            grids: [{key: 'rows', label: 'Les branches et leurs idées (une ligne par idée)', cols: [C('branch', 'Branche'), C('leaf', 'Idée')]}],
            options: [C('center', 'Le mot du centre'), C('centerColor', 'Couleur du centre', 'color', {def: '#1d1d1f'}), PALETTE, C('curves', 'Branches en courbes', 'check', {def: true}), C('thick', 'Épaisseur des branches', 'range', {unit: 'px', min: 1, max: 16, def: 5}), H_OPT],
            sample: sampleMind},
        radialbar: {icon: '🎯', label: 'Barres en cercle (classement qui s’enroule)', group: 'Chiffres', render: radialbar, noLegend: true,
            grids: [{key: 'rows', label: 'Les lignes', cols: [C('label', 'Nom'), C('value', 'Chiffre', 'number')]}],
            options: [C('sweep', 'Tour complet', 'range', {unit: '°', min: 90, max: 360, def: 270}), C('hole', 'Trou au centre', 'range', {unit: '%', min: 5, max: 70, def: 25}), C('thick', 'Épaisseur des barres', 'range', {unit: '%', min: 20, max: 100, def: 70}),
                C('colors', 'Couleurs', 'select', {choices: [['', 'Une par ligne'], ['one', 'Une seule']]}), C('barColor', 'Couleur (une seule)', 'color', {def: '#4e79a7', when: s => s.o?.colors === 'one'}), PALETTE,
                C('sort', 'Ordre', 'select', {choices: [['', 'Du plus grand au plus petit'], ['none', 'Comme dans le tableau']]}), C('track', 'Rail gris sous chaque barre', 'check', {def: true}), C('values', 'Écrire les chiffres', 'check', {def: true}), C('max', 'Chiffre d’un tour complet (vide = le plus grand)', 'number'), C('unit', 'Unité'), H_OPT],
            sample: sampleRadial},
        circlepack: {icon: '🫧', label: 'Bulles groupées (noms, métiers, lieux)', group: 'Parts', render: circlepack, legend: 'bottom',
            grids: [{key: 'rows', label: 'Les bulles', cols: [C('label', 'Nom'), C('value', 'Chiffre', 'number'), C('group', 'Groupe (couleur)')]}],
            options: [C('colorBy', 'Couleur', 'select', {choices: [['group', 'Une par groupe'], ['item', 'Une par bulle'], ['one', 'Une seule']], def: 'group'}), C('bubbleColor', 'Couleur (une seule)', 'color', {def: '#4e79a7', when: s => s.o?.colorBy === 'one'}), PALETTE,
                C('opacity', 'Opacité', 'range', {unit: '%', min: 10, max: 100, def: 85}), C('gap', 'Écart entre les bulles', 'range', {unit: 'px', min: 0, max: 12, def: 2}), C('values', 'Écrire les chiffres', 'check', {def: true}), H_OPT],
            sample: sampleBubbles},
        rings: {icon: '⭕', label: 'Anneaux d’avancement (objectifs de recherche)', group: 'Chiffres clés', render: rings, noLegend: true,
            help: 'Un anneau par objectif : plein quand c’est fini (ancêtres trouvés, actes sourcés, photos identifiées…).',
            grids: [{key: 'rows', label: 'Les objectifs', cols: [C('label', 'Objectif'), C('value', 'Où j’en suis', 'number'), C('goal', 'Le but', 'number')]}],
            options: [C('layout', 'Disposition', 'select', {choices: [['', 'Anneaux l’un dans l’autre'], ['grid', 'Un anneau par objectif, côte à côte']]}), C('cols', 'Par ligne (côte à côte)', 'range', {min: 1, max: 6, def: 4, when: s => s.o?.layout === 'grid'}),
                C('thick', 'Épaisseur', 'range', {unit: '%', min: 6, max: 100, def: 60}), PALETTE],
            sample: sampleRings},
    };
    for (const [k, kind] of Object.entries(KINDS)) { if (FROM6[k]) kind.fromApp = FROM6[k]; if (!R.KINDS[k]) R.KINDS[k] = kind; }
    ext.diagramNouveaux = {KINDS: Object.keys(KINDS)};
})();
