/* LCNDA — 🎲 Jeux de défis : les moteurs (sans écran), testés dans Node (tests/test-jeux-defis.js).
 * 📦 Pousse-cartons des archives (pousser des boîtes sur les emplacements : niveaux, coups, solveur borné en états et en temps, conseil qui
 *    suit la solution gardée ; les 20 premiers niveaux sont ici, les suivants dans app-jeu-defis-niveaux.js, chargé après ce fichier),
 * 🟫 Pentominos (les 12 pièces, rotations et retournements, rectangles 6 × 10, 5 × 12, 4 × 15, 3 × 20, solveur pour l'indice),
 * 🔵 Symboles à repérer (le plan projectif : deux cartes ont toujours exactement un symbole commun),
 * 🔢 Le compte est bon (plaques, cible, solveur exact ou le plus proche),
 * ✏️ Mots en grille (une grille de mots croisés à partir d'une liste de mots et de définitions).
 * Existaient déjà (trésors du lot 21, heritage-tresors-lot21.js, sur papier) : le jeu des symboles (H.fano) et les mots croisés
 * (H.crossword) ; leur construction est reprise ici telle quelle pour jouer à l'écran (le trésor, enfermé dans sa page, n'est pas chargé par le Jeu).
 * window.LCNDA_DEFIS = {soko, pento, sym, compte, grille}
 */
(function (root) {
    'use strict';

    /* ═════════ 📦 Pousse-cartons des archives ═════════
     * Un niveau : des lignes de texte. # mur, espace sol, . emplacement, $ carton, * carton sur un emplacement, @ l'archiviste, + l'archiviste sur un emplacement.
     * L'état (JSON) : {w, h, map: 'chaîne w × h' (# mur, . emplacement, espace sol, ~ dehors), boxes: [cases], p: case, moves, pushes}
     */
    const LEVELS = [
        // 1 à 5 : pour apprendre
        ['#######', '#@ $ .#', '#######'],
        ['######', '#.   #', '#  $ #', '# @$.#', '######'],
        [' ######', ' #    #', '##$## #', '#  .  #', '# $ #.#', '#  @  #', '#######'],
        ['#######', '#. $  #', '# ##  #', '#  $ .#', '#  @  #', '#######'],
        ['########', '#      #', '# .**$@#', '#      #', '#####  #', '    ####'],
        // 6 à 10
        ['#######', '#.  # #', '#$  $ #', '#  $  #', '# #.@ #', '#.    #', '#######'],
        ['  ####', '###  #', '#. $ #', '#. $ #', '#. $ ##', '##  @ #', ' #    #', ' ######'],
        ['#######', '#     #', '# $.$ #', '# .@. #', '# $.$ #', '#     #', '#######'],
        [' #####', '##   #', '#  $.#', '# #$ ##', '# .@ #', '######'],
        ['#########', '#   #   #', '# $ . $ #', '#  ...  #', '## $@$ ##', ' #     #', ' #######'],
        // 11 à 15
        ['######', '#    #', '# #@ #', '# $* #', '# .* #', '#    #', '######'],
        ['########', '#  #   #', '# $  $ #', '#  ##. #', '## .   #', ' #@$.  #', ' #######'],
        ['########', '#   .  #', '# #$## #', '# $  . #', '###@ $ #', '  #.   #', '  ######'],
        ['#######', '#.   .#', '#  $  #', '#.$@$.#', '#  $  #', '#     #', '#######'],
        ['########', '#. .   #', '#   $$ #', '### #@ #', '  #  $.#', '  ######'],
        // 16 à 20 : plus longs
        [' #######', ' #  .  #', '## $#$ #', '#  .@. #', '# $#$ ##', '#  .  #', '#######'],
        ['#########', '#.  #  .#', '# $   $ #', '#  #@#  #', '# $   $ #', '#.  #  .#', '#########'],
        ['  ####', '###  ###', '#  $.  #', '# $..$ #', '#  $.  #', '### @###', '  ####'],
        ['#########', '#   .   #', '# $ # $ #', '#.  $  .#', '### @ ###', '  #####'],
        ['##########', '#    #.  #', '# $$ #   #', '#  @   . #', '# $  #   #', '#    #.  #', '##########'],
    ];
    const DIRS = {u: [-1, 0], d: [1, 0], l: [0, -1], r: [0, 1]};
    /**
     * Prévu pour plus tard (de nouvelles cases ou de nouveaux objets : trou, sol glissant…) sans toucher aux niveaux d'aujourd'hui :
     * un caractère hors de « # .$*@+ » est lu comme du sol et noté dans s.special {case: caractère} ; un niveau peut aussi porter
     * des réglages (META[id], 3e élément de soko.add) — le moteur d'aujourd'hui les ignore. FORMAT dit la version de ces règles.
     */
    const FORMAT = 1;
    /** lire un niveau → l'état de départ */
    function parse(lines) {
        const h = lines.length, w = Math.max(...lines.map(l => l.length)), map = [], boxes = []; let p = -1; const special = {};
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
            const ch = lines[r][c] || ' ', i = r * w + c;
            map.push(ch === '#' ? '#' : '.+*'.includes(ch) ? '.' : ' ');
            if (ch === '$' || ch === '*') boxes.push(i);
            if (ch === '@' || ch === '+') p = i;
            if (!'# .$*@+'.includes(ch)) special[i] = ch;
        }
        // le dehors (le sol qu'on n'atteint pas depuis l'archiviste) : ~
        const seen = new Set([p]), todo = [p];
        while (todo.length) { const i = todo.pop(); for (const [dr, dc] of Object.values(DIRS)) { const r = Math.floor(i / w) + dr, c = i % w + dc, j = r * w + c; if (r < 0 || c < 0 || r >= h || c >= w || map[j] === '#' || seen.has(j)) continue; seen.add(j); todo.push(j); } }
        for (let i = 0; i < map.length; i++) if (map[i] !== '#' && !seen.has(i)) map[i] = '~';
        const s = {w, h, map: map.join(''), boxes: boxes.sort((a, b) => a - b), p, moves: 0, pushes: 0};
        if (Object.keys(special).length) s.special = special;
        return s;
    }
    const level = n => parse(LEVELS[Math.max(0, Math.min(LEVELS.length - 1, n))]);
    const goals = s => [...s.map].map((ch, i) => (ch === '.' ? i : -1)).filter(i => i >= 0);
    const won = s => s.boxes.every(b => s.map[b] === '.');
    const step = (s, i, d) => { const [dr, dc] = DIRS[d], r = Math.floor(i / s.w) + dr, c = i % s.w + dc; return r < 0 || c < 0 || r >= s.h || c >= s.w ? -1 : r * s.w + c; };
    const open = (s, i) => i >= 0 && s.map[i] !== '#' && s.map[i] !== '~';
    /** un pas : 'u' | 'd' | 'l' | 'r' → {moved, pushed, won} (l'état change) */
    function move(s, d) {
        if (!DIRS[d]) return {moved: false};
        const n = step(s, s.p, d); if (!open(s, n)) return {moved: false};
        const bi = s.boxes.indexOf(n);
        if (bi >= 0) {
            const nn = step(s, n, d); if (!open(s, nn) || s.boxes.includes(nn)) return {moved: false};
            s.boxes[bi] = nn; s.boxes.sort((a, b) => a - b); s.p = n; s.moves++; s.pushes++;
            return {moved: true, pushed: true, box: nn, won: won(s)};
        }
        s.p = n; s.moves++;
        return {moved: true, pushed: false, won: won(s)};
    }
    /** les cases où un carton est perdu à coup sûr (on ne peut plus jamais l'amener sur un emplacement) : celles qu'on n'atteint pas en « tirant » depuis un emplacement */
    function deadCells(s) {
        const live = new Set(goals(s)), todo = [...live];
        while (todo.length) {
            const i = todo.pop();
            for (const d of Object.keys(DIRS)) { const b = step(s, i, d), pl = b >= 0 ? step(s, b, d) : -1; if (open(s, b) && open(s, pl) && !live.has(b)) { live.add(b); todo.push(b); } }
        }
        const dead = new Set(); for (let i = 0; i < s.map.length; i++) if (open(s, i) && !live.has(i)) dead.add(i);
        return dead;
    }
    /** les cases où l'archiviste peut aller sans rien pousser, et le chemin pour y aller */
    function reach(s, boxes, from) {
        const bs = new Set(boxes), prev = new Map([[from, null]]), todo = [from];
        for (let k = 0; k < todo.length; k++) { const i = todo[k]; for (const d of Object.keys(DIRS)) { const j = step(s, i, d); if (!open(s, j) || bs.has(j) || prev.has(j)) continue; prev.set(j, [i, d]); todo.push(j); } }
        return prev;
    }
    function pathTo(prev, to) { const out = []; let x = to; while (prev.get(x)) { const [i, d] = prev.get(x); out.push(d); x = i; } return out.reverse().join(''); }
    /**
     * la recherche (largeur d'abord sur les poussées) → {path: 'udlr…' qui gagne (le moins de poussées) ou null, full: true si tout a été
     * exploré (donc null = vraiment plus de solution), false si on s'est arrêté avant (max états, ou ms millisecondes : l'écran ne gèle pas)}
     */
    function search(s0, max = 400000, ms = 0) {
        const s = {...s0, boxes: s0.boxes.slice()}; if (won(s)) return {path: '', full: true};
        const dead = deadCells(s); if (s.boxes.some(b => dead.has(b) && s.map[b] !== '.')) return {path: null, full: true};
        const until = ms > 0 ? Date.now() + ms : 0;
        const key = (boxes, p) => `${boxes.join(',')}|${Math.min(...reach(s, boxes, p).keys())}`;
        const start = {boxes: s.boxes.slice(), p: s.p, path: '', parent: null};
        const seen = new Set([key(start.boxes, start.p)]); let layer = [start], n = 0;
        while (layer.length) {
            if (seen.size >= max) return {path: null, full: false};
            const next = [];
            for (const st of layer) {
                if (until && (++n & 63) === 0 && Date.now() > until) return {path: null, full: false};
                const rc = reach(s, st.boxes, st.p);
                for (const b of st.boxes) for (const d of Object.keys(DIRS)) {
                    const back = {u: 'd', d: 'u', l: 'r', r: 'l'}[d], stand = step(s, b, back), to = step(s, b, d);
                    if (!rc.has(stand) || !open(s, to) || st.boxes.includes(to) || dead.has(to)) continue;
                    const boxes = st.boxes.map(x => (x === b ? to : x)).sort((a, c) => a - c);
                    const k = key(boxes, b); if (seen.has(k)) continue; seen.add(k);
                    const path = st.path + pathTo(rc, stand) + d, nst = {boxes, p: b, path};
                    if (boxes.every(x => s.map[x] === '.')) return {path, full: true};
                    next.push(nst);
                }
            }
            layer = next;
        }
        return {path: null, full: true};
    }
    /** le solveur : la suite de pas 'udlr…' qui gagne (le moins de poussées), ou null (impossible, ou trop long : max états, ms millisecondes) */
    const solve = (s0, max = 400000, ms = 0) => search(s0, max, ms).path;
    /* les solutions gardées (niveaux 21 et plus, app-jeu-defis-niveaux.js) : SOLS[n] = 'udlr…' en abrégé (« 3r » = « rrr ») */
    const SOLS = [];
    const unpack = t => String(t || '').replace(/(\d+)([udlr])/g, (_, k, d) => d.repeat(Number(k)));
    const pack = t => String(t || '').replace(/([udlr])\1+/g, m => `${m.length}${m[0]}`);
    const plans = new Map();
    /** le plan d'un niveau : avant chaque poussée de la solution gardée, les cartons, la case d'où pousser, le sens, et le carton (from → to) */
    function plan(n) {
        if (plans.has(n)) return plans.get(n);
        let out = null; const sol = unpack(SOLS[n]);
        if (sol && LEVELS[n]) {
            const s = level(n); out = [];
            for (const d of sol) {
                const at = step(s, s.p, d), box = s.boxes.includes(at), before = s.boxes.join(','), p = s.p;
                const r = move(s, d); if (!r.moved) { out = null; break; }
                if (box) out.push({boxes: before, stand: p, d, from: at, to: r.box});
            }
            if (out && !won(s)) out = null;
        }
        plans.set(n, out); return out;
    }
    /**
     * le conseil depuis l'état présent du niveau n → {d: 'u'|'d'|'l'|'r'} (le prochain pas), {d: ''} (gagné),
     * {none: true} (plus aucune solution d'ici, c'est sûr), {unknown: true} (pas trouvé à temps : rien n'est perdu pour autant)
     * D'abord la solution gardée (si les cartons sont là où elle passe), puis le solveur, borné (états et temps) pour ne pas geler l'écran.
     */
    function hintAt(s, n, {max = 150000, ms = 700} = {}) {
        if (won(s)) return {d: ''};
        const pl = Number.isInteger(n) ? plan(n) : null, key = s.boxes.join(',');
        if (pl) for (let j = pl.length - 1; j >= 0; j--) {
            if (pl[j].boxes !== key) continue;
            const w = walk(s, pl[j].stand); if (w !== null) return {d: w ? w[0] : pl[j].d};
        }
        const r = search(s, max, ms);
        return r.path ? {d: r.path[0]} : r.full ? {none: true} : {unknown: true};
    }
    /** le prochain pas d'une solution depuis l'état présent (l'indice) : 'u' | 'd' | 'l' | 'r', '' si gagné, null si plus possible (ou pas trouvé) */
    function hint(s, max, n) { const r = hintAt(s, n, {max: max || 400000, ms: 0}); return r.d === undefined ? null : r.d; }
    /** le chemin de l'archiviste jusqu'à une case (sans rien pousser) : 'udlr…', '' s'il y est, null si on n'y va pas */
    function walk(s, to) { const prev = reach(s, s.boxes, s.p); return prev.has(to) ? pathTo(prev, to) : null; }
    /*
     * Deux numéros pour un niveau :
     *  - son identifiant (id) : sa place dans LEVELS, qui ne change JAMAIS (les records « n{id} », la partie en cours « lv » et le choix
     *    « Commencer au niveau » le gardent) — les niveaux ajoutés plus tard prennent les id suivants ;
     *  - sa place à l'écran (pos, à partir de 0) : ORDER[pos] = id, rangé par palier puis par difficulté (« Niveau {pos + 1} »).
     * Ainsi on peut insérer de nouveaux niveaux dans un palier sans que les ✓, les records ou les parties gardées changent de niveau.
     */
    /* les paliers (pour l'écran : onglets et choix du niveau) : {name, from} (from : une place à l'écran) ; complétés par app-jeu-defis-niveaux.js */
    const TIERS = [{name: 'Débutant', from: 0}];
    const ORDER = LEVELS.map((_, i) => i), POS = new Map();
    const reindex = () => { POS.clear(); ORDER.forEach((id, pos) => POS.set(id, pos)); };
    reindex();
    const META = [];
    const soko = {FORMAT, LEVELS, SOLS, META, TIERS, ORDER, DIRS, parse, level, goals, won, move, search, solve, hint, hintAt, plan, walk, deadCells, pack, unpack, count: LEVELS.length};
    /** ajouter des niveaux (à la fin, sans toucher aux id existants) : list = [['ligne|ligne|…', 'solution abrégée', {réglages, facultatif}], …], tiers = [{name, from}] */
    soko.add = (list, tiers) => {
        for (const [txt, sol, meta] of list) { SOLS[LEVELS.length] = sol || ''; if (meta && typeof meta === 'object') META[LEVELS.length] = meta; ORDER.push(LEVELS.length); LEVELS.push(String(txt).split('|')); }
        if (tiers) { TIERS.length = 0; TIERS.push(...tiers); }
        plans.clear(); soko.count = LEVELS.length; reindex();
        return soko.count;
    };
    /** l'ordre d'affichage : order = tous les id, chacun une fois ; tiers = les paliers (places à l'écran) ; refusé (false) s'il manque un id */
    soko.setOrder = (order, tiers) => {
        if (!Array.isArray(order) || order.length !== LEVELS.length || new Set(order).size !== LEVELS.length || order.some(id => !(id >= 0 && id < LEVELS.length && Number.isInteger(id)))) return false;
        ORDER.length = 0; ORDER.push(...order); reindex();
        if (tiers) { TIERS.length = 0; TIERS.push(...tiers); }
        return true;
    };
    /** la place à l'écran d'un niveau (id) ; l'id à une place */
    soko.posOf = id => (POS.has(id) ? POS.get(id) : 0);
    soko.idAt = pos => ORDER[Math.max(0, Math.min(ORDER.length - 1, pos))];
    /** une valeur gardée (record, partie, réglage) → un id valable (les anciens numéros 0…259 SONT des id : rien à convertir) */
    soko.cleanId = v => { const n = Math.floor(Number(v)); return n >= 0 && n < LEVELS.length ? n : 0; };
    /*
     * Les parties : la partie 1 (les classiques : murs, cartons, emplacements) est tout ce qui existe aujourd'hui. Une partie 2 (d'autres
     * mécanismes, son propre moteur) viendra APRÈS, sans toucher à la partie 1 : ses niveaux prendront les id suivants (add, avec
     * {part: 2, …} en réglages), ses paliers s'ajouteront à la fin de TIERS avec part: 2, et l'écran pourra montrer un onglet par partie.
     */
    const PARTS = [{part: 1, name: 'Les classiques'}];
    soko.PARTS = PARTS;
    /** la partie d'un niveau (id) : 1 sauf si ses réglages disent autre chose */
    soko.partOf = id => Number(META[id]?.part) || 1;
    /** le palier d'une place à l'écran (à partir de 0) → son rang dans TIERS */
    soko.tierOf = n => { let k = 0; TIERS.forEach((t, i) => { if (n >= t.from) k = i; }); return k; };

    /* ═════════ 🟫 Pentominos ═════════ */
    const SHAPES = {
        F: ['.##', '##.', '.#.'], I: ['#####'], L: ['####', '#...'], N: ['##..', '.###'], P: ['##', '##', '#.'], T: ['###', '.#.', '.#.'],
        U: ['#.#', '###'], V: ['#..', '#..', '###'], W: ['#..', '##.', '.##'], X: ['.#.', '###', '.#.'], Y: ['####', '.#..'], Z: ['##.', '.#.', '.##'],
    };
    const PIECES = Object.keys(SHAPES);
    const SIZES = {'6x10': [6, 10], '5x12': [5, 12], '4x15': [4, 15], '3x20': [3, 20]};
    const norm = cells => { const r0 = Math.min(...cells.map(x => x[0])), c0 = Math.min(...cells.map(x => x[1])); return cells.map(([r, c]) => [r - r0, c - c0]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); };
    const cellsOf = k => SHAPES[k].flatMap((row, r) => [...row].map((ch, c) => (ch === '#' ? [r, c] : null)).filter(Boolean));
    /** les 8 positions (4 rotations × retourné ou non), dans l'ordre : o = rot + 4 × flip ; les doublons gardés pour que ⟳ et ⇋ restent simples */
    function orient(k, o) {
        let cells = cellsOf(k); const rot = ((o % 4) + 4) % 4, flip = o >= 4;
        if (flip) cells = cells.map(([r, c]) => [r, -c]);
        for (let i = 0; i < rot; i++) cells = cells.map(([r, c]) => [c, -r]);
        return norm(cells);
    }
    const rotate = o => (o >= 4 ? 4 + ((o + 1) % 4) : (o + 1) % 4);
    const flipO = o => (o >= 4 ? (8 - o) % 4 : (4 - o) % 4 + 4);
    /** les positions différentes d'une pièce */
    const uniqueOrients = k => { const seen = new Set(), out = []; for (let o = 0; o < 8; o++) { const c = orient(k, o), s = JSON.stringify(c); if (!seen.has(s)) { seen.add(s); out.push({o, cells: c}); } } return out; };
    /** les cases couvertes par une pièce posée {k, o, r, c} (r, c : le coin haut-gauche de sa boîte) */
    const covered = (p) => orient(p.k, p.o).map(([dr, dc]) => [p.r + dr, p.c + dc]);
    /** poser est-il possible ? board : {h, w, placed:[{k,o,r,c}]} */
    function fits(b, p) {
        const used = new Set(); b.placed.forEach(q => { if (q.k !== p.k) covered(q).forEach(([r, c]) => used.add(r * b.w + c)); });
        return covered(p).every(([r, c]) => r >= 0 && c >= 0 && r < b.h && c < b.w && !used.has(r * b.w + c));
    }
    const pentoNew = size => { const [h, w] = SIZES[size] || SIZES['6x10']; return {h, w, placed: []}; };
    const pentoDone = b => b.placed.length === 12;
    /**
     * le solveur : complète le rectangle avec les pièces qui restent (celles posées restent en place). Rend la liste complète des pièces, ou null.
     * On remplit toujours la première case vide (dans le sens de la longueur), et on écarte les trous dont la taille n'est pas un multiple de 5.
     */
    function pentoSolve(b, maxNodes = 3e6) {
        const {h, w} = b, long = w >= h, N = h * w, order = [];
        if (long) { for (let c = 0; c < w; c++) for (let r = 0; r < h; r++) order.push(r * w + c); } else for (let i = 0; i < N; i++) order.push(i);
        const grid = new Array(N).fill(null);
        for (const p of b.placed) for (const [r, c] of covered(p)) { if (r < 0 || c < 0 || r >= h || c >= w || grid[r * w + c]) return null; grid[r * w + c] = p.k; }
        const left = PIECES.filter(k => !b.placed.some(p => p.k === k));
        // pour chaque pièce, ses positions avec la case « de tête » (la première dans l'ordre de remplissage) mise en (0, 0)
        const forms = Object.fromEntries(left.map(k => [k, uniqueOrients(k).map(({o, cells}) => {
            const head = cells.slice().sort((x, y) => (long ? x[1] - y[1] || x[0] - y[0] : x[0] - y[0] || x[1] - y[1]))[0];
            return {o, cells, head};
        })]));
        let nodes = 0; const sol = [], used = new Set();
        const holesOk = () => {
            const seen = new Uint8Array(N);
            for (let i = 0; i < N; i++) {
                if (grid[i] || seen[i]) continue;
                let n = 0; const st = [i]; seen[i] = 1;
                while (st.length) { const j = st.pop(); n++; const r = Math.floor(j / w), c = j % w; for (const [rr, cc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) { if (rr < 0 || cc < 0 || rr >= h || cc >= w) continue; const x = rr * w + cc; if (!grid[x] && !seen[x]) { seen[x] = 1; st.push(x); } } }
                if (n % 5) return false;
            }
            return true;
        };
        if (!holesOk()) return null;
        const rec = (from) => {
            if (++nodes > maxNodes) return false;
            let k = from; while (k < N && grid[order[k]]) k++;
            if (k >= N) return true;
            const i = order[k], r0 = Math.floor(i / w), c0 = i % w;
            for (const key of left) {
                if (used.has(key)) continue;
                for (const f of forms[key]) {
                    const r = r0 - f.head[0], c = c0 - f.head[1], cells = f.cells.map(([dr, dc]) => [r + dr, c + dc]);
                    if (!cells.every(([rr, cc]) => rr >= 0 && cc >= 0 && rr < h && cc < w && !grid[rr * w + cc])) continue;
                    cells.forEach(([rr, cc]) => { grid[rr * w + cc] = key; }); used.add(key); sol.push({k: key, o: f.o, r, c});
                    if (holesOk() && rec(k + 1)) return true;
                    cells.forEach(([rr, cc]) => { grid[rr * w + cc] = null; }); used.delete(key); sol.pop();
                    if (nodes > maxNodes) return false;
                }
            }
            return false;
        };
        return rec(0) ? [...b.placed, ...sol] : null;
    }
    const pento = {SHAPES, PIECES, SIZES, orient, rotate, flip: flipO, uniqueOrients, covered, fits, create: pentoNew, done: pentoDone, solve: pentoSolve};

    /* ═════════ 🔵 Symboles à repérer ═════════ */
    /** le plan projectif d'ordre n (n premier : 2, 3, 5, 7) : n² + n + 1 cartes de n + 1 symboles (la construction du trésor « jeu des symboles », lot 21) */
    function fano(n) {
        const cards = [];
        for (let m = 0; m < n; m++) for (let b = 0; b < n; b++) { const c = []; for (let x = 0; x < n; x++) c.push(x * n + ((m * x + b) % n)); c.push(n * n + m); cards.push(c); }
        for (let x = 0; x < n; x++) { const c = []; for (let y = 0; y < n; y++) c.push(x * n + y); c.push(n * n + n); cards.push(c); }
        const inf = []; for (let m = 0; m <= n; m++) inf.push(n * n + m); cards.push(inf);
        return cards;
    }
    const common = (a, b) => a.filter(x => b.includes(x));
    const shuffleR = (list, rand) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    /** un paquet mélangé : les cartes (symboles dans le désordre) */
    const deck = (n, rand = Math.random) => shuffleR(fano(n), rand).map(c => shuffleR(c, rand));
    const EMOJIS = ['🌳', '🏠', '🐄', '🌾', '🍎', '🐓', '🐴', '🚂', '⛵', '🕰️', '🧺', '🌻', '🐝', '🦉', '🐟', '🍞', '🧀', '🍇', '🥕', '🐑', '🐐', '🦆', '🐱', '🐶', '🌙', '☀️', '🔑', '✂️', '🧵', '📯', '🚲', '⚓', '🎈', '🪁', '🍄', '🌰', '🐌', '🦋', '🐞', '🌈', '🔔', '🧭', '📷', '🎻', '🪵', '🧤', '👒', '🕯️', '📜', '🪶', '🍐', '🥖', '🐇', '🦔', '🐸', '🌵', '⭐', '❄️', '🎩', '🧶', '🪣'];
    const sym = {fano, common, deck, EMOJIS, sizes: {3: 13, 5: 31, 7: 57}};

    /* ═════════ 🔢 Le compte est bon ═════════ */
    const PLAQUES = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 25, 50, 75, 100];
    /** un tirage : 6 plaques et une cible de 101 à 999 (ou celle donnée) */
    function draw(rand = Math.random, target = 0) {
        const nums = shuffleR(PLAQUES, rand).slice(0, 6).sort((a, b) => a - b);
        return {nums, target: target || 101 + Math.floor(rand() * 899)};
    }
    /** une opération : rend le résultat entier positif, ou null (division pas juste, soustraction négative ou nulle) */
    function op(a, o, b) {
        if (o === '+') return a + b;
        if (o === '-') return a > b ? a - b : null;
        if (o === '×' || o === '*') return a * b;
        if (o === '÷' || o === '/') return b > 0 && a % b === 0 ? a / b : null;
        return null;
    }
    /**
     * le solveur : le compte exact s'il existe (le plus court), sinon le plus proche → {best, diff, steps: [[a, op, b, r]]}
     * use : n'utiliser que les « use » premières plaques (l'ordinateur facile) ; maxNodes : la borne du calcul
     */
    function solveCompte(nums, target, {use = 6, maxNodes = 4e6} = {}) {
        const start = nums.slice(0, use);
        let best = {best: start.reduce((a, x) => (Math.abs(x - target) < Math.abs(a - target) ? x : a), start[0]), steps: []}; best.diff = Math.abs(best.best - target);
        let nodes = 0; const steps = [];
        const rec = list => {
            if (++nodes > maxNodes || (best.diff === 0 && best.steps.length <= steps.length)) return;
            for (let i = 0; i < list.length; i++) for (let j = 0; j < list.length; j++) {
                if (i === j) continue;
                const a = list[i], b = list[j]; if (a < b) continue;
                if (a === b && i > j) continue;
                for (const o of ['+', '×', '-', '÷']) {
                    if ((o === '+' || o === '×') && a === b && i > j) continue;
                    if ((o === '×' || o === '÷') && b === 1) continue;
                    const r = op(a, o, b); if (r === null || (o === '-' && r === b) || (o === '÷' && r === b)) continue;
                    steps.push([a, o, b, r]);
                    const d = Math.abs(r - target);
                    if (d < best.diff || (d === best.diff && steps.length < best.steps.length)) best = {best: r, diff: d, steps: steps.slice()};
                    if (d > 0 || steps.length < best.steps.length) { const rest = list.filter((_, k) => k !== i && k !== j); rest.push(r); if (rest.length > 1) rec(rest); }
                    steps.pop();
                    if (nodes > maxNodes) return;
                }
            }
        };
        rec(start);
        return best;
    }
    /** les points d'un tour : le compte est bon 10, à 5 près 7, à 10 près 5, sinon 0 */
    const points = diff => (diff === 0 ? 10 : diff <= 5 ? 7 : diff <= 10 ? 5 : 0);
    const compte = {PLAQUES, draw, op, solve: solveCompte, points};

    /* ═════════ ✏️ Mots en grille ═════════ */
    /** un mot pour la grille : capitales sans accents, lettres seulement (« Élise » → « ELISE ») */
    const up = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/Œ/g, 'OE').replace(/Æ/g, 'AE').replace(/[^A-Z]/g, '');
    /**
     * la grille : chaque mot posé croise un mot déjà posé (sauf le premier) — la construction des mots croisés du trésor (lot 21), puis rognée.
     * entries : [{w, clue}] → {rows, cols, cells: {'r,c': lettre}, placed: [{w, clue, r, c, dir: 'h'|'v', n}]}
     */
    function crossword(entries, size = 17) {
        const cells = new Map(), placed = [], key = (r, c) => `${r},${c}`, at = (r, c) => cells.get(key(r, c));
        const fitsW = (w, r, c, dir) => {
            const [dr, dc] = dir === 'h' ? [0, 1] : [1, 0];
            if (r < 0 || c < 0 || r + dr * (w.length - 1) >= size || c + dc * (w.length - 1) >= size) return -1;
            if (at(r - dr, c - dc) || at(r + dr * w.length, c + dc * w.length)) return -1;
            let cross = 0;
            for (let i = 0; i < w.length; i++) { const rr = r + dr * i, cc = c + dc * i, x = at(rr, cc); if (x) { if (x !== w[i]) return -1; if (placed.some(p => p.dir === dir && covers(p, rr, cc))) return -1; cross++; } else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1; }
            return cross;
        };
        const covers = (p, r, c) => (p.dir === 'h' ? r === p.r && c >= p.c && c < p.c + p.w.length : c === p.c && r >= p.r && r < p.r + p.w.length);
        const put = (e, r, c, dir) => { const [dr, dc] = dir === 'h' ? [0, 1] : [1, 0]; [...e.w].forEach((ch, i) => cells.set(key(r + dr * i, c + dc * i), ch)); placed.push({...e, r, c, dir}); };
        const list = entries.filter(e => e.w.length >= 3 && e.w.length < size).slice().sort((a, b) => b.w.length - a.w.length);
        if (!list.length) return {rows: 0, cols: 0, cells: {}, placed: []};
        put(list[0], Math.floor(size / 2), Math.max(0, Math.floor((size - list[0].w.length) / 2)), 'h');
        for (let pass = 0; pass < 2; pass++) for (const e of list) {
            if (placed.some(p => p.w === e.w)) continue;
            let best = null;
            for (const p of placed) for (let i = 0; i < p.w.length; i++) for (let j = 0; j < e.w.length; j++) {
                if (p.w[i] !== e.w[j]) continue; const dir = p.dir === 'h' ? 'v' : 'h';
                const r = p.dir === 'h' ? p.r - j : p.r + i, c = p.dir === 'h' ? p.c + i : p.c - j, f = fitsW(e.w, r, c, dir);
                if (f > 0 && (!best || f > best.f)) best = {r, c, dir, f};
            }
            if (best) put(e, best.r, best.c, best.dir);
        }
        // rogner
        const all = [...cells.keys()].map(k => k.split(',').map(Number)), r0 = Math.min(...all.map(x => x[0])), c0 = Math.min(...all.map(x => x[1]));
        const out = {}; cells.forEach((ch, k) => { const [r, c] = k.split(',').map(Number); out[`${r - r0},${c - c0}`] = ch; });
        placed.forEach(p => { p.r -= r0; p.c -= c0; });
        const starts = [...new Set(placed.map(p => `${p.r},${p.c}`))].sort((a, b) => { const [ra, ca] = a.split(',').map(Number), [rb, cb] = b.split(',').map(Number); return ra - rb || ca - cb; });
        placed.forEach(p => { p.n = starts.indexOf(`${p.r},${p.c}`) + 1; });
        return {rows: Math.max(...all.map(x => x[0])) - r0 + 1, cols: Math.max(...all.map(x => x[1])) - c0 + 1, cells: out, placed};
    }
    /** les cases d'un mot posé */
    const wordCells = p => [...p.w].map((_, i) => (p.dir === 'h' ? `${p.r},${p.c + i}` : `${p.r + i},${p.c}`));
    /** la grille est-elle remplie juste ? typed : {'r,c': lettre} */
    const gridDone = (g, typed) => Object.entries(g.cells).every(([k, ch]) => typed[k] === ch);
    const wrongCells = (g, typed) => Object.keys(typed).filter(k => typed[k] && g.cells[k] && typed[k] !== g.cells[k]);
    /** des mots de tous les jours (quand l'arbre n'en donne pas assez) : [mot, définition simple] */
    const GENERIC = [
        ['ARBRE', 'Il a un tronc, des branches et des racines.'], ['FAMILLE', 'Les parents, les enfants, les cousins…'], ['MAISON', 'On y habite.'], ['JARDIN', 'On y fait pousser des légumes et des fleurs.'],
        ['ECOLE', 'On y apprend à lire et à compter.'], ['VILLAGE', 'Plus petit qu’une ville.'], ['MARIAGE', 'On s’y dit « oui ».'], ['BAPTEME', 'Une fête pour un nouveau-né, à l’église.'],
        ['COUSIN', 'Le fils de mon oncle.'], ['TANTE', 'La sœur de mon père ou de ma mère.'], ['ONCLE', 'Le frère de mon père ou de ma mère.'], ['NEVEU', 'Le fils de mon frère ou de ma sœur.'],
        ['ANCETRE', 'Une personne de la famille qui a vécu bien avant nous.'], ['ALBUM', 'On y range les photos.'], ['PHOTO', 'Une image prise avec un appareil.'], ['LETTRE', 'On l’écrit, on la met dans une enveloppe.'],
        ['MAIRIE', 'On y garde les registres de l’état civil.'], ['EGLISE', 'Le curé y tient les registres de baptêmes.'], ['ARCHIVES', 'Les vieux papiers bien rangés.'], ['REGISTRE', 'Un grand cahier où l’on note les naissances.'],
        ['PRENOM', 'Pierre, Marie ou Jean, par exemple.'], ['NAISSANCE', 'Le premier jour de la vie.'], ['FERME', 'On y élève des vaches et des poules.'], ['MOULIN', 'Il fait de la farine avec le blé.'],
        ['BLE', 'On en fait la farine du pain.'], ['PAIN', 'Le boulanger le cuit chaque matin.'], ['FORGE', 'L’atelier du forgeron.'], ['METIER', 'Le travail de quelqu’un.'],
        ['SOLDAT', 'Il part à la guerre.'], ['BATEAU', 'Il flotte sur l’eau.'], ['TRAIN', 'Il roule sur des rails.'], ['VALISE', 'On y met ses habits pour partir.'],
        ['GRENIER', 'La pièce sous le toit, pleine de souvenirs.'], ['MALLE', 'Un grand coffre de voyage.'], ['HORLOGE', 'Elle donne l’heure au mur.'], ['BERCEAU', 'Le lit du bébé.'],
        ['NOCES', 'La fête du mariage.'], ['HERITAGE', 'Ce que l’on reçoit de ses parents.'], ['SOUVENIR', 'Ce dont on se rappelle.'], ['RACINES', 'Les origines d’une famille.'],
        ['BLASON', 'Le dessin des armoiries.'], ['CARTE', 'Elle montre les routes et les villages.'], ['PLUME', 'On écrivait avec, trempée dans l’encre.'], ['ENCRE', 'Le liquide noir pour écrire.'],
    ];
    const grille = {up, crossword, wordCells, done: gridDone, wrong: wrongCells, GENERIC};

    const API = {soko, pento, sym, compte, grille};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_DEFIS = API;
})(typeof window !== 'undefined' ? window : globalThis);
