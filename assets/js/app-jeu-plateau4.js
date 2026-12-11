/* LCNDA — 🎲 Jeux de plateau (4) : les jeux anciens (☥ Senet, 🏺 Jeu royal d'Ur, 👑 Tablut, 🐘 Échecs chinois).
 * Ce qu'ils ont en commun, posé sur app-jeu-plateau.js (la barre de la partie) et app-jeu-plateau2.js (la famille autour de la table) :
 *  - la phrase d'histoire et le lien ↗ Wikipédia en tête des règles ;
 *  - les bâtonnets du senet et les dés en pyramide d'Ur, en SVG ;
 *  - l'écran des deux courses (lancer, toucher un pion, toucher sa case ; l'ordinateur lance et joue tout seul ; ↶ défait jusqu'au
 *    dernier coup d'une personne). Chaque jeu donne son moteur et le dessin de son plateau.
 * window.LCNDA_JEUX_PLATEAU4 = {hist, sticksSvg, pyramidsSvg, raceRegister}
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    /** l'histoire du jeu en une phrase, et l'article de Wikipédia (dans la langue de l'appli quand elle existe) */
    function hist(text, page) {
        const lang = String(window.LCNDA_I18N?.lang || document.documentElement.lang || 'fr').slice(0, 2);
        const site = page[lang] ? lang : lang === 'fr' ? 'fr' : 'en', wiki = page[site] || page.fr;
        return `<p class="jp4-hist">📜 ${text} <a href="https://${site}.wikipedia.org/wiki/${encodeURIComponent(wiki).replace(/%2F/g, '/')}" target="_blank" rel="noopener noreferrer">↗ ${esc(i18n('Wikipédia'))}</a></p>`;
    }
    /** les 4 bâtonnets du senet (vrai = face claire en haut) */
    const sticksSvg = sticks => `<svg viewBox="0 0 88 60" aria-hidden="true">${(sticks || []).map((up, k) => `<rect x="${4 + k * 21}" y="4" width="16" height="52" class="${up ? 'is-up' : 'is-down'}"/>`).join('')}</svg>`;
    /** les 4 dés en pyramide d'Ur (vrai = pointe marquée en haut) */
    const pyramidsSvg = dice => `<svg viewBox="0 0 120 40" aria-hidden="true">${(dice || []).map((up, k) => { const x = 4 + k * 29; return `<polygon points="${x},36 ${x + 26},36 ${x + 13},4"/>${up ? `<circle cx="${x + 13}" cy="11" r="4"/>` : ''}`; }).join('')}</svg>`;

    /**
     * inscrire une course (senet, ur) dans les Jeux de la famille.
     * d : {key, icon, label, title, eyebrow, short, desc, rulesHint, namePh, rules: () => html, engine: () => moteur,
     *      cls (préfixe CSS), throwHtml(s) → html, throwLabel(s) → texte, board(s, ctx) → html, sideName(p) → texte,
     *      endLabel → texte du bouton de sortie, news(r, nameOf) → texte}
     * Le moteur donne : create, clone, moves, roll, move, bestMove, et s.pos, s.turn, s.phase, s.thr, s.over, s.winner, s.passed, s.extra.
     */
    function raceRegister(d) {
        if (!J() || !P()) return;
        J().register({
            key: d.key, short: d.short, icon: d.icon, label: d.label, title: d.title, eyebrow: d.eyebrow, desc: d.desc, rulesHint: d.rulesHint,
            namePh: d.namePh, fieldsTitle: 'La partie',
            scope: false, players: {min: 2, max: 2, def: 2},
            playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
            defaults: () => ({fam: ''}),
            clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, fam: P2().famClean(c.fam)}; },
            fieldsHtml: (c, h) => `${P2().famField(c, h, 'joueurs')}<p class="muted jf-small">${h.esc(i18n(d.fieldsNote))}</p>`,
            onSeg: (k, v, c) => { if (k === 'fam') c.fam = P2().famClean(v); },
            onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
            playerFields: (p, i) => `<span class="jp-side">${esc(i18n(d.sideName(i)))}</span>${P().levelSelect(p)}`,
            async start(c, src, prev) {
                if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
                const s = d.engine().create(), round = (prev?.round || 0) + 1;
                s.turn = (round - 1) % 2;
                const fams = await P2().famPick(c.seed, 2, c.fam);
                return {s, hist: [], fams, round, ms: 0, finished: false, news: '', status: i18n('Partie en cours')};
            },
            mount(host, g, api) {
                const {esc: e2} = api, c = g.cfg, Pl = P(), E = d.engine();
                const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
                const human = p => !c.players[p]?.ai;
                const color = p => c.players[p]?.color || (p ? '#222' : '#f4f1ea');
                let busy = false, token = 0, sel = null, lastMsg = '';
                const over = () => !!g.s.over;
                const sh = Pl.shell(host, g, api, {
                    game: d.key, title: d.title, rulesHtml: d.rules,
                    canUndo: () => g.hist.length > 0 && [0, 1].some(human), onUndo: undo,
                    onPause: () => { api.save(); draw(); },
                    menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
                });
                const aiLevel = () => [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                function end() {
                    sh.settle(); g.finished = true;
                    const w = g.s.winner;
                    g.status = i18n('{name} a gagné', {name: nameOf(w)});
                    const ai = [0, 1].find(p => c.players[p]?.ai);
                    if (ai != null && [0, 1].some(human)) {
                        const me = 1 - ai, res = w === me ? 'w' : 'l', left = g.s.pos[ai].filter(x => x !== E.OFF && x !== E.END).length;
                        if (Pl.records.add(d.key, `ia-${c.players[ai].ai}`, res, res === 'w' && !g.s.abandon ? {v: left, label: i18n('{n} pions d’avance', {n: left})} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !');
                    }
                    api.save(); api.sidebar();
                }
                const snap = () => { g.hist.push(JSON.stringify({s: g.s, news: g.news})); if (g.hist.length > 300) g.hist.shift(); };
                function roll() {
                    if (over() || g.s.phase !== 'roll') return;
                    sh.settle(); snap();
                    const p = g.s.turn; E.roll(g.s);
                    g.news = g.s.passed ? i18n('{name} fait {n} : aucun coup possible, la main passe.', {name: nameOf(p), n: g.s.thr}) : '';
                    sel = null;
                    if (g.s.phase === 'move') { const ms = E.moves(g.s); if (ms.length === 1) sel = ms[0].from; }
                    g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); draw();
                }
                function move(from, to) {
                    sh.settle(); snap();
                    const p = g.s.turn, r = E.move(g.s, from, to);
                    if (!r.ok) { g.hist.pop(); return; }
                    g.last = {p, from, to};
                    g.news = d.news(r, nameOf, g.s);
                    sel = null;
                    if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                    draw();
                }
                function undo() {
                    if (!g.hist.length) return; token++; busy = false;
                    // on remonte jusqu'à un moment où une personne avait la main
                    let x; do { x = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(x.s.turn));
                    g.s = x.s; g.news = x.news || ''; g.finished = false; g.last = null; sel = null; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
                }
                async function resign() {
                    const side = human(g.s.turn) ? g.s.turn : [0, 1].find(human);
                    const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                    if (!ok) return; token++; busy = false; g.s.over = true; g.s.winner = 1 - side; g.s.phase = 'over'; g.s.abandon = true; end(); draw();
                }
                function maybeAI() {
                    if (over() || sh.paused || human(g.s.turn) || busy) return;
                    busy = true; const my = ++token, level = c.players[g.s.turn].ai, wait = Pl.calm() ? 20 : 420;
                    setTimeout(() => {
                        if (my !== token || !host.isConnected) return;
                        busy = false;
                        if (sh.paused) { draw(); return; }
                        if (g.s.phase === 'roll') { roll(); return; }
                        if (g.s.phase === 'move') { const m = E.bestMove(g.s, {level}); if (m) move(m.from, m.to); else draw(); }
                    }, wait);
                }
                function draw() {
                    const s = g.s, playable = !over() && !busy && !sh.paused && human(s.turn);
                    const moves = playable && s.phase === 'move' ? E.moves(s) : [];
                    const froms = new Set(moves.map(m => m.from));
                    if (sel != null && !froms.has(sel)) sel = null;
                    const dests = new Set(moves.filter(m => m.from === sel).map(m => m.to));
                    api.sub([i18n('Partie {n}', {n: g.round}), i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)})].join(' · '));
                    let msg;
                    if (over()) msg = `🏆 ${e2(i18n('{name} a gagné', {name: nameOf(s.winner)}))}${s.abandon ? ` (${e2(i18n('abandon'))})` : ''}`;
                    else if (sh.paused) msg = `⏸ ${e2(i18n('En pause'))}`;
                    else if (!human(s.turn)) msg = e2(i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                    else msg = e2(s.phase === 'roll' ? i18n('{name} : lance {what}.', {name: nameOf(s.turn), what: i18n(d.throwWhat)}) : i18n('{name} : avance un pion de {n} cases.', {name: nameOf(s.turn), n: s.thr}));
                    const shown = s.phase === 'move' || s.passed || g.hist.length ? s.thr : null;
                    const board = d.board(s, {esc: e2, sel, froms, dests, last: g.last, color, nameOf, playable, fams: g.fams, fam: c.fam, api});
                    host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: color(p), ai: c.players[p].ai, on: !over() && s.turn === p, score: d.score(s, p), extra: P2().famBadge(api, g.fams?.[p], c.fam)})))}
                      <div class="goose-game-layout ${d.cls}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                        <div class="${d.cls}-box ${sh.paused ? 'jp-hide' : ''}">${board}</div></div>
                        <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                          ${lastMsg && over() ? `<p class="jp-newrec">${e2(lastMsg)}</p>` : ''}
                          <div class="jp4-throw">${shown != null ? `<span class="jp4-throw-img ${d.cls}-throw" role="img" aria-label="${e2(i18n('Le lancer : {n}', {n: shown}))}">${d.throwHtml(s)}</span><b class="jp4-throw-n">${shown}</b>` : ''}
                            ${playable && s.phase === 'roll' ? `<button type="button" class="button" data-jp4-roll>${e2(i18n(d.rollLabel))}</button>` : ''}</div>
                          ${s.extra && !over() && s.phase === 'roll' ? `<p class="jf-small">🔁 ${e2(i18n('{name} rejoue.', {name: nameOf(s.turn)}))}</p>` : ''}
                          ${dests.has(d.endPos) ? `<button type="button" class="button small" data-jp4-off>⇥ ${e2(i18n('Sortir ce pion'))}</button>` : ''}
                          ${g.news ? `<p class="jf-small jpe-news">${e2(g.news)}</p>` : ''}
                          ${over() ? `<p class="muted jf-small">${e2(i18n('« ↻ Rejouer » en haut : une revanche, l’autre commence.'))}</p>` : ''}
                          ${aiLevel() ? Pl.records.html(d.key, `ia-${aiLevel()}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel()], {ctx: 'niveau'})})) : ''}
                          <p class="muted jf-small">${e2(i18n(d.howTo))}</p></aside></div>`;
                    sh.bind();
                    const box = host.querySelector(`.${d.cls}-box`);
                    Pl.gridNav(box, api.signal);
                    box.addEventListener('click', ev => {
                        const b = ev.target.closest('[data-q]'); if (!b || !playable || s.phase !== 'move') return;
                        const q = Number(b.dataset.q), bp = b.dataset.p == null ? -1 : Number(b.dataset.p);
                        if (bp >= 0 && bp !== s.turn) return;
                        if (sel != null && dests.has(q)) { move(sel, q); return; }
                        if (froms.has(q)) { sel = sel === q ? null : q; draw(); return; }
                        if (s.pos[s.turn].includes(q)) api.toast?.(i18n('Ce pion ne peut pas avancer de {n}.', {n: s.thr}));
                    }, {signal: api.signal});
                    host.querySelector('[data-jp4-roll]')?.addEventListener('click', roll, {signal: api.signal});
                    host.querySelector('[data-jp4-off]')?.addEventListener('click', () => move(sel, d.endPos), {signal: api.signal});
                    if (!over() && !sh.paused && !busy) maybeAI();
                }
                api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
                draw();
            },
        });
    }

    window.LCNDA_JEUX_PLATEAU4 = {hist, sticksSvg, pyramidsSvg, raceRegister, esc};
})();
