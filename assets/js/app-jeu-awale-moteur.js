/* LCNDA — 🌰 Awalé (règles « abapa ») : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau2.js).
 * 12 trous, 4 graines dans chacun. Le joueur 0 a les trous 0 à 5 (en bas, de gauche à droite), le joueur 1 les trous 6 à 11
 * (en haut, de droite à gauche) : on sème dans le sens inverse des aiguilles d'une montre (trou i → i + 1).
 *  - On prend toutes les graines d'un de ses trous et on les sème une par une dans les trous suivants ; avec 12 graines ou plus,
 *    on saute le trou de départ.
 *  - Si la dernière graine tombe chez l'autre et y fait 2 ou 3 graines, on les prend, puis celles du trou d'avant (2 ou 3, chez
 *    l'autre), et ainsi de suite.
 *  - Interdit d'affamer : si l'autre n'a plus de graine, il faut jouer un coup qui lui en donne. Un coup qui prendrait TOUTES ses
 *    graines (« grand chelem ») se joue, mais ne prend rien.
 *  - Fin : 25 graines ou plus (on gagne), 24 partout (nulle) ; un joueur qui ne peut plus nourrir l'autre ramasse ce qui reste ;
 *    la même position trois fois : chacun ramasse ce qui est de son côté.
 * L'ordinateur : facile (le plus gros gain tout de suite, parfois au hasard), moyen (4 coups d'avance), difficile (alpha-bêta plus profond).
 */
(function (root) {
    'use strict';
    const side = (p, i) => (p === 0 ? i >= 0 && i < 6 : i >= 6 && i < 12);
    const sideSum = (s, p) => { let n = 0; for (let i = p * 6; i < p * 6 + 6; i++) n += s.pits[i]; return n; };
    const keyOf = s => `${s.pits.join(',')}|${s.turn}`;
    function create(seeds = 4) {
        const s = {pits: Array(12).fill(seeds), store: [0, 0], turn: 0, keys: [], over: false, winner: -1, reason: '', total: seeds * 12};
        s.keys = [keyOf(s)];
        return s;
    }
    const clone = s => ({...s, pits: s.pits.slice(), store: s.store.slice(), keys: s.keys.slice()});
    /** semer depuis le trou i (sans vérifier) : rend {last, sown: [trous], caps: [trous pris], slam} */
    function sow(s, i) {
        const p = s.turn; let n = s.pits[i], j = i; const sown = [];
        s.pits[i] = 0;
        while (n > 0) { j = (j + 1) % 12; if (j === i) continue; s.pits[j]++; sown.push(j); n--; }
        const caps = []; let k = j;
        while (side(1 - p, k) && (s.pits[k] === 2 || s.pits[k] === 3)) { caps.push(k); k = (k + 11) % 12; }
        let slam = false;
        if (caps.length) {
            const got = caps.reduce((a, x) => a + s.pits[x], 0);
            if (got === sideSum(s, 1 - p)) slam = true; // grand chelem : on ne prend rien
            else { caps.forEach(x => { s.store[p] += s.pits[x]; s.pits[x] = 0; }); }
        }
        return {last: j, sown, caps: slam ? [] : caps, slam};
    }
    /** les trous qu'on peut jouer */
    function legal(s) {
        if (s.over) return [];
        const p = s.turn, out = [];
        for (let i = p * 6; i < p * 6 + 6; i++) if (s.pits[i] > 0) out.push(i);
        if (sideSum(s, 1 - p) > 0) return out;
        return out.filter(i => { const t = clone(s); sow(t, i); return sideSum(t, 1 - p) > 0; }); // nourrir l'autre
    }
    function finish(s, reason) {
        // chacun ramasse les graines de son côté
        for (const p of [0, 1]) for (let i = p * 6; i < p * 6 + 6; i++) { s.store[p] += s.pits[i]; s.pits[i] = 0; }
        s.over = true; s.reason = reason;
        s.winner = s.store[0] > s.store[1] ? 0 : s.store[1] > s.store[0] ? 1 : -1;
        return s;
    }
    function checkEnd(s) {
        const half = s.total / 2;
        if (s.store[0] > half || s.store[1] > half) { s.over = true; s.winner = s.store[0] > half ? 0 : 1; s.reason = 'majorite'; return s; }
        if (s.store[0] === half && s.store[1] === half) { s.over = true; s.winner = -1; s.reason = 'egalite'; return s; }
        if (!legal(s).length) return finish(s, sideSum(s, s.turn) ? 'nourrir' : 'vide');
        const k = keyOf(s); s.keys.push(k);
        if (s.keys.filter(x => x === k).length >= 3) return finish(s, 'repetition');
        return s;
    }
    /** jouer le trou i : rend {ok, last, sown, caps, slam} */
    function play(s, i) {
        if (!legal(s).includes(i)) return {ok: false};
        const before = s.store[s.turn], r = sow(s, i);
        if (s.store[s.turn] > before) s.keys = []; // une prise : les anciennes positions ne reviendront plus
        s.turn = 1 - s.turn;
        checkEnd(s);
        return {ok: true, ...r};
    }

    /* ═════ L'ordinateur ═════ */
    function search(s, depth, alpha, beta, me, deadline, nodes) {
        if (s.over || depth === 0) {
            if (s.over) return s.winner === me ? 1000 + s.store[me] : s.winner === -1 ? 0 : -1000 - s.store[1 - me];
            return (s.store[me] - s.store[1 - me]) * 10 + (sideSum(s, me) - sideSum(s, 1 - me)) * 0.5;
        }
        nodes.n++;
        if (nodes.n % 2048 === 0 && Date.now() > deadline) nodes.stop = true;
        const max = s.turn === me;
        let best = max ? -Infinity : Infinity;
        for (const i of legal(s)) {
            const t = clone(s); t.keys = []; play(t, i);
            const v = search(t, depth - 1, alpha, beta, me, deadline, nodes);
            if (max) { if (v > best) best = v; if (best > alpha) alpha = best; }
            else { if (v < best) best = v; if (best < beta) beta = best; }
            if (alpha >= beta || nodes.stop) break;
        }
        return best;
    }
    /** le trou que joue l'ordinateur */
    function bestMove(s, {level = 'moyen', rand = Math.random, ms = 700} = {}) {
        const moves = legal(s); if (!moves.length) return null;
        if (moves.length === 1) return moves[0];
        const me = s.turn;
        if (level === 'facile') {
            if (rand() < 0.35) return moves[Math.floor(rand() * moves.length)];
            let best = null; for (const i of moves) { const t = clone(s); play(t, i); const v = t.store[me] - s.store[me] + rand() * 0.5; if (!best || v > best.v) best = {v, i}; } return best.i;
        }
        const maxDepth = level === 'moyen' ? 4 : 12, deadline = Date.now() + (level === 'moyen' ? ms / 2 : ms);
        let choice = moves[0];
        for (let d = 2; d <= maxDepth; d++) {
            const nodes = {n: 0, stop: false}; let best = null;
            for (const i of moves) {
                const t = clone(s); t.keys = []; play(t, i);
                const v = search(t, d - 1, -Infinity, Infinity, me, deadline, nodes) + rand() * 0.01;
                if (nodes.stop) break;
                if (!best || v > best.v) best = {v, i};
            }
            if (nodes.stop || !best) break;
            choice = best.i;
        }
        return choice;
    }

    const API = {create, clone, legal, sow, play, sideSum, bestMove, finish, side};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_AWALE = API;
})(typeof window !== 'undefined' ? window : globalThis);
