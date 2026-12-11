/* LCNDA — ⬡ Hex : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau3.js).
 * Plateau en losange de n × n hexagones (7, 9 ou 11). Le camp 0 (rouge) relie le haut et le bas, le camp 1 (bleu) la gauche et la
 * droite. Chacun son tour, on pose un pion sur une case vide ; il n'y a jamais de partie nulle.
 * Règle du gâteau (en option) : après le premier pion, le second joueur peut l'échanger (« je prends ce coup ») : le pion devient le
 * sien, posé à la case symétrique (ligne et colonne échangées), et c'est au premier de rejouer.
 * État : {n, b: [n × n : -1 vide, 0, 1], turn, moves: [cases, -2 = échange], swap: bool, winner: -1 | 0 | 1}.
 * L'ordinateur : facile (souvent au hasard), moyen (le meilleur coup tout de suite, d'après le plus court chemin qui reste à chacun),
 * difficile (recherche alpha-bêta sur les meilleurs coups, voisins et « ponts » des pions déjà posés).
 */
(function (root) {
    'use strict';
    const SWAP = -2;
    const NB = [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0]];
    const nbCache = {};
    function neighbors(n) {
        if (nbCache[n]) return nbCache[n];
        const out = [];
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) out.push(NB.map(([dr, dc]) => [r + dr, c + dc]).filter(([y, x]) => y >= 0 && y < n && x >= 0 && x < n).map(([y, x]) => y * n + x));
        return (nbCache[n] = out);
    }
    function create(n = 9, {swap = true} = {}) {
        n = [7, 9, 11].includes(Number(n)) ? Number(n) : 9;
        return {n, b: Array(n * n).fill(-1), turn: 0, moves: [], swap: !!swap, winner: -1};
    }
    const clone = s => ({...s, b: s.b.slice(), moves: s.moves.slice()});
    const canSwap = s => s.swap && s.moves.length === 1 && s.moves[0] >= 0 && s.winner < 0;
    function legal(s) {
        if (s.winner >= 0) return [];
        const out = []; for (let i = 0; i < s.b.length; i++) if (s.b[i] < 0) out.push(i);
        if (canSwap(s)) out.push(SWAP);
        return out;
    }
    /** les cases d'un bord : camp 0 → haut (0) / bas (1) ; camp 1 → gauche (0) / droite (1) */
    const onEdge = (n, i, p, e) => (p === 0 ? Math.floor(i / n) === (e ? n - 1 : 0) : i % n === (e ? n - 1 : 0));
    /** le chemin gagnant du camp p (liste de cases) ou null */
    function winPath(s, p) {
        const n = s.n, nb = neighbors(n), prev = new Map(), q = [];
        for (let i = 0; i < n * n; i++) if (s.b[i] === p && onEdge(n, i, p, 0)) { prev.set(i, -1); q.push(i); }
        for (let k = 0; k < q.length; k++) {
            const i = q[k];
            if (onEdge(n, i, p, 1)) { const path = []; for (let x = i; x >= 0; x = prev.get(x)) path.push(x); return path; }
            for (const j of nb[i]) if (s.b[j] === p && !prev.has(j)) { prev.set(j, i); q.push(j); }
        }
        return null;
    }
    function play(s, m) {
        if (s.winner >= 0) return false;
        if (m === SWAP) {
            if (!canSwap(s)) return false;
            const i = s.moves[0], n = s.n, r = Math.floor(i / n), c = i % n;
            s.b[i] = -1; s.b[c * n + r] = 1; s.moves.push(SWAP); s.turn = 0;
            return true;
        }
        if (!(m >= 0 && m < s.b.length) || s.b[m] >= 0) return false;
        s.b[m] = s.turn; s.moves.push(m);
        if (winPath(s, s.turn)) s.winner = s.turn; else s.turn = 1 - s.turn;
        return true;
    }
    /** rejouer une liste de coups depuis le départ */
    function replay(n, moves, opts) { const s = create(n, opts); for (const m of moves) play(s, m); return s; }

    /* ═════ L'ordinateur ═════ */
    /** la distance (cases vides à remplir) entre les deux bords du camp p */
    function dist(s, p) {
        const n = s.n, nb = neighbors(n), N = n * n, INF = 1e9, d = new Array(N).fill(INF), dq = [];
        let head = 0;
        const push = (i, v) => { if (v < d[i]) { d[i] = v; dq.push(i); } };
        for (let i = 0; i < N; i++) if (onEdge(n, i, p, 0) && s.b[i] !== 1 - p) push(i, s.b[i] === p ? 0 : 1);
        // un Dijkstra simple (coûts 0 ou 1) : on refait passer une case quand sa distance baisse
        while (head < dq.length) {
            const i = dq[head++], v = d[i];
            for (const j of nb[i]) if (s.b[j] !== 1 - p) push(j, v + (s.b[j] === p ? 0 : 1));
        }
        let best = INF; for (let i = 0; i < N; i++) if (onEdge(n, i, p, 1) && d[i] < best) best = d[i];
        return best;
    }
    /** une note pour le camp `me` : plus c'est grand, mieux c'est */
    function evaluate(s, me) {
        if (s.winner >= 0) return s.winner === me ? 10000 : -10000;
        const a = dist(s, me), b = dist(s, 1 - me);
        if (a >= 1e9) return -9000; if (b >= 1e9) return 9000;
        return (b - a) * 100;
    }
    /** les coups qui comptent : près des pions déjà posés (et le centre au départ) */
    function candidates(s) {
        const n = s.n, nb = neighbors(n), set = new Set();
        const near = [];
        for (let i = 0; i < n * n; i++) if (s.b[i] >= 0) { near.push(i); for (const j of nb[i]) if (s.b[j] < 0) set.add(j); }
        // les ponts (deux cases plus loin, avec deux cases communes)
        for (const i of near) { const r = Math.floor(i / n), c = i % n; for (const [dr, dc] of [[-2, 1], [-1, 2], [1, 1], [2, -1], [1, -2], [-1, -1]]) { const y = r + dr, x = c + dc; if (y >= 0 && y < n && x >= 0 && x < n && s.b[y * n + x] < 0) set.add(y * n + x); } }
        if (!set.size) { const m = Math.floor(n / 2); set.add(m * n + m); }
        return [...set];
    }
    function centrality(n, i) { const r = Math.floor(i / n), c = i % n, m = (n - 1) / 2; return -(Math.abs(r - m) + Math.abs(c - m) + Math.abs((r + c) - 2 * m)) / 3; }
    function ranked(s, me, rand) {
        return candidates(s).map(i => { const t = clone(s); play(t, i); return {i, v: evaluate(t, me) + centrality(s.n, i) + rand() * 0.5}; }).sort((a, b) => b.v - a.v);
    }
    function search(s, depth, alpha, beta, me, width, deadline, nodes) {
        if (s.winner >= 0 || depth === 0) return evaluate(s, me);
        nodes.n++;
        if ((nodes.n & 127) === 0 && Date.now() > deadline) nodes.stop = true;
        const max = s.turn === me;
        const list = ranked(s, s.turn, () => 0).slice(0, width);
        let best = max ? -Infinity : Infinity;
        for (const {i} of list) {
            const t = clone(s); play(t, i);
            const v = search(t, depth - 1, alpha, beta, me, width, deadline, nodes);
            if (max) { if (v > best) best = v; if (v > alpha) alpha = v; } else { if (v < best) best = v; if (v < beta) beta = v; }
            if (alpha >= beta || nodes.stop) break;
        }
        return best;
    }
    /** le coup que joue l'ordinateur (une case, ou SWAP) */
    function bestMove(s, {level = 'moyen', rand = Math.random, ms = 700} = {}) {
        const moves = legal(s); if (!moves.length) return null;
        const me = s.turn, n = s.n;
        // règle du gâteau : on échange un premier pion trop central
        if (canSwap(s) && level !== 'facile') { const i = s.moves[0], r = Math.floor(i / n), c = i % n, m = (n - 1) / 2; if (Math.abs(r - m) + Math.abs(c - m) <= Math.max(2, n / 4)) return SWAP; }
        if (level === 'facile') {
            if (rand() < 0.6) { const free = moves.filter(x => x >= 0); return free[Math.floor(rand() * free.length)]; }
            const r = ranked(s, me, rand); return r[Math.min(r.length - 1, Math.floor(rand() * 4))].i;
        }
        // gagner tout de suite, ou empêcher l'autre de gagner tout de suite
        for (const i of moves) if (i >= 0) { const t = clone(s); play(t, i); if (t.winner === me) return i; }
        const r = ranked(s, me, rand);
        if (level === 'moyen') return r[0].i;
        const deadline = Date.now() + ms; let choice = r[0].i;
        const width = n <= 7 ? 10 : 8;
        for (let depth = 2; depth <= 4; depth++) {
            const nodes = {n: 0, stop: false}; let best = null, alpha = -Infinity;
            for (const {i} of r.slice(0, width + 2)) {
                const t = clone(s); play(t, i);
                const v = search(t, depth - 1, alpha, Infinity, me, width, deadline, nodes) + rand() * 0.1;
                if (nodes.stop) break;
                if (!best || v > best.v) best = {v, i};
                if (v > alpha) alpha = v;
            }
            if (nodes.stop || !best) break;
            choice = best.i;
        }
        return choice;
    }

    const API = {SWAP, create, clone, legal, play, replay, winPath, neighbors, canSwap, dist, evaluate, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_HEX = API;
})(typeof window !== 'undefined' ? window : globalThis);
