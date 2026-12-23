/* LCNDA — 🎲 Jeux traditionnels, 9e lot : les plateaux savants. Ici, les moteurs, sans écran (essayés dans Node : tests/test-jeux-trad9.js).
 * Les réglages et les règles à lire sont dans app-jeu-trad9.js ; les dessins sont à la fin de ce fichier (« LES DESSINS »), chargé à la première
 * partie (groupe « jeux-trad9 » de app-a-la-demande.js). Ce que chaque moteur donne : voir le haut de app-jeu-trad.js.
 *  - ⭕ echecsdavant : le rond de Byzance (4 cercles de 16 cases), le courrier (12 × 8), le shatranj (8 × 8). Celui qui prend le roi gagne.
 *  - 🔢 nombres : le combat des nombres (la rithmomachie) — faire le nombre entouré, ou la vraie partie.
 * window.LCNDA_JEUX_TRAD9 = {echecsdavant, nombres}
 */
(function (root) {
    'use strict';
    const node = typeof module !== 'undefined' && module.exports, RE = root.LCNDA_P5_RECHERCHE || (node ? require('./app-jeu-plateau5-recherche.js') : null);
    const API = {}, copy = v => JSON.parse(JSON.stringify(v));
    const mix = (l, R) => { const a = l.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

    /* ═════════ ⭕ Les échecs d'avant : rond de Byzance, courrier, shatranj ; celui qui prend le roi gagne ═════════ */
    {
        // une case : 0 (vide), sinon la pièce (1 à 10) + 16 pour le camp sombre + 32 pour un pion qui va vers les grands numéros
        const K = 1, G = 2, E = 3, N = 4, R = 5, P = 6, C = 7, S = 8, F = 9, Q = 10; // roi, reine, éléphant, cavalier, tour, pion, courrier (fou d'aujourd'hui), sage, bouffon, dame
        const kind = v => v & 15, side = v => (v >> 4) & 1, mk = (t, w, up) => t | (w << 4) | (up ? 32 : 0);
        const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]], KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], JUMP = DIAG.map(([a, b]) => [2 * a, 2 * b]);
        const TAB = {};
        /** un plateau : ses cases voisines, ses lignes, ses distances, calculées une fois. Rond : x = le cercle (0 au centre), y = le rayon (0 à 15), sans bout. */
        function tab(v) {
            if (TAB[v]) return TAB[v];
            const wrap = v === 'rond', W = wrap ? 4 : v === 'courrier' ? 12 : 8, H = wrap ? 16 : 8, n = W * H, all = f => Array.from({length: n}, (_, i) => f(i));
            const at = (i, dx, dy) => { const x = i % W + dx; let y = Math.floor(i / W) + dy; if (x < 0 || x >= W) return -1; if (wrap) y = (y + H) % H; else if (y < 0 || y >= H) return -1; return y * W + x; };
            const hop = L => all(i => L.map(([a, b]) => at(i, a, b)).filter(z => z >= 0 && z !== i));
            const ray = L => all(i => L.map(([a, b]) => { const o = []; for (let z = at(i, a, b); z >= 0 && z !== i; z = at(z, a, b)) o.push(z); return o; }).filter(o => o.length));
            const T = {v, wrap, W, H, n, at, hop: [], ray: [], fwd: [all(i => at(i, 0, -1)), all(i => at(i, 0, 1))], pc: [-1, 1].map(d => all(i => [at(i, -1, d), at(i, 1, d)].filter(z => z >= 0)))};
            T.hop[K] = T.hop[S] = hop([...ORTH, ...DIAG]); T.hop[G] = hop(DIAG); T.hop[E] = hop(JUMP); T.hop[N] = hop(KN); T.hop[F] = hop(ORTH);
            T.ray[R] = ray(ORTH); T.ray[C] = ray(DIAG); T.ray[Q] = ray([...ORTH, ...DIAG]);
            T.dist = all(i => all(j => { const dy = Math.abs(Math.floor(i / W) - Math.floor(j / W)); return Math.max(Math.abs(i % W - j % W), wrap ? Math.min(dy, H - dy) : dy); }));
            // la place d'une pièce vaut un peu : là où elle a le plus de cases devant elle
            const KP = [0, 0, 4, 5, 4, 0, 0, 2, 3, 3, 1]; T.pst = KP.map((k, t) => (k ? all(i => k * (T.hop[t] ? T.hop[t][i].length : T.ray[t][i].reduce((a, r) => a + r.length, 0))) : null));
            return (TAB[v] = T);
        }
        /** l'avancée d'un pion, de 0 à 6 (rond : depuis son rayon de départ) */
        const steps = (T, v, i) => { const y = Math.floor(i / T.W), up = v & 32; if (!T.wrap) return up ? y - 1 : T.H - 2 - y; const w = side(v), y0 = up ? (w ? 1 : 9) : w ? 14 : 6; return ((up ? y - y0 : y0 - y) + 16) % 16; };
        /** ce que devient un pion arrivé là : une reine d'autrefois, une dame (pièces d'aujourd'hui), ou rien (rond d'autrefois) */
        const promo = (z, v, t) => { if (kind(v) !== P) return 0; const T = z.T; if (!T.wrap) return Math.floor(t / T.W) === (v & 32 ? T.H - 1 : 0) ? G : 0; return z.mod && steps(T, v, t) === 6 ? Q : 0; };
        const start = (v, mod) => {
            const T = tab(v), b = Array(T.n).fill(0), put = (x, y, t, w, up) => { b[y * T.W + x] = mk(t, w, up); };
            if (T.wrap) { [K, mod ? C : E, N, R].forEach((t, x) => { put(x, 7, t, 0); put(x, 15, t, 1); }); [mod ? Q : G, mod ? C : E, N, R].forEach((t, x) => { put(x, 8, t, 0); put(x, 0, t, 1); }); for (let x = 0; x < 4; x++) { put(x, 6, P, 0, 0); put(x, 9, P, 0, 1); put(x, 14, P, 1, 0); put(x, 1, P, 1, 1); } }
            else (v === 'courrier' ? [R, N, E, C, S, K, G, F, C, E, N, R] : [R, N, E, K, G, E, N, R]).forEach((t, x) => { put(x, T.H - 1, t, 0); put(x, 0, t, 1); put(x, T.H - 2, P, 0, 0); put(x, 1, P, 1, 1); });
            return b;
        };
        /** les portes des citadelles : la citadelle n + w est celle du camp w ; le roi d'en face y entre par les deux cases du milieu de ce camp */
        const GATE = [[7 * 4, 8 * 4], [15 * 4, 0]];
        const VAL = {rond: [0, 0, 150, 130, 300, 540, 65, 0, 0, 0, 0], neuf: [0, 0, 0, 0, 300, 540, 100, 270, 0, 0, 880], courrier: [0, 0, 160, 130, 290, 520, 85, 350, 270, 125, 0], shatranj: [0, 0, 160, 130, 300, 500, 85, 0, 0, 0, 0]};
        const UP = {rond: [0, 2, 4, 6, 6, 4, 2], neuf: [0, 6, 14, 30, 70, 170, 0], carre: [0, 3, 8, 16, 32, 60, 0]};
        const stamp = new Int32Array(96); let tick = 0;
        /** les coups du camp qui joue : {f, t, x (pièce prise), o (ordre, pour l'ordinateur)} ; caps : les prises seulement */
        function gen(z, caps) {
            const {b, T, turn} = z, n = T.n, out = [], V = z.val, add = (f, t, p) => { const x = t < n ? b[t] : 0, k = kind(p), ps = T.pst[k]; out.push({f, t, x, o: x ? (kind(x) === K ? 1e7 : 10000 + V[kind(x)] * 10 - V[k]) : ps && t < n ? ps[t] - ps[f] : k === P ? 6 : 0}); };
            for (let i = 0; i < n; i++) {
                const p = b[i]; if (!p || side(p) !== turn) continue; const k = kind(p);
                if (k === P) {
                    const d = p & 32 ? 1 : 0, f = T.fwd[d][i]; if (f >= 0 && !b[f] && (!caps || promo(z, p, f))) { add(i, f, p); if (z.mod && !caps && steps(T, p, i) === 0) { const g = T.fwd[d][f]; if (!b[g]) add(i, g, p); } }
                    for (const q of T.pc[d][i]) if (b[q] && side(b[q]) !== turn) add(i, q, p); continue;
                }
                if (T.hop[k]) { for (const q of T.hop[k][i]) if (b[q] ? side(b[q]) !== turn : !caps) add(i, q, p); if (k === K && z.cit && !caps && GATE[1 - turn].includes(i)) add(i, n + 1 - turn, p); }
                else { tick++; for (const r of T.ray[k][i]) for (const q of r) { if (b[q] && side(b[q]) === turn) break; if (stamp[q] !== tick) { stamp[q] = tick; if (b[q] || !caps) add(i, q, p); } if (b[q]) break; } } // le tour du cercle : une case atteinte des deux côtés ne compte qu'une fois
            }
            return out;
        }
        const hash = (b, w) => { let a = 0x811c9dc5 ^ w, e = 0x9e3779b9 + w; for (let i = 0; i < b.length; i++) { a = Math.imul(a ^ b[i], 16777619); e = Math.imul(e ^ (b[i] + i), 0x5bd1e995); e ^= e >>> 13; } return (a >>> 0) * 1048576 + ((e >>> 0) & 1048575); };
        /** l'état pour réfléchir (rapide) */
        const open = s => { const T = tab(s.v), z = {b: Int8Array.from(s.b), T, turn: s.turn, quiet: s.quiet, max: s.max, cit: s.cit, mod: s.mod, safe: s.safe >= 0, hs: s.hs, k: [0, 0], n: [0, 0], val: VAL[s.mod ? 'neuf' : s.v], up: UP[s.mod ? 'neuf' : T.wrap ? 'rond' : 'carre'], first: null}; for (const p of s.b) if (p) kind(p) === K ? z.k[side(p)]++ : z.n[side(p)]++; return z; };
        /** le roi tout seul peut-il prendre aussitôt la dernière pièce de l'autre ? */
        const grab = z => { for (let i = 0; i < z.T.n; i++) if (z.b[i] === mk(K, z.turn)) return z.T.hop[K][i].some(q => z.b[q] && side(z.b[q]) !== z.turn && kind(z.b[q]) !== K); return false; };
        const WIN = [{winner: 0}, {winner: 1}], NUL = {winner: -1};
        const G9 = {
            legal: z => { if (z.first) { const l = z.first; z.first = null; return l; } return gen(z); }, noisy: z => gen(z, true), order: m => m.o, same: (a, b) => a.f === b.f && a.t === b.t, key: z => hash(z.b, z.turn), history: z => z.hs, margin: 90,
            play(z, m) { const {b} = z, p = b[m.f], u = {p, x: m.x, q: z.quiet}; b[m.f] = 0; if (m.t >= z.T.n) z.safe = true; else { const pr = promo(z, p, m.t); b[m.t] = pr ? mk(pr, z.turn) : p; } if (m.x) kind(m.x) === K ? z.k[1 - z.turn]-- : z.n[1 - z.turn]--; z.quiet = m.x || kind(p) === P ? 0 : z.quiet + 1; z.turn = 1 - z.turn; return u; },
            undo(z, m, u) { z.turn = 1 - z.turn; z.b[m.f] = u.p; if (m.t >= z.T.n) z.safe = false; else z.b[m.t] = u.x; if (u.x) kind(u.x) === K ? z.k[1 - z.turn]++ : z.n[1 - z.turn]++; z.quiet = u.q; },
            result(z) {
                if (!z.k[0]) return WIN[1]; if (!z.k[1]) return WIN[0]; const a = z.turn, o = 1 - a; if (z.safe || (!z.n[0] && !z.n[1])) return NUL;
                if (!z.n[o]) return WIN[a]; if (!z.n[a] && !(z.n[o] === 1 && grab(z))) return WIN[o]; return z.quiet >= z.max ? NUL : null;
            },
            evaluate(z) {
                const {b, T, val, up} = z, n = T.n, M = [0, 0], A = [0, 0], kg = [-1, -1]; for (let i = 0; i < n; i++) if (b[i] && kind(b[i]) === K) kg[side(b[i])] = i;
                for (let i = 0; i < n; i++) { const p = b[i]; if (!p) continue; const k = kind(p), w = side(p); if (k === K) continue; M[w] += val[k]; A[w] += z.nz[i]; if (k === P) { A[w] += up[Math.min(6, steps(T, p, i))]; continue; } const d = T.dist[i][kg[1 - w]]; A[w] += T.pst[k] ? T.pst[k][i] : 0; if (d < 7) A[w] += (7 - d) * 3; }
                const diff = M[0] - M[1]; let v = diff + A[0] - A[1] + diff * 500 / (M[0] + M[1] + 500);
                for (const w of [0, 1]) if (M[1 - w] < 700) v += (w ? -1 : 1) * (8 - Math.min(8, T.dist[kg[0]][kg[1]])) * (diff * (w ? -1 : 1) > 0 ? 5 : -2); // en fin de partie, le roi du plus fort s'approche
                v *= 1 - z.quiet / (2 * z.max); return z.turn ? -v : v; // une avance qui ne sert à rien vaut de moins en moins : le plus fort doit prendre ou pousser un pion
            },
            depth: {facile: 1, moyen: 3, difficile: 7}, ms: {facile: 120, moyen: 450, difficile: 1100},
        };
        const brain = RE ? RE.make(G9) : null;
        const pub = m => ({f: m.f, t: m.t}), legal = s => gen(open(s)).map(pub);
        /** après ce coup, mon roi peut-il être pris ? */
        const exposes = (z, m) => { const u = G9.play(z, m), bad = !z.safe && gen(z, true).some(q => kind(q.x) === K); G9.undo(z, m, u); return bad; };
        /** le roi du camp qui joue est-il menacé ? {king, from: [cases d'où il est attaqué]} ou null */
        const threat = (s, w = s.turn) => { const z = open(s); z.turn = 1 - w; const L = gen(z, true).filter(m => kind(m.x) === K); return L.length ? {king: L[0].t, from: L.map(m => m.f)} : null; };
        const saved = s => { const z = open(s); return gen(z).some(m => kind(m.x) === K || !exposes(z, m)); };

        /* les mots : une phrase entière pour chaque pièce (le « fou » est le courrier des pièces d'aujourd'hui) */
        const word = (s, t) => (t === C && s.mod ? 11 : t);
        const NAME = ['', 'Le roi', 'La reine', 'L’éléphant', 'Le cavalier', 'La tour', 'Le pion', 'Le courrier', 'Le sage', 'Le bouffon', 'La dame', 'Le fou'];
        const MINE = ['', 'Mon roi en {a}', 'Ma reine en {a}', 'Mon éléphant en {a}', 'Mon cavalier en {a}', 'Ma tour en {a}', 'Mon pion en {a}', 'Mon courrier en {a}', 'Mon sage en {a}', 'Mon bouffon en {a}', 'Ma dame en {a}', 'Mon fou en {a}'];
        const MOVES = ['', 'le roi va de {a} en {b}', 'la reine va de {a} en {b}', 'l’éléphant va de {a} en {b}', 'le cavalier va de {a} en {b}', 'la tour va de {a} en {b}', 'le pion va de {a} en {b}', 'le courrier va de {a} en {b}', 'le sage va de {a} en {b}', 'le bouffon va de {a} en {b}', 'la dame va de {a} en {b}', 'le fou va de {a} en {b}'];
        const TAKES = ['', 'le roi, de {a}, prend en {b}', 'la reine, de {a}, prend en {b}', 'l’éléphant, de {a}, prend en {b}', 'le cavalier, de {a}, prend en {b}', 'la tour, de {a}, prend en {b}', 'le pion, de {a}, prend en {b}', 'le courrier, de {a}, prend en {b}', 'le sage, de {a}, prend en {b}', 'le bouffon, de {a}, prend en {b}', 'la dame, de {a}, prend en {b}', 'le fou, de {a}, prend en {b}'];
        const TAKE = ['', 'Prendre le roi en {b} et gagner', 'Prendre la reine en {b}', 'Prendre l’éléphant en {b}', 'Prendre le cavalier en {b}', 'Prendre la tour en {b}', 'Prendre le pion en {b}', 'Prendre le courrier en {b}', 'Prendre le sage en {b}', 'Prendre le bouffon en {b}', 'Prendre la dame en {b}', 'Prendre le fou en {b}'];
        const GONE = ['', '', 'La reine est prise.', 'L’éléphant est pris.', 'Le cavalier est pris.', 'La tour est prise.', 'Le pion est pris.', 'Le courrier est pris.', 'Le sage est pris.', 'Le bouffon est pris.', 'La dame est prise.', 'Le fou est pris.'];
        const HOW = ['', 'Le roi avance d’une case, dans tous les sens.', 'La reine avance d’une seule case, en biais.', 'L’éléphant saute à la deuxième case en biais, même par-dessus une pièce.', 'Le cavalier avance de deux cases tout droit, puis d’une de côté, en sautant par-dessus les pièces.', 'La tour va tout droit, aussi loin qu’elle veut.', 'Le pion avance d’une case et prend en biais.', 'Le courrier va en biais, aussi loin qu’il veut.', 'Le sage avance d’une case, dans tous les sens.', 'Le bouffon avance d’une case tout droit, jamais en biais.', 'La dame va tout droit ou en biais, aussi loin qu’elle veut.', 'Le fou va en biais, aussi loin qu’il veut.'];

        /* la géométrie : les mêmes places pour toucher et pour dessiner */
        const GEO = {};
        function geo(c) {
            const v = c.variant, named = c.names !== false, key = v + named; if (GEO[key]) return GEO[key]; const T = tab(v), z = {v, T, wrap: T.wrap, W: T.W, H: T.H, n: T.n, named};
            if (T.wrap) {
                // quatre cercles autour d'un trou ; les noms des rois et des reines dans les quatre coins, le nom de la pièce choisie dessous
                Object.assign(z, {size: [1000, 1040], cx: 500, cy: 484, R0: 160, RW: 77.5, r: 35, cit: 52, line: 1000, wide: 500}); z.polar = (x, y) => { const a = (-90 + (y + .5) * 22.5) * Math.PI / 180, q = z.R0 + (x + .5) * z.RW; return [z.cx + Math.cos(a) * q, z.cy + Math.sin(a) * q]; };
                z.XY = i => (i >= T.n ? [z.cx, z.cy + (i === T.n ? z.cit : -z.cit)] : z.polar(i % 4, i >> 2)); z.name = i => (i >= T.n ? '' : `${'ABCD'[i % 4]}${(i >> 2) + 1}`); z.plate = [[12, 948], [786, 948], [12, 6], [786, 6]]; z.pw = 200; z.ph = 72;
            } else {
                const S9 = v === 'courrier' ? 78 : 104, X0 = v === 'courrier' ? 42 : 96, top = named ? 104 : 14, ph = 74, low = top + S9 * 8 + 54; Object.assign(z, {S: S9, X0, Y0: top, r: S9 * .45, pw: v === 'courrier' ? 340 : 330, ph, line: (named ? low + ph + 14 : low) + 34}); z.size = [1000, z.line + 32];
                const x1 = X0 + S9 * T.W - z.pw; z.plate = [[X0, low], [x1, low], [X0, 8], [x1, 8]];
                z.XY = i => [X0 + (i % T.W + .5) * S9, top + (Math.floor(i / T.W) + .5) * S9]; z.name = i => `${String.fromCharCode(65 + i % T.W)}${T.H - Math.floor(i / T.W)}`;
            }
            return (GEO[key] = z);
        }
        /** le chemin d'un coup, en points de dessin. Rond : la pièce glisse le long de son cercle, du côté où le passage était libre (b : les cases avant le coup). */
        function path(m, c, b) {
            const z = geo(c); if (!z.wrap || m.t >= z.n) return [z.XY(m.f), z.XY(m.t)];
            const x0 = m.f % 4, y0 = m.f >> 2, x1 = m.t % 4, d = ((m.t >> 2) - y0 + 16) % 16; let k = d > 8 ? d - 16 : d;
            if (x0 === x1 && b) { const free = (u, len) => { for (let j = 1; j < len; j++) if (b[((y0 + u * j + 16) % 16) * 4 + x0]) return false; return true; }, up = free(1, d), dn = free(-1, 16 - d); if (up !== dn) k = up ? d : d - 16; }
            const L = Math.max(2, Math.abs(k) * 5); return Array.from({length: L + 1}, (_, h) => z.polar(x0 + (x1 - x0) * h / L, y0 + k * h / L));
        }
        /** la pièce choisie : « 12 », ou « 12>34 » quand on vient de prévenir que 34 laisse prendre le roi */
        const chosen = sel => { const m = /^(\d+)(?:>(\d+))?$/.exec(String(sel ?? '')); return m ? {from: Number(m[1]), warn: m[2] == null ? null : Number(m[2])} : {from: null, warn: null}; };
        const names = c => (c.players || []).map(p => p.name || '');

        API.echecsdavant = {
            size: c => geo(c).size,
            create(c, X) {
                const v = c.variant, mod = v === 'rond' && c.army === 'aujourdhui', b = start(v, mod);
                return {v, mod, cit: v === 'rond' && !!c.citadel, b, turn: 0, quiet: 0, max: Number(c.quiet) || 60, safe: -1, hs: [hash(b, 0)], cap: [[], []], who: Array.from({length: 4}, (_, i) => X?.people?.[i]?.name || ''), win: -1, end: '', over: false};
            },
            legal,
            play(s, m, c) {
                const T = tab(s.v), w = s.turn, o = 1 - w, p = s.b[m.f], far = path(m, c, s.b).length; let x = 0, pr = 0; const stop = (end, win) => { s.end = end; s.win = win; s.over = true; };
                s.b[m.f] = 0; if (m.t >= T.n) s.safe = w; else { x = s.b[m.t]; pr = promo({T, mod: s.mod}, p, m.t); s.b[m.t] = pr ? mk(pr, w) : p; if (x) s.cap[w].push(x); }
                s.quiet = x || kind(p) === P ? 0 : s.quiet + 1; if (!s.quiet) s.hs = []; s.turn = o; const h = hash(s.b, o); s.hs.push(h);
                const z = open(s), r = G9.result(z);
                if (kind(x) === K) stop('roi', w); else if (s.safe >= 0) stop('abri', -1); else if (!z.n[0] && !z.n[1]) stop('rois', -1); else if (r && r.winner >= 0) stop('nu', r.winner);
                else if (!gen(z).length) stop('bloque', w); else if (s.hs.filter(q => q === h).length >= 3) stop('trois', -1); else if (s.quiet >= s.max) stop('calme', -1);
                return {anim: {ms: T.wrap ? 240 + 16 * far : 320}, snd: x ? 'prise' : 'pose', say: s.over ? null : pr ? (pr === Q ? 'Le pion est arrivé : il devient une dame.' : 'Le pion est arrivé : il devient une reine.') : x ? GONE[word(s, kind(x))] : null};
            },
            ai(s, c, level, X) {
                const z = open(s), L = mix(gen(z), X.rand), king = L.find(m => kind(m.x) === K); if (king) return pub(king); if (!L.length) return null;
                const ok = L.filter(m => !exposes(z, m)); z.first = ok.length ? ok : L; z.nz = Uint8Array.from({length: z.b.length}, () => X.rand() * 6); // un petit goût pour certaines cases, tiré à chaque coup : les parties ne se ressemblent pas
                // tant qu'il n'est pas en retard, il ne rejoue pas une position déjà vue
                const v = i => s.b.reduce((n, p) => n + (p && kind(p) !== K && side(p) === i ? z.val[kind(p)] : 0), 0), fresh = v(s.turn) < v(1 - s.turn) - 150 ? [] : z.first.filter(m => { const u = G9.play(z, m), h = hash(z.b, z.turn); G9.undo(z, m, u); return !s.hs.includes(h); }); if (fresh.length) z.first = fresh;
                const m = brain.bestMove(z, {level, rand: X.rand, ms: X.ms}).move; return m ? pub(m) : pub(L[0]); // X.ms : un temps plus court, pour les essais
            },
            result(s, c) {
                const n = names(c), w = s.win, o = w < 0 ? 0 : 1 - w, king = c.names === false ? '' : s.who[o * 2];
                const text = s.end === 'roi' ? (king ? ['Le roi {king} est pris : {name} gagne la partie.', {king, name: n[w]}] : ['Le roi est pris : {name} gagne la partie.', {name: n[w]}])
                    : s.end === 'nu' ? ['{other} n’a plus que son roi : {name} gagne la partie.', {other: n[o], name: n[w]}] : s.end === 'bloque' ? ['{other} ne peut plus bouger : {name} gagne la partie.', {other: n[o], name: n[w]}]
                    : s.end === 'abri' ? ['Le roi de {name} est à l’abri dans la citadelle : partie nulle.', {name: n[s.safe]}] : s.end === 'rois' ? 'Il ne reste que les deux rois : partie nulle.'
                    : s.end === 'trois' ? 'La même position est revenue trois fois : partie nulle.' : ['{n} coups sans prise ni pion avancé : partie nulle.', {n: s.max}];
                return {win: w < 0 ? [] : [w], draw: w < 0, text};
            },
            status(s, c, noms) {
                const name = noms[s.turn], h = threat(s); if (!h) return ['Au tour de {name}', {name}]; if (c.players?.[s.turn]?.ai) return ['Au tour de {name} : son roi est menacé.', {name}];
                return saved(s) ? ['{name}, ton roi est menacé : protège-le tout de suite, ou il sera pris.', {name}] : ['{name}, ton roi est menacé, et plus aucun coup ne le sauve.', {name}];
            },
            tell(s, m, c) {
                const z = geo(c), p = s.b[m.f], k = word(s, kind(p)), a = z.name(m.f), b = z.name(m.t); if (m.t >= z.n) return ['le roi entre dans la citadelle, depuis {a}', {a}];
                const pr = promo({T: tab(s.v), mod: s.mod}, p, m.t); if (pr) return [pr === Q ? 'le pion arrive en {b} et devient une dame' : 'le pion arrive en {b} et devient une reine', {b}]; return [(s.b[m.t] ? TAKES : MOVES)[k], {a, b}];
            },
            points(s, c, sel) {
                const z = geo(c), L = legal(s), {from, warn} = chosen(sel), out = [], put = (i, k, label) => { const [x, y] = z.XY(i); out.push({id: String(i), x, y, r: i >= z.n ? 54 : z.r, k, label}); };
                if (from != null) for (const m of L) if (m.f === from) { const x = m.t < z.n ? s.b[m.t] : 0, b = z.name(m.t); put(m.t, c.help === false || m.t === warn ? 'pick' : x ? 'take' : 'go', m.t === warn ? ['Aller quand même en {b}', {b}] : m.t >= z.n ? 'Entrer dans la citadelle' : x ? [TAKE[word(s, kind(x))], {b}] : ['Aller en {b}', {b}]); }
                for (const i of new Set(L.map(m => m.f))) { const k = kind(s.b[i]), who = c.names === false ? '' : k === K ? s.who[s.turn * 2] : k === G || k === Q ? s.who[s.turn * 2 + 1] : '', a = z.name(i); put(i, i === from ? 'sel' : 'pick', who && (k === K || i === queen(s, s.turn)) ? [k === K ? 'Mon roi, {name}, en {a}' : k === Q ? 'Ma dame, {name}, en {a}' : 'Ma reine, {name}, en {a}', {name: who, a}] : [MINE[word(s, k)], {a}]); }
                return out;
            },
            tap(s, c, id, sel) {
                const i = Number(id), z = geo(c), L = legal(s), {from, warn} = chosen(sel), p = i < z.n ? s.b[i] : 0;
                if (p && side(p) === s.turn) { if (i === from) return {sel: warn == null ? null : String(i)}; return L.some(m => m.f === i) ? {sel: String(i), say: HOW[word(s, kind(p))]} : {sel: null, say: 'Cette pièce ne peut pas bouger pour l’instant.'}; }
                const m = from == null ? null : L.find(q => q.f === from && q.t === i); if (!m) return {sel: null};
                if (c.warn !== false && warn !== i && kind(p) !== K) { const y = open(s); if (exposes(y, {...m, x: p}) && gen(y).some(q => kind(q.x) === K || !exposes(y, q))) return {sel: `${from}>${i}`, say: 'Attention, ce coup laisse prendre ton roi. Touche encore cette case pour y aller quand même.'}; }
                return {move: m};
            },
            // pour le dessin et les essais
            K, G, E, N, R, P, C, S, F, Q, NAME, HOW, word, kind, side, mk, tab, geo, path, chosen, threat, start, gate: w => GATE[w], queen: (s, w) => queen(s, w), hash, open, gen,
        };
        /** la reine qui porte le nom de l'ancêtre : la première trouvée du camp (un pion devenu reine n'en a pas) */
        function queen(s, w) { return s.b.findIndex(p => p && side(p) === w && (kind(p) === G || kind(p) === Q)); }
    }

    /* ═════════ 🔢 Le combat des nombres (la rithmomachie) : faire le nombre entouré, ou la vraie partie ═════════ */
    {
        // le plateau : 16 cases de long (x), 8 de large (y) ; case = 16 y + x. Les nombres pairs partent de x = 0, les impairs de x = 15.
        const NC = 128, DIR = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], at = (i, a, b) => { const x = (i & 15) + a, y = (i >> 4) + b; return x < 0 || x > 15 || y < 0 || y > 7 ? -1 : y * 16 + x; };
        const LINES = Array.from({length: NC}, (_, i) => DIR.map(([a, b]) => [1, 2, 3].map(q => at(i, a * q, b * q)).filter(z => z >= 0)));
        const REACH = [1, 2, 3, 3], PYR = [91, 190]; // rond, triangle, carré, pyramide : une, deux ou trois cases au plus
        /** les nombres d'un camp : 8 ronds, 8 triangles, 8 carrés, tous tirés de 2, 4, 6, 8 ou de 3, 5, 7, 9 */
        const nums = w => { const N = w ? [3, 5, 7, 9] : [2, 4, 6, 8]; return [[...N, ...N.map(n => n * n)], [...N.map(n => n * (n + 1)), ...N.map(n => (n + 1) ** 2)], [...N.map(n => (n + 1) * (2 * n + 1)), ...N.map(n => (2 * n + 1) ** 2)]]; };
        const ORD = [4, 0, 5, 1, 2, 6, 3, 7]; // départ simplifié : l'ordre des pions sur la largeur
        /** le départ ancien, en fourche : quatre rangées depuis le bord, chaque nombre avec sa forme (r, t, c) */
        const FORK = ['c289 c169 - - - - c81 c25|c153 c91 t49 t42 t20 t25 c45 c15|t81 t72 r64 r36 r16 r4 t6 t9|- - r8 r6 r4 r2 - -', 'c361 c225 - - - - c121 c49|c190 c120 t64 t56 t30 t36 c66 c28|t100 t90 r81 r49 r25 r9 t12 t16|- - r9 r7 r5 r3 - -'].map(q => q.split('|').map(r => r.split(' ')));
        const op = (a, b, t, all) => (a + b === t ? 1 : Math.abs(a - b) === t ? 2 : all && a * b === t ? 3 : all && (a === b * t || b === a * t) ? 4 : 0);
        const FITS = new Map();
        /** pour chaque pion f et chaque pion adverse e : null (son nombre ne se fait pas), ou {same (même nombre), by: les pions qui aident} */
        function table(P, all) {
            const key = `${all ? 4 : 2}:${P.map(p => p.n).join()}`; let F = FITS.get(key); if (F) return F;
            F = P.map((a, f) => P.map(e => { if (a.w === e.w) return null; const by = []; P.forEach((g, i) => { if (g.w === a.w && i !== f && op(a.n, g.n, e.n, all)) by.push(i); }); return a.n === e.n || by.length ? {same: a.n === e.n, by} : null; }));
            if (FITS.size > 30) FITS.clear(); FITS.set(key, F); return F;
        }
        /* les nombres écrits : d'aujourd'hui ou romains */
        const ROM = [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
        const roman = n => { let o = ''; for (const [v, r] of ROM) while (n >= v) { o += r; n -= v; } return o; };
        /** un nombre romain long, sur deux ou trois lignes : on coupe entre les centaines, les dizaines et les unités (CC · LXXX · IX), jamais au milieu */
        const cut = n => { const s = String(n), p = [...s].map((q, i) => roman(q * 10 ** (s.length - 1 - i))).filter(Boolean), two = p.slice(1).map((_, i) => [p.slice(0, i + 1).join(''), p.slice(i + 1).join('')]).sort((a, b) => Math.max(...a.map(q => q.length)) - Math.max(...b.map(q => q.length)))[0]; return p.length < 2 ? p : p.length > 2 && Math.max(...two.map(q => q.length)) > 5 ? p : two; };
        const fig = (n, c) => (c.digits === 'romains' && !c.years && n > 0 && n < 4000 ? roman(n) : String(n)), wide = n => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
        /** le calcul écrit : « 9 + 16 = 25 » ; sans deuxième pion : « 25 = 25 » */
        const sum = (a, b, t, c) => { if (b == null) return `${fig(a, c)} = ${fig(t, c)}`; const x = Math.max(a, b), y = Math.min(a, b), k = op(a, b, t, c.ops === '4'); return `${fig(x, c)} ${['+', '+', '−', '×', '÷'][k]} ${fig(y, c)} = ${fig(t, c)}`; };

        /* la vraie partie, pour réfléchir */
        const GOAL = {pions: c => Number(c.goal) || 5, somme: (c, y) => (y ? [5000, 10000, 15000] : [200, 400, 800])[(Number(c.total) || 2) - 1], suite: () => 0};
        const hash = z => { let a = 7 + z.turn, e = 3; const {b} = z; for (let i = 0; i < NC; i++) { a = Math.imul(a ^ b[i], 16777619); e = Math.imul(e ^ (b[i] + i), 0x5bd1e995); e ^= e >>> 13; } return (a >>> 0) * 1048576 + ((e >>> 0) & 1048575); };
        /** trois pions du camp w côte à côte, dans la moitié d'en face, dont les nombres font une suite ; rend les trois cases */
        const PROG = (a, m, z) => a !== z && (2 * m === a + z || m * m === a * z);
        const good = (b, P, w, j) => j >= 0 && b[j] > 0 && P[b[j] - 1].w === w && (w ? (j & 15) < 8 : (j & 15) > 7);
        /** … parmi celles qui passent par la case i */
        function row(b, P, w, i) {
            if (!good(b, P, w, i)) return null;
            for (const [x, y] of [[1, 0], [0, 1], [1, 1], [1, -1]]) for (let k = 0; k < 3; k++) { const q = [-k, 1 - k, 2 - k].map(d => at(i, x * d, y * d)); if (q.every(j => good(b, P, w, j)) && PROG(P[b[q[0]] - 1].n, P[b[q[1]] - 1].n, P[b[q[2]] - 1].n)) return q; }
            return null;
        }
        const open = (s, c) => { const z = {b: Uint8Array.from(s.b), P: s.P, F: table(s.P, c.ops === '4'), turn: s.turn, quiet: s.quiet, max: s.max, cnt: s.cnt.slice(), sum: s.sum.slice(), goal: s.goal, how: s.how, on: new Uint8Array(s.P.length), pos: new Int16Array(s.P.length), won: -1, hs: s.hs || []}; for (const e of s.b) if (e) z.on[e - 1] = 1; return z; };
        const takes = (z, f, e) => { const h = z.F[f][e]; if (!h) return false; if (h.same) return true; for (const g of h.by) if (z.on[g]) return true; return false; };
        function gen(z, caps) {
            const {b, P, turn} = z, out = [];
            for (let i = 0; i < NC; i++) { const f = b[i] - 1; if (f < 0 || P[f].w !== turn) continue; const r = REACH[P[f].k];
                for (const L of LINES[i]) for (let q = 0; q < r && q < L.length; q++) { const j = L[q], e = b[j] - 1; if (e < 0) { if (!caps) out.push({f: i, t: j, o: turn ? i % 16 - j % 16 : j % 16 - i % 16}); continue; } if (P[e].w !== turn && takes(z, f, e)) out.push({f: i, t: j, o: 1e5 + (z.how === 'somme' ? P[e].n * 10 : 0) - P[f].n}); break; } }
            return out;
        }
        const WIN = [{winner: 0}, {winner: 1}], NUL = {winner: -1};
        /** les suites que chaque camp peut faire avec ses pions */
        const TRIO = new WeakMap(); const trios = P => { let t = TRIO.get(P); if (t) return t; t = [[], []]; for (const w of [0, 1]) { const I = P.map((p, i) => i).filter(i => P[i].w === w); for (const m of I) for (const a of I) for (const z of I) if (a !== m && z !== m && P[a].n < P[z].n && PROG(P[a].n, P[m].n, P[z].n)) t[w].push([a, m, z]); } TRIO.set(P, t); return t; };
        const far = (i, j) => Math.max(Math.abs((i & 15) - (j & 15)), Math.abs((i >> 4) - (j >> 4)));
        const G8 = {
            legal: z => { const l = z.first; z.first = null; return l || gen(z); }, noisy: z => gen(z, true), order: m => m.o, same: (a, b) => a.f === b.f && a.t === b.t, key: hash, history: z => z.hs, margin: 40,
            play(z, m) { const {b, P} = z, u = {x: b[m.t], q: z.quiet}, w = z.turn; b[m.t] = b[m.f]; b[m.f] = 0; if (u.x) { z.on[u.x - 1] = 0; z.cnt[w]++; z.sum[w] += P[u.x - 1].n; z.quiet = 0; } else z.quiet++; if (z.how === 'suite' && row(b, P, w, m.t)) z.won = w; z.turn = 1 - w; return u; },
            undo(z, m, u) { const {b, P} = z, w = 1 - z.turn; z.turn = w; b[m.f] = b[m.t]; b[m.t] = u.x; if (u.x) { z.on[u.x - 1] = 1; z.cnt[w]--; z.sum[w] -= P[u.x - 1].n; } z.quiet = u.q; z.won = -1; },
            result(z) {
                const {cnt, sum: q, goal} = z; if (z.won >= 0) return WIN[z.won]; const v = z.how === 'somme' ? q : cnt; if (goal) { if (v[0] >= goal) return WIN[0]; if (v[1] >= goal) return WIN[1]; }
                return z.quiet >= z.max ? (v[0] === v[1] ? NUL : WIN[v[0] > v[1] ? 0 : 1]) : null;
            },
            evaluate(z) {
                const {b, P, F, on, pos, cnt, sum: q, how} = z, n = P.length; for (let i = 0; i < NC; i++) if (b[i]) pos[b[i] - 1] = i;
                const need = (p, t) => { const d = far(pos[p], t), r = REACH[P[p].k]; return d <= r ? 0 : Math.ceil((d - r) / r); }, k = how === 'somme' ? 500 / z.goal : 0;
                let v = how === 'somme' ? (q[0] - q[1]) * k : (cnt[0] - cnt[1]) * (how === 'suite' ? 45 : 100);
                for (let i = 0; i < n; i++) if (on[i]) { const x = pos[i] & 15; v += P[i].w ? -Math.min(9, 15 - x) - z.nz[pos[i]] : Math.min(9, x) + z.nz[pos[i]]; } // avancer un peu, sinon chacun reste chez soi ; nz : un petit goût pour certaines cases, tiré à chaque coup
                // chaque pion d'en face : combien de coups me manque-t-il pour le prendre ?
                for (let e = 0; e < n; e++) { if (!on[e]) continue; const t = pos[e]; let best = 9; for (let f = 0; f < n && best; f++) if (on[f] && F[f][e]) { const c = need(f, t); if (c < best && takes(z, f, e)) best = c; } if (best < 9) { const g = (k ? P[e].n * k * .3 : 28) / (1.5 + best); v += P[e].w ? g : -g; } }
                if (how === 'suite') { const T3 = trios(P); for (const w of [0, 1]) { let best = 99; for (const [a, m, y] of T3[w]) { if (!on[a] || !on[m] || !on[y]) continue; let c = 0; for (const p of [a, m, y]) { const x = pos[p] & 15, d = w ? x - 7 : 8 - x; if (d > 0) c += Math.ceil(d / REACH[P[p].k]); } c += Math.max(0, far(pos[a], pos[m]) - 1) / REACH[P[a].k] + Math.max(0, far(pos[y], pos[m]) - 1) / REACH[P[y].k]; if (c < best) best = c; } if (best < 99) v += (w ? -1 : 1) * 260 / (1 + best); } }
                return z.turn ? -v : v;
            },
            depth: {facile: 1, moyen: 2, difficile: 5}, ms: {facile: 120, moyen: 400, difficile: 1100},
        };
        const brain = RE ? RE.make(G8) : null;

        /* faire le nombre : les façons de prendre le pion entouré, sans regarder les places */
        /** les façons du camp w de faire le nombre du pion e : [case] ou [case, case] */
        function ways(s, c, w, e) {
            const F = table(s.P, c.ops === '4'), pos = new Map(); s.b.forEach((x, i) => { if (x) pos.set(x - 1, i); }); const out = [];
            for (const f of pos.keys()) { const h = s.P[f].w === w ? F[f][e] : null; if (!h) continue; if (h.same) out.push([pos.get(f)]); for (const g of h.by) if (g > f && pos.has(g)) out.push([pos.get(f), pos.get(g)]); }
            return out;
        }
        /** le pion suivant à prendre : au hasard, parmi ceux qui se font avec deux pions ; rien : la partie s'arrête */
        function next(s, c, X) {
            const w = s.turn, L = s.b.map((x, i) => (x && s.P[x - 1].w !== w ? i : -1)).filter(i => i >= 0).map(i => [i, ways(s, c, w, s.b[i] - 1)]), two = L.filter(([, q]) => q.some(k => k.length === 2)), fresh = two.filter(([i]) => !s.seen.includes(s.b[i] - 1)), kin = ['mort', 'ne', 'age'].map(k => fresh.filter(([i]) => s.P[s.b[i] - 1].q === k)).find(l => l.length), from = kin ? kin : fresh.length ? fresh : two.length ? two : L.filter(([, q]) => q.length);
            s.tries = 0; if (!from.length) { s.aim = -1; s.over = true; return; } s.aim = from[Math.floor(X.rand() * from.length)][0]; s.seen.push(s.b[s.aim] - 1);
        }

        /* les mots */
        const MINE = ['Mon rond {n} en {a}', 'Mon triangle {n} en {a}', 'Mon carré {n} en {a}', 'Ma pyramide {n} en {a}'], GO = ['le rond {n} va de {a} en {b}', 'le triangle {n} va de {a} en {b}', 'le carré {n} va de {a} en {b}', 'la pyramide {n} va de {a} en {b}'], GET = ['le rond {n} prend en {b} : {sum}', 'le triangle {n} prend en {b} : {sum}', 'le carré {n} prend en {b} : {sum}', 'la pyramide {n} prend en {b} : {sum}'];
        const LIFE = {age: 'Mon rond {n} en {a} : les années vécues par {name}', ne: 'Mon triangle {n} en {a} : la naissance de {name}', mort: 'Mon carré {n} en {a} : la mort de {name}'}, SOLO = ['Mon rond {n}', 'Mon triangle {n}', 'Mon carré {n}', 'Ma pyramide {n}'];
        const WHO = {age: '{n} : les années vécues par {name}', ne: '{n} : l’année de naissance de {name}', mort: '{n} : l’année de la mort de {name}'}, WON = {age: 'Pris : {sum}, les années vécues par {name}.', ne: 'Pris : {sum}, l’année de naissance de {name}.', mort: 'Pris : {sum}, l’année de la mort de {name}.'};
        const LET = 'ABCDEFGH', name = i => `${LET[i >> 4]}${(i & 15) + 1}`, mine = (s, i, c) => { const p = s.P[s.b[i] - 1], v = {n: fig(p.n, c), a: name(i)}, solo = s.mode === 'essai'; return p.q ? [(solo ? WHO : LIFE)[p.q], {...v, name: p.who}] : [(solo ? SOLO : MINE)[p.k], v]; };
        const who = (p, c) => (p.q ? [WHO[p.q], {n: fig(p.n, c), name: p.who}] : null);
        /** ce coup prend-il ? {e, g (la case du pion qui aide, ou −1), sum} ou null */
        function prise(s, m, c) { const e = s.b[m.t] - 1, f = s.b[m.f] - 1; if (e < 0) return null; const h = table(s.P, c.ops === '4')[f][e], g = h?.same ? -1 : h ? s.b.findIndex(x => x && h.by.includes(x - 1)) : -1; return {e, g, sum: sum(s.P[f].n, g < 0 ? null : s.P[s.b[g] - 1].n, s.P[e].n, c)}; }
        const won = (p, q) => (p.q ? [WON[p.q], {sum: q, name: p.who}] : ['Pris : {sum}.', {sum: q}]);

        const GEO = {};
        /** debout : le camp pair en bas ; couché : le camp pair à gauche. Une case porte toujours le même nom.
         * La vraie partie montre tout le plateau ; pour faire le nombre, on ne voit que les deux camps, plus gros, et le nombre au milieu. */
        function geo(c) {
            const up = c.sens === 'debout', game = c.mode === 'partie', n = c.start === 'fourche' ? 4 : 3, key = [up, game, n].join(); if (GEO[key]) return GEO[key]; const z = {up, game, n, name};
            if (game) { const sx = up ? 114 : 59, sy = up ? 100 : 59, X0 = up ? 44 : 34, Y0 = 12, w = sx * (up ? 8 : 16), h = sy * (up ? 16 : 8); Object.assign(z, {sx, sy, X0, Y0, w, h, r: up ? 44 : 26, size: [1000, Y0 + h + 46]}); z.XY = i => (up ? [X0 + ((i >> 4) + .5) * sx, Y0 + (15.5 - (i & 15)) * sy] : [X0 + ((i & 15) + .5) * sx, Y0 + ((i >> 4) + .5) * sy]); }
            else if (up) { const sx = 118, sy = 108, X0 = 20, h = n * sy, mid = 330; Object.assign(z, {sx, sy, X0, bw: 8 * sx, bh: h, r: 47, box: [[X0, 12 + h + mid], [X0, 12]], pan: [X0, 12 + h, 8 * sx, mid], size: [1000, 12 + 2 * h + mid + 22]}); z.XY = i => { const x = i & 15; return [X0 + ((i >> 4) + .5) * sx, 12 + (x > 7 ? 15.5 - x : n - .5 - x) * sy + (x > 7 ? 0 : h + mid)]; }; }
            else { const sx = n === 4 ? 82 : 98, sy = 92, w = n * sx, x1 = 980 - w; Object.assign(z, {sx, sy, X0: 10, bw: w, bh: 8 * sy, r: n === 4 ? 35 : 40, box: [[10, 12], [x1, 12]], pan: [10 + w + 14, 12, x1 - w - 24, 8 * sy], size: [1000, 12 + 8 * sy + 22]}); z.XY = i => { const x = i & 15; return [x > 7 ? x1 + (x - 16 + n + .5) * sx : 10 + (x + .5) * sx, 12 + ((i >> 4) + .5) * sy]; }; }
            return (GEO[key] = z);
        }
        const plural = (n, one, many) => (n > 1 ? many : one);

        API.nombres = {
            size: c => geo(c).size,
            create(c, X) {
                const game = c.mode === 'partie', folk = c.years ? (X?.people || []).slice(0, 16) : [], P = [], b = Array(NC).fill(0);
                const lists = [0, 1].map(w => nums(w).map((L, k) => L.map(n => ({n, k: k === 2 && n === PYR[w] ? 3 : k, w}))));
                // les années d'un ancêtre : né en (triangle) + les années vécues (rond) = mort en (carré). Vraie partie : les deux camps ont les mêmes ancêtres ; sinon, la mort est chez l'autre, à trouver.
                const life = (p, j, w, o) => { const who = p.name || ''; lists[w][0][j] = {n: p.dy - p.by, k: 0, w, q: 'age', who}; lists[w][1][j] = {n: p.by, k: 1, w, q: 'ne', who}; lists[o][2][j] = {n: p.dy, k: 2, w: o, q: 'mort', who}; };
                folk.forEach((p, i) => { if (!game) life(p, i >> 1, i % 2, 1 - i % 2); else if (i < 8) { life(p, i, 0, 0); life(p, i, 1, 1); } });
                const put = (w, d, y, p) => { P.push(p); b[y * 16 + (w ? 15 - d : d)] = P.length; };
                for (const w of [0, 1]) {
                    if (c.start === 'fourche') { const N = nums(w), left = N.map(L => L.map((n, j) => j)); FORK[w].forEach((r, d) => r.forEach((q, y) => { if (q === '-') return; const k = 'rtc'.indexOf(q[0]), h = left[k].findIndex(j => N[k][j] === Number(q.slice(1))); put(w, d, y, lists[w][k][left[k].splice(h, 1)[0]]); })); }
                    else for (let y = 0; y < 8; y++) [2, 1, 0].forEach(k => put(w, 2 - k, y, lists[w][k][ORD[y]]));
                }
                const s = {mode: game ? 'partie' : 'essai', b, P, turn: 0, cap: [[], []], dit: null, over: false};
                if (game) { s.how = c.win === 'somme' || c.win === 'suite' ? c.win : 'pions'; Object.assign(s, {goal: GOAL[s.how](c, folk.length > 0), cnt: [0, 0], sum: [0, 0], quiet: 0, max: Number(c.quiet) || 60, win: -1, end: '', row: null, hs: []}); s.hs.push(hash(s)); return s; }
                const n = Math.max(1, Math.min(2, (c.players || []).length || 1)); Object.assign(s, {n, total: Number(c.count) || 10, tries: 0, seen: [], done: Array(n).fill(0), pts: Array(n).fill(0), good: Array(n).fill(0)}); next(s, c, X); return s;
            },
            legal(s, c) { return s.mode === 'partie' ? gen(open(s, c)).map(m => ({f: m.f, t: m.t})) : [...ways(s, c, s.turn, s.b[s.aim] - 1).map(k => ({k})), {skip: 1}]; },
            play(s, m, c, X) {
                if (s.mode === 'partie') {
                    const w = s.turn, q = prise(s, m, c), e = q ? s.P[q.e] : null, d = far(m.f, m.t); s.b[m.t] = s.b[m.f]; s.b[m.f] = 0; s.turn = 1 - w; s.quiet = q ? 0 : s.quiet + 1; s.dit = q ? {sum: q.sum, g: q.g, t: m.t} : null;
                    if (q) { s.cap[w].push(q.e); s.cnt[w]++; s.sum[w] += e.n; s.hs = []; } s.hs.push(hash(s)); const stop = (end, win) => { s.end = end; s.win = win; s.over = true; };
                    const v = s.how === 'somme' ? s.sum : s.cnt; if (s.how === 'suite') s.row = row(s.b, s.P, w, m.t);
                    if (s.row) stop('suite', w); else if (s.goal && v[w] >= s.goal) stop(s.how, w); else if (!gen(open(s, c)).length) stop('bloque', w); else if (s.quiet >= s.max) stop('calme', v[0] === v[1] ? -1 : v[0] > v[1] ? 0 : 1);
                    return {anim: {ms: 240 + 70 * d}, snd: q ? 'prise' : 'pose', say: q && !s.over ? won(e, q.sum) : null, g: q ? q.g : -1};
                }
                const w = s.turn, e = s.b[s.aim] - 1, t = s.P[e], N = (m.k || []).map(i => s.P[s.b[i] - 1].n), all = c.ops === '4', ok = N.length === 1 ? N[0] === t.n : N.length === 2 && op(N[0], N[1], t.n, all) > 0;
                const done = () => { s.done[w]++; s.turn = (w + 1) % s.n; s.over = s.done.every(q => q >= s.total); if (!s.over) next(s, c, X); else s.aim = -1; };
                if (m.skip) { s.dit = null; done(); return {say: null, snd: 'pose'}; }
                if (ok) { const q = sum(N[0], N[1] ?? null, t.n, c); s.pts[w] += 3 - s.tries; s.good[w]++; s.cap[w].push(e); s.b[s.aim] = 0; s.dit = {sum: q, k: m.k, t: s.aim, ok: 1}; done(); return {anim: {ms: 500}, say: won(t, q), snd: 'prise', k: m.k}; }
                s.tries++; const list = [...new Set(N.length === 2 ? [N[0] + N[1], Math.abs(N[0] - N[1]), ...(all ? [N[0] * N[1]] : [])] : N)].map(n => fig(n, c)).join(', '); s.dit = {k: m.k, t: s.aim, ok: 0};
                if (s.tries < 3) return {say: ['Ces pions font {list}, pas {n}.', {list, n: fig(t.n, c)}], snd: 'faux', k: m.k};
                const k = ways(s, c, w, e).sort((a, b) => b.length - a.length)[0].map(i => s.P[s.b[i] - 1].n), q = sum(k[0], k[1] ?? null, t.n, c); done(); return {say: ['Trois essais ratés. Une façon de faire : {sum}.', {sum: q}], snd: 'faux', k: m.k};
            },
            ai(s, c, level, X) {
                if (s.mode === 'partie') { const z = open(s, c); z.first = mix(gen(z), X.rand); z.nz = Uint8Array.from({length: NC}, () => X.rand() * 6); const m = brain.bestMove(z, {level, rand: X.rand, ms: X.ms}).move; return m ? {f: m.f, t: m.t} : null; }
                const good = ways(s, c, s.turn, s.b[s.aim] - 1); if (good.length && X.rand() < ({facile: .35, moyen: .6, difficile: .9}[level] ?? .6)) return {k: good[Math.floor(X.rand() * good.length)]};
                // une erreur : deux pions dont le calcul tombe à côté, le plus près possible
                const t = s.P[s.b[s.aim] - 1].n, I = mix(s.b.map((x, i) => (x && s.P[x - 1].w === s.turn ? i : -1)).filter(i => i >= 0), X.rand), n = i => s.P[s.b[i] - 1].n, all = c.ops === '4'; let best = null, gap = Infinity;
                for (const i of I.slice(0, 9)) for (const j of I) if (j !== i && !op(n(i), n(j), t, all)) { const g = Math.min(Math.abs(n(i) + n(j) - t), Math.abs(Math.abs(n(i) - n(j)) - t)); if (g < gap) { gap = g; best = [i, j]; } } return best ? {k: best} : {skip: 1};
            },
            hint(s, c, X) { if (s.mode === 'partie') return API.nombres.ai(s, c, 'difficile', X); const L = ways(s, c, s.turn, s.b[s.aim] - 1), two = L.filter(k => k.length === 2), from = two.length ? two : L; return from.length ? {k: from[Math.floor(X.rand() * from.length)]} : null; },
            result(s, c) {
                const n = (c.players || []).map(p => p.name || ''), w = s.win, o = 1 - w;
                if (s.mode === 'partie') {
                    const text = s.end === 'pions' ? ['{name} a pris {n} pions : c’est gagné.', {name: n[w], n: s.cnt[w]}] : s.end === 'somme' ? ['Les pions pris par {name} font {n} en tout : c’est gagné.', {name: n[w], n: wide(s.sum[w])}] : s.end === 'suite' ? ['{name} aligne {a}, {b} et {c} chez l’adversaire : c’est gagné.', {name: n[w], ...Object.fromEntries(s.row.map((i, k) => ['abc'[k], fig(s.P[s.b[i] - 1].n, c)]))}]
                        : s.end === 'bloque' ? ['{other} ne peut plus bouger : {name} gagne la partie.', {other: n[o], name: n[w]}] : w < 0 ? ['{n} coups sans prise, et personne n’est devant : partie nulle.', {n: s.max}] : ['{n} coups sans prise : {name}, qui est devant, gagne la partie.', {n: s.max, name: n[w]}];
                    return {win: w < 0 ? [] : [w], draw: w < 0, text, pts: s.how === 'somme' ? s.sum.slice() : s.cnt.slice()};
                }
                const P = s.pts, max = Math.max(...P), win = P.map((x, i) => (x === max ? i : -1)).filter(i => i >= 0), v = {name: n[win[0]], p: max, total: s.total * 3, n: s.good[0], of: s.done[0]};
                if (s.n === 1) return {win: max ? [0] : [], pts: P.slice(), text: !max ? ['{name} n’a trouvé aucun nombre cette fois.', v] : s.good[0] > 1 ? ['{name} a trouvé {n} nombres sur {of} : {p} points sur {total}.', v] : [P[0] > 1 ? '{name} a trouvé un seul nombre sur {of} : {p} points sur {total}.' : '{name} a trouvé un seul nombre sur {of} : 1 point sur {total}.', v]};
                return win.length > 1 ? {win: [], draw: true, pts: P.slice(), text: ['Égalité, {a} à {b}.', {a: P[0], b: P[1]}]} : {win, pts: P.slice(), text: ['{name} gagne, {a} à {b}.', {name: n[win[0]], a: max, b: Math.min(...P)}]};
            },
            best: (s, c) => (s.mode === 'essai' && s.n === 1 && s.pts[0] ? {v: s.pts[0] / s.total, label: [plural(s.pts[0], '{p} point sur {total}', '{p} points sur {total}'), {p: s.pts[0], total: s.total * 3}]} : null),
            score: (s, c, i) => (s.mode === 'essai' ? s.pts[i] ?? 0 : s.how === 'somme' ? wide(s.sum[i]) : s.cnt[i]),
            status(s, c, noms) {
                const name = noms[s.turn] || ''; if (s.mode === 'partie') return s.how === 'pions' ? ['Au tour de {name} : le premier à {n} pions pris gagne.', {name, n: s.goal}] : s.how === 'somme' ? ['Au tour de {name} : le premier à {n} gagne.', {name, n: wide(s.goal)}] : ['Au tour de {name} : trois nombres qui se suivent, alignés en face, gagnent.', {name}];
                if (s.aim < 0) return ['Au tour de {name}', {name}]; const p = s.P[s.b[s.aim] - 1], v = {name, n: fig(p.n, c), who: p.who || ''};
                return s.tries ? [s.tries === 1 ? '{name}, fais {n} : encore deux essais.' : '{name}, fais {n} : dernier essai.', v] : [{mort: '{name}, fais {n}, l’année de la mort de {who}.', ne: '{name}, fais {n}, l’année de naissance de {who}.', age: '{name}, fais {n}, les années vécues par {who}.'}[p.q] || '{name}, fais {n} avec tes pions.', v];
            },
            tell(s, m, c) {
                if (s.mode === 'partie') { const p = s.P[s.b[m.f] - 1], q = prise(s, m, c), v = {n: fig(p.n, c), a: name(m.f), b: name(m.t)}; return q ? [GET[p.k], {n: v.n, b: v.b, sum: q.sum}] : [GO[p.k], v]; }
                const t = s.P[s.b[s.aim] - 1].n; if (m.skip) return ['un autre nombre que {n}', {n: fig(t, c)}]; const N = m.k.map(i => s.P[s.b[i] - 1].n), ok = N.length === 1 ? N[0] === t : op(N[0], N[1], t, c.ops === '4');
                return ok ? ['{sum}, c’est juste', {sum: sum(N[0], N[1] ?? null, t, c)}] : ['{a} et {b} ne font pas {n}', {a: fig(N[0], c), b: fig(N[1] ?? N[0], c), n: fig(t, c)}];
            },
            points(s, c, sel) {
                const z = geo(c), out = [], put = (i, k, label) => { const [x, y] = z.XY(i); out.push({id: String(i), x, y, r: z.r, k, label}); }, from = sel == null ? -1 : Number(sel);
                if (s.mode === 'essai') { s.b.forEach((x, i) => { if (x && s.P[x - 1].w === s.turn) put(i, i === from ? 'sel' : 'pick', mine(s, i, c)); }); out.push({id: 'autre', k: 'btn', label: '🎯 Autre nombre'}); return out; }
                const L = API.nombres.legal(s, c), help = c.help !== false;
                if (from >= 0) {
                    for (const m of L) if (m.f === from) { const q = prise(s, m, c), b = name(m.t); put(m.t, !help ? 'pick' : q ? 'take' : 'go', q ? (help ? ['Prendre le {n} en {b} : {sum}', {n: fig(s.P[q.e].n, c), b, sum: q.sum}] : ['Prendre le {n} en {b}', {n: fig(s.P[q.e].n, c), b}]) : ['Aller en {b}', {b}]); }
                    if (!help) for (const i of reach(s, from)) if (!out.some(p => p.id === String(i))) put(i, 'pick', ['Prendre le {n} en {b}', {n: fig(s.P[s.b[i] - 1].n, c), b: name(i)}]); // sans aide : on peut se tromper, et le jeu dit pourquoi
                }
                for (const i of new Set(L.map(m => m.f))) put(i, i === from ? 'sel' : 'pick', mine(s, i, c)); return out;
            },
            tap(s, c, id, sel) {
                if (id === 'autre') return {move: {skip: 1}}; const i = Number(id), from = sel == null ? -1 : Number(sel), p = s.P[s.b[i] - 1], own = p && p.w === s.turn;
                if (s.mode === 'essai') { if (!own) return {sel: null}; if (i === from) return {sel: null}; const t = s.P[s.b[s.aim] - 1]; if (from >= 0) return {move: {k: [from, i]}}; return p.n === t.n ? {move: {k: [i]}} : {sel: String(i), say: ['{a} et quel autre pion, pour faire {n} ?', {a: fig(p.n, c), n: fig(t.n, c)}]}; }
                if (own) return i === from ? {sel: null} : {sel: String(i), say: who(p, c)}; const m = from < 0 ? null : API.nombres.legal(s, c).find(q => q.f === from && q.t === i); if (m) return {move: m};
                return from >= 0 && p && reach(s, from).includes(i) ? {sel: String(from), say: ['Avec ce pion, aucun calcul ne fait {n}.', {n: fig(p.n, c)}]} : {sel: null};
            },
            // pour le dessin et les essais
            geo, fig, roman, cut, nums, prise, row, ways, table, op, sum, name, who, open, gen, FORK, PYR,
        };
        /** les pions adverses que ce pion peut atteindre, que le calcul soit bon ou non */
        function reach(s, i) { const f = s.b[i] - 1, out = []; if (f < 0) return out; for (const L of LINES[i]) for (let q = 0; q < REACH[s.P[f].k] && q < L.length; q++) { const x = s.b[L[q]]; if (!x) continue; if (s.P[x - 1].w !== s.P[f].w) out.push(L[q]); break; } return out; }
    }

    /* ═════════ LES DESSINS : l'allure de l'app (app-jeu-trad-dessin.js), tout à plat. Les places viennent de geo(c), les mêmes que pour toucher. ═════════ */
    const span = (g, D, t, s, w = 800) => { g.save(); g.font = `${w} ${s}px ${D.F}`; const l = g.measureText(t).width; g.restore(); return l; };
    /** un texte réduit pour tenir dans la largeur m ; coupé seulement s'il deviendrait trop petit */
    const write = (g, D, t, x, y, s, m, c, o = {}) => { const w = span(g, D, t, s, o.w), k = w > m ? s * m / w : s; if (o.min && k < o.min) D.txt(g, t, x, y, o.min, {c, m, ...o}); else D.txt(g, t, x, y, k, {c, ...o}); };
    /** une plaque de l'app (D.plate), avec un nom assez grand pour se lire sur un téléphone ; sub : la ligne grise dessous, ou plusieurs façons de l'écrire, de la plus longue à la plus courte */
    const slab = (g, D, x, y, w, h, o) => {
        D.plate(g, x, y, w, h, {color: o.color, on: o.on, value: o.value, k: o.k}); const b = Math.round(h * .3), L = x + b + 13, m = w - b - 24 - (o.value != null ? h * .9 : 0), k = o.k || 1;
        write(g, D, o.name, L, y + h * (o.sub ? .35 : .53), h * .39 * k, m, D.C.ink, {a: 'left', min: 15}); if (o.sub) { const l = [].concat(o.sub); write(g, D, l.find(q => span(g, D, q, h * .2, 600) <= m) || l[l.length - 1], L, y + h * .74, h * .265 * k, m, D.C.grey, {a: 'left', w: 600, min: 13}); }
    };
    const TAU = Math.PI * 2;

    /* ═════════ ⭕ Les échecs d'avant ═════════ */
    {
        const E = API.echecsdavant, {K, G, E: EL, N, R, P, C: CO, S, F, Q} = E;
        /* les silhouettes, faites de rectangles (r), de ronds (o) et de polygones (p), sur le même socle ; 1 = le rayon de la pièce.
         * D'abord la forme, d'un seul contour ; après « | », les détails, dans l'encre qui se lit sur la pièce (l : un trait). */
        const BASE = 'r -.62 .6 1.24 .32', BODY = 'p -.34 .62 -.22 0 .22 0 .34 .62';
        const FORM = {
            [K]: `${BASE}; p -.42 .62 -.54 -.22 .54 -.22 .42 .62; r -.62 -.42 1.24 .28; r -.12 -.98 .24 .6; r -.36 -.84 .72 .24 | l -.44 -.12 .44 -.12`,
            [G]: `${BASE}; p -.34 .62 -.46 -.06 .46 -.06 .34 .62; p -.5 -.02 -.72 -.62 -.26 -.34 0 -.76 .26 -.34 .72 -.62 .5 -.02; o -.72 -.68 .13; o 0 -.82 .13; o .72 -.68 .13 | l -.42 .06 .42 .06`,
            [EL]: `r -.62 .66 1.3 .28; o .2 -.16 .52; r -.3 -.16 1.02 .4; r -.28 .1 .34 .62; r .38 .1 .34 .62; o -.38 -.36 .38; r -.76 -.36 .26 .8; r -.96 .22 .46 .22 | r -.6 -.46 .13 .13; l -.2 -.6 .06 -.6 .06 -.18 -.2 -.18 -.2 -.6`,
            [N]: `${BASE}; p -.44 .62 -.16 .02 -.5 .2 -.74 -.02 -.62 -.34 -.2 -.66 -.1 -.96 .14 -.72 .46 -.36 .54 .1 .46 .62 | r -.26 -.42 .13 .13; l .1 -.42 .26 -.14 .28 .3`,
            [R]: `${BASE}; r -.42 -.3 .84 .94; r -.64 -.5 1.28 .3; r -.64 -.92 .3 .5; r -.15 -.92 .3 .5; r .34 -.92 .3 .5 | l -.42 -.12 .42 -.12`,
            [P]: `r -.5 .6 1 .32; ${BODY}; o 0 -.2 .34`,
            [CO]: `${BASE}; r -.16 .2 .32 .44; r -.74 -.66 1.48 .92 | l -.66 -.58 0 -.12 .66 -.58`,
            [S]: `${BASE}; ${BODY}; o 0 -.12 .34; r -.4 -.56 .8 .2; r -.8 -.78 1.6 .24; r .56 -.6 .15 .46 | l -.4 -.42 .4 -.42`,
            [F]: `${BASE}; ${BODY}; o 0 .02 .3; p -.36 0 -.8 -.3 -.34 -.36 0 -.82 .34 -.36 .8 -.3 .36 0; o -.8 -.24 .15; o 0 -.82 .15; o .8 -.24 .15 | l -.28 -.02 .28 -.02`,
            11: `${BASE}; ${BODY}; p -.44 .16 -.38 -.24 0 -.78 .38 -.24 .44 .16; o 0 -.8 .14 | l -.02 -.02 .22 -.34`,
        };
        FORM[Q] = FORM[G]; const CROWN = {[K]: 'r -.62 -.62 1.24 .24; r -.1 -1.08 .2 .5; r -.3 -.96 .6 .2', [G]: 'p -.6 -.42 -.74 -.94 -.26 -.7 0 -1.02 .26 -.7 .74 -.94 .6 -.42'}; CROWN[Q] = CROWN[G];
        const parse = t => t.split(';').map(x => { const [k, ...n] = x.trim().split(/\s+/); return [k, ...n.map(Number)]; }), READY = {};
        const parts = t => READY[t] || (READY[t] = t.split('|').map(parse));
        /** trace les formes, toutes dans le même sens (sinon deux morceaux qui se recouvrent font un trou) */
        const trace = (q, L, x, y, r) => { for (const [k, ...a] of L) { if (k === 'r') q.rect(x + a[0] * r, y + a[1] * r, a[2] * r, a[3] * r); else if (k === 'o') { q.moveTo(x + (a[0] + a[2]) * r, y + a[1] * r); q.arc(x + a[0] * r, y + a[1] * r, a[2] * r, 0, TAU); } else { let p = []; for (let i = 0; i < a.length; i += 2) p.push([a[i], a[i + 1]]); let w = 0; p.forEach(([u, v], i) => { const [m, n] = p[(i + 1) % p.length]; w += u * n - m * v; }); if (w < 0) p = p.reverse(); p.forEach(([u, v], i) => (i ? q.lineTo(x + u * r, y + v * r) : q.moveTo(x + u * r, y + v * r))); q.closePath(); } } };
        /** une silhouette : k la pièce, col sa couleur */
        function figure(g, D, k, x, y, r, o = {}) {
            const [L, inner] = parts(o.form || FORM[k]), C = D.C, ink = D.ink(o.color), lw = Math.max(1.6, r * .085); D.outline(g, q => trace(q, L, x, y, r), {fill: o.color, lw, union: true, line: o.line, shadow: r * .17});
            for (const [t, ...a] of inner || []) { if (t === 'r') { g.fillStyle = ink; g.fillRect(x + a[0] * r, y + a[1] * r, a[2] * r, a[3] * r); } else { const p = []; for (let i = 0; i < a.length; i += 2) p.push([x + a[i] * r, y + a[i + 1] * r]); D.line(g, p, {color: ink, w: Math.max(1.6, r * .085)}); } }
            if (o.sign) { const q = r * .2, X = x + r * .62, Y = y + r * .56; D.box(g, X - q * 1.5, Y - q * 1.5, q * 3, q * 3, {lw: 2}); D.sign(g, o.sign, X, Y, q * .8, C.ink); }
        }
        /** le plus court début qui distingue chaque nom de pièce du plateau (« Ro », « Re », « T »…), dans la langue de l'app */
        function letters(s, T) {
            const L = s.v === 'courrier' ? [K, G, EL, N, R, P, CO, S, F] : s.mod ? [K, Q, 11, N, R, P] : [K, G, EL, N, R, P], W = L.map(k => String(T(E.NAME[k], {ctx: 'échecs'})).split(/[\s’']+/).pop()), out = {};
            L.forEach((k, i) => { const w = [...W[i]]; let n = 1; while (n < 3 && n < w.length && W.some((x, j) => j !== i && [...x].slice(0, n).join('').toLowerCase() === w.slice(0, n).join('').toLowerCase())) n++; out[k] = w.slice(0, n).join('').replace(/^./u, x => x.toLocaleUpperCase('fr-FR')); }); return out;
        }
        /** les deux couleurs des cases : claire, puis foncée (un aplat ou un motif) */
        function tints(c, C) {
            const own = c.cells === 'mien', a = own && c.c1 || C.paper, b = own && c.c2 || (c.cells === 'gris' ? C.mid : C.pale), hatch = c.cells === 'hachures' || (!own && C.soft === C.paper); return {a, b: hatch ? a : b, motif: hatch ? 'hachures' : ''};
        }
        function ground(h, c, v, z) {
            const {D} = v, C = D.C, {a, b, motif} = tints(c, C), one = c.variant === 'shatranj', T = z.T, n = z.n, dark = i => !one && (i % T.W + Math.floor(i / T.W)) % 2 === 1, mc = D.ink(a) === '#ffffff' ? C.grey : C.grey;
            // le motif autour : la feuille d'abord, puis une marge unie pour les lettres et les numéros du bord
            if (c.around && c.around !== 'uni') { D.motif(h, null, c.around, [0, 0, ...z.size], {color: C.mid, step: 24}); if (z.wrap) { h.beginPath(); h.arc(z.cx, z.cy, z.R0, 0, TAU); h.fillStyle = C.paper; h.fill(); } else { h.fillStyle = C.paper; h.fillRect(z.X0 - 42, z.Y0 - 12, z.S * T.W + 66, z.S * T.H + 58); } }
            if (z.wrap) {
                const {cx, cy, R0, RW} = z, R1 = R0 + 4 * RW, cell = i => q => { const x = i % 4, a0 = (-90 + (i >> 2) * 22.5) * Math.PI / 180, a1 = a0 + Math.PI / 8; q.arc(cx, cy, R0 + (x + 1) * RW, a0, a1); q.arc(cx, cy, R0 + x * RW, a1, a0, true); q.closePath(); };
                D.outline(h, q => { q.arc(cx, cy, R1, 0, TAU); q.moveTo(cx + R0, cy); q.arc(cx, cy, R0, 0, TAU, true); }, {fill: a, lw: 6, shadow: 12, rule: 'evenodd'});
                for (let i = 0; i < n; i++) if (dark(i)) { if (motif) D.motif(h, () => { h.beginPath(); cell(i)(h); }, motif, [cx - R1, cy - R1, 2 * R1, 2 * R1], {color: mc, step: 12, lw: 2}); else { h.beginPath(); cell(i)(h); h.fillStyle = b; h.fill(); } }
                h.strokeStyle = C.line; h.lineWidth = 3 * C.k; for (let k = 1; k < 4; k++) { h.beginPath(); h.arc(cx, cy, R0 + k * RW, 0, TAU); h.stroke(); }
                for (let k = 0; k < 16; k++) { const w = (-90 + k * 22.5) * Math.PI / 180; h.beginPath(); h.moveTo(cx + Math.cos(w) * R0, cy + Math.sin(w) * R0); h.lineTo(cx + Math.cos(w) * R1, cy + Math.sin(w) * R1); h.stroke(); }
                h.lineWidth = 6 * C.k; for (const q of [R0, R1]) { h.beginPath(); h.arc(cx, cy, q, 0, TAU); h.stroke(); }
                if (c.citadel) for (const w of [0, 1]) {
                    // la citadelle d'un camp : une demi-tour au centre ; on y entre par les deux cases du milieu, sur le plus petit cercle
                    const d = w ? -1 : 1, half = q => { q.moveTo(cx - 90, cy + d * 7); q.arc(cx, cy + d * 7, 90, Math.PI, 0, !w); q.closePath(); };
                    h.save(); h.beginPath(); h.arc(cx, cy, R0 - 1, 0, TAU); h.clip(); D.box(h, cx - 46, d > 0 ? cy + 60 : cy - R0 - 10, 92, R0 - 50, {fill: C.pale, lw: 4}); h.restore(); D.outline(h, half, {fill: a, motif: 'quadrille', mc: C.mid, step: 13, box: [cx - 110, cy - 120, 220, 240], lw: 5});
                }
                for (let y = 0; y < 16; y++) { const w = (-90 + (y + .5) * 22.5) * Math.PI / 180; D.txt(h, y + 1, cx + Math.cos(w) * (R0 - 38), cy + Math.sin(w) * (R0 - 38), c.big ? 23 : 20, {c: C.grey, w: 700}); }
                return;
            }
            const {X0, Y0, S: q} = z, w = q * T.W, H = q * T.H; D.box(h, X0, Y0, w, H, {fill: a, lw: 6, shadow: 12});
            for (let i = 0; i < n; i++) if (dark(i)) { const x = X0 + (i % T.W) * q, y = Y0 + Math.floor(i / T.W) * q; if (motif) D.motif(h, null, motif, [x, y, q, q], {color: mc, step: 12, lw: 2}); else { h.fillStyle = b; h.fillRect(x, y, q, q); } }
            h.strokeStyle = C.line; h.lineWidth = 3 * C.k; h.beginPath(); for (let k = 1; k < T.W; k++) { h.moveTo(X0 + k * q, Y0); h.lineTo(X0 + k * q, Y0 + H); } for (let k = 1; k < T.H; k++) { h.moveTo(X0, Y0 + k * q); h.lineTo(X0 + w, Y0 + k * q); } h.stroke(); D.box(h, X0, Y0, w, H, {fill: '', lw: 6});
            for (let k = 0; k < T.W; k++) D.txt(h, String.fromCharCode(65 + k), X0 + (k + .5) * q, Y0 + H + 29, v.size(20), {c: C.grey, w: 700}); for (let k = 0; k < T.H; k++) D.txt(h, T.H - k, X0 - 22, Y0 + (k + .5) * q, v.size(20), {c: C.grey, w: 700});
        }
        /** le même chemin, sans ses deux bouts : le trait ne passe pas sur la pièce qui part ni sur celle qui est visée */
        const short = (D, L, r) => { let len = 0; for (let i = 1; i < L.length; i++) len += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); return len < 2 * r + 8 ? null : Array.from({length: 25}, (_, i) => D.along(L, (r + (len - 2 * r) * i / 24) / len)); };
        E.figure = figure;
        E.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, z = E.geo(c), {XY} = z, r = z.wrap ? z.r : z.S * .4, mv = v.m && v.t < 1 && v.prev ? v.m : null, b = mv ? v.prev.b : s.b, LT = c.piece === 'lettres' ? letters(s, v.T) : null, qu = [E.queen(s, 0), E.queen(s, 1)], qp = mv ? [E.queen(v.prev, 0), E.queen(v.prev, 1)] : qu;
            v.cache('fond', h => ground(h, c, v, z));
            const piece = (p, x, y, i, k = r) => {
                const w = E.side(p), t = E.kind(p), n = E.word(s, t), o = {color: v.colors[w] || (w ? '#080808' : '#ffffff'), sign: v.sign ? w + 1 : 0}, face = c.piece === 'portraits' && (t === K || i === qp[w]) ? v.people[w * 2 + (t === K ? 0 : 1)] : null;
                if (LT) return D.pawn(g, x, y, k * .94, {...o, text: v.sign ? '' : LT[n], sign: o.sign});
                if (!face) return figure(g, D, n, x, y, k, o);
                D.pawn(g, x, y + k * .24, k * .72, {color: o.color, person: face, shape: t === K ? 'carre' : 'rond'}); figure(g, D, t, x, y + k * .02, k * .8, {...o, form: CROWN[t]});
            };
            // le nom des quatre cercles, au milieu de chaque côté, dans le coin de la case quand elle est vide
            if (z.wrap) for (const y of [3, 11]) for (let x = 0; x < 4; x++) if (!b[y * 4 + x]) { const q = z.R0 + (x + .8) * z.RW, w = (-90 + y * 22.5) * Math.PI / 180 + Math.asin(v.size(17) / q); D.txt(g, 'ABCD'[x], z.cx + Math.cos(w) * q, z.cy + Math.sin(w) * q, v.size(19), {c: C.grey, w: 700}); }
            const L = mv ? E.path(mv, c, b) : null, menace = !v.print && !mv && !s.over ? E.threat(s) : null;
            if (v.last && !mv && !v.print) { const [x, y] = XY(v.last.f); D.box(g, x - 12, y - 12, 24, 24, {fill: C.paper, line: C.blue, lw: 4}); D.mark(g, ...XY(v.last.t), r, 'last'); }
            b.forEach((p, i) => { if (p && !(mv && (i === mv.f || (i === mv.t && v.t > .8)))) piece(p, ...XY(i), i); });
            if (s.safe >= 0 && !mv) piece(E.mk(K, s.safe), ...XY(z.n + 1 - s.safe), -9);
            if (menace) { for (const f of menace.from) { const l = short(D, E.path({f, t: menace.king}, c, s.b), r * 1.02); if (l) D.line(g, l, {color: C.bad, w: 7, edge: C.paper, ew: 2.5}); } D.mark(g, ...XY(menace.king), r, 'take'); }
            if (L) { const [x, y] = D.along(L, D.ease(v.t)); piece(b[mv.f], x, y, mv.f, r * 1.1); }
            if (v.hint) { D.line(g, E.path(v.hint, c, s.b), {color: C.ok, w: 7, dash: [15, 10], join: 'round'}); D.mark(g, ...XY(v.hint.t), r, 'hint'); }
            // les noms du couple de chaque camp : l'ombre bleue dit à qui c'est
            if (z.named) for (let k = 0; k < 4; k++) { const who = v.people[k], w = k >> 1, t = who ? [who.last || who.name, who.first] : [s.who[k], '']; if (!t[0]) continue; const [x, y] = z.plate[k]; slab(g, D, x, y, z.pw, z.ph, {color: v.colors[w] || (w ? '#080808' : '#ffffff'), name: t[0], sub: [t[1], String(t[1] || '').split(' ')[0]].map(name => v.T(k % 2 ? (s.mod ? '{name}, la dame' : '{name}, la reine') : '{name}, le roi', {name})), on: !v.print && !s.over && s.turn === w, k: c.big ? 1.12 : 1}); }
            // le nom de la pièce choisie, ou le roi en danger
            const {from, warn} = E.chosen(v.sel), p = from != null ? s.b[from] : 0;
            if (warn != null) { const [x, y] = XY(warn); D.tag(g, '!', x, y, r * .9, {fill: C.bad, line: C.ink}); }
            if (p) { const t = E.kind(p), n = z.named ? s.who[E.side(p) * 2 + (t === K ? 0 : 1)] : '', say = n && (t === K || from === qu[E.side(p)]) ? v.T(t === K ? 'Le roi, {name}' : t === Q ? 'La dame, {name}' : 'La reine, {name}', {name: n}) : v.T(E.NAME[E.word(s, t)], {ctx: 'échecs'}); if (c.around && c.around !== 'uni') D.tag(g, say, 500, z.line, v.size(28), {fill: C.paper, line: C.line, m: z.wide || 900}); else D.txt(g, say, 500, z.line, v.size(34), {m: z.wide || 940}); }
            else if (menace) D.tag(g, v.T('Le roi est menacé'), 500, z.line, v.size(26), {fill: C.bad, line: C.ink, m: z.wide || 900});
        };
    }

    /* ═════════ 🔢 Le combat des nombres ═════════ */
    {
        const N = API.nombres, hues = (c, v, D) => (c.pal === 'moi' ? [0, 1].map(w => v.colors[w] || (w ? '#080808' : '#ffffff')) : ['#ffffff', {rouge: D.PLAYERS[0], bleu: D.PLAYERS[3]}[c.pal] || '#080808']);
        /** le nombre à faire est entouré, sur le plateau */
        const ring = (g, D, x, y, r) => { const C = D.C; for (const [col, w] of [[C.paper, r * .3], [C.bad, r * .17]]) { g.beginPath(); g.arc(x, y, r * 1.22, 0, TAU); g.strokeStyle = col; g.lineWidth = Math.max(4, w) * C.k; g.stroke(); } };
        /** un pion : sa forme et son nombre, en très gros ; la pyramide est un carré à double trait. Un nombre trop long pour le triangle a un socle ; un long nombre romain s'écrit sur deux lignes. */
        function token(g, D, p, x, y, r, c, o = {}) {
            const t = N.fig(p.n, c), tri = p.k === 1, base = tri && span(g, D, t, r * .64) > r * 1.24, ink = D.ink(o.color), q = r * (p.k > 1 ? .95 : 1), lw = Math.max(2, r * .1);
            D.outline(g, h => { if (!p.k) { h.moveTo(x + q, y); h.arc(x, y, q, 0, TAU); } else if (!tri) h.rect(x - q, y - q, 2 * q, 2 * q); else { h.moveTo(x, y - r * 1.12); h.lineTo(x + r * 1.08, y + r * .86); h.lineTo(x - r * 1.08, y + r * .86); h.closePath(); if (base) h.rect(x - r * 1.08, y - r * .06, r * 2.16, r * .92); } }, {fill: o.color, lw: base ? lw * .8 : lw, union: base, line: o.line, shadow: r * .2});
            if (p.k === 3) D.box(g, x - q * .78, y - q * .78, q * 1.56, q * 1.56, {fill: '', line: ink, lw: Math.max(1.6, r * .07)});
            const m = p.k === 3 ? q * 1.36 : p.k === 2 ? q * 1.76 : tri ? r * (base ? 1.92 : 1.24) : r * 1.58, rows = !tri && t.length > 4 && span(g, D, t, r * .56) > m ? N.cut(p.n) : [t];
            if (rows.length > 1) rows.forEach((q, i) => write(g, D, q, x, y + r * (rows.length > 2 ? [-.52, .03, .58] : [-.3, .38])[i], r * (rows.length > 2 ? .54 : .66), m * .94, ink)); else write(g, D, t, x, y + r * (tri ? (base ? .42 : .38) : .05), r * (tri ? (base ? .86 : .9) : p.k === 3 ? .98 : 1.14), m, ink);
            if (o.sign) { const d = r * .22, X = x + r * .8, Y = y - r * .78; D.box(g, X - d * 1.3, Y - d * 1.3, d * 2.6, d * 2.6, {lw: 2}); D.sign(g, o.sign, X, Y, d * .74, D.C.ink); }
        }
        /** le fond et les cases d'un plateau de nx × ny cases */
        function field(h, D, c, x, y, w, hh, nx, ny) {
            const C = D.C, own = c.board === 'mien' && c.boardc, col = own || {bleu: C.pale, noir: '#080808'}[c.board] || C.paper, dark = own || c.board === 'noir', line = dark && D.ink(col) === '#ffffff' ? '#ffffff' : C.line, tone = own ? D.mixColor(col, D.ink(col), .22) : c.board === 'noir' ? D.mixColor('#080808', '#ffffff', .24) : C.mid, sx = w / nx, sy = hh / ny;
            D.box(h, x, y, w, hh, {fill: col, lw: 6, shadow: 12});
            if (c.matter === 'damier') { h.fillStyle = c.board === 'blanc' && C.soft !== C.paper ? C.pale : tone; for (let i = 0; i < nx * ny; i++) if ((i % nx + Math.floor(i / nx)) % 2) h.fillRect(x + (i % nx) * sx, y + Math.floor(i / nx) * sy, sx, sy); } else D.motif(h, null, c.matter, [x, y, w, hh], {color: tone, step: 16});
            h.strokeStyle = line; h.lineWidth = 3 * C.k; h.beginPath(); for (let i = 1; i < nx; i++) { h.moveTo(x + i * sx, y); h.lineTo(x + i * sx, y + hh); } for (let i = 1; i < ny; i++) { h.moveTo(x, y + i * sy); h.lineTo(x + w, y + i * sy); } h.stroke(); D.box(h, x, y, w, hh, {fill: '', lw: 6}); return line;
        }
        function ground(h, c, v, z) {
            const {D} = v, C = D.C; if (!z.game) { for (const [x, y] of z.box) field(h, D, c, x, y, z.bw, z.bh, z.up ? 8 : z.n, z.up ? z.n : 8); return; }
            const {X0, Y0, w, h: H, sx, sy, up} = z, line = field(h, D, c, X0, Y0, w, H, up ? 8 : 16, up ? 16 : 8), t = (q, x, y) => D.txt(h, q, x, y, v.size(up ? 21 : 18), {c: C.grey, w: 700});
            // le milieu du plateau, et le nom des cases
            D.line(h, up ? [[X0, Y0 + H / 2], [X0 + w, Y0 + H / 2]] : [[X0 + w / 2, Y0], [X0 + w / 2, Y0 + H]], {w: 7, color: line});
            for (let i = 0; i < 8; i++) { const q = 'ABCDEFGH'[i]; if (up) t(q, X0 + (i + .5) * sx, Y0 + H + 32); else t(q, 15, Y0 + (i + .5) * sy); } for (let i = 0; i < 16; i++) { if (up) t(i + 1, 20, Y0 + (15.5 - i) * sy); else t(i + 1, X0 + (i + .5) * sx, Y0 + H + 31); }
        }
        /** des étiquettes de calcul, chacune près de sa case, sur le plateau : la place qui cache le moins de pions et de points, sur une ligne (« 45 − 20 = 25 ») ou deux */
        function notes(g, D, z, b, L, s, pts = []) {
            const C = D.C, put = [], pawns = [], dots = pts.filter(q => q.k === 'go').map(q => [q.x, q.y]); b.forEach((e, i) => { if (e) pawns.push(z.XY(i)); });
            for (const {t, i, fill} of L) {
                const [x, y] = z.XY(i), at = t.search(/\s=\s/); let best = null, cost = 1e9;
                for (const rows of at > 0 ? [[t], [t.slice(0, at), t.slice(at + 1)]] : [[t]]) {
                    const two = rows.length > 1, w = Math.max(...rows.map(q => span(g, D, q, s))) + s * (two ? .6 : .84), h = s * (two ? 2.4 : 1.42), u = z.r * 1.4 + h / 2, l = z.r * 1.4 + w / 2;
                    [[0, -u], [0, u], [l, 0], [-l, 0], [w * .4, -u], [-w * .4, -u], [w * .4, u], [-w * .4, u], [0, -u - z.sy * .7], [0, u + z.sy * .7], ...(two ? [[z.sx, -z.sy], [-z.sx, -z.sy], [z.sx, z.sy], [-z.sx, z.sy]] : [])].forEach(([dx, dy], n) => {
                        const X = Math.max(z.X0 + w / 2 + 8, Math.min(z.X0 + z.w - w / 2 - 8, x + dx)), Y = Math.max(z.Y0 + h / 2 + 8, Math.min(z.Y0 + z.h - h / 2 - 8, y + dy)), hide = (l, m) => l.filter(([a, c]) => Math.abs(a - X) < w / 2 + m && Math.abs(c - Y) < h / 2 + m).length;
                        const v = n * .1 + (two ? .5 : 0) + hide(pawns, z.r * .8) * 3 + hide(dots, z.r * .3) * 2 + hide([[x, y]], z.r * 1.25) * 6 + put.filter(([a, c, W, H]) => Math.abs(a - X) < (w + W) / 2 + 4 && Math.abs(c - Y) < (h + H) / 2 + 4).length * 20; if (v < cost) { cost = v; best = [X, Y, w, h, rows]; }
                    });
                }
                put.push(best); const [X, Y, w, h, rows] = best, f = fill || C.paper; D.box(g, X - w / 2, Y - h / 2, w, h, {fill: f, lw: 3}); rows.forEach((q, n) => D.txt(g, q, X, Y + s * (rows.length > 1 ? n * 1.08 - .5 : .04), s, {c: D.ink(f)}));
            }
        }
        const marks = (g, D, L) => { for (const p of L || []) if (['sel', 'go', 'take'].includes(p.k)) D.mark(g, p.x, p.y, p.r, p.k); };
        N.token = token;
        N.draw = (g, s, c, v) => {
            const {D} = v, C = D.C, z = N.geo(c), {XY} = z, r = z.r, mv = v.m && v.t < 1 && v.prev ? v.m : null, a = mv ? v.prev : s, col = hues(c, v, D), dark = c.board === 'noir' || (c.board === 'mien' && c.boardc && D.ink(c.boardc) === '#ffffff'), k = D.ease(v.t), tag = v.size(z.up ? 34 : 24);
            const tok = (p, x, y, q = r, edge = true) => token(g, D, p, x, y, q, c, {color: col[p.w], line: edge && dark ? '#ffffff' : '', sign: v.sign ? p.w + 1 : 0});
            v.cache('fond', h => ground(h, c, v, z));
            if (z.game) {
                const L = !mv && s.dit && !v.print ? s.dit : null, still = !mv && !v.print && v.sel == null; if (v.last && still) { const [x, y] = XY(v.last.f); D.box(g, x - 9, y - 9, 18, 18, {fill: C.paper, line: C.blue, lw: 4}); }
                a.b.forEach((e, i) => { if (e && !(mv && (i === mv.f || (i === mv.t && v.t > .8)))) tok(a.P[e - 1], ...XY(i)); });
                if (v.last && still) D.mark(g, ...XY(v.last.t), r, 'last');
                if (mv) { const [x, y] = D.along([XY(mv.f), XY(mv.t)], k), q = N.prise(a, mv, c); if (q && q.g >= 0) D.mark(g, ...XY(q.g), r, 'hint'); tok(a.P[a.b[mv.f] - 1], x, y, r * 1.1); if (q) notes(g, D, z, a.b, [{t: q.sum, i: mv.t}], tag); }
                if (L && v.sel == null && !v.hint) { if (L.g >= 0 && s.b[L.g]) D.mark(g, ...XY(L.g), r, 'last'); if (!s.row) notes(g, D, z, a.b, [{t: L.sum, i: L.t}], tag); }
                if (s.row && !mv) { for (const i of s.row) D.mark(g, ...XY(i), r, 'sel'); notes(g, D, z, a.b, [{t: s.row.map(i => N.fig(s.P[s.b[i] - 1].n, c)).sort((x, y) => x.length - y.length).join(' · '), i: s.row[1], fill: C.pale}], tag); }
                // un pion choisi : où il peut aller, et le calcul de chaque prise possible, avec le pion qui aide (en pointillé)
                if (!mv && !v.print) marks(g, D, v.pts);
                if (v.sel != null && c.help !== false && !mv && !v.print) { const Q = N.legal(s, c).filter(m => m.f === Number(v.sel)).map(m => [m, N.prise(s, m, c)]).filter(q => q[1]); for (const [, q] of Q) if (q.g >= 0) D.mark(g, ...XY(q.g), r, 'last'); notes(g, D, z, a.b, Q.map(([m, q]) => ({t: q.sum, i: m.t})), tag, v.pts); }
                if (v.hint) { const q = N.prise(s, v.hint, c); D.line(g, [XY(v.hint.f), XY(v.hint.t)], {color: C.ok, w: 7, dash: [15, 10]}); D.mark(g, ...XY(v.hint.f), r, 'hint'); D.mark(g, ...XY(v.hint.t), r, 'hint'); if (q) { if (q.g >= 0) D.mark(g, ...XY(q.g), r, 'hint'); notes(g, D, z, a.b, [{t: q.sum, i: v.hint.t}], tag); } }
                return;
            }
            /* faire le nombre : les deux camps, et le nombre au milieu */
            const [px, py, pw, ph] = z.pan, cx = px + pw / 2, U = z.up ? {t: [px + 170, py + 38], b: [px + 170, py + 166, 88], n: [px + 170, py + 292], s: [px + 645, py + 84, 128, 50], e: [px + 645, py + 196], d: [px + 645, py + 278], m: 330} : {t: [cx, py + 34], b: [cx, py + 184, Math.min(112, pw * .3)], n: [cx, py + 332], s: [cx, py + 430, pw * .3, z.n === 4 ? 38 : 44], e: [cx, py + 552], d: [cx, py + 660], m: pw - 8};
            // les pions pris laissent une case hachurée
            for (const [w, l] of [[0, a.cap[1]], [1, a.cap[0]]]) if (l.length) for (let y = 0; y < 8; y++) for (let x = 0; x < z.n; x++) { const i = y * 16 + (w ? 15 - x : x); if (!a.b[i] && !(c.start === 'fourche' && N.FORK[w][x][y] === '-')) { const [X, Y] = XY(i); D.motif(g, null, 'hachures', [X - z.sx / 2 + 3, Y - z.sy / 2 + 3, z.sx - 6, z.sy - 6], {color: C.mid, step: 12}); } }
            const w = a.turn, hit = mv && v.info?.k ? v.info.k : null; a.b.forEach((e, i) => { if (e && !(hit && hit.includes(i))) tok(a.P[e - 1], ...XY(i)); });
            if (a.aim < 0) {
                // la fin : le compte de chacun, au milieu
                const n = s.pts.length, W = z.up ? 430 : pw - 64, H = 108, x0 = (z.up ? cx - (n * W + (n - 1) * 30) / 2 : cx - W / 2) - 4, y0 = py + ph / 2 - (z.up ? H : n * H + (n - 1) * 26) / 2 + 14; D.eyebrow(g, v.T('Points gagnés'), cx, y0 - 44, v.size(24), {a: 'center', m: pw - 20});
                s.pts.forEach((p, i) => slab(g, D, x0 + (z.up ? i * (W + 30) : 0), y0 + (z.up ? 0 : i * (H + 26)), W, H, {color: col[i], name: v.names[i] || '', value: p, on: p > 0 && p === Math.max(...s.pts), k: c.big ? 1.1 : 1})); return;
            }
            const aim = a.P[a.b[a.aim] - 1], from = v.sel != null && !mv ? s.P[s.b[Number(v.sel)] - 1] : null, last = !mv && s.dit && !v.print ? s.dit : null, miss = last && !last.ok && last.t === s.aim && !from ? last.k.map(i => s.P[s.b[i] - 1]) : null, [X, Y, dx, q] = U.s;
            if (!v.print) ring(g, D, ...XY(a.aim), r); D.eyebrow(g, v.T('Nombre {n} sur {total}', {n: Math.min(a.total, a.done[w] + 1), total: a.total}), ...U.t, v.size(22), {a: 'center', m: U.m});
            token(g, D, aim, U.b[0], U.b[1] + (aim.k === 1 ? 10 : 0), U.b[2], c, {color: col[aim.w], sign: v.sign ? aim.w + 1 : 0}); if (aim.q) D.txt(g, aim.who, U.n[0], U.n[1], v.size(26), {m: U.m});
            // le calcul : deux places, et les signes permis entre les deux
            const slot = (x, p) => { if (p) return token(g, D, p, x, Y + (p.k === 1 ? 5 : 0), q, c, {color: col[p.w], sign: v.sign ? p.w + 1 : 0}); D.line(g, [[x - q, Y - q], [x + q, Y - q], [x + q, Y + q], [x - q, Y + q]], {w: 3, dash: [9, 7], color: C.grey, close: true}); D.txt(g, '?', x, Y + 2, q, {c: C.grey}); };
            const sg = c.ops === '4' ? ['+ −', '× ÷'] : ['+', '−'], got = hit && hit.map(i => a.P[a.b[i] - 1]); if (!hit) { slot(X - dx, from || miss?.[0]); slot(X + dx, miss?.[1]); }
            if (miss) D.txt(g, '✗', X, Y + 2, v.size(46), {c: C.bad}); else sg.forEach((t, i) => D.txt(g, t, X, Y + (i ? 20 : -20), v.size(32), {c: C.blue, m: dx * 2 - 2 * q - 8}));
            // ce que vaut cet essai : 3, 2 ou 1 point
            D.txt(g, v.T('Points à gagner'), U.e[0], U.e[1] - 40, v.size(19), {c: C.grey, w: 700, m: U.m}); for (let i = 0; i < 3; i++) { const x = U.e[0] + (i - 1) * 62, y = U.e[1] + 4, on = i === a.tries; D.box(g, x - 25, y - 25, 50, 50, {lw: on ? 5 : 3, fill: on ? C.pale : i < a.tries ? C.soft : C.paper}); if (i < a.tries) D.cross(g, x, y, 11, {color: C.bad, w: 6}); else D.txt(g, 3 - i, x, y + 2, 30, {c: on ? D.ink(C.pale) : C.grey}); }
            if ((last && last.ok) || (hit && v.t > .5)) D.tag(g, `✓ ${hit ? N.sum(got[0].n, got[1]?.n ?? null, aim.n, c) : last.sum}`, ...U.d, v.size(z.up ? 32 : 26), {fill: C.ok, line: C.line, lw: 3, m: U.m - 26});
            if (hit) hit.forEach((i, n) => { const [x, y] = D.along([XY(i), [X + (hit.length < 2 ? 0 : n ? dx : -dx), Y]], Math.min(1, k * 1.25)); token(g, D, got[n], x, y, r + (q - r) * k, c, {color: col[got[n].w], sign: v.sign ? got[n].w + 1 : 0}); });
            if (!mv && !v.print) marks(g, D, v.pts); if (v.hint?.k) for (const i of v.hint.k) D.mark(g, ...XY(i), r, 'hint');
        };
    }

    if (node) module.exports = API;
    root.LCNDA_JEUX_TRAD9 = API;
})(typeof window !== 'undefined' ? window : globalThis);
