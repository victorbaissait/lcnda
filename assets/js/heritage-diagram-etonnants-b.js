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
        s = String(s ?? ''); if (!s) return ''; const {font = '', halo = '', hw = 0, ...q} = m, k = (font ? 1.05 : 1) * ((q.weight || 400) >= 600 ? 1.07 : 1); let f = Math.max(9, size);
        if (max > 0) { const w = textW(s, f) * k; if (w > max) f = Math.max(9, f * max / w); if (textW(s, f) * k > max * 1.02) s = cut(s, max / k, f); }
        return s ? T(x, y, s, {...q, size: f, extra: `${font ? ` font-family="${font}"` : ''}${halo ? ` paint-order="stroke" stroke="${halo}" stroke-opacity="${q.hop ?? .55}" stroke-width="${r1(hw || f * .24)}" stroke-linejoin="round"` : ''}`}) : '';
    }
    /** les dégradés et les découpes d'un dessin : le même n'est écrit qu'une fois */
    function peintre(spec) {
        const id = idOf(spec, 'b'), memo = new Map(), defs = [];
        const put = (k, f) => { if (!memo.has(k)) { const n = id + memo.size.toString(36); memo.set(k, `url(#${n})`); defs.push(f(n)); } return memo.get(k); };
        const st = S => S.map(([t, c, a]) => `<stop offset="${r2(t)}" stop-color="${c}"${a === undefined || a >= 1 ? '' : ` stop-opacity="${r2(a)}"`}/>`).join(''), U = ' gradientUnits="userSpaceOnUse"';
        const lin = (x1, y1, x2, y2, S, user) => put(`l${[x1, y1, x2, y2].map(r2)}${user ? 'u' : ''}${JSON.stringify(S)}`, n => `<linearGradient id="${n}" x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}"${user ? U : ''}>${st(S)}</linearGradient>`);
        const rad = (cx, cy, r, S, {fx, fy, user} = {}) => put(`r${[cx, cy, r, fx, fy].map(r2)}${user ? 'u' : ''}${JSON.stringify(S)}`, n => `<radialGradient id="${n}" cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}"${fx === undefined ? '' : ` fx="${r2(fx)}" fy="${r2(fy)}"`}${user ? U : ''}>${st(S)}</radialGradient>`);
        return {lin, rad, h: (...S) => lin(0, 0, 1, 0, S), v: (...S) => lin(0, 0, 0, 1, S), d: (...S) => lin(0, 0, 1, 1, S), clip: shape => put('c' + shape, n => `<clipPath id="${n}">${shape}</clipPath>`),
            tour: d => put('t' + d, n => `<path id="${n}" d="${d}"/>`).slice(5, -1), defs: () => (defs.length ? `<defs>${defs.join('')}</defs>` : '')};
    }
    /** une planche : sa couleur et ses veines (trois tracés) */
    function bois(x, y, w, h, c, seed, n) {
        const r = rnd('bois' + seed), d = ['', '', ''];
        for (let i = 0; i < n; i++) { const yy = y + h * (i + .2 + r() * .6) / n, a = Math.min(h / n * .3, 1.5 + r() * 3.5), k = 2 + Math.floor(r() * 3), g = w / k; let s = `M${p2(x, yy)}`;
            for (let j = 0; j < k; j++) s += `q${r1(g / 2)} ${r1((j % 2 ? 1 : -1) * a * (.5 + r()))} ${r1(g)} ${r1((r() - .5) * a * .5)}`; d[r() < .35 ? 1 : r() < .5 ? 2 : 0] += s; }
        return rect(x, y, w, h, c) + `<path d="${d[0]}" fill="none" stroke="${dk(c, .5)}" stroke-width="1.1" stroke-opacity=".2"/>` + (d[1] ? `<path d="${d[1]}" fill="none" stroke="${li(c, .45)}" stroke-width=".9" stroke-opacity=".17"/>` : '') + (d[2] ? `<path d="${d[2]}" fill="none" stroke="${dk(c, .6)}" stroke-width="2.4" stroke-opacity=".1"/>` : '');
    }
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
        const shelfH = gName + flameR + Hm + foot + top + front, HT = head + S * shelfH + (S - 1) * 12 * u + 10 * u;
        /* la pièce */
        const lit = L.filter(p => Y >= p.a && Y < p.fin).length, r0 = rnd('mur'); let bg = rect(0, 0, W, HT, G.v([0, dk(wall, .72)], [1, dk(wall, .5)]));
        if (scene !== 'plain') for (let i = 0; i < 14; i++) { const w = (30 + r0() * 90) * u, x = w + r0() * (W - 2 * w), y = w * .5 + r0() * (HT - w); bg += elli(x, y, w, w * .45, i % 2 ? '#ffffff' : '#000000', {'fill-opacity': i % 2 ? .02 : .07}); }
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
        svg += (glow.length ? `<g clip-path="${G.clip(`<rect x="0" y="0" width="${r1(W)}" height="${r1(HT)}"/>`)}">${glow.join('')}</g>` : '') + body.join('');
        svg += pc('annee', i18n('L’année'), txt(W - 26 * u, 14 * u + fy * .55, String(yy), fy, 0, {anchor: 'end', weight: 700, fill: '#ffe3ad', font: SERIF})) + pc('compte', i18n('Combien sont allumées'), txt(W - 26 * u, 16 * u + fy + fc * .6, i18n(lit > 1 ? '{n} allumées sur {t}' : '{n} allumée sur {t}', {n: String(lit), t: String(N)}), fc, W * .7, {anchor: 'end', weight: 600, fill: '#ffe3ad'}));
        const alive = L.filter(p => Y >= p.a && Y < p.fin), who = alive.slice(0, 6).map(p => `${p.name} (${ans(Math.floor(Y - p.a))})`).join(', ') + (alive.length > 6 ? ' ' + i18n('et {n} autres', {n: String(alive.length - 6)}) : ''), say = alive.length ? i18n('En {y} : {who}.', {y: String(yy), who}) : i18n('En {y}, aucune bougie allumée.', {y: String(yy)}), nInc = L.filter(p => p.inconnu).length;
        return {h: HT, svg: G.defs() + svg, legend: byG ? groups.filter(Boolean).map(g => ({label: g, color: colG(g)})) : [], desc: say,
            foot: note(say, nInc && i18n('Décès inconnu ({n}) : la hauteur est supposée ({y} ans), en pointillé.', {n: String(nInc), y: String(V.sup)}), V.vivants && i18n('Peut-être en vie ({n}) : pas de bougie.', {n: String(V.vivants)}), V.sans && i18n('Sans année de naissance ({n}) : pas de bougie.', {n: String(V.sans)}), over > 0 && i18n('{t} vies : les {n} premières seulement, pour que le dessin reste lisible.', {t: String(L.length + over), n: String(BG_MAX)}))};
    }
//@@SUITE
    TD.fillLook('etonnants-b', 'lifespans', {bougies});
})();
