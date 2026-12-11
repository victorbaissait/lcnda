/* LCNDA — 👑 Tablut (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-plateau4-tablut-moteur.js).
 * Le tafl de Laponie : le roi et ses défenseurs contre deux fois plus d'attaquants. Le roi gagne en atteignant un bord ou un coin (au choix).
 * À deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur si on veut.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, T = () => window.LCNDA_TABLUT, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2, P4 = () => window.LCNDA_JEUX_PLATEAU4;
    if (!J() || !P() || !P4()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = g => `${P4().hist(i18n('Les « jeux de tafl » se jouaient dans le monde viking bien avant les échecs. Le tablut est la version de Laponie, notée par le naturaliste Carl von Linné lors de son voyage de 1732.'), {fr: 'Tablut', en: 'Tafl_games', de: 'Tafl'})}
        <p>${i18n('Plateau de 9 × 9. Au centre, le <b>roi</b> ♚ sur son trône et ses <b>8 défenseurs</b> ; autour, <b>16 attaquants</b>. Les attaquants commencent.')}</p>
        <ul><li>${i18n('Toutes les pièces, roi compris, avancent <b>en ligne droite</b> d’autant de cases qu’on veut, comme la tour des échecs, sans sauter.')}</li>
        <li>${i18n('<b>Prise en tenaille</b> : une pièce coincée entre deux ennemis sur une ligne (par le coup de l’un d’eux) est retirée. Le trône vide compte comme un ennemi. Se poser soi-même entre deux ennemis ne fait pas prendre. Le roi aide à prendre.')}</li>
        <li>${i18n('Seul le roi peut s’arrêter sur le trône ; les autres passent par-dessus quand il est vide.')}</li>
        <li>${i18n('<b>Le roi est pris</b> quand il est entouré des 4 côtés sur le trône, des 3 autres côtés à côté du trône, et en tenaille ailleurs.')}</li>
        <li>${g?.cfg?.goal === 'coin' ? i18n('<b>Option « coins »</b> : le roi gagne en atteignant un des 4 coins. Seul le roi peut s’y poser ; un coin compte comme un ennemi pour les prises.') : i18n('<b>Option « bord »</b> : le roi gagne en atteignant n’importe quelle case du bord.')}</li>
        <li>${i18n('Les attaquants gagnent en prenant le roi. Celui qui ne peut plus bouger perd. 50 coups de chaque côté sans prise : partie nulle.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une de tes pièces puis sa case. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'tablut', short: 'Tablut', icon: '👑', label: '👑 Tablut (jeu de tafl)', title: 'Tablut', eyebrow: 'TABLUT',
        desc: 'Le vieux jeu du Nord : le roi doit s’échapper vers le bord (ou un coin) pendant que deux fois plus d’attaquants essaient de l’encercler. À deux ou contre l’ordinateur.',
        rulesHint: 'Les attaquants commencent. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le roi s’échappe', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({goal: 'bord', hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, goal: c.goal === 'coin' ? 'coin' : 'bord', hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">👑 ${h.esc(i18n('Le roi gagne sur'))}</span>${h.seg('goal', [['bord', h.esc(i18n('un bord'))], ['coin', h.esc(i18n('un coin'))]], c.goal)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'goal') c.goal = v === 'coin' ? 'coin' : 'bord'; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('⚫ Attaquants (commencent)') : i18n('⚪ Défenseurs et roi')}</span>${P().levelSelect(p)}`,
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const s = T().create(c.goal);
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s, hist: [], fams, hintsLeft: c.hints, round: 1, ms: 0, finished: false, last: null, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = T();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, hint = null, sel = -1, lastMsg = '';
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'tablut', title: 'Tablut', rulesHtml: () => RULES(g),
                canUndo: () => g.hist.length > 0 && [0, 1].some(human), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
            });
            const recKey = () => { const ai = [0, 1].find(p => c.players[p]?.ai); return ai == null ? '' : `ia-${c.players[ai].ai}-${c.goal}-${ai ? 'def' : 'att'}`; };
            function end() {
                sh.settle(); g.finished = true;
                const w = g.s.winner;
                g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null && [0, 1].some(human)) { const me = 1 - ai, res = w < 0 ? 'd' : w === me ? 'w' : 'l', n = Math.ceil(g.s.ply / 2); if (Pl.records.add('tablut', recKey(), res, res === 'w' && g.s.reason !== 'abandon' ? {v: n, label: i18n('gagné en {n} coups', {n}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function step(m) {
                sh.settle(); hint = null;
                g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 400) g.hist.shift();
                const p = g.s.turn, r = E.play(g.s, m); if (!r) { g.hist.pop(); return; }
                g.last = {p, from: r.from, to: r.to, caps: r.caps};
                sel = -1;
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                do { g.s = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(g.s.turn));
                g.finished = false; g.last = null; hint = null; sel = -1; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                const m = E.bestMove(E.clone(g.s), {level: 'moyen'}); if (!m) return;
                g.hintsLeft--; hint = m; sel = m.from; api.save(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; token++; busy = false; g.s.over = true; g.s.winner = 1 - side; g.s.reason = 'abandon'; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const m = E.bestMove(E.clone(g.s), {level, ms: level === 'difficile' ? 900 : 400});
                    busy = false;
                    if (sh.paused || !m) { draw(); return; }
                    step(m);
                }, Pl.calm() ? 30 : 300);
            }
            const REASON = {roi: 'le roi est pris', fuite: 'le roi s’est échappé', bloque: 'l’autre ne peut plus bouger', abandon: 'abandon'};
            function draw() {
                const s = g.s, playable = !over() && !busy && !sh.paused && human(s.turn), legal = playable ? E.legal(s) : [];
                const fromSet = new Set(legal.map(m => m.from)), toSet = new Set(legal.filter(m => m.from === sel).map(m => m.to)), lm = g.last;
                api.sub([i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)}), s.goal === 'coin' ? i18n('le roi vise un coin') : i18n('le roi vise un bord')].join(' · '));
                const caps = new Set(lm?.caps || []);
                let cells = '';
                for (let i = 0; i < E.N; i++) {
                    const [r, x] = E.rc(i), v = s.b[i];
                    const special = i === E.THRONE ? 'is-throne' : s.goal === 'coin' && E.isCorner(i) ? 'is-corner' : s.goal === 'bord' && E.onEdge(i) ? 'is-edge' : '';
                    const cls = ['jtb-c', special, i === sel ? 'is-sel' : '', fromSet.has(i) ? 'is-mov' : '', toSet.has(i) ? 'is-to' : '', lm && (lm.from === i || lm.to === i) ? 'is-last' : '', caps.has(i) ? 'is-cap' : '', hint && (hint.from === i || hint.to === i) ? 'is-hint' : ''].filter(Boolean).join(' ');
                    const what = v === 'A' ? i18n('un attaquant') : v === 'D' ? i18n('un défenseur') : v === 'K' ? i18n('le roi') : i === E.THRONE ? i18n('le trône') : i18n('case libre');
                    const pc = v === 'A' ? '<span class="jtb-pc is-a"></span>' : v === 'D' ? '<span class="jtb-pc is-d"></span>' : v === 'K' ? '<span class="jtb-pc is-k">♚</span>' : '';
                    cells += `<button type="button" class="${cls}" data-r="${r}" data-c="${x}" data-i="${i}" aria-label="${esc(i18n('Ligne {r}, colonne {c} : {what}', {r: r + 1, c: x + 1, what}))}">${pc}${toSet.has(i) ? '<span class="jsn-dot"></span>' : ''}</button>`;
                }
                let msg;
                if (over()) msg = s.winner >= 0 ? `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(s.winner)}))} (${esc(i18n(REASON[s.reason] || ''))})` : `🤝 ${esc(i18n('Partie nulle : 50 coups chacun sans prise.'))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(s.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                const news = lm?.caps?.length ? i18n('{name} prend {n} pièces.', {name: nameOf(lm.p), n: lm.caps.length}) : '';
                const count = t => s.b.filter(v => v === t).length;
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: p ? '#f4f1ea' : '#222', ai: c.players[p].ai, on: !over() && s.turn === p, score: p ? count('D') : count('A'), extra: P2().famBadge(api, g.fams?.[p], c.fam)})))}
                  <div class="goose-game-layout jtb"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jtb-board ${sh.paused ? 'jp-hide' : ''}" role="grid" aria-label="${esc(i18n('Le plateau de tablut'))}">${cells}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">👑 ${esc(news)}</p>` : ''}
                      <p class="jf-small">${esc(s.goal === 'coin' ? i18n('Le roi doit atteindre un des 4 coins.') : i18n('Le roi doit atteindre le bord du plateau.'))}</p>
                      ${aiLevel ? Pl.records.html('tablut', recKey(), i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une de tes pièces puis sa case. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jtb-board');
                Pl.gridNav(board, api.signal);
                const pick = i => { if (fromSet.has(i)) { sel = sel === i ? -1 : i; draw(); return true; } return false; };
                board.addEventListener('click', e => {
                    if (Pl.justDropped(board)) return;
                    const b = e.target.closest('[data-i]'); if (!b || !playable) return;
                    const i = Number(b.dataset.i);
                    if (toSet.has(i)) { step({from: sel, to: i}); return; }
                    if (!pick(i) && E.side(s.b[i]) === s.turn) api.toast?.(i18n('Cette pièce ne peut pas bouger.'));
                }, {signal: api.signal});
                Pl.boardPointer(board, api.signal, {
                    canPick: cell => playable && fromSet.has(Number(cell.dataset.i)),
                    pick: cell => { sel = Number(cell.dataset.i); board.querySelectorAll('.is-to').forEach(x => x.classList.remove('is-to')); legal.filter(m => m.from === sel).forEach(m => board.querySelector(`[data-i="${m.to}"]`)?.classList.add('is-to')); },
                    drop: cell => { const to = Number(cell.dataset.i); if (legal.some(m => m.from === sel && m.to === to)) step({from: sel, to}); else draw(); },
                });
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
