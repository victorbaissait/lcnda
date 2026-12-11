/* LCNDA — ✡ Dames chinoises (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-halma-moteur.js).
 * Le plateau en étoile (121 trous), 2, 3, 4 ou 6 joueurs (des personnes et des ordinateurs), pas simples ou sauts en chaîne.
 * Chaque joueur peut porter un ancêtre (son prénom ou son portrait, sur ses pions).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, H = () => window.LCNDA_HALMA, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = c => `<p>${i18n('Le plateau est une <b>étoile à six branches</b>. Chacun part de sa pointe avec <b>10 pions</b> et doit les amener tous dans la <b>pointe d’en face</b>.')}</p>
        <ul><li>${i18n('<b>Un pas</b> : un pion avance vers un trou voisin libre (six directions).')}</li>
        <li>${i18n('<b>Un saut</b> : un pion saute par-dessus un pion voisin (le sien ou celui d’un autre) vers le trou libre juste derrière. On peut <b>enchaîner les sauts</b> dans le même tour, dans tous les sens. On ne prend jamais de pion.')}</li>
        <li>${i18n('Un tour, c’est un pas <b>ou</b> une suite de sauts, pas les deux.')}</li>
        ${c.noStay ? `<li>${i18n('On peut traverser la pointe d’un autre joueur, mais pas s’y arrêter.')}</li>` : ''}
        <li>${i18n('<b>Gagne</b> le premier qui remplit la pointe d’en face. Un pion d’un autre resté chez lui dans cette pointe ne l’empêche pas de gagner.')}</li>
        ${c.toEnd ? `<li>${i18n('On joue jusqu’au bout : les autres continuent pour les places suivantes.')}</li>` : ''}</ul>
        <p>${i18n('<b>Jouer</b> : touche un de tes pions puis un trou marqué (ou glisse-le) ; le chemin des sauts se fait tout seul. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'halma', short: 'Dames chinoises', icon: '✡', label: '✡ Dames chinoises', title: 'Dames chinoises', eyebrow: 'DAMES CHINOISES',
        desc: 'Le plateau en étoile : amène tes 10 pions dans la pointe d’en face, en sautant par-dessus les autres. De 2 à 6 joueurs, personnes ou ordinateurs.',
        rulesHint: '2, 3, 4 ou 6 joueurs. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : L’étoile du dimanche', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 6, def: 2},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({hints: 3, fam: '', noStay: false, toEnd: false}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam), noStay: !!c.noStay, toEnd: !!c.toEnd}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            ${P2().famField(c, h)}
            <div class="jf-checks">${h.toggle('data-jph-nostay', c.noStay, i18n('⛔ Pas d’arrêt dans la pointe des autres'))}${h.toggle('data-jph-toend', c.toEnd, i18n('🏁 Jouer jusqu’au bout (2e, 3e place…)'))}</div>
            <p class="muted jf-small">${h.esc(i18n('2, 3, 4 ou 6 joueurs (pas 5) : ajoute ou retire des joueurs plus bas.'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.matches('[data-jph-nostay]')) c.noStay = t.checked; if (t.matches('[data-jph-toend]')) c.toEnd = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            if (!H().SEATS[c.players.length]) return {error: i18n('Les dames chinoises se jouent à 2, 3, 4 ou 6 joueurs (pas à 5).')};
            const s = H().create(c.players.length, {noStay: c.noStay, toEnd: c.toEnd});
            const fams = await P2().famPick(c.seed, c.players.length, c.fam);
            return {s, hist: [], fams, hintsLeft: c.hints, round: 1, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = H();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, hint = null, sel = -1, lastMsg = '';
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'halma', title: 'Dames chinoises', rulesHtml: () => RULES(c),
                canUndo: () => g.hist.length > 0 && c.players.some(p => !p.ai), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (e.key === 'Escape' && sel >= 0) { sel = -1; draw(); return true; } return false; },
                menu: () => [over() ? null : {icon: '🏳', label: 'Abandonner', danger: true, run: resign}].filter(Boolean),
            });
            function end() {
                sh.settle(); g.finished = true; const w = g.s.ranks[0];
                g.status = i18n('{name} a gagné', {name: nameOf(w)});
                const humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
                if (humans.length === 1) { const me = humans[0], res = w === me ? 'w' : 'l', n = Math.ceil(g.s.ply / c.players.length); if (Pl.records.add('halma', `${c.players.length}j`, res, res === 'w' ? {v: n, label: i18n('gagné en {n} coups', {n}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function play(m) {
                sh.settle(); hint = null; sel = -1;
                g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 300) g.hist.shift();
                if (!E.play(g.s, m)) { g.hist.pop(); draw(); return; }
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                do { g.s = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(g.s.turn));
                g.finished = false; hint = null; sel = -1; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                const m = E.bestMove(E.clone(g.s), {level: 'difficile'}); if (!m) return;
                g.hintsLeft--; hint = m; sel = -1; api.save(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : c.players.findIndex(p => !p.ai);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return;
                const rest = [...Array(g.s.n).keys()].filter(q => q !== side && !g.s.ranks.includes(q)).sort((a, b) => E.progress(g.s, a) - E.progress(g.s, b));
                g.s.ranks.push(...rest, side); g.s.over = true; g.s.reason = 'abandon'; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const m = E.bestMove(E.clone(g.s), {level});
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused || !m) { draw(); return; } play(m); }, Pl.calm() ? 0 : 220);
                }, Pl.calm() ? 30 : 260);
            }
            const X = i => E.CELLS[i].q + E.CELLS[i].r / 2, Y = i => E.CELLS[i].r;
            const focusCell = i => { const b = host.querySelector(`.jph-board [data-h="${i}"]`); if (b) { host.querySelectorAll('.jph-board [data-h]').forEach(x => { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } };
            function tap(i, legal) {
                if (over() || busy || sh.paused || !human(g.s.turn)) return;
                if (g.s.b[i] === g.s.turn) { if (legal.some(m => m.from === i)) { sel = sel === i ? -1 : i; draw(); focusCell(i); } else api.toast?.(i18n('Ce pion ne peut pas bouger.')); return; }
                if (sel >= 0) { const m = legal.find(x => x.from === sel && x.to === i); if (m) { play(m); return; } sel = -1; draw(); focusCell(i); }
            }
            function draw() {
                const s = g.s, turnHuman = !over() && human(s.turn) && !busy && !sh.paused, legal = turnHuman ? E.legal(s) : [];
                const dests = new Map(sel >= 0 ? legal.filter(m => m.from === sel).map(m => [m.to, m]) : []), movable = new Set(sel < 0 ? legal.map(m => m.from) : []);
                const last = s.last, lastPath = new Set(last ? [last.from, ...last.path] : []);
                const owner = {}; s.seats.forEach((k, p) => { owner[k] = p; });
                const fam = p => g.fams?.[p];
                api.sub([i18n('{n} joueurs', {n: s.n}), c.players.map((p, i) => nameOf(i)).join(', ')].join(' · '));
                const holes = E.CELLS.map((cell, i) => {
                    const v = s.b[i], reg = E.REGION[i], home = owner[reg], tgt = owner[E.target(reg)];
                    const tint = home != null ? c.players[home].color : tgt != null ? c.players[tgt].color : '';
                    const cls = ['jph-h', reg >= 0 ? 'is-tri' : '', home != null ? 'is-home' : tgt != null ? 'is-goal' : '', sel === i ? 'is-sel' : '', dests.has(i) ? 'is-to' : '', movable.has(i) ? 'is-mov' : '', lastPath.has(i) ? 'is-last' : '', hint && (hint.from === i || hint.to === i) ? 'is-hint' : ''].filter(Boolean).join(' ');
                    const x = X(i), y = Y(i);
                    return `<button type="button" class="${cls}" data-h="${i}" data-x="${x * 2}" data-y="${y}" data-r="${y}" data-c="${x * 2}" style="--x:${x};--y:${y};${tint ? `--tc:${esc(tint)}` : ''}" aria-label="${esc(v >= 0 ? i18n('Pion de {name}', {name: nameOf(v)}) : i18n('Trou libre'))}${dests.has(i) ? esc(i18n(' (case possible)')) : ''}">${v >= 0 ? `<span class="jph-pc" style="--pc:${esc(c.players[v].color)}" aria-hidden="true">${P2().famFace(api, fam(v), c.fam, 18)}</span>` : ''}${dests.has(i) ? `<i class="jph-dot ${dests.get(i).jump ? 'is-jump' : ''}" aria-hidden="true"></i>` : ''}</button>`;
                }).join('');
                const pathSvg = last && last.path.length ? `<svg class="jph-path" viewBox="-6.5 -7.428 13 14.856" preserveAspectRatio="none" aria-hidden="true"><polyline points="${[last.from, ...last.path].map(i => `${X(i)},${Y(i) * 0.866}`).join(' ')}"/></svg>` : '';
                let msg;
                if (over()) msg = `🏆 ${esc(i18n('{name} a gagné !', {name: nameOf(s.ranks[0])}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(s.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                const left = p => Math.max(0, E.progress(s, p) - E.MIN_LEFT);
                const humans = c.players.filter(p => !p.ai).length;
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && s.turn === i, out: s.ranks.includes(i) && !over(), extra: `${P2().famBadge(api, fam(i), c.fam)}${s.ranks.includes(i) ? `<small>${esc(i18n('{n}e', {n: s.ranks.indexOf(i) + 1}))}</small>` : ''}`})))}
                  <div class="goose-game-layout jph"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jph-board ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Le plateau en étoile'))}">${pathSvg}${holes}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      <ol class="jph-left" aria-label="${esc(i18n('Le chemin qui reste'))}">${c.players.map((p, i) => `<li class="${s.turn === i && !over() ? 'is-on' : ''}"><i style="--pc:${esc(p.color)}"></i>${esc(nameOf(i))}<span>${s.ranks.includes(i) ? `🏁 ${esc(i18n('{n}e', {n: s.ranks.indexOf(i) + 1}))}` : esc(i18n('encore {n} pas', {n: left(i)}))}</span></li>`).join('')}</ol>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle partie.'))}</p>` : ''}
                      ${humans === 1 ? Pl.records.html('halma', `${c.players.length}j`, i18n('Contre l’ordinateur')) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche un de tes pions puis un trou marqué (ou glisse-le). Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jph-board');
                P2().pointNav(board, api.signal, '[data-h]');
                if (sel >= 0) focusCell(sel);
                board.addEventListener('click', e => { if (Pl.justDropped(board)) return; const b = e.target.closest('[data-h]'); if (b) tap(Number(b.dataset.h), legal); }, {signal: api.signal});
                Pl.boardPointer(board, api.signal, {
                    canPick: b => turnHuman && legal.some(m => m.from === Number(b.dataset.h)),
                    pick: b => { sel = Number(b.dataset.h); b.classList.add('is-sel'); },
                    drop: b => tap(Number(b.dataset.h), legal),
                });
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
