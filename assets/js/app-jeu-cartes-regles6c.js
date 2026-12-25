/* LCNDA — 🂡 Jeux de cartes à plusieurs, sixième série : 🗺 les jeux de cartes des régions des ancêtres. Les règles, sans écran
 * (testées dans Node : tests/test-jeux-cartes6.js) ; la table commune de la série est dans app-jeu-cartes6.js.
 * Chaque jeu a son jeu de cartes (les dessins sont faits par l'app, génériques) :
 *  - 🟡 Aluette (Vendée, Bretagne, pays de Loire, Poitou) : 48 cartes espagnoles (deniers, coupes, épées, bâtons ; 1 à 9, Valet 10,
 *    Cavalier 11, Roi 12), 4 joueurs en 2 équipes, 9 cartes chacun ; pas d'atout, pas d'obligation de fournir ; l'ordre est celui
 *    des « luettes » : Monsieur (3 de deniers), Madame (3 de coupes), le Borgne (2 de deniers), la Vache (2 de coupes), le Grand neuf
 *    (9 de coupes), le Petit neuf (9 de deniers), le Deux de chêne (2 de bâtons), le Deux d'écrit (2 d'épées), puis les As, les Rois,
 *    les Cavaliers, les Valets, 9, 8… 3. Deux cartes égales les plus fortes : le pli est « pourri » (à personne). L'équipe qui fait le plus de
 *    plis gagne la manche (égalité : celle du premier pli gagné). Les partenaires se font des signes (ici : des gestes montrés à l'écran).
 *  - 🃏 Truc (Gascogne, Languedoc) : 32 cartes, à 2 ou à 4 (2 équipes), 3 cartes chacun, l'ordre 3, 2, As, Roi, Dame, Valet, 10, 9, 8, 7
 *    (les couleurs ne comptent pas). Deux plis sur trois gagnent la main ; « Truc ! » fait monter l'enjeu d'un point : l'autre tient,
 *    se couche (et perd l'enjeu d'avant) ou relance. Partie en 12 points.
 *  - 💰 Bourre (Sud-Ouest) : 32 cartes, 3 à 6 joueurs, des jetons (jamais d'argent). Chacun met un jeton au pot, 5 cartes, la dernière du
 *    donneur donne l'atout. On dit « je joue » ou « je passe », on change des cartes, puis 5 plis : il faut fournir et monter, sinon
 *    couper (et surcouper). Le plus de plis prend le pot ; un joueur sans pli est « bourré » : il remet autant que le pot.
 *  - 🇨🇭 Jass (Alsace, Suisse ; le « Schieber », la forme la plus jouée) : 36 cartes (6 à As), 4 joueurs en 2 équipes, 9 cartes chacun.
 *    Celui qui commence choisit l'atout, « Obenabe » (sans atout, l'As en haut) ou « Undenufe » (sans atout, le 6 en haut), ou « schiebe »
 *    (passe le choix à son partenaire). Atout : Valet (le Bour) 20, 9 (le Nell) 14, As 11, 10 10, Roi 4, Dame 3. Dernier pli 5 ; tous les plis
 *    100 de plus ; « Stöck » (Roi et Dame d'atout) 20. Partie en 1000 points (ou 500). Pas d'autres annonces (Weis) dans cette version.
 *  - 🇮🇹 Scopa (Italie, Corse, Nice) : 40 cartes italiennes (1 à 7, Valet 8, Cavalier 9, Roi 10), à 2 ou à 4 (2 équipes). On prend sur la table
 *    une carte de même valeur (obligatoire si elle y est), ou des cartes dont la somme fait la valeur. Vider la table : une « scopa » (1 point).
 *    À la fin : les cartes (le plus), les deniers (le plus), le 7 de deniers (« settebello »), la « primiera », 1 point chacun. Partie en 11.
 * regionsFor(persons) : les jeux à proposer en premier d'après les lieux de l'arbre (naissance, baptême, décès, résidences).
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
    const plur = (n, one, many) => { const I = I18(); return I ? I.plural(n, one, many) : `${n} ${n > 1 ? many : one}`; };
    const R = st => P().rng(`${st.seed}:${st.manche}:${st.rs++}`);
    const log = (st, msg) => { st.log.push(msg); if (st.log.length > 80) st.log.shift(); };
    const nm = (st, p) => st.names[p] || i18n('Joueur {n}', {n: String(p + 1)});
    const pickIn = (Rr, list) => list[Math.floor(Rr() * list.length)];
    const sum = l => l.reduce((a, b) => a + b, 0);
    const byId = (st, i) => st.hands.flat().find(c => c.i === i) || null;
    const SUIT = ['♥', '♦', '♠', '♣'];
    const team2 = (st, p) => (st.n === 4 ? p % 2 : p);
    const pairName = (st, t) => (st.n === 4 ? `${nm(st, t)} + ${nm(st, t + 2)}` : nm(st, t));
    const winLog = (st, t) => log(st, st.n === 4 ? i18n('L’équipe de {a} et {b} gagne la partie.', t === 0 ? {a: nm(st, 0), b: nm(st, 2)} : {a: nm(st, 1), b: nm(st, 3)}) : i18n('{name} gagne la partie.', {name: nm(st, t)}));

    /* ═════ Les jeux de cartes ═════ */
    const LATIN = [SENS('deniers', 'coins'), 'coupes', 'épées', 'bâtons'];
    const latinSuit = s => i18n(LATIN[s], {ctx: 'carte'});
    const ES_RANK = {1: 'As', 10: 'Valet', 11: 'Cavalier', 12: 'Roi'}, IT_RANK = {1: 'As', 8: 'Valet', 9: 'Cavalier', 10: 'Roi'};
    const deckEs = () => { const d = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 12; r++) d.push({r, s, i: d.length}); return d; };
    const deckIt = () => { const d = []; for (let s = 0; s < 4; s++) for (let r = 1; r <= 10; r++) d.push({r, s, i: d.length}); return d; };
    const deck36 = () => { const d = []; for (let s = 0; s < 4; s++) for (const r of [1, 6, 7, 8, 9, 10, 11, 12, 13]) d.push({r, s, i: d.length}); return d; };
    const latinName = (c, map) => i18n('{rank} de {suit}', {rank: map[c.r] ? i18n(map[c.r], {ctx: 'carte'}) : String(c.r), suit: latinSuit(c.s)});
    /** pour la table : la marque d'une carte (« R », « 7 »), et le portrait (clé des figures du tarot : 14 Roi, 12 Cavalier, 11 Valet) */
    const esMark = c => ({1: 'A', 10: 'V', 11: 'C', 12: 'R'})[c.r] || String(c.r), itMark = c => ({1: 'A', 8: 'V', 9: 'C', 10: 'R'})[c.r] || String(c.r);
    const esFig = c => ({10: 11, 11: 12, 12: 14})[c.r] || 0, itFig = c => ({8: 11, 9: 12, 10: 14})[c.r] || 0;

    /* ═══════════ 🟡 Aluette ═══════════ */
    const LUETTES = [[3, 0, SENS('Monsieur', 'monsieur')], [3, 1, 'Madame'], [2, 0, 'le Borgne'], [2, 1, 'la Vache'], [9, 1, 'le Grand neuf'], [9, 0, 'le Petit neuf'], [2, 3, 'le Deux de chêne'], [2, 2, 'le Deux d’écrit']];
    const SIGNS = {0: ['🙄', 'lever les yeux'], 1: ['🙂', 'pencher la tête'], 2: ['😉', 'cligner de l’œil'], 3: ['😗', 'faire la moue'], 4: ['👍', 'montrer le pouce'], 5: ['🤙', 'montrer le petit doigt'], 6: ['☝️', 'montrer l’index'], 7: ['✌️', 'montrer deux doigts'], 8: ['😮', 'ouvrir la bouche']};
    /** la force d'une carte à l'Aluette (les As sont égaux entre eux, comme les Rois…) */
    const luette = c => LUETTES.findIndex(([r, s]) => c.r === r && c.s === s);
    const av = c => { const k = luette(c); if (k >= 0) return 100 - k; return ({1: 80, 12: 79, 11: 78, 10: 77})[c.r] || 67 + c.r; };
    const signOf = c => { const k = luette(c); return k >= 0 ? k : c.r === 1 ? 8 : -1; };
    const aluetteName = c => { const k = luette(c), base = latinName(c, ES_RANK); return k >= 0 ? `${base} (${i18n(LUETTES[k][2], {ctx: 'aluette'})})` : base; };
    const aluette = {
        min: 4, max: 4, teams: true, target: st => (st.opts?.target === 3 ? 3 : 5),
        deal(st) {
            const d = shuffle(deckEs(), R(st)); st.dealer = (st.manche - 1) % 4; st.hands = [[], [], [], []];
            for (let k = 0; k < 9; k++) for (let q = 1; q <= 4; q++) st.hands[(st.dealer + q) % 4].push(d.shift());
            st.hands.forEach(h => h.sort((a, b) => av(b) - av(a)));
            st.phase = 'play'; st.trick = []; st.leader = (st.dealer + 1) % 4; st.turn = st.leader; st.tricks = 0; st.res = []; st.lastTrick = null;
            st.teamTotal = st.teamTotal || [0, 0]; st.trickCount = [0, 0];
            // les signes : chacun montre à son partenaire ce qu'il a de fort (l'ordinateur le fait tout seul ; la personne avec les boutons)
            st.signs = st.hands.map((h, p) => (p === 0 ? [] : [...new Set(h.map(signOf).filter(k => k >= 0))].sort((a, b) => a - b)));
        },
        legal(st) {
            if (st.phase !== 'play') return [];
            const p = st.turn, out = st.hands[p].map(c => ({t: 'play', c: c.i}));
            if (p === 0 && !st.trick.length && st.tricks === 0) [...new Set(st.hands[0].map(signOf).filter(k => k >= 0))].filter(k => !st.signs[0].includes(k)).forEach(k => out.push({t: 'sign', k}));
            return out;
        },
        top(trick) { const best = Math.max(...trick.map(x => av(x.c))), tops = trick.filter(x => av(x.c) === best); return {best, tops}; },
        play(st, a) {
            const p = st.turn;
            if (a.t === 'sign') { if (!st.hands[p].some(c => signOf(c) === a.k)) return {ok: false, msg: i18n('Tu n’as pas cette carte : pas de signe pour elle.')}; if (!st.signs[p].includes(a.k)) st.signs[p].push(a.k); log(st, i18n('{name} fait un signe à son partenaire.', {name: nm(st, p)})); return {ok: true}; }
            if (a.t !== 'play') return {ok: false};
            const h = st.hands[p], c = h.find(x => x.i === a.c); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c});
            if (st.trick.length < 4) { st.turn = (p + 1) % 4; return {ok: true}; }
            const {tops} = this.top(st.trick), teams = new Set(tops.map(x => x.p % 2));
            let w = -1;
            if (teams.size === 1) { w = tops[0].p; st.trickCount[w % 2]++; st.res.push(w % 2); log(st, i18n('{name} ramasse le pli.', {name: nm(st, w)})); }
            else { st.res.push(-1); log(st, i18n('Deux cartes égales : le pli est pourri, il n’est à personne.')); }
            st.lastTrick = {cards: st.trick.slice(), winner: w}; st.tricks++;
            if (st.tricks === 9) { st.trick = []; return this.endManche(st); }
            st.leader = w >= 0 ? w : st.leader; st.trick = []; st.turn = st.leader; return {ok: true};
        },
        endManche(st) {
            const [a, b] = st.trickCount; let wt = a > b ? 0 : b > a ? 1 : -1;
            if (wt < 0) wt = st.res.find(x => x >= 0) ?? -1;
            st.lastScore = [0, 0]; if (wt >= 0) { st.lastScore[wt] = 1; st.teamTotal[wt]++; }
            log(st, wt >= 0 ? i18n('{a} plis contre {b} : la manche est pour l’équipe de {name}.', {a: String(st.trickCount[wt]), b: String(st.trickCount[1 - wt]), name: nm(st, wt)}) : i18n('Tous les plis sont pourris : personne ne marque.'));
            st.total = [0, 1, 0, 1].map(t => st.teamTotal[t]); st.phase = 'end'; st.detail = {wt, tc: st.trickCount.slice()};
            if (Math.max(...st.teamTotal) >= this.target(st)) { const w = st.teamTotal[0] > st.teamTotal[1] ? 0 : 1; st.winTeam = w; st.winner = w; st.over = true; st.phase = 'over'; winLog(st, w); }
            return {ok: true};
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], L = this.legal(st).filter(a => a.t === 'play');
            if (lvl === 'facile') return pickIn(Rr, L);
            const cards = L.map(a => byId(st, a.c)), pick = c => L[cards.indexOf(c)];
            const lo = l => l.slice().sort((x, y) => av(x) - av(y))[0], hi = l => l.slice().sort((x, y) => av(y) - av(x))[0];
            const mate = (p + 2) % 4, mateLeft = st.trick.length < 4 && !st.trick.some(x => x.p === mate);
            const mateBest = Math.max(0, ...st.hands[mate].filter(c => st.signs[mate].includes(signOf(c))).map(av)); // ce que le partenaire a montré
            if (!st.trick.length) {
                // entamer : une carte moyenne (le difficile garde ses luettes pour gagner les plis qui comptent)
                if (lvl === 'difficile' && mateBest >= 95) return pick(lo(cards));
                const mid = cards.filter(c => av(c) < 80); return pick(mid.length ? hi(mid) : lo(cards));
            }
            const {best, tops} = this.top(st.trick), ours = tops.every(x => x.p % 2 === p % 2);
            if (ours && tops.length) return pick(lo(cards)); // le pli est à nous : la plus petite
            if (mateLeft && mateBest > best && lvl === 'difficile') return pick(lo(cards)); // le partenaire a de quoi le prendre
            const win = cards.filter(c => av(c) > best);
            if (win.length) return pick(lo(win));
            const spoil = cards.filter(c => av(c) === best); if (spoil.length) return pick(spoil[0]); // le pourrir
            return pick(lo(cards));
        },
        label(st, a) { if (a.t === 'sign') return `${SIGNS[a.k][0]} ${i18n(SIGNS[a.k][1])}`; if (a.t === 'play') return aluetteName(byId(st, a.c) || {r: 1, s: 0}); return ''; },
        cardName: aluetteName, deckKind: 'es', mark: esMark, fig: esFig,
        view(st, me) {
            const out = [{k: 'trick'}], mate = (me + 2) % 4;
            if (st.signs[mate]?.length) out.push({k: 'note', text: i18n('{name} te fait signe : {list}', {name: nm(st, mate), list: st.signs[mate].map(k => `${SIGNS[k][0]} ${(k === 8 ? i18n('un As') : i18n(LUETTES[k][2], {ctx: 'aluette'}))}`).join(' · ')})});
            if (st.signs[me]?.length) out.push({k: 'note', text: i18n('Tu as fait signe : {list}', {list: st.signs[me].map(k => SIGNS[k][0]).join(' ')})});
            return {blocks: out, say: st.trick.length ? '' : i18n('Plis : {a} pour vous, {b} pour eux.', {a: String(st.trickCount[me % 2]), b: String(st.trickCount[1 - me % 2])})};
        },
        badges(st, p) { const out = []; if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'}); if (p === 2) out.push({text: i18n('Partenaire'), kind: 'blue'}); return out; },
        scoreRows: st => [{name: [0, 2], v: st.teamTotal[0], d: st.lastScore?.[0]}, {name: [1, 3], v: st.teamTotal[1], d: st.lastScore?.[1]}],
        goal: st => i18n('Manche {n}. Partie en {target} manches gagnées.', {n: String(st.manche), target: String(aluette.target(st))}),
        endLines: st => (st.detail ? [i18n('Plis : {a} / {b}', {a: String(st.detail.tc[0]), b: String(st.detail.tc[1])})] : []),
        score: st => st.total, av, signOf, SIGNS,
    };

    /* ═══════════ 🃏 Truc ═══════════ */
    const TV = {3: 10, 2: 9, 1: 8, 13: 7, 12: 6, 11: 5, 10: 4, 9: 3, 8: 2, 7: 1};
    const tv = c => TV[c.r];
    const truc = {
        min: 2, max: 4, teams: true, target: st => (st.opts?.target === 6 ? 6 : 12),
        deal(st) {
            const d = shuffle(C().deck32(), R(st)); st.dealer = (st.manche - 1) % st.n; st.hands = Array.from({length: st.n}, () => []);
            for (let k = 0; k < 3; k++) for (let q = 1; q <= st.n; q++) st.hands[(st.dealer + q) % st.n].push(d.shift());
            st.hands.forEach(h => h.sort((a, b) => tv(b) - tv(a)));
            st.nt = st.n === 4 ? 2 : 2; st.teamTotal = st.teamTotal || [0, 0];
            st.phase = 'play'; st.trick = []; st.leader = (st.dealer + 1) % st.n; st.mano = st.leader; st.turn = st.leader; st.tricks = 0; st.res = [];
            st.stake = 1; st.raisedBy = -1; st.ask = null; st.lastTrick = null; st.detail = null;
        },
        cap(st, t) { return Math.max(2, this.target(st) - st.teamTotal[t]); },
        legal(st) {
            if (st.phase === 'answer') { const t = team2(st, st.turn), out = [{t: 'hold'}, {t: 'fold'}]; if (st.ask.v < this.cap(st, t)) out.push({t: 'raise'}); return out; }
            if (st.phase !== 'play') return [];
            const p = st.turn, t = team2(st, p), out = st.hands[p].map(c => ({t: 'play', c: c.i}));
            if (st.raisedBy !== t && st.stake < this.cap(st, t)) out.push({t: 'truc'});
            out.push({t: 'fold'});
            return out;
        },
        /** qui répond à un « Truc ! » de p : le joueur suivant de l'autre équipe */
        answerer(st, p) { for (let k = 1; k <= st.n; k++) { const q = (p + k) % st.n; if (team2(st, q) !== team2(st, p)) return q; } return (p + 1) % st.n; },
        play(st, a) {
            const p = st.turn, t = team2(st, p);
            if (st.phase === 'answer') {
                const ask = st.ask;
                if (a.t === 'hold') { st.stake = ask.v; st.raisedBy = ask.team; log(st, i18n('{name} : « Je tiens ! » La main vaut {n} points.', {name: nm(st, p), n: String(ask.v)})); st.ask = null; st.phase = 'play'; st.turn = ask.back; return {ok: true}; }
                if (a.t === 'fold') { log(st, i18n('{name} se couche.', {name: nm(st, p)})); return this.endHand(st, ask.team, ask.v - 1); }
                if (a.t === 'raise') { if (ask.v >= this.cap(st, t)) return {ok: false}; const v = ask.v + 1; log(st, i18n('{name} relance : {n} points !', {name: nm(st, p), n: String(v)})); st.ask = {v, team: t, back: ask.back, from: p}; st.raisedBy = t; st.turn = this.answerer(st, p); return {ok: true}; }
                return {ok: false, msg: i18n('Réponds au truc : tiens, couche-toi ou relance.')};
            }
            if (a.t === 'truc') {
                if (st.raisedBy === t || st.stake >= this.cap(st, t)) return {ok: false, msg: i18n('Tu ne peux pas relancer maintenant.')};
                const v = st.stake + 1; log(st, i18n('{name} : « Truc ! » ({n} points)', {name: nm(st, p), n: String(v)}));
                st.ask = {v, team: t, back: p, from: p}; st.raisedBy = t; st.phase = 'answer'; st.turn = this.answerer(st, p); return {ok: true};
            }
            if (a.t === 'fold') { log(st, i18n('{name} se couche.', {name: nm(st, p)})); return this.endHand(st, 1 - t, st.stake); }
            if (a.t !== 'play') return {ok: false};
            const h = st.hands[p], c = h.find(x => x.i === a.c); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c});
            if (st.trick.length < st.n) { st.turn = (p + 1) % st.n; return {ok: true}; }
            const best = Math.max(...st.trick.map(x => tv(x.c))), tops = st.trick.filter(x => tv(x.c) === best), ts = new Set(tops.map(x => team2(st, x.p)));
            const w = ts.size === 1 ? team2(st, tops[0].p) : -1;
            st.res.push(w); st.tricks++; st.lastTrick = {cards: st.trick.slice(), winner: w >= 0 ? tops[0].p : -1};
            log(st, w >= 0 ? i18n('{name} ramasse le pli.', {name: nm(st, tops[0].p)}) : i18n('Pli égal : il n’est à personne.'));
            const res = this.decided(st);
            if (res >= 0) return this.endHand(st, res, st.stake);
            st.trick = []; st.leader = tops[0].p; st.turn = st.leader; return {ok: true};
        },
        /** la main est-elle gagnée ? rend l'équipe, ou -1 si on continue */
        decided(st) {
            const r = st.res, wins = t => r.filter(x => x === t).length;
            if (wins(0) >= 2) return 0; if (wins(1) >= 2) return 1;
            if (r.length === 2) { if (r[0] === -1 && r[1] !== -1) return r[1]; if (r[0] !== -1 && r[1] === -1) return r[0]; }
            if (r.length === 3) { if (r[2] === -1) return r[0] !== -1 ? r[0] : r[1] !== -1 ? r[1] : team2(st, st.mano); if (r[0] === -1 && r[1] === -1) return r[2]; return r[0] !== -1 ? r[0] : r[2]; }
            return -1;
        },
        endHand(st, t, v) {
            v = Math.max(1, v); st.teamTotal[t] += v; st.lastScore = [0, 0]; st.lastScore[t] = v; st.trick = []; st.ask = null;
            log(st, i18n('La main est pour {name} : {points}.', {name: pairName(st, t), points: plur(v, 'point', 'points')}));
            st.total = Array.from({length: st.n}, (_, p) => st.teamTotal[team2(st, p)]); st.phase = 'end'; st.detail = {t, v};
            if (st.teamTotal[t] >= this.target(st)) { st.winTeam = t; st.winner = t; st.over = true; st.phase = 'over'; winLog(st, t); }
            return {ok: true};
        },
        strength: h => sum(h.map(c => Math.max(0, tv(c) - 4))),
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p], t = team2(st, p), my = this.strength(h);
            const wonTricks = st.res.filter(x => x === t).length, lostTricks = st.res.filter(x => x === 1 - t).length;
            if (st.phase === 'answer') {
                const bluff = lvl === 'difficile' ? 0 : Rr() * 6 - 3, force = my + wonTricks * 6 - lostTricks * 6 + bluff;
                if (force >= 14 && st.ask.v < this.cap(st, t) && lvl !== 'facile') return {t: 'raise'};
                if (force >= (lvl === 'facile' ? 4 : 7) || st.ask.v <= 2 && force >= 4) return {t: 'hold'};
                return {t: 'fold'};
            }
            const L = this.legal(st), plays = L.filter(a => a.t === 'play');
            const canTruc = L.some(a => a.t === 'truc');
            if (canTruc && lvl !== 'facile') {
                const force = my + wonTricks * 7 - lostTricks * 7 + (lvl === 'difficile' && Rr() < 0.12 ? 8 : 0);
                if (force >= 13) return {t: 'truc'};
            }
            if (lvl === 'facile') return pickIn(Rr, plays);
            const cards = plays.map(a => byId(st, a.c)), pick = c => plays[cards.indexOf(c)], lo = l => l.slice().sort((x, y) => tv(x) - tv(y))[0], hi = l => l.slice().sort((x, y) => tv(y) - tv(x))[0];
            if (!st.trick.length) return pick(st.tricks === 0 ? (cards.length >= 2 ? cards.slice().sort((x, y) => tv(y) - tv(x))[1] : cards[0]) : hi(cards));
            const best = Math.max(...st.trick.map(x => tv(x.c))), tops = st.trick.filter(x => tv(x.c) === best);
            if (tops.every(x => team2(st, x.p) === t)) return pick(lo(cards));
            const win = cards.filter(c => tv(c) > best); if (win.length) return pick(lo(win));
            const tie = cards.filter(c => tv(c) === best); if (tie.length && (wonTricks > 0 || st.tricks === 0)) return pick(tie[0]);
            return pick(lo(cards));
        },
        label(st, a) {
            if (a.t === 'truc') return i18n('« Truc ! » ({n} points)', {n: String(st.stake + 1)});
            if (a.t === 'hold') return i18n('Je tiens ({n} points)', {n: String(st.ask?.v || 2)});
            if (a.t === 'fold') return i18n('Je me couche');
            if (a.t === 'raise') return i18n('Je relance ({n} points)', {n: String((st.ask?.v || 2) + 1)});
            if (a.t === 'play') return C().cardName(byId(st, a.c) || {r: 1, s: 0});
            return '';
        },
        view(st, me) {
            const out = [{k: 'badge', text: i18n('Cette main vaut {points}.', {points: plur(st.stake, 'point', 'points')}) + (st.res.length ? ' · ' + i18n('plis : {list}', {list: st.res.map(x => (x === -1 ? '=' : x === team2(st, me) ? '✓' : '✗')).join(' ')}) : '')}];
            if (st.phase === 'answer') out.push({k: 'note', text: st.turn === me ? i18n('{name} lance un truc à {n} points : tiens, couche-toi ou relance.', {name: nm(st, st.ask.from), n: String(st.ask.v)}) : i18n('{name} réfléchit au truc…', {name: nm(st, st.turn)})});
            out.push({k: 'trick'});
            return {blocks: out};
        },
        badges(st, p) { const out = []; if (st.mano === p) out.push({text: i18n('La main'), kind: 'grey'}); if (st.n === 4 && p === 2) out.push({text: i18n('Partenaire'), kind: 'blue'}); return out; },
        scoreRows: st => (st.n === 4 ? [{name: [0, 2], v: st.teamTotal[0], d: st.lastScore?.[0]}, {name: [1, 3], v: st.teamTotal[1], d: st.lastScore?.[1]}] : [0, 1].map(p => ({name: [p], v: st.teamTotal[p], d: st.lastScore?.[p]}))),
        goal: st => i18n('Main {n}. Partie en {target} points.', {n: String(st.manche), target: String(truc.target(st))}),
        endLines: () => [],
        score: st => st.total, tv,
    };

    /* ═══════════ 💰 Bourre ═══════════ */
    const BV = {1: 8, 13: 7, 12: 6, 11: 5, 10: 4, 9: 3, 8: 2, 7: 1};
    const bv = c => BV[c.r];
    const bourre = {
        min: 3, max: 6, start: st => (st.opts?.jetons === 40 ? 40 : 20), donnes: st => (st.opts?.donnes === 5 ? 5 : 10),
        deal(st) {
            if (!st.jet) { st.jet = Array(st.n).fill(this.start(st)); st.pot = 0; }
            st.dealer = (st.manche - 1) % st.n; st.hands = Array.from({length: st.n}, () => []);
            st.alive = st.jet.map(v => v > 0);
            st.alive.forEach((ok, p) => { if (ok) { st.jet[p]--; st.pot++; } });
            const d = shuffle(C().deck32(), R(st));
            for (let k = 0; k < 5; k++) for (let q = 1; q <= st.n; q++) { const p = (st.dealer + q) % st.n; if (st.alive[p]) st.hands[p].push(d.shift()); }
            const dl = this.nextAlive(st, st.dealer - 1 + st.n); // le donneur, ou le premier joueur encore en jeu avant lui
            const hd = st.hands[dl]; st.trumpCard = hd[hd.length - 1]; st.trump = st.trumpCard.s;
            st.stock = d; st.in = Array(st.n).fill(null); st.swapped = Array(st.n).fill(false);
            st.phase = 'decide'; st.turn = this.nextAlive(st, st.dealer); st.trick = []; st.tricks = 0; st.won = Array(st.n).fill(0); st.lastTrick = null; st.detail = null;
            st.hands.forEach(h => this.sort(st, h));
        },
        sort(st, h) { h.sort((a, b) => (a.s === st.trump) - (b.s === st.trump) || a.s - b.s || bv(a) - bv(b)); },
        nextAlive(st, p) { for (let k = 1; k <= st.n; k++) { const q = (p + k) % st.n; if (st.alive[q]) return q; } return p % st.n; },
        nextIn(st, p) { for (let k = 1; k <= st.n; k++) { const q = (p + k) % st.n; if (st.in[q]) return q; } return -1; },
        legal(st) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'decide') return [{t: 'in'}, {t: 'out'}];
            if (st.phase === 'swap') return [{t: 'discard', cards: this.swapChoice(st, p, 'moyen')}];
            if (st.phase !== 'play') return [];
            return this.allowed(st, h).map(c => ({t: 'play', c: c.i}));
        },
        beats(st, a, b) { if (b.s === a.s) return bv(b) > bv(a); return b.s === st.trump && a.s !== st.trump; },
        master(st) { let m = st.trick[0]; st.trick.forEach(x => { if (this.beats(st, m.c, x.c)) m = x; }); return m; },
        /** fournir et monter ; sinon couper et surcouper ; sinon ce qu'on veut */
        allowed(st, h) {
            if (!st.trick.length) return h.slice();
            const s = st.trick[0].c.s, m = this.master(st).c, follow = h.filter(c => c.s === s);
            if (follow.length) { const up = follow.filter(c => this.beats(st, m, c)); return up.length ? up : follow; }
            const tr = h.filter(c => c.s === st.trump);
            if (tr.length) { const up = tr.filter(c => this.beats(st, m, c)); return up.length ? up : tr; }
            return h.slice();
        },
        why(st, h) { const s = st.trick[0].c.s; if (h.some(c => c.s === s)) return i18n('Il faut fournir du {suit}, et plus fort si tu peux.', {suit: i18n(C().SUIT_NAME[s], {ctx: 'carte'})}); return i18n('Tu n’as pas la couleur : il faut couper avec un atout (et surcouper si tu peux).'); },
        play(st, a) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'decide') {
                if (a.t !== 'in' && a.t !== 'out') return {ok: false, msg: i18n('Dis « je joue » ou « je passe ».')};
                st.in[p] = a.t === 'in'; log(st, a.t === 'in' ? i18n('{name} joue.', {name: nm(st, p)}) : i18n('{name} passe.', {name: nm(st, p)}));
                const nx = this.nextAlive(st, p);
                if (st.in.some((v, q) => st.alive[q] && v === null)) { st.turn = nx; return {ok: true}; }
                const ins = st.in.map((v, q) => (v ? q : -1)).filter(q => q >= 0);
                if (!ins.length) { log(st, i18n('Tout le monde passe : le pot reste pour la donne suivante.')); return this.finish(st, -1, []); }
                if (ins.length === 1) { log(st, i18n('{name} joue seul : il prend le pot.', {name: nm(st, ins[0])})); return this.finish(st, ins[0], []); }
                st.phase = 'swap'; st.turn = this.nextIn(st, st.dealer); return {ok: true};
            }
            if (st.phase === 'swap') {
                const ids = [...new Set(a.cards || [])], cards = ids.map(i => h.find(c => c.i === i));
                if (a.t !== 'discard' || cards.some(c => !c)) return {ok: false, msg: i18n('Choisis les cartes à changer (ou aucune).')};
                if (cards.includes(st.trumpCard)) return {ok: false, msg: i18n('La carte retournée (l’atout) se garde.')};
                if (cards.length > st.stock.length) return {ok: false, msg: i18n('Il ne reste que {n} cartes à piocher.', {n: String(st.stock.length)})};
                cards.forEach(c => h.splice(h.indexOf(c), 1)); cards.forEach(() => h.push(st.stock.shift())); this.sort(st, h);
                st.swapped[p] = true; log(st, i18n('{name} change {cards}.', {name: nm(st, p), cards: plur(cards.length, 'carte', 'cartes')}));
                st.lastSwap = p === 0 ? cards.length : st.lastSwap;
                const nx = this.nextIn(st, p);
                if (st.in.some((v, q) => v && !st.swapped[q])) { st.turn = nx; return {ok: true}; }
                st.phase = 'play'; st.leader = this.nextIn(st, st.dealer); st.turn = st.leader; return {ok: true};
            }
            if (a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!this.allowed(st, h).includes(c)) return {ok: false, msg: this.why(st, h)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c});
            const players = st.in.filter(Boolean).length;
            if (st.trick.length < players) { st.turn = this.nextIn(st, p); return {ok: true}; }
            const w = this.master(st).p; st.won[w]++; st.tricks++; st.lastTrick = {cards: st.trick.slice(), winner: w};
            log(st, i18n('{name} ramasse le pli.', {name: nm(st, w)}));
            if (st.tricks === 5) {
                st.trick = []; const best = Math.max(...st.won), top = st.won.map((v, q) => (v === best && st.in[q] ? q : -1)).filter(q => q >= 0);
                const bourres = st.in.map((v, q) => (v && !st.won[q] ? q : -1)).filter(q => q >= 0);
                return this.finish(st, top.length === 1 ? top[0] : -1, bourres);
            }
            st.trick = []; st.leader = w; st.turn = w; return {ok: true};
        },
        finish(st, w, bourres) {
            const before = st.jet.slice(), pot = st.pot;
            if (w >= 0) { st.jet[w] += pot; st.pot = 0; log(st, i18n('{name} gagne le pot : {n} jetons.', {name: nm(st, w), n: String(pot)})); }
            else if (st.phase === 'play') log(st, i18n('Égalité de plis : le pot reste pour la donne suivante.'));
            bourres.forEach(q => { const pay = Math.min(pot, st.jet[q]); st.jet[q] -= pay; st.pot += pay; log(st, i18n('{name} est bourré : il remet {n} jetons au pot.', {name: nm(st, q), n: String(pay)})); });
            st.lastScore = st.jet.map((v, q) => v - before[q]); st.total = st.jet.slice(); st.phase = 'end'; st.detail = {w, bourres, pot};
            const alive = st.jet.filter(v => v > 0).length;
            if (st.manche >= this.donnes(st) || alive <= 1) {
                // le pot qui reste est partagé (les jetons ne se perdent jamais)
                if (st.pot) { const rich = st.jet.map((v, q) => [v, q]).sort((x, y) => y[0] - x[0])[0][1]; st.jet[rich] += st.pot; st.pot = 0; st.total = st.jet.slice(); }
                const hi = Math.max(...st.jet); st.winner = st.jet.indexOf(hi); st.over = true; st.phase = 'over';
                log(st, i18n('{name} gagne la partie avec {n} jetons.', {name: nm(st, st.winner), n: String(hi)}));
            }
            return {ok: true};
        },
        force(st, h) { return sum(h.map(c => (c.s === st.trump ? 2 + bv(c) * 0.8 : c.r === 1 ? 4 : c.r === 13 ? 2 : 0))); },
        swapChoice(st, p, lvl) {
            const h = st.hands[p], keep = c => c === st.trumpCard || c.s === st.trump || c.r === 1 || (c.r === 13 && lvl !== 'facile');
            return h.filter(c => !keep(c)).slice(0, st.stock.length).map(c => c.i);
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'decide') {
                const f = this.force(st, h) + (lvl === 'facile' ? Rr() * 8 - 4 : 0), others = st.alive.filter(Boolean).length - 1;
                const need = lvl === 'difficile' ? 6 + others * 1.5 : 9;
                return {t: f >= need || (lvl !== 'facile' && st.in.filter(v => v === false).length === others && f >= 3) ? 'in' : 'out'};
            }
            if (st.phase === 'swap') return {t: 'discard', cards: this.swapChoice(st, p, lvl)};
            const L = this.legal(st); if (lvl === 'facile' || L.length === 1) return pickIn(Rr, L);
            const cards = L.map(a => byId(st, a.c)), pick = c => L[cards.indexOf(c)], pw = c => (c.s === st.trump ? 20 : 0) + bv(c);
            if (!st.trick.length) { // entamer : un As, sinon le plus fort atout si on en a beaucoup, sinon la plus petite
                const ace = cards.find(c => c.r === 1 && c.s !== st.trump); if (ace) return pick(ace);
                const tr = cards.filter(c => c.s === st.trump); if (tr.length >= 3) return pick(tr.sort((x, y) => bv(y) - bv(x))[0]);
                return pick(cards.slice().sort((x, y) => pw(x) - pw(y))[0]);
            }
            const m = this.master(st).c, win = cards.filter(c => this.beats(st, m, c));
            if (win.length) return pick(win.sort((x, y) => pw(x) - pw(y))[0]);
            return pick(cards.slice().sort((x, y) => pw(x) - pw(y))[0]);
        },
        label(st, a) {
            if (a.t === 'in') return i18n('Je joue'); if (a.t === 'out') return i18n('Je passe');
            if (a.t === 'discard') return i18n('Changer ces cartes');
            if (a.t === 'play') return C().cardName(byId(st, a.c) || {r: 1, s: 0});
            return '';
        },
        sel(st, me) { if (st.phase !== 'swap' || st.turn !== me) return null; return {free: true, max: Math.min(5, st.stock.length), say: i18n('Choisis les cartes à changer ({n} au plus), puis « Changer ». Aucune : garde ta main.', {n: String(Math.min(5, st.stock.length))}), buttons: [{label: i18n('Changer ces cartes'), make: sel => ({t: 'discard', cards: sel.slice()}), always: true}], lock: new Set([st.trumpCard.i])}; },
        view(st, me) {
            const out = [{k: 'piles', list: [{label: i18n('Atout'), cards: [st.trumpCard]}, {label: i18n('Pot'), text: i18n('{n} jetons', {n: String(st.pot)})}, {label: i18n('Pioche'), n: st.stock.length, back: true}]}];
            if (st.phase === 'play') out.push({k: 'trick'});
            const say = st.phase === 'decide' ? (st.turn === me ? i18n('Tu joues cette donne, ou tu passes ? Si tu joues sans faire de pli, tu es bourré.') : '') : st.phase === 'swap' && st.turn !== me ? i18n('{name} change des cartes…', {name: nm(st, st.turn)}) : '';
            return {blocks: out, say};
        },
        badges(st, p) {
            const out = []; if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'});
            if (!st.alive?.[p]) out.push({text: i18n('ruiné'), kind: 'grey'}); else if (st.in?.[p] === true) out.push({text: i18n('joue · {n} plis', {n: String(st.won[p])}), kind: 'green'}); else if (st.in?.[p] === false) out.push({text: i18n('passe'), kind: 'grey'});
            out.push({text: i18n('{n} jetons', {n: String(st.jet?.[p] ?? 0)}), kind: 'blue'}); return out;
        },
        out: (st, p) => st.in?.[p] === false || !st.alive?.[p],
        scoreRows: st => st.jet.map((v, p) => ({name: [p], v, d: st.lastScore?.[p]})),
        goal: st => i18n('Donne {n} sur {target}. Le pot : {pot} jetons.', {n: String(st.manche), target: String(bourre.donnes(st)), pot: String(st.pot)}),
        endLines(st) { const d = st.detail; if (!d) return []; return [d.w >= 0 ? i18n('{name} prend le pot ({n} jetons).', {name: nm(st, d.w), n: String(d.pot)}) : i18n('Le pot reste.'), d.bourres.length ? i18n('Bourrés : {list}.', {list: d.bourres.map(q => nm(st, q)).join(', ')}) : '']; },
        score: st => st.total,
    };

    /* ═══════════ 🇨🇭 Jass (Schieber) ═══════════ */
    const J_TRUMP = [6, 7, 8, 10, 12, 13, 1, 9, 11], J_UP = [6, 7, 8, 9, 10, 11, 12, 13, 1], J_DOWN = J_UP.slice().reverse();
    const MODES = ['♥', '♦', '♠', '♣', 'Obenabe', 'Undenufe'];
    const modeName = m => (m < 4 ? i18n('Atout {sym} {suit}', {sym: SUIT[m], suit: i18n(C().SUIT_NAME[m], {ctx: 'carte'})}) : m === 4 ? i18n('Obenabe (sans atout, l’As en haut)') : i18n('Undenufe (sans atout, le 6 en haut)'));
    const jass = {
        min: 4, max: 4, teams: true, target: st => (st.opts?.target === 500 ? 500 : 1000),
        trump: st => (st.mode < 4 ? st.mode : -1),
        pow(st, c) { const T = this.trump(st); if (c.s === T) return 100 + J_TRUMP.indexOf(c.r); return (st.mode === 5 ? J_DOWN : J_UP).indexOf(c.r); },
        pts(st, c) {
            const T = this.trump(st);
            if (c.s === T) return ({11: 20, 9: 14, 1: 11, 10: 10, 13: 4, 12: 3})[c.r] || 0;
            if (st.mode === 4) return ({1: 11, 13: 4, 12: 3, 11: 2, 10: 10, 8: 8})[c.r] || 0;
            if (st.mode === 5) return ({6: 11, 13: 4, 12: 3, 11: 2, 10: 10, 8: 8})[c.r] || 0;
            return ({1: 11, 13: 4, 12: 3, 11: 2, 10: 10})[c.r] || 0;
        },
        deal(st) {
            const d = shuffle(deck36(), R(st)); st.dealer = (st.manche - 1) % 4; st.hands = [[], [], [], []];
            for (let k = 0; k < 9; k++) for (let q = 1; q <= 4; q++) st.hands[(st.dealer + q) % 4].push(d.shift());
            st.hands.forEach(h => h.sort((a, b) => a.s - b.s || J_UP.indexOf(a.r) - J_UP.indexOf(b.r)));
            st.phase = 'choose'; st.chooser = (st.dealer + 1) % 4; st.turn = st.chooser; st.pushed = false; st.mode = -1;
            st.trick = []; st.tricks = 0; st.won = [[], []]; st.trickCount = [0, 0]; st.lastTrick = null; st.teamTotal = st.teamTotal || [0, 0]; st.detail = null; st.stock = -1;
        },
        legal(st) {
            if (st.phase === 'choose') { const out = [0, 1, 2, 3, 4, 5].map(m => ({t: 'mode', m})); if (!st.pushed) out.push({t: 'schieb'}); return out; }
            if (st.phase !== 'play') return [];
            return this.allowed(st, st.hands[st.turn]).map(c => ({t: 'play', c: c.i}));
        },
        master(st) { const T = this.trump(st); let m = st.trick[0]; st.trick.forEach(x => { if (x.c.s === T && m.c.s !== T) m = x; else if (x.c.s === m.c.s && this.pow(st, x.c) > this.pow(st, m.c)) m = x; }); return m; },
        allowed(st, h) {
            if (!st.trick.length) return h.slice();
            const s = st.trick[0].c.s, T = this.trump(st), follow = h.filter(c => c.s === s);
            if (s === T) { if (follow.length && !(follow.length === 1 && follow[0].r === 11)) return follow; return h.slice(); }
            let opts = follow.length ? follow.concat(T >= 0 ? h.filter(c => c.s === T) : []) : h.slice();
            const inT = st.trick.filter(x => x.c.s === T);
            if (T >= 0 && inT.length) {
                const top = Math.max(...inT.map(x => this.pow(st, x.c)));
                const ok = opts.filter(c => c.s !== T || this.pow(st, c) > top);
                if (ok.length) opts = ok; // sous-couper : seulement si l'on ne peut rien faire d'autre
            }
            return [...new Set(opts)];
        },
        why(st, h) { const s = st.trick[0].c.s; if (h.some(c => c.s === s)) return i18n('Il faut fournir la couleur demandée (ou couper).'); return i18n('On ne sous-coupe pas : joue un atout plus fort, ou une autre carte.'); },
        play(st, a) {
            const p = st.turn;
            if (st.phase === 'choose') {
                if (a.t === 'schieb') { if (st.pushed) return {ok: false, msg: i18n('Ton partenaire t’a passé la main : à toi de choisir.')}; st.pushed = true; st.turn = (p + 2) % 4; log(st, i18n('{name} : « Je schiebe » — le partenaire choisit.', {name: nm(st, p)})); return {ok: true}; }
                if (a.t !== 'mode' || !(a.m >= 0 && a.m <= 5)) return {ok: false, msg: i18n('Choisis l’atout.')};
                st.mode = a.m; st.phase = 'play'; st.leader = st.chooser; st.turn = st.chooser;
                const T = this.trump(st); st.stock = T >= 0 ? st.hands.findIndex(h => h.some(c => c.s === T && c.r === 13) && h.some(c => c.s === T && c.r === 12)) : -1;
                log(st, i18n('{name} choisit : {mode}.', {name: nm(st, p), mode: modeName(a.m)}));
                st.hands.forEach(h => h.sort((x, y) => (x.s === T) - (y.s === T) || x.s - y.s || this.pow(st, x) - this.pow(st, y)));
                return {ok: true};
            }
            if (a.t !== 'play') return {ok: false};
            const h = st.hands[p], c = h.find(x => x.i === a.c); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            if (!this.allowed(st, h).includes(c)) return {ok: false, msg: this.why(st, h)};
            h.splice(h.indexOf(c), 1); st.trick.push({p, c});
            if (st.trick.length < 4) { st.turn = (p + 1) % 4; return {ok: true}; }
            const w = this.master(st).p, pts = sum(st.trick.map(x => this.pts(st, x.c)));
            st.won[w % 2].push(...st.trick.map(x => x.c)); st.trickCount[w % 2]++; st.tricks++; st.lastTrick = {cards: st.trick.slice(), winner: w, pts};
            log(st, i18n('{name} ramasse le pli ({points}).', {name: nm(st, w), points: plur(pts, 'point', 'points')}));
            if (st.tricks === 9) { st.trick = []; return this.endManche(st, w); }
            st.trick = []; st.leader = w; st.turn = w; return {ok: true};
        },
        endManche(st, last) {
            const card = [0, 1].map(t => sum(st.won[t].map(c => this.pts(st, c)))); card[last % 2] += 5;
            const match = st.trickCount.findIndex(n => n === 9); if (match >= 0) card[match] += 100;
            const stock = [0, 0]; if (st.stock >= 0) stock[st.stock % 2] = 20;
            const pts = [card[0] + stock[0], card[1] + stock[1]];
            st.lastScore = pts; st.teamTotal[0] += pts[0]; st.teamTotal[1] += pts[1]; st.total = [0, 1, 0, 1].map(t => st.teamTotal[t]);
            st.phase = 'end'; st.detail = {card, stock, match};
            log(st, i18n('Points de la donne : {a} / {b}.', {a: String(pts[0]), b: String(pts[1])}));
            if (Math.max(...st.teamTotal) >= this.target(st) && st.teamTotal[0] !== st.teamTotal[1]) { const w = st.teamTotal[0] > st.teamTotal[1] ? 0 : 1; st.winTeam = w; st.winner = w; st.over = true; st.phase = 'over'; winLog(st, w); }
            return {ok: true};
        },
        modeValue(h, m) {
            if (m < 4) { const T = h.filter(c => c.s === m), has = r => T.some(c => c.r === r); return (has(11) ? 30 : 0) + (has(9) ? 20 : 0) + (has(1) ? 10 : 0) + T.length * 9 + h.filter(c => c.s !== m && c.r === 1).length * 8; }
            const top = m === 4 ? 1 : 6, second = m === 4 ? 13 : 7;
            return h.filter(c => c.r === top).length * 22 + h.filter(c => c.r === second && h.some(x => x.s === c.s && x.r === top)).length * 12;
        },
        ai(st, lvl, Rr) {
            const p = st.turn, h = st.hands[p];
            if (st.phase === 'choose') {
                const vals = [0, 1, 2, 3, 4, 5].map(m => [m, this.modeValue(h, m) + (lvl === 'facile' ? Rr() * 20 : 0)]).sort((x, y) => y[1] - x[1]);
                if (!st.pushed && vals[0][1] < (lvl === 'difficile' ? 62 : 55)) return {t: 'schieb'};
                return {t: 'mode', m: vals[0][0]};
            }
            const L = this.legal(st); if (lvl === 'facile' || L.length === 1) return pickIn(Rr, L);
            const cards = L.map(a => byId(st, a.c)), pick = c => L[cards.indexOf(c)], T = this.trump(st);
            const cheap = l => l.slice().sort((x, y) => this.pts(st, x) - this.pts(st, y) || this.pow(st, x) - this.pow(st, y))[0];
            if (!st.trick.length) {
                const myTeamChose = st.chooser % 2 === p % 2, bour = cards.find(c => c.s === T && c.r === 11);
                if (myTeamChose && bour) return pick(bour);
                const top = cards.filter(c => c.s !== T && this.pow(st, c) === 8); if (top.length) return pick(top[0]);
                return pick(cheap(cards));
            }
            const m = this.master(st), mateWins = m.p % 2 === p % 2, last = st.trick.length === 3;
            if (mateWins && (last || lvl === 'difficile')) { const rich = cards.filter(c => c.s !== T).sort((x, y) => this.pts(st, y) - this.pts(st, x)); if (rich.length && this.pts(st, rich[0]) > 0) return pick(rich[0]); }
            if (!mateWins) {
                const win = cards.filter(c => { const t = st.trick.concat([{p, c}]), save = st.trick; st.trick = t; const ok = this.master(st).p === p; st.trick = save; return ok; });
                const value = sum(st.trick.map(x => this.pts(st, x.c)));
                if (win.length && (last || value >= 10 || lvl === 'difficile')) return pick(win.sort((x, y) => (x.s === T) - (y.s === T) || this.pow(st, x) - this.pow(st, y))[0]);
            }
            return pick(cheap(cards));
        },
        label(st, a) {
            if (a.t === 'mode') return a.m < 4 ? `${SUIT[a.m]} ${i18n(C().SUIT_NAME[a.m], {ctx: 'carte'})}` : a.m === 4 ? i18n('Obenabe ⬆') : i18n('Undenufe ⬇');
            if (a.t === 'schieb') return i18n('Schiebe (au partenaire)');
            if (a.t === 'play') return C().cardName(byId(st, a.c) || {r: 1, s: 0});
            return '';
        },
        view(st, me) {
            if (st.phase === 'choose') return {blocks: [], say: st.turn === me ? (st.pushed ? i18n('Ton partenaire t’a passé la main : choisis l’atout, Obenabe ou Undenufe.') : i18n('À toi de choisir : un atout, Obenabe (l’As en haut), Undenufe (le 6 en haut) — ou « schiebe » pour laisser choisir ton partenaire.')) : i18n('{name} choisit l’atout…', {name: nm(st, st.turn)})};
            return {blocks: [{k: 'badge', text: modeName(st.mode) + ' · ' + i18n('choisi par {name}', {name: nm(st, st.pushed ? (st.chooser + 2) % 4 : st.chooser)}), red: st.mode < 2}, {k: 'trick'}]};
        },
        badges(st, p) { const out = []; if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'}); if (p === 2) out.push({text: i18n('Partenaire'), kind: 'blue'}); return out; },
        scoreRows: st => [{name: [0, 2], v: st.teamTotal[0], d: st.lastScore?.[0]}, {name: [1, 3], v: st.teamTotal[1], d: st.lastScore?.[1]}],
        goal: st => i18n('Donne {n}. Partie en {target} points.', {n: String(st.manche), target: String(jass.target(st))}),
        endLines(st) { const d = st.detail; if (!d) return []; return [i18n('Points des plis : {a} / {b}', {a: String(d.card[0]), b: String(d.card[1])}) + (d.match >= 0 ? ' · ' + i18n('tous les plis : +100') : '') + (d.stock[0] + d.stock[1] ? ' · ' + i18n('Stöck : 20') : '')]; },
        score: st => st.total,
    };

    /* ═══════════ 🇮🇹 Scopa ═══════════ */
    const PRIM = {7: 21, 6: 18, 1: 16, 5: 15, 4: 14, 3: 13, 2: 12, 8: 10, 9: 10, 10: 10};
    const scopaName = c => latinName(c, IT_RANK) + (c.r === 7 && c.s === 0 ? ` (${i18n('settebello')})` : '');
    /** les prises possibles avec une carte : une carte de même valeur (obligatoire si elle est là), sinon des cartes dont la somme fait la valeur */
    function captures(table, c) {
        const same = table.filter(x => x.r === c.r); if (same.length) return same.map(x => [x]);
        const out = [], n = table.length;
        for (let m = 1; m < (1 << n); m++) { const set = table.filter((_, j) => m & (1 << j)); if (set.length > 1 && sum(set.map(x => x.r)) === c.r) out.push(set); }
        return out;
    }
    function primiera(cards) { let t = 0; for (let s = 0; s < 4; s++) { const l = cards.filter(c => c.s === s); if (!l.length) return 0; t += Math.max(...l.map(c => PRIM[c.r])); } return t; }
    const scopa = {
        min: 2, max: 4, teams: true, target: st => (st.opts?.target === 21 ? 21 : 11),
        deal(st) {
            let d; for (let k = 0; k < 20; k++) { d = shuffle(deckIt(), R(st)); if (d.slice(0, 4).filter(c => c.r === 10).length < 3) break; } // trois Rois sur la table : on redonne
            st.table = d.splice(0, 4); st.stock = d; st.dealer = (st.manche - 1) % st.n; st.hands = Array.from({length: st.n}, () => []);
            this.refill(st); st.turn = (st.dealer + 1) % st.n; st.phase = 'play';
            st.taken = [[], []]; st.scope = [0, 0]; st.lastTaker = -1; st.teamTotal = st.teamTotal || [0, 0]; st.lastPlay = null; st.detail = null;
        },
        refill(st) { for (let k = 0; k < 3; k++) for (let q = 1; q <= st.n; q++) st.hands[(st.dealer + q) % st.n].push(st.stock.shift()); st.hands.forEach(h => h.sort((a, b) => a.r - b.r || a.s - b.s)); },
        legal(st) {
            if (st.phase !== 'play') return [];
            const out = []; st.hands[st.turn].forEach(c => { const caps = captures(st.table, c); if (caps.length) caps.forEach(set => out.push({t: 'play', c: c.i, take: set.map(x => x.i)})); else out.push({t: 'play', c: c.i, take: []}); });
            return out;
        },
        play(st, a) {
            const p = st.turn, h = st.hands[p], t = team2(st, p);
            if (a.t !== 'play') return {ok: false};
            const c = h.find(x => x.i === a.c); if (!c) return {ok: false, msg: i18n('Cette carte n’est pas dans ta main.')};
            const caps = captures(st.table, c), key = l => (l || []).slice().sort((x, y) => x - y).join(',');
            const take = a.take == null && caps.length === 1 ? caps[0].map(x => x.i) : a.take || [];
            if (caps.length ? !caps.some(set => key(set.map(x => x.i)) === key(take)) : take.length) return {ok: false, msg: caps.some(s => s.length === 1 && s[0].r === c.r) ? i18n('Une carte de même valeur est sur la table : il faut la prendre.') : caps.length ? i18n('Choisis des cartes dont la somme fait {n}.', {n: String(c.r)}) : i18n('Rien à prendre : la carte va sur la table.')};
            h.splice(h.indexOf(c), 1);
            const last = !st.stock.length && st.hands.every(x => !x.length);
            if (take.length) {
                const got = take.map(i => st.table.find(x => x.i === i)); st.table = st.table.filter(x => !take.includes(x.i));
                st.taken[t].push(c, ...got); st.lastTaker = p;
                const sc = !st.table.length && !last; if (sc) st.scope[t]++;
                st.lastPlay = {p, c, got, scopa: sc};
                log(st, sc ? i18n('{name} prend {cards} avec {card} : scopa !', {name: nm(st, p), cards: got.map(scopaName).join(', '), card: scopaName(c)}) : i18n('{name} prend {cards} avec {card}.', {name: nm(st, p), cards: got.map(scopaName).join(', '), card: scopaName(c)}));
            } else { st.table.push(c); st.lastPlay = {p, c, got: []}; log(st, i18n('{name} pose {card} sur la table.', {name: nm(st, p), card: scopaName(c)})); }
            if (st.hands.every(x => !x.length)) {
                if (st.stock.length) this.refill(st);
                else return this.endManche(st);
            }
            st.turn = (p + 1) % st.n; return {ok: true};
        },
        /** le décompte : rend pour chaque équipe {cards, denari, sette, prim, scope, pts} */
        count(st) {
            const T = st.taken, cmp = (a, b) => (a > b ? [1, 0] : b > a ? [0, 1] : [0, 0]);
            const cc = cmp(T[0].length, T[1].length), dn = cmp(T[0].filter(c => c.s === 0).length, T[1].filter(c => c.s === 0).length);
            const se = [0, 1].map(t => (T[t].some(c => c.r === 7 && c.s === 0) ? 1 : 0)), pr = cmp(primiera(T[0]), primiera(T[1]));
            return [0, 1].map(t => ({cards: cc[t], denari: dn[t], sette: se[t], prim: pr[t], scope: st.scope[t], n: T[t].length, pts: cc[t] + dn[t] + se[t] + pr[t] + st.scope[t]}));
        },
        endManche(st) {
            if (st.table.length && st.lastTaker >= 0) { const t = team2(st, st.lastTaker); st.taken[t].push(...st.table); log(st, i18n('Les cartes de la table vont à {name}, qui a pris le dernier.', {name: nm(st, st.lastTaker)})); st.table = []; }
            const d = this.count(st); st.detail = d; st.lastScore = d.map(x => x.pts);
            st.teamTotal[0] += d[0].pts; st.teamTotal[1] += d[1].pts; st.total = Array.from({length: st.n}, (_, p) => st.teamTotal[team2(st, p)]); st.phase = 'end';
            const goal = this.target(st);
            if (Math.max(...st.teamTotal) >= goal && st.teamTotal[0] !== st.teamTotal[1]) { const w = st.teamTotal[0] > st.teamTotal[1] ? 0 : 1; st.winTeam = w; st.winner = w; st.over = true; st.phase = 'over'; winLog(st, w); }
            return {ok: true};
        },
        ai(st, lvl, Rr) {
            const L = this.legal(st); if (lvl === 'facile') { const takes = L.filter(a => a.take.length); return Rr() < 0.7 && takes.length ? pickIn(Rr, takes) : pickIn(Rr, L); }
            const p = st.turn, h = st.hands[p];
            const sc = a => {
                const c = h.find(x => x.i === a.c), got = a.take.map(i => st.table.find(x => x.i === i)), all = got.concat([c]);
                let v = 0;
                if (got.length) {
                    v += 10 + all.length * 2 + all.filter(x => x.s === 0).length * 4 + (all.some(x => x.r === 7 && x.s === 0) ? 40 : 0) + all.filter(x => x.r === 7).length * 6 + all.filter(x => x.r === 6 || x.r === 1).length * 2;
                    const left = st.table.filter(x => !a.take.includes(x.i));
                    if (!left.length && st.stock.length + st.hands.flat().length > 1) v += 60;
                    if (lvl === 'difficile' && left.length && sum(left.map(x => x.r)) <= 10) v -= 12; // l'autre pourrait faire scopa
                } else {
                    const tbl = st.table.concat([c]), s = sum(tbl.map(x => x.r));
                    v -= c.r === 7 ? 20 : 0; v -= c.s === 0 ? 6 : 0; v -= (c.r === 7 && c.s === 0) ? 50 : 0;
                    if (s <= 10) v -= lvl === 'difficile' ? 25 : 10; // laisser une table qu'on peut vider d'un coup
                    v += c.r >= 8 ? 4 : 0;
                }
                return v;
            };
            return L.slice().sort((x, y) => sc(y) - sc(x))[0];
        },
        label(st, a) {
            const c = byId(st, a.c); if (a.t !== 'play' || !c) return '';
            if (!a.take.length) return i18n('Poser {card} sur la table', {card: scopaName(c)});
            return i18n('Prendre {cards}', {cards: a.take.map(i => st.table.find(x => x.i === i)).filter(Boolean).map(scopaName).join(' + ')});
        },
        cardName: scopaName, deckKind: 'it', mark: itMark, fig: itFig,
        view(st, me) {
            const out = [{k: 'piles', list: [{label: i18n('Pioche'), n: st.stock.length, back: true}]}, {k: 'table', label: i18n('Sur la table'), cards: st.table}];
            if (st.lastPlay) out.push({k: 'note', text: st.lastPlay.got.length ? i18n('{name} a pris {n} cartes avec {card}{x}.', {name: nm(st, st.lastPlay.p), n: String(st.lastPlay.got.length), card: scopaName(st.lastPlay.c), x: st.lastPlay.scopa ? ' — ' + i18n('scopa !') : ''}) : i18n('{name} a posé {card}.', {name: nm(st, st.lastPlay.p), card: scopaName(st.lastPlay.c)})});
            const t = team2(st, me);
            return {blocks: out, say: i18n('Tes prises : {n} cartes · scope : {s}', {n: String(st.taken[t].length), s: String(st.scope[t])})};
        },
        badges(st, p) { const out = []; if (st.dealer === p) out.push({text: i18n('Donneur'), kind: 'grey'}); if (st.n === 4 && p === 2) out.push({text: i18n('Partenaire'), kind: 'blue'}); return out; },
        scoreRows: st => (st.n === 4 ? [{name: [0, 2], v: st.teamTotal[0], d: st.lastScore?.[0]}, {name: [1, 3], v: st.teamTotal[1], d: st.lastScore?.[1]}] : [0, 1].map(p => ({name: [p], v: st.teamTotal[p], d: st.lastScore?.[p]}))),
        goal: st => i18n('Donne {n}. Partie en {target} points.', {n: String(st.manche), target: String(scopa.target(st))}),
        endLines(st) { const d = st.detail; if (!d) return []; return d.map((x, t) => `${pairName(st, t)} : ${i18n('{n} cartes · cartes {a} · deniers {b} · settebello {c} · primiera {d} · scope {e}', {n: String(x.n), a: String(x.cards), b: String(x.denari), c: String(x.sette), d: String(x.prim), e: String(x.scope)})} = ${x.pts}`); },
        score: st => st.total, captures, primiera,
    };

    /* ═════ Les régions des ancêtres ═════ */
    const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’']/g, '-');
    /** [libellé, noms (sans accents), numéros de département] — une règle simple : le lieu contient le nom, ou le numéro (« (85) », « 85000 ») */
    const REGIONS = {
        aluette: [['Vendée', ['vendee'], ['85']], ['Loire-Atlantique', ['loire-atlantique', 'loire-inferieure', 'loire atlantique', 'loire inferieure'], ['44']], ['Maine-et-Loire', ['maine-et-loire', 'maine et loire', 'anjou'], ['49']], ['Deux-Sèvres', ['deux-sevres', 'deux sevres'], ['79']],
            ['Charente-Maritime', ['charente-maritime', 'charente-inferieure', 'charente maritime', 'aunis', 'saintonge'], ['17']], ['Bretagne', ['bretagne', 'morbihan', 'finistere', 'cotes-d-armor', 'cotes-du-nord', 'ille-et-vilaine', 'ille et vilaine'], ['56', '29', '22', '35']], ['Poitou', ['poitou'], []]],
        truc: [['Gascogne', ['gascogne', 'gers', 'landes', 'hautes-pyrenees', 'bearn', 'pyrenees-atlantiques', 'basses-pyrenees', 'bigorre'], ['32', '40', '65', '64']], ['Languedoc', ['languedoc', 'aude', 'herault', 'ariege', 'tarn', 'haute-garonne', 'aveyron', 'rouergue', 'gard'], ['11', '34', '09', '81', '31', '12', '30']], ['Occitanie', ['occitanie'], []],
            ['Lot-et-Garonne', ['lot-et-garonne', 'agenais', 'tarn-et-garonne', 'quercy'], ['47', '82']], ['Catalogne', ['catalogne', 'catalunya', 'cataluna', 'pyrenees-orientales', 'roussillon', 'valence (espagne)', 'valencia'], ['66']]],
        bourre: [['Gironde', ['gironde', 'bordelais', 'guyenne'], ['33']], ['Dordogne', ['dordogne', 'perigord'], ['24']], ['Lot-et-Garonne', ['lot-et-garonne', 'agenais'], ['47']], ['Landes', ['landes'], ['40']], ['Charente', ['charente(?!-mar|-inf| mar| inf)', 'angoumois'], ['16']],
            ['Lot', ['lot(?!-et)', 'quercy'], ['46']], ['Corrèze', ['correze', 'limousin'], ['19']], ['Aquitaine', ['aquitaine'], []]],
        jass: [['Alsace', ['alsace', 'bas-rhin', 'haut-rhin', 'bas rhin', 'haut rhin', 'elsass', 'territoire de belfort'], ['67', '68', '90']], ['Moselle', ['moselle'], ['57']], ['Suisse', ['suisse', 'schweiz', 'switzerland', 'svizzera', 'helvetie', 'geneve', 'vaud', 'valais', 'neuchatel', 'fribourg', 'jura bernois', 'berne', 'bern', 'zurich', 'bale', 'basel', 'lucerne', 'luzern', 'appenzell', 'saint-gall', 'st. gallen', 'graubunden', 'grisons', 'tessin', 'ticino'], []], ['Liechtenstein', ['liechtenstein'], []], ['Vorarlberg', ['vorarlberg'], []]],
        scopa: [['Italie', ['italie', 'italia', 'italy', 'piemont', 'piemonte', 'sicile', 'sicilia', 'sardaigne', 'sardegna', 'toscane', 'toscana', 'naples', 'napoli', 'lombardie', 'lombardia', 'calabre', 'calabria', 'pouilles', 'puglia', 'venetie', 'veneto', 'frioul', 'campanie', 'campania', 'abruzzes', 'abruzzo', 'ligurie', 'liguria', 'emilie', 'emilia'], []],
            ['Corse', ['corse', 'corsica', 'corse-du-sud', 'haute-corse'], ['2a', '2b', '20']], ['Comté de Nice', ['alpes-maritimes', 'alpes maritimes', 'comte de nice', 'nice', 'menton'], ['06']]],
    };
    const RX = {};
    Object.entries(REGIONS).forEach(([k, list]) => { RX[k] = list.map(([label, names, codes]) => ({label, re: new RegExp(`(^|[^a-z])(${names.join('|')})([^a-z]|$)`), code: codes.length ? new RegExp(`(^|[^0-9a-z])(${codes.join('|')})([0-9]{3})?([^0-9a-z]|$)`) : null})); });
    /**
     * Les jeux des régions des ancêtres : persons = [{places: ['Luçon (85)', …]}] (jamais un vivant ni une fiche confidentielle : c'est
     * à l'appelant de les retirer). Rend [{k, label, n}] (n : le nombre de personnes de cette région), les plus nombreuses d'abord.
     */
    function regionsFor(persons) {
        const out = [];
        Object.entries(RX).forEach(([k, list]) => {
            const hits = new Map();
            (persons || []).forEach(p => {
                const pl = (p.places || []).map(norm); let found = null;
                for (const r of list) { if (pl.some(x => r.re.test(x) || (r.code && r.code.test(x)))) { found = r.label; break; } }
                if (found) hits.set(found, (hits.get(found) || 0) + 1);
            });
            if (hits.size) { const [label, n] = [...hits.entries()].sort((a, b) => b[1] - a[1])[0]; out.push({k, label, n: sum([...hits.values()])}); }
        });
        return out.sort((a, b) => b.n - a.n);
    }

    const add = g => C().add(g);
    add({k: 'aluette', name: 'Aluette', icon: '🟡', E: aluette, players: [4], def: 4, deck: 48, teams: true, tarotFaces: true, region: true,
        desc: 'Le jeu des marins et des paysans de Vendée et de Bretagne, avec des cartes espagnoles : pas d’atout, mais Monsieur, Madame, le Borgne et la Vache… et des signes entre partenaires.',
        rules: ['48 cartes espagnoles : deniers, coupes, épées et bâtons, de 1 à 9, puis Valet, Cavalier et Roi. 4 joueurs : toi et Nord contre Ouest et Est, 9 cartes chacun.',
            'Pas d’atout, et pas besoin de fournir : on joue la carte qu’on veut. La plus forte carte ramasse le pli.',
            'L’ordre : Monsieur (3 de deniers), Madame (3 de coupes), le Borgne (2 de deniers), la Vache (2 de coupes), le Grand neuf (9 de coupes), le Petit neuf (9 de deniers), le Deux de chêne (2 de bâtons), le Deux d’écrit (2 d’épées) ; puis les As, les Rois, les Cavaliers, les Valets, les 9, 8, 7… jusqu’aux 3. Les As sont égaux entre eux, de même pour les Rois, etc.',
            'Deux cartes égales sont les plus fortes du pli (deux As, par exemple) : le pli est « pourri », il n’est à personne, et celui qui avait commencé recommence.',
            'L’équipe qui fait le plus de plis gagne la manche (1 point). Autant de plis : celle qui a fait le premier pli. Partie en 5 points (ou 3).',
            'Les signes : on montre à son partenaire ses grosses cartes par un geste (lever les yeux pour Monsieur, pencher la tête pour Madame, cligner de l’œil pour le Borgne, faire la moue pour la Vache, le pouce pour le Grand neuf, le petit doigt pour le Petit neuf, l’index pour le Deux de chêne, deux doigts pour le Deux d’écrit, ouvrir la bouche pour un As). Les gestes changent d’un village à l’autre : ce sont ceux de l’app. Ton partenaire 🤖 te montre les siens ; tu peux lui faire les tiens avant le premier pli.',
            'Les variantes sont nombreuses (« pli pourri », nombre de points) : l’app prend la plus répandue.']});
    add({k: 'truc', name: 'Truc', icon: '🃏', E: truc, players: [2, 4], def: 2, deck: 32, teams: true, region: true,
        desc: 'Le jeu de bluff de Gascogne et du Languedoc : 3 cartes, deux plis sur trois, et « Truc ! » pour faire monter l’enjeu. Tiendras-tu ?',
        rules: ['32 cartes, à 2 ou à 4 (toi et Nord contre Ouest et Est). 3 cartes chacun. Les couleurs ne comptent pas : l’ordre est 3, 2, As, Roi, Dame, Valet, 10, 9, 8, 7.',
            'On joue chacun une carte, la plus forte ramasse le pli. Celui qui gagne deux plis gagne la main. Deux cartes égales et les plus fortes : le pli est égal, à personne.',
            'Pli égal : le pli suivant décide ; si le premier pli était gagné, il décide. Tout égal : la main va à celui qui a commencé (« la main »).',
            'Avant de jouer ta carte, tu peux dire « Truc ! » : la main vaudra un point de plus. L’autre tient (on continue), se couche (il perd l’enjeu d’avant) ou relance (encore un point). Une équipe ne relance pas deux fois de suite.',
            'Tu peux aussi te coucher à ton tour : l’autre équipe marque l’enjeu. Partie en 12 points (ou 6).',
            'Le truc se joue de bien des façons selon les villages (avec ou sans « envit », en deux fois douze…) : l’app prend la forme la plus simple et la plus répandue.']});
    add({k: 'bourre', name: 'Bourre', icon: '💰', E: bourre, players: [3, 4, 5, 6], def: 4, deck: 32, region: true,
        desc: 'Le jeu des veillées du Sud-Ouest : des jetons au pot, 5 cartes, et gare à celui qui joue sans faire de pli — il est « bourré » ! Des jetons seulement, jamais d’argent.',
        rules: ['32 cartes (As, Roi, Dame, Valet, 10, 9, 8, 7), de 3 à 6 joueurs. Chacun a des jetons (20 au départ) : jamais d’argent.',
            'À chaque donne, chacun met un jeton au pot. 5 cartes chacun ; la dernière carte du donneur, montrée, donne l’atout.',
            'Chacun dit « je joue » ou « je passe ». Personne ne joue : le pot reste. Un seul joueur : il prend le pot.',
            'Ceux qui jouent peuvent changer des cartes (on en pioche autant), une fois, chacun son tour. La carte retournée se garde.',
            'Les plis : il faut fournir la couleur demandée et monter (jouer plus fort) si on peut ; sans la couleur, il faut couper avec un atout (et surcouper) ; sinon on joue ce qu’on veut.',
            'Celui qui fait le plus de plis prend le pot (égalité : le pot reste). Celui qui a joué sans faire un seul pli est « bourré » : il remet au pot autant de jetons qu’il y en avait.',
            'Partie en 10 donnes (ou 5) : celui qui a le plus de jetons gagne. Un joueur sans jeton ne joue plus.']});
    add({k: 'jass', name: 'Jass', icon: '🇨🇭', E: jass, players: [4], def: 4, deck: 36, teams: true, region: true,
        desc: 'Le jeu de cartes de la Suisse et de l’Alsace (le « Schieber ») : 36 cartes, le Bour et le Nell, Obenabe et Undenufe. Toi et Nord contre Ouest et Est.',
        rules: ['36 cartes (du 6 à l’As), 4 joueurs : toi et Nord contre Ouest et Est, 9 cartes chacun. C’est le « Schieber », la forme la plus jouée.',
            'Celui qui commence choisit : un atout, « Obenabe » (sans atout, l’As est le plus fort) ou « Undenufe » (sans atout, le 6 est le plus fort). Il peut aussi « schieber » : son partenaire doit choisir.',
            'À l’atout, l’ordre est Valet (le Bour), 9 (le Nell), As, Roi, Dame, 10, 8, 7, 6. Dans les autres couleurs : As, Roi, Dame, Valet, 10, 9, 8, 7, 6.',
            'Il faut fournir la couleur demandée, mais on peut toujours couper à la place. On ne sous-coupe pas (jouer un atout plus faible que celui du pli), sauf si on n’a rien d’autre. Atout demandé : il faut en fournir, sauf si ton seul atout est le Bour.',
            'Les points : à l’atout Bour 20, Nell 14, As 11, 10 10, Roi 4, Dame 3 ; ailleurs As 11, 10 10, Roi 4, Dame 3, Valet 2. Obenabe et Undenufe : les 8 valent 8 (Undenufe : le 6 vaut 11, l’As rien). Dernier pli 5 ; tous les plis 100 de plus.',
            '« Stöck » (Roi et Dame d’atout dans la même main) : 20. Pas d’autres annonces (Weis) dans cette version. Partie en 1000 points (ou 500).']});
    add({k: 'scopa', name: 'Scopa', icon: '🇮🇹', E: scopa, players: [2, 4], def: 2, deck: 40, teams: true, tarotFaces: true, region: true,
        desc: 'Le jeu de cartes de l’Italie, de la Corse et de Nice : prends les cartes de la table qui font la valeur de la tienne, et balaie tout pour faire « scopa ».',
        rules: ['40 cartes italiennes : deniers, coupes, épées et bâtons, de 1 à 7 puis Valet (8), Cavalier (9) et Roi (10). À 2, ou à 4 (toi et Nord contre Ouest et Est).',
            '3 cartes chacun et 4 sur la table. Quand les mains sont vides, on redonne 3 cartes chacun, jusqu’au bout de la pioche.',
            'À ton tour, joue une carte : prends une carte de la table de même valeur (obligatoire s’il y en a une), ou plusieurs cartes dont la somme fait sa valeur. Sinon, ta carte reste sur la table.',
            'Vider la table d’un coup : « scopa », un point (pas au tout dernier coup). À la fin, les cartes de la table vont à celui qui a pris le dernier.',
            'À la fin de la donne, un point chacun : le plus de cartes, le plus de deniers, le 7 de deniers (« settebello »), la « primiera » (le meilleur 7, 6, As… de chaque couleur : 7 = 21, 6 = 18, As = 16, 5 = 15, 4 = 14, 3 = 13, 2 = 12, figures 10). Égalité : personne.',
            'Partie en 11 points (ou 21).']});

    C().regionsFor = regionsFor; C().REGIONS = REGIONS;
})();
