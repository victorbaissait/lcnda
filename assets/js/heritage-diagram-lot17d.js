/* LCNDA — 📊 Diagrammes du lot 17 ter, seconde moitié (suite de heritage-diagram-lot17c.js, mêmes outils : ext.diagramLot17.H) :
 *  🪜 career      — Carrière d'une vie : les métiers successifs en escalier ;
 *  🏠 household   — La maisonnée au recensement : qui vivait sous le même toit, une maison par recensement (arrivées, départs) ;
 *  🌾 lands       — Terres de la famille : les surfaces des actes en parcelles carrées, converties avec les mesures anciennes de l'app
 *                   (🪙 Convertisseur d'autrefois : LCNDA_AUTREFOIS.readMeasure, LCNDA_MONTANTS.scan) ;
 *  💍 dowries     — Dots comparées : les montants des contrats de mariage en euros d'aujourd'hui et en journées de travail
 *                   (LCNDA_AUTREFOIS.readSum / worth, le salaire du journalier de app.js) ;
 *  ✨ constellation — Constellation des ancêtres : un ciel étoilé, chaque famille une constellation (affiche) ;
 *  🌡 birthweather — La météo de chaque naissance : un thermomètre par personne (packs 🌦 Météo d'autrefois installés ; sinon un message) ;
 *  🪵 treerings   — Cernes d'arbre d'une vie : un anneau par année, plus épais les années chargées d'événements ;
 *  ⇶ agealign    — Vies alignées par âge : 2 à 6 vies sur la même échelle de 0 à 100 ans.
 * « Partir des données » : la base (anim_people) et api diagram_lot17&what=careers|households|deeds|dowries|weather (lib/diagram_lot17ter.php),
 * avec la règle des exports : une fiche confidentielle n'est jamais prise, un vivant n'est jamais nommé et ses dates ne sont pas prises.
 * Tout est lu et calculé sur l'ordinateur, rien ne part sur Internet. Essai : tests/test-diagrammes-lot17ter.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17, LC = ext.diagramLot17c; if (!R?.KINDS || !L17 || !LC) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, num, n0, color, clamp, r1, fmt, fmtV, textW, cut, T, tip, rowsOf, str, C, empty, fold, contrast, mix, pick, rnd, yearOf, NOWY, INK, MUTED, LINE, ticks, yearAxis, wrap, lines, legendOf,
        base, rootOf, sosaOf, appOf, yearWord, FIRST, SUR, PALETTE_OPT} = L17.H;
    const apiGet = LC.apiGet;
    const yOf = v => { const y = yearOf(v); return y === null ? NaN : Math.round(y); };
    const AF = () => window.LCNDA_AUTREFOIS, MT = () => window.LCNDA_MONTANTS;
    /** les moments d'une vie tirés de la base (sans vivant) : [{y, what}] */
    function lifeEvents(D, p) {
        const out = [], add = (y, what) => { if (Number.isFinite(y)) out.push({y, what}); };
        add(p.by, i18n('naissance')); add(p.dy, i18n('décès'));
        (D.couples || []).forEach(([a, b, y]) => { if (a !== p.id && b !== p.id) return; const q = D.byId.get(a === p.id ? b : a); add(y, q && !D.isLiving(q) ? i18n('mariage avec {n}', {n: D.nameOf(q)}) : i18n('mariage')); });
        (D.kids.get(p.id) || []).forEach(k => { const q = D.byId.get(k); if (q && !D.isLiving(q)) add(q.by, i18n('naissance de {n}', {n: q.f || D.nameOf(q)})); });
        [['fa', 'décès de son père'], ['mo', 'décès de sa mère']].forEach(([k, w]) => { const q = D.byId.get(p[k]); if (q && !D.isLiving(q)) add(q.dy, i18n(w)); });
        D.events.forEach(([pid, y, slug]) => { if (pid === p.id && /occu|prof|resi|mili|emig|immi|cens|educ|grad|reti/.test(slug)) add(y, i18n(/mili/.test(slug) ? 'service militaire' : /emig|immi|resi/.test(slug) ? 'changement de domicile' : /cens/.test(slug) ? 'recensement' : /educ|grad/.test(slug) ? 'études' : /reti/.test(slug) ? 'retraite' : 'métier')); });
        return out.sort((a, b) => a.y - b.y);
    }
    const livingErr = () => new Error(i18n('Cette personne est vivante : ses dates ne sont pas prises. Choisis un ancêtre.'));

    /* ═════════ 🪜 Carrière d'une vie ═════════ */
    function career(spec, W, fs) {
        const o = spec.o || {}, m = new Map();
        rowsOf(spec, 'rows', 400).forEach((r, i) => { const who = str(r.who, 60) || i18n('Sans nom'), y = yOf(r.from), job = str(r.job, 60), lv = num(r.level); if (!job || !Number.isFinite(y)) return; if (!m.has(who)) m.set(who, []); m.get(who).push({y, job, lv, i}); });
        if (!m.size) return empty(W, fs, 'Ajoute les métiers : qui, l’année où il commence, le métier (et un niveau si tu veux).');
        const people = [...m.entries()].slice(0, 8).map(([who, l]) => ({who, l: l.sort((a, b) => a.y - b.y || a.i - b.i)}));
        const end = yOf(o.end), all = people.flatMap(p => p.l.map(s => s.y)), a = Math.min(...all), b = Math.max(Number.isFinite(end) ? end : -Infinity, ...people.map(p => p.l.at(-1).y + 6));
        const L = fs * .5, Wp = W - L - fs * .5, x = y => L + (y - a) / Math.max(1, b - a) * Wp, sh = clamp(fs * 1.7, 14, 34);
        let svg = '', top = 0;
        people.forEach((p, pi) => { const c = pick(spec, pi, ''), lvls = p.l.map((s, k) => (Number.isFinite(s.lv) ? s.lv : k + 1)), lo = Math.min(...lvls), hi = Math.max(...lvls), H = (hi - lo + 1) * sh + fs * 1.6;
            svg += T(0, top + fs * .6, p.who, {anchor: 'start', size: fs * .9, weight: 800, fill: c}); const base0 = top + fs * 1.4 + (hi - lo + 1) * sh;
            p.l.forEach((s, k) => { const x1 = x(s.y), x2 = x(k + 1 < p.l.length ? p.l[k + 1].y : Number.isFinite(end) ? Math.max(end, s.y + 1) : s.y + 6), lv = lvls[k], yTop = base0 - (lv - lo + 1) * sh, w = Math.max(2, x2 - x1);
                svg += `<g data-l17t-step="${pi}-${k}">${tip(`${p.who} — ${s.job} (${s.y})`)}<rect x="${r1(x1)}" y="${r1(yTop)}" width="${r1(w)}" height="${r1(base0 - yTop)}" fill="${mix(c, '#ffffff', .2 + .5 * (1 - (lv - lo + 1) / (hi - lo + 1)))}" stroke="${INK}" stroke-width=".8"/>`;
                const nx = p.l[k + 1], clash = nx && Math.abs((base0 - (lvls[k + 1] - lo + 1) * sh) - yTop) < fs * 1.1, lab = cut(s.job, clash ? Math.max(w - 4, fs * 1.5) : Math.max(w - 4, fs * 7), fs * .74); svg += T(x1 + 3, yTop - fs * .45, lab, {anchor: 'start', size: fs * .74, weight: 700}) + (w > fs * 2.2 ? T(x1 + 3, base0 - fs * .55, String(s.y), {anchor: 'start', size: fs * .62, fill: contrast(c)}) : '') + '</g>'; });
            svg += `<line x1="${r1(L)}" y1="${r1(base0)}" x2="${r1(L + Wp)}" y2="${r1(base0)}" stroke="${INK}"/>`; top += H + fs * 1.4; });
        svg += yearAxis(a, b, x, top - fs * .6, fs, W < 500 ? 4 : 8);
        return {h: top + fs * 1.2, svg, legend: [], desc: i18n('Carrière : {n} personnes, {m} métiers.', {n: people.length, m: people.reduce((s, p) => s + p.l.length, 0)})};
    }
    const sampleCareer = () => ({o: {title: i18n('Une vie de travail en escalier (exemple inventé)'), end: 1902}, rows: [
        ['Jean MAZAUD', 1844, 'berger', 1], ['Jean MAZAUD', 1850, 'valet de ferme', 2], ['Jean MAZAUD', 1852, 'soldat', 2], ['Jean MAZAUD', 1859, 'scieur de long', 3], ['Jean MAZAUD', 1866, 'cultivateur', 4], ['Jean MAZAUD', 1881, 'propriétaire cultivateur', 5],
        ['Marie LACOMBE', 1850, 'gardeuse d’oies', 1], ['Marie LACOMBE', 1853, 'servante', 2], ['Marie LACOMBE', 1860, 'ménagère', 2], ['Marie LACOMBE', 1872, 'dentellière', 3]].map(([who, from, job, level]) => ({who, from: String(from), job: i18n(job), level: String(level)}))});
    async function careerFrom(spec, key) {
        const D = await base(), root = rootOf(D), r = await apiGet('careers', {root: String(root.id), gens: key === 'root' ? '1' : '3'});
        const rows = (r?.rows || []).filter(x => Number.isFinite(x.year)).map(x => ({who: x.who, from: String(x.year), job: x.job, level: ''}));
        if (!rows.length) throw new Error(i18n('Aucun métier daté dans ta base pour ces personnes (événements « Profession »).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'root' ? 'La carrière de {name}' : 'Les carrières de mes ancêtres', {name: rows[0].who})}};
    }

    /* ═════════ 🏠 La maisonnée au recensement ═════════ */
    function household(spec, W, fs) {
        const o = spec.o || {}, only = yOf(o.year), g = new Map();
        rowsOf(spec, 'rows', 1500).forEach(r => { const y = yOf(r.year), name = str(r.name, 60); if (!Number.isFinite(y) || !name || (Number.isFinite(only) && y !== only)) return; const h = str(r.house, 60), k = h + '\u0001' + y;
            if (!g.has(k)) g.set(k, {h, y, m: []}); g.get(k).m.push({name, role: str(r.role, 30), age: num(r.age), occ: str(r.occupation, 40)}); });
        if (!g.size) return empty(W, fs, Number.isFinite(only) ? 'Aucun recensement cette année-là.' : 'Ajoute les habitants : l’année du recensement, le nom, la place dans le ménage (chef, épouse, fils…), l’âge.');
        const list = [...g.values()].sort((a, b) => a.h.localeCompare(b.h) || a.y - b.y).slice(0, 40), c = color(o.color, '#9c755f');
        const cols = clamp(Math.floor(W / Math.max(fs * 13, 150)), 1, 6), hw = W / cols, lh = fs * 1.05, roof = hw * .28;
        let svg = '', y0 = 0; const prevOf = new Map();
        for (let i = 0; i < list.length; i += cols) { const row = list.slice(i, i + cols); let rowH = 0;
            row.forEach((H0, j) => { const x = j * hw + fs * .3, w = hw - fs * .6, prev = prevOf.get(H0.h), names = new Set(H0.m.map(p => p.name)), gone = prev ? prev.m.filter(p => !names.has(p.name)) : [];
                const n = Math.min(H0.m.length, 14), bodyH = fs * 1.9 + n * lh + (H0.m.length > n ? lh : 0) + fs * .5, gH = gone.length ? (Math.min(gone.length, 4) + 1) * lh * .9 : 0, top = y0 + roof;
                svg += `<g data-l17t-house="${i + j}">${tip(`${H0.h ? H0.h + ', ' : ''}${H0.y} : ${H0.m.length}`)}`
                    + `<path d="M${r1(x - fs * .2)},${r1(top)} L${r1(x + w / 2)},${r1(y0 + fs * .2)} L${r1(x + w + fs * .2)},${r1(top)} Z" fill="${mix(c, INK, .25)}" stroke="${INK}" stroke-width="1.2"/>`
                    + `<rect x="${r1(x + w * .72)}" y="${r1(y0 + roof * .25)}" width="${r1(w * .08)}" height="${r1(roof * .55)}" fill="${mix(c, INK, .4)}" stroke="${INK}" stroke-width=".8"/>`
                    + `<rect x="${r1(x)}" y="${r1(top)}" width="${r1(w)}" height="${r1(bodyH)}" fill="#fffaf0" stroke="${INK}" stroke-width="1.4"/>`
                    + T(x + w / 2, top + fs * .85, String(H0.y), {size: fs * .95, weight: 800, fill: c}) + (H0.h ? T(x + w / 2, top + fs * 1.65, cut(H0.h, w - fs * .4, fs * .62), {size: fs * .62, fill: MUTED}) : '');
                H0.m.slice(0, n).forEach((p, k) => { const isNew = prev && !prev.m.some(q => q.name === p.name), t = `${isNew ? '＋ ' : ''}${p.name}${Number.isFinite(p.age) ? ` (${fmt(p.age, 0)})` : ''}`;
                    svg += T(x + fs * .35, top + fs * 2.4 + k * lh, cut(t, w * (p.role ? .66 : .94), fs * .7), {anchor: 'start', size: fs * .7, weight: k === 0 ? 700 : 400, fill: isNew ? '#2e7d4f' : INK})
                        + (p.role ? T(x + w - fs * .3, top + fs * 2.4 + k * lh, cut(p.role, w * .3, fs * .6), {anchor: 'end', size: fs * .6, fill: MUTED, italic: true}) : ''); });
                if (H0.m.length > n) svg += T(x + fs * .35, top + fs * 2.4 + n * lh, i18n('… et {n} autres', {n: H0.m.length - n}), {anchor: 'start', size: fs * .65, fill: MUTED});
                gone.slice(0, 4).forEach((p, k) => { svg += T(x + fs * .2, top + bodyH + lh * .8 * (k + 1), cut(`− ${p.name}`, w, fs * .64), {anchor: 'start', size: fs * .64, fill: '#c0392b'}); });
                if (gone.length > 4) svg += T(x + fs * .2, top + bodyH + lh * .8 * 5, `…`, {anchor: 'start', size: fs * .64, fill: '#c0392b'});
                svg += '</g>'; rowH = Math.max(rowH, roof + bodyH + gH + fs * .8); prevOf.set(H0.h, H0); });
            y0 += rowH; }
        svg += T(0, y0 + fs * .3, i18n('＋ arrivé depuis le recensement d’avant · − parti ou disparu'), {anchor: 'start', size: fs * .68, fill: MUTED, italic: true});
        return {h: y0 + fs, svg, legend: [], desc: i18n('La maisonnée : {n} recensements.', {n: list.length})};
    }
    const sampleHouse = () => { const H = i18n('Murat, rue du Bourg'), rows = [];
        const add = (y, l) => l.forEach(([name, role, age, occupation]) => rows.push({house: H, year: String(y), name, role: i18n(role), age: String(age), occupation: occupation ? i18n(occupation) : ''}));
        add(1856, [['Jean MAZAUD', 'chef', 24, 'cultivateur'], ['Antoine MAZAUD', 'père', 58, 'cultivateur'], ['Anne VALOMBRE', 'mère', 50, ''], ['Louis MAZAUD', 'frère', 17, 'domestique']]);
        add(1861, [['Jean MAZAUD', 'chef', 29, 'cultivateur'], ['Marie LACOMBE', 'épouse', 23, ''], ['Antoine MAZAUD', 'père', 63, ''], ['Anne VALOMBRE', 'mère', 55, ''], ['Pierre MAZAUD', 'fils', 0, '']]);
        add(1866, [['Jean MAZAUD', 'chef', 34, 'cultivateur'], ['Marie LACOMBE', 'épouse', 28, ''], ['Anne VALOMBRE', 'mère', 60, ''], ['Pierre MAZAUD', 'fils', 5, ''], ['Anne MAZAUD', 'fille', 3, ''], ['Joseph DURAND', 'domestique', 16, 'valet']]);
        add(1872, [['Jean MAZAUD', 'chef', 40, 'cultivateur'], ['Marie LACOMBE', 'épouse', 34, ''], ['Pierre MAZAUD', 'fils', 11, ''], ['Anne MAZAUD', 'fille', 9, ''], ['Louise MAZAUD', 'fille', 4, '']]);
        return {o: {title: i18n('Sous le même toit, recensement après recensement (exemple inventé)')}, rows}; };
    async function houseFrom(spec, key) {
        const D = await base(), root = rootOf(D), r = await apiGet('households'), all = r?.rows || [];
        let houses = [...new Set(all.map(x => x.house))];
        if (key === 'tree') { const ids = new Set([...sosaOf(D, root, 4).values()].map(p => p.id)); houses = houses.filter(h => all.some(x => x.house === h && x.pid && ids.has(x.pid))); }
        const keep = new Set(houses.slice(0, 16)), rows = all.filter(x => keep.has(x.house)).map(x => ({house: x.place || i18n('Foyer {n}', {n: x.house}), year: String(x.year), name: x.name, role: x.role, age: Number.isFinite(x.age) ? String(x.age) : '', occupation: x.occ}));
        if (!rows.length) throw new Error(i18n(key === 'tree' ? 'Aucun recensement de ta base où figurent la personne de départ ou ses ancêtres.' : 'Aucun recensement dans ta base (onglet Recensements).'));
        return {...spec, rows, o: {...(spec.o || {}), year: '', title: i18n('Sous le même toit, recensement après recensement')}};
    }

    /* ═════════ 🌾 Terres de la famille ═════════ */
    const REGION_IDS = () => (AF()?.regions?.() || []).map(r => [r.id, r.label]);
    /** une surface écrite (« 2 arpents et demi », « 30 ares », « 1,5 ha ») → m² (mesures de la région choisie) ; NaN sinon */
    function areaM2(text, region = 'paris') {
        const F = AF(); if (!F?.readMeasure) return NaN; const t = str(text, 200); if (!t) return NaN;
        const hits = MT()?.scan ? MT().scan(t).filter(h => h.type === 'measure').map(h => h.norm) : [t];
        let s = 0; for (const h of hits.length ? hits : [t]) { const m = F.readMeasure(h, region || 'paris'); if (m?.ok && m.kind === 'surf' && Number.isFinite(m.base)) s += m.base; }
        return s > 0 ? s : NaN;
    }
    const haText = m2 => (m2 >= 10000 ? i18n('{v} ha', {v: fmt(m2 / 10000, m2 >= 1e5 ? 1 : 2)}) : m2 >= 100 ? i18n('{v} ares', {v: fmt(m2 / 100, 1)}) : `${fmt(m2, 0)} m²`);
    function lands(spec, W, fs) {
        const o = spec.o || {}, reg = str(o.region, 20) || 'paris';
        const all = rowsOf(spec, 'rows', 300).map((r, i) => { const own = num(r.m2), m2 = Number.isFinite(own) && own > 0 ? own : areaM2(r.area, str(r.region, 20) || reg); return {i, who: str(r.who, 60), y: yOf(r.year), what: str(r.what, 60), area: str(r.area, 60), m2}; }).filter(x => x.who || x.area || x.what);
        const list = all.filter(x => Number.isFinite(x.m2) && x.m2 > 0).sort((a, b) => b.m2 - a.m2);
        if (!list.length) return empty(W, fs, AF()?.readMeasure ? 'Ajoute des terres : qui, l’année, la surface écrite comme dans l’acte (3 arpents, 2 journaux, 1,5 ha) ou en m².' : 'Les mesures anciennes de l’app ne sont pas chargées : écris la surface en m².');
        const tot = list.reduce((s, x) => s + x.m2, 0), maxS = Math.sqrt(list[0].m2), cap = clamp(W * .28, 70, 220), k = cap / maxS, gap = fs * .7, c = color(o.color, '#7a9a3a');
        // un rangement en lignes (du plus grand au plus petit)
        let x = 0, y = 0, rowH = 0, svg = '';
        list.forEach((p, j) => { const s = Math.max(6, Math.sqrt(p.m2) * k), lab = fs * 2.3; if (x + s > W && x > 0) { x = 0; y += rowH + gap; rowH = 0; }
            const col = o.colorBy === 'who' ? pick(spec, [...new Set(list.map(q => q.who))].indexOf(p.who), '') : mix(c, '#ffffff', (j % 3) * .12);
            svg += `<g data-l17t-plot="${p.i}">${tip(`${p.who}${Number.isFinite(p.y) ? ' (' + p.y + ')' : ''} — ${p.what ? p.what + ' : ' : ''}${p.area || ''} = ${haText(p.m2)}`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(s)}" height="${r1(s)}" fill="${col}" stroke="${INK}" stroke-width="1.2"/>`;
            for (let q = 1; q < 4 && s > 40; q++) svg += `<line x1="${r1(x + 3)}" y1="${r1(y + s * q / 4)}" x2="${r1(x + s - 3)}" y2="${r1(y + s * q / 4)}" stroke="${INK}" stroke-opacity=".15"/>`;
            const tw = Math.max(s, fs * 6);
            svg += T(x + 2, y + s + fs * .7, cut(haText(p.m2), tw, fs * .74), {anchor: 'start', size: fs * .74, weight: 800}) + T(x + 2, y + s + fs * 1.55, cut([p.who, Number.isFinite(p.y) ? p.y : ''].filter(Boolean).join(', '), tw, fs * .62), {anchor: 'start', size: fs * .62, fill: MUTED}) + '</g>';
            x += tw + gap; rowH = Math.max(rowH, s + lab); });
        const H = y + rowH + fs * .4, bad = all.length - list.length, rl = (AF()?.regions?.() || []).find(r => r.id === reg);
        const sum = i18n('Au total : {t} en {n} parcelles.', {t: haText(tot), n: list.length}) + (bad ? ' ' + i18n('{n} lignes sans surface lisible.', {n: bad}) : '');
        const note = i18n('Mesures anciennes converties avec le 🪙 Convertisseur d’autrefois de l’app ({r}) : elles variaient d’un pays à l’autre, c’est une estimation.', {r: rl ? i18n(rl.label) : reg});
        svg += T(0, H + fs * .5, sum, {anchor: 'start', size: fs * .82, weight: 700}) + lines(W / 2, H + fs * 1.9, wrap(note, W * .96, fs * .66, 2), fs * .66, {fill: MUTED, italic: true});
        return {h: H + fs * 3.1, svg, legend: [], desc: i18n('Terres de la famille : {n} parcelles, {t}.', {n: list.length, t: haText(tot)})};
    }
    const sampleLands = () => ({o: {title: i18n('Les terres de la famille (exemple inventé)'), region: 'paris'}, rows: [
        ['Antoine MAZAUD', 1789, 'achat d’un pré', '2 arpents'], ['Antoine MAZAUD', 1801, 'vigne au Puy', '30 ares'], ['Jean MAZAUD', 1835, 'partage : la grande terre', '4 arpents'], ['Jean MAZAUD', 1846, 'champ des Combes', '1,2 ha'],
        ['Pierre LACOMBE', 1812, 'dot : un jardin', '6 ares'], ['Pierre LACOMBE', 1830, 'bois de la Font', '3 arpents'], ['Louise DURAND', 1868, 'achat d’une châtaigneraie', '85 ares'], ['Louis VALOMBRE', 1880, 'pâture', '', '5400']]
        .map(([who, year, what, area, m2]) => ({who, year: String(year), what: i18n(what), area, region: '', m2: m2 || ''}))});
    async function landsFrom(spec) {
        const r = await apiGet('deeds'), reg = str(spec.o?.region, 20) || 'paris', rows = [];
        (r?.rows || []).forEach(x => { const hits = MT()?.scan ? MT().scan(x.text).filter(h => h.type === 'measure') : [];
            // les écritures modernes que le repéreur de l'app laisse passer (« 1,5 ha », « 800 m² »)
            for (const m of String(x.text || '').matchAll(/(\d+(?:[.,]\d+)?)\s*(ha|m2|m²|ca)\b/giu)) if (!hits.some(h => h.raw.includes(m[0]))) hits.push({raw: m[0], norm: m[0]});
            hits.forEach(h => { if (Number.isFinite(areaM2(h.norm, reg))) rows.push({who: x.who, year: x.year ? String(x.year) : '', what: [x.what, x.place].filter(Boolean).join(', '), area: h.raw, region: '', m2: ''}); }); });
        (r?.parcels || []).forEach(x => rows.push({who: x.who, year: x.year ? String(x.year) : '', what: [i18n('cadastre'), x.what, x.place].filter(Boolean).join(' '), area: '', region: '', m2: String(x.m2)}));
        if (!rows.length) throw new Error(i18n('Aucune surface trouvée dans tes actes (écris par exemple « 3 arpents » dans la description d’une vente ou d’un partage).'));
        return {...spec, rows: rows.slice(0, 300), o: {...(spec.o || {}), title: i18n('Les terres de la famille, d’après les actes')}};
    }

    /* ═════════ 💍 Dots comparées ═════════ */
    /** une somme écrite (« 1 200 livres », « trois cents francs ») et son année → {euros, nativeText, days, approx} ; null sinon */
    function dowryValue(text, year) {
        const F = AF(), y = yOf(year); if (!F?.readSum || !Number.isFinite(y)) return null; const t = str(text, 200); if (!t) return null;
        const hits = MT()?.scan ? MT().scan(t).filter(h => h.type === 'money').map(h => h.norm) : [];
        let best = null;
        for (const h of hits.length ? hits : [t]) { const s = F.readSum(h); if (!s?.ok) continue; const w = F.worth(s, y, {wageSols: A()?.journalierWageSols}); if (w && Number.isFinite(w.euros) && w.euros > 0 && (!best || w.euros > best.euros)) best = w; }
        return best ? {euros: best.euros, nativeText: best.nativeText, days: Number.isFinite(best.days) ? best.days : NaN, source: best.source} : null;
    }
    function dowries(spec, W, fs) {
        const o = spec.o || {}, all = rowsOf(spec, 'rows', 200).map((r, i) => ({i, who: str(r.who, 70), y: yOf(r.year), amount: str(r.amount, 80), note: str(r.note, 80)})).filter(x => x.who || x.amount);
        const list = all.map(x => ({...x, v: dowryValue(x.amount, x.y)})).filter(x => x.v);
        if (o.sort !== 'year') list.sort((a, b) => b.v.euros - a.v.euros); else list.sort((a, b) => a.y - b.y);
        if (!list.length) return empty(W, fs, AF()?.readSum ? 'Ajoute les dots : qui, l’année du contrat, le montant écrit comme dans l’acte (1 200 livres, 3 000 francs).' : 'Le convertisseur d’argent de l’app n’est pas chargé.');
        const log = !!o.log, lab = clamp(Math.max(...list.map(x => textW(`${x.who} (${x.y})`, fs * .8))) + fs, W * .26, W * .48), Wp = W - lab - fs * 6.5, bh = clamp(fs * 2.1, 16, 36), maxE = Math.max(...list.map(x => x.v.euros)), minE = Math.min(...list.map(x => x.v.euros));
        const sx = e => (log ? (Math.log10(e) - Math.log10(minE / 2)) / Math.max(1e-9, Math.log10(maxE) - Math.log10(minE / 2)) : e / maxE) * Wp, c = color(o.color, '#b8860b');
        let svg = '';
        list.forEach((x, j) => { const y = j * (bh + fs * .45), w = Math.max(2, sx(x.v.euros)), e = Math.round(x.v.euros), et = e >= 1e6 ? i18n('{v} M€', {v: fmt(e / 1e6, 1)}) : `${fmt(e >= 1e4 ? Math.round(e / 100) * 100 : e, 0)} €`;
            svg += `<g data-l17t-dot="${x.i}">${tip(`${x.who} (${x.y}) : ${x.amount} = ${x.v.nativeText} ≈ ${et}${Number.isFinite(x.v.days) ? ' ; ' + i18n('{d} journées de journalier', {d: fmt(x.v.days, 0)}) : ''}${x.note ? ' — ' + x.note : ''}`)}`
                + T(lab - fs * .4, y + bh * .36, cut(`${x.who} (${x.y})`, lab - fs * .6, fs * .8), {anchor: 'end', size: fs * .8, weight: 700}) + T(lab - fs * .4, y + bh * .8, cut(x.v.nativeText, lab - fs * .6, fs * .64), {anchor: 'end', size: fs * .64, fill: MUTED})
                + `<rect x="${r1(lab)}" y="${r1(y)}" width="${r1(w)}" height="${r1(bh)}" fill="${o.colorEach ? pick(spec, j, '') : c}" stroke="${INK}" stroke-width=".8"/>`
                + T(lab + w + fs * .3, y + bh * .36, `≈ ${et}`, {anchor: 'start', size: fs * .76, weight: 700}) + (Number.isFinite(x.v.days) && o.days !== false ? T(lab + w + fs * .3, y + bh * .8, i18n('{d} j. de travail', {d: fmt(x.v.days, 0)}), {anchor: 'start', size: fs * .62, fill: MUTED}) : '') + '</g>'; });
        const H = list.length * (bh + fs * .45), bad = all.length - list.length;
        const note = [i18n('En euros d’aujourd’hui avec le 🪙 Convertisseur d’autrefois de l’app (indice de l’INSEE depuis 1901 ; avant, un ordre de grandeur à ± 50 %).'), o.days !== false ? i18n('Journées : le salaire d’un journalier de la même année.') : '', bad ? i18n('{n} lignes sans montant lisible ou sans année.', {n: bad}) : ''].filter(Boolean).join(' ');
        svg += lines(W / 2, H + fs * 1.3, wrap(note, W * .96, fs * .66, 3), fs * .66, {fill: MUTED, italic: true});
        return {h: H + fs * 3.4, svg, legend: [], desc: i18n('Dots comparées : {n} contrats.', {n: list.length})};
    }
    const sampleDowries = () => ({o: {title: i18n('Les dots de la famille, en euros d’aujourd’hui (exemple inventé)')}, rows: [
        ['Marie LACOMBE', 1760, '300 livres'], ['Anne VALOMBRE', 1788, '1 200 livres'], ['Jeanne DURAND', 1812, '800 francs'], ['Louise MAZAUD', 1845, '2 500 francs'], ['Catherine LACOMBE', 1879, '5 000 francs'], ['Marguerite VALOMBRE', 1921, '20 000 francs']]
        .map(([who, year, amount]) => ({who, year: String(year), amount, note: ''}))});
    async function dowriesFrom(spec) {
        const r = await apiGet('dowries'), rows = [];
        (r?.rows || []).forEach(x => { const hits = MT()?.scan ? MT().scan(x.text).filter(h => h.type === 'money') : []; if (!hits.length || !x.year) return;
            const best = hits.map(h => ({h, v: dowryValue(h.norm, x.year)})).filter(z => z.v).sort((a, b) => b.v.euros - a.v.euros)[0]; if (best) rows.push({who: x.who, year: String(x.year), amount: best.h.raw, note: ''}); });
        if (!rows.length) throw new Error(i18n('Aucun montant trouvé dans tes contrats de mariage (écris par exemple « dot de 1 200 livres » dans la description).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les dots de ma base, en euros d’aujourd’hui')}};
    }

    /* ═════════ ✨ Constellation des ancêtres ═════════ */
    function mstEdges(P) { // Prim : les traits d'une constellation (arbre couvrant le plus court)
        if (P.length < 2) return []; const inT = [0], out = [], rest = new Set(P.map((_, i) => i).slice(1));
        while (rest.size) { let best = null; inT.forEach(a => rest.forEach(b => { const d = Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]); if (!best || d < best[2]) best = [a, b, d]; })); out.push(best); inT.push(best[1]); rest.delete(best[1]); }
        return out;
    }
    function constellation(spec, W, fs) {
        const o = spec.o || {}, fam = new Map();
        rowsOf(spec, 'rows', 400).forEach((r, i) => { const name = str(r.name, 60), f = str(r.family, 40).toUpperCase() || (name.match(/\b([A-ZÀ-Ý][A-ZÀ-Ý' -]{1,})$/)?.[1] || '').trim(); if (!name) return; const k = f || i18n('Sans nom'); if (!fam.has(k)) fam.set(k, []); fam.get(k).push({name, i, born: yOf(r.born), mag: clamp(n0(r.bright, 3), 1, 5)}); });
        if (!fam.size) return empty(W, fs, 'Ajoute des ancêtres : le nom, la famille (le nom de famille) et l’année de naissance.');
        const H = clamp(num(o.height) || W * .75, 260, 2000), sky = color(o.sky, '#0b1733'), starC = color(o.star, '#fff3c4'), lineC = color(o.lineColor, '#8fb3ff'), r = rnd('ciel' + fam.size);
        let svg = `<rect x="0" y="0" width="${r1(W)}" height="${r1(H)}" fill="${sky}"/>`;
        for (let k = 0; k < Math.round(W * H / 2600); k++) svg += `<circle cx="${r1(r() * W)}" cy="${r1(r() * H)}" r="${r1(.3 + r() * .9)}" fill="#ffffff" fill-opacity="${r1(.2 + r() * .6)}"/>`;
        const groups = [...fam.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 24), n = groups.length, cols = Math.max(1, Math.round(Math.sqrt(n * W / H))), rows = Math.ceil(n / cols), cw = W / cols, ch = H / rows;
        const showNames = o.names === 'all' || (o.names !== 'none' && groups.reduce((s, g) => s + g[1].length, 0) <= 60);
        // 🎬 les étoiles s'allument dans l'ordre des naissances (o.avance ; sans année : à la fin), un trait suit ses deux étoiles
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null, ord = new Map(); if (av !== null) { const all = groups.flatMap(g => g[1].slice(0, 40)), key = s => (Number.isFinite(s.born) ? s.born : Infinity); all.sort((a, b) => (key(a) === key(b) ? a.i - b.i : key(a) - key(b))).forEach((s, i) => ord.set(s, i)); const lit = all[clamp(Math.ceil(av * all.length) - 1, 0, all.length - 1)]; AX.say(Number.isFinite(lit.born) ? String(lit.born) : i18n('sans date')); }
        const ks = s => (av === null ? 1 : AX.prog(av, ord.get(s), ord.size + 2, 2));
        const sparkle = (x, y, s) => `M${r1(x)},${r1(y - s)} Q${r1(x)},${r1(y)} ${r1(x + s)},${r1(y)} Q${r1(x)},${r1(y)} ${r1(x)},${r1(y + s)} Q${r1(x)},${r1(y)} ${r1(x - s)},${r1(y)} Q${r1(x)},${r1(y)} ${r1(x)},${r1(y - s)}Z`;
        groups.forEach(([f, stars], gi) => { const col = gi % cols, row = Math.floor(gi / cols), cx = (col + .5) * cw + (r() - .5) * cw * .15, cy = (row + .5) * ch + (r() - .5) * ch * .12, rad = Math.min(cw, ch) * .36;
            const P = stars.slice(0, 40).map((s, k) => { const a = k * 2.399 + r() * .8, d = rad * Math.sqrt((k + .6) / Math.max(1, Math.min(40, stars.length))) * (.75 + r() * .3); return [clamp(cx + Math.cos(a) * d, 8, W - 8), clamp(cy + Math.sin(a) * d, 8, H - 8)]; });
            svg += `<g data-l17t-const="${gi}">${tip(`${f} : ${stars.length}`)}`;
            mstEdges(P).forEach(([a, b]) => { const kl = av === null ? 1 : AX.prog(av, Math.max(ord.get(stars[a]), ord.get(stars[b])) + 2, ord.size + 2, 2); if (kl <= 0) return; svg += `<line${kl < 1 ? AX.dash(kl) : ''} x1="${r1(P[a][0])}" y1="${r1(P[a][1])}" x2="${r1(P[b][0])}" y2="${r1(P[b][1])}" stroke="${lineC}" stroke-opacity=".55" stroke-width="1"/>`; });
            P.forEach(([x, y], k) => { const s = stars[k], sz = clamp(fs * (.25 + s.mag * .13), 2, 12), at0 = svg.length; if (ks(s) <= 0) return;
                svg += `<g>${tip(`${s.name}${Number.isFinite(s.born) ? ' (' + s.born + ')' : ''}`)}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(sz * 1.6)}" fill="${starC}" fill-opacity=".12"/><path d="${sparkle(x, y, sz)}" fill="${starC}"/></g>`;
                if (showNames) svg += T(x, y + sz + fs * .55, cut(s.name, cw * .45, fs * .55), {size: fs * .55, fill: '#c9d6f2'}); if (av !== null) svg = svg.slice(0, at0) + AX.pop(ks(s), x, y, svg.slice(at0)); });
            const top = Math.min(...P.map(p => p[1])), kn = av === null ? 1 : Math.max(...stars.slice(0, 40).map(ks));
            if (kn > 0) svg += T(cx, Math.max(fs * .8, top - fs * .9), cut(f, cw * .9, fs * .9), {size: fs * .9, weight: 700, fill: '#e8eefc', italic: true, extra: ' letter-spacing="2"' + (kn < 1 ? ` opacity="${r1(kn)}"` : '')}); svg += '</g>'; });
        if (o.banner) svg += T(W / 2, H - fs * 1.1, cut(str(o.banner, 80), W * .9, fs * 1.1), {size: fs * 1.1, weight: 800, fill: starC, extra: ' letter-spacing="3"'});
        return {h: H, svg, legend: [], desc: i18n('Constellation des ancêtres : {n} familles, {m} étoiles.', {n: groups.length, m: groups.reduce((s, g) => s + g[1].length, 0)})};
    }
    const sampleConst = () => { const rows = []; let k = 0; [['MAZAUD', 12], ['LACOMBE', 9], ['DURAND', 7], ['VALOMBRE', 5]].forEach(([f, n]) => { for (let i = 0; i < n; i++, k++) rows.push({name: `${FIRST[i % 2 ? 'f' : 'm'][(k * 3) % 8]} ${f}`, family: f, born: String(1680 + ((k * 37) % 260)), bright: String(1 + (k * 7) % 5)}); });
        return {o: {title: i18n('Le ciel de mes ancêtres'), banner: i18n('Famille MAZAUD'), names: 'none'}, rows}; };
    async function constFrom(spec) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 8), rows = [];
        S.forEach((p, s) => { const liv = D.isLiving(p), g = Math.floor(Math.log2(s)); rows.push({name: D.nameOf(p), family: liv ? i18n('Personne vivante') : String(p.l || '').toUpperCase(), born: liv || !Number.isFinite(p.by) ? '' : String(p.by), bright: String(clamp(5 - Math.floor(g / 2), 1, 5))}); });
        if (rows.length < 2) throw new Error(i18n('Il faut au moins les parents de la personne de départ.'));
        return {...spec, rows, o: {...(spec.o || {}), banner: i18n('Famille {name}', {name: String(root.l || '').toUpperCase()}), title: i18n('Le ciel de mes ancêtres')}};
    }

    /* ═════════ 🌡 La météo de chaque naissance ═════════ */
    function birthweather(spec, W, fs) {
        const o = spec.o || {}, F = o.unit === 'f', cv = t => (F ? t * 9 / 5 + 32 : t), u = F ? '°F' : '°C';
        let list = rowsOf(spec, 'rows', 120).map((r, i) => ({i, name: str(r.name, 60), date: str(r.date, 30), place: str(r.place, 50), tn: num(r.tmin), tx: num(r.tmax), rr: num(r.rain)})).filter(x => x.name && (Number.isFinite(x.tx) || Number.isFinite(x.tn)));
        if (!list.length) return empty(W, fs, 'Ajoute les naissances : le nom, la date, la température la plus basse et la plus haute du jour (°C), la pluie (mm).');
        if (o.sort === 'warm') list = list.sort((a, b) => (Number.isFinite(b.tx) ? b.tx : b.tn) - (Number.isFinite(a.tx) ? a.tx : a.tn)); else if (o.sort === 'date') list = list.sort((a, b) => a.date.localeCompare(b.date));
        const lo = Math.min(-15, ...list.map(x => (Number.isFinite(x.tn) ? x.tn : x.tx) - 3)), hi = Math.max(40, ...list.map(x => (Number.isFinite(x.tx) ? x.tx : x.tn) + 3));
        const tw = clamp(W / Math.min(list.length, 10), fs * 3.6, fs * 7), cols = clamp(Math.floor(W / tw), 1, list.length), th = clamp(fs * 10, 110, 220), tube = clamp(tw * .18, 6, 14), bulb = tube * 1.1, cellH = th + bulb * 2 + fs * 4.4;
        let svg = '';
        list.forEach((x, k) => { const cx = (k % cols + .5) * (W / cols), top = Math.floor(k / cols) * cellH + fs * .4, Y = t => top + th - (clamp(t, lo, hi) - lo) / (hi - lo) * th, t1 = Number.isFinite(x.tx) ? x.tx : x.tn;
            const hot = t1 >= 25 ? '#d7301f' : t1 >= 15 ? '#f28e2b' : t1 >= 5 ? '#e8b200' : t1 >= 0 ? '#4e9fd6' : '#2b5fa6';
            svg += `<g data-l17t-thermo="${x.i}">${tip(`${x.name} — ${x.date}${x.place ? ', ' + x.place : ''} : ${Number.isFinite(x.tn) ? fmt(cv(x.tn), 0) + ' / ' : ''}${Number.isFinite(x.tx) ? fmt(cv(x.tx), 0) : ''} ${u}${Number.isFinite(x.rr) ? ` · ${fmt(x.rr, 1)} mm` : ''}`)}`
                + `<rect x="${r1(cx - tube / 2)}" y="${r1(top)}" width="${r1(tube)}" height="${r1(th)}" rx="${r1(tube / 2)}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/>`
                + `<rect x="${r1(cx - tube / 2 + 2)}" y="${r1(Y(t1))}" width="${r1(tube - 4)}" height="${r1(top + th - Y(t1) + bulb * .5)}" fill="${hot}"/>`
                + `<circle cx="${r1(cx)}" cy="${r1(top + th + bulb * .6)}" r="${r1(bulb)}" fill="${hot}" stroke="${INK}" stroke-width="1.2"/>`;
            [0, 20].forEach(t => { if (t > lo && t < hi) svg += `<line x1="${r1(cx + tube / 2)}" y1="${r1(Y(t))}" x2="${r1(cx + tube / 2 + 4)}" y2="${r1(Y(t))}" stroke="${INK}"/>` + T(cx + tube / 2 + 6, Y(t), `${fmt(cv(t), 0)}°`, {anchor: 'start', size: fs * .55, fill: MUTED}); });
            if (Number.isFinite(x.tn) && Number.isFinite(x.tx)) svg += `<line x1="${r1(cx - tube / 2 - 5)}" y1="${r1(Y(x.tn))}" x2="${r1(cx + tube / 2)}" y2="${r1(Y(x.tn))}" stroke="#2b5fa6" stroke-width="2"/>` + T(cx - tube / 2 - 7, Y(x.tn), fmt(cv(x.tn), 0), {anchor: 'end', size: fs * .62, fill: '#2b5fa6', weight: 700});
            svg += T(cx - tube / 2 - 7, Y(t1), `${fmt(cv(t1), 0)}${u.slice(0, 1)}`, {anchor: 'end', size: fs * .72, weight: 800, fill: hot});
            const ly = top + th + bulb * 2 + fs * .6, cwid = W / cols - 6, nl = wrap(x.name, cwid, fs * .7, 2), dy = (nl.length - 1) * fs * .8;
            svg += lines(cx, ly + fs * .3 + dy / 2, nl, fs * .7, {weight: 700}) + T(cx, ly + fs * 1.4 + dy, cut(x.date, cwid, fs * .62), {size: fs * .62, fill: MUTED})
                + T(cx, ly + fs * 2.25 + dy, Number.isFinite(x.rr) && x.rr >= .5 ? `💧 ${fmt(x.rr, 1)} mm` : t1 <= 0 ? i18n('❄ gel') : t1 >= 28 ? i18n('☀ chaleur') : '', {size: fs * .62, fill: MUTED}) + '</g>'; });
        const H = Math.ceil(list.length / cols) * cellH, note = i18n('Températures du jour de la naissance (la plus basse en bleu, la plus haute en couleur).');
        svg += lines(W / 2, H + fs * .9, wrap(note, W * .96, fs * .66, 2), fs * .66, {fill: MUTED, italic: true});
        return {h: H + fs * 2.3, svg, legend: [], desc: i18n('La météo de {n} naissances.', {n: list.length})};
    }
    const sampleWeather = () => ({o: {title: i18n('Le temps qu’il faisait le jour de leur naissance (exemple inventé)'), source: i18n('Températures inventées pour l’exemple.')}, rows: [
        ['Paul MAZAUD', '1958-01-14', 'Aurillac', -6, 1, 0], ['Jean MAZAUD', '1925-07-02', 'Murat', 14, 29, 0], ['Marie LACOMBE', '1928-03-20', 'Saint-Flour', 2, 11, 6.5], ['Pierre MAZAUD', '1897-10-08', 'Murat', 7, 15, 2], ['Anne DURAND', '1899-12-24', 'Dienne', -9, -2, 0], ['Louis VALOMBRE', '1902-05-17', 'Allanche', 8, 21, 0]]
        .map(([name, date, place, tmin, tmax, rain]) => ({name, date, place, tmin: String(tmin), tmax: String(tmax), rain: String(rain)}))});
    async function weatherFrom(spec) {
        const D = await base(), root = rootOf(D), r = await apiGet('weather', {root: String(root.id), gens: '5'});
        if (r && r.installed === false) throw new Error(i18n('La météo d’autrefois n’est pas installée sur cet ordinateur : ajoute un pack dans Réglages → 🌦 Météo d’autrefois (rien n’est cherché sur Internet).'));
        const rows = (r?.rows || []).map(x => ({name: x.name, date: x.date, place: x.place, tmin: x.tmin ?? '', tmax: x.tmax ?? '', rain: x.rain ?? ''}));
        if (!rows.length) throw new Error(i18n('Aucune naissance d’ancêtre datée au jour près, dans un lieu situé et couvert par la météo installée.'));
        return {...spec, rows, o: {...(spec.o || {}), source: i18n('Météo d’autrefois : stations et réanalyses installées sur l’ordinateur.'), title: i18n('Le temps qu’il faisait le jour de leur naissance')}};
    }

    /* ═════════ 🪵 Cernes d'une vie ═════════ */
    function treerings(spec, W, fs) {
        const o = spec.o || {}, b = yOf(o.birth), ev = rowsOf(spec, 'rows', 500).map(r => ({y: yOf(r.date), label: str(r.label, 70), w: Number.isFinite(num(r.weight)) ? clamp(num(r.weight), 0, 10) : 1})).filter(e => Number.isFinite(e.y) && e.label);
        if (!Number.isFinite(b)) return empty(W, fs, 'Donne l’année de naissance (réglages) et les moments de la vie : une année et ce qui s’est passé.');
        const d0 = yOf(o.death), d = Number.isFinite(d0) && d0 >= b ? d0 : Math.max(b + 1, ...ev.map(e => e.y + 1)), N = clamp(d - b, 1, 120);
        const per = new Array(N + 1).fill(0), labs = []; ev.forEach(e => { const k = e.y - b; if (k >= 0 && k <= N) { per[k] += e.w; labs.push({...e, k}); } });
        const S = Math.min(W, 640), cx = W / 2, side = W - S > fs * 20, Rr = S / 2 - fs * (side ? 1 : 1.2), thick = per.map(v => 1 + v * clamp(n0(o.boost, 2), 0, 6)), tot = thick.reduce((a, c) => a + c, 0), k0 = (Rr - fs * .4) / tot;
        const wood = color(o.ringColor, '#d9b27c'), evc = color(o.eventColor, '#8b3a1a'), rn = rnd('cernes' + b);
        const noise = Array.from({length: 5}, () => [rn() * 6.28, .004 + rn() * .008]);
        const ring = (rad) => { let p = ''; for (let a = 0; a <= 64; a++) { const t = a / 64 * Math.PI * 2, f = 1 + noise.reduce((s, [ph, am], j) => s + am * Math.sin(t * (j + 2) + ph), 0); p += `${a ? 'L' : 'M'}${r1(cx + Math.cos(t) * rad * f)},${r1(S / 2 + Math.sin(t) * rad * f)}`; } return p + 'Z'; };
        // 🎬 l'année lue (o.__an) : l'arbre grossit, un anneau par année ; chaque cerne est tout de suite à sa taille
        const AX = ext.animeConstruit, Y1 = AX?.an(o) ?? null, K1 = Y1 === null ? N : clamp(Y1 - b, 0, N), kEnd = Math.ceil(K1 - 1e-6), seen = e => Y1 === null || e.k <= K1 + 1e-6;
        const grown = Y1 === null ? 0 : thick.slice(kEnd + 1).reduce((a, c) => a + c, 0) * k0 + (1 - (kEnd ? K1 - (kEnd - 1) : 1)) * thick[kEnd] * k0;
        if (Y1 !== null) AX.say(`${Math.floor(Y1 + 1e-6)} · ${i18n('{n} ans', {n: Math.floor(K1 + 1e-6)})}`);
        let svg = `<path d="${ring(Rr + fs * .35 - grown)}" fill="#6b4424" stroke="${INK}" stroke-width="1.4"/>`, rad = Rr;
        for (let k = N; k >= 0; k--) { if (k > kEnd) { rad -= thick[k] * k0; continue; } if (Y1 !== null && k === kEnd) { svg += `<path d="${ring(Rr - grown)}" fill="${per[k] ? mix(evc, wood, .45) : mix(wood, '#ffffff', (k % 2) * .18)}" stroke="${per[k] ? evc : mix(wood, INK, .35)}" stroke-width="${per[k] ? 1.4 : .5}"/>`; rad -= thick[k] * k0; continue; } svg += `<path d="${ring(rad)}" fill="${per[k] ? mix(evc, wood, .45) : mix(wood, '#ffffff', (k % 2) * .18)}" stroke="${per[k] ? evc : mix(wood, INK, .35)}" stroke-width="${per[k] ? 1.4 : .5}"/>`; rad -= thick[k] * k0; }
        svg += `<circle cx="${r1(cx)}" cy="${r1(S / 2)}" r="${r1(Math.max(2, fs * .25))}" fill="${evc}"/>`;
        // les moments : un trait depuis leur cerne, le texte en dessous
        const radAt = k => { let rr = fs * .3; for (let j = 0; j <= k; j++) rr += thick[j] * k0; return rr; };
        const shown = labs.sort((a, c) => a.k - c.k).slice(0, clamp(Math.round(n0(o.maxLabels, 14)), 0, 40));
        if (Y1 !== null) svg += AX.cap(fs * .3, fs * 1.2, i18n('{n} ans', {n: Math.floor(K1 + 1e-6)}), fs * 1.6, {anchor: 'start', fill: INK});
        shown.forEach((e, j) => { if (!seen(e)) return; const t = -Math.PI / 2 + (j + .5) / Math.max(1, shown.length) * Math.PI * 2, rr = radAt(e.k) - thick[e.k] * k0 / 2, px = cx + Math.cos(t) * rr, py = S / 2 + Math.sin(t) * rr;
            svg += `<circle cx="${r1(px)}" cy="${r1(py)}" r="${r1(fs * .38)}" fill="#ffffff" stroke="${INK}"/>` + T(px, py, String(j + 1), {size: fs * .48, weight: 800}); });
        let y = S + fs * .4; const colW = side ? 0 : W;
        const list = shown.map((e, j) => `${j + 1}. ${e.y} (${e.k} ${i18n('ans')}) : ${e.label}`);
        const cols = W >= fs * 36 ? 2 : 1, lw = W / cols;
        list.forEach((t, j) => { if (!seen(shown[j])) return; svg += T((j % cols) * lw, y + Math.floor(j / cols) * fs * 1.15, cut(t, lw - fs * .5, fs * .72), {anchor: 'start', size: fs * .72, ...(Y1 !== null && Y1 - shown[j].y < 2 ? {weight: 800, fill: evc} : {})}); });
        y += Math.ceil(list.length / cols) * fs * 1.15 + (colW ? 0 : 0);
        const who = str(o.who, 60), sum = i18n('{w}{n} cernes, un par année ; les années chargées d’événements sont plus épaisses et plus foncées.', {w: who ? who + ' : ' : '', n: N});
        svg += T(0, y + fs * .5, cut(sum, W, fs * .72), {anchor: 'start', size: fs * .72, fill: MUTED, italic: true});
        return {h: y + fs * 1.3, svg, legend: [], desc: i18n('Cernes d’une vie : {n} années, {m} moments.', {n: N, m: ev.length})};
    }
    /** 🎬 de la naissance au dernier anneau */
    const ringsTime = {continu: true, at: (s, y) => ({...s, o: {...(s.o || {}), __an: y, __year: y}}), range: spec => { const o = spec.o || {}, b = yOf(o.birth); if (!Number.isFinite(b)) return []; const d0 = yOf(o.death), ys = rowsOf(spec, 'rows', 500).filter(r => str(r.label, 70)).map(r => yOf(r.date)).filter(Number.isFinite), d = Number.isFinite(d0) && d0 >= b ? d0 : Math.max(b + 1, ...ys.map(y => y + 1)); return [b, b + clamp(d - b, 1, 120)]; }};
    const sampleRings = () => ({o: {title: i18n('Les cernes de la vie de Jean MAZAUD (exemple inventé)'), who: 'Jean MAZAUD', birth: 1832, death: 1901}, rows: [
        [1839, 'école du village', 1], [1846, 'berger à l’estive', 1], [1852, 'conscrit, part au régiment', 2], [1859, 'retour au pays', 1], [1860, 'mariage avec Marie LACOMBE', 3], [1861, 'naissance de Pierre', 2], [1863, 'naissance d’Anne', 2],
        [1866, 'achat d’un pré', 1], [1868, 'naissance de Louise', 2], [1870, 'hiver très dur, perte du troupeau', 2], [1881, 'propriétaire de sa ferme', 2], [1889, 'décès de Marie', 3], [1894, 'mariage de Pierre', 1], [1901, 'décès', 1]]
        .map(([date, label, weight]) => ({date: String(date), label: i18n(label), weight: String(weight)}))});
    async function ringsFrom(spec, key) {
        const D = await base(), root = rootOf(D), p = key === 'root' ? root : D.byId.get(root[key]);
        if (!p) throw new Error(i18n('Cette personne n’est pas dans ta base.')); if (D.isLiving(p)) throw livingErr();
        if (!Number.isFinite(p.by)) throw new Error(i18n('Il faut l’année de naissance de cette personne.'));
        const rows = lifeEvents(D, p).filter(e => e.y >= p.by).map(e => ({date: String(e.y), label: e.what, weight: /mariage|naissance de/.test(e.what) ? '2' : '1'}));
        return {...spec, rows, o: {...(spec.o || {}), who: D.nameOf(p), birth: p.by, death: Number.isFinite(p.dy) ? p.dy : '', title: i18n('Les cernes de la vie de {name}', {name: D.nameOf(p)})}};
    }

    /* ═════════ ⇶ Vies alignées par âge ═════════ */
    function agealign(spec, W, fs) {
        const o = spec.o || {}, maxA = clamp(Math.round(n0(o.maxAge, 100)), 30, 120);
        const all = rowsOf(spec, 'lives', 40).map((r, i) => ({i, who: str(r.who, 60), b: yOf(r.born), d: yOf(r.died), c: color(r.color, '')})).filter(l => l.who && Number.isFinite(l.b)), lives = all.slice(0, 6);
        if (!lives.length) return empty(W, fs, 'Ajoute 2 à 6 vies : le nom, l’année de naissance (et de décès), puis leurs moments.');
        const ev = rowsOf(spec, 'rows', 1500).map(r => ({who: str(r.who, 60), y: yOf(r.date), label: str(r.label, 60)})).filter(e => e.who && Number.isFinite(e.y) && e.label);
        const lab = W >= fs * 30 ? clamp(Math.max(...lives.map(l => textW(l.who, fs * .8))) + fs, fs * 6, W * .26) : 0, L = lab + fs * .4, Wp = W - L - fs * .8, x = a => L + clamp(a, 0, maxA) / maxA * Wp, lh = clamp(fs * (lab ? 3.6 : 4.6), 40, 80);
        let svg = '';
        for (let a = 0; a <= maxA; a += 10) svg += `<line x1="${r1(x(a))}" y1="0" x2="${r1(x(a))}" y2="${r1(lives.length * lh)}" stroke="${LINE}" stroke-width="${a % 50 ? .4 : .9}"/>` + T(x(a), lives.length * lh + fs * .7, String(a), {size: fs * .7, fill: MUTED});
        lives.forEach((l, k) => { const c = l.c || pick(spec, k, ''), y = k * lh + lh * (lab ? .5 : .62), dead = Number.isFinite(l.d) && l.d >= l.b, end = dead ? l.d - l.b : Math.min(maxA, NOWY - l.b);
            if (lab) svg += T(lab, y, cut(l.who, lab - fs * .3, fs * .8), {anchor: 'end', size: fs * .8, weight: 700, fill: c}) + T(lab, y + fs * .85, `${l.b}${dead ? '–' + l.d : ''}`, {anchor: 'end', size: fs * .62, fill: MUTED});
            else svg += T(L, y - lh * .36, cut(`${l.who} (${l.b}${dead ? '–' + l.d : ''})`, W - L, fs * .76), {anchor: 'start', size: fs * .76, weight: 700, fill: c});
            svg += `<g data-l17t-life="${l.i}">${tip(`${l.who} : ${l.b}${dead ? '–' + l.d + ' (' + (l.d - l.b) + ' ' + i18n('ans') + ')' : ''}`)}<line x1="${r1(x(0))}" y1="${r1(y)}" x2="${r1(x(end))}" y2="${r1(y)}" stroke="${c}" stroke-width="${r1(clamp(fs * .55, 4, 10))}" stroke-linecap="butt"${dead ? '' : ' stroke-dasharray="6 4"'}/>`
                + (dead ? `<line x1="${r1(x(end))}" y1="${r1(y - fs * .5)}" x2="${r1(x(end))}" y2="${r1(y + fs * .5)}" stroke="${INK}" stroke-width="2"/>` : '') + '</g>';
            let lastUp = -1e9, lastDn = -1e9;
            ev.filter(e => e.who === l.who).sort((a, b) => a.y - b.y).forEach((e, j) => { const age = e.y - l.b; if (age < 0 || age > maxA) return; const px = x(age), up = j % 2 === 0, tw = textW(e.label, fs * .62);
                svg += `<g>${tip(`${l.who} — ${e.y} (${age} ${i18n('ans')}) : ${e.label}`)}<circle cx="${r1(px)}" cy="${r1(y)}" r="${r1(clamp(fs * .3, 2.5, 6))}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/></g>`;
                const free = up ? px - lastUp : px - lastDn; if (free > Math.min(tw, fs * 7) + 4 && lh > fs * 2.6) { const t = cut(e.label, fs * 7, fs * .62); svg += T(px, y + (up ? -1 : 1) * fs * .95, t, {size: fs * .62, fill: INK}); if (up) lastUp = px + textW(t, fs * .62) / 2; else lastDn = px + textW(t, fs * .62) / 2; } }); });
        const H = lives.length * lh + fs * 1.4, more = all.length > 6 ? ' ' + i18n('(seulement les 6 premières vies sur {n})', {n: all.length}) : '';
        svg += T(L + Wp / 2, H, i18n('âge (ans)') + more, {size: fs * .7, fill: MUTED});
        return {h: H + fs * .8, svg, legend: [], desc: i18n('Vies alignées par âge : {n} vies.', {n: lives.length})};
    }
    const sampleAlign = () => ({o: {title: i18n('Quatre vies, âge contre âge (exemple inventé)'), maxAge: 100},
        lives: [['Antoine MAZAUD', 1798, 1866], ['Jean MAZAUD', 1832, 1901], ['Pierre MAZAUD', 1861, 1934], ['Paul MAZAUD', 1924, 1999]].map(([who, born, died]) => ({who, born: String(born), died: String(died), color: ''})),
        rows: [['Antoine MAZAUD', 1820, 'part en Espagne'], ['Antoine MAZAUD', 1828, 'mariage'], ['Antoine MAZAUD', 1832, '1er enfant'], ['Jean MAZAUD', 1852, 'régiment'], ['Jean MAZAUD', 1860, 'mariage'], ['Jean MAZAUD', 1861, '1er enfant'], ['Jean MAZAUD', 1881, 'propriétaire'],
            ['Pierre MAZAUD', 1882, 'service militaire'], ['Pierre MAZAUD', 1894, 'mariage'], ['Pierre MAZAUD', 1896, '1er enfant'], ['Pierre MAZAUD', 1914, 'mobilisé'], ['Paul MAZAUD', 1944, 'diplôme'], ['Paul MAZAUD', 1955, 'mariage'], ['Paul MAZAUD', 1958, '1er enfant'], ['Paul MAZAUD', 1984, 'retraite']]
            .map(([who, date, label]) => ({who, date: String(date), label: i18n(label)}))});
    async function alignFrom(spec, key) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 6), nums = key === 'mothers' ? [1, 3, 7, 15, 31, 63] : key === 'grand' ? [2, 3, 4, 5, 6, 7] : [1, 2, 4, 8, 16, 32];
        const people = nums.map(s => S.get(s)).filter(p => p && !D.isLiving(p) && Number.isFinite(p.by)).slice(0, 6);
        if (people.length < 2) throw new Error(i18n('Il faut au moins deux ancêtres (non vivants) avec leur année de naissance.'));
        const lives = people.map(p => ({who: D.nameOf(p), born: String(p.by), died: Number.isFinite(p.dy) ? String(p.dy) : '', color: ''}));
        const rows = people.flatMap(p => lifeEvents(D, p).filter(e => e.y > p.by && e.y !== p.dy).map(e => ({who: D.nameOf(p), date: String(e.y), label: e.what})));
        return {...spec, lives, rows, o: {...(spec.o || {}), title: i18n(key === 'mothers' ? 'De mère en mère, âge contre âge' : key === 'grand' ? 'Mes parents et grands-parents, âge contre âge' : 'De père en père, âge contre âge')}};
    }

    /* ═════════ Le catalogue ═════════ */
    const NEW = {
        career: {icon: '🪜', label: 'Carrière d’une vie (les métiers successifs en escalier)', group: 'Frises', render: career, noLegend: true, vector: true, noCrit: true, sample: sampleCareer,
            help: 'Les métiers d’une personne l’un après l’autre, comme les marches d’un escalier : chaque marche commence l’année du nouveau métier. Un niveau (facultatif) fait monter ou descendre la marche ; plusieurs personnes se comparent l’une sous l’autre.',
            grids: [{key: 'rows', label: 'Les métiers', cols: [C('who', 'Qui'), C('from', 'Depuis (année)'), C('job', 'Métier'), C('level', 'Niveau (facultatif)', 'number')]}],
            options: [C('end', 'Fin (année)'), PALETTE_OPT]},
        household: {icon: '🏠', label: 'La maisonnée au recensement (qui vivait sous le même toit)', group: 'Ma recherche', render: household, noLegend: true, vector: true, noCrit: true, sample: sampleHouse,
            help: 'Une maison par recensement, avec ceux qui y vivaient (chef de ménage, épouse, enfants, parents, domestiques) et leur âge ; ＋ en vert ceux qui sont arrivés depuis le recensement d’avant, − en rouge ceux qui sont partis.',
            grids: [{key: 'rows', label: 'Les habitants', cols: [C('house', 'Maison (adresse)'), C('year', 'Année'), C('name', 'Nom'), C('role', 'Place dans le ménage'), C('age', 'Âge', 'number'), C('occupation', 'Métier')]}],
            options: [C('year', 'Seulement l’année (vide = toutes)', 'number'), C('color', 'Couleur', 'color', {def: '#9c755f'})]},
        lands: {icon: '🌾', label: 'Terres de la famille (les surfaces des actes en parcelles)', group: 'Chiffres', render: lands, noLegend: true, vector: true, noCrit: true, sample: sampleLands,
            help: 'Chaque terre (achat, partage, dot, cadastre) dessinée en carré à sa surface : la surface s’écrit comme dans l’acte (3 arpents, 2 journaux, 1,5 ha) et l’app la convertit avec ses mesures anciennes, région par région.',
            grids: [{key: 'rows', label: 'Les terres', cols: [C('who', 'Qui'), C('year', 'Année'), C('what', 'Quoi (pré, vigne…)'), C('area', 'Surface écrite (3 arpents…)'), C('region', 'Mesures de (vide = réglage)', 'select', {choices: [['', '—'], ...REGION_IDS()]}), C('m2', 'Ou en m²', 'number')]}],
            options: [C('region', 'Mesures de la région', 'select', {choices: REGION_IDS().length ? REGION_IDS() : [['paris', 'Paris']], def: 'paris'}), C('colorBy', 'Couleur', 'select', {choices: [['', 'Une seule'], ['who', 'Une par personne']]}), C('color', 'Couleur des parcelles', 'color', {def: '#7a9a3a'}), PALETTE_OPT]},
        dowries: {icon: '💍', label: 'Dots comparées (contrats de mariage, en euros d’aujourd’hui)', group: 'Chiffres', render: dowries, noLegend: true, vector: true, noCrit: true, sample: sampleDowries,
            help: 'Les dots des contrats de mariage, chacune convertie en euros d’aujourd’hui et en journées de travail d’un journalier de la même année, avec le convertisseur d’argent de l’app : on compare enfin 300 livres de 1760 et 5 000 francs de 1880.',
            grids: [{key: 'rows', label: 'Les dots', cols: [C('who', 'Qui'), C('year', 'Année du contrat'), C('amount', 'Montant écrit (1 200 livres…)'), C('note', 'Note')]}],
            options: [C('sort', 'Ordre', 'select', {choices: [['', 'De la plus grosse à la plus petite'], ['year', 'Par année']]}), C('log', 'Échelle logarithmique', 'check'), C('days', 'Écrire les journées de travail', 'check', {def: true}), C('colorEach', 'Une couleur par dot', 'check'), C('color', 'Couleur', 'color', {def: '#b8860b'}), PALETTE_OPT]},
        constellation: {icon: '✨', label: 'Constellation des ancêtres (un ciel étoilé, une affiche)', group: 'Généalogie', render: constellation, noLegend: true, vector: true, noCrit: true, sample: sampleConst,
            help: 'Un ciel de nuit : chaque ancêtre est une étoile, chaque famille (nom de famille) une constellation reliée par des traits fins. Plus l’étoile est brillante, plus l’ancêtre est proche. Pour une affiche ou un cadeau.',
            grids: [{key: 'rows', label: 'Les étoiles', cols: [C('name', 'Nom'), C('family', 'Famille (constellation)'), C('born', 'Naissance (année)'), C('bright', 'Éclat (1 à 5)', 'number')]}],
            options: [C('banner', 'Texte en bas'), C('names', 'Noms des étoiles', 'select', {choices: [['', 'Quand il y a la place'], ['all', 'Tous'], ['none', 'Aucun']]}), C('height', 'Hauteur', 'range', {unit: 'px', min: 260, max: 1600, def: 600}),
                C('sky', 'Couleur du ciel', 'color', {def: '#0b1733'}), C('star', 'Couleur des étoiles', 'color', {def: '#fff3c4'}), C('lineColor', 'Couleur des traits', 'color', {def: '#8fb3ff'})]},
        birthweather: {icon: '🌡', label: 'La météo de chaque naissance (un thermomètre par personne)', group: 'Généalogie', render: birthweather, noLegend: true, vector: true, noCrit: true, sample: sampleWeather,
            help: 'Un thermomètre par personne : la température la plus haute du jour de sa naissance, la plus basse en bleu, la pluie. « Partir des données » lit la 🌦 Météo d’autrefois installée sur l’ordinateur (sinon un message dit comment l’ajouter).',
            grids: [{key: 'rows', label: 'Les naissances', cols: [C('name', 'Nom'), C('date', 'Date'), C('place', 'Lieu'), C('tmin', 'Plus basse', 'number', {unit: '°C'}), C('tmax', 'Plus haute', 'number', {unit: '°C'}), C('rain', 'Pluie', 'number', {unit: 'mm'})]}],
            options: [C('unit', 'Unité', 'select', {choices: [['', '°C'], ['f', '°F']]}), C('sort', 'Ordre', 'select', {choices: [['', 'Comme le tableau'], ['date', 'Par date'], ['warm', 'Du plus chaud au plus froid']]})]},
        treerings: {icon: '🪵', label: 'Cernes d’arbre d’une vie (un anneau par année)', group: 'Frises', render: treerings, time: ringsTime, noLegend: true, vector: true, noCrit: true, sample: sampleRings,
            help: 'Une vie comme la coupe d’un tronc : un cerne par année depuis la naissance (au centre), plus épais et plus foncé les années chargées d’événements (mariage, naissances, départs). Les moments sont numérotés et écrits sous le dessin.',
            grids: [{key: 'rows', label: 'Les moments', cols: [C('date', 'Année'), C('label', 'Ce qui s’est passé'), C('weight', 'Importance (1 à 10)', 'number')]}],
            options: [C('who', 'Qui'), C('birth', 'Naissance (année)', 'number'), C('death', 'Décès (année)', 'number'), C('boost', 'Épaisseur des années chargées', 'range', {min: 0, max: 6, step: .5, def: 2}), C('maxLabels', 'Moments numérotés au plus', 'range', {min: 0, max: 40, def: 14}),
                C('ringColor', 'Couleur du bois', 'color', {def: '#d9b27c'}), C('eventColor', 'Couleur des années chargées', 'color', {def: '#8b3a1a'})]},
        agealign: {icon: '⇶', label: 'Vies alignées par âge (2 à 6 vies, de 0 à 100 ans)', group: 'Frises', render: agealign, noLegend: true, vector: true, noCrit: true, sample: sampleAlign,
            help: 'Plusieurs vies l’une sous l’autre, mais alignées sur l’âge et non sur l’année : à quel âge chacun s’est marié, a eu son premier enfant, est parti, est mort. De 2 à 6 vies, sur la même échelle de 0 à 100 ans.',
            grids: [{key: 'lives', label: 'Les vies (2 à 6)', cols: [C('who', 'Nom'), C('born', 'Naissance (année)', 'number'), C('died', 'Décès (année)', 'number'), C('color', 'Couleur', 'color')]}, {key: 'rows', label: 'Les moments', cols: [C('who', 'Qui'), C('date', 'Année'), C('label', 'Ce qui s’est passé')]}],
            options: [C('maxAge', 'Jusqu’à l’âge de', 'range', {min: 30, max: 120, def: 100}), PALETTE_OPT]},
    };
    const APPS = {
        career: [['root', '🌳 La personne de départ', careerFrom], ['tree', '🌳 La personne de départ et ses ancêtres (3 générations)', careerFrom]],
        household: [['tree', '🏠 Les recensements de mes ancêtres', houseFrom], ['all', '🏠 Tous les recensements de ma base', houseFrom]],
        lands: [['deeds', '🌾 Les surfaces écrites dans mes actes', landsFrom]],
        dowries: [['marc', '💍 Les contrats de mariage de ma base', dowriesFrom]],
        constellation: [['tree', '🌳 Les ancêtres de la personne de départ', constFrom]],
        birthweather: [['tree', '🌦 Les naissances de mes ancêtres (météo installée)', weatherFrom]],
        treerings: [['root', '🌳 La personne de départ', ringsFrom], ['fa', '🌳 Son père', ringsFrom], ['mo', '🌳 Sa mère', ringsFrom]],
        agealign: [['line', '🌳 De père en père', alignFrom], ['mothers', '🌳 De mère en mère', alignFrom], ['grand', '🌳 Parents et grands-parents', alignFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => { kind.app = appOf(k, APPS[k] || []); if (!K[k]) K[k] = kind; });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /carrieres?|metiers? successifs|escalier (des|de) metiers?|parcours professionnel/, kind: 'career', first: true, reason: 'La carrière d’une vie : les métiers en escalier.'},
        {rx: /maisonnee|meme toit|qui vivait (avec|sous)|menage (au|du) recensement|foyer (au|du) recensement/, kind: 'household', first: true, reason: 'La maisonnée au recensement : qui vivait sous le même toit.'},
        {rx: /terres? (de la famille|de mes ancetres|possedees?)|surfaces? (des|de mes) (terres|actes|champs)|arpents?|parcelles?|proprietes? foncieres?|hectares?/, kind: 'lands', first: true, reason: 'Les terres de la famille, en parcelles à leur surface.'},
        {rx: /\bdots?\b|contrats? de mariage|apport (de la mariee|au mariage)/, kind: 'dowries', first: true, reason: 'Les dots comparées, en euros d’aujourd’hui.'},
        {rx: /constellations?|ciel etoile|etoiles? (des|de mes) ancetres|ancetres? en etoiles/, kind: 'constellation', first: true, reason: 'Une constellation des ancêtres : un ciel étoilé.'},
        {rx: /meteo (de|a|le jour de) (la |leur |ma |chaque )?naissances?|temps qu.?il faisait|thermometres?/, kind: 'birthweather', first: true, reason: 'La météo de chaque naissance : un thermomètre par personne.'},
        {rx: /cernes?|anneaux? de croissance|coupe (d.?un|du) tronc/, kind: 'treerings', first: true, reason: 'Les cernes d’une vie : un anneau par année.'},
        {rx: /vies? alignees?|aligne(es|r)? (par|sur) l.?age|age contre age|au meme age les|comparer (des|les|deux|plusieurs) vies/, kind: 'agealign', first: true, reason: 'Des vies alignées par âge, sur la même échelle.'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
    ext.diagramLot17d = {KINDS: Object.keys(NEW), areaM2, dowryValue, mstEdges, lifeEvents};
})();
