/* LCNDA — 📊 Diagrammes du lot 18 b (ajoutés au catalogue de heritage-diagrams-render.js, mêmes outils que le lot 17 : ext.diagramLot17.H) :
 *  🔤 givencount — Combien de prénoms ? Le nombre de prénoms de baptême au fil des décennies, et la place du prénom d'usage (1er, au milieu, dernier) ;
 *  🗣 actlang    — Langues des actes au fil du temps : des courants empilés (latin, français, occitan…), période par période ;
 *  🎯 galton     — Planche de Galton des âges au décès : une bille par ancêtre tombe de clou en clou et s'empile dans sa tranche d'âge
 *                  (la chute est animée dans l'éditeur, sauf « réduire les animations » ; le dessin exporté est la planche finie) ;
 *  🔢 benford    — Loi de Benford des montants : le premier chiffre des montants des actes comparé à la loi (écart MAD de Nigrini) ;
 *  🛞 odometer   — Compteur kilométrique des vies : les kilomètres cumulés (à vol d'oiseau) d'un lieu de vie à l'autre, selon l'âge ;
 *  🏘 ruralflow  — L'exode rural en flux : génération après génération, du village au bourg, à la ville, à la grande ville (population des lieux) ;
 *  💞 cousinnear — Plus c'est près, plus c'est cousin ? La distance entre les lieux de naissance des époux face à leur consanguinité (F de Wright) ;
 *  🧓 elasticage — Âge élastique : l'année de naissance que suggère chaque âge écrit (recensements, actes) autour de la vraie ;
 *  🎭 hats       — Les casquettes d'une personne : combien de fois chacun est sujet, parent, conjoint, témoin, parrain ou déclarant ;
 *  🔥 worktime   — Où va mon temps de recherche : les modifications (ou le temps chronométré) de chaque fiche face à ce qu'on en sait.
 * « Partir des données » : la base (anim_people) et api diagram_lot17&what=l18b…|n5ages (lib/diagram_lot18b.php, lib/diagram_nouveaux5.php),
 * avec la règle des exports : une fiche confidentielle n'est jamais prise, un vivant n'est jamais nommé ni daté. Une valeur déduite est dite
 * (« à vol d'oiseau », « probable »). 📐 Améliorer dans l'atelier de mise en page (ext.diagramPlus7.toLayout). Rien ne part sur Internet.
 * Essai : tests/test-diagrammes-lot18b.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, num, color, clamp, r1, fmt, textW, cut, T, tip, rowsOf, str, C, fold, contrast, mix, pick, rnd, yearOf, INK, MUTED, LINE, ticks, yearAxis, wrap, lines, legendOf,
        base, rootOf, sosaOf, km, appOf, PALETTE_OPT} = L17.H;
    const ok = Number.isFinite;
    const yOf = v => { const y = yearOf(v); return y === null ? NaN : Math.round(y); };
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const empty = (W, fs, what, fill) => { const msg = i18n('Pas encore assez de données pour {what} : {fill}', {what: i18n(what), fill: i18n(fill)}), l = wrap(msg, W * .92, fs * .9, 4);
        return {h: 40 + l.length * fs * 1.1, svg: lines(W / 2, 20 + l.length * fs * .55, l, fs * .9, {fill: '#888888'}), legend: [], desc: msg}; };
    const pct = (v, d = 0) => `${fmt(v * 100, d)} %`;
    const cap1 = s => { s = String(s ?? ''); return s ? s[0].toLocaleUpperCase() + s.slice(1) : s; };
    const median = a => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };
    const mean = a => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
    /** une graduation verticale (de lo à hi) : lignes fines et nombres à gauche */
    function yGrid(lo, hi, Y, L, R0, fs, f = v => fmt(v, 0), n = 5) {
        let s = ''; ticks(lo, hi, n).ticks.filter(v => v >= lo - 1e-9 && v <= hi + 1e-9).forEach(v => { s += `<line x1="${r1(L)}" y1="${r1(Y(v))}" x2="${r1(R0)}" y2="${r1(Y(v))}" stroke="${LINE}" stroke-width=".7"/>` + T(L - 4, Y(v), f(v), {anchor: 'end', size: fs * .7, fill: MUTED}); });
        return s;
    }

    /* ═════════ 🔤 Combien de prénoms ? ═════════ */
    /** les prénoms d'une personne : « Jean Marie Joseph » → 3 ; « Jean-Marie » : 1 (ou 2 si hyphen) ; le prénom marqué * ou "…" = d'usage */
    function givenNames(s, hyphen = false) {
        let mark = -1; const out = [];
        String(s ?? '').replace(/[,;]/g, ' ').split(/\s+/).filter(Boolean).forEach(w => {
            const marked = /\*$|^["“«]|["”»]$/.test(w), clean = w.replace(/[*"“”«»]/g, ''); if (!clean || !/\p{L}/u.test(clean)) return;
            const parts = hyphen ? clean.split('-').filter(Boolean) : [clean]; if (marked && mark < 0) mark = out.length; out.push(...parts); });
        return {list: out.slice(0, 12), mark};
    }
    /** la place du prénom d'usage : 'first' | 'middle' | 'last' | 'out' (pas dans la liste) | '' (inconnu ou un seul prénom) */
    function usagePlace(names, usage, hyphen = false) {
        const G = givenNames(names, hyphen), n = G.list.length; if (n < 2) return '';
        let i = G.mark; const u = fold(str(usage, 60));
        if (u) { i = G.list.findIndex(x => fold(x) === u); if (i < 0) { const parts = givenNames(u, hyphen).list.map(fold); i = parts.length ? G.list.findIndex(x => fold(x) === parts[0]) : -1; if (i < 0) return 'out'; } }
        if (i < 0) return '';
        return i === 0 ? 'first' : i === n - 1 ? 'last' : 'middle';
    }
    const PLACES = [['first', 'le 1er'], ['middle', 'au milieu'], ['last', 'le dernier'], ['out', 'un autre prénom']];
    function givencount(spec, W, fs) {
        const o = spec.o || {}, step = [10, 25, 50].includes(num(o.step)) ? num(o.step) : 25, hy = !!o.hyphen, show = ['count', 'usage'].includes(o.show) ? o.show : '';
        const list = rowsOf(spec, 'rows', 20000).map(r => ({y: yOf(r.year), n: givenNames(r.names, hy).list.length, u: usagePlace(r.names, r.usage, hy), who: str(r.name, 60)})).filter(p => ok(p.y) && p.n > 0);
        if (!list.length) return empty(W, fs, 'compter les prénoms', 'ajoute des personnes avec leur année de naissance et tous leurs prénoms (Jean Marie Joseph), et le prénom d’usage si tu le connais.');
        const per = new Map(); list.forEach(p => { const k = Math.floor(p.y / step) * step; if (!per.has(k)) per.set(k, []); per.get(k).push(p); });
        const keys = [...per.keys()].sort((a, b) => a - b).slice(-40), n = keys.length, L = fs * 2.6, Wp = W - L - fs * .4, cw = Wp / n, bw = Math.max(2, cw * .78);
        const cols = [1, 2, 3, 4].map((k, i) => [k, k < 4 ? i18n(k === 1 ? '1 prénom' : '{n} prénoms', {n: k}) : i18n('4 prénoms ou plus'), pick(spec, i, '')]);
        const H = clamp(W * .34, 120, 240); let svg = '', top = fs * .4; const legend = [];
        const labelEvery = Math.max(1, Math.ceil(textW('0000', fs * .7) / cw));
        const xLab = (y0) => keys.map((k, i) => (i % labelEvery ? '' : T(L + (i + .5) * cw, y0 + fs * .75, String(k), {size: fs * .7, fill: MUTED}))).join('');
        if (show !== 'usage') {
            const Y = v => top + H - v * H;
            svg += T(0, top + fs * .2, i18n('Le nombre de prénoms (part des personnes nées dans la période)'), {anchor: 'start', size: fs * .8, weight: 700}); top += fs * 1.2;
            svg += yGrid(0, 1, Y, L, L + Wp, fs, v => pct(v));
            keys.forEach((k, i) => { const ps = per.get(k), tot = ps.length, avg = mean(ps.map(p => p.n)); let acc = 0; const x = L + i * cw + (cw - bw) / 2;
                cols.forEach(([c, lab, col]) => { const m = ps.filter(p => (c < 4 ? p.n === c : p.n >= 4)).length; if (!m) return; const h = m / tot * H;
                    svg += `<rect data-l18b-gc="${k}-${c}" x="${r1(x)}" y="${r1(Y(acc) - h)}" width="${r1(bw)}" height="${r1(h)}" fill="${col}" stroke="${INK}" stroke-width=".5">${tip(`${k}–${k + step - 1} : ${lab}, ${m} / ${tot}`)}</rect>`; acc += m / tot; });
                if (cw > fs * 1.3) svg += T(x + bw / 2, Y(1) - fs * .5, fmt(avg, 1), {size: fs * .66, weight: 700}); });
            svg += xLab(Y(0)); top = Y(0) + fs * 1.7;
            cols.forEach(([c, lab, col]) => { if (list.some(p => (c < 4 ? p.n === c : p.n >= 4))) legend.push([lab, col]); });
        }
        const withU = list.filter(p => p.u);
        if (show !== 'count') {
            svg += T(0, top + fs * .2, i18n('Le prénom d’usage est…'), {anchor: 'start', size: fs * .8, weight: 700}); top += fs * 1.2;
            if (!withU.length) { svg += lines(W / 2, top + fs, wrap(i18n('Aucun prénom d’usage noté : écris-le dans la colonne « Prénom d’usage » (ou marque-le d’une * dans les prénoms).'), W * .9, fs * .75, 2), fs * .75, {fill: MUTED, italic: true}); top += fs * 2.6; }
            else {
                const H2 = H * .7, Y = v => top + H2 - v * H2, uc = PLACES.map(([k, lab], i) => [k, i18n(lab), pick(spec, i + 4, '')]);
                svg += yGrid(0, 1, Y, L, L + Wp, fs, v => pct(v), 3);
                keys.forEach((k, i) => { const ps = per.get(k).filter(p => p.u), tot = ps.length; if (!tot) return; let acc = 0; const x = L + i * cw + (cw - bw) / 2;
                    uc.forEach(([c, lab, col]) => { const m = ps.filter(p => p.u === c).length; if (!m) return; const h = m / tot * H2;
                        svg += `<rect data-l18b-gu="${k}-${c}" x="${r1(x)}" y="${r1(Y(acc) - h)}" width="${r1(bw)}" height="${r1(h)}" fill="${col}" stroke="${INK}" stroke-width=".5">${tip(`${k}–${k + step - 1} : ${lab}, ${m} / ${tot}`)}</rect>`; acc += m / tot; }); });
                svg += xLab(Y(0)); top = Y(0) + fs * 1.7;
                uc.forEach(([c, lab, col]) => { if (withU.some(p => p.u === c)) legend.push([i18n('Prénom d’usage : {p}', {p: lab}), col]); });
                const notFirst = withU.filter(p => p.u !== 'first').length;
                svg += lines(W / 2, top + fs * .5, wrap(i18n('{n} fois sur {m}, le prénom de tous les jours n’est pas le premier : cherche aussi sous les autres prénoms.', {n: notFirst, m: withU.length}), W * .94, fs * .72, 2), fs * .72, {fill: MUTED, italic: true}); top += fs * 2;
            }
        }
        const avgAll = mean(list.map(p => p.n));
        return {h: top + fs * .3, svg, legend: legendOf(legend), desc: i18n('Combien de prénoms : {n} personnes, {a} prénoms en moyenne.', {n: list.length, a: fmt(avgAll, 1)})};
    }
    const sampleGiven = () => { const rows = []; let k = 0;
        [[1680, ['Jean Pierre', 'Marie', 'Antoine', 'Pierre', 'Jeanne', 'Anne', 'Jean', 'Catherine']], [1730, ['Jean Pierre', 'Marie', 'Antoine', 'Marie Anne', 'Pierre', 'Catherine', 'Jean', 'Anne Marie']],
            [1780, ['Jean Pierre', 'Marie Jeanne', 'Antoine Joseph', 'Pierre', 'Marie Anne', 'Jean Baptiste', 'Louise Marie', 'Antoine']], [1830, ['Jean Marie Joseph', 'Marie Louise', 'Pierre Antoine', 'Marie Jeanne Victoire', 'Jean Baptiste', 'Louis Pierre', 'Anne Marie Rose', 'Jean Pierre']],
            [1880, ['Jean Marie Joseph', 'Marie Louise Eugénie', 'Pierre Paul Antoine', 'Marie Joséphine', 'Louis Antoine Marcel', 'Jeanne Marie Rose', 'Paul Jean Marie Joseph', 'Marie Anne']], [1905, ['Paul Louis', 'Marie Thérèse', 'André', 'Simone Marie', 'Pierre Jean', 'Jeanne', 'Jean Marie', 'Louise']]]
            .forEach(([y, l]) => l.forEach((names, i) => { const sur = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'][k++ % 4], g = names.split(' '); const u = g.length > 1 ? g[(i + y) % g.length] : '';
                rows.push({name: `${g[0]} ${sur}`, year: String(y + i * 2), names, usage: u}); }));
        return {o: {title: i18n('Les prénoms (exemple inventé)'), step: '25'}, rows}; };
    async function givenFrom(spec, key) {
        const D = await base(), r = await apiGet('l18bnames'); let rows = (r?.rows || []).filter(x => ok(x.year));
        if (key === 'tree') { const ids = new Set([...sosaOf(D, rootOf(D), 12).values()].map(p => p.id)); rows = rows.filter(x => ids.has(x.pid)); }
        if (!rows.length) throw new Error(i18n('Aucune personne avec une année de naissance et des prénoms dans ta base.'));
        return {...spec, rows: rows.slice(0, 6000).map(x => ({name: x.name, year: String(x.year), names: x.names, usage: x.usage || ''})), o: {...(spec.o || {}), title: i18n(key === 'tree' ? 'Combien de prénoms chez mes ancêtres ?' : 'Combien de prénoms dans ma base ?')}};
    }

    /* ═════════ 🗣 Langues des actes au fil du temps ═════════ */
    function actlang(spec, W, fs) {
        const o = spec.o || {}, step = [1, 10, 25, 50].includes(num(o.step)) ? num(o.step) : 25, share = o.mode === 'share', stream = o.shape !== 'stack';
        const m = new Map(), first = new Map();
        rowsOf(spec, 'rows', 8000).forEach(r => { const y = yOf(r.year), l = cap1(str(r.lang, 40)), n = str(r.n ?? '') === '' ? 1 : num(r.n); if (!ok(y) || !l || !ok(n) || n <= 0) return;
            const k = Math.floor(y / step) * step; if (!m.has(l)) m.set(l, new Map()); m.get(l).set(k, (m.get(l).get(k) || 0) + Math.min(n, 1e7)); first.set(l, Math.min(first.get(l) ?? Infinity, y)); });
        if (!m.size) return empty(W, fs, 'montrer les langues des actes', 'ajoute des lignes : l’année de l’acte, sa langue (latin, français, occitan…) et combien d’actes.');
        const langs = [...m.keys()].sort((a, b) => first.get(a) - first.get(b) || a.localeCompare(b)).slice(0, 14), all = langs.flatMap(l => [...m.get(l).keys()]);
        const k0 = Math.min(...all), k1 = Math.max(...all), keys = []; for (let k = k0; k <= k1 && keys.length < 400; k += step) keys.push(k);
        const tot = keys.map(k => langs.reduce((s, l) => s + (m.get(l).get(k) || 0), 0)), val = (l, i) => { const v = m.get(l).get(keys[i]) || 0; return share ? (tot[i] ? v / tot[i] : 0) : v; };
        const maxT = Math.max(1e-9, ...keys.map((_, i) => langs.reduce((s, l) => s + val(l, i), 0)));
        const L = stream ? fs * .5 : fs * 2.6, Wp = W - L - fs * .6, H = clamp(W * .42, 150, 340), top = fs * .5, n = keys.length, X = i => L + (n === 1 ? Wp / 2 : (i / (n - 1)) * Wp), sc = H / maxT;
        const baseOf = i => (stream ? top + H / 2 + langs.reduce((s, l) => s + val(l, i), 0) * sc / 2 : top + H);
        let svg = stream ? '' : yGrid(0, maxT, v => top + H - v * sc, L, L + Wp, fs, v => (share ? pct(v) : fmt(v, 0)));
        const acc = keys.map(() => 0), bands = [];
        langs.forEach((l, li) => { const lo = [], hi = [], c = pick(spec, li, ''); keys.forEach((_, i) => { const b = baseOf(i) - acc[i] * sc, v = val(l, i); lo.push([X(i), b]); hi.push([X(i), b - v * sc]); acc[i] += v; });
            const w = n === 1 ? Math.min(Wp * .5, fs * 6) : 0, P = n === 1 ? [[X(0) - w / 2, hi[0][1]], [X(0) + w / 2, hi[0][1]], [X(0) + w / 2, lo[0][1]], [X(0) - w / 2, lo[0][1]]] : [...hi, ...lo.reverse()];
            const sum = keys.reduce((s, _, i) => s + (m.get(l).get(keys[i]) || 0), 0);
            svg += `<path data-l18b-lang="${li}" d="M${P.map(p => `${r1(p[0])},${r1(p[1])}`).join(' L')} Z" fill="${c}" fill-opacity=".9" stroke="${INK}" stroke-width=".6">${tip(`${l} : ${fmt(sum, 0)}`)}</path>`;
            lo.reverse(); bands.push({l, c, lo, hi}); });
        // les noms posés sur leur courant, là où il est le plus épais
        if (o.labels !== false) bands.forEach(b => { let best = -1, th = 0; b.hi.forEach((p, i) => { const t = b.lo[i][1] - p[1]; if (t > th) { th = t; best = i; } });
            const f = fs * .78; if (best < 0 || th < f * 1.1) return; const x = clamp(b.hi[best][0], L + textW(b.l, f) / 2 + 2, L + Wp - textW(b.l, f) / 2 - 2);
            svg += T(x, (b.hi[best][1] + b.lo[best][1]) / 2, b.l, {size: f, weight: 800, fill: contrast(b.c)}); });
        const ya = top + H + fs * .4, xs = n === 1 ? [k0, k0 + 1] : [k0, keys[n - 1]];
        svg += yearAxis(xs[0], xs[1], v => (n === 1 ? X(0) : L + (v - k0) / Math.max(1, keys[n - 1] - k0) * Wp), ya, fs, W < 500 ? 4 : 8);
        svg += T(W / 2, ya + fs * 2, i18n(share ? 'Part des actes de chaque période (début de période)' : 'Nombre d’actes par période (début de période)'), {size: fs * .7, fill: MUTED, italic: true});
        return {h: ya + fs * 2.7, svg, legend: legendOf(bands.map(b => [b.l, b.c])), desc: i18n('Langues des actes : {n} langues, de {a} à {b}.', {n: langs.length, a: String(k0), b: String(k1 + step - 1)})};
    }
    const sampleLang = () => { const rows = [], add = (lang, pts) => pts.forEach(([y, n]) => rows.push({year: String(y), lang, n: String(n)}));
        add('latin', [[1600, 14], [1625, 18], [1650, 20], [1675, 16], [1700, 6], [1725, 3], [1750, 2], [1775, 1]]);
        add('français', [[1625, 1], [1650, 3], [1675, 8], [1700, 18], [1725, 24], [1750, 30], [1775, 34], [1800, 38], [1825, 40], [1850, 44], [1875, 40], [1900, 36]]);
        add('occitan', [[1600, 4], [1625, 3], [1650, 2], [1675, 1]]);
        add('allemand', [[1850, 2], [1875, 6], [1900, 5]]);
        return {o: {title: i18n('La langue des actes (exemple inventé)'), step: '25'}, rows}; };
    async function langFrom(spec) {
        const r = await apiGet('l18blang'), rows = (r?.rows || []).map(x => ({year: String(x.year), lang: x.lang, n: String(x.n)}));
        if (!rows.length) throw new Error(i18n('Aucune langue notée sur tes actes : sur un événement, « Langues de l’acte » (latin, français…).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('La langue de mes actes au fil du temps')}};
    }

    /* ═════════ 🎯 Planche de Galton des âges au décès ═════════ */
    const ageOfRow = r => { const a = num(r.age); if (ok(a)) return a; const b = yOf(r.born), d = yOf(r.died); return ok(b) && ok(d) ? d - b : NaN; };
    /** le chemin d'une bille qui finit dans la case b sur rows rangées de clous : la suite des « à droite » (b sur rows), mélangée */
    function ballPath(b, rows, seed) { const p = Array.from({length: rows}, (_, i) => i < b); const r = rnd(seed); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } return p; }
    function galton(spec, W, fs) {
        const o = spec.o || {}, bin = [5, 10, 20].includes(num(o.bin)) ? num(o.bin) : 10;
        const all = rowsOf(spec, 'rows', 20000).map((r, i) => ({i, who: str(r.name, 60), a: ageOfRow(r), by: yOf(r.born)})).filter(p => ok(p.a) && p.a >= 0 && p.a <= 125);
        if (!all.length) return empty(W, fs, 'remplir la planche', 'ajoute des ancêtres décédés avec leur naissance et leur décès (ou leur âge au décès).');
        const nb = Math.max(2, Math.floor(Math.max(...all.map(p => p.a)) / bin) + 1), unit = Math.ceil(all.length / 600), counts = Array(nb).fill(0);
        all.forEach(p => { p.b = Math.min(nb - 1, Math.floor(p.a / bin)); counts[p.b]++; });
        const Wb = Math.min(W - fs, nb * 64), cw = Wb / nb, x0 = (W - Wb) / 2, cX = x0 + Wb / 2, nr = nb - 1;
        const hop = fs * 2.4, rowH = Math.min(clamp(cw * .7, 6, 26), 240 / Math.max(1, nr)), yP0 = hop + fs * .6, yP1 = yP0 + (nr - 1) * rowH, yb0 = yP1 + rowH * .9;
        const balls = counts.map(c => Math.ceil(c / unit)), maxC = Math.max(1, ...balls), maxH = clamp(W * .45, 120, 320);
        let rad = Math.min(cw / 2.3, 9), per = 1, need = 0;
        for (let k = 0; k < 60; k++) { per = Math.max(1, Math.floor(cw * .92 / (2 * rad))); need = Math.ceil(maxC / per) * 2 * rad; if (need <= maxH || rad <= 1.2) break; rad *= .9; }
        const binH = Math.max(need, fs * 2) + rad, yb1 = yb0 + binH, cent = new Map(), byC = o.colorBy === 'century', c0 = color(o.ballColor, '#3a6ea5');
        if (byC) [...new Set(all.map(p => (ok(p.by) ? Math.floor((p.by - 1) / 100) + 1 : 0)))].sort((a, b) => a - b).forEach((c, i) => cent.set(c, c ? pick(spec, i, '') : '#9aa4b1'));
        const ballC = p => (byC ? cent.get(ok(p.by) ? Math.floor((p.by - 1) / 100) + 1 : 0) : c0);
        let svg = `<path d="M${r1(cX - Math.min(Wb * .3, fs * 5))},${r1(fs * .3)} L${r1(cX - rad * 1.6)},${r1(hop)} M${r1(cX + Math.min(Wb * .3, fs * 5))},${r1(fs * .3)} L${r1(cX + rad * 1.6)},${r1(hop)}" stroke="${INK}" stroke-width="2" fill="none"/>`;
        const pr = clamp(cw * .07, 1.2, 3.2);
        for (let j = 0; j < nr; j++) for (let k = 0; k <= j; k++) svg += `<circle cx="${r1(cX + (k - j / 2) * cw)}" cy="${r1(yP0 + j * rowH)}" r="${r1(pr)}" fill="${INK}"/>`;
        for (let b = 0; b <= nb; b++) svg += `<line x1="${r1(x0 + b * cw)}" y1="${r1(yb0)}" x2="${r1(x0 + b * cw)}" y2="${r1(yb1)}" stroke="${INK}" stroke-width="${b === 0 || b === nb ? 1.6 : .8}"/>`;
        svg += `<line x1="${r1(x0)}" y1="${r1(yb1)}" x2="${r1(x0 + Wb)}" y2="${r1(yb1)}" stroke="${INK}" stroke-width="1.6"/>`;
        // les billes à leur place finale ; data-k : le chemin de la chute (pour l'animation de l'éditeur)
        const groups = Array.from({length: nb}, () => []); all.forEach(p => groups[p.b].push(p)); let bi = 0;
        groups.forEach((g, b) => { g.sort((p, q) => (ok(p.by) ? p.by : 9999) - (ok(q.by) ? q.by : 9999) || p.i - q.i);
            for (let k = 0; k * unit < g.length; k++) { const p = g[k * unit], row = Math.floor(k / per), col = k % per, fx = x0 + (b + .5) * cw + (col - (Math.min(per, g.length / unit) - 1) / 2) * 2 * rad, fy = yb1 - rad - row * 2 * rad;
                const path = ballPath(b, nr, (p.who || 'x') + p.i); let R0 = 0; const kf = [[cX, fs * .6]];
                path.forEach((right, j) => { kf.push([cX + (R0 - j / 2) * cw, yP0 + j * rowH - pr - rad]); if (right) R0++; });
                kf.push([x0 + (b + .5) * cw, yb0]);
                svg += `<circle data-l18b-ball="${bi++}" data-k="${kf.map(([x, y]) => `${r1(x - fx)},${r1(y - fy)}`).join(' ')}" cx="${r1(fx)}" cy="${r1(fy)}" r="${r1(rad * .92)}" fill="${ballC(p)}" stroke="${INK}" stroke-width=".4">${tip(`${p.who || i18n('Sans nom')} — ${i18n('{n} ans', {n: fmt(p.a, 0)})}`)}</circle>`; } });
        // les cases : le nombre et la tranche d'âge
        const lf = fs * .66, rot = textW(`${(nb - 1) * bin}–${nb * bin - 1}`, lf) > cw - 2;
        counts.forEach((c, b) => { const x = x0 + (b + .5) * cw; if (c) svg += T(x, yb1 - binH + fs * .1 + (Math.ceil(balls[b] / per) * 2 * rad > binH - fs ? 0 : binH - Math.ceil(balls[b] / per) * 2 * rad - rad - fs * .3), String(c), {size: fs * .68, weight: 800});
            svg += T(x, yb1 + fs * (rot ? 1.3 : .8), `${b * bin}–${b * bin + bin - 1}`, {size: lf, fill: MUTED, rotate: rot ? -55 : 0, anchor: rot ? 'end' : 'middle'}); });
        const ages = all.map(p => p.a), mu = mean(ages), md = median(ages), yA = yb1 + (rot ? fs * 3.2 : fs * 1.6), xa = a => x0 + clamp(a / bin, 0, nb) * cw;
        svg += `<path d="M${r1(xa(mu))},${r1(yb1 + 1)} l${r1(-fs * .35)},${r1(fs * .5)} h${r1(fs * .7)} Z" fill="#e15759"/>` + `<line x1="${r1(xa(md))}" y1="${r1(yb0)}" x2="${r1(xa(md))}" y2="${r1(yb1)}" stroke="#e15759" stroke-dasharray="4 3" stroke-width="1.2"/>`;
        const sum = i18n('{n} ancêtres · moyenne ▲ {m} ans · médiane ┆ {d} ans', {n: all.length, m: fmt(mu, 1), d: fmt(md, 0)}) + (unit > 1 ? ' · ' + i18n('une bille = {u} personnes', {u: unit}) : '');
        svg += lines(W / 2, yA + fs * .3, wrap(sum, W * .96, fs * .78, 2), fs * .78, {weight: 700});
        svg += lines(W / 2, yA + fs * 1.9, wrap(i18n('Les billes tombent au hasard de clou en clou ; chacune s’arrête dans la case de son âge au décès (par tranches de {b} ans).', {b: bin}), W * .96, fs * .64, 2), fs * .64, {fill: MUTED, italic: true});
        return {h: yA + fs * 3, svg, legend: byC ? legendOf([...cent.entries()].map(([c, col]) => [c ? i18n('Nés au {c}e siècle', {c}) : i18n('Naissance inconnue'), col])) : [], desc: i18n('Planche de Galton : {n} âges au décès, moyenne {m} ans.', {n: all.length, m: fmt(mu, 1)})};
    }
    const sampleGalton = () => { const r = rnd('galton-mazaud'), rows = [], S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'], F = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'Louis', 'Catherine'];
        for (let i = 0; i < 90; i++) { const by = 1640 + Math.floor(r() * 260), u = r(), a = u < .18 ? Math.floor(r() * 5) : u < .26 ? 5 + Math.floor(r() * 15) : Math.round(clamp(45 + (r() + r() + r() - 1.5) * 40, 20, 98));
            rows.push({name: `${F[i % 8]} ${S[i % 4]}`, born: String(by), died: String(by + a), age: ''}); }
        return {o: {title: i18n('Âges au décès (exemple inventé)'), bin: '10'}, rows}; };
    async function galtonFrom(spec, key) {
        const D = await base(); let people = D.people.filter(p => !D.isLiving(p) && ok(p.by) && ok(p.dy) && p.dy >= p.by && p.dy - p.by <= 125);
        if (key === 'tree') { const ids = new Set([...sosaOf(D, rootOf(D), 12).values()].map(p => p.id)); people = people.filter(p => ids.has(p.id)); }
        if (people.length < 3) throw new Error(i18n('Il faut au moins trois personnes décédées avec leur année de naissance et de décès.'));
        return {...spec, rows: people.slice(0, 5000).map(p => ({name: D.nameOf(p), born: String(p.by), died: String(p.dy), age: ''})), o: {...(spec.o || {}), title: i18n(key === 'tree' ? 'La planche de Galton de mes ancêtres' : 'La planche de Galton de ma base')}};
    }
    /** l'animation de la chute (l'éditeur seulement ; jamais avec « réduire les animations » ; un clic la rejoue) */
    function galtonAfter(prev, api) {
        if (!prev?.querySelector || prev.closest?.('.h-dg-mini')) return;
        const o = api?.spec?.().o || {}, reduce = !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
        const play = () => { const balls = [...prev.querySelectorAll('[data-l18b-ball]')]; if (!balls.length || typeof balls[0].animate !== 'function') return; const n = balls.length, span = clamp(n * 25, 600, 4000);
            balls.forEach((b, i) => { const kf = String(b.dataset.k || '').split(' ').map(s => s.split(',').map(Number)).filter(p => p.length === 2 && p.every(ok)); if (kf.length < 2) return;
                try { b.animate([...kf.map(([x, y]) => ({transform: `translate(${x}px,${y}px)`})), {transform: 'translate(0px,0px)'}], {duration: 900 + kf.length * 60, delay: (i / n) * span, easing: 'ease-in', fill: 'backwards'}); } catch (_) {} }); };
        if (o.anim !== false && !reduce) play();
        if (!prev._l18bReplay) { prev._l18bReplay = true; prev.addEventListener('click', e => { if (!e.target?.closest?.('[data-l18b-ball]')) return; if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return; play(); }); }
    }

    /* ═════════ 🔢 Loi de Benford des montants ═════════ */
    const BENFORD = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => Math.log10(1 + 1 / d));
    /** « 1 200 livres », « 3.500,50 », 12 → la valeur ; NaN sinon */
    function amountOf(v) {
        if (typeof v === 'number') return v; const s = String(v ?? '').replace(/[  ]/g, ' ');
        const m = s.match(/\d{1,3}(?:[ .]\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?/); if (!m) return NaN;
        const t = /^\d{1,3}(?:[ .]\d{3})+(?:,\d+)?$/.test(m[0]) ? m[0].replace(/[ .]/g, '').replace(',', '.') : m[0].replace(',', '.'); const n = Number(t); return ok(n) ? n : NaN;
    }
    const firstDigit = v => { if (!ok(v) || v <= 0) return 0; let x = v; for (let k = 0; k < 400 && x >= 10; k++) x /= 10; for (let k = 0; k < 400 && x < 1; k++) x *= 10; return Math.min(9, Math.max(1, Math.floor(x + 1e-9))); };
    /** le premier chiffre des montants : {n, obs: [9 parts], mad, verdict} (MAD de Nigrini) */
    function benfordStats(values) {
        const c = Array(9).fill(0); values.forEach(v => { const d = firstDigit(v); if (d) c[d - 1]++; }); const n = c.reduce((s, x) => s + x, 0);
        const obs = c.map(x => (n ? x / n : 0)), mad = n ? obs.reduce((s, p, i) => s + Math.abs(p - BENFORD[i]), 0) / 9 : NaN;
        const verdict = n < 50 ? 'few' : mad < .006 ? 'close' : mad < .012 ? 'ok' : mad < .015 ? 'marginal' : 'far';
        return {n, counts: c, obs, mad, verdict};
    }
    const VERDICT = {few: 'Moins de 50 montants : trop peu pour conclure, le dessin reste une curiosité.', close: 'Très proche de la loi de Benford : rien d’anormal.', ok: 'Assez proche de la loi de Benford : acceptable.',
        marginal: 'Un peu éloigné de la loi : à regarder de plus près.', far: 'Loin de la loi de Benford : peut-être des montants ronds, recopiés ou mal saisis — à vérifier (ce n’est pas une preuve).'};
    function benford(spec, W, fs) {
        const o = spec.o || {}, only = ['argent', 'surface', 'mesure'].includes(o.only) ? o.only : '';
        const vals = rowsOf(spec, 'rows', 30000).filter(r => !only || fold(str(r.kind, 20)) === fold(only)).map(r => amountOf(r.amount)).filter(v => ok(v) && v > 0);
        if (!vals.length) return empty(W, fs, 'tester la loi de Benford', 'ajoute des montants tirés des actes (dots, prix, surfaces, inventaires) : un par ligne.');
        const S = benfordStats(vals), bc = color(o.barColor, '#4e79a7'), lc = color(o.lawColor, '#e15759');
        const L = fs * 2.8, Wp = W - L - fs * .6, H = clamp(W * .4, 150, 300), top = fs * .8, maxP = Math.max(.35, ...S.obs) * 1.08, Y = p => top + H - p / maxP * H, cw = Wp / 9, bw = cw * .64;
        let svg = yGrid(0, maxP, Y, L, L + Wp, fs, v => pct(v));
        S.obs.forEach((p, i) => { const x = L + i * cw + (cw - bw) / 2, e = BENFORD[i], z = S.n ? (p - e) / Math.sqrt(e * (1 - e) / S.n) : 0, flag = S.n >= 50 && Math.abs(z) > 2.57;
            svg += `<rect data-l18b-digit="${i + 1}" x="${r1(x)}" y="${r1(Y(p))}" width="${r1(bw)}" height="${r1(Y(0) - Y(p))}" fill="${flag ? mix(bc, '#000000', .25) : bc}" stroke="${INK}" stroke-width=".8">${tip(i18n('Chiffre {d} : {o} des montants ({n}) ; la loi prévoit {e}', {d: i + 1, o: pct(p, 1), n: S.counts[i], e: pct(e, 1)}))}</rect>`;
            svg += T(x + bw / 2, Y(0) + fs * .8, String(i + 1), {size: fs * .9, weight: 800});
            if (cw > fs * 1.8) svg += T(x + bw / 2, Math.min(Y(p), Y(e)) - fs * .55, pct(p, 0), {size: fs * .64, weight: 700, fill: flag ? '#c0392b' : INK});
            if (flag) svg += T(x + bw / 2, Math.min(Y(p), Y(e)) - fs * 1.35, p > e ? '▲' : '▼', {size: fs * .7, fill: '#c0392b'}); });
        svg += `<polyline points="${BENFORD.map((e, i) => `${r1(L + (i + .5) * cw)},${r1(Y(e))}`).join(' ')}" fill="none" stroke="${lc}" stroke-width="2"/>` + BENFORD.map((e, i) => `<circle cx="${r1(L + (i + .5) * cw)}" cy="${r1(Y(e))}" r="${r1(clamp(fs * .28, 2.5, 5))}" fill="${lc}" stroke="#ffffff" stroke-width="1"/>`).join('');
        const yT = Y(0) + fs * 1.7;
        svg += T(W / 2, yT, i18n('Premier chiffre du montant'), {size: fs * .7, fill: MUTED});
        svg += lines(W / 2, yT + fs * 1.5, wrap(i18n('{n} montants · écart moyen (MAD) {m}', {n: S.n, m: fmt(S.mad * 100, 2) + ' %'}) + ' — ' + i18n(VERDICT[S.verdict]), W * .96, fs * .76, 3), fs * .76, {weight: 700});
        svg += lines(W / 2, yT + fs * 3.6, wrap(i18n('▲▼ : un chiffre bien plus (ou moins) fréquent que prévu. La loi vaut pour des montants très variés ; des prix fixes ou des petites sommes s’en écartent normalement.'), W * .96, fs * .62, 2), fs * .62, {fill: MUTED, italic: true});
        return {h: yT + fs * 4.6, svg, legend: legendOf([[i18n('Mes montants'), bc], [i18n('Loi de Benford'), lc]]), desc: i18n('Loi de Benford : {n} montants, écart {m}.', {n: S.n, m: fmt(S.mad * 100, 2) + ' %'})};
    }
    const sampleBenford = () => { const r = rnd('benford-lacombe'), rows = [], K0 = [['dot', 'argent', 'livres'], ['prix d’un pré', 'argent', 'livres'], ['inventaire', 'argent', 'francs'], ['vigne', 'surface', 'ares'], ['champ', 'surface', 'arpents']];
        for (let i = 0; i < 160; i++) { const [what, kind, unit] = K0[i % 5], v = Math.round(Math.pow(10, .3 + r() * 3.6)); rows.push({label: i18n(what), amount: `${v} ${unit}`, kind, year: String(1680 + Math.floor(r() * 200))}); }
        return {o: {title: i18n('Loi de Benford (exemple inventé)')}, rows}; };
    async function benfordFrom(spec) {
        const r = await apiGet('l18bamount'), rows = (r?.rows || []).map(x => ({label: x.unit || '', amount: String(x.v), kind: x.kind, year: ok(x.year) ? String(x.year) : ''}));
        if (!rows.length) throw new Error(i18n('Aucun montant lisible dans tes actes (« 1 200 livres », « 3 arpents » dans le titre ou la description d’un événement).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les montants de mes actes face à la loi de Benford')}};
    }

    /* ═════════ 🛞 Compteur kilométrique des vies ═════════ */
    /** les étapes d'une vie : [{x (âge ou année), km cumulés, place}] */
    function odoSteps(stops, born, byYear) {
        const s = stops.filter(p => ok(p.y) && ok(p.lat) && ok(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180).sort((a, b) => a.y - b.y || a.i - b.i), out = []; let tot = 0, prev = null;
        s.forEach(p => { if (prev && (Math.abs(prev.lat - p.lat) > 1e-6 || Math.abs(prev.lon - p.lon) > 1e-6)) tot += km([prev.lat, prev.lon], [p.lat, p.lon]); if (!prev || out.at(-1).km !== tot) out.push({x: byYear ? p.y : p.y - born, km: tot, place: p.place}); prev = p; });
        return out;
    }
    function odometer(spec, W, fs) {
        const o = spec.o || {}, byYear = o.xAxis === 'year', born = new Map();
        rowsOf(spec, 'lives', 40).forEach(r => { const w = str(r.who, 60); if (w) born.set(w, yOf(r.born)); });
        const m = new Map(); rowsOf(spec, 'rows', 4000).forEach((r, i) => { const w = str(r.who, 60); if (!w) return; if (!m.has(w)) m.set(w, []); m.get(w).push({i, y: yOf(r.year), lat: num(r.lat), lon: num(r.lon), place: str(r.place, 60)}); });
        const lives = [...m.entries()].map(([who, st]) => { const b = born.has(who) && ok(born.get(who)) ? born.get(who) : NaN; return {who, b, steps: byYear || ok(b) ? odoSteps(st, b, byYear) : []}; }).filter(l => l.steps.length >= 1).slice(0, 10);
        if (!lives.length) return empty(W, fs, 'compter les kilomètres', 'ajoute les lieux de vie de chacun : qui, l’année, le lieu, sa latitude et sa longitude (et l’année de naissance dans « Les vies »).');
        const xs = lives.flatMap(l => l.steps.map(s => s.x)), x0 = Math.min(0, ...xs), x1 = Math.max(x0 + 1, ...xs) + (byYear ? 2 : 1), kmMax = Math.max(1, ...lives.map(l => l.steps.at(-1).km));
        const labW = Math.min(W * .34, Math.max(...lives.map(l => textW(`${l.who} ${fmt(l.steps.at(-1).km, 0)} km`, fs * .7))) + fs), L = fs * 3, Wp = W - L - labW, H = clamp(W * .42, 150, 320), top = fs * 1.4;
        const X = v => L + (v - x0) / (x1 - x0) * Wp, Y = v => top + H - v / kmMax * H;
        let svg = yGrid(0, kmMax, Y, L, L + Wp, fs, v => fmt(v, 0));
        const ends = [];
        lives.forEach((l, li) => { const c = pick(spec, li, ''); let d = `M${r1(X(l.steps[0].x))},${r1(Y(0))}`; l.steps.forEach(s => { d += ` H${r1(X(s.x))} V${r1(Y(s.km))}`; }); d += ` H${r1(X(x1))}`;
            svg += `<path data-l18b-odo="${li}" d="${d}" fill="none" stroke="${c}" stroke-width="2.4" stroke-linejoin="round">${tip(`${l.who} : ${fmt(l.steps.at(-1).km, 0)} km`)}</path>`;
            l.steps.forEach(s => { svg += `<circle cx="${r1(X(s.x))}" cy="${r1(Y(s.km))}" r="${r1(clamp(fs * .22, 2, 4))}" fill="${c}" stroke="${INK}" stroke-width=".5">${tip(`${l.who} — ${s.place || ''} (${byYear ? s.x : i18n('{n} ans', {n: s.x})}) : ${fmt(s.km, 0)} km`)}</circle>`;
                if (o.places && s.place && W > 500) svg += T(X(s.x) + 3, Y(s.km) - fs * .45, cut(s.place, fs * 7, fs * .6), {anchor: 'start', size: fs * .6, fill: MUTED}); });
            ends.push({y: Y(l.steps.at(-1).km), t: `${l.who} ${fmt(l.steps.at(-1).km, 0)} km`, c}); });
        ends.sort((a, b) => a.y - b.y); let last = -Infinity; ends.forEach(e => { e.y = Math.max(e.y, last + fs * .95); last = e.y; svg += T(L + Wp + fs * .4, e.y, cut(e.t, labW - fs * .5, fs * .7), {anchor: 'start', size: fs * .7, weight: 700, fill: e.c}); });
        const ya = top + H + fs * .3;
        svg += yearAxis(x0, x1, X, ya, fs, W < 500 ? 4 : 8) + T(L + Wp / 2, ya + fs * 2, i18n(byYear ? 'année' : 'âge (ans)'), {size: fs * .7, fill: MUTED});
        svg += T(L - fs * 2.4, fs * .3, 'km', {anchor: 'start', size: fs * .7, fill: MUTED});
        svg += lines(W / 2, ya + fs * 3.3, wrap(i18n('Les kilomètres sont comptés à vol d’oiseau d’un lieu de vie au suivant : le vrai chemin était plus long.'), W * .96, fs * .64, 2), fs * .64, {fill: MUTED, italic: true});
        return {h: ya + fs * 4.3, svg, legend: [], desc: i18n('Compteur kilométrique : {n} vies, jusqu’à {k} km.', {n: lives.length, k: fmt(kmMax, 0)})};
    }
    const P0 = {Aurillac: [44.93, 2.44], Murat: [45.11, 2.87], 'Saint-Flour': [45.03, 3.09], 'Clermont-Ferrand': [45.78, 3.08], Lyon: [45.76, 4.84], Paris: [48.85, 2.35], Allanche: [45.23, 2.94]};
    const sampleOdo = () => ({o: {title: i18n('Les kilomètres (exemple inventé)')},
        lives: [['Jean MAZAUD', 1832], ['Marie LACOMBE', 1838], ['Pierre MAZAUD', 1861]].map(([who, born]) => ({who, born: String(born)})),
        rows: [['Jean MAZAUD', 1832, 'Murat'], ['Jean MAZAUD', 1852, 'Lyon'], ['Jean MAZAUD', 1858, 'Murat'], ['Jean MAZAUD', 1866, 'Allanche'], ['Jean MAZAUD', 1880, 'Aurillac'],
            ['Marie LACOMBE', 1838, 'Allanche'], ['Marie LACOMBE', 1860, 'Murat'], ['Marie LACOMBE', 1866, 'Allanche'], ['Marie LACOMBE', 1880, 'Aurillac'],
            ['Pierre MAZAUD', 1861, 'Murat'], ['Pierre MAZAUD', 1881, 'Clermont-Ferrand'], ['Pierre MAZAUD', 1884, 'Paris'], ['Pierre MAZAUD', 1898, 'Lyon'], ['Pierre MAZAUD', 1910, 'Paris'], ['Pierre MAZAUD', 1925, 'Saint-Flour']]
            .map(([who, y, place]) => ({who, year: String(y), place, lat: String(P0[place][0]), lon: String(P0[place][1])}))});
    async function odoFrom(spec, key) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 4), nums = key === 'grand' ? [4, 5, 6, 7] : key === 'line' ? [1, 2, 4, 8] : [1, 2, 3];
        const people = nums.map(s => S.get(s)).filter(p => p && !D.isLiving(p) && ok(p.by)), lives = [], rows = [];
        people.forEach(p => { const st = []; if (D.ll(p.bp)) st.push([p.by, p.bp]); D.events.forEach(([pid, y, , pl]) => { if (pid === p.id && D.ll(pl)) st.push([y, pl]); });
            if (st.length < 2) return; lives.push({who: D.nameOf(p), born: String(p.by)});
            st.sort((a, b) => a[0] - b[0]).forEach(([y, pl]) => { const [lat, lon] = D.ll(pl); rows.push({who: D.nameOf(p), year: String(y), place: D.placeName(pl), lat: String(lat), lon: String(lon)}); }); });
        if (!lives.length) throw new Error(i18n('Aucun ancêtre (non vivant) avec au moins deux lieux de vie placés sur la carte.'));
        return {...spec, lives, rows, o: {...(spec.o || {}), title: i18n('Les kilomètres de leur vie')}};
    }

    /* ═════════ 🏘 L'exode rural en flux ═════════ */
    const SIZES = [['village', 'Hameau ou village'], ['bourg', 'Bourg'], ['ville', 'Ville'], ['grande', 'Grande ville'], ['', 'Taille inconnue']];
    const sosaGen = s => (ok(s) && s >= 1 ? Math.floor(Math.log2(s)) + 1 : NaN);
    function ruralflow(spec, W, fs) {
        const o = spec.o || {}, th = [num(o.t1), num(o.t2), num(o.t3)], T1 = ok(th[0]) && th[0] > 0 ? th[0] : 500, T2 = Math.max(T1 + 1, ok(th[1]) && th[1] > 0 ? th[1] : 2000), T3 = Math.max(T2 + 1, ok(th[2]) && th[2] > 0 ? th[2] : 20000);
        const sizeOf = p => (!ok(p) || p <= 0 ? '' : p < T1 ? 'village' : p < T2 ? 'bourg' : p < T3 ? 'ville' : 'grande');
        const ppl = rowsOf(spec, 'rows', 3000).map((r, i) => { const s = Math.round(num(r.sosa)), g = ok(num(r.gen)) && num(r.gen) >= 1 ? Math.round(num(r.gen)) : sosaGen(s); return {i, s: ok(s) && s >= 1 ? s : NaN, g, who: str(r.name, 60), place: str(r.place, 60), k: sizeOf(num(r.pop)), probable: !!str(r.pop ?? '') && !ok(yOf(r.popYear)), y: yOf(r.year)}; })
            .filter(p => ok(p.g) && p.g <= 30);
        if (!ppl.length) return empty(W, fs, 'montrer l’exode rural', 'ajoute des personnes avec leur numéro Sosa (ou leur génération), leur lieu de naissance et le nombre d’habitants de ce lieu.');
        const gens = [...new Set(ppl.map(p => p.g))].sort((a, b) => b - a).slice(0, 12), n = gens.length, cols = SIZES.map(([k, lab], i) => ({k, lab: i18n(lab), c: k ? pick(spec, i, '') : '#c8cdd3'}));
        const colW = clamp(W / (n * 3), 14, 46), gap = n > 1 ? (W - colW * n - fs) / (n - 1) : 0, H = clamp(W * .45, 160, 340), top = fs * 3, X = j => fs * .5 + j * (colW + gap);
        const pos = new Map(); let svg = '';
        gens.forEach((g, j) => { const list = ppl.filter(p => p.g === g), u = H / list.length; let y = top; const x = X(j), avg = mean(list.map(p => p.y).filter(ok)), city = list.filter(p => p.k === 'ville' || p.k === 'grande').length;
            svg += T(x + colW / 2, fs * .6, i18n('Gén. {g}', {g}), {size: fs * .72, weight: 800}) + (ok(avg) ? T(x + colW / 2, fs * 1.45, i18n('vers {y}', {y: String(Math.round(avg))}), {size: fs * .62, fill: MUTED}) : '') + T(x + colW / 2, fs * 2.3, i18n('{p} en ville', {p: pct(city / list.length)}), {size: fs * .6, fill: MUTED});
            cols.forEach(cl => { const sub = list.filter(p => p.k === cl.k).sort((a, b) => (a.s || 0) - (b.s || 0)); if (!sub.length) return;
                svg += `<rect data-l18b-size="${g}-${cl.k || 'x'}" x="${r1(x)}" y="${r1(y)}" width="${r1(colW)}" height="${r1(sub.length * u)}" fill="${cl.c}" stroke="${INK}" stroke-width=".8">${tip(`${i18n('Gén. {g}', {g})} — ${cl.lab} : ${sub.length}`)}</rect>`;
                sub.forEach(p => { pos.set(p.s || -p.i - 1, {x, y, u, half: 0}); y += u; }); });
        });
        // les flux : de chaque parent (Sosa s) vers son enfant (Sosa s/2), une moitié de la place de l'enfant par parent
        let flows = '';
        ppl.forEach(p => { if (!ok(p.s) || p.s < 2) return; const a = pos.get(p.s), b = pos.get(Math.floor(p.s / 2)); if (!a || !b || a.x >= b.x) return;
            const kid = ppl.find(q => q.s === Math.floor(p.s / 2)), c = cols.find(cl => cl.k === p.k)?.c || LINE, by = b.y + (p.s % 2) * b.u / 2, x1 = a.x + colW, x2 = b.x, mx = (x1 + x2) / 2;
            flows += `<path data-l18b-flow="${p.s}" d="M${r1(x1)},${r1(a.y)} C${r1(mx)},${r1(a.y)} ${r1(mx)},${r1(by)} ${r1(x2)},${r1(by)} L${r1(x2)},${r1(by + b.u / 2)} C${r1(mx)},${r1(by + b.u / 2)} ${r1(mx)},${r1(a.y + a.u)} ${r1(x1)},${r1(a.y + a.u)} Z" fill="${c}" fill-opacity="${p.k !== kid?.k ? .55 : .25}" stroke="none">${tip(`${p.who} (${p.place || '?'}) → ${kid?.who || ''} (${kid?.place || '?'})`)}</path>`; });
        const prob = ppl.filter(p => p.probable).length;
        let foot = top + H + fs * .7;
        const note = i18n('Seuils : village moins de {a} habitants, bourg moins de {b}, ville moins de {c}, grande ville au-delà. Un flux plus foncé : l’enfant est né dans un lieu d’une autre taille que son parent.', {a: fmt(T1, 0), b: fmt(T2, 0), c: fmt(T3, 0)});
        const nl = wrap(note, W * .96, fs * .64, 3), lab = lines(W / 2, foot + (nl.length - 1) * fs * .37, nl, fs * .64, {fill: MUTED, italic: true}); foot += nl.length * fs * .75 + fs * .5;
        const lab2 = prob ? lines(W / 2, foot + fs * .37, wrap(i18n('{n} lieux classés avec leur population d’aujourd’hui (pas celle de l’époque) : classement probable.', {n: prob}), W * .96, fs * .64, 2), fs * .64, {fill: '#b0592b', italic: true}) : '';
        if (prob) foot += fs * 1.6;
        return {h: foot, svg: flows + svg + lab + lab2, legend: legendOf(cols.filter(c => ppl.some(p => p.k === c.k)).map(c => [c.lab, c.c])), desc: i18n('L’exode rural : {n} personnes sur {g} générations.', {n: ppl.length, g: n})};
    }
    const sampleRural = () => { const pl = {'La Combe': 80, Allanche: 1600, Murat: 2900, 'Saint-Flour': 5200, Aurillac: 16000, 'Clermont-Ferrand': 52000, Lyon: 400000, Paris: 2700000, 'Le Bourg': 900, Dienne: 450};
        const rows = [[1, 'Paul MAZAUD', 'Paris', 1920], [2, 'Pierre MAZAUD', 'Clermont-Ferrand', 1888], [3, 'Jeanne DURAND', 'Lyon', 1891], [4, 'Jean MAZAUD', 'Murat', 1856], [5, 'Marie LACOMBE', 'Allanche', 1860], [6, 'Louis DURAND', 'Aurillac', 1858], [7, 'Anne VALOMBRE', 'Saint-Flour', 1862],
            [8, 'Antoine MAZAUD', 'La Combe', 1826], [9, 'Marie VALOMBRE', 'Dienne', 1830], [10, 'Pierre LACOMBE', 'Le Bourg', 1828], [11, 'Louise DURAND', 'La Combe', 1832], [12, 'Jacques DURAND', 'Allanche', 1825], [13, 'Jeanne MAZAUD', 'Dienne', 1829], [14, 'Jean VALOMBRE', 'La Combe', 1831], [15, 'Anne LACOMBE', 'Dienne', 1834]]
            .map(([s, name, place, y]) => ({sosa: String(s), gen: '', name, place, pop: String(pl[place]), popYear: s < 4 ? '' : String(y + 10), year: String(y)}));
        return {o: {title: i18n('L’exode rural (exemple inventé)')}, rows}; };
    async function ruralFrom(spec) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, 6), r = await apiGet('l18bpop'), P = r?.places || {}, rows = [];
        S.forEach((p, s) => { if (D.isLiving(p)) return; const info = p.bp ? P[String(p.bp)] : null; let pop = '', py = '';
            if (info) { const near = (info.pops || []).filter(x => ok(x[0]) && ok(x[1])).map(x => [Math.abs(x[0] - (ok(p.by) ? p.by : x[0])), x]).sort((a, b) => a[0] - b[0])[0];
                if (near && near[0] <= 60) { pop = String(near[1][1]); py = String(near[1][0]); } else if (ok(info.now)) { pop = String(info.now); } }
            rows.push({sosa: String(s), gen: '', name: D.nameOf(p), place: D.placeName(p.bp), pop, popYear: py, year: ok(p.by) ? String(p.by) : ''}); });
        if (rows.length < 2) throw new Error(i18n('Il faut la personne de départ et quelques ancêtres (non vivants) avec leur lieu de naissance.'));
        if (!rows.some(x => x.pop)) throw new Error(i18n('Aucune population connue pour les lieux de naissance : ajoute-la dans la fiche du lieu (🗂 Archives en ligne → population d’une commune).'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('L’exode rural dans ma famille')}};
    }

    /* ═════════ 💞 Plus c'est près, plus c'est cousin ? ═════════ */
    const DCLASS = [[0, 2, 'moins de 2 km'], [2, 10, '2 à 10 km'], [10, 30, '10 à 30 km'], [30, Infinity, 'plus de 30 km']];
    function cousinnear(spec, W, fs) {
        const o = spec.o || {}, logX = o.logX !== false, zero = o.showZero !== false, c1 = color(o.color, '#c2185b'), c0 = color(o.zeroColor, '#9aa4b1');
        const pts = rowsOf(spec, 'rows', 3000).map((r, i) => ({i, who: str(r.couple, 80), d: num(r.km), F: num(r.F) / 100})).filter(p => ok(p.d) && p.d >= 0 && p.d < 25000 && ok(p.F) && p.F >= 0 && p.F <= 1);
        if (!pts.length) return empty(W, fs, 'comparer distance et parenté', 'ajoute des couples : la distance entre les villages des époux (km) et leur consanguinité F (en %, 0 si aucun ancêtre commun connu).');
        const L = fs * 3, Wp = W - L - fs * .8, H = clamp(W * .4, 150, 300), top = fs * .6, dMax = Math.max(1, ...pts.map(p => p.d)), fMax = Math.max(.01, ...pts.map(p => p.F)) * 1.1;
        const X = d => L + (logX ? Math.log10(1 + d) / Math.log10(1 + dMax) : d / dMax) * Wp, Y = f => top + H * .8 - f / fMax * H * .8, strip = top + H * .93;
        let svg = yGrid(0, fMax, Y, L, L + Wp, fs, v => pct(v, v < .05 ? 1 : 0), 4);
        svg += `<line x1="${r1(L)}" y1="${r1(top + H * .865)}" x2="${r1(L + Wp)}" y2="${r1(top + H * .865)}" stroke="${INK}" stroke-dasharray="2 3" stroke-width=".6"/>` + T(L - 4, strip, 'F = 0', {anchor: 'end', size: fs * .62, fill: MUTED});
        const ax = logX ? [0, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000].filter(v => v <= dMax * 1.01) : ticks(0, dMax, 5).ticks.filter(v => v <= dMax + 1e-9);
        ax.forEach(v => { svg += `<line x1="${r1(X(v))}" y1="${r1(top)}" x2="${r1(X(v))}" y2="${r1(top + H)}" stroke="${LINE}" stroke-width=".6"/>` + T(X(v), top + H + fs * .7, fmt(v, 0), {size: fs * .66, fill: MUTED}); });
        const r = rnd('cousin'), rad = clamp(fs * .3, 2.5, 5);
        pts.forEach(p => { if (p.F === 0 && !zero) return; const y = p.F > 0 ? Y(p.F) : strip + (r() - .5) * H * .08;
            svg += `<circle data-l18b-couple="${p.i}" cx="${r1(X(p.d))}" cy="${r1(y)}" r="${r1(rad)}" fill="${p.F > 0 ? c1 : c0}" fill-opacity=".85" stroke="${INK}" stroke-width=".5">${tip(`${p.who} — ${fmt(p.d, 1)} km, F = ${pct(p.F, 2)}`)}</circle>`; });
        svg += T(L + Wp / 2, top + H + fs * 1.6, i18n('distance entre les lieux de naissance des époux (km, à vol d’oiseau)'), {size: fs * .68, fill: MUTED});
        // par tranche de distance : la part de couples apparentés et le F moyen
        let y = top + H + fs * 2.8; const cls = DCLASS.map(([a, b, lab]) => { const sub = pts.filter(p => p.d >= a && p.d < b); return {lab: i18n(lab), n: sub.length, kin: sub.filter(p => p.F > 0).length, F: mean(sub.map(p => p.F))}; }).filter(c => c.n);
        const bw = (W - fs) / Math.max(1, cls.length), maxShare = Math.max(.05, ...cls.map(c => c.kin / c.n));
        cls.forEach((c, j) => { const x = fs * .5 + j * bw, h = c.kin / c.n / maxShare * fs * 2.6;
            svg += `<rect x="${r1(x + bw * .2)}" y="${r1(y + fs * 2.8 - h)}" width="${r1(bw * .6)}" height="${r1(Math.max(.5, h))}" fill="${c1}" fill-opacity=".75" stroke="${INK}" stroke-width=".6">${tip(`${c.lab} : ${c.kin} / ${c.n}`)}</rect>`
                + T(x + bw / 2, y + fs * 3.4, cut(c.lab, bw - 2, fs * .62), {size: fs * .62, weight: 700}) + T(x + bw / 2, y + fs * 4.2, cut(i18n('{p} apparentés', {p: pct(c.kin / c.n)}), bw - 2, fs * .58), {size: fs * .58, fill: MUTED}); });
        y += fs * 5;
        const near = cls[0], far = cls.at(-1), phrase = cls.length > 1 ? i18n('{a} : {p} des couples ont un ancêtre commun ; {b} : {q}.', {a: near.lab, p: pct(near.kin / near.n), b: far.lab, q: pct(far.kin / far.n)}) : '';
        svg += lines(W / 2, y + fs * .3, wrap(`${phrase} ${i18n('F d’après l’arbre connu : des ancêtres manquants peuvent cacher une parenté.')}`.trim(), W * .96, fs * .64, 3), fs * .64, {fill: MUTED, italic: true});
        return {h: y + fs * 2.4, svg, legend: legendOf([[i18n('Couple apparenté (F > 0)'), c1], ...(zero ? [[i18n('Aucun ancêtre commun connu'), c0]] : [])]), desc: i18n('Distance et parenté : {n} couples, {k} apparentés.', {n: pts.length, k: pts.filter(p => p.F > 0).length})};
    }
    const sampleCousin = () => { const r = rnd('cousins-valombre'), rows = [], S = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
        for (let i = 0; i < 46; i++) { const d = Math.round(Math.pow(10, r() * 2.3) - 1), kin = r() < (d < 3 ? .45 : d < 12 ? .22 : .05), F = kin ? [1 / 16, 1 / 64, 1 / 256, 1 / 1024][Math.floor(r() * 4)] * 100 : 0;
            rows.push({couple: `${S[i % 4]} × ${S[(i + 1 + (i >> 2)) % 4]}`, km: String(Math.max(0, d)), F: String(+F.toFixed(3)), year: String(1700 + Math.floor(r() * 180))}); }
        return {o: {title: i18n('Cousins et distance (exemple inventé)')}, rows}; };
    async function cousinFrom(spec) {
        const D = await base(), Pk = window.LCNDA_DIAGPLUS; if (!Pk?.inbreeding || !Pk?.normGraph) throw new Error(i18n('Le calcul de la consanguinité n’est pas chargé.'));
        const nodes = {}; D.people.forEach(p => { nodes[p.id] = {p: [p.fa, p.mo].filter(x => x && D.byId.has(x)), s: p.g === 'f' ? 'f' : p.g === 'm' ? 'm' : ''}; });
        const G = Pk.normGraph(nodes), V = 1e11, rows = [], seen = new Set();
        const ancOf = id => { const out = new Set(); let lv = [id]; for (let g = 0; g < 16 && lv.length && out.size < 8000; g++) { const nx = []; lv.forEach(x => (nodes[x]?.p || []).forEach(q => { if (!out.has(q)) { out.add(q); nx.push(q); } })); lv = nx; } return out; };
        for (const [a, b, y] of D.couples) { const pa = D.byId.get(a), pb = D.byId.get(b), k = Math.min(a, b) + '-' + Math.max(a, b); if (!pa || !pb || seen.has(k) || D.isLiving(pa) || D.isLiving(pb)) continue; seen.add(k);
            const la = D.ll(pa.bp), lb = D.ll(pb.bp); if (!la || !lb) continue;
            const A1 = ancOf(a), B1 = ancOf(b); let F = 0; if ([...A1].some(x => B1.has(x))) { G.nodes.set(V, {id: V, p: [a, b], sp: [], s: ''}); try { F = Pk.inbreeding(G, V, {maxDepth: 16, maxPaths: 3000}).F || 0; } finally { G.nodes.delete(V); } }
            rows.push({couple: `${D.nameOf(pa)} × ${D.nameOf(pb)}`, km: String(Math.round(km(la, lb) * 10) / 10), F: String(Math.round(F * 1e6) / 1e4), year: ok(y) ? String(y) : ''}); if (rows.length >= 600) break; }
        if (!rows.length) throw new Error(i18n('Aucun couple (non vivant) dont les deux lieux de naissance sont placés sur la carte.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Plus c’est près, plus c’est cousin ?')}};
    }

    /* ═════════ 🧓 Âge élastique ═════════ */
    function elasticage(spec, W, fs) {
        const o = spec.o || {}, who = str(o.who, 80), born = yOf(o.born), cOk = color(o.okColor, '#2e7d4f'), cW = color(o.warnColor, '#e0a100'), cB = color(o.badColor, '#c0392b');
        const src = rowsOf(spec, 'rows', 300).map((r, i) => ({i, s: str(r.source, 50) || i18n('Source'), y: yOf(r.year), a: num(r.age), note: str(r.note, 80)})).filter(p => ok(p.y) && ok(p.a) && p.a >= 0 && p.a < 125).sort((a, b) => a.y - b.y || a.i - b.i).slice(0, 60);
        if (!src.length) return empty(W, fs, 'voir l’âge élastique', 'ajoute les âges écrits dans les actes et les recensements : la source, l’année de l’acte, l’âge écrit.');
        src.forEach(p => { p.b = p.y - p.a; });
        const ref = ok(born) ? born : Math.round(median(src.map(p => p.b))), refProb = !ok(born);
        const bs = src.map(p => p.b), lo = Math.min(ref, ...bs) - 2, hi = Math.max(ref, ...bs) + 2, labW = clamp(Math.max(...src.map(p => textW(`${p.s} ${p.y} — ${p.a}`, fs * .72))) + fs, W * .28, W * .45);
        const L = labW, Wp = W - L - fs * .8, rh = clamp(fs * 1.5, 14, 26), top = fs * 2.2, X = v => L + (v - lo) / (hi - lo) * Wp;
        let svg = (who ? T(0, fs * .6, who, {anchor: 'start', size: fs * .95, weight: 800}) : '');
        svg += `<rect x="${r1(X(ref - 1))}" y="${r1(top - fs * .4)}" width="${r1(X(ref + 1) - X(ref - 1))}" height="${r1(src.length * rh + fs * .4)}" fill="${cOk}" fill-opacity=".1"/>`;
        svg += `<line x1="${r1(X(ref))}" y1="${r1(top - fs * .6)}" x2="${r1(X(ref))}" y2="${r1(top + src.length * rh)}" stroke="${INK}" stroke-width="1.6"${refProb ? ' stroke-dasharray="5 3"' : ''}/>` + T(X(ref), top - fs * 1.1, refProb ? i18n('{y} (probable)', {y: String(ref)}) : i18n('née ou né en {y}', {y: String(ref)}), {size: fs * .7, weight: 700});
        src.forEach((p, k) => { const y = top + k * rh + rh / 2, d = Math.abs(p.b - ref), c = d <= 1 ? cOk : d <= 4 ? cW : cB;
            svg += `<g data-l18b-age="${p.i}">${tip(i18n('{s} {y} : « {a} ans » → né vers {b}', {s: p.s, y: String(p.y), a: fmt(p.a, 0), b: String(p.b)}) + (p.note ? ' — ' + p.note : ''))}`
                + T(L - fs * .4, y, cut(`${p.s} ${p.y} — ${i18n('{n} ans', {n: fmt(p.a, 0)})}`, L - fs * .6, fs * .72), {anchor: 'end', size: fs * .72})
                + `<line x1="${r1(X(ref))}" y1="${r1(y)}" x2="${r1(X(p.b))}" y2="${r1(y)}" stroke="${c}" stroke-width="1.4"/>`
                + `<rect x="${r1(X(p.b - 1))}" y="${r1(y - rh * .18)}" width="${r1(X(p.b) - X(p.b - 1))}" height="${r1(rh * .36)}" fill="${c}" fill-opacity=".35"/>`
                + `<circle cx="${r1(X(p.b - .5))}" cy="${r1(y)}" r="${r1(clamp(rh * .26, 3, 6))}" fill="${c}" stroke="${INK}" stroke-width=".6"/>`
                + (d > 1 ? T(X(p.b - .5) + (p.b < ref ? -1 : 1) * fs * .6, y - rh * .32, `${p.b < ref ? '−' : '+'}${fmt(Math.abs(p.b - ref), 0)}`, {size: fs * .6, weight: 700, fill: c, anchor: p.b < ref ? 'end' : 'start'}) : '') + '</g>'; });
        const ya = top + src.length * rh + fs * .3; svg += yearAxis(lo, hi, X, ya, fs, W < 500 ? 4 : 7);
        const spread = Math.max(...bs) - Math.min(...bs);
        // la dérive : l'âge « rajeunit » ou « vieillit » au fil des actes (pente de l'année suggérée selon l'année de l'acte)
        let drift = ''; if (src.length >= 3) { const mx = mean(src.map(p => p.y)), my = mean(bs), den = src.reduce((s, p) => s + (p.y - mx) ** 2, 0); const sl = den ? src.reduce((s, p) => s + (p.y - mx) * (p.b - my), 0) / den : 0;
            const tot = sl * (src.at(-1).y - src[0].y); if (Math.abs(tot) >= 2) drift = i18n(tot > 0 ? 'Au fil des actes, la personne se rajeunit d’environ {n} ans.' : 'Au fil des actes, la personne se vieillit d’environ {n} ans.', {n: fmt(Math.abs(tot), 0)}); }
        const sum = [i18n('{n} sources · de {a} à {b} : {d} ans d’écart', {n: src.length, a: String(Math.min(...bs)), b: String(Math.max(...bs)), d: spread}), drift].filter(Boolean).join(' — ');
        svg += lines(W / 2, ya + fs * 2.3, wrap(sum, W * .96, fs * .76, 3), fs * .76, {weight: 700});
        svg += lines(W / 2, ya + fs * 4, wrap(i18n('Chaque âge donne une naissance à un an près (l’anniversaire est passé ou non). Vert : à un an près ; orange : 2 à 4 ans ; rouge : 5 ans ou plus.') + (refProb ? ' ' + i18n('Sans vraie date, la ligne est la médiane des sources (probable).') : ''), W * .96, fs * .62, 3), fs * .62, {fill: MUTED, italic: true});
        return {h: ya + fs * 5.4, svg, legend: [], desc: i18n('Âge élastique : {n} sources, {d} ans d’écart.', {n: src.length, d: spread})};
    }
    const sampleElastic = () => ({o: {title: i18n('Âge élastique (exemple inventé)'), who: 'Jean MAZAUD', born: '1802'},
        rows: [['Mariage', 1826, 24, ''], ['Recensement', 1836, 33, ''], ['Recensement', 1841, 40, ''], ['Naissance d’un enfant', 1843, 40, 'déclaré par le père'], ['Recensement', 1846, 42, ''], ['Recensement', 1851, 50, ''], ['Recensement', 1856, 51, ''],
            ['Recensement', 1861, 56, ''], ['Recensement', 1866, 60, ''], ['Décès', 1873, 74, 'déclaré par un voisin']].map(([source, year, age, note]) => ({source: i18n(source), year: String(year), age: String(age), note: note ? i18n(note) : ''}))});
    async function elasticFrom(spec, key) {
        const D = await base(), root = rootOf(D), r = await apiGet('n5ages'), all = (r?.rows || []).filter(x => x.pid && ok(x.year) && ok(x.age)), by = new Map();
        all.forEach(x => { if (!by.has(x.pid)) by.set(x.pid, []); by.get(x.pid).push(x); });
        let p = null; const S = sosaOf(D, root, 8);
        if (key === 'most') { const anc = new Set([...S.values()].map(q => q.id)); p = [...by.entries()].filter(([id]) => anc.has(id)).sort((a, b) => b[1].length - a[1].length)[0]?.[0]; p = p ? D.byId.get(p) : null; }
        else p = key === 'fa' ? D.byId.get(root.fa) : key === 'mo' ? D.byId.get(root.mo) : root;
        if (!p || D.isLiving(p)) throw new Error(i18n('Cette personne est vivante ou absente : choisis un ancêtre.'));
        const rows = (by.get(p.id) || []).map(x => ({source: x.src || '', year: String(x.year), age: String(x.age), note: ''}));
        if (!rows.length) throw new Error(i18n('Aucun âge écrit pour {n} (recensements, « âgé de 40 ans » dans un acte).', {n: D.nameOf(p)}));
        return {...spec, rows, o: {...(spec.o || {}), who: D.nameOf(p), born: ok(p.by) ? String(p.by) : '', title: i18n('L’âge élastique de {n}', {n: D.nameOf(p)})}};
    }

    /* ═════════ 🎭 Les casquettes d'une personne ═════════ */
    const HATS = [['subject', 'Sujet de l’acte'], ['parent', 'Parent'], ['spouse', 'Conjoint'], ['witness', 'Témoin'], ['godparent', 'Parrain ou marraine'], ['declarant', 'Déclarant'], ['other', 'Autre rôle']];
    function hats(spec, W, fs) {
        const o = spec.o || {}, share = o.mode === 'share', top0 = clamp(Math.round(num(o.top)) || 12, 3, 40);
        let list = rowsOf(spec, 'rows', 4000).map((r, i) => ({i, who: str(r.who, 60), v: HATS.map(([k]) => Math.max(0, Math.min(1e6, ok(num(r[k])) ? num(r[k]) : 0)))})).filter(p => p.who).map(p => ({...p, tot: p.v.reduce((s, x) => s + x, 0), out: p.v[3] + p.v[4] + p.v[5] + p.v[6]})).filter(p => p.tot > 0);
        if (!list.length) return empty(W, fs, 'montrer les casquettes', 'ajoute des personnes et combien de fois chacune est sujet, parent, conjoint, témoin, parrain ou déclarant dans les actes.');
        list.sort((a, b) => (o.sort === 'witness' ? b.out - a.out : 0) || b.tot - a.tot || a.i - b.i); list = list.slice(0, top0);
        const cs = HATS.map((_, i) => pick(spec, i, '')), labW = clamp(Math.max(...list.map(p => textW(p.who, fs * .78))) + fs * .6, W * .22, W * .38), L = labW, Wp = W - L - fs * 2.6, bh = clamp(fs * 1.5, 12, 30), gap = bh * .35;
        const max = share ? 1 : Math.max(1, ...list.map(p => p.tot)); let svg = '';
        list.forEach((p, k) => { const y = k * (bh + gap) + fs * .3; let x = L;
            svg += T(L - fs * .4, y + bh / 2, cut(p.who, L - fs * .5, fs * .78), {anchor: 'end', size: fs * .78, weight: 700});
            p.v.forEach((v, j) => { if (!v) return; const w = (share ? v / p.tot : v / max) * Wp;
                svg += `<rect data-l18b-hat="${p.i}-${HATS[j][0]}" x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(.6, w))}" height="${r1(bh)}" fill="${cs[j]}" stroke="${INK}" stroke-width=".6">${tip(`${p.who} — ${i18n(HATS[j][1])} : ${fmt(v, 0)}`)}</rect>`;
                if (w > textW(String(v), fs * .66) + 4) svg += T(x + w / 2, y + bh / 2, fmt(v, 0), {size: fs * .66, weight: 700, fill: contrast(cs[j])}); x += w; });
            svg += T(x + fs * .3, y + bh / 2, share ? fmt(p.tot, 0) : fmt(p.tot, 0), {anchor: 'start', size: fs * .68, fill: MUTED}); });
        const H = list.length * (bh + gap) + fs * .3, star = [...list].sort((a, b) => b.out - a.out)[0];
        const main = star && star.out ? HATS.map((h, j) => [h, star.v[j]]).slice(3).sort((a, b) => b[1] - a[1])[0] : null;
        const phrase = main ? i18n('{n} apparaît {k} fois dans les actes des autres (surtout comme {r}) : un pilier de son entourage.', {n: star.who, k: star.out, r: i18n(main[0][1]).toLocaleLowerCase()}) : '';
        if (phrase) svg += lines(W / 2, H + fs * .9, wrap(phrase, W * .96, fs * .68, 2), fs * .68, {fill: MUTED, italic: true});
        return {h: H + (phrase ? fs * 2.4 : fs * .5), svg, legend: legendOf(HATS.map(([, l], j) => [i18n(l), cs[j]])), desc: i18n('Les casquettes : {n} personnes.', {n: list.length})};
    }
    const sampleHats = () => ({o: {title: i18n('Les rôles (exemple inventé)'), top: 8},
        rows: [['Antoine MAZAUD', 6, 9, 2, 41, 6, 12, 2], ['Jean LACOMBE', 5, 4, 1, 3, 8, 1, 0], ['Marie DURAND', 4, 7, 2, 0, 11, 0, 0], ['Pierre VALOMBRE', 5, 3, 1, 18, 2, 6, 1], ['Anne MAZAUD', 3, 5, 1, 0, 4, 0, 0], ['Louis DURAND', 6, 2, 2, 7, 1, 3, 0], ['Jeanne LACOMBE', 3, 0, 1, 0, 2, 0, 0], ['Jacques VALOMBRE', 4, 6, 1, 2, 0, 9, 1]]
            .map(([who, ...v]) => ({who, ...Object.fromEntries(HATS.map(([k], j) => [k, String(v[j])]))}))});
    async function hatsFrom(spec, key) {
        const D = await base(), r = await apiGet('l18broles'); let rows = r?.rows || [];
        if (key === 'tree') { const ids = new Set([...sosaOf(D, rootOf(D), 8).values()].map(p => p.id)); rows = rows.filter(x => ids.has(x.pid)); }
        rows = rows.filter(x => HATS.some(([k]) => x[k] > 0)).slice(0, 200);
        if (!rows.length) throw new Error(i18n('Aucun acte où ces personnes jouent un rôle (événements, témoins des actes).'));
        return {...spec, rows: rows.map(x => ({who: x.name, ...Object.fromEntries(HATS.map(([k]) => [k, String(x[k] || 0)]))})), o: {...(spec.o || {}), sort: 'witness', title: i18n(key === 'tree' ? 'Les casquettes de mes ancêtres' : 'Les casquettes des gens de ma base')}};
    }

    /* ═════════ 🔥 Où va mon temps de recherche ═════════ */
    function worktime(spec, W, fs) {
        const o = spec.o || {}, logX = o.logX !== false, byBranch = o.view === 'branch', ch = color(o.hotColor, '#d7301f'), cc = color(o.coolColor, '#2b8cbe');
        let pts = rowsOf(spec, 'rows', 6000).map((r, i) => ({i, who: str(r.who, 60), e: num(r.edits), s: num(r.score), b: str(r.branch, 60)})).filter(p => p.who && ok(p.e) && p.e >= 0 && p.e < 1e7 && ok(p.s)).map(p => ({...p, s: clamp(p.s, 0, 100), n: 1}));
        if (byBranch) { const m = new Map(); pts.forEach(p => { const k = p.b || i18n('Sans branche'); const g = m.get(k) || {who: k, e: 0, ss: [], n: 0, i: m.size}; g.e += p.e; g.ss.push(p.s); g.n++; m.set(k, g); }); pts = [...m.values()].map(g => ({...g, s: mean(g.ss)})); }
        if (!pts.length) return empty(W, fs, 'voir où va ton temps', 'ajoute des fiches : le nombre de modifications (ou de minutes), et leur complétude en % (ce qu’on en sait).');
        const L = fs * 3, Wp = W - L - fs * .8, H = clamp(W * .45, 160, 340), top = fs * 1.8, eMax = Math.max(1, ...pts.map(p => p.e)), med = Math.max(.5, median(pts.map(p => p.e).filter(v => v > 0)) || 1);
        const X = e => L + (logX ? Math.log10(1 + e) / Math.log10(1 + eMax) : e / eMax) * Wp, Y = s => top + H - s / 100 * H;
        let svg = `<rect x="${r1(X(med))}" y="${r1(Y(50))}" width="${r1(L + Wp - X(med))}" height="${r1(Y(0) - Y(50))}" fill="${ch}" fill-opacity=".1"/>`;
        svg += yGrid(0, 100, Y, L, L + Wp, fs, v => `${fmt(v, 0)} %`, 4);
        svg += `<line x1="${r1(X(med))}" y1="${r1(top)}" x2="${r1(X(med))}" y2="${r1(top + H)}" stroke="${INK}" stroke-dasharray="4 3" stroke-width=".8"/><line x1="${r1(L)}" y1="${r1(Y(50))}" x2="${r1(L + Wp)}" y2="${r1(Y(50))}" stroke="${INK}" stroke-dasharray="4 3" stroke-width=".8"/>`;
        const qf = fs * .64, ql = (x, y, s, a) => T(x, y, cut(i18n(s), Wp / 2 - 6, qf), {anchor: a, size: qf, fill: MUTED, italic: true});
        svg += ql(L + 4, top - qf * .8, 'peu de travail, bien connu', 'start') + ql(L + Wp - 4, top - qf * .8, 'beaucoup de travail, bien connu', 'end');
        const heat = p => clamp((X(p.e) - L) / Wp * .6 + (1 - p.s / 100) * .6 - .2, 0, 1), nMax = Math.max(1, ...pts.map(p => p.n));
        const sorted = [...pts].sort((a, b) => heat(a) - heat(b));
        sorted.forEach(p => { const rad = byBranch ? clamp(fs * .4 + Math.sqrt(p.n / nMax) * fs * 1.4, 4, 28) : clamp(fs * .3, 2.5, 5);
            svg += `<circle data-l18b-work="${p.i}" cx="${r1(X(p.e))}" cy="${r1(Y(p.s))}" r="${r1(rad)}" fill="${mix(cc, ch, heat(p))}" fill-opacity=".85" stroke="${INK}" stroke-width=".5">${tip(`${p.who} — ${fmt(p.e, 0)} · ${fmt(p.s, 0)} %${byBranch ? ` (${p.n})` : ''}`)}</circle>`; });
        // les noms des plus « brûlants » (beaucoup de travail, peu de résultats)
        const hot = sorted.filter(p => p.e >= med && p.s < 50).slice(-(byBranch ? 8 : 5)); let lastY = -Infinity;
        hot.sort((a, b) => Y(a.s) - Y(b.s)).forEach(p => { const yy = Math.max(Y(p.s), lastY + fs * .8); lastY = yy; svg += T(X(p.e) - fs * .5, yy - fs * .55, cut(p.who, Wp * .45, fs * .64), {anchor: 'end', size: fs * .64, weight: 700}); });
        const ya = top + H + fs * .5, xt = logX ? [0, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 5000, 10000].filter(v => v <= eMax * 1.01) : ticks(0, eMax, 5).ticks.filter(v => v <= eMax + 1e-9);
        xt.forEach(v => { svg += T(X(v), ya + fs * .5, fmt(v, 0), {size: fs * .66, fill: MUTED}); });
        svg += T(L + Wp / 2, ya + fs * 1.5, i18n(o.measure === 'minutes' ? 'temps chronométré (minutes)' : 'modifications enregistrées (journal des modifications)'), {size: fs * .68, fill: MUTED});
        svg += T(0, fs * .3, i18n('complétude'), {anchor: 'start', size: fs * .62, fill: MUTED});
        svg += lines(W / 2, ya + fs * 2.9, wrap(i18n('Complétude : naissance (date, lieu), décès (date, lieu), les deux parents, au moins une source. La zone rouge : on s’acharne sans encore trouver.'), W * .96, fs * .62, 2), fs * .62, {fill: MUTED, italic: true});
        return {h: ya + fs * 4, svg, legend: legendOf([[i18n('Peu de travail ou bien connu'), cc], [i18n('Beaucoup de travail, peu de résultats'), ch]]), desc: i18n('Temps de recherche : {n} points.', {n: pts.length})};
    }
    const sampleWork = () => ({o: {title: i18n('Mon temps (exemple inventé)')},
        rows: [['Jean MAZAUD', 42, 100, 'MAZAUD'], ['Antoine MAZAUD', 88, 33, 'MAZAUD'], ['Pierre MAZAUD', 12, 83, 'MAZAUD'], ['Marie LACOMBE', 25, 67, 'LACOMBE'], ['Jacques LACOMBE', 130, 17, 'LACOMBE'], ['Anne LACOMBE', 3, 50, 'LACOMBE'],
            ['Louis DURAND', 8, 83, 'DURAND'], ['Jeanne DURAND', 1, 17, 'DURAND'], ['Paul DURAND', 61, 50, 'DURAND'], ['Louise VALOMBRE', 5, 33, 'VALOMBRE'], ['Jean VALOMBRE', 74, 0, 'VALOMBRE'], ['Catherine VALOMBRE', 0, 33, 'VALOMBRE'], ['Marie MAZAUD', 19, 100, 'MAZAUD']]
            .map(([who, edits, score, branch]) => ({who, edits: String(edits), score: String(score), branch, last: ''}))});
    async function workFrom(spec, key) {
        const D = await base(), r = await apiGet('l18bwork'); let rows = r?.rows || [];
        if (key === 'clock') {
            const C0 = ext.researchClock; const sc = C0?.scopes ? C0.scopes(3650) : []; const by = new Map(); rows.forEach(x => { const s = String(x.name || '').split(' ').filter(w => w === w.toUpperCase() && /\p{L}/u.test(w)).join(' '); if (!by.has(s)) by.set(s, []); by.get(s).push(x.score); });
            const out = sc.map(([s, sec]) => { const m = String(s).match(/(?:Branche|branche)\s+(.+)/), sur = m ? m[1].trim().toUpperCase() : ''; return {who: s, edits: String(Math.round(sec / 60)), score: by.has(sur) ? String(Math.round(mean(by.get(sur)))) : '', branch: sur, last: ''}; }).filter(x => x.score !== '' && Number(x.edits) > 0);
            if (!out.length) throw new Error(i18n('Aucun temps chronométré sur une branche : ⏱ Temps de recherche, sujet « Branche MAZAUD » par exemple.'));
            return {...spec, rows: out, o: {...(spec.o || {}), measure: 'minutes', view: '', title: i18n('Où va mon temps de recherche (chronomètre)')}};
        }
        let branch = () => '';
        if (key === 'tree') { const root = rootOf(D), S = sosaOf(D, root, 12), side = new Map(); S.forEach((p, s) => { if (s < 4) return; let q = s; while (q >= 8) q >>= 1; side.set(p.id, q); });
            const g4 = [4, 5, 6, 7].map(s => S.get(s)), nm = q => { const p = g4[q - 4]; return p ? String(p.l || '').toUpperCase() || D.nameOf(p) : i18n('Inconnu'); };
            rows = rows.filter(x => side.has(x.pid)); branch = x => nm(side.get(x.pid)); }
        rows = rows.slice(0, key === 'tree' ? 2000 : 300);
        if (!rows.length) throw new Error(i18n('Aucune modification enregistrée sur ces fiches (journal des modifications).'));
        return {...spec, rows: rows.map(x => ({who: x.name, edits: String(x.edits), score: String(x.score), branch: branch(x), last: x.last || ''})), o: {...(spec.o || {}), measure: '', title: i18n(key === 'tree' ? 'Où va mon temps de recherche (mes ancêtres)' : 'Où va mon temps de recherche')}};
    }

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page ═════════ */
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout], [data-l18b-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.l18bLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : R.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }

    /* ═════════ Le catalogue ═════════ */
    const NEW = {
        givencount: {icon: '🔤', label: 'Combien de prénoms ? (et la place du prénom d’usage)', group: 'Généalogie', render: givencount, sample: sampleGiven,
            help: 'Le nombre de prénoms de baptême au fil des décennies (Jean, puis Jean Marie, puis Jean Marie Joseph…), avec la moyenne au-dessus de chaque colonne ; dessous, la place du prénom de tous les jours : le premier, au milieu ou le dernier. Un piège de recherche : on cherche souvent sous le mauvais prénom.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('name', 'Qui'), C('year', 'Naissance (année)'), C('names', 'Tous les prénoms'), C('usage', 'Prénom d’usage')]}],
            options: [C('step', 'Regrouper', 'select', {choices: [['10', 'Par décennie'], ['25', 'Par quart de siècle'], ['50', 'Par demi-siècle']], def: '25'}), C('show', 'Montrer', 'select', {choices: [['', 'Le nombre et le prénom d’usage'], ['count', 'Seulement le nombre'], ['usage', 'Seulement le prénom d’usage']]}),
                C('hyphen', 'Compter « Jean-Marie » comme deux prénoms', 'check'), PALETTE_OPT]},
        actlang: {icon: '🗣', label: 'Langues des actes au fil du temps', group: 'Ma recherche', render: actlang, sample: sampleLang,
            help: 'La langue dans laquelle les actes sont écrits, en courants empilés période par période : le latin des curés, le français après 1539, l’occitan, l’allemand… Chaque courant est aussi large que le nombre d’actes (ou leur part).',
            grids: [{key: 'rows', label: 'Les actes', cols: [C('year', 'Année'), C('lang', 'Langue'), C('n', 'Nombre d’actes', 'number')]}],
            options: [C('step', 'Regrouper', 'select', {choices: [['1', 'Par année'], ['10', 'Par décennie'], ['25', 'Par quart de siècle'], ['50', 'Par demi-siècle']], def: '25'}), C('mode', 'Valeurs', 'select', {choices: [['', 'Nombre d’actes'], ['share', 'Parts (100 %)']]}),
                C('shape', 'Forme', 'select', {choices: [['', 'Courants centrés'], ['stack', 'Empilés depuis le bas']]}), C('labels', 'Noms posés sur les courants', 'check', {def: true}), PALETTE_OPT]},
        galton: {icon: '🎯', label: 'Planche de Galton des âges au décès', group: 'Chiffres', render: galton, sample: sampleGalton,
            help: 'Une bille par ancêtre tombe de clou en clou et s’empile dans la case de son âge au décès : la forme de la pile montre la mortalité de la famille (les enfants morts jeunes à gauche, les vieillards à droite). La chute est animée dans l’éditeur (un clic sur une bille la rejoue) ; l’image exportée montre la planche finie.',
            grids: [{key: 'rows', label: 'Les ancêtres', cols: [C('name', 'Nom'), C('born', 'Naissance (année)'), C('died', 'Décès (année)'), C('age', 'Ou âge au décès', 'number')]}],
            options: [C('bin', 'Cases de', 'select', {choices: [['5', '5 ans'], ['10', '10 ans'], ['20', '20 ans']], def: '10'}), C('anim', 'Animer la chute des billes', 'check', {def: true}),
                C('colorBy', 'Couleur des billes', 'select', {choices: [['', 'Une seule'], ['century', 'Selon le siècle de naissance']]}), C('ballColor', 'Couleur unie des billes', 'color', {def: '#3a6ea5'}), PALETTE_OPT]},
        benford: {icon: '🔢', label: 'Loi de Benford des montants', group: 'Ma recherche', render: benford, sample: sampleBenford,
            help: 'Dans des montants très variés (dots, prix, inventaires, surfaces), le premier chiffre est plus souvent 1 que 9 : c’est la loi de Benford. Le dessin compare tes montants à la loi ; un gros écart peut signaler des saisies douteuses ou des sommes recopiées (à vérifier, ce n’est pas une preuve).',
            grids: [{key: 'rows', label: 'Les montants', cols: [C('label', 'Quoi'), C('amount', 'Montant (1 200 livres…)'), C('kind', 'Sorte (argent, surface, mesure)'), C('year', 'Année')]}],
            options: [C('only', 'Prendre', 'select', {choices: [['', 'Tous les montants'], ['argent', 'Seulement l’argent'], ['surface', 'Seulement les surfaces'], ['mesure', 'Seulement les autres mesures']]}),
                C('barColor', 'Couleur des barres', 'color', {def: '#4e79a7'}), C('lawColor', 'Couleur de la loi', 'color', {def: '#e15759'})]},
        odometer: {icon: '🛞', label: 'Compteur kilométrique des vies', group: 'Lieux', render: odometer, sample: sampleOdo,
            help: 'Les kilomètres cumulés d’un lieu de vie à l’autre, une courbe en escalier par personne selon son âge (ou l’année) : chaque marche est un déménagement. Les distances sont à vol d’oiseau.',
            grids: [{key: 'lives', label: 'Les vies', cols: [C('who', 'Nom'), C('born', 'Naissance (année)', 'number')]}, {key: 'rows', label: 'Les lieux de vie', cols: [C('who', 'Qui'), C('year', 'Année'), C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]}],
            options: [C('xAxis', 'En bas', 'select', {choices: [['', 'L’âge'], ['year', 'L’année']]}), C('places', 'Écrire les lieux', 'check'), PALETTE_OPT]},
        ruralflow: {icon: '🏘', label: 'L’exode rural en flux', group: 'Lieux', render: ruralflow, sample: sampleRural,
            help: 'Génération après génération, la taille du lieu de naissance : hameau ou village, bourg, ville, grande ville (selon le nombre d’habitants). Un flux relie chaque ancêtre à son enfant : on voit la famille quitter la campagne.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('sosa', 'N° Sosa', 'number'), C('gen', 'Ou génération', 'number'), C('name', 'Nom'), C('place', 'Lieu de naissance'), C('pop', 'Habitants', 'number'), C('popYear', 'Habitants en (année)'), C('year', 'Naissance (année)')]}],
            options: [C('t1', 'Village : moins de (habitants)', 'number', {def: 500}), C('t2', 'Bourg : moins de (habitants)', 'number', {def: 2000}), C('t3', 'Ville : moins de (habitants)', 'number', {def: 20000}), PALETTE_OPT]},
        cousinnear: {icon: '💞', label: 'Plus c’est près, plus c’est cousin ?', group: 'Couples et familles', render: cousinnear, sample: sampleCousin,
            help: 'Un point par couple : la distance entre les lieux de naissance des époux (à vol d’oiseau) et leur consanguinité F (méthode de Wright). Dessous, pour chaque distance, la part des couples qui avaient un ancêtre commun : se marie-t-on entre cousins quand on vit au même village ?',
            grids: [{key: 'rows', label: 'Les couples', cols: [C('couple', 'Couple'), C('km', 'Distance', 'number', {unit: 'km'}), C('F', 'Consanguinité F', 'number', {unit: '%'}), C('year', 'Mariage (année)')]}],
            options: [C('logX', 'Échelle logarithmique des distances', 'check', {def: true}), C('showZero', 'Montrer les couples sans ancêtre commun', 'check', {def: true}), C('color', 'Couleur des couples apparentés', 'color', {def: '#c2185b'}), C('zeroColor', 'Couleur des autres couples', 'color', {def: '#9aa4b1'})]},
        elasticage: {icon: '🧓', label: 'Âge élastique (l’âge écrit dans chaque source)', group: 'Ma recherche', render: elasticage, sample: sampleElastic,
            help: 'Pour une personne, l’année de naissance que suggère chaque âge écrit (recensements, mariage, décès), en points autour de la vraie date : on voit les âges arrondis, l’âge qui « rajeunit » au fil des recensements, et les sources à ne pas croire sur parole.',
            grids: [{key: 'rows', label: 'Les âges écrits', cols: [C('source', 'Source'), C('year', 'Année de l’acte'), C('age', 'Âge écrit', 'number'), C('note', 'Note')]}],
            options: [C('who', 'Qui'), C('born', 'Vraie naissance (année)', 'number'), C('okColor', 'Couleur : à un an près', 'color', {def: '#2e7d4f'}), C('warnColor', 'Couleur : 2 à 4 ans', 'color', {def: '#e0a100'}), C('badColor', 'Couleur : 5 ans ou plus', 'color', {def: '#c0392b'})]},
        hats: {icon: '🎭', label: 'Les casquettes d’une personne (sujet, parent, témoin, parrain…)', group: 'Généalogie', render: hats, sample: sampleHats,
            help: 'Une barre par personne : combien de fois elle apparaît dans les actes comme sujet, parent, conjoint, témoin, parrain ou marraine, déclarant. Un notable se repère à ses dizaines de témoignages ; le rôle vient de la note du témoin, comme dans le réseau des témoins.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('who', 'Qui'), ...HATS.map(([k, l]) => C(k, l, 'number'))]}],
            options: [C('mode', 'Valeurs', 'select', {choices: [['', 'Nombres'], ['share', 'Parts (100 %)']]}), C('sort', 'Ordre', 'select', {choices: [['', 'Par total'], ['witness', 'Par présence dans les actes des autres']]}), C('top', 'Personnes au plus', 'range', {min: 3, max: 40, def: 12}), PALETTE_OPT]},
        worktime: {icon: '🔥', label: 'Où va mon temps de recherche', group: 'Ma recherche', render: worktime, sample: sampleWork,
            help: 'Chaque fiche (ou chaque branche) placée selon le travail qu’elle t’a demandé (modifications du journal, ou temps chronométré) et ce qu’on en sait (complétude) : en bas à droite, la zone rouge des ancêtres sur lesquels on s’acharne sans progrès.',
            grids: [{key: 'rows', label: 'Les fiches', cols: [C('who', 'Qui'), C('edits', 'Modifications (ou minutes)', 'number'), C('score', 'Complétude', 'number', {unit: '%'}), C('branch', 'Branche'), C('last', 'Dernière modification')]}],
            options: [C('view', 'Montrer', 'select', {choices: [['', 'Une bulle par fiche'], ['branch', 'Une bulle par branche']]}), C('measure', 'Le travail compté en', 'select', {choices: [['', 'Modifications'], ['minutes', 'Minutes chronométrées']]}), C('logX', 'Échelle logarithmique', 'check', {def: true}),
                C('hotColor', 'Couleur : beaucoup de travail', 'color', {def: '#d7301f'}), C('coolColor', 'Couleur : peu de travail', 'color', {def: '#2b8cbe'})]},
    };
    const APPS = {
        givencount: [['tree', '🌳 Mes ancêtres', givenFrom], ['all', '🔤 Toutes les personnes de ma base', givenFrom]],
        actlang: [['acts', '🗣 Les langues notées sur mes actes', langFrom]],
        galton: [['tree', '🌳 Mes ancêtres', galtonFrom], ['all', '⚰ Toutes les personnes décédées de ma base', galtonFrom]],
        benford: [['acts', '🔢 Les montants écrits dans mes actes', benfordFrom]],
        odometer: [['me', '🌳 La personne de départ et ses parents', odoFrom], ['line', '🌳 De père en père', odoFrom], ['grand', '🌳 Mes grands-parents', odoFrom]],
        ruralflow: [['tree', '🌳 Mes ancêtres (6 générations)', ruralFrom]],
        cousinnear: [['all', '💞 Les couples de ma base', cousinFrom]],
        elasticage: [['most', '🧓 L’ancêtre qui a le plus d’âges écrits', elasticFrom], ['root', '🌳 La personne de départ', elasticFrom], ['fa', '🌳 Son père', elasticFrom], ['mo', '🌳 Sa mère', elasticFrom]],
        hats: [['all', '🎭 Les gens de ma base', hatsFrom], ['tree', '🌳 Mes ancêtres', hatsFrom]],
        worktime: [['tree', '🌳 Mes ancêtres, par branche', workFrom], ['all', '🔥 Toutes mes fiches', workFrom], ['clock', '⏱ Le temps chronométré par branche', workFrom]],
    };
    // ＋ plusieurs données : pourquoi ces types gardent une seule donnée (les autres sont déjà rangés par leur groupe)
    const MULTI_WHY = {
        galton: 'Une seule pile de billes : les âges au décès d’un seul groupe. Pour comparer, colorer les billes selon le siècle de naissance, ou faire deux planches.',
        odometer: 'Des lieux de vie et leurs distances, une courbe par personne : pas une série de chiffres à laquelle ajouter une donnée.',
        ruralflow: 'Une seule lignée suivie de génération en génération : la taille du lieu de naissance de chacun, pas une série de chiffres.',
        cousinnear: 'Deux mesures fixes par couple (la distance et la consanguinité) : une troisième donnée n’aurait pas d’axe où se placer.',
    };
    Object.entries(NEW).forEach(([k, kind]) => {
        if (MULTI_WHY[k]) Object.assign(kind, {multi: false, multiWhy: MULTI_WHY[k]});
        Object.assign(kind, {vector: true, noCrit: true, app: appOf(k, APPS[k] || []), afterDraw: (prev, api) => { if (k === 'galton') { try { galtonAfter(prev, api); } catch (_) {} } try { layoutButton(prev, api); } catch (_) {} }});
        if (!K[k]) K[k] = kind;
    });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /combien de prenoms|nombre de prenoms|prenoms? multiples|plusieurs prenoms|prenoms? d.usage (au fil|par)/, kind: 'givencount', first: true, reason: 'Combien de prénoms : le nombre de prénoms et le prénom d’usage.'},
        {rx: /langues? (des|de mes) actes|latin (et|ou) (le )?francais|langue de l.ecrit/, kind: 'actlang', first: true, reason: 'Les langues des actes au fil du temps.'},
        {rx: /galton|planche a (clous|billes)|billes? qui tombent/, kind: 'galton', first: true, reason: 'Une planche de Galton des âges au décès.'},
        {rx: /benford|premier chiffre|montants? (douteux|suspects?)/, kind: 'benford', first: true, reason: 'La loi de Benford des montants.'},
        {rx: /compteur kilometrique|kilometres? (parcourus|cumules|d.une vie)|combien de km/, kind: 'odometer', first: true, reason: 'Le compteur kilométrique des vies.'},
        {rx: /exode rural|du village a la ville|de la campagne a la ville|quitter la campagne/, kind: 'ruralflow', first: true, reason: 'L’exode rural en flux.'},
        {rx: /plus c.est pres|cousin.{0,20}distance|distance.{0,20}(cousin|consanguin)|mariages? entre cousins/, kind: 'cousinnear', first: true, reason: 'La distance entre époux face à leur consanguinité.'},
        {rx: /age elastique|ages? (qui )?(change|varie)|ages? (des|aux) recensements? (d.une|pour une) personne/, kind: 'elasticage', first: true, reason: 'L’âge élastique : l’âge écrit dans chaque source.'},
        {rx: /casquettes?|roles? (dans|des) (les )?actes|combien de fois temoin|parrain.{0,10}temoin/, kind: 'hats', first: true, reason: 'Les casquettes : sujet, parent, témoin, parrain…'},
        {rx: /temps de recherche|ou va mon temps|je m.acharne|sans progres/, kind: 'worktime', first: true, reason: 'Où va ton temps de recherche.'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
    ext.diagramLot18b = {KINDS: Object.keys(NEW), givenNames, usagePlace, ballPath, amountOf, firstDigit, benfordStats, BENFORD, odoSteps, sosaGen};
})();
