/* LCNDA — 🟤 Backgammon : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau2.js).
 * Plateau de 24 flèches (b[0..23]) : un nombre > 0 = les dames du joueur 0 (blancs), < 0 = celles du joueur 1 (noirs).
 * Le joueur 0 va de la flèche 24 (b[23]) vers la flèche 1 (b[0]) et sort ses dames par là ; le joueur 1 va dans l'autre sens.
 * Règles complètes : jet d'ouverture (chacun un dé, le plus fort commence avec les deux), doubles joués 4 fois, obligation de jouer
 * le plus de dés possible (et le plus fort quand un seul des deux passe), prise d'une dame seule (« blot ») qui va sur la barre,
 * rentrée obligatoire avant tout autre coup, sortie quand les 15 dames sont dans le jan intérieur (un dé plus fort que nécessaire
 * sort la dame la plus éloignée), gammon (×2) et backgammon (×3), videau (cube) avec la règle de Crawford en match.
 * L'ordinateur : facile (souvent au hasard), moyen (course, blots, points faits), difficile (compte exact des dés qui touchent un blot).
 */
(function (root) {
    'use strict';
    const BAR = 24, OFF = 25, N = 15;
    const sg = p => (p === 0 ? 1 : -1);
    const abs = (p, r) => (p === 0 ? r : 23 - r); // une flèche « vue du joueur » (0 = la plus proche de la sortie) → b[]
    const relOf = (p, i) => (p === 0 ? i : 23 - i);
    const own = (s, p, i) => (s.b[i] * sg(p) > 0 ? Math.abs(s.b[i]) : 0);
    const foe = (s, p, i) => (s.b[i] * sg(p) < 0 ? Math.abs(s.b[i]) : 0);

    function create() {
        const b = Array(24).fill(0);
        b[23] = 2; b[12] = 5; b[7] = 3; b[5] = 5; b[0] = -2; b[11] = -5; b[16] = -3; b[18] = -5;
        return {b, bar: [0, 0], off: [0, 0], turn: 0, dice: [], rolled: null, cube: 1, owner: -1, opening: true};
    }
    const clone = s => ({...s, b: s.b.slice(), bar: s.bar.slice(), off: s.off.slice(), dice: s.dice.slice(), rolled: s.rolled ? s.rolled.slice() : null});
    const die = rand => 1 + Math.floor(rand() * 6);
    /** le jet d'ouverture : chacun un dé, on recommence les égalités ; le plus fort joue les deux dés */
    function openingRoll(s, rand = Math.random) {
        let a, b; do { a = die(rand); b = die(rand); } while (a === b);
        s.turn = a > b ? 0 : 1; s.rolled = [a, b]; s.dice = [a, b]; s.opening = false; s.first = [a, b];
        return s;
    }
    function roll(s, rand = Math.random) {
        const a = die(rand), b = die(rand);
        s.rolled = [a, b]; s.dice = a === b ? [a, a, a, a] : [a, b];
        return s;
    }
    const allHome = (s, p) => { if (s.bar[p]) return false; for (let r = 6; r < 24; r++) if (own(s, p, abs(p, r))) return false; return true; };
    /** les déplacements d'une dame avec un dé d (sans regarder les autres dés) */
    function stepsWith(s, d) {
        const p = s.turn, out = [];
        if (s.bar[p]) { const i = abs(p, 24 - d); if (foe(s, p, i) < 2) out.push({from: BAR, to: i, die: d, hit: foe(s, p, i) === 1}); return out; }
        const home = allHome(s, p);
        let highest = -1; if (home) for (let r = 5; r >= 0; r--) if (own(s, p, abs(p, r))) { highest = r; break; }
        for (let r = 0; r < 24; r++) {
            const i = abs(p, r); if (!own(s, p, i)) continue;
            const t = r - d;
            if (t >= 0) { const j = abs(p, t); if (foe(s, p, j) < 2) out.push({from: i, to: j, die: d, hit: foe(s, p, j) === 1}); }
            else if (home && (t === -1 || r === highest)) out.push({from: i, to: OFF, die: d, hit: false});
        }
        return out;
    }
    function applyStep(s, m) {
        const p = s.turn, k = sg(p);
        if (m.from === BAR) s.bar[p]--; else s.b[m.from] -= k;
        if (m.to === OFF) s.off[p]++;
        else { if (s.b[m.to] * k < 0) { s.b[m.to] = 0; s.bar[1 - p]++; } s.b[m.to] += k; }
        const x = s.dice.indexOf(m.die); if (x >= 0) s.dice.splice(x, 1);
        return s;
    }
    const keyOf = s => `${s.b.join(',')}|${s.bar}|${s.off}|${s.dice.slice().sort().join('')}`;
    const uniq = a => [...new Set(a)];
    /** le plus grand nombre de dés qu'on peut encore jouer */
    function maxDepth(s, memo = new Map()) {
        if (!s.dice.length) return 0;
        const k = keyOf(s); if (memo.has(k)) return memo.get(k);
        let best = 0;
        for (const d of uniq(s.dice)) { for (const m of stepsWith(s, d)) { best = Math.max(best, 1 + maxDepth(applyStep(clone(s), m), memo)); if (best === s.dice.length) break; } if (best === s.dice.length) break; }
        memo.set(k, best); return best;
    }
    /** les déplacements permis maintenant (ceux qui gardent le plus de dés jouables ; le plus fort dé si un seul passe) */
    function legalSteps(s) {
        if (!s.dice.length || winner(s) >= 0) return [];
        const memo = new Map(), max = maxDepth(s, memo); if (!max) return [];
        let out = [];
        for (const d of uniq(s.dice)) for (const m of stepsWith(s, d)) if (1 + maxDepth(applyStep(clone(s), m), memo) === max) out.push(m);
        if (max === 1 && s.dice.length === 2 && s.dice[0] !== s.dice[1]) { const hi = Math.max(...s.dice); if (out.some(m => m.die === hi)) out = out.filter(m => m.die === hi); }
        // deux dés qui mènent au même endroit depuis la même flèche : on garde les deux (le joueur choisit son dé)
        return out;
    }
    const sameStep = (a, b) => a.from === b.from && a.to === b.to && a.die === b.die;
    /** jouer un déplacement (vérifié) ; rend true si accepté */
    function play(s, m) {
        const ok = legalSteps(s).find(x => sameStep(x, m)); if (!ok) return false;
        applyStep(s, ok); return true;
    }
    /** fin du tour : la main passe */
    function endTurn(s) { s.turn = 1 - s.turn; s.dice = []; s.rolled = null; return s; }
    /** tous les tours complets possibles (une fois chaque position d'arrivée) : [{steps, s}] */
    function endings(s) {
        const out = new Map(), memo = new Map(), max = maxDepth(s, memo);
        const rec = (st, steps) => {
            if (steps.length === max) { const k = keyOf(st); if (!out.has(k)) out.set(k, {steps, s: st}); return; }
            const seen = new Set();
            for (const m of legalSteps(st)) { const n = applyStep(clone(st), m), k = keyOf(n); if (seen.has(k)) continue; seen.add(k); rec(n, [...steps, m]); }
        };
        if (!max) return [{steps: [], s: clone(s)}];
        rec(clone(s), []);
        return [...out.values()];
    }
    const pip = (s, p) => { let n = s.bar[p] * 25; for (let r = 0; r < 24; r++) n += own(s, p, abs(p, r)) * (r + 1); return n; };
    const winner = s => (s.off[0] === N ? 0 : s.off[1] === N ? 1 : -1);
    /** la fin d'une partie : {over, winner, kind: 'simple'|'gammon'|'backgammon', mult, points} */
    function status(s) {
        const w = winner(s); if (w < 0) return {over: false};
        const l = 1 - w;
        let kind = 'simple', mult = 1;
        if (s.off[l] === 0) {
            kind = 'gammon'; mult = 2;
            let back = s.bar[l] > 0; for (let r = 0; r < 6 && !back; r++) if (own(s, l, abs(w, r))) back = true;
            if (back) { kind = 'backgammon'; mult = 3; }
        }
        return {over: true, winner: w, kind, mult, points: mult * (s.cube || 1)};
    }
    /** le videau : on peut doubler avant de lancer, s'il est au milieu ou chez soi (pas pendant la partie « Crawford ») */
    const canDouble = (s, crawford = false) => !crawford && !s.opening && !s.dice.length && winner(s) < 0 && (s.owner === -1 || s.owner === s.turn) && (s.cube || 1) < 64;
    function doubleTaken(s) { s.cube = (s.cube || 1) * 2; s.owner = 1 - s.turn; return s; }
    const contact = s => { let far0 = -1, far1 = 24; for (let i = 0; i < 24; i++) { if (s.b[i] > 0) far0 = Math.max(far0, i); if (s.b[i] < 0) far1 = Math.min(far1, i); } if (s.bar[0]) far0 = 24; if (s.bar[1]) far1 = -1; return far0 > far1; };

    /* ═════ L'ordinateur ═════ */
    /** combien des 36 jets de q touchent la flèche i (dames de q comptées depuis la barre et le plateau) */
    function shots(s, q, i) {
        const tr = relOf(q, i), srcs = [];
        if (s.bar[q]) srcs.push(24);
        for (let r = tr + 1; r < 24; r++) if (own(s, q, abs(q, r))) srcs.push(r);
        if (!srcs.length) return 0;
        const blocked = r => r >= 0 && r < 24 && foe(s, q, abs(q, r)) >= 2;
        let n = 0;
        for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) {
            let hit = false;
            for (const src of srcs) {
                const dist = src - tr; if (dist <= 0 || dist > 24) continue;
                if (dist === a || dist === b) { hit = true; break; }
                if (a !== b && dist === a + b && (!blocked(src - a) || !blocked(src - b))) { hit = true; break; }
                if (a === b && dist % a === 0 && dist / a <= 4) { let okp = true; for (let k = 1; k < dist / a; k++) if (blocked(src - k * a)) { okp = false; break; } if (okp) { hit = true; break; } }
            }
            if (hit) n++;
        }
        return n;
    }
    /** combien de points faits (2 dames ou plus) q a dans son jan intérieur : un blot frappé y rentre mal */
    const homeMade = (s, q) => { let n = 0; for (let r = 0; r < 6; r++) if (own(s, q, abs(q, r)) >= 2) n++; return n; };
    /** la valeur d'une position pour p (p vient de jouer, l'autre va lancer) */
    function evaluate(s, p, level = 'moyen') {
        const q = 1 - p, w = winner(s);
        if (w === p) return 10000; if (w === q) return -10000;
        const race = !contact(s);
        let v = (pip(s, q) - pip(s, p)) * (race ? 2 : 1) + (s.off[p] - s.off[q]) * (race ? 4 : 1);
        if (race) return v;
        v += s.bar[q] * 10 - s.bar[p] * 12;
        let prime = 0, best = 0;
        for (let r = 0; r < 24; r++) {
            const i = abs(p, r), n = own(s, p, i);
            if (n >= 2) { prime++; best = Math.max(best, prime); v += r < 6 ? 4.5 : r < 12 ? 2.5 : r >= 18 ? 2 : 1.5; if (n > 3) v -= (n - 3) * 0.8; }
            else prime = 0;
            if (n === 1) {
                if (level === 'difficile') { const sh = shots(s, q, i); if (sh) v -= (sh / 36) * (24 - r + 8) * (1 + homeMade(s, q) / 6) + 1; else v -= 0.5; }
                else { let near = s.bar[q] ? 1 : 0; for (let rr = 23 - r + 1; rr <= Math.min(23, 23 - r + 6) && !near; rr++) if (own(s, q, abs(q, rr))) near = 1; v -= near ? 6 : 1; }
            }
        }
        v += best >= 3 ? (best - 2) * 4 : 0;
        // les blots de l'autre dans notre jan intérieur valent aussi quelque chose (on pourra les frapper)
        for (let r = 0; r < 6; r++) if (foe(s, p, abs(p, r)) === 1) v += 1.5;
        return v;
    }
    /** l'ordinateur joue ses dés : la liste de ses déplacements */
    function aiSteps(s, level = 'moyen', rand = Math.random) {
        const list = endings(s); if (!list.length || !list[0].steps.length) return [];
        if (level === 'facile' && rand() < 0.45) return list[Math.floor(rand() * list.length)].steps;
        const p = s.turn, scored = list.map(e => ({e, v: evaluate(e.s, p, level === 'facile' ? 'moyen' : level) + (level === 'facile' ? rand() * 20 : 0)})).sort((a, b) => b.v - a.v);
        if (level !== 'difficile' || scored.length < 2) return scored[0].e.steps;
        // difficile : les meilleurs coups sont revus en regardant les 21 jets de l'autre (qui répond au mieux, à un coup)
        let best = null;
        for (const {e} of scored.slice(0, 4)) {
            let tot = 0;
            for (let a = 1; a <= 6; a++) for (let b = a; b <= 6; b++) {
                const w = a === b ? 1 : 2, o = clone(e.s); o.turn = 1 - p; o.dice = a === b ? [a, a, a, a] : [a, b];
                let worst = Infinity;
                for (const r of endings(o)) worst = Math.min(worst, -evaluate(r.s, 1 - p, 'moyen'));
                tot += w * (worst === Infinity ? evaluate(e.s, p, 'moyen') : worst);
            }
            const v = tot / 36; if (!best || v > best.v) best = {v, steps: e.steps};
        }
        return best.steps;
    }
    /** l'ordinateur double-t-il ? (avant de lancer) */
    function aiDouble(s, level = 'moyen') {
        if (level === 'facile') return false;
        const p = s.turn, a = pip(s, p), b = pip(s, 1 - p);
        if (!contact(s)) return b - a > Math.max(8, a * 0.1) && b - a < a * 0.3;
        const v = evaluate(s, p, level);
        return v > 22 && v < 70;
    }
    /** l'ordinateur accepte-t-il le videau proposé par l'autre ? */
    function aiTake(s, level = 'moyen') {
        const p = 1 - s.turn, a = pip(s, p), b = pip(s, s.turn);
        if (!contact(s)) return a - b < Math.max(10, b * 0.16);
        return evaluate(s, s.turn, level) < 60;
    }
    const stepText = (s, m, p = s.turn) => `${m.from === BAR ? 'barre' : relOf(p, m.from) + 1}/${m.to === OFF ? 'sortie' : relOf(p, m.to) + 1}${m.hit ? '*' : ''}`;

    const API = {BAR, OFF, N, create, clone, openingRoll, roll, stepsWith, legalSteps, applyStep, play, endTurn, endings, maxDepth, allHome, pip, winner, status, canDouble, doubleTaken, contact, shots, evaluate, aiSteps, aiDouble, aiTake, relOf, abs, stepText, sameStep};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_BACKGAMMON = API;
})(typeof window !== 'undefined' ? window : globalThis);
