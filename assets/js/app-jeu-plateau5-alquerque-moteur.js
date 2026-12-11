/* LCNDA — ⛁ Alquerque : le moteur (sans écran). Testé dans Node (tests/test-jeux-autrefois.js).
 * Le plateau de 5 × 5 points, reliés en ligne droite, et en diagonale depuis les points où r + c est pair. 12 pièces chacun ; seul le
 * point du milieu est libre au départ. Camp 0 en bas (il commence), camp 1 en haut.
 *  - Une pièce avance d'un pas le long d'une ligne vers un point libre : en avant, en diagonale avant ou de côté, jamais en arrière.
 *  - Elle prend en sautant par-dessus une pièce adverse voisine (point libre juste derrière), dans tous les sens, et peut enchaîner
 *    plusieurs prises dans le même coup.
 *  - Option « prises obligatoires » (règle de l'Alfonso X, 1283) : si on peut prendre, on doit prendre, et aller au bout de la rafle.
 *    Sinon, prendre est libre et on peut s'arrêter quand on veut.
 *  - Qui n'a plus de pièce ou ne peut plus bouger a perdu. 30 coups de chaque côté sans prise, ou la même position trois fois : partie nulle.
 * Un coup : {from, path: [points d'arrivée…], caps: [pièces prises…]}.
 * État : {b: [25 : -1 vide | 0 | 1], turn, force, over, winner, reason, quiet, ply, keys}.
 */
(function (root) {
    'use strict';
    const S = 5, N = 25, DRAW = 60;
    const R5 = () => root.LCNDA_P5_RECHERCHE || (typeof require === 'function' ? require('./app-jeu-plateau5-recherche.js') : null);
    const rc = i => [Math.floor(i / S), i % S];
    const at = (r, c) => (r >= 0 && r < S && c >= 0 && c < S ? r * S + c : -1);
    const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], ALL = ORTH.concat([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
    const dirs = i => { const [r, c] = rc(i); return (r + c) % 2 === 0 ? ALL : ORTH; };
    const fwd = p => (p === 0 ? -1 : 1);
    function create(o = {}) {
        const b = Array(N).fill(-1);
        for (let i = 0; i < N; i++) { const [r, c] = rc(i); if (r > 2 || (r === 2 && c > 2)) b[i] = 0; else if (r < 2 || (r === 2 && c < 2)) b[i] = 1; }
        const s = {b, turn: 0, force: o.force !== false, over: false, winner: -1, reason: '', quiet: 0, ply: 0, keys: []};
        s.keys.push(key(s));
        return s;
    }
    const clone = s => ({...s, b: s.b.slice(), keys: s.keys.slice()});
    const key = s => s.b.map(v => (v < 0 ? '.' : v)).join('') + s.turn;
    const count = (s, p) => s.b.reduce((n, v) => n + (v === p), 0);
    /** les rafles depuis un point, de toutes les longueurs ; « more » : la rafle peut encore continuer */
    function chains(s, from, p) {
        const out = [];
        (function go(here, path, caps) {
            const [r, c] = rc(here);
            for (const [dr, dc] of dirs(here)) {
                const o = at(r + dr, c + dc), to = at(r + 2 * dr, c + 2 * dc);
                if (o < 0 || to < 0 || s.b[o] !== 1 - p || caps.includes(o) || s.b[to] >= 0 || path.includes(to)) continue;
                const m = {from, path: [...path, to], caps: [...caps, o], more: false};
                out.push(m); const n = out.length; go(to, m.path, m.caps); m.more = out.length > n;
            }
        })(from, [], []);
        return out;
    }
    function legal(s) {
        if (s.over) return [];
        const p = s.turn, caps = [], steps = [];
        for (let i = 0; i < N; i++) {
            if (s.b[i] !== p) continue;
            chains(s, i, p).forEach(m => caps.push(m));
            const [r, c] = rc(i);
            for (const [dr, dc] of dirs(i)) { if (dr === -fwd(p)) continue; const to = at(r + dr, c + dc); if (to >= 0 && s.b[to] < 0) steps.push({from: i, path: [to], caps: []}); }
        }
        const strip = m => ({from: m.from, path: m.path, caps: m.caps});
        if (s.force && caps.length) return caps.filter(m => !m.more).map(strip);
        return caps.map(strip).concat(steps);
    }
    const same = (a, b) => a.from === b.from && a.path.length === b.path.length && a.path.every((x, k) => x === b.path[k]);
    const dest = m => m.path[m.path.length - 1];
    function doMove(s, m) {
        const p = s.b[m.from], u = {quiet: s.quiet};
        s.b[m.from] = -1; s.b[dest(m)] = p; m.caps.forEach(i => { s.b[i] = -1; });
        s.quiet = m.caps.length ? 0 : s.quiet + 1; s.turn = 1 - s.turn;
        return u;
    }
    function undoMove(s, m, u) {
        s.turn = 1 - s.turn; const p = s.b[dest(m)];
        s.b[dest(m)] = -1; s.b[m.from] = p; m.caps.forEach(i => { s.b[i] = 1 - p; });
        s.quiet = u.quiet;
    }
    function result(s) {
        if (!count(s, s.turn)) return {winner: 1 - s.turn, reason: 'plus'};
        if (s.quiet >= DRAW) return {winner: -1, reason: 'calme'};
        return null;
    }
    function play(s, mv) {
        if (s.over || !mv) return null;
        const m = legal(s).find(x => same(x, mv)); if (!m) return null;
        doMove(s, m); s.ply++; s.keys.push(key(s));
        const r = result(s);
        if (r) { s.over = true; s.winner = r.winner; s.reason = r.reason; }
        else if (!legal(s).length) { s.over = true; s.winner = 1 - s.turn; s.reason = 'bloque'; }
        else if (s.keys.filter(k => k === s.keys[s.keys.length - 1]).length >= 3) { s.over = true; s.winner = -1; s.reason = 'repetition'; }
        return m;
    }
    /** les prises que l'adversaire pourrait faire sur une pièce du camp p (pour l'évaluation) */
    function hanging(s, p) {
        let n = 0;
        for (let i = 0; i < N; i++) {
            if (s.b[i] !== p) continue;
            const [r, c] = rc(i);
            for (const [dr, dc] of dirs(i)) { const a = at(r - dr, c - dc), b = at(r + dr, c + dc); if (a >= 0 && b >= 0 && s.b[a] === 1 - p && s.b[b] < 0 && dirs(a).some(([x, y]) => x === dr && y === dc)) { n++; break; } }
        }
        return n;
    }
    function evaluate(s) {
        const p = s.turn, q = 1 - p;
        let v = (count(s, p) - count(s, q)) * 100;
        v -= hanging(s, p) * 12; v += hanging(s, q) * 30; // le camp qui a le trait prend le premier
        for (let i = 0; i < N; i++) { const x = s.b[i]; if (x < 0) continue; const [r, c] = rc(i), adv = x === 0 ? 4 - r : r; const w = adv * 3 + ((r + c) % 2 === 0 ? 4 : 0) - (c === 0 || c === 4 ? 2 : 0); v += x === p ? w : -w; }
        return v;
    }
    let SR = null;
    const search = () => SR || (SR = R5().make({
        legal, play: doMove, undo: undoMove, evaluate, key, same, result,
        history: s => s.keys.slice(0, -1),
        noisy: s => { const l = legal(s).filter(m => m.caps.length); return l.length ? l : null; },
        order: m => m.caps.length * 1000,
        margin: 150, depth: {facile: 1, moyen: 4, difficile: 6}, ms: {facile: 120, moyen: 450, difficile: 1100},
    }));
    const bestMove = (s, o = {}) => search().bestMove(clone(s), o).move;

    const API = {S, N, rc, at, dirs, create, clone, key, count, legal, same, dest, play, result, evaluate, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_ALQUERQUE = API;
})(typeof window !== 'undefined' ? window : globalThis);
