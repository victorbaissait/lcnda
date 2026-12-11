/* LCNDA — ✡ Dames chinoises : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau2.js).
 * Le plateau en étoile : 121 trous, en coordonnées hexagonales (q, r, s = −q − r) : un grand hexagone (|q|, |r|, |s| ≤ 4) et six
 * pointes de 10 trous. Pointes, dans le sens des aiguilles d'une montre depuis le haut : 0 (r < −4), 1 (q > 4), 2 (s < −4),
 * 3 (r > 4, en bas), 4 (q < −4), 5 (s > 4). Chacun part de sa pointe et doit remplir la pointe d'en face ((k + 3) % 6).
 *  - 2 joueurs : pointes 3 et 0 ; 3 joueurs : 3, 5, 1 ; 4 joueurs : 3, 4, 0, 1 ; 6 joueurs : toutes.
 *  - Un tour : soit un pas vers un trou voisin libre, soit un ou plusieurs sauts par-dessus un pion voisin (à n'importe qui) vers le
 *    trou libre juste derrière, en enchaînant autant de sauts qu'on veut (jamais deux fois le même trou). Pas de prise.
 *  - Gagne celui qui remplit la pointe d'en face (un pion d'un autre resté chez lui dans cette pointe ne l'empêche pas de gagner).
 *  - Option « pas d'arrêt chez les autres » : on peut traverser une pointe qui n'est ni la sienne ni celle d'en face, pas s'y arrêter.
 * L'ordinateur : facile (un bon coup, un peu au hasard), moyen (le coup qui avance le plus), difficile (deux coups d'avance à soi).
 */
(function (root) {
    'use strict';
    const R = 4;
    const CELLS = [], INDEX = new Map();
    for (let r = -2 * R; r <= 2 * R; r++) for (let q = -2 * R; q <= 2 * R; q++) {
        const s = -q - r;
        const inA = q <= R && r <= R && s <= R, inB = q >= -R && r >= -R && s >= -R;
        if (inA || inB) { INDEX.set(`${q},${r}`, CELLS.length); CELLS.push({q, r, s}); }
    }
    const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
    const at = (q, r) => { const i = INDEX.get(`${q},${r}`); return i == null ? -1 : i; };
    const NB = CELLS.map(c => DIRS.map(([dq, dr]) => at(c.q + dq, c.r + dr)));
    const regionOf = c => (c.r < -R ? 0 : c.q > R ? 1 : c.s < -R ? 2 : c.r > R ? 3 : c.q < -R ? 4 : c.s > R ? 5 : -1);
    const REGION = CELLS.map(regionOf);
    const TRI = [0, 1, 2, 3, 4, 5].map(k => CELLS.map((_, i) => i).filter(i => REGION[i] === k));
    const APEX = [0, 1, 2, 3, 4, 5].map(k => TRI[k].reduce((best, i) => { const c = CELLS[i], d = Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.s)); return !best || d > best.d ? {i, d} : best; }, null).i);
    const SEATS = {2: [3, 0], 3: [3, 5, 1], 4: [3, 4, 0, 1], 6: [3, 4, 5, 0, 1, 2]};
    const dist = (a, b) => { const A = CELLS[a], B = CELLS[b]; return Math.max(Math.abs(A.q - B.q), Math.abs(A.r - B.r), Math.abs(A.s - B.s)); };
    const DIST_APEX = APEX.map(ap => CELLS.map((_, i) => dist(i, ap)));
    const target = k => (k + 3) % 6;

    function create(n = 2, {noStay = false, toEnd = false} = {}) {
        if (!SEATS[n]) throw new Error('2, 3, 4 ou 6 joueurs');
        const b = Array(CELLS.length).fill(-1);
        SEATS[n].forEach((k, p) => TRI[k].forEach(i => { b[i] = p; }));
        return {n, seats: SEATS[n].slice(), b, turn: 0, ranks: [], over: false, noStay: !!noStay, toEnd: !!toEnd, ply: 0, last: null};
    }
    const clone = s => ({...s, b: s.b.slice(), seats: s.seats.slice(), ranks: s.ranks.slice(), last: s.last ? {...s.last, path: s.last.path.slice()} : null});
    /** peut-on s'arrêter sur ce trou ? (option : pas dans les pointes des autres) */
    const canStop = (s, p, i) => !s.noStay || REGION[i] < 0 || REGION[i] === s.seats[p] || REGION[i] === target(s.seats[p]);
    /** les coups d'un pion : [{from, to, path}] (path : les trous traversés, arrivée comprise) */
    function movesFrom(s, from) {
        const p = s.b[from]; if (p < 0) return [];
        const out = [];
        for (const j of NB[from]) if (j >= 0 && s.b[j] < 0 && canStop(s, p, j)) out.push({from, to: j, path: [j], jump: false});
        const seen = new Set([from]), queue = [[from, []]];
        while (queue.length) {
            const [c, path] = queue.shift();
            for (let d = 0; d < 6; d++) {
                const mid = NB[c][d]; if (mid < 0 || s.b[mid] < 0) continue;
                const land = NB[mid][d]; if (land < 0 || s.b[land] >= 0 || seen.has(land)) continue;
                seen.add(land); const np = [...path, land];
                if (canStop(s, p, land)) out.push({from, to: land, path: np, jump: true});
                queue.push([land, np]);
            }
        }
        return out;
    }
    function legal(s) {
        if (s.over) return [];
        const out = []; for (let i = 0; i < CELLS.length; i++) if (s.b[i] === s.turn) out.push(...movesFrom(s, i));
        return out;
    }
    /** p a-t-il rempli la pointe d'en face ? (un pion d'un autre resté chez lui ne compte pas contre) */
    function done(s, p) {
        const t = target(s.seats[p]); let mine = 0;
        for (const i of TRI[t]) {
            const x = s.b[i]; if (x < 0) return false;
            if (x === p) mine++; else if (s.seats[x] !== t) return false;
        }
        return mine > 0;
    }
    function nextTurn(s) {
        if (s.over) return s;
        for (let k = 1; k <= s.n; k++) { const p = (s.turn + k) % s.n; if (!s.ranks.includes(p)) { s.turn = p; return s; } }
        return s;
    }
    function apply(s, m) {
        const p = s.turn; s.b[m.to] = p; s.b[m.from] = -1; s.ply++;
        s.last = {p, from: m.from, to: m.to, path: m.path.slice()};
        if (done(s, p) && !s.ranks.includes(p)) {
            s.ranks.push(p);
            if (!s.toEnd || s.ranks.length >= s.n - 1) {
                s.over = true;
                if (s.toEnd) { for (let q = 0; q < s.n; q++) if (!s.ranks.includes(q)) s.ranks.push(q); }
            }
        }
        // une partie qui n'en finit pas (pions bloqués) : on s'arrête et on classe selon le chemin qui reste
        if (!s.over && s.ply >= 250 * s.n) {
            s.over = true; s.reason = 'longue';
            const rest = [...Array(s.n).keys()].filter(q => !s.ranks.includes(q)).sort((a, b) => progress(s, a) - progress(s, b));
            s.ranks.push(...rest);
        }
        nextTurn(s);
        // un joueur sans coup passe son tour (très rare)
        let guard = 0; while (!s.over && !legal(s).length && guard++ < s.n) nextTurn(s);
        return s;
    }
    const same = (a, b) => a.from === b.from && a.to === b.to;
    function play(s, m) { const ok = legal(s).find(x => same(x, m)); if (!ok) return false; apply(s, ok); return true; }
    /** combien il reste à faire à p (la somme des distances de ses pions au bout de la pointe d'en face) */
    function progress(s, p) { const D = DIST_APEX[target(s.seats[p])]; let n = 0; for (let i = 0; i < CELLS.length; i++) if (s.b[i] === p) n += D[i]; return n; }
    const MIN_LEFT = [0, 1, 1, 2, 2, 2, 3, 3, 3, 3].reduce((a, b) => a + b, 0); // 20 : la pointe pleine

    /* ═════ L'ordinateur ═════ */
    function gain(s, p, m) {
        const D = DIST_APEX[target(s.seats[p])], t = target(s.seats[p]);
        let v = D[m.from] - D[m.to];
        if (REGION[m.to] === t && REGION[m.from] !== t) v += 0.6;
        if (REGION[m.from] === s.seats[p]) v += 0.3; // sortir de chez soi
        v += D[m.from] * 0.04; // faire avancer les retardataires
        return v;
    }
    function bestMove(s, {level = 'moyen', rand = Math.random} = {}) {
        const p = s.turn, moves = legal(s); if (!moves.length) return null;
        const scored = moves.map(m => ({m, v: gain(s, p, m) + rand() * (level === 'facile' ? 3 : 0.05)})).sort((a, b) => b.v - a.v);
        if (level === 'difficile') {
            let best = null;
            for (const {m, v} of scored.slice(0, 18)) {
                const t = clone(s); t.b[m.to] = p; t.b[m.from] = -1;
                if (done(t, p)) return m;
                let v2 = -Infinity; for (let i = 0; i < CELLS.length; i++) if (t.b[i] === p) for (const n of movesFrom(t, i)) v2 = Math.max(v2, gain(t, p, n));
                const tot = v + 0.9 * (v2 === -Infinity ? 0 : v2) + rand() * 0.01;
                if (!best || tot > best.v) best = {v: tot, m};
            }
            return best.m;
        }
        return scored[0].m;
    }

    const API = {R, CELLS, NB, REGION, TRI, APEX, SEATS, DIRS, at, dist, target, create, clone, movesFrom, legal, done, apply, play, same, progress, MIN_LEFT, bestMove, nextTurn};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_HALMA = API;
})(typeof window !== 'undefined' ? window : globalThis);
