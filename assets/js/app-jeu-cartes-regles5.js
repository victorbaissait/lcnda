/* LCNDA — 🂡 Jeux de cartes à plusieurs, cinquième série (les jeux d'autrefois) : le Bésigue. Les règles, sans écran
 * (testées dans Node : tests/test-jeux-autrefois.js). Il s'ajoute à la liste de app-jeu-cartes-regles.js (LCNDA_CARTES.add) :
 * même création (create), mêmes coups (legal, play, ai, hint, next), même hasard (même graine = même donne).
 * La table qui le montre est dans app-jeu-cartes5.js.
 *
 * Le Bésigue à deux : 64 cartes (deux jeux de 32 ; une carte : {r, s, i}, i de 0 à 63). L'ordre : As, 10, Roi, Dame, Valet, 9, 8, 7.
 * 8 cartes chacun ; la carte suivante, retournée, donne l'atout (un 7 retourné : 10 points au donneur) ; elle sera la dernière du talon.
 *  - Tant qu'il reste des cartes au talon, on joue ce qu'on veut (pas d'obligation). Celui qui gagne le pli peut annoncer une
 *    combinaison (en posant ses cartes devant lui : elles restent jouables), puis il pioche le premier, l'autre ensuite.
 *  - Les annonces : mariage (Roi et Dame d'une couleur) 20, d'atout 40 ; bésigue (Dame de pique et Valet de carreau) 40, double
 *    bésigue 500 ; quatre As 100, quatre Rois 80, quatre Dames 60, quatre Valets 40 ; quinte d'atout (As, 10, Roi, Dame, Valet) 250.
 *    Une carte peut servir à des annonces de sortes différentes, jamais deux fois à la même sorte ; chaque annonce doit montrer au moins
 *    une carte nouvelle. Le 7 d'atout s'annonce (10) ou s'échange contre la carte retournée (10), en plus de l'annonce.
 *  - Le talon fini, les 8 derniers plis : il faut fournir et monter (prendre le pli) si on peut, sinon couper ; plus d'annonce.
 *  - Les brisques (As et 10 ramassés) : 10 chacune ; le dernier pli : 10. On rejoue des donnes jusqu'à 1000 points (ou 500).
 * Réglages (st.opts) : {target: 1000 | 500}.
 * Actions : {t: 'play', c} · {t: 'meld', k, s} (k : mariage, besigue, double, quatre, quinte ; s : la couleur du mariage, ou la
 * hauteur des quatre) · {t: 'seven'} · {t: 'draw'} (pas d'annonce : on pioche).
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
    const SUIT = ['♥', '♦', '♠', '♣'];
    const sn = s => i18n(C().SUIT_NAME[s], {ctx: 'carte'});
    const SORT = [2, 0, 3, 1];
    /** la force d'une carte au bésigue : As, 10, Roi, Dame, Valet, 9, 8, 7 */
    const BV = {1: 8, 10: 7, 13: 6, 12: 5, 11: 4, 9: 3, 8: 2, 7: 1};
    const bv = c => BV[c.r];
    const brisque = c => c.r === 1 || c.r === 10;
    const deck64 = () => { const a = C().deck32(), b = C().deck32().map(c => ({...c, i: c.i + 32})); return a.concat(b); };
    const FOUR = {1: 100, 13: 80, 12: 60, 11: 40};
    const FOUR_NAME = {1: 'quatre As', 13: 'quatre Rois', 12: 'quatre Dames', 11: 'quatre Valets'};
    const CAT = {mariage: 'mar', besigue: 'bes', double: 'dbl', quatre: 'q4', quinte: 'seq'};

    const besigue = {
        min: 2, max: 2, two: true, pow: bv,
        goal: st => ([1000, 500].includes(Number(st.opts?.target)) ? Number(st.opts.target) : 1000),
        deal(st) {
            if (st.manche === 1) st.total = [0, 0];
            st.dealer = st.manche % 2;
            const d = shuffle(deck64(), R(st)); st.hands = [[], []];
            const first = 1 - st.dealer;
            for (const n of [3, 2, 3]) for (const p of [first, st.dealer]) for (let k = 0; k < n; k++) st.hands[p].push(d.shift());
            st.turned = d.pop(); st.trump = st.turned.s; st.talon = d;
            st.sc = [0, 0]; st.shown = [[], []]; st.used = {}; st.melds = [[], []]; st.won = [[], []]; st.tc = [0, 0]; st.tricks = 0;
            st.trick = []; st.lastTrick = null; st.final = false; st.detail = null; st.lastScore = null; st.played = []; st.lastMeld = null;
            this.sort(st);
            st.phase = 'play'; st.turn = first; st.leader = first;
            log(st, i18n('Donne {n} : {name} donne ; l’atout est {sym} {suit} ({card}).', {n: String(st.manche), name: nm(st, st.dealer), sym: SUIT[st.trump], suit: sn(st.trump), card: C().cardName(st.turned)}));
            if (st.turned.r === 7) { this.add(st, st.dealer, 10); log(st, i18n('Un 7 est retourné : 10 points pour {name}.', {name: nm(st, st.dealer)})); }
        },
        add(st, p, n) { st.sc[p] += n; st.total[p] += n; },
        sort(st) { const T = st.trump; st.hands.forEach(h => h.sort((x, y) => (x.s === T) - (y.s === T) || SORT.indexOf(x.s) - SORT.indexOf(y.s) || bv(x) - bv(y) || x.i - y.i)); },
        /** la carte qui gagne : la seconde si elle est plus forte dans la couleur demandée, ou si elle coupe ; à égalité, la première */
        beats(st, a, b) { return (b.s === a.s && bv(b) > bv(a)) || (b.s === st.trump && a.s !== st.trump); },
        allowed(st, h) {
            if (!st.trick.length || !st.final) return h.slice();
            const a = st.trick[0].c, same = h.filter(c => c.s === a.s);
            if (same.length) { const up = same.filter(c => bv(c) > bv(a)); return up.length ? up : same; }
            const tr = h.filter(c => c.s === st.trump); return tr.length ? tr : h.slice();
        },
        why(st, h) {
            const a = st.trick[0].c;
            if (h.some(c => c.s === a.s)) return h.some(c => c.s === a.s && bv(c) > bv(a)) ? i18n('À la fin, il faut fournir et prendre le pli si on peut : joue plus fort à {suit}.', {suit: sn(a.s)}) : i18n('Il faut fournir du {suit}.', {suit: sn(a.s)});
            return i18n('Tu n’as pas de {suit} : il faut couper avec un atout.', {suit: sn(a.s)});
        },
        /** les annonces possibles pour p : [{k, s, pts, cards}] */
        melds(st, p) {
            const h = st.hands[p], shown = new Set(st.shown[p]), T = st.trump, out = [];
            const free = (c, cat) => { const u = st.used[c.i] || []; return !u.includes(cat) && !(cat === 'mar' && u.includes('seq')); };
            /** choisir les cartes : d'abord celles déjà posées, avec au moins une nouvelle */
            const choose = (needs, cat) => {
                const pickFrom = need => h.filter(c => need(c) && free(c, cat)).sort((x, y) => shown.has(y.i) - shown.has(x.i));
                const got = [];
                for (const need of needs) { const c = pickFrom(need).find(x => !got.includes(x)); if (!c) return null; got.push(c); }
                if (got.every(c => shown.has(c.i))) {
                    // remplacer une carte posée par une nouvelle de la même sorte
                    for (let k = 0; k < needs.length; k++) { const alt = h.find(c => needs[k](c) && free(c, cat) && !shown.has(c.i) && !got.includes(c)); if (alt) { got[k] = alt; return got; } }
                    return null;
                }
                return got;
            };
            const is = (r, s) => c => c.r === r && c.s === s;
            for (let s = 0; s < 4; s++) { const g = choose([is(13, s), is(12, s)], 'mar'); if (g) out.push({k: 'mariage', s, pts: s === T ? 40 : 20, cards: g.map(c => c.i)}); }
            const b1 = choose([is(12, 2), is(11, 1)], 'bes'); if (b1) out.push({k: 'besigue', s: -1, pts: 40, cards: b1.map(c => c.i)});
            const b2 = choose([is(12, 2), is(11, 1), is(12, 2), is(11, 1)], 'dbl'); if (b2) out.push({k: 'double', s: -1, pts: 500, cards: b2.map(c => c.i)});
            for (const r of [1, 13, 12, 11]) { const any = c => c.r === r; const g = choose([any, any, any, any], 'q4'); if (g) out.push({k: 'quatre', s: r, pts: FOUR[r], cards: g.map(c => c.i)}); }
            const q = choose([is(1, T), is(10, T), is(13, T), is(12, T), is(11, T)], 'seq'); if (q) out.push({k: 'quinte', s: T, pts: 250, cards: q.map(c => c.i)});
            return out;
        },
        /** le 7 d'atout pas encore compté */
        seven(st, p) { return st.hands[p].find(c => c.r === 7 && c.s === st.trump && !(st.used[c.i] || []).includes('sept')) || null; },
        mname(k, s) { return k === 'mariage' ? i18n('mariage {sym}', {sym: SUIT[s]}) : k === 'besigue' ? i18n('bésigue') : k === 'double' ? i18n('double bésigue') : k === 'quinte' ? i18n('quinte d’atout') : i18n(FOUR_NAME[s]); },
        legal(st) {
            const p = st.turn;
            if (st.phase === 'meld') { const out = this.melds(st, p).map(m => ({t: 'meld', k: m.k, s: m.s})); if (this.seven(st, p)) out.push({t: 'seven'}); out.push({t: 'draw'}); return out; }
            if (st.phase !== 'play') return [];
            return this.allowed(st, st.hands[p]).map(c => ({t: 'play', c: c.i}));
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'meld') {
                if (a.t === 'draw') { this.draw(st); return {ok: true}; }
                if (a.t === 'seven') {
                    const c = this.seven(st, p); if (!c) return {ok: false, msg: i18n('Tu n’as pas le 7 d’atout.')};
                    (st.used[c.i] = st.used[c.i] || []).push('sept'); this.add(st, p, 10);
                    if (st.turned && st.turned.r !== 7) {
                        const t = st.turned; h.splice(h.indexOf(c), 1); h.push(t); st.turned = c; (st.used[t.i] = st.used[t.i] || []);
                        log(st, i18n('{name} échange le 7 d’atout contre {card} : 10 points.', {name: nm(st, p), card: C().cardName(t)}));
                        this.sort(st);
                    } else log(st, i18n('{name} annonce le 7 d’atout : 10 points.', {name: nm(st, p)}));
                    st.lastMeld = {p, k: 'seven', pts: 10};
                    if (!this.melds(st, p).length) this.draw(st);
                    return {ok: true};
                }
                if (a.t !== 'meld') return {ok: false, msg: i18n('Annonce une combinaison, ou pioche.')};
                const m = this.melds(st, p).find(x => x.k === a.k && x.s === (a.s ?? -1));
                if (!m) return {ok: false, msg: i18n('Cette annonce n’est pas possible.')};
                m.cards.forEach(i => { (st.used[i] = st.used[i] || []).push(CAT[m.k]); if (!st.shown[p].includes(i)) st.shown[p].push(i); });
                this.add(st, p, m.pts); st.melds[p].push({k: m.k, s: m.s, pts: m.pts});
                st.lastMeld = {p, k: m.k, s: m.s, pts: m.pts};
                log(st, i18n('{name} annonce : {what} ({n} points).', {name: nm(st, p), what: this.mname(m.k, m.s), n: String(m.pts)}));
                this.draw(st); return {ok: true};
            }
            if (st.phase !== 'play' || a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c);
            if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!this.allowed(st, h).includes(c)) return {ok: false, msg: this.why(st, h)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c}); st.played.push(c.i);
            st.shown[p] = st.shown[p].filter(i => i !== c.i);
            if (st.trick.length === 1) { st.turn = 1 - p; st.lastMeld = null; return {ok: true}; }
            const [l, f] = st.trick, w = this.beats(st, l.c, f.c) ? f.p : l.p;
            st.won[w].push(l.c, f.c); st.tc[w]++; st.tricks++; st.lastTrick = {cards: st.trick.slice(), winner: w}; st.trick = [];
            log(st, i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            st.turn = w; st.leader = w;
            if (st.final) {
                if (!st.hands[0].length && !st.hands[1].length) { this.add(st, w, 10); log(st, i18n('Le dernier pli : 10 points pour {name}.', {name: nm(st, w)})); return this.endManche(st); }
                return {ok: true};
            }
            st.phase = 'meld';
            if (!this.melds(st, w).length && !this.seven(st, w)) this.draw(st);
            return {ok: true};
        },
        /** le gagnant du pli pioche le premier, puis l'autre ; le talon fini : les 8 derniers plis */
        draw(st) {
            const w = st.turn;
            for (const p of [w, 1 - w]) { const c = st.talon.length ? st.talon.shift() : st.turned; if (!c) break; if (!st.talon.length && c === st.turned) st.turned = null; st.hands[p].push(c); }
            this.sort(st);
            st.phase = 'play'; st.turn = w;
            if (!st.talon.length && !st.turned) { st.final = true; st.shown = [[], []]; log(st, i18n('Le talon est fini : les 8 derniers plis, il faut fournir et monter.')); }
        },
        endManche(st) {
            const br = st.won.map(l => l.filter(brisque).length * 10);
            br.forEach((v, p) => this.add(st, p, v));
            log(st, i18n('Les brisques (As et 10) : {a} pour {na}, {b} pour {nb}.', {a: String(br[0]), na: nm(st, 0), b: String(br[1]), nb: nm(st, 1)}));
            st.lastScore = st.sc.slice(); st.detail = {brisques: br, tricks: st.tc.slice(), melds: st.melds.map(l => l.slice()), last: st.lastTrick?.winner ?? -1};
            st.phase = 'end';
            const G = this.goal(st);
            if (Math.max(...st.total) >= G && st.total[0] !== st.total[1]) {
                st.winner = st.total[0] > st.total[1] ? 0 : 1; st.over = true; st.phase = 'over';
                log(st, i18n('{name} passe les {n} points : gagné !', {name: nm(st, st.winner), n: String(G)}));
            }
            return {ok: true};
        },

        /* ── l'ordinateur ── */
        /** ce qu'une carte vaut encore pour les annonces (ce qu'on perd à la jouer) */
        keep(st, p, c) {
            const h = st.hands[p], T = st.trump, has = (r, s) => h.some(x => x !== c && x.r === r && (s == null || x.s === s));
            const u = st.used[c.i] || [];
            let v = bv(c) + (brisque(c) ? 10 : 0) + (c.s === T ? 8 : 0);
            if (st.final) return v;
            if (c.r === 13 && has(12, c.s) && !u.includes('mar')) v += c.s === T ? 30 : 15;
            if (c.r === 12 && has(13, c.s) && !u.includes('mar')) v += c.s === T ? 30 : 15;
            if ((c.r === 12 && c.s === 2) || (c.r === 11 && c.s === 1)) v += u.includes('bes') ? 8 : 25;
            if (FOUR[c.r] && !u.includes('q4')) v += h.filter(x => x.r === c.r).length * 6;
            if (c.s === T && [1, 10, 13, 12, 11].includes(c.r) && !u.includes('seq')) v += 6;
            if (c.r === 7 && c.s === T && !u.includes('sept')) v += 12;
            return v;
        },
        /** ce que gagner le pli rapporterait en annonces (au mieux) */
        pending(st, p) { const m = this.melds(st, p); return Math.max(0, ...m.map(x => x.pts)) + (this.seven(st, p) ? 10 : 0); },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], L = this.legal(st);
            if (st.phase === 'meld') {
                if (lvl === 'facile' && Rr() < 0.5) return pickIn(Rr, L);
                const s7 = L.find(a => a.t === 'seven'); if (s7) return s7;
                const ms = this.melds(st, p).sort((x, y) => y.pts - x.pts);
                return ms.length ? {t: 'meld', k: ms[0].k, s: ms[0].s} : {t: 'draw'};
            }
            const A = this.allowed(st, h), play = c => ({t: 'play', c: c.i});
            if (A.length === 1) return play(A[0]);
            if (lvl === 'facile' && Rr() < 0.7) return play(pickIn(Rr, A));
            const T = st.trump, keep = c => this.keep(st, p, c);
            const cheap = l => l.slice().sort((x, y) => keep(x) - keep(y))[0];
            if (!st.trick.length) {
                if (st.final) { // les derniers plis : les As d'abord, puis le plus fort atout
                    const aces = A.filter(c => c.r === 1 && c.s !== T); if (aces.length) return play(aces[0]);
                    const tr = A.filter(c => c.s === T).sort((x, y) => bv(y) - bv(x)); if (tr.length && lvl === 'difficile') return play(tr[0]);
                    return play(cheap(A));
                }
                // entamer : une petite carte qui ne sert à rien ; le difficile, s'il a une annonce à faire, cherche à gagner le pli
                if (lvl === 'difficile' && this.pending(st, p) >= 40) { const big = A.filter(c => c.s === T && bv(c) >= 6 && keep(c) < 40).sort((x, y) => bv(y) - bv(x)); if (big.length) return play(big[0]); }
                return play(cheap(A.filter(c => !brisque(c)).length ? A.filter(c => !brisque(c)) : A));
            }
            const a = st.trick[0].c, win = A.filter(c => this.beats(st, a, c));
            const want = brisque(a) ? 2 : 0;
            const gain = (lvl === 'difficile' ? this.pending(st, p) / 10 : 0) + want + (st.final ? 3 : 0) + (lvl === 'difficile' && !st.talon.length ? 1 : 0);
            if (win.length && gain > 0) {
                const best = win.slice().sort((x, y) => (x.s === T) - (y.s === T) || keep(x) - keep(y))[0];
                if (st.final || keep(best) < 30 + gain * 6) return play(best);
            }
            if (win.length && lvl === 'difficile') { const free = win.filter(c => c.s !== T && keep(c) <= 12); if (free.length) return play(free[0]); }
            const lose = A.filter(c => !this.beats(st, a, c)); const pool = lose.length ? lose : A;
            return play(pool.slice().sort((x, y) => (brisque(x) - brisque(y)) || keep(x) - keep(y))[0]);
        },
        score: st => st.total.slice(),
    };

    C().add({k: 'besigue', name: 'Bésigue', icon: '💍', E: besigue, players: [2], def: 2, deck: 64, humans: 2,
        desc: 'Le grand jeu à deux du XIXᵉ siècle, avec 64 cartes : gagne des plis pour annoncer tes mariages, le bésigue (Dame de pique et Valet de carreau), tes quatre As et ta quinte d’atout. Contre l’ordinateur ou à deux sur le même écran.',
        rules: ['À deux, 64 cartes (deux jeux de 32). L’ordre : As, 10, Roi, Dame, Valet, 9, 8, 7. 8 cartes chacun ; la carte suivante est retournée : sa couleur est l’atout (un 7 retourné : 10 points au donneur). Elle sera la dernière carte du talon.',
            'Tant qu’il reste des cartes au talon, on joue ce qu’on veut : pas besoin de fournir. La plus forte carte de la couleur demandée gagne le pli, ou le plus fort atout ; deux cartes pareilles : la première gagne.',
            'Celui qui gagne le pli peut faire une annonce : il pose ses cartes devant lui (elles restent jouables). Puis il pioche le premier, l’autre ensuite.',
            'Les annonces : mariage (Roi et Dame d’une couleur) 20, mariage d’atout 40 ; bésigue (Dame de pique et Valet de carreau) 40, double bésigue (les deux paires) 500 ; quatre As 100, quatre Rois 80, quatre Dames 60, quatre Valets 40 ; quinte d’atout (As, 10, Roi, Dame, Valet d’atout) 250.',
            'Une carte peut servir à des annonces de sortes différentes, jamais deux fois à la même sorte ; chaque annonce doit montrer au moins une carte nouvelle. Le 7 d’atout s’annonce (10 points) ou s’échange contre la carte retournée (10 points), en plus de l’annonce.',
            'Le talon fini, les 8 derniers plis : il faut fournir et prendre le pli si on peut, sinon couper ; plus d’annonce.',
            'Chaque As et chaque 10 ramassé (les brisques) : 10 points ; le dernier pli : 10. On rejoue des donnes jusqu’à ce que quelqu’un passe 1000 points (ou 500, en partie courte).']});
})();
