/* LCNDA — 🚧 Course à barricades (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ;
 * moteur app-jeu-plateau3-barricades-moteur.js). Une course au dé, de 2 à 4 joueurs, où l'on déplace les barricades pour gêner les
 * autres. Chaque place peut être une personne ou l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur si on veut.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, B = () => window.LCNDA_BARRICADES, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = () => `<p>${i18n('Chaque joueur a <b>5 pions</b> dans sa maison, en bas. Le premier qui amène un pion <b>pile sur l’arrivée</b> (en haut) gagne.')}</p>
        <ul><li>${i18n('À son tour, on lance le dé et on avance <b>un seul pion</b> d’exactement ce nombre de points, le long des chemins, dans n’importe quel sens, sans repasser par le même point pendant le coup.')}</li>
        <li>${i18n('On peut passer par-dessus les pions (les siens et ceux des autres), jamais par-dessus une barricade.')}</li>
        <li>${i18n('On ne peut pas finir sur un de ses pions. Finir sur le pion d’un autre le renvoie dans sa maison.')}</li>
        <li>${i18n('Finir pile sur une <b>barricade</b> : on la prend et on la repose sur n’importe quel point libre, sauf la ligne du bas et l’arrivée. Bien placée, elle bloque les autres !')}</li>
        <li>${i18n('Sans coup possible, on passe son tour.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : « 🎲 Lancer », puis touche un de tes pions (ou ta maison) et un point marqué. Clavier : flèches, Entrée. ↶ (⌘Z) défait, Échap pause.')}</p>`;
    J().register({
        key: 'barricades', short: 'Course à barricades', icon: '🚧', label: '🚧 Course à barricades', title: 'Course à barricades', eyebrow: 'COURSE À BARRICADES',
        desc: 'Une course au dé jusqu’en haut du plateau : renvoie les pions des autres chez eux et déplace les barricades pour leur barrer la route. De 2 à 4 joueurs, avec ou contre l’ordinateur.',
        rulesHint: 'Il faut arriver pile en haut. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La course du dimanche', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 4, def: 2},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `${P2().famField(c, h, 'joueurs')}<p class="muted jf-small">${h.esc(i18n('Un dé, 5 pions chacun, 8 barricades.'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const s = B().create(c.players.length), round = (prev?.round || 0) + 1;
            s.turn = (round - 1) % s.n;
            const fams = await P2().famPick(c.seed, c.players.length, c.fam);
            return {s, hist: [], fams, round, ms: 0, finished: false, news: '', status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = B();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            const color = p => c.players[p]?.color || '#000';
            let busy = false, token = 0, sel = null, lastMsg = '';
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'barricades', title: 'Course à barricades', rulesHtml: RULES,
                canUndo: () => g.hist.length > 0, onUndo: undo,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
            });
            function end() {
                sh.settle(); g.finished = true;
                const w = g.s.winner;
                g.status = i18n('{name} a gagné', {name: nameOf(w)});
                const humans = c.players.filter(p => !p.ai).length, ai = c.players.find(p => p.ai);
                if (humans === 1 && ai) { const me = c.players.findIndex(p => !p.ai), res = w === me ? 'w' : 'l', turns = Math.ceil((g.s.ply + 1) / g.s.n); if (Pl.records.add('barricades', `ia-${ai.ai}-${g.s.n}`, res, res === 'w' && !g.s.abandon ? {v: turns, label: i18n('gagné en {n} tours', {n: turns}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            const snap = () => { g.hist.push(JSON.stringify({s: g.s, news: g.news})); if (g.hist.length > 200) g.hist.shift(); };
            function after() { sel = null; if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); } draw(); }
            function roll() {
                if (over() || g.s.phase !== 'roll') return;
                sh.settle();
                const p = g.s.turn, d = E.roll(g.s);
                g.news = g.s.passed ? i18n('{name} fait {n} : aucun coup possible, la main passe.', {name: nameOf(p), n: d}) : '';
                if (!g.s.passed && g.s.phase === 'move') { const ms = E.moves(g.s); const ks = new Set(ms.map(m => m.k)); if (ks.size === 1) sel = [...ks][0]; }
                g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); draw();
            }
            function move(k, to) {
                sh.settle(); snap();
                const p = g.s.turn, r = E.move(g.s, k, to);
                if (!r.ok) { g.hist.pop(); return; }
                g.news = r.win ? '' : r.cap ? i18n('{name} renvoie un pion de {other} dans sa maison.', {name: nameOf(p), other: nameOf(r.cap.p)}) : r.bar ? i18n('{name} prend une barricade : où la reposer ?', {name: nameOf(p)}) : '';
                after();
            }
            function place(i) { sh.settle(); snap(); const p = g.s.turn; if (!E.place(g.s, i)) { g.hist.pop(); return; } g.news = i18n('{name} a reposé la barricade.', {name: nameOf(p)}); after(); }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                let x; do { x = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(x.s.turn));
                g.s = x.s; g.news = x.news || ''; g.finished = false; sel = null; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : c.players.findIndex(p => !p.ai);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; token++; busy = false;
                // le mieux placé des autres gagne
                const d = E.distMap(g.s, 0); let best = null;
                for (let p = 0; p < g.s.n; p++) if (p !== side) { const v = Math.min(...g.s.pawns[p].map(i => (i < 0 ? 99 : d[i]))); if (!best || v < best.v) best = {p, v}; }
                g.s.over = true; g.s.winner = best.p; g.s.phase = 'over'; g.s.abandon = true; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai, wait = Pl.calm() ? 20 : 380;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    if (sh.paused) { busy = false; draw(); return; }
                    if (g.s.phase === 'roll') { busy = false; roll(); return; }
                    if (g.s.phase === 'move') { const m = E.bestMove(g.s, {level}); busy = false; if (m) move(m.k, m.to); else draw(); return; }
                    if (g.s.phase === 'place') { const i = E.bestPlace(g.s, {level}); busy = false; if (i != null) place(i); else draw(); }
                }, wait);
            }
            function draw() {
                const s = g.s, playable = !over() && !busy && !sh.paused && human(s.turn);
                const moves = playable && s.phase === 'move' ? E.moves(s) : [];
                const movable = new Set(moves.map(m => m.k));
                if (sel != null && !movable.has(sel)) sel = null;
                // un pion de la maison : tous ceux de la maison se valent
                const homeK = s.pawns[s.turn].findIndex(i => i < 0);
                const dest = new Set(moves.filter(m => m.k === sel).map(m => m.to));
                const spots = playable && s.phase === 'place' ? new Set(E.placeSpots(s)) : new Set();
                const bars = new Set(s.bars);
                api.sub([i18n('Partie {n}', {n: g.round}), i18n('{n} joueurs', {n: s.n})].join(' · '));
                let lines = '';
                E.PTS.forEach((pt, i) => E.ADJ[i].forEach(j => { if (j > i) { const q = E.PTS[j]; lines += `<line x1="${pt.x + 0.5}" y1="${pt.y + 0.5}" x2="${q.x + 0.5}" y2="${q.y + 0.5}"/>`; } }));
                const homeOf = {}; s.seats.forEach((h, p) => { homeOf[E.HOMES[h]] = p; });
                const pts = E.PTS.map((pt, i) => {
                    if (pt.home && homeOf[i] == null) return '';
                    const o = E.occupant(s, i), hp = homeOf[i];
                    let inner = '', label;
                    if (pt.home) {
                        const n = s.pawns[hp].filter(x => x < 0).length;
                        inner = `<span class="jbr-home" style="--pc:${esc(color(hp))}">${n ? `<span class="jbr-pc" style="--pc:${esc(color(hp))}"></span><b>${n}</b>` : ''}</span>`;
                        label = i18n('La maison de {name} : {n} pions', {name: nameOf(hp), n});
                    } else if (o) { inner = `<span class="jbr-pc" style="--pc:${esc(color(o.p))}"></span>`; label = i18n('Un pion de {name}', {name: nameOf(o.p)}); }
                    else if (bars.has(i)) { inner = '<span class="jbr-bar"></span>'; label = i18n('Une barricade'); }
                    else if (i === E.GOAL) { inner = '<span class="jbr-goal">🏁</span>'; label = i18n('L’arrivée'); }
                    else label = i18n('Point libre');
                    const isSel = sel != null && ((pt.home && hp === s.turn && s.pawns[s.turn][sel] < 0) || (!pt.home && s.pawns[s.turn][sel] === i));
                    const canPick = pt.home ? hp === s.turn && homeK >= 0 && movable.has(homeK) : o && o.p === s.turn && movable.has(o.k);
                    const cls = ['jbr-pt', pt.home ? 'is-home' : '', i === E.GOAL ? 'is-goal' : '', isSel ? 'is-sel' : '', canPick ? 'is-mov' : '', dest.has(i) ? 'is-to' : '', spots.has(i) ? 'is-spot' : '', s.lastCap?.at === i ? 'is-last' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-pt="${i}" data-x="${pt.x}" data-y="${pt.y}" style="--x:${pt.x};--y:${pt.y}" aria-label="${esc(label)}">${inner}${dest.has(i) || spots.has(i) ? '<span class="jbr-dot"></span>' : ''}</button>`;
                }).join('');
                let msg;
                if (over()) msg = `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(s.winner)}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else if (!human(s.turn)) msg = esc(i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                else msg = esc(s.phase === 'roll' ? i18n('{name} : lance le dé.', {name: nameOf(s.turn)}) : s.phase === 'place' ? i18n('{name} : touche le point où reposer la barricade.', {name: nameOf(s.turn)}) : i18n('{name} : avance un pion de {n} points.', {name: nameOf(s.turn), n: s.die}));
                const die = s.phase === 'move' ? s.die : s.lastDie || 0;
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: color(i), ai: p.ai, on: !over() && s.turn === i, extra: P2().famBadge(api, g.fams?.[i], c.fam)})))}
                  <div class="goose-game-layout jbr"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jbr-board ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Le plateau de la course'))}"><svg class="jbr-lines" viewBox="0 0 ${E.W} ${E.H}" aria-hidden="true">${lines}</svg>${pts}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      <div class="jbr-die">${die ? `<span class="jbr-dice" aria-label="${esc(i18n('Le dé : {n}', {n: die}))}">${P2().dieSvg(die)}</span>` : ''}
                        ${playable && s.phase === 'roll' ? `<button type="button" class="button" data-jbr-roll>🎲 ${esc(i18n('Lancer le dé'))}</button>` : ''}</div>
                      ${g.news ? `<p class="jf-small jpe-news">🚧 ${esc(g.news)}</p>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, le joueur suivant commence.'))}</p>` : ''}
                      ${c.players.filter(p => !p.ai).length === 1 && c.players.find(p => p.ai) ? Pl.records.html('barricades', `ia-${c.players.find(p => p.ai).ai}-${s.n}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[c.players.find(p => p.ai).ai], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche un de tes pions (ou ta maison) puis un point marqué. Clavier : flèches, Entrée. ⌘Z annule, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jbr-board');
                P2().pointNav(board, api.signal, '[data-pt]');
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-pt]'); if (!b || !playable) return;
                    const i = Number(b.dataset.pt);
                    if (s.phase === 'place') { if (spots.has(i)) place(i); return; }
                    if (s.phase !== 'move') return;
                    if (dest.has(i)) { move(sel, i); return; }
                    const pt = E.PTS[i];
                    const k = pt.home ? (homeOf[i] === s.turn ? homeK : -1) : s.pawns[s.turn].indexOf(i);
                    if (k >= 0 && movable.has(k)) { sel = sel === k ? null : k; draw(); return; }
                    if (k >= 0) api.toast?.(i18n('Ce pion ne peut pas avancer de {n}.', {n: s.die}));
                }, {signal: api.signal});
                host.querySelector('[data-jbr-roll]')?.addEventListener('click', roll, {signal: api.signal});
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
