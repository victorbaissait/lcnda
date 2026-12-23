/* LCNDA — 🛰 « Vus d'en haut », à plat : la boîte à dessin des plans (chargée avec les groupes haut-a … haut-f, après app-vue-haut-dessin.js).
 *
 * L'allure de l'app, la même main que les jeux (app-jeu-trad-dessin.js) : un plan posé sur la page comme un plateau. Tout est À PLAT : jamais de dégradé,
 * de reflet, de lueur, de matière imitée, d'ombre floue, de brume ni de paysage peint. Le trait est noir, net et épais ; les angles sont droits ;
 * une seule ombre, pleine, bleue et décalée ; les textes sont dans la police de l'app, dans des étiquettes blanches cernées de noir.
 * Noir, blanc, bleu ; la couleur vive est celle des branches de la famille (P.BRANCHES, ou la palette du diagramme), en aplat ; le vert plat est aux plantes.
 *
 *   const V = window.LCNDA_EXT.vuHaut, D = V.dessin (hasard, tracés, prise de vue), P = V.plan;
 *   const S = P.scene(spec, W, fs, {ratio})   → tout ce qu'il faut pour un plan :
 *     couleurs   ink texte · line trait · paper feuille · fiche étiquette · soft, mid, grey gris · blue, pale (l'eau) · shade ombre · ok, bad · vert, tendre (les plantes) · blanc, noir (fixes : un texte posé sur une couleur)
 *     traits     gros (le tour), trait (les formes), fin (les détails) · ombre (le décalage du plateau), dx, dy (son sens)
 *     place      W, H l'image · X0, Y0 le coin du plateau · w, h la place dedans : on dessine de (0, 0) à (w, h) · u = w / 1000 · mini (téléphone)
 *     reste      o les réglages de la sorte · v l'allure et le cadrage · av l'avance du film (0 à 1) · f(sel) un hasard toujours le même · cam la prise de vue · places() pour les étiquettes
 *   P.rendu(S, {fond, dessin, dessus, legend, desc, foot}) → ce que rend une sorte ; dessin est cadré et tourné par la prise de vue, dessus reste droit
 *
 *   P.fixe(c) : une couleur choisie qui ne doit pas changer en fond sombre · P.encre(c) : l'encre lisible dessus
 *   Formes     forme(S, tracé, {fill, line, lw, sh, motif, pts, mc, pas}) un aplat cerné, avec son ombre et son motif · bloc(S, x, y, l, h, {…}) un rectangle · rond(S, x, y, r, {…})
 *              trait(P | tracé, {c, w, dash, cap}) · route(S, P, largeur, {c}) un trait épais cerné de noir (une eau, un chemin) · cadreP(x, y, l, h) → les quatre coins
 *   Motifs     motif(S, coins, 'uni' | 'hachures' | 'croise' | 'points' | 'lignes' | 'quadrille' | 'damier' | 'ondes', {c, pas, lw}) dans n'importe quelle forme
 *   Choses     arbres(S, [[x, y, r]…], {c}) · maison(S, x, y, l, h, {c, a}) · eglise · barque · pion(S, x, y, r, {c, p, texte}) · croix, coche, etoile, fleche
 *   Textes     texte(S, x, y, s, {s, c, w, a, r}) · etiquette(S, x, y, [lignes], {s, fond, c, sh, a, px}) → {svg, w, h} · mesure(lignes, s) → [l, h] · coupe(texte, largeur, taille)
 * Fond sombre : les couleurs de P.CLAIR deviennent celles de P.SOMBRE à l'écran (heritage-diagram-theme-survol.js) ; S.blanc et S.noir ne changent pas.
 * Essai : tests/test-diagrammes-haut.js
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const ext = root.LCNDA_EXT = root.LCNDA_EXT || {}, V = ext.vuHaut, D = V?.dessin;
    if (!D || V.plan) return;
    const {q, q2, esc, clamp, lerp, poly, boite, dedans, rogne, hachures, largeur, mix, TAU, RAD} = D, {cos, sin, hypot: hyp, PI} = Math;
    const T = (s, v) => (root.LCNDA_I18N ? root.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m)));

    /* ═════════ L'allure ═════════ */
    const CLAIR = {ink: '#080808', paper: '#ffffff', soft: '#f0f2f5', mid: '#cfd4db', grey: '#5b626c', blue: '#055dff', pale: '#dce8ff', shade: '#1d4ed8', ok: '#14804a', bad: '#d92d20', vert: '#198754', tendre: '#cfe9dc'};
    const SOMBRE = {ink: '#ececec', paper: '#1d1f23', soft: '#282b31', mid: '#434852', grey: '#a9b0bb', blue: '#5c97ff', pale: '#20355f', shade: '#3f74e6', ok: '#4cc38a', bad: '#ff6b5e', vert: '#1f9a61', tendre: '#1c3b2d'};
    /** un blanc et un noir qui ne changent jamais (un texte posé sur une couleur) : à l'œil, les mêmes ; écrits autrement pour ne pas suivre le fond sombre */
    const BLANC = '#fffffe', NOIR = '#080809';
    /** les couleurs des branches : celles des joueurs dans les jeux de l'app */
    const BRANCHES = ['#d93636', '#2878c8', '#f2c230', '#198754', '#7c3aed', '#e87818', '#db2777', '#0f766e', '#7c4a24', '#4b5563'];
    const lum = c => { const n = parseInt(String(c).slice(1), 16) || 0, [r, g, b] = [n >> 16, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
    /** l'encre lisible sur une couleur : noire ou blanche */
    const encre = c => (lum(c) > .3 ? NOIR : BLANC);
    /** une couleur choisie qui ne doit pas changer en fond sombre (la Lune reste blanche) : la même à l'œil, écrite autrement */
    const fixe = c => { const s = String(c).toLowerCase(); if (!Object.values(CLAIR).includes(s)) return c; const n = parseInt(s.slice(-2), 16); return s.slice(0, 5) + (n ? n - 1 + (n < 128 ? 2 : 0) : 1).toString(16).padStart(2, '0'); };
    const PAPIERS = {
        blanc: () => ({...CLAIR}), pale: () => ({...CLAIR, paper: '#dce8ff', pale: '#ffffff', soft: '#c9dbff', mid: '#a9c3f5'}),
        plan: () => ({ink: BLANC, paper: '#1f52d9', soft: '#2f62e4', mid: '#6f94ee', grey: '#d3dffb', blue: BLANC, pale: '#3f70ea', shade: '#0b1f5c', ok: BLANC, bad: BLANC, vert: '#3f70ea', tendre: '#2f62e4'}),
        noir: () => ({...SOMBRE}),
        mien: c => { const k = encre(c), m = t => mix(c, k, t); return {...CLAIR, ink: k, paper: c, soft: m(.06), mid: m(.24), grey: m(.7), pale: mix(c, CLAIR.blue, .18), blue: lum(c) > .25 ? CLAIR.blue : BLANC}; },
    };
    function style(spec, w) {
        const v = V.read(spec), C = (PAPIERS[v.pa] || PAPIERS.blanc)(v.pac || CLAIR.pale), u = w / 1000, e = clamp(u, .5, 1.8) * v.lt, [, sx, sy] = V.SENS[v.os] || V.SENS.bd, k = clamp(u, .5, 1.8) * v.om;
        const plantes = {vert: [C.vert, C.tendre], bleu: [C.blue, C.pale], blanc: [C.paper, C.soft], mien: [v.vvc || C.vert, mix(v.vvc || C.vert, C.paper, .75)]}[v.vv] || [C.vert, C.tendre];
        const fiche = v.pa === 'pale' || (v.pa === 'mien' && lum(C.paper) > .3) ? CLAIR.paper : C.paper;
        return {...C, fiche, line: v.lc || C.ink, shade: v.oc || C.shade, vert: plantes[0], tendre: plantes[1], blanc: BLANC, noir: NOIR, gros: 6 * e, trait: 4 * e, fin: 2 * e, ombre: 14 * k, dx: sx, dy: sy, v};
    }

    /* ═════════ Les motifs ═════════ */
    const MOTIFS = ['uni', 'hachures', 'croise', 'points', 'lignes', 'quadrille', 'damier', 'ondes'];
    const cadreP = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const dRect = (x, y, w, h) => `M${q(x)} ${q(y)}h${q(w)}v${q(h)}h${q(-w)}Z`, dRond = (x, y, r) => { r = q(r); return `M${q(x - r)} ${q(y)}a${r} ${r} 0 1 0 ${q(2 * r)} 0a${r} ${r} 0 1 0 ${q(-2 * r)} 0Z`; }; // le rayon d'abord arrondi, sinon le rond devient ovale
    /** un motif à plat dans n'importe quelle forme (coins) ; rien ne dépasse, sans découpe ni remplissage spécial : de simples traits */
    function motif(S, P, sorte, {c = S.mid, pas = 12 * S.u, lw = S.fin, angle = 45} = {}) {
        if (!sorte || sorte === 'uni' || !P?.length) return ''; const [x0, y0, x1, y1] = boite(P); pas = Math.max(pas, Math.sqrt((x1 - x0) * (y1 - y0) / 9000), 2.5); let d = '', w = lw, rond = false;
        if (sorte === 'hachures') d = hachures(P, angle, pas); else if (sorte === 'croise') d = hachures(P, angle, pas * 1.25) + hachures(P, angle + 90, pas * 1.25);
        else if (sorte === 'lignes') d = hachures(P, 0, pas); else if (sorte === 'quadrille') d = hachures(P, 0, pas * 1.2) + hachures(P, 90, pas * 1.2);
        else if (sorte === 'points') { rond = true; w = Math.max(lw * 1.7, pas * .24); const m = w * .6; for (let j = 0, y = y0 + pas * .6; y < y1; y += pas * .87, j++) for (let x = x0 + (j % 2 ? pas : pas / 2) + pas * .1; x < x1; x += pas) if (dedans(P, x, y) && dedans(P, x - m, y) && dedans(P, x + m, y) && dedans(P, x, y - m) && dedans(P, x, y + m)) d += `M${q(x)} ${q(y)}h0`; }
        else if (sorte === 'damier') { const s = pas * 1.1; w = s; for (let j = 0, y = y0; y < y1 - .5; y += s, j++) { const h = Math.min(s, y1 - y), m = y + h / 2; rogne(P, [x0 - 1, m], [x1 + 1, m]).forEach(([a, b]) => { for (let x = x0 + (j % 2 ? s : 0); x < b[0]; x += 2 * s) { const l = Math.max(a[0], x), r = Math.min(b[0], x + s); if (r - l > .6) d += dRect(l, y, r - l, h); } }); } return d ? `<path d="${d}" fill="${c}"/>` : ''; }
        else if (sorte === 'ondes') { const a = pas * .95, b = pas * .34; for (let j = 0, y = y0 + pas * .75; y < y1 - b * .4; y += pas * 1.05, j++) rogne(P, [x0 - 1, y], [x1 + 1, y]).forEach(([m, n]) => { const g = lw * 1.2; let x = Math.ceil((m[0] + g - x0 - (j % 2 ? a : 0)) / (2 * a)) * 2 * a + x0 + (j % 2 ? a : 0), k = 0, s = ''; while (x + 2 * a <= n[0] - g) { s += k++ ? `t${q(a)} 0t${q(a)} 0` : `M${q(x)} ${q(y)}q${q(a / 2)} ${q(-b * 2)} ${q(a)} 0t${q(a)} 0`; x += 2 * a; } d += s; }); }
        return d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(w)}"${rond ? ' stroke-linecap="round"' : ''}/>` : '';
    }

    /* ═════════ Les formes ═════════ */
    /** un aplat cerné de noir ; sh : son ombre décalée ; motif : dans la forme (pts : ses coins, quand le tracé n'est pas un rectangle) */
    function forme(S, d, {fill = S.paper, line = S.line, lw = S.trait, sh = 0, motif: m = '', pts = null, mc, pas, ml, angle, join = 'miter', regle = ''} = {}) {
        const r = regle ? ` fill-rule="${regle}"` : '', st = lw > 0 && line ? ` stroke="${line}" stroke-width="${q2(lw)}" stroke-linejoin="${join}"` : ''; let s = '';
        if (sh > 0) s += `<path d="${d}" transform="translate(${q(S.dx * sh)} ${q(S.dy * sh)})" fill="${S.shade}"${r}${lw > 0 ? ` stroke="${S.shade}" stroke-width="${q2(lw)}" stroke-linejoin="${join}"` : ''}/>`;
        const mo = m && pts ? motif(S, pts, m, {c: mc, pas, lw: ml, angle}) : ''; if (!mo) return `${s}<path d="${d}" fill="${fill || 'none'}"${r}${st}/>`;
        return `${s}<path d="${d}" fill="${fill || 'none'}"${r}/>${mo}${st ? `<path d="${d}" fill="none"${st}/>` : ''}`;
    }
    const bloc = (S, x, y, w, h, o = {}) => forme(S, dRect(x, y, w, h), {pts: cadreP(x, y, w, h), ...o});
    const rond = (S, x, y, r, o = {}) => forme(S, dRond(x, y, r), {pts: o.motif ? Array.from({length: 40}, (_, i) => [x + cos(i / 40 * TAU) * r, y + sin(i / 40 * TAU) * r]) : null, ...o});
    const trait = (P, {c = '#080808', w = 2, dash = '', cap = 'butt', join = 'miter', ferme = false} = {}) => { const d = typeof P === 'string' ? P : poly(P, ferme); return d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(w)}" stroke-linejoin="${join}"${cap !== 'butt' ? ` stroke-linecap="${cap}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>` : ''; };
    /** un trait épais cerné de noir : une eau, un chemin ; bord : l'épaisseur du noir de chaque côté */
    const route = (S, P, w, {c = S.paper, bord = S.trait, cap = 'butt', join = 'miter'} = {}) => trait(P, {c: S.line, w: w + 2 * bord, cap, join}) + trait(P, {c, w, cap, join});

    /* ═════════ Les choses, vues d'en haut ═════════ */
    /** des arbres : un rond plat cerné de noir, et un petit rond au milieu ; tous dans deux tracés */
    function arbres(S, L, {c = S.vert, coeur = S.paper, lw = S.trait * .72} = {}) { if (!L.length) return ''; return `<path d="${L.map(([x, y, r]) => dRond(x, y, Math.max(.5, r - lw / 2))).join('')}" fill="${c}" stroke="${S.line}" stroke-width="${q2(lw)}"/><path d="${L.filter(z => z[2] > 3).map(([x, y, r]) => dRond(x, y, r * .3)).join('')}" fill="${coeur}"/>`; }
    const tourne = (x, y, a) => { const c = cos(a * RAD), s = sin(a * RAD); return ([u, v]) => [x + u * c - v * s, y + u * s + v * c]; };
    /** une maison : son toit à quatre pans, à plat ; a : tournée (en degrés) */
    function maison(S, x, y, w, h, {c = S.paper, a = 0, lw = S.trait, fin = S.fin, sh = 0} = {}) {
        const R = tourne(x, y, a), P = cadreP(-w / 2, -h / 2, w, h).map(R), long = w >= h, m = Math.min(w, h) / 2, f = long ? [[-w / 2 + m, 0], [w / 2 - m, 0]] : [[0, -h / 2 + m], [0, h / 2 - m]], [A, B] = f.map(R), z = long ? [[P[0], A], [P[3], A], [P[1], B], [P[2], B]] : [[P[0], A], [P[1], A], [P[2], B], [P[3], B]];
        return forme(S, poly(P), {fill: c, lw: 0, sh: sh ? sh + lw / 2 : 0}) + trait([...z, [A, B]].map(l => poly(l, false)).join(''), {c: S.line, w: fin}) + trait(P, {c: S.line, w: lw, ferme: true});
    }
    /** une église : une croix, comme sur les vieux plans */
    function eglise(S, x, y, r, {c = S.line, a = 0, lw = 0, sh = 0} = {}) { const R = tourne(x, y, a), P = [[-1, -.28], [.05, -.28], [.05, -.62], [.5, -.62], [.5, -.28], [.86, -.28], [1.08, 0], [.86, .28], [.5, .28], [.5, .62], [.05, .62], [.05, .28], [-1, .28]].map(([m, n]) => R([m * r, n * r])); return forme(S, poly(P), {fill: c, lw, sh}); }
    /** une barque : la coque pointue et son banc */
    function barque(S, x, y, r, {c = S.paper, a = 0, lw = S.trait * .75, voile = ''} = {}) { const R = tourne(x, y, a), P = [[-1, -.34], [.35, -.34], [1, 0], [.35, .34], [-1, .34]].map(([m, n]) => R([m * r, n * r])); return forme(S, poly(P), {fill: c, lw}) + (voile ? forme(S, poly([[-.55, -.9], [.4, 0], [-.55, .9]].map(([m, n]) => R([m * r, n * r]))), {fill: voile, lw}) : trait([[-.35, -.34], [-.35, .34]].map(([m, n]) => R([m * r, n * r])), {c: S.line, w: lw * .8})); }
    /** un pion : une personne ; p : sa photo (data:), texte : ses initiales */
    function pion(S, x, y, r, {c = S.paper, texte: t = '', anneau = true, lw = Math.max(1.4, r * .15), sh = r * .22, photo = '', id = ''} = {}) {
        const k = encre(c); return rond(S, x, y, r - lw / 2, {fill: c, lw, sh: S.ombre > 0 ? sh * Math.min(1.6, S.v.om) : 0}) + (photo && id ? `<defs><clipPath id="${id}">${`<path d="${dRond(x, y, r - lw)}"/>`}</clipPath></defs><g clip-path="url(#${id})"><image href="${esc(photo)}" x="${q(x - r)}" y="${q(y - r)}" width="${q(2 * r)}" height="${q(2 * r)}" preserveAspectRatio="xMidYMin slice"/></g>${trait(dRond(x, y, r - lw / 2), {c: S.line, w: lw})}`
            : t ? texte(S, x, y + r * .04, t, {s: r * (String(t).length > 2 ? .7 : .86), c: k}) : anneau ? trait(dRond(x, y, r * .5), {c: k, w: Math.max(1, r * .1)}) : '');
    }
    const croix = (x, y, r, {c = BLANC, w = r * .42} = {}) => trait(`M${q(x - r)} ${q(y - r)}L${q(x + r)} ${q(y + r)}M${q(x + r)} ${q(y - r)}L${q(x - r)} ${q(y + r)}`, {c, w});
    const coche = (x, y, r, {c = BLANC, w = r * .42} = {}) => trait([[x - r, y + r * .05], [x - r * .28, y + r * .78], [x + r, y - r * .74]], {c, w});
    const dEtoile = (x, y, r, n = 5, k = .42, a = 0) => poly(Array.from({length: 2 * n}, (_, i) => { const w = a - PI / 2 + i * PI / n, R = i % 2 ? r * k : r; return [x + cos(w) * R, y + sin(w) * R]; }));
    function fleche(S, x0, y0, x1, y1, {c = S.line, w = S.trait, tete = w * 3.4} = {}) { const a = Math.atan2(y1 - y0, x1 - x0), bx = x1 - cos(a) * tete, by = y1 - sin(a) * tete, n = tete * .62; return trait([[x0, y0], [bx, by]], {c, w}) + `<path d="${poly([[x1, y1], [bx - sin(a) * n, by + cos(a) * n], [bx + sin(a) * n, by - cos(a) * n]])}" fill="${c}"/>`; }

    /* ═════════ Les textes ═════════ */
    const texte = (S, x, y, s, {s: z = 14, c = S.ink, w = 800, a = 'middle', r = 0, it = false} = {}) => D.mot(x, y, s, {s: z, c, w, a, r, it, halo: ''});
    /** un texte raccourci pour tenir dans w */
    const coupe = (s, w, z) => { s = String(s ?? ''); if (larg(s, z) <= w) return s; while (s.length > 1 && larg(s + '…', z) > w) s = s.slice(0, -1); return s.trimEnd() + '…'; };
    /** les lettres grasses de l'app sont un peu plus larges que la mesure commune */
    const larg = (s, z, w = 800) => largeur(s, z) * (w >= 700 ? 1.08 : 1);
    /** la place d'un texte de plusieurs lignes : la première en gras, les autres plus petites */
    const PETIT = .8, mesure = (L, z) => [Math.max(...L.map((s, i) => larg(s, i ? z * PETIT : z, i ? 600 : 800))), L.reduce((h, _, i) => h + (i ? z * PETIT * 1.2 : z * 1.16), 0)];
    /** une étiquette : des lignes dans une boîte pleine, cernée ; a : 'middle' (x au milieu), 'start', 'end' ; y au milieu → {svg, w, h, x, y} */
    function etiquette(S, x, y, L, {s: z = 14, fond = S.fiche, c = '', gris = '', sh = 0, a = 'middle', px = z * .5, py = z * .24, lw = Math.max(1.2, S.trait * .7), line = S.line, r = 0, it = false} = {}) {
        L = (Array.isArray(L) ? L : [L]).filter(t => t !== '' && t !== null && t !== undefined).map(String); if (!L.length) return {svg: '', w: 0, h: 0, x, y}; const [l, h0] = mesure(L, z), w = l + 2 * px, h = h0 + 2 * py, X = a === 'start' ? x + w / 2 : a === 'end' ? x - w / 2 : x, clairF = [S.fiche, S.paper, S.soft, S.pale, S.tendre].includes(fond), col = c || (clairF ? S.ink : encre(fond)); let yy = y - h0 / 2;
        const t = L.map((s, i) => { const k = i ? z * PETIT : z, hh = k * (i ? 1.2 : 1.16), out = texte(S, X, yy + hh / 2 + k * .04, s, {s: k, c: i ? gris || (clairF ? S.grey : col) : col, w: i ? 600 : 800, it}); yy += hh; return out; }).join(''), g = bloc(S, X - w / 2, y - h / 2, w, h, {fill: fond, lw, sh, line}) + t;
        return {svg: r ? `<g transform="rotate(${q(r)} ${q(X)} ${q(y)})">${g}</g>` : g, w: r % 180 ? h : w, h: r % 180 ? w : h, x: X, y};
    }

    /* ═════════ La scène : le plateau posé sur la page ═════════ */
    const RATIOS = {carre: 1, large: 1.5, tres: 2.1, debout: .76};
    function scene(spec, W, fs, {ratio = 1.4, mini: serre = .78} = {}) {
        const v0 = V.read(spec), mini = W < 520, r0 = RATIOS[v0.pf] || (typeof ratio === 'function' ? ratio(spec) : ratio) * (mini ? serre : 1), S = style(spec, W), m = S.gros / 2, ox = Math.abs(S.dx) * S.ombre, oy = Math.abs(S.dy) * S.ombre;
        const w = W - 2 * m - ox - 2, H = Math.round((W - ox) / r0 + oy), h = H - 2 * m - oy - 2, av = spec?.o?.avance, o = V.vals(spec), u = w / 1000;
        return {...S, spec, W, H, fs, o, X0: m + 1 + (S.dx < 0 ? ox : 0), Y0: m + 1 + (S.dy < 0 ? oy : 0), w, h, u, k: Math.sqrt(w * h) / 1000, mini, av: av === undefined || av === null || av === '' || !Number.isFinite(Number(av)) ? 1 : clamp(Number(av), 0, 1), f: sel => D.rnd(spec, sel), cam: D.cam(spec, w, h, {sans: ['i']})};
    }
    /** les places prises par les étiquettes : libre(x, y, l, h) dit si elle tient dans le plateau sans rien toucher, prend(…) la réserve */
    function places(S, marge = 3) {
        const L = [], hit = (a, b, c, d) => L.some(p => a < p[2] && c > p[0] && b < p[3] && d > p[1]);
        return {L, libre: (x, y, l, h, bord = true) => { const a = x - l / 2 - marge, b = y - h / 2 - marge, c = x + l / 2 + marge, d = y + h / 2 + marge; return (!bord || (a >= 1 && b >= 1 && c <= S.w - 1 && d <= S.h - 1)) && !hit(a, b, c, d); }, prend: (x, y, l, h) => { L.push([x - l / 2 - marge, y - h / 2 - marge, x + l / 2 + marge, y + h / 2 + marge]); return true; }};
    }
    /** le plan fini : le plateau (son ombre, sa feuille, son motif), le dessin, les étiquettes, puis le tour noir par-dessus */
    function rendu(S, {fill = S.paper, motif: m = S.v.ms, mc = S.mid, dessin = '', dessus = '', nu = false, ...reste}) {
        const pc = ext.diagramTard.pc, {X0, Y0, w, h} = S, libre = S.cam.neutre, id = ext.diagramTard.idOf?.(S.spec, 'plan') || 'vhplan', at = s => (s ? `<g transform="translate(${q(X0)} ${q(Y0)})">${s}</g>` : '');
        const fond = nu ? '' : pc('fond', T('Le plateau'), bloc(S, X0, Y0, w, h, {fill, lw: S.gros, sh: S.ombre, motif: m, mc})), dans = libre ? at(dessin) : `<defs><clipPath id="${id}"><rect x="${q(X0)}" y="${q(Y0)}" width="${q(w)}" height="${q(h)}"/></clipPath></defs><g clip-path="url(#${id})">${at(S.cam.scene(dessin))}</g>`, e = S.gros * 1.5;
        const tour = nu ? '' : pc('tour', T('Le tour du plateau'), trait(dRect(X0, Y0, w, h), {c: S.line, w: S.gros}) + (S.v.bo === 'double' ? trait(dRect(X0 + e, Y0 + e, w - 2 * e, h - 2 * e), {c: S.line, w: S.fin}) : ''));
        return {h: S.H, legend: [], ...reste, svg: fond + dans + (S.v.bo === 'aucun' ? '' : tour) + at(dessus)};
    }
    /** un plan sans données : le plateau, et une phrase qui dit quoi faire */
    function vide(S, phrase, desc = phrase) { const z = clamp(S.fs * 1.4, 13, 26), L = ext.diagramLot17.H.wrap(T(phrase), S.w * .8, z, 6); return rendu(S, {motif: 'uni', desc: T(desc), dessus: ext.diagramTard.pc('message', T('Le message'), L.map((s, i) => texte(S, S.w / 2, S.h / 2 + (i - (L.length - 1) / 2) * z * 1.3, s, {s: z, w: 700})).join(''))}); }

    V.plan = {CLAIR, SOMBRE, BLANC, NOIR, BRANCHES, MOTIFS, fixe, style, scene, places, rendu, vide, encre, lum, motif, forme, bloc, rond, trait, route, arbres, maison, eglise, barque, pion, croix, coche, fleche, dEtoile, dRect, dRond, cadreP, tourne, texte, etiquette, mesure, coupe, larg};
})();
