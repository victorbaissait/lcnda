/* LCNDA — 🗺️✍ Cartes à mots : le moteur (des mots écrits en grand dans des formes). Pur calcul : ni canvas, ni page, ni Internet ; marche dans Node.
 * Employé par heritage-diagram-cartes-mots-a.js (cartes 1 à 6) et heritage-diagram-cartes-mots-b.js (cartes 7 à 14).
 * Même entrée → même sortie, au chiffre près. Les largeurs de texte sont ESTIMÉES (comme H.textW), avec un facteur par police.
 *
 * window.LCNDA_CARTES_MOTS (Node : require('…/app-cartes-mots-core.js')) = {
 *
 *  ── Une forme ── {rings: [anneau…]} en pixels, y vers le bas ; un anneau = [[x, y]…] ou [x, y, x, y…] (Float64Array). Les trous sont des anneaux
 *     comme les autres (règle pair-impair). Garde le même objet « rings » d'un appel à l'autre : les calculs déjà faits y restent attachés.
 *   anneaux(d) → rings d'un tracé « M x y L x y … Z » (ce que rend ext.diagramCartes.drawBase(…).zones[i].d)
 *   trace(rings) → le tracé SVG ; boite(rings) → [x0, y0, x1, y1] ; aire(anneau) → surface signée
 *   ancre(rings, cadre?) → [x, y] : le point bien au milieu (là où la forme est la plus large), toujours dedans
 *   dedans(rings, x, y) → bool
 *
 *  ── Le mot dans la forme ──
 *   ajuste(rings, texte, o) → null (forme vide) ou F = {s: taille, x, y: centre, a: angle (radians), deg, L: [{t, k, w, y…}], w, h}
 *     o.police 'gras'… (POLICES) ou {css, poids, k: largeur} ; o.max 70 ; o.lignes 4 (1 à 6) ; o.marge 2.2 (pixels libres jusqu'au bord, à gauche et à droite) ; o.haut .5 (la même chose au-dessus et dessous, en part de la marge) ;
 *     o.sens 'auto' (debout si c'est étroit) | 'droit' | 'forme' (penché comme elle) ; o.maj (capitales) ; o.sur (petit texte au-dessus) ;
 *     o.cadre [x0, y0, x1, y1] : ce qu'on voit de la carte ; « / » dans le texte force le passage à la ligne.
 *     texte peut être une liste de lignes : [{t, k: taille relative, c: couleur…}] (elles ne sont alors pas recoupées ; leurs champs reviennent dans F.L).
 *   lignes(F) → [{t, x, y, taille, deg, i, l}] : un <text> par ligne, text-anchor="middle", y = ligne de base, à tourner de deg autour de (x, y)
 *   mesure(texte, police) → {w, a: hauteur au-dessus de la ligne, d: dessous} pour une taille de 1 ; plie(texte, police, taille, largeur) → [lignes]
 *   coupes(texte, police, max, sur) → les découpages possibles ; bloc(lignes, police) → {L, h, w} pour une taille de 1
 *   grille(rings, angle, cadre) → la forme en petites cases {nx, ny, u, x0, y0, T: distance au bord en cases, n, cx, cy, axe, long, list, S} ;
 *   tient(G, bloc, taille, marge, haut) → la case où le bloc tient, ou -1 ; retour(G, case) → [x, y]
 *
 *  ── Toute une carte ──
 *   place({L, H, formes: [{cle, nom, mot, rings, petit?}], police, max, min, sens, lignes, marge, haut, maj, noms, petits, plancher, cadres, obstacles, taille, nb, loin, large, nbListe, surVides}) →
 *     {dedans: [{f, F}], traits: [{f, lignes, nom, x, y, w, h, taille, ancre: [x, y], bout: [x, y], anchor, tx, ty: [y de chaque ligne], nomY}], liste: [{f, n, t, x, y}], tus: [f]}
 *     Dans l'ordre pour chaque mot : écrit dedans s'il tient à « min » ou plus ; sinon un trait de rappel vers une place libre (petits: 'trait') ;
 *     sinon un numéro et la liste (petits: 'liste' : toujours ça ; 'petit' : écrit tout petit). cadres : [[x, y, w, h]…] des vignettes (on n'y écrit pas),
 *     noms : le nom de la zone au-dessus du mot (mot en une seule chaîne). forme.texte : ce qu'on écrit au bout du trait ou dans la liste (sinon le mot).
 *     forme.repli : un texte plus court, essayé dans la forme avant le trait et la liste (revient dans « dedans » avec repli: true).
 *     forme.discret : le mot (un « ? ») s'écrit s'il tient dans sa forme, sinon rien : ni trait ni liste.
 *     nbListe : combien de mots au plus dans la liste (sans limite si absent) ; forme.poids : les plus grands d'abord, pour les traits et la liste. Les autres : « tus » → [formes].
 *     surVides: true (communes) : les textes au bout d'un trait peuvent se poser sur les formes sans mot.
 *     Dans un mot fait de lignes, {t, k, acc: true} est une ligne accessoire : laissée de côté quand elle ferait moins de 8,6 pixels. taille, nb, loin, large : texte des traits, leur nombre, leur longueur, leur largeur au plus.
 *   rappels({L, H, formes, petits: [{f, t}], …}) → {traits, reste} (la partie « traits » seule)
 *   liste(textes, largeur, taille, police, colonnes) → {lignes: [{t, x, y, i, suite}], h, taille} : la liste numérotée, pliée, en colonnes
 *
 *  ── Réunir des zones ── (les anneaux doivent avoir EXACTEMENT les mêmes points le long d'une limite commune : ceux du fond, zone.polys.flat(), en degrés)
 *   voisines([rings…]) → [[i, j]…] ; grappes(n, cle(i), paires) → [[i, i…]…] les voisines de même clé (clé vide : seule)
 *   reunit([rings…]) → rings de l'union : les limites communes disparaissent
 *
 *  ── Les mots de l'utilisateur ──
 *   plat(texte) → sans accents ni majuscules ; coupe('Bretagne : crêpes') → ['Bretagne', 'crêpes'] (« : », « ; », « = », « → », tabulation)
 *   trouve(zones, nom) → {z, choix} : z = null si inconnu ; choix = les homonymes quand le nom ne suffit pas. zones : [{id, name, alt?, parent?, parentName?}] ;
 *     on accepte le nom, le code, « Saint-Martin (32) », « Saint-Martin (Gers) », « Saint-Martin, Gers »
 *   lisListe(texte, zones) → {mots: [{id, mot, suite, ligne}], inconnus: [{nom, mot, ligne}], ambigus: [{nom, mot, choix, ligne}]} ; ecrisListe([[nom, mot]…]) → texte
 *
 *  ── L'allure ── POLICES, HABILLAGES (couleurs de la maquette), couleurs : encre(fond) → texte lisible, melange(a, b, t), clarte(c)
 * } — Essai : tests/test-diagrammes-cartes-mots-a.js.
 */
(root => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const clamp = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(v) ? v : a));
    const r1 = v => Math.round((Number.isFinite(v) ? v : 0) * 10) / 10;
    const plat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').toLowerCase().replace(/[’'`]/g, ' ').replace(/[^a-z0-9]+/g, ' ').trim();

    /* ═════════ Les couleurs ═════════ */
    const rgb = c => { let h = String(c || '').replace('#', ''); if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, x => x + x); return /^[0-9a-f]{6}/i.test(h) ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : [136, 136, 136]; };
    const hex = a => '#' + a.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
    const melange = (a, b, t) => { const A = rgb(a), B = rgb(b), k = clamp(t, 0, 1); return hex(A.map((v, i) => v + (B[i] - v) * k)); };
    const clarte = c => { const [r, g, b] = rgb(c).map(v => ((v /= 255) < .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
    /** le texte lisible sur ce fond (blanc un peu favorisé : il est plus beau sur les couleurs vives) */
    const encre = (fond, sombre = '#1f1913', clair = '#ffffff') => { const l = clarte(fond); return 1.05 / (l + .05) > (l + .05) / (clarte(sombre) + .05) * .8 ? clair : sombre; };

    /** les habillages : fond, contour, encre des titres et des traits, zone sans mot, matière et quatre couleurs de départ */
    const HABILLAGES = {
        papier: {nom: 'Papier découpé', fond: '#efe3cc', trait: '#fffaf0', ep: 3.5, encre: '#3b2a1d', vide: '#dccdb0', matiere: 'papier', pal: ['#1f6f78', '#c9492f', '#eab54d', '#6f4a7e']},
        ecole: {nom: 'Carte d’école', fond: '#c3dde8', trait: '#40372a', ep: 1.8, encre: '#2b241a', vide: '#f4ecd8', matiere: 'teinte', pal: ['#f2a48f', '#f5d676', '#a5cc90', '#c6abd8']},
        affiche: {nom: 'Affiche', fond: '#f6efe0', trait: '#152238', ep: 4, encre: '#152238', vide: '#d8d2c2', matiere: 'plat', pal: ['#15616d', '#ff7d00', '#78290f', '#6fa58f']},
        nuit: {nom: 'Nuit', fond: '#0b1226', trait: '#8fb7ff', ep: 1.6, encre: '#eaf1ff', vide: '#141d36', matiere: 'lueur', pal: ['#1b3a6b', '#5b2a6e', '#0f5e63', '#7a3b1d']},
        craie: {nom: 'Craie', fond: '#26352f', trait: '#f1efe6', ep: 2.4, encre: '#f4f1e6', vide: '#31453d', matiere: 'craie', pal: ['#e8a0a8', '#f3dd8b', '#9fd0e6', '#b9dfa8']},
        encre: {nom: 'Noir et blanc', fond: '#ffffff', trait: '#111111', ep: 2.2, encre: '#111111', vide: '#f6f6f6', matiere: 'trame', pal: ['#ffffff', '#e4e4e4', '#c9c9c9', '#4a4a4a']},
    };

    /* ═════════ Les lettres : des largeurs estimées ═════════
     * k : largeur par rapport à H.textW (qui vaut pour une linéale grasse) ; mono : toutes les lettres de cette largeur ; h : hauteur des lettres.
     * Chaque pile finit par des polices de même largeur : si la première manque sur l'ordinateur, le mot tient encore dans sa zone. */
    const POLICES = {
        gras: {nom: 'Grasse', css: 'Inter,"Arial Black","Segoe UI Black","Helvetica Neue",Arial,sans-serif', poids: 900, k: 1.14},
        affiche: {nom: 'Affiche', css: 'Impact,Haettenschweiler,"Franklin Gothic Bold","Avenir Next Condensed","Roboto Condensed",Inter,Arial,sans-serif', poids: 800, k: 1.05, h: 1.06},
        etroite: {nom: 'Étroite', css: '"Arial Narrow","Avenir Next Condensed","Roboto Condensed","Liberation Sans Narrow",Calibri,Carlito,sans-serif-condensed,sans-serif', poids: 700, k: .92},
        ronde: {nom: SENS('Ronde', 'rounded'), css: '"Arial Rounded MT Bold","Trebuchet MS",Nunito,ui-rounded,Carlito,sans-serif', poids: 700, k: 1.08},
        livre: {nom: 'Livre', css: 'Georgia,"Bitstream Charter","DejaVu Serif",serif', poids: 700, k: 1.17},
        italique: {nom: 'Livre penché', css: 'Georgia,"Bitstream Charter","DejaVu Serif",serif', poids: 700, k: 1.17, penche: true},
        machine: {nom: 'Machine à écrire', css: '"Courier New","Courier 10 Pitch","Liberation Mono",monospace', poids: 700, k: 1, mono: .61},
        main: {nom: 'À la main', css: '"Chalkboard SE","Bradley Hand","Comic Sans MS","Comic Neue",cursive', poids: 700, k: 1.12},
    };
    const policeDe = p => (p && typeof p === 'object' ? p : POLICES[p] || POLICES.gras);
    const largeurs = new Map();
    /** la largeur d'un texte de taille 1, comme H.textW (les capitales accentuées comptent comme des capitales) */
    function textW(s) {
        s = String(s ?? ''); let w = largeurs.get(s); if (w !== undefined) return w; w = 0;
        for (const ch of s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) w += /[ilI.,:;'’!|]/.test(ch) ? .28 : /[mwMW@—Œœ]/.test(ch) ? .85 : /[A-Z]/.test(ch) ? .66 : /\s/.test(ch) ? .3 : /[\u{1F000}-\u{1FFFF}☀-➿]/u.test(ch) ? 1.1 : .55;
        if (largeurs.size > 6000) largeurs.clear(); largeurs.set(s, w); return w;
    }
    function mesure(t, police) {
        const p = policeDe(police), s = String(t ?? ''), h = p.h || 1;
        const a = /[ÀÁÂÃÄÅÇÈÉÊËÌÍÎÏÒÓÔÕÖÙÚÛÜÝ]/.test(s) ? .93 : /[^acegmnopqrsuvwxyz.,:;_\-\s]/.test(s) ? .75 : .57;
        return {w: p.mono ? [...s].length * p.mono : textW(s) * (p.k || 1), a: a * h, d: /[gjpqyQÇç,;()[\]{}|@]/.test(s) ? .21 * h : .02};
    }

    /* ═════════ Les formes ═════════ */
    const plats = r => typeof r?.[0] === 'number'; // [x, y, x, y…]
    const point = (r, i, f) => (f ? [r[i * 2], r[i * 2 + 1]] : r[i]);
    const nbPts = r => (plats(r) ? r.length / 2 : r.length);
    /** les anneaux d'un tracé fait de M, L et Z (absolus) : ceux des cartes */
    function anneaux(d) {
        const out = []; for (const part of String(d || '').split(/[Mm]/)) { if (!part.trim()) continue; const n = part.match(/-?\d*\.?\d+(?:e-?\d+)?/gi); if (!n || n.length < 6) continue; const r = []; for (let i = 0; i + 1 < n.length; i += 2) r.push([+n[i], +n[i + 1]]); out.push(r); }
        return out;
    }
    const trace = rings => rings.map(r => { const f = plats(r), n = nbPts(r); let s = ''; for (let i = 0; i < n; i++) { const p = point(r, i, f); s += (i ? 'L' : 'M') + r1(p[0]) + ' ' + r1(p[1]); } return n > 2 ? s + 'Z' : ''; }).join('');
    function boite(rings) {
        let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
        for (const r of rings || []) { const f = plats(r), n = nbPts(r); for (let i = 0; i < n; i++) { const x = f ? r[i * 2] : r[i][0], y = f ? r[i * 2 + 1] : r[i][1]; if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } }
        return a === Infinity ? [0, 0, 0, 0] : [a, b, c, d];
    }
    const aire = r => { const f = plats(r), n = nbPts(r); let s = 0; for (let i = 0, j = n - 1; i < n; j = i++) { const p = point(r, i, f), q = point(r, j, f); s += q[0] * p[1] - p[0] * q[1]; } return s / 2; };
    function dedans(rings, x, y) {
        let ok = false; for (const r of rings || []) { const f = plats(r), n = nbPts(r); for (let i = 0, j = n - 1; i < n; j = i++) { const p = point(r, i, f), q = point(r, j, f); if ((p[1] > y) !== (q[1] > y) && x < p[0] + (y - p[1]) / (q[1] - p[1]) * (q[0] - p[0])) ok = !ok; } } return ok;
    }
    const MEM = new WeakMap(), memoire = rings => { let m = MEM.get(rings); if (!m) MEM.set(rings, m = new Map()); return m; };

    /** les anneaux en [x, y, x, y…], une seule fois par forme */
    const enPlat = rings => { const M = memoire(rings); let p = M.get('plat'); if (!p) { p = rings.map(r => { if (plats(r)) return r; const o = new Float64Array(r.length * 2); for (let i = 0; i < r.length; i++) { o[i * 2] = r[i][0]; o[i * 2 + 1] = r[i][1]; } return o; }); M.set('plat', p); } return p; };
    /** où n lignes horizontales (la première en y0, puis tous les « pas ») coupent les anneaux : par ligne, les x rangés */
    function coupures(R, y0, pas, n) {
        const X = Array.from({length: n}, () => []);
        for (const r of R) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) {
            const ya = r[i + 1], yb = r[k + 1]; if (ya === yb) continue; const lo = ya < yb ? ya : yb, hi = ya < yb ? yb : ya, f = (r[k] - r[i]) / (yb - ya);
            for (let j = Math.max(0, Math.ceil((lo - y0) / pas)); j < n; j++) { const y = y0 + j * pas; if (y >= hi) break; if (y >= lo) X[j].push(r[i] + (y - ya) * f); }
        }
        for (const x of X) if (x.length > 2) x.sort((a, b) => a - b); else if (x.length === 2 && x[0] > x[1]) x.reverse();
        return X;
    }
    /** la forme (tournée de -angle) découpée en petites cases : quelles cases sont dedans, à quelle distance du bord, où est le milieu */
    function grille(rings, angle = 0, cadre = null) {
        const M = memoire(rings), cle = angle.toFixed(3) + (cadre ? '|' + cadre.join() : ''); if (M.has(cle)) return M.get(cle);
        const c = Math.cos(angle), s = Math.sin(angle), R0 = enPlat(rings), R = !angle ? R0 : R0.map(r => { const o = new Float64Array(r.length); for (let i = 0; i < r.length; i += 2) { o[i] = r[i] * c + r[i + 1] * s; o[i + 1] = r[i + 1] * c - r[i] * s; } return o; });
        let [x0, y0, x1, y1] = boite(R);
        if (cadre && !angle) { x0 = Math.max(x0, cadre[0]); y0 = Math.max(y0, cadre[1]); x1 = Math.min(x1, cadre[2]); y1 = Math.min(y1, cadre[3]); }
        const D = Math.max(x1 - x0, y1 - y0, 0), N = clamp(Math.round(D / 2.4), 28, 64), u = D / N || 1, nx = Math.max(1, Math.ceil((x1 - x0) / u)), ny = Math.max(1, Math.ceil((y1 - y0) / u)), I = new Uint8Array(nx * ny);
        if (D > 0) coupures(R, y0 + u / 2, u, ny).forEach((xs, j) => { for (let i = 0; i + 1 < xs.length; i += 2) { const A = Math.max(0, Math.ceil((xs[i] - x0) / u - .5)), B = Math.min(nx - 1, Math.floor((xs[i + 1] - x0) / u - .5)); if (B >= A) I.fill(1, j * nx + A, j * nx + B + 1); } });
        if (cadre && angle) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (I[j * nx + i]) { const X = x0 + (i + .5) * u, Y = y0 + (j + .5) * u, x = X * c - Y * s, y = X * s + Y * c; if (x < cadre[0] || y < cadre[1] || x > cadre[2] || y > cadre[3]) I[j * nx + i] = 0; }
        // S : combien de cases DEHORS dans un rectangle (image intégrale) ; T : distance au bord, en cases (tableau bordé d'une case vide)
        const W = nx + 1, S = new Int32Array(W * (ny + 1)), B = nx + 2, Q = new Float32Array(B * (ny + 2)), T = new Float32Array(nx * ny);
        for (let j = 0; j < ny; j++) { let r = 0; for (let i = 0; i < nx; i++) { r += 1 - I[j * nx + i]; S[(j + 1) * W + i + 1] = S[j * W + i + 1] + r; } }
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (I[j * nx + i]) { const k = (j + 1) * B + i + 1, a = Q[k - 1] + 1, b = Q[k - B] + 1, d = Q[k - B - 1] + 1.4, e = Q[k - B + 1] + 1.4; let m = a < b ? a : b; if (d < m) m = d; if (e < m) m = e; Q[k] = m; }
        let m = 0, cx = 0, cy = 0, n = 0, sx = 0, sy = 0, xx = 0, yy = 0, xy = 0;
        for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) if (I[j * nx + i]) {
            const k = (j + 1) * B + i + 1, a = Q[k + 1] + 1, b = Q[k + B] + 1, d = Q[k + B + 1] + 1.4, e = Q[k + B - 1] + 1.4; let v = Q[k]; if (a < v) v = a; if (b < v) v = b; if (d < v) v = d; if (e < v) v = e; Q[k] = v; T[j * nx + i] = v;
            if (v > m) { m = v; cx = i; cy = j; } n++; sx += i; sy += j; xx += i * i; yy += j * j; xy += i * j;
        }
        const mx = sx / (n || 1), my = sy / (n || 1), vx = xx / (n || 1) - mx * mx, vy = yy / (n || 1) - my * my, vxy = xy / (n || 1) - mx * my, tr = (vx + vy) / 2, dl = Math.sqrt(((vx - vy) / 2) ** 2 + vxy * vxy);
        // les cases rangées du milieu vers les bords (par anneaux) : la première où le mot tient est la plus belle
        const px = cx * .65 + mx * .35, py = cy * .65 + my * .35, bacs = [];
        for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (I[j * nx + i]) { const d = Math.round(Math.hypot(i - px, j - py) * 2); (bacs[d] || (bacs[d] = [])).push(j * nx + i); }
        const list = new Int32Array(n); let z = 0; for (const b of bacs) if (b) for (const q of b) list[z++] = q;
        const G = {c, s, a: angle, x0, y0, u, nx, ny, S, T, I, list, n, m, cx, cy, axe: .5 * Math.atan2(2 * vxy, vx - vy), long: Math.sqrt((tr + dl) / Math.max(.2, tr - dl))};
        M.set(cle, G); return G;
    }
    const retour = (G, q) => { const X = G.x0 + (q % G.nx + .5) * G.u, Y = G.y0 + (Math.floor(q / G.nx) + .5) * G.u; return [X * G.c - Y * G.s, X * G.s + Y * G.c]; };
    function ancre(rings, cadre = null) { const G = grille(rings, 0, cadre); if (G.n) return retour(G, G.cy * G.nx + G.cx); const b = boite(rings); return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]; }

    /* ═════════ Le mot : ses découpages en lignes, puis la plus grande taille ═════════ */
    // on évite de finir une ligne sur ces petits mots (français, puis anglais, espagnol, allemand, italien, portugais, polonais, néerlandais)
    const COURT = new Set('de du des la le les un une à au aux et en on il sa son ses ma mon mes ne se si par pour sur dans que qui plus trop très pas the a an of to in and el los las y del der die das und ein il lo gli di e o os as do da w z i na het een van'.split(' '));
    const colle = t => String(t ?? '').replace(/[^\S\u00a0]+/g, ' ').trim().replace(/ ([?!:;»…])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
    /** des lignes empilées, pour une taille de 1 : la ligne de base de chacune par rapport au centre du bloc */
    function bloc(L, police, serre = .17) {
        const M = L.map(l => { const o = typeof l === 'string' ? {t: l, k: 1} : {k: 1, ...l}, m = mesure(o.t, o.police || police); return {...o, w: m.w * o.k, a: m.a * o.k, d: m.d * o.k}; });
        const am = Math.max(...M.map(m => m.a / m.k)), dm = Math.max(...M.map(m => m.d / m.k)); let y = 0;
        M.forEach((m, i) => { m.a = am * m.k; m.d = dm * m.k; y += i ? serre * Math.max(m.k, M[i - 1].k) * .9 + m.a : m.a; m.y = y; y += m.d; }); M.forEach(m => { m.y -= y / 2; });
        return {L: M, h: y, w: Math.max(...M.map(m => m.w)), s2: Math.max(1e-6, M.reduce((s, m) => s + m.w * (m.a + m.d), 0))};
    }
    function coupes(texte, police, max = 4, sur = '') {
        const t = colle(texte), B = l => bloc(sur ? [{t: sur, k: .5, sur: true}, ...l.map(x => ({t: x, k: 1}))] : l, police), force = String(texte ?? '').split(/\s*[/\n]\s*/).map(colle).filter(Boolean);
        if (force.length > 1) return [{...B(force.slice(0, 6)), q: 1}];
        const w = t.split(/ +/).filter(Boolean), out = []; if (!w.length) return out;
        for (let n = 1; n <= Math.min(max, w.length); n++) {
            if (w.length > 11 && n > 3) break; if (w.length > 24 && n > 2) break;
            const C = [], rec = (i, l) => { if (l.length === n - 1) { C.push([...l, w.slice(i).join(' ')]); return; } for (let j = i + 1; j <= w.length - (n - 1 - l.length); j++) rec(j, [...l, w.slice(i, j).join(' ')]); }; rec(0, []);
            C.map(l => { const bad = l.slice(0, -1).filter(x => COURT.has(x.split(' ').pop().toLowerCase())).length; return {l, q: 1 - .07 * bad, m: Math.max(...l.map(x => mesure(x, police).w)) * (1 + .07 * bad)}; }).sort((a, b) => a.m - b.m).slice(0, 3).forEach(c => out.push({...B(c.l), q: c.q}));
        }
        return out;
    }
    /** la première case (en partant du milieu) où toutes les lignes tiennent à cette taille, ou -1 */
    function tient(G, A, s, marge, haut = .5) {
        const {u, nx, ny, S} = G, W = nx + 1, n = A.L.length, R = new Int32Array(n * 3);
        A.L.forEach((l, i) => { R[i * 3] = Math.ceil((s * l.w / 2 + marge) / u - .5); R[i * 3 + 1] = Math.floor((s * (l.y - l.a) - marge * haut) / u + .5); R[i * 3 + 2] = Math.ceil((s * (l.y + l.d) + marge * haut) / u - .5) + 1; });
        if (2 * R[0] + 1 > nx || R[n * 3 - 1] - R[1] > ny) return -1;
        sui: for (const q of G.list) {
            const i = q % nx, j = (q / nx) | 0;
            for (let k = 0; k < n; k++) { const h = R[k * 3], x0 = i - h, x1 = i + h + 1, y0 = j + R[k * 3 + 1], y1 = j + R[k * 3 + 2]; if (x0 < 0 || y0 < 0 || x1 > nx || y1 > ny || S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0]) continue sui; }
            return q;
        }
        return -1;
    }
    function ajuste(rings, texte, o = {}) {
        if (!rings?.length) return null; const max = clamp(o.max ?? 70, 1, 2000), sens = o.sens || 'auto', marge = o.marge ?? 2.2, cadre = o.cadre || null, haut = o.haut ?? .5, nl = clamp(Math.round(o.lignes || 4), 1, 6);
        const maj = t => (o.maj ? String(t ?? '').toLocaleUpperCase('fr') : t), T = Array.isArray(texte) ? texte.map(l => (typeof l === 'string' ? maj(l) : {...l, t: maj(l.t)})) : maj(texte);
        const M = memoire(rings), cle = 'F' + JSON.stringify([T, o.police ?? '', max, sens, marge, cadre, nl, o.sur || '', haut]); if (M.has(cle)) return M.get(cle);
        const G0 = grille(rings, 0, cadre), fin = F => { M.set(cle, F); return F; }; if (!G0.n) return fin(null);
        const C = Array.isArray(T) ? (T.length ? [{...bloc(T, o.police), q: 1}] : []) : coupes(T, o.police, nl, o.sur || ''); if (!C.length) return fin(null);
        const angles = [[0, 1]]; let ax = G0.axe; if (ax > Math.PI / 2.4) ax -= Math.PI;
        if (sens !== 'droit') { if (G0.long > 1.35 || sens === 'forme') angles.push([-Math.PI / 2, .7]); if ((G0.long > 1.6 || sens === 'forme') && Math.abs(ax) > .12 && Math.abs(ax) < 1.25) angles.push([ax, sens === 'forme' ? 1.15 : .8]); }
        let best = null;
        for (const [a, k] of angles) {
            const G = grille(rings, a, cadre), borne = A => Math.min(max, G.ny * G.u / A.h, G.nx * G.u / A.w, Math.sqrt(G.n / A.s2) * G.u); // au mieux : toute la boîte, toute la surface
            for (const A of [...C].sort((p, q) => borne(q) * q.q - borne(p) * p.q)) {
                const v = k * A.q, ok = s => tient(G, A, s, Math.max(marge, s * .07), haut); let lo = best ? best.v / v * 1.02 : Math.min(3, max), hi = borne(A); if (lo > hi) continue;
                let q = ok(lo); if (q < 0) continue; const tout = ok(hi);
                if (tout >= 0) { lo = hi; q = tout; } else for (let i = 0; i < 8 && hi - lo > .15; i++) { const m = (lo + hi) / 2, r = ok(m); if (r >= 0) { lo = m; q = r; } else hi = m; }
                const [x, y] = retour(G, q); best = {v: lo * v, s: lo, x, y, a, deg: a * 180 / Math.PI, L: A.L, w: A.w * lo, h: A.h * lo};
            }
        }
        return fin(best);
    }
    /** chaque ligne d'un mot placé, prête pour un <text text-anchor="middle"> : sa ligne de base en (x, y), à tourner de deg autour de ce point */
    const lignes = F => (F ? F.L.map((l, i) => ({t: l.t, x: F.x - Math.sin(F.a) * l.y * F.s, y: F.y + Math.cos(F.a) * l.y * F.s, taille: F.s * l.k, deg: F.deg, i, l})) : []);
    function plie(texte, police, taille, largeur) {
        const o = [], G = /\u0001/g, large = t => mesure(t.replace(G, ' '), police).w * taille; let l = '';
        const t = colle(String(texte ?? '').replace(/\u0001/g, ' ').replace(/\s*[/\n]\s*/g, ' ')).replace(/\([^()]{1,17}\)/g, m => (large(m) <= largeur ? m.replace(/ /g, '\u0001') : m)); // « (3 sur 4) » ne se coupe pas en deux
        t.split(/ +/).forEach(m => { const n = l ? l + ' ' + m : m; if (l && large(n) > largeur) { o.push(l); l = m; } else l = n; }); if (l) o.push(l); return o.map(x => x.replace(G, ' '));
    }

    /* ═════════ Les mots trop grands pour leur zone : traits de rappel, puis liste ═════════ */
    /** la carte en gros carreaux : lesquels sont pris (terre, vignettes) ; S = image intégrale */
    function carreaux(L, H, pas, rings, cadres) {
        const nx = Math.max(1, Math.ceil(L / pas)), ny = Math.max(1, Math.ceil(H / pas)), I = new Uint8Array(nx * ny), pris = (i, j) => { if (i >= 0 && j >= 0 && i < nx && j < ny) I[j * nx + i] = 1; };
        for (const Z of rings) {
            const R = enPlat(Z), b = boite(R); if (b[2] < 0 || b[3] < 0 || b[0] > L || b[1] > H) continue; // hors de l'image
            for (const r of R) for (let i = 0; i < r.length; i += 2) pris(Math.floor(r[i] / pas), Math.floor(r[i + 1] / pas));
            const j0 = clamp(Math.floor(b[1] / pas), 0, ny - 1), nj = clamp(Math.floor(b[3] / pas), 0, ny - 1) - j0 + 1;
            coupures(R, (j0 + 1 / 6) * pas, pas / 3, nj * 3).forEach((xs, q) => { const j = j0 + ((q / 3) | 0); for (let i = 0; i + 1 < xs.length; i += 2) { const A = Math.max(0, Math.floor(xs[i] / pas - .3)), B = Math.min(nx - 1, Math.floor(xs[i + 1] / pas + .3)); if (B >= A) I.fill(1, j * nx + A, j * nx + B + 1); } });
        }
        for (const [x, y, w, h] of cadres) for (let j = Math.floor((y - 3) / pas); j <= Math.floor((y + h + 3) / pas); j++) for (let i = Math.floor((x - 3) / pas); i <= Math.floor((x + w + 3) / pas); i++) pris(i, j);
        const W = nx + 1, S = new Int32Array(W * (ny + 1)); for (let j = 0; j < ny; j++) { let r = 0; for (let i = 0; i < nx; i++) { r += I[j * nx + i]; S[(j + 1) * W + i + 1] = S[j * W + i + 1] + r; } }
        return {pas, nx, ny, W, S, I};
    }
    const croise = (a, b, c, d, e, f, g, h) => { const o = (p, q, r, s, t, u) => (r - p) * (u - q) - (s - q) * (t - p); return o(a, b, c, d, e, f) * o(a, b, c, d, g, h) < 0 && o(e, f, g, h, a, b) * o(e, f, g, h, c, d) < 0; };
    /** une place libre pour chaque mot trop grand, la plus proche, sans croiser les autres traits ; ce qui n'en trouve pas revient dans « reste » */
    function rappels({L, H, formes, petits, police, taille = 14, nb = 14, loin = L * .27, large = L * .19, cadres = [], obstacles = [], noms = true, cadre = null}) {
        const pas = clamp(L / 100, 4, 12), O = carreaux(L, H, pas, [...formes.map(f => f.rings), ...obstacles], cadres), k = .72, m = pas * .6, ep = taille / 21, traits = [], segs = [], reste = [];
        const plein = (i, j, i1, j1) => O.S[j1 * O.W + i1] - O.S[j * O.W + i1] - O.S[j1 * O.W + i] + O.S[j * O.W + i];
        petits.map(d => ({...d, p: ancre(d.f.rings, cadre || [0, 0, L, H]), b: boite(d.f.rings)})).sort((a, b) => Math.min(a.p[0], L - a.p[0]) - Math.min(b.p[0], L - b.p[0]) || (a.f.cle < b.f.cle ? -1 : 1)).forEach(d => {
            const vig = cadres.some(c => d.b[0] >= c[0] - 1 && d.b[2] <= c[0] + c[2] + 1 && d.b[1] >= c[1] - 1 && d.b[3] <= c[1] + c[3] + 1), nom = noms && d.f.nom ? colle(d.f.nom) : '';
            const T = plie(d.t, police, taille, vig ? large * .55 : large), w = Math.max(...T.map(t => mesure(t, police).w * taille), nom ? mesure(nom, police).w * taille * k : 0) + 6 * ep, h = T.length * taille * 1.12 + (nom ? taille * k * 1.25 : 0) + 4 * ep; let best = null;
            const libres = [], i0 = Math.max(0, Math.floor((d.p[0] - loin - w - m) / pas)), j0 = Math.max(0, Math.floor((d.p[1] - loin - h - m) / pas));
            if (traits.length < nb) for (let j = j0; m + j * pas + h < H - 2 && m + j * pas < d.p[1] + loin; j++) {
                const y = j * pas + m, h3 = y + h * .3, h7 = y + h * .7, cy = d.p[1] < h3 ? h3 : d.p[1] > h7 ? h7 : d.p[1], dy = cy - d.p[1], jb = Math.min(O.ny, Math.ceil((y + h) / pas)), ja = Math.floor(y / pas); if (dy > loin || dy < -loin) continue;
                for (let i = i0; m + i * pas + w < L - 2 && m + i * pas < d.p[0] + loin; i++) {
                    const x = i * pas + m, cx = d.p[0] < x ? x : d.p[0] > x + w ? x + w : d.p[0], dx = cx - d.p[0], ds = Math.sqrt(dx * dx + dy * dy); if (ds > loin) continue;
                    if (plein(Math.floor(x / pas), ja, Math.min(O.nx, Math.ceil((x + w) / pas)), jb)) continue;
                    if (traits.some(r => x < r.x + r.w + 10 * ep && x + w + 10 * ep > r.x && y < r.y + r.h + 6 * ep && y + h + 6 * ep > r.y)) continue;
                    libres.push({v: ds, ds, x, y, cx, cy});
                }
            }
            libres.sort((a, b) => a.ds - b.ds || a.y - b.y || a.x - b.x);
            for (const q of libres) { // de la plus proche à la plus loin : on s'arrête dès que la distance seule coûte plus que la meilleure place
                if (best && q.ds >= best.v) break; const {cx, cy, ds} = q, trop = best ? Math.min(best.v, loin) : loin, np = Math.ceil(ds / pas); let v = ds, terre = 0; // un trait qui traverse d'autres zones se lit mal
                // une place déjà trop chère n'est pas comptée jusqu'au bout : avec les cantons ou les communes, la fenêtre restait figée
                for (let i = 0; i < segs.length && v <= trop; i++) { const s = segs[i]; if (croise(d.p[0], d.p[1], cx, cy, s[0], s[1], s[2], s[3])) v += L * .22; }
                for (let i = 0; i < traits.length && v <= trop; i++) { const r = traits[i]; if (croise(d.p[0], d.p[1], cx, cy, r.x, r.y, r.x + r.w, r.y + r.h) || croise(d.p[0], d.p[1], cx, cy, r.x + r.w, r.y, r.x, r.y + r.h)) v += L * .22; }
                if (v > trop) continue; const cher = (vig ? .6 : 3.4) * pas;
                for (let t = 1; t < np && v + (terre - 2) * cher <= trop; t++) { const X = d.p[0] + (cx - d.p[0]) * t / np, Y = d.p[1] + (cy - d.p[1]) * t / np, a = clamp(Math.floor(X / pas), 0, O.nx - 1), b = clamp(Math.floor(Y / pas), 0, O.ny - 1); if (O.I[b * O.nx + a] && (X < d.b[0] || X > d.b[2] || Y < d.b[1] || Y > d.b[3])) terre++; }
                v += Math.max(0, terre - 2) * cher; if (!best || v < best.v) best = {v, x: q.x, y: q.y, cx, cy};
            }
            if (!best || best.v > loin) { reste.push(d); return; }
            if (vig) { const c = cadres.find(c => d.b[0] >= c[0] - 1 && d.b[2] <= c[0] + c[2] + 1 && d.b[1] >= c[1] - 1 && d.b[3] <= c[1] + c[3] + 1); d.p = [clamp(best.cx, c[0], c[0] + c[2]), clamp(best.cy, c[1], c[1] + c[3])]; } // une vignette : le trait part de son bord, pas par-dessus son titre
            const gauche = best.cx < d.p[0] - 4 * ep, milieu = Math.abs(best.cx - d.p[0]) < 4 * ep, anchor = milieu ? 'middle' : gauche ? 'end' : 'start', tx = milieu ? best.x + w / 2 : gauche ? best.x + w - 3 * ep : best.x + 3 * ep;
            segs.push([d.p[0], d.p[1], best.cx, best.cy]); let y = best.y + 2 * ep, nomY = 0; if (nom) { y += taille * k; nomY = y; y += taille * k * .25; }
            const ty = T.map(() => { y += taille * .98; const q = y; y += taille * .14; return q; });
            traits.push({f: d.f, lignes: T, nom, x: best.x, y: best.y, w, h, taille, tailleNom: taille * k, ancre: d.p, bout: [best.cx + (milieu ? 0 : gauche ? 4 * ep : -4 * ep), milieu ? (d.p[1] < best.y ? best.y - 2 * ep : d.p[1] > best.y + h ? best.y + h + 2 * ep : best.cy) : best.cy], anchor, tx, ty, nomY});
        });
        return {traits, reste};
    }
    function place({L, H, formes, police, max = 64, min = 17, sens = 'auto', lignes: nl = 4, marge = 2.2, maj = false, noms = false, haut = .5, petits = 'trait', cadres = [], obstacles = [], taille, nb, loin, large, plancher = 4, surVides = false, nbListe = Infinity}) {
        const cadre = [0, 0, L, H], out = {dedans: [], traits: [], liste: [], tus: []}, D = [];
        // une forme minuscule (une commune sur la carte du pays) : son mot le plus long n'y entrera jamais, inutile de chercher sa place
        const largeurMin = (t, p) => Math.max(0, ...(Array.isArray(t) ? t.filter(l => !l.acc).map(l => mesure(typeof l === 'string' ? l : l.t, p).w * (l.k || 1)) : colle(String(t).replace(/\//g, ' ')).split(' ').map(x => mesure(x, p).w))), poids = (a, b) => (b.f.poids || 0) - (a.f.poids || 0) || (a.f.cle < b.f.cle ? -1 : 1);
        formes.forEach(f => {
            const m = f.mot; if (m === undefined || m === null || m === '' || (Array.isArray(m) && !m.length)) return;
            const o = {police: f.police || police, max: Math.min(max, f.max || Infinity), sens: f.sens || sens, lignes: nl, marge, haut, maj, cadre, ...(noms && f.nom ? {sur: f.nom} : {})}, b = boite(f.rings), diag = Math.hypot(b[2] - b[0], b[3] - b[1]), mini = t => diag < 60 && diag < plancher * .98 * largeurMin(t, o.police); let F = mini(m) ? null : ajuste(f.rings, m, o);
            // une ligne accessoire (acc : le nom de la zone, le compte…) qu'on ne pourrait pas lire s'en va, la plus petite d'abord : le mot grandit
            if (Array.isArray(m) && m.some(l => l.acc)) for (let L = m, k = 0; k < 4 && L.length > 1 && !mini(m); k++) { const p = L.filter(l => l.acc && (!F || F.s * (l.k || 1) < 8.6)).sort((a, b) => (a.k || 1) - (b.k || 1))[0]; if (!p) break; L = L.filter(l => l !== p); F = ajuste(f.rings, L, o); }
            // lisible : la plus petite ligne qui compte l'est elle aussi
            const lu = (G, t) => !!G && G.s * (Array.isArray(t) ? Math.min(...t.filter(l => !l.acc).map(l => l.k || 1), 1) : 1) >= Math.min(8.6, plancher) && (G.s >= min || ((petits === 'petit' || f.petit) && G.s >= plancher));
            let F2 = null; if (lu(F, m)) out.dedans.push({f, F}); else if (f.repli && !mini(f.repli) && lu(F2 = ajuste(f.rings, f.repli, o), f.repli)) out.dedans.push({f, F: F2, repli: true}); else if (!f.discret && (F || (b[0] >= 0 && b[1] >= 0 && b[2] <= L && b[3] <= H && b[2] > b[0]) || grille(f.rings, 0, cadre).n)) D.push({f, t: f.texte ? f.texte : Array.isArray(m) ? m.map(x => (typeof x === 'string' ? x : x.t)).join(' ') : maj ? String(m).toLocaleUpperCase('fr') : m}); // hors du cadre : rien à montrer
        });
        const auTrait = petits === 'trait' ? nb ?? 14 : 0; if (D.length > auTrait + nbListe) { const T = new Set([...D].sort(poids).slice(auTrait + nbListe)); out.tus = D.filter(d => T.has(d)).map(d => d.f); const G = D.filter(d => !T.has(d)); D.length = 0; D.push(...G); }
        // beaucoup de mots et un poids : les plus importants au bout d'un trait, les autres dans la liste
        const elus = auTrait && D.length > auTrait && D.some(d => d.f.poids) ? new Set([...D].sort(poids).slice(0, Math.ceil(auTrait * 1.5))) : null, versListe = elus ? D.filter(d => !elus.has(d)) : [];
        let R = D; if (D.length && petits === 'trait') { const r = rappels({L, H, formes: surVides ? formes.filter(f => f.mot && f.mot.length && !f.discret) : formes, petits: elus ? D.filter(d => elus.has(d)) : D, police, cadres, obstacles, ...(taille ? {taille} : {}), ...(nb !== undefined ? {nb} : {}), ...(loin ? {loin} : {}), ...(large ? {large} : {})}); out.traits = r.traits; R = [...r.reste, ...versListe]; }
        if (R.length > nbListe) { R = [...R].sort(poids); out.tus.push(...R.splice(nbListe).map(d => d.f)); }
        // la liste, dans l'ordre des noms : on y retrouve vite sa zone
        out.liste = R.map(d => ({f: d.f, t: d.t, p: d.p || ancre(d.f.rings, cadre)})).sort((a, b) => String(a.f.nom || a.f.cle).localeCompare(String(b.f.nom || b.f.cle), 'fr') || (a.f.cle < b.f.cle ? -1 : 1)).map((d, i) => ({f: d.f, t: d.t, n: i + 1, x: d.p[0], y: d.p[1]}));
        return out;
    }
    /** une liste pliée et rangée en colonnes ; y = la ligne de base */
    function liste(textes, largeur, taille, police, colonnes = 0) {
        const long = Math.max(0, ...textes.map(t => mesure(t, police).w * taille)), nc = clamp(colonnes || Math.floor(largeur / Math.max(taille * 9, Math.min(long + taille * 1.4, largeur))), 1, 6), cw = largeur / nc, L = textes.map((t, i) => plie(t, police, taille, cw - taille * 1.2).map((l, k) => ({t: l, i, suite: k > 0})));
        const tot = L.reduce((s, l) => s + l.length, 0), par = Math.ceil(tot / nc), out = []; let c = 0, y = 0, h = 0; const pas = taille * 1.35;
        L.forEach(l => { if (y && y + l.length > par && c < nc - 1) { c++; y = 0; } l.forEach(x => { out.push({...x, x: c * cw + (x.suite ? taille * 1.1 : 0), y: (y + .82) * pas}); y++; }); h = Math.max(h, y); });
        return {lignes: out, h: h * pas, taille};
    }

    /* ═════════ Réunir des zones voisines ═════════ */
    const cote = (r, f, i, j) => { const a = point(r, i, f), b = point(r, j, f), p = a[0] + ',' + a[1], q = b[0] + ',' + b[1]; return p === q ? null : p < q ? [p + '|' + q, a, b, p, q] : [q + '|' + p, a, b, p, q]; };
    const chaque = (rings, fn) => { for (const r of rings) { const f = plats(r), n = nbPts(r); for (let i = 0; i < n; i++) { const c = cote(r, f, i, (i + 1) % n); if (c) fn(c); } } };
    /** les paires de zones qui ont une limite commune */
    function voisines(Z) {
        const de = new Map(), vus = new Set(), out = []; Z.forEach((rings, i) => chaque(rings, ([k]) => { const j = de.get(k); if (j === undefined) de.set(k, i); else if (j !== i) { const q = Math.min(i, j) + ',' + Math.max(i, j); if (!vus.has(q)) { vus.add(q); out.push([Math.min(i, j), Math.max(i, j)]); } } }));
        return out;
    }
    function grappes(n, cle, paires) {
        const up = Array.from({length: n}, (_, i) => i), f = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, K = up.map((_, i) => String(cle(i) ?? ''));
        paires.forEach(([i, j]) => { if (K[i] && K[i] === K[j]) { const a = f(i), b = f(j); if (a !== b) up[Math.max(a, b)] = Math.min(a, b); } });
        const G = new Map(); for (let i = 0; i < n; i++) { const r = f(i); if (!G.has(r)) G.set(r, []); G.get(r).push(i); } return [...G.values()];
    }
    /** l'union : un côté vu deux fois est une limite commune, il disparaît ; les côtés qui restent se suivent en anneaux */
    function reunit(Z) {
        const C = new Map(); Z.forEach(rings => chaque(rings, ([k, a, b, p, q]) => { if (C.has(k)) C.delete(k); else C.set(k, [a, b, p, q]); }));
        const bouts = new Map(), add = (p, k) => { const l = bouts.get(p); if (l) l.push(k); else bouts.set(p, [k]); }; C.forEach(([, , p, q], k) => { add(p, k); add(q, k); });
        const out = [];
        for (const k0 of [...C.keys()]) {
            const c0 = C.get(k0); if (!c0) continue; C.delete(k0); const r = [c0[0], c0[1]], debut = c0[2]; let ici = c0[3];
            while (ici !== debut) { const k = (bouts.get(ici) || []).find(x => C.has(x)); if (!k) break; const c = C.get(k); C.delete(k); const sens = c[2] === ici; ici = sens ? c[3] : c[2]; r.push(sens ? c[1] : c[0]); }
            if (ici === debut) r.pop(); if (r.length > 2) out.push(r);
        }
        return out.sort((a, b) => Math.abs(aire(b)) - Math.abs(aire(a)));
    }

    /* ═════════ Les mots de l'utilisateur ═════════ */
    /** « Bretagne : crêpes » → ['Bretagne', 'crêpes'] ; le premier séparateur compte, sauf s'il est dans une parenthèse */
    function coupe(ligne) {
        const s = String(ligne ?? '').replace(/\u00a0/g, ' ').trim(), ou = par => { let p = 0; for (let i = 0; i < s.length; i++) { const c = s[i]; if (par && c === '(') p++; else if (par && c === ')' && p) p--; else if (!p && ':;=\t→'.includes(c)) return i; } return -1; };
        let i = ou(true); if (i < 0) i = ou(false); return i < 0 ? [s, ''] : [s.slice(0, i).trim(), s.slice(i + 1).replace(/^[\s:;=→]+/, '').trim()];
    }
    const REP = new WeakMap(), ARTICLE = /^(?:le|la|les|l|de|du|het|den|der|die|the|el|los|las|il|lo) /;
    function repertoire(zones) {
        let R = REP.get(zones); if (R) return R; R = {codes: new Map(), noms: new Map()}; const add = (k, z) => { if (!k) return; const l = R.noms.get(k); if (!l) R.noms.set(k, [z]); else if (!l.includes(z)) l.push(z); };
        zones.forEach(z => { const c = plat(z.id); if (c && !R.codes.has(c)) R.codes.set(c, z); if (/^0\d$/.test(c) && !R.codes.has(c.slice(1))) R.codes.set(c.slice(1), z); });
        zones.forEach(z => { const k = plat(z.name).replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte'); add(k, z); if (ARTICLE.test(k)) add(k.replace(ARTICLE, ''), z); });
        zones.forEach(z => (z.alt || []).forEach(a => { const k = plat(a); if (k && !R.noms.has(k) && !R.codes.has(k)) add(k, z); }));
        REP.set(zones, R); return R;
    }
    function trouve(zones, nom) {
        const R = repertoire(zones), brut = String(nom ?? '').trim(), k = plat(brut).replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte'); if (!k) return {z: null, choix: []};
        const code = R.codes.get(k); if (code) return {z: code, choix: []};
        const chez = (l, ou) => { const q = plat(ou); return !q ? l : l.filter(z => q === plat(z.parent) || q === plat(z.parentName) || (/^\d/.test(q) && plat(z.id).startsWith(q)) || q === plat(z.id)); };
        let l = R.noms.get(k) || (ARTICLE.test(k) ? R.noms.get(k.replace(ARTICLE, '')) : null) || [];
        if (l.length !== 1) { const m = brut.match(/^(.+?)\s*(?:\(([^)]+)\)|,\s*(.+))$/); if (m) { const k1 = plat(m[1]).replace(/\bst\b/g, 'saint').replace(/\bste\b/g, 'sainte'), l0 = R.noms.get(k1) || (ARTICLE.test(k1) ? R.noms.get(k1.replace(ARTICLE, '')) : null) || [], l1 = chez(l0, m[2] || m[3]); if (l1.length) l = l1; else if (!l.length && l0.length === 1) l = []; } }
        return l.length === 1 ? {z: l[0], choix: []} : {z: null, choix: l.slice(0, 12)};
    }
    function lisListe(texte, zones) {
        const out = {mots: [], inconnus: [], ambigus: []};
        String(texte ?? '').split(/\r?\n/).forEach((l, i) => { if (!l.trim()) return; const tab = l.includes('\t') ? l.split('\t').map(x => x.trim()) : null, [nom, mot] = tab ? [tab[0], tab[1] || ''] : coupe(l), suite = tab ? tab.slice(2) : [], r = trouve(zones, nom);
            if (r.z) out.mots.push({id: r.z.id, mot, suite, ligne: i + 1}); else if (r.choix.length) out.ambigus.push({nom, mot, choix: r.choix.map(z => ({id: z.id, nom: z.name, parent: z.parentName || z.parent || ''})), ligne: i + 1}); else out.inconnus.push({nom, mot, ligne: i + 1}); });
        return out;
    }
    const ecrisListe = l => l.map(([nom, mot]) => `${String(nom).replace(/[\r\n\t]+/g, ' ')} : ${String(mot ?? '').replace(/[\r\n\t]+/g, ' ')}`).join('\n');

    const api = {anneaux, trace, boite, aire, ancre, dedans, ajuste, lignes, mesure, plie, coupes, bloc, grille, tient, retour, place, rappels, liste, voisines, grappes, reunit, plat, coupe, trouve, lisListe, ecrisListe, POLICES, policeDe, HABILLAGES, encre, melange, clarte, textW, colle};
    root.LCNDA_CARTES_MOTS = api;
    if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
