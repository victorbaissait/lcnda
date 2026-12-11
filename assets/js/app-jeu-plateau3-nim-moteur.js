/* LCNDA — 🔥 Nim et Marienbad (tas d'allumettes) : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau3.js).
 * Des tas d'allumettes (Marienbad : 1, 3, 5, 7). Chacun son tour, on prend autant d'allumettes qu'on veut (au moins une) dans UN
 * seul tas — ou au plus 3 si l'on choisit cette règle. Deux façons de finir : « qui prend la dernière perd » (Marienbad) ou
 * « qui prend la dernière gagne » (Nim).
 * État : {heaps: [n…], max: 0 (sans limite) | 3, misere: bool, turn, over, winner, moves: [{h, n, p}]}.
 * L'ordinateur : facile (au hasard), moyen (le bon coup une fois sur deux), difficile (jeu parfait : il gagne à coup sûr dès que la
 * position le permet). Le jeu parfait est calculé exactement (toutes les positions, mémorisées) : il vaut pour chaque règle.
 */
(function (root) {
    'use strict';
    const PRESETS = {marienbad: [1, 3, 5, 7], trois: [3, 4, 5], grand: [2, 4, 6, 8, 9]};
    function create({heaps = PRESETS.marienbad, max = 0, misere = true} = {}) {
        const h = heaps.map(x => Math.max(0, Math.min(15, Math.floor(Number(x) || 0)))).filter(x => x > 0).slice(0, 6);
        return {heaps: h.length ? h : PRESETS.marienbad.slice(), start: h.length ? h.slice() : PRESETS.marienbad.slice(), max: Number(max) === 3 ? 3 : 0, misere: !!misere, turn: 0, over: false, winner: -1, moves: []};
    }
    /** des tas au hasard (3 à 5 tas de 1 à 9) */
    function randomHeaps(rand = Math.random) { const n = 3 + Math.floor(rand() * 3); return Array.from({length: n}, () => 1 + Math.floor(rand() * 9)); }
    const clone = s => ({...s, heaps: s.heaps.slice(), start: s.start.slice(), moves: s.moves.slice()});
    const total = s => s.heaps.reduce((a, b) => a + b, 0);
    function legal(s) {
        if (s.over) return [];
        const out = [];
        s.heaps.forEach((v, h) => { const lim = s.max ? Math.min(s.max, v) : v; for (let n = 1; n <= lim; n++) out.push({h, n}); });
        return out;
    }
    function play(s, {h, n}) {
        if (s.over || !(s.heaps[h] >= n) || n < 1 || (s.max && n > s.max)) return false;
        s.heaps[h] -= n; s.moves.push({h, n, p: s.turn});
        if (!total(s)) { s.over = true; s.winner = s.misere ? 1 - s.turn : s.turn; return true; }
        s.turn = 1 - s.turn;
        return true;
    }
    /* ═════ Jeu parfait ═════ */
    const memo = new Map();
    /** vrai si le joueur qui doit jouer dans cette position gagne en jouant bien */
    function wins(heaps, max, misere) {
        const key = `${max}${misere ? 'm' : 'n'}:${heaps.slice().sort((a, b) => a - b).filter(Boolean).join(',')}`;
        if (memo.has(key)) return memo.get(key);
        let res = false;
        if (!heaps.some(Boolean)) res = misere; // plus rien : en « qui prend la dernière perd », l'autre vient de perdre : celui qui devrait jouer a gagné
        else {
            for (let h = 0; h < heaps.length && !res; h++) {
                const lim = max ? Math.min(max, heaps[h]) : heaps[h];
                for (let n = 1; n <= lim; n++) { const t = heaps.slice(); t[h] -= n; if (!wins(t, max, misere)) { res = true; break; } }
            }
        }
        if (memo.size > 200000) memo.clear();
        memo.set(key, res);
        return res;
    }
    /** les coups gagnants (vide si la position est perdue) */
    function winningMoves(s) { return legal(s).filter(m => { const t = s.heaps.slice(); t[m.h] -= m.n; return !wins(t, s.max, s.misere); }); }
    function bestMove(s, {level = 'moyen', rand = Math.random} = {}) {
        const all = legal(s); if (!all.length) return null;
        const pick = l => l[Math.floor(rand() * l.length)];
        if (level === 'facile') return pick(all);
        if (level === 'moyen' && rand() < 0.5) return pick(all);
        const good = winningMoves(s);
        if (good.length) return pick(good);
        // position perdue : on prend peu, pour laisser à l'autre le temps de se tromper
        return pick(all.filter(m => m.n === 1));
    }
    const API = {PRESETS, create, randomHeaps, clone, legal, play, total, wins, winningMoves, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_NIM = API;
})(typeof window !== 'undefined' ? window : globalThis);
