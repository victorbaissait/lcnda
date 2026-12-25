/* LCNDA — ⚂ 421 : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau2.js).
 * Trois dés, des jetons (21 au départ dans le pot), 2 à 6 joueurs. Le but : se débarrasser de ses jetons.
 * Les combinaisons, de la meilleure à la moins bonne (et ce qu'elles valent en jetons) :
 *   421 (10) · 1-1-1 (7) · 1-1-6 (6, deux as et un six) · 6-6-6 (6) · 1-1-5 (5) · 5-5-5 (5) · 1-1-4 · 4-4-4 (4) · 1-1-3 · 3-3-3 (3) · 1-1-2 · 2-2-2 (2) ·
 *   suites 6-5-4, 5-4-3, 4-3-2, 3-2-1 (2) · les autres (1), rangées par leur plus gros dé · la nénette 2-2-1, la plus petite.
 *  - La charge : chacun lance une fois ; celui qui a la plus petite combinaison prend dans le pot autant de jetons que vaut la meilleure
 *    combinaison du tour. On continue jusqu'à ce que le pot soit vide.
 *  - La décharge : le premier lance jusqu'à 3 fois (il garde les dés qu'il veut entre deux lancers) ; les autres ne peuvent pas lancer
 *    plus de fois que lui. Celui qui a la meilleure combinaison donne à celui qui a la plus petite autant de jetons qu'elle vaut.
 *    Qui n'a plus de jeton est sorti (il a gagné). Celui qui finit avec tous les jetons a perdu.
 *  - La nénette (2-2-1) : celui qui perd avec elle prend 2 jetons de plus.
 *  - Égalité pour la plus petite combinaison : les joueurs à égalité relancent une fois (la « belle »).
 *  - Le perdant d'un tour commence le tour suivant.
 * L'ordinateur : facile (s'arrête souvent tôt), moyen (garde 4-2-1, les as, les paires), difficile (calcule la meilleure façon de garder).
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const sortD = d => d.slice().sort((a, b) => b - a);
    /** une combinaison : {key, name, value, strength} (plus strength est grand, mieux c'est) */
    function combo(dice) {
        const [a, b, c] = sortD(dice), key = `${a}${b}${c}`;
        if (key === '421') return {key, name: '421', value: 10, strength: 1000};
        if (key === '111') return {key, name: 'Trois as', value: 7, strength: 900};
        if (b === 1 && c === 1) return {key, name: 'Deux as et un {n}', n: a, value: a, strength: 700 + a * 10 + 1};
        if (a === b && b === c) return {key, name: 'Brelan de {n}', n: a, value: a, strength: 700 + a * 10};
        if (a - b === 1 && b - c === 1) return {key, name: SENS('Suite', 'run'), value: 2, strength: 600 + a};
        if (key === '221') return {key, name: 'Nénette', value: 2, strength: 0, nenette: true};
        return {key, name: 'Sans combinaison', value: 1, strength: 100 + a * 36 + b * 6 + c};
    }
    // la place de chaque jet de 3 dés parmi les 216 : la part des jets moins bons (pour l'ordinateur)
    const ALL = []; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) ALL.push([a, b, c]);
    const CDF = (() => { const st = ALL.map(d => combo(d).strength).sort((x, y) => x - y), m = new Map(); st.forEach((v, i) => { if (!m.has(v)) m.set(v, i / 216); }); return m; })();
    const goodness = dice => { const c = combo(dice); return CDF.get(c.strength) + c.value * 0.006; };

    function create(n = 4, {tokens = 21, starter = 0} = {}) {
        n = Math.max(2, Math.min(6, Number(n) || 2));
        const s = {n, total: tokens, pot: tokens, tokens: Array(n).fill(0), phase: 'charge', out: Array(n).fill(false), over: false, loser: -1, roundNo: 0, log: [], last: null};
        newRound(s, starter);
        return s;
    }
    const clone = s => JSON.parse(JSON.stringify(s));
    /** les joueurs encore en jeu (en décharge : ceux qui ont des jetons) */
    const alive = s => [...Array(s.n).keys()].filter(p => !s.out[p]);
    function newRound(s, starter, only = null) {
        const list = only || alive(s), order = [];
        const st = list.includes(starter) ? starter : list[0];
        for (let k = 0; k < s.n; k++) { const p = (st + k) % s.n; if (list.includes(p)) order.push(p); }
        s.round = {order, idx: 0, hands: {}, throws: {}, limit: s.phase === 'charge' || only ? 1 : 3, dice: [0, 0, 0], keep: [false, false, false], thrown: 0, barrage: !!only};
        s.roundNo++;
        return s;
    }
    const current = s => (s.over ? -1 : s.round.order[s.round.idx]);
    /** le joueur en cours lance les dés qu'il ne garde pas */
    function roll(s, rand = Math.random) {
        const R = s.round; if (s.over || R.thrown >= R.limit) return false;
        R.dice = R.dice.map((v, i) => (R.thrown && R.keep[i] ? v : 1 + Math.floor(rand() * 6)));
        R.thrown++;
        if (R.thrown >= R.limit) stop(s);
        return true;
    }
    function toggleKeep(s, i) { const R = s.round; if (s.over || !R.thrown || R.thrown >= R.limit) return false; R.keep[i] = !R.keep[i]; return true; }
    /** le joueur en cours s'arrête là : sa main est gardée ; si tout le monde a joué, le tour se règle */
    function stop(s) {
        const R = s.round, p = current(s); if (p < 0 || !R.thrown) return false;
        R.hands[p] = R.dice.slice(); R.throws[p] = R.thrown;
        // le premier (en décharge) fixe le nombre de lancers des autres
        if (R.idx === 0 && s.phase === 'decharge' && !R.barrage) R.limit = R.thrown;
        R.idx++; R.dice = [0, 0, 0]; R.keep = [false, false, false]; R.thrown = 0;
        if (R.idx >= R.order.length) settle(s);
        return true;
    }
    /** régler le tour : qui donne, qui prend (une égalité pour la plus petite main : la belle entre les joueurs à égalité) */
    function settle(s) {
        const R = s.round, base = R.base || {order: R.order.slice(), hands: {...R.hands}}, ps = R.order;
        const st = p => combo(R.hands[p]).strength, minS = Math.min(...ps.map(st)), low = ps.filter(p => st(p) === minS);
        if (low.length > 1) {
            newRound(s, low[0], low); s.round.base = base;
            s.last = {tie: low.slice(), hands: {...base.hands}, belle: R.base ? {...R.hands} : null};
            return s;
        }
        const loser = low[0], bc = p => combo(base.hands[p]);
        const winner = base.order.filter(p => p !== loser).reduce((a, p) => (bc(p).strength > bc(a).strength ? p : a));
        const wc = bc(winner), lc = bc(loser);
        let n = wc.value + (lc.nenette ? 2 : 0);
        if (s.phase === 'charge') { n = Math.min(n, s.pot); s.pot -= n; s.tokens[loser] += n; }
        else { n = Math.min(n, s.tokens[winner]); s.tokens[winner] -= n; s.tokens[loser] += n; }
        s.last = {winner, loser, n, phase: s.phase, wc: wc.key, lc: lc.key, nenette: !!lc.nenette, hands: {...base.hands}, belle: R.base ? {...R.hands} : null};
        s.log.unshift(s.last); s.log = s.log.slice(0, 30);
        if (s.phase === 'charge' && s.pot === 0) {
            s.phase = 'decharge';
            s.tokens.forEach((t, p) => { if (!t) s.out[p] = true; });
        } else if (s.phase === 'decharge' && s.tokens[winner] === 0) s.out[winner] = true;
        if (s.tokens.some(t => t === s.total) || alive(s).length < 2) { s.over = true; s.loser = s.tokens.indexOf(Math.max(...s.tokens)); return s; }
        newRound(s, loser);
        return s;
    }

    /* ═════ L'ordinateur ═════ */
    const MASKS = [0, 1, 2, 3, 4, 5, 6, 7];
    /** la meilleure espérance (goodness) en gardant `kept` et en ayant encore `left` lancers (memo) */
    function expect(kept, left, memo) {
        const key = kept.slice().sort().join('') + ':' + left; if (memo.has(key)) return memo.get(key);
        const k = 3 - kept.length; let tot = 0, cnt = 0;
        const rec = (arr, n) => {
            if (!n) { const d = [...kept, ...arr]; tot += left > 1 ? Math.max(goodness(d), ...MASKS.slice(0, 7).map(m => expect(d.filter((_, i) => m & (1 << i)), left - 1, memo))) : goodness(d); cnt++; return; }
            for (let v = 1; v <= 6; v++) rec([...arr, v], n - 1);
        };
        rec([], k);
        const e = tot / cnt; memo.set(key, e); return e;
    }
    /** l'ordinateur : {stop: true} ou {keep: [3 booléens]} (puis on relance) */
    function aiDecide(s, level = 'moyen', rand = Math.random) {
        const R = s.round, d = R.dice, left = R.limit - R.thrown;
        if (!R.thrown) return {roll: true};
        if (left <= 0) return {stop: true};
        const g = goodness(d);
        // ceux qui jouent après le premier : déjà mieux que la plus petite main du tour, on s'arrête souvent
        const played = Object.values(R.hands).map(h => combo(h).strength), worst = played.length ? Math.min(...played) : null, mine = combo(d).strength;
        if (level === 'facile') {
            if (g > 0.6 || rand() < 0.4) return {stop: true};
            return {keep: d.map(v => v === 1 || v === 4 || (v === 2 && rand() < 0.5))};
        }
        if (level === 'moyen') {
            if (mine >= 700 || (worst != null && mine > worst && g > 0.45 && R.idx === R.order.length - 1)) return {stop: true};
            const keep = [false, false, false], has = v => d.indexOf(v);
            const used = new Set();
            const take = v => { const i = d.findIndex((x, k) => x === v && !used.has(k)); if (i >= 0) { used.add(i); keep[i] = true; return true; } return false; };
            const cnt = v => d.filter(x => x === v).length;
            if (has(4) >= 0 && has(2) >= 0 && has(1) >= 0) return {stop: true};
            if (cnt(1) >= 2) { take(1); take(1); return {keep}; }
            const pair = [6, 5, 4, 3, 2].find(v => cnt(v) >= 2); if (pair) { take(pair); take(pair); return {keep}; }
            if (has(4) >= 0 || has(2) >= 0 || has(1) >= 0) { take(4); take(2); take(1); return {keep}; }
            take(Math.max(...d)); return {keep};
        }
        // difficile : comparer « s'arrêter » et chaque façon de garder
        const memo = new Map(); let best = {v: g + (worst != null && mine > worst ? 0.05 : 0), stop: true};
        for (const m of MASKS.slice(0, 7)) { const kept = d.filter((_, i) => m & (1 << i)), v = expect(kept, left, memo); if (v > best.v + 0.005) best = {v, keep: d.map((_, i) => !!(m & (1 << i)))}; }
        return best.stop ? {stop: true} : {keep: best.keep};
    }
    /** faire jouer l'ordinateur jusqu'au bout de son tour */
    function aiTurn(s, level, rand = Math.random) {
        const p = current(s); let guard = 0;
        while (current(s) === p && !s.over && guard++ < 10) {
            const a = aiDecide(s, level, rand);
            if (a.roll) roll(s, rand);
            else if (a.stop) stop(s);
            else { s.round.keep = a.keep; roll(s, rand); }
        }
        return s;
    }

    const API = {combo, goodness, create, clone, newRound, current, alive, roll, toggleKeep, stop, settle, aiDecide, aiTurn, expect};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_421 = API;
})(typeof window !== 'undefined' ? window : globalThis);
