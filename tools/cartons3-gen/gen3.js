#!/usr/bin/env node
/* Générateur PROTOTYPE des niveaux de la partie 3 du 📦 Pousse-cartons (phase 1 : faisabilité).
 * Même méthode que tools/cartons2-gen/gen.js : une salle tirée au hasard, les cases et objets du mécanisme, le résolveur
 * (moteur3.js), une montée de la difficulté par petites mutations, puis la preuve que le mécanisme sert (sans lui : impossible,
 * ou une autre solution, plus courte). Rien n'est recopié.
 *
 * usage : node tools/cartons3-gen/gen3.js <mécanisme[+mécanisme]> <graine> <nombre> <xmin> <xmax> [minutes]
 *   mécanismes : chrono fusion tapis tourniquet fragile fuite gardien reflet
 *   C3_HARD=1 : montée deux fois plus longue et recherche plus large (les niveaux de fin de chapitre).
 *   → tools/cartons3-gen/out/<mécanismes>-<graine>.jsonl ; chaque ligne garde « secs » (le temps de calcul pour ce niveau)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const E = require('./moteur3.js');

let MECH = String(process.argv[2] || 'chrono').split('+'); // let : graft3.js change les mécanismes en cours de route (setMech)
const SEED = Number(process.argv[3] || 1), COUNT = Number(process.argv[4] || 10);
const XMIN = Number(process.argv[5] || 0.2), XMAX = Number(process.argv[6] || 1.2), MINUTES = Number(process.argv[7] || 30);
const has = m => MECH.includes(m);
let CURX = 0; // la difficulté visée du niveau en cours
let seed = (SEED * 2654435761 + MECH.join('').length * 97) >>> 0 || 1;
const rnd = () => { seed ^= seed << 13; seed >>>= 0; seed ^= seed >> 17; seed ^= seed << 5; seed >>>= 0; return seed / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const DV = E.DV, DL = E.DL;

/* ─── la salle ─── */
function makeRoom(W, H, wallPct) {
    const g = Array.from({length: H}, (_, r) => Array.from({length: W}, (_, c) => (r === 0 || c === 0 || r === H - 1 || c === W - 1 ? '#' : ' ')));
    for (let k = ri(0, 3); k > 0; k--) {
        const rw = ri(1, Math.max(1, Math.floor((W - 2) / 3))), rh = ri(1, Math.max(1, Math.floor((H - 2) / 3))), top = rnd() < 0.5, left = rnd() < 0.5;
        for (let r = 0; r < rh; r++) for (let c = 0; c < rw; c++) g[top ? 1 + r : H - 2 - r][left ? 1 + c : W - 2 - c] = '#';
    }
    const n = Math.floor((W - 2) * (H - 2) * wallPct);
    for (let k = 0; k < n; k++) {
        const r = ri(1, H - 2), c = ri(1, W - 2); g[r][c] = '#';
        if (rnd() < 0.35) { const d = pick(DV), r2 = r + d[0], c2 = c + d[1]; if (r2 > 0 && c2 > 0 && r2 < H - 1 && c2 < W - 1) g[r2][c2] = '#'; }
    }
    // une seule pièce : on mure les autres
    const id = g.map(r => r.map(() => -1)); let best = -1, bestN = 0, k = 0;
    const sizes = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
        if (g[r][c] === '#' || id[r][c] >= 0) continue;
        const todo = [[r, c]]; id[r][c] = k; let nn = 0;
        while (todo.length) { const [y, x] = todo.pop(); nn++; for (const [dy, dx] of DV) { const yy = y + dy, xx = x + dx; if (g[yy][xx] !== '#' && id[yy][xx] < 0) { id[yy][xx] = k; todo.push([yy, xx]); } } }
        sizes.push(nn); if (nn > bestN) { bestN = nn; best = k; } k++;
    }
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (g[r][c] !== '#' && id[r][c] !== best) g[r][c] = '#';
    return {g, W, H};
}

/* ─── un niveau tiré au hasard ─── */
function randomLevel(P) {
    const room = makeRoom(P.W, P.H, P.wall), T = room.g, O = T.map(r => r.map(() => ' '));
    const reserved = new Set(), K = (r, c) => r * 100 + c;
    const free = () => shuffle(cellsOf(T, (ch, r, c) => ch === ' ' && O[r][c] === ' ' && !reserved.has(K(r, c))));
    if (free().length < P.boxes * 3 + 6) return null;
    const meta = {};
    if (has('tourniquet')) {
        for (let q = 0; q < (P.pivots || 1); q++) {
            const ok = ([r, c]) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (T[r + dr]?.[c + dc] !== ' ' || O[r + dr][c + dc] !== ' ' || reserved.has(K(r + dr, c + dc))) return false; return true; };
            const f = free().filter(ok); if (!f.length) return null;
            const [r, c] = f[0]; T[r][c] = '+';
            const arms = shuffle([0, 1, 2, 3]).slice(0, ri(Math.min(2, P.arms || 2), P.arms || 2));
            for (const a of arms) { const [dr, dc] = DV[a]; O[r + dr][c + dc] = '%'; }
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (dr && dc) reserved.add(K(r + dr, c + dc)); // les coins : pas de carton au départ
        }
    }
    if (has('tapis')) {
        for (let k = 0; k < (P.belts || 1); k++) {
            const f = free(); if (!f.length) return null;
            let [r, c] = f[0], d = ri(0, 3); const len = ri(2, P.beltLen || 4); let n = 0;
            for (let j = 0; j < len; j++) {
                if (T[r]?.[c] !== ' ' || O[r][c] !== ' ') break;
                T[r][c] = 'HBGD'[d]; n++;
                if (j === len - 2 && rnd() < 0.3) d = pick(d < 2 ? [2, 3] : [0, 1]); // un virage
                r += DV[d][0]; c += DV[d][1];
            }
            if (n < 2) return null;
        }
    }
    if (has('fragile')) {
        const want = Math.floor(free().length * (P.ice || 0.25)); let n = 0, guard = 0;
        while (n < want && guard++ < 50) {
            const f = free(); if (!f.length) break; let [r, c] = f[0]; const d = pick(DV), len = ri(2, 5);
            for (let k = 0; k < len && n < want; k++) { if (T[r]?.[c] === ' ') { T[r][c] = '~'; n++; } r += d[0]; c += d[1]; }
        }
    }
    let zone = [];
    if (has('fuite')) {
        const zh = ri(2, 3), zw = ri(2, 4);
        const f = free().filter(([r, c]) => { for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) if (T[r + y]?.[c + x] !== ' ') return false; return true; });
        if (!f.length) return null;
        const [r0, c0] = f[0];
        for (let y = 0; y < zh; y++) for (let x = 0; x < zw; x++) { T[r0 + y][c0 + x] = 'W'; zone.push([r0 + y, c0 + x]); }
        meta.eau = 999; // fixé plus tard (le plus juste possible)
    }
    let guard = null;
    if (has('gardien')) {
        let cells = null, dirs = '';
        for (let tries = 0; tries < 40 && !cells; tries++) {
            const f = free(); if (!f.length) return null;
            const [r, c] = f[0];
            if (rnd() < 0.6) { // un rectangle
                const a = ri(1, P.routeA || 3), b = ri(1, P.routeB || 2);
                dirs = 'r'.repeat(a) + 'd'.repeat(b) + 'l'.repeat(a) + 'u'.repeat(b);
            } else { const a = ri(2, P.routeA || 3) + 1, d = rnd() < 0.5 ? 'rl' : 'du'; dirs = d[0].repeat(a) + d[1].repeat(a); }
            const cs = [[r, c]]; let y = r, x = c, ok = true;
            for (const ch of dirs.slice(0, -1)) { const [dy, dx] = DV[DL.indexOf(ch)]; y += dy; x += dx; if (T[y]?.[x] !== ' ' || O[y][x] !== ' ') { ok = false; break; } cs.push([y, x]); }
            if (ok) cells = cs;
        }
        if (!cells) return null;
        const k = ri(0, dirs.length - 1); // le départ quelque part sur la ronde
        guard = cells[k]; meta.ronde = dirs.slice(k) + dirs.slice(0, k);
        O[guard[0]][guard[1]] = 'V';
        for (const [y, x] of cells) reserved.add(K(y, x));
        for (const [dy, dx] of DV) reserved.add(K(guard[0] + dy, guard[1] + dx));
    }
    // étagères et cartons
    const box = (ch, inZone) => {
        const f = free(); if (f.length < 2) return false;
        const g = f[0]; T[g[0]][g[1]] = '.';
        let b;
        if (inZone) { const z = shuffle(zone.filter(([r, c]) => O[r][c] === ' ')); if (!z.length) return false; b = z[0]; } else b = free()[0];
        if (!b) return false; O[b[0]][b[1]] = ch; return true;
    };
    if (has('chrono')) {
        const n = Math.min(5, Math.max(2, P.boxes));
        for (let k = 0; k < n; k++) if (!box('JKLMN'[k], has('fuite') && k < (P.inZone || 1))) return null;
        let y = ri(1650, 1820); meta.ans = []; for (let k = 0; k < n; k++) { meta.ans.push(y); y += ri(3, 45); }
    } else if (has('fusion')) {
        const k = Math.max(1, Math.min(4, P.boxes)), m = P.fewBig ? ri(Math.min(1, k - 1), Math.min(2, k - 1)) : ri(0, k - 1);
        for (let j = 0; j < m; j++) if (!box('$', false)) return null;
        for (let j = 0; j < k - m; j++) { const f = free(); if (!f.length) return null; T[f[0][0]][f[0][1]] = '.'; }
        const smalls = 2 * (k - m) + (P.spare || 0);
        for (let j = 0; j < smalls; j++) { const f = free(); if (!f.length) return null; O[f[0][0]][f[0][1]] = 'p'; }
    } else {
        const nf = has('fragile') ? Math.min(P.boxes, P.fragile || 1) : 0;
        for (let k = 0; k < P.boxes; k++) if (!box(k < nf ? 'F' : '$', has('fuite') && k < (P.inZone || 1))) return null;
    }
    // l'archiviste, le reflet
    const pf = free(); if (!pf.length) return null; O[pf[0][0]][pf[0][1]] = '@';
    if (has('reflet')) { const f = free(); if (!f.length) return null; O[f[0][0]][f[0][1]] = 'R'; }
    const out = finish(T, O, meta);
    return has('fusion') ? liveOnly(out) : out;
}
/** fusion (réglage phase 2) : un dossier ou un carton tiré sur une case morte (d'où il ne rejoindra jamais une étagère) est reposé
 *  sur une case vivante libre ; sinon presque toutes les salles à 4 étagères et 6 dossiers ou plus sont impossibles */
function liveOnly(lv) {
    const s = tryParse(lv); if (!s) return null;
    const S = s.S, live = E.liveCells(S), w = S.w, O = lv.o.split('|').map(r => [...r]);
    const T = lv.t.split('|'), H = T.length;
    while (O.length < H) O.push([]);
    O.forEach(r => { while (r.length < w) r.push(' '); });
    const free = shuffle([...Array(S.n).keys()].filter(i => live[i] && !S.goal[i] && S.map[i] === ' ' && O[Math.floor(i / w)][i % w] === ' '));
    for (let i = 0; i < S.n; i++) {
        const r = Math.floor(i / w), c = i % w, ch = O[r][c];
        if (!'p$'.includes(ch) || ch === ' ' || live[i]) continue;
        const j = free.pop(); if (j === undefined) return null;
        O[r][c] = ' '; O[Math.floor(j / w)][j % w] = ch;
    }
    return {...lv, o: O.map(r => r.join('').replace(/\s+$/, '')).join('|').replace(/\|+$/, '')};
}
const cellsOf = (g, ok) => { const out = []; for (let r = 0; r < g.length; r++) for (let c = 0; c < g[r].length; c++) if (ok(g[r][c], r, c)) out.push([r, c]); return out; };
function finish(T, O, meta) {
    const H = T.length, W = T[0].length;
    const t = T.map((row, r) => row.map((ch, c) => {
        if (ch !== '#') return ch;
        for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const x = T[r + dr]?.[c + dc]; if (x !== undefined && x !== '#') return '#'; }
        return ' ';
    }).join(''));
    let top = 0, bot = H - 1, lef = 0, rig = W - 1;
    while (top < bot && !t[top].trim()) top++;
    while (bot > top && !t[bot].trim()) bot--;
    while (lef < rig && t.every(r => r[lef] === ' ')) lef++;
    while (rig > lef && t.every(r => r[rig] === ' ')) rig--;
    const tt = t.slice(top, bot + 1).map(r => r.slice(lef, rig + 1).replace(/\s+$/, ''));
    const oo = O.slice(top, bot + 1).map(r => r.slice(lef, rig + 1).join('').replace(/\s+$/, ''));
    while (oo.length && !oo[oo.length - 1]) oo.pop();
    const out = {t: tt.join('|'), o: oo.join('|')};
    for (const k of ['ans', 'eau', 'ronde']) if (meta[k] !== undefined) out[k] = meta[k];
    return out;
}

/* ─── évaluer ─── */
const tryParse = lv => { try { return E.parse(lv); } catch (_) { return null; } };
function analyse(s0, path) {
    const st = {pushes: 0, rpushes: 0, rots: 0, merges: 0, carried: 0, fragIce: 0, waits: 0, near: 0, changes: 0, moves: 0, maxSlide: 0, lastOut: 0};
    let s = s0, last = null;
    const water = s0.S.water;
    for (const a of path) {
        const r = E.next(s, a); if (!r || r.lost) return null;
        st.moves++;
        if (r.pushed) {
            st.pushes++;
            const i = r.info;
            if (i.merges) st.merges++;
            if (i.slid > st.maxSlide) st.maxSlide = i.slid;
            const to = r.s.p + (r.s.p - s.p); // case du carton poussé (ou de la fusion)
            const v = s.boxes.find(x => (x >> 3) === r.s.p);
            if (v !== undefined && (v & 7) === 1 && i.slid >= 2) st.fragIce++;
            if (last !== null && last !== r.s.p) st.changes++;
            last = to;
        }
        if (r.rpushed) st.rpushes++;
        if (r.rot) st.rots++;
        if (r.info.carried) st.carried += r.info.carried;
        if (r.info.wait) st.waits++;
        if (s0.S.route.length) { const g = E.guardAt(r.s), w = r.s.S.w; if (Math.abs(Math.floor(g / w) - Math.floor(r.s.p / w)) + Math.abs(g % w - r.s.p % w) <= 1) st.near++; }
        if (s0.S.eau) { if (r.s.boxes.some(v => water[v >> 3])) st.lastOut = st.moves; }
        s = r.s;
    }
    return E.won(s) ? st : null;
}
function evaluate(lv, max, ms) {
    const s = tryParse(lv); if (!s || E.won(s)) return null;
    const r = E.search(s, {max, ms});
    if (!r.path) return {ok: false, full: r.full};
    const st = analyse(s, r.path); if (!st) return {ok: false};
    const work = st.pushes + st.rpushes + st.rots;
    const diff = work + 2 * st.changes + 2 * Math.log2(Math.max(2, r.n)) + (s.S.dynamic ? 0.15 * st.moves : 0) + 0.5 * st.near;
    return {ok: true, path: r.path, n: r.n, st, diff, cost: s.S.dynamic ? r.path.length : work};
}
function usesMech(lv, ev) {
    const st = ev.st;
    if (has('fusion') && st.merges < 1) return false;
    if (has('tapis') && st.carried < 1) return false;
    if (has('tourniquet') && st.rots < (CURX >= 0.6 ? 2 : 1)) return false;
    if (has('fragile') && st.fragIce < 1) return false;
    if (has('reflet') && st.moves < 2) return false;
    return true;
}
/** une variante du niveau (f modifie T, O et meta) */
function variant(lv, f) {
    const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]), meta = {...lv};
    f(T, O, meta);
    return {...meta, t: T.map(r => r.join('')).join('|'), o: O.map(r => r.join('')).join('|')};
}
const each = (A, f) => A.forEach((r, y) => r.forEach((ch, c) => f(ch, y, c, r)));
/** sans le mécanisme : → 'impossible' | {path, cost} | null (pas trouvé à temps) */
function without(v, max, moves) {
    const s = tryParse(v); if (!s) return null;
    const r = E.search(s, {max, ms: 20000, moves});
    if (!r.path) return r.full ? 'impossible' : null;
    if (moves || s.S.dynamic) return {path: r.path, cost: r.path.length};
    const st = analyse(s, r.path); return {path: r.path, cost: st ? st.pushes + st.rpushes + st.rots : 1e9};
}
function needsMech(lv, ev, max) {
    const orig = tryParse(lv); if (!orig) return false;
    const works = p => E.replay(orig, p).won; // la solution de la variante marche-t-elle ici ?
    const dyn = orig.S.dynamic;
    if (has('chrono')) { // sans années : plus court
        const w = without(variant(lv, (T, O) => each(O, (ch, y, c, r) => { if ('JKLMN'.includes(ch)) r[c] = '$'; })), max, dyn);
        if (!w || w === 'impossible' || w.cost >= ev.cost) return false;
    }
    if (has('fusion')) { // il faut avoir le choix : un petit carton de trop, ou deux fusions
        const smalls = (lv.o.match(/p/g) || []).length; if (!(smalls % 2 === 1 || ev.st.merges >= 2)) return false;
    }
    if (has('tapis')) {
        const floor = without(variant(lv, T => each(T, (ch, y, c, r) => { if ('HBGD'.includes(ch)) r[c] = ' '; })), max, true);
        if (floor === null || (floor !== 'impossible' && works(floor.path) && floor.cost <= ev.cost)) return false;
        const wall = without(variant(lv, T => each(T, (ch, y, c, r) => { if ('HBGD'.includes(ch)) r[c] = '#'; })), max, true);
        if (wall !== 'impossible') return false;
    }
    if (has('tourniquet')) { // les bras figés (des murs) : impossible
        if (without(variant(lv, (T, O) => each(O, (ch, y, c, r) => { if (ch === '%') { r[c] = ' '; T[y][c] = '#'; } })), max, dyn) !== 'impossible') return false;
    }
    if (has('fragile')) { // avec des cartons ordinaires : une solution plus courte (qui casserait le fragile)
        const w = without(variant(lv, (T, O) => each(O, (ch, y, c, r) => { if (ch === 'F') r[c] = '$'; })), max, dyn);
        if (!w || w === 'impossible' || w.cost >= ev.cost || works(w.path)) return false;
    }
    if (has('fuite')) { // sans la fuite : la solution la plus courte noierait un carton
        const w = without({...lv, eau: 0}, max, true);
        if (!w || w === 'impossible' || works(w.path)) return false;
    }
    if (has('gardien')) { // sans le gardien : plus court (il faut l'attendre ou le contourner)
        const w = without(variant(lv, (T, O, m) => { each(O, (ch, y, c, r) => { if (ch === 'V') r[c] = ' '; }); delete m.ronde; }), max, true);
        if (!w || w === 'impossible' || w.cost >= ev.cost) return false;
    }
    if (has('reflet')) { // sans reflet, et avec un reflet immobile : impossible, ou une autre solution
        const gone = without(variant(lv, (T, O) => each(O, (ch, y, c, r) => { if (ch === 'R') r[c] = ' '; })), max, true);
        if (gone === null || (gone !== 'impossible' && works(gone.path))) return false;
        const still = without(variant(lv, (T, O) => each(O, (ch, y, c, r) => { if (ch === 'R') { r[c] = ' '; T[y][c] = '#'; } })), max, true);
        if (still === null || (still !== 'impossible' && works(still.path))) return false;
    }
    return true;
}
/** la fuite : le plus petit nombre de coups qui laisse une solution (puis un peu de marge selon la difficulté) */
function tighten(lv, max, slack) {
    const w = without({...lv, eau: 0}, max, true); if (!w || w === 'impossible') return null;
    let lo = 1, hi = w.cost; // hi : assez (la solution sans fuite finit en w.cost coups)
    const ok = X => { const s = tryParse({...lv, eau: X}); if (!s) return false; return !!E.search(s, {max, ms: 8000}).path; };
    if (!ok(hi)) return null;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (ok(mid)) hi = mid; else lo = mid + 1; }
    return {...lv, eau: hi + slack};
}

/* ─── monter la difficulté ─── */
function mutate(lv) {
    const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]);
    const H = T.length, W = Math.max(...T.map(r => r.length));
    T.forEach(r => { while (r.length < W) r.push(' '); });
    const s0 = tryParse(lv); if (!s0) return null;
    for (let i = 0; i < s0.S.map.length; i++) if (s0.S.map[i] === '-') T[Math.floor(i / W)][i % W] = '#';
    while (O.length < H) O.push([]);
    O.forEach(r => { while (r.length < W) r.push(' '); });
    const inside = []; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) inside.push([r, c]);
    const floor = inside.filter(([r, c]) => T[r][c] === ' ' && O[r][c] === ' ');
    const k = rnd();
    if (k < 0.35) {
        const objs = inside.filter(([r, c]) => '@R$FpJKLMN'.includes(O[r][c]) && O[r][c] !== ' '); if (!objs.length || !floor.length) return null;
        const [r, c] = pick(objs), [y, x] = pick(has('fuite') && T[r][c] === 'W' ? inside.filter(([a, b]) => T[a][b] === 'W' && O[a][b] === ' ').concat([[r, c]]) : floor);
        const ch = O[r][c]; O[r][c] = ' '; O[y][x] = ch;
    } else if (k < 0.6) {
        const gs = inside.filter(([r, c]) => T[r][c] === '.'), fr = inside.filter(([r, c]) => T[r][c] === ' ');
        if (!gs.length || !fr.length) return null; const [r, c] = pick(gs), [y, x] = pick(fr); T[y][x] = '.'; T[r][c] = ' ';
    } else if (k < 0.8) { if (!floor.length) return null; const [r, c] = pick(floor); T[r][c] = '#'; }
    else if (k < 0.9) { const ws = inside.filter(([r, c]) => T[r][c] === '#'); if (!ws.length) return null; const [r, c] = pick(ws); T[r][c] = ' '; }
    else {
        const sp = inside.filter(([r, c]) => '~HBGD'.includes(T[r][c]) && T[r][c] !== ' '); if (!sp.length || !floor.length) return null;
        const [r, c] = pick(sp), [y, x] = pick(floor);
        if ('HBGD'.includes(T[r][c]) && rnd() < 0.5) T[r][c] = pick(['H', 'B', 'G', 'D']); // tourner un tapis
        else { T[y][x] = T[r][c]; T[r][c] = ' '; }
    }
    const out = finish(T, O, lv);
    const s = tryParse(out); if (!s) return null;
    const tt = out.t.split('|'), oo = out.o.split('|');
    for (let i = 0; i < s.S.map.length; i++) {
        const r = Math.floor(i / s.S.w), c = i % s.S.w;
        if (s.S.map[i] !== '#' && s.S.map[i] !== '-' && (r === 0 || c === 0 || r === s.S.h - 1 || c === s.S.w - 1)) return null;
        if (s.S.map[i] === '-') { const t = tt[r][c]; if (t && t !== ' ') return null; const o = (oo[r] || '')[c]; if (o && o !== ' ') return null; }
    }
    return out;
}

/* ─── les réglages selon x (0 facile → 2 très dur) ─── */
function params(x) {
    const mix = MECH.length;
    let W = Math.round(6 + Math.min(x, 1.5) * 3.2 + rnd() * 1.5), H = Math.round(5 + Math.min(x, 1.5) * 2.6 + rnd() * 1.2);
    W = Math.min(12, Math.max(5, W)); H = Math.min(10, Math.max(5, H));
    const dyn = MECH.some(m => ['tapis', 'gardien', 'fuite', 'reflet'].includes(m));
    const P = {W, H, boxes: Math.min(4, 1 + Math.round(x * 1.8 + rnd() * 0.7)), wall: 0.1 + rnd() * 0.12 + Math.min(x, 1.5) * 0.05,
        climb: Math.round((mix > 1 ? 15 : 20) + Math.min(x, 1.8) * 30), max: Math.round((dyn ? 60000 : 20000) + Math.min(x, 1.8) * (dyn ? 150000 : 60000))};
    if (has('chrono')) P.boxes = Math.max(2, Math.min(4, P.boxes + (x > 1 ? 1 : 0)));
    if (has('fusion')) { // réglage phase 2 : jusqu'à 4 étagères, et surtout des dossiers (peu de cartons normaux) quand c'est dur
        P.boxes = Math.min(4, Math.max(1, Math.round(1 + x * 1.7 + rnd() * 0.4))); P.spare = x > 1 ? 1 : rnd() < 0.6 ? 1 : 0; P.fewBig = x > 0.9;
        if (x > 1) { P.W = Math.min(10, P.W); P.H = Math.min(8, P.H); P.evalMax = 60000; P.evalMs = 3000; P.climbMs = 4000; }
    }
    if (has('tapis')) { P.belts = 1 + (x > 0.6 && rnd() < 0.5 ? 1 : 0); P.beltLen = 3 + Math.round(x * 1.5); }
    if (has('tourniquet')) { // réglage phase 2 : deux tourniquets et plus de cartons quand c'est dur
        P.pivots = x > 0.8 ? 2 : x > 0.5 && rnd() < 0.4 ? 2 : 1; P.arms = x < 0.5 ? 2 : 3;
        if (x > 1 && MECH.length === 1) { P.boxes = Math.min(4, P.boxes + 1); P.W = Math.min(12, P.W + 1); P.H = Math.min(10, P.H + 1); }
        if (x > 1) { P.evalMax = 60000; P.evalMs = 3000; P.climbMs = 4000; }
    }
    if (has('fragile')) { P.ice = 0.2 + rnd() * 0.15; P.fragile = x < 0.6 ? 1 : 2; P.boxes = Math.max(P.boxes, P.fragile); }
    if (has('fuite')) { P.inZone = Math.min(P.boxes, 1 + Math.round(x * 0.8)); P.slack = x < 0.5 ? 2 : x < 1 ? 1 : 0; }
    if (has('gardien')) { P.routeA = 2 + Math.round(x); P.routeB = 1 + Math.round(x * 0.7); }
    if (has('reflet')) { P.boxes = Math.min(P.boxes, 3); }
    if (dyn) P.boxes = Math.min(P.boxes, 3);
    if (x > 1.5 && MECH.length === 1 && (has('reflet') || has('fuite'))) { // réglage phase 3 : le reflet et la fuite seuls montent aussi haut que les autres
        if (has('reflet')) P.boxes = rnd() < 0.5 ? 4 : 3;
        P.evalMax = 120000; P.evalMs = 6000; P.climbMs = 6000;
        if (process.env.C3_LONG === '1') { // réglage phase 4 (montée longue) : salles serrées comme les gardiens les plus durs, montée bien plus longue
            P.W = 7 + Math.floor(rnd() * 3); P.H = 7 + Math.floor(rnd() * 2); P.boxes = has('reflet') && rnd() < 0.3 ? 4 : 3;
            if (has('fuite')) { P.inZone = 2 + (rnd() < 0.5 ? 1 : 0); P.slack = 0; }
            P.climb = Number(process.env.C3_CLIMB || 400); P.max = 300000; P.evalMax = 100000; P.evalMs = 4000; P.climbMs = 3000;
        }
    }
    if (process.env.C3_LONG === '1' && MECH.length > 1 && x > 1) { // réglage phase 5 (montée longue des mélanges) : salles serrées, montée bien plus longue
        P.W = Math.min(P.W, 7 + Math.floor(rnd() * 4)); P.H = Math.min(P.H, 7 + Math.floor(rnd() * 3));
        P.climb = Number(process.env.C3_CLIMB || 250); P.max = Math.max(P.max, 300000); P.evalMax = 100000; P.evalMs = 4000; P.climbMs = 3000;
    }
    if (process.env.C3_HARD === '1') { P.climb *= 2; P.max = Math.round(P.max * 1.5); } // C3_HARD=1 : montée deux fois plus longue (fins de chapitre)
    return P;
}

/* ─── la boucle ─── */
if (require.main === module) {
    const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, {recursive: true});
    const file = path.join(OUT, `${MECH.join('+')}-${SEED}.jsonl`);
    // reprise après un arrêt : on garde les lignes déjà écrites (une ligne coupée à la fin est retirée) et l'on change
    // la graine du hasard, pour ne pas retomber sur les mêmes tirages
    let got = 0;
    if (fs.existsSync(file)) {
        const lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => { try { JSON.parse(l); return true; } catch (_) { return false; } });
        fs.writeFileSync(file, lines.map(l => l + '\n').join(''));
        got = lines.length;
        if (got) { seed = (seed ^ Math.imul(got + 1, 2246822519) ^ (Date.now() & 0xffff)) >>> 0 || 7; process.stderr.write(`reprise : ${got} niveaux déjà là\n`); }
    }
    const t0 = Date.now(); let tLast = t0, tries = 0;
    const fails = {gen: 0, eval: 0, pre: 0, post: 0, eau: 0};
    while (got < COUNT && Date.now() - t0 < MINUTES * 60000) {
        tries++;
        const x = XMIN + rnd() * (XMAX - XMIN), P = params(x); CURX = x;
        let lv = randomLevel(P); if (!lv) { fails.gen++; continue; }
        if (has('fuite')) { lv = tighten(lv, Math.min(P.max, 60000), P.slack); if (!lv) { fails.eau++; continue; } }
        let ev = evaluate(lv, P.evalMax || Math.min(P.max, 20000), P.evalMs || 500); if (!ev || !ev.ok || !usesMech(lv, ev)) { fails.eval++; continue; }
        if (!needsMech(lv, ev, Math.min(P.max, 40000))) { fails.pre++; continue; }
        for (let k = 0; k < P.climb; k++) {
            const m = mutate(lv); if (!m) continue;
            const e2 = evaluate(m, P.max, P.climbMs || 1500); if (!e2 || !e2.ok || !usesMech(m, e2)) continue;
            if (e2.diff >= ev.diff) { lv = m; ev = e2; }
        }
        if (has('fuite')) { const t2 = tighten(lv, P.max, P.slack); if (!t2) { fails.eau++; continue; } lv = t2; ev = evaluate(lv, P.max * 2, 6000); if (!ev || !ev.ok || !usesMech(lv, ev)) { fails.eau++; continue; } } // la solution resserrée doit encore se servir de chaque mécanisme
        if (!needsMech(lv, ev, P.max * 2)) { fails.post++; continue; }
        const now = Date.now();
        const rec = {mech: MECH, x: Math.round(x * 100) / 100, ...lv, sol: E.pack(ev.path), diff: Math.round(ev.diff * 10) / 10, push: ev.st.pushes + ev.st.rpushes + ev.st.rots, moves: ev.st.moves, n: ev.n, st: ev.st, secs: Math.round((now - tLast) / 100) / 10};
        tLast = now;
        fs.appendFileSync(file, JSON.stringify(rec) + '\n'); got++;
        process.stderr.write(`${MECH.join('+')} #${got} x ${x.toFixed(2)} diff ${rec.diff} poussées ${rec.push} pas ${rec.moves} états ${ev.n} (${rec.secs} s, ${tries} essais) ${JSON.stringify(fails)}\n`);
    }
    process.stderr.write(`${MECH.join('+')} FIN ${got}/${COUNT} en ${Math.round((Date.now() - t0) / 1000)} s ${JSON.stringify(fails)}\n`);
}
module.exports = {evaluate, needsMech, usesMech, mutate, tighten, randomLevel, params, finish, tryParse, analyse, E,
    setMech: m => { MECH = m.slice(); }, setX: x => { CURX = x; }, reseed: n => { seed = (n >>> 0) || 1; }, has, rnd, ri, pick, shuffle};
