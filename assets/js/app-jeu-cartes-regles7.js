/* LCNDA — 🂡 Jeux de cartes à plusieurs, septième série : 🌍 les cartes des pays de la famille. Les règles, sans écran
 * (testées dans Node : tests/test-jeux-cartes7.js) ; la table, ses réglages et ses cartes dessinées sont dans app-jeu-cartes7.js.
 * Ici les outils communs de la série et les trois jeux aux enseignes latines ; app-jeu-cartes-regles7b.js : le skat et le cribbage.
 *  - 😉 Mus (Pays basque, Navarre, Argentine ; cité en 1745) : 4 joueurs en 2 équipes, 40 cartes espagnoles, 4 chacun. « Mus » (tous d'accord :
 *    on change des cartes) ou « on joue » ; puis quatre comparaisons où l'on mise : la grande, la petite, les paires, le jeu (31 ou plus ; si
 *    personne ne l'a, le point). Miser, tenir, refuser, relancer, hordago (toute la partie). Des signes vrais entre partenaires.
 *  - 🇮🇹 Briscola (Italie) : 2, 3 ou 4 joueurs, 40 cartes, 3 en main, un atout retourné, pas d'obligation de fournir ; as 11, trois 10, roi 4,
 *    cavalier 3, valet 2 : 61 points sur 120 gagnent la donne.
 *  - 🇪🇸 Tute (Espagne, Argentine) : mêmes valeurs, dix pour le dernier pli ; roi et cavalier de même couleur annoncés valent 20, 40 à l'atout ;
 *    à 2 : 8 cartes et une pioche ; à 3 : 12 cartes, sans les deux ; à 4 : 10 cartes, en équipes.
 * Une carte : {r, s, i} ; s 0 deniers, 1 coupes, 2 épées, 3 bâtons ; r 1 à 7, 10 Valet, 11 Cavalier, 12 Roi.
 * L'ordinateur ne triche jamais : il ne lit que ce qu'un joueur à sa place voit (ses cartes, la table, les cartes déjà jouées, ce que chacun a
 * montré) ; le reste, il le tire au sort parmi les cartes qu'il n'a pas vues, beaucoup de fois, et garde le coup qui réussit le mieux.
 * Réglages (st.opts) : target (points), variante, pays (noms des figures dans la langue du pays), fr (cartes françaises).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const C = () => root.LCNDA_CARTES, P = () => root.LCNDA_PATIENCES;
    if (!C() || !P()) return;

    /* ═════ Les outils de la série ═════ */
    const shuffle = (list, Rr) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Rr() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const I18 = () => (typeof window !== 'undefined' && window.LCNDA_I18N) || null;
    const i18n = (s, v) => { const I = I18(); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    const plur = (n, one, many) => { const I = I18(); return I ? I.plural(n, one, many) : `${n} ${n > 1 ? many : one}`; };
    const R = st => P().rng(`${st.seed}:${st.manche}:${st.rs++}`);
    const log = (st, msg) => { st.log.push(msg); if (st.log.length > 80) st.log.shift(); };
    const nm = (st, p) => st.names[p] || i18n('Joueur {n}', {n: String(p + 1)});
    const sum = l => { let t = 0; for (const x of l) t += x; return t; };
    const pickIn = (Rr, list) => list[Math.floor(Rr() * list.length)];
    const byId = (st, i) => st.hands.flat().find(c => c.i === i) || null;
    /** à quatre, deux équipes (toi et Nord contre Ouest et Est) ; sinon chacun pour soi */
    const camp = (st, p) => (st.n === 4 ? p % 2 : p), camps = st => (st.n === 4 ? 2 : st.n);
    const campName = (st, t) => (st.n === 4 ? i18n('{a} et {b}', {a: nm(st, t), b: nm(st, t + 2)}) : nm(st, t));
    /** la première donne commence par la personne (le donneur est le dernier à jouer), puis la donne tourne */
    const donneur = st => (st.manche + st.n - 2 + (st.redeal || 0)) % st.n;
    /** ce que chacun vient de dire (une bulle à côté de son nom) */
    const dire = (st, p, text) => { st.dit[p] = text; };
    const silence = st => { st.dit = Array(st.n).fill(''); };
    /** la partie est gagnée par un camp */
    function gagne(st, t) {
        st.over = true; st.phase = 'over'; st.winner = t; st.winTeam = st.n === 4 ? t : null;
        log(st, st.n === 4 ? i18n('L’équipe de {a} et {b} gagne la partie.', {a: nm(st, t), b: nm(st, t + 2)}) : i18n('{name} gagne la partie.', {name: nm(st, t)}));
    }
    const lignes = st => (st.n === 4 ? [{name: [0, 2], v: st.marque[0], d: st.lastScore?.[0]}, {name: [1, 3], v: st.marque[1], d: st.lastScore?.[1]}] : st.marque.map((v, p) => ({name: [p], v, d: st.lastScore?.[p]})));
    const parJoueur = st => Array.from({length: st.n}, (_, p) => st.marque[camp(st, p)]);

    /* ── les noms : enseignes et figures de chaque pays ── */
    const ENSEIGNES = {es: [SENS('deniers', 'coins'), 'coupes', 'épées', 'bâtons'], de: ['cœurs', 'grelots', 'feuilles', 'glands'], fr: ['cœur', 'carreau', 'pique', 'trèfle']};
    const FIGURES = {10: {V: 'Valet'}, 11: {C: 'Cavalier', V: 'Valet'}, 12: {R: 'Roi', D: 'Dame', O: 'Dame'}, 13: {R: 'Roi'}, 1: {A: 'As'}};
    /** dans la langue du pays, avec ses cartes à lui, puis avec des cartes françaises (des noms propres : jamais traduits) */
    const LANGUE = {
        es: [{A: 'as', V: 'sota', C: 'caballo', R: 'rey'}, {A: 'as', V: 'sota', D: 'dama', R: 'rey'}],
        it: [{A: 'asso', V: 'fante', C: 'cavallo', R: 're'}, {A: 'asso', V: 'fante', D: 'donna', R: 're'}],
        de: [{A: 'daus', V: 'unter', D: 'ober', O: 'ober', R: 'könig'}, {A: 'ass', V: 'bube', D: 'dame', R: 'könig'}],
        en: [{A: 'ace', V: 'jack', D: 'queen', R: 'king'}, {A: 'ace', V: 'jack', D: 'queen', R: 'king'}],
    };
    const paysDe = st => C().get(st.k).E.pays, latin = st => { const p = paysDe(st); return p === 'es' || p === 'it'; };
    const francais = st => paysDe(st) === 'en' || !!st.opts?.fr;
    /** l'enseigne à dessiner : {jeu: 'es' | 'de' | 'fr', k} (coupes ↔ cœur, deniers ↔ carreau, épées ↔ pique, bâtons ↔ trèfle) */
    const enseigne = (st, s) => (francais(st) ? {jeu: 'fr', k: latin(st) ? [1, 0, 2, 3][s] : s} : {jeu: latin(st) ? 'es' : 'de', k: s});
    const couleur = (st, s) => { const e = enseigne(st, s); return i18n(ENSEIGNES[e.jeu][e.k], {ctx: 'carte'}); };
    /** ce qu'est une carte : A (as), V, C, D, O (Ober), R, ou '' pour un nombre */
    function role(st, c) {
        if (c.r === 1) return 'A';
        if (latin(st)) return c.r === 10 ? 'V' : c.r === 11 ? (francais(st) ? 'D' : 'C') : c.r === 12 ? 'R' : '';
        return c.r === 11 ? 'V' : c.r === 12 ? (paysDe(st) === 'de' && !francais(st) && st.opts?.pays ? 'O' : 'D') : c.r === 13 ? 'R' : '';
    }
    const cap = s => s.charAt(0).toLocaleUpperCase('fr-FR') + s.slice(1);
    function valeur(st, c) {
        const k = role(st, c); if (!k) return String(c.r);
        if (st.opts?.pays) return cap(LANGUE[paysDe(st)][francais(st) ? 1 : 0][k]);
        return i18n(({A: 'As', V: 'Valet', C: 'Cavalier', D: 'Dame', O: 'Dame', R: 'Roi'})[k], {ctx: 'carte'});
    }
    /** la marque du coin : « 7 », « R », ou l'initiale du pays (« U » pour Unter) */
    const marque = (st, c) => { const k = role(st, c); return !k ? String(c.r) : k === 'A' ? 'A' : st.opts?.pays ? cap(LANGUE[paysDe(st)][francais(st) ? 1 : 0][k]).charAt(0) : k; };
    const carteNom = (st, c) => i18n('{rank} de {suit}', {rank: valeur(st, c), suit: couleur(st, c.s)});

    /* ── le hasard sans tricher ── */
    /** les cartes qu'on n'a pas vues, toujours dans le même ordre : rien n'y dit où elles sont */
    const pasVues = (jeu, vues) => { const h = new Set(); for (const c of vues) h.add(c.i); return jeu.filter(c => !h.has(c.i)); };
    /** on les distribue au hasard : besoins = [{p, n, ok(carte)}], les plus exigeants d'abord ; rend les mains, et ce qui reste dans .reste */
    function tirage(Rr, pool, besoins) {
        const ordre = besoins.map(b => ({b, k: b.ok ? pool.filter(b.ok).length - b.n : 99})).sort((x, y) => x.k - y.k);
        for (let essai = 0; essai < 14; essai++) {
            const reste = shuffle(pool, Rr), out = {}; let bon = true;
            for (const {b} of ordre) {
                const main = [];
                for (let k = 0; k < reste.length && main.length < b.n;) { if (!b.ok || essai > 11 || b.ok(reste[k])) main.push(reste.splice(k, 1)[0]); else k++; }
                if (main.length < b.n) { bon = false; break; }
                out[b.p] = main;
            }
            if (bon) { out.reste = reste; return out; }
        }
        return null;
    }

    const deck40 = () => { const d = []; for (let s = 0; s < 4; s++) for (const r of [1, 2, 3, 4, 5, 6, 7, 10, 11, 12]) d.push({r, s, i: d.length}); return d; };
    const DECK40 = deck40();

    /* ═══════════ Les plis de la briscola et du tute ═══════════ */
    const PTS = {1: 11, 3: 10, 12: 4, 11: 3, 10: 2}, FORCE = {1: 10, 3: 9, 12: 8, 11: 7, 10: 6, 7: 5, 6: 4, 5: 3, 4: 2, 2: 1};
    const pts = c => PTS[c.r] || 0, fo = c => FORCE[c.r];
    /** a, posée après b, la bat-elle ? */
    const bat = (a, b, at) => (a.s === b.s ? fo(a) > fo(b) : a.s === at);
    const maitre = (pli, at) => { let m = pli[0]; for (let k = 1; k < pli.length; k++) if (bat(pli[k].c, m.c, at)) m = pli[k]; return m; };
    /** tute, quand tout est donné : fournir et monter ; sinon couper, et plus haut que l'atout déjà posé ; sinon ce qu'on veut */
    function obligees(h, pli, at) {
        if (!pli.length) return h;
        const d = pli[0].c.s, m = maitre(pli, at).c, suite = h.filter(c => c.s === d);
        if (suite.length) { if (m.s !== d) return suite; const haut = suite.filter(c => fo(c) > fo(m)); return haut.length ? haut : suite; }
        const coupe = h.filter(c => c.s === at && (m.s !== at || fo(c) > fo(m)));
        return coupe.length ? coupe : h;
    }
    /** un bon joueur ordinaire : G = {n, at, eq(p) → camp, fin (plus de pioche), chante, dits (bits des couleurs annoncées)} */
    function pose(h, L, pli, p, G, Rr, bruit) {
        if (L.length === 1) return L[0];
        const at = G.at; let best = L[0], bv = -1e9, m = null, tas = 0, amis = false, reste = 0;
        if (pli.length) { m = maitre(pli, at); for (const x of pli) tas += pts(x.c); amis = G.eq(m.p) === G.eq(p); reste = G.n - pli.length - 1; }
        for (const c of L) {
            const val = pts(c), atout = c.s === at; let v;
            if (!m) {
                v = -val * .95 - fo(c) * .12 - (atout ? 4.5 + fo(c) * .35 : 0);
                if (G.fin && c.r === 1) v += atout ? 17 : 15;
                if (G.fin && c.r === 3 && atout) v += 4;
            } else if (bat(c, m.c, at)) {
                const sur = reste ? Math.min(.97, atout ? .52 + fo(c) * .046 : c.r === 1 ? .72 : .5) : 1;
                v = (tas + val) * (2 * sur - 1) - (atout ? (G.fin ? 1 : 2.6) + fo(c) * (G.fin ? .2 : .5) : 0) + (atout ? 0 : fo(c) * .02);
            } else {
                const sur = amis ? (reste ? (m.c.s === at ? .5 + fo(m.c) * .045 : .55) : 1) : (reste && G.n === 4 ? .28 : 0);
                v = (tas + val) * (2 * sur - 1) - (atout ? 2 + fo(c) * .4 : 0) - fo(c) * .04;
            }
            if (G.chante && (c.r === 12 || c.r === 11) && !(G.dits >> c.s & 1)) for (const x of h) if (x.s === c.s && x.r === 23 - c.r) { v -= c.s === at ? 26 : 13; break; }
            if (bruit) v += (Rr() - .5) * bruit;
            if (v > bv) { bv = v; best = c; }
        }
        return best;
    }
    /** la couleur (roi et cavalier) qu'on peut annoncer : l'atout d'abord ; −1 si rien */
    function mariage(h, dits, at) {
        let out = -1;
        for (const c of h) if (c.r === 12 && !(dits >> c.s & 1)) for (const x of h) if (x.r === 11 && x.s === c.s) { if (c.s === at) return at; if (out < 0) out = c.s; }
        return out;
    }
    /** à deux et sans pioche, tout est connu : la vraie meilleure fin (mes points moins les siens). H = les deux mains, t = qui joue, tete = la carte posée */
    function fin2(H, t, tete, G, dits, alpha, beta) {
        const h = H[t], L = G.strict && tete ? obligees(h, [{p: 1 - t, c: tete}], G.at) : h; let best = -1e9, bc = null;
        for (const c of L) {
            const h2 = h.filter(x => x !== c), H2 = t ? [H[0], h2] : [h2, H[1]]; let v;
            if (!tete) v = -fin2(H2, 1 - t, c, G, dits, -beta, -alpha).v;
            else {
                const w = bat(c, tete, G.at) ? t : 1 - t; let g = pts(c) + pts(tete), D = dits;
                if (!H2[w].length) { g += G.dix; v = w === t ? g : -g; }
                else {
                    if (G.chante) { const s = mariage(H2[w], D, G.at); if (s >= 0) { g += s === G.at ? 40 : 20; D |= 1 << s; } }
                    v = w === t ? g + fin2(H2, w, null, G, D, alpha - g, beta - g).v : -(g + fin2(H2, w, null, G, D, -beta - g, -alpha - g).v);
                }
            }
            if (v > best) { best = v; bc = c; if (v > alpha) alpha = v; if (alpha >= beta) break; }
        }
        return {v: best, c: bc};
    }

    /** la donne : par = cartes par joueur, sans = les cartes retirées */
    function donneLatine(st, par, sans) {
        const n = st.n, Rr = R(st); st.dealer = donneur(st); st.hors = sans ? DECK40.filter(sans).map(c => ({...c})) : [];
        const d = shuffle(DECK40.filter(c => !st.hors.some(x => x.i === c.i)).map(c => ({...c})), Rr);
        st.hands = Array.from({length: n}, () => []);
        for (let k = 0; k < par; k++) for (let q = 1; q <= n; q++) st.hands[(st.dealer + q) % n].push(d.shift());
        st.sus = Array.from({length: n}, () => []); st.plaf = Array.from({length: n}, () => [11, 11, 11, 11]); st.pris = Array.from({length: n}, () => []);
        if (d.length) { st.retourne = d.shift(); st.montre = {...st.retourne}; st.at = st.retourne.s; st.stock = d; }
        else { const c = st.hands[st.dealer][par - 1]; st.retourne = null; st.montre = {...c}; st.at = c.s; st.stock = []; st.sus[st.dealer].push(c.i); } // la dernière carte du donneur, montrée à tous
        st.hands.forEach((h, p) => range(st, p));
        st.marque = st.marque || Array(camps(st)).fill(0); st.trick = []; st.leader = (st.dealer + 1) % n; st.turn = st.leader; st.tricks = 0; st.lastTrick = null;
        st.chant = -1; st.dits = 0; st.annonces = []; st.neuf = []; st.detail = null; st.lastScore = null; st.phase = 'play'; silence(st);
        log(st, i18n('Donne {n} : l’atout est {suit}.', {n: String(st.manche), suit: couleur(st, st.at)}));
    }
    const range = (st, p) => st.hands[p].sort((a, b) => (a.s === st.at) - (b.s === st.at) || a.s - b.s || fo(b) - fo(a));
    /** l'échange de la carte retournée : le 7 d'atout prend l'as, le trois ou une figure ; le 2 d'atout prend un 7, un 6, un 5 ou un 4 */
    function echangeable(st, p) {
        if (!st.retourne || !st.stock.length || st.trick.length || st.turn !== p || !st.pris[p].length) return null;
        const haut = [1, 3, 10, 11, 12].includes(st.retourne.r), c = st.hands[p].find(x => x.s === st.at && x.r === (haut ? 7 : 2));
        return c && fo(st.retourne) > fo(c) ? c : null;
    }
    function echange(st, p) {
        const c = echangeable(st, p); if (!c) return {ok: false, msg: i18n('Il faut avoir gagné un pli, et tenir le 7 d’atout (ou le 2 d’atout si la carte retournée est petite).')};
        const h = st.hands[p], pris = st.retourne; h.splice(h.indexOf(c), 1); h.push(pris); st.retourne = c; st.sus[p].push(pris.i); range(st, p); if (p === 0) st.neuf = [pris.i];
        dire(st, p, i18n('J’échange l’atout'));
        log(st, i18n('{name} échange {a} contre {b}.', {name: nm(st, p), a: carteNom(st, c), b: carteNom(st, pris)})); return {ok: true};
    }
    /** ce que tout le monde apprend quand un joueur ne fournit pas, ou ne monte pas : il n'a rien de plus fort dans cette couleur */
    function apprend(st, p, c) {
        if (!st.trick.length) return;
        const d = st.trick[0].c.s, m = maitre(st.trick, st.at).c, F = st.plaf[p];
        if (c.s === d) { if (m.s === d && fo(c) < fo(m)) F[d] = Math.min(F[d], fo(m)); return; }
        F[d] = 0;
        if (c.s !== st.at) F[st.at] = Math.min(F[st.at], m.s === st.at ? fo(m) : 0);
    }
    function pourquoi(st) {
        const d = st.trick[0].c.s, h = st.hands[st.turn], m = maitre(st.trick, st.at).c;
        if (h.some(c => c.s === d)) return m.s === d && h.some(c => c.s === d && fo(c) > fo(m)) ? i18n('Il faut fournir ({suit}) et monter : tu as une carte plus forte.', {suit: couleur(st, d)}) : i18n('Il faut fournir : tu as encore des cartes de {suit}.', {suit: couleur(st, d)});
        return i18n('Tu n’as pas la couleur demandée : il faut couper avec un atout ({suit}).', {suit: couleur(st, st.at)});
    }
    /** poser une carte ; fini(st) quand les mains sont vides */
    function joueLatin(st, a, strict, fini) {
        const p = st.turn, h = st.hands[p], c = h.find(x => x.i === a.c);
        if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
        if (strict) { if (!obligees(h, st.trick, st.at).includes(c)) return {ok: false, msg: pourquoi(st)}; apprend(st, p, c); }
        if (!st.trick.length) silence(st);
        h.splice(h.indexOf(c), 1); st.sus[p] = st.sus[p].filter(i => i !== c.i); st.trick.push({p, c}); st.chant = -1; if (p === 0) st.neuf = [];
        if (st.trick.length < st.n) { st.turn = (p + 1) % st.n; return {ok: true}; }
        const w = maitre(st.trick, st.at).p, v = sum(st.trick.map(x => pts(x.c)));
        st.lastTrick = {cards: st.trick.slice(), winner: w, pts: v}; st.pris[w].push(...st.trick.map(x => x.c)); st.trick = []; st.tricks++; st.leader = w; st.turn = w; st.chant = w;
        log(st, v ? i18n('{name} ramasse le pli ({points}).', {name: nm(st, w), points: plur(v, 'point', 'points')}) : i18n('{name} ramasse le pli.', {name: nm(st, w)}));
        if (st.retourne) for (let k = 0; k < st.n; k++) {
            const q = (w + k) % st.n; let x = st.stock.shift();
            if (!x) { x = st.retourne; st.retourne = null; st.sus[q].push(x.i); }
            st.hands[q].push(x); range(st, q); if (q === 0) st.neuf = [x.i];
        }
        return st.hands[w].length ? {ok: true} : fini(st);
    }
    /** les points ramassés par chaque camp (tout le monde a vu les cartes passer) */
    const ramasses = st => { const t = Array(camps(st)).fill(0); st.pris.forEach((l, p) => { for (const c of l) t[camp(st, p)] += pts(c); }); st.annonces.forEach(x => { t[camp(st, x.p)] += x.v; }); return t; };

    /** ce que voit le joueur p, et rien d'autre */
    function vueLatine(st, p) {
        const main = st.hands[p].slice(), sus = st.hands.map((h, q) => (q === p ? [] : st.sus[q].map(i => DECK40[i])));
        const vues = [...main, ...st.trick.map(x => x.c), ...st.pris.flat(), ...st.hors, ...(st.retourne ? [st.retourne] : []), ...sus.flat()];
        return {p, n: st.n, main, sus, nb: st.hands.map(h => h.length), plaf: st.plaf, pli: st.trick.slice(), at: st.at, retourne: st.retourne, pioche: st.stock.length, inconnues: pasVues(DECK40, vues), dits: st.dits, faits: ramasses(st), eq: q => camp(st, q), nc: camps(st)};
    }
    /** un monde possible : les cartes pas vues, distribuées au hasard à ceux qui en ont, le reste dans la pioche */
    function monde(V, Rr) {
        const T = tirage(Rr, V.inconnues, V.nb.map((k, q) => ({p: q, n: k - V.sus[q].length, ok: V.pioche || V.retourne ? null : c => fo(c) <= V.plaf[q][c.s]})).filter(b => b.p !== V.p));
        const h = V.nb.map((k, q) => (q === V.p ? V.main : [...V.sus[q], ...T[q]]));
        return {h, pioche: V.retourne ? [...T.reste, V.retourne] : []};
    }
    /** finir la donne dans ce monde après avoir posé c : rend les points de chaque camp */
    function finitLatin(V, W, c0, G) {
        const h = W.h.map(x => x.slice()), T = V.faits.slice(), pioche = W.pioche; let pli = V.pli.slice(), p = V.p, k = 0, c = c0, dits = V.dits; const g = {...G};
        for (;;) {
            h[p].splice(h[p].indexOf(c), 1); pli.push({p, c});
            if (pli.length < V.n) p = (p + 1) % V.n;
            else {
                const w = maitre(pli, V.at).p; let v = 0; for (const x of pli) v += pts(x.c);
                pli = []; p = w;
                if (k < pioche.length) for (let q = 0; q < V.n; q++) h[(w + q) % V.n].push(pioche[k++]);
                if (!h[w].length) { T[V.eq(w)] += v + G.dix; return T; }
                if (G.chante) { const s = mariage(h[w], dits, V.at); if (s >= 0) { v += s === V.at ? 40 : 20; dits |= 1 << s; } }
                T[V.eq(w)] += v;
            }
            g.fin = k >= pioche.length; g.dits = dits;
            c = pose(h[p], G.dur && g.fin ? obligees(h[p], pli, V.at) : h[p], pli, p, g);
        }
    }
    /** le meilleur coup : chaque carte possible essayée dans N mondes tirés au sort ; note(points par camp, camp) dit ce que vaut une fin */
    function chercheLatin(V, L, N, Rr, G, note) {
        if (L.length === 1) return L[0];
        const t = V.eq(V.p), s = L.map(() => 0);
        for (let k = 0; k < N; k++) { const W = monde(V, Rr); if (!W) continue; for (let j = 0; j < L.length; j++) s[j] += note(finitLatin(V, W, L[j], G), t); }
        let b = 0; for (let j = 1; j < L.length; j++) if (s[j] > s[b]) b = j;
        return L[b];
    }
    /** l'ordinateur pose une carte (briscola et tute) */
    function cartePour(st, lvl, Rr, L, G, note, N) {
        const V = vueLatine(st, st.turn), g = {...G, n: st.n, at: st.at, eq: V.eq, fin: !st.retourne, dits: st.dits};
        if (lvl === 'facile') return Rr() < .42 ? pickIn(Rr, L) : pose(V.main, L, V.pli, V.p, {...g, chante: false}, Rr, 9);
        if (lvl === 'moyen') return pose(V.main, L, V.pli, V.p, g, Rr, 1.5);
        if (V.n === 2 && !V.retourne && V.main.length <= (G.dur ? 5 : 3)) { // plus de pioche : toutes les cartes de l'autre sont connues
            const autre = [...V.sus[1 - V.p], ...V.inconnues];
            return fin2(V.p ? [autre, V.main] : [V.main, autre], V.p, V.pli[0]?.c || null, {at: V.at, strict: !!G.dur, dix: G.dix, chante: !!G.chante}, V.dits, -1e9, 1e9).c;
        }
        return chercheLatin(V, L, N, Rr, g, note);
    }

    /* ═══════════ 🇮🇹 Briscola ═══════════ */
    const briscola = {
        min: 2, max: 4, pays: 'it', teams: true, target: st => ([1, 2, 3].includes(st.opts?.target) ? st.opts.target : 2),
        deal(st) { donneLatine(st, 3, st.n === 3 ? c => c.r === 2 && c.s === 1 : null); },
        legal(st) {
            if (st.phase !== 'play') return [];
            const p = st.turn, out = st.hands[p].map(c => ({t: 'play', c: c.i}));
            if (st.opts?.variante === 7 && echangeable(st, p)) out.push({t: 'echange'});
            return out;
        },
        play(st, a) {
            if (a.t === 'echange') return st.opts?.variante === 7 ? echange(st, st.turn) : {ok: false, msg: i18n('Pas d’échange dans cette règle.')};
            return a.t === 'play' ? joueLatin(st, a, false, s => this.fin(s)) : {ok: false};
        },
        fin(st) {
            const T = ramasses(st), best = Math.max(...T), w = T.filter(x => x === best).length === 1 ? T.indexOf(best) : -1;
            st.lastScore = T.map((x, k) => (k === w ? 1 : 0)); if (w >= 0) st.marque[w]++;
            st.total = parJoueur(st); st.detail = {pts: T, w}; st.phase = 'end';
            log(st, w >= 0 ? i18n('{name} : {n} points sur 120, la donne est gagnée.', {name: campName(st, w), n: String(T[w])}) : i18n('Autant de points de chaque côté : personne ne marque.'));
            const top = Math.max(...st.marque);
            if (top >= this.target(st) || st.manche >= 40) gagne(st, st.marque.indexOf(top));
            return {ok: true};
        },
        ai(st, lvl, Rr) {
            const L = this.legal(st), e = L.find(a => a.t === 'echange'); if (e && (lvl !== 'facile' || Rr() < .5)) return e;
            const cartes = L.filter(a => a.t === 'play').map(a => byId(st, a.c)), note = (T, t) => { let o = 0; T.forEach((x, k) => { if (k !== t) o = Math.max(o, x); }); return (T[t] > o ? 1 : T[t] === o ? .5 : 0) + (T[t] - o) / 260; };
            return {t: 'play', c: cartePour(st, lvl, Rr, cartes, {dix: 0, chante: false, dur: false}, note, st.n === 2 ? 130 : st.n === 3 ? 110 : 100).i};
        },
        cardName: carteNom,
        label: (st, a) => (a.t === 'echange' ? i18n('Échanger contre la carte retournée') : carteNom(st, byId(st, a.c) || DECK40[a.c])),
        badges: (st, p) => (st.dealer === p ? [{text: i18n('Donneur'), kind: 'grey'}] : []),
        scoreRows: lignes, points: ramasses, vue: vueLatine,
        goal: st => (briscola.target(st) > 1 ? i18n('Donne {n}. Partie en {target} donnes gagnées.', {n: String(st.manche), target: String(briscola.target(st))}) : i18n('Une seule donne : il faut 61 points sur 120.')),
        endLines: st => (st.detail ? st.detail.pts.map((x, t) => i18n('{name} : {points}', {name: campName(st, t), points: plur(x, 'point', 'points')})) : []),
        score: st => st.total,
    };

    /* ═══════════ 🇪🇸 Tute ═══════════ */
    const tute = {
        min: 2, max: 4, pays: 'es', teams: true, target: st => ([101, 202, 303].includes(st.opts?.target) ? st.opts.target : 101),
        deal(st) { donneLatine(st, st.n === 2 ? 8 : st.n === 3 ? 12 : 10, st.n === 3 ? c => c.r === 2 : null); },
        /** à deux, tant qu'il y a une pioche, on joue ce qu'on veut ; ensuite (et toujours à 3 ou 4), il faut fournir et monter */
        dur: st => !st.retourne,
        legal(st) {
            if (st.phase !== 'play') return [];
            const p = st.turn, h = st.hands[p], out = (this.dur(st) ? obligees(h, st.trick, st.at) : h).map(c => ({t: 'play', c: c.i}));
            if (st.chant === p && !st.trick.length) {
                if (st.opts?.variante !== 0) for (const r of [12, 11]) if (h.filter(c => c.r === r).length === 4) out.unshift({t: 'tute', r});
                // une seule annonce par pli gagné, et les quarante avant les vingt
                const S = [0, 1, 2, 3].filter(s => !(st.dits >> s & 1) && h.some(c => c.s === s && c.r === 12) && h.some(c => c.s === s && c.r === 11));
                (S.includes(st.at) ? [st.at] : S).forEach(s => out.push({t: 'chante', s}));
            }
            if (echangeable(st, p)) out.push({t: 'echange'});
            return out;
        },
        play(st, a) {
            const p = st.turn;
            if (a.t === 'echange') return echange(st, p);
            if (a.t === 'tute') {
                if (!this.legal(st).some(x => x.t === 'tute' && x.r === a.r)) return {ok: false, msg: francais(st) ? i18n('Il faut les quatre rois ou les quatre dames en main, après un pli gagné.') : i18n('Il faut les quatre rois ou les quatre cavaliers en main, après un pli gagné.')};
                dire(st, p, i18n('« Tute ! »')); log(st, a.r === 12 ? i18n('{name} : « Tute ! » Les quatre rois : la partie est gagnée.', {name: nm(st, p)}) : francais(st) ? i18n('{name} : « Tute ! » Les quatre dames : la partie est gagnée.', {name: nm(st, p)}) : i18n('{name} : « Tute ! » Les quatre cavaliers : la partie est gagnée.', {name: nm(st, p)}));
                st.detail = {tute: p, r: a.r, pts: ramasses(st)}; st.lastScore = st.marque.map(() => 0); gagne(st, camp(st, p)); return {ok: true};
            }
            if (a.t === 'chante') {
                if (!this.legal(st).some(x => x.t === 'chante' && x.s === a.s)) return {ok: false, msg: francais(st) ? i18n('On annonce après avoir gagné un pli, roi et dame de même couleur en main, une seule annonce à la fois et l’atout d’abord.') : i18n('On annonce après avoir gagné un pli, roi et cavalier de même couleur en main, une seule annonce à la fois et l’atout d’abord.')};
                const v = a.s === st.at ? 40 : 20; st.annonces.push({p, s: a.s, v}); st.dits |= 1 << a.s; st.chant = -1;
                st.hands[p].forEach(c => { if (c.s === a.s && (c.r === 12 || c.r === 11) && !st.sus[p].includes(c.i)) st.sus[p].push(c.i); }); // tout le monde sait maintenant qu'il les a
                dire(st, p, v === 40 ? i18n('« Quarante ! »') : i18n('« Vingt de {suit} ! »', {suit: couleur(st, a.s)}));
                const V = {name: nm(st, p), suit: couleur(st, a.s)};
                log(st, francais(st) ? (v === 40 ? i18n('{name} annonce quarante : roi et dame d’atout.', V) : i18n('{name} annonce vingt : roi et dame de {suit}.', V)) : v === 40 ? i18n('{name} annonce quarante : roi et cavalier d’atout.', V) : i18n('{name} annonce vingt : roi et cavalier de {suit}.', V));
                return {ok: true};
            }
            return a.t === 'play' ? joueLatin(st, a, this.dur(st), s => this.fin(s)) : {ok: false};
        },
        fin(st) {
            const w = camp(st, st.lastTrick.winner), T = ramasses(st); T[w] += 10;
            st.lastScore = T; T.forEach((v, k) => { st.marque[k] += v; }); st.total = parJoueur(st); st.detail = {pts: T, dix: w}; st.phase = 'end';
            log(st, i18n('Dix pour le dernier pli à {name}. Cette donne : {list}.', {name: campName(st, w), list: T.map((v, k) => `${campName(st, k)} ${v}`).join(', ')}));
            const top = Math.max(...st.marque);
            if ((top >= this.target(st) && st.marque.filter(x => x === top).length === 1) || st.manche >= 40) gagne(st, st.marque.indexOf(top));
            return {ok: true};
        },
        ai(st, lvl, Rr) {
            const L = this.legal(st), e = L.find(a => a.t === 'tute') || L.find(a => a.t === 'chante') || L.find(a => a.t === 'echange');
            if (e && (lvl !== 'facile' || Rr() < .6)) return e;
            const cartes = L.filter(a => a.t === 'play').map(a => byId(st, a.c)), note = (T, t) => { let o = 0; T.forEach((x, k) => { if (k !== t) o = Math.max(o, x); }); return T[t] - o; };
            return {t: 'play', c: cartePour(st, lvl, Rr, cartes, {dix: 10, chante: true, dur: true}, note, st.n === 2 ? 110 : st.n === 3 ? 60 : 70).i};
        },
        cardName: carteNom,
        label(st, a) {
            if (a.t === 'echange') return i18n('Échanger contre la carte retournée');
            if (a.t === 'tute') return a.r === 12 ? i18n('« Tute ! » : les quatre rois') : francais(st) ? i18n('« Tute ! » : les quatre dames') : i18n('« Tute ! » : les quatre cavaliers');
            if (a.t === 'chante' && francais(st)) return a.s === st.at ? i18n('Annoncer quarante : roi et dame d’atout') : i18n('Annoncer vingt : roi et dame de {suit}', {suit: couleur(st, a.s)});
            if (a.t === 'chante') return a.s === st.at ? i18n('Annoncer quarante : roi et cavalier d’atout') : i18n('Annoncer vingt : roi et cavalier de {suit}', {suit: couleur(st, a.s)});
            return carteNom(st, byId(st, a.c) || DECK40[a.c]);
        },
        badges(st, p) { const out = st.dealer === p ? [{text: i18n('Donneur'), kind: 'grey'}] : []; st.annonces.filter(x => x.p === p).forEach(x => out.push({text: x.v === 40 ? i18n('A annoncé 40') : i18n('A annoncé 20'), kind: 'green'})); return out; },
        scoreRows: lignes, points: ramasses, vue: vueLatine,
        goal: st => i18n('Donne {n}. Partie en {target} points.', {n: String(st.manche), target: String(tute.target(st))}),
        endLines(st) {
            const d = st.detail; if (!d) return []; if (d.tute != null) return [i18n('« Tute ! » : la partie s’arrête là.')];
            return [...d.pts.map((x, t) => i18n('{name} : {points}', {name: campName(st, t), points: plur(x, 'point', 'points')})), ...st.annonces.map(x => (x.v === 40 ? i18n('Dont quarante pour {name}', {name: nm(st, x.p)}) : i18n('Dont vingt pour {name}', {name: nm(st, x.p)}))), i18n('Dont dix du dernier pli pour {name}', {name: campName(st, d.dix)})];
        },
        score: st => st.total,
    };

    /* ═══════════ 😉 Mus ═══════════ */
    /** quatre rois (Pays basque, nord de la Navarre) ou huit rois (les trois comptent comme des rois, les deux comme des as) */
    const quatre = st => st.opts?.variante !== 8;
    const rang = (c, q) => (q ? c.r : c.r === 3 ? 12 : c.r === 2 ? 1 : c.r), vaut = (c, q) => { const r = rang(c, q); return r >= 10 ? 10 : r; };
    const JEU = {31: 8, 32: 7, 40: 6, 37: 5, 36: 4, 35: 3, 34: 2, 33: 1};
    /** ce que valent quatre cartes à chaque comparaison (plus c'est grand, mieux c'est) : [grande, petite, paires, jeu, point] et le détail */
    function lit(h, q) {
        const r = [rang(h[0], q), rang(h[1], q), rang(h[2], q), rang(h[3], q)].sort((a, b) => b - a), tot = vaut(h[0], q) + vaut(h[1], q) + vaut(h[2], q) + vaut(h[3], q);
        const [a, b, c, d] = r; let type = 0, x = 0, y = 0;
        if (a === b && c === d) { type = 3; x = a; y = c; } else if (a === b && b === c) { type = 2; x = a; } else if (b === c && c === d) { type = 2; x = b; } else if (a === b) { type = 1; x = a; } else if (b === c) { type = 1; x = b; } else if (c === d) { type = 1; x = c; }
        return {g: a * 8000 + b * 400 + c * 20 + d, p: (20 - d) * 8000 + (20 - c) * 400 + (20 - b) * 20 + 20 - a, pr: type ? type * 1000 + x * 20 + y : 0, type, j: tot >= 31 ? JEU[tot] || 0.5 : 0, tot};
    }
    const PRIME = [0, 1, 2, 3], primeJeu = L => (!L.j ? 0 : L.tot === 31 ? 3 : 2);
    const CLE = ['g', 'p', 'pr', 'j', 'tot'];
    /** la valeur comparée à une manche : 0 grande, 1 petite, 2 paires, 3 jeu, 4 point */
    const cle = (L, k) => L[CLE[k]];
    /** les signes, toujours vrais : 0 deux rois ou plus, 1 deux as ou plus, 2 trois pareilles, 3 double paire, 4 trente et un, 5 trente au point, 6 rien */
    const SIGNES = [['😬', 'Mordre sa lèvre : au moins deux rois'], ['😛', 'Tirer un peu la langue : au moins deux as'], ['😏', 'Tordre la bouche : trois cartes pareilles'], ['🤨', 'Lever les sourcils : une double paire'], ['😉', 'Cligner de l’œil : trente et un'], ['🤷', 'Lever les épaules : trente au point'], ['😌', 'Fermer les yeux : rien du tout']];
    function signesDe(h, q) {
        const L = lit(h, q), n = r => h.filter(c => rang(c, q) === r).length, out = [];
        if (n(12) >= 2) out.push(0); if (n(1) >= 2) out.push(1); if (L.type === 2) out.push(2); if (L.type === 3) out.push(3); if (L.tot === 31) out.push(4); if (L.tot === 30) out.push(5);
        if (!out.length && !L.type && !L.j) out.push(6);
        return out;
    }
    /** des mains au hasard, une fois pour toutes : la place d'une main parmi toutes les autres (0 la plus faible, 1 la plus forte) */
    const TABLE = {};
    function place(q, k, v) {
        const T = TABLE[q] || (TABLE[q] = (() => { const Rr = P().rng('mus:' + q), l = Array.from({length: 1500}, () => lit(shuffle(DECK40, Rr).slice(0, 4), q)); return CLE.map(c => l.map(x => x[c]).sort((a, b) => a - b)); })());
        const l = T[k]; let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (l[m] < v) a = m + 1; else b = m; } let c = a, d = l.length; while (c < d) { const m = (c + d) >> 1; if (l[m] <= v) c = m + 1; else d = m; }
        return (a + c) / 2 / l.length;
    }
    /** ce que vaut une main avant de comparer : pour choisir les cartes à garder, et pour dire « mus » ou « on joue » */
    function espoir(h, q) {
        const L = lit(h, q);
        return place(q, 0, L.g) * 1.1 + place(q, 1, L.p) * .95 + (L.type ? PRIME[L.type] * .75 + place(q, 2, L.pr) * .8 : 0) + (L.j ? primeJeu(L) * .7 + L.j * .09 : place(q, 4, L.tot) * .35);
    }
    const NOMS = ['Grande', 'Petite', 'Paires', 'Jeu', 'Point'];
    const mus = {
        min: 4, max: 4, pays: 'es', teams: true, target: st => ([30, 40].includes(st.opts?.target) ? st.opts.target : 40),
        deal(st) {
            const d = shuffle(DECK40.map(c => ({...c})), R(st)); st.dealer = donneur(st); st.tete = (st.dealer + 1) % 4; st.hands = [[], [], [], []];
            for (let k = 0; k < 4; k++) for (let q = 1; q <= 4; q++) st.hands[(st.dealer + q) % 4].push(d.shift());
            st.stock = d; st.pris = [[]]; st.jete = [[], [], [], []]; st.change = [0, 0, 0, 0]; st.nmus = 0; st.neuf = [];
            st.marque = st.marque || [0, 0]; st.lances = []; st.lance = -1; st.mise = null; st.detail = null; st.lastScore = [0, 0]; st.paires = null; st.jeux = null; silence(st);
            st.phase = 'mus'; st.turn = st.tete; st.accord = 0; this.montre(st);
            log(st, i18n('Donne {n} : {name} parle en premier.', {n: String(st.manche), name: nm(st, st.tete)}));
        },
        /** ranger les mains ; les joueurs ordinateur font leurs signes à leur partenaire (la personne avec les boutons) */
        montre(st) { const q = quatre(st); st.hands.forEach(h => h.sort((a, b) => rang(b, q) - rang(a, q) || a.s - b.s)); st.signes = st.hands.map((h, p) => (p ? signesDe(h, q) : [])); },
        ordre: st => [0, 1, 2, 3].map(k => (st.tete + k) % 4),
        legal(st) {
            const p = st.turn, out = [];
            if (st.phase === 'mus') out.push({t: 'mus'}, {t: 'cut'});
            else if (st.phase === 'jeter') st.hands[p].forEach(c => out.push({t: 'discard', cards: [c.i]}));
            else if (st.phase === 'miser') {
                const m = st.mise, max = this.target(st);
                if (!m.prop) { out.push({t: 'pass'}); for (const v of [2, 3, 4, 5, 6, 8, 10]) if (v < max) out.push({t: 'bet', v}); out.push({t: 'ordago'}); }
                else { out.push({t: 'yes'}, {t: 'no'}); if (!m.ord) { for (const v of [2, 3, 5, 10]) if (m.prop + v < max) out.push({t: 'bet', v: m.prop + v}); out.push({t: 'ordago'}); } }
            }
            if (p === 0 && (st.phase === 'mus' || st.phase === 'miser')) signesDe(st.hands[0], quatre(st)).filter(k => !st.signes[0].includes(k)).forEach(k => out.push({t: 'sign', k}));
            return out;
        },
        play(st, a) {
            const p = st.turn, q = quatre(st);
            if (a.t === 'sign') { if (p !== 0 || !signesDe(st.hands[0], q).includes(a.k)) return {ok: false, msg: i18n('Un signe doit être vrai : tu n’as pas ces cartes.')}; if (!st.signes[0].includes(a.k)) st.signes[0].push(a.k); return {ok: true}; }
            if (st.phase === 'mus') {
                if (a.t === 'cut') { dire(st, p, i18n('« On joue ! »')); log(st, i18n('{name} coupe : on joue avec ces cartes.', {name: nm(st, p)})); return this.ouvre(st, 0); }
                if (a.t !== 'mus') return {ok: false, msg: i18n('Dis « mus » pour changer des cartes, ou « on joue ».')};
                dire(st, p, i18n('« Mus »')); st.accord++;
                if (st.accord < 4) { st.turn = (p + 1) % 4; return {ok: true}; }
                log(st, i18n('Tout le monde dit « mus » : chacun change des cartes.')); st.phase = 'jeter'; st.turn = st.tete; st.nmus++; return {ok: true};
            }
            if (st.phase === 'jeter') {
                const h = st.hands[p], ids = Array.isArray(a.cards) ? [...new Set(a.cards)] : [];
                if (a.t !== 'discard' || ids.length < 1 || ids.length > 4 || !ids.every(i => h.some(c => c.i === i))) return {ok: false, msg: i18n('Choisis de une à quatre cartes à changer.')};
                const vont = h.filter(c => ids.includes(c.i)); st.hands[p] = h.filter(c => !ids.includes(c.i)); st.change[p] = ids.length;
                for (let k = 0; k < ids.length; k++) {
                    if (!st.stock.length) { st.stock = shuffle(st.pris[0], R(st)); st.pris[0] = []; st.jete = [[], [], [], []]; log(st, i18n('La pioche est vide : on mélange les cartes jetées.')); }
                    st.hands[p].push(st.stock.shift());
                }
                if (p === 0) st.neuf = st.hands[0].filter(c => !h.includes(c)).map(c => c.i);
                st.pris[0].push(...vont); st.jete[p].push(...vont.map(c => c.i));
                dire(st, p, ids.length > 1 ? i18n('{n} cartes', {n: String(ids.length)}) : i18n('Une carte')); st.turn = (p + 1) % 4;
                if (st.turn === st.tete) { this.montre(st); st.phase = 'mus'; st.accord = 0; }
                return {ok: true};
            }
            return st.phase === 'miser' ? this.parle(st, a) : {ok: false};
        },
        /** ouvrir une comparaison : qui a le droit de parler, et faut-il miser ? */
        ouvre(st, k) {
            const q = quatre(st), lits = st.hands.map(h => lit(h, q)), ordre = this.ordre(st); if (k === 0) silence(st);
            if (k > 3) return this.compte(st);
            let qui = ordre, n = k;
            if (k === 2) { st.paires = lits.map(L => L.type > 0); qui = ordre.filter(p => st.paires[p]); }
            if (k === 3) { st.jeux = lits.map(L => L.j > 0); qui = ordre.filter(p => st.jeux[p]); if (!qui.length) { n = 4; qui = ordre; } }
            st.lance = n; st.lances.push({k: n, how: '', v: 0, t: -1});
            if (k > 1 && n < 4) st.dit = st.dit.map((x, p) => (qui.includes(p) ? i18n('« Oui »') : i18n('« Non »')));
            if (n === 2) log(st, qui.length ? i18n('Les paires : {names} en ont.', {names: qui.map(p => nm(st, p)).join(', ')}) : i18n('Personne n’a de paire.'));
            if (n === 3) log(st, i18n('Le jeu (31 ou plus) : {names} l’ont.', {names: qui.map(p => nm(st, p)).join(', ')}));
            if (n === 4) log(st, i18n('Personne n’a 31 : on joue le point.'));
            if (n > 1 && new Set(qui.map(p => p % 2)).size < 2) { st.lances[st.lances.length - 1].how = qui.length ? 'seul' : 'vide'; return this.ouvre(st, k + 1); }
            st.mise = {acc: 0, prop: 0, by: -1, ord: false, qui, file: qui.slice()}; st.phase = 'miser'; st.turn = qui[0]; return {ok: true};
        },
        parle(st, a) {
            const p = st.turn, m = st.mise, L = st.lances[st.lances.length - 1], suite = () => this.ouvre(st, Math.min(st.lance, 3) + 1), max = this.target(st);
            const passe = ordago => {
                m.acc = ordago === 'relance' ? m.prop : m.acc; m.by = p; const i = m.qui.indexOf(p);
                m.file = [...m.qui.slice(i + 1), ...m.qui.slice(0, i)].filter(q => q % 2 !== p % 2); st.turn = m.file[0]; return {ok: true};
            };
            if (a.t === 'pass' && !m.prop) { dire(st, p, i18n('« Je passe »')); m.file.shift(); if (m.file.length) { st.turn = m.file[0]; return {ok: true}; } L.how = 'passe'; return suite(); }
            if (a.t === 'bet') {
                if (!(a.v > m.prop) || a.v < 2 || a.v >= max || m.ord) return {ok: false, msg: i18n('Cette mise n’est pas possible.')};
                const r = m.prop ? 'relance' : ''; dire(st, p, r ? i18n('« {n} de mieux »', {n: String(a.v - m.prop)}) : i18n('« Je mise {n} »', {n: String(a.v)}));
                log(st, r ? i18n('{name} relance : {n} points.', {name: nm(st, p), n: String(a.v)}) : i18n('{name} mise {n} points.', {name: nm(st, p), n: String(a.v)}));
                if (r) m.acc = m.prop; m.prop = a.v; return passe('');
            }
            if (a.t === 'ordago') {
                if (m.ord) return {ok: false, msg: i18n('Il y a déjà un hordago : tiens-le ou refuse-le.')};
                if (m.prop) m.acc = m.prop; m.prop = max; m.ord = true; dire(st, p, i18n('« Hordago ! »')); log(st, i18n('{name} : « Hordago ! » Toute la partie se joue sur ce coup.', {name: nm(st, p)})); return passe('');
            }
            if (a.t === 'yes' && m.prop) {
                dire(st, p, i18n('« Je tiens »')); L.how = 'tenu'; L.v = m.prop; log(st, i18n('{name} tient.', {name: nm(st, p)}));
                if (!m.ord) return suite();
                const w = this.meilleur(st, st.lance); L.t = w % 2; L.par = w; L.ord = true; st.detail = {ord: st.lance, w, lignes: []}; st.lastScore = [0, 0]; st.lastScore[w % 2] = max - st.marque[w % 2];
                st.marque[w % 2] = max; st.total = parJoueur(st); log(st, i18n('Les cartes se montrent : {name} a la meilleure main.', {name: nm(st, w)})); gagne(st, w % 2); return {ok: true};
            }
            if (a.t === 'no' && m.prop) {
                dire(st, p, i18n('« Je refuse »')); m.file.shift(); if (m.file.length) { st.turn = m.file[0]; return {ok: true}; } // le partenaire peut encore tenir
                const t = m.by % 2, v = Math.max(1, m.acc); L.how = 'refus'; L.v = v; L.t = t; log(st, i18n('Refusé : {name} marque {points} tout de suite.', {name: campName(st, t), points: plur(v, 'point', 'points')}));
                return this.ajoute(st, t, v) ? {ok: true} : suite();
            }
            return {ok: false, msg: m.prop ? i18n('Il faut répondre à la mise : tiens, refuse ou relance.') : i18n('Personne n’a misé : passe ou mise.')};
        },
        /** marquer ; rend vrai si la partie est gagnée (le premier qui arrive au but a gagné, même au milieu du compte) */
        ajoute(st, t, v) { st.marque[t] += v; st.lastScore[t] += v; st.total = parJoueur(st); if (st.marque[t] < this.target(st)) return false; if (!st.detail) st.detail = {lignes: []}; gagne(st, t); return true; },
        /** la meilleure main à une comparaison ; à égalité, celle du joueur le plus près de la main */
        meilleur(st, k, mains) { const q = quatre(st); let w = -1, v = 0; for (const p of this.ordre(st)) { const x = cle(lit((mains || st.hands)[p], q), k); if (x > v) { v = x; w = p; } } return w; },
        /** la fin : on montre les cartes, et on compte dans l'ordre grande, petite, paires, jeu (ou point) */
        compte(st) {
            const q = quatre(st), lits = st.hands.map(h => lit(h, q)), out = []; st.detail = {lignes: out}; st.mise = null;
            for (const L of st.lances) {
                if (L.how === 'vide') continue;
                const w = L.how === 'refus' && L.k > 1 ? L.t : L.how === 'refus' ? -1 : this.meilleur(st, L.k); if (w < 0) continue;
                const t = w % 2, duo = [t, t + 2]; let v = L.how === 'tenu' ? L.v : L.how === 'passe' && L.k < 2 ? 1 : 0;
                if (L.k === 2) v += sum(duo.map(p => PRIME[lits[p].type])); if (L.k === 3) v += sum(duo.map(p => primeJeu(lits[p]))); if (L.k === 4) v += 1;
                if (L.how !== 'refus') L.par = w; L.t = t; out.push({k: L.k, t, v, w: L.how === 'refus' ? -1 : w});
                log(st, i18n('{lance} : {points} pour {name}.', {lance: i18n(NOMS[L.k], {ctx: 'mus'}), points: plur(v, 'point', 'points'), name: campName(st, t)}));
                if (this.ajoute(st, t, v)) return {ok: true};
            }
            st.phase = 'end';
            if (st.manche >= 80) gagne(st, st.marque[0] >= st.marque[1] ? 0 : 1);
            return {ok: true};
        },
        /** ce que voit le joueur p : sa main, ses cartes jetées, ce que chacun a dit, les signes de son partenaire */
        vue(st, p) {
            const jete = st.jete[p].map(i => DECK40[i]), m = st.mise;
            return {p, q: quatre(st), main: st.hands[p].slice(), inconnues: pasVues(DECK40, [...st.hands[p], ...jete]), tete: st.tete, change: st.change, nmus: st.nmus, signes: st.signes[(p + 2) % 4], paires: st.lance >= 2 ? st.paires : null, jeux: st.lance >= 3 ? st.jeux : null,
                lance: st.lance, mise: m, marque: st.marque.slice(), max: this.target(st), faites: st.lances.map(L => ({k: L.k, how: L.how, v: L.v, t: L.t}))};
        },
        /** des mondes possibles, pesés : combien de fois mon camp gagne chaque comparaison, et combien de points on ferait */
        chances(V, N, Rr, finaud) {
            const {p, q} = V, moi = lit(V.main, q), mate = (p + 2) % 4, ordre = [0, 1, 2, 3].map(k => (V.tete + k) % 4), win = [0, 0, 0, 0, 0], tot = [0, 0, 0, 0, 0]; let pts0 = 0, poids = 0;
            const lits = [null, null, null, null]; lits[p] = moi; const pool = V.inconnues.slice(), sg = finaud ? V.signes : [];
            const roi = h => { let n = 0; for (const c of h) if (rang(c, q) === 12) n++; return n; }, as = h => { let n = 0; for (const c of h) if (rang(c, q) === 1) n++; return n; };
            const va = (x, h, L) => {
                if (V.paires && V.paires[x] !== L.type > 0) return false;
                if (V.jeux && V.jeux[x] !== L.j > 0) return false;
                if (x === mate) for (const k of sg) if ((k === 0 && roi(h) < 2) || (k === 1 && as(h) < 2) || (k === 2 && L.type !== 2) || (k === 3 && L.type !== 3) || (k === 4 && L.tot !== 31) || (k === 5 && L.tot !== 30) || (k === 6 && (L.type || L.j || roi(h) > 1 || as(h) > 1))) return false;
                return true;
            };
            const mise = V.mise && V.mise.prop ? V.mise : null, k0 = V.lance;
            for (let n = 0; n < N; n++) {
                let e = 0, w = 1;
                for (const x of ordre) {
                    if (x === p) continue; let h, L;
                    for (let t = 0; t < 40; t++) { for (let j = 0; j < 4; j++) { const r = e + j + Math.floor(Rr() * (pool.length - e - j)); [pool[e + j], pool[r]] = [pool[r], pool[e + j]]; } h = [pool[e], pool[e + 1], pool[e + 2], pool[e + 3]]; L = lit(h, q); if (va(x, h, L)) break; }
                    e += 4; lits[x] = L;
                    if (finaud && mise && x % 2 !== p % 2 && mise.by === x) w *= .12 + .88 * place(q, k0, cle(L, k0)) ** 1.6; // celui qui mise a souvent de quoi
                }
                poids += w;
                for (let k = 0; k < 5; k++) { let b = -1, v = 0; for (const x of ordre) { const y = cle(lits[x], k); if (y > v) { v = y; b = x; } } if (b >= 0) { tot[k] += w; if (b % 2 === p % 2) win[k] += w; } }
                const eq = t => { let s = 0; const a = lits[t], b = lits[t + 2]; return {pr: PRIME[a.type] + PRIME[b.type], j: primeJeu(a) + primeJeu(b), s}; }, A = eq(p % 2), B = eq(1 - p % 2);
                const best = k => { let b = -1, v = 0; for (const x of ordre) { const y = cle(lits[x], k); if (y > v) { v = y; b = x; } } return b < 0 ? 0 : b % 2 === p % 2 ? 1 : -1; };
                const bp = best(2), bj = best(3); pts0 += w * (best(0) * 1.4 + best(1) * 1.3 + (bp > 0 ? A.pr + .6 : bp < 0 ? -B.pr - .6 : 0) + (bj > 0 ? A.j + .6 : bj < 0 ? -B.j - .6 : best(4) * 1.4));
            }
            return {p: win.map((x, k) => (tot[k] ? x / tot[k] : 0)), pts: pts0 / Math.max(1e-9, poids)};
        },
        /** la chance de gagner la partie, d'après les points */
        espere: (a, b, max) => { if (a >= max) return 1; if (b >= max) return 0; return 1 / (1 + Math.exp(-(a - b) / (1.5 * Math.sqrt(max - Math.max(a, b) + 3)))); },
        ai(st, lvl, Rr) {
            const V = this.vue(st, st.turn), {p, q} = V, dur = lvl === 'difficile', bete = lvl === 'facile', t = p % 2;
            if (st.phase === 'jeter') return {t: 'discard', cards: this.jette(V, lvl, Rr)};
            if (st.phase === 'mus') {
                if (V.nmus >= 4) return {t: 'cut'};
                if (bete) return Rr() < .12 + espoir(V.main, q) * .13 ? {t: 'cut'} : {t: 'mus'};
                const E = this.chances(V, dur ? 220 : 120, Rr, dur).pts + (dur ? 0 : (Rr() - .5) * 1.2);
                return E > 1.5 - V.nmus * .75 ? {t: 'cut'} : {t: 'mus'};
            }
            const m = V.mise, k = V.lance, nous = V.marque[t], eux = V.marque[1 - t], max = V.max, fauxPas = bete ? (Rr() - .5) * .7 : dur ? 0 : (Rr() - .5) * .16;
            const g = Math.max(0, Math.min(1, (bete ? .15 + .7 * place(q, k, cle(lit(V.main, q), k)) : this.chances(V, dur ? 420 : 200, Rr, dur).p[k]) + fauxPas));
            const refus = Math.max(1, m.acc);
            if (m.ord) return g > this.espere(nous, eux + refus, max) + (dur ? .02 : .06) ? {t: 'yes'} : {t: 'no'};
            const mieux = v => { const x = Math.max(2, Math.min(v, max - nous + 1)), w = x >= max ? max - 1 : x; return w > m.prop + 1 ? w : m.prop ? 0 : 2; };
            if (!m.prop) {
                const seul = m.file.length === 1 || m.file.every(x => x % 2 === t); // les autres ont déjà passé
                if (dur && eux >= max - 5 && g > .62 && g > this.espere(nous, eux, max) + .12) return {t: 'ordago'};
                if (g > (dur ? .6 : .64)) return {t: 'bet', v: g > .84 && Rr() < .5 ? Math.max(2, mieux(5)) : g > .74 && Rr() < .4 ? Math.max(2, mieux(3)) : 2};
                if (seul && g > .44 && Rr() < (dur ? .5 : .25)) return {t: 'bet', v: 2};
                if (Rr() < (bete ? .1 : dur ? .05 : .07)) return {t: 'bet', v: 2}; // un petit bluff de temps en temps
                return {t: 'pass'};
            }
            const gain = Math.min(m.prop, max - nous), perte = Math.min(m.prop, max - eux), ev = g * gain - (1 - g) * perte, ex = -Math.min(refus, max - eux);
            if (dur && g > .9 && Rr() < .3) return {t: 'ordago'};
            if (g > (dur ? .74 : .8) && m.prop < 12) { const v = mieux(m.prop + (g > .88 ? 5 : 2)), L = this.legal(st).filter(a => a.t === 'bet').map(a => a.v); if (v && L.includes(v)) return {t: 'bet', v}; if (L.length) return {t: 'bet', v: L[0]}; }
            return ev > ex + (dur ? .15 : bete ? -.6 : .35) ? {t: 'yes'} : {t: 'no'};
        },
        /** les cartes à changer : chaque choix essayé avec des cartes tirées au sort parmi celles qu'on n'a pas vues */
        jette(V, lvl, Rr) {
            const h = V.main, q = V.q; let best = null, bv = -1e9;
            if (lvl === 'facile') { const l = h.filter(c => rang(c, q) !== 12 && !h.some(x => x !== c && rang(x, q) === rang(c, q))); return (l.length ? l : [h[3]]).map(c => c.i); }
            const N = lvl === 'difficile' ? 60 : 24;
            for (let b = 1; b < 16; b++) {
                const garde = h.filter((c, j) => !(b >> j & 1)), n = 4 - garde.length; let s = 0;
                for (let k = 0; k < N; k++) { const m = garde.slice(); while (m.length < 4) { const c = V.inconnues[Math.floor(Rr() * V.inconnues.length)]; if (!m.includes(c)) m.push(c); } s += espoir(m, q); }
                s = s / N - n * .002; if (s > bv) { bv = s; best = h.filter((c, j) => b >> j & 1); }
            }
            return best.map(c => c.i);
        },
        cardName: carteNom,
        label(st, a) {
            const m = st.mise;
            if (a.t === 'mus') return i18n('« Mus » : changer des cartes'); if (a.t === 'cut') return i18n('« On joue » avec ces cartes');
            if (a.t === 'pass') return i18n('Passer', {ctx: 'pass'}); if (a.t === 'ordago') return i18n('Hordago : toute la partie !');
            if (a.t === 'bet') return m?.prop ? i18n('Relancer à {n}', {n: String(a.v)}) : i18n('Miser {n}', {n: String(a.v)});
            if (a.t === 'yes') return m?.ord ? i18n('Tenir l’hordago') : i18n('Tenir ({n} points)', {n: String(m?.prop || 2)}); if (a.t === 'no') return i18n('Refuser');
            if (a.t === 'sign') return `${SIGNES[a.k][0]} ${i18n(SIGNES[a.k][1])}`;
            if (a.t === 'discard') return i18n('Changer : {list}', {list: a.cards.map(i => carteNom(st, DECK40[i])).join(', ')});
            return '';
        },
        badges(st, p) { const out = []; if (st.tete === p) out.push({text: i18n('La main'), kind: 'blue'}); if (p === 2) out.push({text: i18n('Partenaire'), kind: 'green'}); return out; },
        scoreRows: lignes, score: st => st.total,
        goal: st => i18n('Donne {n}. Premier à {target} points.', {n: String(st.manche), target: String(mus.target(st))}),
        endLines(st) {
            const d = st.detail; if (!d) return []; const out = st.lances.filter(L => L.how === 'refus').map(L => i18n('{lance} : mise refusée, {points} pour {name}', {lance: i18n(NOMS[L.k], {ctx: 'mus'}), points: plur(L.v, 'point', 'points'), name: campName(st, L.t)}));
            if (d.ord != null) out.push(i18n('Hordago à la comparaison « {lance} » : {name} gagne tout.', {lance: i18n(NOMS[d.ord], {ctx: 'mus'}), name: nm(st, d.w)}));
            return [...out, ...d.lignes.map(x => i18n('{lance} : {points} pour {name}', {lance: i18n(NOMS[x.k], {ctx: 'mus'}), points: plur(x.v, 'point', 'points'), name: campName(st, x.t)}))];
        },
        lit, rang, signesDe, SIGNES, NOMS, espoir, place,
    };

    const add = g => C().add(g);
    add({k: 'mus', name: 'Mus', icon: '😉', E: mus, players: [4], def: 4, deck: 40, teams: true, tarotFaces: true, region: true,
        desc: 'Le jeu du Pays basque : 4 cartes, quatre comparaisons, des mises, du bluff, et des signes à son partenaire. Toi et Nord contre Ouest et Est.',
        rules: ['40 cartes espagnoles : deniers, coupes, épées et bâtons ; de l’As au 7, puis Valet, Cavalier et Roi. 4 cartes chacun, toi et Nord contre Ouest et Est.',
            'D’abord chacun dit « mus » (changer des cartes) ou « on joue ». Si les quatre disent « mus », chacun change de une à quatre cartes, et on recommence. Dès qu’un joueur dit « on joue », on garde ses cartes.',
            'Ensuite on compare quatre fois, toujours dans cet ordre. La grande : les plus grandes cartes. La petite : les plus petites. Les paires : une paire vaut 1 point, trois cartes pareilles 2, une double paire 3. Le jeu : 31 ou plus (les figures valent 10) ; 31 est le meilleur et vaut 3 points, puis 32, 40, 37, 36, 35, 34 et 33 valent 2.',
            'Si personne n’a 31, on joue le point : le total le plus proche de 30 gagne, pour 1 point.',
            'À chaque comparaison, on passe ou on mise (2 points ou plus). L’autre équipe tient, refuse ou relance. Une mise refusée donne tout de suite 1 point (ou la mise déjà tenue). Une mise tenue se compte à la fin, quand on montre les cartes. Tout le monde a passé à la grande ou à la petite : 1 point.',
            '« Hordago ! » : toute la partie se joue sur cette comparaison, si l’autre équipe tient.',
            'Bluffer est permis. Les signes à son partenaire aussi, mais ils doivent être vrais : mordre sa lèvre (deux rois), tirer un peu la langue (deux as), tordre la bouche (trois cartes pareilles), lever les sourcils (double paire), cligner de l’œil (31), lever les épaules (30 au point), fermer les yeux (rien). Nord te montre les siens ; Ouest et Est font pareil entre eux.',
            'À égalité, c’est le joueur le plus près de « la main » (celui qui parle en premier) qui gagne. Premier à 40 points (ou 30) : la partie s’arrête aussitôt.',
            'Selon la région, on joue avec quatre rois, ou avec huit : les trois comptent alors comme des rois, et les deux comme des as.',
            'Avec des cartes françaises, les deniers deviennent les carreaux, les coupes les cœurs, les épées les piques, les bâtons les trèfles, et la Dame remplace le Cavalier.']});
    add({k: 'briscola', name: 'Briscola', icon: '🇮🇹', E: briscola, players: [2, 3, 4], def: 2, deck: 40, teams: true, tarotFaces: true, region: true,
        desc: 'Le jeu de tous les cafés d’Italie : trois cartes en main, un atout retourné, et on joue ce qu’on veut. Il faut 61 points sur 120.',
        rules: ['40 cartes italiennes : deniers, coupes, épées et bâtons ; de l’As au 7, puis Valet, Cavalier et Roi. À 2, à 3 (on retire le 2 de coupes) ou à 4, toi et Nord contre Ouest et Est.',
            'Trois cartes chacun. La carte retournée sous la pioche donne l’atout.',
            'Chacun joue une carte, celle qu’il veut : pas besoin de fournir la couleur demandée. L’atout le plus fort ramasse le pli ; sans atout, c’est la plus forte carte de la couleur jouée en premier.',
            'L’ordre, du plus fort au plus faible : As, 3, Roi, Cavalier, Valet, 7, 6, 5, 4, 2.',
            'Après chaque pli, chacun pioche une carte, le gagnant d’abord. C’est lui qui rejoue le premier.',
            'Les points : As 11, trois 10, Roi 4, Cavalier 3, Valet 2, les autres rien. En tout 120 : avec 61 points ou plus, tu gagnes la donne. À trois, c’est celui qui en a le plus.',
            'Variante des Espagnols, qui l’appellent « brisca » : après un pli gagné, le 7 d’atout s’échange contre la carte retournée.',
            'Avec des cartes françaises, les deniers deviennent les carreaux, les coupes les cœurs, les épées les piques, les bâtons les trèfles, et la Dame remplace le Cavalier.']});
    add({k: 'tute', name: 'Tute', icon: '🇪🇸', E: tute, players: [2, 3, 4], def: 2, deck: 40, teams: true, tarotFaces: true, region: true,
        desc: 'Le grand jeu d’Espagne et d’Argentine : des plis, un atout, et des annonces. Roi et Cavalier de même couleur valent 20, 40 à l’atout.',
        rules: ['40 cartes espagnoles : deniers, coupes, épées et bâtons ; de l’As au 7, puis Valet, Cavalier et Roi. À 2 : 8 cartes chacun et une pioche. À 3 : 12 cartes, sans les deux. À 4 : 10 cartes, toi et Nord contre Ouest et Est.',
            'L’ordre, du plus fort au plus faible : As, 3, Roi, Cavalier, Valet, 7, 6, 5, 4, 2. Les points : As 11, trois 10, Roi 4, Cavalier 3, Valet 2, et 10 pour le dernier pli.',
            'À 2, tant qu’il reste une pioche, on joue la carte qu’on veut, puis chacun pioche, le gagnant d’abord. La carte retournée donne l’atout. À 3 et à 4, c’est la dernière carte du donneur.',
            'Quand la pioche est vide (et toujours à 3 ou à 4), il faut fournir la couleur demandée et jouer plus fort si on peut. Sans cette couleur, il faut couper, et plus haut que l’atout déjà posé. Si on ne peut pas, on joue ce qu’on veut.',
            'Après un pli gagné, tu peux annoncer un Roi et un Cavalier de même couleur : 20 points, ou 40 à l’atout. Une seule annonce à la fois, et l’atout d’abord.',
            'Tute ! Les quatre rois ou les quatre cavaliers en main, après un pli gagné : la partie est gagnée aussitôt (un réglage permet de jouer sans).',
            'À 2, après un pli gagné, le 7 d’atout s’échange contre la carte retournée si c’est un As, un 3 ou une figure ; le 2 d’atout si c’est une carte plus petite.',
            'Partie en 101 points (ou 202, ou 303) : à la fin d’une donne, celui qui a le plus de points au-dessus du but gagne.',
            'Avec des cartes françaises, les deniers deviennent les carreaux, les coupes les cœurs, les épées les piques, les bâtons les trèfles, et la Dame remplace le Cavalier.']});

    /* ═════ Les régions des ancêtres : ces cinq jeux passent aussi en premier (la règle simple du lot précédent : nom du lieu ou numéro) ═════ */
    const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '-');
    const REGIONS = {
        mus: [['Pays basque', ['pays basque', 'labourd', 'soule', 'basse-navarre', 'basse navarre', 'euskadi', 'euskal herria', 'guipuzcoa', 'gipuzkoa', 'biscaye', 'vizcaya', 'bizkaia', 'alava', 'bayonne', 'biarritz', 'hendaye', 'saint-jean-de-luz', 'saint-jean-pied-de-port', 'mauleon', 'hasparren', 'cambo', 'ustaritz', 'espelette'], ['64']], ['Navarre', ['navarre', 'navarra', 'pampelune', 'pamplona'], []], ['Argentine', ['argentine', 'argentina', 'buenos aires', 'buenos ayres'], []]],
        briscola: [['Italie', ['italie', 'italia', 'italy', 'piemont', 'piemonte', 'sicile', 'sicilia', 'sardaigne', 'sardegna', 'toscane', 'toscana', 'naples', 'napoli', 'lombardie', 'lombardia', 'calabre', 'calabria', 'pouilles', 'puglia', 'venetie', 'veneto', 'frioul', 'campanie', 'campania', 'abruzzes', 'abruzzo', 'ligurie', 'liguria', 'emilie', 'emilia'], []]],
        skat: [['Allemagne', ['allemagne', 'germany', 'deutschland', 'prusse', 'preussen', 'saxe', 'sachsen', 'baviere', 'bayern', 'bade', 'baden', 'wurtemberg', 'hesse', 'hessen', 'rhenanie', 'thuringe', 'westphalie', 'hanovre', 'hannover', 'silesie', 'pomeranie', 'berlin', 'hambourg', 'hamburg'], []]],
        cribbage: [['Angleterre', ['angleterre', 'england', 'grande-bretagne', 'grande bretagne', 'royaume-uni', 'united kingdom', 'londres', 'london', 'kent', 'devon', 'cornouailles anglaises', 'yorkshire', 'lancashire'], []], ['Canada', ['canada', 'quebec', 'montreal', 'trois-rivieres', 'acadie', 'nouveau-brunswick', 'ontario', 'manitoba', 'nouvelle-ecosse', 'nouvelle-france'], []]],
        tute: [['Espagne', ['espagne', 'espana', 'spain', 'aragon', 'castille', 'castilla', 'andalousie', 'andalucia', 'galice', 'galicia', 'asturies', 'asturias', 'estremadure', 'murcie', 'murcia', 'madrid', 'barcelone', 'barcelona', 'saragosse', 'zaragoza'], []], ['Argentine', ['argentine', 'argentina', 'buenos aires', 'buenos ayres'], []]],
    };
    const RX = Object.entries(REGIONS).map(([k, list]) => [k, list.map(([label, names, codes]) => ({label, re: new RegExp(`(^|[^a-z])(${names.join('|')})([^a-z]|$)`), code: codes.length ? new RegExp(`(^|[^0-9a-z])(${codes.join('|')})([0-9]{3})?([^0-9a-z]|$)`) : null}))]);
    /** les jeux des régions des ancêtres, ceux du lot précédent compris : [{k, label, n}], les plus nombreuses d'abord */
    const avant = C().regionsFor;
    C().regionsFor = persons => {
        const out = avant ? avant(persons).slice() : [];
        for (const [k, list] of RX) {
            if (!C().get(k)) continue; const vus = new Map(); let n = 0;
            for (const p of persons || []) { const L = (p.places || []).map(norm), r = list.find(x => L.some(y => x.re.test(y) || (x.code && x.code.test(y)))); if (r) { n++; vus.set(r.label, (vus.get(r.label) || 0) + 1); } }
            if (n) out.push({k, label: [...vus].sort((a, b) => b[1] - a[1])[0][0], n});
        }
        return out.sort((a, b) => b.n - a.n);
    };
    C().REGIONS = {...(C().REGIONS || {}), ...REGIONS};

    /** pour app-jeu-cartes-regles7b.js (skat, cribbage) et app-jeu-cartes7.js (la table) */
    C().serie7 = {KEYS: ['mus', 'briscola', 'skat', 'cribbage', 'tute'], shuffle, i18n, plur, R, log, nm, sum, pickIn, byId, camp, camps, campName, donneur, dire, silence, gagne, lignes, parJoueur, pasVues, tirage, cap,
        paysDe, francais, enseigne, couleur, role, valeur, marque, carteNom, LANGUE, DECK40, pts, fo, obligees, maitre, fin2, monde, vueLatine};
})();
