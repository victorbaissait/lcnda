/* LCNDA — ⚪ Go sur petit plateau : le moteur (sans écran). Testé dans Node (tests/test-jeux-reflexion.js).
 * Goban 9 × 9 ou 13 × 13 (ou 7 × 7, 19 × 19). Noir commence. On pose une pierre sur une intersection libre ; un groupe de
 * pierres sans plus aucune liberté (intersection libre voisine) est capturé. Le suicide est interdit, le ko aussi (on ne peut
 * pas reprendre tout de suite une seule pierre qui vient de prendre une seule pierre). Deux « passe » de suite finissent la
 * partie ; on marque les groupes morts puis on compte « par territoire » : intersections vides entourées par une seule couleur
 * + prisonniers (+ komi pour Blanc).
 * État : {n, b: [0 vide, 1 noir, 2 blanc], turn: 1 | 2, caps: [_, pris par noir, pris par blanc], ko: case interdite ou -1, passes}.
 * Un coup = une case (0 … n²-1) ou -1 (passer).
 * L'ordinateur (faible, simple) : il prend ce qui peut l'être, sauve ses groupes en atari, évite de se mettre en atari et de
 * boucher ses propres yeux ; le niveau facile joue plus au hasard, le difficile regarde aussi la réponse de l'adversaire.
 * Sur les grands gobans (13 × 13, 19 × 19) il regarde aussi l'« influence » (qui domine chaque zone vide) : il va vers les grandes
 * zones encore libres, évite de s'enfoncer seul chez l'autre, et ne considère que les coups proches des pierres (plus les points
 * des lignes 3 et 4) pour rester rapide. Son niveau reste celui d'un débutant (environ 25 à 20 kyu) : il ne lit ni les échelles
 * ni la vie et la mort des groupes au-delà d'un coup.
 */
(function (root) {
    'use strict';
    const SIZES = [7, 9, 13, 19];
    function create(n = 9) { n = SIZES.includes(Number(n)) ? Number(n) : 9; return {n, b: Array(n * n).fill(0), turn: 1, caps: [0, 0, 0], ko: -1, passes: 0}; }
    const clone = s => ({n: s.n, b: s.b.slice(), turn: s.turn, caps: s.caps.slice(), ko: s.ko, passes: s.passes});
    function nb(n, i) { const r = Math.floor(i / n), c = i % n, o = []; if (r > 0) o.push(i - n); if (r < n - 1) o.push(i + n); if (c > 0) o.push(i - 1); if (c < n - 1) o.push(i + 1); return o; }
    /** le groupe d'une pierre et ses libertés : {stones: [], libs: Set} */
    function group(s, i) {
        const color = s.b[i], stones = [], libs = new Set(), seen = new Set([i]), todo = [i];
        while (todo.length) { const j = todo.pop(); stones.push(j); for (const k of nb(s.n, j)) { if (s.b[k] === 0) libs.add(k); else if (s.b[k] === color && !seen.has(k)) { seen.add(k); todo.push(k); } } }
        return {stones, libs};
    }
    /** est-ce que ce coup est permis (case libre, pas le ko, pas un suicide) ? */
    function isLegal(s, i) {
        if (i === -1) return true;
        if (i < 0 || i >= s.n * s.n || s.b[i] || i === s.ko) return false;
        const me = s.turn, opp = 3 - me;
        for (const k of nb(s.n, i)) {
            if (s.b[k] === 0) return true;
            if (s.b[k] === opp && group(s, k).libs.size === 1) return true; // on prend : il y aura une liberté
            if (s.b[k] === me && group(s, k).libs.size > 1) return true; // on rejoint un groupe qui garde une liberté
        }
        return false;
    }
    /** jouer : rend {captured: [cases]} ou null si interdit */
    function play(s, i) {
        if (i === -1) { s.passes++; s.turn = 3 - s.turn; s.ko = -1; return {captured: [], pass: true}; }
        if (!isLegal(s, i)) return null;
        const me = s.turn, opp = 3 - me, captured = [];
        s.b[i] = me;
        for (const k of nb(s.n, i)) if (s.b[k] === opp) { const g = group(s, k); if (!g.libs.size) g.stones.forEach(x => { s.b[x] = 0; captured.push(x); }); }
        s.caps[me] += captured.length;
        const mine = group(s, i);
        s.ko = captured.length === 1 && mine.stones.length === 1 && mine.libs.size === 1 ? captured[0] : -1;
        s.passes = 0; s.turn = opp;
        return {captured};
    }
    function replay(n, moves) { const s = create(n); for (const m of moves) if (!play(s, m)) break; return s; }
    const legalMoves = s => { const o = []; for (let i = 0; i < s.n * s.n; i++) if (isLegal(s, i)) o.push(i); return o; };
    const over = s => s.passes >= 2;
    /** le nom d'une intersection : A…T sans I (comme d'habitude au go), 1 en bas */
    const COLS = 'ABCDEFGHJKLMNOPQRST';
    const name = (s, i) => (i < 0 ? 'passe' : COLS[i % s.n] + (s.n - Math.floor(i / s.n)));
    /** les points étoiles (hoshi) */
    function stars(n) { if (n === 9) return [20, 24, 40, 56, 60]; if (n === 13) return [42, 48, 84, 120, 126]; if (n === 19) { const p = [3, 9, 15], o = []; p.forEach(r => p.forEach(c => o.push(r * 19 + c))); return o; } if (n === 7) return [24]; return []; }

    /**
     * le décompte « par territoire ». dead : les cases des pierres marquées mortes. Rend
     * {territory: [_, noir, blanc], prisoners: [_, noir, blanc], komi, total: [_, noir, blanc], owner: [0/1/2 par case], winner: 1 | 2 | 0, margin}
     */
    function score(s, dead = [], komi = 6.5) {
        const b = s.b.slice(), prisoners = [0, s.caps[1], s.caps[2]], deadSet = new Set(dead);
        deadSet.forEach(i => { if (b[i]) { prisoners[3 - b[i]]++; b[i] = 0; } });
        const owner = Array(b.length).fill(0), seen = new Set(), territory = [0, 0, 0];
        for (let i = 0; i < b.length; i++) {
            if (b[i]) { owner[i] = b[i]; continue; }
            if (seen.has(i)) continue;
            const region = [], border = new Set(), todo = [i]; seen.add(i);
            while (todo.length) { const j = todo.pop(); region.push(j); for (const k of nb(s.n, j)) { if (b[k]) border.add(b[k]); else if (!seen.has(k)) { seen.add(k); todo.push(k); } } }
            const who = border.size === 1 ? [...border][0] : 0;
            region.forEach(j => { owner[j] = who ? -who : 0; }); // négatif : territoire (case vide ou pierre morte)
            if (who) territory[who] += region.length; // une pierre morte retirée laisse aussi un point de territoire
        }
        const total = [0, territory[1] + prisoners[1], territory[2] + prisoners[2] + komi];
        const winner = total[1] > total[2] ? 1 : total[2] > total[1] ? 2 : 0;
        return {territory, prisoners, komi, total, owner, winner, margin: Math.abs(total[1] - total[2])};
    }
    /** les groupes sans doute morts (pour aider au décompte) : petits groupes en atari, à deux libertés dans le territoire adverse, ou quelques pierres seules chez l'adversaire */
    function guessDead(s) {
        const out = new Set(), seen = new Set();
        for (let i = 0; i < s.b.length; i++) {
            if (!s.b[i] || seen.has(i)) continue;
            const g = group(s, i); g.stones.forEach(x => seen.add(x));
            if (g.libs.size === 1 && g.stones.length <= 6) { g.stones.forEach(x => out.add(x)); continue; }
            if (g.libs.size === 2 && g.stones.length <= 3) {
                // les libertés touchent-elles des pierres adverses de tous côtés ?
                const opp = 3 - s.b[i], hostile = [...g.libs].every(l => nb(s.n, l).every(k => s.b[k] !== 0) && nb(s.n, l).some(k => s.b[k] === opp));
                if (hostile) { g.stones.forEach(x => out.add(x)); continue; }
            }
            // quelques pierres seules chez l'adversaire : la zone vide autour d'elles ne touche aucune autre pierre à soi, et bien plus de pierres adverses
            if (g.stones.length <= 4) {
                const mine = new Set(g.stones), foes = new Set(), todo = [...g.libs], vu = new Set(todo); let friend = false;
                while (todo.length && !friend) for (const k of nb(s.n, todo.pop())) {
                    if (!s.b[k]) { if (!vu.has(k)) { vu.add(k); todo.push(k); } } else if (s.b[k] !== s.b[i]) foes.add(k); else if (!mine.has(k)) friend = true;
                }
                if (!friend && foes.size >= 3 * g.stones.length + 3) g.stones.forEach(x => out.add(x));
            }
        }
        return [...out];
    }
    /** le groupe entier d'une pierre (pour marquer mort / vivant d'un seul toucher) */
    const groupOf = (s, i) => (s.b[i] ? group(s, i).stones : []);

    /* ═════ L'ordinateur (faible) ═════ */
    /** un œil à soi : toutes les voisines sont à soi (et les diagonales pas trop à l'adversaire) */
    function ownEye(s, i, me) {
        if (s.b[i]) return false;
        if (!nb(s.n, i).every(k => s.b[k] === me)) return false;
        const r = Math.floor(i / s.n), c = i % s.n; let bad = 0, edge = false;
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) { const rr = r + dr, cc = c + dc; if (rr < 0 || cc < 0 || rr >= s.n || cc >= s.n) { edge = true; continue; } if (s.b[rr * s.n + cc] === 3 - me) bad++; }
        return edge ? bad === 0 : bad <= 1;
    }
    /** l'influence : pour chaque intersection, la somme des pierres proches (noir +, blanc −), qui baisse avec la distance (jusqu'à 4) */
    function influence(s) {
        const n = s.n, out = new Float32Array(n * n);
        for (let i = 0; i < n * n; i++) {
            if (!s.b[i]) continue;
            const sgn = s.b[i] === 1 ? 1 : -1, r0 = Math.floor(i / n), c0 = i % n;
            for (let r = Math.max(0, r0 - 4); r <= Math.min(n - 1, r0 + 4); r++) for (let c = Math.max(0, c0 - 4); c <= Math.min(n - 1, c0 + 4); c++) {
                const d = Math.abs(r - r0) + Math.abs(c - c0); if (d <= 4) out[r * n + c] += sgn * (5 - d);
            }
        }
        return out;
    }
    /** les coups qu'on regarde : tous sur un petit goban ; sur un grand, ceux près des pierres et les points des lignes 3 et 4 */
    function candidates(s) {
        const n = s.n, all = legalMoves(s); if (n < 13) return all;
        const stones = s.b.filter(Boolean).length; if (!stones) return all.filter(i => { const r = Math.floor(i / n), c = i % n, l = Math.min(r, c, n - 1 - r, n - 1 - c); return l === 2 || l === 3; });
        return all.filter(i => {
            const r0 = Math.floor(i / n), c0 = i % n, line = Math.min(r0, c0, n - 1 - r0, n - 1 - c0);
            if ((line === 2 || line === 3) && stones < n * 3) return true;
            for (let r = Math.max(0, r0 - 2); r <= Math.min(n - 1, r0 + 2); r++) for (let c = Math.max(0, c0 - 2); c <= Math.min(n - 1, c0 + 2); c++) if (s.b[r * n + c]) return true;
            return false;
        });
    }
    /** la valeur d'un coup pour le camp au trait (o : {level, rand}) ; ctx : {infl} (grands gobans) */
    function moveValue(s, i, level, rand, ctx = null) {
        const me = s.turn, opp = 3 - me, n = s.n;
        if (ownEye(s, i, me)) return -100;
        const before = nb(n, i).filter(k => s.b[k] === me).map(k => group(s, k)), oppBefore = nb(n, i).filter(k => s.b[k] === opp).map(k => group(s, k));
        const t = clone(s), r = play(t, i); if (!r) return -Infinity;
        let v = 0;
        v += r.captured.length * 12;
        const mine = group(t, i);
        // sauver un groupe en atari
        before.forEach(g => { if (g.libs.size === 1 && mine.libs.size >= 2) v += 9 + g.stones.length * 3; });
        // se mettre en atari sans rien prendre
        if (mine.libs.size === 1 && !r.captured.length) v -= 8 + mine.stones.length * 4;
        if (mine.libs.size === 2 && mine.stones.length > 3 && !r.captured.length) v -= 2;
        // mettre l'adversaire en atari
        oppBefore.forEach(g => { if (g.libs.size === 2) { const g2 = group(t, g.stones[0]); if (t.b[g.stones[0]] === opp && g2.libs.size === 1) v += 3 + g.stones.length; } });
        v += Math.min(mine.libs.size, 4) * 0.6;
        // l'ouverture : les lignes 3 et 4, loin des bords ; ensuite, près des autres pierres
        const r0 = Math.floor(i / n), c0 = i % n, line = Math.min(r0, c0, n - 1 - r0, n - 1 - c0), stones = s.b.filter(Boolean).length;
        if (stones < n) v += line === 2 || (line === 3 && n >= 13) ? 2.5 : line === 0 ? -3 : line === 1 ? -1 : 0;
        else if (line === 0) v -= 1.2;
        if (nb(n, i).some(k => s.b[k])) v += 0.6;
        // jouer dans son propre territoire déjà fermé ne sert à rien
        const sc = score(s, [], 0); if (sc.owner[i] === -me) v -= 4; if (sc.owner[i] === -opp && stones > n * 2) v -= 1.5;
        // grands gobans : l'influence (aller vers les zones libres, ne pas s'enfoncer seul chez l'autre)
        if (ctx?.infl && n >= 13) {
            const inf = ctx.infl, sgn = me === 1 ? 1 : -1, here = inf[i] * sgn;
            let open = 0;
            for (let r = Math.max(0, r0 - 3); r <= Math.min(n - 1, r0 + 3); r++) for (let c = Math.max(0, c0 - 3); c <= Math.min(n - 1, c0 + 3); c++) { const j = r * n + c; if (!s.b[j] && Math.abs(inf[j]) <= 3) open++; }
            v += open * (stones < n * 4 ? 0.09 : 0.04);
            if (here < -8 && !before.length && !r.captured.length) v -= 2.5; // seul au milieu de l'autre
            if (here > 10 && !oppBefore.length && !r.captured.length) v -= 1.5; // déjà chez soi : inutile
        }
        // difficile : la réponse de l'adversaire (sa meilleure prise juste après)
        if (level === 'difficile') {
            let worst = 0;
            for (let k = 0; k < n * n; k++) { if (t.b[k] || !nb(n, k).some(x => t.b[x] === me)) continue; const u = clone(t), q = play(u, k); if (q && q.captured.length > worst) worst = q.captured.length; }
            v -= worst * 7;
        }
        v += (rand() - 0.5) * (level === 'facile' ? 14 : level === 'moyen' ? 3 : 1);
        return v;
    }
    /** le coup de l'ordinateur : {move} (-1 : il passe) */
    function bestMove(s, o = {}) {
        const level = o.level || 'moyen', rand = o.rand || Math.random;
        let best = null;
        const ctx = s.n >= 13 ? {infl: influence(s)} : null;
        for (const i of candidates(s)) { const v = moveValue(s, i, level, rand, ctx); if (v > -50 && (!best || v > best.v)) best = {move: i, v}; }
        if (!best) return {move: -1};
        // l'adversaire a passé et plus rien d'utile à jouer : on passe aussi
        const threshold = s.passes ? 1.5 : -1;
        if (best.v < threshold && s.b.filter(Boolean).length > s.n * 2) return {move: -1};
        return {move: best.move};
    }
    const API = {SIZES, create, clone, nb, group, isLegal, play, replay, legalMoves, over, name, stars, score, guessDead, groupOf, ownEye, moveValue, bestMove, influence, candidates};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_GO = API;
})(typeof window !== 'undefined' ? window : globalThis);
