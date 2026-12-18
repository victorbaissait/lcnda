/* LCNDA — 📊 Diagrammes du lot 17 ter, première moitié (suite de heritage-diagram-lot17.js, mêmes outils : ext.diagramLot17.H) :
 *  🕯 nameend     — Le nom va-t-il s'éteindre ? Les branches qui portent encore le nom, la dernière naissance de chacune ;
 *  📅 weekmonth   — Jour de la semaine × mois des mariages (ou des baptêmes, des naissances) : 7 × 12 cases ;
 *  ⏳ genlength   — Durée d'une génération : l'âge du père et de la mère à la naissance de l'enfant de la lignée, siècle par siècle ;
 *  🪨 strata      — Strates des générations : une couche par génération, épaisse comme son nombre d'ancêtres, colorée par lieu ou métier ;
 *  🚗 tour        — Tournée de visites (mairies, archives, cimetières) : le plus court chemin calculé sur l'ordinateur, à vol d'oiseau
 *                   (plus proche voisin puis 2-opt), sans aucun service d'itinéraire, et la liste à imprimer ; le même calcul pas à pas
 *                   (tourSteps) sert à « ▶ Rejouer la tournée » (🚗 Tournée animée, heritage-tournee-animee.js) ;
 *  🎂 atage       — « À ton âge… » : ce que vivait chaque ancêtre au même âge que toi (ou l'âge choisi) ;
 *  🧬 dnashare    — Part d'ADN théorique de chaque ancêtre (1/2, 1/4, 1/8…) en rectangles — l'hérédité réelle varie ;
 *  👪 blended     — Famille recomposée : remariages, demi-frères et demi-sœurs, beaux-parents.
 * « Partir des données » : la base (anim_people) et api diagram_lot17&what=dates|blended (lib/diagram_lot17ter.php), avec la règle des
 * exports : une fiche confidentielle n'est jamais prise, un vivant n'est jamais nommé (« Personne vivante ») et ses dates ne sont pas prises.
 * La suite (carrière, maisonnée, terres, dots, constellation, météo, cernes, vies alignées) : heritage-diagram-lot17d.js.
 * Essai : tests/test-diagrammes-lot17ter.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, esc, num, n0, color, clamp, r1, fmt, fmtV, textW, cut, T, tip, rowsOf, str, C, empty, fold, contrast, mix, pal, pick, rnd, yearOf, NOWY, INK, MUTED, LINE, ticks, yearAxis, wrap, lines, legendOf,
        base, rootOf, sosaOf, km, appOf, yearWord, sampleAnc, FIRST, SUR, dayMonth, PALETTE_OPT} = L17.H;
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };
    const yOf = v => { const y = yearOf(v); return y === null ? NaN : Math.round(y); };
    const YES = v => /^(1|oui|o|yes|y|x|true|vrai|✓)$/i.test(str(v, 8));

    /* ═════════ 🕯 Le nom va-t-il s'éteindre ? ═════════ */
    /** l'arbre des porteurs du nom : {nodes, roots, branches: [{leaf, alive, last}], alive, ended, lastBirth} */
    function nameEnd(rowsIn, o = {}) {
        const recent = Number.isFinite(num(o.recent)) ? num(o.recent) : NOWY - 60, women = !!o.womenPass;
        const nodes = rowsIn.map((r, i) => ({i, name: str(r.name, 70), father: str(r.father, 70), f: /^(f|w|femme|fille|female)/i.test(str(r.sex, 10)), born: yOf(r.born), died: yOf(r.died), living: YES(r.living), kids: []})).filter(n => n.name).slice(0, 400);
        const byName = new Map(); nodes.forEach(n => { if (!byName.has(n.name)) byName.set(n.name, n); });
        const roots = [];
        nodes.forEach(n => { const p = n.father && n.father !== n.name ? byName.get(n.father) : null; if (p && !isAnc(n, p)) { p.kids.push(n); n.parent = p; } else roots.push(n); });
        function isAnc(n, p) { for (let q = p, k = 0; q && k < 500; q = q.parent, k++) if (q === n) return true; return false; }
        const passes = n => !n.f || women;
        const self = n => n.living || (Number.isFinite(n.born) && n.born >= recent && !Number.isFinite(n.died));
        const walk = n => { n.kids.sort((a, b) => (Number.isFinite(a.born) ? a.born : 1e9) - (Number.isFinite(b.born) ? b.born : 1e9));
            n.kids.forEach(walk); const ks = passes(n) ? n.kids : [];
            n.carrier = passes(n); n.alive = (n.carrier && self(n)) || ks.some(k => k.alive);
            n.last = Math.max(Number.isFinite(n.born) ? n.born : -Infinity, ...ks.map(k => k.last)); };
        roots.forEach(walk);
        const branches = []; const leaf = n => { const ks = n.carrier ? n.kids : []; if (!ks.length) { if (n.carrier) branches.push({leaf: n, alive: n.alive, last: n.last}); } else ks.forEach(leaf); }; roots.forEach(leaf);
        const alive = branches.filter(b => b.alive).length, lastBirth = Math.max(-Infinity, ...nodes.map(n => (Number.isFinite(n.born) ? n.born : -Infinity)));
        return {nodes, roots, branches, alive, ended: branches.length - alive, lastBirth: Number.isFinite(lastBirth) ? lastBirth : null};
    }
    function nameend(spec, W, fs) {
        const o = spec.o || {}, E = nameEnd(rowsOf(spec, 'rows', 400), o); if (!E.nodes.length) return empty(W, fs, 'Ajoute les porteurs du nom : un nom, le nom de son père (tel qu’écrit dans le tableau), l’année de naissance.');
        const ac = color(o.aliveColor, '#2e9e5b'), ec = color(o.endColor, '#9aa4b1'), fc = '#e15759';
        // un arbre en retrait (comme un sommaire) : une ligne par personne, les enfants sous leur père, décalés
        let row = 0; const place = (n, d) => { n.d = d; n.y = row++; n.kids.forEach(k => place(k, d + 1)); };
        E.roots.forEach(n => place(n, 0));
        const rh = clamp(fs * 1.45, 12, 28), top = fs * .3, ind = clamp(fs * 1.3, 8, 22), X = d => fs * .6 + d * ind, Y = y => top + y * rh + rh / 2;
        let svg = '';
        E.nodes.forEach(n => { if (!n.parent) return; const p = n.parent, c = n.alive ? ac : ec;
            svg += `<path d="M${r1(X(p.d))},${r1(Y(p.y))} V${r1(Y(n.y))} H${r1(X(n.d))}" fill="none" stroke="${c}" stroke-width="${n.alive ? 2.2 : 1.1}"${n.alive ? '' : ' stroke-dasharray="4 3"'}/>`; });
        E.nodes.forEach(n => { const x = X(n.d), y = Y(n.y), c = n.f && !o.womenPass ? fc : n.alive ? ac : ec, end = !n.kids.length || (n.f && !o.womenPass), lw = W - x - fs * 4.2;
            const tag = n.living ? ' ●' : end && n.carrier && !n.alive ? ' ⊘' : '', dates = n.living ? '' : [n.born, n.died].filter(Number.isFinite).join('–');
            svg += `<g data-l17t-name="${n.i}">${tip(`${n.name}${dates ? ' (' + dates + ')' : ''} — ${i18n(n.f && !o.womenPass ? 'Une fille : elle porte le nom sans le transmettre' : n.alive ? 'Branche qui porte encore le nom' : 'Branche éteinte')}`)}`
                + `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(clamp(fs * .32, 2.5, 7))}" fill="${c}" stroke="${INK}" stroke-width=".7"/>`
                + T(x + fs * .55, y, cut(n.name + tag, lw, fs * .78), {anchor: 'start', size: fs * .78, weight: n.alive ? 700 : 400, fill: n.alive ? INK : MUTED})
                + (dates ? T(W, y, dates, {anchor: 'end', size: fs * .7, fill: MUTED}) : '') + '</g>'; });
        const H = top + Math.max(1, row) * rh + fs * .4, surname = str(o.surname, 40);
        const sum = E.branches.length ? i18n('{a} branche(s) sur {n} portent encore le nom{s} ; dernière naissance connue : {y}.', {a: E.alive, n: E.branches.length, s: surname ? ' ' + surname : '', y: E.lastBirth ?? '—'}) : '';
        const note = i18n('Encore porté : une personne vivante, ou née après {y} sans date de décès. Le nom passe par les fils{w}.', {y: Number.isFinite(num(o.recent)) ? num(o.recent) : NOWY - 60, w: o.womenPass ? ' ' + i18n('et par les filles') : ''});
        svg += T(0, H + fs * .7, sum, {anchor: 'start', size: fs * .85, weight: 700, fill: E.alive ? ac : INK}) + lines(W / 2, H + fs * 2.2, wrap(note, W * .96, fs * .68, 2), fs * .68, {fill: MUTED, italic: true});
        return {h: H + fs * 3.4, svg, legend: [], desc: i18n('Le nom va-t-il s’éteindre : {a} branche(s) encore portée(s) sur {n}.', {a: E.alive, n: E.branches.length})};
    }
    const sampleNameEnd = () => ({o: {title: i18n('Le nom MAZAUD va-t-il s’éteindre ?'), surname: 'MAZAUD', recent: 1965}, rows: [
        ['Antoine MAZAUD', '', 'm', 1702, 1771], ['Jean MAZAUD', 'Antoine MAZAUD', 'm', 1731, 1790], ['Pierre MAZAUD', 'Antoine MAZAUD', 'm', 1735, 1760], ['Marie MAZAUD', 'Antoine MAZAUD', 'f', 1738, 1801],
        ['Joseph MAZAUD', 'Jean MAZAUD', 'm', 1760, 1832], ['Louis MAZAUD', 'Jean MAZAUD', 'm', 1764, 1840], ['François MAZAUD', 'Joseph MAZAUD', 'm', 1791, 1860], ['Anne MAZAUD', 'Joseph MAZAUD', 'f', 1794, 1870],
        ['Jacques MAZAUD', 'Louis MAZAUD', 'm', 1795, 1851], ['Guillaume MAZAUD', 'François MAZAUD', 'm', 1822, 1899], ['Jean-Pierre MAZAUD', 'François MAZAUD', 'm', 1826, 1828], ['Pierre-Louis MAZAUD', 'Jacques MAZAUD', 'm', 1830, 1880],
        ['Louis-Marie MAZAUD', 'Guillaume MAZAUD', 'm', 1858, 1931], ['Catherine MAZAUD', 'Pierre-Louis MAZAUD', 'f', 1862, 1940], ['Antoine-Jean MAZAUD', 'Louis-Marie MAZAUD', 'm', 1889, 1962], ['Joseph-Marie MAZAUD', 'Louis-Marie MAZAUD', 'm', 1892, 1915],
        ['Paul MAZAUD', 'Antoine-Jean MAZAUD', 'm', 1924, 1999], ['Jean-Paul MAZAUD', 'Paul MAZAUD', 'm', 1958, '', '1'], ['Louise MAZAUD', 'Paul MAZAUD', 'f', 1961, '', '1'], ['Thomas MAZAUD', 'Jean-Paul MAZAUD', 'm', 1990, '', '1']]
        .map(([name, father, sex, born, died, living]) => ({name, father, sex, born: String(born), died: String(died), living: living || ''}))});
    async function nameEndFrom(spec) {
        const D = await base(), root = rootOf(D), sur = fold(str(spec.o?.surname, 40) || root.l), rows = [], seen = new Map(); let liv = 0;
        if (!sur) throw new Error(i18n('La personne de départ n’a pas de nom de famille.'));
        const bearers = D.people.filter(p => fold(p.l) === sur).sort((a, b) => (Number.isFinite(a.by) ? a.by : 3000) - (Number.isFinite(b.by) ? b.by : 3000)).slice(0, 400);
        const label = p => { if (seen.has(p.id)) return seen.get(p.id); let n = D.isLiving(p) ? i18n('Personne vivante') + (++liv > 1 ? ' ' + liv : '') : D.nameOf(p);
            if (!D.isLiving(p) && [...seen.values()].includes(n)) n += Number.isFinite(p.by) ? ` (${p.by})` : ` (${p.id})`; seen.set(p.id, n); return n; };
        bearers.forEach(label);
        bearers.forEach(p => { const fa = D.byId.get(p.fa), liv0 = D.isLiving(p);
            rows.push({name: label(p), father: fa && fold(fa.l) === sur && seen.has(fa.id) ? label(fa) : '', sex: p.g === 'f' ? 'f' : 'm', born: liv0 || !Number.isFinite(p.by) ? '' : String(p.by), died: liv0 || !Number.isFinite(p.dy) ? '' : String(p.dy), living: liv0 ? '1' : ''}); });
        if (!rows.length) throw new Error(i18n('Personne ne porte ce nom dans ta base.'));
        const S = String(root.l || '').toUpperCase();
        return {...spec, rows, o: {...(spec.o || {}), surname: S, title: i18n('Le nom {name} va-t-il s’éteindre ?', {name: S})}};
    }

    /* ═════════ 📅 Jour de la semaine × mois ═════════ */
    const WEEK = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
    const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
    const MSHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    /** « 12 mars 1820 », « 1820-03-12 », « 12/03/1820 » → [jour de la semaine (0 = lundi … 6 = dimanche), mois (0-11)] ; null sinon (ou avant 1583 : calendrier julien) */
    function weekdayOf(t) {
        const dm = dayMonth(t), m = String(t ?? '').match(/(?:^|\D)(\d{4})(?:\D|$)/); if (!dm || !m) return null;
        const y = +m[1], [d, mo] = dm; if (y < 1583 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
        const dt = new Date(Date.UTC(y, mo - 1, d)); if (dt.getUTCMonth() !== mo - 1) return null;
        return [(dt.getUTCDay() + 6) % 7, mo - 1];
    }
    function weekmonth(spec, W, fs) {
        const o = spec.o || {}, g = Array.from({length: 7}, () => new Array(12).fill(0)); let bad = 0;
        rowsOf(spec, 'rows', 20000).forEach(r => { const d = str(r.date, 60); if (!d) return; const x = weekdayOf(d), c = Number.isFinite(num(r.count)) ? Math.max(0, num(r.count)) : 1; if (!x) { bad++; return; } g[x[0]][x[1]] += c; });
        const tot = g.flat().reduce((a, b) => a + b, 0); if (!tot) return empty(W, fs, 'Ajoute des dates au jour près (12 mars 1850, 1850-03-12…) : une ligne par mariage, baptême ou naissance.');
        const sun = o.weekStart === 'sun', order = sun ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
        const max = Math.max(...g.flat()), lab = clamp(textW('mercredi', fs * .8) + fs * .6, fs * 3.2, W * .22), right = fs * 3, cw = (W - lab - right) / 12, ch = clamp(cw * .62, 14, fs * 2.6), c = color(o.color, '#7b4fa0'), top = fs * 1.4;
        const showN = o.numbers !== false && cw > fs * 1.6, rowT = g.map(r => r.reduce((a, b) => a + b, 0)), colT = MONTHS.map((_, m) => g.reduce((a, r) => a + r[m], 0)), rMax = Math.max(1, ...rowT), cMax = Math.max(1, ...colT);
        let svg = '';
        MONTHS.forEach((m, j) => { svg += T(lab + (j + .5) * cw, fs * .6, cw > fs * 4.2 ? i18n(m) : i18n(MSHORT[j]), {size: clamp(cw * .2, 6, fs * .75), fill: MUTED}); });
        order.forEach((wd, i) => { const y = top + i * ch; svg += T(lab - fs * .35, y + ch / 2, i18n(WEEK[wd]), {anchor: 'end', size: clamp(ch * .55, 6.5, fs * .8), weight: wd >= 5 ? 700 : 400});
            g[wd].forEach((v, j) => { const x = lab + j * cw, t = max ? v / max : 0, isMax = v === max && v > 0;
                svg += `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(cw)}" height="${r1(ch)}" fill="${v ? mix('#ffffff', c, .12 + .88 * t) : '#ffffff'}" stroke="${isMax ? INK : '#d5d9df'}" stroke-width="${isMax ? 1.6 : .5}">${tip(`${i18n(WEEK[wd])}, ${i18n(MONTHS[j])} : ${fmt(v, 0)}`)}</rect>`;
                if (showN && v) svg += T(x + cw / 2, y + ch / 2, fmt(v, 0), {size: clamp(Math.min(cw, ch) * .42, 6, fs * .72), fill: t > .55 ? '#ffffff' : INK}); });
            svg += `<rect x="${r1(W - right + fs * .3)}" y="${r1(y + ch * .18)}" width="${r1((right - fs * .4) * rowT[wd] / rMax)}" height="${r1(ch * .64)}" fill="${c}" fill-opacity=".6"/>` + T(W - fs * .1, y + ch / 2, fmt(rowT[wd], 0), {anchor: 'end', size: clamp(ch * .5, 6, fs * .7)}); });
        const H = top + 7 * ch, bh = fs * 2.2;
        colT.forEach((v, j) => { const h = bh * v / cMax; svg += `<rect x="${r1(lab + j * cw + cw * .2)}" y="${r1(H + fs * .3 + bh - h)}" width="${r1(cw * .6)}" height="${r1(h)}" fill="${c}" fill-opacity=".6"/>`; });
        const what = str(o.what, 40) || i18n('mariages'), best = order.map(wd => [rowT[wd], wd]).sort((a, b) => b[0] - a[0])[0];
        const sum = i18n('{n} {what} ; le jour le plus fréquent : le {d} ({p} %).', {n: fmt(tot, 0), what, d: i18n(WEEK[best[1]]), p: fmt(best[0] / tot * 100, 0)}) + (bad ? ' ' + i18n('{n} dates incomplètes ou d’avant 1583 laissées de côté.', {n: bad}) : '');
        svg += lines(W / 2, H + bh + fs * 1.6, wrap(sum, W * .96, fs * .76, 2), fs * .76, {fill: MUTED});
        return {h: H + bh + fs * 3, svg, legend: [], desc: i18n('Jour de la semaine × mois : {n} {what}.', {n: fmt(tot, 0), what})};
    }
    const sampleWeek = () => { const r = rnd('semaine'), rows = []; const months = [1, 1, 2, 2, 2, 4, 5, 6, 6, 7, 9, 10, 10, 11, 11, 11]; // (peu de mariages en mars et en décembre : Carême, Avent)
        for (let i = 0; i < 160; i++) { const y = 1780 + Math.floor(r() * 120), m = months[Math.floor(r() * months.length)], pref = y < 1860 ? [1, 1, 1, 0, 2, 3] : [5, 5, 5, 1, 0, 3]; // mardi autrefois, samedi ensuite
            const target = pref[Math.floor(r() * pref.length)]; let d = 1 + Math.floor(r() * 27); for (let k = 0; k < 7; k++) { const w = weekdayOf(`${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`); if (w && w[0] === target) break; d = d % 28 + 1; }
            rows.push({date: `${d} ${MONTHS[m - 1]} ${y}`, count: ''}); }
        return {o: {title: i18n('Quel jour se mariait-on ? (exemple inventé)'), what: i18n('mariages')}, rows}; };
    async function weekFrom(spec, key) {
        const r = await apiGet('dates', {which: key}), rows = (r?.rows || []).filter(x => weekdayOf(x.date)).map(x => ({date: x.date, count: ''}));
        if (!rows.length) throw new Error(i18n('Aucune date au jour près dans ta base pour ces événements.'));
        const what = i18n({marr: 'mariages', bapt: 'baptêmes', birt: 'naissances'}[key]);
        return {...spec, rows, o: {...(spec.o || {}), what, title: i18n('Quel jour de la semaine ? Les {what} de ma base', {what})}};
    }

    /* ═════════ ⏳ Durée d'une génération ═════════ */
    /** {all, father, mother, n, byCentury: [{c, f, m, nf, nm, all}], ages: [{c, side, age}]} — âge du parent à la naissance (12 à 75 ans) */
    function genLength(rowsIn) {
        const ages = rowsIn.map(r => { const a = yOf(r.parentBorn), b = yOf(r.childBorn), side = /^(m|mere|mère|f|mother|w)/i.test(str(r.side, 10)) ? 'm' : 'p'; return {side, age: b - a, c: Math.floor(b / 100) + 1, born: b, parent: str(r.parent, 60), child: str(r.child, 60)}; }).filter(x => Number.isFinite(x.age) && x.age >= 12 && x.age <= 75);
        const avg = l => (l.length ? l.reduce((s, x) => s + x.age, 0) / l.length : NaN), cs = [...new Set(ages.map(x => x.c))].sort((a, b) => a - b);
        return {n: ages.length, all: avg(ages), father: avg(ages.filter(x => x.side === 'p')), mother: avg(ages.filter(x => x.side === 'm')), ages,
            byCentury: cs.map(c => { const l = ages.filter(x => x.c === c), f = l.filter(x => x.side === 'p'), m = l.filter(x => x.side === 'm'); return {c, f: avg(f), m: avg(m), nf: f.length, nm: m.length, all: avg(l)}; })};
    }
    const centName = c => i18n('{n}e siècle', {n: c >= 1 && c <= 30 ? ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'][c] || String(c) : String(c)});
    function genlength(spec, W, fs) {
        const o = spec.o || {}, G = genLength(rowsOf(spec, 'rows', 3000)); if (!G.n) return empty(W, fs, 'Ajoute des lignes : le parent (père ou mère), son année de naissance et celle de son enfant.');
        const fc = color(o.fColor, '#4e79a7'), mc = color(o.mColor, '#e15759'), L = fs * 2.6, Wp = W - L - fs, Hp = clamp(W * .38, 150, 380), lo = 10, hi = 60, Y = v => Hp - (clamp(v, lo, hi) - lo) / (hi - lo) * Hp;
        const cw = Wp / G.byCentury.length, bw = Math.min(cw * .32, fs * 3);
        let svg = '';
        [10, 20, 30, 40, 50, 60].forEach(t => { svg += `<line x1="${r1(L)}" y1="${r1(Y(t))}" x2="${r1(L + Wp)}" y2="${r1(Y(t))}" stroke="${LINE}" stroke-width=".5"/>` + T(L - fs * .3, Y(t), `${t}`, {anchor: 'end', size: fs * .7, fill: MUTED}); });
        svg += T(fs * .2, -fs * .1, i18n('ans'), {anchor: 'start', size: fs * .7, fill: MUTED});
        const r = rnd('gen');
        G.byCentury.forEach((b, i) => { const cx = L + (i + .5) * cw;
            [['p', b.f, b.nf, fc, -1], ['m', b.m, b.nm, mc, 1]].forEach(([side, v, n, c, s]) => { if (!Number.isFinite(v)) return; const x = cx + s * (bw / 2 + 2) - bw / 2;
                svg += `<g data-l17t-gen="${b.c}${side}">${tip(`${centName(b.c)} — ${i18n(side === 'p' ? 'pères' : 'mères')} : ${fmt(v, 1)} ${i18n('ans')} (${n})`)}<rect x="${r1(x)}" y="${r1(Y(v))}" width="${r1(bw)}" height="${r1(Hp - Y(v))}" fill="${c}" fill-opacity=".8" stroke="${INK}" stroke-width=".7"/>`
                    + (Hp - Y(v) > fs * 1.4 ? T(x + bw / 2, Hp - fs * .7, fmt(v, 0), {size: clamp(bw * .45, 6, fs * .78), weight: 800, fill: contrast(c)}) : '') + '</g>';
                if (o.dots !== false) G.ages.filter(a => a.c === b.c && a.side === side).slice(0, 200).forEach(a => { svg += `<circle cx="${r1(x + bw * (.2 + r() * .6))}" cy="${r1(Y(a.age))}" r="1.6" fill="${INK}" fill-opacity=".45">${a.parent || a.child ? tip(`${[a.parent, a.child].filter(Boolean).join(' → ')} (${a.born}) : ${a.age} ${i18n('ans')}`) : ''}</circle>`; }); });
            svg += T(cx, Hp + fs * .8, centName(b.c), {size: fs * .75}); });
        if (Number.isFinite(G.all)) svg += `<line x1="${r1(L)}" y1="${r1(Y(G.all))}" x2="${r1(L + Wp)}" y2="${r1(Y(G.all))}" stroke="${INK}" stroke-dasharray="6 4" stroke-width="1.2"/>` + T(L + Wp, Y(G.all) - fs * .5, i18n('moyenne : {v} ans', {v: fmt(G.all, 1)}), {anchor: 'end', size: fs * .72, weight: 700});
        svg += `<rect x="${r1(L)}" y="0" width="${r1(Wp)}" height="${r1(Hp)}" fill="none" stroke="${INK}"/>`;
        const sum = i18n('Une génération ≈ {a} ans (pères : {f} ans, mères : {m} ans), sur {n} naissances.', {a: fmt(G.all, 1), f: Number.isFinite(G.father) ? fmt(G.father, 1) : '—', m: Number.isFinite(G.mother) ? fmt(G.mother, 1) : '—', n: G.n});
        svg += lines(W / 2, Hp + fs * 2.3, wrap(sum, W * .96, fs * .8, 2), fs * .8, {weight: 700});
        return {h: Hp + fs * 4, svg, legend: legendOf([[i18n('Âge du père'), fc], [i18n('Âge de la mère'), mc]]), desc: sum};
    }
    const sampleGen = () => { const all = sampleAnc(8), rows = all.filter(x => +x.sosa > 1).map(x => { const s = +x.sosa, child = all.find(y => +y.sosa === s >> 1), b = parseInt(x.dates, 10), cb = parseInt(child.dates, 10);
        return {child: child.name, parent: x.name, side: s % 2 ? 'm' : 'p', parentBorn: String(b - (s % 2 ? 0 : 4) - (s % 3)), childBorn: String(cb)}; });
        return {o: {title: i18n('Combien d’années dure une génération ?')}, rows}; };
    async function genFrom(spec) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 12), rows = [];
        S.forEach((p, s) => { if (s < 2) return; const ch = S.get(s >> 1); if (!ch || D.isLiving(p) || D.isLiving(ch) || !Number.isFinite(p.by) || !Number.isFinite(ch.by)) return;
            rows.push({child: D.nameOf(ch), parent: D.nameOf(p), side: s % 2 ? 'm' : 'p', parentBorn: String(p.by), childBorn: String(ch.by)}); });
        if (!rows.length) throw new Error(i18n('Il faut des ancêtres avec leur année de naissance et celle de leur enfant.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('La durée d’une génération chez les ancêtres de {name}', {name: D.nameOf(root)})}};
    }

    /* ═════════ 🪨 Strates des générations ═════════ */
    function strata(spec, W, fs) {
        const o = spec.o || {}, m = new Map(), cats = new Map();
        rowsOf(spec, 'rows', 3000).forEach(r => { const g = Math.round(num(r.gen)), c = str(r.category, 50) || i18n('Inconnu'), v = num(r.count); if (!(g >= 1 && g <= 30) || !Number.isFinite(v) || v <= 0) return;
            if (!m.has(g)) m.set(g, new Map()); m.get(g).set(c, (m.get(g).get(c) || 0) + v); cats.set(c, (cats.get(c) || 0) + v); });
        if (!m.size) return empty(W, fs, 'Ajoute des lignes : la génération (1 = moi), ce qui colore (un lieu, un métier) et le nombre d’ancêtres.');
        const unk = i18n('Inconnu'), catList = [...cats.entries()].sort((a, b) => (a[0] === unk) - (b[0] === unk) || b[1] - a[1]).map(x => x[0]), top = clamp(Math.round(n0(o.maxCats, 8)), 2, 16);
        const shown = catList.slice(0, top), other = i18n('Autres'), colOf = c => (c === unk ? '#d9dde2' : c === other ? '#9aa4b1' : pick(spec, shown.indexOf(c), ''));
        const gens = [...m.keys()].sort((a, b) => b - a), tot = g => [...m.get(g).values()].reduce((a, b) => a + b, 0), maxT = Math.max(...gens.map(tot));
        const lab = clamp(fs * 6.5, 50, W * .3), Wp = W - lab, unit = clamp(n0(o.thick, 1), .3, 4) * clamp(fs * 2.4, 14, 40) / Math.sqrt(Math.max(1, maxT) / 4);
        const th = g => clamp(Math.sqrt(tot(g)) * unit, fs * 1.1, fs * 6);
        let y = 0, svg = ''; const r = rnd('strates');
        gens.forEach(g => { const h = th(g), t = tot(g), seg = new Map(); m.get(g).forEach((v, c) => { const k = shown.includes(c) ? c : other; seg.set(k, (seg.get(k) || 0) + v); });
            let x = lab; const order = [...shown, other].filter(c => seg.has(c));
            const wave = (yy, amp) => { let d = `M${r1(lab)},${r1(yy)}`; for (let k = 1; k <= 12; k++) d += ` L${r1(lab + Wp * k / 12)},${r1(yy + (r() - .5) * amp)}`; return d; };
            order.forEach(c => { const w = Wp * seg.get(c) / t, col = colOf(c);
                svg += `<g data-l17t-stratum="${g}">${tip(i18n('Génération {g} — {c} : {n} sur {t}', {g, c, n: fmt(seg.get(c), 0), t: fmt(t, 0)}))}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}" fill="${col}" stroke="${INK}" stroke-width=".6"/>`;
                if (w > textW(c, fs * .7) + fs * .6 && h > fs * 1.05) svg += T(x + w / 2, y + h / 2, cut(c, w - fs * .4, fs * .7), {size: fs * .7, fill: contrast(col)});
                svg += '</g>'; x += w; });
            svg += `<path d="${wave(y, h * .12)}" fill="none" stroke="${INK}" stroke-opacity=".35" stroke-width=".8"/>`;
            svg += T(lab - fs * .4, y + h / 2 - (h > fs * 2 ? fs * .45 : 0), g === 1 ? i18n('Moi') : i18n('Génération {g}', {g}), {anchor: 'end', size: fs * .78, weight: 700});
            if (h > fs * 2) svg += T(lab - fs * .4, y + h / 2 + fs * .5, i18n('{n} ancêtres', {n: fmt(t, 0)}), {anchor: 'end', size: fs * .68, fill: MUTED});
            y += h; });
        svg += `<rect x="${r1(lab)}" y="0" width="${r1(Wp)}" height="${r1(y)}" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
        const by = str(o.by, 40) || i18n('lieu de naissance');
        svg += T(lab, y + fs * .9, i18n('Les plus anciens en haut, moi en bas ; l’épaisseur suit le nombre d’ancêtres, la couleur : {by}.', {by}), {anchor: 'start', size: fs * .7, fill: MUTED, italic: true});
        return {h: y + fs * 1.6, svg, legend: legendOf([...shown, ...(catList.length > top ? [other] : [])].map(c => [c, colOf(c)])), desc: i18n('Strates : {g} générations, {n} couleurs.', {g: gens.length, n: shown.length})};
    }
    const sampleStrata = () => { const P = ['Aurillac', 'Murat', 'Saint-Flour', 'Clermont-Ferrand', 'Lyon', 'Paris'], rows = [];
        [[1, [[5, 1]]], [2, [[5, 1], [3, 1]]], [3, [[5, 2], [0, 1], [3, 1]]], [4, [[0, 4], [1, 2], [3, 1]]], [5, [[0, 7], [1, 5], [2, 3]]], [6, [[0, 12], [1, 9], [2, 6], [-1, 3]]], [7, [[0, 14], [1, 13], [2, 8], [-1, 19]]]]
            .forEach(([gen, l]) => l.forEach(([p, n]) => rows.push({gen: String(gen), category: p < 0 ? i18n('Inconnu') : P[p], count: String(n)})));
        return {o: {title: i18n('Mes ancêtres en strates, génération après génération'), by: i18n('lieu de naissance')}, rows}; };
    async function strataFrom(spec, key) {
        const D = await base(), root = rootOf(D), gens = clamp(Math.round(n0(spec.o?.gens, 8)), 2, 12), S = sosaOf(D, root, gens), m = new Map(), unk = i18n('Inconnu');
        S.forEach((p, s) => { const g = Math.floor(Math.log2(s)) + 1, c = D.isLiving(p) ? unk : (key === 'occ' ? String(p.occ || '').split(/[,;/]/)[0].trim() : D.placeName(p.bp).split(',')[0].trim()) || unk, k = g + '\u0001' + c; m.set(k, (m.get(k) || 0) + 1); });
        if (S.size < 2) throw new Error(i18n('Il faut au moins les parents de la personne de départ.'));
        return {...spec, rows: [...m.entries()].map(([k, v]) => { const [gen, category] = k.split('\u0001'); return {gen, category, count: String(v)}; }),
            o: {...(spec.o || {}), by: i18n(key === 'occ' ? 'métier' : 'lieu de naissance'), title: i18n(key === 'occ' ? 'Les métiers en strates, génération après génération' : 'Les lieux de naissance en strates, génération après génération')}};
    }

    /* ═════════ 🚗 Tournée de visites ═════════ */
    /** la longueur (km) d'un parcours (ordre d'indices), retour au départ si round */
    const tourLen = (order, pts, round) => { let s = 0; for (let i = 1; i < order.length; i++) s += km(pts[order[i - 1]], pts[order[i]]); if (round && order.length > 2) s += km(pts[order.at(-1)], pts[order[0]]); return s; };
    /** le plus court chemin (à vol d'oiseau) : plus proche voisin depuis start, puis 2-opt ; pts = [[lat, lon]] → {order, km} */
    function tour(pts, opts = {}) { const g = tourSteps(pts, opts); let r = g.next(); while (!r.done) r = g.next(); return r.value; }
    /** ▶ le même calcul, pas à pas (🚗 Tournée animée, heritage-tournee-animee.js : des milliers d'étapes sans figer l'écran) :
     *  un générateur qui rend la main de temps en temps (yield = avancement de 0 à 1) et finit par {order, km} ;
     *  dist : la distance comparée (km par défaut) ; budget : le temps donné au 2-opt (ms ; sans limite par défaut) */
    function* tourSteps(pts, {start = 0, round = true, dist = km, budget = Infinity} = {}) {
        const n = pts.length; if (!n) return {order: [], km: 0}; start = clamp(Math.round(start), 0, n - 1);
        const left = new Set(pts.map((_, i) => i)), order = [start]; left.delete(start);
        while (left.size) { const last = pts[order.at(-1)]; let best = -1, bd = Infinity; left.forEach(i => { const d = dist(last, pts[i]); if (d < bd) { bd = d; best = i; } }); order.push(best); left.delete(best); if (!(order.length & 31)) yield order.length / n * .3; }
        // 2-opt : on retourne un morceau du parcours tant que ça raccourcit (le départ reste en tête)
        let better = true, guard = 0; const t0 = Date.now();
        pass: while (better && guard++ < 200) { better = false;
            for (let i = 1; i < n - 1; i++) {
                for (let j = i + 1; j < n; j++) {
                    const a = pts[order[i - 1]], b = pts[order[i]], c = pts[order[j]], d = j + 1 < n ? pts[order[j + 1]] : round ? pts[order[0]] : null;
                    const before = dist(a, b) + (d ? dist(c, d) : 0), after = dist(a, c) + (d ? dist(b, d) : 0);
                    if (after < before - 1e-9) { order.splice(i, j - i + 1, ...order.slice(i, j + 1).reverse()); better = true; } }
                if (!(i & 15) && n > 64) { if (Date.now() - t0 > budget) break pass; yield .3 + .7 * Math.min(.99, budget < Infinity ? (Date.now() - t0) / budget : i / n); } } }
        return {order, km: tourLen(order, pts, round)};
    }
    const VISIT = {mairie: ['🏛', '#4e79a7', 'Mairie'], archives: ['📚', '#9c755f', 'Archives'], cimetiere: ['🪦', '#59a14f', 'Cimetière'], eglise: ['🔔', '#b07aa1', 'Église'], autre: ['📍', '#f28e2b', 'Autre']};
    const visitOf = v => { const s = fold(v); return VISIT[s] ? s : /mair|civil/.test(s) ? 'mairie' : /arch/.test(s) ? 'archives' : /cimet|tomb|sepul/.test(s) ? 'cimetiere' : /egli|paroi|chap/.test(s) ? 'eglise' : 'autre'; };
    function tourdraw(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 60).map((r, i) => ({i, name: str(r.name, 60), kind: visitOf(r.kind), place: str(r.place, 60), ll: [num(r.lat), num(r.lon)], note: str(r.note, 80)}))
            .filter(x => x.name && Number.isFinite(x.ll[0]) && Number.isFinite(x.ll[1]) && Math.abs(x.ll[0]) <= 90 && Math.abs(x.ll[1]) <= 180);
        if (!list.length) return empty(W, fs, 'Ajoute les lieux à visiter : un nom, la sorte (mairie, archives, cimetière…), la latitude et la longitude.');
        const startName = fold(o.start), s0 = Math.max(0, startName ? list.findIndex(x => fold(x.name) === startName || fold(x.place) === startName) : 0), round = o.round !== false;
        const pts = list.map(x => x.ll), T0 = o.optimise === false ? {order: [s0, ...list.map((_, i) => i).filter(i => i !== s0)], km: 0} : tour(pts, {start: s0, round});
        T0.km = tourLen(T0.order, pts, round);
        const naive = tourLen(list.map((_, i) => i), pts, round);
        // la carte : projection simple (équirectangulaire corrigée par la latitude moyenne)
        const lat0 = pts.reduce((s, p) => s + p[0], 0) / pts.length, kx = Math.cos(lat0 * Math.PI / 180), xs = pts.map(p => p[1] * kx), ys = pts.map(p => -p[0]);
        const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys), span = Math.max(maxX - minX, maxY - minY, .02);
        const M = fs * 1.6, mapW = W, mapH = clamp(W * (maxY - minY + span * .15) / (maxX - minX + span * .15), W * .45, W * 1.05), sc = Math.min((mapW - 2 * M) / Math.max(maxX - minX, span * .2), (mapH - 2 * M) / Math.max(maxY - minY, span * .2));
        const P = i => [M + (xs[i] - minX) * sc + ((mapW - 2 * M) - (maxX - minX) * sc) / 2, M + (ys[i] - minY) * sc + ((mapH - 2 * M) - (maxY - minY) * sc) / 2];
        const lc = color(o.lineColor, '#c0392b');
        let svg = `<rect x="0" y="0" width="${r1(mapW)}" height="${r1(mapH)}" fill="${color(o.bg, '#f4f1e8')}" stroke="${INK}" stroke-width="1.2"/>`;
        for (let k = 1; k < 6; k++) svg += `<line x1="${r1(mapW * k / 6)}" y1="0" x2="${r1(mapW * k / 6)}" y2="${r1(mapH)}" stroke="${LINE}" stroke-width=".4"/><line x1="0" y1="${r1(mapH * k / 6)}" x2="${r1(mapW)}" y2="${r1(mapH * k / 6)}" stroke="${LINE}" stroke-width=".4"/>`;
        const path = [...T0.order, ...(round && T0.order.length > 2 ? [T0.order[0]] : [])].map(P);
        svg += `<polyline points="${path.map(([x, y]) => `${r1(x)},${r1(y)}`).join(' ')}" fill="none" stroke="${lc}" stroke-width="2.4" stroke-linejoin="round"/>`;
        const rr = clamp(fs * .75, 7, 13);
        T0.order.forEach((i, k) => { const [x, y] = P(i), v = VISIT[list[i].kind];
            svg += `<g data-l17t-stop="${k + 1}">${tip(`${k + 1}. ${list[i].name} (${i18n(v[2])})${list[i].place ? ' — ' + list[i].place : ''}`)}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(rr)}" fill="${v[1]}" stroke="${INK}" stroke-width="1.2"/>` + T(x, y, String(k + 1), {size: rr * 1.05, weight: 800, fill: '#ffffff'});
            if (o.labels !== false) svg += T(x + rr + 3, y - rr * .9, cut(list[i].name, W * .32, fs * .7), {anchor: x > mapW * .7 ? 'end' : 'start', size: fs * .7, weight: 600, extra: x > mapW * .7 ? ` dx="${r1(-2 * rr - 6)}"` : ''});
            svg += '</g>'; });
        // la liste à imprimer
        let y = mapH + fs * 1.4, cum = 0; const col2 = W * .62;
        svg += T(0, y, i18n('Ordre de visite'), {anchor: 'start', size: fs * .85, weight: 800}) + T(W, y, i18n('km (à vol d’oiseau)'), {anchor: 'end', size: fs * .72, fill: MUTED}); y += fs * 1.3;
        T0.order.forEach((i, k) => { const d = k ? km(pts[T0.order[k - 1]], pts[i]) : 0; cum += d; const v = VISIT[list[i].kind];
            svg += `<line x1="0" y1="${r1(y + fs * .65)}" x2="${r1(W)}" y2="${r1(y + fs * .65)}" stroke="${LINE}" stroke-width=".5"/>` + T(0, y, `${k + 1}.`, {anchor: 'start', size: fs * .76, weight: 700})
                + T(fs * 1.6, y, cut(`${v[0]} ${list[i].name}${list[i].place ? ' — ' + list[i].place : ''}`, col2 - fs * 2, fs * .76), {anchor: 'start', size: fs * .76})
                + T(W, y, k ? `+${fmt(d, d < 10 ? 1 : 0)} (${fmt(cum, 0)})` : i18n('départ'), {anchor: 'end', size: fs * .72, fill: MUTED}); y += fs * 1.3; });
        if (round && T0.order.length > 2) { const d = km(pts[T0.order.at(-1)], pts[T0.order[0]]); cum += d; svg += T(fs * 1.6, y, i18n('retour au départ'), {anchor: 'start', size: fs * .76, italic: true}) + T(W, y, `+${fmt(d, 0)} (${fmt(cum, 0)})`, {anchor: 'end', size: fs * .72, fill: MUTED}); y += fs * 1.3; }
        const sp = clamp(n0(o.speed, 50), 5, 130), hrs = T0.km * 1.3 / sp;
        const sum = i18n('Total : {k} km à vol d’oiseau ({n} étapes) ; sur la route, comptez environ {r} km, soit {h} à {s} km/h.', {k: fmt(T0.km, 0), n: list.length, r: fmt(T0.km * 1.3, 0), h: hrs >= 1 ? i18n('{h} h {m}', {h: Math.floor(hrs), m: String(Math.round((hrs % 1) * 60)).padStart(2, '0')}) : i18n('{m} min', {m: Math.round(hrs * 60)}), s: fmt(sp, 0)})
            + (o.optimise !== false && naive > T0.km + .5 ? ' ' + i18n('Dans l’ordre du tableau : {k} km.', {k: fmt(naive, 0)}) : '');
        const note = i18n('Calculé sur l’ordinateur, sans service d’itinéraire : distances en ligne droite, plus proche voisin puis améliorations « 2-opt ». C’est un très bon ordre, pas toujours le meilleur ; les routes réelles sont plus longues.');
        svg += lines(W / 2, y + fs * .6, wrap(sum, W * .96, fs * .78, 3), fs * .78, {weight: 700}) + lines(W / 2, y + fs * 3.4, wrap(note, W * .96, fs * .66, 3), fs * .66, {fill: MUTED, italic: true});
        return {h: y + fs * 5, svg, legend: legendOf(Object.values(VISIT).filter(v => list.some(x => VISIT[x.kind] === v)).map(v => [`${v[0]} ${i18n(v[2])}`, v[1]])), desc: i18n('Tournée de visites : {n} étapes, {k} km à vol d’oiseau.', {n: list.length, k: fmt(T0.km, 0)})};
    }
    const sampleTour = () => ({o: {title: i18n('Ma tournée dans le Cantal (exemple)'), start: i18n('Archives du Cantal'), round: true, speed: 50}, rows: [
        [i18n('Archives du Cantal'), 'archives', 'Aurillac', 44.926, 2.443], [i18n('Mairie de Murat'), 'mairie', 'Murat', 45.110, 2.869], [i18n('Cimetière de Murat'), 'cimetiere', 'Murat', 45.105, 2.875],
        [i18n('Mairie de Saint-Flour'), 'mairie', 'Saint-Flour', 45.034, 3.093], [i18n('Mairie d’Allanche'), 'mairie', 'Allanche', 45.229, 2.935], [i18n('Cimetière de Dienne'), 'cimetiere', 'Dienne', 45.150, 2.775],
        [i18n('Église de Vic-sur-Cère'), 'eglise', 'Vic-sur-Cère', 44.980, 2.625], [i18n('Mairie de Neussargues'), 'mairie', 'Neussargues', 45.130, 2.975]].map(([name, kind, place, lat, lon]) => ({name, kind, place, lat: String(lat), lon: String(lon), note: ''}))});
    async function tourFrom(spec, key) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 6), ids = new Set([...S.values()].filter(p => !D.isLiving(p)).map(p => p.id)), m = new Map();
        D.events.forEach(([pid, , slug, pl]) => { if ((key === 'tree' && !ids.has(pid)) || !D.ll(pl)) return; const p = D.byId.get(pid); if (!p || D.isLiving(p)) return;
            const kind = /deat|dec|buri|inh|sep/.test(slug) ? 'cimetiere' : /birt|nais|bap|chr|marr|mari/.test(slug) ? 'mairie' : ''; if (!kind) return; const k = pl + '|' + kind; m.set(k, (m.get(k) || 0) + 1); });
        const rows = [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, n]) => { const [pl, kind] = k.split('|'), name = D.placeName(Number(pl)).split(',')[0].trim(), ll = D.ll(Number(pl));
            return {name: i18n(kind === 'mairie' ? 'Mairie de {p}' : 'Cimetière de {p}', {p: name}), kind, place: name, lat: String(ll[0]), lon: String(ll[1]), note: i18n('{n} événements', {n})}; });
        if (!rows.length) throw new Error(i18n('Aucun lieu avec ses coordonnées pour ces ancêtres (ajoute la latitude et la longitude des lieux).'));
        return {...spec, rows, o: {...(spec.o || {}), start: '', title: i18n(key === 'tree' ? 'Tournée sur les traces de mes ancêtres' : 'Tournée des lieux de ma base')}};
    }

    /* ═════════ 🎂 À ton âge… ═════════ */
    function atage(spec, W, fs) {
        const o = spec.o || {}, age = clamp(Math.round(n0(o.age, 30)), 1, 110), win = clamp(Math.round(n0(o.window, 2)), 0, 10);
        const people = rowsOf(spec, 'people', 40).map((r, i) => ({i, who: str(r.who, 60), born: yOf(r.born), died: yOf(r.died)})).filter(p => p.who && Number.isFinite(p.born));
        if (!people.length) return empty(W, fs, 'Ajoute des personnes (nom, année de naissance) et leurs moments (qui, année, ce qui s’est passé).');
        const ev = rowsOf(spec, 'rows', 2000).map(r => ({who: str(r.who, 60), y: yOf(r.date), what: str(r.what, 90)})).filter(e => e.who && Number.isFinite(e.y) && e.what);
        const c = color(o.color, '#4e79a7'), cols = W >= fs * 34 ? 2 : 1, gap = fs * .8, cw = (W - gap * (cols - 1)) / cols, ch = fs * 7.4;
        let svg = '';
        const me = str(o.me, 60), myB = yOf(o.myBorn), head = me || Number.isFinite(myB) ? i18n('{me} : {a} ans{y}', {me: me || i18n('Moi'), a: age, y: Number.isFinite(myB) ? ' ' + i18n('en {y}', {y: myB + age}) : ''}) : i18n('À {a} ans…', {a: age});
        svg += T(0, fs * .7, head, {anchor: 'start', size: fs, weight: 800, fill: c}); const y0 = fs * 1.8;
        people.forEach((p, k) => { const x = (k % cols) * (cw + gap), y = y0 + Math.floor(k / cols) * (ch + gap), Y = p.born + age, dead = Number.isFinite(p.died) && p.died < Y;
            const mine = ev.filter(e => e.who === p.who), before = mine.filter(e => e.y <= Y).sort((a, b) => a.y - b.y), near = mine.filter(e => Math.abs(e.y - Y) <= win).sort((a, b) => Math.abs(a.y - Y) - Math.abs(b.y - Y));
            svg += `<g data-l17t-atage="${p.i}">${tip(`${p.who} — ${Y}`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(cw)}" height="${r1(ch)}" fill="${dead ? '#f2f2f2' : '#ffffff'}" stroke="${INK}" stroke-width="1.4"/>`;
            svg += T(x + fs * .5, y + fs * .85, cut(p.who, cw - fs * 6, fs * .88), {anchor: 'start', size: fs * .88, weight: 800}) + T(x + cw - fs * .5, y + fs * .85, dead ? '—' : i18n('en {y}', {y: Y}), {anchor: 'end', size: fs * .78, weight: 700, fill: c});
            // la ligne de vie jusqu'à cet âge
            const lx = x + fs * .5, lw = cw - fs, ly = y + fs * 2.1, span = Math.max(age, 1), ax = a => lx + clamp(a / span, 0, 1) * lw;
            svg += `<line x1="${r1(lx)}" y1="${r1(ly)}" x2="${r1(dead ? ax(p.died - p.born) : lx + lw)}" y2="${r1(ly)}" stroke="${dead ? '#9aa4b1' : c}" stroke-width="3"/>`;
            before.forEach(e => { svg += `<circle cx="${r1(ax(e.y - p.born))}" cy="${r1(ly)}" r="3" fill="#ffffff" stroke="${INK}"/>`; });
            const txt = dead ? [i18n('Mort à {d} ans, avant d’avoir {a} ans.', {d: p.died - p.born, a: age})]
                : near.length ? near.slice(0, 3).map(e => `${e.y} (${e.y - p.born} ${i18n('ans')}) : ${e.what}`) : before.length ? [i18n('Rien de noté à cet âge ; avant : {w} ({y}).', {w: before.at(-1).what, y: before.at(-1).y})] : [i18n('Rien de noté jusqu’à cet âge.')];
            txt.forEach((t, j) => { svg += T(x + fs * .5, y + fs * (3.3 + j * 1.15), cut(t, cw - fs, fs * .74), {anchor: 'start', size: fs * .74, fill: dead ? MUTED : INK, italic: dead}); });
            svg += T(x + cw - fs * .5, y + ch - fs * .55, i18n('{n} moments avant cet âge', {n: before.length}), {anchor: 'end', size: fs * .62, fill: MUTED}) + '</g>'; });
        const H = y0 + Math.ceil(people.length / cols) * (ch + gap);
        return {h: H, svg, legend: [], desc: i18n('À {a} ans : {n} personnes.', {a: age, n: people.length})};
    }
    const sampleAtAge = () => {
        const P = [['Jean MAZAUD', 1832, 1901], ['Marie LACOMBE', 1838, 1889], ['Pierre DURAND', 1801, 1828], ['Anne VALOMBRE', 1806, 1870], ['Antoine MAZAUD', 1798, 1866], ['Louise DURAND', 1866, 1950]];
        const E = [['Jean MAZAUD', 1852, 'service militaire (7 ans)'], ['Jean MAZAUD', 1860, 'mariage avec Marie LACOMBE'], ['Jean MAZAUD', 1861, 'naissance de Pierre'], ['Jean MAZAUD', 1863, 'naissance d’Anne'], ['Jean MAZAUD', 1865, 'achète une vache et un pré'],
            ['Marie LACOMBE', 1856, 'servante à Aurillac'], ['Marie LACOMBE', 1860, 'mariage avec Jean MAZAUD'], ['Marie LACOMBE', 1861, 'naissance de Pierre'], ['Marie LACOMBE', 1868, 'décès de sa mère'],
            ['Pierre DURAND', 1823, 'mariage'], ['Pierre DURAND', 1826, 'meunier au moulin de Murat'], ['Anne VALOMBRE', 1830, 'naissance de sa 3e fille'], ['Anne VALOMBRE', 1836, 'tient l’auberge du bourg'],
            ['Antoine MAZAUD', 1820, 'part travailler en Espagne'], ['Antoine MAZAUD', 1828, 'mariage'], ['Antoine MAZAUD', 1829, 'retour au pays'], ['Louise DURAND', 1888, 'mariage'], ['Louise DURAND', 1896, 'naissance de son 4e enfant'], ['Louise DURAND', 1897, 'ouvre une épicerie']];
        return {o: {title: i18n('À mon âge, que vivaient-ils ? (exemple inventé)'), age: 30, me: i18n('Moi'), myBorn: 1994}, people: P.map(([who, born, died]) => ({who, born: String(born), died: String(died)})), rows: E.map(([who, date, what]) => ({who, date: String(date), what: i18n(what)}))};
    };
    async function atAgeFrom(spec) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 4), people = [], rows = [];
        S.forEach(p => { if (D.isLiving(p) || !Number.isFinite(p.by)) return; const who = D.nameOf(p); people.push({who, born: String(p.by), died: Number.isFinite(p.dy) ? String(p.dy) : ''});
            (D.couples || []).forEach(([a, b, y]) => { if (a !== p.id && b !== p.id) return; const q = D.byId.get(a === p.id ? b : a); rows.push({who, date: String(y), what: q && !D.isLiving(q) ? i18n('mariage avec {n}', {n: D.nameOf(q)}) : i18n('mariage')}); });
            (D.kids.get(p.id) || []).forEach(k => { const q = D.byId.get(k); if (q && Number.isFinite(q.by) && !D.isLiving(q)) rows.push({who, date: String(q.by), what: i18n('naissance de {n}', {n: q.f || D.nameOf(q)})}); });
            [['fa', 'décès de son père'], ['mo', 'décès de sa mère']].forEach(([k, w]) => { const q = D.byId.get(p[k]); if (q && Number.isFinite(q.dy) && !D.isLiving(q)) rows.push({who, date: String(q.dy), what: i18n(w)}); });
            D.events.forEach(([pid, y, slug]) => { if (pid === p.id && /occu|prof|resi|mili|emig|immi|cens/.test(slug)) rows.push({who, date: String(y), what: i18n(/mili/.test(slug) ? 'service militaire' : /emig|immi|resi/.test(slug) ? 'changement de domicile' : /cens/.test(slug) ? 'recensement' : 'métier')}); }); });
        if (!people.length) throw new Error(i18n('Il faut des ancêtres avec leur année de naissance.'));
        return {...spec, people: people.slice(0, 30), rows: rows.slice(0, 1500), o: {...(spec.o || {}), title: i18n('À mon âge, que vivaient mes ancêtres ?')}};
    }

    /* ═════════ 🧬 Part d'ADN théorique ═════════ */
    /** la part théorique d'un ancêtre (numéro Sosa) : 1/2 par génération */
    const dnaShare = sosa => { const s = Math.floor(num(sosa)); return s >= 1 && s < 2 ** 30 ? 1 / 2 ** Math.floor(Math.log2(s)) : NaN; };
    const pct = v => (v >= .1 ? fmt(v * 100, 0) : v >= .01 ? fmt(v * 100, 1) : fmt(v * 100, 2)) + ' %';
    const frac = g => (g <= 0 ? '1' : `1/${2 ** g}`);
    function dnashare(spec, W, fs) {
        const o = spec.o || {}, gens = clamp(Math.round(n0(o.gens, 5)), 2, 8), by = new Map();
        rowsOf(spec, 'rows', 600).forEach(r => { const s = Math.floor(num(r.sosa)); if (s >= 1 && s < 2 ** gens && !by.has(s)) by.set(s, str(r.name, 60)); });
        if (!by.size) return empty(W, fs, 'Ajoute des ancêtres : leur numéro Sosa (1 = moi, 2 = mon père, 3 = ma mère…) et leur nom.');
        const fc = color(o.fColor, '#4e79a7'), mc = color(o.mColor, '#e15759'), rh = clamp(fs * 2.6, 22, 46), lab = W >= fs * 30 ? fs * 4.2 : 0, Wp = W - lab;
        let svg = '';
        for (let g = 0; g < gens; g++) { const y = g * (rh + 3), n = 2 ** g, w = Wp / n;
            if (lab) svg += T(lab - fs * .3, y + rh / 2 - fs * .35, g === 0 ? i18n('Moi') : i18n('Gén. {g}', {g: g + 1}), {anchor: 'end', size: fs * .72, weight: 700}) + T(lab - fs * .3, y + rh / 2 + fs * .45, `${frac(g)} · ${pct(1 / n)}`, {anchor: 'end', size: fs * .62, fill: MUTED});
            for (let k = 0; k < n; k++) { const s = n + k, nm = by.get(s), x = lab + k * w, side = g === 0 ? INK : (s >> (g - 1)) === 2 ? fc : mc, fill = nm ? mix(side, '#ffffff', g === 0 ? .85 : .25 + g * .08) : '#f4f5f7';
                svg += `<g data-l17t-dna="${s}">${tip(`${s}. ${nm || i18n('Ancêtre inconnu')} — ${frac(g)} (${pct(1 / n)})`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(.5, w))}" height="${r1(rh)}" fill="${fill}" stroke="${INK}" stroke-width="${g > 5 ? .3 : .7}"${nm ? '' : ' stroke-dasharray="2 2"'}/>`;
                if (w > fs * 2.4) { const f = clamp(Math.min(fs * .78, w / 7), 6, fs * .78), tc = contrast(fill);
                    if (nm && w > fs * 4.5) svg += lines(x + w / 2, y + rh / 2 - f * .5, wrap(nm, w - 4, f, rh > f * 3.4 ? 2 : 1), f, {weight: 700, fill: tc}) + T(x + w / 2, y + rh - f * .55, pct(1 / n), {size: f * .85, fill: tc});
                    else svg += T(x + w / 2, y + rh / 2, pct(1 / n), {size: f * .85, fill: nm ? tc : MUTED}); }
                svg += '</g>'; } }
        let H = gens * (rh + 3) + fs * .4;
        // l'implexe : un même nom à plusieurs places additionne ses parts
        const tot = new Map(); by.forEach((nm, s) => { if (s > 1 && nm && !/^(personne vivante|living person)/i.test(nm)) tot.set(nm, (tot.get(nm) || 0) + dnaShare(s)); });
        const twice = [...tot.entries()].filter(([nm]) => [...by.values()].filter(x => x === nm).length > 1);
        if (twice.length) { svg += T(0, H + fs * .6, i18n('À plusieurs places (implexe) : {l}.', {l: twice.slice(0, 4).map(([n, v]) => `${n} ${pct(v)}`).join(', ')}), {anchor: 'start', size: fs * .75, weight: 700}); H += fs * 1.3; }
        const note = i18n('Part théorique : on reçoit environ la moitié de l’ADN de chaque parent, mais l’hérédité réelle varie — de 15 à 35 % environ pour un grand-parent, et un ancêtre lointain peut ne laisser aucun ADN.');
        svg += lines(W / 2, H + fs * 1.3, wrap(note, W * .96, fs * .7, 3), fs * .7, {fill: MUTED, italic: true});
        return {h: H + fs * 3.6, svg, legend: legendOf([[i18n('Côté père'), fc], [i18n('Côté mère'), mc]]), desc: i18n('Part d’ADN théorique : {n} ancêtres sur {g} générations.', {n: by.size, g: gens})};
    }
    const sampleDna = () => { const seen = new Set(); return {o: {title: i18n('Ce que je tiens de chacun (en théorie)'), gens: 5}, rows: sampleAnc(5).map(r => { const s = +r.sosa, last = r.name.split(' ').pop(), sex = s === 1 || s % 2 === 0 ? 'm' : 'f';
        let name = r.name; for (let k = 0; seen.has(name) && k < 8; k++) name = `${FIRST[sex][(s + k) % 8]} ${last}`; seen.add(name); return {sosa: r.sosa, name}; })}; };
    async function dnaFrom(spec) {
        const D = await base(), root = rootOf(D), gens = clamp(Math.round(n0(spec.o?.gens, 5)), 2, 8), S = sosaOf(D, root, gens);
        if (S.size < 2) throw new Error(i18n('Il faut au moins les parents de la personne de départ.'));
        return {...spec, rows: [...S.entries()].map(([s, p]) => ({sosa: String(s), name: D.nameOf(p)})), o: {...(spec.o || {}), gens, title: i18n('Ce que {name} tient de chacun (en théorie)', {name: D.nameOf(root)})}};
    }

    /* ═════════ 👪 Famille recomposée ═════════ */
    /** les liens : {full: [[a, b]], half: [[a, b, parent]], step: [[adulte, enfant]], remarried: [nom]} */
    function relations(unions, kids) {
        const U = unions.map((u, i) => ({i, a: str(u.a, 60), b: str(u.b, 60), year: str(u.year, 12), id: str(u.id, 20) || String(i + 1)})).filter(u => u.a || u.b);
        const ks = kids.map(k => ({name: str(k.name, 60), a: str(k.a, 60), b: str(k.b, 60)})).filter(k => k.name);
        const par = k => [k.a, k.b].filter(Boolean), full = [], half = [], step = [], cnt = new Map();
        U.forEach(u => [u.a, u.b].filter(Boolean).forEach(p => cnt.set(p, (cnt.get(p) || 0) + 1)));
        for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) { const A = par(ks[i]), B = par(ks[j]), sh = A.filter(p => B.includes(p));
            if (sh.length >= 2 || (sh.length && A.length === 1 && B.length === 1)) full.push([ks[i].name, ks[j].name]); else if (sh.length === 1) half.push([ks[i].name, ks[j].name, sh[0]]); }
        ks.forEach(k => { const P = par(k); U.forEach(u => { [u.a, u.b].forEach((x, side) => { const other = side ? u.a : u.b; if (x && !P.includes(x) && other && P.includes(other) && !step.some(s => s[0] === x && s[1] === k.name)) step.push([x, k.name]); }); }); });
        return {full, half, step, remarried: [...cnt.entries()].filter(([, n]) => n > 1).map(([p]) => p), U, ks};
    }
    function blended(spec, W, fs) {
        const o = spec.o || {}, Rl = relations(rowsOf(spec, 'unions', 24), rowsOf(spec, 'kids', 80)), U = Rl.U;
        if (!U.length) return empty(W, fs, 'Ajoute les couples (les deux personnes) puis les enfants (avec leurs deux parents).');
        // les adultes en ligne : chaque couple côte à côte autant que possible
        const adults = []; const add = p => { if (p && !adults.includes(p)) adults.push(p); };
        const hub = Rl.remarried[0]; if (hub) { const mine = U.filter(u => u.a === hub || u.b === hub); mine.forEach((u, k) => { const other = u.a === hub ? u.b : u.a; if (k === 0) { add(other); add(hub); } else add(other); }); }
        U.forEach(u => { add(u.a); add(u.b); });
        const n = adults.length, aw = W / n, f = clamp(Math.min(fs * .8, aw / 6.5), 6, fs * .8), boxH = f * 3.2, me = str(o.me, 60);
        const AX = p => (adults.indexOf(p) + .5) * aw, colU = i => pick(spec, i, '');
        let svg = '';
        adults.forEach((p, i) => { const x = i * aw + 3, w = aw - 6, re = Rl.remarried.includes(p);
            svg += `<g data-l17t-adult="${i}">${tip(p + (re ? ' — ' + i18n('plusieurs unions') : ''))}<rect x="${r1(x)}" y="0" width="${r1(w)}" height="${r1(boxH)}" fill="${re ? '#fff4d6' : '#ffffff'}" stroke="${INK}" stroke-width="${re ? 2 : 1.2}"/>` + lines(x + w / 2, boxH / 2, wrap(p, w - 4, f, 2), f, {weight: 700}) + '</g>'; });
        // les couples : une barre sous les deux, à un niveau chacun
        const lvl = f * 1.5, uy = i => boxH + lvl * (i + 1);
        U.forEach((u, i) => { const xs = [u.a, u.b].filter(Boolean).map(AX), c = colU(i), x1 = Math.min(...xs), x2 = Math.max(...xs), y = uy(i);
            xs.forEach(x => { svg += `<line x1="${r1(x)}" y1="${r1(boxH)}" x2="${r1(x)}" y2="${r1(y)}" stroke="${c}" stroke-width="2"/>`; });
            svg += `<line x1="${r1(x1)}" y1="${r1(y)}" x2="${r1(x2)}" y2="${r1(y)}" stroke="${c}" stroke-width="3"/>`;
            if (u.year && x2 - x1 > fs * 3) svg += T((x1 + x2) / 2, y - f * .6, u.year, {size: f * .8, fill: c, weight: 700}); });
        // les enfants, rangés par couple
        const kidsOf = u => Rl.ks.filter(k => { const P = [k.a, k.b].filter(Boolean); return P.length && P.every(p => p === u.a || p === u.b); });
        const order = U.map((u, i) => ({u, i, x: (AX(u.a || u.b) + AX(u.b || u.a)) / 2, ks: kidsOf(u)})).sort((a, b) => a.x - b.x), all = order.flatMap(g => g.ks.map(k => ({k, g})));
        const ky = boxH + lvl * (U.length + 1) + f * 1.6, kn = Math.max(1, all.length), perRow = Math.max(1, Math.min(kn, Math.floor(W / Math.max(fs * 5.5, 60)))), kw = W / perRow, kh = f * 3;
        all.forEach(({k, g}, j) => { const x = (j % perRow) * kw + 3, y = ky + Math.floor(j / perRow) * (kh + f * 1.2), w = kw - 6, c = colU(g.i), isMe = me && k.name === me;
            svg += `<path d="M${r1(g.x)},${r1(uy(g.i))} V${r1(ky - f * .8)} H${r1(x + w / 2)} V${r1(y)}" fill="none" stroke="${c}" stroke-width="1.1" stroke-opacity=".7"/>`;
            svg += `<g data-l17t-kid="${j}">${tip(`${k.name} — ${[k.a, k.b].filter(Boolean).join(' + ')}`)}<rect x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(kh)}" fill="${mix(c, '#ffffff', .78)}" stroke="${isMe ? INK : c}" stroke-width="${isMe ? 2.4 : 1.4}"/>` + lines(x + w / 2, y + kh / 2, wrap(k.name, w - 4, f * .92, 2), f * .92, {weight: isMe ? 800 : 600}) + '</g>'; });
        let y = ky + Math.ceil(kn / perRow) * (kh + f * 1.2) + fs * .6;
        const say = [...Rl.half.map(([a, b, p]) => i18n('{a} et {b} : demi-frères ou demi-sœurs (par {p})', {a, b, p})), ...Rl.step.map(([a, k]) => i18n('{a} : beau-parent de {k}', {a, k})), ...Rl.remarried.map(p => i18n('{p} : plusieurs unions', {p}))];
        const maxL = clamp(Math.round(n0(o.maxLines, 10)), 0, 40);
        say.slice(0, maxL).forEach(s => { svg += T(0, y, '• ' + cut(s, W - fs, fs * .74), {anchor: 'start', size: fs * .74}); y += fs * 1.15; });
        if (say.length > maxL) { svg += T(0, y, i18n('… et {n} autres liens.', {n: say.length - maxL}), {anchor: 'start', size: fs * .72, fill: MUTED, italic: true}); y += fs * 1.15; }
        return {h: y + fs * .3, svg, legend: [], desc: i18n('Famille recomposée : {u} couples, {k} enfants, {h} liens de demi-frères ou demi-sœurs.', {u: U.length, k: Rl.ks.length, h: Rl.half.length})};
    }
    const sampleBlended = () => ({o: {title: i18n('Une famille recomposée (exemple inventé)'), me: 'Paul MAZAUD'},
        unions: [['Jeanne LACOMBE', 'Jean MAZAUD', '1946'], ['Jean MAZAUD', 'Marie DURAND', '1955'], ['Marie DURAND', 'Louis VALOMBRE', '1949']].map(([a, b, year], i) => ({a, b, year, id: String(i + 1)})),
        kids: [['Anne MAZAUD', 'Jean MAZAUD', 'Jeanne LACOMBE', 1947], ['Joseph MAZAUD', 'Jean MAZAUD', 'Jeanne LACOMBE', 1950], ['Paul MAZAUD', 'Jean MAZAUD', 'Marie DURAND', 1957], ['Louise MAZAUD', 'Jean MAZAUD', 'Marie DURAND', 1960], ['Pierre VALOMBRE', 'Marie DURAND', 'Louis VALOMBRE', 1950]]
            .map(([name, a, b, born]) => ({name, a, b, born: String(born)}))});
    async function blendedFrom(spec) {
        const D = await base(), root = rootOf(D), r = await apiGet('blended', {root: String(root.id)});
        if (!r?.unions?.length) throw new Error(i18n('Aucun couple trouvé pour la personne de départ et ses parents.'));
        const me = (r.kids || []).find(k => k.me);
        return {...spec, unions: r.unions.map(u => ({a: u.a, b: u.b, year: u.year ? String(u.year) : '', id: u.id})), kids: (r.kids || []).map(k => ({name: k.name, a: k.a, b: k.b, born: k.born ? String(k.born) : ''})),
            o: {...(spec.o || {}), me: me ? me.name : '', title: i18n('La famille de {name}, avec les remariages', {name: me ? me.name : D.nameOf(root)})}};
    }

    /* ═════════ Le catalogue ═════════ */
    const NEW = {
        nameend: {icon: '🕯', label: 'Le nom va-t-il s’éteindre ? (les branches qui le portent encore)', group: 'Généalogie', render: nameend, noLegend: true, vector: true, noCrit: true, sample: sampleNameEnd,
            help: 'Tous ceux qui portent le nom, de père en fils : les branches encore vivantes en vert, les branches éteintes en gris, la dernière naissance de chacune. Une fille porte le nom sans le transmettre (sauf si tu coches le réglage).',
            grids: [{key: 'rows', label: 'Les porteurs du nom', cols: [C('name', 'Nom'), C('father', 'Son père (nom tel qu’écrit)'), C('sex', 'Sexe', 'select', {choices: [['m', 'Homme'], ['f', 'Femme']]}), C('born', 'Naissance (année)'), C('died', 'Décès (année)'), C('living', 'Vivant', 'select', {choices: [['', 'Non ou inconnu'], ['1', 'Oui']]})]}],
            options: [C('surname', 'Le nom'), C('recent', 'Encore porté si né après (sans date de décès)', 'number', {def: NOWY - 60}), C('womenPass', 'Les femmes transmettent aussi le nom', 'check'), C('aliveColor', 'Couleur : encore porté', 'color', {def: '#2e9e5b'}), C('endColor', 'Couleur : éteint', 'color', {def: '#9aa4b1'})]},
        weekmonth: {icon: '📅', label: 'Jour de la semaine × mois (mariages, baptêmes)', group: 'Frises', render: weekmonth, noLegend: true, vector: true, noCrit: true, sample: sampleWeek,
            help: 'Un tableau de 7 lignes (lundi à dimanche) et 12 colonnes (les mois) : chaque case compte les mariages (ou les baptêmes, les naissances) tombés ce jour-là de la semaine et ce mois-là. Autrefois on se mariait souvent le mardi, jamais pendant le Carême ou l’Avent.',
            grids: [{key: 'rows', label: 'Les dates (au jour près)', cols: [C('date', 'Date'), C('count', 'Combien (vide = 1)', 'number')]}],
            options: [C('what', 'Ce qu’on compte'), C('weekStart', 'La semaine commence', 'select', {choices: [['', 'Le lundi'], ['sun', 'Le dimanche']]}), C('color', 'Couleur', 'color', {def: '#7b4fa0'}), C('numbers', 'Écrire les nombres (quand il y a la place)', 'check', {def: true})]},
        genlength: {icon: '⏳', label: 'Durée d’une génération (âge des parents, siècle par siècle)', group: 'Chiffres', render: genlength, legend: 'bottom', vector: true, noCrit: true, sample: sampleGen,
            help: 'L’âge du père et de la mère à la naissance de l’enfant de la lignée, en moyenne par siècle : la durée réelle d’une génération dans ta famille (souvent 28 à 35 ans), et l’écart entre pères et mères.',
            grids: [{key: 'rows', label: 'Les naissances (un parent, son enfant)', cols: [C('child', 'Enfant'), C('parent', 'Parent'), C('side', 'Père ou mère', 'select', {choices: [['p', 'Père'], ['m', 'Mère']]}), C('parentBorn', 'Naissance du parent', 'number'), C('childBorn', 'Naissance de l’enfant', 'number')]}],
            options: [C('dots', 'Un point par naissance', 'check', {def: true}), C('fColor', 'Couleur des pères', 'color', {def: '#4e79a7'}), C('mColor', 'Couleur des mères', 'color', {def: '#e15759'})]},
        strata: {icon: '🪨', label: 'Strates des générations (une couche par génération)', group: 'Généalogie', render: strata, legend: 'bottom', vector: true, noCrit: true, sample: sampleStrata,
            help: 'Comme les couches d’une falaise : chaque génération est une strate, d’autant plus épaisse qu’elle compte d’ancêtres, découpée en couleurs selon le lieu de naissance ou le métier. Les plus anciens en haut, moi en bas.',
            grids: [{key: 'rows', label: 'Les couches', cols: [C('gen', 'Génération (1 = moi)', 'number'), C('category', 'Couleur (lieu, métier…)'), C('count', 'Nombre d’ancêtres', 'number')]}],
            options: [C('by', 'Ce que dit la couleur'), C('thick', 'Épaisseur', 'range', {min: .3, max: 4, step: .1, def: 1}), C('maxCats', 'Couleurs au plus (le reste dans « Autres »)', 'range', {min: 2, max: 16, def: 8}), PALETTE_OPT]},
        tour: {icon: '🚗', label: 'Tournée de visites (mairies, archives, cimetières)', group: 'Lieux', render: tourdraw, legend: 'bottom', vector: true, noCrit: true, sample: sampleTour,
            help: 'Les lieux à visiter (mairies, archives, cimetières, églises) dans l’ordre le plus court, sur une petite carte, avec la liste à imprimer. Calculé sur l’ordinateur, à vol d’oiseau (plus proche voisin puis 2-opt) : aucun service d’itinéraire, rien ne part sur Internet.',
            grids: [{key: 'rows', label: 'Les lieux à visiter', cols: [C('name', 'Nom'), C('kind', 'Sorte', 'select', {choices: Object.entries(VISIT).map(([k, v]) => [k, `${v[0]} ${v[2]}`])}), C('place', 'Commune'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('note', 'Note')]}],
            options: [C('start', 'Départ (nom ; vide = la première ligne)'), C('round', 'Revenir au départ', 'check', {def: true}), C('optimise', 'Chercher l’ordre le plus court', 'check', {def: true}), C('speed', 'Vitesse moyenne (km/h)', 'range', {min: 5, max: 130, def: 50}),
                C('labels', 'Écrire les noms sur la carte', 'check', {def: true}), C('lineColor', 'Couleur du trajet', 'color', {def: '#c0392b'}), C('bg', 'Couleur du fond', 'color', {def: '#f4f1e8'})]},
        atage: {icon: '🎂', label: '« À ton âge… » (ce que vivait chaque ancêtre au même âge)', group: 'Généalogie', render: atage, noLegend: true, vector: true, noCrit: true, sample: sampleAtAge,
            help: 'Choisis un âge (le tien, par exemple) : pour chaque ancêtre, une carte dit en quelle année il ou elle avait cet âge et ce qui se passait alors (mariage, enfants, métier, départ…), ou s’il était déjà mort.',
            grids: [{key: 'people', label: 'Les personnes', cols: [C('who', 'Nom'), C('born', 'Naissance (année)', 'number'), C('died', 'Décès (année)', 'number')]}, {key: 'rows', label: 'Leurs moments', cols: [C('who', 'Qui'), C('date', 'Année'), C('what', 'Ce qui s’est passé')]}],
            options: [C('age', 'L’âge', 'range', {min: 1, max: 100, def: 30}), C('me', 'Moi (nom)'), C('myBorn', 'Mon année de naissance', 'number'), C('window', 'Autour de cet âge (± ans)', 'range', {min: 0, max: 10, def: 2}), C('color', 'Couleur', 'color', {def: '#4e79a7'})]},
        dnashare: {icon: '🧬', label: 'Part d’ADN théorique de chaque ancêtre (1/2, 1/4, 1/8…)', group: 'ADN', render: dnashare, legend: 'bottom', vector: true, noCrit: true, sample: sampleDna,
            help: 'Un rectangle par ancêtre, d’autant plus large que sa part théorique de mon ADN est grande : 1/2 pour chaque parent, 1/4 pour chaque grand-parent, 1/8… En réalité, l’hérédité varie : la note sous le dessin le rappelle.',
            grids: [{key: 'rows', label: 'Les ancêtres (numéro Sosa)', cols: [C('sosa', 'N° Sosa', 'number'), C('name', 'Nom')]}],
            options: [C('gens', 'Générations', 'range', {min: 2, max: 8, def: 5}), C('fColor', 'Couleur côté père', 'color', {def: '#4e79a7'}), C('mColor', 'Couleur côté mère', 'color', {def: '#e15759'})]},
        blended: {icon: '👪', label: 'Famille recomposée (remariages, demi-frères, beaux-parents)', group: 'Couples et familles', render: blended, noLegend: true, vector: true, noCrit: true, sample: sampleBlended,
            help: 'Les couples successifs (veuvages, remariages, divorces) et les enfants de chacun : on voit d’un coup d’œil les demi-frères et demi-sœurs, les beaux-pères et les belles-mères. Les liens sont écrits sous le dessin.',
            grids: [{key: 'unions', label: 'Les couples', cols: [C('a', 'Personne'), C('b', 'Avec'), C('year', 'Année'), C('id', 'N°')]}, {key: 'kids', label: 'Les enfants', cols: [C('name', 'Nom'), C('a', 'Parent'), C('b', 'Autre parent'), C('born', 'Naissance (année)')]}],
            options: [C('me', 'Mettre en valeur (nom)'), C('maxLines', 'Liens écrits au plus', 'range', {min: 0, max: 40, def: 10}), PALETTE_OPT]},
    };
    const APPS = {
        nameend: [['tree', '🌳 Le nom de la personne de départ', nameEndFrom]],
        weekmonth: [['marr', '🌳 Les mariages de ma base', weekFrom], ['bapt', '🌳 Les baptêmes de ma base', weekFrom], ['birt', '🌳 Les naissances de ma base', weekFrom]],
        genlength: [['tree', '🌳 Les ancêtres de la personne de départ', genFrom]],
        strata: [['place', '🌳 Mes ancêtres par lieu de naissance', strataFrom], ['occ', '🌳 Mes ancêtres par métier', strataFrom]],
        tour: [['tree', '🌳 Les lieux de mes ancêtres (6 générations)', tourFrom], ['all', '🌳 Les lieux les plus fréquents de ma base', tourFrom]],
        atage: [['tree', '🌳 Les ancêtres de la personne de départ', atAgeFrom]],
        dnashare: [['tree', '🌳 Les ancêtres de la personne de départ', dnaFrom]],
        blended: [['tree', '🌳 La personne de départ et ses parents', blendedFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => { kind.app = appOf(k, APPS[k] || []); if (!K[k]) K[k] = kind; });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /nom va[- t]*(il )?s.?eteindre|nom (qui )?s.?eteint|extinction (du|d.?un) nom|branches? (qui portent|encore porteuses?)|porte(nt)? encore le nom/, kind: 'nameend', first: true, reason: 'Le nom va-t-il s’éteindre : les branches qui le portent encore.'},
        {rx: /jour de la semaine|quel jour (de la semaine|se mariait|on se mariait)|semaine (x|et|par) mois/, kind: 'weekmonth', first: true, reason: 'Un tableau jour de la semaine × mois.'},
        {rx: /duree d.?une generation|longueur d.?une generation|combien (d.?annees|de temps) (dure )?une generation|age (du pere|de la mere|des parents) a la naissance/, kind: 'genlength', first: true, reason: 'La durée d’une génération : l’âge des parents, siècle par siècle.'},
        {rx: /strates?|couches? (de|des|par) generations?|geologi/, kind: 'strata', reason: 'Des strates : une couche par génération.'},
        {rx: /tournee|visites? (des|aux|de|d.?) ?(mairies?|archives|cimetieres?)|plus court chemin|ordre de visite/, kind: 'tour', first: true, reason: 'Une tournée de visites : le chemin le plus court, à imprimer.'},
        {rx: /a (ton|mon|votre) age|au meme age|a mon age|que (vivaient|faisaient)[- ]ils/, kind: 'atage', first: true, reason: '« À ton âge… » : ce que vivait chaque ancêtre au même âge.'},
        {rx: /part d.?adn|pourcentage d.?adn|adn (theorique|de chaque ancetre)|1 ?\/ ?(2|4|8) (de|d.?)|combien (d.?adn|je tiens)/, kind: 'dnashare', first: true, reason: 'La part d’ADN théorique de chaque ancêtre.'},
        {rx: /recompos|demi[- ](freres?|soeurs?)|beaux?[- ]parents?|belle[- ]mere|beau[- ]pere|remariages?/, kind: 'blended', first: true, reason: 'Une famille recomposée : remariages, demi-frères, beaux-parents.'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
    ext.diagramLot17c = {KINDS: Object.keys(NEW), nameEnd, weekdayOf, genLength, tour, tourSteps, tourLen, VISIT, sampleTour, dnaShare, relations, visitOf, apiGet};
})();
