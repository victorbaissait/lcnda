/* LCNDA — 🂡 Jeux de cartes à plusieurs, suite : Nain jaune, Bataille corse, Pouilleux (mistigri). Les règles, sans écran
 * (testées dans Node : tests/test-jeux-cartes2.js). Ils s'ajoutent à la liste de app-jeu-cartes-regles.js (LCNDA_CARTES.add) :
 * même création (create), mêmes coups (legal, play, ai, hint, next), même hasard (même graine = même donne).
 * La table qui les montre est dans app-jeu-cartes2.js.
 *
 * Une carte : {r, s, i} (r 1..13 de l'As au Roi, s 0..3 ♥ ♦ ♠ ♣) ; Pouilleux aux portraits : s 6 (une personne, r = son numéro), s 7 (le pouilleux).
 * Réglages de la partie (st.opts) : Nain jaune {jetons, manches} · Pouilleux {variant: 'pouilleux'|'mistigri', manches, people: [...]}.
 * Actions : Nain jaune {t: 'play', c} · {t: 'pass'} — Bataille corse {t: 'flip'} · {t: 'take'} · {t: 'slap', p} (n'importe qui, à tout moment)
 *   — Pouilleux {t: 'draw', j} (la j-ième carte du voisin) · {t: 'shuffle', p} (mélanger sa main, sans perdre son tour).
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
    const pickIn = (Rr, list) => list[Math.floor(Rr() * list.length)];
    const rk = r => i18n(C().RANK_NAME[r], {ctx: 'carte'});
    const cn = c => C().cardName(c);
    const sum = l => l.reduce((a, b) => a + b, 0);

    /* ═══════════ 1. 🟡 Nain jaune ═══════════
     * Le plateau : 5 cases, chacune pour une carte (10♦, V♣, D♠, R♥ et le 7♦, le « nain jaune ») ; avant chaque donne, chacun mise 1, 2, 3, 4 et 5 jetons.
     * On pose des suites montantes (As, 2, 3… Roi), sans tenir compte des couleurs ; qui pose une carte du plateau ramasse sa case. */
    const NJ = [{r: 10, s: 1}, {r: 11, s: 3}, {r: 12, s: 2}, {r: 13, s: 0}, {r: 7, s: 1}];
    const njIdx = c => NJ.findIndex(x => x.r === c.r && x.s === c.s);
    const njVal = c => (c.r >= 11 ? 10 : c.r);
    const NJ_TALON = {3: 7, 4: 4, 5: 7, 6: 4, 7: 3, 8: 4};
    const nain = {
        min: 3, max: 8,
        alive: st => Array.from({length: st.n}, (_, p) => p).filter(p => !st.outP[p]),
        nextAlive(st, p) { for (let k = 1; k <= st.n; k++) { const q = (p + k) % st.n; if (!st.outP[q]) return q; } return p; },
        deal(st) {
            const o = st.opts || {};
            if (st.manche === 1) {
                st.total = Array(st.n).fill([30, 50, 100, 200].includes(Number(o.jetons)) ? Number(o.jetons) : 50);
                st.board = [0, 0, 0, 0, 0]; st.manches = [3, 5, 10].includes(Number(o.manches)) ? Number(o.manches) : 5;
                st.outP = Array(st.n).fill(false); st.dealer = st.n - 1;
            }
            // qui ne peut plus miser ses 15 jetons quitte la table (ses jetons restent avec lui)
            st.total.forEach((v, p) => { if (v < 15) st.outP[p] = true; });
            const alive = this.alive(st);
            st.hands = Array.from({length: st.n}, () => []); st.seq = []; st.lastScore = null; st.opera = -1;
            if (alive.length < 3) return this.finish(st, i18n('Il faut au moins trois joueurs avec 15 jetons pour miser : la partie s’arrête.'));
            st.start = st.total.slice();
            alive.forEach(p => { NJ.forEach((x, k) => { st.board[k] += k + 1; st.total[p] -= k + 1; }); });
            st.dealer = this.nextAlive(st, st.dealer);
            const d = shuffle(C().deck52(), R(st)), per = (52 - NJ_TALON[alive.length]) / alive.length;
            const order = []; for (let k = 1; k <= alive.length; k++) order.push(alive[(alive.indexOf(st.dealer) + k) % alive.length]);
            for (let k = 0; k < per; k++) order.forEach(p => st.hands[p].push(d.shift()));
            st.talon = d; st.need = 0; st.turn = order[0]; st.last = order[0]; st.phase = 'play';
            log(st, i18n('Donne {n} : chacun mise 15 jetons sur le plateau ({k} cartes chacun, {t} au talon).', {n: String(st.manche), k: String(per), t: String(st.talon.length)}));
            // 🎭 Grand opéra : les cinq cartes du plateau dans une seule main
            const op = alive.find(p => NJ.every(x => st.hands[p].some(c => c.r === x.r && c.s === x.s)));
            if (op != null) {
                const got = sum(st.board); st.total[op] += got; st.board = [0, 0, 0, 0, 0]; st.opera = op;
                log(st, i18n('🎭 Grand opéra ! {name} a les cinq cartes du plateau et ramasse tout ({n} jetons).', {name: nm(st, op), n: String(got)}));
                return this.endManche(st, op, true);
            }
        },
        legal(st) {
            if (st.phase !== 'play') return [];
            const h = st.hands[st.turn];
            if (!st.need) return h.map(c => ({t: 'play', c: c.i}));
            const ok = h.filter(c => c.r === st.need).map(c => ({t: 'play', c: c.i}));
            return ok.length ? ok : [{t: 'pass'}];
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (a.t === 'pass') {
                if (!st.need || h.some(c => c.r === st.need)) return {ok: false, msg: st.need ? i18n('Tu as un {rank} : il faut le poser.', {rank: rk(st.need)}) : i18n('Commence une suite : pose la carte de ton choix.')};
                const need = st.need, q = this.nextAlive(st, p);
                log(st, i18n('{name} : sans {rank}.', {name: nm(st, p), rank: rk(need)}));
                if (q === st.last) { st.need = 0; st.turn = st.last; log(st, i18n('Personne n’a de {rank} : {name} repart.', {rank: rk(need), name: nm(st, st.last)})); }
                else st.turn = q;
                return {ok: true};
            }
            if (a.t !== 'play') return {ok: false};
            const j = h.findIndex(c => c.i === a.c); if (j < 0) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            const c = h[j];
            if (st.need && c.r !== st.need) return {ok: false, msg: i18n('Il faut poser un {rank} (ou passer si tu n’en as pas).', {rank: rk(st.need)})};
            h.splice(j, 1);
            if (!st.need) st.seq = [];
            st.seq.push({p, c}); st.last = p;
            const k = njIdx(c);
            if (k >= 0 && st.board[k]) { const got = st.board[k]; st.total[p] += got; st.board[k] = 0; log(st, i18n('{name} pose {card} et ramasse {n} jetons !', {name: nm(st, p), card: cn(c), n: String(got)})); }
            else log(st, i18n('{name} pose {card}.', {name: nm(st, p), card: cn(c)}));
            if (!h.length) return this.endManche(st, p);
            if (c.r === 13) { st.need = 0; log(st, i18n('Le Roi ferme la suite : {name} repart.', {name: nm(st, p)})); }
            else st.need = c.r + 1;
            return {ok: true};
        },
        endManche(st, w, opera = false) {
            const pay = Array(st.n).fill(0);
            if (!opera) {
                this.alive(st).forEach(p => {
                    if (p === w) return;
                    // les cartes restées en main : leur valeur au gagnant (As 1, figures 10) ; une carte du plateau gardée : sa mise de plus dans sa case
                    let due = Math.min(st.total[p], sum(st.hands[p].map(njVal)));
                    st.total[p] -= due; st.total[w] += due; pay[p] -= due; pay[w] += due;
                    st.hands[p].forEach(c => { const k = njIdx(c); if (k < 0) return; const f = Math.min(st.total[p], k + 1); st.total[p] -= f; st.board[k] += f; });
                });
                log(st, i18n('{name} n’a plus de cartes : chacun lui paie la valeur de ses cartes ({n} jetons en tout).', {name: nm(st, w), n: String(pay[w])}));
            }
            st.lastScore = st.total.map((v, p) => v - st.start[p]); st.winManche = w; st.phase = 'end';
            const can = st.total.filter((v, p) => v >= 15 && !st.outP[p]).length;
            if (st.manche >= st.manches || can < 3) return this.finish(st, can < 3 ? i18n('Il faut au moins trois joueurs avec 15 jetons pour miser : la partie s’arrête.') : '');
            return {ok: true};
        },
        finish(st, why) {
            const best = Math.max(...st.total); st.winner = st.total.indexOf(best); st.over = true; st.phase = 'over';
            if (why) log(st, why);
            log(st, i18n('{name} a le plus de jetons ({n}) : gagné !', {name: nm(st, st.winner), n: String(best)}));
            return {ok: true};
        },
        /** une suite qu'on peut poser d'affilée à partir de la carte c (on garde la main tant qu'on a la suivante) */
        run(h, c) { let r = c.r, n = 1, hon = njIdx(c) >= 0 ? 1 : 0; const have = new Set(h.map(x => x.r)); while (r < 13 && have.has(r + 1)) { r++; n++; hon += h.filter(x => x.r === r && njIdx(x) >= 0).length; } return {n, hon, king: r === 13}; },
        ai(st, lvl, Rr) {
            const L = this.legal(st); if (L.length === 1) return L[0];
            const h = st.hands[st.turn], cards = L.map(a => h.find(c => c.i === a.c));
            if (st.need) { // même valeur, couleur au choix : la carte du plateau d'abord (sa case), puis n'importe laquelle
                const hon = cards.find(c => njIdx(c) >= 0 && st.board[njIdx(c)] > 0);
                return {t: 'play', c: (lvl === 'facile' && Rr() < 0.5 ? pickIn(Rr, cards) : hon || cards[0]).i};
            }
            if (lvl === 'facile') return {t: 'play', c: pickIn(Rr, cards).i};
            const sc = c => { const x = this.run(h, c); return lvl === 'difficile'
                ? x.n * 3 + x.hon * 6 + (x.king ? 5 : 0) + njVal(c) * 0.15 + (njIdx(c) >= 0 ? st.board[njIdx(c)] * 0.4 : 0) - c.r * 0.2
                : x.n * 2 + x.hon * 2 - c.r * 0.3; };
            return {t: 'play', c: cards.slice().sort((a, b) => sc(b) - sc(a))[0].i};
        },
        score: st => st.total.slice(),
    };

    /* ═══════════ 2. ✋ Bataille corse ═══════════
     * Chacun pose à son tour la carte du dessus de son tas. Une figure ou un As : le suivant doit « payer » (As 4 cartes, Roi 3, Dame 2, Valet 1) ;
     * s'il ne tombe pas sur une figure, celui qui l'a posée ramasse le tas. On tape sur le tas (n'importe qui, n'importe quand) sur un doublet
     * (deux cartes de même valeur l'une sur l'autre) ou un sandwich (même valeur, une carte entre les deux) : le premier qui tape ramasse. */
    const PAY = {1: 4, 13: 3, 12: 2, 11: 1};
    const corse = {
        min: 2, max: 4,
        deal(st) {
            const d = shuffle(C().deck52(), R(st)); st.hands = Array.from({length: st.n}, () => []);
            d.forEach((c, j) => st.hands[j % st.n].push(c));
            st.pile = []; st.owe = 0; st.claimer = -1; st.turn = 0; st.phase = 'play'; st.flips = 0; st.cap = 5000; st.ver = 0; st.lastSlap = null; st.taken = null;
        },
        slapKind(st) { const p = st.pile, n = p.length; if (n >= 2 && p[n - 1].r === p[n - 2].r) return 'doublet'; if (n >= 3 && p[n - 1].r === p[n - 3].r) return 'sandwich'; return ''; },
        nextActive(st, p) { for (let k = 1; k < st.n; k++) { const q = (p + k) % st.n; if (st.hands[q].length) return q; } return -1; },
        legal(st) { if (st.phase !== 'play') return []; return st.claimer >= 0 && st.owe === 0 ? [{t: 'take'}] : [{t: 'flip'}]; },
        play(st, a) {
            if (a.t === 'slap') return this.slap(st, Number(a.p));
            const p = st.turn;
            if (a.t === 'take') {
                if (!(st.claimer >= 0 && st.owe === 0)) return {ok: false, msg: i18n('Il n’y a rien à ramasser.')};
                const w = st.claimer, n = st.pile.length; st.hands[w].push(...st.pile); st.pile = []; st.claimer = -1; st.owe = 0; st.turn = w; st.ver++;
                st.taken = {p: w, n, why: 'pay'}; log(st, i18n('{name} ramasse le tas ({n} cartes).', {name: nm(st, w), n: String(n)}));
                return this.check(st);
            }
            if (a.t !== 'flip') return {ok: false};
            if (st.claimer >= 0 && st.owe === 0) return {ok: false, msg: i18n('{name} doit d’abord ramasser le tas.', {name: nm(st, st.claimer)})};
            const c = st.hands[p].shift(); if (!c) return {ok: false, msg: i18n('Plus de cartes.')};
            st.pile.push(c); st.flips++; st.ver++; st.taken = null; st.lastSlap = null;
            if (PAY[c.r]) {
                st.claimer = p; st.owe = PAY[c.r];
                const q = this.nextActive(st, p);
                if (q < 0) { st.owe = 0; return this.check(st); }
                st.turn = q; log(st, i18n('{name} pose {card} : {next} doit payer {n}.', {name: nm(st, p), card: cn(c), next: nm(st, q), n: String(st.owe)}));
            } else if (st.claimer >= 0) {
                st.owe--;
                if (st.owe === 0) st.turn = st.claimer;
                else if (!st.hands[p].length) { st.owe = 0; st.turn = st.claimer; }
            } else {
                const q = this.nextActive(st, p); if (q >= 0) st.turn = q;
            }
            return this.check(st);
        },
        slap(st, p) {
            if (st.phase !== 'play' || !(p >= 0 && p < st.n)) return {ok: false};
            if (!st.hands[p].length) return {ok: false, msg: i18n('Sans cartes, on ne peut plus taper.')};
            const kind = this.slapKind(st);
            if (kind) {
                const n = st.pile.length; st.hands[p].push(...st.pile); st.pile = []; st.claimer = -1; st.owe = 0; st.turn = p; st.ver++;
                st.lastSlap = {p, ok: true, kind, n}; st.taken = {p, n, why: kind};
                log(st, i18n(kind === 'doublet' ? '✋ Doublet ! {name} tape le premier et ramasse {n} cartes.' : '✋ Sandwich ! {name} tape le premier et ramasse {n} cartes.', {name: nm(st, p), n: String(n)}));
                return {...this.check(st), slapped: true};
            }
            // taper pour rien : une carte de pénalité, glissée sous le tas
            st.pile.unshift(st.hands[p].shift());
            st.lastSlap = {p, ok: false}; st.ver++;
            log(st, i18n('{name} tape pour rien : une carte de pénalité sous le tas.', {name: nm(st, p)}));
            if (!st.hands[st.turn].length && !(st.claimer === st.turn && st.owe === 0)) {
                if (st.claimer >= 0 && st.owe > 0 && st.claimer !== st.turn) { st.owe = 0; st.turn = st.claimer; } else { const q = this.nextActive(st, st.turn); if (q >= 0) st.turn = q; }
            }
            return {...this.check(st), slapped: false};
        },
        check(st) {
            const alive = st.hands.map((h, p) => p).filter(p => st.hands[p].length);
            if (alive.length > 1 && st.flips < st.cap) return {ok: true};
            let w = alive.length === 1 ? alive[0] : st.hands.map((h, p) => [h.length, p]).sort((x, y) => y[0] - x[0])[0][1];
            if (!alive.length) w = st.claimer >= 0 ? st.claimer : st.turn;
            st.hands[w].push(...st.pile); st.pile = []; st.claimer = -1; st.owe = 0;
            st.winner = w; st.over = true; st.phase = 'over'; st.total = st.hands.map(h => h.length);
            log(st, st.flips >= st.cap && alive.length > 1 ? i18n('Après {n} cartes posées, {name} a le plus de cartes : gagné !', {n: String(st.cap), name: nm(st, w)}) : i18n('{name} a toutes les cartes : gagné !', {name: nm(st, w)}));
            return {ok: true};
        },
        /** l'ordinateur tape-t-il ? (dans la table : après son temps de réaction ; ici, pour les parties sans écran) */
        aiSlaps(st, p, lvl, Rr) { const k = this.slapKind(st); if (!k || !st.hands[p].length) return false; return Rr() < ({facile: 0.6, moyen: 0.85, difficile: 1}[lvl] ?? 0.85); },
        /** le temps de réaction de l'ordinateur selon son niveau (base : le réglage de la partie, en ms) */
        reaction: (base, lvl, Rr) => Math.round(base * ({facile: 1.5, moyen: 1, difficile: 0.7}[lvl] ?? 1) * (0.8 + Rr() * 0.5)),
        ai: st => corse.legal(st)[0],
        score: st => st.hands.map(h => h.length),
    };

    /* ═══════════ 3. 🐛 Pouilleux (mistigri) ═══════════
     * On jette ses paires ; à son tour, on tire une carte, sans la voir, dans la main de son voisin. Qui finit avec le pouilleux (le valet de pique,
     * ou la carte du pouilleux dans le jeu aux portraits) a perdu la manche. */
    const pou = {
        min: 2, max: 6,
        variant: st => (['pouilleux', 'mistigri'].includes(st.opts?.variant) ? st.opts.variant : 'pouilleux'),
        people: st => (Array.isArray(st.opts?.people) && st.opts.people.length >= 6 ? st.opts.people : null),
        isPou: (st, c) => (pou.people(st) ? c.s === 7 : c.r === 11 && c.s === 2),
        key(st, c) {
            if (this.isPou(st, c)) return 'pou';
            if (this.people(st)) return 'p' + c.r;
            return this.variant(st) === 'mistigri' ? `${c.r}${c.s < 2 ? 'R' : 'N'}` : String(c.r);
        },
        deck(st) {
            const pp = this.people(st);
            if (pp) { const d = []; pp.forEach((x, k) => { d.push({r: k + 1, s: 6, i: d.length}); d.push({r: k + 1, s: 6, i: d.length}); }); d.push({r: 0, s: 7, i: d.length}); return d; }
            if (this.variant(st) === 'mistigri') return C().deck32().filter(c => !(c.r === 11 && c.s === 3)); // le valet de trèfle part : le valet de pique reste seul
            return C().deck52().filter(c => !(c.r === 11 && c.s !== 2)); // les trois autres valets partent
        },
        deal(st) {
            if (st.manche === 1) { st.manches = [1, 3, 5].includes(Number(st.opts?.manches)) ? Number(st.opts.manches) : 3; st.total = Array(st.n).fill(0); st.dealer = st.n - 1; }
            st.dealer = (st.dealer + 1) % st.n;
            const d = shuffle(this.deck(st), R(st)); st.hands = Array.from({length: st.n}, () => []);
            d.forEach((c, j) => st.hands[(st.dealer + 1 + j) % st.n].push(c));
            st.pairs = Array(st.n).fill(0); st.lastPair = null; st.lastDraw = null; st.known = null; st.outOrder = []; st.loser = -1;
            st.hands.forEach((h, p) => { this.dropPairs(st, p); });
            st.hands.forEach((h, p) => { if (!h.length) st.outOrder.push(p); });
            st.phase = 'play'; st.turn = (st.dealer + 1) % st.n;
            if (!st.hands[st.turn].length) st.turn = this.nextActive(st, st.turn);
            log(st, i18n('Manche {n} : chacun jette ses paires.', {n: String(st.manche)}));
            this.check(st);
        },
        dropPairs(st, p) {
            const h = st.hands[p], seen = new Map(), out = [];
            h.forEach(c => { const k = this.key(st, c); if (k === 'pou') { out.push(c); return; } if (seen.has(k)) { out.splice(out.indexOf(seen.get(k)), 1); seen.delete(k); st.pairs[p]++; } else { seen.set(k, c); out.push(c); } });
            st.hands[p] = out;
        },
        nextActive(st, p) { for (let k = 1; k < st.n; k++) { const q = (p + k) % st.n; if (st.hands[q].length) return q; } return -1; },
        src(st) { return this.nextActive(st, st.turn); },
        legal(st) { if (st.phase !== 'play') return []; const s = this.src(st); if (s < 0) return []; return st.hands[s].map((c, j) => ({t: 'draw', j})); },
        play(st, a) {
            if (a.t === 'shuffle') { const q = a.p ?? 0; if (!st.hands[q]) return {ok: false}; st.hands[q] = shuffle(st.hands[q], R(st)); if (st.known && st.known.holder === q) st.known = null; return {ok: true, quiet: true}; }
            if (a.t !== 'draw' || st.phase !== 'play') return {ok: false};
            const p = st.turn, s = this.src(st); if (s < 0) return {ok: false};
            const j = Number(a.j); if (!(j >= 0 && j < st.hands[s].length)) return {ok: false, msg: i18n('Choisis une des cartes de ton voisin.')};
            const c = st.hands[s].splice(j, 1)[0], h = st.hands[p], k = this.key(st, c);
            const m = k === 'pou' ? -1 : h.findIndex(x => this.key(st, x) === k);
            st.lastDraw = {p, from: s, c, pair: m >= 0};
            if (m >= 0) { const twin = h.splice(m, 1)[0]; st.pairs[p]++; st.lastPair = {p, cards: [c, twin]}; log(st, i18n('{name} tire une carte chez {from} : une paire !', {name: nm(st, p), from: nm(st, s)})); }
            else { h.push(c); log(st, i18n('{name} tire une carte chez {from}.', {name: nm(st, p), from: nm(st, s)})); }
            // on retient qui vient de prendre le pouilleux et chez qui (le niveau difficile s'en souvient) ; l'ordinateur range sa main au hasard
            // (la personne, joueur 0, garde sa main dans son ordre : le bouton « Mélanger » la brouille)
            if (st.known && st.known.i === c.i) st.known = null;
            if (k === 'pou') st.known = {holder: p, i: c.i, by: s};
            if (p !== 0 && h.length > 1) { st.hands[p] = shuffle(h, R(st)); if (st.known && st.known.holder === p) st.known = null; }
            [s, p].forEach(q => { if (!st.hands[q].length && !st.outOrder.includes(q)) { st.outOrder.push(q); log(st, i18n('{name} n’a plus de cartes : sorti !', {name: nm(st, q)})); } });
            if (this.check(st)) return {ok: true};
            const q = this.nextActive(st, p); st.turn = st.hands[p].length ? (q < 0 ? p : q) : q;
            return {ok: true};
        },
        /** plus qu'un joueur avec des cartes : il a le pouilleux, la manche est finie */
        check(st) {
            const left = st.hands.map((h, p) => p).filter(p => st.hands[p].length);
            if (left.length > 1) return false;
            const l = left.length ? left[0] : -1; st.loser = l; st.lastScore = Array(st.n).fill(0);
            if (l >= 0) { st.total[l]++; st.lastScore[l] = 1; log(st, i18n('{name} garde le pouilleux : perdu pour cette manche !', {name: nm(st, l)})); }
            st.phase = 'end';
            if (st.manche >= st.manches) {
                const best = Math.min(...st.total), tied = st.total.map((v, p) => p).filter(p => st.total[p] === best);
                st.winner = tied.slice().sort((x, y) => st.outOrder.indexOf(x) - st.outOrder.indexOf(y))[0]; st.over = true; st.phase = 'over';
                log(st, i18n('{name} a gardé le pouilleux le moins souvent : gagné !', {name: nm(st, st.winner)}));
            }
            return true;
        },
        ai(st, lvl, Rr) {
            const L = this.legal(st); if (!L.length) return null;
            const s = this.src(st), k = st.known;
            // difficile : il a vu son voisin prendre le pouilleux chez lui et sait où il est (tant que l'autre n'a pas mélangé)
            if (lvl === 'difficile' && k && k.holder === s && k.by === st.turn) { const at = st.hands[s].findIndex(c => c.i === k.i); const ok = L.filter(a => a.j !== at); if (ok.length) return pickIn(Rr, ok); }
            return pickIn(Rr, L);
        },
        score: st => st.total.slice(),
    };

    const add = C().add;
    add({k: 'nainjaune', name: 'Nain jaune', icon: '🟡', E: nain, players: [3, 4, 5, 6, 7, 8], def: 4, deck: 52, humans: 1,
        desc: 'Le vieux jeu de famille aux jetons : pose des suites, ramasse les cases du plateau (10♦, V♣, D♠, R♥ et le 7♦, le nain jaune) et vide ta main le premier.',
        rules: ['De 3 à 8 joueurs, 52 cartes. Chacun reçoit des jetons. Avant chaque donne, chacun mise sur le plateau : 1 jeton sur le 10♦, 2 sur le Valet ♣, 3 sur la Dame ♠, 4 sur le Roi ♥ et 5 sur le 7♦ (le nain jaune).',
            'On distribue presque tout le jeu : à 3, 15 cartes chacun ; à 4, 12 ; à 5, 9 ; à 6, 8 ; à 7, 7 ; à 8, 6. Les cartes qui restent (le talon) ne servent pas.',
            '🎭 Grand opéra : qui reçoit les cinq cartes du plateau ramasse tout le plateau tout de suite, et la donne s’arrête.',
            'Le premier pose la carte de son choix, puis continue tant qu’il a la suivante (un 4, puis un 5…), sans tenir compte des couleurs. L’As est la plus petite, le Roi la plus forte.',
            'Quand il n’a pas la suivante, il dit « sans 6 » : le suivant qui a un 6 le pose et continue. Si personne ne l’a (elle est au talon ou déjà jouée), ou après un Roi, le dernier à avoir joué repart avec la carte de son choix.',
            'Poser une carte du plateau, c’est ramasser tous les jetons de sa case.',
            'Le premier qui n’a plus de cartes gagne la donne : chacun lui paie la valeur de ses cartes (As 1, figures 10, les autres leur valeur). Qui garde une carte du plateau en main remet sa mise dans sa case. Les jetons non gagnés restent sur le plateau.',
            'Après le nombre de donnes choisi, celui qui a le plus de jetons gagne. Qui n’a plus 15 jetons pour miser quitte la table.']});
    add({k: 'corse', name: 'Bataille corse', icon: '✋', E: corse, players: [2, 3, 4], def: 2, deck: 52, humans: 2,
        desc: 'Pose ta carte sans la regarder, paie les figures… et tape le premier sur un doublet ou un sandwich ! À deux sur le même écran ou contre l’ordinateur.',
        rules: ['On distribue tout le jeu, faces cachées : chacun garde son tas sans le regarder.',
            'À son tour, on pose la carte du dessus de son tas, face visible, sur le tas du milieu.',
            'Une figure ou un As : le joueur suivant doit payer — 4 cartes pour un As, 3 pour un Roi, 2 pour une Dame, 1 pour un Valet. S’il pose une figure ou un As pendant qu’il paie, c’est au suivant de payer. S’il paie sans en trouver, celui qui a posé la figure ramasse tout le tas.',
            'On tape sur le tas (n’importe qui, même hors de son tour) quand les deux cartes du dessus ont la même valeur (doublet : 7 sur 7) ou quand deux cartes de même valeur n’ont qu’une carte entre elles (sandwich : 7, Roi, 7). Le premier qui tape ramasse tout le tas.',
            'Taper pour rien coûte une carte, glissée sous le tas.',
            'Celui qui n’a plus de cartes a perdu. On gagne en prenant toutes les cartes (ou, après 5000 cartes posées, avec le plus de cartes).',
            'Touches : seul, Entrée pour poser et Espace pour taper ; à deux, S pour poser et D pour taper (joueur 1), K pour poser et L pour taper (joueur 2).']});
    add({k: 'pouilleux', name: 'Pouilleux (mistigri)', icon: '🐛', E: pou, players: [2, 3, 4, 5, 6], def: 3, deck: 0, humans: 1,
        desc: 'Fais des paires en tirant une carte chez ton voisin, sans la voir… et ne garde pas le pouilleux (le valet de pique) ! Avec les portraits de la famille si tu veux.',
        rules: ['Pouilleux : 52 cartes sans trois valets — le valet de pique reste seul, c’est le pouilleux. Les paires : deux cartes de même valeur.',
            'Mistigri : 32 cartes (de l’As au 7) sans le valet de trèfle — le valet de pique, le mistigri, reste seul. Les paires : même valeur et même couleur de carte (rouge avec rouge, noir avec noir).',
            'Jeu aux portraits : chaque ancêtre est là deux fois (une paire), et une seule carte, le pouilleux, n’a pas de double.',
            'On distribue tout. Chacun jette tout de suite ses paires.',
            'À son tour, on tire une carte, sans la voir, dans la main de son voisin (celui qui joue après soi). Si elle fait une paire, on la jette. Le voisin peut mélanger sa main avant.',
            'Qui n’a plus de cartes est sorti. Le dernier qui reste avec le pouilleux perd la manche (un point de pénalité). Après les manches, celui qui a le moins de points gagne.']});
})();
