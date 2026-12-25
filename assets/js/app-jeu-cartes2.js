/* LCNDA — 🂡 Jeux de cartes à plusieurs, suite : la table du 🟡 Nain jaune, de la ✋ Bataille corse et du 🐛 Pouilleux (mistigri).
 * Les règles sont dans app-jeu-cartes-regles2.js (sans écran, testées dans Node) ; ces jeux sont dans la même liste que les autres
 * (app-jeu-cartes.js : même préparation, mêmes dos de cartes, mêmes joueurs ordinateur, portraits des figures, parties gardées) :
 * app-jeu-cartes.js leur passe la main (def.ui.table) pour dessiner leur table, qui ne ressemble pas à une table de plis
 * (jusqu'à 8 joueurs au Nain jaune avec son plateau de jetons ; deux personnes et leurs touches à la Bataille corse ; la main du voisin au Pouilleux).
 * Ici aussi : les réglages propres à chaque jeu (ui.optsHtml / onSeg / onOpt / clean / opts) et le mot sur les joueurs (ui.note).
 */
(() => {
    'use strict';
    const C = () => window.LCNDA_CARTES, J = () => window.LCNDA_JEUX_FAMILLE, Pl = () => window.LCNDA_JEUX_PLATEAU;
    if (!C() || !J() || !C().get('nainjaune')) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const tl = list => list.map(([k, l]) => [k, i18n(l)]);
    const SUIT = ['♥', '♦', '♠', '♣'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
    const DELAY = {lent: 1000, normal: 560, rapide: 180};
    const rn = r => i18n(C().RANK_NAME[r], {ctx: 'carte'});
    const NJ = [{r: 10, s: 1}, {r: 11, s: 3}, {r: 12, s: 2}, {r: 13, s: 0}, {r: 7, s: 1}];

    /* ═════ Les réglages propres à chaque jeu (dans la préparation commune des jeux de cartes) ═════ */
    const pick = (v, list, d) => (list.includes(Number(v)) ? Number(v) : d);
    const JETONS = [[30, '30'], [50, '50'], [100, '100'], [200, '200']], NJ_MANCHES = [[3, '3'], [5, '5'], [10, '10']];
    const REACT = [[400, '⚡ 0,4 s'], [700, '0,7 s'], [1000, '1 s'], [1500, '1,5 s']];
    const POU_VAR = [['pouilleux', 'Pouilleux (52 cartes)'], ['mistigri', 'Mistigri (32 cartes)']], POU_MANCHES = [[1, '1'], [3, '3'], [5, '5']];
    const row = (h, label, html) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n(label))}</span>${html}</div>`;
    /** les ancêtres des cartes-portraits du Pouilleux (6 à 12 paires ; ceux qui ont une photo d'abord ; jamais un vivant ni une fiche confidentielle : le cadre les a déjà ôtés) */
    function pouPeople(people, seed) {
        const L = window.LCNDA_JEUX_LOGIQUE; if (!L || !Array.isArray(people)) return null;
        const list = L.shuffle(people.filter(p => p && p.first), L.rng(seed + ':pouilleux')).sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0)).slice(0, 12);
        return list.length >= 6 ? list.map(p => ({id: p.id, first: p.first, last: p.last, name: p.name, g: p.g, photo: p.photo, by: p.by, dy: p.dy, sosa: p.sosa})) : null;
    }
    const UIS = {
        nainjaune: {
            clean: c => ({njJetons: pick(c.njJetons, [30, 50, 100, 200], 50), njManches: pick(c.njManches, [3, 5, 10], 5)}),
            optsHtml: (c, h) => row(h, 'Jetons de chacun au départ', h.seg('njJetons', JETONS, c.njJetons ?? 50)) + row(h, 'Nombre de donnes', h.seg('njManches', NJ_MANCHES, c.njManches ?? 5)),
            onSeg(name, v, c) { if (name === 'njJetons') { c.njJetons = Number(v); return true; } if (name === 'njManches') { c.njManches = Number(v); return true; } return false; },
            opts: c => ({jetons: c.njJetons, manches: c.njManches}),
        },
        corse: {
            clean: c => ({coReact: pick(c.coReact, [400, 700, 1000, 1500], 1000)}),
            optsHtml: (c, h) => row(h, 'Temps de réaction de l’ordinateur pour taper', h.seg('coReact', REACT, c.coReact ?? 1000)) + `<p class="muted jf-small">${h.esc(i18n('Seul : Entrée pour poser, Espace pour taper. À deux sur le même écran : S pour poser et D pour taper (joueur 1), K pour poser et L pour taper (joueur 2).'))}</p>`,
            onSeg(name, v, c) { if (name === 'coReact') { c.coReact = Number(v); return true; } return false; },
            note: c => i18n('{game} : de 2 à 4 joueurs. Une ou deux personnes sur le même écran (chacune ses touches) ; les autres sont l’ordinateur.', {game: C().get('corse').name}),
            opts: c => ({reaction: c.coReact}),
        },
        pouilleux: {
            clean: c => ({pouVariant: ['pouilleux', 'mistigri'].includes(c.pouVariant) ? c.pouVariant : 'pouilleux', pouManches: pick(c.pouManches, [1, 3, 5], 3), pouPortraits: !!c.pouPortraits}),
            optsHtml: (c, h) => row(h, 'Variante', h.seg('pouVariant', tl(POU_VAR), c.pouVariant || 'pouilleux')) + row(h, 'Nombre de manches', h.seg('pouManches', POU_MANCHES, c.pouManches ?? 3))
                + `<div class="jf-checks">${h.toggle('data-pou-portraits', !!c.pouPortraits, i18n('🖼 Jeu aux portraits de la famille : une paire par ancêtre, et le pouilleux'))}</div>`,
            onSeg(name, v, c) { if (name === 'pouVariant') { c.pouVariant = v; return true; } if (name === 'pouManches') { c.pouManches = Number(v); return true; } return false; },
            onOpt(t, c) { if (t.matches?.('[data-pou-portraits]')) { c.pouPortraits = t.checked; return true; } return false; },
            opts: (c, people, seed) => ({variant: c.pouVariant, manches: c.pouManches, people: c.pouPortraits ? pouPeople(people, seed) : null}),
        },
    };
    Object.entries(UIS).forEach(([k, u]) => { C().get(k).ui = {...u, table}; });

    /* ═════ La table ═════ */
    function table(host, g, api, kit) {
        const {esc} = api, c = g.cfg, CC = C(), K = g.st.k, def = CC.get(K), E = def.E, PL = Pl();
        const st = () => g.st;
        const humans = Array.isArray(g.humans) && g.humans.length === g.st.n ? g.humans : g.st.names.map((x, p) => p === 0);
        const isHuman = p => !!humans[p], me = Math.max(0, humans.indexOf(true)), two = humans.filter(Boolean).length > 1;
        const hist = [];
        let botT = 0, slapTs = [], msg = '', lastMsg = '', hintA = null, cw = 64, flash = null;
        const delay = () => (PL?.calm?.() ? 120 : DELAY[c.speed] || 560);
        const name = p => st().names[p] || i18n('Joueur {n}', {n: String(p + 1)});
        const label = p => (isHuman(p) ? esc(name(p)) : `🤖 ${esc(name(p))}`);
        const over = () => !!st().over;
        const badge = (t, kind) => (api.UI?.badge ? api.UI.badge(t, kind) : `<b>${esc(t)}</b>`);
        const fmt = ms => (PL?.fmt ? PL.fmt(ms) : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 5;
        // les touches de la Bataille corse : [poser, taper] pour la 1re et la 2e personne
        const hIdx = humans.map((h, p) => (h ? p : -1)).filter(p => p >= 0);
        const KEYS = two ? [['s', 'd'], ['k', 'l']] : [['enter', ' ']];
        const keyName = k => (k === 'enter' ? i18n('Entrée') : k === ' ' ? i18n('Espace') : k.toUpperCase());

        const sh = PL?.shell ? PL.shell(host, g, api, {
            game: 'cartes', title: def.name, rulesHtml: kit.rulesHtml,
            canUndo: () => hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null),
            onUndo: undo, onHint: giveHint,
            onPause: on => { stopTimers(); api.save(); on ? draw() : pump(); },
            keys: onKey,
            menu: () => [over() ? null : {icon: '🏳', label: i18n('Abandonner la partie'), danger: true, run: resign}].filter(Boolean),
        }) : null;
        const paused = () => !!sh?.paused;
        const stopTimers = () => { clearTimeout(botT); slapTs.forEach(clearTimeout); slapTs = []; };

        /* ── une carte ── */
        const person = card => (card.s === 6 ? (st().opts?.people || [])[card.r - 1] : null);
        const face = card => {
            if (card.s === 7) return `<span class="pc-mid cx2-pou"><b aria-hidden="true">🐛</b><small>${esc(i18n('Le pouilleux'))}</small></span>`;
            if (card.s === 6) { const p = person(card) || {}; return `<span class="pc-mid cx2-por"><span class="cx-por">${api.avatar ? api.avatar(p, 48) : ''}<small>${esc(p.first || p.name || '')}</small></span></span>`; }
            const rk = RANK[card.r], fig = card.r >= 11 && !(K === 'pouilleux' && card.r === 11 && card.s === 2); // le pouilleux ne porte jamais le visage d'un ancêtre
            const p = fig && g.faces ? g.faces[`${card.r}-${card.s}`] : null;
            const mid = p ? `<span class="cx-por">${api.avatar ? api.avatar(p, 48) : ''}<small>${esc(p.first || p.name || '')}</small></span>` : card.r >= 11 ? `<b>${rk}</b>` : SUIT[card.s];
            return `<span class="pc-c">${rk}<i>${SUIT[card.s]}</i></span><span class="pc-mid">${mid}</span><span class="pc-c pc-c2">${rk}<i>${SUIT[card.s]}</i></span>`;
        };
        const cname = card => {
            if (card.s === 7) return i18n('Le pouilleux');
            if (card.s === 6) return person(card)?.name || i18n('Un portrait');
            const p = g.faces && card.r >= 11 && !(K === 'pouilleux' && card.r === 11 && card.s === 2) ? g.faces[`${card.r}-${card.s}`] : null;
            return CC.cardName(card) + (p ? ` (${p.name})` : '');
        };
        const red = card => card.s < 2;
        const cardBtn = (card, extra = '', attrs = '') => `<button type="button" class="pc-card cxj-card${red(card) ? ' is-red' : ''}${extra}" data-c="${card.i}" aria-label="${esc(cname(card))}" ${attrs}>${face(card)}</button>`;
        const cardView = (card, extra = '') => `<span class="pc-card cxj-card${red(card) ? ' is-red' : ''}${extra}" role="img" aria-label="${esc(cname(card))}">${face(card)}</span>`;
        const back = (extra = '', lbl = i18n('Carte retournée')) => `<span class="pc-card cxj-card is-back${extra}" role="img" aria-label="${esc(lbl)}"></span>`;

        /* ── ce que la personne peut faire ── */
        const myTurn = () => !over() && st().phase === 'play' && isHuman(st().turn) && !paused();
        const legal = () => (myTurn() ? CC.legal(st()) : []);

        /* ── les places ── */
        function seatHtml(p) {
            const S = st(), n = S.hands[p]?.length ?? 0, on = !S.over && S.phase === 'play' && S.turn === p;
            let extra = '', out = false;
            if (K === 'nainjaune') { extra += `<b class="cx2-chips" title="${esc(i18n('Jetons', {ctx: 'chips'}))}">🪙 ${S.total[p]}</b>`; out = !!S.outP?.[p]; if (out) extra += badge(i18n('a quitté la table'), 'grey'); if (S.dealer === p) extra += badge(i18n('Donneur'), 'grey'); }
            if (K === 'pouilleux') { extra += `<small>${esc(api.plural(S.pairs?.[p] || 0, 'paire'))}</small>`; if (S.total[p]) extra += `<b class="cx2-chips" title="${esc(i18n('Manches perdues avec le pouilleux'))}">🐛 ${S.total[p]}</b>`; out = S.phase === 'play' && !n; if (out) extra += badge(i18n('✓ sorti'), 'green'); if (S.phase !== 'play' && S.loser === p) extra += badge(i18n('🐛 le pouilleux !'), 'red'); }
            if (K === 'corse') { out = !n; if (S.claimer === p && S.owe > 0) extra += badge(i18n('attend son dû'), 'blue'); if (out && !S.over) extra += badge(i18n('plus de cartes'), 'grey'); }
            const fan = isHuman(p) && K !== 'corse' ? '' : `<span class="cx-mini" aria-hidden="true">${Array.from({length: Math.min(4, n)}, () => '<i></i>').join('')}</span>`;
            return `<div class="cx2-seat${on ? ' is-turn' : ''}${out ? ' is-out' : ''}" data-seat="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${label(p)}</span><small>${esc(api.plural(n, 'carte'))}</small>${fan}<span class="cx-tags">${extra}</span></div>`;
        }

        /* ── 🟡 Nain jaune ── */
        function njCenter() {
            const S = st(), won = flash?.case;
            const plateau = `<div class="cx2-plateau" role="group" aria-label="${esc(i18n('Le plateau'))}">${NJ.map((x, k) => { const card = {...x, i: -1 - k};
                return `<div class="cx2-case${won === k ? ' is-hot' : ''}${S.board[k] ? '' : ' is-empty'}" aria-label="${esc(i18n('{card} : {n} jetons', {card: CC.cardName(card), n: String(S.board[k])}))}">${cardView(card, k === 4 ? ' cx2-nain' : '')}<b>🪙 ${S.board[k]}</b></div>`; }).join('')}</div>`;
            const seq = S.seq.slice(-9);
            const say = S.phase !== 'play' ? '' : S.need ? (isHuman(S.turn) && !CC.legal(S).some(a => a.t === 'play') ? i18n('Tu n’as pas de {rank} : tu passes.', {rank: rn(S.need)}) : i18n('On attend un {rank} (de n’importe quelle couleur).', {rank: rn(S.need)})) : isHuman(S.turn) ? i18n('À toi : commence une suite avec la carte de ton choix.') : i18n('{name} commence une suite.', {name: name(S.turn)});
            return `${plateau}<div class="cx2-seq" aria-label="${esc(i18n('La suite en cours'))}">${seq.length ? seq.map(x => `<span class="cx2-sq" title="${esc(name(x.p))}">${cardView(x.c)}</span>`).join('') : `<span class="pc-slot cx-slot cx2-slot"></span>`}</div><p class="cx-say">${esc(say)}</p>`;
        }
        /* ── 🐛 Pouilleux ── */
        function pouCenter() {
            const S = st(); let out = '';
            const L = S.lastDraw, P0 = S.lastPair;
            if (S.phase === 'play') {
                const src = E.src(S);
                if (isHuman(S.turn) && src >= 0) {
                    out += `<p class="cx-say">${esc(i18n('Tire une carte chez {name}, sans la voir :', {name: name(src)}))}</p><div class="cx2-src" role="group" aria-label="${esc(i18n('La main de {name}', {name: name(src)}))}">${S.hands[src].map((x, j) => `<button type="button" class="cx2-draw${hintA && hintA.j === j ? ' is-hint' : ''}" data-draw="${j}" ${myTurn() ? '' : 'disabled'} aria-label="${esc(i18n('Carte {n} de {name}', {n: String(j + 1), name: name(src)}))}">${back()}</button>`).join('')}</div>`;
                } else out += `<p class="cx-say">${esc(i18n('🤖 {name} tire une carte chez {from}…', {name: name(S.turn), from: name(src)}))}</p>`;
            }
            if (L) {
                const mine = isHuman(L.p) || isHuman(L.from), what = L.pair ? i18n('{name} a tiré une carte chez {from} : une paire !', {name: name(L.p), from: name(L.from)}) : i18n('{name} a tiré une carte chez {from}.', {name: name(L.p), from: name(L.from)});
                out += `<div class="cx2-last">${mine ? cardView(L.c) : back()}<small>${esc(what)}${isHuman(L.from) && E.isPou(S, L.c) ? ` ${esc(i18n('Ouf, le pouilleux est parti !'))}` : ''}${isHuman(L.p) && E.isPou(S, L.c) ? ` ${esc(i18n('Aïe, tu as le pouilleux…'))}` : ''}</small></div>`;
            }
            if (P0 && L?.pair) out += `<div class="cx2-pair" aria-label="${esc(i18n('La dernière paire'))}">${P0.cards.map(x => cardView(x)).join('')}</div>`;
            if (S.phase !== 'play' && S.loser >= 0) out += `<p class="cx-say">${esc(i18n('{name} garde le pouilleux : perdu pour cette manche !', {name: name(S.loser)}))}</p>`;
            return out;
        }
        /* ── ✋ Bataille corse ── */
        function coCenter() {
            const S = st(), top = S.pile.slice(-4);
            const pile = `<div class="cx2-pile${flash?.slap ? ' is-flash' : ''}" aria-label="${esc(i18n('Le tas du milieu : {n} cartes', {n: String(S.pile.length)}))}">${top.length ? top.map((x, k) => `<span class="cx2-pc cx2-pc${top.length - 1 - k}">${cardView(x)}</span>`).join('') : `<span class="pc-slot cx-slot"></span>`}${S.pile.length ? `<em class="pc-count">${S.pile.length}</em>` : ''}</div>`;
            let say = '';
            if (S.lastSlap) say = S.lastSlap.ok ? i18n(S.lastSlap.kind === 'doublet' ? '✋ Doublet ! {name} ramasse {n} cartes.' : '✋ Sandwich ! {name} ramasse {n} cartes.', {name: name(S.lastSlap.p), n: String(S.lastSlap.n)}) : i18n('✋ {name} tape pour rien : une carte de pénalité.', {name: name(S.lastSlap.p)});
            else if (S.taken) say = i18n('{name} ramasse le tas ({n} cartes).', {name: name(S.taken.p), n: String(S.taken.n)});
            else if (S.claimer >= 0 && S.owe > 0) say = i18n('{name} paie à {who} : encore {n}.', {name: name(S.turn), who: name(S.claimer), n: String(S.owe)});
            else if (S.claimer >= 0) say = i18n('{name} va ramasser le tas…', {name: name(S.claimer)});
            else if (!S.pile.length) say = i18n('{name} commence.', {name: name(S.turn)});
            return `${pile}<p class="cx-say">${esc(say)}</p>`;
        }
        function coPads() {
            const S = st();
            return `<div class="cx2-pads">${hIdx.map((p, k) => { const keys = KEYS[k] || KEYS[0], n = S.hands[p].length, canFlip = myTurn() && S.turn === p && CC.legal(S)[0]?.t === 'flip';
                return `<div class="cx2-pad${S.turn === p && !S.over ? ' is-turn' : ''}" data-pad="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${esc(name(p))}</span>
                    <span class="cx2-pack">${n ? back('', i18n('Ton tas')) : '<span class="pc-slot cx-slot"></span>'}<em class="pc-count">${n}</em></span>
                    <span class="cx2-padb"><button type="button" class="button small secondary" data-co="flip" data-p="${p}" ${canFlip ? '' : 'disabled'}>${esc(i18n('Poser', {ctx: 'jeu'}))} <kbd>${esc(keyName(keys[0]))}</kbd></button>
                    <button type="button" class="button small cx2-slap${hintA?.t === 'slap' && hintA.p === p ? ' is-hint' : ''}" data-co="slap" data-p="${p}" ${!over() && !paused() && n ? '' : 'disabled'}>✋ ${esc(i18n('Taper !'))} <kbd>${esc(keyName(keys[1]))}</kbd></button></span></div>`; }).join('')}</div>`;
        }

        function handHtml() {
            const S = st(), h = S.hands[me] || [];
            if (K === 'nainjaune') { const ok = new Set(legal().filter(a => a.t === 'play').map(a => a.c)), mine = myTurn();
                const v = x => x.r * 4 + [2, 0, 3, 1].indexOf(x.s);
                return h.slice().sort((a, b) => v(a) - v(b)).map(x => cardBtn(x, `${mine && ok.size && !ok.has(x.i) ? ' is-off' : ''}${hintA?.c === x.i ? ' is-hint' : ''}${NJ.some(y => y.r === x.r && y.s === x.s) ? ' cx2-hon' : ''}`)).join(''); }
            return h.map(x => cardView(x, E.isPou(S, x) ? ' cx2-ispou' : '')).join('');
        }
        function actionsHtml() {
            const S = st(), b = (a, text, extra = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" data-cx-act="${a}" ${extra}>${text}</button>`;
            if (S.over) return '';
            if (S.phase === 'end') return b('next', esc(i18n(K === 'nainjaune' ? '▶ Donne suivante' : '▶ Manche suivante')), 'data-shortcut="Entrée"', '');
            if (K === 'pouilleux' && (S.hands[me] || []).length > 1) return b('shuffle', esc(i18n('🔀 Mélanger ma main')));
            return '';
        }
        function scoreHtml() {
            const S = st();
            if (K === 'corse') return `<p class="jf-small">${esc(i18n('Cartes posées : {n}', {n: String(S.flips)}))}</p>`;
            const rows = S.total.map((v, p) => `<tr><th>${label(p)}</th><td>${K === 'nainjaune' ? '🪙 ' : '🐛 '}${v}</td>${S.lastScore ? `<td class="muted">${S.lastScore[p] > 0 ? '+' : ''}${S.lastScore[p]}</td>` : ''}</tr>`).join('');
            const goal = K === 'nainjaune' ? i18n('Donne {n} sur {m}. Le plus de jetons gagne.', {n: String(S.manche), m: String(S.manches)}) + ` ${i18n('Sur le plateau : {n} jetons.', {n: String(S.board.reduce((a, x) => a + x, 0))})}` : i18n('Manche {n} sur {m}. Le moins de pouilleux gagne.', {n: String(S.manche), m: String(S.manches)});
            return `<table class="cx-score">${rows}</table><p class="muted jf-small">${esc(goal)}</p>`;
        }
        const iWon = () => isHuman(st().winner);
        function statusText() {
            const S = st();
            if (paused()) return esc(i18n('⏸ En pause'));
            if (S.over) return esc(iWon() ? (two ? i18n('🏆 {name} gagne la partie !', {name: name(S.winner)}) : i18n('🏆 Tu gagnes la partie !')) : i18n('{name} gagne la partie.', {name: name(S.winner)}));
            if (S.phase === 'end') return esc(i18n(K === 'nainjaune' ? 'Fin de la donne' : 'Fin de la manche'));
            if (msg) return esc(msg);
            if (K === 'corse') return esc(isHuman(S.turn) ? (two ? i18n('À {name} de poser', {name: name(S.turn)}) : i18n('À toi de poser')) : i18n('🤖 {name} pose…', {name: name(S.turn)}));
            return esc(myTurn() ? i18n('À toi de jouer') : i18n('🤖 {name} réfléchit…', {name: name(S.turn)}));
        }
        function endHtml() {
            const S = st();
            if (K === 'nainjaune' && S.opera >= 0) return `<div class="cx-end"><p class="jf-small"><b>${esc(i18n('🎭 Grand opéra ! {name} a les cinq cartes du plateau et ramasse tout.', {name: name(S.opera)}))}</b></p></div>`;
            if (K === 'nainjaune' && S.winManche >= 0 && S.lastScore) return `<div class="cx-end"><p class="jf-small"><b>${esc(i18n('{name} a vidé sa main le premier.', {name: name(S.winManche)}))}</b></p></div>`;
            return '';
        }
        function barPlayers() {
            const S = st(), score = p => (K === 'corse' ? S.hands[p].length : S.total[p]);
            return Array.from({length: S.n}, (_, p) => ({name: name(p), color: g.colors?.[p] || '#000', ai: isHuman(p) ? '' : S.levels?.[p] || S.level, score: score(p), on: !S.over && S.phase === 'play' && S.turn === p, out: K === 'nainjaune' ? !!S.outP?.[p] : S.phase === 'play' && !S.hands[p].length}));
        }
        function render() {
            const S = st(), W = host.clientWidth || 900, wide = W >= 900, tableW = wide ? W - 340 : W - 16;
            const handN = Math.max(1, (S.hands[me] || []).length);
            cw = Math.max(34, Math.min(78, Math.floor(Math.min(tableW / (K === 'nainjaune' ? 8.5 : 7.5), 80))));
            const ov = Math.min(6, Math.floor((tableW - 20 - handN * cw) / Math.max(1, handN - 1)));
            const hide = paused() ? ' jp-hide' : '';
            const center = K === 'nainjaune' ? njCenter() : K === 'pouilleux' ? pouCenter() : coCenter();
            const opps = Array.from({length: S.n}, (_, p) => p).filter(p => K === 'corse' ? !isHuman(p) : p !== me);
            const bottom = K === 'corse' ? coPads() : `<div class="cx-me">${seatHtml(me)}<div class="cx-hand${K === 'pouilleux' ? ' cx2-hand-view' : ''}" role="group" aria-label="${esc(i18n('Ta main'))}">${handHtml()}</div>${wide ? '' : `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>`}</div>`;
            host.innerHTML = `${sh ? sh.bar(barPlayers()) : ''}<div class="goose-game-layout jfp cx cx2 cx2-${esc(K)}${wide ? '' : ' is-stacked'}" data-back="${esc(J().cardBack.key(c))}" style="--cw:${cw}px;--ch:${Math.round(cw * 1.4)}px;--ov:${ov}px">
                <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="cx-board cx2-board${hide}" role="application" aria-label="${esc(i18n('La table : {name}', {name: def.name}))}">
                  ${opps.length ? `<div class="cx2-opps">${opps.map(seatHtml).join('')}</div>` : ''}
                  <div class="cx2-center" aria-live="polite">${center}</div>
                  ${bottom}${K === 'corse' && !wide ? `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>` : ''}
                </div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${statusText()}</p>
                  ${lastMsg && S.over ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${wide ? `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>` : ''}
                  ${S.phase === 'end' || S.over ? endHtml() : ''}
                  <div class="cx-scorebox">${scoreHtml()}</div>
                  ${S.over ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec les mêmes réglages.'))}</p>` : ''}
                  ${PL?.records ? PL.records.html('cartes', K, def.name) : ''}
                  <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-8).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                  <p class="muted jf-small">${esc(K === 'corse' ? (two ? i18n('Joueur 1 : S pose, D tape. Joueur 2 : K pose, L tape. Échap : pause.') : i18n('Entrée pose ta carte, Espace tape sur le tas. Échap : pause.')) : K === 'pouilleux' ? i18n('Clic ou toucher : une carte du voisin. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.') : i18n('Clic ou toucher : une carte de ta main. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p>
                </aside></div>`;
            sh?.bind(); bind();
        }

        /* ── jouer ── */
        const snapshot = () => { hist.push(JSON.stringify(g.st)); if (hist.length > 300) hist.shift(); };
        function human(a) {
            if (over() || paused()) return;
            const before = JSON.stringify(g.st), r = CC.play(st(), a);
            if (!r.ok) { msg = '⛔ ' + (r.msg || i18n('Ce coup n’est pas permis.')); return draw(); }
            if (!r.quiet) { hist.push(before); if (hist.length > 300) hist.shift(); }
            hintA = null; msg = ''; after(a);
        }
        /** après un coup : un éclair sur le plateau (case ramassée, tas pris), enregistrer, la suite */
        function after(a) {
            const S = st();
            flash = null;
            if (K === 'nainjaune' && a?.t === 'play') { const x = S.seq[S.seq.length - 1]?.c; const k = x ? NJ.findIndex(y => y.r === x.r && y.s === x.s) : -1; if (k >= 0) flash = {case: k}; }
            if (K === 'corse' && a?.t === 'slap') flash = {slap: true};
            save(); pump();
        }
        function save() {
            const S = st();
            if (S.over && !g.recorded) {
                g.recorded = true; g.finished = true; sh?.settle();
                const won = iWon(), r = PL?.records?.add('cartes', K, won ? 'w' : 'l', won ? {v: Math.round(g.ms / 1000), label: i18n('gagné en {time}', {time: fmt(g.ms)}), low: true} : null);
                if (r?.newBest) lastMsg = i18n('🏆 Nouveau record !');
                api.toast?.(won ? i18n('🏆 {name} : tu gagnes !', {name: def.name}) : i18n('{name} : partie finie.', {name: def.name})); api.sidebar();
            }
            g.status = S.over ? (iWon() ? '🏆 Gagné' : 'Perdu') : K === 'corse' ? def.name : i18n('Manche {n}', {n: String(S.manche)});
            api.save();
        }
        /** l'ordinateur joue (et tape sur le tas à la Bataille corse), un coup à la fois */
        function pump() {
            stopTimers(); draw();
            const S = st(); if (S.over || S.phase !== 'play' || paused()) return;
            if (K === 'corse') return coPump();
            if (isHuman(S.turn)) {
                const L = CC.legal(S);
                // Nain jaune : pas la carte demandée → « sans 6 », tout seul
                if (K === 'nainjaune' && L.length === 1 && L[0].t === 'pass') botT = setTimeout(() => { if (!host.isConnected || paused() || st() !== S) return; CC.play(st(), {t: 'pass'}); after({t: 'pass'}); }, Math.max(700, delay() * 1.6));
                return focusHand();
            }
            botT = setTimeout(() => {
                if (!host.isConnected || paused()) return;
                const a = CC.ai(st()); if (!a) return;
                const r = CC.play(st(), a); if (!r.ok) { console.warn('Coup de l’ordinateur refusé', a, r); return; }
                after(a);
            }, delay());
        }
        function coPump() {
            const S = st(), L = CC.legal(S), v = S.ver, base = Number(S.opts?.reaction) || 1000;
            // l'ordinateur tape : chacun après son temps de réaction (le premier arrivé gagne) ; au niveau facile, il lui arrive de taper pour rien
            const kind = E.slapKind(S);
            for (let p = 0; p < S.n; p++) {
                if (isHuman(p) || !S.hands[p].length) continue;
                const lvl = S.levels?.[p] || S.level;
                if (kind ? E.aiSlaps(S, p, lvl, Math.random) : lvl === 'facile' && Math.random() < 0.04) {
                    slapTs.push(setTimeout(() => { if (!host.isConnected || paused() || st().ver !== v || over()) return; const r = CC.play(st(), {t: 'slap', p}); if (r.ok) after({t: 'slap', p}); }, E.reaction(base, lvl, Math.random)));
                }
            }
            if (L[0]?.t === 'take') { botT = setTimeout(() => { if (!host.isConnected || paused() || st().ver !== v) return; const r = CC.play(st(), {t: 'take'}); if (r.ok) after({t: 'take'}); }, Math.max(650, delay() * 1.5)); return; }
            if (!isHuman(S.turn)) botT = setTimeout(() => { if (!host.isConnected || paused() || st().ver !== v) return; const r = CC.play(st(), {t: 'flip'}); if (r.ok) after({t: 'flip'}); }, delay());
        }
        function undo() {
            const s = hist.pop(); if (!s) return;
            stopTimers(); g.st = JSON.parse(s); hintA = null; msg = ''; flash = null;
            g.recorded = false; g.finished = false; api.save(); pump();
        }
        function resign() {
            const S = st(); if (S.over) return;
            const others = Array.from({length: S.n}, (_, p) => p).filter(p => !isHuman(p));
            const score = p => (K === 'corse' ? S.hands[p].length : K === 'pouilleux' ? -S.total[p] : S.total[p]);
            S.over = true; S.phase = 'over'; S.winner = others.length ? others.sort((a, b) => score(b) - score(a))[0] : me;
            S.log.push(i18n('{name} abandonne la partie.', {name: name(me)})); stopTimers(); save(); draw();
        }
        function giveHint() {
            if (over() || paused() || (c.hints && g.hintsLeft <= 0)) return;
            const S = st();
            if (K === 'corse') {
                const p = hIdx.includes(S.turn) ? S.turn : hIdx[0];
                hintA = E.slapKind(S) ? {t: 'slap', p} : {t: 'flip'};
                msg = E.slapKind(S) ? i18n('💡 Conseil : tape vite, il y a un {kind} !', {kind: i18n(E.slapKind(S))}) : CC.legal(S)[0]?.t === 'flip' && isHuman(S.turn) ? i18n('💡 Conseil : pose ta carte… et garde un doigt prêt à taper.') : i18n('💡 Conseil : regarde bien les deux ou trois cartes du dessus.');
            } else {
                if (!myTurn()) return;
                const a = CC.hint(S); hintA = a; if (!a) { msg = i18n('Aucun conseil pour l’instant.'); return draw(); }
                msg = K === 'pouilleux' ? i18n('💡 Conseil : tire la carte marquée.') : a.t === 'pass' ? i18n('💡 Conseil : passe.') : i18n('💡 Conseil : joue {card}.', {card: cname(S.hands[me].find(x => x.i === a.c) || {r: 1, s: 0})});
            }
            if (c.hints) g.hintsLeft--;
            api.save(); draw();
        }
        function act(x) {
            const S = st();
            if (x === 'next') { if (CC.next(S)) { hist.length = 0; msg = ''; flash = null; g.hintsLeft = c.hints ?? 5; save(); pump(); } return; }
            if (x === 'shuffle') { human({t: 'shuffle', p: me}); msg = i18n('Ta main est mélangée : personne ne sait plus où sont tes cartes.'); return draw(); }
        }
        function coAct(what, p) {
            if (over() || paused() || !isHuman(p)) return;
            const S = st();
            if (what === 'slap') { const before = JSON.stringify(S), r = CC.play(S, {t: 'slap', p}); if (!r.ok) { msg = '⛔ ' + (r.msg || ''); return draw(); } hist.push(before); hintA = null; msg = r.slapped ? '' : i18n('Raté ! {name} donne une carte de pénalité.', {name: name(p)}); return after({t: 'slap', p}); }
            if (S.turn !== p || CC.legal(S)[0]?.t !== 'flip') { msg = S.turn !== p ? i18n('Ce n’est pas à {name} de poser.', {name: name(p)}) : i18n('Attends : le tas va être ramassé.'); return draw(); }
            human({t: 'flip'});
        }
        function onKey(e) {
            if (e.key === 'Escape' && (msg || hintA)) { msg = ''; hintA = null; draw(); return true; }
            const k = e.key === 'Enter' ? 'enter' : e.key.length === 1 ? e.key.toLowerCase() : '';
            if (e.ctrlKey || e.metaKey || e.altKey) return false;
            if (st().phase === 'end' && k === 'enter' && !e.target.closest?.('button, a')) { e.preventDefault(); act('next'); return true; }
            if (K !== 'corse' || !k) return false;
            if (!two && k === 'enter' && e.target.closest?.('button:not([data-co]), a')) return false;
            for (let i = 0; i < hIdx.length; i++) {
                const [kf, ks] = KEYS[i] || [];
                if (k === kf) { e.preventDefault(); coAct('flip', hIdx[i]); return true; }
                if (k === ks) { e.preventDefault(); coAct('slap', hIdx[i]); return true; }
            }
            if (!two && (k === 's' || k === 'd')) { e.preventDefault(); coAct(k === 's' ? 'flip' : 'slap', hIdx[0]); return true; }
            return false;
        }
        const focusHand = () => { const f = document.activeElement; if (f && f !== document.body && !host.contains(f)) return; if (f && host.contains(f) && f.matches('[data-c], [data-draw], [data-cx-act], [data-co], [data-jp-undo], [data-jp-hint], [data-jp-pause], [data-jp-rules], [data-jp-more]')) return; (host.querySelector('.cx-hand button[data-c]:not(.is-off)') || host.querySelector('[data-draw]:not([disabled])') || host.querySelector('.cxj-acts button:not([disabled])'))?.focus({preventScroll: true}); };

        let ctl = null;
        function bind() {
            ctl?.abort(); ctl = new AbortController();
            const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)};
            const board = host.querySelector('.cx2'); if (!board) return;
            board.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !board.contains(b) || b.disabled) return;
                if (b.dataset.c != null && b.closest('.cx-hand')) { if (!myTurn()) return; const id = Number(b.dataset.c), L = CC.legal(st()).find(a => a.t === 'play' && a.c === id); return L ? human(L) : human({t: 'play', c: id}); }
                if (b.dataset.draw != null) { if (myTurn()) human({t: 'draw', j: Number(b.dataset.draw)}); return; }
                if (b.dataset.co) return coAct(b.dataset.co, Number(b.dataset.p));
                if (b.dataset.cxAct) return act(b.dataset.cxAct);
            }, sig);
            [['.cx-hand', 'button[data-c]'], ['.cx2-src', '[data-draw]']].forEach(([zone, item]) => {
                const z = host.querySelector(zone); if (!z) return;
                z.addEventListener('keydown', e => {
                    const list = [...z.querySelectorAll(item)], i = list.indexOf(document.activeElement); if (i < 0) return;
                    const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
                    if (d) { e.preventDefault(); list[(i + d + list.length) % list.length].focus(); }
                    if (e.key === 'Home') { e.preventDefault(); list[0].focus(); } if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
                }, sig);
            });
        }
        const draw = () => {
            const f = document.activeElement, key = f && host.contains(f) ? (f.dataset.c != null ? `[data-c="${f.dataset.c}"]` : f.dataset.draw != null ? `[data-draw="${f.dataset.draw}"]` : f.dataset.co ? `[data-co="${f.dataset.co}"][data-p="${f.dataset.p}"]` : f.dataset.cxAct ? `[data-cx-act="${f.dataset.cxAct}"]` : null) : null;
            render(); if (key) (host.querySelector(key) || host.querySelector('.cx-hand button[data-c], [data-draw]'))?.focus({preventScroll: true});
        };
        let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
        api.sub(`${def.icon} ${def.name} · ${api.plural(st().n, 'joueur')}${K === 'pouilleux' && st().opts?.people ? ` · ${i18n('cartes aux portraits de la famille')}` : g.faces ? ` · ${i18n('figures aux portraits des ancêtres')}` : ''}`);
        api.onCleanup(() => { stopTimers(); sh?.settle(); sh?.stop(); api.save(); });
        pump();
    }
})();
