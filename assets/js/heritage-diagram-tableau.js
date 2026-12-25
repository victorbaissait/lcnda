/* LCNDA — 📊 Diagrammes « tableau » (maquette docs/design/diagrammes-tableau.html), ajoutés au catalogue de heritage-diagrams-render.js
 * avec les outils du lot 17 (ext.diagramLot17.H) :
 *  ⬡ voronoinest — Le cercle en alvéoles : une mosaïque de Voronoï à plusieurs niveaux (groupe → sous-groupe → élément) dans un cercle,
 *                  un carré ou un hexagone ; l'aire de chaque alvéole suit sa valeur (diagramme de puissance, ext.diagramPousses.voronoiTreemap
 *                  repris niveau par niveau). La mosaïque à un seul niveau reste « voronoitree » (heritage-diagram-pousses.js).
 *  🏁 stripedrank — Classement strié : une ligne par personne (portrait rond si permis, sinon l'initiale), une barre faite d'une rayure par unité
 *                  (une année de vie, un enfant, une source) colorée par une seconde valeur, à droite l'étendue et la moyenne (point rouge).
 *  🎄 shapefall   — Forme et chute : les unités rangées dans une forme (sapin, arbre, cœur, maison, silhouette, tracé à soi ; ext.diagramPlus40b),
 *                  puis chacune tombe de son année vers sa case, avec le compte sous chaque case.
 *  🌀 la spirale du temps (heritage-diagram-genea.js) gagne ici un tour par jour, par semaine ou par an et le mode « points »
 *                  (ext.diagramSpiralCycle) ; ses données de l'app : naissances au jour près, photos (dates EXIF de 🗺 Photos sur la carte),
 *                  séances de recherche (⏱ chronomètre des enquêtes, sinon le journal des modifications).
 *  🧩 L'affiche de données (ext.dataPoster) : un modèle de l'atelier de mise en page (heritage-layout.js) qui se compose seul — une phrase-titre
 *                  qui conclut, 4 chiffres clés, 1 grand diagramme, 2 petits, « Et ensuite ? » et la source — ou « Je compose moi-même »
 *                  (une mise en page, puis pour chaque case : un diagramme enregistré, un nouveau, des chiffres clés ou un texte).
 *                  Chaque diagramme est un cadre LIÉ (diagramId) : il suit les données ; les chiffres et la phrase-titre sont des objets
 *                  dynamiques (dyn.type 'poster') recalculés à « ↻ Mettre à jour ». Trois suites pour chaque diagramme : ✒️ Dessin vectoriel
 *                  (reste lié), 🖼 Retouche (copie figée, dit), 🎞 Studio d'animation (« ⛓ Suit les données »).
 * Données de l'app : api.php?action=diagram_tableau (lib/diagram_tableau.php), en lecture seule. Un vivant ou une fiche confidentielle
 * n'est jamais pris, ni nommé, ni compté ; un portrait n'est montré que pour une fiche montrable. Rien ne part sur Internet.
 * Essai : tests/test-diagrammes-tableau.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, esc, num, color, clamp, r1, r2, fmt, textW, cut, T, tip, rowsOf, str, C, contrast, mix, pick, hashN, INK, MUTED, LINE, wrap, lines, legendOf, PALETTE_OPT} = L17.H;
    const ok = Number.isFinite, TAU = Math.PI * 2, hasDom = typeof document !== 'undefined';
    const kiosk = () => hasDom && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const apiTab = (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_tableau', {what, ...extra}); };
    const empty = (W, fs, msg) => { msg = i18n(msg); const l = wrap(msg, W * .92, fs * .9, 4); return {h: 40 + l.length * fs * 1.1, svg: lines(W / 2, 20 + l.length * fs * .55, l, fs * .9, {fill: '#888888'}), legend: [], desc: msg}; };
    // ✓ avantage · ✗ inconvénient : une petite ligne sous chaque réglage (comme les cartes, heritage-diagram-cartes-plus11.js)
    const pcLine = (a, b) => `<small class="ui-hint dtab-pc">✓ ${esc(i18n(a))} · ✗ ${esc(i18n(b))}</small>`;
    const PC = (k, map, def = '', when = null) => C(k + 'Pc', '', 'html', {src: false, ...(when ? {when} : {}), html: s => { let v = s.o?.[k]; if (v === undefined || v === '' || v === null) v = def; if (typeof v === 'boolean') v = v ? '1' : '0'; const x = map[String(v)] || map['*'] || map[String(def)]; return x ? pcLine(x[0], x[1]) : ''; }});
    const ADV = C('adv', '⚙️ Réglages avancés ▸', 'check', {def: false, src: false});
    const advd = list => list.map(o => ({...o, when: s => !!s.o?.adv && (!o.when || o.when(s))}));
    const refId = r => { const m = /^person:(\d{1,9})$/.exec(String(r?.ref || '')); return m ? Number(m[1]) : 0; };
    const refAttr = r => { const id = refId(r); return id ? ` data-dtab-ref="${id}" style="cursor:pointer"` : ''; };
    const pt = p => `${r1(p[0])} ${r1(p[1])}`;
    const pathOf = P => (P && P.length > 2 ? 'M' + P.map(pt).join('L') + 'Z' : '');
    const polyArea = P => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
    function centroid(P) { let a = 0, x = 0, y = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c; }
        if (Math.abs(a) < 1e-9) return [P.reduce((s, p) => s + p[0], 0) / (P.length || 1), P.reduce((s, p) => s + p[1], 0) / (P.length || 1)]; return [x / (3 * a), y / (3 * a)]; }
    function inPolyOwn(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; }
    const inPoly = (P, x, y) => (ext.diagramPlus40b?.inPoly || inPolyOwn)(P, x, y);
    const halo = ' paint-order="stroke" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"';
    const SEASONS = ['Hiver', 'Printemps', 'Été', 'Automne'];
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

    /* ═════════ ⬡ Le cercle en alvéoles ═════════ */
    const MAXC = 40;
    function capList(list) {
        if (list.length <= MAXC) return list;
        const keep = list.slice(0, MAXC - 1), rest = list.slice(MAXC - 1);
        return [...keep, {n: i18n('+ {n} autres', {n: String(rest.length)}), v: rest.reduce((s, x) => s + x.v, 0), kids: [], other: true}];
    }
    function nestOf(spec) {
        const R0 = rowsOf(spec, 'rows', 3000).map(r => ({g: str(r.group, 60), s: str(r.sub, 60), n: str(r.name, 80), v: num(r.value), ref: r.ref})).filter(r => r.n && ok(r.v) && r.v > 0);
        const G = new Map();
        R0.forEach(r => { const g = G.get(r.g) || {n: r.g, v: 0, subs: new Map()}; g.v += r.v; const s = g.subs.get(r.s) || {n: r.s, v: 0, kids: []}; s.v += r.v; s.kids.push({n: r.n, v: r.v, ref: r.ref}); g.subs.set(r.s, s); G.set(r.g, g); });
        const sortd = a => a.sort((x, y) => y.v - x.v);
        const groups = capList(sortd([...G.values()].map(g => ({n: g.n, v: g.v, kids: capList(sortd([...g.subs.values()].map(s => ({n: s.n, v: s.v, kids: capList(sortd(s.kids))}))))}))));
        return {groups, n: R0.length, total: R0.reduce((s, r) => s + r.v, 0)};
    }
    /** les cellules d'une liste dans un polygone convexe (une seule : le polygone entier) */
    function cellsIn(list, Pg, seed, maxIt) {
        if (list.length === 1) return [{cell: Pg, area: polyArea(Pg)}];
        const V = ext.diagramPousses.voronoiTreemap(list.map(x => x.v), Pg, seed, maxIt); return V.cells;
    }
    function voronoiNest(spec, W, fs) {
        const o = spec.o || {}; if (!ext.diagramPousses?.voronoiTreemap) return empty(W, fs, 'La mosaïque de Voronoï n’est pas chargée.');
        const N = nestOf(spec); if (N.n < 2) return empty(W, fs, 'Ajoute au moins deux lignes : un groupe, un sous-groupe (facultatif), un nom et une valeur.');
        const Rr = Math.min(W / 2 - 4, 330), cx = W / 2, cy = Rr + 4, Pg = ext.diagramPousses.shapeOf(['square', 'hexagon'].includes(o.shape) ? o.shape : 'circle', Rr, cx, cy), totA = polyArea(Pg);
        const maxIt = clamp(Math.round(num(o.maxIt) || 300), 50, 600), bw = clamp(num(o.border) || 3, 1, 8), thin = color(o.lineColor, '#ffffff'), bcol = color(o.borderColor, INK);
        const leaves = [], subs = [], groups = [];
        const walk = (list, poly, depth, gi, path, si) => {
            const cells = cellsIn(list, poly, 'vn' + path + list.map(x => x.n).join('|'), maxIt);
            list.forEach((node, k) => {
                const c = cells[k]; if (!c || !c.cell || c.cell.length < 3) return;
                const g = depth === 0 ? k : gi;
                if (depth === 0) groups.push({n: node.n, cell: c.cell, gi: g});
                let kids = node.kids || [];
                if (kids.length === 1 && kids[0].n === '' && kids[0].kids?.length) kids = kids[0].kids; // pas de sous-groupe : les éléments tout de suite
                if (kids.length) { let s2 = si; if (depth === 1) { s2 = subs.length; subs.push({n: node.n, cell: c.cell, gi: g}); } walk(kids, c.cell, depth + 1, g, path + '/' + node.n, s2); }
                else leaves.push({n: node.n, v: node.v, ref: node.ref, other: !!node.other, cell: c.cell, area: polyArea(c.cell), target: node.v / N.total * totA, gi: g, si: depth >= 2 ? si : -1, li: leaves.length});
            });
        };
        walk(N.groups, Pg, 0, 0, '', -1);
        const gcol = gi => pick(spec, gi, ''), named = N.groups.some(g => g.n);
        let svg = '';
        leaves.forEach(L => {
            const base = gcol(L.gi), c = o.colorBy === 'sub' && L.si >= 0 ? mix(pick(spec, L.si, ''), '#ffffff', (L.li % 3) * .08) : mix(base, '#ffffff', L.other ? .7 : (L.li % 4) * .09); L.c = c;
            svg += `<path data-vn-leaf="${L.li}" data-area="${r1(L.area)}" data-target="${r1(L.target)}"${refAttr(L)} d="${pathOf(L.cell)}" fill="${c}" stroke="${thin}" stroke-width="1">${tip(`${L.n} : ${fmt(L.v, 0)}`)}</path>`;
        });
        subs.forEach(s => { svg += `<path data-vn-sub="1" d="${pathOf(s.cell)}" fill="none" stroke="${bcol}" stroke-opacity=".55" stroke-width="${r1(bw * .45)}" pointer-events="none"/>`; });
        groups.forEach(g => { svg += `<path data-vn-group="${esc(g.n)}" d="${pathOf(g.cell)}" fill="none" stroke="${bcol}" stroke-width="${r1(bw)}" stroke-linejoin="round" pointer-events="none"/>`; });
        svg += `<path d="${pathOf(Pg)}" fill="none" stroke="${bcol}" stroke-width="${r1(bw + 1)}" pointer-events="none"/>`;
        if (o.labels !== 'none' && o.labels !== 'groups') leaves.forEach(L => { const s = Math.sqrt(L.area); if (s < fs * 2.4) return; const [x, y] = centroid(L.cell), f = clamp(s / 6.5, fs * .5, fs * 1.05), tc = contrast(L.c);
            svg += T(x, y - f * .35, cut(L.n, s * .92, f), {size: f, weight: 700, fill: tc, extra: ' pointer-events="none"'}) + T(x, y + f * .8, fmt(L.v, 0), {size: f * .85, fill: tc, extra: ' pointer-events="none"'}); });
        if (o.labels !== 'none' && named) groups.forEach(g => { if (!g.n) return; const [x, y] = centroid(g.cell), s = Math.sqrt(polyArea(g.cell)), f = clamp(s / 7, fs * .75, fs * 1.5); if (s < fs * 3) return;
            svg += T(x, y, cut(g.n, s * 1.1, f), {size: f, weight: 900, fill: INK, extra: halo + ' pointer-events="none"'}); });
        const err = leaves.reduce((s, L) => s + Math.abs(L.area - L.target), 0) / (2 * totA);
        const note = i18n('Chaque alvéole a l’aire de sa valeur (écart moyen {e} %).', {e: fmt(err * 100, 1)});
        svg += T(W / 2, 2 * Rr + fs * 1.4, note, {size: fs * .72, fill: MUTED});
        return {h: 2 * Rr + fs * 2.4, svg: `<g data-vn-err="${r2(err * 100)}">${svg}</g>`, legend: named ? legendOf(N.groups.map((g, k) => [g.n || '—', gcol(k)])) : [],
            desc: i18n('Cercle en alvéoles : {g} groupes, {n} éléments, total {t}.', {g: String(N.groups.length), n: String(N.n), t: fmt(N.total, 0)})};
    }
    const sampleNest = () => ({o: {title: i18n('Les branches de la famille (exemple inventé)')}, rows: [
        ['MAZAUD', 'Branche de Murat', 'Jean MAZAUD', 14], ['MAZAUD', 'Branche de Murat', 'Pierre MAZAUD', 9], ['MAZAUD', 'Branche de Murat', 'Marie MAZAUD', 6], ['MAZAUD', 'Branche d’Allanche', 'Antoine MAZAUD', 11], ['MAZAUD', 'Branche d’Allanche', 'Louise MAZAUD', 4],
        ['LACOMBE', 'Branche du Lioran', 'Joseph LACOMBE', 12], ['LACOMBE', 'Branche du Lioran', 'Anne LACOMBE', 7], ['LACOMBE', 'Branche de Dienne', 'Paul LACOMBE', 5], ['LACOMBE', 'Branche de Dienne', 'Catherine LACOMBE', 3],
        ['DURAND', 'Branche de Paris', 'Louis DURAND', 8], ['DURAND', 'Branche de Paris', 'Jeanne DURAND', 6], ['DURAND', 'Branche de Lyon', 'Marguerite DURAND', 5],
        ['VALOMBRE', 'Branche de Vic', 'Pierre VALOMBRE', 6], ['VALOMBRE', 'Branche de Vic', 'Anne VALOMBRE', 3], ['VALOMBRE', 'Branche de Salers', 'Jean VALOMBRE', 2]]
        .map(([group, sub, name, value]) => ({group, sub, name, value: String(value)}))});
    const VT_TITLES = {names: 'Les noms de ma base, branche par branche', trades: 'Les métiers de la famille, par secteur', places: 'Les lieux de la famille (pays › département › commune)', sources: 'Mes sources, par sorte'};
    async function nestFrom(spec, key) {
        const r = await apiTab('vt', {src: key}), rows = r?.rows || [];
        if (rows.length < 2) throw new Error(i18n('Pas assez de données dans ta base pour ce cercle.'));
        return {...spec, rows: rows.map(x => ({group: x.group, sub: x.sub, name: x.name, value: String(x.value), ...(x.ref ? {ref: x.ref} : {})})),
            o: {...(spec.o || {}), title: i18n(VT_TITLES[key]), ...(r.aggregated ? {subtitle: i18n('{n} personnes : une alvéole par branche (leur nombre).', {n: String(r.aggregated)})} : {})}};
    }

    /* ═════════ 🌀 La spirale : un tour par jour, par semaine ou par an ═════════ */
    const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    /** une date (avec l'heure si elle y est) → {t (jours depuis 1970), y, m, d, h, mi, doy} ou null */
    function stamp(v) {
        const s = String(v ?? '').trim().slice(0, 40); if (!s) return null;
        let y, mo, d, h = 0, mi = 0, hasT = false; const m = s.match(/^(-?\d{3,4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
        if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; if (m[4] != null) { h = +m[4]; mi = +m[5]; hasT = true; } }
        else { const p = ext.diagramParseDay?.(s); if (!p?.y || !p.m || !p.d || p.approx) return null; y = p.y; mo = p.m; d = p.d; }
        if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59) return null;
        const dt = new Date(0); dt.setUTCFullYear(y, mo - 1, d); dt.setUTCHours(h, mi, 0, 0); if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
        const j1 = new Date(0); j1.setUTCFullYear(y, 0, 1); j1.setUTCHours(0, 0, 0, 0);
        return {t: dt.getTime() / 864e5, y, m: mo, d, h, mi, hasT, doy: Math.round((dt.getTime() - j1.getTime() - (h * 60 + mi) * 6e4) / 864e5) + 1};
    }
    /** la place d'une date sur la spirale : {turn, frac} (frac entre 0 et 1 : 0 = en haut, sens des aiguilles d'une montre) */
    function cyclePos(s, turn, per = 100) {
        const min = (s.h * 60 + s.mi) / 1440;
        if (turn === 'year') return {key: s.y, frac: (s.doy - 1 + min) / (leap(s.y) ? 366 : 365)};
        if (turn === 'day') return {key: Math.floor(s.t), frac: min};
        if (turn === 'week') { const day = Math.floor(s.t), dow = (((day + 3) % 7) + 7) % 7; return {key: (day - dow) / 7, frac: (dow + min) / 7}; }
        const yd = s.y + (s.doy - 1 + min) / (leap(s.y) ? 366 : 365); return {key: Math.floor(yd / per), frac: (yd / per) % 1};
    }
    function spiralCycle(spec, W, fs) {
        const o = spec.o || {}, turn = ['day', 'week', 'year'].includes(o.turn) ? o.turn : 'years', per = o.turn === 'decade' ? 10 : o.turn === 'custom' ? clamp(num(o.years) || 50, 1, 1000) : 100;
        const pts = [];
        for (const r of rowsOf(spec, 'rows', 6000)) { const s = stamp(r.start) || (turn === 'years' && /^-?\d{3,4}$/.test(String(r.start || '').trim()) ? stamp(String(r.start).trim() + '-07-01') : null); if (!s) continue;
            const v = num(r.value); pts.push({s, ...cyclePos(s, turn, per), v: ok(v) ? v : NaN, label: str(r.label, 100), kind: str(r.kind, 60), color: color(r.color, ''), ref: r.ref}); if (pts.length >= 4000) break; }
        if (!pts.length) return empty(W, fs, turn === 'years' ? 'Ajoute des événements : une date et un nom.' : 'Ajoute des dates au jour près (« 1925-05-07 », « 7 mai 1925 » ; avec l’heure : « 1925-05-07 14:30 »).');
        const keys = pts.map(p => p.key), k0 = Math.min(...keys), k1 = Math.max(...keys), turns = k1 - k0 + 1;
        const hMax = num(o.height) > 80 ? num(o.height) : 1e9, Rm = Math.max(60, Math.min(W / 2 - fs * 2.2, hMax / 2 - fs * 2.2)), cx = W / 2, cy = Rm + fs * 2.2, r0 = Rm * .16;
        const rad = (key, frac) => r0 + (Rm - r0) * (key - k0 + frac) / turns, ang = frac => -Math.PI / 2 + TAU * frac;
        const at = (key, frac) => { const r = rad(key, frac), a = ang(frac); return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
        const vals = pts.map(p => p.v).filter(ok), hasV = vals.length > 0, vmax = Math.max(1e-9, ...vals.map(Math.abs)), vmin = hasV ? Math.min(...vals) : 0;
        const colorBy = o.colorBy || (hasV ? 'value' : pts.some(p => p.kind) ? 'kind' : 'one'), lo = color(o.lowColor, '#ffe08a'), hi = color(o.highColor, '#b2182b');
        const kinds = [...new Set(pts.map(p => p.kind).filter(Boolean))], kcol = k => pick(spec, kinds.indexOf(k), '');
        const star = String(o.star ?? '').trim() !== '' && ok(num(o.star)) ? num(o.star) : null, d0 = clamp(num(o.dot) || 4.5, 1.5, 14);
        // 🎬 l'instant lu (o.__an, année à virgule) : la spirale s'enroule jusque-là ; upTo = sa place en tours
        const Y1 = ext.animeConstruit?.an(o) ?? null, upTo = Y1 === null ? Infinity : (() => { const y = Math.floor(Y1), n = leap(y) ? 366 : 365, d = new Date(0); d.setUTCFullYear(y, 0, 1); const day = d.getTime() / 864e5 + (Y1 - y) * n; return (turn === 'year' ? Y1 : turn === 'day' ? day : turn === 'week' ? day / 7 : Y1 / per) - k0; })();
        const seen = p => Y1 === null || decY(p.s) <= Y1 + 1e-6;
        if (Y1 !== null && turn !== 'years') ext.animeConstruit.say(dayWord(Y1));
        let svg = '';
        // la spirale (un trait fin) : un tour par période ; trop de tours : des anneaux repères seulement
        if (turns <= 220) { const p = []; for (let k = 0, n = turns * 90; k <= n && k / 90 <= upTo; k++) { const key = k0 + Math.floor(k / 90), frac = (k % 90) / 90; p.push(pt(at(key, frac))); } svg += `<polyline points="${p.join(' ')}" fill="none" stroke="currentColor" stroke-opacity=".2" stroke-width="1"/>`; }
        else for (let q = 0; q <= 4; q++) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r0 + (Rm - r0) * q / 4)}" fill="none" stroke="currentColor" stroke-opacity=".15"/>`;
        // les repères autour : mois, heures ou jours de la semaine
        const ticksL = turn === 'year' ? MONTHS.map((m, i) => [(new Date(Date.UTC(2001, i, 1)) - Date.UTC(2001, 0, 1)) / 864e5 / 365, i18n(m).slice(0, 3)]) : turn === 'day' ? [0, 3, 6, 9, 12, 15, 18, 21].map(h => [h / 24, `${h} h`])
            : turn === 'week' ? ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'].map((d, i) => [(i + .5) / 7, i18n(d).slice(0, 3)]) : Array.from({length: 10}, (_, q) => [q / 10, `+${fmt(per * q / 10, 0)}`]);
        ticksL.forEach(([f, l]) => { const a = ang(f), x1 = cx + (Rm + 2) * Math.cos(a), y1 = cy + (Rm + 2) * Math.sin(a), x2 = cx + (Rm + fs * 1.15) * Math.cos(a), y2 = cy + (Rm + fs * 1.15) * Math.sin(a);
            svg += `<line x1="${r1(cx + r0 * .6 * Math.cos(a))}" y1="${r1(cy + r0 * .6 * Math.sin(a))}" x2="${r1(x1)}" y2="${r1(y1)}" stroke="currentColor" stroke-opacity=".08"/>` + T(x2, y2, l, {size: fs * .72, fill: MUTED}); });
        // le début de chaque tour (l'année, le jour) : quelques-uns, sans se toucher
        const gap = (Rm - r0) / turns, every = Math.max(1, Math.ceil(fs * 1.1 / Math.max(gap, .01))), lab = key => (turn === 'year' ? String(key) : turn === 'years' ? String(key * per) : (() => { const dt = new Date(key * (turn === 'week' ? 7 : 1) * 864e5); return dt.toISOString().slice(0, 10); })());
        for (let key = k0; key <= k1 && key - k0 <= upTo; key += every) { const [x, y] = at(key, 0); svg += T(x + 3, y - fs * .45, lab(key), {size: fs * .62, fill: '#777', anchor: 'start'}); }
        // les points : taille et couleur selon la valeur, ★ au-dessus du seuil
        const radOf = p => (hasV && ok(p.v) ? d0 * (.45 + .9 * Math.sqrt(Math.max(0, p.v) / vmax)) : d0);
        const colOf = p => p.color || (colorBy === 'value' && ok(p.v) ? mix(lo, hi, vmax > vmin ? (p.v - vmin) / (vmax - vmin) : 1) : colorBy === 'kind' && p.kind ? kcol(p.kind) : pick(spec, 0, ''));
        const unit = str(o.valueLabel, 40);
        pts.forEach(p => { if (!seen(p)) return; const [x, y] = at(p.key, p.frac), deg = r1(p.frac * 360), isStar = star !== null && ok(p.v) && p.v >= star;
            const t = `${p.label ? p.label + ' · ' : ''}${p.s.y}-${String(p.s.m).padStart(2, '0')}-${String(p.s.d).padStart(2, '0')}${p.s.hasT ? ` ${String(p.s.h).padStart(2, '0')}:${String(p.s.mi).padStart(2, '0')}` : ''}${p.kind ? ' · ' + p.kind : ''}${ok(p.v) ? ` · ${unit || i18n('valeur')} ${fmt(p.v, 0)}` : ''}`;
            svg += `<g data-sp-pt="1" data-sp-ang="${deg}"${turn === 'year' ? ` data-sp-doy="${p.s.doy}"` : ''}${refAttr(p)}>${isStar ? T(x, y, '★', {size: radOf(p) * 3, fill: colOf(p), weight: 700, extra: ' stroke="#1d1d1f" stroke-width=".6"'}) : `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(radOf(p))}" fill="${colOf(p)}" fill-opacity=".85" stroke="#ffffff" stroke-width=".6"/>`}${tip(t)}</g>`; });
        const per2 = {year: i18n('un an'), day: i18n('un jour'), week: i18n('une semaine'), years: i18n('{n} ans', {n: String(per)})}[turn];
        const legend = colorBy === 'value' && hasV ? [{label: `${unit || i18n('valeur')} : ${fmt(vmin, 0)}`, color: lo}, {label: `${unit || i18n('valeur')} : ${fmt(vmax, 0)}`, color: hi}] : colorBy === 'kind' ? kinds.slice(0, 16).map(k => ({label: k, color: kcol(k)})) : [];
        if (star !== null) legend.push({label: i18n('★ : {u} {n} ou plus', {u: unit || i18n('valeur'), n: fmt(star, 0)}), color: hi});
        return {h: cy + Rm + fs * 2.2, svg: `<g data-sp-turn="${turn}">${svg}</g>`, legend, desc: i18n('Spirale : un tour = {per}, {n} points.', {per: per2, n: String(pts.length)})};
    }
    const decY = s => s.y + (s.doy - 1 + (s.h * 60 + s.mi) / 1440) / (leap(s.y) ? 366 : 365);
    /** une année à virgule → « 7 mai 1925 » */
    const dayWord = v => { const y = Math.floor(v + 1e-9), d = new Date(0); d.setUTCFullYear(y, 0, 1 + Math.floor((v - y) * (leap(y) ? 366 : 365) + 1e-6)); return `${d.getUTCDate()} ${i18n(MONTHS[d.getUTCMonth()])} ${d.getUTCFullYear()}`; };
    /** 🎬 du premier au dernier point (années à virgule) */
    function spiralRange(spec) {
        const years = !['day', 'week', 'year'].includes(spec.o?.turn), L = rowsOf(spec, 'rows', 6000).map(r => stamp(r.start) || (years && /^-?\d{3,4}$/.test(String(r.start || '').trim()) ? stamp(String(r.start).trim() + '-07-01') : null)).filter(Boolean).map(decY);
        return L.length < 2 ? [] : [L.reduce((a, b) => Math.min(a, b)), L.reduce((a, b) => Math.max(a, b))];
    }
    ext.diagramSpiralCycle = spiralCycle;
    const SPIRAL_SRC = {
        births: {title: 'Les naissances au fil de l’année (un tour par an)', o: {turn: 'year', mode: 'points', colorBy: 'value', valueLabel: 'enfants', star: '8'}},
        marriages: {title: 'Les mariages au fil de l’année (un tour par an)', o: {turn: 'year', mode: 'points', colorBy: 'kind'}},
        events: {title: 'Naissances, mariages et décès au fil de l’année (★ : à Noël)', o: {turn: 'year', mode: 'points', colorBy: 'kind', star: '1', valueLabel: 'Noël'}},
        photos: {title: 'Mes photos, heure par heure (un tour par jour)', o: {turn: 'day', mode: 'points', colorBy: 'one'}},
        work: {title: 'Mes séances de recherche, heure par heure (un tour par jour)', o: {turn: 'day', mode: 'points', colorBy: 'value', valueLabel: 'minutes'}},
    };
    async function spiralFrom(spec, key) {
        const r = await apiTab('spiral', {src: key}), rows = r?.rows || [], S = SPIRAL_SRC[key];
        if (!rows.length) throw new Error(i18n(key === 'photos' ? 'Aucune photo avec sa date de prise de vue : ouvre d’abord 🗺 Photos sur la carte, qui lit les dates des photos.' : key === 'work' ? 'Aucune séance de recherche enregistrée (⏱ chronomètre des enquêtes) ni modification datée.' : 'Aucune date au jour près dans ta base.'));
        return {...spec, rows: rows.map(x => ({start: x.start, end: '', label: x.label || '', kind: x.kind ? i18n(x.kind) : '', value: x.value ?? '', ...(x.ref ? {ref: x.ref} : {})})),
            o: {...(spec.o || {}), ...S.o, ...(S.o.valueLabel ? {valueLabel: i18n(S.o.valueLabel)} : {}), title: i18n(S.title), ...(key === 'work' && r.from === 'log' ? {subtitle: i18n('D’après le journal des modifications : une heure où l’on a travaillé = une séance.')} : {})}};
    }

    /* ═════════ 🏁 Classement strié ═════════ */
    const SR_MAX = 25;
    const listNums = v => String(v ?? '').trim().split(/[\s;,]+/).filter(x => x !== '').slice(0, 600);
    function stripedRank(spec, W, fs) {
        const o = spec.o || {};
        let rows = rowsOf(spec, 'rows', 2000).map((r, i) => ({n: str(r.name, 80), dates: str(r.dates, 30), units: listNums(r.units), right: listNums(r.right).map(Number).filter(ok), photo: String(r.photo || ''), ref: r.ref, v: num(r.value), i})).filter(r => r.n);
        rows.forEach(r => { if (!ok(r.v)) r.v = r.units.length; });
        if (!rows.length) return empty(W, fs, 'Ajoute des lignes : un nom, des dates et les unités (une valeur par rayure, séparées par des espaces).');
        if (o.sort !== 'table') rows.sort((a, b) => b.v - a.v || a.i - b.i);
        const total = rows.length; rows = rows.slice(0, SR_MAX);
        const photos = o.photos !== false && !kiosk(), lo = color(o.lowColor, '#d8e8f5'), hi = color(o.highColor, '#08306b'), none = '#d9d9d9';
        const allU = rows.flatMap(r => r.units.map(Number).filter(ok)), umin = allU.length ? Math.min(...allU) : 0, umax = allU.length ? Math.max(...allU) : 1;
        const allR = rows.flatMap(r => r.right), rmin = allR.length ? Math.min(...allR) : 0, rmax = allR.length ? Math.max(...allR) : 1, showR = o.right !== false && allR.length > 0;
        const rh = clamp(num(o.rowH) || fs * 2.3, fs * 1.6, fs * 4), pr = rh * .38, xName = pr * 2 + fs * .5, wName = W < 520 ? W * .3 : W * .24, x1 = xName + wName, x2 = showR ? W * (W < 520 ? .7 : .72) : W - fs * 2.2, xr1 = x2 + fs * 2.2, xr2 = W - fs * .4;
        const maxN = Math.max(1, ...rows.map(r => r.units.length)), sw = (x2 - x1 - fs * 1.6) / maxN, rx = v => xr1 + (rmax > rmin ? (v - rmin) / (rmax - rmin) : .5) * (xr2 - xr1);
        const top = fs * 1.6; let svg = '', defs = '';
        svg += T(x1, fs * .6, str(o.unitLabel, 60) || i18n('Une rayure = une unité'), {anchor: 'start', size: fs * .7, weight: 800, fill: MUTED});
        if (showR) svg += T(xr1, fs * .6, str(o.rightLabel, 40) || i18n('Étendue'), {anchor: 'start', size: fs * .7, weight: 800, fill: MUTED});
        rows.forEach((r, k) => {
            const y = top + k * rh, cyy = y + rh / 2, id = 'dtsr' + (hashN(r.n + k) % 1e6) + k, ini = (r.n.match(/\p{L}/u)?.[0] || '?').toUpperCase();
            let g = k % 2 ? `<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(rh)}" fill="#f3f4f6"/>` : '';
            const img = photos && /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(r.photo) && r.photo.length < 400000 ? r.photo : '';
            if (img) { defs += `<clipPath id="${id}"><circle cx="${r1(pr + 2)}" cy="${r1(cyy)}" r="${r1(pr)}"/></clipPath>`; g += `<image href="${img}" x="${r1(2)}" y="${r1(cyy - pr)}" width="${r1(pr * 2)}" height="${r1(pr * 2)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"/><circle cx="${r1(pr + 2)}" cy="${r1(cyy)}" r="${r1(pr)}" fill="none" stroke="${INK}" stroke-width="1"/>`; }
            else g += `<circle cx="${r1(pr + 2)}" cy="${r1(cyy)}" r="${r1(pr)}" fill="${pick(spec, k, '')}" stroke="${INK}" stroke-width="1"/>` + T(pr + 2, cyy, ini, {size: pr * 1.05, weight: 800, fill: contrast(pick(spec, k, ''))});
            g += T(xName, cyy - (r.dates ? fs * .32 : 0), cut(r.n, wName - fs * .3, fs * .8), {anchor: 'start', size: fs * .8, weight: 700});
            if (r.dates) g += T(xName, cyy + fs * .5, r.dates, {anchor: 'start', size: fs * .66, fill: MUTED});
            const bh = rh * .56;
            r.units.forEach((u, j) => { const v = Number(u), c = u === '' || !ok(v) ? none : mix(lo, hi, umax > umin ? (v - umin) / (umax - umin) : 1);
                g += `<rect x="${r2(x1 + j * sw)}" y="${r1(cyy - bh / 2)}" width="${r2(Math.max(.4, sw * (sw > 3 ? .86 : 1)))}" height="${r1(bh)}" fill="${c}"/>`; });
            g += `<rect x="${r1(x1)}" y="${r1(cyy - bh / 2)}" width="${r2(r.units.length * sw)}" height="${r1(bh)}" fill="none" stroke="${INK}" stroke-width=".8"/>`;
            g += T(x1 + r.units.length * sw + fs * .3, cyy, fmt(r.v, 0), {anchor: 'start', size: fs * .72, weight: 700});
            if (showR && r.right.length) { const a = Math.min(...r.right), b = Math.max(...r.right), m = r.right.reduce((s, v) => s + v, 0) / r.right.length;
                g += `<line x1="${r1(rx(a))}" y1="${r1(cyy)}" x2="${r1(rx(b))}" y2="${r1(cyy)}" stroke="${INK}" stroke-width="1.4"/><line x1="${r1(rx(a))}" y1="${r1(cyy - 3)}" x2="${r1(rx(a))}" y2="${r1(cyy + 3)}" stroke="${INK}"/><line x1="${r1(rx(b))}" y1="${r1(cyy - 3)}" x2="${r1(rx(b))}" y2="${r1(cyy + 3)}" stroke="${INK}"/>`
                    + `<circle data-sr-mean="${r1(m)}" cx="${r1(rx(m))}" cy="${r1(cyy)}" r="${r1(clamp(fs * .28, 2.5, 6))}" fill="#e02020" stroke="#ffffff" stroke-width=".8"/>` + T(rx(m), cyy - fs * .62, fmt(m, 0), {size: fs * .6, fill: '#b00000', weight: 700}); }
            svg += `<g data-sr-row="${k}" data-sr-stripes="${r.units.length}"${refAttr(r)}>${tip(`${r.n}${r.dates ? ' (' + r.dates + ')' : ''} : ${fmt(r.v, 0)}`)}${g}</g>`;
        });
        let h = top + rows.length * rh + fs * .4;
        if (showR) svg += T(xr1, h + fs * .4, fmt(rmin, 0), {anchor: 'start', size: fs * .62, fill: MUTED}) + T(xr2, h + fs * .4, fmt(rmax, 0), {anchor: 'end', size: fs * .62, fill: MUTED});
        if (total > SR_MAX) { h += fs * 1.2; svg += T(W / 2, h, i18n('Les {n} premières lignes sur {t} : le classement s’arrête à {n} pour rester lisible.', {n: String(SR_MAX), t: String(total)}), {size: fs * .7, fill: MUTED, italic: true}); }
        const cl = str(o.colorLabel, 60) || i18n('Couleur des rayures');
        return {h: h + fs * 1.2, svg: (defs ? `<defs>${defs}</defs>` : '') + svg, legend: [{label: `${cl} : ${fmt(umin, 0)}`, color: lo}, {label: `${cl} : ${fmt(umax, 0)}`, color: hi}, {label: i18n('inconnu'), color: none}, ...(showR ? [{label: i18n('● moyenne'), color: '#e02020'}] : [])],
            desc: i18n('Classement strié : {n} lignes.', {n: String(rows.length)})};
    }
    const sampleRank = () => ({o: {title: i18n('Les plus longues vies (exemple inventé)'), unitLabel: i18n('Une rayure = une année de vie'), colorLabel: i18n('Enfants à la maison'), rightLabel: i18n('Âge à la naissance des enfants')},
        rows: [['Marguerite VALOMBRE', '1802–1897', 95, [24, 27, 29, 33, 38]], ['Jean MAZAUD', '1788–1879', 91, [26, 28, 31]], ['Anne LACOMBE', '1821–1909', 88, [22, 25, 27, 30, 34, 39]], ['Pierre DURAND', '1840–1924', 84, [29, 35]], ['Louise MAZAUD', '1856–1937', 81, [23, 26, 30, 32]], ['Joseph LACOMBE', '1795–1872', 77, [31, 33, 36]]]
            .map(([name, dates, life, kids]) => ({name, dates, value: String(life), units: Array.from({length: life}, (_, y) => kids.filter(a => y >= a && y < a + 20).length).join(' '), right: kids.join(' '), photo: ''}))});
    const SR_SRC = {
        longest: {title: 'Les plus longues vies', unitLabel: 'Une rayure = une année de vie', colorLabel: 'Enfants à la maison (moins de 20 ans)', rightLabel: 'Âge à la naissance des enfants'},
        prolific: {title: 'Les familles les plus nombreuses', unitLabel: 'Une rayure = un enfant', colorLabel: 'Âge de la mère à la naissance', rightLabel: 'Âge de la mère'},
        documented: {title: 'Les ancêtres les mieux documentés', unitLabel: 'Une rayure = une source', colorLabel: 'Qualité de la source (0 à 3)', rightLabel: 'Années des faits cités'},
    };
    async function rankFrom(spec, key) {
        const r = await apiTab('sr', {preset: key, photos: kiosk() ? '0' : '1'}), rows = r?.rows || [], S = SR_SRC[key];
        if (!rows.length) throw new Error(i18n(key === 'documented' ? 'Aucune source reliée à une fiche montrable.' : key === 'prolific' ? 'Aucun enfant noté dans ta base.' : 'Aucune vie avec une naissance et un décès datés.'));
        return {...spec, rows: rows.map(x => ({name: x.name, dates: x.dates, value: String(x.value), units: x.units, right: x.right, photo: kiosk() ? '' : x.photo || '', ...(x.ref ? {ref: x.ref} : {})})),
            o: {...(spec.o || {}), title: i18n(S.title), unitLabel: i18n(S.unitLabel), colorLabel: i18n(S.colorLabel), rightLabel: i18n(S.rightLabel), ...(r.total > SR_MAX ? {subtitle: i18n('{t} personnes en tout : les {n} premières.', {t: String(r.total), n: String(SR_MAX)})} : {})}};
    }

    /* ═════════ 🎄 Forme et chute ═════════ */
    const SF_MAX = 3000;
    const UNIT_SHAPES = {
        arbre: (() => { const p = []; for (let k = 0; k <= 40; k++) { const a = (125 + k * 290 / 40) * Math.PI / 180; p.push([.5 + .46 * Math.cos(a), .4 + .38 * Math.sin(a)]); } return [...p, [.58, .74], [.6, 1], [.4, 1], [.42, .74]]; })(),
        silhouette: [[.5, 0], [.6, .03], [.64, .12], [.6, .22], [.56, .26], [.8, .3], [.9, .36], [.98, .62], [.9, .64], [.82, .42], [.78, .42], [.78, .62], [.72, 1], [.56, 1], [.52, .66], [.48, .66], [.44, 1], [.28, 1], [.22, .62], [.22, .42], [.18, .42], [.1, .64], [.02, .62], [.1, .36], [.2, .3], [.44, .26], [.4, .22], [.36, .12], [.4, .03]],
    };
    function sfPoly(o, S) {
        const sh = o.shape || 'sapin', P40 = ext.diagramPlus40b;
        if (UNIT_SHAPES[sh] || !P40?.shapePoly) { const p = UNIT_SHAPES[sh] || UNIT_SHAPES.arbre; return p.map(([x, y]) => [x * S * .8 + S * .1, y * S]); }
        const map = {sapin: 'tree', coeur: 'heart', maison: 'house', custom: 'custom'};
        if (sh === 'custom' && !P40.pathPts(o.path)) return null;
        return P40.shapePoly({shape: map[sh] || 'tree', path: o.path}, S);
    }
    /** des places dans le polygone, en quinconce, pour n unités (du bas vers le haut) */
    function packIn(P, n) {
        const area = polyArea(P); if (!n || !(area > 0)) return {pts: [], d: 0};
        const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        let d = Math.sqrt(area / n) * 1.02;
        for (let k = 0; k < 60; k++) {
            const pts = []; for (let y = y1 - d * .5, row = 0; y > y0; y -= d * .866, row++) for (let x = x0 + d * .5 + (row % 2 ? d * .5 : 0); x < x1; x += d) if (inPoly(P, x, y)) pts.push([x, y]);
            if (pts.length >= n) return {pts: pts.slice(0, n), d};
            d *= .95;
        }
        return {pts: [], d};
    }
    function sfBins(spec, units) {
        const o = spec.o || {}, named = String(o.cats || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, 16);
        if (named.length) return {labels: named, of: u => { const c = String(u.cat).trim(), i = /^\d{1,2}$/.test(c) ? Number(c) : named.indexOf(c); return i >= 0 && i < named.length ? i : -1; }};
        const vals = [...new Set(units.map(u => String(u.cat).trim()).filter(Boolean))];
        if (vals.every(v => ok(Number(v)))) vals.sort((a, b) => Number(a) - Number(b));
        const labels = vals.slice(0, 16); return {labels, of: u => labels.indexOf(String(u.cat).trim())};
    }
    function shapeFall(spec, W, fs) {
        const o = spec.o || {}, all = rowsOf(spec, 'rows', 20000), over = all.length > SF_MAX;
        const units = all.slice(0, SF_MAX).map((r, i) => ({label: str(r.label, 100), y: num(r.year), cat: str(r.cat, 60), hit: /^(1|oui|yes|x|vrai|true)$/i.test(str(r.hit, 8)), ref: r.ref, i}));
        if (!units.length) return empty(W, fs, 'Ajoute des lignes : un nom, une année et une case (la catégorie où il tombe).');
        const panels = ['shape', 'fall'].includes(o.panels) ? o.panels : 'both', bins = sfBins(spec, units), binCol = b => (b >= 0 ? pick(spec, b, '') : '#9aa3ad');
        units.forEach(u => { u.b = bins.of(u); });
        const bright = o.bright || (units.some(u => u.hit) ? 'hit' : ''), byear = num(o.brightYear), bcat = String(o.brightCat || '').trim();
        const isBright = u => (bright === 'hit' ? u.hit : bright === 'cat' ? (bcat !== '' && (bins.labels[u.b] === bcat || String(u.cat) === bcat)) : bright === 'after' ? ok(byear) && ok(u.y) && u.y >= byear : true);
        const side = panels === 'both' && W >= 640, wS = panels === 'fall' ? 0 : side ? W * .4 : W, wF = panels === 'shape' ? 0 : side ? W - wS - fs : W;
        let svg = '', hS = 0, hF = 0;
        if (panels !== 'fall') {
            const S = Math.min(wS - fs, side ? 520 : 460), P = sfPoly(o, S);
            if (!P) svg += T(wS / 2, fs * 2, i18n('Le tracé de la forme n’est pas lisible : colle un chemin SVG (« M 0 0 L 10 0 … Z »).'), {size: fs * .75, fill: '#b00000'});
            else {
                const ox = (wS - S) / 2, sorted = [...units].sort((a, b) => (ok(a.y) ? a.y : 1e9) - (ok(b.y) ? b.y : 1e9) || a.i - b.i), pk = packIn(P, sorted.length), rr = Math.max(.6, pk.d * .42), pale = color(o.paleColor, '');
                svg += `<path d="${pathOf(P.map(([x, y]) => [x + ox, y]))}" fill="none" stroke="${INK}" stroke-opacity=".35" stroke-width="1"/>`;
                svg += `<g data-sf-shape="${pk.pts.length}">` + pk.pts.map((p, k) => { const u = sorted[k], c = panels === 'both' ? binCol(u.b) : color(o.brightColor, '#d62728'), on = isBright(u);
                    return `<circle data-sf-unit="${on ? 1 : 0}"${refAttr(u)} cx="${r1(p[0] + ox)}" cy="${r1(p[1])}" r="${r2(rr)}" fill="${on ? c : pale || mix(c, '#ffffff', .78)}">${tip(`${u.label}${ok(u.y) ? ' · ' + u.y : ''}${bins.labels[u.b] ? ' · ' + bins.labels[u.b] : ''}`)}</circle>`; }).join('') + '</g>';
                if (pk.pts.length < sorted.length) svg += T(wS / 2, S + fs, i18n('Trop d’unités pour cette forme à cette taille.'), {size: fs * .7, fill: MUTED});
                hS = S + fs * 1.6;
            }
        }
        if (panels !== 'shape') {
            const fx = side ? wS + fs : 0, fy = side ? 0 : hS, ys = units.map(u => u.y).filter(ok), nb = bins.labels.length;
            if (!ys.length || !nb) svg += T(fx + wF / 2, fy + fs * 2, i18n('Pour la chute : une année et une case à chaque ligne.'), {size: fs * .8, fill: MUTED});
            else {
                const a = Math.min(...ys), b = Math.max(...ys), m = fs * 1.2, x = v => fx + m + (b > a ? (v - a) / (b - a) : .5) * (wF - 2 * m), yTop = fy + fs * 1.6, hFall = clamp(wF * .55, 160, 420), yBot = yTop + hFall, bw = (wF - 2 * m) / nb, bx = i => fx + m + bw * (i + .5);
                const fallen = units.filter(u => ok(u.y) && u.b >= 0), cnt = new Array(nb).fill(0); fallen.forEach(u => { cnt[u.b]++; });
                const L = L17.H.yearAxis ? L17.H.yearAxis(a, b, x, yTop, fs) : '';
                const op = clamp(5 / Math.sqrt(fallen.length || 1), .04, .6), jit = (u, k) => ((hashN(u.label + k) % 1000) / 1000 - .5) * bw * .7;
                svg += `<g data-sf-fall="${fallen.length}" fill="none">` + fallen.map((u, k) => { const x0 = x(u.y), x1 = bx(u.b) + jit(u, k), ym = (yTop + yBot) / 2; return `<path d="M${r1(x0)} ${r1(yTop)}C${r1(x0)} ${r1(ym)} ${r1(x1)} ${r1(ym)} ${r1(x1)} ${r1(yBot)}" stroke="${binCol(u.b)}" stroke-opacity="${r2(op)}" stroke-width="1"/>`; }).join('') + '</g>';
                svg += L.replace(/<text /g, '<text dy="-1.6em" ');
                const mx = Math.max(1, ...cnt), bh = fs * 3.2;
                bins.labels.forEach((l, i) => { const h = Math.max(1, cnt[i] / mx * bh), xx = bx(i) - bw * .38;
                    svg += `<g data-sf-bin="${i}" data-n="${cnt[i]}"><rect x="${r1(xx)}" y="${r1(yBot)}" width="${r1(bw * .76)}" height="${r1(h)}" fill="${binCol(i)}" stroke="${INK}" stroke-width=".8"/>${T(bx(i), yBot + bh + fs * .7, fmt(cnt[i], 0), {size: fs * .95, weight: 800})}${T(bx(i), yBot + bh + fs * 1.75, cut(l, bw * .96, fs * .68), {size: fs * .68, fill: MUTED})}</g>`; });
                const lost = units.length - fallen.length;
                hF = (yBot - fy) + bh + fs * 2.6;
                if (lost) { svg += T(fx + wF / 2, fy + hF, i18n('{n} sans année ou sans case : pas dans la chute.', {n: String(lost)}), {size: fs * .66, fill: MUTED, italic: true}); hF += fs; }
            }
        }
        let h = side ? Math.max(hS, hF) : hS + hF;
        if (over) { h += fs; svg += T(W / 2, h, i18n('{t} unités : les {n} premières seulement, pour que le dessin reste lisible.', {t: String(all.length), n: String(SF_MAX)}), {size: fs * .7, fill: MUTED, italic: true}); h += fs * .6; }
        return {h: h + fs * .4, svg, legend: legendOf(bins.labels.map((l, i) => [l, binCol(i)])), desc: i18n('Forme et chute : {n} unités, {b} cases.', {n: String(units.length), b: String(bins.labels.length)})};
    }
    const sampleFall = () => {
        const F = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'Louis', 'Catherine', 'Joseph', 'Louise', 'Paul', 'Marguerite'], S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], rows = [];
        for (let i = 0; i < 64; i++) { const y = 1700 + Math.round(i * 3.4), age = [2, 34, 58, 81, 66, 12, 47, 73][i % 8]; rows.push({label: `${F[i % F.length]} ${S[i % S.length]}`, year: String(y), cat: String(age < 5 ? 0 : age < 40 ? 1 : age < 70 ? 2 : 3), hit: age >= 70 ? 'oui' : ''}); }
        return {o: {title: i18n('Nos ancêtres : de leur naissance à l’âge de leur mort (exemple inventé)'), cats: ['Moins de 5 ans', '5 à 40 ans', '40 à 70 ans', 'Plus de 70 ans'].map(x => i18n(x)).join('|'), shape: 'sapin'}, rows};
    };
    const SF_SRC = {
        ancestors: {title: 'Mes ancêtres : de leur naissance à l’âge de leur mort', cats: 'Moins de 5 ans|5 à 40 ans|40 à 70 ans|Plus de 70 ans', o: {shape: 'arbre', bright: 'cat', brightCat: 'Plus de 70 ans'}},
        marriages: {title: 'Les mariages : de leur année à leur saison', cats: 'Hiver|Printemps|Été|Automne', o: {shape: 'coeur'}},
        births: {title: 'Les naissances : de leur année à leur saison', cats: 'Hiver|Printemps|Été|Automne', o: {shape: 'silhouette', bright: 'cat', brightCat: 'Hiver'}},
        noel: {title: 'Les Noëls de la famille (allumés : du 24 au 26 décembre)', cats: 'Naissance|Mariage|Décès', o: {shape: 'sapin', bright: 'hit'}},
    };
    async function fallFrom(spec, key) {
        const r = await apiTab('sf', {src: key}), rows = r?.rows || [], S = SF_SRC[key];
        if (!rows.length) throw new Error(i18n(key === 'ancestors' ? 'Aucun ancêtre avec une naissance et un décès datés.' : 'Aucune date au jour près dans ta base.'));
        const o = {...(spec.o || {}), ...S.o, cats: S.cats.split('|').map(x => i18n(x)).join('|'), title: i18n(S.title), ...(S.o.brightCat ? {brightCat: i18n(S.o.brightCat)} : {})};
        if (key === 'ancestors' && r.scope === 'all') o.subtitle = i18n('Moins de 5 ancêtres datés : toutes les personnes de la base.');
        if (r.total > SF_MAX) o.subtitle = i18n('{t} unités : les {n} premières seulement.', {t: String(r.total), n: String(SF_MAX)});
        return {...spec, rows: rows.map(x => ({label: x.label, year: String(x.year), cat: String(x.cat), hit: x.hit ? 'oui' : '', ...(x.ref ? {ref: x.ref} : {})})), o};
    }

    /* ═════════ Le catalogue ═════════ */
    function afterDraw(prev, api) {
        try { layoutButton(prev, api); } catch (_) {}
        const svg = prev?.querySelector?.('svg'); if (!svg || svg.__dtab) return; svg.__dtab = true;
        svg.addEventListener('click', e => { if (kiosk()) return; const g = e.target.closest?.('[data-dtab-ref]'); if (!g) return; const id = Number(g.dataset.dtabRef); if (!(id > 0)) return;
            e.preventDefault(); e.stopPropagation(); document.querySelectorAll('dialog[open]').forEach(d => { if (d.contains(g)) { try { d.close(); } catch (_) {} } }); A()?.openPersonById?.(id); });
    }
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout], [data-l18b-layout], [data-l18c-layout], [data-dtab-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.dtabLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : R.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }
    const NEW = {
        voronoinest: {icon: '⬡', label: 'Le cercle en alvéoles (mosaïque à plusieurs niveaux)', group: 'Chiffres', render: voronoiNest, sample: sampleNest,
            help: 'Un cercle découpé en alvéoles : d’abord les grands groupes (bords épais), puis leurs sous-groupes, puis chaque élément ; l’aire de chaque alvéole suit sa valeur. Pour les noms et leurs branches, les métiers par secteur, les lieux (pays › département › commune) ou les sources par sorte.',
            grids: [{key: 'rows', label: 'Les éléments', cols: [C('group', 'Groupe'), C('sub', 'Sous-groupe (facultatif)'), C('name', 'Nom'), C('value', 'Valeur', 'number')]}],
            options: [C('shape', 'Forme', 'select', {choices: [['circle', 'Cercle'], ['square', 'Carré'], ['hexagon', 'Hexagone']], def: 'circle'}),
                PC('shape', {circle: ['Le plus beau, comme une rosace', 'Des coins de page vides'], square: ['Remplit la page, se range bien', 'Moins original'], hexagon: ['Original, comme une ruche', 'Pointes étroites : petits noms coupés']}, 'circle'),
                C('labels', 'Noms', 'select', {choices: [['', 'Groupes et grandes alvéoles'], ['groups', 'Les groupes seulement'], ['none', 'Aucun']]}),
                PC('labels', {'': ['On lit tout ce qui tient', 'Chargé quand il y a beaucoup d’éléments'], groups: ['Très lisible de loin', 'Le détail se lit au survol'], none: ['Le dessin seul, pour une affiche', 'Il faut la légende pour comprendre']}),
                C('colorBy', 'Couleurs', 'select', {choices: [['', 'Une par groupe'], ['sub', 'Une par sous-groupe']]}),
                PC('colorBy', {'': ['Les grands groupes sautent aux yeux', 'Les sous-groupes se lisent aux traits'], sub: ['Chaque branche a sa couleur', 'Plus de couleurs, moins calme']}),
                ADV, ...advd([C('border', 'Épaisseur des bords des groupes', 'range', {min: 1, max: 8, step: .5, def: 3}), PC('border', {'*': ['Les groupes se voient de loin', 'Trop épais : mange les petites alvéoles']}),
                    C('maxIt', 'Justesse des aires (tours de calcul)', 'range', {min: 50, max: 600, step: 25, def: 300}), PC('maxIt', {'*': ['Plus de tours : des aires plus justes', 'Plus lent avec beaucoup d’éléments']}),
                    C('lineColor', 'Couleur des traits fins', 'color', {def: '#ffffff'}), C('borderColor', 'Couleur des bords', 'color', {def: '#1d1d1f'}), PALETTE_OPT])]},
        stripedrank: {icon: '🏁', label: 'Classement strié (une rayure par unité)', group: 'Chiffres', render: stripedRank, sample: sampleRank,
            help: 'Un classement d’au plus 25 personnes : le portrait (seulement quand il est permis, sinon l’initiale), le nom et les dates, puis une barre faite d’une rayure par unité (une année de vie, un enfant, une source) colorée par une seconde valeur ; à droite l’étendue et la moyenne (point rouge). Un clic ouvre la fiche.',
            grids: [{key: 'rows', label: 'Les lignes', cols: [C('name', 'Nom'), C('dates', 'Dates'), C('value', 'Valeur (classement)', 'number'), C('units', 'Rayures : une valeur par unité, séparées par des espaces'), C('right', 'À droite : des nombres (étendue et moyenne)'), C('photo', 'Portrait (image, facultatif)')]}],
            options: [C('photos', 'Portraits', 'check', {def: true}), PC('photos', {1: ['Des visages : on reconnaît tout de suite', 'Seulement les fiches montrables (jamais un vivant ni une fiche confidentielle)'], 0: ['Plus sobre, plus léger', 'Moins vivant']}, '1'),
                C('right', 'Étendue et moyenne à droite', 'check', {def: true}), PC('right', {1: ['La moyenne se compare d’un coup d’œil', 'Prend un quart de la largeur'], 0: ['Des barres plus longues', 'On perd la comparaison']}, '1'),
                C('sort', 'Ordre', 'select', {choices: [['', 'Le plus grand en haut'], ['table', 'Comme le tableau']]}), PC('sort', {'': ['Un vrai classement', 'L’ordre du tableau est oublié'], table: ['Tu choisis l’ordre', 'Ce n’est plus un classement']}),
                ADV, ...advd([C('unitLabel', 'Ce que montre une rayure'), C('colorLabel', 'Ce que dit la couleur'), C('rightLabel', 'Titre de la partie droite'),
                    C('lowColor', 'Couleur : petite valeur', 'color', {def: '#d8e8f5'}), C('highColor', 'Couleur : grande valeur', 'color', {def: '#08306b'}), C('rowH', 'Hauteur des lignes', 'range', {min: 18, max: 60, def: 32}), PC('rowH', {'*': ['Plus haut : des portraits plus grands', 'Moins de lignes par page']}), PALETTE_OPT])]},
        shapefall: {icon: '🎄', label: 'Forme et chute (unités rangées dans une forme, puis qui tombent dans leur case)', group: 'Chiffres', render: shapeFall, sample: sampleFall,
            help: 'Deux panneaux, chacun facultatif : les unités (des personnes, des mariages…) rangées dans une forme — sapin, arbre, cœur, maison, silhouette ou ton propre tracé — avec celles qui répondent à une condition allumées ; puis chaque unité tombe de son année vers sa case, et le compte s’écrit sous chaque case.',
            grids: [{key: 'rows', label: 'Les unités', cols: [C('label', 'Nom'), C('year', 'Année', 'number'), C('cat', 'Case (catégorie)'), C('hit', 'Allumée (oui)')]}],
            options: [C('panels', 'Panneaux', 'select', {choices: [['both', 'La forme et la chute'], ['shape', 'La forme seulement'], ['fall', 'La chute seulement']], def: 'both'}),
                PC('panels', {both: ['L’histoire complète', 'Plus haut, à imprimer en grand'], shape: ['Une image forte pour une affiche', 'On ne voit pas les comptes'], fall: ['Les comptes se lisent tout de suite', 'Moins décoratif']}, 'both'),
                C('shape', 'Forme', 'select', {choices: [['sapin', 'Sapin'], ['arbre', 'Arbre'], ['coeur', 'Cœur'], ['maison', 'Maison'], ['silhouette', 'Silhouette'], ['custom', 'Mon tracé (chemin SVG)']], def: 'sapin', when: s => s.o?.panels !== 'fall'}),
                PC('shape', {sapin: ['Parfait pour Noël et les arbres', 'Pointe étroite en haut'], arbre: ['Un arbre de famille', 'Tronc étroit'], coeur: ['Pour les mariages', 'Creux en haut'], maison: ['Pour un foyer, une ferme', 'Toit pointu'], silhouette: ['Une personne : parlant', 'Bras et jambes étroits'], custom: ['N’importe quelle forme', 'Il faut un chemin SVG']}, 'sapin', s => s.o?.panels !== 'fall'),
                C('path', 'Mon tracé (chemin SVG : M … Z)', 'text', {when: s => s.o?.shape === 'custom' && s.o?.panels !== 'fall'}),
                C('bright', SENS('Allumer', 'light-up'), 'select', {choices: [['', 'Toutes les unités'], ['hit', 'Celles marquées « oui »'], ['cat', 'Une case'], ['after', 'À partir d’une année']], when: s => s.o?.panels !== 'fall'}),
                PC('bright', {'': ['Toutes en couleur', 'Rien ne ressort'], hit: ['Tu choisis ligne par ligne', 'Il faut remplir la colonne'], cat: ['Une case ressort dans la forme', 'Une seule case à la fois'], after: ['Montre une époque', 'Les sans-année restent pâles']}, '', s => s.o?.panels !== 'fall'),
                C('brightCat', 'La case à allumer', 'text', {when: s => s.o?.bright === 'cat'}), C('brightYear', 'À partir de l’année', 'number', {when: s => s.o?.bright === 'after'}),
                ADV, ...advd([C('cats', 'Noms des cases, dans l’ordre (séparés par |)'), PC('cats', {'*': ['Tu fixes l’ordre et les noms', 'Une case absente du tableau reste vide']}),
                    C('brightColor', 'Couleur des unités allumées (forme seule)', 'color', {def: '#d62728'}), C('paleColor', 'Couleur des unités pâles', 'color', {def: ''}), PALETTE_OPT])]},
    };
    const APPS = {
        voronoinest: [['names', '⬡ Les noms → les branches → les personnes', nestFrom], ['trades', '⬡ Les métiers (secteur → métier)', nestFrom], ['places', '⬡ Les lieux (pays → département → commune)', nestFrom], ['sources', '⬡ Les sources (sorte → source)', nestFrom]],
        stripedrank: [['longest', '🏁 Les plus longues vies', rankFrom], ['prolific', '🏁 Les familles les plus nombreuses', rankFrom], ['documented', '🏁 Les mieux documentés', rankFrom]],
        shapefall: [['ancestors', '🎄 Mes ancêtres : naissance → âge au décès', fallFrom], ['marriages', '🎄 Les mariages : année → saison', fallFrom], ['births', '🎄 Les naissances : année → saison', fallFrom], ['noel', '🎄 Les Noëls de la famille', fallFrom]],
    };
    const MULTI_WHY = {
        voronoinest: 'Une seule valeur par alvéole : c’est l’aire. Pour comparer, ajoute des groupes ou des sous-groupes.',
        stripedrank: 'Chaque ligne a déjà trois mesures (le rang, la couleur des rayures, l’étendue) : une donnée de plus n’aurait pas où se dessiner.',
        shapefall: 'Des unités, une par ligne, qui tombent chacune dans sa case : pas une série de chiffres à laquelle en ajouter une autre.',
    };
    Object.entries(NEW).forEach(([k, kind]) => {
        Object.assign(kind, {multi: false, multiWhy: MULTI_WHY[k], vector: true, noCrit: true, app: L17.H.appOf(k, APPS[k] || []), afterDraw});
        if (!K[k]) K[k] = kind;
    });
    // 🌀 la spirale du temps garde son onglet « Depuis l'app » ; ces données-ci sont « tenues à jour » (resolveLive : spec.live.tree)
    if (K.spiral && !K.spiral.app) K.spiral.app = L17.H.appOf('spiral', [['births', '🌀 Les naissances au jour près (un tour par an)', spiralFrom], ['marriages', '🌀 Les mariages au jour près (un tour par an)', spiralFrom],
        ['events', '🌀 Naissances, mariages et décès (★ à Noël)', spiralFrom], ['photos', '🌀 Mes photos, heure par heure (dates EXIF)', spiralFrom], ['work', '🌀 Mes séances de recherche, heure par heure', spiralFrom]]);
    if (K.spiral && !K.spiral.afterDraw) K.spiral.afterDraw = afterDraw;
    const WORDS = [
        {rx: /cercle en alveoles|alveoles|voronoi (a|sur) plusieurs niveaux|mosaique hierarchique/, kind: 'voronoinest', first: true, reason: 'Le cercle en alvéoles.'},
        {rx: /classement strie|barres? striees?|rayures? par (annee|enfant|source)/, kind: 'stripedrank', first: true, reason: 'Un classement strié.'},
        {rx: /forme et chute|unites? dans (un|une) (sapin|forme|coeur)|tombent? dans (leur|des) cases?/, kind: 'shapefall', first: true, reason: 'Forme et chute.'},
    ];
    ext.diagramAssistantWords = [...WORDS, ...(ext.diagramAssistantWords || [])];

    /* ═════════════════════════ 🧩 L'affiche de données ═════════════════════════ */
    const SEASON_OF = m => (m === 12 || m <= 2 ? 0 : m <= 5 ? 1 : m <= 8 ? 2 : 3);
    const xmas = (m, d) => m === 12 && d >= 24 && d <= 26;
    let memo = null;
    /** les chiffres de la base (sans vivants ni fiches confidentielles), relus au plus toutes les 3 secondes (un « ↻ Mettre à jour » les relit vraiment) */
    async function facts(force = false) {
        if (!force && memo && Date.now() - memo.t < 3000) return memo.p;
        const p = (async () => { const [d, k] = await Promise.all([apiTab('dates'), apiTab('kpis')]); return {rows: d?.rows || [], lives: d?.lives || [], k: k || {}}; })();
        memo = {t: Date.now(), p}; p.catch(() => { memo = null; }); return p;
    }
    const pctS = (a, b) => (b ? `${fmt(a / b * 100, 0)} %` : '—');
    const nS = v => (ok(v) ? fmt(v, 0) : '—');
    const mostOf = (arr, n) => { const c = new Array(n).fill(0); arr.forEach(v => { c[v]++; }); const mx = Math.max(...c); return mx > 0 ? c.indexOf(mx) : -1; };
    /** les chiffres clés : la recette, jamais le nombre figé (recalculés à chaque « ↻ Mettre à jour ») */
    const KPIS = {
        winterPct: {label: 'des naissances tombent en hiver (déc. à févr.)', f: F => { const b = F.rows.filter(r => r[0] === 'b'); return pctS(b.filter(r => SEASON_OF(r[2]) === 0).length, b.length); }},
        birthsDated: {label: 'naissances datées au jour près', f: F => nS(F.rows.filter(r => r[0] === 'b').length)},
        topMonth: {label: 'le mois où l’on naît le plus', f: F => { const i = mostOf(F.rows.filter(r => r[0] === 'b').map(r => r[2] - 1), 12); return i < 0 ? '—' : i18n(MONTHS[i]); }},
        winterN: {label: 'naissances en hiver', f: F => nS(F.rows.filter(r => r[0] === 'b' && SEASON_OF(r[2]) === 0).length)},
        maxLife: {label: 'ans : la plus longue vie', f: F => (F.lives.length ? nS(Math.max(...F.lives.map(l => l[1]))) : '—')},
        meanLife: {label: 'ans : l’âge moyen au décès', f: F => (F.lives.length ? nS(F.lives.reduce((s, l) => s + l[1], 0) / F.lives.length) : '—')},
        over80: {label: 'vies de 80 ans et plus', f: F => nS(F.lives.filter(l => l[1] >= 80).length)},
        lives: {label: 'vies connues (naissance et décès)', f: F => nS(F.lives.length)},
        marrDated: {label: 'mariages datés au jour près', f: F => nS(F.rows.filter(r => r[0] === 'm').length)},
        topSeason: {label: 'la saison des mariages', f: F => { const i = mostOf(F.rows.filter(r => r[0] === 'm').map(r => SEASON_OF(r[2])), 4); return i < 0 ? '—' : i18n(SEASONS[i]); }},
        summerPct: {label: 'des mariages en été', f: F => { const m = F.rows.filter(r => r[0] === 'm'); return pctS(m.filter(r => SEASON_OF(r[2]) === 2).length, m.length); }},
        topMonthM: {label: 'le mois des mariages', f: F => { const i = mostOf(F.rows.filter(r => r[0] === 'm').map(r => r[2] - 1), 12); return i < 0 ? '—' : i18n(MONTHS[i]); }},
        xmasB: {label: 'naissances à Noël (24 au 26 déc.)', f: F => nS(F.rows.filter(r => r[0] === 'b' && xmas(r[2], r[3])).length)},
        xmasM: {label: 'mariages à Noël', f: F => nS(F.rows.filter(r => r[0] === 'm' && xmas(r[2], r[3])).length)},
        xmasD: {label: 'décès à Noël', f: F => nS(F.rows.filter(r => r[0] === 'd' && xmas(r[2], r[3])).length)},
        datedAll: {label: 'dates connues au jour près', f: F => nS(F.rows.length)},
        persons: {label: 'personnes (sans les vivants)', f: F => nS(F.k.persons)},
        families: {label: 'familles', f: F => nS(F.k.families)},
        places: {label: 'lieux', f: F => nS(F.k.places)},
        sources: {label: 'sources', f: F => nS(F.k.sources)},
        surnames: {label: 'noms de famille', f: F => nS(F.k.surnames)},
        span: {label: 'ans d’histoire', f: F => (ok(F.k.first) && ok(F.k.last) ? nS(F.k.last - F.k.first) : '—')},
    };
    const GENERIC_KPIS = ['persons', 'families', 'places', 'span', 'sources', 'surnames', 'lives', 'datedAll'];
    /** les phrases-titres : elles concluent (recalculées comme les chiffres) */
    const TITLES = {
        winter: F => { const b = F.rows.filter(r => r[0] === 'b'), w = b.filter(r => SEASON_OF(r[2]) === 0).length; if (b.length < 4) return i18n('Pas encore assez de naissances datées au jour près pour conclure.'); const p = w / b.length;
            return i18n(p > .27 ? '{p} des naissances tombent en hiver : plus que le quart attendu.' : p < .23 ? '{p} des naissances tombent en hiver : moins que le quart attendu.' : '{p} des naissances tombent en hiver : à peu près le quart attendu.', {p: pctS(w, b.length)}); },
        life: F => (F.lives.length < 2 ? i18n('Pas encore assez de vies connues (naissance et décès) pour conclure.') : i18n('La plus longue vie de la famille a duré {n} ans ; on mourait en moyenne à {m} ans.', {n: nS(Math.max(...F.lives.map(l => l[1]))), m: nS(F.lives.reduce((s, l) => s + l[1], 0) / F.lives.length)})),
        marr: F => { const m = F.rows.filter(r => r[0] === 'm'); if (m.length < 4) return i18n('Pas encore assez de mariages datés au jour près pour conclure.'); const i = mostOf(m.map(r => SEASON_OF(r[2])), 4);
            return i18n('On se marie surtout en {s} : {p} des mariages.', {s: i18n(SEASONS[i]).toLocaleLowerCase(), p: pctS(m.filter(r => SEASON_OF(r[2]) === i).length, m.length)}); },
        xmas: F => { const n = F.rows.filter(r => xmas(r[2], r[3])).length; return n ? i18n('{n} naissances, mariages ou décès de la famille sont tombés à Noël.', {n: nS(n)}) : i18n('Aucun événement daté de la famille n’est tombé à Noël (24 au 26 décembre).'); },
        base: F => (ok(F.k.first) && ok(F.k.last) ? i18n('{n} personnes et {f} familles, de {a} à {b}.', {n: nS(F.k.persons), f: nS(F.k.families), a: String(F.k.first), b: String(F.k.last)}) : i18n('{n} personnes et {f} familles dans ma base.', {n: nS(F.k.persons), f: nS(F.k.families)})),
    };
    const SUBJECTS = {
        hivers: {label: '❄️ Les hivers des naissances', title: 'winter', kpis: ['winterPct', 'winterN', 'birthsDated', 'topMonth'],
            dgs: [{kind: 'spiral', tree: 'births'}, {kind: 'shapefall', tree: 'births', o: {panels: 'fall'}}, {kind: 'voronoinest', tree: 'places'}],
            next: 'Et ensuite ? Regarde les naissances d’hiver de près : les actes de baptême du lendemain, les hivers rudes (🌦 météo d’autrefois), les mois de mariage neuf mois plus tôt.'},
        vies: {label: '⏳ Les plus longues vies', title: 'life', kpis: ['maxLife', 'meanLife', 'over80', 'lives'],
            dgs: [{kind: 'stripedrank', tree: 'longest'}, {kind: 'shapefall', tree: 'ancestors', o: {panels: 'fall'}}, {kind: 'voronoinest', tree: 'names'}],
            next: 'Et ensuite ? Cherche les actes de décès des plus âgés : un âge écrit à la louche (« environ 90 ans ») mérite d’être vérifié avec l’acte de baptême.'},
        mariages: {label: '💍 Les mariages par saison', title: 'marr', kpis: ['marrDated', 'topSeason', 'summerPct', 'topMonthM'],
            dgs: [{kind: 'shapefall', tree: 'marriages'}, {kind: 'spiral', tree: 'marriages'}, {kind: 'stripedrank', tree: 'prolific'}],
            next: 'Et ensuite ? Compare avec le calendrier d’autrefois : on évitait l’Avent et le Carême, et l’on se mariait après les moissons.'},
        noel: {label: '🎄 Les Noëls de la famille', title: 'xmas', kpis: ['xmasB', 'xmasM', 'xmasD', 'datedAll'],
            dgs: [{kind: 'shapefall', tree: 'noel'}, {kind: 'spiral', tree: 'events'}, {kind: 'stripedrank', tree: 'documented'}],
            next: 'Et ensuite ? Un enfant né à Noël s’appelle souvent Noël ou Noëlle : cherche ces prénoms dans ta base.'},
        mine: {label: '📊 Mes diagrammes enregistrés', title: 'base', kpis: ['persons', 'families', 'places', 'span'], dgs: null,
            next: 'Et ensuite ? Change un diagramme dans Graphiques : l’affiche suit (« ↻ Mettre à jour » dans l’atelier).'},
    };
    const LAYOUTS = {
        big2: {label: '1 grand + 2 petits', n: 3, boxes: [[0, 0, 1, .6], [0, .63, .485, .37], [.515, .63, .485, .37]], pc: ['Une idée forte, deux détails', 'Les petits restent petits']},
        side2: {label: '2 côte à côte', n: 2, boxes: [[0, 0, .485, 1], [.515, 0, .485, 1]], pc: ['Pour comparer deux choses', 'Des diagrammes étroits']},
        col3: {label: '3 en colonnes', n: 3, boxes: [[0, 0, .31, 1], [.345, 0, .31, 1], [.69, 0, .31, 1]], pc: ['Une histoire en trois temps', 'Colonnes très étroites']},
        grid4: {label: '4 en grille', n: 4, boxes: [[0, 0, .485, .485], [.515, 0, .485, .485], [0, .515, .485, .485], [.515, .515, .485, .485]], pc: ['Équilibré, tout se vaut', 'Rien ne ressort en premier']},
        big4: {label: '1 grand + 4 petits', n: 5, boxes: [[0, 0, 1, .55], [0, .58, .485, .2], [.515, .58, .485, .2], [0, .8, .485, .2], [.515, .8, .485, .2]], pc: ['Beaucoup d’information', 'Les petits sont vraiment petits']},
        free: {label: 'Libre', n: 0, boxes: [], pc: ['Tu places tout toi-même', 'Plus de travail ensuite dans l’atelier']},
    };
    const freeBoxes = n => Array.from({length: n}, (_, i) => { const rows = Math.ceil(n / 2), rH = 1 / rows; return [(i % 2) * .515, Math.floor(i / 2) * rH, n === 1 ? 1 : .485, rH * .95]; });
    const LOOKS = {dark: {name: 'Affiche sombre', paper: '#14171c', text: '#f2f2f2', soft: '#a9b0ba', accent: '#ffcc33', light: '#232831'}, light: {name: 'Affiche claire', paper: '#ffffff', text: '#111111', soft: '#6e6e73', accent: '#0066cc', light: '#e6f0fb'}};
    const lookOf = l => LOOKS[l] || LOOKS.light;

    /** le texte d'un objet dynamique de l'affiche (heritage-layout.js : dynHtmlOf → d.type === 'poster') */
    async function dynHtml(d) {
        const F = await facts(), L = lookOf(d.look);
        if (d.part === 'title') { const f = TITLES[SUBJECTS[d.subject]?.title || d.subject] || TITLES.base; return `<p data-ps="ps-title" style="text-align:left;font-size:24px;line-height:1.15;color:${L.text}">${esc(f(F))}</p>`; }
        if (d.part === 'source') return `<p data-ps="ps-caption" style="text-align:left;font-style:normal;color:${L.soft}">${esc(i18n('Source : ma base LCNDA ({n} personnes, sans les vivants ni les fiches confidentielles). Chiffres relus le {date}.', {n: nS(F.k.persons), date: new Date().toLocaleDateString()}))}</p>`;
        const key = d.kpi || SUBJECTS[d.subject]?.kpis?.[Number(d.i) || 0] || 'persons', K0 = KPIS[key] || KPIS.persons;
        return `<p data-ps="ps-title" style="text-align:left;font-size:26px;line-height:1.05;color:${L.accent}">${esc(K0.f(F))}</p><p data-ps="ps-caption" style="text-align:left;font-style:normal;color:${L.soft}">${esc(i18n(K0.label))}</p>`;
    }
    /** un diagramme d'un sujet : rempli dans la base, puis ENREGISTRÉ (Mes diagrammes) avec spec.live.tree → il suit les données */
    async function saveSubjectDiagram(dg, look) {
        const kind = K[dg.kind]; if (!kind?.app?.fill) throw new Error(i18n('Ce diagramme n’est pas disponible.'));
        const filled = await kind.app.fill({kind: dg.kind, o: {...(dg.o || {})}}, dg.tree);
        const {kind: k, ...rest} = {...filled, kind: dg.kind}; rest.o = {...(rest.o || {}), ...(dg.o || {})}; rest.live = {tree: dg.tree};
        if (look === 'dark') rest.o.palette = rest.o.palette || '';
        const r = await A().api('save_diagram', {}, {method: 'POST', body: {name: String(rest.o.title || i18n('Diagramme de l’affiche')).slice(0, 200), kind: k, spec: rest}});
        const id = Number(r?.result?.id || r?.id); if (!(id > 0)) throw new Error(i18n('Le diagramme n’a pas pu être enregistré.'));
        try { await ext.diagramsInternals?.list?.(true); } catch (_) {}
        return id;
    }
    /** un sujet tout prêt → le plan de l'affiche (les diagrammes sont enregistrés et liés) */
    async function planFromSubject(subject, {look = 'dark', ids = null, onStep = null} = {}) {
        const S = SUBJECTS[subject]; if (!S) throw new Error(i18n('Sujet inconnu.'));
        let dgIds = ids;
        if (!dgIds) { dgIds = []; for (const dg of S.dgs || []) { onStep?.(dgIds.length); try { dgIds.push(await saveSubjectDiagram(dg, look)); } catch (e) { dgIds.push({error: e.message || String(e)}); } } }
        return {subject, look, layout: 'big2', title: {auto: true}, kpis: S.kpis.map((k, i) => ({subject, i})), slots: dgIds.map(x => (typeof x === 'number' ? {type: 'saved', id: x} : {type: 'text', text: '⚠ ' + i18n('Diagramme non fait : {why}', {why: x?.error || '—'})})),
            next: i18n(S.next), source: true, link: false};
    }
    /** le plan → le document de l'atelier (un cadre LIÉ par diagramme ; chiffres, titre et source : objets dynamiques) */
    async function buildDoc(plan, {svgOf = null} = {}) {
        const Kt = ext.layoutKit; if (!Kt?.themeDoc) throw new Error(i18n('L’atelier de mise en page n’est pas disponible ici.'));
        const L = lookOf(plan.look), base = (Kt.THEMES || []).find(t => t.id === 'site') || (Kt.THEMES || [])[0] || {};
        const th = {...base, id: 'affiche-' + (plan.look === 'dark' ? 'sombre' : 'claire'), name: i18n(L.name), paper: L.paper, text: L.text, soft: L.soft, accent: L.accent, light: L.light, cover: 'center', ornament: ''};
        const doc = Kt.themeDoc(th, 'A4'), Wp = doc.page.w, Hp = doc.page.h, m = 12, cw = Wp - 2 * m, items = [], subj = plan.subject || '', look = plan.look === 'dark' ? 'dark' : 'light';
        doc.title = i18n('Affiche de données'); doc.masters = []; doc.page.paper = 'sw-paper';
        const svgFor = svgOf || (id => ext.diagramSvg?.(id));
        const svgSrc = svg => 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
        const shadow = {on: true, x: 1.2, y: 1.2, blur: 0, c: '#0066cc', o: 100};
        let y = m;
        // la phrase-titre : elle conclut (recette, recalculée) — ou le texte écrit par soi
        if (plan.title?.text) items.push(Kt.textItem({x: m, y, w: cw, h: 30, html: `<p data-ps="ps-title" style="text-align:left;font-size:24px;line-height:1.15;color:${L.text}">${esc(plan.title.text)}</p>`, name: i18n('Phrase-titre')}));
        else if (plan.title?.auto !== false) { const d = {type: 'poster', subject: subj || 'mine', part: 'title', look}; items.push({...Kt.textItem({x: m, y, w: cw, h: 30, html: await dynHtml(d).catch(() => '<p data-ps="ps-title"><br></p>'), name: i18n('Phrase-titre (suit les données)')}), dyn: d}); }
        y += 34;
        const kp = (plan.kpis || []).slice(0, 4);
        if (kp.length) { const gw = 4, kw = (cw - gw * (kp.length - 1)) / kp.length;
            for (let i = 0; i < kp.length; i++) { const x = m + i * (kw + gw), d = {type: 'poster', subject: kp[i].subject || subj || 'mine', part: 'kpi', i: Number(kp[i].i) || 0, ...(kp[i].kpi ? {kpi: kp[i].kpi} : {}), look};
                items.push(Kt.shapeItem('rect', {x, y, w: kw, h: 24, fill: 'sw-light', stroke: {c: '#000000', w: .6}, shadow, name: i18n('Carte de chiffre clé')}));
                items.push({...Kt.textItem({x: x + 2, y: y + 2, w: kw - 4, h: 20, html: await dynHtml(d).catch(() => '<p><br></p>'), name: i18n('Chiffre clé (suit les données)')}), dyn: d}); }
            y += 30; }
        const bottom = Hp - m - 26, area = [m, y, cw, bottom - y], slots = plan.slots || [];
        const lay = LAYOUTS[plan.layout] || LAYOUTS.big2, boxes = lay.n && slots.length <= lay.boxes.length ? lay.boxes : freeBoxes(slots.length);
        const out = {linked: 0, frozen: 0};
        for (let i = 0; i < slots.length; i++) {
            const s = slots[i], bx = boxes[i]; if (!bx) break;
            const x = area[0] + bx[0] * area[2], yy = area[1] + bx[1] * area[3], w = bx[2] * area[2], h = bx[3] * area[3];
            if (s.type === 'saved' && Number(s.id) > 0) {
                items.push(Kt.shapeItem('rect', {x, y: yy, w, h, fill: '#ffffff', stroke: {c: '#000000', w: .6}, shadow, name: i18n('Fond du diagramme')}));
                let svg = ''; try { svg = await svgFor(Number(s.id)); } catch (_) {}
                const fr = Kt.shapeItem('frame', {x: x + 2, y: yy + 2, w: w - 4, h: h - 4, fit: 'fit'});
                if (svg) { Object.assign(fr, {src: svgSrc(svg), srcName: i18n('Diagramme'), diagramId: Number(s.id), fill: 'none', name: i18n('Diagramme lié (suit les données)')}); out.linked++; }
                else { Object.assign(fr, {fill: 'none', name: i18n('⚠ Diagramme introuvable')}); out.frozen++; }
                items.push(fr);
            } else if (s.type === 'frozen' && s.svg) { // une copie figée : dite, pour qu'on la reconnaisse
                items.push(Kt.shapeItem('rect', {x, y: yy, w, h, fill: '#ffffff', stroke: {c: '#b00000', w: .8}, name: i18n('Fond du diagramme')}));
                const fr = Kt.shapeItem('frame', {x: x + 2, y: yy + 2, w: w - 4, h: h - 10, fit: 'fit'}); Object.assign(fr, {src: svgSrc(s.svg), fill: 'none', name: i18n('⚠ Copie figée (ne suit plus les données)')}); items.push(fr);
                items.push(Kt.textItem({x: x + 2, y: yy + h - 8, w: w - 4, h: 6, html: `<p data-ps="ps-caption" style="color:#b00000">${esc(i18n('⚠ Copie figée : ce diagramme ne suit plus les données.'))}</p>`, name: i18n('Mention copie figée')})); out.frozen++;
            } else if (s.type === 'kpi') {
                const keys = (Array.isArray(s.kpis) && s.kpis.length ? s.kpis : GENERIC_KPIS.slice(0, 4)).slice(0, 4), cols = w > 90 ? 2 : 1, rws = Math.ceil(keys.length / cols), kw = (w - 3 * (cols - 1)) / cols, kh = Math.min(26, (h - 3 * (rws - 1)) / rws);
                for (let j = 0; j < keys.length; j++) { const kx = x + (j % cols) * (kw + 3), ky = yy + Math.floor(j / cols) * (kh + 3), d = {type: 'poster', subject: 'mine', part: 'kpi', i: 0, kpi: keys[j], look};
                    items.push(Kt.shapeItem('rect', {x: kx, y: ky, w: kw, h: kh, fill: 'sw-light', stroke: {c: '#000000', w: .6}, shadow, name: i18n('Carte de chiffre clé')}));
                    items.push({...Kt.textItem({x: kx + 2, y: ky + 2, w: kw - 4, h: kh - 4, html: await dynHtml(d).catch(() => '<p><br></p>'), name: i18n('Chiffre clé (suit les données)')}), dyn: d}); }
            } else {
                items.push(Kt.textItem({x, y: yy, w, h, html: `<p data-ps="ps-body" style="color:${L.text}">${esc(s.text || i18n('Écris ici…'))}</p>`, name: i18n('Texte de l’affiche')}));
            }
        }
        if (plan.next) items.push(Kt.textItem({x: m, y: bottom + 2, w: cw, h: 14, html: `<p data-ps="ps-body" style="color:${L.text}">${esc(plan.next)}</p>`, name: i18n('Et ensuite ?')}));
        if (plan.source !== false) { const d = {type: 'poster', subject: subj || 'mine', part: 'source', look}; items.push({...Kt.textItem({x: m, y: Hp - m - 8, w: cw, h: 8, html: await dynHtml(d).catch(() => '<p><br></p>'), name: i18n('Source (suit les données)')}), dyn: d}); }
        doc.pages = [{id: Kt.nid('p'), master: '', items}];
        return {doc, ...out};
    }

    /* ─── les trois suites d'un diagramme de l'affiche : Dessin vectoriel (lié), Retouche (figée), Studio d'animation (suit) ─── */
    const ACTS = [['vector', '✒️ Retoucher dans le Dessin vectoriel (reste lié)'], ['image', '🖼 Retoucher en image'], ['anim', '🎞 Animer']];
    const actionsHtml = () => (kiosk() ? '' : `<div class="ly-row dtp-acts">${ACTS.map(([k, l]) => `<button type="button" class="button small secondary" data-dtp-act="${k}">${esc(i18n(l))}</button>`).join('')}</div><p class="ly-help">${esc(i18n('🖼 une retouche en image est une copie figée ; pour qu’elle suive, garde tes ajouts en calques par-dessus.'))}</p>`);
    async function act(what, id) {
        if (kiosk()) return;
        const I = ext.diagramsInternals, d = await I?.get?.(Number(id)); if (!d) return A()?.toast?.(i18n('Diagramme introuvable.'), 'error');
        const spec = await I.resolveLive(I.specOf(d));
        if (what === 'vector') { if (!ext.diagramCalques?.toVector) return A()?.toast?.(i18n('Le Dessin vectoriel n’est pas disponible ici.'), 'error'); return ext.diagramCalques.toVector(spec, {name: d.name, id: d.id, linked: true}); }
        if (what === 'anim') { if (!ext.openAnimStudio) return A()?.toast?.(i18n('Le Studio d’animation n’est pas disponible ici.'), 'error'); return ext.openAnimStudio({diagram: {spec: I.specOf(d), name: d.name, id: d.id}}); }
        if (what === 'image') { if (!ext.sendTo || !I.svgToCanvas) return A()?.toast?.(i18n('La retouche n’est pas disponible ici.'), 'error');
            const svg = R.svg(spec), cv = await I.svgToCanvas(svg, 2, '#ffffff'), blob = await new Promise(res => cv.toBlob(res, 'image/png'));
            A()?.toast?.(i18n('🖼 une retouche en image est une copie figée ; pour qu’elle suive, garde tes ajouts en calques par-dessus.'));
            return ext.sendTo('image', {blob}, {to: 'retouch', title: d.name}); }
    }

    /* ─── 👁 l'affiche vivante : les diagrammes dessinés en direct, liés entre eux si on veut (un clic filtre les autres) ─── */
    async function livePreview(plan) {
        const I = ext.diagramsInternals, L = lookOf(plan.look), dlg = document.createElement('dialog'); dlg.className = 'modal h-modal h-modal-wide dtp-live';
        const F = await facts().catch(() => null), S = SUBJECTS[plan.subject];
        const title = plan.title?.text || (F ? (TITLES[S?.title || 'base'] || TITLES.base)(F) : '');
        const kp = (plan.kpis || []).slice(0, 4).map(k => { const key = k.kpi || SUBJECTS[k.subject]?.kpis?.[k.i] || 'persons'; return F ? [KPIS[key].f(F), i18n(KPIS[key].label)] : ['—', '']; });
        dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">🧩 ${esc(i18n('AFFICHE DE DONNÉES'))}</span><h2>${esc(i18n('👁 Affiche vivante'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="dtp-sheet" data-dash="dtp" style="background:${L.paper};color:${L.text}"><h3 class="dtp-title">${esc(title)}</h3>${kp.length ? `<div class="dtp-kpis">${kp.map(([v, l]) => `<div class="dtp-kpi"><b style="color:${L.accent}">${esc(v)}</b><small>${esc(l)}</small></div>`).join('')}</div>` : ''}
            <div class="dtp-slots dtp-l-${esc(plan.layout || 'big2')}">${(plan.slots || []).map((s, i) => `<div class="dtp-slot" data-dtp-slot="${i}">${s.type === 'saved' ? `<div class="dtp-box" data-dtp-box="${Number(s.id)}"></div>${actionsHtml().replace(/data-dtp-act="/g, `data-dtp-id="${Number(s.id)}" data-dtp-act="`)}` : s.type === 'text' ? `<p>${esc(s.text || '')}</p>` : ''}</div>`).join('')}</div>
            ${plan.next ? `<p class="dtp-next">${esc(plan.next)}</p>` : ''}</div>
            <p class="ly-help">${esc(i18n('Ici les diagrammes sont dessinés en direct. Liés, un clic sur une barre ou une part filtre les autres (ceux qui ont une colonne « Nom ») ; dans l’atelier, ils restent des images liées.'))}</p>
            <div class="modal-actions"><label class="check-row"><input type="checkbox" data-dtp-link${plan.link ? ' checked' : ''}> ${esc(i18n('🔗 Relier ce diagramme aux autres de la même page'))}</label><span class="spacer"></span><button type="button" class="button secondary" data-x>${esc(i18n('Fermer'))}</button></div>`;
        document.body.appendChild(dlg);
        const draw = async () => {
            for (const box of dlg.querySelectorAll('[data-dtp-box]')) {
                try { const d = await I.get(Number(box.dataset.dtpBox)); if (!d) { box.textContent = i18n('Diagramme introuvable.'); continue; }
                    const spec = await I.resolveLive(I.specOf(d)); if (plan.link) spec.o = {...(spec.o || {}), p3: {...(spec.o?.p3 || {}), link: true}};
                    box.innerHTML = R.svg(spec); ext.diagramPersoPlus3?.posed?.(box, spec); } catch (e) { box.textContent = e.message || String(e); }
            }
        };
        dlg.addEventListener('click', e => { if (e.target.closest('[data-x]')) { dlg.close(); return; } const b = e.target.closest('[data-dtp-act]'); if (b) act(b.dataset.dtpAct, Number(b.dataset.dtpId)).catch(err => A()?.toast?.(err.message || String(err), 'error')); });
        dlg.addEventListener('change', e => { if (e.target.matches('[data-dtp-link]')) { plan.link = e.target.checked; draw(); } });
        dlg.addEventListener('close', () => dlg.remove());
        dlg.showModal(); await draw();
        return dlg;
    }

    /* ─── le style de l'assistant et de l'affiche vivante : bords noirs nets, coins carrés, ombre bleue décalée ; rien ne déborde à 390 px ─── */
    if (hasDom && !document.getElementById('dtp-style') && document.head?.appendChild && document.createElement('style')?.setAttribute) {
        const st = document.createElement('style'); st.id = 'dtp-style';
        st.textContent = `.dtp-wiz .dtp-body, .dtp-live .dtp-sheet { display: grid; gap: .6rem; min-width: 0; }
.dtp-wiz label { display: grid; gap: .2rem; min-width: 0; } .dtp-wiz select, .dtp-wiz input[type=text] { max-width: 100%; min-width: 0; }
.dtp-need { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr)); gap: .6rem; }
.dtp-wiz .ly-tplbtn, .dtp-live .dtp-kpi, .dtp-live .dtp-box { border: 2px solid #000; border-radius: 0; box-shadow: 4px 4px 0 #0066cc; }
.dtp-slotlist { display: grid; gap: .4rem; margin: 0; padding-left: 1.4rem; } .dtp-slotlist li { display: flex; flex-wrap: wrap; gap: .3rem; align-items: center; min-width: 0; }
.dtp-slotbtns { display: inline-flex; gap: .2rem; margin-left: auto; } .dtab-pc { display: block; }
.dtp-live .dtp-sheet { padding: .8rem; border: 2px solid #000; border-radius: 0; overflow: hidden; } .dtp-live .dtp-title { margin: 0; overflow-wrap: anywhere; }
.dtp-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr)); gap: .5rem; }
.dtp-kpi { display: grid; padding: .4rem .5rem; background: rgba(127,127,127,.12); } .dtp-kpi b { font-size: 1.5rem; line-height: 1.1; } .dtp-kpi small { overflow-wrap: anywhere; }
.dtp-slots { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 260px), 1fr)); gap: .6rem; min-width: 0; }
.dtp-slots.dtp-l-big2 > :first-child, .dtp-slots.dtp-l-big4 > :first-child { grid-column: 1 / -1; }
.dtp-slot { display: grid; gap: .3rem; min-width: 0; } .dtp-box { background: #fff; color: #111; min-width: 0; overflow: hidden; } .dtp-box svg { display: block; width: 100%; height: auto; }
.dtp-acts { display: flex; flex-wrap: wrap; gap: .3rem; } .dtp-next { margin: 0; overflow-wrap: anywhere; }`;
        document.head.appendChild(st);
    }
    /* ─── l'assistant : « De quoi as-tu besoin ? » ─── */
    function wizard(onSaved = null) {
        if (kiosk()) { A()?.toast?.(i18n('En consultation, rien ne peut être créé.'), 'error'); return null; }
        const st = {step: 'need', subject: 'hivers', look: 'dark', layout: 'grid4', titleText: '', autoTitle: true, kpis: ['persons', 'families', 'places', 'span'], nk: 4,
            slots: [{type: 'saved', id: 0}, {type: 'saved', id: 0}, {type: 'kpi'}, {type: 'text', text: ''}], link: false, busy: ''};
        const dlg = document.createElement('dialog'); dlg.className = 'modal h-modal h-modal-wide dtp-wiz'; document.body.appendChild(dlg);
        let names = new Map();
        const loadNames = async () => { try { const l = await ext.diagramsInternals?.list?.(true); names = new Map((l || []).map(d => [d.id, d.name])); } catch (_) {} };
        const SLOT_T = [['saved', '📊 Un diagramme enregistré'], ['new', '＋ Un nouveau diagramme'], ['kpi', '🔢 Des chiffres clés'], ['text', '✎ Un texte']];
        const opt = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}"${String(v) === String(k) ? ' selected' : ''}>${esc(i18n(l))}</option>`).join('');
        const lookRow = () => `<label>${esc(i18n('Thème'))}<select data-w="look">${opt([['dark', '🌙 Sombre'], ['light', '☀️ Clair']], st.look)}</select></label>${pcLine(st.look === 'dark' ? 'Frappant à l’écran' : 'Économe en encre, se lit partout', st.look === 'dark' ? 'Gourmand en encre à l’impression' : 'Moins spectaculaire à l’écran')}`;
        const paint = () => {
            let body = '';
            if (st.step === 'need') body = `<h3>${esc(i18n('De quoi as-tu besoin ?'))}</h3><div class="dtp-need"><button type="button" class="ly-tplbtn" data-go="subject"><b>${esc(i18n('🧩 Un sujet tout prêt'))}</b><small>${esc(i18n('L’affiche se compose seule : phrase-titre, 4 chiffres clés, 1 grand diagramme, 2 petits, « Et ensuite ? » et la source.'))}</small></button>
                <button type="button" class="ly-tplbtn" data-go="compose"><b>${esc(i18n('✎ Je compose moi-même'))}</b><small>${esc(i18n('Je choisis la mise en page, puis pour chaque case : un diagramme enregistré, un nouveau, des chiffres clés ou un texte.'))}</small></button></div>`;
            else if (st.step === 'subject') body = `<h3>${esc(i18n('🧩 Un sujet tout prêt'))}</h3><div class="dtp-subjects">${Object.entries(SUBJECTS).map(([k, s]) => `<label class="check-row"><input type="radio" name="dtp-subj" value="${k}"${st.subject === k ? ' checked' : ''}> ${esc(i18n(s.label))}</label>`).join('')}</div>${lookRow()}
                <p class="ly-help">${esc(i18n('Les diagrammes sont enregistrés dans Mes diagrammes et posés LIÉS : ils suivent les données, comme les chiffres et la phrase-titre (« ↻ Mettre à jour » dans l’atelier).'))}</p>`;
            else {
                body = `<h3>${esc(i18n('✎ Je compose moi-même'))}</h3><label>${esc(i18n('Mise en page'))}<select data-w="layout">${opt(Object.entries(LAYOUTS).map(([k, l]) => [k, l.label]), st.layout)}</select></label>${pcLine(...LAYOUTS[st.layout].pc)}
                    <ol class="dtp-slotlist">${st.slots.map((s, i) => `<li data-i="${i}"><select data-slot="${i}" aria-label="${esc(i18n('Case {n}', {n: String(i + 1)}))}">${opt(SLOT_T, s.type)}</select>
                        ${s.type === 'saved' ? `<button type="button" class="button small secondary" data-pick="${i}">${esc(s.id ? '📊 ' + (names.get(s.id) || i18n('Diagramme')) : i18n('Choisir…'))}</button>` : s.type === 'new' ? `<button type="button" class="button small secondary" data-newdg="${i}">${esc(s.id ? '📊 ' + (names.get(s.id) || '') : i18n('＋ Faire le diagramme…'))}</button>` : s.type === 'text' ? `<input type="text" data-text="${i}" value="${esc(s.text || '')}" placeholder="${esc(i18n('Écris ici…'))}">` : `<small class="muted">${esc(i18n('4 chiffres de la base, tenus à jour'))}</small>`}
                        <span class="dtp-slotbtns"><button type="button" class="icon-button" data-up="${i}" aria-label="${esc(i18n('Monter'))}"${i ? '' : ' disabled'}>↑</button><button type="button" class="icon-button" data-down="${i}" aria-label="${esc(i18n('Descendre'))}"${i < st.slots.length - 1 ? '' : ' disabled'}>↓</button><button type="button" class="icon-button" data-del="${i}" aria-label="${esc(i18n('Retirer la case'))}">×</button></span></li>`).join('')}</ol>
                    <button type="button" class="button small secondary" data-add>${esc(i18n('＋ Ajouter une case'))}</button>
                    <label>${esc(i18n('Phrase-titre'))}<input type="text" data-w="titleText" value="${esc(st.titleText)}" placeholder="${esc(i18n('Vide : une phrase faite avec les chiffres de la base'))}"></label>
                    <label>${esc(i18n('Chiffres clés en haut'))}<select data-w="nk">${opt([0, 1, 2, 3, 4].map(n => [n, String(n)]), st.nk)}</select></label>
                    ${Array.from({length: st.nk}, (_, j) => `<select data-kpi="${j}" aria-label="${esc(i18n('Chiffre clé {n}', {n: String(j + 1)}))}">${opt(Object.entries(KPIS).map(([k, x]) => [k, x.label]), st.kpis[j] || GENERIC_KPIS[j])}</select>`).join('')}
                    ${lookRow()}<label class="check-row"><input type="checkbox" data-w="link"${st.link ? ' checked' : ''}> ${esc(i18n('🔗 Relier ce diagramme aux autres de la même page'))}</label>${pcLine('Un clic dans un diagramme filtre les autres (affiche vivante)', 'Seulement pour les diagrammes qui ont une colonne « Nom »')}`;
            }
            dlg.innerHTML = `<div class="modal-head"><div><span class="eyebrow">📐 ${esc(i18n('MISE EN PAGE'))}</span><h2>${esc(i18n('🧩 Affiche de données'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
                <div class="dtp-body">${body}<p class="muted" data-msg aria-live="polite">${esc(st.busy)}</p></div>
                <div class="modal-actions">${st.step !== 'need' ? `<button type="button" class="button secondary" data-go="need">${esc(i18n('← Retour'))}</button>` : ''}<span class="spacer"></span>${st.step !== 'need' ? `<button type="button" class="button secondary" data-make="live"${st.busy ? ' disabled' : ''}>${esc(i18n('👁 Affiche vivante'))}</button><button type="button" class="button" data-make="doc"${st.busy ? ' disabled' : ''}>${esc(i18n('📐 Fabriquer l’affiche'))}</button>` : ''}</div>`;
        };
        const planOf = async () => {
            if (st.step === 'subject') return planFromSubject(st.subject, {look: st.look, ...(st.subject === 'mine' ? {ids: await pickSome()} : {}), onStep: n => { st.busy = i18n('Diagramme {n} sur 3…', {n: String(n + 1)}); const m = dlg.querySelector('[data-msg]'); if (m) m.textContent = st.busy; }});
            const slots = st.slots.map(s => (s.type === 'saved' || s.type === 'new' ? (s.id ? {type: 'saved', id: s.id} : {type: 'text', text: i18n('(case vide : choisis un diagramme dans l’atelier, « Insérer un diagramme » le met ici)')}) : s.type === 'kpi' ? {type: 'kpi', kpis: GENERIC_KPIS.slice(0, 4)} : {type: 'text', text: s.text || ''}));
            return {subject: 'mine', look: st.look, layout: st.layout, title: st.titleText.trim() ? {text: st.titleText.trim()} : {auto: true}, kpis: st.kpis.slice(0, st.nk).map(k => ({kpi: k})), slots, next: '', source: true, link: st.link};
        };
        const pickSome = async () => { const ids = []; for (let i = 0; i < 3; i++) { const id = await ext.pickDiagram?.({title: i18n('Diagramme {n} sur 3 de l’affiche', {n: String(i + 1)})}); if (!id) break; ids.push(id); } if (!ids.length) throw new Error(i18n('Aucun diagramme choisi.')); return ids; };
        dlg.addEventListener('click', async e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            try {
                if (d.x !== undefined) return dlg.close();
                if (d.go) { st.step = d.go; if (d.go === 'compose') await loadNames(); return paint(); }
                if (d.pick) { const id = await ext.pickDiagram?.({title: i18n('Choisir un diagramme pour l’affiche')}); if (id) { st.slots[+d.pick].id = id; await loadNames(); } return paint(); }
                if (d.newdg) { const id = await new Promise(res => { const I = ext.diagramsInternals; if (!I?.openEditor) return res(null); Promise.resolve(I.openEditor(null, {onSave: x => res(x), onClose: () => res(null)})).then(v => { if (!v) res(null); }, () => res(null)); }); if (id) { st.slots[+d.newdg].id = Number(id); await loadNames(); } if (!dlg.open) dlg.showModal(); return paint(); }
                if (d.up) { const i = +d.up; [st.slots[i - 1], st.slots[i]] = [st.slots[i], st.slots[i - 1]]; return paint(); }
                if (d.down) { const i = +d.down; [st.slots[i + 1], st.slots[i]] = [st.slots[i], st.slots[i + 1]]; return paint(); }
                if (d.del) { st.slots.splice(+d.del, 1); return paint(); }
                if (d.add !== undefined) { st.slots.push({type: 'text', text: ''}); if (LAYOUTS[st.layout].n && st.slots.length > LAYOUTS[st.layout].n) st.layout = 'free'; return paint(); }
                if (d.make) {
                    st.busy = i18n('Je prépare l’affiche…'); paint(); const plan = await planOf();
                    if (d.make === 'live') { st.busy = ''; paint(); return livePreview(plan); }
                    const r = await buildDoc(plan); st.busy = ''; dlg.close();
                    await ext.layoutKit.openEditor({id: 0, name: i18n('Affiche de données'), doc: r.doc, onSaved});
                    A()?.toast?.(i18n('🧩 Affiche prête : {n} diagrammes liés. Elle suit les données (« ↻ Mettre à jour ») ; enregistre-la.', {n: String(r.linked)}) + (r.frozen ? ' ' + i18n('⚠ {n} case(s) en copie figée.', {n: String(r.frozen)}) : ''));
                }
            } catch (err) { st.busy = ''; paint(); A()?.toast?.(err.message || String(err), 'error'); }
        });
        dlg.addEventListener('change', e => {
            const t = e.target, w = t.dataset.w;
            if (t.name === 'dtp-subj') st.subject = t.value;
            else if (w === 'look') st.look = t.value; else if (w === 'layout') { st.layout = t.value; const n = LAYOUTS[t.value].n; if (n) { while (st.slots.length < n) st.slots.push({type: 'text', text: ''}); st.slots.length = n; } }
            else if (w === 'titleText') st.titleText = t.value; else if (w === 'nk') st.nk = clamp(Number(t.value) || 0, 0, 4); else if (w === 'link') st.link = t.checked;
            else if (t.dataset.slot !== undefined) st.slots[+t.dataset.slot] = {type: t.value, id: 0, text: ''};
            else if (t.dataset.text !== undefined) { st.slots[+t.dataset.text].text = t.value; return; }
            else if (t.dataset.kpi !== undefined) { st.kpis[+t.dataset.kpi] = t.value; return; }
            else return;
            paint();
        });
        dlg.addEventListener('close', () => dlg.remove());
        paint(); dlg.showModal();
        return dlg;
    }

    ext.dataPoster = {SUBJECTS, LAYOUTS, KPIS, TITLES, GENERIC_KPIS, wizard, buildDoc, dynHtml, planFromSubject, saveSubjectDiagram, livePreview, actionsHtml, act, facts: f => facts(f)};
    ext.diagramTableau = {KINDS: Object.keys(NEW), nestOf, stamp, cyclePos, spiralCycle, spiralRange, sfBins, packIn, sfPoly, SR_MAX, SF_MAX};
})();
