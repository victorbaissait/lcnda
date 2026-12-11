/* LCNDA — 🧠 Casse-tête solo, 4e série (b) : ⛺ Tentes et arbres, ➗ Calcul en cages, ⭐ Étoiles cachées — les moteurs, sans écran.
 * Testés dans Node (tests/test-jeux-casse-tete4b.js). Tous les états sont de simples objets JSON (gardés avec la partie).
 * Chaque grille est tirée au hasard (graine de la partie) et n'a qu'UNE solution, vérifiée par un solveur qui compte les solutions.
 * window.LCNDA_CASSE_TETE4B = {tentes, cages, etoiles}
 */
(function (root) {
    'use strict';
    const shuffle = (a, R) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    const bits = m => { let k = 0; while (m) { m &= m - 1; k++; } return k; };
    const DIRS4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    const DIRS8 = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    const around = (n, i, dirs) => { const r = Math.floor(i / n), c = i % n, out = []; for (const [dr, dc] of dirs) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) out.push(rr * n + cc); } return out; };

    /* ═════════ ⛺ Tentes et arbres ═════════
     * Une grille n × n avec des arbres. Chaque arbre a SA tente, juste à côté (en haut, en bas, à gauche ou à droite) ; deux tentes ne se touchent
     * jamais, même en diagonale ; les nombres au bord disent combien de tentes il y a dans chaque ligne et chaque colonne.
     * La partie : {n, level, trees: [0/1], rows: [k], cols: [k], sol: [0/1], given: [0/1], v: [0 vide | 1 tente | 2 herbe]} */
    const TT_SIZES = [6, 8, 10, 12];
    const TT_LV = {facile: {giv: 0.3}, moyen: {giv: 0.1}, difficile: {giv: 0}};
    /** une tente par arbre : les tentes et les arbres peuvent-ils se mettre par paires voisines ? (couplage) */
    function ttMatch(n, trees, tents) {
        const T = [], own = new Map();
        tents.forEach((t, i) => { if (t) T.push(i); });
        const nTrees = trees.reduce((a, b) => a + b, 0);
        if (T.length !== nTrees) return false;
        const tryT = (i, seen) => { for (const j of around(n, i, DIRS4)) { if (!trees[j] || seen.has(j)) continue; seen.add(j); if (!own.has(j) || tryT(own.get(j), seen)) { own.set(j, i); return true; } } return false; };
        return T.every(i => tryT(i, new Set()));
    }
    /** les solutions (au plus limit) ; fixed : [1 = tente imposée] */
    function ttSolve(s, {limit = 2, fixed = null, maxNodes = 400000} = {}) {
        const {n, trees, rows, cols} = s, N = n * n, out = [];
        const cand = []; for (let i = 0; i < N; i++) if (!trees[i] && around(n, i, DIRS4).some(j => trees[j])) cand.push(i);
        const remR = Array(n).fill(0), remC = Array(n).fill(0); cand.forEach(i => { remR[Math.floor(i / n)]++; remC[i % n]++; });
        if (rows.some((k, r) => k > remR[r]) || cols.some((k, c) => k > remC[c])) return out;
        if (fixed && fixed.some((f, i) => f && !cand.includes(i))) return out;
        // pour chaque arbre, le rang de sa dernière case possible : à ce moment-là, il lui faut une tente voisine
        const pos = new Map(cand.map((i, k) => [i, k])), treeAt = Array.from({length: cand.length}, () => []);
        for (let i = 0; i < N; i++) if (trees[i]) { const ks = around(n, i, DIRS4).filter(j => pos.has(j)).map(j => pos.get(j)); if (!ks.length) return out; treeAt[Math.max(...ks)].push(i); }
        const t = Array(N).fill(0), cr = Array(n).fill(0), cc = Array(n).fill(0); let nodes = 0;
        const go = k => {
            if (out.length >= limit) return; if (++nodes > maxNodes) { out.cut = true; return; }
            if (k === cand.length) { if (rows.every((x, r) => cr[r] === x) && cols.every((x, c) => cc[c] === x) && ttMatch(n, trees, t)) out.push(t.slice()); return; }
            const i = cand[k], r = Math.floor(i / n), c = i % n;
            remR[r]--; remC[c]--;
            const ok = () => cr[r] + remR[r] >= rows[r] && cc[c] + remC[c] >= cols[c] && treeAt[k].every(tr => around(n, tr, DIRS4).some(j => t[j]));
            // une tente ici ?
            if (cr[r] < rows[r] && cc[c] < cols[c] && !around(n, i, DIRS8).some(j => j < i && t[j])) {
                t[i] = 1; cr[r]++; cc[c]++;
                if (ok()) go(k + 1);
                t[i] = 0; cr[r]--; cc[c]--;
            }
            if (!(fixed && fixed[i]) && out.length < limit && ok()) go(k + 1);
            remR[r]++; remC[c]++;
        };
        go(0);
        return out;
    }
    function ttCreate(n, level, R) {
        n = TT_SIZES.includes(Number(n)) ? Number(n) : 8; level = TT_LV[level] ? level : 'moyen';
        const N = n * n, target = Math.round(N * 0.2);
        for (let attempt = 0; attempt < 600; attempt++) {
            const tents = Array(N).fill(0), trees = Array(N).fill(0); let k = 0;
            for (const i of shuffle([...Array(N).keys()], R)) {
                if (k >= target) break;
                if (trees[i] || around(n, i, DIRS8).some(j => tents[j])) continue;
                const free = around(n, i, DIRS4).filter(j => !tents[j] && !trees[j]); if (!free.length) continue;
                tents[i] = 1; trees[free[Math.floor(R() * free.length)]] = 1; k++;
            }
            if (k < target * 0.85) continue;
            const rows = Array(n).fill(0), cols = Array(n).fill(0); tents.forEach((t, i) => { if (t) { rows[Math.floor(i / n)]++; cols[i % n]++; } });
            const s = {n, level, trees, rows, cols}, given = Array(N).fill(0);
            let sols = ttSolve(s, {limit: 2});
            // pas unique : aux niveaux qui le permettent, on donne une tente où les deux solutions diffèrent (sinon on recommence)
            for (let fix = 0; sols.length === 2 && !sols.cut && TT_LV[level].giv > 0 && fix < 4; fix++) {
                const pick = tents.findIndex((v, j) => v && !given[j] && (!sols[0][j] || !sols[1][j])); if (pick < 0) break;
                given[pick] = 1; sols = ttSolve(s, {limit: 2, fixed: given});
            }
            if (sols.length !== 1 || sols.cut) continue;
            // quelques tentes données au départ aux niveaux faciles
            const more = Math.round(k * TT_LV[level].giv) - given.filter(Boolean).length;
            shuffle(tents.map((t, i) => (t && !given[i] ? i : -1)).filter(i => i >= 0), R).slice(0, Math.max(0, more)).forEach(i => { given[i] = 1; });
            return {...s, sol: tents, given, v: given.map(g => (g ? 1 : 0))};
        }
        throw new Error('tentes : pas de grille');
    }
    const ttTents = s => s.v.map(v => (v === 1 ? 1 : 0));
    /** les cases fautives : deux tentes qui se touchent, une tente sans arbre voisin, une ligne ou une colonne avec trop de tentes */
    function ttConflicts(s) {
        const {n} = s, bad = new Set(), t = ttTents(s);
        t.forEach((x, i) => {
            if (!x) return;
            if (around(n, i, DIRS8).some(j => t[j])) bad.add(i);
            if (!around(n, i, DIRS4).some(j => s.trees[j])) bad.add(i);
        });
        for (let r = 0; r < n; r++) { const l = Array.from({length: n}, (_, c) => r * n + c); if (l.filter(i => t[i]).length > s.rows[r]) l.forEach(i => { if (t[i]) bad.add(i); }); }
        for (let c = 0; c < n; c++) { const l = Array.from({length: n}, (_, r) => r * n + c); if (l.filter(i => t[i]).length > s.cols[c]) l.forEach(i => { if (t[i]) bad.add(i); }); }
        return [...bad];
    }
    /** combien de tentes posées par ligne et par colonne */
    const ttCounts = s => { const t = ttTents(s), r = Array(s.n).fill(0), c = Array(s.n).fill(0); t.forEach((x, i) => { if (x) { r[Math.floor(i / s.n)]++; c[i % s.n]++; } }); return {r, c}; };
    /** les cases fausses : une tente où il n'en faut pas, de l'herbe où il faut une tente */
    const ttWrong = s => s.v.map((v, i) => ((v === 1 && !s.sol[i]) || (v === 2 && s.sol[i]) ? i : -1)).filter(i => i >= 0);
    const ttWon = s => s.sol.every((x, i) => (x ? s.v[i] === 1 : s.v[i] !== 1));
    /** toucher une case : vide → tente → herbe → vide (back : dans l'autre sens) ; les arbres et les tentes données ne changent pas */
    function ttCycle(s, i, back = false) { if (s.trees[i] || s.given[i]) return false; s.v[i] = (s.v[i] + (back ? 2 : 1)) % 3; return true; }
    /** remplir d'herbe les lignes et colonnes déjà complètes, et les cases loin de tout arbre ou collées à une tente */
    function ttGrass(s) {
        const {n} = s, t = ttTents(s), {r, c} = ttCounts(s); let k = 0;
        s.v.forEach((v, i) => {
            if (v || s.trees[i]) return;
            const full = r[Math.floor(i / n)] >= s.rows[Math.floor(i / n)] || c[i % n] >= s.cols[i % n];
            if (full || !around(n, i, DIRS4).some(j => s.trees[j]) || around(n, i, DIRS8).some(j => t[j])) { s.v[i] = 2; k++; }
        });
        return k;
    }
    /** un conseil : une case fausse ; sinon une case sûre (la logique simple des lignes et colonnes) ; sinon une tente de la solution */
    function ttHint(s) {
        const w = ttWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]] ? 1 : 0, wrong: true};
        const {n} = s, t = ttTents(s), {r, c} = ttCounts(s);
        const open = i => !s.v[i] && !s.trees[i] && around(n, i, DIRS4).some(j => s.trees[j]) && !around(n, i, DIRS8).some(j => t[j]);
        for (let k = 0; k < n; k++) {
            const row = Array.from({length: n}, (_, x) => k * n + x).filter(open), col = Array.from({length: n}, (_, x) => x * n + k).filter(open);
            if (row.length && row.length === s.rows[k] - r[k] && s.sol[row[0]]) return {i: row[0], v: 1, logic: true};
            if (col.length && col.length === s.cols[k] - c[k] && s.sol[col[0]]) return {i: col[0], v: 1, logic: true};
        }
        const i = s.sol.findIndex((x, k) => x && s.v[k] !== 1); return i < 0 ? null : {i, v: 1};
    }
    const tentes = {SIZES: TT_SIZES, LEVELS: Object.keys(TT_LV), solve: ttSolve, match: ttMatch, create: ttCreate, conflicts: ttConflicts, counts: ttCounts, wrong: ttWrong, won: ttWon, cycle: ttCycle, grass: ttGrass, hint: ttHint};

    /* ═════════ ➗ Calcul en cages ═════════
     * Une grille latine n × n (chaque chiffre de 1 à n une fois par ligne et par colonne), découpée en cages. Chaque cage donne un résultat et
     * une opération (+ − × ÷) : ses chiffres, combinés par cette opération, font le résultat (− et ÷ seulement pour deux cases, le grand d'abord).
     * Sans opération (pour les experts) : seul le résultat est affiché. Un chiffre peut se répéter dans une cage s'il n'est pas sur la même ligne ni colonne.
     * La partie : {n, level, noOps, sol, cage: [numéro de cage], cages: [{cells, op: '+'|'-'|'*'|'/'|'=', t}], v: [0|1…n], notes: [bits]} */
    const CG_SIZES = [4, 5, 6, 7];
    const CG_LV = {facile: {sizes: [1, 2, 2, 2, 3]}, moyen: {sizes: [2, 2, 3, 3, 3, 4]}, difficile: {sizes: [2, 3, 3, 4, 4, 4]}};
    const cgApply = (op, vals) => {
        if (op === '=') return vals[0];
        if (op === '+') return vals.reduce((a, b) => a + b, 0);
        if (op === '*') return vals.reduce((a, b) => a * b, 1);
        const hi = Math.max(...vals), lo = Math.min(...vals);
        if (op === '-') return hi - lo;
        return hi % lo === 0 ? hi / lo : -1;
    };
    /** les opérations possibles pour une cage de k cases */
    const cgOps = k => (k === 1 ? ['='] : k === 2 ? ['+', '-', '*', '/'] : ['+', '*']);
    /** cette cage (valeurs complètes) est-elle juste ? sans opération : une des opérations possibles donne le résultat */
    const cgFits = (cg, vals, noOps) => (noOps ? cgOps(cg.cells.length) : [cg.op]).some(op => cgApply(op, vals) === cg.t);
    /** les solutions (au plus limit) ; start : [0|chiffre] */
    function cgSolve(s, {limit = 2, start = null, maxNodes = 200000} = {}) {
        const {n, cages, noOps} = s, N = n * n, full = (1 << (n + 1)) - 2, out = []; let nodes = 0;
        const rowOf = i => Math.floor(i / n), colOf = i => i % n;
        /** pour chaque cage, les chiffres encore possibles de chaque case (toutes les façons de remplir la cage, en accord avec les domaines) */
        function cageProp(d) {
            for (const cg of cages) {
                const cells = cg.cells, k = cells.length, got = Array(k).fill(0), vals = Array(k).fill(0);
                const go = j => {
                    if (j === k) { if (cgFits(cg, vals, noOps)) for (let q = 0; q < k; q++) got[q] |= 1 << vals[q]; return; }
                    for (let x = 1; x <= n; x++) {
                        if (!(d[cells[j]] & (1 << x))) continue;
                        let clash = false; for (let q = 0; q < j; q++) if (vals[q] === x && (rowOf(cells[q]) === rowOf(cells[j]) || colOf(cells[q]) === colOf(cells[j]))) { clash = true; break; }
                        if (clash) continue; vals[j] = x; go(j + 1);
                    }
                };
                go(0);
                for (let q = 0; q < k; q++) { if (!got[q]) return false; d[cells[q]] = got[q]; }
            }
            return true;
        }
        function prop(d) {
            for (let loop = 0; loop < 60; loop++) {
                const before = d.join(',');
                if (!cageProp(d)) return false;
                for (let i = 0; i < N; i++) {
                    if (!d[i]) return false;
                    if (bits(d[i]) === 1) { const r = rowOf(i), c = colOf(i); for (let k = 0; k < n; k++) { const a = r * n + k, b = k * n + c; if (a !== i) d[a] &= ~d[i]; if (b !== i) d[b] &= ~d[i]; } }
                }
                for (let k = 0; k < n; k++) for (let x = 1; x <= n; x++) {
                    const bit = 1 << x;
                    for (let o = 0; o < 2; o++) {
                        let at = -1, cnt = 0; for (let j = 0; j < n; j++) { const i = o ? j * n + k : k * n + j; if (d[i] & bit) { cnt++; at = i; } }
                        if (!cnt) return false; if (cnt === 1) d[at] = bit;
                    }
                }
                if (d.some(m => !m)) return false;
                if (d.join(',') === before) return true;
            }
            return true;
        }
        function go(d) {
            if (out.length >= limit) return; if (++nodes > maxNodes) { out.cut = true; return; }
            if (!prop(d)) return;
            let best = -1, bc = 99; for (let i = 0; i < N; i++) { const k = bits(d[i]); if (k > 1 && k < bc) { bc = k; best = i; } }
            if (best < 0) { out.push(d.map(m => Math.log2(m))); return; }
            for (let x = 1; x <= n; x++) if (d[best] & (1 << x)) { const e = d.slice(); e[best] = 1 << x; go(e); if (out.length >= limit) return; }
        }
        const d = Array(N).fill(full); if (start) start.forEach((x, i) => { if (x > 0) d[i] = 1 << x; });
        go(d);
        return out;
    }
    function cgLatin(n, R) {
        // un carré latin cyclique, puis lignes, colonnes et chiffres mélangés
        const pr = shuffle([...Array(n).keys()], R), pc = shuffle([...Array(n).keys()], R), px = shuffle([...Array(n).keys()].map(k => k + 1), R);
        return Array.from({length: n * n}, (_, i) => px[(pr[Math.floor(i / n)] + pc[i % n]) % n]);
    }
    function cgLatinRand(n, R) {
        const g = Array(n * n).fill(0);
        const go = i => {
            if (i === n * n) return true; const r = Math.floor(i / n), c = i % n;
            for (const d of shuffle([...Array(n)].map((_, k) => k + 1), R)) {
                let ok = true; for (let k = 0; k < n && ok; k++) if (g[r * n + k] === d || g[k * n + c] === d) ok = false;
                if (!ok) continue; g[i] = d; if (go(i + 1)) return true; g[i] = 0;
            }
            return false;
        };
        return go(0) ? g : cgLatin(n, R);
    }
    /** un découpage en cages qui se touchent par un côté */
    function cgCut(n, sizes, R) {
        const N = n * n, cage = Array(N).fill(-1), cages = [];
        for (const i of shuffle([...Array(N).keys()], R)) {
            if (cage[i] >= 0) continue;
            const want = sizes[Math.floor(R() * sizes.length)], cells = [i], id = cages.length; cage[i] = id;
            while (cells.length < want) {
                const free = cells.flatMap(j => around(n, j, DIRS4)).filter(j => cage[j] < 0); if (!free.length) break;
                const j = free[Math.floor(R() * free.length)]; cage[j] = id; cells.push(j);
            }
            cages.push({cells: cells.sort((a, b) => a - b)});
        }
        // les cases seules (hors niveau facile) rejoignent une cage voisine de moins de 4 cases
        if (!sizes.includes(1)) cages.forEach((cg, id) => {
            if (cg.cells.length !== 1) return;
            const nb = around(n, cg.cells[0], DIRS4).map(j => cage[j]).filter(x => x !== id && cages[x].cells.length > 0 && cages[x].cells.length < 4);
            if (!nb.length) return; const to = nb[Math.floor(R() * nb.length)];
            cages[to].cells.push(cg.cells[0]); cages[to].cells.sort((a, b) => a - b); cage[cg.cells[0]] = to; cg.cells = [];
        });
        const kept = cages.filter(cg => cg.cells.length), out = Array(N).fill(-1); kept.forEach((cg, k) => cg.cells.forEach(i => { out[i] = k; }));
        return {cage: out, cages: kept};
    }
    function cgOpFor(cells, sol, R) {
        const vals = cells.map(i => sol[i]);
        if (cells.length === 1) return '=';
        if (cells.length === 2) {
            const hi = Math.max(...vals), lo = Math.min(...vals);
            if (hi % lo === 0 && R() < 0.55) return '/';
            const x = R(); return x < 0.4 ? '-' : x < 0.7 ? '+' : '*';
        }
        return R() < 0.55 || vals.reduce((a, b) => a * b, 1) > 500 ? '+' : '*';
    }
    function cgCreate(n, level, noOps, R) {
        n = CG_SIZES.includes(Number(n)) ? Number(n) : 5; level = CG_LV[level] ? level : 'moyen'; noOps = !!noOps;
        for (let attempt = 0; attempt < 300; attempt++) {
            const sol = cgLatinRand(n, R), {cage, cages} = cgCut(n, CG_LV[level].sizes, R);
            cages.forEach(cg => { cg.op = cgOpFor(cg.cells, sol, R); cg.t = cgApply(cg.op, cg.cells.map(i => sol[i])); });
            const s = {n, level, noOps, sol, cage, cages};
            let sols = cgSolve(s, {limit: 2});
            // deux solutions : on coupe en deux une cage où elles diffèrent (quelques fois), sinon on recommence
            const maxFix = attempt < {facile: 0, moyen: 20, difficile: 60}[level] ? 0 : 6; // aux niveaux durs, on préfère d'abord tirer une autre grille (les cages coupées rendent le jeu plus facile)
            for (let fix = 0; sols.length === 2 && fix < maxFix; fix++) {
                const diff = sols[0].map((v, i) => (v !== sols[1][i] ? i : -1)).filter(i => i >= 0), i = diff[Math.floor(R() * diff.length)], cg = s.cages[s.cage[i]];
                if (cg.cells.length < 2) break;
                const rest = cg.cells.filter(j => j !== i);
                // la case sort de sa cage seulement si le reste se tient encore
                const seen = new Set([rest[0]]), todo = [rest[0]]; while (todo.length) { const a = todo.pop(); around(n, a, DIRS4).forEach(b => { if (rest.includes(b) && !seen.has(b)) { seen.add(b); todo.push(b); } }); }
                if (seen.size !== rest.length) break;
                const nb = around(n, i, DIRS4).map(j => s.cage[j]).filter(x => x !== s.cage[i] && s.cages[x].cells.length < 4);
                cg.cells = rest; cg.op = cgOpFor(rest, sol, R); cg.t = cgApply(cg.op, rest.map(j => sol[j]));
                if (nb.length) { const to = s.cages[nb[Math.floor(R() * nb.length)]]; to.cells = [...to.cells, i].sort((a, b) => a - b); to.op = cgOpFor(to.cells, sol, R); to.t = cgApply(to.op, to.cells.map(j => sol[j])); }
                else s.cages.push({cells: [i], op: '=', t: sol[i]});
                s.cage = Array(n * n).fill(-1); s.cages.forEach((x, k) => x.cells.forEach(j => { s.cage[j] = k; }));
                sols = cgSolve(s, {limit: 2});
            }
            if (sols.length !== 1 || sols.cut) continue;
                const given = s.cage.map(id => (level === 'facile' && s.cages[id].cells.length === 1 ? 1 : 0));
            return {...s, given, v: given.map((g, i) => (g ? sol[i] : 0)), notes: Array(n * n).fill(0)};
        }
        throw new Error('cages : pas de grille');
    }
    const cgPeers = (s, i) => { const n = s.n, r = Math.floor(i / n), c = i % n, out = []; for (let k = 0; k < n; k++) { if (k !== c) out.push(r * n + k); if (k !== r) out.push(k * n + c); } return out; };
    /** les cases fautives : un chiffre en double dans sa ligne ou sa colonne, une cage pleine dont le résultat est faux */
    function cgConflicts(s) {
        const bad = new Set();
        s.v.forEach((x, i) => { if (x && cgPeers(s, i).some(j => s.v[j] === x)) bad.add(i); });
        s.cages.forEach(cg => { const vals = cg.cells.map(i => s.v[i]); if (vals.every(Boolean) && !cgFits(cg, vals, s.noOps)) cg.cells.forEach(i => bad.add(i)); });
        return [...bad];
    }
    const cgWrong = s => s.v.map((x, i) => (x && x !== s.sol[i] ? i : -1)).filter(i => i >= 0);
    const cgWon = s => s.v.every((x, i) => x === s.sol[i]);
    function cgSet(s, i, x) { if (s.given[i]) return false; if (s.v[i] === x) x = 0; s.v[i] = x; s.notes[i] = 0; if (x) cgPeers(s, i).forEach(j => { s.notes[j] &= ~(1 << x); }); return true; }
    const cgNote = (s, i, x) => { if (s.given[i] || s.v[i]) return false; s.notes[i] ^= 1 << x; return true; };
    /** le texte d'une cage : « 12+ », « 2÷ », « 3 » (sans opération : le nombre seul) */
    const cgLabel = (cg, noOps) => `${cg.t}${noOps || cg.op === '=' ? '' : {'+': '+', '-': '−', '*': '×', '/': '÷'}[cg.op]}`;
    /** un conseil : une case fausse ; sinon une case sûre (un seul chiffre possible d'après la ligne, la colonne et sa cage) ; sinon une case de la solution */
    function cgHint(s) {
        const w = cgWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]], wrong: true};
        const n = s.n, full = (1 << (n + 1)) - 2;
        const d = s.v.map((x, i) => { if (x) return 1 << x; let m = full; cgPeers(s, i).forEach(j => { if (s.v[j]) m &= ~(1 << s.v[j]); }); return m; });
        // une cage d'une case, ou une cage où il ne manque qu'un chiffre
        s.cages.forEach(cg => {
            const open = cg.cells.filter(i => !s.v[i]); if (open.length !== 1) return;
            let m = 0; for (let x = 1; x <= n; x++) if (d[open[0]] & (1 << x) && cgFits(cg, cg.cells.map(i => (i === open[0] ? x : s.v[i])), s.noOps)) m |= 1 << x;
            if (m) d[open[0]] = m;
        });
        for (let i = 0; i < n * n; i++) if (!s.v[i] && bits(d[i]) === 1) return {i, v: Math.log2(d[i]), single: true};
        const i = s.v.findIndex(x => !x); return i < 0 ? null : {i, v: s.sol[i]};
    }
    const cages = {SIZES: CG_SIZES, LEVELS: Object.keys(CG_LV), apply: cgApply, ops: cgOps, fits: cgFits, solve: cgSolve, create: cgCreate, peers: cgPeers, conflicts: cgConflicts, wrong: cgWrong, won: cgWon, set: cgSet, note: cgNote, label: cgLabel, hint: cgHint};

    /* ═════════ ⭐ Étoiles cachées ═════════
     * Une grille n × n découpée en n zones. Il faut cacher k étoiles (1 ou 2) dans chaque ligne, chaque colonne et chaque zone ; deux étoiles ne se
     * touchent jamais, même en diagonale. La partie : {n, k, level, zone: [numéro], sol: [0/1], v: [0 vide | 1 étoile | 2 point (pas d'étoile)]} */
    const ET_SIZES = {1: [5, 6, 7, 8], 2: [8, 9, 10]};
    const ET_LV = ['facile', 'moyen', 'difficile'];
    /** les solutions (au plus limit), ligne par ligne */
    function etSolve(s, {limit = 2, maxNodes = 400000} = {}) {
        const {n, k, zone} = s, out = []; let nodes = 0;
        // les façons de poser k étoiles non voisines dans une ligne (masques de colonnes)
        const masks = []; for (let m = 0; m < 1 << n; m++) if (bits(m) === k && !(m & (m << 1))) masks.push(m);
        // pour chaque zone, combien de ses cases restent dans les lignes r et suivantes (pour couper tôt)
        const zLeft = Array.from({length: n + 1}, () => Array(n).fill(0));
        for (let r = n - 1; r >= 0; r--) { zLeft[r] = zLeft[r + 1].slice(); for (let c = 0; c < n; c++) zLeft[r][zone[r * n + c]]++; }
        const colCnt = Array(n).fill(0), zCnt = Array(n).fill(0), pick = [];
        const go = (r, prev) => {
            if (out.length >= limit) return; if (++nodes > maxNodes) { out.cut = true; return; }
            if (r === n) { if (colCnt.every(x => x === k) && zCnt.every(x => x === k)) { const v = Array(n * n).fill(0); pick.forEach((m, rr) => { for (let c = 0; c < n; c++) if (m & (1 << c)) v[rr * n + c] = 1; }); out.push(v); } return; }
            const rowsLeft = n - r - 1;
            for (const m of masks) {
                if (m & (prev | (prev << 1) | (prev >> 1))) continue;
                let ok = true;
                for (let c = 0; c < n && ok; c++) if (m & (1 << c)) { if (colCnt[c] >= k) ok = false; else { const z = zone[r * n + c]; if (zCnt[z] >= k) ok = false; } }
                if (!ok) continue;
                for (let c = 0; c < n; c++) if (m & (1 << c)) { colCnt[c]++; zCnt[zone[r * n + c]]++; }
                // chaque colonne a encore la place pour ses étoiles (une ligne sur deux au plus), chaque zone a encore assez de cases
                let fine = true;
                for (let c = 0; c < n && fine; c++) if (k - colCnt[c] > Math.ceil(rowsLeft / 2)) fine = false;
                for (let z = 0; z < n && fine; z++) if (k - zCnt[z] > zLeft[r + 1][z]) fine = false;
                if (fine) { pick.push(m); go(r + 1, m); pick.pop(); }
                for (let c = 0; c < n; c++) if (m & (1 << c)) { colCnt[c]--; zCnt[zone[r * n + c]]--; }
                if (out.length >= limit) return;
            }
        };
        go(0, 0);
        return out;
    }
    /** une solution au hasard : k étoiles par ligne et par colonne, jamais voisines */
    function etStars(n, k, R) {
        const masks = []; for (let m = 0; m < 1 << n; m++) if (bits(m) === k && !(m & (m << 1))) masks.push(m);
        const col = Array(n).fill(0), pick = []; let nodes = 0;
        const go = (r, prev) => {
            if (r === n) return col.every(x => x === k); if (++nodes > 20000) return false;
            for (const m of shuffle(masks, R)) {
                if (m & (prev | (prev << 1) | (prev >> 1))) continue;
                let ok = true; for (let c = 0; c < n; c++) if (m & (1 << c) && col[c] >= k) ok = false; if (!ok) continue;
                for (let c = 0; c < n; c++) if (m & (1 << c)) col[c]++;
                pick.push(m); if (go(r + 1, m)) return true; pick.pop();
                for (let c = 0; c < n; c++) if (m & (1 << c)) col[c]--;
            }
            return false;
        };
        if (!go(0, 0)) return null;
        const v = Array(n * n).fill(0); pick.forEach((m, r) => { for (let c = 0; c < n; c++) if (m & (1 << c)) v[r * n + c] = 1; });
        return v;
    }
    /** les zones : chacune part de k étoiles (avec 2 : deux étoiles proches, reliées par un chemin de cases libres), puis grandit au hasard */
    function etZones(n, k, sol, R) {
        const N = n * n, zone = Array(N).fill(-1); let z = 0;
        const stars = shuffle(sol.map((x, i) => (x ? i : -1)).filter(i => i >= 0), R);
        for (const a of stars) {
            if (zone[a] >= 0) continue;
            zone[a] = z;
            if (k === 2) {
                // le plus court chemin vers une autre étoile pas encore prise, par des cases libres sans étoile
                const prev = new Map([[a, -1]]), todo = [a]; let b = -1;
                for (let h = 0; h < todo.length && b < 0; h++) for (const j of shuffle(around(n, todo[h], DIRS4), R)) {
                    if (prev.has(j) || zone[j] >= 0) continue; prev.set(j, todo[h]);
                    if (sol[j]) { b = j; break; } todo.push(j);
                }
                if (b < 0) return null;
                for (let j = b; j !== a; j = prev.get(j)) zone[j] = z;
            }
            z++;
        }
        for (let left = zone.filter(x => x < 0).length; left;) {
            const edge = []; for (let i = 0; i < N; i++) if (zone[i] < 0 && around(n, i, DIRS4).some(j => zone[j] >= 0)) edge.push(i);
            if (!edge.length) return null;
            for (const i of shuffle(edge, R).slice(0, Math.max(1, Math.ceil(edge.length / 4)))) {
                if (zone[i] >= 0) continue; const nb = around(n, i, DIRS4).filter(j => zone[j] >= 0); if (!nb.length) continue;
                zone[i] = zone[nb[Math.floor(R() * nb.length)]]; left--;
            }
        }
        return zone;
    }
    const etConnected = (n, zone, z) => { const cells = []; zone.forEach((x, i) => { if (x === z) cells.push(i); }); if (!cells.length) return false; const seen = new Set([cells[0]]), todo = [cells[0]]; while (todo.length) { const a = todo.pop(); around(n, a, DIRS4).forEach(b => { if (zone[b] === z && !seen.has(b)) { seen.add(b); todo.push(b); } }); } return seen.size === cells.length; };
    function etCreate(n, k, level, R) {
        k = Number(k) === 2 ? 2 : 1; n = ET_SIZES[k].includes(Number(n)) ? Number(n) : ET_SIZES[k][1]; level = ET_LV.includes(level) ? level : 'moyen';
        for (let attempt = 0; attempt < 400; attempt++) {
            const sol = etStars(n, k, R); if (!sol) continue;
            const zone = etZones(n, k, sol, R); if (!zone) continue;
            const s = {n, k, level, zone};
            let sols = etSolve(s, {limit: 2});
            // deux solutions : une case étoile de l'autre solution change de zone (vers une zone voisine) tant que la nôtre reste juste
            for (let fix = 0; sols.length === 2 && !sols.cut && fix < 120; fix++) {
                const other = sols.find(x => x.some((v, i) => v !== sol[i])) || sols[1];
                const cands = shuffle(other.map((v, i) => (v && !sol[i] ? i : -1)).filter(i => i >= 0), R);
                let moved = false;
                for (const i of cands) {
                    const from = zone[i], to = shuffle(around(n, i, DIRS4).map(j => zone[j]).filter(z => z !== from), R)[0]; if (to == null) continue;
                    zone[i] = to; if (etConnected(n, zone, from)) { moved = true; break; } zone[i] = from;
                }
                if (!moved) break;
                sols = etSolve(s, {limit: 2});
            }
            if (sols.length !== 1 || sols.cut) continue;
            // niveau facile : quelques points déjà posés (des cases sans étoile)
            const v = Array(n * n).fill(0), given = Array(n * n).fill(0);
            if (level !== 'difficile') shuffle(sol.map((x, i) => (x ? -1 : i)).filter(i => i >= 0), R).slice(0, Math.round(n * n * (level === 'facile' ? 0.3 : 0.1))).forEach(i => { v[i] = 2; given[i] = 1; });
            // les zones renumérotées dans l'ordre de lecture (couleurs stables)
            const map = new Map(); zone.forEach(z => { if (!map.has(z)) map.set(z, map.size); });
            return {n, k, level, zone: zone.map(z => map.get(z)), sol: sols[0], given, v};
        }
        throw new Error('étoiles : pas de grille');
    }
    /** les cases fautives : deux étoiles voisines, trop d'étoiles dans une ligne, une colonne ou une zone */
    function etConflicts(s) {
        const {n, k} = s, bad = new Set(), st = s.v.map(x => (x === 1 ? 1 : 0));
        st.forEach((x, i) => { if (x && around(n, i, DIRS8).some(j => st[j])) bad.add(i); });
        const groups = []; for (let a = 0; a < n; a++) { groups.push(Array.from({length: n}, (_, c) => a * n + c)); groups.push(Array.from({length: n}, (_, r) => r * n + a)); groups.push(s.zone.map((z, i) => (z === a ? i : -1)).filter(i => i >= 0)); }
        groups.forEach(g => { if (g.filter(i => st[i]).length > k) g.forEach(i => { if (st[i]) bad.add(i); }); });
        return [...bad];
    }
    const etWrong = s => s.v.map((v, i) => ((v === 1 && !s.sol[i]) || (v === 2 && s.sol[i]) ? i : -1)).filter(i => i >= 0);
    const etWon = s => s.sol.every((x, i) => (x ? s.v[i] === 1 : s.v[i] !== 1));
    /** toucher une case : vide → étoile → point → vide (back : dans l'autre sens) */
    function etCycle(s, i, back = false) { if (s.given[i]) return false; s.v[i] = (s.v[i] + (back ? 2 : 1)) % 3; return true; }
    /** mettre un point autour des étoiles posées (les 8 voisines ne peuvent pas en avoir) */
    function etDots(s) { let m = 0; s.v.forEach((x, i) => { if (x === 1) around(s.n, i, DIRS8).forEach(j => { if (!s.v[j]) { s.v[j] = 2; m++; } }); }); return m; }
    /** un conseil : une case fausse ; sinon une étoile de la solution (dans la ligne qui en manque le plus) */
    function etHint(s) {
        const w = etWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]] ? 1 : 0, wrong: true};
        const {n} = s; let best = -1, bl = 99;
        for (let r = 0; r < n; r++) {
            const row = Array.from({length: n}, (_, c) => r * n + c), open = row.filter(i => !s.v[i]).length, miss = row.filter(i => s.sol[i] && s.v[i] !== 1);
            if (miss.length && open < bl) { bl = open; best = miss[0]; }
        }
        return best < 0 ? null : {i: best, v: 1};
    }
    const etoiles = {SIZES: ET_SIZES, LEVELS: ET_LV, solve: etSolve, create: etCreate, conflicts: etConflicts, wrong: etWrong, won: etWon, cycle: etCycle, dots: etDots, hint: etHint};

    const API = {tentes, cages, etoiles};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_CASSE_TETE4B = API;
})(typeof window !== 'undefined' ? window : globalThis);
