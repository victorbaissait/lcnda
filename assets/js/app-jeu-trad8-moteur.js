/* LCNDA — 🎲 Jeux traditionnels, 8e lot : l'adresse vue de haut (les moteurs ; les réglages et les règles sont dans app-jeu-trad8.js).
 * Chargé à la première partie (groupe « jeux-trad8 » de app-a-la-demande.js). Sans écran : essayé dans Node (tests/test-jeux-trad8.js).
 *  - 🟤 boules : les boules, les palets sur planche et les billes au cercle (champ variant) ;
 *  - 🎱 billard : le billard à trois billes, seul, à deux ou contre l'ordinateur.
 * Une seule physique pour les deux (roule) : des disques, un pas fixe, jamais le temps réel. Même visée + même état = même lancer, sur tous les
 * appareils : rien que des additions, des multiplications et des racines. Ce qu'on voit est ce qu'on joue : la trajectoire montrée, le premier choc,
 * le conseil 💡 et les essais de l'ordinateur passent par la même fonction ; seule la main de l'ordinateur tremble (X.rand, selon son niveau).
 * Le film du lancer (60 images par seconde) part de play dans info, jamais dans l'état. Ce qu'il faut dessiner est dit par scene(s, c, v) :
 * les dessins (tout en bas du fichier) ne calculent rien.
 * Ce que chaque moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD8 = {boules, billard, physique}
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, API = {}, DESSIN = {};
    const PI = Math.PI, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, copy = v => JSON.parse(JSON.stringify(v));
    /** sinus et cosinus en additions et multiplications seulement : le même résultat sur tous les appareils (une partie se rejoue à l'identique) */
    const dsin = x => { const k = Math.round(x / PI), y = x - k * PI, z = y * y, v = y * (1 + z * (-1 / 6 + z * (1 / 120 + z * (-1 / 5040 + z * (1 / 362880 - z / 39916800))))); return k % 2 ? -v : v; }, dcos = x => dsin(x + PI / 2), len = (x, y) => Math.sqrt(x * x + y * y);
    /** un nombre autour de zéro (l'erreur d'une main) */
    const around = R => { let u = 0; for (let i = 0; i < 6; i++) u += R(); return (u - 3) / .7071; };
    /** la direction d'un point vu d'un autre, en degrés (0 : à droite, -90 : vers le haut) */
    const toward = (x0, y0, x, y) => r2(Math.atan2(y - y0, x - x0) * 180 / PI);

    /* ═════════ La physique, écrite une seule fois : des disques qui volent, glissent, roulent, se cognent et touchent les bords ═════════ */
    const DT = 1 / 240, PAR = 4;
    /** un disque prêt à rouler : m sa masse, air les pas qu'il lui reste en l'air, sx sy la vitesse que sa rotation donne à sa surface, w son effet de côté, lo à l'étage du dessous (un palet tombé de la planche) */
    const disque = (x, y, r, o) => ({x, y, vx: 0, vy: 0, r, m: 1, on: true, go: false, air: 0, sx: 0, sy: 0, w: 0, mu: 0, lo: 0, ...o});
    /**
     * Fait rouler les disques B (changés sur place) jusqu'à l'arrêt.
     * o : {mu (freinage en roulant, px/s²), gl (freinage tant que la bille glisse ; 0 : elle roule tout de suite), k (rebond entre deux disques), box [x0, y0, x1, y1] et e (les bords et leur rebond),
     *      grip (ce que les bords accrochent), sl (l'effet qui se perd), hill(x, y, h) (écrit dans h la pente du sol), land(b, i), step(b, i, t), hit(i, j, p, t), wall(i, t), done(t) → bool, max (pas), film, par}
     * → {n (pas), F (images : [x0, y0, x1, y1, …])}
     */
    function roule(B, o) {
        const n = B.length, {mu, box, hill, step, hit, wall, land, done} = o, gl = (o.gl || 0) * DT, sl = (o.sl || 0) * DT, J = 1 + (o.k ?? .9), e = o.e ?? .5, grip = o.grip || 0, max = o.max || 2880, par = o.par || PAR, F = o.film ? [] : null, h = [0, 0];
        const keep = () => { const f = new Array(2 * n); for (let i = 0; i < n; i++) { f[2 * i] = r1(B[i].x); f[2 * i + 1] = r1(B[i].y); } F.push(f); };
        /** un bord : (nx, ny) regarde vers le terrain, d dit de combien il est dépassé ; l'effet de côté accroche et change l'angle */
        const bord = (b, i, nx, ny, d, t) => {
            const vn = b.vx * nx + b.vy * ny; if (vn >= 0) { b.x += nx * d; b.y += ny * d; return; }
            let vt = b.vy * nx - b.vx * ny; if (grip) { const lim = -grip * (1 + e) * vn, q = clamp((b.w - vt) * 2 / 7, -lim, lim); vt += q; b.w -= 2.5 * q; }
            const out = -e * vn; b.x += nx * d * (1 + e); b.y += ny * d * (1 + e); b.vx = nx * out - ny * vt; b.vy = ny * out + nx * vt; if (gl) { b.sx = b.vx; b.sy = b.vy; } if (wall) wall(i, t, nx, ny);
        };
        let t = 0, live = true;
        for (; live && t < max; t++) {
            if (F && t % par === 0) keep(); live = false;
            for (let i = 0; i < n; i++) {
                const b = B[i]; if (!b.on) continue;
                if (b.air > 0) { b.x += b.vx * DT; b.y += b.vy * DT; live = b.go = true; if (!--b.air && land) land(b, i); continue; }
                let vx = b.vx, vy = b.vy; if (!vx && !vy && !b.sx && !b.sy) { b.go = false; continue; }
                if (hill) { h[0] = h[1] = 0; hill(b.x, b.y, h); vx += h[0] * DT; vy += h[1] * DT; }
                const ux = vx - b.sx, uy = vy - b.sy, u2 = gl ? ux * ux + uy * uy : 0;
                if (u2 > 4) { const f = Math.min(gl / Math.sqrt(u2), 2 / 7); vx -= ux * f; vy -= uy * f; b.sx += 2.5 * ux * f; b.sy += 2.5 * uy * f; } // elle glisse : la surface se met à tourner
                else { const v = Math.sqrt(vx * vx + vy * vy), m = (b.mu || mu) * DT, q = v > m ? 1 - m / v : 0; vx *= q; vy *= q; if (gl) { b.sx = vx; b.sy = vy; } }
                if (b.w) b.w = b.w > sl ? b.w - sl : b.w < -sl ? b.w + sl : 0;
                b.vx = vx; b.vy = vy; b.x += vx * DT; b.y += vy * DT; if (vx || vy || b.sx || b.sy) live = b.go = true; else b.go = false;
                if (box) { if (b.x < box[0] + b.r) bord(b, i, 1, 0, box[0] + b.r - b.x, t); else if (b.x > box[2] - b.r) bord(b, i, -1, 0, b.x - box[2] + b.r, t); if (b.y < box[1] + b.r) bord(b, i, 0, 1, box[1] + b.r - b.y, t); else if (b.y > box[3] - b.r) bord(b, i, 0, -1, b.y - box[3] + b.r, t); }
                if (step) step(b, i, t);
            }
            for (let i = 0; i < n; i++) {
                const a = B[i]; if (!a.on || a.air) continue;
                for (let j = i + 1; j < n; j++) {
                    const b = B[j]; if (!b.on || b.air || (!a.go && !b.go) || a.lo !== b.lo) continue;
                    let X = b.x - a.x, Y = b.y - a.y; const R = a.r + b.r; if (X >= R || X <= -R || Y >= R || Y <= -R) continue; const D2 = X * X + Y * Y; if (D2 >= R * R) continue;
                    const ux = b.vx - a.vx, uy = b.vy - a.vy, P = X * ux + Y * uy, ia = 1 / a.m, ib = 1 / b.m;
                    if (P < 0) { // ils se rapprochent : on revient à l'instant juste du contact, on se cogne, puis on repart
                        const s = Math.min(DT, (R * R - D2) / (Math.sqrt(P * P + (ux * ux + uy * uy) * (R * R - D2)) - P)); X -= ux * s; Y -= uy * s; const D = Math.sqrt(X * X + Y * Y) || 1, nx = X / D, ny = Y / D, p = -(ux * nx + uy * ny);
                        if (p > 0) { const q = J * p / (ia + ib), ax = a.vx, ay = a.vy, bx = b.vx, by = b.vy; a.vx -= q * ia * nx; a.vy -= q * ia * ny; b.vx += q * ib * nx; b.vy += q * ib * ny; a.x += (a.vx - ax) * s; a.y += (a.vy - ay) * s; b.x += (b.vx - bx) * s; b.y += (b.vy - by) * s; a.go = b.go = live = true; if (hit) hit(i, j, p, t); }
                    }
                    X = b.x - a.x; Y = b.y - a.y; const D = Math.sqrt(X * X + Y * Y) || 1, q = (R - D) / (ia + ib) / D; if (q > 0) { a.x -= X * q * ia; a.y -= Y * q * ia; b.x += X * q * ib; b.y += Y * q * ib; }
                }
            }
            if (done && done(t)) { t++; break; }
        }
        if (F) keep(); return {n: t, F};
    }
    /** le film à sa vraie vitesse, ou au ralenti autour des chocs : [[ms, image], …] ; H : [[image du choc, force du choc], …] */
    function rythme(n, H = [], slow = false) {
        const K = 1000 / 60, out = [[0, 0]]; let ms = 0, at = 0, left = 3;
        if (slow) for (const [i, p] of H) { if (p < 90 || !left) continue; const a = Math.max(at, i - 3), b = Math.min(n, i + 13); if (b <= at) continue; if (a > at) { ms += (a - at) * K; out.push([ms, a]); } ms += (b - a) * K * 4; out.push([ms, b]); at = b; left--; }
        if (n > at) { ms += (n - at) * K; out.push([ms, n]); } return out.map(([x, i]) => [Math.round(x), i]);
    }
    /** l'image à montrer au moment t (0 → 1) du film, et les places des disques à cet instant */
    function image(film, t) {
        const R = film.R, ms = clamp(t, 0, 1) * R[R.length - 1][0]; let k = 1; while (k < R.length - 1 && R[k][0] < ms) k++;
        const [m0, i0] = R[k - 1], [m1, i1] = R[k], u = m1 > m0 ? i0 + (i1 - i0) * (ms - m0) / (m1 - m0) : i1, i = Math.min(film.F.length - 1, Math.floor(u)), a = film.F[i], b = film.F[Math.min(film.F.length - 1, i + 1)], q = u - i;
        return {i: u, P: a.map((v, j) => v + (b[j] - v) * q)};
    }
    API.physique = {roule, disque, rythme, image, DT, PAR};
    const nameOf = (c, i) => c.players?.[i]?.name || '';


    /* ═════════ 🟤 Boules, palets sur planche, billes au cercle : un seul moteur, trois jeux ═════════ */
    {
        /** ce qui change d'un jeu à l'autre : mu (le sol freine), k (rebond entre deux pièces), r (rayon), soft (ce qu'il reste de vitesse quand elle touche terre), slide(D) (la fin du trajet au sol ; le reste se fait en l'air), cm (rayon vrai, en cm) */
        const JEU = {
            boule: {mu: 380, k: .86, r: 30, but: 15, soft: .8, slide: D => .66 * D, cm: 3.75, hand: {facile: [3.1, .085], moyen: [.75, .024], difficile: [1.2, .036]}},
            palet: {mu: 640, k: .5, r: 31, but: 17, soft: .62, slide: D => Math.min(D, 90 + .15 * D), cm: 3, hand: {facile: [2.9, .075], moyen: [.7, .022], difficile: [1.8, .055]}},
            bille: {mu: 300, k: .82, r: 24, but: 0, soft: 1, slide: D => D, cm: .8, hand: {facile: [4.2, .1], moyen: [2, .06], difficile: [.6, .03]}},
        };
        const N = 4, MAX = 30, SEC = 12, SIZE = {petite: .8, normale: 1, grosse: 1.25};
        const kind = c => (JEU[c.variant] ? c.variant : 'boule'), rad = c => Math.round(JEU[kind(c)].r * (SIZE[c.size] || 1)), goalOf = c => (String(c.goal) === '13' ? 13 : 7);
        /** le terrain : home (d'où l'on lance), line (la ligne de lancer), far (le plus long lancer), box (les planches autour), pad (la planche des palets), ring (le rond des billes) */
        const lieu = c => {
            const k = kind(c), long = c.len === 'long', y0 = long ? 1100 : 800, H = y0 + 130, z = {k, W: 1000, H, home: [500, y0], line: y0 - 62, r: rad(c), rb: JEU[k].but, far: k === 'bille' ? y0 - 55 : (y0 - 40) * 1.42};
            if (k === 'boule') z.box = [40, 40, 960, H + 200]; else if (k === 'palet') z.pad = [270, 110, 730, 570]; else z.ring = [500, 335, 265]; return z;
        };
        /** les creux et les bosses : la pente à un endroit (jamais plus forte que le frein : tout finit par s'arrêter) */
        const pente = H => (H && H.length ? (x, y, h) => { for (const [bx, by, r, a] of H) { const dx = x - bx, dy = y - by, q = (dx * dx + dy * dy) / (r * r); if (q < 1) { const f = a * 2.598 * (1 - q) / r; h[0] += dx * f; h[1] += dy * f; } } } : null);
        const relief = (z, R) => { const out = []; for (let i = 0; i < 40 && out.length < 7; i++) { const r = Math.round(120 + R() * 70), x = Math.round(120 + R() * 760), y = Math.round(120 + R() * (z.home[1] - 330)), a = Math.round((130 + R() * 130) * (z.k === 'bille' ? .75 : 1)) * (out.length % 2 ? -1 : 1); if (out.every(b => len(b[0] - x, b[1] - y) > (b[2] + r) * .72)) out.push([x, y, r, a]); } return out; };
        /** la vitesse de départ pour un lancer de longueur D, et les pas passés en l'air */
        const elan = (k, D) => { const q = JEU[k], s = q.slide(D), v = Math.sqrt(2 * q.mu * s) / q.soft; return [v, D - s > 1 ? Math.round((D - s) / v / DT) : 0]; };

        /** un lancer, sans toucher à l'état : {B (les pièces, la dernière est celle qu'on vient de lancer), but (null : il est tombé de la planche ou sorti du jeu), n, F, H (les chocs), first (premier choc de la pièce lancée)} */
        function lance(s, c, m, o = {}) {
            const z = lieu(c), k = z.k, q = JEU[k], D = clamp(Number(m.f) || 0, 0, 100) / 100 * z.far, a = (Number(m.a) || 0) * PI / 180, [v, air] = elan(k, D), H = [], pad = z.pad, B = s.B.map(b => disque(b.x, b.y, z.r, {lo: b.lo || 0, mu: b.lo ? 1500 : 0})), J = s.but ? B.push(disque(s.but.x, s.but.y, z.rb, {m: c.push === false ? 1e12 : .25})) - 1 : -1;
            const me = B.push(disque(z.home[0], z.home[1], k === 'bille' ? z.r + 6 : z.r, {vx: dcos(a) * v, vy: dsin(a) * v, air, m: k === 'bille' ? 1.3 : 1, go: true})) - 1; let first = -1;
            const over = b => b.x >= pad[0] && b.x <= pad[2] && b.y >= pad[1] && b.y <= pad[3], fall = b => { b.lo = 1; b.mu = 1500; b.vx *= .5; b.vy *= .5; };
            const p = roule(B, {
                mu: q.mu, k: q.k, e: .38, box: z.box, hill: k === 'palet' ? null : pente(s.H), film: o.film, max: 1900, done: o.choc ? () => first >= 0 : null,
                land: b => { b.vx *= q.soft; b.vy *= q.soft; if (pad && !over(b)) fall(b); },
                step: pad ? b => { if (!b.lo) { if (!over(b)) fall(b); } else if (b.x > pad[0] - b.r && b.x < pad[2] + b.r && b.y > pad[1] - b.r && b.y < pad[3] + b.r && (b.vx || b.vy)) { b.vx *= .9; b.vy *= .9; } } : k === 'bille' ? b => { if (b.x < -60 || b.x > z.W + 60 || b.y < -60 || b.y > z.H + 60) { b.on = b.go = false; b.vx = b.vy = 0; } } : null,
                hit: (i, j, f, t) => { H.push([t / PAR, Math.round(f)]); if (first < 0 && j === me) first = t; },
            });
            return {z, B, J, me, H, first, n: p.n, F: p.F, air};
        }
        /** un palet tombé de la planche reste sur le terrain dessiné */
        const sol = (z, x, y) => [clamp(x, 50 + z.r, z.W - 50 - z.r), clamp(y, 50 + z.r, z.line - 10 - z.r)];
        /** ce qu'il reste sur le terrain après ce lancer */
        function apres(s, c, L, me) {
            const {z, B, J} = L, z0 = z.ring;
            if (z.k === 'bille') { const out = [], B2 = []; s.B.forEach((b, i) => { const d = B[i]; if (d.on && len(d.x - z0[0], d.y - z0[1]) <= z0[2]) B2.push({x: r1(d.x), y: r1(d.y), k: b.k}); else out.push(b.k); }); return {B: B2, but: null, out, dead: false}; }
            const j = B[J], lost = j.lo || j.y > z.line, list = [...s.B.map((b, i) => ({w: b.w, d: B[i]})), {w: me, d: B[L.me], last: 1}]; let dead = false; const B2 = [];
            for (const {w, d, last} of list) { const gone = z.k === 'boule' ? d.y > z.line : !!d.lo; if (gone && last) dead = true; if (z.k === 'palet' || !gone) { const [x, y] = d.lo ? sol(z, d.x, d.y) : [d.x, d.y]; B2.push({x: r1(x), y: r1(y), w, ...(d.lo ? {lo: 1} : {})}); } }
            return {B: B2, but: lost ? null : {x: r1(j.x), y: r1(j.y)}, dead, out: []};
        }
        /** qui tient le point : {w (-1 : personne, ou à égalité), n (combien de points), d [le plus près de chacun], L (les pièces qui comptent, du plus près au plus loin)} */
        function tient(B, but) {
            const none = {w: -1, n: 0, d: [Infinity, Infinity], L: []}; if (!but) return none;
            const L = B.map((b, i) => ({i, w: b.w, d: len(b.x - but.x, b.y - but.y)})).filter(q => !B[q.i].lo).sort((a, b) => a.d - b.d), d = [0, 1].map(w => L.find(q => q.w === w)?.d ?? Infinity);
            if (!L.length || Math.abs(d[0] - d[1]) < .5) return {...none, d, L}; const w = d[0] < d[1] ? 0 : 1; return {w, n: L.filter(q => q.w === w && q.d < d[1 - w] - .5).length, d, L};
        }
        const gapCm = (z, d) => Math.max(0, Math.round((d - z.r - z.rb) * JEU[z.k].cm / z.r));

        /** une nouvelle mène : le but (ou les billes) à une place tirée au sort */
        function mene(s, c, R) {
            const z = lieu(c); s.ph = 'jeu'; s.gain = null; s.left = [N, N]; s.B = []; s.last = -1;
            if (z.k === 'boule') s.but = {x: Math.round(370 + R() * 260), y: Math.round(195 + R() * 105)}; else s.but = {x: Math.round(440 + R() * 120), y: Math.round(262 + R() * 80)}; s.turn = s.first;
        }
        /** les billes du rond : une au milieu, les autres en croix (13 billes) ou en étoile (25) */
        const rond = (c, R) => { const [cx, cy] = lieu(c).ring, r = rad(c), arms = goalOf(c) > 7 ? 8 : 4, d = 2 * r + 8, p = arms > 4 ? Math.max(d, (2 * r + 4) / .7654) : d, a0 = R() * PI / 2, out = [{x: cx, y: cy, k: 0}]; for (let j = 0; j < 3; j++) for (let i = 0; i < arms; i++) { const a = a0 + i * 2 * PI / arms; out.push({x: r1(cx + dcos(a) * (p + j * d)), y: r1(cy + dsin(a) * (p + j * d)), k: out.length}); } return out; };
        /** l'équipe d'un joueur : le nom écrit dans les réglages, sinon celui de sa branche de la famille */
        const team = (s, c, i) => String(c[`tn${i}`] || '').trim() || s.nm?.[i] || '', camp = (s, c, i) => { const t = team(s, c, i), n = nameOf(c, i); return t && t !== n ? `${n} (${t})` : n; };
        const end = (s, c) => { const g = goalOf(c); return s.sc[0] >= g || s.sc[1] >= g || s.mene >= MAX; };

        /** la main d'un joueur de ce niveau : elle dévie un peu, en direction et en force */
        const main = (z, level, R) => { const [ea, ef] = JEU[z.k].hand[level] || JEU[z.k].hand.moyen; return m => ({a: r2(clamp(m.a + around(R) * ea, -145, -35)), f: r1(clamp(m.f * (1 + around(R) * ef), 8, 100))}); };
        /** viser un point, en s'arrêtant more px plus loin (ou avant) */
        const vers = (z, x, y, more = 0) => ({a: toward(z.home[0], z.home[1], x, y), f: clamp((len(x - z.home[0], y - z.home[1]) + more) / z.far * 100, 8, 100)});
        /** les bons lancers, du meilleur au moins bon : on en simule beaucoup, puis les meilleurs sont refaits avec la main qui tremble (un bon lancer reste bon quand elle dévie un peu) */
        function cherche(s, c, hard, R, hand) {
            const z = lieu(c), me = s.turn, C = [];
            if (z.k === 'bille') { for (let a = -128; a <= -52; a += hard ? 1.5 : 3) for (const f of hard ? [100, 80, 60] : [100, 70]) C.push({a, f}); }
            else {
                const but = s.but, foes = tient(s.B, but).L.filter(b => b.w !== me).slice(0, hard ? 3 : 1).map(b => s.B[b.i]);
                for (const more of hard ? [-150, -110, -80, -62, -50, -40, -28, -14, 0, 20] : [-75, -48, -25]) for (const da of hard ? [-6, -4, -2.5, -1.2, 0, 1.2, 2.5, 4, 6] : [-2.5, 0, 2.5]) { const m = vers(z, but.x, but.y, more); C.push({a: m.a + da, f: m.f}); }
                for (const b of foes) for (const f of hard ? [62, 74, 86, 100] : [85]) for (const da of hard ? [-2, -1, 0, 1, 2] : [0]) C.push({a: vers(z, b.x, b.y).a + da, f}); // tirer : chasser la boule qui gêne
            }
            for (const m of C) m.v = E.vaut(s, c, lance(s, c, m), me) + R() * .05; C.sort((a, b) => b.v - a.v);
            const best = C.slice(0, hard ? 14 : 4), n = hard ? 5 : 2; for (const m of best) { let v = m.v; for (let i = 0; i < n; i++) v += E.vaut(s, c, lance(s, c, hand(m)), me); m.v = v / (n + 1); } return best.sort((a, b) => b.v - a.v);
        }

        const E = API.boules = {
            size: c => { const z = lieu(c); return [z.W, z.H]; }, JEU, cherche, main, lieu, lance, tient, apres, camp, team, rad, goalOf, N, MAX, SEC,
            create(c, X) {
                const R = X.rand, z = lieu(c), P = X.people || [], up = p => String(p?.last || '').toLocaleUpperCase('fr-FR'), nm = c.fam && up(P[0]) && up(P[1]) && up(P[0]) !== up(P[1]) ? [up(P[0]), up(P[1])] : ['', ''];
                const s = {v: z.k, turn: 0, over: false, end: '', ph: 'jeu', sc: [0, 0], mene: 1, first: 0, left: [N, N], but: null, B: [], H: c.bumps && z.k !== 'palet' ? relief(z, R) : [], dry: 0, got: [[], []], gain: null, last: -1, n: 0, nm, br: !!nm[0] && P[0].side === 'pere' && P[1].side === 'mere'};
                if (z.k === 'bille') s.B = rond(c, R); else mene(s, c, R); return s;
            },
            legal: s => { if (s.over) return []; if (s.ph === 'fin') return [{n: 1}]; const out = []; for (const f of s.v === 'bille' ? [45, 70, 100] : [35, 43, 51, 60, 75, 95]) for (let a = -114; a <= -66; a += 4) out.push({a, f}); return out; },
            play(s, m, c, X) {
                if (m.n) { s.mene++; s.first = s.gain && s.gain.w >= 0 ? s.gain.w : s.first; mene(s, c, X.rand); return {say: ['Mène {n} : le but est lancé.', {n: s.mene}], snd: 'pose'}; }
                const me = s.turn, L = lance(s, c, m, {film: true}), A = apres(s, c, L, me), z = L.z, before = z.k === 'bille' ? null : tient(s.B, s.but), who = camp(s, c, me); let say;
                const film = {F: L.F, R: rythme(L.F.length - 1, L.H, !!c.slow), D: [...s.B.map(b => ({q: z.k, r: z.r, w: b.w ?? -1, k: b.k ?? -1, lo: b.lo || 0})), ...(s.but ? [{q: 'but', r: z.rb, w: -1, k: -1, lo: 0}] : []), {q: z.k === 'bille' ? 'calot' : z.k, r: L.B[L.me].r, w: me, k: -1, lo: 0}], air: L.air / PAR, me: L.me};
                s.n++; s.B = A.B; s.but = A.but;
                if (z.k === 'bille') {
                    const n = A.out.length; s.sc[me] += n; s.got[me].push(...A.out); s.dry = n ? 0 : s.dry + 1; say = n > 1 ? ['{n} billes sorties : {name} rejoue.', {n, name: who}] : n ? ['Une bille sortie : {name} rejoue.', {name: who}] : ['Rien n’est sorti du rond.'];
                    if (s.sc[me] >= goalOf(c) || !s.B.length) { s.over = true; s.end = 'but'; } else if (s.dry >= SEC) { s.over = true; s.end = 'sec'; } else if (!n) s.turn = 1 - me;
                } else {
                    s.left[me]--; s.last = s.B.length - (A.dead && z.k === 'boule' ? s.B.length + 1 : 1); const T = tient(s.B, s.but), left = s.left[0] + s.left[1];
                    if (!s.but || !left) { // la mène est finie : on compte
                        const g = {w: T.w, n: T.n, lost: !s.but}; s.gain = g; if (g.w >= 0) s.sc[g.w] += g.n; s.over = end(s, c); if (s.over) s.end = s.sc[0] >= goalOf(c) || s.sc[1] >= goalOf(c) ? 'but' : 'menes'; s.ph = 'fin';
                        s.turn = c.players?.[me]?.ai ? 1 - me : me; if (g.w >= 0 && !c.players?.[g.w]?.ai) s.turn = g.w; // « Nouvelle mène » : toujours une personne, pour avoir le temps de regarder
                        say = g.lost ? (z.k === 'palet' ? ['Le petit palet est tombé de la planche : personne ne marque.'] : ['Le but est revenu derrière la ligne : personne ne marque.']) : g.w < 0 ? ['Personne ne marque dans cette mène.'] : g.n > 1 ? ['{n} points pour {name}.', {n: g.n, name: camp(s, c, g.w)}] : ['Un point pour {name}.', {name: camp(s, c, g.w)}];
                    } else {
                        s.turn = T.w < 0 ? (s.left[1 - me] ? 1 - me : me) : s.left[1 - T.w] ? 1 - T.w : T.w; const now = T.w < 0 ? '' : camp(s, c, T.w);
                        say = A.dead ? (z.k === 'palet' ? ['Hors de la planche : ce palet ne compte pas.'] : ['Derrière la ligne de lancer : cette boule est enlevée.']) : T.w < 0 ? ['Personne ne tient encore le point.'] : T.w === before.w ? ['Le point reste à {name}.', {name: now}] : T.w === me ? ['{name} prend le point.', {name: now}] : ['Le point passe à {name}.', {name: now}];
                    }
                }
                return {say, snd: L.H.some(h => h[1] > 40) ? 'choc' : 'roule', film, dead: A.dead, out: A.out, anim: {ms: Math.max(300, film.R[film.R.length - 1][0])}};
            },
            /** « Tire en arrière » : le doigt peut se poser où il veut (E.from, noté par la fiche), la boule part à l'opposé ; trop court ou du mauvais côté (faux) : rien ne part */
            aim: (s, c) => (s.over || s.ph !== 'jeu' ? null : {from: E.from || lieu(c).home, reach: 300, back: true, a: [-150, -30, .5], f: [0, 100, 1], a0: -90, f0: 50, al: 'Direction', fl: 'Force', go: 'Lancer', help: 'Pose le doigt n’importe où, tire en arrière et lâche. Ou touche l’endroit visé, règle ici, puis « Lancer ».'}),
            faux: (a, f) => (a <= -149.5 || a >= -30.5 ? 'sens' : f < 5 ? 'court' : ''),
            aimMove: (s, c, {a, f}) => (E.faux(Number(a), Number(f)) ? null : {a: r2(Number(a)), f: r1(Number(f))}),
            /** ce que vaut le terrain pour ce joueur après son lancer */
            vaut(s, c, L, me) {
                const A = apres(s, c, L, me), z = L.z; if (z.k === 'bille') return A.out.length * 10 + (s.sc[me] + A.out.length >= goalOf(c) ? 50 : 0) + s.B.reduce((t, b, i) => t + len(L.B[i].x - z.ring[0], L.B[i].y - z.ring[1]), 0) / s.B.length / 400;
                if (!A.but) return -2 - .5 * (s.left[me] - 1 - s.left[1 - me]); const T = tient(A.B, A.but), mine = s.left[me] - 1, his = s.left[1 - me], gain = w => (s.sc[w] + T.n >= goalOf(c) && T.w === w ? 40 : 0);
                if (!mine && !his) return T.w < 0 ? 0 : (T.w === me ? 1 : -1) * (12 * T.n + gain(T.w)); const near = Math.min(T.d[me], 400) / 40;
                return T.w === me ? 14 + 7 * (T.n - 1) - near * (his ? 1.4 : .4) - his * 1.1 + (his ? 0 : gain(me)) : T.w < 0 ? -1 - near * .3 : -14 - 7 * (T.n - 1) + mine * 3.2 - near * .5 - (mine ? 0 : gain(1 - me));
            },
            ai(s, c, level, X) {
                if (s.ph === 'fin') return {n: 1}; const R = X.rand, z = lieu(c), hand = main(z, level, R);
                if (level === 'facile') { if (z.k === 'bille') { const b = s.B[Math.floor(R() * s.B.length)]; return hand({...vers(z, b.x, b.y), f: 70 + R() * 30}); } return hand(vers(z, s.but.x, s.but.y, -z.r - z.rb)); } // il vise le but, sans regarder ce qui gêne
                return hand(cherche(s, c, level === 'difficile', R, hand)[0]);
            },
            /** le conseil : le meilleur lancer trouvé, sans main qui tremble */
            hint: (s, c, X) => (s.ph === 'fin' ? {n: 1} : (({a, f}) => ({a: r2(a), f: r1(f)}))(cherche(s, c, true, X.rand, main(lieu(c), 'difficile', X.rand))[0])),
            score: (s, c, i) => s.sc[i],
            result(s, c) {
                const [a, b] = s.sc, w = a === b ? -1 : a > b ? 0 : 1, o = {name: w < 0 ? '' : camp(s, c, w), a: Math.max(a, b), b: Math.min(a, b), n: a}, pts = s.sc.slice();
                if (w < 0) return {win: [], draw: true, pts, text: s.end === 'sec' ? ['Douze tirs de suite sans rien sortir : égalité, {n} partout.', o] : ['Égalité, {n} partout.', o]};
                return {win: [w], draw: false, pts, text: s.end === 'sec' ? ['Douze tirs de suite sans rien sortir : {name} gagne, {a} à {b}.', o] : s.end === 'menes' ? ['Trente mènes jouées : {name} gagne, {a} à {b}.', o] : ['{name} gagne, {a} à {b}.', o]};
            },
            status(s, c) {
                const name = camp(s, c, s.turn), n = s.left[s.turn], o = {name, n, a: s.sc[0], b: s.sc[1], m: s.mene};
                if (s.v === 'bille') return s.B.length > 1 ? ['Au tour de {name}. Il reste {n} billes dans le rond.', {name, n: s.B.length}] : ['Au tour de {name}. Il reste une bille dans le rond.', {name}];
                if (s.ph === 'fin') return ['Fin de la mène {m} : {a} à {b}.', o];
                if (s.v === 'palet') return n > 1 ? ['Au tour de {name}. Il lui reste {n} palets.', o] : ['Au tour de {name}. C’est son dernier palet.', o]; return n > 1 ? ['Au tour de {name}. Il lui reste {n} boules.', o] : ['Au tour de {name}. C’est sa dernière boule.', o];
            },
            tell(s, m, c) {
                if (m.n) return ['nouvelle mène']; const L = lance(s, c, m), z = L.z, me = s.turn, A = apres(s, c, L, me), f = Math.round(m.f), b = L.B[L.me];
                if (z.k === 'bille') { const n = A.out.length; return n > 1 ? ['force {f} : {n} billes sortent du rond', {f, n}] : n ? ['force {f} : une bille sort du rond', {f}] : ['force {f} : rien ne sort du rond', {f}]; }
                if (A.dead) return z.k === 'palet' ? ['force {f} : à côté de la planche', {f}] : ['force {f} : trop court', {f}]; if (!A.but) return ['force {f} : le but est perdu', {f}];
                const n = gapCm(z, len(b.x - A.but.x, b.y - A.but.y)); return n > 1 ? ['force {f} : à {n} cm du but', {f, n}] : n ? ['force {f} : à un centimètre du but', {f}] : ['force {f} : tout contre le but', {f}];
            },
            points(s, c) {
                if (s.over) return []; if (s.ph === 'fin') return [{id: 'mene', k: 'btn', main: true, label: ['↻ Nouvelle mène']}]; const z = lieu(c), out = [], P = (id, x, y, r, label) => out.push({id, x, y, r: Math.max(22, r), k: 'pick', label});
                if (s.but) P('but', s.but.x, s.but.y, z.rb + 6, z.k === 'palet' ? ['Viser le petit palet'] : ['Viser le but']); const num = [0, 0];
                s.B.forEach((b, i) => { if (b.lo) return; if (z.k === 'bille') P(`b${i}`, b.x, b.y, z.r, ['Viser la bille {n}', {n: i + 1}]); else P(`b${i}`, b.x, b.y, z.r, z.k === 'palet' ? ['Viser le palet {n} de {name}', {n: ++num[b.w], name: nameOf(c, b.w)}] : ['Viser la boule {n} de {name}', {n: ++num[b.w], name: nameOf(c, b.w)}]); }); return out;
            },
            tap(s, c, id) { if (id === 'mene') return s.ph === 'fin' ? {move: {n: 1}} : {sel: null}; const z = lieu(c), p = id === 'but' ? s.but : s.B[Number(String(id).slice(1))]; if (!p || s.ph !== 'jeu') return {sel: null}; E.to = E.la(s, c, p.x, p.y); return {sel: null, say: ['La direction et la force sont réglées pour cet endroit. Ajuste-les, puis « Lancer ».']}; },
            /** viser un endroit touché : la direction et la force pour s'y arrêter si rien ne gêne (aux billes : toute la force) ; la fiche le donne aux curseurs */
            la(s, c, x, y) { const z = lieu(c), m = vers(z, x, y); return {n: s.n, a: clamp(m.a, -149, -31), f: z.k === 'bille' ? 100 : Math.round(m.f)}; },
            /**
             * Ce qu'il faut dessiner, sans dire comment : {z (le terrain), hills, P (les pièces : q 'boule' | 'palet' | 'bille' | 'calot' | 'but', x, y, r, w (le camp), k (n° de la bille), lo (tombé de la planche), up (0 → 1 : en l'air), rank (1, 2… : compte pour le point), last (la dernière lancée), me (celle qu'on lance), home (encore dans la main)}),
             *  aim et hint ({P (le trajet), hit, up, r, a, f, faux}), camps [{name, team, score, left, got (n° des billes gagnées), on, gain}], but, near ({x, y, cm} : la pièce qui tient le point, et sa distance au but), film (le lancer se joue), fin (la mène est comptée)}
             */
            scene(s, c, v) {
                const z = lieu(c), film = v.t < 1 && v.info?.film ? v.info.film : null, sh = film && v.prev ? v.prev : s, P = [], T = film || z.k === 'bille' ? null : tient(s.B, s.but), rank = {}; if (T && T.w >= 0) T.L.filter(b => b.w === T.w).slice(0, T.n).forEach((b, i) => { rank[b.i] = i + 1; });
                if (film) { const im = image(film, v.t); film.D.forEach((d, i) => { const u = i === film.me && film.air > 0 && im.i < film.air ? im.i / film.air : 0; let x = im.P[2 * i], y = im.P[2 * i + 1], lo = d.lo; const up = 4 * u * (1 - u); if (z.pad && !up && (lo || x < z.pad[0] || x > z.pad[2] || y < z.pad[1] || y > z.pad[3])) { lo = 1; [x, y] = sol(z, x, y); } P.push({...d, x, y, lo, up, me: i === film.me}); }); }
                else { if (s.but) P.push({q: 'but', x: s.but.x, y: s.but.y, r: z.rb, w: -1}); s.B.forEach((b, i) => P.push({q: z.k, x: b.x, y: b.y, r: z.r, w: b.w ?? -1, k: b.k ?? -1, lo: b.lo || 0, rank: rank[i] || 0, last: i === s.last && s.ph === 'jeu' && !s.over})); }
                const jeu = !film && !s.over && s.ph === 'jeu', way = m => ({...E.trajet(s, c, m), a: m.a, f: m.f, faux: ''}); if (jeu && !v.print) P.push({q: z.k === 'bille' ? 'calot' : z.k, x: z.home[0], y: z.home[1], r: z.k === 'bille' ? z.r + 6 : z.r, w: s.turn, k: -1, home: 1});
                const aim = jeu && v.aim ? (q => (q ? {P: [], a: v.aim.a, f: v.aim.f, faux: q, r: z.r} : way(v.aim)))(E.faux(v.aim.a, v.aim.f)) : null, near = T && T.w >= 0 ? T.L[0] : null;
                return {z, hills: s.H, P, aim, hint: jeu && v.hint && !v.hint.n ? way(v.hint) : null, film: !!film, fin: !film && (s.ph === 'fin' || s.over), near: near ? {x: s.B[near.i].x, y: s.B[near.i].y, cm: gapCm(z, near.d)} : null, but: film ? null : s.but,
                    camps: [0, 1].map(w => ({name: v.names[w] || nameOf(c, w), team: team(s, c, w), who: s.nm?.[w] ? v.people?.[w] || null : null, color: v.colors[w], score: sh.sc[w], left: z.k === 'bille' ? 0 : sh.left[w] - ((jeu || film) && sh.turn === w ? 1 : 0), got: sh.got[w], on: !s.over && sh.turn === w, gain: !film && s.ph === 'fin' && s.gain?.w === w ? s.gain.n : 0}))};
            },
            draw: (g, s, c, v) => DESSIN.boules(g, E.scene(s, c, v), c, v),
            /** le trajet de la pièce lancée jusqu'à son premier choc, ou son arrêt : {P (points), hit (un choc l'arrête là), r, up (la part du trajet faite en l'air)} */
            trajet(s, c, m) { const L = lance(s, c, m, {film: true, choc: true}), P = L.F.map(f => [f[2 * L.me], f[2 * L.me + 1]]); return {P, hit: L.first >= 0, r: L.B[L.me].r, up: Math.min(1, L.air / PAR / Math.max(1, P.length - 1))}; },
        };
        E.to = null; E.from = null;
    }


    /* ═════════ 🎱 Le billard à trois billes ═════════ */
    {
        const RAY = 19, VMAX = 1250, MU = {lent: 215, normal: 145, rapide: 100}, BANDES = {libre: 0, bande: 1, trois: 3}, REP = {10: 25, 20: 40, 50: 80};
        const needOf = c => BANDES[c.rule] || 0, goalOf = c => (REP[c.goal] ? Number(c.goal) : 10), repOf = c => REP[goalOf(c)];
        /** la table : box = les bords du tapis ; la petite garde les mêmes billes, elles y sont donc plus grosses */
        const table = c => { const small = c.table === 'petite', w = small ? 640 : 860, h = w / 2, y = 114, ph = small ? 90 : 110; return {W: w + 140, H: y + h + 96 + ph, ph, r: RAY, box: [70, y, 70 + w, y + h], w, h, cy: y + h / 2, top: 94}; };
        /** la place de départ : la bille de celui qui commence à côté de l'autre, la rouge à l'autre bout */
        const depart = (c, me) => { const z = table(c), x = 70 + z.w / 4, P = [null, null, [70 + z.w * .75, z.cy]]; P[me] = [x, z.cy + 58]; P[1 - me] = [x, z.cy]; return P; };
        /** l'effet choisi sous le plateau (e : à gauche ou à droite, h : en bas ou en haut, de -100 à 100) ; il revient au milieu après chaque coup */
        const fx = (s, c) => (c.fx !== false && E.fx && E.fx.n === s.n ? E.fx : {e: 0, h: 0});

        /** un coup, sans toucher à l'état : {B (les trois billes), ok (le point est fait), seen (les billes touchées, dans l'ordre), cu (les bords touchés avant la deuxième), first (l'instant du premier choc), n, F, H} */
        function tir(s, c, m, o = {}) {
            const z = table(c), me = s.turn, need = needOf(c), v = clamp(Number(m.f) || 0, 0, 100) / 100 * VMAX, a = (Number(m.a) || 0) * PI / 180, ux = dcos(a), uy = dsin(a), h = clamp(Number(m.h) || 0, -100, 100) / 80, B = s.P.map(p => disque(p[0], p[1], z.r)), b = B[me], seen = [], H = [], W = []; let cu = 0, first = -1, two = -1, ok = false;
            b.vx = ux * v; b.vy = uy * v; b.sx = b.vx * h; b.sy = b.vy * h; b.w = -clamp(Number(m.e) || 0, -100, 100) / 100 * v; // frappée à droite, elle repart vers la droite après un bord
            const p = roule(B, {
                mu: MU[c.vit] || MU.normal, gl: 620, sl: 70, k: .95, e: .84, grip: .19, box: z.box, film: o.film, max: 2640, done: o.stop ? () => seen.length > 1 : null,
                hit: (i, j, f, t) => { H.push([t / PAR, Math.round(f)]); if (i !== me && j !== me) return; const q = i === me ? j : i; if (first < 0) first = t; if (seen.includes(q)) return; seen.push(q); if (seen.length === 2) { ok = cu >= need; two = t / PAR; } },
                wall: (i, t, nx, ny) => { if (i !== me || seen.length > 1) return; cu++; const [x0, y0, x1, y1] = z.box; W.push([r1(t / PAR), nx ? (nx > 0 ? x0 - 23 : x1 + 23) : r1(clamp(b.x, x0 + 16, x1 - 16)), ny ? (ny > 0 ? y0 - 23 : y1 + 23) : r1(clamp(b.y, y0 + 16, y1 - 16))]); },
            });
            return {z, B, me, ok, seen, cu, first, two, n: p.n, F: p.F, H, W};
        }
        /** deux billes collées (ou presque) sont un peu écartées : on peut toujours jouer entre elles */
        function ecarte(P, z) {
            const d0 = 2 * z.r + 3, [x0, y0, x1, y1] = z.box; for (let k = 0; k < 12; k++) { let moved = false; for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { let X = P[j][0] - P[i][0], Y = P[j][1] - P[i][1]; const d = len(X, Y); if (d >= d0 - .05) continue; if (d < .01) { X = 1; Y = 0; } const q = (d0 - d) / 2 / (d < .01 ? 1 : d); P[i][0] -= X * q; P[i][1] -= Y * q; P[j][0] += X * q; P[j][1] += Y * q; moved = true; } for (const p of P) { p[0] = clamp(p[0], x0 + z.r, x1 - z.r); p[1] = clamp(p[1], y0 + z.r, y1 - z.r); } if (!moved) break; }
            return P.map(p => [r1(p[0]), r1(p[1])]);
        }

        /** la main de chaque niveau (degrés, part de la force) ; elle tremble plus sur la petite table et avec les bandes : les niveaux gardent à peu près la même réussite partout */
        const MAIN = {facile: [1.9, .08], moyen: [1.05, .05], difficile: [.5, .03]}, DUR = {libre: {}, bande: {facile: 1.4, moyen: 1.4, difficile: 1.7}, trois: {moyen: 1.4, difficile: 1.6}};
        const tour = a => (a > 180 ? a - 360 : a <= -180 ? a + 360 : a), main = (level, c, R) => { const [ea, ef] = MAIN[level] || MAIN.moyen, k = (DUR[c.rule]?.[level] || 1) * (c.table !== 'petite' ? 1 : level === 'difficile' ? 2.8 : 1.8) * (c.vit === 'rapide' ? 1.3 : 1); return m => ({...m, a: r2(tour(m.a + around(R) * ea * k)), f: r1(clamp(m.f * (1 + around(R) * ef * k), 6, 100))}); };
        /** les bons coups, du plus sûr au moins sûr : d'abord une grande grille de coups simulés, puis les coups réussis sont refaits avec la main qui tremble */
        function cherche(s, c, level, R) {
            const z = table(c), me = s.turn, need = needOf(c), hard = level === 'difficile', easy = level === 'facile', [x, y] = s.P[me], C = [], T = [], go = m => { const L = tir(s, c, m, {stop: true}); T.push(m); m.v = L.ok ? 1 : L.seen.length ? .1 : 0; if (L.ok) C.push(m); };
            const F = (need > 1 ? [58, 76, 96] : need ? [40, 58, 78] : hard ? [24, 36, 50, 68] : [28, 44, 64]).map(f => Math.min(100, Math.round(f * Math.sqrt((MU[c.vit] || MU.normal) / MU.normal)))), q = easy ? 7 : hard ? 18 : 10;
            for (const o of [0, 1, 2]) if (o !== me) { const [X, Y] = s.P[o], d = len(X - x, Y - y), a0 = toward(x, y, X, Y); for (let i = -q; i <= q; i++) { const a = tour(a0 + Math.atan2(i / q * .97 * 2 * z.r, d) * 180 / PI); for (const f of F) { go({a, f, e: 0, h: 0}); if (hard && c.fx !== false && i % 3 === 0) for (const [e, h] of need ? [[70, 0], [-70, 0]] : [[0, 80], [0, -80]]) go({a, f, e, h}); } } }
            if (!easy || need) { const da = need > 1 ? 2.4 : hard ? 2.5 : 4; for (let a = -180 + R() * da; a < 180; a += da) for (const f of F.slice(need > 1 ? 0 : 1)) go({a, f, e: 0, h: 0}); } // un bord d'abord
            if (!C.length && hard) for (let a = -179.5; a <= 180 && C.length < 24; a++) for (const f of [60, 90, 100, 38]) go({a, f, e: 0, h: 0}); // une position difficile : on cherche plus fin, et plus fort
            if (!C.length) return T.sort((a, b) => b.v - a.v).slice(0, 1); if (easy) return [C[Math.floor(R() * C.length)]];
            const hand = main(level, c, R), n = hard ? 9 : 5, keep = hard ? 34 : 16; for (let i = C.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [C[i], C[j]] = [C[j], C[i]]; }
            const near = m => { let k = 0; for (const [da, df] of [[-.9, 1], [.9, 1], [0, .93], [0, 1.07]]) if (tir(s, c, {...m, a: m.a + da, f: m.f * df}, {stop: true}).ok) k++; return k; }; for (const m of C.slice(0, hard ? 110 : 40)) m.v = 1 + near(m); C.sort((a, b) => b.v - a.v);
            const best = C.slice(0, keep); for (const m of best) { let k = 0; for (let i = 0; i < n; i++) if (tir(s, c, hand(m), {stop: true}).ok) k++; m.v = (m.v - 1) / 40 + k / n; }
            best.sort((a, b) => b.v - a.v); if (hard && !need && c.table !== 'petite') for (const m of best.slice(0, 6)) { const L = tir(s, c, m), g = len(L.B[0].x - L.B[1].x, L.B[0].y - L.B[1].y) + len(L.B[2].x - L.B[1].x, L.B[2].y - L.B[1].y) + len(L.B[0].x - L.B[2].x, L.B[0].y - L.B[2].y); m.v += .12 * (1 - Math.min(1, g / (2.2 * z.w))); } // et des billes restées proches : le coup d'après sera plus facile
            return best.sort((a, b) => b.v - a.v);
        }

        const E = API.billard = {
            size: c => { const z = table(c); return [z.W, z.H]; }, table, tir, ecarte, depart, cherche, MAIN, needOf, goalOf, repOf, effet: fx, VMAX,
            create(c, X) { const n = c.players?.length > 1 ? 2 : 1, a = X.people?.[0], town = String(c.town || '').trim(); return {turn: 0, over: false, end: '', nb: n, sc: Array(n).fill(0), best: Array(n).fill(0), rep: Array(n).fill(0), run: 0, P: depart(c, 0), n: 0, town: town || String(a?.btown || '').trim(), who: town ? '' : a?.btown ? a.name || `${a.first || ''} ${String(a.last || '').toLocaleUpperCase('fr-FR')}`.trim() : ''}; },
            legal: s => { if (s.over) return []; const out = []; for (let a = -168; a <= 180; a += 12) for (const f of [30, 55, 85]) out.push({a, f}); out.push({re: 1}); return out; },
            play(s, m, c) {
                const me = s.turn, name = nameOf(c, me), solo = s.nb < 2, next = () => { s.rep[me]++; s.run = 0; if (!solo) s.turn = 1 - me; if (s.rep.every(k => k >= repOf(c))) { s.over = true; s.end = 'rep'; } };
                s.n++; if (m.re) { s.P = depart(c, solo ? 0 : 1 - me); next(); return {say: solo ? ['Les billes sont à leur place de départ.'] : ['Les billes sont à leur place de départ. À l’autre de jouer.'], snd: 'pose'}; }
                const L = tir(s, c, m, {film: true}), film = {F: L.F, R: rythme(L.F.length - 1), W: L.W, me, a: Number(m.a) || 0, two: L.ok ? L.two : -1}; s.P = ecarte(L.B.map(b => [b.x, b.y]), L.z); let say;
                if (L.ok) { s.sc[me]++; s.run++; s.best[me] = Math.max(s.best[me], s.run); if (s.sc[me] >= goalOf(c)) { s.over = true; s.end = 'but'; } say = s.run > 1 ? ['Un point pour {name} : {n} d’affilée.', {name, n: s.run}] : ['Un point pour {name}, qui rejoue.', {name}]; }
                else { say = L.seen.length > 1 ? (needOf(c) > 1 ? ['Les deux billes sont touchées, mais pas trois bords avant la deuxième.'] : ['Les deux billes sont touchées, mais pas de bord avant la deuxième.']) : L.seen.length ? ['Une seule bille touchée.'] : ['Aucune bille touchée.']; next(); }
                return {say, snd: L.H.length ? 'choc' : 'roule', film, ok: L.ok, seen: L.seen, cu: L.cu, anim: {ms: Math.max(300, film.R[film.R.length - 1][0])}};
            },
            aim: (s, c) => { if (s.over) return null; const p = s.P[s.turn]; return {from: E.from || p, reach: 480, back: true, a: [-180, 180, .5], f: [0, 100, 1], a0: toward(p[0], p[1], s.P[2][0], s.P[2][1]), f0: 45, al: 'Direction', fl: 'Force', go: 'Jouer', help: 'Pose le doigt n’importe où, tire en arrière et lâche. Ou touche l’endroit visé, règle ici, puis « Jouer ».'}; },
            faux: (a, f) => (f < 4 ? 'court' : ''),
            aimMove: (s, c, {a, f}) => { if (E.faux(Number(a), Number(f))) return null; const {e, h} = fx(s, c); return {a: r2(Number(a)), f: r1(Number(f)), ...(e ? {e: Math.round(e)} : {}), ...(h ? {h: Math.round(h)} : {})}; },
            ai: (s, c, level, X) => clean(main(level, c, X.rand)(cherche(s, c, level, X.rand)[0])),
            /** le conseil : le meilleur coup trouvé, qui marque vraiment si on le joue tel quel */
            hint: (s, c, X) => { const L = cherche(s, c, 'difficile', X.rand).map(clean); return L.find(m => tir(s, c, m).ok) || L[0]; },
            score: (s, c, i) => s.sc[i],
            /** le record : la plus longue série de la personne qui joue */
            best: (s, c) => { const n = s.best[Math.max(0, (c.players || []).findIndex(p => !p.ai))] || 0; return n > 1 ? {v: n, label: ['{n} points d’affilée', {n}]} : null; },
            result(s, c) {
                const k = Math.max(...s.best), o = {n: s.sc[0], k, m: Math.min(repOf(c), s.rep[0] + 1), r: repOf(c)};
                if (s.nb < 2) return {win: s.end === 'but' ? [0] : [], draw: false, pts: s.sc.slice(), text: !o.n ? ['Aucun point en {r} reprises.', o] : o.n < 2 ? ['Un seul point en {r} reprises.', o] : o.m < 2 ? ['{n} points d’affilée, dès la première reprise.', o] : k > 1 ? ['{n} points en {m} reprises. Plus longue série : {k} points d’affilée.', o] : ['{n} points en {m} reprises, jamais deux d’affilée.', o]};
                const [a, b] = s.sc, w = a === b ? -1 : a > b ? 0 : 1, q = {name: w < 0 ? '' : nameOf(c, w), a: Math.max(a, b), b: Math.min(a, b), n: a, r: repOf(c)}; if (w < 0) return {win: [], draw: true, pts: s.sc.slice(), text: ['{r} reprises chacun : égalité, {n} partout.', q]};
                return {win: [w], draw: false, pts: s.sc.slice(), text: s.end === 'rep' ? ['{r} reprises chacun : {name} gagne, {a} à {b}.', q] : ['{name} gagne, {a} à {b}.', q]};
            },
            status(s, c) {
                const o = {name: nameOf(c, s.turn), n: s.run, m: s.rep[s.turn] + 1, g: goalOf(c), r: repOf(c)}; if (s.nb < 2) return s.run > 1 ? ['Reprise {m} sur {r}. Série en cours : {n} points.', o] : s.run ? ['Reprise {m} sur {r}. Série en cours : un point.', o] : ['Reprise {m} sur {r}. Touche les deux autres billes.', o];
                return s.run > 1 ? ['Au tour de {name}. Série en cours : {n} points.', o] : s.run ? ['Au tour de {name}. Série en cours : un point.', o] : ['Au tour de {name}, reprise {m} sur {r}.', o];
            },
            tell(s, m, c) {
                if (m.re) return ['billes replacées']; const L = tir(s, c, m), f = Math.round(m.f), o = {f}; if (!L.seen.length) return ['force {f} : aucune bille touchée', o]; if (L.seen.length < 2) return ['force {f} : une seule bille touchée', o];
                if (L.ok) return L.seen[0] === 2 ? ['force {f}, la troisième bille d’abord : un point', o] : ['force {f}, la troisième bille ensuite : un point', o]; return needOf(c) > 1 ? ['force {f} : pas trois bords avant la deuxième bille', o] : ['force {f} : pas de bord avant la deuxième bille', o];
            },
            points(s, c) { if (s.over) return []; const z = table(c), out = [], own = s.turn; s.P.forEach((p, i) => { if (i !== own) out.push({id: `b${i}`, x: p[0], y: p[1], r: Math.max(26, z.r), k: 'pick', label: i === 2 ? ['Viser la troisième bille'] : s.nb > 1 ? ['Viser la bille de {name}', {name: nameOf(c, i)}] : ['Viser la deuxième bille']}); }); out.push({id: 're', k: 'btn', label: ['↻ Replacer les billes']}); return out; },
            tap(s, c, id) { if (id === 're') return {move: {re: 1}}; const p = s.P[Number(String(id).slice(1))]; if (!p) return {sel: null}; E.to = E.la(s, c, p[0], p[1]); return {sel: null, say: ['La direction est réglée. Choisis la force, puis « Jouer ».']}; },
            la: (s, c, x, y) => ({n: s.n, a: toward(s.P[s.turn][0], s.P[s.turn][1], x, y)}),
            /**
             * Ce qu'il faut dessiner, sans dire comment : {z (la table : box = le tapis), B (les billes : i 0 et 1 celles des joueurs, 2 la troisième ; x, y, r, on (à qui c'est)), aim ({P, hit, mine, his (le début des deux routes après le choc), W, a, f, faux, e, h}),
             *  hint ({P (la route entière), k (le premier choc), a, f}), camps [{name, color, score, run (série), best, rep, of, on}], goal, need, town, film, over, W (les bords touchés avant la deuxième bille, pendant le coup : [x, y] sur le cadre), tir (la queue, au début du coup)}
             */
            scene(s, c, v) {
                const z = table(c), film = v.t < 1 && v.info?.film ? v.info.film : null, sh = film && v.prev ? v.prev : s, im = film ? image(film, v.t) : null, need = needOf(c), jeu = !film && !s.over, m = jeu && v.aim ? E.aimMove(s, c, v.aim) : null, w = m ? E.trajet(s, c, m) : null, h = jeu && v.hint && !v.hint.re ? E.trajet(s, c, v.hint, true) : null;
                const bords = (L, k) => (need ? L.filter(q => q[0] <= k).map(q => [q[1], q[2]]) : []);
                return {z, film: !!film, over: !film && s.over, need, goal: goalOf(c), town: s.town, W: film ? bords(film.W, im.i) : [], tir: film && im.i < 14 ? {x: film.F[0][2 * film.me], y: film.F[0][2 * film.me + 1], a: film.a * PI / 180} : null,
                    B: s.P.map((p, i) => ({x: film ? im.P[2 * i] : p[0], y: film ? im.P[2 * i + 1] : p[1], i, r: z.r, on: !s.over && sh.turn === i})),
                    aim: jeu && v.aim ? {...(w || {P: []}), L: null, W: w ? bords(w.L.W, w.k) : [], a: v.aim.a, f: v.aim.f, faux: m ? '' : 'court', ...fx(s, c)} : null, hint: h ? {P: h.P, k: h.k, hit: true, all: true, a: v.hint.a, f: v.hint.f} : null,
                    camps: s.sc.map((n, i) => ({name: v.names[i] || nameOf(c, i), color: v.colors[i], score: sh.sc[i] + (film && film.two >= 0 && im.i >= film.two && sh.turn === i ? 1 : 0), run: sh.turn === i ? sh.run : 0, best: sh.best[i], rep: Math.min(repOf(c), Math.max(1, sh.rep[i] + (s.over || sh.turn !== i ? 0 : 1))), of: repOf(c), on: !s.over && sh.turn === i}))};
            },
            draw: (g, s, c, v) => DESSIN.billard(g, E.scene(s, c, v), c, v),
            /** ce que montrent les aides : la ligne de ma bille jusqu'au premier choc, puis le début de la route des deux billes ; all : la route entière */
            trajet(s, c, m, all) {
                const L = tir(s, c, m, {film: true}), way = (i, a, b) => { const P = []; for (let k = a; k <= b && k < L.F.length; k++) P.push([L.F[k][2 * i], L.F[k][2 * i + 1]]); return P; }, end = L.F.length - 1, k = L.first < 0 ? end : Math.min(end, Math.ceil(L.first / PAR)); if (all) return {P: way(L.me, 0, end), L, r: L.z.r, k};
                return {P: way(L.me, 0, k), hit: L.first >= 0, r: L.z.r, k, L, mine: L.first < 0 ? [] : way(L.me, k, Math.min(end, k + 22)), his: L.first < 0 ? [] : way(L.seen[0], k, Math.min(end, k + 22))};
            },
        };
        const clean = ({a, f, e, h}) => ({a: r2(a), f: r1(f), ...(e ? {e} : {}), ...(h ? {h} : {})});
        E.to = null; E.from = null; E.fx = null;
    }


    /* ═════════ Les dessins : à plat, avec la feuille de style des plateaux (app-jeu-trad-dessin.js) ; ils montrent une scène et ne calculent rien ═════════ */
    {
        const disc = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 2 * PI); };
        /** la couleur du plateau (board : la page, bleu pâle, noir, la mienne) et ce qui se voit dessus : trait, motif, bleu, bord (autour du bleu) */
        const teinte = (c, D) => {
            const C = D.C, face = c.board === 'noir' ? '#080808' : c.board === 'bleu' ? C.pale : c.board === 'mien' && c.boardc ? c.boardc : C.paper, own = c.board === 'noir' || (c.board === 'mien' && !!c.boardc), nuit = c.board === 'noir', mien = own && !nuit;
            return {face, bord: mien ? C.paper : face, trait: own ? D.ink(face) : C.line, motif: own ? D.mixColor(face, D.ink(face), .26) : C.mid, fin: own ? D.mixColor(face, D.ink(face), .6) : C.grey, blue: nuit ? D.mixColor(C.blue, '#ffffff', C.name === 'sombre' ? 0 : .35) : C.blue, ok: nuit ? D.mixColor(C.ok, '#ffffff', C.name === 'sombre' ? 0 : .35) : C.ok};
        };
        /** un disque à plat. o.look : 'uni', 'cercle', 'stries', 'moitie' (moitié-moitié), 'point' ; ou un numéro (text), un signe (sign) ; vide : hors du jeu */
        const rond = (g, D, x, y, r, o) => {
            const C = D.C, lw = Math.max(1.8, r * .13) * C.k, R = r - lw / 2, line = o.line || C.line, plain = o.sign || (o.text != null && o.text !== ''), ink = o.mark || D.ink(o.color || C.paper), half = o.look === 'moitie' && !plain;
            if (o.vide) { D.motif(g, () => disc(g, x, y, R), 'hachures', [x - r, y - r, 2 * r, 2 * r], {bg: C.soft, color: C.mid, step: 9, lw: 2}); disc(g, x, y, R); g.save(); g.strokeStyle = C.grey; g.lineWidth = lw; g.stroke(); g.restore(); return; }
            D.pawn(g, x, y, r, {color: half ? '#ffffff' : o.color, depth: o.depth, sign: o.sign, line, shadow: o.shadow}); if (plain && !o.sign) D.txt(g, o.text, x, y + r * .05, Math.max(18, r), {c: ink, m: r * 1.6}); if (plain || !o.look || o.look === 'uni') return;
            g.save(); disc(g, x, y, R); g.clip();
            if (half) { g.translate(x, y); g.rotate(-PI / 4); g.fillStyle = o.color; g.fillRect(-r, -r, 2 * r, r); g.fillStyle = line; g.fillRect(-r, -lw * .35, 2 * r, lw * .7); }
            else if (o.look === 'stries') { g.translate(x, y); g.rotate(-PI / 4); g.fillStyle = ink; for (const k of [-1, 0, 1]) g.fillRect(-r, k * r * .5 - r * .085, 2 * r, r * .17); }
            else if (o.look === 'cercle') { disc(g, x, y, r * .54); g.strokeStyle = ink; g.lineWidth = Math.max(1.5, r * .11); g.stroke(); } else { disc(g, x, y, r * .27); g.fillStyle = ink; g.fill(); }
            g.restore(); disc(g, x, y, R); g.save(); g.strokeStyle = line; g.lineWidth = lw; g.stroke(); g.restore();
        };
        API.boules.rond = API.billard.rond = rond;
        /** la mire : un rond vide de la taille de la pièce, et quatre traits */
        const mire = (g, x, y, r, col, bg, k) => { for (const [w, q] of [[11, bg], [5, col]]) { g.save(); g.strokeStyle = q; g.lineWidth = w * k; disc(g, x, y, r - 2); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(x + a * (r - 11), y + b * (r - 11)); g.lineTo(x + a * (r + 11), y + b * (r + 11)); } g.stroke(); g.restore(); } };
        /** le trajet : un pointillé bordé de la couleur du plateau, du bord de la pièce à la mire */
        const route = (g, D, P, r0, r1, o) => { const L = P.slice(), cut = (a, b, r) => { const d = len(b[0] - a[0], b[1] - a[1]); return d > r ? [a[0] + (b[0] - a[0]) * r / d, a[1] + (b[1] - a[1]) * r / d] : null; }, rogne = (r) => { while (L.length > 1 && r > 0) { const q = cut(L[0], L[1], r); if (q) { L[0] = q; return; } r -= len(L[1][0] - L[0][0], L[1][1] - L[0][1]); L.shift(); } }; rogne(r0); L.reverse(); rogne(r1); L.reverse(); if (L.length > 1) D.line(g, L, {w: 6, dash: [14, 10], join: 'round', ...o}); };
        const bout = P => P[P.length - 1];
        /** où écrire une étiquette de w × h près de (x, y) sans couvrir ce qui gêne (L : {x, y, r}) : la place la plus libre autour */
        const libre = (L, x, y, r, w, h, box) => { let best = null; for (const d of [1, 1.5]) for (let i = 0; i < 12; i++) { const a = -PI / 2 + i * PI / 6, X = x + Math.cos(a) * (w / 2 + r + 14) * d, Y = y + Math.sin(a) * (h / 2 + r + 14) * d; let v = d * 4 + (i % 3 ? 1 : 0); if (X - w / 2 < box[0] + 8 || X + w / 2 > box[2] - 8 || Y - h / 2 < box[1] + 8 || Y + h / 2 > box[3] - 8) v += 400; for (const p of L) { const dx = Math.max(0, Math.abs(p.x - X) - w / 2), dy = Math.max(0, Math.abs(p.y - Y) - h / 2), q = p.r + 9 - len(dx, dy); if (q > 0) v += p.fin ? 6 : 20 + q; } if (!best || v < best[0]) best = [v, X, Y]; } return [best[1], best[2]]; };

        /* ── 🟤 Le terrain, la planche ou le rond ── */
        DESSIN.boules = (g, S, c, v) => {
            const {D} = v, C = D.C, {z} = S, k = z.k, t = teinte(c, D), [hx, hy] = z.home, X0 = 40, X1 = z.W - 40, wide = X1 - X0, base = z.line + 78;
            v.cache(`terrain-${S.hills.length ? JSON.stringify(S.hills) : ''}`, q => {
                if (c.around && c.around !== 'uni') D.motif(q, null, c.around, [0, 0, z.W, z.H], {color: C.mid, step: 26, lw: c.around === 'points' ? 2.4 : 1.6});
                D.box(q, X0, 40, wide, z.line - 40, {fill: t.face, lw: 6, shadow: 14}); if (c.fill !== 'uni') D.motif(q, null, c.fill, [X0 + 3, 43, wide - 6, z.line - 46], {color: c.fillc || t.motif, step: c.fill === 'ondes' ? 38 : 28, lw: c.fill === 'points' ? 2.6 : 2, cx: hx, cy: hy, r0: 76});
                if (k === 'palet') { const [a, b, x, y] = z.pad; D.box(q, a, b, x - a, y - b, {lw: 6, shadow: 12}); } else if (k === 'bille') { const [x, y, r] = z.ring; D.outline(q, p => p.arc(x, y, r, 0, 2 * PI), {lw: 6}); }
                const sur = k === 'bille' ? C.grey : t.fin; q.save(); q.beginPath(); q.rect(X0 + 3, 43, wide - 6, z.line - 46); q.clip(); for (const [x, y, r] of S.hills) { if (k === 'bille' && len(x - z.ring[0], y - z.ring[1]) < z.ring[2]) continue; disc(q, x, y, r * .96); q.fillStyle = t.face; q.fill(); } if (k === 'bille' && S.hills.length) D.outline(q, p => p.arc(...z.ring, 0, 2 * PI), {lw: 6});
                for (const [x, y, r, a] of S.hills) { q.save(); q.strokeStyle = q.fillStyle = sur; q.lineWidth = 2.5; q.setLineDash(a < 0 ? [9, 8] : []); for (const f of [.4, .68, .96]) { disc(q, x, y, r * f); q.stroke(); } q.restore(); q.save(); q.fillStyle = sur; const h = a < 0 ? 13 : -13; D.poly(q, [[x - 14, y - h * .7], [x + 14, y - h * .7], [x, y + h]]); q.fill(); q.restore(); } q.restore(); // des cercles comme sur une carte : une bosse (▲), un creux (▼, en pointillé)
                D.outline(q, p => p.arc(hx, hy, 42, 0, 2 * PI), {lw: 3});
            });
            const pal = D.PLAYERS.filter(x => !v.colors.slice(0, 2).includes(x)), looks = {camp: ['cercle', 'stries'], stries: ['stries', 'stries'], cercle: ['cercle', 'cercle'], sans: ['uni', 'uni']}[c.dess] || ['cercle', 'stries'];
            const piece = p => {
                const up = p.up || 0, r = p.r * (1 + .16 * up), o = {depth: p.r * .2 + 36 * up}; if (p.lo) return rond(g, D, p.x, p.y, r, {vide: true});
                if (p.q === 'but') o.color = C.blue; else if (p.q === 'bille') Object.assign(o, {color: pal[p.k % pal.length], look: {moitie: 'moitie', cercle: 'cercle', unies: 'uni'}[c.bil], text: c.bil === 'numero' && !p.petit ? String(p.k + 1) : ''});
                else Object.assign(o, {color: v.colors[p.w] || C.paper, look: p.q === 'calot' ? 'cercle' : looks[p.w], sign: v.sign ? p.w + 1 : 0, mark: p.q === 'calot' ? '' : c.scol}); rond(g, D, p.x, p.y - 24 * up, r, o);
            };
            const N = !v.print, near = S.near && S.but && !S.film; if (near) D.line(g, [[S.but.x, S.but.y], [S.near.x, S.near.y]], {color: k === 'palet' ? C.blue : t.blue, w: 6, edge: k === 'palet' ? C.paper : t.bord, ew: 3});
            const low = S.P.filter(p => !p.up), sort = p => (p.lo ? 0 : p.q === 'but' ? 1 : 2); if (S.film && k === 'bille') { g.save(); g.beginPath(); g.rect(X0 + 3, 43, wide - 6, z.H); g.clip(); } low.sort((a, b) => sort(a) - sort(b)).forEach(piece); for (const p of S.P) if (p.last && N) D.mark(g, p.x, p.y, p.r, 'last'); if (S.film && k === 'bille') g.restore();
            const bg = k === 'boule' ? t.bord : C.paper, bleu = k === 'boule' ? t.blue : C.blue, vert = k === 'boule' ? t.ok : C.ok, voie = (w, col) => { const e = bout(w.P), i = Math.round((w.up || 0) * (w.P.length - 1)), q = w.P[i], sol = i > 0 && len(q[0] - e[0], q[1] - e[1]) > w.r + 24, o = {color: col, edge: bg, ew: 3}; if (i > 0) route(g, D, w.P.slice(0, i + 1), w.r + 5, sol ? 9 : w.r + 8, {...o, dash: [6, 9]}); if (sol || !i) route(g, D, w.P.slice(i), i ? 9 : w.r + 5, w.r + 8, o); if (sol) D.box(g, q[0] - 8, q[1] - 8, 16, 16, {fill: bg, line: col, lw: 4}); mire(g, e[0], e[1], w.r, col, bg, C.k); };
            if (S.aim && N) {
                const A = S.aim, a = A.a * PI / 180, X = Math.cos(a), Y = Math.sin(a); if (A.faux) D.tag(g, v.T('Lâche ici : rien ne part'), hx, z.line - 44, v.size(24), {fill: C.paper, c: C.ink, lw: 3});
                else { const d = A.r + 14 + .5 * A.f; D.line(g, [[hx - X * A.r, hy - Y * A.r], [hx - X * d, hy - Y * d]], {w: 7}); D.box(g, hx - X * d - 11, hy - Y * d - 11, 22, 22, {fill: C.blue, lw: 4}); if (c.help && A.P.length > 1) voie(A, bleu); else D.arrow(g, hx + X * 46, hy + Y * 46, hx + X * (110 + 1.1 * A.f), hy + Y * (110 + 1.1 * A.f), {color: bleu, w: 7, edge: bg, ew: 3}); }
            }
            if (S.hint && N) voie(S.hint, vert); S.P.filter(p => p.up).forEach(piece);
            if (near) { const s = v.size(24), txt = S.near.cm ? v.T('{n} cm', {n: S.near.cm}) : v.T('au but'), w = s * (.62 * txt.length + .84), gene = S.P.slice();
                if (S.fin) for (const p of S.P) if (p.rank) gene.push({x: p.x + p.r * .86, y: p.y - p.r * .86, r: 18}); if (N) for (const A of [S.hint, c.help && S.aim]) if (A?.P?.length > 1) { const e = bout(A.P); gene.push({x: e[0], y: e[1], r: A.r + 12}); for (let i = 0; i < A.P.length; i += 3) gene.push({x: A.P[i][0], y: A.P[i][1], r: 0, fin: 1}); } // la mire, le trajet et les numéros gênent aussi
                const [x, y] = libre(gene, S.near.x, S.near.y, z.r, w, s * 1.42, z.pad || [X0, 40, X1, z.line]); D.tag(g, txt, x, y, s, {fill: C.blue, line: C.line, lw: 3}); }
            if (S.fin) for (const p of S.P) if (p.rank) D.tag(g, String(p.rank), p.x + p.r * .86, p.y - p.r * .86, v.size(20), {fill: C.paper, c: C.ink, lw: 3, px: 7});
            S.camps.forEach((p, w) => { // les deux camps : l'équipe, le nom, les points ; au-dessus, ce qu'il reste à lancer ou les billes gagnées
                const l = 354, X = w ? X1 - l : X0, sub = p.team && p.team !== p.name; D.plate(g, X, base, l, 90, {color: p.color, person: p.who, sign: v.sign ? w + 1 : 0, name: sub ? p.team : p.name, sub: sub ? p.name : '', value: p.score, on: p.on && N, k: v.big ? 1.14 : 1}); if (p.gain) D.tag(g, `+ ${p.gain}`, w ? X1 : X0, z.line + 45, v.size(26), {a: w ? 'right' : 'left', fill: C.blue, line: C.line, lw: 3});
                const list = k === 'bille' ? p.got.map(n => ({q: 'bille', k: n, w: -1})) : Array.from({length: Math.max(0, p.left)}, () => ({q: k, w, k: -1})), pas = Math.min(42, (l - 34) / Math.max(1, list.length - 1)), r = Math.min(17, pas / 2 - 2); list.forEach((q, i) => piece({...q, r, petit: 1, x: w ? X1 - 17 - i * pas : X0 + 17 + i * pas, y: z.line + 45}));
            });
        };

        /* ── 🎱 La table ── */
        const BORD = 46;
        DESSIN.billard = (g, S, c, v) => {
            const {D} = v, C = D.C, {z} = S, [x0, y0, x1, y1] = z.box, t = teinte(c, D), bois = c.cadre || C.line, sur = D.ink(bois), N = !v.print, base = y1 + 80;
            v.cache(`table-${S.town}`, q => {
                if (c.around && c.around !== 'uni') D.motif(q, null, c.around, [0, 0, z.W, z.H], {color: C.mid, step: 26, lw: c.around === 'points' ? 2.4 : 1.6});
                D.box(q, x0 - BORD, y0 - z.top, z.w + 2 * BORD, z.h + z.top + BORD, {fill: bois, lw: 6, shadow: 14}); q.fillStyle = t.face; q.fillRect(x0, y0, z.w, z.h); q.strokeStyle = t.face === bois ? sur : C.line; q.lineWidth = 4; q.strokeRect(x0 - 2, y0 - 2, z.w + 4, z.h + 4);
                q.fillStyle = sur; const carre = (x, y) => q.fillRect(x - 6, y - 6, 12, 12); for (let i = 1; i < 8; i++) for (const y of [y0 - 23, y1 + 23]) carre(x0 + z.w * i / 8, y); for (let i = 1; i < 4; i++) for (const x of [x0 - 23, x1 + 23]) carre(x, y0 + z.h * i / 4);
                q.fillStyle = t.fin; for (const i of [1, 2, 3]) q.fillRect(x0 + z.w * i / 4 - 3, z.cy - 3, 6, 6);
                const cafe = String(c.cafe || '').trim(), txt = c.plaque === 'jeu' ? v.T('Le billard') : cafe && S.town ? v.T('{cafe} · {town}', {cafe, town: S.town}) : cafe || (S.town ? v.T('Café de {town}', {town: S.town}) : v.T('Le billard')); const haut = txt.toLocaleUpperCase('fr-FR'), s = v.size(32), m = z.w + 30; q.font = `800 ${s}px ${D.F}`; const l = q.measureText(haut).width + 1.5 * haut.length; D.txt(q, haut, z.W / 2, y0 - z.top + 33, l > m ? s * m / l : s, {c: sur, ls: l > m ? 0 : 1.5});
            });
            const col = [v.colors[0] || '#ffffff', v.colors[1] || '#ffffff', c.rouge || D.PLAYERS[0]]; if (c.balls === 'unies' && col[1] === col[0]) col[1] = D.PLAYERS.find(x => x !== col[0] && x !== col[2]);
            const bille = (x, y, r, i, o) => rond(g, D, x, y, r, {color: col[i], look: i === 1 && c.balls !== 'unies' ? 'point' : 'uni', sign: v.sign && i < 2 ? i + 1 : 0, line: t.trait === C.line ? '' : t.trait, ...o}), vide = (x, y, r, k) => { for (const [w, q] of [[9, t.bord], [4, k]]) { disc(g, x, y, r - 2); g.save(); g.strokeStyle = q; g.lineWidth = w * C.k; g.stroke(); g.restore(); } };
            /** la queue : un long triangle, blanc devant, noir derrière */
            const queue = (x, y, a, d) => { const X = Math.cos(a), Y = Math.sin(a), at = (l, w) => [x - X * (d + l) - Y * w, y - Y * (d + l) + X * w]; g.save(); g.beginPath(); g.rect(0, y0 - 40, z.W, base - 8 - y0 + 40); g.clip(); g.lineJoin = 'miter'; const tout = [at(0, 3.5), at(330, 12), at(330, -12), at(0, -3.5)]; D.poly(g, tout); g.strokeStyle = C.paper; g.lineWidth = 10; g.stroke(); g.fillStyle = '#ffffff'; g.fill(); D.poly(g, [at(170, 7.8), at(330, 12), at(330, -12), at(170, -7.8)]); g.fillStyle = '#080808'; g.fill(); D.poly(g, tout); g.strokeStyle = C.name === 'sombre' ? '#080808' : C.line; g.lineWidth = 3.5; g.stroke(); g.restore(); };
            const bandes = L => L.forEach(([x, y], i) => D.tag(g, String(i + 1), x, y, 25, {fill: C.blue, line: C.paper, lw: 3, hgt: 36, min: 36, px: 5}));
            const voie = (w, k) => { const e = w.P[w.k ?? w.P.length - 1] || bout(w.P); route(g, D, w.P, z.r + 5, w.hit && !w.all ? z.r + 2 : 0, {color: k, w: 5, edge: t.bord, ew: 2}); if (w.hit) vide(e[0], e[1], z.r, k); };
            if (S.hint && N) { voie(S.hint, t.ok); }
            if (S.aim && N && !S.aim.faux) {
                const b = S.B.find(q => q.on), A = S.aim, a = A.a * PI / 180; if (c.help) { voie(A, t.blue); for (const w of [A.his, A.mine]) if (w?.length > 2) { const e = bout(w), s = w[Math.max(0, w.length - 6)]; if (len(e[0] - w[0][0], e[1] - w[0][1]) > 34) { route(g, D, w, w === A.his ? 0 : z.r + 1, 0, {color: t.blue, w: 4, dash: w === A.his ? null : [5, 7], edge: t.bord, ew: 2}); if (w === A.his && len(e[0] - s[0], e[1] - s[1]) > 3) D.arrow(g, s[0], s[1], e[0], e[1], {color: t.blue, w: 4, head: 16}); } } bandes(A.W); }
                else D.arrow(g, b.x + Math.cos(a) * 30, b.y + Math.sin(a) * 30, b.x + Math.cos(a) * 130, b.y + Math.sin(a) * 130, {color: t.blue, w: 6, edge: t.bord, ew: 2}); queue(b.x, b.y, a, b.r + 9 + .9 * A.f);
            }
            if (S.tir) queue(S.tir.x, S.tir.y, S.tir.a, z.r + 4);
            S.B.forEach(b => { if (b.on && N && !S.film) D.mark(g, b.x, b.y, b.r + 2, 'sel'); bille(b.x, b.y, b.r, b.i); }); if (S.film) bandes(S.W);
            const n = S.camps.length, w = n > 1 ? (z.w + 2 * BORD - 24) / 2 : z.w + 2 * BORD;
            S.camps.forEach((p, i) => { const X = x0 - BORD + i * (w + 24), on = p.on && N; D.plate(g, X, base, w, z.ph, {color: C.soft, text: ' ', name: p.name, sub: S.over && p.best ? v.T('Série record : {n}', {n: p.best}) : p.run ? v.T('Série : {n}', {n: p.run}) : v.T('Reprise {n} sur {r}', {n: p.rep, r: p.of}), value: p.score, unit: v.T('sur {n}', {n: S.goal}), vw: z.ph * 1.15, on, k: v.big ? 1.14 : 1}); bille(X + z.ph * .46, base + z.ph / 2, z.ph * .27, i, {line: ''}); });
        };
    }

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD8 = API;
})(typeof window !== 'undefined' ? window : globalThis);
