/* LCNDA — ⬢ Fanorona (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-plateau3-fanorona-moteur.js).
 * Le jeu traditionnel de Madagascar : prises par approche et par éloignement, prises en chaîne. À deux sur le même écran ou contre
 * l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur (prénom ou portrait) si on veut.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, F = () => window.LCNDA_FANORONA, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const RULES = () => `<p>${i18n('Le plateau a <b>5 × 9 points</b> reliés par des lignes ; les diagonales ne partent que de certains points. Chacun a <b>22 pions</b> ; seul le point du centre est libre au départ. Les blancs (en bas) commencent.')}</p>
        <ul><li>${i18n('<b>Avancer</b> : un pion va sur un point voisin libre, le long d’une ligne.')}</li>
        <li>${i18n('<b>Prise par approche</b> : on arrive juste devant un pion de l’autre, dans le sens du pas. Il est pris, avec tous ceux qui le suivent sur la même ligne sans trou.')}</li>
        <li>${i18n('<b>Prise par éloignement</b> : on s’écarte d’un pion de l’autre collé au point de départ, dans le sens opposé. Il est pris, avec ceux qui le suivent. Si les deux prises sont possibles, on choisit.')}</li>
        <li>${i18n('<b>Prendre est obligatoire.</b> Après une prise, le même pion peut continuer (prises en chaîne), mais jamais deux fois de suite dans la même direction, ni en repassant par un point déjà touché pendant ce tour. On peut s’arrêter quand on veut.')}</li>
        <li>${i18n('On gagne quand l’autre n’a plus de pion ou ne peut plus bouger. 40 tours de suite sans prise : partie nulle.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche un de tes pions puis un point marqué. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'fanorona', short: 'Fanorona', icon: '⬢', label: '⬢ Fanorona', title: 'Fanorona', eyebrow: 'FANORONA',
        desc: 'Le jeu traditionnel de Madagascar : prends les pions de l’autre en t’approchant ou en t’éloignant, et enchaîne les prises. À deux ou contre l’ordinateur.',
        rulesHint: 'Prendre est obligatoire ; les prises peuvent s’enchaîner. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La partie du dimanche', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('⚪ Blancs (en bas)') : i18n('⚫ Noirs (en haut)')}</span>${P().levelSelect(p)}`,
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const s = F().create(), round = (prev?.round || 0) + 1;
            if (round % 2 === 0) s.turn = 1;
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s, hist: [], fams, hintsLeft: c.hints, round, ms: 0, finished: false, last: null, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = F();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, hint = null, sel = -1, choice = null, lastMsg = '';
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'fanorona', title: 'Fanorona', rulesHtml: RULES,
                canUndo: () => g.hist.length > 0 && [0, 1].some(human), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
            });
            function end() {
                sh.settle(); g.finished = true;
                const w = g.s.winner;
                g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null) { const me = 1 - ai, res = w < 0 ? 'd' : w === me ? 'w' : 'l', left = E.count(g.s, me); if (Pl.records.add('fanorona', `ia-${c.players[ai].ai}`, res, res === 'w' && g.s.reason !== 'abandon' ? {v: left, label: i18n('{n} pions gardés', {n: left})} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function step(m) {
                sh.settle(); hint = null; choice = null;
                g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 400) g.hist.shift();
                const p = g.s.turn, r = E.play(g.s, m); if (!r) { g.hist.pop(); return; }
                if (!r.stop) g.last = {p, from: r.from, to: r.to, caps: r.caps, kind: r.kind, chainCaps: (g.last?.p === p && g.s.chain ? g.last.chainCaps : 0) + r.caps.length};
                sel = g.s.chain && human(g.s.turn) ? g.s.chain.at : -1;
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                do { g.s = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(g.s.turn));
                g.finished = false; g.last = null; hint = null; choice = null; sel = g.s.chain ? g.s.chain.at : -1; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                const t = E.bestTurn(E.clone(g.s), {level: 'moyen'}); if (!t?.length) return;
                g.hintsLeft--; hint = t[0]; sel = hint.stop ? sel : hint.from; api.save(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; token++; busy = false; g.s.over = true; g.s.winner = 1 - side; g.s.reason = 'abandon'; g.s.chain = null; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai, who = g.s.turn;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const steps = E.bestTurn(E.clone(g.s), {level}) || [];
                    const go = k => {
                        if (my !== token || !host.isConnected) return;
                        if (sh.paused) { busy = false; draw(); return; }
                        if (k >= steps.length || g.s.turn !== who || over()) { busy = false; draw(); return; }
                        const last = k === steps.length - 1;
                        if (last) busy = false;
                        step(steps[k]);
                        if (!last) setTimeout(() => go(k + 1), Pl.calm() ? 0 : 420);
                    };
                    go(0);
                }, Pl.calm() ? 30 : 300);
            }
            function draw() {
                const s = g.s, playable = !over() && !busy && !sh.paused && human(s.turn), legal = playable ? E.legal(s) : [];
                const fromSet = new Set(legal.filter(m => !m.stop).map(m => m.from));
                if (s.chain && playable) sel = s.chain.at;
                const tos = legal.filter(m => !m.stop && m.from === sel);
                const toSet = new Set(tos.map(m => m.to)), lm = g.last;
                api.sub([i18n('Partie {n}', {n: g.round}), i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)})].join(' · '));
                const capsShown = new Set(choice ? choice.flatMap(m => m.caps) : []);
                const lines = (() => {
                    let out = '';
                    for (let r = 0; r < E.R; r++) out += `<line x1="0.5" y1="${r + 0.5}" x2="${E.C - 0.5}" y2="${r + 0.5}"/>`;
                    for (let x = 0; x < E.C; x++) out += `<line x1="${x + 0.5}" y1="0.5" x2="${x + 0.5}" y2="${E.R - 0.5}"/>`;
                    for (let i = 0; i < E.N; i++) if (E.hasDiag(i)) { const [r, x] = E.rc(i); for (const d of [7, 6]) { const j = E.step(i, d); if (j >= 0) { const [r2, x2] = E.rc(j); out += `<line x1="${x + 0.5}" y1="${r + 0.5}" x2="${x2 + 0.5}" y2="${r2 + 0.5}"/>`; } } }
                    return out;
                })();
                const pts = s.b.map((v, i) => {
                    const [r, x] = E.rc(i);
                    const cls = ['jfa-pt', v >= 0 ? 'has-pc' : '', i === sel ? 'is-sel' : '', fromSet.has(i) && !s.chain ? 'is-mov' : '', toSet.has(i) ? 'is-to' : '', lm && (lm.from === i || lm.to === i) ? 'is-last' : '', capsShown.has(i) ? 'is-cap' : '', hint && !hint.stop && (hint.from === i || hint.to === i) ? 'is-hint' : '', s.chain?.visited.includes(i) && v < 0 ? 'is-trail' : ''].filter(Boolean).join(' ');
                    const what = v < 0 ? i18n('point libre') : nameOf(v);
                    return `<button type="button" class="${cls}" data-r="${r}" data-c="${x}" data-i="${i}" style="--x:${x};--y:${r}" aria-label="${esc(i18n('Ligne {r}, colonne {c} : {what}', {r: r + 1, c: x + 1, what}))}">${v >= 0 ? `<span class="jfa-pc ${v ? 'is-b' : 'is-w'}"></span>` : toSet.has(i) ? '<span class="jfa-dot"></span>' : ''}</button>`;
                }).join('');
                let msg;
                if (over()) msg = s.winner >= 0 ? `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(s.winner)}))}${s.reason === 'abandon' ? ` (${esc(i18n('abandon'))})` : ''}` : `🤝 ${esc(i18n('Partie nulle : 40 tours sans prise.'))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(s.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                const must = playable && !s.chain && legal.some(m => m.kind);
                const news = lm && lm.caps?.length ? i18n('{name} prend {n} pions ({how}).', {name: nameOf(lm.p), n: lm.caps.length, how: lm.kind === 'a' ? i18n('par approche') : i18n('par éloignement')}) : '';
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: p ? '#222' : '#f4f1ea', ai: c.players[p].ai, on: !over() && s.turn === p, score: E.count(s, p), extra: P2().famBadge(api, g.fams?.[p], c.fam)})))}
                  <div class="goose-game-layout jfa"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jfa-board ${sh.paused ? 'jp-hide' : ''}" role="grid" aria-label="${esc(i18n('Le plateau de fanorona'))}"><svg class="jfa-lines" viewBox="0 0 ${E.C} ${E.R}" aria-hidden="true">${lines}</svg>${pts}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">⬢ ${esc(news)}</p>` : ''}
                      ${must ? `<p class="jf-small jpe-news">⚠️ ${esc(i18n('Une prise est possible : il faut prendre.'))}</p>` : ''}
                      ${choice ? `<div class="jfa-choice"><p class="jf-small">${esc(i18n('Deux prises possibles : laquelle ?'))}</p>${choice.map(m => `<button type="button" class="button small" data-jfa-kind="${m.kind}">${m.kind === 'a' ? '⇢' : '⇠'} ${esc(m.kind === 'a' ? i18n('Par approche : {n} pions', {n: m.caps.length}) : i18n('Par éloignement : {n} pions', {n: m.caps.length}))}</button>`).join('')}</div>` : ''}
                      ${playable && s.chain ? `<p class="jf-small">${esc(i18n('Le même pion peut encore prendre.'))}</p><button type="button" class="button small secondary" data-jfa-stop>✋ ${esc(i18n('S’arrêter là'))}</button>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, l’autre commence.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html('fanorona', `ia-${aiLevel}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche un de tes pions puis un point marqué. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jfa-board');
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-i]'); if (!b || !playable) return;
                    const i = Number(b.dataset.i);
                    if (toSet.has(i)) {
                        const opts = tos.filter(m => m.to === i);
                        if (opts.length > 1) { choice = opts; draw(); return; }
                        step(opts[0]); return;
                    }
                    if (s.chain) return;
                    choice = null;
                    if (fromSet.has(i)) { sel = sel === i ? -1 : i; draw(); return; }
                    if (s.b[i] === s.turn) api.toast?.(must ? i18n('Une prise est possible : il faut prendre.') : i18n('Ce pion ne peut pas bouger.'));
                }, {signal: api.signal});
                host.querySelectorAll('[data-jfa-kind]').forEach(b => b.addEventListener('click', () => { const m = choice?.find(x => x.kind === b.dataset.jfaKind); if (m) step(m); }, {signal: api.signal}));
                host.querySelector('[data-jfa-stop]')?.addEventListener('click', () => step({stop: true}), {signal: api.signal});
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
