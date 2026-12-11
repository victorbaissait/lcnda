/* LCNDA — 🧠 Casse-tête solo, 3e série (➰ La boucle, 🏝 Îles et mer, 🌑 Ombres) : les moteurs, sans écran.
 * Testés dans Node (tests/test-jeux-casse-tete4a.js). Tous les états sont de simples objets JSON (gardés avec la partie).
 * Chaque grille est générée au hasard (graine de la partie) et n'a qu'UNE solution, vérifiée par un solveur qui compte les solutions.
 * window.LCNDA_CASSE_TETE4A = {boucle, iles, ombres}
 */
(function (root) {
    'use strict';
    const shuffle = (a, R) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    const DIRS4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    /** les cases w[i] truthy se touchent-elles toutes (par un côté) ? */
    function connected(w, W, H) {
        const start = w.findIndex(Boolean); if (start < 0) return false;
        const seen = new Uint8Array(W * H), todo = [start]; seen[start] = 1; let n = 1;
        while (todo.length) { const i = todo.pop(), r = Math.floor(i / W), c = i % W; for (const [dr, dc] of DIRS4) { const rr = r + dr, cc = c + dc, j = rr * W + cc; if (rr >= 0 && rr < H && cc >= 0 && cc < W && w[j] && !seen[j]) { seen[j] = 1; n++; todo.push(j); } } }
        let all = 0; for (const x of w) if (x) all++;
        return n === all;
    }
    const neighbours = (i, W, H) => { const r = Math.floor(i / W), c = i % W, out = []; if (r > 0) out.push(i - W); if (r < H - 1) out.push(i + W); if (c > 0) out.push(i - 1); if (c < W - 1) out.push(i + 1); return out; };

    /* ═════════ ➰ La boucle ═════════
     * Une grille W × H de cases ; on trace sur les traits (entre les points) une seule boucle fermée, sans croisement ni embranchement.
     * Un chiffre dans une case = le nombre de ses 4 côtés pris par la boucle.
     * Les traits : d'abord les horizontaux (r de 0 à H, c de 0 à W − 1 : r * W + c), puis les verticaux (NH + r * (W + 1) + c).
     * La partie : {W, H, level, clue: [-1 | 0…3], sol: [0|1] par trait, e: [0 vide | 1 trait | 2 croix] par trait} */
    const BL_SIZES = [5, 6, 7, 8, 10];
    const BL_LV = {facile: {how: 'simple', keep: 0.5}, moyen: {how: 'essai', keep: 0}, difficile: {how: 'complet', keep: 0}};
    const TOPO = {};
    function blTopo(W, H) {
        const key = `${W}x${H}`; if (TOPO[key]) return TOPO[key];
        const NH = (H + 1) * W, E = NH + H * (W + 1), V = (H + 1) * (W + 1);
        const hE = (r, c) => r * W + c, vE = (r, c) => NH + r * (W + 1) + c, vid = (r, c) => r * (W + 1) + c;
        const cellEdges = [], edgeVerts = [], vertEdges = Array.from({length: V}, () => []), edgeCells = Array.from({length: E}, () => []);
        for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const ce = [hE(r, c), hE(r + 1, c), vE(r, c), vE(r, c + 1)]; cellEdges.push(ce); ce.forEach(e => edgeCells[e].push(r * W + c)); }
        for (let r = 0; r <= H; r++) for (let c = 0; c < W; c++) edgeVerts[hE(r, c)] = [vid(r, c), vid(r, c + 1)];
        for (let r = 0; r < H; r++) for (let c = 0; c <= W; c++) edgeVerts[vE(r, c)] = [vid(r, c), vid(r + 1, c)];
        edgeVerts.forEach(([a, b], e) => { vertEdges[a].push(e); vertEdges[b].push(e); });
        /** le trait entre deux points voisins (ou -1) */
        const between = (a, b) => { for (const e of vertEdges[a]) { const [x, y] = edgeVerts[e]; if ((x === a && y === b) || (x === b && y === a)) return e; } return -1; };
        return (TOPO[key] = {W, H, NH, E, V, cellEdges, edgeVerts, vertEdges, edgeCells, between, hE, vE});
    }
    /** une région de cases d'un seul tenant, sans trou ni pincement : son bord est une seule boucle */
    function blRegion(W, H, R, fill) {
        const N = W * H, ins = new Uint8Array(N), at = (r, c) => (r >= 0 && r < H && c >= 0 && c < W ? ins[r * W + c] : 0);
        let count = 0;
        const valid = () => {
            for (let r = 0; r <= H; r++) for (let c = 0; c <= W; c++) { const a = at(r - 1, c - 1), b = at(r - 1, c), d = at(r, c - 1), e = at(r, c); if ((a && e && !b && !d) || (b && d && !a && !e)) return false; }
            const seen = new Uint8Array(N), todo = []; let n = 0;
            for (let i = 0; i < N; i++) { const r = Math.floor(i / W), c = i % W; if (!ins[i] && (r === 0 || c === 0 || r === H - 1 || c === W - 1)) { seen[i] = 1; n++; todo.push(i); } }
            while (todo.length) { const i = todo.pop(); for (const j of neighbours(i, W, H)) if (!ins[j] && !seen[j]) { seen[j] = 1; n++; todo.push(j); } }
            return n === N - count;
        };
        const s = (1 + Math.floor(R() * (H - 2))) * W + 1 + Math.floor(R() * (W - 2)); ins[s] = 1; count = 1;
        const target = Math.round(N * fill); let fails = 0;
        while (count < target && fails < 6 * N) {
            const cand = [];
            for (let i = 0; i < N; i++) if (!ins[i]) { const k = neighbours(i, W, H).filter(j => ins[j]).length; if (k) cand.push([i, k === 1 ? 4 : k === 2 ? 1 : 0.2]); }
            if (!cand.length) break;
            let t = R() * cand.reduce((a, x) => a + x[1], 0), x = cand[0][0];
            for (const [i, w] of cand) { t -= w; if (t <= 0) { x = i; break; } }
            ins[x] = 1; count++;
            if (!valid()) { ins[x] = 0; count--; fails++; }
        }
        return ins;
    }
    /** propager les règles (points : 0 ou 2 traits ; chiffres ; pas de petite boucle fermée à part) ; false = impossible.
     * seed : les traits qui viennent de changer (val était déjà à jour) ; sinon on revoit tout. */
    function blProp(T, clue, val, seed = null) {
        const {edgeVerts, vertEdges, cellEdges, edgeCells, V} = T, N = T.W * T.H, stack = seed ? seed.slice() : [];
        const set = (e, x) => { if (!val[e]) { val[e] = x; stack.push(e); } };
        const vert = v => {
            let L = 0, U = 0; const es = vertEdges[v];
            for (const e of es) { if (val[e] === 1) L++; else if (!val[e]) U++; }
            if (L > 2) return false;
            if (L === 2) { if (U) for (const e of es) set(e, 2); }
            else if (L === 1) { if (!U) return false; if (U === 1) for (const e of es) set(e, 1); }
            else if (U === 1) for (const e of es) set(e, 2);
            return true;
        };
        const cell = i => {
            const k = clue[i]; if (k < 0) return true;
            let L = 0, U = 0; const es = cellEdges[i];
            for (const e of es) { if (val[e] === 1) L++; else if (!val[e]) U++; }
            if (L > k || L + U < k) return false;
            if (U) { if (L === k) for (const e of es) set(e, 2); else if (L + U === k) for (const e of es) set(e, 1); }
            return true;
        };
        if (!seed) { for (let v = 0; v < V; v++) if (!vert(v)) return false; for (let i = 0; i < N; i++) if (!cell(i)) return false; }
        for (;;) {
            while (stack.length) { const e = stack.pop(); for (const v of edgeVerts[e]) if (!vert(v)) return false; for (const i of edgeCells[e]) if (!cell(i)) return false; }
            if (!blLoops(T, clue, val, set)) return false;
            if (!stack.length) return true;
        }
    }
    /** les morceaux de boucle : une boucle fermée doit être la seule ; deux bouts d'un même morceau ne se rejoignent pas trop tôt */
    function blLoops(T, clue, val, set) {
        const {edgeVerts, V, E, cellEdges} = T, par = new Int32Array(V).map((_, i) => i), deg = new Uint8Array(V), cnt = new Int32Array(V);
        const find = x => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
        let total = 0;
        for (let e = 0; e < E; e++) if (val[e] === 1) { const [a, b] = edgeVerts[e]; deg[a]++; deg[b]++; total++; const ra = find(a), rb = find(b); if (ra !== rb) par[ra] = rb; }
        if (!total) return true;
        for (let e = 0; e < E; e++) if (val[e] === 1) cnt[find(edgeVerts[e][0])]++;
        const ends = new Map();
        for (let v = 0; v < V; v++) if (deg[v] === 1) { const r = find(v); (ends.get(r) || ends.set(r, []).get(r)).push(v); }
        for (let v = 0; v < V; v++) if (deg[v] && par[v] === v && !ends.has(v)) {
            // une boucle fermée : ce doit être toute la boucle
            if (cnt[v] < total) return false;
            for (let e = 0; e < E; e++) set(e, 2);
            return true;
        }
        for (const [r, [a, b]] of ends) {
            if (b === undefined) continue;
            const e = T.between(a, b); if (e < 0 || val[e]) continue;
            if (cnt[r] < total) { set(e, 2); continue; }
            // la fermer ferait toute la boucle : seulement si tous les chiffres sont alors justes
            for (let i = 0; i < clue.length; i++) { const k = clue[i]; if (k < 0) continue; let L = 0; for (const x of cellEdges[i]) if (val[x] === 1 || x === e) L++; if (L !== k) { set(e, 2); break; } }
        }
        return true;
    }
    const blDone = (T, val) => { for (let e = 0; e < T.E; e++) if (!val[e]) return false; return val.some(x => x === 1); };
    /** compter les solutions (au plus limit) : propagation, puis on essaie un trait (d'abord au bout d'un morceau) */
    function blSolve(T, clue, {limit = 2, maxNodes = 200000, start = null} = {}) {
        const out = []; let nodes = 0;
        const go = (val, seed) => {
            if (out.length >= limit) return; if (++nodes > maxNodes) { out.cut = true; return; }
            if (!blProp(T, clue, val, seed)) return;
            let best = -1, bu = 9;
            for (let v = 0; v < T.V && bu > 1; v++) {
                let L = 0, U = 0, f = -1; for (const e of T.vertEdges[v]) { if (val[e] === 1) L++; else if (!val[e]) { U++; f = e; } }
                if (L === 1 && U && U < bu) { bu = U; best = f; }
            }
            if (best < 0) for (let i = 0; i < clue.length && best < 0; i++) if (clue[i] > 0) for (const e of T.cellEdges[i]) if (!val[e]) { best = e; break; }
            if (best < 0) best = val.indexOf(0);
            if (best < 0) { if (blDone(T, val)) out.push(Array.from(val, x => (x === 1 ? 1 : 0))); return; }
            for (const x of [1, 2]) { const v2 = val.slice(); v2[best] = x; go(v2, [best]); if (out.length >= limit || out.cut) return; }
        };
        go(start ? Uint8Array.from(start) : new Uint8Array(T.E), null);
        return out;
    }
    /** résoudre « à la main » : les règles, puis (essai) poser un trait ou une croix et voir si tout casse. Rend val (complété) ou null. */
    function blLogic(T, clue, val, tries = true) {
        if (!blProp(T, clue, val)) return null;
        for (let again = true; again && tries;) {
            again = false;
            for (let e = 0; e < T.E; e++) {
                if (val[e]) continue;
                for (const x of [1, 2]) {
                    const t = val.slice(); t[e] = x;
                    if (!blProp(T, clue, t, [e])) { val[e] = 3 - x; if (!blProp(T, clue, val, [e])) return null; again = true; break; }
                }
            }
        }
        return val;
    }
    const blSolvedBy = (T, clue, how) => {
        if (how === 'complet') { const s = blSolve(T, clue, {limit: 2, maxNodes: 1500}); return s.length === 1 && !s.cut; }
        const v = blLogic(T, clue, new Uint8Array(T.E), how === 'essai');
        return !!v && blDone(T, v);
    };
    function blCreate(n, level, R) {
        n = BL_SIZES.includes(Number(n)) ? Number(n) : 7; level = BL_LV[level] ? level : 'moyen';
        const W = n, H = n, T = blTopo(W, H), o = BL_LV[level];
        for (let attempt = 0; attempt < 30; attempt++) {
            const ins = blRegion(W, H, R, 0.42 + R() * 0.16), at = i => (i < 0 ? 0 : ins[i]);
            const sol = Array.from({length: T.E}, (_, e) => { const cs = T.edgeCells[e]; return at(cs[0]) !== at(cs.length > 1 ? cs[1] : -1) ? 1 : 0; });
            const full = T.cellEdges.map(es => es.reduce((a, e) => a + sol[e], 0)), clue = full.slice();
            const how = o.how === 'simple' ? 'simple' : 'essai';
            if (!blSolvedBy(T, clue, how)) continue;
            const minLeft = Math.round(W * H * o.keep), order = shuffle([...Array(W * H).keys()], R);
            let left = W * H;
            for (const i of order) {
                if (left <= minLeft) break;
                clue[i] = -1;
                if (blSolvedBy(T, clue, how)) left--; else clue[i] = full[i];
            }
            // difficile : encore quelques chiffres en moins, quand l'ordinateur prouve (en cherchant) qu'il n'y a toujours qu'une solution
            if (o.how === 'complet') for (const i of order) { if (clue[i] < 0) continue; clue[i] = -1; if (!blSolvedBy(T, clue, 'complet')) clue[i] = full[i]; }
            return {W, H, level, clue, sol, e: Array(T.E).fill(0)};
        }
        throw new Error('boucle : pas de grille');
    }
    const blTopoOf = s => blTopo(s.W, s.H);
    /** les traits faux : un trait là où la boucle ne passe pas, une croix là où elle passe */
    const blWrong = s => s.e.map((v, e) => ((v === 1 && !s.sol[e]) || (v === 2 && s.sol[e]) ? e : -1)).filter(e => e >= 0);
    const blWon = s => s.e.every((v, e) => (v === 1) === (s.sol[e] === 1));
    /** ce qui saute aux yeux : un point à 3 ou 4 traits, un chiffre dépassé (ou déjà entouré de croix) */
    function blConflicts(s) {
        const T = blTopoOf(s), verts = [], cells = [];
        for (let v = 0; v < T.V; v++) if (T.vertEdges[v].filter(e => s.e[e] === 1).length > 2) verts.push(v);
        s.clue.forEach((k, i) => { if (k < 0) return; const L = T.cellEdges[i].filter(e => s.e[e] === 1).length, X = T.cellEdges[i].filter(e => s.e[e] === 2).length; if (L > k || 4 - X < k) cells.push(i); });
        return {verts, cells};
    }
    /** un trait : 1 → trait, 2 → croix ; toucher deux fois la même chose l'efface */
    function blSet(s, e, v) { if (e < 0 || e >= s.e.length) return false; s.e[e] = s.e[e] === v ? 0 : v; return true; }
    function blCycle(s, e, back = false) { if (e < 0 || e >= s.e.length) return false; s.e[e] = back ? (s.e[e] + 2) % 3 : (s.e[e] + 1) % 3; return true; }
    /** combien de traits de la boucle sont posés (pour la barre) */
    const blCount = s => ({done: s.e.filter((v, e) => v === 1 && s.sol[e]).length, all: s.sol.filter(Boolean).length});
    /** un morceau de boucle fermé sur lui-même alors que d'autres traits sont ailleurs ? */
    function blClosedTooSoon(s) { const T = blTopoOf(s), val = Uint8Array.from(s.e, v => (v === 1 ? 1 : 0)); return !blLoops(T, s.clue.map(() => -1), val, () => {}); }
    /** un conseil : un trait faux ; sinon un trait que les règles imposent (d'après ce qui est juste) ; sinon un trait de la solution */
    function blHint(s) {
        const w = blWrong(s); if (w.length) return {e: w[0], v: s.sol[w[0]] ? 1 : 0, wrong: true};
        const T = blTopoOf(s), val = Uint8Array.from(s.e);
        const v = blLogic(T, s.clue, val, false) || blLogic(T, s.clue, Uint8Array.from(s.e), true);
        if (v) {
            for (let e = 0; e < T.E; e++) if (v[e] === 1 && s.e[e] !== 1 && s.sol[e]) return {e, v: 1, logic: true};
        }
        const e = s.sol.findIndex((x, k) => x && s.e[k] !== 1); return e < 0 ? null : {e, v: 1};
    }
    const boucle = {SIZES: BL_SIZES, LEVELS: Object.keys(BL_LV), topo: blTopo, solve: blSolve, logic: blLogic, create: blCreate, wrong: blWrong, won: blWon, conflicts: blConflicts, set: blSet, cycle: blCycle, count: blCount, closedTooSoon: blClosedTooSoon, hint: blHint};

    /* ═════════ 🏝 Îles et mer ═════════
     * Une grille n × n ; quelques cases portent un chiffre. On noircit la mer : chaque chiffre est dans une île (des cases blanches qui se
     * touchent par un côté) d'exactement ce nombre de cases, une île n'a qu'un seul chiffre, toute la mer se tient, et jamais de carré
     * 2 × 2 de mer. La partie : {n, level, num: [0 | taille], sol: [1 mer | 0 île], v: [0 vide | 1 mer | 2 point (île)]} */
    const IL_SIZES = [5, 7, 9];
    const IL_LV = {facile: {max: 3, grow: 0.5}, moyen: {max: 5, grow: 1}, difficile: {max: 7, grow: 3}};
    /** toutes les îles possibles (cases d'un seul tenant, de la bonne taille) autour d'un chiffre, sans toucher les autres chiffres */
    function ilShapes(n, at, size, block) {
        let level = [[at]];
        for (let k = 1; k < size; k++) {
            const seen = new Set(), next = [];
            for (const sh of level) {
                for (const c of sh) for (const j of neighbours(c, n, n)) {
                    if (block[j] || sh.includes(j)) continue;
                    const ns = [...sh, j].sort((a, b) => a - b), key = ns.join(',');
                    if (!seen.has(key)) { seen.add(key); next.push(ns); }
                }
            }
            level = next; if (level.length > 60000) return null;
        }
        return level;
    }
    /** compter les solutions (au plus limit) : on choisit une île pour chaque chiffre (le plus contraint d'abord) ; la mer est le reste */
    function ilSolve(s, {limit = 2, maxNodes = 40000} = {}) {
        const n = s.n, N = n * n, clues = [], out = [];
        s.num.forEach((v, i) => { if (v) clues.push(i); });
        const shapes = [];
        for (const at of clues) {
            const block = new Uint8Array(N);
            for (const o of clues) if (o !== at) { block[o] = 1; for (const j of neighbours(o, n, n)) block[j] = 1; }
            const l = ilShapes(n, at, s.num[at], block); if (!l) { out.cut = true; return out; }
            shapes.push(l);
        }
        const occ = new Int16Array(N).fill(-1), halo = new Uint8Array(N), placed = clues.map(() => false);
        const put = (sh, k, d) => { for (const c of sh) { occ[c] = d > 0 ? k : -1; for (const j of neighbours(c, n, n)) halo[j] += d; } };
        let nodes = 0;
        const go = () => {
            if (out.length >= limit) return; if (++nodes > maxNodes) { out.cut = true; return; }
            const cover = new Uint8Array(N); let best = -1, bl = null;
            for (let k = 0; k < clues.length; k++) {
                if (placed[k]) continue;
                const l = shapes[k].filter(sh => sh.every(c => occ[c] < 0 && !halo[c]));
                if (!l.length) return;
                for (const sh of l) for (const c of sh) cover[c] = 1;
                if (!bl || l.length < bl.length) { best = k; bl = l; }
            }
            // pas de carré 2 × 2 de mer certaine ; la mer certaine doit pouvoir se rejoindre
            for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const i = r * n + c; if (occ[i] < 0 && occ[i + 1] < 0 && occ[i + n] < 0 && occ[i + n + 1] < 0 && !cover[i] && !cover[i + 1] && !cover[i + n] && !cover[i + n + 1]) return; }
            let first = -1, want = 0;
            for (let i = 0; i < N; i++) if (occ[i] < 0 && !cover[i]) { want++; if (first < 0) first = i; }
            if (first >= 0) {
                const seen = new Uint8Array(N), todo = [first]; seen[first] = 1; let got = 1;
                while (todo.length) { const i = todo.pop(); for (const j of neighbours(i, n, n)) if (!seen[j] && occ[j] < 0) { seen[j] = 1; todo.push(j); if (!cover[j]) got++; } }
                if (got < want) return;
            } else if (best < 0) return; // pas de mer du tout
            if (best < 0) { out.push(Array.from(occ, o => (o < 0 ? 1 : 0))); return; }
            placed[best] = true;
            for (const sh of bl) { put(sh, best, 1); go(); put(sh, best, -1); if (out.length >= limit || out.cut) break; }
            placed[best] = false;
        };
        go();
        return out;
    }
    /** une mer d'un seul tenant, sans carré 2 × 2, et des îles (au plus max cases) qui ne se touchent pas */
    function ilPattern(n, R, max, grow = 1) {
        const N = n * n, isl = new Int16Array(N).fill(-1), sizes = [];
        const seaOk = i => { isl[i] = 99; const ok = connected(Array.from(isl, x => x < 0), n, n); isl[i] = -1; return ok; };
        const blocks = () => { const l = []; for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const i = r * n + c; if (isl[i] < 0 && isl[i + 1] < 0 && isl[i + n] < 0 && isl[i + n + 1] < 0) l.push(i); } return l; };
        for (let step = 0; step < N * 30; step++) {
            const bl = blocks();
            if (!bl.length) break;
            const b = bl[Math.floor(R() * bl.length)], i = [b, b + 1, b + n, b + n + 1][Math.floor(R() * 4)];
            const ids = [...new Set(neighbours(i, n, n).map(j => isl[j]).filter(x => x >= 0))];
            if (ids.length > 1) continue;
            if (ids.length === 1) { if (sizes[ids[0]] >= max || !seaOk(i)) continue; isl[i] = ids[0]; sizes[ids[0]]++; continue; }
            if (!seaOk(i)) continue;
            isl[i] = sizes.length; sizes.push(1);
        }
        if (blocks().length) return null;
        // quelques îles grandissent encore un peu (des formes plus variées)
        for (let step = 0; step < N * grow; step++) {
            const i = Math.floor(R() * N); if (isl[i] >= 0) continue;
            const ids = [...new Set(neighbours(i, n, n).map(j => isl[j]).filter(x => x >= 0))];
            if (ids.length !== 1 || sizes[ids[0]] >= max || R() < 0.5 || !seaOk(i)) continue;
            isl[i] = ids[0]; sizes[ids[0]]++;
        }
        return {isl, sizes};
    }
    function ilCreate(n, level, R) {
        n = IL_SIZES.includes(Number(n)) ? Number(n) : 7; level = IL_LV[level] ? level : 'moyen';
        const N = n * n, o = IL_LV[level];
        for (let attempt = 0; attempt < 400; attempt++) {
            const p = ilPattern(n, R, o.max, o.grow); if (!p) continue;
            if (p.sizes.length < 2) continue;
            const cells = p.sizes.map(() => []); p.isl.forEach((k, i) => { if (k >= 0) cells[k].push(i); });
            const sol = Array.from(p.isl, k => (k < 0 ? 1 : 0));
            for (let pick = 0; pick < 4; pick++) {
                const num = Array(N).fill(0); cells.forEach(l => { num[l[Math.floor(R() * l.length)]] = l.length; });
                const s = {n, level, num, sol};
                const sols = ilSolve(s, {limit: 2, maxNodes: 20000});
                if (sols.length === 1 && !sols.cut) return {...s, v: Array(N).fill(0)};
                if (sols.cut) break;
            }
        }
        throw new Error('îles : pas de grille');
    }
    /** les erreurs : de la mer sur une île, ou un point sur la mer */
    const ilWrong = s => s.v.map((v, i) => ((v === 1 && !s.sol[i]) || (v === 2 && s.sol[i]) ? i : -1)).filter(i => i >= 0);
    const ilWon = s => s.v.every((v, i) => (v === 1) === (s.sol[i] === 1));
    /** ce qui saute aux yeux : un carré 2 × 2 de mer ; une île (points et chiffre) trop grande ou à deux chiffres ; une île fermée trop petite */
    function ilConflicts(s) {
        const n = s.n, N = n * n, bad = new Set(), land = i => s.v[i] === 2 || s.num[i] > 0;
        for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const q = [r * n + c, r * n + c + 1, (r + 1) * n + c, (r + 1) * n + c + 1]; if (q.every(i => s.v[i] === 1)) q.forEach(i => bad.add(i)); }
        const seen = new Uint8Array(N);
        for (let i = 0; i < N; i++) {
            if (seen[i] || !land(i)) continue;
            const grp = [i], todo = [i]; seen[i] = 1; let closed = true;
            while (todo.length) { const x = todo.pop(); for (const j of neighbours(x, n, n)) { if (land(j) && !seen[j]) { seen[j] = 1; grp.push(j); todo.push(j); } else if (!land(j) && s.v[j] !== 1) closed = false; } }
            const nums = grp.filter(x => s.num[x] > 0);
            if (nums.length > 1 || (nums.length === 1 && grp.length > s.num[nums[0]]) || (closed && (!nums.length || grp.length < s.num[nums[0]]))) grp.forEach(x => bad.add(x));
        }
        return [...bad];
    }
    /** toucher une case : vide → mer → point → vide (back : dans l'autre sens) ; jamais sur un chiffre */
    function ilCycle(s, i, back = false) { if (s.num[i]) return false; s.v[i] = back ? (s.v[i] + 2) % 3 : (s.v[i] + 1) % 3; return true; }
    function ilSet(s, i, v) { if (s.num[i]) return false; s.v[i] = v; return true; }
    /** un conseil : une case fausse ; sinon une case de mer sûre (entre deux chiffres, ou qu'aucune île ne peut atteindre) ; sinon une case de mer */
    function ilHint(s) {
        const w = ilWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]] ? 1 : 2, wrong: true};
        const n = s.n, N = n * n, clues = []; s.num.forEach((v, i) => { if (v) clues.push(i); });
        const dist = (a, b) => Math.abs(Math.floor(a / n) - Math.floor(b / n)) + Math.abs((a % n) - (b % n));
        for (let i = 0; i < N; i++) {
            if (!s.sol[i] || s.v[i] === 1) continue;
            const touch = new Set(neighbours(i, n, n).filter(j => s.num[j]));
            if (touch.size > 1) return {i, v: 1, logic: true};
            if (clues.every(c => dist(c, i) >= s.num[c])) return {i, v: 1, logic: true};
        }
        const i = s.sol.findIndex((x, k) => x && s.v[k] !== 1); return i < 0 ? null : {i, v: 1};
    }
    const iles = {SIZES: IL_SIZES, LEVELS: Object.keys(IL_LV), solve: ilSolve, create: ilCreate, wrong: ilWrong, won: ilWon, conflicts: ilConflicts, cycle: ilCycle, set: ilSet, hint: ilHint};

    /* ═════════ 🌑 Ombres ═════════
     * Une grille n × n de chiffres. On noircit des cases pour qu'aucun chiffre ne se répète (parmi les cases blanches) dans une ligne ou une
     * colonne ; deux cases noires ne se touchent jamais par un côté ; toutes les cases blanches se tiennent. On ne noircit une case que si
     * son chiffre se retrouve, en blanc, dans sa ligne ou sa colonne. La partie : {n, level, num: [1…n], sol: [1 noire | 0], v: [0 | 1 noire | 2 rond]} */
    const OM_SIZES = [5, 6, 7, 8, 9];
    const OM_LV = {facile: {p: 0.2}, moyen: {p: 0.26}, difficile: {p: 0.32}};
    function latin(n, R) {
        const g = Array(n * n).fill(0); let nodes = 0;
        const go = k => {
            if (k === n * n) return true; if (++nodes > 20000) return false;
            const r = Math.floor(k / n), c = k % n;
            for (const d of shuffle([...Array(n).keys()].map(x => x + 1), R)) {
                let ok = true; for (let j = 0; j < n && ok; j++) if ((j < c && g[r * n + j] === d) || (j < r && g[j * n + c] === d)) ok = false;
                if (!ok) continue; g[k] = d; if (go(k + 1)) return true; g[k] = 0;
            }
            return false;
        };
        if (go(0)) return g;
        const rows = shuffle([...Array(n).keys()], R), cols = shuffle([...Array(n).keys()], R), sym = shuffle([...Array(n).keys()], R);
        return g.map((_, k) => sym[(rows[Math.floor(k / n)] + cols[k % n]) % n] + 1);
    }
    /** les cases de la même ligne ou colonne qui portent le même chiffre */
    function omPeers(n, num) {
        return num.map((d, i) => { const r = Math.floor(i / n), c = i % n, l = []; for (let j = 0; j < n; j++) { if (j !== c && num[r * n + j] === d) l.push(r * n + j); if (j !== r && num[j * n + c] === d) l.push(j * n + c); } return l; });
    }
    /** propager : noire → voisines blanches ; blanche → ses doubles noirs ; un chiffre sans double possible → blanc ; les blanches se tiennent */
    function omProp(n, num, peers, st) {
        const N = n * n;
        for (let changed = true; changed;) {
            changed = false;
            for (let i = 0; i < N; i++) {
                if (st[i] === 1) {
                    for (const j of neighbours(i, n, n)) { if (st[j] === 1) return false; if (!st[j]) { st[j] = 2; changed = true; } }
                    if (peers[i].every(j => st[j] === 1)) return false;
                } else if (st[i] === 2) {
                    for (const j of peers[i]) { if (st[j] === 2) return false; if (!st[j]) { st[j] = 1; changed = true; } }
                } else if (peers[i].every(j => st[j] === 1)) { st[i] = 2; changed = true; }
            }
            if (!changed && !connected(Array.from(st, x => x !== 1), n, n)) return false;
        }
        return true;
    }
    function omSolve(s, {limit = 2, maxNodes = 50000, start = null} = {}) {
        const n = s.n, peers = omPeers(n, s.num), out = []; let nodes = 0;
        const go = st => {
            if (out.length >= limit) return; if (++nodes > maxNodes) { out.cut = true; return; }
            if (!omProp(n, s.num, peers, st)) return;
            const i = st.indexOf(0);
            if (i < 0) { out.push(Array.from(st, x => (x === 1 ? 1 : 0))); return; }
            for (const x of [1, 2]) { const t = st.slice(); t[i] = x; go(t); if (out.length >= limit || out.cut) return; }
        };
        go(start ? Uint8Array.from(start) : new Uint8Array(n * n));
        return out;
    }
    function omCreate(n, level, R) {
        n = OM_SIZES.includes(Number(n)) ? Number(n) : 7; level = OM_LV[level] ? level : 'moyen';
        const N = n * n, o = OM_LV[level];
        for (let attempt = 0; attempt < 300; attempt++) {
            const lat = latin(n, R), sol = Array(N).fill(0), target = Math.round(N * o.p);
            let k = 0;
            for (const i of shuffle([...Array(N).keys()], R)) {
                if (k >= target) break;
                if (neighbours(i, n, n).some(j => sol[j])) continue;
                sol[i] = 1; if (!connected(sol.map(x => !x), n, n)) { sol[i] = 0; continue; } k++;
            }
            for (let pick = 0; pick < 12; pick++) {
                const num = lat.slice();
                sol.forEach((b, i) => {
                    if (!b) return; const r = Math.floor(i / n), c = i % n, cand = [];
                    for (let j = 0; j < n; j++) { if (!sol[r * n + j]) cand.push(lat[r * n + j]); if (!sol[j * n + c]) cand.push(lat[j * n + c]); }
                    num[i] = cand[Math.floor(R() * cand.length)];
                });
                const s = {n, level, num, sol: sol.slice()}, sols = omSolve(s, {limit: 2, maxNodes: 20000});
                if (sols.length === 1 && !sols.cut && sols[0].every((x, i) => x === sol[i])) return {...s, v: Array(N).fill(0)};
            }
        }
        throw new Error('ombres : pas de grille');
    }
    const omWrong = s => s.v.map((v, i) => ((v === 1 && !s.sol[i]) || (v === 2 && s.sol[i]) ? i : -1)).filter(i => i >= 0);
    const omWon = s => s.v.every((v, i) => (v === 1) === (s.sol[i] === 1));
    /** ce qui saute aux yeux : deux noires côte à côte ; deux ronds (blancs sûrs) au même chiffre dans une ligne ou une colonne */
    function omConflicts(s) {
        const n = s.n, bad = new Set(), peers = omPeers(n, s.num);
        s.v.forEach((v, i) => {
            if (v === 1) neighbours(i, n, n).forEach(j => { if (s.v[j] === 1) { bad.add(i); bad.add(j); } });
            if (v === 2) peers[i].forEach(j => { if (s.v[j] === 2) { bad.add(i); bad.add(j); } });
        });
        return [...bad];
    }
    /** les cases blanches (non noires) se tiennent-elles encore ? */
    const omLinked = s => connected(s.v.map(v => v !== 1), s.n, s.n);
    /** combien de chiffres en double restent (parmi les cases pas noires) */
    function omDoubles(s) { const peers = omPeers(s.n, s.num); return s.v.filter((v, i) => v !== 1 && peers[i].some(j => s.v[j] !== 1)).length; }
    function omCycle(s, i, back = false) { s.v[i] = back ? (s.v[i] + 2) % 3 : (s.v[i] + 1) % 3; return true; }
    function omSet(s, i, v) { s.v[i] = v; return true; }
    /** un conseil : une case fausse ; sinon une case noire que les règles imposent (d'après ce qui est juste) ; sinon une case noire */
    function omHint(s) {
        const w = omWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]] ? 1 : 2, wrong: true};
        const n = s.n, st = Uint8Array.from(s.v);
        if (omProp(n, s.num, omPeers(n, s.num), st)) for (let i = 0; i < st.length; i++) if (st[i] === 1 && s.v[i] !== 1 && s.sol[i]) return {i, v: 1, logic: true};
        const i = s.sol.findIndex((x, k) => x && s.v[k] !== 1); return i < 0 ? null : {i, v: 1};
    }
    const ombres = {SIZES: OM_SIZES, LEVELS: Object.keys(OM_LV), solve: omSolve, create: omCreate, wrong: omWrong, won: omWon, conflicts: omConflicts, linked: omLinked, doubles: omDoubles, cycle: omCycle, set: omSet, hint: omHint, peers: omPeers};

    const API = {boucle, iles, ombres};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_CASSE_TETE4A = API;
})(typeof window !== 'undefined' ? window : globalThis);
