/* LCNDA — 🛠 Atelier de niveaux du 📦 Pousse-cartons des archives : la logique sans écran (testée dans Node, tests/test-atelier-niveaux.js).
 * Maquette validée : docs/design/atelier-niveaux-cartons.html. L'écran est dans app-jeu-atelier-niveaux.js, le calcul du résolveur
 * (dans un Worker) dans app-jeu-atelier-niveaux-calcul.js.
 *
 * Rien n'est inventé ici : les niveaux faits dans l'atelier sont écrits EXACTEMENT dans le format des moteurs existants et joués par eux
 *   - partie 1 : des lignes « # .$*@+ » (app-jeu-defis-moteur.js, LCNDA_DEFIS.soko) ;
 *   - partie 2 : {t: décor, o: objets, pushes, pulls, dark} (app-jeu-cartons2-moteur.js, LCNDA_CARTONS2 ; format en tête de ce fichier) ;
 *   - partie 3 : {t, o, ans, eau, ronde} (app-jeu-cartons3-moteur.js, LCNDA_CARTONS3 ; règles : tools/cartons3-gen/REGLES.md).
 * Les vérifications (sans IA : des règles simples) reprennent les règles et les cases mortes calculées par ces moteurs.
 *
 * La grille de l'atelier : {part: 1|2|3, w, h, d: [décor, w × h caractères], o: [objets], x: {pushes, pulls, dark, ans: [5 années], eau, ronde}}.
 * Le code à partager : « PC1-9x7-<données>-<contrôle> » (version 1, compact, vérifié à l'import, 8 000 caractères au plus).
 * Le fichier « niveaux » : {format: 'lcnda-niveaux', v: 1, levels: [{code, recs}]} (extension .niveaux.json).
 * window.LCNDA_ATELIER_NIV (navigateur) ou require('./app-jeu-atelier-niveaux-moteur.js') (Node).
 */
(function (root) {
    'use strict';
    const MIN = 5, MAX = 25; // 25 × 25 : 25 cases de 22 px (la plus petite case des écrans du jeu) tiennent dans les 560 px du plateau ; au-delà les écrans défilent
    const CODE_MAX = 8000, FILE_MAX_LEVELS = 500, NAME_MAX = 60, SOL_MAX = 6000;
    const FORMAT = 1;
    /* ───── les éléments de chaque partie (le dessin de la palette ; les noms sont traduits par l'écran) ───── */
    const DECOR = {
        1: '# .',
        2: '# .abcdeO~<>^v123_=T',
        3: '# .~HBGD+W',
    };
    const OBJ = {
        1: '@$',
        2: '@&$ABCDEH[]{}123',
        3: '@R$FpJKLMN%V',
    };
    /** la palette : [{k, layer, ch, icon, name, group, vars: [[ch, libellé]]}] (vars : les variantes d'un même élément, ex. A… E) */
    const PALETTE = {
        1: [
            {k: 'mur', layer: 'd', ch: '#', icon: '🧱', name: 'Mur', group: 'Décor'},
            {k: 'sol', layer: 'd', ch: ' ', icon: '⬜', name: 'Sol', group: 'Décor'},
            {k: 'but', layer: 'd', ch: '.', icon: '🎯', name: 'Emplacement', group: 'Décor'},
            {k: 'moi', layer: 'o', ch: '@', icon: '🧑', name: 'Archiviste', group: 'Objets'},
            {k: 'carton', layer: 'o', ch: '$', icon: '📦', name: 'Carton', group: 'Objets'},
        ],
    };
    PALETTE[2] = [...PALETTE[1],
        {k: 'trappe', layer: 'd', ch: 'O', icon: '🕳', name: 'Trappe', group: 'Partie 2'},
        {k: 'cire', layer: 'd', ch: '~', icon: '🧴', name: 'Ciré', group: 'Partie 2'},
        {k: 'sens', layer: 'd', ch: '>', icon: '➡️', name: 'Sens unique', group: 'Partie 2', vars: [['<', '←'], ['>', '→'], ['^', '↑'], ['v', '↓']]},
        {k: 'cotes', layer: 'o', ch: 'A', icon: '🏷', name: 'Carton coté', group: 'Partie 2', vars: [['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D'], ['E', 'E']]},
        {k: 'butcote', layer: 'd', ch: 'a', icon: '🎯', name: 'Emplacement coté', group: 'Partie 2', vars: [['a', 'A'], ['b', 'B'], ['c', 'C'], ['d', 'D'], ['e', 'E']]},
        {k: 'cle', layer: 'o', ch: '1', icon: '🔑', name: 'Clé', group: 'Partie 2', vars: [['1', '1'], ['2', '2'], ['3', '3']]},
        {k: 'porte', layer: 'd', ch: '1', icon: '🚪', name: 'Porte', group: 'Partie 2', vars: [['1', '1'], ['2', '2'], ['3', '3']]},
        {k: 'dalle', layer: 'd', ch: '_', icon: '⚖️', name: 'Dalle à bascule', group: 'Partie 2'},
        {k: 'grille', layer: 'd', ch: '=', icon: '▦', name: 'Grille', group: 'Partie 2'},
        {k: 'monte', layer: 'd', ch: 'T', icon: '🛗', name: 'Monte-charge', group: 'Partie 2'},
        {k: 'lourd', layer: 'o', ch: 'H', icon: '🪨', name: 'Lourd', group: 'Partie 2'},
        {k: 'grand', layer: 'o', ch: '[', icon: '🗄', name: 'Grand carton', group: 'Partie 2', vars: [['[', 'couché'], ['{', 'debout']]},
        {k: 'deux', layer: 'o', ch: '&', icon: '👥', name: 'Second archiviste', group: 'Partie 2'},
    ];
    PALETTE[3] = [...PALETTE[1],
        {k: 'cire', layer: 'd', ch: '~', icon: '🧴', name: 'Ciré', group: 'Partie 3'},
        {k: 'tapis', layer: 'd', ch: 'D', icon: '🔁', name: 'Tapis', group: 'Partie 3', vars: [['H', '↑'], ['D', '→'], ['B', '↓'], ['G', '←']]},
        {k: 'pivot', layer: 'd', ch: '+', icon: '🌀', name: 'Tourniquet (pivot)', group: 'Partie 3'},
        {k: 'bras', layer: 'o', ch: '%', icon: '➖', name: 'Bras de tourniquet', group: 'Partie 3'},
        {k: 'eau', layer: 'd', ch: 'W', icon: '💧', name: 'Fuite d’eau', group: 'Partie 3'},
        {k: 'fragile', layer: 'o', ch: 'F', icon: '🥚', name: 'Fragile', group: 'Partie 3'},
        {k: 'dossier', layer: 'o', ch: 'p', icon: '📁', name: 'Petit dossier', group: 'Partie 3'},
        {k: 'date', layer: 'o', ch: 'J', icon: '📅', name: 'Carton daté', group: 'Partie 3', vars: [['J', 'J'], ['K', 'K'], ['L', 'L'], ['M', 'M'], ['N', 'N']]},
        {k: 'gardien', layer: 'o', ch: 'V', icon: '🔦', name: 'Gardien', group: 'Partie 3'},
        {k: 'reflet', layer: 'o', ch: 'R', icon: '🪞', name: 'Reflet', group: 'Partie 3'},
    ];
    const DATED = 'JKLMN';
    const cleanPart = p => ([1, 2, 3].includes(Number(p)) ? Number(p) : 1);
    const clampSize = n => Math.max(MIN, Math.min(MAX, Math.floor(Number(n)) || MIN));

    /* ───── une grille ───── */
    function blank(part, w = 9, h = 7) {
        part = cleanPart(part); w = clampSize(w); h = clampSize(h);
        const g = {part, w, h, d: Array(w * h).fill(' '), o: Array(w * h).fill(' '), x: cleanX(part, {})};
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) if (r === 0 || c === 0 || r === h - 1 || c === w - 1) g.d[r * w + c] = '#';
        g.o[Math.floor(h / 2) * w + Math.floor(w / 2)] = '@';
        return g;
    }
    const copy = g => ({part: g.part, w: g.w, h: g.h, d: g.d.slice(), o: g.o.slice(), x: JSON.parse(JSON.stringify(g.x || {}))});
    /** les réglages d'une partie, nettoyés (partie 2 : poussées comptées, tirages, rayon de lumière ; partie 3 : années, fuite, ronde) */
    function cleanX(part, x) {
        x = x && typeof x === 'object' ? x : {};
        const int = (v, a, b) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(a, Math.min(b, n)) : a; };
        if (part === 2) return {pushes: int(x.pushes, 0, 999), pulls: int(x.pulls, 0, 50), dark: int(x.dark, 0, 9)};
        if (part === 3) return {ans: Array.from({length: 5}, (_, k) => { const y = Math.floor(Number((x.ans || [])[k])); return y >= 1000 && y <= 2100 ? y : 0; }), eau: int(x.eau, 0, 999), ronde: String(x.ronde || '').replace(/[^udlr]/g, '').slice(0, 400)};
        return {};
    }
    /** une case peut-elle recevoir cet élément ? (les objets ne vont pas sur un mur) */
    function paint(g, i, el, v) {
        if (i < 0 || i >= g.w * g.h) return false;
        const ch = v ?? el.ch;
        if (el.layer === 'd') {
            if (!DECOR[g.part].includes(ch)) return false;
            g.d[i] = ch;
            if (ch === '#' || ch === '+') { unpair(g, i); g.o[i] = ' '; }
            return true;
        }
        if (!OBJ[g.part].includes(ch)) return false;
        if (g.d[i] === '#' || g.d[i] === '+') g.d[i] = ' ';
        if (ch === '@' || ch === '&' || ch === 'R' || ch === 'V') for (let j = 0; j < g.o.length; j++) if (g.o[j] === ch && j !== i) g.o[j] = ' '; // un seul de chaque
        unpair(g, i);
        if (ch === '[' || ch === '{') { // le grand carton : deux cases (couché : à droite ; debout : en dessous)
            const j = ch === '[' ? (i % g.w < g.w - 1 ? i + 1 : -1) : (i + g.w < g.w * g.h ? i + g.w : -1);
            if (j < 0) return false;
            unpair(g, j); if (g.d[j] === '#' || g.d[j] === '+') g.d[j] = ' ';
            g.o[i] = ch; g.o[j] = ch === '[' ? ']' : '}';
            return true;
        }
        g.o[i] = ch;
        return true;
    }
    /** retirer le grand carton dont une moitié est en i */
    function unpair(g, i) {
        const ch = g.o[i];
        const other = ch === '[' ? i + 1 : ch === ']' ? i - 1 : ch === '{' ? i + g.w : ch === '}' ? i - g.w : -1;
        if (other >= 0 && other < g.o.length && '[]{}'.includes(g.o[other])) g.o[other] = ' ';
        if ('[]{}'.includes(ch)) g.o[i] = ' ';
    }
    /** 🧽 la gomme : l'objet d'abord, puis le décor (redevient du sol) */
    function erase(g, i) {
        if (i < 0 || i >= g.w * g.h) return false;
        if (g.o[i] !== ' ') { unpair(g, i); g.o[i] = ' '; return true; }
        if (g.d[i] !== ' ') { g.d[i] = ' '; return true; }
        return false;
    }
    /** ▭ le rectangle de murs (le contour) entre deux cases */
    function rect(g, a, b) {
        const r0 = Math.min(Math.floor(a / g.w), Math.floor(b / g.w)), r1 = Math.max(Math.floor(a / g.w), Math.floor(b / g.w));
        const c0 = Math.min(a % g.w, b % g.w), c1 = Math.max(a % g.w, b % g.w);
        for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (r === r0 || r === r1 || c === c0 || c === c1) { const i = r * g.w + c; unpair(g, i); g.o[i] = ' '; g.d[i] = '#'; }
    }
    /** 🪣 remplir : la zone de même décor (4 voisins) prend le décor choisi (les murs effacent les objets) */
    function fill(g, i, ch) {
        if (!DECOR[g.part].includes(ch) || i < 0 || i >= g.w * g.h) return 0;
        const from = g.d[i]; if (from === ch) return 0;
        const seen = new Set([i]), todo = [i];
        while (todo.length) { const k = todo.pop(); for (const j of nbrs(g, k)) if (!seen.has(j) && g.d[j] === from) { seen.add(j); todo.push(j); } }
        for (const k of seen) { g.d[k] = ch; if (ch === '#' || ch === '+') { unpair(g, k); g.o[k] = ' '; } }
        return seen.size;
    }
    function nbrs(g, i) { const r = Math.floor(i / g.w), c = i % g.w, out = []; if (r > 0) out.push(i - g.w); if (r < g.h - 1) out.push(i + g.w); if (c > 0) out.push(i - 1); if (c < g.w - 1) out.push(i + 1); return out; }

    /* ───── ⟳ tourner, ⇋ miroir, ⤡ taille ───── */
    const ROT = {'<': '^', '^': '>', '>': 'v', v: '<'}, ROT3 = {H: 'D', D: 'B', B: 'G', G: 'H'}, ROTD = {u: 'r', r: 'd', d: 'l', l: 'u'};
    const MIR = {'<': '>', '>': '<'}, MIR3 = {G: 'D', D: 'G'}, MIRD = {l: 'r', r: 'l'};
    /** transformer : map(r, c) → [r', c'] dans une grille W × H ; dir : le sort des flèches, des tapis et de la ronde */
    function transform(g, W, H, map, dirD, dir3, dirR) {
        const n = copy(g), bigs = [];
        for (let i = 0; i < g.o.length; i++) { if (g.o[i] === '[') bigs.push([i, i + 1]); if (g.o[i] === '{') bigs.push([i, i + g.w]); }
        n.w = W; n.h = H; n.d = Array(W * H).fill(' '); n.o = Array(W * H).fill(' ');
        const at = i => { const [r, c] = map(Math.floor(i / g.w), i % g.w); return r * W + c; };
        for (let i = 0; i < g.d.length; i++) {
            const j = at(i); let d = g.d[i];
            if (g.part === 2 && dirD[d]) d = dirD[d];
            if (g.part === 3 && dir3[d]) d = dir3[d];
            n.d[j] = d;
            if (!'[]{}'.includes(g.o[i])) n.o[j] = g.o[i];
        }
        for (const [a, b] of bigs) {
            let x = at(a), y = at(b); if (x > y) [x, y] = [y, x];
            if (y === x + 1 && Math.floor(x / W) === Math.floor(y / W)) { n.o[x] = '['; n.o[y] = ']'; } else { n.o[x] = '{'; n.o[y] = '}'; }
        }
        if (g.part === 3 && n.x.ronde) n.x.ronde = [...n.x.ronde].map(c => dirR[c] || c).join('');
        return n;
    }
    const rotate = g => transform(g, g.h, g.w, (r, c) => [c, g.h - 1 - r], ROT, ROT3, ROTD);
    const mirror = g => transform(g, g.w, g.h, (r, c) => [r, g.w - 1 - c], MIR, MIR3, MIRD);
    /** ⤡ la taille (de 5 à 25) : le coin en haut à gauche reste en place ; ce qui dépasse est coupé */
    function resize(g, w, h) {
        w = clampSize(w); h = clampSize(h);
        const n = copy(g); n.w = w; n.h = h; n.d = Array(w * h).fill(' '); n.o = Array(w * h).fill(' ');
        for (let r = 0; r < Math.min(h, g.h); r++) for (let c = 0; c < Math.min(w, g.w); c++) { n.d[r * w + c] = g.d[r * g.w + c]; n.o[r * w + c] = g.o[r * g.w + c]; }
        for (let i = 0; i < n.o.length; i++) { // un grand carton coupé en deux disparaît
            const ch = n.o[i], other = ch === '[' ? i + 1 : ch === ']' ? i - 1 : ch === '{' ? i + w : ch === '}' ? i - w : -1;
            const ok = other >= 0 && other < n.o.length && ({'[': ']', ']': '[', '{': '}', '}': '{'})[ch] === n.o[other] && (ch === '[' || ch === ']' ? Math.floor(other / w) === Math.floor(i / w) : true);
            if ('[]{}'.includes(ch) && !ok) n.o[i] = ' ';
        }
        return n;
    }

    /* ───── 🎲 une salle fermée au hasard ───── */
    function rng(seed) { let s = (Number(seed) >>> 0) || 0x9e3779b9; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
    /** murs extérieurs, quelques piliers et bouts de murs, un sol d'un seul tenant, l'archiviste : on ajoute ses cartons */
    function randomRoom(part, w, h, seed = Date.now()) {
        const R = rng(seed);
        for (let tries = 0; tries < 60; tries++) {
            const g = blank(part, w, h); g.o.fill(' ');
            const inner = (g.w - 2) * (g.h - 2), n = Math.round(inner * (0.12 + R() * 0.12));
            for (let k = 0; k < n; k++) {
                const r = 1 + Math.floor(R() * (g.h - 2)), c = 1 + Math.floor(R() * (g.w - 2)), len = 1 + Math.floor(R() * 3), horiz = R() < 0.5;
                for (let t = 0; t < len; t++) { const rr = horiz ? r : r + t, cc = horiz ? c + t : c; if (rr > 0 && cc > 0 && rr < g.h - 1 && cc < g.w - 1) g.d[rr * g.w + cc] = '#'; }
            }
            const floor = []; for (let i = 0; i < g.d.length; i++) if (g.d[i] === ' ') floor.push(i);
            if (floor.length < inner * 0.55) continue;
            const seen = new Set([floor[0]]), todo = [floor[0]];
            while (todo.length) { const k = todo.pop(); for (const j of nbrs(g, k)) if (!seen.has(j) && g.d[j] !== '#') { seen.add(j); todo.push(j); } }
            if (seen.size !== floor.length) continue;
            g.o[floor[Math.floor(R() * floor.length)]] = '@';
            return g;
        }
        return blank(part, w, h);
    }

    /* ───── vers le format des moteurs, et retour ───── */
    function toLines(g) { // partie 1
        const out = [];
        for (let r = 0; r < g.h; r++) {
            let s = '';
            for (let c = 0; c < g.w; c++) { const i = r * g.w + c, d = g.d[i], o = g.o[i]; s += d === '#' ? '#' : o === '@' ? (d === '.' ? '+' : '@') : o === '$' ? (d === '.' ? '*' : '$') : d; }
            out.push(s);
        }
        return out;
    }
    const rowsOf = (arr, w, h, trim) => Array.from({length: h}, (_, r) => { const s = arr.slice(r * w, r * w + w).join(''); return trim ? s.replace(/ +$/, '') : s; }).join('|');
    /** les mécanismes d'un niveau (pour les règles du « ? », la bulle « Dans cette salle », les compteurs de la partie 3) */
    function mechsOf(g) {
        const D = g.d.join(''), O = g.o.join(''), x = g.x || {}, m = [];
        if (g.part === 2) {
            if (/O/.test(D)) m.push('trappe'); if (/~/.test(D)) m.push('cire'); if (/[<>^v]/.test(D)) m.push('sens');
            if (/[a-e]/.test(D) || /[A-E]/.test(O)) m.push('cotes'); if (/[[{]/.test(O)) m.push('grand'); if (/H/.test(O)) m.push('lourd');
            if (x.pulls > 0) m.push('chariot'); if (/[123]/.test(D) || /[123]/.test(O)) m.push('cle'); if (/[_=]/.test(D)) m.push('dalle');
            if (/T/.test(D)) m.push('monte'); if (x.dark > 0) m.push('noir'); if (x.pushes > 0) m.push('compte'); if (/&/.test(O)) m.push('deux');
        }
        if (g.part === 3) {
            if (/[JKLMN]/.test(O)) m.push('chrono'); if (/p/.test(O)) m.push('fusion'); if (/[HBGD]/.test(D)) m.push('tapis'); if (/\+/.test(D) || /%/.test(O)) m.push('tourniquet');
            if (/F/.test(O)) m.push('fragile'); if (/W/.test(D) || x.eau > 0) m.push('fuite'); if (/V/.test(O)) m.push('gardien'); if (/R/.test(O)) m.push('reflet');
        }
        return m;
    }
    /** le niveau pour le moteur de sa partie (id : celui que l'écran du jeu reçoit, jamais montré) */
    function toLevel(g, id = '') {
        if (g.part === 1) return toLines(g);
        const t = rowsOf(g.d, g.w, g.h, false), o = rowsOf(g.o, g.w, g.h, true), x = cleanX(g.part, g.x);
        const mech = mechsOf(g);
        if (g.part === 2) return {id, ch: 0, rank: 0, mech, mix: mech.length > 0, t, o, sol: '', pushes: x.pushes, pulls: x.pulls, dark: x.dark};
        const used = DATED.split('').filter(L => g.o.includes(L)), last = used.length ? DATED.indexOf(used[used.length - 1]) : -1;
        return {id, ch: 0, rank: 0, num: 0, mech, mix: mech.length > 0, t, o, sol: '', ans: last >= 0 ? x.ans.slice(0, last + 1) : null, eau: x.eau, ronde: g.o.includes('V') ? x.ronde : ''};
    }
    /** l'inverse : un niveau d'un moteur → une grille de l'atelier (pour reprendre un niveau reçu) */
    function fromLevel(part, lv) {
        part = cleanPart(part);
        if (part === 1) {
            const L = Array.isArray(lv) ? lv : String(lv || '').split('|'), h = L.length, w = Math.max(...L.map(l => l.length));
            const g = {part, w, h, d: [], o: [], x: {}};
            for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const ch = L[r][c] || ' '; g.d.push(ch === '#' ? '#' : '.+*'.includes(ch) ? '.' : ' '); g.o.push('@+'.includes(ch) ? '@' : '$*'.includes(ch) ? '$' : ' '); }
            return g;
        }
        const T = String(lv.t || '').split('|'), O = String(lv.o || '').split('|'), h = T.length, w = Math.max(...T.map(r => r.length));
        const g = {part, w, h, d: [], o: [], x: cleanX(part, part === 2 ? lv : {ans: lv.ans || [], eau: lv.eau, ronde: lv.ronde})};
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { g.d.push((T[r] || '')[c] || ' '); g.o.push((O[r] || '')[c] || ' '); }
        return g;
    }

    /* ───── ✅ les vérifications (en direct) ───── */
    /**
     * → [{k, ok: true | false | 'warn', t: texte (français, traduit par l'écran), v: {variables}, cells: [cases à entourer]}]
     * Une ligne ✗ (ok: false) empêche de jouer le niveau pour le vérifier (et donc de le partager) ; ⚠ (warn) n'empêche rien.
     */
    function checks(g, E = engines()) {
        const out = [], w = g.w, N = w * g.h, D = g.d, O = g.o;
        const add = (k, ok, t, v = {}, cells = []) => out.push({k, ok, t, v, cells});
        const where = ch => { const a = []; for (let i = 0; i < N; i++) if (O[i] === ch) a.push(i); return a; };
        const cnt = re => O.filter(c => re.test(c)).length;
        // 1. l'archiviste (et le second, le reflet, le gardien)
        const me = where('@');
        if (me.length === 1) add('moi', true, g.part === 2 && where('&').length ? 'Deux archivistes' : 'Un archiviste');
        else add('moi', false, me.length ? 'Un seul archiviste : il y en a {n}' : 'Il manque l’archiviste (🧑)', {n: me.length}, me);
        if (g.part === 2 && where('&').length > 1) add('deux', false, 'Un seul second archiviste', {}, where('&'));
        if (g.part === 3 && where('R').length > 1) add('reflet', false, 'Un seul reflet', {}, where('R'));
        if (g.part === 3 && where('V').length > 1) add('gardien', false, 'Un seul gardien', {}, where('V'));
        // objets posés sur ce qui ne les porte pas
        const badSpot = [];
        for (let i = 0; i < N; i++) {
            if (O[i] === ' ') continue;
            if (D[i] === '#' || D[i] === '+') badSpot.push(i);
            else if (g.part === 2 && ('123'.includes(D[i]) || D[i] === 'T' || (D[i] === 'O' && O[i] !== ' '))) badSpot.push(i);
        }
        if (badSpot.length) add('poser', false, 'Un objet est posé sur un mur, une porte, une trappe ou un monte-charge (case entourée)', {}, badSpot);
        // 2. les cartons et les emplacements
        if (g.part === 1) {
            const nb = cnt(/\$/), ng = D.filter(c => c === '.').length;
            if (!ng || !nb) add('compte', false, !ng ? 'Il faut au moins un emplacement (🎯)' : 'Il faut au moins un carton (📦)');
            else if (nb === ng) add('compte', true, 'Autant de cartons que d’emplacements ({n})', {n: nb});
            else add('compte', false, 'Cartons : {n}, emplacements : {m} : il en faut autant', {n: nb, m: ng});
        } else if (g.part === 2) {
            const neutral = D.filter(c => c === '.').length, have = cnt(/[$H]/) + 2 * cnt(/[[{]/), goals = D.filter(c => c === '.' || (c >= 'a' && c <= 'e')).length;
            const boxes = cnt(/[$HA-E]/) + cnt(/[[{]/);
            let ok = goals > 0 && boxes > 0;
            if (!goals || !boxes) add('compte', false, !goals ? 'Il faut au moins un emplacement (🎯)' : 'Il faut au moins un carton (📦)');
            if (goals && neutral > have) { ok = false; add('compte', false, 'Pas assez de cartons pour les emplacements neutres (cartons : {n}, emplacements : {m})', {n: have, m: neutral}); }
            for (const L of 'ABCDE') { const need = D.filter(c => c === L.toLowerCase()).length, n = cnt(new RegExp(L)); if (need > n) { ok = false; add('compte', false, 'Pas assez de cartons {x} (cartons : {n}, emplacements : {m})', {x: L, n, m: need}); } }
            if (ok) add('compte', true, boxes > goals ? 'Assez de cartons pour les emplacements (cartons : {n}, emplacements : {m} ; ceux en trop sont permis)' : 'Autant de cartons que d’emplacements ({n})', {n: boxes, m: goals});
        } else {
            const goals = D.filter(c => c === '.').length, full = cnt(/[$FJKLMN]/), small = cnt(/p/), cap = full + (small >> 1);
            if (!goals || !(full + small)) add('compte', false, !goals ? 'Il faut au moins un emplacement (🎯)' : 'Il faut au moins un carton (📦)');
            else if (cap < goals) add('compte', false, 'Pas assez de cartons (cartons : {n}, emplacements : {m})', {n: cap, m: goals});
            else add('compte', true, cap > goals ? 'Assez de cartons pour les emplacements (cartons : {n}, emplacements : {m} ; ceux en trop sont permis)' : 'Autant de cartons que d’emplacements ({n})', {n: cap, m: goals});
        }
        // 3. la salle fermée, et tout ce qu'il faut à l'intérieur
        const start = O.map((c, i) => ('@&R'.includes(c) && c !== ' ' ? i : -1)).filter(i => i >= 0);
        const wallish = i => D[i] === '#' || (g.part === 3 && D[i] === '+');
        const lifts = g.part === 2 ? D.map((c, i) => (c === 'T' ? i : -1)).filter(i => i >= 0) : [];
        const inside = new Set(start), todo = start.slice();
        while (todo.length) { const i = todo.pop(), more = nbrs(g, i); if (lifts.length === 2 && lifts.includes(i)) more.push(lifts[0] === i ? lifts[1] : lifts[0]); for (const j of more) if (!inside.has(j) && !wallish(j)) { inside.add(j); todo.push(j); } }
        if (start.length) {
            const open = [...inside].filter(i => { const r = Math.floor(i / w), c = i % w; return r === 0 || c === 0 || r === g.h - 1 || c === w - 1; });
            if (open.length) add('ferme', false, 'La salle n’est pas fermée par des murs (cases entourées)', {}, open.slice(0, 40));
            else add('ferme', true, 'La salle est fermée par des murs');
            const out2 = [];
            for (let i = 0; i < N; i++) { const isBox = /[$A-EHF[\]{}pJKLMN%]/.test(O[i]) || (g.part === 2 && '123'.includes(O[i])); const isGoal = D[i] === '.' || (g.part === 2 && D[i] >= 'a' && D[i] <= 'e'); if ((isBox || isGoal || O[i] === 'V') && !inside.has(i)) out2.push(i); }
            if (out2.length) add('dehors', false, 'Un carton ou un emplacement est hors de la salle, l’archiviste ne l’atteindra jamais (case entourée)', {}, out2);
            else add('dehors', true, 'Tous les cartons sont atteignables');
        }
        // 4. la partie : chaque porte a sa clé, les monte-charges vont par deux, les cartons datés ont leur année…
        if (g.part === 2) {
            for (const n of '123') {
                const doors = D.map((c, i) => (c === n ? i : -1)).filter(i => i >= 0), keys = where(n);
                if (doors.length && !keys.length) add('porte', false, 'La porte n° {n} n’a pas sa clé', {n}, doors);
                if (keys.length && !doors.length) add('porte', 'warn', 'La clé n° {n} n’ouvre aucune porte', {n}, keys);
            }
            if (/[123]/.test(D.join('')) && !out.some(c => c.k === 'porte' && c.ok === false)) add('porte', true, 'Chaque porte a sa clé');
            if (lifts.length && lifts.length !== 2) add('monte', false, 'Les monte-charges vont par deux (il y en a {n})', {n: lifts.length}, lifts);
            else if (lifts.length) add('monte', true, 'Les deux monte-charges sont reliés');
            if (D.includes('=') && !D.includes('_')) add('dalle', 'warn', 'Une grille sans dalle à bascule reste toujours fermée', {}, D.map((c, i) => (c === '=' ? i : -1)).filter(i => i >= 0));
            if (D.includes('_') && !D.includes('=')) add('dalle', 'warn', 'Une dalle à bascule sans grille ne sert à rien');
            const holes = D.filter(c => c === 'O').length; if (holes > 30) add('trappe', false, '30 trappes au plus (il y en a {n})', {n: holes});
            const badBig = []; for (let i = 0; i < N; i++) { const c = O[i]; if (c === '[' && O[i + 1] !== ']') badBig.push(i); if (c === ']' && O[i - 1] !== '[') badBig.push(i); if (c === '{' && O[i + w] !== '}') badBig.push(i); if (c === '}' && O[i - w] !== '{') badBig.push(i); }
            if (badBig.length) add('grand', false, 'Un grand carton doit tenir sur deux cases', {}, badBig);
        }
        if (g.part === 3) {
            const pivots = D.map((c, i) => (c === '+' ? i : -1)).filter(i => i >= 0), arms = where('%');
            const lone = arms.filter(a => nbrs(g, a).filter(j => D[j] === '+').length !== 1);
            if (lone.length) add('bras', false, 'Un bras de tourniquet doit toucher un pivot, et un seul (case entourée)', {}, lone);
            if (pivots.length > 7) add('bras', false, '7 tourniquets au plus (il y en a {n})', {n: pivots.length}, pivots);
            if (pivots.length && !lone.length && pivots.length <= 7) add('bras', true, 'Chaque bras tient à son pivot');
            const V = where('V');
            if (V.length === 1) {
                const r = routeOf(g, V[0]);
                if (!r.ok) add('ronde', false, r.err, {}, [V[0], ...r.cells]); else add('ronde', true, 'La ronde du gardien revient à son départ ({n} cases)', {n: r.cells.length});
            }
            const W = D.filter(c => c === 'W').length;
            if (W && !(g.x.eau > 0)) add('eau', 'warn', 'La zone inondable ne s’inonde jamais : choisis au bout de combien de pas');
            if (!W && g.x.eau > 0) add('eau', 'warn', 'La fuite est réglée, mais il n’y a pas de zone inondable (💧)');
            const used = DATED.split('').filter(L => O.includes(L));
            if (used.length) {
                const miss = used.filter(L => !(g.x.ans[DATED.indexOf(L)] > 0));
                if (miss.length) add('dates', false, 'Le carton daté {x} n’a pas d’année', {x: miss[0]}, where(miss[0]));
                else {
                    const ys = used.map(L => g.x.ans[DATED.indexOf(L)]);
                    if (ys.some((y, k) => k && y <= ys[k - 1])) add('dates', false, 'Les années vont du plus ancien (J) au plus récent (N)');
                    else add('dates', true, 'Chaque carton daté a son année');
                }
            }
        }
        // 5. un carton coincé dès le départ (les cases mortes des moteurs) — seulement si le niveau se lit
        if (!out.some(c => c.ok === false)) {
            try { const dead = deadBoxes(g, E); if (dead.lost) add('coin', false, 'Un carton est coincé dès le départ (case entourée) : il ne pourra jamais rejoindre un emplacement', {}, dead.cells); else if (dead.cells.length) add('coin', 'warn', 'Un carton ne pourra jamais rejoindre un emplacement (case entourée) : il est en trop', {}, dead.cells); else if (E) add('coin', true, 'Aucun carton n’est coincé dès le départ'); }
            catch (e) { add('moteur', false, 'Le jeu ne peut pas lire ce niveau : {err}', {err: String(e && e.message || e)}); }
        }
        return out;
    }
    /** la ronde du gardien depuis sa case : {ok, cells, err} */
    function routeOf(g, at) {
        const steps = String(g.x.ronde || ''), cells = [at], DV = {u: -g.w, d: g.w, l: -1, r: 1};
        if (steps.length < 2) return {ok: false, cells: [], err: 'Dessine la ronde du gardien (avec les flèches sous la grille) : elle revient à son départ'};
        let p = at;
        for (let k = 0; k < steps.length; k++) {
            const c = p % g.w, d = steps[k];
            if ((d === 'l' && c === 0) || (d === 'r' && c === g.w - 1)) return {ok: false, cells, err: 'La ronde du gardien passe dans un mur'};
            p += DV[d];
            if (p < 0 || p >= g.w * g.h || g.d[p] === '#' || g.d[p] === '+') return {ok: false, cells, err: 'La ronde du gardien passe dans un mur'};
            if (k < steps.length - 1) cells.push(p);
        }
        if (p !== at) return {ok: false, cells, err: 'La ronde du gardien doit revenir à son départ'};
        return {ok: true, cells};
    }
    /** les cartons sur une case morte (moteur de la partie) → {cells, lost} (lost : il en manque alors pour remplir les emplacements) */
    function deadBoxes(g, E) {
        if (!E) return {cells: [], lost: false};
        const cells = [];
        if (g.part === 1) {
            if (!E.p1) return {cells, lost: false};
            const s = E.p1.parse(toLines(g)), dead = E.p1.deadCells(s);
            s.boxes.forEach(b => { if (dead.has(b) && s.map[b] !== '.') cells.push(b); });
            return {cells, lost: cells.length > 0};
        }
        if (g.part === 2) {
            if (!E.p2) return {cells, lost: false};
            const s = E.p2.parse(toLevel(g)), live = E.p2.liveCells(s);
            s.boxes.forEach(v => { const i = v >> 3, k = E.p2.KINDS[v & 7], need = k === 'H' ? '$' : k; if (live[need] && !live[need].has(i)) cells.push(i); if (!live[need] && E.p2.goals(s).length) cells.push(i); });
            return {cells, lost: E.p2.lost(s, live)};
        }
        if (!E.p3) return {cells, lost: false};
        const s = E.p3.parse(toLevel(g)); if (s.S.belts) return {cells, lost: false};
        const live = E.p3.liveCells(s.S);
        s.boxes.forEach(v => { if ((v & 7) !== 2 && !live[v >> 3] && !s.S.goal[v >> 3]) cells.push(v >> 3); });
        // le même calcul que lost() du moteur de la partie 3 (pas exporté) : les cartons vivants, deux petits dossiers pour un carton
        let have = 0, small = 0; s.boxes.forEach(v => { if (!live[v >> 3]) return; if ((v & 7) === 2) small++; else have++; });
        return {cells, lost: have + (small >> 1) < s.S.goals.length};
    }
    const blocking = list => list.filter(c => c.ok === false);
    /** les moteurs chargés (navigateur : window ; Node : require) */
    function engines() {
        const R = typeof window !== 'undefined' ? window : root;
        let p1 = R.LCNDA_DEFIS?.soko || null, p2 = R.LCNDA_CARTONS2 || null, p3 = R.LCNDA_CARTONS3 || null;
        if (typeof require === 'function' && typeof window === 'undefined') {
            try { p1 = p1 || require('./app-jeu-defis-moteur.js').soko; } catch (_) {}
            try { p2 = p2 || require('./app-jeu-cartons2-moteur.js'); } catch (_) {}
            try { p3 = p3 || require('./app-jeu-cartons3-moteur.js'); } catch (_) {}
        }
        return {p1, p2, p3};
    }

    /* ───── rejouer une suite de pas avec le moteur de la partie → {won, pushes, moves, d (difficulté), changes} ───── */
    function replay(g, path, E = engines()) {
        const steps = String(path || '').replace(/(\d+)([udlrUDLRx])/g, (_, k, d) => d.repeat(Math.min(9999, Number(k))));
        let pushes = 0, changes = 0, last = null, moves = 0;
        if (g.part === 1) {
            const s = E.p1.parse(toLines(g));
            for (const d of steps) { const r = E.p1.move(s, d); if (!r.moved) return {won: false}; moves++; if (r.pushed) { pushes++; if (last !== null && last !== s.p) changes++; last = r.box; } } // s.p : la case d'où part le carton poussé
            return {won: E.p1.won(s), pushes, moves, changes, d: pushes + 2 * changes};
        }
        if (g.part === 2) {
            const s = E.p2.parse(toLevel(g));
            for (const a of steps) { const r = E.p2.move(s, a); if (!r.moved) return {won: false}; moves++; if (r.pushed || r.pulled) { pushes++; const b = r.ch?.box; if (b) { if (last !== null && last !== b.from) changes++; last = b.to; } } }
            const won = E.p2.won(s) && !(s.maxPushes && s.pushes > s.maxPushes);
            return {won, pushes, moves, changes, d: pushes + 2 * changes};
        }
        let s = E.p3.parse(toLevel(g));
        for (const a of steps) { const r = E.p3.next(s, a); if (!r || r.lost) return {won: false}; moves++; if (r.pushed || r.rot || r.rpushed) { pushes++; if (last !== null && last !== s.p) changes++; last = r.s.p; } s = r.s; }
        return {won: E.p3.won(s), pushes, moves, changes, d: pushes + 2 * changes};
    }
    /* ───── ⭐ la difficulté estimée : poussées + 2 × changements de carton (le calcul des générateurs du jeu, sans les états), rangée
     * comme les niveaux du jeu. Partie 1 : la médiane de chaque palier (Débutant 12 … Grand maître 97) ; parties 2 et 3 : les quintiles
     * de leurs salles (mesurés sur les 1 820 et 2 450 niveaux, solutions gardées rejouées). Les états essayés par le résolveur ajoutent
     * une étoile au-delà de 150 000. */
    const TIER_MED = [12, 20, 38, 47, 70, 73, 79, 84, 97];
    const TIER_NAMES = ['Débutant', 'Facile', 'Moyen', 'Corsé', 'Difficile', 'Très difficile', 'Expert', 'Maître', 'Grand maître'];
    const QUINT = {2: [19, 28, 37, 52], 3: [19, 25, 31, 42]};
    function stars(part, d, n = 0) {
        let s, tier = -1;
        if (part === 1) { tier = 0; TIER_MED.forEach((m, k) => { if (d >= m - (k ? (m - TIER_MED[k - 1]) / 2 : 0)) tier = k; }); s = [1, 1, 2, 2, 3, 3, 4, 4, 5][tier]; }
        else { s = 1; QUINT[part].forEach(q => { if (d >= q) s++; }); }
        if (n >= 150000) s = Math.min(5, s + 1);
        return {stars: s, tier: tier >= 0 ? TIER_NAMES[tier] : ''};
    }

    /* ───── ▶ voir pas à pas : l'état d'un moteur → une grille de l'atelier ───── */
    function frames(g, path, E = engines()) {
        const steps = String(path || ''), out = [copy(g)];
        if (g.part === 1) {
            const s = E.p1.parse(toLines(g));
            for (const d of steps) { if (!E.p1.move(s, d).moved) break; const f = copy(g); f.o = f.o.map(c => (c === '@' || c === '$' ? ' ' : c)); f.o[s.p] = '@'; s.boxes.forEach(b => { f.o[b] = '$'; }); out.push(f); }
            return out;
        }
        if (g.part === 2) {
            const s = E.p2.parse(toLevel(g));
            for (const a of steps) {
                if (!E.p2.move(s, a).moved) break;
                const f = copy(g); f.o = f.o.map(() => ' ');
                s.ps.forEach((p, k) => { f.o[p] = k ? '&' : '@'; });
                s.boxes.forEach(v => { f.o[v >> 3] = E.p2.KINDS[v & 7]; });
                s.bigs.forEach(v => { const [x, y] = E.p2.bigPair(s, v); f.o[x] = v & 1 ? '{' : '['; f.o[y] = v & 1 ? '}' : ']'; });
                Object.keys(s.keyAt).forEach(i => { if (E.p2.keyHere(s, Number(i))) f.o[i] = String(s.keyAt[i]); });
                s.holes.forEach((h, k) => { if (s.fill & (1 << k)) f.d[h] = ' '; });
                for (let i = 0; i < f.d.length; i++) if ('123'.includes(f.d[i]) && !E.p2.doorShut(s, i)) f.d[i] = ' ';
                out.push(f);
            }
            return out;
        }
        let s = E.p3.parse(toLevel(g));
        for (const a of steps) {
            const r = E.p3.next(s, a); if (!r || r.lost) break; s = r.s;
            const f = copy(g); f.o = f.o.map(() => ' ');
            const occ = E.p3.occOf(s);
            for (let i = 0; i < occ.length; i++) { const o = occ[i]; if (o === 1000) f.o[i] = '@'; else if (o === 1001) f.o[i] = 'R'; else if (o === 1002) f.o[i] = 'V'; else if (o === 1003) f.o[i] = '%'; else if (o >= 0) f.o[i] = E.p3.KCH[s.boxes[o] & 7]; }
            out.push(f);
        }
        return out;
    }

    /* ───── 🔤 le code à partager ───── */
    const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    function b64url(bytes) { let s = ''; for (let i = 0; i < bytes.length; i += 3) { const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0); s += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < bytes.length ? B64[n >> 6 & 63] : '') + (i + 2 < bytes.length ? B64[n & 63] : ''); } return s; }
    function unb64url(s) {
        if (!/^[A-Za-z0-9_-]*$/.test(s) || s.length % 4 === 1) return null;
        const out = []; let buf = 0, bits = 0;
        for (const ch of s) { buf = (buf << 6) | B64.indexOf(ch); bits += 6; if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); } }
        return Uint8Array.from(out);
    }
    const utf8 = s => (typeof TextEncoder !== 'undefined' ? new TextEncoder().encode(s) : Uint8Array.from(Buffer.from(s, 'utf8')));
    const unutf8 = b => { try { return new TextDecoder('utf-8', {fatal: true}).decode(b); } catch (_) { return null; } };
    function hash(s) { let h = 0x811c9dc5; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36).padStart(7, '0'); }
    /** RLE : une suite d'au moins 4 fois le même signe → « ! » + le nombre en base 36 (4 à 35) + le signe (« ! » n'est dans aucun format) */
    function rle(s) { let out = ''; for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j] === s[i] && j - i < 35) j++; const n = j - i; out += n >= 4 ? `!${n.toString(36)}${s[i]}` : s[i].repeat(n); i = j; } return out; }
    function unrle(s, max) { let out = ''; for (let i = 0; i < s.length; i++) { if (s[i] === '!') { const n = parseInt(s[i + 1], 36), ch = s[i + 2]; if (!(n >= 4 && n <= 35) || ch === undefined) return null; out += ch.repeat(n); i += 2; } else out += s[i]; if (out.length > max) return null; } return out; }
    const sig = g => hash(`${g.part}|${g.w}x${g.h}|${g.d.join('')}|${g.o.join('')}|${JSON.stringify(cleanX(g.part, g.x))}`);
    const packSol = t => String(t || '').replace(/([udlrUDLRx])\1+/g, m => `${m.length}${m[0]}`);
    /** level : {part…, name, ver: {n, sol}} → « PC2-9x7-…-abcd » */
    function encode(lv) {
        const g = lv, x = cleanX(g.part, g.x), ex = {};
        if (g.part === 2) { if (x.pushes) ex.pu = x.pushes; if (x.pulls) ex.pl = x.pulls; if (x.dark) ex.dk = x.dark; }
        if (g.part === 3) { if (x.ans.some(Boolean)) ex.ans = x.ans.slice(0, 1 + x.ans.reduce((m, y, k) => (y ? k : m), -1)); if (x.eau) ex.eau = x.eau; if (x.ronde && g.o.includes('V')) ex.r = x.ronde; }
        const P = {v: FORMAT, p: g.part, w: g.w, h: g.h, t: rle(g.d.join('')), o: rle(g.o.join('')), n: cleanName(lv.name)};
        if (Object.keys(ex).length) P.x = ex;
        if (lv.ver && lv.ver.n > 0) { P.a = lv.ver.n; if (lv.ver.sol) P.s = packSol(lv.ver.sol); }
        const data = b64url(utf8(JSON.stringify(P)));
        const head = `PC${g.part}-${g.w}x${g.h}`;
        return `${head}-${data}-${hash(head + data).slice(-4)}`;
    }
    const cleanName = n => String(n || '').replace(/[\u0000-\u001f\u007f<>\u202A-\u202E\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
    /**
     * lire un code → {ok: true, level: {part, w, h, d, o, x, name, ver: {by: 'auteur', n, sol}}} ou {ok: false, err: 'texte'}.
     * Strict : forme, taille (5 à 25), longueur, contrôle, signes permis par la partie, réglages bornés, niveau sans ✗, et la solution de
     * son auteur rejouée par le moteur (sinon refusé : seuls les niveaux vérifiés se partagent).
     */
    function decode(code, E = engines()) {
        const raw = String(code ?? '');
        if (raw.length > CODE_MAX + 200) return {ok: false, err: 'Ce code est trop long'};
        const c = raw.replace(/\s+/g, '');
        const m = c.match(/^PC([123])-(\d{1,2})x(\d{1,2})-([A-Za-z0-9_-]+)-([0-9a-z]{4})$/);
        if (!m) return {ok: false, err: 'Ce n’est pas un code de niveau (il commence par « PC1- », « PC2- » ou « PC3- »)'};
        if (c.length > CODE_MAX) return {ok: false, err: 'Ce code est trop long'};
        const [, P, W, H, data, chk] = m, head = `PC${P}-${W}x${H}`;
        if (hash(head + data).slice(-4) !== chk) return {ok: false, err: 'Ce code est abîmé (une lettre a changé) : recopie-le en entier'};
        const bytes = unb64url(data), txt = bytes && unutf8(bytes);
        let J = null; try { J = txt ? JSON.parse(txt) : null; } catch (_) { J = null; }
        if (!J || typeof J !== 'object' || Array.isArray(J)) return {ok: false, err: 'Ce code est abîmé : recopie-le en entier'};
        if (J.v !== FORMAT) return {ok: false, err: 'Ce code vient d’une version plus récente de l’app'};
        const part = Number(P), w = Number(W), h = Number(H);
        if (J.p !== part || J.w !== w || J.h !== h) return {ok: false, err: 'Ce code est abîmé : recopie-le en entier'};
        if (!(w >= MIN && w <= MAX && h >= MIN && h <= MAX)) return {ok: false, err: 'Taille de niveau impossible (de 5 × 5 à 25 × 25)'};
        if (typeof J.t !== 'string' || typeof J.o !== 'string') return {ok: false, err: 'Ce code est abîmé : recopie-le en entier'};
        const t = unrle(J.t, w * h), o = unrle(J.o, w * h);
        if (t === null || o === null || t.length !== w * h || o.length !== w * h) return {ok: false, err: 'Ce code est abîmé : recopie-le en entier'};
        for (const ch of t) if (!DECOR[part].includes(ch)) return {ok: false, err: 'Ce code contient un signe inconnu'};
        for (const ch of o) if (ch !== ' ' && !OBJ[part].includes(ch)) return {ok: false, err: 'Ce code contient un signe inconnu'};
        const ex = J.x && typeof J.x === 'object' && !Array.isArray(J.x) ? J.x : {};
        const okKeys = part === 2 ? ['pu', 'pl', 'dk'] : part === 3 ? ['ans', 'eau', 'r'] : [];
        if (Object.keys(ex).some(k => !okKeys.includes(k))) return {ok: false, err: 'Ce code contient un réglage inconnu'};
        if (part === 3 && ex.ans !== undefined && (!Array.isArray(ex.ans) || ex.ans.length > 5 || ex.ans.some(y => !Number.isInteger(y) || (y !== 0 && (y < 1000 || y > 2100))))) return {ok: false, err: 'Ce code contient une année impossible'};
        if (part === 3 && ex.r !== undefined && !/^[udlr]{0,400}$/.test(String(ex.r))) return {ok: false, err: 'Ce code est abîmé : recopie-le en entier'};
        for (const k of ['pu', 'pl', 'dk', 'eau']) if (ex[k] !== undefined && !(Number.isInteger(ex[k]) && ex[k] >= 0 && ex[k] <= 999)) return {ok: false, err: 'Ce code contient un réglage impossible'};
        const x = part === 2 ? cleanX(2, {pushes: ex.pu, pulls: ex.pl, dark: ex.dk}) : part === 3 ? cleanX(3, {ans: ex.ans || [], eau: ex.eau, ronde: ex.r}) : {};
        const g = {part, w, h, d: [...t], o: [...o], x};
        if (typeof J.n !== 'string' || J.n.length > NAME_MAX * 2) return {ok: false, err: 'Ce code est abîmé : recopie-le en entier'};
        const name = cleanName(J.n);
        if (!(Number.isInteger(J.a) && J.a > 0) || typeof J.s !== 'string' || !/^[0-9udlrUDLRx]{1,6000}$/.test(J.s)) return {ok: false, err: 'Ce niveau n’a pas été vérifié par son auteur : seuls les niveaux vérifiés se partagent'};
        const bad = blocking(checks(g, E));
        if (bad.length) return {ok: false, err: 'Ce niveau a une erreur : {err}', v: {err: bad[0].t}, vv: bad[0].v};
        const sol = J.s.replace(/(\d+)([udlrUDLRx])/g, (_, k, d) => d.repeat(Math.min(9999, Number(k))));
        if (sol.length > SOL_MAX * 4) return {ok: false, err: 'Ce code est trop long'};
        const r = replay(g, sol, E);
        if (!r.won) return {ok: false, err: 'La solution de son auteur ne finit pas ce niveau : il est refusé'};
        return {ok: true, level: {...g, name, ver: {by: 'auteur', n: r.pushes, moves: r.moves, sol, sig: sig(g)}, d: g.d, o: g.o}};
    }

    /* ───── ⤓ le fichier « niveaux » ───── */
    function fileOf(list) {
        return {format: 'lcnda-niveaux', v: FORMAT, made: new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10), levels: list.map(lv => ({code: encode(lv), ...(Array.isArray(lv.recs) && lv.recs.length ? {recs: lv.recs.slice(0, 20).map(r => ({who: cleanName(r.who).slice(0, 30), v: r.v}))} : {})}))};
    }
    /** lire un fichier « niveaux » (texte) → {ok, levels: [{level, recs}], refused: [{err}]} ou {ok: false, err} */
    function readFile(text, E = engines()) {
        if (typeof text !== 'string' || text.length > 4 * 1024 * 1024) return {ok: false, err: 'Ce fichier est trop gros pour un fichier « niveaux »'};
        let J = null; try { J = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (_) { J = null; }
        if (!J || J.format !== 'lcnda-niveaux' || !Array.isArray(J.levels)) return {ok: false, err: 'Ce n’est pas un fichier « niveaux » de l’app'};
        if (J.v !== FORMAT) return {ok: false, err: 'Ce fichier vient d’une version plus récente de l’app'};
        if (J.levels.length > FILE_MAX_LEVELS) return {ok: false, err: '500 niveaux au plus par fichier'};
        const levels = [], refused = [];
        for (const it of J.levels) {
            const r = it && typeof it.code === 'string' ? decode(it.code, E) : {ok: false, err: 'Ce code est abîmé : recopie-le en entier'};
            if (!r.ok) { refused.push(r); continue; }
            const recs = Array.isArray(it.recs) ? it.recs.filter(x => x && typeof x.who === 'string' && Number.isInteger(x.v) && x.v > 0 && x.v < 1e6).slice(0, 20).map(x => ({who: cleanName(x.who).slice(0, 30) || '?', v: x.v})) : [];
            levels.push({level: r.level, recs});
        }
        return {ok: true, levels, refused};
    }

    const API = {MIN, MAX, CODE_MAX, FORMAT, DECOR, OBJ, PALETTE, DATED, TIER_NAMES, blank, copy, cleanX, paint, erase, rect, fill, rotate, mirror, resize, randomRoom, rng,
        toLines, toLevel, fromLevel, mechsOf, checks, blocking, routeOf, deadBoxes, engines, replay, stars, frames, encode, decode, fileOf, readFile, sig, hash, rle, unrle, cleanName, packSol};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_ATELIER_NIV = API;
})(typeof window !== 'undefined' ? window : globalThis);
