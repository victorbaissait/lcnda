/* LCNDA — 🐘 Échecs chinois (xiangqi) : le moteur (sans écran). Testé dans Node (tests/test-jeux-plateau4.js).
 * Plateau de 9 colonnes × 10 rangées ; on joue sur les croisements. Le fleuve coupe le plateau en deux ; chaque camp a un palais (3 × 3).
 * Pièces : 'K' général, 'A' conseiller, 'E' éléphant, 'H' cheval, 'R' char, 'C' canon, 'P' soldat (rouges en majuscules, en bas ;
 * noirs en minuscules, en haut). Les rouges commencent.
 *  - Général : un pas droit, sans sortir du palais. Conseiller : un pas en diagonale, dans le palais.
 *  - Éléphant : deux pas en diagonale, jamais au-delà du fleuve ; bloqué si le point du milieu est occupé.
 *  - Cheval : un pas droit puis un pas en diagonale vers l'extérieur ; bloqué si le point du premier pas est occupé.
 *  - Char : comme la tour des échecs. Canon : se déplace comme le char, mais prend en sautant par-dessus exactement une pièce.
 *  - Soldat : un pas en avant ; après le fleuve, aussi un pas de côté. Jamais en arrière.
 *  - Les deux généraux ne doivent jamais se faire face sur une colonne sans pièce entre eux. On ne peut pas laisser son général en échec.
 *  - Celui qui ne peut plus jouer (mat ou pat) a perdu. Règles simplifiées : la même position trois fois, ou 60 coups de chaque côté
 *    sans prise, et la partie est nulle.
 * Cases : index r * 9 + c, r = 0 la rangée du haut (côté noir), c = 0 la colonne de gauche (vue des rouges).
 * L'ordinateur reprend la façon de faire des Échecs (app-jeu-echecs-moteur.js) : alpha-bêta (négamax), recherche des prises au calme,
 * ordre des coups (la plus grosse prise avec la plus petite pièce), approfondissement progressif borné en temps, le niveau facile se trompe.
 * Peut aussi tourner dans un Worker (l'écran lui confie la réflexion pour ne pas figer la page).
 */
(function (root) {
    'use strict';
    const W = 9, H = 10, N = 90, DRAW = 120;
    const START = 'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR r';
    const isRed = p => p !== '' && p === p.toUpperCase();
    const rc = i => [Math.floor(i / W), i % W];
    const at = (r, c) => (r >= 0 && r < H && c >= 0 && c < W ? r * W + c : -1);
    const inPalace = (r, c, red) => c >= 3 && c <= 5 && (red ? r >= 7 && r <= 9 : r >= 0 && r <= 2);
    const ownSide = (r, red) => (red ? r >= 5 : r <= 4);
    const ORTH = [[-1, 0], [1, 0], [0, -1], [0, 1]], DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    const HORSE = [[-2, -1, -1, 0], [-2, 1, -1, 0], [2, -1, 1, 0], [2, 1, 1, 0], [-1, -2, 0, -1], [1, -2, 0, -1], [-1, 2, 0, 1], [1, 2, 0, 1]]; // [dr, dc, jambe dr, jambe dc]
    const VAL = {k: 0, a: 200, e: 200, h: 400, r: 900, c: 450, p: 100};

    function fromText(t = START) {
        const [pl, turn = 'r'] = String(t).trim().split(/\s+/);
        const b = [];
        for (const ch of pl.replace(/\//g, '')) { if (/\d/.test(ch)) for (let k = 0; k < Number(ch); k++) b.push(''); else b.push(ch); }
        if (b.length !== N) throw new Error('Position illisible.');
        const s = {b, turn: turn === 'b' ? 'b' : 'r', kr: b.indexOf('K'), kb: b.indexOf('k'), keys: [], quiet: 0, ply: 0, over: false, winner: '', reason: ''};
        s.keys.push(key(s));
        return s;
    }
    function toText(s) {
        let out = '';
        for (let r = 0; r < H; r++) { let e = 0; for (let c = 0; c < W; c++) { const p = s.b[r * W + c]; if (!p) { e++; continue; } if (e) { out += e; e = 0; } out += p; } if (e) out += e; if (r < H - 1) out += '/'; }
        return `${out} ${s.turn}`;
    }
    const create = () => fromText(START);
    const clone = s => ({...s, b: s.b.slice(), keys: s.keys.slice()});
    const key = s => s.b.map(p => p || '.').join('') + s.turn;

    /* ═════ Attaques ═════ */
    /** la case sq est-elle attaquée par le camp byRed ? (char, canon, cheval, soldat ; le général face à face est vu à part) */
    function attacked(b, sq, byRed) {
        const [r, c] = rc(sq);
        const R = byRed ? 'R' : 'r', C = byRed ? 'C' : 'c', Hh = byRed ? 'H' : 'h', P = byRed ? 'P' : 'p';
        for (const [dr, dc] of ORTH) {
            let y = r + dr, x = c + dc, screen = false;
            while (y >= 0 && y < H && x >= 0 && x < W) {
                const p = b[y * W + x];
                if (p) { if (!screen) { if (p === R) return true; screen = true; } else { if (p === C) return true; break; } }
                y += dr; x += dc;
            }
        }
        for (const [dr, dc, lr, lc] of HORSE) {
            // un cheval en (r - dr, c - dc) arrive ici ; sa jambe est à côté de lui, dans le sens du grand pas
            const hr = r - dr, hc = c - dc, h = at(hr, hc); if (h < 0 || b[h] !== Hh) continue;
            if (!b[at(hr + lr, hc + lc)]) return true;
        }
        // soldats : devant eux, et de côté une fois le fleuve passé
        const back = byRed ? 1 : -1, pb = at(r + back, c); if (pb >= 0 && b[pb] === P) return true;
        for (const dc of [-1, 1]) { const x = at(r, c + dc); if (x >= 0 && b[x] === P && !ownSide(r, byRed)) return true; }
        return false;
    }
    /** les généraux se font face ? */
    function facing(b, kr, kb) {
        if (kr < 0 || kb < 0 || kr % W !== kb % W) return false;
        for (let i = kb + W; i < kr; i += W) if (b[i]) return false;
        return true;
    }
    const inCheck = (s, side = s.turn) => { const red = side === 'r'; return attacked(s.b, red ? s.kr : s.kb, !red) || facing(s.b, s.kr, s.kb); };

    /* ═════ Coups ═════ */
    function pseudo(s, capturesOnly = false) {
        const b = s.b, red = s.turn === 'r', out = [];
        const mine = p => p !== '' && isRed(p) === red;
        const add = (from, to) => { const cap = b[to]; if (cap && mine(cap)) return; if (capturesOnly && !cap) return; out.push({from, to, p: b[from], cap}); };
        for (let i = 0; i < N; i++) {
            const p = b[i]; if (!mine(p)) continue;
            const t = p.toLowerCase(), [r, c] = rc(i);
            if (t === 'k') { for (const [dr, dc] of ORTH) if (inPalace(r + dr, c + dc, red)) add(i, at(r + dr, c + dc)); }
            else if (t === 'a') { for (const [dr, dc] of DIAG) if (inPalace(r + dr, c + dc, red)) add(i, at(r + dr, c + dc)); }
            else if (t === 'e') { for (const [dr, dc] of DIAG) { const y = r + 2 * dr, x = c + 2 * dc, to = at(y, x); if (to < 0 || !ownSide(y, red) || b[at(r + dr, c + dc)]) continue; add(i, to); } }
            else if (t === 'h') { for (const [dr, dc, lr, lc] of HORSE) { const to = at(r + dr, c + dc); if (to < 0 || b[at(r + lr, c + lc)]) continue; add(i, to); } }
            else if (t === 'r') { for (const [dr, dc] of ORTH) { let y = r + dr, x = c + dc; while (y >= 0 && y < H && x >= 0 && x < W) { const to = y * W + x; add(i, to); if (b[to]) break; y += dr; x += dc; } } }
            else if (t === 'c') {
                for (const [dr, dc] of ORTH) {
                    let y = r + dr, x = c + dc, screen = false;
                    while (y >= 0 && y < H && x >= 0 && x < W) {
                        const to = y * W + x;
                        if (!screen) { if (b[to]) screen = true; else if (!capturesOnly) out.push({from: i, to, p, cap: ''}); }
                        else if (b[to]) { if (!mine(b[to])) out.push({from: i, to, p, cap: b[to]}); break; }
                        y += dr; x += dc;
                    }
                }
            } else if (t === 'p') {
                const f = at(r + (red ? -1 : 1), c); if (f >= 0) add(i, f);
                if (!ownSide(r, red)) for (const dc of [-1, 1]) { const x = at(r, c + dc); if (x >= 0) add(i, x); }
            }
        }
        return out;
    }
    function make(s, m) {
        const u = {cap: s.b[m.to], kr: s.kr, kb: s.kb, quiet: s.quiet};
        s.b[m.to] = s.b[m.from]; s.b[m.from] = '';
        if (m.p === 'K') s.kr = m.to; else if (m.p === 'k') s.kb = m.to;
        if (u.cap === 'K') s.kr = -1; else if (u.cap === 'k') s.kb = -1;
        s.quiet = u.cap ? 0 : s.quiet + 1;
        s.turn = s.turn === 'r' ? 'b' : 'r';
        return u;
    }
    function unmake(s, m, u) { s.turn = s.turn === 'r' ? 'b' : 'r'; s.b[m.from] = s.b[m.to]; s.b[m.to] = u.cap; s.kr = u.kr; s.kb = u.kb; s.quiet = u.quiet; }
    function legal(s) {
        const out = [];
        for (const m of pseudo(s)) { const side = s.turn, u = make(s, m); if (!inCheck(s, side)) out.push(m); unmake(s, m, u); }
        return out;
    }
    /** où va une pièce : la liste des coups permis depuis from */
    const movesFrom = (s, from) => legal(s).filter(m => m.from === from);
    /** la fin de partie après un coup : 'mat' | 'pat' | 'repetition' | 'calme' | '' */
    function status(s) {
        if (!legal(s).length) return inCheck(s) ? 'mat' : 'pat';
        const k = key(s); if (s.keys.filter(x => x === k).length >= 3) return 'repetition';
        if (s.quiet >= DRAW) return 'calme';
        return '';
    }
    /** jouer un coup {from, to} : rend le coup complet (avec la pièce prise) ou null */
    function play(s, mv) {
        if (s.over) return null;
        const m = legal(s).find(x => x.from === mv.from && x.to === mv.to); if (!m) return null;
        make(s, m); s.ply++; s.keys.push(key(s));
        const st = status(s);
        if (st) { s.over = true; s.reason = st; s.winner = st === 'mat' || st === 'pat' ? (s.turn === 'r' ? 'b' : 'r') : ''; }
        return {...m, check: !s.over && inCheck(s)};
    }

    /* ═════ L'ordinateur ═════ */
    /** l'évaluation, du point de vue du camp qui a le trait */
    function evaluate(s) {
        let v = 0;
        for (let i = 0; i < N; i++) {
            const p = s.b[i]; if (!p) continue;
            const red = isRed(p), t = p.toLowerCase(), [r, c] = rc(i), adv = red ? 9 - r : r; // adv : rangées avancées depuis sa base
            let x = VAL[t];
            if (t === 'p') { if (adv >= 5) x += 90 + (adv < 9 ? 20 : 0) - Math.abs(c - 4) * 8; else x += (adv - 3) * 10; }
            else if (t === 'h' || t === 'c') x += 12 - Math.abs(c - 4) * 3 + (t === 'h' ? Math.min(adv, 6) * 5 : 0);
            else if (t === 'r') x += Math.min(adv, 6) * 4;
            v += red ? x : -x;
        }
        return s.turn === 'r' ? v : -v;
    }
    const MATE = 100000;
    function order(moves, best) {
        const sc = m => (best && m.from === best.from && m.to === best.to ? 1e6 : 0) + (m.cap ? 10 * (VAL[m.cap.toLowerCase()] || 5000) - VAL[m.p.toLowerCase()] / 10 + 1000 : 0);
        return moves.map(m => [sc(m), m]).sort((a, b) => b[0] - a[0]).map(x => x[1]);
    }
    /** le coup de l'ordinateur : {move, score, depth} ; o.level 'facile' | 'moyen' | 'difficile', o.ms, o.rand, o.depth */
    function bestMove(s0, o = {}) {
        const s = clone(s0), level = o.level || 'moyen', rand = o.rand || Math.random;
        const all = legal(s); if (!all.length) return {move: null, score: 0, depth: 0};
        if (all.length === 1) return {move: all[0], score: 0, depth: 0};
        const maxDepth = o.depth || (level === 'facile' ? 1 : level === 'moyen' ? 3 : 6), limit = o.ms ?? (level === 'facile' ? 200 : level === 'moyen' ? 700 : 1500);
        const t0 = Date.now(); let nodes = 0, stop = false;
        const seen = new Map(); s.keys.forEach(k => seen.set(k, (seen.get(k) || 0) + 1));
        const tick = () => { if ((++nodes & 1023) === 0 && Date.now() - t0 > limit) stop = true; };
        function quiet(alpha, beta, qd) {
            tick(); const stand = evaluate(s);
            if (stand >= beta) return beta; if (alpha < stand) alpha = stand; if (qd > 6 || stop) return alpha;
            for (const m of order(pseudo(s, true))) {
                const side = s.turn, u = make(s, m); if (inCheck(s, side)) { unmake(s, m, u); continue; }
                const v = -quiet(-beta, -alpha, qd + 1); unmake(s, m, u);
                if (v >= beta) return beta; if (v > alpha) alpha = v;
            }
            return alpha;
        }
        function search(depth, alpha, beta, ply) {
            tick(); if (stop) return 0;
            if (ply && s.quiet >= DRAW) return 0;
            if (ply) { const k = key(s); if ((seen.get(k) || 0) >= 1) return 0; } // une position déjà vue : comptée nulle (évite de tourner en rond)
            if (depth <= 0) return quiet(alpha, beta, 0);
            let any = false, best = -Infinity; const k = ply ? key(s) : null; if (k) seen.set(k, (seen.get(k) || 0) + 1);
            for (const m of order(pseudo(s))) {
                const side = s.turn, u = make(s, m); if (inCheck(s, side)) { unmake(s, m, u); continue; }
                any = true; const chk = depth <= 1 && ply < 8 && inCheck(s);
                const v = -search(depth - 1 + (chk ? 1 : 0), -beta, -alpha, ply + 1); unmake(s, m, u);
                if (stop) break;
                if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
            }
            if (k) seen.set(k, seen.get(k) - 1);
            if (!any) return -MATE + ply; // mat ou pat : perdu
            return best;
        }
        let bestM = all[0], bestScore = -Infinity, reached = 0;
        for (let d = 1; d <= maxDepth; d++) {
            let curBest = null, curScore = -Infinity, alpha = -Infinity; const scored = [];
            for (const m of order(all, bestM)) {
                const u = make(s, m); const v = -search(d - 1, -Infinity, -alpha, 1); unmake(s, m, u);
                if (stop) break;
                scored.push([v, m]); if (v > curScore) { curScore = v; curBest = m; } if (v > alpha) alpha = v;
            }
            if (stop && !curBest) break;
            if (curBest && (!stop || curScore >= bestScore)) { bestM = curBest; bestScore = curScore; reached = d; }
            if (stop || Math.abs(curScore) > MATE - 100) break;
            if (level === 'facile' && scored.length) { // le niveau facile se trompe souvent
                const ok = scored.filter(([v]) => v >= curScore - 250); bestM = ok[Math.floor(rand() * ok.length)][1];
                if (rand() < 0.3) bestM = all[Math.floor(rand() * all.length)];
            }
        }
        return {move: bestM, score: bestScore, depth: reached};
    }
    const FILES = 'abcdefghi';
    /** le nom d'un point, vu des rouges : a1 en bas à gauche, i10 en haut à droite */
    const sqName = i => { const [r, c] = rc(i); return FILES[c] + (H - r); };
    const uci = m => sqName(m.from) + '-' + sqName(m.to);

    const API = {W, H, N, DRAW, START, VAL, isRed, rc, at, inPalace, ownSide, fromText, toText, create, clone, key, attacked, facing, inCheck, pseudo, make, unmake, legal, movesFrom, status, play, evaluate, bestMove, sqName, uci};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_XIANGQI = API;
    // dans un Worker : réfléchir sans figer la page
    if (typeof window === 'undefined' && typeof importScripts === 'function' && typeof self !== 'undefined') {
        self.onmessage = e => { const {id, pos, keys, quiet, level, ms} = e.data || {}; try { const s = fromText(pos); if (Array.isArray(keys)) s.keys = keys; s.quiet = Number(quiet) || 0; const r = bestMove(s, {level, ms}); self.postMessage({id, move: r.move ? {from: r.move.from, to: r.move.to} : null}); } catch (er) { self.postMessage({id, error: String(er?.message || er)}); } };
    }
})(typeof window !== 'undefined' ? window : globalThis);
