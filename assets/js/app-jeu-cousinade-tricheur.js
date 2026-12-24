/* LCNDA — 🤥 Le tricheur : la table. Les règles sont dans app-jeu-cousinade-tricheur-moteur.js (LCNDA_CARTES, sans écran, testées dans Node).
 * Deux portes, une seule table :
 *  - dans « 🂡 Jeux de cartes à plusieurs » (app-jeu-cartes.js : même préparation, mêmes dos de cartes, portraits des figures) :
 *    app-jeu-cartes.js lui passe la main (def.ui.table) ;
 *  - « 🤥 Le tricheur » dans la liste Jeu (inscrit ici, LCNDA_JEUX_FAMILLE.register) : de 3 à 6 joueurs, chacun « une personne » ou
 *    l'ordinateur facile, moyen ou difficile.
 * Plusieurs personnes sur le même écran : la main est cachée tant que celui dont c'est le tour n'a pas montré ses cartes (écran de
 * passage) ; « Menteur ! » se crie sans regarder ses cartes : un bouton par personne, pendant que l'ordinateur réfléchit aussi.
 * L'ordinateur bluffe (une carte de plus glissée dans le paquet, une fausse valeur quand il n'a pas la bonne) et doute (il compte
 * les cartes de cette valeur qu'il a en main, se méfie des dernières cartes, craint de ramasser un gros tas).
 */
(() => {
    'use strict';
    const C = () => window.LCNDA_CARTES, J = () => window.LCNDA_JEUX_FAMILLE, Pl = () => window.LCNDA_JEUX_PLATEAU, P = () => window.LCNDA_PATIENCES;
    if (!C() || !J() || !C().get('tricheur')) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const SUIT = ['♥', '♦', '♠', '♣'], RANK = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
    const DELAY = {lent: 1100, normal: 650, rapide: 220};
    const escH = v => String(v ?? '').replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
    const rn = r => i18n(C().RANK_NAME[r], {ctx: 'carte'});
    const pick = (v, list, d) => (list.includes(v) ? v : list.includes(Number(v)) ? Number(v) : d);
    const radio = (name, v, cur, title, pc) => `<label><input type="radio" name="ctr-${name}" value="${escH(v)}" ${String(v) === String(cur) ? 'checked' : ''}><span><b>${escH(i18n(title))}</b><small class="jcz-pc">${escH(i18n(pc))}</small></span></label>`;
    const ORDERS = [['suite', 'Dans l’ordre : As, 2, 3… Roi', '✓ les règles classiques, on sait toujours quoi annoncer · ✗ on doit souvent mentir'], ['libre', 'Libre : le premier d’un tas choisit la valeur', '✓ plus de stratégie · ✗ un peu plus long à comprendre']];
    const MANCHES = [[1, 'Une manche', '✓ partie rapide · ✗ —'], [3, 'Deux manches gagnées sur trois', '✓ une vraie revanche · ✗ plus long']];
    const optsHtml = c => `<h4 class="jcz-h">${escH(i18n('L’annonce'))}</h4><div class="jcz-radios" role="radiogroup" aria-label="${escH(i18n('L’annonce'))}">${ORDERS.map(([v, t, pc]) => radio('order', v, c.trOrder || 'suite', t, pc)).join('')}</div>
        <h4 class="jcz-h">${escH(i18n('La partie'))}</h4><div class="jcz-radios" role="radiogroup" aria-label="${escH(i18n('La partie'))}">${MANCHES.map(([v, t, pc]) => radio('manches', v, c.trManches || 1, t, pc)).join('')}</div>`;
    const onOpt = (t, c) => { if (t.name === 'ctr-order') { c.trOrder = t.value; return true; } if (t.name === 'ctr-manches') { c.trManches = Number(t.value); return true; } return false; };
    const clean = c => ({trOrder: pick(c.trOrder, ['suite', 'libre'], 'suite'), trManches: pick(c.trManches, [1, 3], 1)});
    const note = () => i18n('{game} : de 3 à 6 joueurs. Des personnes (chacune montre ses cartes à son tour) et l’ordinateur.', {game: C().get('tricheur').name});

    C().get('tricheur').ui = {clean, optsHtml: c => optsHtml(c), onOpt, note, opts: c => ({order: c.trOrder || 'suite', manches: c.trManches || 1}), table};

    /* ═════ 🤥 Le tricheur dans la liste Jeu ═════ */
    const CB = () => J().cardBack;
    const SPEEDS = [['lent', 'Lent'], ['normal', 'Normal'], ['rapide', 'Rapide']];
    const cleanAi = v => (Pl()?.cleanAi ? Pl().cleanAi(v) : (['facile', 'moyen', 'difficile'].includes(v) ? v : ''));
    J().register({
        key: 'tricheur', short: 'Le tricheur', icon: '🤥', label: '🤥 Le tricheur', title: 'Le tricheur', eyebrow: 'JEU DE CARTES',
        desc: 'On pose ses cartes faces cachées en annonçant leur valeur ; on peut mentir. « Menteur ! » si on doute : le menteur, ou celui qui s’est trompé, ramasse le tas. Le premier sans carte gagne.',
        rulesHint: 'De 3 à 6 joueurs : des personnes (on se passe l’écran) et l’ordinateur. Clic sur les cartes à poser (← → et Espace au clavier), puis « Poser ».',
        namePh: 'Ex : Le tricheur de la cousinade', fieldsTitle: 'Le jeu',
        scope: false, players: {min: 3, max: 6, def: 4},
        playerExtra: i => ({ai: i ? 'moyen' : ''}),
        playerFields: p => (Pl()?.levelSelect ? Pl().levelSelect(p) : ''),
        defaults: () => ({trOrder: 'suite', trManches: 1, speed: 'normal', back: 'bleu'}),
        clean(c) { c.players.forEach(p => { p.ai = cleanAi(p.ai); }); return {...c, ...clean(c), ...CB().clean(c), speed: SPEEDS.some(x => x[0] === c.speed) ? c.speed : 'normal'}; },
        ready: [{k: 'classique', name: 'Le tricheur classique', hint: 'à 4, dans l’ordre As, 2, 3…', cfg: {trOrder: 'suite', trManches: 1}}, {k: 'libre', name: 'Valeur libre', hint: 'le premier d’un tas choisit', cfg: {trOrder: 'libre'}}],
        fieldsHtml: (c, h) => `<div class="jcz-setup">${optsHtml(c)}<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Vitesse de l’ordinateur'))}</span>${h.seg('speed', SPEEDS.map(([k, l]) => [k, h.esc(i18n(l))]), c.speed)}</div>${CB().fieldHtml(c)}</div>`,
        bindFields: (form, c, save) => CB().bind(form, c, save),
        onSeg(name, v, c) { if (name === 'speed') c.speed = v; },
        onChange(t, c) { if (t.name === 'pai') { c.players[Number(t.closest('[data-i]').dataset.i)].ai = cleanAi(t.value); return; } onOpt(t, c); },
        start(c, src, prev) {
            const humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
            if (!humans.length) return {error: i18n('Il faut une personne à la table (sinon l’ordinateur joue tout seul).')};
            const order = [humans[0], ...c.players.map((p, i) => i).filter(i => i !== humans[0])];
            const seed = `${c.seed}${prev ? 'r' + ((prev.round || 1) + 1) : ''}`;
            const st = C().create('tricheur', {n: order.length, levels: order.map(i => c.players[i].ai || 'moyen'), seed, names: order.map(i => c.players[i].name), opts: {order: c.trOrder, manches: c.trManches}});
            return {st, faces: null, humans: order.map(i => !c.players[i].ai), colors: order.map(i => c.players[i].color), ms: 0, round: (prev?.round || 0) + 1, hintsLeft: 3, finished: false, recorded: false, status: C().get('tricheur').name};
        },
        mount(host, g, api) { CB().apply(host, g.cfg); g.cfg.hints = g.cfg.hints ?? 3; return table(host, g, api, {rulesHtml: () => `<ol class="cx-rules-list">${C().get('tricheur').rules.map(r => `<li>${api.esc(i18n(r))}</li>`).join('')}</ol>`}); },
    });

    /* ═════ La table ═════ */
    function table(host, g, api, kit) {
        const {esc} = api, c = g.cfg, CC = C(), def = CC.get('tricheur'), E = def.E, PL = Pl();
        const st = () => g.st;
        const humans = Array.isArray(g.humans) && g.humans.length === st().n ? g.humans : st().hands.map((_, p) => p === 0);
        const isHuman = p => !!humans[p], nH = humans.filter(Boolean).length, many = nH > 1, solo = humans.indexOf(true);
        const hist = [];
        let botT = 0, msg = '', lastMsg = '', sel = new Set(), hintA = null, pause = null, cw = 60, claimRank = 1;
        const delay = () => (PL?.calm?.() ? 140 : DELAY[c.speed] || 650);
        const name = p => st().names[p] || i18n('Joueur {n}', {n: String(p + 1)});
        const label = p => (isHuman(p) ? esc(name(p)) : `🤖 ${esc(name(p))}`);
        const over = () => !!st().over;
        const fmt = ms => (PL?.fmt ? PL.fmt(ms) : `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`);
        if (g.hintsLeft == null) g.hintsLeft = c.hints ?? 3;
        /** qui regarde l'écran : la personne seule ; à plusieurs, celle dont c'est le tour, une fois ses cartes montrées */
        const viewer = () => (many ? (st().phase === 'play' && g.seen === st().turn ? st().turn : -1) : solo);
        const covered = () => many && !over() && st().phase === 'play' && isHuman(st().turn) && g.seen !== st().turn;
        const sh = PL?.shell ? PL.shell(host, g, api, {
            game: 'cartes', title: def.name, rulesHtml: kit.rulesHtml,
            canUndo: () => !many && hist.length > 0, hints: () => (many ? null : g.hintsLeft),
            onUndo: undo, onHint: giveHint,
            onPause: on => { clearTimeout(botT); api.save(); on ? draw() : pump(); },
            keys: onKey,
            menu: () => [over() ? null : {icon: '🏳', label: i18n('Abandonner la partie'), danger: true, run: resign}].filter(Boolean),
        }) : null;
        const paused = () => !!sh?.paused;

        /* ── les cartes (le dessin des patiences ; les figures avec un portrait, si la partie en a) ── */
        const face = card => {
            const rk = RANK[card.r], p = card.r >= 11 && g.faces ? g.faces[`${card.r}-${card.s}`] : null;
            const mid = p ? `<span class="cx-por">${api.avatar ? api.avatar(p, 48) : ''}<small>${esc(p.first || p.name || '')}</small></span>` : card.r >= 11 ? `<b>${rk}</b>` : SUIT[card.s];
            return `<span class="pc-c">${rk}<i>${SUIT[card.s]}</i></span><span class="pc-mid">${mid}</span><span class="pc-c pc-c2">${rk}<i>${SUIT[card.s]}</i></span>`;
        };
        const cname = card => CC.cardName(card);
        const red = card => card.s < 2;
        const cardBtn = (card, extra = '') => `<button type="button" class="pc-card cxj-card${red(card) ? ' is-red' : ''}${extra}" data-c="${card.i}" aria-pressed="${sel.has(card.i)}" aria-label="${esc(cname(card))}">${face(card)}</button>`;
        const cardView = card => `<span class="pc-card cxj-card${red(card) ? ' is-red' : ''}" role="img" aria-label="${esc(cname(card))}">${face(card)}</span>`;
        const back = (lbl = i18n('Carte retournée')) => `<span class="pc-card cxj-card is-back" role="img" aria-label="${esc(lbl)}"></span>`;

        const myTurn = () => !over() && st().phase === 'play' && isHuman(st().turn) && st().turn === viewer() && !pause && !paused();
        const want = () => E.want(st());
        const doubters = () => (st().phase === 'doute' && st().last ? humans.map((h, p) => (h && p !== st().last.p ? p : -1)).filter(p => p >= 0) : []);

        function seatsHtml() {
            const S = st();
            return `<ul class="ctr-seats">${Array.from({length: S.n}, (_, p) => {
                const n = S.hands[p].length, on = !S.over && S.phase !== 'end' && (S.phase === 'play' ? S.turn === p : S.last?.p === p);
                return `<li class="ctr-seat${on ? ' is-turn' : ''}${S.out === p ? ' is-win' : ''}" data-seat="${p}"><span class="cx-name"><i class="cx-dot" style="--pc:${esc(g.colors?.[p] || '#000')}" aria-hidden="true"></i>${label(p)}</span>
                    <span class="ctr-n" aria-label="${esc(api.plural(n, 'carte'))}">${n ? `<span class="cx-mini" aria-hidden="true">${Array.from({length: Math.min(5, n)}, () => '<i></i>').join('')}</span>` : '🏁'} <b>${n}</b></span>${S.total[p] ? `<small>🏆 ${S.total[p]}</small>` : ''}</li>`;
            }).join('')}</ul>`;
        }
        function centerHtml() {
            const S = st(), L = S.last, rv = S.reveal;
            const pile = `<div class="ctr-pile" aria-label="${esc(i18n('Le tas : {n} cartes', {n: String(S.pile.length)}))}">${S.pile.length ? `${back(i18n('Le tas'))}<b class="ctr-count" aria-hidden="true">${S.pile.length}</b>` : '<span class="ctr-empty"></span>'}<small>${esc(i18n('le tas'))}</small></div>`;
            const w = want(), now = S.phase === 'play' ? `<p class="ctr-want">${w === null ? esc(i18n('Nouveau tas : {name} choisit la valeur.', {name: name(S.turn)})) : esc(i18n('À annoncer : {rank}', {rank: rn(w)}))}</p>` : '';
            let say = '';
            if (rv) say = `<div class="ctr-reveal ${rv.lied ? 'is-lie' : 'is-true'}" role="status"><p><b>${esc(i18n('{who} : « Menteur ! »', {who: name(rv.by)}))}</b></p><div class="ctr-shown">${rv.cards.map(cardView).join('')}</div>
                <p>${esc(rv.lied ? i18n('{name} mentait et ramasse le tas ({n} cartes).', {name: name(rv.author), n: String(rv.size)}) : i18n('{name} disait vrai : {who} ramasse le tas ({n} cartes).', {name: name(rv.author), who: name(rv.by), n: String(rv.size)}))}</p></div>`;
            if (S.phase === 'doute' && L) say = `<div class="ctr-claim" role="status"><p class="jf-big">🗣 ${esc(i18n('{name} pose {claim}.', {name: name(L.p), claim: E.claimText(L.n, L.rank)}))}</p>${doubtHtml()}</div>`;
            return `<div class="ctr-center">${pile}<div class="ctr-say" aria-live="polite">${say}${now}</div></div>`;
        }
        function doubtHtml() {
            const list = doubters(); if (!list.length || pause || paused()) return `<p class="muted">${esc(i18n('🤖 Les autres réfléchissent…'))}</p>`;
            return `<div class="ctr-doubt" role="group" aria-label="${esc(i18n('Crier « Menteur ! »'))}">${list.map(p => `<button type="button" class="button ctr-liar" data-ctr-liar="${p}">🤥 ${esc(list.length > 1 || many ? i18n('{name} : « Menteur ! »', {name: name(p)}) : i18n('« Menteur ! »'))}</button>`).join('')}
                <button type="button" class="button secondary" data-ctr-act="trust">${esc(i18n('✓ On le croit'))}</button></div>`;
        }
        function handHtml() {
            const S = st(), v = viewer();
            if (v < 0) { const p = S.phase === 'play' ? S.turn : solo; return isHuman(p) && many ? `${(S.hands[p] || []).slice(0, 12).map(() => back()).join('')}` : ''; }
            const h = S.hands[v] || [], mine = myTurn();
            return h.map(x => cardBtn(x, `${sel.has(x.i) ? ' is-sel' : ''}${hintA?.cards?.includes(x.i) ? ' is-hint' : ''}${mine ? '' : ' is-off'}`)).join('');
        }
        function actionsHtml() {
            const S = st(), b = (a, text, extra = '', cls = 'secondary') => `<button type="button" class="button small ${cls}" data-ctr-act="${a}" ${extra}>${text}</button>`;
            if (S.over) return '';
            if (S.phase === 'end') return b('next', esc(i18n('▶ Manche suivante')), '', '');
            if (covered()) return b('look', esc(i18n('👀 Montrer les cartes de {name}', {name: name(S.turn)})), '', '');
            if (!myTurn()) return '';
            const w = want(), n = sel.size;
            const rankSel = w === null ? `<label class="ctr-rank">${esc(i18n('J’annonce'))} <select data-ctr-rank>${Array.from({length: 13}, (_, k) => k + 1).map(r => `<option value="${r}" ${r === claimRank ? 'selected' : ''}>${esc(rn(r))}</option>`).join('')}</select></label>` : '';
            return rankSel + b('play', esc(n ? i18n('Poser : « {claim} »', {claim: E.claimText(n, w ?? claimRank)}) : i18n('Choisis 1 à 4 cartes')), n ? 'data-shortcut="Entrée"' : 'disabled', '');
        }
        function statusText() {
            const S = st();
            if (paused()) return esc(i18n('⏸ En pause'));
            if (S.over) return esc(!many && S.winner === solo ? i18n('🏆 Tu gagnes la partie !') : i18n('{name} gagne la partie.', {name: name(S.winner)}));
            if (S.phase === 'end') return esc(i18n('{name} gagne la manche.', {name: name(S.out)}));
            if (msg) return esc(msg);
            if (S.phase === 'doute') return esc(doubters().length ? i18n('Quelqu’un crie « Menteur ! » ?') : i18n('🤖 On réfléchit…'));
            if (covered()) return esc(i18n('Au tour de {name} : passe-lui l’écran.', {name: name(S.turn)}));
            if (myTurn()) return esc(many ? i18n('À {name} de jouer', {name: name(S.turn)}) : i18n('À toi de jouer'));
            return esc(i18n('🤖 {name} réfléchit…', {name: name(S.turn)}));
        }
        function barPlayers() {
            const S = st();
            return Array.from({length: S.n}, (_, p) => ({name: name(p), color: g.colors?.[p] || '#000', ai: isHuman(p) ? '' : S.levels?.[p] || S.level, score: S.hands[p].length, on: !S.over && S.phase === 'play' && S.turn === p, out: false}));
        }
        function render() {
            const S = st(), W = host.clientWidth || 900, wide = W >= 900, tableW = wide ? W - 340 : W - 16;
            const v = viewer(), handN = Math.max(1, (S.hands[v] || []).length);
            cw = Math.max(34, Math.min(70, Math.floor(Math.min(tableW / 7.5, 74))));
            const ov = Math.min(8, Math.floor((tableW - 20 - handN * cw) / Math.max(1, handN - 1)));
            host.innerHTML = `${sh ? sh.bar(barPlayers()) : ''}<div class="goose-game-layout jfp cx ctr${wide ? '' : ' is-stacked'}" data-back="${esc(J().cardBack.key(c))}" style="--cw:${cw}px;--ch:${Math.round(cw * 1.4)}px;--ov:${ov}px">
                <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="cx-board ctr-board${paused() ? ' jp-hide' : ''}" role="application" aria-label="${esc(i18n('La table : {name}', {name: def.name}))}">
                  ${seatsHtml()}${centerHtml()}
                  <div class="cx-me ctr-me">${v >= 0 ? `<p class="cx-name">${label(v)}</p>` : ''}<div class="cx-hand${covered() ? ' cx5-covered' : ''}" role="group" aria-label="${esc(i18n('Ta main'))}">${handHtml()}</div>${wide ? '' : `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>`}</div>
                </div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${statusText()}</p>
                  ${lastMsg && S.over ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${wide ? `<div class="jfp-tools cxj-acts">${actionsHtml()}</div>` : ''}
                  <table class="cx-score">${Array.from({length: S.n}, (_, p) => `<tr><th>${label(p)}</th><td>${esc(api.plural(S.hands[p].length, 'carte'))}</td><td class="muted">${S.total[p] ? '🏆 ' + S.total[p] : ''}</td></tr>`).join('')}</table>
                  <p class="muted jf-small">${esc(i18n('Manche {n}.', {n: String(S.manche)}))} ${esc(E.goal(S) > 1 ? i18n('Deux manches gagnées pour gagner la partie.') : i18n('Partie en une manche.'))}</p>
                  ${S.over ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec les mêmes réglages.'))}</p>` : ''}
                  ${PL?.records && !many ? PL.records.html('cartes', 'tricheur', def.name) : ''}
                  <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-10).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                  <p class="muted jf-small">${esc(i18n('Clic ou toucher : choisis les cartes à poser, puis « Poser ». Clavier : ← → , Espace pour choisir, Entrée pour poser. Échap pause.'))}</p>
                </aside></div>`;
            sh?.bind(); bind();
        }

        /* ── jouer ── */
        const fail = m => { msg = '⛔ ' + (m || i18n('Ce coup n’est pas permis.')); draw(); };
        const snap = () => JSON.stringify({st: g.st, seen: g.seen});
        function apply(a, byHuman) {
            const before = snap();
            const r = CC.play(st(), a);
            if (!r.ok) { if (byHuman) fail(r.msg); else console.warn('Coup de l’ordinateur refusé', a, r); return false; }
            if (byHuman) { hist.push(before); if (hist.length > 200) hist.shift(); }
            hintA = null; msg = '';
            if (a.t === 'play') { sel = new Set(); if (many) g.seen = -1; }
            if (a.t === 'liar') { pause = {reveal: true}; clearTimeout(botT); botT = setTimeout(() => { pause = null; pump(); }, delay() * 2.6 + 600); }
            save(); if (!pause) pump(); else draw();
            return true;
        }
        function save() {
            const S = st();
            if (S.over && !g.recorded) {
                g.recorded = true; g.finished = true; sh?.settle();
                if (!many) { const won = S.winner === solo, r = PL?.records?.add('cartes', 'tricheur', won ? 'w' : 'l', won ? {v: Math.round(g.ms / 1000), label: i18n('gagné en {time}', {time: fmt(g.ms)}), low: true} : null); if (r?.newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.toast?.(!many && S.winner === solo ? i18n('🏆 {name} : tu gagnes !', {name: def.name}) : i18n('{name} : partie finie.', {name: def.name})); api.sidebar();
            }
            g.status = S.over ? (many || S.winner !== solo ? i18n('{name} gagne la partie.', {name: name(S.winner)}) : '🏆 Gagné') : i18n('Manche {n}', {n: String(S.manche)});
            api.save();
        }
        const doubtRng = () => P().rng(`${st().seed}:${st().manche}:d${st().played}`);
        function pump() {
            clearTimeout(botT); draw();
            const S = st(); if (S.over || S.phase === 'end' || pause || paused()) return;
            if (S.phase === 'doute') {
                const mask = humans.map(Boolean), bd = E.aiDoubter(S, doubtRng(), mask), hum = doubters().length;
                if (bd >= 0) { botT = setTimeout(() => { if (host.isConnected && !paused() && st().phase === 'doute') apply({t: 'liar', p: bd}); }, delay() * (hum ? 2.2 : 1.3)); return; }
                if (!hum) botT = setTimeout(() => { if (host.isConnected && !paused() && st().phase === 'doute') apply({t: 'pass'}); }, delay() * 1.2);
                return;
            }
            if (isHuman(S.turn)) return focusHand();
            botT = setTimeout(() => {
                if (!host.isConnected || paused()) return;
                const a = CC.ai(st()); if (a) apply(a);
            }, delay());
        }
        function trust() { // les personnes croient l'annonce ; un ordinateur qui doutait crie quand même
            const S = st(); if (S.phase !== 'doute') return;
            clearTimeout(botT);
            const bd = E.aiDoubter(S, doubtRng(), humans.map(Boolean));
            apply(bd >= 0 ? {t: 'liar', p: bd} : {t: 'pass'});
        }
        function undo() {
            const s = hist.pop(); if (!s) return;
            clearTimeout(botT); const x = JSON.parse(s); g.st = x.st; g.seen = x.seen; pause = null; hintA = null; msg = ''; sel = new Set();
            g.recorded = false; g.finished = false; api.save(); pump();
        }
        function resign() {
            const S = st(); if (S.over) return;
            const me = many ? (S.phase === 'play' ? S.turn : solo) : solo;
            S.over = true; S.phase = 'over'; S.winner = (me + 1) % S.n;
            S.log.push(i18n('{name} abandonne la partie.', {name: name(me)})); clearTimeout(botT); save(); draw();
        }
        function giveHint() {
            if (!myTurn() || g.hintsLeft <= 0) return;
            const a = CC.hint(st()); if (!a) return;
            g.hintsLeft--; hintA = a; sel = new Set(a.cards || []); if (a.rank) claimRank = a.rank;
            const S = st(), w = want() ?? a.rank, honest = (a.cards || []).every(i => S.hands[S.turn].find(x => x.i === i)?.r === w);
            msg = honest ? i18n('💡 Conseil : pose ces cartes, c’est la vérité.') : i18n('💡 Conseil : mens avec ces cartes.');
            api.save(); draw();
        }
        function toggle(i) {
            if (!myTurn()) return;
            if (sel.has(i)) sel.delete(i); else { if (sel.size >= 4) return fail(i18n('4 cartes au plus.')); sel.add(i); }
            msg = ''; hintA = null; draw();
        }
        function act(x) {
            const S = st();
            if (x === 'next') { if (CC.next(S)) { hist.length = 0; msg = ''; g.seen = -1; save(); pump(); } return; }
            if (x === 'look') { g.seen = S.turn; msg = ''; api.save(); return draw(); }
            if (x === 'trust') return trust();
            if (x === 'play') { if (!myTurn() || !sel.size) return; const a = {t: 'play', cards: [...sel]}; if (want() === null) a.rank = claimRank; return apply(a, true); }
        }
        function onKey(e) {
            if (e.key === 'Escape' && (msg || sel.size)) { msg = ''; sel = new Set(); hintA = null; draw(); return true; }
            if (e.key === 'Enter' && !e.target.closest?.('button, a, select')) { if (st().phase === 'end') { e.preventDefault(); act('next'); return true; } if (myTurn() && sel.size) { e.preventDefault(); act('play'); return true; } }
            return false;
        }
        const focusHand = () => { const f = document.activeElement; if (f && f !== document.body && !host.contains(f)) return; if (f && host.contains(f) && f.matches('button, select')) return; (host.querySelector('.cx-hand button[data-c]') || host.querySelector('.cxj-acts button:not([disabled])'))?.focus({preventScroll: true}); };
        let ctl = null;
        function bind() {
            ctl?.abort(); ctl = new AbortController();
            const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)};
            const board = host.querySelector('.ctr'); if (!board) return;
            board.addEventListener('click', e => {
                const b = e.target.closest('button'); if (!b || !board.contains(b) || b.disabled) return;
                if (b.dataset.c != null && b.closest('.cx-hand')) return toggle(Number(b.dataset.c));
                if (b.dataset.ctrLiar != null) { clearTimeout(botT); return apply({t: 'liar', p: Number(b.dataset.ctrLiar)}, true); }
                if (b.dataset.ctrAct) return act(b.dataset.ctrAct);
            }, sig);
            board.addEventListener('change', e => { if (e.target.matches('[data-ctr-rank]')) { claimRank = Number(e.target.value) || 1; draw(); } }, sig);
            const z = host.querySelector('.cx-hand');
            if (z) z.addEventListener('keydown', e => {
                const list = [...z.querySelectorAll('button[data-c]')], i = list.indexOf(document.activeElement); if (i < 0) return;
                const d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key];
                if (d) { e.preventDefault(); list[(i + d + list.length) % list.length].focus(); }
                if (e.key === 'Home') { e.preventDefault(); list[0].focus(); } if (e.key === 'End') { e.preventDefault(); list[list.length - 1].focus(); }
            }, sig);
        }
        const draw = () => {
            const f = document.activeElement, key = f && host.contains(f) ? (f.dataset.c != null ? `[data-c="${f.dataset.c}"]` : f.dataset.ctrAct ? `[data-ctr-act="${f.dataset.ctrAct}"]` : f.dataset.ctrLiar ? `[data-ctr-liar="${f.dataset.ctrLiar}"]` : f.matches('[data-ctr-rank]') ? '[data-ctr-rank]' : null) : null;
            render(); if (key) (host.querySelector(key) || host.querySelector('.cx-hand button[data-c]'))?.focus({preventScroll: true});
        };
        let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
        api.sub(`${def.icon} ${def.name} · ${api.plural(st().n, 'joueur')}${many ? ` · ${i18n('{n} personnes sur le même écran', {n: String(nH)})}` : ''}`);
        api.onCleanup(() => { clearTimeout(botT); sh?.settle(); sh?.stop(); api.save(); });
        pump();
    }
})();
