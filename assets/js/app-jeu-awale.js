/* LCNDA — 🌰 Awalé (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-awale-moteur.js).
 * Règles « abapa » : semis, prises de 2 ou 3 graines (en remontant), interdiction d'affamer l'autre, grand chelem sans prise.
 * À deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur (prénom ou portrait) si on veut.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, A = () => window.LCNDA_AWALE, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const REASONS = {majorite: 'plus de la moitié des graines', egalite: '24 graines chacun', nourrir: 'l’autre ne peut plus être nourri : chacun ramasse ses graines', vide: 'plus de graine à jouer : chacun ramasse ses graines', repetition: 'la même position trois fois : chacun ramasse ses graines'};
    const RULES = () => `<p>${i18n('Le plateau a <b>deux rangées de 6 trous</b> avec <b>4 graines</b> dans chacun. Ta rangée est celle du bas ; on tourne dans le sens inverse des aiguilles d’une montre (vers la droite en bas, vers la gauche en haut).')}</p>
        <ul><li>${i18n('<b>Semer</b> : prends toutes les graines d’un de tes trous et pose-les une par une dans les trous suivants. Avec 12 graines ou plus, on saute le trou de départ.')}</li>
        <li>${i18n('<b>Prendre</b> : si ta dernière graine tombe chez l’autre et y fait <b>2 ou 3 graines</b>, tu les prends, puis celles du trou d’avant s’il en a aussi 2 ou 3 (chez l’autre), et ainsi de suite.')}</li>
        <li>${i18n('<b>Ne pas affamer</b> : si l’autre n’a plus de graine, tu dois jouer un coup qui lui en donne. Un coup qui prendrait toutes ses graines (grand chelem) se joue, mais ne prend rien.')}</li>
        <li>${i18n('<b>Fin</b> : on gagne avec <b>25 graines</b> ou plus (24 partout : nulle). Si un joueur ne peut plus nourrir l’autre, ou si la même position revient trois fois, chacun ramasse les graines de son côté.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche un de tes trous. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'awale', short: 'Awalé', icon: '🌰', label: '🌰 Awalé', title: 'Awalé', eyebrow: 'AWALÉ',
        desc: 'Le jeu de semailles d’Afrique de l’Ouest (règles abapa) : sème, prends 2 ou 3 graines, ne laisse jamais l’autre sans graine. À deux ou contre l’ordinateur.',
        rulesHint: 'Prends 2 ou 3 graines chez l’autre. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : L’awalé du jardin', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('⬇ La rangée du bas') : i18n('⬆ La rangée du haut')}</span>${P().levelSelect(p)}`,
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const s = A().create(), round = (prev?.round || 0) + 1;
            s.turn = (round - 1) % 2; s.keys = [];
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s, hist: [], fams, hintsLeft: c.hints, round, ms: 0, finished: false, lastMove: null, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = A();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, hint = null, lastMsg = '';
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'awale', title: 'Awalé', rulesHtml: RULES,
                canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => [over() ? null : {icon: '🏳', label: 'Abandonner', danger: true, run: resign}].filter(Boolean),
            });
            function end() {
                sh.settle(); g.finished = true;
                const w = g.s.winner;
                g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null) { const me = 1 - ai, res = w < 0 ? 'd' : w === me ? 'w' : 'l'; if (Pl.records.add('awale', `ia-${c.players[ai].ai}`, res, res === 'w' ? {v: g.s.store[me], label: i18n('{n} graines', {n: g.s.store[me]})} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function play(i) {
                sh.settle(); hint = null;
                g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 300) g.hist.shift();
                const p = g.s.turn, r = E.play(g.s, i); if (!r.ok) { g.hist.pop(); return; }
                g.lastMove = {p, from: i, sown: r.sown, caps: r.caps, got: r.caps.length ? g.s.store[p] - JSON.parse(g.hist.at(-1)).store[p] : 0, slam: r.slam};
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                do { g.s = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(g.s.turn));
                g.finished = false; g.lastMove = null; hint = null; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                const i = E.bestMove(E.clone(g.s), {level: 'moyen'}); if (i == null) return;
                g.hintsLeft--; hint = i; api.save(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; g.s.over = true; g.s.winner = 1 - side; g.s.reason = 'abandon'; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const i = E.bestMove(E.clone(g.s), {level});
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused || i == null) { draw(); return; } play(i); }, Pl.calm() ? 0 : 300);
                }, Pl.calm() ? 30 : 320);
            }
            const seedDots = n => (n > 15 ? '' : Array.from({length: n}, (_, k) => `<i style="--k:${k}"></i>`).join(''));
            function draw() {
                const s = g.s, legal = new Set(over() || busy || sh.paused || !human(s.turn) ? [] : E.legal(s)), lm = g.lastMove;
                const fam = p => g.fams?.[p];
                api.sub([i18n('Partie {n}', {n: g.round}), i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)})].join(' · '));
                const pit = (i, y, x) => {
                    const n = s.pits[i], own = i < 6 ? 0 : 1;
                    const cls = ['jpa-pit', legal.has(i) ? 'is-ok' : '', lm?.sown.includes(i) ? 'is-sown' : '', lm?.from === i ? 'is-from' : '', lm?.caps.includes(i) ? 'is-cap' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-pit="${i}" data-x="${x}" data-y="${y}" aria-label="${esc(i18n('Trou {n} de {name} : {k} graines', {n: own ? 12 - i : i + 1, name: nameOf(own), k: n}))}" ${legal.has(i) ? '' : 'aria-disabled="true"'}><span class="jpa-seeds" aria-hidden="true">${seedDots(n)}</span><b>${n}</b></button>`;
                };
                const store = p => `<div class="jpa-store ${!over() && s.turn === p ? 'is-on' : ''}" aria-label="${esc(i18n('Le grenier de {name} : {k} graines', {name: nameOf(p), k: s.store[p]}))}"><small>${P2().famBadge(api, fam(p), c.fam, 26)}${esc(nameOf(p))}</small><b>${s.store[p]}</b></div>`;
                let msg;
                if (over()) msg = s.winner >= 0 ? `🏆 ${esc(i18n('{name} gagne ({why}) !', {name: nameOf(s.winner), why: i18n(REASONS[s.reason] || (s.reason === 'abandon' ? 'abandon' : s.reason))}))}` : `🤝 ${esc(i18n('Partie nulle : {why}.', {why: i18n(REASONS[s.reason] || s.reason)}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(s.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                const news = lm ? (lm.slam ? i18n('Grand chelem : {name} aurait tout pris, il ne prend rien.', {name: nameOf(lm.p)}) : lm.got ? i18n('{name} prend {n} graines.', {name: nameOf(lm.p), n: lm.got}) : '') : '';
                const starving = !over() && E.sideSum(s, 1 - s.turn) === 0 ? i18n('{name} n’a plus de graine : il faut lui en donner.', {name: nameOf(1 - s.turn)}) : '';
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: c.players[p].color, ai: c.players[p].ai, on: !over() && s.turn === p, score: s.store[p], extra: P2().famBadge(api, fam(p), c.fam)})))}
                  <div class="goose-game-layout jpa"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpa-board ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Le plateau d’awalé'))}">
                      ${store(1)}<div class="jpa-rows"><div class="jpa-row">${[11, 10, 9, 8, 7, 6].map((i, x) => pit(i, 0, x)).join('')}</div><div class="jpa-row">${[0, 1, 2, 3, 4, 5].map((i, x) => pit(i, 1, x)).join('')}</div></div>${store(0)}
                    </div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">🌰 ${esc(news)}</p>` : ''}
                      ${starving ? `<p class="jf-small jpe-news">⚠️ ${esc(starving)}</p>` : ''}
                      <p class="jf-small">${esc(i18n('Graines sur le plateau : {n}', {n: s.pits.reduce((a, b) => a + b, 0)}))}</p>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, l’autre commence.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html('awale', `ia-${aiLevel}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche un de tes trous pour semer. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jpa-board');
                P2().pointNav(board, api.signal, '[data-pit]');
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-pit]'); if (!b) return;
                    const i = Number(b.dataset.pit);
                    if (legal.has(i)) { play(i); return; }
                    if (!over() && human(g.s.turn) && !busy && (i < 6 ? 0 : 1) === g.s.turn) api.toast?.(g.s.pits[i] ? i18n('Ce coup laisserait l’autre sans graine : il faut le nourrir.') : i18n('Ce trou est vide.'));
                }, {signal: api.signal});
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
