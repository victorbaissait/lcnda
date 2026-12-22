/* LCNDA — 🔴 Quatre en ligne fort : l'ordinateur « fort » du ❌ Morpion à règles libres quand la gravité est mise (le « puissance 4 »).
 * Testé dans Node (tests/test-jeux-reflexes-des.js). Le Morpion (app-jeu-morpion.js) garde ses ordinateurs simple et moyen
 * (app-jeu-famille-logique.js : morpionAI) ; celui-ci ne sert qu'à deux joueurs, avec la gravité, pour toutes les tailles de grille.
 *
 * Comment il joue :
 *  - une recherche minimax « alpha-bêta » (negamax), approfondie pas à pas tant qu'il reste du temps (600 ms par défaut), avec une table
 *    des positions déjà vues et les colonnes du milieu essayées d'abord ;
 *  - l'évaluation compte chaque fenêtre de k cases encore jouable : une menace (k − 1 pions et une case vide) vaut beaucoup, surtout si
 *    sa case vide est sur une ligne « paire » ou « impaire » qui l'avantage (la règle de parité du puissance 4) ;
 *  - les ouvertures : la colonne du milieu d'abord, puis les réponses connues pour la grille classique de 6 × 7 ;
 *  - les menaces avant tout : gagner tout de suite, sinon empêcher l'autre de gagner tout de suite, et ne jamais poser un pion
 *    sous la case où l'autre gagnerait.
 * board[r][c] : -1 vide, 0 ou 1 le joueur ; la ligne 0 est en haut (les pions tombent vers la dernière ligne).
 * window.LCNDA_QUATRE = {bestMove(board, me, {k, diag, timeMs, maxDepth}) → [r, c], analyse, …}
 */
(function (root) {
    'use strict';
    const WIN = 1e7;
    /** la géométrie d'une grille : fenêtres de k cases et fenêtres de chaque case (gardées) */
    const GEO = new Map();
    function geo(R, C, k, diag) {
        const key = `${R}x${C}:${k}:${diag ? 1 : 0}`; if (GEO.has(key)) return GEO.get(key);
        const wins = [], byCell = Array.from({length: R * C}, () => []);
        const dirs = diag ? [[0, 1], [1, 0], [1, 1], [1, -1]] : [[0, 1], [1, 0]];
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [dr, dc] of dirs) {
            const er = r + dr * (k - 1), ec = c + dc * (k - 1); if (er < 0 || er >= R || ec < 0 || ec >= C) continue;
            const w = []; for (let i = 0; i < k; i++) w.push((r + dr * i) * C + c + dc * i);
            const id = wins.length; wins.push(w); w.forEach(x => byCell[x].push(id));
        }
        const order = [...Array(C).keys()].sort((a, b) => Math.abs(a - (C - 1) / 2) - Math.abs(b - (C - 1) / 2) || a - b);
        // les clés de Zobrist (deux nombres de 26 bits par case et par joueur)
        let seed = 0x9e3779b9 ^ (R * 131 + C * 7 + k);
        const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >>> 17; seed ^= seed << 5; seed >>>= 0; return seed & 0x3ffffff; };
        const zob = [[], []]; for (let p = 0; p < 2; p++) for (let i = 0; i < R * C; i++) zob[p].push([rnd(), rnd()]);
        const g = {R, C, k, wins, byCell, order, zob};
        GEO.set(key, g); return g;
    }
    function analyse(board, me) {
        const R = board.length, C = board[0].length, cells = new Int8Array(R * C).fill(-1), top = new Int8Array(C).fill(-1);
        for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) cells[r * C + c] = board[r][c] < 0 ? -1 : board[r][c] === me ? 0 : 1;
        for (let c = 0; c < C; c++) { top[c] = -1; for (let r = R - 1; r >= 0; r--) if (cells[r * C + c] < 0) { top[c] = r; break; } }
        return {R, C, cells, top};
    }
    /** le joueur p gagne-t-il avec la case i ? */
    function winsAt(G, cells, i, p) {
        for (const w of G.byCell[i]) { let ok = true; for (const x of G.wins[w]) if (x !== i && cells[x] !== p) { ok = false; break; } if (ok) return true; }
        return false;
    }
    /** l'évaluation pour le joueur 0 (celui qui cherche) */
    function evaluate(G, cells, R) {
        const k = G.k, W = k <= 3 ? [0, 1, 8] : [0, 1, 6, 40, 300, 2000, 8000, 30000, 1e5].slice(0, k);
        let v = 0;
        for (const w of G.wins) {
            let a = 0, b = 0, empty = -1;
            for (const x of w) { const t = cells[x]; if (t === 0) a++; else if (t === 1) b++; else empty = x; }
            if (a && b) continue;
            if (a) { v += W[a] || 0; if (a === k - 1) { const row = Math.floor(empty / G.C); v += (R - row) % 2 === 1 ? 60 : 25; } }
            else if (b) { v -= W[b] || 0; if (b === k - 1) { const row = Math.floor(empty / G.C); v -= (R - row) % 2 === 0 ? 60 : 25; } }
        }
        return v;
    }
    /**
     * le meilleur coup de `me` (0 ou 1) sur une grille avec gravité ; o : {k, diag, timeMs, maxDepth, now}
     * rend [r, c] (ou null si la grille est pleine)
     */
    function bestMove(board, me, o = {}) {
        const k = Math.max(3, Number(o.k) || 4), diag = o.diag !== false, timeMs = Number(o.timeMs) || 600, now = o.now || (() => Date.now());
        const A = analyse(board, me), {R, C, cells, top} = A, G = geo(R, C, k, diag);
        const legal = G.order.filter(c => top[c] >= 0);
        if (!legal.length) return null;
        const at = c => [top[c], c];
        // 1. gagner tout de suite, 2. empêcher l'autre de gagner tout de suite
        for (const c of legal) if (winsAt(G, cells, top[c] * C + c, 0)) return at(c);
        for (const c of legal) if (winsAt(G, cells, top[c] * C + c, 1)) return at(c);
        // 3. les ouvertures (grille classique 6 × 7, aligner 4)
        const filled = cells.reduce((a, x) => a + (x >= 0 ? 1 : 0), 0);
        if (filled === 0) return at(G.order[0]);
        if (R === 6 && C === 7 && k === 4 && diag && filled === 1) return at(3);
        // ne jamais jouer sous la case où l'autre gagnerait (sauf s'il n'y a rien d'autre)
        const safe = legal.filter(c => { const r = top[c]; if (r <= 0) return true; return !winsAt(G, cells, (r - 1) * C + c, 1); });
        const rootMoves = safe.length ? safe : legal;
        if (rootMoves.length === 1) return at(rootMoves[0]);
        // 4. la recherche
        let h1 = 0, h2 = 0;
        for (let i = 0; i < R * C; i++) if (cells[i] >= 0) { h1 ^= G.zob[cells[i]][i][0]; h2 ^= G.zob[cells[i]][i][1]; }
        const TT = new Map(), deadline = now() + timeMs, STOP = {};
        let nodes = 0;
        const empties = R * C - filled;
        function negamax(depth, alpha, beta, p, ply) {
            if ((++nodes & 1023) === 0 && now() > deadline) throw STOP;
            const key = (h1 * 67108864 + h2) * 2 + p, hit = TT.get(key);
            let first = -1;
            if (hit) {
                first = hit.m;
                if (hit.d >= depth) { if (hit.f === 0) return hit.v; if (hit.f === 1 && hit.v >= beta) return hit.v; if (hit.f === -1 && hit.v <= alpha) return hit.v; }
            }
            if (ply >= empties) return 0;
            if (depth === 0) { const e = evaluate(G, cells, R); return p === 0 ? e : -e; }
            // un coup gagnant tout de suite
            for (const c of G.order) { const r = top[c]; if (r >= 0 && winsAt(G, cells, r * C + c, p)) return WIN - ply; }
            const a0 = alpha; let best = -Infinity, bestM = -1;
            const moves = first >= 0 && top[first] >= 0 ? [first, ...G.order.filter(c => c !== first)] : G.order;
            for (const c of moves) {
                const r = top[c]; if (r < 0) continue;
                const i = r * C + c;
                cells[i] = p; top[c] = r - 1; h1 ^= G.zob[p][i][0]; h2 ^= G.zob[p][i][1];
                let v;
                try { v = -negamax(depth - 1, -beta, -alpha, 1 - p, ply + 1); }
                finally { cells[i] = -1; top[c] = r; h1 ^= G.zob[p][i][0]; h2 ^= G.zob[p][i][1]; }
                if (v > best) { best = v; bestM = c; }
                if (v > alpha) alpha = v;
                if (alpha >= beta) break;
            }
            if (bestM < 0) return 0;
            TT.set(key, {d: depth, v: best, f: best <= a0 ? -1 : best >= beta ? 1 : 0, m: bestM});
            if (TT.size > 400000) TT.clear();
            return best;
        }
        let pick = rootMoves[0], depthDone = 0;
        const maxDepth = Math.min(Number(o.maxDepth) || 42, empties);
        for (let d = 1; d <= maxDepth; d++) {
            try {
                let best = -Infinity, bestC = pick, alpha = -Infinity;
                const order = [pick, ...rootMoves.filter(c => c !== pick)];
                for (const c of order) {
                    const r = top[c], i = r * C + c;
                    cells[i] = 0; top[c] = r - 1; h1 ^= G.zob[0][i][0]; h2 ^= G.zob[0][i][1];
                    let v;
                    try { v = -negamax(d - 1, -Infinity, -alpha, 1, 1); }
                    finally { cells[i] = -1; top[c] = r; h1 ^= G.zob[0][i][0]; h2 ^= G.zob[0][i][1]; }
                    if (v > best) { best = v; bestC = c; }
                    if (v > alpha) alpha = v;
                }
                pick = bestC; depthDone = d;
                if (best >= WIN - 100 || best <= -WIN + 100) break; // gain ou perte forcés : inutile de chercher plus loin
            } catch (e) { if (e !== STOP) throw e; break; }
        }
        bestMove.last = {depth: depthDone, nodes};
        return at(pick);
    }
    const API = {bestMove, analyse, evaluate, geo, winsAt};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_QUATRE = API;
})(typeof window !== 'undefined' ? window : globalThis);
