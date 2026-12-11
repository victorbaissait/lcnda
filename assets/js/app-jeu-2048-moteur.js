/* LCNDA — 🔢 Le 2048 des générations : le moteur (sans écran). Testé dans Node (tests/test-jeux-reflexion.js).
 * Une grille de 4 × 4 à 6 × 6. Chaque tuile est une génération (niveau 1 = un enfant, 2 = un parent, 3 = un grand-parent…) :
 * on fait glisser toutes les tuiles d'un côté ; deux tuiles de même niveau qui se touchent fusionnent en une tuile du niveau
 * au-dessus (deux enfants → un parent…), comme 2 + 2 = 4 au 2048 (la valeur d'un niveau k est 2^k). Après chaque coup,
 * une nouvelle tuile apparaît (niveau 1, parfois 2). But : atteindre le niveau « ancêtre » (11 = 2048 par défaut).
 * L'état est un objet JSON simple (gardé tel quel dans la partie) : {n, cells: [niveau ou 0], score, moves, top, won, target}.
 */
(function (root) {
    'use strict';
    const DIRS = ['left', 'right', 'up', 'down'];
    const value = level => (level > 0 ? 2 ** level : 0);
    /** les cases vides */
    const empties = s => s.cells.reduce((a, v, i) => { if (!v) a.push(i); return a; }, []);
    /** poser une tuile au hasard (90 % niveau 1, 10 % niveau 2) ; rend la case, ou -1 si la grille est pleine */
    function spawn(s, rand = Math.random) {
        const e = empties(s); if (!e.length) return -1;
        const i = e[Math.floor(rand() * e.length)];
        s.cells[i] = rand() < 0.9 ? 1 : 2; s.top = Math.max(s.top || 0, s.cells[i]);
        return i;
    }
    /** une nouvelle partie : n × n, deux tuiles posées */
    function create(n = 4, rand = Math.random, target = 11) {
        n = Math.max(3, Math.min(8, Number(n) || 4));
        const s = {n, cells: Array(n * n).fill(0), score: 0, moves: 0, top: 0, won: false, target: Math.max(3, Math.min(16, Number(target) || 11))};
        spawn(s, rand); spawn(s, rand);
        return s;
    }
    const clone = s => ({...s, cells: s.cells.slice()});
    /** les lignes de la grille dans l'ordre où elles glissent (la 1re case de chaque ligne est celle vers laquelle on pousse) */
    function lines(n, dir) {
        const out = [];
        for (let a = 0; a < n; a++) {
            const l = [];
            for (let b = 0; b < n; b++) {
                if (dir === 'left') l.push(a * n + b);
                else if (dir === 'right') l.push(a * n + (n - 1 - b));
                else if (dir === 'up') l.push(b * n + a);
                else l.push((n - 1 - b) * n + a);
            }
            out.push(l);
        }
        return out;
    }
    /** faire glisser une ligne de niveaux : {out, gained, merged: [positions dans out], from: [d'où vient chaque tuile]} */
    function slide(line) {
        const tiles = line.map((v, i) => [v, i]).filter(([v]) => v), out = Array(line.length).fill(0), from = Array(line.length).fill(null), merged = [];
        let gained = 0, k = 0;
        for (let i = 0; i < tiles.length; i++) {
            const [v, at] = tiles[i];
            if (i + 1 < tiles.length && tiles[i + 1][0] === v) { out[k] = v + 1; gained += value(v + 1); from[k] = [at, tiles[i + 1][1]]; merged.push(k); i++; }
            else { out[k] = v; from[k] = [at]; }
            k++;
        }
        return {out, gained, merged, from};
    }
    /**
     * jouer un coup ('left' | 'right' | 'up' | 'down'). Rend {moved, gained, merged: [cases], spawned, moves: [[de, vers]], won, over}
     * (moved false : rien n'a bougé, la grille reste telle quelle et aucune tuile n'apparaît)
     */
    function move(s, dir, rand = Math.random) {
        if (!DIRS.includes(dir)) return {moved: false};
        let moved = false, gained = 0; const merged = [], moves = [], next = s.cells.slice();
        for (const l of lines(s.n, dir)) {
            const r = slide(l.map(i => s.cells[i]));
            r.out.forEach((v, k) => { if (next[l[k]] !== v) moved = true; next[l[k]] = v; if (r.from[k]) r.from[k].forEach(src => { if (l[src] !== l[k]) moves.push([l[src], l[k]]); }); });
            r.merged.forEach(k => merged.push(l[k]));
            gained += r.gained;
        }
        if (!moved) return {moved: false};
        s.cells = next; s.score += gained; s.moves++;
        s.top = Math.max(0, ...s.cells);
        const wasWon = s.won; if (s.top >= s.target) s.won = true;
        const spawned = spawn(s, rand);
        return {moved: true, gained, merged, moves, spawned, won: s.won && !wasWon, over: !canMove(s)};
    }
    /** encore un coup possible ? */
    function canMove(s) {
        const n = s.n, c = s.cells;
        for (let i = 0; i < n * n; i++) {
            if (!c[i]) return true;
            if (i % n < n - 1 && c[i] === c[i + 1]) return true;
            if (i + n < n * n && c[i] === c[i + n]) return true;
        }
        return false;
    }
    /** les directions qui font bouger quelque chose */
    const validDirs = s => DIRS.filter(d => move(clone(s), d, () => 0).moved);
    /** un conseil : la direction qui garde le plus de cases vides et la plus grosse tuile dans un coin (une recherche à 2 coups) */
    function evaluate(s) {
        const n = s.n, c = s.cells; let e = 0, mono = 0, smooth = 0;
        for (let i = 0; i < n * n; i++) {
            if (!c[i]) { e++; continue; }
            if (i % n < n - 1 && c[i + 1]) { smooth -= Math.abs(c[i] - c[i + 1]); mono += c[i] >= c[i + 1] ? 1 : -1; }
            if (i + n < n * n && c[i + n]) { smooth -= Math.abs(c[i] - c[i + n]); mono += c[i] >= c[i + n] ? 1 : -1; }
        }
        const top = Math.max(...c), corner = [0, n - 1, n * (n - 1), n * n - 1].some(i => c[i] === top) ? top * 2 : 0;
        return e * 2.7 + smooth * 0.3 + Math.abs(mono) * 0.4 + corner + s.score / 400;
    }
    function bestDir(s) {
        let best = null;
        for (const d of DIRS) {
            const a = clone(s), r = move(a, d, () => 0.999); if (!r.moved) continue;
            // la tuile posée au hasard : on prend la moyenne de quelques cases vides
            let v = evaluate(a) + r.gained / 50;
            const follow = DIRS.map(d2 => { const b = clone(a), q = move(b, d2, () => 0.5); return q.moved ? evaluate(b) + q.gained / 60 : -Infinity; });
            v += Math.max(...follow) * 0.6;
            if (!best || v > best.v) best = {dir: d, v};
        }
        return best ? best.dir : null;
    }
    const API = {DIRS, value, empties, spawn, create, clone, lines, slide, move, canMove, validDirs, evaluate, bestDir};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_J2048 = API;
})(typeof window !== 'undefined' ? window : globalThis);
