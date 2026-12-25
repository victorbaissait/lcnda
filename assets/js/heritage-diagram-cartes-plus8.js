/* LCNDA — 🗺️ Cartes en plus (vague 8), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes :
 *  🎯 precisionmap — Précision des lieux : chaque lieu de la famille marqué selon ce qu'on en sait (coordonnées exactes, commune,
 *                    seulement le département, la région ou le pays, pas de lieu), les comptes dans la légende et la liste
 *                    « à préciser » (les lieux flous les plus utilisés d'abord ; un clic ouvre le lieu) ;
 *  🔤 variantsmap  — Variantes d'un nom sur la carte : où chaque forme d'un nom apparaît (groupe de noms de l'app, même nom,
 *                    variantes notées, et en option les noms qui se prononcent pareil), une couleur par forme, un camembert là où
 *                    plusieurs se croisent, siècle par siècle (curseur ▶) ;
 *  🏛 archivesmap  — Archives disponibles : pour chaque commune (ou département), les registres en ligne d'après le pack « Registres
 *                    en ligne » de l'app (en ligne, en partie, pas en ligne), sinon « inconnu » — rien n'est deviné ; la liste à côté
 *                    donne les liens ↗ vers les Archives départementales, municipales et FranceArchives (ouverts dans le navigateur) ;
 *  🖼 mediamap     — Documents et photos sur la carte : chaque média à son lieu (le sien, sinon celui de l'événement, de la personne,
 *                    de la famille ou du recensement reliés), en petites vignettes (mises dans le dessin : l'export les garde),
 *                    regroupées quand elles se chevauchent (« +5 ») ; un clic ouvre la visionneuse ;
 *  🧊 map3d        — Carte en 3D : les départements (régions, pays) en blocs dont la hauteur suit le nombre, vus de biais, dessinés
 *                    du fond vers l'avant avec des côtés ombrés ; angle et hauteur réglables, échelle des hauteurs ;
 *  ✨ flowanim     — Flux animés : les migrations (naissance → décès ou dernier domicile, comme ➰), des petites billes qui filent
 *                    le long des traits, plus nombreuses et plus rapides quand il y a plus de monde ; ⏯ dans l'aperçu ; l'export fixe
 *                    montre les traits et les flèches ; « 🎞 GIF » et « 🎬 Vidéo » fabriqués sur l'ordinateur (encodeur de 🎞 animmap).
 * Fonds, projections (spec.o.proj), cadrages : ceux des cartes de Graphiques (ext.diagramCartes, drawBase : le 🗺 fond de
 * ⚙️ Personnaliser s'applique). Outils communs : ceux de la vague 2 (ext.diagramCartesPlus2.H). Données de l'app :
 * api.php?action=cartes_plus8 (lib/cartes_plus8.php) — jamais un vivant ni une fiche confidentielle (filtrés côté serveur).
 * Aucun appel en ligne. Test : tests/test-diagramme-cartes-plus8.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2; if (!P2) return;
    const {T, esc, num, clamp, r1, r2, fmt, fold, rows, str, C, pl, yearOf, tip, opt, optN, siecle, bases, frame, missing, emptyMsg, title, atOf, timeOf, slice, keepDetail,
        placesOf, keepUnplaced, pane: pane0, bindGo, sel, val, startId, afterDraw, mapOpts, COMMON, REC, PLACE_LABELS, i18n, A, DR, GC, color} = P2.H;
    const pane = (...a) => { presets(); return pane0(...a); }; // le menu « Graphique » (heritage-diagram-graphique.js) connaît nos points de départ
    const get8 = q => A().api('cartes_plus8', q);
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const SRC = () => i18n('Source : ta généalogie (LCNDA), sans les vivants ni les fiches confidentielles.');
    const DEMO = () => i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND).');
    const P8 = {}; // les calculs, pour les essais
    let seq = 0;
    const safeUrl = u => (/^https?:\/\/[^\s"'<>]+$/i.test(String(u ?? '').trim()) ? String(u).trim() : '');
    const safeImg = u => (/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(String(u ?? '')) && String(u).length <= 16000 ? String(u) : '');
    const hex = c => { const m = String(c).match(/^#([0-9a-f]{6})$/i); return m ? [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)) : [136, 136, 136]; };
    const shade = (c, k) => '#' + hex(c).map(v => Math.round(clamp(v * k, 0, 255)).toString(16).padStart(2, '0')).join('');
    const PAL = ['#1f6fd1', '#e8890c', '#2f9e44', '#c92a2a', '#7b4fb0', '#0e7f99', '#c2255c', '#8a6a2f', '#5c940d', '#495057', '#d9480f', '#3b5bdb'];
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const popQ = box => ({pop: val(box, 'pop'), root: startId()});
    const tight = pts => { let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity; pts.forEach(p => { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); });
        if (!Number.isFinite(w)) return null; const dx = Math.max(.12, (e - w) * .2), dy = Math.max(.08, (n - s) * .2);
        return [clamp(w - dx, -180, 180), clamp(s - dy, -85, 85), clamp(e + dx, -180, 180), clamp(n + dy, -85, 85)]; };
    const EXTRA = ['fr-departements', 'fr-regions', 'monde-110m'];
    /** avant le dessin : les fonds (et ceux du cadrage serré) ; keys : les colonnes qui portent un lieu */
    const resolveWith = keys => async spec => {
        const s = await GC.resolve(spec), o = s.o || {}, pre = GC.viewOf(o), b0 = GC.baseIdOf(o, pre);
        await Promise.all([b0, GC.ctxIdOf(o, b0, pre), ...EXTRA].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        const list = [GC.loaded(b0), GC.loaded('monde-110m')].filter(Boolean), pts = [];
        rows(s).forEach(r => keys.forEach(k => { const p = GC.placeOf(s, str(r[k], 120), list); if (p) pts.push([p[0], p[1]]); }));
        if (spec.kind === 'precisionmap') rows(s).forEach(r => { const p = P8.precisionPos(r, GC.placeOf.bind(null, s), list); if (p) pts.push([p[0], p[1]]); });
        if (pts.length && !o.frame && o.fit !== false) { const v = tight(pts); for (const oo of [o, {...o, map: 'fr', level: 'dep'}]) { const b = GC.baseIdOf(oo, v); await Promise.all([b, GC.ctxIdOf(oo, b, v)].filter(Boolean).map(id => GC.load(id).catch(() => {}))); } }
        return s;
    };
    /** une ligne → sa position (mémoire) et les lieux sans position */
    function placer(spec, list) {
        const memo = new Map(), unknown = new Set();
        const at = label => { const l = str(label, 120); if (!l) return null; if (!memo.has(l)) memo.set(l, GC.placeOf(spec, l, list)); const p = memo.get(l); if (!p && unknown.size < 30) unknown.add(l.slice(0, 40)); return p ? [p[0], p[1], nameOf(p[2] || l)] : null; };
        return {at, unknown};
    }
    const nameOf = l => str(l, 120).replace(/\(?\s*-?\d{1,2}(?:[.,]\d+)?\s*[,;\s]\s*-?\d{1,3}(?:[.,]\d+)?\s*\)?\s*$/, '').trim() || str(l, 120);
    /** les lignes sous la carte, coupées aux espaces (téléphone compris) ; une ligne {i} devient un bouton (data-cq-i) */
    const wrap = (s, max) => { const out = []; let cur = ''; String(s).split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) out.push(cur); return out; };
    function foot(lines, y, fs, W = 900) {
        let svg = '', h = 0;
        lines.filter(l => l && l[0]).forEach(([s, o2 = {}]) => {
            const size = fs * (o2.size || .8); let part = '';
            wrap(s, Math.max(24, Math.floor(W / (size * .56)))).forEach(txt => { part += T(0, y + h + fs * .9, txt, {size, fill: o2.fill || '#444', weight: o2.weight || 400}); h += Math.max(size * 1.3, fs * (o2.gap || 1.25) * size / (fs * .8)); });
            svg += o2.i !== undefined ? `<g data-cq-i="${o2.i}" role="button" tabindex="0" style="cursor:pointer">${part}</g>` : part;
        });
        return {svg, h: h ? h + fs * .4 : 0};
    }
    const labelOf = (x, y, s, fs, extra = {}) => T(x, y, s, {size: clamp(fs * .72, 7, 15), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)', ...extra});
    const SP = {Tulle: [45.2694, 1.768], Naves: [45.3118, 1.7521], Seilhac: [45.3667, 1.7167], Brive: [45.159, 1.533], Ussel: [45.548, 2.31], Meymac: [45.5361, 2.1464], Egletons: [45.4064, 2.0464],
        Uzerche: [45.4247, 1.5636], Limoges: [45.8336, 1.2611], 'Clermont-Ferrand': [45.7772, 3.087], Aurillac: [44.9264, 2.4397], Paris: [48.8566, 2.3522], Bordeaux: [44.8378, -0.5792], Lyon: [45.764, 4.8357],
        Argentat: [45.0936, 1.9375], Treignac: [45.5367, 1.7953], Gimel: [45.297, 1.844], Chamboulive: [45.4328, 1.7058], Lamballe: [48.4686, -2.5172], Digne: [44.0925, 6.2356], Tarbes: [43.2328, .0781]};
    const sp = n => `${n} ${SP[n][0]}, ${SP[n][1]}`;
    const NAMES = ['MAZAUD', 'LACOMBE', 'DURAND'], FIRST = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'Louis', 'Rose'];
    const who = i => `${FIRST[i % FIRST.length]} ${NAMES[i % 3]}`;
    const add = (k, kind) => P2.add(k, kind);
    /** ouvrir un lieu de la base (sa monographie, comme une tuile « Raccourcis ») */
    function openPlace(id, name) {
        const S = ext.shortcuts; id = Number(id) || 0; if (!id) return;
        document.querySelectorAll('dialog[open]').forEach(d => { if (d.querySelector('[data-dg-preview]')) d.close(); });
        if (S?.openTarget && (!S.canOpen || S.canOpen('place'))) { S.openTarget(`place:${id}`, {title: name || ''}); return; }
        if (ext.openPlace) { ext.openPlace(id); return; }
        A()?.toast?.(i18n('Ouvre « {n} » depuis Listes → Lieux.', {n: name || ''}));
    }

    /* ═════════ 🎯 Précision des lieux ═════════ */
    const LV = [['exact', 'Coordonnées exactes', '#1a7f37', 'circle'], ['commune', 'La commune', '#5aa02c', 'ring'], ['dep', 'Seulement le département', '#e6a700', 'square'],
        ['region', 'Seulement la région', '#e8590c', 'diamond'], ['country', 'Seulement le pays', '#c92a2a', 'triangle'], ['none', 'Pas de lieu', '#7a7f88', 'none']];
    const LVC = Object.fromEntries(LV.map(x => [x[0], x])), LV_KEYS = LV.map(x => x[0]);
    const lvOf = v => (LVC[v] ? v : 'none');
    /** la position d'un lieu selon sa précision : le point (exact, commune), sinon le centre du département, de la région, du pays */
    P8.precisionPos = (r, at, list) => {
        const lv = lvOf(r.level), z = (id, ...names) => { const b = GC.loaded(id); if (!b) return null; for (const n of names) { const s = str(n, 80); if (!s) continue; const q = GC.matchZone(b, s); if (q) return q; } return null; };
        if (lv === 'exact' || lv === 'commune') { const p = at(str(r.label, 120), list); return p ? [p[0], p[1], nameOf(p[2] || r.label)] : null; }
        const q = lv === 'dep' ? z('fr-departements', r.dep, r.county, r.label) : lv === 'region' ? z('fr-regions', r.state, r.label) : lv === 'country' ? z('monde-110m', r.country, r.label) : null;
        return q ? [q.label[0], q.label[1], q.name] : null;
    };
    /** les comptes par précision : {places: {niveau: n}, events: {niveau: n}} ; et la liste « à préciser » (les plus utilisés d'abord) */
    P8.precisionStats = spec => {
        const places = Object.fromEntries(LV_KEYS.map(k => [k, 0])), events = {...places};
        rows(spec).forEach(r => { const lv = lvOf(r.level); places[lv]++; events[lv] += Math.max(1, num(r.n) || 1); });
        events.none += Math.max(0, num(spec.o?.noPlace) || 0);
        const todo = rows(spec).map((r, i) => ({r, i, lv: lvOf(r.level), n: Math.max(1, num(r.n) || 1)})).filter(x => x.lv !== 'exact').sort((a, b) => b.n - a.n || LV_KEYS.indexOf(b.lv) - LV_KEYS.indexOf(a.lv) || String(a.r.label).localeCompare(String(b.r.label)));
        return {places, events, todo};
    };
    const shapeSvg = (kind, x, y, s, fill, extra = '') => {
        if (kind === 'ring') return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(s)}" fill="#fff" stroke="${fill}" stroke-width="${r2(Math.max(2, s * .45))}"${extra}/>`;
        if (kind === 'square') return `<rect x="${r1(x - s)}" y="${r1(y - s)}" width="${r1(2 * s)}" height="${r1(2 * s)}" fill="${fill}" stroke="#fff" stroke-width="1"${extra}/>`;
        if (kind === 'diamond') return `<path d="M${r1(x)},${r1(y - s * 1.3)}L${r1(x + s * 1.3)},${r1(y)}L${r1(x)},${r1(y + s * 1.3)}L${r1(x - s * 1.3)},${r1(y)}Z" fill="${fill}" stroke="#fff" stroke-width="1"${extra}/>`;
        if (kind === 'triangle') return `<path d="M${r1(x)},${r1(y - s * 1.3)}L${r1(x + s * 1.2)},${r1(y + s)}L${r1(x - s * 1.2)},${r1(y + s)}Z" fill="${fill}" stroke="#fff" stroke-width="1"${extra}/>`;
        return `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(s)}" fill="${fill}" stroke="#fff" stroke-width="1"${extra}/>`;
    };
    const lvWord = lv => i18n({exact: 'coordonnées exactes', commune: 'la commune seulement', dep: 'seulement le département', region: 'seulement la région', country: 'seulement le pays', none: 'pas de lieu'}[lv]);
    function precisionmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = placer(spec, B0.list), S = P8.precisionStats(spec), only = opt(o, 'show', '');
        const pts = rows(spec).map((r, i) => ({r, i, lv: lvOf(r.level), n: Math.max(1, num(r.n) || 1), p: lvOf(r.level) === 'none' ? null : P8.precisionPos(r, L.at, B0.list)})).filter(x => x.p);
        const F = frame(spec, W, fs, pts.map(x => [x.p[0], x.p[1]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...pts.map(x => x.n)), rMax = clamp(w / 40, 5, 18) * clamp(num(o.dotSize) || 1, .3, 3), uid = 'p8p' + (++seq);
        // les symboles cliquables : au-dessus de la carte, hors de son groupe (le glisser de la carte capte le pointeur)
        let svg = `<g data-c2-total="${rows(spec).length}"></g>` + F.open, over = `<g class="p8-prec" data-cq-d="${uid}" clip-path="url(#${F.uid}c)">`;
        [...pts].sort((a, b) => b.n - a.n).forEach(x => {
            const [cx, cy] = pr.p(x.p[0], x.p[1]); if (!Number.isFinite(cx)) return;
            const faded = only === 'fuzzy' && x.lv === 'exact', rr = Math.max(3, rMax * Math.sqrt(x.n / maxN)), lab = `${x.p[2]} : ${lvWord(x.lv)} · ${pl(x.n, 'événement')}`;
            over += `<g class="p8-pl" data-p8-level="${x.lv}" data-n="${x.n}"${x.r.id ? ` data-cq-i="${x.i}" role="button" tabindex="0" style="cursor:pointer"` : ''}${faded ? ' opacity=".25"' : ''}>${tip(lab)}${shapeSvg(LVC[x.lv][3], cx, cy, rr, LVC[x.lv][2])}</g>`;
        });
        over += '</g>';
        if (o.placeLabels !== 'none') [...pts].sort((a, b) => b.n - a.n).slice(0, o.placeLabels === 'all' ? 80 : 8).forEach(x => { const [cx, cy] = pr.p(x.p[0], x.p[1]); if (Number.isFinite(cx)) svg += labelOf(cx + 8, cy - 6, x.p[2], fs); });
        svg += F.close + over;
        let H = h; const lines = [], maxList = o.list === 'none' ? 0 : optN(o, 'list', 8, 1, 40);
        if (rows(spec).length) {
            const tot = Object.values(S.places).reduce((a, b) => a + b, 0);
            lines.push([i18n('{p} % des lieux ont leurs coordonnées exactes.', {p: String(tot ? Math.round(S.places.exact / tot * 100) : 0)}), {size: .78}]);
            if (maxList && S.todo.length) {
                lines.push([i18n('À préciser (les plus utilisés d’abord) :'), {weight: 700, size: .82, fill: '#a12a1a'}]);
                S.todo.slice(0, maxList).forEach(x => lines.push([`› ${nameOf(x.r.label) || '—'} — ${lvWord(x.lv)} · ${pl(x.n, 'événement')}${x.r.id ? ' ↗' : ''}`, {size: .74, fill: '#1f4e79', i: x.r.id ? x.i : undefined}]));
                if (S.todo.length > maxList) lines.push([i18n('… et {n} autres.', {n: String(S.todo.length - maxList)}), {size: .7, fill: '#666'}]);
            } else if (!S.todo.length) lines.push([i18n('Tous les lieux ont leurs coordonnées exactes.'), {size: .78, fill: '#1a7f37'}]);
        }
        const f = foot(lines, H, fs, w); svg += `<g data-cq-d="${uid}">${f.svg}</g>`; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les lieux de ta généalogie (« Depuis l’app »).');
        keepDetail(uid, i => { const r = rows(spec)[i]; if (r?.id) openPlace(r.id, nameOf(r.label)); });
        const legend = LV.filter(l => l[0] !== 'none' || S.events.none).map(l => ({label: l[0] === 'none' ? `${i18n(l[1])} · ${pl(S.events.none, 'événement')}` : `${i18n(l[1])} · ${pl(S.places[l[0]], 'lieu', 'lieux')}`, color: l[2]}));
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Précision des lieux : {a} exacts sur {b}.', {a: String(S.places.exact), b: pl(rows(spec).length, 'lieu', 'lieux')})};
    }
    const precApp = {
        html: () => pane('🎯 Les lieux de ta généalogie', 'Chaque lieu où il s’est passé quelque chose, et ce qu’on en sait : des coordonnées exactes, la commune, ou seulement le département, la région, le pays. Jamais un vivant ni une fiche confidentielle.', sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get8({what: 'precision', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).map(([id, level, n, people, name, county, state, country, dep, insee]) => ({label: names.get(id) || name || county || state || country || '—', level, n: String(n), people: String(people), county, state, country, dep, insee, id}));
            s.o = {...(s.o || {}), noPlace: r.no_place || 0, title: i18n('Où mes lieux sont flous'), source: SRC()};
            if (!s.rows.length) throw new Error(i18n('Aucun lieu dans ta généalogie pour ce choix.'));
            io.apply(s); return pl(s.rows.length, 'lieu', 'lieux');
        }),
    };
    const precSample = () => [[sp('Tulle'), 'exact', 22], [sp('Naves'), 'exact', 14], [sp('Brive'), 'exact', 9], [sp('Seilhac'), 'exact', 6], [sp('Gimel'), 'commune', 5], [sp('Treignac'), 'commune', 3],
        ['Corrèze', 'dep', 11, {dep: '19', county: 'Corrèze'}], ['Cantal', 'dep', 4, {dep: '15', county: 'Cantal'}], ['Haute-Vienne', 'dep', 2, {dep: '87', county: 'Haute-Vienne'}],
        ['Nouvelle-Aquitaine', 'region', 3, {state: 'Nouvelle-Aquitaine'}], ['Auvergne-Rhône-Alpes', 'region', 1, {state: 'Auvergne-Rhône-Alpes'}], ['France', 'country', 2, {country: 'France'}]]
        .map(([label, level, n, x = {}]) => ({label, level, n: String(n), ...x}));
    add('precisionmap', {icon: '🎯', label: 'Précision des lieux (où tes lieux sont flous)', render: GC.remember(precisionmap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les lieux (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('level', SENS('Précision', 'precision'), 'select', {choices: LV.map(l => [l[0], l[1]])}), C('n', 'Nombre d’événements', 'number'),
            C('dep', 'N° du département', 'text', {ph: '19'}), C('county', 'Département'), C('state', 'Région'), C('country', 'Pays')]}],
        options: [REC, C('show', 'Lieux montrés', 'select', {choices: [['', 'Tous'], ['fuzzy', 'Les lieux flous en avant (les exacts pâlis)']]}),
            C('list', 'Liste « à préciser »', 'select', {choices: [['', 'Les 8 premiers'], ['15', 'Les 15 premiers'], ['30', 'Les 30 premiers'], ['none', 'Pas de liste']]}),
            C('noPlace', 'Événements sans lieu (comptés dans la légende)', 'number', {min: 0}), C('dotSize', 'Taille des symboles', 'range', {min: .3, max: 3, step: .1, def: 1}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Où mes lieux sont flous'), map: 'fr', noPlace: 7, source: DEMO()}, rows: precSample()}),
        fromApp: precApp, describe: spec => i18n('Précision des lieux : {n}.', {n: pl(rows(spec).length, 'lieu', 'lieux')})});

    /* ═════════ 🔤 Variantes d'un nom sur la carte ═════════ */
    /** une couleur par forme : la plus fréquente d'abord (à égalité, par ordre alphabétique) */
    P8.variantColors = list => {
        const m = new Map(); list.forEach(r => { const f = str(r.form, 80); if (!f) return; const k = fold(f), e = m.get(k) || {form: f, n: 0}; e.n++; m.set(k, e); });
        const order = [...m.values()].sort((a, b) => b.n - a.n || a.form.localeCompare(b.form, 'fr'));
        return {order, colorOf: f => { const i = order.findIndex(x => fold(x.form) === fold(f)); return i < 0 ? '#8c8c8c' : i < PAL.length ? PAL[i] : '#8c8c8c'; }};
    };
    const vStep = () => 100;
    function variantsmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = placer(spec, B0.list), at = atOf(o, 100);
        const all = rows(spec).map(r => ({r, p: L.at(r.label), y: yearOf(r.date), form: str(r.form, 80)})).filter(x => x.p && x.form);
        const shown = at === null ? all : all.filter(x => x.y !== null && x.y >= at && x.y < at + 100);
        const V = P8.variantColors(all.map(x => x.r));
        const F = frame(spec, W, fs, all.map(x => [x.p[0], x.p[1]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, g = new Map();
        shown.forEach(x => { const k = `${r2(x.p[0])}|${r2(x.p[1])}`; let e = g.get(k); if (!e) g.set(k, e = {p: x.p, n: 0, by: new Map()}); e.n++; e.by.set(x.form, (e.by.get(x.form) || 0) + 1); });
        const maxN = Math.max(1, ...[...g.values()].map(e => e.n)), rMax = clamp(w / 32, 6, 24) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${shown.length}"></g>` + F.open + '<g class="p8-var">';
        [...g.values()].sort((a, b) => b.n - a.n).forEach(e => {
            const [cx, cy] = pr.p(e.p[0], e.p[1]); if (!Number.isFinite(cx)) return;
            const rr = Math.max(4, rMax * Math.sqrt(e.n / maxN)), parts = [...e.by].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr'));
            const lab = `${e.p[2]} : ${parts.map(([f, n]) => `${f} ${n}`).join(', ')}`;
            let shape = '';
            if (parts.length > 1) { let a0 = -Math.PI / 2; parts.forEach(([f, n]) => { const a1 = a0 + Math.PI * 2 * n / e.n; shape += `<path data-p8-form="${esc(f)}" d="${slice(cx, cy, rr, a0, a1)}" fill="${V.colorOf(f)}" stroke="#fff" stroke-width=".8"/>`; a0 = a1; }); }
            else shape = `<circle data-p8-form="${esc(parts[0][0])}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${V.colorOf(parts[0][0])}" fill-opacity=".9" stroke="#fff" stroke-width="1"/>`;
            svg += `<g class="p8-vpt" data-place="${esc(e.p[2])}" data-n="${e.n}" data-forms="${parts.length}">${tip(lab)}${shape}</g>`;
        });
        svg += '</g>';
        if (o.placeLabels !== 'none') [...g.values()].sort((a, b) => b.n - a.n).slice(0, o.placeLabels === 'all' ? 80 : 8).forEach(e => { const [cx, cy] = pr.p(e.p[0], e.p[1]); if (Number.isFinite(cx)) svg += labelOf(cx + 8, cy - 8, e.p[2], fs); });
        if (at !== null) svg += title(siecle(at), fs);
        svg += F.close;
        let H = h; const lines = [];
        if (all.length) { lines.push([i18n('{n} du nom {name}, {k} formes.', {n: pl(all.length, 'événement'), name: str(o.name, 80) || V.order[0]?.form || '', k: String(V.order.length)}), {size: .78}]);
            const mixed = [...g.values()].filter(e => e.by.size > 1).length; if (mixed) lines.push([i18n('Lieux où plusieurs formes se croisent : {n} (camemberts).', {n: String(mixed)}), {size: .72, fill: '#555'}]); }
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Choisis un nom et prends ses formes dans ta généalogie (« Depuis l’app »).');
        else if (!shown.length) svg += emptyMsg(w, h, fs, at !== null ? i18n('Aucune forme du nom au {when}.', {when: siecle(at)}) : 'Aucune forme du nom avec un lieu.');
        const legend = V.order.slice(0, PAL.length).map(x => ({label: `${x.form} · ${shown.filter(s => fold(s.form) === fold(x.form)).length}`, color: V.colorOf(x.form)})).concat(V.order.length > PAL.length ? [{label: i18n('Autres formes'), color: '#8c8c8c'}] : []);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Variantes du nom : {k} formes, {n}.', {k: String(V.order.length), n: pl(shown.length, 'événement')})};
    }
    const varApp = {
        html: () => pane('🔤 Les formes d’un nom dans ta généalogie', 'Le groupe de noms (ou le nom écrit pareil) et ses variantes notées ; chaque événement placé sous la forme du nom de l’époque. Jamais un vivant ni une fiche confidentielle.',
            `<label>${esc(i18n('Le nom'))}<select data-cq="name"><option value="">${esc(i18n('Chargement…'))}</option></select></label><label>${esc(i18n('Ou écris un nom'))}<input data-cq="typed" maxlength="80" placeholder="Lacombe"></label>`
            + sel('phon', 'Les noms qui se prononcent pareil', [['', 'Non, seulement le groupe et les variantes notées'], ['1', 'Oui, les ajouter (Lacombe, Lacoumbe, Lacome…)']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => {
            const ns = box.querySelector('[data-cq="name"]');
            get8({what: 'names'}).then(r => { if (!ns?.isConnected) return; const keep = ns.value;
                ns.innerHTML = (r.groups || []).map(g => `<option value="g${Number(g.id)}">${esc(g.name)} (${Number(g.n)})</option>`).join('')
                    + ((r.names || []).length ? `<optgroup label="${esc(i18n('Noms les plus portés'))}">${r.names.map(x => `<option value="n${esc(x.name)}">${esc(x.name)} (${Number(x.n)})</option>`).join('')}</optgroup>` : '');
                if (!ns.options.length) ns.innerHTML = `<option value="">—</option>`; if (keep) ns.value = keep; }).catch(() => { if (ns) ns.innerHTML = '<option value="">—</option>'; });
            bindGo(box, async () => {
                const typed = str(box.querySelector('[data-cq="typed"]')?.value, 80), v = ns?.value || '', q = {what: 'variants', phon: val(box, 'phon'), ...popQ(box)};
                if (typed) q.name = typed; else if (v.startsWith('g')) q.group = v.slice(1); else if (v.startsWith('n')) q.name = v.slice(1); else throw new Error(i18n('Choisis un groupe de noms ou écris un nom.'));
                const r = await get8(q); if (r.error) throw new Error(r.error);
                const s = io.spec(), names = placesOf(s, r.places || {});
                s.rows = (r.rows || []).filter(e => names.has(e[1])).map(([pid, plc, y, form]) => ({label: names.get(plc), date: y === null ? '' : String(y), form, name: r.people?.[pid] || ''}));
                keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), name: r.name || '', title: i18n('Les formes du nom {name} sur la carte', {name: r.name || ''}), source: SRC(), time: {...(s.o?.time || {}), show: true, step: 100}};
                if (!s.rows.length) throw new Error(i18n('Aucune forme de ce nom avec un lieu.'));
                io.apply(s); return `${pl(s.rows.length, 'événement')} · ${pl(r.persons || 0, 'personne')}`;
            });
        },
    };
    const varSample = () => { const out = []; let k = 0; const add2 = (p, form, ys) => ys.forEach(y => out.push({label: sp(p), date: String(y), form, name: `${FIRST[k++ % FIRST.length]} LACOMBE`}));
        add2('Naves', 'La Combe', [1648, 1662, 1690]); add2('Naves', 'Lacombe', [1702, 1731, 1755, 1790]); add2('Tulle', 'Lacombe', [1712, 1760, 1805, 1840, 1866]); add2('Tulle', 'Lacoumbe', [1722, 1748]);
        add2('Seilhac', 'Lacoumbe', [1702, 1730, 1758]); add2('Gimel', 'Lacome', [1789, 1812, 1851]); add2('Brive', 'Lacombe', [1838, 1880, 1902]); add2('Brive', 'Lacombes', [1810, 1829]); add2('Uzerche', 'Delacombe', [1688, 1744]);
        add2('Limoges', 'Lacombe', [1884, 1921]); add2('Meymac', 'Lacome', [1795, 1830]); return out; };
    add('variantsmap', {icon: '🔤', label: 'Variantes d’un nom sur la carte (une couleur par forme)', render: GC.remember(variantsmap), legend: 'bottom', resolve: resolveWith(['label']), time: timeOf(100, {stepOf: vStep}),
        grids: [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('form', 'Forme du nom'), C('date', 'Date ou année', 'text', {ph: '1750'}), C('name', 'Personne')]}],
        options: [REC, C('at', 'Siècle montré (une année ; vide = tous)', 'text', {ph: '1700'}), C('name', 'Le nom (pour le titre)', 'text', {ph: 'LACOMBE'}),
            C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les formes du nom {name} sur la carte', {name: 'LACOMBE'}), name: 'LACOMBE', map: 'fr', time: {show: true, step: 100}, source: DEMO()}, rows: varSample()}),
        fromApp: varApp, describe: spec => i18n('Variantes d’un nom : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ 🏛 Archives disponibles ═════════ */
    const ST = [['online', 'En ligne', '#1a7f37'], ['partial', 'En partie', '#e6a700'], ['offline', 'Pas en ligne', '#c92a2a'], ['unknown', 'Inconnu', '#9e9e9e']];
    const STC = Object.fromEntries(ST.map(x => [x[0], x]));
    const stOf = v => (STC[v] ? v : 'unknown');
    /** l'état d'un département d'après ses communes : tout en ligne, une partie, rien, ou inconnu (rien de sûr) */
    P8.depStatus = list => { const k = list.map(stOf), known = k.filter(x => x !== 'unknown'); if (!known.length) return 'unknown';
        if (known.every(x => x === 'online') && known.length === k.length) return 'online'; if (known.some(x => x === 'online' || x === 'partial')) return 'partial'; return known.length === k.length ? 'offline' : 'unknown'; };
    const spanTxt = s => String(s ?? '').trim();
    function archivesmap(spec, W, fs) {
        const o = spec.o || {}, byDep = o.level === 'dep', B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = placer(spec, B0.list), all = rows(spec).map((r, i) => ({r, i, p: L.at(r.label), st: stOf(r.status), n: Math.max(1, num(r.n) || 1)})).filter(x => x.p);
        const counts = Object.fromEntries(ST.map(s => [s[0], 0])); rows(spec).forEach(r => counts[stOf(r.status)]++);
        let depOf = null, deps = new Map();
        if (byDep) { const D = GC.loaded('fr-departements'); depOf = x => (D ? (GC.matchZone(D, str(x.r.dep, 3)) || GC.zoneAt(D, x.p[0], x.p[1])) : null);
            all.forEach(x => { const z = depOf(x); if (!z) return; const e = deps.get(z.id) || {z, list: []}; e.list.push(x); deps.set(z.id, e); }); }
        const depTip = e => `${e.z.name} : ${i18n(STC[P8.depStatus(e.list.map(x => x.st))][1])} · ${pl(e.list.length, 'commune')}`;
        const fillOf = byDep ? z => { const e = deps.get(z.id); return e ? {fill: STC[P8.depStatus(e.list.map(x => x.st))][2], title: depTip(e)} : {fill: color(o.zoneColor, GC.LAND), title: ''}; } : null;
        const F = frame(byDep ? {...spec, o: {...o, map: 'fr', level: 'dep'}} : spec, W, fs, all.map(x => [x.p[0], x.p[1]]), fillOf); if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...all.map(x => x.n)), rMax = clamp(w / 40, 5, 16) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${all.length}"></g>` + F.open + '<g class="p8-arch">';
        if (byDep) deps.forEach(e => { const [cx, cy] = pr.p(e.z.label[0], e.z.label[1]); if (Number.isFinite(cx)) svg += `<g class="p8-adep" data-p8-status="${P8.depStatus(e.list.map(x => x.st))}" data-dep="${esc(e.z.id)}">${tip(depTip(e))}${labelOf(cx, cy, e.z.name, fs, {anchor: 'middle'})}</g>`; });
        else [...all].sort((a, b) => b.n - a.n).forEach(x => {
            const [cx, cy] = pr.p(x.p[0], x.p[1]); if (!Number.isFinite(cx)) return;
            const rr = Math.max(3.5, rMax * Math.sqrt(x.n / maxN)), lab = `${x.p[2]} : ${i18n(STC[x.st][1])}${spanTxt(x.r.online) ? ' · ' + i18n('en ligne : {y}', {y: spanTxt(x.r.online)}) : ''}${spanTxt(x.r.missing) ? ' · ' + i18n('manque : {y}', {y: spanTxt(x.r.missing)}) : ''}`;
            svg += `<g class="p8-apt" data-p8-status="${x.st}" data-place="${esc(x.p[2])}">${tip(lab)}<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${STC[x.st][2]}" fill-opacity=".9" stroke="#fff" stroke-width="1"${x.st === 'unknown' ? ' stroke-dasharray="2 1.5"' : ''}/></g>`;
        });
        svg += '</g>';
        if (!byDep && o.placeLabels !== 'none') [...all].sort((a, b) => b.n - a.n).slice(0, o.placeLabels === 'all' ? 80 : 8).forEach(x => { const [cx, cy] = pr.p(x.p[0], x.p[1]); if (Number.isFinite(cx)) svg += labelOf(cx + 8, cy - 6, x.p[2], fs); });
        svg += F.close;
        let H = h; const lines = [], maxList = optN(o, 'list', 10, 0, 60);
        if (rows(spec).length && maxList) {
            lines.push([i18n('Commune par commune (les plus utilisées d’abord) :'), {weight: 700, size: .8}]);
            [...rows(spec)].map(r => ({r, n: num(r.n) || 0})).sort((a, b) => b.n - a.n).slice(0, maxList).forEach(({r}) => {
                const st = stOf(r.status), bits = [`${nameOf(r.label)} — ${i18n(STC[st][1])}`];
                if (spanTxt(r.online)) bits.push(i18n('en ligne : {y}', {y: spanTxt(r.online)})); if (spanTxt(r.missing)) bits.push(i18n('manque : {y}', {y: spanTxt(r.missing)}));
                const where = [str(r.ad, 120), str(r.am, 120)].filter(Boolean); if (where.length) bits.push(where.join(' · '));
                lines.push([bits.join(' · '), {size: .72, fill: STC[st][2] === '#9e9e9e' ? '#555' : STC[st][2]}]);
            });
        }
        if (rows(spec).length) lines.push([o.pack === false ? i18n('Les registres en ligne ne sont connus qu’avec le pack « Registres en ligne » (Réglages → 🗂 Données) : sans lui, tout reste « inconnu ».')
            : i18n('« Inconnu » : l’app n’a pas la liste des registres de cette commune ; rien n’est deviné. Les liens ↗ sont dans la liste sous l’aperçu.'), {size: .68, fill: '#666'}]);
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les communes de ta généalogie (« Depuis l’app »).');
        const legend = ST.map(s => ({label: `${i18n(s[1])} · ${pl(counts[s[0]], 'commune')}`, color: s[2]}));
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Archives disponibles : {a} en ligne, {b} en partie, {c} inconnues.', {a: String(counts.online), b: String(counts.partial), c: String(counts.unknown)})};
    }
    /** sous l'aperçu : la liste des communes avec les liens ↗ (ouverts dans le navigateur, jamais lus par l'app) */
    function archAfterDraw(prev, api) {
        afterDraw(prev, api);
        const host = prev.parentElement; if (!host) return;
        let box = host.querySelector(':scope > .p8-arch-list');
        if (!box) { box = document.createElement('div'); box.className = 'p8-arch-list'; box.style.cssText = 'max-width:100%;overflow-wrap:anywhere;margin:6px 0;font-size:.9em'; prev.after(box);
            new MutationObserver(() => { box.hidden = !prev.querySelector('.p8-arch'); }).observe(prev, {childList: true}); } // une autre sorte dans l'aperçu : la liste se cache
        box.hidden = false;
        const spec = api?.spec?.() || {}, list = [...rows(spec)].map(r => ({r, n: num(r.n) || 0})).sort((a, b) => b.n - a.n).slice(0, 40);
        const a = (url, label) => { const u = safeUrl(url); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>` : esc(label); };
        box.innerHTML = list.length ? `<details${list.length <= 12 ? ' open' : ''}><summary>${esc(i18n('🏛 Où chercher, commune par commune ({n})', {n: String(list.length)}))}</summary><ul style="padding-left:1.2em;margin:.3em 0">${list.map(({r}) => {
            const st = stOf(r.status), parts = [`<b>${esc(nameOf(r.label))}</b> — <span style="color:${STC[st][2] === '#9e9e9e' ? 'inherit' : STC[st][2]}">${esc(i18n(STC[st][1]))}</span>`];
            if (spanTxt(r.online)) parts.push(esc(i18n('en ligne : {y}', {y: spanTxt(r.online)}))); if (spanTxt(r.missing)) parts.push(esc(i18n('manque : {y}', {y: spanTxt(r.missing)})));
            if (str(r.ad)) parts.push(a(r.adUrl, str(r.ad, 120))); if (str(r.am)) parts.push(a(r.amUrl, str(r.am, 120))); if (safeUrl(r.faUrl)) parts.push(a(r.faUrl, 'FranceArchives'));
            return `<li>${parts.join(' · ')}</li>`; }).join('')}</ul><p class="muted">${esc(i18n('Les liens s’ouvrent dans ton navigateur ; l’app ne va rien chercher en ligne.'))}</p></details>` : '';
    }
    const spans = list => (Array.isArray(list) ? list : []).map(s => (s[0] === s[1] ? String(s[0]) : `${s[0]}–${s[1]}`)).join(', ');
    const archApp = {
        html: () => pane('🏛 Les communes de ta généalogie et leurs archives', 'Pour chaque commune : ses registres en ligne si l’app les connaît (pack « Registres en ligne »), sinon « inconnu » ; et où chercher : Archives départementales, municipales, FranceArchives.',
            sel('level', 'Montrer', [['', 'Commune par commune'], ['dep', 'Par département']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get8({what: 'archives', ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).map(x => ({label: names.get(x.id) || x.name, status: x.status, n: String(x.n), dep: x.dep, insee: x.insee, online: spans(x.online), missing: spans(x.missing),
                ad: x.ad?.name || '', adUrl: safeUrl(x.ad?.url), am: x.am?.name || '', amUrl: safeUrl(x.am?.url), faUrl: safeUrl(x.fa), id: x.id}));
            s.o = {...(s.o || {}), level: val(box, 'level'), pack: !!r.pack?.registres, title: i18n('Où sont les archives de la famille'), source: SRC() + ' ' + (r.pack?.registres ? i18n('Registres : pack « Registres en ligne » (Licence Ouverte 2.0).') : '')};
            if (!s.rows.length) throw new Error(i18n('Aucune commune dans ta généalogie pour ce choix.'));
            io.apply(s); return i18n('{a} · {b} en ligne, {c} inconnues', {a: pl(s.rows.length, 'commune'), b: String(r.counts?.online || 0), c: String(r.counts?.unknown || 0)});
        }),
    };
    const archSample = () => [['Tulle', 'online', 22, '1793–1912', ''], ['Naves', 'partial', 14, '1793–1872', '1873–1902'], ['Seilhac', 'offline', 6, '', '1793–1902'], ['Brive', 'unknown', 9, '', ''],
        ['Gimel', 'unknown', 4, '', ''], ['Uzerche', 'partial', 3, '1668–1792', '1793–1802'], ['Ussel', 'online', 5, '1620–1902', ''], ['Limoges', 'unknown', 2, '', '']]
        .map(([p, status, n, online, miss]) => ({label: sp(p), status, n: String(n), online, missing: miss, dep: p === 'Limoges' ? '87' : '19', ad: `${i18n('Archives départementales')} – ${p === 'Limoges' ? 'Haute-Vienne' : 'Corrèze'}`, adUrl: ''}));
    add('archivesmap', {icon: '🏛', label: 'Archives disponibles (registres en ligne, commune par commune)', render: GC.remember(archivesmap), legend: 'bottom', resolve: resolveWith(['label']), afterDraw: archAfterDraw,
        grids: [{key: 'rows', label: 'Les communes (une par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('status', 'Registres', 'select', {choices: ST.map(s => [s[0], s[1]])}), C('n', 'Nombre d’événements', 'number'),
            C('online', 'Années en ligne', 'text', {ph: '1793–1902'}), C('missing', 'Années manquantes', 'text', {ph: '1903–1912'}), C('dep', 'N° du département', 'text', {ph: '19'}),
            C('ad', 'Archives départementales'), C('adUrl', 'Lien des Archives départementales (https://…)'), C('am', 'Archives municipales'), C('amUrl', 'Lien des archives municipales (https://…)'), C('faUrl', 'Lien FranceArchives (https://…)')]}],
        options: [REC, C('level', 'Montrer', 'select', {choices: [['', 'Commune par commune'], ['dep', 'Par département (France)']]}),
            C('list', 'Communes écrites sous la carte', 'select', {choices: [['', '10'], ['20', '20'], ['0', 'Aucune']]}), C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Où sont les archives de la famille'), map: 'fr', source: DEMO() + ' ' + i18n('Ces états ne disent rien des vrais registres.')}, rows: archSample()}),
        fromApp: archApp, describe: spec => i18n('Archives disponibles : {n}.', {n: pl(rows(spec).length, 'commune')})});

    /* ═════════ 🖼 Documents et photos sur la carte ═════════ */
    const MK = [['photo', 'Photos', '📷', '#1f6fd1'], ['act', 'Actes', '📜', '#8a6a2f'], ['postcard', 'Cartes postales', '✉️', '#c2255c'], ['doc', 'Documents', '📄', '#495057']];
    const MKC = Object.fromEntries(MK.map(x => [x[0], x])), mkOf = v => (MKC[v] ? v : 'photo');
    /** les groupes de médias proches à l'écran : le plus gros groupe d'abord, chaque autre point rejoint le premier groupe à moins de R */
    P8.clusters = (pts, R) => {
        const out = [];
        [...pts].sort((a, b) => b.items.length - a.items.length || a.x - b.x).forEach(p => { const c = out.find(q => Math.hypot(q.x - p.x, q.y - p.y) < R); if (c) { c.items.push(...p.items); c.places.push(p.place); } else out.push({x: p.x, y: p.y, items: [...p.items], places: [p.place]}); });
        return out;
    };
    function mediamap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = placer(spec, B0.list), kinds = opt(o, 'kinds', ''), all = rows(spec).map((r, i) => ({r, i, p: L.at(r.label), k: mkOf(r.kind)})).filter(x => x.p && (!kinds || kinds.split(',').includes(x.k)));
        const F = frame(spec, W, fs, all.map(x => [x.p[0], x.p[1]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, S = clamp(num(o.thumb) || clamp(w / 22, 22, 44), 16, 72), uid = 'p8m' + (++seq), g = new Map();
        all.forEach(x => { const k = `${r2(x.p[0])}|${r2(x.p[1])}`; let e = g.get(k); if (!e) { const [cx, cy] = pr.p(x.p[0], x.p[1]); g.set(k, e = {x: cx, y: cy, place: x.p[2], items: []}); } e.items.push(x); });
        const CL = P8.clusters([...g.values()].filter(e => Number.isFinite(e.x)), S * 1.25);
        // les vignettes cliquables : au-dessus de la carte, hors de son groupe (le glisser de la carte capte le pointeur)
        let svg = `<g data-c2-total="${all.length}"></g>` + F.open + F.close + `<g class="p8-media" data-cq-d="${uid}" clip-path="url(#${F.uid}c)">`;
        CL.forEach((c, ci) => {
            const first = c.items.find(x => safeImg(x.r.thumb)) || c.items[0], img = safeImg(first.r.thumb), x0 = c.x - S / 2, y0 = c.y - S / 2, more = c.items.length - 1;
            const lab = `${c.places.join(', ')} : ${c.items.slice(0, 6).map(x => str(x.r.title, 60) || i18n(MKC[x.k][1])).join(' · ')}${c.items.length > 6 ? ' …' : ''}`;
            svg += `<g class="p8-mc" data-cq-i="${ci}" data-p8-n="${c.items.length}" data-p8-ids="${c.items.map(x => Number(x.r.mid) || 0).filter(Boolean).slice(0, 200).join(',')}" role="button" tabindex="0" style="cursor:pointer">${tip(lab)}`
                + `<rect x="${r1(x0 - 2)}" y="${r1(y0 - 2)}" width="${r1(S + 4)}" height="${r1(S + 4)}" rx="4" fill="#fff" stroke="${MKC[first.k][3]}" stroke-width="1.6"/>`
                + (img ? `<image href="${img}" x="${r1(x0)}" y="${r1(y0)}" width="${r1(S)}" height="${r1(S)}" preserveAspectRatio="xMidYMid meet"/>` : T(c.x, c.y, MKC[first.k][2], {anchor: 'middle', size: S * .55}))
                + (more > 0 ? `<g class="p8-more"><rect x="${r1(x0 + S - 6)}" y="${r1(y0 - 8)}" width="${r1(Math.max(18, fs * .7 * (String(more).length + 1.4)))}" height="${r1(fs * 1.1)}" rx="${r1(fs * .55)}" fill="#c2255c" stroke="#fff" stroke-width="1"/>${T(x0 + S - 6 + Math.max(18, fs * .7 * (String(more).length + 1.4)) / 2, y0 - 8 + fs * .55, '+' + more, {anchor: 'middle', size: fs * .72, weight: 800, fill: '#ffffff'})}</g>` : '')
                + '</g>';
        });
        svg += '</g>';
        let H = h; const lines = [];
        if (all.length) { const by = MK.map(m => [m, all.filter(x => x.k === m[0]).length]).filter(x => x[1]);
            lines.push([i18n('{n} sur la carte : {list}.', {n: pl(all.length, 'média'), list: by.map(([m, n]) => `${m[2]} ${i18n(m[1])} ${n}`).join(', ')}), {size: .76}]);
            if (num(o.noPlace) > 0) lines.push([i18n('{n} sans lieu connu : pas sur la carte.', {n: pl(num(o.noPlace), 'média')}), {size: .7, fill: '#666'}]); }
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les photos et documents de ta généalogie (« Depuis l’app »).');
        keepDetail(uid, ci => { const c = CL[ci]; if (!c) return; const list = c.items.filter(x => str(x.r.file)).map(x => ({id: Number(x.r.mid) || 0, filename: str(x.r.file, 200), thumbnail: '', media_type: str(x.r.type, 30) || 'image', title: str(x.r.title, 120), date_text: str(x.r.date, 40)}));
            if (list.length && A()?.openLightbox) A().openLightbox(list, 0, true); else A()?.toast?.(i18n('Ce média n’a pas de fichier à montrer.')); });
        const legend = MK.filter(m => all.some(x => x.k === m[0])).map(m => ({label: `${m[2]} ${i18n(m[1])} · ${all.filter(x => x.k === m[0]).length}`, color: m[3]}));
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Documents et photos : {n} sur {k} lieux.', {n: pl(all.length, 'média'), k: String(g.size)})};
    }
    const medApp = {
        html: () => pane('🖼 Les photos et documents de ta généalogie', 'Chaque média à son lieu : le sien, sinon celui de l’événement, de la personne ou de la famille reliés. Jamais un média où figure un vivant ou une fiche confidentielle.',
            sel('kinds', 'Lesquels', [['', 'Tous'], ['photo', 'Les photos'], ['act,doc', 'Les actes et documents'], ['postcard', 'Les cartes postales']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get8({what: 'media', kinds: val(box, 'kinds'), ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).filter(e => names.has(e[1])).map(([mid, plc, from, kind, y, ttl, file, type, thumb]) => ({label: names.get(plc), kind, title: ttl, date: y === null ? '' : String(y), mid, file, type, thumb: safeImg(thumb), from}));
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), noPlace: r.no_place || 0, title: i18n('Les photos et documents de la famille'), source: SRC()};
            if (!s.rows.length) throw new Error(i18n('Aucun média avec un lieu pour ce choix.'));
            io.apply(s); return i18n('{a} · {b} laissés de côté (vivants, confidentiels)', {a: pl(s.rows.length, 'média'), b: String(r.hidden_media || 0)});
        }),
    };
    const medSample = () => [['Tulle', 'photo', 'Mariage de Jean MAZAUD', 1921], ['Tulle', 'photo', 'La maison de la rue Riche', 1935], ['Tulle', 'act', 'Acte de naissance de Marie LACOMBE', 1866], ['Tulle', 'postcard', 'Tulle, le quai', 1910],
        ['Naves', 'photo', 'Les DURAND devant la ferme', 1928], ['Naves', 'act', 'Acte de mariage', 1789], ['Seilhac', 'postcard', 'Seilhac, l’église', 1905], ['Brive', 'doc', 'Livret militaire de Pierre MAZAUD', 1914],
        ['Brive', 'photo', 'Communion d’Anne LACOMBE', 1932], ['Ussel', 'act', 'Acte de décès', 1870], ['Limoges', 'photo', 'Atelier de porcelaine', 1899], ['Gimel', 'postcard', 'Les cascades de Gimel', 1908]]
        .map(([p, kind, t, y], i) => ({label: sp(p), kind, title: t, date: String(y), mid: '', file: '', type: kind === 'photo' || kind === 'postcard' ? 'image' : 'document', thumb: '', n: String(i)}));
    add('mediamap', {icon: '🖼', label: 'Documents et photos sur la carte (vignettes à leur lieu)', render: GC.remember(mediamap), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les médias (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('kind', 'Sorte', 'select', {choices: MK.map(m => [m[0], m[1]])}), C('title', 'Titre'), C('date', 'Date ou année', 'text', {ph: '1920'})]}],
        options: [REC, C('kinds', 'Montrer', 'select', {choices: [['', 'Tous les médias'], ['photo', 'Les photos'], ['act,doc', 'Les actes et documents'], ['postcard', 'Les cartes postales']]}),
            C('thumb', 'Taille des vignettes (px ; vide = selon la largeur)', 'number', {min: 16, max: 72}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Les photos et documents de la famille'), map: 'fr', source: DEMO()}, rows: medSample()}),
        fromApp: medApp, describe: spec => i18n('Documents et photos : {n}.', {n: pl(rows(spec).length, 'média')})});

    /* ═════════ 🧊 Carte en 3D ═════════ */
    const LEVEL_BASE = {dep: 'fr-departements', reg: 'fr-regions', pays: 'monde-110m'};
    const levelOf3 = o => (LEVEL_BASE[o.level] ? o.level : 'dep');
    /** les valeurs par zone : une ligne {zone} (nom ou numéro) ou {label} (un lieu, rangé dans sa zone) et son nombre */
    P8.zoneValues = (spec, Z, at) => {
        const m = new Map(), lost = [];
        rows(spec).forEach(r => {
            const v = String(r.n ?? '').trim() === '' ? 1 : Math.max(0, num(r.n)); if (!v) return;
            let z = str(r.zone, 80) ? GC.matchZone(Z, str(r.zone, 80)) : null;
            if (!z && str(r.label)) { const p = at(r.label); if (p) { z = GC.zoneAt(Z, p[0], p[1]); if (!z) { let area = Infinity; for (const q of Z.zones) { if (p[0] < q.bbox[0] || p[0] > q.bbox[2] || p[1] < q.bbox[1] || p[1] > q.bbox[3]) continue; const a = (q.bbox[2] - q.bbox[0]) * (q.bbox[3] - q.bbox[1]); if (a < area) { area = a; z = q; } } } } }
            if (!z) { lost.push(str(r.zone || r.label, 40)); return; }
            const e = m.get(z.id) || {z, v: 0}; e.v += v; m.set(z.id, e);
        });
        return {list: [...m.values()].sort((a, b) => b.v - a.v), lost};
    };
    /** la vue de biais : (x, y) de la carte à plat → (x, y) à l'écran ; k = tassement vertical (sinus de l'angle), c = biais */
    P8.oblique = (w, h, tilt, skew, top) => { const k = Math.sin(clamp(tilt, 15, 80) * Math.PI / 180), c = skew, sx = w / (w + Math.abs(c) * h), e = c < 0 ? -c * h * sx : 0;
        return {k, c, sx, e, top, T: (x, y) => [sx * (x + c * y) + e, k * y + top], matrix: `matrix(${r2(sx * 1e3) / 1e3},0,${r2(sx * c * 1e3) / 1e3},${r2(k * 1e3) / 1e3},${r1(e)},${r1(top)})`}; };
    /** les faces d'un bloc : les côtés tournés vers nous (du fond vers l'avant) puis le dessus ; base = anneau à l'écran */
    P8.prismFaces = (base, hz) => {
        let A = 0; for (let i = 0; i < base.length; i++) { const p = base[i], q = base[(i + 1) % base.length]; A += p[0] * q[1] - q[0] * p[1]; }
        const s = A >= 0 ? 1 : -1, walls = [];
        for (let i = 0; i < base.length; i++) {
            const p = base[i], q = base[(i + 1) % base.length], dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy); if (len < .3) continue;
            const nx = s * dy / len, ny = -s * dx / len; if (ny <= 0) continue; // tourné vers le fond : caché
            walls.push({p, q, nx, ny, y: Math.max(p[1], q[1])});
        }
        walls.sort((a, b) => a.y - b.y);
        return {walls, top: base.map(([x, y]) => [x, y - hz])};
    };
    function map3d(spec, W, fs) {
        const o = spec.o || {}, level = levelOf3(o), baseId = LEVEL_BASE[level];
        const need = GC.needBases(spec, W, [baseId, 'monde-110m']); if (need) return need;
        const B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const Z = GC.loaded(baseId), L = placer(spec, B0.list), V = P8.zoneValues(spec, Z, L.at);
        const pts = V.list.flatMap(e => [[e.z.bbox[0], e.z.bbox[1]], [e.z.bbox[2], e.z.bbox[3]]].map(p => [clamp(p[0], e.z.label[0] - 6, e.z.label[0] + 6), clamp(p[1], e.z.label[1] - 5, e.z.label[1] + 5)]));
        const F = frame(spec, W, fs, pts); if (F.wait) return F.wait;
        const {pr, w, h} = F, tilt = optN(o, 'tilt', 50, 15, 80), skew = o.view === 'front' ? 0 : o.view === 'left' ? -.3 : .3;
        const maxV = Math.max(1, ...V.list.map(e => e.v)), minV = Math.min(maxV, ...V.list.map(e => e.v)), Hmax = clamp(num(o.hScale) || 1, .2, 3) * Math.sin(tilt * Math.PI / 180) * h * .3;
        const O = P8.oblique(w, h, tilt, skew, 0), ramp = GC.RAMPS[o.ramp] || GC.RAMPS.bleus, colAt = v => GC.rampAt(ramp, .3 + .7 * v / maxV);
        const prisms = [];
        V.list.slice(0, 400).forEach(e => {
            const hz = Hmax * e.v / maxV, rings = [];
            e.z.polys.forEach(poly => { const r = poly[0]; if (!r) return; const out = []; let lx = NaN, ly = NaN;
                for (let i = 0; i + 1 < r.length; i += 2) { const [x, y] = pr.p(r[i], r[i + 1]); if (!Number.isFinite(x)) continue; if (out.length && Math.abs(x - lx) < 1.6 && Math.abs(y - ly) < 1.6) continue; out.push(O.T(x, y)); lx = x; ly = y; }
                if (out.length >= 3 && out.some(p => p[0] > -w * .1 && p[0] < w * 1.1 && p[1] > -20 && p[1] < O.k * h + 20)) rings.push(out); });
            if (!rings.length) return;
            const [lx, ly] = O.T(...pr.p(e.z.label[0], e.z.label[1]));
            prisms.push({e, hz, rings, lx, ly, key: Math.max(...rings.flatMap(r => r.map(p => p[1])))});
        });
        prisms.sort((a, b) => a.key - b.key); // du fond (en haut de l'écran) vers l'avant
        // la place au-dessus de la carte : juste ce qu'il faut pour le bloc qui monte le plus haut
        const top = Math.max(fs * 1.6, ...prisms.map(P => P.hz - Math.min(...P.rings.flatMap(r => r.map(p => p[1]))) + fs * 1.6)), Ot = P8.oblique(w, h, tilt, skew, top);
        const lw = clamp(w / 900, .4, 1);
        let svg = `<g data-c2-total="${V.list.length}"></g><g class="p8-flat" transform="${Ot.matrix}">${F.open}${F.close}</g><g class="p8-3d" transform="translate(0 ${r1(top)})">`;
        const named = new Set(o.values === false ? [] : [...prisms].sort((a, b) => b.e.v - a.e.v).slice(0, o.placeLabels === 'all' ? 60 : 10));
        prisms.forEach(P => {
            const c = colAt(P.e.v), lab = `${P.e.z.name} : ${fmt(P.e.v)}`;
            let g = ''; // les côtés : ombre par paliers (pas de rayures), puis le dessus
            P.rings.forEach(base => { const Fc = P8.prismFaces(base, P.hz);
                Fc.walls.forEach(wl => { const k = .55 + Math.round(6 * Math.max(0, -wl.nx * .6 + wl.ny * .8)) * .05, f0 = shade(c, k); g += `<path d="M${r1(wl.p[0])},${r1(wl.p[1])}L${r1(wl.q[0])},${r1(wl.q[1])}L${r1(wl.q[0])},${r1(wl.q[1] - P.hz)}L${r1(wl.p[0])},${r1(wl.p[1] - P.hz)}Z" fill="${f0}" stroke="${f0}" stroke-width="${r2(lw * .6)}" stroke-linejoin="round"/>`; });
                g += `<path d="M${Fc.top.map(p => `${r1(p[0])},${r1(p[1])}`).join('L')}Z" fill="${c}" stroke="${shade(c, .5)}" stroke-width="${r2(lw)}" stroke-linejoin="round"/>`; });
            // le nom et le nombre sur le dessus (dans le bloc : un bloc plus proche le cache, comme le reste)
            if (named.has(P)) g += T(P.lx, P.ly - P.hz, `${P.e.z.name} ${fmt(P.e.v)}`, {anchor: 'middle', size: clamp(fs * .66, 7, 13), weight: 700, fill: '#1d1d1f', halo: 'rgba(255,255,255,.9)'});
            svg += `<g class="p8-prism" data-p8-prism="${esc(P.e.z.id)}" data-v="${r2(P.e.v)}" data-h="${r2(P.hz)}" data-y="${r1(P.key)}">${tip(lab)}${g}</g>`;
        });
        svg += '</g>';
        let H = top + Ot.k * h + fs * .6;
        // l'échelle des hauteurs : trois barres à la vraie hauteur
        if (V.list.length) {
            const nice = v => { const p = 10 ** Math.floor(Math.log10(Math.max(1, v))); return Math.max(1, Math.floor(v / p) * p); };
            const ticks = [...new Set([nice(maxV), nice(maxV / 2), nice(maxV / 4)])].filter(v => v > 0).sort((a, b) => b - a), bw = clamp(fs * 1.4, 10, 22);
            svg += `<g class="p8-scale">${T(0, H + fs * .8, i18n('Échelle des hauteurs :'), {size: fs * .78, weight: 700})}`;
            ticks.forEach((v, i) => { const hz = Hmax * v / maxV, x = i * (bw * 3.4) + fs * .5, yb = H + fs * 1.6 + Hmax; svg += `<rect data-p8-tick="${v}" x="${r1(x)}" y="${r1(yb - hz)}" width="${r1(bw)}" height="${r2(hz)}" fill="${colAt(v)}" stroke="${shade(colAt(v), .5)}" stroke-width=".6"/>` + T(x + bw + 3, yb - hz + fs * .4, fmt(v), {size: fs * .7}); });
            svg += '</g>'; H += fs * 2 + Hmax;
        }
        const lines = []; if (V.lost.length) lines.push([i18n('{n} sans zone : pas comptés.', {n: pl(V.lost.length, 'ligne')}), {size: .7, fill: '#666'}]);
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!V.list.length) svg += emptyMsg(w, top + Ot.k * h / 2, fs, 'Prends les événements de ta généalogie (« Depuis l’app ») ou écris des zones et des nombres.');
        const legend = V.list.length ? [...new Set([0, 1 / 3, 2 / 3, 1].map(t => Math.round((minV + (maxV - minV) * t) * 10) / 10))].map(v => ({label: fmt(v), color: colAt(v)})) : [];
        return {h: H, svg, legend, desc: i18n('Carte en 3D : {n}, le plus haut {v}.', {n: pl(V.list.length, 'zone'), v: fmt(maxV)})};
    }
    const z3App = {
        html: () => pane('🧊 Les événements de ta généalogie, zone par zone', 'Chaque zone devient un bloc d’autant plus haut qu’il s’y est passé de choses. Jamais un vivant ni une fiche confidentielle.',
            sel('level', 'Zones', [['dep', 'Départements'], ['reg', 'Régions'], ['pays', 'Pays']]) + sel('ev', 'Quels événements', [['all', 'Naissances, mariages, décès et domiciles'], ['births', 'Les naissances'], ['marriages', 'Les mariages'], ['deaths', 'Les décès'], ['residences', 'Les domiciles et recensements']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get8({what: 'zones', ev: val(box, 'ev'), ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).filter(e => names.has(e[0])).map(([plc, n, people]) => ({label: names.get(plc), n: String(n), people: String(people)}));
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), level: val(box, 'level') || 'dep', map: val(box, 'level') === 'pays' ? (s.o?.map === 'fr' ? 'eu' : s.o?.map || 'eu') : 'fr', title: i18n('La famille en relief'), source: SRC()};
            if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.'));
            io.apply(s); return pl(s.rows.length, 'lieu', 'lieux');
        }),
    };
    const z3Sample = () => [['19', 64], ['15', 18], ['87', 22], ['24', 9], ['63', 14], ['46', 6], ['23', 11], ['33', 5], ['75', 12], ['69', 4], ['12', 3]].map(([zone, n]) => ({zone, n: String(n)}));
    add('map3d', {icon: '🧊', label: 'Carte en 3D (des blocs dont la hauteur suit le nombre)', render: GC.remember(map3d), legend: 'bottom', resolve: resolveWith(['label']),
        grids: [{key: 'rows', label: 'Les nombres (une ligne par zone ou par lieu)', cols: [C('zone', 'Zone (nom ou numéro : « 19 », « Corrèze »)'), C('label', 'Ou un lieu (« Tulle 45.27, 1.77 »)'), C('n', 'Nombre', 'number')]}],
        options: [REC, C('level', 'Zones', 'select', {choices: [['dep', 'Départements'], ['reg', 'Régions'], ['pays', 'Pays']]}),
            C('tilt', 'Angle de vue (degrés au-dessus de l’horizon)', 'range', {min: 15, max: 80, step: 5, def: 50}), C('view', SENS('Vue', 'view'), 'select', {choices: [['', 'De biais (par la droite)'], ['left', 'De biais (par la gauche)'], ['front', 'De face']]}),
            C('hScale', 'Hauteur des blocs', 'range', {min: .2, max: 3, step: .1, def: 1}), C('ramp', 'Couleurs', 'select', {choices: [['', 'Bleus'], ['verts', 'Verts'], ['oranges', 'Oranges'], ['rouges', 'Rouges']]}),
            C('values', 'Les nombres sur les blocs', 'check', {def: true}), C('placeLabels', 'Nombres écrits', 'select', {choices: [['', 'Les 10 plus hauts'], ['all', 'Tous']]}), ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('La famille en relief'), map: 'fr', level: 'dep', source: DEMO()}, rows: z3Sample()}),
        fromApp: z3App, describe: spec => i18n('Carte en 3D : {n}.', {n: pl(rows(spec).length, 'ligne')}),
        // 🎞 Studio d'animation (contrat en tête de heritage-anim-render.js) : on se penche sur la carte, les blocs montent
        animParams: [{key: 'tilt', label: 'Angle de vue', unit: '°', min: 15, max: 80, step: 1, default: 50, get: s => optN(s.o || {}, 'tilt', 50, 15, 80), apply: (s, v) => ({...s, o: {...(s.o || {}), tilt: v}})},
            {key: 'hScale', label: 'Hauteur des blocs', min: .2, max: 3, step: .05, default: 1, get: s => clamp(num(s.o?.hScale) || 1, .2, 3), apply: (s, v) => ({...s, o: {...(s.o || {}), hScale: v}})}]});

    /* ═════════ ✨ Flux animés ═════════ */
    const LOOP = 4; // secondes pour un tour de l'animation (le GIF boucle sans à-coup)
    /** combien de billes sur un trait et combien de passages par tour : plus de monde, plus de billes, plus vite */
    P8.particleSpec = (n, maxN, density = 1) => ({k: clamp(Math.round(density * (1 + 9 * n / Math.max(1, maxN))), 1, 40), c: 1 + Math.round(2 * n / Math.max(1, maxN))});
    /** un point de la courbe (Bézier quadratique) q = [x1, y1, cx, cy, x2, y2] à u ∈ [0, 1] */
    P8.bez = (q, u) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return [a * q[0] + b * q[2] + c * q[4], a * q[1] + b * q[3] + c * q[5]]; };
    /** les billes d'un trait au temps t (0 à 1, un tour) */
    P8.partsAt = (q, k, c, t) => Array.from({length: k}, (_, i) => P8.bez(q, ((t * c + i / k) % 1 + 1) % 1));
    function aggFlows(list, level, top) {
        const P4 = ext.diagramCartesPlus4;
        if (P4?.flowsAgg && P4.zoneFn) return P4.flowsAgg(list, P4.zoneFn(level), top);
        const zf = p => ({id: `p${r2(p[0])}|${r2(p[1])}`, name: p[2] || '', lon: p[0], lat: p[1]}), agg = new Map(); let inside = 0;
        list.forEach(x => { const a = zf(x.a), b = zf(x.b); if (a.id === b.id) { inside += x.n; return; } const k = a.id + '→' + b.id; const e = agg.get(k) || {from: a, to: b, n: 0}; e.n += x.n; agg.set(k, e); });
        const all = [...agg.values()].sort((a, b) => b.n - a.n), shown = top > 0 ? all.slice(0, top) : all, rest = all.slice(shown.length);
        return {all, shown, rest: {k: rest.length, n: rest.reduce((s, e) => s + e.n, 0)}, inside, unknown: 0};
    }
    function flowanim(spec, W, fs) {
        const o = spec.o || {}, level = ['dep', 'reg', 'pays', 'place'].includes(o.level) ? o.level : 'dep';
        const need = GC.needBases(spec, W, ['monde-110m', LEVEL_BASE[level] && level !== 'pays' ? LEVEL_BASE[level] : '']); if (need) return need;
        const B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = placer(spec, B0.list), list = rows(spec).map(r => ({a: L.at(r.from), b: L.at(r.to), n: String(r.n ?? '').trim() === '' ? 1 : num(r.n)})).filter(x => x.a && x.b && x.n > 0);
        const top = o.top === 'all' ? 0 : optN(o, 'top', 12, 1, 500), A0 = aggFlows(list, level, top);
        const pts = A0.shown.flatMap(e => [[e.from.lon, e.from.lat], [e.to.lon, e.to.lat]]);
        const F = frame(spec, W, fs, pts.length ? pts : list.flatMap(x => [[x.a[0], x.a[1]], [x.b[0], x.b[1]]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...A0.shown.map(e => e.n)), wmax = clamp(w / 60, 3, 14) * clamp(num(o.lineW) || 1, .3, 3), dens = clamp(num(o.density) || 1, .2, 4);
        const col = color(o.lineColor, '#b2182b'), pcol = color(o.dotColor, '#ffd43b'), uid = 'p8f' + (++seq), tNow = Number.isFinite(o.__t) ? o.__t : null;
        let svg = `<g data-c2-total="${list.length}"></g>` + F.open + `<defs><marker id="${uid}m" viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth="12" markerHeight="12" orient="auto"><path d="M0,0L10,5L0,10z" fill="${col}"/></marker></defs><g class="p8-flows">`;
        let parts = '', nParts = 0;
        [...A0.shown].reverse().forEach(e => {
            const [x1, y1] = pr.p(e.from.lon, e.from.lat), [x2, y2] = pr.p(e.to.lon, e.to.lat); if (!Number.isFinite(x1) || !Number.isFinite(x2)) return;
            const wd = Math.max(1, wmax * e.n / maxN), dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, cut = Math.min(len * .25, 6 + wd), ex = x2 - dx / len * cut, ey = y2 - dy / len * cut;
            const mx = (x1 + ex) / 2, my = (y1 + ey) / 2, bend = .2, q = [x1, y1, mx - (ey - y1) * bend, my + (ex - x1) * bend, ex, ey].map(r1), ps = P8.particleSpec(e.n, maxN, dens);
            svg += `<path data-p8-flow="${esc(e.from.id + '→' + e.to.id)}" data-n="${e.n}" data-p8-fq="${q.join(' ')}" data-p8-k="${ps.k}" data-p8-c="${ps.c}" data-p8-end="${r1(x2)} ${r1(y2)}" d="M${q[0]},${q[1]} Q${q[2]},${q[3]} ${q[4]},${q[5]}" fill="none" stroke="${col}" stroke-width="${r2(wd)}" stroke-opacity=".55" stroke-linecap="round" marker-end="url(#${uid}m)">${tip(`${e.from.name} → ${e.to.name} : ${pl(e.n, 'personne')}`)}</path>`;
            if (tNow !== null) P8.partsAt(q, ps.k, ps.c, tNow).forEach(([px, py]) => { parts += `<circle class="p8-part" cx="${r1(px)}" cy="${r1(py)}" r="${r2(clamp(wd * .45, 1.6, 4.5))}" fill="${pcol}" stroke="${col}" stroke-width=".6"/>`; nParts++; });
        });
        svg += `</g><g class="p8-parts" data-p8-parts="${nParts}">${parts}</g>`;
        const nodes = new Map(); A0.shown.forEach(e => { [[e.from, 'out'], [e.to, 'in']].forEach(([z, k]) => { const x = nodes.get(z.id) || {z, out: 0, in: 0}; x[k] += e.n; nodes.set(z.id, x); }); });
        [...nodes.values()].sort((a, b) => (b.out + b.in) - (a.out + a.in)).forEach((x, i) => { const [cx, cy] = pr.p(x.z.lon, x.z.lat); if (!Number.isFinite(cx)) return;
            svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="3.4" fill="#111" stroke="#fff" stroke-width="1">${tip(`${x.z.name} : ${i18n('{a} partis, {b} arrivés', {a: String(x.out), b: String(x.in)})}`)}</circle>`;
            if (o.placeLabels !== 'none' && (o.placeLabels === 'all' || i < 10)) svg += labelOf(cx + 5, cy - 6, x.z.name, fs); });
        svg += F.close;
        let H = h; const lines = [];
        if (list.length) { lines.push([i18n('{a} flux dessinés sur {b}. Sans changer de zone : {d}.', {a: String(A0.shown.length), b: String(A0.all.length), d: pl(A0.inside, 'personne')}), {size: .76}]);
            lines.push([i18n('Plus il y a de monde sur un trait, plus il y a de billes et plus elles vont vite. L’image fixe montre les traits et les flèches.'), {size: .68, fill: '#666'}]); }
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les déplacements de ta généalogie (« Depuis l’app »).');
        else if (!A0.all.length) svg += emptyMsg(w, h, fs, 'Aucun déplacement d’une zone à une autre pour ce choix.');
        const legend = A0.shown.slice(0, 8).map(e => ({label: `${e.from.name} → ${e.to.name} · ${e.n}`, color: col, type: 'line', width: Math.max(1.5, Math.min(6, 6 * e.n / maxN))}))
            .concat(A0.rest.k ? [{label: i18n('+ {k} autres flux, pas dessinés · {n}', {k: String(A0.rest.k), n: pl(A0.rest.n, 'personne')}), color: '#cfcfcf'}] : []);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Flux animés : {a} entre {b}.', {a: pl(A0.all.reduce((s, e) => s + e.n, 0), 'personne'), b: pl(nodes.size, 'zone')})};
    }
    /** les images de l'animation : un tour en n images (le GIF boucle) */
    P8.flowFrames = (spec, width = 640, n = 20) => Array.from({length: n}, (_, i) => DR.svg({...clone(spec), kind: 'flowanim', o: {...(spec.o || {}), __t: i / n}}, width));
    const paintSvg = (g, cv, svg) => new Promise(res => { const img = new Image(); img.onload = () => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); res(true); }; img.onerror = () => res(false); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    function canvasFor(svg, maxW) {
        const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w0 = Number(m?.[1]) || 640, h0 = Number(m?.[2]) || 480, k = Math.min(1, maxW / w0);
        const cv = document.createElement('canvas'); cv.width = Math.max(2, Math.round(w0 * k / 2) * 2); cv.height = Math.max(2, Math.round(h0 * k / 2) * 2); return cv;
    }
    /** 🎞 GIF animé (l'encodeur local de l'app, comme 🎞 animmap) → Blob image/gif */
    P8.flowGif = async (spec, {width = 560, n = 20, onProgress = null} = {}) => {
        const E = ext.animExport; if (!E?.gif) throw new Error(i18n('Le fabricant de GIF de l’app n’est pas chargé.'));
        const svgs = P8.flowFrames(spec, width, n), cv = canvasFor(svgs[0], width), g = cv.getContext('2d', {willReadFrequently: true}), frames = [];
        for (let i = 0; i < svgs.length; i++) { await paintSvg(g, cv, svgs[i]); frames.push(g.getImageData(0, 0, cv.width, cv.height).data.slice()); onProgress?.(i / svgs.length); }
        return new Blob([E.gif({w: cv.width, h: cv.height, frames, delay: Math.max(2, Math.round(LOOP * 100 / n)), loop: true})], {type: 'image/gif'});
    };
    /** 🎬 vidéo WebM (canevas + MediaRecorder, comme 🎞 animmap) : deux tours → {blob, ext} */
    P8.flowVideo = async (spec, {width = 960, n = 24, turns = 2, onProgress = null} = {}) => {
        if (typeof MediaRecorder === 'undefined') throw new Error(i18n('Ce navigateur ne sait pas enregistrer de vidéo.'));
        const svgs = P8.flowFrames(spec, width, n), per = LOOP * 1000 / n, mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(x => MediaRecorder.isTypeSupported?.(x));
        const all = Array.from({length: turns}, () => svgs).flat();
        if (!mime) { const R0 = ext.diagramPerso?.recordSvgs; if (!R0) throw new Error(i18n('Ce navigateur ne sait pas enregistrer de vidéo.')); const r = await R0(all, {per, hold: 0, maxW: width, onProgress}); return {blob: r.blob, ext: r.ext}; }
        const cv = canvasFor(svgs[0], width), g = cv.getContext('2d'), rec = new MediaRecorder(cv.captureStream(30), {mimeType: mime, videoBitsPerSecond: 4e6}), chunks = [];
        rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
        const done = new Promise(res => { rec.onstop = res; });
        await paintSvg(g, cv, all[0]); rec.start(250);
        for (let i = 0; i < all.length; i++) { onProgress?.(i / all.length); await paintSvg(g, cv, all[i]); await new Promise(r => setTimeout(r, Math.max(40, per))); }
        rec.stop(); await done; onProgress?.(1);
        return {blob: new Blob(chunks, {type: 'video/webm'}), ext: 'webm'};
    };
    const fileName = (spec, suffix) => (A()?.safeExportFilename ? A().safeExportFilename(spec.o?.title || 'flux-animes', 'flux-animes') : 'flux-animes') + suffix;
    function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    /** l'aperçu s'anime : des billes posées sur chaque trait, déplacées à chaque image (rien de tout ça dans l'export fixe) */
    function animate(prev) {
        const st = prev._p8 || (prev._p8 = {on: !(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches), t0: performance.now(), raf: 0, svg: null, items: []});
        const svg = prev.querySelector('svg');
        if (svg !== st.svg) {
            st.svg = svg; st.items = [];
            if (svg) svg.querySelectorAll('[data-p8-fq]').forEach(p => {
                const q = p.getAttribute('data-p8-fq').split(' ').map(Number), k = Number(p.getAttribute('data-p8-k')) || 1, c = Number(p.getAttribute('data-p8-c')) || 1;
                if (q.length !== 6 || q.some(v => !Number.isFinite(v))) return;
                const wd = Number(p.getAttribute('stroke-width')) || 2, g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'p8-live'); g.setAttribute('pointer-events', 'none');
                const dots = Array.from({length: k}, () => { const d = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); d.setAttribute('r', String(r2(clamp(wd * .45, 1.6, 4.5)))); d.setAttribute('fill', '#ffd43b'); d.setAttribute('stroke', p.getAttribute('stroke') || '#b2182b'); d.setAttribute('stroke-width', '.6'); g.appendChild(d); return d; });
                p.parentNode.appendChild(g); st.items.push({q, k, c, dots});
            });
        }
        const draw = () => { const t = st.on ? ((performance.now() - st.t0) / 1000 / LOOP) % 1 : (st.tStop ?? 0);
            st.items.forEach(it => P8.partsAt(it.q, it.k, it.c, t).forEach(([x, y], i) => { it.dots[i].setAttribute('cx', String(r1(x))); it.dots[i].setAttribute('cy', String(r1(y))); })); };
        cancelAnimationFrame(st.raf);
        const loop = () => { if (!st.svg?.isConnected) return; draw(); if (st.on) st.raf = requestAnimationFrame(loop); };
        draw(); if (st.on && st.items.length) st.raf = requestAnimationFrame(loop);
        return st;
    }
    function flowAfterDraw(prev, api) {
        afterDraw(prev, api);
        const host = prev.parentElement; if (!host) return;
        let bar = host.querySelector(':scope > .p8-flow-x');
        if (!bar) {
            bar = document.createElement('div'); bar.className = 'p8-flow-x'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', i18n('L’animation'));
            bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:6px 0;max-width:100%';
            const canVideo = typeof MediaRecorder !== 'undefined' && !!document.createElement('canvas').captureStream;
            bar.innerHTML = `<button type="button" class="button small secondary" data-p8-play aria-pressed="true">⏸ ${esc(i18n('Pause'))}</button><span class="muted">${esc(i18n('Exporter l’animation :'))}</span><button type="button" class="button small secondary" data-p8-gif>🎞 GIF</button>${canVideo ? `<button type="button" class="button small secondary" data-p8-webm>🎬 ${esc(i18n('Vidéo'))}</button>` : ''}<span class="muted" data-p8-st role="status"></span>`;
            prev.after(bar);
            new MutationObserver(() => { bar.hidden = !prev.querySelector('.p8-flows'); }).observe(prev, {childList: true}); // une autre sorte dans l'aperçu : la barre se cache
            bar.addEventListener('click', async e => {
                const pb = e.target.closest('[data-p8-play]');
                if (pb) { const st = bar._prev?._p8; if (!st) return; st.on = !st.on; if (st.on) st.t0 = performance.now() - (st.tStop ?? 0) * LOOP * 1000; else st.tStop = ((performance.now() - st.t0) / 1000 / LOOP) % 1; animate(bar._prev); pb.setAttribute('aria-pressed', String(st.on)); pb.textContent = st.on ? `⏸ ${i18n('Pause')}` : `▶ ${i18n('Lecture')}`; return; }
                const b = e.target.closest('[data-p8-gif], [data-p8-webm]'); if (!b || b.disabled) return;
                const spec = clone(bar._api?.spec?.() || {}), st = bar.querySelector('[data-p8-st]'), gif = b.hasAttribute('data-p8-gif');
                bar.querySelectorAll('[data-p8-gif], [data-p8-webm]').forEach(x => { x.disabled = true; });
                try {
                    const prog = k => { st.textContent = `${Math.round(k * 100)} %`; };
                    if (gif) saveBlob(await P8.flowGif(spec, {onProgress: prog}), fileName(spec, '.gif'));
                    else { const r = await P8.flowVideo(spec, {onProgress: prog}); saveBlob(r.blob, fileName(spec, '.' + r.ext)); }
                    st.textContent = ''; A()?.toast?.(gif ? i18n('✓ GIF animé exporté.') : i18n('✓ Vidéo exportée.'));
                } catch (err) { st.textContent = ''; A()?.toast?.(i18n('Export impossible : {err}', {err: err.message || String(err)}), 'error'); }
                finally { bar.querySelectorAll('[data-p8-gif], [data-p8-webm]').forEach(x => { x.disabled = false; }); }
            });
        }
        bar._api = api; bar._prev = prev; bar.hidden = false;
        const st = animate(prev), pb = bar.querySelector('[data-p8-play]'); if (pb) { pb.setAttribute('aria-pressed', String(st.on)); pb.textContent = st.on ? `⏸ ${i18n('Pause')}` : `▶ ${i18n('Lecture')}`; }
    }
    const flowApp = {
        html: () => pane('✨ Les déplacements de ta généalogie', 'Pour chaque personne : son lieu de naissance, puis le lieu de son décès (ou son dernier domicile). Jamais un vivant ni une fiche confidentielle.',
            sel('to', 'Jusqu’où', [['death', 'Le lieu du décès (sinon le dernier domicile)'], ['last', 'Le dernier domicile connu']]) + sel('level', 'Regrouper par', [['dep', 'Département'], ['reg', 'Région'], ['pays', 'Pays'], ['place', 'Commune']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get8({what: 'flows', to: val(box, 'to'), ...popQ(box)}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).filter(e => names.has(e[1]) && names.has(e[2])).map(([pid, a, b, y0, y1]) => ({from: names.get(a), to: names.get(b), n: '1', date: y1 === null ? (y0 === null ? '' : String(y0)) : String(y1), name: r.people?.[pid] || ''}));
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), level: val(box, 'level'), title: i18n('La famille en mouvement'), source: SRC()};
            if (!s.rows.length) throw new Error(i18n('Aucun déplacement avec les deux lieux connus.'));
            io.apply(s); return pl(s.rows.length, 'personne');
        }),
    };
    const flowSample = () => [['Naves', 'Tulle', 9], ['Tulle', 'Paris', 7], ['Brive', 'Paris', 5], ['Ussel', 'Clermont-Ferrand', 4], ['Tulle', 'Limoges', 3], ['Brive', 'Bordeaux', 3], ['Meymac', 'Lyon', 2], ['Seilhac', 'Tulle', 4],
        ['Aurillac', 'Tulle', 2], ['Argentat', 'Paris', 2], ['Uzerche', 'Limoges', 2]].map(([a, b, n], i) => ({from: sp(a), to: sp(b), n: String(n), date: String(1850 + i * 6), name: who(i)}));
    add('flowanim', {icon: '✨', label: 'Flux animés (des billes qui filent d’un lieu à l’autre)', render: GC.remember(flowanim), legend: 'bottom', resolve: resolveWith(['from', 'to']), afterDraw: flowAfterDraw,
        grids: [{key: 'rows', label: 'Les déplacements (un par ligne)', cols: [C('from', 'D’où (lieu)'), C('to', 'Vers où (lieu)'), C('n', 'Combien de personnes', 'number'), C('date', 'Date ou année', 'text', {ph: '1880'}), C('name', 'Personne')]}],
        options: [REC, C('level', 'Regrouper par', 'select', {choices: [['dep', 'Département (hors de France : le pays)'], ['reg', 'Région (hors de France : le pays)'], ['pays', 'Pays'], ['place', 'Commune (sans regrouper)']]}),
            C('top', 'Traits dessinés', 'select', {choices: [['', 'Les 12 plus forts'], ['5', 'Les 5 plus forts'], ['25', 'Les 25 plus forts'], ['all', 'Tous']]}),
            C('density', 'Nombre de billes', 'range', {min: .2, max: 4, step: .1, def: 1}), C('lineW', 'Épaisseur des traits', 'range', {min: .3, max: 3, step: .1, def: 1}),
            C('lineColor', 'Couleur des traits', 'color', {def: '#b2182b'}), C('dotColor', 'Couleur des billes', 'color', {def: '#ffd43b'}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('La famille en mouvement'), map: 'fr', level: 'dep', source: DEMO()}, rows: flowSample()}),
        fromApp: flowApp, describe: spec => i18n('Flux animés : {n}.', {n: pl(rows(spec).length, 'déplacement')}),
        // 🎞 Studio d'animation : les billes filent toutes seules (un tour en LOOP secondes, en boucle, aussi dans la vidéo) ;
        // des points ◆ règlent leur avancée à la main (en tours : 0 → 3 = trois tours). Une image par 1/50 de tour, gardée.
        animParams: [{key: 'phase', label: 'Avancée des billes', unit: 'tours', min: 0, max: 30, step: .02, wrap: 1, default: 0, auto: {perSecond: 1 / LOOP}, get: () => 0,
            apply: (s, v) => ({...s, o: {...(s.o || {}), __t: ((Number(v) % 1) + 1) % 1}})}]});

    /* ═════════ « Graphique » : des points de départ tout prêts pour « Depuis l'app » (heritage-diagram-graphique.js, chargé après) ═════════ */
    const POPS = [['Toute ma base', {'[data-cq="pop"]': 'all'}], ['Mes ancêtres', {'[data-cq="pop"]': 'anc'}], ['Ma branche paternelle (côté père)', {'[data-cq="pop"]': 'pat'}], ['Ma branche maternelle (côté mère)', {'[data-cq="pop"]': 'mat'}]];
    const PRESETS = {
        precisionmap: POPS,
        variantsmap: [['Le nom, son groupe et ses variantes notées', {'[data-cq="phon"]': ''}], ['Avec les noms qui se prononcent pareil', {'[data-cq="phon"]': '1'}], ['Seulement chez mes ancêtres', {'[data-cq="pop"]': 'anc'}]],
        archivesmap: [['Commune par commune', {'[data-cq="level"]': ''}], ['Par département', {'[data-cq="level"]': 'dep'}], ['Les communes de mes ancêtres', {'[data-cq="level"]': '', '[data-cq="pop"]': 'anc'}]],
        mediamap: [['Tous les médias', {'[data-cq="kinds"]': ''}], ['Les photos', {'[data-cq="kinds"]': 'photo'}], ['Les actes et documents', {'[data-cq="kinds"]': 'act,doc'}], ['Les cartes postales', {'[data-cq="kinds"]': 'postcard'}]],
        map3d: [['Par département', {'[data-cq="level"]': 'dep'}], ['Par région', {'[data-cq="level"]': 'reg'}], ['Par pays', {'[data-cq="level"]': 'pays'}], ['Les naissances, par département', {'[data-cq="level"]': 'dep', '[data-cq="ev"]': 'births'}]],
        flowanim: [['Naissance → décès, par département', {'[data-cq="to"]': 'death', '[data-cq="level"]': 'dep'}], ['Naissance → décès, par région', {'[data-cq="to"]': 'death', '[data-cq="level"]': 'reg'}],
            ['Naissance → dernier domicile, par pays', {'[data-cq="to"]': 'last', '[data-cq="level"]': 'pays'}], ['Mes ancêtres', {'[data-cq="pop"]': 'anc'}]],
    };
    function presets() { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v; }); }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets); // déjà chargé, ou à la fin du chargement de la page

    ext.diagramCartesPlus8 = {PRESETS, presets, P8, LV, ST, MK, KINDS: ['precisionmap', 'variantsmap', 'archivesmap', 'mediamap', 'map3d', 'flowanim']};
})();
