/* LCNDA — 💞 Relie les couples : le moteur, sans écran (testé dans Node : tests/test-jeux-logique-petits.js ; écran : app-jeu-couples.js).
 * Une grille L × H ; chaque couple a ses deux bouts (les deux époux). On relie chaque époux à son époux par un chemin de cases voisines
 * (haut, bas, gauche, droite), sans croiser ni toucher un autre chemin ; avec la règle « toute la grille », chaque case sert à un chemin.
 * Le générateur : un pavage de la grille en chemins qui ne se touchent pas eux-mêmes (on soude au hasard deux chemins par leurs bouts),
 * puis un solveur compte les solutions (programmation dynamique ligne par ligne, « frontière » : les liens qui descendent de la ligne
 * du dessus) ; on ne garde que les grilles à une seule solution. Aucune donnée de l'arbre ici : l'écran met les couples sur les bouts.
 * La partie : {w, h, k (nombre de couples), ends: [numéro du couple ou −1], sol: [numéro du couple par case], solPaths: [[cases de a à b]],
 *              paths: [[cases]] (ce que le joueur a tracé, en partant d'un bout), fill: true|false (toute la grille à remplir)}
 * window.LCNDA_COUPLES = {SIZES, LEVELS, create, count, fill, owner, drag, clear, hint, won, linked, progress, neighbors, couplesOf}
 */
(function (root) {
    'use strict';
    const shuffle = (a, R) => { const x = a.slice(); for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
    const SIZES = [5, 6, 7, 8, 9, 10, 12];
    // moins de couples = chemins plus longs = plus dur
    const LEVELS = {facile: 1.15, moyen: 1, difficile: 0.85};
    const neighbors = (w, h, i) => { const r = Math.floor(i / w), c = i % w, o = []; if (r > 0) o.push(i - w); if (c < w - 1) o.push(i + 1); if (r < h - 1) o.push(i + w); if (c > 0) o.push(i - 1); return o; };
    const adj = (w, a, b) => (Math.abs(a - b) === w) || (Math.abs(a - b) === 1 && Math.floor(a / w) === Math.floor(b / w));

    /* ═════ Le pavage au hasard ═════ */
    /** des chemins qui couvrent toute la grille ; strict : un chemin ne touche jamais ses propres cases (sauf ses voisines dans le chemin) */
    function fill(w, h, R, target) {
        const N = w * h; let paths = [...Array(N).keys()].map(i => [i]);
        const own = Array(N).fill(0).map((_, i) => i);
        const touches = (P, Q) => { // P se termine par a, Q commence par b, a voisin de b : le chemin soudé se touche-t-il ailleurs ?
            const q = new Set(Q), a = P[P.length - 1], b = Q[0];
            for (const x of P) for (const y of neighbors(w, h, x)) if (q.has(y) && !(x === a && y === b)) return true;
            return false;
        };
        const merge = (strict, maxLen) => {
            const opts = [];
            paths.forEach((P, pi) => { if (!P) return; const endsP = P.length === 1 ? [P[0]] : [P[0], P[P.length - 1]];
                endsP.forEach(a => neighbors(w, h, a).forEach(b => { const qi = own[b]; if (qi <= pi || !paths[qi]) return; const Q = paths[qi]; if (Q.length > 1 && b !== Q[0] && b !== Q[Q.length - 1]) return; if (P.length + Q.length > maxLen) return; opts.push([pi, a, qi, b]); })); });
            for (const [pi, a, qi, b] of shuffle(opts, R)) {
                let P = paths[pi], Q = paths[qi]; if (!P || !Q) continue;
                if (P[P.length - 1] !== a) P = P.slice().reverse(); if (Q[0] !== b) Q = Q.slice().reverse();
                if (strict && touches(P, Q)) continue;
                const M = P.concat(Q); paths[pi] = M; paths[qi] = null; M.forEach(x => { own[x] = pi; });
                return true;
            }
            return false;
        };
        const alive = () => paths.filter(Boolean).length, maxLen = Math.max(4, Math.ceil(N / Math.max(2, target) * 2.2));
        while (alive() > target && merge(true, maxLen)) { /* on soude */ }
        // les chemins trop courts (une ou deux cases) : soudés quand même, en dernier recours
        for (let k = 0; k < N && paths.some(p => p && p.length < 3); k++) {
            const pi = paths.findIndex(p => p && p.length < 3), P = paths[pi]; let done = false;
            for (const a of [P[0], P[P.length - 1]]) { for (const b of shuffle(neighbors(w, h, a), R)) { const qi = own[b], Q = paths[qi]; if (qi === pi || !Q || (b !== Q[0] && b !== Q[Q.length - 1])) continue; const A = P[P.length - 1] === a ? P : P.slice().reverse(), B = Q[0] === b ? Q : Q.slice().reverse(); const M = A.concat(B); paths[pi] = M; paths[qi] = null; M.forEach(x => { own[x] = pi; }); done = true; break; } if (done) break; }
            // sinon : on coupe un chemin voisin à la case touchée, et le petit chemin se soude au premier morceau
            if (!done) for (const a of [P[0], P[P.length - 1]]) {
                for (const b of shuffle(neighbors(w, h, a), R)) {
                    const qi = own[b], Q = paths[qi]; if (qi === pi || !Q) continue;
                    const at = Q.indexOf(b), Q1 = Q.slice(0, at + 1), Q2 = Q.slice(at + 1); if (Q2.length < 3 || Q1.length < 1) continue;
                    const A = P[0] === a ? P : P.slice().reverse(), M = Q1.concat(A);
                    paths[qi] = M; paths[pi] = Q2; M.forEach(x => { own[x] = qi; }); Q2.forEach(x => { own[x] = pi; }); done = true; break;
                }
                if (done) break;
            }
            if (!done) return null;
        }
        return paths.filter(Boolean);
    }

    /* ═════ Compter les solutions (jusqu'à 2) ═════
     * ends : [couple ou −1] ; chaque case non-bout a 2 liens, chaque bout 1 lien ; pas de boucle ; deux bouts de couples différents jamais reliés.
     * L'état : les étiquettes des liens qui descendent (une par colonne) + celle du lien qui va à droite. Étiquette 0 = pas de lien ;
     * 1…k = un morceau qui part du bout du couple ; k + 1… = un morceau « sans couple » (ses deux bouts sont ouverts, même étiquette). */
    function count(w, h, ends, k, {limit = 2, maxStates = 60000, ref = null} = {}) {
        // ref : les liens d'une solution connue (Set de « i-j », i < j) ; on suit alors si la solution en cours en diffère déjà (drapeau),
        // et chaque état garde un parent : on peut redonner une AUTRE solution (alt : ses liens)
        const N = w * h, z = Array(w + 1).fill(0); let layer = new Map([[z.join(',') + '|0', {st: z, n: 1, f: 0, par: null, dec: null}]]);
        const norm = st => { const map = new Map(); let next = k + 1; return st.map(x => { if (x <= k) return x; if (!map.has(x)) map.set(x, next++); return map.get(x); }); };
        for (let i = 0; i < N; i++) {
            const r = Math.floor(i / w), c = i % w, e = ends[i], deg = e >= 0 ? 1 : 2, canR = c < w - 1, canD = r < h - 1, nextL = new Map();
            const refR = ref ? ref.has(`${i}-${i + 1}`) : false, refD = ref ? ref.has(`${i}-${i + w}`) : false;
            const push = (st, n, from, dR, dD) => {
                const f = ref ? (from.f || (dR !== refR || dD !== refD) ? 1 : 0) : 0;
                const s2 = norm(st), key = s2.join(',') + '|' + f; const o = nextL.get(key);
                if (o) o.n = Math.min(limit, o.n + n); else nextL.set(key, {st: s2, n, f, par: ref ? from : null, dec: ref ? [dR, dD] : null});
            };
            for (const cur of layer.values()) {
                const {st, n} = cur, up = st[c], left = st[w], ins = [left, up].filter(Boolean), out = deg - ins.length;
                if (out < 0) continue;
                const base = st.slice(); base[c] = 0; base[w] = 0;
                const relabel = (from, to) => { for (let j = 0; j <= w; j++) if (base[j] === from) base[j] = to; };
                let lab = 0; // l'étiquette qui continue vers les liens sortants (s'il y en a)
                if (e >= 0) {
                    if (ins.length === 1) { const L = ins[0]; if (L <= k) { if (L !== e + 1) continue; } else relabel(L, e + 1); }
                    else lab = e + 1;
                } else if (ins.length === 2) {
                    const [a, b] = ins;
                    if (a <= k && b <= k) { if (a !== b) continue; }
                    else if (a <= k) relabel(b, a); else if (b <= k) relabel(a, b);
                    else { if (a === b) continue; relabel(b, a); }
                } else if (ins.length === 1) lab = ins[0];
                if (out === 0) { push(base, n, cur, false, false); continue; }
                if (out === 1) {
                    if (canR) { const s = base.slice(); s[w] = lab; push(s, n, cur, true, false); }
                    if (canD) { const s = base.slice(); s[c] = lab; push(s, n, cur, false, true); }
                    continue;
                }
                if (canR && canD) { const s = base.slice(), t = 1000 + i; s[w] = t; s[c] = t; push(s, n, cur, true, true); } // un nouveau morceau sans couple
            }
            if (nextL.size > maxStates) return {count: -1, cut: true, alt: null};
            layer = nextL;
        }
        let total = 0, alt = null;
        for (const cur of layer.values()) if (cur.st.every(x => x === 0)) {
            total += cur.n;
            if (ref && cur.f && !alt) { alt = new Set(); let x = cur; for (let i = N - 1; i >= 0; i--) { const [dR, dD] = x.dec; if (dR) alt.add(`${i}-${i + 1}`); if (dD) alt.add(`${i}-${i + w}`); x = x.par; } }
        }
        return {count: Math.min(limit, total), cut: false, alt};
    }
    const edgesOf = paths => { const e = new Set(); paths.forEach(p => { for (let j = 1; j < p.length; j++) { const a = Math.min(p[j - 1], p[j]), b = Math.max(p[j - 1], p[j]); e.add(`${a}-${b}`); } }); return e; };

    /** une grille à une seule solution : {w, h, k, ends, sol, solPaths}. Quand une autre solution existe, on coupe en deux un chemin
     *  là où l'autre solution n'a pas le même lien : les deux nouvelles cases deviennent un nouveau couple, et l'autre solution ne marche plus. */
    function create(w, h, level, R, {tries = 40} = {}) {
        w = Math.max(4, Math.min(15, Number(w) || 7)); h = Math.max(4, Math.min(15, Number(h) || w));
        const f = LEVELS[level] || 1, target = Math.max(3, Math.round(Math.sqrt(w * h) * f)), maxK = Math.round(target * 2.2) + 2;
        let best = null;
        for (let t = 0; t < tries && !best; t++) {
            let paths = fill(w, h, R, target); if (!paths) continue;
            for (let fix = 0; fix < 60 && paths.length <= maxK; fix++) {
                const ends = Array(w * h).fill(-1); paths.forEach((p, k) => { ends[p[0]] = k; ends[p[p.length - 1]] = k; });
                const ref = edgesOf(paths), r = count(w, h, ends, paths.length, {ref});
                if (r.cut) break;
                if (r.count === 1) { const sol = Array(w * h).fill(-1); paths.forEach((p, k) => p.forEach(x => { sol[x] = k; })); best = {w, h, k: paths.length, level: level in LEVELS ? level : 'moyen', ends, sol, solPaths: paths}; break; }
                if (!r.alt) break;
                // les liens de la solution qui manquent à l'autre : on coupe là où les deux morceaux gardent au moins 2 cases (3 si possible)
                const cuts = [];
                paths.forEach((p, k) => { for (let j = 1; j < p.length; j++) { const a = Math.min(p[j - 1], p[j]), b = Math.max(p[j - 1], p[j]); if (!r.alt.has(`${a}-${b}`) && j >= 2 && p.length - j >= 2) cuts.push([k, j, Math.min(j, p.length - j)]); } });
                if (!cuts.length) break;
                const good = cuts.filter(x => x[2] >= 3), pick = (good.length ? good : cuts)[Math.floor(R() * (good.length ? good : cuts).length)];
                const p = paths[pick[0]]; paths = paths.slice(); paths[pick[0]] = p.slice(0, pick[1]); paths.push(p.slice(pick[1]));
            }
        }
        if (!best) throw new Error('relie les couples : pas de grille');
        return {...best, paths: best.solPaths.map(() => []), fill: true};
    }

    /* ═════ Jouer ═════ */
    /** à qui est une case : {k, at} (le couple, la place dans son chemin) ou null */
    function owner(s, i) { for (let k = 0; k < s.k; k++) { const at = s.paths[k].indexOf(i); if (at >= 0) return {k, at}; } return null; }
    /** un chemin relie-t-il ses deux bouts ? */
    const linked = (s, k) => { const p = s.paths[k]; if (p.length < 2) return false; const a = p[0], b = p[p.length - 1]; return a !== b && s.ends[a] === k && s.ends[b] === k; };
    /** effacer un chemin */
    function clear(s, k) { s.paths[k] = []; }
    /** couper le chemin d'un autre couple à cette case (la case et la suite sont libérées) */
    function cutAt(s, i, except) { const o = owner(s, i); if (!o || o.k === except) return; s.paths[o.k] = s.paths[o.k].slice(0, o.at); if (s.paths[o.k].length === 1 && s.ends[s.paths[o.k][0]] === o.k) s.paths[o.k] = []; }
    /**
     * Le doigt passe de case en case. start(i) : on pose le doigt (sur un bout : on repart de lui ; sur un chemin : on le reprend à cette case) → k ou −1 ;
     * step(k, i) : la case voisine suivante (en arrière : on raccourcit ; sur un autre chemin : il est coupé ; sur le bon bout : relié) → true si accepté.
     */
    const drag = {
        start(s, i) {
            if (s.ends[i] >= 0) { const k = s.ends[i]; s.paths[k] = [i]; return k; }
            const o = owner(s, i); if (!o) return -1;
            s.paths[o.k] = s.paths[o.k].slice(0, o.at + 1); return o.k;
        },
        step(s, k, i) {
            const p = s.paths[k]; if (k < 0 || !p.length) return false;
            const last = p[p.length - 1]; if (i === last) return false;
            if (p.length >= 2 && p[p.length - 2] === i) { p.pop(); return true; }
            const at = p.indexOf(i); if (at >= 0) { s.paths[k] = p.slice(0, at + 1); return true; }
            if (!adj(s.w, last, i)) return false;
            if (linked(s, k)) return false; // déjà relié : on ne dépasse pas l'époux
            if (s.ends[i] >= 0 && (s.ends[i] !== k || i === p[0])) return false; // le bout d'un autre couple : interdit
            cutAt(s, i, k); p.push(i); return true;
        },
    };
    /** les couples reliés, les cases remplies */
    function progress(s) { let done = 0, used = 0; for (let k = 0; k < s.k; k++) { if (linked(s, k)) done++; used += s.paths[k].length; } return {done, used, total: s.w * s.h}; }
    const won = s => { const p = progress(s); return p.done === s.k && (!s.fill || p.used === p.total); };
    /** un conseil : un couple pas encore relié comme dans la solution reçoit son chemin (les chemins qu'il traverse sont coupés) */
    function hint(s) {
        const same = k => { const p = s.paths[k], q = s.solPaths[k]; return p.length === q.length && (p.every((x, j) => x === q[j]) || p.every((x, j) => x === q[q.length - 1 - j])); };
        const ks = [...Array(s.k).keys()].filter(k => !same(k)); if (!ks.length) return null;
        // d'abord un couple mal relié, sinon le plus court
        const k = ks.find(x => linked(s, x)) ?? ks.sort((a, b) => s.solPaths[a].length - s.solPaths[b].length)[0];
        s.paths[k] = [];
        s.solPaths[k].forEach(i => cutAt(s, i, k));
        s.paths[k] = s.solPaths[k].slice();
        return {k};
    }
    /** les couples de l'arbre : people = les personnes jouables (LCNDA_JEUX_LOGIQUE.pool : jamais un vivant, une fiche confidentielle
     *  ni une fiche « respect ») ; families = [{a, b}] ; un couple n'est pris que si les deux époux sont jouables, et une seule fois */
    function couplesOf(people, families) {
        const by = new Map((people || []).filter(p => p && !p.living && !p.priv && !p.mem && (p.first || p.last)).map(p => [p.id, p])), seen = new Set(), out = [];
        (families || []).forEach(f => {
            const a = by.get(f?.a), b = by.get(f?.b); if (!a || !b || a.id === b.id) return;
            const key = [a.id, b.id].sort((x, y) => x - y).join('-'); if (seen.has(key)) return; seen.add(key);
            out.push([a, b]);
        });
        return out;
    }
    const API = {SIZES, LEVELS, neighbors, adj, fill, count, create, owner, linked, clear, drag, progress, won, hint, couplesOf};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_COUPLES = API;
})(typeof window !== 'undefined' ? window : globalThis);
