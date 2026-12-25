/* LCNDA — 🎲 Jeux de dés (groupe « dés et rébus ») : 🃏 Poker d'as, 🐷 Le cochon, 🎰 Zanzibar — le moteur, sans écran.
 * Testé dans Node (tests/test-jeux-des-rebus.js). Rien de tout cela n'existait dans l'appli (ni jeu, ni trésor) : seuls le 421, le Yams
 * et le Dix mille sont des jeux de dés voisins, dont on reprend la façon de faire (dés gardés, ordinateur qui calcule l'espérance).
 *
 * 🃏 Poker d'as : cinq dés dont les faces sont des cartes (9, 10, valet, dame, roi, as). Chacun son tour lance jusqu'à 3 fois, en gardant
 *    les dés qu'il veut ; le premier fixe le nombre de lancers des autres. La meilleure main gagne la manche ; égalité : la belle (un lancer).
 *    Mains, de la meilleure à la moins bonne : cinq pareils, carré, full, grande suite (10 à l'as), petite suite (9 au roi), brelan,
 *    deux paires, paire, rien. À main égale, ce sont les cartes qui départagent (une paire d'as bat une paire de rois).
 *    Le premier à gagner 3 (ou 5) manches gagne la partie.
 * 🐷 Le cochon : à son tour, on lance un dé autant de fois qu'on ose ; les points s'ajoutent, mais un 1 fait perdre tout ce tour.
 *    On s'arrête quand on veut et on marque. Variante à deux dés : un 1 fait perdre le tour, deux 1 font retomber tout le score à 0.
 *    Le premier à 100 points (ou 50) gagne.
 * 🎰 Zanzibar (règles de bar courantes) : trois dés, des jetons (10 chacun, ou 5). Chacun lance jusqu'à 3 fois, le premier fixe le nombre
 *    de lancers. Les coups : 4-5-6 « Zanzibar » (4 jetons) · trois dés pareils, 1-1-1 le plus fort puis 6-6-6… (3) · 1-2-3 (2) ·
 *    sinon les points (as = 100, six = 60, les autres leur valeur) (1). À coup égal, celui qui a lancé moins de fois l'emporte.
 *    Le meilleur coup donne à celui qui a le moins bon autant de jetons que vaut son coup. Le premier sans jeton a gagné.
 *    Égalité pour le moins bon coup : les joueurs à égalité relancent une fois (la belle).
 * L'ordinateur : facile (s'arrête au hasard), moyen (des règles simples), difficile (calcule ses chances, ou la stratégie connue du cochon).
 * window.LCNDA_DES2 = {poker: {…}, cochon: {…}, zanzi: {…}}
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const clone = s => JSON.parse(JSON.stringify(s));
    const die = rand => 1 + Math.floor(rand() * 6);
    const fact = n => (n <= 1 ? 1 : n * fact(n - 1));
    /** les jets de k dés sans l'ordre : [{dice (triés), prob}] */
    const OUT = {};
    function outcomes(k) {
        if (OUT[k]) return OUT[k];
        const list = [];
        const rec = (f, left, counts) => {
            if (f > 6) { if (left) return; let w = fact(k); const d = []; for (let x = 1; x <= 6; x++) { w /= fact(counts[x]); for (let j = 0; j < counts[x]; j++) d.push(x); } list.push({dice: d, prob: w / 6 ** k}); return; }
            for (let c = 0; c <= left; c++) { counts[f] = c; rec(f + 1, left - c, counts); } counts[f] = 0;
        };
        rec(1, k, [0, 0, 0, 0, 0, 0, 0]);
        return (OUT[k] = list);
    }
    /** les façons différentes de garder des dés (sans les doublons : garder le 1er ou le 2e de deux 5, c'est pareil) → [{mask, kept}] */
    function keeps(dice) {
        const out = [], seen = new Set();
        for (let m = 0; m < (1 << dice.length); m++) {
            const kept = dice.filter((_, i) => m & (1 << i)), key = kept.slice().sort().join('');
            if (!seen.has(key)) { seen.add(key); out.push({mask: m, kept}); }
        }
        return out;
    }
    /** la part des jets de n dés qui font moins bien (la moitié des égaux en plus) : strength → [0, 1] */
    function cdfOf(n, strength) {
        const all = []; const rec = d => { if (d.length === n) { all.push(strength(d)); return; } for (let v = 1; v <= 6; v++) rec([...d, v]); };
        rec([]); all.sort((a, b) => a - b);
        const m = new Map(); all.forEach((v, i) => { if (!m.has(v)) m.set(v, {lo: i, eq: 0}); m.get(v).eq++; });
        const out = new Map(); m.forEach((o, v) => out.set(v, (o.lo + o.eq / 2) / all.length));
        return out;
    }
    /**
     * l'espérance de « valeur » (fonction U d'une main complète) en gardant `kept` avec encore `left` lancers, puis en jouant au mieux.
     * memo : Map, à recréer pour chaque U.
     */
    function expect(kept, left, n, U, memo) {
        const key = 'E' + kept.slice().sort().join('') + ':' + left; if (memo.has(key)) return memo.get(key);
        let e = 0;
        for (const o of outcomes(n - kept.length)) e += o.prob * best([...kept, ...o.dice], left - 1, n, U, memo);
        memo.set(key, e); return e;
    }
    function best(hand, left, n, U, memo) {
        const key = 'V' + hand.slice().sort().join('') + ':' + left; if (memo.has(key)) return memo.get(key);
        let v = U(hand);
        if (left > 0) for (const k of keeps(hand)) if (k.kept.length < n) v = Math.max(v, expect(k.kept, left, n, U, memo));
        memo.set(key, v); return v;
    }

    /* ═════════ Le tour de table commun (poker d'as, zanzibar) : jusqu'à 3 lancers, le premier fixe le nombre des autres ═════════ */
    function newRound(s, starter, only = null) {
        const list = only || [...Array(s.n).keys()], order = [];
        const st = list.includes(starter) ? starter : list[0];
        for (let k = 0; k < s.n; k++) { const p = (st + k) % s.n; if (list.includes(p)) order.push(p); }
        s.round = {order, idx: 0, hands: {}, throws: {}, limit: only ? 1 : 3, dice: Array(s.nd).fill(0), keep: Array(s.nd).fill(false), thrown: 0, barrage: !!only, base: null};
        s.roundNo++;
        return s;
    }
    const current = s => (s.over ? -1 : s.round.order[s.round.idx]);
    function tRoll(s, rand, settle) {
        const R = s.round; if (s.over || R.thrown >= R.limit) return false;
        R.dice = R.dice.map((v, i) => (R.thrown && R.keep[i] ? v : die(rand)));
        R.thrown++;
        if (R.thrown >= R.limit) tStop(s, settle);
        return true;
    }
    function toggleKeep(s, i) { const R = s.round; if (s.over || !R.thrown || R.thrown >= R.limit || i < 0 || i >= s.nd) return false; R.keep[i] = !R.keep[i]; return true; }
    function tStop(s, settle) {
        const R = s.round, p = current(s); if (p < 0 || !R.thrown) return false;
        R.hands[p] = R.dice.slice(); R.throws[p] = R.thrown;
        if (R.idx === 0 && !R.barrage) R.limit = R.thrown;
        R.idx++; R.dice = Array(s.nd).fill(0); R.keep = Array(s.nd).fill(false); R.thrown = 0;
        if (R.idx >= R.order.length) settle(s);
        return true;
    }
    /** l'ordinateur d'un jeu « tour de table » : {roll} | {stop} | {keep: [bool]} */
    function tDecide(s, level, rand, G) {
        const R = s.round, d = R.dice, left = R.limit - R.thrown;
        if (!R.thrown) return {roll: true};
        if (left <= 0) return {stop: true};
        const played = Object.keys(R.hands).map(p => G.rank(R.hands[p]).strength);
        if (level === 'facile') return G.easy(d, rand);
        if (level === 'moyen') return G.medium(d, played, R, rand);
        // difficile : comparer « s'arrêter » et chaque façon de garder, avec ses chances de faire mieux que les mains déjà jouées
        const U = G.utility(played, R), memo = new Map(), n = s.nd;
        let bestV = U(d) + 1e-6, pick = {stop: true};
        for (const k of keeps(d)) {
            if (k.kept.length >= n) continue;
            const v = expect(k.kept, left, n, U, memo);
            if (v > bestV + 1e-9) { bestV = v; pick = {keep: d.map((_, i) => !!(k.mask & (1 << i)))}; }
        }
        return pick;
    }
    function tAiTurn(s, level, rand, decide, roll, stop) {
        const p = current(s); let guard = 0;
        while (current(s) === p && !s.over && guard++ < 10) {
            const a = decide(s, level, rand);
            if (a.roll) roll(s, rand); else if (a.stop) stop(s); else { s.round.keep = a.keep; roll(s, rand); }
        }
        return s;
    }

    /* ═════════ 🃏 POKER D'AS ═════════ */
    // les faces : 1 = 9, 2 = 10, 3 = valet, 4 = dame, 5 = roi, 6 = as
    const PK_CATS = ['Rien', 'Paire', 'Deux paires', 'Brelan', 'Petite suite', 'Grande suite', 'Full', SENS('Carré', 'four-of-a-kind'), 'Cinq pareils'];
    /** une main de poker d'as : {cat (0 à 8), name, strength, groups} */
    function pkRank(dice) {
        const c = [0, 0, 0, 0, 0, 0, 0]; dice.forEach(v => { c[v]++; });
        const g = [1, 2, 3, 4, 5, 6].filter(f => c[f]).map(f => [c[f], f]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
        const shape = g.map(x => x[0]).join('');
        let cat;
        if (shape === '5') cat = 8; else if (shape === '41') cat = 7; else if (shape === '32') cat = 6;
        else if (shape === '11111') cat = !c[1] ? 5 : !c[6] ? 4 : 0;
        else if (shape === '311') cat = 3; else if (shape === '221') cat = 2; else if (shape === '2111') cat = 1; else cat = 0;
        const order = g.flatMap(([k, f]) => Array(k).fill(f));
        let tb = 0; order.forEach(f => { tb = tb * 7 + f; });
        return {cat, name: PK_CATS[cat], strength: cat * 1e6 + tb, top: g[0][1]};
    }
    const PK_CDF = cdfOf(5, d => pkRank(d).strength);
    const pkPct = d => PK_CDF.get(pkRank(d).strength);
    function pkCreate(n = 2, {target = 3, starter = 0} = {}) {
        n = Math.max(2, Math.min(6, Number(n) || 2));
        const s = {game: 'poker', n, nd: 5, target: Number(target) === 5 ? 5 : 3, wins: Array(n).fill(0), starter: Math.max(0, Math.min(n - 1, Number(starter) || 0)), over: false, winner: -1, roundNo: 0, last: null, log: [], round: null};
        return newRound(s, s.starter);
    }
    function pkSettle(s) {
        const R = s.round, base = R.base || {order: R.order.slice(), hands: {...R.hands}};
        const st = p => pkRank(R.hands[p]).strength, top = Math.max(...R.order.map(st)), win = R.order.filter(p => st(p) === top);
        if (win.length > 1) {
            s.last = {tie: win.slice(), hands: {...base.hands}, belle: R.barrage ? {...R.hands} : null};
            newRound(s, win[0], win); s.round.base = base;
            return s;
        }
        const w = win[0]; s.wins[w]++;
        s.last = {winner: w, cat: pkRank(R.hands[w]).cat, hands: {...base.hands}, belle: R.barrage ? {...R.hands} : null};
        s.log.unshift(s.last); s.log = s.log.slice(0, 30);
        if (s.wins[w] >= s.target) { s.over = true; s.winner = w; return s; }
        // le joueur suivant ouvre la manche suivante
        s.starter = (s.starter + 1) % s.n; s.round = null; newRound(s, s.starter);
        return s;
    }
    const pkRoll = (s, rand = Math.random) => tRoll(s, rand, pkSettle);
    const pkStop = s => tStop(s, pkSettle);
    const PK = {
        rank: pkRank,
        easy(d, rand) {
            if (pkPct(d) > 0.6 || rand() < 0.35) return {stop: true};
            const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => { c[v]++; });
            return {keep: d.map(v => c[v] >= 2 || (v >= 5 && rand() < 0.5))};
        },
        medium(d, played, R) {
            const r = pkRank(d), top = played.length ? Math.max(...played) : -1, last = R.idx === R.order.length - 1;
            if (r.cat >= 4 || (last && r.strength > top) || (played.length && r.strength > top && r.cat >= 2)) return {stop: true};
            const c = [0, 0, 0, 0, 0, 0, 0]; d.forEach(v => { c[v]++; });
            if (r.cat === 0) { const hi = Math.max(...d); return {keep: d.map(v => v === hi)}; }
            if (r.cat === 2) return {keep: d.map(v => c[v] >= 2)};
            return {keep: d.map(v => c[v] >= 2)};
        },
        // battre la meilleure main déjà jouée ; sans main avant soi : faire la meilleure main possible
        utility(played) {
            if (!played.length) return pkPct;
            const top = Math.max(...played);
            return h => { const st = pkRank(h).strength; return (st > top ? 1 : st === top ? 0.35 : 0) + pkPct(h) * 0.02; };
        },
    };
    const pkDecide = (s, level = 'moyen', rand = Math.random) => tDecide(s, level, rand, PK);
    const pkAiTurn = (s, level, rand = Math.random) => tAiTurn(s, level, rand, pkDecide, pkRoll, pkStop);

    /* ═════════ 🎰 ZANZIBAR ═════════ */
    const ZPTS = v => (v === 1 ? 100 : v === 6 ? 60 : v);
    /** un coup de zanzibar : {kind, name, n, value (jetons), strength} */
    function zzRank(dice) {
        const [a, b, c] = dice.slice().sort((x, y) => y - x);
        if (a === 6 && b === 5 && c === 4) return {kind: 'zanzibar', name: 'Zanzibar', value: 4, strength: 4000};
        if (a === b && b === c) return {kind: 'brelan', name: 'Brelan de {n}', n: a, value: 3, strength: 3000 + (a === 1 ? 7 : a)};
        if (a === 3 && b === 2 && c === 1) return {kind: 'suite', name: '1-2-3', value: 2, strength: 2000};
        const pts = ZPTS(a) + ZPTS(b) + ZPTS(c);
        return {kind: 'points', name: '{n} points', n: pts, value: 1, strength: pts};
    }
    const ZZ_CDF = cdfOf(3, d => zzRank(d).strength);
    const zzPct = d => ZZ_CDF.get(zzRank(d).strength);
    function zzCreate(n = 3, {tokens = 10, starter = 0} = {}) {
        n = Math.max(2, Math.min(6, Number(n) || 2)); tokens = Number(tokens) === 5 ? 5 : 10;
        const s = {game: 'zanzi', n, nd: 3, total: tokens, tokens: Array(n).fill(tokens), over: false, winner: -1, roundNo: 0, last: null, log: [], round: null};
        return newRound(s, Math.max(0, Math.min(n - 1, Number(starter) || 0)));
    }
    /** comparer deux coups : la force, puis le moins de lancers ; >0 si p est meilleur que q */
    const zzCmp = (hands, throws) => (p, q) => (zzRank(hands[p]).strength - zzRank(hands[q]).strength) || ((throws[q] || 1) - (throws[p] || 1));
    function zzSettle(s) {
        const R = s.round, base = R.base || {order: R.order.slice(), hands: {...R.hands}, throws: {...R.throws}};
        const cmp = zzCmp(R.hands, R.throws), worst = R.order.reduce((a, p) => (cmp(p, a) < 0 ? p : a)), low = R.order.filter(p => cmp(p, worst) === 0);
        if (low.length > 1) {
            s.last = {tie: low.slice(), hands: {...base.hands}, belle: R.barrage ? {...R.hands} : null};
            newRound(s, low[0], low); s.round.base = base;
            return s;
        }
        const loser = low[0], bc = zzCmp(base.hands, base.throws);
        // le meilleur coup du tour (à égalité parfaite, le premier qui l'a fait)
        const winner = base.order.filter(p => p !== loser).reduce((a, p) => (bc(p, a) > 0 ? p : a));
        const wr = zzRank(base.hands[winner]), n = Math.min(wr.value, s.tokens[winner]);
        s.tokens[winner] -= n; s.tokens[loser] += n;
        s.last = {winner, loser, n, wk: base.hands[winner].slice(), lk: base.hands[loser].slice(), hands: {...base.hands}, belle: R.barrage ? {...R.hands} : null};
        s.log.unshift(s.last); s.log = s.log.slice(0, 30);
        if (s.tokens[winner] === 0) { s.over = true; s.winner = winner; return s; }
        s.round = null; newRound(s, loser); // le perdant ouvre le tour suivant
        if (s.roundNo > 2000) { s.over = true; s.winner = s.tokens.indexOf(Math.min(...s.tokens)); }
        return s;
    }
    const zzRoll = (s, rand = Math.random) => tRoll(s, rand, zzSettle);
    const zzStop = s => tStop(s, zzSettle);
    const ZZ = {
        rank: zzRank,
        easy(d, rand) {
            if (zzPct(d) > 0.55 || rand() < 0.45) return {stop: true};
            return {keep: d.map(v => v === 1 || (v === 6 && rand() < 0.6))};
        },
        medium(d, played, R) {
            const r = zzRank(d), last = R.idx === R.order.length - 1, low = played.length ? Math.min(...played) : -1;
            if (r.strength >= 2000 || zzPct(d) > 0.8 || (last && r.strength > low && zzPct(d) > 0.4)) return {stop: true};
            const has = v => d.includes(v), keep = [false, false, false], used = new Set();
            const take = v => { const i = d.findIndex((x, k) => x === v && !used.has(k)); if (i >= 0) { used.add(i); keep[i] = true; } };
            if ([[4, 5], [5, 6], [4, 6]].some(([x, y]) => has(x) && has(y)) && !has(1)) { [4, 5, 6].forEach(take); return {keep}; }
            d.forEach(v => { if (v === 1 || v === 6) take(v); });
            return {keep};
        },
        // ne pas finir le moins bon : si des coups sont déjà joués, la chance de faire mieux que le plus faible compte le plus
        utility(played) {
            if (!played.length) return zzPct;
            const low = Math.min(...played);
            return h => { const st = zzRank(h).strength; return (st > low ? 0.7 : st === low ? 0.3 : 0) + zzPct(h) * 0.3; };
        },
    };
    const zzDecide = (s, level = 'moyen', rand = Math.random) => tDecide(s, level, rand, ZZ);
    const zzAiTurn = (s, level, rand = Math.random) => tAiTurn(s, level, rand, zzDecide, zzRoll, zzStop);

    /* ═════════ 🐷 LE COCHON ═════════ */
    function pgCreate(n = 2, {target = 100, dice = 1, starter = 0} = {}) {
        n = Math.max(2, Math.min(6, Number(n) || 2));
        return {game: 'cochon', n, target: Number(target) === 50 ? 50 : 100, nd: Number(dice) === 2 ? 2 : 1, scores: Array(n).fill(0), turn: Math.max(0, Math.min(n - 1, Number(starter) || 0)),
            T: 0, dice: [], rolls: 0, over: false, winner: -1, turns: 0, last: null, log: []};
    }
    const pgCurrent = s => (s.over ? -1 : s.turn);
    const pgCanHold = s => !s.over && s.rolls > 0 && s.T > 0;
    function pgPush(s, e) { s.last = e; s.log.unshift(e); s.log = s.log.slice(0, 30); }
    function pgNext(s) { s.T = 0; s.rolls = 0; s.turns++; s.turn = (s.turn + 1) % s.n; if (s.turns > 5000) { s.over = true; s.winner = s.scores.indexOf(Math.max(...s.scores)); } }
    /** lancer : → {bust: 'tour' | 'tout' | '', dice} */
    function pgRoll(s, rand = Math.random) {
        if (s.over) return false;
        const d = Array.from({length: s.nd}, () => die(rand)), p = s.turn, ones = d.filter(v => v === 1).length;
        s.dice = d; s.rolls++;
        if (ones) {
            const all = s.nd === 2 && ones === 2;
            pgPush(s, {p, bust: all ? 'tout' : 'tour', dice: d.slice(), lost: s.T, lostAll: all ? s.scores[p] : 0});
            if (all) s.scores[p] = 0;
            pgNext(s); return true;
        }
        s.T += d.reduce((a, b) => a + b, 0);
        return true;
    }
    function pgHold(s) {
        if (!pgCanHold(s)) return false;
        const p = s.turn; s.scores[p] += s.T;
        pgPush(s, {p, pts: s.T, total: s.scores[p]});
        if (s.scores[p] >= s.target) { s.over = true; s.winner = p; s.T = 0; return true; }
        pgNext(s); return true;
    }
    /**
     * l'ordinateur : 'roll' ou 'hold'.
     * facile : s'arrête entre 6 et 15 points (au hasard) ; moyen : « s'arrêter à 20 » (18 à deux dés) ;
     * difficile : la stratégie approchée connue (« garder le rythme et finir la course », Neller et Presser) : s'arrêter à 21 + (écart)/8
     *   (en points sur 100), tout tenter quand un adversaire est près du but ; à deux dés, l'espérance d'un lancer (25/36 × 8 contre
     *   le tour et le score en jeu) donne le seuil.
     */
    function pgDecide(s, level = 'moyen', rand = Math.random) {
        if (s.over) return null;
        const p = s.turn, me = s.scores[p], T = s.T, opp = Math.max(...s.scores.filter((_, q) => q !== p)), k = s.target / 100;
        if (!s.rolls || !T) return 'roll';
        if (me + T >= s.target) return 'hold';
        if (level === 'facile') return T >= 6 + Math.floor(rand() * 10) ? 'hold' : 'roll';
        if (level === 'moyen') return T >= (s.nd === 2 ? 18 : 20) * Math.max(0.6, k) ? 'hold' : 'roll';
        if (opp >= s.target - 29 * k) return 'roll'; // un adversaire va gagner : on tente d'aller au bout
        if (s.nd === 1) return T >= Math.max(10, 21 * Math.max(0.75, k) + Math.round((opp - me) / 8)) ? 'hold' : 'roll';
        const th = Math.max(5, (200 - me) / 11) + (opp - me) / 10;
        return T >= th ? 'hold' : 'roll';
    }
    function pgAiTurn(s, level, rand = Math.random) {
        const p = s.turn; let guard = 0;
        while (!s.over && s.turn === p && guard++ < 500) { if (pgDecide(s, level, rand) === 'hold') pgHold(s); else pgRoll(s, rand); }
        return s;
    }

    const API = {outcomes, keeps, expect, cdfOf, clone,
        poker: {CATS: PK_CATS, rank: pkRank, pct: pkPct, create: pkCreate, current, roll: pkRoll, stop: pkStop, toggleKeep, decide: pkDecide, aiTurn: pkAiTurn, newRound},
        zanzi: {rank: zzRank, pct: zzPct, points: ZPTS, create: zzCreate, current, roll: zzRoll, stop: zzStop, toggleKeep, decide: zzDecide, aiTurn: zzAiTurn},
        cochon: {create: pgCreate, current: pgCurrent, canHold: pgCanHold, roll: pgRoll, hold: pgHold, decide: pgDecide, aiTurn: pgAiTurn}};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_DES2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
