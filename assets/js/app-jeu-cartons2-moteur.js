/* LCNDA — 📦 Pousse-cartons des archives, partie 2 « Salles spéciales » : le moteur (sans écran), testé dans Node
 * (tests/test-jeux-cartons2.js). Les niveaux sont dans app-jeu-cartons2-niveaux.js, l'écran dans app-jeu-cartons2.js.
 * Le moteur de la partie 1 (app-jeu-defis-moteur.js) n'est pas touché : celui-ci est à part.
 * window.LCNDA_CARTONS2 (navigateur) ou require('./app-jeu-cartons2-moteur.js') (Node).
 *
 * ═════════ Le format d'un niveau ═════════
 * Deux couches de même taille, des lignes séparées par « | » :
 *   - le DÉCOR (ce qui ne bouge pas) :
 *       #  mur                         (espace)  sol                 .  emplacement (pour un carton neutre, lourd ou grand)
 *       a b c d e  emplacements cotés A… E      O  trappe du plancher (ouverte)
 *       ~  parquet ciré                < > ^ v  sens unique (gauche, droite, haut, bas)
 *       1 2 3  porte n° 1, 2, 3 (fermée tant que la clé du même numéro n'est pas ramassée)
 *       _  dalle à bascule             =  grille (ouverte tant qu'une dalle est occupée)
 *       T  monte-charge (deux par niveau, reliés)
 *   - les OBJETS (ce qui bouge ou se ramasse), une espace = rien :
 *       @  archiviste (le premier)     &  le second archiviste (chapitre « Deux archivistes »)
 *       $  carton                      A B C D E  cartons cotés      H  carton lourd
 *       [ ]  grand carton couché (gauche, droite)       { }  grand carton debout (haut, bas)
 *       1 2 3  clé n° 1, 2, 3
 * Un niveau : {id, ch (chapitre), mech: ['trappe', …], t: 'décor', o: 'objets', sol: 'solution', pushes (limite, ou 0),
 *              pulls (tirages du chariot, ou 0), dark (rayon de vue, ou 0)}.
 *
 * ═════════ Les pas (dans une solution, dans move, dans hint) ═════════
 *   u d l r  marcher (ou pousser) vers le haut, le bas, la gauche, la droite
 *   U D L R  🛒 tirer : l'archiviste fait un pas dans ce sens et tire le carton qui était derrière lui (de l'autre côté)
 *   x        👥 bascule : on passe à l'autre archiviste
 * Une solution gardée s'écrit en abrégé : « 3r » = « rrr », « 2U » = « UU ».
 *
 * ═════════ Les règles (exactes) ═════════
 * Les cartons « normaux » sont le carton neutre ($) et les cartons cotés (A… E).
 *  1 🕳️ Trappe (O) : un carton normal poussé dans une trappe ouverte y tombe et la bouche : la case devient du sol pour toujours
 *    (le carton disparaît). L'archiviste ne peut pas entrer dans une trappe ouverte. Le lourd et le grand carton n'y vont pas (bloqués).
 *  2 🧴 Parquet ciré (~) : après chaque pas d'un carton normal, s'il est arrivé sur du ciré, il continue tout seul dans le même sens,
 *    case par case, jusqu'à ce que la case suivante l'arrête (mur, carton, archiviste, porte ou grille fermée, flèche contraire, clé).
 *    Il s'arrête sur la première case NON cirée qu'il atteint. Une trappe sur son chemin l'avale ; un monte-charge le fait sortir de
 *    l'autre côté, et il continue s'il sort sur du ciré. L'archiviste ne glisse jamais ; le lourd et le grand carton non plus.
 *  3 ➡️ Sens unique (< > ^ v) : on n'entre sur une case fléchée et on n'en sort qu'en allant dans le sens de la flèche,
 *    archiviste comme carton (on ne la traverse donc ni à contresens, ni de côté).
 *  4 🏷️ Cartons cotés : le carton A va sur l'emplacement a, B sur b… ; un carton neutre ne compte que sur un emplacement neutre (.).
 *  5 🗄️ Grand carton : il prend deux cases ; on le pousse par n'importe laquelle de ses cases et il avance d'une case en entier ;
 *    les cases d'arrivée doivent être libres (sol, emplacement, ciré, dalle, grille ouverte, flèche dans le bon sens : pas de trappe,
 *    de monte-charge ni de clé). Il compte pour les deux emplacements neutres qu'il couvre.
 *  6 🪨 Carton lourd (H) : il n'avance (d'une case) que si les DEUX cases devant lui, dans le sens de la poussée, sont libres
 *    (même sens de « libre » que pour le grand carton). Il va sur un emplacement neutre.
 *  7 🛒 Chariot : le niveau donne un nombre de tirages. Un tirage (U D L R) : l'archiviste fait un pas en arrière dans ce sens et
 *    tire le carton normal qui était de l'autre côté de lui ; ce carton prend la place qu'il quitte. Pas de tirage par le monte-charge.
 *  8 🔑 Clé et porte : l'archiviste ramasse une clé en marchant dessus ; toutes les portes du même numéro s'ouvrent pour toujours.
 *    Une porte fermée est un mur pour tous. Un carton ne peut pas aller sur une clé (il ne la ramasse pas).
 *  9 ⚖️ Dalle à bascule (_) et grille (=) : les grilles sont ouvertes tant qu'au moins une dalle porte un carton (de toute sorte) ou un
 *    archiviste. On ne peut ENTRER dans une grille que si elle est ouverte à cet instant, sans compter ce qui bouge (l'archiviste qui
 *    quitte la dalle la referme derrière lui). Une grille ne se referme jamais sur ce qui est dedans : on peut toujours en sortir.
 * 10 🛗 Monte-charge (T) : deux trappes reliées. Ce qui entre dans l'une (carton normal poussé, ou archiviste qui marche) ressort tout
 *    de suite par l'autre, sur la case voisine dans le MÊME sens, si cette case est libre ; sinon le pas est refusé. Personne ne
 *    reste sur un monte-charge. Le lourd et le grand carton ne le prennent pas.
 * 11 🔦 Salle sans lumière : seule la vue change (rayon « dark » autour de l'archiviste ; ce qui a été vu reste en gris). Moteur classique.
 * 12 ⏱️ Poussées comptées : il faut gagner en « pushes » poussées au plus (les pas sont libres). Au-delà, le niveau n'est pas réussi.
 * 13 👥 Deux archivistes : x passe de l'un à l'autre ; celui qu'on ne joue pas est un obstacle (comme un mur) pour l'autre et pour les cartons.
 * On gagne quand CHAQUE emplacement est occupé par un carton qui lui va (s'il reste des cartons en trop, ce n'est pas grave).
 */
(function (root) {
    'use strict';

    const FORMAT = 1;
    const DIRS = {u: [-1, 0], d: [1, 0], l: [0, -1], r: [0, 1]};
    const BACK = {u: 'd', d: 'u', l: 'r', r: 'l'};
    const ARROW = {'^': 'u', v: 'd', '<': 'l', '>': 'r'};
    /** les sortes de cartons (dans s.boxes, chaque carton est un nombre : case × 8 + sorte) */
    const KINDS = ['$', 'A', 'B', 'C', 'D', 'E', 'H'];
    const HEAVY = 6;
    const MECHS = ['trappe', 'cire', 'sens', 'cotes', 'grand', 'lourd', 'chariot', 'cle', 'dalle', 'monte', 'noir', 'compte', 'deux'];

    /* ─────────── lire un niveau ─────────── */
    const rowsOf = t => (Array.isArray(t) ? t : String(t || '').split('|'));
    /**
     * lire un niveau → l'état de départ. L'état est fait de nombres et de chaînes (il se garde en JSON) :
     * {w, h, map (le décor, une chaîne w × h ; « - » = dehors), lifts [a, b], holes [cases], keyAt {case: n}, plates [cases],
     *  pullsMax, maxPushes, dark,
     *  ps [cases des archivistes], a (celui qu'on joue), boxes [case × 8 + sorte, triés], bigs [case du haut/gauche × 2 + (1 si debout), triés],
     *  keys (masque des clés ramassées), fill (masque des trappes bouchées), pl (tirages restants), moves, pushes, pulls}
     */
    function parse(lv) {
        const T = rowsOf(lv.t), O = rowsOf(lv.o || '');
        const h = T.length, w = Math.max(...T.map(r => r.length));
        const map = [], ps = [null, null], boxes = [], bigs = [], keyAt = {}, holes = [], lifts = [], plates = [];
        for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) {
            const i = r * w + c, t = T[r][c] || ' ', o = (O[r] || '')[c] || ' ';
            map.push(t);
            if (t === 'O') holes.push(i);
            if (t === 'T') lifts.push(i);
            if (t === '_') plates.push(i);
            if (o === '@') ps[0] = i;
            else if (o === '&') ps[1] = i;
            else if (KINDS.includes(o)) boxes.push(i * 8 + KINDS.indexOf(o));
            else if (o === '[') bigs.push(i * 2);
            else if (o === '{') bigs.push(i * 2 + 1);
            else if ('123'.includes(o)) keyAt[i] = Number(o);
        }
        const players = ps.filter(x => x !== null);
        // le dehors : ce qu'aucun chemin (même à travers portes, trappes et monte-charge) n'atteint depuis les archivistes
        const seen = new Set(players), todo = players.slice();
        while (todo.length) {
            const i = todo.pop(), more = [];
            for (const d in DIRS) more.push(nbW(w, h, i, d));
            if (map[i] === 'T' && lifts.length === 2) more.push(lifts[0] === i ? lifts[1] : lifts[0]);
            for (const j of more) if (j >= 0 && map[j] !== '#' && !seen.has(j)) { seen.add(j); todo.push(j); }
        }
        for (let i = 0; i < map.length; i++) if (map[i] !== '#' && !seen.has(i)) map[i] = '-';
        return {
            id: lv.id || '', w, h, map: map.join(''), lifts, holes, keyAt, plates,
            pullsMax: Number(lv.pulls) || 0, maxPushes: Number(lv.pushes) || 0, dark: Number(lv.dark) || 0,
            ps: players, a: 0, boxes: boxes.sort((x, y) => x - y), bigs: bigs.sort((x, y) => x - y),
            keys: 0, fill: 0, pl: Number(lv.pulls) || 0, moves: 0, pushes: 0, pulls: 0,
        };
    }
    function nbW(w, h, i, d) { const [dr, dc] = DIRS[d], r = Math.floor(i / w) + dr, c = i % w + dc; return r < 0 || c < 0 || r >= h || c >= w ? -1 : r * w + c; }
    const nb = (s, i, d) => nbW(s.w, s.h, i, d);

    /* ─────────── ce qu'il y a sur une case ─────────── */
    function bigPair(s, v) { const i = v >> 1; return [i, (v & 1) ? i + s.w : i + 1]; }
    /** l'occupant d'une case : {k: 'p', n} archiviste, {k: 'b', n} carton (n : rang dans s.boxes), {k: 'g', n} grand carton, ou null */
    function who(s, i) {
        for (let n = 0; n < s.ps.length; n++) if (s.ps[n] === i) return {k: 'p', n};
        for (let n = 0; n < s.boxes.length; n++) if ((s.boxes[n] >> 3) === i) return {k: 'b', n};
        for (let n = 0; n < s.bigs.length; n++) { const [x, y] = bigPair(s, s.bigs[n]); if (x === i || y === i) return {k: 'g', n}; }
        return null;
    }
    const holeOpen = (s, i) => s.map[i] === 'O' && !(s.fill & (1 << s.holes.indexOf(i)));
    const keyHere = (s, i) => { const n = s.keyAt[i]; return n ? !(s.keys & (1 << n)) : false; };
    const doorShut = (s, i) => '123'.includes(s.map[i]) && !(s.keys & (1 << Number(s.map[i])));
    /** une dalle est-elle tenue (par autre chose que ce qui est dans skip : {p: rang d'archiviste, b: rang de carton, g: rang de grand}) */
    function plateHeld(s, skip = {}) {
        for (const i of s.plates) {
            const o = who(s, i); if (!o) continue;
            if (o.k === 'p' && skip.p === o.n) continue;
            if (o.k === 'b' && skip.b === o.n) continue;
            if (o.k === 'g' && skip.g === o.n) continue;
            return true;
        }
        return false;
    }
    /** les murs « durs » pour tout le monde (case hors grille, mur, dehors, porte fermée) */
    const hard = (s, i) => i < 0 || s.map[i] === '#' || s.map[i] === '-' || doorShut(s, i);
    /** le sens unique : peut-on sortir de i et entrer dans j en allant vers d ? */
    const arrowsOk = (s, i, j, d) => { const a = ARROW[s.map[i]], b = ARROW[s.map[j]]; return (!a || a === d) && (!b || b === d); };
    /** la grille j laisse-t-elle entrer (skip : ce qui bouge ne compte pas) */
    const gateOk = (s, j, skip) => s.map[j] !== '=' || plateHeld(s, skip);

    /* ─────────── un pas ─────────── */
    const copy = s => ({...s, ps: s.ps.slice(), boxes: s.boxes.slice(), bigs: s.bigs.slice()});
    /**
     * Le chemin d'un carton normal (rang n) qui part de « from » vers d (après une poussée, ou depuis un monte-charge) :
     * → null si le PREMIER pas est impossible ; sinon {to (case finale, ou -1 s'il est tombé), fell (case de la trappe), slid (nombre de cases), lift}
     */
    function slide(s, n, from, d) {
        let pos = from, steps = 0, lift = false;
        for (let guard = 0; guard < 200; guard++) {
            let to = nb(s, pos, d);
            if (!boxCanEnter(s, n, pos, to, d)) return steps ? {to: pos, slid: steps, lift} : null;
            if (s.map[to] === 'T') { // le monte-charge : on ressort à côté de l'autre, dans le même sens
                const other = s.lifts[0] === to ? s.lifts[1] : s.lifts[0], out = other === undefined ? -1 : nb(s, other, d);
                if (out < 0 || s.map[out] === 'T' || !boxCanEnter(s, n, other, out, d)) return steps ? {to: pos, slid: steps, lift} : null;
                to = out; lift = true;
            }
            steps++;
            if (holeOpen(s, to)) return {to: -1, fell: to, slid: steps, lift};
            pos = to;
            if (s.map[pos] !== '~') return {to: pos, slid: steps, lift};
        }
        return {to: pos, slid: steps, lift};
    }
    /** un carton normal (rang n) peut-il passer de i à j vers d ? (le carton lui-même ne se gêne pas) */
    function boxCanEnter(s, n, i, j, d) {
        if (hard(s, j) || !arrowsOk(s, i, j, d) || keyHere(s, j)) return false;
        const o = who(s, j); if (o && !(o.k === 'b' && o.n === n)) return false;
        return gateOk(s, j, {b: n});
    }
    /** « libre » pour le lourd et le grand carton : pas de mur, porte, trappe ouverte, monte-charge, clé, occupant (sauf skip), grille fermée, flèche contraire */
    function freeFor(s, i, j, d, skip) {
        if (hard(s, j) || s.map[j] === 'T' || holeOpen(s, j) || keyHere(s, j) || !arrowsOk(s, i, j, d)) return false;
        const o = who(s, j); if (o && !(o.k === skip.k && o.n === skip.n)) return false;
        return gateOk(s, j, skip.k === 'b' ? {b: skip.n} : {g: skip.n});
    }
    /** l'archiviste (rang m) peut-il passer de i à j vers d (sans pousser) ? → la case où il arrive (monte-charge compris), ou -1 */
    function walkTo(s, m, i, j, d) {
        if (hard(s, j) || holeOpen(s, j) || !arrowsOk(s, i, j, d)) return -1;
        if (who(s, j)) return -1;
        if (!gateOk(s, j, {p: m})) return -1;
        if (s.map[j] === 'T') {
            const other = s.lifts[0] === j ? s.lifts[1] : s.lifts[0], out = other === undefined ? -1 : nb(s, other, d);
            if (out < 0 || s.map[out] === 'T' || hard(s, out) || holeOpen(s, out) || !arrowsOk(s, other, out, d) || who(s, out) || !gateOk(s, out, {p: m})) return -1;
            return out;
        }
        return j;
    }
    const takeKey = (s, i) => { if (keyHere(s, i)) { s.keys |= 1 << s.keyAt[i]; return s.keyAt[i]; } return 0; };
    /**
     * le pas suivant (sans toucher à s) : a = 'u'|'d'|'l'|'r' (marcher, pousser), 'U'|'D'|'L'|'R' (tirer), 'x' (bascule)
     * → {s: le nouvel état, r: {moved, pushed, pulled, swapped, won, ch: ce qui a changé}} ; ou null si le pas est impossible
     */
    function next(s0, a) {
        if (a === 'x') {
            if (s0.ps.length < 2) return null;
            const s = copy(s0); s.a = 1 - s.a;
            return {s, r: {moved: true, swapped: true, won: won(s), ch: {player: s.a}}};
        }
        const pull = 'UDLR'.includes(a) && a.length === 1, d = pull ? a.toLowerCase() : a;
        if (!DIRS[d]) return null;
        const m = s0.a, p = s0.ps[m], t = nb(s0, p, d);
        if (t < 0) return null;
        if (pull) {
            if (!(s0.pl > 0)) return null;
            const q = nb(s0, p, BACK[d]), o = q >= 0 ? who(s0, q) : null;
            if (!o || o.k !== 'b' || (s0.boxes[o.n] & 7) === HEAVY) return null;
            if (s0.map[t] === 'T') return null;
            const dest = walkTo(s0, m, p, t, d); if (dest < 0) return null;
            if (!arrowsOk(s0, q, p, d)) return null;
            const s = copy(s0); s.ps[m] = dest;
            if (!gateOk(s, p, {b: o.n})) return null;
            const kind = s.boxes[o.n] & 7; s.boxes[o.n] = p * 8 + kind; s.boxes.sort((x, y) => x - y);
            const key = takeKey(s, dest);
            s.pl--; s.pulls++; s.moves++;
            return {s, r: {moved: true, pulled: true, won: won(s), ch: {from: p, to: dest, box: {from: q, to: p}, key}}};
        }
        const o = who(s0, t);
        if (!o) {
            const dest = walkTo(s0, m, p, t, d); if (dest < 0) return null;
            const s = copy(s0); s.ps[m] = dest; s.moves++;
            const key = takeKey(s, dest);
            return {s, r: {moved: true, pushed: false, won: won(s), ch: {from: p, to: dest, key, lift: dest !== t}}};
        }
        if (o.k === 'p') return null; // l'autre archiviste : un mur
        // pousser : l'archiviste doit pouvoir sortir de sa case et entrer sur celle du carton
        if (!arrowsOk(s0, p, t, d)) return null;
        const s = copy(s0); let box;
        if (o.k === 'b') {
            const v = s.boxes[o.n], kind = v & 7;
            if (kind === HEAVY) {
                const t1 = nb(s, t, d), t2 = t1 >= 0 ? nb(s, t1, d) : -1;
                if (!freeFor(s, t, t1, d, {k: 'b', n: o.n}) || !freeFor(s, t1, t2, d, {k: 'b', n: o.n})) return null;
                s.boxes[o.n] = t1 * 8 + kind; box = {from: t, to: t1, heavy: true};
            } else {
                const r = slide(s, o.n, t, d); if (!r) return null;
                if (r.to < 0) { s.boxes.splice(o.n, 1); s.fill |= 1 << s.holes.indexOf(r.fell); box = {from: t, to: -1, fell: r.fell, slid: r.slid, lift: r.lift}; } else { s.boxes[o.n] = r.to * 8 + kind; box = {from: t, to: r.to, slid: r.slid, lift: r.lift}; }
            }
            s.boxes.sort((x, y) => x - y);
        } else {
            const v = s.bigs[o.n], [x, y] = bigPair(s, v), nx = nb(s, x, d), ny = nb(s, y, d);
            if (nx < 0 || ny < 0) return null;
            for (const [from, to] of [[x, nx], [y, ny]]) if (!(to === x || to === y) && !freeFor(s, from, to, d, {k: 'g', n: o.n})) return null;
            if (!arrowsOk(s, x, nx, d) || !arrowsOk(s, y, ny, d)) return null;
            s.bigs[o.n] = nx * 2 + (v & 1); s.bigs.sort((u, w) => u - w); box = {from: x, to: nx, big: true};
        }
        // l'archiviste entre là où était le carton (une grille : elle doit être ouverte, sans compter l'archiviste)
        if (!gateOk(s, t, {p: m})) return null;
        s.ps[m] = t; s.moves++; s.pushes++;
        const key = takeKey(s, t);
        return {s, r: {moved: true, pushed: true, won: won(s), ch: {from: p, to: t, box, key}}};
    }
    /** un pas, en changeant s → {moved, pushed, pulled, swapped, won, ch} ({moved: false} si impossible) */
    function move(s, a) {
        const n = next(s, a); if (!n) return {moved: false};
        Object.assign(s, n.s); return n.r;
    }
    /** les emplacements : [{i, need: '$' (neutre) ou 'A'…'E'}] (gardés en mémoire pour chaque décor) */
    const goalCache = new Map();
    function goals(s) {
        let g = goalCache.get(s.map);
        if (!g) { g = []; for (let i = 0; i < s.map.length; i++) { const ch = s.map[i]; if (ch === '.') g.push({i, need: '$'}); else if (ch >= 'a' && ch <= 'e') g.push({i, need: ch.toUpperCase()}); } if (goalCache.size > 500) goalCache.clear(); goalCache.set(s.map, g); }
        return g;
    }
    /** gagné : chaque emplacement porte un carton qui lui va */
    function won(s) {
        const gl = goals(s); if (!gl.length) return false;
        for (const {i, need} of gl) {
            const o = who(s, i); if (!o || o.k === 'p') return false;
            if (o.k === 'g') { if (need !== '$') return false; continue; }
            const k = s.boxes[o.n] & 7;
            if (need === '$' ? (k !== 0 && k !== HEAVY) : KINDS[k] !== need) return false;
        }
        return true;
    }
    /** la clé d'un état (pour reconnaître deux états identiques) */
    const keyOf = s => `${s.ps.join(',')}/${s.a}/${s.boxes.join(',')}/${s.bigs.join(',')}/${s.keys}/${s.fill}/${s.pl}`;
    /** la même chose sans l'archiviste joué (pour suivre la solution gardée depuis une autre case) */
    const objKey = s => `${s.ps.filter((_, n) => n !== s.a).join(',')}/${s.a}/${s.boxes.join(',')}/${s.bigs.join(',')}/${s.keys}/${s.fill}/${s.pl}`;

    /* ─────────── les cases mortes (adaptées aux mécanismes) ─────────── */
    /**
     * Les cases d'où un carton normal ne pourra JAMAIS rejoindre un emplacement de sa sorte. Calcul « large » (on ne se trompe
     * jamais en disant « morte ») : portes et grilles comptées ouvertes, trappes comptées bouchées, sens uniques respectés,
     * glissade sur le ciré et monte-charge suivis, tirages du chariot comptés si le niveau en a.
     * → {need: Set des cases vivantes} par sorte ('$', 'A'…) ; les cartons lourds utilisent celle de '$' (sans glissade, mais
     * plus large : c'est sûr).
     */
    function liveCells(s) {
        const relaxed = i => i >= 0 && s.map[i] !== '#' && s.map[i] !== '-';
        const out = {};
        const gl = goals(s);
        for (const need of [...new Set(gl.map(g => g.need))]) {
            const live = new Set(gl.filter(g => g.need === need).map(g => g.i));
            let changed = true;
            while (changed) {
                changed = false;
                for (let x = 0; x < s.map.length; x++) {
                    if (live.has(x) || !relaxed(x) || s.map[x] === 'T') continue;
                    for (const d in DIRS) {
                        let ok = false;
                        // pousser depuis x - d
                        const st = nb(s, x, BACK[d]);
                        if (relaxed(st) && s.map[st] !== 'T') {
                            let pos = x, guard = 0;
                            for (;;) {
                                let to = nb(s, pos, d);
                                if (!relaxed(to) || !arrowsOk(s, pos, to, d)) break;
                                if (s.map[to] === 'T' && s.lifts.length === 2) { const ot = s.lifts[0] === to ? s.lifts[1] : s.lifts[0], e = nb(s, ot, d); if (!relaxed(e) || s.map[e] === 'T' || !arrowsOk(s, ot, e, d)) break; to = e; }
                                pos = to;
                                if (live.has(pos)) { ok = true; break; }
                                if (s.map[pos] !== '~' || ++guard > 60) break;
                            }
                            // un carton qui glisse peut aussi s'arrêter contre un carton posé exprès : toute case de glissade est un arrêt possible
                            if (!ok) { let p2 = x, g2 = 0; for (;;) { const to = nb(s, p2, d); if (!relaxed(to) || !arrowsOk(s, p2, to, d) || s.map[to] === 'T') break; p2 = to; if (live.has(p2)) { ok = true; break; } if (s.map[p2] !== '~' || ++g2 > 60) break; } }
                        }
                        // tirer vers d (si le niveau a des tirages) : l'archiviste en x + d, puis x + 2d
                        if (!ok && s.pullsMax > 0) { const y = nb(s, x, d), z = y >= 0 ? nb(s, y, d) : -1; if (relaxed(y) && relaxed(z) && arrowsOk(s, x, y, d) && live.has(y)) ok = true; }
                        if (ok) { live.add(x); changed = true; break; }
                    }
                }
            }
            out[need] = live;
        }
        return out;
    }
    /** un état est-il perdu à coup sûr ? (trop de cartons sur des cases mortes pour remplir les emplacements) */
    function lost(s, live) {
        if (!live) return false;
        const gl = goals(s), needN = {};
        gl.forEach(g => { needN[g.need] = (needN[g.need] || 0) + 1; });
        const have = {};
        for (const v of s.boxes) {
            const i = v >> 3, k = v & 7, need = k === HEAVY ? '$' : KINDS[k];
            if (live[need] && live[need].has(i)) have[need] = (have[need] || 0) + 1;
        }
        if (s.bigs.length) have.$ = (have.$ || 0) + 2 * s.bigs.length; // pas de calcul de cases mortes pour le grand carton
        for (const need in needN) if ((have[need] || 0) < needN[need]) return true;
        return false;
    }

    /* ─────────── le résolveur ─────────── */
    /* le décor d'un niveau en tableaux (pour aller vite) : voisins, murs, flèches, portes, trappes, grilles, monte-charge */
    const statCache = new Map();
    function stat(s) {
        const key = s.map; // le décor dit tout (les monte-charge en font partie)
        let S = statCache.get(key); if (S && S.w === s.w) return S;
        const n = s.map.length, DL = ['u', 'd', 'l', 'r'];
        S = {n, w: s.w, nbr: new Int16Array(n * 4), wall: new Uint8Array(n), arrow: new Int8Array(n).fill(-1), door: new Int8Array(n), hole: new Int8Array(n).fill(-1), gate: new Uint8Array(n), plate: new Uint8Array(n), lift: new Int16Array(n).fill(-1)};
        for (let i = 0; i < n; i++) {
            DL.forEach((d, k) => { S.nbr[i * 4 + k] = nb(s, i, d); });
            const ch = s.map[i];
            S.wall[i] = ch === '#' || ch === '-' ? 1 : 0;
            if (ARROW[ch]) S.arrow[i] = DL.indexOf(ARROW[ch]);
            if ('123'.includes(ch) && ch !== '') S.door[i] = Number(ch);
            if (ch === 'O') S.hole[i] = s.holes.indexOf(i);
            if (ch === '=') S.gate[i] = 1;
            if (ch === '_') S.plate[i] = 1;
        }
        if (s.lifts.length === 2) { S.lift[s.lifts[0]] = s.lifts[1]; S.lift[s.lifts[1]] = s.lifts[0]; }
        if (statCache.size > 200) statCache.clear();
        statCache.set(key, S); return S;
    }
    /** ce qui occupe les cases (sans l'archiviste joué) : 1 carton, 2 grand carton, 3 l'autre archiviste */
    function occOf(s, S, buf) {
        const occ = buf || new Uint8Array(S.n);
        if (buf) occ.fill(0, 0, S.n);
        for (const v of s.boxes) occ[v >> 3] = 1;
        for (const v of s.bigs) { const [x, y] = bigPair(s, v); occ[x] = 2; occ[y] = 2; }
        s.ps.forEach((p, k) => { if (k !== s.a) occ[p] = 3; });
        return occ;
    }
    /**
     * La zone de l'archiviste joué : les cases où il peut aller en marchant, sans rien pousser, sans ramasser de clé
     * (monte-charge compris ; les grilles s'ouvrent ou non selon les dalles, et l'archiviste lui-même ne compte pas).
     * → {cells: [cases], from: Int16Array (case d'avant), dir: Int8Array (le pas), occ, S}
     */
    let scratchFrom = new Int16Array(0), scratchDir = new Int8Array(0), scratchOcc = new Uint8Array(0);
    /** full : garder le chemin (from, dir) ; own : garder l'occupation (sinon des tableaux réutilisés, valables jusqu'au prochain appel) */
    function zone(s, full = false, own = false) {
        const S = stat(s);
        if (scratchOcc.length < S.n) scratchOcc = new Uint8Array(S.n);
        const occ = occOf(s, S, full || own ? null : scratchOcc);
        let gateOpen = false; for (const i of s.plates) if (occ[i]) { gateOpen = true; break; }
        const keyAt = s.keyAt, keys = s.keys, fill = s.fill;
        const pass = (i, t, d) => !(t < 0 || S.wall[t] || (S.door[t] && !(keys & (1 << S.door[t]))) || (S.hole[t] >= 0 && !(fill & (1 << S.hole[t])))
            || (S.arrow[i] >= 0 && S.arrow[i] !== d) || (S.arrow[t] >= 0 && S.arrow[t] !== d) || occ[t] || (S.gate[t] && !gateOpen) || (keyAt[t] && !(keys & (1 << keyAt[t]))));
        if (scratchFrom.length < S.n) { scratchFrom = new Int16Array(S.n); scratchDir = new Int8Array(S.n); }
        const from = full ? new Int16Array(S.n) : scratchFrom, dir = full ? new Int8Array(S.n) : scratchDir;
        from.fill(-2, 0, S.n);
        const start = s.ps[s.a], cells = [start];
        from[start] = -1;
        for (let k = 0; k < cells.length; k++) {
            const i = cells[k];
            for (let d = 0; d < 4; d++) {
                const t = S.nbr[i * 4 + d]; if (!pass(i, t, d)) continue;
                let j = t;
                if (S.lift[t] >= 0) { const o = S.lift[t], out = S.nbr[o * 4 + d]; if (out < 0 || S.lift[out] >= 0 || !pass(o, out, d)) continue; j = out; }
                if (from[j] !== -2) continue;
                from[j] = i; dir[j] = d; cells.push(j);
            }
        }
        return {cells, from, dir, occ, S};
    }
    /** le chemin dans une zone jusqu'à une case : 'udlr…' ('' si on y est, null si on n'y va pas) */
    const pathIn = (z, to) => { if (z.from[to] === -2) return null; const out = []; let x = to; while (z.from[x] >= 0) { out.push('udlr'[z.dir[x]]); x = z.from[x]; } return out.reverse().join(''); };
    /**
     * Le résolveur : recherche « le moins de poussées d'abord » (0-1 BFS) sur des états où l'archiviste joué est remplacé par sa zone
     * (toutes les cases où il peut marcher : c'est le même état). Une poussée ou un tirage coûte 1 ; ramasser une clé ou basculer coûte 0.
     * opts : {max (états), ms (temps), stop(s) → true pour s'arrêter sur un état (ex. : il est sur la solution gardée), maxPushes}
     * → {path: 'udlrUDLRx…' ou null, full: true si tout a été exploré (donc null = vraiment impossible), n: états vus, cost: poussées + tirages}
     */
    function search(s0, {max = 400000, ms = 0, stop = null, maxPushes = 0} = {}) {
        const start = copy(s0);
        if (won(start) || (stop && stop(start))) return {path: '', full: true, n: 1, cost: 0};
        const live = liveCells(start);
        if (lost(start, live)) return {path: null, full: true, n: 1};
        const until = ms > 0 ? Date.now() + ms : 0;
        const arrows = /[<>^v]/.test(start.map), two = start.ps.length > 1;
        const zkey = (st, z) => `${objKey(st)}#${arrows ? z.cells.slice().sort((x, y) => x - y).join(',') : Math.min(...z.cells)}`;
        const z0 = zone(start), k0 = zkey(start, z0);
        // seen : clé → [clé d'avant, case d'où partir, pas, coût, état exact après le pas]
        const seen = new Map([[k0, [null, -1, '', 0]]]);
        let cur = [[start, k0, null]], nxt = [], k = 0, cost = 0, n = 0, found = null;
        const finish = nk => ({path: rebuildPath(start, seen, nk), full: true, n: seen.size, cost: seen.get(nk)[3]});
        for (;;) {
            if (k >= cur.length) {
                if (found) return finish(found);
                if (!nxt.length) break;
                cur = nxt; nxt = []; k = 0; cost++; continue;
            }
            const [st, sk, zz] = cur[k++];
            if (seen.get(sk)[3] !== cost) continue;
            if (until && (++n & 31) === 0 && Date.now() > until) return {path: null, full: false, n: seen.size};
            const z = zz || zone(st, false, true), m = st.a, S = z.S, occ = z.occ, DL = 'udlr';
            for (const i of z.cells) {
                let at = null;
                for (let di = 0; di < 4; di++) {
                    const t = S.nbr[i * 4 + di]; if (t < 0) continue;
                    const d = DL[di], q = S.nbr[i * 4 + (di ^ 1)];
                    const acts = [];
                    if (occ[t] === 1 || occ[t] === 2) acts.push(d); // pousser
                    else if (!occ[t] && keyHere(st, t)) acts.push(d); // ramasser une clé
                    if (!occ[t] && st.pl > 0 && q >= 0 && occ[q] === 1) acts.push(d.toUpperCase()); // tirer
                    for (const a of acts) {
                        if (!at) { at = {...st, ps: st.ps.slice()}; at.ps[m] = i; }
                        const r = next(at, a); if (!r) continue;
                        const ns = r.s, pc = r.r.pushed || r.r.pulled ? 1 : 0, c2 = cost + pc;
                        if (maxPushes > 0 && ns.pushes > maxPushes) continue;
                        if (pc && lost(ns, live)) continue;
                        const nz = zone(ns), nk = zkey(ns, nz), old = seen.get(nk);
                        if (old && old[3] <= c2) continue;
                        seen.set(nk, [sk, i, a, c2]);
                        if (r.r.won || (stop && stop(ns))) { if (!pc) return finish(nk); if (!found) found = nk; continue; }
                        (pc ? nxt : cur).push([ns, nk, null]);
                        if (seen.size >= max) return {path: null, full: false, n: seen.size};
                    }
                }
                if (two) { // basculer depuis cette case
                    if (!at) { at = {...st, ps: st.ps.slice()}; at.ps[m] = i; }
                    const r = next(at, 'x'), ns = r.s, nz = zone(ns), nk = zkey(ns, nz), old = seen.get(nk);
                    if (!(old && old[3] <= cost)) {
                        seen.set(nk, [sk, i, 'x', cost]);
                        if (r.r.won || (stop && stop(ns))) return finish(nk);
                        cur.push([ns, nk, null]);
                        if (seen.size >= max) return {path: null, full: false, n: seen.size};
                    }
                }
            }
        }
        return {path: null, full: true, n: seen.size};
    }
    /** refaire le chemin exact (pas à pas) depuis le départ : la chaîne des états, puis la marche jusqu'à chaque case de départ */
    function rebuildPath(start, seen, k) {
        const chain = []; let x = seen.get(k);
        while (x && x[0] !== null) { chain.push(x); x = seen.get(x[0]); }
        chain.reverse();
        const s = copy(start); let out = '';
        for (const [, i, a] of chain) {
            const w = pathIn(zone(s, true), i) || '';
            for (const c of w) move(s, c);
            move(s, a); out += w + a;
        }
        return out;
    }
    const solve = (s0, opts) => search(s0, opts).path;

    /* ─────────── solutions gardées : abrégé « 3r » ─────────── */
    const unpack = t => String(t || '').replace(/(\d+)([udlrUDLRx])/g, (_, k, d) => d.repeat(Number(k)));
    const pack = t => String(t || '').replace(/([udlrUDLRx])\1+/g, m => `${m.length}${m[0]}`);
    /** rejouer une suite de pas → {s, ok (tous les pas acceptés), won, pushes, pulls} */
    function replay(s0, path) {
        const s = copy(s0); let ok = true;
        for (const a of unpack(path)) if (!move(s, a).moved) { ok = false; break; }
        return {s, ok, won: ok && won(s), pushes: s.pushes, pulls: s.pulls};
    }

    /* ─────────── le conseil ─────────── */
    const trails = new Map();
    /** les états de la solution gardée d'un niveau : {full: Map(clé → rang), obj: Map(clé sans l'archiviste → [rangs]), steps, states} */
    function trail(lv) {
        if (!lv || !lv.sol) return null;
        if (trails.has(lv.id)) return trails.get(lv.id);
        const steps = unpack(lv.sol), s = parse(lv), full = new Map(), obj = new Map(), states = [];
        let ok = true;
        for (let j = 0; j <= steps.length; j++) {
            const k = keyOf(s); if (!full.has(k)) full.set(k, j);
            const ok2 = objKey(s); if (!obj.has(ok2)) obj.set(ok2, []); obj.get(ok2).push(j);
            states.push({p: s.ps[s.a]});
            if (j < steps.length && !move(s, steps[j]).moved) { ok = false; break; }
        }
        const out = ok && won(s) ? {full, obj, steps, states} : null;
        trails.set(lv.id, out); return out;
    }
    /** le chemin de l'archiviste joué jusqu'à une case, sans rien pousser ni tirer (ni ramasser de clé) : 'udlr…' ou null */
    function walk(s, to) { return pathIn(zone(s, true), to); }
    /**
     * le conseil → {a: le prochain pas ('u'…'r', 'U'…'R', 'x'), from: 'trail' | 'search'}, {a: ''} si gagné,
     * {none: true} s'il n'y a plus de solution d'ici (c'est sûr), {unknown: true} si on n'a pas trouvé à temps (rien n'est perdu pour autant),
     * {over: true} si la limite de poussées est dépassée.
     * 1) l'état est sur la solution gardée : son pas suivant, tout de suite ;
     * 2) les objets sont comme sur la solution gardée mais l'archiviste ailleurs : le chemin pour rejoindre la solution ;
     * 3) sinon un résolveur limité (≈ 150 000 états ou 700 ms) qui s'arrête dès qu'il retombe sur la solution gardée.
     */
    function hint(s, lv, {max = 150000, ms = 700} = {}) {
        if (won(s)) return {a: ''};
        if (s.maxPushes && s.pushes > s.maxPushes) return {over: true};
        const tr = trail(lv);
        if (tr) {
            const j = tr.full.get(keyOf(s));
            if (j !== undefined && j < tr.steps.length) return {a: tr.steps[j], from: 'trail'};
            const js = tr.obj.get(objKey(s));
            if (js) for (const j2 of js.slice().reverse()) { if (j2 >= tr.steps.length) continue; const w = walk(s, tr.states[j2].p); if (w) return {a: w[0], from: 'trail'}; }
        }
        const left = s.maxPushes ? s.maxPushes - s.pushes : 0;
        const r = search(s, {max, ms, stop: tr ? (x => tr.full.has(keyOf(x)) && tr.full.get(keyOf(x)) < tr.steps.length) : null, maxPushes: s.maxPushes ? left + s.pushes : 0});
        if (r.path) return {a: r.path[0], from: 'search'};
        return r.full ? {none: true} : {unknown: true};
    }

    /* ─────────── la vue (salle sans lumière) ─────────── */
    /** les cases vues depuis les archivistes (rayon r, distance de Tchebychev ; les murs n'arrêtent pas la lumière : c'est une lanterne) */
    function visible(s, r) {
        const out = new Set();
        for (const p of s.ps) { const pr = Math.floor(p / s.w), pc = p % s.w; for (let dr = -r; dr <= r; dr++) for (let dc = -r; dc <= r; dc++) { const y = pr + dr, x = pc + dc; if (y >= 0 && x >= 0 && y < s.h && x < s.w) out.add(y * s.w + x); } }
        return out;
    }

    /* ─────────── deux niveaux identiques ? (rotations et miroirs compris) ─────────── */
    /** la forme canonique d'un niveau (décor + objets) : la plus petite des 8 symétries, flèches et grands cartons tournés avec */
    function canon(lv) {
        const T = rowsOf(lv.t), O = rowsOf(lv.o || ''), h = T.length, w = Math.max(...T.map(r => r.length));
        const at = (A, r, c) => (A[r] || '')[c] || ' ';
        const outs = [];
        for (let k = 0; k < 8; k++) {
            const rot = k & 3, flip = k >> 2;
            const H = rot & 1 ? w : h, W = rot & 1 ? h : w;
            let t = '', o = '';
            for (let r = 0; r < H; r++) {
                for (let c = 0; c < W; c++) {
                    let rr = r, cc = flip ? W - 1 - c : c;
                    // (rr, cc) dans le repère tourné → (y, x) d'origine
                    let y, x;
                    if (rot === 0) { y = rr; x = cc; } else if (rot === 1) { y = h - 1 - cc; x = rr; } else if (rot === 2) { y = h - 1 - rr; x = w - 1 - cc; } else { y = cc; x = w - 1 - rr; }
                    let tc = at(T, y, x), oc = at(O, y, x);
                    if (ARROW[tc]) tc = '*'; // la flèche : on garde « une flèche » (la comparaison reste stricte sur le reste)
                    if ('[]{}'.includes(oc)) oc = 'G';
                    t += tc; o += oc;
                }
                t += '|'; o += '|';
            }
            outs.push(`${H}x${W}:${t}/${o}`);
        }
        return outs.sort()[0];
    }

    const API = {FORMAT, DIRS, BACK, KINDS, MECHS, parse, next, move, won, goals, who, keyOf, objKey, search, solve, hint, trail, walk, replay, pack, unpack, liveCells, lost, visible, canon, bigPair, plateHeld, holeOpen, keyHere, doorShut};
    if (typeof module !== 'undefined' && module.exports) module.exports = API;
    root.LCNDA_CARTONS2 = API;
})(typeof window !== 'undefined' ? window : globalThis);
