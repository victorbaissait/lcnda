/* LCNDA — 🂡 Jeux de cartes à plusieurs, troisième série : Whist, Manille, Rami à poser (13 cartes). Les règles, sans écran
 * (testées dans Node : tests/test-jeux-cartes3.js). Ils s'ajoutent à la liste de app-jeu-cartes-regles.js (LCNDA_CARTES.add) :
 * même création (create), mêmes coups (legal, play, ai, hint, next), même hasard (même graine = même donne).
 * La table qui les montre est dans app-jeu-cartes3.js.
 *
 * Une carte : {r, s, i} (r 1..13 de l'As au Roi, s 0..3 ♥ ♦ ♠ ♣) ; Rami à 3 ou 4 : deux jeux de 52 (i de 0 à 103).
 * Whist et Manille : à quatre, toi et Nord (en face) contre Ouest et Est (équipe = joueur % 2, comme à la Belote).
 * Réglages (st.opts) : Whist {target: 5|10} · Manille {target: 34|68} · Rami {min: 30|51, limit: 100|200}.
 * Actions : Whist, Manille {t: 'play', c} — Rami {t: 'draw', from: 'stock'|'discard'} · {t: 'meld', cards: [i…]} (une ou plusieurs combinaisons)
 *   · {t: 'lay', c, m} (une carte sur la combinaison m de la table) · {t: 'discard', c}.
 * Le Rami réutilise les combinaisons du Rami (gin) d'app-jeu-cartes-regles.js (helpers.allMelds, bestMelds, ginVal).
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
    const cn = c => C().cardName(c);
    const sum = l => l.reduce((a, b) => a + b, 0);
    const SUIT = ['♥', '♦', '♠', '♣'];
    const sn = s => i18n(C().SUIT_NAME[s], {ctx: 'carte'});
    const team = p => p % 2;
    const pick = (v, list, d) => (list.includes(Number(v)) ? Number(v) : d);

    /* ═══════════ Les plis à quatre, en deux équipes (Whist, Manille) ═══════════
     * E.pow(c) : la force d'une carte dans sa couleur ; E.pts(c) : ce qu'elle rapporte (Manille). */
    const tricks = {
        /** qui tient le pli : le plus fort atout, sinon la plus forte carte de la couleur demandée */
        master(st, E) { if (!st.trick.length) return null; const s = st.trick[0].c.s; let best = null;
            st.trick.forEach(x => { if (x.c.s !== s && x.c.s !== st.trump) return; const v = (x.c.s === st.trump ? 100 : 0) + E.pow(x.c); if (!best || v > best.v) best = {...x, v}; }); return best; },
        beats: (E, st, c, m) => (!m ? true : c.s === st.trump ? (m.c.s !== st.trump || E.pow(c) > E.pow(m.c)) : c.s === m.c.s && m.c.s !== st.trump && E.pow(c) > E.pow(m.c)),
        startDeal(st, deck, per) {
            const d = shuffle(deck, R(st)); st.dealer = (st.manche - 1) % 4; st.hands = [[], [], [], []];
            for (let k = 0; k < per; k++) for (let q = 1; q <= 4; q++) st.hands[(st.dealer + q) % 4].push(d.shift());
            // l'atout : la dernière carte, celle du donneur, retournée pour que tout le monde la voie
            st.turned = st.hands[st.dealer][per - 1]; st.trump = st.turned.s;
            st.trick = []; st.leader = (st.dealer + 1) % 4; st.turn = st.leader; st.tricks = 0; st.trickCount = [0, 0]; st.won = [[], []]; st.lastTrick = null; st.phase = 'play'; st.lastScore = null; st.detail = null;
            if (!st.teamTotal || st.manche === 1) st.teamTotal = [0, 0];
            const T = st.trump;
            st.hands.forEach(h => h.sort((x, y) => (x.s === T) - (y.s === T) || [2, 0, 3, 1].indexOf(x.s) - [2, 0, 3, 1].indexOf(y.s) || x.r - y.r));
        },
        playCard(st, E, a) {
            if (a.t !== 'play' || st.phase !== 'play') return {ok: false};
            const p = st.turn, h = st.hands[p], c = h.find(x => x.i === a.c);
            if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!E.allowed(st, h, p).includes(c)) return {ok: false, msg: E.why(st, h, p)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c});
            if (st.trick.length < 4) { st.turn = (p + 1) % 4; return {ok: true}; }
            const w = this.master(st, E).p, pts = E.pts ? sum(st.trick.map(x => E.pts(x.c))) : 0;
            st.won[team(w)].push(...st.trick.map(x => x.c)); st.trickCount[team(w)]++; st.tricks++;
            st.lastTrick = {cards: st.trick.slice(), winner: w, pts};
            log(st, E.pts ? i18n('{name} ramasse le pli ({n} points).', {name: nm(st, w), n: String(pts)}) : i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            st.trick = [];
            if (!st.hands[0].length) return E.endManche(st, w);
            st.leader = w; st.turn = w; return {ok: true};
        },
        finishDeal(st, E, pts, msg) {
            st.lastScore = pts.slice(); st.teamTotal[0] += pts[0]; st.teamTotal[1] += pts[1];
            st.total = [st.teamTotal[0], st.teamTotal[1], st.teamTotal[0], st.teamTotal[1]]; st.phase = 'end';
            if (msg) log(st, msg);
            const goal = E.goal(st);
            if (Math.max(...st.teamTotal) >= goal && st.teamTotal[0] !== st.teamTotal[1]) {
                const wt = st.teamTotal[0] > st.teamTotal[1] ? 0 : 1; st.winner = wt; st.winTeam = wt; st.over = true; st.phase = 'over';
                log(st, i18n('L’équipe de {a} et {b} gagne la partie.', wt === 0 ? {a: nm(st, 0), b: nm(st, 2)} : {a: nm(st, 1), b: nm(st, 3)}));
            }
            if (!st.over && st.manche >= 60) { // garde-fou : jamais de partie sans fin
                const wt = st.teamTotal[0] >= st.teamTotal[1] ? 0 : 1; st.winner = wt; st.winTeam = wt; st.over = true; st.phase = 'over';
            }
            return {ok: true};
        },
        /** l'ordinateur aux plis : facile au hasard ; moyen et difficile jouent serré (difficile compte les cartes tombées) */
        ai(st, E, lvl, Rr) {
            const p = st.turn, h = st.hands[p], L = E.allowed(st, h, p);
            if (lvl === 'facile' || L.length === 1) return {t: 'play', c: (lvl === 'facile' && Rr() < 0.7 ? pickIn(Rr, L) : L[0]).i};
            const T = st.trump, val = c => (E.pts ? E.pts(c) : 0), low = l => l.slice().sort((x, y) => val(x) - val(y) || E.pow(x) - E.pow(y) || (x.s === T) - (y.s === T))[0];
            const seen = new Set([...st.won.flat(), ...st.trick.map(x => x.c)].map(c => c.i));
            const deckAll = E.deck();
            /** la plus forte carte qui reste dans sa couleur (personne ne peut la battre dans cette couleur) */
            const isMaster = c => deckAll.filter(x => x.s === c.s && !seen.has(x.i) && !h.some(y => y.i === x.i)).every(x => E.pow(x) < E.pow(c));
            const play = c => ({t: 'play', c: c.i});
            if (!st.trick.length) {
                const plain = L.filter(c => c.s !== T);
                const mast = (lvl === 'difficile' ? L.filter(c => isMaster(c) && c.s !== T) : plain.filter(c => E.pow(c) === E.top)).sort((x, y) => val(y) - val(x));
                if (mast.length) return play(mast[0]);
                // beaucoup d'atouts : on les fait tomber
                const trumps = L.filter(c => c.s === T);
                if (lvl === 'difficile' && trumps.length >= 4 && trumps.some(isMaster)) return play(trumps.filter(isMaster)[0]);
                const bySuit = [0, 1, 2, 3].filter(s => s !== T).map(s => plain.filter(c => c.s === s)).filter(l => l.length).sort((x, y) => y.length - x.length);
                return play(bySuit.length ? low(bySuit[0]) : low(L));
            }
            const m = this.master(st, E), partner = m && team(m.p) === team(p), last = st.trick.length === 3;
            const winners = L.filter(c => this.beats(E, st, c, m));
            if (partner && (last || (lvl === 'difficile' && m.c.s !== T && isMaster(m.c)) || E.pow(m.c) >= E.top - (m.c.s === T ? 0 : 1))) {
                // le partenaire tient le pli : on le charge (Manille) ou on garde ses bonnes cartes (Whist)
                if (E.pts) { const rich = L.filter(c => c.s !== T || L.every(x => x.s === T)).sort((x, y) => val(y) - val(x)); if (rich.length && (last || val(rich[0]) <= 3)) return play(rich[0]); }
                return play(low(L));
            }
            if (winners.length) {
                const sorted = winners.slice().sort((x, y) => (x.s === T) - (y.s === T) || E.pow(x) - E.pow(y));
                // deuxième à jouer : petite carte, sauf si on peut prendre avec une carte maîtresse
                if (st.trick.length === 1 && !partner && lvl === 'moyen' && sorted[0].s !== T && E.pow(sorted[0]) < E.top - 1 && L.some(c => !this.beats(E, st, c, m))) return play(low(L.filter(c => !this.beats(E, st, c, m))));
                return play(sorted[0]);
            }
            return play(low(L));
        },
    };

    /* ═══════════ 1. 🎩 Whist ═══════════
     * 52 cartes, 13 chacun ; l'atout est la dernière carte du donneur. Il faut fournir ; sinon on joue ce qu'on veut.
     * Chaque levée au-delà de six rapporte un point à l'équipe ; les honneurs (As, Roi, Dame, Valet d'atout) s'annoncent. */
    const hiA = c => (c.r === 1 ? 14 : c.r);
    const whist = {
        min: 4, max: 4, teams: true, top: 14,
        pow: hiA, deck: () => C().deck52(),
        goal: st => pick(st.opts?.target, [5, 10], 5),
        deal(st) {
            tricks.startDeal(st, C().deck52(), 13);
            // les honneurs : As, Roi, Dame et Valet d'atout ; quatre dans une équipe = 4 points, trois = 2 points
            const hon = [0, 0]; st.hands.forEach((h, q) => { hon[team(q)] += h.filter(c => c.s === st.trump && [1, 11, 12, 13].includes(c.r)).length; });
            st.honors = hon[0] >= 3 ? {team: 0, n: hon[0], pts: hon[0] === 4 ? 4 : 2} : hon[1] >= 3 ? {team: 1, n: hon[1], pts: hon[1] === 4 ? 4 : 2} : null;
            log(st, i18n('Donne {n} : {name} donne ; l’atout est {sym} {suit} ({card}).', {n: String(st.manche), name: nm(st, st.dealer), sym: SUIT[st.trump], suit: sn(st.trump), card: cn(st.turned)}));
            if (st.honors) log(st, i18n('Annonce : l’équipe de {a} et {b} a {n} honneurs d’atout (+{pts} à la fin de la donne).', {a: nm(st, st.honors.team), b: nm(st, st.honors.team + 2), n: String(st.honors.n), pts: String(st.honors.pts)}));
        },
        allowed(st, h) { if (!st.trick.length) return h.slice(); const s = st.trick[0].c.s, f = h.filter(c => c.s === s); return f.length ? f : h.slice(); },
        why: (st) => i18n('Il faut fournir du {suit}.', {suit: sn(st.trick[0].c.s)}),
        legal(st) { if (st.phase !== 'play') return []; return this.allowed(st, st.hands[st.turn], st.turn).map(c => ({t: 'play', c: c.i})); },
        play(st, a) { return tricks.playCard(st, this, a); },
        endManche(st) {
            const pts = [0, 0], tc = st.trickCount;
            const t = tc[0] > 6 ? 0 : 1; pts[t] = tc[t] - 6;
            const honor = st.honors ? st.honors.pts : 0; if (honor) pts[st.honors.team] += honor;
            st.detail = {tricks: tc.slice(), honors: st.honors, odd: tc[t] - 6, team: t};
            return tricks.finishDeal(st, this, pts, i18n('Levées : {a} contre {b} ; l’équipe de {name} marque {n} (au-delà de six){h}.', {a: String(tc[0]), b: String(tc[1]), name: nm(st, t), n: String(tc[t] - 6), h: honor ? i18n(', + {n} d’honneurs', {n: String(honor)}) : ''}));
        },
        ai(st, lvl, Rr) { return tricks.ai(st, this, lvl, Rr); },
        score: st => st.total,
    };

    /* ═══════════ 2. 🔟 Manille ═══════════
     * 32 cartes ; le 10 (la manille) est la plus forte, puis l'As (le manillon), le Roi, la Dame, le Valet, 9, 8, 7.
     * Points : manille 5, manillon 4, Roi 3, Dame 2, Valet 1 (60 en tout) ; l'équipe qui passe 30 marque ce qu'elle a au-dessus. */
    const M_ORD = [7, 8, 9, 11, 12, 13, 1, 10], M_PTS = {10: 5, 1: 4, 13: 3, 12: 2, 11: 1};
    const manille = {
        min: 4, max: 4, teams: true, top: 7,
        pow: c => M_ORD.indexOf(c.r), pts: c => M_PTS[c.r] || 0, deck: () => C().deck32(),
        goal: st => pick(st.opts?.target, [34, 68], 34),
        deal(st) {
            tricks.startDeal(st, C().deck32(), 8);
            st.hands.forEach(h => h.sort((x, y) => (x.s === st.trump) - (y.s === st.trump) || [2, 0, 3, 1].indexOf(x.s) - [2, 0, 3, 1].indexOf(y.s) || this.pow(x) - this.pow(y)));
            log(st, i18n('Donne {n} : {name} donne ; l’atout est {sym} {suit} ({card}).', {n: String(st.manche), name: nm(st, st.dealer), sym: SUIT[st.trump], suit: sn(st.trump), card: cn(st.turned)}));
        },
        /** fournir ; si l'adversaire tient le pli, monter (ou couper, surcouper) quand on peut ; partenaire maître : on joue librement dans la couleur */
        allowed(st, h, p) {
            if (!st.trick.length) return h.slice();
            const s = st.trick[0].c.s, T = st.trump, m = tricks.master(st, this), partner = m && team(m.p) === team(p);
            const follow = h.filter(c => c.s === s);
            if (follow.length) {
                if (partner) return follow;
                if (m.c.s !== s) return follow; // le pli est coupé : n'importe quelle carte de la couleur
                const over = follow.filter(c => this.pow(c) > this.pow(m.c)); return over.length ? over : follow;
            }
            if (partner) return h.slice();
            const trumps = h.filter(c => c.s === T);
            if (!trumps.length) return h.slice();
            if (m.c.s === T) { const over = trumps.filter(c => this.pow(c) > this.pow(m.c)); return over.length ? over : h.slice(); }
            return trumps;
        },
        why(st, h, p) {
            const s = st.trick[0].c.s;
            if (h.some(c => c.s === s)) return i18n('Il faut fournir du {suit}, et monter (jouer plus fort) si l’adversaire tient le pli.', {suit: sn(s)});
            return i18n('Tu n’as pas de {suit} : il faut couper avec un atout (et surcouper si tu peux), sauf si ton partenaire tient le pli.', {suit: sn(s)});
        },
        legal(st) { if (st.phase !== 'play') return []; return this.allowed(st, st.hands[st.turn], st.turn).map(c => ({t: 'play', c: c.i})); },
        play(st, a) { return tricks.playCard(st, this, a); },
        endManche(st) {
            const card = [0, 1].map(t => sum(st.won[t].map(this.pts))), pts = [0, 0];
            const t = card[0] > 30 ? 0 : card[1] > 30 ? 1 : -1;
            if (t >= 0) pts[t] = card[t] - 30;
            st.detail = {card, team: t};
            return tricks.finishDeal(st, this, pts, t < 0 ? i18n('30 partout : personne ne marque.') : i18n('Points des plis : {a} contre {b} ; l’équipe de {name} marque {n}.', {a: String(card[0]), b: String(card[1]), name: nm(st, t), n: String(pts[t])}));
        },
        ai(st, lvl, Rr) { return tricks.ai(st, this, lvl, Rr); },
        score: st => st.total,
    };

    /* ═══════════ 3. 🀄 Rami à poser (13 cartes) ═══════════
     * Chacun ses 13 cartes ; à son tour on prend une carte (pioche ou défausse), on pose des combinaisons sur la table (la première fois,
     * pour au moins 51 points d'un coup), on complète celles de la table (les siennes et celles des autres), puis on jette une carte.
     * Le premier qui n'a plus de cartes gagne la manche ; les autres comptent leurs cartes en pénalité. */
    const H = () => C().helpers;
    const val = c => H().ginVal(c);
    /** les cartes d'une main sans doublon (à 3 ou 4 joueurs, deux jeux : le même 7♥ peut y être deux fois) */
    const uniq = cards => { const seen = new Set(), a = [], b = []; cards.forEach(c => { const k = c.r * 4 + c.s; if (seen.has(k)) b.push(c); else { seen.add(k); a.push(c); } }); return [a, b]; };
    /** le meilleur rangement d'un paquet de cartes (celui du Rami (gin), en deux passes pour les doublons) : {melds, dead} */
    function arrange(cards) {
        const [a, b] = uniq(cards), M1 = H().bestMelds(a), rest = M1.dead.concat(b);
        const [a2, b2] = uniq(rest), M2 = a2.length >= 3 ? H().bestMelds(a2) : {melds: [], dead: a2};
        return {melds: M1.melds.concat(M2.melds), dead: M2.dead.concat(b2)};
    }
    const isSet = m => m.length >= 3 && m.length <= 4 && m.every(c => c.r === m[0].r) && new Set(m.map(c => c.s)).size === m.length;
    const isRun = m => { if (m.length < 3 || !m.every(c => c.s === m[0].s)) return false; const r = m.map(c => c.r).sort((x, y) => x - y); return r.every((x, j) => !j || x === r[j - 1] + 1); };
    const isMeld = m => isSet(m) || isRun(m);
    /** une carte va-t-elle sur une combinaison de la table ? (brelan : une couleur qui manque ; suite : juste avant ou juste après, As en bas) */
    const fits = (m, c) => (m.every(x => x.r === m[0].r) ? m.length < 4 && c.r === m[0].r && !m.some(x => x.s === c.s) : isRun(m.concat([c])));
    const rami = {
        min: 2, max: 4,
        minOpen: st => pick(st.opts?.min, [30, 51], 51),
        limit: st => pick(st.opts?.limit, [100, 200], 100),
        deck(n) { const one = C().deck52(); return n <= 2 ? one : one.concat(one.map(c => ({...c, i: c.i + 52}))); },
        deal(st) {
            if (st.manche === 1) { st.total = Array(st.n).fill(0); st.dealer = st.n - 1; }
            st.dealer = (st.dealer + 1) % st.n;
            const d = shuffle(this.deck(st.n), R(st)); st.hands = Array.from({length: st.n}, () => []);
            for (let k = 0; k < 13; k++) for (let q = 1; q <= st.n; q++) st.hands[(st.dealer + q) % st.n].push(d.shift());
            st.discard = [d.shift()]; st.stock = d; st.table = []; st.opened = Array(st.n).fill(false); st.openTurn = Array(st.n).fill(-1);
            st.turn = (st.dealer + 1) % st.n; st.phase = 'draw'; st.took = -1; st.turns = 0; st.result = null; st.lastScore = null; st.refills = 0;
            st.hands.forEach(h => h.sort((x, y) => [2, 0, 3, 1].indexOf(x.s) - [2, 0, 3, 1].indexOf(y.s) || x.r - y.r));
            log(st, i18n('Manche {n} : 13 cartes chacun. Première pose : {min} points au moins.', {n: String(st.manche), min: String(this.minOpen(st))}));
        },
        /** la première pose qu'on peut faire d'un coup (toutes les combinaisons de la main), si elle vaut assez de points */
        openPlan(st, p) { const A = arrange(st.hands[p]), v = sum(A.melds.flat().map(val)); return A.melds.length && v >= this.minOpen(st) ? {melds: A.melds, v} : null; },
        canDiscard(st, h, c) { return c.i !== st.took || h.length === 1 || h.every(x => x.i === st.took); },
        legal(st) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'draw') return [{t: 'draw', from: 'stock'}].concat(st.discard.length ? [{t: 'draw', from: 'discard'}] : []);
            if (st.phase !== 'act') return [];
            const out = [];
            if (!st.opened[p]) { const O = this.openPlan(st, p); if (O) out.push({t: 'meld', cards: O.melds.flat().map(c => c.i)}); }
            else {
                H().allMelds(uniq(h)[0]).forEach(m => out.push({t: 'meld', cards: m.map(c => c.i)}));
                h.forEach(c => st.table.forEach((m, k) => { if (fits(m.cards, c)) out.push({t: 'lay', c: c.i, m: k}); }));
            }
            h.forEach(c => { if (this.canDiscard(st, h, c)) out.push({t: 'discard', c: c.i}); });
            return out;
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'draw') {
                if (a.t !== 'draw') return {ok: false, msg: i18n('Prends d’abord une carte : dans la pioche ou sur la défausse.')};
                if (a.from === 'discard') {
                    const c = st.discard.pop(); if (!c) return {ok: false, msg: i18n('Il n’y a rien là.')};
                    h.push(c); st.took = c.i; log(st, i18n('{name} prend {card} sur la défausse.', {name: nm(st, p), card: cn(c)}));
                } else {
                    if (!st.stock.length) { // la pioche est vide : la défausse, mélangée, la remplace (sauf la carte du dessus)
                        if (st.discard.length <= 1 || st.refills >= 3) return this.endManche(st, -1);
                        const top = st.discard.pop(); st.stock = shuffle(st.discard, R(st)); st.discard = [top]; st.refills++;
                        log(st, i18n('La pioche est vide : on mélange la défausse.'));
                    }
                    h.push(st.stock.pop()); st.took = -1; log(st, i18n('{name} pioche.', {name: nm(st, p)}));
                }
                st.phase = 'act'; return {ok: true, drawn: h[h.length - 1].i};
            }
            if (st.phase !== 'act') return {ok: false};
            if (a.t === 'meld') {
                const ids = Array.isArray(a.cards) ? a.cards.map(Number) : [];
                const cards = ids.map(i => h.find(c => c.i === i)).filter(Boolean);
                if (!cards.length || cards.length !== ids.length || new Set(ids).size !== ids.length) return {ok: false, msg: i18n('Choisis les cartes à poser dans ta main.')};
                const A = isMeld(cards) ? {melds: [cards], dead: []} : arrange(cards);
                if (A.dead.length) return {ok: false, msg: i18n('Ces cartes ne forment pas des combinaisons : un brelan ou un carré (même valeur, couleurs différentes), ou une suite de 3 cartes ou plus dans la même couleur.')};
                const v = sum(cards.map(val));
                if (!st.opened[p] && v < this.minOpen(st)) return {ok: false, msg: i18n('La première pose doit valoir au moins {min} points d’un coup (ici {n}).', {min: String(this.minOpen(st)), n: String(v)})};
                cards.forEach(c => h.splice(h.indexOf(c), 1));
                A.melds.forEach(m => st.table.push({cards: m.slice().sort((x, y) => x.r - y.r), by: p}));
                if (!st.opened[p]) { st.opened[p] = true; st.openTurn[p] = st.turns; log(st, i18n('{name} pose pour la première fois ({n} points).', {name: nm(st, p), n: String(v)})); }
                else log(st, i18n('{name} pose {n} cartes.', {name: nm(st, p), n: String(cards.length)}));
                if (st.took >= 0 && cards.some(c => c.i === st.took)) st.took = -1;
                return h.length ? {ok: true} : this.endManche(st, p);
            }
            if (a.t === 'lay') {
                if (!st.opened[p]) return {ok: false, msg: i18n('Tu dois d’abord faire ta première pose avant de compléter les combinaisons de la table.')};
                const c = h.find(x => x.i === Number(a.c)), m = st.table[Number(a.m)];
                if (!c || !m) return {ok: false, msg: i18n('Choisis une carte de ta main, puis une combinaison de la table.')};
                if (!fits(m.cards, c)) return {ok: false, msg: i18n('{card} ne va pas sur cette combinaison.', {card: cn(c)})};
                h.splice(h.indexOf(c), 1); m.cards.push(c); m.cards.sort((x, y) => x.r - y.r);
                if (c.i === st.took) st.took = -1;
                log(st, i18n('{name} ajoute {card} sur la table.', {name: nm(st, p), card: cn(c)}));
                return h.length ? {ok: true} : this.endManche(st, p);
            }
            if (a.t !== 'discard') return {ok: false};
            const c = h.find(x => x.i === Number(a.c)); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!this.canDiscard(st, h, c)) return {ok: false, msg: i18n('On ne rejette pas la carte qu’on vient de prendre sur la défausse.')};
            h.splice(h.indexOf(c), 1); st.discard.push(c); st.turns++;
            log(st, i18n('{name} jette {card}.', {name: nm(st, p), card: cn(c)}));
            if (!h.length) return this.endManche(st, p);
            if (st.turns >= 120 * st.n) return this.endManche(st, -1);
            st.turn = (p + 1) % st.n; st.phase = 'draw'; st.took = -1; return {ok: true};
        },
        /** fin de manche : w a vidé sa main (ou -1 : pioche épuisée) ; chacun compte ses cartes, double si w a tout posé d'un coup (« rami sec ») */
        endManche(st, w) {
            // rami sec : la première pose faite pendant ce même tour (turns compte les défausses : +1 si l'on sort en jetant)
            const dbl = w >= 0 && st.openTurn[w] >= 0 && st.openTurn[w] >= st.turns - 1;
            const pts = st.hands.map((h, q) => (q === w ? 0 : sum(h.map(val)) * (dbl ? 2 : 1)));
            pts.forEach((v, q) => { st.total[q] += v; });
            st.lastScore = pts; st.phase = 'end'; st.result = {w, sec: !!dbl, hands: st.hands.map(h => h.slice())};
            log(st, w < 0 ? i18n('Plus de cartes à piocher : la manche s’arrête, chacun compte ses cartes.') : dbl ? i18n('Rami sec ! {name} pose tout d’un coup : les autres paient double.', {name: nm(st, w)}) : i18n('{name} n’a plus de cartes : il gagne la manche.', {name: nm(st, w)}));
            if (Math.max(...st.total) >= this.limit(st) || st.manche >= 30) {
                const best = Math.min(...st.total); st.winner = st.total.indexOf(best); st.over = true; st.phase = 'over';
                log(st, i18n('{name} a le moins de points : gagné !', {name: nm(st, st.winner)}));
            }
            return {ok: true};
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], L = this.legal(st);
            if (st.phase === 'draw') {
                const top = st.discard[st.discard.length - 1];
                if (!top) return {t: 'draw', from: 'stock'};
                if (lvl === 'facile') return Rr() < 0.25 ? {t: 'draw', from: 'discard'} : {t: 'draw', from: 'stock'};
                const onTable = st.opened[p] && st.table.some(m => fits(m.cards, top));
                const dead = cards => sum(arrange(cards).dead.map(val));
                const now = dead(h), withTop = dead(h.concat([top]));
                return onTable || withTop < now - (lvl === 'difficile' ? 0 : 2) ? {t: 'draw', from: 'discard'} : {t: 'draw', from: 'stock'};
            }
            const melds = L.filter(a => a.t === 'meld'), lays = L.filter(a => a.t === 'lay'), discards = L.filter(a => a.t === 'discard');
            // poser : la première pose dès qu'elle est possible (le facile hésite), puis toutes ses combinaisons et ses cartes sur la table
            if (melds.length && !(lvl === 'facile' && Rr() < 0.3)) {
                if (!st.opened[p]) return melds[0];
                const best = arrange(h).melds.map(m => m.map(c => c.i).sort((x, y) => x - y).join(','));
                return melds.find(a => best.includes(a.cards.slice().sort((x, y) => x - y).join(','))) || melds[0];
            }
            if (lays.length && !(lvl === 'facile' && Rr() < 0.3)) return lays[0];
            // jeter : la carte qui laisse le moins de points seuls (la plus chère à égalité) ; difficile : pas une carte que les autres peuvent poser
            const scored = discards.map(a => { const c = h.find(x => x.i === a.c), rest = h.filter(x => x !== c); return {a, dw: sum(arrange(rest).dead.map(val)), v: val(c), gift: st.table.some(m => fits(m.cards, c)) ? 1 : 0}; });
            scored.sort((x, y) => (lvl === 'difficile' ? x.gift - y.gift : 0) || x.dw - y.dw || y.v - x.v);
            if (lvl === 'facile') return scored[Math.min(scored.length - 1, Math.floor(Rr() * 3))].a;
            return scored[0].a;
        },
        score: st => st.total.slice(),
        arrange, isMeld, fits,
    };

    const add = C().add;
    add({k: 'whist', name: 'Whist', icon: '🎩', E: whist, players: [4], def: 4, deck: 52, teams: true,
        desc: 'À quatre, en deux équipes : toi et Nord contre Ouest et Est. 13 cartes chacun, l’atout est la dernière carte du donneur : fais plus de six levées.',
        rules: ['À quatre, 52 cartes, 13 chacun. Toi et Nord (en face) contre Ouest et Est. L’As est la plus forte, puis le Roi, la Dame, le Valet, le 10… jusqu’au 2.',
            'L’atout : la dernière carte distribuée, celle du donneur, est montrée à tous ; sa couleur est l’atout pour toute la donne.',
            'Le joueur à gauche du donneur commence. Il faut fournir la couleur demandée ; si tu n’en as pas, tu joues ce que tu veux : un atout (tu coupes) ou une autre carte.',
            'Le plus fort atout ramasse la levée ; sans atout, la plus forte carte de la couleur demandée. Celui qui ramasse commence la levée suivante.',
            'À la fin de la donne, l’équipe qui a fait plus de six levées marque un point par levée au-delà de six (8 levées = 2 points).',
            'Les annonces (les honneurs) : l’As, le Roi, la Dame et le Valet d’atout. Une équipe qui en a les quatre marque 4 points de plus ; trois, 2 points. Elles sont annoncées toutes seules au début de la donne.',
            'La première équipe à 5 points (whist court) ou à 10 points gagne la partie.']});
    add({k: 'manille', name: 'Manille', icon: '🔟', E: manille, players: [4], def: 4, deck: 32, teams: true,
        desc: 'Le jeu de plis du Sud-Ouest : à quatre, en deux équipes, 32 cartes ; le 10, la manille, bat tout, puis l’As, le manillon.',
        rules: ['À quatre, 32 cartes (de l’As au 7), 8 chacun. Toi et Nord (en face) contre Ouest et Est.',
            'L’ordre des cartes : le 10 (la manille) est la plus forte, puis l’As (le manillon), le Roi, la Dame, le Valet, le 9, le 8 et le 7.',
            'L’atout : la dernière carte du donneur est montrée à tous ; sa couleur est l’atout.',
            'Il faut fournir la couleur demandée. Si ton partenaire tient le pli, tu joues la carte de ton choix dans la couleur (ou n’importe quelle carte si tu n’en as pas).',
            'Si c’est l’adversaire qui tient le pli, il faut monter (jouer plus fort) si tu peux ; si tu n’as pas la couleur, il faut couper avec un atout, et surcouper si un atout est déjà posé et que tu peux.',
            'Les points des cartes ramassées : manille 5, manillon 4, Roi 3, Dame 2, Valet 1 ; les autres rien (60 points en tout).',
            'À la fin de la donne, l’équipe qui a plus de 30 points marque ce qu’elle a au-dessus de 30. La première équipe à 34 points (ou 68) gagne la partie.']});
    add({k: 'rami13', name: 'Rami à poser', icon: '🀄', E: rami, players: [2, 3, 4], def: 3, deck: 0,
        desc: 'Le rami de famille à 13 cartes : pose tes brelans et tes suites sur la table, complète ceux des autres, et vide ta main le premier.',
        rules: ['De 2 à 4 joueurs, 13 cartes chacun : un jeu de 52 cartes à deux, deux jeux à trois ou à quatre. Une carte retournée commence la défausse, le reste fait la pioche.',
            'À ton tour : prends la carte du dessus de la pioche ou de la défausse ; pose des combinaisons si tu veux ; puis jette une carte sur la défausse (pas celle que tu viens d’y prendre).',
            'Les combinaisons, comme au Rami (gin) : un brelan ou un carré (3 ou 4 cartes de même valeur, de couleurs différentes) ; une suite de 3 cartes ou plus dans la même couleur (l’As est en bas : As-2-3).',
            'La première pose : tes combinaisons doivent valoir au moins 51 points d’un coup (As 1, figures 10, les autres leur valeur) — ou 30 points, au choix avant la partie.',
            'Après ta première pose, tu peux ajouter tes cartes sur toutes les combinaisons de la table, les tiennes comme celles des autres.',
            'Le premier qui n’a plus de cartes (en posant ou en jetant la dernière) gagne la manche. Les autres comptent leurs cartes en pénalité. Rami sec (tout posé d’un coup, sans avoir rien posé avant) : les autres paient double.',
            'Pioche vide : la défausse mélangée la remplace. Dès que quelqu’un atteint 100 points de pénalité (ou 200), celui qui en a le moins gagne. Pas de joker dans cette version.']});
})();
