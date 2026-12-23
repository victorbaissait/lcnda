#!/usr/bin/env node
/* Les grands mélanges de 4 mécanismes ou plus (chapitres « Grands mélanges III » et « IV ») : tirés au hasard d'un seul coup,
 * ils ne sortent presque jamais (une salle de 13 × 12 au plus, et chaque mécanisme doit servir). Ce générateur les construit
 * par étapes, toujours au hasard, avec les fonctions de gen3.js :
 *   1. une salle neuve tirée au hasard avec une partie des mécanismes (gen3.js : randomLevel), résolue par le résolveur ;
 *   2. on y AJOUTE les autres mécanismes un par un (un tourniquet, un tapis, un gardien et sa ronde, le reflet, du ciré et un
 *      carton fragile, une zone inondable, des dates sur les cartons), chaque fois à une place tirée au hasard, et l'on garde
 *      l'ajout seulement si la salle reste résoluble et que la solution se sert de tous les mécanismes ;
 *   3. la montée de la difficulté par petites mutations (gen3.js : mutate), puis la preuve que CHAQUE mécanisme sert
 *      (gen3.js : needsMech — sans lui : impossible, ou une autre solution).
 * Rien n'est recopié : la salle de départ est neuve, jamais un niveau déjà publié.
 * usage : node tools/cartons3-gen/graft3.js <mécanismes> <graine> <nombre> <xmin> <xmax> [minutes]
 *   → tools/cartons3-gen/out/<mécanismes>-<graine>.jsonl (même format que gen3.js ; « graft » : l'ordre des ajouts)
 *   C3_HARD=1 : montée deux fois plus longue ; C3_LONG=1 : montée longue (comme gen3.js) ; C3_GCLIMB=<n> : n pas de montée seulement ;
 *   C3_FROM=1 : partir d'un niveau déjà trouvé (out/*.jsonl, ou publié) qui a une partie des mécanismes.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const G = require('./gen3.js');
const E = G.E;

const MECH = String(process.argv[2] || 'tourniquet+gardien+reflet+tapis').split('+');
const SEED = Number(process.argv[3] || 1), COUNT = Number(process.argv[4] || 10);
const XMIN = Number(process.argv[5] || 0.4), XMAX = Number(process.argv[6] || 1.4), MINUTES = Number(process.argv[7] || 60);
G.reseed((SEED * 2654435761 + MECH.join('').length * 131) >>> 0);
const {rnd, ri, pick, shuffle} = G;
const DV = E.DV, DL = E.DL;
// ce qu'on sait ajouter à une salle déjà faite (la fusion, non : elle change toutes les étagères et les cartons)
const ADDABLE = ['reflet', 'gardien', 'tourniquet', 'tapis', 'fragile', 'fuite', 'chrono'];

/** la salle en grilles modifiables (le dehors devient du mur, comme dans mutate) */
function grids(lv) {
    const T = lv.t.split('|').map(r => [...r]), O = lv.o.split('|').map(r => [...r]);
    const H = T.length, W = Math.max(...T.map(r => r.length));
    T.forEach(r => { while (r.length < W) r.push(' '); });
    const s0 = G.tryParse(lv); if (!s0) return null;
    for (let i = 0; i < s0.S.map.length; i++) if (s0.S.map[i] === '-') T[Math.floor(i / W)][i % W] = '#';
    while (O.length < H) O.push([]);
    O.forEach(r => { while (r.length < W) r.push(' '); });
    return {T, O, H, W};
}
/** ajouter le mécanisme m à la salle lv (au hasard) → une nouvelle salle, ou null */
function addMech(lv, m, x) {
    const g = grids(lv); if (!g) return null;
    const {T, O, H, W} = g, meta = {}; for (const k of ['ans', 'eau', 'ronde']) if (lv[k] !== undefined && lv[k] !== null && lv[k] !== '' && lv[k] !== 0) meta[k] = lv[k];
    const inside = []; for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) inside.push([r, c]);
    const free = () => shuffle(inside.filter(([r, c]) => T[r][c] === ' ' && O[r][c] === ' '));
    const boxesAt = chs => inside.filter(([r, c]) => chs.includes(O[r][c]) && O[r][c] !== ' ');
    if (m === 'reflet') { const f = free(); if (!f.length) return null; O[f[0][0]][f[0][1]] = 'R'; }
    else if (m === 'tourniquet') {
        const ok = ([r, c]) => { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (T[r + dr]?.[c + dc] !== ' ' || O[r + dr]?.[c + dc] !== ' ') return false; return true; };
        const f = free().filter(ok); if (!f.length) return null;
        const [r, c] = f[0]; T[r][c] = '+';
        for (const a of shuffle([0, 1, 2, 3]).slice(0, ri(2, x < 0.5 ? 2 : 3))) { const [dr, dc] = DV[a]; O[r + dr][c + dc] = '%'; }
    } else if (m === 'tapis') {
        const f = free(); if (!f.length) return null;
        let [r, c] = f[0], d = ri(0, 3), n = 0; const len = ri(2, 3 + Math.round(x * 1.5));
        for (let j = 0; j < len; j++) {
            if (T[r]?.[c] !== ' ' || O[r][c] !== ' ') break;
            T[r][c] = 'HBGD'[d]; n++;
            if (j === len - 2 && rnd() < 0.3) d = pick(d < 2 ? [2, 3] : [0, 1]);
            r += DV[d][0]; c += DV[d][1];
        }
        if (n < 2) return null;
    } else if (m === 'gardien') {
        let cells = null, dirs = '';
        for (let tries = 0; tries < 40 && !cells; tries++) {
            const f = free(); if (!f.length) return null;
            const [r, c] = f[0];
            if (rnd() < 0.6) { const a = ri(1, 2 + Math.round(x)), b = ri(1, 1 + Math.round(x * 0.7)); dirs = 'r'.repeat(a) + 'd'.repeat(b) + 'l'.repeat(a) + 'u'.repeat(b); }
            else { const a = ri(2, 2 + Math.round(x)) + 1, d = rnd() < 0.5 ? 'rl' : 'du'; dirs = d[0].repeat(a) + d[1].repeat(a); }
            const cs = [[r, c]]; let y = r, xx = c, ok = true;
            for (const ch of dirs.slice(0, -1)) { const [dy, dx] = DV[DL.indexOf(ch)]; y += dy; xx += dx; if (T[y]?.[xx] !== ' ' || O[y][xx] !== ' ') { ok = false; break; } cs.push([y, xx]); }
            if (ok) cells = cs;
        }
        if (!cells) return null;
        const k = ri(0, dirs.length - 1), at = cells[k];
        // pas sous les yeux de l'archiviste au départ (le moteur dit perdu) : on laisse le résolveur le refuser
        meta.ronde = dirs.slice(k) + dirs.slice(0, k); O[at[0]][at[1]] = 'V';
    } else if (m === 'fragile') {
        const bs = boxesAt('$'); if (!bs.length) return null;
        const nF = Math.min(bs.length, x < 0.6 ? 1 : ri(1, 2));
        shuffle(bs).slice(0, nF).forEach(([r, c]) => { O[r][c] = 'F'; });
        const floor = inside.filter(([r, c]) => T[r][c] === ' ');
        const want = Math.floor(floor.length * (0.2 + rnd() * 0.15)); let n = 0, guard = 0;
        while (n < want && guard++ < 50) {
            let [r, c] = pick(floor); const d = pick(DV), len = ri(2, 5);
            for (let k = 0; k < len && n < want; k++) { if (T[r]?.[c] === ' ') { T[r][c] = '~'; n++; } r += d[0]; c += d[1]; }
        }
    } else if (m === 'fuite') {
        const zh = ri(2, 3), zw = ri(2, 4), cand = [];
        for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
            let ok = true, box = 0;
            for (let y = 0; y < zh && ok; y++) for (let xx = 0; xx < zw && ok; xx++) {
                const t = T[r + y]?.[c + xx], o = O[r + y]?.[c + xx];
                if (t !== ' ') ok = false; else if ('$JKLMNFp'.includes(o) && o !== ' ') box++; else if (o && o !== ' ') ok = false;
            }
            if (ok && box >= 1) cand.push([r, c]);
        }
        if (!cand.length) return null;
        const [r0, c0] = pick(cand);
        for (let y = 0; y < zh; y++) for (let xx = 0; xx < zw; xx++) T[r0 + y][c0 + xx] = 'W';
        meta.eau = 999;
    } else if (m === 'chrono') {
        const bs = boxesAt('$'); if (bs.length < 2 || boxesAt('JKLMNFp').length) return null;
        const n = Math.min(5, bs.length); shuffle(bs).slice(0, n).forEach(([r, c], k) => { O[r][c] = 'JKLMN'[k]; });
        let y = ri(1650, 1820); meta.ans = []; for (let k = 0; k < n; k++) { meta.ans.push(y); y += ri(3, 45); }
    } else return null;
    return G.finish(T, O, meta);
}

/* ─── la boucle (reprise après un arrêt : comme gen3.js) ─── */
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, {recursive: true});
const file = path.join(OUT, `${MECH.join('+')}-${SEED}.jsonl`);
let got = 0;
if (fs.existsSync(file)) {
    const lines = fs.readFileSync(file, 'utf8').split('\n').filter(l => { try { JSON.parse(l); return true; } catch (_) { return false; } });
    fs.writeFileSync(file, lines.map(l => l + '\n').join(''));
    got = lines.length;
    if (got) { G.reseed((SEED * 2654435761) ^ Math.imul(got + 1, 2246822519) ^ (Date.now() & 0xffff)); process.stderr.write(`reprise : ${got} niveaux déjà là\n`); }
}
const addable = MECH.filter(m => ADDABLE.includes(m));
if (!addable.length || MECH.length < 2) { console.error('il faut au moins un mécanisme à ajouter'); process.exit(1); }
/* C3_FROM=1 : la salle de départ est un niveau déjà trouvé (out/*.jsonl, ou déjà publié) qui a une partie des mécanismes ; on y
 * ajoute les autres puis la montée la transforme encore. Les niveaux pas encore publiés passent d'abord (3 fois sur 4). */
const FROM = process.env.C3_FROM === '1';
const SRC = {fresh: [], pub: []};
if (FROM) {
    // d'abord les départs auxquels il ne manque que des mécanismes « faciles à ajouter » (gardien, reflet, dates, fuite : la solution
    // s'en sert presque toujours) ; sinon, n'importe lesquels des ajoutables (2 au plus)
    const EASY = ['gardien', 'reflet', 'chrono', 'fuite'];
    const subE = x => x.mech.every(m => MECH.includes(m)) && x.mech.length < MECH.length && MECH.filter(m => !x.mech.includes(m)).every(m => EASY.includes(m)) && MECH.length - x.mech.length <= 3;
    const subA = x => x.mech.every(m => MECH.includes(m)) && x.mech.length < MECH.length && MECH.filter(m => !x.mech.includes(m)).every(m => ADDABLE.includes(m)) && MECH.length - x.mech.length <= 2;
    const all = [];
    for (const b of JSON.parse(fs.readFileSync(path.join(__dirname, 'base-p3-2450.json'), 'utf8'))) all.push({...b, pub: true});
    for (const f of fs.readdirSync(OUT).filter(x => x.endsWith('.jsonl'))) for (const l of fs.readFileSync(path.join(OUT, f), 'utf8').split('\n')) { if (!l.trim()) continue; try { all.push(JSON.parse(l)); } catch (_) { /* coupée */ } }
    const SRCMAX = Number(process.env.C3_SRCMAX || 80); // les départs trop durs se résolvent mal une fois chargés : on les laisse
    for (let i = all.length - 1; i >= 0; i--) if ((all[i].diff ?? all[i].d ?? 0) > SRCMAX) all.splice(i, 1);
    const sub = all.some(subE) ? subE : subA;
    const pubKeys = new Set(all.filter(x => x.pub).map(x => E.canon(x)));
    for (const x of all) { if (!sub(x)) continue; if (x.pub) SRC.pub.push(x); else if (!pubKeys.has(E.canon(x))) SRC.fresh.push(x); }
    process.stderr.write(`départs possibles : ${SRC.fresh.length} neufs, ${SRC.pub.length} publiés\n`);
    if (!SRC.fresh.length && !SRC.pub.length) { console.error('aucun départ possible'); process.exit(1); }
}
const t0 = Date.now(); let tLast = t0, tries = 0;
const fails = {gen: 0, eval: 0, add: 0, pre: 0, post: 0, eau: 0};
while (got < COUNT && Date.now() - t0 < MINUTES * 60000) {
    tries++;
    const x = XMIN + rnd() * (XMAX - XMIN);
    // la base : 2 mécanismes (3 quand il y en a 5 ou plus) ; le reste s'ajoute un par un (la date en dernier : elle a besoin des cartons)
    let adds, base, lv, ev, src = null;
    if (FROM) {
        let L = SRC.fresh.length && (rnd() < 0.75 || !SRC.pub.length) ? SRC.fresh : SRC.pub;
        // un seul mécanisme à ajouter va bien plus vite : ces départs-là 7 fois sur 10 quand il y en a
        const one = L.one || (L.one = L.filter(v => v.mech.length === MECH.length - 1)); if (one.length && rnd() < 0.7) L = one;
        src = pick(L);
        base = src.mech.slice(); adds = shuffle(MECH.filter(m => !base.includes(m))).sort((a, b) => (a === 'chrono') - (b === 'chrono'));
        lv = {t: src.t, o: src.o}; for (const k of ['ans', 'eau', 'ronde']) if (src[k]) lv[k] = src[k];
        G.setMech(base); G.setX(x);
        // le départ a déjà sa solution : on la rejoue (pas de recherche) ; c'est l'ajout qui sera évalué
        const s0 = G.tryParse(lv); if (!s0 || !src.sol || !E.replay(s0, src.sol).won) { fails.eval++; continue; }
    } else {
        const nAdd = Math.max(1, Math.min(addable.length, MECH.length - (MECH.length >= 5 ? 3 : 2)));
        adds = shuffle(addable.slice()).slice(0, nAdd).sort((a, b) => (a === 'chrono') - (b === 'chrono'));
        base = MECH.filter(m => !adds.includes(m));
        G.setMech(base); G.setX(x);
        const P = G.params(x); P.W = Math.min(12, P.W + adds.length); P.H = Math.min(10, P.H + adds.length);
        if (adds.includes('chrono')) P.boxes = Math.max(2, P.boxes);
        if (adds.includes('fragile')) P.boxes = Math.max(1, P.boxes);
        lv = G.randomLevel(P); if (!lv) { fails.gen++; continue; }
        if (base.includes('fuite')) { lv = G.tighten(lv, Math.min(P.max, 60000), P.slack); if (!lv) { fails.eau++; continue; } }
        ev = G.evaluate(lv, P.evalMax || Math.min(P.max, 20000), P.evalMs || 500); if (!ev || !ev.ok || !G.usesMech(lv, ev)) { fails.eval++; continue; }
    }
    let cur = base.slice(), ok = true;
    for (const m of adds) {
        const next = [...cur, m]; G.setMech(next);
        let found = null;
        for (let k = 0; k < 10 && !found; k++) {
            let v = addMech(lv, m, x); if (!v) continue;
            if (next.includes('fuite')) { v = G.tighten({...v, eau: 0}, 20000, x < 0.5 ? 2 : x < 1 ? 1 : 0); if (!v) continue; }
            const e = G.evaluate(v, 20000, 600); if (!e || !e.ok || !G.usesMech(v, e)) continue;
            found = {v, e};
        }
        if (!found) { ok = false; fails['+' + m] = (fails['+' + m] || 0) + 1; break; }
        lv = found.v; ev = found.e; cur = next;
    }
    if (!ok) { fails.add++; continue; }
    G.setMech(MECH); G.setX(x);
    const P2 = G.params(x);
    // C3_GCLIMB : la longueur de la montée (par défaut celle de gen3.js) ; courte, les mélanges restent moyens mais sortent bien plus vite
    if (process.env.C3_GCLIMB !== undefined) { P2.climb = Number(process.env.C3_GCLIMB); P2.climbMs = Math.min(P2.climbMs || 1500, 1000); P2.max = Math.min(P2.max, 120000); }
    if (P2.climb > 10 && !G.needsMech(lv, ev, Math.min(P2.max, 40000))) { fails.pre++; continue; }
    for (let k = 0; k < P2.climb; k++) {
        const m = G.mutate(lv); if (!m) continue;
        const e2 = G.evaluate(m, P2.max, P2.climbMs || 1500); if (!e2 || !e2.ok || !G.usesMech(m, e2)) continue;
        if (e2.diff >= ev.diff) { lv = m; ev = e2; }
    }
    if (MECH.includes('fuite')) { const t2 = G.tighten(lv, P2.max, P2.slack); if (!t2) { fails.eau++; continue; } lv = t2; ev = G.evaluate(lv, P2.max * 2, 6000); if (!ev || !ev.ok || !G.usesMech(lv, ev)) { fails.eau++; continue; } }
    if (!G.needsMech(lv, ev, P2.max * 2)) { fails.post++; continue; }
    const rows = lv.t.split('|'); if (rows.length > 12 || Math.max(...rows.map(r => r.length)) > 13) { fails.gen++; continue; }
    const now = Date.now();
    const rec = {mech: MECH, x: Math.round(x * 100) / 100, ...lv, sol: E.pack(ev.path), diff: Math.round(ev.diff * 10) / 10, push: ev.st.pushes + ev.st.rpushes + ev.st.rots, moves: ev.st.moves, n: ev.n, st: ev.st, secs: Math.round((now - tLast) / 100) / 10, graft: [...base, ...adds].join('>'), ...(src ? {from: E.canon(src), d0: src.diff ?? src.d} : {})};
    tLast = now;
    fs.appendFileSync(file, JSON.stringify(rec) + '\n'); got++;
    process.stderr.write(`${MECH.join('+')} #${got} x ${x.toFixed(2)} [${base.join('+')} → ${adds.join(', ')}] diff ${rec.diff} poussées ${rec.push} pas ${rec.moves} (${rec.secs} s, ${tries} essais) ${JSON.stringify(fails)}\n`);
}
process.stderr.write(`${MECH.join('+')} FIN ${got}/${COUNT} en ${Math.round((Date.now() - t0) / 1000)} s ${JSON.stringify(fails)}\n`);
