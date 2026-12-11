/* LCNDA — 🎲 Jeux de plateau (5), les jeux d'autrefois : la réflexion de l'ordinateur, commune au 🦊 Renard et les poules, à
 * l'Alquerque et aux Échecs japonais (shogi). Sans écran (testée dans Node : tests/test-jeux-autrefois.js) ; peut tourner dans un Worker.
 * C'est la façon de faire des Échecs et des Échecs chinois (app-jeu-echecs-moteur.js, app-jeu-plateau4-xiangqi-moteur.js), rendue
 * générale : alpha-bêta (négamax), recherche des coups « bruyants » (prises) au calme, ordre des coups, approfondissement progressif
 * borné en temps, positions déjà vues comptées nulles ; le niveau facile se trompe souvent.
 *
 * window.LCNDA_P5_RECHERCHE = {make(G)} ; G (le jeu) donne :
 *   legal(s) → coups ; play(s, m) → u (de quoi défaire) ; undo(s, m, u) ; evaluate(s) (du point de vue du camp qui a le trait) ;
 *   key(s) (la position, pour les répétitions) ; result(s) → null | {winner: camp | -1} (une fin de partie autre que « plus de coup ») ;
 *   noisy(s) → coups à regarder au calme (prises) ou null ; order(m) → nombre (les plus gros d'abord) ; margin (l'erreur tolérée au facile) ;
 *   depth {facile, moyen, difficile} ; ms {facile, moyen, difficile}.
 * Celui qui n'a plus de coup a perdu.
 */
(function (root) {
    'use strict';
    const MATE = 100000;
    function make(G) {
        const DEPTH = G.depth || {facile: 1, moyen: 3, difficile: 5}, MS = G.ms || {facile: 150, moyen: 500, difficile: 1300};
        /** le coup de l'ordinateur : {move, score, depth} ; o.level, o.ms, o.depth (profondeur fixée : même résultat sur toute machine), o.rand */
        function bestMove(s, o = {}) {
            const level = o.level || 'moyen', rand = o.rand || Math.random;
            const all = G.legal(s); if (!all.length) return {move: null, score: -MATE, depth: 0};
            if (all.length === 1) return {move: all[0], score: 0, depth: 0};
            const maxDepth = o.depth || DEPTH[level] || 3, limit = o.ms ?? MS[level] ?? 600;
            const t0 = Date.now(); let nodes = 0, stop = false;
            const seen = new Map(); (G.history ? G.history(s) : []).forEach(k => seen.set(k, (seen.get(k) || 0) + 1));
            const tick = () => { if ((++nodes & 511) === 0 && Date.now() - t0 > limit) stop = true; };
            const ordered = (list, best) => list.map(m => [(best && G.same(m, best) ? 1e9 : 0) + (G.order ? G.order(m) : 0), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
            const end = (ply) => { const r = G.result ? G.result(s) : null; if (!r) return null; return r.winner < 0 ? 0 : r.winner === s.turn ? MATE - ply : -MATE + ply; };
            function quiet(alpha, beta, qd, ply) {
                tick(); const e = end(ply); if (e != null) return e;
                const stand = G.evaluate(s);
                if (stand >= beta) return beta; if (alpha < stand) alpha = stand; if (qd > 5 || stop) return alpha;
                const list = G.noisy ? G.noisy(s) : null; if (!list) return alpha;
                for (const m of ordered(list)) {
                    const u = G.play(s, m); const v = -quiet(-beta, -alpha, qd + 1, ply + 1); G.undo(s, m, u);
                    if (v >= beta) return beta; if (v > alpha) alpha = v;
                }
                return alpha;
            }
            function search(depth, alpha, beta, ply) {
                tick(); if (stop) return 0;
                const e = end(ply); if (e != null) return e;
                const k = G.key(s); if ((seen.get(k) || 0) >= 1) return 0; // une position déjà vue : comptée nulle (on ne tourne pas en rond)
                if (depth <= 0) return quiet(alpha, beta, 0, ply);
                const list = G.legal(s); if (!list.length) return -MATE + ply; // plus de coup : perdu
                seen.set(k, 1); let best = -Infinity;
                for (const m of ordered(list)) {
                    const u = G.play(s, m); const v = -search(depth - 1, -beta, -alpha, ply + 1); G.undo(s, m, u);
                    if (stop) break;
                    if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
                }
                seen.delete(k);
                return best;
            }
            let bestM = all[0], bestScore = -Infinity, reached = 0;
            const k0 = G.key(s);
            for (let d = 1; d <= maxDepth; d++) {
                let curBest = null, curScore = -Infinity, alpha = -Infinity; const scored = [];
                seen.set(k0, (seen.get(k0) || 0) + 1);
                for (const m of ordered(all, bestM)) {
                    const u = G.play(s, m); const v = -search(d - 1, -Infinity, -alpha, 1); G.undo(s, m, u);
                    if (stop) break;
                    scored.push([v, m]); if (v > curScore) { curScore = v; curBest = m; } if (v > alpha) alpha = v;
                }
                seen.set(k0, seen.get(k0) - 1);
                if (stop && !curBest) break;
                if (curBest && (!stop || curScore >= bestScore)) { bestM = curBest; bestScore = curScore; reached = d; }
                if (level === 'facile' && scored.length) { // le niveau facile se trompe souvent
                    const ok = scored.filter(([v]) => v >= curScore - (G.margin || 250)); bestM = ok[Math.floor(rand() * ok.length)][1];
                    if (rand() < 0.3) bestM = all[Math.floor(rand() * all.length)];
                    break;
                }
                if (stop || Math.abs(curScore) > MATE - 1000) break;
            }
            return {move: bestM, score: bestScore, depth: reached};
        }
        return {bestMove, MATE};
    }
    const API = {make, MATE};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_P5_RECHERCHE = API;
})(typeof window !== 'undefined' ? window : globalThis);
