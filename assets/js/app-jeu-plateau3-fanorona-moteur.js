/* LCNDA — ⬢ Fanorona (le jeu traditionnel de Madagascar) : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau3.js).
 * Plateau de 5 × 9 points reliés par des lignes droites ; les diagonales partent des points où (ligne + colonne) est pair.
 * 22 pions chacun ; seul le point du centre est vide. Le camp 0 (blancs, en bas) commence.
 *  - On avance un pion d'un point vers un point voisin libre, le long d'une ligne.
 *  - Prise par approche : on arrive juste devant un pion adverse (dans le sens du pas) ; il est pris, avec tous ceux qui le suivent
 *    sans trou sur la même ligne. Prise par éloignement : on s'écarte d'un pion adverse collé au point de départ (dans le sens
 *    opposé) ; il est pris, avec ceux qui le suivent. Si les deux sont possibles, on choisit.
 *  - Prendre est obligatoire. Après une prise, le même pion peut continuer à prendre (prises en chaîne), mais jamais deux fois dans
 *    la même direction de suite, ni en repassant par un point déjà touché pendant ce tour ; on peut s'arrêter quand on veut.
 *  - On gagne quand l'autre n'a plus de pion (ou ne peut plus bouger). 40 tours de suite sans prise : partie nulle.
 * État : {b: [45 : -1 vide, 0, 1], turn, chain: null | {at, dir, visited}, quiet, over, winner, reason, ply}.
 * L'ordinateur : facile (souvent au hasard), moyen (2 tours d'avance), difficile (alpha-bêta plus profond, au temps).
 */
(function (root) {
    'use strict';
    const R = 5, C = 9, N = R * C, DRAW = 40;
    const DIRS = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]];
    const rc = i => [Math.floor(i / C), i % C];
    const at = (r, c) => (r >= 0 && r < R && c >= 0 && c < C ? r * C + c : -1);
    const hasDiag = i => { const [r, c] = rc(i); return (r + c) % 2 === 0; };
    /** le point voisin dans la direction d (ou -1 s'il n'y a pas de ligne) */
    function step(i, d) { const [dr, dc] = DIRS[d]; if (dr && dc && !hasDiag(i)) return -1; const [r, c] = rc(i); return at(r + dr, c + dc); }
    const OPP = DIRS.map(([dr, dc]) => DIRS.findIndex(([a, b]) => a === -dr && b === -dc));
    function create() {
        const b = Array(N).fill(-1);
        for (let c = 0; c < C; c++) { b[at(0, c)] = 1; b[at(1, c)] = 1; b[at(3, c)] = 0; b[at(4, c)] = 0; }
        [1, 0, 1, 0, -1, 1, 0, 1, 0].forEach((v, c) => { b[at(2, c)] = v; });
        return {b, turn: 0, chain: null, quiet: 0, over: false, winner: -1, reason: '', ply: 0, capturedThisTurn: false};
    }
    const clone = s => ({...s, b: s.b.slice(), chain: s.chain ? {...s.chain, visited: s.chain.visited.slice()} : null});
    const count = (s, p) => s.b.reduce((n, v) => n + (v === p ? 1 : 0), 0);
    function line(b, from, d, who) { const out = []; for (let k = from; k >= 0 && b[k] === who; k = step(k, d)) out.push(k); return out; }
    /** les pas d'un pion : {from, to, dir, kind: 'a' (approche) | 'w' (éloignement) | '' , caps} */
    function stepsFrom(s, i, onlyCaps) {
        const p = s.b[i], o = 1 - p, out = [];
        for (let d = 0; d < 8; d++) {
            const to = step(i, d); if (to < 0 || s.b[to] !== -1) continue;
            if (s.chain && (d === s.chain.dir || s.chain.visited.includes(to))) continue;
            const a = step(to, d), w = step(i, OPP[d]);
            let any = false;
            if (a >= 0 && s.b[a] === o) { out.push({from: i, to, dir: d, kind: 'a', caps: line(s.b, a, d, o)}); any = true; }
            if (w >= 0 && s.b[w] === o) { out.push({from: i, to, dir: d, kind: 'w', caps: line(s.b, w, OPP[d], o)}); any = true; }
            if (!any && !onlyCaps) out.push({from: i, to, dir: d, kind: '', caps: []});
        }
        return out;
    }
    /** les pas permis maintenant ; pendant une chaîne, on peut aussi s'arrêter ({stop: true}) */
    function legal(s) {
        if (s.over) return [];
        if (s.chain) { const l = stepsFrom(s, s.chain.at, true); return l.length ? [...l, {stop: true}] : []; }
        const caps = [], all = [];
        for (let i = 0; i < N; i++) if (s.b[i] === s.turn) { for (const m of stepsFrom(s, i, false)) (m.kind ? caps : all).push(m); }
        return caps.length ? caps : all;
    }
    function endTurn(s) {
        s.quiet = s.capturedThisTurn ? 0 : s.quiet + 1;
        s.chain = null; s.capturedThisTurn = false; s.turn = 1 - s.turn; s.ply++;
        if (!count(s, s.turn)) { s.over = true; s.winner = 1 - s.turn; s.reason = 'pions'; return; }
        if (!legal(s).length) { s.over = true; s.winner = 1 - s.turn; s.reason = 'bloque'; return; }
        if (s.quiet >= DRAW) { s.over = true; s.winner = -1; s.reason = 'nulle'; }
    }
    const same = (a, b) => a && b && (a.stop ? !!b.stop : !b.stop && a.from === b.from && a.to === b.to && (a.kind || '') === (b.kind || ''));
    /** jouer un pas (ou s'arrêter) ; rend le pas joué (avec ses prises) ou null */
    function play(s, m) {
        const mv = legal(s).find(x => same(x, m)); if (!mv) return null;
        if (mv.stop) { endTurn(s); return mv; }
        s.b[mv.to] = s.b[mv.from]; s.b[mv.from] = -1;
        mv.caps.forEach(k => { s.b[k] = -1; });
        if (!mv.kind) { endTurn(s); return mv; }
        s.capturedThisTurn = true;
        if (!count(s, 1 - s.turn)) { s.over = true; s.winner = s.turn; s.reason = 'pions'; s.chain = null; return mv; }
        s.chain = {at: mv.to, dir: mv.dir, visited: [...(s.chain?.visited || [mv.from]), mv.to]};
        if (!stepsFrom(s, mv.to, true).length) endTurn(s);
        return mv;
    }

    /* ═════ L'ordinateur ═════ */
    /** tous les tours complets possibles : [{steps, s}] (un seul par position d'arrivée) */
    function turns(s, cap = 400) {
        const out = [], seen = new Set();
        const rec = (t, steps) => {
            if (out.length >= cap) return;
            const l = legal(t);
            for (const m of l) {
                const u = clone(t); play(u, m);
                const st = [...steps, m];
                if (u.turn !== s.turn || u.over) { const k = u.b.join(''); if (!seen.has(k)) { seen.add(k); out.push({steps: st, s: u}); } }
                else rec(u, st);
            }
        };
        rec(clone(s), []);
        return out;
    }
    function evaluate(s, me) {
        if (s.over) return s.winner === me ? 10000 - s.ply : s.winner < 0 ? 0 : -10000 + s.ply;
        let v = (count(s, me) - count(s, 1 - me)) * 100;
        // un peu de place au centre et de liberté
        for (let i = 0; i < N; i++) if (s.b[i] >= 0) { const [r, c] = rc(i); const k = (hasDiag(i) ? 2 : 0) - Math.abs(r - 2) - Math.abs(c - 4) * 0.3; v += s.b[i] === me ? k : -k; }
        return v;
    }
    function search(s, depth, alpha, beta, me, deadline, nodes) {
        if (s.over || depth === 0) return evaluate(s, me);
        nodes.n++;
        if ((nodes.n & 63) === 0 && Date.now() > deadline) nodes.stop = true;
        const max = s.turn === me, list = turns(s);
        list.sort((a, b) => (max ? evaluate(b.s, me) - evaluate(a.s, me) : evaluate(a.s, me) - evaluate(b.s, me)));
        let best = max ? -Infinity : Infinity;
        for (const t of list) {
            const v = search(t.s, depth - 1, alpha, beta, me, deadline, nodes);
            if (max) { if (v > best) best = v; if (v > alpha) alpha = v; } else { if (v < best) best = v; if (v < beta) beta = v; }
            if (alpha >= beta || nodes.stop) break;
        }
        return best;
    }
    /** le tour complet que joue l'ordinateur : une liste de pas (la fin d'une chaîne peut être un {stop: true}) */
    function bestTurn(s, {level = 'moyen', rand = Math.random, ms = 700} = {}) {
        const list = turns(s); if (!list.length) return null;
        const me = s.turn;
        if (level === 'facile') {
            if (rand() < 0.45) return list[Math.floor(rand() * list.length)].steps;
            return list.map(t => ({t, v: evaluate(t.s, me) + rand() * 60})).sort((a, b) => b.v - a.v)[0].t.steps;
        }
        const scored = list.map(t => ({t, v: evaluate(t.s, me) + rand()})).sort((a, b) => b.v - a.v);
        const maxDepth = level === 'moyen' ? 2 : 5, deadline = Date.now() + (level === 'moyen' ? ms / 2 : ms);
        let choice = scored[0].t;
        for (let d = 2; d <= maxDepth; d++) {
            const nodes = {n: 0, stop: false}; let best = null, alpha = -Infinity;
            for (const {t} of scored) {
                const v = search(t.s, d - 1, alpha, Infinity, me, deadline, nodes) + rand() * 0.5;
                if (nodes.stop) break;
                if (!best || v > best.v) best = {v, t};
                if (v > alpha) alpha = v;
            }
            if (nodes.stop || !best) break;
            choice = best.t;
        }
        return choice.steps;
    }

    const API = {R, C, N, DIRS, OPP, DRAW, create, clone, legal, play, step, hasDiag, count, turns, evaluate, bestTurn, rc, at, stepsFrom};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_FANORONA = API;
})(typeof window !== 'undefined' ? window : globalThis);
