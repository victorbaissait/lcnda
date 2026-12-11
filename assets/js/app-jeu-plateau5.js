/* LCNDA — 🎲 Jeux de plateau (5), les jeux d'autrefois : ce qu'ont en commun 🦊 Le renard et les poules et ⛁ l'Alquerque
 * (☗ les Échecs japonais ont leur propre écran, app-jeu-plateau5-shogi.js). Posé sur app-jeu-plateau.js (la barre de la partie),
 * app-jeu-plateau2.js (la famille autour de la table) et app-jeu-plateau4.js (la phrase d'histoire et le lien ↗ Wikipédia).
 *  - un plateau de points reliés par des lignes (dessinées en SVG), les pièces posées sur les points ;
 *  - un coup peut être une rafle de plusieurs sauts : on touche la pièce, puis chaque point d'arrivée l'un après l'autre
 *    (« ⏹ S'arrêter ici » quand on peut finir la rafle avant le bout) ;
 *  - à deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile), ↶ jusqu'au dernier coup d'une personne, 💡 conseils.
 * window.LCNDA_JEUX_PLATEAU5 = {pointsRegister}
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = [0, 3, 5, 10];

    /**
     * d : {key, short, icon, label, title, eyebrow, desc, rulesHint, namePh, cls, W (largeur de la grille), engine: () => moteur,
     *      rules(g) → html, sides: [texte camp 0, texte camp 1], defaults(), clean(c) → réglages propres, fieldsHtml(c, h), onSeg(k, v, c),
     *      create(c) → état, onBoard(i) → vrai si le point existe, lines(E, s) → svg, piece(v, i, ctx) → html, mine(s, i) → vrai si la pièce
     *      est au camp qui a le trait, what(v) → texte, reasons {…}, score(s, p), note(s) → texte, recKey(c, ai), colors [c0, c1]}
     * Le moteur donne : legal, play, same, dest, bestMove, clone, rc, et s.turn, s.over, s.winner, s.reason, s.ply.
     */
    function pointsRegister(d) {
        if (!J() || !P() || !P2()) return;
        J().register({
            key: d.key, short: d.short, icon: d.icon, label: d.label, title: d.title, eyebrow: d.eyebrow, desc: d.desc, rulesHint: d.rulesHint,
            namePh: d.namePh, fieldsTitle: 'La partie',
            scope: false, players: {min: 2, max: 2, def: 2},
            playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
            defaults: () => ({...d.defaults(), hints: 3, fam: ''}),
            clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, ...d.clean(c), hints: HINTS.includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
            fieldsHtml: (c, h) => `${d.fieldsHtml(c, h)}<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>${P2().famField(c, h, 'joueurs')}`,
            onSeg: (k, v, c) => { d.onSeg(k, v, c); if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
            onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
            playerFields: (p, i) => `<span class="jp-side">${i18n(d.sides[i])}</span>${P().levelSelect(p)}`,
            async start(c) {
                if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
                const fams = await P2().famPick(c.seed, 2, c.fam);
                return {s: d.create(c), hist: [], fams, hintsLeft: c.hints, round: 1, ms: 0, finished: false, last: null, status: i18n('Partie en cours')};
            },
            mount(host, g, api) {
                const {esc} = api, c = g.cfg, Pl = P(), E = d.engine();
                const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
                const human = p => !c.players[p]?.ai;
                let busy = false, token = 0, hint = null, sel = -1, pre = [], lastMsg = '';
                const over = () => !!g.s.over;
                const sh = Pl.shell(host, g, api, {
                    game: d.key, title: d.title, rulesHtml: () => d.rules(g),
                    canUndo: () => g.hist.length > 0 && [0, 1].some(human), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                    onPause: () => { api.save(); draw(); },
                    menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
                });
                const recKey = () => { const ai = [0, 1].find(p => c.players[p]?.ai); return ai == null ? '' : d.recKey(c, ai); };
                function end() {
                    sh.settle(); g.finished = true;
                    const w = g.s.winner;
                    g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                    const ai = [0, 1].find(p => c.players[p]?.ai);
                    if (ai != null && [0, 1].some(human)) { const me = 1 - ai, res = w < 0 ? 'd' : w === me ? 'w' : 'l', n = Math.ceil(g.s.ply / 2); if (Pl.records.add(d.key, recKey(), res, res === 'w' && g.s.reason !== 'abandon' ? {v: n, label: i18n('gagné en {n} coups', {n}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                    api.save(); api.sidebar();
                }
                function step(m) {
                    sh.settle(); hint = null;
                    g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 400) g.hist.shift();
                    const p = g.s.turn, r = E.play(g.s, m); if (!r) { g.hist.pop(); return; }
                    g.last = {p, from: r.from, path: r.path, caps: r.caps};
                    sel = -1; pre = [];
                    if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                    draw();
                }
                function undo() {
                    if (!g.hist.length) return; token++; busy = false;
                    do { g.s = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(g.s.turn));
                    g.finished = false; g.last = null; hint = null; sel = -1; pre = []; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
                }
                function giveHint() {
                    if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                    const m = E.bestMove(E.clone(g.s), {level: 'moyen'}); if (!m) return;
                    g.hintsLeft--; hint = m; sel = m.from; pre = []; api.save(); draw();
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
                        const m = E.bestMove(E.clone(g.s), {level, ms: level === 'difficile' ? 900 : level === 'moyen' ? 400 : 150});
                        busy = false;
                        if (sh.paused || !m) { draw(); return; }
                        step(m);
                    }, Pl.calm() ? 30 : 300);
                }
                /** les coups qui commencent par ce qu'on a déjà touché */
                const startsWith = (m, l) => l.every((x, k) => m.path[k] === x);
                function draw() {
                    const s = g.s, playable = !over() && !busy && !sh.paused && human(s.turn), legal = playable ? E.legal(s) : [];
                    const fromSet = new Set(legal.map(m => m.from));
                    if (sel >= 0 && !fromSet.has(sel)) { sel = -1; pre = []; }
                    const cands = sel >= 0 ? legal.filter(m => m.from === sel && startsWith(m, pre)) : [];
                    const toSet = new Set(cands.filter(m => m.path.length > pre.length).map(m => m.path[pre.length]));
                    const canStop = pre.length > 0 && cands.some(m => m.path.length === pre.length);
                    const preCaps = new Set(pre.length ? (cands.find(m => m.path.length >= pre.length)?.caps || []).slice(0, pre.length) : []);
                    const lm = g.last, caps = new Set(lm?.caps || []), here = pre.length ? pre[pre.length - 1] : sel;
                    api.sub(i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)}));
                    let pts = '';
                    for (let i = 0; i < d.W * d.W; i++) {
                        if (!d.onBoard(i, s)) continue;
                        const [r, x] = E.rc(i), v = d.at(s, i);
                        const moved = pre.length && i === sel ? '' : v;
                        const cls = [`${d.cls}-pt`, d.special ? d.special(i, s) : '', i === here ? 'is-sel' : '', !pre.length && fromSet.has(i) ? 'is-mov' : '', toSet.has(i) ? 'is-to' : '', pre.includes(i) && i !== here ? 'is-path' : '', preCaps.has(i) ? 'is-cap' : '', lm && (lm.from === i || lm.path.includes(i)) ? 'is-last' : '', caps.has(i) ? 'is-took' : '', hint && (hint.from === i || hint.path.includes(i)) ? 'is-hint' : ''].filter(Boolean).join(' ');
                        const shown = pre.length && i === here ? d.at(s, sel) : moved;
                        pts += `<button type="button" class="${cls}" data-r="${r}" data-c="${x}" data-i="${i}" style="--x:${x};--y:${r}" aria-label="${esc(i18n('Ligne {r}, colonne {c} : {what}', {r: r + 1, c: x + 1, what: d.what(shown)}))}">${shown !== '' && shown != null && shown !== -1 ? d.piece(shown, i, {nameOf}) : toSet.has(i) ? '<span class="jfa-dot"></span>' : ''}</button>`;
                    }
                    let msg;
                    if (over()) msg = s.winner >= 0 ? `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(s.winner)}))} (${esc(i18n(d.reasons[s.reason] || ''))})` : `🤝 ${esc(i18n(d.reasons[s.reason] || 'Partie nulle'))}`;
                    else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                    else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(s.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                    const news = lm?.caps?.length ? (lm.caps.length > 1 ? i18n('{name} prend {n} pièces.', {name: nameOf(lm.p), n: lm.caps.length}) : i18n('{name} prend une pièce.', {name: nameOf(lm.p)})) : '';
                    const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                    host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: d.colors[p], ai: c.players[p].ai, on: !over() && s.turn === p, score: d.score(s, p), extra: P2().famBadge(api, g.fams?.[p], c.fam)})))}
                      <div class="goose-game-layout ${d.cls}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                        <div class="jp5-board ${d.cls}-board ${sh.paused ? 'jp-hide' : ''}" style="--w:${d.W}" role="grid" aria-label="${esc(i18n(d.boardLabel))}"><svg class="jp5-lines" viewBox="0 0 ${d.W} ${d.W}" aria-hidden="true">${d.lines(E, s)}</svg>${pts}</div></div>
                        <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                          ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                          ${canStop ? `<p><button type="button" class="button small" data-jp5-stop>⏹ ${esc(i18n('S’arrêter ici'))}</button></p>` : ''}
                          ${pre.length && !canStop ? `<p class="jf-small">${esc(i18n('La rafle continue : touche le point suivant.'))}</p>` : ''}
                          ${news ? `<p class="jf-small jpe-news">${esc(news)}</p>` : ''}
                          <p class="jf-small">${esc(d.note(s))}</p>
                          ${aiLevel ? Pl.records.html(d.key, recKey(), i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                          <p class="muted jf-small">${esc(i18n('Touche une pièce puis son point d’arrivée ; pour une rafle, chaque point l’un après l’autre. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                    sh.bind();
                    const board = host.querySelector('.jp5-board');
                    Pl.gridNav(board, api.signal);
                    board.addEventListener('click', e => {
                        const b = e.target.closest('[data-i]'); if (!b || !playable) return;
                        const i = Number(b.dataset.i);
                        if (toSet.has(i)) {
                            const np = [...pre, i], rest = cands.filter(m => startsWith(m, np));
                            if (rest.length === 1 && rest[0].path.length === np.length) { step(rest[0]); return; }
                            if (rest.every(m => m.path.length === np.length)) { step(rest[0]); return; }
                            pre = np; draw(); return;
                        }
                        if (fromSet.has(i)) { sel = sel === i && !pre.length ? -1 : i; pre = []; draw(); return; }
                        if (pre.length) { pre = []; draw(); return; }
                        if (d.mine(s, i)) api.toast?.(i18n('Cette pièce ne peut pas bouger.'));
                    }, {signal: api.signal});
                    host.querySelector('[data-jp5-stop]')?.addEventListener('click', () => { const m = cands.find(x => x.path.length === pre.length); if (m) step(m); }, {signal: api.signal});
                    if (!over() && !sh.paused && !busy) maybeAI();
                }
                api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
                draw();
            },
        });
    }
    /** les lignes d'un plateau de points : de chaque point vers ses voisins (dirs(i) → [[dr, dc]…]) */
    function linesSvg(W, onBoard, dirs) {
        let out = '';
        for (let i = 0; i < W * W; i++) {
            if (!onBoard(i)) continue; const r = Math.floor(i / W), c = i % W;
            for (const [dr, dc] of dirs(i)) { if (dr < 0 || (dr === 0 && dc < 0)) continue; const y = r + dr, x = c + dc; if (y < 0 || y >= W || x < 0 || x >= W || !onBoard(y * W + x)) continue; out += `<line x1="${c + 0.5}" y1="${r + 0.5}" x2="${x + 0.5}" y2="${y + 0.5}"/>`; }
        }
        return out;
    }

    window.LCNDA_JEUX_PLATEAU5 = {pointsRegister, linesSvg};
})();
