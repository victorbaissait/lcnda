/* LCNDA — 🂡 Jeux de cartes à plusieurs, troisième série : la table du 🎩 Whist, de la 🔟 Manille et du 🀄 Rami à poser.
 * Les règles sont dans app-jeu-cartes-regles3.js (sans écran, testées dans Node) ; ces jeux sont dans la même liste que les autres
 * (app-jeu-cartes.js : même préparation, mêmes dos de cartes, mêmes joueurs ordinateur, portraits des figures, parties gardées) :
 * app-jeu-cartes.js leur passe la main (def.ui.table) pour dessiner leur table — les plis à quatre en deux équipes avec l'atout montré,
 * ou le Rami avec ses combinaisons posées sur la table. Ici aussi : les réglages propres à chaque jeu (ui.optsHtml / onSeg / clean / opts).
 */
(() => {
    'use strict';
    const C = () => window.LCNDA_CARTES, J = () => window.LCNDA_JEUX_FAMILLE, Pl = () => window.LCNDA_JEUX_PLATEAU;
    if (!C() || !J() || !C().get('whist')) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const SUIT = ['♥', '♦', '♠', '♣'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
    const DELAY = {lent: 1000, normal: 560, rapide: 180};
    const sn = s => i18n(C().SUIT_NAME[s], {ctx: 'carte'});
    const sum = l => l.reduce((a, b) => a + b, 0);

    /* ═════ Les réglages propres à chaque jeu ═════ */
    const pick = (v, list, d) => (list.includes(Number(v)) ? Number(v) : d);
    const row = (h, label, html) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n(label))}</span>${html}</div>`;
    const UIS = {
        whist: {
            clean: c => ({whTarget: pick(c.whTarget, [5, 10], 5)}),
            optsHtml: (c, h) => row(h, 'Partie en', h.seg('whTarget', [[5, i18n('5 points (court)')], [10, i18n('10 points')]], c.whTarget ?? 5)),
            onSeg(name, v, c) { if (name === 'whTarget') { c.whTarget = Number(v); return true; } return false; },
            note: () => i18n('{game} : 4 joueurs, toi et Nord contre Ouest et Est. Une seule personne à la table : les autres sont l’ordinateur.', {game: C().get('whist').name}),
            opts: c => ({target: c.whTarget}),
        },
        manille: {
            clean: c => ({maTarget: pick(c.maTarget, [34, 68], 34)}),
            optsHtml: (c, h) => row(h, 'Partie en', h.seg('maTarget', [[34, i18n('34 points')], [68, i18n('68 points')]], c.maTarget ?? 34)),
            onSeg(name, v, c) { if (name === 'maTarget') { c.maTarget = Number(v); return true; } return false; },
            note: () => i18n('{game} : 4 joueurs, toi et Nord contre Ouest et Est. Une seule personne à la table : les autres sont l’ordinateur.', {game: C().get('manille').name}),
            opts: c => ({target: c.maTarget}),
        },
        rami13: {
            clean: c => ({raMin: pick(c.raMin, [30, 51], 51), raLimit: pick(c.raLimit, [100, 200], 100)}),
            optsHtml: (c, h) => row(h, 'Première pose', h.seg('raMin', [[51, i18n('51 points')], [30, i18n('30 points')]], c.raMin ?? 51)) + row(h, 'Fin de la partie', h.seg('raLimit', [[100, i18n('100 points de pénalité')], [200, i18n('200 points de pénalité')]], c.raLimit ?? 100)),
            onSeg(name, v, c) { if (name === 'raMin') { c.raMin = Number(v); return true; } if (name === 'raLimit') { c.raLimit = Number(v); return true; } return false; },
            opts: c => ({min: c.raMin, limit: c.raLimit}),
        },
    };
    Object.entries(UIS).forEach(([k, u]) => { C().get(k).ui = {...u, table}; });

    /* ═════ La table ═════ */
    function table(host, g, api, kit) {
        const {esc} = api, c = g.cfg, CC = C(), K = g.st.k, def = CC.get(K), E = def.E, PL = Pl(), me = 0;
        const st = () => g.st, isTrick = K !== 'rami13';
        const hist = [];
        let botT = 0, msg = '', lastMsg = '', hintA = null, cw = 64, pause = null, sel = [];
        const delay = () => (PL?.calm?.() ? 120 : DELAY[c.speed] || 560);
        const name = p => st().names[p] || i18n('Joueur {n}', {n: String(p + 1)});
        const label = p => (p === me ? esc(name(p)) : `🤖 ${esc(name(p))}`);
        const over = () => !!st().over;
        const badge = (t, kind) => (api.UI?.badge ? api.UI.badge(t, kind) : `<b>${esc(t)}</b>`);
        const fmt = ms => (PL?.fmt ? PL.fmt(ms) : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 5;

        const sh = PL?.shell ? PL.shell(host, g, api, {
            game: 'cartes', title: def.name, rulesHtml: kit.rulesHtml,
            canUndo: () => hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null),
            onUndo: undo, onHint: giveHint,
            onPause: on => { clearTimeout(botT); api.save(); on ? draw() : pump(); },
            keys: onKey,
            menu: () => [isTrick && st().lastTrick ? {icon: '👁', label: i18n('Revoir le dernier pli'), run: () => { pause = {trick: st().lastTrick, look: true}; draw(); clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, 2600); }} : null,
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
        const findCard = i => st().hands[me].find(x => x.i === i) || null;

        /* ── ce que la personne peut faire ── */
        const myTurn = () => !over() && st().phase !== 'end' && st().turn === me && !pause && !paused();
        const legal = () => (myTurn() ? CC.legal(st()) : []);
        const seatOf = p => { const n = st().n; if (p === 0) return 's'; if (n === 2) return 'n'; if (n === 3) return p === 1 ? 'w' : 'e'; return ['s', 'w', 'n', 'e'][p]; };

        /* ── les places ── */
        function seatHtml(p) {
            const S = st(), n = S.hands[p]?.length ?? 0, on = !S.over && S.phase !== 'end' && S.turn === p;
            let extra = '';
            if (isTrick) { if (S.dealer === p) extra += badge(i18n('Donneur'), 'grey'); if (p === 2) extra += badge(i18n('Partenaire'), 'blue'); }
            else { if (S.opened?.[p]) extra += badge(i18n('a posé'), 'green'); if (S.dealer === p) extra += badge(i18n('Donneur'), 'grey'); }
            const fan = p === me ? '' : `<span class="cx-mini" aria-hidden="true">${Array.from({length: Math.min(4, n)}, () => '<i></i>').join('')}</span>`;
            const cls = isTrick ? `cx-seat cx-${seatOf(p)}` : 'cx2-seat';
            return `<div class="${cls}${on ? ' is-turn' : ''}" data-seat="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${label(p)}</span><small>${esc(api.plural(n, 'carte'))}</small>${fan}<span class="cx-tags">${extra}</span></div>`;
        }

        /* ── 🎩 🔟 les plis ── */
        const trickHtml = (cards, winner) => `<div class="cx-trick">${cards.map(x => `<span class="cx-tp cx-tp-${seatOf(x.p)}${winner === x.p ? ' is-win' : ''}">${cardView(x.c)}</span>`).join('')}</div>`;
        const trumpHtml = () => { const S = st(); return `<p class="cx3-trump${S.trump < 2 ? ' is-red' : ''}" title="${esc(i18n('L’atout'))}"><span class="cx3-turned">${cardView(S.turned)}</span><b>${esc(i18n('Atout : {sym} {suit}', {sym: SUIT[S.trump], suit: sn(S.trump)}))}</b></p>`; };
        function trickCenter() {
            const S = st();
            const pts = t => (K === 'manille' && t.pts ? i18n('{name} ramasse ({n} points)', {name: name(t.winner), n: String(t.pts)}) : i18n('{name} ramasse', {name: name(t.winner)}));
            if (pause?.trick) return trumpHtml() + trickHtml(pause.trick.cards, pause.trick.winner) + `<p class="cx-say">${esc(pts(pause.trick))}${pause.look ? ` — ${esc(i18n('le dernier pli'))}` : ''}</p>`;
            if ((S.phase === 'end' || S.over) && S.lastTrick) return trumpHtml() + trickHtml(S.lastTrick.cards, S.lastTrick.winner) + `<p class="cx-say">${esc(i18n('Le dernier pli, pour {name}.', {name: name(S.lastTrick.winner)}))}</p>`;
            return trumpHtml() + trickHtml(S.trick, -1) + (S.trick.length ? '' : `<p class="cx-say">${esc(S.turn === me ? i18n('À toi d’entamer.') : i18n('{name} entame.', {name: name(S.turn)}))}</p>`);
        }

        /* ── 🀄 le Rami : la pioche, la défausse et les combinaisons posées ── */
        const selCards = () => sel.map(findCard).filter(Boolean);
        function ramiCenter() {
            const S = st(), top = S.discard[S.discard.length - 1], canDraw = myTurn() && S.phase === 'draw';
            const one = sel.length === 1 ? findCard(sel[0]) : null, canLay = myTurn() && S.phase === 'act' && S.opened[me];
            const hintM = hintA?.t === 'lay' ? hintA.m : -1;
            const piles = `<div class="cx-piles cx3-piles"><button type="button" class="cx-stock" data-r3="stock" ${canDraw ? '' : 'disabled'} aria-label="${esc(i18n('La pioche ({n} cartes)', {n: String(S.stock.length)}))}">${S.stock.length ? back() : '<span class="pc-slot cx-slot"></span>'}<em class="pc-count">${S.stock.length}</em></button>${top ? `<button type="button" class="cx-stock" data-r3="discard" ${canDraw ? '' : 'disabled'} aria-label="${esc(i18n('Prendre {card} sur la défausse', {card: cname(top)}))}">${cardView(top)}</button>` : '<span class="pc-slot cx-slot"></span>'}</div>`;
            const melds = S.table.length ? `<div class="cx3-table" role="group" aria-label="${esc(i18n('Les combinaisons posées'))}">${S.table.map((m, k) => {
                const ok = canLay && one && E.fits(m.cards, one);
                return `<button type="button" class="cx3-meld${ok ? ' is-target' : ''}${hintM === k ? ' is-hint' : ''}" data-meld="${k}" ${canLay ? '' : 'disabled'} aria-label="${esc(i18n('Combinaison de {name} : {cards}', {name: name(m.by), cards: m.cards.map(cname).join(', ')}))}"><small aria-hidden="true">${esc(name(m.by))}</small><span class="cx-meld">${m.cards.map(x => cardView(x)).join('')}</span></button>`; }).join('')}</div>` : `<p class="muted jf-small">${esc(i18n('Rien n’est encore posé sur la table.'))}</p>`;
            let say = '';
            if (S.phase === 'draw') say = S.turn === me ? i18n('À toi : prends une carte dans la pioche ou sur la défausse.') : i18n('{name} prend une carte…', {name: name(S.turn)});
            else if (S.turn === me) say = S.opened[me] ? i18n('Pose des combinaisons, ajoute des cartes sur la table (choisis une carte, puis une combinaison), puis jette une carte.') : i18n('Pose tes combinaisons d’un coup (au moins {min} points), ou jette une carte.', {min: String(E.minOpen(S))});
            else say = i18n('🤖 {name} joue…', {name: name(S.turn)});
            return piles + `<p class="cx-say">${esc(say)}</p>` + melds;
        }
        function ramiInfo() {
            const S = st(), A = E.arrange(S.hands[me]), v = sum(A.melds.flat().map(CC.helpers.ginVal)), s = selCards();
            const sv = s.length ? sum(s.map(CC.helpers.ginVal)) : 0;
            return `<p class="muted jf-small cx-dw">${esc(i18n('Tes combinaisons : {n} points · première pose : {min}', {n: String(v), min: S.opened[me] ? i18n('faite ✓') : String(E.minOpen(S))}))}${s.length ? ` · ${esc(i18n('choisies : {cards} ({n} points)', {cards: api.plural(s.length, 'carte'), n: String(sv)}))}` : ''}</p>`;
        }

        function handHtml() {
            const S = st(), h = S.hands[me] || [], mine = myTurn();
            if (isTrick) {
                const ok = new Set(legal().filter(a => a.t === 'play').map(a => a.c));
                return h.map(x => cardBtn(x, `${mine && ok.size && !ok.has(x.i) ? ' is-off' : ''}${hintA?.c === x.i ? ' is-hint' : ''}${x.s === S.trump ? ' cx3-atout' : ''}`)).join('');
            }
            const hs = hintA ? new Set(hintA.cards || (hintA.c != null ? [hintA.c] : [])) : null;
            return h.map(x => cardBtn(x, `${sel.includes(x.i) ? ' is-sel' : ''}${hs?.has(x.i) ? ' is-hint' : ''}${x.i === S.took ? ' is-new' : ''}`)).join('');
        }
        function actionsHtml() {
            const S = st(), b = (a, text, extra = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" data-cx-act="${a}" ${extra}>${text}</button>`;
            if (S.over) return '';
            if (S.phase === 'end') return b('next', esc(i18n(isTrick ? '▶ Donne suivante' : '▶ Manche suivante')), 'data-shortcut="Entrée"', '');
            if (!myTurn() || isTrick) return '';
            if (S.phase === 'draw') return b('stock', esc(i18n('Prendre dans la pioche')), '', '') + b('discard-take', esc(i18n('Prendre la défausse')), S.discard.length ? '' : 'disabled');
            const one = sel.length === 1 ? findCard(sel[0]) : null;
            return b('meld', esc(sel.length ? i18n('Poser ces {n} cartes', {n: String(sel.length)}) : i18n('Poser', {ctx: 'jeu'})), sel.length >= 3 ? '' : 'disabled', '')
                + b('throw', esc(i18n('Jeter cette carte')), one && E.canDiscard(S, S.hands[me], one) ? '' : 'disabled')
                + (sel.length ? b('clear', esc(i18n('Tout désélectionner'))) : '');
        }
        function scoreHtml() {
            const S = st();
            if (isTrick) {
                const T = S.teamTotal || [0, 0], tc = S.trickCount || [0, 0];
                return `<table class="cx-score"><tr><th>${esc(name(0))} + ${esc(name(2))}</th><td>${T[0]}</td><td class="muted">${esc(api.plural(tc[0], 'pli'))}</td></tr><tr><th>🤖 ${esc(name(1))} + ${esc(name(3))}</th><td>${T[1]}</td><td class="muted">${esc(api.plural(tc[1], 'pli'))}</td></tr></table>
                    <p class="muted jf-small">${esc(i18n('Donne {n}. Partie en {target} points.', {n: String(S.manche), target: String(E.goal(S))}))}</p>`;
            }
            const rows = S.total.map((v, p) => `<tr><th>${label(p)}</th><td>${v}</td>${S.lastScore ? `<td class="muted">${S.lastScore[p] > 0 ? '+' : ''}${S.lastScore[p]}</td>` : ''}</tr>`).join('');
            return `<table class="cx-score">${rows}</table><p class="muted jf-small">${esc(i18n('Manche {n}. Fin à {limit} points de pénalité : le moins de points gagne.', {n: String(S.manche), limit: String(E.limit(S))}))}</p>`;
        }
        const iWon = () => (isTrick ? st().winTeam === 0 : st().winner === me);
        function statusText() {
            const S = st();
            if (paused()) return esc(i18n('⏸ En pause'));
            if (S.over) return esc(iWon() ? i18n('🏆 Tu gagnes la partie !') : isTrick ? i18n('L’équipe {a} et {b} gagne la partie.', {a: name(1), b: name(3)}) : i18n('{name} gagne la partie.', {name: name(S.winner)}));
            if (S.phase === 'end') return esc(i18n(isTrick ? 'Fin de la donne' : 'Fin de la manche'));
            if (msg) return esc(msg);
            return esc(myTurn() ? i18n('À toi de jouer') : pause?.trick ? i18n('{name} ramasse le pli', {name: name(pause.trick.winner)}) : i18n('🤖 {name} réfléchit…', {name: name(S.turn)}));
        }
        function endHtml() {
            const S = st(), d = S.detail;
            if (K === 'whist' && d) return `<div class="cx-end"><p class="jf-small">${esc(i18n('Levées : {a} / {b}', {a: String(d.tricks[0]), b: String(d.tricks[1])}))}${d.honors ? ` · ${esc(i18n('honneurs : +{n} pour {name}', {n: String(d.honors.pts), name: name(d.honors.team)}))}` : ''}</p><p class="jf-small"><b>${esc(i18n('Cette donne : {a} / {b}', {a: String(S.lastScore[0]), b: String(S.lastScore[1])}))}</b></p></div>`;
            if (K === 'manille' && d) return `<div class="cx-end"><p class="jf-small">${esc(i18n('Points des plis : {a} / {b}', {a: String(d.card[0]), b: String(d.card[1])}))}</p><p class="jf-small"><b>${esc(i18n('Cette donne : {a} / {b}', {a: String(S.lastScore[0]), b: String(S.lastScore[1])}))}</b></p></div>`;
            if (K === 'rami13' && S.result) {
                const R0 = S.result;
                const who = R0.w < 0 ? i18n('Plus de cartes à piocher : chacun compte ses cartes.') : R0.sec ? i18n('Rami sec ! {name} pose tout d’un coup : les autres paient double.', {name: name(R0.w)}) : i18n('{name} n’a plus de cartes : il gagne la manche.', {name: name(R0.w)});
                return `<div class="cx-end"><p class="jf-small"><b>${esc(who)}</b></p>${R0.hands.map((h, p) => (h.length ? `<div class="cx-melds"><small>${label(p)} · ${esc(i18n('+{n} points', {n: String(S.lastScore[p])}))}</small><span class="cx-meld is-dead">${h.map(x => cardView(x)).join('')}</span></div>` : '')).join('')}</div>`;
            }
            return '';
        }
        function barPlayers() {
            const S = st(), score = p => (isTrick ? (S.teamTotal || [0, 0])[p % 2] : S.total[p]);
            return Array.from({length: S.n}, (_, p) => ({name: name(p), color: g.colors?.[p] || '#000', ai: p === me ? '' : S.levels?.[p] || S.level, score: score(p), on: !S.over && S.phase !== 'end' && S.turn === p, out: false}));
        }
        function render() {
            const S = st(), W = host.clientWidth || 900, wide = W >= 900, tableW = wide ? W - 340 : W - 16;
            const handN = Math.max(1, (S.hands[me] || []).length);
            cw = Math.max(34, Math.min(78, Math.floor(Math.min(tableW / 7.5, 80))));
            const ov = Math.min(6, Math.floor((tableW - 20 - handN * cw) / Math.max(1, handN - 1)));
            const hide = paused() ? ' jp-hide' : '';
            const opps = Array.from({length: S.n}, (_, p) => p).filter(p => p !== me);
            const board = isTrick
                ? `<div class="cx-table cx-n4">${opps.map(seatHtml).join('')}<div class="cx-center" aria-live="polite">${trickCenter()}</div></div>`
                : `<div class="cx2-opps">${opps.map(seatHtml).join('')}</div><div class="cx2-center cx3-center" aria-live="polite">${ramiCenter()}</div>`;
            host.innerHTML = `${sh ? sh.bar(barPlayers()) : ''}<div class="goose-game-layout jfp cx cx2 cx3 cx3-${esc(K)}${wide ? '' : ' is-stacked'}" data-back="${esc(J().cardBack.key(c))}" style="--cw:${cw}px;--ch:${Math.round(cw * 1.4)}px;--ov:${ov}px">
                <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="cx-board cx2-board${hide}" role="application" aria-label="${esc(i18n('La table : {name}', {name: def.name}))}">
                  ${board}
                  <div class="cx-me">${seatHtml(me)}<div class="cx-hand" role="group" aria-label="${esc(i18n('Ta main'))}">${handHtml()}</div>${isTrick ? '' : ramiInfo()}${wide ? '' : `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>`}</div>
                </div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${statusText()}</p>
                  ${lastMsg && S.over ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${wide ? `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>` : ''}
                  ${S.phase === 'end' || S.over ? endHtml() : ''}
                  <div class="cx-scorebox">${scoreHtml()}</div>
                  ${S.over ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec les mêmes réglages.'))}</p>` : ''}
                  ${PL?.records ? PL.records.html('cartes', K, def.name) : ''}
                  <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-8).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                  <p class="muted jf-small">${esc(isTrick ? i18n('Clic ou toucher : une carte de ta main. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.') : i18n('Clic : choisis des cartes de ta main, puis « Poser », une combinaison de la table ou « Jeter ». Double-clic : jeter. ⌘Z annule, H un conseil.'))}</p>
                </aside></div>`;
            sh?.bind(); bind();
        }

        /* ── jouer ── */
        const fail = m => { msg = '⛔ ' + (m || i18n('Ce coup n’est pas permis.')); draw(); };
        function human(a) {
            if (!myTurn()) return;
            const before = JSON.stringify(g.st), tricks = st().tricks;
            const r = CC.play(st(), a);
            if (!r.ok) return fail(r.msg);
            hist.push(before); if (hist.length > 300) hist.shift();
            sel = []; hintA = null; msg = '';
            afterMove(tricks);
        }
        /** un pli vient d'être ramassé : on le laisse un moment sur la table */
        function afterMove(prevTricks) {
            const S = st();
            if (isTrick && S.lastTrick && S.tricks !== prevTricks && S.phase === 'play') { pause = {trick: S.lastTrick}; clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, delay() * 1.8 + 300); }
            save(); if (!pause) pump(); else draw();
        }
        function save() {
            const S = st();
            if (S.over && !g.recorded) {
                g.recorded = true; g.finished = true; sh?.settle();
                const won = iWon(), r = PL?.records?.add('cartes', K, won ? 'w' : 'l', won ? {v: Math.round(g.ms / 1000), label: i18n('gagné en {time}', {time: fmt(g.ms)}), low: true} : null);
                if (r?.newBest) lastMsg = i18n('🏆 Nouveau record !');
                api.toast?.(won ? i18n('🏆 {name} : tu gagnes !', {name: def.name}) : i18n('{name} : partie finie.', {name: def.name})); api.sidebar();
            }
            g.status = S.over ? (iWon() ? '🏆 Gagné' : 'Perdu') : i18n(isTrick ? 'Donne {n}' : 'Manche {n}', {n: String(S.manche)});
            api.save();
        }
        /** l'ordinateur joue, un coup à la fois, jusqu'au tour de la personne */
        function pump() {
            clearTimeout(botT); draw();
            const S = st(); if (S.over || S.phase === 'end' || pause || paused()) return;
            if (S.turn === me) return focusHand();
            botT = setTimeout(() => {
                if (!host.isConnected || paused()) return;
                const before = st().tricks, a = CC.ai(st()); if (!a) return;
                const r = CC.play(st(), a); if (!r.ok) { console.warn('Coup de l’ordinateur refusé', a, r); return; }
                afterMove(before);
            }, delay());
        }
        function undo() {
            const s = hist.pop(); if (!s) return;
            clearTimeout(botT); g.st = JSON.parse(s); pause = null; sel = []; hintA = null; msg = '';
            g.recorded = false; g.finished = false; api.save(); pump();
        }
        function resign() {
            const S = st(); if (S.over) return;
            S.over = true; S.phase = 'over';
            if (isTrick) { S.winner = 1; S.winTeam = 1; } else S.winner = S.total.map((v, p) => [v, p]).filter(x => x[1] !== me).sort((a, b) => a[0] - b[0])[0]?.[1] ?? 1;
            S.log.push(i18n('{name} abandonne la partie.', {name: name(me)})); clearTimeout(botT); save(); draw();
        }
        function giveHint() {
            if (!myTurn() || (c.hints && g.hintsLeft <= 0)) return;
            const a = CC.hint(st()); hintA = a; if (!a) { msg = i18n('Aucun conseil pour l’instant.'); return draw(); }
            if (c.hints) g.hintsLeft--;
            const cn = i => cname(findCard(i) || {r: 1, s: 0});
            if (a.t === 'play') msg = i18n('💡 Conseil : joue {card}.', {card: cn(a.c)});
            else if (a.t === 'draw') msg = i18n(a.from === 'discard' ? '💡 Conseil : prends la défausse.' : '💡 Conseil : pioche.');
            else if (a.t === 'meld') { sel = a.cards.slice(); msg = i18n('💡 Conseil : pose les cartes marquées.'); }
            else if (a.t === 'lay') { sel = [a.c]; msg = i18n('💡 Conseil : ajoute {card} sur la combinaison marquée.', {card: cn(a.c)}); }
            else if (a.t === 'discard') { sel = [a.c]; msg = i18n('💡 Conseil : jette {card}.', {card: cn(a.c)}); }
            api.save(); draw();
        }
        function clickCard(i) {
            if (!myTurn()) return;
            const S = st();
            if (isTrick) {
                const L = CC.legal(S).find(a => a.t === 'play' && a.c === i);
                return L ? human(L) : fail(CC.play(JSON.parse(JSON.stringify(S)), {t: 'play', c: i}).msg);
            }
            if (S.phase !== 'act') return fail(i18n('Prends d’abord une carte : dans la pioche ou sur la défausse.'));
            sel = sel.includes(i) ? sel.filter(x => x !== i) : [...sel, i]; hintA = hintA?.t === 'lay' && sel.length === 1 ? hintA : null; msg = ''; draw();
        }
        function act(x) {
            const S = st();
            if (x === 'next') { if (CC.next(S)) { hist.length = 0; msg = ''; sel = []; g.hintsLeft = c.hints ?? 5; save(); pump(); } return; }
            if (x === 'stock') return human({t: 'draw', from: 'stock'});
            if (x === 'discard-take') return human({t: 'draw', from: 'discard'});
            if (x === 'clear') { sel = []; hintA = null; return draw(); }
            if (x === 'meld' && sel.length) return human({t: 'meld', cards: sel.slice()});
            if (x === 'throw' && sel.length === 1) return human({t: 'discard', c: sel[0]});
        }
        function clickMeld(k) {
            if (!myTurn() || st().phase !== 'act') return;
            if (sel.length !== 1) return fail(i18n('Choisis d’abord une seule carte de ta main, puis la combinaison où l’ajouter.'));
            human({t: 'lay', c: sel[0], m: k});
        }
        function onKey(e) {
            if (e.key === 'Escape' && (msg || hintA || sel.length)) { msg = ''; hintA = null; sel = []; draw(); return true; }
            if (e.key === 'Enter' && st().phase === 'end' && !e.target.closest?.('button, a')) { e.preventDefault(); act('next'); return true; }
            return false;
        }
        const focusHand = () => { const f = document.activeElement; if (f && f !== document.body && !host.contains(f)) return; if (f && host.contains(f) && f.matches('[data-c], [data-r3], [data-meld], [data-cx-act], [data-jp-undo], [data-jp-hint], [data-jp-pause], [data-jp-rules], [data-jp-more]')) return; (host.querySelector('[data-r3]:not([disabled])') || host.querySelector('.cx-hand button[data-c]:not(.is-off)') || host.querySelector('.cxj-acts button:not([disabled])'))?.focus({preventScroll: true}); };

        let ctl = null;
        function bind() {
            ctl?.abort(); ctl = new AbortController();
            const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)};
            const board = host.querySelector('.cx3'); if (!board) return;
            board.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !board.contains(b) || b.disabled) return;
                if (b.dataset.c != null && b.closest('.cx-hand')) return clickCard(Number(b.dataset.c));
                if (b.dataset.r3) return act(b.dataset.r3 === 'stock' ? 'stock' : 'discard-take');
                if (b.dataset.meld != null) return clickMeld(Number(b.dataset.meld));
                if (b.dataset.cxAct) return act(b.dataset.cxAct);
            }, sig);
            board.addEventListener('dblclick', e => { const h = e.target.closest('.cx-hand [data-c]'); if (h && !isTrick && myTurn() && st().phase === 'act') human({t: 'discard', c: Number(h.dataset.c)}); }, sig);
            const z = host.querySelector('.cx-hand');
            if (z) z.addEventListener('keydown', e => {
                const list = [...z.querySelectorAll('button[data-c]')], i = list.indexOf(document.activeElement); if (i < 0) return;
                const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
                if (d) { e.preventDefault(); list[(i + d + list.length) % list.length].focus(); }
                if (e.key === 'Home') { e.preventDefault(); list[0].focus(); } if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
            }, sig);
        }
        const draw = () => {
            const f = document.activeElement, key = f && host.contains(f) ? (f.dataset.c != null ? `[data-c="${f.dataset.c}"]` : f.dataset.r3 ? `[data-r3="${f.dataset.r3}"]` : f.dataset.meld != null ? `[data-meld="${f.dataset.meld}"]` : f.dataset.cxAct ? `[data-cx-act="${f.dataset.cxAct}"]` : null) : null;
            render(); if (key) (host.querySelector(key) || host.querySelector('.cx-hand button[data-c]'))?.focus({preventScroll: true});
        };
        let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
        api.sub(`${def.icon} ${def.name} · ${api.plural(st().n, 'joueur')}${g.faces ? ` · ${i18n('figures aux portraits des ancêtres')}` : ''}`);
        api.onCleanup(() => { clearTimeout(botT); sh?.settle(); sh?.stop(); api.save(); });
        pump();
    }
})();
