/* LCNDA — 🚧 Course à barricades : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau3.js).
 * Un jeu de course à 2, 3 ou 4 joueurs, avec un dé, sur un réseau de chemins (17 colonnes × 12 lignes) qui mène à l'arrivée, en haut.
 * Chaque joueur a 5 pions dans sa maison, en bas. À son tour, on lance le dé et on avance UN pion d'exactement ce nombre de points :
 *  - on suit les chemins dans n'importe quel sens, sans repasser deux fois par le même point pendant le coup ;
 *  - on peut passer par-dessus les pions (les siens et ceux des autres), jamais par-dessus une barricade ;
 *  - on ne peut pas finir sur un de ses pions ; finir sur un pion d'un autre le renvoie dans sa maison ;
 *  - finir sur une barricade : on la prend et on la repose sur n'importe quel point libre (ni la ligne du bas, ni l'arrivée) ;
 *  - le premier pion qui arrive pile sur l'arrivée fait gagner son joueur. Sans coup possible, on passe.
 * État : {n, seats: [maisons], pawns: [[point | -1 (maison)] × 5 par joueur], bars: [points], turn, die, phase: 'roll' | 'move' | 'place',
 *         over, winner, ply}.
 * L'ordinateur : facile (un coup au hasard), moyen (le pion le plus avancé, une barricade devant le premier adversaire),
 * difficile (chaque coup et chaque place de barricade notés : avance, prises, barricades qui gênent le plus les autres).
 */
(function (root) {
    'use strict';
    const MAP = [
        '........G........',
        '........#........',
        'ooooooooooooooooo',
        'o.......o.......o',
        'ooo#oooo#oooo#ooo',
        '..o.....o.....o..',
        '..oooo#ooo#oooo..',
        '..o.....o.....o..',
        'o#ooooooooooooo#o',
        'o...o...o...o...o',
        'ooooooooooooooooo',
        '..H...H...H...H..',
    ];
    const W = 17, H = MAP.length, PAWNS = 5;
    const PTS = [], ID = {}; // PTS[i] = {x, y} ; ID['x,y'] = i
    const BARS0 = [], HOMES = [];
    MAP.forEach((row, y) => [...row].forEach((ch, x) => {
        if (ch === '.') return;
        const i = PTS.length; PTS.push({x, y, home: ch === 'H'}); ID[x + ',' + y] = i;
        if (ch === '#') BARS0.push(i);
        if (ch === 'H') HOMES.push(i);
    }));
    const GOAL = ID['8,0'];
    const ADJ = PTS.map(({x, y}) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ID[(x + dx) + ',' + (y + dy)]).filter(j => j != null));
    const START = HOMES.map(h => ADJ[h][0]); // le point de la ligne du bas devant chaque maison
    // la maison n'est qu'un point de départ : on n'y entre pas
    const NB = ADJ.map(l => l.filter(j => !PTS[j].home));
    const SEATS = {2: [1, 2], 3: [0, 1, 2], 4: [0, 1, 2, 3]};
    const canHoldBar = i => !PTS[i].home && PTS[i].y < H - 2 && i !== GOAL;

    function create(n = 2) {
        n = [2, 3, 4].includes(Number(n)) ? Number(n) : 2;
        return {n, seats: SEATS[n].slice(), pawns: Array.from({length: n}, () => Array(PAWNS).fill(-1)), bars: BARS0.slice(), turn: 0, die: 0, phase: 'roll', over: false, winner: -1, ply: 0, lastCap: null};
    }
    const clone = s => ({...s, seats: s.seats.slice(), pawns: s.pawns.map(p => p.slice()), bars: s.bars.slice(), lastCap: s.lastCap ? {...s.lastCap} : null});
    const occupant = (s, i) => { for (let p = 0; p < s.n; p++) { const k = s.pawns[p].indexOf(i); if (k >= 0) return {p, k}; } return null; };
    /** les arrivées possibles d'un pion (k) du joueur p avec `die` pas exactement */
    function dests(s, p, k, die = s.die) {
        const from = s.pawns[p][k], bars = new Set(s.bars), out = new Set();
        const startAt = from < 0 ? START[s.seats[p]] : from, used = from < 0 ? 1 : 0;
        const seen = new Set([startAt]);
        const rec = (i, left) => {
            if (left === 0) { out.add(i); return; }
            if (i === GOAL) return;
            for (const j of NB[i]) {
                if (seen.has(j)) continue;
                if (bars.has(j) && left > 1) continue; // une barricade arrête : on ne peut que s'y poser
                seen.add(j); rec(j, left - 1); seen.delete(j);
            }
        };
        rec(startAt, die - used);
        return [...out].filter(i => !s.pawns[p].includes(i));
    }
    /** tous les coups : [{k, to}] */
    function moves(s) {
        if (s.over || s.phase !== 'move') return [];
        const p = s.turn, out = [], seenHome = new Set();
        s.pawns[p].forEach((from, k) => {
            if (from < 0) { if (seenHome.has('h')) return; seenHome.add('h'); }
            for (const to of dests(s, p, k)) out.push({k, to});
        });
        return out;
    }
    function next(s) { s.turn = (s.turn + 1) % s.n; s.phase = 'roll'; s.die = 0; s.ply++; }
    /** lancer le dé (rand → [0, 1[) ; rend la valeur. S'il n'y a aucun coup, le tour passe (s.passed = true). */
    function roll(s, rand = Math.random) {
        if (s.over || s.phase !== 'roll') return 0;
        s.die = 1 + Math.floor(rand() * 6); s.phase = 'move'; s.passed = false; s.lastCap = null;
        if (!moves(s).length) { s.passed = true; const d = s.die; next(s); s.lastDie = d; return d; }
        s.lastDie = s.die;
        return s.die;
    }
    /** avancer le pion k vers `to` ; rend {ok, cap: {p, k} | null, bar: bool, win: bool} */
    function move(s, k, to) {
        if (s.phase !== 'move' || !dests(s, s.turn, k).includes(to)) return {ok: false};
        const p = s.turn, o = occupant(s, to);
        let cap = null;
        if (o && o.p !== p) { s.pawns[o.p][o.k] = -1; cap = o; s.lastCap = {...o, at: to}; }
        s.pawns[p][k] = to;
        if (to === GOAL) { s.over = true; s.winner = p; s.phase = 'over'; return {ok: true, cap, bar: false, win: true}; }
        const bi = s.bars.indexOf(to);
        if (bi >= 0) { s.bars.splice(bi, 1); s.phase = 'place'; return {ok: true, cap, bar: true, win: false}; }
        next(s);
        return {ok: true, cap, bar: false, win: false};
    }
    /** les points où l'on peut reposer une barricade */
    function placeSpots(s) {
        const busy = new Set(s.bars); s.pawns.forEach(l => l.forEach(i => { if (i >= 0) busy.add(i); }));
        const out = []; for (let i = 0; i < PTS.length; i++) if (canHoldBar(i) && !busy.has(i)) out.push(i);
        return out;
    }
    function place(s, i) {
        if (s.phase !== 'place' || !placeSpots(s).includes(i)) return false;
        s.bars.push(i); next(s); return true;
    }

    /* ═════ Distances et ordinateur ═════ */
    /** la distance de chaque point jusqu'à l'arrivée ; une barricade coûte `barCost` pas de plus */
    function distMap(s, barCost = 0) {
        const bars = new Set(s.bars), d = new Array(PTS.length).fill(Infinity); d[GOAL] = 0;
        const q = [GOAL];
        for (let h = 0; h < q.length; h++) { const i = q[h]; for (const j of NB[i]) { const v = d[i] + 1 + (bars.has(j) ? barCost : 0); if (v < d[j]) { d[j] = v; q.push(j); } } }
        HOMES.forEach(hm => { d[hm] = d[ADJ[hm][0]] + 1; });
        return d;
    }
    const pawnDist = (s, p, k, d) => (s.pawns[p][k] < 0 ? d[START[s.seats[p]]] + 1 : d[s.pawns[p][k]]);
    const bestDist = (s, p, d) => Math.min(...s.pawns[p].map((_, k) => pawnDist(s, p, k, d)));
    /** une note de la position pour le joueur me */
    function evaluate(s, me) {
        if (s.over) return s.winner === me ? 1e6 : -1e6;
        const d = distMap(s, 4);
        const score = p => { const ds = s.pawns[p].map((_, k) => pawnDist(s, p, k, d)).sort((a, b) => a - b); return -ds[0] * 10 - ds[1] * 2 - ds.slice(2).reduce((a, b) => a + b, 0) * 0.3; };
        let worst = -Infinity; for (let p = 0; p < s.n; p++) if (p !== me) worst = Math.max(worst, score(p));
        return score(me) - worst * 1.1;
    }
    /** où l'ordinateur repose la barricade */
    function bestPlace(s, {level = 'moyen', rand = Math.random} = {}) {
        const spots = placeSpots(s); if (!spots.length) return null;
        const me = s.turn;
        if (level === 'facile') return spots[Math.floor(rand() * spots.length)];
        if (level === 'moyen') {
            // devant le pion adverse le plus avancé, sur son chemin
            const d = distMap(s, 0); let lead = null;
            for (let p = 0; p < s.n; p++) if (p !== me) s.pawns[p].forEach((_, k) => { const v = pawnDist(s, p, k, d); if (!lead || v < lead.v) lead = {p, k, v}; });
            const cand = spots.filter(i => d[i] < (lead?.v ?? 99) && d[i] >= Math.max(1, (lead?.v ?? 3) - 4));
            const pool = cand.length ? cand : spots;
            return pool.sort((a, b) => d[b] - d[a] + (rand() - 0.5) * 0.1)[0];
        }
        let best = null;
        for (const i of spots) { const t = clone(s); t.bars.push(i); t.phase = 'roll'; const v = evaluate(t, me) + rand() * 0.01; if (!best || v > best.v) best = {v, i}; }
        return best.i;
    }
    /** le coup de l'ordinateur pour le dé lancé : {k, to} */
    function bestMove(s, {level = 'moyen', rand = Math.random} = {}) {
        const list = moves(s); if (!list.length) return null;
        const me = s.turn;
        const win = list.find(m => m.to === GOAL); if (win) return win;
        if (level === 'facile') return list[Math.floor(rand() * list.length)];
        if (level === 'moyen') {
            const d = distMap(s, 0);
            return list.map(m => { const o = occupant(s, m.to); return {m, v: -d[m.to] + (o && o.p !== me ? 3 : 0) + rand() * 0.1}; }).sort((a, b) => b.v - a.v)[0].m;
        }
        let best = null;
        for (const m of list) {
            const t = clone(s); move(t, m.k, m.to);
            if (t.phase === 'place') { const at = bestPlace(t, {level: 'difficile', rand}); place(t, at); }
            const v = evaluate(t, me) + rand() * 0.01;
            if (!best || v > best.v) best = {v, m};
        }
        return best.m;
    }

    const API = {MAP, W, H, PAWNS, PTS, ID, ADJ, NB, GOAL, HOMES, START, SEATS, BARS0, create, clone, dests, moves, roll, move, placeSpots, place, occupant, distMap, evaluate, bestMove, bestPlace, canHoldBar};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_BARRICADES = API;
})(typeof window !== 'undefined' ? window : globalThis);
