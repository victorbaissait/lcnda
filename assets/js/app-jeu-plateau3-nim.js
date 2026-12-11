/* LCNDA — 🔥 Nim et Marienbad (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-plateau3-nim-moteur.js).
 * Des tas d'allumettes ; « qui prend la dernière perd » (Marienbad) ou « gagne » (Nim) ; sans limite ou 3 au plus.
 * À deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile : il joue parfaitement).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, Nm = () => window.LCNDA_NIM, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = () => `<p>${i18n('Des allumettes sont rangées en <b>tas</b> (une ligne par tas). Chacun son tour, on prend <b>autant d’allumettes qu’on veut, au moins une, dans un seul tas</b> (ou 3 au plus, si l’on a choisi cette règle).')}</p>
        <ul><li>${i18n('<b>Qui prend la dernière perd</b> (le jeu de Marienbad, avec 1, 3, 5 et 7 allumettes) : il faut laisser la dernière à l’autre.')}</li>
        <li>${i18n('<b>Qui prend la dernière gagne</b> (le jeu de Nim) : il faut prendre la dernière.')}</li>
        <li>${i18n('Il n’y a ni hasard ni partie nulle : pour chaque position, l’un des deux joueurs peut gagner à coup sûr. L’ordinateur difficile ne se trompe jamais ; à toi de trouver le secret !')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une allumette : elle et celles qui sont à sa droite dans le même tas sont choisies ; puis « Prendre ». Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'nim', short: 'Nim', icon: '🔥', label: '🔥 Nim et Marienbad (allumettes)', title: 'Nim et Marienbad', eyebrow: 'NIM ET MARIENBAD',
        desc: 'Des tas d’allumettes : prends-en dans un seul tas à ton tour, et laisse la dernière à l’autre (ou prends-la, selon la règle). À deux ou contre l’ordinateur.',
        rulesHint: 'Une seule ligne par tour. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les allumettes de grand-père', fieldsTitle: 'Les allumettes',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({heaps: 'marienbad', misere: true, max: 0, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, heaps: ['marienbad', 'trois', 'grand', 'hasard'].includes(c.heaps) ? c.heaps : 'marienbad', misere: c.misere !== false, max: Number(c.max) === 3 ? 3 : 0, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        ready: [{k: 'marienbad', name: 'Marienbad', hint: '1, 3, 5, 7 · qui prend la dernière perd', cfg: {heaps: 'marienbad', misere: true, max: 0}}, {k: 'nim', name: 'Nim', hint: '3, 4, 5 · qui prend la dernière gagne', cfg: {heaps: 'trois', misere: false, max: 0}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les tas'))}</span>${h.seg('heaps', [['marienbad', '1 · 3 · 5 · 7'], ['trois', '3 · 4 · 5'], ['grand', '2 · 4 · 6 · 8 · 9'], ['hasard', h.esc(i18n('🎲 Au hasard'))]], c.heaps)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('La dernière allumette'))}</span>${h.seg('misere', [['1', h.esc(i18n('Qui la prend perd'))], ['0', h.esc(i18n('Qui la prend gagne'))]], c.misere ? '1' : '0')}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('À chaque tour'))}</span>${h.seg('max', [['0', h.esc(i18n('Autant qu’on veut'))], ['3', h.esc(i18n('3 au plus'))]], String(c.max))}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'heaps') c.heaps = v; if (k === 'misere') c.misere = v === '1'; if (k === 'max') c.max = Number(v); if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('⬤ Commence') : i18n('◯ Second')}</span>${P().levelSelect(p)}`,
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const L = window.LCNDA_JEUX_LOGIQUE, heaps = c.heaps === 'hasard' ? Nm().randomHeaps(L.rng(c.seed + ':nim')) : Nm().PRESETS[c.heaps];
            const s = Nm().create({heaps, max: c.max, misere: c.misere}), round = (prev?.round || 0) + 1;
            s.turn = (round - 1) % 2;
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s, hist: [], fams, hintsLeft: c.hints, round, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = Nm();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, pick = null, hint = null, lastMsg = '', gone = null;
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'nim', title: 'Nim et Marienbad', rulesHtml: RULES,
                canUndo: () => g.hist.length > 0 && [0, 1].some(human), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
            });
            const recKey = () => `ia-${[0, 1].map(p => c.players[p]?.ai).find(Boolean)}-${c.misere ? 'perd' : 'gagne'}`;
            function end() {
                sh.settle(); g.finished = true;
                g.status = i18n('{name} a gagné', {name: nameOf(g.s.winner)});
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null && Pl.records.add('nim', recKey(), g.s.winner === ai ? 'l' : 'w', null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !');
                api.save(); api.sidebar();
            }
            function play(m) {
                sh.settle(); hint = null; pick = null;
                g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 200) g.hist.shift();
                if (!E.play(g.s, m)) { g.hist.pop(); return; }
                gone = {h: m.h, from: g.s.heaps[m.h], n: m.n};
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                do { g.s = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(g.s.turn));
                g.finished = false; pick = null; hint = null; gone = null; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                const good = E.winningMoves(g.s);
                g.hintsLeft--; hint = good.length ? good[0] : {lost: true}; if (good.length) pick = {...good[0]}; api.save(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; token++; busy = false; g.s.over = true; g.s.winner = 1 - side; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const m = E.bestMove(g.s, {level});
                    pick = m; draw();
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused || !m) { pick = null; draw(); return; } play(m); }, Pl.calm() ? 0 : 550);
                }, Pl.calm() ? 30 : 400);
            }
            function draw() {
                const s = g.s, playable = !over() && !busy && !sh.paused && human(s.turn);
                api.sub([i18n('Partie {n}', {n: g.round}), c.misere ? i18n('Qui prend la dernière perd') : i18n('Qui prend la dernière gagne'), c.max ? i18n('3 au plus') : ''].filter(Boolean).join(' · '));
                const width = Math.max(...s.start);
                const rows = s.start.map((n0, h) => {
                    const left = s.heaps[h];
                    const sticks = Array.from({length: n0}, (_, k) => {
                        const here = k < left, chosen = here && pick && pick.h === h && k >= left - pick.n;
                        const fresh = !here && gone && gone.h === h && k < gone.from + gone.n && k >= gone.from;
                        const ok = playable && here && (!s.max || left - k <= s.max);
                        return `<button type="button" class="jni-m ${here ? '' : 'is-gone'} ${chosen ? 'is-pick' : ''} ${fresh ? 'is-fresh' : ''}" data-r="${h}" data-c="${k}" data-h="${h}" data-k="${k}" ${here ? '' : 'tabindex="-1" aria-hidden="true"'} aria-label="${esc(i18n('Tas {h} : prendre {n} allumettes', {h: h + 1, n: left - k}))}" ${ok ? '' : 'aria-disabled="true"'}><i></i></button>`;
                    }).join('');
                    return `<div class="jni-row" style="--w:${width}"><span class="jni-n" aria-hidden="true">${left}</span><div class="jni-sticks">${sticks}</div></div>`;
                }).join('');
                let msg;
                if (over()) msg = `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(s.winner)}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(s.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                const lastM = s.moves.at(-1);
                const news = lastM ? i18n('{name} a pris {n} allumettes dans le tas {h}.', {name: nameOf(lastM.p), n: lastM.n, h: lastM.h + 1}) : '';
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: c.players[p].color, ai: c.players[p].ai, on: !over() && s.turn === p, extra: P2().famBadge(api, g.fams?.[p], c.fam)})))}
                  <div class="goose-game-layout jni"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jni-board ${sh.paused ? 'jp-hide' : ''}" role="grid" aria-label="${esc(i18n('Les tas d’allumettes'))}">${rows}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${playable && pick ? `<p><button type="button" class="button" data-jni-take>✓ ${esc(i18n('Prendre {n} allumettes', {n: pick.n}))}</button></p>` : ''}
                      ${hint?.lost && playable ? `<p class="jf-small jpe-news">💡 ${esc(i18n('Aucun coup ne gagne à coup sûr ici : prends peu et espère une erreur.'))}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">🔥 ${esc(news)}</p>` : ''}
                      <p class="jf-small">${esc(i18n('Allumettes restantes : {n}', {n: E.total(s)}))} · ${esc(c.misere ? i18n('Qui prend la dernière perd') : i18n('Qui prend la dernière gagne'))}</p>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, l’autre commence.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html('nim', recKey(), i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une allumette : elle et celles de sa droite sont choisies. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jni-board');
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-h]'); if (!b || !playable) return;
                    const h = Number(b.dataset.h), k = Number(b.dataset.k), left = s.heaps[h];
                    if (k >= left) return;
                    const n = left - k;
                    if (s.max && n > s.max) { api.toast?.(i18n('3 allumettes au plus à chaque tour.')); return; }
                    if (pick && pick.h === h && pick.n === n) { play(pick); return; } // deuxième toucher : on prend
                    pick = {h, n}; hint = null; draw();
                    host.querySelector(`.jni-board [data-h="${h}"][data-k="${k}"]`)?.focus();
                }, {signal: api.signal});
                host.querySelector('[data-jni-take]')?.addEventListener('click', () => pick && play(pick), {signal: api.signal});
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
