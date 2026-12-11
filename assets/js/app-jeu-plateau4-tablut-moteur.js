/* LCNDA — 👑 Tablut (le tafl de Laponie) : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau4.js).
 * Plateau de 9 × 9. Les défenseurs (8 pions et le roi, au centre sur le trône) contre 16 attaquants, rangés en « T » au milieu des bords.
 * Les attaquants (camp 0) commencent. Toutes les pièces avancent comme la tour des échecs (en ligne droite, sans sauter).
 *  - Seul le roi peut s'arrêter sur le trône (les autres passent par-dessus quand il est vide) ; option « coins » : seul le roi va aux coins.
 *  - Prise « en tenaille » : une pièce prise entre deux ennemis sur une ligne (par le coup de l'un d'eux) est retirée. Le trône vide
 *    (et les coins dans l'option « coins ») compte comme un ennemi. Se poser entre deux ennemis ne fait pas prendre. Le roi aide à prendre.
 *  - Le roi est pris quand il est entouré des quatre côtés (sur le trône), de trois côtés (à côté du trône) ou en tenaille ailleurs.
 *  - Les défenseurs gagnent quand le roi atteint un bord (option « bord ») ou un coin (option « coins »). Les attaquants gagnent en
 *    prenant le roi. Celui qui ne peut plus bouger perd. 50 coups de chaque côté sans prise : partie nulle.
 * État : {b: [81 : '' | 'A' | 'D' | 'K'], turn, goal: 'bord' | 'coin', over, winner, reason, quiet, ply}.
 * L'ordinateur : alpha-bêta (négamax) à approfondissement progressif borné en temps, comme les Échecs (app-jeu-echecs-moteur.js).
 */
(function (root) {
    'use strict';
    const S = 9, N = 81, THRONE = 40, CORNERS = [0, 8, 72, 80], DRAW = 100;
    const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const rc = i => [Math.floor(i / S), i % S];
    const at = (r, c) => (r >= 0 && r < S && c >= 0 && c < S ? r * S + c : -1);
    const side = p => (p === 'A' ? 0 : p === 'D' || p === 'K' ? 1 : -1);
    const isCorner = i => CORNERS.includes(i);
    const onEdge = i => { const [r, c] = rc(i); return r === 0 || c === 0 || r === S - 1 || c === S - 1; };
    function create(goal = 'bord') {
        const b = Array(N).fill('');
        [[0, 3], [0, 4], [0, 5], [1, 4], [8, 3], [8, 4], [8, 5], [7, 4], [3, 0], [4, 0], [5, 0], [4, 1], [3, 8], [4, 8], [5, 8], [4, 7]].forEach(([r, c]) => { b[at(r, c)] = 'A'; });
        [[2, 4], [3, 4], [5, 4], [6, 4], [4, 2], [4, 3], [4, 5], [4, 6]].forEach(([r, c]) => { b[at(r, c)] = 'D'; });
        b[THRONE] = 'K';
        return {b, turn: 0, goal: goal === 'coin' ? 'coin' : 'bord', over: false, winner: -1, reason: '', quiet: 0, ply: 0};
    }
    const clone = s => ({...s, b: s.b.slice()});
    const isGoal = (s, i) => (s.goal === 'coin' ? isCorner(i) : onEdge(i));
    /** une case où seul le roi peut s'arrêter */
    const kingOnly = (s, i) => i === THRONE || (s.goal === 'coin' && isCorner(i));
    /** les coups d'une pièce : les cases d'arrivée */
    function dests(s, from) {
        const p = s.b[from], out = []; if (!p) return out;
        const [r, c] = rc(from);
        for (const [dr, dc] of DIRS) {
            for (let y = r + dr, x = c + dc; ; y += dr, x += dc) {
                const i = at(y, x); if (i < 0 || s.b[i]) break;
                if (kingOnly(s, i) && p !== 'K') { if (i === THRONE) continue; break; }
                out.push(i);
            }
        }
        return out;
    }
    function legal(s) {
        if (s.over) return [];
        const out = [];
        for (let i = 0; i < N; i++) if (side(s.b[i]) === s.turn) for (const to of dests(s, i)) out.push({from: i, to});
        return out;
    }
    /** une case « ennemie » pour une pièce du camp sd : une pièce de l'autre camp, le trône vide, un coin (option coins) */
    function hostile(s, i, sd) {
        if (i < 0) return false;
        const v = s.b[i];
        if (v) return side(v) === 1 - sd;
        return i === THRONE || (s.goal === 'coin' && isCorner(i));
    }
    function kingTaken(s, k) {
        const [r, c] = rc(k);
        const around = DIRS.map(([dr, dc]) => at(r + dr, c + dc));
        const att = i => i >= 0 && s.b[i] === 'A';
        if (k === THRONE) return around.every(att);
        if (around.includes(THRONE)) return around.every(i => i === THRONE || att(i));
        return (att(around[0]) && att(around[1])) || (att(around[2]) && att(around[3])) || (s.goal === 'coin' && ((att(around[0]) && hostile(s, around[1], 1)) || (att(around[1]) && hostile(s, around[0], 1)) || (att(around[2]) && hostile(s, around[3], 1)) || (att(around[3]) && hostile(s, around[2], 1))));
    }
    /** jouer : rend {from, to, caps: [cases], king: bool} ou null */
    function play(s, m) {
        if (s.over) return null;
        const from = m.from, to = m.to, p = s.b[from];
        if (side(p) !== s.turn || !dests(s, from).includes(to)) return null;
        s.b[to] = p; s.b[from] = '';
        const sd = s.turn, caps = []; let king = false;
        const [r, c] = rc(to);
        for (const [dr, dc] of DIRS) {
            const n1 = at(r + dr, c + dc), n2 = at(r + 2 * dr, c + 2 * dc); if (n1 < 0) continue;
            const v = s.b[n1];
            if (v === 'K') { if (sd === 0 && kingTaken(s, n1)) king = true; continue; }
            if (v && side(v) === 1 - sd && n2 >= 0 && (side(s.b[n2]) === sd || (!s.b[n2] && hostile(s, n2, 1 - sd)))) caps.push(n1);
        }
        caps.forEach(i => { s.b[i] = ''; });
        s.ply++; s.quiet = caps.length ? 0 : s.quiet + 1;
        const r0 = {from, to, caps, king};
        s.turn = 1 - sd;
        if (king) { s.b[s.b.indexOf('K')] = ''; s.over = true; s.winner = 0; s.reason = 'roi'; return r0; }
        if (p === 'K' && isGoal(s, to)) { s.over = true; s.winner = 1; s.reason = 'fuite'; return r0; }
        if (!legal(s).length) { s.over = true; s.winner = sd; s.reason = 'bloque'; return r0; }
        if (s.quiet >= DRAW) { s.over = true; s.winner = -1; s.reason = 'nulle'; }
        return r0;
    }

    /* ═════ L'ordinateur ═════ */
    /** les cases-buts que le roi atteint d'un seul coup */
    function kingRoutes(s, k) { return dests(s, k).filter(i => isGoal(s, i)).length; }
    /** l'évaluation, du point de vue du camp qui a le trait */
    function evaluate(s) {
        let v;
        if (s.over) v = s.winner < 0 ? 0 : s.winner === 1 ? 100000 - s.ply : -100000 + s.ply;
        else {
            const k = s.b.indexOf('K');
            let a = 0, d = 0; for (const x of s.b) { if (x === 'A') a++; else if (x === 'D') d++; }
            v = d * 160 - a * 110;
            const [r, c] = rc(k);
            const dist = s.goal === 'coin' ? Math.min(...CORNERS.map(i => { const [y, x] = rc(i); return Math.abs(y - r) + Math.abs(x - c); })) : Math.min(r, c, S - 1 - r, S - 1 - c);
            v -= dist * 25;
            const routes = kingRoutes(s, k);
            v += routes * 260 + (routes >= 2 ? 1500 : 0);
            let near = 0; for (const [dr, dc] of DIRS) { const i = at(r + dr, c + dc); if (i >= 0 && s.b[i] === 'A') near++; }
            v -= near * 70;
            // les attaquants qui gardent les coins et les bords proches du roi
            if (s.goal === 'coin') for (const q of CORNERS) { const [y, x] = rc(q); for (const [dy, dx] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const i = at(y + dy, x + dx); if (i >= 0 && s.b[i] === 'A') v -= 30; } }
        }
        return s.turn === 1 ? v : -v;
    }
    function order(s, list) {
        const k = s.b.indexOf('K');
        const sc = m => {
            let v = 0; const p = s.b[m.from];
            if (p === 'K') v += isGoal(s, m.to) ? 1e6 : 300;
            const [r, c] = rc(m.to);
            for (const [dr, dc] of DIRS) { const n1 = at(r + dr, c + dc), n2 = at(r + 2 * dr, c + 2 * dc); if (n1 >= 0 && s.b[n1] && side(s.b[n1]) !== side(p) && n2 >= 0 && side(s.b[n2]) === side(p)) v += 500; if (n1 === k && side(p) === 0) v += 200; }
            return v;
        };
        return list.map(m => [sc(m), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    }
    /** le coup de l'ordinateur : {from, to} ; o.level 'facile' | 'moyen' | 'difficile', o.ms, o.rand */
    function bestMove(s0, o = {}) {
        const level = o.level || 'moyen', rand = o.rand || Math.random;
        const all = legal(s0); if (!all.length) return null;
        if (all.length === 1) return all[0];
        // un coup qui gagne tout de suite
        for (const m of all) { const t = clone(s0); play(t, m); if (t.over && t.winner === s0.turn) return m; }
        if (level === 'facile' && rand() < 0.5) return all[Math.floor(rand() * all.length)];
        const maxDepth = o.depth || (level === 'facile' ? 1 : level === 'moyen' ? 2 : 4), limit = o.ms ?? (level === 'difficile' ? 1200 : 500);
        const t0 = Date.now(); let nodes = 0, stop = false;
        function search(s, depth, alpha, beta) {
            if ((++nodes & 255) === 0 && Date.now() - t0 > limit) stop = true;
            if (s.over || depth <= 0 || stop) return evaluate(s);
            let best = -Infinity;
            for (const m of order(s, legal(s))) {
                const t = clone(s); play(t, m);
                const v = -search(t, depth - 1, -beta, -alpha);
                if (stop) break;
                if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
            }
            return best;
        }
        let bestM = order(s0, all)[0];
        for (let d = 1; d <= maxDepth; d++) {
            let cur = null, curV = -Infinity, alpha = -Infinity;
            for (const m of order(s0, all).sort((a, b) => (a === bestM ? -1 : b === bestM ? 1 : 0))) {
                const t = clone(s0); play(t, m);
                const v = (t.over ? (t.winner === s0.turn ? 1e6 : t.winner < 0 ? 0 : -1e6) : -search(t, d - 1, -Infinity, -alpha)) + rand() * 4;
                if (stop) break;
                if (v > curV) { curV = v; cur = m; } if (v > alpha) alpha = v;
            }
            if (cur && !stop) bestM = cur; else if (cur && d === 1) bestM = cur;
            if (stop) break;
        }
        return bestM;
    }

    const API = {S, N, THRONE, CORNERS, DRAW, rc, at, side, isCorner, onEdge, isGoal, kingOnly, create, clone, dests, legal, play, kingTaken, evaluate, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_TABLUT = API;
})(typeof window !== 'undefined' ? window : globalThis);
