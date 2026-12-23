/* LCNDA — 🎲 Jeux traditionnels, 1er lot : des plateaux du monde (les moteurs et les dessins ; les réglages et les règles sont dans app-jeu-trad1.js).
 * Chargé à la première partie (groupe « jeux-trad1 » de app-a-la-demande.js). Sans écran : essayé dans Node (tests/test-jeux-trad1.js).
 * Ce que chaque moteur donne : voir le haut de app-jeu-trad.js. window.LCNDA_JEUX_TRAD1 = {surakarta, …}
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
        const CLOTH = {indigo: ['#1b2f52', '#e9dcc0', '#c58b3c'], brun: ['#4a2817', '#e6cfa0', '#1f1410'], vert: ['#1f4a3a', '#ead9ae', '#c9853a'], rouge: ['#6e1d1d', '#f0dcb4', '#d79a3e']};
        function ground(g, c, v) {
            const {D} = v, z = geo(c), {n, S, e, X0, Y0} = z, t = CLOTH[c.cloth], far = (n - 1) * S, dark = c.wood === 'fonce', light = v.light !== 'sans';
            if (!t) D.wood(g, 0, 0, 1000, 900, '#7a5634', '#3f2814', 3, 5);
            else {
                g.fillStyle = t[0]; g.fillRect(0, 0, 1000, 900); const s = 84;
                for (let y = -s; y < 900 + s; y += s) for (let x = -s; x < 1000 + s; x += s) {
                    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; g.save(); g.translate(x + s / 2 + Math.cos(a) * s * .29, y + s / 2 + Math.sin(a) * s * .29); g.rotate(a); g.fillStyle = t[1]; g.beginPath(); g.ellipse(0, 0, s * .25, s * .15, 0, 0, 7); g.fill(); g.fillStyle = t[0]; g.beginPath(); g.ellipse(s * .02, 0, s * .15, s * .065, 0, 0, 7); g.fill(); g.restore(); }
                    g.fillStyle = t[2]; for (const [u, w] of [[x + s / 2, y + s / 2], [x, y]]) { g.beginPath(); g.arc(u, w, 5, 0, 7); g.fill(); }
                }
            }
            if (v.bg) { g.fillStyle = v.bg; g.fillRect(0, 0, 1000, 900); }
            // la planche : le carré et quatre ronds, d'un seul tenant
            const co = [[X0 - e, Y0 - e], [X0 + far + e, Y0 - e], [X0 - e, Y0 + far + e], [X0 + far + e, Y0 + far + e]], R = 2 * S + e + 30, shape = () => { g.beginPath(); for (const [x, y] of co) { g.moveTo(x + R, y); g.arc(x, y, R, 0, 7); } g.rect(X0 - 32, Y0 - 32, far + 64, far + 64); };
            g.save(); if (light) { g.shadowColor = `rgba(0,0,0,${(Number(c.shade) || 0) / 100})`; g.shadowBlur = 30; g.shadowOffsetY = 14; } g.fillStyle = dark ? '#6b4526' : '#d9b27a'; shape(); g.fill('nonzero'); g.restore();
            g.save(); shape(); g.clip('nonzero'); if (dark) D.wood(g, 0, 0, 1000, 900, '#7a4f2b', '#3d2410', 7); else D.wood(g, 0, 0, 1000, 900, '#e0bb85', '#8d5a2b', 7); g.restore();
            const base = v.line || (dark ? '#f0dcb4' : '#5f3d1e'), K = i => { const a = Math.min(i, n - 1 - i); return c.two && !v.line ? (a === 1 ? (dark ? '#ff9a7a' : '#b03a22') : a === 2 ? (dark ? '#8fc0ff' : '#1f4c8c') : base) : base; };
            const stroke = (col, draw) => { for (const [o, cl, wd] of [[1.6, dark ? 'rgba(0,0,0,.5)' : 'rgba(255,245,220,.75)', v.contrast ? 9 : 7], [0, col, v.contrast ? 7.4 : 5.4]]) { g.strokeStyle = cl; g.lineWidth = wd; g.beginPath(); draw(o); g.stroke(); } };
            for (const a of [1, 2]) { const r = a * S + e; co.forEach(([x, y], i) => { const A = [90, 180, 0, -90][i] * Math.PI / 180; stroke(K(a), o => { g.arc(x + o, y + o, r, A, A + Math.PI * 1.5); if (e) { const sx = x < 500 ? 1 : -1, sy = y < 450 ? 1 : -1; g.moveTo(x + sx * r + o, y + o); g.lineTo(x + sx * r + o, y + sy * e + o); g.moveTo(x + o, y + sy * r + o); g.lineTo(x + sx * e + o, y + sy * r + o); } }); }); }
            for (let i = 0; i < n; i++) { stroke(K(i), o => { g.moveTo(X0 + o, Y0 + i * S + o); g.lineTo(X0 + far + o, Y0 + i * S + o); }); stroke(K(i), o => { g.moveTo(X0 + i * S + o, Y0 + o); g.lineTo(X0 + i * S + o, Y0 + far + o); }); }
            if (light) D.light(g, 1000, 900, .3);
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
                v.cache('fond', h => ground(h, c, v)); const z = geo(c), {XY, S} = z, mv = v.m && v.t < 1 ? v.m : null, b = mv && v.prev ? v.prev.b : s.b, me = mv ? v.prev.turn : -1, r = S * .36, half = 2 * z.n;
                const pion = (x, y, w, k = r, i = 0) => { if (c.piece === 'mer') (w ? v.D.galet(g, x, y, k) : v.D.cauri(g, x, y, k * 1.1, -.5)); else v.D.piece(g, x, y, k, {kind: c.piece, color: v.colors[w] || (w ? '#7a2e2a' : '#efe3c8'), person: v.people.length ? v.people[(w * half + i) % v.people.length] : w * 6 + (i % 6), sign: v.sign ? w + 1 : 0}); };
                if (c.taken) for (let w = 0; w < 2; w++) { const lost = half - count(b, w); for (let i = 0; i < lost; i++) pion(w ? 962 : 38, (w ? 60 : 840) + (w ? 1 : -1) * i * Math.min(42, 780 / half), w, 17, i); }
                if (v.last && !mv && !v.print) { g.strokeStyle = 'rgba(255,196,0,.9)'; g.lineWidth = 5; for (const [i, k] of [[v.last.f, 12], [v.last.t, r + 9]]) { g.beginPath(); g.arc(...XY(i), k, 0, 7); g.stroke(); } }
                const line = (L, col, w, dash) => { g.save(); g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.setLineDash(dash); g.beginPath(); L.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.stroke(); g.restore(); };
                const L = mv ? path(mv, c) : null; if (L) line(L, 'rgba(255,196,0,.85)', 9, [4, 14]);
                // chaque pion garde son visage : le rang d'un pion au départ suit son camp, dans l'ordre du plateau
                const seen = [0, 0]; b.forEach((w, i) => { if (w < 0) return; const k = seen[w]++; if (mv && i === mv.f) return; pion(...XY(i), w, r, k); });
                if (v.hint) line(path(v.hint, c), '#17a34a', 8, [16, 10]);
                if (L) { const [x, y] = v.D.along(L, v.D.ease(v.t)); pion(x, y, me, r * 1.12, 0); }
                if (c.side0 || c.side1) { g.save(); [[c.side1, 26], [c.side0, 886]].forEach(([t, y]) => { if (t) v.D.txt(g, t, 500, y, v.size(20), {a: 'center', w: 800, c: '#ffffff', h: 'rgba(0,0,0,.75)', hw: 5}); }); g.restore(); }
            },
            path, circuits,
        };
    }
    function copy(v) { return JSON.parse(JSON.stringify(v)); }

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD1 = API;
})(typeof window !== 'undefined' ? window : globalThis);
