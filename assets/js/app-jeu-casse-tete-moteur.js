/* LCNDA — 🧠 Casse-tête solo (▦ Logimages, 🔢 Sudoku, ⚪ Solitaire à billes, 🗼 Tours de Hanoï, 💡 Interrupteurs) : les moteurs, sans écran.
 * Testés dans Node (tests/test-jeux-casse-tete.js). Tous les états sont de simples objets JSON (gardés tels quels avec la partie).
 * Le sudoku existait déjà en trésor (« Le sudoku des portraits », heritage-tresors-lot21quater-b.js) : son générateur (une seule solution)
 * est repris tel quel (window.LCNDA_EXT.L21qb.sudokuCore, étendu au 9 × 9), pas refait.
 * window.LCNDA_CASSE_TETE = {logi, sudo, bille, hanoi, inter}
 */
(function (root) {
    'use strict';
    const W = () => (typeof window !== 'undefined' ? window : root);
    const shuffle = (a, R) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

    /* ═════════ ▦ Logimages : une grille à colorier d'après les nombres des lignes et des colonnes ═════════
     * Une image : {n, name, px: [0/1] (n × n)}. Les indices d'une ligne : les longueurs des blocs coloriés, dans l'ordre.
     * La partie : {n, name, px, rows, cols, cells: [0 vide, 1 colorié, 2 croix « sûrement blanche »]} ; gagné quand chaque ligne et
     * chaque colonne colle à ses nombres (une autre image qui colle aussi compte : elle est juste). */
    const P = (name, rows) => ({name, n: rows.length, px: rows.join('').split('').map(ch => (ch === '#' ? 1 : 0))});
    const PICS = [
        P('Cœur', ['.#.#.', '#####', '#####', '.###.', '..#..']),
        P('Maison', ['..#..', '.###.', '#####', '#.#.#', '#.###']),
        P('Sapin', ['..#..', '.###.', '#####', '..#..', '.###.']),
        P('Bateau', ['..#..', '..##.', '..#..', '#####', '.###.']),
        P('Champignon', ['.###.', '#####', '#.#.#', '..#..', '.###.']),
        P('Clé', ['##...', '#.###', '##.#.', '.....', '#####']),
        P('Cœur', ['.##..##...', '####.####.', '#########.', '#########.', '.#######..', '..#####...', '...###....', '....#.....', '..........', '##########']),
        P('Maison', ['....##....', '...####...', '..######..', '.########.', '##########', '.#......#.', '.#.##.#.#.', '.#.##...#.', '.#.##.###.', '##########']),
        P('Sapin', ['....##....', '...####...', '..######..', '....##....', '..######..', '.########.', '###.##.###', '....##....', '...####...', '..######..']),
        P('Bateau', ['.....#....', '.....##...', '.....###..', '.....####.', '.....#....', '##########', '.########.', '..######..', '..........', '#.#.#.#.#.']),
        P('Champignon', ['...####...', '.########.', '###.##.###', '##########', '.########.', '...#..#...', '...#..#...', '...####...', '..........', '##########']),
        P('Poisson', ['..........', '...####...', '.#######.#', '##.#######', '##########', '.#######.#', '...####...', '....#.....', '..........', '.#..#..#..']),
        P('Tasse', ['...#.#....', '..#.#.....', '...#.#....', '..........', '########..', '##########', '########.#', '##########', '.######...', '..####....']),
        P('Arbre', ['...####...', '.########.', '##########', '###.##.###', '.########.', '..##.###..', '....##....', '....##....', '...####...', '.########.']),
        P('Arbre', ['.....#####.....', '...#########...', '..###########..', '.#############.', '.####.###.####.', '###############', '###.#######.###', '.#############.', '..####.#.####..', '...##..#..##...', '......###......', '......###......', '......###......', '.....#####.....', '###############']),
        P('Maison', ['.......#.......', '......###......', '.....#####.....', '....#######....', '...#########...', '..###########..', '.#############.', '###############', '.#...........#.', '.#.###...###.#.', '.#.#.#...#.#.#.', '.#.###...###.#.', '.#.....#.....#.', '.#.....#.....#.', '###############']),
    ];
    const SIZES = [5, 10, 15];
    /** les nombres d'une ligne de cases (0/1) */
    const clueOf = line => { const out = []; let k = 0; for (const v of line) { if (v === 1) k++; else if (k) { out.push(k); k = 0; } } if (k) out.push(k); return out; };
    const rowOf = (cells, n, r) => cells.slice(r * n, r * n + n);
    const colOf = (cells, n, c) => Array.from({length: n}, (_, r) => cells[r * n + c]);
    const cluesOf = (px, n) => ({rows: Array.from({length: n}, (_, r) => clueOf(rowOf(px, n, r))), cols: Array.from({length: n}, (_, c) => clueOf(colOf(px, n, c)))});
    /**
     * la logique d'une ligne : line = [−1 inconnu, 0 blanc, 1 colorié] → la même ligne complétée de tout ce qui est sûr, ou null si
     * aucune disposition des blocs n'y colle (DP : ok[i][j] = les blocs j… tiennent dans les cases i…)
     */
    function lineSolve(clue, line) {
        const n = line.length, k = clue.length, ok = Array.from({length: n + 2}, () => Array(k + 1).fill(false));
        const fits = (i, j) => { const L = clue[j]; if (i + L > n) return false; for (let x = i; x < i + L; x++) if (line[x] === 0) return false; return i + L === n ? j === k - 1 : line[i + L] !== 1; };
        for (let i = n; i >= 0; i--) ok[i][k] = i === n || (line[i] !== 1 && ok[i + 1][k]);
        for (let j = k - 1; j >= 0; j--) for (let i = n; i >= 0; i--) {
            let v = i < n && line[i] !== 1 && ok[i + 1][j];
            if (!v && fits(i, j)) { const e = i + clue[j]; v = e === n ? ok[n][j + 1] : ok[e + 1][j + 1]; }
            ok[i][j] = v;
        }
        if (!ok[0][0]) return null;
        const canE = Array(n).fill(false), fill = Array(n + 1).fill(0), seen = Array.from({length: n + 2}, () => Array(k + 1).fill(false)), todo = [[0, 0]];
        seen[0][0] = true;
        const push = (i, j) => { if (!seen[i][j] && ok[i][j]) { seen[i][j] = true; todo.push([i, j]); } };
        while (todo.length) {
            const [i, j] = todo.pop(); if (i >= n) continue;
            if (line[i] !== 1 && ok[i + 1][j]) { canE[i] = true; push(i + 1, j); }
            if (j < k && fits(i, j)) {
                const e = i + clue[j], next = e === n ? ok[n][j + 1] : ok[e + 1][j + 1];
                if (next) { fill[i]++; fill[e]--; if (e < n) { canE[e] = true; push(e + 1, j + 1); } else push(n, j + 1); }
            }
        }
        const out = line.slice(); let run = 0;
        for (let i = 0; i < n; i++) { run += fill[i]; const f = run > 0, e = canE[i]; out[i] = f && !e ? 1 : e && !f ? 0 : line[i]; }
        return out;
    }
    /** résoudre ligne par ligne (sans deviner) → {grid: [−1/0/1], solved, broken} */
    function logicSolve(rows, cols, start = null) {
        const n = rows.length, g = start ? start.slice() : Array(n * n).fill(-1);
        let changed = true, broken = false;
        while (changed && !broken) {
            changed = false;
            for (let r = 0; r < n && !broken; r++) { const l = lineSolve(rows[r], rowOf(g, n, r)); if (!l) { broken = true; break; } l.forEach((v, c) => { if (g[r * n + c] !== v) { g[r * n + c] = v; changed = true; } }); }
            for (let c = 0; c < n && !broken; c++) { const l = lineSolve(cols[c], colOf(g, n, c)); if (!l) { broken = true; break; } l.forEach((v, r) => { if (g[r * n + c] !== v) { g[r * n + c] = v; changed = true; } }); }
        }
        return {grid: g, solved: !broken && g.every(v => v >= 0), broken};
    }
    /** un motif au hasard, symétrique (gauche-droite), lissé, qui se résout sans deviner (on retire au besoin) */
    function randomPic(n, R) {
        let best = null;
        for (let tries = 0; tries < 60; tries++) {
            let px = Array.from({length: n * n}, () => (R() < 0.55 ? 1 : 0));
            for (let it = 0; it < 2; it++) px = px.map((v, i) => { const r = Math.floor(i / n), c = i % n; let s = 0, t = 0; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) { s += px[rr * n + cc]; t++; } } return s * 2 > t ? 1 : s * 2 < t ? 0 : v; });
            px = px.map((v, i) => { const r = Math.floor(i / n), c = i % n; return c < n / 2 ? v : px[r * n + (n - 1 - c)]; });
            const fill = px.reduce((a, b) => a + b, 0); if (fill < n * n * 0.3 || fill > n * n * 0.75) continue;
            best = px; const {rows, cols} = cluesOf(px, n);
            if (logicSolve(rows, cols).solved) return {n, name: 'Motif', px, gen: true};
        }
        return {n, name: 'Motif', px: best || Array(n * n).fill(1), gen: true};
    }
    /** une partie : kind 'dessin' (une image de la liste, au hasard) ou 'motif' (généré) */
    function logiCreate(n, R, kind = 'dessin') {
        n = SIZES.includes(Number(n)) ? Number(n) : 10;
        const list = PICS.filter(p => p.n === n);
        const pic = kind === 'motif' || !list.length ? randomPic(n, R) : list[Math.floor(R() * list.length)];
        const {rows, cols} = cluesOf(pic.px, n);
        return {n, name: pic.name, gen: !!pic.gen, px: pic.px.slice(), rows, cols, cells: Array(n * n).fill(0)};
    }
    const logiLineOk = (s, kind, k) => { const line = (kind === 'r' ? rowOf : colOf)(s.cells, s.n, k).map(v => (v === 1 ? 1 : 0)); return clueOf(line).join() === s[kind === 'r' ? 'rows' : 'cols'][k].join(); };
    const logiWon = s => Array.from({length: s.n}, (_, k) => logiLineOk(s, 'r', k) && logiLineOk(s, 'c', k)).every(Boolean);
    /** les cases fausses (coloriées alors que l'image est blanche, ou croix sur une case de l'image) */
    const logiWrong = s => s.cells.map((v, i) => ((v === 1 && !s.px[i]) || (v === 2 && s.px[i]) ? i : -1)).filter(i => i >= 0);
    /** un conseil : d'abord une case fausse ; sinon une case que la logique des lignes déduit de ce qui est juste ; sinon une case de l'image */
    function logiHint(s) {
        const wrong = logiWrong(s); if (wrong.length) return {i: wrong[0], v: s.px[wrong[0]] ? 1 : 2, wrong: true};
        const known = s.cells.map((v, i) => (v === 1 ? 1 : v === 2 ? 0 : -1));
        const {grid} = logicSolve(s.rows, s.cols, known);
        for (let i = 0; i < grid.length; i++) if (known[i] < 0 && grid[i] === s.px[i] && grid[i] >= 0) return {i, v: grid[i] ? 1 : 2};
        for (let i = 0; i < grid.length; i++) if (known[i] < 0 && s.px[i]) return {i, v: 1};
        return null;
    }
    const logi = {PICS, SIZES, clueOf, cluesOf, lineSolve, logicSolve, randomPic, create: logiCreate, lineOk: logiLineOk, won: logiWon, wrong: logiWrong, hint: logiHint};

    /* ═════════ 🔢 Sudoku : 4 × 4, 6 × 6, 9 × 9 ═════════
     * La partie : {n, bh, bw, sol: [0…n−1], given: [0/1], v: [−1 vide, 0…n−1], notes: [bits]} ; chiffres affichés de 1 à n. */
    const SUDO_KEEP = {4: {facile: 8, moyen: 6, difficile: 4}, 6: {facile: 20, moyen: 15, difficile: 12}, 9: {facile: 38, moyen: 30, difficile: 24}};
    const core = () => { const c = W().LCNDA_EXT?.L21qb?.sudokuCore; if (!c) throw new Error('LCNDA_EXT.L21qb.sudokuCore (heritage-tresors-lot21quater-b.js) manquant'); return c; };
    function sudoCreate(n, level, R) {
        n = [4, 6, 9].includes(Number(n)) ? Number(n) : 9;
        const keep = (SUDO_KEEP[n] || SUDO_KEEP[9])[level] || SUDO_KEEP[n].moyen, g = core()(n, R, {keep, shuffle});
        const sol = g.sol.flat(), puz = g.puz.flat();
        return {n, bh: g.bh, bw: g.bw, level, sol, given: puz.map(v => (v >= 0 ? 1 : 0)), v: puz.slice(), notes: Array(n * n).fill(0)};
    }
    const sudoPeers = (s, i) => {
        const n = s.n, r = Math.floor(i / n), c = i % n, r0 = r - r % s.bh, c0 = c - c % s.bw, out = new Set();
        for (let k = 0; k < n; k++) { out.add(r * n + k); out.add(k * n + c); }
        // variantes (app-jeu-sudoku-variantes-moteur.js) : irrégulier = zones libres au lieu des cases épaisses ; tueur = pas deux fois le même chiffre dans une cage
        if (Array.isArray(s.zone)) { for (let j = 0; j < n * n; j++) if (s.zone[j] === s.zone[i]) out.add(j); }
        else for (let a = 0; a < s.bh; a++) for (let b = 0; b < s.bw; b++) out.add((r0 + a) * n + c0 + b);
        if (Array.isArray(s.cage)) for (let j = 0; j < n * n; j++) if (s.cage[j] === s.cage[i]) out.add(j);
        out.delete(i); return [...out];
    };
    /** tueur : les cases des cages pleines dont la somme n'est pas la bonne */
    const sudoCageBad = s => { const out = []; (Array.isArray(s.cages) ? s.cages : []).forEach(cg => { const vals = cg.cells.map(i => s.v[i]); if (vals.every(v => v >= 0) && vals.reduce((a, v) => a + v + 1, 0) !== cg.t) out.push(...cg.cells); }); return out; };
    /** les cases en double (même chiffre dans la ligne, la colonne ou la case épaisse), et les cages pleines à la mauvaise somme */
    const sudoConflicts = s => [...new Set([...s.v.map((v, i) => (v >= 0 && sudoPeers(s, i).some(j => s.v[j] === v) ? i : -1)).filter(i => i >= 0), ...sudoCageBad(s)])];
    /** les cases remplies qui ne sont pas la solution */
    const sudoWrong = s => s.v.map((v, i) => (v >= 0 && v !== s.sol[i] ? i : -1)).filter(i => i >= 0);
    const sudoCands = (s, i) => { if (s.v[i] >= 0) return []; const used = new Set(sudoPeers(s, i).map(j => s.v[j])); return [...Array(s.n).keys()].filter(v => !used.has(v)); };
    /** poser un chiffre (−1 = effacer) ; les notes de la case s'effacent, et ce chiffre disparaît des notes des voisines */
    function sudoSet(s, i, v) {
        if (s.given[i]) return false; if (s.v[i] === v) v = -1;
        s.v[i] = v; s.notes[i] = 0;
        if (v >= 0) sudoPeers(s, i).forEach(j => { s.notes[j] &= ~(1 << v); });
        return true;
    }
    const sudoNote = (s, i, v) => { if (s.given[i] || s.v[i] >= 0) return false; s.notes[i] ^= 1 << v; return true; };
    const sudoWon = s => s.v.every((v, i) => v === s.sol[i]);
    /** un conseil : une case fausse à corriger ; sinon une case qui n'a plus qu'un chiffre possible ; sinon une case de la solution */
    function sudoHint(s) {
        const w = sudoWrong(s); if (w.length) return {i: w[0], v: s.sol[w[0]], wrong: true};
        for (let i = 0; i < s.n * s.n; i++) { const c = sudoCands(s, i); if (s.v[i] < 0 && c.length === 1) return {i, v: c[0], single: true}; }
        const i = s.v.findIndex(v => v < 0); return i < 0 ? null : {i, v: s.sol[i]};
    }
    const sudo = {KEEP: SUDO_KEEP, create: sudoCreate, peers: sudoPeers, conflicts: sudoConflicts, wrong: sudoWrong, cands: sudoCands, set: sudoSet, note: sudoNote, won: sudoWon, hint: sudoHint};

    /* ═════════ ⚪ Solitaire à billes : plateau anglais (33 trous, en croix) ou européen (37 trous) ═════════
     * La partie : {board, b: [−1 hors plateau, 0 trou vide, 1 bille] (7 × 7), moves: [[de, par-dessus, vers]]}.
     * On saute une bille voisine (horizontalement ou verticalement) vers un trou vide juste derrière : elle est retirée. */
    const BOARDS = {
        anglais: {holes: (r, c) => (r >= 2 && r <= 4) || (c >= 2 && c <= 4), start: 24},
        europeen: {holes: (r, c) => (r >= 2 && r <= 4) || (c >= 2 && c <= 4) || ((r === 1 || r === 5) && (c === 1 || c === 5)), start: 10},
    };
    function billeCreate(board = 'anglais', start = null) {
        const B = BOARDS[board] ? board : 'anglais', b = Array.from({length: 49}, (_, i) => (BOARDS[B].holes(Math.floor(i / 7), i % 7) ? 1 : -1));
        const st = start != null && b[start] === 1 ? start : BOARDS[B].start; b[st] = 0;
        return {board: B, b, start: st, moves: []};
    }
    const DIRS4 = [[0, 1], [1, 0], [0, -1], [-1, 0]];
    function billeMoves(s, from = null) {
        const out = [];
        for (let i = 0; i < 49; i++) {
            if (s.b[i] !== 1 || (from != null && i !== from)) continue;
            const r = Math.floor(i / 7), c = i % 7;
            for (const [dr, dc] of DIRS4) { const r2 = r + 2 * dr, c2 = c + 2 * dc; if (r2 < 0 || r2 > 6 || c2 < 0 || c2 > 6) continue; const o = (r + dr) * 7 + c + dc, t = r2 * 7 + c2; if (s.b[o] === 1 && s.b[t] === 0) out.push([i, o, t]); }
        }
        return out;
    }
    function billeJump(s, from, to) {
        const m = billeMoves(s, from).find(x => x[2] === to); if (!m) return null;
        s.b[m[0]] = 0; s.b[m[1]] = 0; s.b[m[2]] = 1; s.moves.push(m); return m;
    }
    function billeUndo(s) { const m = s.moves.pop(); if (!m) return null; s.b[m[0]] = 1; s.b[m[1]] = 1; s.b[m[2]] = 0; return m; }
    const billeLeft = s => s.b.filter(v => v === 1).length;
    /** fini : plus aucun saut ; gagné : une seule bille ; parfait : la dernière bille au centre */
    const billeStatus = s => { const left = billeLeft(s), over = !billeMoves(s).length; return {left, over, won: over && left === 1, perfect: over && left === 1 && s.b[24] === 1}; };
    // la recherche d'une suite gagnante (pour le conseil) : bits sur 49 cases, positions perdantes retenues (avec leurs 8 symétries)
    const SYM = (() => { const f = [(r, c) => [r, c], (r, c) => [c, 6 - r], (r, c) => [6 - r, 6 - c], (r, c) => [6 - c, r], (r, c) => [r, 6 - c], (r, c) => [6 - r, c], (r, c) => [c, r], (r, c) => [6 - c, 6 - r]]; return f.map(fn => Array.from({length: 49}, (_, i) => { const [r, c] = fn(Math.floor(i / 7), i % 7); return r * 7 + c; })); })();
    const DEAD = new Map();
    function billeSolve(s, {limit = 400000, target = -1} = {}) {
        const key = `${s.board}:${target}`, dead = DEAD.get(key) || new Set(); DEAD.set(key, dead);
        const b = s.b.slice(), path = []; let nodes = 0, cut = false;
        // la position en un nombre (49 cases → 2 morceaux de 25 bits), la plus petite des 8 symétries
        const cells = [...Array(49).keys()].filter(i => b[i] >= 0);
        const code = () => { let best = Infinity; for (const m of SYM) { let lo = 0, hi = 0; for (const i of cells) if (b[i] === 1) { const j = m[i]; if (j < 25) lo += 2 ** j; else hi += 2 ** (j - 25); } const k = hi * 33554432 + lo; if (k < best) best = k; } return best; };
        const left0 = b.filter(v => v === 1).length;
        function go(left) {
            if (left === 1) return target < 0 || b[target] === 1;
            if (++nodes > limit) { cut = true; return false; }
            const k = code(); if (dead.has(k)) return false;
            const ms = [];
            for (let i = 0; i < 49; i++) {
                if (b[i] !== 1) continue; const r = Math.floor(i / 7), c = i % 7;
                for (const [dr, dc] of DIRS4) {
                    const r2 = r + 2 * dr, c2 = c + 2 * dc; if (r2 < 0 || r2 > 6 || c2 < 0 || c2 > 6) continue;
                    const o = (r + dr) * 7 + c + dc, t = r2 * 7 + c2; if (b[o] === 1 && b[t] === 0) ms.push([i, o, t]);
                }
            }
            for (const [i, o, t] of ms) {
                b[i] = 0; b[o] = 0; b[t] = 1; path.push([i, o, t]);
                if (go(left - 1)) return true;
                path.pop(); b[i] = 1; b[o] = 1; b[t] = 0;
                if (cut) return false;
            }
            if (!cut) dead.add(k);
            return false;
        }
        const ok = go(left0);
        return ok ? path : cut ? undefined : null; // undefined : pas trouvé à temps ; null : plus de solution
    }
    const bille = {BOARDS, create: billeCreate, moves: billeMoves, jump: billeJump, undo: billeUndo, left: billeLeft, status: billeStatus, solve: billeSolve};

    /* ═════════ 🗼 Tours de Hanoï : 3 à 8 disques, 3 piquets ═════════
     * La partie : {n, pegs: [[disques du bas vers le haut]], moves: [[de, vers]], target: 2}. Disque 1 = le plus petit. */
    const hanoiCreate = n => { n = Math.max(3, Math.min(8, Math.round(Number(n) || 4))); return {n, pegs: [Array.from({length: n}, (_, i) => n - i), [], []], moves: [], target: 2}; };
    const top = p => p[p.length - 1] || 0;
    const hanoiCan = (s, a, b) => a !== b && s.pegs[a]?.length > 0 && !!s.pegs[b] && (!s.pegs[b].length || top(s.pegs[b]) > top(s.pegs[a]));
    function hanoiMove(s, a, b) { if (!hanoiCan(s, a, b)) return false; s.pegs[b].push(s.pegs[a].pop()); s.moves.push([a, b]); return true; }
    function hanoiUndo(s) { const m = s.moves.pop(); if (!m) return null; s.pegs[m[0]].push(s.pegs[m[1]].pop()); return m; }
    const hanoiMin = n => 2 ** n - 1;
    const hanoiWon = s => s.pegs[s.target].length === s.n;
    /** le meilleur coup suivant, de n'importe quelle position (le plus court chemin vers le piquet d'arrivée) */
    function hanoiNext(s) {
        const pos = []; s.pegs.forEach((p, k) => p.forEach(d => { pos[d] = k; }));
        const next = (k, t) => { if (!k) return null; if (pos[k] === t) return next(k - 1, t); return next(k - 1, 3 - pos[k] - t) || [pos[k], t]; };
        return next(s.n, s.target);
    }
    /** le nombre de coups qu'il reste au mieux */
    function hanoiLeft(s) {
        const pos = []; s.pegs.forEach((p, k) => p.forEach(d => { pos[d] = k; }));
        let t = s.target, sum = 0; for (let k = s.n; k >= 1; k--) { if (pos[k] !== t) { sum += 2 ** (k - 1); t = 3 - pos[k] - t; } }
        return sum;
    }
    const hanoi = {create: hanoiCreate, can: hanoiCan, move: hanoiMove, undo: hanoiUndo, min: hanoiMin, won: hanoiWon, next: hanoiNext, left: hanoiLeft};

    /* ═════════ 💡 Interrupteurs : appuyer sur une lampe l'allume ou l'éteint, elle et ses 4 voisines ; il faut tout éteindre ═════════
     * La partie : {n, on: [0/1], presses: nombre d'appuis, min} ; la grille de départ est faite d'appuis au hasard : toujours soluble. */
    const interPress = (s, i) => { const n = s.n, r = Math.floor(i / n), c = i % n; s.on[i] ^= 1; for (const [dr, dc] of DIRS4) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) s.on[rr * n + cc] ^= 1; } };
    /** les appuis qui éteignent tout, le moins possible (élimination de Gauss sur 0/1, puis le meilleur choix parmi les libertés) ; null si impossible */
    function interSolve(s) {
        const n = s.n, N = n * n, M = Array.from({length: N}, (_, i) => { const row = Array(N + 1).fill(0), r = Math.floor(i / n), c = i % n; row[i] = 1; for (const [dr, dc] of DIRS4) { const rr = r + dr, cc = c + dc; if (rr >= 0 && rr < n && cc >= 0 && cc < n) row[rr * n + cc] = 1; } row[N] = s.on[i]; return row; });
        const pivots = []; let row = 0;
        for (let col = 0; col < N && row < N; col++) {
            let p = row; while (p < N && !M[p][col]) p++; if (p === N) continue;
            [M[row], M[p]] = [M[p], M[row]];
            for (let k = 0; k < N; k++) if (k !== row && M[k][col]) for (let x = col; x <= N; x++) M[k][x] ^= M[row][x];
            pivots.push(col); row++;
        }
        for (let k = row; k < N; k++) if (M[k][N]) return null;
        const free = [...Array(N).keys()].filter(c => !pivots.includes(c));
        let best = null;
        for (let mask = 0; mask < 2 ** Math.min(free.length, 12); mask++) {
            const x = Array(N).fill(0); free.forEach((c, k) => { x[c] = (mask >> k) & 1; });
            pivots.forEach((c, k) => { let v = M[k][N]; free.forEach(f => { if (M[k][f]) v ^= x[f]; }); x[c] = v; });
            const w = x.reduce((a, b) => a + b, 0); if (!best || w < best.w) best = {w, x};
        }
        return best ? best.x.map((v, i) => (v ? i : -1)).filter(i => i >= 0) : null;
    }
    const INTER_LV = {facile: n => n, moyen: n => 2 * n, difficile: n => n * n};
    function interCreate(n, level, R) {
        n = Math.max(3, Math.min(7, Math.round(Number(n) || 5)));
        const s = {n, on: Array(n * n).fill(0), presses: 0, min: 0};
        const k = (INTER_LV[level] || INTER_LV.moyen)(n);
        for (let tries = 0; tries < 20; tries++) {
            s.on.fill(0);
            if (level === 'difficile') { for (let i = 0; i < n * n; i++) if (R() < 0.5) interPress(s, i); }
            else shuffle([...Array(n * n).keys()], R).slice(0, k).forEach(i => interPress(s, i));
            const sol = interSolve(s); if (sol && sol.length >= Math.min(3, n)) { s.min = sol.length; return s; }
        }
        interPress(s, Math.floor(n * n / 2)); s.min = (interSolve(s) || []).length; return s;
    }
    const interWon = s => s.on.every(v => !v);
    const inter = {create: interCreate, press: interPress, solve: interSolve, won: interWon, LEVELS: Object.keys(INTER_LV)};

    const API = {logi, sudo, bille, hanoi, inter};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_CASSE_TETE = API;
})(typeof window !== 'undefined' ? window : globalThis);
