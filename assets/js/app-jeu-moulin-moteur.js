/* LCNDA — 🔳 Jeu du moulin (Mérelles) : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau2.js).
 * 24 points sur trois carrés : carré k (0 dehors, 1 milieu, 2 dedans), point 8k + j, j = 0 en haut à gauche puis dans le sens des
 * aiguilles d'une montre (0 coin, 1 milieu du haut, 2 coin, 3 milieu de droite, 4, 5, 6, 7 milieu de gauche).
 *  - Pose : chacun pose ses 9 pions (12 au jeu « à 12 », qui a aussi les diagonales), un par tour, sur un point libre.
 *  - Déplacement : ensuite on fait glisser un pion vers un point voisin libre, le long d'une ligne.
 *  - Vol : celui qui n'a plus que 3 pions peut sauter sur n'importe quel point libre (si la règle est choisie).
 *  - Moulin : trois pions d'un joueur alignés sur une ligne ; en faisant un moulin, on retire un pion à l'autre, pris hors de ses
 *    moulins s'il en a ailleurs.
 *  - On perd avec moins de 3 pions, ou quand on ne peut plus bouger. Nulle : la même position trois fois, ou 50 coups chacun sans prise
 *    (ou, au jeu à 12, le plateau plein après la pose).
 * L'ordinateur : facile (1 coup d'avance, un peu au hasard), moyen (3 coups), difficile (alpha-bêta plus profond, borné en temps).
 */
(function (root) {
    'use strict';
    const OFF = [[-1, -1], [0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0]];
    /** la place d'un point sur une grille 7 × 7 : [colonne, ligne] */
    const pos = i => { const k = Math.floor(i / 8), j = i % 8, d = 3 - k; return [3 + OFF[j][0] * d, 3 + OFF[j][1] * d]; };
    function geometry(diag) {
        const adj = Array.from({length: 24}, () => []), mills = [];
        const link = (a, b) => { adj[a].push(b); adj[b].push(a); };
        for (let k = 0; k < 3; k++) {
            for (let j = 0; j < 8; j++) link(8 * k + j, 8 * k + (j + 1) % 8);
            for (const j of [0, 2, 4, 6]) mills.push([8 * k + j, 8 * k + j + 1, 8 * k + (j + 2) % 8]);
        }
        for (let j = 0; j < 8; j++) {
            if (j % 2 === 1 || diag) { link(j, 8 + j); link(8 + j, 16 + j); mills.push([j, 8 + j, 16 + j]); }
        }
        return {adj, mills, millsOf: Array.from({length: 24}, (_, i) => mills.filter(m => m.includes(i)))};
    }
    const GEO = {9: geometry(false), 12: geometry(true)};
    const geo = s => GEO[s.men === 12 ? 12 : 9];
    const keyOf = s => `${s.b.join('')}|${s.turn}|${s.hand.join(',')}`;
    function create(men = 9, {fly = true} = {}) {
        const s = {men: men === 12 ? 12 : 9, fly: fly !== false, b: Array(24).fill(0), hand: [men === 12 ? 12 : 9, men === 12 ? 12 : 9], turn: 0, quiet: 0, keys: [], over: false, winner: -1, reason: ''};
        s.keys = [keyOf(s)];
        return s;
    }
    const clone = s => ({...s, b: s.b.slice(), hand: s.hand.slice(), keys: s.keys.slice()});
    const count = (s, p) => s.b.reduce((n, x) => n + (x === p + 1 ? 1 : 0), 0);
    const inMill = (s, i) => { const v = s.b[i]; return !!v && geo(s).millsOf[i].some(m => m.every(x => s.b[x] === v)); };
    const phase = (s, p = s.turn) => (s.hand[p] > 0 ? 'pose' : s.fly && count(s, p) === 3 ? 'vol' : 'jeu');
    /** les pions de q qu'on peut prendre : hors moulin, sauf s'ils sont tous dans des moulins */
    function capturable(s, q) {
        const all = []; for (let i = 0; i < 24; i++) if (s.b[i] === q + 1) all.push(i);
        const free = all.filter(i => !inMill(s, i));
        return free.length ? free : all;
    }
    /** les coups : {from (-1 = pose), to, cap (-1 = rien)} */
    function legal(s) {
        if (s.over) return [];
        const p = s.turn, me = p + 1, out = [], G = geo(s), ph = phase(s, p);
        const bases = [];
        if (ph === 'pose') { for (let i = 0; i < 24; i++) if (!s.b[i]) bases.push([-1, i]); }
        else for (let i = 0; i < 24; i++) {
            if (s.b[i] !== me) continue;
            if (ph === 'vol') { for (let j = 0; j < 24; j++) if (!s.b[j]) bases.push([i, j]); }
            else for (const j of G.adj[i]) if (!s.b[j]) bases.push([i, j]);
        }
        for (const [from, to] of bases) {
            if (from >= 0) s.b[from] = 0; s.b[to] = me;
            const mill = G.millsOf[to].some(m => m.every(x => s.b[x] === me));
            if (mill) capturable(s, 1 - p).forEach(c => out.push({from, to, cap: c}));
            s.b[to] = 0; if (from >= 0) s.b[from] = me;
            if (!mill) out.push({from, to, cap: -1});
        }
        return out;
    }
    const same = (a, b) => a.from === b.from && a.to === b.to && a.cap === b.cap;
    function apply(s, m) {
        const p = s.turn;
        if (m.from < 0) s.hand[p]--; else s.b[m.from] = 0;
        s.b[m.to] = p + 1;
        if (m.cap >= 0) { s.b[m.cap] = 0; s.quiet = 0; s.keys = []; } else if (m.from >= 0) s.quiet++;
        s.turn = 1 - p;
        return s;
    }
    function checkEnd(s) {
        const q = s.turn;
        if (s.hand[q] === 0 && count(s, q) + s.hand[q] < 3) { s.over = true; s.winner = 1 - q; s.reason = 'pions'; return s; }
        if (!legal(s).length) {
            s.over = true;
            if (s.b.every(Boolean)) { s.winner = -1; s.reason = 'plein'; } else { s.winner = 1 - q; s.reason = 'bloque'; }
            return s;
        }
        if (s.hand[0] === 0 && s.hand[1] === 0) {
            const k = keyOf(s); s.keys.push(k);
            if (s.keys.filter(x => x === k).length >= 3) { s.over = true; s.winner = -1; s.reason = 'repetition'; return s; }
            if (s.quiet >= 100) { s.over = true; s.winner = -1; s.reason = 'cinquante'; return s; }
        }
        return s;
    }
    /** jouer un coup (vérifié) : true si accepté */
    function play(s, m) {
        const ok = legal(s).find(x => same(x, m)); if (!ok) return false;
        apply(s, ok); checkEnd(s); return true;
    }

    /* ═════ L'ordinateur ═════ */
    function evaluate(s, me) {
        if (s.over) return s.winner === me ? 100000 : s.winner === -1 ? 0 : -100000;
        const G = geo(s), op = 1 - me;
        let v = (count(s, me) + s.hand[me] - count(s, op) - s.hand[op]) * 100;
        for (const m of G.mills) {
            const a = m.filter(x => s.b[x] === me + 1).length, b = m.filter(x => s.b[x] === op + 1).length, e = 3 - a - b;
            if (a === 3) v += 12; else if (b === 3) v -= 12;
            if (a === 2 && e === 1) v += 9; if (b === 2 && e === 1) v -= 11;
        }
        const mob = p => { if (phase(s, p) !== 'jeu') return 0; let n = 0; for (let i = 0; i < 24; i++) if (s.b[i] === p + 1) for (const j of G.adj[i]) if (!s.b[j]) n++; return n; };
        v += (mob(me) - mob(op)) * 2;
        return v;
    }
    function search(s, depth, alpha, beta, me, deadline, nodes) {
        if (s.over || depth === 0) return evaluate(s, me) + (s.over ? (s.winner === me ? depth : -depth) : 0);
        nodes.n++; if (nodes.n % 1024 === 0 && Date.now() > deadline) nodes.stop = true;
        const max = s.turn === me; let best = max ? -Infinity : Infinity;
        const moves = legal(s).sort((a, b) => (b.cap >= 0) - (a.cap >= 0));
        for (const m of moves) {
            const t = clone(s); t.keys = []; apply(t, m); checkEnd(t);
            const v = search(t, depth - 1, alpha, beta, me, deadline, nodes);
            if (max) { if (v > best) best = v; if (v > alpha) alpha = v; } else { if (v < best) best = v; if (v < beta) beta = v; }
            if (alpha >= beta || nodes.stop) break;
        }
        return best;
    }
    function bestMove(s, {level = 'moyen', rand = Math.random, ms = 800} = {}) {
        const moves = legal(s); if (!moves.length) return null;
        const me = s.turn;
        if (level === 'facile') {
            let best = null;
            for (const m of moves) { const t = clone(s); apply(t, m); checkEnd(t); const v = evaluate(t, me) + rand() * 60; if (!best || v > best.v) best = {v, m}; }
            return best.m;
        }
        const maxD = level === 'moyen' ? 3 : 8, deadline = Date.now() + (level === 'moyen' ? ms / 2 : ms);
        let choice = moves[Math.floor(rand() * moves.length)];
        for (let d = 1; d <= maxD; d++) {
            const nodes = {n: 0, stop: false}; let best = null;
            for (const m of moves) {
                const t = clone(s); apply(t, m); checkEnd(t);
                const v = search(t, d - 1, -Infinity, Infinity, me, deadline, nodes) + rand() * 0.5;
                if (nodes.stop) break;
                if (!best || v > best.v) best = {v, m};
            }
            if (nodes.stop || !best) break;
            choice = best.m;
            if (best.v > 50000) break;
        }
        return choice;
    }

    const API = {create, clone, legal, play, apply, checkEnd, count, inMill, capturable, phase, pos, geometry, GEO, geo, same, evaluate, bestMove};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_MOULIN = API;
})(typeof window !== 'undefined' ? window : globalThis);
