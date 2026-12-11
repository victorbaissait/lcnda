/* LCNDA — ⚫ Reversi : le moteur (sans écran). Testé dans Node (tests/test-jeux-reflexion.js).
 * Plateau 8 × 8, 4 pions au centre. On pose un pion de sa couleur de façon à encadrer, en ligne droite (8 directions), un ou
 * plusieurs pions adverses : ils sont retournés. Qui ne peut pas jouer passe ; la partie finit quand personne ne peut jouer :
 * le plus de pions gagne. Le camp 0 (noirs) commence.
 * État : {b: [64 cases : 0 vide, 1 camp 0, 2 camp 1], turn: 0 | 1, passes} ; un coup = une case (0…63) ou -1 (passer).
 * L'ordinateur : facile (presque au hasard, aime les coups qui retournent beaucoup), moyen (le meilleur coup tout de suite,
 * d'après les cases qui valent cher : coins, bords), difficile (recherche alpha-bêta en profondeur, fins de partie exactes).
 */
(function (root) {
    'use strict';
    const N = 8, DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    function create() { const b = Array(64).fill(0); b[27] = 2; b[36] = 2; b[28] = 1; b[35] = 1; return {b, turn: 0, passes: 0}; }
    const clone = s => ({b: s.b.slice(), turn: s.turn, passes: s.passes});
    const me = s => s.turn + 1, them = s => 2 - s.turn;
    /** les pions que retourne un pion posé en i par le camp `who` (1 ou 2) */
    function flips(b, i, who) {
        if (b[i]) return [];
        const r = Math.floor(i / N), c = i % N, opp = 3 - who, out = [];
        for (const [dr, dc] of DIRS) {
            let rr = r + dr, cc = c + dc; const line = [];
            while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === opp) { line.push(rr * N + cc); rr += dr; cc += dc; }
            if (line.length && rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr * N + cc] === who) out.push(...line);
        }
        return out;
    }
    /** les coups possibles du camp au trait : [case…] (vide : il faut passer) */
    function legal(s, who = me(s)) { const out = []; for (let i = 0; i < 64; i++) if (!s.b[i] && flips(s.b, i, who).length) out.push(i); return out; }
    /** jouer (une case, ou -1 pour passer quand on n'a pas le choix) ; rend les pions retournés, ou null si interdit */
    function play(s, i) {
        if (i === -1) { if (legal(s).length) return null; s.turn = 1 - s.turn; s.passes++; return []; }
        const f = flips(s.b, i, me(s)); if (!f.length) return null;
        s.b[i] = me(s); f.forEach(j => { s.b[j] = me(s); }); s.turn = 1 - s.turn; s.passes = 0;
        return f;
    }
    const count = s => { let a = 0, b = 0; s.b.forEach(v => { if (v === 1) a++; else if (v === 2) b++; }); return [a, b]; };
    /** {over, winner (0, 1, -1 nulle), score: [a, b], mustPass} */
    function status(s) {
        const mine = legal(s), score = count(s);
        if (mine.length) return {over: false, score, mustPass: false};
        if (legal(s, them(s)).length) return {over: false, score, mustPass: true};
        return {over: true, score, winner: score[0] > score[1] ? 0 : score[1] > score[0] ? 1 : -1};
    }
    function replay(moves) { const s = create(); for (const m of moves) if (play(s, m) === null) break; return s; }
    const name = i => (i < 0 ? 'passe' : 'abcdefgh'[i % N] + (Math.floor(i / N) + 1));

    /* ═════ L'ordinateur ═════ */
    const W = [100, -20, 10, 5, 5, 10, -20, 100, -20, -50, -2, -2, -2, -2, -50, -20, 10, -2, 1, 1, 1, 1, -2, 10, 5, -2, 1, 0, 0, 1, -2, 5,
        5, -2, 1, 0, 0, 1, -2, 5, 10, -2, 1, 1, 1, 1, -2, 10, -20, -50, -2, -2, -2, -2, -50, -20, 100, -20, 10, 5, 5, 10, -20, 100];
    const CORNERS = [[0, 1, 8, 9], [7, 6, 15, 14], [56, 57, 48, 49], [63, 62, 55, 54]];
    /** la valeur de la position pour le camp `who` (1 ou 2) */
    function evaluate(b, who) {
        const opp = 3 - who; let pos = 0, mine = 0, theirs = 0;
        // une case près d'un coin déjà pris ne coûte plus rien
        const w = W.slice(); CORNERS.forEach(([c, ...near]) => { if (b[c]) near.forEach(k => { w[k] = 4; }); });
        for (let i = 0; i < 64; i++) { if (b[i] === who) { pos += w[i]; mine++; } else if (b[i] === opp) { pos -= w[i]; theirs++; } }
        const mobMine = legal({b, turn: who - 1}).length, mobTheirs = legal({b, turn: opp - 1}).length;
        const mob = mobMine + mobTheirs ? 100 * (mobMine - mobTheirs) / (mobMine + mobTheirs) : 0;
        const empty = 64 - mine - theirs, disc = mine + theirs ? 100 * (mine - theirs) / (mine + theirs) : 0;
        return pos * 1.2 + mob * (empty > 20 ? 0.9 : 0.5) + disc * (empty < 14 ? 1.5 : 0.05);
    }
    function search(s, depth, alpha, beta, who, deadline, exact) {
        if (Date.now() > deadline) throw new Error('temps');
        const ms = legal(s);
        if (!ms.length) {
            if (!legal(s, them(s)).length) { const [a, b] = count(s), d = who === 1 ? a - b : b - a; return d > 0 ? 10000 + d : d < 0 ? -10000 + d : 0; }
            const t = clone(s); t.turn = 1 - t.turn; return -search(t, depth, -beta, -alpha, who === 1 ? 2 : 1, deadline, exact) * 1;
        }
        if (depth <= 0 && !exact) return evaluate(s.b, who);
        // les coups qui ont l'air bons d'abord (coupures plus tôt)
        ms.sort((x, y) => W[y] - W[x]);
        let best = -Infinity;
        for (const m of ms) {
            const t = clone(s); play(t, m);
            const v = -search(t, depth - 1, -beta, -alpha, who === 1 ? 2 : 1, deadline, exact);
            if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
        }
        return best;
    }
    /** le coup de l'ordinateur : {move, value} ; o : {level, rand, ms} */
    function bestMove(s, o = {}) {
        const level = o.level || 'moyen', rand = o.rand || Math.random, ms = legal(s), who = me(s);
        if (!ms.length) return {move: -1, value: 0};
        if (ms.length === 1) return {move: ms[0], value: 0};
        if (level === 'facile') {
            if (rand() < 0.35) { const byFlips = ms.map(m => [m, flips(s.b, m, who).length]).sort((a, b) => b[1] - a[1]); return {move: byFlips[0][0], value: 0}; }
            return {move: ms[Math.floor(rand() * ms.length)], value: 0};
        }
        if (level === 'moyen') {
            let best = null;
            for (const m of ms) {
                const t = clone(s); play(t, m); const st = status(t), d = st.over ? (who === 1 ? 1 : -1) * (st.score[0] - st.score[1]) : 0;
                // une partie gagnée (ou perdue) d'un coup compte plus que tout le reste
                const v = st.over ? (d > 0 ? 10000 + d : d < 0 ? -10000 + d : 0) : evaluate(t.b, who) + rand() * 6; if (!best || v > best.value) best = {move: m, value: v}; }
            return best;
        }
        // difficile : approfondissement itératif dans le temps donné ; fin de partie exacte sous 12 cases vides
        const deadline = Date.now() + (o.ms || 700), empty = s.b.filter(v => !v).length;
        let best = {move: ms.sort((x, y) => W[y] - W[x])[0], value: -Infinity};
        for (let depth = 1; depth <= (empty <= 12 ? empty : 9); depth++) {
            try {
                let cur = null, alpha = -Infinity;
                // le meilleur coup du tour d'avant en premier
                const order = [best.move, ...ms.filter(m => m !== best.move)];
                for (const m of order) {
                    const t = clone(s); play(t, m);
                    const v = -search(t, depth - 1, -Infinity, -alpha, who === 1 ? 2 : 1, deadline, empty <= 12 && depth === empty);
                    if (!cur || v > cur.value) cur = {move: m, value: v}; if (v > alpha) alpha = v;
                }
                best = cur;
                if (empty <= 12 && depth === empty) break;
            } catch (_) { break; }
        }
        return best;
    }
    const API = {N, create, clone, flips, legal, play, count, status, replay, name, evaluate, bestMove, W};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_REVERSI = API;
})(typeof window !== 'undefined' ? window : globalThis);
