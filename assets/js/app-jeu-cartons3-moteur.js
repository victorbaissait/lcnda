/* LCNDA — 📦 Pousse-cartons des archives, partie 3 « Les réserves en mouvement » : le moteur (sans écran), testé dans Node
 * (tests/test-jeux-cartons3.js). Les niveaux sont dans app-jeu-cartons3-niveaux.js (chargé à la demande), l'écran dans app-jeu-cartons3.js.
 * window.LCNDA_CARTONS3 (navigateur) ou require('./app-jeu-cartons3-moteur.js') (Node).
 * Les règles exactes sont écrites dans tools/cartons3-gen/REGLES.md ; ce moteur applique les mêmes que le générateur
 * (tools/cartons3-gen/moteur3.js) : les solutions gardées des niveaux y sont rejouées par les essais.
 *
 * ═════════ Le format d'un niveau ═════════
 * Deux couches de même taille, lignes séparées par « | » (comme la partie 2) :
 *   DÉCOR : #  mur   (espace) sol   .  étagère   ~  parquet ciré   H B G D  tapis roulant (vers le Haut, le Bas, la Gauche, la Droite)
 *           +  pivot d'un tourniquet (un pilier)   W  zone inondable (fuite d'eau)
 *   OBJETS : @ archiviste   R reflet   $ carton   F carton fragile   p petit carton (dossier)   J K L M N cartons datés (J le plus ancien)
 *            %  bras de tourniquet (à côté d'un pivot)   V  gardien de nuit (sa position de départ)
 *   Champs : {id, ch, mech, t, o, sol, ans: [années de J, K…], eau: pas avant l'inondation (0 = pas de fuite), ronde: 'udlr…' (boucle)}
 *
 * ═════════ L'ordre d'un pas ═════════
 *  1. l'archiviste (marcher, pousser, faire tourner un tourniquet ; s'il ne peut pas, rien ne se passe) ;
 *  2. le reflet, en miroir (gauche ↔ droite ; bloqué, il reste) ; 3. les tapis (cartons, puis archiviste, puis reflet) ;
 *  4. le gardien (une case sur sa ronde ; un carton ou un bras devant lui : il attend) ; 5. la fuite (au pas « eau », la zone est inondée) ;
 *  6. gagné si chaque étagère porte un carton (pas un petit dossier).
 *  Perdu (↶ annule) : carton fragile cassé (« casse »), archiviste ou reflet sur le gardien (« gardien »), carton noyé (« eau »).
 *
 * L'état d'une partie : {S (le décor, calculé une fois), p, r, boxes (case × 8 + sorte), arms (4 bits par tourniquet), g (rang du
 * gardien sur sa ronde), t (pas de la fuite), moves, pushes, rots}. dyn(s) / withS(d, S) : la partie sans le décor (pour la garder en JSON).
 */
(function (root) {
    'use strict';
    const DL = 'udlr';
    const DV = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    const MIRROR = [0, 1, 3, 2]; // u d l r → u d r l
    const BELT = {H: 0, B: 1, G: 2, D: 3};
    const CW = [0, 3, 1, 2]; // tourniquet : haut, droite, bas, gauche (sens des aiguilles) → indice dans DL
    const CW_OF = [0, 2, 3, 1]; // indice DL → rang dans CW
    const KIND = {'$': 0, F: 1, p: 2, J: 3, K: 4, L: 5, M: 6, N: 7};
    const KCH = ['$', 'F', 'p', 'J', 'K', 'L', 'M', 'N'];
    const PL = 1000, RF = 1001, GD = 1002, ARM = 1003; // codes d'occupation (≥ 0 et < 1000 : rang du carton)
    const FRAGILE_MAX = 3; // un carton fragile casse s'il avance de plus de 3 cases d'un coup

    const rowsOf = t => (Array.isArray(t) ? t : String(t || '').split('|'));

    function parse(lv) {
        const T = rowsOf(lv.t), O = rowsOf(lv.o || '');
        const h = T.length, w = Math.max(...T.map(r => r.length)), n = w * h;
        const S = {w, h, n, wall: new Uint8Array(n), goal: new Uint8Array(n), ice: new Uint8Array(n), belt: new Int8Array(n).fill(-1),
            pivot: new Int8Array(n).fill(-1), water: new Uint8Array(n), nbr: new Int16Array(n * 4), pivots: [], goals: [], waterCells: [],
            route: [], eau: Number(lv.eau) || 0, ans: lv.ans || [], belts: 0, map: ''};
        let p = -1, r = -1; const boxes = [], armCells = [];
        let gStart = -1;
        const map = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = y * w + x, t = T[y][x] || ' ', o = (O[y] || '')[x] || ' ';
            map.push(t);
            if (t === '#') S.wall[i] = 1;
            if (t === '.') { S.goal[i] = 1; S.goals.push(i); }
            if (t === '~') S.ice[i] = 1;
            if (t in BELT) { S.belt[i] = BELT[t]; S.belts++; }
            if (t === '+') { S.pivot[i] = S.pivots.length; S.pivots.push(i); }
            if (t === 'W') { S.water[i] = 1; S.waterCells.push(i); }
            if (o === '@') p = i; else if (o === 'R') r = i; else if (o === 'V') gStart = i;
            else if (o in KIND) boxes.push(i * 8 + KIND[o]);
            else if (o === '%') armCells.push(i);
        }
        for (let i = 0; i < n; i++) for (let d = 0; d < 4; d++) {
            const y = Math.floor(i / w) + DV[d][0], x = i % w + DV[d][1];
            S.nbr[i * 4 + d] = y < 0 || x < 0 || y >= h || x >= w ? -1 : y * w + x;
        }
        // le dehors (ce que l'archiviste et le reflet n'atteignent pas) devient du mur
        const seen = new Uint8Array(n), todo = [p, r].filter(x => x >= 0); todo.forEach(x => { seen[x] = 1; });
        while (todo.length) { const i = todo.pop(); for (let d = 0; d < 4; d++) { const j = S.nbr[i * 4 + d]; if (j >= 0 && !S.wall[j] && S.pivot[j] < 0 && !seen[j]) { seen[j] = 1; todo.push(j); } } }
        for (let i = 0; i < n; i++) if (!S.wall[i] && S.pivot[i] < 0 && !seen[i]) { S.wall[i] = 2; map[i] = '-'; }
        S.map = map.join('');
        // les bras : 4 bits par tourniquet (bit k = bras dans la direction CW[k])
        let arms = 0;
        for (const a of armCells) {
            let ok = false;
            S.pivots.forEach((c, q) => { for (let k = 0; k < 4; k++) if (S.nbr[c * 4 + CW[k]] === a) { arms |= 1 << (q * 4 + k); ok = true; } });
            if (!ok) throw new Error('bras sans pivot');
        }
        // la ronde du gardien
        if (gStart >= 0) {
            const steps = String(lv.ronde || '');
            let at = gStart; S.route.push(at);
            for (let k = 0; k < steps.length; k++) { at = S.nbr[at * 4 + DL.indexOf(steps[k])]; if (at < 0 || S.wall[at] || S.pivot[at] >= 0) throw new Error('ronde dans un mur'); if (k < steps.length - 1) S.route.push(at); }
            if (at !== gStart) throw new Error('ronde non fermée');
            if (S.route.length < 2) throw new Error('ronde trop courte');
        }
        S.dynamic = S.belts > 0 || S.route.length > 0 || S.eau > 0 || r >= 0;
        S.dated = boxes.some(v => (v & 7) >= 3);
        return {S, p, r, boxes: boxes.sort((a, b) => a - b), arms, g: 0, t: 0, moves: 0, pushes: 0};
    }
    const copy = s => ({...s, boxes: s.boxes.slice()});
    const flooded = s => s.S.eau > 0 && s.t >= s.S.eau;
    const guardAt = s => (s.S.route.length ? s.S.route[s.g] : -1);

    function occOf(s) {
        const S = s.S, occ = new Int16Array(S.n).fill(-1);
        s.boxes.forEach((v, b) => { occ[v >> 3] = b; });
        if (s.p >= 0) occ[s.p] = PL;
        if (s.r >= 0) occ[s.r] = RF;
        if (S.route.length) occ[S.route[s.g]] = GD;
        S.pivots.forEach((c, q) => { for (let k = 0; k < 4; k++) if (s.arms & (1 << (q * 4 + k))) occ[S.nbr[c * 4 + CW[k]]] = ARM; });
        return occ;
    }
    /** cartons datés : tous les plus anciens que « kind » sont-ils sur une étagère ? un plus récent est-il sur une étagère ? */
    function olderShelved(s, kind) { for (const v of s.boxes) { const k = v & 7; if (k >= 3 && k < kind && !s.S.goal[v >> 3]) return false; } return true; }
    function newerShelved(s, kind) { for (const v of s.boxes) { const k = v & 7; if (k > kind && s.S.goal[v >> 3]) return true; } return false; }
    const blockedHard = (s, j) => j < 0 || s.S.wall[j] || s.S.pivot[j] >= 0 || (s.S.water[j] && flooded(s));

    /** pousser le carton de rang b (case from) vers d → 0 refusé, 1 poussé, 2 fusion, -1 cassé ; info.slid, info.broke */
    function pushBox(s, occ, b, from, d, info) {
        const S = s.S, v = s.boxes[b], kind = v & 7;
        if (kind >= 3 && S.goal[from] && newerShelved(s, kind)) return 0;
        let pos = from, slid = 0;
        for (;;) {
            const to = S.nbr[pos * 4 + d];
            let hard = blockedHard(s, to), blocked = hard;
            if (!blocked) {
                const o = occ[to];
                if (o !== -1) {
                    if (kind === 2 && o >= 0 && o < PL && (s.boxes[o] & 7) === 2) { // deux petits cartons : la fusion
                        s.boxes[o] = (to << 3) | 0; occ[pos] = -1; s.boxes[b] = -1; info.merged = to; info.slid = slid;
                        return 2;
                    }
                    blocked = true;
                } else if (kind >= 3 && S.goal[to] && !olderShelved(s, kind)) blocked = true;
            }
            if (blocked) {
                if (!slid) return 0;
                if (kind === 1 && S.ice[pos] && hard) { info.broke = pos; return -1; }
                break;
            }
            occ[pos] = -1; occ[to] = b; pos = to; slid++;
            s.boxes[b] = (pos << 3) | kind;
            if (kind === 1 && slid > FRAGILE_MAX) { info.broke = pos; return -1; }
            if (!S.ice[pos]) break;
        }
        info.slid = slid;
        return 1;
    }
    /** faire tourner le tourniquet dont un bras est en case a, poussé vers d → true si fait */
    function rotate(s, occ, a, d) {
        const S = s.S;
        for (let q = 0; q < S.pivots.length; q++) {
            const c = S.pivots[q], m = (s.arms >> (q * 4)) & 15;
            for (let k = 0; k < 4; k++) {
                if (!(m & (1 << k)) || S.nbr[c * 4 + CW[k]] !== a) continue;
                const k2 = CW_OF[d], delta = (k2 - k + 4) % 4;
                if (delta !== 1 && delta !== 3) return false; // on pousse un bras dans son axe : rien
                let nm = 0; const cells = [];
                for (let j = 0; j < 4; j++) {
                    if (!(m & (1 << j))) continue;
                    const j2 = (j + delta) % 4, dest = S.nbr[c * 4 + CW[j2]], diag = S.nbr[S.nbr[c * 4 + CW[j]] * 4 + CW[j2]];
                    if (blockedHard(s, diag) || occ[diag] !== -1) return false;
                    if (blockedHard(s, dest) || (occ[dest] !== -1 && !(occ[dest] === ARM && (m & (1 << j2))))) return false;
                    nm |= 1 << j2; cells.push(S.nbr[c * 4 + CW[j]]);
                }
                for (const x of cells) occ[x] = -1;
                for (let j = 0; j < 4; j++) if (nm & (1 << j)) occ[S.nbr[c * 4 + CW[j]]] = ARM;
                s.arms = (s.arms & ~(15 << (q * 4))) | (nm << (q * 4));
                return true;
            }
        }
        return false;
    }
    /** un acteur (code PL ou RF) fait un pas vers d → 0 refusé, 1 marché, 2 poussé, 3 tourné, -1 perdu ; info rempli */
    function actorStep(s, occ, code, d, info) {
        const S = s.S, at = code === PL ? s.p : s.r, t = S.nbr[at * 4 + d];
        if (t < 0 || S.wall[t] || S.pivot[t] >= 0) return 0;
        const o = occ[t];
        let res = 1;
        if (o === GD) { info.caught = t; return -1; }
        if (o === PL || o === RF) return 0;
        if (o === ARM) { if (!rotate(s, occ, t, d)) return 0; if (occ[t] !== -1) return 0; res = 3; }
        else if (o >= 0) {
            const r = pushBox(s, occ, o, t, d, info);
            if (r === 0) return 0;
            if (r === -1) return -1;
            if (r === 2) { s.boxes = s.boxes.filter(v => v >= 0); occ.set(occOf(s)); info.merges = (info.merges || 0) + 1; }
            res = 2;
        }
        occ[at] = -1; occ[t] = code;
        if (code === PL) s.p = t; else s.r = t;
        return res;
    }
    /**
     * le pas suivant (sans toucher à s0) → null si refusé ; sinon {s, pushed, rot, lost: '' | 'casse' | 'gardien' | 'eau', won, info}
     */
    function next(s0, a) {
        const d = DL.indexOf(a); if (d < 0) return null;
        const s = copy(s0), S = s.S, occ = occOf(s), info = {};
        const r1 = actorStep(s, occ, PL, d, info);
        if (r1 === 0) return null;
        const out = {s, pushed: r1 === 2, rot: r1 === 3, lost: '', won: false, info, rpushed: false};
        if (r1 === -1) { out.lost = info.caught !== undefined ? 'gardien' : 'casse'; return out; }
        if (s.r >= 0) { // le reflet : le même pas, en miroir (gauche ↔ droite) ; s'il est bloqué, il reste
            const i2 = {};
            const r2 = actorStep(s, occ, RF, MIRROR[d], i2);
            if (r2 === -1) { out.lost = i2.caught !== undefined ? 'gardien' : 'casse'; return out; }
            if (r2 === 2) out.rpushed = true;
            if (r2 === 3) out.rot = true;
            info.r = r2;
        }
        if (S.belts) { // les tapis : les cartons (en chaîne), puis l'archiviste, puis le reflet, avancent d'une case si elle est libre
            const moved = new Set(); let ch = true;
            info.carried = 0;
            while (ch) {
                ch = false;
                for (let b = 0; b < s.boxes.length; b++) {
                    if (moved.has(b)) continue;
                    const v = s.boxes[b], i = v >> 3, k = v & 7, bd = S.belt[i]; if (bd < 0) continue;
                    const to = S.nbr[i * 4 + bd];
                    if (blockedHard(s, to) || occ[to] !== -1) continue;
                    if (k >= 3 && S.goal[to] && !olderShelved(s, k)) continue;
                    occ[i] = -1; occ[to] = b; s.boxes[b] = (to << 3) | k; moved.add(b); ch = true; info.carried++;
                }
            }
            for (const code of [PL, RF]) {
                const i = code === PL ? s.p : s.r; if (i < 0 || S.belt[i] < 0) continue;
                const to = S.nbr[i * 4 + S.belt[i]];
                if (blockedHard(s, to) || occ[to] !== -1) continue;
                occ[i] = -1; occ[to] = code; if (code === PL) s.p = to; else s.r = to;
            }
        }
        if (S.route.length) { // le gardien avance d'une case sur sa ronde ; un carton ou un bras devant lui : il attend
            const g2 = (s.g + 1) % S.route.length, np = S.route[g2], o = occ[np];
            if (o === PL || o === RF) { out.lost = 'gardien'; s.g = g2; return out; }
            if (o === -1) { occ[S.route[s.g]] = -1; occ[np] = GD; s.g = g2; } else info.wait = true;
        }
        if (S.eau > 0 && s.t < S.eau) { // la fuite : un coup de plus ; au coup « eau », la zone est inondée
            s.t++;
            if (s.t === S.eau) for (const v of s.boxes) if (S.water[v >> 3]) { out.lost = 'eau'; return out; }
        }
        s.boxes.sort((x, y) => x - y);
        s.moves++; if (out.pushed || out.rpushed || out.rot) s.pushes++; if (out.rot) s.rots = (s.rots || 0) + 1;
        out.won = won(s);
        return out;
    }
    function won(s) {
        const S = s.S; if (!S.goals.length) return false;
        const on = new Set(); for (const v of s.boxes) if ((v & 7) !== 2) on.add(v >> 3);
        for (const g of S.goals) if (!on.has(g)) return false;
        return true;
    }
    const keyOf = s => `${s.p},${s.r}|${s.boxes.join(',')}|${s.arms}|${s.g}|${s.t}`;

    /* ─── les cases mortes (pas avec les tapis : ils déplacent les cartons) ─── */
    function liveCells(S) {
        const live = new Uint8Array(S.n); S.goals.forEach(g => { live[g] = 1; });
        const ok = i => i >= 0 && !S.wall[i] && S.pivot[i] < 0;
        let ch = true;
        while (ch) {
            ch = false;
            for (let x = 0; x < S.n; x++) {
                if (live[x] || !ok(x)) continue;
                for (let d = 0; d < 4 && !live[x]; d++) {
                    if (!ok(S.nbr[x * 4 + (d ^ 1)])) continue;
                    let pos = x, g = 0;
                    for (;;) { const to = S.nbr[pos * 4 + d]; if (!ok(to)) break; pos = to; if (live[pos]) { live[x] = 1; ch = true; break; } if (!S.ice[pos] || ++g > 40) break; }
                }
            }
        }
        return live;
    }
    function lost(s, live) {
        if (!live || s.S.belts) return false;
        let have = 0, small = 0;
        for (const v of s.boxes) { const k = v & 7; if (!live[v >> 3]) continue; if (k === 2) small++; else have++; } // un dossier sur une case morte ne sert plus : il n'en sortira pas, et une fusion là donnerait un carton perdu
        return have + (small >> 1) < s.S.goals.length;
    }

    /* ─── le résolveur ─── */
    /** la zone de marche de l'archiviste (niveaux sans temps : ni tapis, ni gardien, ni fuite, ni reflet) */
    function zone(s, occ) {
        const S = s.S, from = new Int16Array(S.n).fill(-2), dir = new Int8Array(S.n), cells = [s.p];
        from[s.p] = -1;
        for (let k = 0; k < cells.length; k++) {
            const i = cells[k];
            for (let d = 0; d < 4; d++) { const t = S.nbr[i * 4 + d]; if (t < 0 || S.wall[t] || S.pivot[t] >= 0 || occ[t] !== -1 && occ[t] !== PL || from[t] !== -2) continue; from[t] = i; dir[t] = d; cells.push(t); }
        }
        return {cells, from, dir};
    }
    const pathIn = (z, to) => { if (z.from[to] === -2) return null; const o = []; let x = to; while (z.from[x] >= 0) { o.push(DL[z.dir[x]]); x = z.from[x]; } return o.reverse().join(''); };
    /**
     * search(s0, {max, ms}) → {path, full, n}. Sans temps : BFS sur les poussées (l'archiviste remplacé par sa zone) ;
     * avec tapis, gardien, fuite ou reflet : BFS sur les pas (l'état contient le rang du gardien et le compteur de la fuite).
     */
    function search(s0, {max = 300000, ms = 0, moves = false} = {}) {
        const S = s0.S, live = S.belts ? null : liveCells(S), until = ms ? Date.now() + ms : 0;
        if (won(s0)) return {path: '', full: true, n: 1};
        if (lost(s0, live)) return {path: null, full: true, n: 1};
        if (S.dynamic || moves) {
            const seen = new Map([[keyOf(s0), null]]); let q = [s0], k = 0, n = 0;
            while (k < q.length) {
                const st = q[k++];
                if (until && (++n & 255) === 0 && Date.now() > until) return {path: null, full: false, n: seen.size};
                const sk = keyOf(st);
                for (const a of DL) {
                    const r = next(st, a); if (!r || r.lost) continue;
                    const nk = keyOf(r.s); if (seen.has(nk)) continue;
                    if ((r.pushed || r.rpushed) && lost(r.s, live)) continue;
                    seen.set(nk, [sk, a]);
                    if (r.won) { const o = []; let x = nk; while (seen.get(x)) { o.push(seen.get(x)[1]); x = seen.get(x)[0]; } return {path: o.reverse().join(''), full: true, n: seen.size}; }
                    q.push(r.s);
                    if (seen.size >= max) return {path: null, full: false, n: seen.size};
                }
                if (k > 50000) { q = q.slice(k); k = 0; }
            }
            return {path: null, full: true, n: seen.size};
        }
        // sans temps : par poussées
        const norm = st => { const z = zone(st, occOf(st)); let m = st.p; for (const c of z.cells) if (c < m) m = c; return {z, key: `${m}|${st.boxes.join(',')}|${st.arms}`}; };
        const n0 = norm(s0), seen = new Map([[n0.key, null]]);
        let q = [[s0, n0.key, n0.z]], k = 0, n = 0;
        while (k < q.length) {
            const [st, sk, z] = q[k++];
            if (until && (++n & 63) === 0 && Date.now() > until) return {path: null, full: false, n: seen.size};
            const occ = occOf(st);
            for (const i of z.cells) for (let d = 0; d < 4; d++) {
                const t = S.nbr[i * 4 + d]; if (t < 0 || occ[t] === -1 || occ[t] === PL) continue;
                const at = {...st, p: i}, r = next(at, DL[d]); if (!r || r.lost) continue;
                if (r.pushed && lost(r.s, live)) continue;
                const nn = norm(r.s); if (seen.has(nn.key)) continue;
                seen.set(nn.key, [sk, i, DL[d], st]);
                if (r.won) return {path: rebuild(seen, nn.key), full: true, n: seen.size};
                q.push([r.s, nn.key, nn.z]);
                if (seen.size >= max) return {path: null, full: false, n: seen.size};
            }
            if (k > 20000) { q = q.slice(k); k = 0; }
        }
        return {path: null, full: true, n: seen.size};
    }
    function rebuild(seen, key) {
        const chain = []; let x = seen.get(key), kk = key;
        while (x) { chain.push(x); kk = x[0]; x = seen.get(kk); }
        chain.reverse();
        let out = '';
        for (const [, i, a, st] of chain) { const z = zone(st, occOf(st)); out += (pathIn(z, i) || '') + a; }
        return out;
    }
    const unpack = t => String(t || '').replace(/(\d+)([udlr])/g, (_, k, d) => d.repeat(Number(k)));
    const pack = t => String(t || '').replace(/([udlr])\1+/g, m => `${m.length}${m[0]}`);
    /** rejouer → {ok, won, lost, s} */
    function replay(s0, path) {
        let s = s0;
        for (const a of unpack(path)) { const r = next(s, a); if (!r) return {ok: false, s}; s = r.s; if (r.lost) return {ok: true, lost: r.lost, s}; }
        return {ok: true, won: won(s), s};
    }
    /** forme canonique (8 symétries) pour écarter les doublons */
    function canon(lv) {
        const T = rowsOf(lv.t), O = rowsOf(lv.o || ''), h = T.length, w = Math.max(...T.map(r => r.length));
        const at = (A, r, c) => (A[r] || '')[c] || ' ';
        const outs = [];
        for (let k = 0; k < 8; k++) {
            const rot = k & 3, flip = k >> 2, H = rot & 1 ? w : h, W = rot & 1 ? h : w; let s = '';
            for (let r = 0; r < H; r++) { for (let c = 0; c < W; c++) { const cc = flip ? W - 1 - c : c; let y, x; if (rot === 0) { y = r; x = cc; } else if (rot === 1) { y = h - 1 - cc; x = r; } else if (rot === 2) { y = h - 1 - r; x = w - 1 - cc; } else { y = cc; x = w - 1 - r; } let t = at(T, y, x); if ('HBGD'.includes(t)) t = '*'; s += t + at(O, y, x); } s += '|'; }
            outs.push(`${H}x${W}:${s}`);
        }
        return outs.sort()[0] + `/${lv.eau || 0}/${lv.ronde ? lv.ronde.length : 0}`;
    }


    /* ─────────── pour l'écran ─────────── */
    const FORMAT = 1;
    const MECHS = ['chrono', 'fusion', 'tapis', 'tourniquet', 'fragile', 'fuite', 'gardien', 'reflet'];
    /** la partie sans le décor (pour la garder en JSON), et l'inverse */
    const dyn = s => ({p: s.p, r: s.r, boxes: s.boxes.slice(), arms: s.arms, g: s.g, t: s.t, moves: s.moves || 0, pushes: s.pushes || 0, rots: s.rots || 0});
    const withS = (d, S) => ({...d, boxes: d.boxes.slice(), S});
    /** jouer un pas → {moved, s (le nouvel état), pushed, rot, lost: '' | 'casse' | 'gardien' | 'eau', won, info} ; refusé : {moved: false} */
    function move(s, a) { const r = next(s, a); if (!r) return {moved: false}; return {moved: true, ...r}; }
    /** l'année du carton daté le plus ancien pas encore rangé (0 : tous rangés, ou pas de carton daté) */
    function oldestLeft(s) { let k = 99; for (const v of s.boxes) { const x = v & 7; if (x >= 3 && !s.S.goal[v >> 3] && x < k) k = x; } return k === 99 ? 0 : Number(s.S.ans[k - 3]) || 0; }
    const countKind = (s, k) => s.boxes.filter(v => (v & 7) === k).length;
    /** les étagères remplies (un carton, pas un petit dossier) */
    function filled(s) { const on = new Set(); for (const v of s.boxes) if ((v & 7) !== 2) on.add(v >> 3); return s.S.goals.filter(g => on.has(g)).length; }

    /* ─────────── le conseil ─────────── */
    const trails = new Map();
    /** les états de la solution gardée d'un niveau : Map(clé → rang), et les pas */
    function trail(lv) {
        if (!lv || !lv.sol) return null;
        const id = lv.id || lv.t + lv.o;
        if (trails.has(id)) return trails.get(id);
        const steps = unpack(lv.sol); let s = parse(lv); const full = new Map(); let ok = true;
        for (let j = 0; j <= steps.length; j++) {
            const k = keyOf(s); if (!full.has(k)) full.set(k, j);
            if (j < steps.length) { const r = next(s, steps[j]); if (!r || r.lost) { ok = false; break; } s = r.s; }
        }
        const out = ok && won(s) ? {full, steps} : null;
        trails.set(id, out); return out;
    }
    /**
     * le conseil → {a: le prochain pas, from: 'trail' | 'search'}, {a: ''} si gagné, {none: true} s'il n'y a plus de solution d'ici
     * (c'est sûr), {unknown: true} si on n'a pas trouvé à temps.
     * 1) l'état est sur la solution gardée : son pas suivant ; 2) sinon un résolveur borné (≈ 150 000 états ou 700 ms).
     */
    function hint(s, lv, {max = 150000, ms = 700} = {}) {
        if (won(s)) return {a: ''};
        const tr = trail(lv);
        if (tr) { const j = tr.full.get(keyOf(s)); if (j !== undefined && j < tr.steps.length) return {a: tr.steps[j], from: 'trail'}; }
        const r = search(s, {max, ms});
        if (r.path) return {a: r.path[0], from: 'search'};
        return r.full ? {none: true} : {unknown: true};
    }
    /** le chemin de l'archiviste jusqu'à une case sans rien pousser ni faire tourner (salles sans temps seulement : ailleurs, chaque pas compte) */
    function walk(s, to) { if (s.S.dynamic) return null; return pathIn(zone(s, occOf(s)), to); }

    const API = {FORMAT, MECHS, DL, KIND, KCH, FRAGILE_MAX, parse, next, move, won, search, replay, pack, unpack, keyOf, canon, liveCells, occOf, guardAt, flooded,
        dyn, withS, oldestLeft, countKind, filled, trail, hint, walk};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_CARTONS3 = API;
})(typeof window !== 'undefined' ? window : globalThis);
