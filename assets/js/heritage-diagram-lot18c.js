/* LCNDA — 📊 Diagrammes du lot 18 c (ajoutés au catalogue de heritage-diagrams-render.js, mêmes outils que le lot 17 : ext.diagramLot17.H) :
 *  📚 srcshelf     — La bibliothèque des sources : chaque source est un dos de livre (épaisseur = faits cités, couleur = sorte, rangé par date) ;
 *  🧠 webofall     — La toile de tout : personnes, lieux, sources, médias, enquêtes et objets reliés, une couleur par sorte de fiche ;
 *  🏙 ancstreet    — La rue des ancêtres : un immeuble par ancêtre (hauteur = âge au décès, étages = enfants, fenêtres allumées = sources) ;
 *  🌻 sunflower    — Tournesol des ancêtres : les numéros Sosa en graines sur la spirale de l'angle d'or (graines vides = inconnus) ;
 *  🙂 chernoff     — Visages de données (visages de Chernoff, dessinés : aucune photo, aucune analyse de visage) ;
 *  🍽 banquet      — Le banquet des ancêtres disparus : assis près de leurs contemporains, un fil entre ceux qui se sont probablement connus ;
 *  🎨 photopalette — Palette des photos par décennie : les couleurs dominantes des photos datées (aucun visage, aucune personne identifiée) ;
 *  📋 likert       — Barres divergentes empilées (échelle d'accord) : « pas du tout » … « tout à fait », centrées sur le neutre ;
 *  🌐 radialtree   — Arbre radial (dendrogramme circulaire) : n'importe quelle hiérarchie en cercle ;
 *  ⚪ bubblematrix — Matrice de bulles : un tableau croisé où la taille du rond donne le nombre.
 * « Partir des données » : la base (anim_people) et api diagram_lot17&what=l18c… (lib/diagram_lot18c.php), avec la règle des exports :
 * une fiche confidentielle n'est jamais prise, un vivant n'est jamais nommé ni compté. Une valeur déduite est dite (« probable »,
 * « à vol d'oiseau »). 📐 Améliorer dans l'atelier de mise en page (ext.diagramPlus7.toLayout). Rien ne part sur Internet.
 * Essai : tests/test-diagrammes-lot18c.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const R = ext.diagramRender, L17 = ext.diagramLot17; if (!R?.KINDS || !L17) return;
    const K = R.KINDS, A = () => window.LCNDA_APP;
    const {i18n, num, color, clamp, r1, fmt, textW, cut, T, tip, rowsOf, str, C, fold, contrast, mix, pick, hashN, rnd, yearOf, INK, MUTED, LINE, ticks, yearAxis, wrap, lines, legendOf,
        base, rootOf, sosaOf, km, appOf, PALETTE_OPT} = L17.H;
    const ok = Number.isFinite;
    const yOf = v => { const y = yearOf(v); return y === null ? NaN : Math.round(y); };
    const apiGet = async (what, extra = {}) => { if (!A()?.api) throw new Error(i18n('La base n’est pas chargée.')); return A().api('diagram_lot17', {what, share: '1', ...extra}); };
    const kiosk = () => typeof document !== 'undefined' && (!!document.body?.classList?.contains?.('is-kiosk') || !!window.LCNDA_GUEST || !!document.documentElement?.classList?.contains?.('base-readonly'));
    const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const empty = (W, fs, what, fill) => { const msg = i18n('Pas encore assez de données pour {what} : {fill}', {what: i18n(what), fill: i18n(fill)}), l = wrap(msg, W * .92, fs * .9, 4);
        return {h: 40 + l.length * fs * 1.1, svg: lines(W / 2, 20 + l.length * fs * .55, l, fs * .9, {fill: '#888888'}), legend: [], desc: msg}; };
    const pct = (v, d = 0) => `${fmt(v * 100, d)} %`;
    const cap1 = s => { s = String(s ?? ''); return s ? s[0].toLocaleUpperCase() + s.slice(1) : s; };
    const nz = v => (ok(num(v)) ? num(v) : NaN);
    const pos = v => { const n = num(v); return ok(n) && n > 0 ? Math.min(n, 1e9) : 0; };
    const FIRSTS = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'Louis', 'Catherine', 'Joseph', 'Louise', 'Paul', 'Marguerite'], SURS = ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE'];
    /** l'ancêtre est-il disparu ? (jamais un vivant : base().isLiving, et il faut un décès) */
    const gone = (D, p) => p && !D.isLiving(p) && ok(p.dy);

    /* ═════════ 📚 La bibliothèque des sources ═════════ */
    const SRC_KINDS = [['ec', 'État civil'], ['par', 'Registres paroissiaux'], ['not', 'Notaires'], ['cens', 'Recensements'], ['mil', 'Militaire'], ['aut', 'Autres sources']];
    const kindLabel = k => { const s = str(k, 40), f = fold(s), m = SRC_KINDS.find(([c, l]) => c === f || fold(l) === f); return m ? i18n(m[1]) : cap1(s) || i18n('Autres sources'); };
    function srcshelf(spec, W, fs) {
        const o = spec.o || {}, sort = ['year', 'kind', 'facts', 'title'].includes(o.sort) ? o.sort : 'year', thick = clamp(num(o.thick) || 1, .4, 3), shelf = color(o.shelfColor, '#8a5a35');
        const books = rowsOf(spec, 'rows', 3000).map((r, i) => { const t = str(r.title, 120), y = yOf(r.year); return {t, y, guess: /\?|vers|probable/i.test(str(r.year, 30)), k: kindLabel(r.kind), f: pos(r.facts), i}; }).filter(b => b.t).slice(0, 600);
        if (!books.length) return empty(W, fs, 'ranger tes sources en bibliothèque', 'ajoute des sources (titre, sorte, année) et relie-les aux fiches pour qu’elles prennent de l’épaisseur.');
        const kinds = [...new Set(books.map(b => b.k))], col = k => pick(spec, kinds.indexOf(k), '');
        const by = {year: (a, b) => (ok(a.y) ? a.y : 1e9) - (ok(b.y) ? b.y : 1e9) || a.i - b.i, kind: (a, b) => kinds.indexOf(a.k) - kinds.indexOf(b.k) || (a.y || 0) - (b.y || 0), facts: (a, b) => b.f - a.f || a.i - b.i, title: (a, b) => a.t.localeCompare(b.t)};
        books.sort(by[sort]);
        const m = fs * .5, Hs = clamp(W * .24, 90, 170), plank = fs * .55, maxF = Math.max(1, ...books.map(b => b.f));
        let x = m, top = fs * .3, svg = '', row = [];
        const shelves = [];
        books.forEach(b => { const w = clamp((fs * .9 + Math.sqrt(b.f / maxF) * fs * 2.6) * thick, fs * .55, Math.min(fs * 6, W * .3)); if (x + w > W - m && row.length) { shelves.push(row); row = []; x = m; } row.push({...b, x, w}); x += w + 1; });
        if (row.length) shelves.push(row);
        shelves.slice(0, 40).forEach(sh => {
            const base0 = top + Hs;
            sh.forEach(b => { const h = Hs * (.72 + (hashN(b.t) % 25) / 100), y0 = base0 - h, c = col(b.k), tc = contrast(c);
                svg += `<g data-l18c-book="${b.i}"><rect x="${r1(b.x)}" y="${r1(y0)}" width="${r1(b.w)}" height="${r1(h)}" fill="${c}" stroke="${INK}" stroke-width=".8">${tip(`${b.t} — ${b.k}${ok(b.y) ? ', ' + b.y + (b.guess ? ' (' + i18n('année probable') + ')' : '') : ''} — ${i18n('{n} faits cités', {n: b.f})}`)}</rect>`;
                svg += `<line x1="${r1(b.x + 1)}" y1="${r1(y0 + h * .1)}" x2="${r1(b.x + b.w - 1)}" y2="${r1(y0 + h * .1)}" stroke="${tc}" stroke-opacity=".5" stroke-width="1"/><line x1="${r1(b.x + 1)}" y1="${r1(base0 - h * .1)}" x2="${r1(b.x + b.w - 1)}" y2="${r1(base0 - h * .1)}" stroke="${tc}" stroke-opacity=".5" stroke-width="1"/>`;
                const f = Math.min(fs * .7, b.w * .75); if (o.labels !== false && f >= fs * .42) svg += T(b.x + b.w / 2, y0 + h / 2, cut(b.t, h * .74, f), {size: f, fill: tc, weight: 600, rotate: -90});
                svg += '</g>'; });
            svg += `<rect x="0" y="${r1(base0)}" width="${r1(W)}" height="${r1(plank)}" fill="${shelf}" stroke="${INK}" stroke-width="1"/>`;
            const ys = sh.map(b => b.y).filter(ok); if (ys.length) svg += T(W - m, base0 + plank + fs * .55, Math.min(...ys) === Math.max(...ys) ? String(ys[0]) : `${Math.min(...ys)} – ${Math.max(...ys)}`, {anchor: 'end', size: fs * .66, fill: MUTED});
            top = base0 + plank + fs * 1.2;
        });
        const guessed = books.filter(b => b.guess).length;
        svg += lines(W / 2, top + fs * .5, wrap(i18n('Épaisseur : le nombre de faits que la source appuie. Hauteur : décorative.') + (guessed ? ' ' + i18n('{n} années probables (lues dans le titre).', {n: guessed}) : ''), W * .95, fs * .66, 2), fs * .66, {fill: MUTED, italic: true});
        return {h: top + fs * 1.6, svg, legend: legendOf(kinds.map(k => [k, col(k)])), desc: i18n('Bibliothèque des sources : {n} sources, {f} faits cités.', {n: books.length, f: books.reduce((s, b) => s + b.f, 0)})};
    }
    const sampleShelf = () => ({o: {title: i18n('Ma bibliothèque des sources (exemple inventé)'), sort: 'year'},
        rows: [['Registre BMS de la paroisse de Dienne', 'par', 1702, 14], ['Contrat de mariage MAZAUD – LACOMBE', 'not', 1738, 3], ['Registre BMS, suite', 'par', 1751, 22], ['Testament de Pierre DURAND', 'not', 1764, 2],
            ['Tables décennales', 'ec', 1803, 9], ['Naissances de Murat', 'ec', 1812, 18], ['Mariages de Murat', 'ec', 1824, 11], ['Recensement de 1836', 'cens', 1836, 7], ['Recensement de 1846', 'cens', 1846, 6], ['Décès de Murat', 'ec', 1851, 12],
            ['Registre matricule, classe 1870', 'mil', 1870, 4], ['Inventaire après décès VALOMBRE', 'not', 1882, 5], ['Recensement de 1901', 'cens', 1901, 8], ['Registre matricule, classe 1912', 'mil', 1912, 3], ['Livret de famille', 'aut', '1920 ?', 6], ['Lettres de la famille', 'aut', '', 1]]
            .map(([title, kind, year, facts]) => ({title, kind, year: String(year), facts: String(facts)}))});
    async function shelfFrom(spec, key) {
        const r = await apiGet('l18csrc'); let rows = r?.rows || [];
        if (key === 'cited') rows = rows.filter(x => x.facts > 0);
        if (!rows.length) throw new Error(i18n('Aucune source dans ta base (ou seulement des sources qui parlent de vivants).'));
        return {...spec, rows: rows.slice(0, 600).map(x => ({title: x.title, kind: x.kind, year: x.year ? String(x.year) + (x.guess ? ' ?' : '') : '', facts: String(x.facts)})), o: {...(spec.o || {}), title: i18n('Ma bibliothèque des sources')}};
    }

    /* ═════════ 🧠 La toile de tout ═════════ */
    const WEB_KINDS = [['person', 'Personnes', /^(person|personne|personnes|p)$/], ['place', 'Lieux', /^(place|lieu|lieux|l)$/], ['source', 'Sources', /^(source|sources|s)$/], ['media', 'Médias', /^(media|medias|document|photo|m)$/],
        ['inquiry', 'Enquêtes', /^(inquiry|enquete|enquetes|i)$/], ['object', 'Objets', /^(object|objet|objets|o)$/]];
    const webKind = v => { const f = fold(v); const i = WEB_KINDS.findIndex(k => k[2].test(f)); return i < 0 ? WEB_KINDS.length : i; };
    /** une disposition « ressorts » (Fruchterman–Reingold), toujours la même pour les mêmes données */
    function forceLayout(n, edges, Wd, Hd, seed, iter = 160) {
        const r = rnd(seed), P = Array.from({length: n}, () => [r() * Wd, r() * Hd]), k = Math.sqrt(Wd * Hd / Math.max(1, n)) * .9;
        let t = Wd / 8;
        for (let it = 0; it < iter; it++) {
            const D = P.map(() => [0, 0]);
            for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { let dx = P[i][0] - P[j][0], dy = P[i][1] - P[j][1], d = Math.hypot(dx, dy) || .01; if (d > k * 4) continue; const f = k * k / d; dx = dx / d * f; dy = dy / d * f; D[i][0] += dx; D[i][1] += dy; D[j][0] -= dx; D[j][1] -= dy; }
            edges.forEach(([a, b]) => { let dx = P[a][0] - P[b][0], dy = P[a][1] - P[b][1]; const d = Math.hypot(dx, dy) || .01, f = d * d / k; dx = dx / d * f; dy = dy / d * f; D[a][0] -= dx; D[a][1] -= dy; D[b][0] += dx; D[b][1] += dy; });
            for (let i = 0; i < n; i++) { const d = Math.hypot(D[i][0], D[i][1]) || .01, s = Math.min(d, t) / d; P[i][0] = clamp(P[i][0] + D[i][0] * s + (Wd / 2 - P[i][0]) * .01, 0, Wd); P[i][1] = clamp(P[i][1] + D[i][1] * s + (Hd / 2 - P[i][1]) * .01, 0, Hd); }
            t = Math.max(.5, t * .96);
        }
        return P;
    }
    function webofall(spec, W, fs) {
        const o = spec.o || {}, max = clamp(Math.round(num(o.max) || 80), 10, 300), lab = ['', 'all', 'none'].includes(o.labels) ? o.labels : '';
        const nodes = new Map(); rowsOf(spec, 'nodes', 4000).forEach(r => { const id = str(r.id, 40); if (id && !nodes.has(id)) nodes.set(id, {id, label: str(r.label, 80) || id, k: webKind(r.kind), deg: 0}); });
        const seen = new Set(), E0 = [];
        rowsOf(spec, 'links', 8000).forEach(r => { const a = str(r.from, 40), b = str(r.to, 40); if (!a || !b || a === b) return; const key = a < b ? a + '\u0001' + b : b + '\u0001' + a; if (seen.has(key)) return; seen.add(key);
            [a, b].forEach(x => { if (!nodes.has(x)) nodes.set(x, {id: x, label: x, k: WEB_KINDS.length, deg: 0}); }); E0.push([a, b]); });
        E0.forEach(([a, b]) => { nodes.get(a).deg++; nodes.get(b).deg++; });
        const keep = [...nodes.values()].filter(n => n.deg > 0).sort((a, b) => b.deg - a.deg || a.id.localeCompare(b.id)).slice(0, max);
        if (keep.length < 2) return empty(W, fs, 'tisser la toile de ta base', 'relie tes fiches entre elles : des lieux aux événements, des sources, des médias, des enquêtes ou des objets aux personnes.');
        const idx = new Map(keep.map((n, i) => [n.id, i])), E = E0.filter(([a, b]) => idx.has(a) && idx.has(b)).map(([a, b]) => [idx.get(a), idx.get(b)]);
        const deg = keep.map(() => 0); E.forEach(([a, b]) => { deg[a]++; deg[b]++; });
        const H = clamp(W * .62, 340, 640), pad = fs * 1.4, P = forceLayout(keep.length, E, W - 2 * pad, H - 2 * pad, keep.map(n => n.id).join('|').slice(0, 400));
        const kcol = k => (k < WEB_KINDS.length ? pick(spec, k, '') : '#9aa4b1'), maxD = Math.max(1, ...deg), rad = i => clamp(fs * .22 + Math.sqrt(deg[i] / maxD) * fs * .9, fs * .22, fs * 1.2);
        const X = i => pad + P[i][0], Y = i => pad + P[i][1];
        let svg = `<g stroke="${LINE}" stroke-width=".8">` + E.map(([a, b]) => `<line x1="${r1(X(a))}" y1="${r1(Y(a))}" x2="${r1(X(b))}" y2="${r1(Y(b))}"/>`).join('') + '</g>';
        keep.forEach((n, i) => { svg += `<circle data-l18c-node="${i}" cx="${r1(X(i))}" cy="${r1(Y(i))}" r="${r1(rad(i))}" fill="${kcol(n.k)}" stroke="${INK}" stroke-width=".8">${tip(`${n.label} — ${n.k < WEB_KINDS.length ? i18n(WEB_KINDS[n.k][1]) : i18n('Autre')} (${i18n('{n} liens', {n: deg[i]})})`)}</circle>`; });
        if (lab !== 'none') { const shown = lab === 'all' ? keep.length : Math.min(keep.length, Math.max(4, Math.round(W / 70)));
            keep.slice(0, shown).forEach((n, i) => { const f = fs * .64, s = cut(n.label, W * .25, f), x = clamp(X(i), textW(s, f) / 2 + 2, W - textW(s, f) / 2 - 2); svg += T(x, Y(i) - rad(i) - f * .6, s, {size: f, weight: 700, extra: ` stroke="#ffffff" stroke-width="2.4" paint-order="stroke"`}); }); }
        const counts = WEB_KINDS.map((_, k) => keep.filter(n => n.k === k).length);
        return {h: H + fs * .4, svg, legend: legendOf([...WEB_KINDS.map(([, l], k) => [counts[k] ? `${i18n(l)} (${counts[k]})` : '', kcol(k)]), [keep.some(n => n.k === WEB_KINDS.length) ? i18n('Autre') : '', '#9aa4b1']]),
            desc: i18n('La toile de tout : {n} fiches, {e} liens.', {n: keep.length, e: E.length})};
    }
    const sampleWeb = () => {
        const nodes = [], links = [], add = (id, label, kind) => nodes.push({id, label, kind}), L = (a, b) => links.push({from: a, to: b});
        [['p1', 'Jean MAZAUD'], ['p2', 'Pierre MAZAUD'], ['p3', 'Marie LACOMBE'], ['p4', 'Antoine DURAND'], ['p5', 'Louise VALOMBRE'], ['p6', 'Anne DURAND']].forEach(([i, l]) => add(i, l, 'personne'));
        [['l1', 'Murat'], ['l2', 'Dienne'], ['l3', 'Aurillac']].forEach(([i, l]) => add(i, l, 'lieu'));
        [['s1', 'Registre BMS de Dienne'], ['s2', 'Recensement de 1846'], ['s3', 'Contrat de mariage']].forEach(([i, l]) => add(i, l, 'source'));
        [['m1', 'Photo de noces'], ['m2', 'Acte de baptême (image)']].forEach(([i, l]) => add(i, l, 'média')); add('i1', 'Où est né Pierre ?', 'enquête'); add('o1', 'L’horloge comtoise', 'objet');
        [['p1', 'p2'], ['p1', 'p3'], ['p2', 'p4'], ['p3', 'p5'], ['p4', 'p6'], ['p1', 'l1'], ['p2', 'l1'], ['p3', 'l2'], ['p4', 'l3'], ['p5', 'l2'], ['p6', 'l3'], ['p1', 's1'], ['p3', 's1'], ['p2', 's2'], ['p4', 's2'], ['p6', 's2'], ['p1', 's3'], ['p3', 's3'],
            ['m1', 'p1'], ['m1', 'p3'], ['m2', 's1'], ['m2', 'p2'], ['i1', 'p2'], ['o1', 'p1'], ['o1', 'p4'], ['p5', 's3']].forEach(([a, b]) => L(a, b));
        return {o: {title: i18n('La toile de ma base (exemple inventé)'), labels: 'all'}, nodes, links}; };
    async function webFrom(spec, key) {
        const r = await apiGet('l18cweb'); let nodes = r?.nodes || [], edges = r?.edges || [];
        if (key === 'root') { const D = await base(), root = rootOf(D), start = 'p' + root.id, adj = new Map(); edges.forEach(([a, b]) => { [[a, b], [b, a]].forEach(([x, y]) => { if (!adj.has(x)) adj.set(x, []); adj.get(x).push(y); }); });
            const near = new Set([start]); let front = [start]; for (let s = 0; s < 2; s++) { const nx = []; front.forEach(x => (adj.get(x) || []).forEach(y => { if (!near.has(y)) { near.add(y); nx.push(y); } })); front = nx; }
            nodes = nodes.filter(n => near.has(n.id)); edges = edges.filter(([a, b]) => near.has(a) && near.has(b)); }
        if (edges.length < 1) throw new Error(i18n('Pas encore de liens entre tes fiches (lieux, sources, médias, enquêtes, objets).'));
        return {...spec, nodes: nodes.slice(0, 1500).map(n => ({id: n.id, label: n.label, kind: n.kind})), links: edges.slice(0, 8000).map(([a, b]) => ({from: a, to: b})), o: {...(spec.o || {}), title: i18n(key === 'root' ? 'La toile autour de la personne de départ' : 'La toile de toute ma base')}};
    }

    /* ═════════ 🏙 La rue des ancêtres ═════════ */
    function ancstreet(spec, W, fs) {
        const o = spec.o || {}, night = !!o.night, win = color(o.windowColor, '#ffd34d'), sky = color(o.skyColor, night ? '#1f2a44' : '#cfe3f5'), prop = o.order === 'time';
        const list = rowsOf(spec, 'rows', 400).map((r, i) => { const b = yOf(r.born), d = yOf(r.died); return {who: str(r.name, 60), b, d, age: ok(b) && ok(d) ? d - b : NaN, kids: Math.min(30, Math.round(pos(r.kids))), src: Math.round(pos(r.sources)), i}; })
            .filter(p => p.who && ok(p.age) && p.age >= 0 && p.age <= 120).sort((a, b) => a.b - b.b || a.i - b.i).slice(0, 80);
        if (!list.length) return empty(W, fs, 'bâtir la rue des ancêtres', 'ajoute des ancêtres disparus avec leur année de naissance et de décès (et, si tu les connais, leurs enfants et leurs sources).');
        const m = fs * .6, minW = fs * 1.9, perRow = Math.max(1, Math.floor((W - 2 * m) / minW)), rows = []; for (let i = 0; i < list.length; i += perRow) rows.push(list.slice(i, i + perRow));
        const Hmax = clamp(W * .32, 120, 260); let svg = '', top = fs * .3;
        const walls = list.map(p => pick(spec, p.i, ''));
        rows.forEach(row => {
            const n = row.length, slot = (W - 2 * m) / n, bw = Math.min(slot * .86, fs * 5), ground = top + Hmax + fs * .6, b0 = row[0].b, b1 = row[n - 1].b;
            svg += `<rect x="0" y="${r1(top)}" width="${r1(W)}" height="${r1(ground - top)}" fill="${sky}"/>`;
            if (night) for (let s = 0; s < 14; s++) { const rr = rnd('st' + s + top); svg += `<circle cx="${r1(rr() * W)}" cy="${r1(top + rr() * Hmax * .5)}" r="1" fill="#ffffff" fill-opacity=".8"/>`; }
            row.forEach((p, j) => {
                const cx = prop && b1 > b0 ? m + bw / 2 + (p.b - b0) / (b1 - b0) * (W - 2 * m - bw) : m + slot * (j + .5), x = cx - bw / 2, h = Math.max(fs * 1.2, p.age / 100 * Hmax), y = ground - h, c = walls[list.indexOf(p)];
                const floors = Math.max(1, p.kids), fh = (h - fs * .3) / floors, cols = bw > fs * 2.6 ? 3 : bw > fs * 1.5 ? 2 : 1, total = floors * cols;
                svg += `<g data-l18c-bldg="${p.i}"><rect x="${r1(x)}" y="${r1(y)}" width="${r1(bw)}" height="${r1(h)}" fill="${c}" stroke="${INK}" stroke-width="1">${tip(`${p.who} : ${p.b} – ${p.d} (${i18n('{n} ans', {n: p.age})}), ${i18n('{n} enfants', {n: p.kids})}, ${i18n('{n} sources', {n: p.src})}`)}</rect>`;
                svg += `<path d="M${r1(x - 1)},${r1(y)} L${r1(cx)},${r1(y - Math.min(bw * .35, fs))} L${r1(x + bw + 1)},${r1(y)} Z" fill="${mix(c, INK, .35)}" stroke="${INK}" stroke-width=".8"/>`;
                let lit = 0; const ww = bw / cols * .5, wh = Math.min(fh * .55, fs * .9);
                for (let f = 0; f < floors && f < 30; f++) { for (let k = 0; k < cols; k++) { const on = lit < p.src; lit++; const wx = x + (k + .25) * bw / cols, wy = ground - (f + 1) * fh + (fh - wh) / 2;
                    if (wh > 1.2) svg += `<rect x="${r1(wx)}" y="${r1(wy)}" width="${r1(ww)}" height="${r1(wh)}" fill="${on ? win : mix(c, night ? '#000000' : '#ffffff', .45)}" stroke="${INK}" stroke-width=".4"/>`; }
                    if (f) svg += `<line x1="${r1(x)}" y1="${r1(ground - f * fh)}" x2="${r1(x + bw)}" y2="${r1(ground - f * fh)}" stroke="${INK}" stroke-opacity=".35" stroke-width=".6"/>`; }
                if (p.src > total) svg += T(cx, y - Math.min(bw * .35, fs) - fs * .45, `+${p.src - total}`, {size: fs * .55, fill: night ? '#ffffff' : MUTED});
                svg += '</g>';
                if (o.labels !== false) { const f = fs * .62; svg += T(cx, ground + fs * .55, cut(p.who.split(' ')[0], slot * .98, f), {size: f, weight: 700}) + T(cx, ground + fs * 1.25, String(p.b), {size: f * .9, fill: MUTED}); }
            });
            svg += `<rect x="0" y="${r1(ground)}" width="${r1(W)}" height="${r1(fs * .12)}" fill="${INK}"/>`;
            top = ground + fs * (o.labels !== false ? 2 : .8);
        });
        svg += lines(W / 2, top + fs * .4, wrap(i18n('Hauteur : l’âge au décès. Étages : les enfants. Fenêtres allumées : les sources. Les immeubles sont rangés par année de naissance.'), W * .95, fs * .66, 2), fs * .66, {fill: MUTED, italic: true});
        return {h: top + fs * 1.5, svg, legend: [], desc: i18n('La rue des ancêtres : {n} immeubles.', {n: list.length})};
    }
    const sampleStreet = () => ({o: {title: i18n('La rue de mes ancêtres (exemple inventé)')},
        rows: [['Jean MAZAUD', 1702, 1771, 6, 4], ['Marie LACOMBE', 1708, 1749, 4, 2], ['Pierre MAZAUD', 1735, 1801, 7, 6], ['Anne DURAND', 1741, 1820, 9, 5], ['Antoine MAZAUD', 1768, 1812, 3, 7], ['Jeanne VALOMBRE', 1772, 1853, 5, 9],
            ['Louis MAZAUD', 1799, 1868, 4, 11], ['Catherine LACOMBE', 1803, 1839, 2, 3], ['Joseph MAZAUD', 1831, 1907, 3, 12], ['Louise DURAND', 1836, 1921, 6, 8], ['Paul MAZAUD', 1862, 1916, 2, 10], ['Marguerite VALOMBRE', 1866, 1958, 3, 14]]
            .map(([name, b, d, k, s]) => ({name, born: String(b), died: String(d), kids: String(k), sources: String(s)}))});
    async function streetFrom(spec, key) {
        const D = await base(), root = rootOf(D), S = sosaOf(D, root, key === 'line' ? 12 : 6); let src = new Map();
        try { const r = await apiGet('l18cpsrc'); src = new Map((r?.rows || []).map(([id, n]) => [Number(id), Number(n)])); } catch (_) {}
        let ps = [...S.entries()]; if (key === 'line') ps = ps.filter(([s]) => (s & (s + 1)) === 0 || (s & (s - 1)) === 0); // de père en père (2, 4, 8…) et de mère en mère (3, 7, 15…)
        const rows = ps.map(([, p]) => p).filter(p => gone(D, p) && ok(p.by)).map(p => ({name: D.nameOf(p), born: String(p.by), died: String(p.dy), kids: String((D.kids.get(p.id) || []).length), sources: String(src.get(p.id) || 0)}));
        if (!rows.length) throw new Error(i18n('Aucun ancêtre disparu avec ses années de naissance et de décès.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'line' ? 'La rue de mes lignées' : 'La rue de mes ancêtres')}};
    }

    /* ═════════ 🌻 Tournesol des ancêtres ═════════ */
    const GOLD = Math.PI * (3 - Math.sqrt(5));
    const branchOf = s => { if (s < 4) return -1; while (s >= 8) s >>= 1; return s - 4; };
    function sunflower(spec, W, fs) {
        const o = spec.o || {}, gens = clamp(Math.round(num(o.gens) || 7), 3, 10), byGen = o.colorBy === 'gen', hole = color(o.emptyColor, '#ffffff');
        const known = new Map(); rowsOf(spec, 'rows', 2000).forEach(r => { const s = Math.round(num(r.sosa)); if (ok(s) && s >= 1 && s < 2 ** gens && !known.has(s)) known.set(s, str(r.name, 60) || '?'); });
        if (known.size < 2) return empty(W, fs, 'faire pousser le tournesol', 'ajoute tes ancêtres avec leur numéro Sosa (1 = toi, 2 = ton père, 3 = ta mère…).');
        const N = 2 ** gens - 1, H = Math.min(W, 640), cx = W / 2, cy = H / 2, c0 = (H / 2 - fs * .6) / Math.sqrt(N + 1), sr = clamp(c0 * .5 * clamp(num(o.seed) || 1, .5, 1.6), 1, fs), Rmax = H / 2 - fs * .4 - sr, c = Rmax / Math.sqrt(N + 1);
        const names = [4, 5, 6, 7].map(s => known.get(s)), bcol = i => pick(spec, i, ''), gcol = g => mix(pick(spec, 0, ''), pick(spec, 3, ''), (g - 1) / Math.max(1, gens - 1));
        let svg = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(Rmax + sr + fs * .2)}" fill="${mix('#f6c945', '#ffffff', .75)}" stroke="${INK}" stroke-width="1"/>`;
        for (let s = 1; s <= N; s++) { const a = s * GOLD, r = c * Math.sqrt(s - .5), x = cx + r * Math.cos(a), y = cy + r * Math.sin(a), g = Math.floor(Math.log2(s)) + 1, nm = known.get(s), b = branchOf(s);
            const fill = !nm ? hole : byGen ? gcol(g) : b < 0 ? '#6b4f2a' : bcol(b);
            svg += `<circle data-l18c-seed="${s}" cx="${r1(x)}" cy="${r1(y)}" r="${r1(sr)}" fill="${fill}" stroke="${INK}" stroke-width="${nm ? .6 : .9}"${nm ? '' : ' stroke-dasharray="1.5 1.2"'}>${tip(`n° ${s} : ${nm || i18n('inconnu')}`)}</circle>`; }
        const rate = (known.size / N);
        svg += T(cx, H + fs * .4, i18n('{n} ancêtres trouvés sur {m} ({p}) — une graine vide : un ancêtre à trouver', {n: known.size, m: N, p: pct(rate)}), {size: fs * .72, fill: MUTED, italic: true});
        const legend = byGen ? [[i18n('Génération 1'), gcol(1)], [i18n('Génération {n}', {n: gens}), gcol(gens)]] : [0, 1, 2, 3].map(i => [i18n(['Côté père, son père', 'Côté père, sa mère', 'Côté mère, son père', 'Côté mère, sa mère'][i]) + (names[i] ? ` (${names[i]})` : ''), bcol(i)]);
        legend.push([i18n('Inconnu'), hole]);
        return {h: H + fs * 1.2, svg, legend: legendOf(legend), desc: i18n('Tournesol : {n} ancêtres trouvés sur {m}.', {n: known.size, m: N})};
    }
    const sampleSun = () => { const rows = []; for (let s = 1; s < 128; s++) { const g = Math.floor(Math.log2(s)); if (g > 2 && hashN('t' + s) % (g > 4 ? 3 : 5) === 0) continue; rows.push({sosa: String(s), name: `${FIRSTS[s % 12]} ${SURS[branchOf(s) < 0 ? 0 : branchOf(s)]}`}); }
        return {o: {title: i18n('Le tournesol de mes ancêtres (exemple inventé)'), gens: 7}, rows}; };
    async function sunFrom(spec) {
        const D = await base(), S = sosaOf(D, rootOf(D), 10);
        return {...spec, rows: [...S.entries()].map(([s, p]) => ({sosa: String(s), name: D.nameOf(p)})), o: {...(spec.o || {}), title: i18n('Le tournesol de mes ancêtres'), gens: Math.max(5, Math.min(10, Math.floor(Math.log2(Math.max(...S.keys()))) + 1))}};
    }
    function sunAfter(prev, api) {
        if (!prev?.querySelector || prev.closest?.('.h-dg-mini') || reduced() || api?.spec?.().o?.anim === false) return;
        const seeds = [...prev.querySelectorAll('[data-l18c-seed]')]; if (!seeds.length || typeof seeds[0].animate !== 'function') return;
        seeds.forEach((s, i) => { try { s.animate([{opacity: 0}, {opacity: 1}], {duration: 300, delay: Math.min(1800, i * 4), fill: 'backwards'}); } catch (_) {} });
    }

    /* ═════════ 🙂 Visages de données (Chernoff) ═════════ */
    const FEAT = [['age', 'Âge au décès', 'Bouche : un sourire pour une longue vie'], ['kids', 'Enfants', 'Yeux : grands pour beaucoup d’enfants'], ['km', 'Kilomètres', 'Sourcils : froncés quand on est mort loin de son lieu de naissance (à vol d’oiseau)'], ['marr', 'Âge au mariage', 'Nez : long pour un mariage tardif']];
    function chernoff(spec, W, fs) {
        const o = spec.o || {}, face = color(o.faceColor, '#ffe2b8'), byBranch = o.colorBy === 'branch';
        const list = rowsOf(spec, 'rows', 200).map((r, i) => ({who: str(r.name, 60), v: FEAT.map(([k]) => nz(r[k])), br: str(r.branch, 40), i})).filter(p => p.who && p.v.some(ok)).slice(0, 72);
        if (!list.length) return empty(W, fs, 'dessiner les visages', 'ajoute des personnes avec au moins un chiffre : âge au décès, nombre d’enfants, kilomètres parcourus, âge au mariage.');
        const lo = FEAT.map((_, j) => Math.min(...list.map(p => p.v[j]).filter(ok))), hi = FEAT.map((_, j) => Math.max(...list.map(p => p.v[j]).filter(ok)));
        const t = (p, j) => (ok(p.v[j]) ? (hi[j] > lo[j] ? (p.v[j] - lo[j]) / (hi[j] - lo[j]) : .5) : NaN);
        const size = clamp(num(o.size) || 1, .6, 1.8), cell = clamp(fs * 5.2 * size, fs * 3.6, W / 2), per = Math.max(1, Math.floor(W / cell)), cw = W / per, ch = cell * 1.25;
        const branches = [...new Set(list.map(p => p.br).filter(Boolean))];
        let svg = '';
        list.forEach((p, k) => {
            const cx = (k % per + .5) * cw, cy = Math.floor(k / per) * ch + cell * .5, rx = cell * .34, ry = cell * .42, fc = byBranch && p.br ? mix(pick(spec, branches.indexOf(p.br), ''), '#ffffff', .55) : face;
            const [a, kd, kmv, mr] = [0, 1, 2, 3].map(j => t(p, j)), miss = j => !ok([a, kd, kmv, mr][j]);
            svg += `<g data-l18c-face="${p.i}">${tip(`${p.who} — ` + FEAT.map(([, l], j) => `${i18n(l)} : ${ok(p.v[j]) ? fmt(p.v[j], 0) : '?'}`).join(', '))}<ellipse cx="${r1(cx)}" cy="${r1(cy)}" rx="${r1(rx)}" ry="${r1(ry)}" fill="${fc}" stroke="${INK}" stroke-width="1.2"/>`;
            // yeux (enfants)
            const er = rx * (.1 + (ok(kd) ? kd : .5) * .14), ey = cy - ry * .25; [-1, 1].forEach(sd => { svg += `<circle cx="${r1(cx + sd * rx * .4)}" cy="${r1(ey)}" r="${r1(er)}" fill="#ffffff" stroke="${INK}" stroke-width="${miss(1) ? .6 : 1}"${miss(1) ? ' stroke-dasharray="2 1.5"' : ''}/><circle cx="${r1(cx + sd * rx * .4)}" cy="${r1(ey)}" r="${r1(er * .45)}" fill="${INK}"/>`; });
            // sourcils (kilomètres)
            const sl = (ok(kmv) ? kmv : 0) * rx * .25; [-1, 1].forEach(sd => { const x1 = cx + sd * rx * .2, x2 = cx + sd * rx * .62, yb = ey - er - rx * .12; svg += `<line x1="${r1(x1)}" y1="${r1(yb + sl)}" x2="${r1(x2)}" y2="${r1(yb - sl * .4)}" stroke="${INK}" stroke-width="${r1(Math.max(1, fs * .12))}" stroke-linecap="round"${miss(2) ? ' stroke-dasharray="2 2"' : ''}/>`; });
            // nez (âge au mariage)
            const nl = ry * (.12 + (ok(mr) ? mr : .5) * .28); svg += `<path d="M${r1(cx)},${r1(cy - ry * .12)} L${r1(cx - rx * .1)},${r1(cy - ry * .12 + nl)} L${r1(cx + rx * .06)},${r1(cy - ry * .12 + nl)}" fill="none" stroke="${INK}" stroke-width="1"${miss(3) ? ' stroke-dasharray="2 1.5"' : ''}/>`;
            // bouche (âge au décès)
            const my = cy + ry * .52, mw = rx * .5, curve = ((ok(a) ? a : .5) - .5) * ry * .6; svg += `<path d="M${r1(cx - mw)},${r1(my)} Q${r1(cx)},${r1(my + curve)} ${r1(cx + mw)},${r1(my)}" fill="none" stroke="${INK}" stroke-width="${r1(Math.max(1.2, fs * .14))}" stroke-linecap="round"${miss(0) ? ' stroke-dasharray="2 2"' : ''}/>`;
            if (o.labels !== false) svg += T(cx, cy + ry + fs * .6, cut(p.who, cw * .96, fs * .62), {size: fs * .62, weight: 700});
            svg += '</g>';
        });
        let top = Math.ceil(list.length / per) * ch + fs * .3;
        FEAT.forEach(([, l, h], j) => { svg += T(fs * .2, top + fs * .45, `${i18n(l)} (${ok(lo[j]) ? fmt(lo[j], 0) + ' → ' + fmt(hi[j], 0) : '?'}) — ${cut(i18n(h), W - fs * 8, fs * .66)}`, {anchor: 'start', size: fs * .66, fill: MUTED}); top += fs * 1.05; });
        svg += T(fs * .2, top + fs * .45, cut(i18n('Trait pointillé : chiffre inconnu. Des visages dessinés, pas des portraits.'), W - fs * .4, fs * .62), {anchor: 'start', size: fs * .62, fill: MUTED, italic: true});
        return {h: top + fs * 1.3, svg, legend: byBranch ? legendOf(branches.map((b, i) => [b, mix(pick(spec, i, ''), '#ffffff', .55)])) : [], desc: i18n('Visages de données : {n} personnes.', {n: list.length})};
    }
    const sampleFaces = () => ({o: {title: i18n('Les visages de mes ancêtres (exemple inventé)')},
        rows: [['Jean MAZAUD', 79, 8, 0, 24, 'MAZAUD'], ['Marie LACOMBE', 41, 5, 12, 19, 'LACOMBE'], ['Pierre MAZAUD', 66, 3, 3, 29, 'MAZAUD'], ['Anne DURAND', 88, 10, 0, 21, 'DURAND'], ['Antoine DURAND', 34, 1, 140, 31, 'DURAND'], ['Louise VALOMBRE', 72, 6, 25, 23, 'VALOMBRE'],
            ['Joseph MAZAUD', 58, 4, 410, 27, 'MAZAUD'], ['Catherine LACOMBE', 91, 2, 8, '', 'LACOMBE'], ['Paul VALOMBRE', 47, '', 60, 35, 'VALOMBRE']]
            .map(([name, age, kids, kmv, marr, branch]) => ({name, age: String(age), kids: String(kids), km: String(kmv), marr: String(marr), branch}))});
    async function facesFrom(spec, key) {
        const D = await base(), S = sosaOf(D, rootOf(D), key === 'grand' ? 6 : 5), first = new Map();
        D.couples.forEach(([a, b, y]) => [a, b].forEach(x => { if (ok(y) && (!first.has(x) || y < first.get(x))) first.set(x, y); }));
        const side = s => { const b = branchOf(s); return b < 0 ? '' : D.nameOf(S.get([4, 5, 6, 7][b])) || ''; };
        const rows = [...S.entries()].filter(([, p]) => gone(D, p) && ok(p.by)).map(([s, p]) => { const a = D.ll(p.bp), b = D.ll(p.dp), m = first.get(p.id);
            return {name: D.nameOf(p), age: String(p.dy - p.by), kids: String((D.kids.get(p.id) || []).length), km: a && b ? String(Math.round(km(a, b))) : '', marr: ok(m) ? String(m - p.by) : '', branch: s >= 4 ? String(side(s)).split(' ').pop() : ''}; });
        if (!rows.length) throw new Error(i18n('Aucun ancêtre disparu avec ses années de naissance et de décès.'));
        return {...spec, rows: rows.slice(0, 72), o: {...(spec.o || {}), title: i18n('Les visages de mes ancêtres')}};
    }

    /* ═════════ 🍽 Le banquet des ancêtres ═════════ */
    const isAnc = (a, b) => { if (!(a > 0 && b > 0) || a === b) return false; const [hi, lo] = a > b ? [a, b] : [b, a]; let x = hi; while (x > lo) x >>= 1; return x === lo; };
    function banquet(spec, W, fs) {
        const o = spec.o || {}, mode = ['family', 'all', 'none'].includes(o.links) ? o.links : 'family', minO = clamp(Math.round(num(o.minOverlap) || 5), 1, 40), cloth = color(o.clothColor, '#f4efe4'), wood = color(o.tableColor, '#8a5a35');
        const g = rowsOf(spec, 'rows', 400).map((r, i) => ({who: str(r.name, 60), b: yOf(r.born), d: yOf(r.died), s: Math.round(num(r.sosa)), br: str(r.branch, 40), i})).filter(p => p.who && ok(p.b) && ok(p.d) && p.d >= p.b && p.d - p.b < 120)
            .sort((a, b) => (a.b + a.d) - (b.b + b.d) || a.i - b.i).slice(0, 120);
        if (g.length < 2) return empty(W, fs, 'dresser la table', 'ajoute au moins deux ancêtres disparus avec leurs années de naissance et de décès (et leur numéro Sosa pour les fils).');
        const brs = [...new Set(g.map(p => p.br).filter(Boolean))], col = p => (p.br ? pick(spec, brs.indexOf(p.br), '') : pick(spec, 0, ''));
        const m = fs * .8, seatW = Math.max(fs * 2.4, textW('Jeanne', fs * .62) * 1.05), cap = Math.max(2, 2 * Math.floor((W - 2 * m) / seatW)), tables = []; for (let i = 0; i < g.length; i += cap) tables.push(g.slice(i, i + cap));
        const blk = fs * 8.6, pr = fs * .7, P = new Map(); let svg = '', cl = '';
        tables.forEach((tb, ti) => { const y = ti * blk + fs * 3.2, per = Math.ceil(tb.length / 2), sw = (W - 2 * m) / per;
            cl += `<rect x="${r1(m * .5)}" y="${r1(y - fs * .75)}" width="${r1(W - m)}" height="${r1(fs * 1.5)}" fill="${cloth}" stroke="${wood}" stroke-width="2"/>`;
            tb.forEach((p, j) => { const up = j % 2 === 0, x = m + (Math.floor(j / 2) + .5) * sw, py = up ? y - fs * 1.5 : y + fs * 1.5; P.set(p.i, [x, py, y]);
                svg += `<g data-l18c-guest="${p.i}"><circle cx="${r1(x)}" cy="${r1(py)}" r="${r1(pr)}" fill="${col(p)}" stroke="${INK}" stroke-width="1">${tip(`${p.who} (${p.b} – ${p.d})`)}</circle>`;
                if (o.labels !== false) { const ty = up ? py - pr - fs * 1.2 : py + pr + fs * .5; svg += T(x, ty, cut(p.who.split(' ')[0], sw * 1.9, fs * .62), {size: fs * .62, weight: 700}) + T(x, ty + fs * .7, `${p.b}–${String(p.d).slice(-2)}`, {size: fs * .5, fill: MUTED}); }
                svg += '</g>'; }); });
        let n = 0, th = '';
        if (mode !== 'none') for (let a = 0; a < g.length; a++) for (let b = a + 1; b < g.length; b++) { const A0 = g[a], B0 = g[b], ov = Math.min(A0.d, B0.d) - Math.max(A0.b, B0.b);
            if (ov < minO) continue; if (mode === 'family' && !(isAnc(A0.s, B0.s) || (A0.s >= 2 && B0.s === A0.s + 1 && A0.s % 2 === 0) || (B0.s >= 2 && A0.s === B0.s + 1 && B0.s % 2 === 0))) continue;
            const [x1, y1, t1] = P.get(A0.i), [x2, y2, t2] = P.get(B0.i), mx = (x1 + x2) / 2, my = t1 === t2 ? t1 + (y1 + y2 < 2 * t1 ? 1 : y1 + y2 > 2 * t1 ? -1 : 0) * fs * .3 : (y1 + y2) / 2; // le fil passe sur la nappe
            th += `<path data-l18c-thread="${A0.i}-${B0.i}" d="M${r1(x1)},${r1(y1)} Q${r1(mx)},${r1(my)} ${r1(x2)},${r1(y2)}" fill="none" stroke="${INK}" stroke-opacity=".45" stroke-width="1">${tip(i18n('{a} et {b} : {n} ans en même temps (se sont probablement connus)', {a: A0.who, b: B0.who, n: ov}))}</path>`; n++; if (n > 600) break; }
        const top = tables.length * blk + fs * 1.4;
        svg = cl + th + svg + lines(W / 2, top, wrap(i18n(mode === 'none' ? 'Chacun est assis près de ceux qui vivaient à la même époque.' : mode === 'family' ? 'Un fil : un parent, un grand-parent ou un conjoint en vie en même temps pendant au moins {n} ans — ils se sont probablement connus.' : 'Un fil : en vie en même temps pendant au moins {n} ans (probable).', {n: minO}), W * .95, fs * .66, 2), fs * .66, {fill: MUTED, italic: true});
        return {h: top + fs * 1.2, svg, legend: legendOf(brs.map(b => [b, pick(spec, brs.indexOf(b), '')])), desc: i18n('Le banquet des ancêtres : {n} convives, {t} fils.', {n: g.length, t: n})};
    }
    const sampleBanquet = () => { const rows = []; for (let s = 1; s < 32; s++) { if ([11, 19, 22, 27, 29].includes(s)) continue; const gen = Math.floor(Math.log2(s)), b = 1890 - gen * 29 + (s % 5) * 2, d = b + 38 + hashN('b' + s) % 45; const br = branchOf(s);
        rows.push({name: `${FIRSTS[s % 12]} ${SURS[br < 0 ? 0 : br]}`, born: String(b), died: String(d), sosa: String(s), branch: SURS[br < 0 ? 0 : br]}); }
        return {o: {title: i18n('Le banquet de mes ancêtres (exemple inventé)')}, rows}; };
    async function banquetFrom(spec, key) {
        const D = await base(), S = sosaOf(D, rootOf(D), key === 'tree8' ? 8 : 6), side = s => { const b = branchOf(s); return b < 0 ? '' : String(D.nameOf(S.get([4, 5, 6, 7][b])) || '').split(' ').pop(); };
        const rows = [...S.entries()].filter(([, p]) => gone(D, p) && ok(p.by)).map(([s, p]) => ({name: D.nameOf(p), born: String(p.by), died: String(p.dy), sosa: String(s), branch: side(s)}));
        if (rows.length < 2) throw new Error(i18n('Il faut au moins deux ancêtres disparus avec leurs années de naissance et de décès.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Le banquet de mes ancêtres')}};
    }

    /* ═════════ 🎨 Palette des photos par décennie ═════════ */
    const rgbOf = c => { const m = /^#([0-9a-f]{6})$/i.exec(c); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : null; };
    const hex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    const light = a => (a[0] * 299 + a[1] * 587 + a[2] * 114) / 1000;
    const hue = a => { const [r, g, b] = a.map(v => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return -1; const h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (h * 60 + 360) % 360; };
    function photopalette(spec, W, fs) {
        const o = spec.o || {}, step = [1, 5, 10, 20].includes(num(o.step)) ? num(o.step) : 10, stripes = o.mode === 'stripes', srt = ['', 'light', 'hue'].includes(o.sortColors) ? o.sortColors : '';
        const per = new Map(); let n = 0;
        rowsOf(spec, 'rows', 6000).forEach(r => { const y = yOf(r.year), c = rgbOf(color(r.color, '')), w = str(r.share) === '' ? 1 : pos(r.share); if (!ok(y) || !c || !(w > 0)) return; n++;
            const k = Math.floor(y / step) * step; if (!per.has(k)) per.set(k, new Map()); const q = c.map(v => v >> 5).join(','), e = per.get(k).get(q) || [0, 0, 0, 0]; c.forEach((v, i) => { e[i] += v * w; }); e[3] += w; per.get(k).set(q, e); });
        if (!per.size) return empty(W, fs, 'faire la palette de tes photos', 'ajoute des photos datées (au moins l’année) : leurs couleurs dominantes sont calculées sur ton ordinateur.');
        const keys = [...per.keys()].sort((a, b) => a - b), k0 = keys[0], k1 = keys[keys.length - 1], all = []; for (let k = k0; k <= k1 && all.length < 300; k += step) all.push(k);
        const L = fs * .4, Wp = W - 2 * L, cw = Wp / all.length, H = clamp(W * .4, 140, 320), top = fs * .3; let svg = '';
        all.forEach((k, i) => { const x = L + i * cw, sw = Math.max(cw - (stripes ? 0 : 1), .5), m = per.get(k);
            if (!m) { svg += `<rect x="${r1(x)}" y="${r1(top)}" width="${r1(sw)}" height="${r1(H)}" fill="none" stroke="${LINE}" stroke-dasharray="2 2">${tip(`${k} : ${i18n('aucune photo')}`)}</rect>`; return; }
            const cs = [...m.values()].map(e => ({c: [e[0] / e[3], e[1] / e[3], e[2] / e[3]], w: e[3]})), tot = cs.reduce((s, e) => s + e.w, 0);
            if (stripes) { const avg = [0, 1, 2].map(j => cs.reduce((s, e) => s + e.c[j] * e.w, 0) / tot); svg += `<rect data-l18c-stripe="${k}" x="${r1(x)}" y="${r1(top)}" width="${r1(sw + .3)}" height="${r1(H)}" fill="${hex(avg)}">${tip(`${k}${step > 1 ? '–' + (k + step - 1) : ''} : ${hex(avg)}`)}</rect>`; return; }
            cs.sort(srt === 'light' ? (a, b) => light(b.c) - light(a.c) : srt === 'hue' ? (a, b) => hue(a.c) - hue(b.c) : (a, b) => b.w - a.w);
            const keep = cs.slice(0, 12), kt = keep.reduce((s, e) => s + e.w, 0); let y = top;
            keep.forEach(e => { const h = e.w / kt * H; svg += `<rect data-l18c-sw="${k}" x="${r1(x)}" y="${r1(y)}" width="${r1(sw)}" height="${r1(h)}" fill="${hex(e.c)}">${tip(`${k}${step > 1 ? '–' + (k + step - 1) : ''} : ${hex(e.c)} (${pct(e.w / tot)})`)}</rect>`; y += h; }); });
        svg += `<rect x="${r1(L)}" y="${r1(top)}" width="${r1(Wp)}" height="${r1(H)}" fill="none" stroke="${INK}" stroke-width="1.2"/>`;
        const ya = top + H + fs * .3; svg += yearAxis(k0, k1 + step, v => L + (v - k0) / Math.max(1, k1 + step - k0) * Wp, ya, fs, W < 500 ? 4 : 8);
        svg += lines(W / 2, ya + fs * 2.3, wrap(i18n('Les couleurs dominantes des photos datées ({n} couleurs). Seulement des couleurs : aucun visage, aucune personne n’est cherché.', {n}), W * .95, fs * .64, 2), fs * .64, {fill: MUTED, italic: true});
        return {h: ya + fs * 3.4, svg, legend: [], desc: i18n('Palette des photos : de {a} à {b}.', {a: String(k0), b: String(k1 + step - 1)})};
    }
    const samplePalette = () => { const rows = [], r = rnd('palette');
        for (let y = 1890; y <= 2020; y += 3) { const t = (y - 1890) / 130, base0 = y < 1950 ? [150 - t * 40, 120 - t * 30, 85 - t * 20] : y < 1985 ? [205, 120 + r() * 40, 60] : [90 + r() * 80, 120 + r() * 80, 160 + r() * 60];
            for (let k = 0; k < 4; k++) { const c = base0.map((v, i) => clamp(v + (r() - .5) * (y < 1950 ? 40 : 120) + (k === 0 ? 50 : 0) - i * 3, 0, 255)); rows.push({year: String(y), color: hex(c), share: String(Math.round((4 - k) * 10 + r() * 10))}); } }
        return {o: {title: i18n('La palette de mes photos (exemple inventé)'), step: '10'}, rows}; };
    async function paletteFrom(spec) {
        const r = await apiGet('l18cphoto'); const rows = []; (r?.rows || []).forEach(p => (p.colors || []).forEach(([c, w]) => rows.push({year: String(p.year), color: c, share: String(Math.round(w * 100))})));
        if (!rows.length) throw new Error(i18n('Aucune photo datée dont on puisse lire les couleurs (photos des vivants et des fiches confidentielles mises à part).'));
        return {...spec, rows: rows.slice(0, 6000), o: {...(spec.o || {}), title: i18n('La palette de mes photos')}};
    }

    /* ═════════ 📋 Barres divergentes empilées (échelle d'accord) ═════════ */
    const LEVELS = ['Pas du tout', 'Plutôt pas', 'Sans avis', 'Plutôt', 'Tout à fait'];
    function likert(spec, W, fs) {
        const o = spec.o || {}, neu = ['', 'side', 'none'].includes(o.neutral) ? o.neutral : '', count = o.mode === 'count', neg = color(o.negColor, '#c0392b'), posC = color(o.posColor, '#2166ac'), nc = color(o.neuColor, '#bdbdbd');
        const labs = LEVELS.map((l, i) => str(o['label' + (i + 1)], 40) || i18n(l)), cols = [neg, mix(neg, '#ffffff', .5), nc, mix(posC, '#ffffff', .5), posC];
        let list = rowsOf(spec, 'rows', 80).map((r, i) => ({q: str(r.question, 140), v: [1, 2, 3, 4, 5].map(k => pos(r['l' + k])), i})).filter(p => p.q && p.v.some(v => v > 0));
        if (!list.length) return empty(W, fs, 'montrer les réponses', 'ajoute des questions et, pour chacune, le nombre de réponses à chaque niveau (pas du tout … tout à fait).');
        list.forEach(p => { if (neu === 'none') p.v[2] = 0; p.t = p.v.reduce((s, v) => s + v, 0) || 1; p.s = count ? p.v : p.v.map(v => v / p.t); p.agree = (p.v[3] + p.v[4]) / p.t; });
        if (o.sort === 'agree') list.sort((a, b) => b.agree - a.agree || a.i - b.i);
        const narrow = W < 560, lw = narrow ? 0 : Math.min(W * .34, Math.max(...list.map(p => textW(p.q, fs * .72))) + fs), sideW = neu === 'side' ? Math.min(W * .16, fs * 5) : 0;
        const L = lw + fs * .4, Wp = W - L - sideW - fs * .6, half = c => (neu === '' ? c / 2 : 0);
        const maxL = Math.max(...list.map(p => p.s[0] + p.s[1] + half(p.s[2]))), maxR = Math.max(...list.map(p => p.s[3] + p.s[4] + half(p.s[2]))), mx = Math.max(maxL, maxR, 1e-9);
        const X0 = L + Wp / 2, sc = (Wp / 2) / mx, bh = fs * 1.3, gap = narrow ? fs * 1.5 : fs * .6; let svg = '', y = fs * .4;
        list.forEach(p => {
            if (narrow) { svg += T(fs * .2, y + fs * .45, cut(p.q, W - fs * .4, fs * .7), {anchor: 'start', size: fs * .7, weight: 700}); y += fs * 1.05; }
            else wrap(p.q, lw - fs * .4, fs * .72, 2).forEach((l, k, a) => { svg += T(lw, y + bh / 2 + (k - (a.length - 1) / 2) * fs * .8, l, {anchor: 'end', size: fs * .72}); });
            let xl = X0 - (p.s[0] + p.s[1] + half(p.s[2])) * sc;
            [0, 1, 2, 3, 4].forEach(k => { if (neu !== '' && k === 2) return; const w = (k === 2 ? p.s[2] : p.s[k]) * sc; if (w <= 0) return;
                svg += `<rect data-l18c-lk="${p.i}-${k}" x="${r1(xl)}" y="${r1(y)}" width="${r1(w)}" height="${r1(bh)}" fill="${cols[k]}" stroke="${INK}" stroke-width=".5">${tip(`${p.q} — ${labs[k]} : ${p.v[k]} (${pct(p.v[k] / p.t)})`)}</rect>`;
                if (w > fs * 1.9) svg += T(xl + w / 2, y + bh / 2, count ? String(p.v[k]) : pct(p.v[k] / p.t), {size: fs * .6, fill: contrast(cols[k]), weight: 700}); xl += w; });
            if (neu === 'side' && p.v[2] > 0) { const w = (count ? p.v[2] / Math.max(...list.map(q => q.v[2]), 1) : p.v[2] / p.t) * (sideW - fs * .4), x = W - sideW;
                svg += `<rect data-l18c-lk="${p.i}-2" x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(1, w))}" height="${r1(bh)}" fill="${nc}" stroke="${INK}" stroke-width=".5">${tip(`${p.q} — ${labs[2]} : ${p.v[2]}`)}</rect>`; }
            y += bh + gap; });
        svg += `<line x1="${r1(X0)}" y1="0" x2="${r1(X0)}" y2="${r1(y)}" stroke="${INK}" stroke-width="1.4"/>`;
        ticks(0, mx, 3).ticks.filter(v => v > 0 && v <= mx + 1e-9).forEach(v => [-1, 1].forEach(sd => { const x = X0 + sd * v * sc; svg += `<line x1="${r1(x)}" y1="${r1(y - gap + fs * .2)}" x2="${r1(x)}" y2="${r1(y - gap + fs * .5)}" stroke="${INK}"/>` + T(x, y - gap + fs * 1.1, count ? fmt(v, 0) : pct(v), {size: fs * .62, fill: MUTED}); }));
        if (neu === 'side') svg += T(W - sideW, fs * .1, labs[2], {anchor: 'start', size: fs * .6, fill: MUTED});
        y += fs * 1.6 - gap;
        svg += T(X0 - fs * .3, y + fs * .3, '← ' + i18n('pas d’accord'), {anchor: 'end', size: fs * .66, fill: neg, weight: 700}) + T(X0 + fs * .3, y + fs * .3, i18n('d’accord') + ' →', {anchor: 'start', size: fs * .66, fill: posC, weight: 700});
        return {h: y + fs * 1.1, svg, legend: legendOf(labs.map((l, k) => [neu === 'none' && k === 2 ? '' : l, cols[k]])), desc: i18n('Échelle d’accord : {n} questions.', {n: list.length})};
    }
    const sampleLikert = () => ({o: {title: i18n('Ce que la famille pense (exemple inventé)')},
        rows: [['L’histoire de la famille t’intéresse-t-elle ?', 0, 1, 2, 6, 9], ['Faut-il garder la maison de Dienne ?', 3, 4, 3, 4, 4], ['Une cousinade tous les deux ans ?', 1, 2, 4, 7, 4], ['Mettre l’arbre en ligne pour les cousins ?', 5, 4, 3, 3, 2], ['Numériser les photos de famille ?', 0, 0, 1, 5, 12]]
            .map(([question, ...v]) => ({question, ...Object.fromEntries(v.map((n, i) => ['l' + (i + 1), String(n)]))}))});
    async function likertFrom(spec, key) {
        if (key === 'quality') { const r = await apiGet('l18cquality'), rows = (r?.rows || []).map(x => ({question: kindLabel(x.kind), l1: String(x.q0), l2: String(x.q1), l3: '0', l4: String(x.q2), l5: String(x.q3)}));
            if (!rows.length) throw new Error(i18n('Aucune citation de source avec sa qualité (0 à 3) : note-la dans le lien vers la source.'));
            return {...spec, rows, o: {...(spec.o || {}), title: i18n('La qualité de mes sources'), neutral: 'none', label1: i18n('Peu fiable (0)'), label2: i18n('Douteuse (1)'), label4: i18n('Indirecte (2)'), label5: i18n('Directe (3)')}}; }
        const r = await apiGet('l18cquest'); if (r?.kiosk) throw new Error(i18n('Les réponses des proches ne sont pas montrées en consultation.'));
        const rows = (r?.rows || []).map(x => ({question: x.question, l1: String(x.l1), l2: String(x.l2), l3: String(x.l3), l4: String(x.l4), l5: String(x.l5)}));
        if (!rows.length) throw new Error(i18n('Aucune réponse courte d’accord (« plutôt », « pas du tout »…) dans tes questionnaires aux proches.'));
        return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les réponses de mes questionnaires')}};
    }

    /* ═════════ 🌐 Arbre radial ═════════ */
    function radialtree(spec, W, fs) {
        const o = spec.o || {}, span = [360, 270, 180].includes(num(o.span)) ? num(o.span) : 360, link = ['curve', 'elbow', 'line'].includes(o.links) ? o.links : 'curve', lab = ['', 'leaves', 'none'].includes(o.labels) ? o.labels : '', one = o.colorBy === 'one';
        const nodes = new Map(); rowsOf(spec, 'rows', 3000).forEach(r => { const n = str(r.name, 80); if (n && !nodes.has(n)) nodes.set(n, {n, p: str(r.parent, 80), d: str(r.detail, 60), c: color(r.color, ''), kids: []}); });
        if (nodes.size < 2) return empty(W, fs, 'dessiner l’arbre en cercle', 'ajoute des cases avec leur nom et la case au-dessus (comme un organigramme : un nom, son parent).');
        const roots = []; nodes.forEach(x => { const par = x.p && x.p !== x.n ? nodes.get(x.p) : null; if (par) par.kids.push(x); else roots.push(x); });
        let root = roots.length === 1 ? roots[0] : {n: '', kids: roots, virtual: true}; if (!roots.length) root = {n: '', kids: [...nodes.values()].slice(0, 1), virtual: true};
        const seen = new Set(), leaves = []; let maxD = 0;
        const walk = (x, d, top) => { if (seen.has(x) || d > 40) return; seen.add(x); x.depth = d; x.top = top; maxD = Math.max(maxD, d); x.kids = x.kids.filter(k => !seen.has(k)); if (!x.kids.length) leaves.push(x); x.kids.forEach((k, i) => walk(k, d + 1, d === 0 ? i : top)); };
        walk(root, 0, 0);
        const a0 = -Math.PI / 2 - (span / 360) * Math.PI, aspan = span / 180 * Math.PI, nL = leaves.length, step = aspan / (span === 360 ? nL : Math.max(1, nL - 1));
        leaves.forEach((x, i) => { x.a = a0 + i * step; });
        const setA = x => { if (x.kids.length) { x.kids.forEach(setA); x.a = (x.kids[0].a + x.kids[x.kids.length - 1].a) / 2; } }; setA(root);
        const f = clamp(fs * .7 * Math.min(1, 26 / Math.sqrt(nL + 1)), fs * .45, fs * .72), labW = lab === 'none' ? 0 : Math.min(W * .2, Math.max(...leaves.map(x => textW(x.n, f))) + fs * .4);
        const Rr = Math.max(fs * 3, W / 2 - labW - fs * .4), H = span === 180 ? Rr + labW + fs * 2 : W, cx = W / 2, cy = span === 180 ? Rr + labW + fs * .6 : W / 2;
        const rad = x => (x.depth / Math.max(1, maxD)) * Rr, P = (a, r) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        const colOf = x => (x.c || (one ? color(o.oneColor, '#4e79a7') : x.depth === 0 ? INK : pick(spec, x.top, '')));
        let svg = ''; const all = [...seen];
        all.forEach(x => { if (x === root && x.virtual) return; x.kids.forEach(k => { const [x1, y1] = P(x.a, rad(x)), [x2, y2] = P(k.a, rad(k)), st = `fill="none" stroke="${colOf(k)}" stroke-width="1.1" stroke-opacity=".8"`;
            if (link === 'line') svg += `<line x1="${r1(x1)}" y1="${r1(y1)}" x2="${r1(x2)}" y2="${r1(y2)}" ${st.replace('fill="none" ', '')}/>`;
            else if (link === 'elbow') { const rm = rad(x), [ax, ay] = P(k.a, rm), large = Math.abs(k.a - x.a) > Math.PI ? 1 : 0, sw = k.a > x.a ? 1 : 0; svg += `<path d="M${r1(x1)},${r1(y1)} A${r1(rm)},${r1(rm)} 0 ${large} ${sw} ${r1(ax)},${r1(ay)} L${r1(x2)},${r1(y2)}" ${st}/>`; }
            else { const rmid = (rad(x) + rad(k)) / 2, [c1x, c1y] = P(x.a, rmid), [c2x, c2y] = P(k.a, rmid); svg += `<path d="M${r1(x1)},${r1(y1)} C${r1(c1x)},${r1(c1y)} ${r1(c2x)},${r1(c2y)} ${r1(x2)},${r1(y2)}" ${st}/>`; } }); });
        all.forEach(x => { if (x === root && x.virtual) return; const [px, py] = P(x.a, rad(x)), leaf = !x.kids.length;
            svg += `<circle data-l18c-rt="${r1(x.depth)}" cx="${r1(px)}" cy="${r1(py)}" r="${r1(x.depth === 0 ? fs * .45 : leaf ? fs * .2 : fs * .28)}" fill="${colOf(x)}" stroke="${INK}" stroke-width=".6">${tip(x.n + (x.d ? ' — ' + x.d : ''))}</circle>`;
            if (lab === 'none' || (lab === 'leaves' && !leaf && x.depth)) return;
            if (leaf) { let deg = x.a * 180 / Math.PI; const flip = Math.cos(x.a) < 0, [tx, ty] = P(x.a, rad(x) + fs * .45); if (flip) deg += 180;
                svg += T(tx, ty, cut(x.n, labW, f), {size: f, anchor: flip ? 'end' : 'start', rotate: deg}); }
            else if (x.depth === 0) svg += T(px, py - fs * .9, cut(x.n, W * .3, fs * .72), {size: fs * .72, weight: 800, extra: ` stroke="#ffffff" stroke-width="2.4" paint-order="stroke"`});
            else if (lab === '') svg += T(px, py - fs * .55, cut(x.n, fs * 6, f * .9), {size: f * .9, fill: MUTED, extra: ` stroke="#ffffff" stroke-width="2" paint-order="stroke"`}); });
        const legend = one ? [] : root.kids.slice(0, 12).map((k, i) => [k.n, pick(spec, i, '')]);
        return {h: H, svg, legend: legendOf(legend), desc: i18n('Arbre radial : {n} cases, {l} au bout des branches, {d} niveaux.', {n: all.length - (root.virtual ? 1 : 0), l: nL, d: maxD})};
    }
    const sampleRadial = () => { const rows = [{name: 'Jean MAZAUD', parent: '', detail: '1802 – 1871'}];
        [['Pierre MAZAUD', ['Antoine', 'Louis', 'Marie']], ['Anne MAZAUD', ['Jeanne', 'Paul']], ['Joseph MAZAUD', ['Louise', 'Marguerite', 'Catherine', 'Jean']]].forEach(([c, gk], i) => {
            rows.push({name: c, parent: 'Jean MAZAUD', detail: ''}); gk.forEach((g, j) => { const n = `${g} ${SURS[(i + j) % 4]}`; rows.push({name: n, parent: c, detail: ''}); if ((i + j) % 2 === 0) [1, 2].forEach(k => rows.push({name: `${FIRSTS[(i * 3 + j + k) % 12]} ${SURS[(i + j) % 4]} (${k})`, parent: n, detail: ''})); }); });
        return {o: {title: i18n('La descendance de Jean (exemple inventé)')}, rows}; };
    async function radialFrom(spec, key) {
        const used = new Map(), uniq = nm => { let k = nm, i = 2; while (used.has(k)) k = `${nm} (${i++})`; used.set(k, 1); return k; }; let rows = [];
        if (key === 'places') { const r = await apiGet('l18cplaces'), seen = new Set(), add = (n, p) => { const k = n + '\u0001' + p; if (seen.has(k)) return; seen.add(k); rows.push({name: n, parent: p, detail: ''}); };
            const rootN = i18n('Lieux de naissance'); rows.push({name: rootN, parent: '', detail: ''});
            (r?.rows || []).slice(0, 300).forEach(x => { let par = rootN; [x.country, x.state, x.county].forEach((lv, i) => { if (!lv) return; add(lv, par); par = lv; }); if (x.name) { const n = uniq(x.name); rows.push({name: n, parent: par, detail: i18n('{n} naissances', {n: x.n})}); } });
            if (rows.length < 2) throw new Error(i18n('Aucun lieu de naissance connu (personnes disparues).'));
            return {...spec, rows, o: {...(spec.o || {}), title: i18n('Les lieux de naissance de ma base')}}; }
        const D = await base(), root = rootOf(D);
        if (key === 'desc') { const ids = new Map(); const go = (p, par, d) => { if (!p || d > 5 || ids.has(p.id) || rows.length > 400) return; if (D.isLiving(p)) return; const nm = uniq(D.nameOf(p)); ids.set(p.id, nm); rows.push({name: nm, parent: par, detail: ok(p.by) ? `° ${p.by}` : ''}); (D.kids.get(p.id) || []).forEach(k => go(D.byId.get(k), nm, d + 1)); };
            go(D.isLiving(root) ? null : root, '', 0); if (D.isLiving(root)) { const fa = D.byId.get(root.fa); go(fa && !D.isLiving(fa) ? fa : null, '', 0); }
            if (rows.length < 2) throw new Error(i18n('Pas de descendance disparue connue pour la personne de départ (les vivants ne sont pas montrés).')); }
        else { const S = sosaOf(D, root, 6), by = new Map(); [...S.entries()].sort((a, b) => a[0] - b[0]).forEach(([s, p]) => { const nm = uniq(D.nameOf(p)); by.set(s, nm); rows.push({name: nm, parent: s > 1 ? by.get(s >> 1) || '' : '', detail: ok(p.by) && !D.isLiving(p) ? `° ${p.by}` : ''}); });
            if (rows.length < 2) throw new Error(i18n('Pas encore d’ancêtres pour la personne de départ.')); }
        return {...spec, rows, o: {...(spec.o || {}), title: i18n(key === 'desc' ? 'La descendance en cercle' : 'Mes ancêtres en cercle')}};
    }

    /* ═════════ ⚪ Matrice de bulles ═════════ */
    function bubblematrix(spec, W, fs) {
        const o = spec.o || {}, srt = ['', 'total', 'alpha'].includes(o.sort) ? o.sort : '', byRow = o.colorBy === 'row', one = color(o.color, '#4e79a7');
        const cell = new Map(), rs = [], cs = [];
        rowsOf(spec, 'rows', 5000).forEach(r => { const a = str(r.row, 60), b = str(r.col, 40), v = pos(r.value); if (!a || !b || !(v > 0)) return; if (!rs.includes(a)) rs.push(a); if (!cs.includes(b)) cs.push(b); const k = a + '\u0001' + b; cell.set(k, (cell.get(k) || 0) + v); });
        if (!cell.size) return empty(W, fs, 'remplir la matrice de bulles', 'ajoute des lignes : une catégorie (un métier), une autre (un siècle) et un nombre.');
        const tr = a => cs.reduce((s, b) => s + (cell.get(a + '\u0001' + b) || 0), 0), tc = b => rs.reduce((s, a) => s + (cell.get(a + '\u0001' + b) || 0), 0);
        const coll = new Intl.Collator('fr', {numeric: true});
        if (srt === 'total') { rs.sort((a, b) => tr(b) - tr(a)); cs.sort((a, b) => tc(b) - tc(a)); } else if (srt === 'alpha') { rs.sort(coll.compare); cs.sort(coll.compare); }
        const R0 = rs.slice(0, 40), C0 = cs.slice(0, 30), tot = !!o.totals, nC = C0.length + (tot ? 1 : 0);
        const lw0 = Math.min(W * .32, Math.max(...R0.map(a => textW(a, fs * .72))) + fs * .6), csz = Math.min((W - lw0 - fs * .4) / nC, fs * 4.4), lw = lw0 + Math.max(0, (W - lw0 - fs * .4 - nC * csz) / 2), rot = C0.some(b => textW(b, fs * .66) > csz * .95);
        const head = rot ? Math.min(fs * 7, Math.max(...C0.map(b => textW(b, fs * .66))) * .75 + fs) : fs * 1.4, max = Math.max(...R0.flatMap(a => C0.map(b => cell.get(a + '\u0001' + b) || 0)), 1e-9);
        const X = j => lw + (j + .5) * csz, Y = i => head + (i + .5) * csz; let svg = '';
        C0.forEach((b, j) => { svg += rot ? T(X(j), head - fs * .4, cut(b, head * 1.25, fs * .66), {size: fs * .66, anchor: 'start', rotate: -45}) : T(X(j), head - fs * .6, cut(b, csz, fs * .66), {size: fs * .66, weight: 700}); });
        if (tot) svg += T(X(C0.length), head - fs * .6, i18n('Total'), {size: fs * .62, weight: 800, fill: MUTED});
        R0.forEach((a, i) => { svg += T(lw - fs * .3, Y(i), cut(a, lw0 - fs * .4, fs * .72), {anchor: 'end', size: fs * .72}); svg += `<line x1="${r1(lw)}" y1="${r1(Y(i))}" x2="${r1(lw + C0.length * csz)}" y2="${r1(Y(i))}" stroke="${LINE}" stroke-width=".6"/>`;
            const c = byRow ? pick(spec, i, '') : one;
            C0.forEach((b, j) => { const v = cell.get(a + '\u0001' + b) || 0; if (!v) return; const rr = Math.sqrt(v / max) * csz * .46;
                svg += `<circle data-l18c-bub="${i}-${j}" cx="${r1(X(j))}" cy="${r1(Y(i))}" r="${r1(Math.max(1.2, rr))}" fill="${c}" fill-opacity=".85" stroke="${INK}" stroke-width=".6">${tip(`${a} × ${b} : ${fmt(v, 1)}`)}</circle>`;
                if (o.numbers !== false && rr > fs * .55) svg += T(X(j), Y(i), fmt(v, 0), {size: Math.min(fs * .62, rr * .8), fill: contrast(c), weight: 700}); });
            if (tot) svg += T(X(C0.length), Y(i), fmt(tr(a), 0), {size: fs * .64, fill: MUTED, weight: 700}); });
        if (tot) C0.forEach((b, j) => { svg += T(X(j), Y(R0.length) - csz * .2, fmt(tc(b), 0), {size: fs * .64, fill: MUTED, weight: 700}); });
        const h = head + (R0.length + (tot ? .8 : 0)) * csz + fs * .4, note = (rs.length > R0.length || cs.length > C0.length) ? i18n('{r} lignes et {c} colonnes montrées (les autres sont mises de côté).', {r: R0.length, c: C0.length}) : '';
        return {h: h + (note ? fs * 1.2 : fs * .9), svg: svg + T(W / 2, h + fs * .4, note || i18n('La surface du rond suit le nombre (le plus grand : {m}).', {m: fmt(max, 0)}), {size: fs * .62, fill: MUTED, italic: true}), legend: [], desc: i18n('Matrice de bulles : {r} lignes × {c} colonnes.', {r: R0.length, c: C0.length})};
    }
    const sampleBubbles = () => { const rows = [], r = rnd('bub');
        [['Laboureur', [30, 22, 9, 2]], ['Tisserand', [12, 8, 3, 0]], ['Meunier', [4, 5, 2, 1]], ['Cordonnier', [3, 6, 7, 2]], ['Instituteur', [0, 1, 6, 9]], ['Cheminot', [0, 0, 4, 11]], ['Employé', [0, 0, 2, 14]]]
            .forEach(([m, vs]) => vs.forEach((v, i) => { if (v) rows.push({row: m, col: ['XVIIe', 'XVIIIe', 'XIXe', 'XXe'][i], value: String(v + Math.round(r()))}); }));
        return {o: {title: i18n('Les métiers par siècle (exemple inventé)'), totals: true}, rows}; };
    const century = y => { const c = Math.floor((y - 1) / 100) + 1; return `${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'][c] || c}e`; };
    async function bubblesFrom(spec, key) {
        const D = await base(), ppl = D.people.filter(p => !D.isLiving(p) && ok(p.by)), m = new Map(), add = (a, b) => { if (!a || !b) return; const k = a + '\u0001' + b; m.set(k, (m.get(k) || 0) + 1); };
        ppl.forEach(p => { const pl = D.placeName(p.bp); if (key === 'occ') add(cap1(String(p.occ || '').trim().split(/[,;(]/)[0].trim().slice(0, 40)), century(p.by)); else if (key === 'place') add(pl, century(p.by)); else if (key === 'first') add(String(p.f || '').trim().split(/\s+/)[0], century(p.by)); else add(String(p.l || '').toUpperCase().trim(), pl); });
        if (!m.size) throw new Error(i18n('Pas assez de personnes disparues avec ce qu’il faut (métier, lieu, prénom, année de naissance).'));
        const totR = new Map(); m.forEach((v, k) => { const a = k.split('\u0001')[0]; totR.set(a, (totR.get(a) || 0) + v); }); const topR = new Set([...totR].sort((a, b) => b[1] - a[1]).slice(0, 15).map(x => x[0]));
        const rows = [...m].filter(([k]) => topR.has(k.split('\u0001')[0])).map(([k, v]) => { const [row, col] = k.split('\u0001'); return {row, col, value: String(v)}; });
        rows.sort((a, b) => (key === 'name' ? 0 : String(a.col).length - String(b.col).length || a.col.localeCompare(b.col)));
        const T0 = {occ: 'Les métiers par siècle', place: 'Les lieux de naissance par siècle', first: 'Les prénoms par siècle', name: 'Les noms par lieu de naissance'};
        return {...spec, rows, o: {...(spec.o || {}), sort: key === 'name' ? 'total' : spec.o?.sort || '', title: i18n(T0[key] || T0.occ)}};
    }

    /* ═════════ 📐 Améliorer dans l'atelier de mise en page ═════════ */
    function layoutButton(prev, api) {
        const dlg = prev?.closest?.('.h-dg-dlg'), exp = dlg?.querySelector('[data-dg-expdlg]'); if (!exp || kiosk() || dlg.querySelector('[data-p7-layout], [data-l18b-layout], [data-l18c-layout]')) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'button small secondary'; b.dataset.l18cLayout = '1';
        b.textContent = '📐 ' + i18n('Améliorer dans l’atelier de mise en page'); b.title = i18n('Le dessin dans une page, avec un titre et une légende à écrire');
        b.addEventListener('click', () => { const shown = dlg.querySelector('[data-dg-preview] svg'), svg = shown ? new XMLSerializer().serializeToString(shown) : R.svg(api.spec()), go = ext.diagramPlus7?.toLayout;
            if (!go) { A()?.toast?.(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error'); return; } go(svg, api.spec()).catch(e => A()?.toast?.(e?.message || String(e), 'error')); });
        exp.before(b);
    }

    /* ═════════ Le catalogue ═════════ */
    const NEW = {
        srcshelf: {icon: '📚', label: 'La bibliothèque des sources', group: 'Ma recherche', render: srcshelf, sample: sampleShelf,
            help: 'Chaque source est un livre sur une étagère : plus elle appuie de faits, plus le livre est épais ; sa couleur dit sa sorte (état civil, paroisses, notaires, recensements, militaire) ; les livres sont rangés par date. On voit d’un coup d’œil les sources qui portent la recherche et celles qui dorment.',
            grids: [{key: 'rows', label: 'Les sources', cols: [C('title', 'Titre'), C('kind', 'Sorte'), C('year', 'Année'), C('facts', 'Faits cités', 'number')]}],
            options: [C('sort', SENS('Ranger', 'sort'), 'select', {choices: [['year', 'Par date'], ['kind', 'Par sorte'], ['facts', 'Les plus épais d’abord'], ['title', 'Par titre']], def: 'year'}), C('thick', 'Épaisseur des livres', 'range', {min: .5, max: 3, step: .1, def: 1}),
                C('labels', 'Écrire les titres sur les dos', 'check', {def: true}), C('shelfColor', 'Couleur des étagères', 'color', {def: '#8a5a35'}), PALETTE_OPT]},
        webofall: {icon: '🧠', label: 'La toile de tout (personnes, lieux, sources, médias, enquêtes, objets)', group: 'Liens', render: webofall, sample: sampleWeb,
            help: 'Toute la base en un réseau : les personnes, les lieux, les sources, les médias, les enquêtes et les objets de famille, reliés quand ils vont ensemble, une couleur par sorte de fiche. Les fiches les plus reliées sont les plus grosses ; on repère les sources qui portent beaucoup et les fiches isolées.',
            grids: [{key: 'nodes', label: 'Les fiches', cols: [C('id', 'Repère'), C('label', 'Nom'), C('kind', 'Sorte (personne, lieu, source, média, enquête, objet)')]}, {key: 'links', label: 'Les liens', cols: [C('from', 'De (repère)'), C('to', 'Vers (repère)')]}],
            options: [C('max', 'Fiches au plus', 'range', {min: 10, max: 300, def: 80}), C('labels', 'Noms', 'select', {choices: [['', 'Les plus reliées'], ['all', 'Toutes'], ['none', 'Aucun']]}), PALETTE_OPT]},
        ancstreet: {icon: '🏙', label: 'La rue des ancêtres', group: 'Généalogie', render: ancstreet, sample: sampleStreet,
            help: 'Chaque ancêtre est un immeuble de la rue, rangé selon son année de naissance : sa hauteur suit l’âge au décès, ses étages ses enfants, et ses fenêtres allumées ses sources. Une affiche à imprimer, qui montre aussi où la recherche reste dans le noir.',
            grids: [{key: 'rows', label: 'Les ancêtres', cols: [C('name', 'Nom'), C('born', 'Naissance (année)'), C('died', 'Décès (année)'), C('kids', 'Enfants', 'number'), C('sources', 'Sources', 'number')]}],
            options: [C('order', 'Placer', 'select', {choices: [['', 'Côte à côte, par année de naissance'], ['time', 'À l’échelle des années']]}), C('night', 'La rue la nuit', 'check'), C('labels', 'Écrire les prénoms et les années', 'check', {def: true}),
                C('windowColor', 'Couleur des fenêtres allumées', 'color', {def: '#ffd34d'}), C('skyColor', 'Couleur du ciel', 'color', {def: '#cfe3f5'}), PALETTE_OPT]},
        sunflower: {icon: '🌻', label: 'Tournesol des ancêtres (numéros Sosa sur la spirale d’or)', group: 'Généalogie', render: sunflower, sample: sampleSun,
            help: 'Les ancêtres posés comme les graines d’un tournesol, sur la spirale de l’angle d’or : le n° 1 au cœur, puis 2, 3, 4… vers le bord. Une couleur par grand-parent ; une graine vide est un ancêtre à trouver : les trous se voient tout de suite.',
            grids: [{key: 'rows', label: 'Les ancêtres', cols: [C('sosa', 'N° Sosa', 'number'), C('name', 'Nom')]}],
            options: [C('gens', 'Générations', 'range', {min: 3, max: 10, def: 7}), C('colorBy', 'Couleurs', 'select', {choices: [['', 'Une par grand-parent'], ['gen', 'Selon la génération']]}), C('seed', 'Taille des graines', 'range', {min: .5, max: 1.6, step: .1, def: 1}),
                C('emptyColor', 'Couleur des graines vides', 'color', {def: '#ffffff'}), C('anim', 'Faire apparaître les graines', 'check', {def: true}), PALETTE_OPT]},
        chernoff: {icon: '🙂', label: 'Visages de données (un visage dessiné par ancêtre)', group: 'Chiffres', render: chernoff, sample: sampleFaces,
            help: 'Un petit visage dessiné par personne, dont chaque trait est un chiffre de sa vie : la bouche sourit pour une longue vie, les yeux grandissent avec les enfants, les sourcils se froncent quand on est mort loin de son village, le nez s’allonge avec l’âge au mariage. Ce sont des dessins (visages de Chernoff), jamais des photos.',
            grids: [{key: 'rows', label: 'Les personnes', cols: [C('name', 'Nom'), C('age', 'Âge au décès', 'number'), C('kids', 'Enfants', 'number'), C('km', 'Kilomètres (naissance → décès)', 'number'), C('marr', 'Âge au mariage', 'number'), C('branch', 'Branche')]}],
            options: [C('size', 'Taille des visages', 'range', {min: .6, max: 1.8, step: .1, def: 1}), C('colorBy', 'Couleur des visages', 'select', {choices: [['', 'Une seule'], ['branch', 'Selon la branche']]}), C('faceColor', 'Couleur unie des visages', 'color', {def: '#ffe2b8'}),
                C('labels', 'Écrire les noms', 'check', {def: true}), PALETTE_OPT]},
        banquet: {icon: '🍽', label: 'Le banquet des ancêtres (ancêtres disparus)', group: 'Généalogie', render: banquet, sample: sampleBanquet,
            help: 'Une longue table où chaque ancêtre disparu est assis près de ceux qui vivaient à la même époque ; un fil relie ceux qui se sont probablement connus (un parent, un grand-parent ou un conjoint en vie en même temps). Seuls les ancêtres décédés sont invités.',
            grids: [{key: 'rows', label: 'Les convives', cols: [C('name', 'Nom'), C('born', 'Naissance (année)'), C('died', 'Décès (année)'), C('sosa', 'N° Sosa', 'number'), C('branch', 'Branche')]}],
            options: [C('links', 'Les fils', 'select', {choices: [['family', 'Entre parents proches (d’après le n° Sosa)'], ['all', 'Entre tous ceux qui ont vécu en même temps'], ['none', 'Aucun fil']], def: 'family'}),
                C('minOverlap', 'Vies en même temps (ans) au moins', 'range', {min: 1, max: 40, def: 5}), C('labels', 'Écrire les prénoms', 'check', {def: true}), C('clothColor', 'Couleur de la nappe', 'color', {def: '#f4efe4'}), C('tableColor', 'Couleur du bord de la table', 'color', {def: '#8a5a35'}), PALETTE_OPT]},
        photopalette: {icon: '🎨', label: 'Palette des photos par décennie', group: 'Frises', render: photopalette, sample: samplePalette,
            help: 'Les couleurs dominantes des photos de famille, période par période : du sépia au noir et blanc, puis aux couleurs vives des tirages des années 1970 et au numérique. Seules les couleurs sont lues (sur ton ordinateur) : aucun visage n’est cherché, aucune personne n’est identifiée.',
            grids: [{key: 'rows', label: 'Les couleurs', cols: [C('year', 'Année de la photo'), C('color', 'Couleur', 'color'), C('share', 'Part', 'number', {unit: '%'})]}],
            options: [C('step', 'Regrouper', 'select', {choices: [['1', 'Par année'], ['5', 'Par 5 ans'], ['10', 'Par décennie'], ['20', 'Par 20 ans']], def: '10'}), C('mode', 'Forme', 'select', {choices: [['', 'Les couleurs empilées'], ['stripes', 'Une bande de la couleur moyenne']]}),
                C('sortColors', 'Ranger les couleurs', 'select', {choices: [['', 'Les plus présentes en haut'], ['light', 'Des claires aux foncées'], ['hue', 'Par teinte']]})]},
        likert: {icon: '📋', label: 'Barres divergentes empilées (échelle d’accord)', group: 'Chiffres', render: likert, sample: sampleLikert,
            help: 'Les réponses de « pas du tout » à « tout à fait », une barre par question, centrées sur le neutre : le désaccord part à gauche, l’accord à droite. Pour un sondage de la famille, un questionnaire aux anciens, ou la fiabilité de tes sources.',
            grids: [{key: 'rows', label: 'Les questions', cols: [C('question', 'Question'), ...LEVELS.map((l, i) => C('l' + (i + 1), l, 'number'))]}],
            options: [C('neutral', 'Le neutre', 'select', {choices: [['', 'Au centre (moitié de chaque côté)'], ['side', 'À part, à droite'], ['none', 'Sans neutre']]}), C('mode', 'Valeurs', 'select', {choices: [['', 'Parts (%)'], ['count', 'Nombres']]}),
                C('sort', 'Ordre', 'select', {choices: [['', 'Comme le tableau'], ['agree', 'Les plus d’accord en haut']]}), C('label1', 'Nom du niveau 1'), C('label2', 'Nom du niveau 2'), C('label3', 'Nom du niveau 3 (neutre)'), C('label4', 'Nom du niveau 4'), C('label5', 'Nom du niveau 5'),
                C('negColor', 'Couleur : pas d’accord', 'color', {def: '#c0392b'}), C('neuColor', 'Couleur : neutre', 'color', {def: '#bdbdbd'}), C('posColor', 'Couleur : d’accord', 'color', {def: '#2166ac'})]},
        radialtree: {icon: '🌐', label: 'Arbre radial (dendrogramme circulaire)', group: 'Liens', render: radialtree, sample: sampleRadial,
            help: 'N’importe quelle hiérarchie en cercle : le sommet au centre, chaque niveau sur un anneau, les bouts des branches tout autour. Pour une descendance, un organigramme, des lieux (pays, région, commune) ou des métiers : comme un organigramme, une case et la case au-dessus.',
            grids: [{key: 'rows', label: 'Les cases', cols: [C('name', 'Nom (unique)'), C('parent', 'Au-dessus (nom de la case)'), C('detail', 'Détail'), C('color', 'Couleur', 'color')]}],
            options: [C('span', 'Ouverture', 'select', {choices: [['360', 'Cercle complet'], ['270', 'Trois quarts'], ['180', 'Demi-cercle']], def: '360'}), C('links', 'Branches', 'select', {choices: [['curve', 'Courbes'], ['elbow', 'En arc puis droites'], ['line', 'Droites']], def: 'curve'}),
                C('labels', 'Noms', 'select', {choices: [['', 'Tous'], ['leaves', 'Seulement au bout des branches'], ['none', 'Aucun']]}), C('colorBy', 'Couleurs', 'select', {choices: [['', 'Une par grande branche'], ['one', 'Une seule']]}), C('oneColor', 'Couleur unique', 'color', {def: '#4e79a7'}), PALETTE_OPT]},
        bubblematrix: {icon: '⚪', label: 'Matrice de bulles (tableau à pastilles)', group: 'Chiffres', render: bubblematrix, sample: sampleBubbles,
            help: 'Un tableau croisé où la taille du rond donne le nombre : métiers × siècles, lieux × décennies, prénoms × siècles… Plus lisible qu’une carte de chaleur en noir et blanc et à l’impression.',
            grids: [{key: 'rows', label: 'Les cases', cols: [C('row', SENS('Ligne', 'row')), C('col', 'Colonne'), C('value', 'Nombre', 'number')]}],
            options: [C('sort', 'Ordre', 'select', {choices: [['', 'Comme le tableau'], ['total', 'Les plus grands totaux d’abord'], ['alpha', 'Alphabétique']]}), C('numbers', 'Écrire les nombres dans les ronds', 'check', {def: true}), C('totals', 'Totaux des lignes et des colonnes', 'check'),
                C('colorBy', 'Couleurs', 'select', {choices: [['', 'Une seule'], ['row', 'Une par ligne']]}), C('color', 'Couleur des ronds', 'color', {def: '#4e79a7'}), PALETTE_OPT]},
    };
    const APPS = {
        srcshelf: [['all', '📚 Toutes les sources de ma base', shelfFrom], ['cited', '📚 Seulement les sources citées', shelfFrom]],
        webofall: [['all', '🧠 Toute ma base', webFrom], ['root', '🌳 Autour de la personne de départ', webFrom]],
        ancstreet: [['tree', '🌳 Mes ancêtres (6 générations)', streetFrom], ['line', '🌳 De père en père et de mère en mère', streetFrom]],
        sunflower: [['tree', '🌳 Mes ancêtres', sunFrom]],
        chernoff: [['tree', '🌳 Mes ancêtres disparus (5 générations)', facesFrom], ['grand', '🌳 Mes ancêtres disparus (6 générations)', facesFrom]],
        banquet: [['tree', '🌳 Mes ancêtres disparus (6 générations)', banquetFrom], ['tree8', '🌳 Mes ancêtres disparus (8 générations)', banquetFrom]],
        photopalette: [['all', '🎨 Les photos datées de ma base', paletteFrom]],
        likert: [['quest', '💬 Les réponses de mes questionnaires aux proches', likertFrom], ['quality', '📋 La qualité de mes sources (0 à 3)', likertFrom]],
        radialtree: [['anc', '🌳 Mes ancêtres (6 générations)', radialFrom], ['desc', '🌳 La descendance de la personne de départ', radialFrom], ['places', '🌐 Les lieux de naissance (pays › région › commune)', radialFrom]],
        bubblematrix: [['occ', '⚪ Métier × siècle', bubblesFrom], ['place', '⚪ Lieu de naissance × siècle', bubblesFrom], ['first', '⚪ Prénom × siècle', bubblesFrom], ['name', '⚪ Nom × lieu de naissance', bubblesFrom]],
    };
    // ＋ plusieurs données : pourquoi ces types gardent une seule donnée (les autres sont déjà rangés par leur groupe)
    const MULTI_WHY = {
        chernoff: 'Chaque visage montre déjà quatre chiffres fixes (âge, enfants, kilomètres, mariage), un par trait : une donnée de plus n’aurait pas de trait où se dessiner.',
        photopalette: 'Des couleurs lues dans les photos, période par période : pas une série de chiffres à laquelle ajouter une donnée.',
        likert: 'Une échelle fixe de cinq réponses, une barre par question : pour comparer, on ajoute des questions (des lignes du tableau).',
        bubblematrix: 'Un seul nombre par case d’un tableau croisé : la comparaison se lit déjà entre les lignes et les colonnes.',
    };
    Object.entries(NEW).forEach(([k, kind]) => {
        if (MULTI_WHY[k]) Object.assign(kind, {multi: false, multiWhy: MULTI_WHY[k]});
        Object.assign(kind, {vector: true, noCrit: true, app: appOf(k, APPS[k] || []), afterDraw: (prev, api) => { if (k === 'sunflower') { try { sunAfter(prev, api); } catch (_) {} } try { layoutButton(prev, api); } catch (_) {} }});
        if (!K[k]) K[k] = kind;
    });

    /* ═════════ « Je veux représenter… » ═════════ */
    const WORDS = [
        {rx: /bibliotheque des sources|sources? en (livres|bibliotheque)|etagere/, kind: 'srcshelf', first: true, reason: 'La bibliothèque des sources.'},
        {rx: /toile de tout|toute (ma|la) base en reseau|reseau (de|des) fiches|tout est relie/, kind: 'webofall', first: true, reason: 'La toile de tout : toutes les fiches et leurs liens.'},
        {rx: /rue des ancetres|ancetres? en immeubles?/, kind: 'ancstreet', first: true, reason: 'La rue des ancêtres.'},
        {rx: /tournesol|spirale d.or|angle d.or/, kind: 'sunflower', first: true, reason: 'Le tournesol des ancêtres.'},
        {rx: /chernoff|visages? de donnees|visages? dessines?/, kind: 'chernoff', first: true, reason: 'Des visages de données (dessinés).'},
        {rx: /banquet des ancetres|ancetres? a table|banquet/, kind: 'banquet', first: true, reason: 'Le banquet des ancêtres disparus.'},
        {rx: /couleurs? des photos|palette des photos|sepia/, kind: 'photopalette', first: true, reason: 'La palette des photos par décennie.'},
        {rx: /likert|echelle d.accord|du pas du tout au tout a fait|barres? divergentes? empilees?/, kind: 'likert', first: true, reason: 'Des barres divergentes empilées (échelle d’accord).'},
        {rx: /arbre radial|dendrogramme circulaire|hierarchie en cercle|organigramme en cercle/, kind: 'radialtree', first: true, reason: 'Un arbre radial.'},
        {rx: /matrice de bulles|tableau a pastilles|tableau croise.{0,20}(ronds?|bulles?)/, kind: 'bubblematrix', first: true, reason: 'Une matrice de bulles.'},
    ];
    ext.diagramAssistantWords = [...WORDS.filter(w => w.first), ...(ext.diagramAssistantWords || []), ...WORDS.filter(w => !w.first)];
    ext.diagramLot18c = {KINDS: Object.keys(NEW), forceLayout, branchOf, isAnc, kindLabel, GOLD};
})();
