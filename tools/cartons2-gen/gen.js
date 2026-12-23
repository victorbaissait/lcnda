#!/usr/bin/env node
/* Générateur des niveaux de la partie 2 (salles spéciales) du 📦 Pousse-cartons des archives.
 * 100 % aléatoire + résolveur : une salle tirée au hasard (murs, piliers, séparations), les cases spéciales des mécanismes,
 * les cartons, les emplacements, puis le résolveur du jeu (le moins de poussées) ; on « monte » ensuite la difficulté par petites
 * mutations (déplacer un carton, un emplacement, un mur…) en gardant le niveau résoluble, et on vérifie que chaque mécanisme sert
 * vraiment (sans lui, le niveau est impossible ou se résout autrement). Rien n'est recopié d'une collection.
 *
 * usage : node tools/cartons2-gen/gen.js <chapitre 1..21> <graine> <nombre> <xmin> <xmax> [minutes] [mécanisme imposé]
 *   C2_HARD=1 (grands mélanges) : plus de cartons au départ (et une salle un peu plus grande avec 👥) et une montée deux fois plus longue → des niveaux plus durs.
 *   → tools/cartons2-gen/out/chNN-<graine>.jsonl (une ligne par niveau trouvé)
 *   x : la difficulté visée (0 = facile, 1 = la fin des anciens chapitres de 20, jusqu'à 2) ; tirée au hasard entre xmin et xmax.
 *   chapitre 21 : les grands mélanges (chapitres 21 à 23 du jeu) : chaque niveau tire 2 ou 3 mécanismes « de salle » parmi 11
 *   (le mécanisme imposé en premier), plus 🔦 salle sans lumière et/ou ⏱️ poussées comptées : 3 mécanismes ou plus.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('../../assets/js/app-jeu-cartons2-moteur.js');

const CH = Number(process.argv[2]), SEED = Number(process.argv[3] || 1), COUNT = Number(process.argv[4] || 10);
const XMIN = Number(process.argv[5] || 0.2), XMAX = Number(process.argv[6] || 1.2), MINUTES = Number(process.argv[7] || 600);
const FOCUS = process.argv[8] || '';
let seed = (SEED * 2654435761 + CH * 97) >>> 0 || 1;
const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const CHAPTERS = {
    1: ['trappe'], 2: ['cire'], 3: ['sens'], 4: ['cotes'], 5: ['grand'], 6: ['lourd'], 7: ['chariot'], 8: ['cle'], 9: ['dalle'], 10: ['monte'],
    11: ['noir'], 12: ['compte'], 13: ['deux'],
    14: ['trappe', 'cire'], 15: ['cle', 'monte'], 16: ['sens', 'cotes'], 17: ['dalle', 'deux'],
    18: ['chariot', 'lourd', 'trappe'], 19: ['sens', 'cle', 'compte'], 20: ['grand', 'dalle', 'deux', 'noir'],
};
let MECH = CHAPTERS[CH] || [];
const has = m => MECH.includes(m);
const DIRS = E.DIRS;
const ROOM = ['trappe', 'cire', 'sens', 'cotes', 'grand', 'lourd', 'chariot', 'cle', 'dalle', 'monte', 'deux'];
/** les grands mélanges : un tirage (FOCUS : un mécanisme imposé, pour que chacun ait sa juste part) */
function pickMix() {
    const k = rnd() < 0.55 ? 3 : 2;
    const roomFocus = ROOM.includes(FOCUS) ? [FOCUS] : [];
    const m = [...roomFocus, ...shuffle(ROOM.filter(x => !roomFocus.includes(x))).slice(0, k - roomFocus.length)];
    if (m.includes('cle') && m.includes('monte') && m.includes('dalle')) return null;
    if (FOCUS === 'noir' || (FOCUS !== 'compte' && rnd() < 0.2)) m.push('noir');
    if (!m.includes('chariot') && (FOCUS === 'compte' || rnd() < 0.2)) m.push('compte');
    if (FOCUS === 'compte' && m.includes('chariot')) return null;
    if (m.length < 3) m.push(!m.includes('chariot') && rnd() < 0.5 ? 'compte' : 'noir');
    return m;
}

/* ─── la salle ─── */
/** splits : ['gap' | 'closed', …] des murs de séparation parallèles (avec une ouverture, ou fermés) */
function makeRoom(W, H, wallPct, splits) {
    // W, H : taille totale (murs compris)
    const g = Array.from({length: H}, (_, r) => Array.from({length: W}, (_, c) => (r === 0 || c === 0 || r === H - 1 || c === W - 1 ? '#' : ' ')));
    // des coins arrachés (contour irrégulier)
    for (let k = ri(0, 3); k > 0; k--) {
        const rw = ri(1, Math.max(1, Math.floor((W - 2) / 3))), rh = ri(1, Math.max(1, Math.floor((H - 2) / 3)));
        const top = rnd() < 0.5, left = rnd() < 0.5;
        for (let r = 0; r < rh; r++) for (let c = 0; c < rw; c++) g[top ? 1 + r : H - 2 - r][left ? 1 + c : W - 2 - c] = '#';
    }
    // des piliers et petits murs
    const inner = (W - 2) * (H - 2), n = Math.floor(inner * wallPct * (splits && splits.length > 1 ? 0.5 : 1));
    for (let k = 0; k < n; k++) {
        const r = ri(1, H - 2), c = ri(1, W - 2); g[r][c] = '#';
        if (rnd() < 0.35) { const d = pick(Object.values(DIRS)), r2 = r + d[0], c2 = c + d[1]; if (r2 > 0 && c2 > 0 && r2 < H - 1 && c2 < W - 1) g[r2][c2] = '#'; }
    }
    const gaps = [];
    if (splits && splits.length) {
        const vert = W - 2 >= H - 2 ? rnd() < 0.75 : rnd() < 0.25, len = vert ? W : H, k = splits.length;
        // des lignes régulièrement espacées (au moins 2 cases entre elles et le bord)
        const pos = []; for (let j = 1; j <= k; j++) pos.push(Math.round((len - 1) * j / (k + 1)) + ri(-1, 1));
        if (pos.some((x, j) => x < 2 || x > len - 3 || (j && x - pos[j - 1] < 3))) return null;
        splits.forEach((kind, j) => {
            const x = pos[j];
            if (vert) { for (let r = 1; r < H - 1; r++) g[r][x] = '#'; if (kind === 'gap') { const r = ri(1, H - 2); g[r][x] = ' '; gaps.push([r, x]); } }
            else { for (let c = 1; c < W - 1; c++) g[x][c] = '#'; if (kind === 'gap') { const c = ri(1, W - 2); g[x][c] = ' '; gaps.push([x, c]); } }
        });
        // l'ouverture doit donner sur du sol des deux côtés
        for (const [r, c] of gaps) { const nn = nbs({g, W, H}, r, c); if (nn.length !== 2) return null; }
    }
    return {g, W, H, gaps};
}
const cellsOf = (room, ok) => { const out = []; for (let r = 0; r < room.H; r++) for (let c = 0; c < room.W; c++) if (ok(room.g[r][c], r, c)) out.push([r, c]); return out; };
function components(room, wallish = ch => ch === '#') {
    const id = Array.from({length: room.H}, () => Array(room.W).fill(-1)); let k = 0; const sizes = [];
    for (let r = 0; r < room.H; r++) for (let c = 0; c < room.W; c++) {
        if (wallish(room.g[r][c]) || id[r][c] >= 0) continue;
        const todo = [[r, c]]; id[r][c] = k; let n = 0;
        while (todo.length) { const [y, x] = todo.pop(); n++; for (const [dy, dx] of Object.values(DIRS)) { const yy = y + dy, xx = x + dx; if (!wallish(room.g[yy][xx]) && id[yy][xx] < 0) { id[yy][xx] = k; todo.push([yy, xx]); } } }
        sizes.push(n); k++;
    }
    return {id, sizes, k};
}
/** murer les petites pièces (moins de 4 cases) ; → le nombre de pièces qui restent */
function clean(room) {
    const {id, sizes} = components(room);
    for (let r = 0; r < room.H; r++) for (let c = 0; c < room.W; c++) if (room.g[r][c] !== '#' && sizes[id[r][c]] < 4) room.g[r][c] = '#';
    return components(room).k;
}
const nbs = (room, r, c) => Object.values(DIRS).map(([dr, dc]) => [r + dr, c + dc]).filter(([y, x]) => room.g[y]?.[x] !== undefined && room.g[y][x] !== '#');
const corridor = (room, r, c) => { const n = nbs(room, r, c); return n.length === 2 && (n[0][0] === n[1][0] || n[0][1] === n[1][1]); };

/* ─── un niveau tiré au hasard ─── */
function splitsFor() {
    if (has('cle') && has('monte')) return ['gap', 'closed'];
    if (has('monte')) return rnd() < 0.65 ? ['closed'] : [];
    if (has('cle') || has('dalle')) return rnd() < 0.8 ? ['gap'] : [];
    if (has('deux')) return rnd() < 0.5 ? ['gap'] : [];
    return [];
}
/** P : les réglages de taille {W, H, boxes, wall, …} */
function randomLevel(P) {
    const splits = splitsFor();
    const room = makeRoom(P.W, P.H, P.wall, splits); if (!room) return null;
    const nComp = clean(room);
    const closed = splits.includes('closed');
    if (nComp !== (closed ? 2 : 1)) return null;
    for (const [r, c] of room.gaps) if (room.g[r][c] !== ' ' || !corridor(room, r, c)) return null;
    const T = room.g.map(r => r.slice()), O = room.g.map(r => r.map(() => ' '));
    const R = {g: T, W: P.W, H: P.H};
    const free = () => shuffle(cellsOf(room, (ch, r, c) => ch === ' ' && T[r][c] === ' ' && O[r][c] === ' '));
    const meta = {pulls: 0, pushes: 0, dark: 0};
    if (cellsOf(room, ch => ch === ' ').length < P.boxes * 3 + 5) return null;
    // portes et grilles : dans les ouvertures, puis dans des couloirs
    const gapsLeft = room.gaps.slice();
    const gapOrCorridor = () => { if (gapsLeft.length) return gapsLeft.shift(); const f = free().filter(([r, c]) => corridor(R, r, c)); return f[0] || null; };
    const doors = [];
    if (has('cle')) for (let k = 0; k < (P.keys || 1); k++) { const x = gapOrCorridor(); if (!x) return null; T[x[0]][x[1]] = String(k + 1); doors.push(k + 1); }
    if (has('dalle')) for (let k = 0; k < (P.gates || 1); k++) { const x = gapOrCorridor(); if (!x) return null; T[x[0]][x[1]] = '='; }
    // les monte-charge : un dans chaque pièce si la séparation est fermée
    if (has('monte')) {
        const comp = components(R);
        const ok = ([r, c]) => nbs(R, r, c).length >= 2;
        if (closed) {
            const ids = [...new Set(free().map(([r, c]) => comp.id[r][c]))].slice(0, 2); if (ids.length < 2) return null;
            for (const k of ids) { const f = free().filter(x => comp.id[x[0]][x[1]] === k && ok(x)); if (!f.length) return null; T[f[0][0]][f[0][1]] = 'T'; }
        } else { const f = free().filter(ok); if (f.length < 2) return null; T[f[0][0]][f[0][1]] = 'T'; T[f[1][0]][f[1][1]] = 'T'; }
        // pas deux monte-charge côte à côte
        const L = cellsOf(R, ch => ch === 'T'); if (L.length !== 2 || Math.abs(L[0][0] - L[1][0]) + Math.abs(L[0][1] - L[1][1]) < 3) return null;
    }
    if (has('trappe')) for (const [r, c] of free().slice(0, P.holes || 1)) T[r][c] = 'O';
    if (has('cire')) {
        const want = Math.floor(free().length * (P.ice || 0.25)); let n = 0, guard = 0;
        while (n < want && guard++ < 50) {
            const f = free(); if (!f.length) break; let [r, c] = f[0]; const d = pick(Object.values(DIRS)), len = ri(2, 5);
            for (let k = 0; k < len && n < want; k++) { if (T[r]?.[c] === ' ') { T[r][c] = '~'; n++; } r += d[0]; c += d[1]; }
        }
    }
    if (has('sens')) {
        const f = free().filter(([r, c]) => nbs(R, r, c).length >= 2);
        for (const [r, c] of f.slice(0, P.arrows || 3)) {
            const n = nbs(R, r, c);
            let dir = pick(['u', 'd', 'l', 'r']);
            if (n.length === 2 && n[0][0] === n[1][0]) dir = pick(['l', 'r']); else if (n.length === 2 && n[0][1] === n[1][1]) dir = pick(['u', 'd']);
            T[r][c] = {u: '^', d: 'v', l: '<', r: '>'}[dir];
        }
    }
    // la pièce de l'archiviste (portes, grilles et monte-charge comptés comme murs) : la dalle, la clé et l'archiviste y sont
    const side = components(R, ch => ch === '#' || '123=T'.includes(ch));
    const f0 = free(); if (!f0.length) return null;
    const home = side.id[f0[0][0]][f0[0][1]];
    const inHome = () => free().filter(([r, c]) => side.id[r][c] === home);
    if (has('dalle')) { for (let k = 0; k < (P.plates || 1); k++) { const f = inHome(); if (!f.length) return null; T[f[0][0]][f[0][1]] = '_'; } }
    if (has('cle')) doors.forEach((n, k) => { const f = k === 0 ? inHome() : free(); if (f.length) O[f[0][0]][f[0][1]] = String(n); });
    // emplacements et cartons
    if (has('grand')) {
        for (let n = 0; n < (P.bigs || 1); n++) {
            const v = rnd() < 0.5, ok = ([r, c]) => { const r2 = r + (v ? 1 : 0), c2 = c + (v ? 0 : 1); return T[r][c] === ' ' && O[r][c] === ' ' && T[r2]?.[c2] === ' ' && O[r2][c2] === ' '; };
            const fr = free().filter(ok); if (fr.length < 2) return null;
            const [gr, gc] = fr[0]; T[gr][gc] = '.'; T[gr + (v ? 1 : 0)][gc + (v ? 0 : 1)] = '.';
            const fr2 = free().filter(ok); if (!fr2.length) return null;
            const [br, bc] = fr2[0]; O[br][bc] = v ? '{' : '['; O[br + (v ? 1 : 0)][bc + (v ? 0 : 1)] = v ? '}' : ']';
        }
    }
    const box = (ch, gch) => { const f = free(); if (f.length < 2) return false; const [g, b] = f; T[g[0]][g[1]] = gch; O[b[0]][b[1]] = ch; return true; };
    let nb = P.boxes;
    if (has('lourd')) for (let n = 0; n < (P.heavy || 1); n++) { if (!box('H', '.')) return null; nb--; }
    if (has('cotes')) { const nc = Math.min(P.coded || 2, 5); for (let n = 0; n < nc; n++) { if (!box('ABCDE'[n], 'abcde'[n])) return null; } nb -= nc; }
    for (let n = 0; n < nb; n++) if (!box('$', '.')) return null;
    if (has('trappe')) for (let n = 0; n < (P.extra ?? (P.holes || 1)); n++) { const b = free()[0]; if (!b) return null; O[b[0]][b[1]] = '$'; }
    if (has('dalle') && P.plateBox) { const b = inHome()[0]; if (!b) return null; O[b[0]][b[1]] = '$'; }
    const p = inHome()[0]; if (!p) return null; O[p[0]][p[1]] = '@';
    if (has('deux')) {
        const other = free().filter(([r, c]) => side.id[r][c] !== home);
        const q = (other.length && rnd() < 0.7 ? other : free())[0]; if (!q) return null; O[q[0]][q[1]] = '&';
    }
    if (has('chariot')) meta.pulls = P.pulls || 2;
    if (has('noir')) meta.dark = P.dark || 2;
    return finish(T, O, meta);
}
function finish(T, O, meta) {
    // les murs sans sol autour deviennent « dehors » (espace), pour un dessin plus léger
    const H = T.length, W = T[0].length;
    const t = T.map((row, r) => row.map((ch, c) => {
        if (ch !== '#') return ch;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const x = T[r + dr]?.[c + dc]; if (x !== undefined && x !== '#') return '#'; }
        return ' ';
    }).join(''));
    // retirer les lignes et colonnes vides au bord
    let top = 0, bot = H - 1, lef = 0, rig = W - 1;
    while (top < bot && !t[top].trim()) top++;
    while (bot > top && !t[bot].trim()) bot--;
    while (lef < rig && t.every(r => r[lef] === ' ')) lef++;
    while (rig > lef && t.every(r => r[rig] === ' ')) rig--;
    const tt = t.slice(top, bot + 1).map(r => r.slice(lef, rig + 1).replace(/\s+$/, ''));
    const oo = O.slice(top, bot + 1).map(r => r.slice(lef, rig + 1).join('').replace(/\s+$/, ''));
    while (oo.length && !oo[oo.length - 1]) oo.pop();
    return {t: tt.join('|'), o: oo.join('|'), ...meta};
}

/* ─── évaluer un niveau ─── */
function analyse(lv, steps) {
    const s = E.parse(lv); const st = {holes: 0, maxSlide: 0, arrows: 0, lift: 0, keys: 0, doors: 0, gates: 0, pulls: 0, heavy: 0, big: 0, swaps: 0, changes: 0, pushes: 0};
    let lastBox = null;
    for (const a of steps) {
        const r = E.move(s, a); if (!r.moved) return null;
        if (r.swapped) { st.swaps++; continue; }
        const ch = r.ch;
        if ('<>^v'.includes(s.map[ch.to])) st.arrows++;
        if ('123'.includes(s.map[ch.to])) st.doors++;
        if (s.map[ch.to] === '=') st.gates++;
        if (ch.lift) st.lift++;
        if (ch.key) st.keys++;
        if (ch.box) {
            const b = ch.box;
            if (b.fell !== undefined) st.holes++;
            if (b.slid) st.maxSlide = Math.max(st.maxSlide, b.slid);
            if (b.lift) st.lift++;
            if (b.heavy) st.heavy++;
            if (b.big) st.big++;
            if (b.to >= 0 && '<>^v'.includes(s.map[b.to])) st.arrows++;
            if (b.to >= 0 && s.map[b.to] === '=') st.gates++;
            if (r.pulled) st.pulls++; else st.pushes++;
            if (lastBox !== null && lastBox !== b.from) st.changes++;
            lastBox = b.to;
        }
    }
    return E.won(s) ? st : null;
}
/** la difficulté mesurée : poussées + tirages + 2 × changements de carton + 2 × log2(états explorés) + ½ × bascules */
function evaluate(lv, max, ms = 2000) {
    const s = E.parse(lv);
    if (E.won(s)) return null;
    const r = E.search(s, {max, ms});
    if (!r.path) return {ok: false, full: r.full};
    const st = analyse(lv, r.path); if (!st) return {ok: false};
    const diff = st.pushes + st.pulls + 2 * st.changes + 2 * Math.log2(Math.max(2, r.n)) + 0.5 * st.swaps;
    return {ok: true, path: r.path, n: r.n, st, diff, cost: r.cost};
}
/** les vérifications « bon marché » (sur la solution trouvée) : chaque mécanisme sert */
function usesMech(lv, ev) {
    const st = ev.st;
    if (has('trappe') && st.holes < 1) return false;
    if (has('cire') && st.maxSlide < 2) return false;
    if (has('sens') && st.arrows < 1) return false;
    if (has('lourd') && st.heavy < 1) return false;
    if (has('grand') && st.big < 1) return false;
    if (has('chariot') && st.pulls < 1) return false;
    if (has('cle') && (st.keys < 1 || st.doors < 1)) return false;
    if (has('dalle') && st.gates < 1) return false;
    if (has('monte') && st.lift < 1) return false;
    if (has('deux') && st.swaps < 1) return false;
    return true;
}
/** les vérifications « sans le mécanisme, ça ne va plus » (plus chères) */
function needsMech(lv, ev, max, strict) {
    const variant = f => { const T = lv.t.split('|').map(r => [...r]); const O = lv.o.split('|').map(r => [...r]); const meta = {...lv}; f(T, O, meta); return {...meta, t: T.map(r => r.join('')).join('|'), o: O.map(r => r.join('')).join('|')}; };
    const unsolvable = v => { const r = E.search(E.parse(v), {max, ms: 15000}); return !r.path && r.full; };
    if (has('chariot') && !unsolvable({...lv, pulls: 0})) return false;
    if (has('cle') && !unsolvable(variant(T => T.forEach(r => r.forEach((ch, c) => { if ('123'.includes(ch)) r[c] = '#'; }))))) return false;
    if (has('dalle') && !unsolvable(variant(T => T.forEach(r => r.forEach((ch, c) => { if (ch === '=') r[c] = '#'; }))))) return false;
    if (has('monte') && !unsolvable(variant(T => T.forEach(r => r.forEach((ch, c) => { if (ch === 'T') r[c] = '#'; }))))) return false;
    if (has('deux')) {
        // le second archiviste figé (un mur) : impossible
        if (!unsolvable(variant((T, O) => O.forEach((r, y) => r.forEach((ch, c) => { if (ch === '&') { r[c] = ' '; T[y][c] = '#'; } }))))) return false;
        // (plus dur) sans le second du tout : impossible aussi
        if (strict && !unsolvable(variant((T, O) => O.forEach(r => r.forEach((ch, c) => { if (ch === '&') r[c] = ' '; }))))) return false;
    }
    if (has('sens')) {
        // sans les flèches, la solution est plus courte, ou la solution sans flèches ne marche pas avec
        const v = variant(T => T.forEach(r => r.forEach((ch, c) => { if ('<>^v'.includes(ch)) r[c] = ' '; })));
        const r = E.search(E.parse(v), {max, ms: 15000}); if (!r.path) return false;
        const same = E.replay(E.parse(lv), r.path).won;
        if (same && r.cost >= ev.cost) return false;
    }
    if (has('cire') && !has('trappe')) {
        // sans le ciré (sol ordinaire), la solution n'est pas la même
        const v = variant(T => T.forEach(r => r.forEach((ch, c) => { if (ch === '~') r[c] = ' '; })));
        const r = E.search(E.parse(v), {max, ms: 15000}); if (r.path && E.replay(E.parse(lv), r.path).won && r.cost <= ev.cost) return false;
    }
    if (has('trappe') && !unsolvable(variant(T => T.forEach(r => r.forEach((ch, c) => { if (ch === 'O') r[c] = '#'; }))))) return false; // une trappe jamais bouchée = un mur : il faut en boucher au moins une
    return true;
}

/* ─── monter la difficulté par mutations ─── */
function mutate(lv) {
    const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]);
    const H = T.length, W = Math.max(...T.map(r => r.length));
    T.forEach(r => { while (r.length < W) r.push(' '); });
    { const s0 = E.parse(lv); for (let i = 0; i < s0.map.length; i++) if (s0.map[i] === '-') T[Math.floor(i / W)][i % W] = '#'; } // le dehors : du mur
    while (O.length < H) O.push([]);
    O.forEach(r => { while (r.length < W) r.push(' '); });
    const inside = []; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) inside.push([r, c]);
    const floor = inside.filter(([r, c]) => T[r][c] === ' ' && O[r][c] === ' ');
    const kind = rnd();
    if (kind < 0.35) { // déplacer un objet (carton, archiviste, clé)
        const objs = inside.filter(([r, c]) => O[r][c] !== ' ' && !'[]{}'.includes(O[r][c])); if (!objs.length || !floor.length) return null;
        const [r, c] = pick(objs), [y, x] = pick(floor); O[y][x] = O[r][c]; O[r][c] = ' ';
    } else if (kind < 0.6) { // déplacer un emplacement
        const gs = inside.filter(([r, c]) => T[r][c] === '.' || 'abcde'.includes(T[r][c])); if (!gs.length) return null;
        if (has('grand')) return null;
        const free = inside.filter(([r, c]) => T[r][c] === ' '); if (!free.length) return null;
        const [r, c] = pick(gs), [y, x] = pick(free); T[y][x] = T[r][c]; T[r][c] = ' ';
    } else if (kind < 0.8) { // un mur de plus (la salle reste d'un seul tenant — vérifié par le résolveur)
        if (!floor.length) return null; const [r, c] = pick(floor); T[r][c] = '#';
    } else if (kind < 0.9) { // un mur de moins
        const ws = inside.filter(([r, c]) => T[r][c] === '#'); if (!ws.length) return null; const [r, c] = pick(ws); T[r][c] = ' ';
    } else { // déplacer une case spéciale
        const sp = inside.filter(([r, c]) => 'O~<>^v_'.includes(T[r][c])); if (!sp.length) return null;
        const free = inside.filter(([r, c]) => T[r][c] === ' ' && O[r][c] === ' '); if (!free.length) return null;
        const [r, c] = pick(sp), [y, x] = pick(free); T[y][x] = T[r][c]; T[r][c] = ' ';
    }
    const out = finish(T, O, {pulls: lv.pulls, pushes: 0, dark: lv.dark});
    // une seule pièce (sauf les monte-charge) : parse marque le reste « dehors » ; on refuse si des cartons ou emplacements y sont
    const s = E.parse(out);
    for (let i = 0; i < s.map.length; i++) { const r = Math.floor(i / s.w), c = i % s.w; if (s.map[i] !== '#' && s.map[i] !== '-' && (r === 0 || c === 0 || r === s.h - 1 || c === s.w - 1)) return null; }
    for (let i = 0; i < s.map.length; i++) if (s.map[i] === '-') {
        const r = Math.floor(i / s.w), c = i % s.w; const t = out.t.split('|')[r][c]; if (t && t !== ' ') return null;
        const o = (out.o.split('|')[r] || '')[c]; if (o && o !== ' ') return null;
    }
    return out;
}

/* ─── les réglages de taille selon la difficulté visée x (0 → 2) ─── */
const HARD = process.env.C2_HARD === '1';
function params(x) {
    const mix = MECH.filter(m => m !== 'noir' && m !== 'compte').length;
    const big = mix >= 3 ? 1.1 : mix === 2 ? 1.0 : 0.85;
    let W = Math.round(7 + Math.min(x, 1.4) * 3.5 * big + rnd() * 1.5), H = Math.round(6 + Math.min(x, 1.4) * 3 * big + rnd() * 1.2);
    W = Math.min(13, Math.max(5, W)); H = Math.min(x > 1 ? 11 : mix >= 2 ? 9 : 11, Math.max(4, H));
    const boxes = Math.min(x > 1.3 ? 5 : 4, 1 + Math.round(x * 2.4 * big + rnd() * 0.6));
    const P = {W, H, boxes, wall: 0.12 + rnd() * 0.12 + Math.min(x, 1.6) * 0.05, climb: Math.round((mix >= 2 ? 15 : 20) + Math.min(x, 1.8) * (mix >= 2 ? 30 : 45)), max: Math.round(20000 + Math.min(x, 1.8) * 50000)};
    if (CH >= 21) { P.boxes = 2 + (rnd() < 0.4 ? 1 : 0) + (HARD && rnd() < 0.5 ? 1 : 0); P.climb = Math.round(40 + Math.min(x, 1.8) * 40) * (HARD ? 2 : 1); } // les mélanges : peu de cartons au départ, la montée fait le reste (C2_HARD=1 : plus de cartons, montée deux fois plus longue)
    if (has('trappe')) { P.holes = 1 + Math.round(Math.min(x, 1.5) * 1.3 + rnd() * 0.4); P.extra = P.holes; P.boxes = Math.max(1, Math.min(P.boxes, 5 - P.extra)); }
    if (has('cire')) P.ice = 0.18 + rnd() * 0.15;
    if (has('sens')) P.arrows = 2 + Math.round(Math.min(x, 1.5) * 4);
    if (has('cotes')) { P.coded = CH >= 21 ? 2 + (rnd() < 0.35 ? 1 : 0) : Math.min(5, 2 + Math.round(Math.min(x, 1.4) * 2.5)); P.boxes = Math.max(P.boxes, P.coded + (rnd() < 0.3 ? 1 : 0)); }
    if (has('grand')) { P.bigs = 1; P.boxes = Math.max(0, P.boxes - 1); }
    if (has('lourd')) { P.heavy = 1 + (x > 0.5 && rnd() < 0.5 ? 1 : 0); P.boxes = Math.max(P.boxes, P.heavy); }
    if (has('chariot')) P.pulls = 1 + Math.round(rnd() * 2);
    if (has('cle')) P.keys = 1 + (x > 0.4 && rnd() < 0.5 ? 1 : 0);
    if (has('dalle')) { P.gates = 1; P.plateBox = has('deux') ? rnd() < 0.3 : rnd() < 0.85; P.plates = 1; }
    if (has('noir')) P.dark = x < 0.4 ? 2 : (rnd() < 0.5 ? 1 : 2);
    if (has('deux')) P.boxes = Math.max(1, P.boxes);
    if (CH >= 21 && has('deux')) { P.boxes = HARD ? 2 + (rnd() < 0.35 ? 1 : 0) : 1 + (rnd() < 0.5 ? 1 : 0); if (has('trappe')) { P.holes = 1; P.extra = 1; } if (has('cotes')) P.coded = 2; P.W = Math.min(P.W, HARD ? 12 : 11); P.H = Math.min(P.H, HARD ? 10 : 9); }
    if (has('cle') && has('monte')) { P.W = Math.max(P.W, ri(11, 13)); P.H = Math.min(P.H, 9); }
    if (has('cotes') && has('trappe')) P.boxes = Math.max(P.boxes, P.coded);
    return P;
}

/* ─── la boucle ─── */
if (require.main === module) {
    const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, {recursive: true});
    const file = path.join(OUT, `ch${String(CH).padStart(2, '0')}-${SEED}.jsonl`);
    // reprise après un arrêt (comme gen3.js) : on garde les lignes déjà écrites (une ligne coupée à la fin est retirée), on ne cherche
    // que ce qui manque, et l'on change la graine du hasard pour ne pas retomber sur les mêmes tirages
    let got = 0, tries = 0;
    if (fs.existsSync(file)) {
        const lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => { try { JSON.parse(l); return true; } catch (_) { return false; } });
        fs.writeFileSync(file, lines.map(l => l + '\n').join(''));
        got = lines.length;
        if (got) { seed = (seed ^ Math.imul(got + 1, 2246822519) ^ (Date.now() & 0xffff)) >>> 0 || 7; process.stderr.write(`reprise : ${got} niveaux déjà là\n`); }
    }
    const t0 = Date.now();
    const fails = {gen: 0, eval: 0, pre: 0, post: 0, big: 0, mix: 0};
    while (got < COUNT && Date.now() - t0 < MINUTES * 60000) {
        tries++;
        if (CH >= 21) { const m = pickMix(); if (!m) { fails.mix++; continue; } MECH = m; }
        const x = XMIN + rnd() * (XMAX - XMIN);
        const P = params(x);
        let lv = randomLevel(P); if (!lv) { fails.gen++; continue; }
        let ev = evaluate(lv, Math.min(P.max, 12000), 400); if (!ev || !ev.ok || !usesMech(lv, ev)) { fails.eval++; continue; } // tri rapide
        if (!needsMech(lv, ev, P.max, false)) { fails.pre++; continue; }
        for (let k = 0; k < P.climb; k++) {
            const m = mutate(lv); if (!m) continue;
            const e2 = evaluate(m, P.max, 1500); if (!e2 || !e2.ok || !usesMech(m, e2)) continue;
            if (e2.diff >= ev.diff) { lv = m; ev = e2; }
        }
        if (!needsMech(lv, ev, P.max * 4, true)) { fails.post++; continue; }
        const rows = lv.t.split('|'); if (rows.length > 12 || Math.max(...rows.map(r => r.length)) > 13) { fails.big++; continue; }
        fs.appendFileSync(file, JSON.stringify(record(lv, ev, x)) + '\n');
        got++;
        process.stderr.write(`ch${CH} #${got} x ${x.toFixed(2)} [${MECH.join(',')}] diff ${ev.diff.toFixed(1)} poussées ${ev.st.pushes} états ${ev.n} (${tries} essais, ${Math.round((Date.now() - t0) / 1000)} s) ${JSON.stringify(fails)}\n`);
    }
    process.stderr.write(`ch${CH} FIN ${got}/${COUNT} en ${Math.round((Date.now() - t0) / 1000)} s ${JSON.stringify(fails)}\n`);
}
/** une ligne de sortie : le niveau, sa solution (abrégée), sa difficulté et ce que fait la solution */
function record(lv, ev, x, extra = {}) {
    return {ch: CH, x: Math.round(x * 100) / 100, mech: MECH, t: lv.t, o: lv.o, pulls: has('chariot') ? ev.st.pulls + (x < 0.4 ? 1 : 0) : 0, dark: has('noir') ? lv.dark || 0 : 0,
        sol: E.pack(ev.path), diff: Math.round(ev.diff * 10) / 10, push: ev.st.pushes, pull: ev.st.pulls, ...extra};
}
module.exports = {setMech: m => { MECH = m; }, has, evaluate, usesMech, needsMech, mutate, record, E};
