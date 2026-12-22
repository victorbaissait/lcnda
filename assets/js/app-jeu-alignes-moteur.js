/* LCNDA — 💎 Trois pareils en ligne : le moteur, sans écran (testé dans Node : tests/test-jeux-logique-petits.js ; écran : app-jeu-alignes.js).
 * On échange deux objets voisins (haut, bas, gauche, droite) ; l'échange ne compte que s'il aligne au moins trois objets pareils.
 * Les objets alignés partent, ceux du dessus tombent, de nouveaux arrivent par le haut ; de nouveaux alignements partent à leur tour (cascades).
 *  - 4 alignés : l'objet échangé devient « ✦ brillant » (quand il part, il emporte toute sa ligne ou sa colonne) ;
 *  - 5 alignés : il devient une « 🌟 étoile » (échangée avec un objet, elle emporte tous les objets de cette sorte).
 * Il reste toujours au moins un échange possible : sinon la grille est remélangée (mêmes objets, sans alignement tout fait).
 * Le hasard est gardé dans la partie (s.rnd) : une partie reprise continue pareil. Rien de l'arbre ici.
 * La partie : {w, h, kinds, b: [{k (sorte), x: 0|1 brillant ligne|2 brillant colonne|3 étoile}], score, moves, left (coups restants ou −1 zen), rnd}
 * window.LCNDA_ALIGNES = {create, matches, canSwap, swap, moves, best, shuffle, stuck}
 */
(function (root) {
    'use strict';
    const NONE = 0, LINE = 1, COL = 2, STAR = 3;
    /** un hasard à graine qu'on peut garder dans la partie (un seul nombre) */
    const rand = s => { s.rnd = (Math.imul(s.rnd >>> 0, 1103515245) + 12345) >>> 0; return ((s.rnd >>> 8) & 0xffffff) / 0x1000000; };
    const at = (s, r, c) => (r >= 0 && c >= 0 && r < s.h && c < s.w ? s.b[r * s.w + c] : null);
    const kindAt = (s, r, c) => { const x = at(s, r, c); return x && x.x !== STAR ? x.k : -1; };

    /** les alignements : [{cells, dir: 'h'|'v', k}] (3 et plus) */
    function matches(s) {
        const out = [];
        for (let r = 0; r < s.h; r++) for (let c = 0; c < s.w;) { const k = kindAt(s, r, c); let e = c + 1; while (k >= 0 && kindAt(s, r, e) === k) e++; if (k >= 0 && e - c >= 3) out.push({k, dir: 'h', cells: Array.from({length: e - c}, (_, j) => r * s.w + c + j)}); c = Math.max(e, c + 1); }
        for (let c = 0; c < s.w; c++) for (let r = 0; r < s.h;) { const k = kindAt(s, r, c); let e = r + 1; while (k >= 0 && kindAt(s, e, c) === k) e++; if (k >= 0 && e - r >= 3) out.push({k, dir: 'v', cells: Array.from({length: e - r}, (_, j) => (r + j) * s.w + c)}); r = Math.max(e, r + 1); }
        return out;
    }
    const newPiece = s => ({k: Math.floor(rand(s) * s.kinds), x: NONE});
    /** remplir sans alignement tout fait */
    function fillClean(s) {
        for (let i = 0; i < s.w * s.h; i++) {
            const r = Math.floor(i / s.w), c = i % s.w; let p, guard = 0;
            do { p = newPiece(s); guard++; } while (guard < 30 && ((c >= 2 && s.b[i - 1]?.k === p.k && s.b[i - 2]?.k === p.k) || (r >= 2 && s.b[i - s.w]?.k === p.k && s.b[i - 2 * s.w]?.k === p.k)));
            s.b[i] = p;
        }
    }
    const adj = (s, a, b) => (Math.abs(a - b) === s.w) || (Math.abs(a - b) === 1 && Math.floor(a / s.w) === Math.floor(b / s.w));
    /** l'échange fait-il un alignement (ou bouge-t-il une étoile) ? */
    function canSwap(s, a, b) {
        if (!adj(s, a, b) || !s.b[a] || !s.b[b]) return false;
        if (s.b[a].x === STAR || s.b[b].x === STAR) return true;
        [s.b[a], s.b[b]] = [s.b[b], s.b[a]];
        const ok = matches(s).some(m => m.cells.includes(a) || m.cells.includes(b));
        [s.b[a], s.b[b]] = [s.b[b], s.b[a]];
        return ok;
    }
    /** tous les échanges possibles : [[a, b]] */
    function moves(s) { const out = []; for (let i = 0; i < s.w * s.h; i++) for (const j of [i + 1, i + s.w]) if (j < s.w * s.h && adj(s, i, j) && canSwap(s, i, j)) out.push([i, j]); return out; }
    const stuck = s => !moves(s).length;
    /** remélanger (mêmes objets) jusqu'à avoir un échange et aucun alignement tout fait */
    function shuffle(s) {
        const pieces = s.b.slice();
        for (let t = 0; t < 200; t++) {
            for (let i = pieces.length - 1; i > 0; i--) { const j = Math.floor(rand(s) * (i + 1)); [pieces[i], pieces[j]] = [pieces[j], pieces[i]]; }
            s.b = pieces.slice();
            if (!matches(s).length && !stuck(s)) return true;
        }
        fillClean(s); let guard = 0; while (stuck(s) && guard++ < 50) fillClean(s); // très rare : une grille neuve
        return true;
    }
    function create(w = 8, h = 8, kinds = 6, seed = 1, left = 30) {
        const s = {w, h, kinds: Math.max(4, Math.min(8, kinds)), b: Array(w * h).fill(null), score: 0, moves: 0, left, rnd: (Number(seed) >>> 0) || 1, best: 0};
        fillClean(s); let guard = 0; while (stuck(s) && guard++ < 50) fillClean(s);
        return s;
    }
    /** tomber, puis remplir par le haut */
    function gravity(s) {
        for (let c = 0; c < s.w; c++) {
            const col = []; for (let r = s.h - 1; r >= 0; r--) { const p = s.b[r * s.w + c]; if (p) col.push(p); }
            for (let r = s.h - 1, j = 0; r >= 0; r--, j++) s.b[r * s.w + c] = col[j] || newPiece(s);
        }
    }
    /** ce qui part : les cases alignées, et ce qu'emportent les brillants qui partent (en chaîne) */
    function blast(s, cells) {
        const gone = new Set(cells), todo = [...cells];
        while (todo.length) {
            const i = todo.pop(), p = s.b[i]; if (!p) continue; const r = Math.floor(i / s.w), c = i % s.w;
            if (p.x === LINE) for (let k = 0; k < s.w; k++) { const j = r * s.w + k; if (!gone.has(j)) { gone.add(j); todo.push(j); } }
            if (p.x === COL) for (let k = 0; k < s.h; k++) { const j = k * s.w + c; if (!gone.has(j)) { gone.add(j); todo.push(j); } }
        }
        return gone;
    }
    /**
     * Échanger a et b. → null si l'échange ne fait rien ; sinon {steps: [{gone: [cases], board (après chute)}], gained, reshuffled}
     * (les étapes servent à l'animation ; la partie est déjà à jour)
     */
    function swap(s, a, b) {
        if (!canSwap(s, a, b) || s.left === 0) return null;
        const steps = []; let gained = 0, chain = 0;
        // 🌟 l'étoile : tous les objets de la sorte de l'autre
        if (s.b[a].x === STAR || s.b[b].x === STAR) {
            const star = s.b[a].x === STAR ? a : b, other = star === a ? b : a, k = s.b[other].x === STAR ? -1 : s.b[other].k;
            const cells = [star]; s.b.forEach((p, i) => { if (k < 0 || (p.k === k && p.x !== STAR) || i === other) cells.push(i); });
            const gone = blast(s, [...new Set(cells)]); gained += gone.size * 20; gone.forEach(i => { s.b[i] = null; }); gravity(s);
            steps.push({gone: [...gone], board: JSON.parse(JSON.stringify(s.b))}); chain = 1;
        } else [s.b[a], s.b[b]] = [s.b[b], s.b[a]];
        for (let guard = 0; guard < 60; guard++) {
            const ms = matches(s); if (!ms.length) break;
            chain++;
            // un alignement de 4 ou 5 laisse une pièce spéciale : à la case échangée si elle en fait partie, sinon au milieu
            const keep = new Map();
            ms.forEach(m => { if (m.cells.length < 4) return; const spot = m.cells.includes(a) ? a : m.cells.includes(b) ? b : m.cells[Math.floor(m.cells.length / 2)]; keep.set(spot, {k: m.k, x: m.cells.length >= 5 ? STAR : m.dir === 'h' ? COL : LINE}); });
            const gone = blast(s, ms.flatMap(m => m.cells)); keep.forEach((_, i) => gone.delete(i));
            gained += gone.size * 10 * chain;
            gone.forEach(i => { s.b[i] = null; }); keep.forEach((p, i) => { s.b[i] = p; });
            gravity(s); steps.push({gone: [...gone], board: JSON.parse(JSON.stringify(s.b))});
        }
        s.score += gained; s.moves++; if (s.left > 0) s.left--;
        let reshuffled = false; if (s.left !== 0 && stuck(s)) { shuffle(s); reshuffled = true; }
        return {steps, gained, chain, reshuffled};
    }
    /** le meilleur échange tout de suite (le plus d'objets alignés) : pour 💡 */
    function best(s) {
        let top = null, score = -1;
        for (const [a, b] of moves(s)) {
            const t = JSON.parse(JSON.stringify(s)); const r = swap(t, a, b); const v = r ? r.gained : 0;
            if (v > score) { score = v; top = [a, b]; }
        }
        return top;
    }
    const API = {NONE, LINE, COL, STAR, create, matches, canSwap, swap, moves, best, shuffle, stuck, gravity, rand};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_ALIGNES = API;
})(typeof window !== 'undefined' ? window : globalThis);
