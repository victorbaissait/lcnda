/* LCNDA — 🂡 Jeux de cartes à plusieurs, cinquième série (les jeux d'autrefois) : la table du 💍 Bésigue.
 * Les règles sont dans app-jeu-cartes-regles5.js (sans écran, testées dans Node) ; le jeu est dans la même liste que les autres
 * (app-jeu-cartes.js : même préparation, mêmes dos de cartes, mêmes joueurs ordinateur, portraits des figures, parties gardées) :
 * app-jeu-cartes.js lui passe la main (def.ui.table) pour dessiner sa table — l'atout retourné, le talon, les annonces posées devant
 * chacun, le 7 d'atout, les 8 derniers plis. Contre l'ordinateur, ou à deux sur le même écran : la main de l'autre est cachée et
 * chacun montre ses cartes à son tour (« 👀 Montrer mes cartes »). Ici aussi : le réglage propre au jeu (partie en 1000 ou 500 points).
 */
(() => {
    'use strict';
    const C = () => window.LCNDA_CARTES, J = () => window.LCNDA_JEUX_FAMILLE, Pl = () => window.LCNDA_JEUX_PLATEAU;
    if (!C() || !J() || !C().get('besigue')) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const SUIT = ['♥', '♦', '♠', '♣'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
    const DELAY = {lent: 1000, normal: 560, rapide: 180};
    const sn = s => i18n(C().SUIT_NAME[s], {ctx: 'carte'});
    const pick = (v, list, d) => (list.includes(Number(v)) ? Number(v) : d);
    const row = (h, label, html) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n(label))}</span>${html}</div>`;
    C().get('besigue').ui = {
        clean: c => ({bsTarget: pick(c.bsTarget, [1000, 500], 1000)}),
        optsHtml: (c, h) => row(h, 'Partie en', h.seg('bsTarget', [[1000, i18n('1000 points')], [500, i18n('500 points (partie courte)')]], c.bsTarget ?? 1000)),
        onSeg(name, v, c) { if (name === 'bsTarget') { c.bsTarget = Number(v); return true; } return false; },
        note: () => i18n('{game} : 2 joueurs. Contre l’ordinateur, ou à deux sur le même écran (chacun montre ses cartes à son tour).', {game: C().get('besigue').name}),
        opts: c => ({target: c.bsTarget}),
        table,
    };

    function table(host, g, api, kit) {
        const {esc} = api, c = g.cfg, CC = C(), K = 'besigue', def = CC.get(K), E = def.E, PL = Pl();
        const st = () => g.st;
        const humans = Array.isArray(g.humans) && g.humans.length === 2 ? g.humans : [true, false];
        const isHuman = p => !!humans[p], two = humans.every(Boolean), solo = humans.indexOf(true);
        const hist = [];
        let botT = 0, msg = '', lastMsg = '', hintA = null, cw = 64, pause = null;
        const delay = () => (PL?.calm?.() ? 120 : DELAY[c.speed] || 560);
        const name = p => st().names[p] || i18n('Joueur {n}', {n: String(p + 1)});
        const label = p => (isHuman(p) ? esc(name(p)) : `🤖 ${esc(name(p))}`);
        const over = () => !!st().over;
        const badge = (t, kind) => (api.UI?.badge ? api.UI.badge(t, kind) : `<b>${esc(t)}</b>`);
        const fmt = ms => (PL?.fmt ? PL.fmt(ms) : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 5;
        /** qui regarde l'écran : à deux, celui dont c'est le tour ; sinon la personne */
        const viewer = () => (two ? (st().phase === 'end' || st().over ? (g.seen ?? 0) : st().turn) : solo);
        /** à deux : la main reste cachée tant que celui dont c'est le tour n'a pas montré ses cartes */
        const covered = () => two && !over() && st().phase !== 'end' && g.seen !== st().turn;
        const P4 = window.LCNDA_JEUX_PLATEAU4;
        const rulesHtml = () => `${P4?.hist ? P4.hist(i18n('Le bésigue, né en France au début du XIXᵉ siècle, fut le jeu à la mode des salons et des cafés sous le Second Empire ; on le jouait encore beaucoup dans les familles au XXᵉ siècle.'), {fr: 'Bésigue', en: 'Bezique', de: 'Bézique'}) : ''}${kit.rulesHtml()}`;

        const sh = PL?.shell ? PL.shell(host, g, api, {
            game: 'cartes', title: def.name, rulesHtml,
            canUndo: () => hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null),
            onUndo: undo, onHint: giveHint,
            onPause: on => { clearTimeout(botT); api.save(); on ? draw() : pump(); },
            keys: onKey,
            menu: () => [st().lastTrick ? {icon: '👁', label: i18n('Revoir le dernier pli'), run: () => { pause = {trick: st().lastTrick, look: true}; draw(); clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, 2600); }} : null,
                over() ? null : {icon: '🏳', label: i18n('Abandonner la partie'), danger: true, run: resign}].filter(Boolean),
        }) : null;
        const paused = () => !!sh?.paused;

        /* ── une carte (le dessin des patiences ; les figures avec un portrait) ── */
        const face = card => {
            const rk = RANK[card.r], p = card.r >= 11 && g.faces ? g.faces[`${card.r}-${card.s}`] : null;
            const mid = p ? `<span class="cx-por">${api.avatar ? api.avatar(p, 48) : ''}<small>${esc(p.first || p.name || '')}</small></span>` : card.r >= 11 ? `<b>${rk}</b>` : SUIT[card.s];
            return `<span class="pc-c">${rk}<i>${SUIT[card.s]}</i></span><span class="pc-mid">${mid}</span><span class="pc-c pc-c2">${rk}<i>${SUIT[card.s]}</i></span>`;
        };
        const cname = card => { const p = g.faces && card.r >= 11 ? g.faces[`${card.r}-${card.s}`] : null; return CC.cardName(card) + (p ? ` (${p.name})` : ''); };
        const red = card => card.s < 2;
        const cardBtn = (card, extra = '') => `<button type="button" class="pc-card cxj-card${red(card) ? ' is-red' : ''}${extra}" data-c="${card.i}" aria-label="${esc(cname(card))}">${face(card)}</button>`;
        const cardView = (card, extra = '') => `<span class="pc-card cxj-card${red(card) ? ' is-red' : ''}${extra}" role="img" aria-label="${esc(cname(card))}">${face(card)}</span>`;
        const back = (extra = '', lbl = i18n('Carte retournée')) => `<span class="pc-card cxj-card is-back${extra}" role="img" aria-label="${esc(lbl)}"></span>`;

        /* ── ce que la personne qui regarde peut faire ── */
        const myTurn = () => !over() && st().phase !== 'end' && isHuman(st().turn) && st().turn === viewer() && !covered() && !pause && !paused();
        const legal = () => (myTurn() ? CC.legal(st()) : []);
        const seatOf = p => (p === viewer() ? 's' : 'n');

        function seatHtml(p) {
            const S = st(), n = S.hands[p]?.length ?? 0, on = !S.over && S.phase !== 'end' && S.turn === p;
            let extra = '';
            if (S.dealer === p) extra += badge(i18n('Donneur'), 'grey');
            const fan = p === viewer() ? '' : `<span class="cx-mini" aria-hidden="true">${Array.from({length: Math.min(4, n)}, () => '<i></i>').join('')}</span>`;
            const shownIds = p === viewer() ? [] : S.shown[p];
            const shown = shownIds.length ? `<span class="cx5-shown" aria-label="${esc(i18n('Les cartes annoncées de {name}', {name: name(p)}))}">${shownIds.map(i => S.hands[p].find(x => x.i === i)).filter(Boolean).map(x => cardView(x)).join('')}</span>` : '';
            return `<div class="cx-seat cx-${seatOf(p)}${on ? ' is-turn' : ''}" data-seat="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${label(p)}</span><small>${esc(api.plural(n, 'carte'))}</small>${fan}<span class="cx-tags">${extra}</span>${shown}</div>`;
        }
        const trickHtml = (cards, winner) => `<div class="cx-trick">${cards.map(x => `<span class="cx-tp cx-tp-${seatOf(x.p)}${winner === x.p ? ' is-win' : ''}">${cardView(x.c)}</span>`).join('')}</div>`;
        function topHtml() {
            const S = st();
            const trump = `<p class="cx3-trump${S.trump < 2 ? ' is-red' : ''}" title="${esc(i18n('L’atout'))}">${S.turned ? `<span class="cx3-turned">${cardView(S.turned)}</span>` : ''}<b>${esc(i18n('Atout : {sym} {suit}', {sym: SUIT[S.trump], suit: sn(S.trump)}))}</b></p>`;
            const left = S.talon.length + (S.turned ? 1 : 0);
            const talon = S.final ? `<p class="cx5-final jf-small"><b>${esc(i18n('Les 8 derniers plis : fournir et monter.'))}</b></p>` : `<p class="cx4-talon" aria-label="${esc(i18n('Le talon : {n} cartes', {n: String(left)}))}">${back()}<em class="pc-count">${left}</em><small>${esc(i18n('le talon'))}</small></p>`;
            return `<div class="cx5-top">${trump}${talon}</div>`;
        }
        function meldHtml() {
            const S = st(); if (S.phase !== 'meld' || !myTurn()) return '';
            const p = S.turn, ms = E.melds(S, p), s7 = E.seven(S, p);
            const hb = a => (hintA && hintA.t === a.t && (a.t !== 'meld' || (hintA.k === a.k && hintA.s === a.s)) ? ' is-hint' : '');
            return `<div class="cx5-melds" role="group" aria-label="${esc(i18n('Tes annonces'))}">${ms.map(m => `<button type="button" class="button small${hb({t: 'meld', k: m.k, s: m.s})}" data-cx5-meld="${m.k}" data-s="${m.s}">📣 ${esc(E.mname(m.k, m.s))} <b>+${m.pts}</b></button>`).join('')}
                ${s7 ? `<button type="button" class="button small secondary${hb({t: 'seven'})}" data-cx-act="seven">7${SUIT[S.trump]} ${esc(S.turned && S.turned.r !== 7 ? i18n('Échanger le 7 d’atout') : i18n('Annoncer le 7 d’atout'))} <b>+10</b></button>` : ''}
                <button type="button" class="button small secondary${hb({t: 'draw'})}" data-cx-act="draw">${esc(ms.length ? i18n('Pas d’annonce : piocher') : i18n('Piocher'))}</button></div>`;
        }
        function sayText() {
            const S = st();
            if (S.phase === 'meld') return myTurn() ? i18n('Tu as gagné le pli : annonce une combinaison si tu veux, puis pioche.') : i18n('🤖 {name} annonce…', {name: name(S.turn)});
            return '';
        }
        function centerHtml() {
            const S = st(), top = topHtml();
            const lm = S.lastMeld && !pause ? `<p class="cx5-news jf-small">📣 ${esc(S.lastMeld.k === 'seven' ? i18n('{name} : le 7 d’atout, +10.', {name: name(S.lastMeld.p)}) : i18n('{name} annonce : {what}, +{n}.', {name: name(S.lastMeld.p), what: E.mname(S.lastMeld.k, S.lastMeld.s), n: String(S.lastMeld.pts)}))}</p>` : '';
            if (S.phase === 'meld') return top + (S.lastTrick ? trickHtml(S.lastTrick.cards, S.lastTrick.winner) : '') + lm + `<p class="cx-say">${esc(sayText())}</p>` + meldHtml();
            if (pause?.trick) return top + trickHtml(pause.trick.cards, pause.trick.winner) + `<p class="cx-say">${esc(i18n('{name} ramasse', {name: name(pause.trick.winner)}))}${pause.look ? ` — ${esc(i18n('le dernier pli'))}` : ''}</p>`;
            if ((S.phase === 'end' || S.over) && S.lastTrick) return top + trickHtml(S.lastTrick.cards, S.lastTrick.winner) + `<p class="cx-say">${esc(i18n('Le dernier pli, pour {name}.', {name: name(S.lastTrick.winner)}))}</p>`;
            return top + lm + trickHtml(S.trick, -1) + (S.trick.length ? '' : `<p class="cx-say">${esc(S.turn === viewer() && isHuman(S.turn) ? i18n('À toi d’entamer.') : i18n('{name} entame.', {name: name(S.turn)}))}</p>`);
        }
        function handHtml() {
            const S = st(), v = viewer(), h = S.hands[v] || [];
            if (covered()) return `${h.map(() => back()).join('')}`;
            const mine = myTurn() && S.phase === 'play', ok = new Set(legal().filter(a => a.t === 'play').map(a => a.c)), T = S.trump, shown = new Set(S.shown[v]);
            return h.map(x => cardBtn(x, `${mine && !ok.has(x.i) ? ' is-off' : ''}${hintA?.c === x.i ? ' is-hint' : ''}${x.s === T ? ' cx3-atout' : ''}${shown.has(x.i) ? ' cx5-is-shown' : ''}`)).join('');
        }
        function actionsHtml() {
            const S = st(), b = (a, text, extra = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" data-cx-act="${a}" ${extra}>${text}</button>`;
            if (S.over) return '';
            if (S.phase === 'end') return b('next', esc(i18n('▶ Donne suivante')), 'data-shortcut="Entrée"', '');
            if (covered() && isHuman(S.turn)) return b('look', esc(i18n('👀 Montrer les cartes de {name}', {name: name(S.turn)})), '', '');
            return '';
        }
        function scoreHtml() {
            const S = st();
            const rows = S.total.map((v, p) => `<tr><th>${label(p)}</th><td>${v}</td><td class="muted">+${S.sc[p]}</td></tr>`).join('');
            return `<table class="cx-score">${rows}</table><p class="muted jf-small">${esc(i18n('Donne {n}. Partie en {target} points.', {n: String(S.manche), target: String(E.goal(S))}))}</p>`;
        }
        const winnerIsMe = () => !two && st().winner === solo;
        function statusText() {
            const S = st();
            if (paused()) return esc(i18n('⏸ En pause'));
            if (S.over) return esc(winnerIsMe() ? i18n('🏆 Tu gagnes la partie !') : i18n('{name} gagne la partie.', {name: name(S.winner)}));
            if (S.phase === 'end') return esc(i18n('Fin de la donne'));
            if (msg) return esc(msg);
            if (covered() && isHuman(S.turn)) return esc(i18n('Au tour de {name} : passe-lui l’écran.', {name: name(S.turn)}));
            if (myTurn()) return esc(two ? i18n('À {name} de jouer', {name: name(S.turn)}) : S.phase === 'meld' ? i18n('À toi de décider') : i18n('À toi de jouer'));
            return esc(pause?.trick ? i18n('{name} ramasse le pli', {name: name(pause.trick.winner)}) : i18n('🤖 {name} réfléchit…', {name: name(S.turn)}));
        }
        function endHtml() {
            const S = st(), d = S.detail; if (!d) return '';
            const line = t => `<p class="jf-small">${t}</p>`;
            const ml = p => d.melds[p].map(m => `${E.mname(m.k, m.s)} ${m.pts}`).join(', ') || '—';
            return `<div class="cx-end">${line(esc(i18n('Levées : {a} / {b}', {a: String(d.tricks[0]), b: String(d.tricks[1])})))}${line(esc(i18n('Brisques : {a} / {b}', {a: String(d.brisques[0]), b: String(d.brisques[1])})))}
                ${[0, 1].map(p => line(esc(`${name(p)} : ${ml(p)}`))).join('')}${line(`<b>${esc(i18n('Cette donne : {a} / {b}', {a: String(S.lastScore[0]), b: String(S.lastScore[1])}))}</b>`)}</div>`;
        }
        function barPlayers() {
            const S = st();
            return [0, 1].map(p => ({name: name(p), color: g.colors?.[p] || '#000', ai: isHuman(p) ? '' : S.levels?.[p] || S.level, score: S.total[p], on: !S.over && S.phase !== 'end' && S.turn === p, out: false}));
        }
        function render() {
            const S = st(), W = host.clientWidth || 900, wide = W >= 900, tableW = wide ? W - 340 : W - 16;
            const v = viewer(), handN = Math.max(1, (S.hands[v] || []).length);
            cw = Math.max(34, Math.min(74, Math.floor(Math.min(tableW / 7.5, 78))));
            const ov = Math.min(6, Math.floor((tableW - 20 - handN * cw) / Math.max(1, handN - 1)));
            const hide = paused() ? ' jp-hide' : '';
            host.innerHTML = `${sh ? sh.bar(barPlayers()) : ''}<div class="goose-game-layout jfp cx cx2 cx3 cx4 cx5 cx5-besigue${wide ? '' : ' is-stacked'}" data-back="${esc(J().cardBack.key(c))}" style="--cw:${cw}px;--ch:${Math.round(cw * 1.4)}px;--ov:${ov}px">
                <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="cx-board cx2-board${hide}" role="application" aria-label="${esc(i18n('La table : {name}', {name: def.name}))}">
                  <div class="cx-table cx-n2">${seatHtml(1 - v)}<div class="cx-center cx4-center" aria-live="polite">${centerHtml()}</div></div>
                  <div class="cx-me">${seatHtml(v)}<div class="cx-hand${covered() ? ' cx5-covered' : ''}" role="group" aria-label="${esc(i18n('Ta main'))}">${handHtml()}</div>${wide ? '' : `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>`}</div>
                </div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${statusText()}</p>
                  ${lastMsg && S.over ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${wide ? `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>` : ''}
                  ${S.phase === 'end' || S.over ? endHtml() : ''}
                  <div class="cx-scorebox">${scoreHtml()}</div>
                  ${S.over ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec les mêmes réglages.'))}</p>` : ''}
                  ${PL?.records && !two ? PL.records.html('cartes', K, def.name) : ''}
                  <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-8).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                  <p class="muted jf-small">${esc(i18n('Clic ou toucher : une carte de ta main. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p>
                </aside></div>`;
            sh?.bind(); bind();
        }

        /* ── jouer ── */
        const fail = m => { msg = '⛔ ' + (m || i18n('Ce coup n’est pas permis.')); draw(); };
        function human(a) {
            if (!myTurn()) return;
            const before = JSON.stringify({st: g.st, seen: g.seen}), tricks = st().tricks;
            const r = CC.play(st(), a);
            if (!r.ok) return fail(r.msg);
            hist.push(before); if (hist.length > 300) hist.shift();
            hintA = null; msg = '';
            afterMove(tricks);
        }
        function afterMove(prevTricks) {
            const S = st();
            if (S.lastTrick && S.tricks !== prevTricks && S.phase !== 'end' && !S.over) { pause = {trick: S.lastTrick}; clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, delay() * 1.8 + 300); }
            save(); if (!pause) pump(); else draw();
        }
        function save() {
            const S = st();
            if (S.over && !g.recorded) {
                g.recorded = true; g.finished = true; sh?.settle();
                if (!two) {
                    const won = winnerIsMe(), r = PL?.records?.add('cartes', K, won ? 'w' : 'l', won ? {v: Math.round(g.ms / 1000), label: i18n('gagné en {time}', {time: fmt(g.ms)}), low: true} : null);
                    if (r?.newBest) lastMsg = i18n('🏆 Nouveau record !');
                }
                api.toast?.(winnerIsMe() ? i18n('🏆 {name} : tu gagnes !', {name: def.name}) : i18n('{name} : partie finie.', {name: def.name})); api.sidebar();
            }
            g.status = S.over ? (two ? i18n('{name} gagne la partie.', {name: name(S.winner)}) : winnerIsMe() ? '🏆 Gagné' : 'Perdu') : i18n('Donne {n}', {n: String(S.manche)});
            api.save();
        }
        function pump() {
            clearTimeout(botT); draw();
            const S = st(); if (S.over || S.phase === 'end' || pause || paused()) return;
            if (isHuman(S.turn)) return focusHand();
            botT = setTimeout(() => {
                if (!host.isConnected || paused()) return;
                const before = st().tricks, a = CC.ai(st()); if (!a) return;
                const r = CC.play(st(), a); if (!r.ok) { console.warn('Coup de l’ordinateur refusé', a, r); return; }
                afterMove(before);
            }, delay());
        }
        function undo() {
            const s = hist.pop(); if (!s) return;
            clearTimeout(botT); const x = JSON.parse(s); g.st = x.st; g.seen = x.seen; pause = null; hintA = null; msg = '';
            g.recorded = false; g.finished = false; api.save(); pump();
        }
        function resign() {
            const S = st(); if (S.over) return;
            const me = two ? S.turn : solo;
            S.over = true; S.phase = 'over'; S.winner = 1 - me;
            S.log.push(i18n('{name} abandonne la partie.', {name: name(me)})); clearTimeout(botT); save(); draw();
        }
        function giveHint() {
            if (!myTurn() || (c.hints && g.hintsLeft <= 0)) return;
            const a = CC.hint(st()); hintA = a; if (!a) { msg = i18n('Aucun conseil pour l’instant.'); return draw(); }
            if (c.hints) g.hintsLeft--;
            const card = i => cname(st().hands[st().turn].find(x => x.i === i) || {r: 1, s: 0});
            if (a.t === 'play') msg = i18n('💡 Conseil : joue {card}.', {card: card(a.c)});
            else if (a.t === 'meld') msg = i18n('💡 Conseil : annonce « {what} ».', {what: E.mname(a.k, a.s)});
            else if (a.t === 'seven') msg = i18n('💡 Conseil : le 7 d’atout.');
            else msg = i18n('💡 Conseil : pioche.');
            api.save(); draw();
        }
        function clickCard(i) {
            if (!myTurn()) return;
            const S = st();
            if (S.phase === 'play') {
                const L = CC.legal(S).find(a => a.t === 'play' && a.c === i);
                return L ? human(L) : fail(CC.play(JSON.parse(JSON.stringify(S)), {t: 'play', c: i}).msg);
            }
            return fail(i18n('Annonce une combinaison, ou pioche.'));
        }
        function act(x, el) {
            const S = st();
            if (x === 'next') { if (CC.next(S)) { hist.length = 0; msg = ''; g.hintsLeft = c.hints ?? 5; save(); pump(); } return; }
            if (x === 'look') { g.seen = S.turn; msg = ''; api.save(); return pause ? draw() : pump(); } // pendant le pli montré : ne pas couper son minuteur
            if (x === 'seven' || x === 'draw') return human({t: x});
            if (x === 'meld' && el) return human({t: 'meld', k: el.dataset.cx5Meld, s: Number(el.dataset.s)});
        }
        function onKey(e) {
            if (e.key === 'Escape' && (msg || hintA)) { msg = ''; hintA = null; draw(); return true; }
            if (e.key === 'Enter' && st().phase === 'end' && !e.target.closest?.('button, a')) { e.preventDefault(); act('next'); return true; }
            return false;
        }
        const focusHand = () => { const f = document.activeElement; if (f && f !== document.body && !host.contains(f)) return; if (f && host.contains(f) && f.matches('[data-c], [data-cx5-meld], [data-cx-act], [data-jp-undo], [data-jp-hint], [data-jp-pause], [data-jp-rules], [data-jp-more]')) return; (host.querySelector('[data-cx5-meld]') || host.querySelector('.cx-hand button[data-c]:not(.is-off)') || host.querySelector('.cxj-acts button:not([disabled]), .cx5-melds button'))?.focus({preventScroll: true}); };

        let ctl = null;
        function bind() {
            ctl?.abort(); ctl = new AbortController();
            const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)};
            const board = host.querySelector('.cx5'); if (!board) return;
            board.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !board.contains(b) || b.disabled) return;
                if (b.dataset.c != null && b.closest('.cx-hand')) return clickCard(Number(b.dataset.c));
                if (b.dataset.cx5Meld) return act('meld', b);
                if (b.dataset.cxAct) return act(b.dataset.cxAct);
            }, sig);
            const z = host.querySelector('.cx-hand');
            if (z) z.addEventListener('keydown', e => {
                const list = [...z.querySelectorAll('button[data-c]')], i = list.indexOf(document.activeElement); if (i < 0) return;
                const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
                if (d) { e.preventDefault(); list[(i + d + list.length) % list.length].focus(); }
                if (e.key === 'Home') { e.preventDefault(); list[0].focus(); } if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
            }, sig);
        }
        const draw = () => {
            const f = document.activeElement, key = f && host.contains(f) ? (f.dataset.c != null ? `[data-c="${f.dataset.c}"]` : f.dataset.cx5Meld ? `[data-cx5-meld="${f.dataset.cx5Meld}"][data-s="${f.dataset.s}"]` : f.dataset.cxAct ? `[data-cx-act="${f.dataset.cxAct}"]` : null) : null;
            render(); if (key) (host.querySelector(key) || host.querySelector('.cx-hand button[data-c]'))?.focus({preventScroll: true});
        };
        let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
        api.sub(`${def.icon} ${def.name} · ${two ? i18n('à deux sur le même écran') : api.plural(2, 'joueur')}${g.faces ? ` · ${i18n('figures aux portraits des ancêtres')}` : ''}`);
        api.onCleanup(() => { clearTimeout(botT); sh?.settle(); sh?.stop(); api.save(); });
        pump();
    }
})();
