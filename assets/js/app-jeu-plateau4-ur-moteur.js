/* LCNDA — 🏺 Jeu royal d'Ur (Mésopotamie) : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau4.js).
 * Règles RECONSTITUÉES d'après une tablette d'argile babylonienne (traduite par I. Finkel, British Museum).
 * Chacun a 7 pions qui font un parcours de 14 cases (1 à 14 ; 0 = pas encore entré, 15 = sorti) :
 * cases 1 à 4 et 13, 14 à soi, cases 5 à 12 partagées (au milieu). Rosettes : 4, 8 et 14.
 * On lance 4 dés en pyramide (tétraèdres, une pointe sur deux marquée) : le nombre de pointes marquées (0 à 4) = le nombre de cases.
 *  - On avance un pion (entrer un nouveau pion compte comme partir de 0) ; jamais sur un de ses pions ; sortir demande le nombre exact.
 *  - Arriver sur un pion de l'autre (cases partagées) le renvoie au départ, sauf sur la rosette du milieu (8), où il est à l'abri.
 *  - Finir sur une rosette fait rejouer. 0, ou aucun coup possible : la main passe. Le premier qui a sorti ses 7 pions gagne.
 * État : {pos: [[7], [7]], turn, phase: 'roll' | 'move', thr, dice, over, winner, ply, extra}.
 */
(function (root) {
    'use strict';
    const PAWNS = 7, END = 15, ROSETTES = new Set([4, 8, 14]);
    const shared = q => q >= 5 && q <= 12;
    /** les 5 lancers possibles (0 à 4) et leurs chances (sur 16) */
    const THROWS = [[0, 1], [1, 4], [2, 6], [3, 4], [4, 1]];
    function create() { return {pos: [Array(PAWNS).fill(0), Array(PAWNS).fill(0)], turn: 0, phase: 'roll', thr: 0, dice: [], over: false, winner: -1, ply: 0, extra: false, passed: false}; }
    const clone = s => ({...s, pos: s.pos.map(a => a.slice()), dice: (s.dice || []).slice()});
    /** la place d'une case sur le plateau de 3 × 8 : {r, c} (le joueur 0 en bas, le 1 en haut) */
    function cell(p, q) {
        const r = shared(q) ? 1 : p === 0 ? 2 : 0;
        const c = q <= 4 ? 4 - q : q <= 12 ? q - 5 : q === 13 ? 7 : 6;
        return {r, c};
    }
    function throwDice(rand = Math.random) { const dice = [0, 1, 2, 3].map(() => rand() < 0.5); return {v: dice.filter(Boolean).length, dice}; }
    /** la case d'arrivée (ou -1) */
    function target(s, p, from, n) {
        if (n <= 0 || from >= END) return -1;
        const to = from + n; if (to > END) return -1;
        if (to === END) return END;
        if (s.pos[p].includes(to)) return -1;
        if (shared(to) && s.pos[1 - p].includes(to) && to === 8) return -1;
        return to;
    }
    function moves(s) {
        if (s.over || s.phase !== 'move') return [];
        const p = s.turn, out = [], seen = new Set();
        s.pos[p].forEach((from, k) => { if (from === END || seen.has(from)) return; seen.add(from); const to = target(s, p, from, s.thr); if (to >= 0) out.push({k, from, to}); });
        return out;
    }
    function setThrow(s, v, dice = null) {
        if (s.over || s.phase !== 'roll') return false;
        s.thr = v; s.dice = dice || []; s.phase = 'move'; s.passed = false;
        if (!moves(s).length) { s.passed = true; s.extra = false; s.turn = 1 - s.turn; s.phase = 'roll'; s.ply++; }
        return true;
    }
    function roll(s, rand = Math.random) { const t = throwDice(rand); setThrow(s, t.v, t.dice); return t.v; }
    /** jouer : rend {ok, cap, rosette, off} */
    function move(s, from, to) {
        const m = moves(s).find(x => x.from === from && x.to === to); if (!m) return {ok: false};
        const p = s.turn, o = 1 - p, r = {ok: true, from, to, p};
        s.pos[p][s.pos[p].indexOf(from)] = to;
        if (to === END) r.off = true;
        if (shared(to)) { const ko = s.pos[o].indexOf(to); if (ko >= 0) { s.pos[o][ko] = 0; r.cap = true; } }
        s.ply++;
        if (s.pos[p].every(x => x === END)) { s.over = true; s.winner = p; s.phase = 'over'; return r; }
        if (ROSETTES.has(to)) { r.rosette = true; s.extra = true; } else { s.extra = false; s.turn = o; }
        s.phase = 'roll';
        return r;
    }

    /* ═════ L'ordinateur ═════ */
    function evaluate(s, me) {
        if (s.over) return s.winner === me ? 10000 : -10000;
        let v = 0;
        for (const p of [0, 1]) {
            let x = 0;
            for (const q of s.pos[p]) {
                if (q === END) { x += 22; continue; }
                x += q;
                if (q === 8) x += 4; // la rosette du milieu tient la route
                else if (ROSETTES.has(q)) x += 1.5;
                if (shared(q) && q !== 8) { // en danger si un pion de l'autre est derrière, à 1 à 4 cases
                    let d = 0; for (const e of s.pos[1 - p]) { const k = q - e; if (k >= 1 && k <= 4) d += [0, 4, 6, 4, 1][k]; }
                    x -= Math.min(d, 10) / 16 * q * 0.8;
                }
            }
            v += p === me ? x : -x;
        }
        return v;
    }
    function after(s, m) { const t = clone(s); move(t, m.from, m.to); return t; }
    function expect(s, depth, me) {
        if (s.over || depth <= 0) return evaluate(s, me);
        let sum = 0;
        for (const [v, w] of THROWS) {
            const t = clone(s); setThrow(t, v);
            if (t.phase === 'roll') { sum += w * expect(t, depth - 1, me); continue; }
            const max = t.turn === me; let best = max ? -Infinity : Infinity;
            for (const m of moves(t)) { const e = expect(after(t, m), depth - 1, me); best = max ? Math.max(best, e) : Math.min(best, e); }
            sum += w * best;
        }
        return sum / 16;
    }
    function bestMove(s, {level = 'moyen', rand = Math.random} = {}) {
        const list = moves(s); if (!list.length) return null;
        if (list.length === 1) return list[0];
        const me = s.turn;
        if (level === 'facile' && rand() < 0.7) return list[Math.floor(rand() * list.length)];
        const depth = level === 'difficile' ? 2 : 0;
        let best = null;
        for (const m of list) { const v = expect(after(s, m), depth, me) + rand() * 0.01; if (!best || v > best.v) best = {v, m}; }
        return best.m;
    }

    const API = {PAWNS, END, ROSETTES, THROWS, shared, cell, create, clone, throwDice, target, moves, setThrow, roll, move, evaluate, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_UR = API;
})(typeof window !== 'undefined' ? window : globalThis);
