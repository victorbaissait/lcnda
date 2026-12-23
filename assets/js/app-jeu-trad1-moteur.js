/* LCNDA — 🎲 Jeux traditionnels, 1er lot : des plateaux du monde (les moteurs et les dessins ; les réglages et les règles sont dans app-jeu-trad1.js).
 * Chargé à la première partie (groupe « jeux-trad1 » de app-a-la-demande.js). Sans écran : essayé dans Node (tests/test-jeux-trad1.js).
 * Ce que chaque moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD1 = {surakarta, konane, lievre, sable}
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, RE = root.LCNDA_P5_RECHERCHE || (node ? require('./app-jeu-plateau5-recherche.js') : null);
    const API = {};
    /** le nom d'un point : colonne en lettre, ligne en chiffre (A1 en bas à gauche) */
    const spot = (i, n, h = n) => `${String.fromCharCode(65 + (i % n))}${h - Math.floor(i / n)}`;

    /* ═════════ 🐚 Surakarta : des boucles aux quatre coins ; on ne prend qu'en passant par une boucle ═════════ */
    {
        const CIRC = {}; // n → les deux circuits (chacun : 4 lignes de n points, à la suite)
        const circuits = n => CIRC[n] || (CIRC[n] = [1, 2].map(a => { const b = n - 1 - a, o = []; for (let i = 0; i < n; i++) o.push(a * n + i); for (let i = 0; i < n; i++) o.push(i * n + b); for (let i = n - 1; i >= 0; i--) o.push(b * n + i); for (let i = n - 1; i >= 0; i--) o.push(i * n + a); return o; }));
        const VAL = {}; const value = n => VAL[n] || (VAL[n] = Array.from({length: n * n}, (_, i) => 3 * circuits(n).reduce((t, C) => t + C.filter(z => z === i).length, 0)));
        /** les prises d'un pion : {f, t, c: 1, q (circuit), d (sens), k (boucles passées)} ; way(m) : le chemin, point par point */
        const caps = (b, n, i, me) => { const out = [], L = 4 * n; circuits(n).forEach((C, q) => { for (let s = 0; s < L; s++) if (C[s] === i) for (const d of [1, -1]) { let p = s, k = 0; for (let j = 0; j < L; j++) { const x = (p + d + L) % L; if (Math.floor(p / n) !== Math.floor(x / n)) k++; p = x; const z = C[p]; if (z === i || b[z] < 0) continue; if (b[z] !== me && k) out.push({f: i, t: z, c: 1, q, d, k, s}); break; } } }); return out; };
        const steps = (b, n, i) => { const out = [], r = Math.floor(i / n), k = i % n; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const R = r + y, K = k + x; if ((x || y) && R >= 0 && R < n && K >= 0 && K < n && b[R * n + K] < 0) out.push({f: i, t: R * n + K}); } return out; };
        /** les coups : d'abord les prises (une seule par arrivée : la plus courte) */
        const legal = s => {
            const C = [], S = []; for (let i = 0; i < s.b.length; i++) if (s.b[i] === s.turn) { const best = new Map(); for (const m of caps(s.b, s.n, i, s.turn)) { const o = best.get(m.t); if (!o || m.k < o.k) best.set(m.t, m); } C.push(...best.values()); S.push(...steps(s.b, s.n, i)); }
            return s.must && C.length ? C : [...C, ...S];
        };
        const count = (b, p) => b.reduce((n, z) => n + (z === p), 0);
        const G = {
            legal, same: (a, b) => a.f === b.f && a.t === b.t, order: m => (m.c ? 100 : 0) + m.t % 3, margin: 120,
            play(s, m) { const o = s.b[m.t], q = s.quiet; s.b[m.t] = s.b[m.f]; s.b[m.f] = -1; s.quiet = m.c ? 0 : q + 1; s.turn = 1 - s.turn; return {o, q}; },
            undo(s, m, u) { s.turn = 1 - s.turn; s.b[m.f] = s.b[m.t]; s.b[m.t] = u.o; s.quiet = u.q; },
            evaluate(s) { const V = value(s.n); let v = 0; for (let i = 0; i < s.b.length; i++) if (s.b[i] >= 0) v += (s.b[i] === s.turn ? 1 : -1) * (100 + V[i]); return v; },
            key: s => s.b.map(z => (z < 0 ? '.' : z)).join('') + s.turn, noisy: s => { const o = []; for (let i = 0; i < s.b.length; i++) if (s.b[i] === s.turn) o.push(...caps(s.b, s.n, i, s.turn)); return o; },
            result: s => { const a = count(s.b, 0), b = count(s.b, 1); return !a ? {winner: 1} : !b ? {winner: 0} : s.quiet >= s.max ? {winner: a === b ? -1 : a > b ? 0 : 1} : null; },
            depth: {facile: 1, moyen: 3, difficile: 5}, ms: {facile: 120, moyen: 500, difficile: 1300},
        };
        const brain = RE ? RE.make(G) : null;
        /* le plateau : n lignes, des boucles de rayon a·S + e, posées à e du bord */
        const geo = c => { const n = c.grid === '7' ? 7 : 6, k = (Number(c.loop) || 0) / 100, S = 776 / (n + 3 + 4 * k), e = k * S, X0 = 500 - (n - 1) * S / 2, Y0 = 450 - (n - 1) * S / 2; return {n, S, e, X0, Y0, XY: i => [X0 + (i % n) * S, Y0 + Math.floor(i / n) * S]}; };
        /** le chemin d'un coup, en points de dessin */
        const path = (m, c) => {
            const g = geo(c), {n, S, e, X0, Y0, XY} = g; if (!m.c) return [XY(m.f), XY(m.t)];
            const C = circuits(n)[m.q], L = 4 * n, r = (m.q + 1) * S + e, far = (n - 1) * S, out = [XY(m.f)]; let p = m.s;
            // après la ligne 0 (haut, vers la droite) : coin haut droit ; puis bas droit ; bas gauche ; haut gauche
            const co = [[X0 + far + e, Y0 - e, 90, -180], [X0 + far + e, Y0 + far + e, 180, -90], [X0 - e, Y0 + far + e, 270, 0], [X0 - e, Y0 - e, 0, 90]];
            for (let j = 0; j < L; j++) {
                const x = (p + m.d + L) % L, a = Math.floor(p / n), b = Math.floor(x / n);
                if (a !== b) { const [cx, cy, A0, A1] = co[m.d > 0 ? a : b], [f, t] = m.d > 0 ? [A0, A1] : [A1, A0]; for (let h = 0; h <= 18; h++) { const w = (f + (t - f) * h / 18) * Math.PI / 180; out.push([cx + Math.cos(w) * r, cy + Math.sin(w) * r]); } }
                p = x; out.push(XY(C[p])); if (C[p] === m.t) break;
            }
            return out;
        };
        /** le plateau : quatre ronds et un carré d'un seul contour ; un trait de couleur par circuit, des ondes au creux des petites boucles */
        function ground(g, c, v) {
            const {D} = v, C = D.C, {n, S, e, X0, Y0} = geo(c), far = (n - 1) * S, R = 2 * S + e + 26, noir = c.board === 'noir', face = noir ? '#080808' : c.board === 'bleu' ? C.pale : C.paper, trait = noir ? '#ffffff' : C.line;
            const co = [[X0 - e, Y0 - e], [X0 + far + e, Y0 - e], [X0 - e, Y0 + far + e], [X0 + far + e, Y0 + far + e]], A = [90, 180, 0, -90].map(w => w * Math.PI / 180);
            D.outline(g, q => { for (const [x, y] of co) { q.moveTo(x + R, y); q.arc(x, y, R, 0, 7); } q.rect(X0 - 26, Y0 - 26, far + 52, far + 52); }, {fill: face, lw: 5, shadow: 12, union: true});
            const c1 = c.two ? c.c1 || (noir ? D.mixColor(C.blue, '#ffffff', .42) : C.blue) : trait, c2 = c.two ? c.c2 || trait : trait, tone = i => { const a = Math.min(i, n - 1 - i); return a === 1 ? c1 : a === 2 ? c2 : trait; };
            co.forEach(([x, y], i) => D.motif(g, () => { g.beginPath(); g.moveTo(x, y); g.arc(x, y, S + e, A[i], A[i] + Math.PI * 1.5); g.closePath(); }, c.fill, [x - S - e, y - S - e, 2 * S + 2 * e, 2 * S + 2 * e], {color: c1, step: c.fill === 'points' ? 15 : 11, lw: 2, cx: x, cy: y}));
            const run = (col, w, draw) => { g.save(); g.strokeStyle = col; g.lineWidth = w * C.k; g.beginPath(); draw(); g.stroke(); g.restore(); };
            for (const wide of [0, 1]) for (let i = 0; i < n; i++) { const a = Math.min(i, n - 1 - i); if ((a === 1 || a === 2) !== !!wide) continue; run(tone(i), wide ? 9 : 4, () => { g.moveTo(X0, Y0 + i * S); g.lineTo(X0 + far, Y0 + i * S); g.moveTo(X0 + i * S, Y0); g.lineTo(X0 + i * S, Y0 + far); }); }
            for (const a of [2, 1]) { const r = a * S + e; co.forEach(([x, y], i) => run(a === 1 ? c1 : c2, 9, () => { g.arc(x, y, r, A[i], A[i] + Math.PI * 1.5); if (e) { const sx = x < 500 ? 1 : -1, sy = y < 450 ? 1 : -1; g.moveTo(x + sx * r, y); g.lineTo(x + sx * r, y + sy * e); g.moveTo(x, y + sy * r); g.lineTo(x + sx * e, y + sy * r); } })); }
            g.save(); g.fillStyle = trait; for (let i = 0; i < n * n; i++) { const [x, y] = [X0 + (i % n) * S, Y0 + Math.floor(i / n) * S]; g.fillRect(x - 7, y - 7, 14, 14); } g.restore();
        }
        API.surakarta = {
            size: () => [1000, 900],
            create(c) { const n = c.grid === '7' ? 7 : 6, b = Array(n * n).fill(-1); for (let i = 0; i < 2 * n; i++) { b[i] = 1; b[n * n - 1 - i] = 0; } return {n, b, turn: 0, quiet: 0, max: Number(c.quiet) || 50, must: !!c.must, over: false, cap: [0, 0]}; },
            legal,
            play(s, m) { if (m.c) s.cap[s.turn]++; G.play(s, m); const r = G.result(s); s.over = !!r || !legal(s).length; return {anim: {ms: m.c ? 650 + 260 * m.k : 260}, snd: m.c ? 'prise' : 'pose'}; },
            ai: (s, c, level, X) => brain.bestMove(copy(s), {level, rand: X.rand}).move,
            result(s) { const a = count(s.b, 0), b = count(s.b, 1), r = G.result(s) || {winner: 1 - s.turn}, w = r.winner, pts = s.cap.slice(); return {win: w < 0 ? [] : [w], draw: w < 0, pts, text: !a || !b ? null : s.quiet >= s.max ? (w < 0 ? ['{n} coups sans prise : égalité, {a} pions partout.', {n: s.max, a}] : ['{n} coups sans prise : le camp qui a le plus de pions gagne, {a} contre {b}.', {n: s.max, a: Math.max(a, b), b: Math.min(a, b)}]) : null}; },
            score: (s, c, p) => count(s.b, p),
            tell: (s, m) => (m.c ? (m.k > 1 ? ['de {a}, prend en {b} par {n} boucles', {a: spot(m.f, s.n), b: spot(m.t, s.n), n: m.k}] : ['de {a}, prend en {b} par une boucle', {a: spot(m.f, s.n), b: spot(m.t, s.n)}]) : ['de {a} à {b}', {a: spot(m.f, s.n), b: spot(m.t, s.n)}]),
            points(s, c, sel) {
                const {XY, S} = geo(c), L = legal(s), out = [], r = S * .42, from = new Set(L.map(m => m.f)), p = (i, k, label) => { const [x, y] = XY(i); out.push({id: String(i), x, y, r, k, label}); };
                if (sel != null) for (const m of L.filter(m => m.f === Number(sel))) p(m.t, c.help ? (m.c ? 'take' : 'go') : 'pick', m.c ? ['Prendre en {b}', {b: spot(m.t, s.n)}] : ['Aller en {b}', {b: spot(m.t, s.n)}]);
                for (const i of from) p(i, i === Number(sel) && sel != null ? 'sel' : 'pick', ['Mon pion en {a}', {a: spot(i, s.n)}]);
                return out;
            },
            tap(s, c, id, sel) { const i = Number(id), L = legal(s); if (s.b[i] === s.turn) return {sel: sel != null && Number(sel) === i ? null : L.some(m => m.f === i) ? i : null, say: L.some(m => m.f === i) ? '' : s.must && L[0]?.c ? 'Une prise est possible : elle est obligatoire.' : 'Ce pion ne peut pas bouger.'}; const m = sel == null ? null : L.find(m => m.f === Number(sel) && m.t === i); return m ? {move: m} : {sel: null}; },
            draw(g, s, c, v) {
                const {D} = v, C = D.C; v.cache('fond', h => ground(h, c, v)); const z = geo(c), {XY, S} = z, mv = v.m && v.t < 1 ? v.m : null, b = mv && v.prev ? v.prev.b : s.b, me = mv ? v.prev.turn : -1, r = S * .37, half = 2 * z.n;
                const pion = (x, y, w, k = r, i = 0) => { const o = {color: v.colors[w] || (w ? '#080808' : '#ffffff'), sign: v.sign ? w + 1 : 0, line: c.board === 'noir' ? '#ffffff' : ''}; if (c.piece === 'mer') (w ? D.pawn(g, x, y, k * .96, {color: '#080808', line: o.line}) : D.cauri(g, x, y, k * 1.12, -.5)); else D.piece(g, x, y, k, {...o, kind: c.piece, person: v.people.length ? v.people[(w * half + i) % v.people.length] : w * 6 + (i % 6)}); };
                if (c.taken) for (let w = 0; w < 2; w++) { const lost = half - count(b, w); for (let i = 0; i < lost; i++) pion(w ? 966 : 34, (w ? 60 : 840) + (w ? 1 : -1) * i * Math.min(42, 780 / half), w, 16, i); }
                if (v.last && !mv && !v.print) { const [x, y] = XY(v.last.f); D.box(g, x - 13, y - 13, 26, 26, {fill: C.paper, line: C.blue, lw: 4}); D.mark(g, ...XY(v.last.t), r, 'last'); }
                const L = mv ? path(mv, c) : null; if (L) D.line(g, L, {color: C.blue, w: 10, dash: [10, 12], join: 'round'});
                // chaque pion garde son visage : le rang d'un pion au départ suit son camp, dans l'ordre du plateau
                const seen = [0, 0]; b.forEach((w, i) => { if (w < 0) return; const k = seen[w]++; if (mv && i === mv.f) return; pion(...XY(i), w, r, k); });
                if (v.hint) D.line(g, path(v.hint, c), {color: C.ok, w: 8, dash: [16, 10], join: 'round'});
                if (L) { const [x, y] = D.along(L, D.ease(v.t)); pion(x, y, me, r * 1.12, 0); }
                [[c.side1, 22, 1], [c.side0, 878, 0]].forEach(([t, y, w]) => { if (t) D.tag(g, t, 500, y, v.size(20), {fill: v.colors[w] || C.ink, m: 420}); });
            },
            path, circuits,
        };
    }

    /* ═════════ Konane, le lièvre et les jeux du sable : les règles, l'ordinateur et la place des choses. Leurs dessins sont à part, plus bas : « LES DESSINS » ═════════ */
    const nameAt = (c, i) => c.players?.[i]?.name || '', isAi = (c, i) => !!c.players?.[i]?.ai;
    /** un élément au hasard */
    const pick = (list, rand) => list[Math.floor(rand() * list.length)];

    /* ═════════ 🌋 Konane, les dames d'Hawaï : le plateau est plein ; on saute tout droit, on retire ; qui ne peut plus sauter a perdu ═════════ */
    {
        const DIR = [[-1, 0], [1, 0], [0, -1], [0, 1]], dims = c => (c.shape === 'rect' ? [Number(c.rows) || 9, Number(c.cols) || 13] : [Number(c.size) || 8, Number(c.size) || 8]);
        const on = (s, r, k) => r >= 0 && k >= 0 && r < s.R && k < s.C, place = (s, i) => spot(i, s.C, s.R);
        /** les sauts d'un camp : {f, t, n (pions pris)} */
        const jumps = (s, me = s.turn) => { const o = [], {b, R, C} = s; for (let i = 0; i < b.length; i++) if (b[i] === me) for (const [y, x] of DIR) { let r = Math.floor(i / C), k = i % C, n = 0; while (on(s, r + 2 * y, k + 2 * x) && b[(r + y) * C + k + x] === 1 - me && b[(r + 2 * y) * C + k + 2 * x] < 0) { r += 2 * y; k += 2 * x; o.push({f: i, t: r * C + k, n: ++n}); } } return o; };
        /** les pions sautés par un coup, dans l'ordre */
        const over = m => { const o = [], a = m.t - m.f, d = a / m.n; for (let j = 0; j < m.n; j++) o.push(m.f + d * j + d / 2); return o; };
        /** l'ouverture d'Hawaï : le premier retire un de ses pions au milieu ou dans un coin, l'autre un des siens juste à côté de la case vide */
        const opening = s => {
            const {R, C, b, turn} = s, ok = l => [...new Set(l.filter(([r, k]) => on(s, r, k)).map(([r, k]) => r * C + k))].filter(i => b[i] === turn), beside = (r, k) => DIR.map(([y, x]) => [r + y, k + x]);
            if (s.ph === 'deux') return ok(beside(Math.floor(s.hole / C), s.hole % C)).map(x => ({x}));
            const mid = []; for (const r of [Math.ceil(R / 2) - 1, Math.floor(R / 2)]) for (const k of [Math.ceil(C / 2) - 1, Math.floor(C / 2)]) mid.push([r, k]);
            let l = ok(mid); if (!l.length) l = ok(mid.flatMap(([r, k]) => beside(r, k))); return [...new Set([...l, ...ok([[0, 0], [0, C - 1], [R - 1, 0], [R - 1, C - 1]])])].map(x => ({x}));
        };
        const legal = s => (s.over ? [] : s.ph === 'jeu' ? jumps(s) : opening(s));
        /* l'ordinateur : le plateau avec un bord, pour aller vite ; il compare le nombre de sauts de chacun */
        const fast = s => { const W = s.C + 4, b = new Int8Array((s.R + 4) * W).fill(3), cells = []; for (let i = 0; i < s.b.length; i++) { const p = (Math.floor(i / s.C) + 2) * W + (i % s.C) + 2; b[p] = s.b[i]; cells.push(p); } return {b, W, cells: Int32Array.from(cells), D: [-W, W, -1, 1], turn: s.turn, left: s.b.reduce((n, z) => n + (z >= 0), 0)}; };
        const count = (s, me) => { const {b, cells, D} = s, op = 1 - me; let n = 0; for (let q = 0; q < cells.length; q++) { const i = cells[q]; if (b[i] !== me) continue; for (let z = 0; z < 4; z++) { const d = D[z]; let p = i; while (b[p + d] === op && b[p + 2 * d] === -1) { p += 2 * d; n++; } } } return n; };
        const G = {
            legal: s => { const o = [], {b, cells, D} = s, me = s.turn, op = 1 - me; for (let q = 0; q < cells.length; q++) { const i = cells[q]; if (b[i] !== me) continue; for (let z = 0; z < 4; z++) { const d = D[z]; let p = i, n = 0; while (b[p + d] === op && b[p + 2 * d] === -1) { p += 2 * d; o.push({f: i, t: p, d, n: ++n}); } } } return o; },
            same: (a, b) => a.f === b.f && a.t === b.t, order: m => -m.n, margin: 45,
            play(s, m) { const me = s.turn; s.b[m.f] = -1; for (let p = m.f; p !== m.t; p += 2 * m.d) s.b[p + m.d] = -1; s.b[m.t] = me; s.left -= m.n; s.turn = 1 - me; return m; },
            undo(s, m) { const me = 1 - s.turn; s.b[m.t] = -1; for (let p = m.f; p !== m.t; p += 2 * m.d) s.b[p + m.d] = 1 - me; s.b[m.f] = me; s.left += m.n; s.turn = me; },
            evaluate(s) { const a = count(s, s.turn); if (!a) return -90000; const b = count(s, 1 - s.turn); return 10 * (a - b) + (b ? 0 : 250); },
            key: s => s.left, depth: {facile: 1, moyen: 3, difficile: 60}, ms: {facile: 100, moyen: 450, difficile: 1050},
        };
        const brain = RE ? RE.make(G) : null;
        /* le nom d'un ancêtre à trouver : une lettre par pion pris */
        const plain = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
        const letters = t => [...t].map((ch, i) => (/\p{L}/u.test(ch) ? i : -1)).filter(i => i >= 0);
        const word = (p, rand) => { if (!p || !p.first || !p.last) return null; const last = String(p.last).toLocaleUpperCase('fr-FR'), full = `${p.first} ${last}`, t = [...full].length > 26 ? `${String(p.first).split(/[\s,]+/)[0]} ${last}` : full, o = letters(t); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return {t, o, by: -1}; };
        const seen = s => { const m = s.mot; if (!m) return null; const all = m.by >= 0 || s.over, n = all ? m.o.length : Math.min(m.o.length, s.cap[0] + s.cap[1]), show = new Set(m.o.slice(0, n)); return {n, total: m.o.length, all: all || n >= m.o.length, chars: [...m.t].map((ch, i) => (!/\p{L}/u.test(ch) ? ch : show.has(i) ? ch : null))}; };
        const guess = (s, t) => { const a = plain(s.mot?.t).split(' '), b = plain(t).split(' ').filter(Boolean); if (!b.length) return 0; const hit = b.filter(x => a.includes(x)).length; return hit === b.length && a.every(x => b.includes(x)) ? 2 : hit ? 1 : 0; };

        /* la place des choses (pour toucher et pour dessiner) : les deux joueurs en haut, le plateau, puis la bande du nom ; S : le côté d'une case, XY(i) : le milieu de la case i, H1 : le haut de la bande du nom */
        const lay = c => { const [R, C] = dims(c), S = Math.min(900 / C, 900 / R), bw = C * S, bh = R * S, X0 = 500 - bw / 2, Y0 = 136, H1 = Math.round(Y0 + bh + 66), H = H1 + (c.mot ? 98 : 0); return {R, C, S, bw, bh, X0, Y0, H1, H, XY: i => [X0 + (i % C + .5) * S, Y0 + (Math.floor(i / C) + .5) * S]}; };
        API.konane = {
            size: c => [1000, lay(c).H], legal, lay, jumps, over, word, guess, seen,
            create(c, X) {
                const [R, C] = dims(c), rand = X?.rand || (() => 0), first = c.first === 'blancs' ? 1 : c.first === 'sort' ? (rand() < .5 ? 0 : 1) : 0, s = {R, C, b: Array.from({length: R * C}, (_, i) => (Math.floor(i / C) + i % C) % 2), turn: first, first, ph: c.open === 'choix' ? 'un' : 'jeu', hole: -1, cap: [0, 0], mot: null, over: false};
                if (s.ph === 'jeu') { const i = c.open === 'coin' ? 0 : (Math.ceil(R / 2) - 1) * C + Math.ceil(C / 2) - 1; s.b[i] = s.b[i + 1] = -1; } if (c.mot) s.mot = word(X?.people?.[0], rand); return s;
            },
            play(s, m, c) {
                if (m.nom != null) { if (s.mot && guess(s, m.nom) === 2) { s.mot.by = s.turn; return {say: ['Bravo, c’est bien {who} !', {who: s.mot.t}], snd: 'gagne'}; } return {}; }
                if (m.x != null) { s.b[m.x] = -1; if (s.ph === 'un') { s.ph = 'deux'; s.hole = m.x; } else s.ph = 'jeu'; s.turn = 1 - s.turn; s.over = s.ph === 'jeu' && !jumps(s).length; return {anim: {ms: 300}, snd: 'pose'}; }
                const me = s.turn; for (const z of over(m)) s.b[z] = -1; s.b[m.f] = -1; s.b[m.t] = me; s.cap[me] += m.n; s.turn = 1 - me; s.over = !jumps(s).length; return {anim: {ms: 330 * m.n + 170}, snd: 'prise'};
            },
            ai(s, c, level, X) { if (s.ph !== 'jeu') { const L = opening(s), mid = L.filter(m => { const r = Math.floor(m.x / s.C), k = m.x % s.C; return r > 0 && k > 0 && r < s.R - 1 && k < s.C - 1; }); return pick(mid.length ? mid : L, X.rand); } const F = fast(s), m = brain.bestMove(F, {level, rand: X.rand, ms: X.ms}).move; if (!m) return null; const back = p => (Math.floor(p / F.W) - 2) * s.C + (p % F.W) - 2; return {f: back(m.f), t: back(m.t), n: m.n}; },
            result(s, c) { const w = 1 - s.turn; return {win: [w], draw: false, pts: s.cap.slice(), text: ['{b} ne peut plus sauter : {a} gagne !', {a: nameAt(c, w), b: nameAt(c, s.turn)}]}; },
            score: (s, c, p) => (c.count ? s.cap[p] : null),
            status: (s, c) => { const name = nameAt(c, s.turn); return isAi(c, s.turn) ? ['{name} réfléchit.', {name}] : s.ph === 'un' ? ['À {name} : retire un de tes pions, au milieu ou dans un coin.', {name}] : s.ph === 'deux' ? ['À {name} : retire un de tes pions, juste à côté de la case vide.', {name}] : ['À {name} : touche un pion qui peut sauter, puis sa case d’arrivée.', {name}]; },
            tell: (s, m) => (m.nom != null ? ['trouve le nom : {who}', {who: s.mot?.t || m.nom}] : m.x != null ? ['retire son pion en {a}', {a: place(s, m.x)}] : m.n > 1 ? ['de {a} à {b}, {n} pions pris', {a: place(s, m.f), b: place(s, m.t), n: m.n}] : ['de {a} à {b}, un pion pris', {a: place(s, m.f), b: place(s, m.t)}]),
            points(s, c, sel) {
                const z = lay(c), w = z.S * .96, r = Math.max(20.5, z.S * .36), out = [], add = (i, k, label) => { const [x, y] = z.XY(i); out.push({id: String(i), x, y, r, w, h: w, k, label}); }; if (s.over) return out;
                if (s.ph !== 'jeu') { for (const m of opening(s)) add(m.x, 'pick', ['Retirer mon pion en {a}', {a: place(s, m.x)}]); return out; }
                const L = jumps(s), f = sel == null ? -1 : Number(sel); for (const m of L) if (m.f === f) add(m.t, c.help ? 'go' : 'pick', m.n > 1 ? ['Sauter en {b}, {n} pions pris', {b: place(s, m.t), n: m.n}] : ['Sauter en {b}, un pion pris', {b: place(s, m.t)}]);
                for (const i of new Set(L.map(m => m.f))) add(i, i === f ? 'sel' : 'pick', ['Mon pion en {a}', {a: place(s, i)}]); return out;
            },
            tap(s, c, id, sel) {
                const i = Number(id); if (s.ph !== 'jeu') { const m = opening(s).find(x => x.x === i); return m ? {move: m} : {sel: null}; }
                const L = jumps(s); if (s.b[i] === s.turn) { const can = L.some(m => m.f === i); return {sel: sel != null && Number(sel) === i ? null : can ? i : null, say: can ? '' : 'Ce pion ne peut pas sauter.'}; }
                const m = sel == null ? null : L.find(x => x.f === Number(sel) && x.t === i); return m ? {move: m} : {sel: null};
            },
        };
    }

    /* ═════════ 🐇 Le lièvre et les trois chiens : les chiens ne reculent jamais ; le lièvre veut passer derrière eux ═════════ */
    {
        const BO = {}; /** le terrain : une pointe, 3 ou 5 colonnes de trois clairières, une pointe ; un chien va d'une colonne à la suivante, ou reste dans la sienne */
        const board = n => BO[n] || (BO[n] = (() => {
            const m = (n - 2) / 3, id = (k, r) => (k === 0 ? 0 : k === m + 1 ? n - 1 : 1 + (k - 1) * 3 + r), col = Array.from({length: n}, (_, i) => (i === 0 ? 0 : i === n - 1 ? m + 1 : 1 + Math.floor((i - 1) / 3))), row = Array.from({length: n}, (_, i) => (i === 0 || i === n - 1 ? 1 : (i - 1) % 3)), E = [];
            for (let r = 0; r < 3; r++) E.push([0, id(1, r)], [id(m, r), n - 1]);
            for (let k = 1; k <= m; k++) { E.push([id(k, 0), id(k, 1)], [id(k, 1), id(k, 2)]); if (k < m) for (let r = 0; r < 3; r++) E.push([id(k, r), id(k + 1, r)]); if (k % 2 === 0) for (const r of [0, 2]) E.push([id(k, 1), id(k - 1, r)], [id(k, 1), id(k + 1, r)]); }
            const near = Array.from({length: n}, () => []); for (const [a, b] of E) { near[a].push(b); near[b].push(a); }
            // la place des choses : les deux joueurs en haut, puis le terrain (son milieu : Y0), une pointe à chaque bout
            const long = n === 17, r = long ? 47 : 58, dx = long ? 134 : 190, dy = long ? 166 : 196, e = long ? 18 : 24, Y0 = 134 + dy + r + e; return {n, m, col, row, E, near, r, dx, dy, e, Y0, H: Y0 + dy + r + e + 62, XY: i => [500 + (col[i] - (m + 1) / 2) * dx, Y0 + (row[i] - 1) * dy]};
        })());
        /** combien de clairières, et le nom d'une clairière */
        const size = c => (c.size === '17' ? 17 : 11), place = (n, i) => { const B = board(n); return `${String.fromCharCode(65 + B.col[i])}${3 - B.row[i]}`; };
        const free = (B, d, h) => h === 0 || d.every(x => B.col[x] >= B.col[h]);
        const hounds = s => { const B = board(s.n), o = []; s.d.forEach((f, k) => { for (const t of B.near[f]) if (t !== s.h && !s.d.includes(t) && B.col[t] >= B.col[f]) o.push({k, f, t}); }); return o; }, hares = s => board(s.n).near[s.h].filter(t => !s.d.includes(t)).map(t => ({k: -1, f: s.h, t}));
        const isHare = s => s.turn === s.hare, legal = s => (s.over ? [] : isHare(s) ? hares(s) : hounds(s));
        /* le jeu entier est calculé une fois : pour chaque place, qui gagne si personne ne se trompe et en combien de coups (> 0 : les chiens, < 0 : le lièvre) */
        const SO = new Map();
        function solve(n, max) {
            const name = `${n}:${max}`; if (SO.has(name)) return SO.get(name); const B = board(n), {col, near} = B, T3 = [], ID = new Int16Array(n * n * n).fill(-1); for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) for (let e = b + 1; e < n; e++) { ID[(a * n + b) * n + e] = T3.length; T3.push([a, b, e]); }
            const id = d => { let [a, b, e] = d, t; if (a > b) { t = a; a = b; b = t; } if (b > e) { t = b; b = e; e = t; } if (a > b) { t = a; a = b; b = t; } return ID[(a * n + b) * n + e]; }, at = (i, h, k) => (i * n + h) * max + k, HV = new Int16Array(T3.length * n * max), DV = new Int16Array(T3.length * n * max), by = [];
            T3.forEach((d, i) => { const l = d.reduce((t, x) => t + col[x], 0); (by[l] = by[l] || []).push(i); });
            for (let l = by.length - 1; l >= 0; l--) for (let k = max - 1; k >= 0; k--) {
                for (const i of by[l] || []) { const d = T3[i]; for (let h = 0; h < n; h++) { if (d.includes(h)) continue; if (free(B, d, h)) { DV[at(i, h, k)] = -1; continue; } let win = 0, lose = 0; for (let q = 0; q < 3; q++) for (const y of near[d[q]]) { if (y === h || d.includes(y) || col[y] < col[d[q]]) continue; const e = d.slice(); e[q] = y; const v = col[y] > col[d[q]] ? HV[at(id(e), h, 0)] : k + 1 >= max ? -1 : HV[at(id(e), h, k + 1)]; if (v > 0) win = win ? Math.min(win, v) : v; else lose = Math.min(lose, v); } DV[at(i, h, k)] = win ? win + 1 : lose ? lose - 1 : -1; } }
                for (const i of by[l] || []) { const d = T3[i]; for (let h = 0; h < n; h++) { if (d.includes(h)) continue; if (free(B, d, h)) { HV[at(i, h, k)] = -1; continue; } let win = 0, lose = 0, any = false; for (const y of near[h]) { if (d.includes(y)) continue; any = true; const v = DV[at(i, y, k)]; if (v < 0) win = win ? Math.max(win, v) : v; else lose = Math.max(lose, v); } HV[at(i, h, k)] = !any ? 1 : win ? win - 1 : lose + 1; } }
            }
            const R = {hare: (d, h, k) => HV[at(id(d), h, k)], hound: (d, h, k) => DV[at(id(d), h, k)]}; if (SO.size > 5) SO.clear(); SO.set(name, R); return R;
        }
        /** ce que vaut un coup pour celui qui le joue : > 0 gagné (plus c'est grand, plus c'est rapide), < 0 perdu (on garde alors celui où l'autre a le plus de chances de se tromper) */
        function value(s, m, R) {
            const q = JSON.parse(JSON.stringify(s)); step(q, m); if (q.over) return q.why === 'bloque' ? (m.k < 0 ? -2000 : 2000) : m.k < 0 || q.why === 'passe' ? (m.k < 0 ? 2000 : -2000) : -2000;
            const v = m.k < 0 ? R.hound(q.d, q.h, q.still) : R.hare(q.d, q.h, q.still), mine = m.k < 0 ? v < 0 : v > 0, far = Math.min(999, Math.abs(v)); if (mine) return 1500 - far;
            const L = legal(q), good = L.filter(x => { const z = JSON.parse(JSON.stringify(q)); step(z, x); if (z.over) return x.k < 0 ? z.why !== 'bloque' : z.why === 'bloque'; const w = x.k < 0 ? R.hound(z.d, z.h, z.still) : R.hare(z.d, z.h, z.still); return x.k < 0 ? w < 0 : w > 0; }).length; return -1000 - 400 * good / Math.max(1, L.length) + far;
        }
        /** joue le coup sur l'état : la fin de partie est notée (passe, bloque, mou, coince) */
        function step(s, m) {
            const B = board(s.n); if (m.k < 0) s.h = m.t; else { s.still = B.col[m.t] > B.col[m.f] ? 0 : s.still + 1; s.d[m.k] = m.t; } s.turn = 1 - s.turn;
            s.why = free(B, s.d, s.h) ? 'passe' : isHare(s) && !hares(s).length ? 'bloque' : s.still >= s.max ? 'mou' : !isHare(s) && !hounds(s).length ? 'coince' : ''; s.over = !!s.why;
        }
        const ERR = {jamais: 0, dix: .1, trois: 1 / 3, deux: .5}, LEVEL = {facile: 1 / 3, moyen: .1, difficile: 0}, /** des gardes et un braconnier, ou des chiens et un lièvre */ men = c => c.cast === 'gardes';
        const NAMES = {betes: ['Médor', 'Finette', 'Pataud', 'Jeannot'], gardes: ['MAZAUD', 'LACOMBE', 'DURAND', 'VALOMBRE']};
        /** le nom d'une pièce (0, 1, 2 : les chiens ou les gardes ; 3 : le lièvre ou le braconnier) */
        const called = (c, i, people) => c[`name${i}`] || (i === 3 && men(c) && people?.[0]?.name) || NAMES[men(c) ? 'gardes' : 'betes'][i];

        API.lievre = {
            size: c => [1000, board(size(c)).H], legal, board, solve, place, men, called, holes: size,
            create(c) { const n = size(c), hare = c.camp === 'chiens' ? 1 : 0; return {n, d: [0, 1, 3], h: n - 1, turn: 1 - hare, hare, still: 0, max: Math.max(3, Number(c.max) || 10), why: '', over: false}; },
            play(s, m, c) { step(s, m); return {anim: {ms: m.k < 0 && c?.hop !== false ? 430 : 360}, snd: s.why === 'bloque' ? 'prise' : 'pose'}; },
            ai(s, c, level, X) { const L = legal(s); if (!L.length) return null; const err = c.err && c.err !== 'niveau' ? ERR[c.err] : LEVEL[level] ?? .1; if (X.rand() < (err || 0)) return pick(L, X.rand); return API.lievre.best(s, X.rand); },
            hint: (s, c, X) => API.lievre.best(s, X.rand),
            best(s, rand) { const L = legal(s), R = solve(s.n, s.max), V = L.map(m => value(s, m, R)), top = Math.max(...V); return pick(L.filter((_, i) => V[i] >= top - .5), rand); },
            result(s, c) { const hareWins = s.why !== 'bloque', g = men(c), n = s.max; return {win: [hareWins ? s.hare : 1 - s.hare], draw: false, text: s.why === 'bloque' ? [g ? 'Le braconnier ne peut plus bouger : les gardes champêtres gagnent !' : 'Le lièvre ne peut plus bouger : les chiens gagnent !'] : s.why === 'mou' ? [g ? 'Les gardes n’ont pas avancé depuis {n} coups : le braconnier gagne !' : 'Les chiens n’ont pas avancé depuis {n} coups : le lièvre gagne !', {n}] : s.why === 'coince' ? [g ? 'Les gardes ne peuvent plus bouger : le braconnier gagne !' : 'Les chiens ne peuvent plus bouger : le lièvre gagne !'] : [g ? 'Le braconnier est passé derrière les gardes : il gagne !' : 'Le lièvre est passé derrière les chiens : il gagne !']}; },
            score: () => null,
            status(s, c) {
                const name = nameAt(c, s.turn), g = men(c); if (isAi(c, s.turn)) return ['{name} réfléchit.', {name}]; const left = s.max - s.still;
                if (isHare(s)) return [g ? 'À {name}, le braconnier : touche la clairière où aller.' : 'À {name}, le lièvre : touche la clairière où aller.', {name}];
                if (left === 1) return [g ? 'À {name}, les gardes : il faut avancer à ce coup, sinon le braconnier gagne.' : 'À {name}, les chiens : il faut avancer à ce coup, sinon le lièvre gagne.', {name}];
                if (s.still > 1) return [g ? 'À {name}, les gardes : pas d’avancée depuis {n} coups, {max} au plus.' : 'À {name}, les chiens : pas d’avancée depuis {n} coups, {max} au plus.', {name, n: s.still, max: s.max}];
                return [g ? 'À {name}, les gardes : touche un garde, puis la clairière où aller.' : 'À {name}, les chiens : touche un chien, puis la clairière où aller.', {name}];
            },
            tell: (s, m, c) => { const a = place(s.n, m.f), b = place(s.n, m.t), g = men(c); if (c.names) return ['{name} va de {a} à {b}', {name: called(c, m.k < 0 ? 3 : m.k), a, b}]; return m.k < 0 ? [g ? 'le braconnier va de {a} à {b}' : 'le lièvre va de {a} à {b}', {a, b}] : [g ? 'un garde va de {a} à {b}' : 'un chien va de {a} à {b}', {a, b}]; },
            points(s, c, sel) {
                const B = board(s.n), g = men(c), out = [], r = B.r, add = (id, i, k, label) => { const [x, y] = B.XY(i); out.push({id, x, y, r: k === 'go' ? r * .9 : r * .84, k, label}); }; if (s.over) return out; const L = legal(s);
                if (isHare(s)) { add('h', s.h, 'sel', c.names ? ['{name}, en {a}', {name: called(c, 3), a: place(s.n, s.h)}] : [g ? 'Mon braconnier en {a}' : 'Mon lièvre en {a}', {a: place(s.n, s.h)}]); for (const m of L) add(`t${m.t}`, m.t, 'go', ['Aller en {b}', {b: place(s.n, m.t)}]); return out; }
                const k = /^d\d$/.test(String(sel)) ? Number(String(sel)[1]) : -1; for (const m of L) if (m.k === k) add(`t${m.t}`, m.t, 'go', ['Aller en {b}', {b: place(s.n, m.t)}]);
                for (const q of new Set(L.map(m => m.k))) add(`d${q}`, s.d[q], q === k ? 'sel' : 'pick', c.names ? ['{name}, en {a}', {name: called(c, q), a: place(s.n, s.d[q])}] : [g ? 'Mon garde en {a}' : 'Mon chien en {a}', {a: place(s.n, s.d[q])}]); return out;
            },
            tap(s, c, id, sel) {
                const L = legal(s); if (id[0] === 't') { const t = Number(id.slice(1)), m = L.find(x => x.t === t && (x.k < 0 || `d${x.k}` === String(sel))); return m ? {move: m} : {sel: null}; }
                if (id === 'h') return {sel: null}; const k = Number(id[1]); return L.some(m => m.k === k) ? {sel: String(sel) === id ? null : id} : {sel: null, say: 'Celui-là ne peut pas bouger.'};
            },
        };
    }

    /* ═════════ 🏝 Cinq jeux tracés dans le sable : pong hau k'i, yoté, seega, achi, cinq champs ═════════ */
    {
        const grid = (w, h, s, y0) => Array.from({length: w * h}, (_, i) => [500 + (i % w - (w - 1) / 2) * s, y0 + Math.floor(i / w) * s]);
        const links = (w, h, ok) => Array.from({length: w * h}, (_, i) => { const o = []; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const r = Math.floor(i / w) + y, k = i % w + x; if ((x || y) && r >= 0 && k >= 0 && r < h && k < w && ok(y, x, i, r * w + k)) o.push(r * w + k); } return o; }), straight = (y, x) => !x || !y;
        /** each : pions par joueur ; hand : ceux qu'il faut d'abord poser ; max : coups sans progrès avant la fin ; set : les places du départ ; s, y0, e : le pas de la grille, sa première ligne, la marge jusqu'au bord ; H : la hauteur du dessin */
        const VAR = {
            pong: {w: 3, h: 3, n: 5, each: 2, hand: 0, max: 60, r: 62, s: 262, y0: 226, e: 88, P: grid(3, 3, 262, 226).filter((_, i) => i % 2 === 0), near: [[2, 3], [2, 4], [0, 1, 3, 4], [0, 2, 4], [1, 2, 3]], at: [0, 2, 4, 6, 8], set: [[3, 4], [0, 1]]},
            yote: {w: 6, h: 5, n: 30, each: 12, hand: 12, max: 40, r: 57, s: 150, y0: 255, e: 75, P: grid(6, 5, 150, 255), near: links(6, 5, straight)},
            seega: {w: 5, h: 5, n: 25, each: 12, hand: 12, max: 40, r: 60, s: 156, y0: 258, e: 78, P: grid(5, 5, 156, 258), near: links(5, 5, straight)},
            achi: {w: 3, h: 3, n: 9, each: 4, hand: 4, max: 60, r: 60, s: 262, y0: 264, e: 84, P: grid(3, 3, 262, 264), near: links(3, 3, (y, x, i, j) => !x || !y || i === 4 || j === 4)},
            kono: {w: 5, h: 5, n: 25, each: 7, hand: 0, max: 100, r: 56, s: 160, y0: 218, e: 80, P: grid(5, 5, 160, 218), near: links(5, 5, (y, x) => x && y), set: [[15, 19, 20, 21, 22, 23, 24], [0, 1, 2, 3, 4, 5, 9]]},
        };
        for (const V of Object.values(VAR)) V.H = V.y0 + (V.h - 1) * V.s + V.e + 62;
        const cell = (s, i) => { const V = VAR[s.v]; return spot(V.at ? V.at[i] : i, V.w, V.h); }, free = s => { const o = []; s.b.forEach((z, i) => { if (z < 0) o.push(i); }); return o; };
        const count = (b, p) => { let n = 0; for (let i = 0; i < b.length; i++) if (b[i] === p) n++; return n; }, total = (s, p) => count(s.b, p) + s.hand[p];
        /** yoté : par-dessus un voisin [celui qu'on saute, l'arrivée] ; seega : les couples (voisin, celui de derrière) — les mêmes tables, chacune dans sa grille */
        const over2 = (w, h) => Array.from({length: w * h}, (_, i) => { const o = [], r = Math.floor(i / w), k = i % w; for (const [y, x] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) if (r + 2 * y >= 0 && r + 2 * y < h && k + 2 * x >= 0 && k + 2 * x < w) o.push([i + y * w + x, i + 2 * (y * w + x)]); return o; }), HOP = over2(6, 5), DUO = over2(5, 5);
        const LINE3 = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]], aligned = (b, p) => LINE3.find(l => l.every(i => b[i] === p));
        const steps = (s, me) => { const {near} = VAR[s.v], o = []; s.b.forEach((z, f) => { if (z === me) for (const t of near[f]) if (s.b[t] < 0) o.push({f, t}); }); return o; };
        /** yoté : les sauts, avec le second pion à retirer (x : sa place, 99 : dans la réserve) */
        const hops = (s, me) => { const o = [], op = 1 - me; s.b.forEach((z, f) => { if (z === me) for (const [c, t] of HOP[f]) if (s.b[c] === op && s.b[t] < 0) { const l = []; s.b.forEach((y, x) => { if (y === op && x !== c) l.push(x); }); if (l.length) l.forEach(x => o.push({f, t, x})); else if (s.hand[op]) o.push({f, t, x: 99}); else o.push({f, t}); } }); return o; };
        /** yoté : le pion sauté pour aller de f à t (rien si ce n'est pas un saut) */
        const jumped = (f, t) => HOP[f].find(z => z[1] === t)?.[0];
        /** seega : les pions pris par celui qui vient d'arriver en t (serrés entre deux ; au milieu, on ne craint rien) */
        const bites = (b, t, me) => { const o = []; for (const [c, z] of DUO[t]) if (c !== 12 && b[c] === 1 - me && b[z] === me) o.push(c); return o; };
        const again = (s, f) => VAR.seega.near[f].filter(t => { if (s.b[t] >= 0) return false; const me = s.b[f]; s.b[f] = -1; const n = bites(s.b, t, me).length; s.b[f] = me; return n; }).map(t => ({f, t}));
        const laying = s => s.hand[0] + s.hand[1] > 0;
        function legal(s) {
            if (s.over) return []; const me = s.turn; if (s.v === 'seega') return laying(s) ? free(s).filter(p => p !== 12).map(p => ({p})) : s.chain >= 0 ? [...again(s, s.chain), {stop: 1}] : steps(s, me);
            if (s.v === 'yote') return [...hops(s, me), ...steps(s, me), ...(s.hand[me] ? free(s).map(p => ({p})) : [])];
            return s.v === 'achi' && s.hand[me] ? free(s).map(p => ({p})) : steps(s, me);
        }
        /** cinq champs : combien de pions sont déjà arrivés chez l'autre */
        const arrived = (s, p) => VAR.kono.set[1 - p].reduce((n, i) => n + (s.b[i] === p), 0);

        /* ── l'ordinateur : pong hau k'i et achi calculés jusqu'au bout ── */
        const TB = {}; function table(k) {
            if (TB[k]) return TB[k]; const V = VAR[k], S = new Map(), code = (b, t) => { let n = t; for (const z of b) n = n * 3 + z + 1; return n; }, todo = [], done = [];
            const see = (b, t) => { const q = code(b, t); let o = S.get(q); if (!o) { o = {b, t, v: 0, d: 0, left: 0, from: [], out: []}; S.set(q, o); todo.push(o); } return o; }, b0 = Array(V.n).fill(-1); (V.set || []).forEach((l, p) => l.forEach(i => { b0[i] = p; })); see(b0, 0);
            for (let i = 0; i < todo.length; i++) {
                const o = todo[i], {b, t} = o, go = (f, z) => { const n = b.slice(); if (f >= 0) n[f] = -1; n[z] = t; const x = see(n, 1 - t); x.from.push(o); o.out.push(x); o.left++; }; if (k === 'achi' && aligned(b, 1 - t)) { o.v = -1; done.push(o); continue; }
                if (V.hand && count(b, t) < V.each) b.forEach((z, j) => { if (z < 0) go(-1, j); }); else b.forEach((z, f) => { if (z === t) for (const j of V.near[f]) if (b[j] < 0) go(f, j); }); if (!o.left) { o.v = -1; done.push(o); }
            }
            for (let i = 0; i < done.length; i++) { const o = done[i]; for (const p of o.from) { if (p.v) continue; if (o.v < 0) { p.v = 1; p.d = o.d + 1; done.push(p); } else if (!--p.left) { p.v = -1; p.d = o.d + 1; done.push(p); } } }
            return (TB[k] = {get: (b, t) => S.get(code(b, t)), size: S.size});
        }
        /** ce que vaut un coup : gagné vite, sinon nul en laissant à l'autre le plus d'occasions de se tromper, sinon perdu le plus tard possible */
        const worth = (s, m, T3) => { const b = s.b.slice(); if (m.f != null) b[m.f] = -1; b[m.t ?? m.p] = s.turn; const o = T3.get(b, 1 - s.turn); return o.v < 0 ? 1000 - o.d : o.v > 0 ? o.d - 1000 : 100 * o.out.filter(x => x.v > 0).length / Math.max(1, o.out.length); };
        const exact = (s, rand) => { const T3 = table(s.v), L = legal(s), W = L.map(m => worth(s, m, T3)), top = Math.max(...W); return pick(L.filter((_, i) => W[i] > top - .01), rand); };

        /* ── l'ordinateur : yoté, seega et cinq champs cherchent plusieurs coups d'avance (app-jeu-plateau5-recherche.js) ── */
        const seedling = n => { let a = n; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }, SUM = (R => [0, 1].map(() => Array.from({length: 30}, () => Math.floor(R() * 2 ** 44))))(seedling(41));
        const quick = s => ({b: Int8Array.from(s.b), hand: s.hand.slice(), on: [count(s.b, 0), count(s.b, 1)], turn: s.turn, chain: s.chain, h: s.b.reduce((n, z, i) => (z < 0 ? n : n + SUM[z][i]), 0)}), key = s => s.h + s.turn * 2 ** 50 + s.hand[0] * 2 ** 46;
        const put = (s, i, p) => { s.b[i] = p; s.h += SUM[p][i]; }, lift = (s, i) => { const p = s.b[i]; s.b[i] = -1; s.h -= SUM[p][i]; return p; };
        const GY = { // yoté
            jumps(s, all) {
                const o = [], me = s.turn, op = 1 - me, {b} = s; let foes = null;
                for (let f = 0; f < 30; f++) if (b[f] === me) for (const [c, t] of HOP[f]) if (b[c] === op && b[t] < 0) {
                    if (!foes) { foes = []; for (let i = 0; i < 30; i++) if (b[i] === op) { let v = 0; for (const [q, z] of HOP[i]) { if (b[q] === me && b[z] < 0) v += 3; } for (const q of VAR.yote.near[i]) if (b[q] === op) v++; foes.push([v, i]); } foes.sort((x, y) => y[0] - x[0]); }
                    let n = 0; for (const [, x] of foes) if (x !== c) { o.push({f, t, c, x}); if (++n >= (all ? 12 : 3)) break; } if (!n) o.push({f, t, c, x: s.hand[op] ? 99 : -1});
                } return o;
            },
            legal(s) { const o = GY.jumps(s), me = s.turn, {b} = s, near = VAR.yote.near; for (let f = 0; f < 30; f++) if (b[f] === me) for (const t of near[f]) if (b[t] < 0) o.push({f, t, c: -1}); if (s.hand[me]) for (let t = 0; t < 30; t++) if (b[t] < 0) o.push({f: -1, t, c: -1}); return o; },
            noisy: s => GY.jumps(s), same: (a, b) => a.f === b.f && a.t === b.t && a.x === b.x, order: m => (m.c >= 0 ? 100 : m.f < 0 ? 2 : 1) + (m.t * 7) % 5 / 10, margin: 110,
            play(s, m) { const me = s.turn, op = 1 - me; if (m.f < 0) { s.hand[me]--; s.on[me]++; } else lift(s, m.f); put(s, m.t, me); if (m.c >= 0) { lift(s, m.c); s.on[op]--; if (m.x === 99) s.hand[op]--; else if (m.x >= 0) { lift(s, m.x); s.on[op]--; } } s.turn = op; return 0; },
            undo(s, m) { const op = s.turn, me = 1 - op; s.turn = me; if (m.c >= 0) { if (m.x === 99) s.hand[op]++; else if (m.x >= 0) { put(s, m.x, op); s.on[op]++; } put(s, m.c, op); s.on[op]++; } lift(s, m.t); if (m.f < 0) { s.hand[me]++; s.on[me]--; } else put(s, m.f, me); },
            /** les pions, puis ceux qui sont menacés (un pion adverse à côté et une case libre juste derrière) ; poser plutôt que garder : le plateau se remplit, il faut bien se battre */
            evaluate(s) { const me = s.turn, {b} = s; let v = 100 * (s.on[me] + s.hand[me] - s.on[1 - me] - s.hand[1 - me]) - 3 * (s.hand[me] - s.hand[1 - me]); for (let i = 0; i < 30; i++) { const p = b[i]; if (p < 0) continue; for (const [c, t] of HOP[i]) if (b[c] === 1 - p && b[t] < 0) v += p === me ? 9 : -14; } return v; },
            result: s => { const a = s.on[0] + s.hand[0], b = s.on[1] + s.hand[1]; return !a ? {winner: 1} : !b ? {winner: 0} : a < 4 && b < 4 ? {winner: -1} : null; }, key, depth: {facile: 1, moyen: 3, difficile: 12}, ms: {facile: 150, moyen: 400, difficile: 1100},
        };
        const GS = { // seega : un coup peut prendre plusieurs fois de suite (p : les arrivées successives)
            legal(s, only) {
                const o = [], me = s.turn, op = 1 - me, {b} = s, near = VAR.seega.near;
                const walk = (f, i, p, eaten, must) => { for (const t of near[i]) { if (b[t] >= 0) continue; b[i] = -1; b[t] = me; const c = bites(b, t, me); if (c.length || !must) { for (const x of c) b[x] = -1; const P = [...p, t], K = [...eaten, ...c]; if (c.length || !only) o.push({f, p: P, k: K}); if (c.length && P.length < 7) walk(f, t, P, K, true); for (const x of c) b[x] = op; } b[t] = -1; b[i] = me; } };
                if (s.chain >= 0) { walk(s.chain, s.chain, [], [], true); o.push({f: -1, p: [], k: []}); return o; } for (let f = 0; f < 25; f++) if (b[f] === me) walk(f, f, [], [], false); if (!o.length && !only) o.push({f: -1, p: [], k: []}); return o;
            },
            noisy: s => GS.legal(s, true), same: (a, b) => a.f === b.f && a.p.length === b.p.length && a.p.every((x, i) => x === b.p[i]), order: m => m.k.length * 10 + (m.p[0] === 12 ? 1 : 0), margin: 110,
            play(s, m) { const me = s.turn, u = s.chain; s.chain = -1; if (m.f >= 0) { for (const x of m.k) lift(s, x); s.on[1 - me] -= m.k.length; lift(s, m.f); put(s, m.p[m.p.length - 1], me); } s.turn = 1 - me; return u; },
            undo(s, m, u) { const me = 1 - s.turn; s.turn = me; s.chain = u; if (m.f >= 0) { lift(s, m.p[m.p.length - 1]); put(s, m.f, me); for (const x of m.k) put(s, x, 1 - me); s.on[1 - me] += m.k.length; } },
            evaluate(s) { const me = s.turn, {b} = s, near = VAR.seega.near; let v = 100 * (s.on[me] - s.on[1 - me]); for (let i = 0; i < 25; i++) { const p = b[i]; if (p < 0) continue; let n = 0; for (const t of near[i]) if (b[t] < 0) n++; v += p === me ? n : -n; } return v + (b[12] < 0 ? 0 : b[12] === me ? 6 : -6); },
            result: s => (s.on[0] < 2 ? {winner: 1} : s.on[1] < 2 ? {winner: 0} : null), key, depth: {facile: 1, moyen: 3, difficile: 20}, ms: {facile: 150, moyen: 450, difficile: 1100},
        };
        /** la pose du seega : pour chaque case libre, des parties jouées très vite jusqu'au bout ; on garde la case qui laisse le plus de pions */
        function sow(s, ms, rand) {
            const C = free(s).filter(i => i !== 12), sum = C.map(() => 0), t0 = Date.now(), me = s.turn, near = VAR.seega.near; let n = 0;
            const race = p => {
                const b = Int8Array.from(s.b), left = s.hand.slice(), bag = C.filter(i => i !== p); let t = me, k = s.k; b[p] = me; left[me]--; k = 1 - k; if (!k) t = 1 - t; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)), x = bag[i]; bag[i] = bag[j]; bag[j] = x; } for (const i of bag) { b[i] = t; left[t]--; k = 1 - k; if (!k) t = 1 - t; }
                const on = [12, 12]; t = 0; for (let q = 0; q < 46 && on[0] > 1 && on[1] > 1; q++) { let bf = -1, bt = -1, bv = -1, seen = 0; for (let f = 0; f < 25; f++) if (b[f] === t) for (const z of near[f]) if (b[z] < 0) { b[f] = -1; const v = bites(b, z, t).length; b[f] = t; if (v > bv) { bv = v; bf = f; bt = z; seen = 1; } else if (v === bv && rand() * ++seen < 1) { bf = f; bt = z; } } if (bf >= 0) { b[bf] = -1; b[bt] = t; for (const x of bites(b, bt, t)) { b[x] = -1; on[1 - t]--; } } t = 1 - t; } return on[me] - on[1 - me];
            };
            do { C.forEach((p, i) => { sum[i] += race(p); }); n++; } while (Date.now() - t0 < ms && n < 3000); let best = 0; sum.forEach((v, i) => { if (v > sum[best]) best = i; }); return C[best];
        }
        /** les six dernières cases à remplir : toutes les façons de finir la pose sont essayées, avec les premiers coups qui suivent ; rend la case à prendre */
        function settle(s, ms, rand) {
            const C = free(s).filter(i => i !== 12), b = s.b.slice(), ways = (l, k) => (k === 1 ? l.map(x => [x]) : l.flatMap((x, i) => l.slice(i + 1).map(y => [x, y]))), first = 2 - s.k, count = (n, k) => (k === 1 ? n : n * (n - 1) / 2), leaves = count(C.length, Math.min(first, C.length)) * (C.length - first > 2 ? count(C.length - first, 2) : 1);
            /** ce que vaut le plateau plein pour le joueur 1, qui bouge le premier */
            const value = () => { const F = quick({b, hand: [0, 0], turn: 0, chain: -1}); let sign = 1; for (let n = 0; n < 8; n++) { const l = GS.legal(F); if (l.length > 1) break; GS.play(F, l[0]); sign = -sign; const r = GS.result(F); if (r) return (r.winner === 0 ? 1 : -1) * 1e5; } return sign * BR.seega.bestMove(F, {level: 'difficile', rand, ms: ms / leaves}).score; };
            const fill = (l, t, k) => { if (!l.length) return value(); let best = null; for (const w of ways(l, Math.min(k, l.length))) { w.forEach(i => { b[i] = t; }); const v = fill(l.filter(i => !w.includes(i)), 1 - t, 2); w.forEach(i => { b[i] = -1; }); if (best === null || (t ? v < best : v > best)) best = v; } return best; };
            let top = null, bestP = C[0], me = s.turn; for (const w of ways(C, Math.min(first, C.length))) { w.forEach(i => { b[i] = me; }); const v = fill(C.filter(i => !w.includes(i)), 1 - me, 2); w.forEach(i => { b[i] = -1; }); if (top === null || (me ? v < top : v > top)) { top = v; bestP = w[0]; } } return bestP;
        }
        /* cinq champs : un pion reste toujours sur les cases de la même couleur ; le chemin qui manque se lit dans une table */
        const KO = (() => {
            let R = null; return () => { if (R) return R; const cls = i => (Math.floor(i / 5) + i % 5) % 2, idx = [], seen = [0, 0]; for (let i = 0; i < 25; i++) idx.push(seen[cls(i)]++); const far = (a, b) => Math.max(Math.abs(Math.floor(a / 5) - Math.floor(b / 5)), Math.abs(a % 5 - b % 5));
                const best = (l, g) => { if (!l.length) return 0; let m = 99; g.forEach((x, i) => { m = Math.min(m, far(l[0], x) + best(l.slice(1), g.filter((_, j) => j !== i))); }); return m; };
                const T4 = [0, 1].map(p => [0, 1].map(q => { const goal = VAR.kono.set[1 - p].filter(i => cls(i) === q), C = Array.from({length: 25}, (_, i) => i).filter(i => cls(i) === q), o = new Int8Array(1 << C.length); const rec = (k, l, m) => { if (l.length === goal.length) { o[m] = best(l, goal); return; } for (let i = k; i < C.length; i++) rec(i + 1, [...l, C[i]], m | 1 << i); }; rec(0, [], 0); return o; })); return (R = {cls, idx, T4}); };
        })();
        /** au bout de 100 coups : le plus de pions arrivés, puis le moins de pas qui manquent (−1 : tout pareil) */
        const ahead = (a, b, ca, cb) => (a !== b ? (a > b ? 0 : 1) : ca !== cb ? (ca < cb ? 0 : 1) : -1);
        /** les pas qui manquent encore à un camp */
        const lacking = (s, p) => { const {cls, idx, T4} = KO(), m = [0, 0]; s.b.forEach((z, i) => { if (z === p) m[cls(i)] |= 1 << idx[i]; }); return T4[p][0][m[0]] + T4[p][1][m[1]]; };
        /** le niveau facile : il avance un pion au plus court, sans regarder l'autre, et part de chez lui d'abord */
        const stroll = (F, rand) => { const me = F.turn, home = VAR.kono.set[me]; let best = null, top = 0, n = 0; for (const m of GK.legal(F)) { GK.play(F, m); let v = -10 * GK.cost(F, me); for (const i of home) if (F.b[i] === me) v -= 4; GK.undo(F, m); if (!best || v > top) { best = m; top = v; n = 1; } else if (v === top && rand() * ++n < 1) best = m; } return best; };
        const GK = {
            legal(s) { const o = [], me = s.turn, {b} = s, near = VAR.kono.near; for (let f = 0; f < 25; f++) if (b[f] === me) for (const t of near[f]) if (b[t] < 0) o.push({f, t}); return o.length ? o : [{f: -1, t: -1}]; }, same: (a, b) => a.f === b.f && a.t === b.t, order: m => 0, margin: 12,
            flip(s, i, p) { const K = KO(); s.m[p][K.cls(i)] ^= 1 << K.idx[i]; }, play(s, m) { const me = s.turn; s.n++; if (m.f >= 0) { lift(s, m.f); put(s, m.t, me); GK.flip(s, m.f, me); GK.flip(s, m.t, me); } s.turn = 1 - me; return 0; }, undo(s, m) { const me = 1 - s.turn; s.turn = me; s.n--; if (m.f >= 0) { lift(s, m.t); put(s, m.f, me); GK.flip(s, m.f, me); GK.flip(s, m.t, me); } },
            cost: (s, p) => { const {T4} = KO(); return T4[p][0][s.m[p][0]] + T4[p][1][s.m[p][1]]; }, /** les pas qui manquent, les pions arrivés, et ceux qui restent chez eux à barrer la route (cela compte contre eux) */
            merit: (s, p) => { const [A, B] = VAR.kono.set, late = Math.max(0, s.n - 50); let v = -10 * GK.cost(s, p); for (const i of p ? A : B) if (s.b[i] === p) v += 7 + late * .8; for (const i of p ? B : A) if (s.b[i] === p) v -= Math.max(0, 13 - late * .5); return v; }, evaluate: s => GK.merit(s, s.turn) - GK.merit(s, 1 - s.turn) + 5,
            result(s) { if (!GK.cost(s, 0)) return {winner: 0}; if (!GK.cost(s, 1)) return {winner: 1}; return s.n < VAR.kono.max ? null : {winner: ahead(arrived(s, 0), arrived(s, 1), GK.cost(s, 0), GK.cost(s, 1))}; }, key, depth: {facile: 1, moyen: 4, difficile: 20}, ms: {facile: 120, moyen: 350, difficile: 1000},
        };
        const BR = RE ? {yote: RE.make(GY), seega: RE.make(GS), kono: RE.make(GK)} : {}, ERR = {facile: .4, moyen: .12, difficile: 0};

        /** la fin d'une partie : qui gagne (−1 : nul) et pourquoi */
        const end = (s, win, why) => { s.over = true; s.win = win; s.why = why; }, most = (s, f, why) => { const a = f(s, 0), b = f(s, 1); end(s, a === b ? -1 : a > b ? 0 : 1, why); };
        API.sable = {
            size: c => [1000, (VAR[c.variant] || VAR.pong).H + (c.fam ? 92 : 0)], legal, table, VAR, arrived, total, bites, jumped, aligned,
            create(c) { const v = VAR[c.variant] ? c.variant : 'pong', V = VAR[v], s = {v, b: Array(V.n).fill(-1), q: Array(V.n).fill(-1), turn: 0, hand: [V.hand, V.hand], k: 0, chain: -1, n: 0, over: false, win: -1, why: '', stuck: -1}; (V.set || []).forEach((l, p) => l.forEach((i, j) => { s.b[i] = p; s.q[i] = j; })); return s; },
            play(s, m, c) {
                const V = VAR[s.v], me = s.turn, op = 1 - me, info = {anim: {ms: 380}, snd: 'pose'}, off = i => { s.b[i] = -1; s.q[i] = -1; }; let same = false;
                if (m.stop) { s.chain = -1; delete info.anim; }
                else if (m.p != null) { s.b[m.p] = me; s.q[m.p] = V.each - s.hand[me]; s.hand[me]--; s.n = 0; info.anim.ms = 300; if (s.v === 'seega') { s.k = 1 - s.k; same = s.k === 1; } }
                else {
                    s.b[m.t] = me; s.q[m.t] = s.q[m.f]; off(m.f); s.n++; let took = []; const c0 = s.v === 'yote' ? jumped(m.f, m.t) : null; if (c0 != null) { took = m.x != null && m.x !== 99 ? [c0, m.x] : [c0]; if (m.x === 99) s.hand[op]--; } else if (s.v === 'seega') took = bites(s.b, m.t, me);
                    if (took.length) { took.forEach(off); s.n = 0; info.snd = 'prise'; info.anim.ms = 640; } if (s.v === 'seega') { same = took.length > 0 && total(s, op) > 1 && again(s, m.t).length > 0; s.chain = same ? m.t : -1; }
                }
                if (!same) s.turn = op;
                if (s.v === 'achi' && aligned(s.b, me)) end(s, me, 'file'); else if (s.v === 'yote') { if (!total(s, op)) end(s, me, 'tout'); else if (total(s, 0) < 4 && total(s, 1) < 4) end(s, -1, 'peu'); else if (s.n >= V.max) most(s, total, 'lent'); }
                else if (s.v === 'seega' && !laying(s)) { if (total(s, op) < 2) end(s, me, 'seul'); else if (s.n >= V.max) most(s, total, 'lent'); } else if (s.v === 'kono') { if (arrived(s, me) === 7) end(s, me, 'arrive'); else if (s.n >= V.max) { const a = arrived(s, 0), b = arrived(s, 1); end(s, ahead(a, b, lacking(s, 0), lacking(s, 1)), a === b ? 'pas' : 'lent'); } }
                if (!s.over && !legal(s).length) { s.stuck = s.turn; if (s.v === 'yote') most(s, total, 'coince'); else if (s.v === 'pong' || s.v === 'achi') end(s, 1 - s.turn, 'bloque'); else { info.say = ['{name} est bloqué et passe son tour.', {name: nameAt(c, s.turn)}]; s.turn = 1 - s.turn; } }
                if (!s.over && (s.v === 'pong' || s.v === 'achi') && s.n >= V.max) end(s, -1, 'nul'); return info;
            },
            ai(s, c, level, X) {
                const L = legal(s), {rand} = X; if (L.length < 2) return L[0] || null; if (s.v === 'pong' || s.v === 'achi') return rand() < ERR[level] ? pick(L, rand) : exact(s, rand);
                if (laying(s) && s.v === 'seega') return level === 'facile' ? pick(L, rand) : {p: level === 'difficile' && L.length < 7 ? settle(s, X.ms || 750, rand) : sow(s, X.ms || (level === 'moyen' ? 60 : 800), rand)};
                if (rand() < ({seega: {moyen: .08}, kono: {facile: .5, moyen: .06}}[s.v]?.[level] || 0)) return pick(L, rand); const F = quick(s); if (s.v === 'kono') { F.n = s.n; F.m = [[0, 0], [0, 0]]; F.b.forEach((z, i) => { if (z >= 0) GK.flip(F, i, z); }); }
                const m = s.v === 'kono' && level === 'facile' ? stroll(F, rand) : BR[s.v].bestMove(F, {level, rand, ms: X.ms}).move; if (!m) return pick(L, rand);
                if (s.v === 'seega') return m.f < 0 ? {stop: 1} : {f: m.f, t: m.p[0]}; if (s.v === 'yote') return m.f < 0 ? {p: m.t} : m.c < 0 || m.x < 0 ? {f: m.f, t: m.t} : {f: m.f, t: m.t, x: m.x}; return {f: m.f, t: m.t};
            },
            result(s, c) {
                const w = s.win, a = nameAt(c, w), b = nameAt(c, 1 - w), x = nameAt(c, s.stuck), n = VAR[s.v].max, nul = w < 0, k = s.v === 'kono';
                const text = {bloque: ['{b} ne peut plus bouger : {a} gagne !', {a, b}], file: ['{a} a aligné trois pions : gagné !', {a}], tout: ['{b} n’a plus de pion : {a} gagne !', {a, b}], seul: ['{b} n’a plus assez de pions pour prendre : {a} gagne !', {a, b}], arrive: ['{a} occupe les sept places de {b} : gagné !', {a, b}], peu: ['Trois pions ou moins chacun : partie nulle.', {}], nul: ['{n} coups sans gagnant : partie nulle.', {n}],
                    pas: nul ? ['{n} coups joués, autant de pions arrivés et autant de pas à faire : partie nulle.', {n}] : ['{n} coups joués et autant de pions arrivés, mais {a} a moins de pas à faire : gagné !', {n, a}],
                    lent: k ? ['{n} coups joués : {a} a le plus de pions arrivés et gagne !', {n, a}] : nul ? ['Aucune prise depuis {n} coups, et autant de pions chacun : partie nulle.', {n}] : ['Aucune prise depuis {n} coups : {a} a le plus de pions et gagne !', {n, a}], coince: nul ? ['{x} ne peut plus jouer, et chacun a autant de pions : partie nulle.', {x}] : ['{x} ne peut plus jouer : {a} a le plus de pions et gagne !', {x, a}]}[s.why];
                return {win: nul ? [] : [w], draw: nul, text: text || ['Partie nulle', {}], ...(s.v === 'yote' || s.v === 'seega' ? {pts: [total(s, 0), total(s, 1)]} : k ? {pts: [arrived(s, 0), arrived(s, 1)]} : {})};
            },
            score: (s, c, p) => (s.v === 'yote' || s.v === 'seega' ? total(s, p) : s.v === 'kono' ? arrived(s, p) : null),
            status(s, c) {
                const name = nameAt(c, s.turn), me = s.turn; if (isAi(c, me)) return ['{name} réfléchit.', {name}]; if (s.v === 'pong' || s.v === 'achi') return [s.hand[me] ? 'À {name} : touche un point libre pour poser un pion.' : 'À {name} : touche le pion à faire glisser vers le point libre.', {name}]; if (s.v === 'yote' && s.hand[me]) return ['À {name} : touche une case libre pour poser un pion, ou un de tes pions pour le déplacer.', {name}];
                if (s.v === 'seega' && laying(s)) return [s.k ? 'À {name} : pose encore un pion.' : 'À {name} : pose deux pions, où tu veux sauf au milieu.', {name}]; if (s.chain >= 0) return ['À {name} : ton pion peut prendre encore. Continue, ou finis ton tour.', {name}]; return ['À {name} : touche un de tes pions, puis la case où aller.', {name}];
            },
            tell(s, m) {
                if (m.stop) return ['finit son tour', {}]; if (m.p != null) return ['pose un pion en {a}', {a: cell(s, m.p)}]; const a = cell(s, m.f), b = cell(s, m.t), j = s.v === 'yote' ? jumped(m.f, m.t) : null;
                if (j != null) return m.x === 99 ? ['de {a} à {b}, prend en {c} et un pion de la réserve', {a, b, c: cell(s, j)}] : m.x != null ? ['de {a} à {b}, prend en {c} et en {d}', {a, b, c: cell(s, j), d: cell(s, m.x)}] : ['de {a} à {b}, prend en {c}', {a, b, c: cell(s, j)}];
                let n = 0; if (s.v === 'seega') { const q = s.b.slice(); q[m.f] = -1; n = bites(q, m.t, s.turn).length; } return n > 1 ? ['de {a} à {b}, {n} pions pris', {a, b, n}] : n ? ['de {a} à {b}, un pion pris', {a, b}] : ['de {a} à {b}', {a, b}];
            },
            points(s, c, sel) {
                if (s.over) return []; const V = VAR[s.v], out = [], me = s.turn, L = legal(s), add = (i, k, label, id = `c${i}`) => { const [x, y] = V.P[i]; out.push({id, x, y, r: k === 'pick' && s.b[i] < 0 ? V.r * .9 : V.r * .8, k, label}); };
                if (s.v === 'pong' || (s.v === 'achi' && !s.hand[me])) { for (const m of L) add(m.f, 'pick', ['Glisser de {a} à {b}', {a: cell(s, m.f), b: cell(s, m.t)}]); return out; }
                if (sel && typeof sel === 'object') { add(sel.f, 'sel', ['Mon pion en {a}', {a: cell(s, sel.f)}]); for (const m of L) if (m.f === sel.f && m.t === sel.t && m.x != null && m.x !== 99) add(m.x, 'take', ['Retirer aussi le pion en {a}', {a: cell(s, m.x)}]); return out; }
                const f = s.chain >= 0 ? s.chain : typeof sel === 'string' && s.b[Number(sel.slice(1))] === me ? Number(sel.slice(1)) : -1;
                if (f >= 0) { const T5 = new Set(L.filter(m => m.f === f).map(m => m.t)); add(f, 'sel', ['Mon pion en {a}', {a: cell(s, f)}]); for (const t of T5) { const q = s.b.slice(); q[f] = -1; const hit = s.v === 'yote' ? jumped(f, t) != null : s.v === 'seega' && bites(q, t, me).length > 0; add(t, 'go', hit ? ['Prendre en allant en {b}', {b: cell(s, t)}] : ['Aller en {b}', {b: cell(s, t)}]); } }
                if (s.chain >= 0) { out.push({id: 'fin', k: 'btn', main: true, label: ['Finir mon tour', {}]}); return out; }
                for (const i of new Set(L.filter(m => m.f != null && m.f !== f).map(m => m.f))) add(i, 'pick', ['Mon pion en {a}', {a: cell(s, i)}]); if (f < 0) for (const m of L) if (m.p != null) add(m.p, 'pick', ['Poser un pion en {a}', {a: cell(s, m.p)}]); return out;
            },
            tap(s, c, id, sel) {
                const L = legal(s); if (id === 'fin') return s.chain >= 0 ? {move: {stop: 1}} : {sel: null}; const i = Number(String(id).slice(1)), me = s.turn;
                if (s.v === 'pong' || (s.v === 'achi' && !s.hand[me])) { const m = L.find(x => x.f === i); return m ? {move: m} : {sel: null, say: 'Ce pion ne peut pas bouger.'}; }
                if (sel && typeof sel === 'object') { const m = L.find(x => x.f === sel.f && x.t === sel.t && x.x === i); return m ? {move: m} : {sel: null}; }
                if (s.b[i] === me) { if (s.chain >= 0) return {sel: null}; const can = L.some(m => m.f === i); return {sel: String(sel) === id || !can ? null : id, say: can ? '' : 'Ce pion ne peut pas bouger.'}; }
                const f = s.chain >= 0 ? s.chain : sel ? Number(String(sel).slice(1)) : -1, M = f >= 0 ? L.filter(m => m.f === f && m.t === i) : []; if (M.length > 1) return {sel: {id: `c${f}`, f, t: i}, say: 'Une prise en donne deux : touche le second pion à retirer.'}; if (M.length) return {move: M[0]};
                const p = f < 0 && L.find(m => m.p === i); return p ? {move: p} : {sel: null};
            },
        };
    }

    /* ═════════ LES DESSINS de konane, du lièvre et des jeux du sable. À plat, comme le surakarta : aplats, traits noirs, ombre bleue décalée ═════════ */
    /** « Le plateau » choisi : sa couleur, et celle des traits qu'on lit dessus */
    const skin = (D, c) => { const C = D.C, face = c.board === 'noir' ? '#080808' : c.board === 'bleu' ? C.pale : c.board === 'mien' && c.boardc ? c.boardc : C.paper, own = face === C.paper || face === C.pale; return {face, trait: own || c.line ? C.line : D.ink(face), soft: face === C.paper ? C.mid : D.mixColor(face, own ? C.blue : D.ink(face), .3)}; };
    /** les deux joueurs, en haut, alignés sur les bords du plateau (x0 à x1) : le nom, une petite ligne, un nombre ; l'ombre bleue dit à qui c'est */
    const SEAT = (x0, x1) => { const w = (x1 - x0 - 36) / 2; return [x0, x1 - w].map(x => ({x, y: 14, w, h: 92})); };
    const seats = (g, v, S, on, L) => L.forEach((o, k) => { const p = S[k], i = o.p ?? k; v.D.plate(g, p.x, p.y, p.w, p.h, {name: v.names[i] || String(i + 1), color: v.colors[i] || v.D.C.grey, on: on === i, k: v.big ? 1.12 : 1, ...o}); if (o.pic) o.pic(p.x + p.h * .46, p.y + p.h / 2, p.h * .42); });
    /** les lettres dessous et les chiffres à gauche, comme dans « 📜 Les coups » ; à droite si l'ombre du plateau part à gauche */
    const axes = (g, v, xs, ys, x, y) => { const {sx, sy, sk} = v.D.C, o = {c: v.D.C.grey, w: 700}, s = v.size(20); if (sx < 0) x = 1000 - x; if (sy > 0 && sk > 1) y += Math.min(9, (sk - 1) * 12); xs.forEach((q, i) => v.D.txt(g, String.fromCharCode(65 + i), q, y, s, o)); ys.forEach((q, i) => v.D.txt(g, String(ys.length - i), x, q, s, o)); };
    /** le chemin d'un coup, en pointillé : bleu pour le dernier coup, vert pour un conseil */
    const trail = (g, v, a, b, w, hint) => v.D.line(g, [a, b], {color: hint ? v.D.C.ok : v.D.C.blue, w, dash: hint ? [w * 2, w * 1.2] : [w, w * 1.2]});
    /** un œuf, centré en 0 : un galet ; avec sa fente à dents, un coquillage */
    const egg = (g, r) => { g.beginPath(); g.moveTo(-r, 0); for (const [a, b, c, d, e, f] of [[-1, -.89, -.1, -.8, .45, -.61], [.85, -.44, 1, -.21, 1, 0], [1, .21, .85, .44, .45, .61], [-.1, .8, -1, .89, -1, 0]]) g.bezierCurveTo(a * r, b * r, c * r, d * r, e * r, f * r); g.closePath(); }, teeth = (g, r) => { g.fillStyle = '#080808'; g.fillRect(-r * .8, -r * .1, r * 1.6, r * .2); for (let i = -3; i < 4; i++) g.fillRect(r * (i * .22 - .055), -r * .24, r * .11, r * .48); };
    /** un coquillage posé sur le plateau, avec son ombre */
    const shell = (g, D, x, y, r) => { const C = D.C, d = C.flat ? 0 : r * .18 * Math.min(1.6, C.sk); for (const k of d ? [1, 0] : [0]) { g.save(); g.translate(x + k * d * C.sx, y + k * d * C.sy); g.rotate(-1.22); g.lineWidth = Math.max(1.8, r * .12) * C.k; egg(g, r); g.fillStyle = k ? C.shade : '#ffffff'; g.strokeStyle = k ? C.shade : C.line; g.fill(); g.stroke(); if (!k) teeth(g, r); g.restore(); } };
    const between = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];

    /* ── 🌋 Konane ── lu dans les règles : la place du plateau, les pions sautés par un coup, les lettres trouvées ── */
    {
        const {lay, over, seen} = API.konane, stamp = {key: '', L: []}; // stamp : les petits pions d'un grand plateau, dessinés une fois par camp
        /** le plateau : des cases carrées, et dans chacune un petit carré qu'on voit quand le pion n'est plus là */
        function ground(g, c, v) {
            const {D} = v, {R, C: K, S, bw, bh, X0, Y0, XY} = lay(c), {face, trait, soft} = skin(D, c), q = Math.max(4, S * .07), w = S > 70 ? 3 : 2.4;
            D.box(g, X0, Y0, bw, bh, {fill: face, lw: 6, shadow: 12});
            for (let i = 0; i < R * K; i++) { const [x, y] = XY(i); if (c.fill && c.fill !== 'uni' && !v.contrast && (Math.floor(i / K) + i % K) % 2) D.motif(g, null, c.fill, [x - S / 2, y - S / 2, S, S], {color: c.fillc || soft, step: S / Math.round(S / 11), lw: 2}); g.fillStyle = soft; g.fillRect(x - q, y - q, 2 * q, 2 * q); }
            for (let k = 1; k < K; k++) D.line(g, [[X0 + k * S, Y0], [X0 + k * S, Y0 + bh]], {w, color: trait}); for (let r = 1; r < R; r++) D.line(g, [[X0, Y0 + r * S], [X0 + bw, Y0 + r * S]], {w, color: trait});
            D.box(g, X0, Y0, bw, bh, {fill: '', lw: 6}); axes(g, v, Array.from({length: K}, (_, k) => X0 + (k + .5) * S), Array.from({length: R}, (_, r) => Y0 + (r + .5) * S), X0 - 30, Y0 + bh + 38);
        }
        /** le nom à trouver : une case hachurée par lettre cachée ; trouvé, le portrait et le nom entier */
        function band(g, s, c, v, y) {
            const {D} = v, C = D.C, m = seen(s), who = v.people[0]; if (!m) return D.txt(g, v.T('Pas de nom à trouver cette fois'), 500, y + 36, v.size(26), {c: C.grey, w: 700, m: 900});
            if (m.all) return D.plate(g, 210, y, 580, 80, {color: C.pale, person: who, name: s.mot.t, sub: s.mot.by >= 0 ? v.T('Trouvé par {name}', {name: v.names[s.mot.by] || ''}) : v.T('L’ancêtre à trouver'), k: v.big ? 1.25 : 1.13});
            const n = m.chars.length, w = Math.min(58, 944 / n), X = 500 - n * w / 2, fresh = new Set(v.last?.n ? s.mot.o.slice(m.n - v.last.n, m.n) : []);
            m.chars.forEach((ch, i) => { const x = X + i * w; if (ch === ' ') return; if (ch !== null && !/\p{L}/u.test(ch)) return D.txt(g, ch, x + w / 2, y + 36, w * .66); const h = Math.min(72, w * 1.36), Y = y + 36 - h / 2; D.box(g, x + 2, Y, w - 4, h, {fill: ch === null ? C.soft : fresh.has(i) ? C.pale : C.paper, lw: 3, motif: ch === null ? 'hachures' : '', step: 9}); if (ch !== null) D.txt(g, ch, x + w / 2, y + 38, w * .7); });
        }
        API.konane.shell = shell;
        API.konane.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, z = lay(c), {S, XY} = z, r = S * .36, mv = v.m && v.m.nom == null && v.t < 1 && v.prev ? v.m : null, was = mv ? v.prev : s, me = was.turn, line = c.board === 'noir' ? '#ffffff' : '', way = Math.min(9, S * .09), gone = mv && mv.n ? over(mv) : [], half = Math.max(z.bw, 760) / 2, sit = SEAT(500 - half, 500 + half); v.cache('fond', h => ground(h, c, v));
            // sur un plateau sombre, un cercle dans chaque pion : un pion noir n'y passe pas pour une case vide
            const mer = c.piece === 'mer', sign = v.sign && !mer, dark = D.ink(skin(D, c).face) === '#ffffff', one = (h, x, y, w, q) => (mer && w ? shell(h, D, x, y, q * 1.08) : D.pawn(h, x, y, c.piece === 'losange' ? q * .9 : q, {color: mer ? '#080808' : v.colors[w] || (w ? '#ffffff' : '#080808'), shape: c.piece === 'carre' || c.piece === 'losange' ? c.piece : '', sign: sign ? w + 1 : 0, ring: !sign && (c.piece === 'jeton' || dark), line})), pion = (x, y, w, q = r) => one(g, x, y, w, q);
            if (S < 64) { const k = 2 * (g.getTransform?.()?.a || 1), key = JSON.stringify([r, k, c.piece, v.colors, sign, line, C]); if (stamp.key !== key) { stamp.key = key; stamp.L = [0, 1].map(w => D.off(4 * r, 4 * r, h => one(h, 2 * r, 2 * r, w, r), k)); } }
            const sq = c.piece === 'carre', mark = (x, y, k) => D.mark(g, x, y, sq && k !== 'go' ? r * 1.14 : r, k, sq);
            // le dernier coup : d'où vient le pion, par-dessus qui il est passé
            const cur = mv || (v.print ? null : v.last), spot0 = i => { const [x, y] = XY(i), q = Math.min(13, S * .13); D.box(g, x - q, y - q, 2 * q, 2 * q, {fill: C.paper, line: C.blue, lw: Math.min(4, S * .05)}); };
            if (cur?.x != null) { if (!mv) spot0(cur.x); } else if (cur?.n) { trail(g, v, XY(cur.f), XY(cur.t), way); spot0(cur.f); }
            was.b.forEach((w, i) => { if (w < 0 || (mv && (i === mv.f || i === mv.x || gone.includes(i)))) return; const [x, y] = XY(i); if (S < 64) D.put(g, stamp.L[w], x - 2 * r, y - 2 * r); else pion(x, y, w); });
            if (cur?.n && !mv) mark(...XY(cur.t), 'last');
            for (const p of v.pts) if (p.k === 'sel' || p.k === 'go') mark(p.x, p.y, p.k); else if (c.help && v.sel == null) mark(p.x, p.y, 'sel'); // les pions qui peuvent sauter
            if (v.hint && !mv) { if (v.hint.x == null) trail(g, v, XY(v.hint.f), XY(v.hint.t), way, true); mark(...XY(v.hint.x ?? v.hint.f), 'hint'); }
            const count = c.count ? (mv ? was.cap : s.cap) : null, won = s.over && !mv; seats(g, v, sit, v.print ? -1 : won ? 1 - s.turn : me, [0, 1].map(i => ({sub: count ? v.T('Pions pris') : '', value: count ? count[i] : null, vw: 96, ...(c.piece === 'mer' ? {color: i ? '#ffffff' : '#080808'} : {})})));
            if (c.mot) band(g, mv ? was : s, c, v, z.H1);
            if (!mv) return;
            // le saut ; chaque pion sauté glisse vers celui qui le prend
            const to = i => [sit[i].x + sit[i].w - 52, sit[i].y + 46], slide = (i, w, by, k) => { if (k < 1) pion(...between(XY(i), to(by), D.ease(k)), w, r * (1 - .3 * k)); };
            if (mv.x != null) return slide(mv.x, me, me, v.t);
            const J = 330 * mv.n / (330 * mv.n + 170), u = Math.min(1, v.t / J); gone.forEach((i, j) => { const t0 = J * (j + .6) / mv.n; slide(i, 1 - me, me, v.t < t0 ? 0 : Math.min(1, (v.t - t0) / Math.min(.4, 1 - t0))); });
            const q = u * mv.n, a = Math.min(mv.n - 1, Math.floor(q)), d = (mv.t - mv.f) / mv.n; pion(...between(XY(mv.f + d * a), XY(mv.f + d * (a + 1)), D.ease(q - a)), me, r * 1.1);
        };
    }

    /* ── 🐇 Le lièvre et les trois chiens ── lu dans les règles : le terrain (board), les noms (called), des gardes ou des chiens (men) ── */
    {
        const {board, men, called, holes} = API.lievre, W = '#ffffff', N = '#080808';
        /** un pictogramme : des formes à plat cernées de noir, dans un carré de −1 à 1 ; [points ou [x, y, rayon], couleur, sans contour] */
        const picto = (g, x, y, r, L) => { g.save(); g.lineJoin = 'miter'; g.miterLimit = 2.4; g.strokeStyle = N; g.lineWidth = r * .085; for (const [p, fill, bare] of L) { g.beginPath(); if (typeof p[0] === 'number') g.arc(x + p[0] * r, y + p[1] * r, p[2] * r, 0, 7); else { p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * r, y + b * r)); g.closePath(); } g.fillStyle = fill; g.fill(); if (!bare) g.stroke(); } g.restore(); };
        const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], both = p => [p, p.map(([a, b]) => [-a, b])], dot = (x, y, q = .075) => box(x - q, y - q, x + q, y + q);
        const HARE = [...both([[.03, -.06], [.25, -.86], [.41, .04]]).map(p => [p, W]), [[0, .24, .44], W], [dot(-.17, .14), N, 1], [dot(.17, .14), N, 1], [[[-.1, .3], [.1, .3], [0, .42]], N, 1]];
        /** la tête d'un chien, des oreilles qui tombent ; k : sa robe */
        const dog = k => { const [a, b] = both([[.34, -.46], [.78, -.36], [.74, .22], [.46, .14]]), dark = k === 'noir', half = k === 'moitie', patch = k === 'tache', ear = dark ? W : N; return [[b, half ? N : ear], [a, half ? W : ear], [box(-.44, -.56, .44, .4), dark ? N : W], ...(half ? [[box(0, -.56, .44, .4), N]] : patch ? [[box(.06, -.44, .4, -.08), N, 1]] : []), [box(-.26, .04, .26, .62), W], [box(-.13, .04, .13, .22), N, 1], [dot(-.22, -.24), dark ? W : N, 1], [dot(.22, -.24), dark || half || patch ? W : N, 1]]; };
        const KEPI = [[[[-.62, -.3], [-.32, -.66], [.32, -.66], [.62, -.3], [.48, .1], [-.48, .1]], W], [box(-.48, .08, .48, .28), 'bleu'], [[[-.48, .28], [.48, .28], [.32, .52], [-.32, .52]], N]], HAT = [[[[-.32, -.72], [.32, -.72], [.42, -.16], [-.42, -.16]], W], [box(-.42, -.3, .42, -.14), N], [box(-.82, -.14, .82, .04), W]], COATS = ['blanc', 'moitie', 'noir'];
        /** une pièce : i de 0 à 2, un chien ou un garde ; 3, le lièvre ou le braconnier (o.who : l'ancêtre choisi) */
        function piece(g, D, x, y, r, i, o = {}) {
            const col = o.color || D.C.paper, hare = i === 3; if (!o.bare) D.pawn(g, x, y, r, {color: col, person: hare && o.men ? o.who : null, depth: o.depth, sign: hare && o.men && o.who ? o.sign : 0});
            if (o.men) { if (hare && o.who) { if (o.bare) D.face(g, x, y, r, o.who, {sq: true, bg: col}); return; } picto(g, x, y, r * .86, (hare ? HAT : KEPI).map(([p, f, b]) => [p, f === 'bleu' ? D.C.blue : f, b])); D.txt(g, hare ? '?' : String(i + 1), x, y + r * (hare ? .42 : -.23), r * (hare ? .64 : .47), {c: hare ? D.ink(col) : N}); }
            else picto(g, x, y, r * .88, hare ? HARE : dog(!o.coat || o.coat === 'trois' ? COATS[i] : o.coat));
        }
        /** un nom dans sa boîte (m : sa largeur maxi), sur deux lignes s'il est trop long pour une */
        function label(g, D, t, x, y, s, m) {
            const font = q => { g.font = `800 ${q}px ${D.F}`; }, len = q => g.measureText(q).width, W = String(t).replace(/-/g, '- ').split(' '), one = l => l.reduce((a, b) => a + (a && !a.endsWith('-') ? ' ' : '') + b, ''); g.save(); font(s); m -= s * .84; let L = [String(t)];
            if (len(L[0]) > m) { let top = 1e9; for (let i = 1; i < W.length; i++) { const z = [one(W.slice(0, i)), one(W.slice(i))], q = Math.max(...z.map(len)); if (q < top) { top = q; L = z; } } } const long = Math.max(...L.map(len)), k = s * Math.min(1, m / long); g.restore();
            const w = Math.min(m, long) + s * .84, h = k * (.34 + 1.1 * L.length), Y = y - s * .71; D.box(g, x - w / 2, Y, w, h, {lw: 2.5}); L.forEach((q, i) => D.txt(g, q, x, Y + k * (.76 + i * 1.1), k));
        }
        /** le terrain : une pointe à chaque bout, des ronds reliés par des traits épais */
        function ground(g, c, v) {
            const {D} = v, C = D.C, B = board(holes(c)), {r, e, dx, dy, Y0, n, m, E, XY} = B, {face, trait, soft} = skin(D, c), [x0] = XY(0), d = r + e, L = x0 - d, T = Y0 - dy - d, w = Math.max(0, dy - dx), a = x0 + dy - w - .414 * d, b = .414 * d + w, q = (x, y) => [[x, Y0 - y], [1000 - x, Y0 - y], [1000 - x, Y0 + y], [x, Y0 + y]], [p1, p2, p3, p4] = q(L, b), [t1, t2, t3, t4] = q(a, dy + d);
            D.outline(g, z => { [t1, t2, p2, p3, t3, t4, p4, p1].forEach(([x, y], i) => (i ? z.lineTo(x, y) : z.moveTo(x, y))); z.closePath(); }, {fill: face, lw: 6, shadow: 14, motif: c.fill === 'uni' || v.contrast ? '' : c.fill, mc: c.fillc || soft, step: 22, mw: 2.6, box: [L, T, 1000 - 2 * L, 2 * (dy + d)]});
            for (const [i, j] of E) D.line(g, [XY(i), XY(j)], {w: n === 17 ? 11 : 13, color: c.way || trait}); for (let i = 0; i < n; i++) D.outline(g, z => z.arc(...XY(i), r, 0, 7), {fill: C.paper, lw: 5, line: trait});
            axes(g, v, Array.from({length: m + 2}, (_, k) => x0 + k * dx), [-1, 0, 1].map(k => Y0 + k * dy), Math.max(14, L - 20), Y0 + dy + d + 40);
        }
        API.lievre.piece = piece;
        API.lievre.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, B = board(s.n), {XY} = B, r = B.r * .84, mv = v.m && v.t < 1 && v.prev ? v.m : null, now = mv ? v.prev : s, g0 = men(c), hound = 1 - s.hare, who = g0 && c.who ? v.people[0] : null, {trait} = skin(D, c); v.cache('fond', h => ground(h, c, v));
            const one = (i, x, y, q, o) => piece(g, D, x, y, q, i, {men: g0, who, coat: c.coat, color: v.colors[i === 3 ? s.hare : hound] || C.grey, sign: v.sign ? 2 : 0, ...o}), cur = mv || (v.print ? null : v.last);
            // le dernier coup : le chemin redevient blanc, avec un pointillé bleu
            const lane = (m, hint) => { D.line(g, [XY(m.f), XY(m.t)], {color: C.paper, w: 22}); trail(g, v, XY(m.f), XY(m.t), 8, hint); for (const i of [m.f, m.t]) D.outline(g, z => z.arc(...XY(i), B.r, 0, 7), {fill: C.paper, lw: i === m.t && !mv && !hint ? 9 : 5, line: i === m.t && !mv && !hint ? C.paper : trait}); };
            if (cur) { lane(cur); if (!mv) { const [x, y] = XY(cur.f); D.box(g, x - 12, y - 12, 24, 24, {fill: C.paper, line: C.blue, lw: 4}); } } if (v.hint && !mv) lane(v.hint, true);
            const gone = mv ? (mv.k < 0 ? 3 : mv.k) : -1, at = i => (i === 3 ? now.h : now.d[i]), tags = () => { if (c.names) for (let i = 0; i < 4; i++) { if (i === gone) continue; const [x, y] = XY(at(i)); label(g, D, called(c, i, v.people), x, y + B.r + 2, v.size(20), B.dx - 8); } };
            for (let i = 0; i < 4; i++) if (i !== gone) one(i, ...XY(at(i)), r);
            if (cur && !mv && !v.hint) D.mark(g, ...XY(cur.t), r, 'last'); if (v.sel == null && !mv) for (const p of v.pts) if (p.k === 'pick') D.mark(g, p.x, p.y, r, 'sel');
            for (const p of v.pts) if (p.k === 'sel' || p.k === 'go') D.mark(g, p.x, p.y, r, p.k); if (v.hint && !mv) D.mark(g, ...XY(v.hint.f), r, 'hint'); if (s.why === 'bloque' && !mv && !v.print) D.mark(g, ...XY(s.h), r, 'take'); tags();
            const won = s.over && !mv, lazy = now.still > 1 && !won, dogs = lazy ? v.T('Sans avancer : {n} sur {max}', {n: now.still, max: s.max}) : v.T(g0 ? 'Les gardes champêtres' : 'Les chiens'), pic = i => (x, y, q) => one(i, x, y, q, {bare: true}), on = v.print ? -1 : won ? (s.why === 'bloque' ? hound : s.hare) : now.turn;
            seats(g, v, SEAT(50, 950), on, [{p: hound, text: ' ', sub: dogs, pic: pic(0)}, {p: s.hare, text: ' ', sub: v.T(g0 ? 'Le braconnier' : 'Le lièvre'), pic: pic(3)}]);
            if (mv) { const h = gone === 3 && c.hop ? Math.sin(v.t * Math.PI) * 34 : 0, [x, y] = between(XY(mv.f), XY(mv.t), D.ease(v.t)); one(gone, x, y - h, r * (1 + h / 500), {depth: r * .2 + h * .3}); }
        };
    }

    /* ── 🏝 Les jeux du sable ── lu dans les règles : les cinq plateaux (VAR : places, voisins, taille), le pion sauté au yoté, les trois pions à la file de l'achi ── */
    {
        const {VAR, jumped, aligned, arrived, total} = API.sable, W = '#ffffff', N = '#080808', FORM = {pong: 'traits', yote: 'trous', seega: 'cases', achi: 'traits', kono: 'traits'};
        const formOf = c => (c.shape && c.shape !== 'auto' ? c.shape : FORM[c.variant] || 'traits'), round = ([x, y], r) => g => g.arc(x, y, r, 0, 7);
        /** un pion : un rond à la couleur du joueur ; dedans, un cercle, ou un coquillage, un galet, des bâtonnets (what : 0, 1, 2), ou un portrait */
        function piece(g, D, x, y, r, {kind, color, what, who, sign, ...o}) {
            const small = r < 20, pic = who && typeof who === 'object' && who.img; D.pawn(g, x, y, r, {color, ring: kind === 'jeton' && !sign, person: kind === 'portrait' && !small ? who : null, sign: kind === 'mer' || small ? 0 : sign, ...o});
            if (kind === 'portrait' && pic && !small) { g.save(); g.lineWidth = r * .16; g.strokeStyle = color; g.beginPath(); g.arc(x, y, r * .8, 0, 7); g.stroke(); g.lineWidth = r * .07; g.strokeStyle = N; g.beginPath(); g.arc(x, y, r * .72, 0, 7); g.stroke(); g.restore(); }
            if (kind !== 'mer' || small) return; g.save(); g.translate(x, y); g.rotate([-1.22, -.4, -.6][what]); g.lineJoin = 'miter'; g.strokeStyle = N; g.lineWidth = r * .09;
            if (what === 2) for (const q of [-.27, .27]) { g.beginPath(); g.rect(-r * .62, r * (q - .15), r * 1.24, r * .3); g.fillStyle = W; g.fill(); g.stroke(); }
            else { egg(g, r * .7); g.fillStyle = what ? N : W; g.fill(); g.stroke(); if (!what) teeth(g, r * .7); } g.restore();
        }
        const half = V => Math.max((V.w - 1) * V.s + 2 * V.e, 760) / 2;
        /** le plateau, dans son cadre s'il a des cases, une couleur ou un motif ; sinon, des traits sur la page */
        function ground(g, c, v) {
            const {D} = v, k = VAR[c.variant] ? c.variant : 'pong', V = VAR[k], {P, w, h, s: S, e, y0} = V, form = formOf(c), x0 = 500 - (w - 1) * S / 2, bw = (w - 1) * S + 2 * e, bh = (h - 1) * S + 2 * e, X0 = x0 - e, Y0 = y0 - e, {face, trait, soft} = skin(D, c), fill = c.fill && c.fill !== 'uni' && !v.contrast ? c.fill : '', big = S < 200, grid = form === 'cases' && big, box = grid || fill || (form === 'trous' && big) || (c.board && c.board !== 'blanc');
            if (box) D.box(g, X0, Y0, bw, bh, {fill: face, lw: 6, shadow: 14, motif: fill, mc: c.fillc || soft, step: 22, mw: 2.6});
            if (grid) { if (k === 'kono') { g.fillStyle = face === D.C.paper ? D.C.pale : face === D.C.pale ? D.C.paper : D.mixColor(face, D.ink(face), .2); P.forEach(([x, y], i) => { if (i % 2) g.fillRect(x - S / 2, y - S / 2, S, S); }); } for (let i = 1; i < w; i++) D.line(g, [[X0 + i * S, Y0], [X0 + i * S, Y0 + bh]], {w: 4, color: trait}); for (let i = 1; i < h; i++) D.line(g, [[X0, Y0 + i * S], [X0 + bw, Y0 + i * S]], {w: 4, color: trait}); D.box(g, X0, Y0, bw, bh, {fill: '', lw: 6}); }
            const q = box ? e : V.r + 6; axes(g, v, Array.from({length: w}, (_, i) => x0 + i * S), Array.from({length: h}, (_, i) => y0 + i * S), x0 - q - 30, y0 + (h - 1) * S + q + 38);
            if (c.fam) { const a = half(V); D.box(g, 500 - a, V.H + 2, 2 * a, 72, {fill: N, lw: 5, shadow: 9}); D.txt(g, /famille|cousin/i.test(c.fam) ? c.fam : v.T('La famille {name}', {name: c.fam}), 500, V.H + 39, v.size(38), {c: W, m: 2 * a - 60}); }
        }
        API.sable.piece = piece;
        API.sable.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, V = VAR[s.v], {P} = V, form = formOf(c), r = V.r * .88, {face, trait} = skin(D, c), mv = v.m && v.t < 1 && v.prev && !v.m.stop ? v.m : null, now = mv ? v.prev : s, me = now.turn, u = D.ease(v.t), cur = mv || (v.print || v.last?.stop ? null : v.last), tip = !mv && v.hint && !v.hint.stop ? v.hint : null, plan = !mv && v.sel && typeof v.sel === 'object' ? v.sel : null, sit = SEAT(500 - half(V), 500 + half(V)), line = c.board === 'noir' ? W : '', trace = c.trace !== false;
            v.cache('fond', h => ground(h, c, v));
            // les traits ; celui du dernier coup est remplacé par un pointillé bleu, celui d'un conseil par un pointillé vert
            const ways = [cur && !plan && trace && [cur], tip && [tip, true], plan && [plan]].filter(z => z && z[0].f != null), skip = new Set(); for (const [m] of ways) { const j = s.v === 'yote' ? jumped(m.f, m.t) : null; for (const [a, b] of j == null ? [[m.f, m.t]] : [[m.f, j], [j, m.t]]) skip.add(Math.min(a, b) * 99 + Math.max(a, b)); }
            if (form === 'traits' || V.s > 200 || s.v === 'kono' && form === 'trous') V.near.forEach((l, i) => l.forEach(j => { if (j > i && !skip.has(i * 99 + j)) D.line(g, [P[i], P[j]], {w: V.s > 200 ? 12 : 9, color: trait}); }));
            if (form !== 'traits' || !v.contrast) for (const [m, hint] of ways) trail(g, v, P[m.f], P[m.t], 9, hint); else for (const [m, hint] of ways) trail(g, v, P[m.f], P[m.t], 12, hint);
            // les places : un point, un rond ou une case ; aux cinq champs, une place à atteindre a la couleur de celui qui doit y arriver
            const goal = i => (s.v === 'kono' ? V.set.findIndex(l => l.includes(i)) : -1); P.forEach(([x, y], i) => {
                if (form === 'trous') D.outline(g, round([x, y], V.r), {fill: C.paper, lw: 4}); else if (form === 'cases' && V.s > 200) D.box(g, x - 72, y - 72, 144, 144, {fill: C.paper, lw: 4}); else if (form === 'traits') { g.fillStyle = trait; g.beginPath(); round([x, y], V.s > 200 ? 18 : 14)(g); g.fill(); }
                const w = goal(i); if (w >= 0) D.outline(g, round([x, y], 24), {fill: v.colors[1 - w] || C.grey, lw: 4, line: trait});
            });
            if (s.v === 'seega') D.cross(g, ...P[12], 24, {w: 8, color: form === 'trous' ? C.line : trait});
            const won = s.why === 'file' && !mv ? aligned(s.b, s.win) : null; if (won) D.line(g, [P[won[0]], P[won[2]]], {w: 30, color: C.blue});
            for (const [m, hint] of ways) if (!hint) { const [x, y] = P[m.f]; D.box(g, x - 13, y - 13, 26, 26, {fill: C.paper, line: C.blue, lw: 4}); }
            // les pions
            const who = v.people || [], coin = (x, y, w, n, q = r, o = {}) => piece(g, D, x, y, q, {kind: c.piece || 'jeton', color: v.colors[w] || C.grey, what: w ? (s.v === 'yote' ? 2 : 1) : 0, who: who.length ? who[(w * V.each + n) % who.length] : w * 5 + n, sign: v.sign ? w + 1 : 0, line, ...o}), gone = mv ? now.b.map((z, i) => (z === 1 - me && s.b[i] < 0 ? i : -1)).filter(i => i >= 0) : [], over = plan ? jumped(plan.f, plan.t) : -1;
            const halo = (x, y) => { if (form === 'traits') { g.fillStyle = c.board && c.board !== 'blanc' ? face : C.paper; g.beginPath(); g.arc(x, y, r * 1.2, 0, 7); g.fill(); } }, pts = mv ? [] : v.pts, own = pts.filter(p => p.k === 'sel' || (p.k === 'pick' && now.b[Number(p.id.slice(1))] === me)), free = pts.filter(p => p.k === 'pick' && !own.includes(p)), rings = v.sel == null && own.length < 8; if (!plan) for (const p of own) if (rings || p.k === 'sel') halo(p.x, p.y); if (tip) halo(...P[tip.f ?? tip.p]);
            now.b.forEach((w, i) => { if (w < 0 || (mv && mv.f === i) || gone.includes(i) || (plan && plan.f === i)) return; if (i === over) D.outline(g, round(P[i], r), {fill: C.paper, lw: 5, motif: 'hachures', step: 11}); else coin(...P[i], w, now.q[i]); });
            if (plan) { coin(...P[plan.t], me, now.q[plan.f]); D.mark(g, ...P[plan.t], r, 'sel'); }
            if (cur && !mv && !plan) D.mark(g, ...P[cur.t ?? cur.p], r, 'last');
            // les repères : ce qu'on peut toucher
            if (!plan) for (const p of own) if (rings || p.k === 'sel') D.mark(g, p.x, p.y, r, 'sel'); if (v.sel == null && free.length < 10) for (const p of free) D.mark(g, p.x, p.y, r, 'go'); for (const p of pts) if (p.k === 'go' || p.k === 'take') D.mark(g, p.x, p.y, r, p.k);
            if (tip) { D.mark(g, ...P[tip.f ?? tip.p], r, 'hint'); if (tip.x != null && tip.x !== 99) D.mark(g, ...P[tip.x], r, 'take'); }
            // les joueurs : le nom, les pions pris ou arrivés ; dessous, ceux qui restent à poser
            const eat = V.hand && s.v !== 'achi', q0 = Math.min(14, sit[0].w / 12 * .41), slot = (w, i) => [sit[w].x + q0 + 3 + i * sit[w].w / 12, 143], kind = c.piece === 'mer' || c.piece === 'portrait';
            seats(g, v, sit, v.print ? -1 : s.over && !mv ? s.win : me, [0, 1].map(w => ({...(eat ? {sub: v.T('Pions pris'), value: V.each - total(now, 1 - w), vw: 96} : s.v === 'kono' ? {sub: v.T('Pions arrivés, sur 7'), value: arrived(now, w), vw: 96} : {}), ...(kind ? {text: ' ', pic: (x, y, q) => coin(x, y, w, 0, q * .9, {depth: 0})} : {})})));
            for (const w of [0, 1]) for (let i = 0, n = now.hand[w] - (mv?.p != null && w === me ? 1 : 0); i < n; i++) coin(...slot(w, i), w, 0, q0);
            if (!mv) return;
            // le coup : le pion glisse ; un pion pris glisse vers celui qui le prend
            const to = [sit[me].x + sit[me].w - 52, sit[me].y + 46]; for (const i of gone) { const k = Math.max(0, v.t * 1.8 - .8); if (k < 1) coin(...between(P[i], to, D.ease(k)), 1 - me, now.q[i], r * (1 - .4 * k)); }
            if (mv.p != null) coin(...between(slot(me, now.hand[me] - 1), P[mv.p], u), me, V.each - now.hand[me], q0 + (r - q0) * u); else coin(...between(P[mv.f], P[mv.t], u), me, now.q[mv.f], r * 1.04);
        };
    }
    function copy(v) { return JSON.parse(JSON.stringify(v)); }

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD1 = API;
})(typeof window !== 'undefined' ? window : globalThis);
