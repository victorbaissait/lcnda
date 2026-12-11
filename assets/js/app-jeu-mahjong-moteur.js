/* LCNDA — 🀄 Le mahjong des ancêtres (mahjong solitaire) : le moteur (sans écran). Testé dans Node (tests/test-jeux-reflexion.js).
 * Des tuiles empilées en plusieurs étages. On retire deux tuiles pareilles (la même personne, le même lieu, le même dessin)
 * si toutes deux sont « libres » : rien posé dessus, et au moins un côté (gauche ou droite) libre. On gagne quand tout est retiré.
 * Les positions sont en demi-tuiles : une tuile en (x, y, z) couvre x…x+2 et y…y+2 de l'étage z (un étage au-dessus peut
 * être décalé d'une demi-tuile). La donne est toujours faisable : on la construit à l'envers (on retire deux tuiles libres au
 * hasard dans la disposition pleine, et ces deux-là reçoivent la même face), de même pour « 🔀 Mélanger ».
 */
(function (root) {
    'use strict';
    /** les dispositions : chacune une liste de [x, y, z] (nombre pair de tuiles) */
    function rect(out, x0, y0, w, h, z) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out.push([x0 + i * 2, y0 + j * 2, z]); }
    function rows(out, widths, x0, y0, z, maxW) { widths.forEach((w, j) => { for (let i = 0; i < w; i++) out.push([x0 + (maxW - w) + i * 2, y0 + j * 2, z]); }); }
    const LAYOUTS = {
        // 🐢 la tortue (simplifiée) : une carapace de 6 rangées, trois étages qui montent, une tête et une queue au milieu des côtés
        tortue: (() => { const o = []; rows(o, [8, 10, 10, 10, 10, 8], 2, 0, 0, 10); rect(o, 6, 2, 6, 4, 1); rect(o, 8, 4, 4, 2, 2); o.push([11, 5, 3]); o.push([0, 5, 0]); o.push([-2, 5, 0]); o.push([22, 5, 0]); return o; })(),
        // 🔺 la pyramide : 6 × 6, 4 × 4, 2 × 2
        pyramide: (() => { const o = []; rect(o, 0, 0, 6, 6, 0); rect(o, 2, 2, 4, 4, 1); rect(o, 4, 4, 2, 2, 2); return o; })(),
        // 🌉 le pont : un long tablier entre deux piles de trois étages
        pont: (() => { const o = []; rect(o, 0, 0, 12, 3, 0); rect(o, 0, 0, 2, 3, 1); rect(o, 20, 0, 2, 3, 1); rect(o, 0, 1, 2, 2, 2); rect(o, 20, 1, 2, 2, 2); o.push([1, 2, 3]); o.push([21, 2, 3]); rect(o, 8, 1, 4, 2, 1); return o; })(),
    };
    /** les positions d'une disposition, recalées pour commencer à 0 */
    function layout(key) {
        const l = LAYOUTS[key] || LAYOUTS.tortue, minX = Math.min(...l.map(p => p[0])), minY = Math.min(...l.map(p => p[1]));
        return l.map(([x, y, z]) => ({x: x - minX, y: y - minY, z}));
    }
    const over = (a, b) => Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2;
    /** est-ce que la tuile i est libre parmi celles qui restent (alive : tableau de booléens) */
    function isFree(tiles, alive, i) {
        const t = tiles[i]; let left = false, right = false;
        for (let j = 0; j < tiles.length; j++) {
            if (j === i || !alive[j]) continue; const u = tiles[j];
            if (u.z === t.z + 1 && over(t, u)) return false;
            if (u.z === t.z && Math.abs(u.y - t.y) < 2) { if (u.x === t.x - 2) left = true; if (u.x === t.x + 2) right = true; }
        }
        return !(left && right);
    }
    const freeList = (tiles, alive) => tiles.map((_, i) => i).filter(i => alive[i] && isFree(tiles, alive, i));
    /**
     * donner des faces faisables : idx (les cases à remplir), pairs (une face par paire, autant que idx.length / 2).
     * Rend un tableau face par case, ou null si on n'y arrive pas (rare : on réessaie).
     */
    function dealOnto(tiles, idx, pairs, rand) {
        for (let attempt = 0; attempt < 60; attempt++) {
            const alive = tiles.map((_, i) => idx.includes(i)), order = [];
            let ok = true;
            for (let k = 0; k < idx.length / 2; k++) {
                const free = freeList(tiles, alive);
                if (free.length < 2) { ok = false; break; }
                // on préfère retirer en haut d'abord (moins de culs-de-sac)
                const zMax = Math.max(...free.map(i => tiles[i].z)), hi = rand() < 0.7 ? free.filter(i => tiles[i].z === zMax) : free;
                const pool = hi.length >= 2 ? hi : free;
                const a = pool[Math.floor(rand() * pool.length)]; let b;
                do { b = free[Math.floor(rand() * free.length)]; } while (b === a);
                alive[a] = false; alive[b] = false; order.push([a, b]);
            }
            if (!ok) continue;
            const faces = Array(tiles.length).fill(null), mixed = shuffle(pairs.slice(), rand);
            order.forEach(([a, b], k) => { faces[a] = mixed[k]; faces[b] = mixed[k]; });
            faces.order = order;
            return faces;
        }
        return null;
    }
    function shuffle(a, rand) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
    /**
     * une nouvelle partie. nFaces : le nombre de faces différentes disponibles (0 … nFaces-1) ; chaque face sert à 2 paires
     * (4 tuiles) quand il y en a peu, à une seule paire quand il y en a beaucoup. Rend {layout, tiles: [{x, y, z, f}], alive, solution: [[a, b], …]}
     * (solution : un ordre gagnant, celui de la construction).
     */
    function create(key, nFaces, rand = Math.random) {
        const pos = layout(key), nPairs = pos.length / 2, pairs = [];
        const per = nFaces >= nPairs ? 1 : 2;
        for (let k = 0; pairs.length < nPairs; k++) pairs.push(k % Math.max(1, Math.min(nFaces, Math.ceil(nPairs / per))));
        const tiles = pos.map(p => ({...p, f: -1})), idx = tiles.map((_, i) => i);
        const faces = dealOnto(tiles, idx, pairs, rand); if (!faces) throw new Error('donne impossible');
        faces.forEach((f, i) => { tiles[i].f = f; });
        return {layout: LAYOUTS[key] ? key : 'tortue', tiles, alive: tiles.map(() => true), solution: faces.order};
    }
    const left = s => s.alive.filter(Boolean).length;
    /** retirer deux tuiles : il faut qu'elles soient libres, différentes, de même face */
    function canPair(s, a, b) { return a !== b && s.alive[a] && s.alive[b] && s.tiles[a].f === s.tiles[b].f && isFree(s.tiles, s.alive, a) && isFree(s.tiles, s.alive, b); }
    function pair(s, a, b) { if (!canPair(s, a, b)) return false; s.alive[a] = false; s.alive[b] = false; return true; }
    /** toutes les paires jouables maintenant : [[a, b], …] */
    function moves(s) {
        const free = freeList(s.tiles, s.alive), out = [];
        for (let i = 0; i < free.length; i++) for (let j = i + 1; j < free.length; j++) if (s.tiles[free[i]].f === s.tiles[free[j]].f) out.push([free[i], free[j]]);
        return out;
    }
    /** une paire conseillée : celle qui libère le plus de tuiles (et, à égalité, la plus haute) */
    function hint(s) {
        const ms = moves(s); if (!ms.length) return null;
        // d'abord la suite gagnante de la donne (tant qu'elle tient), sinon la paire qui libère le plus
        for (const [a, b] of s.solution || []) if (s.alive[a] && s.alive[b] && canPair(s, a, b)) return [a, b];
        let best = null;
        for (const [a, b] of ms) {
            const al = s.alive.slice(); al[a] = false; al[b] = false;
            const v = freeList(s.tiles, al).length * 2 + s.tiles[a].z + s.tiles[b].z + (moves({tiles: s.tiles, alive: al}).length ? 3 : 0);
            if (!best || v > best.v) best = {v, a, b};
        }
        return [best.a, best.b];
    }
    /** 🔀 mélanger ce qui reste en gardant une suite faisable ; rend {faces, solution} d'avant (pour ↶), ou null */
    function reshuffle(s, rand = Math.random) {
        const idx = s.alive.map((v, i) => (v ? i : -1)).filter(i => i >= 0), before = {faces: s.tiles.map(t => t.f), solution: s.solution || null};
        const counts = new Map(); idx.forEach(i => counts.set(s.tiles[i].f, (counts.get(s.tiles[i].f) || 0) + 1));
        const pairs = []; counts.forEach((n, f) => { for (let k = 0; k < n / 2; k++) pairs.push(f); });
        const faces = dealOnto(s.tiles, idx, pairs, rand); if (!faces) return null;
        idx.forEach(i => { s.tiles[i].f = faces[i]; }); s.solution = faces.order;
        return before;
    }
    /** est-ce que la partie peut encore être gagnée en jouant parfaitement ? (petite recherche, pour les tests et le message « bloqué ») */
    function solvable(s, budget = 20000) {
        let n = 0; const seen = new Set();
        const rec = alive => {
            if (++n > budget) return null; if (!alive.some(Boolean)) return true;
            const key = alive.map(v => (v ? 1 : 0)).join(''); if (seen.has(key)) return false; seen.add(key);
            const ms = moves({tiles: s.tiles, alive});
            for (const [a, b] of ms) { const al = alive.slice(); al[a] = false; al[b] = false; const r = rec(al); if (r !== false) return r; }
            return false;
        };
        return rec(s.alive.slice());
    }
    const API = {LAYOUTS, layout, isFree, freeList, dealOnto, create, left, canPair, pair, moves, hint, reshuffle, solvable};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_MAHJONG = API;
})(typeof window !== 'undefined' ? window : globalThis);
