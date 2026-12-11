/* LCNDA — ⬡ Hex (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-plateau3-hex-moteur.js).
 * Plateaux 7 × 7, 9 × 9 ou 11 × 11 ; règle du gâteau en option. À deux sur le même écran ou contre l'ordinateur (facile, moyen,
 * difficile). Un ancêtre par joueur (prénom ou portrait) si on veut. ↶ annule, 💡 conseil, revanche : l'autre commence.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, X = () => window.LCNDA_HEX, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = () => `<p>${i18n('Le plateau est un losange d’hexagones. <b>Rouge</b> veut relier le bord du haut et le bord du bas, <b>bleu</b> le bord de gauche et le bord de droite (les bords ont la couleur de leur joueur).')}</p>
        <ul><li>${i18n('Chacun son tour, on pose un pion sur une case vide. Les pions ne bougent plus.')}</li>
        <li>${i18n('Le premier qui relie ses deux bords par une chaîne de pions qui se touchent gagne. Il n’y a jamais de partie nulle.')}</li>
        <li>${i18n('<b>Règle du gâteau</b> (en option) : après le premier pion, le second joueur peut le prendre pour lui (« ⇄ Prendre ce pion ») ; le pion passe de son côté, à la case symétrique. Le premier joueur a donc intérêt à ne pas commencer trop fort.')}</li>
        <li>${i18n('Astuce : deux pions séparés par deux cases libres forment un <b>pont</b> : si l’autre bouche une des deux cases, on prend l’autre.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une case vide. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'hex', short: 'Hex', icon: '⬡', label: '⬡ Hex', title: 'Hex', eyebrow: 'HEX',
        desc: 'Relie tes deux bords du plateau avant l’autre : un jeu de pose sans hasard et sans partie nulle. À deux ou contre l’ordinateur.',
        rulesHint: 'Rouge relie le haut et le bas, bleu la gauche et la droite. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La revanche de Noël', fieldsTitle: 'Le plateau',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({size: 9, swap: true, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, size: [7, 9, 11].includes(Number(c.size)) ? Number(c.size) : 9, swap: c.swap !== false, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille'))}</span>${h.seg('size', [[7, '7 × 7'], [9, '9 × 9'], [11, '11 × 11']], c.size)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-jx-swap', c.swap, i18n('⇄ Règle du gâteau : le second joueur peut prendre le premier pion'))}</div>${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.matches('[data-jx-swap]')) c.swap = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('⬤ Commence') : i18n('◯ Second')}</span>${P().levelSelect(p)}`,
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {moves: [], hintsLeft: c.hints, fams, round: (prev?.round || 0) + 1, flip: prev ? !prev.flip : false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = X();
            // le camp 0 (haut-bas) commence ; à la revanche, les joueurs changent de camp
            const seat = side => (g.flip ? 1 - side : side);
            const nameOf = side => c.players[seat(side)]?.name || i18n('Joueur {n}', {n: seat(side) + 1});
            const colorOf = side => c.players[seat(side)]?.color || (side ? '#2878c8' : '#d93636');
            const human = side => !c.players[seat(side)]?.ai;
            const fam = side => g.fams?.[seat(side)];
            let st = E.replay(c.size, g.moves, {swap: c.swap}), busy = false, token = 0, hint = -1, lastMsg = '';
            const over = () => st.winner >= 0 || g.resigned != null;
            const sh = Pl.shell(host, g, api, {
                game: 'hex', title: 'Hex', rulesHtml: RULES,
                canUndo: () => g.moves.length > 0 && [0, 1].some(human), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
            });
            function end() {
                sh.settle(); g.finished = true;
                const w = g.resigned != null ? 1 - g.resigned : st.winner;
                g.status = i18n('{name} a gagné', {name: nameOf(w)});
                const ai = [0, 1].find(sd => c.players[seat(sd)]?.ai);
                if (ai != null) { const res = w === ai ? 'l' : 'w', n = g.moves.filter(m => m >= 0).length; if (Pl.records.add('hex', `ia-${c.players[seat(ai)].ai}-${c.size}`, res, res === 'w' && g.resigned == null ? {v: Math.ceil(n / 2), label: i18n('gagné en {n} pions', {n: Math.ceil(n / 2)}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function play(m) {
                sh.settle(); hint = -1;
                if (!E.play(st, m)) return;
                g.moves.push(m);
                if (st.winner >= 0) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(st.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.moves.length) return; token++; busy = false;
                do { g.moves.pop(); st = E.replay(c.size, g.moves, {swap: c.swap}); } while (g.moves.length && !human(st.turn));
                g.finished = false; g.resigned = null; hint = -1; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(st.turn)) return;
                const m = E.bestMove(E.clone(st), {level: 'moyen'}); if (m == null) return;
                g.hintsLeft--; hint = m; api.save(); draw();
            }
            async function resign() {
                const side = human(st.turn) ? st.turn : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; token++; busy = false; g.resigned = side; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(st.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[seat(st.turn)].ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const m = E.bestMove(E.clone(st), {level});
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused || m == null) { draw(); return; } play(m); }, Pl.calm() ? 0 : 200);
                }, Pl.calm() ? 30 : 250);
            }
            function draw() {
                const n = st.n, Wu = n + (n - 1) / 2 + 1.2, Hu = (n - 1) * 0.866 + 1.1547 + 1.2;
                const cx = (r, cc) => 0.6 + 0.5 + cc + r * 0.5, cy = r => 0.6 + 0.5774 + r * 0.866;
                const win = st.winner >= 0 ? new Set(E.winPath(st, st.winner) || []) : new Set();
                const last = [...g.moves].reverse().find(m => m >= 0);
                const lastCell = g.moves.at(-1) === E.SWAP ? st.b.findIndex(v => v === 1) : last;
                const playable = !over() && !busy && !sh.paused && human(st.turn);
                api.sub([i18n('Partie {n}', {n: g.round}), `${n} × ${n}`, i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)})].join(' · '));
                const cells = st.b.map((v, i) => {
                    const r = Math.floor(i / n), cc = i % n;
                    const cls = ['jx-c', v === 0 ? 'is-p0' : v === 1 ? 'is-p1' : '', win.has(i) ? 'is-win' : '', i === lastCell ? 'is-last' : '', hint === i ? 'is-hint' : '', playable && v < 0 ? 'is-ok' : ''].filter(Boolean).join(' ');
                    const what = v < 0 ? i18n('case libre') : nameOf(v);
                    return `<button type="button" class="${cls}" data-r="${r}" data-c="${cc}" style="left:${(cx(r, cc) / Wu * 100).toFixed(3)}%;top:${(cy(r) / Hu * 100).toFixed(3)}%" aria-label="${esc(i18n('Ligne {r}, colonne {c} : {what}', {r: r + 1, c: cc + 1, what}))}" ${v >= 0 || !playable ? 'aria-disabled="true"' : ''}></button>`;
                }).join('');
                const L = (x1, y1, x2, y2, side) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${esc(colorOf(side))}"/>`;
                const edges = `<svg class="jx-edges" viewBox="0 0 ${Wu} ${Hu}" preserveAspectRatio="none" aria-hidden="true">
                    ${L(cx(0, 0) - 0.5, cy(0) - 0.72, cx(0, n - 1) + 0.5, cy(0) - 0.72, 0)}${L(cx(n - 1, 0) - 0.5, cy(n - 1) + 0.72, cx(n - 1, n - 1) + 0.5, cy(n - 1) + 0.72, 0)}
                    ${L(cx(0, 0) - 0.68, cy(0) - 0.3, cx(n - 1, 0) - 0.68, cy(n - 1) + 0.3, 1)}${L(cx(0, n - 1) + 0.68, cy(0) - 0.3, cx(n - 1, n - 1) + 0.68, cy(n - 1) + 0.3, 1)}</svg>`;
                let msg;
                if (over()) msg = `🏆 ${esc(g.resigned != null ? i18n('{name} gagne (abandon) !', {name: nameOf(1 - g.resigned)}) : i18n('{name} relie ses deux bords et gagne !', {name: nameOf(st.winner)}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(st.turn) ? i18n('À {name} de jouer', {name: nameOf(st.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(st.turn)}));
                const goal = side => (side === 0 ? i18n('relie le haut et le bas') : i18n('relie la gauche et la droite'));
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                host.innerHTML = `${sh.bar([0, 1].map(sd => ({name: nameOf(sd), color: colorOf(sd), ai: c.players[seat(sd)].ai, on: !over() && st.turn === sd, extra: P2().famBadge(api, fam(sd), c.fam)})))}
                  <div class="goose-game-layout jx"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jx-board ${sh.paused ? 'jp-hide' : ''}" style="aspect-ratio:${Wu.toFixed(3)} / ${Hu.toFixed(3)};--cw:${(100 / Wu).toFixed(3)}%;--ch:${(115.47 / Hu).toFixed(3)}%;--p0:${esc(colorOf(0))};--p1:${esc(colorOf(1))}" role="grid" aria-label="${esc(i18n('Le plateau de Hex'))}">${edges}${cells}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      <ul class="jx-goals">${[0, 1].map(sd => `<li><i style="--pc:${esc(colorOf(sd))}"></i>${esc(nameOf(sd))} : ${esc(goal(sd))}</li>`).join('')}</ul>
                      ${!over() && E.canSwap(st) && human(st.turn) && !sh.paused ? `<p><button type="button" class="button small secondary" data-jx-swap>⇄ ${esc(i18n('Prendre ce pion (règle du gâteau)'))}</button></p>` : ''}
                      ${g.moves.includes(E.SWAP) ? `<p class="jf-small jpe-news">⇄ ${esc(i18n('{name} a pris le premier pion (règle du gâteau).', {name: nameOf(1)}))}</p>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, l’autre commence.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html('hex', `ia-${aiLevel}-${c.size}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une case vide pour y poser ton pion. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jx-board');
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-r][data-c]'); if (!b || !playable) return;
                    const i = Number(b.dataset.r) * n + Number(b.dataset.c);
                    if (st.b[i] < 0) play(i);
                }, {signal: api.signal});
                host.querySelector('[data-jx-swap]')?.addEventListener('click', () => play(E.SWAP), {signal: api.signal});
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
