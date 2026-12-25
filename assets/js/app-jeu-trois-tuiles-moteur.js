/* LCNDA — 🀄 Le jeu des trois tuiles : le moteur (sans écran). Testé dans Node (tests/test-jeu-trois-tuiles.js).
 * Un tas de tuiles sur plusieurs étages. On prend une tuile « libre » (aucune tuile d’un étage plus haut ne la recouvre) :
 * elle va dans la barre, rangée à côté de ses pareilles ; trois pareilles dans la barre s’effacent. Barre pleine = perdu ;
 * tas vidé (et barre vide) = gagné.
 * Positions en demi-tuiles : une tuile en (x, y, z) couvre x…x+2 et y…y+2 ; l’étage z est décalé d’une demi-tuile quand z est impair.
 * 🛡 La partie est TOUJOURS faisable : on la construit à l’envers. On tire d’abord un ordre de prises possible (chaque tuile est libre
 * quand vient son tour), puis on donne les dessins à cet ordre par groupes de trois, en veillant à ce que la barre, en suivant
 * cet ordre, ne soit jamais pleine (au plus « cases − 1 » tuiles après chaque prise). Cet ordre est gardé (plan) : il sert au 💡.
 * 🔀 Mélanger refait la même construction sur ce qui reste (en tenant compte de la barre) ; si c’est impossible, il le dit.
 * API (window.LCNDA_TROIS_TUILES ou require) : rng, SHAPES, OBJECTS, positions, create, isFree, freeList, take, undo, planOK, solve,
 * hint, reshuffle, replay, level, LEVELS, stars, daySeed, dailyOpts, faces, left.
 */
(function (root) {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    /** un hasard qui redonne toujours la même suite pour la même graine (texte) */
    function rng(seed) {
        let h = 1779033703 ^ String(seed).length;
        for (const ch of String(seed)) { h = Math.imul(h ^ ch.codePointAt(0), 3432918353); h = (h << 13) | (h >>> 19); }
        let a = (() => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; })();
        return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const shuffle = (a, rand) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const clamp = (v, a, b, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };

    /** des objets d’autrefois (dessins génériques, sans marque) : [emoji, nom] */
    const OBJECTS = [['🕰', 'Horloge'], ['🗝', 'Clé'], ['📜', 'Parchemin'], ['✉️', 'Lettre'], ['🧵', 'Bobine'], ['⚓', 'Ancre'], ['🌾', 'Blé'], ['🎻', 'Violon'],
        ['🏠', 'Maison'], ['🐓', 'Coq'], ['🕯', 'Bougie'], ['🧺', 'Panier'], ['🪑', 'Chaise'], ['🧭', 'Boussole'], ['✒️', 'Plume'], ['📷', 'Appareil photo'],
        ['🔔', 'Cloche'], ['🍞', 'Pain'], ['🐎', 'Cheval'], ['🌹', SENS('Rose', 'rose')], ['⛵', 'Voilier'], ['🎩', 'Chapeau'], ['🚂', 'Locomotive'], ['🪡', 'Aiguille'],
        ['🧶', 'Pelote'], ['🪣', 'Seau'], ['🫖', 'Théière'], ['📻', 'Poste de radio'], ['🧸', 'Ours en peluche'], ['⌛', 'Sablier'], ['📯', 'Cor'], ['🪕', 'Banjo']];
    const MAX_KINDS = OBJECTS.length;
    const SHAPES = ['tas', 'pyramide', 'arbre', 'maison', 'coeur', 'famille'];

    /** le dessin de base (grille W × H de cases : vrai = une tuile au rez-de-chaussée) ; rows : largeurs par rangée (forme « famille ») */
    function mask(shape, W, H, rows) {
        const m = Array.from({length: H}, () => Array(W).fill(false));
        const band = (j, w) => { w = Math.max(1, Math.min(W, Math.round(w))); const a = Math.floor((W - w) / 2); for (let i = a; i < a + w; i++) m[j][i] = true; };
        if (shape === 'pyramide') for (let j = 0; j < H; j++) band(j, W * (j + 1) / H);
        else if (shape === 'arbre') { const crown = Math.max(1, H - Math.max(1, Math.round(H / 4))); for (let j = 0; j < H; j++) band(j, j < crown ? W * (j + 1) / crown : Math.max(1, W / 4)); }
        else if (shape === 'maison') { const roof = Math.max(1, Math.round(H / 3)); for (let j = 0; j < H; j++) band(j, j < roof ? W * (j + 1) / roof : W - (W > 4 ? 2 : 0)); }
        else if (shape === 'coeur') {
            for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
                const u = ((i + 0.5) / W - 0.5) * 2.5, v = (0.5 - (j + 0.5) / H) * 2.4 + 0.25, q = u * u + v * v - 1;
                m[j][i] = q * q * q - u * u * v * v * v <= 0;
            }
        } else if (shape === 'famille' && Array.isArray(rows) && rows.length) {
            const mx = Math.max(1, ...rows);
            for (let j = 0; j < H; j++) band(j, W * (Number(rows[Math.min(rows.length - 1, Math.floor(j * rows.length / H))]) || 1) / mx);
        } else for (let j = 0; j < H; j++) band(j, W);
        if (m.flat().filter(Boolean).length < 3) for (let j = 0; j < H; j++) band(j, W);
        return m;
    }

    /** les positions du tas : [{x, y, z}], un multiple de 3 (on retire les plus hautes en trop) */
    function positions({W = 6, H = 5, Z = 4, shape = 'tas', rows = null} = {}) {
        W = clamp(W, 2, 16, 6); H = clamp(H, 2, 14, 5); Z = clamp(Z, 1, 12, 4);
        const m = mask(shape, W, H, rows), out = [], inM = (i, j) => j >= 0 && j < H && i >= 0 && i < W && m[j][i];
        for (let z = 0; z < Z; z++) {
            const a = Math.floor(z / 2), b = Math.ceil(z / 2), o = z % 2; let n = 0;
            for (let j = a; j <= H - 1 - b; j++) for (let i = a; i <= W - 1 - b; i++) {
                if (!inM(i, j) || (o && (!inM(i + 1, j) || !inM(i, j + 1) || !inM(i + 1, j + 1)))) continue;
                out.push({x: 2 * i + o, y: 2 * j + o, z}); n++;
            }
            if (!n) break;
        }
        while (out.length % 3) out.pop();
        return out;
    }
    /** pour chaque tuile, les tuiles posées plus haut qui la recouvrent (above) et celles qu’elle recouvre (below) */
    function links(tiles) {
        const above = tiles.map(() => []), below = tiles.map(() => []);
        for (let i = 0; i < tiles.length; i++) for (let j = 0; j < tiles.length; j++) {
            const a = tiles[i], b = tiles[j];
            if (b.z > a.z && Math.abs(a.x - b.x) < 2 && Math.abs(a.y - b.y) < 2) { above[i].push(j); below[j].push(i); }
        }
        return {above, below};
    }
    const L = s => s._l || (Object.defineProperty(s, '_l', {value: links(s.tiles), enumerable: false}), s._l);
    const isFree = (s, i, alive = s.alive) => alive[i] && L(s).above[i].every(j => !alive[j]);
    const freeList = (s, alive = s.alive) => s.tiles.map((_, i) => i).filter(i => isFree(s, i, alive));
    const left = s => s.alive.filter(Boolean).length;

    /** un ordre de prises possible pour les tuiles « idx » (chacune libre quand vient son tour) ; on aime prendre en haut d’abord */
    function removalOrder(s, idx, rand) {
        const alive = s.tiles.map(() => false); idx.forEach(i => { alive[i] = true; });
        const {above, below} = L(s), cov = s.tiles.map((_, i) => above[i].filter(j => alive[j]).length);
        let free = idx.filter(i => cov[i] === 0); const order = [];
        while (free.length) {
            const zMax = Math.max(...free.map(i => s.tiles[i].z)), hi = rand() < 0.55 ? free.filter(i => s.tiles[i].z === zMax) : free;
            const pick = hi[Math.floor(rand() * hi.length)];
            free = free.filter(i => i !== pick); alive[pick] = false; order.push(pick);
            below[pick].forEach(k => { if (alive[k] && --cov[k] === 0) free.push(k); });
        }
        return order;
    }
    /**
     * donner les dessins à un ordre de prises, de sorte qu’en le suivant la barre ne dépasse jamais « cap » tuiles.
     * open : les groupes déjà commencés dans la barre [{f, n}] ; pool : les dessins des groupes à commencer (un par groupe de trois).
     * mix : l’envie de commencer un nouveau groupe plutôt que de finir les autres (plus haut = plus mêlé = plus dur).
     * Rend {f par tuile} ou null.
     */
    function assign(order, open, pool, cap, mix, rand) {
        open = open.map(g => ({...g})); pool = pool.slice();
        let occ = open.reduce((a, g) => a + g.n, 0); const faces = {};
        for (const idx of order) {
            const two = open.filter(g => g.n === 2), one = open.filter(g => g.n === 1);
            const canOpen = pool.length > 0 && occ + 1 <= cap && (occ + 1 < cap || two.length > 0);
            const canExt = one.length > 0 && occ + 1 <= cap, canClose = two.length > 0;
            let g;
            if (canOpen && (rand() < mix || (!canExt && !canClose))) { g = {f: pool.pop(), n: 1}; open.push(g); occ++; }
            else if (canExt && (!canClose || rand() < 0.45)) { g = one[Math.floor(rand() * one.length)]; g.n = 2; occ++; }
            else if (canClose) { g = two[Math.floor(rand() * two.length)]; g.n = 3; open.splice(open.indexOf(g), 1); occ -= 2; }
            else return null;
            faces[idx] = g.f;
        }
        return open.length || pool.length ? null : faces;
    }
    const DIFF = {facile: {cap: 3, mix: 0.25}, moyen: {cap: 5, mix: 0.5}, difficile: {cap: 99, mix: 0.8}};
    /**
     * une nouvelle partie. o : {N (cases de la barre), Z (étages), K (sortes), W, H (grille de base), shape, rows, diff, seed}
     * rend {N, K, tiles: [{x, y, z, f}], alive, bar: [indices], plan: [indices], over: null | 'win' | 'lose', taken}
     */
    function create(o = {}) {
        const N = clamp(o.N, 3, 20, 7), K = clamp(o.K, 3, MAX_KINDS, 10), rand = rng(o.seed == null ? Math.random() : o.seed);
        const pos = positions(o), s = {v: 1, N, tiles: pos.map(p => ({...p, f: -1})), alive: pos.map(() => true), bar: [], plan: [], over: null, taken: 0};
        const d = DIFF[o.diff] || (typeof o.mix === 'number' ? {cap: o.cap || 99, mix: o.mix} : DIFF.moyen), cap = Math.max(2, Math.min(N - 1, d.cap));
        const groups = pos.length / 3, kinds = Math.min(K, groups);
        for (let attempt = 0; attempt < 50; attempt++) {
            const order = removalOrder(s, s.tiles.map((_, i) => i), rand);
            const pool = shuffle(Array.from({length: groups}, (_, g) => g % kinds), rand);
            const faces = assign(order, [], pool, cap, d.mix, rand);
            if (!faces) continue;
            order.forEach(i => { s.tiles[i].f = faces[i]; });
            s.plan = order; s.K = kinds;
            return s;
        }
        throw new Error('partie impossible à construire');
    }
    /** la barre : insérer la tuile à côté de ses pareilles, effacer trois pareilles ; rend le dessin effacé ou null */
    function place(bar, i, f, faceOf) {
        let at = -1; bar.forEach((j, k) => { if (faceOf(j) === f) at = k; });
        if (at >= 0) bar.splice(at + 1, 0, i); else bar.push(i);
        if (bar.filter(j => faceOf(j) === f).length >= 3) { for (let k = bar.length - 1; k >= 0; k--) if (faceOf(bar[k]) === f) bar.splice(k, 1); return f; }
        return null;
    }
    /** prendre la tuile i : rend {ok, cleared (dessin effacé ou null), over} ; h (pour ↶) = {i, bar} */
    function take(s, i) {
        if (s.over || !isFree(s, i)) return {ok: false};
        const h = {i, bar: s.bar.slice()};
        s.alive[i] = false; s.taken = (s.taken || 0) + 1;
        const cleared = place(s.bar, i, s.tiles[i].f, j => s.tiles[j].f);
        if (s.bar.length >= s.N) s.over = 'lose'; else if (!left(s) && !s.bar.length) s.over = 'win';
        return {ok: true, cleared, over: s.over, h};
    }
    function undo(s, h) { if (!h) return false; s.alive[h.i] = true; s.bar = h.bar.slice(); s.over = null; s.taken = Math.max(0, (s.taken || 0) - 1); return true; }

    /** rejouer une suite de prises depuis l’état s (copié) : vrai si elle vide le tas sans remplir la barre */
    function replay(s, seq) {
        const c = {N: s.N, tiles: s.tiles, alive: s.alive.slice(), bar: s.bar.slice(), over: null, taken: 0};
        Object.defineProperty(c, '_l', {value: L(s), enumerable: false});
        for (const i of seq) { const r = take(c, i); if (!r.ok || c.over === 'lose') return false; }
        return c.over === 'win';
    }
    /** le plan gardé (l’ordre de la construction ou du dernier calcul) marche-t-il encore depuis ici ? */
    function planOK(s, plan = s.plan) { if (!Array.isArray(plan) || !plan.length) return false; const seq = plan.filter(i => s.alive[i]); return seq.length === left(s) && replay(s, seq); }

    /**
     * 🧠 chercher une suite gagnante depuis l’état s (recherche en profondeur, états déjà vus écartés).
     * rend un tableau d’indices, null s’il n’y en a pas, undefined si la recherche a dépassé « budget » états
     */
    function solve(s, budget = 40000) {
        const {below, above} = L(s), n = s.tiles.length, F = i => s.tiles[i].f;
        const alive = s.alive.slice(), cov = s.tiles.map((_, i) => above[i].filter(j => alive[j]).length);
        const cnt = new Map(); s.bar.forEach(j => cnt.set(F(j), (cnt.get(F(j)) || 0) + 1));
        let barLen = s.bar.length, rest = alive.filter(Boolean).length, nodes = 0, out = false;
        const seen = new Set(), path = [];
        const key = () => { let k = ''; for (let i = 0; i < n; i++) k += alive[i] ? '1' : '0'; return k + '|' + [...cnt.entries()].filter(e => e[1]).sort((a, b) => a[0] - b[0]).map(e => e.join(':')).join(','); };
        const rec = () => {
            if (!rest) return barLen === 0;
            if (++nodes > budget) { out = true; return false; }
            const k = key(); if (seen.has(k)) return false; seen.add(k);
            const free = []; for (let i = 0; i < n; i++) if (alive[i] && cov[i] === 0) free.push(i);
            const score = i => { const c = cnt.get(F(i)) || 0; return (c === 2 ? 1000 : c === 1 ? 500 : 0) + s.tiles[i].z * 10 + below[i].length; };
            free.sort((a, b) => score(b) - score(a));
            const tried = new Set();
            for (const i of free) {
                const f = F(i), c = cnt.get(f) || 0;
                if (c < 2 && barLen + 1 >= s.N) continue;
                // deux tuiles libres de même dessin qui ne recouvrent rien sont interchangeables
                const sig = below[i].length ? `t${i}` : `f${f}`; if (tried.has(sig)) continue; tried.add(sig);
                alive[i] = false; rest--; below[i].forEach(j => { cov[j]--; });
                if (c === 2) { cnt.set(f, 0); barLen -= 2; } else { cnt.set(f, c + 1); barLen++; }
                path.push(i);
                if (rec()) return true;
                path.pop();
                if (c === 2) { cnt.set(f, 2); barLen += 2; } else { cnt.set(f, c); barLen--; }
                alive[i] = true; rest++; below[i].forEach(j => { cov[j]++; });
                if (out) return false;
            }
            return false;
        };
        const ok = rec();
        return ok ? path.slice() : (out ? undefined : null);
    }
    /** 💡 un coup sûr : {i, sure: true} (il existe une suite gagnante qui commence par lui), {i, sure: false} (on n’a pas pu vérifier),
     *  {i: null, lost: true} (plus aucune suite gagnante : ↶ ou 🔀) */
    function hint(s, budget = 30000) {
        if (s.over) return {i: null};
        if (planOK(s)) return {i: s.plan.find(i => s.alive[i]), sure: true};
        const sol = solve(s, budget);
        if (sol) { s.plan = sol; return {i: sol[0], sure: true}; }
        if (sol === null) return {i: null, lost: true};
        const free = freeList(s), cnt = new Map(); s.bar.forEach(j => cnt.set(s.tiles[j].f, (cnt.get(s.tiles[j].f) || 0) + 1));
        const best = free.sort((a, b) => (cnt.get(s.tiles[b].f) || 0) - (cnt.get(s.tiles[a].f) || 0) || s.tiles[b].z - s.tiles[a].z)[0];
        return {i: best ?? null, sure: false};
    }
    /** 🔀 redonner les dessins des tuiles du tas, en gardant une partie faisable si possible.
     *  rend {before (pour ↶ : les dessins d’avant et le plan), sure} ; sure = false : mélangé au hasard, faisabilité non garantie */
    function reshuffle(s, rand = Math.random) {
        const idx = s.alive.map((v, i) => (v ? i : -1)).filter(i => i >= 0), before = {faces: s.tiles.map(t => t.f), plan: (s.plan || []).slice()};
        if (!idx.length || s.over) return null;
        const inBar = new Map(); s.bar.forEach(j => inBar.set(s.tiles[j].f, (inBar.get(s.tiles[j].f) || 0) + 1));
        const remain = new Map(); idx.forEach(i => remain.set(s.tiles[i].f, (remain.get(s.tiles[i].f) || 0) + 1));
        const open = [...inBar.entries()].map(([f, n]) => ({f, n})), pool = [];
        remain.forEach((r, f) => { const need = inBar.get(f) ? 3 - inBar.get(f) : 0; for (let k = 0; k < (r - need) / 3; k++) pool.push(f); });
        for (let attempt = 0; attempt < 40; attempt++) {
            const order = removalOrder(s, idx, rand), faces = assign(order, open, shuffle(pool.slice(), rand), s.N - 1, 0.5, rand);
            if (!faces) continue;
            order.forEach(i => { s.tiles[i].f = faces[i]; }); s.plan = order;
            return {before, sure: true};
        }
        const fs = shuffle(idx.map(i => s.tiles[i].f), rand); idx.forEach((i, k) => { s.tiles[i].f = fs[k]; }); s.plan = [];
        return {before, sure: false};
    }

    /* ═════ Les 60 niveaux (fabriqués toujours pareil), la partie du jour ═════ */
    const LEVELS = 60;
    function level(n) {
        n = clamp(n, 1, LEVELS, 1); const t = (n - 1) / (LEVELS - 1), r = rng(`niveau-${n}`);
        const shapes = ['tas', 'pyramide', 'maison', 'arbre', 'coeur'];
        return {N: 7, Z: 1 + Math.round(t * 5), K: 4 + Math.round(t * 8), W: 4 + Math.round(t * 5 + r() * 0.8), H: 3 + Math.round(t * 4 + r() * 0.8),
            shape: n < 4 ? 'tas' : shapes[n % shapes.length], diff: n <= 15 ? 'facile' : n <= 40 ? 'moyen' : 'difficile', seed: `niveau-${n}`, level: n};
    }
    /** les étoiles d’une partie gagnée : 3 sans aucune aide, 2 avec deux aides au plus, sinon 1 */
    const stars = (used = 0) => (used <= 0 ? 3 : used <= 2 ? 2 : 1);
    const pad = v => String(v).padStart(2, '0');
    const daySeed = (d = new Date()) => (typeof d === 'string' ? `jour-${d}` : `jour-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
    /** la partie du jour : les mêmes réglages et la même graine pour toute la famille ce jour-là */
    function dailyOpts(d = new Date()) {
        const seed = daySeed(d), r = rng(seed);
        return {N: 7, Z: 4, K: 10, W: 6, H: 5, shape: ['tas', 'pyramide', 'maison', 'arbre', 'coeur'][Math.floor(r() * 5)], diff: 'moyen', seed};
    }

    /**
     * les dessins des tuiles (K) selon la sorte choisie, à partir des personnes lisibles (jamais un vivant, une fiche confidentielle
     * ni une fiche à respecter : filtrées ICI aussi). kind : 'objets' | 'portraits' | 'initiales' | 'metiers' ; complétés par des objets.
     * Rend {faces: [{k: 'o'|'p'|'i'|'j'|'l', …}], family: combien viennent de la famille}
     */
    function faces(kind, people, K, rand = Math.random) {
        const ok = (Array.isArray(people) ? people : []).filter(p => p && !p.living && !p.priv && !p.mem && !p.private && !p.confidential);
        const out = [];
        if (kind === 'portraits') {
            const seen = new Set();
            shuffle(ok.slice(), rand).sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0)).forEach(p => { if (out.length < K && !seen.has(p.id)) { seen.add(p.id); out.push({k: 'p', id: p.id, first: p.first || '', last: p.last || '', name: p.name || `${p.first || ''} ${p.last || ''}`.trim(), g: p.g, photo: p.photo || ''}); } });
        } else if (kind === 'initiales') {
            const plain = v => String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z]/g, '').toUpperCase();
            const names = [...new Set(ok.map(p => plain(p.last)).filter(v => v.length >= 2))].sort(), used = new Set();
            shuffle(names, rand).forEach(nm => { if (out.length >= K) return; let t = nm.slice(0, 2); if (used.has(t)) t = nm.slice(0, 3); if (used.has(t) || t.length < 2) return; used.add(t); out.push({k: 'i', t, name: nm}); });
        } else if (kind === 'metiers') {
            const jobs = [...new Set(ok.map(p => String(p.job || '').trim()).filter(v => v && v.length <= 24))].sort();
            const towns = [...new Set(ok.flatMap(p => [p.btown, p.dtown, ...(p.homes || [])]).filter(Boolean).map(String))].sort();
            const a = shuffle(jobs, rand).map(t => ({k: 'j', t})), b = shuffle(towns, rand).map(t => ({k: 'l', t}));
            while (out.length < K && (a.length || b.length)) { if (a.length) out.push(a.shift()); if (out.length < K && b.length) out.push(b.shift()); }
        }
        const family = out.length;
        shuffle(OBJECTS.slice(), rand).forEach(([e, t]) => { if (out.length < K) out.push({k: 'o', e, t}); });
        return {faces: out.slice(0, K), family: Math.min(family, K)};
    }

    const API = {rng, SHAPES, OBJECTS, MAX_KINDS, DIFF, mask, positions, create, isFree, freeList, left, take, undo, replay, planOK, solve, hint, reshuffle, level, LEVELS, stars, daySeed, dailyOpts, faces, removalOrder, assign};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_TROIS_TUILES = API;
})(typeof window !== 'undefined' ? window : globalThis);
