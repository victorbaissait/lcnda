/* LCNDA — 🦊 Le renard et les poules : le moteur (sans écran). Testé dans Node (tests/test-jeux-autrefois.js).
 * Le plateau en croix de 33 trous (celui du solitaire) : cases (r, c) d'une grille 7 × 7 où r ou c vaut 2, 3 ou 4 ; on avance le long des lignes
 * (droites, et en option aussi les diagonales, sur les cases où r + c est pair, comme sur les vieux plateaux).
 *  - Camp 0 : les 13 poules, en bas ; elles commencent. Une poule avance d'un pas vers le haut ou de côté, jamais en arrière ; elle ne saute pas.
 *  - Camp 1 : le renard, au milieu du plateau (juste sous le poulailler). Il va d'un pas dans tous les sens, ou il prend une poule en sautant par-dessus (case libre derrière),
 *    plusieurs fois de suite s'il le peut (il peut aussi s'arrêter). Prendre n'est pas obligé.
 *  - Les poules gagnent si le renard ne peut plus bouger, ou si elles remplissent les 9 cases du poulailler (le bras du haut et le carré
 *    sous lui). Le renard gagne quand il ne reste que 8 poules ou moins (elles ne peuvent plus remplir le poulailler). Qui ne peut plus
 *    bouger a perdu. 60 coups sans prise ni poule qui monte : partie nulle.
 * Un coup : {from, path: [cases d'arrivée…], caps: [poules prises…]}.
 * État : {b: [49 : '' | 'P' | 'R' | '#' (hors du plateau)], turn, diag, over, winner, reason, quiet, ply, keys}.
 */
(function (root) {
    'use strict';
    const S = 7, N = 49, DRAW = 60, MIN = 9;
    const R5 = () => root.LCNDA_P5_RECHERCHE || (typeof require === 'function' ? require('./app-jeu-plateau5-recherche.js') : null);
    const rc = i => [Math.floor(i / S), i % S];
    const on = (r, c) => r >= 0 && r < S && c >= 0 && c < S && ((r >= 2 && r <= 4) || (c >= 2 && c <= 4));
    const at = (r, c) => (on(r, c) ? r * S + c : -1);
    const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    const COOP = []; for (let r = 0; r <= 2; r++) for (let c = 2; c <= 4; c++) COOP.push(r * S + c);
    /** les directions depuis une case (les diagonales seulement là où les vieux plateaux les tracent) */
    const dirs = (s, i) => { const [r, c] = rc(i); return s.diag && (r + c) % 2 === 0 ? ORTH.concat(DIAG) : ORTH; };
    function create(o = {}) {
        const b = Array(N).fill('#');
        for (let i = 0; i < N; i++) { const [r, c] = rc(i); if (on(r, c)) b[i] = ''; }
        for (let c = 0; c < S; c++) b[at(4, c)] = 'P';
        for (let r = 5; r < S; r++) for (let c = 2; c <= 4; c++) b[at(r, c)] = 'P';
        b[at(2, 3)] = 'R';
        const s = {b, turn: 0, diag: !!o.diag, over: false, winner: -1, reason: '', quiet: 0, ply: 0, keys: []};
        s.keys.push(key(s));
        return s;
    }
    const clone = s => ({...s, b: s.b.slice(), keys: s.keys.slice()});
    const key = s => s.b.join(',') + s.turn;
    const fox = s => s.b.indexOf('R');
    const geese = s => s.b.reduce((n, v) => n + (v === 'P'), 0);
    /** les sauts du renard depuis une case (chaque début de chaîne est un coup permis) */
    function jumps(s, from, start, path, caps, out) {
        for (const [dr, dc] of dirs(s, from)) {
            const [r, c] = rc(from), o = at(r + dr, c + dc), to = at(r + 2 * dr, c + 2 * dc);
            if (o < 0 || to < 0 || s.b[o] !== 'P' || caps.includes(o) || (s.b[to] && to !== start)) continue;
            if (path.includes(to)) continue;
            const m = {from: start, path: [...path, to], caps: [...caps, o]};
            out.push(m); jumps(s, to, start, m.path, m.caps, out);
        }
        return out;
    }
    function legal(s) {
        if (s.over) return [];
        const out = [];
        if (s.turn === 1) {
            const f = fox(s); if (f < 0) return out;
            const [r, c] = rc(f);
            for (const [dr, dc] of dirs(s, f)) { const to = at(r + dr, c + dc); if (to >= 0 && !s.b[to]) out.push({from: f, path: [to], caps: []}); }
            jumps(s, f, f, [], [], out);
        } else {
            for (let i = 0; i < N; i++) {
                if (s.b[i] !== 'P') continue;
                const [r, c] = rc(i);
                for (const [dr, dc] of dirs(s, i)) { if (dr > 0) continue; const to = at(r + dr, c + dc); if (to >= 0 && !s.b[to]) out.push({from: i, path: [to], caps: []}); }
            }
        }
        return out;
    }
    const same = (a, b) => a.from === b.from && a.path.length === b.path.length && a.path.every((x, k) => x === b.path[k]);
    const dest = m => m.path[m.path.length - 1];
    function doMove(s, m) {
        const p = s.b[m.from], to = dest(m), u = {quiet: s.quiet, over: s.over, winner: s.winner, reason: s.reason};
        s.b[m.from] = ''; s.b[to] = p; m.caps.forEach(i => { s.b[i] = ''; });
        s.quiet = m.caps.length || (p === 'P' && rc(to)[0] < rc(m.from)[0]) ? 0 : s.quiet + 1;
        s.turn = 1 - s.turn;
        return u;
    }
    function undoMove(s, m, u) {
        s.turn = 1 - s.turn; const to = dest(m), p = s.b[to];
        s.b[to] = ''; s.b[m.from] = p; m.caps.forEach(i => { s.b[i] = 'P'; });
        Object.assign(s, u);
    }
    /** la fin de partie, hors « plus de coup » : {winner, reason} ou null */
    function result(s) {
        if (geese(s) < MIN) return {winner: 1, reason: 'mange'};
        if (COOP.every(i => s.b[i] === 'P')) return {winner: 0, reason: 'poulailler'};
        if (s.quiet >= DRAW) return {winner: -1, reason: 'calme'};
        return null;
    }
    /** jouer un coup {from, path} : rend le coup complet ou null */
    function play(s, mv) {
        if (s.over || !mv) return null;
        const m = legal(s).find(x => same(x, mv)); if (!m) return null;
        doMove(s, m); s.ply++; s.keys.push(key(s));
        const r = result(s);
        if (r) { s.over = true; s.winner = r.winner; s.reason = r.reason; }
        else if (!legal(s).length) { s.over = true; s.winner = 1 - s.turn; s.reason = s.turn === 1 ? 'enferme' : 'bloquees'; }
        else if (s.keys.filter(k => k === s.keys[s.keys.length - 1]).length >= 3) { s.over = true; s.winner = -1; s.reason = 'repetition'; }
        return m;
    }

    /* ═════ L'ordinateur ═════ */
    /** l'évaluation, du point de vue des poules, puis du camp qui a le trait */
    function evaluate(s) {
        const f = fox(s); let v = geese(s) * 120;
        // le renard : ses cases libres autour, ses prises possibles
        const [fr, fc] = rc(f); let free = 0, threat = 0;
        for (const [dr, dc] of dirs(s, f)) {
            const n = at(fr + dr, fc + dc); if (n < 0) continue;
            if (!s.b[n]) free++;
            else if (s.b[n] === 'P') { const t = at(fr + 2 * dr, fc + 2 * dc); if (t >= 0 && !s.b[t]) threat++; }
        }
        v -= free * 14 + threat * (s.turn === 1 ? 70 : 25);
        for (let i = 0; i < N; i++) {
            if (s.b[i] !== 'P') continue;
            const [r, c] = rc(i);
            v += (6 - r) * 4 + (COOP.includes(i) ? 12 : 0);
            // une poule protégée (une autre derrière elle ou le bord) ne se fait pas prendre
            const below = at(r + 1, c); if (below < 0 || s.b[below] === 'P') v += 6;
            const sides = [at(r, c - 1), at(r, c + 1)]; if (sides.some(x => x < 0 || s.b[x] === 'P')) v += 3;
        }
        return s.turn === 0 ? v : -v;
    }
    let SR = null;
    const search = () => SR || (SR = R5().make({
        legal, play: doMove, undo: undoMove, evaluate, key, same, result: s => result(s),
        history: s => s.keys.slice(0, -1),
        noisy: s => (s.turn === 1 ? legal(s).filter(m => m.caps.length) : null),
        order: m => m.caps.length * 1000 - rc(dest(m))[0],
        margin: 200, depth: {facile: 1, moyen: 4, difficile: 7}, ms: {facile: 120, moyen: 450, difficile: 1100},
    }));
    /** le coup de l'ordinateur : un coup de legal() */
    const bestMove = (s, o = {}) => search().bestMove(clone(s), o).move;

    const API = {S, N, MIN, COOP, rc, at, on, dirs, create, clone, key, fox, geese, legal, same, dest, play, result, evaluate, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_RENARD = API;
})(typeof window !== 'undefined' ? window : globalThis);
