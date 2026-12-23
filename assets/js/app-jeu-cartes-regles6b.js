/* LCNDA — 🂡 Jeux de cartes à plusieurs, sixième série : ♦ la Canasta classique (à 2, ou à 4 en deux équipes). Les règles, sans écran
 * (testées dans Node : tests/test-jeux-cartes6.js). Elle s'ajoute à la liste de app-jeu-cartes-regles.js (LCNDA_CARTES.add) ;
 * sa table est celle de la sixième série (app-jeu-cartes6.js), avec l'aide pas à pas (coach) : ce qu'il faut faire maintenant, et pourquoi.
 *
 * 108 cartes : deux jeux de 52 et 4 Jokers (une carte : {r, s, i} ; Joker : r 0, s 4). Les Jokers et les 2 sont des cartes « folles ».
 *  - À 2 : 15 cartes chacun, on pioche 2 cartes et on en jette 1 ; il faut deux canastas pour sortir.
 *    À 4 (toi et Nord contre Ouest et Est) : 11 cartes chacun, on pioche 1 carte ; une canasta suffit pour sortir.
 *  - Les 3 rouges se posent tout de suite devant soi (100 chacun, 800 les quatre) et on pioche une carte à la place.
 *  - Une combinaison : au moins 3 cartes de même valeur, dont au moins 2 « naturelles » et au plus 3 folles. Une seule combinaison
 *    par valeur et par équipe : on y ajoute ses cartes. Une canasta : 7 cartes (500 sans folle, « propre » ; 300 avec, « sale »).
 *  - La première pose de l'équipe doit valoir 50 points (15 si l'équipe a moins de 0, 90 dès 1500, 120 dès 3000) :
 *    Joker 50, 2 et As 20, 8 à Roi 10, 4 à 7 et 3 noir 5.
 *  - Prendre le talon (toute la défausse) : il faut poser tout de suite sa carte du dessus avec deux cartes naturelles de même valeur
 *    de sa main. Si le talon n'est pas « gelé » (pas de carte folle dedans, et l'équipe a déjà posé), une naturelle et une folle
 *    suffisent, ou une combinaison de l'équipe de cette valeur. Un 3 noir ou une folle sur le dessus : on ne peut pas le prendre.
 *  - Sortir : poser ou jeter sa dernière carte, avec le nombre de canastas demandé : 100 de plus (200 si l'on n'avait encore rien posé).
 *  - Le décompte : les cartes posées + les canastas + les 3 rouges (comptés en moins si l'équipe n'a rien posé) + la sortie,
 *    moins les cartes restées en main. Pioche vide : la donne s'arrête. Partie en 5000 points (ou 2500).
 * Actions : {t: 'draw'} · {t: 'take', cards} · {t: 'meld', cards, r?} · {t: 'discard', c}.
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
    const sum = l => l.reduce((a, b) => a + b, 0);

    const wild = c => c.r === 0 || c.r === 2;
    const red3 = c => c.r === 3 && c.s < 2, black3 = c => c.r === 3 && c.s >= 2;
    const val = c => (c.r === 0 ? 50 : c.r === 2 || c.r === 1 ? 20 : c.r >= 8 ? 10 : 5);
    const RN = ['Joker', 'As', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'Valet', 'Dame', 'Roi'];
    const rankName = r => i18n(RN[r], {ctx: 'carte'});
    const cardName = c => (c.r === 0 ? i18n('Joker', {ctx: 'carte'}) : C().cardName(c));
    const deck = () => { const d = []; for (let k = 0; k < 2; k++) for (let s = 0; s < 4; s++) for (let r = 1; r <= 13; r++) d.push({r, s, i: d.length}); for (let k = 0; k < 4; k++) d.push({r: 0, s: 4, i: d.length}); return d; };
    const minOpen = score => (score < 0 ? 15 : score < 1500 ? 50 : score < 3000 ? 90 : 120);
    const ORDER = c => (c.r === 0 ? 99 : c.r === 2 ? 98 : c.r === 1 ? 14 : c.r);

    /**
     * Range des cartes en combinaisons : les naturelles par valeur, les folles là où il en manque (ou toutes sur r si on le dit).
     * Rend [{r, nat: [], wild: []}] ou {err}. Ne vérifie pas encore les règles (voir check).
     */
    function partition(cards, r) {
        const nat = cards.filter(c => !wild(c)), wl = cards.filter(wild), groups = new Map();
        nat.forEach(c => { if (!groups.has(c.r)) groups.set(c.r, {r: c.r, nat: [], wild: []}); groups.get(c.r).nat.push(c); });
        if (r != null) { if (!groups.has(r)) groups.set(r, {r, nat: [], wild: []}); groups.get(r).wild.push(...wl); return [...groups.values()]; }
        if (wl.length && !groups.size) return {err: i18n('Des cartes folles seules : choisis aussi la combinaison où les mettre.')};
        const list = [...groups.values()], rest = wl.slice();
        list.filter(g => g.nat.length === 2).forEach(g => { if (rest.length) g.wild.push(rest.shift()); });
        if (rest.length) list.slice().sort((a, b) => b.nat.length - a.nat.length)[0].wild.push(...rest);
        return list;
    }

    const canasta = {
        min: 2, max: 4, teams: true,
        target: st => (st.opts?.target === 2500 ? 2500 : 5000),
        tm: (st, p) => (st.n === 4 ? p % 2 : p),
        need: st => (st.n === 2 ? 2 : 1),
        deal(st) {
            const d = shuffle(deck(), R(st)), per = st.n === 2 ? 15 : 11, nt = st.n === 4 ? 2 : 2;
            st.dealer = (st.manche - 1) % st.n; st.hands = Array.from({length: st.n}, () => []);
            for (let k = 0; k < per; k++) for (let q = 1; q <= st.n; q++) st.hands[(st.dealer + q) % st.n].push(d.shift());
            st.stock = d; st.pile = []; st.melds = Array.from({length: nt}, () => []); st.red = Array.from({length: nt}, () => []);
            st.opened = Array.from({length: nt}, () => false); st.frozen = false; st.teamTotal = st.teamTotal || Array(nt).fill(0);
            st.hands.forEach((h, p) => this.layRed(st, p));
            // la carte retournée : une folle ou un 3 rouge gèle le talon et on en retourne une autre
            let c = st.stock.shift(); st.pile.push(c);
            while (wild(c) || red3(c)) { st.frozen = true; c = st.stock.shift(); st.pile.push(c); }
            st.turn = (st.dealer + 1) % st.n; st.phase = 'draw'; st.result = null; st.detail = null; st.wentOut = -1; st.lastAct = null;
            st.hands.forEach(h => this.sort(h)); st.openedAtTurn = st.opened.slice();
        },
        sort: h => h.sort((a, b) => ORDER(a) - ORDER(b) || a.s - b.s),
        /** les 3 rouges de la main se posent, on pioche à la place */
        layRed(st, p) {
            const h = st.hands[p], t = this.tm(st, p);
            for (let guard = 0; guard < 8; guard++) {
                const r3 = h.filter(red3); if (!r3.length) break;
                r3.forEach(c => { h.splice(h.indexOf(c), 1); st.red[t].push(c); log(st, i18n('{name} pose un 3 rouge.', {name: nm(st, p)})); const n = st.stock.shift(); if (n) h.push(n); });
            }
        },
        meldOf: (st, t, r) => st.melds[t].find(m => m.r === r) || null,
        isCanasta: m => m.cards.length >= 7,
        canastas(st, t) { return st.melds[t].filter(m => m.cards.length >= 7).length; },
        top: st => st.pile[st.pile.length - 1] || null,
        /** le talon gelé pour cette équipe : une folle dedans (ou au départ), ou l'équipe n'a encore rien posé */
        frozenFor(st, t) { return st.frozen || !st.opened[t]; },
        /** vérifie les combinaisons après ajout : rend un message ou '' */
        check(st, t, groups, goingOut) {
            for (const g of groups) {
                if (g.r === 3 && g.nat.some(red3)) return i18n('Les 3 rouges ne se posent pas en combinaison.');
                if (g.r === 3) { if (g.wild.length) return i18n('Les 3 noirs se posent sans carte folle.'); if (!goingOut) return i18n('Les 3 noirs ne se posent que pour sortir.'); }
                const m = this.meldOf(st, t, g.r), nat = (m ? m.cards.filter(c => !wild(c)).length : 0) + g.nat.length, wl = (m ? m.cards.filter(wild).length : 0) + g.wild.length;
                if (nat + wl < 3) return i18n('Une combinaison : au moins 3 cartes de même valeur.');
                if (nat < 2) return i18n('Une combinaison a au moins 2 cartes naturelles (pas des Jokers ni des 2).');
                if (wl > 3) return i18n('Pas plus de 3 cartes folles dans une combinaison.');
            }
            return '';
        },
        /** ajoute les groupes aux combinaisons de l'équipe ; rend les points posés */
        apply(st, t, groups) {
            let pts = 0;
            groups.forEach(g => {
                let m = this.meldOf(st, t, g.r); if (!m) { m = {r: g.r, cards: []}; st.melds[t].push(m); }
                const add = g.nat.concat(g.wild); m.cards.push(...add); pts += sum(add.map(val));
            });
            st.melds[t].sort((a, b) => ORDER({r: a.r}) - ORDER({r: b.r}));
            return pts;
        },
        groupPts: groups => sum(groups.map(g => sum(g.nat.concat(g.wild).map(val)))),
        canGoOut(st, t, extra = 0) { return this.canastas(st, t) + extra >= this.need(st); },
        /** les canastas qu'auraient les combinaisons après ces groupes */
        newCanastas(st, t, groups) { let k = 0; groups.forEach(g => { const m = this.meldOf(st, t, g.r), was = m ? m.cards.length : 0, now = was + g.nat.length + g.wild.length; if (was < 7 && now >= 7) k++; }); return k; },
        legal(st) {
            if (st.over || st.phase === 'end') return [];
            const p = st.turn, h = st.hands[p], t = this.tm(st, p), out = [];
            if (st.phase === 'draw') {
                if (st.stock.length) out.push({t: 'draw'});
                const tk = this.takeOptions(st, p); out.push(...tk);
                if (!out.length) out.push({t: 'draw'}); // pioche vide : la donne s'arrête (play s'en charge)
                return out;
            }
            // poser ce qui se pose tout seul (pour l'ordinateur et les conseils), puis jeter une carte
            this.meldOptions(st, p).forEach(a => out.push(a));
            h.forEach(c => { if (h.length > 1 || this.canGoOut(st, t)) out.push({t: 'discard', c: c.i}); });
            return out;
        },
        /** prendre le talon : les façons simples (deux naturelles ; une naturelle et une folle ; la combinaison de l'équipe) */
        takeOptions(st, p) {
            const top = this.top(st), h = st.hands[p], t = this.tm(st, p); if (!top || wild(top) || black3(top) || red3(top)) return [];
            const nat = h.filter(c => c.r === top.r && !wild(c)), wl = h.filter(wild), out = [];
            const fz = this.frozenFor(st, t);
            const opts = [];
            if (nat.length >= 2) opts.push(nat.slice(0, nat.length));
            if (!fz && nat.length >= 1 && wl.length) opts.push([nat[0], wl[0]]);
            if (!fz && this.meldOf(st, t, top.r)) opts.push([]);
            opts.forEach(cards => { const a = {t: 'take', cards: cards.map(c => c.i)}; if (!this.tryTake(st, p, a).msg) out.push(a); });
            // pas encore posé : la première pose peut compter d'autres combinaisons de la main
            if (!st.opened[t] && nat.length >= 2 && !out.length) {
                const more = this.bestOpen(st, p, [top]); if (more) { const a = {t: 'take', cards: nat.slice(0, 2).map(c => c.i).concat(more.filter(c => c.r !== top.r || wild(c)).map(c => c.i))}; if (!this.tryTake(st, p, a).msg) out.push(a); }
            }
            return out;
        },
        /** ce que donnerait « prendre le talon » avec ces cartes : {msg} ou {groups} */
        tryTake(st, p, a) {
            const top = this.top(st), h = st.hands[p], t = this.tm(st, p);
            if (!top) return {msg: i18n('Le talon est vide.')};
            if (black3(top)) return {msg: i18n('Un 3 noir sur le talon : on ne peut pas le prendre ce tour-ci.')};
            if (wild(top)) return {msg: i18n('Une carte folle sur le talon : on ne peut pas le prendre.')};
            const ids = [...new Set(a.cards || [])], cards = ids.map(i => h.find(c => c.i === i));
            if (cards.some(c => !c)) return {msg: i18n('Cette carte n’est pas dans ta main.')};
            const same = cards.filter(c => c.r === top.r && !wild(c)), wl = cards.filter(wild), others = cards.filter(c => !same.includes(c) && !wild(c));
            const fz = this.frozenFor(st, t), m = this.meldOf(st, t, top.r);
            if (fz && same.length < 2) return {msg: st.opened[t] ? i18n('Le talon est gelé (une carte folle dedans) : il faut deux cartes naturelles comme celle du dessus.') : i18n('Pour prendre le talon avant ta première pose, il faut deux cartes naturelles comme celle du dessus.')};
            if (!fz && !m && same.length < 1) return {msg: i18n('Pour prendre le talon, il faut poser sa carte du dessus avec des cartes de même valeur de ta main.')};
            if (!fz && !m && same.length + wl.length < 2) return {msg: i18n('Il faut au moins deux cartes de ta main avec celle du dessus.')};
            const g0 = {r: top.r, nat: [top, ...same], wild: wl};
            let groups = [g0];
            if (others.length) { const pr = partition(others); if (pr.err) return {msg: pr.err}; groups = groups.concat(pr); }
            const left = h.length - cards.length + st.pile.length - 1;
            const err = this.check(st, t, groups, false); if (err) return {msg: err};
            if (!st.opened[t] && this.groupPts(groups) < minOpen(st.teamTotal[t])) return {msg: i18n('Ta première pose doit valoir au moins {n} points (là : {k}).', {n: String(minOpen(st.teamTotal[t])), k: String(this.groupPts(groups))})};
            if (left < 2 && !this.canGoOut(st, t, this.newCanastas(st, t, groups))) return {msg: i18n('Garde au moins deux cartes : pour sortir, il faut d’abord une canasta.')};
            return {groups};
        },
        /** les combinaisons qu'on peut poser de sa main (pour l'ordinateur) : rend une liste d'actions {t: 'meld', cards} */
        meldOptions(st, p) {
            const h = st.hands[p], t = this.tm(st, p), out = [];
            if (!st.opened[t]) { const o = this.bestOpen(st, p, []); if (o) out.push({t: 'meld', cards: o.map(c => c.i)}); return out; }
            const by = new Map(); h.filter(c => !wild(c) && c.r !== 3).forEach(c => { if (!by.has(c.r)) by.set(c.r, []); by.get(c.r).push(c); });
            by.forEach((list, r) => { if (list.length >= 3 || this.meldOf(st, t, r)) out.push({t: 'meld', cards: list.map(c => c.i)}); });
            // les folles : sur la combinaison la plus près de la canasta
            const wl = h.filter(wild);
            if (wl.length) { const near = st.melds[t].filter(m => m.cards.length < 7 && m.cards.filter(wild).length < 3).sort((a, b) => b.cards.length - a.cards.length)[0]; if (near) out.push({t: 'meld', cards: [wl[0].i], r: near.r}); }
            return out.filter(a => !this.tryMeld(st, p, a).msg);
        },
        /** la meilleure première pose de la main (avec ces cartes en plus, déjà sur la table) : rend des cartes ou null */
        bestOpen(st, p, extra) {
            const h = st.hands[p], t = this.tm(st, p), need = minOpen(st.teamTotal[t]);
            const by = new Map(); h.concat(extra).filter(c => !wild(c) && c.r !== 3).forEach(c => { if (!by.has(c.r)) by.set(c.r, []); by.get(c.r).push(c); });
            const wl = h.filter(wild).slice(); let cards = [], pts = 0;
            by.forEach(list => { if (list.length >= 3) { cards.push(...list); pts += sum(list.map(val)); } });
            const pairs = [...by.values()].filter(l => l.length === 2).sort((a, b) => val(b[0]) - val(a[0]));
            for (const pr of pairs) { if (pts >= need || !wl.length) break; const w = wl.shift(); cards.push(...pr, w); pts += sum(pr.map(val)) + val(w); }
            // encore court : des folles sur les combinaisons de 3 et plus
            while (pts < need && wl.length) { const g = [...by.values()].find(l => l.length >= 3 && cards.filter(c => c.r === l[0].r && wild(c)).length < 1); if (!g) break; const w = wl.shift(); cards.push(w); pts += val(w); }
            if (pts < need) return null;
            const fromHand = cards.filter(c => !extra.includes(c));
            if (h.length - fromHand.length < 2) return null;
            return fromHand;
        },
        tryMeld(st, p, a) {
            const h = st.hands[p], t = this.tm(st, p);
            const ids = [...new Set(a.cards || [])], cards = ids.map(i => h.find(c => c.i === i));
            if (!cards.length || cards.some(c => !c)) return {msg: i18n('Choisis des cartes de ta main.')};
            if (a.r != null && (!this.meldOf(st, t, a.r) || cards.some(c => !wild(c) && c.r !== a.r))) return {msg: i18n('Ces cartes ne vont pas sur cette combinaison.')};
            const groups = partition(cards, a.r); if (groups.err) return {msg: groups.err};
            const left = h.length - cards.length, out = this.canGoOut(st, t, this.newCanastas(st, t, groups));
            const err = this.check(st, t, groups, left <= 1 && out); if (err) return {msg: err};
            if (!st.opened[t] && this.groupPts(groups) < minOpen(st.teamTotal[t])) return {msg: i18n('Ta première pose doit valoir au moins {n} points (là : {k}).', {n: String(minOpen(st.teamTotal[t])), k: String(this.groupPts(groups))})};
            if (left <= 1 && !out) return {msg: this.need(st) > 1 ? i18n('Garde au moins deux cartes : pour sortir, il faut d’abord {n} canastas.', {n: String(this.need(st))}) : i18n('Garde au moins deux cartes : pour sortir, il faut d’abord une canasta.')};
            return {groups};
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p], t = this.tm(st, p);
            if (st.phase === 'draw') {
                if (a.t === 'draw') {
                    if (!st.stock.length) { log(st, i18n('La pioche est vide : la donne s’arrête.')); return this.endManche(st, -1); }
                    const k = this.need(st) === 2 ? 2 : 1, got = [];
                    for (let j = 0; j < k && st.stock.length; j++) got.push(st.stock.shift());
                    h.push(...got); this.layRed(st, p); this.sort(h); st.phase = 'act'; st.drawn = got.map(c => c.i).filter(i => h.some(c => c.i === i));
                    log(st, i18n(k === 2 ? '{name} pioche 2 cartes.' : '{name} pioche.', {name: nm(st, p)})); st.openedAtTurn = st.opened.slice(); return {ok: true};
                }
                if (a.t === 'take') {
                    const r = this.tryTake(st, p, a); if (r.msg) return {ok: false, msg: r.msg};
                    const top = st.pile.pop(), used = (a.cards || []).map(i => h.find(c => c.i === i));
                    used.forEach(c => h.splice(h.indexOf(c), 1));
                    st.openedAtTurn = st.opened.slice();
                    this.apply(st, t, r.groups); st.opened[t] = true;
                    const n = st.pile.length; h.push(...st.pile); st.drawn = st.pile.map(c => c.i); st.pile = []; st.frozen = false; this.sort(h);
                    log(st, i18n('{name} prend le talon avec {card} ({n} cartes de plus).', {name: nm(st, p), card: cardName(top), n: String(n)}));
                    st.phase = 'act'; st.lastAct = {p, k: 'take'}; return {ok: true};
                }
                return {ok: false, msg: i18n('Pioche, ou prends le talon.')};
            }
            if (st.phase !== 'act') return {ok: false};
            if (a.t === 'meld') {
                const r = this.tryMeld(st, p, a); if (r.msg) return {ok: false, msg: r.msg};
                (a.cards || []).forEach(i => { const k = h.findIndex(c => c.i === i); if (k >= 0) h.splice(k, 1); });
                const pts = this.apply(st, t, r.groups); st.opened[t] = true;
                log(st, i18n('{name} pose {list} ({n} points).', {name: nm(st, p), list: r.groups.map(g => `${g.nat.length + g.wild.length} × ${rankName(g.r)}`).join(', '), n: String(pts)}));
                st.melds[t].forEach(m => { if (m.cards.length >= 7 && !m.done) { m.done = true; log(st, i18n(m.cards.some(wild) ? '{name} : canasta sale de {rank} !' : '{name} : canasta propre de {rank} !', {name: nm(st, p), rank: rankName(m.r)})); } });
                if (!h.length) return this.goOut(st, p);
                return {ok: true};
            }
            if (a.t === 'discard') {
                const c = h.find(x => x.i === a.c); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
                if (h.length === 1 && !this.canGoOut(st, t)) return {ok: false, msg: this.need(st) > 1 ? i18n('Pour sortir, il faut d’abord {n} canastas.', {n: String(this.need(st))}) : i18n('Pour sortir, il faut d’abord une canasta.')};
                h.splice(h.indexOf(c), 1); st.pile.push(c); if (wild(c)) st.frozen = true;
                log(st, i18n('{name} jette {card}.', {name: nm(st, p), card: cardName(c)})); st.drawn = [];
                if (!h.length) return this.goOut(st, p);
                st.turn = (p + 1) % st.n; st.phase = 'draw'; return {ok: true};
            }
            return {ok: false, msg: i18n('Pose des combinaisons, puis jette une carte.')};
        },
        goOut(st, p) { st.wentOut = p; log(st, i18n('{name} sort !', {name: nm(st, p)})); return this.endManche(st, p); },
        /** le décompte d'une donne, équipe par équipe */
        count(st, out) {
            const nt = st.melds.length;
            return Array.from({length: nt}, (_, t) => {
                const melded = sum(st.melds[t].map(m => sum(m.cards.map(val))));
                const can = sum(st.melds[t].filter(m => m.cards.length >= 7).map(m => (m.cards.some(wild) ? 300 : 500)));
                const rv = st.red[t].length === 4 ? 800 : st.red[t].length * 100, red = st.opened[t] ? rv : -rv;
                const outB = out >= 0 && this.tm(st, out) === t ? (st.openedAtTurn && !st.openedAtTurn[t] ? 200 : 100) : 0;
                const left = sum(st.hands.filter((h, q) => this.tm(st, q) === t).flat().map(val));
                return {melded, can, red, out: outB, left, total: melded + can + red + outB - left};
            });
        },
        endManche(st, out) {
            const d = this.count(st, out); st.detail = d; st.lastScore = d.map(x => x.total);
            d.forEach((x, t) => { st.teamTotal[t] += x.total; });
            st.total = Array.from({length: st.n}, (_, p) => st.teamTotal[this.tm(st, p)]); st.phase = 'end';
            const goal = this.target(st), best = Math.max(...st.teamTotal);
            if (best >= goal && st.teamTotal.filter(v => v === best).length === 1) { const wt = st.teamTotal.indexOf(best); st.winTeam = wt; st.winner = st.n === 4 ? wt : wt; st.over = true; st.phase = 'over'; log(st, st.n === 4 ? i18n('L’équipe de {a} et {b} gagne la partie.', wt === 0 ? {a: nm(st, 0), b: nm(st, 2)} : {a: nm(st, 1), b: nm(st, 3)}) : i18n('{name} gagne la partie.', {name: nm(st, wt)})); }
            return {ok: true};
        },
        /* ── l'ordinateur ── */
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], t = this.tm(st, p);
            if (st.phase === 'draw') {
                const tk = this.takeOptions(st, p);
                if (tk.length && (st.pile.length >= (lvl === 'facile' ? 4 : 2) || !st.opened[t] || lvl === 'difficile') && !(lvl === 'facile' && Rr() < 0.3)) return tk[0];
                return {t: 'draw'};
            }
            const M = this.meldOptions(st, p);
            if (M.length && !(lvl === 'facile' && Rr() < 0.35)) {
                // le difficile garde ses folles en main tant qu'il ne peut pas finir une canasta
                const good = M.filter(a => !(lvl !== 'facile' && a.r != null && (this.meldOf(st, t, a.r)?.cards.length || 0) < (lvl === 'difficile' ? 6 : 5)));
                if (good.length) return good[0];
            }
            return this.aiDiscard(st, p, lvl, Rr);
        },
        aiDiscard(st, p, lvl, Rr) {
            const h = st.hands[p], t = this.tm(st, p), L = h.filter(c => h.length > 1 || this.canGoOut(st, t));
            if (!L.length) return {t: 'discard', c: h[0].i};
            if (lvl === 'facile') { const nw = L.filter(c => !wild(c)); return {t: 'discard', c: (nw.length ? nw : L)[Math.floor(Rr() * (nw.length ? nw : L).length)].i}; }
            const opp = Array.from({length: st.melds.length}, (_, x) => x).filter(x => x !== t), oppR = new Set(opp.flatMap(x => st.melds[x].map(m => m.r)));
            const cnt = r => h.filter(c => c.r === r && !wild(c)).length;
            const sc = c => {
                if (wild(c)) return 1000;
                if (black3(c)) return -50;
                let v = val(c) + cnt(c.r) * 12 + (this.meldOf(st, t, c.r) ? 40 : 0);
                if (oppR.has(c.r) && !st.frozen) v += lvl === 'difficile' ? 60 : 25; // l'autre équipe pourrait prendre le talon
                return v;
            };
            return {t: 'discard', c: L.slice().sort((x, y) => sc(x) - sc(y))[0].i};
        },
        /* ── pour la table ── */
        label(st, a) {
            if (a.t === 'draw') return i18n(this.need(st) === 2 ? 'Piocher 2 cartes' : 'Piocher');
            if (a.t === 'take') return i18n('Prendre le talon');
            if (a.t === 'meld') return i18n('Poser', {ctx: 'jeu'});
            if (a.t === 'discard') { const c = st.hands[st.turn].find(x => x.i === a.c); return i18n('Jeter {card}', {card: c ? cardName(c) : ''}); }
            return '';
        },
        cardName,
        sel(st, me) {
            if (st.turn !== me) return null;
            const t = this.tm(st, me);
            if (st.phase === 'draw') return {free: true, say: '', buttons: [{label: i18n(this.need(st) === 2 ? 'Piocher 2 cartes' : 'Piocher'), make: () => ({t: 'draw'}), always: true}, {label: i18n('Prendre le talon avec ces cartes'), make: sel => ({t: 'take', cards: sel.slice()}), always: true}]};
            return {free: true, buttons: [{label: i18n('Poser ces cartes'), make: sel => (sel.length ? {t: 'meld', cards: sel.slice()} : null)}, {label: i18n('Jeter cette carte'), make: sel => (sel.length === 1 ? {t: 'discard', c: sel[0]} : null)}],
                target: (sel, id) => (sel.length ? {t: 'meld', cards: sel.slice(), r: Number(id)} : null), targets: st.melds[t].map(m => String(m.r)), mark: new Set(st.drawn || [])};
        },
        view(st, me) {
            const out = [], top = this.top(st), t0 = this.tm(st, me);
            out.push({k: 'piles', list: [{label: i18n('Pioche'), n: st.stock.length, back: true}, {label: st.frozen ? i18n('Talon gelé ❄') : i18n('Talon'), cards: top ? [top] : [], n: st.pile.length}]});
            const teams = st.melds.map((ms, t) => ({t, ms}));
            teams.sort((a, b) => (a.t === t0 ? 1 : 0) - (b.t === t0 ? 1 : 0)).forEach(({t, ms}) => {
                const who = st.n === 4 ? (t === t0 ? i18n('Ton équipe') : i18n('L’autre équipe')) : (t === t0 ? i18n('Toi') : nm(st, t));
                out.push({k: 'melds', label: `${who} · ${st.opened[t] ? i18n('a posé') : i18n('rien posé')} · ${i18n('canastas : {n}', {n: String(this.canastas(st, t))})}${st.red[t].length ? ' · ' + i18n('3 rouges : {n}', {n: String(st.red[t].length)}) : ''}`, mine: t === t0,
                    list: ms.map(m => ({id: String(m.r), label: `${rankName(m.r)} ×${m.cards.length}${m.cards.length >= 7 ? (m.cards.some(wild) ? ' · ' + i18n('canasta sale') : ' · ' + i18n('canasta propre')) : ''}`, cards: m.cards, done: m.cards.length >= 7}))});
            });
            return {blocks: out, coach: this.coach(st, me)};
        },
        /** 📘 l'aide pas à pas : où on en est et ce qu'on peut faire maintenant (pour la personne) */
        coach(st, me) {
            const t = this.tm(st, me), h = st.hands[me] || [], need = minOpen(st.teamTotal[t]), top = this.top(st), steps = [];
            if (st.phase === 'end' || st.over) return [];
            if (st.turn !== me) return [{now: true, text: i18n('Attends ton tour. Regarde ce que les autres posent et jettent.')}];
            const k = this.need(st);
            steps.push({now: st.phase === 'draw', text: st.phase === 'draw' ? i18n(k === 2 ? '1. Pioche 2 cartes, ou prends tout le talon.' : '1. Pioche une carte, ou prends tout le talon.') : i18n('1. Pioché ✓')});
            if (st.phase === 'draw' && top) {
                const tk = this.takeOptions(st, me);
                steps.push({tip: true, text: tk.length ? i18n('💡 Tu peux prendre le talon ({n} cartes) : choisis tes cartes de même valeur que {card}, puis « Prendre le talon avec ces cartes ».', {n: String(st.pile.length), card: cardName(top)}) : black3(top) ? i18n('Le 3 noir bloque le talon pour ce tour.') : this.frozenFor(st, t) ? i18n('Le talon est gelé : il faudrait deux {rank} naturels dans ta main pour le prendre.', {rank: rankName(top.r)}) : i18n('Tu n’as pas de quoi prendre le talon : pioche.')});
            }
            const opened = st.opened[t];
            steps.push({now: st.phase === 'act', text: opened ? i18n('2. Pose de nouvelles combinaisons (3 cartes de même valeur), ou ajoute des cartes sur celles de ton équipe : choisis-les, puis « Poser » ou clique la combinaison.') : i18n('2. Ta première pose doit valoir au moins {n} points en tout (Joker 50, 2 et As 20, 8 à Roi 10, 4 à 7 : 5). Tu peux aussi attendre.', {n: String(need)})});
            if (st.phase === 'act') {
                const o = this.meldOptions(st, me);
                steps.push({tip: true, text: o.length ? (opened ? i18n('💡 Tu as de quoi poser : le conseil 💡 te montre quoi.') : i18n('💡 Tu as de quoi faire ta première pose !')) : (opened ? i18n('Rien de plus à poser pour l’instant.') : i18n('Pas encore assez pour la première pose : garde tes paires.'))});
            }
            steps.push({now: false, text: i18n('3. Jette une carte : ton tour est fini. Une carte folle jetée gèle le talon ; un 3 noir le bloque pour le suivant.')});
            steps.push({now: false, text: k === 2 ? i18n('🏁 Pour sortir, il faut deux canastas (7 cartes de même valeur). Ton équipe en a {n}.', {n: String(this.canastas(st, t))}) : i18n('🏁 Pour sortir, il faut une canasta (7 cartes de même valeur). Ton équipe en a {n}.', {n: String(this.canastas(st, t))})});
            return steps;
        },
        badges(st, p) { const out = []; if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'}); if (st.n === 4 && p === 2) out.push({text: i18n('Partenaire'), kind: 'blue'}); return out; },
        scoreRows(st) { return st.n === 4 ? [{name: [0, 2], v: st.teamTotal[0], d: st.lastScore?.[0]}, {name: [1, 3], v: st.teamTotal[1], d: st.lastScore?.[1]}] : [0, 1].map(p => ({name: [p], v: st.teamTotal[p], d: st.lastScore?.[p]})); },
        goal: st => i18n('Donne {n}. Partie en {target} points.', {n: String(st.manche), target: String(canasta.target(st))}),
        endLines(st) {
            const d = st.detail; if (!d) return [];
            const who = t => (st.n === 4 ? `${nm(st, t)} + ${nm(st, t + 2)}` : nm(st, t));
            return d.map((x, t) => `${who(t)} : ${i18n('posé {a} · canastas {b} · 3 rouges {c} · sortie {d} · en main −{e}', {a: String(x.melded), b: String(x.can), c: String(x.red), d: String(x.out), e: String(x.left)})} = ${x.total}`);
        },
        score: st => st.total,
        partition, minOpen, val, wild,
    };

    C().add({k: 'canasta', name: 'Canasta', icon: '♦️', E: canasta, players: [2, 4], def: 4, deck: 108, teams: true,
        desc: 'Le jeu des grands-parents, avec deux jeux et quatre Jokers : pose des combinaisons de cartes de même valeur et fais des canastas de 7. À 2, ou à 4 en équipes. Une aide pas à pas t’accompagne.',
        rules: ['108 cartes : deux jeux de 52 et 4 Jokers. Les Jokers et les 2 sont des cartes « folles » : elles remplacent n’importe quelle valeur. À 2 : 15 cartes chacun ; à 4 (toi et Nord contre Ouest et Est) : 11 cartes chacun.',
            'À ton tour : pioche (2 cartes à deux joueurs, 1 à quatre) ou prends tout le talon ; pose des combinaisons si tu veux ; puis jette une carte.',
            'Une combinaison : au moins 3 cartes de même valeur, dont au moins 2 naturelles et au plus 3 folles. Une seule par valeur et par équipe : on ajoute ses cartes dessus. 7 cartes font une canasta : 500 points sans folle (propre), 300 avec (sale).',
            'La première pose de l’équipe doit valoir au moins 50 points (15 si l’équipe a moins de 0 ; 90 dès 1500 ; 120 dès 3000). Joker 50, 2 et As 20, de 8 à Roi 10, de 4 à 7 et 3 noir 5.',
            'Les 3 rouges se posent tout de suite devant toi (100 chacun, 800 les quatre) et tu pioches une carte à la place. Les 3 noirs ne se posent que pour sortir ; jetés, ils bloquent le talon pour le joueur suivant.',
            'Prendre le talon : pose tout de suite sa carte du dessus avec deux cartes naturelles de même valeur de ta main. Si le talon n’est pas gelé (ni carte folle dedans, et ton équipe a déjà posé), une naturelle et une folle suffisent, ou ta combinaison de cette valeur. Une folle jetée gèle le talon.',
            'Sortir : poser ou jeter ta dernière carte. Il faut deux canastas à 2 joueurs, une à 4. Sortie : 100 (200 si tu n’avais encore rien posé). Pas de « Puis-je sortir ? » au partenaire dans cette version.',
            'Le décompte : les cartes posées, les canastas, les 3 rouges (en moins si l’équipe n’a rien posé), la sortie, moins les cartes restées en main. Pioche vide : la donne s’arrête. Partie en 5000 points (ou 2500).']});
})();
