/* LCNDA — 📊 Diagrammes du lot 17 bis (suite de heritage-diagram-lot17.js, mêmes outils : ext.diagramLot17.H) :
 *  📶 pareto      — Pareto : les causes rangées de la plus grande à la plus petite et la courbe du total cumulé (80 %) ;
 *  ⚖ lorenz      — Courbe de Lorenz des héritages (et l'indice de Gini) ;
 *  ⧉ upset       — UpSet des sources : quelles sources se combinent (état civil, paroisse, notaire…) ;
 *  🧊 stcube      — Cube espace-temps : les lieux au sol, les années vers le haut, chaque vie une ligne (on le tourne à la souris) ;
 *  🧭 departrose  — Rose des départs : dans quelle direction et à quelle distance on est parti ;
 *  ▮ barcode     — Code-barres d'une vie ou d'une famille : un trait par événement ;
 *  🧍 conscripts  — Silhouettes des conscrits à leur taille (registres matricules) ;
 *  ⇈ directline  — Lignée directe père → père et mère → mère ;
 *  ≠ contradict  — Les contradictions entre sources (une date, un lieu qui diffèrent) ;
 *  🖼 facewall    — Mur des visages par génération (photos de la base seulement) ;
 *  ⊞ splom       — Matrice de nuages de points (plusieurs chiffres croisés deux à deux) ;
 *  🥖 purchase    — Pouvoir d'achat : un prix en jours de travail d'un journalier.
 * Et des réglages en plus sur des sortes existantes : 🪭 éventail coloré par métier (modèle), 🧭 carte en étoile (« araignée », modèle),
 * ☁️ nuage de mots dans une forme (carte, arbre, silhouette), 🧭 loin du berceau en cercles concentriques.
 * Les mots de « Je veux représenter… » (ext.diagramAssistantWords). Essai : tests/test-diagrammes-lot17.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, esc, num, n0, color, clamp, r1, r2, fmt, fmtV, axFmt, textW, cut, T, tip, rowsOf, str, C, empty, fold, foldMap, contrast, mix, pick, rnd, yearOf, NOWY, INK, MUTED, LINE, uid, ticks, yearAxis, wrap, lines, legendOf,
        base, rootOf, sosaOf, km, appOf, yearWord, FIRST, SUR, PALETTE_OPT} = L17.H;
    const share = (a, b) => (b ? a / b : 0);
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };

    /* ═════════ 📶 Pareto ═════════ */
    function pareto(spec, W, fs) {
        const o = spec.o || {}, maxBars = clamp(Math.round(n0(o.maxBars, 15)), 3, 40), thr = clamp(n0(o.threshold, 80), 1, 99);
        let list = rowsOf(spec).map((r, i) => ({label: str(r.label, 60), v: num(r.value), c: color(r.color, '')})).filter(x => x.label && Number.isFinite(x.v) && x.v > 0).sort((a, b) => b.v - a.v);
        if (!list.length) return empty(W, fs, 'Ajoute des lignes : une cause (ou un nom) et son nombre.');
        if (list.length > maxBars) { const rest = list.slice(maxBars - 1); list = [...list.slice(0, maxBars - 1), {label: i18n('Autres ({n})', {n: rest.length}), v: rest.reduce((s, x) => s + x.v, 0), c: '#9aa4b1', other: true}]; }
        const tot = list.reduce((s, x) => s + x.v, 0), L = fs * 3, Rr = fs * 3, Wp = W - L - Rr, Hp = clamp(W * .42, 160, 420), bw = Wp / list.length, tk = ticks(0, list[0].v, 5), Y = v => Hp - v / tk.hi * Hp, P = p => Hp - p / 100 * Hp;
        let svg = '', cum = 0, cross = -1;
        tk.ticks.forEach(t => { svg += `<line x1="${r1(L)}" y1="${r1(Y(t))}" x2="${r1(L + Wp)}" y2="${r1(Y(t))}" stroke="${LINE}" stroke-width=".5"/>` + T(L - fs * .3, Y(t), fmtV(t), {anchor: 'end', size: fs * .7, fill: MUTED}); });
        [0, 20, 40, 60, 80, 100].forEach(p => { svg += T(L + Wp + fs * .3, P(p), `${p} %`, {anchor: 'start', size: fs * .7, fill: '#c0392b'}); });
        const pts = [], bc = color(o.barColor, '#4e79a7'), lc = color(o.lineColor, '#c0392b'), rot = bw < fs * 4;
        list.forEach((x, i) => { cum += x.v; const p = cum / tot * 100, bx = L + i * bw; pts.push([bx + bw / 2, P(p)]); if (cross < 0 && p >= thr - 1e-9) cross = i;
            const c = x.c || (cross < 0 || cross === i ? bc : mix(bc, '#ffffff', .5));
            svg += `<g data-l17-pareto="${i}">${tip(`${x.label} : ${fmtV(x.v)} (${fmt(x.v / tot * 100, 1)} % ; ${i18n('cumul')} ${fmt(p, 1)} %)`)}<rect x="${r1(bx + bw * .1)}" y="${r1(Y(x.v))}" width="${r1(bw * .8)}" height="${r1(Hp - Y(x.v))}" fill="${c}" stroke="${INK}" stroke-width=".7"/></g>`;
            svg += rot ? T(bx + bw / 2, Hp + fs * .4, cut(x.label, fs * 7, fs * .72), {anchor: 'end', size: fs * .72, rotate: -50}) : lines(bx + bw / 2, Hp + fs * 1.1, wrap(x.label, bw * .95, fs * .75, 2), fs * .75); });
        svg += `<polyline points="${pts.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')}" fill="none" stroke="${lc}" stroke-width="2"/>` + pts.map(([x, y]) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="2.6" fill="${lc}"/>`).join('');
        svg += `<line x1="${r1(L)}" y1="${r1(P(thr))}" x2="${r1(L + Wp)}" y2="${r1(P(thr))}" stroke="${lc}" stroke-dasharray="6 4"/>`;
        if (cross >= 0) svg += `<line x1="${r1(L + (cross + 1) * bw)}" y1="0" x2="${r1(L + (cross + 1) * bw)}" y2="${r1(Hp)}" stroke="${lc}" stroke-dasharray="3 3"/>`;
        svg += `<rect x="${r1(L)}" y="0" width="${r1(Wp)}" height="${r1(Hp)}" fill="none" stroke="${INK}"/>`;
        const lab = rot ? fs * 5.5 : fs * 2.6, n = cross + 1, sum = i18n('{n} sur {m} font {p} % du total.', {n, m: list.length, p: fmt(thr, 0)});
        svg += T(0, Hp + lab + fs * .6, sum, {anchor: 'start', size: fs * .8, weight: 700});
        return {h: Hp + lab + fs * 1.2, svg, legend: [], desc: i18n('Pareto : {n} éléments, total {t}.', {n: list.length, t: fmtV(tot)})};
    }
    const samplePareto = () => ({o: {title: i18n('Pourquoi mes ancêtres restent introuvables'), threshold: 80}, rows: [['Registres disparus', 34], ['Nom mal écrit', 21], ['Pas de lieu', 14], ['Enfant naturel', 8], ['Date fausse', 6], ['Homonyme', 4], ['Archive pas en ligne', 3], ['Écriture illisible', 2], ['Autre commune', 2], ['Latin', 1]].map(([label, value]) => ({label: i18n(label), value: String(value)}))});
    async function paretoFrom(spec, key) {
        const D = await base(), m = new Map(), keyOf = key === 'occ' ? p => String(p.occ || '').split(/[,;/]/)[0].trim() : key === 'place' ? p => D.placeName(p.bp).split(',')[0].trim() : p => String(p.l || '').trim().toUpperCase();
        D.people.forEach(p => { if (D.isLiving(p)) return; const k = keyOf(p); if (k) m.set(k, (m.get(k) || 0) + 1); });
        if (!m.size) throw new Error(i18n('Rien à compter dans ta base.'));
        const t = {occ: 'Les métiers de mes ancêtres', place: 'Les lieux de naissance', name: 'Les noms de famille'}[key];
        return {...spec, rows: [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 200).map(([label, value]) => ({label, value: String(value)})), o: {...(spec.o || {}), title: i18n(t)}};
    }

    /* ═════════ ⚖ Courbe de Lorenz ═════════ */
    /** l'indice de Gini et les points de la courbe (parts cumulées des personnes et des valeurs, de la plus petite à la plus grande) */
    function gini(vals) {
        const v = vals.filter(x => Number.isFinite(x) && x >= 0).sort((a, b) => a - b), n = v.length, tot = v.reduce((s, x) => s + x, 0);
        const pts = [[0, 0]]; let c = 0; v.forEach((x, i) => { c += x; pts.push([(i + 1) / n, tot ? c / tot : (i + 1) / n]); });
        let g = 0; for (let i = 1; i < pts.length; i++) g += (pts[i][0] - pts[i - 1][0]) * (pts[i][1] + pts[i - 1][1]);
        return {g: n ? clamp(1 - g, 0, 1) : 0, pts, n, tot};
    }
    function lorenz(spec, W, fs) {
        const o = spec.o || {}, groups = new Map();
        rowsOf(spec).forEach(r => { const v = num(r.value); if (!Number.isFinite(v) || v < 0) return; const g = str(r.group, 40) || ''; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(v); });
        const G = [...groups.entries()].filter(([, v]) => v.length > 1); if (!G.length) return empty(W, fs, 'Ajoute au moins deux valeurs (un héritage, une fortune, une surface…).');
        const S = Math.min(W - fs * 4, 520), L = Math.max(fs * 3, (W - S) / 2), x = p => L + p * S, y = p => S - p * S, unit = str(o.unit, 30);
        let svg = `<rect x="${r1(L)}" y="0" width="${r1(S)}" height="${r1(S)}" fill="#ffffff" stroke="${INK}"/>`;
        [0, .2, .4, .6, .8, 1].forEach(p => { svg += `<line x1="${r1(x(p))}" y1="0" x2="${r1(x(p))}" y2="${r1(S)}" stroke="${LINE}" stroke-width=".5"/><line x1="${r1(L)}" y1="${r1(y(p))}" x2="${r1(L + S)}" y2="${r1(y(p))}" stroke="${LINE}" stroke-width=".5"/>` + T(x(p), S + fs * .8, `${p * 100} %`, {size: fs * .7, fill: MUTED}) + T(L - fs * .3, y(p), `${p * 100} %`, {anchor: 'end', size: fs * .7, fill: MUTED}); });
        svg += `<line x1="${r1(x(0))}" y1="${r1(y(0))}" x2="${r1(x(1))}" y2="${r1(y(1))}" stroke="${MUTED}" stroke-dasharray="6 4"/>` + T(x(.55), y(.55) - fs * .7, i18n('partage égal'), {size: fs * .72, fill: MUTED, rotate: -45});
        const leg = [];
        G.forEach(([g, vals], i) => { const c = pick(spec, i, ''), q = gini(vals), d = q.pts.map(([a, b]) => `${r1(x(a))},${r1(y(b))}`).join(' ');
            if (G.length === 1) svg += `<polygon points="${r1(x(0))},${r1(y(0))} ${d} ${r1(x(1))},${r1(y(1))}" fill="${c}" fill-opacity=".18"/>`;
            svg += `<polyline points="${d}" fill="none" stroke="${c}" stroke-width="2.4"/>`;
            leg.push([`${g || i18n('Tous')} — Gini ${fmt(q.g, 2)} (${q.n})`, c]); });
        const all = gini(G.flatMap(([, v]) => v)), top10 = (() => { const v = G.flatMap(([, x]) => x).sort((a, b) => b - a), k = Math.max(1, Math.round(v.length / 10)); return share(v.slice(0, k).reduce((s, z) => s + z, 0), all.tot) * 100; })();
        svg += T(L + S / 2, S + fs * 2.1, i18n('← part des personnes (des plus petites parts aux plus grandes) →'), {size: fs * .75, fill: MUTED}) + T(L - fs * 2.5, S / 2, i18n('part du total'), {size: fs * .75, fill: MUTED, rotate: -90});
        const sum = i18n('Indice de Gini : {g} (0 = tous pareils, 1 = un seul a tout). Les 10 % les mieux lotis ont {p} % du total ({t}).', {g: fmt(all.g, 2), p: fmt(top10, 0), t: fmtV(all.tot) + (unit ? ' ' + unit : '')});
        svg += lines(W / 2, S + fs * 3.6, wrap(sum, W * .95, fs * .8, 2), fs * .8, {weight: 700});
        return {h: S + fs * 5, svg, legend: legendOf(leg), desc: sum};
    }
    const sampleLorenz = () => { const r = rnd('heritages'), rows = []; for (let i = 0; i < 40; i++) { const v = Math.round(Math.exp(r() * 4.2) * 40); rows.push({name: `${FIRST[i % 2 ? 'f' : 'm'][i % 8]} ${SUR[i % 4]}`, value: String(v), year: String(1800 + i * 2), group: i < 20 ? i18n('Avant 1840') : i18n('Après 1840')}); }
        return {o: {title: i18n('Les héritages étaient-ils partagés également ?'), unit: i18n('francs')}, rows}; };
    async function lorenzFrom(spec) {
        const r = await apiGet('heritages'); const rows = (r?.rows || []).map(x => ({name: x.name, value: String(x.value), year: String(x.year || ''), group: ''}));
        if (rows.length < 2) throw new Error(i18n('Il faut au moins deux successions avec la valeur des biens (🏛 Successions).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les héritages de ma base'), unit: r.unit || ''}};
    }

    /* ═════════ ⧉ UpSet des sources ═════════ */
    const SET_NAMES = {ec: 'État civil', par: 'Registres paroissiaux', not: 'Notaire', cens: 'Recensement', mil: 'Militaire', aut: 'Autre'};
    const setsOf = v => [...new Set(String(v ?? '').split(/\s*[+,;&]\s*/).map(s => str(s, 40)).filter(Boolean))];
    function upset(spec, W, fs) {
        const o = spec.o || {}, combos = new Map();
        rowsOf(spec).forEach(r => { const s = setsOf(r.sets), n = num(r.count); if (!s.length) return; const k = s.slice().sort().join(' + '); const e = combos.get(k) || {sets: s.slice().sort(), n: 0}; e.n += Number.isFinite(n) ? Math.max(0, n) : 1; combos.set(k, e); });
        let list = [...combos.values()].filter(c => c.n > 0).sort((a, b) => b.n - a.n || a.sets.length - b.sets.length);
        if (!list.length) return empty(W, fs, 'Ajoute des lignes : les sources ensemble (« État civil + Notaire ») et combien de personnes.');
        list = list.slice(0, clamp(Math.round(n0(o.maxCols, 20)), 3, 40));
        const sets = [...new Set(list.flatMap(c => c.sets))], size = new Map(sets.map(s => [s, list.filter(c => c.sets.includes(s)).reduce((t, c) => t + c.n, 0)]));
        sets.sort((a, b) => size.get(b) - size.get(a));
        const lab = clamp(Math.max(...sets.map(s => textW(i18n(SET_NAMES[s] || s), fs * .8))) + fs, W * .2, W * .38), barW = clamp(W * .14, 40, 140), cw = (W - lab - barW) / list.length, rowH = clamp(fs * 1.6, 12, 26), topH = clamp(W * .3, 110, 260);
        const maxN = Math.max(...list.map(c => c.n)), x0 = lab + barW, c0 = color(o.barColor, '#4e79a7');
        let svg = '';
        list.forEach((c, j) => { const x = x0 + j * cw + cw / 2, h = c.n / maxN * (topH - fs * 1.4); svg += `<g data-l17-upset="${j}">${tip(`${c.sets.map(s => i18n(SET_NAMES[s] || s)).join(' + ')} : ${fmt(c.n, 0)}`)}<rect x="${r1(x - cw * .35)}" y="${r1(topH - h)}" width="${r1(cw * .7)}" height="${r1(h)}" fill="${c0}" stroke="${INK}" stroke-width=".7"/></g>` + (cw > fs * 1.4 ? T(x, topH - h - fs * .55, fmt(c.n, 0), {size: clamp(cw * .38, 6, fs * .75)}) : ''); });
        const y0 = topH + fs * .6, maxS = Math.max(...size.values());
        sets.forEach((s, i) => { const y = y0 + i * rowH + rowH / 2; if (i % 2 === 0) svg += `<rect x="0" y="${r1(y - rowH / 2)}" width="${r1(W)}" height="${r1(rowH)}" fill="#f2f4f7"/>`;
            svg += T(lab - fs * .4, y, cut(i18n(SET_NAMES[s] || s), lab - fs * .6, fs * .8), {anchor: 'end', size: fs * .8, weight: 600});
            const w = size.get(s) / maxS * (barW - fs * 2.2); svg += `<rect x="${r1(lab + barW - fs * .6 - w)}" y="${r1(y - rowH * .3)}" width="${r1(w)}" height="${r1(rowH * .6)}" fill="#9aa4b1"/>` + T(lab + barW - fs * .8 - w, y, fmt(size.get(s), 0), {anchor: 'end', size: fs * .65, fill: MUTED}); });
        list.forEach((c, j) => { const x = x0 + j * cw + cw / 2, ys = []; sets.forEach((s, i) => { const y = y0 + i * rowH + rowH / 2, on = c.sets.includes(s); if (on) ys.push(y); svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(clamp(Math.min(cw, rowH) * .28, 2, 8))}" fill="${on ? INK : '#d5d9df'}"/>`; });
            if (ys.length > 1) svg += `<line x1="${r1(x)}" y1="${r1(Math.min(...ys))}" x2="${r1(x)}" y2="${r1(Math.max(...ys))}" stroke="${INK}" stroke-width="2"/>`; });
        const H = y0 + sets.length * rowH;
        return {h: H + fs * .4, svg, legend: [], desc: i18n('UpSet : {n} combinaisons de {s} sources.', {n: list.length, s: sets.length})};
    }
    const sampleUpset = () => ({o: {title: i18n('Quelles sources pour mes ancêtres ?')}, rows: [['État civil', 48], ['État civil + Recensement', 37], ['Registres paroissiaux', 22], ['État civil + Registres paroissiaux', 15], ['État civil + Notaire', 11], ['État civil + Recensement + Militaire', 9], ['Registres paroissiaux + Notaire', 6], ['Recensement', 5], ['État civil + Notaire + Recensement', 4], ['Militaire', 2]].map(([sets, count]) => ({sets: sets.split(' + ').map(s => i18n(s)).join(' + '), count: String(count)}))});
    async function upsetFrom(spec) {
        const r = await apiGet('sources'), rows = (r?.combos || []).map(c => ({sets: (c.sets || []).map(s => i18n(SET_NAMES[s] || s)).join(' + '), count: String(c.n)})).filter(x => x.sets);
        if (!rows.length) throw new Error(i18n('Aucune source rattachée à tes personnes.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les sources de mes {n} personnes', {n: r.people || 0})}};
    }

    /* ═════════ 🧊 Cube espace-temps ═════════ */
    function stcube(spec, W, fs) {
        const o = spec.o || {}, pts = rowsOf(spec).map((r, i) => { const y = yearOf(r.year), la = num(r.lat), lo = num(r.lon); return y === null || !Number.isFinite(la) || !Number.isFinite(lo) ? null : {i, name: str(r.name, 60) || '?', y, la, lo, place: str(r.place, 60), c: color(r.color, '')}; }).filter(Boolean);
        if (!pts.length) return empty(W, fs, 'Ajoute des lignes : une personne, une année, un lieu et ses coordonnées (latitude, longitude).');
        const la0 = Math.min(...pts.map(p => p.la)), la1 = Math.max(...pts.map(p => p.la)), lo0 = Math.min(...pts.map(p => p.lo)), lo1 = Math.max(...pts.map(p => p.lo)), y0 = Math.floor(Math.min(...pts.map(p => p.y)) / 10) * 10, y1 = Math.ceil(Math.max(...pts.map(p => p.y)) / 10) * 10 || y0 + 10;
        const kx = Math.cos((la0 + la1) / 2 * Math.PI / 180), span = Math.max((lo1 - lo0) * kx, la1 - la0, .05);
        const nx = lo => ((lo - (lo0 + lo1) / 2) * kx) / span, ny = la => -(la - (la0 + la1) / 2) / span, nz = y => (y - y0) / ((y1 - y0) || 1) * clamp(n0(o.height, 100), 30, 250) / 100;
        // 🎬 l'année lue (o.__an) : le cube se remplit en tournant, et finit à l'angle choisi
        const AX = ext.animeConstruit, Y1 = AX?.an(o) ?? null, yA = Math.min(...pts.map(p => p.y)), yB = Math.max(...pts.map(p => p.y)), left = Y1 === null || yB <= yA ? 0 : 1 - clamp((Y1 - yA) / (yB - yA), 0, 1), turn = {none: 0, half: 180, full: 360}[o.spin] ?? 90;
        const ang1 = n0(o.angle, 35) * Math.PI / 180, ang = ang1 - turn * left * Math.PI / 180, tilt = clamp(n0(o.tilt, 30), 5, 80) * Math.PI / 180;
        const P0 = (x, y, z) => { const xr = x * Math.cos(ang) - y * Math.sin(ang), yr = x * Math.sin(ang) + y * Math.cos(ang); return [xr, yr * Math.sin(tilt) - z * Math.cos(tilt)]; };
        const box = []; [-.55, .55].forEach(a => [-.55, .55].forEach(b => [0, nz(y1)].forEach(z => box.push(P0(a, b, z)))));
        const bx0 = Math.min(...box.map(p => p[0])), bx1 = Math.max(...box.map(p => p[0])), by0 = Math.min(...box.map(p => p[1])), by1 = Math.max(...box.map(p => p[1]));
        const sc = Math.min((W - fs * 6) / (bx1 - bx0), Math.max(300, W * .8) / (by1 - by0)), ox = fs * 3 - bx0 * sc + ((W - fs * 6) - (bx1 - bx0) * sc) / 2, oy = fs * 1.2 - by0 * sc;
        // en tournant, la boîte change de taille : on garde la hauteur du dessin complet, centré, pour que l'image ne saute pas
        let sc1 = sc, ox1 = ox, oy1 = oy, H = (by1 - by0) * sc + fs * 2.6;
        if (Y1 !== null) { let x0 = 0, x1 = 0, v0 = 0, v1 = 0, wm = 0, hm = 0; const span2 = q => { const b2 = []; [-.55, .55].forEach(a => [-.55, .55].forEach(b => [0, nz(y1)].forEach(z => { const xr = a * Math.cos(q) - b * Math.sin(q), yr = a * Math.sin(q) + b * Math.cos(q); b2.push([xr, yr * Math.sin(tilt) - z * Math.cos(tilt)]); }))); x0 = Math.min(...b2.map(p => p[0])); x1 = Math.max(...b2.map(p => p[0])); v0 = Math.min(...b2.map(p => p[1])); v1 = Math.max(...b2.map(p => p[1])); };
            span2(ang1); const s1 = Math.min((W - fs * 6) / (x1 - x0), Math.max(300, W * .8) / (v1 - v0)); H = (v1 - v0) * s1 + fs * 2.6; const room = (v1 - v0) * s1;
            span2(ang); wm = x1 - x0; hm = v1 - v0; sc1 = Math.min((W - fs * 6) / wm, room / hm); ox1 = W / 2 - (x0 + x1) / 2 * sc1; oy1 = fs * 1.2 + room / 2 - (v0 + v1) / 2 * sc1; }
        const P = (x, y, z) => { const [a, b] = P0(x, y, z); return [ox1 + a * sc1, oy1 + b * sc1]; };
        const pt = ([x, y]) => `${r1(x)},${r1(y)}`;
        const fl = [[-.55, -.55], [.55, -.55], [.55, .55], [-.55, .55]];
        let svg = `<polygon points="${fl.map(([a, b]) => pt(P(a, b, 0))).join(' ')}" fill="#eef2ea" stroke="${INK}" stroke-width="1"/>`;
        for (let k = 1; k < 5; k++) { const t = -.55 + k * .22; svg += `<line x1="${r1(P(t, -.55, 0)[0])}" y1="${r1(P(t, -.55, 0)[1])}" x2="${r1(P(t, .55, 0)[0])}" y2="${r1(P(t, .55, 0)[1])}" stroke="${LINE}" stroke-width=".5"/><line x1="${r1(P(-.55, t, 0)[0])}" y1="${r1(P(-.55, t, 0)[1])}" x2="${r1(P(.55, t, 0)[0])}" y2="${r1(P(.55, t, 0)[1])}" stroke="${LINE}" stroke-width=".5"/>`; }
        const zt0 = nz(y1); fl.forEach(([a, b2], k) => { const [a2, b3] = fl[(k + 1) % 4], q = P(a, b2, 0), q2 = P(a, b2, zt0), q3 = P(a2, b3, zt0); svg += `<line x1="${r1(q[0])}" y1="${r1(q[1])}" x2="${r1(q2[0])}" y2="${r1(q2[1])}" stroke="#9aa4b1" stroke-width=".6" stroke-dasharray="4 3"/><line x1="${r1(q2[0])}" y1="${r1(q2[1])}" x2="${r1(q3[0])}" y2="${r1(q3[1])}" stroke="#9aa4b1" stroke-width=".6" stroke-dasharray="4 3"/>`; });
        const nd = P(0, -.62, 0), sd = P(0, -.5, 0); svg += T(nd[0], nd[1], 'N', {size: fs * .85, weight: 800, fill: MUTED}) + `<line x1="${r1(sd[0])}" y1="${r1(sd[1])}" x2="${r1(nd[0])}" y2="${r1(nd[1])}" stroke="${MUTED}"/>`;
        // l'axe des années : au coin le plus à gauche
        const corner = fl.map(([a, b]) => [a, b, P(a, b, 0)[0]]).sort((p, q) => p[2] - q[2])[0], zt = ticks(y0, y1, 6);
        svg += `<line x1="${r1(P(corner[0], corner[1], 0)[0])}" y1="${r1(P(corner[0], corner[1], 0)[1])}" x2="${r1(P(corner[0], corner[1], nz(y1))[0])}" y2="${r1(P(corner[0], corner[1], nz(y1))[1])}" stroke="${INK}"/>`;
        zt.ticks.filter(t => t >= y0 && t <= y1).forEach(t => { const [x, y] = P(corner[0], corner[1], nz(t)); svg += `<line x1="${r1(x - 4)}" y1="${r1(y)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${INK}"/>` + T(x - fs * .4, y, yearWord(t), {anchor: 'end', size: fs * .7, fill: MUTED}); });
        const people = new Map(); pts.forEach(p => { if (!people.has(p.name)) people.set(p.name, []); people.get(p.name).push(p); });
        const leg = [], places = new Map();
        [...people.entries()].forEach(([name, list], i) => { list.sort((a, b) => a.y - b.y); const c = list.find(p => p.c)?.c || pick(spec, i, ''); leg.push([name, c]);
            if (Y1 !== null) { const j = list.findIndex(p => p.y > Y1); if (j === 0) return; if (j > 0) { const a = list[j - 1], b = list[j], k = (Y1 - a.y) / ((b.y - a.y) || 1); list = [...list.slice(0, j), {...a, y: Y1, la: a.la + (b.la - a.la) * k, lo: a.lo + (b.lo - a.lo) * k, place: ''}]; } }
            const P3 = list.map(p => P(nx(p.lo), ny(p.la), nz(p.y)));
            if (o.shadows !== false) svg += `<polyline points="${list.map(p => pt(P(nx(p.lo), ny(p.la), 0))).join(' ')}" fill="none" stroke="${c}" stroke-opacity=".35" stroke-width="1.4" stroke-dasharray="3 2"/>`;
            list.forEach((p, k) => { const g = P(nx(p.lo), ny(p.la), 0); if (o.shadows !== false) svg += `<line x1="${r1(g[0])}" y1="${r1(g[1])}" x2="${r1(P3[k][0])}" y2="${r1(P3[k][1])}" stroke="${c}" stroke-opacity=".25" stroke-width=".8"/>`; if (p.place) places.set(p.place, g); });
            svg += `<g data-l17-path="${esc(name)}">${tip(`${name} : ${list.map(p => `${yearWord(p.y)} ${p.place}`).join(' → ')}`)}<polyline points="${P3.map(pt).join(' ')}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round"/>${P3.map(q => `<circle cx="${r1(q[0])}" cy="${r1(q[1])}" r="3" fill="${c}" stroke="${INK}" stroke-width=".6"/>`).join('')}</g>`; });
        if (o.floorLabels !== false) [...places.entries()].slice(0, 30).forEach(([n, [x, y]]) => { svg += `<circle cx="${r1(x)}" cy="${r1(y)}" r="2" fill="${INK}"/>` + T(x + 4, y + fs * .5, cut(n, W * .25, fs * .68), {anchor: 'start', size: fs * .68, fill: MUTED}); });
        svg += T(W - fs * .3, H - fs * .6, Y1 !== null ? i18n('Entre deux dates connues, la place est calculée en ligne droite.') : i18n('↻ Glisse dans l’aperçu pour tourner le cube'), {anchor: 'end', size: fs * .65, fill: MUTED, italic: true});
        return {h: H, svg, legend: legendOf(leg), desc: i18n('Cube espace-temps : {n} personnes, de {a} à {b}.', {n: people.size, a: y0, b: y1})};
    }
    /** 🎬 de la première à la dernière année */
    const cubeTime = {continu: true, at: (s, y) => ({...s, o: {...(s.o || {}), __an: y, __year: y}}), range: spec => { const L = rowsOf(spec).filter(r => Number.isFinite(num(r.lat)) && Number.isFinite(num(r.lon))).map(r => yearOf(r.year)).filter(y => y !== null); return L.length < 2 ? [] : [Math.min(...L), Math.max(...L)]; }};
    const sampleCube = () => { const P = {'Aurillac': [44.93, 2.44], 'Murat': [45.11, 2.87], 'Clermont-Ferrand': [45.78, 3.08], 'Paris': [48.86, 2.35], 'Lyon': [45.76, 4.84], 'Saint-Flour': [45.03, 3.09]};
        const T0 = [['Jean MAZAUD', [[1832, 'Murat'], [1852, 'Clermont-Ferrand'], [1860, 'Aurillac'], [1871, 'Paris'], [1901, 'Paris']]], ['Marie LACOMBE', [[1838, 'Aurillac'], [1860, 'Aurillac'], [1871, 'Paris'], [1889, 'Paris']]], ['Pierre DURAND', [[1840, 'Saint-Flour'], [1866, 'Lyon'], [1910, 'Lyon']]], ['Anne VALOMBRE', [[1861, 'Aurillac'], [1885, 'Clermont-Ferrand'], [1930, 'Clermont-Ferrand']]]];
        return {o: {title: i18n('Quatre vies dans l’espace et le temps'), angle: 35, tilt: 30}, rows: T0.flatMap(([name, l]) => l.map(([y, p]) => ({name, year: String(y), place: p, lat: String(P[p][0]), lon: String(P[p][1])})))}; };
    async function cubeFrom(spec) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 4), rows = [];
        S.forEach(p => { if (D.isLiving(p)) return; const n = D.nameOf(p), add = (y, pid) => { const c = D.ll(pid); if (Number.isFinite(y) && c) rows.push({name: n, year: String(y), place: D.placeName(pid).split(',')[0], lat: String(c[0]), lon: String(c[1])}); };
            add(p.by, p.bp); D.events.filter(e => e[0] === p.id && e[3] && e[1] > (p.by || 0)).slice(0, 8).forEach(e => add(e[1], e[3])); add(p.dy, p.dp); });
        if (rows.length < 2) throw new Error(i18n('Il faut des lieux avec leurs coordonnées chez tes ancêtres.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les ancêtres de {name} dans l’espace et le temps', {name: D.nameOf(root)})}};
    }
    /** glisser dans l'aperçu : tourner (gauche-droite) et pencher (haut-bas) */
    function cubeDrag(prev, api) {
        const sv = prev.querySelector('svg'); if (!sv || sv.dataset.l17Drag) return; sv.dataset.l17Drag = '1'; sv.style.cursor = 'grab'; sv.style.touchAction = 'none';
        let st = null;
        sv.addEventListener('pointerdown', e => { const o = api.spec()?.o || {}; st = {x: e.clientX, y: e.clientY, a: n0(o.angle, 35), t: n0(o.tilt, 30)}; sv.setPointerCapture?.(e.pointerId); });
        sv.addEventListener('pointermove', e => { if (!st) return; const a = Math.round((st.a + (e.clientX - st.x) * .6) % 360), t = Math.round(clamp(st.t + (e.clientY - st.y) * .3, 5, 80)); if (a !== st.la || t !== st.lt) { st.la = a; st.lt = t; api.set({angle: a, tilt: t}); } });
        const end = () => { st = null; }; sv.addEventListener('pointerup', end); sv.addEventListener('pointercancel', end);
    }

    /* ═════════ 🧭 Rose des départs ═════════ */
    const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
    const DIR_EN = {NNW: 'NNO', NW: 'NO', WNW: 'ONO', W: 'O', WSW: 'OSO', SW: 'SO', SSW: 'SSO'};
    const degOf = v => { const s = String(v ?? '').trim().toUpperCase(); const n = num(s); if (Number.isFinite(n)) return ((n % 360) + 360) % 360; const k = DIRS.indexOf(DIR_EN[s] || s); return k >= 0 ? k * 22.5 : NaN; };
    const CLASSES = [[0, 10, '< 10 km'], [10, 50, '10 à 50 km'], [50, 200, '50 à 200 km'], [200, Infinity, '200 km et plus']];
    const bearing = (a, b) => { const r = Math.PI / 180, y = Math.sin((b[1] - a[1]) * r) * Math.cos(b[0] * r), x = Math.cos(a[0] * r) * Math.sin(b[0] * r) - Math.sin(a[0] * r) * Math.cos(b[0] * r) * Math.cos((b[1] - a[1]) * r); return ((Math.atan2(y, x) / r) + 360) % 360; };
    function departrose(spec, W, fs) {
        const o = spec.o || {}, bins = Array.from({length: 16}, () => [0, 0, 0, 0]);
        let n = 0; rowsOf(spec).forEach(r => { const d = degOf(r.direction), k = num(r.km), c = num(r.count); if (!Number.isFinite(d)) return; const w = Number.isFinite(c) ? Math.max(0, c) : 1, cl = Number.isFinite(k) ? CLASSES.findIndex(([a, b]) => k >= a && k < b) : 1; bins[Math.round(d / 22.5) % 16][cl < 0 ? 3 : cl] += w; n += w; });
        if (!n) return empty(W, fs, 'Ajoute des départs : une direction (N, NE, 45…), la distance (km) et combien.');
        const S = Math.min(W, 640), cx = W / 2, cy = S / 2, Rr = S / 2 - fs * 2.2, max = Math.max(...bins.map(b => b.reduce((s, x) => s + x, 0))), rad = v => Math.sqrt(v / max) * Rr;
        const cols = [color(o.c1, '#bcd4ee'), color(o.c2, '#7fa7d6'), color(o.c3, '#3f6fb0'), color(o.c4, '#173d73')];
        let svg = '';
        [.25, .5, .75, 1].forEach(t => { svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Math.sqrt(t) * Rr)}" fill="none" stroke="${LINE}" stroke-width=".7"/>` + T(cx + 3, cy - Math.sqrt(t) * Rr + fs * .5, fmt(max * t, 0), {anchor: 'start', size: fs * .62, fill: MUTED}); });
        DIRS.forEach((d, i) => { const a = (i * 22.5 - 90) * Math.PI / 180, big = i % 4 === 0; svg += `<line x1="${r1(cx)}" y1="${r1(cy)}" x2="${r1(cx + Math.cos(a) * Rr)}" y2="${r1(cy + Math.sin(a) * Rr)}" stroke="${LINE}" stroke-width=".5"/>`;
            if (big || S > 420) svg += T(cx + Math.cos(a) * (Rr + fs * 1.1), cy + Math.sin(a) * (Rr + fs * 1.1), i18n(d, {ctx: 'rose'}), {size: big ? fs * .95 : fs * .65, weight: big ? 800 : 400, fill: big ? INK : MUTED}); });
        bins.forEach((b, i) => { let acc = 0; const a0 = (i * 22.5 - 90 - 10) * Math.PI / 180, a1 = (i * 22.5 - 90 + 10) * Math.PI / 180;
            b.forEach((v, cl) => { if (!v) return; const r0 = rad(acc), rr = rad(acc + v); acc += v; const p = (r, a) => `${r1(cx + Math.cos(a) * r)},${r1(cy + Math.sin(a) * r)}`;
                svg += `<path d="M${p(r0, a0)}L${p(rr, a0)}A${r1(rr)} ${r1(rr)} 0 0 1 ${p(rr, a1)}L${p(r0, a1)}${r0 > 0 ? `A${r1(r0)} ${r1(r0)} 0 0 0 ${p(r0, a0)}` : ''}Z" fill="${cols[cl]}" stroke="${INK}" stroke-width=".6">${tip(`${i18n(DIRS[i], {ctx: 'rose'})} · ${i18n(CLASSES[cl][2])} : ${fmt(v, 0)}`)}</path>`; }); });
        const top = bins.map((b, i) => [b.reduce((s, x) => s + x, 0), i]).sort((p, q) => q[0] - p[0])[0];
        const sum = i18n('{n} départs ; le plus souvent vers le {d} ({p} %).', {n: fmt(n, 0), d: i18n(DIRS[top[1]], {ctx: 'rose'}), p: fmt(top[0] / n * 100, 0)});
        return {h: S + fs * 1.4, svg: svg + T(cx, S + fs * .5, sum, {size: fs * .8, weight: 700}), legend: legendOf(CLASSES.map(([, , l], k) => [i18n(l), cols[k]])), desc: sum};
    }
    const sampleRose = () => ({o: {title: i18n('Dans quelle direction partaient les MAZAUD ?')}, rows: [['N', 260, 9], ['N', 30, 4], ['NNE', 340, 5], ['NE', 120, 3], ['E', 25, 6], ['E', 160, 2], ['SE', 8, 5], ['S', 45, 3], ['SO', 70, 2], ['O', 12, 4], ['NO', 18, 3], ['NNO', 400, 2]].map(([direction, kmv, count]) => ({direction, km: String(kmv), count: String(count)}))});
    async function roseFrom(spec, key) {
        const D = await base(), rows = [], add = (a, b) => { const p = D.ll(a), q = D.ll(b); if (!p || !q) return; const d = km(p, q); if (d < 1) return; rows.push({direction: String(Math.round(bearing(p, q))), km: String(Math.round(d)), count: '1'}); };
        D.people.forEach(p => { if (D.isLiving(p)) return; if (key === 'life') add(p.bp, p.dp); else { const fa = D.byId.get(p.fa) || D.byId.get(p.mo); if (fa && !D.isLiving(fa) && p.bp && fa.bp) add(fa.bp, p.bp); } });
        if (!rows.length) throw new Error(i18n('Il faut des lieux avec leurs coordonnées (naissance et décès).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'life' ? 'Du lieu de naissance au lieu de décès' : 'Du lieu de naissance des parents à celui de l’enfant')}};
    }

    /* ═════════ ▮ Code-barres d'une vie ═════════ */
    const BSORTS = [['n', /^(n|nai|bap|birt)/, '#4e79a7', 'Naissance, baptême'], ['m', /^(m|mar|uni|cont)/, '#e15759', 'Mariage, contrat'], ['d', /^(d|dec|déc|sep|sép|buri|mort|inh)/, '#1d1d1f', 'Décès, sépulture'], ['r', /^(r|res|rés|cens|dom)/, '#59a14f', 'Domicile, recensement'], ['w', /^(w|tra|met|occ|prof|mil)/, '#f28e2b', 'Travail, service'], ['a', /./, '#b07aa1', 'Autre']];
    const bsort = v => BSORTS.find(([, rx]) => rx.test(fold(v))) || BSORTS[5];
    function barcode(spec, W, fs) {
        const o = spec.o || {}, ev = rowsOf(spec, 'rows', 4000).map((r, i) => ({who: str(r.who, 60) || '—', y: yearOf(r.date), s: bsort(r.sort), label: str(r.label, 80)})).filter(e => e.y !== null);
        if (!ev.length) return empty(W, fs, 'Ajoute des événements : qui, la date, la sorte (naissance, mariage, décès…) et un texte.');
        const whos = [...new Set(ev.map(e => e.who))], a = Math.floor(Math.min(...ev.map(e => e.y))), b = Math.ceil(Math.max(...ev.map(e => e.y))) + 1;
        const lab = whos.length > 1 || whos[0] !== '—' ? clamp(Math.max(...whos.map(w => textW(w, fs * .8))) + fs, W * .14, W * .34) : 0, Wp = W - lab - fs * .5, rowH = clamp(n0(o.barH, whos.length > 1 ? 34 : 90), 10, 200), x = y => lab + (y - a) / (b - a) * Wp, sw = clamp(n0(o.lineW, 2), .5, 8);
        let svg = '';
        whos.forEach((w, k) => { const y = k * (rowH + fs * .4); svg += `<rect x="${r1(lab)}" y="${r1(y)}" width="${r1(Wp)}" height="${r1(rowH)}" fill="#ffffff" stroke="${INK}" stroke-width=".7"/>`; if (lab) svg += T(lab - fs * .4, y + rowH / 2, cut(w, lab - fs * .6, fs * .8), {anchor: 'end', size: fs * .8, weight: 600});
            ev.filter(e => e.who === w).forEach(e => { svg += `<line x1="${r1(x(e.y))}" y1="${r1(y + 1)}" x2="${r1(x(e.y))}" y2="${r1(y + rowH - 1)}" stroke="${e.s[2]}" stroke-width="${sw}">${tip(`${yearWord(e.y)} — ${e.label || i18n(e.s[3])}${lab ? ' (' + w + ')' : ''}`)}</line>`; }); });
        const H = whos.length * (rowH + fs * .4);
        svg += yearAxis(a, b, x, H, fs, 8);
        const used = [...new Map(ev.map(e => [e.s[0], e.s])).values()];
        return {h: H + fs * 1.8, svg, legend: legendOf(used.map(s => [i18n(s[3]), s[2]])), desc: i18n('Code-barres : {n} événements.', {n: ev.length})};
    }
    const sampleBarcode = () => { const r = rnd('barres'), rows = []; [['Jean MAZAUD', 1832, 1901], ['Marie LACOMBE', 1838, 1889], ['Pierre MAZAUD', 1861, 1934], ['Anne MAZAUD', 1863, 1940]].forEach(([who, b, d]) => {
        rows.push({who, date: String(b), sort: 'n', label: i18n('Naissance')}); for (let y = b + 20; y < d; y += 5 + Math.floor(r() * 6)) rows.push({who, date: String(y), sort: ['r', 'w', 'a', 'n'][Math.floor(r() * 4)], label: i18n('Un acte')});
        rows.push({who, date: String(b + 26), sort: 'm', label: i18n('Mariage')}); rows.push({who, date: String(d), sort: 'd', label: i18n('Décès')}); });
        return {o: {title: i18n('Le code-barres de la famille MAZAUD')}, rows}; };
    const SLUG = s => (/birt|bapt|nais/.test(s) ? 'n' : /marr|mari|cont|enga/.test(s) ? 'm' : /deat|buri|dec|inhu/.test(s) ? 'd' : /resi|cens|domi/.test(s) ? 'r' : /occu|prof|mili|work/.test(s) ? 'w' : 'a');
    async function barcodeFrom(spec, key) {
        const D = await base(), root = rootOf(D), list = key === 'life' ? [root] : [...sosaOf(D, root, 3).values()], rows = [];
        list.forEach(p => { if (D.isLiving(p)) return; const who = key === 'life' ? '' : D.nameOf(p);
            if (Number.isFinite(p.by)) rows.push({who, date: String(p.by), sort: 'n', label: i18n('Naissance')}); if (Number.isFinite(p.dy)) rows.push({who, date: String(p.dy), sort: 'd', label: i18n('Décès')});
            D.events.filter(e => e[0] === p.id && Number.isFinite(e[1])).forEach(e => { const s = SLUG(String(e[2])); if ((s === 'n' && e[1] === p.by) || (s === 'd' && e[1] === p.dy)) return; rows.push({who, date: String(e[1]), sort: s, label: String(e[2])}); });
            D.couples.filter(c => c[0] === p.id || c[1] === p.id).forEach(c => rows.push({who, date: String(c[2]), sort: 'm', label: i18n('Mariage')})); });
        if (!rows.length) throw new Error(key === 'life' && D.isLiving(root) ? i18n('C’est une personne vivante : sa vie n’est pas prise. Remplis le tableau à la main si tu veux.') : i18n('Aucun événement daté.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'life' ? 'Le code-barres de la vie de {name}' : 'Le code-barres de la famille de {name}', {name: D.nameOf(root)})}};
    }

    /* ═════════ 🧍 Silhouettes des conscrits ═════════ */
    const person = (x, foot, h, c) => { const u = h / 8, hw = u * .95; return `<g transform="translate(${r1(x)} ${r1(foot)})" fill="${c}" stroke="${INK}" stroke-width=".7"><circle cx="0" cy="${r1(-h + u * .55)}" r="${r1(u * .55)}"/>`
        + `<path d="M${r1(-hw)},${r1(-h + u * 1.25)} H${r1(hw)} L${r1(hw * 1.12)},${r1(-h + u * 4.4)} H${r1(hw * .7)} L${r1(hw * .62)},${r1(-u * .05)} H${r1(u * .1)} L0,${r1(-h + u * 4.6)} L${r1(-u * .1)},${r1(-u * .05)} H${r1(-hw * .62)} L${r1(-hw * .7)},${r1(-h + u * 4.4)} H${r1(-hw * 1.12)}Z"/></g>`; };
    function conscripts(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 60).map(r => ({name: str(r.name, 50), h: num(r.height), y: str(r.year, 12), note: str(r.note, 60)})).filter(x => x.name && Number.isFinite(x.h) && x.h > 50 && x.h < 260);
        if (!list.length) return empty(W, fs, 'Ajoute des conscrits : le nom, la taille en centimètres (registres matricules) et l’année.');
        if (o.sort === 'height') list.sort((a, b) => b.h - a.h); else if (o.sort === 'year') list.sort((a, b) => num(a.y) - num(b.y));
        const per = clamp(Math.floor((W - fs * 3) / Math.max(fs * 3.4, 36)), 1, 20), rowsN = Math.ceil(list.length / per), cw = (W - fs * 3) / Math.min(per, list.length);
        const hMax = Math.max(190, ...list.map(x => x.h)), unitPx = clamp(n0(o.scale, 1.15), .5, 3), Hrow = hMax * unitPx + fs * 3.4, L = fs * 3;
        const c = color(o.color, '#4e79a7'), mean = list.reduce((s, x) => s + x.h, 0) / list.length;
        let svg = '';
        for (let k = 0; k < rowsN; k++) { const foot = k * Hrow + hMax * unitPx + fs * .4;
            for (let cm = 0; cm <= hMax; cm += 10) { const y = foot - cm * unitPx; svg += `<line x1="${r1(L)}" y1="${r1(y)}" x2="${r1(W)}" y2="${r1(y)}" stroke="${cm % 50 ? '#eceef1' : LINE}" stroke-width="${cm % 50 ? .5 : .8}"/>` + (cm % 50 === 0 || (unitPx * 10 > fs && cm % 10 === 0) ? T(L - fs * .3, y, `${cm}`, {anchor: 'end', size: fs * .62, fill: MUTED}) : ''); }
            if (o.mean !== false) svg += `<line x1="${r1(L)}" y1="${r1(foot - mean * unitPx)}" x2="${r1(W)}" y2="${r1(foot - mean * unitPx)}" stroke="#c0392b" stroke-dasharray="6 4"/>` + T(W - 2, foot - mean * unitPx - fs * .5, i18n('moyenne : {v} cm', {v: fmt(mean, 1)}), {anchor: 'end', size: fs * .68, fill: '#c0392b'});
            list.slice(k * per, (k + 1) * per).forEach((x, i) => { const cx = L + (i + .5) * cw, ht = x.h * unitPx, f = clamp(cw * .2, 6, fs * .78);
                svg += `<g data-l17-man="${esc(x.name)}">${tip(`${x.name} : ${fmt(x.h, 1)} cm${x.y ? ' (' + x.y + ')' : ''}${x.note ? ' — ' + x.note : ''}`)}${person(cx, foot, ht, x.h >= mean ? c : mix(c, '#ffffff', .35))}`
                    + T(cx, foot - ht - f * .9, `${fmt(x.h, 0)}`, {size: f, weight: 700}) + lines(cx, foot + f * 1.4, wrap(x.name, cw * .95, f, 2), f) + (x.y ? T(cx, foot + f * 3.5, x.y, {size: f * .85, fill: MUTED}) : '') + '</g>'; }); }
        return {h: rowsN * Hrow, svg, legend: [], desc: i18n('Silhouettes des conscrits : {n} hommes, {v} cm en moyenne.', {n: list.length, v: fmt(mean, 1)})};
    }
    const sampleConscripts = () => ({o: {title: i18n('Les conscrits de la famille, à leur taille (exemple inventé)')}, rows: [['Jean MAZAUD', 162, 1852], ['Pierre LACOMBE', 158, 1856], ['Antoine DURAND', 167, 1861], ['Joseph VALOMBRE', 155, 1866], ['Louis MAZAUD', 171, 1881], ['François LACOMBE', 164, 1890], ['Jacques DURAND', 169, 1912]].map(([name, h, y]) => ({name, height: String(h), year: String(y), note: ''}))});
    async function conscriptsFrom(spec) {
        const r = await apiGet('heights'), rows = (r?.rows || []).map(x => ({name: x.name, height: String(x.height), year: String(x.year || ''), note: ''}));
        if (!rows.length) throw new Error(i18n('Aucune taille trouvée : écris « taille 1 m 62 » (ou « 162 cm ») dans un événement militaire ou sa description.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les conscrits de ma base, à leur taille')}};
    }

    /* ═════════ ⇈ Lignée directe ═════════ */
    function directline(spec, W, fs) {
        const o = spec.o || {}, take = k => rowsOf(spec, k, 40).map(r => ({name: str(r.name, 60), dates: str(r.dates, 30), place: str(r.place, 60)})).filter(x => x.name);
        const P = take('pat'), M = take('mat'); if (!P.length && !M.length) return empty(W, fs, 'Ajoute des ancêtres : de père en père (à gauche) et de mère en mère (à droite).');
        const two = P.length && M.length, colW = two ? (W - fs * 2) / 2 : Math.min(W, 420), bh = fs * 3.4, gap = fs * 1.1, n = Math.max(P.length, M.length);
        const pc = color(o.pColor, '#4e79a7'), mc = color(o.mColor, '#e15759'), H = fs * 2 + n * (bh + gap) + fs * 3.6, center = str(o.center, 60);
        let svg = '';
        const col = (list, x, c, title) => { svg += T(x + colW / 2, fs * .8, title, {size: fs * .9, weight: 800, fill: c});
            list.forEach((p, i) => { const y = fs * 2 + (n - 1 - i) * (bh + gap); if (i) svg += `<line x1="${r1(x + colW / 2)}" y1="${r1(y + bh)}" x2="${r1(x + colW / 2)}" y2="${r1(y + bh + gap)}" stroke="${c}" stroke-width="2"/>`;
                svg += `<g data-l17-line="${i}">${tip(`${i + 1}. ${p.name} ${p.dates} ${p.place}`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(colW)}" height="${r1(bh)}" fill="${mix(c, '#ffffff', .86)}" stroke="${INK}" stroke-width="1"/><rect x="${r1(x)}" y="${r1(y)}" width="${r1(fs * .45)}" height="${r1(bh)}" fill="${c}"/>`
                    + T(x + fs * .9, y + bh * .3, cut(p.name, colW - fs * 3, fs * .9), {anchor: 'start', size: fs * .9, weight: 700}) + T(x + fs * .9, y + bh * .7, cut([p.dates, p.place].filter(Boolean).join(' · '), colW - fs * 3, fs * .72), {anchor: 'start', size: fs * .72, fill: MUTED})
                    + T(x + colW - fs * .4, y + bh * .3, `${i + 1}`, {anchor: 'end', size: fs * .7, fill: MUTED}) + '</g>'; });
            if (list.length) svg += `<line x1="${r1(x + colW / 2)}" y1="${r1(fs * 2 + (n - 1) * (bh + gap) + bh)}" x2="${r1(W / 2)}" y2="${r1(H - fs * 3)}" stroke="${c}" stroke-width="2"/>`; };
        if (two) { col(P, 0, pc, i18n('De père en père')); col(M, W - colW, mc, i18n('De mère en mère')); } else col(P.length ? P : M, (W - colW) / 2, P.length ? pc : mc, P.length ? i18n('De père en père') : i18n('De mère en mère'));
        const cw = Math.min(W * .7, textW(center || '?', fs) + fs * 3);
        svg += `<rect x="${r1(W / 2 - cw / 2)}" y="${r1(H - fs * 3)}" width="${r1(cw)}" height="${r1(fs * 2.4)}" fill="${INK}"/>` + T(W / 2, H - fs * 1.8, cut(center || i18n('Moi'), cw - fs, fs), {size: fs, weight: 800, fill: '#ffffff'});
        const ps = P.map(p => p.name.split(' ').slice(1).join(' ')).filter(Boolean), ms = M.map(p => p.name.split(' ').slice(1).join(' ')).filter(Boolean);
        return {h: H, svg, legend: [], desc: i18n('Lignée directe : {p} pères, {m} mères ; noms : {names}.', {p: P.length, m: M.length, names: [...new Set([...ps, ...ms])].slice(0, 8).join(', ')})};
    }
    const sampleDirect = () => ({o: {title: i18n('De père en père, de mère en mère'), center: 'Paul MAZAUD'},
        pat: [['Jean MAZAUD', '1925–1998', 'Aurillac'], ['Pierre MAZAUD', '1896–1970', 'Aurillac'], ['Louis MAZAUD', '1861–1934', 'Murat'], ['Jean MAZAUD', '1832–1901', 'Murat'], ['Antoine MAZAUD', '1801–1866', 'Murat'], ['François MAZAUD', '1770–1831', 'Dienne']].map(([name, dates, place]) => ({name, dates, place})),
        mat: [['Marie LACOMBE', '1929–2011', 'Aurillac'], ['Anne DURAND', '1901–1980', 'Saint-Flour'], ['Louise VALOMBRE', '1873–1950', 'Saint-Flour'], ['Catherine LACOMBE', '1846–1915', 'Allanche'], ['Jeanne DURAND', '1815–1881', 'Allanche']].map(([name, dates, place]) => ({name, dates, place}))});
    async function directFrom(spec) {
        const D = await base(), root = rootOf(D), walk = k => { const out = []; let p = D.byId.get(root[k]); while (p && out.length < 30) { out.push(p); p = D.byId.get(p[k]); } return out; };
        const row = p => ({name: D.nameOf(p), dates: D.isLiving(p) ? '' : [p.by, p.dy].filter(Number.isFinite).join('–'), place: D.isLiving(p) ? '' : D.placeName(p.bp).split(',')[0]});
        const pat = walk('fa').map(row), mat = walk('mo').map(row); if (!pat.length && !mat.length) throw new Error(i18n('Ni père ni mère pour la personne de départ.'));
        return {...spec, pat, mat, o: {...(spec.o || {}), title: i18n('De père en père, de mère en mère'), center: D.nameOf(root)}};
    }

    /* ═════════ ≠ Contradictions entre sources ═════════ */
    function contradict(spec, W, fs) {
        const o = spec.o || {}, groups = new Map();
        rowsOf(spec, 'rows', 2000).forEach(r => { const p = str(r.person, 60), w = str(r.what, 40), d = str(r.date, 40), pl = str(r.place, 60); if (!p || (!d && !pl)) return; const k = p + '¦' + w; if (!groups.has(k)) groups.set(k, {p, w, rows: []}); groups.get(k).rows.push({src: str(r.source, 80) || '?', d, pl}); });
        let G = [...groups.values()].map(g => { const val = r => [r.d, r.pl].filter(Boolean).join(' · '), cnt = new Map(); g.rows.forEach(r => cnt.set(val(r), (cnt.get(val(r)) || 0) + 1)); const best = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]; return {...g, cnt, best: best[0], tie: [...cnt.values()].filter(v => v === best[1]).length > 1, val}; });
        if (o.only !== false) G = G.filter(g => g.cnt.size > 1);
        if (!G.length) return empty(W, fs, o.only !== false && groups.size ? 'Aucune contradiction : toutes les sources disent la même chose.' : 'Ajoute des lignes : la personne, ce qui est dit (naissance, décès…), la source, la date et le lieu donnés.');
        const sw = clamp(W * .4, 120, 360), rowH = fs * 1.5, ok = color(o.okColor, '#2e9e5b'), ko = color(o.koColor, '#c0392b');
        let y = 0, svg = '';
        G.slice(0, 80).forEach((g, gi) => { svg += `<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(rowH * 1.1)}" fill="#e6e9ef" stroke="${INK}" stroke-width=".8"/>` + T(fs * .5, y + rowH * .55, cut(`${g.p} — ${g.w}`, W - fs * 7, fs * .88), {anchor: 'start', size: fs * .88, weight: 800}) + T(W - fs * .5, y + rowH * .55, i18n('{n} versions', {n: g.cnt.size}), {anchor: 'end', size: fs * .72, fill: g.cnt.size > 1 ? ko : ok, weight: 700}); y += rowH * 1.1;
            g.rows.forEach(r => { const v = g.val(r), good = v === g.best && !g.tie, c = g.cnt.size === 1 ? ok : good ? ok : g.tie ? '#f28e2b' : ko;
                svg += `<g data-l17-src="${gi}">${tip(`${r.src} : ${v}`)}<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(rowH)}" fill="#ffffff" stroke="${LINE}" stroke-width=".5"/><rect x="0" y="${r1(y)}" width="${r1(fs * .4)}" height="${r1(rowH)}" fill="${c}"/>`
                    + T(fs * .8, y + rowH / 2, cut(r.src, sw - fs, fs * .78), {anchor: 'start', size: fs * .78}) + T(sw, y + rowH / 2, cut(v, W - sw - fs * 2.4, fs * .82), {anchor: 'start', size: fs * .82, weight: good ? 700 : 400, fill: c})
                    + T(W - fs * .5, y + rowH / 2, `${g.cnt.get(v)}×`, {anchor: 'end', size: fs * .7, fill: MUTED}) + '</g>'; y += rowH; });
            y += fs * .6; });
        return {h: y, svg, legend: legendOf([[i18n('Dit par le plus de sources'), ok], [i18n('À égalité'), '#f28e2b'], [i18n('Diffère'), ko]]), desc: i18n('Contradictions : {n} faits où les sources ne disent pas la même chose.', {n: G.filter(g => g.cnt.size > 1).length})};
    }
    const sampleContradict = () => ({o: {title: i18n('Ce que disent les sources (exemple inventé)')}, rows: [
        ['Jean MAZAUD', 'Naissance', 'Acte de naissance', '14 mars 1832', 'Murat'], ['Jean MAZAUD', 'Naissance', 'Acte de mariage', '14 mars 1832', 'Murat'], ['Jean MAZAUD', 'Naissance', 'Recensement de 1866 (âge 35 ans)', 'vers 1831', ''], ['Jean MAZAUD', 'Naissance', 'Acte de décès', '1833', 'Dienne'],
        ['Marie LACOMBE', 'Décès', 'Acte de décès', '2 février 1889', 'Paris'], ['Marie LACOMBE', 'Décès', 'Succession', '2 février 1889', 'Paris'],
        ['Anne DURAND', 'Mariage', 'Acte de mariage', '12 mai 1860', 'Aurillac'], ['Anne DURAND', 'Mariage', 'Contrat de mariage', '30 avril 1860', 'Aurillac']].map(([person, what, source, date, place]) => ({person, what: i18n(what), source: i18n(source), date, place}))});
    async function contradictFrom(spec, key) {
        const r = await apiGet('contradictions', key === 'all' ? {all: '1'} : {}), rows = (r?.rows || []).map(x => ({person: x.person, what: i18n(x.what), source: x.source, date: x.date || '', place: x.place || ''}));
        if (!rows.length) throw new Error(i18n('Aucun fait raconté par deux sources ou plus.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Ce que disent mes sources'), only: key !== 'all'}};
    }

    /* ═════════ 🖼 Mur des visages ═════════ */
    const IMG_OK = /^data:image\/(png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]+$/;
    const GEN_NAMES = ['Moi', 'Les parents', 'Les grands-parents', 'Les arrière-grands-parents', 'Les arrière-arrière-grands-parents', 'La 6e génération'];
    function facewall(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 200).map(r => ({name: str(r.name, 60), g: Math.max(1, Math.round(n0(r.gen, 1))), img: typeof r.img === 'string' && r.img.length < 600000 && IMG_OK.test(r.img.trim()) ? r.img.trim() : '', dates: str(r.dates, 30)})).filter(x => x.name);
        if (!list.length) return empty(W, fs, 'Ajoute des personnes : le nom, la génération (1 = moi, 2 = les parents…) et une photo (🖼 dans le tableau).');
        const gens = [...new Set(list.map(x => x.g))].sort((a, b) => a - b), want = clamp(n0(o.size, 90), 40, 200), round = o.shape !== 'square';
        let y = 0, svg = '';
        if (o.sepia) svg += `<defs><filter id="l17sepia"><feColorMatrix type="matrix" values=".393 .769 .189 0 0 .349 .686 .168 0 0 .272 .534 .131 0 0 0 0 0 1 0"/></filter></defs>`;
        gens.forEach(g => { const row = list.filter(x => x.g === g), per = Math.max(1, Math.floor(W / (want + fs * .8))), s = Math.min(want, (W - fs * .8 * (Math.min(per, row.length) - 1)) / Math.min(per, row.length)), cellW = s + fs * .8;
            svg += T(0, y + fs * .7, i18n(GEN_NAMES[g - 1] || 'Génération {g}', {g}), {anchor: 'start', size: fs * .9, weight: 800, fill: MUTED}); y += fs * 1.6;
            const lines2 = Math.ceil(row.length / per);
            row.forEach((x, i) => { const r = Math.floor(i / per), k = i % per, inRow = Math.min(per, row.length - r * per), x0 = (W - (inRow * cellW - fs * .8)) / 2 + k * cellW, yy = y + r * (s + fs * 3), id = uid('l17f'), f = clamp(s * .13, 6.5, fs * .8);
                svg += `<g data-l17-face="${esc(x.name)}">${tip(`${x.name}${x.dates ? ' (' + x.dates + ')' : ''}`)}`;
                if (x.img) svg += `<clipPath id="${id}">${round ? `<circle cx="${r1(x0 + s / 2)}" cy="${r1(yy + s / 2)}" r="${r1(s / 2)}"/>` : `<rect x="${r1(x0)}" y="${r1(yy)}" width="${r1(s)}" height="${r1(s)}"/>`}</clipPath><image href="${esc(x.img)}" x="${r1(x0)}" y="${r1(yy)}" width="${r1(s)}" height="${r1(s)}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id})"${o.sepia ? ' filter="url(#l17sepia)"' : ''}/>`;
                else { const ini = x.name.split(/\s+/).map(w => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase(), bg = mix(pick(spec, g, ''), '#ffffff', .55); svg += round ? `<circle cx="${r1(x0 + s / 2)}" cy="${r1(yy + s / 2)}" r="${r1(s / 2)}" fill="${bg}"/>` : `<rect x="${r1(x0)}" y="${r1(yy)}" width="${r1(s)}" height="${r1(s)}" fill="${bg}"/>`; svg += T(x0 + s / 2, yy + s / 2, ini, {size: s * .32, weight: 800, fill: (globalThis.LCNDA_UI?.inkOn?.(bg) || contrast(bg))}); }
                svg += (round ? `<circle cx="${r1(x0 + s / 2)}" cy="${r1(yy + s / 2)}" r="${r1(s / 2)}" fill="none" stroke="${INK}" stroke-width="1.4"/>` : `<rect x="${r1(x0)}" y="${r1(yy)}" width="${r1(s)}" height="${r1(s)}" fill="none" stroke="${INK}" stroke-width="1.4"/>`)
                    + lines(x0 + s / 2, yy + s + f * 1.3, wrap(x.name, cellW - 2, f, 2), f, {weight: 600}) + (x.dates ? T(x0 + s / 2, yy + s + f * 3.4, x.dates, {size: f * .85, fill: MUTED}) : '') + '</g>'; });
            y += lines2 * (s + fs * 3) + fs * .4; });
        const n = list.filter(x => x.img).length;
        return {h: y, svg, legend: [], desc: i18n('Mur des visages : {n} personnes, {p} photos.', {n: list.length, p: n})};
    }
    const sampleFaces = () => ({o: {title: i18n('Les visages de la famille'), shape: 'round', size: 90}, rows: [['Paul MAZAUD', 1, '1958'], ['Jean MAZAUD', 2, '1925–1998'], ['Marie LACOMBE', 2, '1929–2011'], ['Pierre MAZAUD', 3, '1896–1970'], ['Louise DURAND', 3, '1899–1975'], ['Antoine LACOMBE', 3, '1901–1968'], ['Anne VALOMBRE', 3, '1903–1990']].map(([name, gen, dates]) => ({name, gen: String(gen), img: '', dates}))});
    async function facesFrom(spec) {
        const D = await base(), root = rootOf(D), r = await apiGet('faces', {root: String(root.id), gens: '4'}), rows = (r?.rows || []).map(x => ({name: x.name, gen: String(x.gen), img: x.img || '', dates: x.dates || ''}));
        if (!rows.length) throw new Error(i18n('Aucun ancêtre trouvé.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les visages de la famille de {name}', {name: D.nameOf(root)})}};
    }

    /* ═════════ ⊞ Matrice de nuages de points ═════════ */
    const VARS = ['a', 'b', 'c', 'd', 'e'];
    function splom(spec, W, fs) {
        const o = spec.o || {}, data = rowsOf(spec, 'rows', 3000).map(r => ({name: str(r.name, 60), g: str(r.group, 40), v: VARS.map(k => num(r[k]))}));
        const use = VARS.map((k, i) => i).filter(i => data.filter(d => Number.isFinite(d.v[i])).length >= 2);
        if (use.length < 2) return empty(W, fs, 'Ajoute des lignes avec au moins deux chiffres (colonnes A à E) ; écris leurs noms dans les réglages.');
        const n = use.length, lab = fs * 1.2, cs = (W - lab * 2) / n, groups = [...new Set(data.map(d => d.g).filter(Boolean))], gc = g => pick(spec, Math.max(0, groups.indexOf(g)), '');
        const rng = use.map(i => { const v = data.map(d => d.v[i]).filter(Number.isFinite); return ticks(Math.min(...v), Math.max(...v), 3); }), fv = use.map(i => axFmt(data.map(d => d.v[i])));
        const nameOf = i => str(o['l' + VARS[i]], 40) || i18n('Chiffre {k}', {k: VARS[i].toUpperCase()}), dot = clamp(cs * .025, 1.4, 3.4);
        let svg = '';
        use.forEach((ii, r) => use.forEach((jj, c) => { const x0 = lab * 2 + c * cs, y0 = r * cs, pad = cs * .08, sx = v => x0 + pad + (v - rng[c].lo) / ((rng[c].hi - rng[c].lo) || 1) * (cs - 2 * pad), sy = v => y0 + cs - pad - (v - rng[r].lo) / ((rng[r].hi - rng[r].lo) || 1) * (cs - 2 * pad);
            svg += `<rect x="${r1(x0)}" y="${r1(y0)}" width="${r1(cs)}" height="${r1(cs)}" fill="${r === c ? '#f2f4f7' : '#ffffff'}" stroke="${INK}" stroke-width=".7"/>`;
            if (r === c) { const v = data.map(d => d.v[ii]).filter(Number.isFinite), nb = 10, h = new Array(nb).fill(0); v.forEach(x => { h[Math.min(nb - 1, Math.floor((x - rng[c].lo) / ((rng[c].hi - rng[c].lo) || 1) * nb))]++; }); const hm = Math.max(1, ...h), bw = (cs - 2 * pad) / nb;
                h.forEach((k, b) => { const hh = k / hm * (cs * .55); svg += `<rect x="${r1(x0 + pad + b * bw)}" y="${r1(y0 + cs - pad - hh)}" width="${r1(bw * .9)}" height="${r1(hh)}" fill="#9aa4b1"/>`; });
                svg += lines(x0 + cs / 2, y0 + cs * .2, wrap(nameOf(ii), cs * .9, clamp(cs * .085, 6, fs * .82), 2), clamp(cs * .085, 6, fs * .82), {weight: 800}); }
            else data.forEach(d => { if (!Number.isFinite(d.v[ii]) || !Number.isFinite(d.v[jj])) return; svg += `<circle cx="${r1(sx(d.v[jj]))}" cy="${r1(sy(d.v[ii]))}" r="${r1(dot)}" fill="${d.g ? gc(d.g) : pick(spec, 0, '')}" fill-opacity=".7">${tip(`${d.name} : ${nameOf(jj)} ${fv[c](d.v[jj])} · ${nameOf(ii)} ${fv[r](d.v[ii])}`)}</circle>`; });
            if (r === n - 1) svg += T(x0 + pad, y0 + cs + fs * .6, fv[c](rng[c].lo), {anchor: 'start', size: fs * .6, fill: MUTED}) + T(x0 + cs - pad, y0 + cs + fs * .6, fv[c](rng[c].hi), {anchor: 'end', size: fs * .6, fill: MUTED});
            if (c === 0) svg += T(lab * 1.6, y0 + cs - pad, fv[r](rng[r].lo), {anchor: 'end', size: fs * .6, fill: MUTED, rotate: -90}) + T(lab * 1.6, y0 + pad, fv[r](rng[r].hi), {anchor: 'start', size: fs * .6, fill: MUTED, rotate: -90}); }));
        return {h: n * cs + fs * 1.2, svg, legend: legendOf(groups.map(g => [g, gc(g)])), desc: i18n('Matrice de nuages de points : {n} chiffres, {m} lignes.', {n, m: data.length})};
    }
    const sampleSplom = () => { const r = rnd('splom'), rows = []; for (let i = 0; i < 60; i++) { const by = 1750 + Math.floor(r() * 150), kids = Math.max(0, Math.round(7 - (by - 1750) / 35 + (r() - .5) * 4)), age = Math.round(30 + r() * 50 + (by - 1750) / 10), first = Math.round(22 + r() * 10);
        rows.push({name: `${FIRST[i % 2 ? 'f' : 'm'][i % 8]} ${SUR[i % 4]}`, group: i % 2 ? i18n('Femmes') : i18n('Hommes'), a: String(by), b: String(age), c: String(kids), d: kids ? String(first) : '', e: String(Math.round(r() ** 3 * 300))}); }
        return {o: {title: i18n('Cinq chiffres croisés deux à deux (exemple inventé)'), la: i18n('Année de naissance'), lb: i18n('Âge au décès'), lc: i18n('Nombre d’enfants'), ld: i18n('Âge au premier enfant'), le: i18n('Km entre naissance et décès')}, rows}; };
    async function splomFrom(spec) {
        const D = await base(), rows = [];
        D.people.forEach(p => { if (D.isLiving(p) || !Number.isFinite(p.by)) return; const kids = (D.kids.get(p.id) || []).map(id => D.byId.get(id)).filter(Boolean), ky = kids.map(k => k.by).filter(Number.isFinite), a = D.ll(p.bp), b = D.ll(p.dp);
            rows.push({name: D.nameOf(p), group: p.g === 'f' ? i18n('Femmes') : p.g === 'm' ? i18n('Hommes') : '', a: String(p.by), b: Number.isFinite(p.dy) && p.dy >= p.by ? String(p.dy - p.by) : '', c: String(kids.length), d: ky.length ? String(Math.min(...ky) - p.by) : '', e: a && b ? String(Math.round(km(a, b))) : ''}); });
        if (rows.length < 3) throw new Error(i18n('Pas assez de personnes avec leurs dates.'));
        return {...spec, rows: rows.slice(0, 3000), o: {...(spec.o || {}), title: i18n('Mes ancêtres : cinq chiffres croisés'), la: i18n('Année de naissance'), lb: i18n('Âge au décès'), lc: i18n('Nombre d’enfants'), ld: i18n('Âge au premier enfant'), le: i18n('Km entre naissance et décès')}};
    }

    /* ═════════ 🥖 Pouvoir d'achat en jours de travail ═════════ */
    /** le salaire d'une journée de journalier, dans la monnaie de l'année (livres/francs avant 1960, nouveaux francs de 1960 à 2001) — app.js journalierWageSols */
    const wageDay = y => { const f = A()?.journalierWageSols; if (!f || !Number.isFinite(y) || y > 2001) return NaN; const s = f(y); return y >= 1960 ? s / 20 / 100 : s / 20; };
    const money = y => (y < 1795 ? i18n('livres') : y < 1960 ? i18n('francs') : i18n('nouveaux francs'));
    function purchase(spec, W, fs) {
        const o = spec.o || {}, own = num(o.wage);
        const list = rowsOf(spec, 'rows', 80).map(r => { const y = yearOf(r.year), p = num(r.price), w = Number.isFinite(own) && own > 0 ? own : wageDay(y); return {item: str(r.item, 60), icon: str(r.icon, 4), y, p, w, days: Number.isFinite(p) && w > 0 ? p / w : NaN}; }).filter(x => x.item && x.y !== null);
        if (!list.length) return empty(W, fs, 'Ajoute des lignes : une chose, l’année et son prix dans la monnaie de l’époque.');
        const ok = list.filter(x => Number.isFinite(x.days) && x.days > 0), bad = list.length - ok.length;
        if (!ok.length) return empty(W, fs, 'Aucun prix utilisable : il faut une année entre 1550 et 2001 (le salaire du journalier est connu de l’app sur ces années) et un prix.');
        const log = !!o.log, lab = clamp(Math.max(...ok.map(x => textW(`${x.icon} ${x.item} (${yearWord(x.y)})`, fs * .82))) + fs, W * .24, W * .5), Wp = W - lab - fs * 5, bh = clamp(fs * 1.7, 12, 30), maxD = Math.max(...ok.map(x => x.days)), minD = Math.min(...ok.map(x => x.days));
        const sx = d => (log ? (Math.log10(d) - Math.log10(Math.min(minD, 1) / 2)) / (Math.log10(maxD) - Math.log10(Math.min(minD, 1) / 2) || 1) : d / maxD) * Wp, c = color(o.color, '#9c755f');
        let svg = '';
        ok.forEach((x, i) => { const y = i * (bh + fs * .35), w = Math.max(1, sx(x.days)), d = x.days, txt = d < 1 ? i18n('{h} h de travail', {h: fmt(d * 10, 1)}) : d < 600 ? i18n('{d} jours', {d: fmt(d, d < 10 ? 1 : 0)}) : i18n('{y} ans de travail', {y: fmt(d / 300, 1)});
            svg += `<g data-l17-buy="${i}">${tip(`${x.item} (${yearWord(x.y)}) : ${fmtV(x.p)} ${money(x.y)} ; ${i18n('une journée de journalier : {w}', {w: fmtV(x.w) + ' ' + money(x.y)})} → ${txt}`)}`
                + T(lab - fs * .4, y + bh / 2, cut(`${x.icon ? x.icon + ' ' : ''}${x.item} (${yearWord(x.y)})`, lab - fs * .6, fs * .82), {anchor: 'end', size: fs * .82, weight: 600})
                + `<rect x="${r1(lab)}" y="${r1(y)}" width="${r1(w)}" height="${r1(bh)}" fill="${pick(spec, i, '') && o.colorEach ? pick(spec, i, '') : c}" stroke="${INK}" stroke-width=".7"/>` + T(lab + w + fs * .3, y + bh / 2, txt, {anchor: 'start', size: fs * .75, fill: INK}) + '</g>'; });
        const H = ok.length * (bh + fs * .35), note = [i18n('Une journée = le salaire d’un journalier (manœuvre agricole), d’après le barème de l’app ; 10 h de travail par jour, 300 jours par an.'), Number.isFinite(own) && own > 0 ? i18n('Salaire choisi : {w} par jour.', {w: fmtV(own)}) : '', bad ? i18n('{n} lignes sans prix ou hors de 1550-2001.', {n: bad}) : '', str(o.note, 160)].filter(Boolean).join(' ');
        svg += lines(W / 2, H + fs * 1.4, wrap(note, W * .96, fs * .68, 3), fs * .68, {fill: MUTED, italic: true});
        return {h: H + fs * 3.4, svg, legend: [], desc: i18n('Pouvoir d’achat : {n} prix en jours de travail.', {n: ok.length})};
    }
    const BREAD_ICON = '🥖';
    const samplePurchase = () => ({o: {title: i18n('Combien de jours de travail pour…'), note: i18n('Prix de la vache et de la maison : inventés pour l’exemple.')}, rows: [
        [i18n('Un kilo de pain'), '1789', '0.35', '🥖'], [i18n('Un kilo de pain'), '1850', '0.32', '🥖'], [i18n('Un kilo de pain'), '1913', '0.42', '🥖'], [i18n('Un kilo de pain'), '1990', '10', '🥖'],
        [i18n('Une vache'), '1850', '150', '🐄'], [i18n('Une petite maison'), '1880', '3000', '🏠']].map(([item, year, price, icon]) => ({item, year, price, icon}))});
    async function purchaseFrom(spec) {
        const B = window.LCNDA_AUTREFOIS?.BREAD; if (!Array.isArray(B)) throw new Error(i18n('Données absentes de l’app.'));
        const rows = B.filter(([y]) => y <= 2001).map(([y, p]) => ({item: i18n('Un kilo de pain'), year: String(y), price: String(p), icon: BREAD_ICON}));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Un kilo de pain, en temps de travail'), log: true, note: i18n('Prix du pain : barème de l’app (monnaie de chaque année).')}};
    }

    /* ═════════ Le catalogue ═════════ */
    const NEW = {
        pareto: {icon: '📶', label: 'Pareto (les causes les plus fréquentes et le total cumulé)', group: 'Chiffres', render: pareto, noLegend: true, vector: true, noCrit: true, sample: samplePareto,
            help: 'Les causes (ou les noms, les métiers) rangées de la plus fréquente à la plus rare, avec la courbe du total cumulé : souvent, quelques-unes font 80 % de l’ensemble.',
            grids: [{key: 'rows', label: 'Les causes', cols: [C('label', 'Cause'), C('value', 'Nombre', 'number'), C('color', 'Couleur', 'color')]}],
            options: [C('threshold', 'Seuil', 'range', {unit: '%', min: 50, max: 95, step: 5, def: 80}), C('maxBars', 'Barres au plus (le reste dans « Autres »)', 'range', {min: 3, max: 40, def: 15}), C('barColor', 'Couleur des barres', 'color', {def: '#4e79a7'}), C('lineColor', 'Couleur de la courbe', 'color', {def: '#c0392b'})]},
        lorenz: {icon: '⚖', label: 'Courbe de Lorenz (partage des héritages, indice de Gini)', group: 'Chiffres', render: lorenz, legend: 'bottom', vector: true, noCrit: true, sample: sampleLorenz,
            help: 'Montre si un partage est égal : plus la courbe s’éloigne de la diagonale, plus quelques-uns ont beaucoup. L’indice de Gini résume (0 = tous pareils, 1 = un seul a tout). Pour les héritages, les dots, les surfaces.',
            grids: [{key: 'rows', label: 'Les valeurs', cols: [C('name', 'Nom'), C('value', 'Valeur', 'number'), C('year', 'Année'), C('group', 'Groupe (une courbe par groupe)')]}],
            options: [C('unit', 'Unité'), PALETTE_OPT]},
        upset: {icon: '⧉', label: 'UpSet des sources (quelles sources se combinent)', group: 'Ma recherche', render: upset, noLegend: true, vector: true, noCrit: true, sample: sampleUpset,
            help: 'Pour chaque combinaison de sources (état civil seul, état civil + recensement, notaire + paroisse…), le nombre de personnes : une barre par combinaison, des points reliés en dessous. Plus lisible qu’un diagramme de Venn à partir de trois sources.',
            grids: [{key: 'rows', label: 'Les combinaisons', cols: [C('sets', 'Sources ensemble (« État civil + Notaire »)'), C('count', 'Personnes', 'number')]}],
            options: [C('maxCols', 'Combinaisons au plus', 'range', {min: 3, max: 40, def: 20}), C('barColor', 'Couleur des barres', 'color', {def: '#4e79a7'})]},
        stcube: {icon: '🧊', label: 'Cube espace-temps (les lieux au sol, les années en hauteur)', group: 'Lieux', render: stcube, time: cubeTime, legend: 'bottom', vector: true, noCrit: true, sample: sampleCube, afterDraw: cubeDrag,
            help: 'Les lieux à plat (le nord en haut), les années vers le haut : chaque vie devient une ligne qui monte et se déplace. Une ligne droite verticale, c’est rester au même endroit. Glisse dans l’aperçu pour le tourner.',
            grids: [{key: 'rows', label: 'Les étapes', cols: [C('name', 'Personne'), C('year', 'Année'), C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('color', 'Couleur', 'color')]}],
            options: [C('angle', 'Tourner', 'range', {unit: '°', min: 0, max: 359, def: 35}), C('tilt', 'Pencher', 'range', {unit: '°', min: 5, max: 80, def: 30}), C('height', 'Hauteur du cube', 'range', {unit: '%', min: 30, max: 250, def: 100}), C('spin', 'Pendant l’animation, le cube', 'select', {def: 'quarter', choices: [['quarter', 'tourne d’un quart de tour'], ['half', 'tourne d’un demi-tour'], ['full', 'fait un tour complet'], ['none', 'ne tourne pas']]}), C('shadows', 'Ombres au sol', 'check', {def: true}), C('floorLabels', 'Noms des lieux au sol', 'check', {def: true}), PALETTE_OPT]},
        departrose: {icon: '🧭', label: 'Rose des départs (direction et distance)', group: 'Lieux', render: departrose, legend: 'bottom', vector: true, noCrit: true, sample: sampleRose,
            help: 'Une rose des vents : chaque pétale compte les départs dans une direction (16 directions), découpé par distance. On voit tout de suite si la famille montait vers Paris ou descendait vers le sud.',
            grids: [{key: 'rows', label: 'Les départs', cols: [C('direction', 'Direction (N, NE… ou degrés)'), C('km', 'Distance', 'number', {unit: 'km'}), C('count', 'Combien', 'number')]}],
            options: [C('c1', 'Couleur < 10 km', 'color', {def: '#bcd4ee'}), C('c2', 'Couleur 10 à 50 km', 'color', {def: '#7fa7d6'}), C('c3', 'Couleur 50 à 200 km', 'color', {def: '#3f6fb0'}), C('c4', 'Couleur 200 km et plus', 'color', {def: '#173d73'})]},
        barcode: {icon: '▮', label: 'Code-barres d’une vie ou d’une famille', group: 'Frises', render: barcode, legend: 'bottom', vector: true, noCrit: true, sample: sampleBarcode,
            help: 'Un trait fin par événement sur la ligne des années, coloré selon sa sorte : les périodes chargées et les silences de la documentation se voient comme un code-barres.',
            grids: [{key: 'rows', label: 'Les événements', cols: [C('who', 'Qui (une ligne par personne)'), C('date', 'Date'), C('sort', 'Sorte', 'select', {choices: [['n', 'Naissance, baptême'], ['m', 'Mariage, contrat'], ['d', 'Décès, sépulture'], ['r', 'Domicile, recensement'], ['w', 'Travail, service'], ['a', 'Autre']]}), C('label', 'Texte')]}],
            options: [C('barH', 'Hauteur des lignes', 'range', {min: 10, max: 200, def: 34}), C('lineW', 'Épaisseur des traits', 'range', {min: .5, max: 8, step: .5, def: 2})]},
        conscripts: {icon: '🧍', label: 'Silhouettes des conscrits (à leur taille)', group: 'Généalogie', render: conscripts, noLegend: true, vector: true, noCrit: true, sample: sampleConscripts,
            help: 'Les hommes de la famille dessinés à leur taille notée au conseil de révision (registres matricules), sur une toise en centimètres, avec la moyenne.',
            grids: [{key: 'rows', label: 'Les conscrits', cols: [C('name', 'Nom'), C('height', SENS('Taille', 'height'), 'number', {unit: 'cm'}), C('year', 'Classe (année)'), C('note', 'Note')]}],
            options: [C('sort', 'Ordre', 'select', {choices: [['', 'Comme le tableau'], ['height', 'Du plus grand au plus petit'], ['year', 'Par année']]}), C('mean', 'Ligne de la moyenne', 'check', {def: true}), C('scale', 'Échelle', 'range', {min: .5, max: 3, step: .05, def: 1.15}), C('color', 'Couleur', 'color', {def: '#4e79a7'})]},
        directline: {icon: '⇈', label: 'Lignée directe (de père en père, de mère en mère)', group: 'Généalogie', render: directline, noLegend: true, vector: true, noCrit: true, sample: sampleDirect,
            help: 'Deux colonnes qui montent depuis moi : à gauche le père, son père, son père… (le nom de famille qui se transmet) ; à droite la mère, sa mère, sa mère…',
            grids: [{key: 'pat', label: 'De père en père (du plus proche au plus ancien)', cols: [C('name', 'Nom'), C('dates', 'Dates'), C('place', 'Lieu')]}, {key: 'mat', label: 'De mère en mère', cols: [C('name', 'Nom'), C('dates', 'Dates'), C('place', 'Lieu')]}],
            options: [C('center', 'En bas'), C('pColor', 'Couleur des pères', 'color', {def: '#4e79a7'}), C('mColor', 'Couleur des mères', 'color', {def: '#e15759'})]},
        contradict: {icon: '≠', label: 'Contradictions entre sources (dates et lieux qui diffèrent)', group: 'Ma recherche', render: contradict, legend: 'bottom', vector: true, noCrit: true, sample: sampleContradict,
            help: 'Pour chaque fait (une naissance, un décès…) raconté par plusieurs sources : ce que dit chacune. En vert la version la plus répandue, en rouge celles qui diffèrent : là où il faut vérifier.',
            grids: [{key: 'rows', label: 'Ce que disent les sources', cols: [C('person', 'Personne'), C('what', 'Quoi (naissance, décès…)'), C('source', 'Source'), C('date', 'Date donnée'), C('place', 'Lieu donné')]}],
            options: [C('only', 'Seulement les faits où les sources diffèrent', 'check', {def: true}), C('okColor', 'Couleur : la plus répandue', 'color', {def: '#2e9e5b'}), C('koColor', 'Couleur : diffère', 'color', {def: '#c0392b'})]},
        facewall: {icon: '🖼', label: 'Mur des visages par génération', group: 'Généalogie', render: facewall, noLegend: true, vector: true, noCrit: true, sample: sampleFaces,
            help: 'Les portraits rangés par génération : moi, les parents, les grands-parents… Les photos viennent seulement de ta base (la photo principale de chaque personne) ou de ton ordinateur ; sans photo, les initiales.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('name', 'Nom'), C('gen', 'Génération (1 = moi)', 'number'), C('img', 'Image'), C('dates', 'Dates')]}],
            options: [C('shape', 'Forme', 'select', {choices: [['round', 'Ronde'], ['square', 'Carrée']], def: 'round'}), C('size', 'Taille des visages', 'range', {unit: 'px', min: 40, max: 200, def: 90}), C('sepia', 'Ton sépia (photos anciennes)', 'check'), PALETTE_OPT]},
        splom: {icon: '⊞', label: 'Matrice de nuages de points (chiffres croisés deux à deux)', group: 'Chiffres', render: splom, legend: 'bottom', vector: true, noCrit: true, sample: sampleSplom,
            help: 'Jusqu’à cinq chiffres par personne (année de naissance, âge au décès, nombre d’enfants…) croisés deux à deux : chaque case est un nuage de points, la diagonale montre la répartition de chaque chiffre.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('name', 'Nom'), C('group', 'Groupe (couleur)'), ...VARS.map(k => C(k, 'Chiffre ' + k.toUpperCase(), 'number'))]}],
            options: [...VARS.map(k => C('l' + k, 'Nom du chiffre ' + k.toUpperCase())), PALETTE_OPT]},
        purchase: {icon: '🥖', label: 'Pouvoir d’achat (un prix en jours de travail)', group: 'Chiffres', render: purchase, noLegend: true, vector: true, noCrit: true, sample: samplePurchase,
            help: 'Un prix d’autrefois converti en journées de travail d’un journalier de la même année (barème de l’app, de 1550 à 2001) : un kilo de pain, une vache, une maison… On compare enfin des prix de siècles différents.',
            grids: [{key: 'rows', label: 'Les prix', cols: [C('item', 'Chose'), C('year', 'Année'), C('price', 'Prix (monnaie de l’époque)', 'number'), C('icon', 'Symbole')]}],
            options: [C('wage', 'Salaire d’une journée (vide = le barème de l’app)', 'number'), C('log', 'Échelle logarithmique', 'check'), C('color', 'Couleur', 'color', {def: '#9c755f'}), C('note', 'Note sous le dessin')]},
    };
    const APPS = {
        pareto: [['name', '🌳 Les noms de famille de ma base', paretoFrom], ['occ', '🌳 Les métiers de ma base', paretoFrom], ['place', '🌳 Les lieux de naissance de ma base', paretoFrom]],
        lorenz: [['her', '🏛 Les successions de ma base (valeur des biens)', lorenzFrom]],
        upset: [['src', '🌳 Les sources de mes personnes', upsetFrom]],
        stcube: [['tree', '🌳 Les ancêtres de la personne de départ (4 générations)', cubeFrom]],
        departrose: [['life', '🌳 Du lieu de naissance au lieu de décès', roseFrom], ['gen', '🌳 Du lieu de naissance des parents à celui de l’enfant', roseFrom]],
        barcode: [['life', '🌳 La vie de la personne de départ', barcodeFrom], ['family', '🌳 La famille (3 générations)', barcodeFrom]],
        conscripts: [['h', '🎖 Les tailles notées dans ma base', conscriptsFrom]],
        directline: [['tree', '🌳 La personne de départ', directFrom]],
        contradict: [['diff', '🌳 Les faits où mes sources diffèrent', contradictFrom], ['all', '🌳 Tous les faits racontés par plusieurs sources', contradictFrom]],
        facewall: [['tree', '🌳 Les ancêtres de la personne de départ (photos de la base)', facesFrom]],
        splom: [['tree', '🌳 Mes personnes (dates, enfants, distances)', splomFrom]],
        purchase: [['bread', '🥖 Le prix du pain, de 1600 à 2001', purchaseFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => { kind.app = appOf(k, APPS[k] || []); if (!K[k]) K[k] = kind; });
    if (ext.diagramLogigramme?.dataPane && K.facewall) K.facewall.dataPane = ext.diagramLogigramme.dataPane; // la colonne « Image » : 🖼 choisir, ✕ enlever

    /* ═════════ Des réglages en plus sur des sortes existantes ═════════ */
    // 🪭 l'éventail coloré par métier (le réglage existe déjà : « Partir des données » → les métiers) : un modèle prêt dans la galerie
    if (K.fan && !K.fan.presets) {
        const OCC = ['Cultivateur', 'Tisserand', 'Meunier', 'Maréchal-ferrant', 'Domestique', 'Instituteur'], OC = ['#59a14f', '#4e79a7', '#edc948', '#9c755f', '#bab0ac', '#e15759'];
        K.fan.presets = [{id: 'base', label: K.fan.label, sample: K.fan.sample},
            {id: 'metiers', icon: '🪭', label: 'Éventail coloré par métier', sample: () => ({o: {title: i18n('Les métiers de mes ancêtres'), shape: 'half', gens: 5, scale: 'cat', labels: 'both'},
                rows: L17.H.sampleAnc(5).filter(r => +r.sosa > 1).map(r => ({sosa: r.sosa, name: r.name, value: i18n(OCC[(+r.sosa * 5) % OCC.length]), detail: r.dates})), cats: OCC.map((v, i) => ({value: i18n(v), color: OC[i]}))})}];
    }
    // 🧭 la carte en étoile (« araignée ») : tous les liens d'un lieu, droits — un modèle prêt
    if (K.flowmap && !K.flowmap.presets && typeof K.flowmap.sample === 'function') {
        const spider = () => { const s = K.flowmap.sample(), hub = 'Rennes', names = Object.values(s.places || {}).map(p => p.n).filter(n => n && n !== hub);
            return {...s, o: {...s.o, title: i18n('Une carte en étoile : tous les liens de Rennes'), subtitle: '', hub, curve: 0, colorBy: 'dest'}, rows: names.slice(0, 14).map((n, i) => (i % 3 === 2 ? {from: n, to: hub, value: String(1 + (i % 4))} : {from: hub, to: n, value: String(2 + (i * 7) % 9)}))}; };
        K.flowmap.presets = [{id: 'base', label: K.flowmap.label, sample: K.flowmap.sample}, {id: 'araignee', icon: '🕸', label: 'Carte en étoile (araignée : les liens d’un lieu)', sample: spider}];
    }
    // ☁️ le nuage de mots dans une forme : la France, un arbre, une silhouette, un cercle (les mots ne sortent pas de la forme)
    const SHAPES = {
        france: [[.47, .02], [.6, .07], [.7, .15], [.83, .2], [.95, .25], [.9, .4], [.86, .52], [.92, .62], [.93, .76], [.85, .86], [.72, .88], [.6, .95], [.47, .93], [.36, .98], [.2, .93], [.2, .8], [.24, .64], [.16, .5], [.03, .42], [.02, .32], [.2, .3], [.32, .26], [.37, .12]],
        tree: [[.5, .01], [.72, .08], [.86, .22], [.93, .4], [.86, .56], [.68, .66], [.57, .66], [.57, .97], [.43, .97], [.43, .66], [.32, .66], [.14, .56], [.07, .4], [.14, .22], [.28, .08]],
        person: [[.5, 0], [.61, .04], [.64, .15], [.59, .24], [.78, .3], [.86, .55], [.76, .56], [.7, .4], [.68, .62], [.66, 1], [.53, 1], [.5, .68], [.47, 1], [.34, 1], [.32, .62], [.3, .4], [.24, .56], [.14, .55], [.22, .3], [.41, .24], [.36, .15], [.39, .04]],
    };
    const inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    function shapedCloud(spec, W, fs) {
        const o = spec.o || {}, sh = o.shape, words = rowsOf(spec).map((r, i) => ({w: str(r.word, 40), v: Math.max(0, n0(r.weight, 1)), c: pick(spec, i, r.color)})).filter(x => x.w).sort((a, b) => b.v - a.v).slice(0, 220);
        if (!words.length) return null;
        const H = clamp(num(o.height) || W * (sh === 'person' ? 1.1 : sh === 'tree' ? 1 : .9), 120, 1600), S = Math.min(W, H / (sh === 'person' ? 1.1 : 1)), ox = (W - S) / 2, sy = H / (sh === 'circle' ? S : 1);
        const inside = sh === 'circle' ? (x, y) => Math.hypot(x - W / 2, y - H / 2) < Math.min(W, H) / 2 - 2 : (x, y) => inPoly((x - ox) / S, y / H, SHAPES[sh]);
        const boxIn = (x, y, w, h) => inside(x, y) && inside(x + w, y) && inside(x, y + h) && inside(x + w, y + h) && inside(x + w / 2, y + h / 2);
        const max = words[0].v, min = words[words.length - 1].v, big = clamp(num(o.maxFont) || S / (words.length < 30 ? 6.5 : 9), 12, 140), small = Math.max(7, big / 8), placed = [];
        let svg = `<path d="${sh === 'circle' ? `M${r1(W / 2 - Math.min(W, H) / 2 + 2)},${r1(H / 2)}a${r1(Math.min(W, H) / 2 - 2)},${r1(Math.min(W, H) / 2 - 2)} 0 1,0 ${r1(Math.min(W, H) - 4)},0a${r1(Math.min(W, H) / 2 - 2)},${r1(Math.min(W, H) / 2 - 2)} 0 1,0 ${r1(-(Math.min(W, H) - 4))},0` : 'M' + SHAPES[sh].map(([a, b]) => `${r1(ox + a * S)},${r1(b * H)}`).join('L') + 'Z'}" fill="${color(o.shapeFill, '#f2f4f7')}" stroke="${o.outline === false ? 'none' : LINE}" stroke-width="1.2"/>`;
        const pts = []; for (let y = 2; y < H; y += Math.max(3, H / 90)) for (let x = 2; x < W; x += Math.max(3, W / 90)) if (inside(x, y)) pts.push([x, y]);
        const cx = pts.reduce((s, p) => s + p[0], 0) / (pts.length || 1), cy = pts.reduce((s, p) => s + p[1], 0) / (pts.length || 1); pts.sort((p, q) => Math.hypot(p[0] - cx, p[1] - cy) - Math.hypot(q[0] - cx, q[1] - cy));
        let n = 0;
        words.forEach((x, i) => { for (let size = small + (big - small) * (max > min ? Math.sqrt((x.v - min) / (max - min)) : 1); size >= small * .8; size *= .82) { const w = textW(x.w, size), h = size * 1.02;
            const p = pts.find(([px, py]) => { const bx = px - w / 2, by = py - h / 2; return boxIn(bx, by, w, h) && !placed.some(b => bx < b.x + b.w && bx + w > b.x && by < b.y + b.h && by + h > b.y); });
            if (p) { placed.push({x: p[0] - w / 2, y: p[1] - h / 2, w, h}); n++; svg += `<g>${tip(`${x.w} : ${fmt(x.v, 1)}`)}${T(p[0], p[1], x.w, {size, weight: i < 5 ? 700 : 500, fill: x.c})}</g>`; break; } } });
        return {h: H, svg, legend: [], desc: i18n('Nuage de mots en forme : {n} mots sur {m}.', {n, m: words.length})};
    }
    if (K.wordcloud && !K.wordcloud.__l17) { const base0 = K.wordcloud.render; K.wordcloud.__l17 = true;
        K.wordcloud.render = (spec, W, fs) => (SHAPES[spec?.o?.shape] || spec?.o?.shape === 'circle' ? shapedCloud(spec, W, fs) || base0(spec, W, fs) : base0(spec, W, fs));
        K.wordcloud.options = [...(K.wordcloud.options || []), C('shape', 'Forme du nuage', 'select', {choices: [['', 'Libre (un ovale)'], ['france', 'La carte de France'], ['tree', 'Un arbre'], ['person', 'Une silhouette'], ['circle', 'Un cercle']]}), C('shapeFill', 'Couleur de la forme', 'color', {def: '#f2f4f7', when: s => !!s.o?.shape}), C('outline', 'Contour de la forme', 'check', {def: true, when: s => !!s.o?.shape})];
        K.wordcloud.vector = K.wordcloud.vector ?? true; }
    // 🧭 loin du berceau en cercles concentriques : un cercle par génération, à sa distance du berceau
    function cradleRings(spec, W, fs) {
        const o = spec.o || {}, val = o.value === 'median' ? 'median' : 'avg', list = rowsOf(spec).map(r => ({gen: Math.round(num(r.gen)), v: num(r[val]), max: num(r.max), n: num(r.n)})).filter(r => r.gen > 0 && Number.isFinite(r.v) && r.v >= 0).sort((a, b) => a.gen - b.gen);
        if (!list.length) return null;
        const S = Math.min(W, 620), cx = W / 2, cy = S / 2, Rr = S / 2 - fs * 1.4, top = Math.max(1, ...list.map(r => (o.showMax && Number.isFinite(r.max) ? r.max : r.v))), tk = ticks(0, top, 4), rad = v => v / tk.hi * Rr, c = color(o.barColor, '#4e79a7');
        let svg = '';
        tk.ticks.filter(t => t > 0).forEach(t => { svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rad(t))}" fill="none" stroke="${LINE}" stroke-dasharray="3 3"/>` + T(cx + rad(t) * .71 + 3, cy + rad(t) * .71, `${fmt(t, 0)} km`, {anchor: 'start', size: fs * .65, fill: MUTED}); });
        list.forEach((r, i) => { const rr = rad(r.v), a = -Math.PI / 2 + (i - (list.length - 1) / 2) * .32, col = mix(c, INK, i / Math.max(1, list.length) * .5);
            svg += `<g data-l17-ring="${r.gen}">${tip(i18n('Génération {g} : {km} km', {g: r.gen, km: fmt(r.v, 0)}))}<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Math.max(1.5, rr))}" fill="${col}" fill-opacity="${r1(.1 - i * .006 > .03 ? .1 - i * .006 : .03)}" stroke="${col}" stroke-width="2"/>`;
            if (o.showMax && Number.isFinite(r.max)) svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(rad(r.max))}" fill="none" stroke="${col}" stroke-width=".8" stroke-dasharray="1 3"/>`;
            svg += `<circle cx="${r1(cx + Math.cos(a) * rr)}" cy="${r1(cy + Math.sin(a) * rr)}" r="3" fill="${col}"/>` + T(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr - fs * .7, r.gen === 1 ? i18n('Moi') : `G${r.gen}`, {size: fs * .72, weight: 800, fill: col}) + '</g>'; });
        svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(fs * .4)}" fill="${INK}"/>` + T(cx, cy + fs, i18n('le berceau'), {size: fs * .7, fill: MUTED});
        const sum = o.summary !== false && spec.ref ? i18n('Distance au {ref}.', {ref: str(spec.ref, 120)}) : '';
        return {h: S + (sum ? fs * 1.6 : 0), svg: svg + (sum ? T(cx, S + fs * .6, sum, {size: fs * .8, fill: MUTED}) : ''), legend: [], desc: i18n('Loin du berceau en cercles : {n} générations, jusqu’à {km} km.', {n: list.length, km: fmt(Math.max(...list.map(r => r.v)), 0)})};
    }
    if (K.vieberceau && !K.vieberceau.__l17) { const base0 = K.vieberceau.render; K.vieberceau.__l17 = true;
        K.vieberceau.render = (spec, W, fs) => (spec?.o?.view === 'rings' ? cradleRings(spec, W, fs) || base0(spec, W, fs) : base0(spec, W, fs));
        K.vieberceau.options = [C('view', 'Dessin', 'select', {choices: [['', 'Des barres'], ['rings', 'Des cercles concentriques autour du berceau']]}), ...(K.vieberceau.options || [])];
        K.vieberceau.vector = K.vieberceau.vector ?? true;
        if (!K.vieberceau.presets && typeof K.vieberceau.sample === 'function') K.vieberceau.presets = [{id: 'base', label: K.vieberceau.label, sample: K.vieberceau.sample}, {id: 'rings', icon: '◎', label: 'Loin du berceau en cercles concentriques', sample: () => { const s = K.vieberceau.sample(); return {...s, o: {...(s.o || {}), view: 'rings'}}; }}]; }

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /course de barres|bar chart race|classement (qui bouge|anime|au fil)/, kind: 'barrace', reason: 'Une course de barres : un classement qui se refait année après année.'},
        {rx: /gapminder|bulles? qui bougent|bulles? animees?/, kind: 'bubblemove', reason: 'Des bulles qui bougent : deux chiffres et une taille, année après année.'},
        {rx: /vie en (semaines|mois)|life in weeks|une case par (semaine|mois)/, kind: 'lifeweeks', reason: 'Une vie en cases : une case par semaine ou par mois.'},
        {rx: /riviere de vie|foyer qui (grandit|s.?agrandit)|taille du foyer/, kind: 'liferiver', reason: 'Une rivière de vie : le foyer qui s’élargit et se resserre.'},
        {rx: /marey|horaires? (des|de) trains?|graphique (des|de) trains?|marche des trains/, kind: 'marey', reason: 'Un graphique de Marey : les trains en lignes obliques, distance × heure.'},
        {rx: /araignee|carte en etoile|spider/, kind: 'flowmap', preset: 'araignee', reason: 'Une carte en étoile : tous les liens d’un lieu.'},
        {rx: /arbre (decoratif|a feuilles|fleuri|en fleurs)|affiche (de|d.?un) arbre|poster/, kind: 'decotree', reason: 'Un arbre décoratif à afficher, en feuilles et en fleurs.'},
        {rx: /cercle des cousins|mes cousins|cousins? (germains?|issus?)/, kind: 'cousinring', reason: 'Le cercle des cousins : un anneau par degré.'},
        {rx: /tableau des parentes|qui est quoi|mode de bretagne|nom (du|d.?un) lien de parente|degre de parente/, kind: 'kincanon', reason: 'Le tableau des parentés : le nom de chaque lien.'},
        {rx: /eventail.*metier|metiers? (des|de mes) ancetres en eventail/, kind: 'fan', preset: 'metiers', reason: 'L’éventail d’ascendance coloré par métier.'},
        {rx: /climat|temperatures?|hivers?|prix du ble|disette/, kind: 'twotier', reason: 'Une frise à deux étages : la famille en haut, le climat ou les prix en bas.'},
        {rx: /noms? qui se ressemblent|graphies?|variantes? (du|de|des) noms?|dendrogramme/, kind: 'namedendro', reason: 'Un dendrogramme des noms qui se ressemblent.'},
        {rx: /jour (de|du) l.?annee|jour et (le )?mois|anniversaires?|jour x mois|matrice (des )?jours/, kind: 'daymonth', reason: 'Une matrice jour × mois : 12 lignes, 31 colonnes.'},
        {rx: /pareto|80 ?%|20 ?%|causes? (les plus|principales)/, kind: 'pareto', reason: 'Un Pareto : les causes les plus fréquentes et le total cumulé.'},
        {rx: /lorenz|gini|inegalit|heritages?|successions?|partage (des|du) bien/, kind: 'lorenz', reason: 'Une courbe de Lorenz : le partage était-il égal ?'},
        {rx: /upset|combinaisons? de sources|quelles sources|sources (qui se )?combin/, kind: 'upset', reason: 'Un UpSet : quelles sources se combinent.'},
        {rx: /cube|espace.?temps|en 3 ?d|trois dimensions/, kind: 'stcube', reason: 'Un cube espace-temps : les lieux au sol, les années en hauteur.'},
        {rx: /rose des (departs|vents)|direction (des|de) departs?|dans quelle direction|vers le nord|vers le sud/, kind: 'departrose', reason: 'Une rose des départs : direction et distance.'},
        {rx: /code.?barres?|barcode/, kind: 'barcode', reason: 'Un code-barres : un trait par événement.'},
        {rx: /conscrits?|taille (des|de mes) (ancetres|hommes)|registres? matricules?|toise|silhouettes?/, kind: 'conscripts', reason: 'Des silhouettes de conscrits à leur taille.'},
        {rx: /pere en pere|mere en mere|lignee (directe|paternelle|maternelle)|ligne directe|patrilign|matrilign/, kind: 'directline', reason: 'La lignée directe, de père en père et de mère en mère.'},
        {rx: /contradiction|sources? (qui )?(different|se contredisent|ne disent pas)|versions? differentes/, kind: 'contradict', reason: 'Les contradictions entre sources.'},
        {rx: /visages?|portraits?|photos? (des|de mes) ancetres|trombinoscope/, kind: 'facewall', reason: 'Un mur des visages par génération.'},
        {rx: /matrice de (nuages|points)|splom|croiser (plusieurs|des) chiffres|tous les chiffres croises/, kind: 'splom', first: true, reason: 'Une matrice de nuages de points.'},
        {rx: /pouvoir d.?achat|jours? de travail|combien (ca|cela) coutait|prix (du|d.?un) pain/, kind: 'purchase', reason: 'Le pouvoir d’achat : un prix en jours de travail.'},
        {rx: /nuage de mots? (en|dans une) forme|nuage en forme/, kind: 'wordcloud', reason: 'Un nuage de mots dans une forme (carte, arbre, silhouette).'},
        {rx: /cercles? concentriques?|loin du berceau en cercles/, kind: 'vieberceau', preset: 'rings', reason: 'Loin du berceau, en cercles concentriques.'},
    ];
    // les plus précis (first) passent devant les mots déjà là (« matrice de nuages de points » avant « matrice » → tableau 2 × 2)
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
    ext.diagramLot17b = {KINDS: Object.keys(NEW), gini, setsOf, degOf, bearing, wageDay, inPoly, SHAPES, shapedCloud, cradleRings};
})();
