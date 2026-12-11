/* LCNDA — ⚫ Reversi (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-reversi-moteur.js).
 * Plateau 8 × 8 ; à deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile). Pions noirs et blancs, ou, en
 * option, « côté paternel / côté maternel » aux couleurs des joueurs (avec le nom du père et de la mère de la personne de
 * départ quand ils sont connus). ↶ annule, 💡 conseil, revanche en changeant de côté.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, R = () => window.LCNDA_REVERSI, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = () => `<p>${i18n('Chacun son tour, on pose un pion de sa couleur sur une case vide, de façon à <b>encadrer</b> un ou plusieurs pions adverses en ligne droite (horizontale, verticale ou diagonale), entre le pion posé et un autre pion à soi.')}</p>
        <ul><li>${i18n('Tous les pions encadrés sont <b>retournés</b> et changent de camp (dans toutes les directions à la fois).')}</li>
        <li>${i18n('On doit jouer un coup qui retourne au moins un pion. Si c’est impossible, on <b>passe</b> son tour.')}</li>
        <li>${i18n('La partie finit quand plus personne ne peut jouer : celui qui a <b>le plus de pions</b> gagne.')}</li>
        <li>${i18n('Les coins ne peuvent plus jamais être retournés : ils valent cher. Les cases juste à côté d’un coin libre sont dangereuses.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une case marquée d’un point. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'reversi', short: 'Reversi', icon: '⚫', label: '⚫ Reversi', title: 'Reversi', eyebrow: 'REVERSI',
        desc: 'Encadre les pions de l’autre pour les retourner : à la fin, le plus de pions gagne. À deux ou contre l’ordinateur, en noir et blanc ou côté paternel contre côté maternel.',
        rulesHint: 'On doit encadrer au moins un pion adverse, sinon on passe. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La revanche de Noël', fieldsTitle: 'Le plateau',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({sides: 'nb', hints: 3, dots: true}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, sides: c.sides === 'famille' ? 'famille' : 'nb', hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, dots: c.dots !== false}; },
        ready: [{k: 'ordi', name: 'Contre l’ordinateur', hint: 'Noir et blanc, ordinateur moyen', cfg: {sides: 'nb'}}, {k: 'famille', name: 'Père contre mère', hint: 'Côté paternel contre côté maternel', cfg: {sides: 'famille'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les pions'))}</span>${h.seg('sides', [['nb', h.esc(i18n('⚫ Noirs et ⚪ blancs'))], ['famille', h.esc(i18n('👨 Côté paternel et 👩 côté maternel'))]], c.sides)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-jrv-dots', c.dots, i18n('• Montrer les cases où l’on peut jouer'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'sides') c.sides = v; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jrv-dots]')) c.dots = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('⬤ Commence') : i18n('◯ Second')}</span>${P().levelSelect(p)}`,
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const parents = ['', ''];
            if (c.sides === 'famille') {
                try { const {people} = await J().peopleFor({scope: {kind: 'sosa'}}); people.forEach(p => { if (p.sosa === 2) parents[0] = p.name; if (p.sosa === 3) parents[1] = p.name; }); } catch (_) {}
            }
            return {moves: [], result: null, hintsLeft: c.hints, parents, round: (prev?.round || 0) + 1, swap: prev ? !prev.swap : false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Lg = window.LCNDA_JEUX_LOGIQUE, fam = c.sides === 'famille';
            const seat = side => c.players[side ^ (g.swap ? 1 : 0)];
            const human = side => !seat(side)?.ai;
            const sideName = side => (fam ? i18n(side === 0 ? 'côté paternel' : 'côté maternel') : i18n(side === 0 ? 'noirs' : 'blancs'));
            const nameOf = side => seat(side)?.name || sideName(side);
            const color = side => (fam ? seat(side)?.color || (side ? '#d93636' : '#2878c8') : side ? '#f4f1ea' : '#1d1d1d');
            let st = R().replay(g.moves), hint = -1, busy = false, token = 0, lastMsg = '', flips = [];
            const over = () => g.result != null;
            const sh = Pl.shell(host, g, api, {
                game: 'reversi', title: 'Reversi', rulesHtml: RULES,
                canUndo: () => g.moves.some(m => m >= 0), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}],
            });
            function end(winner, reason = '') {
                sh.settle(); const sc = R().count(st); g.result = winner; g.reason = reason; g.finished = true; g.score = sc;
                g.status = winner >= 0 ? i18n('{name} a gagné', {name: nameOf(winner)}) : i18n('Partie nulle');
                const ai = [0, 1].find(sd => seat(sd)?.ai);
                if (ai != null) { const me = 1 - ai, res = winner < 0 ? 'd' : winner === me ? 'w' : 'l', d = Math.abs(sc[0] - sc[1]); if (Pl.records.add('reversi', `ia-${seat(ai).ai}`, res, res === 'w' && reason !== 'abandon' ? {v: d, label: i18n('gagné de {n} pions', {n: d})} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function play(i) {
                const f = R().play(st, i); if (f === null) return false;
                sh.settle(); g.moves.push(i); flips = f; hint = -1;
                const stt = R().status(st);
                if (stt.over) end(stt.winner);
                else if (stt.mustPass) { g.moves.push(-1); R().play(st, -1); api.toast?.(i18n('{name} ne peut pas jouer : il passe son tour.', {name: nameOf(1 - st.turn)})); g.status = i18n('Au tour de {name}', {name: nameOf(st.turn)}); api.save(); }
                else { g.status = i18n('Au tour de {name}', {name: nameOf(st.turn)}); api.save(); }
                draw(); return true;
            }
            function undo() {
                if (!g.moves.length) return; token++; busy = false;
                do { g.moves.pop(); } while (g.moves.length && (g.moves.at(-1) === -1 || !human(R().replay(g.moves).turn)));
                st = R().replay(g.moves); g.result = null; g.reason = ''; g.finished = false; hint = -1; flips = []; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(st.turn)) return;
                const r = R().bestMove(R().clone(st), {level: 'difficile', ms: 400}); if (r.move < 0) return;
                g.hintsLeft--; hint = r.move; api.save(); draw();
            }
            async function resign() {
                const side = [0, 1].find(sd => human(sd) && (st.turn === sd || !human(1 - sd))) ?? st.turn;
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (ok) { end(1 - side, 'abandon'); draw(); }
            }
            function maybeAI() {
                if (over() || sh.paused || !seat(st.turn)?.ai || busy) return;
                busy = true; const my = ++token, level = seat(st.turn).ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const r = R().bestMove(R().clone(st), {level, ms: 700, rand: Lg.rng(`${c.seed}:${g.round}:${g.moves.length}`)});
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; } play(r.move); }, Pl.calm() ? 0 : 250);
                }, Pl.calm() ? 30 : 300);
            }
            function draw() {
                const legal = over() ? [] : R().legal(st), mine = !over() && human(st.turn) && !busy && !sh.paused, sc = R().count(st), lastI = [...g.moves].reverse().find(m => m >= 0);
                const cell = Math.max(34, Math.min(62, Math.floor(Math.min(560, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)) / 8.3)));
                api.sub([i18n('Partie {n}', {n: g.round}), i18n('{a} ({ca}) contre {b} ({cb})', {a: nameOf(0), ca: sideName(0), b: nameOf(1), cb: sideName(1)}), fam && (g.parents[0] || g.parents[1]) ? i18n('le père : {a} · la mère : {b}', {a: g.parents[0] || '?', b: g.parents[1] || '?'}) : ''].filter(Boolean).join(' · '));
                let cells = '';
                for (let i = 0; i < 64; i++) {
                    const r = Math.floor(i / 8), cc = i % 8, v = st.b[i], can = legal.includes(i);
                    const cls = ['jrv-sq', i === lastI ? 'is-last' : '', hint === i ? 'is-hint' : '', can && mine ? 'is-can' : ''].filter(Boolean).join(' ');
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${cc}" aria-label="${esc(R().name(i))}${v ? ` : ${esc(sideName(v - 1))}` : can ? esc(i18n(' (case possible)')) : ''}">${v ? `<span class="jrv-d ${flips.includes(i) ? 'is-flip' : ''}" style="--dc:${esc(color(v - 1))}" aria-hidden="true">${fam ? (v === 1 ? 'P' : 'M') : ''}</span>` : can && c.dots && mine ? '<i class="jrv-dot" aria-hidden="true"></i>' : ''}</button>`;
                }
                const msg = over() ? (g.result >= 0 ? `🏆 ${esc(i18n('{name} gagne {a} à {b} !', {name: nameOf(g.result), a: Math.max(sc[0], sc[1]), b: Math.min(sc[0], sc[1])}))}` : `🤝 ${esc(i18n('Égalité : {a} partout.', {a: sc[0]}))}`)
                    : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(seat(st.turn)?.ai ? i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(st.turn)}) : i18n('À {name} de jouer', {name: nameOf(st.turn)}));
                const aiLevel = [0, 1].map(sd => seat(sd)?.ai).find(Boolean), notes = g.moves.map(m => (m < 0 ? i18n('passe', {ctx: 'reversi'}) : R().name(m)));
                host.innerHTML = `${sh.bar([0, 1].map(sd => ({name: nameOf(sd), color: color(sd), ai: seat(sd)?.ai, on: !over() && st.turn === sd, score: sc[sd], extra: `<small>${esc(sideName(sd))}</small>`})))}
                  <div class="goose-game-layout jrv"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jrv-board ${sh.paused ? 'jp-hide' : ''}" style="--cell:${cell}px" role="grid" aria-label="${esc(i18n('Le plateau'))}">${cells}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      <p class="jf-big jrv-count"><span class="jrv-d is-mini" style="--dc:${esc(color(0))}" aria-hidden="true"></span> ${sc[0]} · <span class="jrv-d is-mini" style="--dc:${esc(color(1))}" aria-hidden="true"></span> ${sc[1]}</p>
                      <ol class="jpe-moves" aria-label="${esc(i18n('Les coups joués'))}">${notes.reduce((a, m, i) => { if (i % 2 === 0) a.push(`<li><b>${i / 2 + 1}.</b> ${esc(m)}`); else a[a.length - 1] += ` <span>${esc(m)}</span></li>`; return a; }, []).join('')}</ol>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, on change de côté.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html('reversi', `ia-${aiLevel}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une case marquée d’un point. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jrv-board');
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-i]'); if (!b || !mine) return; const i = Number(b.dataset.i);
                    if (!legal.includes(i)) { if (!st.b[i]) api.toast?.(i18n('Ici, aucun pion n’est encadré : choisis une case marquée d’un point.')); return; }
                    play(i); host.querySelector(`.jrv-board [data-i="${i}"]`)?.focus({preventScroll: true});
                }, {signal: api.signal});
                flips = [];
                if (!over() && !sh.paused && !busy) {
                    const stt = R().status(st);
                    if (stt.over) { end(stt.winner); draw(); return; }
                    if (stt.mustPass) { g.moves.push(-1); R().play(st, -1); api.save(); draw(); return; }
                    maybeAI();
                }
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
