/* LCNDA — ⚪ Le jacquet (règles françaises traditionnelles) : le moteur, sans écran. Testé dans Node (tests/test-jeux-reflexes-des.js).
 * Il reprend le moteur du backgammon (app-jeu-backgammon-moteur.js) : même plateau de 24 flèches (b[i] > 0 : les blancs, < 0 : les noirs),
 * mêmes dés (jet d'ouverture, doubles joués 4 fois), même obligation de jouer le plus de dés possible (et le plus fort quand un seul
 * passe), même sortie, même ordinateur dans ses grandes lignes ; seules les règles propres au jacquet changent :
 *  - le départ : les 15 dames de chacun sont empilées sur une seule flèche, la « tête » (le talon) ; les deux talons sont face à face
 *    (flèche 24 des blancs en haut à droite, celle des noirs en bas à gauche) et les deux couleurs tournent dans le même sens ;
 *  - pas de prise : une flèche où l'autre a une seule dame est déjà à lui, on ne peut pas s'y poser (pas de barre, pas de rentrée) ;
 *  - la tête : une seule dame quitte la tête par tour (au tout premier tour, un double 6, 4 ou 3 permet d'en sortir deux) ;
 *    option « le courrier » (règle ancienne) : tant que la première dame partie n'a pas atteint le jan de l'autre (le troisième quart),
 *    aucune autre dame ne quitte la tête ;
 *  - le jan : on ne sort ses dames que quand les 15 sont dans son dernier jan (flèches 1 à 6) ; et on n'a pas le droit de faire un
 *    barrage de six flèches de suite, sauf si une dame de l'autre est déjà passée devant ;
 *  - la fin : le premier qui a sorti ses 15 dames gagne 1 point, 2 points (« la marche », le mars) si l'autre n'en a sorti aucune.
 * Pas de videau (canDouble rend toujours false).
 * window.LCNDA_JACQUET : les mêmes fonctions que window.LCNDA_BACKGAMMON (l'écran du backgammon s'en sert tel quel).
 */
(function (root) {
    'use strict';
    const B = root.LCNDA_BACKGAMMON || (typeof require === 'function' ? require('./app-jeu-backgammon-moteur.js') : null);
    const BAR = 24, OFF = 25, N = 15, HEAD = 23;
    const sg = p => (p === 0 ? 1 : -1);
    // les deux couleurs tournent dans le même sens : la flèche « vue du joueur » r (0 = la plus proche de la sortie) → b[]
    const abs = (p, r) => (p === 0 ? r : (r + 12) % 24);
    const relOf = (p, i) => (p === 0 ? i : (i + 12) % 24);
    const own = (s, p, i) => (s.b[i] * sg(p) > 0 ? Math.abs(s.b[i]) : 0);
    const foe = (s, p, i) => (s.b[i] * sg(p) < 0 ? Math.abs(s.b[i]) : 0);

    function create(o = {}) {
        const b = Array(24).fill(0); b[abs(0, HEAD)] = N; b[abs(1, HEAD)] = -N;
        return {b, bar: [0, 0], off: [0, 0], turn: 0, dice: [], rolled: null, cube: 1, owner: -1, opening: true, jacquet: true,
            heads: 0, first: null, firstTurn: [true, true], courrier: !!o.courrier, left: [false, false]};
    }
    const clone = s => ({...s, b: s.b.slice(), bar: s.bar.slice(), off: s.off.slice(), dice: s.dice.slice(), rolled: s.rolled ? s.rolled.slice() : null, firstTurn: s.firstTurn.slice(), left: s.left.slice()});
    const openingRoll = (s, rand = Math.random) => { B.openingRoll(s, rand); s.heads = 0; return s; };
    const roll = (s, rand = Math.random) => { B.roll(s, rand); s.heads = 0; return s; };
    const allHome = (s, p) => { for (let r = 6; r < 24; r++) if (own(s, p, abs(p, r))) return false; return true; };
    /** combien de dames peuvent encore quitter la tête ce tour-ci */
    function headQuota(s) {
        const p = s.turn;
        if (s.courrier && s.left[p] && !courierArrived(s, p)) return 0;
        const r = s.rolled, big = s.firstTurn[p] && r && r[0] === r[1] && [6, 4, 3].includes(r[0]);
        return (big ? 2 : 1) - (s.heads || 0);
    }
    /** une dame de p (hors de la tête) est-elle arrivée dans le jan de l'autre (le troisième quart : flèches 12 à 7) ou plus loin ? */
    function courierArrived(s, p) { for (let r = 0; r <= 11; r++) if (own(s, p, abs(p, r))) return true; return s.off[p] > 0; }
    /** le barrage de six flèches de suite est-il permis ? (une dame de l'autre doit être déjà passée devant) */
    function barrierOk(s, p) {
        const q = 1 - p; let run = 0;
        for (let r = 23; r >= 0; r--) {
            if (own(s, p, abs(p, r))) run++; else run = 0;
            if (run >= 6) {
                // le barrage va de r à r + 5 (vu de p) ; vu de q, c'est (r + 12) … (r + 17) modulo 24
                const lo = r + 12, hi = r + 17;
                if (hi > 23) continue; // il traverse la tête ou le jan de l'autre : il ne lui barre pas la route
                let ahead = s.off[q] > 0;
                for (let k = 0; k < 24 && !ahead; k++) { const i = abs(q, k); if (own(s, q, i) && k < lo) ahead = true; }
                if (!ahead) return false;
            }
        }
        return true;
    }
    function applyStep(s, m) {
        const p = s.turn, k = sg(p);
        s.b[m.from] -= k;
        if (relOf(p, m.from) === HEAD) { s.heads = (s.heads || 0) + 1; s.left[p] = true; }
        if (m.to === OFF) s.off[p]++; else s.b[m.to] += k;
        const x = s.dice.indexOf(m.die); if (x >= 0) s.dice.splice(x, 1);
        return s;
    }
    /** les déplacements d'une dame avec un dé d (sans regarder les autres dés) */
    function stepsWith(s, d) {
        const p = s.turn, out = [], home = allHome(s, p), quota = headQuota(s);
        let highest = -1; if (home) for (let r = 5; r >= 0; r--) if (own(s, p, abs(p, r))) { highest = r; break; }
        for (let r = 0; r < 24; r++) {
            const i = abs(p, r); if (!own(s, p, i)) continue;
            if (r === HEAD && quota <= 0) continue;
            const t = r - d; let m = null;
            if (t >= 0) { const j = abs(p, t); if (!foe(s, p, j)) m = {from: i, to: j, die: d, hit: false}; }
            else if (home && (t === -1 || r === highest)) m = {from: i, to: OFF, die: d, hit: false};
            if (!m) continue;
            if (m.to !== OFF && !barrierOk(applyStep(clone(s), m), p)) continue;
            out.push(m);
        }
        return out;
    }
    const keyOf = s => `${s.b.join(',')}|${s.off}|${s.heads}|${s.dice.slice().sort().join('')}`;
    const uniq = a => [...new Set(a)];
    function maxDepth(s, memo = new Map()) {
        if (!s.dice.length) return 0;
        const k = keyOf(s); if (memo.has(k)) return memo.get(k);
        let best = 0;
        for (const d of uniq(s.dice)) { for (const m of stepsWith(s, d)) { best = Math.max(best, 1 + maxDepth(applyStep(clone(s), m), memo)); if (best === s.dice.length) break; } if (best === s.dice.length) break; }
        memo.set(k, best); return best;
    }
    function legalSteps(s) {
        if (!s.dice.length || winner(s) >= 0) return [];
        const memo = new Map(), max = maxDepth(s, memo); if (!max) return [];
        let out = [];
        for (const d of uniq(s.dice)) for (const m of stepsWith(s, d)) if (1 + maxDepth(applyStep(clone(s), m), memo) === max) out.push(m);
        if (max === 1 && s.dice.length === 2 && s.dice[0] !== s.dice[1]) { const hi = Math.max(...s.dice); if (out.some(m => m.die === hi)) out = out.filter(m => m.die === hi); }
        return out;
    }
    const sameStep = (a, b) => a.from === b.from && a.to === b.to && a.die === b.die;
    function play(s, m) { const ok = legalSteps(s).find(x => sameStep(x, m)); if (!ok) return false; applyStep(s, ok); return true; }
    function endTurn(s) { s.firstTurn[s.turn] = false; s.turn = 1 - s.turn; s.dice = []; s.rolled = null; s.heads = 0; return s; }
    function endings(s) {
        const out = new Map(), memo = new Map(), max = maxDepth(s, memo);
        const rec = (st, steps) => {
            if (out.size > 400) return; // assez de choix : on s'arrête là (doubles avec beaucoup de dames libres)
            if (steps.length === max) { const k = keyOf(st); if (!out.has(k)) out.set(k, {steps, s: st}); return; }
            const seen = new Set();
            for (const m of legalSteps(st)) { const n = applyStep(clone(st), m), k = keyOf(n); if (seen.has(k)) continue; seen.add(k); rec(n, [...steps, m]); }
        };
        if (!max) return [{steps: [], s: clone(s)}];
        rec(clone(s), []);
        return [...out.values()];
    }
    const pip = (s, p) => { let n = 0; for (let r = 0; r < 24; r++) n += own(s, p, abs(p, r)) * (r + 1); return n; };
    const winner = s => (s.off[0] === N ? 0 : s.off[1] === N ? 1 : -1);
    /** la fin : simple (1 point) ou « mars » (2 points : l'autre n'a sorti aucune dame) */
    function status(s) {
        const w = winner(s); if (w < 0) return {over: false};
        const mars = s.off[1 - w] === 0;
        return {over: true, winner: w, kind: mars ? 'mars' : 'simple', mult: mars ? 2 : 1, points: mars ? 2 : 1};
    }
    const canDouble = () => false;
    const doubleTaken = s => s;
    const contact = s => { // les dames se croisent-elles encore ? (sinon c'est une course)
        for (let p = 0; p < 2; p++) { let far = -1; for (let r = 23; r >= 0; r--) if (own(s, p, abs(p, r))) { far = r; break; } const q = 1 - p; for (let r = 0; r < 24; r++) if (own(s, q, abs(q, r)) && relOf(p, abs(q, r)) < far && relOf(p, abs(q, r)) >= 0) return true; }
        return false;
    };

    /* ═════ L'ordinateur ═════ */
    /** la valeur d'une position pour p (p vient de jouer) */
    function evaluate(s, p, level = 'moyen') {
        const q = 1 - p, w = winner(s);
        if (w === p) return 10000; if (w === q) return -10000;
        let v = (pip(s, q) - pip(s, p)) + (s.off[p] - s.off[q]) * 3;
        // les flèches tenues sur la route de l'autre (devant ses dames) gênent ses dés ; les flèches qui se suivent encore plus
        let run = 0, best = 0, spread = 0;
        for (let r = 0; r < 24; r++) {
            const i = abs(p, r), n = own(s, p, i);
            if (n) { spread++; run++; best = Math.max(best, run); } else run = 0;
            if (n > 4) v -= (n - 4) * (r === HEAD ? 0.4 : 1.2);
        }
        v += spread * 1.1 + (best >= 3 ? (best - 2) * (level === 'difficile' ? 3 : 2) : 0);
        // la route de l'autre : les flèches qu'il doit traverser et que p tient
        let block = 0; for (let k = 6; k < 18; k++) if (own(s, p, abs(q, k))) block++;
        v += block * (level === 'difficile' ? 1.6 : 1);
        // tôt dans la partie : sortir de la tête
        if (own(s, p, abs(p, HEAD)) > 10) v -= (own(s, p, abs(p, HEAD)) - 10) * 1.5;
        return v;
    }
    function aiSteps(s, level = 'moyen', rand = Math.random) {
        const list = endings(s); if (!list.length || !list[0].steps.length) return [];
        if (level === 'facile' && rand() < 0.45) return list[Math.floor(rand() * list.length)].steps;
        const p = s.turn;
        const scored = list.map(e => ({e, v: evaluate(e.s, p, level) + (level === 'facile' ? rand() * 12 : level === 'moyen' ? rand() * 1.5 : 0)})).sort((a, b) => b.v - a.v);
        return scored[0].e.steps;
    }
    const aiDouble = () => false, aiTake = () => true;
    const stepText = (s, m, p = s.turn) => `${relOf(p, m.from) + 1}/${m.to === OFF ? 'sortie' : relOf(p, m.to) + 1}`;

    const API = {BAR, OFF, N, HEAD, create, clone, openingRoll, roll, stepsWith, legalSteps, applyStep, play, endTurn, endings, maxDepth, allHome, pip, winner, status, canDouble, doubleTaken, contact,
        evaluate, aiSteps, aiDouble, aiTake, relOf, abs, stepText, sameStep, headQuota, barrierOk, courierArrived};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_JACQUET = API;
})(typeof window !== 'undefined' ? window : globalThis);
