/* LCNDA — 🎲 Jeux traditionnels, 10e lot : « 👯 Les cousins des jeux que tu as déjà » (un moteur, huit plateaux). La fiche est dans app-jeu-trad10.js.
 * brandub et grand tafl (cousins du tablut), dames canadiennes et turques (cousines des dames), mérelle à six pions (cousine du moulin),
 * assaut de la citadelle (cousin du renard et des poules), tigres et chèvres, solitaire en triangle (cousin du solitaire à billes).
 * window.LCNDA_JEUX_TRAD10 = {cousins}. Sans écran : essayé dans Node (tests/test-jeux-trad10.js). Ce que le moteur donne : voir le haut de app-jeu-trad.js.
 *
 * État : {v, n, b: [-1 vide ; 0 ou 1 : la pièce d'un camp ; 2 ou 3 : sa dame ; au tafl 3 est le roi], id, turn, ply, quiet, hand, start, cap, keys, ph, over, win, why}.
 * Un coup : {f (-1 : on pose), t, p: [cases d'arrivée l'une après l'autre], c: [pièces prises], x (mérelle : le pion retiré)} ; solitaire : {h} (le trou vidé au départ).
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, RE = root.LCNDA_P5_RECHERCHE || (node ? require('./app-jeu-plateau5-recherche.js') : null);
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const copy = v => JSON.parse(JSON.stringify(v));

    /* ═════════ Les plateaux : la place de chaque case ou point ═════════ */
    const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    const famille = v => (v === 'brandub' || v === 'grandtafl' ? 'tafl' : v === 'canadiennes' || v === 'turques' ? 'dames' : v);
    const sizeOf = c => ({brandub: Number(c.sz_br) || 7, grandtafl: Number(c.sz_gt) || 11, canadiennes: Number(c.sz_can) || 12, turques: Number(c.sz_tur) || 8, merelle6: 5, citadelle: 7, tigres: 5, triangle: clamp(Number(c.rows) || 5, 4, 7)}[c.variant] || 7);
    const onCross = (r, k) => r >= 0 && r < 7 && k >= 0 && k < 7 && ((r >= 2 && r <= 4) || (k >= 2 && k <= 4));
    const MERE = [[0, 0], [2, 0], [4, 0], [4, 2], [4, 4], [2, 4], [0, 4], [0, 2], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [1, 2]];
    const MADJ = MERE.map(() => []); const link = (a, b) => { MADJ[a].push(b); MADJ[b].push(a); };
    for (const o of [0, 8]) for (let j = 0; j < 8; j++) link(o + j, o + (j + 1) % 8);
    [[1, 9], [3, 11], [5, 13], [7, 15]].forEach(([a, b]) => link(a, b));
    const MILLS = []; for (const o of [0, 8]) for (const j of [0, 2, 4, 6]) MILLS.push([o + j, o + j + 1, o + (j + 2) % 8]);
    const MILLOF = MERE.map((_, i) => MILLS.filter(m => m.includes(i)));
    const COOP = []; for (let r = 0; r < 3; r++) for (let k = 2; k < 5; k++) COOP.push(r * 7 + k);
    const isCross = i => onCross(Math.floor(i / 7), i % 7);
    /** la case voisine dans la direction [dr, dk] (ou -1) sur une grille n × n ; mask : la case existe-t-elle ? */
    const step = (n, i, dr, dk) => { const r = Math.floor(i / n) + dr, k = i % n + dk; return r >= 0 && r < n && k >= 0 && k < n ? r * n + k : -1; };
    /** les directions des lignes d'un point (citadelle et tigres) : les diagonales sur les points où ligne + colonne est pair */
    const dirsAt = (n, i) => ((Math.floor(i / n) + i % n) % 2 === 0 ? [...ORTH, ...DIAG] : ORTH);
    const LINK = {};
    /** citadelle et tigres : pour chaque point, les voisins [voisin, celui derrière lui sur la même ligne] */
    const links = (v, n) => LINK[v] || (LINK[v] = Array.from({length: n * n}, (_, i) => {
        const ok = j => j >= 0 && (v !== 'citadelle' || isCross(j)); if (!ok(i)) return [];
        return dirsAt(n, i).map(([dr, dk]) => { const a = step(n, i, dr, dk); if (!ok(a)) return null; const b = step(n, a, dr, dk); return [a, ok(b) ? b : -1]; }).filter(Boolean);
    }));
    /** le nom d'une case : colonne en lettre, ligne en chiffre (A1 en bas à gauche) */
    const letter = k => String.fromCharCode(65 + k);
    function nameOf(s, i) {
        if (s.v === 'triangle') { const [r, k] = triRC(i); return `${letter(r)}${k + 1}`; }
        if (s.v === 'merelle6') { const [x, y] = MERE[i]; return `${letter(x)}${5 - y}`; }
        return `${letter(i % s.n)}${s.n - Math.floor(i / s.n)}`;
    }
    const triRC = i => { let r = 0; while ((r + 1) * (r + 2) / 2 <= i) r++; return [r, i - r * (r + 1) / 2]; };
    const triAt = (n, r, k) => (r >= 0 && r < n && k >= 0 && k <= r ? r * (r + 1) / 2 + k : -1);

    /* ═════════ Le départ ═════════ */
    const TAFL = {
        7: {d: [[0, 1]], a: [[0, 2], [0, 3]]},
        9: {d: [[0, 1], [0, 2]], a: [[0, 4], [-1, 4], [1, 4], [0, 3]]},
        11: {d: [[0, 1], [0, 2], [1, 1]], a: [[-2, 5], [-1, 5], [0, 5], [1, 5], [2, 5], [0, 4]]},
        13: {d: [[0, 1], [0, 2], [0, 3], [1, 1]], a: [[-3, 6], [-2, 6], [-1, 6], [0, 6], [1, 6], [2, 6], [3, 6], [0, 5]]},
    };
    function setup(v, n) {
        const b = Array(v === 'triangle' ? n * (n + 1) / 2 : v === 'merelle6' ? 16 : n * n).fill(-1);
        if (v === 'brandub' || v === 'grandtafl') {
            const m = (n - 1) / 2, L = TAFL[n], put = (dr, dk, p) => { b[(m + dr) * n + m + dk] = p; };
            for (const [side, list] of [[1, L.d], [0, L.a]]) for (const [a, d] of list) { // tournés dans les quatre directions ; le groupe en diagonale aussi
                for (const [r, k] of [[a, d], [d, -a], [-a, -d], [-d, a]]) put(r, k, side);
            }
            put(0, 0, 3);
        } else if (v === 'canadiennes') {
            const rows = n / 2 - 1; for (let i = 0; i < n * n; i++) { const r = Math.floor(i / n), k = i % n; if ((r + k) % 2) { if (r < rows) b[i] = 1; else if (r >= n - rows) b[i] = 0; } }
        } else if (v === 'turques') {
            for (let k = 0; k < n; k++) { b[n + k] = b[2 * n + k] = 1; b[(n - 3) * n + k] = b[(n - 2) * n + k] = 0; }
        } else if (v === 'citadelle') {
            for (let i = 0; i < 49; i++) if (isCross(i) && !COOP.includes(i)) b[i] = 0;
            b[0 * 7 + 2] = b[2 * 7 + 3] = 1;
        } else if (v === 'tigres') { for (const i of [0, n - 1, n * (n - 1), n * n - 1]) b[i] = 1; }
        else if (v === 'triangle') b.fill(0);
        return b;
    }
    const HOLE = {haut: n => 0, coin: n => triAt(n, n - 1, 0), bord: n => triAt(n, n - 1, Math.floor(n / 2)), milieu: n => (n === 4 ? 1 : triAt(n, Math.floor(n * 2 / 3), Math.floor(n / 3)))};
    const DURS = {courte: 0, normale: 1, longue: 2};
    function create(c, X) {
        const v = c.variant, n = sizeOf(c), fam = famille(v), dur = DURS[c.dur] ?? 1, b = setup(v, n);
        const s = {v, n, b, turn: 0, ply: 0, quiet: 0, hand: [0, 0], start: [0, 0], cap: [0, 0], keys: [], over: false, win: -1, why: '',
            roi: c.roi !== 'faible', must: c.must !== false, maj: c.maj !== false, saut: !!c.saut, souffle: ['souffle', 'libre', 'oblige'].includes(c.souffle) ? c.souffle : 'souffle', goal: clamp(Number(c.but) || 5, 3, 7),
            limit: (fam === 'dames' ? [30, 50, 100] : [40, 80, 160])[dur], cap_: [120, 400, 800][dur]};
        if (v === 'merelle6') s.hand = [6, 6];
        if (v === 'tigres') s.hand = [20, 0];
        for (let p = 0; p < 2; p++) s.start[p] = b.filter(x => x >= 0 && (x & 1) === p && !(fam === 'tafl' && x === 3)).length + s.hand[p];
        if (v === 'triangle') {
            const h = String(c.trou || 'haut');
            if (h === 'choix') { s.ph = 'trou'; s.mini = 1; } else { b[(HOLE[h] || HOLE.haut)(n)] = -1; s.mini = fewest(n, b); }
        }
        s.id = b.map(() => -1); { const seen = [0, 0]; b.forEach((x, i) => { if (x >= 0) s.id[i] = seen[x & 1]++; }); }
        s.next = [b.filter(x => x >= 0 && !(x & 1)).length, b.filter(x => x >= 0 && (x & 1)).length];
        s.keys = [keyOf(s)];
        return s;
    }
    const keyOf = s => `${s.b.join('')}:${s.turn}:${s.hand[0]},${s.hand[1]}`;

    /* ═════════ Les coups ═════════ */
    const mine = (x, p) => x >= 0 && (x & 1) === p;
    const pathOf = m => m.p || (m.x != null && m.x >= 0 ? [m.t, m.x] : [m.t]);
    const same = (a, b) => a.f === b.f && a.t === b.t && a.x === b.x && a.h === b.h && JSON.stringify(a.p || null) === JSON.stringify(b.p || null) && JSON.stringify(a.c || null) === JSON.stringify(b.c || null);

    /* tafl : comme la tour aux échecs ; seul le roi s'arrête sur le trône et dans les coins */
    const taflSpecial = s => { const n = s.n; return [(n * n - 1) / 2, 0, n - 1, n * (n - 1), n * n - 1]; };
    function taflMoves(s, p) {
        const {b, n} = s, out = [], sp = taflSpecial(s), th = sp[0];
        for (let i = 0; i < b.length; i++) {
            if (!mine(b[i], p)) continue; const king = b[i] === 3;
            for (const [dr, dk] of ORTH) for (let j = step(n, i, dr, dk); j >= 0 && b[j] < 0; j = step(n, j, dr, dk)) {
                if (!king && sp.includes(j)) { if (j === th) continue; break; }
                out.push({f: i, t: j});
            }
        }
        return out;
    }
    /** une case qui aide à prendre : un pion du camp qui joue, un coin, le trône vide */
    const helps = (s, i, p) => i >= 0 && (mine(s.b[i], p) || (s.b[i] < 0 && taflSpecial(s).includes(i)));
    function kingCaught(s, k) {
        const {b, n} = s, th = (n * n - 1) / 2, A = i => i >= 0 && (b[i] === 0 || (i === th && b[i] < 0));
        return ORTH.every(([dr, dk]) => A(step(n, k, dr, dk)));
    }

    /* dames : les deux cousines */
    function dameCaps(s, i, out) {
        const {b, n, v} = s, turk = v === 'turques', piece = b[i], p = piece & 1, king = piece >= 2, fwd = p === 0 ? -1 : 1;
        const dirs = turk ? (king ? ORTH : [[fwd, 0], [0, -1], [0, 1]]) : DIAG;
        b[i] = -1;
        const seen = [];
        const dfs = (pos, caps, path, last) => {
            let more = false;
            for (const [dr, dk] of dirs) {
                if (turk && last && dr === -last[0] && dk === -last[1]) continue; // pas de demi-tour
                let m = step(n, pos, dr, dk);
                if (king) while (m >= 0 && b[m] < 0) m = step(n, m, dr, dk);
                if (m < 0 || b[m] < 0 || (b[m] & 1) === p || caps.includes(m)) continue;
                let l = step(n, m, dr, dk);
                while (l >= 0 && b[l] < 0) {
                    more = true;
                    const was = b[m]; if (turk) b[m] = -1; // en Turquie, la pièce prise est enlevée tout de suite
                    dfs(l, [...caps, m], [...path, l], [dr, dk]);
                    b[m] = was;
                    if (!king) break; l = step(n, l, dr, dk);
                }
            }
            if (!more && caps.length) out.push({f: i, t: pos, p: path, c: caps});
        };
        dfs(i, [], [], null);
        b[i] = piece;
    }
    function dameQuiet(s, p) {
        const {b, n, v} = s, turk = v === 'turques', fwd = p === 0 ? -1 : 1, out = [];
        for (let i = 0; i < b.length; i++) {
            if (!mine(b[i], p)) continue; const king = b[i] >= 2;
            const dirs = turk ? (king ? ORTH : [[fwd, 0], [0, -1], [0, 1]]) : king ? DIAG : [[fwd, -1], [fwd, 1]];
            for (const [dr, dk] of dirs) for (let j = step(n, i, dr, dk); j >= 0 && b[j] < 0; j = step(n, j, dr, dk)) { out.push({f: i, t: j}); if (!king) break; }
        }
        return out;
    }
    function dameMoves(s, p) {
        let caps = []; for (let i = 0; i < s.b.length; i++) if (mine(s.b[i], p)) dameCaps(s, i, caps);
        if (caps.length) {
            if (s.maj) { let best = 0; for (const m of caps) if (m.c.length > best) best = m.c.length; caps = caps.filter(m => m.c.length === best); }
            const seen = new Set(); caps = caps.filter(m => { const k = `${m.f}>${m.t}:${m.c.slice().sort((a, b) => a - b)}`; if (seen.has(k)) return false; seen.add(k); return true; });
            return s.must ? caps : [...caps, ...dameQuiet(s, p)];
        }
        return dameQuiet(s, p);
    }

    /* mérelle à six */
    const count = (s, p) => { let n = 0; for (let i = 0; i < s.b.length; i++) if (mine(s.b[i], p)) n++; return n; };
    const inMill = (s, i) => { const x = s.b[i]; return x >= 0 && MILLOF[i].some(m => m.every(j => s.b[j] === x)); };
    const takable = (s, q) => { const all = []; for (let i = 0; i < 16; i++) if (s.b[i] === q) all.push(i); const free = all.filter(i => !inMill(s, i)); return free.length ? free : all; };
    function mereMoves(s, p) {
        const b = s.b, out = [], bases = [];
        if (s.hand[p] > 0) { for (let t = 0; t < 16; t++) if (b[t] < 0) bases.push([-1, t]); }
        else { const fly = s.saut && count(s, p) === 3; for (let f = 0; f < 16; f++) if (b[f] === p) for (const t of fly ? b.map((_, i) => i) : MADJ[f]) if (b[t] < 0) bases.push([f, t]); }
        for (const [f, t] of bases) {
            if (f >= 0) b[f] = -1; b[t] = p;
            const mill = MILLOF[t].some(m => m.every(j => b[j] === p)), can = mill ? takable(s, 1 - p) : [];
            b[t] = -1; if (f >= 0) b[f] = p;
            if (can.length) for (const x of can) out.push({f, t, x}); else out.push({f, t});
        }
        return out;
    }

    /* assaut de la citadelle */
    const rowOf = i => Math.floor(i / 7), colOf = i => i % 7;
    function officerCaps(s, from, start, path, caps, out) {
        for (const [a, l] of links('citadelle', 7)[from]) {
            if (l < 0 || s.b[a] !== 0 || caps.includes(a) || (s.b[l] >= 0 && l !== start) || path.includes(l)) continue;
            const m = {f: start, t: l, p: [...path, l], c: [...caps, a]};
            out.push(m); officerCaps(s, l, start, m.p, m.c, out);
        }
        return out;
    }
    const allCaps = s => { const o = []; for (let i = 0; i < 49; i++) if (s.b[i] === 1) officerCaps(s, i, i, [], [], o); return o; };
    function citMoves(s, p) {
        const b = s.b, L = links('citadelle', 7), out = [];
        if (p === 0) {
            for (let f = 0; f < 49; f++) if (b[f] === 0) for (const [t] of L[f]) {
                const dr = rowOf(t) - rowOf(f); // jamais en arrière ; de côté, seulement vers le milieu
                if (b[t] < 0 && (dr < 0 || (dr === 0 && Math.abs(colOf(t) - 3) < Math.abs(colOf(f) - 3)))) out.push({f, t});
            }
            return out;
        }
        const caps = allCaps(s); if (caps.length && s.souffle === 'oblige') return caps;
        for (let f = 0; f < 49; f++) if (b[f] === 1) for (const [t] of L[f]) if (b[t] < 0) out.push({f, t});
        return [...caps, ...out];
    }

    /* tigres et chèvres */
    function tigerMoves(s, p) {
        const b = s.b, L = links('tigres', 5), out = [];
        if (p === 1) {
            for (let f = 0; f < 25; f++) if (b[f] === 1) for (const [a, l] of L[f]) {
                if (b[a] < 0) out.push({f, t: a}); else if (b[a] === 0 && l >= 0 && b[l] < 0) out.push({f, t: l, c: [a]});
            }
            return out;
        }
        if (s.hand[0] > 0) { for (let t = 0; t < 25; t++) if (b[t] < 0) out.push({f: -1, t}); }
        else for (let f = 0; f < 25; f++) if (b[f] === 0) for (const [t] of L[f]) if (b[t] < 0) out.push({f, t});
        return out;
    }
    /** les chèvres ne refont jamais une position déjà vue (une fois toutes posées) */
    function goatsNoRepeat(s, list) {
        if (s.hand[0] > 0 || !s.keys.length) return list;
        const seen = new Set(s.keys);
        return list.filter(m => { s.b[m.f] = -1; s.b[m.t] = 0; s.turn = 1; const k = keyOf(s); s.turn = 0; s.b[m.t] = -1; s.b[m.f] = 0; return !seen.has(k); });
    }

    /* solitaire en triangle */
    const TDIR = [[0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, 1]], TRI = {};
    const triJumps = n => TRI[n] || (TRI[n] = (() => { const o = []; for (let r = 0; r < n; r++) for (let k = 0; k <= r; k++) for (const [dr, dk] of TDIR) { const a = triAt(n, r + dr, k + dk), t = triAt(n, r + 2 * dr, k + 2 * dk); if (a >= 0 && t >= 0) o.push([triAt(n, r, k), a, t]); } return o; })());
    function triMoves(s) {
        if (s.ph === 'trou') return s.b.map((_, i) => ({h: i}));
        return triJumps(s.n).filter(([f, a, t]) => s.b[f] >= 0 && s.b[a] >= 0 && s.b[t] < 0).map(([f, a, t]) => ({f, t, c: [a]}));
    }
    /** peut-on finir avec un seul pion ? Les trous se rangent en trois couleurs : chaque saut change la parité des trois à la fois, ce qui le prouve parfois impossible */
    function oneLeftMayBe(n, b) {
        const k = [0, 0, 0]; let pegs = 0; for (let i = 0; i < b.length; i++) if (b[i] >= 0) { const [r, c] = triRC(i); k[(r + c) % 3]++; pegs++; }
        return pegs < 2 || k.map(x => (x + pegs - 1) % 2).reduce((a, x) => a + x, 0) === 1;
    }
    /** la meilleure suite de sauts : {path: [coups], left (pions restants), sure (on ne peut pas faire mieux)} ; ms : le temps donné.
     * En profondeur, par essais répétés : un autre ordre des sauts à chaque fois, et un peu plus loin ; un essai qui a tout vu prouve le résultat. */
    function solve(n, b, ms = 900) {
        const J = triJumps(n), t0 = Date.now(), N = b.length, goal = oneLeftMayBe(n, b) ? 1 : 2;
        let mask = 0; for (let i = 0; i < N; i++) if (b[i] >= 0) mask |= 1 << i;
        const pegs = b.filter(x => x >= 0).length, dead = new Set(), path = [], order = J.map((_, k) => k);
        let best = pegs + 1, bestPath = [], nodes = 0, limit = 6000, cut = false, sure = false, seed = 7;
        const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
        const dfs = (m, left) => {
            if (left < best) { best = left; bestPath = path.slice(); }
            if (best <= goal || dead.has(m)) return;
            if (++nodes > limit || ((nodes & 1023) === 0 && Date.now() - t0 > ms)) { cut = true; return; }
            for (const k of order) {
                const [f, a, t] = J[k]; if (!(m >> f & 1) || !(m >> a & 1) || (m >> t & 1)) continue;
                path.push(k); dfs((m & ~(1 << f) & ~(1 << a)) | (1 << t), left - 1); path.pop();
                if (cut || best <= goal) return;
            }
            if (dead.size < 1500000) dead.add(m);
        };
        do {
            nodes = 0; cut = false; dfs(mask, pegs); sure = best <= goal || !cut;
            limit = Math.round(limit * 1.3); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        } while (!sure && Date.now() - t0 < ms);
        return {path: bestPath.map(k => ({f: J[k][0], t: J[k][2], c: [J[k][1]]})), left: best, sure};
    }
    /** le moins de pions qu'on puisse laisser depuis cette position de départ (0 : on ne sait pas, on demande un seul pion) */
    const fewest = (n, b) => { const r = solve(n, b, 700); return r.sure ? r.left : 1; };

    function moves(s, p = s.turn) {
        switch (famille(s.v)) {
        case 'tafl': return taflMoves(s, p);
        case 'dames': return dameMoves(s, p);
        case 'merelle6': return mereMoves(s, p);
        case 'citadelle': return citMoves(s, p);
        case 'tigres': return p === 0 ? goatsNoRepeat(s, tigerMoves(s, 0)) : tigerMoves(s, 1);
        default: return triMoves(s);
        }
    }
    const legal = s => (s.over ? [] : moves(s));

    /* ═════════ Jouer : d'abord sur le plateau seul (l'ordinateur), puis la fin de partie ═════════ */
    function doMove(s, m) {
        const b = s.b, p = s.turn, fam = famille(s.v), u = {ch: [], quiet: s.quiet, hand: s.hand.slice(), ply: s.ply, over: s.over, win: s.win, why: s.why, ph: s.ph, taken: [], blown: -1};
        const set = (i, x) => { u.ch.push([i, b[i]]); b[i] = x; }, take = i => { u.taken.push([i, b[i]]); set(i, -1); };
        s.ply++;
        if (m.h != null) { take(m.h); u.taken.length = 0; s.ph = 'jeu'; return u; }
        let progress = false, piece = p;
        if (m.f >= 0) { piece = b[m.f]; set(m.f, -1); } else { s.hand[p]--; progress = true; }
        if (m.c) for (const i of m.c) { take(i); progress = true; }
        set(m.t, piece);
        if (fam === 'tafl') {
            for (const [dr, dk] of ORTH) {
                const a = step(s.n, m.t, dr, dk); if (a < 0 || b[a] < 0 || (b[a] & 1) === p) continue;
                if (b[a] === 3 && s.roi) { if (kingCaught(s, a)) { take(a); progress = true; } continue; }
                if (helps(s, step(s.n, a, dr, dk), p)) { take(a); progress = true; }
            }
        } else if (fam === 'dames') {
            const last = p === 0 ? 0 : s.n - 1;
            if (piece < 2 && Math.floor(m.t / s.n) === last) set(m.t, piece + 2);
            if (piece < 2) progress = true;
        } else if (fam === 'merelle6') { if (m.x != null) { take(m.x); progress = true; } }
        else if (fam === 'citadelle') {
            if (p === 0) progress = true;
            else if (!m.c && s.souffle === 'souffle') { // un défenseur qui oublie de prendre est retiré
                b[m.t] = -1; b[m.f] = 1; const could = allCaps(s); b[m.f] = -1; b[m.t] = 1;
                if (could.length) { const who = could.some(x => x.f === m.f) ? m.t : could[0].f; u.blown = who; take(who); progress = true; }
            }
        } else if (s.v === 'triangle') progress = true;
        s.quiet = progress ? 0 : s.quiet + 1;
        if (s.v !== 'triangle') s.turn = 1 - p;
        return u;
    }
    function undoMove(s, m, u) {
        for (let i = u.ch.length - 1; i >= 0; i--) s.b[u.ch[i][0]] = u.ch[i][1];
        if (m.h == null && s.v !== 'triangle') s.turn = 1 - s.turn;
        s.quiet = u.quiet; s.hand = u.hand; s.ply = u.ply; s.over = u.over; s.win = u.win; s.why = u.why; s.ph = u.ph;
    }
    /** les fins de partie autres que « plus de coup » : {winner: camp | -1, why} ou null */
    function verdict(s) {
        const fam = famille(s.v), b = s.b;
        if (fam === 'tafl') {
            const k = b.indexOf(3); if (k < 0) return {winner: 0, why: 'roi'};
            if (taflSpecial(s).indexOf(k) > 0) return {winner: 1, why: 'coin'};
            if (!count(s, 0)) return {winner: 1, why: 'pions'};
        } else if (fam === 'dames') {
            for (let p = 0; p < 2; p++) if (!count(s, p)) return {winner: 1 - p, why: 'pions'};
            if (s.v === 'turques' && count(s, 0) === 1 && count(s, 1) === 1 && s.ply > 0 && s.quiet >= 4) return {winner: -1, why: 'un'};
        } else if (fam === 'merelle6') {
            for (let p = 0; p < 2; p++) if (count(s, p) + s.hand[p] < 3) return {winner: 1 - p, why: 'pions'};
        } else if (fam === 'citadelle') {
            if (!count(s, 1)) return {winner: 0, why: 'defenseurs'};
            if (COOP.every(i => b[i] === 0)) return {winner: 0, why: 'citadelle'};
            if (count(s, 0) < 9) return {winner: 1, why: 'manque'};
        } else if (fam === 'tigres') {
            if (20 - s.hand[0] - count(s, 0) >= s.goal) return {winner: 1, why: 'mange'};
        }
        return null;
    }
    /** la part des pions qu'il reste à chaque camp : pour une partie arrêtée parce qu'elle est trop longue */
    function share(s) { return [0, 1].map(p => (s.b.filter(x => mine(x, p) && x !== 3).length + s.hand[p]) / Math.max(1, s.start[p])); }
    function finish(s, winner, why) { s.over = true; s.win = winner; s.why = why; }
    function checkEnd(s) {
        if (s.v === 'triangle') { if (s.ph !== 'trou' && !triMoves(s).length) finish(s, s.b.filter(x => x >= 0).length <= s.mini ? 0 : -1, 'fini'); return; }
        const e = verdict(s); if (e) return finish(s, e.winner, e.why);
        if (!moves(s).length) return finish(s, 1 - s.turn, 'bloque');
        const k = s.keys[s.keys.length - 1];
        if (s.keys.filter(x => x === k).length >= 3) return finish(s, -1, 'repetition');
        if (s.quiet >= s.limit) return finish(s, -1, 'calme');
        if (s.ply >= s.cap_) { const [a, b] = share(s); return finish(s, s.v === 'tigres' || Math.abs(a - b) < .001 ? -1 : a > b ? 0 : 1, 'long'); }
    }
    function play(s, m) {
        const p = s.turn, ids = s.id, next = s.next, v = s.v;
        const from = m.f, moved = from >= 0 ? ids[from] : -1, u = doMove(s, m);
        if (m.h != null) { ids[m.h] = -1; s.mini = fewest(s.n, s.b); }
        else {
            const who = from >= 0 ? moved : next[p]++;
            if (from >= 0) ids[from] = -1;
            for (const [i] of u.taken) ids[i] = -1;
            ids[m.t] = s.b[m.t] >= 0 ? who : -1;
            s.cap[p] += u.taken.filter(([i]) => i !== u.blown).length;
            if (u.blown >= 0) s.cap[1 - p] += 1;
        }
        // une prise, une pose ou un pas qui ne se reprend pas : les positions d'avant ne reviendront plus
        if (u.taken.length || (v !== 'tigres' && m.f < 0)) s.keys = [];
        s.keys.push(keyOf(s));
        checkEnd(s);
        return u;
    }

    /* ═════════ L'ordinateur ═════════ */
    function evaluate(s) {
        const fam = famille(s.v), b = s.b; let v = 0; // du point de vue du camp 0
        if (fam === 'tafl') {
            const n = s.n, k = b.indexOf(3), a = count(s, 0), d = count(s, 1) - (k >= 0 ? 1 : 0);
            v = a * 100 - d * 190;
            if (k >= 0) {
                const r = Math.floor(k / n), c = k % n, dist = Math.min(r, n - 1 - r) + Math.min(c, n - 1 - c);
                v += dist * 22;
                let open = 0, near = 0; // les chemins libres vers un coin, les assaillants autour
                for (const [dr, dk] of ORTH) { let j = step(n, k, dr, dk); if (j >= 0 && b[j] === 0) near++; while (j >= 0 && b[j] < 0) j = step(n, j, dr, dk); const end = dr ? (dr < 0 ? c : (n - 1) * n + c) : (dk < 0 ? r * n : r * n + n - 1); if ((r === 0 || r === n - 1 || c === 0 || c === n - 1) && j < 0 && (end === 0 || end === n - 1 || end === n * (n - 1) || end === n * n - 1)) open++; }
                v += near * 60 - open * 700 - (open > 1 ? 4000 : 0);
                for (const q of [1, n, n - 2, 2 * n - 1, n * (n - 2), n * (n - 1) + 1, n * n - 2, n * (n - 1) - 1]) if (b[q] === 0) v += 14;
            }
        } else if (fam === 'dames') {
            const n = s.n, turk = s.v === 'turques';
            for (let i = 0; i < b.length; i++) {
                const x = b[i]; if (x < 0) continue; const p = x & 1, r = Math.floor(i / n), c = i % n;
                let w = x >= 2 ? 320 : 100;
                if (x < 2) { const adv = p === 0 ? n - 1 - r : r; w += adv * (turk ? 9 : 4); if (r === (p === 0 ? n - 1 : 0)) w += 8; }
                if (c > 0 && c < n - 1) w += 3;
                v += p === 0 ? w : -w;
            }
        } else if (fam === 'merelle6') {
            for (let p = 0; p < 2; p++) {
                let w = (count(s, p) + s.hand[p]) * 120;
                for (const m of MILLS) { const own = m.filter(i => b[i] === p).length, free = m.filter(i => b[i] < 0).length; if (own === 3) w += 22; else if (own === 2 && free === 1) w += 14; }
                for (let i = 0; i < 16; i++) if (b[i] === p) for (const j of MADJ[i]) if (b[j] < 0) w += 3;
                v += p === 0 ? w : -w;
            }
        } else if (fam === 'citadelle') {
            let a = 0, inside = 0, adv = 0; for (let i = 0; i < 49; i++) if (b[i] === 0) { a++; if (COOP.includes(i)) inside++; adv += 6 - rowOf(i) - Math.abs(colOf(i) - 3) * .3; }
            const d = count(s, 1); v = a * 100 + inside * 60 + adv * 5 - d * 700;
            for (let i = 0; i < 49; i++) if (b[i] === 1) { let free = 0; for (const [t, l] of links('citadelle', 7)[i]) { if (b[t] < 0) free++; else if (b[t] === 0 && l >= 0 && b[l] < 0 && s.turn === 1) v -= 90; } v -= free * 12; if (!free) v += 100; }
        } else {
            let free = 0, threat = 0, stuck = 0; const L = links('tigres', 5);
            for (let i = 0; i < 25; i++) if (b[i] === 1) { let f = 0; for (const [a, l] of L[i]) { if (b[a] < 0) f++; else if (b[a] === 0 && l >= 0 && b[l] < 0) { threat++; f++; } } free += f; if (!f) stuck++; }
            const eaten = 20 - s.hand[0] - count(s, 0); v = -eaten * 500 + stuck * 220 - free * 16 - threat * (s.turn === 1 ? 140 : 40);
        }
        return s.turn === 0 ? v : -v;
    }
    const G = {
        legal: s => (s.over || verdict(s) ? [] : moves(s)), play: doMove, undo: undoMove, same, evaluate, key: keyOf,
        result: s => { const e = verdict(s); if (e) return {winner: e.winner}; if (s.quiet >= s.limit) return {winner: -1}; return null; },
        noisy: s => { const f = famille(s.v); if (f === 'dames') { const L = moves(s); return L[0]?.c ? L.filter(m => m.c) : null; } if (f === 'tigres' && s.turn === 1) return tigerMoves(s, 1).filter(m => m.c); if (f === 'citadelle' && s.turn === 1) return allCaps(s); return null; },
        order: m => (m.c ? 1000 * m.c.length : 0) + (m.x != null ? 1000 : 0),
        margin: 90, depth: {facile: 1, moyen: 4, difficile: 30}, ms: {facile: 120, moyen: 420, difficile: 1100},
    };
    const brain = RE ? RE.make(G) : null;
    function best(s, level, X) {
        if (s.v === 'triangle') { if (s.ph === 'trou') return {h: 0}; const r = solve(s.n, s.b, 900); return r.path[0] || triMoves(s)[0] || null; }
        const q = copy(s);
        const rand = X?.rand || Math.random;
        const m = brain.bestMove(q, {level, rand, ms: X?.ms}).move; // X.ms : les essais raccourcissent la réflexion
        return m ? copy(m) : legal(s)[0] || null;
    }

    /* ═════════ La place du dessin ═════════ */
    const hasHand = v => v === 'merelle6' || v === 'tigres';
    const GEO = {};
    function geo(s, c) {
        const co = !!c?.coords && (famille(s.v) === 'tafl' || famille(s.v) === 'dames'), key = `${s.v}:${s.n}:${co}`; if (GEO[key]) return GEO[key];
        const v = s.v, n = s.n, cells = famille(v) === 'tafl' || famille(v) === 'dames';
        let XY, S, r;
        const q = co ? 64 : 50, e = co ? 872 : 900;
        if (cells) { S = e / n; XY = i => [q + (i % n + .5) * S, q + (Math.floor(i / n) + .5) * S]; r = S * .39; }
        else if (v === 'merelle6') { S = 190; XY = i => [120 + MERE[i][0] * S, 120 + MERE[i][1] * S]; r = 52; }
        else if (v === 'tigres') { S = 190; XY = i => [120 + (i % 5) * S, 120 + Math.floor(i / 5) * S]; r = 52; }
        else if (v === 'citadelle') { S = 132; XY = i => [500 + (i % 7 - 3) * S, 500 + (Math.floor(i / 7) - 3) * S]; r = 46; }
        else { S = Math.min(190, 760 / (n - .2)); const top = 500 - (n - 1) * S * .433 + 26; XY = i => { const [y, x] = triRC(i); return [500 + (x - y / 2) * S, top + y * S * .866]; }; r = S * .33; }
        return (GEO[key] = {XY, S, r, cells, q, e, H: hasHand(v) ? 1090 : 1000});
    }
    const size = c => [1000, hasHand(c.variant) ? 1090 : 1000];

    /* ═════════ Les dessins : à plat ═════════ */
    const DASH = {pointille: [12, 9]};
    /** les couleurs du plateau : son fond, son trait */
    function tones(c, D) {
        const C = D.C;
        if (c.board === 'noir') return {face: '#080808', ink: '#ffffff'};
        if (c.board === 'bleu') return {face: C.pale, ink: C.line};
        if (c.board === 'mien') { const f = c.boardc || '#2878c8'; return {face: f, ink: D.ink(f)}; }
        return {face: C.paper, ink: C.line};
    }
    /** le motif des cases à part : celui choisi, sinon celui du jeu */
    const AUTO = {brandub: 'croise', grandtafl: 'croise', canadiennes: 'uni', turques: 'uni', merelle6: 'uni', citadelle: 'hachures', tigres: 'uni', triangle: 'uni'};
    const motifOf = c => (c.fill && c.fill !== 'auto' ? c.fill : AUTO[c.variant]);
    function special(g, c, D, T, shape, box, strong) {
        const kind = motifOf(c), col = c.fillc || D.mixColor(T.face, T.ink, strong ? .7 : .45);
        g.save(); shape(); g.fillStyle = c.fillc && kind === 'uni' ? c.fillc : D.mixColor(T.face, T.ink, strong ? .28 : .1); g.fill(); g.restore();
        if (kind !== 'uni') D.motif(g, shape, kind, box, {color: col, step: kind === 'points' ? 15 : 13, lw: 2.5});
    }
    /** une ligne du plateau, dans le trait choisi (plein, pointillé, double) */
    function line(g, c, D, T, a, b, w = 4) {
        if (c.trait === 'double') { D.line(g, [a, b], {color: T.ink, w: w * 2.4}); D.line(g, [a, b], {color: T.face, w: w * .9}); return; }
        D.line(g, [a, b], {color: T.ink, w, dash: DASH[c.trait] ? [12, 9] : null});
    }
    const poly = (g, pts) => () => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
    /** le contour du plateau et son ombre ; « Le tour » : simple, double ou aucun */
    function slab(g, c, D, T, pts) {
        const b = c.border || 'simple';
        D.outline(g, q => { pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))); q.closePath(); }, {fill: T.face, lw: b === 'aucun' ? 0 : 6, shadow: 13});
        if (b === 'double') {
            const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2, k = 1 - 26 / (Math.max(...xs) - Math.min(...xs));
            D.line(g, pts.map(([x, y]) => [cx + (x - cx) * k, cy + (y - cy) * k]), {color: T.ink, w: 2.5, close: true});
        }
    }
    function ground(g, c, s, v) {
        const {D} = v, C = D.C, T = tones(c, D), z = geo(s, c), {XY, S} = z, n = s.n;
        if (c.around && c.around !== 'uni') D.motif(g, null, c.around, [0, 0, 1000, z.H], {color: C.mid, step: 18, lw: 2});
        if (z.cells) {
            const {q, e} = z, fam = famille(s.v), m = c.coords ? 40 : 20;
            slab(g, c, D, T, [[q - m, q - m], [q + e + m, q - m], [q + e + m, q + e + m], [q - m, q + e + m]]);
            if (s.v === 'canadiennes') for (let i = 0; i < n * n; i++) { if (!((Math.floor(i / n) + i % n) % 2)) continue; const [x, y] = XY(i); special(g, c, D, T, poly(g, [[x - S / 2, y - S / 2], [x + S / 2, y - S / 2], [x + S / 2, y + S / 2], [x - S / 2, y + S / 2]]), [x - S / 2, y - S / 2, S, S], true); }
            if (s.v === 'turques' && motifOf(c) !== 'uni') special(g, c, D, T, poly(g, [[q, q], [q + e, q], [q + e, q + e], [q, q + e]]), [q, q, e, e], false);
            if (fam === 'tafl') for (const i of taflSpecial(s)) {
                const [x, y] = XY(i), h = S / 2; special(g, c, D, T, poly(g, [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]]), [x - h, y - h, S, S], false);
                D.box(g, x - h * .62, y - h * .62, h * 1.24, h * 1.24, {fill: '', line: T.ink, lw: 3});
            }
            for (let i = 0; i <= n; i++) { const w = i === 0 || i === n ? 5 : 3; line(g, c, D, T, [q + i * S, q], [q + i * S, q + e], w); line(g, c, D, T, [q, q + i * S], [q + e, q + i * S], w); }
        } else if (s.v === 'merelle6') {
            slab(g, c, D, T, [[30, 30], [970, 30], [970, 970], [30, 970]]);
            const P = i => XY(i), sq = o => [P(o), P(o + 2), P(o + 4), P(o + 6)];
            const [a, , b] = sq(8); special(g, c, D, T, poly(g, sq(8)), [a[0], a[1], b[0] - a[0], b[1] - a[1]], false);
            for (const o of [0, 8]) { const Q = sq(o); for (let k = 0; k < 4; k++) line(g, c, D, T, Q[k], Q[(k + 1) % 4], 8); }
            for (const [i, j] of [[1, 9], [3, 11], [5, 13], [7, 15]]) line(g, c, D, T, P(i), P(j), 8);
            for (let i = 0; i < 16; i++) { const [x, y] = P(i); g.fillStyle = T.ink; g.beginPath(); g.arc(x, y, 15, 0, 7); g.fill(); }
        } else if (s.v === 'tigres') {
            slab(g, c, D, T, [[30, 30], [970, 30], [970, 970], [30, 970]]);
            if (motifOf(c) !== 'uni') for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) { if ((r + k) % 2) continue; const [x, y] = XY(r * 5 + k); special(g, c, D, T, poly(g, [[x, y], [x + S, y], [x + S, y + S], [x, y + S]]), [x, y, S, S], false); }
            const L = links('tigres', 5); for (let i = 0; i < 25; i++) for (const [a] of L[i]) if (a > i) line(g, c, D, T, XY(i), XY(a), 6);
            for (let i = 0; i < 25; i++) { const [x, y] = XY(i); g.fillStyle = T.ink; g.fillRect(x - 11, y - 11, 22, 22); }
        } else if (s.v === 'citadelle') {
            const e = S / 2, P = (r, k) => [500 + (k - 3) * S, 500 + (r - 3) * S], X = k => 500 + (k - 3) * S, lo = X(2) - e, hi = X(4) + e, a = X(0) - e, z2 = X(6) + e;
            slab(g, c, D, T, [[lo, a], [hi, a], [hi, lo], [z2, lo], [z2, hi], [hi, hi], [hi, z2], [lo, z2], [lo, hi], [a, hi], [a, lo], [lo, lo]]);
            special(g, c, D, T, poly(g, [[lo + 14, a + 14], [hi - 14, a + 14], [hi - 14, P(2, 0)[1] + e * .55], [lo + 14, P(2, 0)[1] + e * .55]]), [lo, a, hi - lo, 3 * S], false);
            D.box(g, lo + 14, a + 14, hi - lo - 28, P(2, 0)[1] + e * .55 - a - 14, {fill: '', line: T.ink, lw: 5});
            const L = links('citadelle', 7); for (let i = 0; i < 49; i++) for (const [t] of L[i]) if (t > i) line(g, c, D, T, XY(i), XY(t), 5);
            for (let i = 0; i < 49; i++) if (isCross(i)) { const [x, y] = XY(i); g.fillStyle = T.ink; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); }
        } else {
            const top = XY(0), bl = XY(triAt(n, n - 1, 0)), br = XY(triAt(n, n - 1, n - 1)), e = S * .72;
            const tri = [[top[0], top[1] - e * 1.45], [br[0] + e * 1.35, br[1] + e * .72], [bl[0] - e * 1.35, bl[1] + e * .72]];
            slab(g, c, D, T, tri);
            if (motifOf(c) !== 'uni') special(g, c, D, T, poly(g, tri.map(([x, y]) => [500 + (x - 500) * .93, (y - (tri[0][1] + tri[1][1] * 2) / 3) * .93 + (tri[0][1] + tri[1][1] * 2) / 3])), [0, tri[0][1], 1000, tri[1][1] - tri[0][1]], false);
            for (const [f, a, t] of triJumps(n)) if (a > f && t > a) line(g, c, D, T, XY(f), XY(t), 3);
            for (let i = 0; i < s.b.length; i++) { const [x, y] = XY(i); g.fillStyle = T.face; g.strokeStyle = T.ink; g.lineWidth = 4 * C.k; g.beginPath(); g.arc(x, y, z.r * .72, 0, 7); g.fill(); g.stroke(); }
        }
        if (c.coords && z.cells) for (let k = 0; k < n; k++) { D.txt(g, letter(k), z.q + (k + .5) * S, z.q + z.e + 22, 20, {c: T.ink}); D.txt(g, String(n - k), z.q - 21, z.q + (k + .5) * S, 20, {c: T.ink}); }
    }

    /* les pictogrammes : formes simples, à plat */
    const tri = (g, col, ...p) => { g.fillStyle = col; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    const at = (x, y, r) => (a, b) => [x + a * r, y + b * r];
    function crown(g, x, y, r, col) { const P = at(x, y, r); tri(g, col, P(-.62, .34), P(-.62, -.34), P(-.22, .1), P(0, -.48), P(.22, .1), P(.62, -.34), P(.62, .34)); g.fillStyle = col; g.fillRect(x - .62 * r, y + .42 * r, 1.24 * r, .18 * r); }
    function tiger(g, x, y, r, col) {
        const P = at(x, y, r);
        tri(g, col, P(-.62, -.62), P(-.22, -.5), P(-.55, -.2)); tri(g, col, P(.62, -.62), P(.22, -.5), P(.55, -.2));
        for (const u of [-1, 1]) for (const b of [-.08, .2, .48]) tri(g, col, P(u * .74, b - .1), P(u * .74, b + .1), P(u * .32, b));
        g.fillStyle = col; g.fillRect(x - .3 * r, y - .2 * r, .19 * r, .19 * r); g.fillRect(x + .11 * r, y - .2 * r, .19 * r, .19 * r);
        tri(g, col, P(-.17, .2), P(.17, .2), P(0, .45)); tri(g, col, P(-.09, -.66), P(.09, -.66), P(0, -.34));
    }
    function goat(g, x, y, r, col, eye) {
        const P = at(x, y, r);
        tri(g, col, P(-.34, -.2), P(-.68, -.72), P(-.08, -.34)); tri(g, col, P(.34, -.2), P(.68, -.72), P(.08, -.34));
        tri(g, col, P(-.38, -.3), P(.38, -.3), P(.2, .42), P(-.2, .42));
        tri(g, col, P(-.36, -.18), P(-.72, .02), P(-.32, .06)); tri(g, col, P(.36, -.18), P(.72, .02), P(.32, .06));
        tri(g, col, P(-.14, .42), P(.14, .42), P(0, .72));
        g.fillStyle = eye; g.fillRect(x - .2 * r, y - .12 * r, .12 * r, .12 * r); g.fillRect(x + .08 * r, y - .12 * r, .12 * r, .12 * r);
    }
    function officer(g, x, y, r, col) { const P = at(x, y, r); for (const b of [-.34, .12]) tri(g, col, P(-.55, b + .2), P(0, b - .18), P(.55, b + .2), P(.55, b + .44), P(0, b + .06), P(-.55, b + .44)); }
    /** le dessin propre à une pièce : le roi, la dame, le tigre, la chèvre, le défenseur */
    const kindOf = (s, x) => (x >= 2 ? 'dame' : s.v === 'tigres' ? (x ? 'tigre' : 'chevre') : s.v === 'citadelle' && x === 1 ? 'officier' : '');
    const radius = (s, z, x) => z.r * (kindOf(s, x) === 'tigre' || kindOf(s, x) === 'officier' ? 1.14 : x === 3 && famille(s.v) === 'tafl' ? 1.1 : 1);
    function piece(g, c, v, s, x, y, r, val, id) {
        const {D} = v, p = val & 1, color = v.colors[p] || (p ? '#080808' : '#ffffff'), ink = D.ink(color), kind = kindOf(s, val), look = c.piece || 'jeton';
        const person = look === 'portrait' && v.people.length ? v.people[(p * 24 + Math.max(0, id)) % v.people.length] : null;
        const pic = kind && kind !== 'dame' ? kind : '';
        const plain = look === 'portrait' ? person != null : look === 'numero';
        D.pawn(g, x, y, r, {color, shape: look === 'forme' && p ? 'carre' : 'rond', person, text: look === 'numero' ? String(Math.max(0, id) + 1) : '', ring: look === 'jeton' && !kind && !v.sign, sign: v.sign && (plain || !kind) ? p + 1 : 0, line: c.board === 'noir' ? '#ffffff' : ''});
        if (!kind) return;
        const draw = (X, Y, q, col, back) => (pic === 'tigre' ? tiger(g, X, Y, q, col) : pic === 'chevre' ? goat(g, X, Y, q, col, back) : pic === 'officier' ? officer(g, X, Y, q, col) : crown(g, X, Y, q, col));
        if (plain) { const q = r * .52, X = x - r * .62, Y = y - r * .62; D.box(g, X - q, Y - q, 2 * q, 2 * q, {fill: color, lw: 3}); draw(X, Y, q * .95, ink, color); }
        else draw(x, y + (kind === 'dame' ? -r * .03 : 0), r * (kind === 'dame' ? .82 : .86), ink, color);
        if (v.sign && !plain) D.sign(g, p + 1, x + r * .62, y + r * .62, r * .17, ink);
    }

    /** les pions qu'il reste à poser, sous le plateau */
    function tray(g, c, v, s) {
        const {D} = v, goats = s.v === 'tigres';
        for (let p = 0; p < (goats ? 1 : 2); p++) {
            if (!s.hand[p]) continue;
            const n = s.hand[p], x0 = p ? 540 : 40, y = 1040;
            D.txt(g, v.T('À poser : {n}', {n: String(n)}), x0, y, v.size(26), {a: 'left', m: 215});
            const r = goats ? 17 : 19, gap = goats ? 36 : 34;
            for (let i = 0; i < n; i++) piece(g, c, v, s, x0 + 240 + i * gap, y, r, p, s.start[p] - n + i);
        }
    }

    function draw(g, s, c, v) {
        const {D} = v, C = D.C, z = geo(s, c), {XY, S} = z, T = tones(c, D);
        v.cache(`fond-${s.v}-${s.n}-${c.board}-${c.boardc}-${c.fill}-${c.fillc}-${c.border}-${c.trait}-${c.around}-${c.coords}-${C.name}-${C.line}-${C.k}-${C.sk}-${C.shade}-${C.print}`, h => ground(h, c, s, v));
        const anim = v.m && v.t < 1 && v.prev ? v.m : null, st = anim ? v.prev : s, k = anim ? D.ease(v.t) : 1;
        const markAt = (i, kind) => { if (i == null || i < 0) return; const [x, y] = XY(i); D.mark(g, x, y, z.cells ? S * .46 : z.r * 1.12, kind, z.cells); };
        if (v.last && !anim && !v.print) { if (v.last.f >= 0) { const [x, y] = XY(v.last.f); D.box(g, x - 14, y - 14, 28, 28, {fill: T.face, line: C.blue, lw: 4}); } markAt(v.last.t, 'last'); }
        const gone = anim ? [...(anim.c || []), ...(anim.x != null && anim.x >= 0 ? [anim.x] : [])] : [];
        // les pièces prises s'en vont (elles rapetissent), les autres restent
        if (anim) st.b.forEach((x, i) => { if (x >= 0 && anim.f >= 0 && i !== anim.f && s.b[i] < 0 && !gone.includes(i)) gone.push(i); });
        const partial = !anim && v.sel != null && String(v.sel).includes('>') ? String(v.sel).split('>').map(Number) : null;
        if (partial) D.line(g, partial.filter(i => i >= 0).map(XY), {color: C.blue, w: 9, dash: [12, 10]});
        st.b.forEach((x, i) => {
            if (x < 0 || (anim && i === anim.f) || (anim && i === anim.t && anim.f < 0)) return;
            const [X, Y] = XY(i); let r = radius(st, z, x); if (gone.includes(i)) r *= Math.max(0, 1 - k); if (r > 2) piece(g, c, v, st, X, Y, r, x, st.id[i]);
        });
        if (anim && anim.h == null) {
            const path = anim.f >= 0 ? [XY(anim.f), ...(anim.p || [anim.t]).map(XY)] : [XY(anim.t), XY(anim.t)];
            const val = anim.f >= 0 ? v.prev.b[anim.f] : v.prev.turn, id = anim.f >= 0 ? v.prev.id[anim.f] : s.id[anim.t];
            const [x, y] = path.length > 1 ? D.along(path, k) : path[0];
            piece(g, c, v, st, x, y, radius(st, z, val) * (anim.f < 0 ? Math.max(.05, k) : 1.06), val, id);
        }
        if (v.hint) { const m = v.hint; if (m.h != null) markAt(m.h, 'hint'); else { if (m.f >= 0) markAt(m.f, 'hint'); for (const i of pathOf(m)) markAt(i, 'hint'); if (m.f >= 0 && m.h == null) D.line(g, [XY(m.f), ...(m.p || [m.t]).map(XY)], {color: C.ok, w: 7, dash: [16, 10]}); } }
        if (hasHand(s.v)) tray(g, c, v, st);
    }
    /** la vignette d'un plateau (le réglage « La variante ») */
    function sw(D, g, variant, w, h) {
        const c = {variant, players: []}, s = create(c, {}), W = 1000, k = h / 1000;
        s.hand = [0, 0]; // la vignette montre le plateau seul
        const v = {D, people: [], colors: [D.PLAYERS[0], D.PLAYERS[1]], sign: false, big: false, T: t => t, size: q => q, print: false, t: 1, m: null, prev: null, last: null, hint: null, sel: null,
            cache: (nm, fn) => { fn(g); }};
        g.save(); g.translate((w - W * k) / 2, 0); g.scale(k, k); draw(g, s, c, v); g.restore();
    }
    /** la vignette d'un genre de pions */
    function swPiece(D, g, look, w, h) {
        const c = {variant: 'brandub', piece: look}, s = {v: 'brandub'};
        const v = {D, people: [], colors: [D.PLAYERS[0], D.PLAYERS[1]], sign: false};
        if (look === 'portrait') { D.pawn(g, 34, h / 2, 23, {color: D.PLAYERS[0], person: 1}); D.pawn(g, 80, h / 2, 23, {color: D.PLAYERS[1], person: 4}); return; }
        piece(g, c, v, s, 34, h / 2, 23, 0, 0); piece(g, c, v, s, 80, h / 2, 23, 1, 1);
    }

    /* ═════════ Toucher, dire ═════════ */
    const who = (s, x) => (x === 3 && famille(s.v) === 'tafl' ? 'Mon roi en {a}' : x >= 2 ? 'Ma dame en {a}' : s.v === 'tigres' ? (x ? 'Mon tigre en {a}' : 'Ma chèvre en {a}') : s.v === 'citadelle' ? (x ? 'Mon défenseur en {a}' : 'Mon assaillant en {a}') : s.v === 'triangle' ? 'Pion en {a}' : 'Mon pion en {a}');
    const selParts = sel => (sel == null || sel === '' ? null : String(sel).split('>').map(Number));
    /** les coups qui commencent comme ce qui est choisi : la pièce (-1 : une pose), puis les cases déjà touchées */
    function matching(s, parts) {
        const L = legal(s).filter(m => m.h == null), f = parts ? parts[0] : -1, done = parts ? parts.slice(1) : [];
        return L.filter(m => m.f === f && done.every((q, i) => pathOf(m)[i] === q));
    }
    function points(s, c, sel) {
        const z = geo(s, c), r = Math.max(22, z.cells ? z.S * .47 : z.r * 1.1), out = [], used = new Set();
        const add = (i, k, label) => { if (used.has(i)) return; used.add(i); const [x, y] = z.XY(i); out.push({id: `c${i}`, x, y, r, k, label}); };
        if (s.over) return out;
        const nm = i => nameOf(s, i), help = c.help !== false;
        if (s.ph === 'trou') { for (let i = 0; i < s.b.length; i++) add(i, 'pick', ['Vider le trou {a}', {a: nm(i)}]); return out; }
        const L = legal(s), parts = selParts(sel), mine_ = new Set(L.map(m => m.f).filter(f => f >= 0));
        const placing = L.some(m => m.f < 0);
        const cur = parts ? matching(s, parts) : placing ? L.filter(m => m.f < 0) : [];
        const k = parts ? parts.length - 1 : 0;
        if (parts && k > 0) add(parts[parts.length - 1], 'sel', ['Ma pièce est en {a}', {a: nm(parts[parts.length - 1])}]);
        for (const m of cur) {
            const P = pathOf(m), q = P[k]; if (q == null) continue;
            const removal = m.x != null && m.x >= 0 && k === P.length - 1, takes = !!(m.c && m.c.length);
            if (removal) add(q, help ? 'take' : 'pick', ['Retirer le pion en {a}', {a: nm(q)}]);
            else if (m.f < 0) add(q, help && parts ? 'go' : 'pick', s.v === 'tigres' ? ['Poser une chèvre en {a}', {a: nm(q)}] : ['Poser un pion en {a}', {a: nm(q)}]);
            else add(q, help ? (takes ? 'take' : 'go') : 'pick', takes ? ['Prendre et aller en {b}', {b: nm(q)}] : ['Aller en {b}', {b: nm(q)}]);
        }
        if (parts && parts[0] >= 0) for (const m of cur) if (m.p && m.p.length > k + 1) add(m.t, help ? 'take' : 'pick', ['Prendre et finir en {b}', {b: nm(m.t)}]);
        if (parts && k > 0 && cur.some(m => pathOf(m).length === k)) out.push({id: 'stop', k: 'btn', label: ['S’arrêter ici']});
        if (!parts || k === 0) if (!parts || parts[0] >= 0) for (const i of mine_) add(i, parts && i === parts[0] ? 'sel' : 'pick', [who(s, s.b[i]), {a: nm(i)}]);
        if (parts && k === 0 && !mine_.has(parts[0])) add(parts[0], 'sel', ['Ma pièce est en {a}', {a: nm(parts[0])}]);
        if (parts && k > 0) out.push({id: 'annule', k: 'btn', label: ['Recommencer ce coup']});
        return out;
    }
    function tap(s, c, id, sel) {
        if (s.over) return {sel: null};
        const parts = selParts(sel);
        if (id === 'annule') return {sel: null};
        if (id === 'stop') { const m = parts && matching(s, parts).find(m => pathOf(m).length === parts.length - 1); return m ? {move: m} : {sel}; }
        const i = Number(String(id).slice(1));
        if (s.ph === 'trou') return {move: {h: i}};
        const L = legal(s), placing = L.some(m => m.f < 0);
        const cur = parts ? matching(s, parts) : placing ? L.filter(m => m.f < 0) : [];
        const k = parts ? parts.length - 1 : 0;
        if (parts && k > 0 && i === parts[parts.length - 1]) { const m = cur.find(m => pathOf(m).length === k); if (m) return {move: m}; }
        const next = cur.filter(m => pathOf(m)[k] === i);
        if (next.length) {
            if (next.every(m => pathOf(m).length === k + 1)) return {move: next[0]};
            const base = parts ? sel : '-1';
            return {sel: `${base}>${i}`, say: next.some(m => m.x != null) ? 'Trois à la file ! Touche un pion adverse à retirer.' : ''};
        }
        if (parts && parts[0] >= 0) { const m = cur.find(m => m.p && m.t === i); if (m) return {move: m}; }
        if (parts && k === 0 && i === parts[0]) return {sel: null};
        if (s.b[i] >= 0 && mine(s.b[i], s.turn)) {
            if (L.some(m => m.f === i)) return {sel: String(i)};
            const forced = L[0]?.c && famille(s.v) === 'dames' && s.must;
            return {sel: null, say: forced ? 'Une prise est possible : elle est obligatoire.' : 'Ce pion ne peut pas bouger.'};
        }
        return {sel: null};
    }
    function tell(s, m) {
        if (m.h != null) return ['vide le trou {a}', {a: nameOf(s, m.h)}];
        const a = m.f >= 0 ? nameOf(s, m.f) : '', b = nameOf(s, m.t);
        if (m.f < 0) return m.x != null ? ['pose en {a} et retire le pion en {b}', {a: b, b: nameOf(s, m.x)}] : s.v === 'tigres' ? ['pose une chèvre en {a}', {a: b}] : ['pose en {a}', {a: b}];
        if (m.x != null) return ['de {a} à {b} et retire le pion en {x}', {a, b, x: nameOf(s, m.x)}];
        const n = m.c ? m.c.length : famille(s.v) === 'tafl' ? (() => { const q = copy(s); return doMove(q, m).taken.length; })() : 0;
        if (!n) return ['de {a} à {b}', {a, b}];
        return n === 1 ? ['de {a} à {b}, une prise', {a, b}] : ['de {a} à {b}, {n} prises', {a, b, n: String(n)}];
    }
    const nameAt = (c, i) => c.players?.[i]?.name || '';
    function status(s, c) {
        const name = nameAt(c, s.turn), v = s.v;
        if (v === 'triangle') { const n = s.b.filter(x => x >= 0).length; if (s.ph === 'trou') return ['Touche le trou que tu veux vider pour commencer.']; return n === 1 ? ['Il reste un pion.'] : ['Il reste {n} pions. Touche un pion, puis son trou d’arrivée.', {n: String(n)}]; }
        if (c.players?.[s.turn]?.ai) return ['{name} réfléchit.', {name}];
        if (famille(v) === 'tafl') return s.turn ? ['À {name}, les gardes du roi : touche une pièce, puis sa case.', {name}] : ['À {name}, les assaillants : touche un pion, puis sa case.', {name}];
        if (v === 'canadiennes' || v === 'turques') { const L = legal(s); return L[0]?.c && s.must ? ['À {name} : une prise est obligatoire.', {name}] : ['À {name} : touche un pion, puis sa case d’arrivée.', {name}]; }
        if (v === 'merelle6') return s.hand[s.turn] > 0 ? ['À {name} : pose un pion sur un point libre.', {name}] : ['À {name} : fais glisser un pion vers un point voisin.', {name}];
        if (v === 'citadelle') return s.turn ? ['À {name}, les défenseurs : touche un défenseur, puis son point.', {name}] : ['À {name}, les assaillants : avance un assaillant vers la citadelle.', {name}];
        return s.turn ? ['À {name}, les tigres : touche un tigre, puis son point.', {name}] : s.hand[0] > 0 ? ['À {name}, les chèvres : pose une chèvre sur un point libre.', {name}] : ['À {name}, les chèvres : déplace une chèvre d’un pas.', {name}];
    }
    /** la phrase de la fin */
    function endText(s, c) {
        const w = s.win, name = nameAt(c, w), other = nameAt(c, 1 - w), v = s.v;
        if (v === 'triangle') { const n = s.b.filter(x => x >= 0).length; return n === 1 ? ['Bravo : il ne reste qu’un seul pion !'] : n <= s.mini ? ['Bravo : il reste {n} pions, on ne peut pas faire mieux avec ce trou de départ !', {n: String(n)}] : ['Plus aucun saut possible : il reste {n} pions.', {n: String(n)}]; }
        switch (s.why) {
        case 'roi': return ['Le roi est pris : {name} gagne avec les assaillants.', {name}];
        case 'coin': return ['Le roi s’est échappé dans un coin : {name} gagne.', {name}];
        case 'citadelle': return ['La citadelle est prise : {name} gagne avec les assaillants.', {name}];
        case 'defenseurs': return ['Il n’y a plus de défenseur : {name} gagne.', {name}];
        case 'manque': return ['Il reste moins de neuf assaillants : la citadelle tient, {name} gagne.', {name}];
        case 'mange': return ['Les tigres ont pris {n} chèvres : {name} gagne.', {n: String(20 - s.hand[0] - count(s, 0)), name}];
        case 'pions': return ['{name} gagne : {other} n’a plus assez de pions.', {name, other}];
        case 'bloque': return v === 'tigres' && w === 0 ? ['Les tigres sont enfermés : {name} gagne avec les chèvres.', {name}] : ['{other} ne peut plus bouger : {name} gagne.', {name, other}];
        case 'repetition': return ['La même position est revenue trois fois : égalité.'];
        case 'un': return ['Un pion contre un pion : égalité.'];
        case 'calme': return ['Trop de coups sans prise : égalité.'];
        default: return w < 0 ? ['La partie est trop longue : égalité.'] : ['La partie est trop longue : {name} a gardé la plus grande part de ses pions et gagne.', {name}];
        }
    }
    const score = (s, c, p) => {
        if (s.v === 'triangle') return p ? null : s.b.filter(x => x >= 0).length;
        if (s.v === 'tigres') return p ? 20 - s.hand[0] - count(s, 0) : count(s, 0) + s.hand[0];
        return count(s, p) + s.hand[p];
    };

    const API = {
        size, legal, sw, swPiece, solve, geo, nameOf, verdict, moves,
        create,
        play(s, m, c) {
            const u = play(s, m); const anim = {ms: m.f < 0 || m.h != null ? 260 : 260 + 180 * Math.max(0, (m.p || [m.t]).length - 1) + (u.taken.length ? 120 : 0)};
            const out = {anim, snd: s.over ? 'gagne' : u.taken.length && m.h == null ? 'prise' : 'pose'};
            if (u.blown >= 0) out.say = ['Un défenseur n’a pas pris : il est retiré, en {a}.', {a: nameOf(s, u.blown)}];
            return out;
        },
        ai: (s, c, level, X) => best(s, level, X),
        hint: (s, c, X) => best(s, 'difficile', X),
        tell, status, points, tap, draw, score,
        result(s, c) { if (s.v === 'triangle') return {win: s.win === 0 ? [0] : [], draw: false, pts: [s.b.filter(x => x >= 0).length], text: endText(s, c)}; return {win: s.win < 0 ? [] : [s.win], draw: s.win < 0, pts: [score(s, c, 0), score(s, c, 1)], text: endText(s, c)}; },
        best(s) { if (s.v !== 'triangle') return null; const n = s.b.filter(x => x >= 0).length; return {v: n, label: n === 1 ? ['Un seul pion restant'] : ['{n} pions restants', {n: String(n)}], low: true}; },
    };
    const OUT = {cousins: API};
    if (typeof module !== 'undefined' && module.exports) module.exports = OUT;
    root.LCNDA_JEUX_TRAD10 = OUT;
})(typeof window !== 'undefined' ? window : globalThis);
