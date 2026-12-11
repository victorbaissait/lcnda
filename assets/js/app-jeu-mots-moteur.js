/* LCNDA — 🔤 Jeux de mots et de réflexion (🔎 Mot mystère, 🪢 Pendu, 🔀 Anagrammes, 🔢 Code secret des dates, 🧩 Taquin, 📐 Tangram) :
 * le moteur, sans écran. Testé dans Node (tests/test-jeux-mots.js).
 * Ce qui existait déjà est repris, pas refait : les capitales sans accents (X.caps), le mélange des lettres (X.scramble), le dessin du
 * pendu (X.gallows) et le mélange du taquin (X.taquinMix, X.taquinSlide) viennent des trésors du lot 25 (heritage-tresors-lot25*.js,
 * window.LCNDA_EXT.L25) ; les personnes et les dates, du cœur des jeux de la famille (app-jeu-famille-logique.js : pool, timelineEvents, rng).
 * window.LCNDA_MOTS = {words, ws…, hang…, ana…, code…, taq…, tan…}
 */
(function (root) {
    'use strict';
    const W = () => (typeof window !== 'undefined' ? window : root);
    /** les aides du lot 25 (trésors) : chargées avec l'app (index.php) ; dans Node, le test les charge avant */
    const X = () => { const x = W().LCNDA_EXT?.L25; if (!x) throw new Error('LCNDA_EXT.L25 (heritage-tresors-lot25.js) manquant'); return x; };
    const Lg = () => W().LCNDA_JEUX_LOGIQUE || (typeof require === 'function' ? require('./app-jeu-famille-logique.js') : null);
    const rng = seed => Lg().rng(seed);
    const shuffle = (a, R) => Lg().shuffle(a, R);
    const caps = s => X().caps(s);
    const letters = s => caps(s).replace(/[^A-Z]/g, '');

    /* ═════ Les mots de l'arbre (prénoms, noms, lieux, métiers) ═════ */
    const KINDS = ['first', 'last', 'places', 'jobs'];
    const firstOf = s => String(s || '').trim().split(/[\s-]/)[0] || '';
    const jobOf = s => String(s || '').split(/[,;/(]/)[0].trim().split(/\s+/).slice(0, 2).join(' ');
    /**
     * people : les personnes jouables (LCNDA_JEUX_LOGIQUE.pool : ni vivants, ni fiches confidentielles) ; kinds : ['first', 'last', 'places', 'jobs']
     * → [{w (tel quel), up (capitales, espaces et traits d'union gardés), l (les lettres seules), kind, who: [noms]}] sans doublon
     */
    function words(people, kinds = KINDS, {min = 3, max = 16} = {}) {
        const m = new Map();
        const add = (kind, w, p) => {
            w = String(w || '').trim(); if (!w) return; const up = caps(w), l = up.replace(/[^A-Z]/g, '');
            if (l.length < min || l.length > max) return;
            if (!m.has(l)) m.set(l, {w, up, l, kind, who: []});
            const o = m.get(l); if (p?.name && !o.who.includes(p.name) && o.who.length < 3) o.who.push(p.name);
        };
        (people || []).forEach(p => {
            if (!p || p.living || p.priv || p.mem) return;
            if (kinds.includes('first')) add('first', firstOf(p.first), p);
            if (kinds.includes('last')) add('last', p.last, p);
            if (kinds.includes('places')) [p.btown, p.dtown, ...(p.homes || [])].forEach(t => add('places', t, p));
            if (kinds.includes('jobs')) add('jobs', jobOf(p.job), p);
            if (kinds.includes('names') && p.first && p.last) add('names', `${firstOf(p.first)} ${String(p.last).toLocaleUpperCase('fr-FR')}`, p); // prénom + nom : seulement pour le mot mystère
        });
        return [...m.values()].sort((a, b) => a.l.localeCompare(b.l));
    }

    /* ═════ 🔎 Mot mystère (mots mêlés) ═════ */
    const DIRS = {facile: [[0, 1], [1, 0]], moyen: [[0, 1], [1, 0], [1, 1], [-1, 1]], difficile: [[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]]};
    const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    /**
     * Une grille n × n : les mots de la liste cachés (dans les directions du niveau), puis les cases restantes, lues de gauche à droite
     * et de haut en bas, donnent le mot mystère (un autre mot de l'arbre, ou le prénom et le nom d'un ancêtre — `extra` —, de la bonne longueur).
     * → {n, grid: ['ABC…', …], placed: [{w, up, l, kind, who, r, c, dr, dc}], mystery: {…mot, cells: [[r, c]…]} | null}
     */
    function wsBuild(pool, n, level = 'moyen', seed = 'x', {count = 0, extra = []} = {}) {
        const dirs = DIRS[level] || DIRS.moyen, list = (pool || []).filter(o => o.l.length >= 3 && o.l.length <= n);
        const want = count || Math.round(n * 1.15);
        let best = null;
        for (let attempt = 0; attempt < 60; attempt++) {
            const R = rng(`${seed}:ws:${attempt}`), grid = Array.from({length: n}, () => Array(n).fill('')), placed = [];
            const tryPut = o => {
                for (let t = 0; t < 120; t++) {
                    const [dr, dc] = dirs[Math.floor(R() * dirs.length)], r = Math.floor(R() * n), c = Math.floor(R() * n), L = o.l.length;
                    const er = r + dr * (L - 1), ec = c + dc * (L - 1); if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
                    let ok = true, fresh = 0; for (let i = 0; i < L; i++) { const x = grid[r + dr * i][c + dc * i]; if (x && x !== o.l[i]) { ok = false; break; } if (!x) fresh++; }
                    if (!ok || !fresh) continue;
                    for (let i = 0; i < L; i++) grid[r + dr * i][c + dc * i] = o.l[i];
                    placed.push({w: o.w, up: o.up, l: o.l, kind: o.kind, who: o.who, r, c, dr, dc}); return true;
                }
                return false;
            };
            const order = shuffle(list, R);
            const empties = () => grid.reduce((s, row) => s + row.filter(x => !x).length, 0);
            for (const o of order) { if (placed.length >= want) break; if (empties() - o.l.length < 4) continue; tryPut(o); }
            // le mot mystère : un mot de l'arbre qui n'est pas dans la grille, de la longueur des cases restantes
            const used = new Set(placed.map(p => p.l));
            const mys = list.concat((pool || []).filter(o => o.l.length > n), extra || []).filter(o => o.l.length >= 4);
            const free = (E, not = '') => mys.filter(o => o.l.length === E && !used.has(o.l) && o.l !== not);
            /** toutes les places possibles d'un mot (au moins une case neuve) */
            const spots = o => { const out = [], L = o.l.length;
                for (const [dr, dc] of dirs) for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
                    const er = r + dr * (L - 1), ec = c + dc * (L - 1); if (er < 0 || ec < 0 || er >= n || ec >= n) continue;
                    let ok = true, fresh = 0; for (let i = 0; i < L; i++) { const x = grid[r + dr * i][c + dc * i]; if (x && x !== o.l[i]) { ok = false; break; } if (!x) fresh++; }
                    if (ok && fresh) out.push({r, c, dr, dc, fresh});
                } return out; };
            // tant qu'aucun mot n'a la longueur des cases restantes : on pose un mot de plus, de préférence celui qui laisse pile la bonne longueur
            for (let guard = 0; !free(empties()).length && guard < 80; guard++) {
                const E = empties(), lensLeft = new Set(mys.filter(o => !used.has(o.l)).map(o => o.l.length)); if (!lensLeft.size) break;
                const minL = Math.min(...lensLeft); if (E < minL) break;
                let pick = null;
                for (const o of shuffle(list.filter(o => !used.has(o.l)), R)) {
                    for (const s of spots(o)) { const left = E - s.fresh; if (left < minL) continue; const sc = (free(left, o.l).length ? 1000 : 0) + s.fresh + R(); if (!pick || sc > pick.sc) pick = {o, s, sc}; }
                    if (pick && pick.sc >= 1000) break;
                }
                if (!pick) break;
                const {o, s: {r, c, dr, dc}} = pick; for (let i = 0; i < o.l.length; i++) grid[r + dr * i][c + dc * i] = o.l[i];
                placed.push({w: o.w, up: o.up, l: o.l, kind: o.kind, who: o.who, r, c, dr, dc}); used.add(o.l);
            }
            const cands = free(empties());
            if (cands.length) {
                const my = cands[Math.floor(R() * cands.length)], cells = []; let k = 0;
                grid.forEach((row, r) => row.forEach((x, c) => { if (!x) { row[c] = my.l[k++]; cells.push([r, c]); } }));
                return {n, level, grid: grid.map(r => r.join('')), placed, mystery: {w: my.w, up: my.up, l: my.l, kind: my.kind, who: my.who, cells}};
            }
            if (!best || placed.length > best.placed.length) best = {grid: grid.map(r => r.slice()), placed, R};
        }
        // pas de mot mystère possible : lettres au hasard dans les cases restantes
        const {grid, placed, R} = best || {grid: Array.from({length: n}, () => Array(n).fill('')), placed: [], R: rng(seed)};
        grid.forEach(row => row.forEach((x, c) => { if (!x) row[c] = AZ[Math.floor(R() * 26)]; }));
        return {n, level, grid: grid.map(r => r.join('')), placed, mystery: null};
    }
    /** les cases d'un mot posé → [[r, c]…] */
    const wsCells = p => Array.from({length: p.l.length}, (_, i) => [p.r + p.dr * i, p.c + p.dc * i]);
    /** une sélection (de la case a à la case b, en ligne droite) → l'index du mot posé qu'elle couvre (dans un sens ou l'autre), ou -1 */
    function wsMatch(placed, a, b) {
        return placed.findIndex(p => { const L = p.l.length - 1, e = [p.r + p.dr * L, p.c + p.dc * L];
            return (a[0] === p.r && a[1] === p.c && b[0] === e[0] && b[1] === e[1]) || (b[0] === p.r && b[1] === p.c && a[0] === e[0] && a[1] === e[1]); });
    }
    /** une ligne droite (horizontale, verticale ou diagonale) de a à b → [[r, c]…], sinon null */
    function wsLine(a, b) {
        const dr = Math.sign(b[0] - a[0]), dc = Math.sign(b[1] - a[1]), lr = Math.abs(b[0] - a[0]), lc = Math.abs(b[1] - a[1]);
        if (!(lr === 0 || lc === 0 || lr === lc)) return null;
        const L = Math.max(lr, lc); return Array.from({length: L + 1}, (_, i) => [a[0] + dr * i, a[1] + dc * i]);
    }
    /** le temps que met l'ordinateur pour trouver un mot (en secondes) */
    const wsAiDelay = (lvl, R = Math.random) => ({facile: 16, moyen: 9, difficile: 5}[lvl] || 9) * (0.7 + R() * 0.6);

    /* ═════ 🪢 Pendu ═════ */
    const HANG_MAX = {facile: 10, moyen: 8, difficile: 6};
    const FREQ = 'EASITNRULODCMPVQGFBHJXYZKW'; // les lettres les plus fréquentes en français
    /** l'état d'un mot : {up, found: [lettres], miss: [lettres]} */
    const hangNew = up => ({up: caps(up), found: [], miss: []});
    const hangLetters = st => [...new Set(st.up.replace(/[^A-Z]/g, ''))];
    const hangWon = st => hangLetters(st).every(c => st.found.includes(c));
    const hangLost = (st, max) => st.miss.length >= max;
    /** une lettre proposée → 'ok' | 'ko' | 'deja' ; l'état est modifié */
    function hangGuess(st, c) {
        c = caps(c).replace(/[^A-Z]/g, '').charAt(0); if (!c) return 'deja';
        if (st.found.includes(c) || st.miss.includes(c)) return 'deja';
        if (st.up.includes(c)) { st.found.push(c); return 'ok'; }
        st.miss.push(c); return 'ko';
    }
    /** le mot tel qu'on le voit : lettres trouvées, « _ » pour les autres (espaces, traits d'union, apostrophes montrés) */
    const hangMask = (st, all = false) => [...st.up].map(c => (/[A-Z]/.test(c) ? (all || st.found.includes(c) ? c : '_') : c)).join('');
    /** les mots de la liste encore possibles d'après ce qu'on voit */
    function hangCandidates(st, pool) {
        const mask = hangMask(st).replace(/[^A-Z_]/g, ''), L = mask.length;
        return (pool || []).filter(o => o.l.length === L && [...o.l].every((ch, i) => (mask[i] === '_' ? !st.found.includes(ch) && !st.miss.includes(ch) : mask[i] === ch)));
    }
    /** la lettre que propose l'ordinateur ; pool : les mots de l'arbre (il ne connaît pas le mot, il devine d'après la liste) */
    function hangAi(st, pool, lvl = 'moyen', R = Math.random) {
        const tried = new Set([...st.found, ...st.miss]), free = [...FREQ].filter(c => !tried.has(c));
        if (!free.length) return '';
        if (lvl === 'facile' && R() < 0.4) return free[Math.floor(R() * Math.min(free.length, 12))];
        const cands = hangCandidates(st, pool);
        if (cands.length && (lvl === 'difficile' || cands.length <= 40)) {
            const cnt = new Map(); cands.forEach(o => new Set(o.l).forEach(ch => { if (!tried.has(ch)) cnt.set(ch, (cnt.get(ch) || 0) + 1); }));
            const best = [...cnt].sort((a, b) => b[1] - a[1] || FREQ.indexOf(a[0]) - FREQ.indexOf(b[0]))[0];
            if (best) return best[0];
        }
        return free[0];
    }

    /* ═════ 🔀 Anagrammes ═════ */
    /** les lettres mélangées (jamais dans le bon ordre) : le mélange du trésor « Les anagrammes » */
    const anaMix = (o, R) => X().scramble(o.up, R);
    /** l'indice : garder le bon début de la réponse, puis ajouter la lettre suivante → la nouvelle liste des tuiles utilisées */
    function anaHint(mix, used, target) {
        let k = 0; while (k < used.length && mix[used[k]] === target[k]) k++;
        const u = used.slice(0, k); if (k >= target.length) return u;
        const i = [...mix].findIndex((c, j) => c === target[k] && !u.includes(j)); if (i >= 0) u.push(i); return u;
    }
    /** les points d'un mot : 10, plus la vitesse (jusqu'à 10), moins 3 par indice ; 0 si raté */
    const anaPoints = (ok, secs, limit, hints) => (!ok ? 0 : Math.max(1, 10 + (limit ? Math.round(10 * Math.max(0, limit - secs) / limit) : Math.max(0, 10 - Math.floor(secs / 6))) - 3 * hints));
    /** le temps que met l'ordinateur pour trouver (en secondes), selon le niveau et la longueur du mot */
    const anaAiTime = (len, lvl, R = Math.random) => Math.round(({facile: 7, moyen: 4, difficile: 2}[lvl] || 4) * len * (0.8 + R() * 0.5)) + 4;

    /* ═════ 🔢 Code secret des dates (façon « Mastermind ») ═════ */
    const CODE_LEN = {annee: 4, mois: 6, jour: 8};
    const CODE_TRIES = {annee: 10, mois: 12, jour: 12};
    const CODE_RANGE = {annee: [1000, 2099], mois: [1300, 2099], jour: [1500, 2099]};
    const p2 = v => String(v).padStart(2, '0');
    const dim = (m, y) => [31, (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
    /** une date {y, m, d, about} → le code à trouver (AAAA, MMAAAA ou JJMMAAAA), ou '' si la date n'est pas assez précise */
    function codeOf(d, level) {
        const y = Number(d?.y) || 0, m = Number(d?.m) || 0, j = Number(d?.d) || 0, [lo, hi] = CODE_RANGE[level] || CODE_RANGE.annee;
        if (y < lo || y > hi) return '';
        if (level === 'annee') return String(y);
        if (d.about || !m) return '';
        if (level === 'mois') return p2(m) + y;
        if (!j || j > dim(m, y)) return '';
        return p2(j) + p2(m) + y;
    }
    /** « 14/03/1874 », « 03/1874 », « 1874 » (les chiffres tapés, « _ » pour ceux qui manquent) */
    function codeFmt(code, level) {
        const s = String(code || '').padEnd(CODE_LEN[level] || 4, '_');
        if (level === 'jour') return `${s.slice(0, 2)}/${s.slice(2, 4)}/${s.slice(4)}`;
        if (level === 'mois') return `${s.slice(0, 2)}/${s.slice(2)}`;
        return s;
    }
    /** une date possible ? (mois 01 à 12, jour qui existe ce mois-là, année dans les bornes) */
    function codeValid(code, level) {
        const L = CODE_LEN[level] || 4; if (!new RegExp(`^\\d{${L}}$`).test(code || '')) return false;
        const y = Number(code.slice(-4)), [lo, hi] = CODE_RANGE[level]; if (y < lo || y > hi) return false;
        if (level === 'annee') return true;
        const m = Number(code.slice(level === 'jour' ? 2 : 0, level === 'jour' ? 4 : 2)); if (m < 1 || m > 12) return false;
        if (level === 'mois') return true;
        const d = Number(code.slice(0, 2)); return d >= 1 && d <= dim(m, y);
    }
    /** les retours : b = chiffres bien placés, w = bons chiffres mal placés */
    function codeFeedback(secret, guess) {
        let b = 0; const cs = new Array(10).fill(0), cg = new Array(10).fill(0);
        for (let i = 0; i < secret.length; i++) { if (secret[i] === guess[i]) b++; else { cs[secret.charCodeAt(i) - 48]++; cg[guess.charCodeAt(i) - 48]++; } }
        let w = 0; for (let k = 0; k < 10; k++) w += Math.min(cs[k], cg[k]);
        return {b, w};
    }
    /** toutes les dates possibles d'un niveau (pour l'ordinateur qui devine) */
    const ALL = {};
    function codeAll(level) {
        if (ALL[level]) return ALL[level];
        const [lo, hi] = CODE_RANGE[level], out = [];
        for (let y = lo; y <= hi; y++) {
            if (level === 'annee') { out.push(String(y)); continue; }
            for (let m = 1; m <= 12; m++) { if (level === 'mois') { out.push(p2(m) + y); continue; } for (let d = 1; d <= dim(m, y); d++) out.push(p2(d) + p2(m) + y); }
        }
        return (ALL[level] = out);
    }
    const consistent = (code, hist) => hist.every(h => { const f = codeFeedback(code, h.g); return f.b === h.b && f.w === h.w; });
    /**
     * le prochain essai de l'ordinateur. hist : [{g, b, w}] ; lvl : facile (ne se sert que des 2 derniers retours), moyen (une date qui va
     * avec tous les retours), difficile (parmi celles-là, celle qui laisse le moins de dates possibles dans le pire des cas)
     */
    function codeAi(hist, level, lvl = 'moyen', R = Math.random) {
        const all = codeAll(level), h = lvl === 'facile' ? hist.slice(-2) : hist;
        const cands = h.length ? all.filter(c => consistent(c, h)) : all;
        if (!cands.length) return all[Math.floor(R() * all.length)];
        if (lvl !== 'difficile' || cands.length <= 2) {
            if (!h.length) { const y = 1700 + Math.floor(R() * 250); return level === 'annee' ? String(y) : level === 'mois' ? p2(1 + Math.floor(R() * 12)) + y : p2(1 + Math.floor(R() * 28)) + p2(1 + Math.floor(R() * 12)) + y; }
            return cands[Math.floor(R() * cands.length)];
        }
        const sample = arr => (arr.length <= 500 ? arr : Array.from({length: 500}, () => arr[Math.floor(R() * arr.length)]));
        const probes = shuffle(cands, R).slice(0, 40), pool = sample(cands);
        let best = null;
        for (const g of probes) { const parts = new Map(); pool.forEach(c => { const f = codeFeedback(c, g), k = f.b * 10 + f.w; parts.set(k, (parts.get(k) || 0) + 1); }); const worst = Math.max(...parts.values()); if (!best || worst < best.worst) best = {g, worst}; }
        return best.g;
    }
    /** les dates de l'arbre qui peuvent servir de code : [{code, text, where, kind, icon}] (naissances, décès, mariages, sans doublon) */
    function codeEvents(data, people, level) {
        const evs = Lg().timelineEvents(data, people, {kinds: ['naissance', 'deces', 'mariage']}), seen = new Set(), out = [];
        evs.forEach(e => { const code = codeOf(e.date, level); if (!code || seen.has(code)) return; seen.add(code); out.push({code, text: e.text, where: e.where || '', kind: e.kind, icon: e.icon}); });
        return out;
    }

    /* ═════ 🧩 Taquin ═════ */
    /** mélanger (le mélange du trésor « Le taquin d'un portrait ») : facile, moyen ou difficile = plus ou moins de pas */
    const taqMix = (n, R, lvl = 'moyen') => X().taquinMix(n, R, Math.round(n * n * ({facile: 3, moyen: 8, difficile: 40}[lvl] || 8)));
    const taqSolved = t => X().taquinSolved(t);
    const taqSlide = (t, n, i) => X().taquinSlide(t, n, i);
    /** toucher un carré de la ligne ou de la colonne de la case vide : tous ceux d'entre les deux glissent → {tiles, moved} ou null */
    function taqSlideLine(tiles, n, i) {
        const b = tiles.indexOf(n * n - 1), rb = Math.floor(b / n), cb = b % n, ri = Math.floor(i / n), ci = i % n;
        if (i === b || (rb !== ri && cb !== ci)) return null;
        let t = tiles, moved = 0, cur = b;
        const step = rb === ri ? Math.sign(ci - cb) : Math.sign(ri - rb) * n;
        while (cur !== i) { const nx = cur + step; t = taqSlide(t, n, nx); if (!t) return null; cur = nx; moved++; }
        return {tiles: t, moved};
    }
    /** la distance de Manhattan (somme des distances de chaque carré à sa place) */
    function taqH(t, n) { let h = 0; for (let i = 0; i < t.length; i++) { const v = t[i]; if (v === n * n - 1) continue; h += Math.abs(Math.floor(v / n) - Math.floor(i / n)) + Math.abs((v % n) - (i % n)); } return h; }
    /**
     * une suite de coups qui range le taquin (les cases à toucher), par A* (exacte pour le 3 × 3, pondérée au-delà) ;
     * null si trop long à chercher (cap noeuds)
     */
    function taqSolve(tiles, n, {cap = n >= 6 ? 20000 : n === 3 ? 200000 : 120000, weight = n <= 3 ? 1 : n === 4 ? 2 : 6} = {}) {
        if (taqSolved(tiles)) return [];
        const key = t => String.fromCharCode(...t.map(v => v + 65));
        const start = tiles.slice(), open = [], seen = new Map([[key(start), 0]]), parent = new Map();
        // un petit tas binaire
        const push = x => { open.push(x); let i = open.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (open[p][0] <= open[i][0]) break; [open[p], open[i]] = [open[i], open[p]]; i = p; } };
        const pop = () => { const top = open[0], last = open.pop(); if (open.length) { open[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < open.length && open[l][0] < open[m][0]) m = l; if (r < open.length && open[r][0] < open[m][0]) m = r; if (m === i) break; [open[m], open[i]] = [open[i], open[m]]; i = m; } } return top; };
        push([weight * taqH(start, n), 0, start]);
        let nodes = 0;
        while (open.length && nodes++ < cap) {
            const [, g, t] = pop(), k = key(t);
            if (g > (seen.get(k) ?? Infinity)) continue;
            if (taqSolved(t)) { const path = []; let cur = k; while (parent.has(cur)) { const [prev, mv] = parent.get(cur); path.unshift(mv); cur = prev; } return path; }
            const b = t.indexOf(n * n - 1), r = Math.floor(b / n), c = b % n;
            for (const [y, z] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
                if (y < 0 || z < 0 || y >= n || z >= n) continue;
                const i = y * n + z, nt = t.slice(); [nt[b], nt[i]] = [nt[i], nt[b]]; const nk = key(nt);
                if ((seen.get(nk) ?? Infinity) <= g + 1) continue;
                seen.set(nk, g + 1); parent.set(nk, [k, i]); push([g + 1 + weight * taqH(nt, n), g + 1, nt]);
            }
        }
        return null;
    }
    /** le prochain bon coup (la case à toucher) : d'après la recherche, sinon le carré qui rapproche le plus de la solution */
    function taqHint(tiles, n, prev = -1) {
        const p = taqSolve(tiles, n, {cap: n <= 3 ? 200000 : n >= 6 ? 15000 : 60000}); if (p && p.length) return p[0];
        const b = tiles.indexOf(n * n - 1), r = Math.floor(b / n), c = b % n;
        const opts = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([y, z]) => y >= 0 && z >= 0 && y < n && z < n).map(([y, z]) => y * n + z).filter(i => i !== prev);
        return opts.map(i => ({i, h: taqH(taqSlide(tiles, n, i), n)})).sort((a, b2) => a.h - b2.h)[0]?.i ?? -1;
    }
    /** le score de l'ordinateur (en coups) selon son niveau : la meilleure suite trouvée, plus ou moins bien jouée */
    function taqAiMoves(tiles, n, lvl = 'moyen') {
        const p = taqSolve(tiles, n, {cap: n >= 6 ? 15000 : n === 3 ? 200000 : 150000}); const base = p ? p.length : Math.round(taqH(tiles, n) * 2.2);
        return Math.max(1, Math.round(base * ({facile: 2, moyen: 1.4, difficile: 1}[lvl] || 1.4)));
    }
    /** une photo des médias de l'app qu'on peut montrer dans un jeu : une image (pas un document), aucune personne vivante,
     *  aucune fiche confidentielle ni fiche « respect » dessus (les lettres scellées ne sont jamais envoyées : lib/mode_simple.php) */
    function photoOk(m, byId) {
        if (!m || m.doc || !m.src || !/^media\//.test(m.src)) return false;
        return (m.people || []).every(id => { const p = byId.get(Number(id)); return !p || !(p.living || p.priv || p.mem); }) && (m.people || []).every(id => byId.has(Number(id)));
    }

    /* ═════ 📐 Tangram ═════ */
    // L'unité : le côté du petit carré. Grand triangle (côtés 2), moyen (hypoténuse 2), petits (côtés 1), carré (1), parallélogramme (1 × 1, penché).
    const PIECES = {
        LT: [[0, 0], [2, 0], [0, 2]],
        MT: [[0, 0], [2, 0], [1, 1]],
        ST: [[0, 0], [1, 0], [0, 1]],
        SQ: [[0, 0], [1, 0], [1, 1], [0, 1]],
        PA: [[0, 0], [1, 0], [2, 1], [1, 1]],
    };
    const SET = ['LT', 'LT', 'MT', 'ST', 'ST', 'SQ', 'PA'];
    const AREA = {LT: 2, MT: 1, ST: 0.5, SQ: 1, PA: 1};
    const cen = pts => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];
    const LOCAL = Object.fromEntries(Object.entries(PIECES).map(([k, pts]) => { const [cx, cy] = cen(pts); return [k, pts.map(([x, y]) => [x - cx, y - cy])]; }));
    const S2 = Math.SQRT1_2;
    const COS = [1, S2, 0, -S2, -1, -S2, 0, S2], SIN = [0, S2, 1, S2, 0, -S2, -1, -S2];
    /** une pièce posée {k, x, y, r (0 à 7 : × 45°), f (retournée)} → ses sommets */
    function tanPoly(p) {
        const r = ((p.r % 8) + 8) % 8, c = COS[r], s = SIN[r];
        return LOCAL[p.k].map(([x, y]) => { const X0 = p.f ? -x : x; return [p.x + X0 * c - y * s, p.y + X0 * s + y * c]; });
    }
    const near = (a, b, e = 1e-6) => Math.abs(a[0] - b[0]) < e && Math.abs(a[1] - b[1]) < e;
    /** des sommets dessinés → la pose {k, x, y, r, f} qui les donne (pour les solutions et les indices), ou null */
    function tanFit(k, pts) {
        const [x, y] = cen(pts);
        for (const f of [0, 1]) for (let r = 0; r < 8; r++) { const q = tanPoly({k, x, y, r, f}); if (q.length === pts.length && q.every(a => pts.some(b => near(a, b, 1e-5)))) return {k, x, y, r, f}; }
        return null;
    }
    const rot45 = pts => pts.map(([x, y]) => [(x - y) * S2, (x + y) * S2]);
    /**
     * Les silhouettes : chaque pièce de la solution par ses sommets (dans la même unité). fam : une silhouette « famille ».
     * Vérifiées par le test (7 pièces, aucune ne chevauche l'autre, l'aire 8).
     */
    const SIL_SRC = [
        {k: 'carre', name: 'Le carré', icon: '⬛', rot: true, p: [['LT', [[0, 0], [2, 2], [0, 2]]], ['LT', [[0, 0], [0, 2], [-2, 2]]], ['MT', [[1, 3], [0, 4], [-1, 3]]], ['ST', [[2, 2], [1, 3], [1, 2]]], ['SQ', [[0, 2], [1, 2], [1, 3], [0, 3]]], ['ST', [[0, 2], [0, 3], [-1, 2]]], ['PA', [[-2, 2], [-1, 2], [0, 3], [-1, 3]]]]},
        {k: 'maison', name: 'La maison', icon: '🏠', fam: true, p: [['LT', [[0, 2], [2, 2], [0, 4]]], ['LT', [[2, 2], [2, 4], [0, 4]]], ['MT', [[0, 2], [2, 2], [1, 1]]], ['SQ', [[1, 0], [2, 0], [2, 1], [1, 1]]], ['ST', [[1, 1], [2, 1], [2, 2]]], ['PA', [[2, 3], [3, 3], [4, 4], [3, 4]]], ['ST', [[2, 3], [3, 4], [2, 4]]]]},
        {k: 'arbre', name: 'L’arbre', icon: '🌲', fam: true, p: [['LT', [[0, 4], [2, 4], [2, 2]]], ['LT', [[2, 4], [4, 4], [2, 2]]], ['MT', [[1, 2], [3, 2], [2, 1]]], ['ST', [[1, 1], [2, 1], [2, 0]]], ['ST', [[2, 1], [3, 1], [2, 0]]], ['SQ', [[1.5, 4], [2.5, 4], [2.5, 5], [1.5, 5]]], ['PA', [[1, 5], [2, 5], [3, 6], [2, 6]]]]},
        {k: 'personne', name: 'Le personnage', icon: '🧍', fam: true, p: [['SQ', [[1, 0], [2, 0], [2, 1], [1, 1]]], ['LT', [[0.5, 1], [2.5, 1], [0.5, 3]]], ['LT', [[2.5, 1], [2.5, 3], [0.5, 3]]], ['ST', [[0.5, 1], [0.5, 2], [-0.5, 2]]], ['ST', [[2.5, 1], [2.5, 2], [3.5, 2]]], ['MT', [[0.5, 3], [2.5, 3], [1.5, 4]]], ['PA', [[1.5, 4], [1.5, 5], [2.5, 6], [2.5, 5]]]]},
        {k: 'bateau', name: 'Le bateau', icon: '⛵', p: [['LT', [[1, 0], [1, 2], [3, 2]]], ['LT', [[-1, 2], [1, 2], [1, 0]]], ['ST', [[0, 2], [1, 2], [1, 3]]], ['SQ', [[1, 2], [2, 2], [2, 3], [1, 3]]], ['ST', [[2, 2], [3, 2], [2, 3]]], ['MT', [[1, 3], [3, 3], [2, 4]]], ['PA', [[1, 0], [1, -1], [2, -2], [2, -1]]]]},
        {k: 'poisson', name: 'Le poisson', icon: '🐟', p: [['LT', [[0, 0], [2, 0], [0, 2]]], ['LT', [[2, 0], [2, 2], [0, 2]]], ['MT', [[-1, 0], [-1, 2], [0, 1]]], ['ST', [[0, 0], [1, 0], [1, -1]]], ['ST', [[0, 2], [1, 2], [0, 3]]], ['PA', [[2, 0], [3, 1], [3, 2], [2, 1]]], ['SQ', [[2, 2], [3, 2], [3, 3], [2, 3]]]]},
    ];
    /** les silhouettes prêtes : {k, name, icon, fam, sol: [poses], polys: [[sommets]…], box: [x0, y0, x1, y1]} (posées en haut à gauche, à 0, 0) */
    const SILS = SIL_SRC.map(s => {
        let polys = s.p.map(([, pts]) => (s.rot ? rot45(pts) : pts.map(q => q.slice())));
        const xs = polys.flat().map(q => q[0]), ys = polys.flat().map(q => q[1]), x0 = Math.min(...xs), y0 = Math.min(...ys);
        polys = polys.map(pl => pl.map(([x, y]) => [x - x0, y - y0]));
        const sol = s.p.map(([k], i) => tanFit(k, polys[i]));
        const all = polys.flat();
        return {k: s.k, name: s.name, icon: s.icon, fam: !!s.fam, sol, polys, kinds: s.p.map(([k]) => k), box: [0, 0, Math.max(...all.map(q => q[0])), Math.max(...all.map(q => q[1]))]};
    });
    /** un point dans une pièce (toutes les pièces sont convexes) */
    function inConvex(pt, poly) {
        let sgn = 0;
        for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], cr = (b[0] - a[0]) * (pt[1] - a[1]) - (b[1] - a[1]) * (pt[0] - a[0]); if (Math.abs(cr) < 1e-12) continue; const s = cr > 0 ? 1 : -1; if (!sgn) sgn = s; else if (s !== sgn) return false; }
        return true;
    }
    const boxOf = polys => { const all = polys.flat(); return [Math.min(...all.map(q => q[0])), Math.min(...all.map(q => q[1])), Math.max(...all.map(q => q[0])), Math.max(...all.map(q => q[1]))]; };
    /**
     * Les pièces posées couvrent-elles la silhouette ? (où qu'on l'ait construite : on compare les deux formes, recalées par leur coin)
     * → {ok, match (0 à 1), overlap (0 à 1)} ; silPolys : les pièces de la silhouette, placées comme à l'écran
     */
    function tanCheck(pieces, silPolys, step = 0.0625) {
        const polys = pieces.map(tanPoly), bp = boxOf(polys), bs = boxOf(silPolys), dx = bs[0] - bp[0], dy = bs[1] - bp[1];
        const moved = polys.map(pl => pl.map(([x, y]) => [x + dx, y + dy]));
        const x0 = Math.min(bs[0], bp[0] + dx), y0 = Math.min(bs[1], bp[1] + dy), x1 = Math.max(bs[2], bp[2] + dx), y1 = Math.max(bs[3], bp[3] + dy);
        let inter = 0, uni = 0, over = 0, cov = 0;
        for (let y = y0 + step * 0.37; y < y1; y += step) for (let x = x0 + step * 0.61; x < x1; x += step) { // décalés : jamais pile sur un bord
            const pt = [x, y], s = silPolys.some(pl => inConvex(pt, pl)); let k = 0; for (const pl of moved) if (inConvex(pt, pl)) k++;
            if (k) cov++; if (k > 1) over++; if (s && k) inter++; if (s || k) uni++;
        }
        const match = uni ? inter / uni : 0, overlap = cov ? over / cov : 0;
        return {ok: match >= 0.95 && overlap < 0.02, match, overlap};
    }
    /** l'aimantation : un sommet de la pièce près d'un sommet d'une autre pièce ou de la silhouette (à moins de `dist`) → le décalage [dx, dy] */
    function tanSnap(piece, targets, dist = 0.3) {
        const own = tanPoly(piece); let best = null;
        own.forEach(a => targets.forEach(b => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < dist && (!best || d < best.d)) best = {d, dx: b[0] - a[0], dy: b[1] - a[1]}; }));
        return best ? [best.dx, best.dy] : [0, 0];
    }
    /** la pièce déjà à sa place dans la solution (silhouette posée en ox, oy) ? */
    function tanPlaced(p, sil, ox, oy) {
        const q = tanPoly(p);
        return sil.polys.some((pl, i) => sil.kinds[i] === p.k && pl.length === q.length && pl.every(([x, y]) => q.some(b => near([x + ox, y + oy], b, 0.02))));
    }
    /** le temps (secondes) de l'ordinateur pour une silhouette, selon son niveau */
    const tanAiTime = lvl => ({facile: 300, moyen: 150, difficile: 75}[lvl] || 150);

    const API = {KINDS, words, letters, caps, firstOf, jobOf,
        DIRS, wsBuild, wsCells, wsMatch, wsLine, wsAiDelay,
        HANG_MAX, FREQ, hangNew, hangLetters, hangWon, hangLost, hangGuess, hangMask, hangCandidates, hangAi, gallows: (e, m) => X().gallows(e, m),
        anaMix, anaHint, anaPoints, anaAiTime,
        CODE_LEN, CODE_TRIES, CODE_RANGE, codeOf, codeFmt, codeValid, codeFeedback, codeAll, codeAi, codeEvents,
        taqMix, taqSolved, taqSlide, taqSlideLine, taqH, taqSolve, taqHint, taqAiMoves, photoOk,
        PIECES, SET, AREA, LOCAL, SILS, tanPoly, tanFit, tanCheck, tanSnap, tanPlaced, tanAiTime, inConvex, boxOf};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_MOTS = API;
})(typeof window !== 'undefined' ? window : globalThis);
