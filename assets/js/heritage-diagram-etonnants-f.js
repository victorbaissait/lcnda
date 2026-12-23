/* LCNDA — 📊 Diagrammes étonnants, lot f : le spectacle (le gros fichier, chargé à la demande ; le petit : heritage-diagram-etonnants-f-def.js).
 *  🌃 ethorizon   — La ligne d'horizon : une tour par groupe, une fenêtre allumée par personne ;
 *  🤿 etplongee   — La plongée dans le temps : un mètre par année, chaque ancêtre est une méduse à sa profondeur ;
 *  🏢 etimmeuble  — L'immeuble des générations : un étage par génération, une pièce par ménage, allumée quand quelqu'un y vit ;
 *  🚂 siblings, habillage « train » — Le train de la fratrie : un wagon par enfant, long comme sa vie ;
 *  🀱 etdominos   — Les dominos du hasard : un domino par événement, et toi au bout ;
 *  🌉 etpont      — Le pont des mémoires : une arche par vie, la pile = les années en commun (le calcul de « Qui a connu qui »).
 * Chaque dessin est en SVG, fait de morceaux nommés (ext.diagramTard.pc) : « 🎨 Refaire le dessin » les recolore, les réécrit, les déplace, les cache.
 * Même spec → même dessin, à l'octet près. Rien ne part sur Internet. Une fiche confidentielle n'est jamais prise, un vivant n'est ni nommé ni daté.
 * Essai : tests/test-diagrammes-etonnants-f.js.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {};
    const L17 = ext.diagramLot17, TARD = ext.diagramTard; if (!L17 || !TARD) return;
    const {i18n, num, color, clamp, r1, r2, fmt, textW, cut, T, tip, rowsOf, str, mix, rnd, yearOf, wrap, lines, base, rootOf, sosaOf} = L17.H;
    const {pc, idOf} = TARD;
    const ok = Number.isFinite, PI = Math.PI, TAU = PI * 2, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs, floor = Math.floor;
    const NOWY = new Date().getFullYear(), GROUP = 'etonnants-f';
    const mi = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / ((b - a) || 1), 0, 1); return t * t * (3 - 2 * t); };
    const optN = (o, k, def, lo, hi) => { const v = num(o[k]); return ok(v) && o[k] !== '' && o[k] !== null && o[k] !== undefined ? clamp(v, lo, hi) : def; };
    const on = (o, k, def = true) => (o[k] === undefined || o[k] === null || o[k] === '' ? def : !!o[k] && o[k] !== '0');
    const col = (c, d) => { const x = color(c, d); return /^#[0-9a-f]{6}$/i.test(x) ? x : /^#[0-9a-f]{3}$/i.test(x) ? '#' + x.slice(1).replace(/./g, ch => ch + ch) : d; };
    const pl = (n, un, des) => i18n(n > 1 ? des : un, {n});
    const hash = s => { let h = 7; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h >>> 0; };
    const nomDe = s => { const m = String(s).match(/(\p{Lu}[\p{Lu}'’-]+(?:\s+\p{Lu}[\p{Lu}'’-]+)*)\s*$/u); return m ? m[1] : (String(s).trim().split(/\s+/).pop() || ''); };
    const prenomDe = s => { const n = nomDe(s), p = String(s).slice(0, String(s).lastIndexOf(n)).trim(); return p || String(s); };

    /* ═════════ Les formes : pensées en grand (1 000 de large sur un ordinateur), puis ramenées à la largeur demandée ═════════ */
    let Z = 1, FK = 1; // l'échelle du dessin en cours, la taille de texte demandée (posées au début de chaque dessin)
    const debut = (W, fs, DW) => { Z = W / DW; FK = clamp(fs / 12, .5, 3); };
    const q = v => Math.round(v * Z * 10) / 10;
    /** un tracé : les nombres sont ramenés à l'échelle, les mots (M, L, Q, « 0 1 0 » d'un arc) restent */
    const D = (...a) => a.map(v => (typeof v === 'number' ? q(v) : v)).join(' ');
    /** m : o transparence du fond, s trait, w épaisseur, so transparence du trait, cap, da pointillés, op transparence de tout, tr transformation, t bulle */
    const mo = m => { if (!m) return ''; let s = ''; if (m.o !== undefined && m.o < 1) s += ` fill-opacity="${r2(m.o)}"`;
        if (m.s) s += ` stroke="${m.s}" stroke-width="${r2((m.w || 1) * Z)}"${m.so !== undefined && m.so < 1 ? ` stroke-opacity="${r2(m.so)}"` : ''}${m.cap ? ' stroke-linecap="round"' : ''}${m.lj === false ? '' : ' stroke-linejoin="round"'}${m.da ? ` stroke-dasharray="${m.da.map(q).join(' ')}"` : ''}`;
        if (m.op !== undefined && m.op < 1) s += ` opacity="${r2(m.op)}"`; if (m.tr) s += ` transform="${m.tr}"`; return s; };
    const fin = (tag, m) => (m?.t ? `>${tip(m.t)}</${tag}>` : '/>');
    const R = (x, y, w, h, f, m) => (w > 0 && h > 0 ? `<rect x="${q(x)}" y="${q(y)}" width="${q(w)}" height="${q(h)}"${m?.r ? ` rx="${q(min(m.r, w / 2, h / 2))}"` : ''} fill="${f}"${mo(m)}${fin('rect', m)}` : '');
    const Ci = (x, y, r, f, m) => (r > 0 ? `<circle cx="${q(x)}" cy="${q(y)}" r="${r2(r * Z)}" fill="${f}"${mo(m)}${fin('circle', m)}` : '');
    const El = (x, y, rx, ry, f, m) => (rx > 0 && ry > 0 ? `<ellipse cx="${q(x)}" cy="${q(y)}" rx="${r2(rx * Z)}" ry="${r2(ry * Z)}" fill="${f}"${mo(m)}${fin('ellipse', m)}` : '');
    const Pa = (d, f, m) => (d ? `<path d="${d}" fill="${f}"${mo(m)}${fin('path', m)}` : '');
    const St = (d, s, w, m) => (d ? Pa(d, 'none', {...m, s, w, cap: 1}) : '');
    const eld = (x, y, rx, ry) => D('M', x - rx, y, 'A', rx, ry, '0 1 0', x + rx, y, 'A', rx, ry, '0 1 0', x - rx, y, 'Z');
    const rcd = (x, y, w, h) => D('M', x, y, 'h', w, 'v', h, 'h', -w, 'Z');
    const pts = L => L.map((p, i) => `${i ? 'L' : 'M'}${q(p[0])} ${q(p[1])}`).join('');
    /** les dégradés et les découpes du dessin : le même dégradé n'est écrit qu'une fois. v haut → bas, h gauche → droite, d en biais, c rond */
    function encre(spec) {
        const map = new Map(), id0 = idOf(spec, 'f'); let body = '';
        const put = (key, make) => { let id = map.get(key); if (!id) { id = id0 + map.size.toString(36); map.set(key, id); body += make(id); } return id; };
        const st = S => S.map(([t, c, a]) => `<stop offset="${r2(t)}" stop-color="${c}"${a === undefined || a >= 1 ? '' : ` stop-opacity="${r2(max(0, a))}"`}/>`).join('');
        const lin = (at, S) => { const s = st(S); return `url(#${put(at + s, id => `<linearGradient id="${id}" ${at}>${s}</linearGradient>`)})`; };
        return {v: (...S) => lin('x1="0" y1="0" x2="0" y2="1"', S), h: (...S) => lin('x1="0" y1="0" x2="1" y2="0"', S), d: (...S) => lin('x1="0" y1="0" x2="1" y2="1"', S),
            c: (S, cx = .5, cy = .5, r = .5, f = null) => { const s = st(S), at = `cx="${cx}" cy="${cy}" r="${r}"${f ? ` fx="${f[0]}" fy="${f[1]}"` : ''}`; return `url(#${put(at + s, id => `<radialGradient id="${id}" ${at}>${s}</radialGradient>`)})`; },
            /** une découpe (une seule forme) : <g clip-path="url(#…)"> */
            clip: (shape, inner) => `<g clip-path="url(#${put('clip' + shape, id => `<clipPath id="${id}">${shape}</clipPath>`)})">${inner}</g>`,
            defs: () => (body ? `<defs>${body}</defs>` : '')};
    }
    /** tout le dessin dans son cadre : rien ne dépasse */
    const cadre = (g, W, H, svg) => { const inner = g.clip(`<rect x="0" y="0" width="${q(W)}" height="${q(H)}"/>`, svg); return g.defs() + inner; };
    /** une courbe douce qui passe entre les points */
    const douce = L => { if (L.length < 3) return pts(L); let d = `M${q(L[0][0])} ${q(L[0][1])}`; for (let i = 1; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], fin1 = i === L.length - 2; d += `Q${q(a[0])} ${q(a[1])} ${q(fin1 ? b[0] : (a[0] + b[0]) / 2)} ${q(fin1 ? b[1] : (a[1] + b[1]) / 2)}`; } return d; };
    /** une couleur par nom de famille : dans l'ordre de l'alphabet, donc la même quel que soit l'ordre des lignes */
    const parNom = (list, pal) => { const m = new Map(); [...new Set(list)].sort((a, b) => a.localeCompare(b, 'fr')).forEach((n, i) => m.set(n, pal[i % pal.length])); return m; };
    /** une lueur ronde (dégradé clair, transparent au bord) */
    const lueur = (g, x, y, r, c, a = .8, m) => Ci(x, y, r, g.c([[0, c, a], [.3, c, a * .42], [1, c, 0]]), m);

    /* ═════════ Les textes ═════════ */
    const SERIF = 'Georgia, \'Times New Roman\', serif', MINPX = 9.4;
    const rs = s => max(MINPX, s * Z * FK), tw = (s, size) => textW(s, rs(size)) * 1.06 / Z, th = size => rs(size) * 1.2 / Z;
    /** a : ancre, w : graisse, c : couleur, h : couleur du contour, ho : sa transparence, f : police à empattements */
    const TX = (x, y, s, size, m = {}) => T(x * Z, y * Z, s, {size: rs(size), anchor: m.a || 'middle', weight: m.w || 700, fill: m.c || '#ffffff', italic: !!m.i, rotate: m.rot || 0, op: m.o || 0,
        extra: (m.f ? ` font-family="${SERIF}"` : '') + (m.h ? ` paint-order="stroke" stroke="${m.h}" stroke-opacity="${m.ho ?? .75}" stroke-width="${r2(clamp(rs(size) * .24, 2, 7))}" stroke-linejoin="round"` : '')});
    /** la plus grande taille qui tient dans w */
    const tient = (s, w, size, lo = 8) => { let k = size; while (k > lo && tw(s, k) > w) k -= 1; return k; };
    const plie = (s, w, size, n = 3) => wrap(s, w * Z, rs(size), n);
    /** les étiquettes : une ne se pose que là où la place est libre. spots = [[x, y, ancre], …] ; rend {svg, x, y} ou null */
    function placeur(W, H, ecart = 3) {
        const L = [], libre = (x, y, w, h, g = ecart, gy = 2) => L.every(p => x >= p[0] + p[2] + g || p[0] >= x + w + g || y >= p[1] + p[3] + gy || p[1] >= y + h + gy);
        const prend = (x, y, w, h) => { L.push([x, y, w, h]); };
        return {prend, libre, put(s, size, m, spots) { const w = tw(s, size), h = th(size);
            for (const [x, y, a] of spots) { const X = a === 'start' ? x : a === 'end' ? x - w : x - w / 2; if (X < 5 || X + w > W - 5 || y - h / 2 < 3 || y + h / 2 > H - 3 || !libre(X, y - h / 2, w, h)) continue; prend(X, y - h / 2, w, h); return {svg: TX(x, y, s, size, {...m, a: a || 'middle'}), x, y, w, h}; }
            return null; }};
    }
    /** pas assez de données : une phrase, avec le nombre qu'il faut */
    const empty = (W, fs, what, fill) => { const s = max(MINPX, fs * .95), msg = i18n('Pas encore assez de données pour {what} : {fill}', {what: i18n(what), fill: i18n(fill)}), l = wrap(msg, W * .92, s, 5);
        return {h: 44 + l.length * s * 1.25, svg: pc('message', i18n('Le message'), lines(W / 2, 22 + l.length * s * .6, l, s, {fill: '#667085'})), legend: [], desc: msg}; };

    /* ═════════ Une silhouette debout : pieds en (x, y), hauteur h ; f robe, e enfant, chapeau, canne, bras tendu, d = -1 retournée ═════════ */
    function sil(x, y, h, o = {}) {
        const k = h * (o.e ? .21 : .15), w = h * (o.e ? .32 : .29), d = o.d < 0 ? -1 : 1, c = o.c || '#05070d', X = v => x + v * d, Y = v => y + v, up = -h;
        let s = `<ellipse cx="${q(x)}" cy="${q(Y(up + k * .56))}" rx="${r2(k * .43 * Z)}" ry="${r2(k * .56 * Z)}"/><path d="${rcd(x - k * .17, Y(up + k * .9), k * .34, k * .5)}"/>`;
        if (o.f) s += `<circle cx="${q(X(-k * .42))}" cy="${q(Y(up + k * .32))}" r="${r2(k * .26 * Z)}"/><path d="${D('M', X(-w * .32), Y(up + k * 1.34), 'Q', x, Y(up + k * 1.02), X(w * .32), Y(up + k * 1.34), 'L', X(w * .23), Y(-h * .57), 'Q', X(w * .5), Y(-h * .28), X(w * .6), y, 'L', X(-w * .6), y, 'Q', X(-w * .5), Y(-h * .28), X(-w * .23), Y(-h * .57), 'Z')}"/>`;
        else s += `<path d="${D('M', X(-w * .42), Y(up + k * 1.4), 'Q', x, Y(up + k * 1.02), X(w * .42), Y(up + k * 1.4), 'L', X(w * .34), Y(-h * .42), 'L', X(w * .32), y, 'L', X(w * .05), y, 'L', x, Y(-h * .38), 'L', X(-w * .05), y, 'L', X(-w * .32), y, 'L', X(-w * .34), Y(-h * .42), 'Z')}"/>`;
        if (o.chapeau) s += `<path d="${eld(x, Y(up + k * .3), k * .72, k * .12)}"/><path d="${rcd(x - k * .38, Y(up - k * .12), k * .76, k * .42)}"/>`;
        s = `<g fill="${c}">${s}</g>` + St(D('M', X(-w * .34), Y(up + k * 1.55), 'L', X(-w * .46), Y(-h * .45), 'M', X(w * .34), Y(up + k * 1.55), ...(o.bras ? ['L', X(w * .75), Y(-h * .6), 'L', X(w * 1.05), Y(-h * .66)] : ['L', X(w * .46), Y(-h * .45)])), c, w * .17);
        return o.canne ? s + St(D('M', X(w * .5), Y(-h * .46), 'L', X(w * .62), y), c, max(1.4, w * .08)) : s;
    }
    /** des étoiles : trois tracés (pâles, moyennes, vives) */
    function etoiles(gr, n, W, H, x0 = 0) { const r = rnd(gr), L = ['', '', '']; for (let i = 0; i < n; i++) { const s = .7 + r() * 1.5, k = floor(r() * 3); L[k] += rcd(x0 + r() * (W - x0), r() * r() * H, s, s); } return L.map((d, i) => Pa(d, '#ffffff', {o: [.35, .6, .92][i]})).join(''); }

    /* ═════════ « Partir des données » : les outils communs ═════════ */
    const nm = (D, p) => str(D.nameOf(p), 90), bon = (D, p) => !!p && !D.isLiving(p);
    /** mes ancêtres (sans la personne de départ si elle est vivante) : [[numéro Sosa, personne], …] ; key : tree, fa (père), mo (mère) */
    function ancetres(D, key, gens = 8) {
        const L = [...sosaOf(D, rootOf(D), gens)], cote = s => { let k = s; while (k > 3) k >>= 1; return k; };
        return L.filter(([s, p]) => bon(D, p) && (key === 'fa' ? s > 1 && cote(s) === 2 : key === 'mo' ? s > 1 && cote(s) === 3 : true)).filter(([, p], i, A) => A.findIndex(x => x[1].id === p.id) === i);
    }
    const siecle = y => { const n = floor((y - 1) / 100) + 1, X = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']]; let v = n, s = ''; X.forEach(([a, b]) => { while (v >= a) { s += b; v -= a; } }); return i18n('{c}e siècle', {c: s}); };
    const PC = {}, FROM = {};
    /* ═════════ 🌃 La ligne d'horizon : une tour par groupe, une fenêtre allumée par personne ═════════ */
    const TOURS = ['#7ad7ff', '#ffb15c', '#ff8fb4', '#8df0b2', '#c9a2ff', '#ffe073', '#8fb8ff', '#ff9b7a', '#66e3d4', '#eab0ff', '#b9c6e6'];
    const TMAX = 10, FMAX = 120;
    /** les tours : au plus dix (les plus petites ensemble), et combien de personnes par fenêtre (1 tant que la plus haute tient en 120 fenêtres) */
    function horizonCalc(spec) {
        const m = new Map(); rowsOf(spec, 'rows', 3000).forEach(r => { const s = str(r.name, 40), n = Math.round(num(r.n)); if (!s || !(n > 0)) return; const o = m.get(s); if (o) o.n += n; else m.set(s, {s, n, c: r.color ? col(r.color, '') : ''}); });
        let L = [...m.values()].slice(0, 2000); const tot = L.reduce((a, x) => a + x.n, 0), groupes = L.length;
        if (L.length > TMAX) { const S = L.slice().sort((a, b) => b.n - a.n), keep = new Set(S.slice(0, TMAX - 1)), rest = S.slice(TMAX - 1); L = L.filter(x => keep.has(x)); L.push({s: i18n('Autres'), n: rest.reduce((a, x) => a + x.n, 0), c: '', autres: rest.length}); }
        const mx = max(0, ...L.map(x => x.n)), par = [1, 2, 5, 10, 20, 25, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 1e5, 1e6, 1e7].find(p => mx / p <= FMAX) || Math.ceil(mx / FMAX);
        L.forEach((x, i) => { x.i = i; x.f = Math.ceil(x.n / par); x.c = x.c || TOURS[i % TOURS.length]; });
        return {L, tot, par, groupes, fen: L.reduce((a, x) => a + x.f, 0)};
    }
    const TOITS = {'': [0, 1, 2, 3, 4, 5, 6, 7], village: [3, 5, 2], usines: [8], phares: [9]};
    PC.ethorizon = (spec, W, fs) => {
        const o = spec.o || {}, tel = W < 560, DW = tel ? 640 : 1000, H = tel ? 760 : 720, EY = tel ? 474 : 468; debut(W, fs, DW);
        const {L, tot, par, fen} = horizonCalc(spec); if (!L.length) return empty(W, fs, 'une ville', 'une ligne par groupe, avec un nom et un nombre.');
        const g = encre(spec), lu = col(o.light, '#ffc861'), ci = col(o.sky, '#1b2a63'), av = optN(o, 'avance', 1, 0, 1), heure = o.hour || '', jour = heure === 'aube';
        const haut = heure === 'nuit' ? mix(ci, '#01020a', .8) : mix(ci, '#02030c', jour ? .1 : .62), mil = heure === 'nuit' ? mix(ci, '#02030c', .45) : jour ? mix(ci, '#8fb4e8', .45) : ci, bas1 = heure === 'nuit' ? mix(ci, '#0a1024', .3) : mix(ci, jour ? '#f2b9a0' : '#b0567a', jour ? .7 : .5), bas2 = heure === 'nuit' ? mix(ci, '#2c3a6a', .4) : mix(ci, jour ? '#ffd9a0' : '#ff9d5c', jour ? .85 : .68);
        /* la place des tours : la plus haute au milieu, ou l'ordre du tableau */
        let O = L.slice(); if (on(o, 'middle')) { const S = L.slice().sort((a, b) => b.n - a.n || a.i - b.i); O = []; S.forEach((x, i) => (i % 2 ? O.push(x) : O.unshift(x))); }
        const styl = TOITS[o.shape] ? o.shape || '' : '', fine = o.windows === 'fines';
        O.forEach(x => { const n = x.f; x.k = n <= 6 ? 1 : n <= 20 ? 2 : n <= 36 ? 3 : n <= 52 ? 4 : n <= 75 ? 5 : Math.ceil(Math.sqrt(n / 2.4)); x.r = Math.ceil(n / x.k); });
        const mr = max(1, ...O.map(x => x.r)), sk = O.reduce((a, x) => a + x.k, 0) || 1, marge = tel ? 24 : 34, cw = min(tel ? 25 : 27, (DW * .93 - O.length * marge) / sk), rh = min(24, 300 / mr), lib = DW * .93 - sk * cw - O.length * 22, gap = min(46, max(4, lib / (O.length + 1)));
        let x0 = (DW - (sk * cw + O.length * 22 + (O.length - 1) * gap)) / 2;
        O.forEach(t => { t.w = t.k * cw + 22; t.x = x0; t.h = t.r * rh + 20; t.y = EY - 26 - t.h; x0 += t.w + gap; t.toit = TOITS[styl][t.i % TOITS[styl].length]; });
        /* les fenêtres : elles s'allument dans un ordre tiré au sort (toujours le même) */
        const F = []; O.forEach(t => { const r = rnd(hash(t.s) + t.f), vi = t.k * t.r - t.f; t.F = []; for (let a = 0; a < t.r; a++) for (let b = 0; b < t.k; b++) { const f = {x: t.x + 11 + b * cw + cw * (fine ? .28 : .17), y: t.y + 12 + a * rh + rh * .14, w: cw * (fine ? .44 : .66), h: rh * .62, on: !(a === 0 && b >= t.k - vi), u: r(), v: r(), z: r()}; t.F.push(f); F.push(f); } });
        const A = F.filter(f => f.on).sort((a, b) => a.z - b.z || a.x - b.x || a.y - b.y), nOn = av >= 1 ? A.length : floor(A.length * av + 1e-6); A.forEach((f, i) => { f.lit = i < nOn; });
        let svg = '';
        /* le ciel, les étoiles, la lune */
        svg += pc('fond', i18n('Le ciel'), R(0, 0, DW, EY + 2, g.v([0, haut], [.5, mil], [.82, bas1], [1, bas2])));
        if (on(o, 'stars') && !jour) svg += pc('etoiles', i18n('Les étoiles'), etoiles(5, tel ? 120 : 200, DW, 330));
        const mx = DW - (tel ? 92 : 128);
        if (on(o, 'moon')) svg += pc('lune', i18n('La lune'), Ci(mx, 92, 190, g.c([[0, '#fff6d6', .5], [.25, '#ffecbe', .2], [1, '#ffecbe', 0]])) + Ci(mx, 92, 43, g.c([[0, '#fffdf2'], [.7, '#fbeec4'], [1, '#e9d49a']], .5, .5, .62, [.36, .34])) + `<g fill="#bea56e" fill-opacity=".38">${[[-14, -12, 9], [14, 8, 7], [-4, 20, 6], [18, -16, 4]].map(([a, b, r]) => `<circle cx="${q(mx + a)}" cy="${q(92 + b)}" r="${r2(r * Z)}"/>`).join('')}</g>`);
        /* au loin, des immeubles sans fenêtre : ils ne comptent personne */
        const q12 = rnd(12); let loin = ''; [[.62, 150, 34], [.78, 96, 26]].forEach(([m, h0, w0], k) => { let d = ''; for (let x = 0; x < DW;) { const w = min(DW - x, w0 + q12() * 42), h = h0 * (.45 + q12() * .75); d += D('M', x, EY - 22, 'V', EY - 24 - h, ...(q12() < .3 ? ['L', x + w / 2, EY - 24 - h - 22] : []), 'L', x + w, EY - 24 - h, 'V', EY - 22, 'Z'); x += w + q12() * 8; } loin += Pa(d, k ? mix(ci, '#05060f', m * (jour ? .5 : .75)) : mix(ci, '#e58a6a', .2)); });
        svg += pc('loin', i18n('Les immeubles au loin'), loin);
        /* les tours */
        const vif = heure === 'nuit' ? .55 : .62;
        O.forEach(t => {
            const {x, y, w, h} = t, b = mix(mix(ci, '#0a0d1c', vif), t.c, on(o, 'tint') ? .16 : .02), sg = mix(b, '#000000', .45), hi = mix(b, '#dfe8ff', .34), m = x + w / 2, yt = y - 6; let s = '';
            s += Pa(D('M', x + w, y, 'l', 9, -7, 'V', EY - 24, 'h', -9, 'Z'), sg) + R(x, y, w, h + 4, g.h([0, hi], [.07, mix(b, '#dfe8ff', .12)], [.5, b], [1, mix(b, '#000000', .24)])) + Pa(D('M', x, y, 'l', 9, -7, 'h', w, 'l', -9, 7, 'Z'), mix(b, '#ffffff', .2));
            let et = ''; for (let r = 1; r < t.r; r++) et += D('M', x, y + 9.5 + r * rh, 'h', w); s += Pa(et, 'none', {s: mix(b, '#ffffff', .3), w: 1.3, so: .28});
            const f3 = g.h([0, hi], [.2, b], [1, sg]);
            if (t.toit === 0) { [[.72, 16], [.46, 32], [.22, 46]].forEach(([a, k]) => { s += R(m - w * a / 2, yt - k, w * a, 18, f3); }); s += Pa(D('M', m - 3, yt - 46, 'L', m, yt - 104, 'L', m + 3, yt - 46, 'Z'), hi) + lueur(g, m, yt - 104, 11, '#ff463c', .7) + Ci(m, yt - 104, 3.6, '#ff463c'); }
            else if (t.toit === 1) { const ry = min(46, w * .46); s += R(m, yt - ry - 22, 4, 26, hi) + Pa(D('M', m + 3 - w * .42, yt + 1, 'A', w * .42, ry, '0 0 1', m + 3 + w * .42, yt + 1, 'Z'), g.c([[0, mix(t.c, '#ffffff', .35)], [.35, mix(b, t.c, .45)], [1, sg]], .5, .9, .95, [.32, .4])); }
            else if (t.toit === 2) s += R(x + w * .24, yt - 50, 10, 24, sg) + R(x + w * .66, yt - 46, 10, 20, sg) + Pa(D('M', x - 3, yt + 5, 'L', x + w * .16, yt - 32, 'L', x + w * .84, yt - 32, 'L', x + w + 5, yt + 5, 'Z'), g.v([0, mix('#6d85b8', ci, .35)], [1, mix('#33436b', ci, .4)]));
            else if (t.toit === 3) { const ph = min(84, w * 1.1 + 18); s += Pa(D('M', x + 2, yt + 3, 'L', m + 2, yt - ph, 'L', x + w + 5, yt + 3, 'Z'), g.h([0, hi], [.49, b], [.51, sg], [1, sg])); }
            else if (t.toit === 4) s += St([-.2, 0, .2].map(a => D('M', m + a * w * .8, yt, 'L', m + a * w * .7, yt - 24)).join(''), hi, 3) + R(m - w * .27, yt - 52, w * .54, 30, g.h([0, mix('#c98a5a', b, .25)], [.5, mix('#8a5636', b, .3)], [1, sg])) + Pa(D('M', m - w * .32, yt - 51, 'L', m, yt - 72, 'L', m + w * .32, yt - 51, 'Z'), mix('#8a5636', b, .45));
            else if (t.toit === 5) s += R(m - w * .3, yt - 44, w * .6, 50, f3) + Pa(D('M', m - w * .36, yt - 42, 'L', m, yt - 72, 'L', m + w * .36, yt - 42, 'Z'), sg) + Ci(m, yt - 26, min(13, w * .22), '#fff4cf', {s: '#4a3216', w: 1.4}) + St(D('M', m, yt - 26, 'v', -min(9, w * .15), 'M', m, yt - 26, 'l', min(6, w * .1), 4), '#4a3216', 2.2);
            else if (t.toit === 6) { let v = '', p = ''; for (let a = .12; a < .95; a += .2) v += eld(x + w * a, yt - 9, 9, 9) + eld(x + w * a + 3, yt - 18, 7, 7); for (let a = 0; a <= 8; a++) p += eld(x + 4 + a * (w - 4) / 8, yt - 25 + sin(a / 8 * TAU) ** 2 * 7, 2, 2); s += Pa(v, '#1d4a34') + Pa(p, '#ffe7a0'); }
            else if (t.toit === 7) s += R(m - w * .26, yt - 15, w * .52, 18, b) + R(m - 2, yt - 58, 4, 60, hi) + R(m + w * .2, yt - 34, 3, 36, hi) + lueur(g, m, yt - 60, 11, '#ff463c', .7) + Ci(m, yt - 60, 3.6, '#ff463c');
            else if (t.toit === 8) { const nb = max(1, Math.round(w / 26)), pw = w / nb; let d = ''; for (let a = 0; a < nb; a++) d += D('M', x + a * pw, yt + 6, 'V', yt - 18, 'L', x + (a + 1) * pw, yt + 6, 'Z'); s += [0, 1, 2].map(a => Ci(x + w * .8 + 10 + a * 13, yt - 74 - a * 15, 9 + a * 5, '#c9d2e6', {o: .2 - a * .05})).join('') + R(x + w * .72, yt - 62, 12, 68, f3) + R(x + w * .72 - 2, yt - 64, 16, 5, sg) + Pa(d, g.v([0, hi], [1, b])); }
            else { const lw = min(w * .5, 34); s += Pa(D('M', m, yt - 32, 'L', m - 190, yt - 62, 'V', yt - 6, 'Z'), g.h([0, '#fff2c0', 0], [1, '#fff2c0', .42])) + R(m - lw * .72, yt - 6, lw * 1.44, 8, sg) + R(m - lw / 2, yt - 42, lw, 36, '#fff4cf') + St(D('M', m - lw / 6, yt - 42, 'v', 36, 'M', m + lw / 6, yt - 42, 'v', 36), sg, 2) + Pa(D('M', m - lw * .62, yt - 41, 'Q', m, yt - 74, m + lw * .62, yt - 41, 'Z'), mix('#a8362c', b, .25)); }
            /* les fenêtres de la tour : éteintes, puis allumées (six teintes), et quelqu'un derrière chaque vitre */
            let off = '', halo = '', refl = '', gens = ''; const tein = ['', '', '', '', '', ''];
            t.F.forEach(f => { const {x: a, y: c, w: fw, h: fh} = f; if (!f.lit) { off += rcd(a, c, fw, fh); return; } tein[(f.u < .5 ? 0 : 3) + floor(f.v * 2.99)] += rcd(a, c, fw, fh); halo += rcd(a - 3.4, c - 3.4, fw + 6.8, fh + 6.8); refl += rcd(a, c, fw, fh * .45);
                const px = a + fw * (.32 + f.v * .36), r = fh * .17; gens += eld(px, c + fh * .44, r, r) + D('M', px - r * 1.9, c + fh, 'A', r * 1.9, fh * .33, '0 0 1', px + r * 1.9, c + fh, 'Z'); });
            const nL = t.F.filter(f => f.on).length, fenS = Pa(off, '#96afe6', {o: .14}) + Pa(halo, lu, {o: .22}) + tein.map((d, i) => Pa(d, i < 3 ? mix(lu, '#ffffff', .04 + i * .15) : mix(lu, '#ff8a3a', (i - 3) * .14))).join('') + Pa(refl, '#ffffff', {o: .3}) + (on(o, 'people') ? Pa(gens, '#32160a', {o: .82}) : '');
            svg += pc('tour:' + t.s, t.s, s + pc('fenetres:' + t.s, i18n('Les fenêtres : {name}', {name: t.s}), fenS) + pc('bande:' + t.s, i18n('La bande de couleur : {name}', {name: t.s}), R(x + 4, EY - 30, w - 8, 4, t.c)), ` data-n="${nL}"`);
        });
        /* le quai, ses arbres et ses réverbères */
        let bois = ''; for (let x = 8; x < DW; x += 30) bois += eld(x + q12() * 12, EY - 32, 7 + q12() * 5, 7 + q12() * 5);
        svg += pc('quai', i18n('Le quai'), Pa(bois, '#0b1a18') + R(0, EY - 26, DW, 28, g.v([0, mix(ci, '#9aa4c4', .32)], [.2, mix(ci, '#05060f', .55)], [1, mix(ci, '#05060f', .8)])));
        let lp = '', lb = ''; for (let x = 30; x < DW; x += 67) { lp += lueur(g, x, EY - 46, 15, '#fff0c4', .55); lb += rcd(x - 1, EY - 43, 2, 18); } svg += pc('lampes', i18n('Les réverbères'), Pa(lb, '#0a0e1c') + lp + Pa(Array.from({length: Math.ceil((DW - 30) / 67)}, (_, i) => eld(30 + i * 67, EY - 46, 3.1, 3.1)).join(''), '#fff6da'));
        /* l'eau et les reflets */
        const PE = H - EY, refs = on(o, 'reflect');
        svg += pc('eau', i18n('L’eau'), R(0, EY, DW, PE, refs ? g.v([0, mix(bas2, '#0a0f24', .62)], [.22, mix(bas1, '#0a0f24', .66)], [.6, mix(ci, '#02030c', .6)], [1, mix(ci, '#02030c', .8)]) : g.v([0, mix(ci, '#1c2030', .55)], [1, mix(ci, '#05060c', .8)])));
        if (refs) {
            const onde = y => sin(y * .34 + 1) * (.8 + y / PE * 5) + sin(y * .11 - .6) * y / PE * 7;
            O.forEach(t => { const {x, w} = t, bot = min(PE - 6, (EY - t.y + 14) / 1.35), a = [], z = []; for (let y = 0; y <= bot; y += 4) { a.push([x + onde(y), EY + y]); z.push([x + w + 9 + onde(y), EY + y]); }
                const b = mix(mix(ci, '#0a0d1c', .5), t.c, .14); let fw = '', hs = ''; t.F.forEach(f => { if (!f.lit) return; const y = (EY - f.y - f.h) / 1.35, h2 = f.h / 1.35, d1 = onde(y), d2 = onde(y + h2 / 2), d3 = onde(y + h2); if (y + h2 > PE - 4) return; fw += D('M', f.x + d1, EY + y, 'l', f.w, 0, 'L', f.x + f.w + d2, EY + y + h2 / 2, 'L', f.x + f.w + d3, EY + y + h2, 'l', -f.w, 0, 'L', f.x + d2, EY + y + h2 / 2, 'Z'); hs += f.w; });
                svg += pc('reflet:' + t.s, i18n('Le reflet : {name}', {name: t.s}), Pa(pts([...a, ...z.reverse()]) + 'Z', g.v([0, mix(b, '#dfe8ff', .06), .95], [.6, b, .62], [1, b, .12])) + (hs ? Pa(fw, g.v([0, mix(lu, '#ffffff', .1), .74], [.5, lu, .42], [1, lu, .1])) : '')); });
            const r3 = rnd(3), gl = ['', '']; for (let i = 0; i < (tel ? 46 : 70); i++) { const lw = 14 + r3() * 52; gl[i % 2] += rcd(r3() * (DW - lw), EY + 6 + r3() * r3() * PE * .92, lw, 1.5); }
            svg += pc('rides', i18n('Les reflets de l’eau'), Pa(gl[0], '#d2e1ff', {o: .08}) + Pa(gl[1], '#d2e1ff', {o: .15}) + (on(o, 'moon') ? Pa(Array.from({length: 13}, (_, i) => rcd(mx - 9 - (i * 37 % 26), EY + 10 + i * 17, 20 + (i * 53 % 34), 2.2)).join(''), '#fff2cc', {o: .3}) : ''));
        }
        const bx = tel ? 96 : 150, by = H - 56;
        if (on(o, 'boat')) svg += pc('barque', i18n('La barque'), lueur(g, bx + 58, by - 24, 44, '#ffd782', .62) + Pa(D('M', bx - 66, by - 11, 'L', bx + 70, by - 13, 'Q', bx + 54, by + 11, bx + 34, by + 11, 'L', bx - 40, by + 11, 'Q', bx - 58, by + 7, bx - 66, by - 11, 'Z'), '#090b14') + sil(bx - 18, by - 6, 46, {c: '#090b14', chapeau: 1}) + sil(bx + 18, by - 6, 40, {c: '#090b14', f: 1}) + St(D('M', bx + 58, by - 12, 'v', -8), '#090b14', 2) + Ci(bx + 58, by - 24, 4, '#ffdf8e'));
        /* pluie, neige ou brume */
        const we = o.weather || '', rw = rnd(77);
        if (we === 'neige') svg += pc('temps', i18n('La neige'), [.55, .9].map((a, k) => Pa(Array.from({length: tel ? 60 : 90}, () => { const s = 1.2 + rw() * 2.2; return eld(rw() * DW, rw() * (EY - 20), s, s); }).join(''), '#ffffff', {o: a - k * .1})).join(''));
        else if (we === 'pluie') svg += pc('temps', i18n('La pluie'), Pa(Array.from({length: tel ? 90 : 150}, () => { const x = rw() * DW, y = rw() * (EY - 30); return D('M', x, y, 'l', -4, 16); }).join(''), 'none', {s: '#cfe0ff', w: 1.3, so: .34, cap: 1}));
        else if (we === 'brume') svg += pc('temps', i18n('La brume'), Array.from({length: 7}, (_, i) => El((i * 173 % DW), EY - 60 - (i * 37 % 70), 190, 34, g.c([[0, '#dfe6f5', .34], [1, '#dfe6f5', 0]]))).join(''));
        /* les noms, sur l'eau */
        const P = placeur(DW, H, 9), mode = o.words || ''; if (on(o, 'boat')) P.prend(bx - 70, by - 58, 160, 72); const PCT = n => fmt(n / tot * 100, n / tot < .1 ? 1 : 0) + ' %';
        if (mode !== 'rien') O.slice().sort((a, b) => b.w - a.w || a.i - b.i).forEach(t => {
            const m = t.x + t.w / 2, s = mode === 'nom' ? t.s : mode === 'pct' ? `${t.s} ${PCT(t.n)}` : `${t.s} ${fmt(t.n, 0)}`, sz = tel ? 20 : 22, c = mix(t.c, '#ffffff', .3), lh = th(sz) + 5; let s2 = s; if (tw(s2, sz) > DW * .62) s2 = cut(s, DW * .62 * Z, rs(sz));
            const w2 = tw(s2, sz) / 2 + 9; for (let k = 0; k < 14; k++) { const l = k % 7, y = EY + 38 + l * lh, tige = D('M', m, EY + 4, 'V', y - lh * .6); if (l && k < 7 && !P.libre(m - 1, EY + 6, 2, y - EY - 6 - lh * .7, 1, 0)) continue; // la tige ne barre pas un autre nom (sauf s'il ne reste plus de place)
                const r = P.put(s2, sz, {c, h: '#030510', ho: .8}, [[m, y], [max(m, w2), y], [min(m, DW - w2), y], [clamp(m + 40, w2, DW - w2), y], [clamp(m - 40, w2, DW - w2), y]]); if (!r) continue;
                if (l) P.prend(m - 1, EY + 6, 2, y - EY - 6 - lh * .7); svg += pc('nom:' + t.s, t.s, (l ? St(tige, t.c, 2, {so: .5}) : '') + r.svg); break; } });
        /* la phrase dans le ciel */
        const ph = str(o.phrase, 90), t1 = av < 1 ? pl(nOn, '{n} fenêtre allumée', '{n} fenêtres allumées') : ph || (par > 1 ? `${pl(tot, '{n} personne', '{n} personnes')}, ${i18n('une fenêtre pour {n} personnes', {n: par})}` : `${pl(tot, '{n} personne', '{n} personnes')}, ${pl(fen, '{n} fenêtre', '{n} fenêtres')}`);
        if (o.phraseOn !== false) { const mw = DW - 52 - (on(o, 'moon') ? 170 : 0), sz = 28, l = plie(t1, mw, sz, 3); svg += pc('phrase', i18n('La phrase dans le ciel'), l.map((s, i) => TX(26, 40 + i * th(sz), s, sz, {a: 'start', f: 1, c: jour ? '#ffffff' : '#fff6dc', h: '#050819', ho: .5})).join('')); }
        const foot = []; if (par > 1) foot.push({k: 'note', text: i18n('Une fenêtre pour {n} personnes ; la dernière fenêtre d’une tour peut en compter moins.', {n: par})}); const au = L.find(t => t.autres); if (au) foot.push({k: 'note', text: i18n('« Autres » réunit les {n} plus petits groupes : dix tours au plus.', {n: au.autres})});
        return {h: H * Z, svg: cadre(g, DW, H, svg), legend: [], foot, desc: i18n('La ligne d’horizon : {t} tours, {n} personnes, une fenêtre allumée par personne.', {t: L.length, n: tot})};
    };
    FROM.ethorizon = async (spec, key) => {
        const D0 = await base(), anc = key[0] === 'a', by = anc ? key.slice(1) : key, L = anc ? ancetres(D0, 'tree').map(x => x[1]) : D0.people.filter(p => bon(D0, p));
        const val = {occ: p => str(p.occ, 40).toLowerCase(), place: p => D0.placeName(p.bp).split(',')[0].trim(), name: p => String(p.l || '').trim().toUpperCase(), first: p => String(p.f || '').trim().split(/[\s-]+/)[0], cent: p => (ok(p.by) && p.by !== null ? siecle(p.by) : '')}[by];
        if (!val) throw new Error(i18n('Choix inconnu.'));
        const m = new Map(); L.forEach(p => { const v = val(p); if (v) m.set(v, (m.get(v) || 0) + 1); });
        if (m.size < 1) throw new Error(i18n('Il n’y a rien à compter : cette information manque dans tes fiches.'));
        let rows = [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'fr')); if (by === 'cent') rows = rows.sort((a, b) => a[0].length - b[0].length || a[0].localeCompare(b[0]));
        const T0 = {occ: 'Les métiers de la famille', place: 'Les villages de la famille', name: 'Les noms de la famille', first: 'Les prénoms de la famille', cent: 'Les siècles de la famille'}[by];
        return {...spec, rows: rows.slice(0, 60).map(([name, n]) => ({name, n: String(n)})), o: {...(spec.o || {}), title: i18n(T0), phrase: ''}};
    };
    /* ═════════ 🤿 La plongée dans le temps : un mètre par année ═════════ */
    const MER = ['#4fe6d2', '#ff7fb0', '#ffb84d', '#b592ff', '#8fd16a', '#7fc4ff', '#ff9b6b', '#f4e06b', '#e59bf0', '#9fe8b0'];
    /** les vies, de la plus récente à la plus ancienne : h, b = la profondeur du décès et celle de la naissance (mètres = années avant la surface) */
    function plongeeCalc(spec) {
        const o = spec.o || {}, A0 = Math.round(optN(o, 'surface', NOWY, 1000, 3000)), L = []; let sans = 0, dev = 0; const vus = new Map();
        rowsOf(spec, 'rows', 2000).forEach(r => {
            const s = str(r.name, 80), n0 = yearOf(r.birth), d0 = yearOf(r.death); if (!s) return; if (n0 === null && d0 === null) { sans++; return; }
            let n = n0, d = d0, q1 = false; if (n === null) { n = d - 60; q1 = true; } if (d === null) { if (n > A0 - 100) d = A0; else { d = n + 60; q1 = true; } } if (d < n) d = n; if (q1) dev++;
            if (n > A0) { sans++; return; } d = min(d, A0); const cl = `${s}|${floor(n)}`; if (vus.has(cl)) return; vus.set(cl, 1);
            L.push({s, n: floor(n), d: floor(d), e: clamp(num(r.events) || 6, 1, 60), nom: str(r.branch, 40) || nomDe(s), h: A0 - floor(d), b: A0 - floor(n), q: q1});
        });
        L.sort((a, b) => a.h - b.h || a.b - b.b || a.s.localeCompare(b.s)); const plus = max(0, L.length - 160); L.length = min(L.length, 160);
        const cnt = new Map(); L.forEach(p => cnt.set(p.s, (cnt.get(p.s) || 0) + 1)); L.forEach(p => { p.k = cnt.get(p.s) > 1 ? `${p.s} ${p.n}` : p.s; });
        /* les couloirs : une vie ne passe pas sur une autre */
        const fin1 = []; L.forEach(p => { let k = fin1.findIndex(x => x + 9 < p.h); if (k < 0) { if (fin1.length < 26) { k = fin1.length; fin1.push(0); } else k = fin1.indexOf(min(...fin1)); } fin1[k] = p.b; p.c = k; });
        return {L, A0, sans, dev, plus, n: fin1.length, FD: L.length ? max(60, Math.ceil(max(...L.map(p => p.b)) + 4)) : 60};
    }
    PC.etplongee = (spec, W, fs) => {
        const o = spec.o || {}, tel = W < 560, DW = tel ? 640 : 1000, tout = o.view === 'all'; debut(W, fs, DW);
        const {L, A0, sans, dev, plus, n: nc, FD} = plongeeCalc(spec); if (!L.length) return empty(W, fs, 'une plongée', 'une ligne par personne, avec une naissance ou un décès.');
        const av = optN(o, 'avance', 1, 0, 1), PM = tout ? clamp(1150 / (FD + 52), 1.6, 4.6) : 4.6, H = tout ? Math.round((FD + 52) * PM) : tel ? 860 : 760, c = min(optN(o, 'depth', 132, 0, 1000), FD - 8) * av, h0 = tout ? -36 : c - H / 2 / PM, Y = d => (d - h0) * PM, t = c / 11, g = encre(spec);
        const k0 = col(o.water, '#0b78a8'), nuit = optN(o, 'dark', 200, 60, 600), cl = o.clear || '', k = cl === 'trouble' ? mix(k0, '#3f6a4a', .55) : cl === 'polaire' ? mix(k0, '#bfe6f2', .42) : k0, clair = cl === 'trouble' ? '#a8c8a0' : '#d8fbff', noir = cl === 'polaire' ? '#04101c' : '#01050f';
        const eau = d => (d < nuit * .31 ? mix(mix(k, clair, .62), k, ss(0, nuit * .31, d)) : d < nuit ? mix(k, mix(k, noir, .84), ss(nuit * .31, nuit, d)) : mix(mix(k, noir, .84), '#00020a', ss(nuit, nuit * 1.5, d)));
        const taille = optN(o, 'size', 100, 40, 200) / 100, gx = tel ? 98 : 112, X0 = gx + (tout ? 26 : tel ? 88 : 190), pas = (DW - X0 - 30) / max(1, nc), PERM = [3, 5, 1, 4, 2, 6, 0], gros = clamp(pas / 82, .34, 1);
        const colX = i => { if (nc === 7) return X0 + (PERM[i] + .5) * pas; let a = 0, f = .5, j = i + 1; while (j) { if (j & 1) a += f; j >>= 1; f /= 2; } return X0 + pas * .5 + (rangs[i] ?? a * nc) * pas; };
        const rangs = nc === 7 ? [] : (() => { const A = Array.from({length: nc}, (_, i) => { let a = 0, f = .5, j = i + 1; while (j) { if (j & 1) a += f; j >>= 1; f /= 2; } return [a, i]; }).sort((a, b) => a[0] - b[0]), R0 = []; A.forEach(([, i], r) => { R0[i] = r; }); return R0; })();
        const CN = parNom(L.map(p => p.nom), MER), one = o.colorBy === 'une' ? col(o.color, '#ff7fb0') : '', kOf = p => one || CN.get(p.nom), voit = L.filter(p => Y(p.b) > -40 && Y(p.h) < H + 60);
        let svg = '';
        svg += pc('fond', i18n('L’eau'), R(0, 0, DW, H, g.v(...Array.from({length: 15}, (_, i) => [i / 14, eau(max(.01, h0 + i / 14 * H / PM))]))));
        const ys = Y(0);
        if (ys > 0) {
            const sx = tout ? DW - 130 : DW * .67, sy0 = tout ? ys * .4 : ys - 190; svg += pc('ciel', i18n('Le ciel'), R(0, 0, DW, ys, g.v([0, '#4aa9e4'], [.7, '#bfe9ff'], [1, '#fff1cf'])) + pc('soleil', i18n('Le soleil'), Ci(sx, sy0, 150, g.c([[0, '#fff0b4', .5], [.3, '#fff0b4', .45], [1, '#fff0b4', 0]])) + Ci(sx, sy0, 34, g.c([[0, '#fffdf0'], [1, '#fff3bd']]))));
            if (on(o, 'boat')) { const bx = tel ? 300 : 500, kb = tout ? min(1, (ys - 10) / 156) : 1, X = v => bx + v * kb, V = v => ys + v * kb; svg += pc('bateau', i18n('Le bateau'), Pa(D('M', X(-80), V(-22), 'L', X(90), V(-22), 'Q', X(72), V(13), X(48), V(14), 'L', X(-44), V(14), 'Q', X(-68), V(6), X(-80), V(-22), 'Z'), g.v([0, '#8f4823'], [1, '#5a2712'])) + R(X(-82), V(-26), 175 * kb, 6 * kb, '#f6e7cf') + R(X(0), V(-150), 5 * kb, 126 * kb, '#4a2512') + Pa(D('M', X(8), V(-148), 'Q', X(92), V(-86), X(82), V(-38), 'L', X(8), V(-38), 'Z'), g.h([0, '#fffaf0'], [1, '#f2e4c8'])) + Pa(D('M', X(-4), V(-138), 'Q', X(-60), V(-80), X(-64), V(-42), 'L', X(-4), V(-42), 'Z'), '#e9d9bd') + sil(X(-38), V(-24), 44 * kb, {f: 1, c: '#2b1a12'})); }
            const v = []; for (let x = 0; x <= DW + 30; x += 26) v.push([x, ys + sin(x * .03 + t) * 4 + sin(x * .011 - t * .7) * 3]); svg += pc('vague', i18n('La surface'), St(douce(v), '#ffffff', 5, {so: .85}));
        }
        /* les rayons du jour */
        if (h0 < 120 && on(o, 'rays')) { const a = .2 * (tout ? 1 : 1 - clamp(h0 / 120, 0, 1)), y1 = Y(120), y0 = max(ys, -200); if (a > .01 && y1 > 0) { let d = ''; const n = tel ? 5 : 8; for (let i = 0; i < n; i++) { const x = 90 + i * 128 + sin(t * .4 + i * 2) * 24, l = 22 + ((i * 37) % 30), e = 120 + i * 14, u = (y0 - ys) / (y1 - ys || 1), sh = b => mi(b, b - e, u); d += D('M', sh(x - l), y0, 'L', sh(x + l), y0, 'L', x + l * 2.4 - e, y1, 'L', x - l * 2.4 - e, y1, 'Z'); } svg += pc('rayons', i18n('Les rayons du jour'), Pa(d, g.v([0, '#e1ffff', a], [1, '#e1ffff', 0]))); } }
        /* les baleines */
        const baleine = (x, y, s, a, c1) => { const X = v => x + v * s, V = v => y + v * s; let r = ''; for (let i = 0; i < 5; i++) r += D('M', X(140 - i * 3), V(14 + i * 4), 'Q', X(80), V(24 + i * 5), X(20), V(30 + i * 2));
            return Pa(D('M', X(150), V(6), 'C', X(146), V(-34), X(86), V(-44), X(30), V(-40), 'C', X(-40), V(-36), X(-90), V(-14), X(-140), V(-10), 'Q', X(-162), V(-34), X(-188), V(-34), 'Q', X(-176), V(-14), X(-164), V(-2), 'Q', X(-180), V(12), X(-184), V(30), 'Q', X(-158), V(22), X(-140), V(2), 'C', X(-80), V(18), X(-30), V(38), X(40), V(42), 'C', X(100), V(44), X(146), V(32), X(150), V(6), 'Z'), c1, {o: a}) + Pa(D('M', X(52), V(32), 'Q', X(34), V(70), X(-4), V(78), 'Q', X(6), V(48), X(22), V(30), 'Z'), c1, {o: a}) + St(r, mix(c1, '#ffffff', .5), 1.6 * s, {so: a * .6}); };
        if (on(o, 'whales')) [['grande', (tel ? 330 : 300) + sin(t * .13) * 50, 96, 1.15, .36, .55, '#02101f'], ['petite', DW - 110, 170, .62, .32, .3, '#5f8fbf']].forEach(([id, x, d, s, a, m, c1]) => { const y = Y(d); if (d < FD - 20 && y > -90 && y < H + 90) svg += pc('baleine:' + id, i18n(id === 'grande' ? 'La grande baleine' : 'La baleine au loin'), baleine(x, y, s, a, mix(eau(d), c1, m))); });
        /* les bancs de poissons */
        const r17 = rnd(17), poisson = (x, y, s, d) => D('M', x + 15 * d * s, y, 'Q', x + 4 * d * s, y - 8 * s, x - 9 * d * s, y - s, 'L', x - 17 * d * s, y - 7 * s, 'L', x - 14 * d * s, y, 'L', x - 17 * d * s, y + 7 * s, 'L', x - 9 * d * s, y + s, 'Q', x + 4 * d * s, y + 8 * s, x + 15 * d * s, y, 'Z');
        if (on(o, 'fish')) [['jaune', .3, 17, '#ffe08a'], ['clair', .76, 31, '#d9f2ff'], ['orange', .56, 52, '#ffb37a'], ['bleu', .86, 74, '#cfe2ff']].forEach(([id, fx, d0, c1], b) => { const di = b % 2 ? -1 : 1, W2 = DW + 100; let d = ''; for (let i = 0; i < 15; i++) { const x = fx * DW + (r17() - .5) * 190, dd = d0 + (r17() - .5) * 13, s = .7 + r17() * .7, y = Y(dd); if (y < -20 || y > H + 20 || (ys > 0 && y < ys + 14)) continue; d += poisson((((x + di * t * (16 + s * 14)) % W2) + W2) % W2 - 50, y + sin(t * 2 + x) * 3, s, di); } svg += pc('poissons:' + id, i18n('Un banc de poissons'), Pa(d, c1, {o: .85 - d0 * .004})); });
        /* le plancton */
        { const r = rnd(18), P = ['', '']; for (let i = 0; i < (tel ? 90 : 160); i++) { const x = r() * DW, d = (tout ? 1 : 0) * r() * FD + (tout ? 0 : h0 + r() * H / PM), s = r(), y = Y(d), e = r(); if (y < max(-5, ys + 8) || d > FD - 1) continue; P[e > .5 ? 1 : 0] += eld(x + sin(t * .5 + d) * 6, y, .9 + s * 1.9, .9 + s * 1.9); } svg += pc('plancton', i18n('Le plancton'), Pa(P[0], '#e1f0ff', {o: .2}) + Pa(P[1], '#e1f0ff', {o: .36})); }
        /* le fond de la mer : la plus ancienne vie */
        const yf = Y(FD), sol = eau(FD), zoneBas = yf < H + 60;
        if (zoneBas) { const v = []; for (let x = 0; x <= DW; x += 40) v.push([x, yf + sin(x * .012) * 9 + sin(x * .041) * 4]); let ro = ''; if (on(o, 'rocks')) [[.09, 46], [.15, 30], [.6, 38], [.93, 52]].forEach(([x, r]) => { ro += D('M', x * DW - r * 1.5, yf + 12, 'A', r * 1.5, r * .86, '0 0 1', x * DW + r * 1.5, yf + 12, 'Z'); });
            const c1 = mix(sol, '#8a7a5a', .34); svg += pc('sol', i18n('Le fond de la mer'), Pa(ro, mix(sol, '#4e4436', .5)) + Pa(douce(v) + D('L', DW, H + 90, 'L', 0, H + 90, 'Z'), g.v([0, c1], [1, mix(c1, '#000000', .45)])));
            if (on(o, 'wreck')) { const ax = DW * .7, a1 = mix('#b06a3c', sol, .22), X = v => ax + v, V = v => yf + 2 + v; svg += pc('amphore', i18n('L’amphore'), `<g transform="rotate(-20 ${q(ax)} ${q(yf + 2)})">` + Pa(D('M', X(-10), V(-58), 'L', X(10), V(-58), 'L', X(8), V(-46), 'Q', X(30), V(-34), X(24), V(-10), 'Q', X(14), V(14), X(0), V(18), 'Q', X(-14), V(14), X(-24), V(-10), 'Q', X(-30), V(-34), X(-8), V(-46), 'Z'), g.h([0, mix(a1, '#ffffff', .16)], [1, mix(a1, '#000000', .35)])) + St(D('M', X(-9), V(-52), 'Q', X(-26), V(-54), X(-22), V(-34), 'M', X(9), V(-52), 'Q', X(26), V(-54), X(22), V(-34)), a1, 5) + '</g>'); } }
        /* les phares du sous-marin */
        const bx = tel ? 150 : 196, by = H / 2 + sin(t * 1.3) * 4, sm = !tout && on(o, 'sub'), ph = sm && on(o, 'lights') && c > 6 ? clamp(.12 + c / 210, 0, 1) : 0, ks = tel ? .72 : 1;
        if (ph) svg += pc('phares', i18n('Les phares'), [[.24, .8], [.13, 1]].map(([w, a]) => Pa(D('M', bx + 48 * ks, by - 8, 'L', DW, by - DW * w, 'L', DW, by + DW * w, 'L', bx + 48 * ks, by + 12, 'Z'), g.h([0, '#fff6cd', .4 * ph * a], [.5, '#fff0be', .16 * ph * a], [1, '#fff0be', 0]))).join(''));
        /* les vies */
        const P = placeur(DW, H), LAB = []; if (!tout) P.prend(DW - (tel ? 216 : 268), 12, tel ? 212 : 262, 112); P.prend(0, 0, gx + 6, H); if (sm) P.prend(bx - 70 * ks, by - 70 * ks, 134 * ks, 134 * ks);
        const bulles = o.shape === 'bulles';
        voit.forEach((p, i) => {
            const s = hash(p.k) % 97, r = (23 + Math.sqrt(p.e) * 3.1) * taille * gros, kc = kOf(p), x = colX(p.c) + sin(s * 4.1) * min(16, pas * .14) + sin(t * .5 + s) * 5, y0 = Y(p.h), y1 = max(Y(p.b), y0 + r * 1.6), fin2 = r * Z < 13; let v = lueur(g, x, y0 + r * .5, r * 2.9, kc, .34);
            if (bulles) { let d = ''; for (let y = y1, j = 0; y > y0 + r * 1.9 && j < 60; j++) { const rr = 3 + 3.4 * abs(sin(j * 1.7 + s)); d += eld(x + sin(j * .8 + t + s) * 7, y, rr, rr); y -= rr * 2 + 5; } v += Pa(d, kc, {o: .42, s: mix(kc, '#ffffff', .6), w: 1.2, so: .85}) + Ci(x, y0 + r, r, g.c([[0, '#ffffff', .8], [.25, mix(kc, '#ffffff', .5), .3], [.8, kc, .34], [1, mix(kc, '#ffffff', .6), .9]], .5, .5, .5, [.36, .32])) + (r * Z > 12 ? TX(x, y0 + r, (prenomDe(p.s)[0] || '') + (nomDe(p.s)[0] || ''), 25 * gros, {w: 800, h: '#000814', ho: .5}) : ''); }
            else {
                const pu = 1 + .07 * sin(t * 2.2 + s), Rr = r * pu, yb = y0 + r * 1.12, nt = fin2 ? 5 : 9, blanc = mix(kc, '#ffffff', .35); let fins = '';
                for (let j = 0; j < nt; j++) { const mid = j === (nt - 1) / 2, f = (j - (nt - 1) / 2) / ((nt - 1) / 2), l = (mid ? 1 : .62 + .3 * abs(sin(j * 2.7 + s))) * (y1 - yb), am = 4 + r * .16, A = []; for (let u = 0; u <= 1.0001; u += .125) A.push([x + f * Rr * .8 * (1 - u * .35) + sin(u * 7 + t * 1.7 + j * 1.3 + s) * am * u * 1.5, yb + l * u]);
                    if (mid) v += St(douce(A), g.v([0, mix(blanc, '#ffffff', .3), .95], [.6, blanc, .7], [1, kc, .75]), 2.5); else fins += douce(A); if (mid) p.bx = A[A.length - 1][0]; }
                v += St(fins, g.v([0, mix(blanc, '#ffffff', .25), .92], [.6, blanc, .5], [1, kc, .03]), 1.6);
                if (!fin2) { let bras = ''; for (let j = 0; j < 4; j++) { const f = (j - 1.5) / 1.5, l = min((y1 - y0) * .5, r * 4.6), A = []; for (let m = 0; m <= 12; m++) { const u = m / 12; A.push([x + f * Rr * .33 + sin(u * 17 + t * 2 + j) * r * .13 * (1 - u * .4) + sin(u * 4 + s + t) * 7 * u, yb + l * u - (m ? 0 : 4)]); } bras += douce(A); } v += St(bras, g.v([0, mix(kc, '#ffffff', .62), .72], [.7, kc, .3], [1, kc, 0]), r * .19); }
                v += lueur(g, p.bx, y1, 11, mix(kc, '#ffffff', .5), .95) + Ci(p.bx, y1, 3, '#ffffff', {o: .9});
                /* la cloche */
                const cx = x, cy = y0 + r, sx = v2 => cx + v2 * pu, sy = v2 => cy + v2 * (2 - pu); let om = ['M', sx(-r), sy(r * .18), 'C', sx(-r * 1.06), sy(-r * .62), sx(-r * .55), sy(-r), sx(0), sy(-r), 'C', sx(r * .55), sy(-r), sx(r * 1.06), sy(-r * .62), sx(r), sy(r * .18)]; for (let j = 0; j < 7; j++) om.push('Q', sx(r - (j + .5) * r * 2 / 7), sy(r * .38), sx(r - (j + 1) * r * 2 / 7), sy(r * .16));
                v += Pa(D(...om, 'Z'), g.c([[0, mix(kc, '#ffffff', .85), .95], [.35, mix(kc, '#ffffff', .3), .74], [.8, kc, .58], [1, mix(kc, '#ffffff', .3), .82]], .5, .45, .72, [.35, .25]), {s: mix(kc, '#ffffff', .7), w: 2, so: .85});
                if (!fin2) { let co = '', an = ''; for (let j = -3; j <= 3; j++) co += D('M', sx(j * r * .05), sy(-r * .96), 'Q', sx(j * r * .32), sy(-r * .6), sx(j * r * .29), sy(r * .16)); [-.42, -.14, .14, .42].forEach(f => { const ex = sx(f * r), ey = sy(-r * .3 + abs(f) * r * .25), a = r * .12, b = r * .2; an += D('M', ex - a * .7, ey + b * .72, 'C', ex - a * 1.5, ey - b * .6, ex - a * .5, ey - b * 1.2, ex, ey - b, 'C', ex + a * .8, ey - b * 1.1, ex + a * 1.4, ey - b * .2, ex + a * .7, ey + b * .72); }); v += St(co, kc, 1.4, {so: .4}) + St(an, mix(kc, '#ffffff', .75), 2.4, {so: .62}); }
            }
            svg += pc('vie:' + p.k, p.s, `${tip(`${p.s} : ${p.n}–${p.d}${p.q ? ' (?)' : ''}`)}${v}`); P.prend(x - r, y0, r * 2, r * 1.5); LAB.push([p, x, y0, r, kc]);
        });
        /* les repères */
        const RP = []; if (on(o, 'photo')) RP.push([1826, i18n('Première photographie')]); String(o.marks || '').split(/[;\n]/).slice(0, 12).forEach(s => { const m = s.match(/^\s*(\d{3,4})\s*[:,.–-]?\s*(.+?)\s*$/); if (m) RP.push([Number(m[1]), m[2].slice(0, 60)]); });
        RP.forEach(([a, s]) => { const y = Y(A0 - a); if (y < 20 || y > H - 20 || A0 - a > FD) return; const sz = tel ? 16 : 17, l = `${a} : ${s}`, w = tw(l, sz); const x = [DW - 14, gx + 14 + w, gx + (DW - gx + w) / 2].find(x1 => P.libre(x1 - w, y - th(sz) - 2, w, th(sz), 2)); if (x) P.prend(x - w, y - th(sz) - 2, w, th(sz) + 4); svg += pc('repere:' + a, l, St(D('M', gx, y, 'H', DW), '#ffffff', 1.4, {so: .5, da: [2, 8]}) + (x ? TX(x, y - th(sz) * .6, l, sz, {a: 'end', w: 600, i: 1, c: '#e8f4ff', h: '#010816', ho: .7}) : '')); });
        if (on(o, 'names')) LAB.forEach(([p, x, y, r, kc]) => { const sz = tel ? 19 : 21, s = p.s + (p.q ? ' ?' : ''), m = {c: mix(kc, '#ffffff', .72), h: '#010816', ho: .78}, two = on(o, 'dates', false), d = two ? th(sz * .84) : 0, V = [[x, y - 12 - d], [x + r + 10, y + r * .7, 'start'], [x - r - 10, y + r * .7, 'end'], [x + r + 10, y + r * 1.5, 'start'], [x - r - 10, y + r * 1.5, 'end'], [x, y + r * 2.4], [x + 30, y - 12 - d], [x - 30, y - 12 - d]];
            let a = P.put(s, sz, m, V); if (!a) a = P.put(prenomDe(p.s), sz, m, V); if (!a) return; svg += pc('nom:' + p.k, p.s, a.svg + (two ? TX(a.x, a.y + d, `${p.n}–${p.d}`, sz * .84, {...m, a: (V.find(z => z[0] === a.x && z[1] === a.y) || [])[2] || 'middle', c: '#cfe8ff'}) : '')); });
        /* le sous-marin et ses deux passagers */
        if (sm) { const X = v => bx + v * ks, V = v => by + v * ks, S = (r, f, m, a = 0, b = 0) => Ci(X(a), V(b), r * ks, f, m); let riv = ''; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; riv += eld(X(12 + cos(a) * 30), V(sin(a) * 30), 1.7 * ks, 1.7 * ks); }
            svg += pc('sousmarin', i18n('Le sous-marin'), El(X(0), V(52), 52 * ks, 11 * ks, '#5b3b08') + R(X(-20), V(-66), 40 * ks, 20 * ks, '#8c5700', {r: 4}) + R(X(-64), V(-9), 16 * ks, 18 * ks, '#8c5700') + El(X(-68), V(0), 6 * ks, 22 * ks, '#8c5700') + S(52, g.c([[0, '#fff0a8'], [.4, '#ffc629'], [1, '#a86a00']], .5, .5, .56, [.32, .28])) + S(32, '#2a1a04', null, 12) + S(27, g.c([[0, '#e9fbff'], [.5, '#7cc7dd'], [1, '#1d5a78']], .5, .5, .7, [.35, .3]), null, 12)
                + g.clip(`<circle cx="${q(X(12))}" cy="${q(V(0))}" r="${r2(27 * ks * Z)}"/>`, sil(X(4), V(40), 54 * ks, {c: '#0d2433'}) + sil(X(24), V(40), 40 * ks, {c: '#0d2433', e: 1})) + St(D('M', X(-7), V(-9), 'A', 21 * ks, 21 * ks, '0 0 1', X(9), V(-20.8)), '#ffffff', 4 * ks, {so: .75}) + Pa(riv, '#fff3c4') + R(X(40), V(-14), 16 * ks, 28 * ks, '#6d7a86', {r: 3}) + El(X(56), V(0), 5 * ks, 13 * ks, '#fffbe0')); }
        /* la règle : mètres et années */
        if (on(o, 'rule')) { let tr = '', tx = ''; const p10 = PM < 2.4 ? 20 : 10; for (let d = max(0, Math.ceil(h0 / 10) * 10); d < h0 + H / PM && d <= FD; d += p10) { const y = Y(d), G = d % 50 === 0; tr += rcd(gx - (G ? 24 : 11), y - 1.2, G ? 24 : 11, 2.4); if (G && y > 22 && y < H - 30) tx += TX(gx - 28, y + 1, i18n('{n} m', {n: d}), tel ? 17.5 : 23, {a: 'end', w: 800}) + TX(gx - 28, y + (tel ? 20 : 24), String(A0 - d), tel ? 16 : 20, {a: 'end', w: 600, c: '#cfe8ff'}); }
            svg += pc('regle', i18n('La règle : mètres et années'), R(0, 0, gx, H, '#010a1a', {o: .42}) + Pa(tr, '#ffffff', {o: .9}) + tx); }
        /* l'année et la profondeur */
        const an = A0 - Math.round(c);
        if (!tout) { const cw = tel ? 206 : 252; svg += pc('cadran', i18n('L’année et la profondeur'), R(DW - cw - 10, 10, cw, 106, '#010c1e', {o: .5, r: 14}) + TX(DW - 24, 46, String(an), tel ? 52 : 62, {a: 'end', w: 800}) + TX(DW - 24, 93, i18n('à {n} m de fond', {n: Math.round(c)}), tel ? 20 : 25, {a: 'end', c: '#d6ecff'}));
            if (on(o, 'phraseOn')) { const v = L.filter(p => p.n <= an && p.d >= an && p.d < A0), s = v.length ? i18n('À cette profondeur : {names}.', {names: v.map(p => prenomDe(p.s)).join(', ')}) : c < 20 ? i18n('Près de la surface, il y a des vivants : ils ne sont pas montrés.') : i18n('Personne de connu ici.'), sz = tel ? 18 : 20, l = plie(s, DW - gx - 40, sz, 2), bh = l.length * th(sz) + 16; svg += pc('phrase', i18n('La phrase'), R(gx, H - bh, DW - gx, bh, '#010a1a', {o: .55}) + l.map((x, i) => TX(gx + 18, H - bh + 8 + (i + .5) * th(sz), x, sz, {a: 'start', w: 600, c: '#e8f4ff'})).join('')); } }
        const foot = []; if (dev) foot.push({k: 'note', text: i18n(dev > 1 ? '« ? » : une date manque pour {n} personnes, une vie de 60 ans est supposée.' : '« ? » : une date manque, une vie de 60 ans est supposée.', {n: dev})}); if (sans) foot.push({k: 'note', text: i18n(sans > 1 ? '{n} personnes sans date ne sont pas dessinées.' : '{n} personne sans date n’est pas dessinée.', {n: sans})}); if (plus) foot.push({k: 'note', text: i18n('Les {n} vies les plus récentes sont dessinées.', {n: 160})});
        return {h: H * Z, svg: cadre(g, DW, H, svg), legend: [], foot, desc: i18n('La plongée dans le temps : {n} vies, un mètre par année, de {a} à {b}.', {n: L.length, a: A0, b: A0 - max(...L.map(p => p.b))})};
    };
    FROM.etplongee = async (spec, key) => {
        const D0 = await base(), nb = new Map(); D0.events.forEach(e => nb.set(e[0], (nb.get(e[0]) || 0) + 1)); let L, titre = i18n('La plongée dans le temps de mes ancêtres');
        const dates = p => ok(p.by) && p.by !== null || ok(p.dy) && p.dy !== null;
        if (key === 'village' || key === 'nom') { const m = new Map(), val = p => (key === 'nom' ? String(p.l || '').trim().toUpperCase() : D0.placeName(p.bp)); D0.people.filter(p => bon(D0, p) && dates(p)).forEach(p => { const v = val(p); if (v) (m.get(v) || m.set(v, []).get(v)).push(p); }); const top = [...m].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))[0]; if (!top) throw new Error(i18n('Il n’y a rien à compter : cette information manque dans tes fiches.')); L = top[1]; titre = i18n('La plongée dans le temps : {name}', {name: top[0].split(',')[0]}); }
        else L = ancetres(D0, key, 9).map(x => x[1]).filter(dates);
        if (!L.length) throw new Error(i18n('Aucun ancêtre avec une date (les personnes vivantes ne sont pas prises).'));
        L = L.sort((a, b) => (b.dy || b.by || 0) - (a.dy || a.by || 0)).slice(0, 160);
        return {...spec, rows: L.map(p => ({name: nm(D0, p), birth: p.by ? String(p.by) : '', death: p.dy ? String(p.dy) : '', events: String((nb.get(p.id) || 0) + 2), branch: ''})), o: {...(spec.o || {}), title: titre}};
    };
    /* ═════════ 🏢 L'immeuble des générations : un étage par génération, une pièce par ménage ═════════ */
    const PAPIER = ['#3f8478', '#a8506b', '#b5762f', '#6f5ba6', '#5f7f3f', '#3f6f9f', '#a05a35', '#7a7a3a', '#8a4f8f', '#4f7f8f'];
    const EMAX = 7, PMAX = 8;
    /** les ménages, les personnes et qui habite où : chez(personne, année) → la pièce de son ménage dès le mariage, avant celle de ses parents, ou null */
    function immeubleCalc(spec) {
        const H = [], parCle = new Map(), kk = s => str(s, 80).toLowerCase(); let dev = 0;
        rowsOf(spec, 'homes', 200).forEach(r => { const s = str(r.name, 80); if (!s || parCle.has(kk(s))) return; const y = yearOf(r.year), h = {s, e: Math.round(clamp(num(r.floor) || 1, 1, 60)), y: y === null ? null : floor(y), c: r.color ? col(r.color, '') : '', gens: []}; parCle.set(kk(s), h); H.push(h); });
        const P = rowsOf(spec, 'rows', 1500).map(r => { const s = str(r.name, 80), n0 = yearOf(r.birth), d0 = yearOf(r.death); if (!s || (n0 === null && d0 === null)) return null; let q1 = false, n = n0, d = d0; if (n === null) { n = d - 60; q1 = true; } if (d === null) { if (n > NOWY - 100) d = 9999; else { d = n + 60; q1 = true; } } if (q1) dev++;
            const p = {s, f: /^(f|femme|feminin|féminin|female|w)/i.test(str(r.sex)), n: floor(n), d: max(floor(n), floor(d)), q: q1, m: parCle.get(kk(r.home)) || null, o: parCle.get(kk(r.of)) || null}; if (p.m) p.m.gens.push(p); if (p.o) (p.o.enf ||= []).push(p); return p; }).filter(Boolean);
        H.forEach(h => { if (h.y === null) { const L = [...(h.enf || [])].map(p => p.n), G = h.gens.map(p => p.n); h.y = L.length ? min(...L) - 1 : G.length ? max(...G) + 25 : null; h.dq = h.y !== null; } const a = h.gens.find(p => !p.f) || h.gens[0]; h.nom = a ? nomDe(a.s) : nomDe(h.s); });
        const cnt = new Map(); P.forEach(p => cnt.set(p.s, (cnt.get(p.s) || 0) + 1)); P.forEach(p => { p.k = cnt.get(p.s) > 1 ? `${p.s} ${p.n}` : p.s; });
        const K = H.filter(h => h.y !== null && (h.gens.length || h.enf)), ets = [...new Set(K.map(h => h.e))].sort((a, b) => a - b).slice(0, EMAX), E = ets.map(e => K.filter(h => h.e === e).slice(0, PMAX)); let hors = K.length - E.reduce((a, L) => a + L.length, 0);
        E.forEach((L, e) => L.forEach((h, i) => { h.et = e; h.i = i; h.nb = L.length; }));
        const vus = new Set(E.flat()), chez = (p, y) => (y < p.n || y > p.d ? null : p.m && vus.has(p.m) && p.m.y <= y ? p.m : p.m && p.m.y <= y ? null : p.o && vus.has(p.o) && p.o.y <= y ? p.o : null);
        const L = E.flat(), ys = L.map(h => h.y), a = ys.length ? min(...ys) : NaN, b = ys.length ? max(...P.filter(p => vus.has(p.m) || vus.has(p.o)).map(p => min(p.d, NOWY)), a + 1) : NaN;
        return {E, L, P, chez, a, b, dev, hors, dq: L.filter(h => h.dq).length};
    }
    PC.etimmeuble = (spec, W, fs) => {
        const o = spec.o || {}, tel = W < 560, DW = tel ? 640 : 1000; debut(W, fs, DW);
        const {E, L, P, chez, a: y0, b: y1, dev, hors, dq} = immeubleCalc(spec); if (!L.length) return empty(W, fs, 'un immeuble', 'des ménages avec un étage, et des personnes avec leurs dates.');
        const occ = y => { const m = new Map(); P.forEach(p => { const h = chez(p, y); if (h) (m.get(h) || m.set(h, []).get(h)).push(p); }); return m; };
        let Y = num(o.__an); if (!ok(Y)) Y = o.at !== '' && o.at !== null && o.at !== undefined ? num(o.at) : NaN;
        if (!ok(Y)) { let best = -1; for (let y = y0; y <= y1; y += max(1, floor((y1 - y0) / 80))) { let n = 0; P.forEach(p => { if (chez(p, y)) n++; }); if (n > best) { best = n; Y = y; } } }
        Y = floor(Y); const O = occ(Y), nE = E.length, forme = ['ferme', 'tour'].includes(o.shape) ? o.shape : '', ferme1 = o.front === 'fermee', plein = o.moment === 'jour', soir = o.moment === 'soir', g = encre(spec);
        const FH = 106, DA = 26, BX = tel ? 92 : 112, BR = DW - (tel ? 12 : 38), SW = tel ? 54 : 74, HT = 224, GY = HT + nE * FH, H = GY + 106, X0 = BX + SW, LR = BR - 14 - X0;
        const lu = col(o.light, '#ffb74a'), mu = col(o.wall, '#d9c6a5'), ci0 = col(o.sky, '#14204a'), ci = plein ? mix(ci0, '#8cc4ee', .86) : soir ? mix(ci0, '#7a4a7a', .4) : ci0, toit = col(o.roof, forme === 'ferme' ? '#8a4a32' : '#5a6b85'), neige = on(o, 'snow'), CP = parNom(L.map(h => h.nom), PAPIER), une = o.paper === 'une' ? col(o.paperColor, '#b5762f') : '', haut = on(o, 'oldTop', false);
        const boite = h => { const et = haut ? nE - 1 - h.et : h.et, w = LR / h.nb; return {x: X0 + h.i * w, y: GY - (et + 1) * FH, w, h: FH - DA, et}; };
        let svg = '';
        svg += pc('fond', i18n('Le ciel'), R(0, 0, DW, H, plein ? g.v([0, mix(ci, '#3f8fd0', .5)], [.7, mix(ci, '#ffffff', .45)], [1, '#f4efe2']) : g.v([0, mix(ci, '#000008', .45)], [.53, ci], [.88, mix(ci, '#ff9a6a', soir ? .6 : .24)], [1, mix(ci, '#ff9a6a', .3)])));
        if (!plein) svg += pc('etoiles', i18n('Les étoiles'), etoiles(8, tel ? 90 : 150, DW, GY * .75));
        if (on(o, 'moon')) { const lx = tel ? 46 : 60; svg += plein ? pc('lune', i18n('Le soleil'), Ci(lx, 84, 120, g.c([[0, '#fff3b8', .8], [.3, '#fff3b8', .4], [1, '#fff3b8', 0]])) + Ci(lx, 84, 34, '#fff6cf')) : pc('lune', i18n('La lune'), Ci(lx, 84, 130, g.c([[0, '#fffae1', .5], [1, '#fffae1', 0]])) + Ci(lx, 84, 34, g.c([[0, '#fffdf0'], [1, '#f3e6bd']])) + `<g fill="#cdbe96" fill-opacity=".45">${[[-10, -10, 8], [12, 8, 6], [-2, 16, 4]].map(([a, b, r]) => `<circle cx="${q(lx + a)}" cy="${q(84 + b)}" r="${r2(r * Z)}"/>`).join('')}</g>`); }
        /* la rue ou le jardin */
        const rue = o.street || '';
        if (rue === '') { let d = ''; [[0, 150, 70], [64, 104, 52], [DW - 62, 130, 70], [DW - 100, 80, 100]].forEach(([x, h, w]) => { d += D('M', x, GY, 'V', GY - h, 'L', x - 5, GY - h, 'L', x + w / 2, GY - h - 34, 'L', x + w + 5, GY - h, 'L', x + w, GY - h, 'V', GY, 'Z'); }); svg += pc('rue', i18n('La rue'), Pa(d, plein ? mix(ci, '#5a6b85', .5) : mix(ci, '#05060f', .55))); }
        else if (rue === 'jardin') { const f1 = plein ? '#4f8a45' : '#16321f', f2 = plein ? '#7ab05a' : '#1f4429'; let s = ''; [[40, 1.05], [DW - 10, .9], [86, .6]].forEach(([x, k]) => { s += R(x - 6 * k, GY - 90 * k, 12 * k, 90 * k, '#3a2616') + [[0, -120, 46], [-28, -96, 34], [28, -98, 34]].map(([a, b, r]) => Ci(x + a * k, GY + b * k, r * k, f1)).join('') + Ci(x - 12 * k, GY - 134 * k, 24 * k, f2, {o: .7}) + (neige ? Pa(eld(x, GY - 156 * k, 30 * k, 9 * k), '#f4f7ff') : ''); }); svg += pc('rue', i18n('Le jardin'), s); }
        svg += pc('terre', i18n('La terre'), R(0, GY, DW, H - GY, g.v([0, '#4b3a2b'], [1, '#1f1712'])) + (neige ? R(0, GY - 5, DW, 10, '#f4f7ff') : ''));
        /* la cave */
        const m0 = mix(mu, '#000000', .45), txCave = str(o.cellar, 60) || i18n('À la cave : ceux qu’on cherche encore');
        if (on(o, 'cave')) { const nt = tel ? 3 : 5; let t = ''; for (let i = 0; i < nt; i++) { const x = BX + 44 + i * 52; t += El(x, GY + 42, 21, 18, g.c([[0, '#7a5230'], [1, '#4a2f19']]), {s: '#8b8f96', w: 2.4}) + El(x, GY + 42, 12, 10, 'none', {s: '#8b8f96', w: 2}) + R(x - 16, GY + 60, 32, 5, '#2a1c12'); }
            const sz = tient(txCave, BR - BX - nt * 52 - 60, 22, 13); svg += pc('cave', i18n('La cave'), R(BX, GY, BR - BX, 78, m0) + R(BX + 12, GY + 8, BR - BX - 24, 58, '#17120f') + t + pc('mot:cave', i18n('Le mot de la cave'), TX(BR - 26, GY + 39, cut(txCave, (BR - BX - nt * 52 - 50) * Z, rs(sz)), sz, {a: 'end', w: 600, i: 1, f: 1, c: '#cbb79a'}))); }
        /* le toit et le grenier */
        const cx = (BX + BR) / 2, bas = HT, nl = O.size, txG = str(o.attic, 60) || i18n('Le grenier : malles et photos'), zi = mix(toit, ci, .3); let toits = '', chem = '';
        const chemX = tel ? [BX + 70] : [BX + 110, BR - 470];
        if (on(o, 'chimneys') && forme !== 'tour') chemX.forEach((x, i) => { const yt = HT - 168 + (forme === 'ferme' ? 30 : 0); let f = ''; if (nl) for (let k = 0; k < 6; k++) { const u = (k + 1) / 7 + i * .05; f += Ci(x + 25 + sin(u * 5 + k + Y * .3) * 10 + u * 40, yt - 22 - u * 60, 7 + u * 15, '#e1e1f0', {o: .26 * (1 - u)}); }
            chem += pc('cheminee:' + (i ? 'droite' : 'gauche'), i18n('Une cheminée'), f + R(x + 6, yt - 18, 9, 14, mix(mu, '#000000', .4)) + R(x + 21, yt - 18, 9, 14, mix(mu, '#000000', .4)) + R(x + 36, yt - 18, 9, 14, mix(mu, '#000000', .4)) + R(x, yt, 50, 86, g.h([0, mix(mu, '#5a3020', .28)], [1, mix(mu, '#3a1c12', .55)])) + R(x - 5, yt - 6, 60, 10, mix(mu, '#000000', .4)) + (neige ? R(x - 5, yt - 11, 60, 7, '#f4f7ff', {r: 3}) : '')); });
        const szG = tient(txG, (BR - BX) * (tel ? .62 : .42), 22, 13);
        if (forme === 'tour') { let ga = ''; for (let x = BX + 6; x < BR; x += 26) ga += D('M', x, HT - 2, 'V', HT - 30); toits = R(BX - 8, HT - 12, BR - BX + 16, 14, zi) + St(ga + D('M', BX, HT - 30, 'H', BR), mix(zi, '#ffffff', .3), 3) + R(cx - 130, HT - 92, 260, 82, mix(mu, '#20202a', .5)) + R(cx - 138, HT - 100, 276, 10, zi) + St(D('M', BR - 60, HT - 30, 'V', HT - 150, 'M', BR - 78, HT - 126, 'H', BR - 42, 'M', BR - 72, HT - 138, 'H', BR - 48), mix(zi, '#ffffff', .25), 3.4) + (neige ? R(cx - 138, HT - 106, 276, 8, '#f4f7ff', {r: 3}) + R(BX - 8, HT - 17, BR - BX + 16, 6, '#f4f7ff', {r: 3}) : ''); }
        else {
            const t1 = forme === 'ferme' ? [[BX - 26, HT + 2], [BX + (BR - BX) * .16, HT - 128], [BR - (BR - BX) * .16, HT - 128], [BR + 26, HT + 2]] : [[BX - 14, HT], [BX + 52, HT - 104], [BR - 52, HT - 104], [BR + 14, HT]], t2 = forme === 'ferme' ? [[BX + 18, HT - 6], [BX + (BR - BX) * .16 + 16, HT - 112], [BR - (BR - BX) * .16 - 16, HT - 112], [BR - 18, HT - 6]] : [[BX + 18, HT - 6], [BX + 68, HT - 88], [BR - 68, HT - 88], [BR - 18, HT - 6]];
            const yh = t2[1][1]; let po = ''; for (let x = BX + 110; x < BR - 90; x += 108) po += D('M', x, HT - 6, 'V', yh);
            toits = Pa(pts(t1) + 'Z', g.h([0, mix(zi, '#ffffff', .12)], [1, mix(zi, '#000000', .22)])) + Pa(pts(t2) + 'Z', '#120e14') + Pa(po, 'none', {s: '#4d3a29', w: 7})
                + R(BX + 150 * (tel ? .7 : 1), HT - 40, 74, 34, '#3a2c20') + R(BX + 150 * (tel ? .7 : 1) - 4, HT - 48, 82, 10, '#4b3827') + R(BX + 150 * (tel ? .7 : 1) + 30, HT - 36, 12, 9, '#8a6a3f') + (tel ? '' : R(BX + 282, HT - 62, 42, 56, '#3a2c20') + R(BX + 288, HT - 56, 30, 38, '#c4a468') + sil(BX + 303, HT - 20, 28, {c: '#6b4d2a', f: 1}))
                + Ci(BR - 160, HT - 22, 15, 'none', {s: '#4b3827', w: 5}) + Ci(BR - 118, HT - 22, 15, 'none', {s: '#4b3827', w: 5}) + St(D('M', BR - 160, HT - 22, 'L', BR - 143, HT - 44, 'L', BR - 118, HT - 22, 'M', BR - 150, HT - 50, 'H', BR - 134), '#4b3827', 4);
            if (neige) { const yt = t1[1][1], xa = t1[1][0], xb = t1[2][0], v = ['M', xa - 6, yt + 6, 'Q', xa + (xb - xa) * .25, yt - 12, (xa + xb) / 2, yt - 6, 'Q', xb - (xb - xa) * .2, yt - 15, xb + 6, yt + 5, 'L', xb + 8, yt + 12]; for (let x = xb - 12; x > xa + 8; x -= 40) v.push('Q', x + 10, yt + 22 + (Math.round(x) % 3) * 3, max(xa, x - 20), yt + 10); toits += Pa(D(...v, 'Z'), '#f4f7ff'); }
        }
        svg += chem + pc('toit', i18n('Le toit et le grenier'), toits + pc('mot:grenier', i18n('Le mot du grenier'), TX(forme === 'tour' ? cx : cx + (tel ? 30 : 60), HT - (forme === 'tour' ? 52 : tel ? 66 : 40), cut(txG, (BR - BX) * (forme === 'tour' ? .5 : .66) * Z, rs(szG)), forme === 'tour' ? tient(txG, 244, 20, 11) : szG, {w: 600, i: 1, f: 1, c: '#d9c39c'})));
        /* les murs */
        let pier = ''; if (forme === 'ferme') { const r = rnd(6); for (let i = 0; i < 46; i++) { const s = r() < .5; pier += rcd(s ? BX + 1 + r() * 4 : BR - 13 + r() * 4, HT + 6 + r() * (GY - HT - 20), 7 + r() * 3, 5 + r() * 6); } }
        svg += pc('murs', i18n('Les murs'), R(BX, HT, BR - BX, GY - HT, mu) + R(BX, HT, 14, GY - HT, g.h([0, mix(mu, '#ffffff', .35)], [1, mix(mu, '#3a2a1a', .25)])) + R(BR - 14, HT, 14, GY - HT, g.h([0, mix(mu, '#3a2a1a', .35)], [1, mix(mu, '#3a2a1a', .1)])) + Pa(pier, mix(mu, '#5a4632', .45)));
        /* l'escalier : allumé à un étage où quelqu'un vit */
        for (let e = 0; e < nE; e++) { const y = GY - (e + 1) * FH, hs = E[haut ? nE - 1 - e : e], lit = hs.some(h => O.has(h)), w = SW - 20, st = w / 8; let ma = ''; for (let k = 0; k < 8; k++) { const u = e % 2 ? 7 - k : k; ma += rcd(BX + 14 + u * st, y + FH - DA - (k + 1) * 9.4, st + .3, (k + 1) * 9.4); }
            svg += pc('escalier:' + hs[0].e, i18n('L’escalier'), R(BX + 14, y, w, FH - DA, lit ? mix('#6a4c28', lu, .24) : plein ? '#6a5f58' : '#15131c') + (lit ? R(BX + 14, y, w, FH - DA, g.c([[0, lu, .85], [1, lu, 0]], .5, .2, .7)) : '') + Pa(ma, mix(mu, '#2a1a10', lit ? .35 : plein ? .4 : .72)) + St(D('M', BX + 14 + (e % 2 ? w - 2 : 2), y + FH - DA - 28, 'L', BX + 14 + (e % 2 ? 4 : w - 4), y + 4), '#241a12', 2.4) + R(BX + 14, y + FH - DA, w, DA, mix(mu, '#3a2a1a', .2))); }
        /* les pièces */
        L.forEach(h => {
            const b = boite(h), G = (O.get(h) || []).slice().sort((p, r) => p.n - r.n || p.k.localeCompare(r.k)), lit = G.length > 0, x = b.x + 4, w = b.w - 8, y = b.y, hh = b.h, cc = une || h.c || CP.get(h.nom), f = y + hh; let s = '';
            const qui = G.map(p => [p, Y - p.n]), dit = lit ? qui.map(([p, a]) => `${prenomDe(p.s)}${p.q ? ' (?)' : ''}, ${pl(a, '{n} an', '{n} ans')}`).join(' ; ') : i18n(Y < h.y ? 'La pièce les attend.' : 'La pièce est éteinte.');
            const corps = (px, haut1, p, a, fy = f) => (a < 2 ? Pa(D('M', px - 13, fy - 9, 'A', 13, 11, '0 0 0', px + 13, fy - 9, 'Z') + rcd(px - 15, fy - 12, 30, 4) + eld(px + 7, fy - 15, 5, 5), '#1c0f08') : sil(px, fy, a > 72 ? haut1 * .93 : haut1, {f: p.f, e: a < 13, c: '#1c0f08', canne: a > 72})), stat = (p, a) => (a < 18 ? 24 + a / 18 * 35 : p.f ? 58 : 62);
            if (ferme1) { /* la façade fermée : des fenêtres, et ceux qui sont là derrière */
                const n = max(1, min(5, floor(w / 74))), pw = w / n; s += R(x - 4, y, w + 8, hh, mix(mu, plein ? '#ffffff' : '#1a1a2a', plein ? .08 : .3)); for (let i = 0; i < n; i++) { const fx = x + pw * (i + .5) - 19, fy = y + 12, mine = qui.filter((_, k) => k % n === i).slice(0, 2);
                    s += R(fx - 13, fy, 11, 56, mix(cc, '#2a1a10', lit ? .2 : .45)) + R(fx + 40, fy, 11, 56, mix(cc, '#2a1a10', lit ? .2 : .45)) + R(fx - 2, fy - 2, 42, 60, mix(mu, '#ffffff', .4)) + g.clip(`<rect x="${q(fx)}" y="${q(fy)}" width="${q(38)}" height="${q(56)}"/>`, R(fx, fy, 38, 56, lit ? g.c([[0, mix(lu, '#ffffff', .55)], [1, mix(lu, cc, .25)]], .5, .25, .8) : plein ? '#9fc0d6' : mix(ci, '#05060f', .4)) + mine.map(([p, a], k) => pc('personne:' + p.k, p.s, tip(`${p.s}${p.q ? ' (?)' : ''}, ${pl(a, '{n} an', '{n} ans')}`) + corps(fx + 19 + (mine.length > 1 ? (k ? 9 : -9) : 0), stat(p, a), p, a, fy + 60))).join('')) + St(D('M', fx + 19, fy, 'v', 56, 'M', fx, fy + 26, 'h', 38), mix(mu, '#ffffff', .4), 2.4) + (neige ? R(fx - 5, fy + 56, 48, 5, '#f4f7ff', {r: 2}) : R(fx - 5, fy + 56, 48, 4, mix(mu, '#000000', .25))); } }
            else {
                s += R(x, y, w, hh, lit ? mix(cc, lu, .46) : plein ? mix(cc, '#c9c4bd', .55) : mix(cc, '#0a0a18', .86)); let mt = ''; const tr = {s: mix(cc, '#ffffff', .6), w: 2, so: lit ? .26 : .09};
                if (h.i % 3 === 0) { for (let k = 8; k < w; k += 15) mt += D('M', x + k, y, 'v', hh); s += Pa(mt, 'none', tr); } else if (h.i % 3 === 1) { for (let a = 9; a < w - 12; a += 20) for (let k = 9, j = 0; k < hh; k += 18, j++) mt += eld(x + a + (j % 2 ? 10 : 0), y + k, 2.6, 2.6); s += Pa(mt, tr.s, {o: tr.so}); } else { for (let a = -hh; a < w; a += 19) mt += D('M', x + max(0, a), y + max(0, -a), 'L', x + min(w, a + hh), y + min(hh, w - a), 'M', x + min(w, a + hh), y + max(0, a + hh - w), 'L', x + max(0, a), y + min(hh, a + hh)); s += Pa(mt, 'none', tr); }
                /* la fenêtre sur la nuit */
                const fx = x + w * .1, fw = min(34, w * .17), ca = lit ? mix(mu, '#ffffff', .3) : plein ? '#e8e2d6' : mix(mu, '#000010', .65); s += R(fx, y + 16, fw, 38, plein ? '#a9d3ef' : lit ? mix(ci, '#2f4a8a', .35) : mix(ci, '#000000', .3), {s: ca, w: 3}) + St(D('M', fx + fw / 2, y + 16, 'v', 38, 'M', fx, y + 35, 'h', fw), ca, 2.4);
                if (lit) s += R(x, y, w, hh, g.c([[0, mix(lu, '#ffffff', .72), .95], [.2, mix(lu, '#ffffff', .25), .72], [.6, lu, .3], [1, lu, 0]], .48, .2, .72));
                /* un meuble par pièce : table, lit, cheminée ou armoire */
                const c1 = lit ? '#4a2a14' : plein ? '#8a7a68' : '#7878a0', mo1 = lit || plein ? null : {o: .17}, B = (a, bb, l, t, cc1 = c1, m = mo1) => R(x + a, f - bb, l, t, cc1, m), k = (h.et * 2 + h.i * 3) % 4;
                if (k === 0) s += B(w * .66, 36, w * .24, 4) + B(w * .68, 33, 4, 33) + B(w * .87, 33, 4, 33) + B(w * .6, 46, 4, 46) + B(w * .6, 24, w * .07, 4) + B(w * .655, 24, 4, 24); else if (k === 1) s += B(w * .62, 20, w * .32, 12) + B(w * .92, 42, 5, 42) + B(w * .61, 30, 5, 30) + El(x + w * .87, f - 24, w * .045, 7, c1, mo1);
                else if (k === 2) { const mx = x + w * .8; s += Pa(D('M', x + w * .68, f, 'V', f - 48, 'H', x + w * .92, 'V', f, 'H', x + w * .87, 'V', f - 32, 'H', x + w * .73, 'V', f, 'Z'), c1, mo1) + B(w * .66, 53, w * .28, 6) + R(x + w * .73, f - 32, w * .14, 32, lit ? '#1c0d06' : '#000000', {o: lit ? .8 : .3}) + (lit ? lueur(g, mx, f - 10, 34, '#ff9a3c', .7) + Pa(D('M', mx - w * .045, f, 'Q', mx - w * .035, f - 22, mx, f - 30, 'Q', mx + w * .045, f - 18, mx + w * .045, f, 'Z'), '#ff8a2c') + El(mx, f - 6, w * .022, 7, '#ffe28a') : ''); }
                else s += B(w * .72, 64, w * .2, 64) + R(x + w * .74, f - 58, w * .07, 24, '#fff0d2', {o: lit ? .28 : .08}) + R(x + w * .83, f - 58, w * .07, 24, '#fff0d2', {o: lit ? .28 : .08});
                if (lit) { const lx = x + w * .48; s += St(D('M', lx, y, 'v', 11), '#33200f', 2) + Pa(D('M', lx - 13, y + 20, 'L', lx - 5, y + 10, 'L', lx + 5, y + 10, 'L', lx + 13, y + 20, 'Z'), '#6a4218') + El(lx, y + 21, 9, 4.5, '#fff8e2');
                    const a0 = x + max(w * .2, fw + w * .06), a1 = x + w * .7, n = G.length; qui.forEach(([p, a], i) => { const px = n === 1 ? (a0 + a1) / 2 : mi(a0, a1, i / (n - 1)); s += pc('personne:' + p.k, p.s, tip(`${p.s}${p.q ? ' (?)' : ''}, ${pl(a, '{n} an', '{n} ans')}`) + corps(px, stat(p, a), p, a)); }); }
                s = g.clip(`<rect x="${q(x)}" y="${q(y)}" width="${q(w)}" height="${q(hh)}"/>`, s);
            }
            const dal = R(b.x, f, b.w, DA, mix(mu, '#2a1a10', .16)) + R(b.x, f, b.w, 2.5, '#3c230f', {o: .35}); let mot = '';
            if (on(o, 'names')) { const V = [h.gens.length > 1 ? h.gens.slice(0, 2).sort((p, r) => p.f - r.f).map(p => prenomDe(p.s)).join(` ${i18n('et')} `) : '', h.s.length < 34 ? h.s : '', i18n('Famille {name}', {name: h.nom}), h.nom].filter(Boolean), sz = tel ? 17 : 20, t = V.find(v => tw(v, sz) < b.w - 4) || cut(h.nom, (b.w - 4) * Z, rs(sz)); mot = pc('nom:' + h.s, h.s, TX(b.x + b.w / 2, f + DA / 2 + 1, t, sz, {c: lit ? '#2c1608' : mix(mu, '#2c1608', plein ? .8 : .62)})); }
            svg += pc('piece:' + h.s, h.s, tip(`${h.s} (${h.dq ? '≈ ' : ''}${h.y}). ${Y} : ${dit}`) + s + dal) + mot;
        });
        /* la neige qui tombe */
        if (neige) { const r = rnd(4), d = ['', '']; for (let i = 0; i < (tel ? 80 : 140); i++) { const x = r() * DW, y = (r() * GY + (Y - y0) * 9 * (.5 + r())) % GY, s = 1.2 + r() * 2.4; if (x > BX - 6 && x < BR + 6 && y > HT - 112) continue; d[i % 2] += eld(x, y, s, s); } svg += pc('neige', i18n('La neige'), Pa(d[0], '#ffffff', {o: .6}) + Pa(d[1], '#ffffff', {o: .95})); }
        /* les étages : la naissance moyenne des couples */
        if (on(o, 'floors')) E.forEach(Lh => { const A = Lh.flatMap(h => h.gens.map(p => p.n)); if (!A.length) return; const v = Math.round(A.reduce((a, b) => a + b, 0) / A.length / 5) * 5, y = boite(Lh[0]).y, m = {a: 'end', h: plein ? '#ffffff' : mix(ci, '#000010', .5), ho: plein ? .7 : .8}; svg += pc('etage:' + Lh[0].e, i18n('Étage {n}', {n: Lh[0].e}), TX(BX - 10, y + 32, i18n('nés vers'), tel ? 16 : 20, {...m, w: 600, c: plein ? '#33405e' : '#cfd6ee'}) + TX(BX - 10, y + 56, String(v), tel ? 20 : 23, {...m, w: 800, c: plein ? '#1c2740' : '#ffffff'})); });
        const np = [...O.values()].reduce((a, x) => a + x.length, 0);
        svg += pc('annee', i18n('L’année'), TX(DW - 24, 42, String(Y), 58, {a: 'end', w: 800, h: plein ? '#33507a' : mix(ci, '#000010', .5), ho: .6}) + TX(DW - 24, 82, pl(np, '{n} personne', '{n} personnes') + ', ' + i18n(nl > 1 ? '{n} pièces allumées sur {t}' : '{n} pièce allumée sur {t}', {n: nl, t: L.length}), tel ? 17 : 19, {a: 'end', w: 600, c: plein ? '#ffffff' : '#dfe5f7', h: plein ? '#33507a' : mix(ci, '#000010', .5), ho: .6}));
        const foot = []; if (dev) foot.push({k: 'note', text: i18n(dev > 1 ? '« ? » : une date manque pour {n} personnes, une vie de 60 ans est supposée.' : '« ? » : une date manque, une vie de 60 ans est supposée.', {n: dev})}); if (dq) foot.push({k: 'note', text: i18n(dq > 1 ? '{n} mariages sans date : la pièce s’ouvre un an avant le premier enfant connu.' : '{n} mariage sans date : la pièce s’ouvre un an avant le premier enfant connu.', {n: dq})}); if (hors > 0) foot.push({k: 'note', text: i18n(hors > 1 ? '{n} ménages ne tiennent pas : sept étages et huit pièces par étage au plus.' : '{n} ménage ne tient pas : sept étages et huit pièces par étage au plus.', {n: hors})});
        return {h: H * Z, svg: cadre(g, DW, H, svg), legend: [], foot, desc: i18n('L’immeuble des générations en {y} : {n} personnes, {p} pièces allumées sur {t}.', {y: Y, n: np, p: nl, t: L.length})};
    };
    FROM.etimmeuble = async (spec, key) => {
        const D0 = await base(), homes = [], rows = [], vus = new Set(), an = new Map(); D0.couples.forEach(([a, b, y]) => { const k = [a, b].sort((x, z) => x - z).join('-'); if (y && (!an.has(k) || an.get(k) > y)) an.set(k, y); });
        const enfants = (a, b) => [...new Set([...(a ? D0.kids.get(a.id) || [] : []), ...(b ? D0.kids.get(b.id) || [] : [])])].map(id => D0.byId.get(id)).filter(p => p && (!a || p.fa === a.id || p.mo === a.id) && (!b || p.fa === b.id || p.mo === b.id));
        const noms = new Set(), menage = (a, b, et) => { const V = [a, b].filter(p => bon(D0, p)); if (!V.length) return ''; let s = V.map(p => nm(D0, p)).join(` ${i18n('et')} `); const y = a && b ? an.get([a.id, b.id].sort((x, z) => x - z).join('-')) : null; if (noms.has(s.toLowerCase())) s = `${s} (${y || V[0].by || noms.size})`; noms.add(s.toLowerCase()); homes.push({name: s, floor: String(et), year: y ? String(y) : '', color: ''}); return s; };
        const lien = new Map(), pers = p => { if (!bon(D0, p) || (!p.by && !p.dy)) return null; let r = lien.get(p.id); if (!r) { r = {name: nm(D0, p), sex: p.g === 'f' ? 'f' : p.g === 'm' ? 'h' : '', birth: p.by ? String(p.by) : '', death: p.dy ? String(p.dy) : '', of: '', home: ''}; lien.set(p.id, r); rows.push(r); } return r; };
        const pose = (a, b, et) => { const s = menage(a, b, et); if (!s) return; [a, b].forEach(p => { const r = p && pers(p); if (r) r.home = s; }); enfants(a, b).forEach(p => { const r = pers(p); if (r) r.of = s; }); };
        if (key === 'desc') {
            const S = ancetres(D0, 'tree', 9).filter(([s]) => s > 1 && (s & (s - 1)) === 0); const top = S[min(S.length - 1, 4)]; if (!top) throw new Error(i18n('Aucun ancêtre avec une date (les personnes vivantes ne sont pas prises).'));
            let L = [top[1]]; for (let et = 1; et <= 5 && L.length; et++) { const N = []; L.slice(0, 6).forEach(p => { const C = D0.couples.filter(c => c[0] === p.id || c[1] === p.id).map(c => D0.byId.get(c[0] === p.id ? c[1] : c[0])); const K0 = D0.kids.get(p.id) || [], co = C[0] || K0.map(id => D0.byId.get(id)).map(k => k && D0.byId.get(k.fa === p.id ? k.mo : k.fa)).find(Boolean) || null; if (!co && !K0.length) return; if (vus.has(p.id)) return; vus.add(p.id); pose(p, co, et); enfants(p, co).forEach(k => N.push(k)); }); L = N; }
        } else {
            const M = sosaOf(D0, rootOf(D0), 6), n = key === 'fa' || key === 'mo' ? 4 : 4, base1 = key === 'fa' ? 2 : key === 'mo' ? 3 : 1, lv = []; let cur = [base1]; for (let i = 0; i < n; i++) { lv.push(cur); cur = cur.flatMap(s => [2 * s, 2 * s + 1]); }
            lv.reverse().forEach((S, i) => S.forEach(s => { const a = M.get(2 * s), b = M.get(2 * s + 1); if ((a || b) && !vus.has(`${a?.id}-${b?.id}`)) { vus.add(`${a?.id}-${b?.id}`); pose(a, b, i + 1); } }));
        }
        if (!homes.length || !rows.length) throw new Error(i18n('Aucun ancêtre avec une date (les personnes vivantes ne sont pas prises).'));
        return {...spec, homes, rows, o: {...(spec.o || {}), title: i18n('L’immeuble de mes ancêtres'), at: ''}};
    };
    /* ═════════ 🚂 Le train de la fratrie (un habillage d'« Âges comparés d'une fratrie ») : un wagon par enfant, long comme sa vie ═════════ */
    const WAGONS = ['#b5404b', '#2f6fa8', '#d18b22', '#7a55a8', '#2f8f83', '#c2623a', '#4d6fd0', '#a14f86', '#6f8a35', '#8a5a3a'], WMAX = 14;
    function trainCalc(spec) {
        const L = []; let sans = 0, dev = 0; const cnt = new Map();
        rowsOf(spec, 'rows', 200).forEach(r => { const s = str(r.name, 60), a = yearOf(r.birth), b = yearOf(r.death); if (!s) return; if (a === null) { sans++; return; } const n = floor(a), vif = b === null && (/^(1|oui|yes|true|vivant|vivante)$/i.test(str(r.living)) || n > NOWY - 100); let d = b === null ? (vif ? NOWY : n + 60) : max(n, floor(b)); const qq = b === null && !vif; if (qq) dev++;
            cnt.set(s, (cnt.get(s) || 0) + 1); L.push({s, n, d, vif, q: qq, f: /^(f|femme|feminin|féminin|female|w)/i.test(str(r.sex)), g: /^(h|m|homme|masculin|male|garçon)/i.test(str(r.sex)), kids: max(0, Math.round(num(r.children) || 0)), note: str(r.note, 120)}); });
        L.sort((a, b) => a.n - b.n || a.s.localeCompare(b.s)); const plus = max(0, L.length - WMAX); L.length = min(L.length, WMAX); L.forEach((v, i) => { v.i = i; v.k = cnt.get(v.s) > 1 ? `${v.s} ${v.n}` : v.s; });
        const A0 = L.length ? min(...L.map(v => v.n)) - 1 : NaN, A1 = L.length ? max(...L.map(v => v.d)) + 1 : NaN;
        return {L, A0, A1, sans, dev, plus, ans: L.reduce((a, v) => a + v.d - v.n, 0)};
    }
    const PAYS = {matin: {c: ['#5fb2e8', '#bfe3f5', '#fdf0cf'], s: '#fff6d0', m: ['#8fb3cf', '#7fa77a', '#6d9a4b', '#86b04f'], r: '#4c7a35', e: 0}, soir: {c: ['#1d2358', '#8a4b80', '#ffa35e'], s: '#ffd18a', m: ['#4c3f78', '#3f3a5e', '#34334e', '#2c2f45'], r: '#20233a', e: 1}, neige: {c: ['#8fa9c6', '#c9d8e6', '#f3f1ec'], s: '#ffffff', m: ['#aabfd3', '#c3d1de', '#dbe5ee', '#f2f6fa'], r: '#ffffff', e: .25}};
    PC.train = (spec, W, fs) => {
        const o = spec.o || {}, tel = W < 560, DW = tel ? 760 : 1000, H = tel ? 640 : 600, dy = H - 600, RY = 446 + dy; debut(W, fs, DW);
        const {L: V, A0, A1, sans, dev, plus, ans} = trainCalc(spec); if (!V.length) return empty(W, fs, 'un train', 'une ligne par enfant, avec son année de naissance.');
        const P = PAYS[o.scenery] || PAYS.matin, neige = o.scenery === 'neige', soir = P.e === 1, lum = P.e, g = encre(spec), LX = DW - 1000, X0 = 690 + LX, cL = col(o.trainColor, '#1d6b45');
        const AF = A1 + 8, Y0 = num(o.__an), Yr = ok(Y0) ? Y0 : o.trainYear !== '' && o.trainYear !== null && o.trainYear !== undefined && ok(num(o.trainYear)) ? num(o.trainYear) : AF, an = clamp(Yr, A0, AF), ter = an >= A1 ? ss(A1, A1 + 6, an) : 0, plein = an >= A1, sc = (min(an, A1) - A0) * 48 + (plein ? 200 * ter : 0), t = an * .19;
        /* la longueur des wagons : les années vécues (ou le nombre d'enfants) */
        const parK = o.carLen === 'enfants', val = v => (parK ? v.kids : v.d - v.n), somme = V.reduce((a, v) => a + val(v), 0) || 1, wm = min(28, (X0 - 26) / V.length - 13), K = min(parK ? 34 : 2.9, (X0 - 26 - V.length * (13 + (parK ? wm : 0))) / somme);
        V.forEach(v => { v.w = max(wm, parK ? wm + val(v) * K : val(v) * K); v.c = o.carColors === 'sexe' ? (v.f ? '#b5486a' : v.g ? '#2f6fa8' : '#6b7480') : o.carColors === 'une' ? col(o.carColor, '#b5404b') : WAGONS[v.i % 10]; });
        { const tot = V.reduce((a, v) => a + v.w + 13, 0), lim = X0 - 20; if (tot > lim) { const k = lim / tot; V.forEach(v => { v.w = (v.w + 13) * k - 13; }); } }
        /* où est chaque wagon cette année-là : il s'accroche à la naissance, il ralentit puis s'arrête au décès ; tout se calcule sans l'image d'avant */
        const poids = (v, y) => (y < v.n ? 0 : v.vif || y < v.d ? ss(v.n - .001, v.n + 1.6, y) : 1 - ss(v.d, v.d + 1.6, y)), place = y => { let x = X0; const m = new Map(); V.forEach(v => { x -= (v.w + 13) * poids(v, y); m.set(v, x); }); return m; };
        const M = place(an); let xf = X0; V.forEach(v => { xf -= v.w + 13; if (plein) { v.x = xf - (1 - ter) * (X0 + 60); v.y = 0; v.la = 0; v.vu = true; return; }
            if (an < v.n) { v.vu = false; return; } if (v.vif || an < v.d) { const u = ss(v.n - .001, v.n + 1.6, an); v.x = M.get(v) - (1 - u) * (M.get(v) + v.w + 40); v.y = 0; v.la = 0; v.vu = true; return; }
            const k = an - v.d; v.x = place(v.d - .01).get(v) - 4 * k - 1.9 * k * k; v.y = 44 * (1 - Math.exp(-k * .42)); v.la = 1; v.vu = v.x > -v.w - 40; });
        const hh = k => { const x = sin(k * 127.1) * 43758.5453; return x - floor(x); };
        let svg = '';
        /* le ciel, le soleil, les nuages */
        svg += pc('fond', i18n('Le ciel'), R(0, 0, DW, RY, g.v([0, P.c[0]], [.5, P.c[1]], [.8, P.c[2]], [1, P.c[2]])));
        if (soir) svg += pc('etoiles', i18n('Les étoiles'), etoiles(2, 90, DW, 200));
        const sx = tel ? 190 : 250, sy = (soir ? 268 : 112) + dy; svg += pc('soleil', i18n('Le soleil'), Ci(sx, sy, 190, g.c([[0, P.s, .8], [.2, P.s, .44], [1, P.s, 0]])) + Ci(sx, sy, 36, g.c([[0, '#ffffff'], [1, P.s]])));
        { let nu = ''; const k0 = floor(sc * .03 / 300) - 1; for (let k = k0; k < k0 + (tel ? 5 : 6); k++) { const x = k * 300 - sc * .03 + hh(k) * 160, y = 62 + hh(k + 9) * 96 + dy * .5; [[0, 0, 46], [42, -12, 34], [-40, 4, 30], [78, 5, 25]].forEach(([a, b, r]) => { if (x + a + r * 1.3 > 0 && x + a - r * 1.3 < DW) nu += El(x + a, y + b, r * 1.25, r * .52, soir ? '#ffbeaa' : '#ffffff', {o: soir ? .28 : .7}); }); } svg += pc('nuages', i18n('Les nuages'), nu); }
        /* les vieux volcans, les collines, le village, les arbres */
        const YH = 350 + dy, vol = [], ne = []; { const k0 = floor(sc * .05 / 260) - 1; for (let k = k0; k < k0 + 6; k++) { const x = k * 260 - sc * .05 + hh(k * 3) * 110, w = 130 + hh(k + 4) * 110, h = 70 + hh(k + 7) * 72; vol.push(D('M', x - w, YH + 2, 'Q', x - w * .34, YH - h * .72, x - w * .12, YH - h, 'Q', x, YH - h + 9, x + w * .12, YH - h, 'Q', x + w * .34, YH - h * .72, x + w, YH + 2, 'Z')); ne.push(D('M', x - w * .27, YH - h * .8, 'Q', x - w * .18, YH - h * .94, x - w * .12, YH - h, 'Q', x, YH - h + 9, x + w * .12, YH - h, 'Q', x + w * .18, YH - h * .94, x + w * .27, YH - h * .8, 'Q', x, YH - h * .66, x - w * .27, YH - h * .8, 'Z')); } }
        svg += pc('montagnes', i18n('Les montagnes'), Pa(vol.join(''), P.m[0]) + (neige ? Pa(ne.join(''), '#ffffff', {o: .75}) : ''));
        const lg = (v, y, a, c, am) => { const A = []; for (let x = -30; x <= DW + 30; x += 30) { const u = x + sc * v; A.push([x, y + sin(u * a) * am + sin(u * a * 2.7 + 1) * am * .4]); } return Pa(douce(A) + D('L', DW + 30, RY + 10, 'L', -30, RY + 10, 'Z'), c); };
        { let ar = '', ma = ''; const k0 = floor(sc * .12 / 64) - 1, f1 = mix(P.m[1], soir ? '#10121f' : '#1f4a24', neige ? .42 : .4); let df = ''; for (let k = k0; k < k0 + (tel ? 14 : 18); k++) { const x = k * 64 - sc * .12 + hh(k) * 40, y = 342 + dy + sin((x + sc * .12) * .006) * 15; if (x < -40 || x > DW + 40) continue; if (hh(k + 31) < .26) ma += R(x - 14, y - 20, 28, 22, mix(P.m[1], soir ? '#1a1c33' : '#fff4e0', .75)) + Pa(D('M', x - 18, y - 19, 'L', x, y - 35, 'L', x + 18, y - 19, 'Z'), neige ? '#f7fafc' : soir ? '#251f38' : '#b4553c') + R(x - 4, y - 13, 7, 8, lum ? '#ffcf6e' : '#5e7c8c'); else df += eld(x, y - 9, 8 + hh(k) * 7, 13 + hh(k + 2) * 8); }
            ar = Pa(df, f1); svg += pc('colline:loin', i18n('Les collines au loin'), lg(.12, 338 + dy, .006, P.m[1], 15) + ar) + pc('village', i18n('Le village'), ma); }
        { let tr = '', fe = '', cl1 = ''; const k0 = floor(sc * .32 / 120) - 1; for (let k = k0; k < k0 + (tel ? 9 : 11); k++) { const x = k * 120 - sc * .32 + hh(k + 50) * 80, y = 392 + dy + sin((x + sc * .32) * .009) * 13, r = 17 + hh(k + 3) * 15; if (x < -50 || x > DW + 50) continue; tr += rcd(x - 3, y - 12, 6, 20); [[0, -r, 1], [-r * .6, -r * .55, .75], [r * .6, -r * .6, .72]].forEach(([a, b, s]) => { fe += eld(x + a, y + b - 8, r * s, r * s); }); cl1 += eld(x - r * .2, y - r - 14, r * .62, r * .62); }
            svg += pc('colline:pres', i18n('Les prés'), lg(.32, 386 + dy, .009, P.m[2], 13)) + pc('arbres', i18n('Les arbres'), Pa(tr, mix(P.m[2], '#2a1a0c', .7)) + Pa(fe, mix(P.m[2], soir ? '#0c0e1a' : '#17421e', neige ? .3 : .5)) + Pa(cl1, neige ? '#ffffff' : mix(P.m[2], '#ffffff', .5), {o: neige ? .85 : .35})); }
        /* le talus et la voie */
        { let ca = ['', ''], tv = ''; const k0 = floor(sc / 13) - 1; for (let k = k0; k < sc / 13 + DW / 13 + 1; k += 1) ca[hh(k) > .5 ? 1 : 0] += eld(k * 13 - sc + hh(k) * 9, RY + 7 + hh(k + 5) * 16, 2 + hh(k + 8) * 3.4, 2 + hh(k + 8) * 3.4); for (let k = floor(sc / 34) - 1; k < sc / 34 + DW / 34 + 1; k++) tv += rcd(k * 34 - sc, RY + 2, 20, 7);
            svg += pc('talus', i18n('Le talus'), R(0, RY - 8, DW, H - RY + 8, g.v([0, P.m[3]], [.35, mix(P.m[3], P.r, .5)], [1, P.r]))) + pc('voie', i18n('La voie'), R(0, RY - 3, DW, 29, neige ? '#dfe7ee' : soir ? '#3b3a4d' : '#a59a88') + Pa(ca[0], soir ? '#1a1a28' : '#5d5346', {o: .38}) + Pa(ca[1], soir ? '#1a1a28' : '#5d5346', {o: .56}) + Pa(tv, neige ? '#8c8078' : '#54402e') + R(0, RY - 1, DW, 5, g.v([0, '#e9edf0'], [1, '#6b737b']))); }
        const lampe = (x, y, r, f) => lueur(g, x, y, r, '#ffd27a', f) + Ci(x, y, 4.5, '#fff3c9');
        /* le quai du terminus */
        if (plein) { const y = RY + 30 + (1 - ss(0, .7, ter)) * 160, c1 = neige ? '#e8edf2' : soir ? '#6a6478' : '#c9bba3'; let s = R(0, y, DW, 16, g.v([0, mix(c1, '#ffffff', .25)], [1, c1])) + R(0, y + 16, DW, 13, mix(c1, '#000000', .32)); [128, DW * .56].forEach(x => { s += R(x - 3, y - 88, 6, 90, '#22262b') + Pa(D('M', x - 15, y - 88, 'L', x + 15, y - 88, 'L', x + 9, y - 104, 'L', x - 9, y - 104, 'Z'), '#22262b') + lampe(x, y - 78, lum ? 66 : 30, lum ? .9 : .5); }); svg += pc('quai', i18n('Le quai du terminus'), s); }
        /* la fumée */
        if (on(o, 'smoke')) { let a = '', b = ''; const lg1 = plein ? mi(560, 330, ter) : 600; for (let k = 0; k < 15; k++) { const u = (k / 15 + t * .6) % 1, x = 934 + LX - u * lg1 + sin(k * 2.1) * 12, y = RY - 176 - u * 92 - sin(u * 5 + k) * 13, r = 11 + u * 50; a += Ci(x, y, r, soir ? '#e1cde1' : '#fafbfd', {o: (soir ? .3 : .62) * (1 - u)}); b += Ci(x + 4, y + r * .3, r * .74, soir ? '#5a466e' : '#96a5b4', {o: (soir ? .16 : .22) * (1 - u)}); } svg += pc('fumee', i18n('La fumée'), a + b); }
        const garage = V.some(v => v.la && v.vu); if (garage) { let tv = ''; for (let k = floor(sc / 34) - 1; k < sc / 34 + DW / 34 + 1; k++) tv += rcd(k * 34 - sc, RY + 45, 20, 6); svg += pc('garage', i18n('La voie de garage'), Pa(tv, '#3c3228', {o: .55}) + R(0, RY + 43, DW, 4, '#b9c1c8')); }
        /* une roue : le bandage, les rayons, le moyeu */
        const roue = (x, y, r, a, c) => { const n = r > 20 ? 10 : 6; let d = ''; for (let i = 0; i < n; i++) { const b = a + i / n * TAU; d += D('M', x, y, 'L', x + cos(b) * (r - 4), y + sin(b) * (r - 4)); } return Ci(x, y, r, '#14161a') + Ci(x, y, r - 2.4, 'none', {s: '#8c949c', w: 2.2}) + St(d, c, r > 20 ? 3 : 2.2) + Ci(x, y, r * .2, '#c7cdd3'); };
        /* la locomotive et son tender */
        {
            const X = v => v + LX, y = RY, fo = mix(cL, '#000000', .5), c2 = mix(cL, '#ffffff', .35), or = '#e2b04a', q6 = rnd(6), a = -sc * .0125; let ch = ''; for (let i = 0; i < 20; i++) { const r = 5 + q6() * 3; ch += eld(X(698 + q6() * 56), y - 93 - q6() * 12 * (1 - abs(i / 10 - 1) * .4), r, r); }
            const td = roue(X(711), y - 15, 15, -sc * .02, '#8c3a2c') + roue(X(743), y - 15, 15, -sc * .02, '#8c3a2c') + R(X(686), y - 34, 84, 9, '#1c1f24') + Pa(ch, '#17181b') + R(X(692), y - 92, 68, 60, g.v([0, c2], [.3, cL], [1, fo]), {r: 5}) + R(X(699), y - 84, 54, 44, 'none', {s: or, w: 2});
            const px = cos(a) * 13, py = sin(a) * 13; let s = El(X(830), y + 5, 146, 8, '#000000', {o: .26}) + pc('tender', i18n('Le tender'), td);
            s += R(X(764), y - 42, 196, 11, '#1c1f24') + R(X(952), y - 50, 9, 24, '#9a2f24') + El(X(968), y - 38, 4, 9, '#c7cdd3') + R(X(960), y - 41, 8, 6, '#c7cdd3') + [800, 853, 906].map(x => roue(X(x), y - 25, 25, a, '#a8382b')).join('') + roue(X(943), y - 13, 13, a * 1.9, '#a8382b')
                + St(D('M', X(800) + px, y - 25 + py, 'L', X(906) + px, y - 25 + py), '#dfe4e8', 6) + St(D('M', X(853) + px, y - 25 + py, 'L', X(934), y - 34), '#aeb6bd', 4) + R(X(922), y - 46, 34, 20, g.v([0, '#cfd5da'], [1, '#5e666e']), {r: 4})
                + R(X(800), y - 112, 134, 70, g.v([0, mix(cL, '#ffffff', .12)], [.22, mix(cL, '#ffffff', .58)], [.42, cL], [.85, fo], [1, mix(cL, '#000000', .68)]), {r: 9}) + [822, 860, 898].map(x => R(X(x), y - 112, 3.4, 70, or)).join('') + R(X(916), y - 116, 36, 78, g.v([0, '#4a4f55'], [.25, '#8a9198'], [.5, '#33373c'], [1, '#121417']), {r: 6}) + El(X(952), y - 77, 5, 30, '#6b737b')
                + Pa(D('M', X(924), y - 114, 'L', X(920), y - 160, 'L', X(948), y - 160, 'L', X(944), y - 114, 'Z'), g.h([0, '#2a2d31'], [.35, '#7f868d'], [1, '#14161a'])) + R(X(916), y - 168, 36, 11, g.h([0, '#2a2d31'], [.35, '#7f868d'], [1, '#14161a']), {r: 4}) + Pa(D('M', X(862), y - 110, 'V', y - 126, 'Q', X(877), y - 146, X(892), y - 126, 'V', y - 110, 'Z'), g.h([0, '#a8741c'], [.35, '#ffe9a6'], [1, '#8a5a10'])) + Pa(D('M', X(826), y - 110, 'Q', X(838), y - 134, X(850), y - 110, 'Z'), mix(cL, '#000000', .3))
                + R(X(764), y - 140, 48, 104, g.v([0, c2], [.35, cL], [1, fo]), {r: 4}) + R(X(770), y - 86, 36, 44, 'none', {s: or, w: 2}) + R(X(771), y - 130, 34, 34, lum > .5 ? '#ffd77a' : '#bfe1ee', {r: 4}) + g.clip(`<rect x="${q(X(771))}" y="${q(y - 130)}" width="${q(34)}" height="${q(34)}"/>`, sil(X(781), y - 92, 40, {f: 1, c: '#1a1c20'}) + sil(X(796), y - 90, 42, {c: '#1a1c20', chapeau: 1})) + R(X(771), y - 130, 34, 34, 'none', {s: or, w: 2.4, r: 4}) + Pa(D('M', X(756), y - 138, 'Q', X(788), y - 160, X(822), y - 138, 'V', y - 133, 'H', X(756), 'Z'), '#23262b');
            s += lueur(g, X(957), y - 104, lum ? 60 : 24, '#ffdf9a', lum ? .95 : .5) + Ci(X(957), y - 104, 4.5, '#fff3c9');
            const pa = str(o.plate, 60) || i18n('Les parents'), sz = tient(pa, 164, 21, 9), lw = min(178, max(60, tw(pa, sz) + 18)), pt = tw(pa, sz) > 168 ? cut(pa, 164 * Z, rs(sz)) : pa, ph = max(28, th(sz) + 4); s += pc('plaque', i18n('La plaque'), R(X(865) - lw / 2, y - 79 - ph / 2, lw, ph, g.v([0, '#ffeaa8'], [.5, '#e2b04a'], [1, '#a8741c']), {r: 5, s: '#5a3a08', w: 1.6}) + TX(X(865), y - 78, pt, sz, {w: 800, c: '#3a2202'}));
            svg += pc('loco', i18n('La locomotive : les parents'), tip(pa) + s);
        }
        /* les wagons : ceux qui se sont arrêtés passent devant, sur la voie de garage */
        const LB = []; [...V.filter(v => v.vu && !v.la), ...V.filter(v => v.vu && v.la)].forEach(v => {
            const {x, w} = v, y = RY + v.y, h = 96, tp = y - 30 - h, gr = w > 44, c = v.c, nb = v.d - v.n; let s = El(x + w / 2, y + 5, w / 2 + 6, 6, '#000000', {o: .24}) + R(x - 4, y - 34, w + 8, 9, '#1c1f24') + R(x - 13, y - 31, 14, 4, '#1c1f24') + R(x + w - 1, y - 31, 14, 4, '#1c1f24');
            const rx = gr ? [x + min(24, w * .26), x + w - min(24, w * .26)] : w > 24 ? [x + w / 2 - 7, x + w / 2 + 7] : [x + w / 2], r = gr ? 15 : 9; rx.forEach(X => { s += roue(X, y - r, r, -sc * .02 * (15 / r), '#6b737b'); }); if (w > 110) rx.forEach((X, i) => { s += roue(X + (i ? -34 : 34), y - 15, 15, -sc * .02, '#6b737b'); });
            s += R(x, tp, w, h - 4, g.v([0, mix(c, '#ffffff', .4)], [.2, mix(c, '#ffffff', .1)], [.6, c], [1, mix(c, '#000000', .42)]), {r: 7, s: mix(c, '#000000', .55), w: 2}) + R(x + 4, tp + 52, w - 8, 2.6, mix(c, '#ffffff', .75), {o: .85}) + R(x + 4, tp + h - 14, w - 8, 2.6, mix(c, '#ffffff', .75), {o: .85});
            /* une fenêtre tous les dix ans */
            const nf = floor(nb / 10), lu = v.la ? 1 : lum, vit = lu > .5 ? g.v([0, '#fff2c0'], [1, '#ffc55a']) : g.v([0, '#dff3fb'], [.5, '#9cc7dc'], [.52, '#7fb0c8'], [1, '#b9dbe8']); if (nf) { const p = (w - 14) / nf, fw = min(24, p * .66); let f = ''; for (let i = 0; i < nf; i++) f += R(x + 7 + p * (i + .5) - fw / 2, tp + 16, fw, 30, vit, {r: 4, s: mix(c, '#000000', .45), w: 2}); s += f; } else s += Ci(x + w / 2, tp + 31, min(8, w * .3), lu > .5 ? '#ffd77a' : '#cfeaf5', {s: mix(c, '#000000', .45), w: 2});
            s += Pa(D('M', x - 6, tp + 4, 'Q', x - 2, tp - 11, x + min(26, w * .3), tp - 12, 'L', x + w - min(26, w * .3), tp - 12, 'Q', x + w + 2, tp - 11, x + w + 6, tp + 4, 'Z'), g.v([0, '#8d949c'], [1, '#3c4249'])); if (neige) s += Pa(D('M', x - 6, tp - 1, 'Q', x + w * .25, tp - 20, x + w / 2, tp - 16, 'Q', x + w * .8, tp - 21, x + w + 6, tp - 1, 'Q', x + w * .8, tp - 9, x + w / 2, tp - 8, 'Q', x + w * .2, tp - 8, x - 6, tp - 1, 'Z'), '#f6f9ff');
            const ag = `${v.q ? '≈ ' : ''}${pl(nb, '{n} an', '{n} ans')}`, p0 = prenomDe(v.s), mt = o.carText || '', s1 = mt === 'nom' ? p0 : mt === 'dates' ? `${p0}, ${v.n}–${v.vif ? '' : v.q ? '?' : v.d}` : `${p0}, ${ag}`, sz = 22, ht = {w: 800, c: '#ffffff', h: mix(c, '#000000', .55), ho: .9}; let dedans = '';
            if (mt !== 'rien') { if (tw(s1, sz) < w - 12) { dedans = TX(x + w / 2, tp + 69, s1, sz, ht); v.dit = 1; } else if (tw(p0, sz) < w - 10) { dedans = TX(x + w / 2, tp + 69, p0, sz, ht); v.dit = mt === 'nom' ? 1 : 0; } else v.dit = 0; } else v.dit = 1;
            if (v.la) s += lampe(x - 9, tp + 66, 44, .9);
            svg += pc('wagon:' + v.k, v.s, tip(`${v.s} : ${v.n}–${v.vif ? i18n('en vie') : v.q ? '?' : v.d}, ${ag}${v.note ? ' · ' + v.note : ''}`) + s + (dedans ? pc('ecrit:' + v.k, i18n('Le nom sur le wagon : {name}', {name: p0}), dedans) : '')); LB.push([v, x + w / 2, tp - 14, s1]);
        });
        /* les noms qui ne tiennent pas sur leur wagon : au-dessus, avec un trait */
        const PL = placeur(DW, H, 8); PL.prend(752 + LX, RY - 172, 248, 170); PL.prend(0, 0, tel ? 300 : 360, 78); LB.filter(([v]) => !v.dit && v.x + v.w > 0).sort((a, b) => a[1] - b[1]).forEach(([v, x, y, s]) => { const sz = 22, w2 = tw(s, sz) / 2 + 9; for (const dy1 of [-10, -40, -70, -100, -130, -160]) { if (dy1 < -10 && !PL.libre(x - 1, y + dy1 + 14, 2, -dy1 - 12, 1, 0)) continue; const r = PL.put(s, sz, {w: 800, h: '#141822', ho: .82}, [[x, y + dy1], [x + 30, y + dy1], [x - 30, y + dy1], [max(x, w2), y + dy1], [x + 60, y + dy1], [x - 60, y + dy1]]); if (!r) continue; if (dy1 < -10) PL.prend(x - 1, y + dy1 + 14, 2, -dy1 - 12); svg += pc('nom:' + v.k, v.s, (dy1 < -10 ? St(D('M', x, y + dy1 + 14, 'L', x, y + 3), '#ffffff', 2, {so: .85}) : '') + r.svg); break; } });
        /* les herbes au bord, la neige */
        { const A = ['', ''], F = ['', '', '']; const k0 = floor(sc * 1.25 / 22) - 1; for (let k = k0; k < sc * 1.25 / 22 + DW / 22 + 1; k++) { const x = k * 22 - sc * 1.25 + hh(k) * 16, y = H - 6 - hh(k + 3) * 46; for (let j = -1; j < 2; j++) A[hh(k) > .5 ? 1 : 0] += D('M', x, y + 12, 'Q', x + j * 3, y, x + j * 8, y - 8 - hh(k + j) * 9); if (!neige && hh(k + 77) < .16) F[((k % 3) + 3) % 3] += eld(x + 8, y - 12, 4, 4); }
            svg += pc('herbes', i18n('Les herbes'), neige ? St(A.join(''), '#aab9c8', 2, {so: .8}) : St(A[0], mix(P.r, soir ? '#0a0c16' : '#9ccf55', .18), 2) + St(A[1], mix(P.r, soir ? '#0a0c16' : '#9ccf55', .5), 2)) + pc('fleurs', i18n('Les fleurs'), F.map((d, i) => Pa(d, ['#ff5a4d', '#ffe066', '#ffffff'][i])).join('')); }
        if (neige) { const r = rnd(9), d = ['', '']; for (let i = 0; i < (tel ? 80 : 120); i++) { const x = ((r() * DW - sc * .5 + sin(t + i) * 14) % DW + DW) % DW, y = (r() * H + t * 190 * (40 + r() * 40) / 60) % H, s = 1.4 + r() * 2.6; d[i % 2] += eld(x, y, s, s); } svg += pc('neige', i18n('La neige'), Pa(d[0], '#ffffff', {o: .65}) + Pa(d[1], '#ffffff', {o: .95})); }
        const tout1 = ter >= .5, tt = tout1 ? i18n('Tout le monde est là') : String(floor(min(an, A1 - 1))), sz = tout1 ? 34 : 54; svg += pc('annee', i18n('L’année'), TX(26, 40, tt, sz, {a: 'start', w: 800, f: tout1, h: '#141e3c', ho: .5}) + (tout1 && on(o, 'total') ? TX(26, 78, i18n(V.length > 1 ? '{n} enfants, {a} années vécues à eux tous' : '{n} enfant, {a} années vécues', {n: V.length, a: ans}), 20, {a: 'start', w: 600, h: '#141e3c', ho: .5}) : ''));
        const foot = []; if (dev) foot.push({k: 'note', text: i18n(dev > 1 ? '« ≈ » : {n} décès inconnus, une vie de 60 ans est supposée.' : '« ≈ » : décès inconnu, une vie de 60 ans est supposée.', {n: dev})}); if (sans) foot.push({k: 'note', text: i18n(sans > 1 ? '{n} personnes sans date ne sont pas dessinées.' : '{n} personne sans date n’est pas dessinée.', {n: sans})}); if (plus) foot.push({k: 'note', text: i18n(plus > 1 ? '{n} enfants ne tiennent pas : quatorze wagons au plus, fais un deuxième train.' : '{n} enfant ne tient pas : quatorze wagons au plus, fais un deuxième train.', {n: plus})});
        return {h: H * Z, svg: cadre(g, DW, H, svg), legend: [], foot, desc: i18n('Le train de la fratrie : {n} wagons, {a} années vécues à eux tous.', {n: V.length, a: ans})};
    };

    const impl = {}; Object.keys(PC).filter(k => k !== 'train').forEach(k => { impl[k] = {render: PC[k], from: FROM[k]}; });
    TARD.fill(GROUP, impl);
    if (PC.train) TARD.fillLook(GROUP, 'siblings', {train: PC.train});
    ext.diagramEtonnantsF = {CALC: {}, KINDS: Object.keys(impl)};
})();
