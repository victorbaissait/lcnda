/* LCNDA — 🔳 Jeu du moulin (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-moulin-moteur.js).
 * Pose, déplacement, vol à 3 pions (au choix), moulin = on retire un pion à l'autre. Jeu à 9 pions, ou à 12 avec les diagonales.
 * À deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur (prénom ou portrait) si on veut.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const J = () => window.LCNDA_JEUX_FAMILLE, M = () => window.LCNDA_MOULIN, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const REASONS = {pions: 'l’autre n’a plus que 2 pions', bloque: 'l’autre ne peut plus bouger', plein: 'le plateau est plein', repetition: 'la même position trois fois', cinquante: '50 coups chacun sans prise', abandon: 'abandon'};
    const RULES = c => `<p>${i18n('Chacun a <b>{n} pions</b>. Le plateau a 24 points reliés par des lignes.', {n: c.men})}</p>
        <ul><li>${i18n('<b>Pose</b> : chacun son tour, on pose un pion sur un point libre, jusqu’à ce que tous les pions soient posés.')}</li>
        <li>${i18n('<b>Déplacement</b> : ensuite, on fait glisser un de ses pions vers un point voisin libre, le long d’une ligne.')}</li>
        ${c.fly ? `<li>${i18n('<b>Vol</b> : quand il ne reste que 3 pions à un joueur, ils peuvent sauter sur n’importe quel point libre.')}</li>` : ''}
        <li>${i18n('<b>Moulin</b> : trois de ses pions alignés sur une ligne. À chaque moulin fait (en posant ou en bougeant), on <b>retire un pion</b> à l’autre, pris hors de ses moulins s’il en a ailleurs.')}</li>
        ${c.men === 12 ? `<li>${i18n('<b>Jeu à 12</b> : les diagonales comptent aussi (lignes et moulins) ; si le plateau est plein après la pose, la partie est nulle.')}</li>` : ''}
        <li>${i18n('<b>On perd</b> avec moins de 3 pions, ou quand on ne peut plus bouger. <b>Nulle</b> : la même position trois fois, ou 50 coups chacun sans prise.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche un point pour poser ; pour bouger, touche un pion puis sa place (ou glisse-le). Après un moulin, touche le pion à retirer. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'moulin', short: SENS('Moulin', 'morris'), icon: '🔳', label: '🔳 Jeu du moulin', title: 'Jeu du moulin', eyebrow: 'JEU DU MOULIN',
        desc: 'Les mérelles : pose tes pions, fais glisser, aligne-en trois (un moulin) pour retirer un pion à l’autre. À deux ou contre l’ordinateur.',
        rulesHint: 'Trois pions alignés : un moulin, on retire un pion à l’autre. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le moulin de grand-père', fieldsTitle: 'Le plateau et les règles',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({men: 9, fly: true, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, men: Number(c.men) === 12 ? 12 : 9, fly: c.fly !== false, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        ready: [{k: 'neuf', name: 'Le moulin à 9 pions', hint: 'Le jeu classique, vol à 3 pions', cfg: {men: 9, fly: true}},
            {k: 'douze', name: 'Le moulin à 12 pions', hint: 'Avec les diagonales', cfg: {men: 12, fly: true}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les pions'))}</span>${h.seg('men', [[9, h.esc(i18n('9 pions'))], [12, h.esc(i18n('12 pions (avec diagonales)'))]], c.men)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            ${P2().famField(c, h)}
            <div class="jf-checks">${h.toggle('data-jpo-fly', c.fly, i18n('🕊 Vol à 3 pions (sauter n’importe où)'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'men') c.men = Number(v) === 12 ? 12 : 9; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.matches('[data-jpo-fly]')) c.fly = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('○ Blancs (commence)') : i18n('● Noirs')}</span>${P().levelSelect(p)}`,
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const round = (prev?.round || 0) + 1, s = M().create(c.men, {fly: c.fly});
            s.turn = (round - 1) % 2; s.keys = [];
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s, hist: [], fams, hintsLeft: c.hints, round, ms: 0, finished: false, last: null, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = M();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, hint = null, sel = -1, pend = null, lastMsg = '';
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'moulin', title: 'Jeu du moulin', rulesHtml: () => RULES(c),
                canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (e.key === 'Escape' && (sel >= 0 || pend)) { sel = -1; pend = null; draw(); return true; } return false; },
                menu: () => [over() ? null : {icon: '🤝', label: c.players.some(p => p.ai) ? i18n('Proposer la nulle') : i18n('Nulle d’un commun accord'), run: offerDraw},
                    over() ? null : {icon: '🏳', label: 'Abandonner', danger: true, run: resign}].filter(Boolean),
            });
            function end() {
                sh.settle(); g.finished = true; const w = g.s.winner;
                g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null) { const me = 1 - ai, res = w < 0 ? 'd' : w === me ? 'w' : 'l', n = Math.ceil(g.hist.length / 2); if (Pl.records.add('moulin', `ia-${c.players[ai].ai}-${c.men}`, res, res === 'w' ? {v: n, label: i18n('gagné en {n} coups', {n}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function play(m) {
                sh.settle(); hint = null; sel = -1; pend = null;
                g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 400) g.hist.shift();
                const p = g.s.turn;
                if (!E.play(g.s, m)) { g.hist.pop(); draw(); return; }
                g.last = {p, ...m};
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                do { g.s = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(g.s.turn));
                g.finished = false; g.last = null; hint = null; sel = -1; pend = null; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                const m = E.bestMove(E.clone(g.s), {level: 'moyen'}); if (!m) return;
                g.hintsLeft--; hint = m; sel = -1; pend = null; api.save(); draw();
            }
            function offerDraw() {
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null && E.evaluate(g.s, ai) > 60) return api.toast?.(i18n('🤖 L’ordinateur refuse la nulle : il croit encore pouvoir gagner.'));
                g.s.over = true; g.s.winner = -1; g.s.reason = 'accord'; end(); draw();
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
                    const m = E.bestMove(E.clone(g.s), {level});
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused || !m) { draw(); return; } play(m); }, Pl.calm() ? 0 : 260);
                }, Pl.calm() ? 30 : 300);
            }
            /** toucher un point */
            function tap(i, legal) {
                if (over() || busy || sh.paused || !human(g.s.turn)) return;
                const s = g.s, me = s.turn + 1;
                if (pend) { const m = legal.find(x => x.from === pend.from && x.to === pend.to && x.cap === i); if (m) play(m); else api.toast?.(i18n('Touche un pion de l’autre à retirer (hors de ses moulins s’il en a ailleurs).')); return; }
                const ph = E.phase(s);
                if (ph === 'pose') { const ms = legal.filter(m => m.to === i); if (!ms.length) return; if (ms.length === 1 && ms[0].cap < 0) { play(ms[0]); return; } pend = {from: -1, to: i}; draw(); return; }
                if (s.b[i] === me) { if (legal.some(m => m.from === i)) { sel = sel === i ? -1 : i; draw(); focusPt(i); } else api.toast?.(i18n('Ce pion ne peut pas bouger.')); return; }
                if (sel >= 0) {
                    const ms = legal.filter(m => m.from === sel && m.to === i);
                    if (!ms.length) { sel = -1; draw(); return; }
                    if (ms.length === 1 && ms[0].cap < 0) { play(ms[0]); return; }
                    pend = {from: sel, to: i}; sel = -1; draw();
                }
            }
            const focusPt = i => { const b = host.querySelector(`.jpo-board [data-pt="${i}"]`); if (b) { host.querySelectorAll('.jpo-board [data-pt]').forEach(x => { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } };
            function draw() {
                const s = g.s, G = E.geo(s), turnHuman = !over() && human(s.turn) && !busy && !sh.paused, legal = turnHuman ? E.legal(s) : [], ph = E.phase(s);
                const caps = new Set(pend ? legal.filter(m => m.from === pend.from && m.to === pend.to && m.cap >= 0).map(m => m.cap) : []);
                const targets = new Set(pend ? [] : ph === 'pose' ? legal.map(m => m.to) : sel >= 0 ? legal.filter(m => m.from === sel).map(m => m.to) : []);
                const movable = new Set(!pend && ph !== 'pose' && sel < 0 ? legal.map(m => m.from) : []);
                const fam = p => g.fams?.[p], lt = g.last;
                api.sub([i18n('Partie {n}', {n: g.round}), c.men === 12 ? i18n('Moulin à 12 pions') : i18n('Moulin à 9 pions'), i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)})].join(' · '));
                const lines = [];
                for (let k = 0; k < 3; k++) { const d = 3 - k; lines.push(`<rect x="${3 - d}" y="${3 - d}" width="${2 * d}" height="${2 * d}"/>`); }
                lines.push('<line x1="3" y1="0" x2="3" y2="2"/><line x1="3" y1="4" x2="3" y2="6"/><line x1="0" y1="3" x2="2" y2="3"/><line x1="4" y1="3" x2="6" y2="3"/>');
                if (c.men === 12) lines.push('<line x1="0" y1="0" x2="2" y2="2"/><line x1="6" y1="0" x2="4" y2="2"/><line x1="0" y1="6" x2="2" y2="4"/><line x1="6" y1="6" x2="4" y2="4"/>');
                const pts = s.b.map((v, i) => {
                    const [x, y] = E.pos(i), p = v - 1;
                    const cls = ['jpo-pt', v ? 'has-pc' : '', sel === i ? 'is-sel' : '', targets.has(i) ? 'is-to' : '', movable.has(i) ? 'is-mov' : '', caps.has(i) ? 'is-cap' : '', pend && pend.to === i ? 'is-sel' : '', lt && (lt.to === i || lt.from === i) ? 'is-last' : '', hint && (hint.to === i || hint.from === i || hint.cap === i) ? 'is-hint' : '', v && E.inMill(s, i) ? 'in-mill' : ''].filter(Boolean).join(' ');
                    const label = v ? i18n('Point {n} : pion de {name}', {n: i + 1, name: nameOf(p)}) : i18n('Point {n} : libre', {n: i + 1});
                    return `<button type="button" class="${cls}" data-pt="${i}" data-x="${x}" data-y="${y}" data-r="${y}" data-c="${x}" style="--x:${x};--y:${y}" aria-label="${esc(label)}${targets.has(i) ? esc(i18n(' (case possible)')) : ''}${caps.has(i) ? esc(i18n(' (à retirer)')) : ''}">${v ? `<span class="jpo-pc ${p ? 'is-b' : 'is-w'}" aria-hidden="true">${P2().famFace(api, fam(p), c.fam, 24)}</span>` : ''}${targets.has(i) ? '<i class="jpo-dot" aria-hidden="true"></i>' : ''}</button>`;
                }).join('');
                const hand = p => (s.hand[p] ? `<span class="jpo-hand" aria-label="${esc(i18n('{n} pions à poser', {n: s.hand[p]}))}">${Array.from({length: s.hand[p]}, () => `<i class="${p ? 'is-b' : 'is-w'}"></i>`).join('')}</span>` : '');
                let msg;
                if (over()) msg = s.winner >= 0 ? `🏆 ${esc(i18n('{name} gagne ({why}) !', {name: nameOf(s.winner), why: i18n(REASONS[s.reason] || s.reason)}))}` : `🤝 ${esc(s.reason === 'accord' ? i18n('Nulle d’un commun accord') : i18n('Partie nulle : {why}.', {why: i18n(REASONS[s.reason] || s.reason)}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else if (!human(s.turn)) msg = esc(i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                else msg = `${esc(i18n('À {name} de jouer', {name: nameOf(s.turn)}))} — <b>${esc(pend ? i18n('Moulin ! Touche un pion à retirer.') : ph === 'pose' ? i18n('pose un pion ({n} à poser)', {n: s.hand[s.turn]}) : ph === 'vol' ? i18n('3 pions : tu peux sauter n’importe où') : i18n('fais glisser un pion'))}</b>`;
                const capNews = lt && lt.cap >= 0 ? i18n('Moulin de {name} : un pion de {other} est retiré.', {name: nameOf(lt.p), other: nameOf(1 - lt.p)}) : '';
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: `${p ? '●' : '○'} ${nameOf(p)}`, color: p ? '#1d1d1d' : '#f4f1ea', ai: c.players[p].ai, on: !over() && s.turn === p, extra: `${P2().famBadge(api, fam(p), c.fam)}<small>${esc(api.plural(E.count(s, p), 'pion'))}${s.hand[p] ? ` · ${esc(i18n('{n} à poser', {n: s.hand[p]}))}` : ''}</small>`})))}
                  <div class="goose-game-layout jpo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpo-wrap ${sh.paused ? 'jp-hide' : ''}">${hand(1)}
                    <div class="jpo-board" role="group" aria-label="${esc(i18n('Le plateau du moulin'))}"><svg class="jpo-lines" viewBox="-0.5 -0.5 7 7" aria-hidden="true"><g transform="translate(0 0)">${lines.join('')}</g></svg>${pts}</div>
                    ${hand(0)}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${capNews ? `<p class="jf-small jpe-news">⚔️ ${esc(capNews)}</p>` : ''}
                      ${pend ? `<button type="button" class="button small secondary" data-jpo-cancel>${esc(i18n('Changer de coup'))}</button>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, l’autre commence.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html('moulin', `ia-${aiLevel}-${c.men}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche un point pour poser, ou un pion puis sa place (ou glisse-le). Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jpo-board');
                P2().pointNav(board, api.signal, '[data-pt]');
                if (sel >= 0 || pend) focusPt(pend ? pend.to : sel);
                host.querySelector('[data-jpo-cancel]')?.addEventListener('click', () => { pend = null; draw(); }, {signal: api.signal});
                board.addEventListener('click', e => { if (Pl.justDropped(board)) return; const b = e.target.closest('[data-pt]'); if (b) tap(Number(b.dataset.pt), legal); }, {signal: api.signal});
                Pl.boardPointer(board, api.signal, {
                    canPick: b => turnHuman && !pend && ph !== 'pose' && legal.some(m => m.from === Number(b.dataset.pt)),
                    pick: b => { sel = Number(b.dataset.pt); b.classList.add('is-sel'); },
                    drop: b => tap(Number(b.dataset.pt), legal),
                });
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
