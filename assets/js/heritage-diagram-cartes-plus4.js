/* LCNDA — 🗺️ Cartes en plus (vague 4), dans Graphiques → Diagrammes → Nouveau diagramme → Cartes :
 *  💍 marriagemap  — Carte des mariages : un trait entre le lieu de l'époux et celui de l'épouse (domicile avant le mariage, sinon
 *                    naissance), une couleur par siècle, et la distance médiane siècle par siècle (« jusqu'où on allait chercher son conjoint ») ;
 *  ⏱ traveltime   — Temps de trajet de l'époque : des anneaux (1 h, ½ journée, 1 journée, 2 jours, 4 jours) autour d'un village, à la
 *                    vitesse choisie (à pied, à cheval, diligence, train après son arrivée), à vol d'oiseau et approximatif ; ou, de 1632
 *                    à 1850, par les vraies routes de la poste aux chevaux (pack lo-poste, app-lot-o-poste.js) ;
 *  🏛 bordermap    — Avec les frontières de l'époque : les pays de l'année choisie (CShapes 1816-2019, heritage-monde-contexte.js ;
 *                    avant 1816, les cartes anciennes historical-basemaps de heritage-chateaux-territoires.js), jamais inventées ;
 *  🛡 certaintymap — Carte de la certitude : chaque lieu coloré par la solidité de ses sources (prouvé, probable, supposé, sans source,
 *                    réfuté — les niveaux de ⚖️ Dossiers de preuve), avec les comptes et « où l'arbre est fragile » ;
 *  ➰ flowsmap     — Flux regroupés : les migrations additionnées de département à département (ou région, pays, commune), traits
 *                    courbes fléchés d'épaisseur proportionnelle, les N plus forts, le reste compté dans la légende ;
 *  🎞 animmap      — Carte animée : les événements apparaissent année après année (curseur ▶ de ⚙️ Personnaliser), export en GIF
 *                    animé (encodeur local de heritage-anim-export.js) et en vidéo WebM (canevas + MediaRecorder) ; l'export fixe
 *                    montre l'état final et les années couvertes.
 * Fonds, projections, cadrages : ceux des cartes de Graphiques (ext.diagramCartes, ext.diagramCartesPlus2.H) — le fond choisi dans
 * ⚙️ Personnaliser passe par drawBase. Données de l'app : api.php?action=cartes_plus4 (lib/cartes_plus4.php) — jamais un vivant
 * ni une fiche confidentielle (filtrés côté serveur). Rien ne sort de l'ordinateur. Test : tests/test-diagramme-cartes-plus4.js.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const P2 = ext.diagramCartesPlus2, DR = ext.diagramRender; if (!P2 || !DR?.KINDS) return;
    const {T, esc, num, clamp, r1, r2, fmt, fold, rows, str, C, pl, yearOf, tip, opt, optN, siecle, KM, median, bases, frame, missing, emptyMsg, title, curve, geoRing, poly,
        placesOf, keepUnplaced, pane: pane0, bindGo, sel, val, startId, mapOpts, COMMON, REC, PLACE_LABELS, placeNames, timeOf, slice, i18n, A, GC, color} = P2.H;
    const K = DR.KINDS;
    const pane = (...a) => { presets(); return pane0(...a); }; // le menu « Graphique » (heritage-diagram-graphique.js) connaît nos points de départ
    const get = q => A().api('cartes_plus4', q);
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const nameOf = l => str(l, 120).replace(/\(?\s*-?\d{1,2}(?:[.,]\d+)?\s*[,;\s]\s*-?\d{1,3}(?:[.,]\d+)?\s*\)?\s*$/, '').trim() || str(l, 120);
    const SRC = () => i18n('Source : ta généalogie (LCNDA), sans les vivants ni les fiches confidentielles.');

    /* ═════════ Les données lues à part (frontières, routes de poste) : chargées une fois, le dessin se refait tout seul ═════════ */
    const DATA = new Map(), waiting = new Map(); let wseq = 0;
    function want(key, loader) {
        const hit = DATA.get(key); if (hit && 'data' in hit) return hit.data; if (hit) return null;
        const promise = Promise.resolve().then(loader).then(d => { DATA.set(key, {data: d}); redraw(); return d; }).catch(e => { DATA.set(key, {error: String(e?.message || e)}); redraw(); return null; });
        DATA.set(key, {promise}); return null;
    }
    const errOf = key => DATA.get(key)?.error || '';
    async function load(key, loader) { want(key, loader); const h = DATA.get(key); if (h?.promise) await h.promise; return DATA.get(key)?.data ?? null; }
    function waitSvg(spec, W, msg) {
        const tok = 'p4w' + (++wseq); waiting.set(tok, {spec: clone(spec), width: W + 32}); if (waiting.size > 200) waiting.delete(waiting.keys().next().value);
        const h = Math.round(W * .62);
        return {h, svg: `<g data-p4-wait="${tok}"><rect width="${r1(W)}" height="${h}" rx="10" fill="#eef2f6"/>${T(W / 2, h / 2, msg, {anchor: 'middle', size: Math.max(11, W / 40), fill: '#667'})}</g>`};
    }
    function redraw() {
        clearTimeout(redraw.t); redraw.t = setTimeout(() => {
            if (typeof document === 'undefined') return;
            document.querySelectorAll('[data-p4-wait]').forEach(el => { const tok = el.getAttribute('data-p4-wait'), w = waiting.get(tok), root = el.closest('svg'); if (!w || !root?.parentNode) return; waiting.delete(tok); try { root.outerHTML = DR.svg(w.spec, w.width); } catch (_) {} });
        }, 30);
    }
    const BORDERS = async () => {
        const M = ext.mondeContexte, CT = ext.chateauxTerritoires;
        const [B, Mp] = await Promise.all([M?.load ? M.load().catch(() => null) : null, CT?.loadMaps ? CT.loadMaps().catch(() => null) : null]);
        if (!B && !Mp) throw new Error(i18n('Les frontières de l’époque ne sont pas disponibles dans l’app.'));
        return {B, Mp};
    };
    const POSTE = async () => { const P = await ext.lotOPoste?.load?.(); if (!P?.roads || !ext.lotOCore?.posteTimes) throw new Error(i18n('Les routes de poste ne sont pas disponibles dans l’app.')); return P; };
    const loadBorders = () => load('borders', BORDERS), loadPoste = () => load('poste', POSTE);

    /* ═════════ Le commun ═════════ */
    function tight(pts) {
        let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity; pts.forEach(p => { w = Math.min(w, p[0]); e = Math.max(e, p[0]); s = Math.min(s, p[1]); n = Math.max(n, p[1]); });
        if (!Number.isFinite(w)) return null;
        const dx = Math.max(.12, (e - w) * .2), dy = Math.max(.08, (n - s) * .2);
        return [clamp(w - dx, -180, 180), clamp(s - dy, -85, 85), clamp(e + dx, -180, 180), clamp(n + dy, -85, 85)];
    }
    const FIELDS = ['label', 'from', 'to'];
    /** avant le dessin : les fonds (et le cadrage serré), puis ce que la sorte lit à part (frontières, routes de poste) */
    async function resolve(spec) {
        const s = await GC.resolve(spec), o = s.o || {}, pre = GC.viewOf(o), b0 = GC.baseIdOf(o, pre);
        await Promise.all([b0, GC.ctxIdOf(o, b0, pre), 'monde-110m', 'fr-departements'].filter(Boolean).map(id => GC.load(id).catch(() => {})));
        const list = [GC.loaded(b0), GC.loaded('monde-110m')].filter(Boolean);
        const pts = rows(s).flatMap(r => FIELDS.map(k => r[k]).filter(Boolean)).concat(s.origin ? [s.origin] : []).map(l => GC.placeOf(s, str(l, 120), list)).filter(Boolean);
        if (pts.length && !o.frame && o.fit !== false) { const v = tight(pts.map(p => [p[0], p[1]])), b = GC.baseIdOf(o, v); await Promise.all([b, GC.ctxIdOf(o, b, v)].filter(Boolean).map(id => GC.load(id).catch(() => {}))); }
        try { await K[s.kind]?.prep?.(s); } catch (_) {}
        return s;
    }
    /** un lieu écrit → sa position [lon, lat, nom] (mémoire), et les lieux sans position */
    function locOf(spec, list) {
        const memo = new Map(), unknown = new Set();
        const at = label => { const l = str(label, 120); if (!l) return null; if (!memo.has(l)) memo.set(l, GC.placeOf(spec, l, list)); const p = memo.get(l); if (!p && unknown.size < 30) unknown.add(l.slice(0, 40)); return p ? [p[0], p[1], nameOf(p[2] || l)] : null; };
        return {at, unknown};
    }
    /** les lignes sous la carte, coupées aux espaces pour tenir dans la largeur (téléphone compris) */
    const wrap = (s, max) => { const out = []; let cur = ''; String(s).split(' ').forEach(w => { if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }); if (cur) out.push(cur); return out; };
    const foot = (lines, y, fs, W = 900) => { let svg = '', h = 0; lines.filter(l => l && l[0]).forEach(([s, o2 = {}]) => { const size = fs * (o2.size || .8);
        wrap(s, Math.max(24, Math.floor(W / (size * .56)))).forEach(part => { svg += T(0, y + h + fs * .9, part, {size, fill: o2.fill || '#444', weight: o2.weight || 400}); h += Math.max(size * 1.3, fs * (o2.gap || 1.25) * size / (fs * .8)); }); });
        return {svg, h: h ? h + fs * .4 : 0}; };
    const NEW = {};
    const add = (k, kind) => { NEW[k] = kind; if (!K[k]) K[k] = {group: 'Cartes', resolve, afterDraw: P2.H.afterDraw, logExport: true, ...kind}; };
    const POP = [['all', 'Toute ma base'], ['anc', 'Mes ancêtres'], ['pat', 'Ma branche paternelle (côté père)'], ['mat', 'Ma branche maternelle (côté mère)']];
    const TAGS = {BIRT: 'naissance', CHR: 'baptême', BAPM: 'baptême', MARR: 'mariage', DEAT: 'décès', BURI: 'inhumation', CREM: 'crémation', RESI: 'domicile', CENS: 'recensement'};
    const tagWord = t => i18n(TAGS[t] || 'événement');
    const SP = {Tulle: [45.2694, 1.768], Naves: [45.3118, 1.7521], Seilhac: [45.3667, 1.7167], Brive: [45.159, 1.533], Ussel: [45.548, 2.31], Meymac: [45.5361, 2.1464], 'Égletons': [45.4064, 2.0464],
        Uzerche: [45.4247, 1.5636], Limoges: [45.8336, 1.2611], 'Clermont-Ferrand': [45.7772, 3.087], Aurillac: [44.9264, 2.4397], Paris: [48.8566, 2.3522], Bordeaux: [44.8378, -0.5792], Lyon: [45.764, 4.8357],
        'Chambéry': [45.5646, 5.9178], Nice: [43.7102, 7.262], Strasbourg: [48.5734, 7.7521], Metz: [49.1193, 6.1757], Argentat: [45.0936, 1.9375], Treignac: [45.5367, 1.7953], Gimel: [45.297, 1.844], Chamboulive: [45.4328, 1.7058]};
    const sp = n => `${n} ${SP[n][0]}, ${SP[n][1]}`;
    const NAMES = ['MAZAUD', 'LACOMBE', 'DURAND'], FIRST = ['Jean', 'Marie', 'Pierre', 'Anne', 'Antoine', 'Jeanne', 'Louis', 'Rose'];
    const who = i => `${FIRST[i % FIRST.length]} ${NAMES[i % 3]}`;

    /* ═════════ 💍 Carte des mariages ═════════ */
    const CENT_COL = ['#8c2d04', '#d95f0e', '#e6a700', '#41ab5d', '#2b8cbe', '#6a51a3', '#ae017e', '#525252'];
    function couplesOf(spec, at) {
        return rows(spec).map((r, i) => { const a = at(r.from), b = at(r.to); if (!a || !b) return null; const y = yearOf(r.date);
            return {i, r, a, b, y, c: y === null ? null : Math.floor(y / 100) * 100, km: KM([a[0], a[1]], [b[0], b[1]])}; }).filter(Boolean);
    }
    /** siècle par siècle : le nombre de couples, la distance médiane (km, à vol d'oiseau), ceux du même village */
    function marriageStats(list) {
        const by = new Map();
        list.forEach(x => { if (x.c === null) return; const e = by.get(x.c) || {c: x.c, kms: [], same: 0}; e.kms.push(x.km); if (x.km < 1) e.same++; by.set(x.c, e); });
        return [...by.values()].sort((a, b) => a.c - b.c).map(e => ({c: e.c, n: e.kms.length, median: median(e.kms), same: e.same}));
    }
    function marriagemap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = locOf(spec, B0.list), all = couplesOf(spec, L.at), stats = marriageStats(all), cents = stats.map(s => s.c);
        const colOf = c => (c === null ? '#7a7f88' : CENT_COL[Math.max(0, cents.indexOf(c)) % CENT_COL.length]);
        const at0 = Number.isFinite(o.__year) ? Math.floor(o.__year / 100) * 100 : null;
        let list = at0 === null ? all : all.filter(x => x.c === at0);
        if (opt(o, 'same', '') === 'hide') list = list.filter(x => x.km >= 1);
        const pts = all.flatMap(x => [[x.a[0], x.a[1]], [x.b[0], x.b[1]]]);
        const F = frame(spec, W, fs, pts); if (F.wait) return F.wait;
        const {pr, w, h} = F, lw = clamp(w / 380, 1, 3.2) * clamp(num(o.lineW) || 1, .3, 3);
        let svg = `<g data-c2-total="${list.length}"></g>` + F.open + '<g class="p4-mar">';
        list.forEach(x => {
            const [x1, y1] = pr.p(x.a[0], x.a[1]), [x2, y2] = pr.p(x.b[0], x.b[1]); if (!Number.isFinite(x1) || !Number.isFinite(x2)) return;
            const col = colOf(x.c), lab = `${x.r.husband || i18n('L’époux')} (${x.a[2]}) — ${x.r.wife || i18n('L’épouse')} (${x.b[2]})${x.y !== null ? ', ' + x.y : ''} · ${fmt(r1(x.km))} km`;
            if (x.km < 1) svg += `<circle data-p4-couple="${x.i}" data-km="0" data-c="${x.c ?? ''}" cx="${r1(x1)}" cy="${r1(y1)}" r="${r2(4 + lw * 1.6)}" fill="none" stroke="${col}" stroke-width="${r2(lw)}">${tip(lab + ' · ' + i18n('même village'))}</circle>`;
            else svg += `<path data-p4-couple="${x.i}" data-km="${r1(x.km)}" data-c="${x.c ?? ''}" d="${curve(x1, y1, x2, y2, .12)}" fill="none" stroke="${col}" stroke-width="${r2(lw)}" stroke-opacity=".82" stroke-linecap="round">${tip(lab)}</path>`;
            svg += `<circle cx="${r1(x1)}" cy="${r1(y1)}" r="${r2(lw + 1.2)}" fill="#1f4e79" stroke="#fff" stroke-width=".6"/><circle cx="${r1(x2)}" cy="${r1(y2)}" r="${r2(lw + 1.2)}" fill="#c2185b" stroke="#fff" stroke-width=".6"/>`;
        });
        svg += '</g>' + placeNames(spec, F, all.flatMap(x => [{lon: x.a[0], lat: x.a[1], place: x.a[2]}, {lon: x.b[0], lat: x.b[1], place: x.b[2]}]), fs);
        if (at0 !== null) svg += title(siecle(at0), fs);
        svg += F.close;
        let H = h;
        if (o.summary !== false && stats.length) {
            const lines = [[i18n('Jusqu’où on allait chercher son conjoint (distance à vol d’oiseau, en médiane) :'), {weight: 700, size: .85}]];
            stats.forEach(s => lines.push([i18n('{c} : {km} km · {n} · {p} % dans le même village', {c: siecle(s.c), km: fmt(r1(s.median)), n: pl(s.n, 'couple'), p: String(Math.round(s.same / s.n * 100))}), {fill: colOf(s.c)}]));
            const hk = rows(spec).flatMap(r => [r.hk, r.wk]).filter(Boolean), nr = hk.filter(k => k === 'resi').length, nb = hk.filter(k => k === 'birth').length;
            if (hk.length) lines.push([i18n('Lieux pris : domicile avant le mariage pour {a}, lieu de naissance pour {b}.', {a: pl(nr, 'personne'), b: pl(nb, 'personne')}), {fill: '#666', size: .72}]);
            const skipped = rows(spec).length - all.length; if (skipped > 0) lines.push([i18n('{n} sans les deux lieux : pas dessinés.', {n: pl(skipped, 'couple')}), {fill: '#666', size: .72}]);
            const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        }
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les mariages de ta généalogie (« Depuis l’app »).');
        else if (!all.length) svg += emptyMsg(w, h, fs, 'Aucun couple avec les deux lieux connus.');
        const legend = stats.map(s => ({label: `${siecle(s.c)} · ${fmt(r1(s.median))} km`, color: colOf(s.c), type: 'line', width: 3}))
            .concat(all.some(x => x.c === null) ? [{label: i18n('Sans date'), color: '#7a7f88', type: 'line', width: 3}] : [])
            .concat([{label: i18n('Époux'), color: '#1f4e79'}, {label: i18n('Épouse'), color: '#c2185b'}]);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Carte des mariages : {n} avec les deux lieux.', {n: pl(all.length, 'couple')})};
    }
    const marApp = {
        html: () => pane('💍 Les mariages de ta généalogie', 'Pour chaque couple : le lieu de l’époux et celui de l’épouse. Un couple avec un vivant ou une fiche confidentielle n’est jamais montré.',
            sel('basis', 'Le lieu de chacun', [['', 'Domicile avant le mariage, sinon naissance'], ['birth', 'Lieu de naissance seulement'], ['resi', 'Domicile avant le mariage seulement']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get({what: 'marriages', pop: val(box, 'pop'), root: startId()}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {}), nm = id => (id ? names.get(id) || '' : ''), basis = val(box, 'basis');
            const pick = (b, rr) => (basis === 'birth' ? [nm(b), 'birth'] : basis === 'resi' ? [nm(rr), 'resi'] : nm(rr) ? [nm(rr), 'resi'] : [nm(b), 'birth']);
            s.rows = (r.rows || []).map(([, y, mp, h, hb, hr, wf, wb, wr]) => { const [from, hk] = pick(hb, hr), [to, wk] = pick(wb, wr);
                return {label: nm(mp), from, to, date: y === null ? '' : String(y), hk: from ? hk : '', wk: to ? wk : '', husband: r.people?.[h] || '', wife: r.people?.[wf] || ''}; });
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), basis, title: i18n('Jusqu’où on allait chercher son conjoint'), source: SRC(), time: {...(s.o?.time || {}), step: 100}};
            const ok = s.rows.filter(x => x.from && x.to).length; if (!ok) throw new Error(i18n('Aucun couple avec les deux lieux connus.'));
            io.apply(s); return i18n('{a}, dont {b} avec les deux lieux', {a: pl(s.rows.length, 'couple'), b: String(ok)});
        }),
    };
    const marSample = () => { const plan = [['Naves', 'Naves', 1712], ['Naves', 'Seilhac', 1725], ['Tulle', 'Naves', 1748], ['Gimel', 'Tulle', 1760], ['Seilhac', 'Chamboulive', 1771], ['Naves', 'Tulle', 1789],
        ['Tulle', 'Tulle', 1805], ['Tulle', 'Uzerche', 1822], ['Naves', 'Brive', 1838], ['Meymac', 'Ussel', 1851], ['Tulle', 'Égletons', 1866], ['Tulle', 'Limoges', 1884], ['Brive', 'Aurillac', 1902], ['Tulle', 'Clermont-Ferrand', 1921], ['Ussel', 'Limoges', 1935]];
        return plan.map(([a, b, y], i) => ({label: sp(b), from: sp(a), to: sp(b), date: String(y), hk: i % 3 ? 'resi' : 'birth', wk: 'birth', husband: who(i * 2), wife: who(i * 2 + 1)})); };
    add('marriagemap', {icon: '💍', label: 'Carte des mariages (jusqu’où on allait chercher son conjoint)', render: GC.remember(marriagemap), legend: 'bottom', time: timeOf(100, {yearKey: 'date'}),
        grids: [{key: 'rows', label: 'Les couples (un par ligne)', cols: [C('from', 'Lieu de l’époux'), C('to', 'Lieu de l’épouse'), C('date', 'Année du mariage', 'text', {ph: '1850'}), C('husband', 'Époux'), C('wife', 'Épouse'), C('label', 'Lieu du mariage')]}],
        options: [REC, C('same', 'Couples du même village', 'select', {choices: [['', 'Un anneau autour du village'], ['hide', 'Cachés (comptés dans le résumé)']]}),
            C('lineW', 'Épaisseur des traits', 'range', {min: .3, max: 3, step: .1, def: 1}), C('summary', 'Le résumé sous la carte', 'check', {def: true}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Jusqu’où on allait chercher son conjoint'), map: 'fr', source: i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND).')}, rows: marSample()}),
        fromApp: marApp, describe: spec => i18n('Carte des mariages : {n}.', {n: pl(rows(spec).length, 'couple')})});

    /* ═════════ ⏱ Temps de trajet de l'époque ═════════ */
    const MODES = {walk: ['🚶', 'À pied', () => 4.5], horse: ['🐎', 'À cheval', () => 8], coach: ['🚌', 'En diligence', y => (y < 1775 ? 5 : y < 1815 ? 7 : 9.5)],
        poste: ['🐴', 'Par les relais de poste (cheval de poste)', () => 13], train: ['🚂', 'En train', y => (y < 1842 ? 0 : y < 1870 ? 35 : 45)]};
    const RING_COL = ['#08306b', '#2171b5', '#4292c6', '#6baed6', '#9ecae1'];
    /** les anneaux : la vitesse du moyen choisi à cette époque, et la distance atteinte en 1 h, ½ journée, 1 journée, 2 jours, 4 jours */
    function ringsOf(o) {
        const mode = MODES[o.mode] ? o.mode : 'walk', year = optN(o, 'year', 1800, 1000, 2100), day = optN(o, 'dayHours', 10, 4, 16);
        let speed = MODES[mode][2](year), fallback = '';
        if (!speed) { speed = MODES.coach[2](year); fallback = 'coach'; }
        const hs = [[1, i18n('1 h')], [day / 2, i18n('½ journée')], [day, i18n('1 journée')], [day * 2, i18n('2 jours')], [day * 4, i18n('4 jours')]];
        return {mode, year, day, speed, fallback, rings: hs.map(([hh, label]) => ({h: hh, label, km: hh * speed}))};
    }
    const hoursText = (hh, day) => (hh * 60 < 1 ? i18n('sur place') : hh < 1 ? i18n('{n} min', {n: String(Math.max(1, Math.round(hh * 60)))}) : hh < day ? i18n('{n} h', {n: fmt(Math.round(hh * 2) / 2)}) : i18n('{n} jours de route', {n: fmt(Math.round(hh / day * 2) / 2)}));
    const POSTE_MEMO = new Map();
    /** de 1632 à 1850 : le plus court chemin sur les routes de poste de l'année (Dijkstra de app-lot-o-core.js), à cheval jusqu'au relais */
    function posteFor(P, year, org) {
        const C0 = ext.lotOCore, py = C0?.posteYear?.(P.years, year); if (!py) return null;
        const key = `${py}|${r2(org[0])}|${r2(org[1])}`; if (POSTE_MEMO.has(key)) return POSTE_MEMO.get(key);
        const flat = P.roads[String(py)] || [], ids = new Set(); for (let i = 0; i + 2 < flat.length; i += 3) { ids.add(flat[i]); ids.add(flat[i + 1]); }
        let r0 = null; ids.forEach(id => { const r = P.relays[id]; if (!r) return; const k = KM([org[0], org[1]], [r[1], r[0]]); if (!r0 || k < r0.km) r0 = {id, km: k}; });
        if (!r0) return null;
        const times = C0.posteTimes(flat, r0.id), lead = r0.km / 8;
        const out = {py, flat, r0, times, lead, relay: P.relays[r0.id][2], hoursTo: (lon, lat) => { const n = C0.nearestRelay(P.relays, times, lat, lon); return n ? {h: lead + n.minutes / 60 + n.km / 8, relay: P.relays[n.id][2]} : null; }};
        POSTE_MEMO.set(key, out); if (POSTE_MEMO.size > 20) POSTE_MEMO.delete(POSTE_MEMO.keys().next().value);
        return out;
    }
    function traveltime(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = locOf(spec, B0.list), R = ringsOf(o);
        const places = rows(spec).map(r => ({r, p: L.at(r.label)})).filter(x => x.p);
        const oLabel = str(o.origin) || str(spec.origin) || [...places].sort((a, b) => num(b.r.n) - num(a.r.n))[0]?.r.label || '';
        const org = oLabel ? L.at(oLabel) : null;
        let net = null, note = '';
        if (R.mode === 'poste' && org) {
            const P = want('poste', POSTE); if (!P && !errOf('poste')) return waitSvg(spec, W, i18n('🐴 Chargement des routes de poste…'));
            net = P ? posteFor(P, R.year, org) : null;
            if (!net) note = P ? i18n('Pas de routes de poste connues en {y} (l’app les a de 1632 à 1833, gardées jusqu’en 1850) : temps à vol d’oiseau.', {y: String(R.year)}) : `⚠ ${errOf('poste')}`;
        }
        if (R.fallback) note = i18n('Pas de train en {y} : les grandes lignes ouvrent de 1842 à 1860 environ. Temps en diligence.', {y: String(R.year)});
        const speed = R.speed, timeOfPlace = p => { if (net) { const t = net.hoursTo(p[0], p[1]); if (t) return {h: t.h, km: KM([org[0], org[1]], [p[0], p[1]]), relay: t.relay}; } const km = KM([org[0], org[1]], [p[0], p[1]]); return {h: km / speed, km}; };
        const bandOf = hh => { const i = R.rings.findIndex(x => hh <= x.h + 1e-9); return i < 0 ? R.rings.length : i; };
        // le cadrage : les lieux, le départ, et l'anneau d'une demi-journée
        const pts = places.map(x => [x.p[0], x.p[1]]); if (org) { pts.push([org[0], org[1]]); const k = R.rings[1].km; [[k, 0], [-k, 0], [0, k], [0, -k]].forEach(([dx, dy]) => pts.push([org[0] + dx / (111.2 * Math.max(.1, Math.cos(org[1] * Math.PI / 180))), org[1] + dy / 111.2])); }
        const F = frame(spec, W, fs, pts); if (F.wait) return F.wait;
        const {pr, w, h} = F;
        let svg = `<g data-c2-total="${places.length}"></g>` + F.open + '<g class="p4-iso">';
        if (org && !net) [...R.rings].reverse().forEach((g, j) => { const i = R.rings.length - 1 - j, ring = geoRing(pr, org[0], org[1], g.km); if (ring.length < 3) return;
            svg += `<path data-p4-ring="${i}" data-km="${r2(g.km)}" data-h="${r2(g.h)}" d="${poly(ring)}" fill="${RING_COL[i]}" fill-opacity=".1" stroke="${RING_COL[i]}" stroke-width="1.2" stroke-dasharray="${i ? '' : '3 3'}">${tip(`${g.label} · ${fmt(Math.round(g.km))} km`)}</path>`;
            const [lx, ly] = pr.p(org[0], org[1] + g.km / 111.2); if (Number.isFinite(lx) && ly > 8) svg += T(lx, ly + 7, `${g.label} · ${fmt(Math.round(g.km))} km`, {size: clamp(fs * .68, 7, 13), anchor: 'middle', weight: 700, fill: RING_COL[i], halo: 'rgba(255,255,255,.85)'}); });
        if (net) { // les routes de poste de l'année, colorées par le temps depuis le départ
            const P = DATA.get('poste').data, v = pr.view, mx = (v[2] - v[0]) * .1, my = (v[3] - v[1]) * .1, by = new Map();
            for (let i = 0; i + 2 < net.flat.length; i += 3) {
                const a = P.relays[net.flat[i]], b = P.relays[net.flat[i + 1]]; if (!a || !b) continue;
                if (Math.max(a[1], b[1]) < v[0] - mx || Math.min(a[1], b[1]) > v[2] + mx || Math.max(a[0], b[0]) < v[1] - my || Math.min(a[0], b[0]) > v[3] + my) continue;
                const t = Math.min(net.times.get(net.flat[i]) ?? Infinity, net.times.get(net.flat[i + 1]) ?? Infinity); if (!Number.isFinite(t)) continue;
                const band = bandOf(net.lead + t / 60), [x1, y1] = pr.p(a[1], a[0]), [x2, y2] = pr.p(b[1], b[0]); if (!Number.isFinite(x1) || !Number.isFinite(x2)) continue;
                by.set(band, (by.get(band) || '') + `M${r1(x1)},${r1(y1)}L${r1(x2)},${r1(y2)}`);
            }
            by.forEach((d, band) => { svg += `<path data-p4-road="${band}" d="${d}" fill="none" stroke="${RING_COL[band] || '#9a9a9a'}" stroke-width="1.6" stroke-linecap="round" stroke-opacity=".85"/>`; });
        }
        const timed = places.map(x => ({...x, t: org ? timeOfPlace(x.p) : null})).sort((a, b) => (a.t?.h ?? 0) - (b.t?.h ?? 0));
        timed.forEach(x => { const [cx, cy] = pr.p(x.p[0], x.p[1]); if (!Number.isFinite(cx)) return; const band = x.t ? bandOf(x.t.h) : 0;
            const lab = x.t ? `${x.p[2]} : ${hoursText(x.t.h, R.day)} (${fmt(Math.round(x.t.km))} km)` : x.p[2];
            svg += `<circle class="p4-tt" data-h="${x.t ? r2(x.t.h) : ''}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(clamp(w / 220, 3, 6))}" fill="${RING_COL[band] || '#7a7f88'}" stroke="#fff" stroke-width="1">${tip(lab)}</circle>`; });
        if (o.placeLabels !== 'none') [...timed].sort((a, b) => num(b.r.n) - num(a.r.n)).slice(0, o.placeLabels === 'all' ? 80 : 8).forEach(x => { const [cx, cy] = pr.p(x.p[0], x.p[1]); if (Number.isFinite(cx) && x.t) svg += T(cx + 6, cy - 6, `${x.p[2]} · ${hoursText(x.t.h, R.day)}`, {size: clamp(fs * .7, 7, 14), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); });
        if (org) { const [ox, oy] = pr.p(org[0], org[1]); if (Number.isFinite(ox)) svg += `<path d="M${r1(ox)},${r1(oy - 8)}L${r1(ox + 7)},${r1(oy)}L${r1(ox)},${r1(oy + 8)}L${r1(ox - 7)},${r1(oy)}Z" fill="#111" stroke="#fff" stroke-width="1.4">${tip(i18n('Départ : {p}', {p: org[2]}))}</path>` + T(ox + 10, oy + 10, i18n('Départ : {p}', {p: org[2]}), {size: clamp(fs * .78, 8, 15), weight: 800, fill: '#111', halo: 'rgba(255,255,255,.9)'}); }
        svg += '</g>' + F.close;
        let H = h;
        const lines = [];
        if (net) lines.push([i18n('Par les routes de poste de {y} : à cheval jusqu’au relais de {r}, puis de relais en relais (temps de poste sans les nuits ni les arrêts).', {y: String(net.py), r: net.relay}), {size: .74, fill: '#444'}]);
        else lines.push([i18n('À vol d’oiseau, approximatif : {v} km/h ({m}, vers {y}), une journée = {d} h de route.', {v: fmt(speed), m: i18n(MODES[R.fallback || R.mode][1]), y: String(R.year), d: String(R.day)}), {size: .74, fill: '#444'}]);
        if (note) lines.push([note, {size: .74, fill: '#a5552a'}]);
        if (o.table !== false && org && timed.length) lines.push([timed.filter(x => x.t).slice(0, 10).map(x => `${x.p[2]} ${hoursText(x.t.h, R.day)}`).join(' · '), {size: .72, fill: '#333'}]);
        if (net) lines.push([i18n('Routes de poste : Verdier, Giraud, Mimeur, Bretagnolle (2024), Zenodo — ODbL 1.0.'), {size: .66, fill: '#666'}]);
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!org) svg += emptyMsg(w, h, fs, 'Choisis le village de départ (Réglages) ou prends les lieux de ta généalogie (« Depuis l’app »).');
        const legend = R.rings.map((g, i) => ({label: `${g.label} · ${fmt(Math.round(g.km))} km`, color: RING_COL[i]})).concat([{label: i18n('Plus loin'), color: '#7a7f88'}]);
        if (net) legend.forEach((it, i) => { if (R.rings[i]) it.label = `≤ ${R.rings[i].label}`; });
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Temps de trajet depuis {p} : {n}.', {p: org?.[2] || '—', n: pl(places.length, 'lieu', 'lieux')})};
    }
    const ttApp = {
        html: () => pane('⏱ Les lieux de ta généalogie', 'Les lieux où vivait ta famille, et le temps qu’il fallait pour y aller. Départ : le lieu de naissance de la personne de départ (tu peux le changer dans les Réglages).',
            sel('mode', 'Comment on voyage', [['walk', '🚶 À pied (4,5 km/h)'], ['horse', '🐎 À cheval (8 km/h)'], ['coach', '🚌 En diligence'], ['poste', '🐴 Par les relais de poste (1632-1850)'], ['train', '🚂 En train (après 1842)']])
            + sel('year', 'À quelle époque', [['', 'Celle de ta famille (le milieu de ses dates)'], ['1700', '1700'], ['1789', '1789'], ['1830', '1830'], ['1880', '1880'], ['1920', '1920']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get({what: 'places', pop: val(box, 'pop'), root: startId()}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).filter(x => names.has(x[0])).map(([id, n, people, y0, y1]) => ({label: names.get(id), n: String(n), people: String(people), from: y0 === null ? '' : String(y0), to: y1 === null ? '' : String(y1)}));
            s.origin = r.origin && names.has(r.origin) ? names.get(r.origin) : '';
            const mids = (r.rows || []).filter(x => x[3] !== null && x[4] !== null).map(x => (x[3] + x[4]) / 2);
            const year = val(box, 'year') || String(mids.length ? Math.round(median(mids)) : 1800);
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), mode: val(box, 'mode'), year, origin: '', title: i18n('Temps de trajet de l’époque'), source: SRC()};
            if (!s.rows.length) throw new Error(i18n('Aucun lieu avec une position pour ce choix.'));
            io.apply(s); return pl(s.rows.length, 'lieu', 'lieux');
        }),
    };
    const ttSample = () => [['Naves', 14], ['Tulle', 22], ['Seilhac', 6], ['Brive', 5], ['Ussel', 3], ['Meymac', 4], ['Égletons', 3], ['Uzerche', 2], ['Gimel', 4], ['Argentat', 2], ['Treignac', 2], ['Limoges', 1], ['Aurillac', 1], ['Chamboulive', 3]]
        .map(([p, n]) => ({label: sp(p), n: String(n)}));
    add('traveltime', {icon: '⏱', label: 'Temps de trajet de l’époque (à pied, à cheval, en diligence…)', render: GC.remember(traveltime), legend: 'bottom',
        prep: async s => { if (s.o?.mode === 'poste') await loadPoste(); },
        grids: [{key: 'rows', label: 'Les lieux de la famille (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('n', 'Nombre d’événements', 'number')]}],
        options: [REC, C('origin', 'Village de départ (vide : le lieu de naissance de la personne de départ, sinon le plus fréquent)', 'text', {ph: 'Tulle'}),
            C('mode', 'Comment on voyage', 'select', {choices: [['walk', '🚶 À pied (4,5 km/h)'], ['horse', '🐎 À cheval (8 km/h)'], ['coach', '🚌 En diligence (5 à 9,5 km/h selon l’époque)'], ['poste', '🐴 Par les relais de poste (1632-1850)'], ['train', '🚂 En train (après 1842)']]}),
            C('year', 'Époque (une année)', 'number', {min: 1000, max: 2100, def: 1800}), C('dayHours', 'Heures de route dans une journée', 'range', {min: 4, max: 16, step: 1, def: 10}),
            C('table', 'Les temps sous la carte', 'check', {def: true}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Temps de trajet de l’époque'), map: 'fr', mode: 'walk', year: 1800, origin: sp('Tulle'), source: i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND).')}, rows: ttSample()}),
        fromApp: ttApp, describe: spec => i18n('Temps de trajet : {n}.', {n: pl(rows(spec).length, 'lieu', 'lieux')})});

    /* ═════════ 🏛 Avec les frontières de l'époque ═════════ */
    const TER_COL = ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#a6761d', '#1f78b4', '#b2df8a', '#fb9a99'];
    /** les frontières d'une année : CShapes (1816-2019, le monde dès 1886), avant 1816 la carte ancienne la plus proche avant ; sinon null (rien d'inventé) */
    function bordersAt(D, y) {
        if (!D || !Number.isFinite(y)) return null;
        const M = ext.mondeContexte, CT = ext.chateauxTerritoires;
        if (D.B && M && y >= 1816 && y <= 2019) {
            const B = D.B, d = Math.round(y) * 10000 + 701;
            return {src: 'cshapes', year: Math.round(y), list: M.entsAt(B, d).map(e => ({key: 'c' + e.gw, name: M.nameAt(B, e.gw, d), box: B.raw.box[e.g].map(v => v * B.q), polys: () => M.rings(B, e.g)})),
                find: (lon, lat) => { const r = M.lookup(B, lat, lon, d); return r ? {key: 'c' + r.gw, name: r.label} : null; }};
        }
        if (D.Mp && CT && y >= -1 && y < 1816) {
            const sy = CT.snapYear(D.Mp, y); if (sy == null) return null;
            return {src: 'maps', year: sy, list: D.Mp.snaps[sy].map(f => ({key: 'h' + fold(f.n), name: f.n, box: f.sh.box, polys: () => f.sh.polys()})),
                find: (lon, lat) => { const r = CT.snapAt(D.Mp, y, lat, lon); return r ? {key: 'h' + fold(r.name), name: r.name} : null; }};
        }
        return null;
    }
    /** le pays (ou territoire) d'un point une année donnée, si l'app a ses frontières : {name, src, year} ou null */
    const territoryOf = (lon, lat, y) => { const D = DATA.get('borders')?.data, Bd = bordersAt(D, y), t = Bd?.find(lon, lat); return t ? {name: t.name, src: Bd.src, year: Bd.year} : null; };
    const yearShown = (o, ys) => (Number.isFinite(o.__year) ? Math.round(o.__year) : String(o.year ?? '').trim() !== '' && Number.isFinite(num(o.year)) ? Math.round(num(o.year)) : ys.length ? Math.round(median(ys)) : 1850);
    function bordermap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const D = want('borders', BORDERS); if (!D && !errOf('borders')) return waitSvg(spec, W, i18n('🏛 Chargement des frontières de l’époque…'));
        const L = locOf(spec, B0.list), evs = rows(spec).map(r => ({r, p: L.at(r.label), y: yearOf(r.date)})).filter(x => x.p);
        const Y = yearShown(o, evs.map(x => x.y).filter(y => y !== null)), win = opt(o, 'window', '');
        const shown = evs.filter(x => (win === 'all' ? true : x.y === null ? false : win === 'upto' ? x.y <= Y : Math.abs(x.y - Y) <= Number(win || 25)));
        const Bd = bordersAt(D, Y);
        const F = frame(spec, W, fs, evs.map(x => [x.p[0], x.p[1]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, n = new Map();
        shown.forEach(x => { x.t = Bd ? Bd.find(x.p[0], x.p[1]) : null; if (x.t) { const e = n.get(x.t.key) || {name: x.t.name, n: 0}; e.n++; n.set(x.t.key, e); } });
        const order = [...n].sort((a, b) => b[1].n - a[1].n).map(([k]) => k), colOf = k => (order.includes(k) ? TER_COL[order.indexOf(k) % TER_COL.length] : '#9a9a9a');
        let svg = `<g data-c2-total="${shown.length}"></g>` + F.open;
        if (Bd) { // les frontières de l'année, celles qui touchent le cadre
            const v = pr.view, mx = (v[2] - v[0]) * .3 + .5, my = (v[3] - v[1]) * .3 + .5;
            Bd.list.forEach(e => { const b = e.box; if (b[2] < v[0] - mx || b[0] > v[2] + mx || b[3] < v[1] - my || b[1] > v[3] + my) return;
                let d = ''; for (const pp of e.polys()) for (const r of pp) { let seg = '', lx = NaN, ly = NaN; for (let i = 0; i + 1 < r.length; i += 2) { const [x, y] = pr.p(r[i], r[i + 1]); if (!Number.isFinite(x)) continue; if (seg && Math.abs(x - lx) < .7 && Math.abs(y - ly) < .7) continue; seg += `${seg ? 'L' : 'M'}${r1(x)},${r1(y)}`; lx = x; ly = y; } if (seg) d += seg + 'Z'; }
                if (!d) return; const hit = n.has(e.key);
                svg += `<path data-p4-terr="${esc(e.key)}" d="${d}" fill="${hit ? colOf(e.key) : 'none'}" fill-opacity="${hit ? .22 : 0}" fill-rule="evenodd" stroke="${hit ? colOf(e.key) : '#5b5f66'}" stroke-width="${hit ? 1.6 : .8}" stroke-linejoin="round">${tip(e.name)}</path>`; });
        }
        shown.forEach(x => { const [cx, cy] = pr.p(x.p[0], x.p[1]); if (!Number.isFinite(cx)) return;
            const lab = `${x.p[2]}${x.y !== null ? ', ' + x.y : ''}${x.r.what ? ' (' + x.r.what + ')' : ''} : ${x.t ? x.t.name : i18n('hors des frontières connues')}`;
            svg += `<circle class="p4-bev" data-terr="${esc(x.t?.name || '')}" cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(clamp(w / 200, 3, 6))}" fill="${x.t ? colOf(x.t.key) : '#9a9a9a'}" stroke="#fff" stroke-width="1">${tip(lab)}</circle>`; });
        svg += placeNames(spec, F, shown.map(x => ({lon: x.p[0], lat: x.p[1], place: x.p[2]})), fs);
        svg += title(Bd && Bd.src === 'maps' && Bd.year !== Y ? i18n('{y} (carte de {m})', {y: String(Y), m: String(Bd.year)}) : String(Y), fs);
        svg += F.close;
        let H = h; const lines = [];
        if (!D) lines.push([`⚠ ${errOf('borders')}`, {fill: '#a5552a', size: .78}]);
        else if (!Bd) lines.push([i18n('Pas de frontières connues pour {y} : l’app en a de l’an 1 à 2019 (cartes anciennes avant 1816, CShapes ensuite). Rien n’est inventé.', {y: String(Y)}), {fill: '#a5552a', size: .78}]);
        else if (Bd.src === 'maps') lines.push([i18n('Frontières de la carte ancienne de {m} (la plus proche avant {y}), tracé simplifié (≈ 3 km) : historical-basemaps, A. Ourednik et contributeurs (GPL-3.0).', {m: String(Bd.year), y: String(Y)}), {size: .7, fill: '#555'}]);
        else lines.push([i18n('Frontières de {y} : CShapes 2.0 et CShapes-Europe (ETH Zürich, CC BY-NC-SA 4.0), tracé simplifié.', {y: String(Y)}) + (Y < 1886 ? ' ' + i18n('Avant 1886 : l’Europe seulement.') : ''), {size: .7, fill: '#555'}]);
        const out = shown.filter(x => !x.t).length;
        if (evs.length) lines.push([i18n('{n} montrés ({w}) ; {k} hors des frontières connues.', {n: pl(shown.length, 'événement'), w: win === 'all' ? i18n('toutes les dates') : win === 'upto' ? i18n('jusqu’en {y}', {y: String(Y)}) : i18n('à {k} ans près', {k: String(Number(win || 25))}), k: String(out)}), {size: .74, fill: '#444'}]);
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!evs.length) svg += emptyMsg(w, h, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const legend = order.map(k => ({label: `${n.get(k).name} · ${n.get(k).n}`, color: colOf(k)})).concat(out ? [{label: `${i18n('Hors des frontières connues')} · ${out}`, color: '#9a9a9a'}] : []);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Avec les frontières de {y} : {n}.', {y: String(Y), n: pl(shown.length, 'événement')})};
    }
    const evApp = (head, help) => ({
        html: () => pane(head, help, sel('ev', 'Quels événements', [['all', 'Naissances, mariages, décès et domiciles'], ['births', 'Les naissances'], ['marriages', 'Les mariages'], ['deaths', 'Les décès'], ['residences', 'Les domiciles et recensements']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get({what: 'events', ev: val(box, 'ev'), pop: val(box, 'pop'), root: startId()}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).filter(e => names.has(e[1])).map(([pid, plc, y, tag]) => ({label: names.get(plc), date: y === null ? '' : String(y), what: tagWord(tag), name: r.people?.[pid] || ''}));
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), year: '', source: SRC(), time: {...(s.o?.time || {}), show: true}}; // l'année des frontières : le milieu des nouvelles dates
            if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.'));
            io.apply(s); return pl(s.rows.length, 'événement');
        }),
    });
    const bdSample = () => { const plan = [['Naves', 1795, 'naissance'], ['Tulle', 1821, 'mariage'], ['Chambéry', 1842, 'naissance'], ['Nice', 1848, 'naissance'], ['Chambéry', 1856, 'mariage'], ['Tulle', 1850, 'décès'], ['Brive', 1838, 'naissance'],
        ['Strasbourg', 1866, 'naissance'], ['Strasbourg', 1880, 'mariage'], ['Metz', 1889, 'naissance'], ['Metz', 1912, 'décès'], ['Nice', 1870, 'mariage'], ['Paris', 1875, 'domicile'], ['Lyon', 1861, 'domicile'], ['Ussel', 1830, 'naissance']];
        return plan.map(([p, y, wh], i) => ({label: sp(p), date: String(y), what: wh, name: who(i)})); };
    const yrange = (spec, lo = -1, hi = 2019) => { const ys = rows(spec).map(r => yearOf(r.date)).filter(y => y !== null && y >= lo && y <= hi); return ys.length ? [Math.min(...ys), Math.max(...ys)] : [NaN, NaN]; };
    const yearTime = (lo, hi) => ({range: spec => yrange(spec, lo, hi), at: (spec, y) => { spec.o = {...(spec.o || {}), __year: y}; return spec; }});
    add('bordermap', {icon: '🏛', label: 'Avec les frontières de l’époque (pays et territoires de l’année choisie)', render: GC.remember(bordermap), legend: 'bottom', time: yearTime(-1, 2019),
        prep: async () => { await loadBorders(); },
        grids: [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'}), C('what', 'Événement'), C('name', 'Personne')]}],
        options: [REC, C('year', 'Année des frontières (vide : le milieu des dates)', 'number', {min: -1, max: 2019}),
            C('window', 'Événements montrés', 'select', {choices: [['', 'À 25 ans près de cette année'], ['10', 'À 10 ans près'], ['50', 'À 50 ans près'], ['upto', 'Tous jusqu’à cette année'], ['all', 'Tous, quelle que soit leur date']]}),
            PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Avec les frontières de l’époque'), map: 'eu', year: 1850, time: {show: true, step: 5}, source: i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND).')}, rows: bdSample()}),
        fromApp: evApp('🏛 Les événements de ta généalogie', 'Chaque événement placé dans le pays ou le territoire de l’année choisie (curseur ▶). Les frontières viennent des cartes livrées avec l’app : rien n’est inventé.'),
        describe: spec => i18n('Avec les frontières de l’époque : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ 🛡 Carte de la certitude ═════════ */
    const LV = [['proved', 'Prouvé', '#1a9850'], ['probable', 'Probable', '#2c7fb8'], ['supposed', 'Supposé', '#e6a700'], ['unsourced', 'Sans source', '#9e9e9e'], ['refuted', 'Réfuté', '#d7301f']];
    const LVC = Object.fromEntries(LV.map(x => [x[0], x[2]])), WEAK = {proved: 0, probable: 1, supposed: 2, unsourced: 3, refuted: 4};
    const levelOf = v => { const f = fold(v); if (LVC[v]) return v; if (/^prouv|^proved|^certain/.test(f)) return 'proved'; if (/^probab/.test(f)) return 'probable'; if (/^suppos|^possib|^estim/.test(f)) return 'supposed'; if (/^refut/.test(f)) return 'refuted'; return 'unsourced'; };
    const FRAGILE = new Set(['supposed', 'unsourced', 'refuted']);
    /** par lieu : les événements de chaque niveau ; les comptes ; les lieux fragiles (part d'événements non prouvés ≥ seuil, au moins 2) */
    function certaintyStats(spec, at) {
        const o = spec.o || {}, share = optN(o, 'fragile', 50, 10, 100) / 100, g = new Map(), counts = Object.fromEntries(LV.map(x => [x[0], 0]));
        rows(spec).forEach(r => { const p = at(r.label); if (!p) return; const lv = levelOf(r.level); counts[lv]++; const k = `${r2(p[0])}|${r2(p[1])}`; let x = g.get(k); if (!x) g.set(k, x = {p, by: Object.fromEntries(LV.map(l => [l[0], 0])), n: 0}); x.by[lv]++; x.n++; });
        const places = [...g.values()].map(x => ({...x, weak: LV.map(l => l[0]).filter(l => FRAGILE.has(l)).reduce((s, l) => s + x.by[l], 0)})).sort((a, b) => b.n - a.n);
        places.forEach(x => { x.fragile = x.n >= 2 && x.weak / x.n >= share - 1e-9; });
        return {counts, places, fragile: places.filter(x => x.fragile).sort((a, b) => b.weak - a.weak || b.n - a.n)};
    }
    function certaintymap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = locOf(spec, B0.list), S = certaintyStats(spec, L.at);
        const F = frame(spec, W, fs, S.places.map(x => [x.p[0], x.p[1]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, draw = opt(o, 'draw', ''), only = opt(o, 'only', ''), maxN = Math.max(1, ...S.places.map(x => x.n)), rMax = clamp(w / 34, 6, 26) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${rows(spec).length}"></g>` + F.open + '<g class="p4-cert">';
        S.places.forEach(x => {
            const [cx, cy] = pr.p(x.p[0], x.p[1]); if (!Number.isFinite(cx)) return;
            const rr = Math.max(3.5, rMax * Math.sqrt(x.n / maxN)), parts = LV.filter(l => x.by[l[0]]), faded = only === 'fragile' && !x.fragile;
            const lab = `${x.p[2]} : ${parts.map(l => `${i18n(l[1])} ${x.by[l[0]]}`).join(', ')}${x.fragile ? ' · ' + i18n('fragile') : ''}`;
            let shape = '';
            if (draw === '' && parts.length > 1 && rr >= 6) { let a0 = -Math.PI / 2; parts.forEach(l => { const a1 = a0 + Math.PI * 2 * x.by[l[0]] / x.n; shape += `<path d="${slice(cx, cy, rr, a0, a1)}" fill="${l[2]}" stroke="#fff" stroke-width=".8"/>`; a0 = a1; }); }
            else { const pick = draw === 'weak' ? [...parts].sort((a, b) => WEAK[b[0]] - WEAK[a[0]])[0] : [...parts].sort((a, b) => x.by[b[0]] - x.by[a[0]] || WEAK[b[0]] - WEAK[a[0]])[0]; shape = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${pick[2]}" fill-opacity=".9" stroke="#fff" stroke-width="1"/>`; }
            if (x.fragile) shape += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr + 3)}" fill="none" stroke="#d7301f" stroke-width="1.6" stroke-dasharray="3 2"/>`;
            svg += `<g class="p4-cpt" data-place="${esc(x.p[2])}" data-n="${x.n}"${faded ? ' opacity=".25"' : ''}>${tip(lab)}${shape}</g>`;
            if (o.placeLabels !== 'none' && (o.placeLabels === 'all' || x.fragile || S.places.indexOf(x) < 6)) svg += T(cx + rr + 3, cy, x.p[2], {size: clamp(fs * .72, 7, 14), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'});
        });
        svg += '</g>' + F.close;
        let H = h; const total = Object.values(S.counts).reduce((a, b) => a + b, 0), lines = [];
        if (total) {
            lines.push([i18n('Où l’arbre est fragile : {list}', {list: S.fragile.length ? S.fragile.slice(0, 5).map(x => `${x.p[2]} (${x.weak}/${x.n})`).join(', ') : i18n('aucun lieu pour ce seuil')}), {weight: 700, size: .82, fill: S.fragile.length ? '#a12a1a' : '#1d1d1f'}]);
            lines.push([i18n('{p} % des événements placés sont prouvés, {q} % sans source.', {p: String(Math.round(S.counts.proved / total * 100)), q: String(Math.round(S.counts.unsourced / total * 100))}), {size: .76}]);
            lines.push([i18n('Prouvé : acte cité ou dossier de preuve · Probable : source secondaire, ou fiabilité « certain » ou « déduit » · Supposé : source peu sûre, date estimée ou « doute » · Sans source : rien de cité.'), {size: .64, fill: '#666'}]);
        }
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les événements et leurs sources (« Depuis l’app »).');
        const legend = LV.map(l => ({label: `${i18n(l[1])} · ${S.counts[l[0]]}`, color: l[2]})).concat(S.fragile.length ? [{label: i18n('Lieu fragile (entouré)'), color: '#d7301f', type: 'dash'}] : []);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Carte de la certitude : {n}, {k} lieux fragiles.', {n: pl(total, 'événement'), k: String(S.fragile.length)})};
    }
    const certApp = {
        html: () => pane('🛡 Tes événements et leurs sources', 'La solidité de chaque événement placé : un dossier de preuve d’abord, sinon les citations et leur qualité, sinon la fiabilité notée sur l’événement.', sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get({what: 'certainty', pop: val(box, 'pop'), root: startId()}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).filter(e => names.has(e[1])).map(([, plc, y, tag, level, , pid]) => ({label: names.get(plc), level, date: y === null ? '' : String(y), what: tagWord(tag), name: r.people?.[pid] || ''}));
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), title: i18n('Où l’arbre est fragile'), source: SRC()};
            if (!s.rows.length) throw new Error(i18n('Aucun événement avec un lieu pour ce choix.'));
            io.apply(s); return pl(s.rows.length, 'événement');
        }),
    };
    const certSample = () => { const plan = [['Naves', ['proved', 'proved', 'proved', 'probable', 'proved']], ['Tulle', ['proved', 'probable', 'probable', 'proved', 'supposed', 'proved']], ['Seilhac', ['unsourced', 'supposed', 'unsourced']],
        ['Meymac', ['supposed', 'unsourced', 'refuted', 'probable']], ['Brive', ['proved', 'probable']], ['Ussel', ['unsourced', 'unsourced']], ['Gimel', ['probable', 'supposed']], ['Uzerche', ['proved']], ['Égletons', ['unsourced', 'probable', 'supposed']]];
        const out = []; plan.forEach(([p, lv], i) => lv.forEach((l, k) => out.push({label: sp(p), level: l, date: String(1700 + i * 17 + k * 9), what: ['naissance', 'mariage', 'décès'][k % 3], name: who(i + k)}))); return out; };
    add('certaintymap', {icon: '🛡', label: 'Carte de la certitude (où l’arbre est fragile)', render: GC.remember(certaintymap), legend: 'bottom',
        grids: [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('level', 'Solidité', 'select', {choices: LV.map(l => [l[0], l[1]])}), C('date', 'Date ou année', 'text', {ph: '1850'}), C('what', 'Événement'), C('name', 'Personne')]}],
        options: [REC, C('draw', 'Dessin', 'select', {choices: [['', 'Camembert par lieu'], ['main', 'La couleur du niveau le plus fréquent'], ['weak', 'La couleur du niveau le plus faible']]}),
            C('fragile', 'Un lieu est fragile quand ses événements non prouvés font au moins', 'select', {choices: [['', '50 %'], ['30', '30 %'], ['70', '70 %']]}),
            C('only', 'Lieux montrés', 'select', {choices: [['', 'Tous'], ['fragile', 'Les lieux fragiles en avant (les autres pâlis)']]}),
            C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('Où l’arbre est fragile'), map: 'fr', source: i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND).')}, rows: certSample()}),
        fromApp: certApp, describe: spec => i18n('Carte de la certitude : {n}.', {n: pl(rows(spec).length, 'événement')})});

    /* ═════════ ➰ Flux regroupés ═════════ */
    const FLOW_COL = ['#b2182b', '#2166ac', '#1b7837', '#762a83', '#e08214', '#01665e', '#c51b7d', '#4d4d4d'];
    /** additionne les déplacements zone à zone : list = [{a, b, n}] (a, b : [lon, lat, nom]), zoneOf(point) → {id, name, lon, lat} */
    function flowsAgg(list, zoneOf, top = 10) {
        const agg = new Map(); let inside = 0, unknown = 0;
        list.forEach(x => { const za = zoneOf(x.a), zb = zoneOf(x.b), k0 = Math.max(0, num(x.n) || 1); if (!za || !zb) { unknown += k0; return; } if (za.id === zb.id) { inside += k0; return; }
            const k = za.id + '→' + zb.id; let e = agg.get(k); if (!e) agg.set(k, e = {from: za, to: zb, n: 0}); e.n += k0; });
        const all = [...agg.values()].sort((a, b) => b.n - a.n || String(a.from.name).localeCompare(String(b.from.name)));
        const shown = top > 0 ? all.slice(0, top) : all, rest = all.slice(shown.length);
        return {all, shown, rest: {k: rest.length, n: rest.reduce((s, e) => s + e.n, 0)}, inside, unknown};
    }
    const inBox = (z, lon, lat) => lon >= z.bbox[0] && lon <= z.bbox[2] && lat >= z.bbox[1] && lat <= z.bbox[3];
    function zoneAtPt(base, lon, lat) {
        if (!base) return null; let best = null, area = Infinity;
        for (const z of base.zones) { if (!inBox(z, lon, lat)) continue; if (GC.inZone(z, lon, lat)) return z; const a = (z.bbox[2] - z.bbox[0]) * (z.bbox[3] - z.bbox[1]); if (a < area) { area = a; best = z; } }
        return best;
    }
    const LEVEL_BASE = {dep: 'fr-departements', reg: 'fr-regions'};
    function zoneFn(level) {
        const memo = new Map(), world = GC.loaded('monde-110m'), fr = LEVEL_BASE[level] ? GC.loaded(LEVEL_BASE[level]) : null;
        const of = (base, p, pre) => { const z = zoneAtPt(base, p[0], p[1]); return z ? {id: pre + z.id, name: z.name, lon: z.label[0], lat: z.label[1]} : null; };
        return p => { const k = `${r2(p[0])}|${r2(p[1])}`; if (memo.has(k)) return memo.get(k);
            const z = level === 'place' ? {id: 'p' + k, name: p[2] || '', lon: p[0], lat: p[1]} : (fr ? of(fr, p, level[0]) : null) || of(world, p, 'w');
            memo.set(k, z); return z; };
    }
    function flowsmap(spec, W, fs) {
        const o = spec.o || {}, level = ['dep', 'reg', 'pays', 'place'].includes(o.level) ? o.level : 'dep';
        const need = GC.needBases(spec, W, ['monde-110m', LEVEL_BASE[level] || '']); if (need) return need;
        const B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = locOf(spec, B0.list), list = rows(spec).map(r => ({a: L.at(r.from), b: L.at(r.to), n: String(r.n ?? '').trim() === '' ? 1 : num(r.n)})).filter(x => x.a && x.b);
        const top = o.top === 'all' ? 0 : optN(o, 'top', 10, 1, 500), A0 = flowsAgg(list, zoneFn(level), top);
        const pts = A0.shown.flatMap(e => [[e.from.lon, e.from.lat], [e.to.lon, e.to.lat]]);
        const F = frame(spec, W, fs, pts.length ? pts : list.flatMap(x => [[x.a[0], x.a[1]], [x.b[0], x.b[1]]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, maxN = Math.max(1, ...A0.shown.map(e => e.n)), wmax = clamp(w / 45, 4, 22) * clamp(num(o.lineW) || 1, .3, 3);
        const byFrom = opt(o, 'color', '') === 'from', zc = new Map(), colOf = e => { if (!byFrom) return color(o.lineColor, '#b2182b'); if (!zc.has(e.from.id)) zc.set(e.from.id, FLOW_COL[zc.size % FLOW_COL.length]); return zc.get(e.from.id); };
        const uid = 'p4f' + Math.random().toString(36).slice(2, 7), arrow = opt(o, 'arrow', '') !== 'none', widthOf = e => Math.max(1, wmax * e.n / maxN);
        // une flèche par trait, à sa couleur, de taille bornée (un trait épais ne fait pas une flèche géante)
        let svg = `<g data-c2-total="${list.length}"></g>` + F.open + (arrow ? `<defs>${A0.shown.map((e, i) => { const s0 = clamp(widthOf(e) * 1.6 + 5, 7, 22); return `<marker id="${uid}m${i}" viewBox="0 0 10 10" refX="7" refY="5" markerUnits="userSpaceOnUse" markerWidth="${r1(s0)}" markerHeight="${r1(s0)}" orient="auto"><path d="M0,0L10,5L0,10z" fill="${colOf(e)}"/></marker>`; }).join('')}</defs>` : '') + '<g class="p4-flows">';
        // 〰 faisceaux (o.bundle, force en %) : les traits proches et de même sens regroupés en câbles (GC.bundleFlows, heritage-diagram-cartes.js)
        const bundle = clamp(num(o.bundle), 0, 100) / 100, BL = bundle > 0 && GC.bundleFlows ? (() => { const at = new Map(), segs = []; A0.shown.forEach((e, i) => { const a = pr.p(e.from.lon, e.from.lat), b = pr.p(e.to.lon, e.to.lat); if (![...a, ...b].every(Number.isFinite)) return; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, cut = Math.min(l * .25, 6 + widthOf(e)); at.set(i, segs.length); segs.push([a[0], a[1], b[0] - (b[0] - a[0]) / l * cut, b[1] - (b[1] - a[1]) / l * cut, e.n]); }); const P = GC.bundleFlows(segs, {strength: bundle}); return i => (at.has(i) ? P[at.get(i)] : null); })() : null;
        [...A0.shown].reverse().forEach(e => {
            const [x1, y1] = pr.p(e.from.lon, e.from.lat), [x2, y2] = pr.p(e.to.lon, e.to.lat); if (!Number.isFinite(x1) || !Number.isFinite(x2)) return;
            const bp = BL && BL(A0.shown.indexOf(e));
            const wd = widthOf(e), c = colOf(e), lab = `${e.from.name} → ${e.to.name} : ${pl(e.n, 'personne')}`;
            // le trait s'arrête un peu avant le point d'arrivée, pour que la flèche se voie
            const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy) || 1, cut = Math.min(len * .25, 6 + wd), ex = x2 - dx / len * cut, ey = y2 - dy / len * cut;
            svg += `<path data-p4-flow="${esc(e.from.id + '→' + e.to.id)}" data-n="${e.n}" d="${bp ? GC.polyPath(bp) : curve(x1, y1, ex, ey, .2)}"${bp ? ' data-bundled="1"' : ''} fill="none" stroke="${c}" stroke-width="${r2(wd)}" stroke-opacity=".78" stroke-linecap="round"${arrow ? ` marker-end="url(#${uid}m${A0.shown.indexOf(e)})"` : ''}>${tip(lab)}</path>`;
        });
        const nodes = new Map(); A0.shown.forEach(e => { [[e.from, 'out'], [e.to, 'in']].forEach(([z, k]) => { const x = nodes.get(z.id) || {z, out: 0, in: 0}; x[k] += e.n; nodes.set(z.id, x); }); });
        [...nodes.values()].sort((a, b) => (b.out + b.in) - (a.out + a.in)).forEach((x, i) => { const [cx, cy] = pr.p(x.z.lon, x.z.lat); if (!Number.isFinite(cx)) return;
            svg += `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="3.4" fill="#111" stroke="#fff" stroke-width="1">${tip(`${x.z.name} : ${i18n('{a} partis, {b} arrivés', {a: String(x.out), b: String(x.in)})}`)}</circle>`;
            if (o.placeLabels !== 'none' && (o.placeLabels === 'all' || i < 10)) svg += T(cx + 5, cy - 6, x.z.name, {size: clamp(fs * .72, 7, 14), weight: 600, fill: '#1d1d1f', halo: 'rgba(255,255,255,.85)'}); });
        svg += '</g>' + F.close;
        let H = h; const lines = [];
        if (list.length) {
            lines.push([i18n('{a} flux dessinés sur {b}. Sans changer de zone : {d}.', {a: String(A0.shown.length), b: String(A0.all.length), d: pl(A0.inside, 'personne')}), {size: .76}]);
            lines.push([i18n('Épaisseur proportionnelle au nombre de personnes. D’où à où : le lieu de naissance, puis le lieu du décès (ou le dernier domicile).'), {size: .68, fill: '#666'}]);
        }
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!rows(spec).length) svg += emptyMsg(w, h, fs, 'Prends les déplacements de ta généalogie (« Depuis l’app »).');
        else if (!A0.all.length) svg += emptyMsg(w, h, fs, 'Aucun déplacement d’une zone à une autre pour ce choix.');
        const legend = A0.shown.slice(0, 8).map(e => ({label: `${e.from.name} → ${e.to.name} · ${e.n}`, color: colOf(e), type: 'line', width: Math.max(1.5, Math.min(6, 6 * e.n / maxN))}))
            .concat(A0.shown.length > 8 ? [{label: i18n('+ {k} autres traits sur la carte', {k: String(A0.shown.length - 8)}), color: '#9a9a9a', type: 'line', width: 1}] : [])
            .concat(A0.rest.k ? [{label: i18n('+ {k} autres flux, pas dessinés · {n}', {k: String(A0.rest.k), n: pl(A0.rest.n, 'personne')}), color: '#cfcfcf'}] : []);
        return {h: H, svg, legend, geo: F.geo, desc: i18n('Flux regroupés : {a} entre {b}.', {a: pl(A0.all.reduce((s, e) => s + e.n, 0), 'personne'), b: pl(nodes.size, 'zone')})};
    }
    const flowApp = {
        html: () => pane('➰ Les déplacements de ta généalogie', 'Pour chaque personne : son lieu de naissance, puis le lieu de son décès (ou son dernier domicile). Jamais un vivant ni une fiche confidentielle.',
            sel('to', 'Jusqu’où', [['death', 'Le lieu du décès (sinon le dernier domicile)'], ['last', 'Le dernier domicile connu']]) + sel('level', 'Regrouper par', [['dep', 'Département'], ['reg', 'Région'], ['pays', 'Pays'], ['place', 'Commune']]) + sel('pop', 'Qui', POP)),
        bind: (box, io) => bindGo(box, async () => {
            const r = await get({what: 'flows', to: val(box, 'to'), pop: val(box, 'pop'), root: startId()}); if (r.error) throw new Error(r.error);
            const s = io.spec(), names = placesOf(s, r.places || {});
            s.rows = (r.rows || []).filter(e => names.has(e[1]) && names.has(e[2])).map(([pid, a, b, y0, y1]) => ({from: names.get(a), to: names.get(b), n: '1', date: y1 === null ? (y0 === null ? '' : String(y0)) : String(y1), name: r.people?.[pid] || '', pid: Number(pid) || 0})); // pid : « Qui est compté » (heritage-diagram-options.js, wirePeople)
            keepUnplaced(s, r.unplaced); s.o = {...(s.o || {}), level: val(box, 'level'), title: i18n('D’où à où : les flux de la famille'), source: SRC()};
            if (!s.rows.length) throw new Error(i18n('Aucun déplacement avec les deux lieux connus.'));
            io.apply(s); return pl(s.rows.length, 'personne');
        }),
    };
    const flowSample = () => { const plan = [['Naves', 'Tulle', 9], ['Tulle', 'Paris', 7], ['Brive', 'Paris', 5], ['Ussel', 'Clermont-Ferrand', 4], ['Tulle', 'Limoges', 3], ['Brive', 'Bordeaux', 3], ['Meymac', 'Lyon', 2], ['Seilhac', 'Tulle', 4],
        ['Aurillac', 'Tulle', 2], ['Tulle', 'Strasbourg', 1], ['Argentat', 'Paris', 2], ['Uzerche', 'Limoges', 2]];
        return plan.map(([a, b, n], i) => ({from: sp(a), to: sp(b), n: String(n), date: String(1850 + i * 6), name: who(i)})); };
    add('flowsmap', {icon: '➰', label: 'Flux regroupés (migrations de zone à zone, les plus forts)', render: GC.remember(flowsmap), legend: 'bottom',
        grids: [{key: 'rows', label: 'Les déplacements (un par ligne)', cols: [C('from', 'D’où (lieu)'), C('to', 'Vers où (lieu)'), C('n', 'Combien de personnes', 'number'), C('date', 'Date ou année', 'text', {ph: '1880'}), C('name', 'Personne')]}],
        options: [REC, C('level', 'Regrouper par', 'select', {choices: [['dep', 'Département (hors de France : le pays)'], ['reg', 'Région (hors de France : le pays)'], ['pays', 'Pays'], ['place', 'Commune (sans regrouper)']]}),
            C('top', 'Traits dessinés', 'select', {choices: [['', 'Les 10 plus forts'], ['5', 'Les 5 plus forts'], ['20', 'Les 20 plus forts'], ['50', 'Les 50 plus forts'], ['all', 'Tous']]}),
            C('color', 'Couleur des traits', 'select', {choices: [['', 'Une seule'], ['from', 'Une par zone de départ']]}), C('lineColor', 'Couleur', 'color', {def: '#b2182b', when: s => !s.o?.color}),
            C('arrow', 'Flèches', 'select', {choices: [['', 'Avec flèches'], ['none', 'Sans flèche']]}), C('lineW', 'Épaisseur des traits', 'range', {min: .3, max: 3, step: .1, def: 1}),
            C('bundle', 'Faisceaux : regrouper les flux proches en câbles (force)', 'range', {unit: '%', min: 0, max: 100, step: 5, def: 0}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('D’où à où : les flux de la famille'), map: 'fr', level: 'dep', source: i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND).')}, rows: flowSample()}),
        fromApp: flowApp, describe: spec => i18n('Flux regroupés : {n}.', {n: pl(rows(spec).length, 'déplacement')}),
        // 🎞 Studio d'animation : le nombre de traits dessinés (les plus forts d'abord), de 1 à 50
        animParams: [{key: 'top', label: 'Traits dessinés (les plus forts)', min: 1, max: 50, step: 1, default: 10, get: s => (s.o?.top === 'all' ? 50 : optN(s.o || {}, 'top', 10, 1, 50)), apply: (s, v) => ({...s, o: {...(s.o || {}), top: String(Math.round(v))}})}]});

    /* ═════════ 🎞 Carte animée ═════════ */
    const WHAT = [['birth', 'Naissances', '#2e7d32', /naiss|bapt|birt|chr|bapm/], ['marr', 'Mariages', '#c2185b', /mari|marr/], ['death', 'Décès', '#37474f', /dec|deat|inhum|buri|mort|crem/], ['resi', 'Domiciles', '#1565c0', /domic|resi|recens|cens/], ['other', 'Autres', '#8d6e63', /./]];
    const whatOf = v => (WHAT.find(x => x[3].test(fold(v))) || WHAT[4])[0], WC = Object.fromEntries(WHAT.map(x => [x[0], x[2]]));
    const animTime = yearTime(-3000, 3000);
    /** les années de l'animation : le pas choisi (o.time.step) ou un pas rond qui donne au plus 60 images */
    function animYears(spec) {
        const [a, b] = animTime.range(spec); if (!Number.isFinite(a) || !(b > a)) return Number.isFinite(a) ? [a] : [];
        const want0 = num(spec.o?.time?.step), st = want0 > 0 ? want0 : [1, 2, 5, 10, 20, 25, 50, 100].find(x => (b - a) / x <= 60) || 100;
        const out = []; for (let y = Math.ceil(a / st) * st; y <= b && out.length < 600; y += st) out.push(y);
        if (!out.length || out[0] > a) out.unshift(a); if (out[out.length - 1] < b) out.push(b);
        return out;
    }
    function animmap(spec, W, fs) {
        const o = spec.o || {}, B0 = bases(spec, W); if (B0.wait) return B0.wait;
        const L = locOf(spec, B0.list), all = rows(spec).map(r => ({r, p: L.at(r.label), y: yearOf(r.date), k: whatOf(r.what)})).filter(x => x.p && x.y !== null);
        const [a, b] = animTime.range(spec), Y = Number.isFinite(o.__year) ? o.__year : null, ys = animYears(spec), st = ys.length > 1 ? ys[1] - ys[0] : 1;
        const shown = Y === null ? all : all.filter(x => x.y <= Y);
        const F = frame(spec, W, fs, all.map(x => [x.p[0], x.p[1]])); if (F.wait) return F.wait;
        const {pr, w, h} = F, g = new Map();
        shown.forEach(x => { const k = `${r2(x.p[0])}|${r2(x.p[1])}`; let e = g.get(k); if (!e) g.set(k, e = {p: x.p, n: 0, by: {}, fresh: []}); e.n++; e.by[x.k] = (e.by[x.k] || 0) + 1; if (Y !== null && x.y > Y - st) e.fresh.push(x); });
        const maxAll = Math.max(1, ...[...all.reduce((m, x) => m.set(`${r2(x.p[0])}|${r2(x.p[1])}`, (m.get(`${r2(x.p[0])}|${r2(x.p[1])}`) || 0) + 1), new Map()).values()]);
        const rMax = clamp(w / 36, 5, 22) * clamp(num(o.dotSize) || 1, .3, 3);
        let svg = `<g data-c2-total="${shown.length}"></g>` + F.open + '<g class="p4-anim">';
        [...g.values()].sort((p, q) => q.n - p.n).forEach(e => {
            const [cx, cy] = pr.p(e.p[0], e.p[1]); if (!Number.isFinite(cx)) return;
            const rr = Math.max(3, rMax * Math.sqrt(e.n / maxAll)), main = Object.entries(e.by).sort((p, q) => q[1] - p[1])[0][0];
            const lab = `${e.p[2]} : ${WHAT.filter(x => e.by[x[0]]).map(x => `${i18n(x[1])} ${e.by[x[0]]}`).join(', ')}`;
            svg += `<g class="p4-apt" data-n="${e.n}">${tip(lab)}${e.fresh.length ? `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr + 6)}" fill="${WC[e.fresh[e.fresh.length - 1].k]}" fill-opacity=".25" stroke="${WC[e.fresh[e.fresh.length - 1].k]}" stroke-width="1.4"/>` : ''}<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r2(rr)}" fill="${WC[main]}" fill-opacity=".85" stroke="#fff" stroke-width="1"/></g>`;
        });
        svg += '</g>' + placeNames(spec, F, shown.map(x => ({lon: x.p[0], lat: x.p[1], place: x.p[2]})), fs);
        const range = Number.isFinite(a) ? (b > a ? `${a} – ${b}` : String(a)) : '';
        svg += title(Y === null ? range : String(Math.round(Y)), fs);
        // la frise du temps, en bas de la carte : où en est l'animation
        if (Number.isFinite(a) && b > a) { const x0 = 12, x1 = w - 12, yy = h - 14, k = Y === null ? 1 : clamp((Y - a) / (b - a), 0, 1);
            svg += `<g class="p4-bar"><rect x="${x0}" y="${r1(yy - 2)}" width="${r1(x1 - x0)}" height="4" rx="2" fill="#000" fill-opacity=".15"/><rect x="${x0}" y="${r1(yy - 2)}" width="${r1((x1 - x0) * k)}" height="4" rx="2" fill="#c2185b"/><circle cx="${r1(x0 + (x1 - x0) * k)}" cy="${r1(yy)}" r="5" fill="#c2185b" stroke="#fff" stroke-width="1.4"/></g>` + T(x0, yy - 10, String(a), {size: fs * .7, fill: '#333', halo: 'rgba(255,255,255,.85)'}) + T(x1, yy - 10, String(b), {size: fs * .7, anchor: 'end', fill: '#333', halo: 'rgba(255,255,255,.85)'}); }
        svg += F.close;
        let H = h;
        const lines = [[Y === null ? (Number.isFinite(a) ? i18n('État final : {n}, de {a} à {b}.', {n: pl(all.length, 'événement'), a: String(a), b: String(b)}) : '') : i18n('En {y} : {n} déjà arrivés.', {y: String(Math.round(Y)), n: pl(shown.length, 'événement')}), {size: .76}]];
        const f = foot(lines, H, fs, w); svg += f.svg; H += f.h;
        if (L.unknown.size && o.showMissing !== false) { svg += missing([...L.unknown], H, fs, spec); H += fs * 1.5; }
        if (!all.length) svg += emptyMsg(w, h, fs, 'Prends les événements de ta généalogie (« Depuis l’app »).');
        const present = WHAT.filter(x => all.some(e => e.k === x[0])), legend = present.map(x => ({label: `${i18n(x[1])} · ${shown.filter(e => e.k === x[0]).length}`, color: x[2]}));
        return {h: H, svg, legend, geo: F.geo, desc: Number.isFinite(a) ? i18n('Carte animée : {n}, de {a} à {b}.', {n: pl(all.length, 'événement'), a: String(a), b: String(b)}) : i18n('Carte animée : {n}.', {n: pl(all.length, 'événement')})};
    }
    /** les images de l'animation : une par année (le curseur ▶), puis l'état final */
    function animFrames(spec, width = 640) {
        const s0 = {...clone(spec), kind: 'animmap'}, ys = animYears(s0);
        return ys.map(y => DR.svg(animTime.at(clone(s0), y), width)).concat([DR.svg(s0, width)]);
    }
    const paintSvg = (g, cv, svg) => new Promise(res => { const img = new Image(); img.onload = () => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); res(true); }; img.onerror = () => res(false); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); });
    function canvasFor(svg, maxW) {
        const m = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/), w0 = Number(m?.[1]) || 640, h0 = Number(m?.[2]) || 480, k = Math.min(1, maxW / w0);
        const cv = document.createElement('canvas'); cv.width = Math.max(2, Math.round(w0 * k / 2) * 2); cv.height = Math.max(2, Math.round(h0 * k / 2) * 2); return cv;
    }
    /** 🎞 GIF animé (l'encodeur de l'app, sans rien envoyer) → Blob image/gif */
    async function animGif(spec, {width = 560, per = 450, onProgress = null} = {}) {
        const E = ext.animExport; if (!E?.gif) throw new Error(i18n('Le fabricant de GIF de l’app n’est pas chargé.'));
        const svgs = animFrames(spec, width), cv = canvasFor(svgs[0], width), g = cv.getContext('2d', {willReadFrequently: true}), frames = [];
        for (let i = 0; i < svgs.length; i++) { await paintSvg(g, cv, svgs[i]); frames.push(g.getImageData(0, 0, cv.width, cv.height).data.slice()); onProgress?.(i / svgs.length); }
        frames.push(frames[frames.length - 1], frames[frames.length - 1]); // l'état final reste un moment
        const bytes = E.gif({w: cv.width, h: cv.height, frames, delay: Math.max(5, Math.round(per / 10)), loop: true});
        return new Blob([bytes], {type: 'image/gif'});
    }
    /** 🎬 vidéo WebM (canevas + MediaRecorder, comme la vidéo des dessins) → {blob, ext} */
    async function animVideo(spec, {width = 960, per = 450, hold = 1200, onProgress = null} = {}) {
        if (typeof MediaRecorder === 'undefined') throw new Error(i18n('Ce navigateur ne sait pas enregistrer de vidéo.'));
        const svgs = animFrames(spec, width), mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(x => MediaRecorder.isTypeSupported?.(x));
        if (!mime) { const P = ext.diagramPerso?.recordSvgs; if (!P) throw new Error(i18n('Ce navigateur ne sait pas enregistrer de vidéo.')); const r = await P(svgs, {per, hold, maxW: width, onProgress}); return {blob: r.blob, ext: r.ext}; }
        const cv = canvasFor(svgs[0], width), g = cv.getContext('2d');
        const rec = new MediaRecorder(cv.captureStream(30), {mimeType: mime, videoBitsPerSecond: 4e6}), chunks = [];
        rec.ondataavailable = e => { if (e.data?.size) chunks.push(e.data); };
        const done = new Promise(res => { rec.onstop = res; });
        await paintSvg(g, cv, svgs[0]); rec.start(250);
        for (let i = 0; i < svgs.length; i++) { onProgress?.(i / svgs.length); await paintSvg(g, cv, svgs[i]); await new Promise(r => setTimeout(r, Math.max(60, per))); }
        await new Promise(r => setTimeout(r, hold)); rec.stop(); await done; onProgress?.(1);
        return {blob: new Blob(chunks, {type: 'video/webm'}), ext: 'webm'};
    }
    const fileName = (spec, suffix) => (A()?.safeExportFilename ? A().safeExportFilename(spec.o?.title || 'carte-animee', 'carte-animee') : 'carte-animee') + suffix;
    function saveBlob(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
    /** sous l'aperçu : « 🎞 GIF animé » et « 🎬 Vidéo WebM » (fabriqués ici, sans réseau) */
    function animAfterDraw(prev, api) {
        P2.H.afterDraw(prev, api);
        const host = prev.parentElement; if (!host) return;
        let bar = host.querySelector(':scope > .p4-anim-x');
        if (!bar) {
            bar = document.createElement('div'); bar.className = 'p4-anim-x'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', i18n('Exporter l’animation'));
            bar.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px 12px;align-items:center;margin:6px 0;max-width:100%';
            const canVideo = typeof MediaRecorder !== 'undefined' && !!document.createElement('canvas').captureStream;
            bar.innerHTML = `<span class="muted">${esc(i18n('Exporter l’animation :'))}</span><button type="button" class="button small secondary" data-p4-gif>🎞 ${esc(i18n('GIF animé'))}</button>${canVideo ? `<button type="button" class="button small secondary" data-p4-webm>🎬 ${esc(i18n('Vidéo WebM'))}</button>` : ''}<span class="muted" data-p4-st role="status"></span>`;
            prev.after(bar);
            bar.addEventListener('click', async e => {
                const b = e.target.closest('[data-p4-gif], [data-p4-webm]'); if (!b || b.disabled) return;
                const spec = clone(bar._api?.spec?.() || {}), st = bar.querySelector('[data-p4-st]'), gif = b.hasAttribute('data-p4-gif');
                bar.querySelectorAll('button').forEach(x => { x.disabled = true; });
                try {
                    const prog = k => { st.textContent = `${Math.round(k * 100)} %`; };
                    if (gif) saveBlob(await animGif(spec, {onProgress: prog}), fileName(spec, '.gif'));
                    else { const r = await animVideo(spec, {onProgress: prog}); saveBlob(r.blob, fileName(spec, '.' + r.ext)); }
                    st.textContent = ''; A()?.toast?.(gif ? i18n('✓ GIF animé exporté.') : i18n('✓ Vidéo exportée.'));
                } catch (err) { st.textContent = ''; A()?.toast?.(i18n('Export impossible : {err}', {err: err.message || String(err)}), 'error'); }
                finally { bar.querySelectorAll('button').forEach(x => { x.disabled = false; }); }
            });
        }
        bar._api = api;
    }
    const animSample = () => { const out = []; const plan = [['Naves', 1702, 'naissance'], ['Naves', 1726, 'mariage'], ['Seilhac', 1731, 'naissance'], ['Naves', 1758, 'décès'], ['Tulle', 1761, 'naissance'], ['Tulle', 1785, 'mariage'], ['Gimel', 1790, 'naissance'],
        ['Tulle', 1812, 'décès'], ['Brive', 1816, 'naissance'], ['Brive', 1840, 'mariage'], ['Ussel', 1846, 'naissance'], ['Meymac', 1851, 'domicile'], ['Limoges', 1872, 'mariage'], ['Brive', 1880, 'décès'], ['Limoges', 1896, 'naissance'], ['Clermont-Ferrand', 1921, 'mariage'],
        ['Clermont-Ferrand', 1934, 'domicile'], ['Aurillac', 1948, 'décès'], ['Tulle', 1772, 'naissance'], ['Égletons', 1866, 'naissance'], ['Uzerche', 1801, 'mariage'], ['Argentat', 1830, 'décès']];
        plan.forEach(([p, y, wh], i) => out.push({label: sp(p), date: String(y), what: wh, name: who(i)})); return out; };
    add('animmap', {icon: '🎞', label: 'Carte animée (les événements apparaissent année après année)', render: GC.remember(animmap), legend: 'bottom', time: animTime, afterDraw: animAfterDraw,
        grids: [{key: 'rows', label: 'Les événements (un par ligne)', cols: [C('label', 'Lieu (« Tulle », « Tulle 45.27, 1.77 »)'), C('date', 'Date ou année', 'text', {ph: '1850'}), C('what', 'Événement (naissance, mariage, décès, domicile)'), C('name', 'Personne')]}],
        options: [REC, C('dotSize', 'Taille des ronds', 'range', {min: .3, max: 3, step: .1, def: 1}), PLACE_LABELS, ...mapOpts, ...COMMON],
        sample: () => ({o: {title: i18n('La famille sur la carte, année après année'), map: 'fr', time: {show: true}, source: i18n('Exemple inventé (familles MAZAUD, LACOMBE, DURAND).')}, rows: animSample()}),
        fromApp: evApp('🎞 Les événements de ta généalogie', 'Les événements placés et datés apparaissent année après année (▶ sous l’aperçu). Export en GIF animé ou en vidéo WebM, fabriqués sur cet ordinateur.'),
        describe: spec => i18n('Carte animée : {n}.', {n: pl(rows(spec).length, 'événement')}),
        // 🎞 Studio d'animation (contrat en tête de heritage-anim-render.js) : « Avancée » 0 → 1 = de la première à la dernière année
        // (o.__year, comme le curseur ▶) ; avec des points ◆, elle prend la main sur l'année de la scène. Une image par pas de 0,5 %.
        animParams: [{key: 'progress', label: 'Avancée dans les années', min: 0, max: 1, step: .005, default: 0, get: () => NaN,
            apply: (s, v) => { const [a, b] = animTime.range(s); return Number.isFinite(a) && b > a ? {...s, o: {...(s.o || {}), __year: a + (b - a) * clamp(v, 0, 1)}} : s; }}]});

    /* ═════════ « Graphique » : des points de départ tout prêts pour « Depuis l'app » (heritage-diagram-graphique.js, chargé après) ═════════ */
    const PRESETS = {
        marriagemap: [['Domicile avant le mariage, sinon naissance', {'[data-cq="basis"]': ''}], ['Lieux de naissance seulement', {'[data-cq="basis"]': 'birth'}], ['Mes ancêtres seulement', {'[data-cq="pop"]': 'anc'}]],
        traveltime: [['🚶 À pied', {'[data-cq="mode"]': 'walk'}], ['🐎 À cheval', {'[data-cq="mode"]': 'horse'}], ['🚌 En diligence', {'[data-cq="mode"]': 'coach'}], ['🐴 Par les relais de poste', {'[data-cq="mode"]': 'poste'}], ['🚂 En train', {'[data-cq="mode"]': 'train'}]],
        bordermap: [['Tous les événements', {'[data-cq="ev"]': 'all'}], ['Les naissances', {'[data-cq="ev"]': 'births'}], ['Mes ancêtres', {'[data-cq="ev"]': 'all', '[data-cq="pop"]': 'anc'}]],
        certaintymap: [['Toute ma base', {'[data-cq="pop"]': 'all'}], ['Mes ancêtres', {'[data-cq="pop"]': 'anc'}], ['Ma branche paternelle (côté père)', {'[data-cq="pop"]': 'pat'}], ['Ma branche maternelle (côté mère)', {'[data-cq="pop"]': 'mat'}]],
        flowsmap: [['Naissance → décès, par département', {'[data-cq="to"]': 'death', '[data-cq="level"]': 'dep'}], ['Naissance → décès, par région', {'[data-cq="to"]': 'death', '[data-cq="level"]': 'reg'}],
            ['Naissance → dernier domicile, par pays', {'[data-cq="to"]': 'last', '[data-cq="level"]': 'pays'}], ['Mes ancêtres', {'[data-cq="pop"]': 'anc'}],
            // « Qui est compté » : une mesure du catalogue commun (heritage-diagram-options.js, wirePeople)
            ['Les hommes, par département', {'[data-cq="level"]': 'dep', '@what': 'p_men'}], ['Les femmes, par département', {'[data-cq="level"]': 'dep', '@what': 'p_women'}],
            ['Mes ancêtres côté père, par région', {'[data-cq="level"]': 'reg', '@what': 'p_pat'}], ['Mes ancêtres côté mère, par région', {'[data-cq="level"]': 'reg', '@what': 'p_mat'}],
            ['Les centenaires, par commune', {'[data-cq="level"]': 'place', '@what': 'p_cent'}]],
        animmap: [['Naissances, mariages et décès', {'[data-cq="ev"]': 'all'}], ['Les naissances', {'[data-cq="ev"]': 'births'}], ['Mes ancêtres', {'[data-cq="ev"]': 'all', '[data-cq="pop"]': 'anc'}]],
    };
    function presets() { const G = ext.diagramGraphique; if (G?.PANELS) Object.entries(PRESETS).forEach(([k, v]) => { if (!G.PANELS[k]) G.PANELS[k] = v; }); }
    presets(); if (typeof document !== 'undefined' && document.readyState !== 'complete') document.addEventListener?.('DOMContentLoaded', presets); // déjà chargé, ou à la fin du chargement de la page

    ext.diagramCartesPlus4 = {NEW, PRESETS, presets, ringsOf, MODES, posteFor, marriageStats, couplesOf, certaintyStats, levelOf, flowsAgg, zoneFn, bordersAt, territoryOf, loadBorders, loadPoste,
        animYears, animFrames, animGif, animVideo, locOf, renders: {marriagemap, traveltime, bordermap, certaintymap, flowsmap, animmap}};
})();
