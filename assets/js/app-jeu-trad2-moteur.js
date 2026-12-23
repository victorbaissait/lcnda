/* LCNDA — 🎲 Jeux traditionnels, 2e lot : le pachisi et les mancalas à quatre rangées (les moteurs et les dessins ; les réglages et les règles
 * sont dans app-jeu-trad2.js). Chargé à la première partie (groupe « jeux-trad2 » de app-a-la-demande.js). Sans écran : essayé dans Node
 * (tests/test-jeux-trad2.js). Ce que chaque moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD2 = {pachisi, mancala4}
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, API = {};
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), nameOf = (c, p) => c.players?.[p]?.name || String(p + 1);
    /* ═════════ 🏁 Pachisi : la course en croix, au lancer de coquillages ═════════ */
    {
        // le chemin de la branche du bas, case par case ([ligne, colonne] dans un carré de 19) : elle descend sa colonne du milieu, fait le tour
        // de la croix dans le sens inverse des aiguilles d'une montre, et remonte au centre. Les autres branches : le même chemin, tourné.
        const HOME = 83, base = [], walk = (a, b, f) => { for (let i = a; i !== b; i += Math.sign(b - a)) base.push(f(i)); }; // HOME : le rang du centre ; −1 : le pion attend au centre
        walk(11, 19, r => [r, 9]); walk(18, 10, r => [r, 10]); walk(11, 19, k => [10, k]); base.push([9, 18]); walk(18, 10, k => [8, k]); walk(7, -1, r => [r, 10]); base.push([0, 9]); walk(0, 8, r => [r, 8]);
        walk(7, -1, k => [8, k]); base.push([9, 0]); walk(0, 8, k => [10, k]); walk(11, 19, r => [r, 8]); walk(18, 10, r => [r, 9]); base.push([9, 9]);
        const rot = ([r, k], a) => { for (let i = 0; i < a; i++) [r, k] = [18 - k, r]; return [r, k]; }, id = ([r, k]) => r * 19 + k;
        const WAY = [0, 1, 2, 3].map(a => base.map(q => rot(q, a))), CELL = WAY.map(w => w.map(id));
        /** les cases d'abri : le bout de chaque branche et une case sur chaque bord ; la quatrième, près du centre */
        const SAFE = {3: [[18, 9], [15, 8], [15, 10]], 4: [[18, 9], [15, 8], [15, 10], [11, 9]]}, safeSet = {}; for (const n of [3, 4]) safeSet[n] = new Set([0, 1, 2, 3].flatMap(a => SAFE[n].map(q => id(rot(q, a)))));
        /** ce que vaut un lancer, selon le nombre d'ouvertures vers le haut ; et les « grands coups », qui font rejouer */
        const VAL = {5: [5, 10, 2, 3, 4, 25], 6: [25, 10, 2, 3, 4, 5, 6], 7: [7, 10, 2, 3, 4, 25, 35, 14]}, BIG = {5: [5, 10, 25], 6: [6, 10, 25], 7: [7, 10, 14, 25, 35]};
        const PROB = {}; for (const n of [5, 6, 7]) { PROB[n] = new Map(); let k = 1; for (let i = 0; i <= n; i++) { PROB[n].set(VAL[n][i], k / 2 ** n); k = k * (n - i) / (i + 1); } }
        const LIMIT = 300; // tours de table, au plus
        /** les ancêtres des pions : quatre branches de quatre, à la fin de la liste (voir branches() dans app-jeu-trad2.js) ; un vide : un pion sans nom */
        const kin = P => (P.length < 16 ? [] : P.slice(-16).map(z => (z && z.id ? z : null)));
        const big = (s, v) => BIG[s.sh].includes(v), foe = (s, a, b) => a !== b && !(s.team && a % 2 === b % 2), done = (s, q) => s.pos[q].every(i => i === HOME);
        /** les pions qu'un joueur fait avancer : les siens, puis ceux de son partenaire quand les siens sont tous rentrés */
        const hand = (s, p) => (s.team && done(s, p) ? (p + 2) % 4 : p);
        const isSafe = (s, z) => safeSet[s.safe].has(z);
        const steps = (s, q) => s.pos[q].reduce((t, i) => t + i + 1, 0);
        /** les pions qui peuvent avancer de v */
        function options(s, v) {
            const q = hand(s, s.turn), on = s.pos[q].some(i => i >= 0 && i < HOME), out = [];
            s.pos[q].forEach((i, k) => {
                const t = i + v; if (i === HOME || t > HOME || t === HOME - 1) return; // le nombre exact ; et jamais sur la dernière case, d'où aucun lancer ne fait rentrer
                if (i < 0 && s.grace && !big(s, v) && on) return;
                if (t < HOME && isSafe(s, CELL[s.arm[q]][t]) && s.pos.some((L, o) => foe(s, q, o) && L.some(j => j >= 0 && j < HOME && CELL[s.arm[o]][j] === CELL[s.arm[q]][t]))) return; // un abri occupé par un adversaire est fermé
                out.push({q, k});
            });
            return out;
        }
        /** avance le pion k du joueur q de v cases ; rend les pions renvoyés au centre [[joueur, pion, rang]] */
        function advance(s, q, k, v) {
            const b = s.pos[q][k] = s.pos[q][k] + v, z = CELL[s.arm[q]][b], out = []; if (b === HOME || isSafe(s, z)) return out;
            s.pos.forEach((L, o) => { if (foe(s, q, o)) L.forEach((j, h) => { if (j >= 0 && j < HOME && CELL[s.arm[o]][j] === z) { out.push([o, h, j]); L[h] = -1; } }); }); return out;
        }
        const roll = (s, X) => { const o = Array.from({length: s.sh}, () => (X.rand() < .5 ? 1 : 0)); return {o, v: VAL[s.sh][o.reduce((a, b) => a + b, 0)], z: Math.floor(X.rand() * 1e6)}; };
        /** ce qui se passera au lancer déjà tiré : le seul pion possible avance tout seul */
        const forced = (s, v) => { const L = options(s, v); return L.length && new Set(L.map(m => s.pos[m.q][m.k])).size === 1 ? L[0] : null; };

        /* ── l'ordinateur ── */
        /** la chance qu'un pion fasse exactement d cases en un tour (d'un lancer, ou après un grand coup) */
        const REACH = {}, reach = (sh, d) => { const T = REACH[sh] || (REACH[sh] = Array.from({length: 90}, (_, x) => (PROB[sh].get(x) || 0) + BIG[sh].reduce((t, g) => t + (x > g ? PROB[sh].get(g) * (PROB[sh].get(x - g) || 0) : 0), 0))); return T[d] || 0; };
        /** le rang d'une case sur le chemin d'une branche (−1 : elle n'y passe pas) ; le tour seulement, pas la colonne du milieu */
        const RANK = CELL.map(L => { const m = new Map(); L.forEach((z, i) => { if (i > 6 && i < 76 && !m.has(z)) m.set(z, i); }); return m; });
        /** la chance que le pion (q, rang i) soit renvoyé au centre avant de rejouer */
        function danger(s, q, i) {
            const z = CELL[s.arm[q]][i]; if (i < 8 || i > 74 || isSafe(s, z)) return 0; let keep = 1;
            s.pos.forEach((L, o) => { if (!foe(s, q, o)) return; const r = RANK[s.arm[o]].get(z); if (r != null) for (const j of L) if (j < HOME && r > j) keep *= 1 - reach(s.sh, r - j) * (j < 0 && s.grace ? .5 : 1); }); return 1 - keep;
        }
        /** la valeur d'une position pour le joueur me : chemin fait, abris, dangers, et ce qu'on menace */
        function judge(s, me) {
            const foes = s.pos.filter((_, o) => foe(s, me, o)).length; let v = 0;
            s.pos.forEach((L, q) => { const w = foe(s, me, q) ? -1 / Math.max(1, foes * .6) : 1; for (const i of L) { if (i < 0) continue; if (i === HOME) { v += w * 112; continue; } const z = CELL[s.arm[q]][i], d = danger(s, q, i); v += w * (i + 9 + (isSafe(s, z) && i < 76 ? 6 : 0) - d * (i + 14)); } }); return v;
        }
        /* ── le plateau ── */
        const W = 1000, H = 930, S = 46, OX = 500 - 9.5 * S, OY = 465 - 9.5 * S, CX = 500, CY = 465, M = 13;
        const XY = ([r, k]) => [OX + (k + .5) * S, OY + (r + .5) * S], turnXY = (x, y, a) => { for (let i = 0; i < a; i++) [x, y] = [y, -x]; return [x, y]; };
        const left = a => a === 0 || a === 3, low = a => a < 2;
        /** le coin d'une branche : sa plaque, l'endroit où elle lance, et le nombre obtenu */
        const corner = a => ({px: left(a) ? 24 : W - 24 - 376, py: low(a) ? H - 24 - 92 : 24, sx: left(a) ? 165 : W - 165, sy: low(a) ? 694 : 236, vx: left(a) ? 354 : W - 354, vy: low(a) ? 694 : 236});
        const WAIT = {1: [[0, 42]], 2: [[-21, 46], [21, 46]], 3: [[-30, 49], [0, 49], [30, 49]], 4: [[-30, 50], [0, 50], [30, 50], [0, 21]]};
        const socket = (s, q, k) => { const z = corner(s.arm[q]); return [z.px + 376 - 24 - (s.np - 1 - k) * 31, z.py + 46]; };
        /** où se tient chaque pion : 'joueur-pion' → [x, y, rayon] ; les pions rentrés sont sur la plaque de leur joueur */
        function spots(s) {
            const out = {}, by = new Map();
            s.pos.forEach((L, q) => L.forEach((i, k) => {
                const n = `${q}-${k}`; if (i === HOME) { out[n] = [...socket(s, q, k), 13]; return; }
                if (i < 0) { const w = L.filter(j => j < 0).length, [x, y] = turnXY(...WAIT[w][L.slice(0, k).filter(j => j < 0).length], s.arm[q]); out[n] = [CX + x, CY + y, w < 3 ? 17 : 14]; return; }
                const z = CELL[s.arm[q]][i]; if (!by.has(z)) by.set(z, []); by.get(z).push([n, q, i]);
            }));
            for (const L of by.values()) { const [, q0, i0] = L[0], [x, y] = XY(WAY[s.arm[q0]][i0]), m = L.length; L.forEach(([n], j) => { const w = m === 2 ? (j ? .35 : Math.PI + .35) : -Math.PI / 2 + j * 2 * Math.PI / m, d = m === 1 ? 0 : m === 2 ? 12 : 13.5; out[n] = [x + Math.cos(w) * d, y + Math.sin(w) * d, m === 1 ? 19 : m === 2 ? 15 : m < 5 ? 12.5 : 10]; }); }
            return out;
        }
        const cross = q => { const a = CX - 1.5 * S, b = CX + 1.5 * S, l = OX, m = OX + 19 * S, t = OY, o = OY + 19 * S, y1 = CY - 1.5 * S, y2 = CY + 1.5 * S; [[a, t], [b, t], [b, y1], [m, y1], [m, y2], [b, y2], [b, o], [a, o], [a, y2], [l, y2], [l, y1], [a, y1]].forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); };
        /** la croix : des cases blanches, la colonne du milieu dans la couleur du joueur, les abris barrés d'une croix ; au centre, un coin pour chacun */
        function ground(g, c, v, s) {
            const {D} = v, C = D.C, at = a => { const p = s.arm.indexOf(a); return p < 0 ? '' : v.colors[p] || C.grey; }, abri = c.abri || C.ink;
            D.outline(g, cross, {lw: 6, shadow: 12, fill: c.cells || C.paper});
            for (let a = 0; a < 4; a++) for (let r = 11; r < 19; r++) for (let k = 8; k < 11; k++) {
                const [X, Y] = XY(rot([r, k], a)), h = S / 2, col = k === 9 ? at(a) : '', z = isSafe(s, id(rot([r, k], a))), fill = z ? (col && c.safec !== 'noir' ? col : abri) : col || (k === 9 ? C.soft : c.cells || C.paper);
                D.box(g, X - h, Y - h, S, S, {fill, lw: 3}); if (z) { if (c.safec === 'etoile') { D.star(g, X, Y, 17, 8, .45); g.fillStyle = D.ink(fill); g.fill(); } else D.cross(g, X, Y, 11.5, {color: D.ink(fill), w: 5}); }
                else if (k === 9 && !col) D.motif(g, null, 'hachures', [X - h + 1.5, Y - h + 1.5, S - 3, S - 3], {step: 11, lw: 2});
            }
            // le centre : quatre triangles, un par branche ; chaque pion attend dans le sien
            const q = 1.5 * S, P = [[-q, q], [q, q], [q, -q], [-q, -q]]; for (let a = 0; a < 4; a++) { const t = [turnXY(-q, q, a), turnXY(q, q, a), [0, 0]].map(([x, y]) => [CX + x, CY + y]), col = at(a); D.poly(g, t); g.fillStyle = col || C.paper; g.fill(); if (!col) D.motif(g, () => D.poly(g, t), 'hachures', [CX - q, CY - q, 2 * q, 2 * q], {step: 11, lw: 2}); }
            D.line(g, [P[0].map((z, i) => z + [CX, CY][i]), P[2].map((z, i) => z + [CX, CY][i])], {w: 3}); D.line(g, [P[1].map((z, i) => z + [CX, CY][i]), P[3].map((z, i) => z + [CX, CY][i])], {w: 3}); g.save(); g.strokeStyle = C.line; g.lineWidth = 6 * C.k; g.strokeRect(CX - q, CY - q, 2 * q, 2 * q); g.restore();
        }
        /** les coquillages d'un lancer, posés (k = 1) ou en train de rouler (k < 1) ; th vide : le petit tas de celui qui va lancer */
        const shellAt = (z, sh, i) => { const top = Math.ceil(sh / 2), row = i < top ? 0 : 1, n = row ? sh - top : top, j = row ? i - top : i; return [z.sx + (j - (n - 1) / 2) * (sh > 6 ? 70 : 88), z.sy + (row ? 40 : -40)]; };
        function shells(g, D, z, s, th, k) {
            if (!th) { for (let i = 0; i < s.sh; i++) { const w = i * 2.4 + .6, d = i ? 30 : 0; D.cauri(g, z.sx + Math.cos(w) * d, z.sy + Math.sin(w) * d * .72, 26, i * 1.9, i % 3 !== 1); } return; }
            const R = D.rng(th.z), e = 1 - (1 - k) ** 3; th.o.forEach((o, i) => { const [x, y] = shellAt(z, s.sh, i), jx = (R() - .5) * 18, jy = (R() - .5) * 14, a = R() * 6.28, sp = 6 + R() * 8, dx = (z.px + 188 - x) * (1 - e), dy = (z.py + 40 - y) * (1 - e) - Math.sin(k * Math.PI) * 60, open = k < .82 ? Math.floor(k * 15 + i * 1.7) % 2 > 0 : !!o; D.cauri(g, x + jx + dx, y + jy + dy, 31, a + sp * (1 - e), open); });
        }
        API.pachisi = {
            size: () => [W, H],
            create(c, X) {
                const n = clamp(c.players?.length || 2, 2, 4), np = clamp(Math.round(Number(c.pawns) || 1), 1, 4), P = X?.people || [];
                const s = {n, np, arm: n === 2 ? [0, 2] : [0, 1, 2, 3].slice(0, n), pos: Array.from({length: n}, () => Array(np).fill(-1)), turn: 0, ph: 'lance', v: 0, thr: Array(n).fill(null), tours: 0, last: -1, lm: null, next: null,
                    sh: [5, 6, 7].includes(Number(c.shells)) ? Number(c.shells) : 6, safe: String(c.safe) === '4' ? 4 : 3, grace: c.entry === 'grace', team: !!c.teams && n === 4, over: false, win: [], why: ''};
                const A = kin(P); s.who = s.pos.map((_, q) => Array.from({length: np}, (_, k) => A[q * 4 + k]?.name || '')); s.br = s.pos.map((_, q) => String(c[`br${q}`] || '').trim() || (A.slice(q * 4, q * 4 + 4).find(z => z?.last)?.last || '').toLocaleUpperCase('fr-FR'));
                s.next = roll(s, X); return s;
            },
            legal: s => (s.over ? [] : s.ph === 'lance' ? [{k: 'lance'}] : options(s, s.v)),
            play(s, m, c, X) {
                const p = s.turn, info = {snd: 'pose'}, who = nameOf(c, p); let v = s.v, mv = m, ms = 0;
                if (s.ph === 'lance') {
                    v = s.next.v; s.thr[p] = s.next; s.last = p; info.roll = p; info.snd = 'des'; ms += 850; mv = forced(s, v);
                    if (!mv) {
                        if (options(s, v).length) { s.ph = 'choix'; s.v = v; info.anim = c.vit === 'sans' ? null : {ms: ms * (c.vit === 'rapide' ? .42 : 1)}; info.cut = [1, 1, 1]; return info; }
                        info.say = [big(s, v) ? '{name} fait {n} : aucun pion ne peut avancer, mais on rejoue.' : '{name} fait {n} : aucun pion ne peut avancer.', {name: who, n: v}];
                    }
                }
                let again = big(s, v); const t0 = ms;
                if (mv) {
                    const {q, k} = mv, a = s.pos[q][k], out = advance(s, q, k, v), b = s.pos[q][k]; s.lm = {q, a, b}; info.mv = {q, k, a, b}; info.out = out; ms += Math.max(320, v * (v > 8 ? 58 : 125)) + (b === HOME ? 420 : 0);
                    if (out.length) { again = true; info.snd = 'prise'; info.say = out.length > 1 ? ['{a} renvoie {n} pions au centre et rejoue.', {a: who, n: out.length}] : ['{a} renvoie un pion de {b} au centre et rejoue.', {a: who, b: nameOf(c, out[0][0])}]; }
                    else if (b === HOME) info.say = ['Un pion de {name} est rentré au centre.', {name: nameOf(c, q)}];
                    if (done(s, q) && (!s.team || done(s, (q + 2) % 4))) { s.over = true; s.win = s.team ? [q % 2, q % 2 + 2] : [q]; s.why = 'tous'; info.say = null; }
                }
                const t1 = ms; if (info.out?.length) ms += 520;
                if (!s.over && again && !info.say) info.say = ['{name} fait {n} et rejoue.', {name: who, n: v}];
                if (!s.over && !again) s.turn = (p + 1) % s.n; s.ph = 'lance'; s.v = 0;
                if (!s.over && s.turn === 0 && !again && ++s.tours >= LIMIT) { // jamais une course sans fin : le plus avancé gagne
                    const far = s.pos.map((_, q) => steps(s, q) + (s.team ? steps(s, (q + 2) % 4) : 0)), top = Math.max(...far); s.over = true; s.why = 'limite'; s.win = far.map((x, q) => (x === top ? q : -1)).filter(q => q >= 0);
                }
                s.next = s.over ? null : roll(s, X); info.cut = [t0 / ms, t1 / ms, 1]; info.anim = c.vit === 'sans' ? null : {ms: ms * (c.vit === 'rapide' ? .42 : 1)}; return info;
            },
            ai(s, c, level, X) {
                const L = this.legal(s); if (L.length < 2) return L[0]; if (level === 'facile' && X.rand() < .65) return L[Math.floor(X.rand() * L.length)];
                let best = L[0], top = -Infinity; const hard = level === 'difficile';
                for (const m of L) {
                    const t = {...s, pos: s.pos.map(x => x.slice())}, a = t.pos[m.q][m.k], out = advance(t, m.q, m.k, s.v), b = t.pos[m.q][m.k], z = CELL[s.arm[m.q]][b];
                    const w = hard ? judge(t, s.turn) + out.length * 9 : out.reduce((n, [, , j]) => n + 30 + j, 0) + (b === HOME ? 45 : 0) + (b < HOME && isSafe(s, z) ? 14 : 0) + (a < 0 ? 12 : 0) - (level === 'moyen' ? danger(t, m.q, b) * (b + 10) : 0) + b * .1;
                    const u = w + X.rand() * (hard ? .01 : level === 'moyen' ? 5 : 20); if (u > top) { top = u; best = m; }
                }
                return best;
            },
            hint(s, c, X) { return s.ph === 'lance' ? null : this.ai(s, c, 'difficile', X); },
            result(s, c) {
                const pts = s.pos.map(L => L.filter(i => i === HOME).length), [a, b] = s.win, one = s.win.length === 1 || (s.team && s.win.length === 2), nm = {name: nameOf(c, a), a: nameOf(c, a), b: nameOf(c, b ?? a), n: s.np};
                if (s.why === 'limite') return {win: one ? s.win : [], draw: !one, pts, text: !one ? ['Après {n} tours, la course s’arrête : égalité.', {n: LIMIT}] : s.team ? ['Après {n} tours, {a} et {b} sont les plus avancés : course gagnée !', {...nm, n: LIMIT}] : ['Après {n} tours, {name} est le plus avancé : course gagnée !', {...nm, n: LIMIT}]};
                return {win: s.win, draw: false, pts, text: s.team ? ['{a} et {b} ont ramené tous leurs pions au centre : course gagnée !', nm] : s.np > 1 ? ['{name} a ramené ses {n} pions au centre : course gagnée !', nm] : ['{name} a ramené son pion au centre : course gagnée !', nm]};
            },
            score: (s, c, p) => `${s.pos[p].filter(i => i === HOME).length}/${s.np}`,
            status(s, c, names) {
                if (s.over) return this.result(s, c).text; // la partie finie, revue coup par coup
                return s.ph === 'lance' ? ['À {name} de lancer les coquillages.', {name: names[s.turn]}] : [c.val ? '{name} fait {n} : quel pion avance ?' : 'À {name} de compter les ouvertures, et de choisir un pion.', {name: names[s.turn], n: s.v}];
            },
            tell(s, m) {
                const go = (q, k, v, th) => { const b = s.pos[q][k] + v, x = {n: v, k: k + 1, b: b + 1}; return b === HOME ? (th ? ['fait {n} : le pion {k} rentre au centre', x] : ['le pion {k} rentre au centre', x]) : th ? ['fait {n} : le pion {k} va à la case {b}', x] : ['le pion {k} va à la case {b}', x]; };
                if (m.k !== 'lance') return go(m.q, m.k, s.v, false); const v = s.next.v, f = forced(s, v); return f ? go(f.q, f.k, v, true) : ['fait {n}', {n: v}];
            },
            points(s) {
                if (s.over) return []; const z = corner(s.arm[s.turn]);
                if (s.ph === 'lance') return [{id: 'coquillages', x: z.sx, y: z.sy, w: 288, h: 190, k: 'pick', label: '🐚 Lancer les coquillages'}, {id: 'lancer', k: 'btn', main: true, label: '🐚 Lancer les coquillages'}];
                const L = options(s, s.v), at = spots(s), out = [], cell = (m, i) => (i < 0 ? 'attente' : i === HOME ? 'centre' : CELL[s.arm[m.q]][i]), from = m => s.pos[m.q][m.k], mine = new Set(L.map(m => cell(m, from(m)))), goals = new Map();
                // une case d'arrivée ne se touche que si elle désigne un seul départ, et qu'aucun pion à choisir n'y est (l'aller et le retour passent par les mêmes cases)
                for (const m of L) { const z = cell(m, from(m) + s.v); if (!goals.has(z)) goals.set(z, new Set()); goals.get(z).add(from(m)); }
                for (const m of L) { // où va chaque pion ; puis les pions, par-dessus
                    const b = from(m) + s.v, z2 = cell(m, b); if (mine.has(z2) || goals.get(z2)?.size !== 1) continue; goals.delete(z2); const [x, y] = b === HOME ? [CX, CY] : XY(WAY[s.arm[m.q]][b]), hit = b < HOME && !isSafe(s, z2) && s.pos.some((P, o) => foe(s, m.q, o) && P.some(j => j >= 0 && j < HOME && CELL[s.arm[o]][j] === z2));
                    out.push({id: `v${m.q}-${m.k}`, x, y, r: 21, k: hit ? 'take' : 'go', label: b === HOME ? 'Rentrer au centre' : hit ? ['Aller à la case {b} et renvoyer le pion qui s’y trouve', {b: b + 1}] : ['Aller à la case {b}', {b: b + 1}]});
                }
                for (const m of L) { const [x, y, r] = at[`${m.q}-${m.k}`], a = s.pos[m.q][m.k], who = s.who[m.q][m.k], u = {who, k: m.k + 1, a: a + 1, n: s.v}; out.push({id: `p${m.q}-${m.k}`, x, y, r: Math.max(20, r), k: 'pick', label: a < 0 ? (who ? ['{who}, au centre : sortir et avancer de {n} cases', u] : ['Pion {k}, au centre : sortir et avancer de {n} cases', u]) : who ? ['{who}, case {a} : avancer de {n} cases', u] : ['Pion {k}, case {a} : avancer de {n} cases', u]}); }
                return out;
            },
            tap(s, c, id) { if (s.over) return {}; if (s.ph === 'lance') return id === 'coquillages' || id === 'lancer' ? {move: {k: 'lance'}} : {}; const m = /^[pv](\d)-(\d)$/.exec(id), L = options(s, s.v), x = m && L.find(o => o.q === Number(m[1]) && o.k === Number(m[2])); return x ? {move: x} : {say: 'Ce pion ne peut pas avancer.'}; },
            draw(g, s, c, v) {
                const {D} = v, C = D.C, pr = v.print; v.cache(`fond-${s.arm.join('')}-${s.safe}-${s.arm.map((_, p) => v.colors[p]).join('')}`, h => ground(h, c, v, s));
                const mv = v.t < 1 && v.info && v.prev ? v.info : null, cut = mv?.cut || [1, 1, 1], part = (a, b) => (b > a ? clamp((v.t - a) / (b - a), 0, 1) : v.t >= b ? 1 : 0), kr = mv && mv.roll != null ? part(0, cut[0]) : 1, km = part(cut[0], cut[1]), ko = part(cut[1], cut[2]), P = mv ? v.prev : s, col = q => v.colors[q] || C.grey, faces = c.piece === 'portrait';
                const kins = faces ? kin(v.people) : [], face = (q, k) => kins[q * 4 + k] || null, act = mv ? (mv.roll ?? v.prev.turn) : s.turn;
                const pawn = (x, y, r, q, k, back) => D.piece(g, x, y, r, {kind: faces ? 'portrait' : c.piece, color: col(q), person: face(q, k), sign: v.sign ? q + 1 : 0, back});
                // la carte de chaque joueur, et ce qu'il a lancé en dernier
                for (let q = 0; q < s.n; q++) {
                    const z = corner(s.arm[q]), on = !pr && (s.over && !mv ? s.win.includes(q) : q === act), nm = v.names[q] || String(q + 1), br = s.br[q]; D.plate(g, z.px, z.py, 376, 92, {on, color: col(q), sign: v.sign ? q + 1 : 0, name: br || nm, sub: br ? nm : v.T('Rentrés'), k: c.big ? 1.12 : 1, vw: 16 + s.np * 31, value: ''});
                    for (let k = 0; k < s.np; k++) { const [x, y] = socket(s, q, k); g.save(); g.fillStyle = C.soft; g.strokeStyle = C.line; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); g.stroke(); g.restore(); }
                    const th = P.thr[q], now = mv && mv.roll === q ? (kr >= 1 ? s.thr[q] : null) : th; if (c.val && now && !pr) { const last = (mv ? act : s.last) === q, b = big(s, now.v); D.box(g, z.vx - 37, z.vy - 37, 74, 74, {fill: last ? (b ? C.blue : C.ink) : C.paper, lw: last ? 4 : 3, shadow: 0}); D.txt(g, String(now.v), z.vx, z.vy + 2, 42, {c: last ? D.ink(b ? C.blue : C.ink) : C.grey}); }
                }
                // les coquillages : dans le coin de celui qui lance
                if (!pr && !s.over || mv) { const z = corner(s.arm[act]); if (mv) shells(g, D, z, s, mv.roll != null ? s.thr[act] : P.thr[act], kr); else { const ask = v.pts.some(p => p.id === 'coquillages'); if (ask) D.box(g, z.sx - 118, z.sy - 74, 236, 148, {fill: C.paper, line: C.blue, lw: 5, shadow: 8}); shells(g, D, z, s, s.ph === 'choix' ? s.thr[act] : null, 1); } }
                // les pions
                const at = spots(mv && km < 1 ? P : s), was = mv ? spots(P) : null, m = mv?.mv, fly = new Set(); if (m) fly.add(`${m.q}-${m.k}`); if (mv?.out) for (const [o, h] of mv.out) if (km >= 1) fly.add(`${o}-${h}`);
                if (!mv && s.lm && !pr && !s.over && s.lm.b < HOME) { const [x, y] = XY(WAY[s.arm[s.lm.q]][s.lm.b]); D.box(g, x - S / 2, y - S / 2, S, S, {fill: '', line: C.blue, lw: 5}); }
                const one = (q, k, x, y, r) => pawn(x, y, r, q, k, s.pos[q][k] > 75 && s.pos[q][k] < HOME && !(m && m.q === q && m.k === k && km < 1));
                const can = new Set(v.pts.filter(z => z.k === 'pick' && z.id[0] === 'p').map(z => z.id.slice(1))); // les pions qu'on peut choisir : un anneau bleu à leur taille
                Object.entries(at).filter(([n]) => !fly.has(n)).sort((a, b) => a[1][1] - b[1][1]).forEach(([n, [x, y, r]]) => { const [q, k] = n.split('-').map(Number); one(q, k, x, y, r); if (can.has(n)) D.mark(g, x, y, r, 'sel'); });
                if (v.hint && v.hint.k !== 'lance' && at[`${v.hint.q}-${v.hint.k}`]) { const [x, y, r] = at[`${v.hint.q}-${v.hint.k}`]; D.mark(g, x, y, r + 5, 'hint'); }
                if (mv?.out && km >= 1) for (const [o, h] of mv.out) { const [x0, y0] = was[`${o}-${h}`], [x1, y1, r] = spots(s)[`${o}-${h}`], e = D.ease(ko); one(o, h, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e - Math.sin(ko * Math.PI) * 70, r + 4 * Math.sin(ko * Math.PI)); }
                if (m) { // le pion saute de case en case ; rentré, il file sur la carte de son joueur
                    const L = [was[`${m.q}-${m.k}`]], w = m.b === HOME ? .7 : 1; for (let i = m.a + 1; i <= m.b; i++) L.push(i === HOME ? [CX, CY] : XY(WAY[s.arm[m.q]][i]));
                    if (km >= w && m.b === HOME) { const e = D.ease((km - w) / (1 - w)), [x, y] = socket(s, m.q, m.k); one(m.q, m.k, CX + (x - CX) * e, CY + (y - CY) * e - Math.sin(e * Math.PI) * 60, 20 - 7 * e); }
                    else if (km >= 1) { const [x, y, r] = spots(s)[`${m.q}-${m.k}`]; one(m.q, m.k, x, y, r); }
                    else { const u = km / w * (L.length - 1), i = Math.min(L.length - 2, Math.floor(u)), f = u - i, e = f * f * (3 - 2 * f); one(m.q, m.k, L[i][0] + (L[i + 1][0] - L[i][0]) * e, L[i][1] + (L[i + 1][1] - L[i][1]) * e - Math.sin(f * Math.PI) * 12, 20 + 3 * Math.sin(f * Math.PI)); }
                }
            },
            WAY, CELL, SAFE: safeSet, VAL, BIG, HOME, LIMIT, options, danger,
        };
    }

    /* ═════════ 🌱 Le mancala à quatre rangées : hus (Namibie), omweso (Ouganda), bao (Zanzibar) ═════════ */
    {
        // Chaque joueur a deux rangées de n trous, en boucle : 0 à n−1 la rangée du bord, de sa gauche à sa droite ; n à 2n−1 la rangée de devant,
        // de sa droite à sa gauche. Semer vers i + 1, c'est tourner dans le sens inverse des aiguilles d'une montre. Devant le trou j (j ≥ n) :
        // le trou 3n−1−j de l'autre joueur, et j−n derrière celui-là.
        const LAPS = 60, TURNS = 200; // une semaille : 60 relances au plus ; une partie : 200 coups au plus
        const sum = L => L.reduce((a, b) => a + b, 0), total = (s, p) => sum(s.b[p]) + s.st[p] + (s.ask?.h && p === s.turn ? s.ask.h : 0), frontOf = (s, p) => sum(s.b[p].slice(s.n));
        const houseAt = n => 2 * n - 1 - n / 2, twin = s => ({...s, b: [s.b[0].slice(), s.b[1].slice()], st: s.st.slice(), home: s.home.slice(), ask: s.ask ? {...s.ask} : null, ends: s.ends.slice()});
        /** la maison du bao (le trou carré) garde ses droits tant qu'on ne l'a ni semée ni prise, avec six graines au moins */
        const house = (s, p) => (s.v === 'bao' && s.home[p] && s.b[p][houseAt(s.n)] >= 6 ? houseAt(s.n) : -1);
        /** les quatre trous d'où l'omweso permet de semer à rebours, si l'on prend tout de suite */
        const backs = (s, i) => (s.dir > 0 ? [0, 1, 2 * s.n - 1, 2 * s.n - 2] : [s.n - 1, s.n - 2, s.n, s.n + 1]).includes(i);
        /** h graines semées depuis le trou i (déjà vidé), sens d : prennent-elles à la dernière ? */
        const strikes = (s, i, h, d) => { const N = 2 * s.n; if (h < 1 || h >= N) return false; const p = s.turn, j = (i + d * h + N * 2) % N; return j >= s.n && s.b[p][j] > 0 && s.b[1 - p][3 * s.n - 1 - j] > 0 && (s.v !== 'omweso' || s.b[1 - p][j - s.n] > 0); };
        /** les trous de devant où une graine posée prend (bao) : [trou, sens…] ; au bord, on repart du bout le plus proche */
        const kimbi = (n, j) => (j <= n + 1 ? 1 : j >= 2 * n - 2 ? -1 : 0);
        /**
         * une semaille : h graines, du trou f (exclu), dans le sens d, jusqu'au trou vide, à une question ou à la limite.
         * L : {f, h, d, o (le trou d'où part ce tour : l'omweso y revient après une prise), l (poignées déjà semées), tk (bao : sans prise)}
         * rec reçoit chaque geste : ['s', trou] une graine tombe · ['p', trou, n] on ramasse · ['c', trou, n, repart] on prend en face de ce trou et la main
         * repart de « repart » · ['k', trou] une graine tirée du bol · ['d', trou, n] on pose tout · ['b'] tout va dans les bols
         */
        function sow(s, L, rec) {
            const n = s.n, N = 2 * n, p = s.turn, a = s.b[p], o = s.b[1 - p], bao = s.v === 'bao', om = s.v === 'omweso'; let {f: j, h, d, o: from, l, tk} = L;
            for (;;) {
                while (h > 0) { j = (j + d + N) % N; a[j]++; h--; if (rec) rec.push(['s', j]); }
                if (a[j] < 2) return 'vide'; if (++l > LAPS) return 'limite';
                const x = 3 * n - 1 - j, y = j - n;
                if (j >= n && o[x] > 0 && (bao ? !tk : !om || o[y] > 0)) { // une prise : le trou d'en face, et celui de derrière (sauf au bao)
                    h = o[x]; o[x] = 0; if (!bao) { h += o[y]; o[y] = 0; } s.got += h; let r = j;
                    if (bao) { if (x === houseAt(n)) s.home[1 - p] = false; d = kimbi(n, j) || d; r = d > 0 ? n : N - 1; } else if (om) r = from; // bao : on repart d'un bout de sa rangée ; omweso : du trou d'où ce tour est parti
                    if (rec) rec.push(['c', j, h, r]);
                    if (om) { if (y === 0) s.ends[0] = true; if (y === n - 1) s.ends[1] = true; if (s.ends[0] && s.ends[1]) { a[r] += h; if (rec) rec.push(['d', r, h]); return 'tetes'; } d = s.dir; }
                    j = bao ? r - d : r;
                } else {
                    if (bao) { if (j === house(s, p)) { if (tk) return 'maison'; s.ask = {k: 'maison', f: j, d, l}; return 'question'; } if (j === houseAt(n)) s.home[p] = false; }
                    h = a[j]; a[j] = 0; from = j; if (om) d = s.dir; if (rec) rec.push(['p', j, h]);
                }
                if (om && backs(s, j) && strikes(s, j, h, -d)) { s.ask = {k: 'retour', f: j, h, d, l}; return 'question'; }
            }
        }
        /** les coups permis */
        function moves(s) {
            if (s.over) return []; if (s.ask) return [{q: 1}, {q: 0}];
            const n = s.n, N = 2 * n, p = s.turn, a = s.b[p], o = s.b[1 - p], out = [];
            if (s.v !== 'bao') { for (let i = 0; i < N; i++) if (a[i] > 1) { out.push({i, d: s.dir}); if (s.v === 'omweso' && backs(s, i) && strikes(s, i, a[i], -s.dir)) out.push({i, d: -s.dir}); } return out; }
            const only = i => a.every((z, j) => j < n || j === i || !z), both = i => (only(i) && i === n ? [1] : only(i) && i === N - 1 ? [-1] : [1, -1]); // seul trou plein de devant, au bout : on sème vers le milieu, jamais hors de la rangée
            if (s.st[p] > 0) { // 1re partie : on pose une graine dans un trou plein de devant
                for (let i = n; i < N; i++) if (a[i] > 0 && o[3 * n - 1 - i] > 0) for (const d of kimbi(n, i) ? [kimbi(n, i)] : [1, -1]) out.push({i, d, c: 1});
                if (out.length) return out; const m = house(s, p);
                for (let i = n; i < N; i++) if (a[i] > 0 && (i !== m || only(i))) for (const d of both(i)) out.push({i, d});
                return out;
            }
            for (let i = 0; i < N; i++) if (a[i] > 1 && a[i] < N) for (const d of [1, -1]) if (strikes(s, i, a[i], d)) out.push({i, d, c: 1});
            if (out.length) return out;
            for (const [u, w] of [[n, N], [0, n]]) { for (let i = u; i < w; i++) if (a[i] > 1) for (const d of both(i)) out.push({i, d}); if (out.length) return out; }
            return out;
        }
        /** joue m ; rend la raison de l'arrêt */
        function act(s, m, rec) {
            const n = s.n, N = 2 * n, p = s.turn, a = s.b[p], o = s.b[1 - p]; let why = '';
            if (s.ask) {
                const {k, f, h, d, l} = s.ask; s.ask = null;
                if (k === 'maison') { if (!m.q) why = 'maison'; else { s.home[p] = false; const z = a[f]; a[f] = 0; if (rec) rec.push(['p', f, z]); why = sow(s, {f, h: z, d, o: f, l}, rec); } }
                else why = sow(s, {f, h, d: m.q ? -d : d, o: f, l}, rec);
            } else {
                s.got = 0; s.ends = [false, false]; const {i, d} = m;
                if (s.v === 'bao' && s.st[p] > 0) {
                    const m0 = house(s, p); s.st[p]--; a[i]++; if (rec) rec.push(['k', i]);
                    if (m.c) { const x = 3 * n - 1 - i, h = o[x]; if (x === houseAt(n)) s.home[1 - p] = false; o[x] = 0; s.got = h; if (rec) rec.push(['c', i, h, d > 0 ? n : N - 1]); why = sow(s, {f: d > 0 ? n - 1 : N, h, d, o: i, l: 1}, rec); }
                    else { const h = i === m0 ? 2 : a[i]; if (i !== m0 && i === houseAt(n)) s.home[p] = false; a[i] -= h; if (rec) rec.push(['p', i, h]); why = sow(s, {f: i, h, d, o: i, l: 1, tk: 1}, rec); }
                } else { const h = a[i]; a[i] = 0; if (s.v === 'bao' && i === houseAt(n)) s.home[p] = false; if (rec) rec.push(['p', i, h]); why = sow(s, {f: i, h, d, o: i, l: 1, tk: s.v === 'bao' && !m.c ? 1 : 0}, rec); }
            }
            if (why === 'question') return why; s.k++;
            if (why === 'tetes') { s.over = true; s.win = p; s.why = 'tetes'; return why; }
            if (s.v === 'bao') { const e = [frontOf(s, 1 - p), frontOf(s, p)]; if (!e[0] || !e[1]) { s.over = true; s.win = e[0] ? 1 - p : p; s.why = 'devant'; return why; } }
            s.turn = 1 - p; if (!moves(s).length) { s.over = true; s.win = p; s.why = total(s, 1 - p) ? 'bloque' : 'tout'; return why; }
            if (s.k >= TURNS) { const x = total(s, 0), y = total(s, 1); s.over = true; s.win = x === y ? -1 : x > y ? 0 : 1; s.why = 'duree'; }
            return why;
        }
        /* ── l'ordinateur : il essaie les coups, puis les réponses, de plus en plus loin, dans le temps donné ── */
        function worth(s, me) { // l'avantage du joueur me
            if (s.over) return s.win === me ? 9000 - s.k : s.win < 0 ? 0 : -9000 + s.k;
            const n = s.n, A = s.b[me], B = s.b[1 - me]; let v = total(s, me) - total(s, 1 - me);
            if (s.v === 'bao') { let fa = 0, fb = 0; for (let i = n; i < 2 * n; i++) { if (A[i]) fa++; if (B[i]) fb++; } v += 1.6 * (fa - fb) + (house(s, me) >= 0 ? 4 : 0) - (house(s, 1 - me) >= 0 ? 4 : 0) + .5 * (frontOf(s, me) - frontOf(s, 1 - me)); }
            else { let x = 0, y = 0; for (let i = 0; i < 2 * n; i++) { if (A[i] > 1) x++; if (B[i] > 1) y++; } v += .7 * (x - y); }
            return v;
        }
        /** o : {level, rand, ms, depth} */
        function think(s, o) {
            const M = moves(s); if (M.length < 2) return M[0]; const me = s.turn, rand = o.rand || Math.random, level = o.level;
            const list = M.map(m => { const t = twin(s); act(t, m); return {m, t, v: worth(t, me) + (t.turn === me && !t.over ? 3 : 0) + rand() * .01}; }).sort((a, b) => b.v - a.v);
            if (level === 'facile') return rand() < .6 ? M[Math.floor(rand() * M.length)] : list[Math.floor(rand() * Math.min(3, list.length))].m;
            const t0 = Date.now(), ms = o.ms || (level === 'moyen' ? 250 : 500), deep = o.depth || (level === 'moyen' ? 2 : 14); let nodes = 0, stop = false, best = list[0].m;
            const search = (t, d, al, be) => {
                if (t.over || d <= 0 && !t.ask) return worth(t, me); if ((++nodes & 63) === 0 && Date.now() - t0 > ms) { stop = true; return 0; }
                const max = t.turn === me, L = moves(t).map(m => { const u = twin(t); act(u, m); return [d > 1 ? worth(u, me) : 0, u]; }); if (d > 1) L.sort((a, b) => (max ? b[0] - a[0] : a[0] - b[0])); let w = max ? -Infinity : Infinity;
                for (const [, u] of L) { const v = search(u, u.ask ? d : d - 1, al, be); if (stop) return 0; if (max) { if (v > w) w = v; if (w > al) al = w; } else { if (v < w) w = v; if (w < be) be = w; } if (al >= be) break; }
                return w;
            };
            for (let d = 1; d <= deep; d++) {
                let al = -Infinity, top = null; for (const x of list) { const w = search(x.t, x.t.ask ? d : d - 1, al, Infinity) + (level === 'moyen' ? rand() * 1.5 : 0); if (stop) break; x.v = w; if (w > al) { al = w; top = x; } }
                if (top) best = top.m; if (stop || al > 8000 || al < -8000) break; list.sort((a, b) => b.v - a.v);
            }
            return best;
        }

        /** les graines d'un joueur au départ */
        function setup(v, n, dir) {
            const a = Array(2 * n).fill(0), m = houseAt(n);
            if (v === 'omweso') for (let i = 0; i < n; i++) a[i] = 4; else if (v === 'bao') { a[m] = 6; a[m - 1] = a[m - 2] = 2; } else for (let i = 0; i < n; i++) { a[i] = 2; if (i < n / 2) a[dir > 0 ? n + i : 2 * n - 1 - i] = 2; }
            return a;
        }

        /* ── le plateau ── */
        const W = 1000, TOP = 130, BX = 28, BW = 944, PX = 24, PY = 22, GAP = 30, GEO = {};
        for (const n of [6, 8, 12]) { const cw = (BW - 2 * PX) / n, rh = {6: 122, 8: 112, 12: 86}[n], r = Math.min(cw, rh) * .435; GEO[n] = {cw, rh, r, sr: Math.round(r * 2.4) / 10, H: 2 * TOP + 4 * rh + GAP + 2 * PY}; }
        const spot = (n, p, i) => { const k = i < n ? i : 2 * n - 1 - i; return [p ? n - 1 - k : k, p ? (i < n ? 0 : 1) : i < n ? 3 : 2]; }; // [colonne, ligne] sur l'écran ; le 2e joueur est assis en haut
        const XY = (n, p, i) => { const [col, row] = spot(n, p, i), G = GEO[n]; return [BX + PX + (col + .5) * G.cw, TOP + PY + (row + .5) * G.rh + (row > 1 ? GAP : 0)]; };
        const holeName = (s, i, p = s.turn) => { const [col, row] = spot(s.n, p, i); return String.fromCharCode(65 + col) + (4 - row); };
        const tag = (n, p) => [p ? W - 28 - 610 : 28, p ? 18 : GEO[n].H - 18 - 94, 610, 94], bowlAt = (n, p) => [p ? 94 : W - 94, p ? 65 : GEO[n].H - 65], BOWL = 52;
        /** la place de la graine k dans un trou de rayon R : toujours la même, quel que soit leur nombre (une graine de plus ne fait pas bouger les autres) */
        function place(k, R, sr, w) {
            let lay = 0, cap = Math.max(3, Math.floor(((R - sr) / sr) ** 2)); while (k >= cap && lay < 9) { k -= cap; cap = Math.max(3, Math.round(cap * .72)); lay++; }
            const a = (k + lay * .6) * 2.39996 + w * 1.7, d = Math.min(R - sr, sr * 1.02 * Math.sqrt(k + (k ? .55 : .2))); return [Math.cos(a) * d - lay * sr * .08, Math.sin(a) * d - lay * sr * .24];
        }
        /** une graine, à plat : ronde (g), haricot (h), caillou (c) ou coquillage (k) ; son sens change d'une graine à l'autre */
        function seed(g, D, st, i, x, y, z = 1) {
            const {kind, col, sr} = st, C = D.C, q = sr * z, rot = i * 2.1 + .4; if (kind === 'k') { g.save(); D.cauri(g, x, y, q * 1.05, rot, i % 3 !== 1); g.restore(); return; }
            g.save(); g.translate(x, y); g.rotate(rot); g.beginPath();
            if (kind === 'h') { g.scale(q, q); g.moveTo(-1.02, .05); g.bezierCurveTo(-1.04, -.62, -.5, -.8, 0, -.74); g.bezierCurveTo(.55, -.68, 1.04, -.6, 1.02, .06); g.bezierCurveTo(1.0, .56, .55, .64, .3, .4); g.bezierCurveTo(.12, .25, -.12, .25, -.3, .4); g.bezierCurveTo(-.55, .64, -1.0, .54, -1.02, .05); g.scale(1 / q, 1 / q); }
            else if (kind === 'c') for (let j = 0; j < 6; j++) { const w = j * Math.PI / 3 + (i % 3) * .3, r = q * (.82 + .18 * ((i * 7 + j * 5) % 4) / 3); if (j) g.lineTo(Math.cos(w) * r, Math.sin(w) * r * .9); else g.moveTo(Math.cos(w) * r, Math.sin(w) * r * .9); } else g.arc(0, 0, q * .92, 0, 7);
            g.closePath(); g.fillStyle = col || C.ink; g.fill(); g.strokeStyle = col ? C.line : C.paper; g.lineWidth = Math.max(1.4, q * .16); g.stroke(); g.restore();
        }
        const bowlSr = (G, m) => Math.min(G.sr, m <= 26 ? 10 : m <= 34 ? 9 : m <= 45 ? 8 : m <= 62 ? 7 : 6);
        const pick = (w, k) => (w * 7 + k * 5 + (w * k) % 11) % 12;
        /** pose la graine k (du tas w) en x, y ; z : un peu plus grande quand elle est en l'air */
        const put = (g, D, st, w, k, x, y, z = 1) => seed(g, D, st, pick(w, k), x, y, z);
        const heap = (g, D, st, w, m, x, y, R) => { for (let k = 0; k < m; k++) { const [a, b] = place(k, R, st.sr, w); put(g, D, st, w, k, x + a, y + b); } };

        /** le plateau : deux moitiés (celle d'en face est grisée), des trous cernés de noir, un gros trait entre les deux camps ; et les deux bols */
        function ground(g, c, v, s) {
            const {D} = v, C = D.C, n = s.n, G = GEO[n], H = G.H, BH = H - 2 * TOP, noir = c.board === 'noir', bleu = c.board === 'bleu', face = noir ? '#080808' : bleu ? C.pale : C.paper, far = noir ? D.mixColor('#080808', '#ffffff', .13) : bleu ? C.paper : C.soft, trait = noir ? '#ffffff' : C.line, my = TOP + BH / 2;
            D.box(g, BX, TOP, BW, BH, {fill: face, lw: 6, shadow: 12}); g.fillStyle = far; g.fillRect(BX + 3 * C.k, TOP + 3 * C.k, BW - 6 * C.k, BH / 2 - 3 * C.k); if (c.fill && c.fill !== 'uni') D.motif(g, null, c.fill, [BX + 3, TOP + 3, BW - 6, BH - 6], {color: noir ? D.mixColor('#080808', '#ffffff', .24) : C.mid, step: 16, lw: 1.6});
            D.line(g, [[BX, my], [BX + BW, my]], {w: 6, color: trait});
            // le sens des semailles : une pointe à chaque bout des deux rangées (au bao, on choisit)
            if (s.v !== 'bao') for (const p of [0, 1]) for (const e of [0, 1]) { const [x0, y0] = XY(n, p, e ? n - 1 : 0), [, y1] = XY(n, p, e ? n : 2 * n - 1), y = (y0 + y1) / 2, x = x0 > W / 2 ? BX + BW - 17 : BX + 17, up = (y1 > y0 ? 1 : -1) * (e ? 1 : -1) * s.dir; g.fillStyle = trait; D.poly(g, [[x - 9, y - up * 8], [x + 9, y - up * 8], [x, y + up * 9]]); g.fill(); }
            for (const p of [0, 1]) {
                for (let i = 0; i < 2 * n; i++) { const [x, y] = XY(n, p, i), m = s.v === 'bao' && i === houseAt(n), sq = m || c.hole === 'carre', r = G.r; D.outline(g, q => (sq ? q.rect(x - r * .93, y - r * .93, r * 1.86, r * 1.86) : q.arc(x, y, r, 0, 7)), {fill: C.paper, lw: m ? 7 : 4, line: trait}); }
                const [bx, by] = bowlAt(n, p); D.outline(g, q => q.arc(bx, by, BOWL, 0, 7), {fill: C.paper, lw: 5, shadow: 6});
            }
        }

        /* ── les gestes, l'un après l'autre ── */
        const BEAT = {s: 165, p: 240, c: 640, k: 430, d: 320, b: 1800};
        /** quand finit chaque geste (de 0 à 1) : la main accélère de poignée en poignée, et une semaille dure 8 secondes au plus */
        function beats(rec) {
            let t = 0, lap = 0; const L = rec.map(([k]) => { if (k === 'p' || k === 'c') lap++; return k === 'b' ? 0 : BEAT[k] * Math.max(.3, 1.06 - .06 * lap); }), run = L.reduce((a, b) => a + b, 0), f = run > 8000 ? 8000 / run : 1, end = rec.some(e => e[0] === 'b') ? BEAT.b : 0, ms = run * f + end;
            return {ms, tl: L.map((x, i) => { t += rec[i][0] === 'b' ? end : x * f; return t / ms; })};
        }
        /** l'état des trous, des bols et de la main au moment t */
        function film(prev, {rec, tl, p}, t) {
            const n = prev.n, b = prev.b.map(x => x.slice()), st = prev.st.slice(); let hand = prev.ask?.h || 0, at = prev.ask?.f ?? 0, i = 0, was = null;
            for (; i < rec.length && tl[i] <= t; i++) {
                const [k, j, h, r] = was = rec[i];
                if (k === 's') { b[p][j]++; hand--; at = j; } else if (k === 'p') { b[p][j] -= h; hand = h; at = j; } else if (k === 'c') { b[1 - p][3 * n - 1 - j] = 0; if (prev.v !== 'bao') b[1 - p][j - n] = 0; hand = h; at = r; } else if (k === 'k') { st[p]--; b[p][j]++; at = j; } else if (k === 'd') { b[p][j] += h; hand = 0; at = j; }
            }
            const now = rec[i] || null, t0 = i ? tl[i - 1] : 0; return {b, st, hand, at, was, now, u: now ? clamp((t - t0) / Math.max(1e-6, tl[i] - t0), 0, 1) : 1};
        }

        API.mancala4 = {
            seed, // une graine seule : la vignette des réglages
            size: c => [W, GEO[[6, 12].includes(Number(c.cols)) ? Number(c.cols) : 8].H],
            create(c, X) {
                const v = ['omweso', 'bao'].includes(c.variant) ? c.variant : 'hus', n = [6, 12].includes(Number(c.cols)) ? Number(c.cols) : 8, dir = v !== 'bao' && c.dir === 'montre' ? -1 : 1, bao = v === 'bao', hand = bao ? 4 * n - 10 : 0;
                return {v, n, dir, b: [setup(v, n, dir), setup(v, n, dir)], st: [hand, hand], home: [bao, bao], turn: 0, ask: null, got: 0, ends: [false, false], k: 0, lm: null, over: false, win: -1, why: ''};
            },
            legal: moves,
            play(s, m, c) {
                const p = s.turn, a = s.ask ? s.ask.f : m.i, rec = [], why = act(s, m, rec), L = rec.filter(e => e[0] === 's' || e[0] === 'd'), who = nameOf(c, p); s.lm = {p, a, e: L.length ? L[L.length - 1][1] : a}; if (s.over) rec.push(['b']);
                const info = {rec, p, snd: s.got ? 'prise' : 'pose'}; if (rec.length) { const {tl, ms} = beats(rec); info.tl = tl; info.anim = {ms}; }
                if (why === 'question' || s.over) info.say = null; else if (why === 'limite') info.say = ['{n} poignées de suite : la semaille s’arrête là.', {n: LAPS}]; else if (why === 'maison') info.say = ['{name} s’arrête dans sa maison.', {name: who}]; else if (s.got) info.say = s.got > 1 ? ['{name} prend {n} graines.', {name: who, n: s.got}] : ['{name} prend une graine.', {name: who}];
                return info;
            },
            ai: (s, c, level, X) => think(s, {level, rand: X.rand}),
            hint: (s, c, X) => think(s, {level: 'difficile', rand: X.rand}),
            result(s, c) {
                const pts = [total(s, 0), total(s, 1)], w = s.win, v = {a: nameOf(c, w < 0 ? 0 : w), b: nameOf(c, w < 0 ? 1 : 1 - w), n: pts[w < 0 ? 0 : w]};
                return {win: w < 0 ? [] : [w], draw: w < 0, pts, text: w < 0 ? ['Après {n} coups, chacun a autant de graines : égalité.', {n: TURNS}] : s.why === 'tetes' ? ['{a} a pris aux deux bouts du plateau dans le même coup : partie gagnée !', v] : s.why === 'devant' ? ['La rangée de devant de {b} est vide : {a} gagne, avec {n} graines.', v] : s.why === 'tout' ? ['{a} a pris toutes les graines : partie gagnée !', v] : s.why === 'duree' ? ['Après {n} coups, {a} a le plus de graines : partie gagnée !', {...v, n: TURNS}] : ['{b} n’a plus un seul trou à semer : {a} gagne, avec {n} graines.', v]};
            },
            score: (s, c, p) => total(s, p),
            status(s, c, names) {
                if (s.over) return this.result(s, c).text; const v = {name: names[s.turn]}; if (s.ask) return s.ask.k === 'maison' ? ['À {name} de choisir : s’arrêter dans sa maison, ou la semer en entier.', v] : ['À {name} de choisir : semer à rebours pour prendre, ou continuer.', v];
                return s.st[s.turn] ? (moves(s)[0]?.c ? ['À {name} de poser une graine : une prise est possible, elle est obligatoire.', v] : ['À {name} de poser une graine, puis de semer.', v]) : ['À {name} de semer.', v];
            },
            tell(s, m) {
                if (s.ask) return s.ask.k === 'maison' ? (m.q ? ['sème toute sa maison'] : ['s’arrête dans sa maison']) : m.q ? ['sème à rebours pour prendre'] : ['continue à semer'];
                const t = twin(s), p = s.turn, n = s.n, i = m.i; act(t, m); const v = {h: holeName(s, i), n: s.b[p][i], k: t.got, b: holeName(s, s.st[p] && m.c ? (m.d > 0 ? n : 2 * n - 1) : (i + m.d + 2 * n) % (2 * n))};
                if (s.st[p]) return m.c ? ['pose une graine en {h} et en prend {k}, à semer depuis {b}', v] : ['pose une graine en {h}, puis sème vers {b}', v];
                if (s.v === 'bao') return m.c ? ['sème les {n} graines de {h} vers {b} et en prend {k}', v] : ['sème les {n} graines de {h} vers {b}', v];
                return m.d !== s.dir ? ['sème à rebours les {n} graines de {h} et en prend {k}', v] : t.got ? ['sème les {n} graines de {h} et en prend {k}', v] : ['sème les {n} graines de {h}', v];
            },
            points(s, c, sel) {
                if (s.over) return []; const n = s.n, N = 2 * n, p = s.turn, G = GEO[n], out = [], pt = (i, o) => { const [x, y] = XY(n, p, i); out.push({x, y, r: G.r, ...o}); }, way = (i, j) => { const [x, y] = XY(n, p, (i + N) % N), [X, Y] = XY(n, p, (j + N) % N); return Math.atan2(Y - y, X - x); }; // way : la flèche, vers où l'on sème
                if (s.ask) {
                    const {k, f, d} = s.ask; if (k === 'maison') { pt(f, {id: 'maison', k: 'pick', label: 'Semer toute la maison'}); out.push({id: 'non', k: 'btn', main: true, label: 'S’arrêter dans la maison'}, {id: 'oui', k: 'btn', label: 'Semer toute la maison'}); return out; }
                    pt((f - d + N) % N, {id: 'rebours', k: 'take', a: way(f, f - d), label: 'Semer à rebours et prendre'}); pt((f + d + N) % N, {id: 'suite', k: 'go', a: way(f, f + d), label: 'Continuer dans le même sens'}); out.push({id: 'oui', k: 'btn', main: true, label: 'Semer à rebours et prendre'}, {id: 'non', k: 'btn', label: 'Continuer dans le même sens'}); return out;
                }
                const M = moves(s), at = /^h(\d+)$/.exec(sel || ''), open = at ? M.filter(m => m.i === Number(at[1])) : [], busy = new Set(), hand = s.st[p] > 0;
                for (const m of open) { const j = hand && m.c ? (m.d > 0 ? n : N - 1) : (m.i + m.d + N) % N, v = {b: holeName(s, j)}; busy.add(j); pt(j, {id: `d${m.d}`, k: 'go', a: hand && m.c ? way(j, j + m.d) : way(m.i, j), label: hand && m.c ? ['Semer la prise depuis {b}', v] : s.v === 'omweso' && m.d !== s.dir ? ['Semer à rebours vers {b} et prendre', v] : ['Semer vers {b}', v]}); }
                for (const i of new Set(M.map(m => m.i))) {
                    if (busy.has(i)) continue; const on = open.length && i === open[0].i, v = {h: holeName(s, i), n: s.b[p][i]}; // un bout de rangée peut être à la fois le trou choisi et l'endroit d'où l'on sème : la flèche d'abord
                    pt(i, {id: `h${i}`, k: on ? 'sel' : 'pick', label: on ? ['Trou {h} : en choisir un autre', v] : hand ? (M[0].c ? ['Trou {h} : poser une graine et prendre en face', v] : ['Trou {h} : poser une graine', v]) : ['Trou {h} : semer les {n} graines', v]});
                }
                return out;
            },
            tap(s, c, id, sel) {
                if (s.over) return {}; if (s.ask) return ['oui', 'maison', 'rebours'].includes(id) ? {move: {q: 1}} : ['non', 'suite'].includes(id) ? {move: {q: 0}} : {};
                const M = moves(s), d = /^d(-?1)$/.exec(id), h = /^h(\d+)$/.exec(id), from = /^h(\d+)$/.exec(sel || ''); if (d && from) { const m = M.find(x => x.i === Number(from[1]) && x.d === Number(d[1])); return m ? {move: m} : {sel: null}; }
                const L = h ? M.filter(m => m.i === Number(h[1])) : []; return !L.length ? {say: 'Ce trou ne peut pas être semé.'} : L.length === 1 ? {move: L[0]} : {sel: sel === id ? null : id};
            },
            draw(g, s, c, v) {
                const {D} = v, C = D.C, n = s.n, G = GEO[n], pr = v.print, st = {kind: ['h', 'c', 'k'].includes(c.grain) ? c.grain : 'g', col: c.seedc || '', sr: G.sr}, homes = s.v === 'bao' ? [0, 1].map(q => XY(n, q, houseAt(n))) : [];
                const sq = (x, y) => c.hole === 'carre' || homes.some(z => Math.abs(z[0] - x) + Math.abs(z[1] - y) < 1), ring = ([x, y], col, w, e = 0, dash) => { const r = G.r + e; g.save(); g.strokeStyle = col; g.lineWidth = w * C.k; if (dash) g.setLineDash(dash); g.beginPath(); if (sq(x, y)) g.rect(x - r * .93, y - r * .93, r * 1.86, r * 1.86); else g.arc(x, y, r, 0, 7); g.stroke(); g.restore(); }, tint = ([x, y], col) => { const r = G.r - 2; g.save(); g.fillStyle = col; g.beginPath(); if (sq(x, y)) g.rect(x - r * .93, y - r * .93, r * 1.86, r * 1.86); else g.arc(x, y, r, 0, 7); g.fill(); g.restore(); };
                v.cache(`fond-${n}-${s.v}-${s.dir}`, h => ground(h, c, v, s));
                const mv = v.t < 1 && v.info?.rec && v.prev ? v.info : null, F = mv ? film(v.prev, mv, v.t) : null, p = mv ? mv.p : s.turn, end = s.over && !F, none = Array(2 * n).fill(0), B = F ? F.b : end ? [none, none] : s.b, now = F?.now, u = F?.u ?? 1, e = D.ease(u), grip = m => Math.min(G.r * .86, st.sr * (1.5 + Math.sqrt(m))); // grip : la largeur d'une poignée
                const gone = now?.[0] !== 'c' ? [] : s.v === 'bao' ? [3 * n - 1 - now[1]] : [3 * n - 1 - now[1], now[1] - n], pour = now?.[0] === 'b'; // les trous qu'on prend ; le moment où tout va dans les bols
                // la carte et le bol de chaque joueur
                for (const q of [0, 1]) {
                    const [x, y, w, h] = tag(n, q), on = !pr && (end ? s.win === q : p === q), who = v.people[q]?.id ? v.people[q] : null, [bx, by] = bowlAt(n, q), first = who ? String(who.first || who.name || '').trim().split(/\s+/)[0] : '';
                    const inBowl = end || pour ? 0 : (F ? F.st : s.st)[q], all = F ? B[q].reduce((a, b) => a + b, 0) + F.st[q] + (q === p ? F.hand : 0) : total(s, q);
                    D.plate(g, x, y, w, h, {on, color: v.colors[q] || C.blue, person: who, sign: v.sign ? q + 1 : 0, name: v.names[q] || String(q + 1), sub: first ? (who.job ? v.T('Le bol de {name}, {job}', {name: first, job: who.job}) : v.T('Le bol de {name}', {name: first})) : '', value: all, unit: v.T('Graines'), vw: 110, k: c.big ? 1.12 : 1});
                    heap(g, D, {...st, sr: bowlSr(G, end || pour ? total(s, q) : 4 * n - 10)}, 90 + q, end ? total(s, q) : F ? F.st[q] : s.st[q], bx, by - 2, BOWL - 9);
                    if (inBowl) { const cx = q ? 230 : W - 230; D.txt(g, String(inBowl), cx, by - 12, v.size(40)); D.txt(g, v.T('En main'), cx, by + 24, v.size(17), {c: C.grey, w: 700, m: 150}); }
                }
                // le dernier coup, les trous qu'on prend, ceux qu'on peut jouer
                if (s.lm && !pr && !F && !end) { const {p: q, a, e: z} = s.lm; if (a !== z) ring(XY(n, q, a), C.blue, 4, -8, [7, 7]); tint(XY(n, q, z), C.pale); }
                if (now && !pour) tint(XY(n, p, now[1]), C.pale); for (const j of gone) ring(XY(n, 1 - p, j), C.bad, 8);
                const can = new Map(); for (const z of v.pts) if (['pick', 'sel', 'take'].includes(z.k)) { can.set(`${Math.round(z.x)},${Math.round(z.y)}`, z.k); if (z.k === 'sel') tint([z.x, z.y], C.pale); ring([z.x, z.y], z.k === 'take' ? C.bad : C.blue, z.k === 'pick' ? 6 : 10); }
                // les graines, puis leur nombre
                const drop = F && now && F.was?.[0] === 's' && u < .7 ? F.was[1] : -1, taken = now?.[0] === 'p' ? now[1] : -1, count = [];
                if (!pour) for (const q of [0, 1]) for (let i = 0; i < 2 * n; i++) {
                    let m = B[q][i]; const [x, y] = XY(n, q, i), w = q * 31 + i; if (q === p && i === taken) m -= now[2]; if (q !== p && gone.includes(i)) m = 0; const fall = q === p && i === drop && m > 0; heap(g, D, st, w, fall ? m - 1 : m, x, y, G.r - 5);
                    if (fall) { const [a, b] = place(m - 1, G.r - 5, st.sr, w), k = 1 - u / .7; put(g, D, st, w, m - 1, x + a, y + b - 26 * k, 1 + .3 * k); } if (m && c.nums) count.push([m, x, y]);
                }
                for (const z of v.pts) if (z.a != null) { const r = G.r * .42; g.save(); g.translate(z.x, z.y); D.box(g, -r, -r, 2 * r, 2 * r, {fill: z.k === 'take' ? C.bad : C.blue, lw: 3}); g.rotate(z.a); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(r * .62, 0); g.lineTo(-r * .34, -r * .56); g.lineTo(-r * .34, r * .56); g.closePath(); g.fill(); g.restore(); }
                if (v.hint && !F && !s.over) { const q = v.hint, k = s.ask, j = !k ? q.i : k.k === 'maison' ? k.f : (k.f + (q.q ? -k.d : k.d) + 2 * n) % (2 * n), at = i => { const [x, y] = XY(n, p, i); D.mark(g, x, y, G.r * .92, 'hint'); }; if (k?.k !== 'maison' || q.q) at(j); if (!k && moves(s).filter(m => m.i === q.i).length > 1) at(s.st[p] && q.c ? (q.d > 0 ? n : 2 * n - 1) : (q.i + q.d + 2 * n) % (2 * n)); }
                for (const [m, x, y] of count) { const k = can.get(`${Math.round(x)},${Math.round(y)}`), dx = G.r * .78, f = k ? (k === 'take' ? C.bad : C.blue) : C.paper; D.tag(g, String(m), x + dx, y - dx, v.size(n === 12 ? 16 : 20), {fill: f, lw: 2.5}); }
                // la main : les graines ramassées, en l'air
                const fist = (m, x, y, up = 1) => { if (m < 1) return; const R = grip(m); for (let k = 0; k < m; k++) { const [a, b] = place(k, R, st.sr, 77); put(g, D, st, 77, k, x + a, y + b - 16 * up, 1 + .12 * up); } if (c.nums) D.tag(g, String(m), x + R * .5 + 20, y + R * .5 + 4, v.size(22), {fill: C.blue}); };
                if (!F && s.ask?.h) fist(s.ask.h, ...XY(n, p, s.ask.f));
                if (!F || !now) return; const [kind, j, h, r] = now, [ax, ay] = XY(n, p, F.at);
                if (kind === 's') { const [x, y] = XY(n, p, j); fist(F.hand, ax + (x - ax) * e, ay + (y - ay) * e); }
                else if (kind === 'd') fist(h, ax, ay, 1 - e);
                else if (kind === 'p') { const [x, y] = XY(n, p, j), R = grip(h), w = p * 31 + j; for (let q = 0; q < h; q++) { const [a, b] = place(q, G.r - 5, st.sr, w), [a2, b2] = place(q, R, st.sr, 77); put(g, D, st, e < .5 ? w : 77, q, x + a + (a2 - a) * e, y + b + (b2 - 16 - b) * e, 1 + .12 * e); } }
                else if (kind === 'c') { // tout ce qui est en face vole vers la main
                    const o = 1 - p, R = grip(h), [x, y] = XY(n, p, r); let q = 0; for (const i of gone) { const [X0, Y0] = XY(n, o, i), w = o * 31 + i; for (let k = 0; k < B[o][i]; k++, q++) { const [a, b] = place(k, G.r - 5, st.sr, w), [a2, b2] = place(q, R, st.sr, 77), z = clamp((u - .18 - q * .012) / .7, 0, 1), f = D.ease(z); put(g, D, st, z < .5 ? w : 77, z < .5 ? k : q, X0 + a + (x + a2 - X0 - a) * f, Y0 + b + (y + b2 - 16 - Y0 - b) * f - Math.sin(z * Math.PI) * 46, 1 + .12 * f + .2 * Math.sin(z * Math.PI)); } }
                } else if (kind === 'k') { const [bx, by] = bowlAt(n, p), [x, y] = XY(n, p, j); put(g, D, st, p * 31 + j, B[p][j], bx + (x - bx) * e, by + (y - by) * e - Math.sin(e * Math.PI) * 60, 1 + .25 * Math.sin(e * Math.PI)); }
                else if (kind === 'b') for (const q of [0, 1]) { const [bx, by] = bowlAt(n, q), sr = bowlSr(G, total(s, q)); let i = F.st[q]; for (let z = 0; z < 2 * n; z++) { const [x, y] = XY(n, q, z), w = q * 31 + z; for (let k = 0; k < B[q][z]; k++, i++) { const [a, b] = place(k, G.r - 5, st.sr, w), [a2, b2] = place(i, BOWL - 9, sr, 90 + q), f0 = clamp((u - .3 - z / (2 * n) * .3) / .38, 0, 1), f = D.ease(f0); put(g, D, st, f < .5 ? w : 90 + q, f < .5 ? k : i, x + a + (bx + a2 - x - a) * f, y + b + (by - 2 + b2 - y - b) * f - Math.sin(f0 * Math.PI) * 70, 1 + (sr / G.sr - 1) * f); } } }
            },
            moves, act, think, sow, total, worth, twin, houseAt, house, holeName, LAPS, TURNS,
        };
    }

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
