/* LCNDA — 🤥 Le tricheur (on l'appelle aussi « le menteur ») : les règles, sans écran (testées dans Node : tests/test-jeux-cousinade.js).
 * Il s'ajoute à la liste des jeux de cartes à plusieurs (app-jeu-cartes-regles.js, LCNDA_CARTES.add) : même création (create), mêmes
 * coups (legal, play, ai, hint, next), même hasard (même graine = même donne), mêmes cartes que les patiences. La table est dans
 * app-jeu-cousinade-tricheur.js (elle sert aussi au jeu « 🤥 Le tricheur » de la liste Jeu).
 *
 * De 3 à 6 joueurs, un jeu de 52 cartes distribué en entier. On joue chacun son tour, dans l'ordre. La valeur à annoncer suit
 * l'ordre As, 2, 3… Roi, puis As de nouveau (st.rank) ; réglage « libre » : le premier d'un tas choisit la valeur, les suivants
 * gardent la même. À son tour, on pose 1 à 4 cartes faces cachées sur le tas en disant « {n} × {valeur} » : on peut mentir.
 * Juste après, n'importe quel autre joueur peut crier « Menteur ! » : on retourne les cartes posées. Une seule n'est pas de la
 * valeur annoncée : le menteur ramasse tout le tas. Elles le sont toutes : celui qui a crié ramasse le tas. Personne ne crie :
 * le joueur suivant continue. Le premier qui n'a plus de cartes (et que personne n'a démasqué) gagne la manche.
 * Réglages (st.opts) : {order: 'suite' | 'libre', manches: 1 | 3}.
 * Une carte : {r, s, i} (r 1..13 de l'As au Roi, s 0..3 ♥ ♦ ♠ ♣).
 * Actions : {t: 'play', cards: [i…] (1 à 4), rank (seulement au début d'un tas, en « libre »)} · {t: 'liar', p} (p crie « Menteur ! »)
 *   · {t: 'pass'} (personne ne crie).
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const C = () => root.LCNDA_CARTES, P = () => root.LCNDA_PATIENCES;
    if (!C() || !P()) return;
    const shuffle = (list, Rr) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Rr() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const I18 = () => (typeof window !== 'undefined' && window.LCNDA_I18N) || null;
    const i18n = (s, v) => { const I = I18(); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    const R = st => P().rng(`${st.seed}:${st.manche}:${st.rs++}`);
    const log = (st, msg) => { st.log.push(msg); if (st.log.length > 80) st.log.shift(); };
    const nm = (st, p) => st.names[p] || i18n('Joueur {n}', {n: String(p + 1)});
    const rn = r => i18n(C().RANK_NAME[r], {ctx: 'carte'});
    /** « 2 × Dame », « 1 × As » */
    /** le nombre de façons de choisir k parmi n (pour les tirages sans remise de l'ordinateur qui doute) */
    const comb = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
    const claimText = (n, r) => i18n('{n} × {rank}', {n: String(n), rank: rn(r)});
    const nextRank = r => (r % 13) + 1;
    const pickIn = (Rr, list) => list[Math.floor(Rr() * list.length)];

    const tricheur = {
        min: 3, max: 6,
        goal: st => (Number(st.opts?.manches) === 3 ? 2 : 1), // manches à gagner
        claimText, nextRank,
        deal(st) {
            if (st.manche === 1) st.total = Array(st.n).fill(0);
            if (!['suite', 'libre'].includes(st.opts?.order)) st.opts = {...(st.opts || {}), order: 'suite'};
            const d = shuffle(C().deck52(), R(st));
            st.hands = Array.from({length: st.n}, () => []);
            const first = (st.manche - 1) % st.n;
            d.forEach((c, j) => st.hands[(first + j) % st.n].push(c));
            st.hands.forEach(h => this.sort(h));
            st.pile = []; st.rank = 1; st.fresh = true; st.last = null; st.reveal = null; st.seen = Array.from({length: st.n}, () => []); // seen : les cartes retournées que chacun a vues
            st.phase = 'play'; st.turn = first; st.out = -1; st.played = 0;
            log(st, i18n('Manche {n} : {name} commence.', {n: String(st.manche), name: nm(st, first)}));
        },
        sort(h) { h.sort((a, b) => a.r - b.r || a.s - b.s); },
        /** la valeur à annoncer maintenant (null : au choix, début d'un tas en « libre ») */
        want(st) { return st.opts.order === 'libre' && st.fresh ? null : st.rank; },
        legal(st) {
            if (st.phase === 'play') return st.hands[st.turn].map(c => ({t: 'play', cards: [c.i]})); // 1 carte ; 2 à 4 cartes : vérifiées par play()
            if (st.phase === 'doute') return [{t: 'pass'}, ...Array.from({length: st.n}, (_, p) => p).filter(p => p !== st.last.p).map(p => ({t: 'liar', p}))];
            return [];
        },
        play(st, a) {
            if (st.phase === 'play') {
                if (a.t !== 'play' || !Array.isArray(a.cards)) return {ok: false, msg: i18n('Pose de 1 à 4 cartes.')};
                const ids = [...new Set(a.cards.map(Number))], h = st.hands[st.turn];
                if (ids.length < 1 || ids.length > 4) return {ok: false, msg: i18n('Pose de 1 à 4 cartes.')};
                const cards = ids.map(i => h.find(c => c.i === i));
                if (cards.some(c => !c)) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
                let r = this.want(st);
                if (r === null) { r = Number(a.rank); if (!(r >= 1 && r <= 13)) return {ok: false, msg: i18n('Choisis la valeur que tu annonces.')}; st.rank = r; }
                const p = st.turn;
                st.hands[p] = h.filter(c => !ids.includes(c.i));
                cards.forEach(c => st.pile.push({c, p}));
                st.last = {p, n: cards.length, rank: r, ids}; st.fresh = false; st.reveal = null; st.played++;
                log(st, i18n('{name} pose {claim}.', {name: nm(st, p), claim: claimText(cards.length, r)}));
                st.phase = 'doute';
                return {ok: true};
            }
            if (st.phase === 'doute') {
                const L = st.last;
                if (a.t === 'pass') {
                    if (!st.hands[L.p].length) return this.win(st, L.p);
                    st.phase = 'play'; st.turn = (L.p + 1) % st.n; st.rank = nextRank(L.rank);
                    if (st.opts.order === 'libre') st.rank = L.rank;
                    return {ok: true};
                }
                if (a.t !== 'liar' || !Number.isInteger(a.p) || a.p < 0 || a.p >= st.n || a.p === L.p) return {ok: false, msg: i18n('Ce coup n’est pas permis.')};
                const shown = st.pile.slice(-L.n).map(x => x.c), lied = shown.some(c => c.r !== L.rank);
                const loser = lied ? L.p : a.p, pile = st.pile.map(x => x.c);
                st.hands[loser].push(...pile); this.sort(st.hands[loser]);
                st.seen.forEach(s => shown.forEach(c => { if (!s.includes(c.i)) s.push(c.i); })); // tout le monde a vu les cartes retournées
                st.reveal = {by: a.p, author: L.p, lied, cards: shown, rank: L.rank, loser, size: pile.length};
                log(st, i18n('{who} : « Menteur ! »', {who: nm(st, a.p)}));
                log(st, lied ? i18n('{name} mentait et ramasse le tas ({n} cartes).', {name: nm(st, L.p), n: String(pile.length)}) : i18n('{name} disait vrai : {who} ramasse le tas ({n} cartes).', {name: nm(st, L.p), who: nm(st, a.p), n: String(pile.length)}));
                st.pile = []; st.fresh = true;
                if (!lied && !st.hands[L.p].length) return this.win(st, L.p);
                st.phase = 'play'; st.turn = (L.p + 1) % st.n; st.rank = nextRank(L.rank);
                return {ok: true, lied};
            }
            return {ok: false, msg: i18n('La manche est finie.')};
        },
        win(st, p) {
            st.out = p; st.total[p]++; st.phase = 'end';
            log(st, i18n('{name} n’a plus de cartes et gagne la manche !', {name: nm(st, p)}));
            if (st.total[p] >= this.goal(st)) { st.over = true; st.winner = p; log(st, i18n('{name} gagne la partie.', {name: nm(st, p)})); }
            return {ok: true, won: p};
        },

        /* ─── l'ordinateur ─── */
        /** jouer : les cartes vraies d'abord ; un mensonge quand il n'en a pas, ou pour se débarrasser d'une carte en plus */
        aiPlay(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p];
            let r = this.want(st), rankChoice;
            if (r === null) { // « libre » : la valeur dont il a le plus de cartes
                const cnt = {}; h.forEach(c => { cnt[c.r] = (cnt[c.r] || 0) + 1; });
                r = Number(Object.entries(cnt).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]); rankChoice = r;
            }
            const good = h.filter(c => c.r === r), bad = h.filter(c => c.r !== r);
            // les cartes à mentir : celles dont la valeur reviendra le plus tard (on en aura besoin le moins vite)
            const later = c => (lvl === 'facile' ? Rr() * 13 : ((c.r - r + 13) % 13) + (st.opts.order === 'libre' ? Rr() * 4 : 0));
            const lies = bad.slice().sort((a, b) => later(b) - later(a));
            let cards = good.slice(0, 4);
            const bold = lvl === 'facile' ? 0.15 : lvl === 'difficile' ? 0.2 : 0.25, pileSmall = st.pile.length <= 4;
            if (!cards.length) {
                const n = lvl !== 'facile' && h.length > 6 && pileSmall && Rr() < 0.35 ? 2 : 1;
                cards = lies.slice(0, n);
            } else if (cards.length < 4 && lies.length && h.length > cards.length + 1 && Rr() < bold * (pileSmall ? 1.5 : 0.7)) {
                cards.push(lies[0]); // une carte de plus, glissée dans le paquet
            }
            if (h.length <= 4 && good.length === h.length) cards = h.slice(); // tout vrai : on finit
            return {t: 'play', cards: cards.map(c => c.i), ...(rankChoice ? {rank: rankChoice} : {})};
        },
        /** douter : chaque ordinateur, dans l'ordre après l'auteur, décide ; le premier qui doute crie → p, sinon -1 */
        aiDoubter(st, Rr, humansFirst = null) {
            const L = st.last; if (!L) return -1;
            for (let k = 1; k < st.n; k++) {
                const p = (L.p + k) % st.n;
                if (humansFirst && humansFirst[p]) continue; // une personne : elle décide elle-même (boutons)
                if (this.doubts(st, p, Rr)) return p;
            }
            return -1;
        },
        /** p doute-t-il de la dernière annonce ? */
        doubts(st, p, Rr) {
            const L = st.last, lvl = st.levels?.[p] || st.level || 'moyen';
            const mine = st.hands[p].filter(c => c.r === L.rank).length;
            if (mine + L.n > 4) return lvl === 'facile' ? Rr() < 0.75 : true; // impossible : il en a trop dans sa main
            const left = st.hands[L.p].length;
            if (lvl === 'facile') return !left ? Rr() < 0.5 : Rr() < 0.12;
            // la chance qu'il mente, sachant ce qu'il annonce : sa main tirée au hasard parmi les cartes que p ne voit pas (sans remise) ;
            // on pose d'habitude toutes ses cartes vraies : « n » vient d'une main qui en a n (vrai), aucune (mensonge pur, 1 ou 2 cartes)
            // ou n − 1 (une carte de plus glissée dans le paquet)
            const N = 52 - st.hands[p].length, K = 4 - mine, D = Math.min(N, left + L.n);
            const exact = x => (x < 0 || x > K ? 0 : comb(K, x) * comb(N - K, D - x) / (comb(N, D) || 1));
            const pure = exact(0) * (L.n === 1 ? 0.75 : L.n === 2 ? 0.25 : 0), pad = L.n > 1 ? exact(L.n - 1) * 0.3 : 0, honest = exact(L.n);
            const lie = pure + pad + honest > 0 ? (pure + pad) / (pure + pad + honest) : 1;
            const cost = st.pile.length; // se tromper fait ramasser le tas ; avoir raison le fait ramasser à l'autre
            let bar = lvl === 'difficile' ? 0.88 : 0.8;
            if (!left) bar = lvl === 'difficile' ? 0.12 : 0.25; // ses dernières cartes : il gagne si personne ne crie
            else if (left <= 2) bar -= 0.15;
            if (cost > 12 && left > 2) bar += 0.1;
            if (lvl === 'moyen') bar += (Rr() - 0.5) * 0.3; // le moyen se trompe un peu
            return lie > bar;
        },
        ai(st, lvl, Rr) {
            if (st.phase === 'play') return this.aiPlay(st, lvl, Rr);
            if (st.phase === 'doute') { const p = this.aiDoubter(st, Rr); return p >= 0 ? {t: 'liar', p} : {t: 'pass'}; }
            return null;
        },
        score: st => st.total.slice(),
    };

    C().add({k: 'tricheur', name: 'Le tricheur', icon: '🤥', E: tricheur, players: [3, 4, 5, 6], def: 4, deck: 52, humans: 6,
        desc: 'Pose tes cartes faces cachées en annonçant leur valeur : tu peux mentir ! Si quelqu’un crie « Menteur ! » et a raison, tu ramasses le tas. Le premier sans carte gagne. De 3 à 6, contre l’ordinateur ou en passant l’écran.',
        rules: ['De 3 à 6 joueurs. Tout le jeu de 52 cartes est distribué, faces cachées.',
            'À ton tour, pose de 1 à 4 cartes faces cachées sur le tas en annonçant leur valeur : la valeur suit l’ordre As, 2, 3… Roi, puis As de nouveau (réglage « libre » : le premier d’un tas choisit la valeur, les suivants gardent la même).',
            'Tu n’as pas la bonne valeur, ou tu veux te débarrasser d’une carte en plus ? Mens ! Personne ne voit tes cartes.',
            'Juste après, n’importe quel autre joueur peut crier « Menteur ! » : on retourne les cartes posées. Une seule n’est pas de la valeur annoncée : le menteur ramasse tout le tas. Elles le sont toutes : celui qui a crié ramasse le tas.',
            'Le premier qui n’a plus de cartes, sans avoir été démasqué, gagne la manche. Partie en une manche, ou en deux manches gagnées sur trois.']});
})();
