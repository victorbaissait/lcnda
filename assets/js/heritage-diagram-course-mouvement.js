/* LCNDA — 🎢 Mouvement : les diagrammes qui bougent (maquette validée docs/design/videos-evolution.html, fonctions 13, 14 et 16).
 *  L'onglet « 🎢 Mouvement » de l'éditeur de diagrammes (heritage-diagrams.js) pour les six sortes en mouvement :
 *  ⏩ barrace et 🫧 bubblemove (heritage-diagram-lot17.js, déjà là avant), coursecols, courselines, coursering, coursemap (heritage-diagram-course.js).
 *   13. le rythme : durée, départ et arrivée en douceur, façon de se doubler, d'entrer, de sortir, arrêt sur la dernière image, ralentis ;
 *   14. 🥇 la carte du numéro 1, 🕐 l'année (compteur, cadran, frise), 💬 les bulles (à soi, ou proposées quand un nom passe en tête) ;
 *   16. ✋ placer à la souris (ou aux flèches) titre, année, carte, bulles, images : une place par format (large, carré, vertical).
 *       Une bulle qu'on n'a pas bougée se pose toute seule là où elle ne cache ni nom ni chiffre, tout le temps où elle est montrée (spotter).
 *  Il n'y a qu'UN lecteur : la barre ▶ de ⚙️ Personnaliser (heritage-diagram-perso.js : player). Quand le diagramme a un mouvement,
 *  elle avance en continu (ext.courseMouvement.film) au lieu d'une année à la fois ; sa vidéo passe par heritage-diagram-course-sorties.js.
 *  Un ancien ⏩ / 🫧 sans o.course ni o.motion ne change pas : l'onglet propose « ✨ Passer à la nouvelle course » (↶ Annuler).
 *  Gardé DANS le diagramme : spec.o.motion = {dur, ease, enter, exit, overtake, hold, slow: [{from, to, k}], leader: {on}, year: {on, style},
 *   bubbles: [{at, text, x?, y?, key?, other?, pos?: {format: {x, y}}}], bubbleSec, place: {'16:9' | '1:1' | '9:16': {title | year | leader | bubble | images: {x, y, k?}}}}.
 *  Rien n'est accumulé d'une image à l'autre : l'image de l'instant t se calcule seule (aperçu, vidéo, impression : la même).
 *  API : ext.courseMouvement = {KINDS, is, on, norm, warp, unwarp, film, frame, decor, leaders, suggest, upgrade, pane, player hooks}
 *  Essai : tests/test-course-mouvement.js */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const T = (s, v) => (root.LCNDA_I18N?.t ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const A = () => root.LCNDA_APP || {};
    const R = () => ext.diagramRender;
    const C = () => ext.course;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const clone = v => JSON.parse(JSON.stringify(v ?? null));
    const num = (v, d) => { if (v === '' || v === null || v === undefined || typeof v === 'object') return d; const n = Number(String(v).replace(',', '.')); return Number.isFinite(n) ? n : d; };
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
    const kiosk = () => !!(root.LCNDA_GUEST || root.document?.body?.classList?.contains('is-kiosk') || root.document?.documentElement?.classList?.contains('base-readonly'));
    const nf = v => { try { return new Intl.NumberFormat(root.document?.documentElement?.lang || 'fr', {maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 1}).format(v); } catch (_) { return String(v); } };

    const KINDS = ['barrace', 'bubblemove', 'coursecols', 'courselines', 'coursering', 'coursemap'], OLD = ['barrace', 'bubblemove'];
    const is = spec => KINDS.includes(spec?.kind);
    /** le mouvement continu est en marche ? (les anciens ⏩ et 🫧 : seulement s'ils ont été passés à la nouvelle course) */
    const on = spec => is(spec) && (!OLD.includes(spec.kind) || !!(spec.o?.motion || spec.o?.course));

    /* ═════════ 13. Le rythme (calcul pur : essayé dans Node) ═════════ */
    const EASES = ['inout', 'linear', 'in', 'out', 'smooth'], ENTER = ['bottom', 'top', 'left', 'right', 'grow'], OVER = ['slide', 'slow', 'snap'], YSTYLE = ['count', 'dial', 'frieze'];
    const FORMATS = {'16:9': [1280, 720], '1:1': [1080, 1080], '9:16': [720, 1280]}, FKEY = {'169': '16:9', carre: '1:1', '916': '9:16'}, KEYF = {'16:9': '169', '1:1': 'carre', '9:16': '916'};
    const formatOf = spec => FKEY[spec?.o?.format] || '16:9';
    const PLACES = ['title', 'year', 'leader', 'bubble', 'images'];
    /** o.motion complet et sûr (les absents : leur valeur de départ ; les inconnus : ignorés) */
    function norm(m, kind = '') {
        m = m && typeof m === 'object' && !Array.isArray(m) ? m : {};
        const same = {both: 'inout', none: 'linear', smooth: 'smooth'}, one = (v, l, d) => (l.includes(v) ? v : d), arr = v => (Array.isArray(v) ? v : []);
        const place = {}; Object.keys(FORMATS).forEach(f => { const p = m.place?.[f]; if (!p || typeof p !== 'object') return; const o = {}; PLACES.forEach(k => { const x = num(p[k]?.x), y = num(p[k]?.y); if (x === undefined && y === undefined) { if (k === 'bubble' && num(p[k]?.k) > 0) o[k] = {k: clamp(num(p[k].k), .3, 4)}; return; } o[k] = {x: clamp(x ?? 0, -.2, 1.2), y: clamp(y ?? 0, -.2, 1.2), ...(num(p[k].k) > 0 ? {k: clamp(num(p[k].k), .3, 4)} : {})}; }); place[f] = o; });
        return Object.defineProperty({dur: clamp(num(m.dur, 20), 2, 900), hold: clamp(num(m.hold, 2), 0, 60), ease: one(same[m.ease] || m.ease, EASES, 'inout'), enter: one(m.enter, ENTER, 'bottom'), exit: one(m.exit, ENTER, 'bottom'), overtake: one(m.overtake, OVER, 'slide'),
            slow: arr(m.slow).map(s => ({from: num(s?.from), to: num(s?.to), k: clamp(num(s?.k, 3), 1, 20)})).filter(s => s.from !== undefined && s.to !== undefined && s.to > s.from).slice(0, 40),
            leader: {on: m.leader?.on === undefined ? kind !== 'bubblemove' : m.leader.on !== false}, year: {on: m.year?.on !== false, style: one(m.year?.style, YSTYLE, 'count')},
            bubbles: arr(m.bubbles).map(b => ({at: num(b?.at), text: String(b?.text ?? '').slice(0, 160), ...(num(b?.x) !== undefined ? {x: clamp(num(b.x), 0, 1)} : {}), ...(num(b?.y) !== undefined ? {y: clamp(num(b.y), 0, 1)} : {}), ...(b?.key ? {key: String(b.key)} : {}), ...(b?.other ? {other: String(b.other)} : {}), ...(posOk(b?.pos) ? {pos: posOk(b.pos)} : {})})).slice(0, 200),
            bubbleSec: clamp(num(m.bubbleSec, 3.5), .5, 60), place}, '_n', {value: 1}); // déjà complet : warp ne le relit pas à chaque fois (jamais enregistré)
    }
    /** la place d'une bulle, format par format */
    const posOk = p => { if (!p || typeof p !== 'object') return null; const o = {}; Object.keys(FORMATS).forEach(f => { const x = num(p[f]?.x), y = num(p[f]?.y); if (x !== undefined && y !== undefined) o[f] = {x: clamp(x, 0, 1), y: clamp(y, 0, 1)}; }); return Object.keys(o).length ? o : null; };
    const RAMP = .15;
    /** la part du chemin faite à la part t du temps */
    function easeAt(t, how) {
        t = clamp(t, 0, 1); const r = RAMP;
        if (how === 'linear') return t; if (how === 'smooth') return t * t * (3 - 2 * t);
        const a = how !== 'out', b = how !== 'in', vm = 1 / (1 - (a ? r / 2 : 0) - (b ? r / 2 : 0));
        if (a && t < r) return vm * t * t / (2 * r);
        if (b && t > 1 - r) return 1 - vm * (1 - t) * (1 - t) / (2 * r);
        return vm * (t - (a ? r / 2 : 0));
    }
    /** les morceaux d'années et leur lenteur : [[début, fin, k]…] (deux ralentis qui se croisent : le plus lent) */
    function segments(m, from, to) {
        const cuts = [...new Set([from, to, ...m.slow.flatMap(s => [s.from, s.to])].filter(y => y >= from && y <= to))].sort((x, y) => x - y), out = [];
        for (let i = 1; i < cuts.length; i++) { const mid = (cuts[i - 1] + cuts[i]) / 2; out.push([cuts[i - 1], cuts[i], Math.max(1, ...m.slow.filter(s => s.from <= mid && s.to >= mid).map(s => s.k))]); }
        return out.length ? out : [[from, to, 1]];
    }
    /** t (0 → 1, part de la durée) → l'année montrée */
    function warp(t, motion, [from, to]) {
        const m = motion?._n ? motion : norm(motion), segs = segments(m, from, to), tot = segs.reduce((s, [a, b, k]) => s + (b - a) * k, 0);
        let left = easeAt(t, m.ease) * tot;
        for (const [a, b, k] of segs) { const w = (b - a) * k; if (left <= w) return a + left / k; left -= w; }
        return to;
    }
    /** l'année → t : le premier instant où elle est montrée */
    function unwarp(year, motion, range) {
        if (year <= range[0]) return 0; if (year >= range[1]) return 1;
        const m = motion?._n ? motion : norm(motion), segs = segments(m, range[0], range[1]), way = segs.reduce((s, [p, q, k]) => s + Math.max(0, Math.min(q, year) - p) * k, 0) / segs.reduce((s, [p, q, k]) => s + (q - p) * k, 0);
        let a = 0, b = 1; for (let i = 0; i < 44; i++) { const c = (a + b) / 2; if (easeAt(c, m.ease) < way) a = c; else b = c; } return (a + b) / 2;
    }

    /* ═════════ Le film d'un diagramme : ce que la barre ▶, la vidéo et les envois emploient ═════════ */
    const real = spec => norm(spec?.o?.motion?.__real || spec?.o?.motion, spec?.kind);
    /** le film : {from, to, full, dur, hold, total, motion, yearAt(secondes), secOf(année), svg(année, {format, transparent, natural}), years}
     *  ou null si le diagramme n'a pas de mouvement ou pas de dates */
    function film(spec) {
        if (!on(spec)) return null;
        const tb = tableOf(spec); if (!tb) return null; let full = [tb.from, tb.to]; try { full = R()?.KINDS?.[spec.kind]?.time?.range?.(spec) || full; } catch (_) {} if (!(full[1] > full[0])) return null;
        const tm = spec.o?.time || {}, a = clamp(num(tm.from, full[0]), full[0], full[1]), b = clamp(num(tm.to, full[1]), full[0], full[1]), range = b > a ? [a, b] : full, m = real(spec), s = still0(spec);
        const first = Math.ceil(range[0]), last = Math.floor(range[1]), st = Math.max(1, Math.ceil((last - first) / 600)), years = [];
        for (let y = first; y <= last; y += st) years.push(y); if (!years.length || years[years.length - 1] < last) years.push(last);
        return {spec: s, from: range[0], to: range[1], full, motion: m, dur: m.dur, hold: m.hold, total: m.dur + m.hold, years,
            yearAt: sec => warp(clamp(sec / m.dur, 0, 1), m, range), secOf: y => unwarp(y, m, range) * m.dur,
            svg: (year, o = {}) => frame(s, clamp(year, range[0], range[1]), {...o, range, full})};
    }
    /** le rythme est calculé ici : le dessin reçoit une année, jamais un temps (motion.__real garde le vrai mouvement, pour le décor) */
    const still0 = spec => ({...spec, o: {...(spec.o || {}), __ae: 1, __course: undefined, motion: {...(spec.o?.motion || {}), ease: 'none', slow: [], hold: 0, __real: spec.o?.motion?.__real || spec.o?.motion || {}}}});
    /** l'image d'une année, avec son décor ; format : '16:9' | '1:1' | '9:16' (absent : celui du diagramme) */
    function frame(s, year, {format = '', transparent = false, width = 0, range, full} = {}) {
        const own = !FKEY[s.o?.format] && !FORMATS[format], fmt = FORMATS[format] ? format : formatOf(s); // sans format choisi, un A4, un bandeau : la taille du diagramme
        let svg = String(C().svgAt(s, (year - full[0]) / ((full[1] - full[0]) || 1), {year, format: own ? '' : fmt, transparent, width}) || '');
        const [W, H] = sizeOf(svg);
        if (!/data-course-decor/.test(svg)) svg = svg.replace(/<\/svg>\s*$/, () => decor(s, stateAt(s, year), {W, H, format: fmt, range, spot: spotter(s, W, H, {format, width, range, full})}) + '</svg>');
        return placeAll(svg, real(s).place[fmt] || {}, W, H, s.o?.titleAlign);
    }
    /** l'année d'une image à l'arrêt : celle qu'on lit, celle choisie (o.at), sinon la dernière */
    const stillYear = (spec, F) => (Number.isFinite(spec.o?.__year) ? spec.o.__year : num(spec.o?.at, F.to));
    /** l'image à l'arrêt (papier, vignette, présentation…) ; '' : pas de course */
    function still(spec, width = 0) { const F = film(spec); return F ? F.svg(stillYear(spec, F), {transparent: spec.o?.bg === 'transparent', width}) : ''; }
    const sizeOf = svg => { const m = String(svg).match(/viewBox="[-\d.]+ [-\d.]+ ([\d.]+) ([\d.]+)"/); return m ? [Number(m[1]), Number(m[2])] : [1280, 720]; };
    /** la table et l'instant viennent des calculs communs (app-course-core.js), qui gardent leur table tant que les chiffres ne changent pas */
    const tableOf = s => { try { return C()?.build?.(s) || null; } catch (e) { console.error(e); return null; } };
    /** l'état des noms à une année : {year, rows: [{key, label, value, rank, color, img}], leader, computed} */
    function stateAt(s, year) { const tb = tableOf(s); if (!tb) return {year, rows: []}; const st = C().atYear(tb, year, s.o?.motion || {}) || {}; return {...st, year, rows: Array.isArray(st.rows) ? st.rows : []}; }
    /** qui est en tête, et depuis quand : [{from, key, label}] */
    function leaders(s) { const tb = tableOf(s); return tb && C().overtakes ? C().overtakes(tb).map(o => ({from: o.year, key: o.key, label: o.label, before: o.prevLabel || '', prev: o.prev || ''})) : []; }
    /** 💬 les bulles proposées : quand un nom passe en tête (elles ne s'ajoutent que si on les prend) */
    function suggest(spec) {
        const F = film(spec); if (!F) return [];
        const L = leaders(F.spec), have = new Set(F.motion.bubbles.map(b => `${Math.round(b.at)}|${b.key || ''}`));
        return L.slice(1).filter(l => l.from >= F.from && l.from <= F.to).map(l => { const at = Math.ceil(l.from - 1e-6), before = l.before; return {at, key: l.key, ...(before && l.prev ? {other: String(l.prev)} : {}), text: before ? T('{a} dépasse {b}', {a: l.label, b: before}) : T('{a} passe en tête', {a: l.label})}; }).filter(b => !have.has(`${b.at}|${b.key}`));
    }

    /* ═════════ 14. Le numéro 1, l'année, les bulles : le décor posé sur l'image ═════════ */
    const HOME = {
        '16:9': {year: {x: .97, y: .92}, leader: {x: .97, y: .68}, bubble: {x: .56, y: .74}},
        '1:1': {year: {x: .96, y: .92}, leader: {x: .96, y: .76}, bubble: {x: .5, y: .64}},
        '9:16': {year: {x: .95, y: .94}, leader: {x: .95, y: .83}, bubble: {x: .5, y: .72}},
    };
    /** chaque sorte a ses places libres : la bulle va là où elle ne cache ni nom ni chiffre. end : x est son bord droit ; w : sa largeur (un texte long prend plus) */
    const HOME_OF = {
        barrace: {'16:9': {bubble: {x: .97, y: .53, end: 1, w: 200}}, '1:1': {bubble: {x: .32, y: .8}}, '9:16': {bubble: {x: .32, y: .832}}},
        bubblemove: {'16:9': {leader: {x: .97, y: .24}, bubble: {x: .42, y: .885}}, '1:1': {leader: {x: .96, y: .18}, bubble: {x: .32, y: .905}}, '9:16': {leader: {x: .95, y: .135}, bubble: {x: .23, y: .92, w: 240}}},
        // des colonnes : la place libre est en haut à droite (les plus petites sont à droite)
        coursecols: {'16:9': {year: {x: .97, y: .22}, leader: {x: .97, y: .36}, bubble: {x: .53, y: .15, w: 200}}, '1:1': {year: {x: .96, y: .2}, leader: {x: .96, y: .31}, bubble: {x: .96, y: .42, end: 1, w: 200}}, '9:16': {year: {x: .95, y: .16}, leader: {x: .95, y: .24}, bubble: {x: .95, y: .33, end: 1, w: 200}}},
        courselines: {'16:9': {bubble: {x: .5, y: .72}}, '1:1': {bubble: {x: .4, y: .765}}, '9:16': {bubble: {x: .36, y: .815}}},
        coursering: {'16:9': {bubble: {x: .58, y: .8}}, '1:1': {bubble: {x: .32, y: .875}}, '9:16': {bubble: {x: .32, y: .8}}},
        coursemap: {'16:9': {bubble: {x: .69, y: .72, w: 230}}, '1:1': {bubble: {x: .29, y: .85}}, '9:16': {bubble: {x: .32, y: .845}}},
    };
    const DIAL = {'1:1': {x: .96, y: .945}, '9:16': {x: .95, y: .962}}; // le cadran est plus haut que le compteur : un peu plus bas, pour ne pas toucher la carte du premier
    const homeAt = (kind, f, k, style = '') => HOME_OF[kind]?.[f]?.[k] || (k === 'year' && style === 'dial' && DIAL[f]) || HOME[f][k];
    const wide = (s, fs) => [...String(s)].reduce((w, ch) => w + (/[ilI.,:;'!|]/.test(ch) ? .3 : /[mwMW@]/.test(ch) ? .9 : /[A-Z]/.test(ch) ? .7 : /\s/.test(ch) ? .3 : .57), 0) * fs;
    const cut = (s, max, fs) => { s = String(s ?? ''); const n = Math.max(2, Math.ceil(max / fs / .29) + 2); if (s.length > n) s = s.slice(0, n); if (wide(s, fs) <= max) return s; while (s.length > 1 && wide(s + '…', fs) > max) s = s.slice(0, -1); return s + '…'; }; // d'abord la longueur : un texte de 2 000 signes collé dans une case se redessine aussi vite
    const lines = (s, max, fs, n = 3) => { const out = ['']; String(s).split(/\s+/).forEach(w => { const c = out[out.length - 1]; if (c && wide(c + ' ' + w, fs) > max) out.push(w); else out[out.length - 1] = c ? c + ' ' + w : w; }); if (out.length > n) { out.length = n; out[n - 1] = cut(out[n - 1] + ' …', max, fs); } return out.map(l => cut(l, max, fs)); };
    /** decor(spec, état, {W, H, format, range}) → le groupe SVG (coordonnées de l'image entière) */
    function decor(spec, state, {W = 1280, H = 720, format = '', range = null, spot = null} = {}) {
        const m = real(spec), fmt = FORMATS[format] ? format : formatOf(spec), P = m.place[fmt] || {}, o = spec?.o || {}, u = Math.sqrt(W * H) / 960 * clamp(num(o.scale, 1), .6, 2.5), y = Number(state?.year);
        const hex = (v, d) => (/^#[0-9a-f]{3,8}$/i.test(String(v || '')) ? v : d), fg = hex(o.fg, '#1d1d1f'), paper = o.bg === 'custom' ? hex(o.bgColor, '#ffffff') : '#ffffff';
        if (!range) { const F = film(spec); range = F ? [F.from, F.to] : [y, y + 1]; }
        const at = (k, b) => { const h = homeAt(spec.kind, fmt, k, m.year.style), p = b || (P[k]?.x !== undefined ? P[k] : h), z = P[k]?.k || 1; return {X: p.x * W, Y: p.y * H, z, h: p === h ? h : {}}; };
        const txt = (x, yy, s, size, {anchor = 'start', weight = 700, op = 1, fill = fg} = {}) => `<text x="${r1(x)}" y="${r1(yy)}" font-size="${r1(size)}" text-anchor="${anchor}" font-weight="${weight}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}>${esc(s)}</text>`;
        const card = (x, yy, w, h) => `<rect x="${r1(x + 4 * u)}" y="${r1(yy + 4 * u)}" width="${r1(w)}" height="${r1(h)}" fill="${fg}" opacity=".22"/><rect x="${r1(x)}" y="${r1(yy)}" width="${r1(w)}" height="${r1(h)}" fill="${paper}" stroke="${fg}" stroke-width="${r1(1.6 * u)}"/>`;
        let out = '';
        if (m.year.on && Number.isFinite(y)) {
            const {X, Y, z} = at('year'), Yr = String(Math.floor(y + 1e-6)), k = clamp((y - range[0]) / ((range[1] - range[0]) || 1), 0, 1), s = u * z; let g = '';
            if (m.year.style === 'dial') { const r = 58 * s, cx = X - r, cy = Y - r, a = k * 2 * Math.PI, ex = cx + r * Math.sin(a), ey = cy - r * Math.cos(a);
                g = `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${paper}" stroke="${fg}" stroke-width="${r1(2 * s)}"/>${k > .001 && k < .999 ? `<path d="M${r1(cx)} ${r1(cy)}L${r1(cx)} ${r1(cy - r)}A${r1(r)} ${r1(r)} 0 ${k > .5 ? 1 : 0} 1 ${r1(ex)} ${r1(ey)}Z" fill="${fg}" opacity=".16"/>` : k >= .999 ? `<circle cx="${r1(cx)}" cy="${r1(cy)}" r="${r1(r)}" fill="${fg}" opacity=".16"/>` : ''}<line x1="${r1(cx + (ex - cx) * .62)}" y1="${r1(cy + (ey - cy) * .62)}" x2="${r1(ex)}" y2="${r1(ey)}" stroke="${fg}" stroke-width="${r1(3 * s)}"/>${txt(cx, cy + 11 * s, Yr, 32 * s, {anchor: 'middle', weight: 800})}`; }
            else if (m.year.style === 'frieze') { const w = Math.min(W * .5, 420 * s), x0 = X - w, yy = Y - 14 * s, x = x0 + w * k;
                g = `<rect x="${r1(x0)}" y="${r1(yy - 34 * s)}" width="${r1(w)}" height="${r1(46 * s)}" fill="${fg}" opacity="0"/><line x1="${r1(x0)}" y1="${r1(yy)}" x2="${r1(x0 + w)}" y2="${r1(yy)}" stroke="${fg}" stroke-width="${r1(2 * s)}" opacity=".35"/><line x1="${r1(x0)}" y1="${r1(yy)}" x2="${r1(x)}" y2="${r1(yy)}" stroke="${fg}" stroke-width="${r1(4 * s)}"/><rect x="${r1(x - 5 * s)}" y="${r1(yy - 8 * s)}" width="${r1(10 * s)}" height="${r1(16 * s)}" fill="${fg}"/>${txt(clamp(x, x0 + 26 * s, x0 + w - 26 * s), yy - 14 * s, Yr, 26 * s, {anchor: 'middle', weight: 800})}${txt(x0, yy + 20 * s, String(Math.round(range[0])), 13 * s, {weight: 400, op: .7})}${txt(x0 + w, yy + 20 * s, String(Math.round(range[1])), 13 * s, {anchor: 'end', weight: 400, op: .7})}`; }
            else g = txt(X, Y, Yr, 84 * s, {anchor: 'end', weight: 800, op: .3});
            out += `<g data-course-place="year" class="dgp-year">${g}</g>`;
        }
        const first = m.leader.on && state?.leader && Number(state.leader.value) > 0 ? state.leader : null;
        if (first) {
            const {X, Y, z} = at('leader'), s = u * z, w = 220 * s, h = 74 * s, x = X - w, yy = Y - h / 2, img = /^(data:image\/|media\/)/.test(String(first.img || '')) ? first.img : '', pad = 10 * s, tx = x + pad + (img ? 54 * s : 30 * s);
            const since = Number.isFinite(first.since) ? Math.floor(y - Math.max(first.since, range[0]) + 1e-6) : 0;
            out += `<g data-course-place="leader">${card(x, yy, w, h)}${img ? `<image href="${esc(img)}" x="${r1(x + pad)}" y="${r1(yy + 12 * s)}" width="${r1(46 * s)}" height="${r1(50 * s)}" preserveAspectRatio="xMidYMid slice"/>` : `<rect x="${r1(x)}" y="${r1(yy)}" width="${r1(22 * s)}" height="${r1(h)}" fill="${hex(first.color, (R()?.PALETTES?.[o.palette] || R()?.PALETTES?.vive || [fg])[(first.i || 0) % 8] || fg)}"/>${txt(x + 11 * s, yy + h / 2 + 6 * s, '1', 17 * s, {anchor: 'middle', weight: 800, fill: '#ffffff'})}`}${txt(tx, yy + 28 * s, cut(first.label ?? first.key, x + w - pad - tx, 18 * s), 18 * s, {weight: 800})}${txt(tx, yy + 48 * s, cut(nf(Number(first.value)) + (o.unit ? ' ' + o.unit : ''), x + w - pad - tx, 14 * s), 14 * s, {weight: 600})}${since >= 1 ? txt(tx, yy + 64 * s, cut(T(since > 1 ? 'en tête depuis {n} ans' : 'en tête depuis {n} an', {n: since}), x + w - pad - tx, 11 * s), 11 * s, {weight: 400, op: .75}) : ''}</g>`;
        }
        const tb = m.bubbles.some(b => b.key || b.other) ? tableOf(spec) : null, known = tb ? new Set(tb.series.map(x => String(x.key))) : null;
        // d'avant « De » : pas montrée. Une ligne n'est plus là (un vivant retiré de ce qui sort) : la bulle qui la nomme non plus, celui qui dépasse comme celui qui est dépassé
        const gone = b => b.at === undefined || b.at < range[0] - 1e-6 || !b.text.trim() || !!(known && [b.key, b.other].some(k => k && !known.has(k)));
        const put = b => b.pos?.[fmt] || (b.x !== undefined && b.y !== undefined ? b : null), boxes = [];
        /** une bulle : son texte coupé, sa taille, sa place. Pas déplacée à la main, elle ne cache pas non plus une bulle encore montrée. */
        const boxOf = i => {
            if (boxes[i]) return boxes[i]; const b = m.bubbles[i], {X, Y, z, h: home} = at('bubble', put(b)), s = u * z, fs = 17 * s, slim = homeAt(spec.kind, fmt, 'bubble').w, tight = slim && lines(b.text.trim(), slim * s, fs, 9).length <= 3 ? slim : 330, L = lines(b.text.trim(), Math.min(W * .42, tight * s), fs), w = Math.max(...L.map(l => wide(l, fs))) + 24 * s, h = L.length * fs * 1.3 + 16 * s, from = [home.end ? X - w : X - w / 2, Y - h / 2]; let q = from;
            if (home.x !== undefined && spot) {
                const t = unwarp(b.at, m, range), d = m.bubbleSec / m.dur, a = warp(Math.max(0, t - d), m, range), z1 = warp(Math.min(1, t + d), m, range), near = [];
                m.bubbles.forEach((o, j) => { if (j !== i && !gone(o) && o.at >= a && o.at <= z1 && (put(o) || o.at < b.at || (o.at === b.at && j < i))) { const r = boxOf(j); near.push([r.x, r.y, r.w, r.h + 13 * r.s, 5]); } });
                q = spot(b, w, h + 13 * s, from, near);
            }
            return (boxes[i] = {x: clamp(q[0], 4, Math.max(4, W - w - 8)), y: clamp(q[1], 4, Math.max(4, H - h - 18 * s)), w, h, s, fs, L});
        };
        m.bubbles.forEach((b, i) => {
            if (gone(b) || !Number.isFinite(y) || y < b.at - 1e-6) return;
            const age = (unwarp(y, m, range) - unwarp(b.at, m, range)) * m.dur, end = y >= range[1] - 1e-9; if (age > m.bubbleSec && !end) return; if (end && (1 - unwarp(b.at, m, range)) * m.dur > m.bubbleSec) return;
            const {x, y: yy, w, h, s, fs, L} = boxOf(i), op = end ? 1 : clamp(Math.min((age + .08) / .3, (m.bubbleSec - age) / .3), 0, 1);
            out += `<g data-course-place="bubble" data-course-bubble="${i}"${op < 1 ? ` opacity="${r3(op)}"` : ''}>${card(x, yy, w, h)}<path d="M${r1(x + 22 * s)} ${r1(yy + h - .8 * s)}l0 ${r1(13 * s)}l${r1(15 * s)} ${r1(-13 * s)}" fill="${paper}" stroke="${fg}" stroke-width="${r1(1.6 * s)}"/>${L.map((l, j) => txt(x + 12 * s, yy + 8 * s + fs * (1 + j * 1.3), l, fs, {weight: 700})).join('')}</g>`;
        });
        return `<g data-course-decor="1">${out}</g>`;
    }

    /* ═════════ La place d'une bulle qu'on n'a pas déplacée : là où elle ne cache ni nom ni chiffre, tout le temps où elle est montrée ═════════ */
    /** les textes d'un dessin (et ses ronds, pour peu), avec leur boîte en points de l'image : [x, y, largeur, hauteur, poids] ; les déplacements et grandeurs des groupes sont suivis */
    function textBoxes(svg) {
        const stack = [[0, 0, 1]], out = [], re = /<(\/?)([a-zA-Z]+)\b([^>]*?)(\/?)>([^<]*)/g, n = (s, q) => Number((s.match(new RegExp(` ${q}="(-?[\\d.]+)"`)) || [])[1]) || 0; let m;
        while ((m = re.exec(svg))) {
            const [, end, tag, at, self, txt] = m; if (end) { if (stack.length > 1) stack.pop(); continue; }
            let [X, Y, K] = stack[stack.length - 1]; const tr = (at.match(/ transform="([^"]*)"/) || [])[1] || '';
            for (const [, op, a] of tr.matchAll(/(translate|scale)\(([^)]*)\)/g)) { const v = a.trim().split(/[\s,]+/).map(Number); if (op === 'translate') { X += v[0] * K; Y += (v[1] || 0) * K; } else K *= v[0]; }
            if (tag === 'text' && txt.trim()) {
                const f = n(at, 'font-size') * K, w = wide(txt.trim(), f), x = X + n(at, 'x') * K, y = Y + n(at, 'y') * K;
                if (/rotate/.test(tr)) out.push([x - w * .75, y - f, w * .75 + f, w * .75 + f, 1]); // un nom penché sous sa colonne
                else out.push([x - (/anchor="end"/.test(at) ? w : /anchor="middle"/.test(at) ? w / 2 : 0), y - f * (/baseline="(?:middle|central)"/.test(at) ? .5 : .78), w, f, 1]);
            } else if (tag === 'circle' && n(at, 'r') * K > 5) { const r = n(at, 'r') * K * .8; out.push([X + n(at, 'cx') * K - r, Y + n(at, 'cy') * K - r, r * 2, r * 2, .1]); }
            if (!self) stack.push([X, Y, K]);
        }
        return out;
    }
    const spots = new WeakMap(); // par table de chiffres : la place d'une bulle ne se calcule qu'une fois par réglage, et ne dépend pas de l'image qu'on demande
    /** ce qui change la mise en page, en un texte (les chiffres, eux, sont dans la table ; une image collée : sa longueur et ses bouts suffisent) */
    const layoutKey = s => { const o = s.o || {}; return JSON.stringify([s.kind, {...o, at: 0, motion: 0, course: {...o.course, sources: 0, imgs: 0}}, {...(o.motion?.__real || o.motion), bubbles: 0}], (k, v) => (k[0] === '_' ? undefined : typeof v === 'string' && v.length > 400 ? v.length + v.slice(0, 60) + v.slice(-60) : v)); };
    const spotter = (s, W, H, {format, width, range, full}) => (b, w, h, home, near) => {
        const tb = tableOf(s) || s; let mem = spots.get(tb); if (!mem) spots.set(tb, mem = new Map()); const key = `${W}x${H}|${width}|${r1(w)}x${r1(h)}|${b.at}|${near.map(r => r.map(r1))}|${range}|${layoutKey(s)}`; if (mem.has(key)) return mem.get(key); if (mem.size > 300) mem.clear();
        const m = real(s), t0 = unwarp(b.at, m, range), calm = {...s, o: {...s.o, motion: {...s.o.motion, __real: {...(s.o.motion?.__real || {}), bubbles: []}}}}; let best = home;
        try {
            const B = [0, .25, .5, .75, 1].flatMap(k => textBoxes(frame(calm, warp(Math.min(1, t0 + k * m.bubbleSec / m.dur), m, range), {format, width, range, full}))).concat(near), lim = (v, max) => clamp(v, 6, Math.max(6, max));
            const cost = ([x, y]) => B.reduce((a, [bx, by, bw, bh, k]) => { const dx = Math.min(x + w + 4, bx + bw) - Math.max(x - 4, bx), dy = Math.min(y + h + 4, by + bh) - Math.max(y - 4, by); return dx > 0 && dy > 0 ? a + dx * dy * k : a; }, 0);
            let low = cost(home); if (low > 0) { const L = []; for (let y = .1; y < .97; y += .035) for (const x of [.03, .16, .3, .44, .58, .72, .97]) L.push([lim(x * W - (x > .9 ? w : 0), W - w - 8), lim(y * H, H - h - 6)]);
                L.map(p => [Math.hypot(p[0] - home[0], p[1] - home[1]), p]).sort((p, q) => p[0] - q[0]).forEach(([, p]) => { if (low <= 0) return; const c = cost(p); if (c < low - 1) { low = c; best = p; } }); }
        } catch (e) { console.error(e); }
        mem.set(key, best); return best;
    };

    /* ═════════ 16. Les places du titre et des images (l'année, la carte et les bulles sont déjà posées par decor) ═════════ */
    /** le décalage déjà donné par le cadre commun (heritage-diagram-donnees.js : finish) */
    const shiftOf = svg => { const m = String(svg).match(/class="dgd-fmt" transform="translate\((-?[\d.]+)[ ,]+(-?[\d.]+)\)"/); return m ? [Number(m[1]), Number(m[2])] : [0, 0]; };
    /** les attributs d'un morceau, avec sa place en plus : une seule fois, et tout ce qu'il portait déjà est gardé (les repères data-rk de « 🎨 Refaire le dessin », un décalage) */
    const placed = (attrs, k, move = '') => {
        if (/ data-course-place="/.test(attrs) && (!move || / transform="/.test(attrs))) return attrs; // déjà placé
        let was = ''; const rest = attrs.replace(/ data-course-place="[^"]*"/g, '').replace(/ transform="([^"]*)"/, (all, v) => { if (!move) return all; was = ' ' + v; return ''; });
        return `${rest} data-course-place="${k}"${move ? ` transform="${move}${was}"` : ''}`;
    };
    function placeAll(svg, P, W, H, align = '') {
        const [sx, sy] = shiftOf(svg);
        svg = svg.replace(/<g class="dg-title"((?: [\w:-]+="[^"]*")*)>(\s*(?:<g clip-path="[^"]*">)?<(?:text|image)\b[^>]*>)?/, (all, attrs, t = '') => {
            if (!P.title || !t) return `<g class="dg-title"${placed(attrs, 'title')}>${t}`;
            const at = (k, d) => num((t.match(new RegExp(`\\s${k}="(-?[\\d.]+)"`)) || [])[1], d), pic = /<image\b/.test(t), z = P.title.k || 1; // un titre remplacé par une image : le même point que le texte
            const x0 = at('x', W / 2) + (pic ? at('width', 0) * (align === 'left' ? 0 : align === 'right' ? 1 : .5) : 0), y0 = at('y', 30) + (pic ? at('height', 0) / 2 : 0);
            return `<g class="dg-title"${placed(attrs, 'title', `translate(${r1(P.title.x * W - sx - x0 * z)} ${r1(P.title.y * H - sy - y0 * z)}) scale(${z})`)}>${t}`;
        });
        // les images au bout des barres : toutes du même décalage (x et y en part de l'image, 0 = à leur place)
        const mv = P.images ? `translate(${r1(P.images.x * W)} ${r1(P.images.y * H)})` : '';
        return svg.replace(/<g( data-(?:course|crs)-img="[^"]*"(?: [\w:-]+="[^"]*")*)>/g, (all, attrs) => `<g${placed(attrs, 'images', mv)}>`);
    }

    /* ═════════ ✨ Passer à la nouvelle course ═════════ */
    function upgrade(spec) {
        const s = clone(spec); let u = null; try { u = C()?.upgrade?.(s); } catch (e) { console.error(e); }
        const out = u?.kind ? u : s; out.o = {...(out.o || {})};
        if (!out.o.course) out.o.course = {sources: [], show: 'one', calc: out.o.cumul ? 'cumul' : 'n', gap: 'smooth', top: num(out.o.top, 8), order: 'rank'};
        if (!out.o.motion) out.o.motion = {dur: 20, hold: 2, ease: 'inout', leader: {on: out.kind !== 'bubblemove'}, year: {on: true, style: 'count'}, bubbles: [], place: {}};
        return out;
    }

    /** tous les dessins passent par ext.diagramRender.svg : avec un mouvement, il rend l'image de la course (décor et places compris) */
    ext.courseDecor = () => ({svg: '', noYear: true}); // l'année, la carte et les bulles sont posées sur l'image entière (frame), pas dans le corps du dessin
    const inner = o => !!o?.__course && (o.__course.t !== undefined || o.__course.h !== undefined); // un dessin demandé par le cœur lui-même
    if (R()?.svg && !R().svg._course) { const base = R().svg; R().svg = (spec, ...x) => { if (on(spec) && !inner(spec.o) && C()?.svgAt) { try { const v = still(spec, Number(x[0]) || 0); if (v) return v; } catch (e) { console.error(e); } } return base(spec, ...x); }; R().svg._course = base; }

    /* ═════════ La barre ▶ (heritage-diagram-perso.js : player) : où elle en était, d'un dessin à l'autre ═════════ */
    const posOf = box => box?._courseSec, keepPos = (box, sec) => { if (box) box._courseSec = sec; };
    /** le diagramme à redessiner dans l'éditeur : à l'année où la barre s'était arrêtée */
    const atPos = (box, spec) => { const s = posOf(box), F = s === undefined ? null : film(spec); return F ? {...spec, o: {...spec.o, __year: F.yearAt(s)}} : spec; };

    ext.courseMouvement = {KINDS, OLD, EASES, ENTER, OVER, YSTYLE, FORMATS, KEYF, PLACES, HOME, is, on, norm, easeAt, warp, unwarp, film, frame, still, stillYear, atPos, decor, leaders, suggest, upgrade, placeAll, formatOf, sizeOf, stateAt, tableOf, posOf, keepPos, kiosk};
    if (typeof module === 'object' && module.exports) module.exports = ext.courseMouvement;
    if (!root.document?.createElement) return;

    /* ═════════ L'onglet ═════════ */
    let paneCtl = null;
    /** ce que l'aperçu montre (données relues), avec le mouvement en cours de réglage */
    const shownOf = api => { const s = api.spec(), v = api.prev?._courseShown; return v && v.kind === s.kind ? {...v, o: {...(v.o || {}), motion: s.o?.motion, course: s.o?.course ? {...s.o.course, ...(v.o?.course?.sources ? {sources: v.o.course.sources} : {})} : undefined, time: s.o?.time, format: s.o?.format}} : s; };
    const OPEN = {adv: false};
    const radios = (name, items, cur) => `<div class="crm-radios" role="radiogroup">${items.map(([v, l, plus, minus]) => `<label class="crm-radio"><input type="radio" name="cm-${name}" data-cm="${name}" value="${v}"${v === cur ? ' checked' : ''}><span><b>${esc(T(l))}</b><small>✓ ${esc(T(plus))} · ✗ ${esc(T(minus))}</small></span></label>`).join('')}</div>`;
    const toggle = (name, label, v) => `<label class="ui-toggle"><input type="checkbox" data-cm="${name}"${v ? ' checked' : ''}><i></i>${esc(T(label))}</label>`;
    const field = (name, label, v, {min, max, step = 1, unit = ''} = {}) => `<label class="crm-row"><span>${esc(T(label))}</span><input type="number" data-cm="${name}" value="${esc(v)}" min="${min}" max="${max}" step="${step}" inputmode="decimal"${unit ? ` data-unit="${esc(unit)}"` : ''}></label>`;
    const sec = (title, body, hint = '') => `<section class="crm-sec"><h4>${esc(T(title))}</h4>${hint ? `<p class="ui-hint">${esc(T(hint))}</p>` : ''}${body}</section>`;
    const sel = (name, label, items, cur) => `<label class="crm-row"><span>${esc(T(label))}</span><select data-cm="${name}">${items.map(([v, l]) => `<option value="${v}"${v === cur ? ' selected' : ''}>${esc(T(l))}</option>`).join('')}</select></label>`;
    const SHOWN = {bottom: 'Par le bas', top: 'Par le haut', left: 'Par la gauche', right: 'Par la droite', grow: 'En grandissant'}, HIDE = {...SHOWN, grow: 'En rapetissant'};
    const F_LABEL = [['16:9', 'Large (16:9)'], ['1:1', 'Carré'], ['9:16', 'Vertical (9:16)']];

    function html(spec, shown = spec) {
        if (!on(spec)) return `<div class="cm"><section class="crm-sec"><h4>${esc(T('✨ Passer à la nouvelle course'))}</h4>
            <p>${esc(T('Ce diagramme s’ouvre et se dessine comme avant. La nouvelle course avance en douceur, avec un rythme à toi, la carte du numéro 1, des bulles et une vraie vidéo.'))}</p>
            <p class="crm-pc">✓ ${esc(T('tes chiffres et tes réglages sont gardés'))} · ✗ ${esc(T('le dessin prend un format d’image fixe (16:9 au départ)'))}</p>
            <button type="button" class="button" data-cm-upgrade>${esc(T('✨ Passer à la nouvelle course'))}</button></section></div>`;
        const m = norm(spec.o?.motion, spec.kind), F = film(shown), fmt = formatOf(spec), cur = FKEY[spec.o?.format] || '', moved = Object.keys(m.place[fmt] || {}).length || m.bubbles.some(b => b.x !== undefined || b.pos?.[fmt]);
        if (!F) return `<div class="cm"><p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📅</span><span class="empty-line-text">${esc(T('Pas encore de dates : ajoute au moins deux années dans tes données, et la course pourra avancer.'))}</span></p></div>`;
        const bub = m.bubbles.map((b, i) => `<li class="crm-bub" data-i="${i}"><input type="number" data-cm-b="at" value="${esc(b.at ?? '')}" step="1" aria-label="${esc(T('Année de la bulle'))}"><input type="text" data-cm-b="text" value="${esc(b.text)}" maxlength="160" placeholder="${esc(T('Ce que dit la bulle'))}" aria-label="${esc(T('Texte de la bulle'))}"><button type="button" class="icon-button small" data-cm-see="${i}" title="${esc(T('La voir'))}" aria-label="${esc(T('La voir'))}">👁</button><button type="button" class="icon-button small" data-cm-bdel="${i}" title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer la bulle'))}">×</button></li>`).join('');
        const slow = m.slow.length || (spec.o?.motion?.slow || []).length ? (spec.o.motion.slow || []).map((s, i) => `<li class="crm-slow" data-i="${i}"><label>${esc(T('De'))}<input type="number" step="1" data-cm-s="from" value="${esc(s.from ?? '')}"></label><label>${esc(T('à'))}<input type="number" step="1" data-cm-s="to" value="${esc(s.to ?? '')}"></label><select data-cm-s="k" aria-label="${esc(T('Combien de fois plus lent'))}">${[2, 3, 5, 10].map(k => `<option value="${k}"${Number(s.k || 3) === k ? ' selected' : ''}>${esc(T('{n} fois plus lent', {n: k}))}</option>`).join('')}</select><button type="button" class="icon-button small" data-cm-sdel="${i}" title="${esc(T('Retirer'))}" aria-label="${esc(T('Retirer le ralenti'))}">×</button></li>`).join('') : '';
        const canOut = !!ext.courseSorties && !kiosk();
        return `<div class="cm">
            ${sec('🎢 Le rythme', `<div class="crm-grid">${field('dur', 'Durée (secondes)', m.dur, {min: 2, max: 900})}${field('hold', 'Arrêt sur la dernière image (secondes)', m.hold, {min: 0, max: 60, step: .5})}</div>
                ${radios('ease', [['inout', 'Départ et arrivée en douceur', 'agréable à suivre', 'les bords passent un peu moins vite'], ['linear', 'Toujours la même vitesse', 'chaque année dure pareil', 'départ et arrêt un peu secs'], ['smooth', 'Très doux', 'lent aux deux bouts', 'le milieu passe plus vite']], EASES.includes(m.ease) && ['inout', 'linear', 'smooth'].includes(m.ease) ? m.ease : 'inout')}`)}
            ${sec('🥇 Le numéro 1', toggle('leader', 'Montrer la carte du premier', m.leader.on), 'Son nom, son chiffre, et depuis combien d’années il est en tête.')}
            ${sec('🕐 L’année', toggle('year', 'Montrer l’année', m.year.on) + (m.year.on ? radios('ystyle', [['count', 'En compteur', 'se lit d’un coup d’œil', 'ne dit pas ce qui reste'], ['dial', 'En cadran', 'on voit le temps passer', 'prend un peu plus de place'], ['frieze', 'En frise', 'début, fin et position ensemble', 'fine sur un petit écran']], m.year.style) : ''))}
            ${sec('💬 Les bulles', `<ul class="crm-list">${bub}</ul><div class="crm-acts"><button type="button" class="button small secondary" data-cm-badd>＋ ${esc(T('Ajouter une bulle'))}</button><button type="button" class="button small secondary" data-cm-sug>✨ ${esc(T('Proposer les dépassements'))}</button></div><div data-cm-sugbox></div>`, 'Un moment fort à une année. L’app en propose quand un nom passe en tête : tu relis, tu gardes ce que tu veux.')}
            ${sec('✋ Placer à la souris', `<div class="crm-formats" role="group" aria-label="${esc(T('Format'))}">${F_LABEL.map(([k, l]) => `<button type="button" class="button small ${k === cur ? '' : 'secondary'}" data-cm-fmt="${k}" aria-pressed="${k === cur}">${esc(T(l))}</button>`).join('')}</div>${moved ? `<div class="crm-acts"><button type="button" class="link-button" data-cm-unplace>↺ ${esc(T('Remettre à leur place dans ce format'))}</button></div>` : ''}`, 'Sur l’aperçu, glisse le titre, l’année, la carte du premier, les images ou une bulle. Au clavier : Tab puis les flèches. Chaque format garde ses places.')}
            ${canOut ? sec('📤 Sortir le résultat', `<div class="crm-acts"><button type="button" class="button small" data-cm-out="mp4">🎬 ${esc(T('Vidéo, GIF, images'))}</button><button type="button" class="button small secondary" data-cm-send>📤 ${esc(T('Envoyer vers…'))}</button><button type="button" class="button small secondary" data-cm-out="course-page">🖱 ${esc(T('Page à manipuler'))}</button><button type="button" class="button small secondary" data-cm-layout>📐 ${esc(T('Améliorer dans l’atelier de mise en page'))}</button></div>`, 'Sans les personnes vivantes ni les fiches confidentielles.') : ''}
            <details class="crm-adv"${OPEN.adv ? ' open' : ''}><summary>⚙️ ${esc(T('Réglages avancés'))}</summary><div class="crm-advbody">
                ${sel('enter', 'Un nom qui entre', ENTER.map(k => [k, SHOWN[k]]), m.enter)}${sel('exit', 'Un nom qui sort', ENTER.map(k => [k, HIDE[k]]), m.exit)}
                ${sel('overtake', 'Pour se doubler', [['slide', 'En douceur'], ['slow', 'Lentement'], ['snap', 'D’un coup']], m.overtake)}
                ${field('bubbleSec', 'Une bulle reste (secondes)', m.bubbleSec, {min: .5, max: 60, step: .5})}
                <h5>${esc(T('🐢 Ralentir'))}</h5><p class="ui-hint">${esc(T('Ces années passent plus lentement, les autres un peu plus vite : la durée totale ne change pas.'))}</p>
                <ul class="crm-list">${slow}</ul><div class="crm-acts"><button type="button" class="button small secondary" data-cm-sadd>＋ ${esc(T('Ralentir des années'))}</button></div>
                <h5>${esc(T('Grandeur (dans ce format)'))}</h5>${[['title', 'Titre'], ['year', 'Année'], ['leader', 'Carte du premier'], ['bubble', 'Bulles']].map(([k, l]) => `<label class="crm-row"><span>${esc(T(l))}</span><input type="range" min="0.5" max="2.5" step="0.1" value="${m.place[fmt]?.[k]?.k || 1}" data-cm-k="${k}" data-unit="×"></label>`).join('')}
            </div></details></div>`;
    }

    /** l'onglet « 🎢 Mouvement » ; api = kindApi de l'éditeur + {setSpec(spec), prev, repaint()} */
    function pane(el, api) {
        paneCtl?.abort(); const ac = paneCtl = new AbortController(), sig = {signal: ac.signal};
        const paint = () => { const y = el.scrollTop; el.innerHTML = html(api.spec(), shownOf(api)); el.scrollTop = y; };
        const M = () => { const s = api.spec(); s.o = s.o || {}; s.o.motion = s.o.motion && typeof s.o.motion === 'object' ? s.o.motion : {}; return s.o.motion; };
        const bar = () => api.prev?.parentElement?.querySelector(':scope > .h-dgp-play');
        const seek = year => { const F = film(shownOf(api)); if (!F) return; const s = Math.min(F.dur, F.secOf(year) + .6); keepPos(api.prev, s); bar()?._seek?.(s); };
        const undo = (msg, before) => A().undoToast?.(T(msg), {undo: () => { api.setSpec(before); paint(); }});
        el.addEventListener('input', e => {
            const t = e.target, i = Number(t.closest('[data-i]')?.dataset.i), m = M();
            if (t.dataset.cm) { const k = t.dataset.cm;
                if (['dur', 'hold', 'bubbleSec'].includes(k)) { const v = num(t.value); if (v === undefined) return; m[k] = v; }
                else if (k === 'leader') m.leader = {...(m.leader || {}), on: t.checked};
                else if (k === 'year') { m.year = {...(m.year || {}), on: t.checked}; api.changed(); return paint(); }
                else if (k === 'ystyle') m.year = {...(m.year || {}), on: true, style: t.value};
                else m[k] = t.value;
                return api.changed(); }
            if (t.dataset.cmB && m.bubbles?.[i]) { m.bubbles[i][t.dataset.cmB] = t.dataset.cmB === 'at' ? num(t.value) : t.value; return api.changed(); }
            if (t.dataset.cmS && m.slow?.[i]) { m.slow[i][t.dataset.cmS] = num(t.value); return api.changed(); }
            if (t.dataset.cmK) { const f = formatOf(api.spec()), k = t.dataset.cmK, p = placeOf(m, f); p[k] = {...(p[k] || (k === 'bubble' ? {} : homeOf(api.prev, f, k, api.spec()))), k: num(t.value, 1)}; return api.changed(); }
        }, sig);
        el.addEventListener('toggle', e => { if (e.target.matches?.('.crm-adv')) OPEN.adv = e.target.open; }, {capture: true, signal: ac.signal});
        el.addEventListener('click', e => { const b = e.target.closest?.('.crm-adv > summary'); if (b) OPEN.adv = !b.parentElement.open; }, {capture: true, signal: ac.signal}); // tout de suite : « toggle » arrive plus tard, un dessin refait entre les deux refermait le volet
        el.addEventListener('click', e => {
            const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
            if ('cmUpgrade' in d) { const before = clone(api.spec()); api.setSpec(upgrade(before)); paint(); undo('✨ Nouvelle course : tes chiffres n’ont pas changé.', before); return; }
            if (d.cmFmt) { const s = api.spec(); s.o.format = KEYF[d.cmFmt]; api.changed(); return paint(); }
            if ('cmBadd' in d) { const m = M(), F = film(shownOf(api)), s = posOf(api.prev), at = Math.round(F ? F.yearAt(s ?? F.dur / 2) : 1900); m.bubbles = [...(m.bubbles || []), {at, text: ''}]; api.changed(); paint(); el.querySelector('.crm-bub:last-child [data-cm-b="text"]')?.focus(); return; }
            if (d.cmBdel !== undefined) { const before = clone(api.spec()), m = M(); m.bubbles.splice(Number(d.cmBdel), 1); api.changed(); paint(); return undo('Bulle retirée', before); }
            if (d.cmSee !== undefined) { const x = M().bubbles?.[Number(d.cmSee)]; if (x) seek(Number(x.at)); return; }
            if ('cmSug' in d) { const L = suggest(shownOf(api)), box = el.querySelector('[data-cm-sugbox]');
                box.innerHTML = L.length ? `<fieldset class="crm-sug"><legend>${esc(T('Garde celles que tu veux :'))}</legend>${L.slice(0, 40).map((x, i) => `<label><input type="checkbox" data-cm-sugi="${i}"${i < 8 ? ' checked' : ''}> <b>${x.at}</b> ${esc(x.text)}</label>`).join('')}<button type="button" class="button small" data-cm-sugok>＋ ${esc(T('Ajouter ces bulles'))}</button></fieldset>` : `<p class="ui-hint">${esc(T('Aucun changement en tête de plus : le même nom reste premier, ou ses bulles sont déjà là.'))}</p>`;
                box._list = L; return; }
            if ('cmSugok' in d) { const box = el.querySelector('[data-cm-sugbox]'), take = [...box.querySelectorAll('[data-cm-sugi]')].filter(x => x.checked).map(x => box._list[Number(x.dataset.cmSugi)]); if (!take.length) return; const before = clone(api.spec()), m = M(); m.bubbles = [...(m.bubbles || []), ...take].sort((p, q) => (p.at || 0) - (q.at || 0)); api.changed(); paint(); return undo('Bulles ajoutées', before); }
            if ('cmSadd' in d) { const m = M(), F = film(shownOf(api)), y = Math.round(F ? F.yearAt(posOf(api.prev) ?? F.dur / 2) : 1900), w = F ? Math.max(1, Math.round((F.to - F.from) / 20)) : 5; m.slow = [...(m.slow || []), {from: y, to: y + w, k: 3}]; api.changed(); return paint(); }
            if (d.cmSdel !== undefined) { const before = clone(api.spec()), m = M(); m.slow.splice(Number(d.cmSdel), 1); api.changed(); paint(); return undo('Ralenti retiré', before); }
            if ('cmUnplace' in d) { const before = clone(api.spec()), m = M(), f = formatOf(api.spec()); if (m.place) delete m.place[f]; (m.bubbles || []).forEach(x => { delete x.x; delete x.y; if (x.pos) delete x.pos[f]; }); api.changed(); paint(); return undo('Tout est revenu à sa place', before); }
            const S = ext.courseSorties, name = api.name?.() || api.spec().o?.title || '';
            if (d.cmOut) return S?.openExport?.({name, getSpec: api.spec, value: d.cmOut});
            if ('cmSend' in d) return S?.send?.({spec: clone(api.spec()), name, id: api.id?.() || 0, year: yearOf(api), anchor: b});
            if ('cmLayout' in d) return S?.toLayout?.({spec: clone(api.spec()), name, year: yearOf(api)});
        }, sig);
        api = {...api, empty: () => !!el.querySelector('.cm > .empty-line')};
        bindPlace(api, sig, paint, M);
        paint();
    }
    /** l'année montrée sous l'aperçu (la dernière si la course n'a pas bougé) */
    function yearOf(api) { const F = film(shownOf(api)), s = posOf(api.prev); return F ? (s === undefined ? F.to : F.yearAt(s)) : null; }
    const placeOf = (m, f) => { m.place = m.place && typeof m.place === 'object' ? m.place : {}; return (m.place[f] = m.place[f] && typeof m.place[f] === 'object' ? m.place[f] : {}); };
    /** la place d'un élément qu'on n'a pas encore bougé (le titre : là où il est écrit) */
    function homeOf(prev, f, k, spec) {
        const h = homeAt(spec.kind, f, k, norm(spec.o?.motion).year.style); if (k === 'images') return {x: 0, y: 0};
        if (k === 'bubble') { const [W, H] = FORMATS[f]; return midOf(prev?.querySelector('[data-course-place="bubble"]')) || {x: h.end ? r3(h.x - (h.w + 24) * Math.sqrt(W * H) / 960 / W / 2) : h.x, y: h.y}; }
        if (h) return {x: h.x, y: h.y};
        const svg = prev?.querySelector('svg'), t = svg?.querySelector('[data-course-place="title"] text'); if (!t) return {x: .5, y: .06};
        const [W, H] = [svg.viewBox.baseVal.width || 1, svg.viewBox.baseVal.height || 1], fr = svg.querySelector('.dgd-fmt'), tr = fr?.transform?.baseVal?.consolidate?.()?.matrix;
        return {x: r3((num(t.getAttribute('x'), 0) + (tr?.e || 0)) / W), y: r3((num(t.getAttribute('y'), 0) + (tr?.f || 0)) / H)};
    }
    /** où une bulle est dessinée : le milieu de son cadre, en part de l'image */
    const midOf = g => { const r = g?.querySelectorAll('rect')[1], v = g?.ownerSVGElement?.viewBox.baseVal, n = k => num(r.getAttribute(k), 0); return r && v?.width ? {x: r3((n('x') + n('width') / 2) / v.width), y: r3((n('y') + n('height') / 2) / v.height)} : null; };
    /** ✋ glisser sur l'aperçu, tant que l'onglet est ouvert */
    function bindPlace(api, sig, paint, M) {
        const prev = api.prev; if (!prev) return;
        const mark = () => prev.querySelectorAll('[data-course-place]').forEach(g => { if (g.closest('[data-course-place]') !== g) return; if (!g.hasAttribute('tabindex')) { g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button'); g.setAttribute('aria-label', T({title: 'Titre : glisser ou flèches', year: 'Année : glisser ou flèches', leader: 'Carte du premier : glisser ou flèches', bubble: 'Bulle : glisser ou flèches', images: 'Images : glisser ou flèches'}[g.dataset.coursePlace] || 'Titre : glisser ou flèches')); } });
        prev.classList.add('crm-placing'); sig.signal.addEventListener('abort', () => prev.classList.remove('crm-placing'));
        const mo = new MutationObserver(() => { mark(); if (api.empty?.() && film(shownOf(api))) paint(); }); mo.observe(prev, {childList: true, subtree: false}); sig.signal.addEventListener('abort', () => mo.disconnect()); mark();
        /** déplacer de (dx, dy), en part de l'image */
        const put = (g, dx, dy) => { const k = g.dataset.coursePlace, m = M(), f = formatOf(api.spec()), q = v => r3(clamp(v, -.1, 1.1));
            if (k === 'bubble') { const b = m.bubbles?.[Number(g.dataset.courseBubble)]; if (!b) return; const h = b.pos?.[f] || (b.x !== undefined && b.y !== undefined ? b : m.place?.[f]?.bubble?.x !== undefined ? m.place[f].bubble : midOf(g) || homeOf(prev, f, k, api.spec())); b.pos = {...(b.pos || {}), [f]: {x: clamp(q(h.x + dx), 0, 1), y: clamp(q(h.y + dy), 0, 1)}}; }
            else { const p = placeOf(m, f), h = p[k] || homeOf(prev, f, k, api.spec()); p[k] = {...h, x: q(h.x + dx), y: q(h.y + dy)}; }
            const s = api.spec(); if (!FKEY[s.o.format]) s.o.format = KEYF[f]; // une place vaut pour un format
            api.changed(); };
        prev.addEventListener('pointerdown', e => {
            const g = e.target.closest?.('[data-course-place]'); if (!g || e.button) return; const svg = g.ownerSVGElement; if (!svg) return;
            e.preventDefault(); e.stopPropagation(); bar(prev)?._stop?.();
            const box = svg.getBoundingClientRect(), W = svg.viewBox.baseVal.width || 1, H = svg.viewBox.baseVal.height || 1, x0 = e.clientX, y0 = e.clientY, k = Math.min(box.width / W, box.height / H) || 1, all = g.dataset.coursePlace === 'images' ? [...svg.querySelectorAll('[data-course-place="images"]')] : [g], base = all.map(x => x.getAttribute('transform') || ''); let dx = 0, dy = 0;
            const move = ev => { dx = (ev.clientX - x0) / k; dy = (ev.clientY - y0) / k; all.forEach((x, i) => x.setAttribute('transform', `translate(${r1(dx)} ${r1(dy)}) ${base[i]}`)); };
            const up = ev => { root.removeEventListener('pointermove', move); root.removeEventListener('pointerup', up); root.removeEventListener('pointercancel', up); if (ev.type === 'pointerup' && Math.hypot(dx * k, dy * k) > 3) { put(g, dx / W, dy / H); paint(); } else all.forEach((x, i) => (base[i] ? x.setAttribute('transform', base[i]) : x.removeAttribute('transform'))); };
            root.addEventListener('pointermove', move); root.addEventListener('pointerup', up); root.addEventListener('pointercancel', up);
        }, sig);
        prev.addEventListener('keydown', e => {
            const g = e.target.closest?.('[data-course-place]'), d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key]; if (!g || !d || e.metaKey || e.ctrlKey || e.altKey) return;
            e.preventDefault(); e.stopPropagation(); const k = e.shiftKey ? .02 : .005, who = `[data-course-place="${g.dataset.coursePlace}"]${g.dataset.courseBubble ? `[data-course-bubble="${g.dataset.courseBubble}"]` : ''}`;
            put(g, d[0] * k, d[1] * k); setTimeout(() => { mark(); prev.querySelector(who)?.focus?.(); }, 220);
        }, sig);
    }
    const bar = prev => prev?.parentElement?.querySelector(':scope > .h-dgp-play');
    /** l'éditeur a changé d'onglet : plus rien n'écoute l'aperçu */
    const leave = () => { paneCtl?.abort(); paneCtl = null; };
    Object.assign(ext.courseMouvement, {pane, leave, html});
})();
