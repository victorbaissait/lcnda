/* LCNDA — 🎲 Jeux traditionnels, 4e lot : les jeux d'adresse (les réglages et les règles écrites sont dans app-jeu-trad4.js).
 * Deux parties : les moteurs d'abord (règles, physique, ordinateur, trajectoires ; aucun dessin), puis « LES DESSINS » : un draw par jeu, qui ne décide de rien.
 * Chargé à la première partie (groupe « jeux-trad4 » de app-a-la-demande.js). Sans écran : essayé dans Node (tests/test-jeux-trad4.js).
 *  - 🥢 jonchets : un tas de bâtons ; on ne retire que celui qui n'a rien sur lui ;
 *  - 🎳 quillier : une boule, six à neuf quilles, une petite physique à pas fixe (quille qui vacille, qui tombe, qui en entraîne d'autres) ;
 *  - 🐸 tonneau : des palets dans les trous d'un meuble, la grenouille au milieu ;
 *  - 🎯 cible : l'arbre en rond, des fléchettes.
 * Même visée + même graine = même lancer : ce que la main ou le terrain ajoutent est tiré d'avance avec X.rand et gardé dans l'état (s.h) ; l'ordinateur
 * ne le regarde jamais. Le film du lancer (des positions, 30 par seconde) part de play dans info, jamais dans l'état.
 * Ce que chaque moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD4 = {jonchets, quillier, tonneau, cible}
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, API = {};
    const PI = Math.PI, hyp = Math.hypot, sin = Math.sin, cos = Math.cos, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;
    /** sinus, cosinus et longueur en additions, multiplications et racines seulement : le même résultat sur tous les appareils (une partie se rejoue à l'identique) */
    const dsin = x => { const k = Math.round(x / PI), y = x - k * PI, z = y * y, v = y * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 - z / 39916800))))); return k % 2 ? -v : v; }, dcos = x => dsin(x + PI / 2), len = (x, y) => Math.sqrt(x * x + y * y);
    /** l'heure du dernier appui : la fiche la note dès que le doigt se pose (le clic arrive un peu après) */
    const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    /** pas de trait qui bouge : « Réduire les animations », ou des téléphones dans la partie (leur image ne bouge pas) → on vise avec les curseurs */
    const still = () => !!root.LCNDA_JEUX_PLATEAU?.calm?.() || !!root.document?.querySelector?.('.jt-seats li');
    /** un nombre autour de zéro (l'erreur d'une main) */
    const around = R => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) / .7071; };
    const nameOf = (c, i) => c.players?.[i]?.name || '';
    /** la vie en une ligne : métier · lieu · années (sans mot à traduire) */
    const life = p => [p.job, p.btown, p.by || p.dy ? `${p.by || '?'} – ${p.dy || '?'}` : ''].filter(Boolean).join(' · ');
    /** une phrase sur quelqu'un : avec sa vie quand on la connaît */
    const who = (p, full, bare, vars) => { const l = life(p); return l ? [full, {name: p.name, life: l, ...vars}] : [bare, {name: p.name, ...vars}]; };
    /** qui a le plus : {win, draw} (égalité générale : partie nulle) */
    const topOf = sc => { const m = Math.max(...sc), win = sc.map((v, i) => i).filter(i => sc[i] === m); return {m, win: win.length === sc.length && sc.length > 1 ? [] : win, draw: win.length === sc.length && sc.length > 1}; };
    /** la fin d'une partie à plusieurs, en une phrase */
    const endText = (c, sc, t = topOf(sc)) => {
        const n = t.m, names = t.win.map(i => nameOf(c, i)).join(', '), name = names;
        if (t.draw) return n === 1 ? ['Égalité : un point partout.'] : n ? ['Égalité : {n} points partout.', {n}] : ['Égalité : personne n’a marqué de point.'];
        if (t.win.length > 1) return n === 1 ? ['Égalité en tête entre {names}, avec un point.', {names}] : ['Égalité en tête entre {names}, avec {n} points.', {names, n}];
        return n === 1 ? ['{name} gagne avec un seul point.', {name}] : ['{name} gagne avec {n} points.', {name, n}];
    };
    /** un score tout seul (records) */
    const ptsLabel = n => (n === 1 ? ['un point'] : n ? ['{n} points', {n}] : ['aucun point']);
    /** un point du plateau d'après une visée (direction en degrés, distance en %) */
    const fromAim = (z, m) => { const d = z.reach * (Number(m.f) - z.f[0]) / (z.f[1] - z.f[0]), a = Number(m.a) * PI / 180; return [z.from[0] + dcos(a) * d, z.from[1] + dsin(a) * d]; };

    /* ═════════ 🥢 Les jonchets : on ne retire que le bâton qui n'a rien sur lui ═════════ */
    /** ce que le dessin reprend du moteur : les places, les tailles, rien d'autre (JON, Q, TON, CIB) */
    const JON = {};
    {
        const PT = [1, 2, 3, 5, 8, 13], W = 1000, H = 800, BOX = [20, 20, 946, 676], MID = [493, 358];
        /** plus l'ancêtre est loin dans l'arbre, plus son bâton vaut : de 0 (la génération la plus proche de toi) à 5 ; sans place dans l'arbre, d'après son époque */
        const deep = p => (p.gen > 0 ? p.gen : p.by ? Math.max(1, Math.round((1985 - p.by) / 30)) : 0), nearest = l => Math.min(...l.map(deep).filter(n => n > 0), 99), rank = (p, base) => clamp((deep(p) || base + 2) - base, 0, 5);
        const dist = (x, y, q) => { const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], t = clamp(((x - q.a[0]) * dx + (y - q.a[1]) * dy) / (dx * dx + dy * dy), 0, 1); return hyp(x - q.a[0] - dx * t, y - q.a[1] - dy * t); };
        const side = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
        const cross = (p, q) => side(p.a, p.b, q.a) * side(p.a, p.b, q.b) < 0 && side(q.a, q.b, p.a) * side(q.a, q.b, p.b) < 0;
        /** un bout qui frôle un autre bâton : on ne verrait pas bien s'il est dessus */
        const near = (p, q, w) => Math.max(0, w - Math.min(dist(...p.a, q), dist(...p.b, q), dist(...q.a, p), dist(...q.b, p)));
        const above = (s, i) => s.L.filter((q, j) => j > i && cross(s.L[i], q)), under = (s, i) => s.L.filter((q, j) => j < i && cross(s.L[i], q)), at = (s, k) => s.L.findIndex(q => q.k === Number(k));
        const wide = n => (n <= 22 ? 25 : n <= 34 ? 22 : 18);
        /** « tirer sans trembler » : de combien on peut s'écarter de l'axe du bâton (en points du plateau), et sur quelle longueur il faut tirer */
        const slack = (s, c, k) => Math.max(8, ({2: 32, 1: 21, 0: 13})[c.soft] - .5 * under(s, at(s, k)).length), pullLen = q => clamp(hyp(q.b[0] - q.a[0], q.b[1] - q.a[1]) * .42, 130, 230);
        /** sans la main (clavier, téléphone) : le risque de trembler, plus grand quand le bâton en touche beaucoup d'autres */
        const risk = (s, c, i) => Math.min(.45, (.04 + .03 * under(s, i).length) * ({2: .5, 1: 1, 0: 1.7})[c.soft]);
        const memo = new WeakMap();
        /** où poser le bouton de chaque bâton : l'endroit le plus dégagé, loin des autres boutons */
        const spots = s => {
            const m = memo.get(s); if (m && m.n === s.L.length) return m.out; const out = [];
            s.L.forEach(q => { let best = null, bv = -1; for (let j = 1; j < 16; j++) { const t = j / 16, x = q.a[0] + (q.b[0] - q.a[0]) * t, y = q.a[1] + (q.b[1] - q.a[1]) * t; let v = 90; for (const o of s.L) if (o !== q) v = Math.min(v, dist(x, y, o) * 1.1); for (const o of out) v = Math.min(v, hyp(o.x - x, o.y - y) * .62); if (v > bv) { bv = v; best = [x, y]; } } out.push({k: q.k, x: r1(best[0]), y: r1(best[1])}); });
            for (const o of out) { let d = 92; for (const z of out) if (z !== o) d = Math.min(d, hyp(z.x - o.x, z.y - o.y)); o.r = r1(clamp(d / 2, 21, 46)); } memo.set(s, {n: s.L.length, out}); return out;
        };
        API.jonchets = {
            size: () => [W, H], PT, deep, nearest, rank, cross, above, under, at, dist, slack, pullLen,
            /** le bâton sous le doigt : celui du dessus, sinon le plus proche */
            find(s, x, y, tol) { const w = wide(s.n) / 2 + 3; for (let i = s.L.length - 1; i >= 0; i--) if (dist(x, y, s.L[i]) <= w) return s.L[i].k; let b = -1, d = tol; for (const q of s.L) { const z = dist(x, y, q); if (z < d) { d = z; b = q.k; } } return b; },
            /** le bâton que le doigt est en train de tirer : {k, d (chemin le long de l'axe), e (écart), t (0 calme, 1 trop)} ; écrit par la fiche */
            pull: null,
            create(c, X) {
                const n = clamp(Number(c.n) || 26, 12, 48), R = X.rand, P = X.people || [], L = [], np = c.players.length, base = nearest(P.slice(0, n));
                for (let i = 0; i < n; i++) {
                    let best = null, bv = 1e9; for (let u = 0; u < 34 && bv > 0; u++) {
                        const a = R() * PI, l = (n > 34 ? 212 : 232) + R() * 48, x = MID[0] + (R() + R() - 1) * 290, y = MID[1] + (R() + R() - 1) * 165, ca = dcos(a), sa = dsin(a), dx = Math.abs(ca) * l, dy = sa * l, X0 = clamp(x, 48 + dx, 938 - dx), Y0 = clamp(y, 48 + dy, 668 - dy);
                        const q = {k: i, g: 0, a: [Math.round(X0 - ca * l), Math.round(Y0 - sa * l)], b: [Math.round(X0 + ca * l), Math.round(Y0 + sa * l)]}; let z = 0; for (const o of L) z += near(q, o, wide(n) + 3); if (z < bv) { bv = z; best = q; }
                    }
                    const g = [0, 0, 0, 1, 1, 2, 2, 3, 4, 5][Math.floor(R() * 10)]; best.g = P[i] ? rank(P[i], base) : g; L.push(best);
                }
                return {n, L, turn: 0, over: false, sc: Array(np).fill(0), err: Array(np).fill(0), got: Array.from({length: np}, () => []), row: 0, run: 0, end: '', h: r3(R())};
            },
            legal: s => (s.over ? [] : s.L.map(q => ({k: q.k}))),
            play(s, m, c, X) {
                const i = at(s, m.k), q = s.L[i], up = above(s, i), np = c.players.length, me = s.turn, solo = np < 2, p = X.people?.[q.k], n = PT[q.g];
                const why = up.length ? 'dessus' : c.rule === 'tirer' && (m.tr != null ? m.tr >= 100 : s.h < risk(s, c, i)) ? 'tremble' : ''; let say;
                if (!why) {
                    s.L.splice(i, 1); s.sc[me] += n; s.got[me].push([q.k, q.g]); s.row = 0; s.run++;
                    say = n === 1 ? (p ? who(p, '{name} ({life}) : un point.', '{name} : un point.') : ['Un bâton de plus : un point.']) : p ? who(p, '{name} ({life}) : {n} points.', '{name} : {n} points.', {n}) : ['Un bâton de plus : {n} points.', {n}];
                    if (!s.L.length) { s.over = true; s.end = 'vide'; } else if (!solo && Number(c.suite) && s.run >= Number(c.suite)) { s.run = 0; s.turn = (me + 1) % np; }
                } else {
                    s.err[me]++; s.row++; s.run = 0; say = why === 'tremble' ? ['La main a tremblé : les autres bâtons ont bougé.'] : up.length > 1 ? ['{n} bâtons étaient posés dessus : ça a bougé.', {n: up.length}] : ['Un bâton était posé dessus : ça a bougé.'];
                    if (solo) { if (s.err[0] >= 3) { s.over = true; s.end = 'erreurs'; } } else { s.turn = (me + 1) % np; if (s.row >= 12) { s.over = true; s.end = 'fautes'; } }
                }
                s.h = r3(X.rand()); return {anim: {ms: why ? 900 : c.out === 'disparait' ? 620 : 760}, say, snd: why ? 'faux' : 'pose', k: q.k, why, up: up.map(o => o.k)};
            },
            ai(s, c, level, X) {
                const R = X.rand, free = [], busy = []; s.L.forEach((q, i) => (above(s, i).length ? busy : free).push(q)); const miss = {facile: .4, moyen: .22, difficile: .09}[level] ?? .22, pick = l => l[Math.floor(R() * l.length)];
                if (busy.length && R() < miss) return {k: pick(busy.slice(-Math.max(2, Math.ceil(busy.length / 3)))).k};
                const top = Math.max(...free.map(q => q.g)), l = level === 'difficile' || (level === 'moyen' && R() < .5) ? free.filter(q => q.g === top) : free; let q = pick(l);
                if (level === 'difficile') q = l.slice().sort((a, b) => under(s, at(s, a.k)).length - under(s, at(s, b.k)).length)[0];
                return c.rule === 'tirer' ? {k: q.k, tr: R() < miss * (.4 + Math.min(1, under(s, at(s, q.k)).length / 8)) ? 130 : 45} : {k: q.k};
            },
            hint(s) { const f = s.L.filter((q, i) => !above(s, i).length).sort((a, b) => b.g - a.g)[0]; return f ? {k: f.k} : null; },
            result(s, c) {
                const pts = s.sc.slice(), t = topOf(pts); if (c.players.length > 1) return {win: t.win, draw: t.draw, pts, text: endText(c, pts, t)};
                const n = pts[0], e = s.err[0], r = s.L.length, won = !r; return {win: won ? [0] : [], draw: false, pts, text: won ? (e ? (e > 1 ? ['Table vide : {n} points, avec deux erreurs.', {n}] : ['Table vide : {n} points, avec une seule erreur.', {n}]) : ['Table vide sans une erreur : {n} points !', {n}]) : n === 1 ? ['Trois erreurs, c’est fini : un point.'] : !n ? ['Trois erreurs, c’est fini : aucun point.'] : r > 1 ? ['Trois erreurs, c’est fini : {n} points, et {r} bâtons encore sur la table.', {n, r}] : ['Trois erreurs, c’est fini : {n} points, et un bâton encore sur la table.', {n}]};
            },
            best: s => (s.sc[0] ? {v: s.sc[0], label: ptsLabel(s.sc[0])} : null), score: (s, c, i) => s.sc[i],
            status(s, c, names) {
                if (c.players.length < 2) return c.rule === 'tirer' ? ['Tire un bâton qui n’a rien sur lui, sans trembler. Erreurs : {n} sur 3.', {n: s.err[0]}] : ['Touche un bâton qui n’a rien sur lui. Erreurs : {n} sur 3.', {n: s.err[0]}];
                return c.rule === 'tirer' ? ['Au tour de {name} : tire un bâton bien droit, sans trembler.', {name: names[s.turn]}] : ['Au tour de {name} : touche un bâton qui n’a rien sur lui.', {name: names[s.turn]}];
            },
            tell(s, m) { const i = at(s, m.k), q = s.L[i]; if (!q) return ['un bâton']; const up = above(s, i).length; return up ? (up > 1 ? ['touche un bâton qui en a {n} sur lui', {n: up}] : ['touche un bâton qui en a un autre sur lui']) : q.g ? ['retire un bâton libre à {t} traits, {n} points', {t: q.g + 1, n: PT[q.g]}] : ['retire un bâton libre à un trait, un point']; },
            points(s, c, sel) {
                const out = spots(s).map(o => { const i = at(s, o.k), q = s.L[i], n = PT[q.g], up = c.above ? above(s, i).length : -1; return {id: String(o.k), x: o.x, y: o.y, r: o.r, k: 'pick', label: up < 0 ? (q.g ? ['Bâton à {t} traits, {n} points', {t: q.g + 1, n}] : ['Bâton à un trait, un point']) : up > 1 ? ['Bâton n° {k}. Points : {n}. {up} bâtons sont posés dessus.', {k: q.k + 1, n, up}] : up ? ['Bâton n° {k}. Points : {n}. Un bâton est posé dessus.', {k: q.k + 1, n}] : ['Bâton n° {k}. Points : {n}. Rien n’est posé dessus.', {k: q.k + 1, n}]}; });
                if (c.rule === 'tirer' && sel != null && at(s, sel) >= 0) out.push({id: 'tire', k: 'btn', main: true, label: ['Tirer doucement']}); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'tire') return sel != null && at(s, sel) >= 0 ? {move: {k: Number(sel)}} : {sel: null}; const k = Number(id); if (at(s, k) < 0) return {sel: null};
                if (c.rule !== 'tirer') return {move: {k}}; return Number(sel) === k && sel != null ? {sel: null} : {sel: k, say: ['Tire-le dans sa longueur, avec le doigt ou la souris. Au clavier : « Tirer doucement ».']};
            },
        };
        Object.assign(JON, {W, H, BOX, MID, PT, wide, under, at, spots});
    }
    /* ═════════ 🎳 Le quillier : la chute (petite physique à pas fixe) et les règles ═════════ */
    /** la piste vue de haut : K, l'échelle ; X0, son milieu ; Y0, où la boule est posée ; SIDE, sa demi-largeur ; END, le fond ; BACK, derrière la boule */
    const Q = {W: 1000, H: 1034, K: 1.06, X0: 242, Y0: 948, SIDE: 205, END: 812, BACK: 60};
    {
        const {K, X0, Y0, SIDE, END} = Q, G = 1700, DT = 1 / 120;
        /** les quilles : [colonne, rangée], numérotées comme on lit, de gauche à droite et du fond vers la boule ; le roi est au milieu, sinon au milieu de la rangée du fond */
        Q.LAY = {9: [[-1, 2], [0, 2], [1, 2], [-1, 1], [0, 1], [1, 1], [-1, 0], [0, 0], [1, 0]], 8: [[-1, 2], [0, 2], [1, 2], [-1, 1], [1, 1], [-1, 0], [0, 0], [1, 0]], 6: [[-1, 2], [0, 2], [1, 2], [-.5, 1], [.5, 1], [0, 0]]};
        Q.KING = {9: 4, 8: 1, 6: 1}; Q.lay = c => Q.LAY[c.set] || Q.LAY[9]; Q.king = c => Q.KING[c.set] ?? 4;
        /** hauteur, rayon du ventre, demi-largeur du pied, masse, centre de gravité : la trapue est plus dure à renverser */
        Q.SHAPE = {haute: {H: 190, r: 30, foot: 18, m: .36, cg: 80}, trapue: {H: 148, r: 38, foot: 27, m: .42, cg: 58}}; Q.shape = c => Q.SHAPE[c.shape] || Q.SHAPE.haute;
        Q.BALL = [24, 29, 34, 40, 46, 53]; Q.ball = c => Q.BALL[clamp((Number(c.ball) || 4) - 1, 0, 5)];
        /** du sol (x : à gauche ou à droite, z : au loin) au dessin */
        Q.pj = (x, z) => [X0 + x * K, Y0 - z * K];
        /** où poser les quilles : un peu de jeu, comme à la main */
        const raise = (c, R) => Q.lay(c).map(([a, b]) => [r1(a * 118 + (R() - .5) * 2.4), r1(370 + b * 122 + (R() - .5) * 2.4), 1]);
        /** ce que le terrain ajoute au prochain lancer : écart de direction, de force, une bosse */
        const bump = R => [r3(around(R)), r3(around(R)), r3(around(R))];
        /** un lancer : la boule roule, pousse les quilles ; une quille poussée vacille, tombe si elle penche trop, et bouscule ses voisines. film : on garde 30 images par seconde */
        Q.roll = (pins, c, m, h, film) => {
            const S = Q.shape(c), R = Q.ball(c), mb = R * R / 1600, thc = S.foot / S.cg, tip = 1.5 * G / S.H, f = clamp(Number(m.f), 30, 100), dev = clamp(Number(m.a) + 90 + h[0] * (.22 + f / 260), -30, 30) * PI / 180, T = dsin(dev) / dcos(dev), n0 = Math.sqrt(1 + T * T), v0 = (330 + 7.2 * f) * (1 + clamp(h[1], -3, 3) * .015), e = clamp(Number(m.e) || 0, -100, 100) / 100;
            const P = []; pins.forEach((p, i) => { if (p[2]) P.push({i, x: p[0], z: p[1], vx: 0, vz: 0, th: 0, w: 0, dx: 0, dz: 1, sp: 0, on: false}); });
            const b = {x: 0, z: 0, vx: v0 * T / n0, vz: v0 / n0, d: 0, on: true, hit: false, k: false}, frames = []; let first = -1;
            /** une poussée J, dans la direction n, à la hauteur y : le pied glisse, la quille penche */
            const push = (p, nx, nz, J, y) => {
                p.on = true; const u = J / S.m; p.vx += nx * u * .5; p.vz += nz * u * .5; const dw = 2.5 * u * Math.min(y, S.H) / (S.H * S.H);
                if (p.th < .1) { const ax = p.dx * p.w + nx * dw, az = p.dz * p.w + nz * dw, l = len(ax, az); if (l > 1e-6) { p.dx = ax / l; p.dz = az / l; p.w = l; } } else { p.w += dw * (nx * p.dx + nz * p.dz); const q = .12 * dw, ax = p.dx + nx * q, az = p.dz + nz * q, l = len(ax, az) || 1; p.dx = ax / l; p.dz = az / l; }
            };
            const reach = (p, x, z) => { const sn = dsin(p.th), cs = dcos(p.th), L = S.H * sn, u = L > 8 ? clamp(((x - p.x) * p.dx + (z - p.z) * p.dz) / L, 0, 1) : 0, cx = p.x + p.dx * L * u, cz = p.z + p.dz * L * u; return {u, cs, cx, cz, D: len(x - cx, z - cz), y: u * S.H * cs, r: S.r * (u > .72 ? .7 : .95)}; };
            /** ni le pied ni la tête ne sortent de la piste : la quille rebondit sur le bord */
            const wall = (p, x, z, e) => { const mx = SIDE - e, mz = END - e; if (Math.abs(x) > mx) { p.x -= x - Math.sign(x) * mx; if (p.vx * x > 0) p.vx *= -.35; } if (z > mz) { p.z -= z - mz; if (p.vz > 0) p.vz *= -.3; } }, keep = p => { const q = S.H * dsin(p.th); wall(p, p.x, p.z, S.foot); wall(p, p.x + p.dx * q, p.z + p.dz * q, S.r * .62); };
            const rec = () => { const o = [r1(b.x), r1(b.z), r1(b.d)]; for (const p of P) if (p.on) o.push([p.i, r1(p.x), r1(p.z), r3(p.th), r3(p.dx), r3(p.dz)]); frames.push(o); };
            let k = 0; for (; k < 600; k++) {
                if (film && k % 4 === 0) rec();
                if (b.on) {
                    const v = len(b.vx, b.vz), q = Math.max(0, 1 - 90 * DT / Math.max(v, 1e-6)); b.vx *= q; b.vz *= q; if (!b.hit) b.vx += e * 430 * Math.min(1, b.z / 220) * DT; if (!b.k && b.z > 140) { b.k = true; b.vx += clamp(h[2], -3, 3) * 7; }
                    b.x += b.vx * DT; b.z += b.vz * DT; b.d += v * DT; if (Math.abs(b.x) > SIDE - R) { b.x = Math.sign(b.x) * (SIDE - R); b.vx *= -.55; } if (b.z > END - R) { b.z = END - R; b.vz *= -.18; b.vx *= .5; b.hit = true; } if (v < 26) b.on = false;
                    for (const p of P) {
                        const o = reach(p, b.x, b.z), lim = R + o.r; if (o.D >= lim || o.y - o.r > 2 * R) continue; const l = o.D || 1, nx = (o.cx - b.x) / l, nz = (o.cz - b.z) / l, vn = (b.vx - p.vx) * nx + (b.vz - p.vz) * nz; b.hit = true; if (first < 0) first = k;
                        if (vn > 0) { const J = 1.42 * vn / (1 / mb + 1 / S.m); b.vx -= J / mb * nx; b.vz -= J / mb * nz; if (p.th < .5) push(p, nx, nz, J, .24 * S.H + .5 * R); else { p.vx += nx * J / S.m * .8; p.vz += nz * J / S.m * .8; p.sp += (p.dx * nz - p.dz * nx) * (o.u - .45) * J / S.m * 5 / S.H; } }
                        p.on = true; p.x += nx * (lim - o.D) * .5; p.z += nz * (lim - o.D) * .5;
                    }
                }
                for (const p of P) {
                    if (!p.on) continue; const down = p.th > 1.5, v = len(p.vx, p.vz), q = v > 1e-6 ? Math.max(0, 1 - (down ? 420 : p.th > thc ? 620 : 1000) * DT / v) : 0; p.vx *= q; p.vz *= q; p.x += p.vx * DT; p.z += p.vz * DT;
                    if (!down && (p.th > 0 || p.w > 0)) { p.w += tip * dsin(p.th - thc) * DT; p.th += p.w * DT; if (p.th < 0) { p.th = 0; if (p.w < -.3) { p.w *= -.4; p.dx = -p.dx; p.dz = -p.dz; } else p.w = 0; } if (p.th > 1.5) { p.th = 1.55; p.w = 0; p.vx += p.dx * 26; p.vz += p.dz * 26; } }
                    if (p.sp) { const a = p.sp * DT, x = p.dx - p.dz * a, z = p.dz + p.dx * a, l = len(x, z); p.dx = x / l; p.dz = z / l; p.sp *= 1 - 3.2 * DT; if (Math.abs(p.sp) < .05) p.sp = 0; }
                    // ses voisines encore debout
                    if (v > 12 || p.w > .2) for (const o of P) {
                        if (o === p || o.th > .6) continue; const z = reach(p, o.x, o.z), lim = z.r + S.r * .92; if (z.D >= lim || z.y > S.H) continue; const l = z.D || 1, nx = (o.x - z.cx) / l, nz = (o.z - z.cz) / l, sw = p.w * S.H * z.u * z.cs, vn = (p.vx + p.dx * sw - o.vx) * nx + (p.vz + p.dz * sw - o.vz) * nz;
                        if (vn > 0) { const J = 1.3 * vn / ((1 + 2 * z.u * z.u) / S.m + 1 / S.m); push(o, nx, nz, J * 1.5, Math.max(z.y, S.r * .8)); p.vx -= nx * J / S.m * .55; p.vz -= nz * J / S.m * .55; p.w -= 2.2 * J * z.u * z.cs / (S.m * S.H) * (nx * p.dx + nz * p.dz); } const d = Math.min(3, (lim - z.D) * .35); o.on = true; o.x += nx * d; o.z += nz * d;
                    }
                }
                for (const p of P) if (p.on) keep(p);
                if (k > 40 && !P.some(p => p.on && (p.th > 0 && p.th < 1.5 || len(p.vx, p.vz) > 6 || p.sp)) && (!b.on || (b.hit && b.z > END - R - 2 && len(b.vx, b.vz) < 60) || !P.some(p => p.z + 60 > b.z))) break;
            }
            if (film) rec(); const out = pins.map(p => p.slice()), down = []; for (const p of P) { const up = p.th < .8; out[p.i] = [Math.round(clamp(p.x, -SIDE + S.foot, SIDE - S.foot)), Math.round(p.z), up ? 1 : 0]; if (!up) down.push(p.i); }
            return {pins: out, down, frames, first: first < 0 ? -1 : Math.floor(first / 4)};
        };
        const total = (s, c, i) => (Number(c.teams) ? s.sc.filter((_, j) => j % 2 === i % 2).reduce((a, b) => a + b, 0) : s.sc[i]); Q.total = total;
        const side = (c, i) => (Number(c.teams) ? c[`tn${i % 2}`] || nameOf(c, i) : nameOf(c, i)); Q.side = side;
        const spread = (pins, i) => pins.filter((p, j) => p[2] && j !== i).length;
        /** l'angle pour viser un point du sol */
        const toward = (x, z) => r1(Math.atan(x / z) * 180 / PI - 90);
        /** le chemin que prendrait la boule jusqu'à la profondeur to, sans les quilles ni les bosses du terrain : des points du plateau */
        Q.track = (c, m, to) => { const f = clamp(Number(m.f), 30, 100), T = Math.tan((Number(m.a) + 90) * PI / 180), n = Math.sqrt(1 + T * T), v0 = 330 + 7.2 * f, e = clamp(Number(m.e) || 0, -100, 100) / 100, out = []; let x = 0, z = 0, vx = v0 * T / n, vz = v0 / n; for (let i = 0; i < 260 && z < to; i++) { vx += e * 430 * Math.min(1, z / 220) / 120; x += vx / 120; z += vz / 120; const lim = SIDE - Q.ball(c); if (Math.abs(x) > lim) { x = Math.sign(x) * lim; vx *= -.55; } if (i % 3 === 0 && z > Q.ball(c) * 1.5) out.push(Q.pj(x, z)); } return out; };
        const films = new WeakMap();
        /** les images du film, complètes : chaque quille garde sa dernière place connue */
        const open = (info, prev) => { let f = films.get(info); if (f) return f; let last = prev.pins.map((p, i) => (p[2] ? [i, p[0], p[1], 0, 0, 1] : null)); f = info.frames.map(q => { last = last.slice(); for (const p of q.slice(3)) last[p[0]] = p; return {b: q.slice(0, 3), p: last}; }); films.set(info, f); return f; };
        /** ce qu'on voit à l'instant v.t : {run : le film tourne ; list : les quilles {i, x, z (au sol), th (0 debout, 1,55 couchée), dx, dz (où elle penche), al (transparence)} ; b : la boule [x, z, chemin roulé, transparence] ;
         * sum : la partie à montrer à côté de la piste ; say : 0 à 1, montrer « ＋ n »} */
        Q.film = (s, v) => {
            const info = v.info, run = !!(info?.frames && v.prev && v.t < 1); let list, b = [0, 0, 0], sum = s, say = 0;
            if (run) {
                const F = open(info, v.prev), u = v.t * (info.tot + 30), fr = info.first < 0 || u < info.first ? u : info.first + (u - info.first) / info.slow, i = Math.min(F.length - 1, Math.floor(fr)), j = Math.min(F.length - 1, i + 1), k = clamp(fr - i, 0, 1), out = clamp((u - info.tot - 14) / 15, 0, 1), mix = (a, z) => a + (z - a) * k;
                b = F[i].b.map((x, n) => mix(x, F[j].b[n])); list = F[i].p.map((p, n) => { if (!p) return null; const q = F[j].p[n] || p; return {i: n, x: mix(p[1], q[1]), z: mix(p[2], q[2]), th: mix(p[3], q[3]), dx: mix(p[4], q[4]), dz: mix(p[5], q[5]), al: q[3] > .8 && out ? 1 - out : undefined}; }).filter(Boolean); if (out) { s.pins.forEach((p, n) => { const o = list.find(q => q.i === n); if (p[2] && (!o || o.th > .8)) list.push({i: n, x: p[0], z: p[1], th: 0, al: out}); }); } if (out < .5) sum = {...v.prev, pins: v.prev.pins.map((p, n) => (list.some(o => o.i === n && o.th > .8) ? [p[0], p[1], 0] : p))}; say = u > info.tot - 6 ? clamp((u - info.tot + 6) / 8, 0, 1) * (1 - out) : 0; if (out > .4) b = [b[0], b[1], b[2], 1 - (out - .4) / .6];
            } else list = s.pins.map((p, i) => (p[2] ? {i, x: p[0], z: p[1], th: 0} : null)).filter(Boolean);
            return {run, list, b, sum, say};
        };
        API.quillier = {
            size: () => [Q.W, Q.H], roll: Q.roll, film: Q.film, track: Q.track,
            create(c, X) { const n = c.players.length; return {turn: 0, over: false, round: 1, th: 0, pins: raise(c, X.rand), sc: Array(n).fill(0), base: 0, got: 0, tab: Array.from({length: n}, () => []), end: '', h: bump(X.rand)}; },
            legal: (s, c) => { if (s.over) return []; const out = []; for (const f of [45, 70, 95]) for (let a = -106; a <= -74; a += 4) out.push({a, f, e: 0}); for (const e of [-60, 60]) for (let a = -102; a <= -78; a += 6) out.push({a, f: 60, e}); return out; },
            play(s, m, c, X) {
                const me = s.turn, np = c.players.length, K = Q.king(c), all = s.pins.filter(p => p[2]).length, run = Q.roll(s.pins, c, m, s.h, c.fall !== 'direct'), n = run.down.length, P = X.people || [], T = Number(c.target) || 31, throws = Number(c.throws) || 2, first = s.th === 0; let end = false, say, snd = n ? 'choc' : 'roule';
                s.pins = run.pins; s.th++; s.got += n; s.sc[me] += n; const left = s.pins.filter(p => p[2]).length, k = run.down[0], p = n ? P[k] : null;
                if (!n) say = ['Raté : aucune quille ne tombe.']; else if (!left && first && all > 1) say = ['Toutes les quilles d’un seul lancer !']; else if (!left) say = ['Tout est par terre : on relève les quilles.']; else if (n === 1) say = p ? ['La quille de {name} tombe.', {name: p.name}] : ['Une quille tombe.']; else say = p ? ['{n} quilles tombent, dont celle de {name}.', {n, name: p.name}] : ['{n} quilles tombent.', {n}];
                if (c.mode === 'exact') { const t = total(s, c, me); if (t === T) { s.over = true; s.end = 'juste'; s.win = me; say = ['Juste ! Le total tombe pile sur {t}.', {t: T}]; } else if (t > T) { s.sc[me] = s.base; end = true; snd = 'faux'; say = ['{n}, c’est trop : il fallait {t} tout juste. Ce tour ne compte pas.', {n: t, t: T}]; } }
                if (c.mode === 'roi') { if (run.down.includes(K)) { s.sc[me] = s.base; end = true; snd = 'faux'; say = ['Le roi est tombé : les points de ce tour sont perdus.']; } else if (!spread(s.pins, K)) { s.sc[me] = s.base + 2 * s.got; end = true; say = ['Toutes les quilles sauf le roi : les points du tour comptent double !']; } }
                if (!s.over) {
                    if (end || s.th >= throws) { s.tab[me].push(s.sc[me] - s.base); s.turn = (me + 1) % np; if (!s.turn) s.round++; s.th = 0; s.got = 0; s.base = s.sc[s.turn]; const lim = c.mode === 'exact' ? 20 : Number(c.rounds) || 5; if (s.round > lim) { s.over = true; s.end = 'tours'; s.round = lim; } else s.pins = raise(c, X.rand); }
                    else if (!left) s.pins = raise(c, X.rand);
                }
                s.h = bump(X.rand); const info = {say, snd, down: run.down, n}; if (c.fall === 'direct') return info;
                const N = run.frames.length, slow = c.fall === 'ralenti' && run.first >= 0 ? 2.6 : 1, tot = run.first < 0 ? N : run.first + (N - run.first) * slow; return {...info, frames: run.frames, first: run.first, slow, tot, anim: {ms: Math.round((tot + 30) * 1000 / 30)}};
            },
            aim: s => (s.over ? null : {from: [X0, Y0], reach: 640, a: [-114, -66, .5], f: [30, 100, 1], a0: -90, f0: 70, al: 'Viser', fl: 'Force', go: 'Lancer', help: 'Glisse depuis la boule vers les quilles : plus tu vas loin, plus elle part fort. Lâche, elle roule. Ou règle ici, puis « Lancer ».'}),
            aimMove: (s, c, {a, f}) => ({a: r1(clamp(a, -114, -66)), f: Math.round(clamp(f, 30, 100)), e: Math.round(Number(c.fx) || 0)}),
            /** ce que vaut un lancer pour ce joueur, dans la règle choisie */
            worth(s, c, run) { const n = run.down.length, K = Q.king(c); if (c.mode === 'exact') { const left = (Number(c.target) || 31) - total(s, c, s.turn); return n > left ? -4 : n === left ? 60 : n; } if (c.mode === 'roi') return run.down.includes(K) ? -3 - s.got : !spread(run.pins, K) ? s.got + 2 * n + 4 : n; return n + (run.pins.some(p => p[2]) ? 0 : 2); },
            ai(s, c, level, X) {
                const R = X.rand, up = s.pins.filter((p, i) => p[2] && !(c.mode === 'roi' && i === Q.king(c))), any = up.length ? up : s.pins.filter(p => p[2]), E = API.quillier, zero = [0, 0, 0];
                if (level === 'facile') { const p = any[Math.floor(R() * any.length)]; return {a: r1(toward(p[0], p[1]) + around(R) * 3.1), f: Math.round(45 + R() * 45), e: 0}; }
                // un appareil lent n'essaie pas tout : au bout de 0,8 seconde il choisit parmi les lancers déjà essayés, pris un peu partout et non de gauche à droite
                const hard = level === 'difficile', C = [], t0 = clock(), late = () => clock() - t0 > 800; for (let a = -106; a <= -74; a += hard ? 1.4 : 2.2) for (const f of hard ? [62, 80, 96] : [66, 84]) for (const e of hard ? [-70, 0, 70] : [0]) C.push({a: r1(a), f, e});
                C.forEach((_, i) => { const x = C[i * 89 % C.length]; x.v = i > 20 && late() ? -99 : E.worth(s, c, Q.roll(s.pins, c, x, zero)) + R() * .1; }); C.sort((a, b) => b.v - a.v);
                // les meilleurs, essayés aussi un peu à côté : un bon lancer reste bon quand la main dévie
                if (hard) { for (const x of C.slice(0, 9)) { if (late()) { x.w = x.v - 2; continue; } let t = x.v; for (const d of [-.7, .7]) t += E.worth(s, c, Q.roll(s.pins, c, {...x, a: x.a + d}, zero)); x.w = t / 3; } C.splice(0, 9, ...C.slice(0, 9).sort((a, b) => b.w - a.w)); }
                const err = hard ? .35 : 1.5, b = C[0]; return {a: r1(clamp(b.a + around(R) * err, -114, -66)), f: Math.round(clamp(b.f + around(R) * err * 3, 30, 100)), e: b.e};
            },
            result(s, c) {
                const np = c.players.length, sc = s.sc.slice(), T = Number(c.target) || 31, solo = np < 2, teams = Number(c.teams) && np > 1;
                if (solo) { const n = sc[0]; if (c.mode === 'exact') return s.end === 'juste' ? {win: [0], draw: false, pts: sc, text: s.round > 1 ? ['{t} tout juste, en {n} tours !', {t: T, n: s.round}] : ['{t} tout juste, dès le premier tour !', {t: T}]} : {win: [], draw: false, pts: sc, text: ['Vingt tours sans tomber juste : {n} sur {t}.', {n, t: T}]}; return {win: n ? [0] : [], draw: false, pts: sc, text: n === 1 ? ['La partie est finie : un point.'] : n ? ['La partie est finie : {n} points.', {n}] : ['La partie est finie : aucun point.']}; }
                const grp = teams ? [0, 1] : c.players.map((_, i) => i), val = grp.map(i => total(s, c, i)), of = i => c.players.map((_, j) => j).filter(j => (teams ? j % 2 === i : j === i));
                if (s.end === 'juste') return {win: of(teams ? s.win % 2 : s.win), draw: false, pts: sc, text: ['{name} gagne : {t} tout juste.', {name: side(c, s.win), t: T}]};
                const m = Math.max(...val), top = grp.filter((_, i) => val[i] === m); if (top.length === grp.length) return {win: [], draw: true, pts: sc, text: m === 1 ? ['Égalité : un point partout.'] : m ? ['Égalité : {n} points partout.', {n: m}] : ['Égalité : personne n’a marqué de point.']};
                const names = top.map(i => side(c, i)).join(', '); return {win: top.flatMap(of), draw: false, pts: sc, text: top.length > 1 ? ['Égalité en tête entre {names}, avec {n} points.', {names, n: m}] : m === 1 ? ['{name} gagne avec un seul point.', {name: names}] : ['{name} gagne avec {n} points.', {name: names, n: m}]};
            },
            best: (s, c) => (c.mode === 'exact' ? (s.end === 'juste' ? {v: s.round, label: s.round > 1 ? ['juste en {n} tours', {n: s.round}] : ['juste au premier tour'], low: true} : null) : s.sc[0] ? {v: s.sc[0], label: ptsLabel(s.sc[0])} : null), score: (s, c, i) => s.sc[i],
            status(s, c, names) { const o = {name: names[s.turn], k: s.th + 1, n: Number(c.throws) || 2, r: s.round, m: Number(c.rounds) || 5}; if (c.mode === 'exact') return ['Au tour de {name}, lancer {k} sur {n}. Pour tomber juste à {t}, il manque {l}.', {...o, t: Number(c.target) || 31, l: (Number(c.target) || 31) - total(s, c, s.turn)}]; if (c.mode === 'roi') return ['Au tour de {name}, lancer {k} sur {n}, tour {r} sur {m}. Laisse le roi debout !', o]; return ['Au tour de {name}, lancer {k} sur {n}, tour {r} sur {m}.', o]; },
            tell(s, m, c) { const n = Q.roll(s.pins, c, m, s.h).down.length, d = Number(m.a) + 90, o = {f: Math.round(m.f), n}; if (d < -2.5) return n > 1 ? ['vise à gauche, force {f} : {n} quilles tombent', o] : n ? ['vise à gauche, force {f} : une quille tombe', o] : ['vise à gauche, force {f} : rien ne tombe', o]; if (d > 2.5) return n > 1 ? ['vise à droite, force {f} : {n} quilles tombent', o] : n ? ['vise à droite, force {f} : une quille tombe', o] : ['vise à droite, force {f} : rien ne tombe', o]; return n > 1 ? ['vise au milieu, force {f} : {n} quilles tombent', o] : n ? ['vise au milieu, force {f} : une quille tombe', o] : ['vise au milieu, force {f} : rien ne tombe', o]; },
            points(s, c) {
                const S = Q.shape(c), out = s.pins.map((p, i) => ({p, i})).filter(o => o.p[2]).sort((a, b) => b.p[1] - a.p[1]).map(({p, i}) => { const [x, y] = Q.pj(p[0], p[1]); return {id: `q${i}`, x: r1(x), y: r1(y), r: r1(S.r * K + 4), k: 'pick', label: i === Q.king(c) ? ['Lancer sur le roi, la quille {n}', {n: i + 1}] : ['Lancer sur la quille {n}', {n: i + 1}]}; });
                if (still()) out.push({id: 'fx-', k: 'btn', label: ['Effet : plus à gauche']}, {id: 'fx+', k: 'btn', label: ['Effet : plus à droite']}); return out;
            },
            tap(s, c, id) {
                if (id === 'fx-' || id === 'fx+') { c.fx = clamp((Number(c.fx) || 0) + (id === 'fx+' ? 25 : -25), -100, 100); return {sel: null, say: c.fx ? (c.fx < 0 ? ['La boule tournera vers la gauche ({n} %).', {n: -c.fx}] : ['La boule tournera vers la droite ({n} %).', {n: c.fx}]) : ['La boule roulera tout droit.']}; }
                const p = s.pins[Number(String(id).slice(1))]; return p && p[2] ? {move: {a: toward(p[0], p[1]), f: 72, e: Math.round(Number(c.fx) || 0)}} : {sel: null};
            },
        };
    }

    /* ═════════ 🐸 Le jeu du tonneau : des palets dans les trous d'un meuble ═════════ */
    const TON = {};
    {
        const W = 1000, H = 900, HAND = [500, 930], NINE = [[330, 270, 34, 300], [670, 270, 34, 300], [270, 400, 36, 150], [730, 400, 36, 150], [400, 440, 38, 80], [600, 440, 38, 80], [330, 520, 40, 40], [670, 520, 40, 40], [500, 525, 42, 60]], MORE = [[290, 238, 31, 200], [412, 238, 31, 400], [588, 238, 31, 400], [710, 238, 31, 200], [246, 345, 32, 100], [348, 345, 32, 150], [652, 345, 32, 150], [754, 345, 32, 100], [300, 452, 34, 50], [430, 458, 34, 80], [570, 458, 34, 80], [700, 452, 34, 50], [500, 530, 37, 20]];
        const SMALL = {9: [5, 5, 3, 3, 2, 2, 1, 1, 1], 13: [4, 6, 6, 4, 3, 3, 3, 3, 2, 2, 2, 2, 1]};
        /** tout ce qui prend un palet : [0] la gueule, puis les trous (de haut en bas, de gauche à droite), le moulinet, les ponts ; avec les points choisis */
        const targets = c => {
            const more = String(c.holes) === '13', l = (more ? MORE : NINE).map(([x, y, r, p], i) => ({x, y, r, k: 'trou', p: c.preset === 'petits' ? SMALL[more ? 13 : 9][i] : p})), out = [{x: 500, y: 340, r: 33, k: 'gueule', p: c.preset === 'petits' ? 10 : 1000}, ...l]; if (c.mill) out.push({x: 500, y: 226, r: 27, k: 'moulin', p: c.preset === 'petits' ? 8 : 500}); if (c.bridge) for (const x of [222, 778]) out.push({x, y: 552, r: 30, k: 'pont', p: c.preset === 'petits' ? 4 : 250});
            if (c.preset === 'main') { const v = String(c.mypts || '').split(/[^\d]+/).filter(Boolean).map(Number); out.forEach((q, i) => { if (v[i] != null) q.p = Math.min(99999, v[i]); }); } return out;
        };
        const inside = (x, y) => y > 194 && y < 598 && x > 186 && x < 814;
        /** ce que touche un palet posé là : le numéro du trou, 'non' (renvoyé), ou rien */
        const hit = (T, mill, x, y, slide) => {
            for (let i = 0; i < T.length; i++) {
                const q = T[i], dx = x - q.x, dy = y - q.y;
                if (q.k === 'gueule') { if (!slide && len(dx, (dy + 8) * 1.3) < q.r) return i; if (slide && len(dx / 60, (dy + 6) / 48) < 1) return 'gueule'; }
                else if (q.k === 'moulin') { if (len(dx, dy) < q.r) return Math.abs(dx * dcos(mill) + dy * dsin(mill)) > 7 && Math.abs(dy * dcos(mill) - dx * dsin(mill)) > 7 ? i : 'moulin'; }
                else if (q.k === 'pont') { if (Math.abs(dx) < 25 && dy > -4 && dy < 34) return i; if (Math.abs(dx) < 33 && dy <= -4 && dy > -36) return 'pont'; }
                else if (len(dx, dy * 1.1) < q.r + 4) return i;
            }
            return null;
        };
        /** où finit le palet : en cloche, il reste où il tombe ; lancé bas, il glisse encore un peu et tombe dans le premier trou venu */
        const throwIt = (s, c, m) => {
            const T = targets(c), far = len(m.x - HAND[0], m.y - HAND[1]) / 740, k = m.g ? 20 + 19 * far : 0, x = m.x + s.h[0] * k, y = m.y + s.h[1] * k, path = [[r1(x), r1(y)]]; if (!inside(x, y)) return {T, at: null, path, out: true}; let at = hit(T, s.mill, x, y, false);
            if (at === null && c.arc === 'direct') { const l = len(x - HAND[0], y - HAND[1]), ux = (x - HAND[0]) / l, uy = (y - HAND[1]) / l; for (let d = 4; d <= 64 && at === null; d += 4) { const X = x + ux * d, Y = y + uy * d; if (!inside(X, Y)) break; at = hit(T, s.mill, X, Y, true); path.push([r1(X), r1(Y)]); } }
            return {T, at, path, out: false};
        };
        const last = (s, c) => s.k === (Number(c.n) || 8) - 1, bump = R => [r3(clamp(around(R), -2.6, 2.6)), r3(clamp(around(R), -2.6, 2.6))], turnMill = R => r3(R() * PI / 2);
        /** le trait qui va et vient : ph 1, debout (de gauche à droite) ; ph 2, couché (de haut en bas) ; au temps t (ms) */
        const sweep = (c, sel, t) => { const q = Math.max(0, t - sel.t0) / 1000 * (.45 + .38 * (Number(c.vit) || 2)) + sel.p0, u = 1 - Math.abs(q % 2 - 1), e = (1 - Math.cos(u * PI)) / 2; return sel.ph === 1 ? 200 + e * 600 : 225 + e * 350; };
        const lines = c => c.how !== 'doigt' && !still();
        const AIM = {from: HAND, reach: 740, a: [-138, -42, .5], f: [0, 100, .5], a0: -90, f0: 55, al: 'Direction', fl: 'Distance', go: 'Lancer', help: 'Glisse jusqu’au trou que tu vises, puis lâche : le palet part. Ou règle ici la direction et la distance. La main ne tombe jamais tout à fait juste.'};
        API.tonneau = {
            size: () => [W, H], targets, throwIt,
            /** fiche ↔ dessin : seen = l'heure du dernier trait dessiné, hold = l'heure où le doigt s'est posé, on = un trait bouge */
            seen: 0, hold: 0, on: false,
            create(c, X) { const n = c.players.length; return {turn: 0, over: false, k: 0, sc: Array(n).fill(0), got: Array.from({length: n}, () => []), L: [], mill: turnMill(X.rand), h: bump(X.rand)}; },
            legal: (s, c) => (s.over ? [] : [...targets(c).map(q => ({x: q.x, y: q.k === 'pont' ? q.y + 16 : q.k === 'gueule' ? q.y - 8 : q.y})), {x: 455, y: 575}, {x: 560, y: 390}, {x: 365, y: 392}, {x: 610, y: 575}]),
            play(s, m, c, X) {
                const me = s.turn, r = throwIt(s, c, m), q = typeof r.at === 'number' ? r.T[r.at] : null, dbl = !!c.dbl && last(s, c), n = q ? q.p * (dbl ? 2 : 1) : 0, p = q ? X.people?.[r.at] : null, end = r.path[r.path.length - 1]; let say;
                if (!q) say = r.out ? ['Le palet est tombé à côté du meuble.'] : r.at === 'moulin' ? ['Le moulinet a renvoyé le palet.'] : r.at === 'pont' ? ['Le palet a cogné le pont.'] : r.at === 'gueule' ? ['Le palet a buté contre la grenouille.'] : ['À côté : aucun point.'];
                else if (n === 1) say = p ? who(p, '{name} ({life}) : un point.', '{name} : un point.') : ['Dans le trou : un point.'];
                else if (q.k === 'gueule') say = p ? who(p, 'En plein dans la gueule ! {name} ({life}) : {n} points.', 'En plein dans la gueule ! {name} : {n} points.', {n}) : ['En plein dans la gueule ! {n} points.', {n}];
                else if (dbl) say = p ? who(p, '{name} ({life}) : {n} points, comptés double !', '{name} : {n} points, comptés double !', {n}) : ['Dans le trou : {n} points, comptés double !', {n}];
                else say = p ? who(p, '{name} ({life}) : {n} points.', '{name} : {n} points.', {n}) : ['Dans le trou : {n} points.', {n}];
                s.sc[me] += n; s.got[me].push([q ? r.at : -1, n]); if (!q && !r.out) s.L.push([Math.round(end[0]), Math.round(end[1])]); if (c.mill) s.mill = turnMill(X.rand); s.h = bump(X.rand); s.k++;
                if (s.k >= (Number(c.n) || 8)) { s.k = 0; if (me + 1 >= c.players.length) s.over = true; else { s.turn = me + 1; s.L = []; } }
                return {anim: {ms: (c.arc === 'direct' ? 560 : 720) + (q ? 1150 : 420)}, say, snd: q ? 'pose' : 'faux', at: q ? r.at : -1, path: r.path, out: r.out, n, fly: (c.arc === 'direct' ? 560 : 720) / ((c.arc === 'direct' ? 560 : 720) + (q ? 1150 : 420))};
            },
            aim: (s, c) => (s.over || lines(c) ? null : AIM),
            aimMove: (s, c, m) => { const [x, y] = fromAim(AIM, m); return {x: Math.round(x), y: Math.round(y), g: 1}; },
            ai(s, c, level, X) {
                const R = X.rand, T = targets(c), sd = {facile: 52, moyen: 33, difficile: 20}[level] ?? 33, at = q => [q.x, q.k === 'pont' ? q.y + 16 : q.k === 'gueule' ? q.y - 8 : q.y], size = q => (q.k === 'moulin' ? 13 : q.k === 'pont' ? 19 : q.k === 'gueule' ? 33 : q.r + 2);
                let q; if (level === 'facile') q = T[1 + Math.floor(R() * (T.length - 1))]; else { let bv = -1; for (const z of T) { const p = 1 - Math.exp(-size(z) * size(z) / (2 * sd * sd)), v = z.p * p * (.85 + R() * .3); if (v > bv) { bv = v; q = z; } } }
                let [x, y] = at(q); if (q.k === 'moulin') { const a = s.mill + PI / 4; x += dcos(a) * 16; y += dsin(a) * 16; } if (c.arc === 'direct' && q.k !== 'gueule') y += 14; return {x: Math.round(x + around(R) * sd), y: Math.round(y + around(R) * sd)};
            },
            hint(s, c) { const T = targets(c), b = T.slice().sort((x, y) => y.p * (y.k === 'moulin' ? .3 : 1) * y.r - x.p * (x.k === 'moulin' ? .3 : 1) * x.r)[0]; return {x: b.x, y: b.k === 'pont' ? b.y + 16 : b.k === 'gueule' ? b.y - 8 : b.y}; },
            result(s, c) { const pts = s.sc.slice(), t = topOf(pts), n = pts[0]; if (c.players.length > 1) return {win: t.win, draw: t.draw, pts, text: endText(c, pts, t)}; return {win: n ? [0] : [], draw: false, pts, text: n === 1 ? ['Tous les palets sont lancés : un point.'] : n ? ['Tous les palets sont lancés : {n} points.', {n}] : ['Tous les palets sont lancés : aucun point.']}; },
            best: s => (s.sc[0] ? {v: s.sc[0], label: ptsLabel(s.sc[0])} : null), score: (s, c, i) => s.sc[i],
            status(s, c, names) { const o = {name: names[s.turn], k: s.k + 1, n: Number(c.n) || 8}; return c.dbl && last(s, c) ? ['Au tour de {name} : dernier palet, il compte double !', o] : ['Au tour de {name} : palet {k} sur {n}.', o]; },
            tell(s, m, c) { const r = throwIt(s, c, m), q = typeof r.at === 'number' ? r.T[r.at] : null; if (!q) return ['lance un palet à côté']; const n = q.p * (c.dbl && last(s, c) ? 2 : 1); return q.k === 'gueule' ? ['lance un palet dans la gueule : {n} points', {n}] : n === 1 ? ['lance un palet dans un trou : un point'] : ['lance un palet dans un trou : {n} points', {n}]; },
            points(s, c, sel) {
                if (lines(c)) { const label = !sel?.ph ? ['▶ Viser'] : sel.ph === 1 ? ['■ Arrêter le trait debout'] : ['■ Arrêter le trait couché']; return [{id: 'zone', x: 500, y: 450, w: 1000, h: 900, k: 'pick', label}, {id: 'go', k: 'btn', main: true, label}]; }
                return targets(c).map((q, i) => ({id: `t${i}`, x: q.x, y: q.k === 'pont' ? q.y - 4 : q.y, r: Math.max(22, q.r), k: 'pick', label: q.k === 'gueule' ? ['Viser la gueule, {n} points', {n: q.p}] : q.k === 'moulin' ? ['Viser le moulinet, {n} points', {n: q.p}] : q.k === 'pont' ? ['Viser le pont, {n} points', {n: q.p}] : q.p === 1 ? ['Viser le trou n° {k}, un point', {k: i}] : ['Viser le trou n° {k}, {n} points', {k: i, n: q.p}]}));
            },
            tap(s, c, id, sel) {
                const E = API.tonneau, now = E.hold || E.seen || clock();
                if (id === 'go' || id === 'zone') { if (!sel?.ph) { E.hold = 0; return {sel: {ph: 1, t0: clock(), p0: Math.abs(s.h[0]) / 3}}; } const v = r1(sweep(c, sel, now)); E.hold = 0; if (sel.ph === 1) return {sel: {ph: 2, t0: clock(), p0: Math.abs(s.h[1]) / 3, x: v}}; return {move: {x: sel.x, y: v}}; }
                const i = Number(String(id).slice(1)), q = targets(c)[i]; return q ? {move: {x: q.x, y: q.k === 'pont' ? q.y + 16 : q.k === 'gueule' ? q.y - 8 : q.y, g: 1}} : {sel: null};
            },
        };
        /** le trait à montrer maintenant : {ph : 1 debout, 2 couché ; p : où il est ; x : où l'on a arrêté le premier}, ou rien. L'heure de ce qu'on voit est notée (seen) : le palet part de là. À appeler à chaque dessin */
        const look = (c, v, run) => { const E = API.tonneau, sel = v.sel; if (!v.print) E.on = !!sel?.ph; if (!sel?.ph || run) return null; E.seen = E.hold || v.now; return {ph: sel.ph, p: sweep(c, sel, E.seen), x: sel.x}; };
        Object.assign(TON, {W, H, HAND, AIM, targets, lines, look});
    }
    /* ═════════ 🎯 La cible des ancêtres : l'arbre en rond et des fléchettes ═════════ */
    const CIB = {};
    {
        const W = 1000, PT = [10, 20, 40, 80, 160, 320];
        /** les trois formes : H (la place de la cible), le centre, le rayon du milieu et celui du bord, l'angle du début et de la fin ; la visée ; s : où attend le viseur (direction, hauteur), dans un coin libre pour ne cacher aucun nom ; où il se promène ; ask : la place de l'ancêtre demandé, dans un autre coin */
        const GEO = {
            rond: {H: 980, cx: 492, cy: 490, R0: 78, R: 466, a0: -PI, a1: PI, from: [492, 1000], reach: 1000, a: [-165, -15, .5], s: [-65, 98], mx: 492, my: 490, ax: 410, ay: 410, ask: [20, 20, 146]},
            demi: {H: 616, cx: 492, cy: 490, R0: 80, R: 466, a0: -PI, a1: 0, from: [492, 620], reach: 640, a: [-172, -8, .5], s: [-53, 98], mx: 492, my: 270, ax: 420, ay: 200, ask: [618, 522, 340]},
            eventail: {H: 652, cx: 492, cy: 556, R0: 80, R: 532, a0: -PI * 5 / 6, a1: -PI / 6, from: [492, 690], reach: 700, a: [-158, -22, .5], s: [-57, 98], mx: 492, my: 280, ax: 400, ay: 220, ask: [650, 536, 308]},
        };
        /** la largeur de chaque anneau : plus on s'éloigne, plus les cases sont fines, alors les anneaux du bord sont plus larges (les noms y tiennent) */
        const RING = {rond: {2: [194, 194], 3: [118, 129, 141], 4: [79, 88, 102, 119], 5: [50, 52, 60, 110, 116]}, demi: {2: [193, 193], 3: [120, 128, 138], 4: [74, 80, 114, 118], 5: [50, 50, 92, 96, 98]}, eventail: {2: [226, 226], 3: [142, 150, 160], 4: [100, 108, 120, 124], 5: [66, 74, 104, 104, 104]}};
        const radii = c => { let r = geo(c).R0; return [r, ...(RING[c.shape] || RING.rond)[gens(c)].map(k => (r += k))]; };
        const geo = c => GEO[c.shape] || GEO.rond, gens = c => clamp(Number(c.gens) || 4, 2, 5), legend = c => c.paint === 'metiers' || c.paint === 'regions', root0 = c => (c.data === 'branche' ? clamp(Number(c.branch) || 2, 2, 7) : 1), dep = c => Math.floor(Math.log2(root0(c)));
        /** le numéro d'arbre de la case i de l'anneau g (0 : le centre) ; toutes les cases */
        const num = (c, g, i) => root0(c) * 2 ** g + i, cells = c => { const l = []; for (let g = 1; g <= gens(c); g++) for (let i = 0; i < 2 ** g; i++) l.push([g, i]); return l; };
        const box = (c, g, i) => { const z = geo(c), r = radii(c), w = (z.a1 - z.a0) / 2 ** g; return g ? {r0: r[g - 1], r1: r[g], a: z.a0 + i * w, b: z.a0 + (i + 1) * w} : {r0: 0, r1: z.R0, a: z.a0, b: z.a1}; };
        const mid = (c, g, i) => { const z = geo(c); if (!g) return [z.cx, z.cy]; const b = box(c, g, i), r = (b.r0 + b.r1) / 2, a = (b.a + b.b) / 2; return [z.cx + dcos(a) * r, z.cy + dsin(a) * r]; };
        /** la case sous un point : [anneau, case], ou null à côté de la cible */
        const find = (c, x, y) => { const z = geo(c), dx = x - z.cx, dy = y - z.cy, d = len(dx, dy); if (d < z.R0) return [0, 0]; const g = radii(c).findIndex(r => d <= r); if (g < 0) return null; let a = Math.atan2(dy, dx); if (z.a1 <= 0 && a > PI / 2) a -= 2 * PI; const t = (a - z.a0) / (z.a1 - z.a0); if (t < 0 || t > 1) return null; return [g, Math.min(2 ** g - 1, Math.floor(t * 2 ** g))]; };
        /** ce que vaut une case : [points, sorte] ; sorte : 'toi', 'vide' (à chercher, compte double), 'cache' (vivant ou fiche privée), 'date' (a déjà sa date : ne compte pas), 'demande' (l'ancêtre demandé, cinq fois) ou '' */
        const worth = (s, c, q) => { if (!q) return [0, 'non']; const [g, i] = q, n = num(c, g, i), p = PT[g]; if (s.ask && (s.ask.n === n || (s.at[n] >= 0 && s.at[n] === s.at[s.ask.n]))) return [p * 5, 'demande']; if (!g) return [c.data === 'sansdate' ? 0 : p, 'toi']; const k = s.at[n]; if (s.bare) return [p, '']; if (k === -1) return [p * 2, 'vide']; if (k === -2) return [c.data === 'sansdate' ? 0 : p, 'cache']; if (c.data === 'sansdate' && !s.nd.includes(n)) return [0, 'date']; return [p, '']; };
        const bump = R => [r3(clamp(around(R), -2.6, 2.6)), r3(clamp(around(R), -2.6, 2.6))], land = (s, c, m) => (m.g ? [r1(m.x + s.h[0] * (6 + 9 * (Number(c.shake) || 2))), r1(m.y + s.h[1] * (6 + 9 * (Number(c.shake) || 2)))] : [m.x, m.y]);
        /** l'ancêtre à atteindre : une case connue, au hasard */
        const ask = (s, c, R) => { if (c.mode !== 'vise') return null; const a = cells(c).map(([g, i]) => num(c, g, i)).filter(n => s.nm[n] || s.bare), d = c.data === 'sansdate' ? a.filter(n => s.nd.includes(n)) : [], l = d.length ? d : a, n = l[Math.floor(R() * l.length)]; return n ? {n, g: Math.floor(Math.log2(n / root0(c) + 1e-9)), name: s.nm[n] || ''} : null; };
        const moving = c => c.mv !== 'fixe' && !still(), aimOf = c => { const z = geo(c); return {from: z.from, reach: z.reach, a: z.a, f: [0, 100, .5], a0: z.s[0], f0: z.s[1], al: 'Direction', fl: 'Hauteur', go: 'Lancer', help: 'Glisse jusqu’à la case que tu vises, puis lâche : la fléchette part. Ou règle ici la direction et la hauteur. Plus la main tremble, plus la fléchette s’écarte.'}; };
        /** où est le viseur au temps t (ms) : il se promène, et tremble avec la main */
        const wander = (s, c, sel, t) => { const z = geo(c), k = Number(c.shake) || 2, u = Math.max(0, t - sel.t0) / 1000 * (.35 + .32 * k) * (c.mv === 'vite' ? 1.75 : 1) + sel.p0; return [clamp(z.mx + (Math.sin(u * 2.3) * .69 + Math.sin(u * 5.1) * .31) * z.ax + Math.sin(u * 11) * 7 * k, 12, W - 12), clamp(z.my + (Math.cos(u * 1.9) * .69 + Math.sin(u * 4.3) * .31) * z.ay + Math.cos(u * 12) * 7 * k, 12, z.H - 12)].map(r1); };
        API.cible = {
            size: c => [W, geo(c).H + 84 + (legend(c) ? 92 : 0)], find, box, cells, num, worth, seen: 0, hold: 0, on: false,
            create(c, X) {
                const n = c.players.length, P = X.people || [], at = Array(root0(c) * 2 ** gens(c) * 2).fill(-3), nm = {}, nd = [], by = {}; P.forEach((p, i) => { const k = Number(p.side); if (k > 0 && by[k] == null) by[k] = i; });
                for (const [g, i] of [[0, 0], ...cells(c)]) { const k = num(c, g, i), o = by[k] ?? by[c.same?.[k]]; at[k] = o ?? ((c.hid || []).includes(k) ? -2 : -1); if (o != null) { nm[k] = P[o].name; if (!P[o].by) nd.push(k); } }
                const s = {turn: 0, over: false, round: 1, k: 0, sc: Array(n).fill(0), D: [], at, nm, nd, bare: !P.length, ask: null, h: bump(X.rand)}; s.ask = ask(s, c, X.rand); return s;
            },
            legal: (s, c) => (s.over ? [] : [[0, 0], ...cells(c)].map(([g, i]) => mid(c, g, i)).concat([[14, 20]]).map(([x, y]) => ({x: Math.round(x), y: Math.round(y)}))),
            play(s, m, c, X) {
                const me = s.turn, [x, y] = land(s, c, m), q = find(c, x, y), [n, k] = worth(s, c, q), g = q ? q[0] + dep(c) : 0, z = q ? num(c, ...q) : 0, p = q && s.at[z] >= 0 ? X.people?.[s.at[z]] : null, kid = s.nm[Math.floor(z / 2)] || ''; let say;
                if (!q) say = ['À côté de la cible.']; else if (k === 'demande') say = p ? who(p, 'C’était bien {name} ({life}) ! Points comptés cinq fois : {n}.', 'C’était bien {name} ! Points comptés cinq fois : {n}.', {n}) : ['C’était la bonne case ! Points comptés cinq fois : {n}.', {n}];
                else if (k === 'toi') say = c.data === 'sansdate' ? ['En plein centre, mais ici seules les dates à chercher comptent.'] : p ? ['Le centre, c’est {name} : {n} points.', {name: p.name, n}] : c.data === 'branche' ? ['Le centre de la cible : {n} points.', {n}] : ['Le centre, c’est toi : {n} points.', {n}];
                else if (k === 'vide') say = !kid ? (z < 4 && root0(c) === 1 ? (z % 2 ? ['Case vide : ta mère reste à chercher. Points doublés : {n}.', {n}] : ['Case vide : ton père reste à chercher. Points doublés : {n}.', {n}]) : ['Case vide : cet ancêtre reste à chercher. Points doublés : {n}.', {n}]) : z % 2 ? ['Case vide : la mère de {name} reste à chercher. Points doublés : {n}.', {name: kid, n}] : ['Case vide : le père de {name} reste à chercher. Points doublés : {n}.', {name: kid, n}];
                else if (k === 'cache') say = n ? ['Un proche vivant ou une fiche privée, génération {g} : {n} points.', {g, n}] : ['Un proche vivant ou une fiche privée : aucun point.']; else if (k === 'date') say = p ? ['{name} a déjà sa date de naissance : aucun point.', {name: p.name}] : ['Aucun point.'];
                else say = p ? who(p, '{name} ({life}), génération {g} : {n} points.', '{name}, génération {g} : {n} points.', {g, n}) : ['Génération {g} : {n} points.', {g, n}];
                if (!s.k) s.D = []; s.D.push([Math.round(x), Math.round(y), me, q ? 1 : 0]); s.sc[me] += n; s.k++; if (s.k >= 3) { s.k = 0; s.turn = (me + 1) % c.players.length; if (!s.turn) { s.round++; if (s.round > (Number(c.rounds) || 3)) { s.over = true; s.round--; } } }
                s.h = bump(X.rand); if (!s.over) s.ask = ask(s, c, X.rand); return {anim: {ms: q ? 1900 : 900}, fly: q ? .22 : .46, say, snd: q ? 'pose' : 'faux', q, z, n, k, x, y};
            },
            aim: (s, c) => (s.over || moving(c) ? null : aimOf(c)), aimMove: (s, c, m) => { const [x, y] = fromAim(aimOf(c), m); return {x: Math.round(x), y: Math.round(y), g: 1}; },
            ai(s, c, level, X) {
                const R = X.rand, sd = ({facile: 88, moyen: 46, difficile: 25}[level] ?? 46) * (.7 + .15 * (Number(c.shake) || 2)), l = cells(c), miss = Array.from({length: 26}, () => [around(R) * sd, around(R) * sd]), C = level === 'facile' ? [mid(c, ...l[Math.floor(R() * l.length)])] : l.filter(([g, i]) => worth(s, c, [g, i])[1] !== '' || R() < .45).map(q => mid(c, ...q)); let b = C[0] || mid(c, 1, 0), bv = -1;
                if (C.length > 1) for (const [x, y] of C) { let t = 0; for (const [a, e] of miss) t += worth(s, c, find(c, x + a, y + e))[0]; if (t > bv) { bv = t; b = [x, y]; } } return {x: Math.round(b[0] + around(R) * sd), y: Math.round(b[1] + around(R) * sd)};
            },
            hint(s, c) { let b = [1, 0], bv = -1; for (const q of cells(c)) { const v = worth(s, c, q)[0]; if (v > bv) { bv = v; b = q; } } const [x, y] = mid(c, ...b); return {x: Math.round(x), y: Math.round(y)}; },
            result(s, c) { const pts = s.sc.slice(), t = topOf(pts), n = pts[0]; if (c.players.length > 1) return {win: t.win, draw: t.draw, pts, text: endText(c, pts, t)}; return {win: n ? [0] : [], draw: false, pts, text: n ? ['Toutes les fléchettes sont lancées : {n} points.', {n}] : ['Toutes les fléchettes sont lancées : aucun point.']}; },
            best: s => (s.sc[0] ? {v: s.sc[0], label: ptsLabel(s.sc[0])} : null), score: (s, c, i) => s.sc[i],
            status(s, c, names) { const o = {name: names[s.turn], k: s.k + 1, r: s.round, m: Number(c.rounds) || 3}; if (s.ask) return s.ask.name ? ['Au tour de {name}, fléchette {k} sur 3. Trouve {who}, dans l’anneau {g} !', {...o, who: s.ask.name, g: s.ask.g}] : ['Au tour de {name}, fléchette {k} sur 3. Vise la case n° {n}, dans l’anneau {g} !', {...o, n: s.ask.n, g: s.ask.g}]; return ['Au tour de {name} : fléchette {k} sur 3, tour {r} sur {m}.', o]; },
            tell(s, m, c) { const q = find(c, ...land(s, c, m)), [n, k] = worth(s, c, q); if (!q) return ['lance une fléchette à côté']; const name = s.nm[num(c, ...q)]; if (!q[0]) return ['touche le centre']; if (k === 'vide') return ['touche une case vide : {n} points', {n}]; return name ? (n ? ['touche {name} : {n} points', {name, n}] : ['touche {name} : aucun point', {name}]) : n ? ['touche la génération {g} : {n} points', {g: q[0] + dep(c), n}] : ['touche la génération {g} : aucun point', {g: q[0] + dep(c)}]; },
            points(s, c, sel) {
                if (moving(c)) { const label = sel?.ph ? ['🎯 Lancer'] : ['▶ Bouger le viseur'], h = API.cible.size(c)[1]; return [{id: 'zone', x: 500, y: h / 2, w: 1000, h, k: 'pick', label}, {id: 'go', k: 'btn', main: true, label}]; }
                return cells(c).map(([g, i]) => { const b = box(c, g, i), n = num(c, g, i), [x, y] = mid(c, g, i), v = worth(s, c, [g, i])[0]; return {id: `n${n}`, x: r1(x), y: r1(y), r: r1(clamp(Math.min(b.r1 - b.r0, (b.r0 + b.r1) / 2 * (b.b - b.a)) / 2, 21, 60)), k: 'pick', label: s.nm[n] ? ['Viser {name}, génération {g}. Points : {n}.', {name: s.nm[n], g: g + dep(c), n: v}] : ['Viser la case n° {k}, génération {g}. Points : {n}.', {k: n, g: g + dep(c), n: v}]}; });
            },
            tap(s, c, id, sel) {
                const E = API.cible, now = E.hold || E.seen || clock(); if (id === 'go' || id === 'zone') { E.hold = 0; if (!sel?.ph) return {sel: {ph: 1, t0: clock(), p0: r1(2.2 + s.h[0] * 3)}}; const [x, y] = wander(s, c, sel, now); return {move: {x, y}}; }
                const n = Number(String(id).slice(1)), q = cells(c).find(([g, i]) => num(c, g, i) === n); if (!q) return {sel: null}; const [x, y] = mid(c, ...q); return {move: {x: Math.round(x), y: Math.round(y), g: 1}};
            },
        };
        /** où montrer le viseur qui se promène : [x, y], ou rien. L'heure de ce qu'on voit est notée (seen) : la fléchette part de là. À appeler à chaque dessin */
        const look = (s, c, v, run) => { const E = API.cible, sel = v.sel; if (!v.print) E.on = !!sel?.ph; if (!sel?.ph || run) return null; E.seen = E.hold || v.now; return wander(s, c, sel, E.seen); };
        Object.assign(CIB, {W, PT, geo, gens, radii, legend, root0, num, cells, box, find, moving, aimOf, look});
    }
    /* ═════════════════════════════════════ LES DESSINS ═════════════════════════════════════
     * À plat, dans l'allure de l'app (app-jeu-trad-dessin.js) : traits nets, aplats, une ombre décalée, les couleurs des joueurs. Tout ce qui suit ne fait
     * que montrer : enlever cette partie ne change ni une règle, ni un lancer, ni un score. */
    /** la branche d'un ancêtre (0 à 3 : les quatre grands-parents) ; la fiche l'écrit dans side (q0 à q3) */
    const branch = p => { const m = /^q([0-3])/.exec(p?.side || ''); return m ? Number(m[1]) : p?.side === 'pere' ? 0 : p?.side === 'mere' ? 2 : -1; };
    /** la couleur choisie pour le plateau, si elle est foncée, et le trait qui se lit dessus */
    const skin = (c, D) => { const C = D.C, fill = C.print ? C.paper : c.board === 'noir' ? '#080808' : c.board === 'bleu' ? C.pale : c.board === 'mien' ? c.boardc || C.paper : C.paper, dark = D.ink(fill) === '#ffffff'; return {fill, dark, line: c.line || dark === (C.name === 'sombre') ? C.line : dark ? '#ffffff' : '#080808'}; };
    /** un motif à plat (réglage) sur un cadre ; rien si « Aucun », ni en contraste renforcé */
    const pattern = (g, D, kind, box, color, cx, cy) => { if (kind && kind !== 'uni' && D.C.mid !== D.C.ink) D.motif(g, null, kind, box, {color: color || D.C.mid, step: kind === 'damier' ? 40 : 26, lw: kind === 'points' ? 2.4 : 1.6, cx: cx ?? box[0] + box[2] / 2, cy: cy ?? box[1] + box[3] / 2}); };
    /** la mire, la même que celle du tonneau */
    const sight = (g, D, x, y, col) => { for (const [w, k] of [[11, D.C.paper], [5, col]]) { g.save(); g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.arc(x, y, 25, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * 14, y + b * 14); g.lineTo(x + a * 38, y + b * 38); } g.stroke(); g.restore(); } };
    /** la couleur d'un joueur, au bord de sa case ; avec son signe si on l'a demandé */
    const band = (g, v, x, y, w, h, i, lw) => { const {D} = v, col = v.colors[i] || D.C.blue; D.box(g, x, y, w, h, {fill: col, lw}); if (v.sign) D.sign(g, i + 1, x + w / 2, y + h / 2, w * .24, D.ink(col)); };
    /** les joueurs, côte à côte sous le plateau : sa couleur, son nom, son compte ; more(i, x, y, w, h) dessine à gauche du compte, sur w points (l'ombre bleue : c'est à lui) */
    const strip = (g, v, o) => {
        const {D} = v, C = D.C, {x, y, w, h = 62, score, turn = -1, room = 0, more} = o, n = v.names.length, W = (w - 16 * (n - 1)) / n, two = n > 3, k = v.big ? 1.15 : 1;
        for (let i = 0; i < n; i++) {
            const X = x + i * (W + 16), on = i === turn, b = v.sign ? (two ? 30 : 36) : two ? 14 : 20, lw = on ? 5 : 3; D.box(g, X, y, W, h, {lw, shadow: on ? 9 : 0}); band(g, v, X, y, b, h, i, lw); const L = X + b + (two ? 9 : 12), m = W - b - (two ? 18 : 22);
            if (two) { D.txt(g, v.names[i] || '', L, y + h * .3, 18 * k, {a: 'left', m, c: on || turn < 0 ? C.ink : C.grey}); D.txt(g, String(score(i)), L, y + h * .7, 26 * k, {a: 'left', m: more ? m - room : m}); if (more) more(i, X + W - 10 - room, y + h * .44, room, h * .5); }
            else { const s = String(score(i)), vw = Math.max(48, s.length * 20 * k); D.txt(g, s, X + W - 14, y + h * .53, 32 * k, {a: 'right', m: vw}); D.txt(g, v.names[i] || '', L, y + h * .53, 24 * k, {a: 'left', m: m - vw - room - 6}); if (more) more(i, X + W - 20 - vw - room, y + 8, room, h - 16); }
        }
    };
    /** la même taille pour toutes ces étiquettes : celle où la plus longue tient dans m points */
    const fit = (g, D, list, s, m) => { g.save(); g.font = `800 ${s}px ${D.F}`; const w = Math.max(1, ...list.map(t => g.measureText(String(t)).width)); g.restore(); return s * Math.min(1, m / w); };
    /* ═════════ 🥢 Les jonchets : le dessin, à plat ═════════ */
    {
        const {W, H, BOX: [BX, BY, BW, BH], MID, PT, wide, under, at, spots} = JON;
        /** ce qu'il y a au bout d'un bâton, couché vers la gauche : une échelle (et ses trous), un cavalier, un roi */
        const HEAD = {
            1: {x: 52, out: [[52, 18], [-2, 18], [-2, -18], [52, -18]], holes: [[6, 13], [21, 13], [36, 10]]},
            2: {x: 46, out: [[46, 14], [24, 17], [-2, 7], [7, -3], [20, -26], [34, -22], [29, -6], [46, -14]], eye: [13, -7]},
            3: {x: 48, out: [[48, 22], [6, 25], [23, 11], [0, 0], [23, -11], [6, -25], [48, -22]], band: 38},
        };
        /** les six couleurs, de un point à treize : du blanc au noir, plus le bâton vaut plus il est foncé */
        const hue = (q, c, p, D, T) => {
            const P = D.PLAYERS, [low, high] = T.dark ? ['#080808', '#ffffff'] : ['#ffffff', '#080808'], own = [low, P[1], P[5], P[0], P[3], high][q.g];
            return c.paint === 'branche' ? P[branch(p)] || low : c.paint === 'noir' ? (q.g < 3 ? low : high) : c.paint === 'raye' ? [P[3], P[1], P[2], P[5], P[6], P[0]][q.g] : c.paint === 'mes' ? c[`col${q.g + 1}`] || own : own;
        };
        const head = (q, c) => (c.form === 'tetes' ? HEAD[q.g >= 4 ? 3 : q.g >= 2 ? 2 : q.g] : null) || null;
        /** où écrire sur un bâton : au plus près de l'endroit dégagé (o), entre les marques : [x, y, distance depuis le bout] */
        const label = (q, c, o) => { const [x, y] = q.a, L = hyp(q.b[0] - x, q.b[1] - y), ca = (q.b[0] - x) / L, sa = (q.b[1] - y) / L, e = 26 + q.g * 14, u = clamp((o.x - x) * ca + (o.y - y) * sa, (head(q, c)?.x || 0) + e, L - e); return [x + ca * u, y + sa * u, u]; };
        /** les deux textes d'un bâton de largeur w : le nom {u, n, s, m} (milieu, longueur, taille, place) et les points, tous les deux comptés depuis le bout a */
        const texts = (q, c, v, w, o) => {
            const L = hyp(q.b[0] - q.a[0], q.b[1] - q.a[1]), from = ((!o.plain && head(q, c)?.x) || 0) + 26 + q.g * 14, end = L - 26 - q.g * 14, to = o.name && o.pts ? end - 34 : end, sx = o.spot ? o.spot[2] : L / 2;
            const s = Math.min(v.size(w * .76), w * .86), n = Math.min(to - from, (o.name || '').length * s * .68); return {name: {u: clamp(sx, from + n / 2, to - n / 2), n, s, m: to - from}, pts: o.name ? end - 14 : sx};
        };
        /** un bâton posé plus tard passe-t-il sur ce morceau (de u − n à u + n) ? */
        const hidden = (q, over, u, n, r) => { const L = hyp(q.b[0] - q.a[0], q.b[1] - q.a[1]), ca = (q.b[0] - q.a[0]) / L, sa = (q.b[1] - q.a[1]) / L, k = Math.max(1, Math.ceil(n / 14)); for (let i = -k; i <= k; i++) { const x = q.a[0] + ca * (u + n * i / k), y = q.a[1] + sa * (u + n * i / k); if (over.some(o => API.jonchets.dist(x, y, o) < r)) return true; } return false; };
        function table(g, c, v) { const {D} = v, T = skin(c, D); D.box(g, BX, BY, BW, BH, {fill: T.fill, lw: 6, shadow: 14}); pattern(g, D, c.fill, [BX + 3, BY + 3, BW - 6, BH - 6], T.fill === D.C.paper ? '' : D.mixColor(T.fill, T.line, .28)); D.box(g, BX, BY, BW, BH, {fill: '', lw: 6}); }
        /** un bâton ; o : {T, w, col, dx, dy, up (son ombre s'écarte), al, name, pts, spot, ring (couleur du tour), dash} */
        function stick(g, q, c, v, o) {
            const {D} = v, C = D.C, {T, w} = o, h = w / 2, [x, y] = q.a, dx = o.dx || 0, dy = o.dy || 0, an = Math.atan2(q.b[1] - y, q.b[0] - x), L = hyp(q.b[0] - x, q.b[1] - y), ca = cos(an), sa = sin(an), hd = o.plain ? null : head(q, c), lw = 3 * C.k, d = C.flat ? 0 : (5 + (o.up || 0)) * C.sk;
            const shape = () => { g.beginPath(); if (!hd) g.rect(0, -h, L, w); else { D.poly(g, [[hd.x, -h], [L, -h], [L, h], [hd.x, h], ...hd.out]); for (const [a, b] of hd.holes || []) { g.moveTo(a, -10); g.lineTo(a, 10); g.lineTo(a + b - 3, 10); g.lineTo(a + b - 3, -10); g.closePath(); } } };
            // sans tête : des rectangles pleins l'un sur l'autre, bien plus vite tracés qu'un contour
            const ink = D.ink(D.mixColor(o.col, '#ffffff', .35)), x0 = hd ? hd.x : 0, bar = !hd && o.al == null, e2 = lw / 2, hi = bar ? h - e2 : h, big = col => { g.fillStyle = col; g.fillRect(-e2, -h - e2, L + lw, w + lw); }; g.save(); if (o.al != null) g.globalAlpha = o.al; g.lineJoin = 'miter'; g.translate(x + dx, y + dy); g.rotate(an);
            if (o.ring) { g.save(); const e = h + 9, z = hd ? 34 : e, u = hd ? hd.x + 8 : 0; D.poly(g, [[-10, -z], [u, -z], [u, -e], [L + 9, -e], [L + 9, e], [u, e], [u, z], [-10, z]]); g.strokeStyle = C.paper; g.lineWidth = 15; g.stroke(); if (o.dash) g.setLineDash([16, 10]); g.strokeStyle = o.ring; g.lineWidth = 7; g.stroke(); g.restore(); }
            if (d) { const a = d * C.sx, b = d * C.sy; g.save(); g.translate(a * ca + b * sa, -a * sa + b * ca); if (bar) big(C.shade); else { shape(); g.fillStyle = g.strokeStyle = C.shade; g.lineWidth = lw; g.fill('evenodd'); g.stroke(); } g.restore(); }
            const base = c.paint === 'raye' ? '#ffffff' : o.col; if (bar) { big(T.line); g.fillStyle = base; g.fillRect(e2, -hi, L - lw, 2 * hi); } else { shape(); g.fillStyle = base; g.fill('evenodd'); }
            if (c.paint === 'raye') { g.fillStyle = o.col; g.beginPath(); for (let u = x0 + 8; u < L - 26; u += 30) { g.moveTo(u, hi); g.lineTo(u + 13, hi); g.lineTo(u + 13 + w * .6, -hi); g.lineTo(u + w * .6, -hi); g.closePath(); } g.fill(); }
            // les marques, autant que le rang, à chaque bout ; un bâton de la couleur du trait a un filet clair : on voit lequel passe dessus
            const m = c.paint === 'raye' ? '#080808' : ink; g.fillStyle = m; if (o.col === (T.dark ? '#ffffff' : '#080808') && !o.name) g.fillRect(x0 + 28 + q.g * 14, -1.5, L - x0 - 56 - q.g * 28, 3);
            for (let k = 0; k <= q.g; k++) for (const u of [x0 + 14 + k * 14, L - 21 - k * 14]) g.fillRect(u, -hi, 7, 2 * hi);
            if (!bar) { shape(); g.strokeStyle = T.line; g.lineWidth = lw; g.stroke(); } g.fillStyle = ink; if (hd?.eye) g.fillRect(hd.eye[0] - 3, hd.eye[1] - 3, 6, 6); if (hd?.band) g.fillRect(hd.band - 2, -21, 4, 42);
            const W = o.name || o.pts ? texts(q, c, v, w, o) : null;
            if (o.name && !o.mute) { const {u, s, m: room} = W.name; g.save(); g.translate(u, 0); if (ca < -.001 || o.flip) g.rotate(PI); D.txt(g, o.name, 0, 1, s, {c: D.ink(o.col), m: room, ...(c.paint === 'raye' ? {h: '#ffffff', c: '#080808'} : {})}); g.restore(); }
            if (o.pts && !o.bare) { g.save(); g.translate(W.pts, 0); g.rotate(-an); D.tag(g, String(PT[q.g]), 0, 0, v.size(w > 20 ? 23 : 19), {fill: C.paper, line: C.line, lw: 3, px: 6}); g.restore(); } g.restore();
        }
        /** la croisée de deux bâtons ; une croix rouge là où ça a bougé */
        const meet = (p, q) => { const ax = p.b[0] - p.a[0], ay = p.b[1] - p.a[1], bx = q.b[0] - q.a[0], by = q.b[1] - q.a[1], d = ax * by - ay * bx || 1, t = ((q.a[0] - p.a[0]) * by - (q.a[1] - p.a[1]) * bx) / d; return [p.a[0] + ax * t, p.a[1] + ay * t]; };
        const wrong = (g, D, x, y) => { D.box(g, x - 19, y - 19, 38, 38, {fill: D.C.bad, lw: 4}); D.cross(g, x, y, 9, {color: D.ink(D.C.bad), w: 5}); };
        /** la main qui tremble : un repère avance sur du blanc, puis du bleu, puis du rouge (la faute) */
        function gauge(g, D, t, y) {
            const C = D.C, w = 400, x = MID[0] - w / 2, e = [0, .46, .86, 1].map(k => x + 16 + (w - 32) * k); D.box(g, x, y, w, 68, {lw: 4, shadow: 8});
            [C.paper, C.blue, C.bad].forEach((col, i) => D.box(g, e[i], y + 26, e[i + 1] - e[i], 28, {fill: col, lw: 3})); D.cross(g, (e[2] + e[3]) / 2, y + 40, 7, {color: D.ink(C.bad), w: 4}); const X = e[0] + (e[2] - e[0]) * clamp(t, 0, 1.1); g.fillStyle = C.ink; D.poly(g, [[X - 12, y + 7], [X + 12, y + 7], [X, y + 25]]); g.fill(); D.line(g, [[X, y + 20], [X, y + 54]], {w: 5, color: C.ink, edge: C.paper, ew: 2});
        }
        /** la table est vide : les bâtons que chacun a gagnés, rangés côte à côte, du plus cher au moins cher ; les têtes, une en haut, une en bas */
        function tidy(s, c, v, put) {
            const own = s.got.filter(l => l.length), n = own.reduce((a, l) => a + l.length, 0), gap = 40, step = Math.min(46, (BW - 70 - gap * (own.length - 1)) / n), w = Math.min(wide(n), step * .7), tops = c.form === 'tetes' && step > 26; let i = 0, x = MID[0] - (step * (n - 1) + gap * (own.length - 1)) / 2;
            for (const l of own) { for (const [k, r] of l.slice().sort((a, b) => b[1] - a[1])) { const top = tops && i++ % 2 === 0; put({k, g: r, a: [x, top ? 90 : 626], b: [x, top ? 626 : 90]}, {w, name: w > 15 && v.people[k]?.name || '', pts: false, spot: [0, 0, 268], flip: top, plain: !tops}); x += step; } x += gap; }
        }
        /** sous la table : ce que chacun a pris */
        function foot(g, s, c, v) {
            const {D} = v, C = D.C, T = skin(c, D), y = 722, h = 60, n = c.players.length, on = s.over || v.print ? -1 : s.turn;
            const won = (i, x, Y, w, z) => { const l = s.got[i] || [], st = Math.min(13, (w - 10) / Math.max(1, l.length - 1)); l.forEach(([k, r], j) => { const col = hue({g: r}, c, v.people[k], D, T); D.box(g, x + w - 10 - (l.length - 1 - j) * st, Y + z * .12, 8, z * .76, {fill: col, lw: 2}); }); };
            strip(g, v, {x: BX, y, w: n > 1 ? BW : 430, h, score: i => s.sc[i], turn: on, room: n > 3 ? 0 : [150, 190, 90][n - 1], more: n > 3 ? null : won}); if (n > 1) return;
            for (let i = 0; i < 3; i++) { const x = 474 + i * 68; D.box(g, x, y, 60, h, {lw: 3}); if (i < s.err[0]) D.cross(g, x + 30, y + h / 2, 14, {color: C.bad, w: 8}); }
            D.plate(g, 702, y, 264, h, {name: v.T('Sur la table'), value: s.L.length, vw: 66, k: v.big ? 1.12 : 1});
        }
        API.jonchets.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, run = v.m && v.t < 1 && v.prev, st = run ? v.prev : s, T = skin(c, D), P = v.people, info = v.info || {}, ok = run && !info.why, k = v.t, pull = run ? null : API.jonchets.pull, w = wide(st.n);
            v.cache('jonchets', h => table(h, c, v)); const names = c.txt === 'noms' || c.txt === 'deux', pts = c.txt === 'points' || c.txt === 'deux' || v.sign, place = names || pts ? new Map(spots(st).map(o => [o.k, label(st.L[at(st, o.k)], c, o)])) : null;
            const put = (q, o) => stick(g, q, c, v, {T, w, col: hue(q, c, P[q.k], D, T), name: names && P[q.k] ? P[q.k].name : '', pts, spot: place?.get(q.k), ...o}), dir = q => { const l = hyp(q.b[0] - q.a[0], q.b[1] - q.a[1]); return [(q.b[0] - q.a[0]) / l, (q.b[1] - q.a[1]) / l]; };
            const me = run ? at(st, v.m.k) : -1, shake = run && info.why ? new Set([v.m.k, ...(info.why === 'dessus' ? info.up || [] : under(st, me).map(q => q.k))]) : null, sw = sin(k * 38) * 7 * Math.max(0, 1 - k * 1.7); let fly = null;
            // un nom, des points à moitié cachés ne se lisent pas : ils attendent que la place soit libre
            const still = place && new Map(), tags = []; if (place) for (let i = st.L.length - 1; i >= 0; i--) {
                const q = st.L[i], over = st.L.slice(i + 1), [ca, sa] = dir(q), x = texts(q, c, v, w, {name: names && P[q.k]?.name, pts, spot: place.get(q.k)}), px = q.a[0] + ca * x.pts, py = q.a[1] + sa * x.pts;
                const bare = pts && (hidden(q, over, x.pts, 0, w / 2 + 19) || tags.some(t => hyp(t[0] - px, t[1] - py) < 36)); if (pts && !bare) tags.push([px, py]); still.set(q.k, {bare, mute: names && hidden(q, over, x.name.u, x.name.n / 2, w + 2)});
            }
            st.L.forEach((q, i) => {
                if (ok && q.k === v.m.k) { fly = q; return; } const o = {...still?.get(q.k)}, [ca, sa] = dir(q);
                if (shake?.has(q.k)) { o.dx = sw * (i % 2 ? 1 : -1); o.dy = sw * .6; if (q.k === v.m.k) { const d = (v.m.p || 0) * (1 - D.ease(Math.min(1, k * 1.6))); o.dx += ca * d; o.dy += sa * d; o.ring = C.blue; } else if (info.why === 'dessus') o.ring = C.bad; }
                if (pull && pull.k === q.k) { const j = pull.t > .55 ? sin((v.now || 0) / 22) * 3 * pull.t : 0; o.dx = ca * pull.d - sa * (pull.e * .35 + j); o.dy = sa * pull.d + ca * (pull.e * .35 + j); o.up = 4; }
                if (!run && !v.print) { if (v.hint && v.hint.k === q.k) { o.ring = C.ok; o.dash = true; } else if (v.sel != null && Number(v.sel) === q.k) o.ring = C.blue; } put(q, o);
            });
            if (run && info.why === 'dessus') { const l = []; for (const q of st.L.slice().reverse()) if (info.up?.includes(q.k)) { const [x, y] = meet(st.L[me], q); if (l.every(z => hyp(z[0] - x, z[1] - y) > 46)) l.push([x, y]); } for (const z of l) wrong(g, D, ...z); } if (run && info.why === 'tremble') { const q = st.L[me]; wrong(g, D, (q.a[0] + q.b[0]) / 2, (q.a[1] + q.b[1]) / 2); }
            if (pull) { const q = st.L[at(st, pull.k)]; if (q) gauge(g, D, pull.t, (q.a[1] + q.b[1]) / 2 < 250 ? BY + BH - 92 : BY + 20); }
            if (fly) {
                const q = fly, [ca, sa] = dir(q), mx = (q.a[0] + q.b[0]) / 2, my = (q.a[1] + q.b[1]) / 2, p0 = v.m.p || 0, to = p0 ? Math.sign(p0) : (mx - MID[0]) * ca + (my - MID[1]) * sa >= 0 ? 1 : -1, e = Math.min(1, k * 1.25), p = P[q.k];
                if (c.out === 'disparait') { if (e < 1) put(q, {al: 1 - e}); } else if (e < 1) { const d = p0 + to * e * e * 1250; put(q, {dx: ca * d, dy: sa * d, up: 4}); } D.card(g, clamp(mx, 190, 800), clamp(my, 90, 610), {title: `+ ${PT[q.g]}`, name: p?.name, sub: p ? life(p) : '', s: 38, m: 380, al: Math.min(k * 6 - .4, (1 - k) * 7)});
            }
            if (s.over && !run && !s.L.length) tidy(s, c, v, put); foot(g, run && !ok ? s : ok && k < .5 ? v.prev : s, c, v);
        };
    }
    /* ═════════ 🎳 Le quillier : le dessin, à plat ═════════ */
    {
        const {W, H, K, X0, Y0, SIDE, END, BACK} = Q, LX = X0 - SIDE * K - 3, LW = 2 * SIDE * K + 6, TOP = 20, LT = Y0 - END * K - 3, LB = Y0 + BACK * K, RX = 500, RW = 466, PH = 540;
        const hue = (i, c, p, D) => (c.mode === 'roi' && i === Q.king(c) ? '#080808' : c.paint === 'branche' ? D.PLAYERS[branch(p)] || '#ffffff' : c.paint === 'peintes' ? D.PLAYERS[i % 10] : '#ffffff');
        /** une quille debout, vue de haut : un rond, avec les initiales, la photo ou le numéro ; le roi a un cercle de plus */
        function pin(g, v, c, i, x, y, r, o = {}) {
            const {D} = v, C = D.C, p = v.people[i], king = c.mode === 'roi' && i === Q.king(c), line = o.line || C.line, sg = v.sign && c.paint === 'branche' && !king ? branch(p) + 1 : 0, q = r * .37, a = x + r * .84, b = y - r * .84; if (o.al === 0) return; g.save(); if (o.al != null) g.globalAlpha = o.al;
            D.pawn(g, x, y, r, {color: hue(i, c, p, D), line, lw: 4, depth: o.flat ? 0 : 6, ...(c.faces && p ? {person: p} : {text: i + 1})}); if (king) { g.strokeStyle = line; g.lineWidth = 3.5 * C.k; g.beginPath(); g.arc(x, y, r + 7, 0, 7); g.stroke(); }
            // le signe de la branche, en haut à droite : il ne touche ni les initiales, ni le prénom
            if (sg) { D.box(g, a - q, b - q, 2 * q, 2 * q, {lw: 2.5}); D.sign(g, sg, a, b, q * .56); } g.restore();
        }
        /** une quille qui tombe ou couchée : le ventre, le cou et la tête, le long de (ux, uy), sur la longueur L ; hachurée une fois par terre */
        function lying(g, v, x, y, ux, uy, L, R, o) {
            const {D} = v, C = D.C, a = (u, w) => [x + ux * L * u - uy * w, y + uy * L * u + ux * w], bar = (q, u0, u1, w) => { const l = [a(u0, -w), a(u1, -w), a(u1, w), a(u0, w)]; l.forEach(([X, Y], i) => (i ? q.lineTo(X, Y) : q.moveTo(X, Y))); q.closePath(); }, dot = (q, u, r) => { const [X, Y] = a(u, 0); q.moveTo(X + r, Y); q.arc(X, Y, r, 0, 7); };
            g.save(); if (o.al != null) g.globalAlpha = o.al; D.outline(g, q => { bar(q, 0, .36, R * .62); dot(q, .36, R); bar(q, .36, .88, R * .34); dot(q, .9, R * .52); }, {union: true, lw: 4, line: o.line, shadow: o.shadow ?? 6, fill: o.down ? C.soft : o.col, motif: o.down ? 'hachures' : '', mc: C.grey, step: 10, mw: 2.4, box: [x - L - R, y - L - R, 2 * (L + R), 2 * (L + R)]}); g.restore();
        }
        /** ce qui ne bouge pas : la piste, son bandeau noir, la ligne d'où l'on lance */
        function lane(g, c, v) {
            const {D} = v, C = D.C, T = skin(c, D); pattern(g, D, c.around, [0, 0, W, H]); D.box(g, LX, TOP, LW, LB - TOP, {fill: C.line, lw: 6, shadow: 14}); g.fillStyle = T.fill; g.fillRect(LX + 3 * C.k, LT, LW - 6 * C.k, LB - LT - 3 * C.k); const y = Y0 - 66 * K; D.line(g, [[LX, y], [LX + LW, y]], {w: 3, color: T.line}); D.box(g, LX, TOP, LW, LB - TOP, {fill: '', lw: 6});
        }
        /** le plan des quilles : qui est debout, qui est couché */
        function plan(g, pins, c, v) {
            const {D} = v, C = D.C, cx = RX + RW / 2, L = Q.lay(c), size = fit(g, D, L.map((_, i) => v.people[i]?.first || ''), v.size(25), 146); D.box(g, RX, TOP, RW, PH, {lw: 4, shadow: 9});
            L.forEach(([a, b], i) => { const x = cx + a * 152, y = TOP + PH - 106 - b * 171, p = v.people[i], up = pins[i]?.[2], nm = c.names && p?.first; if (up) pin(g, v, c, i, x, y, 50, {flat: true}); else lying(g, v, x - 58, y, 1, 0, 116, 27, {down: true, shadow: 0}); if (nm) D.txt(g, p.first, x, y + 74, size, {c: up ? C.ink : C.grey}); });
        }
        /** à côté : les points, tour par tour */
        function scores(g, s, c, v) {
            const {D} = v, C = D.C, n = c.players.length, y0 = TOP + PH + 38, room = LB - y0, exact = c.mode === 'exact', T = Number(c.target) || 31, on = s.over || v.print ? -1 : s.turn, big = v.big ? 1.12 : 1, val = k => (exact ? `${k} / ${T}` : k), vw = exact ? 170 : 110;
            if (Number(c.teams) && n > 1) {
                const m = Math.ceil(n / 2), lh = Math.min(38, (room / 2 - 97) / m), HH = 82 + m * lh; [0, 1].forEach(t => { const y = y0 + t * (HH + 24), my = on >= 0 && on % 2 === t; D.box(g, RX, y, RW, HH, {lw: my ? 5 : 3, shadow: my ? 9 : 0}); D.plate(g, RX, y, RW, 64, {color: v.colors[t] || C.blue, sign: v.sign ? t + 1 : 0, name: Q.side(c, t), value: val(Q.total(s, c, t)), vw, k: big}); if (my) D.box(g, RX, y, RW, HH, {fill: '', lw: 5}); c.players.forEach((_, i) => { if (i % 2 !== t) return; const Y = y + 74 + (i >> 1) * lh + lh / 2, me = i === on; if (me) { g.fillStyle = C.blue; g.fillRect(RX + 6, Y - 8, 16, 16); } D.txt(g, v.names[i] || '', RX + 34, Y, 21 * big, {a: 'left', c: me ? C.ink : C.grey, m: RW - 130}); D.txt(g, String(s.sc[i]), RX + RW - 20, Y, 24 * big, {a: 'right', c: me ? C.ink : C.grey}); }); }); return;
            }
            if (n > 4) return c.players.forEach((_, i) => { const w = (RW - 16) / 2, x = RX + i % 2 * (w + 16), y = y0 + (i >> 1) * 78, me = i === on, lw = me ? 5 : 3, b = v.sign ? 36 : 16; D.box(g, x, y, w, 62, {lw, shadow: me ? 9 : 0}); band(g, v, x, y, b, 62, i, lw); D.txt(g, v.names[i] || '', x + b + 12, y + 32, 20 * big, {a: 'left', m: w - b - 28 - (exact ? 96 : 50)}); D.txt(g, String(val(s.sc[i])), x + w - 12, y + 33, (exact ? 24 : 28) * big, {a: 'right', m: exact ? 92 : 50}); });
            const R = exact ? 0 : Number(c.rounds) || 5, tab = R > 1 && n < 4, h = n === 1 ? 78 : 64, ch = n === 1 ? 82 : R > 5 ? 34 : 52, cols = Math.min(5, R), w = RW / cols, step = h + (tab ? Math.ceil(R / 5) * ch + 20 : 16);
            for (let i = 0; i < n; i++) {
                const y = y0 + i * step, late = s.tab[i] || [], me = i === on, HH = h + (tab ? Math.ceil(R / 5) * ch : 0); if (me) D.box(g, RX, y, RW, HH, {lw: 5, shadow: 9}); if (tab) for (let k = 0; k < R; k++) { const x = RX + (k % cols) * w, Y = y + h + Math.floor(k / 5) * ch, now = me && k === late.length, q = now && s.th ? s.got : late[k]; D.box(g, x, Y, w, ch, {lw: 3}); if (now) { g.strokeStyle = C.blue; g.lineWidth = 5; g.strokeRect(x + 5.5, Y + 5.5, w - 11, ch - 11); } if (n === 1) D.txt(g, String(k + 1), x + 14, Y + 20, 18, {a: 'left', c: C.grey, w: 700}); if (q != null) D.txt(g, String(q), x + w / 2, Y + ch * (n === 1 ? .6 : .54), (n === 1 ? 36 : 27) * big, {c: now ? C.blue : C.ink, m: w - 24}); }
                D.plate(g, RX, y, RW, h, {color: v.colors[i] || C.blue, sign: v.sign ? i + 1 : 0, name: v.names[i] || '', value: val(s.sc[i]), vw, k: big}); if (me) D.box(g, RX, y, RW, HH, {fill: '', lw: 5});
            }
        }
        /** la visée : le chemin de la boule ; le trait plein dit la force */
        function guide(g, c, D, m, col) {
            const l = Q.track(c, m, 296); if (l.length < 2) return; const k = clamp((Number(m.f) - 30) / 70, 0, 1), n = Math.max(1, Math.round((l.length - 1) * k)), a = l[l.length - 2], b = l[l.length - 1], an = Math.atan2(b[1] - a[1], b[0] - a[0]), tip = [b[0] + cos(an) * 24, b[1] + sin(an) * 24];
            D.line(g, l, {w: 6, color: col, dash: [14, 10], edge: '', cap: 'butt'}); D.line(g, l.slice(0, n + 1), {w: 12, color: col}); g.fillStyle = col; D.poly(g, [tip, [b[0] - sin(an) * 14, b[1] + cos(an) * 14], [b[0] + sin(an) * 14, b[1] - cos(an) * 14]]); g.fill();
        }
        API.quillier.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, T = skin(c, D), S = Q.shape(c), R = S.r * K, info = v.info, {run, list, b, sum, say} = Q.film(s, v); v.cache('quillier', h => lane(h, c, v));
            D.txt(g, (c.mode === 'exact' ? v.T('{t} tout juste', {t: Number(c.target) || 31}) : v.T('Tour {r} sur {m}', {r: sum.round, m: Number(c.rounds) || 5})).toLocaleUpperCase('fr-FR'), X0, (TOP + LT) / 2 + 3, 32, {c: D.ink(C.line), m: LW - 40, ls: 1.5});
            const hue1 = v.colors[sum.turn] || C.blue, own = v.sign ? {sign: sum.turn + 1} : {ring: true}, ball = (x, z, r, al) => { const [X, Y] = Q.pj(x, z); g.save(); if (al != null) g.globalAlpha = clamp(al, 0, 1); D.pawn(g, X, Y, r * K, {color: hue1, ...own, line: T.line}); g.restore(); };
            if (!run && !v.print && !s.over) { if (v.hint) guide(g, c, D, v.hint, C.ok); if (v.aim && v.aim.f != null) guide(g, c, D, {a: v.aim.a, f: v.aim.f, e: c.fx}, C.blue); }
            // les boules qui restent à ce tour, à droite de la ligne
            const rest = s.over && !run ? 0 : (Number(c.throws) || 2) - sum.th - 1; for (let i = 0; i < rest; i++) D.pawn(g, LX + LW - 34 - i * 44, LB - 34, 17, {color: hue1, ...own, line: T.line});
            // les quilles couchées d'abord, la boule, puis celles qui sont debout
            const up = []; for (const o of list) { const [x, y] = Q.pj(o.x, o.z); if (o.th < .12) { up.push([o, x, y]); continue; } const l = S.H * sin(o.th) * K, down = o.th > .8; lying(g, v, x, y, o.dx, -o.dz, l, R * (down ? .82 : .92), {col: hue(o.i, c, v.people[o.i], D), down, al: o.al, line: T.line}); }
            if (!s.over || run) ball(b[0], b[1], Q.ball(c), b[3]); for (const [o, x, y] of up) pin(g, v, c, o.i, x + (o.dx || 0) * o.th * 60, y - (o.dz || 0) * o.th * 60, R, {al: o.al, line: T.line});
            plan(g, sum.pins, c, v); scores(g, sum, c, v); if (say && info.n) D.card(g, X0, Y0 - 190 * K, {title: `+ ${info.n}`, s: 60, min: 170, al: say});
        };
    }
    /* ═════════ 🐸 Le jeu du tonneau : le dessin, à plat ═════════ */
    {
        const {W, H, HAND, AIM, targets, lines} = TON, X0 = 180, X1 = 820, Y0 = 92, YB = 190, YC = 600, Y1 = 790;
        const faceOf = (c, C) => (c.board === 'noir' ? '#080808' : c.board === 'bleu' ? C.pale : c.board === 'mien' ? c.boardc || C.paper : C.paper);
        /** la grenouille : cinq carrés et une gueule noire ; ou le portrait d'un ancêtre au-dessus de la gueule. o : 1 ouverte, 0 fermée */
        function mouth(g, c, v, o) {
            const {D} = v, C = D.C, col = c.frog || '#198754', p = c.mid === 'portrait' ? v.people[0] : null;
            if (p) { D.box(g, 444, 246, 112, 138, {fill: C.paper, lw: 5}); const im = p.img && (p.img.naturalWidth || p.img.width); D.face(g, 500, 281, 27, p, {sq: true, bg: im ? '' : C.pale, ring: true, rw: 3}); }
            else { for (const x of [445, 513]) D.box(g, x, 250, 42, 46, {fill: col, lw: 5}); D.box(g, 440, 292, 120, 92, {fill: col, lw: 5}); for (const x of [466, 534]) { g.fillStyle = '#ffffff'; g.fillRect(x - 11, 260, 22, 22); g.fillStyle = '#080808'; g.fillRect(x - 5, 265, 10, 12); } }
            const h = 50 * Math.max(.14, o); g.fillStyle = '#080808'; g.fillRect(467, 332 + 25 - h, 66, h); if (!p) { g.strokeStyle = C.line; g.lineWidth = 4 * C.k; g.strokeRect(467, 332 + 25 - h, 66, h); }
        }
        /** le fond et le meuble : un bandeau, un plateau, un casier */
        function cabinet(g, c, v, T, n) {
            const {D} = v, C = D.C, face = faceOf(c, C), trait = D.ink(face) === '#ffffff' && C.name === 'clair' ? '#ffffff' : C.line, cols = Math.ceil(n / 2), cw = (X1 - X0) / cols;
            if (c.around && c.around !== 'uni') D.motif(g, null, c.around, [0, 0, W, H], {color: C.mid, step: 26, lw: c.around === 'points' ? 2.4 : 1.6});
            D.box(g, X0, Y0, X1 - X0, Y1 - Y0, {fill: C.paper, lw: 6, shadow: 14}); g.fillStyle = C.line; g.fillRect(X0, Y0, X1 - X0, YB - Y0); D.txt(g, v.T('LE TONNEAU'), 500, (Y0 + YB) / 2 + 2, 50, {c: D.ink(C.line), m: 560, ls: 2});
            g.fillStyle = face; g.fillRect(X0 + 3 * C.k, YB, X1 - X0 - 6 * C.k, YC - YB);
            for (const q of T) {
                const {x, y, r} = q; if (q.k === 'gueule') continue;
                if (q.k === 'pont') { D.box(g, x - 34, y - 36, 68, 70, {fill: C.blue, lw: 4, line: trait}); D.box(g, x - 25, y - 4, 50, 38, {fill: '#080808', lw: 4, line: trait}); continue; }
                D.outline(g, z => z.arc(x, y, r + 1, 0, 7), {fill: '#080808', lw: 4, line: face === '#080808' || C.name === 'sombre' ? C.paper === '#ffffff' ? '#ffffff' : C.line : C.line});
            }
            // le casier : une case par palet
            D.line(g, [[X0, YC], [X1, YC]], {w: 6}); for (let i = 0; i < 2 * cols; i++) { const x = X0 + (i % cols) * cw, y = i < cols ? YC : (YC + Y1) / 2, h = (Y1 - YC) / 2; if (i >= n) D.motif(g, null, 'hachures', [x + 9, y + 9, cw - 18, h - 18], {step: 12});  }
            for (let i = 1; i < cols; i++) D.line(g, [[X0 + i * cw, YC], [X0 + i * cw, Y1]], {w: 3}); D.line(g, [[X0, (YC + Y1) / 2], [X1, (YC + Y1) / 2]], {w: 3}); g.save(); g.strokeStyle = C.line; g.lineWidth = 6 * C.k; g.strokeRect(X0, Y0, X1 - X0, Y1 - Y0); g.restore();
        }
        API.tonneau.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, T = targets(c), run = v.m && v.t < 1 && v.info?.path, st = run ? v.prev : s, me = st.turn, n = Number(c.n) || 8, info = v.info || {}, np = c.players.length;
            const hue = i => (c.disc === 'noir' ? '#080808' : c.disc === 'blanc' ? '#ffffff' : c.disc === 'mien' ? c.discc || C.blue : v.colors[i] || C.blue), palet = (x, y, r, up = 0, i = me) => D.pawn(g, x, y, r, {color: hue(i), ring: true, depth: r * .2 + up});
            v.cache(`tonneau-${n}`, h => cabinet(h, c, v, T, n));
            // ce qui est écrit : les points dans le trou, le prénom sur une étiquette au bord
            const eat = run && info.at === 0 && v.t > info.fly ? 1 - Math.min(1, (v.t - info.fly) * 5) : 1; mouth(g, c, v, eat);
            const mill = T.find(q => q.k === 'moulin'); if (mill) { const spin = run && (info.at === T.indexOf(mill) || (!info.n && v.t > info.fly && hyp(info.path[0][0] - mill.x, info.path[0][1] - mill.y) < 40)) && v.t > info.fly ? (v.t - info.fly) * 14 : 0; g.save(); g.translate(mill.x, mill.y); g.rotate(st.mill + spin); g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) { g.rotate(PI / 2); g.fillRect(3, -4, mill.r - 5, 8); } g.fillRect(-6, -6, 12, 12); g.restore(); }
            T.forEach((q, i) => {
                const p = v.people[i], nm = p?.first || '', pts = c.txt !== 'noms' || !nm, low = q.k === 'gueule' ? q.y + 44 : q.k === 'pont' ? q.y + 34 : q.y + q.r + 3;
                if (pts) { if (q.k === 'moulin') D.tag(g, String(q.p), q.x, YB, v.size(19), {fill: C.paper, m: 120}); else if (!(q.k === 'gueule' && eat < 1)) D.txt(g, String(q.p), q.x, q.k === 'gueule' ? q.y - 7 : q.k === 'pont' ? q.y + 16 : q.y + 1, Math.min(v.size(26), q.r * .84), {c: '#ffffff', m: q.k === 'pont' ? 44 : q.k === 'gueule' ? 60 : q.r * 1.72}); }
                if (c.txt !== 'points' && nm && !(pts && q.k === 'moulin')) D.tag(g, nm, q.x, q.k === 'moulin' ? YB : low, v.size(16), {fill: C.paper, lw: 2.5, m: String(c.holes) === '13' ? 92 : 112});
            });
            for (const [x, y] of st.L) palet(x, y, 22);
            // les cases du bas : ce que chaque palet a rapporté
            const cols = Math.ceil(n / 2), cw = (X1 - X0) / cols, ch = (Y1 - YC) / 2, late = !run || v.t > (info.fly || 0) + .25, got = late ? s.got[me] || [] : st.got[me] || [];
            for (let i = 0; i < n; i++) { const x = X0 + (i % cols) * cw, y = i < cols ? YC : YC + ch, q = got[i]; if (q?.[0] < 0) D.motif(g, null, 'hachures', [x + 9, y + 9, cw - 18, ch - 18], {step: 12, bg: C.soft}); D.txt(g, String(i + 1), x + 13, y + 20, 15, {a: 'left', c: C.grey, w: 700}); if (q) { D.txt(g, String(q[1]), x + cw / 2, y + ch * .58, v.size(cols > 5 ? 26 : 34), {c: q[0] < 0 ? C.grey : C.ink, m: cw - 14}); } else if (i === st.k && !s.over && !v.print) { g.save(); g.strokeStyle = C.blue; g.lineWidth = 5; g.strokeRect(x + 5.5, y + 5.5, cw - 11, ch - 11); g.restore(); } }
            // les palets qui restent, puis les points de chacun
            const rest = n - st.k - (run ? 1 : 0); if (!s.over || run) for (let i = 0; i < rest; i++) palet(38 + i * Math.min(38, 270 / n), 850, 15);
            const sum = late ? s : st, xs = 330, wide = (980 - xs) / np; if (np < 2) D.plate(g, 600, 818, 372, 62, {color: hue(0), name: v.names[0] || '', value: sum.sc[0], vw: 130, on: !v.print && !s.over, k: c.big ? 1.15 : 1});
            else for (let i = 0; i < np; i++) { const x = xs + i * wide, w = wide - 12, on = i === me && !s.over && !v.print; D.box(g, x, 818, w, 62, {lw: on ? 5 : 3, shadow: on ? 7 : 0}); D.box(g, x, 818, 14, 62, {fill: hue(i), lw: on ? 5 : 3}); D.txt(g, v.names[i] || '', x + 24, 836, v.size(np > 4 ? 15 : 17), {a: 'left', m: w - 32, c: on ? C.ink : C.grey}); D.txt(g, String(sum.sc[i]), x + 24, 861, v.size(24), {a: 'left', m: w - 32}); }
            // viser : les deux traits, ou la mire
            const sel = TON.look(c, v, run); if (sel) { const x = sel.ph === 1 ? sel.p : sel.x; D.line(g, [[x, YB + 3], [x, YC - 3]], {w: 7, color: C.blue, edge: C.paper, ew: 3}); if (sel.ph === 2) D.line(g, [[X0 + 3, sel.p], [X1 - 3, sel.p]], {w: 7, color: C.blue, edge: C.paper, ew: 3}); }
            const sight = (x, y, col) => { for (const [w, k] of [[11, C.paper], [5, col]]) { g.save(); g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.arc(x, y, 25, 0, 7); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * 14, y + b * 14); g.lineTo(x + a * 38, y + b * 38); } g.stroke(); g.restore(); } };
            if (!run && !v.print && !s.over) { if (v.hint) sight(v.hint.x, v.hint.y, C.ok); if (v.aim && v.aim.f != null && !lines(c)) { const [x, y] = fromAim(AIM, v.aim); const k = (HAND[1] - YC) / (HAND[1] - y); D.line(g, [[HAND[0] + (x - HAND[0]) * k, YC], [x, y + 38]], {w: 6, color: C.blue, dash: [14, 10]}); sight(x, y, C.blue); } }
            if (!run) return;
            const f = info.fly, P = info.path, a = P[0], z = P[P.length - 1], q = info.at >= 0 ? T[info.at] : null, flat = c.arc === 'direct';
            if (v.t < f) { // en l'air : plus il est haut, plus son ombre s'écarte
                const slide = flat ? .72 : 1, k = Math.min(1, v.t / f / slide), up = flat ? 40 : 200; let x = HAND[0] + (a[0] - HAND[0]) * k, y = HAND[1] + (a[1] - HAND[1]) * k; const j = v.t / f; if (j > slide) { const u = (j - slide) / (1 - slide); [x, y] = D.along(P.length > 1 ? P : [a, a], u * (2 - u)); } const h = sin(k * PI) * up; palet(x, y - h, 44 - 22 * k, h * .12);
            } else {
                const u = (v.t - f) / (1 - f); if (!q) { if (!info.out) palet(z[0], z[1] - Math.abs(sin(u * PI * 2)) * 10 * (1 - u), 22); else { const k = Math.min(1, u * 1.6); palet(z[0] + (z[0] < 500 ? -60 : 60) * k, z[1] + (806 - z[1]) * k * k, 22); } }
                else { const cy = q.y - (q.k === 'gueule' ? 8 : 0), k = Math.min(1, u * 6); if (k < 1) palet(z[0] + (q.x - z[0]) * k, z[1] + (cy - z[1]) * k, 22 * (1 - k * .55)); if (u > .1) { g.save(); g.strokeStyle = C.blue; g.lineWidth = 8; g.globalAlpha = clamp((1 - u) * 5, 0, 1); const R = (q.r + 12) * (1 + .1 * sin(u * 18)); g.beginPath(); if (q.k === 'trou' || q.k === 'moulin') g.arc(q.x, cy, R, 0, 7); else g.rect(q.x - R, cy - R * .8, 2 * R, R * 1.6); g.stroke(); g.restore(); const p = v.people[info.at]; D.card(g, q.x, q.y > 330 ? q.y - 112 : q.y + 118, {title: `+ ${info.n}`, name: p?.name, sub: p ? life(p) : '', al: Math.min(u * 7 - .7, (1 - u) * 6)}); } }
            }
        };
    }
    /* ═════════ 🎯 La cible des ancêtres : le dessin, à plat ═════════ */
    {
        const {W, PT, geo, gens, radii, legend, root0, num, cells, box, find, moving, aimOf} = CIB;
        /** une fléchette : la pointe là où elle touche, un corps noir, un triangle à la couleur du joueur ; k : sa taille ; bare : sans filet clair autour ; a, b : de quel côté va la queue (1 : à droite, en bas) */
        function dart(g, D, x, y, col, k = 1, al, bare, a1 = 1, b1 = 1) {
            const C = D.C, u = .62 * a1, w = .785 * b1, at = (d, e) => [x + (u * d - w * e) * k, y + (w * d + u * e) * k], wing = [at(52, 0), at(88, -17), at(88, 17)], lines = e => { g.strokeStyle = e ? C.paper : C.line; for (const [a, b, n] of [[0, 60, 5], [18, 42, 12]]) { g.lineWidth = n * k + e; g.beginPath(); g.moveTo(...at(a - (e ? 3 : 0), 0)); g.lineTo(...at(b, 0)); g.stroke(); } D.poly(g, wing); g.lineWidth = 4 * k * C.k + e; g.stroke(); };
            g.save(); if (al != null) g.globalAlpha = al; g.lineJoin = 'miter'; if (!bare) lines(7); D.poly(g, wing); g.fillStyle = col; g.fill(); lines(0); g.restore();
        }
        const ring = (g, z, b, e = 0) => { g.beginPath(); if (!b.r0) return g.arc(z.cx, z.cy, z.R0 - e, 0, 7); const f = r => e / r; g.arc(z.cx, z.cy, b.r0 + e, b.a + f(b.r0), b.b - f(b.r0)); g.arc(z.cx, z.cy, b.r1 - e, b.b - f(b.r1), b.a + f(b.r1), true); g.closePath(); };
        /** la cible, ses cases et leurs noms ; la légende des métiers ou des régions */
        function board(g, s, c, v) {
            const {D} = v, C = D.C, z = geo(c), G = gens(c), round = z.a1 >= PI, lab = p => (c.paint === 'metiers' ? String(p.job || '').toLocaleLowerCase('fr-FR').trim() : p.region || p.btown || ''), all = cells(c), who = q => { const k = s.at[num(c, ...q)]; return k >= 0 ? v.people[k] : null; };
            // les métiers ou les régions les plus présents : une couleur chacun
            const tally = {}; if (legend(c)) for (const q of all) { const p = who(q), t = p ? lab(p) : ''; if (t) tally[t] = (tally[t] || 0) + 1; } const top = Object.entries(tally).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(x => x[0]), many = top.length > 9, shown = many ? top.slice(0, 8) : top;
            pattern(g, D, c.around, [0, 0, W, v.H], null, z.cx, z.cy); D.outline(g, q => { q.moveTo(z.cx + z.R0, z.cy); q.arc(z.cx, z.cy, z.R0, 0, 7); if (round) { q.moveTo(z.cx + z.R, z.cy); q.arc(z.cx, z.cy, z.R, 0, 7); } else { q.moveTo(z.cx, z.cy); q.arc(z.cx, z.cy, z.R, z.a0, z.a1); q.closePath(); } }, {union: true, lw: 4, shadow: 14});
            const part = ([a, i]) => (root0(c) > 1 ? (a === 1 ? i * 2 : Math.floor(i / 2 ** a * 4)) : a === 1 ? i * 2 : Math.floor(i / 2 ** a * 4)), kind = q => { const k = s.at[num(c, ...q)]; return s.bare ? 'num' : k === -1 ? 'vide' : k < 0 ? 'cache' : c.data === 'sansdate' && !s.nd.includes(num(c, ...q)) ? 'date' : ''; };
            const tint = (q, k) => { const [a, i] = q, odd = (a + i) % 2, p = who(q); if (k === 'cache' || k === 'date') return C.soft; if (k === 'vide') return C.paper; if (c.paint === 'noir') return odd ? '#ffffff' : '#080808'; if (c.paint === 'quarts') return odd ? C.paper : D.PLAYERS[part(q)]; if (legend(c)) { const t = p ? lab(p) : ''; return !t ? C.paper : D.PLAYERS[shown.indexOf(t)] || C.mid; } return odd ? C.paper : a === G ? C.blue : C.pale; };
            // en noir et blanc, les traits restent noirs, même sur un fond sombre
            const edge = c.paint === 'noir' ? c.line || '#080808' : C.line;
            for (let a = 1; a <= G; a++) {
                const row = all.filter(q => q[0] === a), b0 = box(c, a, 0), rm = (b0.r0 + b0.r1) / 2, wide = rm * (b0.b - b0.a), tall = b0.r1 - b0.r0, texts = row.map(q => {
                    const n = num(c, ...q), p = who(q), k = kind(q), j = v.sign && p && !k && legend(c) ? shown.indexOf(lab(p)) + 1 : 0, no = j ? ` (${j})` : '', yr = p?.by ? String(p.by) : '?'; if (k === 'num' || (p && c.txt === 'numero')) return [String(n) + no]; if (k === 'vide') return ['?', '× 2', '?']; if (k === 'cache') return ['…']; return c.txt === 'annee' ? [yr + no] : c.txt === 'prenom' ? [p.first + no] : [p.first, yr + no, p.first + no];
                }), em = i => 1 / fit(g, D, texts.map(L => L[i] || L[0]), 100, 1), most = v.size(32);
                // une même taille pour tout l'anneau. Le texte suit l'arc ou le rayon : le sens où il est le plus grand. Deux lignes si elles restent lisibles, sinon le nom seul. Un texte droit dans un anneau courbe : ses coins ne touchent pas le bord. Les numéros restent droits
                const plan = across => {
                    const other = across ? tall : wide - 6, room = h => (across ? Math.min(wide - (round ? 38 : 22), 2 * Math.sqrt(Math.max(400, (b0.r1 - 7) ** 2 - (rm + h) ** 2))) : tall - 16), sized = (s, h, e) => { while (s > 9 && s * e > room(h * s)) s *= .96; return s; };
                    const two = other > 40 && texts.some(L => L[1]) ? sized(Math.min(most, other * .36), .92, em(0)) : 0, one = sized(Math.min(most, other * .62), .4, em(2)); return two >= 14 && two > one * .8 ? {across, two: true, size: two, k: two + 3 + across} : {across, size: one, k: one + across};
                }, A = plan(true), B = plan(false), flat = s.bare || c.txt === 'numero', {across, two, size} = flat ? {two: true, size: Math.min(v.size(46), tall * .5, wide * (v.sign ? .3 : .6))} : A.k >= B.k ? A : B;
                row.forEach((q, j) => {
                    const b = box(c, ...q), k = kind(q), fill = tint(q, k), M = (b.a + b.b) / 2, ink = k === 'cache' || k === 'date' ? C.grey : D.ink(fill), L = two ? texts[j].slice(0, 2) : texts[j].slice(-1); ring(g, z, b); g.fillStyle = fill === '#080808' ? '#ffffff' : fill; g.fill(); if (fill === '#080808') { ring(g, z, b, 7); g.fillStyle = fill; g.fill(); } if (k === 'vide') { const e = z.R; D.motif(g, () => ring(g, z, b), 'hachures', [z.cx - e, z.cy - e, 2 * e, 2 * e], {color: C.mid, step: 14, lw: 3}); } ring(g, z, b); g.strokeStyle = edge; g.lineWidth = (a > 4 ? 3 : 4) * C.k; g.lineJoin = 'miter'; g.stroke();
                    // le texte suit la case, toujours à l'endroit
                    g.save(); g.translate(z.cx + cos(M) * rm, z.cy + sin(M) * rm); let u = flat ? 0 : across ? M + PI / 2 : M; if (!flat && (across ? sin(M) > .02 : cos(M) < -.001)) u += PI; g.rotate(u); L.forEach((t, e) => D.txt(g, t, 0, L.length > 1 ? (e ? size * .62 : -size * .54) : 1, e ? size * .82 : size, {c: ink, w: e ? 600 : 800, ...(k === 'vide' ? {h: C.paper, hw: 9} : {})})); g.restore();
                });
            }
            // le milieu : toi, ou l'ancêtre choisi
            ring(g, z, {r0: 0}, 0); g.fillStyle = C.blue; g.fill(); g.strokeStyle = C.line; g.lineWidth = 6 * C.k; g.stroke(); const P0 = v.people[s.at[root0(c)]], ink = {c: D.ink(C.blue)}, r = 2 * z.R0 - 24; if (P0) { D.txt(g, P0.first || P0.last, z.cx, z.cy - 14, v.size(26), {...ink, m: r}); D.txt(g, P0.first ? P0.last : '', z.cx, z.cy + 18, v.size(20), {...ink, m: r - 8}); } else D.txt(g, c.data === 'branche' ? v.T('Cette branche') : v.T('Toi'), z.cx, z.cy + 2, 46, {...ink, m: r});
            g.lineWidth = 6 * C.k; g.strokeStyle = C.line; if (round) { g.beginPath(); g.arc(z.cx, z.cy, z.R, 0, 7); g.stroke(); }
            if (legend(c)) { const y0 = z.H + 92, l = [...shown.map((t, j) => [D.PLAYERS[j], v.sign ? `${j + 1}. ${t}` : t]), ...(many ? [[C.mid, v.T('les autres')]] : []), [C.paper, c.paint === 'metiers' ? v.T('métier inconnu') : v.T('lieu inconnu')]], cols = Math.min(5, Math.max(3, Math.ceil(l.length / 2))), dress = c.around && c.around !== 'uni', X = dress ? 42 : 26, w = (dress ? 916 : 946) / cols; if (dress) D.box(g, 26, y0 - 14, 932, Math.ceil(l.length / cols) * 40 + 14, {lw: 3}); l.forEach(([col, t], j) => { const x = X + (j % cols) * w, y = y0 + Math.floor(j / cols) * 40; D.box(g, x, y, 26, 26, {fill: col, lw: 3}); D.txt(g, t, x + 37, y + 14, v.size(20), {a: 'left', m: w - 50}); }); }
        }
        /** ce que vaut chaque anneau : sur le trait qui sépare les deux moitiés, ou au pied de la cible, à gauche ; sur un motif, dans une étiquette */
        function values(g, c, v) { const {D} = v, C = D.C, z = geo(c), r = radii(c); for (let a = 1; a <= gens(c); a++) { const k = (r[a - 1] + r[a]) / 2, n = String(PT[a]); const x = z.cx + cos(z.a0) * k + sin(z.a0) * 26, y = z.cy + sin(z.a0) * k - cos(z.a0) * 26; if (z.a1 >= PI) D.tag(g, n, z.cx - k, z.cy, v.size(18), {fill: C.paper, line: C.line, lw: 2.5}); else if (c.around && c.around !== 'uni') D.tag(g, n, x - 4, y + 3, v.size(18), {fill: C.paper, line: C.line, lw: 2.5}); else D.txt(g, n, x, y, v.size(20), {c: C.grey}); } }
        API.cible.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, z = geo(c), run = v.m && v.t < 1 && v.info?.fly ? v.info : null, st = run ? v.prev : s, hue = i => v.colors[i] || C.blue, on = s.over && !run ? -1 : st.turn;
            v.cache(`cible-${s.at.join()}${s.bare}${v.people.length}${c.data === 'sansdate' ? s.nd.join() : ''}`, h => board(h, s, c, v)); const glow = ([a, i], col, dash) => { g.save(); ring(g, z, box(c, a, i), 7); g.strokeStyle = C.paper; g.lineWidth = 14; g.stroke(); if (dash) g.setLineDash([14, 9]); g.strokeStyle = col; g.lineWidth = 8; g.stroke(); g.restore(); };
            if (run?.q && v.t > run.fly) glow(run.q, C.blue); if (v.hint && !v.print && !run) { const q = find(c, v.hint.x, v.hint.y); if (q) glow(q, C.ok, true); } values(g, c, v);
            // les fléchettes déjà plantées, puis celle qui vole ; sa queue reste dans l'image ; à côté de la cible : une croix
            const side = (x, y) => [x > W - 80 ? -1 : 1, y > z.H - 90 ? -1 : 1], stuck = (x, y, i, hit) => { if (hit) dart(g, D, x, y, hue(i), 1, null, false, ...side(x, y)); else { x = clamp(x, 26, W - 26); y = clamp(y, 26, z.H - 26); D.cross(g, x, y, 18, {color: C.paper, w: 16}); D.cross(g, x, y, 15, {color: C.bad, w: 8}); } };
            for (const l of run ? (st.k ? st.D : []) : s.D) stuck(...l); if (run && v.t >= run.fly) stuck(run.x, run.y, st.turn, run.q);
            const eye = CIB.look(s, c, v, run); if (eye) sight(g, D, ...eye, C.blue); else if (!run && !v.print && !s.over && v.aim && v.aim.f != null && !moving(c)) sight(g, D, ...fromAim(aimOf(c), v.aim), C.blue);
            // dans un coin : l'ancêtre demandé ; en bas : les joueurs, et les fléchettes qui restent
            const q = st.ask; if (q && on >= 0) { const [x, y, w] = z.ask, p = v.people[s.at[q.n]], tall = w < 200, a = p ? (tall ? [p.first, p.last] : [p.name]) : [v.T('case n° {n}', {n: q.n})], l = [...a, v.T('anneau {g}', {g: q.g})], h = 22 + l.length * 30; D.box(g, x, y, w, h, {lw: 5, shadow: 9}); l.forEach((t, i) => D.txt(g, t, x + w / 2, y + 27 + i * 30, v.size(i < a.length ? 25 : 21), {c: i < a.length ? C.ink : C.blue, m: w - 20})); }
            const n = c.players.length, sum = run && v.t < run.fly + .1 ? st : s, left = 3 - st.k - (run ? 1 : 0), Y = z.H + 2; strip(g, v, {x: 26, y: Y, w: n > 1 ? 932 : 460, score: i => sum.sc[i], turn: v.print ? -1 : on, room: n > 3 ? 48 : 88, more: (i, x, y, w, h) => { if (i === on && !v.print) for (let k = 0; k < left; k++) dart(g, D, x + k * w / (n > 3 ? 4.4 : 3.6), y + 3, hue(i), n > 3 ? .34 : .5, null, true); }});
            if (n < 2) { D.box(g, 702, Y, 256, 62, {lw: 3}); D.txt(g, v.T('Tour {r} sur {m}', {r: st.round, m: Number(c.rounds) || 3}), 830, Y + 33, 24, {m: 236}); }
            if (run && v.t < run.fly) { const e = (1 - v.t / run.fly) ** 2, [a, b] = side(run.x, run.y); dart(g, D, run.x + a * e * 380, run.y + b * e * 480, hue(st.turn), 1 + e * 1.2, null, false, a, b); }
            if (run?.q && v.t > run.fly + .06) { const p = run.z && s.at[run.z] >= 0 ? v.people[s.at[run.z]] : null, up = run.y > z.H * .5, name = p ? p.name : run.k === 'toi' ? (c.data === 'branche' ? v.T('Cette branche') : v.T('Toi')) : run.k === 'vide' ? v.T('À chercher') : ''; D.card(g, run.x + 20, clamp(run.y + (up ? -96 : 150), 80, z.H - 80), {title: `+ ${run.n}`, name, sub: p ? life(p) : '', s: 40, m: 400, al: Math.min((v.t - run.fly - .06) * 9, (1 - v.t) * 9)}); }
        };
    }
    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD4 = API;
})(typeof window !== 'undefined' ? window : globalThis);
