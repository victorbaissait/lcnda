/* LCNDA — 📊 Les 7 diagrammes manquants (maquette approuvée : docs/design/diagrammes-manquants.html ; mêmes outils que le lot 17 : ext.diagramLot17.H) :
 *  ADN :
 *   🧬 Éventail du chromosome X — un choix « Colorer selon : peut transmettre le X » de l'Éventail d'ascendance (fan, heritage-diagram-genea.js)
 *      et un modèle à part dans le catalogue (K.fan.presets, groupe « ADN ») : seules les places qui ont pu te transmettre ton X sont en couleur ;
 *   🫧 p7cmseg    — Nuage cM × nombre de segments : beaucoup de petits morceaux pour peu de cM = parenté proposée à prendre avec prudence ;
 *   ▦ p7testers  — Tableau des testeurs de la famille : cM mesurés entre chaque paire, en rouge hors de la fourchette de la parenté de l'arbre ;
 *  Couples et familles : 🤰 p7fertility — Naissances selon l'âge de la mère (pour 1 000 femmes mariées, deux époques, âge moyen au dernier enfant) ;
 *  Généalogie : 🪜 p7birthrank — Rang de naissance des ancêtres directs, génération par génération ;
 *  Ma recherche : ⚖ p7sexratio — Garçons et filles trouvés (garçons pour 100 filles, époque par époque, à côté de la valeur normale, 105) ;
 *  Statistiques : 🔻 p7funnel — Graphique en entonnoir (un taux par commune, avec des limites qui se resserrent ; tout taux, décès avant 1 an au départ).
 * « Partir des données » : la base (anim_people) avec la règle des exports — une fiche confidentielle n'est jamais prise, un vivant n'est jamais
 * nommé ; l'ADN (api dna) : les testeurs et les correspondances ne sont jamais nommés (des lettres, des initiales) ; l'entonnoir : des comptes par
 * commune (api diagram_lot17&what=p7funnel, lib/diagram_plus7.php). Rien ne part sur Internet. Pas d'estimation d'« origine ethnique ».
 * 📐 Améliorer dans l'atelier de mise en page (ext.layoutKit) : le dessin dans une page, titre et légende à écrire.
 * Essai : tests/test-diagrammes-plus7.js. API : LCNDA_EXT.diagramPlus7.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS;
    const {i18n, esc, num, color, clamp, r2, fmt, textW, cut, T, tip, rowsOf, str, C, empty, mix, pick, INK, MUTED, LINE, ticks, wrap, lines, base, rootOf, sosaOf, appOf, sampleAnc} = L17.H;
    const A = () => window.LCNDA_APP;
    const ok = Number.isFinite;
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const COLOR = (k, label, def) => C(k, label, 'color', {def});
    const nz = v => (ok(num(v)) ? num(v) : NaN);
    const pct = (v, d = 1) => `${fmt(v * 100, d)} %`;
    const axisLine = (x1, y1, x2, y2, op = .5) => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${INK}" stroke-opacity="${op}"/>`;
    const grid = (x1, y1, x2, y2) => `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${LINE}" stroke-width=".7"/>`;
    /** un nom de correspondance ou de testeur, jamais en entier : « Claire DURAND » → « C. D. » */
    const initials = n => String(n || '').split(/[\s-]+/).filter(w => /\p{L}/u.test(w)).slice(0, 3).map(w => [...w.normalize('NFC')].find(ch => /\p{L}/u.test(ch)).toUpperCase() + '.').join(' ') || '?';

    /* ═════════ 🧬 Le chromosome X : qui a pu me le transmettre ? ═════════ */
    /** un homme reçoit son X de sa mère seule, une femme de son père et de sa mère : la place s (Sosa) a-t-elle pu transmettre le X à la personne 1 ? */
    function xCan(s, rootMale) {
        let c = Math.floor(num(s)); if (!(c >= 1)) return false;
        while (c > 1) { const child = c >> 1, childMale = child === 1 ? !!rootMale : child % 2 === 0; if (c % 2 === 0 && childMale) return false; c = child; }
        return true;
    }
    /** combien de places de la génération g (1 = la personne, 2 = ses parents…) ont pu transmettre le X (des nombres de Fibonacci) */
    const xCount = (g, rootMale) => { let n = 0; for (let s = 2 ** (g - 1); s < 2 ** g; s++) if (xCan(s, rootMale)) n++; return n; };
    const XCAT = {m: 'Homme qui a pu transmettre le X', f: 'Femme qui a pu transmettre le X', no: 'N’a pas pu transmettre le X'};
    const XCOL = {m: '#4e79a7', f: '#e15759', no: '#d5d9df'};
    const xCats = () => ['m', 'f', 'no'].map(k => ({value: i18n(XCAT[k]), color: XCOL[k]}));
    const xValue = (s, rootMale) => (s === 1 ? i18n(rootMale ? XCAT.m : XCAT.f) : !xCan(s, rootMale) ? i18n(XCAT.no) : i18n(s % 2 === 0 ? XCAT.m : XCAT.f));
    const xSub = (gens, male) => i18n('{n} places sur {m} ont pu transmettre le X', {n: xCount(gens, male), m: 2 ** (gens - 1)});
    function sampleX() {
        const gens = 5, names = new Map(sampleAnc(gens).map(r => [Number(r.sosa), r.name]));
        const rows = []; for (let s = 1; s < 2 ** gens; s++) rows.push({sosa: String(s), name: s === 1 ? i18n('Moi') : names.get(s) || '', value: xValue(s, true), detail: ''});
        return {o: {title: i18n('Éventail du chromosome X'), subtitle: i18n('Exemple') + ' — ' + xSub(gens, true), shape: 'half', gens, scale: 'cat', labels: '', xchr: true}, rows, cats: xCats()};
    }
    /** « Colorer selon : peut transmettre le X » (l'Éventail d'ascendance, onglet Depuis l'app) : toutes les places, connues ou non */
    async function fanX(spec, rootId, gens) {
        const D = await base(), root = D.byId.get(Number(rootId)) || rootOf(D);
        if (root.g !== 'm' && root.g !== 'f') throw new Error(i18n('Le sexe de la personne au centre n’est pas connu : il décide d’où vient son X.'));
        gens = clamp(Math.round(num(gens) || 5), 3, 10);
        const male = root.g === 'm', S = sosaOf(D, root, gens), rows = [];
        for (let s = 1; s < 2 ** gens; s++) { const p = S.get(s), living = p && D.isLiving(p);
            rows.push({sosa: String(s), name: !p ? '' : living ? (s === 1 && p.id === D.startId ? i18n('Moi') : '') : D.nameOf(p), value: xValue(s, male), detail: p && !living ? [p.by, p.dy].filter(ok).join('–') : ''}); }
        spec.rows = rows; spec.cats = xCats();
        spec.o = {...(spec.o || {}), gens, scale: 'cat', min: '', max: '', unit: '', xchr: true, title: i18n('Éventail du chromosome X'), subtitle: xSub(gens, male)};
        return i18n('{n} places colorées selon le chromosome X.', {n: rows.length});
    }

    /* ═════════ 🫧 Nuage cM × nombre de segments ═════════ */
    const cmRows = spec => rowsOf(spec, 'rows', 3000).map((r, i) => ({i, name: str(r.name, 80), cm: nz(r.cm), segs: nz(r.segs), side: str(r.side, 30)})).filter(r => ok(r.cm) && ok(r.segs) && r.cm > 0 && r.segs > 0);
    /** beaucoup de petits morceaux : au moins 4 segments, et moins de avg cM par segment en moyenne */
    const cmFlag = (r, avg) => r.segs >= 4 && r.cm / r.segs < avg;
    function cmseg(spec, W, fs) {
        const o = spec.o || {}, list = cmRows(spec); if (!list.length) return empty(W, fs, 'Ajoute des correspondances ADN : cM partagés et nombre de segments.');
        const avg = clamp(nz(o.avg) || 10, 2, 60), dotC = color(o.dotColor, '#4e79a7'), flagC = color(o.flagColor, '#e8a33d'), lineC = color(o.lineColor, '#8a94a6');
        const left = fs * 2.8, bottom = fs * 3, top = fs * 2.4, plotW = Math.max(80, W - left - fs), plotH = clamp(nz(o.height) || W * .5, 160, 900);
        const tx = ticks(0, Math.max(...list.map(r => r.cm)) * 1.05, W < 500 ? 4 : 6), ty = ticks(0, Math.max(...list.map(r => r.segs)) * 1.1, 5);
        const X = v => left + v / (tx.hi || 1) * plotW, Y = v => top + plotH - v / (ty.hi || 1) * plotH;
        let svg = '';
        tx.ticks.forEach(v => { svg += grid(X(v), top, X(v), top + plotH) + T(X(v), top + plotH + fs * .9, fmt(v, 0), {size: fs * .8, fill: MUTED}); });
        ty.ticks.forEach(v => { svg += grid(left, Y(v), left + plotW, Y(v)) + T(left - 5, Y(v), fmt(v, 0), {size: fs * .8, fill: MUTED, anchor: 'end'}); });
        svg += axisLine(left, top + plotH, left + plotW, top + plotH) + axisLine(left, top, left, top + plotH);
        // la ligne « avg cM par segment » : au-dessus d'elle, les morceaux sont petits
        const xEnd = Math.min(tx.hi, ty.hi * avg), yEnd = xEnd / avg;
        svg += `<line data-p7-avg="${avg}" x1="${r2(X(0))}" y1="${r2(Y(0))}" x2="${r2(X(xEnd))}" y2="${r2(Y(yEnd))}" stroke="${lineC}" stroke-width="1.4" stroke-dasharray="5 4"/>`;
        const lab = i18n('{v} cM par segment', {v: fmt(avg, 1)}), lw = textW(lab, fs * .75);
        svg += T(Math.min(X(xEnd) - 4, left + plotW - lw / 2), Math.max(top + fs * .6, Y(yEnd) - fs * .7), lab, {size: fs * .75, fill: MUTED, anchor: 'end'});
        const rad = clamp(nz(o.dot) || fs * .38, 2, 12), flagged = list.filter(r => cmFlag(r, avg)), nLab = clamp(Math.round(nz(o.labels ?? 5) || 0), 0, 30);
        const named = new Set(list.slice().sort((a, b) => b.cm - a.cm).slice(0, nLab).map(r => r.i));
        list.forEach(r => { const f = cmFlag(r, avg), c = f ? flagC : dotC;
            svg += `<circle data-p7-pt="${r.i}" data-flag="${f ? 1 : 0}" cx="${r2(X(r.cm))}" cy="${r2(Y(r.segs))}" r="${r2(rad)}" fill="${c}" fill-opacity=".85" stroke="#ffffff" stroke-width=".8">${tip(i18n('{name} : {cm} cM en {n} segments ({avg} cM par segment)', {name: r.name || '?', cm: fmt(r.cm, 1), n: fmt(r.segs, 0), avg: fmt(r.cm / r.segs, 1)}) + (f ? ' — ' + i18n('beaucoup de petits morceaux : ancêtres communs multiples ?') : ''))}</circle>`;
            if (named.has(r.i) && r.name) { const w = textW(r.name, fs * .72), x = X(r.cm); svg += T(x + rad + 3 + w > left + plotW ? x - rad - 3 : x + rad + 3, Y(r.segs), r.name, {size: fs * .72, anchor: x + rad + 3 + w > left + plotW ? 'end' : 'start'}); } });
        const msg = flagged.length ? i18n('{k} sur {n} : beaucoup de petits morceaux pour peu de cM. Parenté proposée à prendre avec prudence (ancêtres communs multiples ?).', {k: flagged.length, n: list.length}) : i18n('Aucune correspondance n’a beaucoup de petits morceaux pour peu de cM.');
        svg = `<g data-p7-flagged="${flagged.length}">${lines(W / 2, fs * .9, wrap(msg, W * .96, fs * .8, 2), fs * .8, {fill: flagged.length ? '#8a4b00' : MUTED})}</g>` + svg;
        svg += T(left + plotW / 2, top + plotH + fs * 2.2, i18n('cM partagés'), {size: fs * .85, fill: MUTED}) + T(fs * .7, top + plotH / 2, i18n('segments'), {size: fs * .85, fill: MUTED, rotate: -90});
        return {h: top + plotH + bottom, svg, legend: [{label: SENS('Correspondance', 'match'), color: dotC}, {label: i18n('Beaucoup de petits morceaux'), color: flagC}], desc: i18n('Nuage cM × segments : {n} correspondances, {k} avec beaucoup de petits morceaux.', {n: list.length, k: flagged.length})};
    }

    /* ═════════ ▦ Tableau des testeurs de la famille ═════════ */
    const SCP = () => (typeof ext.diagramAdnChiffres?.SCP === 'function' ? ext.diagramAdnChiffres.SCP() : []);
    const scpOf = code => SCP().find(r => r[1] === code) || null;
    /** la parenté (code du Shared cM Project) d'après les générations qui séparent chacun de l'ancêtre commun le plus proche */
    function relCode(da, db, full = true) {
        const lo = Math.min(da, db), hi = Math.max(da, db);
        if (!(lo >= 0) || !(hi >= 1)) return '';
        if (lo === 0) return {1: 'P', 2: 'GP', 3: 'GGP'}[hi] || '';
        if (lo === 1) return hi === 1 ? (full ? 'FS' : 'HS') : hi === 2 ? (full ? 'AU' : 'HAU') : hi === 3 ? 'GAU' : '';
        const deg = lo - 1, rem = hi - lo;
        if (deg === 1) return rem === 0 ? (full ? '1C' : 'H1C') : rem === 1 ? (full ? '1C1R' : 'H1C1R') : rem === 2 ? '1C2R' : '';
        if (deg === 2) return rem === 0 ? (full ? '2C' : 'H2C') : rem === 1 ? '2C1R' : rem === 2 ? '2C2R' : '';
        if (deg === 3) return rem === 0 ? (full ? '3C' : 'H3C') : rem === 1 ? '3C1R' : '';
        return rem === 0 ? (deg === 4 ? '4C' : deg === 5 ? '5C' : '6C') : '';
    }
    function upMap(D, id, max = 12) {
        const m = new Map([[id, 0]]); let cur = [id];
        for (let g = 1; g <= max && cur.length; g++) { const nx = []; cur.forEach(x => { const p = D.byId.get(x); [p?.fa, p?.mo].forEach(q => { if (q && D.byId.has(q) && !m.has(q)) { m.set(q, g); nx.push(q); } }); }); cur = nx; }
        return m;
    }
    /** {da, db, full, code} : da générations de a jusqu'à l'ancêtre commun, db de b ; full : deux ancêtres communs (un couple) */
    function relation(D, a, b) {
        if (!a || !b || a === b || !D.byId.has(a) || !D.byId.has(b)) return null;
        const ua = upMap(D, a), ub = upMap(D, b); let best = null;
        ua.forEach((da, x) => { const db = ub.get(x); if (db === undefined) return; if (!best || da + db < best.da + best.db || (da + db === best.da + best.db && Math.abs(da - db) < Math.abs(best.da - best.db))) best = {da, db}; });
        if (!best) return null;
        // un seul ancêtre commun : « demi » seulement si l'autre parent est connu d'un côté et n'est pas le même (un parent qu'on ne connaît pas ne prouve rien, comme qm_kinship)
        const com = [...ua].filter(([x, d]) => d === best.da && ub.get(x) === best.db).map(([x]) => x);
        const kids = (m, d) => [...m].filter(([x, g]) => g === d - 1 && [D.byId.get(x)?.fa, D.byId.get(x)?.mo].includes(com[0])).map(([x]) => D.byId.get(x)), other = p => (p.fa === com[0] ? p.mo : p.fa) || 0;
        const full = Math.min(best.da, best.db) === 0 || com.length >= 2 || kids(ua, best.da).some(x => kids(ub, best.db).some(y => other(x) === other(y)));
        return {...best, full, code: relCode(best.da, best.db, full)};
    }
    /** le mot de la parenté de b vu de a (« sœur », « oncle », « cousin ») */
    function relWord(rel, sex) {
        if (!rel) return ''; const f = sex === 'f', {da, db} = rel, w = (m, fe) => i18n(f ? fe : m);
        if (da === 1 && db === 0) return w('père', 'mère'); if (da === 0 && db === 1) return w('fils', 'fille');
        if (da === 2 && db === 0) return w('grand-père', 'grand-mère'); if (da === 0 && db === 2) return w('petit-fils', 'petite-fille');
        if (da === 3 && db === 0) return w('arrière-grand-père', 'arrière-grand-mère'); if (da === 0 && db === 3) return w('arrière-petit-fils', 'arrière-petite-fille');
        if (da === 1 && db === 1) return rel.full ? w('frère', 'sœur') : w('demi-frère', 'demi-sœur');
        if (da === 2 && db === 1) return w('oncle', 'tante'); if (da === 1 && db === 2) return w('neveu', 'nièce');
        if (da === 3 && db === 1) return w('grand-oncle', 'grand-tante'); if (da === 1 && db === 3) return w('petit-neveu', 'petite-nièce');
        return Math.min(da, db) >= 2 ? w('cousin', 'cousine') : '';
    }
    const testerRows = spec => rowsOf(spec, 'rows', 600).map(r => ({a: str(r.a, 60), b: str(r.b, 60), cm: nz(r.cm), rel: str(r.rel, 12)})).filter(r => r.a && r.b && r.a !== r.b);
    /** une paire hors de la fourchette de la parenté annoncée par l'arbre */
    const testerCheck = (cm, code) => { const s = scpOf(code); if (!s || !ok(cm)) return {s, warn: false}; return {s, warn: cm < s[3] || cm > s[4]}; };
    function testers(spec, W, fs) {
        const o = spec.o || {}, list = testerRows(spec); if (!list.length) return empty(W, fs, 'Ajoute les paires de testeurs : qui, avec qui, combien de cM, et la parenté de l’arbre.');
        const names = []; list.forEach(r => [r.a, r.b].forEach(n => { if (!names.includes(n)) names.push(n); }));
        const N = names.slice(0, 12), pair = new Map(); list.forEach(r => { const i = N.indexOf(r.a), j = N.indexOf(r.b); if (i < 0 || j < 0) return; pair.set(i + ',' + j, r); pair.set(j + ',' + i, r); });
        const okC = color(o.okColor, '#d8ecd9'), warnC = color(o.warnColor, '#f3c1bd'), noneC = color(o.noneColor, '#eef0f3'), lf = fs * .85;
        const labW = Math.min(W * .3, Math.max(...N.map(n => textW(n, lf))) + 8), cs = clamp((W - labW - 4) / N.length, fs * 2.2, fs * 6.5), top = fs * 1.6;
        let svg = '', warns = [];
        N.forEach((n, j) => { svg += T(labW + (j + .5) * cs, top - fs * .6, cut(n, cs - 2, lf), {size: lf, weight: 700}); });
        N.forEach((n, i) => {
            const y = top + i * cs; svg += T(labW - 6, y + cs / 2, cut(n, labW - 8, lf), {size: lf, weight: 700, anchor: 'end'});
            N.forEach((m, j) => {
                const x = labW + j * cs, r = pair.get(i + ',' + j);
                if (i === j) { svg += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(cs)}" height="${r2(cs)}" fill="${LINE}" fill-opacity=".55" stroke="#ffffff"/>`; return; }
                if (!r) { svg += `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(cs)}" height="${r2(cs)}" fill="${noneC}" stroke="#ffffff">${tip(i18n('{a} et {b} : pas de chiffre', {a: n, b: m}))}</rect>`; return; }
                const {s, warn} = testerCheck(r.cm, r.rel), fill = !s || !ok(r.cm) ? noneC : warn ? warnC : okC;
                if (warn && i < j) warns.push({a: n, b: m, cm: r.cm, s});
                const t = ok(r.cm) ? fmt(r.cm, 0) + (warn ? ' ⚠' : '') : '–';
                svg += `<g data-p7-cell="${i}-${j}" data-warn="${warn ? 1 : 0}"><rect x="${r2(x)}" y="${r2(y)}" width="${r2(cs)}" height="${r2(cs)}" fill="${fill}" stroke="#ffffff">${tip(i18n('{a} et {b} : {cm} cM', {a: n, b: m, cm: ok(r.cm) ? fmt(r.cm, 0) : '?'}) + (s ? ' — ' + i18n('l’arbre dit « {rel} » (attendu : {min} à {max} cM)', {rel: i18n(s[0]), min: fmt(s[3], 0), max: fmt(s[4], 0)}) : ''))}</rect>`
                    + (cs >= textW(t, fs * .8) + 4 ? T(x + cs / 2, y + cs / 2, t, {size: fs * .8, weight: warn ? 700 : 400, fill: warn ? '#8a1c12' : INK}) : '') + '</g>';
            });
        });
        let h = top + N.length * cs + fs * .6;
        warns.slice(0, 6).forEach(w => { const txt = i18n('⚠ {a} – {b} : {cm} cM, mais l’arbre dit « {rel} » (attendu : {min} à {max} cM). Lien à revérifier.', {a: w.a, b: w.b, cm: fmt(w.cm, 0), rel: i18n(w.s[0]), min: fmt(w.s[3], 0), max: fmt(w.s[4], 0)});
            const ls = wrap(txt, W * .98, fs * .8, 2); ls.forEach((l, k) => { svg += T(0, h + fs * .7 + k * fs, l, {size: fs * .8, anchor: 'start', fill: '#8a1c12'}); }); h += ls.length * fs + fs * .3; });
        svg = `<g data-p7-warns="${warns.length}">${svg}</g>`;
        return {h: h + fs * .4, svg, legend: [{label: i18n('Comme l’arbre l’annonce'), color: okC}, {label: i18n('Loin de ce que l’arbre annonce'), color: warnC}, {label: i18n('Pas de chiffre ou parenté inconnue'), color: noneC}],
            desc: i18n('Tableau des testeurs : {n} testeurs, {w} paires à revérifier.', {n: N.length, w: warns.length})};
    }

    /* ═════════ 🤰 Naissances selon l'âge de la mère ═════════ */
    const AGES = [15, 20, 25, 30, 35, 40, 45];
    const ageLabel = a => `${a}-${a + 4}`;
    /** les familles suivies jusqu'au bout (mariage daté, mère née, union jusqu'à ses 45 ans au moins) : naissances pour 1 000 années de mariage, par tranche d'âge */
    function fertility(D, cut = 1800) {
        const eras = [{key: 0, name: i18n('Mariées avant {y}', {y: cut}), births: AGES.map(() => 0), expo: AGES.map(() => 0), last: [], n: 0}, {key: 1, name: i18n('Mariées à partir de {y}', {y: cut}), births: AGES.map(() => 0), expo: AGES.map(() => 0), last: [], n: 0}];
        const seen = new Set();
        (D.couples || []).forEach(c => {
            let h = D.byId.get(c[0]), w = D.byId.get(c[1]); if (!h || !w) return; if (h.g === 'f' || w.g === 'm') [h, w] = [w, h];
            const y = num(c[2]), key = h.id + ':' + w.id; if (seen.has(key) || w.g !== 'f' || !ok(y) || !ok(w.by) || D.isLiving(w) || D.isLiving(h)) return; seen.add(key);
            const end = Math.min(ok(w.dy) ? w.dy : NaN, ok(h.dy) ? h.dy : NaN), mAge = y - w.by, eAge = end - w.by;
            if (!ok(end) || mAge < 12 || mAge > 49 || eAge < 45) return;
            const E = eras[y < cut ? 0 : 1]; E.n++;
            AGES.forEach((a, i) => { E.expo[i] += Math.max(0, Math.min(a + 5, 50, eAge) - Math.max(a, mAge)); });
            const kids = (D.kids.get(w.id) || []).map(id => D.byId.get(id)).filter(k => k && k.fa === h.id && ok(k.by));
            let last = -1; kids.forEach(k => { const age = k.by - w.by, i = AGES.findIndex(a => age >= a && age < a + 5); if (i >= 0) E.births[i]++; if (age >= 12 && age < 55) last = Math.max(last, age); });
            if (last >= 0) E.last.push(last);
        });
        return eras.map(E => ({name: E.name, n: E.n, rates: E.expo.map((x, i) => (x > 0 ? E.births[i] / x * 1000 : null)), last: E.last.length ? E.last.reduce((s, v) => s + v, 0) / E.last.length : null})).filter(E => E.n > 0);
    }
    function fertilityChart(spec, W, fs) {
        const o = spec.o || {}, series = (Array.isArray(spec.series) && spec.series.length ? spec.series : [{name: i18n('Valeur')}]).slice(0, 6).map((s, j) => ({name: str(s?.name, 60) || i18n('Série {n}', {n: j + 1}), color: pick(spec, j, s?.color)}));
        const cats = rowsOf(spec, 'rows', 40).map(r => ({label: str(r.label, 20), v: series.map((_, j) => (ok(nz(r['s' + j])) ? nz(r['s' + j]) : null))})).filter(c => c.label);
        const vals = cats.flatMap(c => c.v.filter(v => v !== null)); if (!cats.length || !vals.length) return empty(W, fs, 'Ajoute les tranches d’âge de la mère et les naissances pour 1 000 femmes (une colonne par époque).');
        const left = fs * 3.6, top = fs * .8, plotW = Math.max(80, W - left - fs), plotH = clamp(nz(o.height) || W * .45, 150, 800), ty = ticks(0, Math.max(...vals) * 1.08, 5);
        const X = i => left + (cats.length > 1 ? i / (cats.length - 1) : .5) * plotW, Y = v => top + plotH - v / (ty.hi || 1) * plotH;
        let svg = '';
        ty.ticks.forEach(v => { svg += grid(left, Y(v), left + plotW, Y(v)) + T(left - 5, Y(v), fmt(v, 0), {size: fs * .78, fill: MUTED, anchor: 'end'}); });
        const step = cats.length > 1 ? plotW / (cats.length - 1) : plotW; const lf = Math.min(fs * .78, step / Math.max(1, textW('45-49', 1)) * .95);
        cats.forEach((c, i) => { svg += T(X(i), top + plotH + fs * .9, c.label, {size: lf, fill: MUTED}); });
        svg += axisLine(left, top + plotH, left + plotW, top + plotH);
        // l'âge moyen au dernier enfant : un trait vertical pour chaque époque (les tranches « 25-29 » donnent la place d'un âge)
        const los = cats.map(c => nz((c.label.match(/^\s*(\d{1,2})/) || [])[1]));
        const xAge = age => { if (los.some(v => !ok(v)) || cats.length < 2) return NaN; for (let i = 0; i < los.length - 1; i++) if (age < los[i + 1] + 2.5) return X(i) + (age - los[i] - 2.5) / (los[i + 1] - los[i]) * (X(i + 1) - X(i)); return X(los.length - 1) + (age - los.at(-1) - 2.5) / 5 * step; };
        const lastOf = new Map(rowsOf(spec, 'last', 20).map(r => [str(r.era, 60), nz(r.age)]).filter(([k, v]) => k && ok(v)));
        let lab = 0;
        series.forEach((s, j) => { const a = lastOf.get(s.name), x = ok(a) ? xAge(a) : NaN; if (!ok(x) || x < left - 1 || x > left + plotW + 1) return;
            svg += `<line data-p7-last="${j}" data-v="${r2(a)}" x1="${r2(x)}" y1="${r2(top)}" x2="${r2(x)}" y2="${r2(top + plotH)}" stroke="${s.color}" stroke-width="1.6" stroke-dasharray="4 3">${tip(i18n('{era} : âge moyen au dernier enfant, {a} ans', {era: s.name, a: fmt(a, 1)}))}</line>`
                + T(x + 3, top + fs * (.6 + lab++ * 1.1), i18n('{a} ans', {a: fmt(a, 0)}), {size: fs * .8, anchor: 'start', weight: 700, fill: mix(s.color, '#000000', .25)}); });
        series.forEach((s, j) => { const pts = cats.map((c, i) => [i, c.v[j]]).filter(([, v]) => v !== null);
            if (pts.length > 1) svg += `<polyline points="${pts.map(([i, v]) => `${r2(X(i))},${r2(Y(v))}`).join(' ')}" fill="none" stroke="${s.color}" stroke-width="2.4" stroke-linejoin="round"/>`;
            pts.forEach(([i, v]) => { svg += `<circle data-p7-rate="${j}-${i}" data-v="${r2(v)}" cx="${r2(X(i))}" cy="${r2(Y(v))}" r="${r2(fs * .3)}" fill="${s.color}" stroke="#ffffff">${tip(i18n('{era}, mère de {age} ans : {v} naissances pour 1 000 femmes mariées', {era: s.name, age: cats[i].label, v: fmt(v, 0)}))}</circle>`; }); });
        let h = top + plotH + fs * 1.8;
        svg += T(left + plotW / 2, h, str(o.xLabel, 80) || i18n('âge de la mère'), {size: fs * .8, fill: MUTED}); h += fs * .9;
        svg += T(fs * .6, top + plotH / 2, str(o.yLabel, 80) || i18n('naissances pour 1 000 femmes'), {size: fs * .75, fill: MUTED, rotate: -90});
        return {h: h + fs * .4, svg, legend: series.map(s => ({label: s.name, color: s.color})), desc: i18n('Naissances selon l’âge de la mère : {s} époques, {n} tranches d’âge.', {s: series.length, n: cats.length})};
    }
    const fertilitySpec = (eras, spec) => {
        const old = spec.series || [];
        spec.series = eras.map((E, j) => ({name: E.name, color: old[j]?.color || ['#4e79a7', '#e15759', '#59a14f'][j]}));
        spec.rows = AGES.map((a, i) => { const r = {label: ageLabel(a)}; eras.forEach((E, j) => { r['s' + j] = E.rates[i] === null ? '' : String(Math.round(E.rates[i])); }); return r; });
        spec.last = eras.filter(E => E.last !== null).map(E => ({era: E.name, age: String(Math.round(E.last * 10) / 10)}));
        return spec;
    };

    /* ═════════ 🪜 Rang de naissance des ancêtres directs ═════════ */
    const RANKS = ['Aîné(e)', '2e', '3e', '4e et +', 'Rang inconnu'];
    const RANK_COL = ['#2e7d6b', '#59a14f', '#edc948', '#f28e2b', '#c8cdd3'];
    /** pour chaque génération (2 = les parents), combien d'ancêtres directs étaient l'aîné, le 2e… (un vivant n'est jamais compté) */
    function birthRanks(D, root, gens) {
        const S = sosaOf(D, root, gens), out = new Map(); let note = null;
        const sibs = p => { const a = p.fa ? D.kids.get(p.fa) || [] : null, b = p.mo ? D.kids.get(p.mo) || [] : null; const l = a && b ? a.filter(x => b.includes(x)) : a || b || []; return [...new Set([...l, p.id])].map(id => D.byId.get(id)).filter(Boolean); };
        S.forEach((p, s) => { if (s < 2 || D.isLiving(p)) return;
            const g = Math.floor(Math.log2(s)) + 1, row = out.get(g) || [0, 0, 0, 0, 0]; out.set(g, row);
            const list = (p.fa || p.mo) ? sibs(p) : [p];
            if (list.length < 2 || !ok(p.by) || list.some(q => !ok(q.by))) { row[4]++; return; }
            const rank = 1 + list.filter(q => q.by < p.by || (q.by === p.by && q.id < p.id)).length; row[Math.min(rank, 4) - 1]++;
            if (rank >= 3 && (!note || rank > note.rank)) note = {name: D.nameOf(p), g, rank, of: list.length}; });
        return {rows: [...out].sort((a, b) => a[0] - b[0]).map(([g, v]) => ({g, v})), note};
    }
    function birthRankChart(spec, W, fs) {
        const o = spec.o || {}, series = (Array.isArray(spec.series) && spec.series.length ? spec.series : RANKS.map(name => ({name}))).slice(0, 8).map((s, j) => ({name: str(s?.name, 40) || i18n(RANKS[j] || 'Série {n}', {n: j + 1}), color: color(s?.color, RANK_COL[j] || pick(spec, j))}));
        const cats = rowsOf(spec, 'rows', 30).map(r => ({label: str(r.label, 40), v: series.map((_, j) => Math.max(0, nz(r['s' + j]) || 0))})).filter(c => c.label && c.v.some(v => v > 0));
        if (!cats.length) return empty(W, fs, 'Ajoute les générations et, pour chacune, combien d’ancêtres étaient l’aîné, le 2e, le 3e…');
        const share = o.mode === 'pct', tots = cats.map(c => c.v.reduce((a, b) => a + b, 0)), maxT = Math.max(...tots);
        const labW = Math.min(W * .32, Math.max(...cats.map(c => textW(c.label, fs * .85))) + 8), plotW = Math.max(60, W - labW - fs * 2), bh = clamp(nz(o.barHeight) || fs * 1.6, 10, 60), gap = bh * .55;
        let svg = '', y = fs * .2;
        cats.forEach((c, i) => { let x = labW; const tot = tots[i];
            svg += T(labW - 6, y + bh / 2, cut(c.label, labW - 8, fs * .85), {size: fs * .85, anchor: 'end', weight: 600});
            c.v.forEach((v, j) => { if (!v) return; const w = v / (share ? tot : maxT) * plotW;
                svg += `<rect data-p7-seg="${i}-${j}" data-v="${v}" x="${r2(x)}" y="${r2(y)}" width="${r2(Math.max(1, w))}" height="${r2(bh)}" fill="${series[j].color}" stroke="#ffffff" stroke-width=".8">${tip(`${c.label} · ${series[j].name} : ${fmt(v, 0)} (${pct(v / tot, 0)})`)}</rect>`;
                const t = share ? pct(v / tot, 0) : fmt(v, 0); if (w > textW(t, fs * .78) + 4) svg += T(x + w / 2, y + bh / 2, t, {size: fs * .78, fill: L17.H.contrast(series[j].color)}); x += w; });
            if (!share) svg += T(x + 4, y + bh / 2, fmt(tot, 0), {size: fs * .72, anchor: 'start', fill: MUTED});
            y += bh + gap; });
        const note = str(o.note, 200);
        if (note) { const ls = wrap(note, W * .98, fs * .8, 2); ls.forEach((l, k) => { svg += T(0, y + fs * .5 + k * fs, l, {size: fs * .8, anchor: 'start', fill: MUTED, italic: true}); }); y += ls.length * fs + fs * .3; }
        return {h: y + fs * .2, svg, legend: series.map(s => ({label: s.name, color: s.color})), desc: i18n('Rang de naissance des ancêtres directs : {n} générations, {t} ancêtres.', {n: cats.length, t: tots.reduce((a, b) => a + b, 0)})};
    }

    /* ═════════ ⚖ Garçons et filles trouvés ═════════ */
    /** les enfants trouvés (une personne dont un parent est dans la base), par tranche d'années de naissance ; ids : seulement ceux-là (une branche) */
    function sexRatio(D, step = 50, ids = null) {
        const m = new Map();
        D.people.forEach(p => { if ((ids && !ids.has(p.id)) || D.isLiving(p) || !ok(p.by) || (p.g !== 'm' && p.g !== 'f') || !(D.byId.has(p.fa) || D.byId.has(p.mo))) return;
            const k = Math.floor(p.by / step) * step, e = m.get(k) || {from: k, boys: 0, girls: 0}; e[p.g === 'm' ? 'boys' : 'girls']++; m.set(k, e); });
        return [...m.values()].sort((a, b) => a.from - b.from);
    }
    /** une branche : les ancêtres d'une personne (elle comprise) et tous leurs descendants */
    function branchIds(D, top) {
        if (!top) return new Set(); const anc = upMap(D, top.id, 14), out = new Set(anc.keys()), q = [...anc.keys()];
        while (q.length && out.size < 60000) { const x = q.pop(); (D.kids.get(x) || []).forEach(k => { if (!out.has(k)) { out.add(k); q.push(k); } }); }
        return out;
    }
    const ratioOf = r => (r.girls > 0 ? r.boys / r.girls * 100 : NaN);
    function sexRatioChart(spec, W, fs) {
        const o = spec.o || {}, list = rowsOf(spec, 'rows', 60).map((r, i) => ({i, label: str(r.label, 30), boys: Math.max(0, nz(r.boys) || 0), girls: Math.max(0, nz(r.girls) || 0)})).filter(r => r.label && r.boys + r.girls > 0);
        if (!list.length) return empty(W, fs, 'Ajoute les époques et, pour chacune, le nombre de garçons et de filles trouvés.');
        const lo = clamp(nz(o.low) || 102, 80, 120), hi = clamp(nz(o.high) || 108, lo, 140), ref = clamp(nz(o.ref) || 105, 80, 140), minN = clamp(nz(o.minN) || 20, 1, 1000);
        const okC = color(o.okColor, '#59a14f'), highC = color(o.highColor, '#e15759'), lowC = color(o.lowColor, '#4e79a7');
        const rs = list.map(ratioOf).filter(ok), ymin = Math.min(80, ...rs.map(v => Math.floor(v / 10) * 10)), ymax = Math.max(160, ...rs.map(v => Math.ceil(v / 10) * 10)), ty = ticks(ymin, ymax, 5);
        const left = fs * 3.2, top = fs * 1.4, plotW = Math.max(80, W - left - fs * .5), plotH = clamp(nz(o.height) || W * .42, 150, 700);
        const Y = v => top + plotH - (v - ty.lo) / (ty.hi - ty.lo || 1) * plotH, bw = plotW / list.length;
        let svg = `<rect x="${r2(left)}" y="${r2(Y(hi))}" width="${r2(plotW)}" height="${r2(Math.max(1, Y(lo) - Y(hi)))}" fill="${okC}" fill-opacity=".16"/>`;
        ty.ticks.forEach(v => { svg += grid(left, Y(v), left + plotW, Y(v)) + T(left - 5, Y(v), fmt(v, 0), {size: fs * .78, fill: MUTED, anchor: 'end'}); });
        svg += T(left + 4, top - fs * .6, i18n('bande verte : normal ({lo} à {hi})', {lo: fmt(lo, 0), hi: fmt(hi, 0)}), {size: fs * .75, anchor: 'start', fill: mix(okC, '#000000', .35)});
        const base0 = Y(ty.lo), high = [];
        list.forEach((r, k) => { const v = ratioOf(r), n = r.boys + r.girls, x = left + k * bw + bw * .15, w = bw * .7;
            if (!ok(v)) return; const c = v > hi ? highC : v < lo ? lowC : okC, y = Y(clamp(v, ty.lo, ty.hi)), few = n < minN;
            if (v > hi && !few) high.push(r.label);
            svg += `<rect data-p7-ratio="${k}" data-v="${r2(v)}" x="${r2(x)}" y="${r2(Math.min(y, base0))}" width="${r2(w)}" height="${r2(Math.max(1, Math.abs(base0 - y)))}" fill="${c}" fill-opacity="${few ? .35 : .9}">${tip(i18n('{p} : {b} garçons et {g} filles, soit {v} garçons pour 100 filles', {p: r.label, b: fmt(r.boys, 0), g: fmt(r.girls, 0), v: fmt(v, 0)}) + (few ? ' — ' + i18n('trop peu d’enfants pour conclure') : ''))}</rect>`;
            if (bw > textW('160', fs * .78) + 2) svg += T(x + w / 2, Math.min(y, base0) - fs * .55, fmt(v, 0), {size: fs * .78, weight: 700});
            const lab = cut(r.label, bw - 2, fs * .78); if (lab) svg += T(x + w / 2, top + plotH + fs * .9, lab, {size: fs * .78, fill: MUTED}); });
        svg += `<line data-p7-ref="${ref}" x1="${r2(left)}" y1="${r2(Y(ref))}" x2="${r2(left + plotW)}" y2="${r2(Y(ref))}" stroke="${INK}" stroke-width="1.2" stroke-dasharray="5 3"/>` + axisLine(left, top + plotH, left + plotW, top + plotH);
        let h = top + plotH + fs * 2.3;
        if (high.length) { const msg = i18n('{p} : trop peu de filles. Des sœurs manquent ?', {p: high.slice(0, 4).join(', ') + (high.length > 4 ? '…' : '')}); wrap(msg, W * .98, fs * .82, 2).forEach(l => { svg += T(0, h, l, {size: fs * .82, anchor: 'start', weight: 600, fill: mix(highC, '#000000', .3)}); h += fs * 1.05; }); }
        svg += T(fs * .6, top + plotH / 2, i18n('garçons pour 100 filles'), {size: fs * .75, fill: MUTED, rotate: -90});
        return {h: h + fs * .2, svg, legend: [{label: i18n('Normal'), color: okC}, {label: i18n('Trop peu de filles trouvées'), color: highC}, {label: i18n('Trop peu de garçons trouvés'), color: lowC}],
            desc: i18n('Garçons et filles trouvés : {n} époques, {k} avec trop peu de filles.', {n: list.length, k: high.length})};
    }

    /* ═════════ 🔻 Graphique en entonnoir ═════════ */
    const Z95 = 1.959964, Z998 = 3.090232;
    /** le taux de référence (celui de tout, sinon le taux choisi), et pour chaque ligne son écart en nombre d'écarts types */
    function funnelStats(rows, target) {
        const list = rows.map((r, i) => ({i, name: str(r.name, 80), n: nz(r.n), k: nz(r.k)})).filter(r => ok(r.n) && ok(r.k) && r.n > 0 && r.k >= 0 && r.k <= r.n);
        const N = list.reduce((s, r) => s + r.n, 0), Kk = list.reduce((s, r) => s + r.k, 0), t = nz(target);
        const p0 = ok(t) && t > 0 && t < 100 ? t / 100 : N ? Kk / N : 0;
        list.forEach(r => { r.rate = r.k / r.n; const se = Math.sqrt(p0 * (1 - p0) / r.n); r.z = se > 0 ? (r.rate - p0) / se : 0; r.zone = Math.abs(r.z) > Z998 ? 'out' : Math.abs(r.z) > Z95 ? 'warn' : 'in'; });
        return {p0, list, N, K: Kk};
    }
    function funnel(spec, W, fs) {
        const o = spec.o || {}, st = funnelStats(rowsOf(spec, 'rows', 2000), o.target); if (!st.list.length) return empty(W, fs, 'Ajoute les communes : le nombre suivi (ex. naissances) et le nombre de cas (ex. décès avant 1 an).');
        const per = o.per === '1000' ? 1000 : 100, unit = per === 1000 ? '‰' : '%', p0 = st.p0;
        const inC = color(o.inColor, '#4e79a7'), warnC = color(o.warnColor, '#f28e2b'), outC = color(o.outColor, '#d1352b'), lineC = color(o.lineColor, '#5f6670');
        const maxN = Math.max(...st.list.map(r => r.n)), tx = ticks(0, maxN * 1.05, W < 500 ? 4 : 6), nMin = Math.max(1, Math.min(...st.list.map(r => r.n)) * .8);
        const lim = (n, z) => p0 + z * Math.sqrt(p0 * (1 - p0) / n);
        const yTop = Math.min(1, Math.max(...st.list.map(r => r.rate), lim(Math.max(nMin, tx.hi * .04), Z998), p0 * 1.5) * 1.05), ty = ticks(0, yTop * per, 5);
        const left = fs * 3.4, top = fs * .8, plotW = Math.max(80, W - left - fs), plotH = clamp(nz(o.height) || W * .48, 160, 800);
        const X = n => left + n / (tx.hi || 1) * plotW, Y = p => top + plotH - clamp(p * per / (ty.hi || 1), 0, 1) * plotH;
        let svg = '';
        ty.ticks.forEach(v => { svg += grid(left, Y(v / per), left + plotW, Y(v / per)) + T(left - 5, Y(v / per), `${fmt(v, 1)} ${unit}`, {size: fs * .75, fill: MUTED, anchor: 'end'}); });
        tx.ticks.forEach(v => { svg += T(X(v), top + plotH + fs * .9, fmt(v, 0), {size: fs * .78, fill: MUTED}); });
        svg += axisLine(left, top + plotH, left + plotW, top + plotH) + axisLine(left, top, left, top + plotH);
        const curve = (z, dash) => { const pts = []; for (let i = 0; i <= 90; i++) { const n = nMin + (tx.hi - nMin) * (i / 90) ** 2; pts.push(`${r2(X(n))},${r2(Y(clamp(lim(n, z), 0, 1)))}`); } return `<polyline data-p7-lim="${z > 0 ? '+' : '-'}${Math.abs(z) > 3 ? 998 : 95}" points="${pts.join(' ')}" fill="none" stroke="${lineC}" stroke-width="${Math.abs(z) > 3 ? 1.5 : 1}"${dash ? ' stroke-dasharray="4 3"' : ''}/>`; };
        svg += curve(Z95, true) + curve(-Z95, true) + curve(Z998, false) + curve(-Z998, false);
        svg += `<line data-p7-p0="${r2(p0 * 100)}" x1="${r2(left)}" y1="${r2(Y(p0))}" x2="${r2(left + plotW)}" y2="${r2(Y(p0))}" stroke="${INK}" stroke-width="1.2"/>` + T(left + plotW - 2, Y(p0) - fs * .6, i18n('moyenne {v}', {v: `${fmt(p0 * per, 1)} ${unit}`}), {size: fs * .75, anchor: 'end', fill: INK});
        const rad = clamp(nz(o.dot) || fs * .38, 2, 12), boxes = [];
        st.list.forEach(r => { const c = r.zone === 'out' ? outC : r.zone === 'warn' ? warnC : inC, x = X(r.n), y = Y(r.rate);
            svg += `<circle data-p7-pt="${r.i}" data-zone="${r.zone}" data-rate="${r2(r.rate * 100)}" cx="${r2(x)}" cy="${r2(y)}" r="${r2(rad)}" fill="${c}" fill-opacity=".88" stroke="#ffffff" stroke-width=".8">${tip(i18n('{name} : {k} sur {n} ({v})', {name: r.name || '?', k: fmt(r.k, 0), n: fmt(r.n, 0), v: `${fmt(r.rate * per, 1)} ${unit}`}) + (r.zone === 'in' ? '' : ' — ' + i18n('hors de l’entonnoir : vraiment à part')))}</circle>`;
            if (r.zone !== 'in' && r.name && o.labels !== false) { const w = textW(r.name, fs * .72), lx = x + rad + 3 + w > left + plotW ? x - rad - 3 - w : x + rad + 3, box = [lx, y - fs * .5, w, fs];
                if (!boxes.some(b => box[0] < b[0] + b[2] && box[0] + box[2] > b[0] && box[1] < b[1] + b[3] && box[1] + box[3] > b[1])) { boxes.push(box); svg += T(lx, y, r.name, {size: fs * .72, anchor: 'start', weight: 600}); } } });
        let h = top + plotH + fs * 1.9;
        svg += T(left + plotW / 2, h, str(o.xLabel, 80) || i18n('nombre suivi dans la commune'), {size: fs * .8, fill: MUTED}); h += fs;
        const out = st.list.filter(r => r.zone === 'out').length;
        return {h: h + fs * .2, svg, legend: [{label: i18n('Dans l’entonnoir'), color: inC}, {label: i18n('Hors des limites à 95 %'), color: warnC}, {label: i18n('Hors des limites à 99,8 %'), color: outC}],
            desc: i18n('Entonnoir : {n} communes, taux moyen {p} ; {k} vraiment à part.', {n: st.list.length, p: `${fmt(p0 * per, 1)} ${unit}`, k: out})};
    }

    /* ═════════ Partir des données : la base, l'ADN ═════════ */
    let dnaP = null;
    const dna = () => (dnaP ||= (A()?.api ? A().api('dna', {}).then(d => ({kits: d?.kits || [], matches: d?.matches || []})).catch(e => { dnaP = null; throw e; }) : Promise.reject(new Error(i18n('La base n’est pas chargée.')))));
    const kitOf = (d, D) => { const start = D?.startId; return d.kits.find(k => k.person_id && k.person_id === start && d.matches.some(m => m.kit_id === k.id)) || d.kits.find(k => d.matches.some(m => m.kit_id === k.id)) || null; };
    async function cmFrom(spec) {
        const [d, D] = await Promise.all([dna(), base().catch(() => null)]), kit = kitOf(d, D);
        if (!kit) throw new Error(i18n('Aucun test ADN avec des correspondances : ajoute-les dans l’onglet ADN, ou remplis le tableau à la main.'));
        const ms = d.matches.filter(m => m.kit_id === kit.id && m.shared_cm > 0 && m.segments > 0).slice(0, 2000);
        if (!ms.length) throw new Error(i18n('Les correspondances de ce test n’ont pas de nombre de segments : complète-les dans l’onglet ADN.'));
        spec.rows = ms.map(m => ({name: initials(m.person_name || m.name), cm: String(m.shared_cm), segs: String(m.segments), side: str(m.side, 20)}));
        spec.o = {...(spec.o || {}), title: i18n('Mes correspondances ADN : cM et segments'), subtitle: i18n('les correspondances sont nommées par leurs initiales'), source: i18n('D’après l’onglet ADN')};
        return spec;
    }
    async function testersFrom(spec) {
        const [d, D] = await Promise.all([dna(), base()]);
        // un test rattaché à une fiche confidentielle (absente de la base montrée) n'est pas pris
        const kits = d.kits.filter(k => !k.person_id || D.byId.has(k.person_id));
        const byPerson = new Map(); kits.forEach(k => { const key = k.person_id ? 'p' + k.person_id : 'k' + k.id; if (!byPerson.has(key)) byPerson.set(key, k); });
        let list = [...byPerson.values()]; const me = list.findIndex(k => k.person_id && k.person_id === D.startId); if (me > 0) list.unshift(...list.splice(me, 1));
        list = list.slice(0, 10); if (list.length < 2) throw new Error(i18n('Il faut au moins deux testeurs de la famille dans l’onglet ADN (un test rattaché à chaque fiche).'));
        const first = list[0], letter = i => String.fromCharCode(65 + i);
        const label = (k, i) => { if (i === 0) return first.person_id === D.startId ? i18n('{l} (moi)', {l: 'A'}) : 'A'; const rel = first.person_id && k.person_id ? relation(D, first.person_id, k.person_id) : null, w = rel ? relWord(rel, D.byId.get(k.person_id)?.g) : '';
            return w ? `${letter(i)} ${w}` : letter(i); };
        const names = list.map(label), rows = [];
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
            const a = list[i], b = list[j];
            const m = d.matches.find(x => (x.kit_id === a.id && b.person_id && x.person_id === b.person_id) || (x.kit_id === b.id && a.person_id && x.person_id === a.person_id));
            const rel = a.person_id && b.person_id ? relation(D, a.person_id, b.person_id) : null;
            if (m || rel) rows.push({a: names[i], b: names[j], cm: m && m.shared_cm > 0 ? String(m.shared_cm) : '', rel: rel?.code || ''});
        }
        if (!rows.length) throw new Error(i18n('Aucune paire de testeurs reliée : rattache les correspondances à leur fiche dans l’onglet ADN.'));
        spec.rows = rows;
        spec.o = {...(spec.o || {}), title: i18n('Les testeurs ADN de la famille'), subtitle: i18n('cM mesurés entre chaque paire ; en rouge : loin de ce que l’arbre annonce'), source: i18n('D’après l’onglet ADN et l’arbre ; fourchettes : Shared cM Project (indicatives)')};
        return spec;
    }
    async function fertilityFrom(spec, key) {
        const D = await base(), cut = clamp(Math.round(num(key) || 1800), 1500, 2000), eras = fertility(D, cut);
        if (!eras.length) throw new Error(i18n('Aucune famille suivie jusqu’au bout : il faut la date du mariage, la naissance de la mère et les décès des deux époux (après les 45 ans de la mère).'));
        fertilitySpec(eras, spec);
        spec.o = {...(spec.o || {}), title: i18n('Naissances selon l’âge de la mère'), subtitle: i18n('{n} familles suivies jusqu’au bout', {n: eras.reduce((s, E) => s + E.n, 0)}), source: i18n('D’après les fiches de l’arbre (années seules)')};
        return spec;
    }
    async function birthRankFrom(spec, key) {
        const D = await base(), root = rootOf(D), gens = clamp(Math.round(num(key) || 6), 3, 10), r = birthRanks(D, root, gens);
        if (!r.rows.length) throw new Error(i18n('Aucun ancêtre direct décédé dans la base pour la personne de départ.'));
        spec.series = RANKS.map((name, j) => ({name: i18n(name), color: spec.series?.[j]?.color || RANK_COL[j]}));
        spec.rows = r.rows.map(x => { const row = {label: i18n('Génération {g}', {g: x.g})}; x.v.forEach((v, j) => { row['s' + j] = String(v); }); return row; });
        spec.o = {...(spec.o || {}), title: i18n('Rang de naissance de mes ancêtres directs'), note: r.note ? i18n('{name} (G{g}) : {r}e de {n} enfants, un cadet parti ?', {name: r.note.name, g: r.note.g, r: r.note.rank, n: r.note.of}) : '', source: i18n('D’après les frères et sœurs de chaque ancêtre (années de naissance) ; un vivant n’est jamais compté')};
        return spec;
    }
    async function sexRatioFrom(spec, key) {
        const D = await base(), [who, st] = String(key).split(':'), step = [25, 50, 100].includes(Number(st)) ? Number(st) : 50;
        let ids = null; if (who === 'pat' || who === 'mat') { const root = rootOf(D), top = D.byId.get(who === 'pat' ? root.fa : root.mo); if (!top) throw new Error(i18n(who === 'pat' ? 'Le père de la personne de départ n’est pas dans la base.' : 'La mère de la personne de départ n’est pas dans la base.')); ids = branchIds(D, top); }
        const rows = sexRatio(D, step, ids); if (!rows.length) throw new Error(i18n('Aucun enfant trouvé avec son sexe et son année de naissance.'));
        spec.rows = rows.map(r => ({label: step === 100 ? `${r.from}-${r.from + 99}` : String(r.from), boys: String(r.boys), girls: String(r.girls)}));
        spec.o = {...(spec.o || {}), title: i18n('Garçons et filles trouvés'), subtitle: i18n(who === 'pat' ? 'côté père, garçons pour 100 filles' : who === 'mat' ? 'côté mère, garçons pour 100 filles' : 'garçons pour 100 filles, dans tout l’arbre'), source: i18n('Les enfants dont un parent est dans l’arbre ; un vivant n’est jamais compté')};
        return spec;
    }
    const FUNNEL = {infant: ['Mortalité avant 1 an, commune par commune', 'naissances suivies dans la commune'], child5: ['Mortalité avant 5 ans, commune par commune', 'naissances suivies dans la commune'], outside: ['Mariages avec un conjoint né ailleurs, commune par commune', 'mariages dans la commune']};
    async function funnelFrom(spec, key) {
        if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.'));
        const rate = FUNNEL[key] ? key : 'infant', r = await A().api('diagram_lot17', {what: 'p7funnel', rate}), rows = (r?.rows || []).filter(x => x && x.n > 0);
        if (!rows.length) throw new Error(i18n('Aucune commune avec assez de dates pour ce taux.'));
        spec.rows = rows.map(x => ({name: str(x.name, 80), n: String(x.n), k: String(x.k)}));
        spec.o = {...(spec.o || {}), title: i18n(FUNNEL[rate][0]), xLabel: i18n(FUNNEL[rate][1]), target: '', source: i18n('D’après les fiches de l’arbre : des comptes par commune')};
        return spec;
    }

    /* ═════════ Exemples (noms inventés) ═════════ */
    const sampleCm = () => ({o: {title: i18n('Nuage cM × segments'), subtitle: i18n('Exemple'), avg: 10, labels: 3}, rows: [[350, 14, 'D. M.'], [310, 12, 'L. L.'], [230, 9, 'V. D.'], [190, 8, ''], [160, 7, ''], [120, 6, ''], [95, 5, ''], [80, 4, ''], [62, 3, ''], [48, 3, ''], [40, 2, ''], [35, 2, ''], [28, 1, ''], [22, 1, ''], [18, 1, ''], [90, 13, 'M. V.'], [110, 16, ''], [75, 12, ''], [130, 18, ''], [60, 11, '']].map(([cm, segs, name]) => ({name, cm: String(cm), segs: String(segs)}))});
    const sampleTesters = () => ({o: {title: i18n('Les testeurs de la famille'), subtitle: i18n('Exemple')}, rows: [['A (moi)', 'B sœur', 2610, 'FS'], ['A (moi)', 'C cousin', 260, '1C'], ['A (moi)', 'D oncle', 1720, 'AU'], ['B sœur', 'C cousin', 880, '1C'], ['B sœur', 'D oncle', 1690, 'AU'], ['C cousin', 'D oncle', 3460, 'P']]
        .map(([a, b, cm, rel]) => ({a: i18n(a), b: i18n(b), cm: String(cm), rel}))});
    const sampleFert = () => ({o: {title: i18n('Naissances selon l’âge de la mère'), subtitle: i18n('Exemple')}, series: [{name: i18n('Mariées avant {y}', {y: 1780}), color: '#4e79a7'}, {name: i18n('Mariées à partir de {y}', {y: 1820}), color: '#e15759'}],
        rows: [[420, 380], [460, 360], [430, 280], [380, 190], [300, 110], [160, 40], [20, 5]].map((v, i) => ({label: ageLabel(AGES[i]), s0: String(v[0]), s1: String(v[1])})), last: [{era: i18n('Mariées avant {y}', {y: 1780}), age: '40'}, {era: i18n('Mariées à partir de {y}', {y: 1820}), age: '36'}]});
    const sampleRank = () => ({o: {title: i18n('Rang de naissance des ancêtres'), subtitle: i18n('Exemple'), note: i18n('{name} (G{g}) : {r}e de {n} enfants, un cadet parti ?', {name: 'Pierre MAZAUD', g: 4, r: 6, n: 9})}, series: RANKS.map((name, j) => ({name: i18n(name), color: RANK_COL[j]})),
        rows: [[2, 1, 1, 0, 0, 0], [3, 2, 1, 1, 0, 0], [4, 3, 2, 1, 2, 0], [5, 4, 3, 3, 4, 2], [6, 5, 6, 4, 8, 9]].map(([g, ...v]) => { const r = {label: i18n('Génération {g}', {g})}; v.forEach((x, j) => { r['s' + j] = String(x); }); return r; })});
    const sampleSex = () => ({o: {title: i18n('Garçons et filles trouvés'), subtitle: i18n('Exemple')}, rows: [[1650, 38, 25], [1700, 47, 34], [1750, 56, 50], [1800, 74, 70], [1850, 83, 80], [1900, 63, 60]].map(([y, boys, girls]) => ({label: String(y), boys: String(boys), girls: String(girls)}))});
    const sampleFunnel = () => ({o: {title: i18n('Mortalité avant 1 an'), subtitle: i18n('Exemple'), xLabel: i18n('naissances suivies dans la commune')}, rows: [['Saint-Lacombe', 1180, 212], ['MAZAUD-le-Bas', 640, 118], ['La DURAND', 420, 70], ['VALOMBRE', 300, 78], ['Le Mas', 150, 27], ['Petit hameau', 10, 3], ['Les Combes', 60, 11], ['Puy-Haut', 90, 9], ['La Croix', 220, 41]].map(([name, n, k]) => ({name, n: String(n), k: String(k)}))});

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page ═════════ */
    const b64 = s => btoa(unescape(encodeURIComponent(s)));
    /** le dessin (tel qu'il est montré : jamais un vivant nommé) dans une page, avec le titre et la légende en blocs de texte */
    async function toLayout(svg, spec) {
        const Kit = ext.layoutKit; if (!Kit?.openEditor) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return false; }
        const o = spec?.o || {}, title = str(o.title, 200) || i18n(K[spec?.kind]?.label || 'Diagramme'), cap = [o.subtitle, o.source].map(x => str(x, 300)).filter(Boolean);
        const th = (Kit.THEMES || [])[0], doc = Kit.themeDoc(th, ''); doc.title = title;
        const m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg) || [0, 100, 60], ratio = Number(m[2]) / Number(m[1]) || .6, w = 150, h = Math.min(200, w * ratio), x = 30;
        const items = [Kit.textItem({x, y: 25, w, h: 14, html: `<p data-ps="ps-title">${esc(title)}</p>`, name: i18n('Titre')}),
            Kit.shapeItem('frame', {x, y: 45, w, h, src: 'data:image/svg+xml;base64,' + b64(svg), srcName: title, fit: 'fit', fill: 'none', stroke: {c: 'none', w: 0}, name: i18n('Dessin')})];
        if (cap.length) items.push(Kit.textItem({x, y: 50 + h, w, h: 8 + cap.length * 6, html: cap.map(l => `<p data-ps="ps-body">${esc(l)}</p>`).join(''), name: i18n('Légende')}));
        doc.pages = [{id: Kit.nid ? Kit.nid('p') : 'p1', master: doc.masters?.[0]?.id || 'A', items}];
        await Kit.openEditor({id: 0, name: title, doc});
        return true;
    }
    /** le bouton 📐, à côté de « ⤓ Exporter » dans l'éditeur (pas en mode consultation) */
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.p7Layout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : R.svg(api.spec()); toLayout(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }

    /* ═════════ Les sortes ═════════ */
    const SIDE = [['', 'Inconnu'], ['Paternel', 'Côté père'], ['Maternel', 'Côté mère'], ['Les deux', 'Les deux']];
    const relChoices = () => [['', 'Inconnue'], ...SCP().map(r => [r[1], r[0]])];
    const H_OPT = C('height', 'Hauteur du dessin', 'range', {unit: 'px', min: 150, max: 900, step: 10, def: 380});
    const NEW = {
        p7cmseg: {icon: '🫧', label: 'Nuage cM × nombre de segments', group: 'ADN', render: cmseg, legend: 'bottom', sample: sampleCm,
            help: 'Chaque correspondance ADN est un point : à droite si vous partagez beaucoup de cM, en haut si c’est en beaucoup de morceaux. Beaucoup de petits morceaux pour peu de cM : souvent une région où tout le monde est un peu cousin, la parenté proposée est à prendre avec prudence.',
            grids: [{key: 'rows', label: 'Les correspondances', cols: [C('name', 'Nom (ou initiales)'), C('cm', 'cM partagés', 'number'), C('segs', 'Nombre de segments', 'number'), C('side', 'Côté', 'select', {choices: SIDE})]}],
            options: [C('avg', 'Petits morceaux : moins de (cM par segment)', 'range', {unit: 'cM', min: 2, max: 30, def: 10}), C('labels', 'Noms écrits (les plus forts d’abord)', 'range', {min: 0, max: 30, def: 5}), C('dot', 'Taille des points', 'range', {unit: 'px', min: 2, max: 12, def: 5}),
                COLOR('dotColor', 'Couleur des points', '#4e79a7'), COLOR('flagColor', 'Couleur des petits morceaux', '#e8a33d'), COLOR('lineColor', 'Couleur de la ligne de repère', '#8a94a6'), H_OPT]},
        p7testers: {icon: '▦', label: 'Tableau des testeurs de la famille', group: 'ADN', render: testers, legend: 'bottom', sample: sampleTesters,
            help: 'Un tableau qui croise les membres testés de la famille : les cM mesurés entre chaque paire, en rouge quand c’est loin de la fourchette de la parenté que l’arbre annonce (Shared cM Project). Vérifie d’un coup d’œil que l’arbre et l’ADN disent la même chose. Les testeurs sont désignés par des lettres.',
            grids: [{key: 'rows', label: 'Les paires de testeurs', cols: [C('a', 'Testeur'), C('b', 'Avec'), C('cm', 'cM mesurés', 'number'), C('rel', 'Parenté d’après l’arbre', 'select', {choices: relChoices()})]}],
            options: [COLOR('okColor', 'Couleur : comme l’arbre l’annonce', '#d8ecd9'), COLOR('warnColor', 'Couleur : loin de ce que l’arbre annonce', '#f3c1bd'), COLOR('noneColor', 'Couleur : sans chiffre', '#eef0f3')]},
        p7fertility: {icon: '🤰', label: 'Naissances selon l’âge de la mère', group: 'Couples et familles', render: fertilityChart, legend: 'bottom', table: true,
            help: 'Combien d’enfants naissent à chaque âge de la mère (pour 1 000 femmes mariées), et l’âge moyen au dernier enfant, pour deux époques côte à côte. Seules les familles suivies jusqu’au bout comptent : on voit quand les familles ont commencé à s’arrêter plus tôt d’avoir des enfants.',
            grids: [{key: 'rows', label: 'Les tranches d’âge de la mère (une colonne par époque)', series: true, cols: [C('label', 'Âge de la mère')]}, {key: 'last', label: 'L’âge moyen au dernier enfant (facultatif)', cols: [C('era', 'Époque (le nom de la colonne)'), C('age', 'Âge', 'number')]}],
            options: [C('xLabel', 'Nom de l’axe horizontal'), C('yLabel', 'Nom de l’axe vertical'), H_OPT],
            sample: sampleFert},
        p7birthrank: {icon: '🪜', label: 'Rang de naissance des ancêtres directs', group: 'Généalogie', render: birthRankChart, legend: 'bottom', table: true,
            help: 'Pour chaque génération : combien de tes ancêtres directs étaient l’aîné, le 2e, le 3e… de leur fratrie (d’après les années de naissance de leurs frères et sœurs). L’aîné gardait souvent la terre, les cadets partaient. Un ancêtre sans frère ni sœur connu, ou sans date, est « rang inconnu ».',
            grids: [{key: 'rows', label: 'Les générations (une colonne par rang)', series: true, cols: [C('label', 'Génération')]}],
            options: [C('mode', 'Longueur des barres', 'select', {choices: [['', 'Le nombre d’ancêtres'], ['pct', 'En % de la génération']]}), C('barHeight', 'Épaisseur des barres', 'range', {unit: 'px', min: 10, max: 60, def: 20}), C('note', 'Une remarque sous le dessin')],
            sample: sampleRank},
        p7sexratio: {icon: '⚖', label: 'Garçons et filles trouvés', group: 'Ma recherche', render: sexRatioChart, legend: 'bottom', sample: sampleSex,
            help: 'Combien de garçons pour 100 filles parmi les enfants trouvés, époque par époque, à côté de la valeur normale (environ 105). Un chiffre bien trop haut veut dire que des filles manquent dans l’arbre : souvent mortes jeunes ou mariées ailleurs, donc oubliées. C’est une liste de recherches à faire.',
            grids: [{key: 'rows', label: 'Les époques', cols: [C('label', 'Époque'), C('boys', 'Garçons', 'number'), C('girls', 'Filles', 'number')]}],
            options: [C('ref', 'Valeur normale', 'range', {min: 95, max: 115, def: 105}), C('low', 'Bande normale : de', 'range', {min: 90, max: 110, def: 102}), C('high', 'Bande normale : à', 'range', {min: 100, max: 125, def: 108}), C('minN', 'Pâle en dessous de (enfants)', 'range', {min: 1, max: 200, def: 20}),
                COLOR('okColor', 'Couleur : normal', '#59a14f'), COLOR('highColor', 'Couleur : trop peu de filles', '#e15759'), COLOR('lowColor', 'Couleur : trop peu de garçons', '#4e79a7'), H_OPT]},
        p7funnel: {icon: '🔻', label: 'Graphique en entonnoir', group: 'Statistiques', render: funnel, legend: 'bottom', sample: sampleFunnel, multi: false, multiWhy: 'Un seul taux à la fois : l’entonnoir compare ce taux entre les communes.',
            help: 'Compare un taux (la mortalité avant 1 an, des mariages avec un conjoint venu d’ailleurs…) entre des communes de tailles très différentes, avec des limites qui se resserrent quand la commune est plus grande. Seuls les points hors de l’entonnoir sont vraiment à part : 3 décès sur 10 naissances dans un hameau, ce n’est pas forcément terrible.',
            grids: [{key: 'rows', label: 'Les communes', cols: [C('name', 'Commune'), C('n', 'Nombre suivi (ex. naissances)', 'number'), C('k', 'Nombre de cas (ex. décès avant 1 an)', 'number')]}],
            options: [C('target', 'Taux de référence en % (vide = la moyenne de tout)', 'number'), C('per', 'Écrire le taux', 'select', {choices: [['', 'En %'], ['1000', 'Pour 1 000 (‰)']]}), C('labels', 'Nommer les points hors de l’entonnoir', 'check', {def: true}), C('xLabel', 'Nom de l’axe horizontal'),
                C('dot', 'Taille des points', 'range', {unit: 'px', min: 2, max: 12, def: 5}), COLOR('inColor', 'Couleur : dans l’entonnoir', '#4e79a7'), COLOR('warnColor', 'Couleur : hors des limites à 95 %', '#f28e2b'), COLOR('outColor', 'Couleur : hors des limites à 99,8 %', '#d1352b'), COLOR('lineColor', 'Couleur des limites', '#5f6670'), H_OPT]},
    };
    const APPS = {
        p7cmseg: [['dna', '🧬 Les correspondances de mon test ADN (initiales seulement)', cmFrom]],
        p7testers: [['dna', '🧬 Les testeurs de la famille (onglet ADN) et leur parenté dans l’arbre', testersFrom]],
        p7fertility: [['1800', '🌳 Les familles de ma base : mariées avant et après 1800', fertilityFrom], ['1850', '🌳 Les familles de ma base : mariées avant et après 1850', fertilityFrom], ['1900', '🌳 Les familles de ma base : mariées avant et après 1900', fertilityFrom]],
        p7birthrank: [['6', '🌳 Mes ancêtres directs (6 générations)', birthRankFrom], ['8', '🌳 Mes ancêtres directs (8 générations)', birthRankFrom]],
        p7sexratio: [['all:50', '🌳 Tout l’arbre, par demi-siècle', sexRatioFrom], ['all:100', '🌳 Tout l’arbre, par siècle', sexRatioFrom], ['pat:50', '👨 La branche de mon père, par demi-siècle', sexRatioFrom], ['mat:50', '👩 La branche de ma mère, par demi-siècle', sexRatioFrom]],
        p7funnel: [['infant', '👶 Décès avant 1 an, par commune de naissance', funnelFrom], ['child5', '🧒 Décès avant 5 ans, par commune de naissance', funnelFrom], ['outside', '💍 Mariages avec un conjoint né ailleurs, par commune du mariage', funnelFrom]],
    };
    Object.entries(NEW).forEach(([k, kind]) => {
        Object.assign(kind, {vector: true, noCrit: true, app: appOf(k, APPS[k] || []), afterDraw: (prev, api) => { try { layoutButton(prev, api); } catch (_) {} }});
        if (!K[k]) K[k] = kind;
    });
    // 🧬 l'Éventail du chromosome X : un modèle de l'Éventail d'ascendance, rangé dans le groupe « ADN » ; et 📐 sur l'éventail aussi
    if (K.fan) {
        if (!Array.isArray(K.fan.presets)) K.fan.presets = [{id: 'base', label: K.fan.label, sample: K.fan.sample}];
        if (!K.fan.presets.some(p => p?.id === 'xchr')) K.fan.presets.push({id: 'xchr', icon: '🧬', label: 'Éventail du chromosome X', group: 'ADN', sample: sampleX});
        const was = K.fan.afterDraw; K.fan.afterDraw = (prev, api) => { try { was?.(prev, api); } catch (_) {} try { layoutButton(prev, api); } catch (_) {} };
    }
    ext.diagramPlus7 = {KINDS: Object.keys(NEW), xCan, xCount, xValue, fanX, sampleX, relCode, relation, relWord, testerCheck, fertility, birthRanks, sexRatio, branchIds, funnelStats, cmFlag, initials, toLayout, XCAT, RANKS, Z95, Z998};
})();
