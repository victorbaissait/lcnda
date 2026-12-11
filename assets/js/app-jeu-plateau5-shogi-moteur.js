/* LCNDA — ☗ Échecs japonais (shogi) : le moteur (sans écran). Testé dans Node (tests/test-jeux-autrefois.js).
 * Plateau de 9 × 9 cases. Camp 0 en bas (il commence ; ses pièces en majuscules), camp 1 en haut (minuscules). Pièces :
 * 'K' roi, 'R' tour, 'B' fou, 'G' général d'or, 'S' général d'argent, 'N' cavalier, 'L' lance, 'P' pion ; une pièce promue porte un '+'
 * ('+R' dragon, '+B' cheval-dragon, '+S' '+N' '+L' '+P' : comme un général d'or).
 *  - Roi : un pas dans tous les sens. Or : un pas, sauf en diagonale arrière. Argent : un pas en avant ou en diagonale.
 *    Cavalier : deux cases en avant puis une de côté (il saute), seulement vers l'avant. Lance : tout droit en avant, sans sauter.
 *    Pion : un pas en avant (il prend comme il avance). Tour, fou : comme aux échecs. Dragon : tour + un pas en diagonale ;
 *    cheval-dragon : fou + un pas droit.
 *  - Promotion : en entrant, en sortant ou en restant dans les 3 rangées d'en face, une pièce (sauf roi et or) peut se retourner ;
 *    obligée si elle ne pourrait plus jamais bouger (pion ou lance sur la dernière rangée, cavalier sur les deux dernières).
 *  - Parachutage : une pièce prise change de camp et va dans la main de celui qui l'a prise ; à son tour, au lieu de bouger, on peut la
 *    poser (non promue) sur n'importe quelle case libre. Interdits : une pièce qui ne pourrait plus bouger (comme ci-dessus), deux pions
 *    non promus du même camp sur une colonne (nifu), et mater en posant un pion (uchifuzume).
 *  - On gagne en matant le roi adverse ; celui qui ne peut plus jouer a perdu. Règles simplifiées : la même position quatre fois
 *    (sennichite), ou 500 coups en tout : partie nulle.
 * Cases : r * 9 + c, r = 0 la rangée du haut, c = 0 la colonne de gauche vue du camp 0 (la colonne « 9 » des Japonais).
 * Un coup : {from, to, promo} ou {drop: 'P', to}. État : {b, h: [{R, B, G, S, N, L, P} ×2], turn, k: [roi 0, roi 1], over, winner, reason, ply, keys}.
 * L'ordinateur : la réflexion commune des jeux d'autrefois (app-jeu-plateau5-recherche.js : alpha-bêta comme aux Échecs et aux
 * Échecs chinois) ; peut tourner dans un Worker (l'écran lui confie la réflexion pour ne pas figer la page).
 */
(function (root) {
    'use strict';
    if (typeof window === 'undefined' && typeof importScripts === 'function' && !root.LCNDA_P5_RECHERCHE) { try { importScripts('app-jeu-plateau5-recherche.js'); } catch (_) { /* repli : la page réfléchit */ } }
    const R5 = () => root.LCNDA_P5_RECHERCHE || (typeof require === 'function' ? require('./app-jeu-plateau5-recherche.js') : null);
    const W = 9, N = 81, MAXPLY = 500;
    const START = 'lnsgkgsnl/1r5b1/ppppppppp/9/9/9/PPPPPPPPP/1B5R1/LNSGKGSNL b -';
    const HAND = ['R', 'B', 'G', 'S', 'N', 'L', 'P'];
    const rc = i => [Math.floor(i / W), i % W];
    const at = (r, c) => (r >= 0 && r < W && c >= 0 && c < W ? r * W + c : -1);
    const side = p => (!p ? -1 : p === p.toUpperCase() ? 0 : 1);
    const type = p => p.toUpperCase();
    const base = p => type(p).replace('+', '');
    const own = (t, sd) => (sd === 0 ? t : t.toLowerCase());
    const PROMOTABLE = new Set(['R', 'B', 'S', 'N', 'L', 'P']);
    const GOLDS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0]];
    const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    /** les pas, les glissades et les sauts de chaque pièce, vus du camp 0 (en avant = rangée -1) */
    const MOVES = {
        K: {step: ORTH.concat(DIAG)}, G: {step: GOLDS}, S: {step: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 1]]}, N: {jump: [[-2, -1], [-2, 1]]},
        L: {slide: [[-1, 0]]}, P: {step: [[-1, 0]]}, R: {slide: ORTH}, B: {slide: DIAG},
        '+R': {slide: ORTH, step: DIAG}, '+B': {slide: DIAG, step: ORTH}, '+S': {step: GOLDS}, '+N': {step: GOLDS}, '+L': {step: GOLDS}, '+P': {step: GOLDS},
    };
    const has = (list, dr, dc) => !!list && list.some(([a, b]) => a === dr && b === dc);
    const VAL = {P: 90, L: 230, N: 260, S: 400, G: 450, B: 650, R: 750, K: 0, '+P': 430, '+L': 420, '+N': 420, '+S': 440, '+B': 880, '+R': 1000};
    const HVAL = {P: 110, L: 260, N: 290, S: 460, G: 520, B: 760, R: 880};

    function fromText(t = START) {
        const [pl, turn = 'b', hands = '-'] = String(t).trim().split(/\s+/);
        const b = []; let pro = false;
        for (const ch of pl.replace(/\//g, '')) { if (ch === '+') { pro = true; continue; } if (/\d/.test(ch)) for (let k = 0; k < Number(ch); k++) b.push(''); else { b.push(pro ? '+' + ch : ch); pro = false; } }
        if (b.length !== N) throw new Error('Position illisible.');
        const h = [{}, {}]; HAND.forEach(x => { h[0][x] = 0; h[1][x] = 0; });
        if (hands !== '-') { let n = ''; for (const ch of hands) { if (/\d/.test(ch)) { n += ch; continue; } const sd = side(ch); h[sd][ch.toUpperCase()] += Number(n || 1); n = ''; } }
        const s = {b, h, turn: turn === 'w' ? 1 : 0, k: [b.indexOf('K'), b.indexOf('k')], over: false, winner: -1, reason: '', ply: 0, keys: []};
        s.keys.push(key(s));
        return s;
    }
    function toText(s) {
        let out = '';
        for (let r = 0; r < W; r++) { let e = 0; for (let c = 0; c < W; c++) { const p = s.b[r * W + c]; if (!p) { e++; continue; } if (e) { out += e; e = 0; } out += p; } if (e) out += e; if (r < W - 1) out += '/'; }
        let hs = ''; [0, 1].forEach(sd => HAND.forEach(x => { const n = s.h[sd][x]; if (n) hs += (n > 1 ? n : '') + own(x, sd); }));
        return `${out} ${s.turn ? 'w' : 'b'} ${hs || '-'}`;
    }
    const create = () => fromText(START);
    const clone = s => ({...s, b: s.b.slice(), h: [{...s.h[0]}, {...s.h[1]}], k: s.k.slice(), keys: s.keys.slice()});
    const key = s => s.b.join(',') + '|' + HAND.map(x => s.h[0][x] + '.' + s.h[1][x]).join(',') + s.turn;
    const zone = (r, sd) => (sd === 0 ? r <= 2 : r >= 6);
    /** une pièce de ce type pourrait-elle encore bouger depuis la rangée r ? */
    const stuck = (t, r, sd) => { const d = sd === 0 ? r : 8 - r; return ((t === 'P' || t === 'L') && d === 0) || (t === 'N' && d <= 1); };

    /* ═════ Attaques ═════ */
    /** la case sq est-elle attaquée par le camp by ? */
    function attacked(b, sq, by) {
        const [r, c] = rc(sq), f = by === 0 ? 1 : -1; // f : retourne le sens vers celui du camp 0
        for (const [dr, dc] of ORTH.concat(DIAG)) {
            // une pièce du camp by en (r - dr, c - dc) qui va de dr, dc
            let y = r - dr, x = c - dc, k = 1;
            while (y >= 0 && y < W && x >= 0 && x < W) {
                const p = b[y * W + x];
                if (p) {
                    if (side(p) === by) { const m = MOVES[type(p)], d0 = dr * f; if ((k === 1 && has(m.step, d0, dc)) || has(m.slide, d0, dc)) return true; }
                    break;
                }
                y -= dr; x -= dc; k++;
            }
        }
        // les cavaliers : deux rangées « derrière » la case, vu du camp by
        for (const dc of [-1, 1]) { const y = r + 2 * f, x = c - dc, i = at(y, x); if (i >= 0 && b[i] === own('N', by)) return true; }
        return false;
    }
    const inCheck = (s, sd = s.turn) => s.k[sd] >= 0 && attacked(s.b, s.k[sd], 1 - sd);

    /* ═════ Coups ═════ */
    function pseudo(s, capturesOnly = false) {
        const b = s.b, sd = s.turn, f = sd === 0 ? 1 : -1, out = [];
        const add = (from, to, t) => {
            const cap = b[to]; if (cap && side(cap) === sd) return false; if (capturesOnly && !cap) return !cap;
            const [fr] = rc(from), [tr] = rc(to);
            if (PROMOTABLE.has(t) && (zone(fr, sd) || zone(tr, sd))) { out.push({from, to, promo: true, p: b[from], cap}); if (!stuck(t, tr, sd)) out.push({from, to, promo: false, p: b[from], cap}); }
            else out.push({from, to, promo: false, p: b[from], cap});
            return !cap;
        };
        for (let i = 0; i < N; i++) {
            const p = b[i]; if (!p || side(p) !== sd) continue;
            const t = type(p), m = MOVES[t], [r, c] = rc(i);
            if (m.step) for (const [dr, dc] of m.step) { const to = at(r + dr * f, c + dc); if (to >= 0) add(i, to, t); }
            if (m.jump) for (const [dr, dc] of m.jump) { const to = at(r + dr * f, c + dc); if (to >= 0) add(i, to, t); }
            if (m.slide) for (const [dr, dc] of m.slide) { let y = r + dr * f, x = c + dc; while (y >= 0 && y < W && x >= 0 && x < W) { const to = y * W + x; if (b[to] && side(b[to]) === sd) break; add(i, to, t); if (b[to]) break; y += dr * f; x += dc; } }
        }
        if (capturesOnly) return out;
        const hand = s.h[sd];
        const pawnCols = new Set(); for (let i = 0; i < N; i++) if (b[i] === own('P', sd)) pawnCols.add(i % W);
        for (const t of HAND) {
            if (!hand[t]) continue;
            for (let to = 0; to < N; to++) {
                if (b[to]) continue; const [r, c] = rc(to);
                if (stuck(t, r, sd) || (t === 'P' && pawnCols.has(c))) continue;
                out.push({drop: t, to, p: own(t, sd), cap: ''});
            }
        }
        return out;
    }
    function make(s, m) {
        const sd = s.turn, u = {cap: s.b[m.to], k: s.k.slice()};
        if (m.drop) { s.b[m.to] = own(m.drop, sd); s.h[sd][m.drop]--; }
        else {
            const p = s.b[m.from];
            if (u.cap && type(u.cap) !== 'K') s.h[sd][base(u.cap)]++;
            s.b[m.to] = m.promo ? '+' + p : p; s.b[m.from] = '';
            if (type(p) === 'K') s.k[sd] = m.to;
            if (u.cap && type(u.cap) === 'K') s.k[1 - sd] = -1;
        }
        s.turn = 1 - sd;
        return u;
    }
    function unmake(s, m, u) {
        const sd = 1 - s.turn; s.turn = sd;
        if (m.drop) { s.b[m.to] = ''; s.h[sd][m.drop]++; }
        else { s.b[m.from] = m.p; s.b[m.to] = u.cap; if (u.cap && type(u.cap) !== 'K') s.h[sd][base(u.cap)]--; }
        s.k = u.k;
    }
    /** un pion posé qui mate : interdit (uchifuzume) */
    function pawnDropMate(s, m) {
        const sd = s.turn, foe = 1 - sd, f = sd === 0 ? -1 : 1, kq = s.k[foe];
        if (m.drop !== 'P' || kq < 0 || m.to + f * W !== kq) return false;
        const u = make(s, m); const mate = !legalRaw(s, false).length; unmake(s, m, u);
        return mate;
    }
    function legalRaw(s, checkDrops = true) {
        const out = [], sd = s.turn, chk = inCheck(s, sd);
        for (const m of pseudo(s)) {
            if (m.drop && !chk) { if (checkDrops && m.drop === 'P' && pawnDropMate(s, m)) continue; out.push(m); continue; }
            const u = make(s, m); const bad = s.k[sd] >= 0 && attacked(s.b, s.k[sd], 1 - sd); unmake(s, m, u);
            if (bad) continue;
            if (checkDrops && m.drop === 'P' && pawnDropMate(s, m)) continue;
            out.push(m);
        }
        return out;
    }
    const legal = s => (s.over ? [] : legalRaw(s, true));
    const same = (a, b) => a.to === b.to && (a.drop ? a.drop === b.drop : !b.drop && a.from === b.from && !!a.promo === !!b.promo);
    /** jouer un coup : rend le coup complet (avec la pièce prise) ou null */
    function play(s, mv) {
        if (s.over || !mv) return null;
        const m = legal(s).find(x => same(x, mv)); if (!m) return null;
        make(s, m); s.ply++; s.keys.push(key(s));
        if (!legal(s).length) { s.over = true; s.winner = 1 - s.turn; s.reason = inCheck(s) ? 'mat' : 'pat'; }
        else if (s.keys.filter(k => k === s.keys[s.keys.length - 1]).length >= 4) { s.over = true; s.winner = -1; s.reason = 'repetition'; }
        else if (s.ply >= MAXPLY) { s.over = true; s.winner = -1; s.reason = 'longue'; }
        return {...m, check: !s.over && inCheck(s)};
    }

    /* ═════ L'ordinateur ═════ */
    function evaluate(s) {
        let v = 0;
        for (let i = 0; i < N; i++) {
            const p = s.b[i]; if (!p) continue;
            const sd = side(p), t = type(p), [r] = rc(i), adv = sd === 0 ? 8 - r : r;
            let x = VAL[t];
            if (t === 'P') x += adv * 4; else if (t === 'S' || t === 'G' || t[0] === '+') x += Math.min(adv, 5) * 3;
            v += sd === 0 ? x : -x;
        }
        for (const t of HAND) v += (s.h[0][t] - s.h[1][t]) * HVAL[t];
        // le roi : ses gardes (or et argent tout près), et les pièces ennemies qui rôdent autour
        for (const sd of [0, 1]) {
            const kq = s.k[sd]; if (kq < 0) { v += sd === 0 ? -50000 : 50000; continue; }
            const [kr, kc] = rc(kq); let g = 0, d = 0;
            for (let y = kr - 2; y <= kr + 2; y++) for (let x = kc - 2; x <= kc + 2; x++) { const i = at(y, x); if (i < 0 || !s.b[i]) continue; const p = s.b[i]; if (side(p) === sd) { if (Math.abs(y - kr) <= 1 && Math.abs(x - kc) <= 1 && /G|S/.test(type(p))) g++; } else d++; }
            const sc = g * 18 - d * 22 - (kc === 4 && (sd === 0 ? kr === 8 : kr === 0) ? 0 : 0);
            v += sd === 0 ? sc : -sc;
        }
        return s.turn === 0 ? v : -v;
    }
    function noisy(s) {
        const sd = s.turn, out = [];
        for (const m of pseudo(s, true)) { if (!m.cap) continue; const u = make(s, m); const bad = s.k[sd] >= 0 && attacked(s.b, s.k[sd], 1 - sd); unmake(s, m, u); if (!bad) out.push(m); }
        return out.length ? out : null;
    }
    let SR = null;
    const search = () => SR || (SR = R5().make({
        legal: s => legalRaw(s, true), play: make, undo: unmake, evaluate, key, same,
        history: s => s.keys.slice(0, -1),
        noisy, order: m => (m.cap ? 10 * (VAL[type(m.cap)] || 5000) - (VAL[type(m.p)] || 0) / 10 + 2000 : 0) + (m.promo ? 600 : 0) - (m.drop ? 50 : 0),
        margin: 220, depth: {facile: 1, moyen: 2, difficile: 5}, ms: {facile: 200, moyen: 700, difficile: 1800},
    }));
    /** le coup de l'ordinateur : {move, score, depth} */
    const bestMove = (s, o = {}) => search().bestMove(clone(s), o);
    const FILES = '987654321', RANKS = 'abcdefghi';
    /** le nom d'une case, comme les Japonais la notent : colonne 9 à 1 de gauche à droite, rangée a à i de haut en bas */
    const sqName = i => { const [r, c] = rc(i); return FILES[c] + RANKS[r]; };

    const API = {W, N, START, HAND, VAL, MOVES, rc, at, side, type, base, own, zone, stuck, fromText, toText, create, clone, key, attacked, inCheck, pseudo, make, unmake, legal, same, play, evaluate, bestMove, sqName};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_SHOGI = API;
    if (typeof window === 'undefined' && typeof importScripts === 'function' && typeof self !== 'undefined') {
        self.onmessage = e => { const {id, pos, keys, level, ms} = e.data || {}; try { const s = fromText(pos); if (Array.isArray(keys)) s.keys = keys; const r = bestMove(s, {level, ms}); self.postMessage({id, move: r.move ? {from: r.move.from, to: r.move.to, promo: !!r.move.promo, drop: r.move.drop || ''} : null}); } catch (er) { self.postMessage({id, error: String(er?.message || er)}); } };
    }
})(typeof window !== 'undefined' ? window : globalThis);
