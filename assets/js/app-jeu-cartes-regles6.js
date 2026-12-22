/* LCNDA — 🂡 Jeux de cartes à plusieurs, sixième série : ♣ la Belote coinchée et ♠ le Tarot à 3 et à 5. Les règles, sans écran
 * (testées dans Node : tests/test-jeux-cartes6.js). Ils s'ajoutent à la liste de app-jeu-cartes-regles.js (LCNDA_CARTES.add) :
 * même création (create), mêmes coups (legal, play, ai, hint, next), même hasard (même graine = même donne).
 * La table qui les montre est dans app-jeu-cartes6.js (commune à toute la sixième série : chaque moteur dit ce qu'il y a au milieu
 * de la table (view), le nom de ses coups (label), ses cartes à choisir (sel), ses scores (scoreRows)).
 *
 * ♣ Belote coinchée (4 joueurs, toi et Nord contre Ouest et Est ; 32 cartes, 8 chacun, rien de retourné).
 *  - Les enchères, chacun son tour : un contrat (80, 90… 160, puis capot 250 et générale 500) dans une couleur d'atout, ou « passe ».
 *    Une enchère doit être plus forte que la précédente. « Coinche ! » (contre, ×2) : un adversaire de l'équipe qui a annoncé ;
 *    « Surcoinche ! » (×4) : l'équipe qui a annoncé, juste après. Trois « passe » après une enchère : on joue. Quatre « passe » : on redonne.
 *  - Le jeu de la carte est celui de la Belote (fournir, couper, monter à l'atout ; le partenaire maître libère) ; belote-rebelote 20.
 *    Pas d'autres annonces (tierce, cinquante…) : la règle des tournois.
 *  - Le décompte (règle des tournois de la Fédération) : les points des plis (152 + 10 de der = 162, ou 250 pour un capot) arrondis à la
 *    dizaine (85 → 90, 84 → 80). Contrat réussi : l'équipe qui a annoncé marque le contrat + ses points ; l'autre ses points. Chute :
 *    l'autre équipe marque 160 + le contrat. Coinché : celui qui gagne marque 160 + 2 × le contrat (4 × surcoinché), l'autre rien.
 *    La belote reste toujours à l'équipe qui l'a. Réussir : au moins le contrat ET plus que l'autre équipe ; capot : tous les plis ;
 *    générale : tous les plis par celui qui l'a annoncée.
 *  Réglages (st.opts) : {target: 1000 | 2000}.
 *
 * ♠ Tarot à 3 et à 5 : les règles du Tarot à 4 (app-jeu-cartes-regles.js, mêmes contrats, mêmes points, même décompte).
 *  - À 3 : 24 cartes chacun, 6 au chien ; le preneur reçoit 2 × le score de chaque défenseur.
 *  - À 5 : 15 cartes chacun, 3 au chien. Le preneur appelle un Roi (une Dame s'il a les quatre Rois) : celui qui l'a est son partenaire,
 *    sans le dire ; on le découvre quand la carte appelée tombe. Le preneur reçoit 2 parts, le partenaire 1, chaque défenseur paie 1 part.
 *    Roi appelé dans le chien ou dans la main du preneur : il joue seul contre quatre (4 parts).
 *  Actions : {t: 'bid', v} · {t: 'pass'} · {t: 'call', s, r} · {t: 'discard', cards} · {t: 'play', c}.
 */
(() => {
    'use strict';
    const root = typeof window !== 'undefined' ? window : globalThis;
    const C = () => root.LCNDA_CARTES, P = () => root.LCNDA_PATIENCES;
    if (!C() || !P()) return;
    const shuffle = (list, Rr) => { const a = list.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Rr() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const I18 = () => (typeof window !== 'undefined' && window.LCNDA_I18N) || null;
    const i18n = (s, v) => { const I = I18(); return I ? I.t(s, v) : (v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s); };
    const plur = (n, one, many) => { const I = I18(); return I ? I.plural(n, one, many) : `${n} ${n > 1 ? many : one}`; };
    const R = st => P().rng(`${st.seed}:${st.manche}:${st.rs++}`);
    const log = (st, msg) => { st.log.push(msg); if (st.log.length > 80) st.log.shift(); };
    const nm = (st, p) => st.names[p] || i18n('Joueur {n}', {n: String(p + 1)});
    const pickIn = (Rr, list) => list[Math.floor(Rr() * list.length)];
    const sum = l => l.reduce((a, b) => a + b, 0);
    const SUIT = ['♥', '♦', '♠', '♣'];
    const sn = s => i18n(C().SUIT_NAME[s], {ctx: 'carte'});
    const H = () => C().helpers;
    const byId = (st, i) => st.hands.flat().find(c => c.i === i) || null;

    /* ═══════════ ♣ Belote coinchée ═══════════ */
    const B = () => C().get('belote').E; // le jeu de la carte de la Belote (allowed, master, ai) est repris tel quel
    const team = p => p % 2;
    const BIDS = [80, 90, 100, 110, 120, 130, 140, 150, 160, 250, 500];
    const bidName = v => (v === 250 ? i18n('Capot') : v === 500 ? i18n('Générale') : String(v));
    const r10 = x => Math.round(x / 10) * 10;
    /** ce que vaut une main à un atout (en points de contrat), pour l'ordinateur */
    function coincheEval(h, s) {
        const T = h.filter(c => c.s === s), has = r => T.some(c => c.r === r);
        let v = 0;
        T.forEach(c => { v += ({11: 26, 9: 20, 1: 13, 10: 10, 13: 6, 12: 6})[c.r] || 5; });
        if (T.length >= 4) v += (T.length - 3) * 8;
        if (has(13) && has(12)) v += 12; // belote
        if (!has(11)) v -= 12; if (!has(11) && !has(9)) v -= 10;
        for (let x = 0; x < 4; x++) {
            if (x === s) continue; const L = h.filter(c => c.s === x);
            if (L.some(c => c.r === 1)) v += 12; if (L.some(c => c.r === 10) && L.some(c => c.r === 1)) v += 6;
            if (!L.length && T.length >= 3) v += 6;
        }
        return v + 20;
    }
    const coinche = {
        min: 4, max: 4, teams: true,
        target: st => (st.opts?.target === 2000 ? 2000 : 1000),
        deal(st) {
            const d = shuffle(C().deck32(), R(st)); st.dealer = ((st.manche - 1) + (st.redeal || 0)) % 4;
            st.hands = [[], [], [], []];
            [3, 2, 3].forEach(k => { for (let q = 1; q <= 4; q++) for (let j = 0; j < k; j++) st.hands[(st.dealer + q) % 4].push(d.shift()); });
            st.hands.forEach(h => h.sort((x, y) => x.s - y.s || H().bStrength(x, -1) - H().bStrength(y, -1)));
            st.phase = 'bid'; st.turn = (st.dealer + 1) % 4; st.bid = null; st.passes = 0; st.spoke = 0; st.bids = [];
            st.trump = -1; st.taker = -1; st.won = [[], []]; st.tricks = 0; st.trick = []; st.trickCount = [0, 0]; st.ptricks = [0, 0, 0, 0];
            st.lastTrick = null; st.beloteP = -1; st.teamTotal = st.teamTotal || [0, 0]; st.detail = null;
        },
        legal(st) {
            if (st.phase === 'bid') {
                const out = [{t: 'pass'}], b = st.bid, p = st.turn;
                if (!b || !b.co) BIDS.filter(v => !b || v > b.v).forEach(v => { for (let s = 0; s < 4; s++) out.push({t: 'bid', v, s}); });
                if (b && !b.co && team(p) !== team(b.p)) out.push({t: 'coinche'});
                if (b && b.co === 1 && team(p) === team(b.p)) out.push({t: 'surcoinche'});
                return out;
            }
            if (st.phase !== 'play') return [];
            return B().allowed(st, st.hands[st.turn], st.turn).map(c => ({t: 'play', c: c.i}));
        },
        endBids(st) {
            const b = st.bid; st.trump = b.s; st.taker = b.p; st.phase = 'play';
            st.beloteP = st.hands.findIndex(h => h.some(c => c.s === b.s && c.r === 13) && h.some(c => c.s === b.s && c.r === 12));
            log(st, i18n('Contrat : {bid} à {sym} {suit} pour {name}{x}.', {bid: bidName(b.v), sym: SUIT[b.s], suit: sn(b.s), name: nm(st, b.p), x: b.co === 2 ? ' ×4' : b.co === 1 ? ' ×2' : ''}));
            st.hands.forEach(h => h.sort((x, y) => (x.s === b.s) - (y.s === b.s) || x.s - y.s || H().bStrength(x, b.s) - H().bStrength(y, b.s)));
            st.trick = []; st.leader = (st.dealer + 1) % 4; st.turn = st.leader;
        },
        play(st, a) {
            const p = st.turn;
            if (st.phase === 'bid') {
                const b = st.bid;
                if (a.t === 'pass') {
                    log(st, i18n('{name} passe.', {name: nm(st, p)})); st.bids.push({p, t: 'pass'}); st.turn = (p + 1) % 4; st.passes++;
                    if (!b && st.passes === 4) { log(st, i18n('Personne n’annonce : on redonne.')); st.redeal = (st.redeal || 0) + 1; this.deal(st); return {ok: true}; }
                    if (b && st.passes >= 3) this.endBids(st);
                    return {ok: true};
                }
                if (a.t === 'bid') {
                    if (b?.co) return {ok: false, msg: i18n('Après une coinche, on ne peut plus annoncer.')};
                    if (!BIDS.includes(a.v) || !(a.s >= 0 && a.s < 4)) return {ok: false, msg: i18n('Choisis un contrat et une couleur d’atout.')};
                    if (b && a.v <= b.v) return {ok: false, msg: i18n('Il faut annoncer plus que {bid}.', {bid: bidName(b.v)})};
                    st.bid = {v: a.v, s: a.s, p, co: 0}; st.passes = 0; st.bids.push({p, t: 'bid', v: a.v, s: a.s});
                    log(st, i18n('{name} annonce {bid} à {sym}.', {name: nm(st, p), bid: bidName(a.v), sym: SUIT[a.s]})); st.turn = (p + 1) % 4;
                    return {ok: true};
                }
                if (a.t === 'coinche') {
                    if (!b || b.co || team(p) === team(b.p)) return {ok: false, msg: i18n('On coinche seulement le contrat des adversaires.')};
                    b.co = 1; b.coBy = p; st.passes = 0; st.bids.push({p, t: 'coinche'}); log(st, i18n('{name} : « Coinche ! »', {name: nm(st, p)}));
                    // après la coinche, seule l'équipe qui a annoncé peut encore parler (surcoinche) : son prochain joueur
                    st.turn = (p + 1) % 4; st.passes = 2; // un seul « passe » de l'équipe qui a annoncé suffit
                    return {ok: true};
                }
                if (a.t === 'surcoinche') {
                    if (!b || b.co !== 1 || team(p) !== team(b.p)) return {ok: false, msg: i18n('On surcoinche seulement quand son contrat est coinché.')};
                    b.co = 2; st.bids.push({p, t: 'surcoinche'}); log(st, i18n('{name} : « Surcoinche ! »', {name: nm(st, p)})); this.endBids(st); return {ok: true};
                }
                return {ok: false};
            }
            if (a.t !== 'play') return {ok: false};
            const h = st.hands[p], c = h.find(x => x.i === a.c);
            if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!B().allowed(st, h, p).includes(c)) return {ok: false, msg: B().why(st, h, p)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c});
            if (st.beloteP === p && c.s === st.trump && (c.r === 13 || c.r === 12)) log(st, i18n(h.some(x => x.s === st.trump && (x.r === 13 || x.r === 12)) ? '{name} : « Belote ! »' : '{name} : « Rebelote ! »', {name: nm(st, p)}));
            if (st.trick.length < 4) { st.turn = (p + 1) % 4; return {ok: true}; }
            const w = B().master(st).p, pts = sum(st.trick.map(x => H().bPts(x.c, st.trump)));
            st.won[team(w)].push(...st.trick.map(x => x.c)); st.trickCount[team(w)]++; st.ptricks[w]++; st.tricks++;
            st.lastTrick = {cards: st.trick.slice(), winner: w, pts}; log(st, i18n('{name} ramasse le pli ({points}).', {name: nm(st, w), points: plur(pts, 'point', 'points')}));
            if (st.tricks === 8) { st.trick = []; return this.endManche(st, w); }
            st.trick = []; st.leader = w; st.turn = w; return {ok: true};
        },
        /** le décompte d'une donne : rend {card, bel, made, pts} (exporté pour les tests) */
        count(st, last) {
            const b = st.bid, T = b.s, att = team(b.p), def = 1 - att;
            const card = [0, 1].map(t => sum(st.won[t].map(c => H().bPts(c, T))));
            card[team(last)] += 10;
            const capot = st.trickCount.findIndex(n => n === 8); if (capot >= 0) { card[capot] = 250; card[1 - capot] = 0; }
            const bel = [0, 0]; if (st.beloteP >= 0) bel[team(st.beloteP)] = 20;
            const tot = [card[0] + bel[0], card[1] + bel[1]];
            let made;
            if (b.v === 500) made = st.ptricks[b.p] === 8;
            else if (b.v === 250) made = st.trickCount[att] === 8;
            else made = tot[att] >= b.v && tot[att] > tot[def];
            const pts = [0, 0], mult = b.co === 2 ? 4 : b.co === 1 ? 2 : 1;
            if (b.co) { const win = made ? att : def; pts[win] = 160 + b.v * mult; pts[0] += bel[0]; pts[1] += bel[1]; }
            else if (made) { pts[att] = b.v + r10(card[att]) + bel[att]; pts[def] = r10(card[def]) + bel[def]; }
            else { pts[def] = 160 + b.v + bel[def]; pts[att] = bel[att]; }
            return {card, bel, made, pts, mult, capot};
        },
        endManche(st, last) {
            const b = st.bid, d = this.count(st, last), att = team(b.p);
            log(st, i18n(d.made ? 'Contrat réussi : {a} points contre {b}.' : 'Contrat chuté : {a} points contre {b}.', {a: String(d.card[att] + d.bel[att]), b: String(d.card[1 - att] + d.bel[1 - att])}));
            st.lastScore = d.pts.slice(); st.teamTotal[0] += d.pts[0]; st.teamTotal[1] += d.pts[1];
            st.total = [st.teamTotal[0], st.teamTotal[1], st.teamTotal[0], st.teamTotal[1]]; st.phase = 'end'; st.detail = d;
            const goal = this.target(st);
            if (Math.max(...st.teamTotal) >= goal && st.teamTotal[0] !== st.teamTotal[1]) { const wt = st.teamTotal[0] > st.teamTotal[1] ? 0 : 1; st.winner = wt; st.winTeam = wt; st.over = true; st.phase = 'over'; log(st, i18n('L’équipe de {a} et {b} gagne la partie.', wt === 0 ? {a: nm(st, 0), b: nm(st, 2)} : {a: nm(st, 1), b: nm(st, 3)})); }
            return {ok: true};
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'play') {
                // le jeu de la carte de la Belote ; la Belote croit que st.taker a « pris » : c'est le cas
                const L = this.legal(st), a = B().ai(st, lvl, Rr);
                return a && L.some(x => x.c === a.c) ? a : (lvl === 'facile' ? pickIn(Rr, L) : L[0]);
            }
            const b = st.bid, noise = lvl === 'facile' ? (Rr() * 30 - 15) : 0, mate = b && team(b.p) === team(p) && b.p !== p;
            if (b && b.co === 1) { // surcoincher : seulement avec beaucoup de marge
                if (lvl === 'difficile' && team(p) === team(b.p) && coincheEval(h, b.s) + (mate ? 50 : 0) >= b.v + 40) return {t: 'surcoinche'};
                return {t: 'pass'};
            }
            // coincher : l'adversaire a annoncé haut et j'ai de quoi le faire chuter
            if (b && team(b.p) !== team(p) && lvl !== 'facile') {
                const T = h.filter(c => c.s === b.s), stop = T.filter(c => c.r === 11 || c.r === 9 || c.r === 1).length, aces = h.filter(c => c.s !== b.s && c.r === 1).length;
                const force = stop * 22 + aces * 14 + T.length * 6;
                if (force + b.v >= (lvl === 'difficile' ? 175 : 190) && b.v >= 90) return {t: 'coinche'};
            }
            let best = -1, bv = 0;
            for (let s = 0; s < 4; s++) { const v = coincheEval(h, s); if (v > bv) { bv = v; best = s; } }
            let want = r10(bv + noise - 5);
            if (mate) { // soutenir le partenaire : +10 par As, +10 avec le Valet ou le 9 de son atout
                const sup = h.filter(c => c.s !== b.s && c.r === 1).length * 10 + (h.some(c => c.s === b.s && (c.r === 11 || c.r === 9)) ? 10 : 0) + (h.filter(c => c.s === b.s).length >= 3 ? 10 : 0);
                const raise = b.v + sup - (lvl === 'difficile' ? 0 : 10);
                if (sup >= 20 && raise > b.v && raise <= 160 && Rr() < 0.9) return {t: 'bid', v: Math.min(160, r10(raise)), s: b.s};
                if (want > b.v + 30 && best !== b.s && want <= 160) return {t: 'bid', v: r10(want), s: best};
                return {t: 'pass'};
            }
            if (want >= 80 && want <= 160 && (!b || want > b.v)) {
                // la générale ou le capot : seulement avec une main presque parfaite
                if (lvl === 'difficile' && bv >= 175 && (!b || b.v < 250)) return {t: 'bid', v: 250, s: best};
                return {t: 'bid', v: Math.min(160, want), s: best};
            }
            return {t: 'pass'};
        },
        // pour la table (app-jeu-cartes6.js)
        label(st, a) {
            if (a.t === 'pass') return i18n('Passe');
            if (a.t === 'bid') return i18n('{bid} à {sym}', {bid: bidName(a.v), sym: SUIT[a.s]});
            if (a.t === 'coinche') return i18n('Coinche ! (×2)');
            if (a.t === 'surcoinche') return i18n('Surcoinche ! (×4)');
            if (a.t === 'play') return C().cardName(byId(st, a.c) || {r: 1, s: 0});
            return '';
        },
        view(st) {
            const out = [];
            if (st.phase === 'bid') {
                out.push({k: 'bids', list: st.bids.slice(-8).map(x => ({p: x.p, text: x.t === 'bid' ? i18n('{bid} à {sym}', {bid: bidName(x.v), sym: SUIT[x.s]}) : x.t === 'pass' ? i18n('Passe') : x.t === 'coinche' ? i18n('Coinche !') : i18n('Surcoinche !')}))});
                return {blocks: out, say: st.bid ? i18n('Contrat le plus fort : {bid} à {sym} ({name}).', {bid: bidName(st.bid.v), sym: SUIT[st.bid.s], name: nm(st, st.bid.p)}) : i18n('Les enchères : annonce un contrat (80 à 160, capot, générale) et l’atout, ou passe.')};
            }
            const b = st.bid; if (b) out.push({k: 'badge', text: i18n('Contrat : {bid} à {sym} {suit} ({name}){x}', {bid: bidName(b.v), sym: SUIT[b.s], suit: sn(b.s), name: nm(st, b.p), x: b.co === 2 ? ' · ' + i18n('surcoinché') : b.co === 1 ? ' · ' + i18n('coinché') : ''}), red: b.s < 2});
            out.push({k: 'trick'});
            return {blocks: out};
        },
        badges(st, p) { const out = []; if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'}); if (st.bid && st.bid.p === p && st.phase !== 'bid') out.push({text: i18n('Preneur {sym}', {sym: SUIT[st.bid.s]}), kind: 'blue'}); if (p === 2) out.push({text: i18n('Partenaire'), kind: 'blue'}); return out; },
        scoreRows(st) { const T = st.teamTotal || [0, 0]; return [{name: [0, 2], v: T[0], d: st.lastScore?.[0]}, {name: [1, 3], v: T[1], d: st.lastScore?.[1]}]; },
        goal: st => i18n('Donne {n}. Partie en {target} points.', {n: String(st.manche), target: String(coinche.target(st))}),
        endLines(st) {
            const d = st.detail; if (!d) return [];
            return [i18n('Points des plis : {a} / {b}', {a: String(d.card[0]), b: String(d.card[1])}) + (d.bel[0] + d.bel[1] ? ' · ' + i18n('belote {a} / {b}', {a: String(d.bel[0]), b: String(d.bel[1])}) : '') + (d.capot >= 0 ? ' · ' + i18n('capot !') : ''),
                i18n(d.made ? 'Contrat réussi' : 'Contrat chuté') + (d.mult > 1 ? ` (×${d.mult})` : ''), '§' + i18n('Cette donne : {a} / {b}', {a: String(st.lastScore[0]), b: String(st.lastScore[1])})];
        },
        score: st => st.total,
        eval: coincheEval, BIDS, bidName,
    };

    /* ═══════════ ♠ Tarot à 3 et à 5 ═══════════ */
    const T4 = () => C().get('tarot').E; // allowed, winnerOf, handScore, okEcart : repris du Tarot à 4
    const MULT = [0, 1, 2, 4, 6], NEED = [56, 51, 41, 36];
    const isO = c => H().isOudler(c), half = c => H().tHalf(c);
    const tname = c => C().cardName(c, 'tarot');
    const tarot35 = {
        min: 3, max: 5, manches: 5, tarotFaces: true,
        size: st => (st.n === 3 ? {hand: 24, chien: 6} : {hand: 15, chien: 3}),
        deal(st) {
            const Z = this.size(st);
            for (let tries = 0; tries < 20; tries++) {
                const d = shuffle(C().deckTarot(), R(st)); st.dealer = (st.manche - 1 + (st.redeal || 0)) % st.n; st.hands = Array.from({length: st.n}, () => []);
                st.chien = d.splice(0, Z.chien); d.forEach((c, j) => st.hands[(st.dealer + 1 + j) % st.n].push(c));
                if (!st.hands.some(h => h.some(c => c.s === 4 && c.r === 1) && h.filter(c => c.s >= 4).length === 1)) break;
                log(st, i18n('Petit sec : on redistribue.'));
            }
            st.hands.forEach(h => T4().sort(h)); st.phase = 'bid'; st.turn = (st.dealer + 1) % st.n; st.bid = 0; st.taker = -1; st.spoken = 0;
            st.won = [[], []]; st.tricks = 0; st.trick = []; st.lastTrick = null; st.ecart = []; st.excuseDue = null; st.pab = 0;
            st.called = null; st.partner = -1; st.revealed = false; st.chienTo = 0; st.detail = null;
        },
        camp: (st, p) => (p === st.taker || (st.partner >= 0 && p === st.partner) ? 0 : 1),
        /** ce que p sait du camp de q : 0 attaque, 1 défense, -1 on ne sait pas (le partenaire caché, à 5) */
        knows(st, p, q) {
            if (q === p || q === st.taker || st.n !== 5 || st.revealed || p === st.partner) return this.camp(st, q);
            if (p === st.taker) return st.partner < 0 ? 1 : -1;
            if (this.camp(st, p) === 1 && st.partner < 0) return -1;
            return -1;
        },
        legal(st) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'bid') return [{t: 'pass'}].concat([1, 2, 3, 4].filter(v => v > st.bid).map(v => ({t: 'bid', v})));
            if (st.phase === 'call') return this.callable(st, p).map(([s, r]) => ({t: 'call', s, r}));
            if (st.phase === 'ecart') return [{t: 'discard', cards: this.ecartChoice(st, p, 'moyen')}];
            if (st.phase !== 'play') return [];
            return T4().allowed(st, h).map(c => ({t: 'play', c: c.i}));
        },
        callable(st, p) { const h = st.hands[p], kings = h.filter(c => c.s < 4 && c.r === 14).length, r = kings === 4 ? 13 : 14; return [0, 1, 2, 3].map(s => [s, r]); },
        afterBids(st) {
            st.mult = MULT[st.bid];
            if (st.n === 5) { st.phase = 'call'; st.turn = st.taker; return; }
            this.toChien(st);
        },
        toChien(st) {
            if (st.bid <= 2) { st.hands[st.taker].push(...st.chien); T4().sort(st.hands[st.taker]); log(st, i18n('Le chien : {cards}.', {cards: st.chien.map(tname).join(', ')})); st.phase = 'ecart'; st.turn = st.taker; }
            else { st.ecart = st.chien.slice(); st.chienTo = st.bid === 3 ? 0 : 1; log(st, i18n(st.bid === 3 ? 'Le chien va au preneur, sans être regardé.' : 'Le chien va à la défense, sans être regardé.')); this.startPlay(st); }
        },
        startPlay(st) { st.phase = 'play'; st.trick = []; st.leader = (st.dealer + 1) % st.n; st.turn = st.leader; },
        play(st, a) {
            const p = st.turn, Z = this.size(st);
            if (st.phase === 'bid') {
                if (a.t === 'bid') { if (!(a.v > st.bid && a.v <= 4)) return {ok: false, msg: i18n('Il faut annoncer plus fort que le contrat déjà demandé.')}; st.bid = a.v; st.taker = p; log(st, i18n('{name} : {contract}.', {name: nm(st, p), contract: i18n(H().CONTRACTS[a.v])})); }
                else if (a.t === 'pass') log(st, i18n('{name} passe.', {name: nm(st, p)})); else return {ok: false};
                st.spoken++; st.turn = (p + 1) % st.n;
                if (st.spoken === st.n) {
                    if (!st.bid) { log(st, i18n('Tout le monde passe : on redistribue.')); st.redeal = (st.redeal || 0) + 1; this.deal(st); return {ok: true}; }
                    this.afterBids(st);
                }
                return {ok: true};
            }
            if (st.phase === 'call') {
                if (a.t !== 'call' || !this.callable(st, p).some(([s, r]) => s === a.s && r === a.r)) return {ok: false, msg: i18n('Appelle un Roi (une Dame si tu as les quatre Rois).')};
                st.called = {s: a.s, r: a.r};
                st.partner = st.hands.findIndex(h => h.some(c => c.s === a.s && c.r === a.r));
                const card = {s: a.s, r: a.r};
                log(st, i18n('{name} appelle {card}.', {name: nm(st, p), card: tname(card)}));
                if (st.partner === p) { st.partner = -1; st.revealed = true; log(st, i18n('{name} a la carte appelée : il joue seul contre quatre.', {name: nm(st, p)})); }
                else if (st.partner < 0) st.calledInChien = true; // dans le chien : on le saura en le voyant
                this.toChien(st);
                if (st.calledInChien && st.bid <= 2) { st.revealed = true; log(st, i18n('La carte appelée est dans le chien : {name} joue seul contre quatre.', {name: nm(st, p)})); }
                return {ok: true};
            }
            if (st.phase === 'ecart') {
                const h = st.hands[p], ids = [...new Set(a.cards || [])], cards = ids.map(i => h.find(c => c.i === i));
                if (a.t !== 'discard' || cards.length !== Z.chien || cards.some(c => !c)) return {ok: false, msg: i18n('Choisis {n} cartes à mettre à l’écart.', {n: String(Z.chien)})};
                if (cards.some(c => !this.okEcart(c, h, Z.chien))) return {ok: false, msg: i18n('Pas de Roi, d’Excuse, ni de bout à l’écart ; un atout seulement si tu ne peux pas faire autrement.')};
                if (st.called && cards.some(c => c.s === st.called.s && c.r === st.called.r)) return {ok: false, msg: i18n('On ne met pas la carte appelée à l’écart.')};
                cards.forEach(c => h.splice(h.indexOf(c), 1)); st.ecart = cards; st.chienTo = 0;
                const shownT = cards.filter(c => c.s === 4); if (shownT.length) log(st, i18n('{name} met à l’écart {cards} (montré).', {name: nm(st, p), cards: shownT.map(tname).join(', ')}));
                log(st, i18n('{name} a fait son écart.', {name: nm(st, p)})); this.startPlay(st); return {ok: true};
            }
            if (a.t !== 'play') return {ok: false};
            const h = st.hands[p], c = h.find(x => x.i === a.c);
            if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!T4().allowed(st, h).includes(c)) return {ok: false, msg: T4().why(st, h)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c});
            if (st.called && !st.revealed && c.s === st.called.s && c.r === st.called.r) { st.revealed = true; log(st, i18n('{card} tombe : {name} est le partenaire de {taker}.', {card: tname(c), name: nm(st, p), taker: nm(st, st.taker)})); }
            if (st.trick.length < st.n) { st.turn = (p + 1) % st.n; return {ok: true}; }
            const w = T4().winnerOf(st.trick), lastTrick = st.tricks === Z.hand - 1, ex = st.trick.find(x => x.c.s === 5);
            st.won[this.camp(st, w)].push(...st.trick.filter(x => x !== ex).map(x => x.c));
            if (ex) { st.won[this.camp(st, ex.p)].push(ex.c); if (this.camp(st, ex.p) !== this.camp(st, w)) st.excuseDue = this.camp(st, w); }
            if (lastTrick) { const petit = st.trick.find(x => x.c.s === 4 && x.c.r === 1); if (petit) { st.pab = this.camp(st, w) === 0 ? 1 : -1; log(st, i18n(this.camp(st, w) === 0 ? 'Le Petit au bout pour le preneur !' : 'Le Petit au bout pour la défense !')); } }
            st.tricks++; st.lastTrick = {cards: st.trick.slice(), winner: w}; log(st, i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            if (st.tricks === Z.hand) { st.trick = []; return this.endManche(st); }
            st.trick = []; st.leader = w; st.turn = w; return {ok: true};
        },
        okEcart(c, h, k) { return !(c.s === 4 || c.s === 5 || c.r === 14) || (c.s === 4 && !isO(c) && h.filter(x => !(x.s >= 4 || x.r === 14)).length < k); },
        /** le décompte : le même que le Tarot à 4 ; rend {pts, need, oud, s (la part), res} */
        count(st) {
            const hh = [0, 1].map(t => sum(st.won[t].map(half)));
            hh[st.chienTo || 0] += sum(st.ecart.map(half));
            if (st.excuseDue != null) { const owner = 1 - st.excuseDue; hh[owner] -= 1; hh[st.excuseDue] += 1; }
            const oud = st.won[0].concat(st.chienTo === 0 ? st.ecart : []).filter(isO).length, need = NEED[oud];
            const pts = hh[0] / 2, diff = pts - need, win = diff >= 0, base = (25 + Math.round(Math.abs(diff))) * st.mult * (win ? 1 : -1);
            const s = base + st.pab * 10 * st.mult;
            const res = Array.from({length: st.n}, (_, p) => {
                if (st.n === 3) return p === st.taker ? 2 * s : -s;
                if (st.partner < 0) return p === st.taker ? 4 * s : -s;
                return p === st.taker ? 2 * s : p === st.partner ? s : -s;
            });
            return {pts, need, oud, win, s, res};
        },
        endManche(st) {
            const d = this.count(st);
            d.res.forEach((v, p) => { st.total[p] += v; }); st.lastScore = d.res; st.phase = 'end';
            st.detail = {pts: d.pts, need: d.need, oud: d.oud, contract: H().CONTRACTS[st.bid], win: d.win, mult: st.mult, pab: st.pab, partner: st.partner};
            st.revealed = true;
            log(st, i18n(d.win ? '{name} réussit sa {contract} : {pts} points pour {need} demandés ({bouts}).' : '{name} chute sa {contract} : {pts} points pour {need} demandés ({bouts}).', {name: nm(st, st.taker), contract: i18n(H().CONTRACTS[st.bid]), pts: String(d.pts), need: String(d.need), bouts: plur(d.oud, 'bout', 'bouts')}));
            if (st.manche >= this.manches) { const hi = Math.max(...st.total); st.winner = st.total.indexOf(hi); st.over = true; st.phase = 'over'; log(st, i18n('{name} gagne la partie.', {name: nm(st, st.winner)})); }
            return {ok: true};
        },
        ecartChoice(st, p, lvl) {
            const Z = this.size(st), h = st.hands[p].slice(), cand = h.filter(c => this.okEcart(c, h, Z.chien) && !(st.called && c.s === st.called.s && c.r === st.called.r));
            const len = s => h.filter(c => c.s === s).length;
            return cand.sort((x, y) => (x.s === 4) - (y.s === 4) || (lvl === 'facile' ? 0 : len(x.s) - len(y.s)) || half(y) - half(x) || x.r - y.r).slice(0, Z.chien).map(c => c.i);
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], L = this.legal(st);
            if (st.phase === 'bid') {
                // la force de la main ramenée à 18 cartes (la mesure du Tarot à 4)
                const v = T4().handScore(h) * 18 / h.length + (lvl === 'facile' ? Rr() * 16 - 8 : 0) + (st.n === 3 ? 9 : -2); // à 3, la défense n'est que deux : on prend plus souvent
                const want = v >= 81 ? 4 : v >= 71 ? 3 : v >= 56 ? 2 : v >= (lvl === 'difficile' ? 42 : 40) ? 1 : 0;
                return want > st.bid ? {t: 'bid', v: want} : {t: 'pass'};
            }
            if (st.phase === 'call') {
                // un Roi de la couleur où l'on a des honneurs (Dame, Cavalier) et pas le Roi ; sinon la plus longue sans le Roi
                const r = L[0].r, sc = s => { const S = h.filter(c => c.s === s); if (S.some(c => c.r === r)) return -50; return S.filter(c => c.r >= 11).length * 4 + S.length; };
                if (lvl === 'facile') return pickIn(Rr, L);
                return L.slice().sort((x, y) => sc(y.s) - sc(x.s))[0];
            }
            if (st.phase === 'ecart') return {t: 'discard', cards: this.ecartChoice(st, p, lvl)};
            if (lvl === 'facile' || L.length === 1) { const noPetit = L.filter(a => !(byId(st, a.c).s === 4 && byId(st, a.c).r === 1)); return pickIn(Rr, lvl === 'facile' || !noPetit.length ? L : noPetit); }
            const cards = L.map(a => byId(st, a.c)), pick = c => L[cards.indexOf(c)];
            const myCamp = this.camp(st, p), petit = cards.find(c => c.s === 4 && c.r === 1), ex = cards.find(c => c.s === 5);
            const keep = cards.filter(c => c !== petit && c !== ex), pool = keep.length ? keep : cards;
            const lastToPlay = st.trick.length === st.n - 1;
            if (!st.trick.length) {
                if (ex && h.length > 2 && lvl === 'difficile' && h.filter(c => c.s === 4).length < 3) return pick(ex);
                // le partenaire caché (à 5) : il joue la couleur appelée pour se montrer… ou pas ; le preneur la fait jouer
                if (st.n === 5 && st.called && !st.revealed && p === st.taker) { const low = pool.filter(c => c.s === st.called.s).sort((x, y) => x.r - y.r)[0]; if (low) return pick(low); }
                if (st.n === 5 && p === st.partner && !st.revealed) { const k = pool.find(c => c.s === st.called.s && c.r === st.called.r); if (k && lvl === 'difficile') return pick(k); }
                const king = pool.find(c => c.s < 4 && c.r === 14); if (king && myCamp === 1) return pick(king);
                if (myCamp === 0 && p === st.taker) { const big = pool.filter(c => c.s === 4).sort((x, y) => y.r - x.r)[0]; if (big && big.r >= 15) return pick(big); }
                return pick(pool.slice().sort((x, y) => (x.s === 4) - (y.s === 4) || half(x) - half(y) || x.r - y.r)[0]);
            }
            const w = T4().winnerOf(st.trick), kn = this.knows(st, p, w), friendly = kn === myCamp;
            if (petit && lastToPlay && !st.trick.some(x => x.c.s === 4) && cards.every(c => c.s === 4 || c.s === 5)) return pick(petit);
            if (friendly && (lastToPlay || lvl === 'difficile')) { const rich = pool.filter(c => c.s < 4).sort((x, y) => half(y) - half(x)); if (rich.length) return pick(rich[0]); }
            const beats = pool.filter(c => T4().winnerOf(st.trick.concat([{p, c}])) === p);
            if (!friendly && beats.length && (lastToPlay || st.trick.some(x => half(x.c) > 1) || lvl === 'difficile')) return pick(beats.sort((x, y) => (x.s === 5 ? -1 : x.s === 4 ? 100 + x.r : x.r) - (y.s === 5 ? -1 : y.s === 4 ? 100 + y.r : y.r))[0]);
            if (ex && h.length <= 3 && h.length > 1) return pick(ex);
            return pick(pool.slice().sort((x, y) => half(x) - half(y) || (x.s === 4 ? 100 + x.r : x.r) - (y.s === 4 ? 100 + y.r : y.r))[0]);
        },
        label(st, a) {
            if (a.t === 'pass') return i18n('Je passe');
            if (a.t === 'bid') return i18n(H().CONTRACTS[a.v]);
            if (a.t === 'call') return tname({s: a.s, r: a.r});
            if (a.t === 'discard') return i18n('Mettre à l’écart');
            if (a.t === 'play') return tname(byId(st, a.c) || {s: 4, r: 1});
            return '';
        },
        sel(st) { if (st.phase !== 'ecart') return null; const n = this.size(st).chien; return {n, say: i18n('Choisis {n} cartes à mettre à l’écart : {k} / {n}.', {n: String(n), k: '{k}'}), buttons: [{label: i18n('Mettre à l’écart'), make: sel => (sel.length === n ? {t: 'discard', cards: sel.slice()} : null)}], mark: new Set(st.chien.map(c => c.i))}; },
        view(st, me) {
            const out = [];
            if (st.phase === 'bid') { out.push({k: 'backs', n: st.chien.length, label: i18n('Le chien')}); return {blocks: out, say: st.bid ? i18n('Contrat demandé : {contract} ({name}).', {contract: i18n(H().CONTRACTS[st.bid]), name: nm(st, st.taker)}) : i18n('Personne n’a encore pris.')}; }
            if (st.phase === 'call') return {blocks: out, say: st.turn === me ? i18n('Tu as pris : appelle un Roi. Celui qui l’a sera ton partenaire, sans le dire.') : i18n('{name} appelle un Roi…', {name: nm(st, st.taker)})};
            if (st.phase === 'ecart') return {blocks: out, say: st.turn === me ? '' : i18n('{name} fait son écart…', {name: nm(st, st.taker)})};
            const tags = [i18n('{contract} de {name}', {contract: i18n(H().CONTRACTS[st.bid]), name: nm(st, st.taker)})];
            if (st.called) tags.push(st.revealed ? (st.partner >= 0 ? i18n('partenaire : {name}', {name: nm(st, st.partner)}) : i18n('seul contre quatre')) : i18n('Roi appelé : {card} (partenaire caché)', {card: tname(st.called)}));
            out.push({k: 'badge', text: tags.join(' · ')}); out.push({k: 'trick'});
            if (me === st.partner && !st.revealed) out.push({k: 'note', text: i18n('🤫 Tu as la carte appelée : tu joues avec {name}. Les autres ne le savent pas encore.', {name: nm(st, st.taker)})});
            return {blocks: out};
        },
        badges(st, p) { const out = []; if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'}); if (st.taker === p && st.bid && st.phase !== 'bid') out.push({text: i18n(H().CONTRACTS[st.bid]), kind: 'blue'}); if (st.revealed && st.partner === p) out.push({text: i18n('Partenaire'), kind: 'blue'}); return out; },
        scoreRows: st => st.total.map((v, p) => ({name: [p], v, d: st.lastScore?.[p]})),
        goal: st => i18n('Donne {n}. Partie en {target} donnes.', {n: String(st.manche), target: String(tarot35.manches)}),
        endLines(st) { const d = st.detail; if (!d) return []; return [i18n(d.win ? '{name} : {contract}, {pts} points pour {need} demandés ({bouts}) — réussi ✓' : '{name} : {contract}, {pts} points pour {need} demandés ({bouts}) — chuté', {name: nm(st, st.taker), contract: i18n(d.contract), pts: String(d.pts), need: String(d.need), bouts: plur(d.oud, 'bout', 'bouts')}) + (d.pab ? ' · ' + i18n('Petit au bout') : ''), st.n === 5 ? (d.partner >= 0 ? i18n('Partenaire : {name}.', {name: nm(st, d.partner)}) : i18n('Le preneur jouait seul contre quatre.')) : '']; },
        score: st => st.total,
    };

    C().add({k: 'coinche', name: 'Belote coinchée', icon: '♣️', E: coinche, players: [4], def: 4, deck: 32, teams: true,
        desc: 'La belote des enchères : annonce combien de points ton équipe fera (80 à 160, capot, générale) ; les adversaires peuvent coincher. Toi et Nord contre Ouest et Est.',
        rules: ['Jeu de 32 cartes, 8 chacun (3, 2 puis 3). Toi et Nord contre Ouest et Est. Rien n’est retourné : c’est l’enchère qui choisit l’atout.',
            'Les enchères, chacun son tour : un contrat (80, 90… jusqu’à 160 ; capot 250 = tous les plis pour l’équipe ; générale 500 = tous les plis pour celui qui l’annonce) avec une couleur d’atout, ou « passe ». Chaque enchère doit être plus forte que la précédente.',
            '« Coinche ! » : un adversaire pense que le contrat va chuter ; les points comptent double. L’équipe qui a annoncé peut alors « Surcoincher » (quatre fois). Après une coinche, on n’annonce plus.',
            'Trois « passe » de suite après une enchère : on joue. Quatre « passe » sans enchère : on redonne.',
            'Le jeu de la carte est celui de la Belote : fournir la couleur demandée ; sinon couper avec un atout (et monter si un atout est déjà posé), sauf si ton partenaire est maître du pli ; à l’atout, monter si on peut. Belote-rebelote (Roi et Dame d’atout) : 20.',
            'Points des plis : atout Valet 20, 9 14, As 11, 10 10, Roi 4, Dame 3 ; autres couleurs As 11, 10 10, Roi 4, Dame 3, Valet 2 ; dernier pli 10. En tout 162 (250 pour un capot). Pas d’autres annonces (tierce, cinquante…), comme en tournoi.',
            'Le décompte (comme dans les tournois de la Fédération) : les points des plis sont arrondis à la dizaine (85 → 90, 84 → 80). Contrat réussi (au moins le contrat ET plus que l’autre équipe, belote comprise) : l’équipe marque le contrat + ses points, l’autre ses points. Chute : l’autre équipe marque 160 + le contrat.',
            'Coinché : l’équipe qui gagne marque 160 + 2 fois le contrat (4 fois si surcoinché), l’autre rien. La belote reste toujours à l’équipe qui l’a. La première équipe à 1000 points (ou 2000) gagne.']});
    C().add({k: 'tarot35', name: 'Tarot à 3 et à 5', icon: '🂠', E: tarot35, players: [3, 5], def: 5, deck: 78, tarotFaces: true,
        desc: 'Le tarot des repas de famille : à 3, ou à 5 avec l’appel au Roi — le preneur se choisit un partenaire caché. Mêmes contrats et même décompte que le Tarot à 4.',
        rules: ['Les règles du Tarot à 4 (78 cartes, 21 atouts, l’Excuse ; Prise, Garde, Garde sans, Garde contre ; les bouts et le nombre de points à faire) : seule la distribution change.',
            'À 3 : 24 cartes chacun, 6 au chien. Le preneur joue seul contre les deux autres.',
            'À 5 : 15 cartes chacun, 3 au chien. Après les enchères, le preneur appelle un Roi (une Dame s’il a les quatre Rois). Celui qui a cette carte est son partenaire, mais ne le dit pas : on le découvre quand la carte appelée tombe sur la table.',
            'Si le Roi appelé est dans le chien ou dans la main du preneur, le preneur joue seul contre quatre.',
            'L’écart : 6 cartes à 3, 3 cartes à 5 (pas de Roi, ni de bout, ni la carte appelée ; un atout seulement si tu ne peux pas faire autrement).',
            'Le score de la donne, (25 + l’écart) × le contrat (+ 10 × le contrat pour le Petit au bout), est payé par chaque défenseur. À 3, le preneur reçoit deux parts. À 5, il reçoit deux parts et son partenaire une (quatre s’il est seul).',
            'Partie en 5 donnes. Pas de poignée ni de chelem dans cette version.']});
})();
