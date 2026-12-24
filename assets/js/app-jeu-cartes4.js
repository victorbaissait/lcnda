/* LCNDA — 🂡 Jeux de cartes à plusieurs, quatrième série : la table du 🎴 Piquet, de l'👑 Écarté et du 🧔 Barbu.
 * Les règles sont dans app-jeu-cartes-regles4.js (sans écran, testées dans Node) ; ces jeux sont dans la même liste que les autres
 * (app-jeu-cartes.js : même préparation, mêmes dos de cartes, mêmes joueurs ordinateur, portraits des figures, parties gardées) :
 * app-jeu-cartes.js leur passe la main (def.ui.table) pour dessiner leur table — l'écart et les annonces du Piquet, les propositions
 * de l'Écarté, le choix du contrat et la réussite (domino) du Barbu. Ici aussi : les réglages propres à chaque jeu (ui.optsHtml / onSeg / clean / opts).
 */
(() => {
    'use strict';
    const C = () => window.LCNDA_CARTES, J = () => window.LCNDA_JEUX_FAMILLE, Pl = () => window.LCNDA_JEUX_PLATEAU;
    if (!C() || !J() || !C().get('piquet')) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const SUIT = ['♥', '♦', '♠', '♣'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
    const DELAY = {lent: 1000, normal: 560, rapide: 180};
    const sn = s => i18n(C().SUIT_NAME[s], {ctx: 'carte'});

    /* ═════ Les réglages propres à chaque jeu ═════ */
    const pick = (v, list, d) => (list.includes(Number(v)) ? Number(v) : d);
    const row = (h, label, html) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n(label))}</span>${html}</div>`;
    const UIS = {
        piquet: {
            clean: c => ({pqDeals: pick(c.pqDeals, [6, 2], 6)}),
            optsHtml: (c, h) => row(h, 'Partie en', h.seg('pqDeals', [[6, i18n('6 donnes (rubicon)')], [2, i18n('2 donnes (partie courte)')]], c.pqDeals ?? 6)),
            onSeg(name, v, c) { if (name === 'pqDeals') { c.pqDeals = Number(v); return true; } return false; },
            opts: c => ({deals: c.pqDeals}),
        },
        ecarte: {
            clean: c => ({ecTarget: pick(c.ecTarget, [5, 10], 5)}),
            optsHtml: (c, h) => row(h, 'Partie en', h.seg('ecTarget', [[5, i18n('5 points')], [10, i18n('10 points')]], c.ecTarget ?? 5)),
            onSeg(name, v, c) { if (name === 'ecTarget') { c.ecTarget = Number(v); return true; } return false; },
            opts: c => ({target: c.ecTarget}),
        },
        barbu: {
            clean: c => ({buLen: c.buLen === 'court' ? 'court' : 'complet'}),
            optsHtml: (c, h) => row(h, 'Partie en', h.seg('buLen', [['complet', i18n('28 donnes (chacun ses 7 contrats)')], ['court', i18n('7 donnes (chaque contrat une fois)')]], c.buLen || 'complet')),
            onSeg(name, v, c) { if (name === 'buLen') { c.buLen = v === 'court' ? 'court' : 'complet'; return true; } return false; },
            note: () => i18n('{game} : 4 joueurs, chacun pour soi. Une seule personne à la table : les autres sont l’ordinateur.', {game: C().get('barbu').name}),
            opts: c => ({len: c.buLen}),
        },
    };
    Object.entries(UIS).forEach(([k, u]) => { C().get(k).ui = {...u, table}; });

    /* ═════ La table ═════ */
    function table(host, g, api, kit) {
        const {esc} = api, c = g.cfg, CC = C(), K = g.st.k, def = CC.get(K), E = def.E, PL = Pl(), me = 0;
        const st = () => g.st;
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
        const findCard = i => st().hands[me].find(x => x.i === i) || null;

        /* ── ce que la personne peut faire ── */
        const myTurn = () => !over() && st().phase !== 'end' && st().turn === me && !pause && !paused();
        const legal = () => (myTurn() ? CC.legal(st()) : []);
        const seatOf = p => (st().n === 2 ? (p === 0 ? 's' : 'n') : ['s', 'w', 'n', 'e'][p]);
        const range = () => (E.range ? E.range(st(), me) : [0, 0]);

        /* ── les places ── */
        function seatHtml(p) {
            const S = st(), n = S.hands[p]?.length ?? 0, on = !S.over && S.phase !== 'end' && S.turn === p;
            let extra = '';
            if (S.dealer === p) extra += badge(i18n('Donneur'), 'grey');
            if (K === 'ecarte' && S.forced === p) extra += badge(i18n('3 levées'), 'blue');
            if (K === 'barbu' && S.phase === 'domino' && S.out?.includes(p)) extra += badge(i18n('place {n}', {n: String(S.out.indexOf(p) + 1)}), 'green');
            const fan = p === me ? '' : `<span class="cx-mini" aria-hidden="true">${Array.from({length: Math.min(4, n)}, () => '<i></i>').join('')}</span>`;
            return `<div class="cx-seat cx-${seatOf(p)}${on ? ' is-turn' : ''}" data-seat="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${label(p)}</span><small>${esc(api.plural(n, 'carte'))}</small>${fan}<span class="cx-tags">${extra}</span></div>`;
        }

        /* ── le milieu de la table ── */
        const trickHtml = (cards, winner) => `<div class="cx-trick">${cards.map(x => `<span class="cx-tp cx-tp-${seatOf(x.p)}${winner === x.p ? ' is-win' : ''}">${cardView(x.c)}</span>`).join('')}</div>`;
        const trumpHtml = () => { const S = st(); if (K === 'ecarte') return `<p class="cx3-trump${S.trump < 2 ? ' is-red' : ''}" title="${esc(i18n('L’atout'))}"><span class="cx3-turned">${cardView(S.turned)}</span><b>${esc(i18n('Atout : {sym} {suit}', {sym: SUIT[S.trump], suit: sn(S.trump)}))}</b></p>`;
            if (K === 'barbu' && S.contract) return `<p class="cx3-trump cx4-contract${S.trump >= 0 && S.trump < 2 ? ' is-red' : ''}"><b>${esc(E.cname(S.contract, S.trump))}</b></p>`; return ''; };
        const talonHtml = () => { const S = st(); if (!S.talon || (K === 'piquet' && S.phase !== 'ecart')) return ''; return `<p class="cx4-talon" aria-label="${esc(i18n('Le talon : {n} cartes', {n: String(S.talon.length)}))}">${S.talon.length ? back() : '<span class="pc-slot cx-slot"></span>'}<em class="pc-count">${S.talon.length}</em><small>${esc(i18n('le talon'))}</small></p>`; };
        function declHtml() {
            const S = st(), D = S.decl; if (K !== 'piquet' || !D) return '';
            const l = [];
            D.blanche.forEach((b, p) => { if (b) l.push(i18n('carte blanche : {name} (10)', {name: name(p)})); });
            if (D.point) l.push(i18n('le point : {name} ({n})', {name: name(D.point.w), n: String(D.point.n)}));
            if (D.seq) l.push(i18n('la séquence : {name} ({n})', {name: name(D.seq.w), n: String(D.seq.v)}));
            if (D.set) l.push(i18n('brelans et quatorzes : {name} ({n})', {name: name(D.set.w), n: String(D.set.v)}));
            return `<p class="muted jf-small cx4-decl">📣 ${esc(l.length ? l.join(' · ') : i18n('Aucune annonce ne marque.'))}</p>`;
        }
        function domHtml() {
            const S = st();
            return `<div class="cx4-dom" role="group" aria-label="${esc(i18n('La réussite'))}">${[2, 0, 3, 1].map(s => {
                const d = S.dom[s], cards = []; if (d) for (let v = d.lo; v <= d.hi; v++) cards.push({r: v === 14 ? 1 : v, s, i: -1});
                return `<div class="cx4-dom-row${s < 2 ? ' is-red' : ''}"><b aria-hidden="true">${SUIT[s]}</b>${d ? `<span class="cx-meld">${cards.map(x => cardView(x)).join('')}</span>` : `<small>${esc(i18n('attend son Valet'))}</small>`}</div>`; }).join('')}</div>`;
        }
        function contractHtml() {
            const S = st(); if (!myTurn()) return '';
            const rem = E.remaining(S, me);
            return `<div class="cx4-contracts" role="group" aria-label="${esc(i18n('Choisis le contrat'))}">${rem.flatMap(k => (k === 'atout' ? [0, 1, 2, 3].map(s => [k, s]) : [[k, -1]])).map(([k, s]) => `<button type="button" class="button small secondary${s >= 0 && s < 2 ? ' is-red' : ''}${hintA?.t === 'contract' && hintA.c === k && (hintA.s ?? -1) === s ? ' is-hint' : ''}" data-cx4-k="${k}" data-s="${s}">${esc(E.cname(k, s))}</button>`).join('')}</div>`;
        }
        function sayText() {
            const S = st(), mine = S.turn === me;
            if (S.phase === 'ecart') { const [lo, hi] = range(); return mine ? (lo ? i18n('Choisis de {a} à {b} cartes à écarter, puis « Écarter ».', {a: String(lo), b: String(hi)}) : i18n('Choisis jusqu’à {n} cartes à écarter (ou aucune), puis « Écarter ».', {n: String(hi)})) : i18n('🤖 {name} écarte…', {name: name(S.turn)}); }
            if (S.phase === 'propose') return mine ? i18n('Tu peux proposer d’échanger des cartes, ou jouer avec celles-ci.') : i18n('🤖 {name} réfléchit…', {name: name(S.turn)});
            if (S.phase === 'answer') return mine ? i18n('{name} propose d’échanger des cartes : acceptes-tu ?', {name: name(S.nd)}) : i18n('🤖 {name} réfléchit…', {name: name(S.turn)});
            if (S.phase === 'contract') return mine ? i18n('À toi de choisir le contrat de cette donne.') : i18n('🤖 {name} choisit le contrat…', {name: name(S.turn)});
            if (S.phase === 'domino') return mine ? i18n('À toi : pose une carte (un Valet, ou juste au-dessus ou au-dessous), sinon passe.') : i18n('🤖 {name} joue…', {name: name(S.turn)});
            return '';
        }
        function centerHtml() {
            const S = st(), top = trumpHtml() + talonHtml(), say = sayText();
            if (S.phase === 'contract') return top + `<p class="cx-say">${esc(say)}</p>` + contractHtml();
            if (S.phase === 'domino') return top + domHtml() + `<p class="cx-say">${esc(say)}</p>`;
            if (['ecart', 'propose', 'answer'].includes(S.phase)) return top + `<p class="cx-say">${esc(say)}</p>`;
            if (S.phase === 'end' && K === 'barbu' && S.contract === 'domino') return top + domHtml();
            if (pause?.trick) return top + declHtml() + trickHtml(pause.trick.cards, pause.trick.winner) + `<p class="cx-say">${esc(i18n('{name} ramasse', {name: name(pause.trick.winner)}))}${pause.look ? ` — ${esc(i18n('le dernier pli'))}` : ''}</p>`;
            if ((S.phase === 'end' || S.over) && S.lastTrick) return top + declHtml() + trickHtml(S.lastTrick.cards, S.lastTrick.winner) + `<p class="cx-say">${esc(i18n('Le dernier pli, pour {name}.', {name: name(S.lastTrick.winner)}))}</p>`;
            return top + declHtml() + trickHtml(S.trick, -1) + (S.trick.length ? '' : `<p class="cx-say">${esc(S.turn === me ? i18n('À toi d’entamer.') : i18n('{name} entame.', {name: name(S.turn)}))}</p>`);
        }

        function handHtml() {
            const S = st(), h = S.hands[me] || [], mine = myTurn();
            if (S.phase === 'ecart') { const hs = hintA?.cards ? new Set(hintA.cards) : null; return h.map(x => cardBtn(x, `${sel.includes(x.i) ? ' is-sel' : ''}${hs?.has(x.i) ? ' is-hint' : ''}`)).join(''); }
            const ok = new Set(legal().filter(a => a.t === 'play').map(a => a.c)), T = S.trump;
            return h.map(x => cardBtn(x, `${mine && (S.phase === 'play' || S.phase === 'domino') && !ok.has(x.i) ? ' is-off' : ''}${hintA?.c === x.i ? ' is-hint' : ''}${T >= 0 && x.s === T && K !== 'piquet' ? ' cx3-atout' : ''}`)).join('');
        }
        function actionsHtml() {
            const S = st(), b = (a, text, extra = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" data-cx-act="${a}" ${extra}>${text}</button>`;
            if (S.over) return '';
            if (S.phase === 'end') return b('next', esc(i18n('▶ Donne suivante')), 'data-shortcut="Entrée"', '');
            if (!myTurn()) return '';
            if (S.phase === 'ecart') { const [lo, hi] = range(), n = sel.length; return b('ecart', esc(n ? i18n('Écarter {what}', {what: api.plural(n, 'carte')}) : i18n('Garder ma main')), n >= lo && n <= hi ? '' : 'disabled', '') + (n ? b('clear', esc(i18n('Tout désélectionner'))) : ''); }
            if (S.phase === 'propose') return b('propose', esc(i18n('Je propose un échange')), S.talon.length >= 2 ? '' : 'disabled', hintA?.t === 'propose' ? 'is-hint' : '') + b('jouer', esc(i18n('Je joue')), '', hintA?.t === 'jouer' ? 'is-hint' : 'secondary');
            if (S.phase === 'answer') return b('accept', esc(i18n('J’accepte')), '', hintA?.t === 'accept' ? 'is-hint' : '') + b('refuse', esc(i18n('Je refuse')), '', hintA?.t === 'refuse' ? 'is-hint' : 'secondary');
            if (S.phase === 'domino' && legal()[0]?.t === 'pass') return b('pass', esc(i18n('Je passe')), '', '');
            return '';
        }
        function scoreHtml() {
            const S = st(), cur = K === 'piquet' && S.sc && (S.phase === 'play' || S.phase === 'end') ? S.sc : null;
            const rows = S.total.map((v, p) => `<tr><th>${label(p)}</th><td>${v}</td>${cur ? `<td class="muted">+${cur[p]}</td>` : S.lastScore ? `<td class="muted">${S.lastScore[p] > 0 ? '+' : ''}${S.lastScore[p]}</td>` : ''}</tr>`).join('');
            const info = K === 'ecarte' ? i18n('Donne {n}. Partie en {target} points.', {n: String(S.manche), target: String(E.goal(S))}) : i18n('Donne {n} sur {total}.', {n: String(S.manche), total: String(E.deals(S))});
            const extra = K === 'barbu' && E.len(S) === 'complet' ? `<p class="muted jf-small">${esc(i18n('Tes contrats qui restent : {list}', {list: E.remaining(S, me).map(k => E.cname(k, -1)).join(', ') || '—'}))}</p>` : '';
            return `<table class="cx-score">${rows}</table><p class="muted jf-small">${esc(info)}</p>${extra}`;
        }
        const iWon = () => st().winner === me;
        function statusText() {
            const S = st();
            if (paused()) return esc(i18n('⏸ En pause'));
            if (S.over) return esc(iWon() ? i18n('🏆 Tu gagnes la partie !') : i18n('{name} gagne la partie.', {name: name(S.winner)}));
            if (S.phase === 'end') return esc(i18n('Fin de la donne'));
            if (msg) return esc(msg);
            if (myTurn()) return esc(S.phase === 'ecart' ? i18n('À toi d’écarter') : S.phase === 'contract' ? i18n('À toi de choisir le contrat') : S.phase === 'propose' || S.phase === 'answer' ? i18n('À toi de décider') : i18n('À toi de jouer'));
            return esc(pause?.trick ? i18n('{name} ramasse le pli', {name: name(pause.trick.winner)}) : i18n('🤖 {name} réfléchit…', {name: name(S.turn)}));
        }
        function endHtml() {
            const S = st(), d = S.detail; if (!d) return '';
            const line = t => `<p class="jf-small">${t}</p>`;
            if (K === 'piquet') return `<div class="cx-end">${line(esc(i18n('Levées : {a} / {b}', {a: String(d.tricks[0]), b: String(d.tricks[1])})))}${line(esc(i18n('Annonces : {a} / {b}', {a: String(d.decl[0]), b: String(d.decl[1])})) + (d.repique.some(Boolean) ? ` · ${esc(i18n('repic'))}` : '') + (d.pique ? ` · ${esc(i18n('pic'))}` : ''))}${line(`<b>${esc(i18n('Cette donne : {a} / {b}', {a: String(S.lastScore[0]), b: String(S.lastScore[1])}))}</b>`)}${S.final ? line(`<b>${esc(S.final.rubicon ? i18n('{name} gagne ; l’autre n’a pas 100 points (rubicon) : {n} points.', {name: name(S.final.win), n: String(S.final.pts)}) : i18n('{name} gagne : {n} points.', {name: name(S.final.win), n: String(S.final.pts)}))}</b>`) : ''}</div>`;
            if (K === 'ecarte') return `<div class="cx-end">${line(esc(i18n('Levées : {a} / {b}', {a: String(d.tricks[0]), b: String(d.tricks[1])})))}${line(`<b>${esc(d.vole ? i18n('La vole pour {name} : 2 points.', {name: name(d.w)}) : i18n('{name} marque {n}.', {name: name(d.w), n: api.plural(d.pts, 'point')}))}</b>`)}</div>`;
            return `<div class="cx-end">${line(`<b>${esc(E.cname(d.contract, d.trump))}</b>`)}${line(esc(d.pts.map((v, p) => `${name(p)} ${v > 0 ? '+' : ''}${v}`).join(' · ')))}</div>`;
        }
        function barPlayers() {
            const S = st();
            return Array.from({length: S.n}, (_, p) => ({name: name(p), color: g.colors?.[p] || '#000', ai: p === me ? '' : S.levels?.[p] || S.level, score: S.total[p], on: !S.over && S.phase !== 'end' && S.turn === p, out: false}));
        }
        function render() {
            const S = st(), W = host.clientWidth || 900, wide = W >= 900, tableW = wide ? W - 340 : W - 16;
            const handN = Math.max(1, (S.hands[me] || []).length);
            cw = Math.max(34, Math.min(78, Math.floor(Math.min(tableW / 7.5, 80))));
            const ov = Math.min(6, Math.floor((tableW - 20 - handN * cw) / Math.max(1, handN - 1)));
            const hide = paused() ? ' jp-hide' : '';
            const opps = Array.from({length: S.n}, (_, p) => p).filter(p => p !== me);
            host.innerHTML = `${sh ? sh.bar(barPlayers()) : ''}<div class="goose-game-layout jfp cx cx2 cx3 cx4 cx4-${esc(K)}${wide ? '' : ' is-stacked'}" data-back="${esc(J().cardBack.key(c))}" style="--cw:${cw}px;--ch:${Math.round(cw * 1.4)}px;--ov:${ov}px">
                <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="cx-board cx2-board${hide}" role="application" aria-label="${esc(i18n('La table : {name}', {name: def.name}))}">
                  <div class="cx-table cx-n${S.n}">${opps.map(seatHtml).join('')}<div class="cx-center cx4-center" aria-live="polite">${centerHtml()}</div></div>
                  <div class="cx-me">${seatHtml(me)}<div class="cx-hand" role="group" aria-label="${esc(i18n('Ta main'))}">${handHtml()}</div>${wide ? '' : `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>`}</div>
                </div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${statusText()}</p>
                  ${lastMsg && S.over ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${wide ? `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>` : ''}
                  ${S.phase === 'end' || S.over ? endHtml() : ''}
                  <div class="cx-scorebox">${scoreHtml()}</div>
                  ${S.over ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec les mêmes réglages.'))}</p>` : ''}
                  ${PL?.records ? PL.records.html('cartes', K, def.name) : ''}
                  <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-8).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                  <p class="muted jf-small">${esc(i18n('Clic ou toucher : une carte de ta main. Clavier : ← → puis Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p>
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
            if (S.lastTrick && S.tricks !== prevTricks && S.phase === 'play') { pause = {trick: S.lastTrick}; clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, delay() * 1.8 + 300); }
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
            g.status = S.over ? (iWon() ? '🏆 Gagné' : 'Perdu') : i18n('Donne {n}', {n: String(S.manche)});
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
            S.winner = S.total.map((v, p) => [v, p]).filter(x => x[1] !== me).sort((a, b) => b[0] - a[0])[0]?.[1] ?? 1;
            S.log.push(i18n('{name} abandonne la partie.', {name: name(me)})); clearTimeout(botT); save(); draw();
        }
        function giveHint() {
            if (!myTurn() || (c.hints && g.hintsLeft <= 0)) return;
            const a = CC.hint(st()); hintA = a; if (!a) { msg = i18n('Aucun conseil pour l’instant.'); return draw(); }
            if (c.hints) g.hintsLeft--;
            const cn = i => cname(findCard(i) || {r: 1, s: 0});
            if (a.t === 'play') msg = i18n('💡 Conseil : joue {card}.', {card: cn(a.c)});
            else if (a.t === 'discard') { sel = a.cards.slice(); msg = a.cards.length ? i18n('💡 Conseil : écarte les cartes marquées.') : i18n('💡 Conseil : garde ta main.'); }
            else if (a.t === 'propose') msg = i18n('💡 Conseil : propose un échange.');
            else if (a.t === 'jouer') msg = i18n('💡 Conseil : joue avec ces cartes.');
            else if (a.t === 'accept') msg = i18n('💡 Conseil : accepte l’échange.');
            else if (a.t === 'refuse') msg = i18n('💡 Conseil : refuse l’échange.');
            else if (a.t === 'pass') msg = i18n('💡 Conseil : passe.');
            else if (a.t === 'contract') msg = i18n('💡 Conseil : choisis « {what} ».', {what: E.cname(a.c, a.s ?? -1)});
            api.save(); draw();
        }
        function clickCard(i) {
            if (!myTurn()) return;
            const S = st();
            if (S.phase === 'ecart') { const hi = range()[1]; if (sel.includes(i)) sel = sel.filter(x => x !== i); else if (sel.length < hi) sel = [...sel, i]; else return fail(i18n('Écarte au plus {n} cartes.', {n: String(hi)})); hintA = null; msg = ''; return draw(); }
            if (S.phase === 'play' || S.phase === 'domino') {
                const L = CC.legal(S).find(a => a.t === 'play' && a.c === i);
                return L ? human(L) : fail(CC.play(JSON.parse(JSON.stringify(S)), {t: 'play', c: i}).msg);
            }
            if (S.phase === 'contract') return fail(i18n('Choisis d’abord le contrat de cette donne.'));
            return fail(S.phase === 'answer' ? i18n('Accepte ou refuse l’échange.') : i18n('Propose un échange, ou joue avec ces cartes.'));
        }
        function act(x, el) {
            const S = st();
            if (x === 'next') { if (CC.next(S)) { hist.length = 0; msg = ''; sel = []; g.hintsLeft = c.hints ?? 5; save(); pump(); } return; }
            if (x === 'clear') { sel = []; hintA = null; return draw(); }
            if (x === 'ecart') return human({t: 'discard', cards: sel.slice()});
            if (['propose', 'jouer', 'accept', 'refuse', 'pass'].includes(x)) return human({t: x});
            if (x === 'contract' && el) return human({t: 'contract', c: el.dataset.cx4K, s: Number(el.dataset.s)});
        }
        function onKey(e) {
            if (e.key === 'Escape' && (msg || hintA || sel.length)) { msg = ''; hintA = null; sel = []; draw(); return true; }
            if (e.key === 'Enter' && st().phase === 'end' && !e.target.closest?.('button, a')) { e.preventDefault(); act('next'); return true; }
            return false;
        }
        const focusHand = () => { const f = document.activeElement; if (f && f !== document.body && !host.contains(f)) return; if (f && host.contains(f) && f.matches('[data-c], [data-cx4-k], [data-cx-act], [data-jp-undo], [data-jp-hint], [data-jp-pause], [data-jp-rules], [data-jp-more]')) return; (host.querySelector('[data-cx4-k]') || host.querySelector('.cx-hand button[data-c]:not(.is-off)') || host.querySelector('.cxj-acts button:not([disabled])'))?.focus({preventScroll: true}); };

        let ctl = null;
        function bind() {
            ctl?.abort(); ctl = new AbortController();
            const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)};
            const board = host.querySelector('.cx4'); if (!board) return;
            board.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !board.contains(b) || b.disabled) return;
                if (b.dataset.c != null && b.closest('.cx-hand')) return clickCard(Number(b.dataset.c));
                if (b.dataset.cx4K) return act('contract', b);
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
            const f = document.activeElement, key = f && host.contains(f) ? (f.dataset.c != null ? `[data-c="${f.dataset.c}"]` : f.dataset.cx4K ? `[data-cx4-k="${f.dataset.cx4K}"][data-s="${f.dataset.s}"]` : f.dataset.cxAct ? `[data-cx-act="${f.dataset.cxAct}"]` : null) : null;
            render(); if (key) (host.querySelector(key) || host.querySelector('.cx-hand button[data-c]'))?.focus({preventScroll: true});
        };
        let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
        api.sub(`${def.icon} ${def.name} · ${api.plural(st().n, 'joueur')}${g.faces ? ` · ${i18n('figures aux portraits des ancêtres')}` : ''}`);
        api.onCleanup(() => { clearTimeout(botT); sh?.settle(); sh?.stop(); api.save(); });
        pump();
    }
})();
