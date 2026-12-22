/* LCNDA — 🎲 Les dés menteurs et 📦 Ferme la boîte : le moteur, sans écran. Testé dans Node (tests/test-jeux-reflexes-des.js).
 * Faits comme les autres jeux de dés (app-jeu-des2-moteur.js : le cochon, le zanzibar…) : un état simple à garder, des dés tirés
 * d'une graine (rand), un ordinateur facile, moyen ou difficile.
 *
 * 🎲 Les dés menteurs (2 à 6 joueurs) : chacun a 5 dés sous son gobelet (seul lui les voit). À son tour, on annonce « au moins
 *    q dés montrent v » sur toute la table, en montant : plus de dés (n'importe quelle valeur), ou autant de dés d'une valeur plus forte.
 *    Ou on crie « Menteur ! » : on soulève les gobelets ; si l'annonce était vraie, celui qui a crié perd un dé, sinon celui qui
 *    l'a faite. Option « les 1 sont des jokers » (ils comptent pour toutes les valeurs ; on n'annonce alors que de 2 à 6).
 *    Le perdant commence la manche suivante ; sans dé, on est éliminé ; le dernier qui a des dés gagne.
 *    L'ordinateur compte les probabilités (loi binomiale sur les dés cachés), le difficile tient compte des annonces des autres.
 * 📦 Ferme la boîte (1 à 4 joueurs) : les volets 1 à 9 (ou 1 à 12) sont ouverts. On lance deux dés (un seul quand il ne reste que
 *    des volets de 1 à 6, en option) et on abaisse des volets dont la somme fait le lancer. Quand on ne peut plus, le tour s'arrête :
 *    on marque la somme des volets restés ouverts (moins, c'est mieux). Tout fermer = « boîte fermée », 0 point.
 *    En plusieurs manches, on additionne ; le plus petit total gagne. L'ordinateur difficile joue au mieux (calcul exact).
 * window.LCNDA_DES3 = {menteurs: {…}, boite: {…}}
 */
(function (root) {
    'use strict';
    const die = rand => 1 + Math.floor(rand() * 6);
    const clone = s => JSON.parse(JSON.stringify(s));

    /* ═════════════════ 🎲 LES DÉS MENTEURS ═════════════════ */
    function mCreate(n, o = {}) {
        n = Math.max(2, Math.min(6, n | 0));
        const per = Math.max(1, Math.min(6, Number(o.dice) || 5));
        return {n, per, wild: o.wild !== false, count: Array(n).fill(per), cups: Array.from({length: n}, () => []), turn: Number(o.starter) || 0, bid: null, bidder: -1, history: [],
            roundNo: 0, over: false, winner: -1, reveal: null, phase: 'roll'};
    }
    const alive = s => s.count.map((c, i) => (c > 0 ? i : -1)).filter(i => i >= 0);
    const totalDice = s => s.count.reduce((a, b) => a + b, 0);
    const nextAlive = (s, p) => { for (let k = 1; k <= s.n; k++) { const q = (p + k) % s.n; if (s.count[q] > 0) return q; } return p; };
    /** une nouvelle manche : tout le monde secoue son gobelet */
    function mRoll(s, rand) {
        s.cups = s.count.map(c => Array.from({length: c}, () => die(rand)).sort((a, b) => a - b));
        s.bid = null; s.bidder = -1; s.history = []; s.reveal = null; s.phase = 'bid'; s.roundNo++;
        if (s.count[s.turn] <= 0) s.turn = nextAlive(s, s.turn);
        return s;
    }
    const minFace = s => (s.wild ? 2 : 1);
    /** une annonce est-elle permise (plus haute que la dernière) ? */
    function canBid(s, q, v) {
        if (s.over || s.phase !== 'bid' || !(q >= 1) || q > totalDice(s) || v < minFace(s) || v > 6) return false;
        if (!s.bid) return true;
        return q > s.bid.q || (q === s.bid.q && v > s.bid.v);
    }
    function mBid(s, q, v) { if (!canBid(s, q, v)) return false; s.bid = {q, v}; s.bidder = s.turn; s.history.push({p: s.turn, q, v}); s.turn = nextAlive(s, s.turn); return true; }
    /** combien de dés de la table comptent pour v */
    const countFace = (s, v) => s.cups.reduce((a, cup) => a + cup.filter(d => d === v || (s.wild && d === 1 && v !== 1)).length, 0);
    /** « Menteur ! » : on soulève ; rend {caller, bidder, actual, loser, out} */
    function mCall(s) {
        if (s.over || s.phase !== 'bid' || !s.bid) return null;
        const caller = s.turn, bidder = s.bidder, actual = countFace(s, s.bid.v), truth = actual >= s.bid.q, loser = truth ? caller : bidder;
        s.count[loser]--;
        const out = s.count[loser] <= 0;
        s.reveal = {caller, bidder, bid: s.bid, actual, truth, loser, out, cups: s.cups.map(c => c.slice())};
        s.phase = 'reveal';
        const left = alive(s);
        if (left.length === 1) { s.over = true; s.winner = left[0]; }
        s.turn = out ? nextAlive(s, loser) : loser;
        return s.reveal;
    }
    /** P(X ≥ k), X ~ Binomiale(n, p) */
    function atLeast(n, p, k) {
        if (k <= 0) return 1; if (k > n) return 0;
        let tot = 0, c = 1; // C(n, i)
        for (let i = 0; i <= n; i++) { if (i >= k) tot += c * p ** i * (1 - p) ** (n - i); c = c * (n - i) / (i + 1); }
        return Math.min(1, tot);
    }
    /** la chance qu'une annonce soit vraie, vue par p (ses dés + les dés cachés) ; bonus : dés qu'on croit chez les autres */
    function chance(s, p, q, v, bonus = 0) {
        const mine = s.cups[p].filter(d => d === v || (s.wild && d === 1 && v !== 1)).length;
        const hidden = totalDice(s) - s.cups[p].length, prob = s.wild && v !== 1 ? 1 / 3 : 1 / 6;
        return atLeast(hidden, prob, q - mine - bonus);
    }
    /** ce que les annonces des autres laissent croire : pour chaque valeur, environ un dé de plus chez chaque annonceur */
    function beliefs(s, p) {
        const b = [0, 0, 0, 0, 0, 0, 0], seen = new Set();
        for (const h of s.history) { if (h.p === p || seen.has(h.p + ':' + h.v)) continue; seen.add(h.p + ':' + h.v); b[h.v] += 0.6; }
        return b;
    }
    /** l'ordinateur : {call: true} ou {q, v}. Il compare la chance que l'annonce en cours soit vraie avec celle de sa meilleure
     *  surenchère : si crier a plus de chances de gagner que sa surenchère d'être vraie, il crie « Menteur ! ». */
    function mDecide(s, level = 'moyen', rand = Math.random) {
        const p = s.turn, N = totalDice(s), lo = minFace(s);
        const bel = level === 'difficile' ? beliefs(s, p) : [0, 0, 0, 0, 0, 0, 0];
        const cur = !s.bid ? 1 : level === 'facile' ? atLeast(N, s.wild && s.bid.v !== 1 ? 1 / 3 : 1 / 6, s.bid.q) : chance(s, p, s.bid.q, s.bid.v, bel[s.bid.v] * 0.5);
        const cands = [], q0 = s.bid ? s.bid.q : 1;
        for (let q = q0; q <= Math.min(N, q0 + 3); q++) for (let v = lo; v <= 6; v++) {
            if (!canBid(s, q, v)) continue;
            const mine = s.cups[p].filter(d => d === v || (s.wild && d === 1 && v !== 1)).length;
            // le facile ne regarde presque pas ses dés : il compte « en gros » sur toute la table
            const pr = level === 'facile' ? atLeast(N, s.wild && v !== 1 ? 1 / 3 : 1 / 6, q) : chance(s, p, q, v, bel[v]);
            let val = pr - (q - q0) * 0.02 + mine * 0.005;
            if (level === 'facile') val += (rand() - 0.5) * 0.5;
            cands.push({q, v, val, pr});
        }
        if (s.bid && !cands.length) return {call: true};
        cands.sort((a, b) => b.val - a.val);
        const best = cands[0];
        if (s.bid) {
            if (level === 'facile') { if (cur < 0.2 + rand() * 0.3) return {call: true}; }
            // crier gagne avec la chance 1 − cur ; surenchérir est sûr à best.pr près (si l'autre crie à son tour)
            else if (1 - cur > best.pr + (level === 'moyen' ? 0.05 : 0)) return {call: true};
        }
        // le difficile bluffe un peu au premier tour d'annonces
        if (level === 'difficile' && !s.bid && rand() < 0.15) { const b = cands.find(x => x.pr > 0.45 && !s.cups[p].includes(x.v)); if (b) return {q: b.q, v: b.v}; }
        return {q: best.q, v: best.v};
    }
    function mAi(s, level, rand) { const d = mDecide(s, level, rand); if (d.call) return {call: mCall(s)}; mBid(s, d.q, d.v); return {bid: d}; }

    /* ═════════════════ 📦 FERME LA BOÎTE ═════════════════ */
    function bCreate(n, o = {}) {
        n = Math.max(1, Math.min(4, n | 0));
        const top = Number(o.top) === 12 ? 12 : Number(o.top) === 10 ? 10 : 9;
        const rounds = [1, 3, 5].includes(Number(o.rounds)) ? Number(o.rounds) : 1;
        const s = {n, top, rounds, oneDie: o.oneDie !== false, totals: Array(n).fill(0), last: Array(n).fill(null), shut: Array(n).fill(0), roundNo: 1, turn: 0, starter: Number(o.starter) || 0, over: false, winner: -1, winners: [], tiles: null, dice: [], phase: 'roll', sel: []};
        s.turn = s.starter % n;
        s.tiles = Array(top + 1).fill(true); s.tiles[0] = false;
        return s;
    }
    const upList = s => s.tiles.map((u, i) => (u ? i : -1)).filter(i => i > 0);
    const upSum = s => upList(s).reduce((a, b) => a + b, 0);
    /** peut-on lancer un seul dé ? (option, quand les volets ouverts sont tous de 6 ou moins) */
    const canOne = s => s.oneDie && upList(s).every(t => t <= 6);
    /** les façons d'abaisser des volets ouverts qui font la somme t : [[a, b…]] */
    function combos(up, t) {
        const out = [];
        const rec = (i, left, pick) => { if (!left) { out.push(pick.slice()); return; } for (let k = i; k < up.length; k++) { if (up[k] > left) break; pick.push(up[k]); rec(k + 1, left - up[k], pick); pick.pop(); } };
        rec(0, t, []); return out;
    }
    function bRoll(s, rand, one = false) {
        if (s.over || s.phase !== 'roll') return false;
        one = one && canOne(s);
        s.dice = one ? [die(rand)] : [die(rand), die(rand)]; s.sel = [];
        const sum = s.dice.reduce((a, b) => a + b, 0);
        if (!combos(upList(s), sum).length) { endTurn(s); return true; }
        s.phase = 'pick'; return true;
    }
    /** abaisser des volets (la liste entière, qui doit faire le lancer) */
    function bShut(s, list) {
        if (s.over || s.phase !== 'pick') return false;
        const sum = s.dice.reduce((a, b) => a + b, 0), set = [...new Set(list.map(Number))];
        if (!set.length || set.reduce((a, b) => a + b, 0) !== sum || set.some(t => !s.tiles[t])) return false;
        set.forEach(t => { s.tiles[t] = false; }); s.dice = []; s.sel = [];
        if (!upList(s).length) { endTurn(s); return true; }
        s.phase = 'roll'; return true;
    }
    function endTurn(s) {
        const p = s.turn, left = upSum(s);
        s.totals[p] += left; s.last[p] = {left, up: upList(s), dice: s.dice.slice()}; if (!left) s.shut[p]++;
        s.dice = []; s.sel = []; s.phase = 'roll';
        s.tiles = Array(s.top + 1).fill(true); s.tiles[0] = false;
        // au suivant ; fin de manche quand tout le monde a joué
        const next = (p + 1) % s.n;
        if (next === s.starter % s.n) {
            if (s.roundNo >= s.rounds) { s.over = true; const m = Math.min(...s.totals); s.winners = s.totals.map((t, i) => (t === m ? i : -1)).filter(i => i >= 0); s.winner = s.winners.length === 1 ? s.winners[0] : -1; }
            else s.roundNo++;
        }
        s.turn = next;
        s.ended = {p, left};
    }
    // l'espérance exacte des points restants (jeu au mieux) : mémo par volets ouverts (masque)
    const PROB2 = (() => { const p = Array(13).fill(0); for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) p[a + b] += 1 / 36; return p; })();
    const memoE = new Map();
    function expectLeft(mask, top, oneDie) {
        const key = `${top}:${oneDie ? 1 : 0}:${mask}`; if (memoE.has(key)) return memoE.get(key);
        const up = []; for (let t = 1; t <= top; t++) if (mask & (1 << t)) up.push(t);
        const sumUp = up.reduce((a, b) => a + b, 0);
        if (!up.length) { memoE.set(key, 0); return 0; }
        const throwE = probs => { let e = 0; probs.forEach((pr, t) => { if (!pr) return; let best = sumUp; for (const c of combos(up, t)) { let m = mask; c.forEach(x => { m &= ~(1 << x); }); best = Math.min(best, expectLeft(m, top, oneDie)); } e += pr * best; }); return e; };
        let e = throwE(PROB2);
        if (oneDie && up.every(t => t <= 6)) { const p1 = Array(13).fill(0); for (let a = 1; a <= 6; a++) p1[a] = 1 / 6; e = Math.min(e, throwE(p1)); }
        memoE.set(key, e); return e;
    }
    const maskOf = s => upList(s).reduce((m, t) => m | (1 << t), 0);
    /** l'ordinateur : {roll: 1|2} ou {shut: [..]} */
    function bDecide(s, level = 'moyen', rand = Math.random) {
        if (s.phase === 'roll') {
            if (!canOne(s)) return {roll: 2};
            if (level === 'facile') return {roll: rand() < 0.5 ? 1 : 2};
            if (level === 'moyen') return {roll: upSum(s) <= 6 ? 1 : 2};
            // difficile : comparer les deux
            const mask = maskOf(s), up = upList(s), sumUp = up.reduce((a, b) => a + b, 0);
            const throwE = probs => { let e = 0; probs.forEach((pr, t) => { if (!pr) return; let best = sumUp; for (const c of combos(up, t)) { let m = mask; c.forEach(x => { m &= ~(1 << x); }); best = Math.min(best, expectLeft(m, s.top, s.oneDie)); } e += pr * best; }); return e; };
            const p1 = Array(13).fill(0); for (let a = 1; a <= 6; a++) p1[a] = 1 / 6;
            return {roll: throwE(p1) < throwE(PROB2) ? 1 : 2};
        }
        const sum = s.dice.reduce((a, b) => a + b, 0), list = combos(upList(s), sum);
        if (!list.length) return {shut: []};
        if (level === 'facile') return {shut: list[Math.floor(rand() * list.length)]};
        if (level === 'moyen') { list.sort((a, b) => a.length - b.length || Math.max(...b) - Math.max(...a)); return {shut: list[0]}; }
        let best = null;
        for (const c of list) { let m = maskOf(s); c.forEach(x => { m &= ~(1 << x); }); const e = expectLeft(m, s.top, s.oneDie); if (!best || e < best.e) best = {e, c}; }
        return {shut: best.c};
    }
    function bAiTurn(s, level, rand) {
        const p = s.turn; let guard = 0;
        while (!s.over && s.turn === p && guard++ < 40) { const d = bDecide(s, level, rand); if (d.roll) bRoll(s, rand, d.roll === 1); else if (!bShut(s, d.shut)) break; }
        return s;
    }

    const API = {
        clone, atLeast,
        menteurs: {create: mCreate, roll: mRoll, canBid, bid: mBid, call: mCall, countFace, chance, decide: mDecide, ai: mAi, alive, totalDice, minFace, nextAlive},
        boite: {create: bCreate, roll: bRoll, shut: bShut, combos, upList, upSum, canOne, decide: bDecide, aiTurn: bAiTurn, expectLeft, maskOf},
    };
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_DES3 = API;
})(typeof window !== 'undefined' ? window : globalThis);
