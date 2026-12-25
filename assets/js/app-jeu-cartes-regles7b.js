/* LCNDA — 🂡 Jeux de cartes à plusieurs, septième série (suite) : 🇩🇪 le skat et 🪵 le cribbage, sans écran (testés dans Node :
 * tests/test-jeux-cartes7.js). Les outils communs viennent de app-jeu-cartes-regles7.js (LCNDA_CARTES.serie7), la table est dans app-jeu-cartes7.js.
 *  - Skat (Allemagne) : 3 joueurs, 32 cartes, 10 chacun et deux cachées (« le skat »). Des enchères de 18 à 264 ; celui qui va le plus haut joue
 *    seul contre les deux autres. Jeux : une couleur d'atout (grelots 9, cœurs 10, feuilles 11, glands 12), le grand (24, seuls les quatre valets
 *    sont atouts), le null (ne faire aucun pli : 23, 35 à la main, 46 cartes sur table, 59 les deux). Valeur = base × (valets qui se suivent
 *    depuis le plus fort, avec ou sans + 1 pour le jeu + main, schneider, schwarz, annonces, cartes sur table). Il faut 61 points ; perdu : le double.
 *  - Cribbage (Angleterre, Canada) : 2 joueurs, 52 cartes, 6 chacun, deux écartées dans le crib (pour le donneur), une carte retournée. On pose
 *    ses cartes sans dépasser 31, puis on compte : quinze 2, paire 2, suites, couleur, valet de la couleur de la retourne 1. Premier à 121.
 * Une carte : {r, s, i}, r 1 As, 7 à 10, 11 Valet, 12 Dame, 13 Roi ; s 0 cœur (cœurs), 1 carreau (grelots), 2 pique (feuilles), 3 trèfle (glands).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const root = typeof window !== 'undefined' ? window : globalThis;
    const C = () => root.LCNDA_CARTES, S7 = C() && C().serie7;
    if (!S7) return;
    const {shuffle, i18n, plur, R, log, nm, sum, pickIn, byId, donneur, dire, silence, gagne, lignes, parJoueur, pasVues, tirage, carteNom, couleur} = S7;

    /* ═══════════ 🇩🇪 Skat ═══════════ */
    const DECK32 = C().deck32(), GRAND = 4, NUL = 5, RAMSCH = 6;
    const BASE = [10, 9, 11, 12, 24], SP = {1: 11, 10: 10, 13: 4, 12: 3, 11: 2}, VALET = [1, 0, 2, 3];
    const FS = {1: 7, 10: 6, 13: 5, 12: 4, 9: 3, 8: 2, 7: 1}, FN = {1: 8, 13: 7, 12: 6, 11: 5, 10: 4, 9: 3, 8: 2, 7: 1}, NULS = [23, 35, 46, 59];
    const sp = c => SP[c.r] || 0;
    /** la couleur d'une carte dans ce jeu : 4 = atout (les valets, et la couleur choisie) */
    const col = (c, g) => (g !== NUL && (c.r === 11 || c.s === g) ? 4 : c.s);
    const fs = (c, g) => (g === NUL ? FN[c.r] : c.r === 11 ? 10 + VALET[c.s] : FS[c.r]);
    const bat = (a, b, g) => { const x = col(a, g), y = col(b, g); return x === y ? fs(a, g) > fs(b, g) : x === 4; };
    const maitre = (pli, g) => { let m = pli[0]; for (let k = 1; k < pli.length; k++) if (bat(pli[k].c, m.c, g)) m = pli[k]; return m; };
    const permis = (h, pli, g) => { if (!pli.length) return h; const d = col(pli[0].c, g), l = h.filter(c => col(c, g) === d); return l.length ? l : h; };
    /** toutes les valeurs qu'on peut dire aux enchères */
    const ANNONCES = [...new Set([...[9, 10, 11, 12].flatMap(b => Array.from({length: 17}, (_, k) => b * (k + 2))), ...Array.from({length: 10}, (_, k) => 24 * (k + 2)), ...NULS])].sort((a, b) => a - b);
    /** les valets (et les atouts) qui se suivent depuis le plus fort : combien on en a (avec), ou combien il en manque (sans) */
    function matadors(cartes, g) {
        const a = r => cartes.some(c => c.r === 11 && c.s === r), suite = [3, 2, 0, 1].map(a);
        if (g < 4) for (const r of [1, 10, 13, 12, 9, 8, 7]) suite.push(cartes.some(c => c.s === g && c.r === r));
        const avec = suite[0]; let n = 0; while (n < suite.length && suite[n] === avec) n++;
        return {avec, n};
    }
    /** ce que vaut un jeu gagné ; an : 0 rien, 1 schneider annoncé, 2 schwarz annoncé, 3 cartes sur table */
    function valeurJeu(cartes, g, o = {}) {
        if (g === NUL) return {val: NULS[(o.main ? 1 : 0) + (o.an === 3 ? 2 : 0)], mult: 1, mat: null, base: 0};
        const mat = matadors(cartes, g), an = o.an || 0;
        const mult = mat.n + 1 + (o.main ? 1 : 0) + (o.schneider || an >= 1 ? 1 : 0) + (an >= 1 ? 1 : 0) + (o.schwarz || an >= 2 ? 1 : 0) + (an >= 2 ? 1 : 0) + (an === 3 ? 1 : 0);
        return {val: BASE[g] * mult, mult, mat, base: BASE[g]};
    }
    const nomJeu = (st, g) => (g === GRAND ? SENS('Grand', 'grand') : g === NUL ? i18n('Null') : g === RAMSCH ? i18n('Ramsch') : i18n('Atout {suit}', {suit: couleur(st, g)}));

    /** un bon joueur ordinaire de skat : G = {g, decl, reste (atouts pas encore joués)} */
    function pose(h, L, pli, p, G, Rr, bruit) {
        if (L.length === 1) return L[0];
        const g = G.g, m = pli.length ? maitre(pli, g) : null, apres = 2 - pli.length, moi = p === G.decl; let tas = 0, best = L[0], bv = -1e9; for (const x of pli) tas += sp(x.c);
        const ami = q => (G.decl < 0 ? q === p : (q === G.decl) === moi);
        let mien = 0; if (g !== NUL) for (const c of h) if (col(c, g) === 4) mien++;
        for (const c of L) {
            const val = sp(c), at = col(c, g) === 4, f = fs(c, g); let v;
            if (g === NUL) {
                const gagnante = !m || bat(c, m.c, g);
                if (moi) v = !m ? -f * 2 - h.filter(x => x.s === c.s && FN[x.r] < f).length : gagnante ? (apres ? -f * 3 : -200) : f * 2 + (c.s !== m.c.s ? 6 : 0);
                else if (!m) v = -f * 2 + h.filter(x => x.s === c.s).length * .3;
                else { const tete = pli.find(x => x.p === G.decl); v = tete && m.p === G.decl ? (gagnante ? -50 - f : f) : tete ? f : -f * 1.5; }
            } else if (g === RAMSCH || G.decl < 0) {
                if (!m) v = -f * .7 - val - (at ? 5 : 0);
                else if (bat(c, m.c, g)) v = -(tas + val) * (apres ? .55 : 1) - 3 + (apres ? -f * .3 : f * .3);
                else v = val * 1.2 + f * .3;
            } else if (!m) {
                const dehors = G.reste - mien;
                if (moi) v = at ? (dehors > 0 ? (mien >= dehors || f >= 12 ? 9 + f * .5 : 1 + f * .2) - (c.r === 10 || c.r === 1 ? 5 : 0) : -4) : c.r === 1 ? 7 : -val * .8 - f * .2;
                else v = at ? -7 - f * .4 : c.r === 1 ? 6 : c.r === 10 ? -9 : -val * .5 + h.filter(x => col(x, g) === col(c, g)).length * .7 - f * .1;
            } else if (bat(c, m.c, g)) {
                const partenaireApres = apres && !moi && G.decl !== (p + 1) % 3, sur = !apres || partenaireApres ? .98 : at ? Math.min(.96, .5 + f * .035) : c.r === 1 ? .74 : .42;
                v = (tas + val) * (2 * sur - 1) - (at ? 1.5 + (c.r === 11 ? 1.5 + VALET[c.s] * .5 : 0) : 0);
                if (!moi && ami(m.p)) v -= 3; // le partenaire tient déjà le pli
            } else if (ami(m.p) && m.p !== p) {
                const sur = apres ? (G.decl === (p + 1) % 3 ? (col(m.c, g) === 4 ? .7 : m.c.r === 1 ? .62 : .4) : .97) : 1;
                v = (tas + val) * (2 * sur - 1) - (at ? 2.5 : 0) - (c.r === 1 && apres ? 2 : 0);
            } else {
                const secours = apres && !moi && G.decl !== (p + 1) % 3 ? .3 : 0;
                v = (tas + val) * (2 * secours - 1) - (at ? 2 : 0) - f * .1;
            }
            if (bruit) v += (Rr() - .5) * bruit;
            if (v > bv) { bv = v; best = c; }
        }
        return best;
    }
    /** finir la donne dans un monde tiré au sort : rend les points et les plis de chacun (les deux cachées comptées pour le preneur, ou au dernier pli) */
    function finit(h0, pli0, tour, c0, G, talon, faits, plis0) {
        const h = h0.map(x => x.slice()), T = faits ? faits.slice() : [0, 0, 0], N = plis0 ? plis0.slice() : [0, 0, 0], g = {...G}; let pli = pli0.slice(), p = tour, c = c0;
        for (;;) {
            if (!c) c = pose(h[p], permis(h[p], pli, g.g), pli, p, g);
            h[p].splice(h[p].indexOf(c), 1); pli.push({p, c}); if (g.g !== NUL && col(c, g.g) === 4) g.reste--;
            if (pli.length < 3) p = (p + 1) % 3;
            else {
                const w = maitre(pli, g.g).p; for (const x of pli) T[w] += sp(x.c); N[w]++; pli = []; p = w;
                if (g.g === NUL && w === g.decl) return {T, N};
                if (!h[p].length) { T[g.decl >= 0 ? g.decl : w] += sp(talon[0]) + sp(talon[1]); return {T, N}; }
            }
            c = null;
        }
    }
    const reussi = (F, d, g, an) => (g === NUL ? F.N[d] === 0 : F.T[d] >= (an >= 1 ? 90 : 61) && (an < 2 || F.N[d] === 10));
    /** les deux cartes à écarter pour ce jeu : garder les atouts et les as, se défaire d'une couleur, mettre des points à l'abri */
    function ecart(h, g) {
        if (g === NUL) {
            const danger = c => { const l = h.filter(x => x.s === c.s).map(x => FN[x.r]).sort((a, b) => a - b), k = l.indexOf(FN[c.r]); return FN[c.r] - (k * 2 + 1) + (k === l.length - 1 ? .5 : 0); };
            return h.slice().sort((a, b) => danger(b) - danger(a)).slice(0, 2);
        }
        const libres = h.filter(c => col(c, g) !== 4); if (libres.length < 2) return [...libres, ...h.filter(c => col(c, g) === 4).sort((a, b) => fs(a, g) - fs(b, g))].slice(0, 2);
        let best = null, bv = -1e9;
        for (let i = 0; i < libres.length; i++) for (let j = i + 1; j < libres.length; j++) {
            const a = libres[i], b = libres[j], garde = libres.filter(c => c !== a && c !== b); let v = 0;
            for (const c of [a, b]) v += c.r === 1 ? -14 : sp(c) * .9 + (c.r === 10 && !libres.some(x => x.s === c.s && x.r === 1) ? 4 : 0);
            for (let s = 0; s < 4; s++) if (libres.some(c => c.s === s)) { const l = garde.filter(c => c.s === s); if (!l.length) v += 7; else if (l.length === 1 && l[0].r !== 1) v -= l[0].r === 10 ? 8 : 2; }
            if (v > bv) { bv = v; best = [a, b]; }
        }
        return best;
    }
    /** la chance de gagner chaque jeu avec ces cartes : N mondes. talon connu (après l'écart) ou inconnu ; prend : on ramasse les deux cachées */
    function chances(main, p, tete, jeux, N, Rr, {talon, prend, an} = {}) {
        const pool = pasVues(DECK32, [...main, ...(talon || [])]), win = jeux.map(() => 0), pt = jeux.map(() => 0);
        for (let k = 0; k < N; k++) {
            const l = shuffle(pool, Rr), h = [null, null, null]; h[(p + 1) % 3] = l.slice(0, 10); h[(p + 2) % 3] = l.slice(10, 20); const t0 = talon || l.slice(20, 22);
            jeux.forEach((g, j) => {
                let m = main, t = t0; if (prend) { const d = [...main, ...t0]; t = ecart(d, g); m = d.filter(c => !t.includes(c)); }
                const W = h.slice(); W[p] = m; const F = finit(W, [], tete, null, {g, decl: p, reste: g === GRAND ? 4 : 11}, t);
                if (reussi(F, p, g, an || 0)) win[j]++; pt[j] += F.T[p];
            });
        }
        return jeux.map((g, j) => ({g, p: win[j] / N, pts: pt[j] / N}));
    }
    const skat = {
        min: 3, max: 3, pays: 'de', target: st => ([3, 9, 18].includes(st.opts?.target) ? st.opts.target : 9),
        deal(st) {
            const d = shuffle(DECK32.map(c => ({...c})), R(st)); st.dealer = donneur(st); st.hands = [[], [], []]; const t = [];
            // trois cartes, les deux cachées, quatre, puis trois
            for (const [n, cache] of [[3, 2], [4, 0], [3, 0]]) { for (let q = 1; q <= 3; q++) for (let k = 0; k < n; k++) st.hands[(st.dealer + q) % 3].push(d.shift()); for (let k = 0; k < cache; k++) t.push(d.shift()); }
            st.talon = t; st.vuTalon = -1; st.jeu = null; st.decl = -1; st.pris = [[], [], []]; st.plis = [0, 0, 0]; st.sans = [0, 1, 2].map(() => [false, false, false, false, false]); st.trick = []; st.lastTrick = null; st.tricks = 0; st.neuf = [];
            st.marque = st.marque || [0, 0, 0]; st.detail = null; st.lastScore = null; silence(st); this.range(st);
            const v = (st.dealer + 1) % 3, m = (st.dealer + 2) % 3; st.tete = v; st.phase = 'bid'; st.ench = {val: 0, tient: v, demande: m, tour: 0, attend: false}; st.turn = m;
            log(st, i18n('Donne {n} : {a} demande, {b} écoute.', {n: String(st.manche), a: nm(st, m), b: nm(st, v)}));
        },
        range(st) { const g = st.jeu ? st.jeu.g : GRAND; st.hands.forEach(h => h.sort((a, b) => (col(b, g) === 4) - (col(a, g) === 4) || (col(a, g) === 4 ? fs(b, g) - fs(a, g) : [2, 1, 3, 0][b.s] - [2, 1, 3, 0][a.s] || fs(b, g) - fs(a, g)))); },
        legal(st) {
            const p = st.turn, h = st.hands[p], E = st.ench;
            if (st.phase === 'bid') {
                if (E.tour === 2) return [{t: 'bid', v: 18}, {t: 'pass'}];
                return E.attend ? [{t: 'oui'}, {t: 'pass'}] : [...ANNONCES.filter(v => v > E.val).map(v => ({t: 'bid', v})), {t: 'pass'}];
            }
            if (st.phase === 'skat') return [{t: 'prendre'}, {t: 'main'}];
            if (st.phase === 'ecart') return h.slice(0, 1).map(c => ({t: 'discard', cards: [c.i]}));
            if (st.phase === 'jeu') { const main = st.vuTalon < 0; return [0, 1, 2, 3, GRAND].flatMap(g => (main ? [0, 1, 2, 3] : [0]).map(an => ({t: 'jeu', g, an}))).concat([{t: 'jeu', g: NUL, an: 0}, {t: 'jeu', g: NUL, an: 3}]); }
            return st.phase === 'play' ? permis(h, st.trick, st.jeu.g).map(c => ({t: 'play', c: c.i})) : [];
        },
        /** la suite des enchères : l'autre demande, ou quelqu'un a gagné */
        suite(st) {
            const E = st.ench; E.attend = false;
            if (E.tour === 0) { E.tour = 1; E.demande = st.dealer; st.turn = st.dealer; return {ok: true}; }
            if (!E.val && E.tour === 1) { E.tour = 2; st.turn = E.tient; return {ok: true}; } // personne n'a rien dit : le premier peut encore jouer à 18
            if (!E.val) {
                if (st.opts?.variante === 1) { log(st, i18n('Tout le monde passe : on joue le Ramsch, chacun pour soi. Celui qui ramasse le plus de points perd.')); return this.commence(st, {g: RAMSCH, an: 0, main: false}); }
                st.redeal = (st.redeal || 0) + 1; log(st, i18n('Tout le monde passe : on redonne.'));
                if (st.redeal > 3) { st.redeal = 0; st.detail = {vide: true}; st.lastScore = [0, 0, 0]; return this.apres(st); } // quatre fois de suite : la donne compte, pour rien
                this.deal(st); return {ok: true};
            }
            st.decl = E.tient; st.turn = E.tient; st.phase = 'skat'; log(st, i18n('{name} joue seul contre les deux autres (enchère : {n}).', {name: nm(st, st.decl), n: String(E.val)})); return {ok: true};
        },
        commence(st, jeu) {
            st.jeu = jeu; st.phase = 'play'; st.turn = st.tete; st.leader = st.tete; st.trick = []; silence(st); this.range(st);
            if (st.decl >= 0) { st.depart = [...st.hands[st.decl], ...st.talon].map(c => ({...c})); log(st, i18n('{name} annonce : {jeu}.', {name: nm(st, st.decl), jeu: this.nomJeu(st)})); }
            return {ok: true};
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p], E = st.ench;
            if (st.phase === 'bid') {
                if (a.t === 'pass') { dire(st, p, i18n('« Je passe »')); if (E.attend) { E.tient = E.demande; } return this.suite(st); }
                if (a.t === 'oui' && E.attend) { dire(st, p, i18n('« Oui »')); E.attend = false; st.turn = E.demande; return {ok: true}; }
                if (a.t !== 'bid' || E.attend || !ANNONCES.includes(a.v) || a.v <= E.val || (E.tour === 2 && a.v !== 18)) return {ok: false, msg: E.attend ? i18n('Réponds « oui » ou passe.') : i18n('Il faut dire une valeur plus haute, ou passer.')};
                E.val = a.v; dire(st, p, i18n('« {name} »', {name: String(a.v)})); if (E.tour === 2) { E.tour = 3; return this.suite(st); }
                E.attend = true; st.turn = E.tient; return {ok: true};
            }
            if (st.phase === 'skat') {
                if (a.t === 'prendre') { h.push(...st.talon); st.neuf = p === 0 ? st.talon.map(c => c.i) : []; st.talon = []; st.vuTalon = p; st.phase = 'ecart'; this.range(st); log(st, i18n('{name} prend les deux cartes cachées.', {name: nm(st, p)})); return {ok: true}; }
                if (a.t === 'main') { st.phase = 'jeu'; dire(st, p, i18n('« À la main ! »')); log(st, i18n('{name} joue à la main, sans regarder les deux cartes cachées.', {name: nm(st, p)})); return {ok: true}; }
                return {ok: false, msg: i18n('Prends les deux cartes cachées, ou joue à la main.')};
            }
            if (st.phase === 'ecart') {
                const ids = Array.isArray(a.cards) ? [...new Set(a.cards)] : []; if (a.t !== 'discard' || ids.length !== 2 || !ids.every(i => h.some(c => c.i === i))) return {ok: false, msg: i18n('Choisis deux cartes à mettre de côté : leurs points comptent pour toi.')};
                st.talon = h.filter(c => ids.includes(c.i)); st.hands[p] = h.filter(c => !ids.includes(c.i)); st.neuf = []; st.phase = 'jeu'; return {ok: true};
            }
            if (st.phase === 'jeu') { if (a.t !== 'jeu' || !this.legal(st).some(x => x.g === a.g && x.an === a.an)) return {ok: false, msg: i18n('Choisis ton jeu.')}; return this.commence(st, {g: a.g, an: a.an, main: st.vuTalon < 0}); }
            if (st.phase !== 'play' || a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c), g = st.jeu.g; if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!permis(h, st.trick, g).includes(c)) { const d = col(st.trick[0].c, g); return {ok: false, msg: d === 4 ? i18n('Il faut fournir de l’atout : les valets en sont aussi.') : i18n('Il faut fournir : tu as encore des cartes de {suit}.', {suit: couleur(st, d)})}; }
            if (st.trick.length) { const d = col(st.trick[0].c, g); if (col(c, g) !== d) st.sans[p][d] = true; } else silence(st);
            h.splice(h.indexOf(c), 1); st.trick.push({p, c}); if (st.trick.length < 3) { st.turn = (p + 1) % 3; return {ok: true}; }
            const w = maitre(st.trick, g).p, v = sum(st.trick.map(x => sp(x.c))); st.lastTrick = {cards: st.trick.slice(), winner: w, pts: g === NUL ? 0 : v}; st.pris[w].push(...st.trick.map(x => x.c)); st.plis[w]++; st.tricks++; st.trick = []; st.leader = w; st.turn = w;
            log(st, v && g !== NUL ? i18n('{name} ramasse le pli ({points}).', {name: nm(st, w), points: plur(v, 'point', 'points')}) : i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            return !st.hands[w].length || (g === NUL && w === st.decl) ? this.fin(st) : {ok: true};
        },
        fin(st) {
            const g = st.jeu.g, T = st.pris.map(l => sum(l.map(sp))); st.lastScore = [0, 0, 0];
            if (g === RAMSCH) {
                T[st.lastTrick.winner] += sum(st.talon.map(sp)); const tout = st.plis.indexOf(10), top = Math.max(...T), double = st.plis.includes(0) ? 2 : 1;
                if (tout >= 0) st.lastScore[tout] = 120; else T.forEach((v, p) => { if (v === top) st.lastScore[p] = -v * double; });
                st.detail = {ramsch: true, pts: T, double, tout}; T.forEach((v, p) => { if (st.lastScore[p]) log(st, i18n('Ramsch : {name} marque {n}.', {name: nm(st, p), n: String(st.lastScore[p])})); });
            } else {
                const d = st.decl, an = st.jeu.an, base = sum(st.talon.map(sp)) + T[d], ok = reussi({T: [0, 0, 0].map((x, p) => (p === d ? base : 0)), N: st.plis}, d, g, an);
                const V = valeurJeu(st.depart, g, {main: st.jeu.main, an, schneider: base >= 90 || base <= 30, schwarz: st.plis[d] === 10 || st.plis[d] === 0}), dit = st.ench.val; let val = V.val, trop = false;
                if (val < dit) { trop = true; val = g === NUL ? dit : Math.ceil(dit / V.base) * V.base; }
                const gagnee = ok && !trop; st.lastScore[d] = gagnee ? val : -2 * val;
                st.detail = {decl: d, g, an, main: st.jeu.main, pts: base, contre: g === NUL ? 0 : 120 - base, plis: st.plis[d], gagne: gagnee, trop, val, mat: V.mat, mult: V.mult, base: V.base, dit};
                log(st, gagnee ? i18n('{name} gagne son jeu : {n} points.', {name: nm(st, d), n: String(val)}) : trop && ok ? i18n('{name} avait trop annoncé : son jeu vaut moins que son enchère. {n} points perdus.', {name: nm(st, d), n: String(2 * val)}) : i18n('{name} perd son jeu : le double, {n} points perdus.', {name: nm(st, d), n: String(2 * val)}));
            }
            return this.apres(st);
        },
        apres(st) {
            st.lastScore.forEach((v, p) => { st.marque[p] += v; }); st.total = parJoueur(st); st.phase = 'end'; const top = Math.max(...st.marque), n = this.target(st);
            if (st.manche >= n && (st.marque.filter(v => v === top).length === 1 || st.manche >= n + 6)) gagne(st, st.marque.indexOf(top));
            return {ok: true};
        },
        nomJeu(st) { const j = st.jeu, n = nomJeu(st, j.g); return j.an === 3 ? i18n('{jeu}, cartes sur table', {jeu: n}) : j.an === 2 ? i18n('{jeu}, tous les plis annoncés', {jeu: n}) : j.an === 1 ? i18n('{jeu}, 90 points annoncés', {jeu: n}) : j.main ? i18n('{jeu}, à la main', {jeu: n}) : n; },
        /** ce que voit le joueur p : sa main, les plis, les deux cachées s'il les a prises, le jeu du preneur s'il est sur la table */
        vue(st, p) {
            const g = st.jeu ? st.jeu.g : -1, ouvert = st.jeu && st.jeu.an === 3 && st.decl >= 0 && st.decl !== p ? st.decl : -1, talon = st.vuTalon === p ? st.talon.slice() : null, jouees = st.pris.flat();
            const vues = [...st.hands[p], ...st.trick.map(x => x.c), ...jouees, ...(talon || []), ...(ouvert >= 0 ? st.hands[ouvert] : [])];
            return {p, main: st.hands[p].slice(), pli: st.trick.slice(), g, an: st.jeu?.an || 0, decl: st.decl, tete: st.tete, talon, ouvert, vu: ouvert >= 0 ? st.hands[ouvert].slice() : null, nb: st.hands.map(h => h.length), sans: st.sans, inconnues: pasVues(DECK32, vues),
                faits: st.pris.map(l => sum(l.map(sp))), plis: st.plis.slice(), reste: g < 0 || g === NUL ? 0 : DECK32.filter(c => col(c, g) === 4).length - [...jouees, ...st.trick.map(x => x.c)].filter(c => col(c, g) === 4).length, dit: st.ench.val};
        },
        monde(V, Rr) {
            const T = tirage(Rr, V.inconnues, [0, 1, 2].filter(q => q !== V.p && q !== V.ouvert).map(q => ({p: q, n: V.nb[q], ok: c => !V.sans[q][col(c, V.g)]})));
            return {h: [0, 1, 2].map(q => (q === V.p ? V.main : q === V.ouvert ? V.vu : T[q])), talon: V.talon || T.reste.slice(0, 2)};
        },
        /** jusqu'où aller aux enchères : la plus haute valeur d'un jeu qu'on gagne assez souvent */
        jusque(st, V, lvl, Rr) {
            if (lvl === 'facile') { const j = V.main.filter(c => c.r === 11).length, n = Math.max(...[0, 1, 2, 3].map(s => V.main.filter(c => c.r === 11 || c.s === s).length)), as = V.main.filter(c => c.r === 1).length, f = n + as * .8 + j * .5 + (Rr() - .5) * 3; return f > 8.4 ? 24 : f > 7.4 ? 18 : 0; }
            const seuil = lvl === 'difficile' ? .52 : .66, L = chances(V.main, V.p, V.tete, [0, 1, 2, 3, GRAND, NUL], lvl === 'difficile' ? 60 : 24, Rr, {prend: true}); let max = 0;
            for (const x of L) if (x.p >= seuil) { const m = x.g === NUL ? null : matadors(V.main, x.g), v = x.g === NUL ? 23 : BASE[x.g] * (1 + Math.min(m.n, m.avec ? 11 : 3) + (x.pts >= 95 ? 1 : 0)); max = Math.max(max, v); }
            return max;
        },
        ai(st, lvl, Rr) {
            const V = this.vue(st, st.turn), {p} = V, dur = lvl === 'difficile', E = st.ench;
            if (st.phase === 'bid') {
                const max = this.jusque(st, V, lvl, Rr);
                if (E.attend) return max >= E.val ? {t: 'oui'} : {t: 'pass'};
                const v = E.tour === 2 ? 18 : ANNONCES.find(x => x > E.val); return max >= v ? {t: 'bid', v} : {t: 'pass'};
            }
            if (st.phase === 'skat') { // à la main seulement avec un très beau jeu
                if (dur) { const L = chances(V.main, p, V.tete, [0, 1, 2, 3, GRAND], 50, Rr, {}).filter(x => valeurJeu(V.main, x.g, {main: true}).val >= V.dit); if (L.some(x => x.p > .86)) return {t: 'main'}; }
                return {t: 'prendre'};
            }
            if (st.phase === 'ecart') {
                const jeux = [0, 1, 2, 3, GRAND, NUL].filter(g => valeurJeu(V.main, g).val >= V.dit), N = lvl === 'facile' ? 4 : dur ? 40 : 16; let best = null, bv = -1e9;
                for (const g of jeux.length ? jeux : [0, 1, 2, 3, GRAND]) { const t = ecart(V.main, g), reste = V.main.filter(c => !t.includes(c)), x = chances(reste, p, V.tete, [g], N, Rr, {talon: t})[0], val = valeurJeu(V.main, g).val, e = (x.p * 3 - 2) * val + x.pts * .02; if (e > bv) { bv = e; best = t; } }
                return {t: 'discard', cards: best.map(c => c.i)};
            }
            if (st.phase === 'jeu') {
                const main = st.vuTalon < 0, toutes = [...V.main, ...(V.talon || [])], tous = [0, 1, 2, 3, GRAND, NUL], ok = tous.filter(g => valeurJeu(toutes, g, {main}).val >= V.dit), L = chances(V.main, p, V.tete, ok.length ? ok : tous, lvl === 'facile' ? 5 : dur ? 60 : 24, Rr, {talon: V.talon});
                let best = L[0], bv = -1e9; for (const x of L) { const v = (x.p * 3 - 2) * valeurJeu(toutes, x.g, {main}).val + x.pts * .02; if (v > bv) { bv = v; best = x; } }
                return {t: 'jeu', g: best.g, an: main && best.g !== NUL && best.pts > 101 && best.p > .97 ? 1 : 0};
            }
            const L = permis(V.main, V.pli, V.g), G = {g: V.g, decl: V.decl, reste: V.reste};
            if (lvl === 'facile') return {t: 'play', c: (Rr() < .33 ? pickIn(Rr, L) : pose(V.main, L, V.pli, p, G, Rr, 8)).i};
            if (!dur) return {t: 'play', c: pose(V.main, L, V.pli, p, G, Rr, 1.2).i};
            if (L.length === 1) return {t: 'play', c: L[0].i};
            const s = L.map(() => 0), N = V.main.length > 7 ? 44 : 70, moi = p === V.decl;
            for (let k = 0; k < N; k++) {
                const W = this.monde(V, Rr);
                L.forEach((c, j) => {
                    const F = finit(W.h, V.pli, p, c, G, W.talon, V.faits, V.plis);
                    if (V.decl < 0) { const o = Math.max(F.T[(p + 1) % 3], F.T[(p + 2) % 3]); s[j] += (F.T[p] > o ? -1 : 0) - F.T[p] / 100; }
                    else { const g = reussi(F, V.decl, V.g, V.an); s[j] += (g === moi ? 1 : 0) + (V.g === NUL ? 0 : (moi ? 1 : -1) * (F.T[V.decl] / 300 + (F.T[V.decl] >= 90 ? .12 : F.T[V.decl] <= 30 ? -.12 : 0))); }
                });
            }
            let b = 0; for (let j = 1; j < L.length; j++) if (s[j] > s[b]) b = j;
            return {t: 'play', c: L[b].i};
        },
        cardName: carteNom,
        label(st, a) {
            const E = st.ench;
            if (a.t === 'bid') return i18n('Dire {n}', {n: String(a.v)}); if (a.t === 'oui') return i18n('Oui, je tiens {n}', {n: String(E.val)}); if (a.t === 'pass') return SENS('Passer', 'pass');
            if (a.t === 'prendre') return i18n('Prendre les deux cartes cachées'); if (a.t === 'main') return i18n('Jouer à la main, sans les regarder');
            if (a.t === 'discard') return i18n('Mettre de côté : {list}', {list: a.cards.map(i => carteNom(st, DECK32[i])).join(', ')});
            if (a.t === 'jeu') { const n = nomJeu(st, a.g); return a.an === 3 ? i18n('{jeu}, cartes sur table', {jeu: n}) : a.an === 2 ? i18n('{jeu}, tous les plis annoncés', {jeu: n}) : a.an === 1 ? i18n('{jeu}, 90 points annoncés', {jeu: n}) : n; }
            return carteNom(st, byId(st, a.c) || DECK32[a.c]);
        },
        badges(st, p) { const out = []; if (st.decl === p && st.phase !== 'bid') out.push({text: i18n('Joue seul'), kind: 'blue'}); if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'}); return out; },
        scoreRows: lignes, score: st => st.total,
        goal: st => i18n('Donne {n} sur {target}.', {n: String(st.manche), target: String(Math.max(st.manche, skat.target(st)))}),
        endLines(st) {
            const d = st.detail; if (!d) return []; if (d.vide) return [i18n('Quatre fois de suite, tout le monde a passé : personne ne marque.')];
            if (d.ramsch) return [...d.pts.map((v, p) => i18n('{name} : {points}', {name: nm(st, p), points: plur(v, 'point', 'points')})), d.tout >= 0 ? i18n('Tous les plis pour un seul joueur : il gagne 120 points.') : d.double > 1 ? i18n('Un joueur n’a fait aucun pli : la perte est doublée.') : ''].filter(Boolean);
            const out = [d.g === NUL ? (d.plis ? i18n('{name} a dû prendre un pli.', {name: nm(st, d.decl)}) : i18n('{name} n’a pris aucun pli.', {name: nm(st, d.decl)})) : i18n('{name} : {a} points, les deux autres : {b}.', {name: nm(st, d.decl), a: String(d.pts), b: String(d.contre)})];
            if (d.trop) out.push(i18n('Le jeu valait moins que l’enchère ({n}) : il est perdu.', {n: String(d.dit)}));
            else if (d.g !== NUL) out.push(d.mat.avec ? i18n('Valeur : avec {k}, {mult} fois {base} font {n}.', {k: String(d.mat.n), mult: String(d.mult), base: String(d.base), n: String(d.val)}) : i18n('Valeur : sans {k}, {mult} fois {base} font {n}.', {k: String(d.mat.n), mult: String(d.mult), base: String(d.base), n: String(d.val)}));
            out.push(d.gagne ? i18n('Jeu gagné : {n} points de plus.', {n: String(d.val)}) : i18n('Jeu perdu : le double, {n} points de moins.', {n: String(2 * d.val)})); return out;
        },
        /** pour la personne : ce que vaudrait chaque jeu avec sa main (avant de voir les deux cachées) */
        valeurs: (st, p) => [0, 1, 2, 3, GRAND, NUL].map(g => ({g, nom: nomJeu(st, g), ...valeurJeu([...st.hands[p], ...(st.vuTalon === p ? st.talon : [])], g, {main: st.phase === 'jeu' && st.vuTalon < 0})})),
        ANNONCES, matadors, valeurJeu, sp, col, fs, GRAND, NUL, RAMSCH,
    };

    /* ═══════════ 🪵 Cribbage ═══════════ */
    const DECK52 = C().deck52(), v10 = c => (c.r > 10 ? 10 : c.r);
    /** la valeur d'une main (avec la retourne), vite : quinze, paires, suites, couleur, valet */
    function vaut(h, t, crib) {
        const all = t ? [...h, t] : h, n = all.length, cnt = new Array(15).fill(0); let s = 0;
        for (let b = 3; b < 1 << n; b++) { let x = 0; for (let k = 0; k < n; k++) if (b >> k & 1) x += all[k].r > 10 ? 10 : all[k].r; if (x === 15) s += 2; }
        for (const c of all) cnt[c.r]++;
        let len = 0, prod = 1; for (let r = 1; r <= 14; r++) { if (cnt[r]) { s += cnt[r] * (cnt[r] - 1); len++; prod *= cnt[r]; } else { if (len >= 3) s += len * prod; len = 0; prod = 1; } }
        if (h.length > 2 && h.every(c => c.s === h[0].s)) { if (t && t.s === h[0].s) s += n; else if (!crib) s += h.length; }
        if (t) for (const c of h) if (c.r === 11 && c.s === t.s) s++;
        return s;
    }
    /** la même chose, ligne par ligne, pour l'écran : [{k: 'quinze' | 'paire' | 'suite' | 'couleur' | 'valet', v, cartes}] */
    function detaille(h, t, crib) {
        const all = [...h, t], n = all.length, out = [];
        for (let b = 3; b < 1 << n; b++) { const l = all.filter((c, k) => b >> k & 1); if (sum(l.map(v10)) === 15) out.push({k: 'quinze', v: 2, cartes: l}); }
        for (let r = 1; r <= 13; r++) { const l = all.filter(c => c.r === r); if (l.length > 1) out.push({k: 'paire', v: l.length * (l.length - 1), cartes: l}); }
        const g = r => all.filter(c => c.r === r); for (let r = 1; r <= 13; r++) { if (!g(r).length || (r > 1 && g(r - 1).length)) continue; let e = r; while (e < 13 && g(e + 1).length) e++; if (e - r < 2) continue; let l = [[]]; for (let x = r; x <= e; x++) l = l.flatMap(m => g(x).map(c => [...m, c])); l.forEach(m => out.push({k: 'suite', v: m.length, cartes: m})); }
        if (h.every(c => c.s === h[0].s)) { if (t.s === h[0].s) out.push({k: 'couleur', v: n, cartes: all}); else if (!crib) out.push({k: 'couleur', v: h.length, cartes: h.slice()}); }
        h.filter(c => c.r === 11 && c.s === t.s).forEach(c => out.push({k: 'valet', v: 1, cartes: [c]}));
        return out;
    }
    /** les points d'une carte qu'on vient de poser (la dernière de la rangée) */
    function pique(l, compte) {
        const n = l.length; let s = compte === 15 || compte === 31 ? 2 : 0, k = 1; while (k < n && l[n - 1 - k].r === l[n - 1].r) k++; const pair = k * (k - 1); s += pair; let suite = 0;
        for (let m = n; m >= 3; m--) { let a = 99, b = 0, bits = 0, ok = true; for (let j = n - m; j < n; j++) { const r = l[j].r; if (bits >> r & 1) { ok = false; break; } bits |= 1 << r; if (r < a) a = r; if (r > b) b = r; } if (ok && b - a === m - 1) { suite = m; break; } }
        return {v: s + suite, somme: compte === 15 || compte === 31 ? compte : 0, pair, suite};
    }
    /** à qui de poser : {t, rangee, compte, dernier} ; t < 0 quand tout est posé. finit : l'ancienne règle s'arrête au premier « go » */
    function tourner(h, t, rangee, compte, finit) {
        const peut = q => h[q].some(c => v10(c) <= 31 - compte), autre = 1 - t;
        if (peut(autre)) return {t: autre, rangee, compte, un: 0};
        if (peut(t)) return {t, rangee, compte, un: 0, bloque: h[autre].length > 0};
        const un = compte === 31 ? 0 : 1; if (finit) return {t: -1, rangee: [], compte: 0, un, neuf: true};
        return {t: h[autre].length ? autre : h[t].length ? t : -1, rangee: [], compte: 0, un, neuf: true};
    }
    /** la pose des cartes cherchée jusqu'au bout, les deux mains connues (un monde tiré au sort) : mes points moins les siens */
    function cherche(h, t, rangee, compte, finitTot, alpha, beta, racine) {
        let best = -1e9, bc = null;
        for (const c of h[t]) {
            if (compte + v10(c) > 31) continue; const h2 = h[t].filter(x => x !== c), H = t ? [h[0], h2] : [h2, h[1]], l = [...rangee, c], n = compte + v10(c), N = tourner(H, t, l, n, finitTot), g = pique(l, n).v + N.un;
            const v = N.t < 0 ? g : N.t === t ? g + cherche(H, t, N.rangee, N.compte, finitTot, alpha - g, beta - g).v : g - cherche(H, N.t, N.rangee, N.compte, finitTot, g - beta, g - alpha).v;
            if (racine) racine(c, v);
            if (v > best) { best = v; bc = c; if (!racine) { if (v > alpha) alpha = v; if (alpha >= beta) break; } }
        }
        return {v: best, c: bc};
    }
    const cribbage = {
        min: 2, max: 2, pays: 'en', target: st => ([61, 121].includes(st.opts?.target) ? st.opts.target : 121), cinq: st => st.opts?.variante === 5,
        deal(st) {
            const d = shuffle(DECK52.map(c => ({...c})), R(st)), par = this.cinq(st) ? 5 : 6; st.dealer = donneur(st); st.hands = [[], []];
            for (let k = 0; k < par; k++) for (let q = 1; q <= 2; q++) st.hands[(st.dealer + q) % 2].push(d.shift());
            st.stock = d; st.crib = []; st.jetees = [[], []]; st.retourne = null; st.garde = null; st.rangee = []; st.pris = [[]]; st.compte = 0; st.bloque = [0, 0]; st.lastScore = [0, 0]; st.detail = null; st.dernier = null; silence(st);
            const debut = !st.marque; st.marque = st.marque || [0, 0]; st.fiches = st.fiches || [[0, 0], [0, 0]]; st.hands.forEach(h => h.sort((a, b) => a.r - b.r || a.s - b.s)); st.phase = 'crib'; st.turn = 1 - st.dealer;
            log(st, i18n('Donne {n} : {name} donne, et aura le crib.', {n: String(st.manche), name: nm(st, st.dealer)}));
            if (debut && this.cinq(st)) this.ajoute(st, 1 - st.dealer, 3, i18n('Départ de l’ancienne règle'));
        },
        legal(st) {
            const h = st.hands[st.turn];
            if (st.phase === 'crib') return [{t: 'discard', cards: [h[0].i, h[1].i]}];
            return st.phase === 'play' ? h.filter(c => v10(c) <= 31 - st.compte).map(c => ({t: 'play', c: c.i})) : [];
        },
        /** avancer sa fiche sur la planche ; rend vrai si la partie est gagnée */
        ajoute(st, p, v, quoi) {
            if (!v) return false; st.fiches[p] = [st.marque[p], Math.min(this.target(st), st.marque[p] + v)]; st.marque[p] += v; st.lastScore[p] += v; st.total = parJoueur(st);
            log(st, i18n('{quoi} : {points} pour {name}.', {name: nm(st, p), points: plur(v, 'point', 'points'), quoi}));
            if (st.marque[p] < this.target(st)) return false; gagne(st, p); return true;
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'crib') {
                const ids = Array.isArray(a.cards) ? [...new Set(a.cards)] : []; if (a.t !== 'discard' || ids.length !== 2 || !ids.every(i => h.some(c => c.i === i))) return {ok: false, msg: i18n('Choisis deux cartes à mettre dans le crib.')};
                const vont = h.filter(c => ids.includes(c.i)); st.crib.push(...vont); st.jetees[p] = vont.map(c => c.i); st.hands[p] = h.filter(c => !ids.includes(c.i)); dire(st, p, i18n('Deux cartes au crib'));
                if (p !== st.dealer) { st.turn = st.dealer; return {ok: true}; }
                st.retourne = st.stock.shift(); st.garde = st.hands.map(x => x.map(c => ({...c}))); st.phase = 'play'; st.turn = 1 - st.dealer; silence(st); log(st, i18n('La carte retournée : {card}.', {card: carteNom(st, st.retourne)}));
                if (st.retourne.r === 11 && this.ajoute(st, st.dealer, 2, i18n('Valet retourné'))) return {ok: true};
                return {ok: true};
            }
            if (st.phase !== 'play' || a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (st.compte + v10(c) > 31) return {ok: false, msg: i18n('On ne dépasse pas 31 : choisis une carte plus petite.')};
            h.splice(h.indexOf(c), 1); st.compte += v10(c); st.rangee.push({p, c}); const x = pique(st.rangee.map(y => y.c), st.compte); dire(st, p, x.v ? i18n('« {n}, pour {v} »', {n: String(st.compte), v: String(x.v)}) : i18n('« {name} »', {name: String(st.compte)})); st.dit[1 - p] = '';
            const quoi = [x.somme ? i18n('Total de {n}', {n: String(x.somme)}) : '', x.pair === 2 ? i18n('Une paire') : x.pair === 6 ? i18n('Trois cartes pareilles') : x.pair === 12 ? i18n('Quatre cartes pareilles') : '', x.suite ? i18n('Suite de {n} cartes', {n: String(x.suite)}) : ''].filter(Boolean).join(' + ');
            st.dernier = {p, v: x.v, compte: st.compte}; if (this.ajoute(st, p, x.v, quoi)) return {ok: true};
            const N = tourner(st.hands, p, st.rangee, st.compte, this.cinq(st));
            if (N.bloque) { if (31 - st.compte > st.bloque[1 - p]) st.bloque[1 - p] = 31 - st.compte; dire(st, 1 - p, i18n('« Go »')); } // il n'a rien d'assez petit : tout le monde le sait
            if (N.neuf) {
                for (const q of [0, 1]) if (st.hands[q].length && 31 - st.compte > st.bloque[q]) st.bloque[q] = 31 - st.compte;
                st.pris[0].push(...st.rangee.map(y => y.c)); st.anciennes = st.rangee.slice(); st.rangee = []; st.compte = 0; if (N.un && this.ajoute(st, p, 1, i18n('Dernière carte posée'))) return {ok: true};
            }
            if (N.t < 0) return this.compteMains(st); st.turn = N.t; return {ok: true};
        },
        /** on compte : d'abord celui qui n'a pas donné, puis le donneur, puis son crib ; le premier arrivé au but a gagné */
        compteMains(st) {
            const d = st.dealer; st.detail = {mains: []}; st.phase = 'end';
            for (const [p, cartes, crib] of [[1 - d, st.garde[1 - d], false], [d, st.garde[d], false], [d, st.crib, true]]) {
                const L = detaille(cartes, st.retourne, crib), v = sum(L.map(x => x.v)); st.detail.mains.push({p, crib, cartes: cartes.map(c => ({...c})), lignes: L, v});
                if (!v) log(st, this.nomMain(st, {p, crib, v}));
                else if (this.ajoute(st, p, v, crib ? i18n('Le crib') : i18n('La main'))) return {ok: true};
            }
            return {ok: true};
        },
        vue(st, p) {
            const moi = st.jetees[p].map(i => DECK52[i]), jouees = [...st.pris[0], ...st.rangee.map(x => x.c)];
            return {p, main: st.hands[p].slice(), autre: st.hands[1 - p].length, rangee: st.rangee.map(x => x.c), compte: st.compte, donneur: st.dealer === p, cinq: this.cinq(st), bloque: st.bloque[1 - p], inconnues: pasVues(DECK52, [...st.hands[p], ...moi, ...jouees, ...(st.retourne ? [st.retourne] : [])])};
        },
        ai(st, lvl, Rr) {
            const V = this.vue(st, st.turn), dur = lvl === 'difficile';
            if (st.phase === 'crib') {
                const h = V.main; let best = null, bv = -1e9;
                for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) {
                    const garde = h.filter((c, k) => k !== i && k !== j); let v;
                    if (lvl === 'facile') v = vaut(garde, null, false) + Rr() * 9;
                    else {
                        v = 0; const N = dur ? V.inconnues.length : 14; for (let k = 0; k < N; k++) v += vaut(garde, dur ? V.inconnues[k] : pickIn(Rr, V.inconnues), false); v /= N;
                        if (dur) { let s = 0; const M = 70; for (let k = 0; k < M; k++) { const [a, b, t] = tire3(V.inconnues, Rr); s += vaut([h[i], h[j], a, b], t, true); } v += (V.donneur ? 1 : -1) * s / M + garde.filter(c => c.r < 5).length * .12; }
                        else v += (V.donneur ? 1 : -1) * vaut([h[i], h[j]], null, true) * .7 + (Rr() - .5) * .8;
                    }
                    if (v > bv) { bv = v; best = [h[i].i, h[j].i]; }
                }
                return {t: 'discard', cards: best};
            }
            const L = V.main.filter(c => v10(c) <= 31 - V.compte); if (L.length === 1) return {t: 'play', c: L[0].i};
            if (lvl === 'facile' && Rr() < .5) return {t: 'play', c: pickIn(Rr, L).i};
            const ok = V.inconnues.filter(c => v10(c) > V.bloque);
            if (!dur || !V.autre) { // les points tout de suite, moins ce que l'autre pourrait faire juste après
                let best = L[0], bv = -1e9; for (const c of L) { const l = [...V.rangee, c], n = V.compte + v10(c); let r = 0; if (V.autre && lvl !== 'facile') for (const x of ok) if (n + v10(x) <= 31) r += pique([...l, x], n + v10(x)).v; const v = pique(l, n).v - r / Math.max(1, ok.length) + v10(c) * .02 + (Rr() - .5) * .3; if (v > bv) { bv = v; best = c; } }
                return {t: 'play', c: best.i};
            }
            const s = new Map(L.map(c => [c, 0])), N = V.main.length + V.autre >= 8 ? 14 : V.main.length + V.autre >= 6 ? 30 : 60;
            for (let k = 0; k < N; k++) { const autre = shuffle(ok, Rr).slice(0, V.autre), h = V.p ? [autre, V.main] : [V.main, autre]; cherche(h, V.p, V.rangee, V.compte, V.cinq, -1e9, 1e9, (c, v) => { s.set(c, s.get(c) + v); }); }
            return {t: 'play', c: [...s].sort((a, b) => b[1] - a[1])[0][0].i};
        },
        cardName: carteNom,
        label: (st, a) => (a.t === 'discard' ? i18n('Mettre au crib : {list}', {list: a.cards.map(i => carteNom(st, DECK52[i])).join(', ')}) : carteNom(st, byId(st, a.c) || DECK52[a.c])),
        badges: (st, p) => (st.dealer === p ? [{text: i18n('Donne, et a le crib'), kind: 'grey'}] : []),
        scoreRows: lignes, score: st => st.total,
        goal: st => i18n('Donne {n}. Premier à {target} points.', {n: String(st.manche), target: String(cribbage.target(st))}),
        LIGNES: {quinze: 'Quinze', paire: 'Paire', suite: SENS('Suite', 'run'), couleur: 'Même couleur', valet: 'Valet de la bonne couleur'},
        endLines(st) {
            const d = st.detail; if (!d) return [];
            return d.mains.map(m => this.nomMain(st, m));
        },
        /** « Ta main : 8 points », « Le crib d’Ouest ne vaut rien » */
        nomMain(st, m) {
            const V = {name: nm(st, m.p), points: plur(m.v, 'point', 'points')}, moi = m.p === 0;
            if (!m.v) return moi ? (m.crib ? i18n('Ton crib ne vaut rien') : i18n('Ta main ne vaut rien')) : m.crib ? i18n('Le crib de {name} ne vaut rien', V) : i18n('La main de {name} ne vaut rien', V);
            return moi ? (m.crib ? i18n('Ton crib : {points}', V) : i18n('Ta main : {points}', V)) : m.crib ? i18n('Le crib de {name} : {points}', V) : i18n('La main de {name} : {points}', V);
        },
        vaut, detaille, pique, v10,
    };
    /** trois cartes différentes au hasard */
    function tire3(pool, Rr) { const n = pool.length, a = Math.floor(Rr() * n); let b = Math.floor(Rr() * (n - 1)); if (b >= a) b++; let c; do c = Math.floor(Rr() * n); while (c === a || c === b); return [pool[a], pool[b], pool[c]]; }

    C().add({k: 'skat', name: 'Skat', icon: '🇩🇪', E: skat, players: [3], def: 3, deck: 32, tarotFaces: true, region: true,
        desc: 'Le grand jeu de cartes de l’Allemagne : des enchères, deux cartes cachées, et un joueur seul contre les deux autres. Les quatre valets sont les plus forts atouts.',
        rules: ['32 cartes allemandes : cœurs, grelots, feuilles et glands ; As, 10, Roi, Dame, Valet, 9, 8 et 7. Trois joueurs, dix cartes chacun, et deux cachées au milieu.',
            'Les enchères : un joueur dit une valeur (18, 20, 22…), celui qui écoute dit « oui » ou passe. Le dernier qui reste joue seul contre les deux autres.',
            'Il prend les deux cartes cachées et en met deux de côté (leurs points sont pour lui), ou il joue « à la main » sans les regarder, pour un jeu qui vaut plus.',
            'Puis il choisit son jeu. Une couleur : ses cartes et les quatre valets sont atouts. Le grand : seuls les quatre valets sont atouts. Le null : pas d’atout, et il ne doit prendre aucun pli.',
            'Les valets sont les plus forts atouts, dans l’ordre glands, feuilles, cœurs, grelots. Puis l’As, le 10, le Roi, la Dame, le 9, le 8, le 7. Au null, l’ordre est As, Roi, Dame, Valet, 10, 9, 8, 7.',
            'Il faut fournir la couleur demandée (les valets sont de la couleur d’atout). Sinon, on joue ce qu’on veut.',
            'Les points : As 11, 10 dix, Roi 4, Dame 3, Valet 2. En tout 120 : le joueur seul doit en faire 61.',
            'Ce que vaut le jeu : la base (grelots 9, cœurs 10, feuilles 11, glands 12, grand 24) fois un nombre. Ce nombre : les valets qui se suivent depuis le valet de glands, que tu les aies tous (« avec ») ou qu’ils te manquent (« sans »), plus 1 pour le jeu, plus 1 à la main, plus 1 si l’autre camp a 30 points ou moins, plus 1 s’il n’a aucun pli. Une annonce tenue ajoute 1. Le null vaut 23, 35 à la main, 46 cartes sur table, 59 les deux.',
            'Gagné : on marque cette valeur. Perdu, ou plus petit que l’enchère : on perd le double.',
            'Tout le monde passe : on redonne. Ou bien, comme à la maison, on joue le Ramsch : chacun pour soi, et celui qui ramasse le plus de points les perd.']});
    C().add({k: 'cribbage', name: 'Cribbage', icon: '🪵', E: cribbage, players: [2], def: 2, deck: 52, region: true,
        desc: 'Le jeu à deux des Anglais et des Canadiens, avec sa planche à trous : fais des totaux de 15, des paires et des suites, et arrive le premier à 121.',
        rules: ['52 cartes, à deux. L’As vaut 1, les figures valent 10. On marque ses points en avançant son pion sur la planche à trous : le grand rond montre où tu es, le petit où tu étais.',
            'Six cartes chacun : on en met deux de côté, cachées. Ces quatre cartes forment le crib, qui comptera pour le donneur. Puis on retourne une carte de la pioche : si c’est un valet, le donneur marque 2.',
            'On pose ses cartes chacun son tour en disant le total, sans dépasser 31. Total de 15 ou de 31 : 2 points. Une paire : 2, trois pareilles : 6, quatre : 12. Une suite de trois cartes ou plus, même dans le désordre : un point par carte.',
            'Celui qui ne peut plus poser dit « go ». Quand plus personne ne peut, le dernier qui a posé marque 1 point, et on repart de zéro.',
            'Ensuite on compte sa main avec la carte retournée : chaque total de 15 vaut 2, chaque paire 2, chaque suite un point par carte. Quatre cartes de même couleur : 4, ou 5 avec la carte retournée. Le valet de la même couleur que la carte retournée : 1.',
            'On compte dans l’ordre : celui qui n’a pas donné, puis le donneur, puis le crib du donneur. Dans le crib, il faut les cinq cartes de même couleur.',
            'Premier à 121 points (ou 61) : la partie s’arrête aussitôt, même au milieu du compte. Le donneur change à chaque donne.',
            'L’ancienne règle anglaise se joue avec cinq cartes : on en garde trois, on s’arrête au premier « go », et celui qui ne donne pas en premier reçoit 3 points au départ.']});
})();
