/* LCNDA — 🧮 Sudoku : les variantes « tueur » (cages à somme) et « irrégulier » (zones de formes libres) — le moteur, sans écran.
 * Testé dans Node (tests/test-jeux-logique-petits.js). L'écran est celui du 🧮 Sudoku existant (app-jeu-casse-tete.js), qui choisit
 * la variante ; la partie garde la forme du sudoku classique (app-jeu-casse-tete-moteur.js : {n, bh, bw, sol, given, v, notes}) plus :
 *   - variant : 'tueur' | 'irregulier'
 *   - zone : [numéro de zone] (irrégulier : n zones de n cases d'un seul tenant, à la place des cases épaisses)
 *   - cage : [numéro de cage], cages : [{cells, t}] (tueur : la somme t des chiffres de la cage, jamais deux fois le même chiffre dedans)
 * Repris : la grille pleine du sudoku tueur vient du générateur existant (LCNDA_EXT.L21qb.sudokuCore, déjà repris par le sudoku),
 * le découpage en cages suit celui du ➗ Calcul en cages (app-jeu-casse-tete4b-moteur.js : cages d'un seul tenant qui grandissent au hasard).
 * Chaque grille n'a qu'une solution : un solveur (bits + case la plus contrainte d'abord) le vérifie ; sinon on ajoute un chiffre donné.
 * window.LCNDA_SUDOKU_VAR = {VARIANTS, create, solve, regions, peers, cageSumBad, boxes}
 */
(function (root) {
    'use strict';
    const W = () => (typeof window !== 'undefined' ? window : root);
    const shuffle = (a, R) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    const bits = m => { let k = 0; while (m) { m &= m - 1; k++; } return k; };
    const VARIANTS = ['classique', 'tueur', 'irregulier'];
    const boxDims = n => { const bh = n === 9 ? 3 : 2; return {bh, bw: n / bh}; };
    /** les cases épaisses habituelles, en numéros de zone */
    function boxes(n) { const {bh, bw} = boxDims(n), z = []; for (let i = 0; i < n * n; i++) { const r = Math.floor(i / n), c = i % n; z.push(Math.floor(r / bh) * (n / bw) + Math.floor(c / bw)); } return z; }
    const near = (n, i) => { const r = Math.floor(i / n), c = i % n, o = []; if (r > 0) o.push(i - n); if (r < n - 1) o.push(i + n); if (c > 0) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; };
    /** une zone est-elle d'un seul tenant ? */
    function connected(n, zone, z) {
        const cells = []; zone.forEach((x, i) => { if (x === z) cells.push(i); }); if (!cells.length) return true;
        const seen = new Set([cells[0]]), todo = [cells[0]];
        while (todo.length) { const i = todo.pop(); for (const j of near(n, i)) if (zone[j] === z && !seen.has(j)) { seen.add(j); todo.push(j); } }
        return seen.size === cells.length;
    }
    /** des zones irrégulières : on part des cases épaisses et on échange au hasard deux cases voisines de deux zones (chacune reste d'un seul tenant) */
    function regions(n, R, swaps = n * n * 6) {
        const zone = boxes(n);
        for (let k = 0; k < swaps; k++) {
            const a = Math.floor(R() * n * n), za = zone[a], nb = near(n, a).filter(j => zone[j] !== za); if (!nb.length) continue;
            const zb = zone[nb[Math.floor(R() * nb.length)]];
            // une case b de la zone zb, voisine de la zone za (et différente de a)
            const cand = []; zone.forEach((x, i) => { if (x === zb && near(n, i).some(j => zone[j] === za && j !== a)) cand.push(i); });
            if (!cand.length) continue;
            const b = cand[Math.floor(R() * cand.length)];
            zone[a] = zb; zone[b] = za;
            if (!connected(n, zone, za) || !connected(n, zone, zb)) { zone[a] = za; zone[b] = zb; }
        }
        return zone;
    }
    /** les voisines « même chiffre interdit » d'une case : ligne, colonne, zone (ou case épaisse), cage */
    function peerTable(n, zone, cage) {
        const N = n * n, out = [];
        for (let i = 0; i < N; i++) {
            const r = Math.floor(i / n), c = i % n, s = new Set();
            for (let k = 0; k < n; k++) { s.add(r * n + k); s.add(k * n + c); }
            for (let j = 0; j < N; j++) if (zone[j] === zone[i]) s.add(j);
            if (cage) for (let j = 0; j < N; j++) if (cage[j] === cage[i]) s.add(j);
            s.delete(i); out.push([...s]);
        }
        return out;
    }
    const peers = (s, i) => peerTable(s.n, s.zone || boxes(s.n), s.cage || null)[i];
    /**
     * Compter les solutions (jusqu'à limit). g : [−1 vide, 0…n−1] ; zone ; cages [{cells, t}] (t = somme des chiffres affichés, 1…n).
     * → {count, sol (la première), cut (trop long : on ne sait pas)}
     */
    function solve(n, g0, zone, cages = null, {limit = 2, maxNodes = 300000, R = null} = {}) {
        const N = n * n, full = (1 << n) - 1, g = g0.slice();
        const rowM = Array(n).fill(0), colM = Array(n).fill(0), zM = Array(n).fill(0);
        const cage = cages ? Array(N).fill(-1) : null; if (cages) cages.forEach((cg, k) => cg.cells.forEach(i => { cage[i] = k; }));
        const cgM = cages ? cages.map(() => 0) : null, cgSum = cages ? cages.map(() => 0) : null, cgLeft = cages ? cages.map(cg => cg.cells.length) : null;
        const put = (i, v, on) => { const b = 1 << v, r = Math.floor(i / n), c = i % n; if (on) { rowM[r] |= b; colM[c] |= b; zM[zone[i]] |= b; if (cage) { const k = cage[i]; cgM[k] |= b; cgSum[k] += v + 1; cgLeft[k]--; } } else { rowM[r] &= ~b; colM[c] &= ~b; zM[zone[i]] &= ~b; if (cage) { const k = cage[i]; cgM[k] &= ~b; cgSum[k] -= v + 1; cgLeft[k]++; } } };
        for (let i = 0; i < N; i++) if (g[i] >= 0) { const b = 1 << g[i], r = Math.floor(i / n), c = i % n; if ((rowM[r] | colM[c] | zM[zone[i]] | (cage ? cgM[cage[i]] : 0)) & b) return {count: 0, sol: null, cut: false}; put(i, g[i], true); }
        // les chiffres possibles d'une cage : la somme qui reste doit pouvoir se faire avec des chiffres différents encore libres
        const cageAllow = k => {
            const left = cgLeft[k], rest = cages[k].t - cgSum[k], used = cgM[k]; if (left <= 0) return 0;
            const free = []; for (let v = 0; v < n; v++) if (!(used & (1 << v))) free.push(v + 1);
            let m = 0;
            for (const d of free) {
                const r2 = rest - d; if (left === 1) { if (r2 === 0) m |= 1 << (d - 1); continue; }
                const others = free.filter(x => x !== d); if (others.length < left - 1) continue;
                let lo = 0, hi = 0; for (let q = 0; q < left - 1; q++) { lo += others[q]; hi += others[others.length - 1 - q]; }
                if (r2 >= lo && r2 <= hi) m |= 1 << (d - 1);
            }
            return m;
        };
        const cgA = cages ? cages.map(() => 0) : null;
        let count = 0, nodes = 0, cut = false, first = null;
        const order = R ? shuffle([...Array(n).keys()], R) : [...Array(n).keys()];
        function go() {
            if (++nodes > maxNodes) { cut = true; return; }
            let best = -1, bm = 0, bc = 99;
            if (cage) for (let k = 0; k < cages.length; k++) cgA[k] = cageAllow(k);
            for (let i = 0; i < N; i++) {
                if (g[i] >= 0) continue;
                let m = full & ~(rowM[Math.floor(i / n)] | colM[i % n] | zM[zone[i]]);
                if (cage) m &= cgA[cage[i]];
                const k = bits(m); if (!k) return; if (k < bc) { bc = k; best = i; bm = m; if (k === 1) break; }
            }
            if (best < 0) { count++; if (!first) first = g.slice(); return; }
            for (const v of order) {
                if (!(bm & (1 << v))) continue;
                g[best] = v; put(best, v, true); go(); put(best, v, false); g[best] = -1;
                if (count >= limit || cut) return;
            }
        }
        go();
        return {count, sol: first, cut};
    }

    /* ═════ 🔲 Irrégulier ═════ */
    const IRR_KEEP = {4: {facile: 8, moyen: 6, difficile: 5}, 6: {facile: 20, moyen: 15, difficile: 12}, 9: {facile: 36, moyen: 30, difficile: 24}};
    function createIrregulier(n, level, R) {
        for (let attempt = 0; attempt < 40; attempt++) {
            const zone = regions(n, R);
            const full = solve(n, Array(n * n).fill(-1), zone, null, {limit: 1, maxNodes: 60000, R});
            if (!full.sol) continue;
            const sol = full.sol, puz = sol.slice(), keep = (IRR_KEEP[n] || IRR_KEEP[9])[level] || IRR_KEEP[n].moyen;
            // on enlève des chiffres tant que la grille garde une seule solution
            for (const i of shuffle([...Array(n * n).keys()], R)) {
                if (puz.filter(v => v >= 0).length <= keep) break;
                const v = puz[i]; puz[i] = -1;
                const r = solve(n, puz, zone, null, {limit: 2, maxNodes: 80000});
                if (r.count !== 1 || r.cut) puz[i] = v;
            }
            const chk = solve(n, puz, zone, null, {limit: 2, maxNodes: 400000});
            if (chk.count !== 1 || chk.cut) continue;
            const {bh, bw} = boxDims(n);
            return {n, bh, bw, level, variant: 'irregulier', zone, sol, given: puz.map(v => (v >= 0 ? 1 : 0)), v: puz.slice(), notes: Array(n * n).fill(0)};
        }
        throw new Error('sudoku irrégulier : pas de grille');
    }

    /* ═════ ➕ Tueur ═════ */
    const KILL_LV = {facile: {sizes: [2, 2, 3], keep: {4: 4, 6: 8, 9: 18}}, moyen: {sizes: [2, 3, 3, 4], keep: {4: 1, 6: 3, 9: 6}}, difficile: {sizes: [2, 3, 3, 4, 5], keep: {4: 0, 6: 0, 9: 2}}};
    /** des cages d'un seul tenant, sans deux fois le même chiffre de la solution */
    function cutCages(n, sol, sizes, R) {
        const N = n * n, cage = Array(N).fill(-1), cages = [];
        for (const start of shuffle([...Array(N).keys()], R)) {
            if (cage[start] >= 0) continue;
            const want = sizes[Math.floor(R() * sizes.length)], id = cages.length, cells = [start], seen = new Set([sol[start]]); cage[start] = id;
            while (cells.length < want) {
                const opts = []; cells.forEach(i => near(n, i).forEach(j => { if (cage[j] < 0 && !seen.has(sol[j])) opts.push(j); }));
                if (!opts.length) break;
                const j = opts[Math.floor(R() * opts.length)]; cage[j] = id; cells.push(j); seen.add(sol[j]);
            }
            cages.push({cells});
        }
        // une cage d'une seule case est collée à une voisine quand c'est possible (le chiffre ne doit pas déjà y être)
        cages.forEach((cg, id) => {
            if (cg.cells.length !== 1) return; const i = cg.cells[0];
            const nb = near(n, i).map(j => cage[j]).filter(x => x !== id && cages[x].cells.length && cages[x].cells.length < 5 && !cages[x].cells.some(j => sol[j] === sol[i]));
            if (!nb.length) return; const to = nb[Math.floor(R() * nb.length)]; cages[to].cells.push(i); cage[i] = to; cg.cells = [];
        });
        const kept = cages.filter(cg => cg.cells.length).map(cg => ({cells: cg.cells.sort((a, b) => a - b), t: cg.cells.reduce((s, i) => s + sol[i] + 1, 0)}));
        const out = Array(N).fill(-1); kept.forEach((cg, k) => cg.cells.forEach(i => { out[i] = k; }));
        return {cage: out, cages: kept};
    }
    function fullGrid(n, R) {
        const core = W().LCNDA_EXT?.L21qb?.sudokuCore;
        if (core) return core(n, R, {keep: n * n, shuffle}).sol.flat(); // la grille pleine du générateur existant (rien n'est enlevé)
        return solve(n, Array(n * n).fill(-1), boxes(n), null, {limit: 1, R}).sol;
    }
    function createTueur(n, level, R) {
        const lv = KILL_LV[level] || KILL_LV.moyen, zone = boxes(n);
        for (let attempt = 0; attempt < 30; attempt++) {
            const sol = fullGrid(n, R), {cage, cages} = cutCages(n, sol, lv.sizes, R), puz = Array(n * n).fill(-1);
            shuffle([...Array(n * n).keys()], R).slice(0, lv.keep[n] || 0).forEach(i => { puz[i] = sol[i]; });
            let done = false;
            for (let fix = 0; fix < 30; fix++) {
                const r = solve(n, puz, zone, cages, {limit: 2, maxNodes: 40000, R});
                if (r.count === 1 && !r.cut) { done = true; break; }
                // deux solutions : un chiffre de la solution, là où elles diffèrent ; trop long : un chiffre au hasard
                const r2 = r.cut ? null : solve(n, puz, zone, cages, {limit: 1, maxNodes: 40000, R: () => 0.99});
                const diff = r2 && r.sol && r2.sol ? [...Array(n * n).keys()].filter(i => r.sol[i] !== r2.sol[i]) : [];
                const empty = [...Array(n * n).keys()].filter(i => puz[i] < 0), pool = diff.length ? diff : empty;
                if (!pool.length) break;
                const i = pool[Math.floor(R() * pool.length)]; puz[i] = sol[i];
            }
            if (!done) continue;
            const {bh, bw} = boxDims(n);
            return {n, bh, bw, level, variant: 'tueur', cage, cages, sol, given: puz.map(v => (v >= 0 ? 1 : 0)), v: puz.slice(), notes: Array(n * n).fill(0)};
        }
        throw new Error('sudoku tueur : pas de grille');
    }
    /** les cages pleines dont la somme est fausse (leurs cases) */
    function cageSumBad(s) {
        const out = []; if (!s.cages) return out;
        s.cages.forEach(cg => { const vals = cg.cells.map(i => s.v[i]); if (vals.every(v => v >= 0) && vals.reduce((a, v) => a + v + 1, 0) !== cg.t) out.push(...cg.cells); });
        return out;
    }
    function create(variant, n, level, R) {
        n = [4, 6, 9].includes(Number(n)) ? Number(n) : 9;
        if (variant === 'tueur') return createTueur(n, level, R);
        if (variant === 'irregulier') return createIrregulier(n, level, R);
        return null;
    }
    const API = {VARIANTS, create, solve, regions, boxes, peers, peerTable, cageSumBad, cutCages, connected};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_SUDOKU_VAR = API;
})(typeof window !== 'undefined' ? window : globalThis);
