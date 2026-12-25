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
 *     reste      o les réglages de la sorte · v l'allure et le cadrage · av l'avance du film (0 à 1) · f(sel) un hasard toujours le même · cam la prise de vue · places(S, 2, S.bord) pour les étiquettes (S.bord : elles ne touchent pas le tour noir)
 *   P.rendu(S, {fond, dessin, dessus, legend, desc, foot}) → ce que rend une sorte ; dessin est cadré et tourné par la prise de vue, dessus reste droit
 *
 *   P.fixe(c) : une couleur choisie qui ne doit pas changer en fond sombre · P.encre(c) : l'encre lisible dessus
 *   Formes     forme(S, tracé, {fill, line, lw, sh, motif, pts, mc, pas}) un aplat cerné, avec son ombre et son motif · bloc(S, x, y, l, h, {…}) un rectangle · rond(S, x, y, r, {…})
 *              trait(P | tracé, {c, w, dash, cap}) · route(S, P, largeur, {c}) un trait épais cerné de noir (une eau, un chemin) · cadreP(x, y, l, h) → les quatre coins
 *              auBord(S, P, {ligne}) ce qui se voit d'un tour ou d'une ligne quand on zoome (le reste n'est pas écrit) · borne, borneLigne(P, x0, y0, x1, y1) la même chose dans un cadre
 *   Motifs     motif(S, coins, 'uni' | 'hachures' | 'croise' | 'points' | 'lignes' | 'quadrille' | 'damier' | 'ondes', {c, pas, lw}) dans n'importe quelle forme
 *              sens : le motif tourné, en degrés (les ondes d'une rivière debout : 90) · leger : des points plus fins, dix fois moins lourds (un grand pré) ; forme, bloc et rond les prennent aussi
 *              courant(S, axe, largeur, {n, c}) les vagues d'une rivière qui tourne : elles suivent son cours
 *   Choses     arbres(S, [[x, y, r]…], {c}) · maison(S, x, y, l, h, {c, a}) · eglise · barque · pion(S, x, y, r, {c, p, texte}) · croix, coche, etoile, fleche
 *              maison : toit 4 (quatre pans, d'office), 2 (deux pans, le faîte en deux traits), 'x' (deux traits d'un coin à l'autre), 0 (plat) ; c2 : la couleur du pan du bas ; fen : ses fenêtres
 *              fenetres(S, x, y, l, h, combien, {a, z, fc, hl}) → {svg, n} · mairie(S, x, y, l, h, {t, a, sh}) · pont(S, x, y, longueur, largeur, {a}) · voiture(S, x, y, longueur, {c, a})
 *              image(S, href, x, y, l, h, {sh}) une vraie photo, encadrée de noir
 *   Textes     texte(S, x, y, s, {s, c, w, a, r}) · etiquette(S, x, y, [lignes], {s, fond, c, sh, a, px}) → {svg, w, h} · mesure(lignes, s) → [l, h] · coupe(texte, largeur, taille)
 *              etiquette … {bande: couleur} une bande de couleur à gauche (un quartier, une branche) ; la deuxième ligne n'est jamais sous 9 pixels · taille(lignes, {s, px, py, bande}) → [l, h] de l'étiquette entière
 *              placer(S, [{x, y, r, t, s, n, o}…], {libre, loin}) des étiquettes qui se placent toutes seules autour de leur marque, sans se toucher → {L, svg, manque}
 *              lelong(S, ligne, texte, {s, t, dy, libre}) un nom écrit le long d'une rue ou d'une rivière, un seul texte, toujours à l'endroit ('' si la ligne est trop courte)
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
        return {...C, fiche, line: v.lc || C.ink, shade: v.oc || C.shade, vert: plantes[0], tendre: plantes[1], blanc: BLANC, noir: NOIR, gros: 6 * e, bord: 3 * e + 3, trait: 4 * e, fin: 2 * e, ombre: 14 * k, dx: sx, dy: sy, v};
    }

    /* ═════════ Les motifs ═════════ */
    const MOTIFS = ['uni', 'hachures', 'croise', 'points', 'lignes', 'quadrille', 'damier', 'ondes'];
    const cadreP = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
    const dRect = (x, y, w, h) => `M${q(x)} ${q(y)}h${q(w)}v${q(h)}h${q(-w)}Z`, dRond = (x, y, r) => { r = q(r); return `M${q(x - r)} ${q(y)}a${r} ${r} 0 1 0 ${q(2 * r)} 0a${r} ${r} 0 1 0 ${q(-2 * r)} 0Z`; }; // le rayon d'abord arrondi, sinon le rond devient ovale
    /** un motif à plat dans n'importe quelle forme (coins) ; rien ne dépasse, sans découpe ni remplissage spécial : de simples traits */
    function motif(S, P, sorte, {c = S.mid, pas = 12 * S.u, lw = S.fin, angle = 45, sens = 0, leger = false} = {}) {
        if (!sorte || sorte === 'uni' || !P?.length) return ''; if (sens % 360) { const g = motif(S, P.map(tourne(0, 0, -sens)), sorte, {c, pas, lw, angle, leger}); return g ? `<g transform="rotate(${q(sens)})">${g}</g>` : ''; } const [x0, y0, x1, y1] = boite(P); pas = Math.max(pas, Math.sqrt((x1 - x0) * (y1 - y0) / 9000), 2.5); let d = '', w = lw, rond = false;
        if (sorte === 'hachures') d = hachures(P, angle, pas); else if (sorte === 'croise') d = hachures(P, angle, pas * 1.25) + hachures(P, angle + 90, pas * 1.25);
        else if (sorte === 'lignes') d = hachures(P, 0, pas); else if (sorte === 'quadrille') d = hachures(P, 0, pas * 1.2) + hachures(P, 90, pas * 1.2);
        else if (sorte === 'points' && leger) { const p = Number(q2(pas * 1.15)), g = Math.max(lw * 1.15, pas * .15); for (let j = 0, y = y0 + p * .55; y < y1; y += p * .87, j++) { const a = x0 + (j % 2 ? p * .5 : 0) + p * .3; rogne(P, [x0 - 1, y], [x1 + 1, y]).forEach(([m, n]) => { const i = Math.ceil((m[0] + g - a) / p), k = Math.floor((n[0] - g - a) / p); if (k >= i) d += `M${q(a + i * p)} ${q(y)}H${q(a + k * p + .3)}`; }); } return d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(g)}" stroke-linecap="round" stroke-dasharray="0 ${p}"/>` : ''; } // une rangée : un seul trait, en pointillé de ronds
        else if (sorte === 'points') { rond = true; w = Math.max(lw * 1.7, pas * .24); const m = w * .6; for (let j = 0, y = y0 + pas * .6; y < y1; y += pas * .87, j++) for (let x = x0 + (j % 2 ? pas : pas / 2) + pas * .1; x < x1; x += pas) if (dedans(P, x, y) && dedans(P, x - m, y) && dedans(P, x + m, y) && dedans(P, x, y - m) && dedans(P, x, y + m)) d += `M${q(x)} ${q(y)}h0`; }
        else if (sorte === 'damier') { const s = pas * 1.1; w = s; for (let j = 0, y = y0; y < y1 - .5; y += s, j++) { const h = Math.min(s, y1 - y), m = y + h / 2; rogne(P, [x0 - 1, m], [x1 + 1, m]).forEach(([a, b]) => { for (let x = x0 + (j % 2 ? s : 0); x < b[0]; x += 2 * s) { const l = Math.max(a[0], x), r = Math.min(b[0], x + s); if (r - l > .6) d += dRect(l, y, r - l, h); } }); } return d ? `<path d="${d}" fill="${c}"/>` : ''; }
        else if (sorte === 'ondes') { const a = pas * .95, b = pas * .34; for (let j = 0, y = y0 + pas * .75; y < y1 - b * .4; y += pas * 1.05, j++) rogne(P, [x0 - 1, y], [x1 + 1, y]).forEach(([m, n]) => { const g = lw * 1.2; let x = Math.ceil((m[0] + g - x0 - (j % 2 ? a : 0)) / (2 * a)) * 2 * a + x0 + (j % 2 ? a : 0), k = 0, s = ''; while (x + 2 * a <= n[0] - g) { s += k++ ? `t${q(a)} 0t${q(a)} 0` : `M${q(x)} ${q(y)}q${q(a / 2)} ${q(-b * 2)} ${q(a)} 0t${q(a)} 0`; x += 2 * a; } d += s; }); }
        return d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(w)}"${rond ? ' stroke-linecap="round"' : ''}/>` : '';
    }

    /* ═════════ Les formes ═════════ */
    /** un aplat cerné de noir ; sh : son ombre décalée ; motif : dans la forme (pts : ses coins, quand le tracé n'est pas un rectangle) */
    function forme(S, d, {fill = S.paper, line = S.line, lw = S.trait, sh = 0, motif: m = '', pts = null, mc, pas, ml, angle, sens, leger, join = 'miter', regle = ''} = {}) {
        const r = regle ? ` fill-rule="${regle}"` : '', st = lw > 0 && line ? ` stroke="${line}" stroke-width="${q2(lw)}" stroke-linejoin="${join}"` : ''; let s = '';
        if (sh > 0) s += `<path d="${d}" transform="translate(${q(S.dx * sh)} ${q(S.dy * sh)})" fill="${S.shade}"${r}${lw > 0 ? ` stroke="${S.shade}" stroke-width="${q2(lw)}" stroke-linejoin="${join}"` : ''}/>`;
        const mo = m && pts ? motif(S, pts, m, {c: mc, pas, lw: ml, angle, sens, leger}) : ''; if (!mo) return `${s}<path d="${d}" fill="${fill || 'none'}"${r}${st}/>`;
        return `${s}<path d="${d}" fill="${fill || 'none'}"${r}/>${mo}${st ? `<path d="${d}" fill="none"${st}/>` : ''}`;
    }
    const bloc = (S, x, y, w, h, o = {}) => forme(S, dRect(x, y, w, h), {pts: cadreP(x, y, w, h), ...o});
    const rond = (S, x, y, r, o = {}) => forme(S, dRond(x, y, r), {pts: o.motif ? Array.from({length: 40}, (_, i) => [x + cos(i / 40 * TAU) * r, y + sin(i / 40 * TAU) * r]) : null, ...o});
    const trait = (P, {c = '#080808', w = 2, dash = '', cap = 'butt', join = 'miter', ferme = false} = {}) => { const d = typeof P === 'string' ? P : poly(P, ferme); return d ? `<path d="${d}" fill="none" stroke="${c}" stroke-width="${q2(w)}" stroke-linejoin="${join}"${cap !== 'butt' ? ` stroke-linecap="${cap}"` : ''}${dash ? ` stroke-dasharray="${dash}"` : ''}/>` : ''; };
    /** un trait épais cerné de noir : une eau, un chemin ; bord : l'épaisseur du noir de chaque côté */
    const route = (S, P, w, {c = S.paper, bord = S.trait, cap = 'butt', join = 'miter'} = {}) => trait(P, {c: S.line, w: w + 2 * bord, cap, join}) + trait(P, {c, w, cap, join});

    /** un tour ([[x, y]…]) coupé au cadre, côté par côté : rien n'est écrit pour ce qui ne se voit pas ; [] s'il n'en reste rien */
    function borne(P, x0, y0, x1, y1) {
        for (const [c, lim, s] of [[0, x0, 1], [0, x1, -1], [1, y0, 1], [1, y1, -1]]) { const out = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = (P[j][c] - lim) * s, b = (P[i][c] - lim) * s; if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); out.push([P[j][0] + (P[i][0] - P[j][0]) * t, P[j][1] + (P[i][1] - P[j][1]) * t]); } if (b >= 0) out.push(P[i]); } P = out; if (P.length < 3) return []; }
        return P;
    }
    /** une ligne ouverte coupée au cadre : ses morceaux visibles */
    function borneLigne(P, x0, y0, x1, y1) {
        const out = []; let L = null; for (let i = 1; i < P.length; i++) { const [x, y] = P[i - 1], dx = P[i][0] - x, dy = P[i][1] - y; let a = 0, b = 1, ok = true; for (const [p, d] of [[-dx, x - x0], [dx, x1 - x], [-dy, y - y0], [dy, y1 - y]]) { if (!p) { if (d < 0) ok = false; } else if (p < 0) a = Math.max(a, d / p); else b = Math.min(b, d / p); } if (!ok || a > b) { L = null; continue; } if (!L || a > 0) out.push(L = [[x + dx * a, y + dy * a]]); L.push([x + dx * b, y + dy * b]); if (b < 1) L = null; }
        return out;
    }
    /** ce qui se voit du plateau quand on zoome : un tour y est coupé (son trait noir reste caché dehors) ; ligne: true → les morceaux visibles d'une ligne ouverte */
    function auBord(S, P, {ligne = false, m = S.gros * 3} = {}) { const v = S.cam.vue, C = [v[0] - m, v[1] - m, v[2] + m, v[3] + m]; return ligne ? borneLigne(P, ...C) : borne(P, ...C); }
    /** les vagues d'une rivière : n lignes côte à côte qui suivent son cours (axe : ses points du milieu ; w : sa largeur) */
    function courant(S, axe, w, {n = 3, c = S.blue, lw = S.fin, pas = Math.max(5, w * .2), b = Math.min(pas * .3, w * .11)} = {}) {
        let d = ''; for (let i = 0; i < n; i++) { const e = w * ((i + 1) / (n + 1) - .5), L = axe.map((p, k) => { const m = axe[Math.max(0, k - 1)], o = axe[Math.min(axe.length - 1, k + 1)], x = o[0] - m[0], y = o[1] - m[1], l = hyp(x, y) || 1; return [p[0] - y / l * e, p[1] + x / l * e]; }), Q = D.suivre(L, pas).slice(1); if (Q.length < 3) continue;
            d += `M${q(Q[0].x)} ${q(Q[0].y)}`; for (let k = 1; k < Q.length; k++) { const a = Q[k - 1], z = Q[k], s = (k % 2 ? 1 : -1) * b * 2, t = Math.atan2(z.y - a.y, z.x - a.x); d += `Q${q((a.x + z.x) / 2 - sin(t) * s)} ${q((a.y + z.y) / 2 + cos(t) * s)} ${q(z.x)} ${q(z.y)}`; } }
        return trait(d, {c, w: lw});
    }
    /** une vraie photo (vue du ciel, papier ancien) : simplement encadrée de noir, avec l'ombre bleue ; href : une image déjà dans la page (data:) */
    const image = (S, href, x, y, w, h, {lw = S.trait, sh = 0, ou = 'xMidYMid'} = {}) => bloc(S, x, y, w, h, {fill: S.soft, lw: 0, sh}) + `<image href="${esc(href)}" x="${q(x)}" y="${q(y)}" width="${q(w)}" height="${q(h)}" preserveAspectRatio="${ou} slice"/>` + (lw ? trait(dRect(x, y, w, h), {c: S.line, w: lw}) : '');

    /* ═════════ Les choses, vues d'en haut ═════════ */
    /** des arbres : un rond plat cerné de noir, et un petit rond au milieu ; tous dans deux tracés */
    function arbres(S, L, {c = S.vert, coeur = S.paper, lw = S.trait * .72} = {}) { if (!L.length) return ''; return `<path d="${L.map(([x, y, r]) => dRond(x, y, Math.max(.5, r - lw / 2))).join('')}" fill="${c}" stroke="${S.line}" stroke-width="${q2(lw)}"/><path d="${L.filter(z => z[2] > 3).map(([x, y, r]) => dRond(x, y, r * .3)).join('')}" fill="${coeur}"/>`; }
    const tourne = (x, y, a) => { const c = cos(a * RAD), s = sin(a * RAD); return ([u, v]) => [x + u * c - v * s, y + u * s + v * c]; };
    /** une maison : son toit à quatre pans, à plat ; a : tournée (en degrés) ; toit : 4, 2 (le faîte en deux traits), 'x' (deux traits d'un coin à l'autre) ou 0 ; c2 : la couleur du pan du bas ; fen : combien de fenêtres (zf leur côté, fc leur couleur, hl la hauteur du texte à éviter) */
    function maison(S, x, y, w, h, {c = S.paper, a = 0, lw = S.trait, fin = S.fin, sh = 0, toit = 4, c2 = '', fen = 0, zf, hl, fc} = {}) {
        if (String(toit) !== '4' || c2 || fen > 0) {
            const R = tourne(x, y, a), P = cadreP(-w / 2, -h / 2, w, h).map(R), long = w >= h, m = Math.min(w, h) / 2, e = Math.max(fin * 1.1, m * .13), li = (...L) => poly(L.map(R), false), W = w / 2, H = h / 2;
            const t = String(toit) === '2' ? (long ? li([-W, -e], [W, -e]) + li([-W, e], [W, e]) : li([-e, -H], [-e, H]) + li([e, -H], [e, H])) : toit === 'x' ? li([-W, -H], [W, H]) + li([W, -H], [-W, H]) : String(toit) === '4' ? (long ? li([-W, -H], [m - W, 0], [-W, H]) + li([W, -H], [W - m, 0], [W, H]) + (w - h > .5 ? li([m - W, 0], [W - m, 0]) : '') : li([-W, -H], [0, m - H], [W, -H]) + li([-W, H], [0, H - m], [W, H]) + li([0, m - H], [0, H - m])) : '';
            return forme(S, poly(P), {fill: c, lw: 0, sh: sh ? sh + lw / 2 : 0}) + (c2 && c2 !== c ? `<path d="${poly(cadreP(-W, 0, w, H).map(R))}" fill="${c2}"/>` : '') + trait(t, {c: S.line, w: fin}) + trait(P, {c: S.line, w: lw, ferme: true}) + (fen > 0 ? fenetres(S, x, y, w, h, fen, {a, z: zf, hl, fc}).svg : '');
        }
        const R = tourne(x, y, a), P = cadreP(-w / 2, -h / 2, w, h).map(R), long = w >= h, m = Math.min(w, h) / 2, f = long ? [[-w / 2 + m, 0], [w / 2 - m, 0]] : [[0, -h / 2 + m], [0, h / 2 - m]], [A, B] = f.map(R), z = long ? [[P[0], A], [P[3], A], [P[1], B], [P[2], B]] : [[P[0], A], [P[1], A], [P[2], B], [P[3], B]];
        return forme(S, poly(P), {fill: c, lw: 0, sh: sh ? sh + lw / 2 : 0}) + trait([...z, [A, B]].map(l => poly(l, false)).join(''), {c: S.line, w: fin}) + trait(P, {c: S.line, w: lw, ferme: true});
    }
    /** des fenêtres sur un toit : de petits carrés en rangs, au bord du bas puis à celui du haut, sans toucher ce qui est écrit au milieu (hl : sa hauteur) → {svg, n : combien tiennent} */
    function fenetres(S, x, y, w, h, combien, {a = 0, z = clamp(Math.min(w, h) * .12, 3, 13), fc = S.paper, lw = Math.max(.7, Math.min(S.fin * .8, z * .24)), hl = 0} = {}) {
        const R = tourne(x, y, a), j = z * .6, e = z * .85, pan = (h - hl) / 2 - e, rangs = [], long = Math.max(0, Math.floor((pan + j) / (z + j))); for (let i = 0; i < long; i++) for (const s of [1, -1]) { const v = h / 2 - e - z / 2 - i * (z + j), m = Math.floor((w - 2 * e - 2 * Math.min(h / 2 - v, w * .16) + j) / (z + j)); if (m > 0) rangs.push([s * v, m]); }
        let reste = Math.max(0, Math.round(combien)), d = '', n = 0; for (const [v, m] of rangs) { const k = Math.min(m, reste); if (!k) break; for (let i = 0; i < k; i++) d += poly(cadreP((i - (k - 1) / 2) * (z + j) - z / 2, v - z / 2, z, z).map(R)); n += k; reste -= k; }
        return {svg: d ? `<path d="${d}" fill="${fc}" stroke="${S.line}" stroke-width="${q2(lw)}"/>` : '', n};
    }
    /** une mairie : un bâtiment noir et ses deux ailes, son nom écrit dessus quand il tient (jamais sous 9 pixels) */
    function mairie(S, x, y, w, h, {c = S.ink, t = T('Mairie'), a = 0, sh = 0, lw = S.fin} = {}) {
        const R = tourne(x, y, a), W = w / 2, H = h / 2, e = w * .24, b = h * .2, s = String(t || '').toLocaleUpperCase(), z = Math.min((h - b) * .52, w * .88 / Math.max(.01, larg(s, 1)), 26);
        return forme(S, poly([[-W, -H], [W, -H], [W, H], [W - e, H], [W - e, H - b], [e - W, H - b], [e - W, H], [-W, H]].map(R)), {fill: c, lw, sh}) + (s && z >= 9 ? texte(S, ...R([0, z * .04 - b / 2]), s, {s: z, c: c === S.ink ? S.paper : encre(c), r: a}) : '');
    }
    /** un pont : son tablier et ses deux gros garde-corps ; l : d'une rive à l'autre ; w : sa largeur ; planches : des traits en travers */
    function pont(S, x, y, l, w, {c = S.paper, a = 0, lw = S.trait, planches = false} = {}) {
        const R = tourne(x, y, a), L = l / 2, W = w / 2, li = (...P) => poly(P.map(R), false); let p = ''; if (planches) { const n = Math.max(2, Math.round(l / Math.max(4, w * .3))); for (let i = 1; i < n; i++) p += li([-L + l * i / n, -W], [-L + l * i / n, W]); }
        return `<path d="${poly(cadreP(-L, -W, l, w).map(R))}" fill="${c}"/>` + (p ? trait(p, {c: S.line, w: Math.min(S.fin, lw * .5)}) : '') + trait(li([-L, -W], [L, -W]) + li([-L, W], [L, W]), {c: S.line, w: lw});
    }
    /** une voiture : un petit rectangle et son toit ; l : sa longueur ; a : son sens (0 : elle va vers la droite) */
    function voiture(S, x, y, l, {c = S.paper, a = 0, lw = S.fin} = {}) { const R = tourne(x, y, a), h = l * .53; return forme(S, poly(cadreP(-l / 2, -h / 2, l, h).map(R)), {fill: c, lw}) + `<path d="${poly(cadreP(-l * .3, -h * .3, l * .46, h * .6).map(R))}" fill="${c === S.ink ? S.paper : c === S.paper ? S.ink : encre(c)}"/>`; }
    /** une église : une croix, comme sur les vieux plans */
    function eglise(S, x, y, r, {c = S.line, a = 0, lw = 0, sh = 0} = {}) { const R = tourne(x, y, a), P = [[-1, -.28], [.05, -.28], [.05, -.62], [.5, -.62], [.5, -.28], [.86, -.28], [1.08, 0], [.86, .28], [.5, .28], [.5, .62], [.05, .62], [.05, .28], [-1, .28]].map(([m, n]) => R([m * r, n * r])); return forme(S, poly(P), {fill: c, lw, sh}); }
    /** une barque : la coque pointue et son banc */
    function barque(S, x, y, r, {c = S.paper, a = 0, lw = S.trait * .75, voile = ''} = {}) { const R = tourne(x, y, a), P = [[-1, -.34], [.35, -.34], [1, 0], [.35, .34], [-1, .34]].map(([m, n]) => R([m * r, n * r])); return forme(S, poly(P), {fill: c, lw}) + (voile ? forme(S, poly([[-.55, -.9], [.4, 0], [-.55, .9]].map(([m, n]) => R([m * r, n * r]))), {fill: voile, lw}) : trait([[-.35, -.34], [-.35, .34]].map(([m, n]) => R([m * r, n * r])), {c: S.line, w: lw * .8})); }
    /** un pion : une personne ; p : sa photo (data:), texte : ses initiales */
    function pion(S, x, y, r, {c = S.paper, texte: t = '', anneau = true, lw = Math.max(1.4, r * .15), sh = r * .22, photo = '', id = ''} = {}) {
        const k = t ? (globalThis.LCNDA_UI?.inkOn?.(c) || encre(c)) : encre(c); return rond(S, x, y, r - lw / 2, {fill: c, lw, sh: S.ombre > 0 ? sh * Math.min(1.6, S.v.om) : 0}) + (photo && id ? `<defs><clipPath id="${id}">${`<path d="${dRond(x, y, r - lw)}"/>`}</clipPath></defs><g clip-path="url(#${id})"><image href="${esc(photo)}" x="${q(x - r)}" y="${q(y - r)}" width="${q(2 * r)}" height="${q(2 * r)}" preserveAspectRatio="xMidYMin slice"/></g>${trait(dRond(x, y, r - lw / 2), {c: S.line, w: lw})}`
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
    const PETIT = .8, sous = z => Math.max(z * PETIT, Math.min(z, 9)) /* la deuxième ligne : jamais sous 9 pixels */, mesure = (L, z) => [Math.max(...L.map((s, i) => larg(s, i ? sous(z) : z, i ? 600 : 800))), L.reduce((h, _, i) => h + (i ? sous(z) * 1.2 : z * 1.16), 0)];
    const lignesDe = L => (Array.isArray(L) ? L : [L]).filter(t => t !== '' && t !== null && t !== undefined).map(String);
    /** la place que prendra une étiquette entière, avec son bord et sa bande : [l, h] */
    function taille(L, {s: z = 14, px = z * .5, py = z * .24, bande = '', bl = z * .5} = {}) { L = lignesDe(L); if (!L.length) return [0, 0]; const [l, h] = mesure(L, z); return [l + 2 * px + (bande ? bl : 0), h + 2 * py]; }
    /** une étiquette : des lignes dans une boîte pleine, cernée ; a : 'middle' (x au milieu), 'start', 'end' ; y au milieu ; bande : une couleur à gauche → {svg, w, h, x, y} */
    function etiquette(S, x, y, L, {s: z = 14, fond = S.fiche, c = '', gris = '', sh = 0, a = 'middle', px = z * .5, py = z * .24, lw = Math.max(1.2, S.trait * .7), line = S.line, r = 0, it = false, bande = '', bl = z * .5} = {}) {
        L = lignesDe(L); if (!L.length) return {svg: '', w: 0, h: 0, x, y}; const [l, h0] = mesure(L, z), b = bande ? bl : 0, w = l + 2 * px + b, h = h0 + 2 * py, X = a === 'start' ? x + w / 2 : a === 'end' ? x - w / 2 : x, clairF = [S.fiche, S.paper, S.soft, S.pale, S.tendre].includes(fond), col = c || (clairF ? S.ink : encre(fond)); let yy = y - h0 / 2;
        const t = L.map((s, i) => { const k = i ? sous(z) : z, hh = k * (i ? 1.2 : 1.16), out = texte(S, X + b / 2, yy + hh / 2 + k * .04, s, {s: k, c: i ? gris || (clairF ? S.grey : col) : col, w: i ? 600 : 800, it}); yy += hh; return out; }).join(''), g = bloc(S, X - w / 2, y - h / 2, w, h, {fill: fond, lw, sh, line}) + (b ? `<path d="${dRect(X - w / 2 + lw / 2, y - h / 2 + lw / 2, b - lw / 2, h - lw)}" fill="${bande}"/>` + trait(`M${q(X - w / 2 + b)} ${q(y - h / 2)}v${q(h)}`, {c: line, w: lw * .8}) : '') + t;
        return {svg: r ? `<g transform="rotate(${q(r)} ${q(X)} ${q(y)})">${g}</g>` : g, w: r % 180 ? h : w, h: r % 180 ? w : h, x: X, y};
    }

    /** un nom écrit le long d'une ligne (une rue, une rivière) : un seul texte, toujours à l'endroit ; t : où est son milieu (0 à 1) ; dy : plus bas ou plus haut que la ligne ; libre : les places déjà prises (P.places) : le nom glisse le long de la ligne pour les éviter, puis prend la sienne ; '' quand il n'a pas la place */
    function lelong(S, P, s, {s: z = 12, c = S.ink, w = 800, t = .5, dy = 0, it = false, marge = z * .4, libre: Q = null} = {}) {
        if (Q) { const l = larg(s, z, w), pas = z * .7, n = Math.ceil(l / pas), L = D.suivre(P, 2), tot = L.length * 2; for (const v of [t, .5, .35, .65, .2, .8, 0, 1]) { const m = clamp(v * tot, l / 2 + marge, tot - l / 2 - marge), B = Array.from({length: n + 1}, (_, i) => L[clamp(Math.round((m - l / 2 + l * i / n) / 2), 0, L.length - 1)]); if (tot < l + 2 * marge || !B[0]) return ''; if (!B.every(p => Q.libre(p.x, p.y, z * .9, z * .9))) continue; B.forEach(p => Q.prend(p.x, p.y, z * .9, z * .9)); return lelong(S, P, s, {s: z, c, w, t: m / tot, dy, it, marge}); } return ''; }
        const l = larg(s, z, w), C = [0]; for (let i = 1; i < P.length; i++) C.push(C[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const tot = C[C.length - 1]; if (!s || !(tot >= l + 2 * marge)) return '';
        const at = v => { v = clamp(v, 0, tot); let i = 1; while (i < C.length - 1 && C[i] < v) i++; const k = (v - C[i - 1]) / (C[i] - C[i - 1] || 1); return [lerp(P[i - 1][0], P[i][0], k), lerp(P[i - 1][1], P[i][1], k)]; }, m = clamp(t * tot, l / 2 + marge, tot - l / 2 - marge), n = Math.max(4, Math.ceil(l / (z * 1.2))); let L = Array.from({length: n + 1}, (_, i) => at(m - l / 2 + l * i / n));
        const [A, B] = [L[0], L[n]], lon = hyp(B[0] - A[0], B[1] - A[1]) || 1, ecart = Math.max(...L.map(p => Math.abs((B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])) / lon)); let a = Math.atan2(B[1] - A[1], B[0] - A[0]) / RAD; const envers = a > 90.5 || a < -89.5; if (envers) { L.reverse(); a += a > 0 ? -180 : 180; }
        if (ecart < z * .12) { const R = tourne((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, a), [x, y] = R([0, dy + z * .04]); return texte(S, x, y, s, {s: z, c, w, r: a, it}); }
        // la ligne tourne : le texte la suit, posé un peu plus bas qu'elle pour que ses lettres soient au milieu ; un seul texte, que « Refaire » change d'un coup
        const [X, Y] = at(m), bout = z * .9, K = [at(m - l / 2 - bout), ...(envers ? L.slice().reverse() : L), at(m + l / 2 + bout)]; if (envers) K.reverse(); const Z = K.map((p, i) => { const g = K[Math.max(0, i - 1)], o = K[Math.min(K.length - 1, i + 1)], x = o[0] - g[0], y = o[1] - g[1], r = hyp(x, y) || 1, e = z * .35 + dy; return [p[0] - y / r * e - X, p[1] + x / r * e - Y]; });
        const d = D.lisse(Z, false), V0 = S.ids || new Map(), h = 'vhl' + D.hash(d).toString(36), k = (V0.get(h) || 0) + 1, id = k > 1 ? `${h}-${k}` : h; V0.set(h, k);
        return `<defs><path id="${id}" d="${d}"/></defs><text transform="translate(${q(X)} ${q(Y)})" font-size="${q(z)}" text-anchor="middle" font-weight="${w}" fill="${esc(c)}"${it ? ' font-style="italic"' : ''}><textPath href="#${id}" startOffset="50%">${esc(s)}</textPath></text>`;
    }
    /**
     * Des étiquettes qui se placent toutes seules, sans se toucher ni sortir du plateau : les plus importantes d'abord, tout contre leur marque, puis un peu plus loin avec un petit trait, puis un peu plus petites.
     *   L : [{x, y (la marque, dans le plateau), r (son rayon), t (le texte, ou ses lignes), s (sa taille), n (son importance), cote ('d', 'g', 'h', 'b' ou 'c' : le côté essayé d'abord), o (ce que prend etiquette : fond, c, bande…)}]
     *   libre : les places déjà prises (P.places) · loin : jusqu'où aller (0 : jamais de petit trait) · min : la plus petite taille permise
     * → {L : dans le même ordre, {x, y, w, h, s, svg} ou null quand la place manque ; svg : tout ; manque : combien n'ont pas trouvé de place (à dire dans la note, jamais à cacher)}
     */
    function placer(S, L, {libre: Q = places(S), loin = 2, min = 9, petit = .84, marques = true} = {}) {
        const mg = Q.marge ?? 3, out = L.map(() => null); if (marques) L.forEach(l => { if (l.r > 0 && l.cote !== 'c') Q.prend(l.x, l.y, 2 * l.r, 2 * l.r); });
        const essais = (l, w, h) => { const e = (l.r || 0) + 2 * mg + .6, X = e + w / 2, Y = e + h / 2, C = {d: [X, 0], g: [-X, 0], h: [0, -Y], b: [0, Y], hd: [X, -h * .8], bd: [X, h * .8], hg: [-X, -h * .8], bg: [-X, h * .8]}, P = Object.keys(C); if (l.cote === 'c') return [[0, 0]]; if (C[l.cote]) P.sort((a, b) => (b === l.cote) - (a === l.cote)); return P.map(k => C[k]); };
        /** le petit trait, de la marque à l'étiquette : ce qu'il traverse doit être libre */
        const fil = (l, x, y, w, h) => { const dx = x - l.x, dy = y - l.y, lon = hyp(dx, dy), k = Math.min(w / 2 / Math.max(1e-6, Math.abs(dx)), h / 2 / Math.max(1e-6, Math.abs(dy))), a = (l.r || 0) / lon, b = 1 - k; return b > a ? [[l.x + dx * a, l.y + dy * a], [l.x + dx * b, l.y + dy * b]] : null; };
        L.map((l, i) => i).sort((a, b) => (L[b].n || 0) - (L[a].n || 0) || a - b).forEach(i => {
            const l = L[i], T0 = lignesDe(l.t); if (!T0.length) { out[i] = {x: l.x, y: l.y, w: 0, h: 0, s: 0, svg: ''}; return; } const z0 = l.s || 13;
            for (const z of [...new Set([z0, Math.max(Math.min(z0, min), z0 * petit)])]) {
                const o = {...(l.o || {}), s: z}, [w, h] = taille(T0, o); let P = null, F = null; for (const [a, b] of essais(l, w, h)) if (Q.libre(l.x + a, l.y + b, w, h)) { P = [l.x + a, l.y + b]; break; }
                for (let k = 1; !P && k <= loin && l.cote !== 'c'; k++) for (let j = 0; j < 16 && !P; j++) { const t = (j % 2 ? -1 : 1) * Math.ceil(j / 2) * PI / 8, e = (l.r || 0) + mg + z * 1.5 * k, x = l.x + cos(t) * (e + w / 2), y = l.y + sin(t) * (e + h / 2); if (!Q.libre(x, y, w, h)) continue; const f = fil(l, x, y, w, h); if (!f) continue; const [A, B] = f; let ok = true; for (let m = 1; ok && m < 9; m++) { const X = lerp(A[0], B[0], m / 9), Y = lerp(A[1], B[1], m / 9); if (hyp(X - l.x, Y - l.y) > (l.r || 0) * 1.42 + mg * 2.2 && !Q.libre(X, Y, 1, 1)) ok = false; } if (ok) { P = [x, y]; F = f; } }
                if (!P) continue; Q.prend(...P, w, h); if (F) for (let m = 1; m < 6; m++) Q.prend(lerp(F[0][0], F[1][0], m / 6), lerp(F[0][1], F[1][1], m / 6), 1, 1); out[i] = {x: P[0], y: P[1], w, h, s: z, svg: (F ? trait(F, {c: S.line, w: Math.max(1, S.fin)}) : '') + etiquette(S, ...P, T0, o).svg}; return;
            }
        });
        return {L: out, svg: out.map(p => p?.svg || '').join(''), manque: out.filter(p => !p).length};
    }

    /* ═════════ La scène : le plateau posé sur la page ═════════ */
    const RATIOS = {carre: 1, large: 1.5, tres: 2.1, debout: .76};
    /* 🖼 Format (A4 debout, A4 couché, téléphone, mes centimètres…) : l'image entière prend la forme choisie. Le titre, la légende et les notes ont leur place,
     * le plateau remplit ce qui reste. On dessine donc d'abord pour mesurer ; la mesure sert à toutes les images d'un film (ni l'année ni le cadrage n'y changent rien).
     * Un essai qui attend un fichier (des frontières) rend sa forme : le vrai dessin attend alors le même fichier, puis se refait. */
    let large = 0, vue = null; const mesures = new Map(); // large : la largeur de l'image demandée · vue : le dernier plateau dessiné
    function suivre() {
        const DR = ext.diagramRender; if (!DR || DR.prepare?.__plan) return; const avant = typeof DR.prepare === 'function' ? DR.prepare : null;
        DR.prepare = Object.assign((s, kind, W) => { const p = avant ? avant(s, kind, W) : null; large = V.plat(p?.spec || s) && !(p?.kind && p.kind !== kind) ? W : 0; return p; }, avant, {__plan: true});
    }
    function plateau(spec) {
        const R = V.forme?.(spec), W = large, DR = ext.diagramRender; if (!R || !W || !DR) return 0;
        const {format, __year, avance, vhImgs, ...o} = spec.o, {z, r, cx, cy, ...vh} = o.vh || {}, s = {...spec, o: {...o, vh}}, cle = `${W} ${R} ${JSON.stringify(s)}`; if (mesures.has(cle)) return mesures.get(cle);
        let pr = R, fini = true; for (let i = 0; i < 3; i++) {
            vue = null; const t = DR.svg({...s, o: {...s.o, ...(vhImgs ? {vhImgs} : {}), __pr: pr}}, W), m = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(t); if (!m || !vue) return m ? pr : 0; fini = fini && !/data-geo-wait=/.test(t);
            const l = vue.W - vue.ox, n = l / (Math.max(m[1] / R - (m[2] - vue.H), l * (W < 520 ? .7 : .42)) - vue.oy), pareil = Math.abs(n - pr) < .003; pr = n; if (pareil) break;
        }
        if (fini) { mesures.set(cle, pr); if (mesures.size > 24) mesures.delete(mesures.keys().next().value); } return pr;
    }
    function scene(spec, W, fs, {ratio = 1.4, mini: serre = .78} = {}) {
        const v0 = V.read(spec), mini = W < 520, r0 = Number(spec?.o?.__pr) || plateau(spec) || RATIOS[v0.pf] || (typeof ratio === 'function' ? ratio(spec) : ratio) * (mini ? serre : 1), S = style(spec, W), m = S.gros / 2, ox = Math.abs(S.dx) * S.ombre, oy = Math.abs(S.dy) * S.ombre;
        const w = W - 2 * m - ox - 2, H = Math.round((W - ox) / r0 + oy), h = H - 2 * m - oy - 2, av = spec?.o?.avance, o = V.vals(spec), u = w / 1000;
        return {...S, spec, W, H, fs, o, X0: m + 1 + (S.dx < 0 ? ox : 0), Y0: m + 1 + (S.dy < 0 ? oy : 0), w, h, u, k: Math.sqrt(w * h) / 1000, mini, ids: new Map(), av: av === undefined || av === null || av === '' || !Number.isFinite(Number(av)) ? 1 : clamp(Number(av), 0, 1), f: sel => D.rnd(spec, sel), cam: D.cam(spec, w, h, {sans: ['i']})};
    }
    /** les places prises par les étiquettes : libre(x, y, l, h) dit si elle tient dans le plateau sans rien toucher, prend(…) la réserve */
    function places(S, marge = 3, bord = 1) { // bord : la distance gardée entre une étiquette et le bord du plateau (S.bord : sans toucher le tour noir)
        const lim = Math.max(1, bord - marge - .01), L = [], hit = (a, b, c, d) => L.some(p => a < p[2] && c > p[0] && b < p[3] && d > p[1]);
        return {L, marge, libre: (x, y, l, h, bord = true) => { const a = x - l / 2 - marge, b = y - h / 2 - marge, c = x + l / 2 + marge, d = y + h / 2 + marge; return (!bord || (a >= lim && b >= lim && c <= S.w - lim && d <= S.h - lim)) && !hit(a, b, c, d); }, prend: (x, y, l, h) => { L.push([x - l / 2 - marge, y - h / 2 - marge, x + l / 2 + marge, y + h / 2 + marge]); return true; }};
    }
    /** le plan fini : le plateau (son ombre, sa feuille, son motif), le dessin, les étiquettes, puis le tour noir par-dessus */
    function rendu(S, {fill = S.paper, motif: m = S.v.ms, mc = S.mid, dessin = '', dessus = '', nu = false, ...reste}) {
        const pc = ext.diagramTard.pc, {X0, Y0, w, h} = S, libre = S.cam.neutre, id = ext.diagramTard.idOf?.(S.spec, 'plan') || 'vhplan', at = s => (s ? `<g transform="translate(${q(X0)} ${q(Y0)})">${s}</g>` : '');
        const fond = nu ? '' : pc('fond', T('Le plateau'), bloc(S, X0, Y0, w, h, {fill, lw: S.gros, sh: S.ombre, motif: m, mc})), dans = libre ? at(dessin) : `<defs><clipPath id="${id}"><rect x="${q(X0)}" y="${q(Y0)}" width="${q(w)}" height="${q(h)}"/></clipPath></defs><g clip-path="url(#${id})">${at(S.cam.scene(dessin))}</g>`, e = S.gros * 1.5;
        const tour = nu ? '' : pc('tour', T('Le tour du plateau'), trait(dRect(X0, Y0, w, h), {c: S.line, w: S.gros}) + (S.v.bo === 'double' ? trait(dRect(X0 + e, Y0 + e, w - 2 * e, h - 2 * e), {c: S.line, w: S.fin}) : ''));
        vue = {W: S.W, H: reste.h || S.H, ox: Math.abs(S.dx) * S.ombre, oy: Math.abs(S.dy) * S.ombre};
        return {h: S.H, legend: [], ...reste, svg: fond + dans + (S.v.bo === 'aucun' ? '' : tour) + at(dessus)};
    }
    suivre();
    /** un plan sans données : le plateau, et une phrase qui dit quoi faire */
    function vide(S, phrase, desc = phrase) { const z = clamp(S.fs * 1.4, 13, 26), L = ext.diagramLot17.H.wrap(T(phrase), S.w * .8, z, 6); return rendu(S, {motif: 'uni', desc: T(desc), dessus: ext.diagramTard.pc('message', T('Le message'), L.map((s, i) => texte(S, S.w / 2, S.h / 2 + (i - (L.length - 1) / 2) * z * 1.3, s, {s: z, w: 700})).join(''))}); }

    /** une phrase sous le dessin : jamais coupée avant « : ; ? ! », ni juste après un guillemet ouvrant */
    const insec = s => String(s ?? '').replace(/ (?=[:;?!»])/g, '\u00a0').replace(/« /g, '«\u00a0');

    V.plan = {insec, CLAIR, SOMBRE, BLANC, NOIR, BRANCHES, MOTIFS, fixe, style, scene, places, rendu, vide, encre, lum, motif, forme, bloc, rond, trait, route, borne, borneLigne, auBord, courant, image, arbres, maison, fenetres, mairie, pont, voiture, eglise, barque, pion, croix, coche, fleche, dEtoile, dRect, dRond, cadreP, tourne, texte, etiquette, taille, placer, lelong, mesure, coupe, larg};
})();
