/* LCNDA — 🂡 Jeux de cartes à plusieurs, quatrième série : Piquet, Écarté, Barbu. Les règles, sans écran
 * (testées dans Node : tests/test-jeux-cartes4.js). Ils s'ajoutent à la liste de app-jeu-cartes-regles.js (LCNDA_CARTES.add) :
 * même création (create), mêmes coups (legal, play, ai, hint, next), même hasard (même graine = même donne).
 * La table qui les montre est dans app-jeu-cartes4.js.
 *
 * Une carte : {r, s, i} (r 1..13 de l'As au Roi, s 0..3 ♥ ♦ ♠ ♣). Piquet et Écarté : 32 cartes (deck32) ; Barbu : 52 cartes.
 * Réglages (st.opts) : Piquet {deals: 6|2} · Écarté {target: 5|10} · Barbu {len: 'complet'|'court'}.
 * Actions : Piquet {t: 'discard', cards: [i…]} (l'écart, puis on reprend autant de cartes au talon) · {t: 'play', c}
 *   — Écarté {t: 'propose'} · {t: 'jouer'} · {t: 'accept'} · {t: 'refuse'} · {t: 'discard', cards} · {t: 'play', c}
 *   — Barbu {t: 'contract', c: 'plis'|'coeurs'|'dames'|'roi'|'derniers'|'atout'|'domino', s (la couleur d'atout)} · {t: 'play', c} · {t: 'pass'} (domino).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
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
    const pick = (v, list, d) => (list.includes(v) ? v : list.includes(Number(v)) ? Number(v) : d);
    const SORT = [2, 0, 3, 1];
    const HI = c => (c.r === 1 ? 14 : c.r); // l'As en haut
    const argmax = l => l.indexOf(Math.max(...l));
    /** une liste de cartes choisies dans la main (ids sans doublon, toutes dans la main) — sinon null */
    const chosen = (h, ids) => { if (!Array.isArray(ids)) return null; const n = ids.map(Number); if (new Set(n).size !== n.length) return null; const cards = n.map(i => h.find(c => c.i === i)); return cards.every(Boolean) ? cards : null; };

    /* ═══════════ 1. 🎴 Piquet ═══════════
     * À deux, 32 cartes, 12 chacun, 8 au talon. Le premier (celui qui ne donne pas) écarte de 1 à 5 cartes et en reprend autant ;
     * le second jusqu'à ce qui reste. Puis les annonces : le point (la plus longue couleur), la séquence (3 cartes qui se suivent ou plus),
     * le brelan ou le quatorze (3 ou 4 As, Rois, Dames, Valets ou 10). Puis 12 levées sans atout. Pic, repic, capot ; partie en 6 donnes. */
    const PIP = c => (c.r === 1 ? 11 : c.r >= 11 ? 10 : c.r);
    const SEQV = n => (n >= 5 ? n + 10 : n);
    const SEQ_NAME = ['', '', '', 'tierce', 'quatrième', 'quinte', 'sixième', 'septième', 'huitième'];
    /** les annonces d'une main : {point, seqs, seq, sets, set} (les meilleures sont seq et set) */
    function pqHand(h) {
        let point = null; const seqs = [], sets = [];
        for (let s = 0; s < 4; s++) {
            const l = h.filter(c => c.s === s); if (!l.length) continue;
            const v = {s, n: l.length, pip: sum(l.map(PIP))};
            if (!point || v.n > point.n || (v.n === point.n && v.pip > point.pip)) point = v;
            const pw = l.map(HI).sort((a, b) => a - b);
            let a = 0; for (let k = 1; k <= pw.length; k++) if (k === pw.length || pw[k] !== pw[k - 1] + 1) { if (k - a >= 3) seqs.push({s, n: k - a, top: pw[k - 1]}); a = k; }
        }
        for (const r of [1, 13, 12, 11, 10]) { const n = h.filter(c => c.r === r).length; if (n >= 3) sets.push({r, n, pw: r === 1 ? 14 : r}); }
        const best = (l, f) => l.reduce((b, x) => (!b || f(x) > f(b) ? x : b), null);
        return {point, seqs, seq: best(seqs, x => x.n * 100 + x.top), sets, set: best(sets, x => x.n * 100 + x.pw)};
    }
    /** qui gagne une annonce : 0, 1, ou -1 (égalité, personne) */
    const pqCmp = (a, b, f) => (!a && !b ? -1 : !b ? 0 : !a ? 1 : f(a) > f(b) ? 0 : f(b) > f(a) ? 1 : -1);
    const piquet = {
        min: 2, max: 2, two: true,
        deals: st => pick(st.opts?.deals, [6, 2], 6),
        deal(st) {
            if (st.manche === 1) st.total = [0, 0];
            st.dealer = st.manche % 2; st.elder = 1 - st.dealer;
            const d = shuffle(C().deck32(), R(st)); st.hands = [[], []];
            for (let k = 0; k < 12; k++) st.hands[(st.elder + k) % 2].push(d.shift(), d.shift()); // deux cartes à la fois, comme à la table
            st.talon = d; st.ecart = [[], []]; st.took = [0, 0];
            st.blanche = st.hands.map(h => !h.some(c => c.r >= 11));
            st.sc = [0, 0]; st.declSum = [0, 0]; st.pique = false; st.repique = [false, false]; st.decl = null; st.played = [];
            st.trick = []; st.tc = [0, 0]; st.tricks = 0; st.lastTrick = null; st.detail = null; st.lastScore = null;
            st.hands.forEach(h => h.sort((x, y) => SORT.indexOf(x.s) - SORT.indexOf(y.s) || HI(x) - HI(y)));
            st.phase = 'ecart'; st.turn = st.elder;
            log(st, i18n('Donne {n} : {name} donne ; {other} écarte le premier (de 1 à 5 cartes).', {n: String(st.manche), name: nm(st, st.dealer), other: nm(st, st.elder)}));
        },
        range(st, p) { return p === st.elder ? [1, Math.min(5, st.talon.length)] : [0, st.talon.length]; },
        allowed(st, h) { if (!st.trick.length) return h.slice(); const s = st.trick[0].c.s, f = h.filter(c => c.s === s); return f.length ? f : h.slice(); },
        legal(st) {
            if (st.phase === 'ecart') { const out = [{t: 'discard', cards: this.ecartChoice(st, st.turn, 'difficile')}]; if (st.turn !== st.elder) out.push({t: 'discard', cards: []}); return out; }
            if (st.phase !== 'play') return [];
            return this.allowed(st, st.hands[st.turn]).map(c => ({t: 'play', c: c.i}));
        },
        /** ajouter des points ; le pic : le premier arrive à 30 (annonces + jeu) avant que l'autre ait marqué quoi que ce soit */
        add(st, p, n) {
            if (!n) return; const before = st.sc[p]; st.sc[p] += n;
            const y = 1 - st.elder;
            if (p === st.elder && !st.pique && !st.repique[p] && st.sc[y] === 0 && before < 30 && st.sc[p] >= 30) { st.pique = true; st.sc[p] += 30; log(st, i18n('Pic ! {name} arrive à 30 avant que l’autre marque : +30.', {name: nm(st, p)})); }
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'ecart') {
                if (a.t !== 'discard') return {ok: false, msg: i18n('Choisis d’abord les cartes à écarter.')};
                const cards = chosen(h, a.cards), [lo, hi] = this.range(st, p);
                if (!cards) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
                if (cards.length < lo || cards.length > hi) return {ok: false, msg: lo ? i18n('Écarte de {a} à {b} cartes.', {a: String(lo), b: String(hi)}) : i18n('Écarte au plus {n} cartes.', {n: String(hi)})};
                cards.forEach(c => h.splice(h.indexOf(c), 1)); st.ecart[p] = cards;
                for (let k = 0; k < cards.length; k++) h.push(st.talon.shift());
                st.took[p] = cards.length; h.sort((x, y) => SORT.indexOf(x.s) - SORT.indexOf(y.s) || HI(x) - HI(y));
                log(st, cards.length > 1 ? i18n('{name} échange {n} cartes.', {name: nm(st, p), n: String(cards.length)}) : cards.length ? i18n('{name} échange une carte.', {name: nm(st, p)}) : i18n('{name} garde sa main.', {name: nm(st, p)}));
                if (p === st.elder) { st.turn = 1 - p; return {ok: true}; }
                this.startPlay(st); return {ok: true};
            }
            if (st.phase !== 'play' || a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c);
            if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!this.allowed(st, h).includes(c)) return {ok: false, msg: i18n('Il faut fournir du {suit}.', {suit: sn(st.trick[0].c.s)})};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c}); st.played.push(c.i);
            if (st.trick.length === 1) { this.add(st, p, 1); st.turn = 1 - p; return {ok: true}; }
            const [l, f] = st.trick, w = f.c.s === l.c.s && HI(f.c) > HI(l.c) ? f.p : l.p;
            if (w !== l.p) this.add(st, w, 1);
            st.tc[w]++; st.tricks++; st.lastTrick = {cards: st.trick.slice(), winner: w}; st.trick = [];
            log(st, i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            if (st.tricks === 12) { this.add(st, w, 1); return this.endManche(st, w); }
            st.turn = w; return {ok: true};
        },
        /** les annonces, comptées toutes seules après l'écart */
        startPlay(st) {
            const A = st.hands.map(pqHand), D = {blanche: st.blanche.slice(), point: null, seq: null, set: null};
            const decl = [0, 0];
            st.blanche.forEach((b, p) => { if (b) { decl[p] += 10; log(st, i18n('Carte blanche (aucune figure) : {name} marque 10.', {name: nm(st, p)})); } });
            let w = pqCmp(A[0].point, A[1].point, x => x.n * 1000 + x.pip);
            if (w >= 0) { decl[w] += A[w].point.n; D.point = {w, n: A[w].point.n, s: A[w].point.s}; log(st, i18n('Le point : {name}, {n} cartes à {sym} ({n} points).', {name: nm(st, w), n: String(A[w].point.n), sym: SUIT[A[w].point.s]})); }
            w = pqCmp(A[0].seq, A[1].seq, x => x.n * 100 + x.top);
            if (w >= 0) { const v = sum(A[w].seqs.map(x => SEQV(x.n))); decl[w] += v; D.seq = {w, list: A[w].seqs, v}; log(st, i18n('La séquence : {name}, {what} ({n} points).', {name: nm(st, w), what: A[w].seqs.map(x => `${i18n(SEQ_NAME[Math.min(8, x.n)])} ${SUIT[x.s]}`).join(', '), n: String(v)})); }
            w = pqCmp(A[0].set, A[1].set, x => x.n * 100 + x.pw);
            if (w >= 0) { const v = sum(A[w].sets.map(x => (x.n === 4 ? 14 : 3))); decl[w] += v; D.set = {w, list: A[w].sets, v}; log(st, i18n('Brelans et quatorzes : {name} ({n} points).', {name: nm(st, w), n: String(v)})); }
            if (!D.point && !D.seq && !D.set && !st.blanche.some(Boolean)) log(st, i18n('Aucune annonce ne marque.'));
            st.sc = decl.slice(); st.declSum = decl.slice();
            [0, 1].forEach(p => { if (decl[p] >= 30 && decl[1 - p] === 0) { st.repique[p] = true; st.sc[p] += 60; log(st, i18n('Repic ! {name} fait 30 avec ses seules annonces : +60.', {name: nm(st, p)})); } });
            st.decl = D; st.phase = 'play'; st.turn = st.elder; st.trick = [];
        },
        endManche(st) {
            const tc = st.tc, w = tc[0] > tc[1] ? 0 : tc[1] > tc[0] ? 1 : -1;
            if (w >= 0) { if (tc[w] === 12) { st.sc[w] += 40; log(st, i18n('Capot ! {name} fait les 12 levées : +40.', {name: nm(st, w)})); } else { st.sc[w] += 10; log(st, i18n('Les cartes : {name} fait {n} levées, +10.', {name: nm(st, w), n: String(tc[w])})); } }
            else log(st, i18n('Six levées chacun : les cartes sont partagées.'));
            st.lastScore = st.sc.slice(); st.total[0] += st.sc[0]; st.total[1] += st.sc[1];
            st.detail = {tricks: tc.slice(), decl: st.declSum.slice(), pique: st.pique, repique: st.repique.slice()};
            st.phase = 'end';
            const N = this.deals(st);
            if ((st.manche >= N && st.total[0] !== st.total[1]) || st.manche >= N + 2) {
                const win = st.total[0] >= st.total[1] ? 0 : 1, lose = 1 - win, rub = st.total[lose] < 100;
                st.final = {win, rubicon: rub, pts: rub ? st.total[0] + st.total[1] + 100 : st.total[win] - st.total[lose] + 100};
                st.winner = win; st.over = true; st.phase = 'over';
                log(st, rub ? i18n('{name} gagne la partie ; l’autre n’a pas 100 points (rubicon) : {n} points.', {name: nm(st, win), n: String(st.final.pts)}) : i18n('{name} gagne la partie : {n} points.', {name: nm(st, win), n: String(st.final.pts)}));
            }
            return {ok: true};
        },
        /** l'écart : les cartes qui servent le moins (le facile au hasard) */
        ecartChoice(st, p, lvl, Rr) {
            const h = st.hands[p], [lo, hi] = this.range(st, p);
            if (lvl === 'facile' && Rr) { const n = lo + Math.floor(Rr() * (hi - lo + 1)); return shuffle(h, Rr).slice(0, n).map(c => c.i); }
            const len = s => h.filter(c => c.s === s).length, same = r => h.filter(c => c.r === r).length;
            const near = c => h.filter(x => x.s === c.s && Math.abs(HI(x) - HI(c)) <= 2 && x !== c).length;
            const keep = c => HI(c) + (len(c.s) >= 5 ? 5 : len(c.s) >= 4 ? 2 : 0) + (lvl === 'difficile' ? near(c) * 2 + (HI(c) >= 10 && same(c.r) >= 2 ? 3 * (same(c.r) - 1) : 0) : 0);
            const sorted = h.slice().sort((x, y) => keep(x) - keep(y));
            if (p === st.elder) return sorted.slice(0, hi).map(c => c.i);
            return sorted.filter(c => keep(c) < 11).slice(0, hi).map(c => c.i);
        },
        ai(st, lvl, Rr) {
            if (st.phase === 'ecart') return {t: 'discard', cards: this.ecartChoice(st, st.turn, lvl, Rr)};
            const p = st.turn, h = st.hands[p], L = this.allowed(st, h), play = c => ({t: 'play', c: c.i});
            if (L.length === 1 || (lvl === 'facile' && Rr() < 0.6)) return play(lvl === 'facile' ? pickIn(Rr, L) : L[0]);
            const len = s => h.filter(c => c.s === s).length;
            const gone = new Set([...st.played, ...st.ecart[p].map(c => c.i), ...h.map(c => c.i)]);
            const isMaster = c => C().deck32().filter(x => x.s === c.s && !gone.has(x.i)).every(x => HI(x) < HI(c));
            if (!st.trick.length) {
                if (lvl === 'difficile') { const m = L.filter(isMaster).sort((x, y) => len(y.s) - len(x.s) || HI(y) - HI(x)); if (m.length) return play(m[0]); }
                else { const a = L.find(c => c.r === 1); if (a) return play(a); }
                const longS = L.slice().sort((x, y) => len(y.s) - len(x.s) || HI(x) - HI(y)); return play(longS[0]);
            }
            const led = st.trick[0].c, win = L.filter(c => c.s === led.s && HI(c) > HI(led)).sort((x, y) => HI(x) - HI(y));
            if (win.length) return play(win[0]);
            // perdre le pli : la plus petite carte (le difficile garde ses cartes maîtresses et sa longue couleur)
            const low = L.slice().sort((x, y) => (lvl === 'difficile' ? (isMaster(x) - isMaster(y)) * 100 + (len(x.s) - len(y.s)) * 3 : 0) + HI(x) - HI(y));
            return play(low[0]);
        },
        score: st => st.total.slice(),
        hand: pqHand, seqv: SEQV,
    };

    /* ═══════════ 2. 👑 Écarté ═══════════
     * À deux, 32 cartes : le Roi est la plus forte, puis la Dame, le Valet, l'As, le 10, le 9, le 8, le 7. Cinq cartes chacun,
     * la onzième retournée donne l'atout (un Roi retourné : 1 point au donneur). On peut proposer d'échanger des cartes ;
     * le Roi d'atout s'annonce (1 point). Il faut fournir, et prendre le pli si on peut. 3 ou 4 levées : 1 point ; les 5 (la vole) : 2. */
    const EP = {13: 8, 12: 7, 11: 6, 1: 5, 10: 4, 9: 3, 8: 2, 7: 1};
    const epw = c => EP[c.r];
    const ecarte = {
        min: 2, max: 2, two: true, pow: epw,
        goal: st => pick(st.opts?.target, [5, 10], 5),
        deal(st) {
            if (st.manche === 1) st.total = [0, 0];
            st.dealer = st.manche % 2; st.nd = 1 - st.dealer;
            const d = shuffle(C().deck32(), R(st)); st.hands = [[], []];
            for (let k = 0; k < 5; k++) { st.hands[st.nd].push(d.shift()); st.hands[st.dealer].push(d.shift()); }
            st.turned = d.shift(); st.trump = st.turned.s; st.talon = d;
            st.forced = -1; st.exchanges = 0; st.trick = []; st.tc = [0, 0]; st.tricks = 0; st.lastTrick = null; st.detail = null; st.lastScore = null; st.king = -1; st.played = [];
            this.sort(st);
            st.phase = 'propose'; st.turn = st.nd;
            log(st, i18n('Donne {n} : {name} donne ; l’atout est {sym} {suit} ({card}).', {n: String(st.manche), name: nm(st, st.dealer), sym: SUIT[st.trump], suit: sn(st.trump), card: cn(st.turned)}));
            if (st.turned.r === 13) { st.total[st.dealer]++; log(st, i18n('Le Roi est retourné : 1 point pour {name}.', {name: nm(st, st.dealer)})); }
        },
        sort(st) { const T = st.trump; st.hands.forEach(h => h.sort((x, y) => (x.s === T) - (y.s === T) || SORT.indexOf(x.s) - SORT.indexOf(y.s) || epw(x) - epw(y))); },
        range(st, p) { return p === st.nd ? [1, Math.min(5, st.talon.length - 1)] : [st.talon.length ? 1 : 0, Math.min(5, st.talon.length)]; },
        allowed(st, h) {
            if (!st.trick.length) return h.slice();
            const led = st.trick[0].c, f = h.filter(c => c.s === led.s);
            if (f.length) { const over = f.filter(c => epw(c) > epw(led)); return over.length ? over : f; }
            const tr = h.filter(c => c.s === st.trump); return tr.length ? tr : h.slice();
        },
        why(st, h) { const s = st.trick[0].c.s; return h.some(c => c.s === s) ? i18n('Il faut fournir du {suit}, et prendre le pli (jouer plus fort) si tu peux.', {suit: sn(s)}) : i18n('Tu n’as pas de {suit} : il faut couper avec un atout.', {suit: sn(s)}); },
        legal(st) {
            const p = st.turn;
            if (st.phase === 'propose') return (st.talon.length >= 2 ? [{t: 'propose'}] : []).concat([{t: 'jouer'}]);
            if (st.phase === 'answer') return [{t: 'accept'}, {t: 'refuse'}];
            if (st.phase === 'ecart') return [{t: 'discard', cards: this.ecartChoice(st, p, 'difficile')}];
            if (st.phase !== 'play') return [];
            return this.allowed(st, st.hands[p]).map(c => ({t: 'play', c: c.i}));
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'propose') {
                if (a.t === 'propose' && st.talon.length >= 2) { st.phase = 'answer'; st.turn = st.dealer; log(st, i18n('{name} propose d’échanger des cartes.', {name: nm(st, p)})); return {ok: true}; }
                if (a.t === 'jouer') {
                    if (!st.exchanges) { st.forced = p; log(st, i18n('{name} joue sans proposer : il doit faire 3 levées, sinon l’autre marque 2 points.', {name: nm(st, p)})); }
                    else log(st, i18n('{name} joue.', {name: nm(st, p)}));
                    this.startPlay(st); return {ok: true};
                }
                return {ok: false, msg: i18n('Propose un échange, ou joue avec ces cartes.')};
            }
            if (st.phase === 'answer') {
                if (a.t === 'accept') { st.phase = 'ecart'; st.turn = st.nd; log(st, i18n('{name} accepte.', {name: nm(st, p)})); return {ok: true}; }
                if (a.t === 'refuse') {
                    if (!st.exchanges) { st.forced = p; log(st, i18n('{name} refuse : il doit faire 3 levées, sinon l’autre marque 2 points.', {name: nm(st, p)})); }
                    else log(st, i18n('{name} refuse.', {name: nm(st, p)}));
                    this.startPlay(st); return {ok: true};
                }
                return {ok: false, msg: i18n('Accepte ou refuse l’échange.')};
            }
            if (st.phase === 'ecart') {
                if (a.t !== 'discard') return {ok: false, msg: i18n('Choisis d’abord les cartes à écarter.')};
                const cards = chosen(h, a.cards), [lo, hi] = this.range(st, p);
                if (!cards) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
                if (cards.length < lo || cards.length > hi) return {ok: false, msg: i18n('Écarte de {a} à {b} cartes.', {a: String(lo), b: String(hi)})};
                cards.forEach(c => { h.splice(h.indexOf(c), 1); st.played.push(c.i); });
                for (let k = 0; k < cards.length; k++) h.push(st.talon.shift());
                this.sort(st); log(st, cards.length > 1 ? i18n('{name} échange {n} cartes.', {name: nm(st, p), n: String(cards.length)}) : i18n('{name} échange une carte.', {name: nm(st, p)}));
                if (p === st.nd) { st.turn = st.dealer; return {ok: true}; }
                st.exchanges++;
                if (st.talon.length >= 2) { st.phase = 'propose'; st.turn = st.nd; } else this.startPlay(st);
                return {ok: true};
            }
            if (st.phase !== 'play' || a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c);
            if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!this.allowed(st, h).includes(c)) return {ok: false, msg: this.why(st, h)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c}); st.played.push(c.i);
            if (st.trick.length === 1) { st.turn = 1 - p; return {ok: true}; }
            const [l, f] = st.trick, T = st.trump;
            const w = (f.c.s === l.c.s && epw(f.c) > epw(l.c)) || (f.c.s === T && l.c.s !== T) ? f.p : l.p;
            st.tc[w]++; st.tricks++; st.lastTrick = {cards: st.trick.slice(), winner: w}; st.trick = [];
            log(st, i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            if (st.tricks === 5) return this.endManche(st);
            st.turn = w; return {ok: true};
        },
        startPlay(st) {
            const T = st.trump;
            for (const p of [st.nd, st.dealer]) if (st.hands[p].some(c => c.s === T && c.r === 13)) { st.king = p; st.total[p]++; log(st, i18n('{name} annonce le Roi d’atout : 1 point.', {name: nm(st, p)})); }
            st.phase = 'play'; st.turn = st.nd; st.trick = [];
        },
        endManche(st) {
            const w = st.tc[0] >= 3 ? 0 : 1, vole = st.tc[w] === 5;
            let pts = vole ? 2 : 1; if (st.forced >= 0 && st.forced !== w) pts = 2;
            st.total[w] += pts; st.lastScore = [0, 0]; st.lastScore[w] = pts;
            st.detail = {tricks: st.tc.slice(), w, pts, vole, forced: st.forced, king: st.king};
            log(st, vole ? i18n('La vole ! {name} fait les 5 levées : 2 points.', {name: nm(st, w)}) : pts === 2 ? i18n('{name} fait {n} levées : 2 points (l’autre jouait sans échanger).', {name: nm(st, w), n: String(st.tc[w])}) : i18n('{name} fait {n} levées : 1 point.', {name: nm(st, w), n: String(st.tc[w])}));
            st.phase = 'end';
            if (Math.max(...st.total) >= this.goal(st) || st.manche >= 200) {
                st.winner = st.total[w] >= this.goal(st) || st.total[w] >= st.total[1 - w] ? w : 1 - w; st.over = true; st.phase = 'over';
                log(st, i18n('{name} gagne la partie.', {name: nm(st, st.winner)}));
            }
            return {ok: true};
        },
        /** ce que vaut une main de cinq cartes (une idée des levées) */
        strength(h, T) {
            const TV = {13: 1, 12: 0.9, 11: 0.85, 1: 0.75, 10: 0.62, 9: 0.56, 8: 0.5, 7: 0.45}, OV = {13: 0.75, 12: 0.35, 11: 0.2, 1: 0.1};
            const nt = h.filter(c => c.s === T).length;
            return sum(h.map(c => (c.s === T ? TV[c.r] : OV[c.r] || 0))) + (nt >= 3 ? 0.3 : 0);
        },
        ecartChoice(st, p, lvl, Rr) {
            const h = st.hands[p], T = st.trump, [lo, hi] = this.range(st, p);
            if (hi <= 0) return [];
            if (lvl === 'facile' && Rr) { const n = lo + Math.floor(Rr() * (hi - lo + 1)); return shuffle(h, Rr).slice(0, n).map(c => c.i); }
            const keep = c => c.s === T || c.r === 13 || (lvl === 'difficile' && c.r === 12 && h.some(x => x.s === c.s && x.r === 13));
            const v = c => (c.s === T ? 20 : 0) + epw(c);
            let out = h.filter(c => !keep(c)).sort((x, y) => v(x) - v(y));
            if (out.length < lo) out = h.slice().sort((x, y) => v(x) - v(y)).slice(0, lo);
            return out.slice(0, hi).map(c => c.i);
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], T = st.trump, e = this.strength(h, T);
            if (st.phase === 'propose') { const canP = st.talon.length >= 2; if (!canP) return {t: 'jouer'}; if (lvl === 'facile') return Rr() < 0.5 ? {t: 'jouer'} : {t: 'propose'}; return e >= (lvl === 'difficile' ? 2.45 : 2.7) ? {t: 'jouer'} : {t: 'propose'}; }
            if (st.phase === 'answer') { if (lvl === 'facile') return Rr() < 0.5 ? {t: 'refuse'} : {t: 'accept'}; return e >= (lvl === 'difficile' ? 2.55 : 2.8) ? {t: 'refuse'} : {t: 'accept'}; }
            if (st.phase === 'ecart') return {t: 'discard', cards: this.ecartChoice(st, p, lvl, Rr)};
            const L = this.allowed(st, h), play = c => ({t: 'play', c: c.i});
            if (L.length === 1 || (lvl === 'facile' && Rr() < 0.6)) return play(lvl === 'facile' ? pickIn(Rr, L) : L[0]);
            const v = c => (c.s === T ? 10 : 0) + epw(c);
            if (!st.trick.length) {
                const tr = L.filter(c => c.s === T).sort((x, y) => epw(y) - epw(x));
                if (lvl === 'difficile') {
                    // le Roi d'atout, ou la plus forte qui reste : on fait tomber les atouts ; sinon un Roi ; sinon la plus petite
                    const gone = new Set([...st.played, ...h.map(c => c.i), st.turned.i]);
                    const topT = tr.length && C().deck32().filter(x => x.s === T && !gone.has(x.i)).every(x => epw(x) < epw(tr[0]));
                    if (topT || tr.length >= 3) return play(tr[0]);
                } else if (tr.length >= 2 && epw(tr[0]) >= 7) return play(tr[0]);
                const k = L.find(c => c.r === 13 && c.s !== T); if (k) return play(k);
                return play(L.slice().sort((x, y) => v(x) - v(y))[0]);
            }
            const led = st.trick[0].c, win = L.filter(c => (c.s === led.s && epw(c) > epw(led)) || (c.s === T && led.s !== T)).sort((x, y) => v(x) - v(y));
            return play(win.length ? win[0] : L.slice().sort((x, y) => v(x) - v(y))[0]);
        },
        score: st => st.total.slice(),
    };

    /* ═══════════ 3. 🧔 Barbu ═══════════
     * À quatre, 52 cartes, chacun pour soi. À chaque donne, le donneur choisit un des 7 contrats (chacun une fois) et entame :
     * pas de plis, pas de cœurs, pas de dames, pas le Roi de cœur (le barbu), pas les deux derniers plis, l'atout, la réussite (domino). */
    const BC = ['plis', 'coeurs', 'dames', 'roi', 'derniers', 'atout', 'domino'];
    const BNAME = {plis: 'Pas de plis', coeurs: 'Pas de cœurs', dames: 'Pas de dames', roi: 'Pas le Roi de cœur', derniers: 'Pas les deux derniers plis', atout: 'Atout', domino: 'Réussite (domino)'};
    const DOM_PTS = [40, 20, 10, 0], DS = 11; // la réussite part des Valets
    const isKH = c => c.s === 0 && c.r === 13;
    const barbu = {
        min: 4, max: 4, BC, BNAME, DOM_PTS,
        len: st => (st.opts?.len === 'court' ? 'court' : 'complet'),
        deals(st) { return this.len(st) === 'court' ? 7 : 28; },
        remaining(st, p) { const used = this.len(st) === 'court' ? st.used : st.used[p]; return BC.filter(k => !used.includes(k)); },
        cname: (k, s) => (k === 'atout' && s >= 0 ? i18n('Atout {sym} {suit}', {sym: SUIT[s], suit: sn(s)}) : i18n(BNAME[k])),
        deal(st) {
            if (st.manche === 1) { st.total = [0, 0, 0, 0]; st.used = this.len(st) === 'court' ? [] : [[], [], [], []]; }
            st.dealer = (st.manche - 1) % 4;
            const d = shuffle(C().deck52(), R(st)); st.hands = [[], [], [], []];
            for (let k = 0; k < 13; k++) for (let q = 1; q <= 4; q++) st.hands[(st.dealer + q) % 4].push(d.shift());
            st.hands.forEach(h => h.sort((x, y) => SORT.indexOf(x.s) - SORT.indexOf(y.s) || HI(x) - HI(y)));
            st.contract = null; st.trump = -1; st.trick = []; st.tricks = 0; st.taken = [[], [], [], []]; st.tc = [0, 0, 0, 0]; st.tw = []; st.lastTrick = null;
            st.dom = null; st.out = []; st.lastScore = null; st.detail = null; st.played = [];
            st.phase = 'contract'; st.turn = st.dealer;
            log(st, i18n('Donne {n} : {name} choisit le contrat.', {n: String(st.manche), name: nm(st, st.dealer)}));
        },
        allowed(st, h) {
            const K = st.contract;
            if (!st.trick.length) { if (K === 'coeurs' || K === 'roi') { const o = h.filter(c => c.s !== 0); if (o.length) return o; } return h.slice(); }
            const s = st.trick[0].c.s, f = h.filter(c => c.s === s); if (f.length) return f;
            if (K === 'roi') { const k = h.find(isKH); if (k) return [k]; }
            if (K === 'atout') { const T = st.trump, tr = h.filter(c => c.s === T); if (tr.length) { const m = this.master(st); if (m.c.s === T) { const o = tr.filter(c => HI(c) > HI(m.c)); if (o.length) return o; } return tr; } }
            return h.slice();
        },
        why(st, h) {
            if (!st.trick.length) return i18n('On n’entame pas à cœur tant qu’on a d’autres couleurs.');
            const s = st.trick[0].c.s;
            if (h.some(c => c.s === s)) return i18n('Il faut fournir du {suit}.', {suit: sn(s)});
            if (st.contract === 'roi') return i18n('Tu n’as pas de {suit} : tu dois te défausser du Roi de cœur.', {suit: sn(s)});
            return i18n('Tu n’as pas de {suit} : il faut couper avec un atout (et surcouper si tu peux).', {suit: sn(s)});
        },
        master(st) { const s = st.trick[0].c.s, T = st.trump; let b = null; st.trick.forEach(x => { if (x.c.s !== s && x.c.s !== T) return; const v = (x.c.s === T && T >= 0 ? 100 : 0) + HI(x.c); if (!b || v > b.v) b = {...x, v}; }); return b; },
        canDom(st, c) { const d = st.dom[c.s], v = HI(c); return d ? v === d.hi + 1 || v === d.lo - 1 : v === DS; },
        legal(st) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'contract') return this.remaining(st, p).flatMap(k => (k === 'atout' ? [0, 1, 2, 3].map(s => ({t: 'contract', c: k, s})) : [{t: 'contract', c: k}]));
            if (st.phase === 'domino') { const L = h.filter(c => this.canDom(st, c)).map(c => ({t: 'play', c: c.i})); return L.length ? L : [{t: 'pass'}]; }
            if (st.phase !== 'play') return [];
            return this.allowed(st, h).map(c => ({t: 'play', c: c.i}));
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'contract') {
                if (a.t !== 'contract' || !this.remaining(st, p).includes(a.c)) return {ok: false, msg: i18n('Choisis un des contrats qui restent.')};
                const s = a.c === 'atout' ? Number(a.s) : -1; if (a.c === 'atout' && !(s >= 0 && s <= 3)) return {ok: false, msg: i18n('Choisis la couleur d’atout.')};
                (this.len(st) === 'court' ? st.used : st.used[p]).push(a.c);
                st.contract = a.c; st.trump = s;
                log(st, i18n('{name} choisit : {what}.', {name: nm(st, p), what: this.cname(a.c, s)}));
                if (a.c === 'domino') { st.phase = 'domino'; st.dom = [null, null, null, null]; st.out = []; }
                else { st.phase = 'play'; st.leader = p; }
                if (s >= 0) st.hands.forEach(hh => hh.sort((x, y) => (x.s === s) - (y.s === s) || SORT.indexOf(x.s) - SORT.indexOf(y.s) || HI(x) - HI(y)));
                st.turn = p; return {ok: true};
            }
            if (st.phase === 'domino') {
                const next = () => { let q = p; for (let k = 0; k < 4; k++) { q = (q + 1) % 4; if (!st.out.includes(q)) break; } st.turn = q; };
                if (a.t === 'pass') {
                    if (h.some(c => this.canDom(st, c))) return {ok: false, msg: i18n('Tu peux poser une carte : on ne passe que si on ne peut pas.')};
                    log(st, i18n('{name} passe.', {name: nm(st, p)})); next(); return {ok: true};
                }
                const c = a.t === 'play' ? h.find(x => x.i === a.c) : null;
                if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
                if (!this.canDom(st, c)) return {ok: false, msg: i18n('Cette carte ne se pose pas : un Valet ouvre une couleur, puis on monte ou on descend d’un cran.')};
                const v = HI(c), d = st.dom[c.s]; if (!d) st.dom[c.s] = {lo: v, hi: v}; else if (v > d.hi) d.hi = v; else d.lo = v;
                h.splice(h.indexOf(c), 1); st.played.push(c.i);
                if (!h.length) {
                    st.out.push(p); log(st, i18n('{name} a posé toutes ses cartes (place {n}).', {name: nm(st, p), n: String(st.out.length)}));
                    if (st.out.length === 3) { st.out.push([0, 1, 2, 3].find(q => !st.out.includes(q))); return this.endManche(st); }
                }
                next(); return {ok: true};
            }
            if (st.phase !== 'play' || a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c);
            if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!this.allowed(st, h).includes(c)) return {ok: false, msg: this.why(st, h)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c}); st.played.push(c.i);
            if (st.trick.length < 4) { st.turn = (p + 1) % 4; return {ok: true}; }
            const w = this.master(st).p;
            st.taken[w].push(...st.trick.map(x => x.c)); st.tc[w]++; st.tricks++; st.tw.push(w);
            st.lastTrick = {cards: st.trick.slice(), winner: w}; st.trick = [];
            log(st, i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            const K = st.contract, all = st.taken.flat();
            const done = st.tricks === 13 || (K === 'coeurs' && all.filter(x => x.s === 0).length === 13) || (K === 'dames' && all.filter(x => x.r === 12).length === 4) || (K === 'roi' && all.some(isKH));
            if (done) return this.endManche(st);
            st.leader = w; st.turn = w; return {ok: true};
        },
        /** ce que rapporte (ou coûte) la donne à chacun */
        points(st) { return this.rawPoints(st).map(v => v || 0); }, // jamais « −0 »
        rawPoints(st) {
            const K = st.contract, t = st.taken;
            if (K === 'plis') return st.tc.map(n => -2 * n);
            if (K === 'coeurs') return t.map(l => -2 * l.filter(c => c.s === 0).length);
            if (K === 'dames') return t.map(l => -6 * l.filter(c => c.r === 12).length);
            if (K === 'roi') return t.map(l => (l.some(isKH) ? -20 : 0));
            if (K === 'derniers') { const pts = [0, 0, 0, 0]; if (st.tw.length >= 12) pts[st.tw[11]] -= 10; if (st.tw.length >= 13) pts[st.tw[12]] -= 20; return pts; }
            if (K === 'atout') return st.tc.map(n => 5 * n);
            const pts = [0, 0, 0, 0]; st.out.forEach((q, k) => { pts[q] = DOM_PTS[k]; }); return pts;
        },
        endManche(st) {
            const pts = this.points(st); pts.forEach((v, q) => { st.total[q] += v; });
            st.lastScore = pts; st.detail = {contract: st.contract, trump: st.trump, pts: pts.slice(), out: st.out.slice()}; st.phase = 'end';
            log(st, i18n('Fin de la donne ({what}) : {list}.', {what: this.cname(st.contract, st.trump), list: pts.map((v, q) => `${nm(st, q)} ${v > 0 ? '+' : ''}${v}`).join(', ')}));
            if (st.manche >= this.deals(st)) {
                st.winner = argmax(st.total); st.over = true; st.phase = 'over';
                log(st, i18n('{name} a le plus de points : gagné !', {name: nm(st, st.winner)}));
            }
            return {ok: true};
        },
        /** ce qu'on peut espérer de chaque contrat avec cette main (moyen et difficile) */
        estimate(h, k, s) {
            const by = q => h.filter(c => c.s === q), hon = {14: 1, 13: 0.7, 12: 0.4, 11: 0.2};
            let tricks = 0; for (let q = 0; q < 4; q++) { const l = by(q); l.forEach(c => { const v = hon[HI(c)] || 0; tricks += l.length >= 2 || HI(c) === 14 ? v : v * 0.4; }); }
            const hearts = by(0), hiH = hearts.filter(c => HI(c) >= 10).length, low = h.filter(c => HI(c) <= 6).length;
            if (k === 'plis') return -2 * (tricks * 1.2 + 0.4 - low * 0.12);
            if (k === 'coeurs') return -2 * Math.max(0, 3.25 + (hiH - 1.2) * 1.3 + (tricks - 3) * 0.6 - (hearts.length >= 5 ? 0 : 0));
            if (k === 'dames') { const naked = [0, 1, 2, 3].filter(q => by(q).some(c => c.r === 12) && by(q).length <= 2).length; return -6 * Math.max(0, 0.8 + naked * 0.5 + (tricks - 3) * 0.25); }
            if (k === 'roi') { const kh = h.some(isKH), ah = h.some(c => c.s === 0 && c.r === 1); return -20 * (kh ? (hearts.length <= 2 ? 0.75 : 0.45) : ah ? 0.35 : 0.2); }
            if (k === 'derniers') return -30 * Math.min(0.95, Math.max(0.05, 0.25 + (h.filter(c => HI(c) >= 12).length - 3) * 0.07));
            if (k === 'atout') { const tl = by(s).length, th = by(s).filter(c => HI(c) >= 11).length; return 5 * (tricks + Math.max(0, tl - 3) * 0.9 + th * 0.3); }
            const jacks = h.filter(c => c.r === 11).length, far = h.filter(c => HI(c) === 14 || HI(c) === 2).length;
            return 17.5 + (jacks - 1) * 6 - far * 1.5;
        },
        /** jouer pour faire les plis (atout, et le début de « pas les deux derniers ») */
        aiWin(st, L) {
            const T = st.trump, v = c => (c.s === T && T >= 0 ? 20 : 0) + HI(c);
            if (!st.trick.length) { const gone = new Set(st.played.concat(st.hands[st.turn].map(c => c.i))); const mast = L.filter(c => C().deck52().filter(x => x.s === c.s && !gone.has(x.i)).every(x => HI(x) < HI(c))).sort((x, y) => v(y) - v(x)); return mast.length ? mast[0] : L.slice().sort((x, y) => v(x) - v(y))[0]; }
            const m = this.master(st), beats = c => (c.s === T && T >= 0 ? m.c.s !== T || HI(c) > HI(m.c) : c.s === m.c.s && m.c.s !== T && HI(c) > HI(m.c));
            const win = L.filter(beats).sort((x, y) => v(x) - v(y));
            return win.length ? win[0] : L.slice().sort((x, y) => v(x) - v(y))[0];
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], L = this.legal(st);
            if (st.phase === 'contract') {
                if (lvl === 'facile') return pickIn(Rr, L);
                return L.map(a => ({a, v: this.estimate(h, a.c, a.s) + (lvl === 'moyen' ? (Rr() - 0.5) * 8 : 0)})).sort((x, y) => y.v - x.v)[0].a;
            }
            if (st.phase === 'domino') {
                if (L[0].t === 'pass' || L.length === 1 || lvl === 'facile') return lvl === 'facile' ? pickIn(Rr, L) : L[0];
                // garder ce qui bloque les autres, poser ce qui ouvre le chemin à ses propres cartes
                const sc = a => { const c = h.find(x => x.i === a.c), v = HI(c), d = st.dom[c.s];
                    const up = !d ? null : v > d.hi;
                    const mine = h.filter(x => x.s === c.s && x !== c && (up === null ? true : up ? HI(x) > v : HI(x) < v));
                    const gap = mine.length ? Math.min(...mine.map(x => Math.abs(HI(x) - v))) : 9;
                    return mine.length * 3 - gap - (lvl === 'difficile' && !d && !mine.length ? 6 : 0); };
                return L.slice().sort((x, y) => sc(y) - sc(x))[0];
            }
            const play = c => ({t: 'play', c: c.i}), A = this.allowed(st, h), K = st.contract;
            if (A.length === 1) return play(A[0]);
            if (lvl === 'facile' && Rr() < 0.7) return play(pickIn(Rr, A));
            if (K === 'atout' || (K === 'derniers' && st.tricks < 9)) return play(this.aiWin(st, A));
            // éviter les plis : danger = ce que la carte coûte si on la ramasse
            const danger = c => (K === 'coeurs' ? (c.s === 0 ? 10 + HI(c) : 0) : K === 'dames' ? (c.r === 12 ? 40 : c.r === 13 || c.r === 1 ? 8 : 0) : K === 'roi' ? (isKH(c) ? 60 : c.s === 0 && c.r === 1 ? 20 : c.s === 0 ? HI(c) : 0) : 0);
            if (lvl === 'moyen') {
                if (!st.trick.length || st.trick[0].c.s !== A[0].s) return play(A.slice().sort((x, y) => (st.trick.length ? danger(y) + HI(y) - danger(x) - HI(x) : HI(x) - HI(y)))[0]);
                return play(A.slice().sort((x, y) => HI(x) - HI(y))[0]);
            }
            if (!st.trick.length) {
                const len = s => h.filter(c => c.s === s).length;
                return play(A.slice().sort((x, y) => (HI(x) * 2 + danger(x) * 3 + len(x.s) * 0.5) - (HI(y) * 2 + danger(y) * 3 + len(y.s) * 0.5))[0]);
            }
            const m = this.master(st);
            if (A[0].s === st.trick[0].c.s) {
                const under = A.filter(c => !(c.s === m.c.s && HI(c) > HI(m.c)));
                if (under.length) return play(under.sort((x, y) => HI(y) - HI(x))[0]); // la plus forte qui passe dessous
                const last = st.trick.length === 3;
                return play(A.slice().sort((x, y) => (last ? (HI(y) - danger(y) * 10) - (HI(x) - danger(x) * 10) : (HI(x) + danger(x) * 10) - (HI(y) + danger(y) * 10)))[0]);
            }
            return play(A.slice().sort((x, y) => (danger(y) * 3 + HI(y)) - (danger(x) * 3 + HI(x)))[0]); // se défausser du plus dangereux
        },
        score: st => st.total.slice(),
    };

    const add = C().add;
    add({k: 'piquet', name: 'Piquet', icon: '🎴', E: piquet, players: [2], def: 2, deck: 32,
        desc: 'Le grand jeu à deux de 32 cartes : écarte, annonce ton point, tes séquences et tes quatorzes, puis fais tes levées. Pic, repic et capot.',
        rules: ['À deux, 32 cartes (de l’As au 7, l’As est le plus fort). 12 cartes chacun, 8 au talon. Celui qui ne donne pas est le premier.',
            'L’écart : le premier écarte de 1 à 5 cartes et en reprend autant au talon ; le second peut écarter jusqu’à ce qui reste. Carte blanche (aucune figure dans les 12 cartes données) : 10 points.',
            'Le point : la plus longue couleur gagne (à égalité, la plus forte en points : As 11, figures 10, les autres leur valeur) ; elle vaut un point par carte.',
            'La séquence : au moins 3 cartes qui se suivent dans une couleur. Tierce 3, quatrième 4, quinte 15, sixième 16… Seul celui qui a la meilleure (la plus longue, puis la plus haute) marque toutes les siennes.',
            'Brelan et quatorze : 3 ou 4 As, Rois, Dames, Valets ou 10. Brelan 3, quatorze 14 ; le quatorze bat le brelan, puis le plus haut gagne. Les annonces se comptent toutes seules.',
            'Le jeu : 12 levées, sans atout, il faut fournir. 1 point pour chaque carte qu’on entame, 1 pour une levée prise sur l’entame de l’autre, 1 de plus pour la dernière levée. Plus de 6 levées : 10 points ; les 12 (capot) : 40.',
            'Repic : 30 points avec ses seules annonces avant que l’autre marque : +60. Pic : le premier arrive à 30 avant que l’autre marque : +30. Partie en 6 donnes (le « rubicon » : si le perdant n’a pas 100 points, le gagnant prend les deux totaux) ou en 2 donnes.']});
    add({k: 'ecarte', name: SENS('Écarté', 'cart'), icon: '👑', E: ecarte, players: [2], def: 2, deck: 32,
        desc: 'Le vieux jeu à deux des salons : cinq cartes, le Roi est le plus fort, on propose d’échanger ses cartes, trois levées font le point.',
        rules: ['À deux, 32 cartes. L’ordre : Roi, Dame, Valet, As, 10, 9, 8, 7. Cinq cartes chacun ; la onzième est retournée : sa couleur est l’atout. Un Roi retourné : 1 point au donneur.',
            'Celui qui ne donne pas peut proposer d’échanger des cartes, ou jouer tout de suite. Le donneur accepte ou refuse. Si l’on accepte, chacun écarte de 1 à 5 cartes et en reprend autant au talon ; on peut proposer encore.',
            'Celui qui joue sans proposer au premier tour, ou qui refuse la première proposition, doit faire au moins 3 levées : sinon l’autre marque 2 points au lieu de 1.',
            'Le Roi d’atout s’annonce au début du jeu : 1 point.',
            'Celui qui ne donne pas entame. Il faut fournir et prendre le pli si on peut (jouer plus fort) ; si tu n’as pas la couleur, il faut couper avec un atout.',
            '3 ou 4 levées : 1 point. Les 5 levées (la vole) : 2 points. La partie se joue en 5 points (ou en 10).']});
    add({k: 'barbu', name: 'Barbu', icon: '🧔', E: barbu, players: [4], def: 4, deck: 52,
        desc: 'Le jeu à quatre aux sept contrats : pas de plis, pas de cœurs, pas de dames, pas le Roi de cœur, pas les deux derniers plis, l’atout et la réussite.',
        rules: ['À quatre, chacun pour soi, 52 cartes, 13 chacun (l’As est le plus fort). À chaque donne, le donneur choisit le contrat et entame. Chacun choisit les 7 contrats une fois (28 donnes), ou, en partie courte, chaque contrat se joue une fois (7 donnes).',
            'Il faut fournir la couleur demandée ; sinon on joue ce qu’on veut. La plus forte carte de la couleur demandée ramasse le pli.',
            'Pas de plis : −2 par pli. Pas de cœurs : −2 par cœur (on n’entame pas à cœur si on a autre chose). Pas de dames : −6 par Dame.',
            'Pas le Roi de cœur (le barbu) : −20 à qui le ramasse ; on n’entame pas à cœur si on a autre chose, et qui n’a plus la couleur demandée doit se défausser du Roi de cœur.',
            'Pas les deux derniers plis : −10 pour l’avant-dernier, −20 pour le dernier.',
            'Atout : le donneur choisit la couleur d’atout ; il faut couper (et surcouper) quand on n’a plus la couleur ; +5 par pli.',
            'Réussite (domino) : on pose une carte à son tour : un Valet ouvre une couleur, puis on monte ou on descend d’un cran ; on passe si on ne peut pas. Le premier qui n’a plus de cartes : +40, le deuxième +20, le troisième +10.',
            'La donne s’arrête dès que tous les cœurs, toutes les Dames ou le Roi de cœur sont tombés. À la fin, le plus de points gagne.']});
})();
