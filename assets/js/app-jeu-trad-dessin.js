/* LCNDA — 🎲 Jeux traditionnels : la feuille de style des plateaux (canvas). L'allure de l'app, et rien d'autre :
 * tout est À PLAT (jamais de dégradé, de reflet, de matière imitée, d'ombre floue ni de doré, jamais de décor ni de visage de dessin animé), le trait est noir et net, les angles sont droits,
 * l'ombre est décalée et bleue, le texte prend la police de l'app. Noir, blanc, bleu ; la couleur vive est celle des joueurs, en aplat.
 * Un fond clair ou sombre, comme l'app : les couleurs se lisent dans D.C AU MOMENT DE DESSINER (le cadre appelle D.theme avant chaque dessin).
 * window.LCNDA_JEUX_DESSIN (D) :
 *   couleurs           C {ink texte, line trait, paper feuille, soft gris très clair, mid gris, grey texte discret, blue, pale bleu pâle, shade ombre, white, black, ok, bad, k épaisseur des traits, sx sy sk sens et force de l'ombre}
 *                      theme('clair' | 'sombre', {base, print, contrast, font, line, k, shade, sx, sy, sk}) · mixColor(a, b, k) · shade(couleur, k) · alpha(couleur, a) · ink(fond) → noir ou blanc
 *   hasard et outils   rng(graine) → () => 0..1 · mix(liste, hasard) · ease(k) · along(points, k) · off(w, h, dessin[, échelle]) → un dessin gardé (à poser avec put)
 *   cadres             sheet(c, W, H, couleur) la feuille · box(c, x, y, w, h, {fill, line, lw, shadow, sc}) un cadre · outline(c, tracé, {…, union}) la même chose autour d'un tracé (union : plusieurs formes collées, un seul contour)
 *                      motif(c, tracé, sorte, [x, y, w, h], {color, bg, step, lw, cx, cy}) : 'uni' | 'hachures' | 'croise' | 'points' | 'lignes' | 'quadrille' | 'damier' | 'ondes'
 *   pièces             pawn(c, x, y, r, {color, shape, person, text, sign, ring, back, depth, lw, line}) · piece (la même, selon le réglage « Les pions ») · cauri · die · mark (choisi, possible, prise, dernier, conseil)
 *   traits             line(c, points, {color, w, dash, edge}) · arrow(c, x1, y1, x2, y2, {color, w, dash, head}) · poly · rr (un rectangle : les angles restent droits) · star · cross
 *   textes             txt(c, texte, x, y, taille, {a, w, m, c, ls}) · eyebrow (petites capitales bleues) · tag (une étiquette) · plate (la carte d'un joueur) · card (ce qui vient d'arriver)
 *   personnes          face(c, x, y, r, personne, {ring, rw, sq, bg}) : sa photo, sinon ses initiales · initials · nameOf(personne)
 * Sans écran (Node) : fake(w, h) rend un faux canvas qui compte les ordres, pour essayer un dessin sans navigateur.
 */
(function (root) {
    'use strict';
    const D = {}, TAU = Math.PI * 2;
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

    /* ═════ les couleurs ═════ */
    const THEME = {
        clair: {ink: '#080808', paper: '#ffffff', soft: '#f0f2f5', mid: '#cfd4db', grey: '#5b626c', blue: '#055dff', pale: '#dce8ff', shade: '#1d4ed8', white: '#ffffff', black: '#080808', ok: '#14804a', bad: '#d92d20', k: 1, sx: 1, sy: 1, sk: 1},
        sombre: {ink: '#ececec', paper: '#1d1f23', soft: '#282b31', mid: '#434852', grey: '#a9b0bb', blue: '#5c97ff', pale: '#20355f', shade: '#3f74e6', white: '#ffffff', black: '#080808', ok: '#4cc38a', bad: '#ff6b5e', k: 1, sx: 1, sy: 1, sk: 1},
    };
    D.C = {...THEME.clair, line: THEME.clair.ink};
    /** les couleurs des joueurs, les mêmes que dans les autres jeux de l'app */
    D.PLAYERS = ['#d93636', '#f2c230', '#198754', '#2878c8', '#7c3aed', '#e87818', '#db2777', '#0f766e', '#7c4a24', '#4b5563'];
    D.F = 'Inter, Arial, Helvetica, sans-serif';
    /** le fond clair ou sombre ; base {ink, paper, blue} : les couleurs du thème de l'app (les gris et le bleu pâle s'en déduisent) ; l'impression (toujours claire) ; le contraste renforcé (traits épais, plus de gris) ; la police.
     * Puis ce que la personne a choisi : couleur (line) et épaisseur (k) des traits, ombre (shade sa couleur, sx sy son sens, sk sa force : 0, aucune) */
    D.theme = (name = 'clair', o = {}) => {
        const C = D.C, dark = name === 'sombre' && !o.print, T = dark ? THEME.sombre : THEME.clair, B = o.base, ok = v => /^#[0-9a-f]{6}$/i.test(v || ''); Object.assign(C, T, {flat: false, print: !!o.print, name: dark ? 'sombre' : 'clair'});
        if (B && !o.print && !o.contrast && ok(B.ink) && ok(B.paper) && (lum(B.ink) > lum(B.paper)) === dark && ratio(B.ink, B.paper) >= 7) { const u = ok(B.blue) && ratio(B.blue, B.paper) >= 3 ? B.blue : T.blue, m = (k, z = B.ink) => D.mixColor(B.paper, z, k); Object.assign(C, {ink: B.ink, paper: B.paper, soft: m(.06), mid: m(.2), grey: m(.64), blue: u, pale: m(dark ? .28 : .14, u), shade: u.toLowerCase() === T.blue ? T.shade : D.shade(u, -.18)}); }
        if (o.contrast) Object.assign(C, dark ? {ink: '#ffffff', paper: '#000000', blue: '#7fb0ff', shade: '#7fb0ff'} : {ink: '#000000', paper: '#ffffff', blue: '#0038b8', shade: '#0038b8'}); if (o.contrast) Object.assign(C, {soft: C.paper, pale: C.paper, grey: C.ink, mid: C.ink});
        C.k = o.contrast ? Math.max(1.45, o.k || 1) : o.k || 1; C.line = o.line || C.ink; if (o.shade) C.shade = o.shade; C.sx = o.sx ?? 1; C.sy = o.sy ?? 1; C.sk = o.sk ?? 1; C.flat = C.sk <= 0; if (o.font) D.F = o.font;
        return C;
    };
    const hex = c => { const m = /^#?([0-9a-f]{6})$/i.exec(String(c || '')); const n = parseInt(m ? m[1] : '888888', 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
    const toHex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    /** une couleur entre deux autres (k de 0 à 1) ; plus claire (k > 0) ou plus foncée (k < 0) ; transparente */
    D.mixColor = (a, b, k) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * clamp(k, 0, 1))); };
    D.shade = (c, k) => D.mixColor(c, k < 0 ? '#000000' : '#ffffff', Math.abs(k));
    D.alpha = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${clamp(a, 0, 1)})`; };
    const lum = c => { const [r, g, b] = hex(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    const ratio = (a, b) => { const x = lum(a) + .05, y = lum(b) + .05; return x > y ? x / y : y / x; };
    /** encre lisible sur ce fond : noire ou blanche */
    D.ink = c => (lum(c) > .3 ? '#080808' : '#ffffff');
    /** les initiales : noir ou blanc, celui qui contraste le plus (la règle commune, UI.inkOn) */
    D.inkIni = c => globalThis.LCNDA_UI?.inkOn?.(c) || (lum(c) > .179 ? '#000000' : '#ffffff');

    /* ═════ hasard et outils ═════ */
    D.rng = s => { let a = s >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
    D.mix = (l, R = Math.random) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    D.ease = k => (k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2);
    D.along = (L, k) => { let t = 0; const d = []; for (let i = 1; i < L.length; i++) { const q = Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); d.push(q); t += q; } let s = t * k; for (let i = 0; i < d.length; i++) { if (s <= d[i] || i === d.length - 1) { const u = d[i] ? Math.min(1, s / d[i]) : 0; return [L[i][0] + (L[i + 1][0] - L[i][0]) * u, L[i][1] + (L[i + 1][1] - L[i][1]) * u]; } s -= d[i]; } return L[0]; };
    /** un dessin fait une fois et gardé (fond, plateau) ; k = finesse (2 : net sur un écran fin). À poser avec D.put(c, dessin). */
    D.off = (w, h, fn, k = 1) => { const o = root.document ? root.document.createElement('canvas') : D.fake(w, h); o.width = Math.round(w * k); o.height = Math.round(h * k); o._w = w; o._h = h; const g = o.getContext('2d'); if (k !== 1) g.scale(k, k); fn(g, w, h); return o; };
    D.put = (c, o, x = 0, y = 0) => c.drawImage(o, x, y, o._w || o.width, o._h || o.height);

    /* ═════ cadres et motifs ═════ */
    const path = (c, fn) => { c.beginPath(); fn(c); };
    D.poly = (c, pts, close = true) => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); if (close) c.closePath(); };
    /** un rectangle : dans l'app, les angles sont droits (le dernier nombre, un arrondi, n'est pas suivi) */
    D.rr = (c, x, y, w, h) => { c.beginPath(); c.rect(x, y, w, h); };
    D.sheet = (c, w, h, color) => { c.save(); c.fillStyle = color || D.C.paper; c.fillRect(0, 0, w, h); c.restore(); };
    /** un tracé rempli, cerné de noir, avec son ombre décalée ; draw(c) trace la forme (sans remplir) */
    D.outline = (c, draw, o = {}) => {
        const C = D.C, d = C.flat ? 0 : (o.shadow || 0) * C.sk; let lw = (o.lw ?? 4) * C.k; c.save(); c.lineJoin = 'miter';
        if (d) { c.save(); c.translate(d * C.sx, d * C.sy); path(c, draw); c.fillStyle = c.strokeStyle = o.sc || C.shade; c.lineWidth = o.union ? 2 * lw : lw; c.fill(o.rule || 'nonzero'); if (lw) c.stroke(); c.restore(); }
        if (o.union) { path(c, draw); c.strokeStyle = o.line || C.line; c.lineWidth = 2 * lw; c.stroke(); lw = 0; } // plusieurs formes collées : un seul contour
        path(c, draw); if (o.fill !== '') { c.fillStyle = o.fill || C.paper; c.fill(o.rule || 'nonzero'); }
        if (o.motif) D.motif(c, () => path(c, draw), o.motif, o.box || [0, 0, 2000, 2000], {color: o.mc, step: o.step, lw: o.mw});
        if (lw) { path(c, draw); c.strokeStyle = o.line || C.line; c.lineWidth = lw; c.stroke(); } c.restore();
    };
    D.box = (c, x, y, w, h, o = {}) => D.outline(c, q => q.rect(x, y, w, h), {box: [x, y, w, h], ...o});
    D.MOTIFS = ['uni', 'hachures', 'croise', 'points', 'lignes', 'quadrille', 'damier', 'ondes'];
    /** remplit un tracé d'un motif à plat ; shape() trace la forme, [x, y, w, h] est le cadre qui la contient */
    D.motif = (c, shape, kind, [x, y, w, h], o = {}) => {
        const C = D.C, s = o.step || 12, lw = o.lw || 2; c.save(); if (shape) shape(); else { c.beginPath(); c.rect(x, y, w, h); }
        if (o.bg) { c.fillStyle = o.bg; c.fill(); } if (!kind || kind === 'uni') { c.restore(); return; }
        c.clip(); c.strokeStyle = c.fillStyle = o.color || C.mid; c.lineWidth = lw; c.beginPath();
        if (kind === 'hachures' || kind === 'croise') { const a = Math.floor((x - y - h) / s) * s; for (let i = a; i < x + w - y + s; i += s) { c.moveTo(y + i, y); c.lineTo(y + h + i, y + h); } if (kind === 'croise') for (let i = Math.floor((x + y) / s) * s; i < x + w + y + h + s; i += s) { c.moveTo(i - y, y); c.lineTo(i - y - h, y + h); } c.stroke(); }
        else if (kind === 'lignes') { for (let i = Math.ceil(y / s) * s; i < y + h; i += s) { c.moveTo(x, i); c.lineTo(x + w, i); } c.stroke(); }
        else if (kind === 'quadrille') { for (let i = Math.ceil(y / s) * s; i < y + h; i += s) { c.moveTo(x, i); c.lineTo(x + w, i); } for (let i = Math.ceil(x / s) * s; i < x + w; i += s) { c.moveTo(i, y); c.lineTo(i, y + h); } c.stroke(); }
        else if (kind === 'points') { for (let j = 0, Y = y + s / 2; Y < y + h + s; Y += s * .87, j++) for (let X = x + (j % 2 ? s : s / 2); X < x + w + s; X += s) { c.moveTo(X + lw, Y); c.arc(X, Y, lw, 0, TAU); } c.fill(); }
        else if (kind === 'damier') { for (let j = 0, Y = y; Y < y + h; Y += s, j++) for (let X = x + (j % 2 ? s : 0); X < x + w; X += 2 * s) c.rect(X, Y, s, s); c.fill(); }
        else if (kind === 'ondes') { const X = o.cx ?? x, Y = o.cy ?? y, R = Math.max(Math.hypot(x - X, y - Y), Math.hypot(x + w - X, y - Y), Math.hypot(x - X, y + h - Y), Math.hypot(x + w - X, y + h - Y)); for (let r = o.r0 ?? s; r < (o.r1 ?? R) + .5; r += s) { c.moveTo(X + r, Y); c.arc(X, Y, r, 0, TAU); } c.stroke(); }
        c.restore();
    };

    /* ═════ traits ═════ */
    D.line = (c, pts, o = {}) => { const C = D.C, w = (o.w ?? 4) * C.k; c.save(); c.lineCap = o.cap || 'butt'; c.lineJoin = o.join || 'miter'; if (o.edge) { c.strokeStyle = o.edge === true ? C.line : o.edge; c.lineWidth = w + 2 * (o.ew || 3); D.poly(c, pts, !!o.close); c.stroke(); } if (o.dash) c.setLineDash(o.dash); c.strokeStyle = o.color || C.line; c.lineWidth = w; D.poly(c, pts, !!o.close); c.stroke(); c.restore(); };
    D.arrow = (c, x1, y1, x2, y2, o = {}) => { const C = D.C, w = (o.w ?? 4) * C.k, h = o.head ?? w * 3.4, a = Math.atan2(y2 - y1, x2 - x1), bx = x2 - Math.cos(a) * h, by = y2 - Math.sin(a) * h, n = h * .62; D.line(c, [[x1, y1], [bx, by]], o); c.save(); c.fillStyle = o.color || C.line; D.poly(c, [[x2, y2], [bx - Math.sin(a) * n, by + Math.cos(a) * n], [bx + Math.sin(a) * n, by - Math.cos(a) * n]]); c.fill(); c.restore(); };
    /** une étoile à n branches (4 : une croix pointue) ; k : la taille du creux */
    D.star = (c, x, y, r, n = 8, k = .42, a = 0) => D.poly(c, Array.from({length: 2 * n}, (_, i) => { const w = a - Math.PI / 2 + i * Math.PI / n, R = i % 2 ? r * k : r; return [x + Math.cos(w) * R, y + Math.sin(w) * R]; }));
    D.cross = (c, x, y, r, o = {}) => { c.save(); c.strokeStyle = o.color || D.C.line; c.lineWidth = (o.w ?? r * .34) * D.C.k; c.beginPath(); if (o.plus) { c.moveTo(x - r, y); c.lineTo(x + r, y); c.moveTo(x, y - r); c.lineTo(x, y + r); } else { c.moveTo(x - r, y - r); c.lineTo(x + r, y + r); c.moveTo(x + r, y - r); c.lineTo(x - r, y + r); } c.stroke(); c.restore(); };

    /* ═════ textes ═════ */
    D.txt = (c, t, x, y, s, o = {}) => {
        c.save(); c.textAlign = o.a || 'center'; c.textBaseline = 'middle'; const f = k => `${o.w || 800} ${k}px ${o.f || D.F}`; c.font = f(s); if ('letterSpacing' in c) c.letterSpacing = `${o.ls || 0}px`;
        t = String(t ?? ''); if (o.m) { const w = c.measureText(t).width; if (w > o.m) { const k = Math.max(Math.min(s, 12), s * o.m / w); c.font = f(k); if (c.measureText(t).width > o.m + 1) { while (t.length > 1 && c.measureText(`${t}…`).width > o.m + 1) t = t.slice(0, -1); t = `${t.trimEnd()}…`; } } }
        if (o.h) { c.lineJoin = 'round'; c.strokeStyle = o.h; c.lineWidth = o.hw || s * .24; c.strokeText(t, x, y); }
        c.fillStyle = o.c || D.C.ink; c.fillText(t, x, y); const w = c.measureText(t).width; c.restore(); return w;
    };
    /** les petites capitales bleues de l'app (« JEU DE L’OIE ») */
    D.eyebrow = (c, t, x, y, s = 15, o = {}) => D.txt(c, String(t ?? '').toLocaleUpperCase('fr-FR'), x, y, s, {a: 'left', c: D.C.blue, w: 800, ls: s * .06, ...o});
    /** une étiquette : un texte dans une petite boîte pleine ; rend sa largeur. o.a : 'center' (x au milieu) ou 'left' */
    D.tag = (c, t, x, y, s = 18, o = {}) => {
        const C = D.C, px = o.px ?? s * .42, h = o.hgt || s * 1.42; c.save(); c.font = `${o.w || 800} ${s}px ${D.F}`; const w = Math.max(o.min || h, Math.min(o.m || 1e9, c.measureText(String(t)).width) + 2 * px), X = o.a === 'left' ? x : o.a === 'right' ? x - w : x - w / 2; c.restore();
        D.box(c, X, y - h / 2, w, h, {fill: o.fill || C.ink, line: o.line || C.ink, lw: o.lw ?? 2.5, shadow: o.shadow}); D.txt(c, t, X + w / 2, y + s * .04, s, {c: o.c || D.ink(o.fill || C.ink), w: o.w, m: o.m}); return w;
    };
    /** la carte d'un joueur : sa couleur à gauche, son nom, une petite ligne dessous, son compte à droite ; on : c'est à lui (l'ombre bleue) */
    D.plate = (c, x, y, w, h, o = {}) => {
        const C = D.C, b = o.color ? Math.round(h * (o.person || o.sign || o.text ? .92 : .3)) : 0, k = o.k || 1; D.box(c, x, y, w, h, {lw: o.on ? 5 : 3, shadow: o.on ? 9 : 0, fill: o.fill});
        if (b) { D.box(c, x, y, b, h, {fill: o.color, lw: o.on ? 5 : 3}); if (o.person) D.face(c, x + b / 2, y + h / 2, Math.min(b, h) / 2 - 3, o.person, {sq: true, bg: o.color}); else if (o.sign) D.sign(c, o.sign, x + b / 2, y + h / 2, h * .2, D.ink(o.color)); else if (o.text) D.txt(c, o.text, x + b / 2, y + h / 2, h * .42, {c: D.ink(o.color)}); }
        const L = x + b + h * .2, vw = o.value != null ? Math.max(h * .9, (o.vw || 0)) : 0, m = w - b - h * .34 - vw, two = !!o.sub; if (o.value != null) { D.txt(c, String(o.value), x + w - vw / 2 - 4, y + h * (o.unit ? .42 : .52), h * .5 * k, {m: vw - 6}); if (o.unit) D.txt(c, o.unit, x + w - vw / 2 - 4, y + h * .81, Math.max(12, h * .22) * k, {c: C.grey, w: 600, m: vw - 4}); }
        D.txt(c, o.name || '', L, y + h * (two ? .35 : .52), h * (two ? .34 : .36) * k, {a: 'left', m}); if (two) D.txt(c, o.sub, L, y + h * .74, h * .26 * k, {a: 'left', c: C.grey, w: 600, m});
    };

    /** la petite carte qui dit ce qui vient d'arriver : un titre bleu (« + 300 »), un nom, une ligne grise ; elle reste dans la feuille (o.W) ; al : apparition */
    D.card = (c, x, y, o = {}) => {
        const C = D.C, s = o.s || 34, L = [[o.title, s, C.blue, 800], [o.name, s * .66, C.ink, 800], [o.sub, s * .5, C.grey, 600]].filter(l => l[0]); if (!L.length || o.al === 0) return;
        c.save(); if (o.al != null) c.globalAlpha = clamp(o.al, 0, 1); let w = 0; for (const [t, k, , q] of L) { c.font = `${q} ${k}px ${D.F}`; w = Math.max(w, c.measureText(String(t)).width); }
        w = Math.min(o.m || 340, Math.max(o.min || 110, w + s * .9)); const h = L.reduce((n, l) => n + l[1] * 1.24, s * .62), X = clamp(x, w / 2 + 8, (o.W || 1000) - w / 2 - 18); let q = y - h / 2 + s * .31; D.box(c, X - w / 2, y - h / 2, w, h, {lw: 4, shadow: 8}); for (const [t, k, col, b] of L) { q += k * 1.24; D.txt(c, t, X, q - k * .62, k, {c: col, w: b, m: w - s * .5}); } c.restore();
    };

    /* ═════ pièces ═════ */
    D.shape = (c, k, x, y, r) => { c.beginPath(); if (k === 'carre') c.rect(x - r * .9, y - r * .9, r * 1.8, r * 1.8); else if (k === 'losange') { c.moveTo(x, y - r * 1.18); c.lineTo(x + r * 1.18, y); c.lineTo(x, y + r * 1.18); c.lineTo(x - r * 1.18, y); c.closePath(); } else if (k === 'triangle') { c.moveTo(x, y - r * 1.1); c.lineTo(x + r * 1.08, y + r * .85); c.lineTo(x - r * 1.08, y + r * .85); c.closePath(); } else c.arc(x, y, r, 0, TAU); };
    /** un signe (daltonien : la forme dit le camp, pas seulement la couleur) : 1 rond creux, 2 croix, 3 carré, 4 triangle, 5 trait, 6 plus */
    D.sign = (c, n, x, y, q, col) => { c.save(); c.strokeStyle = col || D.C.ink; c.lineWidth = Math.max(2, q * .42); c.beginPath(); if (n === 1) c.arc(x, y, q, 0, TAU); else if (n === 2) { c.moveTo(x - q, y - q); c.lineTo(x + q, y + q); c.moveTo(x + q, y - q); c.lineTo(x - q, y + q); } else if (n === 3) c.rect(x - q * .9, y - q * .9, 1.8 * q, 1.8 * q); else if (n === 4) { c.moveTo(x, y - q * 1.1); c.lineTo(x + q * 1.05, y + q * .8); c.lineTo(x - q * 1.05, y + q * .8); c.closePath(); } else if (n === 5) { c.moveTo(x - q, y); c.lineTo(x + q, y); } else { c.moveTo(x - q, y); c.lineTo(x + q, y); c.moveTo(x, y - q); c.lineTo(x, y + q); } c.stroke(); c.restore(); };
    /** un pion : un aplat cerné de noir, son ombre décalée ; dedans : la photo ou les initiales d'un ancêtre, un texte, un signe, ou un cercle (ring) */
    D.pawn = (c, x, y, r, o = {}) => {
        const C = D.C, col = o.color || C.paper, k = o.shape || 'rond', lw = (o.lw ?? Math.max(1.8, r * .13)) * C.k, d = C.flat ? 0 : (o.depth ?? r * .2) * Math.min(1.6, C.sk), R = r - lw / 2; c.save(); c.lineJoin = 'miter';
        if (d) { c.save(); D.shape(c, k, x + d * C.sx, y + d * C.sy, R); c.fillStyle = c.strokeStyle = o.shadow || C.shade; c.lineWidth = lw; c.fill(); c.stroke(); c.restore(); }
        D.shape(c, k, x, y, R); c.fillStyle = col; c.fill(); const pic = photo(o.person);
        if (pic) { c.save(); D.shape(c, k, x, y, R - r * .12); c.clip(); cover(c, pic, x, y, R); c.restore(); D.shape(c, k, x, y, R - r * .12); c.strokeStyle = C.line; c.lineWidth = lw * .6; c.stroke(); }
        else if (o.person != null) D.txt(c, D.initials(o.person), x, y + r * .04, r * (k === 'rond' || k === 'carre' ? .84 : .7), {c: D.inkIni(col), w: 800, ls: -r * .02});
        else if (o.text != null && o.text !== '') D.txt(c, o.text, x, y + r * .05, r * (String(o.text).length > 2 ? .72 : 1), {c: D.ink(col), m: r * 1.6});
        else if (o.ring) { c.strokeStyle = D.ink(col); c.lineWidth = Math.max(1.5, r * .09); D.shape(c, k, x, y, r * .56); c.stroke(); }
        if (o.sign) { if (pic || o.person != null || (o.text != null && o.text !== '')) { const a = x + r * .84, b = y + r * .84, q = r * .3; // au coin, hors des initiales et du numéro
            c.fillStyle = C.paper; c.strokeStyle = C.ink; c.lineWidth = Math.max(1.4, r * .07); c.beginPath(); c.rect(a - q, b - q, 2 * q, 2 * q); c.fill(); c.stroke(); D.sign(c, o.sign, a, b, q * .56); } else D.sign(c, o.sign, x, y, r * .4, D.ink(col)); }
        D.shape(c, k, x, y, R); c.strokeStyle = o.line || C.line; c.lineWidth = lw; c.stroke();
        if (o.back) { c.setLineDash([r * .3, r * .2]); c.lineWidth = Math.max(2, r * .13); D.shape(c, k, x, y, r * 1.24); c.stroke(); }
        c.restore();
    };
    /** un coquillage, à plat : ouvert (la fente et ses dents) ou retourné (plein) */
    D.cauri = (c, x, y, r, rot = 0, open = true) => {
        const C = D.C, lw = Math.max(1.8, r * .12) * C.k, w = C.name === 'sombre' ? '#f4f4f4' : '#ffffff', k = '#080808', e = (a, b, q) => { c.beginPath(); c.ellipse(0, 0, a, b, 0, 0, TAU); if (q) { c.fillStyle = q; c.fill(); } }; c.save();
        if (!C.flat) { c.save(); c.translate(x + r * .16 * C.sx, y + r * .16 * C.sy); c.rotate(rot); e(r, r * .68, C.shade); c.restore(); }
        c.translate(x, y); c.rotate(rot); e(r - lw / 2, r * .68 - lw / 2, open ? w : k); c.strokeStyle = C.line; c.lineWidth = lw; c.stroke();
        if (open) { c.strokeStyle = k; c.lineWidth = Math.max(1.6, r * .1); c.beginPath(); c.moveTo(-r * .7, 0); c.lineTo(r * .7, 0); for (let i = -2; i < 3; i++) { c.moveTo(i * r * .25, -r * .24); c.lineTo(i * r * .25, r * .24); } c.stroke(); }
        else { c.strokeStyle = w; c.lineWidth = Math.max(1.4, r * .08); c.beginPath(); c.ellipse(0, 0, r * .6, r * .32, 0, 0, TAU); c.stroke(); } c.restore();
    };
    /** la face d'un dé, à plat ; n de 1 à 6 (0 : vide) ; a : tourné */
    D.die = (c, x, y, s, n, o = {}) => { const C = D.C, f = o.color || C.white, q = s * .27, P = {1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]]}[n] || []; c.save(); c.translate(x, y); if (o.a) c.rotate(o.a); D.box(c, -s / 2, -s / 2, s, s, {fill: f, lw: Math.max(2, s * .07), shadow: o.flat ? 0 : s * .13}); c.fillStyle = D.ink(f); for (const [a, b] of P) { c.beginPath(); c.arc(a * q, b * q, s * .095, 0, TAU); c.fill(); } if (o.text) D.txt(c, o.text, 0, s * .03, s * .5, {c: D.ink(f), m: s * .84}); c.restore(); };
    /** les repères du plateau, les mêmes dans tous les jeux : 'sel' (pièce choisie), 'go' (où l'on peut aller), 'take' (prise), 'last' (dernier coup), 'hint' (conseil) ; sq : autour d'une case carrée */
    D.mark = (c, x, y, r, kind, sq) => {
        const C = D.C, ring = (R, col, w, dash) => { c.beginPath(); if (sq) c.rect(x - R, y - R, 2 * R, 2 * R); else c.arc(x, y, R, 0, TAU); c.setLineDash(dash || []); c.strokeStyle = col; c.lineWidth = w; c.stroke(); }; c.save();
        if (kind === 'go') { const q = r * .34; c.fillStyle = C.blue; c.strokeStyle = C.paper; c.lineWidth = Math.max(2, r * .1); c.beginPath(); if (sq) c.rect(x - q, y - q, 2 * q, 2 * q); else c.arc(x, y, q, 0, TAU); c.stroke(); c.fill(); }
        else { const w = Math.max(3, r * .17) * C.k, R = sq ? r : r * 1.2, col = {sel: C.blue, take: C.bad, last: C.blue, hint: C.ok}[kind] || C.blue; if (kind !== 'last') ring(R, C.paper, w + Math.max(3, r * .1)); ring(R, col, kind === 'last' ? w * .7 : w, kind === 'hint' ? [r * .42, r * .24] : kind === 'last' ? [r * .2, r * .2] : null); if (kind === 'take') for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const k = sq ? 1 : .7071; c.beginPath(); c.moveTo(x + a * R * k, y + b * R * k); c.lineTo(x + a * R * k * .68, y + b * R * k * .68); c.stroke(); } }
        c.restore();
    };
    /** la pièce choisie dans « Les pions » : 'jeton' (un aplat et un cercle), 'uni', 'carre', 'losange', 'coquillage', 'portrait' (la photo ou les initiales) */
    D.piece = (c, x, y, r, o = {}) => {
        const k = o.kind || 'jeton', col = o.color || D.C.paper;
        if (k === 'coquillage') D.cauri(c, x, y, r * 1.08, o.rot ?? -.5, o.open !== false);
        else D.pawn(c, x, y, r, {...o, color: col, shape: ['carre', 'losange', 'triangle'].includes(k) ? k : o.shape, person: k === 'portrait' ? o.person : null, ring: k === 'jeton' && !o.sign});
        if (o.up) D.mark(c, x, y, r, 'sel');
    };

    /* ═════ personnes ═════ */
    // des noms inventés, pour les exemples (quand la base n'a pas encore d'ancêtres)
    D.P = [['Antoine', 'MAZAUD', 'm'], ['Jeanne', 'LACOMBE', 'f'], ['Pierre', 'DURAND', 'm'], ['Catherine', 'VALOMBRE', 'f'], ['Léonard', 'MAZAUD', 'm'], ['Marguerite', 'DURAND', 'f'], ['François', 'VALOMBRE', 'm'], ['Marie', 'LACOMBE', 'f'], ['Jean', 'LACOMBE', 'm'], ['Anne', 'MAZAUD', 'f'], ['Martial', 'DURAND', 'm'], ['Louise', 'VALOMBRE', 'f']];
    const sample = who => D.P[(Number(who) || 0) % D.P.length];
    D.nameOf = who => (who == null || typeof who === 'number' ? `${sample(who)[0]} ${sample(who)[1]}` : who.name || `${who.first || ''} ${String(who.last || '').toLocaleUpperCase('fr-FR')}`.trim());
    D.initials = who => { const [a, b] = who == null || typeof who === 'number' ? sample(who) : [who.first || who.name || '', who.last || '']; return `${[...String(a).trim()][0] || ''}${[...String(b).trim()][0] || ''}`.toLocaleUpperCase('fr-FR') || '?'; };
    const photo = who => { const im = who && typeof who === 'object' ? who.img : null; return im && (im.naturalWidth || im.width) && (im.naturalHeight || im.height) ? im : null; };
    const cover = (c, im, x, y, r) => { const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height, s = Math.max(2 * r / iw, 2 * r / ih); try { c.drawImage(im, x - iw * s / 2, y - Math.min(ih * s / 2, r + (ih * s - 2 * r) * .22), iw * s, ih * s); } catch (_) { /* image pas prête */ } };
    /** le portrait : sa photo si elle est chargée (personne.img), sinon ses initiales sur un aplat */
    D.face = (c, x, y, r, who, o = {}) => {
        const C = D.C, im = photo(who), bg = o.bg && /^#/.test(o.bg) ? o.bg : C.pale, shape = () => { c.beginPath(); if (o.sq) c.rect(x - r, y - r, 2 * r, 2 * r); else c.arc(x, y, r, 0, TAU); };
        c.save(); shape(); if (im) { c.clip(); cover(c, im, x, y, r); } else { c.fillStyle = bg; c.fill(); D.txt(c, D.initials(who), x, y + r * .04, r * .84, {c: D.inkIni(bg)}); } c.restore();
        if (o.ring) { c.save(); shape(); c.strokeStyle = o.ring === true ? C.line : o.ring; c.lineWidth = o.rw || Math.max(2, r * .1); c.stroke(); c.restore(); }
    };

    /* ═════ les anciens noms : la même allure à plat (un moteur qui les appelle encore ne ramène ni matière ni reflet) ═════ */
    D.disc = (c, x, y, r, col, ring) => D.pawn(c, x, y, r, {color: col, ring: !!ring});
    D.ball = (c, x, y, r, col) => D.pawn(c, x, y, r, {color: col});
    D.galet = (c, x, y, r) => D.pawn(c, x, y, r, {color: '#080808'});
    D.look = w => (typeof w === 'number' ? D.P[w % D.P.length] : [w?.first || '', w?.last || '', /^f/i.test(w?.g) ? 'f' : 'm']);
    D.wood = (c, x, y, w, h) => { c.fillStyle = D.C.soft; c.fillRect(x, y, w, h); };
    D.grain = D.light = () => {};
    D.MATTERS = D.MOTIFS;
    /** le motif du plateau ; col : sa couleur de fond */
    D.matter = (c, x, y, w, h, kind = 'uni', seed = 1, col = '') => D.motif(c, null, D.MOTIFS.includes(kind) ? kind : 'uni', [x, y, w, h], {bg: col || D.C.paper, color: col ? D.ink(col) : D.C.mid, step: 16});

    /* ═════ sans écran : un faux canvas ═════ */
    D.fake = (w = 100, h = 100) => {
        const log = {n: 0, texts: [], bad: 0, soft: 0}, grad = {addColorStop() {}};
        const num = a => { for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) log.bad++; };
        const ctx = new Proxy({canvas: null, _log: log, letterSpacing: '0px'}, {
            get: (t, k) => { if (k in t) return t[k]; if (k === 'measureText') return s => ({width: String(s).length * 6}); if (/^create/.test(String(k))) return (...a) => { num(a); if (/Gradient$/.test(String(k))) log.soft++; return grad; }; if (k === 'getImageData') return (x, y, W, H) => ({width: W, height: H, data: new Uint8ClampedArray(W * H * 4)}); return (...a) => { log.n++; num(a); if (k === 'fillText') log.texts.push(String(a[0])); }; },
            set: (t, k, v) => { t[k] = v; if (typeof v === 'number' && !Number.isFinite(v)) log.bad++; if (k === 'shadowBlur' && v) log.soft++; return true; },
        });
        return {width: w, height: h, _w: w, _h: h, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,', _log: log};
    };

    root.LCNDA_JEUX_DESSIN = D;
    if (typeof module === 'object' && module.exports) module.exports = D;
})(typeof window !== 'undefined' ? window : globalThis);
