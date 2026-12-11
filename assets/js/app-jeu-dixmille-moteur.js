/* LCNDA — ⚅ Dix mille : le moteur (sans écran). Testé dans Node (tests/test-jeux-cartes4.js).
 * Six dés, de 2 à 6 joueurs. Le but : le premier à 10 000 points (ou 5 000) ; on finit le tour pour que chacun ait joué autant.
 * Ce qui compte (dans un même lancer) : un 1 = 100, un 5 = 50 ; trois dés pareils = 100 × la valeur (trois 1 = 1 000),
 *   et chaque dé pareil en plus double (quatre 2 = 400, cinq 2 = 800) ; avec les six dés : la suite 1-2-3-4-5-6 = 1 500, trois paires = 1 000.
 * Un tour : on lance les six dés, on met de côté au moins un dé qui compte, puis on relance les autres ou on s'arrête et on marque.
 *   Un lancer où rien ne compte : on perd les points du tour. Les six dés ont compté (main pleine) : on peut relancer les six.
 *   Pour entrer dans la partie, il faut marquer 500 points d'un coup (réglable : 0, 500, 750).
 * L'ordinateur : facile (s'arrête tôt, au hasard), moyen (des seuils selon les dés qui restent), difficile (calcule l'espérance de chaque choix).
 */
(function (root) {
    'use strict';
    const FACES = [1, 2, 3, 4, 5, 6];
    const triple = f => (f === 1 ? 1000 : f * 100);
    /** les points d'un groupe de dés pris ensemble : {pts, all} (all : chaque dé compte) */
    function score(vals) {
        const n = vals.length; if (!n) return {pts: 0, all: false};
        const cnt = [0, 0, 0, 0, 0, 0, 0]; vals.forEach(v => { cnt[v]++; });
        if (n === 6 && FACES.every(f => cnt[f] === 1)) return {pts: 1500, all: true, kind: 'suite'};
        if (n === 6 && FACES.filter(f => cnt[f] === 2).length === 3) return {pts: 1000, all: true, kind: 'paires'};
        let pts = 0, dead = 0;
        for (const f of FACES) {
            let k = cnt[f];
            if (k >= 3) { pts += triple(f) * 2 ** (k - 3); k = 0; }
            if (f === 1) pts += k * 100; else if (f === 5) pts += k * 50; else dead += k;
        }
        return {pts, all: dead === 0 && pts > 0};
    }
    /** toutes les façons de mettre des dés de côté : [{mask, pts, n}] (chaque dé choisi doit compter) */
    function choices(dice) {
        const out = [], seen = new Set();
        for (let m = 1; m < (1 << dice.length); m++) {
            const v = dice.filter((_, i) => m & (1 << i)), key = v.slice().sort().join('');
            if (seen.has(key)) continue; seen.add(key);
            const s = score(v); if (s.all) out.push({mask: m, pts: s.pts, n: v.length});
        }
        return out;
    }
    const best = dice => Math.max(0, ...choices(dice).map(x => x.pts));

    function create(n = 3, {target = 10000, entry = 500, starter = 0} = {}) {
        n = Math.max(2, Math.min(6, Number(n) || 2));
        target = Number(target) === 5000 ? 5000 : 10000; entry = [0, 500, 750].includes(Number(entry)) ? Number(entry) : 500;
        return {n, target, entry, scores: Array(n).fill(0), entered: Array(n).fill(entry === 0), turn: Math.max(0, Math.min(n - 1, starter)), starter,
            dice: [], sel: [], kept: [], turnPts: 0, thrown: false, full: 0, final: -1, over: false, winner: -1, turns: 0, last: null, log: []};
    }
    const clone = s => JSON.parse(JSON.stringify(s));
    const current = s => (s.over ? -1 : s.turn);
    const picked = s => s.dice.filter((_, i) => s.sel[i]);
    /** les points des dés choisis (0 s'il y en a un qui ne compte pas) */
    const selPts = s => { const v = picked(s), r = score(v); return r.all ? r.pts : 0; };
    const canRoll = s => !s.over && (!s.thrown || selPts(s) > 0);
    const canBank = s => { if (s.over || !s.thrown) return false; const v = selPts(s); return v > 0 && (s.entered[s.turn] || s.turnPts + v >= s.entry); };
    function toggle(s, i) { if (s.over || !s.thrown || i < 0 || i >= s.dice.length) return false; s.sel[i] = !s.sel[i]; return true; }
    /** mettre de côté les dés choisis (le tour garde leurs points) ; rend le nombre de dés à relancer */
    function setAside(s) {
        const v = picked(s), pts = selPts(s); s.turnPts += pts; s.kept.push(...v);
        let left = s.dice.length - v.length; if (!left) { left = 6; s.kept = []; s.full++; }
        return left;
    }
    function push(s, e) { s.last = e; s.log.unshift(e); s.log = s.log.slice(0, 30); }
    function nextPlayer(s) {
        s.dice = []; s.sel = []; s.kept = []; s.turnPts = 0; s.thrown = false; s.full = 0; s.turns++;
        s.turn = (s.turn + 1) % s.n;
        if ((s.final >= 0 && s.turn === s.final) || s.turns > 3000) { s.over = true; const m = Math.max(...s.scores); s.winner = s.scores.indexOf(m); }
    }
    /** lancer (le premier lancer du tour, ou relancer les dés qui restent après avoir mis de côté ceux qui sont choisis) */
    function roll(s, rand = Math.random) {
        if (!canRoll(s)) return false;
        const left = s.thrown ? setAside(s) : 6;
        s.dice = Array.from({length: left}, () => 1 + Math.floor(rand() * 6)); s.sel = s.dice.map(() => false); s.thrown = true;
        if (best(s.dice) === 0) { push(s, {p: s.turn, bust: true, dice: s.dice.slice(), lost: s.turnPts}); nextPlayer(s); }
        return true;
    }
    /** s'arrêter et marquer les points du tour */
    function bank(s) {
        if (!canBank(s)) return false;
        setAside(s); const p = s.turn, pts = s.turnPts;
        s.scores[p] += pts; s.entered[p] = true;
        push(s, {p, pts, total: s.scores[p]});
        if (s.final < 0 && s.scores[p] >= s.target) { s.final = p; s.last.reached = true; }
        nextPlayer(s);
        return true;
    }

    /* ═════ L'ordinateur ═════ */
    // les lancers possibles de k dés, sans l'ordre : [{counts, prob, opts: [{pts, n}]}]
    const OUT = {}, fact = n => (n <= 1 ? 1 : n * fact(n - 1));
    function outcomes(k) {
        if (OUT[k]) return OUT[k];
        const list = [];
        const rec = (f, left, counts) => {
            if (f > 6) { if (left) return; let w = fact(k); for (let x = 1; x <= 6; x++) w /= fact(counts[x]); const dice = []; for (let x = 1; x <= 6; x++) for (let j = 0; j < counts[x]; j++) dice.push(x); list.push({prob: w / 6 ** k, opts: choices(dice).map(o => ({pts: o.pts, n: o.n}))}); return; }
            for (let c = 0; c <= left; c++) { counts[f] = c; rec(f + 1, left - c, counts); } counts[f] = 0;
        };
        rec(1, k, [0, 0, 0, 0, 0, 0, 0]);
        return (OUT[k] = list);
    }
    const EV = new Map(), CAP = 5000;
    /** l'espérance des points du tour si l'on lance k dés avec déjà T points (puis on joue au mieux) */
    function expect(k, T) {
        if (T >= CAP) return T;
        const key = k * 100000 + T; if (EV.has(key)) return EV.get(key);
        let e = 0;
        for (const o of outcomes(k)) {
            if (!o.opts.length) continue;
            let b = 0; for (const c of o.opts) { const T2 = T + c.pts, k2 = k - c.n || 6; b = Math.max(b, T2, expect(k2, T2)); }
            e += o.prob * b;
        }
        EV.set(key, e); return e;
    }
    /** ce que fait l'ordinateur : {roll: true} (premier lancer) ou {keep: [booléens], then: 'roll'|'bank'} */
    function aiDecide(s, level = 'moyen', rand = Math.random) {
        if (!s.thrown) return {roll: true};
        const p = s.turn, opts = choices(s.dice), me = s.scores[p], T = s.turnPts;
        const rivals = s.scores.filter((_, q) => q !== p), lead = Math.max(...rivals);
        // dernier tour : il faut dépasser celui qui a atteint le but
        const need = s.final >= 0 ? lead - me + 1 : 0;
        const can = c => s.entered[p] || T + c.pts >= s.entry;
        const keep = c => s.dice.map((_, i) => !!(c.mask & (1 << i)));
        const decide = (c, wantBank) => ({keep: keep(c), then: wantBank && can(c) && T + c.pts >= need ? 'bank' : 'roll'});
        const maxC = opts.slice().sort((x, y) => y.pts - x.pts || y.n - x.n)[0];
        if (level === 'facile') {
            const c = rand() < 0.2 ? opts[Math.floor(rand() * opts.length)] : maxC;
            return decide(c, T + c.pts >= 300 + Math.floor(rand() * 4) * 100 || me + T + c.pts >= s.target);
        }
        if (level === 'moyen') {
            const left = s.dice.length - maxC.n || 6, TH = {1: 250, 2: 300, 3: 400, 4: 650, 5: 1200, 6: Infinity};
            return decide(maxC, me + T + maxC.pts >= s.target || T + maxC.pts >= TH[left]);
        }
        // difficile : pour chaque façon de garder, s'arrêter ou relancer — ce qui rapporte le plus en moyenne
        let bestV = -1, pick = null;
        for (const c of opts) {
            const T2 = T + c.pts, k2 = s.dice.length - c.n || 6;
            const okBank = can(c) && T2 >= need, win = okBank && me + T2 >= s.target;
            const vb = okBank ? T2 + (win ? 1e6 : 0) : -1, vr = expect(k2, T2);
            const v = Math.max(vb, vr);
            if (v > bestV + 1e-9) { bestV = v; pick = {c, bank: vb >= vr}; }
        }
        return decide(pick.c, pick.bank);
    }
    /** l'ordinateur joue tout son tour */
    function aiTurn(s, level, rand = Math.random) {
        const p = s.turn; let guard = 0;
        while (!s.over && s.turn === p && guard++ < 200) {
            const a = aiDecide(s, level, rand);
            if (a.roll) { roll(s, rand); continue; }
            s.sel = a.keep.slice();
            if (a.then === 'bank') bank(s); else roll(s, rand);
        }
        return s;
    }

    const API = {score, choices, best, create, clone, current, picked, selPts, canRoll, canBank, toggle, roll, bank, aiDecide, aiTurn, expect, outcomes};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_DIXMILLE = API;
})(typeof window !== 'undefined' ? window : globalThis);
