/* LCNDA — 🔠 Mots sur la grille (jeu de lettres à placer sur une grille avec des cases bonus) : le moteur (sans écran).
 * Testé dans Node (tests/test-jeux-plateau3.js).
 * Grille de 15 × 15 ; 100 jetons (98 lettres et 2 jokers) ; 7 lettres chacun. À son tour, on pose des lettres sur UNE ligne ou UNE
 * colonne, sans trou, en touchant les lettres déjà posées (le premier mot passe par l'étoile du centre). Chaque mot formé doit
 * exister. Cases bonus (dessin propre à LCNDA) : lettre ×2 et ×3, mot ×2 et ×3 (l'étoile compte mot ×2) ; les 7 lettres posées
 * d'un coup : 50 points de plus. On peut aussi échanger des lettres (s'il en reste au moins 7 dans le sac) ou passer.
 * Fin : un joueur a posé toutes ses lettres et le sac est vide (il gagne les points des lettres des autres, qui les perdent),
 * ou tout le monde a passé deux fois de suite (chacun perd ses lettres).
 * Dictionnaire : assets/dico/fr-mots.txt.gz (déjà dans l'appli : ~310 000 formes du français, an-array-of-french-words, licence MIT),
 * sans les accents (É = E), rangé dans un arbre de lettres compact (tableaux typés) ; on peut y ajouter les prénoms et noms de l'arbre.
 * L'ordinateur trouve tous les coups possibles (méthode des « ancres » : chaque case vide qui touche une lettre, avec les mots
 * croisés vérifiés d'avance) ; facile : un petit coup au hasard ; moyen : un des bons coups ; difficile : le meilleur, en gardant de
 * bonnes lettres pour la suite.
 * État : {n, board: chaîne de 225 (« . » vide, A-Z, a-z = joker), racks: [chaînes, « ? » = joker], bag, scores, turn, passes, over,
 *         winner, last: {p, tiles, words, score} | null, ply}.
 */
(function (root) {
    'use strict';
    const S = 15, N = S * S, CENTER = 7 * S + 7, RACK = 7, BINGO = 50;
    const COUNTS = {A: 8, B: 2, C: 3, D: 3, E: 15, F: 2, G: 2, H: 2, I: 7, J: 1, K: 1, L: 5, M: 3, N: 6, O: 6, P: 2, Q: 1, R: 6, S: 6, T: 6, U: 5, V: 2, W: 1, X: 1, Y: 1, Z: 1, '?': 2};
    const VALUES = {A: 1, B: 3, C: 3, D: 2, E: 1, F: 4, G: 2, H: 4, I: 1, J: 8, K: 10, L: 1, M: 2, N: 1, O: 1, P: 3, Q: 8, R: 1, S: 1, T: 1, U: 1, V: 4, W: 10, X: 10, Y: 10, Z: 10, '?': 0};
    // le quart en haut à gauche (8 × 8), recopié en miroir : T mot ×3, D mot ×2, t lettre ×3, d lettre ×2, * étoile (mot ×2)
    const QUAD = ['T...d..D', '.D...t..', '..D...d.', '...t...d', 'd...D...', '.t...t..', '..d...d.', 'D..d...*'];
    const BONUS = Array.from({length: N}, (_, i) => { const r = Math.floor(i / S), c = i % S; return QUAD[Math.min(r, S - 1 - r)][Math.min(c, S - 1 - c)]; });
    const LM = BONUS.map(b => (b === 'd' ? 2 : b === 't' ? 3 : 1)), WM = BONUS.map(b => (b === 'D' || b === '*' ? 2 : b === 'T' ? 3 : 1));
    const val = ch => (ch >= 'a' && ch <= 'z' ? 0 : VALUES[ch] || 0);
    const up = ch => ch.toUpperCase();
    /** un mot sans accents, en capitales (É → E, Œ → OE) */
    const norm = w => String(w || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/œ/gi, 'oe').replace(/æ/gi, 'ae').toUpperCase();

    /* ═════ L'arbre des mots (trie compact) ═════ */
    /** words : liste TRIÉE de mots A-Z → {ch, first, next, term, size} */
    function buildTrie(words) {
        let cap = 1 << 16, size = 1;
        let ch = new Uint8Array(cap), first = new Int32Array(cap).fill(-1), next = new Int32Array(cap).fill(-1), last = new Int32Array(cap).fill(-1), term = new Uint8Array(cap);
        const grow = () => {
            const c2 = cap * 2, g = (A, T, fill) => { const x = new T(c2); if (fill != null) x.fill(fill); x.set(A); return x; };
            ch = g(ch, Uint8Array); first = g(first, Int32Array, -1); next = g(next, Int32Array, -1); last = g(last, Int32Array, -1); term = g(term, Uint8Array); cap = c2;
        };
        for (const w of words) {
            let node = 0;
            for (let k = 0; k < w.length; k++) {
                const L = w.charCodeAt(k) - 65;
                // mots triés : le fils cherché est le dernier ajouté, ou un nouveau
                const lc = last[node];
                if (lc >= 0 && ch[lc] === L) { node = lc; continue; }
                let found = -1; for (let x = first[node]; x >= 0; x = next[x]) if (ch[x] === L) { found = x; break; }
                if (found >= 0) { node = found; continue; }
                if (size >= cap) grow();
                const nn = size++; ch[nn] = L;
                if (lc >= 0) next[lc] = nn; else first[node] = nn;
                last[node] = nn; node = nn;
            }
            term[node] = 1;
        }
        return {ch, first, next, term, size};
    }
    const child = (T, node, L) => { for (let x = T.first[node]; x >= 0; x = T.next[x]) if (T.ch[x] === L) return x; return -1; };
    function hasWord(T, w) { if (!T) return false; let n = 0; for (let k = 0; k < w.length; k++) { n = child(T, n, w.charCodeAt(k) - 65); if (n < 0) return false; } return !!T.term[n]; }
    /** le texte du fichier du dictionnaire (codé par préfixe, voir scripts/build-dico-fr.js) → la liste triée des mots A-Z de 2 à 15 lettres */
    function parseDico(text) {
        const set = new Set(); let prev = '';
        for (const line of String(text).split('\n')) {
            if (!line || line[0] === '#') continue;
            const n = line.charCodeAt(0) - 48; if (n < 0 || n > 35) continue;
            const w = prev.slice(0, n) + line.slice(1); prev = w;
            const u = norm(w); if (u.length >= 2 && u.length <= S && /^[A-Z]+$/.test(u)) set.add(u);
        }
        return [...set].sort();
    }
    let DICT = null, dictP = null;
    const DICO_PATH = 'assets/dico/fr-mots.txt.gz', DICO_V = '1';
    function dictSync() {
        if (DICT || typeof window !== 'undefined') return DICT;
        try { const fs = require('fs'), path = require('path'), zlib = require('zlib'); DICT = buildTrie(parseDico(zlib.gunzipSync(fs.readFileSync(path.join(__dirname, '..', 'dico', 'fr-mots.txt.gz'))).toString('utf8'))); } catch (_) { DICT = null; }
        return DICT;
    }
    /** Navigateur : chargé une seule fois, à la demande (≈ 180 Ko) ; rend null si le fichier manque */
    function loadDict(base = '') {
        if (DICT) return Promise.resolve(DICT);
        if (typeof window === 'undefined') return Promise.resolve(dictSync());
        if (!dictP) dictP = (async () => {
            const r = await fetch(base + DICO_PATH + '?v=' + DICO_V); if (!r.ok) throw new Error('dico ' + r.status);
            const buf = new Uint8Array(await r.arrayBuffer()); let text;
            if (buf[0] === 0x1f && buf[1] === 0x8b) text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
            else text = new TextDecoder().decode(buf);
            DICT = buildTrie(parseDico(text)); return DICT;
        })().catch(() => { dictP = null; return null; });
        return dictP;
    }

    /* ═════ La partie ═════ */
    function newBag(rand) {
        const l = []; for (const [k, n] of Object.entries(COUNTS)) for (let i = 0; i < n; i++) l.push(k);
        for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; }
        return l.join('');
    }
    function create(n = 2, rand = Math.random) {
        n = Math.max(2, Math.min(4, Number(n) || 2));
        const s = {n, board: '.'.repeat(N), racks: [], bag: newBag(rand), scores: Array(n).fill(0), turn: 0, passes: 0, over: false, winner: -1, last: null, ply: 0, end: null};
        for (let p = 0; p < n; p++) { s.racks.push(s.bag.slice(0, RACK)); s.bag = s.bag.slice(RACK); }
        return s;
    }
    const clone = s => ({...s, racks: s.racks.slice(), scores: s.scores.slice(), last: s.last ? {...s.last} : null});
    const rackValue = r => [...r].reduce((a, ch) => a + (VALUES[ch] || 0), 0);

    /**
     * vérifier une pose : tiles [{i, l (A-Z), blank}] ; isWord(w) → bool
     * rend {ok, err: 'vide' | 'ligne' | 'pris' | 'trou' | 'centre' | 'court' | 'toucher' | 'mot' | 'lettres', bad: [mots], words: [{w, score}], score, bingo}
     */
    function check(s, tiles, isWord, rack = s.racks[s.turn]) {
        if (!tiles.length) return {ok: false, err: 'vide'};
        // les lettres viennent bien du chevalet
        const pool = [...rack];
        for (const t of tiles) { const k = pool.indexOf(t.blank ? '?' : t.l); if (k < 0) return {ok: false, err: 'lettres'}; pool.splice(k, 1); }
        const b = [...s.board], set = new Map();
        for (const t of tiles) { if (!(t.i >= 0 && t.i < N) || b[t.i] !== '.' || set.has(t.i)) return {ok: false, err: 'pris'}; set.set(t.i, t); }
        const rows = new Set(tiles.map(t => Math.floor(t.i / S))), cols = new Set(tiles.map(t => t.i % S));
        if (rows.size > 1 && cols.size > 1) return {ok: false, err: 'ligne'};
        const across = rows.size === 1 && (cols.size > 1 || (() => { const i = tiles[0].i, c = i % S; return (c > 0 && b[i - 1] !== '.') || (c < S - 1 && b[i + 1] !== '.'); })());
        tiles.forEach(t => { b[t.i] = t.blank ? t.l.toLowerCase() : t.l; });
        const d = across ? 1 : S, idx = tiles.map(t => t.i).sort((x, y) => x - y);
        for (let i = idx[0]; i <= idx[idx.length - 1]; i += d) if (b[i] === '.') return {ok: false, err: 'trou'};
        const empty = s.board === '.'.repeat(N);
        if (empty && !set.has(CENTER)) return {ok: false, err: 'centre'};
        if (empty && tiles.length < 2) return {ok: false, err: 'court'};
        const wordAt = (i, step) => {
            const r0 = Math.floor(i / S), sameLine = j => (step === 1 ? Math.floor(j / S) === r0 : true);
            let a = i; while (a - step >= 0 && sameLine(a - step) && b[a - step] !== '.') a -= step;
            let z = i; while (z + step < N && sameLine(z + step) && b[z + step] !== '.') z += step;
            if (a === z) return null;
            let w = '', sum = 0, mult = 1;
            for (let j = a; j <= z; j += step) { const ch = b[j]; w += up(ch); if (set.has(j)) { sum += val(ch) * LM[j]; mult *= WM[j]; } else sum += val(ch); }
            return {w, score: sum * mult};
        };
        const words = [], main = wordAt(idx[0], d);
        if (main) words.push(main);
        for (const t of tiles) { const x = wordAt(t.i, across ? S : 1); if (x) words.push(x); }
        if (!words.length) return {ok: false, err: 'court'};
        if (!empty) {
            const touches = tiles.some(t => { const r = Math.floor(t.i / S), c = t.i % S; return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].some(([y, x]) => y >= 0 && y < S && x >= 0 && x < S && s.board[y * S + x] !== '.'); });
            if (!touches) return {ok: false, err: 'toucher'};
        }
        const bad = words.filter(x => !isWord(x.w)).map(x => x.w);
        const bingo = tiles.length === RACK;
        const score = words.reduce((a, x) => a + x.score, 0) + (bingo ? BINGO : 0);
        if (bad.length) return {ok: false, err: 'mot', bad, words, score, bingo};
        return {ok: true, words, score, bingo};
    }
    function take(s, p, k) { const got = s.bag.slice(0, k); s.bag = s.bag.slice(k); s.racks[p] += got; return got; }
    function nextTurn(s) {
        s.turn = (s.turn + 1) % s.n; s.ply++;
        if (s.passes >= s.n * 2) finish(s, 'passes');
    }
    function finish(s, why) {
        s.over = true; s.end = why;
        const left = s.racks.map(rackValue);
        if (why === 'vide') { const p = s.racks.findIndex(r => !r.length); left.forEach((v, q) => { if (q !== p) { s.scores[q] -= v; s.scores[p] += v; } }); }
        else left.forEach((v, q) => { s.scores[q] -= v; });
        const best = Math.max(...s.scores), top = s.scores.map((v, q) => (v === best ? q : -1)).filter(q => q >= 0);
        s.winner = top.length === 1 ? top[0] : -1;
    }
    /** poser des lettres ; rend le résultat de check (et la pose est faite si ok) */
    function play(s, tiles, isWord) {
        if (s.over) return {ok: false, err: 'fin'};
        const r = check(s, tiles, isWord); if (!r.ok) return r;
        const b = [...s.board], p = s.turn; let rack = s.racks[p];
        tiles.forEach(t => { b[t.i] = t.blank ? t.l.toLowerCase() : t.l; const k = rack.indexOf(t.blank ? '?' : t.l); rack = rack.slice(0, k) + rack.slice(k + 1); });
        s.board = b.join(''); s.racks[p] = rack; s.scores[p] += r.score; s.passes = 0;
        s.last = {p, kind: 'mot', tiles: tiles.map(t => t.i), words: r.words.map(x => x.w), score: r.score, bingo: r.bingo};
        take(s, p, RACK - rack.length);
        if (!s.racks[p].length && !s.bag.length) { finish(s, 'vide'); return r; }
        nextTurn(s);
        return r;
    }
    /** échanger des lettres (chaîne) : seulement s'il en reste au moins 7 dans le sac */
    function exchange(s, letters, rand = Math.random) {
        if (s.over || s.bag.length < RACK || !letters.length) return false;
        const p = s.turn; let rack = s.racks[p];
        for (const ch of letters) { const k = rack.indexOf(ch); if (k < 0) return false; rack = rack.slice(0, k) + rack.slice(k + 1); }
        s.racks[p] = rack; take(s, p, letters.length);
        const bag = [...s.bag, ...letters]; for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        s.bag = bag.join(''); s.passes++; s.last = {p, kind: 'echange', n: letters.length};
        nextTurn(s); return true;
    }
    function pass(s) { if (s.over) return false; s.passes++; s.last = {p: s.turn, kind: 'passe'}; nextTurn(s); return true; }

    /* ═════ Tous les coups possibles (pour l'ordinateur et les conseils) ═════ */
    const ALL = (1 << 26) - 1;
    /** a : 225 caractères ; génère les coups « en ligne » ; out(tilesIdx, letters, blanks, score) ; map(i) → la vraie case */
    function genLine(T, a, rack, out, map, empty) {
        // contrôles croisés (dans la colonne) : lettres permises et points des lettres déjà là
        const mask = new Int32Array(N), cross = new Int32Array(N).fill(-1);
        for (let i = 0; i < N; i++) {
            if (a[i] !== '.') continue;
            let u = i - S, upW = ''; while (u >= 0 && a[u] !== '.') { upW = a[u] + upW; u -= S; }
            let dn = i + S, dnW = ''; while (dn < N && a[dn] !== '.') { dnW += a[dn]; dn += S; }
            if (!upW && !dnW) { mask[i] = ALL; continue; }
            let m = 0, n0 = 0; let ok = true;
            for (let k = 0; k < upW.length && ok; k++) { n0 = child(T, n0, up(upW[k]).charCodeAt(0) - 65); if (n0 < 0) ok = false; }
            if (ok) for (let x = T.first[n0]; x >= 0; x = T.next[x]) { let n1 = x, good = true; for (let k = 0; k < dnW.length && good; k++) { n1 = child(T, n1, up(dnW[k]).charCodeAt(0) - 65); if (n1 < 0) good = false; } if (good && T.term[n1]) m |= 1 << T.ch[x]; }
            mask[i] = m; cross[i] = [...upW, ...dnW].reduce((sum, ch) => sum + val(ch), 0);
        }
        const isAnchor = new Uint8Array(N);
        if (empty) isAnchor[CENTER] = 1;
        else for (let i = 0; i < N; i++) if (a[i] === '.') { const r = Math.floor(i / S), c = i % S; if ((r > 0 && a[i - S] !== '.') || (r < S - 1 && a[i + S] !== '.') || (c > 0 && a[i - 1] !== '.') || (c < S - 1 && a[i + 1] !== '.')) isAnchor[i] = 1; }
        const cnt = new Int32Array(27); for (const ch of rack) cnt[ch === '?' ? 26 : ch.charCodeAt(0) - 65]++;
        const placedI = [], placedL = [], placedB = [];
        const record = (wordStart, endSq) => {
            // points : le mot principal puis les mots croisés
            let sum = 0, mult = 1, extra = 0; const newSet = new Map(); placedI.forEach((i, k) => newSet.set(i, k));
            for (let i = wordStart; i < endSq; i++) {
                if (newSet.has(i)) { const k = newSet.get(i), v = placedB[k] ? 0 : VALUES[String.fromCharCode(65 + placedL[k])]; sum += v * LM[map(i)]; mult *= WM[map(i)]; if (cross[i] >= 0) extra += (cross[i] + v * LM[map(i)]) * WM[map(i)]; }
                else sum += val(a[i]);
            }
            out(placedI.map(map), placedL.slice(), placedB.slice(), sum * mult + extra + (placedI.length === RACK ? BINGO : 0));
        };
        const extendRight = (node, sq, anchor, wordStart, rowEnd) => {
            if (sq < rowEnd && a[sq] !== '.') { const nx = child(T, node, up(a[sq]).charCodeAt(0) - 65); if (nx >= 0) extendRight(nx, sq + 1, anchor, wordStart, rowEnd); return; }
            if (sq > anchor && T.term[node] && placedI.length) record(wordStart, sq);
            if (sq >= rowEnd) return;
            const m = mask[sq];
            for (let x = T.first[node]; x >= 0; x = T.next[x]) {
                const L = T.ch[x]; if (!(m & (1 << L))) continue;
                if (cnt[L]) { cnt[L]--; placedI.push(sq); placedL.push(L); placedB.push(0); extendRight(x, sq + 1, anchor, wordStart, rowEnd); placedI.pop(); placedL.pop(); placedB.pop(); cnt[L]++; }
                if (cnt[26]) { cnt[26]--; placedI.push(sq); placedL.push(L); placedB.push(1); extendRight(x, sq + 1, anchor, wordStart, rowEnd); placedI.pop(); placedL.pop(); placedB.pop(); cnt[26]++; }
            }
        };
        const leftPart = (node, limit, anchor, rowEnd, len) => {
            extendRight(node, anchor, anchor, anchor - len, rowEnd);
            if (limit <= 0) return;
            for (let x = T.first[node]; x >= 0; x = T.next[x]) {
                const L = T.ch[x];
                // les cases de gauche (sans voisin) acceptent toutes les lettres
                for (const blank of [0, 1]) {
                    const k = blank ? 26 : L; if (!cnt[k]) continue;
                    cnt[k]--;
                    // la nouvelle lettre se met au bout ; tout le début glisse d'une case à gauche (anchor - len - 1 … anchor - 1)
                    placedI.push(-1); placedL.push(L); placedB.push(blank);
                    for (let q = 0; q <= len; q++) placedI[q] = anchor - len - 1 + q;
                    leftPart(x, limit - 1, anchor, rowEnd, len + 1);
                    placedI.pop(); placedL.pop(); placedB.pop();
                    for (let q = 0; q < len; q++) placedI[q] = anchor - len + q;
                    cnt[k]++;
                }
            }
        };
        for (let r = 0; r < S; r++) {
            const rowStart = r * S, rowEnd = rowStart + S;
            for (let i = rowStart; i < rowEnd; i++) {
                if (!isAnchor[i]) continue;
                if (i > rowStart && a[i - 1] !== '.') {
                    // un début de mot déjà posé juste à gauche
                    let st = i - 1; while (st > rowStart && a[st - 1] !== '.') st--;
                    let node = 0; for (let j = st; j < i && node >= 0; j++) node = child(T, node, up(a[j]).charCodeAt(0) - 65);
                    if (node >= 0) extendRight(node, i, i, st, rowEnd);
                } else {
                    let limit = 0; for (let j = i - 1; j >= rowStart && a[j] === '.' && !isAnchor[j]; j--) limit++;
                    leftPart(0, Math.min(limit, RACK - 1), i, rowEnd, 0);
                }
            }
        }
    }
    /** tous les coups : [{tiles: [{i, l, blank}], score}] (sans doublon) */
    function allMoves(s, T, rack = s.racks[s.turn]) {
        if (!T || s.over) return [];
        const out = new Map(), a = [...s.board], empty = s.board === '.'.repeat(N);
        const add = (idx, L, B, score) => {
            const tiles = idx.map((i, k) => ({i, l: String.fromCharCode(65 + L[k]), blank: !!B[k]})).sort((x, y) => x.i - y.i);
            const key = tiles.map(t => t.i + (t.blank ? t.l.toLowerCase() : t.l)).join(',');
            if (!out.has(key)) out.set(key, {tiles, score});
        };
        genLine(T, a, rack, add, i => i, empty);
        const t = Array(N); for (let i = 0; i < N; i++) t[(i % S) * S + Math.floor(i / S)] = a[i];
        genLine(T, t, rack, add, i => (i % S) * S + Math.floor(i / S), empty);
        return [...out.values()];
    }
    /** ce que valent les lettres gardées (pour l'ordinateur difficile) */
    function leave(rest) {
        let v = 0; const seen = {};
        for (const ch of rest) { seen[ch] = (seen[ch] || 0) + 1; if (ch === '?') v += 9; else if (ch === 'S') v += 3; else if ('ERANIT'.includes(ch)) v += 1; else if ('KWXYZJQ'.includes(ch)) v -= 3; if (seen[ch] > 1) v -= 2.5; }
        const vow = [...rest].filter(ch => 'AEIOUY'.includes(ch)).length, con = rest.length - vow - (rest.split('?').length - 1);
        v -= Math.max(0, Math.abs(vow - con) - 1) * 1.5;
        if (rest.includes('Q') && !rest.includes('U')) v -= 4;
        return v;
    }
    /** le choix de l'ordinateur : {kind: 'mot', tiles} | {kind: 'echange', letters} | {kind: 'passe'} */
    function bestMove(s, T, {level = 'moyen', rand = Math.random} = {}) {
        const rack = s.racks[s.turn], list = allMoves(s, T, rack);
        if (!list.length) {
            if (s.bag.length >= RACK) { const keep = level === 'difficile' ? 'ES?' : ''; const letters = [...rack].filter(ch => !keep.includes(ch)); return letters.length ? {kind: 'echange', letters: letters.join('')} : {kind: 'passe'}; }
            return {kind: 'passe'};
        }
        list.sort((x, y) => y.score - x.score);
        if (level === 'facile') {
            // un petit coup : parmi les moins bons, de préférence court
            const small = list.filter(m => m.tiles.length <= 3);
            const pool = (small.length ? small : list).slice(Math.floor((small.length || list.length) * 0.4));
            const m = pool.length ? pool[Math.floor(rand() * pool.length)] : list[list.length - 1];
            return {kind: 'mot', tiles: m.tiles};
        }
        if (level === 'moyen') { const top = list.slice(0, Math.max(1, Math.min(10, Math.ceil(list.length * 0.15)))); return {kind: 'mot', tiles: top[Math.floor(rand() * top.length)].tiles}; }
        let best = null;
        for (const m of list.slice(0, 300)) {
            let rest = rack; for (const t of m.tiles) { const k = rest.indexOf(t.blank ? '?' : t.l); rest = rest.slice(0, k) + rest.slice(k + 1); }
            const v = m.score + (s.bag.length ? leave(rest) : -rackValue(rest) * 2) + rand() * 0.01;
            if (!best || v > best.v) best = {v, m};
        }
        return {kind: 'mot', tiles: best.m.tiles};
    }

    const API = {S, N, CENTER, RACK, BINGO, COUNTS, VALUES, BONUS, LM, WM, norm, buildTrie, hasWord, parseDico, dictSync, loadDict, create, clone, check, play, exchange, pass, allMoves, bestMove, rackValue, finish, leave};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_MOTS_GRILLE = API;
})(typeof window !== 'undefined' ? window : globalThis);
