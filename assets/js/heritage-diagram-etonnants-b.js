/* LCNDA — 📊 Diagrammes étonnants, lot b : des objets (le gros fichier, chargé à la demande ; le petit : heritage-diagram-etonnants-b-def.js).
 *  🕯 lifespans, habillage « bougies »  — une bougie par personne, aussi haute que sa vie ; l'année choisie les allume, les fait fondre, les éteint ;
 *  🃏 etchateau                         — le château de cartes : une carte par ancêtre, les parents en bas ; on retire un lien, on voit ce qui tomberait ;
 *  ⚖ n1compare, habillage « balance »   — deux familles sur une balance : de vrais poids dont la somme donne le nombre ;
 *  🫙 shapefall, habillage « bocaux »   — une bille par personne, un bocal par case ; elles tombent, ou sautent d'un rangement à l'autre ;
 *  💿 etdisque                          — une vie en 33 tours : le sillon est le temps, les plages sont les périodes, le bras avance avec les années.
 * Chaque dessin est en SVG, fait de morceaux nommés (ext.diagramTard.pc) : « 🎨 Refaire le dessin » sait les recolorer, les réécrire, les déplacer, les cacher.
 * Même spec → même dessin, à l'octet près ; l'image d'un instant (o.avance, o.__an) se calcule sans l'image d'avant.
 * « Partir des données » : anim_people et diagram_lot17&what=l18cpsrc (les sources par personne), en lecture seule ; un vivant ou une fiche
 * confidentielle n'est jamais nommé ni daté. Rien ne part sur Internet. Essai : tests/test-diagrammes-etonnants-b.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const TD = ext.diagramTard, H = ext.diagramLot17?.H; if (!TD || !H) return;
    const {i18n, esc, num, clamp, r1, r2, fmt, textW, cut, T, tip, rowsOf, str, fold, mix, pick, rnd, wrap, lines, NOWY} = H;
    const {pc, idOf, keyOf} = TD, ok = Number.isFinite, PI = Math.PI, SERIF = 'Georgia, serif';
    const li = (c, t) => mix(c, '#ffffff', t), dk = (c, t) => mix(c, '#000000', t);
    const hex = (c, d) => { const x = H.color(c, d); return /^#[0-9a-f]{6}$/i.test(x) ? x.toLowerCase() : /^#[0-9a-f]{3}$/i.test(x) ? '#' + x.slice(1).replace(/./g, h => h + h).toLowerCase() : d; };
    const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); return (.3 * v[0] + .59 * v[1] + .11 * v[2]) / 255; };
    const on = (o, k, d = true) => (o[k] === undefined || o[k] === '' || o[k] === null ? d : !(o[k] === false || o[k] === '0' || o[k] === 0));
    const one = (o, k, list, d = '') => (list.includes(o[k]) ? o[k] : d);
    const nb = (o, k, d, a, b) => { const v = num(o[k]); return ok(v) ? clamp(v, a, b) : d; };
    const ease = k => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
    const an4 = v => num(String(v ?? '').match(/-?\d{3,4}/)?.[0]);
    const ans = n => i18n(n > 1 ? '{n} ans' : '{n} an', {n: String(n)});
    /** l'avancée du mouvement : null = le dessin complet */
    const avOf = o => { const v = num(o.avance); return ok(v) && v < 1 - 1e-9 ? clamp(v, 0, 1) : null; };

    /* ── les formes simples ── */
    const at = m => { let s = ''; if (m) for (const k in m) { const v = m[k]; if (v === '' || v === undefined || v === null || v === false) continue; s += ` ${k}="${typeof v === 'number' ? r2(v) : esc(v)}"`; } return s; };
    const rect = (x, y, w, h, fill, m) => `<rect x="${r1(x)}" y="${r1(y)}" width="${r1(Math.max(0, w))}" height="${r1(Math.max(0, h))}" fill="${fill}"${at(m)}/>`;
    const circ = (x, y, r, fill, m) => `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(Math.max(0, r))}" fill="${fill}"${at(m)}/>`;
    const elli = (x, y, rx, ry, fill, m) => `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(Math.max(0, rx))}" ry="${r1(Math.max(0, ry))}" fill="${fill}"${at(m)}/>`;
    const path = (d, fill, m) => (d ? `<path d="${d}" fill="${fill}"${at(m)}/>` : '');
    const trait = (d, c, w, m) => (d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${r2(w)}"${m?.['stroke-linecap'] ? '' : ' stroke-linecap="round" stroke-linejoin="round"'}${at(m)}/>` : '');
    const p2 = (x, y) => `${r1(x)} ${r1(y)}`;
    const poly = (L, fill, m) => `<polygon points="${L.map(q => `${r1(q[0])},${r1(q[1])}`).join(' ')}" fill="${fill}"${at(m)}/>`;
    const cercle = (x, y, r) => `M${p2(x - r, y)}a${r1(r)} ${r1(r)} 0 1 0 ${r1(2 * r)} 0a${r1(r)} ${r1(r)} 0 1 0 ${r1(-2 * r)} 0Z`;
    /** un texte jamais plus petit que 9 px ; max : la place (plus petit d'abord, puis coupé) */
    function txt(x, y, s, size, max, m = {}) {
        s = String(s ?? ''); if (!s) return ''; const {font = '', halo = '', hw = 0, tr = '', ...q} = m, k = (font ? 1.05 : 1) * ((q.weight || 400) >= 600 ? 1.07 : 1); let f = Math.max(9, size);
        if (max > 0) { const w = textW(s, f) * k; if (w > max) f = Math.max(9, f * max / w); if (textW(s, f) * k > max * 1.02) s = cut(s, max / k, f); }
        return s ? T(x, y, s, {...q, size: f, extra: `${tr ? ` transform="${tr}"` : ''}${font ? ` font-family="${font}"` : ''}${halo ? ` paint-order="stroke" stroke="${halo}" stroke-opacity="${q.hop ?? .55}" stroke-width="${r1(hw || f * .24)}" stroke-linejoin="round"` : ''}`}) : '';
    }
    /** les dégradés et les découpes d'un dessin : le même n'est écrit qu'une fois */
    function peintre(spec) {
        const id = idOf(spec, 'b'), memo = new Map(), defs = [];
        const put = (k, f) => { if (!memo.has(k)) { const n = id + memo.size.toString(36); memo.set(k, `url(#${n})`); defs.push(f(n)); } return memo.get(k); };
        const st = S => S.map(([t, c, a]) => `<stop offset="${r2(t)}" stop-color="${c}"${a === undefined || a >= 1 ? '' : ` stop-opacity="${r2(a)}"`}/>`).join(''), U = ' gradientUnits="userSpaceOnUse"';
        const lin = (x1, y1, x2, y2, S, user) => put(`l${[x1, y1, x2, y2].map(r2)}${user ? 'u' : ''}${JSON.stringify(S)}`, n => `<linearGradient id="${n}" x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}"${user ? U : ''}>${st(S)}</linearGradient>`);
        const rad = (cx, cy, r, S, {fx, fy, user} = {}) => put(`r${[cx, cy, r, fx, fy].map(r2)}${user ? 'u' : ''}${JSON.stringify(S)}`, n => `<radialGradient id="${n}" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}"${fx === undefined ? '' : ` fx="${r2(fx)}" fy="${r2(fy)}"`}${user ? U : ''}>${st(S)}</radialGradient>`);
        return {lin, rad, h: (...S) => lin(0, 0, 1, 0, S), v: (...S) => lin(0, 0, 0, 1, S), d: (...S) => lin(0, 0, 1, 1, S), clip: shape => put('c' + shape, n => `<clipPath id="${n}">${shape}</clipPath>`),
            tour: d => put('t' + d, n => `<path id="${n}" d="${d}"/>`).slice(5, -1), rogne: (w, h, s) => (s ? `<g clip-path="${put(`k${r1(w)} ${r1(h)}`, n => `<clipPath id="${n}"><rect x="0" y="0" width="${r1(w)}" height="${r1(h)}"/></clipPath>`)}">${s}</g>` : ''), defs: () => (defs.length ? `<defs>${defs.join('')}</defs>` : '')};
    }
    /** une planche : sa couleur et ses veines (trois tracés) */
    function bois(x, y, w, h, c, seed, n) {
        const r = rnd('bois' + seed), d = ['', '', ''];
        for (let i = 0; i < n; i++) { const yy = y + h * (i + .2 + r() * .6) / n, a = Math.min(h / n * .3, 1.5 + r() * 3.5), k = 2 + Math.floor(r() * 3), g = w / k; let s = `M${p2(x, yy)}`;
            for (let j = 0; j < k; j++) s += `q${r1(g / 2)} ${r1((j % 2 ? 1 : -1) * a * (.5 + r()))} ${r1(g)} ${r1((r() - .5) * a * .5)}`; d[r() < .35 ? 1 : r() < .5 ? 2 : 0] += s; }
        return rect(x, y, w, h, c) + `<path d="${d[0]}" fill="none" stroke="${dk(c, .5)}" stroke-width="1.1" stroke-opacity=".2"/>` + (d[1] ? `<path d="${d[1]}" fill="none" stroke="${li(c, .45)}" stroke-width=".9" stroke-opacity=".17"/>` : '') + (d[2] ? `<path d="${d[2]}" fill="none" stroke="${dk(c, .6)}" stroke-width="2.4" stroke-opacity=".1"/>` : '');
    }
    /** une matière fine (mur, papier) : n petites taches en un seul tracé */
    const grain = (x, y, w, h, n, s, seed, c, a) => { const r = rnd('grain' + seed); let d = ''; for (let i = 0; i < n; i++) { const l = s * (.4 + r()), b = l * (.25 + r() * .3), t = r() * PI, px = x + l + r() * Math.max(1, w - 2 * l), py = y + l + r() * Math.max(1, h - 2 * l), cx = Math.cos(t) * l, cy = Math.sin(t) * l, nx = -Math.sin(t) * b, ny = Math.cos(t) * b; d += `M${p2(px - cx, py - cy)}Q${p2(px + nx * 2, py + ny * 2)} ${p2(px + cx, py + cy)}Q${p2(px - nx * 2, py - ny * 2)} ${p2(px - cx, py - cy)}Z`; } return path(d, c, {'fill-opacity': a}); };
    /** « Marie LACOMBE » → ['Marie', 'LACOMBE'] */
    const deux = name => { const w = String(name).split(' ').filter(Boolean); let i = w.length; while (i > 1 && w[i - 1] === w[i - 1].toLocaleUpperCase('fr') && w[i - 1].replace(/[^\p{L}]/gu, '').length > 1) i--; return i < w.length ? [w.slice(0, i).join(' '), w.slice(i).join(' ')] : [w.join(' '), '']; };
    /** la fin de la clé d'un morceau : le nom ; deux homonymes : le nom et l'année ; deux vrais jumeaux de papier : un numéro en plus */
    const qui = s => keyOf(String(s ?? '').replace(/:/g, ' ')).slice(0, 60);
    function cles(list) { const n = new Map(), used = new Set(); list.forEach(x => { const k = qui(x.name); n.set(k, (n.get(k) || 0) + 1); }); return list.map(x => { let k = qui(x.name); if (n.get(k) > 1 && x.year !== undefined && x.year !== '') k += '-' + qui(x.year); const b = k; for (let j = 2; used.has(k); j++) k = `${b}-${j}`; used.add(k); return k; }); }
    /** pas assez de données : une phrase, avec le nombre */
    const vide = (W, fs, what, fill) => { const msg = i18n('Pas encore assez de données pour {what} : {fill}', {what, fill}), f = Math.max(9, fs * .9), l = wrap(msg, W * .92, f, 5); return {h: 40 + l.length * f * 1.2, svg: pc('message', i18n('Le message'), lines(W / 2, 20 + l.length * f * .6, l, f, {fill: '#777777'})), legend: [], desc: msg}; };
    const note = (...l) => l.filter(Boolean).map(text => ({k: 'note', text}));

    /* ═════════ 🕯 Les bougies (habillage des Barres de durée de vie) ═════════ */
    const BG_MAX = 120, BG_SUP = 60;
    /** les vies : seulement celles qui sont finies ; sans décès connu et né il y a moins de 100 ans : peut-être en vie, jamais montré */
    function viesDe(spec) {
        const o = spec.o || {}, all = rowsOf(spec, 'rows', 600).map(r => ({name: str(r.name, 70), a: an4(r.from), b: an4(r.to), g: str(r.group, 40)})).filter(r => r.name), sup = nb(o, 'unknownLen', 0, 0, 120) || BG_SUP;
        const daté = all.filter(r => ok(r.a)), L = daté.filter(r => ok(r.b) || r.a <= NOWY - 100); L.forEach(r => { r.year = r.a; r.inconnu = !ok(r.b) || r.b < r.a; r.fin = r.inconnu ? r.a + sup : Math.max(r.b, r.a + .5); });
        if (o.sort === 'birth') L.sort((x, y) => x.a - y.a || x.name.localeCompare(y.name)); else if (o.sort === 'length') L.sort((x, y) => (y.fin - y.a) - (x.fin - x.a)); else if (o.sort === 'group') L.sort((x, y) => x.g.localeCompare(y.g, 'fr') || x.a - y.a);
        return {L, sup, sans: all.length - daté.length, vivants: daté.length - L.length};
    }
    /** l'année où le plus de bougies brûlent (la plus proche du milieu, s'il y en a plusieurs) */
    function belleAnnee(L) {
        const E = [...new Set(L.flatMap(p => [p.a, p.fin]))].sort((x, y) => x - y), mid = (E[0] + E[E.length - 1]) / 2; let best = null;
        for (let i = 0; i + 1 < E.length; i++) { const y = Math.floor((E[i] + E[i + 1]) / 2), n = L.filter(p => y >= p.a && y < p.fin).length, d = Math.abs(y - mid); if (!best || n > best.n || (n === best.n && d < best.d)) best = {n, d, y}; }
        return best ? best.y : Math.floor(E[0]);
    }
    function bougies(spec, W, fs) {
        const o = spec.o || {}, V = viesDe(spec); let L = V.L;
        if (!L.length) return vide(W, fs, i18n('allumer des bougies'), i18n('{n} personne avec une naissance et une vie finie ; il en faut au moins 1. Une personne peut-être en vie n’a jamais de bougie.', {n: '0'}));
        const over = L.length - BG_MAX; if (over > 0) L = L.slice(0, BG_MAX);
        const G = peintre(spec), u = W / 1000, N = L.length, key = cles(L), Y = ok(o.__an) ? o.__an : ok(num(o.bgYear)) ? clamp(num(o.bgYear), -3000, 3000) : belleAnnee(L), yy = Math.floor(Y + 1e-6);
        const wall = hex(o.bgWall, '#33404d'), wax0 = hex(o.bgWax, '#f3e6c8'), groups = [...new Set(L.map(p => p.g))], colG = g => hex(o['c_' + g], pick(spec, groups.indexOf(g))), byG = o.bgColor === 'group' && groups.some(Boolean), waxOf = p => (byG ? li(colG(p.g), .12) : wax0);
        const flame = hex(o.bgFlame, '#ff8d22'), flame2 = flame === '#ff8d22' ? '#ffc64a' : li(flame, .42), shape = one(o, 'bgShape', ['thin', 'thick', 'flat']), dish = one(o, 'bgHolder', ['stick', 'none']), scene = one(o, 'bgScene', ['window', 'plain']);
        /* les étagères */
        const minSp = Math.max(46, fs * 4.1), room = W - 40 * u, per = Math.max(1, Math.floor(room / minSp)), idx = L.map((p, i) => i), split = l => { const n = Math.max(1, Math.ceil(l.length / per)), q = Math.ceil(l.length / n); return Array.from({length: n}, (_, i) => l.slice(i * q, i * q + q)).filter(x => x.length); };
        const mode = one(o, 'bgRows', ['one', 'group']), shelves = mode === 'one' ? [{l: idx, name: ''}] : mode === 'group' ? groups.flatMap(g => split(idx.filter(i => L[i].g === g)).map((l, j) => ({l, name: j ? '' : g}))) : split(idx).map(l => ({l, name: ''}));
        const S = shelves.length, most = Math.max(...shelves.map(s => s.l.length)), sp = Math.min(room / most, 140 * Math.max(u, .62)), sc = clamp(sp / 125, .12, 1.15), hw = {thin: 13, thick: 33, flat: 40}[shape] * sc || 23 * sc;
        const maxLen = Math.max(40, ...L.map(p => p.fin - p.a)), Hm = (S === 1 ? clamp(470 * u, 190, 430) : clamp(470 * u * (S === 2 ? .66 : .5), 132, 330)) * (shape === 'flat' ? .3 : 1) * nb(o, 'bgTall', 100, 40, 200) / 100, py = Hm / maxLen;
        /* les textes des plaques */
        const small = sp < 38, nameMode = small ? 'none' : one(o, 'bgText', ['first', 'none'], 'full'), dates = on(o, 'bgDates') && !small, fn = Math.max(9, Math.min(24 * sc, fs * 1.3)), fd = Math.max(9, Math.min(20 * sc, fs * 1.1)), names = L.map(p => deux(p.name)), two = nameMode === 'full' && names.some(n => n[1]);
        const pw = Math.min(sp - 5, Math.max(116 * sc, 74)), ph = 9 * sc + (nameMode === 'none' ? 0 : fn * 1.16) + (two ? fn * 1.08 : 0) + (dates ? fd * 1.22 : 0) + 7 * sc, plaque = nameMode !== 'none' || dates;
        const fy = clamp(66 * u, 25, 64), fc = clamp(26 * u, 10.5, fs * 1.6), head = fy + fc * 1.3 + 16 * u, flameR = 82 * sc, foot = 16 * sc, top = 14 * sc, front = plaque ? ph + 16 * u : 26 * u, gName = mode === 'group' && groups.some(Boolean) ? fs * 1.5 : 0;
        const shelfH = gName + flameR + Hm + foot + top + front, HT = head + S * shelfH + (S - 1) * 12 * u;
        /* la pièce */
        const lit = L.filter(p => Y >= p.a && Y < p.fin).length; let bg = rect(0, 0, W, HT, G.v([0, dk(wall, .72)], [1, dk(wall, .5)]));
        if (scene !== 'plain') bg += grain(0, 0, W, HT, 90, 20 * Math.max(u, .55), 1, '#ffffff', .035) + grain(0, 0, W, HT, 70, 24 * Math.max(u, .55), 2, '#000000', .1);
        let svg = pc('fond', i18n('Le mur'), bg);
        if (scene === 'window') { const w = 210 * Math.max(u, .45), h = w * 1.12, x = 34 * u, y = 26 * u, m = w * .045; let s = rect(x - m, y - m, w + 2 * m, h + 2 * m, G.d([0, li(wall, .22)], [1, dk(wall, .35)]), {rx: 3}) + rect(x, y, w, h, G.v([0, '#0d1b3a'], [1, '#3d5a8c'])); const r = rnd('etoiles'); for (let i = 0; i < 16; i++) s += circ(x + w * (.06 + r() * .88), y + h * (.05 + r() * .6), .6 + r() * 1.1, '#fff6d8', {'fill-opacity': .4 + r() * .5});
            s += circ(x + w * .72, y + h * .27, w * .1, '#fdf3cf') + circ(x + w * .675, y + h * .245, w * .088, '#14264a') + path(`M${p2(x, y + h)}V${r1(y + h * .84)}q${r1(w * .2)} ${r1(-h * .1)} ${r1(w * .42)} 0t${r1(w * .58)} ${r1(-h * .03)}V${r1(y + h)}Z`, '#0a1226') + rect(x + w / 2 - m / 3, y, m * .66, h, li(wall, .12)) + rect(x, y + h * .46, w, m * .66, li(wall, .12)); svg += pc('fenetre', i18n('La fenêtre'), s); }
        if (on(o, 'bgRoom') && lit) svg += pc('lumiere', i18n('La lumière de la pièce'), rect(0, 0, W, HT, '#ffb05c', {'fill-opacity': Math.min(.2, .022 * lit)}));
        /* les bougies */
        const many = N > 36, X = [], glow = [], body = []; let yTop = head;
        const holderG = G.h([0, '#8f6a26'], [.3, '#f3d88e'], [.6, '#b98a35'], [1, '#5b4012']), holderI = G.h([0, '#5b4012'], [.6, '#d7ae58'], [1, '#8f6a26']), litG = G.v([0, '#f7e2a4'], [.5, '#d6ab52'], [1, '#a67c30']), offG = G.v([0, '#a8976d'], [1, '#6f5a31']);
        const haloG = G.rad(.5, .5, .5, [[0, '#ffb054', .46], [.25, '#ff963c', .19], [1, '#ff781e', 0]]), haloI = G.rad(.5, .5, .5, [[0, '#ffd682', .7], [1, '#ffaa3c', 0]]), topG = G.v([0, '#ffa83c', .75], [.35, '#ff9632', .28], [1, '#ff8c28', 0]);
        const f1 = G.v([0, flame2, .3], [.4, flame2], [.8, flame], [1, '#466ee6', .75]), f2 = G.v([0, '#ffe999'], [.65, '#fff6cf'], [1, '#ffb648']);
        shelves.forEach((s, si) => {
            const BY = yTop + gName + flameR + Hm, w0 = sp * s.l.length, y1 = BY + foot; let board = bois(0, y1, W, top, '#7b5230', 5 + si, 3) + bois(0, y1 + top, W, front, '#573619', 16 + si, Math.max(4, Math.round(front / 9)));
            board += rect(0, y1 + top, W, front, G.v([0, '#000000', .45], [.14, '#000000', .05], [1, '#000000', .4])) + rect(0, y1 + top - 1, W, 1.6, '#ffdcaa', {'fill-opacity': .28}) + rect(0, y1 - 3 * u, W, 3 * u, '#000000', {'fill-opacity': .18});
            svg += pc(`etagere:${s.name && mode === 'group' ? qui(s.name) + (si && shelves.findIndex(q => q.name === s.name) !== si ? '-' + si : '') : si + 1}`, i18n('L’étagère'), board);
            if (gName && s.name) svg += pc(`groupe:${qui(s.name)}`, s.name, txt(20 * u, yTop + gName * .6, s.name, fs * 1.05, W * .6, {anchor: 'start', weight: 700, fill: '#ffe3ad', font: SERIF}));
            s.l.forEach((i, j) => {
                const p = L[i], x = W / 2 - w0 / 2 + sp * (j + .5), len = p.fin - p.a, h = len * py, on1 = Y >= p.a && Y < p.fin, un = Y < p.a, k = clamp((Y - p.a) / len, 0, 1), m = k * h, c = on1 ? waxOf(p) : mix(waxOf(p), wall, un ? .3 : .42), K = key[i], q = (a, b) => p2(x + a * sc, BY + b * sc);
                const hh = Math.max((un || on1 ? 14 : 9) * sc, h - m), yt = BY + 2 * sc - hh, r = rnd('cire' + p.name + p.a), info = `${p.name} : ${Math.round(p.a)} – ${p.inconnu ? '?' : Math.round(p.fin)}${p.inconnu ? '' : ` (${ans(Math.round(p.fin - p.a))})`}`; let g = '', v = '';
                /* la lueur, derrière tout */
                if (on1) glow.push(pc(`lueur:${K}`, i18n('La lueur de {n}', {n: p.name}), circ(x, yt - 24 * sc, 225 * sc * (N > 40 ? .7 : 1) * (1 + Math.sin(Y * .9 + i * 2) * .03), haloG)));
                /* le bougeoir */
                g = elli(x, BY + 20 * sc, 57 * sc, 8 * sc, '#000000', {'fill-opacity': .4});
                if (dish !== 'none') g += (dish === 'stick' ? path(`M${q(-15, 14)}L${q(-9, 4)}L${q(9, 4)}L${q(15, 14)}Z`, holderG) + elli(x, BY + 13 * sc, 40 * sc, 8 * sc, holderG) + trait(`M${q(38, 12)}q${r1(20 * sc)} ${r1(-4 * sc)} ${r1(14 * sc)} ${r1(-17 * sc)}q${r1(-8 * sc)} ${r1(-7 * sc)} ${r1(-15 * sc)} ${r1(5 * sc)}`, '#b98a35', 4.4 * sc) : elli(x, BY + 10 * sc, 54 * sc, 13 * sc, holderG) + elli(x, BY + 6 * sc, 46 * sc, 9.5 * sc, holderI));
                v += pc(`bougeoir:${K}`, i18n('Le bougeoir de {n}', {n: p.name}), g);
                /* la cire déjà fondue */
                if (on(o, 'bgGhost') && (m > 4 * sc || p.inconnu)) v += pc(`fondu:${K}`, i18n('La cire fondue de {n}', {n: p.name}), rect(x - hw, BY - h, 2 * hw, Math.max(4, (p.inconnu ? h : m) + 3 * sc), 'none', {rx: 5 * sc, stroke: p.inconnu ? '#ffd9a0' : '#fff0d2', 'stroke-opacity': p.inconnu ? .75 : .42, 'stroke-width': Math.max(.8, 2 * sc), 'stroke-dasharray': `${r1(5 * sc)} ${r1(7 * sc)}`}));
                /* la bougie */
                g = k > .02 && k < 1 || (!un && !on1) ? elli(x, BY + 3 * sc, hw + (1 + 17 * k) * sc, (5 + 5 * k) * sc, G.h([0, dk(c, .28)], [.4, li(c, .25)], [1, dk(c, .35)])) : '';
                g += path(`M${p2(x - hw, yt)}V${r1(BY)}Q${p2(x, BY + 10 * sc)} ${p2(x + hw, BY)}V${r1(yt)}Z`, G.h([0, dk(c, .36)], [.28, li(c, .3)], [.55, c], [1, dk(c, .44)]), p.inconnu ? {'fill-opacity': .72} : null);
                if (on1) g += rect(x - hw, yt, 2 * hw, Math.min(150 * sc, hh), topG);
                if (on(o, 'bgMarks')) { let d = ''; for (let a = 10; a < len; a += 10) { const y = BY - a * py; if (y > yt + 7 * sc) d += `M${p2(x - hw + 1, y)}q${r1(hw - 1)} ${r1(6 * sc)} ${r1(2 * hw - 2)} 0`; } g += trait(d, '#462d14', Math.max(.7, 2 * sc), {'stroke-opacity': .5, 'stroke-linecap': 'butt'}); }
                if (on(o, 'bgDrips') && on1 && k > .05 && !many) { let a = '', b = '', dr = ''; [-20, -9, 13, 21, 4].forEach(dx => { const X0 = dx * hw / 23, l = Math.min(hh - 10 * sc, (18 + r() * 92) * sc * Math.min(1, k * 2.2)); if (l < 7 * sc) return; a += `M${p2(x + X0, yt + 3 * sc)}v${r1(l)}`; b += `M${p2(x + X0 - sc, yt + 3 * sc)}v${r1(l - 2 * sc)}`; dr += circ(x + X0, yt + 3 * sc + l, 5.2 * sc, li(c, .15)); }); g += trait(a, dk(c, .2), 8.5 * sc) + trait(b, li(c, .35), 5 * sc) + dr; }
                g += elli(x, yt, hw, 6.5 * sc, dk(c, .12)) + elli(x, yt + sc, hw - 4 * sc, 4.4 * sc, on1 ? '#ffd58a' : dk(c, .3)) + trait(`M${p2(x, yt + sc)}Q${p2(x + sc, yt - 8 * sc)} ${p2(x + 3 * sc, yt - 14 * sc)}`, '#1d1611', Math.max(1, 3 * sc));
                v += pc(`bougie:${K}`, p.name, tip(info) + g);
                /* la flamme, la fumée */
                if (on1) { const sw = (Math.sin(Y * 1.3 + i * 1.7) * 4 + Math.sin(Y * 2.1 + i) * 2) * sc, s0 = 54 * sc * (1 + Math.sin(Y * 1.9 + i * 3) * .05), y = yt - 8 * sc, drop = (z, w, f) => path(`M${p2(x + 2 * sc, y + 6 * sc)}C${p2(x - w, y + 2 * sc)} ${p2(x - w * .95, y - z * .5)} ${p2(x + 2 * sc + sw, y - z)}C${p2(x + w * .9, y - z * .5)} ${p2(x + 4 * sc + w, y + 2 * sc)} ${p2(x + 2 * sc, y + 6 * sc)}Z`, f);
                    v += pc(`flamme:${K}`, i18n('La flamme de {n}', {n: p.name}), circ(x, y - 20 * sc, 56 * sc, haloI) + drop(s0, 15 * sc, f1) + drop(s0 * .66, 8.5 * sc, f2)); }
                if (!on1 && !un && on(o, 'bgSmoke') && Y - p.fin < 5) { let d = `M${p2(x + 3 * sc, yt - 14 * sc)}`; for (let z = 1; z < 12; z++) d += `L${p2(x + (3 + Math.sin(z * .8 + Y * 2) * z * 1.3) * sc, yt - (16 + z * 9) * sc)}`; v += pc(`fumee:${K}`, i18n('La fumée de {n}', {n: p.name}), trait(d, '#dce1eb', 3.5 * sc, {'stroke-opacity': clamp(.5 - (Y - p.fin) * .09, .05, .5)})); }
                if (on1 && on(o, 'bgAge', false) && !small) v += pc(`age:${K}`, i18n('L’âge de {n}', {n: p.name}), txt(x, yt - 74 * sc, ans(Math.floor(Y - p.a)), Math.min(fs * 1.1, 22 * sc), sp, {fill: '#ffe3ad', weight: 700}));
                /* la plaque */
                if (plaque) { const y0 = y1 + top + (front - ph) / 2, ink = '#2a1a04'; g = rect(x - pw / 2 + 1.5, y0 + 2, pw, ph, '#000000', {rx: 3, 'fill-opacity': .35}) + rect(x - pw / 2, y0, pw, ph, on1 ? litG : offG, {rx: 3, stroke: '#39260a', 'stroke-width': 1.2}); let y = y0 + 6 * sc;
                    if (nameMode !== 'none') { g += txt(x, y + fn * .58, names[i][0], fn, pw - 6, {weight: 700, fill: ink, font: SERIF}); y += fn * 1.16; if (two) { g += txt(x, y + fn * .5, names[i][1], fn * .86, pw - 6, {weight: 700, fill: ink, font: SERIF}); y += fn * 1.08; } }
                    if (dates) g += txt(x, y + fd * .55, `${Math.round(p.a)}–${p.inconnu ? '?' : Math.round(p.fin)}`, fd, pw - 6, {weight: 600, fill: ink});
                    v += pc(`plaque:${K}`, i18n('La plaque de {n}', {n: p.name}), g); }
                body.push(pc(`personne:${K}`, p.name, v));
            });
            yTop += shelfH + 12 * u;
        });
        svg += G.rogne(W, HT, glow.join('')) + body.join('');
        svg += pc('annee', i18n('L’année'), txt(W - 26 * u, 14 * u + fy * .55, String(yy), fy, 0, {anchor: 'end', weight: 700, fill: '#ffe3ad', font: SERIF})) + pc('compte', i18n('Combien sont allumées'), txt(W - 26 * u, 16 * u + fy + fc * .6, i18n(lit > 1 ? '{n} allumées sur {t}' : '{n} allumée sur {t}', {n: String(lit), t: String(N)}), fc, W * .7, {anchor: 'end', weight: 600, fill: '#ffe3ad'}));
        const alive = L.filter(p => Y >= p.a && Y < p.fin), who = alive.slice(0, 6).map(p => `${p.name} (${ans(Math.floor(Y - p.a))})`).join(', ') + (alive.length > 6 ? ' ' + i18n('et {n} autres', {n: String(alive.length - 6)}) : ''), say = alive.length ? i18n('En {y} : {who}.', {y: String(yy), who}) : i18n('En {y}, aucune bougie allumée.', {y: String(yy)}), nInc = L.filter(p => p.inconnu).length;
        return {h: HT, svg: G.defs() + svg, legend: byG ? groups.filter(Boolean).map(g => ({label: g, color: colG(g)})) : [], desc: say,
            foot: note(say, nInc && i18n('Décès inconnu ({n}) : la hauteur est supposée ({y} ans), en pointillé.', {n: String(nInc), y: String(V.sup)}), V.vivants && i18n('Peut-être en vie ({n}) : pas de bougie.', {n: String(V.vivants)}), V.sans && i18n('Sans année de naissance ({n}) : pas de bougie.', {n: String(V.sans)}), over > 0 && i18n('{t} vies : les {n} premières seulement, pour que le dessin reste lisible.', {t: String(L.length + over), n: String(BG_MAX)}))};
    }
    /* ═════════ 🃏 Le château de cartes ═════════ */
    const CH_COL = ['#26313c', '#2a5d8f', '#b3262e', '#c96a1c'], CH_SOL = ['#b3261e', '#c07d12', '#2c7a4b'];
    const PIED = 'M-.06 .1Q-.05 .8 -.38 1L.38 1Q.05 .8 .06 .1Z', rond = (a, b) => `M${a - .45} ${b}C${a - .45} ${b - .249} ${a - .249} ${b - .45} ${a} ${b - .45}C${a + .249} ${b - .45} ${a + .45} ${b - .249} ${a + .45} ${b}C${a + .45} ${b + .249} ${a + .249} ${b + .45} ${a} ${b + .45}C${a - .249} ${b + .45} ${a - .45} ${b + .249} ${a - .45} ${b}Z`;
    /** pique, trèfle, cœur, carreau (rayon 1) */
    const ENSEIGNE = ['M0 -1C1.5 .1 .8 .95 0 .42C-.8 .95 -1.5 .1 0 -1Z' + PIED, rond(0, -.48) + rond(-.5, .22) + rond(.5, .22) + PIED, 'M0 1C-1.5 -.1 -.8 -1.25 0 -.42C.8 -1.25 1.5 -.1 0 1Z', 'M0 -1L.76 0L0 1L-.76 0Z'];
    /** un tracé déformé par M (les couples de nombres sont des points) ; x, y, r : sa place et sa taille avant M */
    const plie = (M, d, x = 0, y = 0, r = 1) => d.replace(/(-?[\d.]+)[ ,](-?[\d.]+)/g, (_, a, b) => p2(...M(x + a * r, y + b * r)));
    const coins = (x, y, w, h, r) => `M${r1(x + r)} ${r1(y)}L${r1(x + w - r)} ${r1(y)}Q${r1(x + w)} ${r1(y)} ${r1(x + w)} ${r1(y + r)}L${r1(x + w)} ${r1(y + h - r)}Q${r1(x + w)} ${r1(y + h)} ${r1(x + w - r)} ${r1(y + h)}L${r1(x + r)} ${r1(y + h)}Q${r1(x)} ${r1(y + h)} ${r1(x)} ${r1(y + h - r)}L${r1(x)} ${r1(y + r)}Q${r1(x)} ${r1(y)} ${r1(x + r)} ${r1(y)}Z`;
    const etage = n => Math.floor(Math.log2(n)) - 1, dessus = (n, top) => { const out = [], go = k => { if (k > top) return; out.push(k); go(2 * k); go(2 * k + 1); }; go(n); return out; };
    /** les cartes : numéro sur le dessin → {n, g (son vrai numéro Sosa), name, ok (une preuve), niv (0, 1, 2)} ; un ancêtre qui manque sous des ancêtres connus : une carte sans nom */
    function cartesDe(spec) {
        const o = spec.o || {}, F = clamp(Math.round(num(o.floors)) || 4, 3, 6), top = 2 ** (F + 1) - 1, v = clamp(Math.round(num(o.view)) || 1, 1, 63), by = new Map(), C = new Map();
        rowsOf(spec, 'rows', 2000).forEach(r => { const n = Math.round(num(r.sosa)); if (n >= 2 && !by.has(n)) by.set(n, r); });
        const vrai = n => { const d = 2 ** Math.floor(Math.log2(n)); return v * d + (n - d); };
        for (let n = top; n >= 2; n--) { const r = by.get(vrai(n)); if (!r && !C.has(2 * n) && !C.has(2 * n + 1)) continue; const p = r ? Math.max(0, num(r.proofs) || 0) : 0, dna = !!r && /^(oui|yes|1|true|x)$/i.test(str(r.dna, 8)), name = r ? str(r.name, 60) : '';
            C.set(n, {n, g: vrai(n), name, qui: name || i18n('l’ancêtre n° {n}', {n: String(vrai(n))}), ok: o.need === 'dna' ? dna : o.need === '2' ? p >= 2 : p >= 1, niv: dna || p >= 2 ? 2 : p >= 1 ? 1 : 0}); }
        const dep = n => dessus(n, top).filter(k => C.has(k)).length, faibles = [...C.values()].filter(c => !c.ok).map(c => ({c, d: dep(c.n)})).sort((a, b) => b.d - a.d || a.c.n - b.c.n);
        return {C, F, top, v, dep, faible: faibles[0] || null, sansPreuve: faibles.length};
    }
    function chateau(spec, W, fs) {
        const o = spec.o || {}, {C, F, top, v, dep, faible, sansPreuve} = cartesDe(spec), N = C.size;
        if (!N) return vide(W, fs, i18n('bâtir le château'), i18n('{n} ancêtre avec un numéro Sosa ; il en faut au moins 1 (2 = le père, 3 = la mère).', {n: '0'}));
        const G = peintre(spec), k = avOf(o), small = W < 520, wall = hex(o.wall, '#35566a'), backC = hex(o.back, '#8f2433'), wood = hex(o.table, '#8a5a33'), colored = o.style === 'color', droites = o.lean === 'straight', light = lum(wall) > .55;
        const c0 = [...C.values()].find(c => String(c.g) === String(Math.round(num(o.cut)))), show = o.stay === 'show', fall = new Set(c0 ? dessus(c0.n, top).filter(n => C.has(n)) : []), tt = c0 && !show ? (k === null ? 1 : clamp((k - .1) / .9, 0, 1)) : 0, monte = !c0 && k !== null ? k : null;
        /* la place : le dessin de la maquette (1 000 de large) ; sur un petit écran, le château prend toute la largeur */
        const labels = on(o, 'tGen'), haut = 662 - Array.from({length: F}, (_, f) => 300 / 2 ** f + 5).reduce((a, b) => a + b, 0) - 38, drop = Math.max(0, 40 - haut), sc = small ? (W - (labels ? 58 : 12) - 10) / 632 : W / 1000, X0 = small ? (labels ? 58 : 12) - 290 * sc : 0, Y0 = (small ? 14 - (haut + drop) * sc + 26 * sc : 0), HT = Y0 + (762 + drop) * sc, yT = Y0 + (560 + drop) * sc;
        const X = x => X0 + x * sc, Y = y => Y0 + y * sc;
        const pose = n => { const f = etage(n), i = (n - 2 ** (f + 1)) >> 1, q = 1 / 2 ** f, b = 430 * q, h = 300 * q, D = [200 * q, -78 * q], m = n % 2; let y = 662 + drop; for (let z = 0; z < f; z++) y -= 300 / 2 ** z + 5; const x = 292 + i * b + (200 - D[0]) / 2, e = droites ? b * .1 : 0; y += (-78 - D[1]) / 2;
            return {f, q, h, D, p: [m ? x + b - e : x + e, y], V: droites ? [0, -h] : [m ? -b / 2 : b / 2, -h], pl: [m ? x + b / 2 : x, y - h, b / 2]}; };
        const quart = n => { while (n > 7) n >>= 1; return n < 4 ? (n === 2 ? 0 : 2) : n - 4; }, cote = n => { while (n > 3) n >>= 1; return n - 2; };
        const colOf = c => (o.colorBy === 'proof' ? CH_SOL[c.niv] : o.colorBy === 'side' ? [CH_COL[1], CH_COL[2]][cote(c.n)] : CH_COL[quart(c.n)]);
        const list = [...C.values()].sort((a, b) => a.n - b.n), keys = new Map(cles(list.map(c => ({name: c.name || 'inconnu ' + c.g, year: c.g}))).map((s, i) => [list[i].n, s]));
        /* le mur, la table */
        let svg = pc('fond', i18n('Le mur'), rect(0, 0, W, HT, G.rad(.56, .4, .78, on(o, 'lamp') ? [[0, li(wall, .26)], [.5, wall], [1, dk(wall, .55)]] : [[0, wall], [1, dk(wall, .16)]])));
        if (on(o, 'lamp')) svg += pc('lampe', i18n('La lumière'), elli(X(560), Y(250), 420 * sc, 330 * sc, G.rad(.5, .5, .5, [[0, '#fff3d2', .2], [.6, '#fff3d2', .06], [1, '#fff3d2', 0]])));
        svg += pc('table', i18n('La table'), bois(0, yT, W, HT - yT, wood, 21, small ? 9 : 15) + rect(0, yT, W, HT - yT, G.v([0, '#000000', .42], [.3, '#000000', .04], [1, '#000000', .3])));
        /* une carte posée dans l'espace : p (son coin), V (vers le haut), D (la profondeur) */
        const carre = (p, V, D) => { const w = Math.hypot(...D), h = Math.hypot(...V) || 1, a = D[0] / w, b = D[1] / w, c = -V[0] / h, d = -V[1] / h, e = X(p[0] + V[0]), f = Y(p[1] + V[1]); return {w: w * sc, h: h * sc, det: D[0] * -V[1] - D[1] * -V[0], M: (x, y) => [a * x + c * y + e, b * x + d * y + f], tr: (x, y) => `matrix(${[a, b, c, d].map(z => +z.toFixed(4)).join(' ')} ${r1(a * x + c * y + e)} ${r1(b * x + d * y + f)})`}; };
        function carte(c, p, V, D, {sh = 0, pick = false} = {}) {
            const {w, h, det, M, tr} = carre(p, V, D), K = keys.get(c.n), col = colOf(c), s = quart(c.n); let g = '', out = '';
            if (det < 0) { const q = Math.min(w, h) * .08, bord = plie(M, coins(0, 0, w, h, q)), step = Math.max(8, w * .16); let d = ''; for (let i = -h + step / 2; i < w; i += step) { const a = Math.max(0, i), b = Math.min(w, i + h); if (b - a < 4) continue; d += `M${p2(...M(clamp(a, q, w - q), clamp(a - i, q, h - q)))}L${p2(...M(clamp(b, q, w - q), clamp(b - i, q, h - q)))}M${p2(...M(clamp(a, q, w - q), clamp(h - a + i, q, h - q)))}L${p2(...M(clamp(b, q, w - q), clamp(h - b + i, q, h - q)))}`; }
                g = path(bord, '#fbf7ee', {stroke: '#28201a', 'stroke-opacity': .6, 'stroke-width': .9}) + path(plie(M, coins(q, q, w - 2 * q, h - 2 * q, q * .5)), backC) + trait(d, li(backC, .6), Math.max(.6, w * .012), {'stroke-opacity': .5}); }
            else { const face = plie(M, coins(0, 0, w, h, w * .07)), f = colored ? li(col, .12) : '#fdfaf2', ink = !c.ok ? '#f0f8ff' : colored ? '#ffffff' : col;
                g = c.ok ? path(face, sh ? dk(f, sh) : f, {stroke: '#28201a', 'stroke-opacity': .65, 'stroke-width': r2(Math.max(.6, Math.min(1.2, w * .016)))}) : path(face, '#e1f0fa', {'fill-opacity': .14}) + trait(face, '#f0f8ff', Math.max(.9, Math.min(1.6, w * .012)), {'stroke-opacity': .9, 'stroke-dasharray': `${r1(Math.max(2.2, w * .05))} ${r1(Math.max(2.2, w * .045))}`});
                const E = (x, y, r) => path(plie(M, ENSEIGNE[s], x, y, r), ink), t = (x, y, str1, size, max, m) => txt(0, 0, str1, size, max, {weight: 800, fill: ink, font: SERIF, tr: tr(x, y), ...m}), no = String(c.g), gros = w >= 74, sosa = on(o, 'tSosa');
                const lignes = on(o, 'tName') && c.name ? deux(c.name).filter(Boolean) : [], fN = Math.max(9, w * .125), tient = lignes.length && lignes.every(l => textW(l, fN) * 1.12 <= w * .9), role = !v || v === 1 ? (c.n === 2 ? i18n('père') : c.n === 3 ? i18n('mère') : '') : '';
                if (gros) { const f1 = Math.max(9, w * .22); if (sosa) out += pc(`numero:${K}`, i18n('Le numéro de {n}', {n: c.qui}), t(w * .06 + textW(no, f1) * .55, h * .17, no, f1, 0)); g += E(w * .17, h * (sosa ? .17 : .1) + (sosa ? w * .22 : 0), w * .085); if (c.ok || !on(o, 'tWeak')) g += E(w / 2, h * .5, w * .24); }
                else if (w >= 17 && sosa && textW(no, Math.max(9, w * .46)) <= w * .94) { out += pc(`numero:${K}`, i18n('Le numéro de {n}', {n: c.qui}), t(w / 2, h * (w >= 30 && tient ? .34 : .4), no, Math.max(9, w * (w >= 30 && tient ? .36 : .46)), w * .94)); if (c.ok || !on(o, 'tWeak') || w < 24) g += E(w / 2, h * (tient && w >= 30 ? .58 : .76), w * .16); }
                else g += E(w / 2, h / 2, w * .26);
                if (!c.ok && on(o, 'tWeak') && w >= 24) out += pc(`doute:${K}`, i18n('Le « ? » de {n}', {n: c.qui}), gros ? t(w / 2, h * .5, '?', w * .5, 0) : t(w / 2, h * (tient && w >= 30 ? .58 : .76), '?', Math.max(9, w * .4), 0));
                if (tient && w >= 30) out += pc(`nom:${K}`, i18n('Le nom de {n}', {n: c.qui}), lignes.map((l, i) => t(w / 2, h - w * .1 - (lignes.length - 1 - i) * fN * 1.12, l, fN, w * .92, {weight: 700})).join('')); else if (gros && role) out += pc(`nom:${K}`, i18n('Le nom de {n}', {n: c.qui}), t(w / 2, h - w * .12, role, w * .16, w * .9, {weight: 700})); }
            const info = `${c.g} · ${c.qui} : ${c.ok ? i18n('avec une preuve') : i18n('sans preuve')} · ${i18n('cartes qui en dépendent : {n}', {n: String(dep(c.n))})}`;
            return pc(`carte:${K}`, c.qui, tip(info) + g + out + (pick ? trait(plie(M, coins(0, 0, w, h, w * .07)), '#ff3b30', Math.max(2, w * .03)) : ''));
        }
        const planche = (n, p, V, D) => { const e = 3.5 * sc * (small ? 1.4 : 1), L = [p, [p[0] + V[0], p[1] + V[1]], [p[0] + V[0] + D[0], p[1] + V[1] + D[1]], [p[0] + D[0], p[1] + D[1]]].map(q => [X(q[0]), Y(q[1])]); return poly(L, G.d([0, '#f7f1e3'], [1, '#d9cdb6']), {stroke: '#28201a', 'stroke-opacity': .4, 'stroke-width': .8}) + poly([L[0], L[1], [L[1][0], L[1][1] + e], [L[0][0], L[0][1] + e]], '#b9a98c'); };
        const nomP = n => i18n('Le plateau posé sur {n}', {n: C.get(n).qui}), porte = n => C.has(2 * n) || C.has(2 * n + 1);
        if (on(o, 'shadow')) svg += G.rogne(W, HT, pc('ombre', i18n('Les ombres'), elli(X(630), Y(640 + drop), 370 * sc, 58 * sc, G.rad(.5, .5, .5, [[0, '#140800', .62], [.55, '#140800', .34], [1, '#140800', 0]]))));
        /* debout, étage par étage */
        const parEtage = Array.from({length: F}, (_, f) => list.filter(c => etage(c.n) === f)), rank = new Map(list.map((c, i) => [c.n, i])), moving = tt > 0;
        parEtage.forEach((l, f) => {
            l.forEach(c => { if (moving && fall.has(c.n)) return; const q = pose(c.n); let V = q.V;
                if (monte !== null) { const s = rank.get(c.n) / N * .8, z = ease((monte - s) / .16); if (z <= 0) return; const L = Math.hypot(...V), a1 = Math.atan2(V[1], V[0]), a0 = c.n % 2 ? 0 : -PI, a = a0 + (a1 - a0) * z; V = [Math.cos(a) * L, Math.sin(a) * L]; }
                else if (moving && fall.has(c.n ^ 1) && tt < .5) { const z = Math.sin(tt * 90) * .03 * (1 - tt * 2); V = [V[0] * (1 + z * 2), V[1] * (1 - z)]; }
                svg += carte(c, q.p, V, q.D, {sh: c.n % 2 ? 0 : .13, pick: fall.has(c.n) && (show || c === c0)}); });
            l.forEach(c => { if (!porte(c.n) || (moving && fall.has(c.n))) return; const q = pose(c.n), e = 6 * q.q, m = c.n % 2; let [x, y, w] = q.pl; if (monte !== null) { const z = ease((monte - rank.get(c.n) / N * .8 - .1) / .1); if (z <= 0) return; y -= (1 - z) * 60 * q.q; } svg += pc(`socle:${keys.get(c.n)}`, nomP(c.n), planche(c.n, [x - (m ? 0 : e), y], [w + e, 0], q.D)); });
        });
        /* tombées */
        if (moving) {
            const T0 = etage(c0.n), J = [];
            fall.forEach(n => { const q = pose(n), r = rnd('chute' + c0.g + '-' + n), l = Math.hypot(...q.V), m = n % 2 ? 1 : -1, d = (q.f - T0) * .05 + r() * .08, z = clamp((tt - d) / .6, 0, 1), cx = q.p[0] + q.V[0] / 2, cy = q.p[1] + q.V[1] / 2, a0 = Math.atan2(q.V[1], q.V[0]);
                const lim = (x, w) => clamp(x, w / 2 + (small ? 300 : 24), 905 - w / 2 - q.D[0] * .4), x1 = lim(cx + m * (30 + r() * 230) + (r() - .5) * 160, l), y1 = 676 + drop + r() * 58, a1 = [-PI, 0, -PI, PI][Math.floor(r() * 4)], a = a0 + (a1 - a0) * (1 - (1 - z) ** 1.6), V = [Math.cos(a) * l, Math.sin(a) * l], x = cx + (x1 - cx) * (1 - (1 - z) ** 1.3), y = cy + (y1 - cy) * z * z - 26 * q.q * 4 * z * (1 - z), saut = z >= 1 ? 0 : 0;
                J.push({y1, z, s: () => carte(C.get(n), [x - V[0] / 2, y - V[1] / 2 - saut], V, q.D, {pick: n === c0.n}), o: [x, y1, V, q.D, l]});
                if (porte(n)) { const [px, py, w] = q.pl, dz = clamp((tt - d - .03) / .58, 0, 1), bx = lim(px + w / 2 + (r() - .5) * 300, w), by = 672 + drop + r() * 56, b = Math.sin(PI * dz) * .7 * m, U = [Math.cos(b) * w, Math.sin(b) * w], ux = px + w / 2 + (bx - px - w / 2) * dz, uy = py + (by - py) * dz * dz; J.push({y1: by - 3, z: dz, s: () => pc(`socle:${keys.get(n)}`, nomP(n), planche(n, [ux - U[0] / 2, uy - U[1] / 2], U, q.D)), o: [ux, by, [w, 0], q.D, w]}); } });
            J.sort((a, b) => a.y1 - b.y1);
            if (on(o, 'shadow')) svg += pc('ombre:chute', i18n('L’ombre des cartes tombées'), J.filter(j => j.z > .5).map(j => { const [x, y, , D, l] = j.o, dx = (6 + (1 - j.z) * 60), L = [[x - l / 2 + dx, y + 5], [x + l / 2 + dx, y + 5], [x + l / 2 + D[0] + dx, y + D[1] + 5], [x - l / 2 + D[0] + dx, y + D[1] + 5]].map(q => [X(q[0]), Y(q[1])]); return poly(L, '#140800', {'fill-opacity': .1 + .2 * (j.z - .5) * 2}); }).join(''));
            const q = pose(c0.n), {w, h, M} = carre(q.p, q.V, q.D); svg += pc('contour', i18n('Le contour du lien retiré'), trait(plie(M, coins(0, 0, w, h, w * .07)), '#ff5a50', Math.max(1.6, w * .018), {'stroke-dasharray': `${r1(Math.max(4, w * .06))} ${r1(Math.max(3, w * .05))}`}));
            svg += J.map(j => j.s()).join('');
        }
        /* les étages */
        if (labels) { const W1 = [v === 1 ? i18n('Tes parents') : i18n('Ses parents'), i18n('4 grands-parents'), i18n('8 arrière-grands-parents')], halo = light ? '#ffffff' : '#0c1a24', fill = light ? '#1d2329' : '#ffffff';
            parEtage.forEach((l, f) => { if (!l.length || (small && f > 3 && l.length < 2)) return; const q = pose(2 ** (f + 1)), y = Y(q.p[1] - q.h * .5), s = small ? (f ? String(2 ** (f + 1)) : W1[0]) : W1[f] || i18n('Génération {g} : {n} cartes', {g: String(f + 2 + (v > 1 ? Math.floor(Math.log2(v)) : 0)), n: String(2 ** (f + 1))}), max = small ? 54 : (f === 0 ? 210 : 268) * sc;
                if (Y(q.p[1]) - Y(q.p[1] - q.h) < 9) return; const lines1 = small && !f ? wrap(s, 54, 10.5, 2) : [s], z = small ? (f ? 12.5 : 10.5) : clamp(25 * sc, 11, 21); svg += pc(`etage:${f + 1}`, W1[f] || i18n('Génération {n}', {n: String(f + 2)}), lines1.map((t, i) => txt(small ? 5 : 26 * sc, y + (i - (lines1.length - 1) / 2) * z * 1.15, t, z, max, {anchor: 'start', weight: 700, fill, halo, hw: 3})).join('')); }); }
        const a = fall.size, dit = c0 ? (a > 1 ? i18n('Si le lien vers {who} était faux, {n} cartes sur {t} tomberaient : cette personne et tous ses ancêtres.', {who: c0.qui, n: String(a), t: String(N)}) : i18n('Si le lien vers {who} était faux, {n} carte sur {t} tomberait : cette personne seulement.', {who: c0.qui, n: '1', t: String(N)})) : i18n('Cartes avec une preuve : {n} sur {t}. Les autres sont transparentes.', {n: String(N - sansPreuve), t: String(N)});
        return {h: HT, svg: G.defs() + svg, legend: [], desc: dit, foot: note(dit, c0 && sansPreuve && i18n('Cartes avec une preuve : {n} sur {t}. Les autres sont transparentes.', {n: String(N - sansPreuve), t: String(N)}),
            faible ? i18n('À vérifier en premier : {who}, sans preuve ; cartes qui en dépendent : {n}.', {who: `${faible.c.g} · ${faible.c.qui}`, n: String(faible.d)}) : i18n('Toutes les cartes ont une preuve.'), o.need === 'dna' && i18n('L’ADN se remplit à la main, dans le tableau : l’app ne le devine pas.'))};
    }
    /* ═════════ ⚖ La balance (habillage de « Comparer deux familles ») ═════════ */
    const BL_W = [500, 200, 200, 100, 50, 20, 20, 10, 5, 2, 2, 1], BL_T = [[80, 70], [68, 60], [56, 50], [47, 42], [40, 35], [34, 29], [29, 25], [26, 23], [23, 21]];
    /** un nombre en poids 1-2-5 : p = la valeur du plus petit poids ; [{w (valeur), n (rang dans la série)}] */
    const enPoids = (v, p) => { let n = Math.round(Math.abs(v) / p); const out = []; BL_W.forEach(w => { if (n >= w) { out.push(+(w * p).toPrecision(6)); n -= w; } }); return out; };
    /** ce qu'on pèse : la ligne choisie, sinon la première qu'on peut comparer */
    function peseDe(spec) {
        const o = spec.o || {}, minN = clamp(Math.round(num(o.minN)) || 5, 1, 100), has = v => ok(num(v)) && String(v ?? '').trim() !== '';
        const L = rowsOf(spec, 'rows', 40).filter(r => r.kind !== 'text' && str(r.label, 80) && (has(r.a) || has(r.b))).map(r => { const cote = (v, n) => { const c = has(n) ? Math.round(num(n)) : null; return {v: has(v) ? num(v) : null, n: c, peu: !has(v) || (c !== null && c < minN)}; }; return {label: str(r.label, 80), unit: r.kind === 'pct' ? '%' : str(r.unit, 12), a: cote(r.a, r.na), b: cote(r.b, r.nb)}; });
        const want = String(o.blRow || '').trim(); return {L, minN, r: L.find(r => want && r.label === want) || L.find(r => !r.a.peu && !r.b.peu) || L[0] || null};
    }
    function balance(spec, W, fs) {
        const o = spec.o || {}, {r: R0, minN} = peseDe(spec); if (!R0) return vide(W, fs, i18n('remplir la balance'), i18n('{n} ligne avec un nombre ; il en faut au moins 1.', {n: '0'}));
        const G = peintre(spec), k = avOf(o), small = W < 520, c = hex(o.blMetal, '#cfa244'), wall = hex(o.blWall, '#b9c7bd'), wood = hex(o.blWood, '#6d4424'), plate = hex(o.blPlate, '#fffaf0'), F1 = o.blFont === 'sans' ? '' : SERIF, kitchen = o.blForm === 'kitchen', kindW = one(o, 'blWeights', ['round', 'people']), scene = one(o, 'blScene', ['shop', 'desk', 'plain']);
        const names = [str(o.nameA, 60) || i18n('Famille A'), str(o.nameB, 60) || i18n('Famille B')], cols = [hex(o.colorA, '#4e79a7'), hex(o.colorB, '#f28e2b')].map(x => dk(x, .38)), S2 = [R0.a, R0.b], peu = S2.some(s => s.peu), val = S2.map(s => (s.peu ? 0 : s.v)), neg = val.some(v => v < 0), V = val.map(v => Math.max(0, v));
        const max = Math.max(...V), p = max > 0 ? 10 ** (Math.ceil(Math.log10(max) - 1e-9) - 3) : 1, L = V.map(v => enPoids(v, p)), top = Math.max(0, ...L.flat()), somme = L.map(l => +l.reduce((a, b) => a + b, 0).toPrecision(6)), rang = w => clamp(Math.round(Math.log10(top / w) * 3), 0, BL_T.length - 1), un = R0.unit ? (R0.unit === '%' ? ' %' : ' ' + R0.unit) : '', nf = v => fmt(+v.toPrecision(6), 2);
        const vise = (a, b) => (peu || neg || !(a + b > 0) ? 0 : .3 * Math.tanh(2.1 * (b - a) / (a + b)));
        /* la place */
        const sc = small ? (W - 6) / 856 : W / 1000, X0 = small ? W / 2 - 500 * sc : 0, X = x => X0 + x * sc, pw = small ? 108 : 236 * sc, fN = clamp(25 * sc, 10.5, 24), fV = clamp(34 * sc, 15, 32), ph = (on(o, 'blNums') ? fN * 1.25 + fV * 1.15 : fN * 1.5) + 8 * Math.max(sc, .6), yS = small ? 6 : 0, dz = small ? 26 : 0, Y = y => yS + y * sc, yT = Y(640) + dz;
        const say = on(o, 'blSay'), fS = clamp(17 * sc, 10, 16), ecart = Math.abs(V[0] - V[1]), gros = V[0] > V[1] ? 0 : 1, mini = Math.min(...V), dit = neg ? i18n('{what} : un nombre négatif ne se pèse pas.', {what: R0.label}) : peu ? i18n('{what} : trop peu de personnes comptées du côté de {who} pour comparer (il en faut {n}).', {what: R0.label, who: names[R0.a.peu ? 0 : 1], n: String(minN)})
            : !ecart ? i18n('{what} : égalité, {n} de chaque côté.', {what: R0.label, n: nf(V[0]) + un}) : mini > 0 ? i18n('{what} : {d} de plus pour {who}, soit {x} fois l’autre.', {what: R0.label, d: R0.unit === '%' ? i18n('{n} points', {n: nf(ecart)}) : nf(ecart) + un, who: names[gros], x: fmt(V[gros] / mini, V[gros] / mini < 1.1 ? 2 : 1)}) : i18n('{what} : {d} de plus pour {who}.', {what: R0.label, d: nf(ecart) + un, who: names[gros]});
        const sayL = say ? wrap(dit, W - (small ? 16 : 60 * sc), fS, 3) : [], HT = Math.max(Y(740) + dz, yT + 26 * sc + sayL.length * fS * 1.3 + 14);
        /* le mouvement : les poids, un de chaque côté à tour de rôle ; le fléau suit, puis se calme */
        const ordre = L.flatMap((l, i) => l.map((w, j) => ({i, j, w, t: (j * 2 + i) * .42}))).sort((a, b) => a.t - b.t), fin = (ordre.length ? ordre[ordre.length - 1].t + .24 : 0) + 2.4, tt = k === null ? Infinity : k * fin; let th = vise(...V); const vus = [0, 0];
        if (k !== null) { const am = .5 + (1 - nb(o, 'blSwing', 50, 0, 100) / 100) * 4.2, om = Math.sqrt(Math.max(1, 13 - (am * .5) ** 2)), sum = [0, 0]; let prev = 0, x = 0; ordre.forEach(q => { const s = tt - q.t - .22; if (s >= 0) vus[q.i] += q.w; sum[q.i] += q.w; const next = vise(...sum); if (s > 0) x += (next - prev) * (1 - Math.exp(-am * .5 * s) * (Math.cos(om * s) + am * .5 / om * Math.sin(om * s))); prev = next; }); const z = ease((tt - fin + .9) / .9); th = x + (th - x) * z; }
        /* le fond */
        const lamb = scene === '' || scene === 'shop'; let bg = rect(0, 0, W, HT, G.lin(0, 0, 1, .7, [[0, li(wall, .42)], [.5, wall], [1, dk(wall, scene === 'plain' ? .12 : .3)]]));
        if (scene !== 'plain') bg += grain(0, 0, W, yT, 60, 14 * Math.max(sc, .5), 3, '#ffffff', .1) + grain(0, 0, W, yT, 50, 12 * Math.max(sc, .5), 4, '#000000', .025);
        if (lamb) { const y = Y(420) + dz; let d1 = '', d2 = ''; for (let x = 60; x < 1000; x += small ? 170 : 110) { const xx = x * W / 1000; d1 += `M${p2(xx, y + 4)}V${r1(yT)}`; d2 += `M${p2(xx + 2, y + 4)}V${r1(yT)}`; } bg += rect(0, y, W, yT - y, '#ffffff', {'fill-opacity': .07}) + rect(0, y, W, 3.4 * sc + .6, dk(wall, .24)) + rect(0, y + 3.4 * sc + .6, W, 1.6, '#ffffff', {'fill-opacity': .4}) + trait(d1, '#000000', 2.2 * Math.max(sc, .5), {'stroke-opacity': .1, 'stroke-linecap': 'butt'}) + trait(d2, '#ffffff', 1.4, {'stroke-opacity': .2, 'stroke-linecap': 'butt'}); }
        let svg = pc('fond', i18n('Le mur'), bg);
        if (scene === 'shop') { const r = rnd('epicerie'); let s = ''; [[46, 262], [738, 954]].forEach(([a, b], z) => { const y = 118 + z * 14; s += rect(X(a), Y(y), (b - a) * sc, 9 * sc, dk('#8a5a33', .05)) + rect(X(a), Y(y + 9), (b - a) * sc, 5 * sc, '#000000', {'fill-opacity': .18}); for (let x = a + 12; x < b - 34;) { const w = 24 + r() * 16, h = 34 + r() * 34, q = ['#7c9a8f', '#c8a76a', '#a8654a', '#8b8fa8', '#d5c9ad'][Math.floor(r() * 5)], col = mix(q, wall, .32); s += rect(X(x), Y(y - h), w * sc, h * sc, G.h([0, dk(col, .2)], [.35, li(col, .25)], [1, dk(col, .25)]), {rx: 3 * sc}) + rect(X(x + 3), Y(y - h - 7), (w - 6) * sc, 8 * sc, dk(col, .35), {rx: 2 * sc}) + rect(X(x + 3), Y(y - h * .62), (w - 6) * sc, h * .3 * sc, '#f7f0dc', {'fill-opacity': .75}); x += w + 7; } }); svg += pc('decor', i18n('Le décor'), s); }
        if (scene === 'desk') { const cadre = (x, y, w, h, q) => rect(X(x), Y(y), w * sc, h * sc, G.d([0, li('#6b4a2b', .3)], [1, '#4a321c'])) + rect(X(x + 9), Y(y + 9), (w - 18) * sc, (h - 18) * sc, '#f2ead6') + rect(X(x + 22), Y(y + 22), (w - 44) * sc, (h - 44) * sc, q); let s = cadre(36, 34, 124, 150, G.v([0, '#a9c4cf'], [.6, '#d8d2b4'], [1, '#8a9a68'])) + cadre(846, 46, 118, 100, G.v([0, '#dcc9a4'], [1, '#a9855a'])); const r = rnd('livres'); let x = 60; for (let i = 0; i < 7 && x < 190; i++) { const w = 13 + r() * 9, h = 48 + r() * 24, q = ['#7a2f2a', '#2f4d5c', '#6d6233', '#3f3a52', '#8a5a2a'][i % 5]; s += rect(X(x), yT - h * sc, w * sc, h * sc, G.h([0, dk(q, .3)], [.3, li(q, .25)], [1, dk(q, .35)]), {rx: 1.5}) + rect(X(x + 2), yT - h * .8 * sc, (w - 4) * sc, 3 * sc, '#d9b765'); x += w + 1; } svg += pc('decor', i18n('Le décor'), s); }
        svg += pc('table', i18n('La table'), bois(0, yT, W, HT - yT, '#7d5130', 13, small ? 5 : 8) + rect(0, yT, W, HT - yT, G.v([0, '#000000', .42], [.2, '#000000', .02], [1, '#000000', .3])) + rect(0, yT, W, 1.8, '#ffe1b4', {'fill-opacity': .4}));
        /* la balance */
        const mh = G.h([0, dk(c, .55)], [.2, c], [.36, li(c, .78)], [.55, c], [1, dk(c, .6)]), boule = G.rad(.36, .34, .7, [[0, li(c, .9)], [.45, c], [1, dk(c, .6)]]), PX = 500, PY = kitchen ? 470 : 182, A = kitchen ? 236 : 290, sw = 0, dy0 = small ? dz / sc * .0 : 0;
        const E = [-1, 1].map(s => [PX + s * A * Math.cos(th), PY + s * A * Math.sin(th)]), pan = kitchen ? E.map(e => [e[0], e[1] - 92]) : E.map(e => [e[0] + Math.sin(sw) * 240, e[1] + 236 + dy0]), tour = (x, y) => p2(X(PX + x * Math.cos(th) - y * Math.sin(th)), Y(PY + x * Math.sin(th) + y * Math.cos(th))), Q = (x, y) => p2(X(x), Y(y)), low = yT - Y(640);
        const fleau = kitchen ? `M${tour(-A, -9)}L${tour(A, -9)}L${tour(A, 9)}L${tour(-A, 9)}Z` : `M${tour(-A, -7)}C${tour(-A * .62, -34)} ${tour(-A * .3, -6)} ${tour(-26, -26)}Q${tour(0, -38)} ${tour(26, -26)}C${tour(A * .3, -6)} ${tour(A * .62, -34)} ${tour(A, -7)}L${tour(A, 6)}C${tour(A * .6, -10)} ${tour(A * .3, 20)} ${tour(22, 16)}Q${tour(0, 26)} ${tour(-22, 16)}C${tour(-A * .3, 20)} ${tour(-A * .6, -10)} ${tour(-A, 6)}Z`;
        const plat = q => `M${Q(q[0] + 130, q[1])}C${Q(q[0] + 112, q[1] + 50)} ${Q(q[0] - 112, q[1] + 50)} ${Q(q[0] - 130, q[1])}Z`, chaine = (e, q) => [-122, 122, 18].map((d, i) => `M${Q(e[0], e[1] + 8)}L${Q(q[0] + d, q[1] + (i === 2 ? -14 : 0))}`).join('');
        const Qb = (x, y) => p2(X(x), Y(y) + low), base = kitchen ? '' : `M${Q(492, PY)}L${Q(508, PY)}L${Qb(510, 540)}Q${Qb(512, 592)} ${Qb(554, 603)}L${Qb(446, 603)}Q${Qb(488, 592)} ${Qb(490, 540)}Z`;
        const corps = `M${Q(390, 506)}Q${Q(404, 350)} ${Q(500, 344)}Q${Q(596, 350)} ${Q(610, 506)}L${Q(690, 512)}Q${Q(772, 520)} ${Q(788, 604)}V${r1(Y(604) + low + 2)}H${r1(X(212))}V${r1(Y(604))}Q${Q(228, 520)} ${Q(310, 512)}Z`;
        if (on(o, 'blShadow') && scene !== 'plain') { const dx = r1(52 * sc), dy = r1(34 * sc), d = kitchen ? corps + pan.map(q => plat(q) + `M${Q(q[0] - 9, q[1] + 20)}L${Q(q[0] + 9, q[1] + 20)}L${Q(q[0] + 9, 526)}L${Q(q[0] - 9, 526)}Z`).join('') : base + fleau + pan.map(plat).join(''), t = kitchen ? '' : pan.map((q, i) => chaine(E[i], q)).join(''), sh = [[0, .13], [7, .07], [15, .045]].map(([w, a]) => `<path d="${d}" fill="#1e190f" fill-opacity="${a}" stroke="#1e190f" stroke-opacity="${a}" stroke-width="${r1(w * sc)}" stroke-linejoin="round"/>`).join('') + trait(t, '#1e190f', 4 * sc, {'stroke-opacity': .12}); svg += G.rogne(W, yT, pc('ombre', i18n('L’ombre'), `<g transform="translate(${dx} ${dy})">${sh}</g>`)); }
        const planches = (x, y, w, h) => { const n = small ? 3 : 5; return rect(X(x) + 4 * sc, y + 7 * sc, w * sc, h, '#000000', {rx: 8 * sc, 'fill-opacity': .32}) + rect(X(x), y, w * sc, h, G.v([0, li(wood, .16)], [.2, wood], [1, dk(wood, .42)]), {rx: 7 * sc}) + trait(Array.from({length: n}, (_, i) => `M${p2(X(x + 8), y + h * (i + .6) / n)}q${r1(w * .25 * sc)} ${r1((i % 2 ? 1 : -1) * 3 * sc)} ${r1(w * .5 * sc)} 0t${r1((w * .5 - 16) * sc)} 0`).join(''), dk(wood, .5), 1.1, {'stroke-opacity': .3}); };
        if (!kitchen) {
            const y = Y(602) + low; svg += pc('socle', i18n('Le socle en bois'), planches(350, y, 300, 60 * sc) + rect(X(404), y + 12 * sc, 192 * sc, 38 * sc, 'none', {rx: 4 * sc, stroke: '#140800', 'stroke-opacity': .7, 'stroke-width': 2.2 * sc}) + circ(X(500), y + 31 * sc, 8 * sc, boule));
            svg += pc('colonne', i18n('La colonne'), path(base, mh) + [[560, 17], [470, 14], [395, 14]].map(([a, b], i) => elli(X(500), Y(a) + low * (1 - i * .3), (b + 3) * sc, 8 * sc, mh)).join(''));
        } else {
            svg += pc('socle', i18n('Le socle en bois'), planches(170, Y(604) + low, 660, 44 * sc));
            svg += pc('colonne', i18n('Le corps de la balance'), path(corps, G.lin(0, 0, 1, 1, [[0, li(c, .62)], [.3, c], [1, dk(c, .55)]]), {stroke: dk(c, .6), 'stroke-width': 1.4}) + trait(`M${Q(236, 592)}Q${Q(250, 536)} ${Q(316, 530)}L${Q(402, 524)}`, li(c, .8), 3 * sc, {'stroke-opacity': .7}));
        }
        const DX = 500, DY = kitchen ? 520 : PY, r1d = kitchen ? 96 : 150, r2d = kitchen ? 138 : 190, a1 = kitchen ? PI * 1.28 : PI * .35, a2 = kitchen ? PI * 1.72 : PI * .65, arc = (r, a) => Q(DX + Math.cos(a) * r, DY + Math.sin(a) * r); let cad = path(`M${arc(r2d, a1)}A${r1(r2d * sc)} ${r1(r2d * sc)} 0 0 1 ${arc(r2d, a2)}L${arc(r1d, a2)}A${r1(r1d * sc)} ${r1(r1d * sc)} 0 0 0 ${arc(r1d, a1)}Z`, '#fbf6e6', {stroke: dk(c, .45), 'stroke-width': Math.max(1, 3 * sc)}), t1 = '';
        for (let i = -6; i <= 6; i++) { const a = (a1 + a2) / 2 - i * .065 * (kitchen ? 1.06 : 1), q = r1d + (r2d - r1d) * (i % 3 ? .55 : .33); t1 += `M${arc(q, a)}L${arc(r1d + (r2d - r1d) * .85, a)}`; } cad += trait(t1, '#2a2116', Math.max(.8, 2 * sc)); svg += pc('cadran', i18n('Le cadran'), cad);
        const na = kitchen ? PI * 1.5 + th * 2 : PI / 2 + th, nl = kitchen ? 128 : 178, nx = Math.cos(na), ny = Math.sin(na), ai = (r, w) => Q(DX + nx * r - ny * w, DY + ny * r + nx * w); svg += pc('aiguille', i18n('L’aiguille'), path(`M${ai(0, -5)}L${ai(0, 5)}L${ai(nl, 1.4)}L${ai(nl, -1.4)}Z`, '#b3261e') + (kitchen ? circ(X(DX), Y(DY), 11 * sc, boule) : ''));
        if (!kitchen) svg += pc('fleau', i18n('Le fléau'), path(fleau, G.v([0, li(c, .75)], [.35, c], [1, dk(c, .58)]), {stroke: dk(c, .62), 'stroke-width': Math.max(.8, 1.6 * sc)}) + E.map(e => circ(X(e[0]), Y(e[1]), 12 * sc, boule)).join('') + path(`M${Q(PX - 8, PY - 30)}Q${Q(PX, PY - 86)} ${Q(PX + 8, PY - 30)}Z`, mh) + circ(X(PX), Y(PY - 74), 11 * sc, boule) + circ(X(PX), Y(PY - 6), 17 * sc, boule));
        /* les plateaux, les poids, les plaques */
        const wG = G.h([0, dk(c, .5)], [.22, li(c, .15)], [.36, li(c, .82)], [.55, c], [1, dk(c, .55)]), rim = G.h([0, dk(c, .3)], [.35, li(c, .85)], [1, dk(c, .35)]), rimI = G.h([0, dk(c, .35)], [.55, li(c, .35)], [1, dk(c, .3)]), perso = ['#3f6f8f', '#a8553a', '#5f7f4a', '#7d5a86', '#b58a2e'];
        pan.forEach((q, i) => {
            const S = 'ab'[i], who = names[i], P = i18n('Le plateau de {n}', {n: who});
            if (!kitchen) svg += pc(`chaine:${S}`, i18n('Les chaînes de {n}', {n: who}), trait(chaine(E[i], q), dk(c, .38), Math.max(1, 3 * sc), {'stroke-dasharray': `${r1(7 * sc)} ${r1(3 * sc + .6)}`, 'stroke-linecap': 'butt'}));
            svg += pc(`plateau:${S}`, P, (kitchen ? elli(X(q[0]), Y(530), 21 * sc, 7 * sc, dk(c, .72)) + rect(X(q[0] - 9), Y(q[1] + 26), 18 * sc, Y(529) - Y(q[1] + 26), mh) + trait(`M${Q(q[0] - 20, 532)}Q${Q(q[0], 543)} ${Q(q[0] + 20, 532)}`, li(c, .5), 3.4 * sc) : '') + path(plat(q), mh) + elli(X(q[0]), Y(q[1]), 130 * sc, 18 * sc, rimI));
            const seen = new Map(), T1 = w => { const [a, b] = BL_T[rang(w)]; return kindW === 'round' ? [a * 1.02, b * .56] : [a, b]; }, r1w = [], r2w = [], r3w = []; const wide = l => l.reduce((a, x) => a + T1(x.w)[0], 0);
            L[i].forEach((w, j) => { const it = {w, j}; (wide(r1w) + T1(w)[0] <= 226 && !r2w.length ? r1w : wide(r2w) + T1(w)[0] <= 190 && !r3w.length ? r2w : r3w).push(it); });
            let up = 0; [r1w, r2w, r3w].forEach(l => { let x = q[0] - wide(l) / 2; l.forEach(it => { const [a, h] = T1(it.w), t0 = (it.j * 2 + i) * .42, z = k === null ? 1 : clamp((tt - t0) / .24, 0, 1), xx = x + a / 2; x += a; if (z <= 0) return;
                const yb = q[1] + 6 - up - (1 - z) ** 2 * 150, n = (seen.get(it.w) || 0) + 1; seen.set(it.w, n); const L1 = nf(it.w), f = clamp(a * .42 * sc, 9, 30 * sc), room = (a - 9) * sc, lab = on(o, 'blMarks') && textW(L1, f) <= room * 1.06; let s = tip(`${who} : ${L1}${un}`);
                if (kindW === 'people') { const q1 = perso[(it.j + i * 2) % 5], H1 = h + 20, rr = Math.min(a * .2, H1 * .17); s += path(`M${Q(xx - a * .4, yb)}Q${Q(xx - a * .42, yb - H1 * .62)} ${Q(xx, yb - H1 * .66)}Q${Q(xx + a * .42, yb - H1 * .62)} ${Q(xx + a * .4, yb)}Q${Q(xx, yb + 8)} ${Q(xx - a * .4, yb)}Z`, G.h([0, dk(q1, .35)], [.35, li(q1, .2)], [1, dk(q1, .3)])) + circ(X(xx), Y(yb - H1 * .66 - rr * .75), rr * sc, G.rad(.38, .34, .7, [[0, '#fbe3c8'], [1, '#c99a72']])) + path(`M${Q(xx - rr * 1.02, yb - H1 * .66 - rr * .9)}A${r1(rr * 1.02 * sc)} ${r1(rr * 1.02 * sc)} 0 0 1 ${Q(xx + rr * 1.02, yb - H1 * .66 - rr * .9)}Z`, dk(q1, .6)); if (lab) s += txt(X(xx), Y(yb - H1 * .28), L1, f * .9, room, {weight: 800, fill: '#ffffff', font: F1, halo: dk(q1, .4)}); }
                else { s += path(`M${Q(xx - a / 2 + 2, yb - h)}L${Q(xx - a / 2 + 2, yb - 3)}Q${Q(xx, yb + 7)} ${Q(xx + a / 2 - 2, yb - 3)}L${Q(xx + a / 2 - 2, yb - h)}Z`, wG) + elli(X(xx), Y(yb - h), (a / 2 - 2) * sc, 5.5 * sc, li(c, .45)); if (kindW !== 'round') s += rect(X(xx - 4), Y(yb - h - 10), 8 * sc, 11 * sc, wG, {rx: 2 * sc}) + circ(X(xx), Y(yb - h - 13), (a * .13 + 3) * sc, boule); if (lab) s += txt(X(xx), Y(yb - h / 2 + 4), L1, f, room, {weight: 800, fill: '#3a2503', font: F1, halo: '#fff0c3'}); }
                svg += pc(`poids:${S}-${fold(L1)}${n > 1 ? '-' + n : ''}`, `${who} : ${L1}`, s); }); up += l.length ? Math.max(...l.map(it => T1(it.w)[1])) + (kindW === 'round' ? 4 : kindW === 'people' ? 32 : 14) : 0; });
            svg += pc(`bord:${S}`, i18n('Le bord du plateau de {n}', {n: who}), `<path d="M${Q(q[0] + 128, q[1] + 3)}A${r1(130 * sc)} ${r1(18 * sc)} 0 0 1 ${Q(q[0] - 128, q[1] + 3)}" fill="none" stroke="${rim}" stroke-width="${r1(Math.max(1.4, 5 * sc))}"/>`);
            const cx = clamp(kitchen ? X(PX + (i ? 1 : -1) * 205) : X(q[0]), pw / 2 + 3, W - pw / 2 - 3), y0 = kitchen ? Y(604) + low - ph * .62 : Y(q[1] + 52), v = k === null ? somme[i] : +vus[i].toPrecision(6); let s = kitchen ? '' : trait(`M${Q(q[0] - 70, q[1] + 30)}V${r1(y0 + 3)}M${Q(q[0] + 70, q[1] + 30)}V${r1(y0 + 3)}`, '#5a4a30', Math.max(1, 2 * sc));
            s += rect(cx - pw / 2 + 2, y0 + 4, pw, ph, '#000000', {rx: 6, 'fill-opacity': .26}) + rect(cx - pw / 2, y0, pw, ph, plate, {rx: 6, stroke: cols[i], 'stroke-width': Math.max(1.4, 3 * sc)}); const aff = S2[i].peu ? (S2[i].n === null ? '—' : i18n('trop peu (n = {n})', {n: String(S2[i].n)})) : neg ? nf(val[i]) + un : (k === null ? nf(V[i]) : nf(v)) + un;
            s += txt(cx, y0 + (on(o, 'blNums') ? fN * .85 + 2 : ph / 2), who, fN, pw - 12, {weight: 800, fill: lum(plate) > .5 ? cols[i] : li(cols[i], .7)}) + (on(o, 'blNums') ? txt(cx, y0 + ph - fV * .72, aff, S2[i].peu ? fN * .9 : fV, pw - 10, {weight: S2[i].peu ? 500 : 800, fill: lum(plate) > .5 ? '#1b1b1b' : '#ffffff', italic: S2[i].peu}) : '');
            svg += pc(`plaque:${S}`, i18n('La plaque de {n}', {n: who}), s);
        });
        if (sayL.length) svg += pc('phrase', i18n('La phrase'), sayL.map((l, i) => txt(W / 2, HT - 10 - (sayL.length - 1 - i + .5) * fS * 1.25, l, fS, W - 12, {weight: 600, fill: '#fff3dc', halo: '#2a1606', hw: 3})).join(''));
        const addition = L.map((l, i) => (S2[i].peu || !l.length ? '' : `${names[i]} : ${l.map(nf).join(' + ')} = ${nf(somme[i])}`)).filter(Boolean).join(' ; '), arr = V.some((v, i) => !S2[i].peu && Math.abs(v - somme[i]) > Math.abs(v) * 1e-6);
        return {h: HT, svg: G.defs() + svg, legend: [], desc: dit, foot: note(!say && dit, addition && i18n('Les poids s’ajoutent. {x}.', {x: addition}), arr && i18n('Les poids sont arrondis au plus proche ; le nombre exact est sur la plaque.'), S2.some(s => s.n !== null && !s.peu) && i18n('Personnes comptées : {a} et {b}.', {a: S2[0].n === null ? '?' : String(S2[0].n), b: S2[1].n === null ? '?' : String(S2[1].n)}))};
    }
    /* ═════════ 🫙 Les bocaux de billes (habillage de « Forme et chute ») ═════════ */
    const BX_MAX = 16, BX_UN = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000];
    /** les personnes et leur bocal ; by : '' = la case du tableau (la règle de « Forme et chute »), 'century', 'decade' */
    function bocauxDe(spec, by) {
        const o = spec.o || {}, U = rowsOf(spec, 'rows', 3000).map((r, i) => ({i, name: str(r.label, 100), y: num(r.year), cat: str(r.cat, 60).trim(), hit: /^(1|oui|yes|x|vrai|true)$/i.test(str(r.hit, 8)), tint: str(r.tint, 40), ref: String(r.ref || '')})).filter(u => u.name || u.cat || ok(u.y));
        const pas = by === 'century' ? 100 : by === 'decade' ? 10 : 0, named = String(o.cats || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, BX_MAX); let labels, of;
        if (pas) { const s = [...new Set(U.filter(u => ok(u.y)).map(u => Math.floor(u.y / pas) * pas))].sort((a, b) => a - b).slice(0, BX_MAX); labels = s.map(a => `${a}–${a + pas - 1}`); of = u => (ok(u.y) ? s.indexOf(Math.floor(u.y / pas) * pas) : -1); }
        else if (named.length) { labels = named; of = u => { const i = /^\d{1,2}$/.test(u.cat) ? Number(u.cat) : named.indexOf(u.cat); return i >= 0 && i < named.length ? i : -1; }; }
        else { const v = [...new Set(U.map(u => u.cat).filter(Boolean))]; if (v.every(x => ok(Number(x)))) v.sort((a, b) => Number(a) - Number(b)); labels = v.slice(0, BX_MAX); of = u => labels.indexOf(u.cat); }
        return {U, labels, of};
    }
    /** des billes de rayon r posées une à une au plus bas : [x, hauteur] depuis le milieu du fond ; null : ça déborde */
    function tasse(n, w, h, r, forme, seed) {
        const a = w / 2 - r, cr = forme === 'box' ? 0 : forme === 'tube' ? a : Math.max(0, w * .23 - r), b = h / 2, rr = rnd('billes' + seed), P = [];
        const large = y => { if (forme === 'round') { const z = (y - b) / (b - r); return z <= -1 ? 0 : z >= 1 ? 0 : a * Math.sqrt(1 - z * z); } const t = y - r; return t >= cr ? a : a - cr + Math.sqrt(Math.max(0, cr * cr - (cr - t) ** 2)); };
        const sol = x => { const q = Math.abs(x); if (forme === 'round') return q >= a ? Infinity : b - (b - r) * Math.sqrt(1 - (q / a) ** 2); return q <= a - cr ? r : q > a + 1e-6 ? Infinity : r + cr - Math.sqrt(Math.max(0, cr * cr - (q - a + cr) ** 2)); };
        const tombe = x => { let y = sol(x); if (y === Infinity) return y; for (const p of P) { const d = Math.abs(p[0] - x); if (d < 2 * r) { const z = p[1] + Math.sqrt(4 * r * r - d * d); if (z > y) y = z; } } return Math.abs(x) > large(y) + 1e-6 ? Infinity : y; };
        for (let i = 0; i < n; i++) { const C = []; for (let j = 0; j < 13; j++) C.push((j / 12 * 2 - 1) * a); for (const p of P.slice(-44)) C.push(p[0] - r * 1.02, p[0] + r * 1.02, p[0] - 1.75 * r, p[0] + 1.75 * r); let best = Infinity; const T1 = C.map(x => { const y = tombe(x); if (y < best) best = y; return [x, y]; }); if (best === Infinity) return null; const l = T1.filter(q => q[1] <= best + r * .22), q = l[Math.floor(rr() * l.length)]; if (q[1] > (forme === 'round' ? h * .93 : h) - r) return null; P.push(q); }
        return P;
    }
    /** ce qu'on met dans le bocal : bille, bouton, bonbon */
    function objet(G, x, y, r, c, kind, t, a) {
        const co = Math.cos(a), si = Math.sin(a), q = (u, v) => p2(x + (u * co - v * si) * r, y + (u * si + v * co) * r), glow = G.rad(.35, .32, .72, [[0, li(c, .55)], [.45, c], [.85, dk(c, .35)], [1, dk(c, .6)]]);
        if (kind === 'button') return circ(x, y + r * .06, r * .97, dk(c, .5)) + circ(x, y, r * .95, G.d([0, li(c, .3)], [1, dk(c, .18)])) + (r > 4 ? `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r2(r * .68)}" fill="none" stroke="${dk(c, .32)}" stroke-opacity=".6" stroke-width="${r2(r * .1)}"/>` + path([[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]].map(([u, v]) => { const [px, py] = q(u, v).split(' ').map(Number); return cercle(px, py, r * .11); }).join(''), dk(c, .7)) : '');
        if (kind === 'candy') return path(`M${q(-.5, 0)}L${q(-1, -.55)}Q${q(-.86, 0)} ${q(-1, .55)}ZM${q(.5, 0)}L${q(1, -.55)}Q${q(.86, 0)} ${q(1, .55)}Z`, li(c, .35)) + path(`M${q(-.66, 0)}C${q(-.66, -.72)} ${q(.66, -.72)} ${q(.66, 0)}C${q(.66, .72)} ${q(-.66, .72)} ${q(-.66, 0)}Z`, glow) + (r > 4 ? trait(`M${q(-.2, -.48)}Q${q(-.02, 0)} ${q(-.2, .48)}M${q(.22, -.48)}Q${q(.4, 0)} ${q(.22, .48)}`, '#ffffff', r * .14, {'stroke-opacity': .7}) : '');
        return circ(x, y, r, glow) + (r > 4.4 ? path(`M${q(-.92, 0)}C${q(-.3, -.72)} ${q(.3, .72)} ${q(.92, 0)}C${q(.4, .25)} ${q(-.4, -.25)} ${q(-.92, 0)}Z`, ['#ffffff', '#ffe28c', dk(c, .65)][t], {'fill-opacity': .6}) : '') + (r > 2.6 ? elli(x - r * .34, y - r * .42, r * .28, r * .19, '#ffffff', {'fill-opacity': .82}) : '');
    }
    function bocaux(spec, W, fs) {
        const o = spec.o || {}, k = avOf(o), move = one(o, 'bxMove', ['jump', 'year']), by = one(o, 'bxBy', ['century', 'decade']), M = bocauxDe(spec, by), n0 = M.U.length; let U = M.U; U.forEach(u => { u.j = M.of(u); }); const perdus = U.filter(u => u.j < 0).length; U = U.filter(u => u.j >= 0);
        if (!U.length) return vide(W, fs, i18n('remplir des bocaux'), n0 ? i18n('{n} personnes, mais aucune n’a sa case (ou son année).', {n: String(n0)}) : i18n('{n} personne ; il en faut au moins 1, avec sa case ou son année.', {n: '0'}));
        const G = peintre(spec), small = W < 520, u = small ? .42 : W / 1000, wall = hex(o.bxWall, '#e3dccb'), verre = hex(o.bxGlass, '#dcefee'), forme = one(o, 'bxShape', ['round', 'box', 'tube']), item = one(o, 'bxItem', ['button', 'candy']), scene = one(o, 'bxScene', ['kitchen', 'shop', 'plain']), lab = one(o, 'bxLabel', ['print', 'none']);
        /* les couleurs */
        const mode = one(o, 'bxColorBy', ['century', 'jar', 'tint']), c1 = hex(o.bxC1, '#d4532b'), c2 = hex(o.bxC2, '#1f7f8c'), deux2 = U.some(x => x.hit), sie = [...new Set(U.filter(x => ok(x.y)).map(x => Math.floor(x.y / 100) * 100))].sort((a, b) => a - b), tints = [...new Set(U.map(x => x.tint).filter(Boolean))], gris = '#9a9a94';
        const teinte = x => (mode === 'century' ? (ok(x.y) ? hex(pick(spec, sie.indexOf(Math.floor(x.y / 100) * 100)), c1) : gris) : mode === 'jar' ? hex(pick(spec, x.j), c1) : mode === 'tint' ? (x.tint ? hex(pick(spec, tints.indexOf(x.tint)), c1) : gris) : x.hit || !deux2 ? c1 : c2);
        const leg = mode === 'century' ? sie.map(s => [`${s}–${s + 99}`, hex(pick(spec, sie.indexOf(s)), c1)]) : mode === 'tint' ? tints.map(t => [t, hex(pick(spec, tints.indexOf(t)), c1)]) : mode === '' && deux2 ? [[str(o.bxHit, 60) || i18n('Allumées'), c1], [str(o.bxNo, 60) || i18n('Les autres'), c2]] : []; U.forEach(x => { x.c = teinte(x); });
        /* la place : au plus 6 bocaux par étagère (3 sur un petit écran) */
        const F = move === 'jump' && k !== null && k < 1 ? bocauxDe(spec, one(o, 'bxFrom', ['decade'], o.bxFrom === '' ? '' : 'century')) : null, nJ = M.labels.length, most = small ? 3 : 6;
        const plan = n => { const rows = Math.ceil(n / most), per = Math.ceil(n / rows), sp = Math.min(small ? 124 : 206 * u, (W - (small ? 6 : 34 * u)) / per); return {rows, per, sp}; };
        const {rows, per, sp} = plan(Math.max(nJ, F ? F.labels.length : 0)), BW = sp * (forme === 'tube' ? .5 : .74), BH = small ? (rows > 1 ? 122 : 158) : (rows > 2 ? 200 : rows > 1 ? 250 : 344) * u, tw = 7 * Math.max(u, .5);
        const uMan = num(o.bxUnit), count = new Array(nJ).fill(0); U.forEach(x => { count[x.j]++; }); let un = uMan >= 1 ? Math.round(clamp(uMan, 1, 1000)) : 0, r = 0, B = [];
        /* une bille = une personne ; s'il y en a trop, une bille = plusieurs (au plus proche, et au moins une) */
        const rayon = (m, mult) => Math.min((small ? 7.6 : 17 * u) * (forme === 'tube' ? .82 : 1), Math.sqrt(.72 * .92 * BW * BH * (forme === 'round' ? .74 : 1) / (PI * Math.max(1, m)))) * mult, plein = x => Math.max(...count.map(n => Math.ceil(n / x)));
        if (!un) un = BX_UN.find(x => rayon(plein(x), 1) >= (small ? 3.1 : 4) && count.reduce((a, n) => a + Math.ceil(n / x), 0) <= 340) || 1000;
        if (un === 1) B = U.map(x => ({...x, year: ok(x.y) ? x.y : ''})); else for (let j = 0; j < nJ; j++) { const C = new Map(); U.filter(x => x.j === j).forEach(x => { if (!C.has(x.c)) C.set(x.c, []); C.get(x.c).push(x); }); const L = []; C.forEach((l, c) => { l.sort((a, b) => (a.y || 0) - (b.y || 0)); for (let q = 0; q < Math.round(l.length / un); q++) L.push({c, j, y: l[Math.min(l.length - 1, Math.floor((q + .5) * un))].y, name: `${M.labels[j]} ${fold(leg.find(z => z[1] === c)?.[0] || '')}`, year: q + 1}); }); if (!L.length && count[j]) L.push({c: U.find(x => x.j === j).c, j, y: NaN, name: M.labels[j], year: 1}); B.push(...L); }
        const K0 = cles(B); B.forEach((b, i) => { b.k = K0[i]; }); B.sort((a, b) => (ok(a.y) ? a.y : 9e9) - (ok(b.y) ? b.y : 9e9) || (a.k < b.k ? -1 : 1));
        const jB = Array.from({length: nJ}, (_, j) => B.filter(b => b.j === j)), fB = F ? Array.from({length: F.labels.length}, () => []) : null; if (F) B.forEach(b => { const j = un === 1 ? F.of(b) : -1; (fB[j] || fB[0]).push(b); });
        const maxB = Math.max(1, ...jB.map(l => l.length), ...(fB || []).map(l => l.length)); let pos = null, posF = null;
        for (let m = 1; m > .2 && !pos; m *= .94) { r = rayon(maxB, m); const P = jB.map((l, j) => tasse(l.length, BW, BH, r, forme, 'a' + M.labels[j])), Pf = fB ? fB.map((l, j) => tasse(l.length, BW, BH, r, forme, 'b' + j)) : []; if (P.every(Boolean) && Pf.every(Boolean)) { pos = P; posF = Pf; } } if (!pos) pos = jB.map(() => []);
        /* les étagères */
        const front = lab === 'none' ? 30 * u + 6 : small ? 50 : 138 * u, planche1 = Math.max(8, 26 * u), lidH = forme === 'round' ? 42 * u : 38 * u, headY = (small ? 26 : 84 * u) + lidH * .4, rowH = headY + BH + 12 * u + planche1 + front, HT = rows * rowH, BY = j => Math.floor(j / per) * rowH + headY + BH;
        const JX = (j, n) => { const row = Math.floor(j / per), inRow = Math.min(per, n - row * per); return W / 2 + (j % per - (inRow - 1) / 2) * sp; };
        let bg = rect(0, 0, W, HT, G.lin(0, 0, 1, .8, [[0, li(wall, .5)], [.55, wall], [1, dk(wall, scene === 'plain' ? .1 : .2)]]));
        if (scene === '' || scene === 'shop') bg += grain(0, 0, W, HT, 60, 10 * Math.max(u, .5), 7, '#7a5a2a', .035);
        let svg = pc('fond', i18n('Le mur'), bg);
        for (let i = 0; i < rows; i++) { const y0 = i * rowH, yb = y0 + headY + BH; let s = '';
            if (scene === '') for (let q = 0; q < 3; q++) { const w = 165 * W / 1000, x = W * .22 + q * w * 1.16, a = y0 + headY * .5, b = yb, d = (b - a) * .3; s += poly([[x, a + q * w * .1], [x + w, a + (q + 1) * w * .1], [x + w - d, b], [x - d, b]], '#fffff0', {'fill-opacity': .3}); }
            if (scene === 'kitchen') { const t = small ? 26 : 62 * u; let d = ''; for (let y = y0 + headY * .3; y < yb; y += t) d += `M0 ${r1(y)}H${r1(W)}`; for (let x = t * .5, q = 0; x < W; x += t, q++) d += `M${r1(x)} ${r1(y0 + headY * .3)}V${r1(yb)}`; s += trait(d, dk(wall, .22), 1.6, {'stroke-opacity': .5, 'stroke-linecap': 'butt'}) + trait(d, '#ffffff', .8, {'stroke-opacity': .6, 'stroke-linecap': 'butt', transform: 'translate(1.4 1.4)'}); }
            if (scene === 'shop') { const c = dk(wall, .26), z = Math.max(u, .5), y = y0 + headY + BH * .3, m = `<g transform="translate(${r1(W * .07)} ${r1(y)}) rotate(-12)">${rect(-5 * z, 0, 10 * z, 120 * z, c, {rx: 4 * z})}${rect(-30 * z, -22 * z, 62 * z, 26 * z, c, {rx: 4 * z})}</g><g transform="translate(${r1(W * .93)} ${r1(y - 20 * z)}) rotate(8)"><polygon points="0,0 34,0 20,170 6,170" transform="scale(${r2(z)})" fill="${c}"/>${rect(-6 * z, -52 * z, 46 * z, 54 * z, c, {rx: 12 * z})}${rect(6 * z, -40 * z, 22 * z, 26 * z, wall, {rx: 8 * z})}</g>`; s += m; }
            if (s) svg += pc(rows > 1 ? `decor:${i + 1}` : 'decor', i18n('Le décor'), s);
            const y1 = yb + 12 * u, y2 = y1 + planche1; svg += pc(rows > 1 ? `etagere:${i + 1}` : 'etagere', i18n('L’étagère'), bois(0, y1, W, planche1, '#a87545', 17 + i, 3) + bois(0, y2, W, front, '#7f522c', 28 + i, small ? 4 : 7) + rect(0, y2, W, front, G.v([0, '#000000', .4], [.12, '#000000', .03], [1, '#000000', .36])) + rect(0, y2 - 1.6, W, 1.8, '#ffe6b9', {'fill-opacity': .5})); }
        /* les bocaux */
        const debut = F && k < .1, J = debut ? F.labels : M.labels, w = BW / 2 + tw, cr = forme === 'box' ? 6 * u : BW * .23, bouche = forme === 'round' ? w * .62 : w - 12 * u * (forme === 'tube' ? .3 : 1), yr = 8 * Math.max(u, .5);
        const pot = (x, b) => { const T1 = b - BH - 4 * u, B1 = b + tw + 1, X1 = d => r1(x + d); if (forme === 'round') return `M${X1(-bouche)} ${r1(T1)}V${r1(T1 + 14 * u)}C${X1(-w * 1.32)} ${r1(T1 + BH * .2)} ${X1(-w * 1.24)} ${r1(B1 - BH * .04)} ${X1(-w * .5)} ${r1(B1)}H${X1(w * .5)}C${X1(w * 1.24)} ${r1(B1 - BH * .04)} ${X1(w * 1.32)} ${r1(T1 + BH * .2)} ${X1(bouche)} ${r1(T1 + 14 * u)}V${r1(T1)}Z`;
            if (forme === 'tube') return `M${X1(-w)} ${r1(T1)}V${r1(B1 - w)}A${r1(w)} ${r1(w)} 0 0 0 ${X1(w)} ${r1(B1 - w)}V${r1(T1)}Z`; if (forme === 'box') return `M${X1(-w)} ${r1(T1)}V${r1(B1 - cr)}Q${X1(-w)} ${r1(B1)} ${X1(-w + cr)} ${r1(B1)}H${X1(w - cr)}Q${X1(w)} ${r1(B1)} ${X1(w)} ${r1(B1 - cr)}V${r1(T1)}Z`;
            return `M${X1(-bouche)} ${r1(T1)}V${r1(T1 + 16 * u)}Q${X1(-w)} ${r1(T1 + 26 * u)} ${X1(-w)} ${r1(T1 + 50 * u)}V${r1(B1 - cr - tw)}Q${X1(-w)} ${r1(B1)} ${X1(-w + cr + tw)} ${r1(B1)}H${X1(w - cr - tw)}Q${X1(w)} ${r1(B1)} ${X1(w)} ${r1(B1 - cr - tw)}V${r1(T1 + 50 * u)}Q${X1(w)} ${r1(T1 + 26 * u)} ${X1(bouche)} ${r1(T1 + 16 * u)}V${r1(T1)}Z`; };
        const gA = G.h([0, dk(verre, .45), .38], [.16, li(verre, .4), .2], [.8, li(verre, .4), .16], [1, dk(verre, .5), .44]), gL = G.h([0, '#ffffff', 0], [.5, '#ffffff', .62], [1, '#ffffff', 0]), gB = G.v([0, li(verre, .1), 0], [1, li(verre, .3), .6]), liege = G.h([0, '#8a6136'], [.35, '#d9b17c'], [1, '#7b5229']), kl = k === null ? 1 : ease((k - .92) / .08), total = B.length, all = [], air = [];
        /* où en est chaque bille : [x, y] à cet instant ; null : pas encore là */
        const place = (b, q, j) => { const x1 = JX(j, nJ) + q[0], y1 = BY(j) - q[1]; if (k === null) return [x1, y1];
            const h1 = rnd('chute' + b.k)(); if (F) { if (debut) return null; const f = posF[b.fj]?.[b.fi]; if (!f) return [x1, y1]; const x0 = JX(b.fj, F.labels.length) + f[0], y0 = BY(b.fj) - f[1], z = clamp((k - .1 - h1 * .42) / .4, 0, 1), up = Math.min(y0, y1 - BH, BY(j) - BH) - (60 + h1 * 70) * u, e = ease(z); return [x0 + (x1 - x0) * e, (1 - z) ** 2 * y0 + 2 * (1 - z) * z * (2 * up - (y0 + y1) / 2) + z * z * y1]; }
            const range = move === 'year' ? (b.rang / Math.max(1, total)) * .84 : (b.dans / Math.max(1, jB[j].length)) * .62 + h1 * .1, z = clamp((k - range) / .16, 0, 1); if (z <= 0) return null; const top = BY(j) - BH - 90 * u, e = z * z; return [x1 + (h1 - .5) * BW * .4 * (1 - z) ** 2 - (x1 - JX(j, nJ)) * (1 - z) ** 3 * .6, top + (y1 - top) * e]; };
        jB.forEach((l, j) => l.forEach((b, i) => { b.dans = i; })); B.forEach((b, i) => { b.rang = i; }); if (F) fB.forEach((l, j) => l.forEach((b, i) => { b.fj = j; b.fi = i; }));
        const bille = (b, x, y) => { const h = rnd('m' + b.k); return pc(`bille:${b.k}`, un === 1 ? b.name || M.labels[b.j] : i18n('{n} personnes', {n: String(un)}), tip(un === 1 ? `${b.name}${ok(b.y) ? ' · ' + b.y : ''} · ${M.labels[b.j]}` : `${M.labels[b.j]} : ${i18n('{n} personnes', {n: String(un)})}`) + objet(G, x, y, r, b.c, item, Math.floor(h() * 3), h() * PI), un === 1 && /^person:\d+$/.test(b.ref) ? `data-dtab-ref="${b.ref.slice(7)}"` : ''); };
        svg += pc('ombre', i18n('Les ombres'), J.map((_, j) => elli(JX(j, J.length) + 8 * u, BY(j) + 10 * u, w * 1.12, 10 * Math.max(u, .5), G.rad(.5, .5, .5, [[0, '#3c230a', .55], [1, '#3c230a', 0]]))).join(''));
        J.forEach((name, j) => {
            const x = JX(j, J.length), b = BY(j), T1 = b - BH - 4 * u, K1 = qui(name) + (J.indexOf(name) !== j ? '-' + (j + 1) : ''), d = pot(x, b), nom = i18n('Le bocal {n}', {n: name}); let s = path(d, gA) + elli(x, T1, bouche, yr, '#ffffff', {'fill-opacity': .28}), n = 0;
            const l = debut ? fB[j] : jB[j], P = debut ? posF[j] : pos[j]; l.forEach((q, i) => { const p1 = P[i]; if (!p1) return; if (debut) { n++; s += bille(q, x + p1[0], b - p1[1]); return; } const a = place(q, p1, j); if (!a) return; if (k !== null && a[1] < T1 + r) { air.push(bille(q, a[0], a[1])); return; } n++; s += bille(q, a[0], a[1]); });
            if (on(o, 'bxLid') && forme !== 'tube' && (k === null || kl > 0)) { const y = T1 - (1 - kl) * 70 * u, a = bouche - 3 * u, h = lidH, rq = rnd('liege' + j); let pores = ''; for (let q = 0; q < 14; q++) pores += cercle(x + (rq() - .5) * 1.7 * a, y - h * .62 + rq() * h * .8, .5 + rq() * 1.3 * Math.max(u, .4)); s += pc(`bouchon:${K1}`, i18n('Le bouchon de {n}', {n: name}), path(`M${p2(x - a - 4 * u, y - h * .7)}L${p2(x - a + 4 * u, y + 4 * u)}Q${p2(x, y + 15 * u)} ${p2(x + a - 4 * u, y + 4 * u)}L${p2(x + a + 4 * u, y - h * .7)}Z`, liege) + elli(x, y - h * .7, a + 4 * u, 9 * u, '#e2bf8d') + path(pores, '#502d0f', {'fill-opacity': .4})); }
            s += pc(`reflet:${K1}`, i18n('Les reflets de {n}', {n: name}), path(d, 'none', {stroke: '#ebfafa', 'stroke-opacity': .75, 'stroke-width': 5 * Math.max(u, .45)}) + path(d, 'none', {stroke: dk(verre, .62), 'stroke-opacity': .6, 'stroke-width': 1.3}) + rect(x - w * (forme === 'round' ? .78 : .86), T1 + BH * .2, 22 * Math.max(u, .4), BH * .62, gL, {rx: 8 * u}) + rect(x + w * .76, T1 + BH * .22, 6 * Math.max(u, .4), BH * .5, '#ffffff', {rx: 3 * u, 'fill-opacity': .3}) + (forme === 'round' || forme === 'tube' ? '' : rect(x - w + 3, b - 14 * u, 2 * w - 6, 20 * u, gB, {rx: 8 * u})) + `<ellipse cx="${r1(x)}" cy="${r1(T1)}" rx="${r1(bouche)}" ry="${r1(yr)}" fill="none" stroke="#f0fcfc" stroke-opacity=".85" stroke-width="${r1(4.4 * Math.max(u, .45))}"/>`);
            if (lab !== 'none') { const print = lab === 'print', num1 = one(o, 'bxNum', ['pct', 'both', 'none']), tot = U.length, vrai = debut ? l.length * un : k === null ? count[j] : Math.min(count[j], n * un), pct = fmt(count[j] / tot * 100, count[j] / tot < .1 ? 1 : 0) + ' %', val = num1 === 'none' ? '' : num1 === 'pct' ? pct : num1 === 'both' ? `${fmt(vrai, 0)} · ${pct}` : fmt(vrai, 0);
                const lw = Math.min(sp - (small ? 6 : 13 * u), 230 * u + 60), lh = front * .66, y0 = b + 12 * u + planche1 + (front - lh) / 2, fN = clamp(27 * u, 10, 23), fV = clamp(34 * u, 13, 29), tn = val ? wrap(name, lw - 10, fN * (textW(name, fN) > lw - 14 ? .8 : 1), 2) : wrap(name, lw - 10, fN, 2), ff = tn.length > 1 ? Math.max(9, fN * .78) : fN, rot = print ? 0 : [.7, -.8, .55, -.45, .85, -.6][j % 6], paper = print ? '#fffef8' : '#e9d3a8', ink = print ? '#1b1b1b' : '#2d1c06', hN = tn.length * ff * 1.05, hV = val ? fV * 1.02 : 0, y1 = y0 + lh / 2 - (hN + hV) / 2;
                s += pc(`etiquette:${K1}`, i18n('L’étiquette de {n}', {n: name}), `<g transform="rotate(${rot} ${r1(x)} ${r1(y0 + lh / 2)})">${rect(x - lw / 2 + 2, y0 + 3.5, lw, lh, '#000000', {rx: 3, 'fill-opacity': .36})}${rect(x - lw / 2, y0, lw, lh, paper, {rx: 3})}${rect(x - lw / 2 + 3.5, y0 + 3.5, lw - 7, lh - 7, 'none', {rx: 2, stroke: print ? '#1b1b1b' : '#5a370f', 'stroke-opacity': .55, 'stroke-width': 1.1})}${print || small ? '' : circ(x, y0 + 8 * u, 3.4 * u, '#5a3d1a')}${tn.map((t, i) => txt(x, y1 + ff * (.55 + i * 1.05), t, ff, lw - 9, {weight: 700, fill: ink, font: print ? '' : SERIF})).join('')}${val ? txt(x, y1 + hN + hV * .52, val, num1 === 'both' ? fV * .8 : fV, lw - 9, {weight: 800, fill: ink}) : ''}</g>`); }
            all.push(pc(`bocal:${K1}`, nom, s));
        });
        svg += all.join('') + air.join('');
        const Y1 = move === 'year' && k !== null ? B.filter(b => (b.rang / Math.max(1, total)) * .84 <= k && ok(b.y)).map(b => b.y).pop() : undefined; if (Y1 !== undefined) svg += pc('annee', i18n('L’année'), txt(W - 14, Math.max(16, headY * .32), String(Math.round(Y1)), small ? 20 : 34 * u + 8, 0, {anchor: 'end', weight: 800, fill: lum(wall) > .5 ? '#3a2a12' : '#fff3dc', font: SERIF}));
        const m = count.indexOf(Math.max(...count)), dit = i18n('Personnes : {n}. Le bocal le plus rempli : {who} ({m}).', {n: fmt(U.length, 0), who: M.labels[m], m: fmt(count[m], 0)});
        return {h: HT, svg: G.defs() + svg, legend: leg.map(([label, color]) => ({label, color})), desc: dit, foot: note(dit, un > 1 ? i18n('1 bille = {n} personnes (arrondi au plus proche, au moins une bille par bocal).', {n: fmt(un, 0)}) : i18n('1 bille = 1 personne ; les plus anciennes sont au fond.'), perdus > 0 && i18n('Sans case ou sans année ({n}) : pas dans les bocaux.', {n: fmt(perdus, 0)}))};
    }
//@@SUITE
    TD.fillLook('etonnants-b', 'shapefall', {bocaux});
    TD.fillLook('etonnants-b', 'n1compare', {balance});
    TD.fill('etonnants-b', {etchateau: {render: chateau}});
    TD.fillLook('etonnants-b', 'lifespans', {bougies});
})();
