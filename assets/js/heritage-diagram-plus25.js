/* LCNDA — ＋ Diagrammes « plus 25 » (mêmes outils que le lot 17 : ext.diagramLot17.H) :
 *  Généalogie : ⏱ p25delays (délais des actes, par siècle : boîtes ou points), 🔁 p25renamed (prénoms redonnés après la mort d'un aîné),
 *   🕊 p25godside (de quel côté viennent les parrains, selon le rang de naissance), 🕯 p25mothers (mères décédées peu après une naissance),
 *   🏷 p25dit (noms « dit » et surnoms, et leur transmission), ✍ p25sigs (signatures alignées par génération), 🏡 p25owners (chaîne de
 *   propriété d'un bien), ✅ p25quality (qualité des fiches : personne × champ), 📚 p25srctree (arbre des sources : original → copie →
 *   dérivé), ⚖ p25bayes (poids des indices : une chaîne bayésienne), 👥 p25cites (qui est cité avec qui), 📷 p25photos (qui pose avec qui),
 *   ✉ p25letters (correspondances en arcs), 🧬 p25dnatest (qui faire tester en ADN : des places dans l'arbre, jamais un vivant nommé),
 *   🔤 p25suffix (terminaisons des noms de lieux, sur la carte).
 *  Cartes : 📐 p25samescale (deux lieux à la même échelle, à glisser), 🛣 p25strip (carte-ruban d'un trajet, façon Ogilby).
 *  Temps : 🗂 p25synchro (tableau synchronoptique), ➰ p25connected (dispersion connectée).
 *  Réseaux et formes : ⭕ p25circos, 🔳 p25adjmatrix (réseau en matrice, à réordonner), 🧱 p25bricks (mur de briques des ancêtres),
 *   👾 p25pixel (arbre en pixels).
 *  Présenter : 🎬 p25story (récit animé : des diagrammes enregistrés pas à pas ; ▶ Lecture en fait une vidéo WebM), ↔ p25slider (deux
 *   diagrammes à curseur).
 * Déjà là et pas refaits : « Réseau de relations » (network), « Prénoms transmis » (godnames), « Savoir signer » (viesigner), « Types de
 * sources » (n2srcgen), « Schéma de preuve » (proofmap), les sortes ADN, « Avant / après » (beforeafter), « Frise à deux étages » (twotier).
 * « Partir des données » : la base (anim_people, sans fiche confidentielle, jamais un vivant) ; ce qu'elle ne donne pas : api diagram_lot17
 * &what=p25… (lib/diagram_plus25.php : rien de relié à un vivant ou à une fiche confidentielle). Rien ne part sur Internet. Mode consultation
 * et invités du wifi : on regarde seulement (rien d'enregistré, aucune fiche ouverte). Les derniers choix d'allure : « genealogie-diagram-plus25 ».
 * Essai : tests/test-diagrammes-plus25.js. API : LCNDA_EXT.diagramPlus25.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS;
    const {i18n, esc, num, color, clamp, r1, r2, fmt, fmtV, textW, cut, T, tip, rowsOf, str, C, empty, mix, pick, hashN, INK, MUTED, LINE, ticks, wrap, lines, base, rootOf, sosaOf, appOf, PALETTE_OPT, fold, uid} = L17.H;
    const A = () => window.LCNDA_APP, GC = () => ext.diagramCartes;
    const LS_KEY = 'genealogie-diagram-plus25', RAD = Math.PI / 180, ok = Number.isFinite, KM_DEG = 111.195;
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const pt = (x, y) => `${r1(x)} ${r1(y)}`;
    const yw = v => fmt(Math.round(v), 0).replace(/\s/g, '');
    const sentence = (W, y, s, fs, n = 3) => lines(W / 2, y, wrap(s, W * .95, fs * .74, n), fs * .74, {fill: MUTED});
    const halo = ' paint-order="stroke" stroke="#ffffff" stroke-width="2.5"';
    const yes = v => /^(1|oui|o|x|yes|y|true|vrai|✓)$/i.test(String(v ?? '').trim());
    const pctW = v => fmt(v * 100, v * 100 < 10 ? 1 : 0) + ' %';

    /* ═════════ 💾 les derniers choix d'allure ═════════ */
    const saved = k => { try { const v = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); return v && typeof v[k] === 'object' && !Array.isArray(v[k]) ? v[k] : {}; } catch (_) { return {}; } };
    const withSaved = (k, s) => ({...s, o: {...(s.o || {}), ...saved(k)}});
    const STYLE_T = new Set(['color', 'select', 'check', 'range']);
    function keep(k, api) {
        if (kiosk()) return;
        try { const o = api.spec().o || {}, out = {}; (K[k]?.options || []).forEach(x => { if (STYLE_T.has(x.type) && !x.noKeep && o[x.k] !== undefined && o[x.k] !== '') out[x.k] = o[x.k]; });
            const all = JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; all[k] = out; localStorage.setItem(LS_KEY, JSON.stringify(all)); } catch (_) {}
    }

    /* ═════════ la base (jamais un vivant, jamais une fiche confidentielle) ═════════ */
    async function fam() { const D = await base(), P = D.people.filter(p => !D.isLiving(p)), ok1 = new Set(P.map(p => p.id)); return {D, P, ok1}; }
    const nothing = msg => new Error(i18n(msg || 'Rien à compter dans ta base.'));
    async function srv(what, extra = {}) { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return (await A().api('diagram_lot17', {what, share: '1', ...extra})) || {}; }
    const surnameOf = p => String(p?.l || '').toUpperCase().trim();
    const nm = (D, p) => (p && !D.isLiving(p) ? D.nameOf(p) : '');
    function openRef(ref) {
        const m = /^person:(\d+)$/.exec(ref || ''); if (!m || kiosk()) return;
        document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); A()?.openPersonById?.(+m[1]);
    }

    /* ═════════ les dates au jour près ═════════ */
    const MONTHS = {janvier: 1, fevrier: 2, mars: 3, avril: 4, mai: 5, juin: 6, juillet: 7, aout: 8, septembre: 9, octobre: 10, novembre: 11, decembre: 12, jan: 1, feb: 2, fev: 2, mar: 3, apr: 4, avr: 4, may: 5, jun: 6, jui: 7, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12};
    const leap = y => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
    const mLen = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    const jdn = (y, m, d) => { const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3; return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045; };
    /** « 1790-05-03 », « 03/05/1790 », « 3 mai 1790 », « 1er mai 1790 », « 3 MAY 1790 » → {y, m, d, j (jour julien)} ; null sinon */
    function dayOf(v) {
        const s = fold(v); let y, m, d, x;
        if ((x = /^(\d{3,4})-(\d{1,2})-(\d{1,2})/.exec(s))) [y, m, d] = [+x[1], +x[2], +x[3]];
        else if ((x = /(\d{1,2})[/.](\d{1,2})[/.](\d{3,4})/.exec(s))) [y, m, d] = [+x[3], +x[2], +x[1]];
        else if ((x = /(\d{1,2})(?:er)?\s+([a-z]+)\.?\s+(\d{3,4})/.exec(s))) { m = MONTHS[x[2]] || MONTHS[x[2].slice(0, 3)]; [y, d] = [+x[3], +x[1]]; }
        if (!y || !m || !d || m < 1 || m > 12 || d < 1 || d > mLen(y, m)) return null;
        return {y, m, d, j: jdn(y, m, d)};
    }
    const daysBetween = (a, b) => { const x = dayOf(a), y = dayOf(b); return x && y ? y.j - x.j : NaN; };
    const ROMAN = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
    const roman = n => { let s = ''; ROMAN.forEach(([v, r]) => { while (n >= v) { s += r; n -= v; } }); return s; };
    const centName = c => i18n('{r}e siècle', {r: roman(c)});
    const quant = (s, p) => { if (!s.length) return NaN; const i = (s.length - 1) * p, a = Math.floor(i), b = Math.ceil(i); return s[a] + (s[b] - s[a]) * (i - a); };
    const yearIn = v => { const n = num(v); if (ok(n)) return n; const x = dayOf(v); if (x) return x.y + (jdn(x.y, x.m, x.d) - jdn(x.y, 1, 1)) / 365.25; const m = /(\d{3,4})/.exec(String(v ?? '')); return m ? +m[1] : NaN; };

    /* ═════════ un petit axe horizontal ═════════ */
    function axisX(lo, hi, x0, x1, y, fs, fmtX = v => fmtV(v), n = 6) {
        const X = v => x0 + (v - lo) / ((hi - lo) || 1) * (x1 - x0); let s = `<line x1="${r1(x0)}" x2="${r1(x1)}" y1="${r1(y)}" y2="${r1(y)}" stroke="${INK}"/>`;
        ticks(lo, hi, n).ticks.filter(v => v >= lo - 1e-9 && v <= hi + 1e-9).forEach(v => { s += `<line x1="${r1(X(v))}" x2="${r1(X(v))}" y1="${r1(y)}" y2="${r1(y + 4)}" stroke="${INK}"/>` + T(X(v), y + fs * .9, fmtX(v), {size: fs * .7, fill: MUTED}); });
        return {svg: s, X};
    }
    const framed = (x, y, w, h, fill, extra = '') => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" fill="${fill}" stroke="${INK}" stroke-width="1"${extra}/>`;

    /* ═════════ ⏱ Délais des actes ═════════ */
    const DK = {b: 'Naissance → baptême', d: 'Décès → inhumation', m: 'Contrat → mariage'};
    function delaysOf(spec) {
        const out = []; let bad = 0;
        rowsOf(spec).forEach(r => { const k = DK[r.kind] ? r.kind : 'b', a = dayOf(r.from), n = daysBetween(r.from, r.to); if (!a || !ok(n)) return; if (n < 0) { bad++; return; } out.push({k, n, c: Math.floor((a.y - 1) / 100) + 1, label: str(r.label, 80)}); });
        return {list: out, bad};
    }
    function delays(spec, W, fs) {
        const o = spec.o || {}, {list, bad} = delaysOf(spec);
        if (!list.length) return empty(W, fs, 'Ajoute des actes : la sorte, la première date et la seconde (au jour près).');
        const kinds = Object.keys(DK).filter(k => list.some(x => x.k === k)), cents = [...new Set(list.map(x => x.c))].sort((a, b) => a - b);
        const all = list.map(x => x.n).sort((a, b) => a - b), cap = num(o.max) > 0 ? num(o.max) : Math.max(3, Math.ceil(quant(all, .95) * 1.15)), style = o.style || '';
        const lw = Math.min(W * .26, fs * 7.5), x0 = lw, x1 = W - fs, rowH = fs * 2.3, cB = color(o.boxColor, '#9ecae1'), cP = color(o.pointColor, '#1f4e79'), cM = color(o.medColor, '#b03a2e');
        let y = fs * .4, svg = '';
        kinds.forEach(k => {
            svg += T(0, y + fs * .5, i18n(DK[k]), {anchor: 'start', size: fs * .9, weight: 800}); y += fs * 1.3;
            const ax = axisX(0, cap, x0, x1, y + cents.length * rowH + 2, fs, v => i18n('{n} j', {n: fmt(v, 0)})), X = v => ax.X(Math.min(v, cap));
            cents.forEach((c, ci) => {
                const vals = list.filter(x => x.k === k && x.c === c).map(x => x.n).sort((a, b) => a - b), cy = y + ci * rowH + rowH / 2; if (!vals.length) { svg += T(x0 - 6, cy, centName(c), {anchor: 'end', size: fs * .72, fill: MUTED}); return; }
                const q1 = quant(vals, .25), md = quant(vals, .5), q3 = quant(vals, .75), over = vals.filter(v => v > cap).length;
                let g = `<g data-p25-delay="${k}|${c}" data-n="${vals.length}" data-median="${r2(md)}">${tip(i18n('{k}, {c} : {n} actes, médiane {m} j (de {a} à {b} j)', {k: i18n(DK[k]), c: centName(c), n: String(vals.length), m: fmt(md, 1), a: fmt(vals[0], 0), b: fmt(vals.at(-1), 0)}))}`;
                g += `<line x1="${r1(x0)}" x2="${r1(x1)}" y1="${r1(cy)}" y2="${r1(cy)}" stroke="${LINE}" stroke-dasharray="2 3"/>`;
                if (style !== 'strip') g += `<line x1="${r1(X(vals[0]))}" x2="${r1(X(vals.at(-1)))}" y1="${r1(cy)}" y2="${r1(cy)}" stroke="${INK}"/>` + framed(X(q1), cy - rowH * .28, X(q3) - X(q1), rowH * .56, cB) + `<line x1="${r1(X(md))}" x2="${r1(X(md))}" y1="${r1(cy - rowH * .3)}" y2="${r1(cy + rowH * .3)}" stroke="${cM}" stroke-width="2.5"/>`;
                if (style !== 'box') vals.slice(0, 600).forEach((v, i) => { g += `<circle cx="${r1(X(v))}" cy="${r1(cy + ((hashN(k + c + i) % 100) / 100 - .5) * rowH * .5)}" r="${style === 'strip' ? 2.6 : 1.8}" fill="${cP}" fill-opacity=".55"/>`; });
                g += T(x0 - 6, cy - fs * .3, centName(c), {anchor: 'end', size: fs * .72, weight: 700}) + T(x0 - 6, cy + fs * .45, i18n('{n} · méd. {m} j', {n: String(vals.length), m: fmt(md, 0)}), {anchor: 'end', size: fs * .6, fill: MUTED});
                if (over) g += T(x1, cy - rowH * .38, i18n('+{n} au-delà', {n: String(over)}), {anchor: 'end', size: fs * .58, fill: MUTED});
                svg += g + '</g>';
            });
            svg += ax.svg; y += cents.length * rowH + fs * 2;
        });
        const sum = i18n('{n} délais comptés au jour près, siècle par siècle (la boîte : la moitié des actes ; le trait : la médiane).', {n: String(list.length)}) + (bad ? ' ' + i18n('{n} dates à vérifier (la seconde avant la première).', {n: String(bad)}) : '');
        svg += sentence(W, y + fs * .3, sum, fs, 2);
        return {h: y + fs * 1.8, svg, legend: [{label: i18n('La moitié des actes (quartiles)'), color: cB}, {label: i18n('Médiane'), color: cM}, {label: i18n('Un acte'), color: cP}], desc: sum};
    }
    const sampleDelays = () => { const rows = [], add = (kind, y, m, d, n, label) => { const a = new Date(Date.UTC(y, m - 1, d)), b = new Date(a.getTime() + n * 864e5), iso = x => x.toISOString().slice(0, 10); rows.push({kind, from: iso(a), to: iso(b), label}); };
        [[1702, [0, 0, 1, 1, 0, 2, 1, 0]], [1760, [0, 1, 1, 2, 1, 0, 3, 1]], [1815, [1, 2, 3, 2, 4, 6, 3, 2]], [1870, [2, 3, 5, 8, 4, 6, 10, 3]]].forEach(([y, L], i) => L.forEach((n, j) => add('b', y + j * 3, 1 + (j % 12), 3 + j, n, ['Jean MAZAUD', 'Marie LACOMBE', 'Pierre DURAND', 'Anne VALOMBRE'][j % 4])));
        [[1712, [1, 1, 2, 1, 1]], [1771, [1, 2, 1, 1, 2]], [1830, [1, 2, 2, 3, 2]], [1880, [2, 2, 3, 3, 2]]].forEach(([y, L]) => L.forEach((n, j) => add('d', y + j * 4, 2 + j, 10 + j, n, ['Antoine MAZAUD', 'Jeanne DURAND', 'Louis LACOMBE'][j % 3])));
        [[1735, [12, 5, 20, 9]], [1790, [8, 30, 15, 4]], [1840, [21, 10, 45, 7]], [1885, [15, 60, 25, 30]]].forEach(([y, L]) => L.forEach((n, j) => add('m', y + j * 5, 1 + j * 2, 5 + j, n, ['MAZAUD × LACOMBE', 'DURAND × VALOMBRE'][j % 2])));
        return {o: {title: i18n('Délais entre les actes, siècle par siècle (exemple inventé)')}, rows}; };
    const delaysFrom = async spec => { const r = await srv('p25delays'); if (!r.rows?.length) throw nothing('Aucun délai au jour près dans ta base (naissance et baptême, décès et inhumation, contrat et mariage).'); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Délais entre les actes de ma base')}}; };

    /* ═════════ 🔁 Prénoms redonnés ═════════ */
    const given = s => fold(s).replace(/[^a-z\- ]/g, '').trim();
    /** dans chaque famille : un enfant qui reçoit le prénom d'un aîné mort avant sa naissance ; les « occasions » : naître après la mort d'un aîné */
    function renamedOf(spec) {
        const fams = new Map();
        rowsOf(spec).forEach(r => { const f = str(r.family, 90), n = str(r.name, 60), b = num(r.born), d = num(r.died); if (!f || !n || !ok(b)) return; if (!fams.has(f)) fams.set(f, []); fams.get(f).push({name: n, b, d: ok(d) ? d : NaN}); });
        const reuses = [], chances = [];
        fams.forEach((kids, f) => { kids.sort((a, b) => a.b - b.b); kids.forEach((k, j) => { const dead = kids.slice(0, j).filter(e => ok(e.d) && e.d <= k.b && e !== k); if (!dead.length) return; chances.push({f, b: k.b});
            const src = dead.find(e => given(e.name) === given(k.name) || given(e.name).split(' ')[0] === given(k.name).split(' ')[0] && given(k.name).includes(' ') === given(e.name).includes(' '));
            if (src) reuses.push({family: f, name: k.name, first: src, second: k}); }); });
        return {fams, reuses, chances};
    }
    function renamed(spec, W, fs) {
        const o = spec.o || {}, {fams, reuses, chances} = renamedOf(spec);
        if (!fams.size) return empty(W, fs, 'Ajoute les enfants de chaque famille : la famille, le prénom, l’année de naissance et celle du décès.');
        const withR = new Set(reuses.map(r => r.family)), list = [...fams.keys()].sort((a, b) => (withR.has(b) - withR.has(a)) || a.localeCompare(b)).slice(0, clamp(num(o.max) || 12, 1, 60));
        const ys = list.flatMap(f => fams.get(f).flatMap(k => [k.b, ok(k.d) ? k.d : k.b])), lo = Math.floor(Math.min(...ys) / 10) * 10, hi = Math.ceil((Math.max(...ys) + 1) / 10) * 10;
        const narrow = W < 560, lw = narrow ? 0 : Math.min(W * .28, fs * 11), x0 = lw + fs * .5, x1 = W - fs * .8, rowH = fs * (narrow ? 3.4 : 2.6), cA = color(o.arcColor, '#b03a2e'), cK = color(o.kidColor, '#1f4e79');
        const X = v => x0 + (v - lo) / (hi - lo) * (x1 - x0);
        let y = fs * .6, svg = '';
        list.forEach((f, i) => {
            const kids = fams.get(f), cy = y + rowH * (narrow ? .62 : .5);
            let g = `<g data-p25-family="${i}">`;
            g += narrow ? T(0, y + fs * .3, cut(f, W, fs * .7), {anchor: 'start', size: fs * .7, weight: 700}) : T(lw, cy, cut(f, lw - 4, fs * .72), {anchor: 'end', size: fs * .72, weight: 700});
            g += `<line x1="${r1(X(lo))}" x2="${r1(X(hi))}" y1="${r1(cy)}" y2="${r1(cy)}" stroke="${LINE}"/>`;
            kids.forEach(k => { if (ok(k.d)) g += `<line x1="${r1(X(k.b))}" x2="${r1(X(k.d))}" y1="${r1(cy)}" y2="${r1(cy)}" stroke="${cK}" stroke-opacity=".35" stroke-width="3"/><path d="M${pt(X(k.d) - 3, cy - 3)}l6 6m0 -6l-6 6" stroke="${INK}" stroke-width="1.2"/>`;
                g += `<circle cx="${r1(X(k.b))}" cy="${r1(cy)}" r="3.4" fill="${cK}" stroke="#ffffff">${tip(`${k.name} (${yw(k.b)}${ok(k.d) ? '–' + yw(k.d) : ''})`)}</circle>`; });
            reuses.filter(r => r.family === f).forEach(r => { const a = X(r.first.b), b = X(r.second.b), hgt = Math.min(rowH * .55, Math.abs(b - a) / 2 + 6);
                g += `<path data-p25-reuse="${esc(r.name)}" d="M${pt(a, cy - 4)}C${pt(a, cy - hgt * 1.3)} ${pt(b, cy - hgt * 1.3)} ${pt(b, cy - 4)}" fill="none" stroke="${cA}" stroke-width="1.8"/>` + T((a + b) / 2, cy - hgt - fs * .25, cut(r.name, Math.max(40, Math.abs(b - a) + 40), fs * .64), {size: fs * .64, weight: 700, fill: cA, extra: halo}); });
            svg += g + '</g>'; y += rowH;
        });
        svg += axisX(lo, hi, x0, x1, y, fs, yw).svg; y += fs * 2.2;
        // le taux, par demi-siècle
        const per = new Map(); chances.forEach(c => { const p = Math.floor(c.b / 50) * 50, e = per.get(p) || {n: 0, r: 0}; e.n++; per.set(p, e); }); reuses.forEach(r => { const p = Math.floor(r.second.b / 50) * 50; per.get(p).r++; });
        const P = [...per.entries()].sort((a, b) => a[0] - b[0]);
        if (P.length) { svg += T(0, y, i18n('Part des enfants nés après la mort d’un aîné qui reçoivent son prénom'), {anchor: 'start', size: fs * .78, weight: 800}); y += fs * .9;
            const bw = Math.min(fs * 4.5, (W - fs) / P.length - 6), bh = fs * 4.5;
            P.forEach(([p, e], i) => { const rt = e.r / e.n, x = i * (bw + 6), hh = bh * rt; svg += `<g data-p25-rate="${p}" data-r="${e.r}" data-n="${e.n}">${framed(x, y + bh - hh, bw, hh, cA)}` + T(x + bw / 2, y + bh - hh - fs * .45, pctW(rt), {size: fs * .62, weight: 700}) + T(x + bw / 2, y + bh + fs * .6, `${yw(p)}–${yw(p + 49)}`, {size: fs * .58, fill: MUTED}) + T(x + bw / 2, y + bh + fs * 1.3, `${e.r} / ${e.n}`, {size: fs * .56, fill: MUTED}) + '</g>'; });
            y += bh + fs * 2; }
        const sum = i18n('{r} prénoms redonnés après la mort d’un aîné, sur {n} enfants nés après un tel deuil.', {r: String(reuses.length), n: String(chances.length)});
        svg += sentence(W, y, sum, fs, 2);
        return {h: y + fs * 1.4, svg, legend: [{label: i18n('Prénom redonné'), color: cA}, {label: i18n('Un enfant (naissance, vie, décès)'), color: cK}], desc: sum};
    }
    const sampleRenamed = () => {
        const F = [['MAZAUD × LACOMBE', [['Jean', 1771, 1772], ['Marie', 1773, 1840], ['Jean', 1775, 1838], ['Pierre', 1778, 1779], ['Antoine', 1780, 1851], ['Pierre', 1783, 1860]]],
            ['DURAND × VALOMBRE', [['Anne', 1802, 1803], ['Louis', 1804, 1870], ['Anne', 1806, 1880], ['Jeanne', 1809, 1812], ['François', 1813, 1890]]],
            ['LACOMBE × DURAND', [['Catherine', 1838, 1900], ['Joseph', 1840, 1841], ['Louise', 1842, 1912], ['Jean', 1845, 1920]]],
            ['VALOMBRE × MAZAUD', [['Jeanne', 1866, 1867], ['Jeanne', 1868, 1940], ['Paul', 1871, 1873], ['Henri', 1875, 1950]]]];
        return {o: {title: i18n('Prénoms redonnés après la mort d’un aîné (exemple inventé)')}, rows: F.flatMap(([family, kids]) => kids.map(([name, b, d]) => ({family, name, born: String(b), died: String(d)})))};
    };
    async function renamedFrom(spec) {
        const {D, P} = await fam(), by = new Map();
        P.forEach(p => { if (!p.fa && !p.mo) return; if (!ok(p.by) || !p.f) return; const k = `${p.fa || 0}-${p.mo || 0}`; if (!by.has(k)) by.set(k, []); by.get(k).push(p); });
        const rows = [];
        by.forEach((kids, k) => { if (kids.length < 2) return; const [fa, mo] = k.split('-').map(Number), lab = [D.byId.get(fa), D.byId.get(mo)].map(surnameOf).filter(Boolean).join(' × ') || i18n('Famille'), y0 = Math.min(...kids.map(p => p.by));
            kids.forEach(p => rows.push({family: `${lab} (${y0})`, name: String(p.f).split(/\s+/)[0], born: String(p.by), died: ok(p.dy) ? String(p.dy) : ''})); });
        if (!rows.length) throw nothing('Aucune fratrie datée dans ta base.');
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Prénoms redonnés dans ma base')}};
    }

    /* ═════════ 🕊 De quel côté viennent les parrains ═════════ */
    const SIDES = [['pere', 'Côté du père'], ['mere', 'Côté de la mère'], ['deux', 'Des deux côtés'], ['aucun', 'Ni l’un ni l’autre'], ['', 'Inconnu']];
    const ROLE = {m: 'Parrains', f: 'Marraines'};
    function godSides(spec) {
        const out = new Map(); // rôle → rang → côté → n
        rowsOf(spec).forEach(r => { const rk = clamp(Math.round(num(r.rank)) || 0, 0, 6), role = /^(f|marraine|godmother)$/i.test(String(r.role || '').trim()) ? 'f' : 'm', s = SIDES.some(x => x[0] === r.side) ? r.side : ''; if (!rk) return;
            const a = out.get(role) || new Map(); const b = a.get(rk) || {}; b[s] = (b[s] || 0) + 1; a.set(rk, b); out.set(role, a); });
        return out;
    }
    function godside(spec, W, fs) {
        const o = spec.o || {}, G = godSides(spec);
        if (!G.size) return empty(W, fs, 'Ajoute les parrains et marraines : l’enfant, son rang de naissance, le parrain ou la marraine, le rôle et le côté.');
        const roles = o.split === false ? ['all'] : ['m', 'f'].filter(r => G.has(r)), merged = new Map();
        if (o.split === false) G.forEach(a => a.forEach((b, rk) => { const m = merged.get(rk) || {}; Object.entries(b).forEach(([s, n]) => { m[s] = (m[s] || 0) + n; }); merged.set(rk, m); }));
        const cols = SIDES.map(([s], i) => color(o['c' + i], ['#1f4e79', '#b03a2e', '#7b3294', '#bdbdbd', '#eeeeee'][i])), lw = fs * 4.2, x0 = lw, x1 = W - fs * .5, bh = fs * 1.5;
        let y = fs * .3, svg = '';
        roles.forEach(role => {
            const M = role === 'all' ? merged : G.get(role); svg += T(0, y + fs * .5, i18n(role === 'all' ? 'Parrains et marraines' : ROLE[role]), {anchor: 'start', size: fs * .88, weight: 800}); y += fs * 1.3;
            [1, 2, 3, 4, 5, 6].filter(rk => M.has(rk)).forEach(rk => { const b = M.get(rk), tot = Object.values(b).reduce((s, v) => s + v, 0); let x = x0;
                svg += T(x0 - 6, y + bh / 2, rk === 6 ? i18n('6e et +') : rk === 1 ? i18n('1er enfant') : i18n('{n}e enfant', {n: String(rk)}), {anchor: 'end', size: fs * .68, weight: 700});
                SIDES.forEach(([s], i) => { const n = b[s] || 0; if (!n) return; const w = n / tot * (x1 - x0);
                    svg += `<g data-p25-side="${role}|${rk}|${s || 'x'}" data-n="${n}">${tip(`${i18n(SIDES[i][1])} : ${n} / ${tot}`)}${framed(x, y, w, bh, cols[i])}</g>` + (w > fs * 2.2 ? T(x + w / 2, y + bh / 2, pctW(n / tot), {size: fs * .6, weight: 700, fill: i < 3 ? '#ffffff' : INK}) : ''); x += w; });
                svg += T(x1, y + bh + fs * .45, i18n('{n} baptêmes', {n: String(tot)}), {anchor: 'end', size: fs * .55, fill: MUTED}); y += bh + fs * .9; });
            y += fs * .5;
        });
        const sum = i18n('Pour chaque rang de naissance : la part des parrains et marraines pris dans la famille du père, de la mère, des deux, ou hors de la famille.');
        svg += sentence(W, y + fs * .2, sum, fs, 2);
        return {h: y + fs * 1.6, svg, legend: SIDES.map(([, l], i) => ({label: i18n(l), color: cols[i]})), desc: sum};
    }
    const sampleGod = () => { const rows = [], N = ['Jean MAZAUD', 'Marie LACOMBE', 'Pierre DURAND', 'Anne VALOMBRE'], S = ['pere', 'mere', 'pere', 'deux', 'aucun', 'mere', 'pere', 'mere', 'aucun', 'pere', 'mere', 'mere'];
        for (let i = 0; i < 48; i++) rows.push({child: `${['Louis', 'Jeanne', 'Antoine', 'Louise'][i % 4]} ${['MAZAUD', 'DURAND'][i % 2]}`, rank: String(1 + (i % 6)), godparent: N[(i * 3) % 4], role: i % 2 ? 'f' : 'm', side: i < 12 ? (i % 2 ? 'mere' : 'pere') : S[(i * 7) % S.length]});
        return {o: {title: i18n('De quel côté viennent les parrains et marraines (exemple inventé)')}, rows}; };
    /** les proches de sang d'une personne (jusqu'aux arrière-grands-parents et leurs descendants) et leurs conjoints */
    function kinOf(D, id, memo, spouses) {
        if (memo.has(id)) return memo.get(id);
        const up = new Set([id]); let gen = [id]; for (let g = 0; g < 3; g++) { const nx = []; gen.forEach(x => { const p = D.byId.get(x); [p?.fa, p?.mo].forEach(q => { if (q && !up.has(q)) { up.add(q); nx.push(q); } }); }); gen = nx; }
        const out = new Set(up); let fr = [...up]; for (let g = 0; g < 4; g++) { const nx = []; fr.forEach(x => (D.kids.get(x) || []).forEach(c => { if (!out.has(c)) { out.add(c); nx.push(c); } })); fr = nx; }
        [...out].forEach(x => (spouses.get(x) || []).forEach(s => out.add(s)));
        memo.set(id, out); return out;
    }
    async function godFrom(spec) {
        const {D, ok1} = await fam(), r = await srv('p25god'), spouses = new Map(), memo = new Map();
        D.couples.forEach(([a, b]) => { [[a, b], [b, a]].forEach(([x, y]) => { if (!spouses.has(x)) spouses.set(x, []); spouses.get(x).push(y); }); });
        const rows = [];
        (r.rows || []).forEach(([c, g, role]) => { const ch = D.byId.get(c), gp = D.byId.get(g); if (!ch || !gp || !ok1.has(c) || !ok1.has(g)) return;
            const sib = [...new Set([...(D.kids.get(ch.fa) || []), ...(D.kids.get(ch.mo) || [])])].map(x => D.byId.get(x)).filter(p => p && ok(p.by)).sort((a, b) => a.by - b.by), rank = sib.indexOf(ch) + 1;
            const f = ch.fa && kinOf(D, ch.fa, memo, spouses).has(g), m = ch.mo && kinOf(D, ch.mo, memo, spouses).has(g);
            rows.push({child: nm(D, ch), rank: rank ? String(rank) : '', godparent: nm(D, gp), role: role === 'f' ? 'f' : 'm', side: !ch.fa && !ch.mo ? '' : f && m ? 'deux' : f ? 'pere' : m ? 'mere' : 'aucun'}); });
        if (!rows.length) throw nothing('Aucun parrain ni marraine dans ta base (témoins d’une naissance ou d’un baptême notés « parrain » ou « marraine »).');
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('De quel côté viennent les parrains et marraines de ma base')}};
    }

    /* ═════════ 🕯 Mères décédées peu après une naissance ═════════ */
    const AGES = [[0, 20, '< 20'], [20, 25, '20–24'], [25, 30, '25–29'], [30, 35, '30–34'], [35, 40, '35–39'], [40, 99, '40 +']];
    function maternal(spec) {
        const out = [];
        rowsOf(spec).forEach(r => { const b = dayOf(r.birth); if (!b) return; const n = daysBetween(r.birth, r.death), mb = num(r.mborn), rk = Math.round(num(r.rank));
            out.push({age: ok(mb) ? b.y - mb : NaN, rank: ok(rk) && rk > 0 ? rk : NaN, d42: ok(n) && n >= 0 && n <= 42, y1: ok(n) && n >= 0 && n <= 365, mother: str(r.mother, 80)}); });
        return {births: out, d42: out.filter(x => x.d42).length, y1: out.filter(x => x.y1).length};
    }
    function mothers(spec, W, fs) {
        const o = spec.o || {}, M = maternal(spec);
        if (!M.births.length) return empty(W, fs, 'Ajoute les naissances : la mère, son année de naissance, la date de la naissance, la date du décès de la mère (au jour près) et le rang.');
        const c42 = color(o.c42Color, '#4a4f57'), c1 = color(o.y1Color, '#a6bddb'), panels = [['age', i18n('Selon l’âge de la mère à la naissance'), AGES.map(([a, b, l]) => [l, x => x.age >= a && x.age < b])],
            ['rank', i18n('Selon le rang de la naissance'), [1, 2, 3, 4, 5, 6, 7].map(n => [String(n), x => x.rank === n]).concat([[i18n('8 et +'), x => x.rank >= 8]])]];
        let y = fs * .3, svg = '';
        const mx = Math.max(1, ...panels.flatMap(([, , G]) => G.map(([, f]) => M.births.filter(f).filter(x => x.y1).length)));
        panels.forEach(([key, title, G]) => {
            svg += T(0, y + fs * .5, title, {anchor: 'start', size: fs * .86, weight: 800}); y += fs * 1.2;
            const gw = (W - fs) / G.length, bh = fs * 5;
            G.forEach(([l, f], i) => { const B = M.births.filter(f), n42 = B.filter(x => x.d42).length, n1 = B.filter(x => x.y1).length, x = fs * .5 + i * gw, w = Math.min(fs * 1.4, gw * .32);
                svg += `<g data-p25-mat="${key}|${esc(l)}" data-births="${B.length}" data-d42="${n42}" data-y1="${n1}">${tip(i18n('{l} : {b} naissances ; la mère est décédée dans les 42 jours après {a} d’entre elles, dans l’année après {c}', {l, b: String(B.length), a: String(n42), c: String(n1)}))}`
                    + framed(x + gw / 2 - w - 1, y + bh - bh * n42 / mx, w, bh * n42 / mx, c42) + framed(x + gw / 2 + 1, y + bh - bh * n1 / mx, w, bh * n1 / mx, c1)
                    + T(x + gw / 2, y + bh + fs * .6, l, {size: fs * .62, weight: 700}) + T(x + gw / 2, y + bh + fs * 1.3, i18n('{n} naiss.', {n: String(B.length)}), {size: fs * .52, fill: MUTED})
                    + (n1 ? T(x + gw / 2, y + bh - bh * n1 / mx - fs * .45, `${n42} · ${n1}`, {size: fs * .56, weight: 700}) : '') + '</g>'; });
            svg += `<line x1="0" x2="${r1(W)}" y1="${r1(y + bh)}" y2="${r1(y + bh)}" stroke="${INK}"/>`; y += bh + fs * 2.2;
        });
        const sum = i18n('Sur {b} naissances, la mère est décédée dans les 42 jours pour {a}, dans l’année pour {c}.', {b: String(M.births.length), a: String(M.d42), c: String(M.y1)});
        svg += sentence(W, y, sum, fs, 2) + sentence(W, y + fs * 1.5, i18n('Les nombres disent seulement ce que les actes datent ; ils ne disent rien des causes.'), fs, 1);
        return {h: y + fs * 2.6, svg, legend: [{label: i18n('Décès de la mère dans les 42 jours'), color: c42}, {label: i18n('Décès de la mère dans l’année'), color: c1}], desc: sum};
    }
    const sampleMothers = () => { const rows = [], iso = (y, d) => new Date(Date.UTC(y, 0, 1) + d * 864e5).toISOString().slice(0, 10);
        const Mo = [['Marie LACOMBE', 1752, 7, [30, 200]], ['Anne VALOMBRE', 1760, 5, [null]], ['Jeanne DURAND', 1771, 9, [12]], ['Louise MAZAUD', 1785, 4, [null]], ['Catherine LACOMBE', 1790, 11, [300]], ['Marie DURAND', 1801, 6, [null]], ['Anne MAZAUD', 1812, 3, [20]], ['Jeanne VALOMBRE', 1820, 8, [null]]];
        Mo.forEach(([mother, mb, n, dd]) => { for (let k = 0; k < n; k++) { const by = mb + 21 + k * 2, last = k === n - 1, gap = last ? dd[0] : null; rows.push({mother, mborn: String(mb), birth: iso(by, 40 + k * 13), death: gap === null ? (last ? iso(mb + 70, 100) : '') : iso(by, 40 + k * 13 + gap), rank: String(k + 1)}); } });
        return {o: {title: i18n('Mères décédées peu après une naissance (exemple inventé)')}, rows: rows.map(r => ({...r, death: r.death || rows.filter(x => x.mother === r.mother).map(x => x.death).find(Boolean) || ''}))}; };
    const mothersFrom = async spec => { const r = await srv('p25mothers'); if (!r.rows?.length) throw nothing('Aucune naissance datée au jour près avec sa mère dans ta base.'); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Mères décédées peu après une naissance, dans ma base')}}; };

    /* ═════════ 🏷 Noms « dit » et surnoms ═════════ */
    function dit(spec, W, fs) {
        const o = spec.o || {}, rows = rowsOf(spec).map(r => ({p: str(r.person, 80), d: str(r.dit, 60), par: str(r.parent, 80), b: num(r.born)})).filter(r => r.p && r.d);
        if (!rows.length) return empty(W, fs, 'Ajoute des personnes et leur nom « dit » ou surnom (et, s’il l’a transmis, le parent qui le portait).');
        const byKey = new Map(); rows.forEach(r => { const k = fold(r.d); const e = byKey.get(k) || {name: r.d, n: 0}; e.n++; byKey.set(k, e); });
        const lanes = [...byKey.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, clamp(num(o.max) || 12, 1, 40)), laneOf = new Map(lanes.map(([k], i) => [k, i]));
        const byP = new Map(rows.map(r => [r.p, r]));
        rows.forEach(r => { if (!ok(r.b)) { const pa = byP.get(r.par); r.b = pa && ok(pa.b) ? pa.b + 28 : NaN; } });
        const ys = rows.map(r => r.b).filter(ok), lo = ys.length ? Math.floor(Math.min(...ys) / 10) * 10 - 5 : 1700, hi = ys.length ? Math.ceil(Math.max(...ys) / 10) * 10 + 15 : 1900;
        const lw = Math.min(W * .24, fs * 8), x0 = lw + fs * .6, x1 = W - fs, lh = fs * 3.2, X = v => x0 + ((ok(v) ? v : hi - 5) - lo) / (hi - lo) * (x1 - x0), cChg = color(o.changeColor, '#b03a2e');
        const pos = new Map(); let svg = '', y = fs * .4, kids = new Map();
        lanes.forEach(([k, e], i) => { const cy = y + i * lh + lh / 2; svg += `<rect x="0" y="${r1(cy - lh / 2 + 2)}" width="${r1(W)}" height="${r1(lh - 4)}" fill="${mix(pick(spec, i), '#ffffff', .86)}"/>` + T(lw, cy, cut('« ' + e.name + ' »', lw - 4, fs * .78), {anchor: 'end', size: fs * .78, weight: 800, fill: mix(pick(spec, i), '#000000', .25)}); });
        const used = new Map();
        rows.forEach(r => { const li = laneOf.get(fold(r.d)); if (li === undefined) return; const k = li + '|' + Math.round(X(r.b) / 30), n = used.get(k) || 0; used.set(k, n + 1); pos.set(r.p, {x: X(r.b), y: y + li * lh + lh / 2 + (n % 3 - 1) * fs * .7, li, r}); });
        rows.forEach(r => { const a = pos.get(r.par), b = pos.get(r.p); if (!a || !b) return; kids.set(r.par, (kids.get(r.par) || 0) + 1); const chg = fold(a.r.d) !== fold(r.d);
            svg += `<path data-p25-pass="${chg ? 'change' : 'same'}" d="M${pt(a.x, a.y)}C${pt((a.x + b.x) / 2, a.y)} ${pt((a.x + b.x) / 2, b.y)} ${pt(b.x, b.y)}" fill="none" stroke="${chg ? cChg : pick(spec, a.li)}" stroke-width="1.8"${chg ? ' stroke-dasharray="5 3"' : ''}/>`; });
        pos.forEach((q, p) => { svg += `<g data-p25-dit="${esc(fold(q.r.d))}">${tip(`${p} « ${q.r.d} »${ok(q.r.b) ? ' (' + yw(q.r.b) + ')' : ''}`)}<circle cx="${r1(q.x)}" cy="${r1(q.y)}" r="4" fill="${pick(spec, q.li)}" stroke="${INK}"/>` + T(q.x + 6, q.y - fs * .1, cut(p.split(' ')[0], fs * 6, fs * .6), {anchor: 'start', size: fs * .6, extra: halo}) + '</g>'; });
        y += lanes.length * lh; svg += axisX(lo, hi, x0, x1, y + 2, fs, yw).svg;
        const passed = [...kids.values()].reduce((s, v) => s + v, 0), sum = i18n('{n} personnes portent {d} noms « dit » ou surnoms ; {t} fois transmis d’un parent à un enfant.', {n: String(rows.length), d: String(byKey.size), t: String(passed)});
        svg += sentence(W, y + fs * 2.4, sum, fs, 2);
        return {h: y + fs * 3.6, svg, legend: [{label: i18n('Transmis à l’enfant'), color: pick(spec, 0)}, {label: i18n('Changé en passant à l’enfant'), color: cChg}], desc: sum};
    }
    const sampleDit = () => ({o: {title: i18n('Noms « dit » et surnoms de la famille (exemple inventé)')}, rows: [
        ['Jean MAZAUD', 'La Roche', '', 1702], ['Pierre MAZAUD', 'La Roche', 'Jean MAZAUD', 1731], ['Antoine MAZAUD', 'La Roche', 'Pierre MAZAUD', 1760], ['Jean MAZAUD', 'Le Grand', 'Pierre MAZAUD', 1764], ['Louis MAZAUD', 'La Roche', 'Antoine MAZAUD', 1792],
        ['Marie LACOMBE', 'Bellerive', '', 1720], ['Anne LACOMBE', 'Bellerive', 'Marie LACOMBE', 1748], ['Jeanne DURAND', 'Bellerive', 'Anne LACOMBE', 1775], ['François DURAND', 'Le Meunier', '', 1770], ['Joseph DURAND', 'Le Meunier', 'François DURAND', 1801], ['Paul DURAND', 'Le Meunier', 'Joseph DURAND', 1830], ['Henri VALOMBRE', 'Sans-Souci', '', 1815]]
        .map(([person, d, parent, born]) => ({person, dit: d, parent, born: String(born)}))});
    const ditFrom = async spec => { const r = await srv('p25dit'); if (!r.rows?.length) throw nothing('Aucun nom « dit » ni surnom dans ta base (« MAZAUD dit La Roche », ou une variante de nom de sorte surnom).'); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Noms « dit » et surnoms de ma base')}}; };

    /* ═════════ ✍ Signatures alignées ═════════ */
    const IMG_OK = /^data:image\/(png|jpeg|jpg|gif|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const b64 = s => { let o = ''; for (let i = 0; i < s.length; i += 3) { const n = (s.charCodeAt(i) << 16) | ((s.charCodeAt(i + 1) || 0) << 8) | (s.charCodeAt(i + 2) || 0); o += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < s.length ? B64[n >> 6 & 63] : '=') + (i + 2 < s.length ? B64[n & 63] : '='); } return o; };
    /** une signature inventée (pour l'exemple) : des boucles tirées du nom, toujours les mêmes */
    function fakeSig(name) {
        let h = hashN(name), d = 'M12 52'; const rnd = () => (h = (h * 16807) % 2147483647) / 2147483647;
        for (let x = 12; x < 200; x += 18) d += `C${r1(x + 6)} ${r1(10 + rnd() * 30)} ${r1(x + 14)} ${r1(20 + rnd() * 40)} ${r1(x + 18)} ${r1(40 + rnd() * 20)}`;
        d += 'M20 64L' + r1(120 + rnd() * 90) + ' ' + r1(60 + rnd() * 8);
        return 'data:image/svg+xml;base64,' + b64(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 230 80"><rect width="230" height="80" fill="#f4ecd8"/><path d="${d}" fill="none" stroke="#2b2118" stroke-width="2.4" stroke-linecap="round"/></svg>`);
    }
    function sigs(spec, W, fs) {
        const o = spec.o || {}, maxG = clamp(num(o.gens) || 6, 1, 9), rows = rowsOf(spec, 'rows', 600).map(r => ({p: str(r.person, 80), g: Math.round(num(r.gen)), y: str(r.year, 12), s: str(r.signed, 10), img: IMG_OK.test(String(r.image || '')) && String(r.image).length < 200000 ? String(r.image) : ''})).filter(r => r.p && r.g >= 1 && r.g <= maxG);
        if (!rows.length) return empty(W, fs, 'Ajoute des personnes : le nom, la génération (1, 2, 3…), l’année, a signé (oui ou non) et l’image de la signature si tu l’as.');
        const gens = [...new Set(rows.map(r => r.g))].sort((a, b) => a - b), cols = clamp(Math.floor(W / (fs * 8.5)), 2, 8), cw = (W - fs * 3) / cols, ch = cw * .42 + fs * 1.6, cY = color(o.yesColor, '#2e7d32'), cN = color(o.noColor, '#b03a2e'), paper = color(o.paper, '#fbf6ea');
        let y = fs * .3, svg = '', imgs = 0;
        gens.forEach(g => { const L = rows.filter(r => r.g === g); svg += T(0, y + fs * .55, i18n('Génération {n}', {n: String(g)}), {anchor: 'start', size: fs * .8, weight: 800}); y += fs * 1.2;
            L.forEach((r, i) => { const x = fs * 3 + (i % cols) * cw, yy = y + Math.floor(i / cols) * ch, iw = cw - 6, ih = ch - fs * 1.6, st = yes(r.s) ? 'y' : /^(0|non|no|n|false|✗)$/i.test(r.s) ? 'n' : '';
                let c = `<g data-p25-sig="${g}" data-img="${r.img ? 1 : 0}" data-signed="${st || 'x'}">${tip(`${r.p}${r.y ? ' (' + r.y + ')' : ''}`)}${framed(x, yy, iw, ih, paper)}`;
                if (r.img) { imgs++; c += `<image href="${r.img}" x="${r1(x + 2)}" y="${r1(yy + 2)}" width="${r1(iw - 4)}" height="${r1(ih - 4)}" preserveAspectRatio="xMidYMid meet"/>`; }
                else c += T(x + iw / 2, yy + ih / 2, st === 'y' ? '✓ ' + i18n('a signé') : st === 'n' ? '✗ ' + i18n('n’a pas signé') : '?', {size: fs * .72, weight: 700, fill: st === 'y' ? cY : st === 'n' ? cN : MUTED});
                c += T(x + iw / 2, yy + ih + fs * .55, cut(r.p + (r.y ? ' · ' + r.y : ''), iw, fs * .58), {size: fs * .58}); svg += c + '</g>'; });
            y += Math.ceil(L.length / cols) * ch + fs * .5; });
        let sum = i18n('{n} personnes sur {g} générations ; {i} signatures en image.', {n: String(rows.length), g: String(gens.length), i: String(imgs)});
        if (!imgs) { sum += ' ' + i18n('Pour ajouter une signature : ouvre l’acte dans la visionneuse, clique « Identifier une signature », trace la zone, puis choisis la personne.'); }
        svg += sentence(W, y + fs * .6, sum, fs, 3);
        return {h: y + fs * 2.8, svg, legend: [{label: i18n('A signé'), color: cY}, {label: i18n('N’a pas signé'), color: cN}], desc: sum};
    }
    const sampleSigs = () => ({o: {title: i18n('Les signatures des ancêtres, génération par génération (exemple inventé)')}, rows: [
        ['Louis MAZAUD', 1, 1905, 'oui', 1], ['Jean MAZAUD', 2, 1876, 'oui', 1], ['Marie LACOMBE', 2, 1876, 'oui', 1], ['Pierre MAZAUD', 3, 1848, 'oui', 1], ['Anne DURAND', 3, 1848, 'non', 0], ['Antoine LACOMBE', 3, 1850, 'oui', 1], ['Jeanne VALOMBRE', 3, 1850, 'non', 0],
        ['François MAZAUD', 4, 1819, 'non', 0], ['Catherine DURAND', 4, 1819, 'non', 0], ['Joseph DURAND', 4, 1822, 'oui', 1], ['Louise VALOMBRE', 4, 1822, 'non', 0]].map(([person, gen, year, signed, im]) => ({person, gen: String(gen), year: String(year), signed: i18n(signed), image: im ? fakeSig(person) : ''}))});
    const sigsFrom = async spec => { const D = await base(), r = await srv('p25sigs', {root: String(D.startId || '')}); if (!r.rows?.length) throw nothing('Choisis d’abord une personne de départ (dans l’arbre).'); return {...spec, rows: r.rows.map(x => ({...x, signed: x.signed ? i18n(x.signed) : ''})), o: {...(spec.o || {}), title: i18n('Les signatures de mes ancêtres')}}; };

    /* ═════════ 🏡 Chaîne de propriété d'un bien ═════════ */
    function owners(spec, W, fs) {
        const o = spec.o || {}, props = new Map();
        rowsOf(spec).forEach(r => { const p = str(r.property, 100) || i18n('Le bien'), w = str(r.owner, 80); if (!w) return; if (!props.has(p)) props.set(p, []); props.get(p).push({w, a: num(r.from), b: num(r.to), act: str(r.act, 80)}); });
        if (!props.size) return empty(W, fs, 'Ajoute les propriétaires successifs : le bien, le propriétaire, l’année d’entrée, l’année de sortie et l’acte.');
        const all = [...props.values()].flat(), ys = all.flatMap(e => [e.a, e.b]).filter(ok), lo0 = ys.length ? Math.min(...ys) : 1700, hi0 = ys.length ? Math.max(...ys) : 1900, lo = Math.floor(lo0 / 10) * 10, hi = Math.ceil((hi0 + 5) / 10) * 10;
        const x0 = fs * .5, x1 = W - fs * .5, X = v => x0 + (v - lo) / ((hi - lo) || 1) * (x1 - x0), bh = fs * 1.6, cA = color(o.actColor, '#7a2e1d');
        let y = fs * .3, svg = '', n = 0;
        props.forEach((L, p) => {
            L.sort((a, b) => (ok(a.a) ? a.a : 1e9) - (ok(b.a) ? b.a : 1e9)); L.forEach((e, i) => { if (!ok(e.a)) e.a = i ? (ok(L[i - 1].b) ? L[i - 1].b : L[i - 1].a + 10) : lo; if (!ok(e.b)) e.b = L[i + 1] && ok(L[i + 1].a) ? L[i + 1].a : Math.min(hi, e.a + 10); if (e.b <= e.a) e.b = e.a + 1; });
            svg += T(0, y + fs * .55, '🏡 ' + cut(p, W - fs * 2, fs * .82), {anchor: 'start', size: fs * .82, weight: 800}); y += fs * 1.2;
            L.forEach((e, i) => { const a = X(e.a), b = X(e.b), w = b - a, fits = textW(e.w, fs * .66) < w - 6, ly = y + bh + fs * (.6 + (i % 2) * .75);
                svg += `<g data-p25-owner="${n++}" data-from="${r1(e.a)}" data-to="${r1(e.b)}">${tip(`${e.w} : ${yw(e.a)}–${yw(e.b)}${e.act ? ' — ' + e.act : ''}`)}${framed(a, y, w, bh, mix(pick(spec, i), '#ffffff', .25))}`
                    + (fits ? T(a + w / 2, y + bh / 2, e.w, {size: fs * .66, weight: 700, fill: '#ffffff'}) : T(a, ly, cut(e.w, Math.max(fs * 5, W - a - 4), fs * .6), {anchor: 'start', size: fs * .6, weight: 700}))
                    + (i ? `<path d="M${pt(a - 5, y + bh / 2 - 5)}L${pt(a + 1, y + bh / 2)}L${pt(a - 5, y + bh / 2 + 5)}Z" fill="${INK}"/>` : '') + '</g>';
                if (e.act) svg += `<line x1="${r1(a)}" x2="${r1(a)}" y1="${r1(y - 3)}" y2="${r1(y + bh + fs * 2.3)}" stroke="${cA}" stroke-dasharray="2 2"/>` + T(a + 3, y + bh + fs * 2.1, '📜 ' + cut(e.act, Math.max(fs * 4, W - a - 6), fs * .56), {anchor: 'start', size: fs * .56, italic: true, fill: cA}); });
            y += bh + fs * 3;
        });
        svg += axisX(lo, hi, x0, x1, y, fs, yw).svg;
        const sum = i18n('{n} propriétaires successifs pour {b} biens, de {a} à {z}.', {n: String(all.length), b: String(props.size), a: yw(lo0), z: yw(hi0)});
        svg += sentence(W, y + fs * 2.2, sum, fs, 2);
        return {h: y + fs * 3.4, svg, legend: [{label: i18n('Un acte'), color: cA}], desc: sum};
    }
    const sampleOwners = () => ({o: {title: i18n('Le pré de la Combe et la maison du bourg : leurs propriétaires (exemple inventé)')}, rows: [
        ['Le pré de la Combe', 'Jean MAZAUD', 1742, 1768, 'achat devant notaire'], ['Le pré de la Combe', 'Pierre MAZAUD', 1768, 1801, 'partage après décès'], ['Le pré de la Combe', 'Anne MAZAUD', 1801, 1812, 'dot au contrat de mariage'],
        ['Le pré de la Combe', 'Louis LACOMBE', 1812, 1855, 'héritage'], ['Le pré de la Combe', 'Joseph DURAND', 1855, 1890, 'vente'], ['La maison du bourg', 'François VALOMBRE', 1790, 1832, 'bail puis achat'], ['La maison du bourg', 'Jeanne VALOMBRE', 1832, 1871, 'succession'], ['La maison du bourg', 'Paul DURAND', 1871, 1912, 'vente aux enchères']]
        .map(([property, owner, from, to, act]) => ({property, owner, from: String(from), to: String(to), act}))});
    const ownersFrom = async spec => { const r = await srv('p25owners'); if (!r.rows?.length) throw nothing('Aucune parcelle avec ses propriétaires dans ta base (Listes → Lieux et maisons → Cadastre).'); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Les propriétaires des parcelles de ma base')}}; };

    /* ═════════ ✅ Qualité des fiches ═════════ */
    const FIELDS = [['bd', 'Date de naissance'], ['bp', 'Lieu de naissance'], ['dd', 'Date de décès'], ['dp', 'Lieu de décès'], ['fa', 'Père'], ['mo', 'Mère'], ['src', 'Source'], ['photo', 'Photo']];
    function qualityRows(spec) {
        const o = spec.o || {}, rows = rowsOf(spec, 'rows', 3000).map((r, i) => { const f = FIELDS.map(([k]) => yes(r[k])); return {i, p: str(r.person, 80), b: num(r.born), f, score: f.filter(Boolean).length / FIELDS.length, ref: /^person:\d+$/.test(r.ref || '') ? r.ref : ''}; }).filter(r => r.p);
        const s = o.sort || '', fi = FIELDS.findIndex(([k]) => k === s);
        if (s === 'score') rows.sort((a, b) => a.score - b.score || a.i - b.i); else if (s === 'name') rows.sort((a, b) => a.p.localeCompare(b.p)); else if (s === 'born') rows.sort((a, b) => (ok(a.b) ? a.b : 1e9) - (ok(b.b) ? b.b : 1e9) || a.i - b.i);
        else if (fi >= 0) rows.sort((a, b) => (a.f[fi] - b.f[fi]) || a.i - b.i);
        return rows;
    }
    function quality(spec, W, fs) {
        const o = spec.o || {}, all = qualityRows(spec), rows = all.slice(0, clamp(num(o.max) || 60, 5, 500));
        if (!rows.length) return empty(W, fs, 'Ajoute des fiches : le nom, puis 1 ou 0 pour chaque champ (date et lieu de naissance, de décès, père, mère, source, photo).');
        const cF = color(o.fullColor, '#2e7d32'), cE = color(o.emptyColor, '#f4d6d2'), lw = Math.min(W * .34, fs * 11), cw = (W - lw - fs * 3) / FIELDS.length, rh = clamp(cw * .7, fs * 1.1, fs * 1.6), hh = fs * (W < 560 ? 5.2 : 4), live = !kiosk(), sortK = o.sort || '';
        let svg = '', y = hh;
        FIELDS.forEach(([k, l], j) => { const x = lw + j * cw + cw / 2; svg += `<g data-p25-sort="${k}"${live ? ' style="cursor:pointer"' : ''}><rect x="${r1(lw + j * cw)}" y="0" width="${r1(cw)}" height="${r1(hh - 2)}" fill="${sortK === k ? '#e8eef6' : '#ffffff'}" fill-opacity="${sortK === k ? 1 : 0}"/>` + T(x, hh - 6, i18n(l), {anchor: 'start', size: fs * .62, weight: 700, rotate: -60}) + '</g>'; });
        svg += T(W - fs * 1.4, hh - 6, '%', {size: fs * .7, weight: 700});
        rows.forEach((r, i) => { const yy = y + i * rh;
            let g = `<g data-p25-q="${i}" data-score="${r2(r.score)}"${r.ref && live ? ` data-ref="${r.ref}" style="cursor:pointer"` : ''}>${tip(`${r.p} : ${pctW(r.score)}`)}${i % 2 ? `<rect x="0" y="${r1(yy)}" width="${r1(W)}" height="${r1(rh)}" fill="#f5f6f8"/>` : ''}` + T(lw - 6, yy + rh / 2, cut(r.p + (ok(r.b) ? ' (' + yw(r.b) + ')' : ''), lw - 8, fs * .64), {anchor: 'end', size: fs * .64});
            r.f.forEach((v, j) => { g += `<rect x="${r1(lw + j * cw + 2)}" y="${r1(yy + 2)}" width="${r1(cw - 4)}" height="${r1(rh - 4)}" fill="${v ? cF : cE}" stroke="${INK}" stroke-width=".6"/>`; });
            svg += g + T(W - fs * 1.4, yy + rh / 2, fmt(r.score * 100, 0), {size: fs * .6, weight: 700}) + '</g>'; });
        y += rows.length * rh + fs * .3;
        FIELDS.forEach((_, j) => { const p = all.filter(r => r.f[j]).length / all.length; svg += T(lw + j * cw + cw / 2, y + fs * .5, fmt(p * 100, 0), {size: fs * .58, weight: 700, fill: MUTED}); });
        svg += T(lw - 6, y + fs * .5, i18n('% rempli'), {anchor: 'end', size: fs * .58, fill: MUTED}); y += fs * 1.2;
        const avg = all.reduce((s, r) => s + r.score, 0) / all.length, sum = i18n('{n} fiches, remplies à {p} en moyenne.', {n: String(all.length), p: pctW(avg)}) + (all.length > rows.length ? ' ' + i18n('Les {m} premières sont montrées.', {m: String(rows.length)}) : '') + (live ? ' ' + i18n('Un clic sur un titre range les fiches ; un clic sur une ligne ouvre la fiche.') : '');
        svg += sentence(W, y + fs * .4, sum, fs, 3);
        return {h: y + fs * 2.6, svg, legend: [{label: i18n('Rempli'), color: cF}, {label: i18n('Manquant'), color: cE}], desc: sum};
    }
    function qualityAfter(prev, api) {
        if (!prev?.addEventListener) return; prev._p25qApi = api; if (prev._p25q) return; prev._p25q = true;
        prev.addEventListener('click', e => { if (e.target.closest?.('.h-dg-mini') || kiosk()) return; const s = e.target.closest?.('[data-p25-sort]'); if (s) { const k = s.getAttribute('data-p25-sort'); prev._p25qApi?.set?.({sort: (prev._p25qApi.spec().o || {}).sort === k ? '' : k}); return; }
            const r = e.target.closest?.('[data-p25-q][data-ref]'); if (r) openRef(r.getAttribute('data-ref')); });
    }
    const sampleQuality = () => { const N = ['Louis MAZAUD', 'Jean MAZAUD', 'Marie LACOMBE', 'Pierre MAZAUD', 'Anne DURAND', 'Antoine LACOMBE', 'Jeanne VALOMBRE', 'François MAZAUD', 'Catherine DURAND', 'Joseph DURAND', 'Louise VALOMBRE', 'Paul LACOMBE', 'Henri DURAND', 'Jeanne MAZAUD'];
        return {o: {title: i18n('Ce que disent mes fiches, champ par champ (exemple inventé)')}, rows: N.map((person, i) => { const r = {person, born: String(1905 - Math.floor(Math.log2(i + 1)) * 29 - (i % 3))}; FIELDS.forEach(([k], j) => { r[k] = (hashN(person + k) % 10) < 9 - Math.floor(i / 2) + (j < 2 ? 3 : 0) ? '1' : '0'; }); return r; })}; };
    const qualityFrom = async spec => { const D = await base(), r = await srv('p25quality', {root: String(D.startId || '')}); if (!r.rows?.length) throw nothing(); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Ce que disent mes fiches, champ par champ')}}; };

    /* ═════════ 📚 Arbre des sources ═════════ */
    const LEVELS = [['orig', 'Original', 'L’acte lui-même, écrit au moment des faits (registre, minute du notaire).'], ['copy', 'Copie', 'Une image ou une copie fidèle de l’original (double du registre, microfilm, numérisation).'],
        ['deriv', 'Dérivé', 'Un travail fait d’après la source (relevé, index, table, transcription) : des erreurs peuvent s’y glisser.'], ['tree', 'Arbre', 'Une compilation d’autres chercheurs (arbre en ligne, livre de famille) : une piste à vérifier.']];
    /** le niveau d'une source d'après son titre et sa sorte */
    function srcLevel(title, type) {
        const t = fold(title);
        if (/\b(arbre|genealogie en ligne|family tree|tree)\b/.test(t)) return 'tree';
        if (/\b(releve|index|table|transcription|depouillement|abstract|resume|fichier)\b/.test(t)) return 'deriv';
        if (/\b(copie|double|microfilm|numeris|scan|photo|image|grosse|expedition)\b/.test(t)) return 'copy';
        if (type === 'book') return /\bregistre\b/.test(t) ? 'orig' : 'deriv';
        if (type === 'internet') return /\b(registre|acte|minute)\b/.test(t) ? 'copy' : 'deriv';
        return 'orig';
    }
    function srctree(spec, W, fs) {
        const o = spec.o || {}, rows = rowsOf(spec, 'rows', 400).map(r => ({n: str(r.name, 100), p: str(r.parent, 100), l: LEVELS.some(x => x[0] === r.level) ? r.level : srcLevel(r.name, ''), note: str(r.note, 100)})).filter(r => r.n);
        if (!rows.length) return empty(W, fs, 'Ajoute des sources : le nom, la source d’où elle vient (vide pour un original) et son niveau.');
        const byN = new Map(); rows.forEach(r => { if (!byN.has(r.n)) byN.set(r.n, r); }); const kids = new Map(); const roots = [];
        byN.forEach(r => { if (r.p && byN.has(r.p) && r.p !== r.n) { if (!kids.has(r.p)) kids.set(r.p, []); kids.get(r.p).push(r); } else roots.push(r); });
        const order = [], seen = new Set(), walk = (r, d) => { if (seen.has(r.n) || order.length >= 120) return; seen.add(r.n); order.push({r, d}); (kids.get(r.n) || []).forEach(k => walk(k, d + 1)); };
        roots.forEach(r => walk(r, 0)); byN.forEach(r => walk(r, 0));
        const lx = l => LEVELS.findIndex(x => x[0] === l), colW = W / 4, bw = colW - fs * .8, bh = fs * 1.7, rh = fs * 2.2, cols = LEVELS.map((_, i) => color(o['c' + i], ['#1f4e79', '#4e79a7', '#f28e2b', '#9c755f'][i]));
        let svg = '', y = fs * 1.6; const at = new Map();
        LEVELS.forEach(([, l], i) => { svg += T(i * colW + colW / 2, fs * .6, i18n(l), {size: fs * .8, weight: 800, fill: cols[i]}); });
        order.forEach(({r}, i) => at.set(r.n, {x: lx(r.l) * colW + fs * .4, y: y + i * rh}));
        order.forEach(({r}) => { const a = at.get(r.p), b = at.get(r.n); if (!a || !b) return; const fwd = b.x > a.x + 1;
            svg += `<path data-p25-edge="${esc(r.p)}" d="${fwd ? `M${pt(a.x + bw, a.y + bh / 2)}H${r1((a.x + bw + b.x) / 2)}V${r1(b.y + bh / 2)}H${r1(b.x)}` : `M${pt(a.x + fs, a.y + bh)}V${r1(b.y + bh / 2)}H${r1(b.x)}`}" fill="none" stroke="${INK}" stroke-width="1.2"/>`; });
        order.forEach(({r}) => { const b = at.get(r.n), i = lx(r.l); svg += `<g data-p25-src="${esc(r.l)}">${tip(r.n + (r.note ? ' — ' + r.note : ''))}${framed(b.x, b.y, bw, bh, mix(cols[i], '#ffffff', .78))}<rect x="${r1(b.x)}" y="${r1(b.y)}" width="4" height="${r1(bh)}" fill="${cols[i]}"/>` + T(b.x + 8, b.y + bh / 2, cut(r.n, bw - 10, fs * .62), {anchor: 'start', size: fs * .62}) + '</g>'; });
        y += order.length * rh + fs * .6;
        LEVELS.forEach(([, l, d], i) => { const ls = wrap(`${i18n(l)} : ${i18n(d)}`, W - fs * 1.4, fs * .64, 2); svg += `<rect x="0" y="${r1(y + fs * .1)}" width="${r1(fs * .7)}" height="${r1(fs * .7)}" fill="${cols[i]}" stroke="${INK}"/>`; ls.forEach((t, k) => { svg += T(fs, y + fs * .45 + k * fs * .78, t, {anchor: 'start', size: fs * .64}); }); y += ls.length * fs * .78 + fs * .35; });
        const n = LEVELS.map(([k]) => order.filter(x => x.r.l === k).length), sum = i18n('{n} sources : {a} originaux, {b} copies, {c} dérivés, {d} arbres.', {n: String(order.length), a: String(n[0]), b: String(n[1]), c: String(n[2]), d: String(n[3])});
        svg += sentence(W, y + fs * .5, sum, fs, 2);
        return {h: y + fs * 1.8, svg, legend: [], desc: sum};
    }
    const sampleSrc = () => ({o: {title: i18n('D’où viennent mes sources (exemple inventé)')}, rows: [
        ['Registre paroissial de Salers, 1740-1792', '', 'orig'], ['Double du registre au greffe', 'Registre paroissial de Salers, 1740-1792', 'copy'], ['Registre numérisé des archives', 'Double du registre au greffe', 'copy'],
        ['Relevé des baptêmes du cercle', 'Registre numérisé des archives', 'deriv'], ['Index des mariages', 'Registre numérisé des archives', 'deriv'], ['Arbre en ligne d’un cousin MAZAUD', 'Relevé des baptêmes du cercle', 'tree'],
        ['Minute du notaire, contrat MAZAUD × LACOMBE', '', 'orig'], ['Transcription du contrat', 'Minute du notaire, contrat MAZAUD × LACOMBE', 'deriv'], ['Livre de famille DURAND', 'Transcription du contrat', 'tree'], ['Souvenir d’Anne VALOMBRE', '', 'orig']]
        .map(([name, parent, level]) => ({name, parent, level}))});
    async function srcFrom(spec) {
        const r = await srv('p25sources'), list = (r.rows || []).map(x => ({name: str(x.title, 100), agency: str(x.agency, 80), level: srcLevel(x.title, x.type)})).filter(x => x.name);
        if (!list.length) throw nothing('Aucune source dans ta base.');
        const groups = new Map(); list.forEach(x => { const k = fold(x.agency) || '-'; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); });
        const rows = []; groups.forEach(L => { const first = l => L.find(x => x.level === l)?.name || '', o0 = first('orig'), c0 = first('copy'), d0 = first('deriv');
            L.forEach(x => rows.push({name: x.name, parent: x.level === 'copy' ? o0 : x.level === 'deriv' ? c0 || o0 : x.level === 'tree' ? d0 || c0 || o0 : '', level: x.level, note: x.agency})); });
        return {...spec, rows: rows.map(x => (x.parent === x.name ? {...x, parent: ''} : x)), o: {...(spec.o || {}), title: i18n('D’où viennent les sources de ma base')}};
    }

    /* ═════════ ⚖ Poids des indices (Bayes) ═════════ */
    const parseLR = v => { const s = String(v ?? '').replace(/\s/g, '').replace(',', '.'); let m; if ((m = /^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(s))) return +m[2] ? +m[1] / +m[2] : NaN; if ((m = /^[÷:](\d+(?:\.\d+)?)$/.exec(s))) return +m[1] ? 1 / +m[1] : NaN; const n = num(s.replace(/^[×x*]/i, '')); return n > 0 ? n : NaN; };
    /** a priori p (0 à 1), puis chaque rapport de vraisemblance : la probabilité après chaque indice */
    function bayes(prior, lrs) { const out = [prior]; let odds = prior >= 1 ? Infinity : prior / (1 - prior); lrs.forEach(l => { odds *= l; out.push(odds === Infinity ? 1 : odds / (1 + odds)); }); return out; }
    function bayesD(spec, W, fs) {
        const o = spec.o || {}, rows = rowsOf(spec).map(r => ({c: str(r.clue, 120), lr: parseLR(r.lr), note: str(r.note, 120)})).filter(r => r.c && ok(r.lr)), pr = clamp(ok(num(o.prior)) ? num(o.prior) / 100 : .5, .001, .999);
        if (!rows.length) return empty(W, fs, 'Ajoute des indices : ce que dit chacun et son rapport de vraisemblance (3 : trois fois plus probable si l’hypothèse est vraie ; 1/2 : deux fois moins).');
        const P = bayes(pr, rows.map(r => r.lr)), x0 = fs * .5, x1 = W - fs * .5, X = p => x0 + p * (x1 - x0), bh = fs * 1.2, rh = fs * 3.1, cUp = color(o.upColor, '#2e7d32'), cDn = color(o.downColor, '#b03a2e'), cB = color(o.barColor, '#1f4e79');
        let svg = '', y = fs * .3; const hyp = str(o.hyp, 140);
        if (hyp) { svg += T(W / 2, y + fs * .55, cut(i18n('Hypothèse : {h}', {h: hyp}), W - fs, fs * .82), {size: fs * .82, weight: 800}); y += fs * 1.5; }
        const steps = [{c: i18n('Au départ (a priori)'), lr: NaN}, ...rows];
        steps.forEach((s, i) => { const p = P[i], yy = y + i * rh, up = s.lr > 1, c = i === 0 ? cB : up ? cUp : s.lr < 1 ? cDn : MUTED;
            let g = `<g data-p25-step="${i}" data-p="${p.toFixed(6)}">` + T(x0, yy + fs * .5, cut(s.c, W * .66, fs * .7), {anchor: 'start', size: fs * .7, weight: 700})
                + T(x1, yy + fs * .5, (i ? (s.lr >= 1 ? '× ' + fmt(s.lr, 2) : '÷ ' + fmt(1 / s.lr, 2)) + ' → ' : '') + pctW(p), {anchor: 'end', size: fs * .7, weight: 800, fill: c})
                + framed(x0, yy + fs, x1 - x0, bh, '#ffffff') + `<rect x="${r1(x0)}" y="${r1(yy + fs)}" width="${r1(X(p) - x0)}" height="${r1(bh)}" fill="${c}" fill-opacity=".85"/>`;
            if (i) g += `<path d="M${pt(X(P[i - 1]), yy + fs - rh + bh)}V${r1(yy + fs + bh / 2)}H${r1(X(p))}" fill="none" stroke="${INK}" stroke-width="1.4" stroke-dasharray="3 2"/>`;
            if (s.note) g += T(x0, yy + fs * 2.6, cut(s.note, W - fs, fs * .58), {anchor: 'start', size: fs * .58, italic: true, fill: MUTED});
            svg += g + '</g>'; });
        y += steps.length * rh;
        [0, .25, .5, .75, 1].forEach(v => { svg += `<line x1="${r1(X(v))}" x2="${r1(X(v))}" y1="${r1(y - fs * .2)}" y2="${r1(y + 3)}" stroke="${INK}"/>` + T(X(v), y + fs * .7, fmt(v * 100, 0) + ' %', {size: fs * .6, fill: MUTED}); });
        y += fs * 1.6;
        const sum = i18n('De {a} au départ à {b} après {n} indices.', {a: pctW(pr), b: pctW(P.at(-1)), n: String(rows.length)});
        svg += T(W / 2, y, sum, {size: fs * .8, weight: 800}) + sentence(W, y + fs * 1.4, i18n('Une aide au raisonnement, pas une preuve : les rapports de vraisemblance sont des estimations à discuter, et des indices qui dépendent l’un de l’autre ne se multiplient pas.'), fs, 3);
        return {h: y + fs * 3.6, svg, legend: [{label: i18n('L’indice renforce l’hypothèse'), color: cUp}, {label: i18n('L’indice l’affaiblit'), color: cDn}], desc: sum};
    }
    /** ⚖ un doublon possible du Contrôle de la base (deux fiches qui se ressemblent) : « ce sont la même personne », au départ 1 chance sur 2,
     *  puis chaque point comparé (✓ : ×3, ? : ×1, ✗ : ÷3). Jamais un vivant ni une fiche confidentielle. n = 0 le plus ressemblant, 1 le suivant */
    async function bayesFrom(spec, key) {
        const [st, D] = await Promise.all([A().api('controle'), base()]), n = key === 'dup2' ? 1 : 0;
        const fine = id => { const p = D.byId.get(Number(id)); return p && !D.isLiving(p); };
        const dup = (Array.isArray(st?.alerts) ? st.alerts : []).filter(x => x.check === 'duplicate' && (x.people || []).length === 2 && x.people.every(fine) && Array.isArray(x.checks) && x.checks.length)
            .sort((a, b) => (Number(b.score) || 0) - (Number(a.score) || 0))[n];
        if (!dup) throw new Error(i18n(n ? 'Le Contrôle ne trouve pas de deuxième doublon possible dans ta base.' : 'Le Contrôle ne trouve aucun doublon possible dans ta base.'));
        const [a, b] = dup.people.map(id => D.nameOf(D.byId.get(Number(id)))), LR = {ok: '3', '?': '1', no: '1/3'};
        return {...spec, rows: dup.checks.map(([k, label]) => ({clue: String(label || ''), lr: LR[k] || '1', note: k === 'ok' ? i18n('pareil sur les deux fiches') : k === 'no' ? i18n('différent d’une fiche à l’autre') : i18n('inconnu ou proche')})),
            o: {...(spec.o || {}), hyp: i18n('{a} et {b} sont la même personne', {a, b}), prior: '50', title: i18n('{a} et {b} : une seule personne ?', {a, b})}};
    }
    const sampleBayes = () => ({o: {title: i18n('Jean MAZAUD, meunier, est-il le fils de Pierre ? (exemple inventé)'), hyp: i18n('Jean MAZAUD, meunier à Salers, est le fils de Pierre MAZAUD'), prior: '20'}, rows: [
        [i18n('Même prénom que le grand-père paternel'), '1.5', i18n('Une coutume fréquente, peu discriminante')], [i18n('Parrain : Jean LACOMBE, oncle maternel supposé'), '3', ''], [i18n('Âge au décès compatible (à 2 ans près)'), '2', ''],
        [i18n('Un autre Jean MAZAUD né la même année au village voisin'), '1/2', i18n('Un homonyme affaiblit l’hypothèse')], [i18n('Contrat de mariage : « fils de Pierre », témoin Anne DURAND'), '8', i18n('Un acte direct, mais rédigé 30 ans après')]]
        .map(([clue, lr, note]) => ({clue, lr, note}))});

    /* ═════════ 👥 📷 Réseaux de co-présence (cités dans un même acte, sur une même photo) ═════════ */
    const PAIR = '\u0001';
    /** les personnes (et leurs apparitions) et les paires (et combien de fois ensemble) */
    function coEdges(rows) {
        const nodes = new Map(), edges = new Map();
        rows.forEach(r => { const ppl = [...new Set(String(r?.people ?? '').split(/\s*;\s*/).map(s => str(s, 80)).filter(Boolean))].sort(); ppl.forEach(n => nodes.set(n, (nodes.get(n) || 0) + 1));
            for (let i = 0; i < ppl.length; i++) for (let j = i + 1; j < ppl.length; j++) { const k = ppl[i] + PAIR + ppl[j]; edges.set(k, (edges.get(k) || 0) + 1); } });
        return {nodes, edges};
    }
    /** une disposition par ressorts (Fruchterman-Reingold), toujours la même pour les mêmes données */
    function layout(names, E, w, h) {
        const n = names.length, idx = new Map(names.map((s, i) => [s, i])), P = names.map((_, i) => ({x: w / 2 + Math.cos(i / n * 2 * Math.PI) * w * .35, y: h / 2 + Math.sin(i / n * 2 * Math.PI) * h * .35}));
        const k = Math.sqrt(w * h / Math.max(1, n)) * .75, L = E.map(([a, b, c]) => [idx.get(a), idx.get(b), c]).filter(e => e[0] !== undefined && e[1] !== undefined);
        for (let it = 0, t = w / 8; it < 220; it++, t *= .985) {
            const D = P.map(() => ({x: 0, y: 0}));
            for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let dx = P[i].x - P[j].x, dy = P[i].y - P[j].y, d = Math.hypot(dx, dy) || .01; const f = k * k / d; dx /= d; dy /= d; D[i].x += dx * f; D[i].y += dy * f; D[j].x -= dx * f; D[j].y -= dy * f; }
            L.forEach(([i, j, c]) => { let dx = P[i].x - P[j].x, dy = P[i].y - P[j].y; const d = Math.hypot(dx, dy) || .01, f = d * d / k * Math.min(3, 1 + Math.log(c)); dx /= d; dy /= d; D[i].x -= dx * f; D[i].y -= dy * f; D[j].x += dx * f; D[j].y += dy * f; });
            P.forEach((p, i) => { const d = Math.hypot(D[i].x, D[i].y) || 1, m = Math.min(d, t); p.x = clamp(p.x + D[i].x / d * m + (w / 2 - p.x) * .01, 0, w); p.y = clamp(p.y + D[i].y / d * m + (h / 2 - p.y) * .01, 0, h); });
        }
        return P;
    }
    function coNet(spec, W, fs, what) {
        const o = spec.o || {}, {nodes, edges} = coEdges(rowsOf(spec)), minN = clamp(Math.round(num(o.min)) || 1, 1, 50);
        const E0 = [...edges.entries()].filter(([, c]) => c >= minN).map(([k, c]) => [...k.split(PAIR), c]);
        if (!E0.length) return empty(W, fs, what === 'photos' ? 'Ajoute des photos : le titre, l’année et les personnes qui y posent (séparées par « ; »).' : 'Ajoute des actes : l’acte, l’année et les personnes citées (séparées par « ; »).');
        const deg = new Map(); E0.forEach(([a, b, c]) => { deg.set(a, (deg.get(a) || 0) + c); deg.set(b, (deg.get(b) || 0) + c); });
        const names = [...deg.keys()].sort((a, b) => deg.get(b) - deg.get(a) || a.localeCompare(b)).slice(0, clamp(num(o.max) || 40, 3, 150)).sort(), keepN = new Set(names), E = E0.filter(([a, b]) => keepN.has(a) && keepN.has(b));
        const h = clamp(W * .75, 300, 760), m = fs * 3, P = layout(names, E, W - 2 * m, h - 2 * m), at = new Map(names.map((s, i) => [s, {x: P[i].x + m, y: P[i].y + m}])), cmax = Math.max(...E.map(e => e[2])), nmax = Math.max(...names.map(s => nodes.get(s)));
        const cE = color(o.edgeColor, '#7f8c99'), grp = s => (s.match(/\b[A-ZÀ-Ý][A-ZÀ-Ý' -]{2,}\b/u)?.[0] || s.split(' ').pop() || '').trim(), groups = [...new Set(names.map(grp))];
        let svg = '';
        E.sort((a, b) => a[2] - b[2]).forEach(([a, b, c]) => { const p = at.get(a), q = at.get(b); svg += `<line data-p25-edge="${esc(a)}|${esc(b)}" data-n="${c}" x1="${r1(p.x)}" y1="${r1(p.y)}" x2="${r1(q.x)}" y2="${r1(q.y)}" stroke="${cE}" stroke-opacity="${r2(.35 + .55 * c / cmax)}" stroke-width="${r2(.8 + 4 * c / cmax)}">${tip(i18n('{a} et {b} : {n} fois ensemble', {a, b, n: String(c)}))}</line>`; });
        names.forEach(s => { const p = at.get(s), r = 3 + 7 * Math.sqrt(nodes.get(s) / nmax), gi = groups.indexOf(grp(s));
            svg += `<g data-p25-node="${esc(s)}" data-n="${nodes.get(s)}">${tip(i18n('{p} : {n} fois', {p: s, n: String(nodes.get(s))}))}<circle cx="${r1(p.x)}" cy="${r1(p.y)}" r="${r1(r)}" fill="${pick(spec, gi)}" stroke="${INK}"/>` + T(p.x, p.y + r + fs * .5, cut(s, fs * 9, fs * .6), {size: fs * .6, weight: 700, extra: halo}) + '</g>'; });
        const best = E.slice().sort((a, b) => b[2] - a[2])[0], sum = i18n(what === 'photos' ? '{n} personnes, {e} paires qui posent ensemble ; le plus souvent : {a} et {b} ({c} photos).' : '{n} personnes, {e} paires citées ensemble ; le plus souvent : {a} et {b} ({c} actes).', {n: String(names.length), e: String(E.length), a: best[0], b: best[1], c: String(best[2])});
        svg += sentence(W, h + fs * .2, sum, fs, 2);
        return {h: h + fs * 1.6, svg, legend: groups.slice(0, 10).map((g, i) => ({label: g, color: pick(spec, i)})), desc: sum};
    }
    const cites = (spec, W, fs) => coNet(spec, W, fs, 'acts'), photos = (spec, W, fs) => coNet(spec, W, fs, 'photos');
    const CO = ['Jean MAZAUD', 'Marie LACOMBE', 'Pierre MAZAUD', 'Anne DURAND', 'Antoine LACOMBE', 'Jeanne VALOMBRE', 'Joseph DURAND', 'Louise VALOMBRE', 'François MAZAUD', 'Catherine DURAND'];
    const sampleCites = () => ({o: {title: i18n('Qui est cité avec qui dans les actes (exemple inventé)')}, rows: [[0, 1, 4, 6], [0, 2, 4], [2, 3, 6, 7], [1, 4, 5], [0, 4, 6], [3, 6, 9], [5, 7, 8], [2, 8, 0], [6, 9, 3], [1, 5, 7], [0, 1, 2], [4, 6, 0]]
        .map((L, i) => ({act: i18n(['Baptême', 'Mariage', 'Sépulture'][i % 3]), year: String(1760 + i * 4), people: L.map(x => CO[x]).join(' ; ')}))});
    const samplePhotos = () => ({o: {title: i18n('Qui pose avec qui sur les photos (exemple inventé)')}, rows: [[0, 1, 2], [2, 3], [0, 2, 4, 5], [5, 6, 7], [2, 3, 8], [1, 5], [0, 2], [6, 7, 9], [2, 4]]
        .map((L, i) => ({photo: i18n('Photo de famille {n}', {n: String(i + 1)}), year: String(1902 + i * 6), people: L.map(x => CO[x]).join(' ; ')}))});
    const citesFrom = async spec => { const r = await srv('p25cites'); if (!r.rows?.length) throw nothing('Aucun acte avec plusieurs personnes citées dans ta base (participants, témoins).'); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Qui est cité avec qui dans les actes de ma base')}}; };
    const photosFrom = async spec => { const r = await srv('p25photos'); if (!r.rows?.length) throw nothing('Aucune photo où plusieurs personnes sont identifiées dans ta base.'); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Qui pose avec qui sur les photos de ma base')}}; };

    /* ═════════ ✉ Correspondances en arcs ═════════ */
    function letters(spec, W, fs) {
        const o = spec.o || {}, L = rowsOf(spec).map(r => ({a: str(r.from, 80), b: str(r.to, 80), t: yearIn(r.date), title: str(r.title, 80)})).filter(r => r.a && r.b && ok(r.t) && r.a !== r.b).sort((x, y) => x.t - y.t);
        if (!L.length) return empty(W, fs, 'Ajoute des lettres : l’expéditeur, le destinataire, la date et le titre.');
        const first = new Map(); L.forEach(l => [l.a, l.b].forEach(p => { if (!first.has(p)) first.set(p, l.t); })); const ppl = [...first.keys()].slice(0, clamp(num(o.max) || 16, 2, 40)), yi = new Map(ppl.map((p, i) => [p, i]));
        const lw = Math.min(W * .3, fs * 9), x0 = lw + fs * .5, x1 = W - fs * 1.5, lh = fs * 2, lo = Math.floor(L[0].t), hi = Math.ceil(L.at(-1).t + .01), X = v => x0 + (v - lo) / ((hi - lo) || 1) * (x1 - x0), Y = i => fs * .8 + i * lh;
        let svg = '', n = 0;
        ppl.forEach((p, i) => { const k = L.filter(l => l.a === p).length, r = L.filter(l => l.b === p).length; svg += `<line x1="${r1(x0)}" x2="${r1(x1)}" y1="${r1(Y(i))}" y2="${r1(Y(i))}" stroke="${LINE}"/>` + T(lw, Y(i) - fs * .2, cut(p, lw - 4, fs * .68), {anchor: 'end', size: fs * .68, weight: 700, fill: pick(spec, i)}) + T(lw, Y(i) + fs * .5, i18n('{a} envoyées · {b} reçues', {a: String(k), b: String(r)}), {anchor: 'end', size: fs * .5, fill: MUTED}); });
        L.forEach(l => { if (!yi.has(l.a) || !yi.has(l.b)) return; const x = X(l.t), ya = Y(yi.get(l.a)), yb = Y(yi.get(l.b)), bend = Math.min(fs * 3, Math.abs(yb - ya) * .45 + fs * .5), c = pick(spec, yi.get(l.a)), dir = yb > ya ? 1 : -1;
            svg += `<g data-p25-letter="${n++}">${tip(`${l.a} → ${l.b} (${yw(Math.floor(l.t))})${l.title ? ' : ' + l.title : ''}`)}<path d="M${pt(x, ya)}C${pt(x + bend, ya)} ${pt(x + bend, yb)} ${pt(x, yb)}" fill="none" stroke="${c}" stroke-width="1.6" stroke-opacity=".85"/><path d="M${pt(x + 5, yb - dir * 4)}L${pt(x, yb)}L${pt(x + 6, yb + dir * 2)}" fill="none" stroke="${c}" stroke-width="1.6"/><circle cx="${r1(x)}" cy="${r1(ya)}" r="2.6" fill="${c}"/></g>`; });
        const yb = Y(ppl.length - 1) + fs * 1.2; svg += axisX(lo, hi, x0, x1, yb, fs, yw).svg;
        const sum = i18n('{n} lettres entre {p} correspondants, de {a} à {b}.', {n: String(L.length), p: String(ppl.length), a: yw(lo), b: yw(Math.floor(L.at(-1).t))});
        svg += sentence(W, yb + fs * 2.3, sum, fs, 2);
        return {h: yb + fs * 3.5, svg, legend: [], desc: sum};
    }
    const sampleLetters = () => ({o: {title: i18n('Les lettres de la famille, d’une personne à l’autre (exemple inventé)')}, rows: [
        ['Jean MAZAUD', 'Marie LACOMBE', '1912-03-04', 'Nouvelles de Paris'], ['Marie LACOMBE', 'Jean MAZAUD', '1912-04-11', 'Réponse'], ['Jean MAZAUD', 'Pierre MAZAUD', '1913-01-20', 'Le travail au chantier'], ['Anne DURAND', 'Marie LACOMBE', '1914-08-09', 'Le départ'],
        ['Pierre MAZAUD', 'Jean MAZAUD', '1914-09-15', 'Du front'], ['Pierre MAZAUD', 'Anne DURAND', '1915-02-02', 'Du front'], ['Marie LACOMBE', 'Pierre MAZAUD', '1915-05-30', 'Le colis'], ['Louise VALOMBRE', 'Anne DURAND', '1916-11-12', 'Les vendanges'],
        ['Pierre MAZAUD', 'Marie LACOMBE', '1917-03-01', 'Permission'], ['Jean MAZAUD', 'Louise VALOMBRE', '1918-11-12', 'Enfin'], ['Anne DURAND', 'Louise VALOMBRE', '1919-06-24', 'Le mariage']].map(([from, to, date, title]) => ({from, to, date, title: i18n(title)}))});
    const lettersFrom = async spec => { const r = await srv('p25letters'); if (!r.rows?.length) throw nothing('Aucune correspondance datée dans tes documents (une sorte de correspondance, des correspondants et une date).'); return {...spec, rows: r.rows, o: {...(spec.o || {}), title: i18n('Les correspondances de ma base')}}; };

    /* ═════════ 🧬 Qui faire tester en ADN ? ═════════ */
    const TESTS = [['at', 'Autosomal'], ['Y', 'Y (de père en fils)'], ['mt', 'Mitochondrial (de mère en fille)']];
    /** la chance de voir une correspondance autosomale selon le nombre de méioses entre les deux testeurs */
    const pAuto = d => (d <= 6 ? 1 : ({7: .99, 8: .9, 9: .8, 10: .5, 11: .35, 12: .2, 13: .1})[d] ?? .05);
    const pOf = (test, d) => (test === 'Y' || test === 'mt' ? .95 : pAuto(Math.round(d)));
    /** pour chaque place : sa chance de correspondre sous chaque hypothèse, et ce qu'elle départage (0 à 1) */
    function discrim(spec) {
        const H = rowsOf(spec, 'hyps', 20).map(r => str(r.name, 100)).filter(Boolean), out = [];
        rowsOf(spec, 'rows', 200).forEach(r => { const pos = str(r.position, 140), test = TESTS.some(t => t[0] === r.test) ? r.test : 'at', d0 = num(r.meioses); if (!pos) return;
            const m = new Map(); String(r.matches || '').split(/\s*;\s*/).filter(Boolean).forEach(s => { const x = /^(.*?)(?::\s*(\d+))?$/.exec(s.trim()); if (x) m.set(fold(x[1]), ok(+x[2]) ? +x[2] : d0); });
            const p = H.map(h => (m.has(fold(h)) ? pOf(test, ok(m.get(fold(h))) ? m.get(fold(h)) : 8) : 0)); let s = 0, n = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { s += Math.abs(p[i] - p[j]); n++; }
            out.push({pos, test, p, score: n ? s / n : 0}); });
        return {H, list: out.sort((a, b) => b.score - a.score)};
    }
    function dnatest(spec, W, fs) {
        const o = spec.o || {}, {H, list} = discrim(spec);
        if (H.length < 2 || !list.length) return empty(W, fs, 'Ajoute au moins deux hypothèses, puis des places à tester : qui, quel test, et sous quelles hypothèses on attend une correspondance.');
        const mw = Math.min(W * .4, H.length * fs * 2.2), lw = W - mw - fs, cw = mw / H.length, rh = fs * 2.3, hh = fs * (W < 560 ? 5 : 3.6), cB = color(o.barColor, '#1f4e79'), cD = color(o.dotColor, '#b03a2e');
        let svg = T(0, hh - fs * .4, i18n('Ce que chaque test départage'), {anchor: 'start', size: fs * .74, weight: 800}), y = hh;
        H.forEach((h, j) => { svg += T(lw + fs + j * cw + cw / 2, hh - 6, cut(h, hh * 1.5, fs * .6), {anchor: 'start', size: fs * .6, weight: 700, rotate: -55}); });
        list.slice(0, clamp(num(o.max) || 20, 1, 100)).forEach((r, i) => { const yy = y + i * rh;
            let g = `<g data-p25-pos="${i}" data-score="${r2(r.score)}">${tip(`${r.pos} (${i18n(TESTS.find(t => t[0] === r.test)[1])}) : ${pctW(r.score)}`)}` + T(0, yy + fs * .5, cut(r.pos, lw - 4, fs * .64), {anchor: 'start', size: fs * .64, weight: 700})
                + framed(0, yy + fs * .95, (lw - fs * 3.2) * r.score, fs * .7, cB) + T(lw - 4, yy + fs * 1.3, pctW(r.score), {anchor: 'end', size: fs * .6, weight: 700}) + T(0, yy + fs * 2, i18n(TESTS.find(t => t[0] === r.test)[1]), {anchor: 'start', size: fs * .5, fill: MUTED});
            r.p.forEach((p, j) => { const cx = lw + fs + j * cw + cw / 2, cy = yy + rh / 2; g += p ? `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(2 + p * Math.min(cw * .38, fs * .55))}" fill="${cD}" fill-opacity="${r2(.3 + .7 * p)}"/>` : `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="2" fill="none" stroke="${MUTED}"/>`; });
            svg += g + '</g>'; });
        y += Math.min(list.length, clamp(num(o.max) || 20, 1, 100)) * rh + fs * .4;
        const sum = i18n('{n} places classées : en tête, celles dont le résultat changerait le plus d’une hypothèse à l’autre.', {n: String(list.length)});
        svg += sentence(W, y + fs * .3, sum, fs, 2) + sentence(W, y + fs * 1.9, i18n('Ce sont des places dans l’arbre, jamais des personnes vivantes nommées : à toi de voir, avec la famille, qui accepterait de tester.'), fs, 2);
        return {h: y + fs * 3.4, svg, legend: [{label: i18n('Pouvoir de départager'), color: cB}, {label: i18n('Correspondance attendue (taille : sa chance)'), color: cD}], desc: sum};
    }
    const sampleDna = () => ({o: {title: i18n('Qui est le père de Marie VALOMBRE ? Qui faire tester (exemple inventé)')}, hyps: [{name: 'Jean MAZAUD'}, {name: 'Pierre LACOMBE'}, {name: 'Antoine MAZAUD'}],
        rows: [[i18n('Un descendant de {n} de père en fils', {n: 'Jean MAZAUD'}), 'Y', '9', 'Jean MAZAUD ; Antoine MAZAUD'], [i18n('Un descendant de {n} par un autre enfant ({c})', {n: 'Jean MAZAUD', c: 'Louis MAZAUD'}), 'at', '8', 'Jean MAZAUD ; Antoine MAZAUD:10'],
            [i18n('Un descendant de {n} par un autre enfant ({c})', {n: 'Pierre LACOMBE', c: 'Anne LACOMBE'}), 'at', '8', 'Pierre LACOMBE'], [i18n('Un descendant de {n} de père en fils', {n: 'Pierre LACOMBE'}), 'Y', '9', 'Pierre LACOMBE'],
            [i18n('Un descendant de {n} par un autre enfant', {n: 'Antoine MAZAUD'}), 'at', '10', 'Antoine MAZAUD ; Jean MAZAUD:12'], [i18n('Un descendant de {n} par les femmes', {n: 'Anne DURAND'}), 'mt', '9', '']].map(([position, test, meioses, matches]) => ({position, test, meioses, matches}))});
    /** de deux personnes de la base : leur ancêtre commun le plus proche (jusqu'à 5 générations) → [a, b] générations au-dessus de chacune */
    function lca(D, x, y) { const up = id => { const m = new Map([[id, 0]]); let f = [id]; for (let g = 1; g <= 5; g++) { const n = []; f.forEach(i => { const p = D.byId.get(i); [p?.fa, p?.mo].forEach(q => { if (q && !m.has(q)) { m.set(q, g); n.push(q); } }); }); f = n; } return m; };
        const A0 = up(x), B0 = up(y); let best = null; A0.forEach((a, id) => { if (B0.has(id) && (!best || a + B0.get(id) < best[0] + best[1])) best = [a, B0.get(id)]; }); return best; }
    const line = (D, id, k) => { const s = new Set(); let p = D.byId.get(id); for (let g = 0; p && g < 8; g++) { s.add(p.id); p = D.byId.get(p[k]); } return s; };
    async function dnaFrom(spec) {
        const {D} = await fam(), r = await srv('p25dna'), byName = new Map(); D.people.forEach(p => { if (!D.isLiving(p)) byName.set(fold(D.nameOf(p)), p); });
        const now = 1990, gen = by => Math.max(1, Math.round((now - by) / 30));
        for (const h of r.hyps || []) {
            const S = D.byId.get(h.subject); if (!S || D.isLiving(S)) continue;
            const C0 = (h.candidates || []).map(c => { const p = (c.id && D.byId.get(c.id)) || byName.get(fold(c.label)); return p && !D.isLiving(p) ? {p, label: D.nameOf(p)} : null; }).filter(Boolean);
            const C = C0.filter((c, i) => C0.findIndex(x => x.p.id === c.p.id) === i); if (C.length < 2) continue;
            const m = gen(ok(S.by) ? S.by : 1880), rows = [];
            C.forEach(c => { const k = gen(ok(c.p.by) ? c.p.by : (ok(S.by) ? S.by - 30 : 1850)), d0 = k + 1 + m;
                const matchAt = () => C.map(o2 => { if (o2.p.id === c.p.id) return `${o2.label}:${d0}`; const l = lca(D, c.p.id, o2.p.id); return l ? `${o2.label}:${k + l[0] + l[1] + 1 + m}` : ''; }).filter(Boolean).join(' ; ');
                const kids = (D.kids.get(c.p.id) || []).map(x => D.byId.get(x)).filter(x => x && x.id !== S.id).slice(0, 3);
                if (kids.length) kids.forEach(x => rows.push({position: D.isLiving(x) ? i18n('Un descendant de {n} par un autre enfant', {n: c.label}) : i18n('Un descendant de {n} par un autre enfant ({c})', {n: c.label, c: D.nameOf(x)}), test: 'at', meioses: String(d0), matches: matchAt()}));
                else rows.push({position: i18n('Un descendant de {n} par un autre enfant', {n: c.label}), test: 'at', meioses: String(d0), matches: matchAt()});
                if (c.p.g === 'm' && S.g === 'm') { const pl = line(D, c.p.id, 'fa'); rows.push({position: i18n('Un descendant de {n} de père en fils', {n: c.label}), test: 'Y', meioses: String(d0), matches: C.filter(o2 => [...line(D, o2.p.id, 'fa')].some(x => pl.has(x))).map(o2 => o2.label).join(' ; ')}); }
                if (c.p.g === 'f') { const ml = line(D, c.p.id, 'mo'); rows.push({position: i18n('Un descendant de {n} par les femmes', {n: c.label}), test: 'mt', meioses: String(d0), matches: C.filter(o2 => [...line(D, o2.p.id, 'mo')].some(x => ml.has(x))).map(o2 => o2.label).join(' ; ')}); } });
            return {...spec, hyps: C.map(c => ({name: c.label})), rows, o: {...(spec.o || {}), title: i18n('Qui faire tester pour : {h}', {h: str(h.title, 90) || D.nameOf(S)})}};
        }
        throw nothing('Aucune hypothèse ouverte avec au moins deux réponses possibles retrouvées dans l’arbre (Ma recherche → Hypothèses).');
    }

    /* ═════════ 🔤 Terminaisons des noms de lieux ═════════ */
    const SUF0 = [['-ac', 'domaine gallo-romain (sud)'], ['-y', 'domaine gallo-romain (nord)'], ['-ville', 'domaine du Moyen Âge'], ['-court', 'domaine franc'], ['-heim', 'village germanique'], ['-ange', 'village germanique (-ingen)'], ['-ières', 'lieu planté ou exploité']];
    const LEAD = new Set(['saint', 'sainte', 'st', 'ste', 'le', 'la', 'les', 'l', 'notre', 'dame']);
    /** le mot principal d'un nom de lieu : « Ivry-sur-Seine » → « ivry », « Les Bruyères » → « bruyeres » */
    const mainWord = s => { const w = fold(String(s ?? '').replace(/\s*\(.*\)\s*$/, '')).replace(/[’']/g, ' ').split(/[\s-]+/).filter(Boolean); return w.find(x => !LEAD.has(x)) || w[0] || ''; };
    /** la terminaison reconnue (la plus longue) parmi les motifs ; '' sinon */
    function suffixOf(name, pats) { const w = mainWord(name); let best = ''; pats.forEach(p => { const k = fold(p).replace(/^[-–]/, ''); if (k && w.length > k.length + 1 && w.endsWith(k) && k.length > fold(best).replace(/^-/, '').length) best = p; }); return best; }
    const patsOf = spec => { const P = rowsOf(spec, 'patterns', 40).map(r => [str(r.suffix, 20), str(r.label, 80)]).filter(r => r[0]); return P.length ? P : SUF0.map(([a, b]) => [a, i18n(b)]); };
    function suffix(spec, W, fs) {
        const o = spec.o || {}, pats = patsOf(spec), all = o.src === 'fr';
        if (all) { const w = GC()?.needBases?.(spec, W, ['fr-communes']); if (w) return w; }
        const pts = all ? (GC()?.loaded?.('fr-communes')?.zones || []).filter(z => !z.outre).map(z => ({name: z.name, lon: z.label[0], lat: z.label[1]})) : rowsOf(spec, 'rows', 40000).map(r => ({name: str(r.name, 80), lat: num(r.lat), lon: num(r.lon)})).filter(p => p.name && ok(p.lat) && ok(p.lon) && Math.abs(p.lat) <= 90);
        if (!pts.length) return empty(W, fs, 'Ajoute des lieux (le nom, la latitude, la longitude) ou choisis « toutes les communes de France » ; les terminaisons se changent dans le second tableau.');
        const bg = o.bg !== false && GC()?.needBases ? GC().needBases(spec, W, ['fr-departements']) : null; if (bg) return bg;
        const hit = pts.map(p => ({...p, s: suffixOf(p.name, pats.map(x => x[0]))})), shown = o.others ? hit : hit.filter(p => p.s);
        const B = [Math.min(...pts.map(p => p.lon)), Math.min(...pts.map(p => p.lat)), Math.max(...pts.map(p => p.lon)), Math.max(...pts.map(p => p.lat))], pad = .4, b = [B[0] - pad, B[1] - pad, B[2] + pad, B[3] + pad];
        const cl = Math.cos((b[1] + b[3]) / 2 * RAD), sx = W / ((b[2] - b[0]) * cl), h = Math.min((b[3] - b[1]) * sx, W * 1.2), sy = h / (b[3] - b[1]), P = (lon, lat) => [(lon - b[0]) * cl * sx, (b[3] - lat) * sy];
        const clip = uid('p25suf'); let svg = `<defs><clipPath id="${clip}"><rect width="${r1(W)}" height="${r1(h)}"/></clipPath></defs><g clip-path="url(#${clip})"><rect width="${r1(W)}" height="${r1(h)}" fill="${color(o.seaColor, '#eef2f6')}"/>`;
        const dep = GC()?.loaded?.('fr-departements'); if (dep?.zones && o.bg !== false) { let d = ''; dep.zones.forEach(z => { if (z.bbox[2] < b[0] || z.bbox[0] > b[2] || z.bbox[3] < b[1] || z.bbox[1] > b[3]) return; z.polys.forEach(pp => pp.forEach(rg => { let s = ''; for (let i = 0; i < rg.length; i += 2) { const [x, y] = P(rg[i], rg[i + 1]); s += (i ? 'L' : 'M') + pt(x, y); } d += s + 'Z'; })); }); svg += `<path d="${d}" fill="${color(o.landColor, '#f4f1ea')}" stroke="#c9c6bd" stroke-width=".6"/>`; }
        const cnt = new Map(); hit.forEach(p => { if (p.s) cnt.set(p.s, (cnt.get(p.s) || 0) + 1); });
        const ci = s => pats.findIndex(x => x[0] === s), r = all ? clamp(W / 600, .9, 2) : clamp(W / 160, 2.5, 5), lab = o.labels !== false && !all && shown.length <= 80;
        shown.forEach((p, i) => { const [x, y] = P(p.lon, p.lat), c = p.s ? pick(spec, ci(p.s)) : '#b0b0b0'; svg += all ? `<rect data-p25-suf="${esc(p.s)}" x="${r1(x - r)}" y="${r1(y - r)}" width="${r1(2 * r)}" height="${r1(2 * r)}" fill="${c}"/>` : `<g data-p25-suf="${esc(p.s)}" data-i="${i}">${tip(`${p.name}${p.s ? ' : ' + p.s : ''}`)}<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(r)}" fill="${c}" stroke="${INK}" stroke-width=".6"/>${lab ? T(x + r + 2, y, cut(p.name, fs * 7, fs * .58), {anchor: 'start', size: fs * .58, extra: halo}) : ''}</g>`; });
        svg += `</g><rect width="${r1(W)}" height="${r1(h)}" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
        const sum = i18n('{n} lieux sur {t} finissent par une des terminaisons choisies.', {n: String(hit.filter(p => p.s).length), t: String(hit.length)});
        svg += sentence(W, h + fs * .9, sum, fs, 2);
        return {h: h + fs * 2.2, svg, legend: pats.map((p, i) => ({label: `${p[0]} (${cnt.get(p[0]) || 0})${p[1] ? ' — ' + p[1] : ''}`, color: pick(spec, i)})), desc: sum};
    }
    const SUFP = [['Aurillac', 44.93, 2.44], ['Figeac', 44.61, 2.03], ['Gaillac', 43.92, 1.89], ['Bergerac', 44.85, .48], ['Cognac', 45.69, -.33], ['Massiac', 45.25, 3.2], ['Mauriac', 45.22, 2.33], ['Moissac', 44.1, 1.08], ['Thionville', 49.38, 6.11], ['Abbeville', 50.11, 1.83], ['Deauville', 49.36, .07], ['Granville', 48.83, -1.57],
        ['Harcourt', 49.17, .79], ['Liancourt', 49.33, 2.47], ['Molsheim', 48.54, 7.49], ['Bischheim', 48.61, 7.76], ['Hagondange', 49.25, 6.15], ['Florange', 49.32, 6.12], ['Hayange', 49.32, 6.06], ['Morhange', 48.92, 6.64], ['Ivry-sur-Seine', 48.81, 2.38], ['Vitry-sur-Seine', 48.79, 2.39], ['Orly', 48.74, 2.38], ['Clichy', 48.9, 2.31],
        ['Juvisy-sur-Orge', 48.69, 2.38], ['Sully-sur-Loire', 47.77, 2.37], ['Fougères', 48.35, -1.2], ['Chamalières', 45.77, 3.07], ['Salers', 45.14, 2.49], ['Murat', 45.11, 2.87], ['Saint-Flour', 45.03, 3.09], ['Rodez', 44.35, 2.57], ['Albi', 43.93, 2.15], ['Colmar', 48.08, 7.35], ['Haguenau', 48.82, 7.79], ['Lannion', 48.73, -3.46], ['Pontivy', 48.07, -2.96], ['Saverne', 48.74, 7.36]];
    const sampleSuffix = () => ({o: {title: i18n('Les terminaisons des noms de lieux (exemple inventé)')}, patterns: SUF0.map(([suffix, label]) => ({suffix, label: i18n(label)})), rows: SUFP.map(([name, lat, lon]) => ({name, lat: String(lat), lon: String(lon)}))});
    async function suffixFrom(spec, key) {
        if (key === 'fr') return {...spec, rows: [], o: {...(spec.o || {}), src: 'fr', title: i18n('Les terminaisons des noms des communes de France')}};
        const {D, P} = await fam(), m = new Map(); P.forEach(p => [p.bp, p.dp].forEach(id => { const ll = id && D.ll(id); if (ll && !m.has(id)) m.set(id, {name: D.placeName(id).split(',')[0], lat: String(ll[0]), lon: String(ll[1])}); }));
        if (!m.size) throw nothing('Aucun lieu placé sur la carte (latitude, longitude) dans ta base.');
        return {...spec, rows: [...m.values()], o: {...(spec.o || {}), src: '', title: i18n('Les terminaisons des noms des lieux de ma famille')}};
    }

    /* ═════════ 📐 Deux lieux à la même échelle ═════════ */
    const LEVELS2 = [['fr-departements', 'Départements (France)'], ['fr-communes', 'Communes (France)'], ['fr-regions', 'Régions (France)'], ['monde-110m', 'Pays du monde'], ['table', 'Mes contours (tableau)']];
    function zoneByName(B, s) {
        const n = fold(s).replace(/\s*\(.*\)$/, ''), par = /\(([^)]+)\)\s*$/.exec(s || '')?.[1]; if (!n || !B?.zones) return null;
        const L = B.zones.filter(z => fold(z.name) === n || z.id === String(s).trim() || (z.alt || []).some(a => fold(a) === n)); return (par && L.find(z => z.parent === par || fold(z.parent) === fold(par))) || L.find(z => !z.outre) || L[0] || null;
    }
    /** les anneaux d'un contour en [lon, lat] */
    const ringsOf = z => z.polys.flatMap(pp => pp.slice(0, 1).map(rg => { const out = []; for (let i = 0; i < rg.length; i += 2) out.push([rg[i], rg[i + 1]]); return out; }));
    /** projection locale autour du centre : km (x vers l'est, y vers le sud) */
    function toKm(rings) {
        const all = rings.flat(), lon0 = (Math.min(...all.map(p => p[0])) + Math.max(...all.map(p => p[0]))) / 2, lat0 = (Math.min(...all.map(p => p[1])) + Math.max(...all.map(p => p[1]))) / 2, cl = Math.cos(lat0 * RAD);
        const R2 = rings.map(rg => rg.map(([lon, lat]) => [(lon - lon0) * cl * KM_DEG, (lat0 - lat) * KM_DEG])), xs = R2.flat().map(p => p[0]), ys = R2.flat().map(p => p[1]);
        const area = R2.reduce((s, rg) => { let a = 0; for (let i = 0; i < rg.length; i++) { const p = rg[i], q = rg[(i + 1) % rg.length]; a += p[0] * q[1] - q[0] * p[1]; } return s + Math.abs(a) / 2; }, 0);
        return {rings: R2, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys), x0: Math.min(...xs), y0: Math.min(...ys), area};
    }
    function samescale(spec, W, fs) {
        const o = spec.o || {}, lev = LEVELS2.some(l => l[0] === o.level) ? o.level : 'fr-departements', names = [str(o.a, 80), str(o.b, 80)];
        let shapes = [];
        if (lev === 'table') { const by = new Map(); rowsOf(spec, 'rows', 20000).forEach(r => { const s = str(r.shape, 60), la = num(r.lat), lo = num(r.lon); if (!s || !ok(la) || !ok(lo)) return; if (!by.has(s)) by.set(s, []); by.get(s).push([lo, la]); }); shapes = [...by.entries()].filter(([, v]) => v.length >= 3).slice(0, 2).map(([n, v]) => ({name: n, rings: [v]})); }
        else { if (!names[0] || !names[1]) return empty(W, fs, 'Ajoute les deux lieux à comparer (dans les réglages : le premier et le second), ou dessine tes contours dans le tableau.');
            const w = GC()?.needBases?.(spec, W, [lev]); if (w) return w; const B = GC()?.loaded?.(lev); shapes = names.map(n => { const z = zoneByName(B, n); return z ? {name: z.name, rings: ringsOf(z)} : null; }).filter(Boolean); }
        if (shapes.length < 2) return empty(W, fs, 'Ajoute deux contours à comparer : deux noms de la liste choisie (vérifie l’orthographe), ou deux formes dans le tableau.');
        const S = shapes.map(s => ({...s, ...toKm(s.rings)})), H = clamp(W * .72, 260, 620), m = fs * 1.5, kpx = Math.min((W - 2 * m) / Math.max(...S.map(s => s.w)), (H - 2 * m - fs * 2) / Math.max(...S.map(s => s.h))), kmpx = 1 / kpx;
        const dx = clamp(num(o.dx) || 0, -1, 1) * W, dy = clamp(num(o.dy) || 0, -1, 1) * H, cols = [color(o.aColor, '#1f4e79'), color(o.bColor, '#b03a2e')];
        let svg = `<rect width="${r1(W)}" height="${r1(H)}" fill="#ffffff" stroke="${INK}"/>`;
        S.forEach((s, i) => { const cx = W / 2 + (i ? dx : 0), cy = H / 2 - fs + (i ? dy : 0), ox = cx - (s.x0 + s.w / 2) * kpx, oy = cy - (s.y0 + s.h / 2) * kpx;
            const d = s.rings.map(rg => 'M' + rg.map(([x, y]) => pt(ox + x * kpx, oy + y * kpx)).join('L') + 'Z').join('');
            svg += `<g data-p25-shape="${i}" data-kmpx="${kmpx.toPrecision(8)}" data-wkm="${r2(s.w)}" data-wpx="${r2(s.w * kpx)}"${i ? ' data-p25-drag="1" style="cursor:move"' : ''}>${tip(`${s.name} : ${fmt(s.area, 0)} km²`)}<path d="${d}" fill="${cols[i]}" fill-opacity="${i ? .35 : .22}" stroke="${cols[i]}" stroke-width="2" fill-rule="evenodd"/></g>`; });
        const nice = ticks(0, (W * .3) * kmpx, 3).ticks.filter(v => v > 0).pop() || 1, bw = nice * kpx, by = H - fs * 1.1;
        svg += `<g data-p25-scale="${nice}"><path d="M${pt(m, by)}h${r1(bw)}" stroke="${INK}" stroke-width="3"/><path d="M${pt(m, by - 4)}v8M${pt(m + bw, by - 4)}v8" stroke="${INK}" stroke-width="1.4"/>` + T(m + bw / 2, by - fs * .55, i18n('{n} km', {n: fmt(nice, nice < 10 ? 1 : 0)}), {size: fs * .66, weight: 700}) + '</g>';
        const sum = i18n('{a} : {x} km² ; {b} : {y} km² — à la même échelle ({k} km pour 100 px). Glisse le second contour pour les superposer.', {a: S[0].name, x: fmt(S[0].area, 0), b: S[1].name, y: fmt(S[1].area, 0), k: fmt(kmpx * 100, 1)});
        svg += sentence(W, H + fs * 1, sum, fs, 3);
        return {h: H + fs * 3, svg, legend: S.map((s, i) => ({label: `${s.name} (${fmt(s.area, 0)} km²)`, color: cols[i]})), desc: sum};
    }
    function scaleAfter(prev, api) {
        if (!prev?.addEventListener || prev.closest?.('.h-dg-mini')) return; const st = prev._p25s || (prev._p25s = {}); st.api = api; if (st.bound) return; st.bound = true;
        prev.addEventListener('pointerdown', e => { const g = e.target.closest?.('[data-p25-drag]'); if (!g || e.button !== 0) return; const svg = g.ownerSVGElement, rc = svg.getBoundingClientRect(), vb = svg.viewBox?.baseVal;
            st.d = {g, x: e.clientX, y: e.clientY, k: vb && rc.width ? vb.width / rc.width : 1, W: vb?.width || 800, H: +(svg.querySelector('rect')?.getAttribute('height')) || 400, o: st.api.spec().o || {}}; try { prev.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
        prev.addEventListener('pointermove', e => { const d = st.d; if (!d) return; d.mx = (e.clientX - d.x) * d.k; d.my = (e.clientY - d.y) * d.k; d.g.setAttribute('transform', `translate(${r1(d.mx)} ${r1(d.my)})`); });
        const up = () => { const d = st.d; if (!d) return; st.d = null; if (kiosk() || !d.mx && !d.my) return; st.api?.set?.({dx: String(r2((num(d.o.dx) || 0) + (d.mx || 0) / d.W)), dy: String(r2((num(d.o.dy) || 0) + (d.my || 0) / d.H))}); };
        prev.addEventListener('pointerup', up); prev.addEventListener('pointercancel', up);
    }
    const sampleScale = () => ({o: {title: i18n('Le Cantal et Paris, à la même échelle (exemple inventé)'), level: 'fr-departements', a: 'Cantal', b: 'Paris'}, rows: []});
    async function scaleFrom(spec) {
        const {D, P} = await fam(), c = new Map(); P.forEach(p => { if (p.bp) c.set(p.bp, (c.get(p.bp) || 0) + 1); }); const top = [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([id]) => D.placeName(id).split(',')[0].trim()).filter(Boolean);
        if (top.length < 2) throw nothing('Il faut au moins deux lieux de naissance dans ta base.');
        return {...spec, o: {...(spec.o || {}), level: 'fr-communes', a: top[0], b: top[1], dx: '', dy: '', title: i18n('{a} et {b}, à la même échelle', {a: top[0], b: top[1]})}};
    }

    /* ═════════ 🛣 Carte-ruban d'un trajet ═════════ */
    const gcKm = (a, b) => { const x = Math.sin((b[0] - a[0]) * RAD / 2) ** 2 + Math.cos(a[0] * RAD) * Math.cos(b[0] * RAD) * Math.sin((b[1] - a[1]) * RAD / 2) ** 2; return 2 * 6371.0088 * Math.asin(Math.sqrt(Math.min(1, x))); };
    function stripStops(spec) {
        const rows = rowsOf(spec).map(r => ({n: str(r.place, 60), lat: num(r.lat), lon: num(r.lon), km: num(r.km), side: r.side === 'l' || r.side === 'r' ? r.side : '', note: str(r.note, 60)})).filter(r => r.n);
        const main = rows.filter(r => !r.side); let acc = 0;
        main.forEach((r, i) => { if (!ok(r.km)) { const p = main[i - 1]; if (i && p && ok(p.lat) && ok(r.lat)) acc = (ok(p.km) ? p.km : acc) + gcKm([p.lat, p.lon], [r.lat, r.lon]); r.km = i ? acc : 0; } else acc = r.km; });
        rows.filter(r => r.side && !ok(r.km)).forEach(r => { const near = ok(r.lat) ? main.filter(x => ok(x.lat)).sort((a, b) => gcKm([a.lat, a.lon], [r.lat, r.lon]) - gcKm([b.lat, b.lon], [r.lat, r.lon]))[0] : null; r.km = near ? near.km : 0; r.off = near ? gcKm([near.lat, near.lon], [r.lat, r.lon]) : NaN; });
        return {main: main.filter(r => ok(r.km)).sort((a, b) => a.km - b.km), side: rows.filter(r => r.side && ok(r.km))};
    }
    function strip(spec, W, fs) {
        const o = spec.o || {}, {main, side} = stripStops(spec);
        if (main.length < 2) return empty(W, fs, 'Ajoute au moins deux étapes du trajet (le lieu, et sa latitude et sa longitude ou les kilomètres depuis le départ) ; les lieux à côté de la route en plus.');
        const tot = main.at(-1).km, n = clamp(Math.round(num(o.strips)) || (W < 560 ? 4 : 3), 1, 8), per = tot / n || 1, x0 = fs * .8, x1 = W - fs * .8, bh = fs * 1.6, sh = fs * 6.4, cR = color(o.roadColor, '#7a2e1d'), cB = color(o.ribbonColor, '#f3ead6'), step = ticks(0, per, 4).ticks[1] || per / 4;
        let svg = '';
        for (let s = 0; s < n; s++) { const a = s * per, b = (s + 1) * per, yc = fs * 2.6 + s * sh, X = k => x0 + (k - a) / per * (x1 - x0);
            svg += `<g data-p25-strip="${s}"><rect x="${r1(x0 - 4)}" y="${r1(yc - bh / 2 - 4)}" width="${r1(x1 - x0 + 8)}" height="${r1(bh + 8)}" fill="none" stroke="${INK}" stroke-width=".8"/>${framed(x0, yc - bh / 2, x1 - x0, bh, cB)}<line x1="${r1(x0)}" x2="${r1(x1)}" y1="${r1(yc)}" y2="${r1(yc)}" stroke="${cR}" stroke-width="3"/>`;
            for (let k = Math.ceil(a / step) * step; k <= b + 1e-6; k += step) svg += `<line x1="${r1(X(k))}" x2="${r1(X(k))}" y1="${r1(yc + bh / 2)}" y2="${r1(yc + bh / 2 - 4)}" stroke="${INK}"/>` + T(X(k), yc + bh / 2 + fs * .55, fmt(k, 0), {size: fs * .5, fill: MUTED});
            main.filter(r => r.km >= a - 1e-6 && (r.km < b - 1e-6 || s === n - 1)).forEach((r, i) => { const x = X(r.km); svg += `<g data-p25-stage="${esc(r.n)}" data-km="${r1(r.km)}">${tip(`${r.n} : ${fmt(r.km, 0)} km${r.note ? ' — ' + r.note : ''}`)}<rect x="${r1(x - 4)}" y="${r1(yc - 4)}" width="8" height="8" fill="${INK}"/>` + T(x, yc - bh / 2 - fs * (.5 + (i % 2) * .75), cut(r.n, fs * 8, fs * .66), {size: fs * .66, weight: 800}) + '</g>'; });
            side.filter(r => r.km >= a - 1e-6 && (r.km < b - 1e-6 || s === n - 1)).forEach(r => { const x = X(r.km), up = r.side === 'l', y2 = up ? yc - bh / 2 - fs * 2 : yc + bh / 2 + fs * 1.5;
                svg += `<g data-p25-side="${r.side}">${tip(r.n + (ok(r.off) ? ` (${fmt(r.off, 0)} km)` : ''))}<line x1="${r1(x)}" x2="${r1(x + fs * .6)}" y1="${r1(up ? yc - bh / 2 : yc + bh / 2)}" y2="${r1(y2)}" stroke="${MUTED}"/><circle cx="${r1(x + fs * .6)}" cy="${r1(y2)}" r="2.2" fill="${MUTED}"/>` + T(x + fs * .9, y2, cut(r.n, fs * 6, fs * .56), {anchor: 'start', size: fs * .56, italic: true, fill: MUTED}) + '</g>'; });
            svg += T(x0, yc - bh / 2 - fs * 2.2, i18n('Bande {n} : {a} – {b} km', {n: String(s + 1), a: fmt(a, 0), b: fmt(b, 0)}), {anchor: 'start', size: fs * .54, fill: MUTED}) + '</g>'; }
        const y = fs * 2.6 + n * sh - fs * 1.6, sum = i18n('{n} étapes sur {k} km, déroulées en {s} bandes, du départ ({a}) à l’arrivée ({b}).', {n: String(main.length), k: fmt(tot, 0), s: String(n), a: main[0].n, b: main.at(-1).n});
        svg += sentence(W, y + fs, sum, fs, 2);
        return {h: y + fs * 2.4, svg, legend: [{label: i18n('La route'), color: cR}, {label: i18n('Un lieu à côté de la route'), color: MUTED}], desc: sum};
    }
    const sampleStrip = () => ({o: {title: i18n('D’Aurillac à Clermont, à pied (exemple inventé)')}, rows: [['Aurillac', 44.93, 2.44, '', ''], ['Saint-Simon', 44.96, 2.49, '', ''], ['Vic-sur-Cère', 44.98, 2.62, '', i18n('relais')], ['Thiézac', 45.01, 2.67, 'l', ''], ['Le Lioran', 45.09, 2.75, '', i18n('le col')], ['Murat', 45.11, 2.87, '', ''], ['Allanche', 45.23, 2.93, 'r', ''],
        ['Massiac', 45.25, 3.2, '', ''], ['Lempdes-sur-Allagnon', 45.39, 3.27, 'l', ''], ['Issoire', 45.54, 3.25, '', i18n('le marché')], ['Coudes', 45.62, 3.21, 'r', ''], ['Clermont-Ferrand', 45.78, 3.08, '', '']].map(([place, lat, lon, side, note]) => ({place, lat: String(lat), lon: String(lon), km: '', side, note}))});
    async function stripFrom(spec) {
        const {D} = await fam(); let p = D.byId.get(D.startId); if (!p || D.isLiving(p)) p = [D.byId.get(p?.fa), D.byId.get(p?.mo)].find(x => x && !D.isLiving(x)); if (!p) throw nothing('Choisis d’abord une personne de départ (dans l’arbre).');
        const ev = D.events.filter(e => e[0] === p.id && D.ll(e[3])).sort((a, b) => a[1] - b[1]), rows = []; ev.forEach(e => { if (rows.length && rows.at(-1)._id === e[3]) return; const ll = D.ll(e[3]); rows.push({_id: e[3], place: D.placeName(e[3]).split(',')[0], lat: String(ll[0]), lon: String(ll[1]), km: '', side: '', note: String(e[1])}); });
        if (rows.length < 2) throw nothing('La personne de départ (ou ses parents) n’a pas deux lieux placés sur la carte.');
        return {...spec, rows: rows.map(({_id, ...r}) => r), o: {...(spec.o || {}), title: i18n('Le trajet de la vie de {p}', {p: D.nameOf(p)})}};
    }

    /* ═════════ 🗂 Tableau synchronoptique ═════════ */
    function synchro(spec, W, fs) {
        const o = spec.o || {}, E = rowsOf(spec).map(r => ({c: str(r.column, 50), y: yearIn(r.year), to: yearIn(r.to), t: str(r.text, 120)})).filter(e => e.c && e.t && ok(e.y));
        if (!E.length) return empty(W, fs, 'Ajoute des entrées : la colonne (une famille, un pays, un thème), l’année, l’année de fin si elle dure, et le texte.');
        const cols = [...new Set(E.map(e => e.c))].slice(0, clamp(num(o.max) || 6, 1, 12)), E2 = E.filter(e => cols.includes(e.c)), ys = E2.flatMap(e => [e.y, ok(e.to) ? e.to : e.y]);
        const span = Math.max(...ys) - Math.min(...ys); let step = num(o.step) > 0 ? num(o.step) : span <= 120 ? 10 : span <= 300 ? 25 : 50;
        while (span / step > 2000) step *= 10; // une année tapée de travers (« 18500512 ») : des tranches plus larges, pas des millions de tranches
        const lo = Math.floor(Math.min(...ys) / step) * step, hi = Math.floor(Math.max(...ys) / step) * step;
        const aw = fs * 3.4, cw = (W - aw) / cols.length, lh = fs * .95, hh = fs * 2.2, slots = [];
        for (let t = lo; t <= hi; t += step) { const per = cols.map(c => E2.filter(e => e.c === c && Math.floor(e.y / step) * step === t).sort((a, b) => a.y - b.y)); slots.push({t, per, n: Math.max(1, ...per.map(l => Math.min(l.length, 4) + (l.length > 4 ? 1 : 0)))}); }
        let svg = '', y = hh; const ty = new Map();
        cols.forEach((c, i) => { svg += framed(aw + i * cw, 0, cw, hh - 2, pick(spec, i)) + T(aw + i * cw + cw / 2, hh / 2, cut(c, cw - 6, fs * .74), {size: fs * .74, weight: 800, fill: '#ffffff'}); });
        slots.forEach((s, k) => { const h = s.n * lh + fs * .6; ty.set(s.t, y); svg += `<rect x="0" y="${r1(y)}" width="${r1(W)}" height="${r1(h)}" fill="${k % 2 ? '#f5f6f8' : '#ffffff'}"/>` + T(aw - 6, y + fs * .6, yw(s.t), {anchor: 'end', size: fs * .66, weight: 700});
            s.per.forEach((L, i) => { L.slice(0, 4).forEach((e, j) => { svg += `<g data-p25-sync="${i}" data-year="${r1(e.y)}">${tip(`${yw(Math.floor(e.y))}${ok(e.to) && e.to > e.y ? '–' + yw(Math.floor(e.to)) : ''} : ${e.t}`)}` + T(aw + i * cw + 8, y + fs * .6 + j * lh, cut(`${yw(Math.floor(e.y))} · ${e.t}`, cw - 12, fs * .6), {anchor: 'start', size: fs * .6}) + '</g>'; });
                if (L.length > 4) svg += T(aw + i * cw + 8, y + fs * .6 + 4 * lh, i18n('+{n} autres', {n: String(L.length - 4)}), {anchor: 'start', size: fs * .56, fill: MUTED, italic: true}); });
            y += h; });
        E2.filter(e => ok(e.to) && e.to > e.y).forEach(e => { const i = cols.indexOf(e.c), a = ty.get(Math.floor(e.y / step) * step), b = ty.get(Math.floor(e.to / step) * step) ?? y; if (a === undefined) return; svg += `<rect data-p25-span="${i}" x="${r1(aw + i * cw + 2)}" y="${r1(a + 2)}" width="3" height="${r1(Math.max(4, b - a + lh))}" fill="${pick(spec, i)}"/>`; });
        cols.forEach((_, i) => { svg += `<line x1="${r1(aw + i * cw)}" x2="${r1(aw + i * cw)}" y1="0" y2="${r1(y)}" stroke="${INK}" stroke-width=".8"/>`; }); svg += `<rect x="${r1(aw)}" y="0" width="${r1(W - aw)}" height="${r1(y)}" fill="none" stroke="${INK}"/>`;
        const sum = i18n('{n} entrées dans {c} colonnes, de {a} à {b}, par tranches de {s} ans.', {n: String(E2.length), c: String(cols.length), a: yw(lo), b: yw(hi + step - 1), s: String(step)});
        svg += sentence(W, y + fs, sum, fs, 2);
        return {h: y + fs * 2.3, svg, legend: [], desc: sum};
    }
    const sampleSync = () => ({o: {title: i18n('Quatre familles côte à côte (exemple inventé)')}, rows: [
        ['MAZAUD', 1742, '', 'Mariage de Jean au bourg'], ['MAZAUD', 1768, 1801, 'Pierre tient le moulin'], ['MAZAUD', 1812, '', 'Départ d’Antoine pour Paris'], ['MAZAUD', 1846, '', 'Achat du pré de la Combe'],
        ['LACOMBE', 1751, '', 'Naissance de Marie'], ['LACOMBE', 1789, 1795, 'Louis au conseil de la commune'], ['LACOMBE', 1830, '', 'La ferme passe au gendre'], ['LACOMBE', 1866, '', 'Arrivée du train à la gare'],
        ['DURAND', 1760, '', 'Les DURAND arrivent de Murat'], ['DURAND', 1793, '', 'Mariage de Joseph et Anne'], ['DURAND', 1822, 1850, 'Atelier de sabots'], ['DURAND', 1871, '', 'Paul part pour Lyon'],
        ['VALOMBRE', 1775, '', 'Bail de la maison du bourg'], ['VALOMBRE', 1801, '', 'Jeanne épouse un MAZAUD'], ['VALOMBRE', 1832, '', 'Succession de François'], ['VALOMBRE', 1880, 1912, 'Henri, maître d’école']].map(([column, year, to, text]) => ({column, year: String(year), to: String(to), text: i18n(text)}))});
    async function syncFrom(spec) {
        const {D, P} = await fam(), cnt = new Map(); P.forEach(p => { const l = surnameOf(p); if (l) cnt.set(l, (cnt.get(l) || 0) + 1); });
        const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]), rows = [];
        P.forEach(p => { const l = surnameOf(p); if (!top.includes(l)) return; if (ok(p.by)) rows.push({column: l, year: String(p.by), to: ok(p.dy) ? String(p.dy) : '', text: i18n('Naissance de {p}', {p: nm(D, p)})}); });
        if (!rows.length) throw nothing();
        return {...spec, rows: rows.sort((a, b) => a.year - b.year).slice(0, 400), o: {...(spec.o || {}), title: i18n('Les familles de ma base côte à côte')}};
    }

    /* ═════════ ➰ Dispersion connectée ═════════ */
    function connected(spec, W, fs) {
        const o = spec.o || {}, Pn = rowsOf(spec).map(r => ({t: yearIn(r.year), x: num(r.x), y: num(r.y), l: str(r.label, 40)})).filter(p => ok(p.t) && ok(p.x) && ok(p.y)).sort((a, b) => a.t - b.t);
        if (Pn.length < 2) return empty(W, fs, 'Ajoute au moins deux moments : l’année, la première valeur (en largeur) et la seconde (en hauteur).');
        const m = {l: fs * 3, r: fs, t: fs, b: fs * 2.6}, H = clamp(W * .7, 260, 620), xs = Pn.map(p => p.x), ys = Pn.map(p => p.y), tx = ticks(Math.min(...xs), Math.max(...xs), 6), ty = ticks(Math.min(...ys), Math.max(...ys), 6);
        const X = v => m.l + (v - tx.lo) / ((tx.hi - tx.lo) || 1) * (W - m.l - m.r), Y = v => H - m.b - (v - ty.lo) / ((ty.hi - ty.lo) || 1) * (H - m.t - m.b), c = color(o.lineColor, '#1f4e79'), cA = color(o.dotColor, '#b03a2e');
        let svg = '';
        tx.ticks.forEach(v => { svg += `<line x1="${r1(X(v))}" x2="${r1(X(v))}" y1="${r1(m.t)}" y2="${r1(H - m.b)}" stroke="${LINE}" stroke-width=".6"/>` + T(X(v), H - m.b + fs * .8, fmtV(v), {size: fs * .62, fill: MUTED}); });
        ty.ticks.forEach(v => { svg += `<line x1="${r1(m.l)}" x2="${r1(W - m.r)}" y1="${r1(Y(v))}" y2="${r1(Y(v))}" stroke="${LINE}" stroke-width=".6"/>` + T(m.l - 5, Y(v), fmtV(v), {anchor: 'end', size: fs * .62, fill: MUTED}); });
        svg += `<rect x="${r1(m.l)}" y="${r1(m.t)}" width="${r1(W - m.l - m.r)}" height="${r1(H - m.t - m.b)}" fill="none" stroke="${INK}"/>` + T((m.l + W) / 2, H - fs * .4, str(o.xLabel, 60) || i18n('Première valeur'), {size: fs * .7, weight: 700}) + T(fs * .6, (m.t + H - m.b) / 2, str(o.yLabel, 60) || i18n('Seconde valeur'), {size: fs * .7, weight: 700, rotate: -90});
        Pn.slice(1).forEach((p, i) => { const a = Pn[i], x1 = X(a.x), y1 = Y(a.y), x2 = X(p.x), y2 = Y(p.y), ang = Math.atan2(y2 - y1, x2 - x1), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
            svg += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" stroke="${c}" stroke-width="1.8"/><path d="M${pt(mx + 6 * Math.cos(ang), my + 6 * Math.sin(ang))}L${pt(mx + 6 * Math.cos(ang + 2.5), my + 6 * Math.sin(ang + 2.5))}L${pt(mx + 6 * Math.cos(ang - 2.5), my + 6 * Math.sin(ang - 2.5))}Z" fill="${c}"/>`; });
        const every = Math.max(1, Math.ceil(Pn.length / 9));
        Pn.forEach((p, i) => { svg += `<g data-p25-pt="${i}" data-year="${r1(p.t)}">${tip(`${p.l || yw(p.t)} : ${fmtV(p.x)} ; ${fmtV(p.y)}`)}<circle cx="${r1(X(p.x))}" cy="${r1(Y(p.y))}" r="${i === 0 || i === Pn.length - 1 ? 4.5 : 3}" fill="${i === Pn.length - 1 ? cA : '#ffffff'}" stroke="${c}" stroke-width="1.6"/></g>`
            + (i % every === 0 || i === Pn.length - 1 ? T(X(p.x) + 6, Y(p.y) - 7, p.l || yw(p.t), {anchor: 'start', size: fs * .6, weight: 700, extra: halo}) : ''); });
        const sum = i18n('{n} moments reliés dans l’ordre du temps, de {a} à {b} : la flèche montre le sens.', {n: String(Pn.length), a: Pn[0].l || yw(Pn[0].t), b: Pn.at(-1).l || yw(Pn.at(-1).t)});
        svg += sentence(W, H + fs * .6, sum, fs, 2);
        return {h: H + fs * 2, svg, legend: [], desc: sum};
    }
    const sampleConn = () => ({o: {title: i18n('Naissances et décès, décennie par décennie (exemple inventé)'), xLabel: i18n('Naissances'), yLabel: i18n('Décès')}, rows: [[1750, 42, 30], [1760, 48, 35], [1770, 51, 44], [1780, 47, 52], [1790, 55, 40], [1800, 60, 38], [1810, 58, 49], [1820, 63, 41], [1830, 61, 45], [1840, 54, 50], [1850, 49, 47], [1860, 43, 44], [1870, 38, 41], [1880, 33, 36]]
        .map(([year, x, y]) => ({year: String(year), x: String(x), y: String(y), label: ''}))});
    async function connFrom(spec) {
        const {P} = await fam(), m = new Map(), add = (y, k) => { if (!ok(y)) return; const d = Math.floor(y / 10) * 10, e = m.get(d) || {b: 0, d: 0}; e[k]++; m.set(d, e); };
        P.forEach(p => { add(p.by, 'b'); add(p.dy, 'd'); }); const rows = [...m.entries()].sort((a, b) => a[0] - b[0]).map(([d, e]) => ({year: String(d), x: String(e.b), y: String(e.d), label: ''}));
        if (rows.length < 2) throw nothing(); return {...spec, rows, o: {...(spec.o || {}), xLabel: i18n('Naissances'), yLabel: i18n('Décès'), title: i18n('Naissances et décès de ma base, décennie par décennie')}};
    }

    /* ═════════ ⭕ Circos ═════════ */
    function arc(cx, cy, r, a0, a1, r0 = 0) {
        const P = (rr, a) => [cx + rr * Math.sin(a * RAD), cy - rr * Math.cos(a * RAD)], big = a1 - a0 > 180 ? 1 : 0, [x0, y0] = P(r, a0), [x1, y1] = P(r, a1);
        if (!r0) return `M${pt(cx, cy)}L${pt(x0, y0)}A${r1(r)} ${r1(r)} 0 ${big} 1 ${pt(x1, y1)}Z`;
        const [x2, y2] = P(r0, a1), [x3, y3] = P(r0, a0); return `M${pt(x0, y0)}A${r1(r)} ${r1(r)} 0 ${big} 1 ${pt(x1, y1)}L${pt(x2, y2)}A${r1(r0)} ${r1(r0)} 0 ${big} 0 ${pt(x3, y3)}Z`;
    }
    function circos(spec, W, fs) {
        const o = spec.o || {}, S = rowsOf(spec, 'segs', 40).map(r => ({n: str(r.name, 50), v: num(r.value)})).filter(s => s.n && s.v > 0);
        if (S.length < 2) return empty(W, fs, 'Ajoute au moins deux segments (le nom et la taille), puis des pistes et des liens.');
        const tot = S.reduce((s, x) => s + x.v, 0), gap = 2, avail = 360 - gap * S.length, Rr = Math.min(W, 720) / 2 - fs * 3.2, cx = W / 2, cy = Rr + fs * 3, ring = fs * .9;
        let a = 0; S.forEach(s => { s.a0 = a; s.a1 = a + s.v / tot * avail; a = s.a1 + gap; }); const si = new Map(S.map((s, i) => [s.n, i]));
        const TR = rowsOf(spec, 'tracks', 4000).map(r => ({s: str(r.segment, 50), t: str(r.track, 40), b: str(r.bin, 20), v: num(r.value)})).filter(r => si.has(r.s) && r.t && ok(r.v) && r.v >= 0), tracks = [...new Set(TR.map(r => r.t))].slice(0, 4), tw = fs * 1.4;
        let svg = '';
        S.forEach((s, i) => { const mid = (s.a0 + s.a1) / 2, lx = cx + (Rr + fs * .9) * Math.sin(mid * RAD), ly = cy - (Rr + fs * .9) * Math.cos(mid * RAD);
            svg += `<path data-p25-seg="${esc(s.n)}" d="${arc(cx, cy, Rr, s.a0, s.a1, Rr - ring)}" fill="${pick(spec, i)}" stroke="${INK}" stroke-width=".8">${tip(`${s.n} : ${fmtV(s.v)}`)}</path>` + T(lx, ly, cut(s.n, fs * 7, fs * .64), {anchor: Math.sin(mid * RAD) > .2 ? 'start' : Math.sin(mid * RAD) < -.2 ? 'end' : 'middle', size: fs * .64, weight: 700}); });
        tracks.forEach((t, k) => { const rO = Rr - ring - 4 - k * (tw + 4), rI = rO - tw, mx = Math.max(1e-9, ...TR.filter(r => r.t === t).map(r => r.v));
            S.forEach((s, i) => { svg += `<path d="${arc(cx, cy, rO, s.a0, s.a1, rI)}" fill="#f1f2f4"/>`; const B = TR.filter(r => r.t === t && r.s === s.n).sort((x, y) => (num(x.b) - num(y.b)) || x.b.localeCompare(y.b)), w = (s.a1 - s.a0) / Math.max(1, B.length);
                B.forEach((b, j) => { const h = b.v / mx * tw; if (h > 0) svg += `<path data-p25-bar="${k}" d="${arc(cx, cy, rI + h, s.a0 + j * w + .2, s.a0 + (j + 1) * w - .2, rI)}" fill="${mix(pick(spec, i), '#000000', .15 * k)}">${tip(`${s.n} · ${t}${b.b ? ' · ' + b.b : ''} : ${fmtV(b.v)}`)}</path>`; }); }); });
        const rc = Rr - ring - 6 - tracks.length * (tw + 4), LK = rowsOf(spec, 'links', 2000).map(r => ({a: str(r.from, 50), b: str(r.to, 50), v: num(r.value)})).filter(l => si.has(l.a) && si.has(l.b) && l.v > 0);
        const need = new Map(); LK.forEach(l => { need.set(l.a, (need.get(l.a) || 0) + l.v); need.set(l.b, (need.get(l.b) || 0) + l.v); }); const used = new Map(), P2 = ang => [cx + rc * Math.sin(ang * RAD), cy - rc * Math.cos(ang * RAD)];
        const take = (n, v) => { const s = S[si.get(n)], span = (s.a1 - s.a0) * .92, u = used.get(n) || 0, k = span / need.get(n), b0 = s.a0 + (s.a1 - s.a0) * .04 + u * k; used.set(n, u + v); return [b0, b0 + v * k]; };
        LK.forEach((l, i) => { const [s0, s1] = take(l.a, l.v), [t0, t1] = take(l.b, l.v), [ax, ay] = P2(s0), [bx, by] = P2(s1), [cx2, cy2] = P2(t0), [dx, dy] = P2(t1);
            svg += `<path data-p25-chord="${i}" d="M${pt(ax, ay)}A${r1(rc)} ${r1(rc)} 0 0 1 ${pt(bx, by)}Q${pt(cx, cy)} ${pt(cx2, cy2)}A${r1(rc)} ${r1(rc)} 0 0 1 ${pt(dx, dy)}Q${pt(cx, cy)} ${pt(ax, ay)}Z" fill="${pick(spec, si.get(l.a))}" fill-opacity=".45" stroke="${pick(spec, si.get(l.a))}" stroke-width=".5">${tip(`${l.a} — ${l.b} : ${fmtV(l.v)}`)}</path>`; });
        const hh = cy + Rr + fs * 2, sum = i18n('{n} segments, {t} pistes et {l} liens autour du cercle (pistes, de l’extérieur vers le centre : {p}).', {n: String(S.length), t: String(tracks.length), l: String(LK.length), p: tracks.join(', ') || '—'});
        svg += sentence(W, hh, sum, fs, 2);
        return {h: hh + fs * 1.4, svg, legend: S.map((s, i) => ({label: s.n, color: pick(spec, i)})), desc: sum};
    }
    const SUR4 = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
    const sampleCircos = () => ({o: {title: i18n('Quatre familles : naissances et décès par siècle, et leurs mariages (exemple inventé)')}, segs: SUR4.map((name, i) => ({name, value: String([48, 36, 30, 22][i])})),
        tracks: SUR4.flatMap((s, i) => [17, 18, 19].flatMap(c => [['Naissances', 6 + ((i * 7 + c) % 9) + (c - 16) * 3], ['Décès', 4 + ((i * 5 + c) % 7) + (c - 16) * 2]].map(([t, v]) => ({segment: s, track: i18n(t), bin: String(c), value: String(v)})))),
        links: [['MAZAUD', 'LACOMBE', 9], ['MAZAUD', 'DURAND', 5], ['LACOMBE', 'DURAND', 4], ['DURAND', 'VALOMBRE', 6], ['MAZAUD', 'VALOMBRE', 3], ['LACOMBE', 'VALOMBRE', 2]].map(([from, to, value]) => ({from, to, value: String(value)}))});
    async function circosFrom(spec) {
        const {D, P} = await fam(), cnt = new Map(); P.forEach(p => { const l = surnameOf(p); if (l) cnt.set(l, (cnt.get(l) || 0) + 1); });
        const top = [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(x => x[0]); if (top.length < 2) throw nothing();
        const tr = new Map(), add = (s, t, c) => { const k = s + '|' + t + '|' + c; tr.set(k, (tr.get(k) || 0) + 1); };
        P.forEach(p => { const l = surnameOf(p); if (!top.includes(l)) return; if (ok(p.by)) add(l, i18n('Naissances'), Math.floor((p.by - 1) / 100) + 1); if (ok(p.dy)) add(l, i18n('Décès'), Math.floor((p.dy - 1) / 100) + 1); });
        const lk = new Map(); D.couples.forEach(([a, b]) => { const x = surnameOf(D.byId.get(a)), y = surnameOf(D.byId.get(b)); if (!top.includes(x) || !top.includes(y) || x === y || D.isLiving(D.byId.get(a)) || D.isLiving(D.byId.get(b))) return; const k = [x, y].sort().join('|'); lk.set(k, (lk.get(k) || 0) + 1); });
        return {...spec, segs: top.map(name => ({name, value: String(cnt.get(name))})), tracks: [...tr.entries()].map(([k, v]) => { const [segment, track, bin] = k.split('|'); return {segment, track, bin, value: String(v)}; }),
            links: [...lk.entries()].map(([k, v]) => { const [from, to] = k.split('|'); return {from, to, value: String(v)}; }), o: {...(spec.o || {}), title: i18n('Les noms de ma base : naissances, décès et mariages')}};
    }

    /* ═════════ 🔳 Réseau en matrice ═════════ */
    /** l'ordre des lignes : par nom, par degré, ou en grappes (chacun à côté de ceux qu'il touche le plus) */
    function orderOf(names, Wt, mode) {
        const w = (a, b) => Wt.get(a + PAIR + b) || Wt.get(b + PAIR + a) || 0, deg = new Map(names.map(n => [n, names.reduce((s, m) => s + (m === n ? 0 : w(n, m)), 0)]));
        if (mode === 'degree') return names.slice().sort((a, b) => deg.get(b) - deg.get(a) || a.localeCompare(b));
        if (mode !== 'cluster') return names.slice().sort((a, b) => a.localeCompare(b));
        const out = [], left = new Set(names);
        while (left.size) { let best = null, bs = -1; left.forEach(n => { const s = out.slice(-4).reduce((t, m, i) => t + w(n, m) * (i + 1), 0); if (s > bs || (s === bs && (deg.get(n) > deg.get(best) || (deg.get(n) === deg.get(best) && n < best)))) { best = n; bs = s; } }); out.push(best); left.delete(best); }
        return out;
    }
    function adjmatrix(spec, W, fs) {
        const o = spec.o || {}, Wt = new Map(), dir = !!o.directed;
        rowsOf(spec, 'rows', 20000).forEach(r => { const a = str(r.from, 60), b = str(r.to, 60), v = ok(num(r.value)) ? num(r.value) : 1; if (!a || !b || a === b || v <= 0) return; const k = dir ? a + PAIR + b : [a, b].sort().join(PAIR); Wt.set(k, (Wt.get(k) || 0) + v); });
        if (!Wt.size) return empty(W, fs, 'Ajoute des liens : de qui (ou de quoi), vers qui, et leur poids.');
        const deg = new Map(); Wt.forEach((v, k) => k.split(PAIR).forEach(n => deg.set(n, (deg.get(n) || 0) + v)));
        const names = orderOf([...deg.keys()].sort((a, b) => deg.get(b) - deg.get(a) || a.localeCompare(b)).slice(0, clamp(num(o.max) || 40, 3, 120)), Wt, o.order || ''), N = names.length;
        const lw = Math.min(W * .3, fs * 8), hh = fs * 6, cs = Math.min((W - lw - fs) / N, fs * 1.6), mx = Math.max(...Wt.values()), c = color(o.cellColor, '#1f4e79'), get = (a, b) => (dir ? Wt.get(a + PAIR + b) : Wt.get([a, b].sort().join(PAIR))) || 0;
        let svg = '';
        names.forEach((n, i) => { svg += T(lw - 4, hh + i * cs + cs / 2, cut(n, lw - 6, Math.min(fs * .62, cs * .9)), {anchor: 'end', size: Math.min(fs * .62, cs * .9)}) + T(lw + i * cs + cs / 2, hh - 4, cut(n, hh * 1.1, Math.min(fs * .62, cs * .9)), {anchor: 'start', size: Math.min(fs * .62, cs * .9), rotate: -60}); });
        names.forEach((a, i) => names.forEach((b, j) => { const v = i === j ? 0 : get(a, b); if (v) svg += `<rect data-p25-cell="${i}|${j}" data-v="${r2(v)}" x="${r1(lw + j * cs)}" y="${r1(hh + i * cs)}" width="${r1(cs)}" height="${r1(cs)}" fill="${mix('#ffffff', c, .2 + .8 * v / mx)}">${tip(`${a} → ${b} : ${fmtV(v)}`)}</rect>`; }));
        for (let i = 0; i <= N; i++) svg += `<path d="M${pt(lw, hh + i * cs)}h${r1(N * cs)}M${pt(lw + i * cs, hh)}v${r1(N * cs)}" stroke="${i === 0 || i === N ? INK : LINE}" stroke-width="${i === 0 || i === N ? 1 : .4}"/>`;
        const y = hh + N * cs, sum = i18n('{n} éléments, {e} liens ; rangés {o}.', {n: String(N), e: String(Wt.size), o: i18n(o.order === 'degree' ? 'par nombre de liens' : o.order === 'cluster' ? 'en grappes' : 'par nom')});
        svg += sentence(W, y + fs, sum, fs, 2);
        return {h: y + fs * 2.3, svg, legend: [{label: i18n('Plus foncé : plus de liens'), color: c}], desc: sum, order: names};
    }
    const sampleAdj = () => ({o: {title: i18n('Les mariages entre familles, en matrice (exemple inventé)'), order: 'cluster'}, rows: [['MAZAUD', 'LACOMBE', 9], ['MAZAUD', 'DURAND', 2], ['LACOMBE', 'VALOMBRE', 1], ['DURAND', 'VALOMBRE', 7], ['Jean MAZAUD', 'MAZAUD', 3], ['Anne DURAND', 'DURAND', 4], ['Anne DURAND', 'VALOMBRE', 2], ['Jean MAZAUD', 'LACOMBE', 2], ['Marie LACOMBE', 'LACOMBE', 3], ['Marie LACOMBE', 'MAZAUD', 2], ['Louise VALOMBRE', 'VALOMBRE', 3], ['Louise VALOMBRE', 'DURAND', 1]]
        .map(([from, to, value]) => ({from, to, value: String(value)}))});
    async function adjFrom(spec, key) {
        const rows = [];
        if (key === 'cites') { const r = await srv('p25cites'), {edges} = coEdges(r.rows || []); edges.forEach((v, k) => { const [from, to] = k.split(PAIR); rows.push({from, to, value: String(v)}); }); }
        else { const {D} = await fam(), m = new Map(); D.couples.forEach(([a, b]) => { const p = D.byId.get(a), q = D.byId.get(b); if (!p || !q || D.isLiving(p) || D.isLiving(q)) return; const x = surnameOf(p), y = surnameOf(q); if (!x || !y || x === y) return; const k = [x, y].sort().join(PAIR); m.set(k, (m.get(k) || 0) + 1); }); m.forEach((v, k) => { const [from, to] = k.split(PAIR); rows.push({from, to, value: String(v)}); }); }
        if (!rows.length) throw nothing();
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'cites' ? 'Qui est cité avec qui, en matrice' : 'Les mariages entre les noms de ma base, en matrice')}};
    }

    /* ═════════ 🧱 Mur de briques ═════════ */
    const sosaRows = spec => { const m = new Map(); rowsOf(spec, 'rows', 2000).forEach(r => { const s = Math.round(num(r.sosa)); if (s >= 1 && s < 1024 && !m.has(s)) m.set(s, {s, n: str(r.name, 60), b: num(r.born)}); }); return m; };
    const genOf = s => Math.floor(Math.log2(s)) + 1;
    function bricks(spec, W, fs) {
        const o = spec.o || {}, M = sosaRows(spec);
        if (!M.size) return empty(W, fs, 'Ajoute les ancêtres : le numéro Sosa (1 pour la personne de départ, 2 son père, 3 sa mère…), le nom et l’année de naissance.');
        const G = clamp(Math.round(num(o.gens)) || Math.max(...[...M.keys()].map(genOf)), 1, 10), bh = fs * 1.7, m = fs * .3, H = G * bh, cP = color(o.paterColor, '#8c3b2a'), cM = color(o.materColor, '#c9813b'), c1 = color(o.rootColor, '#5a4632');
        // 🎬 la construction (o.avance) : les briques se posent rangée par rangée, de gauche à droite ; les inconnus restent en creux
        const AX = ext.animeConstruit, av = AX?.av(o) ?? null; let gNow = 0, kNow = 0;
        const put = (g, k, n, one, falls) => { if (av === null) return one; const q = AX.prog(AX.prog(av, g - 1, G, .15) || 0, k, n, Math.max(1, n / 3)); if (q > .5) { gNow = Math.max(gNow, g); if (falls) kNow++; } return AX.slide(q, one, 0, falls ? -(H - g * bh + bh) : 0); };
        let svg = '', known = 0;
        for (let g = 1; g <= G; g++) { const n = 2 ** (g - 1), bw = (W - 2 * m) / n, y = H - g * bh, jo = Math.min(1.5, bw / 3); // le joint, plus fin quand les briques n'ont plus que quelques points de large
            for (let k = 0; k < n; k++) { const s = n + k, p = M.get(s), x = m + k * bw;
                if (!p) { if (o.gaps !== false) svg += put(g, k, n, `<rect data-p25-brick="${s}" data-known="0" x="${r1(x + jo)}" y="${r1(y + 1.5)}" width="${r1(bw - 2 * jo)}" height="${r1(bh - 3)}" fill="none" stroke="${MUTED}" stroke-width=".6" stroke-dasharray="2 2"/>`, false); continue; }
                known++; const c = g === 1 ? c1 : mix(k < n / 2 ? cP : cM, '#ffffff', ((hashN(p.n + s) % 7) / 7) * .25 + (g - 2) * .03);
                svg += put(g, k, n, `<g data-p25-brick="${s}" data-known="1">${tip(`${s} · ${p.n || '?'}${ok(p.b) ? ' (' + yw(p.b) + ')' : ''}`)}<rect x="${r1(x + jo)}" y="${r1(y + 1.5)}" width="${r1(bw - 2 * jo)}" height="${r1(bh - 3)}" fill="${c}" stroke="${INK}" stroke-width=".8"/>`
                    + (bw > fs * 2.6 ? T(x + bw / 2, y + bh / 2 - (bw > fs * 5 && ok(p.b) ? fs * .22 : 0), cut(p.n, bw - 6, fs * .56), {size: fs * .56, weight: 700, fill: '#ffffff'}) + (bw > fs * 5 && ok(p.b) ? T(x + bw / 2, y + bh / 2 + fs * .42, yw(p.b), {size: fs * .46, fill: '#ffffff'}) : '') : '') + '</g>', true); } }
        if (av !== null) AX.say(i18n('Génération {g} sur {n}', {g: Math.max(1, gNow), n: G}));
        const tot = 2 ** G - 1, sum = av !== null ? i18n('Génération {g} sur {n}', {g: Math.max(1, gNow), n: G}) + ' · ' + i18n('ancêtres connus : {n}', {n: kNow}) : i18n('{n} ancêtres connus sur {t} places, sur {g} générations ({p}) ; les trous sont les ancêtres encore inconnus.', {n: String(known), t: String(tot), g: String(G), p: pctW(known / tot)});
        svg += `<rect x="0" y="${r1(H)}" width="${r1(W)}" height="${r1(fs * .5)}" fill="${INK}"/>` + sentence(W, H + fs * 1.4, sum, fs, 2);
        return {h: H + fs * 2.8, svg, legend: [{label: i18n('Côté du père'), color: cP}, {label: i18n('Côté de la mère'), color: cM}], desc: sum};
    }
    const SAMPLE_ANC = () => { const F = ['Louis', 'Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'François', 'Catherine', 'Joseph', 'Louise', 'Paul', 'Marguerite', 'Henri', 'Rose'], out = [];
        for (let s = 1; s < 64; s++) { if (hashN('b' + s) % 10 < Math.min(8, genOf(s) + 1) && s > 7) continue; const g = genOf(s), male = s === 1 || s % 2 === 0; out.push({sosa: String(s), name: `${F[(s * 3 + (male ? 0 : 1)) % F.length]} ${SUR4[(s % 2 && s > 1 ? (s >> 1) % 4 : (s >> 2) % 4)]}`, born: String(1910 - (g - 1) * 29 - (s % 4))}); }
        return out; };
    const sampleBricks = () => ({o: {title: i18n('Le mur des ancêtres : une brique par personne (exemple inventé)')}, rows: SAMPLE_ANC()});
    async function ancFrom(spec, gens) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, gens), rows = [];
        S.forEach((p, s) => rows.push({sosa: String(s), name: D.nameOf(p), born: ok(p.by) && !D.isLiving(p) ? String(p.by) : ''}));
        return {...spec, rows, o: {...(spec.o || {}), gens: '', title: i18n('Les ancêtres de {p}', {p: D.nameOf(root)})}};
    }

    /* ═════════ 👾 Arbre en pixels ═════════ */
    /** la grille : 64 × 72 cases ; 'g' le sol, 'b' le bois, un nombre : une feuille (sa couleur) — toujours la même pour les mêmes données */
    function pixelGrid(spec) {
        const o = spec.o || {}, M = sosaRows(spec), G = clamp(Math.round(num(o.gens)) || Math.max(1, ...[...M.keys()].map(genOf)), 1, 9), NX = 64, NY = 72, cells = new Map(), set = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && x < NX && y >= 0 && y < NY) cells.set(x + ',' + y, v); };
        const base0 = NY - 22, cx = NX / 2, rMax = Math.min(28, base0 - 6), surn = [...new Set([...M.values()].map(p => (p.n.match(/\b[A-ZÀ-Ý]{2,}\b/u) || [''])[0]))].sort();
        for (let y = NY - 4; y < NY; y++) for (let x = 0; x < NX; x++) set(x, y, 'g');
        for (let y = base0; y < NY - 4; y++) { const w = 2 + Math.round((y - base0) / (NY - 4 - base0) * 3); for (let x = cx - w; x < cx + w; x++) set(x, y, 'b'); }
        const posOf = s => { const g = genOf(s); if (g === 1) return [cx, base0]; const n = 2 ** (g - 1), k = s - n, th = Math.PI + (k + .5) / n * Math.PI, r = 4 + (g - 1) / Math.max(1, G - 1) * (rMax - 4); return [cx + r * Math.cos(th) * 1.05, base0 + r * Math.sin(th)]; };
        const lineTo = (a, b) => { const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]), 1); for (let i = 0; i <= n; i++) set(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n, 'b'); };
        [...M.keys()].filter(s => s > 1 && genOf(s) <= G && M.has(s >> 1)).sort((a, b) => a - b).forEach(s => lineTo(posOf(s >> 1), posOf(s)));
        let leaves = 0;
        [...M.values()].filter(p => genOf(p.s) <= G).sort((a, b) => a.s - b.s).forEach(p => { const [x, y] = posOf(p.s), g = genOf(p.s), rr = Math.max(1, 3 - Math.floor(g / 3)), ci = Math.max(0, surn.indexOf((p.n.match(/\b[A-ZÀ-Ý]{2,}\b/u) || [''])[0])); leaves++;
            for (let dy = -rr; dy <= rr; dy++) for (let dx = -rr; dx <= rr; dx++) if (Math.abs(dx) + Math.abs(dy) <= rr + (hashN(p.n + dx + ',' + dy) % 2)) set(x + dx, y + dy, ci); });
        return {NX, NY, cells, leaves, G, surn};
    }
    function pixel(spec, W, fs) {
        const o = spec.o || {}, M = sosaRows(spec);
        if (!M.size) return empty(W, fs, 'Ajoute les ancêtres : le numéro Sosa (1 pour la personne de départ, 2 son père, 3 sa mère…), le nom et l’année de naissance.');
        const P = pixelGrid(spec), px = Math.min(W / P.NX, 11), ox = (W - P.NX * px) / 2, sky = color(o.skyColor, '#dbe9f6'), bark = color(o.barkColor, '#6b4226'), ground = color(o.groundColor, '#4e7a3a');
        let svg = `<rect x="${r1(ox)}" y="0" width="${r1(P.NX * px)}" height="${r1(P.NY * px)}" fill="${sky}"/>`;
        const cOf = v => (v === 'g' ? ground : v === 'b' ? bark : pick(spec, v));
        for (let y = 0; y < P.NY; y++) { let x = 0; while (x < P.NX) { const v = P.cells.get(x + ',' + y); if (v === undefined) { x++; continue; } let e = x + 1; while (e < P.NX && P.cells.get(e + ',' + y) === v) e++; svg += `<rect data-p25-px="${v === 'g' || v === 'b' ? v : 'l'}" x="${r2(ox + x * px)}" y="${r2(y * px)}" width="${r2((e - x) * px + .3)}" height="${r2(px + .3)}" fill="${cOf(v)}"/>`; x = e; } }
        svg += `<rect x="${r1(ox)}" y="0" width="${r1(P.NX * px)}" height="${r1(P.NY * px)}" fill="none" stroke="${INK}" stroke-width="2"/>`;
        const h = P.NY * px, sum = i18n('{n} ancêtres, une touffe de feuilles chacun, sur {g} générations ; la couleur suit le nom.', {n: String(P.leaves), g: String(P.G)});
        svg += `<g data-p25-leaves="${P.leaves}"></g>` + sentence(W, h + fs, sum, fs, 2);
        return {h: h + fs * 2.4, svg, legend: P.surn.filter(Boolean).slice(0, 12).map((s, i) => ({label: s, color: pick(spec, P.surn.indexOf(s) >= 0 ? P.surn.indexOf(s) : i)})), desc: sum};
    }
    const samplePixel = () => ({o: {title: i18n('Mon arbre en pixels (exemple inventé)')}, rows: SAMPLE_ANC()});

    /* ═════════ 🎬 Récit animé · ↔ Deux diagrammes à curseur : des diagrammes enregistrés ═════════ */
    const NEST_NO = new Set(['p25story', 'p25slider']);
    const specOf = v => { try { const s = typeof v === 'string' ? JSON.parse(v) : v; return s && typeof s === 'object' && !Array.isArray(s) && K[s.kind] && !NEST_NO.has(s.kind) ? s : null; } catch (_) { return null; } };
    /** un diagramme dessiné dans un autre : son <svg> posé en (x, y), à la largeur w */
    function nest(spec, x, y, w) {
        const s = R.svg(spec, w), m = /^<svg\b([^>]*)>/.exec(s); if (!m) return {svg: '', h: 0};
        const vb = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(m[1]), h = vb ? +vb[2] * w / +vb[1] : w * .6, attrs = m[1].replace(/\s(width|height|x|y)="[^"]*"/g, '');
        return {svg: `<svg x="${r1(x)}" y="${r1(y)}" width="${r1(w)}" height="${r1(h)}"${attrs}>` + s.slice(m[0].length), h};
    }
    const stepsOf = spec => rowsOf(spec, 'rows', 40).map(r => ({c: str(r.caption, 300), n: str(r.name, 80), s: specOf(r.spec)})).filter(r => r.s);
    function story(spec, W, fs) {
        const o = spec.o || {}, S = stepsOf(spec);
        if (!S.length) return empty(W, fs, 'Ajoute des étapes : un diagramme enregistré (« Partir des données ») et sa légende ; elles défilent une à une.');
        const i = clamp(Math.round(ok(o.__step) ? o.__step : (num(o.step) || 1) - 1), 0, S.length - 1), st = S[i], cap = wrap(st.c || st.n, W - fs * 2, fs * .8, 3), ch = cap.length * fs * 1.05 + fs * 1.6, cC = color(o.capColor, '#fff1a8');
        let svg = framed(0, 0, W, ch, cC) + T(fs * .6, fs * .7, i18n('Étape {i} sur {n}', {i: String(i + 1), n: String(S.length)}) + (st.n ? ' · ' + cut(st.n, W * .6, fs * .6) : ''), {anchor: 'start', size: fs * .6, weight: 700, fill: MUTED});
        cap.forEach((l, k) => { svg += T(fs * .6, fs * 1.6 + k * fs * 1.05, l, {anchor: 'start', size: fs * .8, weight: 700}); });
        const inner = nest(st.s, 0, ch + fs * .4, W); svg += `<g data-p25-story-step="${i}">${inner.svg}</g>`;
        const y = ch + fs * .6 + inner.h, dw = Math.min(fs * 1.4, (W - fs) / S.length);
        S.forEach((_, k) => { svg += `<rect x="${r1(W / 2 - S.length * dw / 2 + k * dw + 2)}" y="${r1(y + fs * .4)}" width="${r1(dw - 4)}" height="${r1(fs * .5)}" fill="${k === i ? INK : '#ffffff'}" stroke="${INK}"/>`; });
        const sum = i18n('Récit en {n} étapes : utilise ◀ et ▶ au-dessus de l’aperçu, ou la lecture automatique ; ▶ Lecture en fait une vidéo.', {n: String(S.length)});
        return {h: y + fs * 1.4, svg, legend: [], desc: sum};
    }
    function storyAfter(prev, api) {
        if (!prev?.querySelector || prev.closest?.('.h-dg-mini') || typeof document === 'undefined') return;
        const st = prev._p25st || (prev._p25st = {}); st.api = api; clearInterval(st.timer); st.timer = 0; const n = stepsOf(api.spec()).length; prev.querySelector('.p25-story')?.remove(); if (n < 2) return;
        const o = api.spec().o || {}; st.i = clamp(ok(st.i) ? st.i : (num(o.step) || 1) - 1, 0, n - 1);
        prev.insertAdjacentHTML('afterbegin', `<div class="p25-story" style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 6px"><button type="button" class="button small secondary" data-p25-prev>◀ ${esc(i18n('Précédent'))}</button><button type="button" class="button small secondary" data-p25-next>${esc(i18n('Suivant'))} ▶</button><button type="button" class="button small" data-p25-auto>⏵ ${esc(i18n('Lecture automatique'))}</button></div>`);
        const show = () => { const old = prev.querySelector(':scope > svg') || prev.querySelector('svg'); if (!old) return; const vb = old.viewBox?.baseVal, w = vb?.width || 800, sp = st.api.spec(); const html = R.svg({...sp, o: {...(sp.o || {}), __step: st.i}}, w); const tmp = document.createElement('div'); tmp.innerHTML = html; const nw = tmp.firstElementChild; if (nw) old.replaceWith(nw); };
        const go = d => { st.i = (st.i + d + n) % n; show(); };
        prev.querySelector('[data-p25-prev]').addEventListener('click', () => go(-1)); prev.querySelector('[data-p25-next]').addEventListener('click', () => go(1));
        prev.querySelector('[data-p25-auto]').addEventListener('click', e => { if (st.timer) { clearInterval(st.timer); st.timer = 0; e.currentTarget.textContent = '⏵ ' + i18n('Lecture automatique'); return; }
            e.currentTarget.textContent = '⏸ ' + i18n('Pause'); st.timer = setInterval(() => { if (!prev.isConnected) { clearInterval(st.timer); st.timer = 0; return; } go(1); }, clamp(num(o.secs) || 4, 1, 60) * 1000); });
        if (st.i) show();
    }
    const builtin = (k, title, patch) => { const s = K[k]?.sample?.() || {}; return JSON.stringify(patch({kind: k, ...JSON.parse(JSON.stringify(s)), o: {...(s.o || {}), title}})); };
    const scaleRows = (s, f) => ({...s, rows: (s.rows || []).map((r, i) => { const x = {...r}; Object.keys(x).forEach(k => { if (/^s\d+$/.test(k) && ok(num(x[k]))) x[k] = Math.round(num(x[k]) * f(i)); }); return x; })});
    const sampleStory = () => ({o: {title: i18n('Une paroisse en trois temps (exemple inventé)'), secs: '4'}, rows: [
        {name: i18n('Les baptêmes et les sépultures'), caption: i18n('D’abord, les baptêmes et les sépultures de la paroisse, décennie par décennie.'), spec: builtin('columns', i18n('Baptêmes et sépultures (exemple inventé)'), s => s)},
        {name: i18n('Femmes et hommes'), caption: i18n('Puis la part des femmes et des hommes dans les registres.'), spec: builtin('pie', i18n('Femmes et hommes (exemple inventé)'), s => s)},
        {name: i18n('Après la crise'), caption: i18n('Enfin, les mêmes registres après la crise : les sépultures montent.'), spec: builtin('columns', i18n('Après la crise (exemple inventé)'), s => scaleRows(s, i => (i % 2 ? 1.6 : .8)))}]});
    function slider(spec, W, fs) {
        const o = spec.o || {}, S0 = rowsOf(spec, 'rows', 60).map(r => ({n: str(r.name, 80), s: specOf(r.spec), on: yes(r.show)})).filter(r => r.s), S = (S0.filter(r => r.on).length >= 2 ? S0.filter(r => r.on) : S0).slice(0, 2);
        if (S.length < 2) return empty(W, fs, 'Ajoute deux diagrammes enregistrés (« Partir des données ») : le curseur montre l’un à gauche, l’autre à droite.');
        const pos = clamp(ok(num(o.pos)) ? num(o.pos) : 50, 0, 100) / 100, top = fs * 1.6, a = nest(S[0].s, 0, top, W), b = nest(S[1].s, 0, top, W), H = Math.max(a.h, b.h), xs = W * pos, id = uid('p25sl'), cH = color(o.handleColor, '#1d1d1f');
        let svg = `<defs><clipPath id="${id}a"><rect data-p25-clipa="1" x="0" y="0" width="${r1(xs)}" height="${r1(top + H)}"/></clipPath><clipPath id="${id}b"><rect data-p25-clipb="1" x="${r1(xs)}" y="0" width="${r1(W - xs)}" height="${r1(top + H)}"/></clipPath></defs>`;
        svg += `<rect x="0" y="${r1(top)}" width="${r1(W)}" height="${r1(H)}" fill="#ffffff"/><g clip-path="url(#${id}a)" data-p25-left="1">${a.svg}</g><g clip-path="url(#${id}b)" data-p25-right="1">${b.svg}</g>`;
        svg += T(0, fs * .7, '◀ ' + cut(S[0].n || i18n('Premier diagramme'), W * .45, fs * .7), {anchor: 'start', size: fs * .7, weight: 800}) + T(W, fs * .7, cut(S[1].n || i18n('Second diagramme'), W * .45, fs * .7) + ' ▶', {anchor: 'end', size: fs * .7, weight: 800});
        svg += `<g data-p25-handle="1" data-pos="${r2(pos * 100)}" transform="translate(${r1(xs)} 0)" style="cursor:ew-resize"><line x1="0" x2="0" y1="${r1(top)}" y2="${r1(top + H)}" stroke="${cH}" stroke-width="3"/><rect x="-14" y="${r1(top + H / 2 - 14)}" width="28" height="28" fill="#ffffff" stroke="${cH}" stroke-width="2"/>` + T(0, top + H / 2, '⇔', {size: fs * .9, weight: 800, fill: cH}) + '</g>';
        svg += `<rect x="0" y="${r1(top)}" width="${r1(W)}" height="${r1(H)}" fill="none" stroke="${INK}" stroke-width="1.4"/>`;
        const sum = i18n('Glisse le curseur pour passer de « {a} » à « {b} ».', {a: S[0].n || i18n('Premier diagramme'), b: S[1].n || i18n('Second diagramme')});
        return {h: top + H + fs * .4, svg, legend: [], desc: sum};
    }
    function sliderAfter(prev, api) {
        if (!prev?.addEventListener || prev.closest?.('.h-dg-mini')) return; const st = prev._p25sl || (prev._p25sl = {}); st.api = api; if (st.bound) return; st.bound = true;
        const move = (svg, e) => { const rc = svg.getBoundingClientRect(), vb = svg.viewBox?.baseVal, W = vb?.width || rc.width, x = clamp((e.clientX - rc.left) * (rc.width ? W / rc.width : 1), 0, W);
            svg.querySelector('[data-p25-clipa]')?.setAttribute('width', r1(x)); const b = svg.querySelector('[data-p25-clipb]'); b?.setAttribute('x', r1(x)); b?.setAttribute('width', r1(W - x)); const h = svg.querySelector('[data-p25-handle]'); h?.setAttribute('transform', `translate(${r1(x)} 0)`); st.pos = x / W * 100; };
        prev.addEventListener('pointerdown', e => { const h = e.target.closest?.('[data-p25-handle], [data-p25-left], [data-p25-right]'); if (!h || e.button !== 0) return; st.svg = h.ownerSVGElement; if (!st.svg?.querySelector('[data-p25-handle]')) return; move(st.svg, e); try { prev.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
        prev.addEventListener('pointermove', e => { if (st.svg) move(st.svg, e); });
        const up = () => { if (!st.svg) return; st.svg = null; if (!kiosk() && ok(st.pos)) st.api?.set?.({pos: String(Math.round(st.pos))}); };
        prev.addEventListener('pointerup', up); prev.addEventListener('pointercancel', up);
    }
    const sampleSlider = () => ({o: {title: i18n('Avant et après la crise (exemple inventé)'), pos: '50'}, rows: [
        {name: i18n('Avant la crise'), show: 'oui', spec: builtin('columns', i18n('Avant la crise (exemple inventé)'), s => s)},
        {name: i18n('Après la crise'), show: 'oui', spec: builtin('columns', i18n('Après la crise (exemple inventé)'), s => scaleRows(s, i => (i % 2 ? 1.6 : .8)))}]});
    async function savedFrom(spec, key) {
        if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.'));
        const r = await A().api('diagrams'), L = (r?.diagrams || []).filter(d => !d.deleted_at && K[d.kind] && !NEST_NO.has(d.kind)).sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
        if (L.length < (key === 'slider' ? 2 : 1)) throw nothing(key === 'slider' ? 'Il faut au moins deux diagrammes enregistrés (onglet Diagrammes).' : 'Aucun diagramme enregistré (onglet Diagrammes).');
        const one = d => JSON.stringify({...(d.spec && typeof d.spec === 'object' ? d.spec : {}), kind: d.kind}).slice(0, 400000);
        if (key === 'slider') return {...spec, rows: L.slice(0, 30).map((d, i) => ({name: str(d.name, 80), show: i < 2 ? 'oui' : '', spec: one(d)})), o: {...(spec.o || {}), pos: '50', title: i18n('Deux de mes diagrammes, au curseur')}};
        return {...spec, rows: L.slice(0, 12).reverse().map(d => ({name: str(d.name, 80), caption: str(d.name, 80), spec: one(d)})), o: {...(spec.o || {}), title: i18n('Le récit de mes diagrammes')}};
    }

    /* ═════════ Le catalogue ═════════ */
    const COLOR = (k, label, def) => C(k, label, 'color', {def});
    const GE = 'Généalogie', CA = 'Cartes', TM = 'Temps', RF = 'Réseaux et formes', PR = 'Présenter';
    const MAXO = (def, max = 200) => C('max', 'Au plus', 'number', {min: 1, max, def});
    const PEOPLE = label => C('people', label);
    const SOSA = {key: 'rows', label: 'Les ancêtres', cols: [C('sosa', 'Numéro Sosa', 'number'), C('name', 'Nom'), C('born', 'Année de naissance', 'number')]};
    const NEW = {
        p25delays: {icon: '⏱', label: 'Délais des actes (baptême, inhumation, mariage, par siècle)', group: GE, render: delays, legend: 'bottom', sample: sampleDelays,
            help: 'Combien de jours entre la naissance et le baptême, le décès et l’inhumation, le contrat et le mariage : une boîte (la moitié des actes, la médiane) ou des points, siècle par siècle. On voit le baptême du lendemain devenir celui du dimanche suivant.',
            grids: [{key: 'rows', label: 'Les actes (deux dates au jour près)', cols: [C('kind', 'Sorte', 'select', {choices: Object.entries(DK)}), C('from', 'Première date'), C('to', 'Seconde date'), C('label', 'Qui')]}],
            options: [C('style', 'Dessin', 'select', {choices: [['', 'Boîtes et points'], ['box', 'Boîtes seules'], ['strip', 'Points seuls']]}), C('max', 'Jours au plus sur l’axe (vide : automatique)', 'number', {min: 1, max: 3650}), COLOR('boxColor', 'Couleur des boîtes', '#9ecae1'), COLOR('medColor', 'Couleur de la médiane', '#b03a2e'), COLOR('pointColor', 'Couleur des points', '#1f4e79')]},
        p25renamed: {icon: '🔁', label: 'Prénoms redonnés (après la mort d’un aîné)', group: GE, render: renamed, legend: 'bottom', sample: sampleRenamed,
            help: 'Dans chaque famille, un enfant qui reçoit le prénom d’un frère ou d’une sœur mort avant sa naissance : une frise par famille, un arc entre les deux enfants, et la part de ces prénoms redonnés, période par période.',
            grids: [{key: 'rows', label: 'Les enfants', cols: [C('family', 'Famille'), C('name', 'Prénom'), C('born', 'Année de naissance', 'number'), C('died', 'Année du décès', 'number')]}],
            options: [MAXO(12, 60), COLOR('arcColor', 'Couleur des prénoms redonnés', '#b03a2e'), COLOR('kidColor', 'Couleur des enfants', '#1f4e79')]},
        p25godside: {icon: '🕊', label: 'De quel côté viennent les parrains (père, mère, selon le rang)', group: GE, render: godside, legend: 'bottom', sample: sampleGod,
            help: 'Les parrains et marraines sont-ils pris dans la famille du père, dans celle de la mère, ou ailleurs ? Une barre par rang de naissance : on voit souvent l’aîné tenu par la famille du père, le suivant par celle de la mère.',
            grids: [{key: 'rows', label: 'Les parrains et marraines', cols: [C('child', 'Enfant'), C('rank', 'Rang de naissance', 'number'), C('godparent', 'Parrain ou marraine'), C('role', 'Rôle', 'select', {choices: [['m', 'Parrain'], ['f', 'Marraine']]}), C('side', 'Côté', 'select', {choices: SIDES})]}],
            options: [C('split', 'Parrains et marraines à part', 'check', {def: true}), ...SIDES.map(([, l], i) => COLOR('c' + i, i18n('Couleur : {x}', {x: i18n(l)}), ['#1f4e79', '#b03a2e', '#7b3294', '#bdbdbd', '#eeeeee'][i]))]},
        p25mothers: {icon: '🕯', label: 'Mères décédées peu après une naissance (42 jours, un an)', group: GE, render: mothers, legend: 'bottom', sample: sampleMothers,
            help: 'Pour chaque naissance datée au jour près : la mère est-elle décédée dans les 42 jours, ou dans l’année ? Les nombres, selon l’âge de la mère et le rang de la naissance. Les actes datent ; ils ne disent pas les causes.',
            grids: [{key: 'rows', label: 'Les naissances', cols: [C('mother', 'Mère'), C('mborn', 'Année de naissance de la mère', 'number'), C('birth', 'Date de la naissance'), C('death', 'Date du décès de la mère'), C('rank', 'Rang', 'number')]}],
            options: [COLOR('c42Color', 'Couleur : dans les 42 jours', '#4a4f57'), COLOR('y1Color', 'Couleur : dans l’année', '#a6bddb')]},
        p25dit: {icon: '🏷', label: 'Noms « dit » et surnoms (et comment ils passent)', group: GE, render: dit, legend: 'bottom', sample: sampleDit,
            help: 'Les noms « dit » (« MAZAUD dit La Roche ») et les surnoms : une bande par surnom, une personne par point, et un trait vers l’enfant qui l’a gardé (en pointillés s’il en a changé).',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('person', 'Personne'), C('dit', 'Nom « dit » ou surnom'), C('parent', 'Parent qui le portait'), C('born', 'Année de naissance', 'number')]}],
            options: [MAXO(12, 40), COLOR('changeColor', 'Couleur d’un surnom changé', '#b03a2e'), PALETTE_OPT]},
        p25sigs: {icon: '✍', label: 'Signatures alignées (génération par génération)', group: GE, render: sigs, legend: 'bottom', sample: sampleSigs,
            help: 'Les signatures des ancêtres, découpées dans les actes, rangées par génération ; sans image, « a signé » ou « n’a pas signé ». Pour ajouter une signature : dans la visionneuse d’un acte, « Identifier une signature », puis trace la zone.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('person', 'Personne'), C('gen', 'Génération', 'number'), C('year', 'Année', 'number'), C('signed', 'A signé (oui, non)'), C('image', 'Image (data:…)')]}],
            options: [C('gens', 'Générations', 'range', {min: 1, max: 9, def: 6}), COLOR('paper', 'Fond des cases', '#fbf6ea'), COLOR('yesColor', 'Couleur : a signé', '#2e7d32'), COLOR('noColor', 'Couleur : n’a pas signé', '#b03a2e')]},
        p25owners: {icon: '🏡', label: 'Chaîne de propriété d’un bien (propriétaires et actes)', group: GE, render: owners, legend: 'bottom', sample: sampleOwners,
            help: 'Les propriétaires successifs d’une terre ou d’une maison, sur une frise : une case par propriétaire, une flèche de l’un à l’autre, et l’acte qui a fait passer le bien (vente, partage, dot, succession).',
            grids: [{key: 'rows', label: 'Les propriétaires', cols: [C('property', 'Bien'), C('owner', 'Propriétaire'), C('from', 'Depuis', 'number'), C('to', 'Jusqu’à', 'number'), C('act', 'Acte')]}],
            options: [COLOR('actColor', 'Couleur des actes', '#7a2e1d'), PALETTE_OPT]},
        p25quality: {icon: '✅', label: 'Qualité des fiches (personne × champ, rempli ou manquant)', group: GE, render: quality, legend: 'bottom', sample: sampleQuality,
            help: 'Une ligne par fiche, une colonne par champ (dates et lieux de naissance et de décès, père, mère, source, photo) : rempli ou manquant. Un clic sur un titre range les fiches ; un clic sur une ligne ouvre la fiche (pas en mode consultation).',
            grids: [{key: 'rows', label: 'Les fiches (1 : rempli, 0 : manquant)', cols: [C('person', 'Personne'), C('born', 'Année de naissance', 'number'), ...FIELDS.map(([k, l]) => C(k, l))]}],
            options: [C('sort', SENS('Ranger', 'sort'), 'select', {choices: [['', 'Dans l’ordre du tableau'], ['score', 'Les moins remplies d’abord'], ['name', 'Par nom'], ['born', 'Par année de naissance'], ...FIELDS.map(([k, l]) => [k, i18n('Sans « {f} » d’abord', {f: i18n(l)})])], noKeep: true}), MAXO(60, 500), COLOR('fullColor', 'Couleur : rempli', '#2e7d32'), COLOR('emptyColor', 'Couleur : manquant', '#f4d6d2')]},
        p25srctree: {icon: '📚', label: 'Arbre des sources (original, copie, dérivé, arbre)', group: GE, render: srctree, noLegend: true, sample: sampleSrc,
            help: 'D’où vient chaque source : l’original, ses copies (double, microfilm, numérisation), ce qui en est tiré (relevé, index, transcription), puis les arbres d’autres chercheurs. Plus on s’éloigne de l’original, plus il faut vérifier.',
            grids: [{key: 'rows', label: 'Les sources', cols: [C('name', 'Source'), C('parent', 'Tirée de'), C('level', 'Niveau', 'select', {choices: LEVELS.map(([k, l]) => [k, l])}), C('note', 'Note')]}],
            options: LEVELS.map(([, l], i) => COLOR('c' + i, i18n('Couleur : {x}', {x: i18n(l)}), ['#1f4e79', '#4e79a7', '#f28e2b', '#9c755f'][i]))},
        p25bayes: {icon: '⚖', label: 'Poids des indices (une chaîne bayésienne)', group: GE, render: bayesD, legend: 'bottom', sample: sampleBayes,
            help: 'Une hypothèse, sa probabilité au départ, puis chaque indice avec son rapport de vraisemblance (combien de fois plus probable si l’hypothèse est vraie) : la barre monte ou descend à chaque marche. Une aide au raisonnement, pas une preuve.',
            grids: [{key: 'rows', label: 'Les indices (dans l’ordre)', cols: [C('clue', 'Indice'), C('lr', 'Rapport de vraisemblance (3, 1/2…)'), C('note', 'Note')]}],
            options: [C('hyp', 'L’hypothèse'), C('prior', 'Probabilité au départ', 'number', {unit: '%', min: 0, max: 100, def: 50}), COLOR('barColor', 'Couleur du départ', '#1f4e79'), COLOR('upColor', 'Couleur : renforce', '#2e7d32'), COLOR('downColor', 'Couleur : affaiblit', '#b03a2e')]},
        p25cites: {icon: '👥', label: 'Qui est cité avec qui dans les actes (réseau)', group: GE, render: cites, legend: 'bottom', sample: sampleCites,
            help: 'Les personnes nommées ensemble dans un même acte (les intéressés, les participants, les témoins) : un trait entre deux personnes, d’autant plus épais qu’elles sont citées ensemble souvent. Voisins, cousins, notables du village s’y voient.',
            grids: [{key: 'rows', label: 'Les actes', cols: [C('act', 'Acte'), C('year', 'Année', 'number'), PEOPLE('Personnes citées (séparées par « ; »)')]}],
            options: [C('min', 'Ensemble au moins (fois)', 'number', {min: 1, max: 50, def: 1}), MAXO(40, 150), COLOR('edgeColor', 'Couleur des traits', '#7f8c99'), PALETTE_OPT]},
        p25photos: {icon: '📷', label: 'Qui pose avec qui sur les photos (réseau)', group: GE, render: photos, legend: 'bottom', sample: samplePhotos,
            help: 'Les personnes identifiées sur une même photo : un trait entre deux personnes qui posent ensemble, plus épais quand elles posent souvent ensemble. Les photos restent dans l’ordinateur ; aucun visage n’est cherché ailleurs.',
            grids: [{key: 'rows', label: 'Les photos', cols: [C('photo', 'Photo'), C('year', 'Année', 'number'), PEOPLE('Personnes sur la photo (séparées par « ; »)')]}],
            options: [C('min', 'Ensemble au moins (fois)', 'number', {min: 1, max: 50, def: 1}), MAXO(40, 150), COLOR('edgeColor', 'Couleur des traits', '#7f8c99'), PALETTE_OPT]},
        p25letters: {icon: '✉', label: 'Correspondances en arcs (qui écrit à qui, et quand)', group: GE, render: letters, noLegend: true, sample: sampleLetters,
            help: 'Chaque lettre est un arc, au moment où elle est écrite, de la ligne de l’expéditeur vers celle du destinataire (la pointe). On voit les échanges serrés d’une guerre, les silences, les réponses.',
            grids: [{key: 'rows', label: 'Les lettres', cols: [C('from', 'Expéditeur'), C('to', 'Destinataire'), C('date', 'Date'), C('title', 'Titre')]}],
            options: [MAXO(16, 40), PALETTE_OPT, COLOR('axisColor', 'Couleur des repères', '#1d1d1f')]},
        p25dnatest: {icon: '🧬', label: 'Qui faire tester en ADN ? (les places qui départagent)', group: GE, render: dnatest, legend: 'bottom', sample: sampleDna,
            help: 'Pour une question à plusieurs réponses (qui est le père ?), les places de l’arbre à faire tester — jamais une personne vivante nommée : « un descendant de Jean MAZAUD de père en fils ». En tête, celles dont le résultat départagerait le mieux les hypothèses.',
            grids: [{key: 'hyps', label: 'Les hypothèses', cols: [C('name', 'Hypothèse (réponse possible)')]}, {key: 'rows', label: 'Les places à tester', cols: [C('position', 'Place dans l’arbre'), C('test', 'Test', 'select', {choices: TESTS}), C('meioses', 'Méioses entre les testeurs', 'number'), C('matches', 'Correspondance attendue sous… (hypothèses, « ; »)')]}],
            options: [MAXO(20, 100), COLOR('barColor', 'Couleur des barres', '#1f4e79'), COLOR('dotColor', 'Couleur des correspondances', '#b03a2e')]},
        p25suffix: {icon: '🔤', label: 'Terminaisons des noms de lieux (-ac, -ville, -court, -heim…)', group: GE, render: suffix, legend: 'bottom', sample: sampleSuffix,
            help: 'Les noms de lieux gardent la trace des langues d’autrefois : -ac au sud, -y au nord (le même domaine gallo-romain), -court et -ville du Moyen Âge, -heim et -ange à l’est. Les terminaisons se changent dans le tableau.',
            grids: [{key: 'rows', label: 'Les lieux', cols: [C('name', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]}, {key: 'patterns', label: 'Les terminaisons', cols: [C('suffix', 'Terminaison (-ac)'), C('label', 'Ce qu’elle veut dire')]}],
            options: [C('src', 'Les lieux', 'select', {choices: [['', 'Ceux du tableau'], ['fr', 'Toutes les communes de France']], noKeep: true}), C('others', 'Montrer aussi les autres lieux', 'check'), C('labels', 'Écrire les lieux', 'check', {def: true}), C('bg', 'Fond des départements', 'check', {def: true}), COLOR('landColor', 'Couleur des terres', '#f4f1ea'), COLOR('seaColor', 'Couleur du fond', '#eef2f6'), PALETTE_OPT]},
        p25samescale: {icon: '📐', label: 'Deux lieux à la même échelle (contours à superposer)', group: CA, render: samescale, legend: 'bottom', sample: sampleScale,
            help: 'Deux communes, départements ou pays dessinés à la même échelle (autant de kilomètres par point), l’un sur l’autre : glisse le second pour comparer. Un village de montagne contre une ville, une paroisse contre un département.',
            grids: [{key: 'rows', label: 'Mes contours (si « Mes contours »)', cols: [C('shape', 'Forme'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number')]}],
            options: [C('level', 'Les contours', 'select', {choices: LEVELS2, noKeep: true}), C('a', 'Le premier'), C('b', 'Le second'), COLOR('aColor', 'Couleur du premier', '#1f4e79'), COLOR('bColor', 'Couleur du second', '#b03a2e')]},
        p25strip: {icon: '🛣', label: 'Carte-ruban d’un trajet (étapes en bandes, façon Ogilby)', group: CA, render: strip, legend: 'bottom', sample: sampleStrip,
            help: 'Un trajet déroulé en bandes droites, comme les anciennes cartes routières : les étapes sur la route, les kilomètres, et les lieux à gauche ou à droite du chemin. Pour le voyage d’un conscrit, d’une noce, d’un colporteur.',
            grids: [{key: 'rows', label: 'Les étapes (dans l’ordre)', cols: [C('place', 'Lieu'), C('lat', 'Latitude', 'number'), C('lon', 'Longitude', 'number'), C('km', 'Km depuis le départ (sinon calculés)', 'number'), C('side', 'Où', 'select', {choices: [['', 'Sur la route'], ['l', 'À gauche'], ['r', 'À droite']]}), C('note', 'Note')]}],
            options: [C('strips', 'Bandes', 'range', {min: 1, max: 8, def: 3}), COLOR('roadColor', 'Couleur de la route', '#7a2e1d'), COLOR('ribbonColor', 'Couleur du ruban', '#f3ead6')]},
        p25synchro: {icon: '🗂', label: 'Tableau synchronoptique (colonnes côte à côte le long du temps)', group: TM, render: synchro, noLegend: true, sample: sampleSync,
            help: 'Plusieurs colonnes (des familles, des pays, des thèmes) côte à côte, le temps qui descend : ce qui arrive en même temps se lit sur la même ligne. Une entrée qui dure se marque d’un trait.',
            grids: [{key: 'rows', label: 'Les entrées', cols: [C('column', 'Colonne'), C('year', 'Année', 'number'), C('to', 'Jusqu’à', 'number'), C('text', 'Texte')]}],
            options: [C('step', 'Tranches', 'select', {choices: [['', 'Automatique'], ['10', '10 ans'], ['25', '25 ans'], ['50', '50 ans'], ['100', '100 ans']]}), MAXO(6, 12), PALETTE_OPT, COLOR('gridColor', 'Couleur des traits', '#1d1d1f')]},
        p25connected: {icon: '➰', label: 'Dispersion connectée (deux séries reliées dans le temps)', group: TM, render: connected, noLegend: true, sample: sampleConn,
            help: 'Deux valeurs suivies ensemble : chaque moment est un point (la première en largeur, la seconde en hauteur), reliés dans l’ordre du temps par des flèches, avec les années. On voit les boucles, les retours en arrière.',
            grids: [{key: 'rows', label: 'Les moments', cols: [C('year', 'Année', 'number'), C('x', 'Première valeur', 'number'), C('y', 'Seconde valeur', 'number'), C('label', 'Étiquette')]}],
            options: [C('xLabel', 'Nom de la première valeur'), C('yLabel', 'Nom de la seconde valeur'), COLOR('lineColor', 'Couleur du trajet', '#1f4e79'), COLOR('dotColor', 'Couleur du dernier point', '#b03a2e')]},
        p25circos: {icon: '⭕', label: 'Circos (pistes autour d’un cercle et liens)', group: RF, render: circos, legend: 'bottom', sample: sampleCircos,
            help: 'Des segments autour d’un cercle (des familles, des lieux), des pistes en anneaux avec leurs barres (naissances, décès par siècle), et des liens qui traversent (les mariages). Beaucoup de choses sur une seule figure.',
            grids: [{key: 'segs', label: 'Les segments', cols: [C('name', 'Nom'), C('value', 'Taille', 'number')]}, {key: 'tracks', label: 'Les pistes', cols: [C('segment', 'Segment'), C('track', SENS('Piste', 'track')), C('bin', 'Case (siècle…)'), C('value', 'Valeur', 'number')]}, {key: 'links', label: 'Les liens', cols: [C('from', 'De'), C('to', 'Vers'), C('value', 'Valeur', 'number')]}],
            options: [PALETTE_OPT, COLOR('ringColor', 'Couleur du fond des pistes', '#f1f2f4')]},
        p25adjmatrix: {icon: '🔳', label: 'Réseau en matrice (à réordonner : nom, degré, grappes)', group: RF, render: adjmatrix, legend: 'bottom', sample: sampleAdj,
            help: 'Un réseau en tableau : une ligne et une colonne par élément, une case foncée quand ils sont liés. Rangé par nom, par nombre de liens, ou en grappes : les groupes apparaissent en blocs le long de la diagonale.',
            grids: [{key: 'rows', label: 'Les liens', cols: [C('from', 'De'), C('to', 'Vers'), C('value', 'Poids', 'number')]}],
            options: [C('order', SENS('Ranger', 'sort'), 'select', {choices: [['', 'Par nom'], ['degree', 'Par nombre de liens'], ['cluster', 'En grappes']]}), C('directed', 'Liens orientés (de → vers)', 'check'), MAXO(40, 120), COLOR('cellColor', 'Couleur des cases', '#1f4e79')]},
        p25bricks: {icon: '🧱', label: 'Mur de briques des ancêtres (une rangée par génération)', group: RF, render: bricks, legend: 'bottom', sample: sampleBricks,
            help: 'Une brique par ancêtre, une rangée par génération, la personne de départ en bas : le côté du père à gauche, celui de la mère à droite. Les trous du mur sont les ancêtres encore inconnus.',
            grids: [SOSA], options: [C('gens', 'Générations', 'range', {min: 1, max: 10, def: 6}), C('gaps', 'Dessiner les trous', 'check', {def: true}), COLOR('paterColor', 'Côté du père', '#8c3b2a'), COLOR('materColor', 'Côté de la mère', '#c9813b'), COLOR('rootColor', 'La personne de départ', '#5a4632')]},
        p25pixel: {icon: '👾', label: 'Arbre en pixels (une affiche, toujours la même pour le même arbre)', group: RF, render: pixel, legend: 'bottom', sample: samplePixel,
            help: 'Ton arbre en pixels, comme un vieux jeu vidéo : le tronc, une branche par ancêtre, une touffe de feuilles colorée selon le nom. Toujours le même dessin pour le même arbre ; à imprimer en affiche.',
            grids: [SOSA], options: [C('gens', 'Générations', 'range', {min: 1, max: 9, def: 7}), COLOR('skyColor', 'Couleur du ciel', '#dbe9f6'), COLOR('barkColor', 'Couleur du bois', '#6b4226'), COLOR('groundColor', 'Couleur du sol', '#4e7a3a'), PALETTE_OPT]},
        p25story: {icon: '🎬', label: 'Récit animé (des diagrammes enregistrés, pas à pas)', group: PR, render: story, noLegend: true, sample: sampleStory,
            help: 'Une suite d’étapes : chacune est un diagramme enregistré avec sa légende. ◀ et ▶ pour avancer, ou la lecture automatique ; ▶ Lecture en fait une vidéo (WebM) à partager.',
            grids: [{key: 'rows', label: 'Les étapes (dans l’ordre)', cols: [C('name', 'Nom'), C('caption', 'Légende'), C('spec', 'Diagramme (enregistré)')]}],
            options: [C('step', 'Étape montrée', 'number', {min: 1, max: 40, def: 1}), C('secs', 'Secondes par étape (lecture automatique)', 'range', {min: 1, max: 20, def: 4}), COLOR('capColor', 'Couleur des légendes', '#fff1a8')]},
        p25slider: {icon: '↔', label: 'Deux diagrammes à curseur (avant, après)', group: PR, render: slider, noLegend: true, sample: sampleSlider,
            help: 'Deux de tes diagrammes enregistrés l’un sur l’autre, et un curseur à glisser : à gauche le premier, à droite le second. Pour comparer deux époques, deux branches, deux versions.',
            grids: [{key: 'rows', label: 'Les diagrammes', cols: [C('name', 'Nom'), C('show', 'Montrer (oui)'), C('spec', 'Diagramme (enregistré)')]}],
            options: [C('pos', 'Position du curseur', 'range', {unit: '%', min: 0, max: 100, def: 50, noKeep: true}), COLOR('handleColor', 'Couleur du curseur', '#1d1d1f')]},
    };
    const APPS = {
        p25bayes: [['dup', '✅ Le doublon possible le plus ressemblant (Contrôle de ma base)', bayesFrom], ['dup2', '✅ Le deuxième doublon possible (Contrôle de ma base)', bayesFrom]],
        p25delays: [['base', '🌳 Les actes datés au jour près de ma base', delaysFrom]], p25renamed: [['base', '🌳 Les fratries de ma base', renamedFrom]], p25godside: [['base', '🕊 Les parrains et marraines de ma base', godFrom]],
        p25mothers: [['base', '🌳 Les naissances et les mères de ma base', mothersFrom]], p25dit: [['base', '🏷 Les noms « dit » et surnoms de ma base', ditFrom]], p25sigs: [['base', '✍ Les signatures de mes ancêtres', sigsFrom]],
        p25owners: [['base', '🏡 Les parcelles du cadastre de ma base', ownersFrom]], p25quality: [['base', '✅ Les fiches de ma base', qualityFrom]], p25srctree: [['base', '📚 Les sources de ma base', srcFrom]],
        p25cites: [['base', '👥 Les actes de ma base (participants et témoins)', citesFrom]], p25photos: [['base', '📷 Les personnes identifiées sur mes photos', photosFrom]], p25letters: [['base', '✉ Mes correspondances (Documents)', lettersFrom]],
        p25dnatest: [['base', '🧬 Une hypothèse ouverte de ma recherche, et l’arbre', dnaFrom]], p25suffix: [['base', '🌳 Les lieux de ma famille', suffixFrom], ['fr', '🗺 Toutes les communes de France', suffixFrom]],
        p25samescale: [['base', '🌳 Les deux communes où naissent le plus de mes ancêtres', scaleFrom]], p25strip: [['base', '👤 Les lieux de la vie de la personne de départ', stripFrom]],
        p25synchro: [['base', '🌳 Les naissances des quatre noms les plus portés de ma base', syncFrom]], p25connected: [['base', '🌳 Naissances et décès de ma base, décennie par décennie', connFrom]],
        p25circos: [['base', '🌳 Les noms de ma base : naissances, décès, mariages', circosFrom]], p25adjmatrix: [['marr', '💍 Les mariages entre les noms de ma base', adjFrom], ['cites', '👥 Qui est cité avec qui dans les actes', adjFrom]],
        p25bricks: [['base', '🌳 Mes ancêtres (8 générations)', s => ancFrom(s, 8)]], p25pixel: [['base', '🌳 Mes ancêtres (7 générations)', s => ancFrom(s, 7)]],
        p25story: [['saved', '💾 Mes diagrammes enregistrés', savedFrom]], p25slider: [['slider', '💾 Mes diagrammes enregistrés (les deux derniers montrés)', savedFrom]],
    };
    const GEO = new Set(['p25suffix', 'p25samescale']);
    const AFTER = {p25quality: qualityAfter, p25samescale: scaleAfter, p25story: storyAfter, p25slider: sliderAfter};
    Object.entries(NEW).forEach(([k, kind]) => {
        const s0 = kind.sample; kind.sample = () => withSaved(k, s0());
        Object.assign(kind, {vector: true, noCrit: true, app: appOf(k, APPS[k] || [])});
        kind.afterDraw = (prev, api) => { try { AFTER[k]?.(prev, api); } catch (_) {} keep(k, api); };
        if (!K[k]) K[k] = kind;
    });
    // 🎬 le récit : ▶ Lecture passe les étapes (une vidéo WebM ou MP4, avec les outils de l'éditeur)
    if (K.p25story === NEW.p25story) NEW.p25story.time = {range: spec => [0, Math.max(0, stepsOf(spec).length - 1)], at: (spec, y) => { spec.o = {...(spec.o || {}), __step: Math.round(y)}; return spec; }};
    ext.diagramPlus25 = {KINDS: Object.keys(NEW), dayOf, daysBetween, delaysOf, renamedOf, godSides, maternal, coEdges, bayes, parseLR, discrim, suffixOf, mainWord, toKm, zoneByName, ringsOf, orderOf, pixelGrid, srcLevel, stripStops, specOf, nest, pOf};
})();
