/* LCNDA — 🧠 Casse-tête solo, 3e série : ➰ La boucle, 🏝 Îles et mer, 🌑 Ombres (Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; moteurs app-jeu-casse-tete4a-moteur.js). Même façon de faire que les autres casse-tête
 * (app-jeu-casse-tete3.js) : ✓ vérifier, 💡 un conseil, ↶ annuler, record = meilleur temps (sans ↶), parties gardées dans ce navigateur.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, C = () => window.LCNDA_CASSE_TETE4A, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = h => [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const LEVELS = [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']];
    const cleanLevel = v => (LEVELS.some(x => x[0] === v) ? v : 'moyen');
    const levelTxt = v => i18n((LEVELS.find(x => x[0] === v) || LEVELS[1])[1]);
    const levelRow = (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Niveau'))}</span>${h.seg('level', LEVELS.map(([v, t]) => [v, h.esc(i18n(t))]), c.level)}</div>`;
    const hintRow = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`;
    const sizeRow = (c, h, sizes) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', sizes.map(v => [v, `${v} × ${v}`]), c.size)}</div>`;
    const player = (c, on, score) => ({name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on, score});
    const undone = (g, esc) => (g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : '');
    /** laisser la page afficher « Préparation… » avant une grande génération */
    const breathe = () => new Promise(res => setTimeout(res, 20));
    const rng = (c, k) => window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:${k}`);
    const avail = host => Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 24 : 360));
    const onSeg = (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); };
    const fresh = s => ({s, hist: [], undos: 0, hintsLeft: 0, ms: 0, finished: false, status: i18n('Partie en cours')});

    /** ce qui est commun : historique (↶), fin de partie avec record de temps */
    function common(g, api, sh, game, recKey, recLabel) {
        const snap = () => { g.hist = [...(g.hist || []), JSON.stringify(g.s)].slice(-150); };
        const undo = after => { const prev = (g.hist || []).pop(); if (!prev) return; g.s = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; g.status = i18n('Partie en cours'); after(); api.save(); api.sidebar(); };
        const win = () => {
            sh.settle(); g.finished = true; const sec = Math.max(1, Math.round(sh.elapsed() / 1000));
            g.status = i18n('Gagné en {t}', {t: P().fmt(sh.elapsed())});
            let msg = '';
            if (!g.undos) { const r = P().records.add(game, recKey, 'w', {v: sec, label: i18n('{t} ({size})', {t: P().fmt(sec * 1000), size: recLabel}), low: true}, {g}); if (r.newBest) msg = i18n('🏆 Nouveau record : {t} !', {t: P().fmt(sec * 1000)}); }
            api.save(); api.sidebar(); return msg;
        };
        return {snap, undo, win};
    }

    /* ═════════ ➰ La boucle ═════════ */
    const BL_RULES = () => `<p>${i18n('Trace sur les traits pointillés <b>une seule boucle fermée</b> : elle ne se croise pas, ne se sépare pas, et revient à son point de départ.')}</p>
        <ul><li>${i18n('Un chiffre dans une case dit <b>combien de ses 4 côtés</b> sont pris par la boucle (0, 1, 2 ou 3). Les cases sans chiffre peuvent avoir n’importe quel nombre de côtés.')}</li>
        <li>${i18n('Touche un trait : un trait, puis une croix (« pas de trait ici »), puis plus rien. Clic droit : une croix. On peut aussi glisser d’un point à l’autre pour tracer.')}</li>
        <li>${i18n('Clavier : flèches pour aller de case en case, Maj + flèche pour un trait sur ce côté, Alt + flèche pour une croix.')}</li></ul>
        <p>${i18n('Un chiffre devient gris quand il a son compte. ✓ Vérifier montre les traits faux ; 💡 corrige un trait ou en pose un sûr. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'boucle', short: 'La boucle', icon: '➰', label: '➰ La boucle', title: 'La boucle', eyebrow: 'LA BOUCLE',
        desc: 'Trace une seule boucle fermée sur les traits de la grille : chaque chiffre dit combien de côtés de sa case la boucle utilise. De 5 × 5 à 10 × 10.',
        rulesHint: 'Touche les traits entre les points pour tracer la boucle. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La boucle du dimanche', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 7, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [5, 6, 7, 8, 10].includes(Number(c.size)) ? Number(c.size) : 7, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '5 × 5, facile', cfg: {size: 5, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '7 × 7, moyen', cfg: {size: 7, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '10 × 10, difficile', cfg: {size: 10, level: 'difficile'}}],
        fieldsHtml: (c, h) => `${sizeRow(c, h, [5, 6, 7, 8, 10])}${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg,
        async start(c) { await breathe(); return {...fresh(C().boucle.create(c.size, c.level, rng(c, 'boucle'))), hintsLeft: c.hints}; },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().boucle, s = () => g.s, W = s().W, H = s().H, T = E.topo(W, H), recKey = `${W}-${c.level}`;
            let hint = -1, msg = '', check = false, focus = 0, cell = 40;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'boucle', title: 'La boucle', rulesHtml: BL_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
            });
            const K = common(g, api, sh, 'boucle', recKey, `${W} × ${H}`);
            /** le côté d'une case : 0 haut, 1 bas, 2 gauche, 3 droite (l'ordre de topo.cellEdges) */
            const SIDE = {ArrowUp: 0, ArrowDown: 1, ArrowLeft: 2, ArrowRight: 3};
            function play(e, how) {
                if (over() || sh.paused || e < 0) return;
                K.snap();
                if (how === 'cycle') E.cycle(s(), e); else if (how === 'back') E.cycle(s(), e, true); else E.set(s(), e, how);
                hint = -1; msg = ''; check = false; after();
            }
            function after() { if (E.won(s())) msg = K.win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().e[h.e] = h.v; hint = h.e; g.hintsLeft--; check = false;
                msg = h.wrong ? i18n('💡 Ce trait était faux : il est corrigé.') : h.logic ? i18n('💡 Ce trait se déduit des chiffres et des traits déjà posés.') : '';
                after();
            }
            const vx = v => v % (W + 1), vy = v => Math.floor(v / (W + 1));
            function svgInner() {
                const st = s(), done = over(), conf = E.conflicts(st), wrong = check ? new Set(E.wrong(st)) : new Set(), badV = new Set(conf.verts);
                let out = '';
                for (let e = 0; e < T.E; e++) {
                    const [a, b] = T.edgeVerts[e], x1 = vx(a), y1 = vy(a), x2 = vx(b), y2 = vy(b), v = st.e[e];
                    const cls = [wrong.has(e) ? 'is-wrong' : '', hint === e ? 'is-hint' : ''].filter(Boolean).join(' ');
                    if (v === 1) out += `<line class="jbl-l ${cls}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
                    else {
                        out += `<line class="jbl-g ${hint === e ? 'is-hint' : ''}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
                        if (v === 2 && !done) { const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, d = 0.09; out += `<path class="jbl-x ${cls}" d="M${mx - d} ${my - d}L${mx + d} ${my + d}M${mx + d} ${my - d}L${mx - d} ${my + d}"/>`; }
                    }
                }
                for (let v = 0; v < T.V; v++) out += `<rect class="jbl-p ${badV.has(v) ? 'is-bad' : ''}" x="${vx(v) - 0.065}" y="${vy(v) - 0.065}" width="0.13" height="0.13"/>`;
                return out;
            }
            /** le trait le plus proche d'un point (en cases), ou -1 au milieu d'une case */
            function edgeAt(x, y) {
                const ry = Math.round(y), rx = Math.round(x), dy = Math.abs(y - ry), dx = Math.abs(x - rx);
                if (dy <= dx) { const k = Math.floor(x); return ry < 0 || ry > H || k < 0 || k >= W || dy > 0.34 ? -1 : T.hE(ry, k); }
                const r = Math.floor(y); return rx < 0 || rx > W || r < 0 || r >= H || dx > 0.34 ? -1 : T.vE(r, rx);
            }
            const vertexAt = (x, y) => { const rx = Math.round(x), ry = Math.round(y); return rx < 0 || rx > W || ry < 0 || ry > H || Math.hypot(x - rx, y - ry) > 0.36 ? -1 : ry * (W + 1) + rx; };
            function draw() {
                const hadFocus = !!host.querySelector('.jbl-board')?.contains(document.activeElement);
                const st = s(), done = over(), conf = E.conflicts(st), badC = new Set(conf.cells), wrong = check ? E.wrong(st) : [];
                cell = Math.max(30, Math.min(56, Math.floor((avail(host) - 16) / (W + 0.6))));
                api.sub([i18n('Grille {n} × {n}', {n: W}), levelTxt(c.level)].join(' · '));
                let cells = '';
                for (let i = 0; i < W * H; i++) {
                    const r = Math.floor(i / W), k = i % W, n = st.clue[i], L = T.cellEdges[i].filter(e => st.e[e] === 1).length;
                    const cls = ['jbl-c', n >= 0 && L === n ? 'is-full' : '', badC.has(i) ? 'is-bad' : ''].filter(Boolean).join(' ');
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${i === focus ? 0 : -1}" aria-label="${esc(`${n >= 0 ? i18n('Chiffre {n}', {n}) : i18n('Sans chiffre')} (${r + 1}, ${k + 1}) · ${i18n('côtés tracés : {n}', {n: L})}`)}">${n >= 0 ? n : ''}</button>`;
                }
                const closed = !done && E.closedTooSoon(st);
                const status = done ? `🏆 ${esc(i18n('La boucle est bouclée, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Traits posés : {n}', {n: st.e.filter(v => v === 1).length}));
                host.innerHTML = `${sh.bar([player(c, !done)])}
                  <div class="goose-game-layout jct jbl"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button><small class="muted">${esc(i18n('Toucher un trait : trait, croix, rien · glisser pour tracer.'))}</small></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jbl-board ${done ? 'is-won' : ''}" style="--w:${W};--h:${H};--cell:${cell}px" role="group" aria-label="${esc(i18n('La grille'))}">
                      <svg class="jbl-svg" viewBox="-0.3 -0.3 ${W + 0.6} ${H + 0.6}" aria-hidden="true">${svgInner()}</svg>
                      <div class="jbl-cells" role="grid">${cells}</div></div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.length ? i18n('Traits ou croix faux : {n} (en rouge).', {n: wrong.length}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${closed ? `<p class="jf-small jbl-warn">${esc(i18n('Une boucle est fermée, mais d’autres traits sont ailleurs : il ne faut qu’une seule boucle.'))}</p>` : ''}
                      ${(conf.cells.length || conf.verts.length) && !done ? `<p class="jf-small">${esc(i18n('En rouge : un chiffre dépassé, ou un point où se croisent plus de deux traits.'))}</p>` : ''}
                      ${undone(g, esc)}${Pl.records.html('boucle', recKey, `${W} × ${H}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, Maj + flèche (trait), Alt + flèche (croix). ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jbl-board'), grid = host.querySelector('.jbl-cells');
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                const at = ev => { const r = grid.getBoundingClientRect(); return [(ev.clientX - r.left) / cell, (ev.clientY - r.top) / cell]; };
                // toucher un trait ; glisser d'un point à l'autre pour tracer (ou effacer, si le premier trait était déjà là)
                let drag = null;
                board.addEventListener('pointerdown', ev => {
                    if (done || sh.paused || ev.button !== 0) return;
                    const [x, y] = at(ev); drag = {x: ev.clientX, y: ev.clientY, last: vertexAt(x, y), moved: false, mode: -1};
                    try { board.setPointerCapture(ev.pointerId); } catch (_) {}
                }, sig);
                board.addEventListener('pointermove', ev => {
                    if (!drag) return;
                    if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) > 8) drag.moved = true;
                    if (!drag.moved) return;
                    const [x, y] = at(ev), v = vertexAt(x, y);
                    if (v < 0 || v === drag.last) return;
                    if (drag.last < 0) { drag.last = v; return; }
                    const e = T.between(drag.last, v); drag.last = v; if (e < 0) return;
                    if (drag.mode < 0) { drag.mode = s().e[e] === 1 ? 0 : 1; K.snap(); }
                    s().e[e] = drag.mode; hint = -1; msg = ''; check = false;
                    board.querySelector('.jbl-svg').innerHTML = svgInner();
                }, sig);
                const end = ev => {
                    if (!drag) return; const d = drag; drag = null;
                    if (d.moved) { if (d.mode >= 0) after(); return; }
                    const [x, y] = at(ev), e = edgeAt(x, y);
                    if (e >= 0) play(e, 'cycle');
                };
                board.addEventListener('pointerup', end, sig);
                board.addEventListener('pointercancel', () => { if (drag?.mode >= 0) after(); drag = null; }, sig);
                board.addEventListener('contextmenu', ev => { ev.preventDefault(); if (done || sh.paused) return; const [x, y] = at(ev); play(edgeAt(x, y), 2); }, sig);
                grid.addEventListener('keydown', ev => {
                    const b = ev.target.closest('[data-i]'); if (!b) return;
                    const i = Number(b.dataset.i), side = SIDE[ev.key];
                    if (side === undefined) return;
                    ev.preventDefault();
                    if (ev.shiftKey || ev.altKey) { focus = i; play(T.cellEdges[i][side], ev.altKey ? 2 : 1); grid.ownerDocument.querySelector(`.jbl-cells [data-i="${i}"]`)?.focus({preventScroll: true}); return; }
                    const r = Math.floor(i / W) + (side === 0 ? -1 : side === 1 ? 1 : 0), k = (i % W) + (side === 2 ? -1 : side === 3 ? 1 : 0);
                    if (r < 0 || r >= H || k < 0 || k >= W) return;
                    focus = r * W + k; grid.querySelectorAll('[data-i]').forEach(x => { x.tabIndex = Number(x.dataset.i) === focus ? 0 : -1; }); grid.querySelector(`[data-i="${focus}"]`)?.focus();
                }, sig);
                grid.addEventListener('focusin', ev => { const b = ev.target.closest('[data-i]'); if (b) focus = Number(b.dataset.i); }, sig);
                if (hadFocus && !done) grid.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });

    /** 🏝 et 🌑 : une grille de cases qu'on touche (vide → noir → point/rond → vide), avec ✓, 💡, ↶ */
    function cellGame(o) {
        return function mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C()[o.key], s = () => g.s, n = s().n, recKey = `${n}-${c.level}`;
            let hint = -1, msg = '', check = false, focus = -1;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: o.key, title: o.title, rulesHtml: o.rules,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey) return false;
                    const b = document.activeElement?.closest?.(`.${o.cls}-board [data-i]`); if (!b) return false;
                    if (['Backspace', 'Delete'].includes(e.key)) { e.preventDefault(); set(Number(b.dataset.i), 0); return true; }
                    return false;
                },
            });
            const K = common(g, api, sh, o.key, recKey, `${n} × ${n}`);
            function set(i, v) { const st = s(); if (over() || sh.paused || st.v[i] === v || !E.set({...st, v: st.v.slice()}, i, v)) return; K.snap(); E.set(st, i, v); focus = i; hint = -1; msg = ''; check = false; after(); }
            function cycle(i, back) { const st = s(); if (over() || sh.paused || !E.cycle({...st, v: st.v.slice()}, i, back)) return; K.snap(); E.cycle(st, i, back); focus = i; hint = -1; msg = ''; check = false; after(); }
            function after() { if (E.won(s())) msg = K.win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().v[h.i] = h.v; hint = h.i; focus = h.i; g.hintsLeft--; check = false;
                msg = h.wrong ? i18n('💡 Cette case était fausse : elle est corrigée.') : h.logic ? i18n('💡 Cette case se déduit des règles.') : ''; after();
            }
            function draw() {
                const hadFocus = !!host.querySelector(`.${o.cls}-board`)?.contains(document.activeElement);
                const st = s(), done = over(), bad = new Set(E.conflicts(st)), wrong = check ? new Set(E.wrong(st)) : new Set();
                const cell = Math.max(28, Math.min(54, Math.floor((avail(host) - 10) / n)));
                api.sub([i18n('Grille {n} × {n}', {n}), levelTxt(c.level)].join(' · '));
                let cells = '';
                for (let i = 0; i < n * n; i++) {
                    const r = Math.floor(i / n), k = i % n, v = st.v[i];
                    const cls = [`${o.cls}-c`, v === 1 ? 'is-black' : v === 2 ? 'is-dot' : '', o.given(st, i) ? 'is-given' : '', bad.has(i) ? 'is-bad' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${(focus < 0 ? i === 0 : i === focus) ? 0 : -1}" aria-label="${esc(`${o.say(st, i)} (${r + 1}, ${k + 1})`)}" ${done ? 'disabled' : ''}>${o.inner(st, i)}</button>`;
                }
                const status = done ? `🏆 ${esc(i18n(o.wonTxt, {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(o.status(st));
                host.innerHTML = `${sh.bar([player(c, !done)])}
                  <div class="goose-game-layout jct ${o.cls}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button><small class="muted">${esc(i18n(o.tip))}</small></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="${o.cls}-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Cases fausses : {n} (entourées de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${bad.size && !done ? `<p class="jf-small">${esc(i18n('En rouge : une règle n’est pas respectée.'))}</p>` : ''}
                      ${done ? '' : o.extra(st, esc)}
                      ${undone(g, esc)}${Pl.records.html(o.key, recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, Entrée pour changer la case, ⌫ pour effacer. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector(`.${o.cls}-board`);
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                Pl.gridNav(board, api.signal, {onEnter: b => cycle(Number(b.dataset.i), false)});
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) cycle(Number(b.dataset.i), false); }, sig);
                board.addEventListener('contextmenu', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); cycle(Number(b.dataset.i), true); }, sig);
                if (focus >= 0 && !done && (hadFocus || document.activeElement === document.body)) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        };
    }

    /* ═════════ 🏝 Îles et mer ═════════ */
    const IL_RULES = () => `<p>${i18n('Noircis <b>la mer</b> pour qu’il reste des îles blanches :')}</p>
        <ul><li>${i18n('chaque chiffre est dans <b>une île</b> d’exactement ce nombre de cases (des cases blanches qui se touchent par un côté) ;')}</li>
        <li>${i18n('une île n’a <b>qu’un seul chiffre</b>, et deux îles ne se touchent jamais par un côté ;')}</li>
        <li>${i18n('toute la mer <b>se tient</b> (on va d’une case de mer à toutes les autres par les côtés) ;')}</li>
        <li>${i18n('jamais de <b>carré 2 × 2</b> de mer.')}</li></ul>
        <p>${i18n('Toucher une case : mer (noire), puis point (« c’est une île »), puis vide ; clic droit : dans l’autre sens. Seule la mer compte pour gagner : les points aident à réfléchir.')}</p>
        <p>${i18n('✓ Vérifier montre les cases fausses ; 💡 corrige une erreur ou noircit une case de mer sûre. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'iles', short: 'Îles et mer', icon: '🏝', label: '🏝 Îles et mer', title: 'Îles et mer', eyebrow: 'ÎLES ET MER',
        desc: 'Noircis la mer autour des îles : chaque chiffre est une île de cette taille, la mer se tient tout entière et ne forme jamais de carré 2 × 2.',
        rulesHint: 'Touche une case pour la noircir (mer), encore pour un point (île). Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : L’archipel du lundi', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 7, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [5, 7, 9].includes(Number(c.size)) ? Number(c.size) : 7, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '5 × 5, facile', cfg: {size: 5, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '7 × 7, moyen', cfg: {size: 7, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '9 × 9, difficile', cfg: {size: 9, level: 'difficile'}}],
        fieldsHtml: (c, h) => `${sizeRow(c, h, [5, 7, 9])}${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg,
        async start(c) { await breathe(); return {...fresh(C().iles.create(c.size, c.level, rng(c, 'iles'))), hintsLeft: c.hints}; },
        mount: cellGame({
            key: 'iles', title: 'Îles et mer', rules: IL_RULES, cls: 'jil', wonTxt: 'Toute la mer est trouvée, en {t} !',
            tip: 'Clic : mer, point, vide · clic droit : dans l’autre sens.',
            given: (st, i) => st.num[i] > 0,
            inner: (st, i) => (st.num[i] ? String(st.num[i]) : st.v[i] === 2 ? '•' : ''),
            say: (st, i) => (st.num[i] ? i18n('Île de {n} cases', {n: st.num[i]}) : st.v[i] === 1 ? i18n('Mer') : st.v[i] === 2 ? i18n('Point (île)') : i18n('Vide')),
            status: st => i18n('Cases de mer : {n} sur {m}', {n: st.v.filter(v => v === 1).length, m: st.sol.filter(Boolean).length}),
            extra: () => '',
        }),
    });

    /* ═════════ 🌑 Ombres ═════════ */
    const OM_RULES = () => `<p>${i18n('Noircis des cases pour qu’<b>aucun chiffre ne se répète</b> parmi les cases blanches d’une ligne ou d’une colonne.')}</p>
        <ul><li>${i18n('Deux cases noires ne se touchent <b>jamais par un côté</b> (par un coin, oui).')}</li>
        <li>${i18n('Toutes les cases blanches <b>se tiennent</b> : on va de l’une à l’autre par les côtés.')}</li>
        <li>${i18n('On ne noircit une case que si son chiffre se retrouve, en blanc, dans sa ligne ou sa colonne.')}</li></ul>
        <p>${i18n('Toucher une case : noire, puis rond (« elle reste blanche »), puis vide ; clic droit : dans l’autre sens. Seules les cases noires comptent pour gagner.')}</p>
        <p>${i18n('✓ Vérifier montre les cases fausses ; 💡 corrige une erreur ou noircit une case sûre. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'ombres', short: 'Ombres', icon: '🌑', label: '🌑 Ombres', title: 'Ombres', eyebrow: 'OMBRES',
        desc: 'Noircis des cases pour qu’aucun chiffre ne se répète dans une ligne ou une colonne, sans deux cases noires côte à côte, et les blanches toutes reliées.',
        rulesHint: 'Touche une case pour la noircir, encore pour un rond (blanche sûre). Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les ombres du soir', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 6, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [5, 6, 7, 8, 9].includes(Number(c.size)) ? Number(c.size) : 6, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '5 × 5, facile', cfg: {size: 5, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '7 × 7, moyen', cfg: {size: 7, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '9 × 9, difficile', cfg: {size: 9, level: 'difficile'}}],
        fieldsHtml: (c, h) => `${sizeRow(c, h, [5, 6, 7, 8, 9])}${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg,
        async start(c) { await breathe(); return {...fresh(C().ombres.create(c.size, c.level, rng(c, 'ombres'))), hintsLeft: c.hints}; },
        mount: cellGame({
            key: 'ombres', title: 'Ombres', rules: OM_RULES, cls: 'jom', wonTxt: 'Plus aucun chiffre en double, en {t} !',
            tip: 'Clic : noire, rond, vide · clic droit : dans l’autre sens.',
            given: () => false,
            inner: (st, i) => `<span>${st.num[i]}</span>`,
            say: (st, i) => `${st.num[i]}${st.v[i] === 1 ? ` · ${i18n('noire')}` : st.v[i] === 2 ? ` · ${i18n('blanche sûre')}` : ''}`,
            status: st => i18n('Chiffres encore en double : {n}', {n: C().ombres.doubles(st)}),
            extra: (st, esc) => (C().ombres.linked(st) ? '' : `<p class="jf-small jbl-warn">${esc(i18n('Les cases blanches ne se tiennent plus toutes : une case noire les coupe.'))}</p>`),
        }),
    });
})();
