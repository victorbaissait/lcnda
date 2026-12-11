/* LCNDA — 🧠 Casse-tête solo, 2e série (➕ Kakuro, 🌉 Les ponts entre les îles, 🔲 Grille binaire, ≶ Plus grand, plus petit, 🚗 Embouteillage) :
 * les moteurs, sans écran. Testés dans Node (tests/test-jeux-casse-tete2.js). Tous les états sont de simples objets JSON (gardés avec la partie).
 * Chaque grille est générée au hasard (graine de la partie) et n'a qu'UNE solution, vérifiée par un solveur qui compte les solutions.
 * Les 36 niveaux d'embouteillage ont été tirés par le générateur ci-dessous (bcHardest), gardés tels quels ; le test les résout tous.
 * window.LCNDA_CASSE_TETE2 = {kakuro, ponts, binaire, signes, bouchons}
 */
(function (root) {
    'use strict';
    const shuffle = (a, R) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    const bits = m => { let k = 0; while (m) { m &= m - 1; k++; } return k; };
    const DIRS4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    /** les cases blanches (w[i] truthy) se touchent-elles toutes ? */
    function connected(w, W, H) {
        const start = w.findIndex(Boolean); if (start < 0) return false;
        const seen = new Set([start]), todo = [start];
        while (todo.length) { const i = todo.pop(), r = Math.floor(i / W), c = i % W; for (const [dr, dc] of DIRS4) { const rr = r + dr, cc = c + dc, j = rr * W + cc; if (rr >= 0 && rr < H && cc >= 0 && cc < W && w[j] && !seen.has(j)) { seen.add(j); todo.push(j); } } }
        return seen.size === w.filter(Boolean).length;
    }

    /* ═════════ ➕ Kakuro (sommes croisées) ═════════
     * Une grille N × N (N = n + 1 : la 1re ligne et la 1re colonne ne sont que des cases noires). Une case noire porte jusqu'à deux sommes :
     * celle des cases blanches en dessous (down) et celle des cases blanches à droite (right). Chiffres de 1 à 9, jamais deux fois dans une suite.
     * La partie : {N, n, level, white: [0/1], down: [somme|0], right: [somme|0], sol: [0|1…9], v: [0 vide|1…9], notes: [bits]} */
    const KK_SIZES = [5, 7, 9];
    const KK_LV = {facile: {p: 0.16, max: 4, K: 2}, moyen: {p: 0.2, max: 5, K: 3}, difficile: {p: 0.2, max: 6, K: 4}};
    const COMBOS = (() => { const t = Array.from({length: 10}, () => Array.from({length: 46}, () => [])); for (let m = 0; m < 512; m++) { let s = 0; for (let d = 0; d < 9; d++) if (m & (1 << d)) s += d + 1; t[bits(m)][s].push(m << 1); } return t; })();
    /** les suites de cases blanches : [{cells, sum, clue, dir: 'r'|'d'}] et, pour chaque case, ses deux suites */
    function kkRuns(N, white, down = null, right = null) {
        const runs = [], of = Array.from({length: N * N}, () => []);
        for (const dir of ['r', 'd']) for (let a = 0; a < N; a++) {
            let cur = null;
            for (let b = 0; b <= N; b++) {
                const i = dir === 'r' ? a * N + b : b * N + a, on = b < N && white[i];
                if (on) { if (!cur) { const clue = dir === 'r' ? a * N + b - 1 : (b - 1) * N + a; cur = {cells: [], dir, clue, sum: 0}; } cur.cells.push(i); }
                else if (cur) { cur.sum = (dir === 'r' ? right : down)?.[cur.clue] || 0; runs.push(cur); cur.cells.forEach(j => of[j].push(runs.length - 1)); cur = null; }
            }
        }
        return {runs, of};
    }
    function kkPattern(n, lv, R) {
        const N = n + 1, o = KK_LV[lv] || KK_LV.moyen;
        for (let tries = 0; tries < 400; tries++) {
            const w = Array(N * N).fill(0);
            for (let r = 1; r < N; r++) for (let c = 1; c < N; c++) w[r * N + c] = 1;
            const blk = (r, c) => { w[r * N + c] = 0; w[(N - r) * N + (N - c)] = 0; };
            for (let r = 1; r < N; r++) for (let c = 1; c < N; c++) if (r * N + c <= (N - r) * N + (N - c) && R() < o.p) blk(r, c);
            if (!kkFix(w, N, o.max, R, blk)) continue;
            const whites = w.filter(Boolean).length;
            if (whites < n * n * 0.45 || !connected(w, N, N)) continue;
            return w;
        }
        return null;
    }
    /** plus de suite d'une seule case, ni de suite trop longue (on noircit, toujours en symétrie) */
    function kkFix(w, N, max, R, blk) {
        for (let k = 0; k < 200; k++) {
            const {runs, of} = kkRuns(N, w); let changed = false;
            for (let i = 0; i < N * N && !changed; i++) if (w[i] && of[i].some(x => runs[x].cells.length < 2)) { blk(Math.floor(i / N), i % N); changed = true; }
            for (const run of runs) { if (changed) break; if (run.cells.length > max) { const i = run.cells[1 + Math.floor(R() * (run.cells.length - 2))]; blk(Math.floor(i / N), i % N); changed = true; } }
            if (!changed) return true;
        }
        return false;
    }
    /** les ensembles de chiffres « parlants » d'une suite de len cases : leur somme n'a pas plus de K combinaisons */
    const GOOD = {};
    const goodOf = (len, K) => (GOOD[`${len}:${K}`] = GOOD[`${len}:${K}`] || COMBOS[len].flatMap(l => (l.length <= K ? l : [])));
    /** remplir les cases blanches (chiffres sans doublon dans une suite) ; chaque suite prend un ensemble parlant (K) quand c'est possible */
    function kkFill(N, w, R, K = 9) {
        const {runs, of} = kkRuns(N, w), cells = w.map((v, i) => (v ? i : -1)).filter(i => i >= 0), used = runs.map(() => 0), sol = Array(N * N).fill(0);
        const good = runs.map(run => goodOf(run.cells.length, K));
        let nodes = 0;
        const fits = x => { const p = used[x]; return good[x].some(g => (g & p) === p); };
        const go = k => {
            if (k === cells.length) return true; if (++nodes > 30000) return false;
            const i = cells[k], [a, b] = of[i];
            for (const d of shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], R)) {
                const bit = 1 << d; if ((used[a] | used[b]) & bit) continue;
                used[a] |= bit; used[b] |= bit; sol[i] = d;
                if (fits(a) && fits(b) && go(k + 1)) return true;
                used[a] &= ~bit; used[b] &= ~bit; sol[i] = 0;
            }
            return false;
        };
        return go(0) ? sol : null;
    }
    function kkClues(N, w, sol) {
        const down = Array(N * N).fill(0), right = Array(N * N).fill(0), {runs} = kkRuns(N, w);
        runs.forEach(run => { (run.dir === 'r' ? right : down)[run.clue] = run.cells.reduce((s, i) => s + sol[i], 0); });
        return {down, right};
    }
    /** les chiffres possibles d'une case blanche vide, d'après les sommes et les chiffres posés (fixed) */
    function kkCandsOf(runs, of, val, i) {
        let m = 1022;
        for (const x of of[i]) {
            const run = runs[x]; let placed = 0;
            for (const j of run.cells) if (val[j]) placed |= 1 << val[j];
            let u = 0; for (const c of COMBOS[run.cells.length][run.sum] || []) if ((c & placed) === placed) u |= c;
            m &= u & ~placed;
        }
        return m;
    }
    /** les solutions (au plus limit), à partir des chiffres fixés (fixed : [0|1…9]) */
    function kkSolve(s, {limit = 2, fixed = null, nodes: maxNodes = 300000} = {}) {
        const {runs, of} = kkRuns(s.N, s.white, s.down, s.right), val = fixed ? fixed.slice() : Array(s.N * s.N).fill(0), out = [];
        const cells = s.white.map((v, i) => (v ? i : -1)).filter(i => i >= 0), combos = runs.map(run => COMBOS[run.cells.length][run.sum] || []);
        const placed = runs.map(run => run.cells.reduce((m, j) => m | (val[j] ? 1 << val[j] : 0), 0)); let nodes = 0;
        if (combos.some(l => !l.length)) return out;
        const go = () => {
            if (out.length >= limit) return; if (++nodes > maxNodes) { out.cut = true; return; }
            const union = runs.map((_, x) => { let u = 0; const p = placed[x]; for (const c of combos[x]) if ((c & p) === p) u |= c; return u & ~p; });
            if (runs.some((run, x) => !union[x] && run.cells.some(j => !val[j]))) return;
            let best = -1, bm = 0, bc = 99;
            for (const i of cells) { if (val[i]) continue; const [a, b] = of[i], m = union[a] & union[b], k = bits(m); if (!k) return; if (k < bc) { bc = k; best = i; bm = m; if (k === 1) break; } }
            if (best < 0) { if (runs.every((run, x) => combos[x].includes(placed[x]))) out.push(val.slice()); return; }
            const [a, b] = of[best];
            for (let d = 1; d <= 9; d++) if (bm & (1 << d)) { val[best] = d; placed[a] |= 1 << d; placed[b] |= 1 << d; go(); val[best] = 0; placed[a] &= ~(1 << d); placed[b] &= ~(1 << d); if (out.length >= limit) return; }
        };
        go();
        return out;
    }
    function kkCreate(n, level, R) {
        n = KK_SIZES.includes(Number(n)) ? Number(n) : 7; level = KK_LV[level] ? level : 'moyen';
        const N = n + 1;
        for (let attempt = 0; attempt < 200; attempt++) {
            const w = kkPattern(n, level, R); if (!w) continue;
            const sol = kkFill(N, w, R, KK_LV[level].K) || kkFill(N, w, R, KK_LV[level].K + 2) || kkFill(N, w, R); if (!sol) continue;
            const {runs, of} = kkRuns(N, w), given = Array(N * N).fill(0), maxGiven = attempt < 40 ? 0 : n;
            for (let fix = 0; fix < (maxGiven ? 40 : 20); fix++) {
                const {down, right} = kkClues(N, w, sol), s = {N, n, level, white: w.slice(), down, right};
                const sols = kkSolve(s, {limit: 2, fixed: given.map((g, i) => (g ? sol[i] : 0)), nodes: 60000});
                if (sols.length === 1 && !sols.cut) return {...s, sol: sols[0], given: given.slice(), v: given.map((g, i) => (g ? sol[i] : 0)), notes: Array(N * N).fill(0)};
                if (sols.length < 2) break;
                const diff = sols[0].map((v, i) => (v !== sols[1][i] ? i : -1)).filter(i => i >= 0), i = diff[Math.floor(R() * diff.length)];
                if (maxGiven && fix >= 6) {
                    // toujours deux solutions : on donne le chiffre d'une case où elles diffèrent (au plus quelques-uns)
                    if (given.filter(Boolean).length >= maxGiven) break;
                    given[i] = 1; continue;
                }
                // deux solutions : on change le chiffre d'une case où elles diffèrent (sans doublon dans ses suites), les sommes changent
                let used = 0; of[i].forEach(x => runs[x].cells.forEach(j => { if (j !== i) used |= 1 << sol[j]; }));
                const free = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => !(used & (1 << d)) && d !== sol[i]);
                if (!free.length) continue;
                // les chiffres extrêmes (1, 2, 8, 9) rendent les sommes plus parlantes
                free.sort((a, b) => Math.abs(b - 5) - Math.abs(a - 5) || R() - 0.5);
                sol[i] = free[R() < 0.7 ? 0 : Math.floor(R() * free.length)];
            }
        }
        throw new Error('kakuro : pas de grille');
    }
    const kkWrong = s => s.v.map((v, i) => (v && v !== s.sol[i] ? i : -1)).filter(i => i >= 0);
    const kkWon = s => s.white.every((w, i) => !w || s.v[i] === s.sol[i]);
    /** les cases en double dans une suite, et les suites pleines dont la somme est fausse */
    function kkConflicts(s) {
        const {runs} = kkRuns(s.N, s.white, s.down, s.right), bad = new Set();
        for (const run of runs) {
            const seen = {}; run.cells.forEach(i => { const v = s.v[i]; if (v) (seen[v] = seen[v] || []).push(i); });
            Object.values(seen).forEach(l => { if (l.length > 1) l.forEach(i => bad.add(i)); });
            if (run.cells.every(i => s.v[i]) && run.cells.reduce((a, i) => a + s.v[i], 0) !== run.sum) run.cells.forEach(i => bad.add(i));
        }
        return [...bad];
    }
    function kkSet(s, i, v) { if (!s.white[i]) return false; if (s.v[i] === v) v = 0; s.v[i] = v; s.notes[i] = 0; if (v) { const {runs, of} = kkRuns(s.N, s.white); of[i].forEach(x => runs[x].cells.forEach(j => { s.notes[j] &= ~(1 << v); })); } return true; }
    const kkNote = (s, i, v) => { if (!s.white[i] || s.v[i]) return false; s.notes[i] ^= 1 << v; return true; };
    /** un conseil : une case fausse ; sinon une case qui n'a plus qu'un chiffre possible ; sinon une case de la solution */
    function kkHint(s) {
        const w = kkWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]], wrong: true};
        const {runs, of} = kkRuns(s.N, s.white, s.down, s.right);
        for (let i = 0; i < s.v.length; i++) if (s.white[i] && !s.v[i]) { const m = kkCandsOf(runs, of, s.v, i); if (bits(m) === 1) return {i, v: Math.log2(m), single: true}; }
        const i = s.white.findIndex((w, k) => w && !s.v[k]); return i < 0 ? null : {i, v: s.sol[i]};
    }
    /** les combinaisons possibles d'une suite (pour l'aide « combinaisons ») : [[1, 3], [2, 2]…] sans doublon */
    const kkCombos = (len, sum) => (COMBOS[len]?.[sum] || []).map(m => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => m & (1 << d)));
    const kakuro = {SIZES: KK_SIZES, LEVELS: Object.keys(KK_LV), runs: kkRuns, solve: kkSolve, create: kkCreate, wrong: kkWrong, won: kkWon, conflicts: kkConflicts, set: kkSet, note: kkNote, hint: kkHint, combos: kkCombos};

    /* ═════════ 🌉 Les ponts entre les îles ═════════
     * Des îles numérotées sur une grille W × H. On les relie par des ponts droits (horizontaux ou verticaux), 1 ou 2 entre deux îles, sans
     * croiser un autre pont ; chaque île a autant de ponts que son nombre ; toutes les îles doivent être reliées entre elles.
     * La partie : {W, H, level, isl: [{r, c, n}], edges: [[a, b]] (les paires d'îles qui se voient), cross: [[e…]], sol: [0|1|2], b: [0|1|2]} */
    const PN_SIZES = [7, 9, 11];
    const PN_LV = {facile: {fill: 0.16, dbl: 0.5, extra: 0.15}, moyen: {fill: 0.2, dbl: 0.45, extra: 0.3}, difficile: {fill: 0.24, dbl: 0.4, extra: 0.45}};
    /** les paires d'îles voisines (en ligne droite, sans île entre elles) et les ponts qui se croiseraient */
    function pnEdges(W, H, isl) {
        const at = new Map(isl.map((p, k) => [p.r * W + p.c, k])), edges = [], path = [];
        isl.forEach((p, a) => {
            for (const [dr, dc] of [[0, 1], [1, 0]]) {
                const cells = []; let r = p.r + dr, c = p.c + dc;
                while (r < H && c < W && !at.has(r * W + c)) { cells.push(r * W + c); r += dr; c += dc; }
                if (r < H && c < W && cells.length) { edges.push([a, at.get(r * W + c)]); path.push(cells); }
            }
        });
        const cross = edges.map(() => []);
        for (let e = 0; e < edges.length; e++) for (let f = e + 1; f < edges.length; f++) if (path[e].some(x => path[f].includes(x))) { cross[e].push(f); cross[f].push(e); }
        return {edges, cross, path};
    }
    /** les solutions (au plus limit) : propagation des bornes par île, interdit de croiser, puis on essaie ; tout doit être relié */
    function pnSolve(s, {limit = 2, maxNodes = 300000} = {}) {
        const {isl, edges, cross} = s, E = edges.length, out = [], inc = isl.map(() => []);
        edges.forEach(([a, b], e) => { inc[a].push(e); inc[b].push(e); });
        let nodes = 0;
        const linked = (hi, need) => { // les îles reliées par les ponts encore possibles (hi > 0) ; need : toutes ?
            const seen = new Set([0]), todo = [0];
            while (todo.length) { const a = todo.pop(); for (const e of inc[a]) if (hi[e] > 0) { const b = edges[e][0] === a ? edges[e][1] : edges[e][0]; if (!seen.has(b)) { seen.add(b); todo.push(b); } } }
            return !need || seen.size === isl.length;
        };
        function propagate(lo, hi) {
            for (let loop = 0; loop < 200; loop++) {
                let changed = false;
                for (let a = 0; a < isl.length; a++) {
                    let sl = 0, sh = 0; for (const e of inc[a]) { sl += lo[e]; sh += hi[e]; }
                    if (sl > isl[a].n || sh < isl[a].n) return false;
                    for (const e of inc[a]) {
                        const nlo = Math.max(lo[e], isl[a].n - (sh - hi[e])), nhi = Math.min(hi[e], isl[a].n - (sl - lo[e]));
                        if (nlo > nhi) return false;
                        if (nlo !== lo[e] || nhi !== hi[e]) { lo[e] = nlo; hi[e] = nhi; changed = true; }
                    }
                }
                for (let e = 0; e < E; e++) if (lo[e] > 0) for (const f of cross[e]) { if (lo[f] > 0) return false; if (hi[f]) { hi[f] = 0; changed = true; } }
                // deux îles de 1 (ou deux îles de 2 en double) ne peuvent pas se suffire l'une à l'autre, sauf s'il n'y a qu'elles
                if (isl.length > 2) for (let e = 0; e < E; e++) { const [a, b] = edges[e], na = isl[a].n, nb = isl[b].n; if (na === nb && na <= 2 && hi[e] >= na) { hi[e] = na - 1; changed = true; if (lo[e] > hi[e]) return false; } }
                if (!changed) return true;
            }
            return true;
        }
        function closedPart(lo) { // un groupe d'îles déjà toutes pleines, sans les autres : impossible
            const sum = isl.map(() => 0); edges.forEach(([a, b], e) => { sum[a] += lo[e]; sum[b] += lo[e]; });
            const seen = new Set();
            for (let st = 0; st < isl.length; st++) {
                if (seen.has(st)) continue; const comp = [st], todo = [st]; seen.add(st);
                while (todo.length) { const a = todo.pop(); for (const e of inc[a]) if (lo[e] > 0) { const b = edges[e][0] === a ? edges[e][1] : edges[e][0]; if (!seen.has(b)) { seen.add(b); comp.push(b); todo.push(b); } } }
                if (comp.length < isl.length && comp.every(a => sum[a] === isl[a].n)) return true;
            }
            return false;
        }
        function go(lo, hi) {
            if (out.length >= limit || ++nodes > maxNodes) return;
            if (!propagate(lo, hi) || !linked(hi, true) || closedPart(lo)) return;
            let e = -1, span = 9; for (let k = 0; k < E; k++) { const d = hi[k] - lo[k]; if (d > 0 && d < span) { span = d; e = k; } }
            if (e < 0) { out.push(lo.slice()); return; }
            for (let v = hi[e]; v >= lo[e]; v--) { const l2 = lo.slice(), h2 = hi.slice(); l2[e] = v; h2[e] = v; go(l2, h2); if (out.length >= limit) return; }
        }
        go(Array(E).fill(0), Array(E).fill(2));
        return out;
    }
    function pnCreate(size, level, R) {
        const W = PN_SIZES.includes(Number(size)) ? Number(size) : 9, H = W; level = PN_LV[level] ? level : 'moyen';
        const o = PN_LV[level], target = Math.max(5, Math.round(W * H * o.fill));
        for (let attempt = 0; attempt < 300; attempt++) {
            const g = Array(W * H).fill(0), isl = [], br = []; // g : 0 libre, 1 île, 2 pont
            const near = (r, c) => DIRS4.some(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr >= 0 && rr < H && cc >= 0 && cc < W && g[rr * W + cc] === 1; });
            const r0 = Math.floor(R() * H), c0 = Math.floor(R() * W); g[r0 * W + c0] = 1; isl.push({r: r0, c: c0});
            for (let tries = 0; tries < 600 && isl.length < target; tries++) {
                const a = Math.floor(R() * isl.length), [dr, dc] = DIRS4[Math.floor(R() * 4)], L = 2 + Math.floor(R() * Math.max(1, Math.min(5, W - 3)));
                const r = isl[a].r + dr * L, c = isl[a].c + dc * L;
                if (r < 0 || r >= H || c < 0 || c >= W || g[r * W + c] || near(r, c)) continue;
                let free = true; for (let k = 1; k < L; k++) if (g[(isl[a].r + dr * k) * W + isl[a].c + dc * k]) { free = false; break; }
                if (!free) continue;
                for (let k = 1; k < L; k++) g[(isl[a].r + dr * k) * W + isl[a].c + dc * k] = 2;
                g[r * W + c] = 1; isl.push({r, c}); br.push([a, isl.length - 1, R() < o.dbl ? 2 : 1]);
            }
            if (isl.length < target * 0.8) continue;
            // l'ordre de lecture (haut en bas, gauche à droite) pour les îles
            const order = isl.map((p, k) => k).sort((x, y) => isl[x].r - isl[y].r || isl[x].c - isl[y].c), rank = []; order.forEach((k, j) => { rank[k] = j; });
            const islands = order.map(k => ({...isl[k], n: 0})), {edges, cross, path} = pnEdges(W, H, islands), sol = Array(edges.length).fill(0);
            const key = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`), eIdx = new Map(edges.map(([a, b], e) => [key(a, b), e]));
            let bad = false;
            for (const [a, b, k] of br) { const e = eIdx.get(key(rank[a], rank[b])); if (e == null) { bad = true; break; } sol[e] = k; }
            if (bad) continue;
            // quelques ponts en plus, entre îles qui se voient, sans croiser
            shuffle([...edges.keys()], R).forEach(e => { if (!sol[e] && R() < o.extra && !cross[e].some(f => sol[f])) sol[e] = R() < o.dbl / 2 ? 2 : 1; });
            edges.forEach(([a, b], e) => { islands[a].n += sol[e]; islands[b].n += sol[e]; });
            const s = {W, H, level, isl: islands, edges, cross, path};
            const sols = pnSolve(s, {limit: 2});
            if (sols.length === 1) return {...s, sol: sols[0], b: Array(edges.length).fill(0)};
        }
        throw new Error('ponts : pas de grille');
    }
    const pnCount = (s, b = s.b) => { const out = s.isl.map(() => 0); s.edges.forEach(([a, c], e) => { out[a] += b[e]; out[c] += b[e]; }); return out; };
    const pnBlocked = (s, e, b = s.b) => s.cross[e].find(f => b[f] > 0);
    /** ajouter un pont (0 → 1 → 2 → 0) ; refusé (rend false) s'il croise un pont déjà posé */
    function pnCycle(s, e, back = false) {
        if (e == null || e < 0 || e >= s.edges.length) return false;
        const v = (s.b[e] + (back ? 2 : 1)) % 3;
        if (v > 0 && s.b[e] === 0 && pnBlocked(s, e) != null) return false;
        s.b[e] = v; return true;
    }
    const pnEdgeOf = (s, a, b) => s.edges.findIndex(([x, y]) => (x === a && y === b) || (x === b && y === a));
    function pnLinked(s, b = s.b) {
        const seen = new Set([0]), todo = [0];
        while (todo.length) { const a = todo.pop(); s.edges.forEach(([x, y], e) => { if (b[e] > 0 && (x === a || y === a)) { const o = x === a ? y : x; if (!seen.has(o)) { seen.add(o); todo.push(o); } } }); }
        return seen.size === s.isl.length;
    }
    const pnWon = s => pnCount(s).every((k, a) => k === s.isl[a].n) && s.edges.every((_, e) => !s.b[e] || pnBlocked(s, e) == null) && pnLinked(s);
    const pnWrong = s => s.b.map((v, e) => (v > s.sol[e] ? e : -1)).filter(e => e >= 0);
    /** un conseil : enlever un pont en trop ; sinon poser un pont de la solution */
    function pnHint(s) {
        const w = pnWrong(s); if (w.length) return {e: w[0], v: s.sol[w[0]], wrong: true};
        const e = s.b.findIndex((v, k) => v < s.sol[k]); return e < 0 ? null : {e, v: s.sol[e]};
    }
    const ponts = {SIZES: PN_SIZES, LEVELS: Object.keys(PN_LV), edgesOf: pnEdges, solve: pnSolve, create: pnCreate, count: pnCount, cycle: pnCycle, edgeOf: pnEdgeOf, blocked: pnBlocked, linked: pnLinked, won: pnWon, wrong: pnWrong, hint: pnHint};

    /* ═════════ 🔲 Grille binaire ═════════
     * Une grille n × n de 0 et de 1 : jamais trois pareils à la suite (en ligne ou en colonne), autant de 0 que de 1 dans chaque ligne et
     * chaque colonne, et deux lignes (ou deux colonnes) jamais identiques. La partie : {n, level, sol: [0/1], given: [0/1], v: [−1|0|1]} */
    const BN_SIZES = [6, 8, 10, 12];
    const bnLines = n => { const L = []; for (let r = 0; r < n; r++) L.push(Array.from({length: n}, (_, c) => r * n + c)); for (let c = 0; c < n; c++) L.push(Array.from({length: n}, (_, r) => r * n + c)); return L; };
    const LINES = {};
    const linesOf = n => (LINES[n] = LINES[n] || bnLines(n));
    /** la logique sans deviner (paires, trous, comptes, lignes complètes à ne pas copier) ; rend false si contradiction */
    function bnPropagate(n, v) {
        const L = linesOf(n), half = n / 2;
        for (let loop = 0; loop < 400; loop++) {
            let changed = false;
            const put = (i, x) => { if (v[i] === x) return true; if (v[i] >= 0) return false; v[i] = x; changed = true; return true; };
            for (const line of L) {
                for (let k = 0; k + 2 < n; k++) {
                    const [a, b, c] = [v[line[k]], v[line[k + 1]], v[line[k + 2]]];
                    if (a >= 0 && a === b && c === a) return false;
                    if (a >= 0 && a === b && !put(line[k + 2], 1 - a)) return false;
                    if (b >= 0 && b === c && !put(line[k], 1 - b)) return false;
                    if (a >= 0 && a === c && !put(line[k + 1], 1 - a)) return false;
                }
                let z = 0, o = 0; for (const i of line) { if (v[i] === 0) z++; else if (v[i] === 1) o++; }
                if (z > half || o > half) return false;
                if (z === half && o < half) { for (const i of line) if (v[i] < 0) put(i, 1); }
                else if (o === half && z < half) { for (const i of line) if (v[i] < 0) put(i, 0); }
            }
            // deux lignes complètes identiques : interdit ; une ligne à deux trous près d'une ligne complète : on évite la copie
            for (const group of [L.slice(0, n), L.slice(n)]) {
                const full = group.filter(l => l.every(i => v[i] >= 0)), seen = new Set();
                for (const l of full) { const k = l.map(i => v[i]).join(''); if (seen.has(k)) return false; seen.add(k); }
                for (const l of group) {
                    const empty = l.filter(i => v[i] < 0); if (empty.length !== 2) continue;
                    for (const f of full) {
                        if (!l.every((i, k) => v[i] < 0 || v[i] === v[f[k]])) continue;
                        // la copie de f est la seule façon de compléter avec ces deux valeurs ; les deux trous prennent l'inverse
                        const ks = l.map((i, k) => (v[i] < 0 ? k : -1)).filter(k => k >= 0);
                        if (v[f[ks[0]]] !== v[f[ks[1]]]) { put(l[ks[0]], 1 - v[f[ks[0]]]); put(l[ks[1]], 1 - v[f[ks[1]]]); }
                    }
                }
            }
            if (!changed) return true;
        }
        return true;
    }
    function bnValid(n, v) {
        if (v.some(x => x < 0)) return false;
        const t = v.slice(); return bnPropagate(n, t);
    }
    /** les solutions (au plus limit) */
    function bnSolve(n, start, {limit = 2, maxNodes = 200000, R = null} = {}) {
        const out = []; let nodes = 0;
        const go = v => {
            if (out.length >= limit || ++nodes > maxNodes) return;
            if (!bnPropagate(n, v)) return;
            const i = v.indexOf(-1);
            if (i < 0) { if (bnValid(n, v)) out.push(v.slice()); return; }
            const first = R ? (R() < 0.5 ? 0 : 1) : 0;
            for (const x of [first, 1 - first]) { const w = v.slice(); w[i] = x; go(w); if (out.length >= limit) return; }
        };
        go(start.slice());
        return out;
    }
    /** se résout-elle sans deviner ? */
    const bnLogic = (n, v) => { const w = v.slice(); return bnPropagate(n, w) && w.every(x => x >= 0); };
    const BN_KEEP = {facile: 0.5, moyen: 0, difficile: 0};
    function bnCreate(n, level, R) {
        n = BN_SIZES.includes(Number(n)) ? Number(n) : 8; level = level in BN_KEEP ? level : 'moyen';
        for (let attempt = 0; attempt < 20; attempt++) {
            const full = bnSolve(n, Array(n * n).fill(-1), {limit: 1, R})[0]; if (!full) continue;
            const v = full.slice(), keepMin = Math.round(n * n * BN_KEEP[level] * 0.5);
            for (const i of shuffle([...Array(n * n).keys()], R)) {
                if (v.filter(x => x >= 0).length <= keepMin + (level === 'facile' ? n * n * 0.18 : 0)) break;
                const keep = v[i]; v[i] = -1;
                const ok = level === 'difficile' ? bnSolve(n, v, {limit: 2}).length === 1 : bnLogic(n, v);
                if (!ok) v[i] = keep;
            }
            if (bnSolve(n, v, {limit: 2}).length !== 1) continue;
            return {n, level, sol: full, given: v.map(x => (x >= 0 ? 1 : 0)), v};
        }
        throw new Error('binaire : pas de grille');
    }
    /** les cases en faute : trois pareils, trop de 0 ou de 1, deux lignes (ou colonnes) pleines identiques */
    function bnConflicts(s) {
        const n = s.n, v = s.v, L = linesOf(n), bad = new Set();
        for (const line of L) {
            for (let k = 0; k + 2 < n; k++) { const a = v[line[k]]; if (a >= 0 && a === v[line[k + 1]] && a === v[line[k + 2]]) [0, 1, 2].forEach(d => bad.add(line[k + d])); }
            for (const x of [0, 1]) if (line.filter(i => v[i] === x).length > n / 2) line.forEach(i => { if (v[i] === x) bad.add(i); });
        }
        for (const group of [L.slice(0, n), L.slice(n)]) {
            const full = group.filter(l => l.every(i => v[i] >= 0));
            for (let a = 0; a < full.length; a++) for (let b = a + 1; b < full.length; b++) if (full[a].every((i, k) => v[i] === v[full[b][k]])) [...full[a], ...full[b]].forEach(i => bad.add(i));
        }
        return [...bad];
    }
    const bnWrong = s => s.v.map((x, i) => (x >= 0 && x !== s.sol[i] ? i : -1)).filter(i => i >= 0);
    const bnWon = s => s.v.every((x, i) => x === s.sol[i]);
    /** clic : vide → 0 → 1 → vide (back : dans l'autre sens) */
    function bnCycle(s, i, back = false) { if (s.given[i]) return false; const order = [-1, 0, 1], k = order.indexOf(s.v[i]); s.v[i] = order[(k + (back ? 2 : 1)) % 3]; return true; }
    /** un conseil : une case fausse ; sinon une case que la logique trouve ; sinon une case de la solution */
    function bnHint(s) {
        const w = bnWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]], wrong: true};
        const t = s.v.slice(); bnPropagate(s.n, t);
        for (let i = 0; i < t.length; i++) if (s.v[i] < 0 && t[i] >= 0 && t[i] === s.sol[i]) return {i, v: t[i], logic: true};
        const i = s.v.indexOf(-1); return i < 0 ? null : {i, v: s.sol[i]};
    }
    const binaire = {SIZES: BN_SIZES, LEVELS: Object.keys(BN_KEEP), propagate: bnPropagate, solve: bnSolve, logic: bnLogic, create: bnCreate, conflicts: bnConflicts, wrong: bnWrong, won: bnWon, cycle: bnCycle, hint: bnHint};

    /* ═════════ ≶ Plus grand, plus petit ═════════
     * Une grille latine n × n (chaque chiffre de 1 à n une fois par ligne et par colonne) ; entre certaines cases voisines, un signe < ou >.
     * La partie : {n, level, sol: [1…n], given: [0/1], v: [0|1…n], h: [n × (n−1) : 0 rien, 1 « < », 2 « > »], vt: [(n−1) × n : 0, 1 « ∧ » (haut < bas), 2 « ∨ »], notes} */
    const SG_SIZES = [4, 5, 6, 7];
    const SG_LV = {facile: {signs: 0.7, givens: 0.2}, moyen: {signs: 0.5, givens: 0.08}, difficile: {signs: 0.35, givens: 0}};
    function sgLatin(n, R) {
        // un carré latin au hasard : on remplit case par case, chiffres mélangés (petites tailles : rapide)
        const g = Array(n * n).fill(0);
        const go = i => {
            if (i === n * n) return true; const r = Math.floor(i / n), c = i % n;
            for (const d of shuffle([...Array(n)].map((_, k) => k + 1), R)) {
                let ok = true; for (let k = 0; k < n && ok; k++) if (g[r * n + k] === d || g[k * n + c] === d) ok = false;
                if (!ok) continue; g[i] = d; if (go(i + 1)) return true; g[i] = 0;
            }
            return false;
        };
        go(0); return g;
    }
    /** les contraintes « a < b » sous forme de paires de cases [petite, grande] */
    function sgPairs(s) {
        const n = s.n, out = [];
        for (let r = 0; r < n; r++) for (let c = 0; c < n - 1; c++) { const k = s.h[r * (n - 1) + c], a = r * n + c, b = a + 1; if (k === 1) out.push([a, b]); else if (k === 2) out.push([b, a]); }
        for (let r = 0; r < n - 1; r++) for (let c = 0; c < n; c++) { const k = s.vt[r * n + c], a = r * n + c, b = a + n; if (k === 1) out.push([a, b]); else if (k === 2) out.push([b, a]); }
        return out;
    }
    function sgSolve(s, {limit = 2, fixed = null, maxNodes = 300000} = {}) {
        const n = s.n, N = n * n, full = (1 << (n + 1)) - 2, pairs = sgPairs(s), out = [];
        const dom = Array(N).fill(full), start = fixed || s.v.map((x, i) => (s.given?.[i] ? s.sol?.[i] || x : x));
        const lt = Array.from({length: N}, () => []), gt = Array.from({length: N}, () => []);
        pairs.forEach(([a, b]) => { lt[a].push(b); gt[b].push(a); });
        let nodes = 0;
        const maxBit = m => 31 - Math.clz32(m), minBit = m => 31 - Math.clz32(m & -m);
        function prop(d) {
            for (let loop = 0; loop < 100; loop++) {
                let changed = false;
                for (let i = 0; i < N; i++) {
                    if (!d[i]) return false;
                    let m = d[i];
                    for (const j of lt[i]) m &= (1 << maxBit(d[j])) - 1; // plus petit que le plus grand possible de j
                    for (const j of gt[i]) m &= ~((2 << minBit(d[j])) - 1);
                    if (bits(m) === 1) { const r = Math.floor(i / n), c = i % n; for (let k = 0; k < n; k++) { const a = r * n + k, b = k * n + c; if (a !== i && (d[a] & m)) { d[a] &= ~m; changed = true; if (!d[a]) return false; } if (b !== i && (d[b] & m)) { d[b] &= ~m; changed = true; if (!d[b]) return false; } } }
                    if (m !== d[i]) { d[i] = m; changed = true; if (!m) return false; }
                }
                // un chiffre qui n'a plus qu'une place dans une ligne ou une colonne
                for (let k = 0; k < n; k++) for (let x = 1; x <= n; x++) {
                    const bit = 1 << x;
                    for (const line of [Array.from({length: n}, (_, c) => k * n + c), Array.from({length: n}, (_, r) => r * n + k)]) {
                        const at = line.filter(i => d[i] & bit); if (!at.length) return false;
                        if (at.length === 1 && d[at[0]] !== bit) { d[at[0]] = bit; changed = true; }
                    }
                }
                if (!changed) return true;
            }
            return true;
        }
        function go(d) {
            if (out.length >= limit || ++nodes > maxNodes) return;
            if (!prop(d)) return;
            let best = -1, bc = 99; for (let i = 0; i < N; i++) { const k = bits(d[i]); if (k > 1 && k < bc) { bc = k; best = i; } }
            if (best < 0) { out.push(d.map(m => Math.log2(m))); return; }
            for (let x = 1; x <= n; x++) if (d[best] & (1 << x)) { const e = d.slice(); e[best] = 1 << x; go(e); if (out.length >= limit) return; }
        }
        start.forEach((x, i) => { if (x > 0) dom[i] = 1 << x; });
        go(dom);
        return out;
    }
    function sgCreate(n, level, R) {
        n = SG_SIZES.includes(Number(n)) ? Number(n) : 5; level = SG_LV[level] ? level : 'moyen';
        const o = SG_LV[level];
        for (let attempt = 0; attempt < 30; attempt++) {
            const sol = sgLatin(n, R), s = {n, level, sol, given: Array(n * n).fill(0), v: Array(n * n).fill(0), h: Array(n * (n - 1)).fill(0), vt: Array((n - 1) * n).fill(0), notes: Array(n * n).fill(0)};
            for (let r = 0; r < n; r++) for (let c = 0; c < n - 1; c++) s.h[r * (n - 1) + c] = sol[r * n + c] < sol[r * n + c + 1] ? 1 : 2;
            for (let r = 0; r < n - 1; r++) for (let c = 0; c < n; c++) s.vt[r * n + c] = sol[r * n + c] < sol[(r + 1) * n + c] ? 1 : 2;
            const unique = () => sgSolve(s, {limit: 2, fixed: s.given.map((g, i) => (g ? sol[i] : 0))}).length === 1;
            // on part de tous les signes et de chiffres donnés, puis on retire tant que la solution reste unique
            shuffle([...Array(n * n).keys()], R).slice(0, Math.ceil(n * n * 0.35)).forEach(i => { s.given[i] = 1; });
            if (!unique()) continue;
            const items = shuffle([...s.h.map((_, k) => ['h', k]), ...s.vt.map((_, k) => ['vt', k]), ...s.given.map((g, k) => (g ? ['g', k] : null)).filter(Boolean)], R);
            const nSigns = s.h.length + s.vt.length, keepSigns = Math.round(nSigns * o.signs), keepGiv = Math.round(n * n * o.givens);
            const count = () => [s.h.filter(Boolean).length + s.vt.filter(Boolean).length, s.given.filter(Boolean).length];
            for (const [kind, k] of items) {
                const [ns, ng] = count();
                if (kind === 'g' ? ng <= keepGiv : ns <= keepSigns) continue;
                if (kind === 'g') { s.given[k] = 0; if (!unique()) s.given[k] = 1; } else { const old = s[kind][k]; s[kind][k] = 0; if (!unique()) s[kind][k] = old; }
            }
            s.v = s.given.map((g, i) => (g ? sol[i] : 0));
            return s;
        }
        throw new Error('signes : pas de grille');
    }
    const sgPeers = (s, i) => { const n = s.n, r = Math.floor(i / n), c = i % n, out = []; for (let k = 0; k < n; k++) { if (k !== c) out.push(r * n + k); if (k !== r) out.push(k * n + c); } return out; };
    /** les cases fautives : un chiffre en double dans sa ligne ou sa colonne, ou un signe < > pas respecté */
    function sgConflicts(s) {
        const bad = new Set();
        s.v.forEach((x, i) => { if (x && sgPeers(s, i).some(j => s.v[j] === x)) bad.add(i); });
        sgPairs(s).forEach(([a, b]) => { if (s.v[a] && s.v[b] && s.v[a] >= s.v[b]) { bad.add(a); bad.add(b); } });
        return [...bad];
    }
    const sgWrong = s => s.v.map((x, i) => (x && x !== s.sol[i] ? i : -1)).filter(i => i >= 0);
    const sgWon = s => s.v.every((x, i) => x === s.sol[i]);
    function sgSet(s, i, x) { if (s.given[i]) return false; if (s.v[i] === x) x = 0; s.v[i] = x; s.notes[i] = 0; if (x) sgPeers(s, i).forEach(j => { s.notes[j] &= ~(1 << x); }); return true; }
    const sgNote = (s, i, x) => { if (s.given[i] || s.v[i]) return false; s.notes[i] ^= 1 << x; return true; };
    /** un conseil : une case fausse ; sinon une case sûre (un seul chiffre possible après la logique) ; sinon une case de la solution */
    function sgHint(s) {
        const w = sgWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]], wrong: true};
        const n = s.n, full = (1 << (n + 1)) - 2;
        for (let i = 0; i < n * n; i++) {
            if (s.v[i]) continue;
            let m = full; sgPeers(s, i).forEach(j => { if (s.v[j]) m &= ~(1 << s.v[j]); });
            for (const [a, b] of sgPairs(s)) { if (a === i && s.v[b]) m &= (1 << s.v[b]) - 1; if (b === i && s.v[a]) m &= ~((2 << s.v[a]) - 1); }
            if (bits(m) === 1) return {i, v: Math.log2(m), single: true};
        }
        const i = s.v.findIndex(x => !x); return i < 0 ? null : {i, v: s.sol[i]};
    }
    const signes = {SIZES: SG_SIZES, LEVELS: Object.keys(SG_LV), pairs: sgPairs, solve: sgSolve, create: sgCreate, peers: sgPeers, conflicts: sgConflicts, wrong: sgWrong, won: sgWon, set: sgSet, note: sgNote, hint: sgHint};

    /* ═════════ 🚗 Embouteillage ═════════
     * Un parking 6 × 6 ; la voiture rouge (A) sur la 3e ligne doit sortir par la droite. Les voitures (2 cases) et les camions (3 cases)
     * glissent seulement dans leur sens. Un coup = un véhicule déplacé, de autant de cases qu'on veut.
     * Un niveau : 36 lettres ('.' vide, 'A' la voiture rouge, 'B'…'Z' les autres) et le nombre minimum de coups (vérifié par le test).
     * La partie : {lv, cars: [{id, r, c, len, h}], moves, last} — cars[0] est la voiture rouge. */
    const BC_EXIT = 2, BC_N = 6;
    const BC_LEVELS = [
        ['F.HBB.F.H..GE.AADGE.J.D.IIJ...CC....', 3], ['...BB.....ED..AAED.G.....G..FH.CC.FH', 4], ['..DDKKGGEEC...AACJB..IIJB..FF...HHH.', 5], ['........CCEE.AAF.B...F.B..IIGGDD..HH', 6],
        ['K..II.K.HHB.AAE.B...E.JJG.FFFDG..CCD', 7], ['.KK..BEHHFFBE.AADGIIILDG.JJL.G...LCC', 7], ['.D.JJ..DCCCFAA..HFBB..H.KEEII.K.LLGG', 8], ['..BB.......FH.AACFHEEECF...DGG...D..', 9],
        ['..FBGGNNFBEM.AAIEMJJ.ILL..D.CHKKD.CH', 10], ['..GGMMEECCF.KBAAFHKBNNFHLJJI..L..IDD', 10], ['.........GBC.AAGBC.HH.B..DFEE..DFIII', 11], ['DFF.H.D...HIAAJ..I.BJ.EK.BCCEK.GGG..', 12],
        ['...HII.F.HKKCFAA.LCJBB.L.JD..EGGD..E', 13], ['....F.....FDBAA.FDBCCEEG.I...G.I.HHH', 13], ['.I.MM..IBBEJ.AALEJHHGL...DGCCC.DKKFF', 14], ['..DEMMF.DE..FAAK..LHHKCILJBBCI.J.GG.', 15],
        ['DGKKLLDGEEEIFAABNIF.HBN.F.H.M.CCJJM.', 15], ['FFHHHLJJ...LAA.ED.KCCED.K.GEBBIIG...', 16], ['DD.BCCHH.BJJ.AAB.L.EGGGL.EI.FFKKI...', 16], ['N..FHHNEEFGDAAI.GD.JI.ML.JKKMLBBBCC.', 17],
        ['...E.....EG.AAIFGDJBIF.DJBICCD....HH', 17], ['IKKM..IL.MCCHLAAB.HDD.BGH.EFFGJJE...', 18], ['...KCCDM.KFJDMAAFJLEEEFJL.HIIIBBHGG.', 18], ['.DD.I..H..IKEHAAIKEFJJJ.EFCG....CGBB', 19],
        ['.EELL...CCDB..AADBFFIIDBM..KGGMHHKJJ', 20], ['.IIIE...KJE.AAKJ.GF.DJ.GFHDBBG.H.CC.', 20], ['FFDEGJ..DEGJ.HAAG..HC..I..CKKI...BB.', 21], ['BNNM..BF.MDDBFAA.KLLHJ.KE.HJCCE.GGII', 21],
        ['.FHHHK.FMMCKAAB.CJL.BGDJLEEGD....GII', 22], ['..DMOOHHDMKNE.AAKNE.JJCCIILLLGFF.BBG', 22], ['EDDJGKE..JGKAAM.GN.IMFFN.IHHBB.CCLL.', 23], ['H..GCCHKKGF.HAABFIDDEBFI..EJJILL....', 23],
        ['FFIIIEKKCCCEAA..GMDHH.GMD.L.BBJJL...', 24], ['.IILL.FFDDBK.AAGBKCJJGB.C.MEE.HHM...', 25], ['.JJ...GFBBH.GFAAHKIELLHKIECMDDNNCM..', 26], ['.CNNBBHC.JGGHAAJ..ELLIIME.FDDM..FKKK', 29],
    ];
    /** un niveau en véhicules : la voiture rouge d'abord */
    function bcParse(str) {
        const by = new Map();
        [...str].forEach((ch, i) => { if (ch === '.') return; (by.get(ch) || by.set(ch, []).get(ch)).push(i); });
        const cars = [...by.entries()].sort((a, b) => (a[0] === 'A' ? -1 : b[0] === 'A' ? 1 : a[0] < b[0] ? -1 : 1)).map(([id, l]) => {
            l.sort((a, b) => a - b); const r = Math.floor(l[0] / BC_N), c = l[0] % BC_N, h = l.length > 1 && l[1] === l[0] + 1;
            return {id, r, c, len: l.length, h};
        });
        return cars;
    }
    const bcGrid = cars => { const g = Array(BC_N * BC_N).fill(-1); cars.forEach((v, k) => { for (let j = 0; j < v.len; j++) g[(v.r + (v.h ? 0 : j)) * BC_N + v.c + (v.h ? j : 0)] = k; }); return g; };
    const bcKey = cars => cars.map(v => (v.h ? v.c : v.r)).join('');
    const bcWonCars = cars => cars[0].c + cars[0].len === BC_N;
    /** les déplacements possibles d'un véhicule : [−k…, +k…] (en cases, sans sauter un autre) */
    function bcRange(cars, k, g = bcGrid(cars)) {
        const v = cars[k], out = [];
        for (const dir of [-1, 1]) for (let d = 1; d < BC_N; d++) {
            const r = v.h ? v.r : dir < 0 ? v.r - d : v.r + v.len - 1 + d, c = v.h ? (dir < 0 ? v.c - d : v.c + v.len - 1 + d) : v.c;
            if (r < 0 || r >= BC_N || c < 0 || c >= BC_N || g[r * BC_N + c] >= 0) break;
            out.push(dir * d);
        }
        return out;
    }
    const bcMoved = (cars, k, d) => cars.map((v, j) => (j === k ? {...v, r: v.h ? v.r : v.r + d, c: v.h ? v.c + d : v.c} : v));
    /** le plus court chemin (en coups) vers la sortie : [[véhicule, déplacement]…] ; null si impossible */
    function bcSolve(cars, {maxStates = 400000} = {}) {
        if (bcWonCars(cars)) return [];
        const start = bcKey(cars), prev = new Map([[start, null]]); let queue = [cars];
        while (queue.length && prev.size < maxStates) {
            const next = [];
            for (const cs of queue) {
                const g = bcGrid(cs), kk = bcKey(cs);
                for (let k = 0; k < cs.length; k++) for (const d of bcRange(cs, k, g)) {
                    const ns = bcMoved(cs, k, d), key = bcKey(ns); if (prev.has(key)) continue;
                    prev.set(key, [kk, k, d]);
                    if (bcWonCars(ns)) { const path = []; let cur = key; while (prev.get(cur)) { const [p, a, b] = prev.get(cur); path.unshift([a, b]); cur = p; } return path; }
                    next.push(ns);
                }
            }
            queue = next;
        }
        return null;
    }
    const bcCreate = lv => { lv = Math.max(0, Math.min(BC_LEVELS.length - 1, Math.floor(Number(lv) || 0))); return {lv, cars: bcParse(BC_LEVELS[lv][0]), moves: 0, last: -1}; };
    /** déplacer le véhicule k de d cases (si le chemin est libre) ; deux glissements de suite du même véhicule comptent pour un coup */
    function bcMove(s, k, d) {
        if (!d || !bcRange(s.cars, k).includes(d)) return false;
        s.cars = bcMoved(s.cars, k, d);
        if (s.last !== k) { s.moves++; s.last = k; }
        return true;
    }
    const bcWon = s => bcWonCars(s.cars);
    const bcMin = lv => BC_LEVELS[lv]?.[1] || 0;
    /** un conseil : le prochain coup d'une solution la plus courte */
    function bcHint(s) { const p = bcSolve(s.cars); return p === null ? null : p.length ? {k: p[0][0], d: p[0][1], left: p.length} : null; }
    /** le générateur qui a fait les niveaux (gardé pour en refaire) : la position la plus éloignée de la sortie dans un ensemble de positions */
    function bcHardest(cars) {
        const seen = new Map([[bcKey(cars), cars]]); let queue = [cars];
        while (queue.length && seen.size < 200000) { const next = []; for (const cs of queue) { const g = bcGrid(cs); for (let k = 0; k < cs.length; k++) for (const d of bcRange(cs, k, g)) { const ns = bcMoved(cs, k, d), key = bcKey(ns); if (!seen.has(key)) { seen.set(key, ns); next.push(ns); } } } queue = next; }
        if (queue.length) return null; // trop d'états : on ne connaît pas toutes les sorties, la distance serait fausse
        const dist = new Map(); let front = [...seen.values()].filter(bcWonCars); front.forEach(cs => dist.set(bcKey(cs), 0));
        let far = front[0], best = 0;
        while (front.length) { const next = []; for (const cs of front) { const g = bcGrid(cs), dd = dist.get(bcKey(cs)); for (let k = 0; k < cs.length; k++) for (const d of bcRange(cs, k, g)) { const ns = bcMoved(cs, k, d), key = bcKey(ns); if (!dist.has(key)) { dist.set(key, dd + 1); next.push(ns); if (dd + 1 > best) { best = dd + 1; far = ns; } } } } front = next; }
        return far ? {cars: far, min: best} : null;
    }
    const bcString = cars => { const g = bcGrid(cars), ids = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'; return g.map(k => (k < 0 ? '.' : ids[k])).join(''); };
    const bouchons = {N: BC_N, EXIT: BC_EXIT, LEVELS: BC_LEVELS, count: BC_LEVELS.length, parse: bcParse, grid: bcGrid, range: bcRange, solve: bcSolve, create: bcCreate, move: bcMove, won: bcWon, min: bcMin, hint: bcHint, hardest: bcHardest, toString: bcString};

    const API = {kakuro, ponts, binaire, signes, bouchons};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_CASSE_TETE2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
