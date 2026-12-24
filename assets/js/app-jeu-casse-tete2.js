/* LCNDA — 🧠 Casse-tête solo (2/2) : ⚪ Solitaire à billes, 🗼 Tours de Hanoï, 💡 Interrupteurs (Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; moteur app-jeu-casse-tete-moteur.js). Logimages et sudoku : app-jeu-casse-tete.js.
 * Les disques des tours de Hanoï peuvent porter les prénoms de la lignée directe (Sosa 1, 2, 4… ou 1, 3, 7…), jamais un vivant
 * ni une fiche confidentielle (J.peopleFor les écarte).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, C = () => window.LCNDA_CASSE_TETE, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = h => [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const LEVELS = [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']];
    const cleanLevel = v => (LEVELS.some(x => x[0] === v) ? v : 'moyen');
    const player = (c, on, score) => ({name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on, score});
    const undone = (g, esc) => (g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : '');

    /* ═════════ ⚪ Solitaire à billes ═════════ */
    const SB_BOARDS = [['anglais', 'Anglais (33 trous)'], ['europeen', 'Européen (37 trous)']];
    const SB_RULES = () => `<p>${i18n('Le plateau est rempli de billes, sauf un trou. Une bille <b>saute par-dessus une voisine</b> (horizontalement ou verticalement) pour arriver dans un trou vide juste derrière : la bille sautée est retirée.')}</p>
        <p>${i18n('Touche une bille, puis le trou d’arrivée (les trous possibles sont marqués), ou fais-la glisser. Le but : ne garder qu’<b>une seule bille</b> ; au centre, c’est parfait.')}</p>
        <p>${i18n('La partie s’arrête quand plus aucun saut n’est possible. ↶ (⌘Z) annule ; 💡 montre un saut qui mène encore à une seule bille quand il en existe un.')}</p>`;
    J().register({
        key: 'billes', short: 'Solitaire', icon: '⚪', label: '⚪ Solitaire à billes', title: 'Solitaire à billes', eyebrow: 'SOLITAIRE À BILLES',
        desc: 'Fais sauter les billes les unes par-dessus les autres jusqu’à n’en garder qu’une, sur le plateau anglais en croix ou le plateau européen.',
        rulesHint: 'Touche une bille puis le trou d’arrivée. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le solitaire du grenier', fieldsTitle: 'Le plateau',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({board: 'anglais', hints: 3}),
        clean: c => ({...c, board: c.board === 'europeen' ? 'europeen' : 'anglais', hints: cleanHints(c.hints)}),
        ready: [{k: 'anglais', name: 'Plateau anglais', hint: '33 trous, en croix', cfg: {board: 'anglais'}}, {k: 'europeen', name: 'Plateau européen', hint: '37 trous, plus difficile', cfg: {board: 'europeen'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le plateau'))}</span>${h.seg('board', SB_BOARDS.map(([v, t]) => [v, h.esc(i18n(t))]), c.board)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'board') c.board = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({s: C().bille.create(c.board), undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().bille, s = () => g.s;
            let sel = -1, hint = null, msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'billes', title: 'Solitaire à billes', rulesHtml: SB_RULES,
                canUndo: () => s().moves.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
            });
            function jump(from, to) {
                if (over() || sh.paused) return false;
                if (!E.jump(s(), from, to)) return false;
                sel = -1; hint = null; msg = ''; after(); return true;
            }
            function after() {
                const st = E.status(s());
                if (st.over) {
                    sh.settle(); g.finished = true;
                    g.status = st.won ? i18n('Une seule bille !') : i18n('Billes restantes : {n}', {n: st.left});
                    if (!g.undos) { const r = Pl.records.add('billes', c.board, st.won ? 'w' : 'l', {v: st.left, label: i18n('Billes restantes : {n}', {n: st.left}), low: true}, {g, id: `f${s().moves.length}`}); if (r.newBest && st.won) msg = i18n('🏆 Nouveau record : une seule bille !'); }
                    api.save(); api.sidebar();
                } else { g.finished = false; g.status = i18n('Billes restantes : {n}', {n: st.left}); }
                api.save(); draw();
            }
            function undo() { if (!E.undo(s())) return; g.undos = (g.undos || 0) + 1; sel = -1; hint = null; msg = ''; after(); api.sidebar(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const path = E.solve(s(), {limit: 100000});
                if (path && path.length) { hint = path[0]; g.hintsLeft--; msg = ''; }
                else { hint = null; msg = path === null ? i18n('Plus moyen de finir avec une seule bille d’ici : ↶ pour revenir en arrière.') : i18n('Pas de conseil sûr trouvé à temps : essaie un saut vers le centre.'); }
                api.save(); draw();
            }
            function draw() {
                const st = s(), status = E.status(st), done = over(), targets = sel >= 0 ? E.moves(st, sel).map(m => m[2]) : [];
                const avail = Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)), cell = Math.max(38, Math.min(62, Math.floor((avail - 16) / 7)));
                api.sub(i18n((SB_BOARDS.find(x => x[0] === st.board) || SB_BOARDS[0])[1]));
                let cells = '';
                for (let i = 0; i < 49; i++) {
                    const r = Math.floor(i / 7), k = i % 7, v = st.b[i];
                    if (v < 0) { cells += '<span class="jsb-off" aria-hidden="true"></span>'; continue; }
                    const cls = ['jsb-h', v ? 'has-b' : '', i === sel ? 'is-sel' : '', targets.includes(i) ? 'is-to' : '', hint && (hint[0] === i || hint[2] === i) ? 'is-hint' : '', i === 24 ? 'is-mid' : ''].filter(Boolean).join(' ');
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="-1" aria-label="${esc(`${v ? i18n('Bille') : i18n('Trou vide')} (${r + 1}, ${k + 1})`)}" ${done ? 'disabled' : ''}>${v ? '<i></i>' : ''}</button>`;
                }
                const txt = done ? (status.won ? `🏆 ${esc(status.perfect ? i18n('Une seule bille, au centre : parfait !') : i18n('Une seule bille : gagné !'))}` : `🏁 ${esc(i18n('Plus aucun saut possible : {n} billes restent.', {n: status.left}))}`)
                    : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : sel >= 0 ? esc(targets.length ? i18n('Touche un trou marqué pour sauter.') : i18n('Cette bille ne peut pas sauter.')) : esc(i18n('Touche une bille qui peut sauter.'));
                host.innerHTML = `${sh.bar([player(c, !done, `⚪ ${status.left}`)])}
                  <div class="goose-game-layout jct jsb"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jsb-board ${sh.paused ? 'jp-hide' : ''} ${status.won ? 'is-won' : ''}" style="--cell:${cell}px" role="grid" aria-label="${esc(i18n('Le plateau'))}">${cells}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${txt}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${hint && !done ? `<p class="jpy-hint">💡 ${esc(i18n('Fais sauter la bille entourée de vert vers le trou vert.'))}</p>` : ''}
                      <p class="jf-small">${esc(i18n('Sauts joués : {n}', {n: st.moves.length}))}</p>
                      ${undone(g, esc)}${Pl.records.html('billes', st.board, i18n((SB_BOARDS.find(x => x[0] === st.board) || SB_BOARDS[0])[1]))}
                      <p class="muted jf-small">${esc(i18n('Toucher une bille puis un trou, ou glisser. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jsb-board');
                const first = board.querySelector('.is-sel') || board.querySelector('.has-b'); if (first) first.tabIndex = 0;
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => {
                    const b = e.target.closest('[data-i]'); if (!b || done || sh.paused || Pl.justDropped(board)) return;
                    const i = Number(b.dataset.i);
                    if (sel >= 0 && targets.includes(i)) { jump(sel, i); return; }
                    sel = st.b[i] === 1 && sel !== i ? i : -1; draw(); board.ownerDocument.querySelector(`.jsb-board [data-i="${i}"]`)?.focus({preventScroll: true});
                }, sig);
                Pl.boardPointer(board, api.signal, {canPick: b => st.b[Number(b.dataset.i)] === 1 && !done && !sh.paused, pick: b => { sel = Number(b.dataset.i); b.classList.add('is-sel'); }, drop: b => { if (!jump(sel, Number(b.dataset.i))) { sel = -1; draw(); } }});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.status(s()).over) g.finished = true;
            draw();
        },
    });

    /* ═════════ 🗼 Tours de Hanoï ═════════ */
    const sosaOf = (line, k) => (line === 'mere' ? (k === 1 ? 1 : 2 ** k - 1) : 2 ** (k - 1));
    const HN_RULES = () => `<p>${i18n('Déplace toute la pile de disques du premier piquet au <b>dernier</b>.')}</p>
        <ul><li>${i18n('Un seul disque à la fois : celui du dessus d’un piquet.')}</li>
        <li>${i18n('Jamais un disque sur un disque plus petit.')}</li></ul>
        <p>${i18n('Touche un piquet pour prendre son disque du dessus, puis le piquet d’arrivée (ou les touches 1, 2, 3). Le minimum de coups pour n disques est 2ⁿ − 1 : 7 pour 3 disques, 255 pour 8.')}</p>
        <p>${i18n('Les disques peuvent porter les prénoms de ta lignée directe : le plus grand est l’ancêtre le plus ancien. ↶ (⌘Z) annule un coup.')}</p>`;
    J().register({
        key: 'hanoi', short: 'Hanoï', icon: '🗼', label: '🗼 Tours de Hanoï', title: 'Tours de Hanoï', eyebrow: 'TOURS DE HANOÏ',
        desc: 'Déplace la pile de disques d’un piquet à l’autre, sans jamais poser un grand disque sur un petit, en un minimum de coups.',
        rulesHint: 'Touche un piquet puis un autre. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La tour des aïeux', fieldsTitle: 'Les disques',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({disks: 4, line: 'pere', hints: 3}),
        clean: c => ({...c, disks: Math.max(3, Math.min(8, Math.round(Number(c.disks) || 4))), line: ['pere', 'mere', 'aucune'].includes(c.line) ? c.line : 'pere', hints: cleanHints(c.hints)}),
        ready: [{k: 'trois', name: 'Pour commencer', hint: '3 disques, 7 coups', cfg: {disks: 3}}, {k: 'cinq', name: 'Classique', hint: '5 disques, 31 coups', cfg: {disks: 5}}, {k: 'huit', name: 'La grande tour', hint: '8 disques, 255 coups', cfg: {disks: 8}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre de disques'))}</span>${h.seg('disks', [3, 4, 5, 6, 7, 8].map(v => [v, String(v)]), c.disks)}</div>
            <div class="jf-row"><span class="jf-lab">👪 ${h.esc(i18n('Les prénoms sur les disques'))}</span>${h.seg('line', [['pere', h.esc(i18n('Lignée paternelle'))], ['mere', h.esc(i18n('Lignée maternelle'))], ['aucune', h.esc(i18n('Sans prénoms'))]], c.line)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'disks') c.disks = Number(v); if (k === 'line') c.line = v; if (k === 'hints') c.hints = Number(v); },
        async start(c) {
            const names = {};
            if (c.line !== 'aucune') {
                try {
                    const {people} = await J().peopleFor({scope: {kind: 'sosa'}}), bySosa = new Map(people.filter(p => p.sosa).map(p => [p.sosa, p]));
                    // disque d (1 = le plus petit) : la génération d de la lignée (le plus grand = le plus ancien)
                    for (let d = 1; d <= c.disks; d++) { const p = bySosa.get(sosaOf(c.line, d)); if (p) names[d] = {first: p.first || p.name, name: p.name}; }
                } catch (_) { /* pas de généalogie lisible : les disques sans prénoms */ }
            }
            return {s: C().hanoi.create(c.disks), names, undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().hanoi, s = () => g.s, n = s().n, min = E.min(n);
            let sel = -1, hint = null, msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'hanoi', title: 'Tours de Hanoï', rulesHtml: HN_RULES,
                canUndo: () => s().moves.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || !['1', '2', '3'].includes(e.key)) return false; e.preventDefault(); peg(Number(e.key) - 1); return true; },
            });
            function peg(k) {
                if (over() || sh.paused) return;
                if (sel < 0) { if (s().pegs[k].length) sel = k; draw(); return; }
                if (sel === k) { sel = -1; draw(); return; }
                if (!E.move(s(), sel, k)) { msg = i18n('Pas sur un disque plus petit !'); sel = -1; draw(); return; }
                sel = -1; hint = null; msg = ''; after();
            }
            function after() {
                const mv = s().moves.length;
                if (E.won(s())) {
                    sh.settle(); g.finished = true; g.status = i18n('Gagné en {n} coups', {n: mv});
                    if (!g.undos) { const r = Pl.records.add('hanoi', String(n), 'w', {v: mv, label: i18n('{n} coups', {n: mv}), low: true}, {g}); if (r.newBest) msg = i18n('🏆 Nouveau record : {n} coups !', {n: mv}); }
                    api.save(); api.sidebar();
                } else { g.finished = false; g.status = i18n('{n} coups', {n: mv}); }
                api.save(); draw();
            }
            function undo() { if (!E.undo(s())) return; g.undos = (g.undos || 0) + 1; sel = -1; hint = null; msg = ''; after(); api.sidebar(); }
            function giveHint() { if (over() || !(g.hintsLeft > 0)) return; hint = E.next(s()); if (!hint) return; g.hintsLeft--; sel = -1; api.save(); draw(); }
            const COLORS = ['#d93636', '#e87818', '#f2c230', '#198754', '#0f766e', '#2878c8', '#7c3aed', '#db2777'];
            const discInk = c => { const n = parseInt(c.slice(1), 16); return .299 * (n >> 16) + .587 * (n >> 8 & 255) + .114 * (n & 255) > 135 ? '#111' : '#fff'; }; // un disque clair porte un nom noir
            function draw() {
                const st = s(), done = over(), mv = st.moves.length;
                const avail = Math.max(280, Math.min(720, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360))), pw = Math.floor((avail - 16) / 3), dh = Math.max(22, Math.min(34, Math.floor(260 / n)));
                api.sub([i18n('{n} disques', {n}), i18n('minimum : {n} coups', {n: min}), c.line === 'aucune' ? '' : i18n(c.line === 'mere' ? 'Lignée maternelle' : 'Lignée paternelle')].filter(Boolean).join(' · '));
                const pegs = st.pegs.map((p, k) => `<button type="button" class="jhn-peg ${sel === k ? 'is-sel' : ''} ${hint && hint[0] === k ? 'is-from' : ''} ${hint && hint[1] === k ? 'is-to' : ''} ${k === st.target ? 'is-goal' : ''}" data-peg="${k}" aria-label="${esc(i18n('Piquet {n}', {n: k + 1}))} : ${esc(i18n('{n} disques', {n: p.length}))}" ${done ? 'disabled' : ''}>
                    <span class="jhn-stack">${p.map((d, h) => { const nm = g.names?.[d]; return `<span class="jhn-d ${sel === k && h === p.length - 1 ? 'is-up' : ''}" style="--w:${Math.round(28 + 72 * d / n)}%;--dc:${COLORS[(d - 1) % COLORS.length]};--di:${discInk(COLORS[(d - 1) % COLORS.length])};--dh:${dh}px" title="${esc(nm ? nm.name : '')}">${esc(nm ? nm.first : String(d))}</span>`; }).join('')}</span>
                    <small>${k + 1}${k === st.target ? ' 🏁' : ''}</small></button>`).join('');
                const txt = done ? `🏆 ${esc(mv === min ? i18n('Toute la tour est déplacée, en {n} coups : le minimum !', {n: mv}) : i18n('Toute la tour est déplacée, en {n} coups (minimum {m}).', {n: mv, m: min}))}`
                    : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(sel >= 0 ? i18n('Touche le piquet d’arrivée.') : i18n('Touche un piquet pour prendre son disque du dessus.'));
                host.innerHTML = `${sh.bar([player(c, !done, `${mv} / ${min}`)])}
                  <div class="goose-game-layout jct jhn"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jhn-board ${sh.paused ? 'jp-hide' : ''} ${done ? 'is-won' : ''}" style="--pw:${pw}px;--dh:${dh}px;--n:${n}" role="group" aria-label="${esc(i18n('Les trois piquets'))}">${pegs}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${txt}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${hint && !done ? `<p class="jpy-hint">💡 ${esc(i18n('Déplace le disque du piquet {a} vers le piquet {b}.', {a: hint[0] + 1, b: hint[1] + 1}))}</p>` : ''}
                      <p class="jf-small">${esc(i18n('Coups : {n} · minimum : {m}', {n: mv, m: min}))}${done ? '' : ` · ${esc(i18n('encore au moins {n}', {n: E.left(st)}))}`}</p>
                      ${Object.keys(g.names || {}).length ? `<ol class="jhn-names">${Array.from({length: n}, (_, k) => n - k).map(d => `<li><i style="--dc:${COLORS[(d - 1) % COLORS.length]}"></i>${esc(g.names[d]?.name || String(d))}</li>`).join('')}</ol>` : ''}
                      ${undone(g, esc)}${Pl.records.html('hanoi', String(n), i18n('{n} disques', {n}))}
                      <p class="muted jf-small">${esc(i18n('Touches 1, 2, 3 pour les piquets. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                host.querySelectorAll('[data-peg]').forEach(b => b.addEventListener('click', () => peg(Number(b.dataset.peg)), {signal: api.signal}));
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });

    /* ═════════ 💡 Interrupteurs ═════════ */
    const IN_RULES = () => `<p>${i18n('Chaque lampe est un interrupteur : la toucher <b>allume ou éteint</b> cette lampe et ses voisines du dessus, du dessous, de gauche et de droite.')}</p>
        <p>${i18n('Le but : <b>tout éteindre</b>. Chaque grille peut toujours être éteinte ; le nombre d’appuis minimum est affiché.')}</p>
        <p>${i18n('↶ (⌘Z) annule un appui ; 💡 montre une lampe à toucher. Une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'interrupteurs', short: 'Interrupteurs', icon: '💡', label: '💡 Interrupteurs', title: 'Interrupteurs', eyebrow: 'INTERRUPTEURS',
        desc: 'Chaque lampe allume ou éteint aussi ses voisines : éteins toute la grille, de 3 × 3 à 7 × 7.',
        rulesHint: 'Touche une lampe : elle et ses voisines changent. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les lampes du salon', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 5, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: Math.max(3, Math.min(7, Math.round(Number(c.size) || 5))), level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '3 × 3, facile', cfg: {size: 3, level: 'facile'}}, {k: 'classique', name: 'Grille classique', hint: '5 × 5, moyen', cfg: {size: 5, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '7 × 7, difficile', cfg: {size: 7, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [3, 4, 5, 6, 7].map(v => [v, `${v} × ${v}`]), c.size)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Niveau'))}</span>${h.seg('level', LEVELS.map(([v, t]) => [v, h.esc(i18n(t))]), c.level)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({s: C().inter.create(c.size, c.level, window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:inter`)), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().inter, s = () => g.s, n = s().n, recKey = `${n}-${c.level}`;
            let hint = -1, msg = '', focus = -1;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'interrupteurs', title: 'Interrupteurs', rulesHtml: IN_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
            });
            function press(i) {
                if (over() || sh.paused) return;
                g.hist = [...(g.hist || []), i].slice(-200); E.press(s(), i); s().presses++; focus = i; hint = -1; msg = ''; after();
            }
            function after() {
                if (E.won(s())) {
                    sh.settle(); g.finished = true; const sec = Math.max(1, Math.round(sh.elapsed() / 1000));
                    g.status = i18n('Gagné en {t}', {t: Pl.fmt(sh.elapsed())});
                    if (!g.undos) { const r = Pl.records.add('interrupteurs', recKey, 'w', {v: sec, label: i18n('{t} ({size})', {t: Pl.fmt(sec * 1000), size: `${n} × ${n}`}), low: true}, {g}); if (r.newBest) msg = i18n('🏆 Nouveau record : {t} !', {t: Pl.fmt(sec * 1000)}); }
                    api.save(); api.sidebar();
                } else { g.finished = false; g.status = i18n('Lampes allumées : {n}', {n: s().on.filter(Boolean).length}); }
                api.save(); draw();
            }
            function undo() { const i = (g.hist || []).pop(); if (i == null) return; E.press(s(), i); s().presses = Math.max(0, s().presses - 1); g.undos = (g.undos || 0) + 1; hint = -1; msg = ''; after(); api.sidebar(); }
            function giveHint() { if (over() || !(g.hintsLeft > 0)) return; const sol = E.solve(s()); if (!sol?.length) return; hint = sol[0]; focus = hint; g.hintsLeft--; api.save(); draw(); }
            function draw() {
                const st = s(), done = over(), lit = st.on.filter(Boolean).length;
                const avail = Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)), cell = Math.max(34, Math.min(72, Math.floor((avail - 16 - 6 * n) / n))); // 6 px entre les lampes, 8 de marge et 3 de cadre
                api.sub([i18n('Grille {n} × {n}', {n}), i18n((LEVELS.find(x => x[0] === c.level) || LEVELS[1])[1]), i18n('minimum : {n} appuis', {n: st.min})].join(' · '));
                let cells = '';
                for (let i = 0; i < n * n; i++) { const r = Math.floor(i / n), k = i % n; cells += `<button type="button" class="jin-c ${st.on[i] ? 'is-on' : ''} ${hint === i ? 'is-hint' : ''}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${(focus < 0 ? i === 0 : i === focus) ? 0 : -1}" aria-pressed="${!!st.on[i]}" aria-label="${esc(`${st.on[i] ? i18n('Lampe allumée') : i18n('Lampe éteinte')} (${r + 1}, ${k + 1})`)}" ${done ? 'disabled' : ''}><i></i></button>`; }
                const txt = done ? `🏆 ${esc(i18n('Tout est éteint, en {n} appuis !', {n: st.presses}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Lampes allumées : {n}', {n: lit}));
                host.innerHTML = `${sh.bar([player(c, !done, `💡 ${lit}`)])}
                  <div class="goose-game-layout jct jin"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jin-board ${sh.paused ? 'jp-hide' : ''} ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('Les lampes'))}">${cells}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${txt}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${hint >= 0 && !done ? `<p class="jpy-hint">💡 ${esc(i18n('Touche la lampe entourée de vert.'))}</p>` : ''}
                      <p class="jf-small">${esc(i18n('Appuis : {n} · minimum : {m}', {n: st.presses, m: st.min}))}</p>
                      ${undone(g, esc)}${Pl.records.html('interrupteurs', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches et Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jin-board');
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) press(Number(b.dataset.i)); }, {signal: api.signal});
                if (focus >= 0 && !done) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });
})();
