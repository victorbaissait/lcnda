/* LCNDA — ☥ Senet (Égypte ancienne) : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau4.js).
 * Les vraies règles sont perdues : celles-ci sont une RECONSTITUTION moderne (d'après les travaux de T. Kendall et R. C. Bell).
 * Plateau de 3 × 10 cases parcouru en « S » (cases 0 à 29 ; 30 = sorti). 5 pions chacun, posés en alternance sur les 10 premières cases.
 * On lance 4 bâtonnets (une face claire, une face sombre) : 1, 2, 3 ou 4 faces claires = 1 à 4 ; aucune = 5. 1, 4 et 5 font rejouer.
 *  - On avance un pion du nombre lancé ; jamais sur un de ses pions.
 *  - Arriver sur un pion seul de l'autre : on échange les places. Deux pions côte à côte se protègent ; trois forment un mur infranchissable.
 *  - Case 26 (indice 25, la « belle maison ») : tout pion doit s'y arrêter avant d'aller plus loin. De là : 5 = sorti, 1 = l'eau,
 *    2, 3, 4 = cases 28, 29, 30. Case 27 (l'eau) : on retourne à la case 15 (ou la première libre avant). Cases 28, 29, 30 : on sort
 *    avec exactement 3, 2 ou 1. Les cases 26, 28, 29, 30 sont sûres (pas d'échange).
 *  - Sans coup possible, la main passe. Le premier qui a sorti ses 5 pions gagne.
 * État : {pos: [[5], [5]], turn, phase: 'roll' | 'move', thr, over, winner, ply, extra}.
 * L'ordinateur : facile (presque au hasard), moyen (le meilleur coup tout de suite), difficile (espérance sur les lancers suivants).
 */
(function (root) {
    'use strict';
    const N = 30, OFF = 30, PAWNS = 5, BEAUTY = 25, WATER = 26, REBIRTH = 14;
    const SAFE = new Set([25, 27, 28, 29]);
    /** les 5 lancers possibles et leurs chances (sur 16) */
    const THROWS = [[1, 4], [2, 6], [3, 4], [4, 1], [5, 1]];
    const AGAIN = new Set([1, 4, 5]);
    function create() {
        return {pos: [[0, 2, 4, 6, 8], [1, 3, 5, 7, 9]], turn: 0, phase: 'roll', thr: 0, sticks: [], over: false, winner: -1, ply: 0, extra: false, passed: false};
    }
    const clone = s => ({...s, pos: s.pos.map(a => a.slice()), sticks: (s.sticks || []).slice()});
    const owner = (s, i) => (s.pos[0].includes(i) ? 0 : s.pos[1].includes(i) ? 1 : -1);
    /** lancer les 4 bâtonnets : rend {v, sticks} (sticks : 4 booléens, vrai = face claire) */
    function throwSticks(rand = Math.random) {
        const sticks = [0, 1, 2, 3].map(() => rand() < 0.5);
        const k = sticks.filter(Boolean).length;
        return {v: k || 5, sticks};
    }
    /** la case d'arrivée d'un pion (ou -1 si le pas est interdit) */
    function target(s, p, from, n) {
        if (from >= OFF || from === WATER) return -1;
        let to;
        if (from >= 27) to = from + n === OFF ? OFF : -1;
        else if (from === BEAUTY) to = from + n > OFF ? -1 : from + n;
        else { to = from + n; if (to > BEAUTY) return -1; }
        if (to < 0) return -1;
        if (to === OFF) return OFF;
        const o = 1 - p;
        // le mur : trois pions de l'autre à la suite sur le chemin
        let run = 0;
        for (let k = from + 1; k < to; k++) { if (owner(s, k) === o) { if (++run >= 3) return -1; } else run = 0; }
        const who = owner(s, to);
        if (who === p) return -1;
        if (who === o) {
            if (SAFE.has(to) || to === WATER) return -1;
            if (owner(s, to - 1) === o || owner(s, to + 1) === o) return -1; // protégé par un voisin
        }
        return to;
    }
    /** les coups permis : [{k, from, to}] (un seul par case de départ) */
    function moves(s) {
        if (s.over || s.phase !== 'move') return [];
        const p = s.turn, out = [], seen = new Set();
        s.pos[p].forEach((from, k) => { if (seen.has(from)) return; seen.add(from); const to = target(s, p, from, s.thr); if (to >= 0) out.push({k, from, to}); });
        return out;
    }
    function rebirthSpot(s) { for (let i = REBIRTH; i >= 0; i--) if (owner(s, i) < 0) return i; return 0; }
    function next(s) {
        s.ply++;
        if (AGAIN.has(s.thr) && !s.passed) { s.extra = true; } else { s.extra = false; s.turn = 1 - s.turn; }
        s.phase = 'roll';
    }
    /** poser un lancer (v de 1 à 5) : passe la main s'il n'y a aucun coup */
    function setThrow(s, v, sticks = null) {
        if (s.over || s.phase !== 'roll') return false;
        s.thr = v; s.sticks = sticks || []; s.phase = 'move'; s.passed = false;
        if (!moves(s).length) { s.passed = true; s.extra = false; s.turn = 1 - s.turn; s.phase = 'roll'; s.ply++; }
        return true;
    }
    function roll(s, rand = Math.random) { const t = throwSticks(rand); setThrow(s, t.v, t.sticks); return t.v; }
    /** jouer un coup : rend {ok, swap, water, off} */
    function move(s, from, to) {
        const m = moves(s).find(x => x.from === from && x.to === to); if (!m) return {ok: false};
        const p = s.turn, o = 1 - p, r = {ok: true, from, to, p};
        const k = s.pos[p].indexOf(from);
        if (to === OFF) { s.pos[p][k] = OFF; r.off = true; }
        else {
            const ko = s.pos[o].indexOf(to);
            if (ko >= 0) { s.pos[o][ko] = from; r.swap = true; }
            if (to === WATER) { s.pos[p][k] = -1; const spot = rebirthSpot(s); s.pos[p][k] = spot; r.water = spot; }
            else s.pos[p][k] = to;
        }
        if (s.pos[p].every(x => x === OFF)) { s.over = true; s.winner = p; s.phase = 'over'; s.ply++; return r; }
        next(s);
        return r;
    }

    /* ═════ L'ordinateur ═════ */
    /** l'avance de chacun : la case atteinte, un peu plus pour la belle maison et les cases de sortie, 30 pour un pion sorti
     * (essayé sur des centaines de parties : se protéger ou fuir les échanges compte moins que d'avancer, ici) */
    function evaluate(s, me) {
        if (s.over) return s.winner === me ? 10000 : -10000;
        let v = 0;
        for (const p of [0, 1]) {
            let x = 0;
            for (const i of s.pos[p]) x += i === OFF ? 30 : i + (i === BEAUTY ? 5 : i >= 27 ? 6 : 0);
            v += p === me ? x : -x;
        }
        return v;
    }
    function after(s, m) { const t = clone(s); move(t, m.from, m.to); return t; }
    /** l'espérance de la position quand il faut lancer (depth : le nombre de lancers encore regardés) */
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
    /** le coup de l'ordinateur pour le lancer déjà fait : {from, to} ou null */
    function bestMove(s, {level = 'moyen', rand = Math.random} = {}) {
        const list = moves(s); if (!list.length) return null;
        if (list.length === 1) return list[0];
        const me = s.turn;
        if (level === 'facile' && rand() < 0.9) return list[Math.floor(rand() * list.length)];
        const depth = level === 'difficile' ? 2 : 0;
        let best = null;
        for (const m of list) { const v = expect(after(s, m), depth, me) + rand() * 0.01; if (!best || v > best.v) best = {v, m}; }
        return best.m;
    }

    const API = {N, OFF, PAWNS, BEAUTY, WATER, REBIRTH, SAFE, THROWS, AGAIN, create, clone, owner, throwSticks, target, moves, setThrow, roll, move, evaluate, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_SENET = API;
})(typeof window !== 'undefined' ? window : globalThis);
