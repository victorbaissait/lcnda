/* LCNDA — 💞 Relie les couples (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-couples-moteur.js).
 * Chaque époux est relié à son époux par un chemin de cases, sans croiser les autres chemins. Les couples viennent de l'arbre
 * (LCNDA_JEUX_LOGIQUE.pool : jamais un vivant ni une fiche confidentielle) ; s'il en manque, des formes (▲ ■ ★…) prennent leur place.
 * Doigt ou souris : on part d'un époux (ou de la fin d'un chemin) et on glisse ; revenir en arrière raccourcit ; passer sur un autre
 * chemin le coupe. Clavier : flèches pour se promener, Entrée pour prendre le crayon, flèches pour tracer, Entrée ou Échap pour le lever,
 * ⌫ pour effacer un chemin. ↶ annule ; 💡 trace un chemin juste ; record = meilleur temps (sans ↶). Parties gardées dans ce navigateur.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, E = () => window.LCNDA_COUPLES, P = () => window.LCNDA_JEUX_PLATEAU, L = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const SIZES = [5, 6, 7, 8, 9, 10, 12];
    const LEVELS = [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']];
    const cleanLevel = v => (LEVELS.some(x => x[0] === v) ? v : 'moyen');
    const HINTS = h => [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    // des couleurs bien différentes (et lisibles en sombre) ; au-delà, la couleur revient mais l'initiale ou la forme change
    const COLORS = ['#d93636', '#2878c8', '#198754', '#e8a400', '#7c3aed', '#e87818', '#db2777', '#0f766e', '#7c4a24', '#4b5563', '#65a30d', '#0891b2'];
    const SHAPES = ['●', '▲', '■', '◆', '★', '♥', '♣', '♠', '✚', '☀', '☾', '✿', '♪', '⬟', '⬢', '✦', '☘', '⚑', '✈', '⚓', '☂', '✎', '♞', '⌂', '☕', '✉', '⚘', '♜', '✧', '❖'];
    const breathe = () => new Promise(res => setTimeout(res, 20));

    const couplesOf = (people, data) => E().couplesOf(people, data?.families || []);
    const mini = p => ({id: p.id, first: p.first || '', last: p.last || '', g: p.g || 'u', photo: p.photo || '', name: p.name || '', by: p.by || 0, dy: p.dy || 0});
    const RULES = () => `<p>${i18n('Chaque couple a ses deux époux posés sur la grille, de la même couleur. Relie chaque époux à son époux par un <b>chemin</b> de cases voisines (en haut, en bas, à gauche, à droite).')}</p>
        <ul><li>${i18n('Les chemins ne se croisent jamais et ne passent jamais sur un autre époux.')}</li>
        <li>${i18n('Avec la règle « toute la grille », chaque case doit servir à un chemin. La grille n’a qu’une seule solution.')}</li>
        <li>${i18n('Pose le doigt sur un époux et glisse jusqu’à l’autre. Revenir en arrière raccourcit le chemin ; passer sur un autre chemin le coupe.')}</li>
        <li>${i18n('Au clavier : flèches pour se promener, Entrée pour prendre le crayon, flèches pour tracer, Entrée ou Échap pour le lever, ⌫ pour effacer le chemin de la case.')}</li></ul>
        <p>${i18n('💡 trace un chemin juste. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;

    J().register({
        key: 'couples', short: 'Relie les couples', icon: '💞', label: '💞 Relie les couples', title: 'Relie les couples', eyebrow: 'RELIE LES COUPLES',
        desc: 'Relie chaque époux à son époux par un chemin, sans croiser les autres chemins : les couples viennent de ton arbre.',
        rulesHint: 'Glisse d’un époux à l’autre. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les mariages du village', fieldsTitle: 'La grille',
        scope: true, unit: 'couple de l’arbre', unitP: 'couples de l’arbre', minPeople: 0, players: {min: 1, max: 1, def: 1},
        usable: (people, c, data) => couplesOf(people, data).length,
        defaults: () => ({size: 7, level: 'moyen', fill: true, faces: true, hints: 3}),
        clean: c => ({...c, size: SIZES.includes(Number(c.size)) ? Number(c.size) : 7, level: cleanLevel(c.level), fill: c.fill !== false, faces: c.faces !== false, hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '5 × 5, facile', cfg: {size: 5, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '8 × 8, moyen', cfg: {size: 8, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '12 × 12, difficile', cfg: {size: 12, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', SIZES.map(v => [v, `${v} × ${v}`]), c.size)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Niveau'))}</span>${h.seg('level', LEVELS.map(([v, t]) => [v, h.esc(i18n(t))]), c.level)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>
            <div class="jsv-radios" role="radiogroup" aria-label="${h.esc(i18n('Quand a-t-on gagné ?'))}">
              <label class="jsv-radio"><input type="radio" name="jcpfill" value="1" data-jcp-fill ${c.fill ? 'checked' : ''}><span><b>${h.esc(i18n('Toute la grille remplie'))}</b><small>✓ ${h.esc(i18n('une seule solution, on peut raisonner'))} · ✗ ${h.esc(i18n('plus long'))}</small></span></label>
              <label class="jsv-radio"><input type="radio" name="jcpfill" value="0" data-jcp-fill ${c.fill ? '' : 'checked'}><span><b>${h.esc(i18n('Les couples reliés suffisent'))}</b><small>✓ ${h.esc(i18n('plus facile pour les enfants'))} · ✗ ${h.esc(i18n('plusieurs façons de gagner'))}</small></span></label></div>
            <div class="jf-checks">${h.toggle('data-jcp-faces', c.faces, i18n('🖼 Les portraits des époux sur la grille (sinon leurs initiales)'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jcp-fill]')) c.fill = t.value === '1'; if (t.matches('[data-jcp-faces]')) c.faces = t.checked; },
        async start(c, src) {
            await breathe();
            const R = L().rng(`${c.seed}:couples`), s = E().create(c.size, c.size, c.level, R); s.fill = c.fill !== false;
            const list = L().shuffle(couplesOf(src.people || [], src.data), L().rng(`${c.seed}:couples-qui`));
            // un couple de l'arbre par paire tant qu'il y en a, puis des formes
            let shape = 0;
            const who = Array.from({length: s.k}, (_, k) => (list[k] ? {a: mini(list[k][0]), b: mini(list[k][1])} : {shape: SHAPES[shape++ % SHAPES.length]}));
            return {s, who, hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E(), st = () => g.s, n = st().w, recKey = `${n}-${c.level}${st().fill ? '' : '-libre'}`;
            let drawing = -1, focus = -1, msg = '', lastHint = -1, gesture = false, kb = false; // kb : on joue au clavier (le focus suit le crayon)
            const over = () => !!g.finished;
            const color = k => COLORS[k % COLORS.length];
            const coupleName = k => { const w = g.who[k]; return w?.a ? i18n('{a} et {b}', {a: nameOf(w.a), b: nameOf(w.b)}) : i18n('Les formes {s}', {s: w?.shape || '?'}); };
            const nameOf = p => [p.first, String(p.last || '').toLocaleUpperCase('fr-FR')].filter(Boolean).join(' ') || i18n('Sans nom');
            const sh = Pl.shell(host, g, api, {
                game: 'couples', title: 'Relie les couples', rulesHtml: RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { drawing = -1; api.save(); draw(); },
                keys: e => {
                    if (e.key === 'Escape' && drawing >= 0) { e.preventDefault(); drawing = -1; endGesture(); drawBoard(); return true; }
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey) return false;
                    const b = document.activeElement?.closest?.('.jcp-board [data-i]'); if (!b) return false;
                    if (['Backspace', 'Delete'].includes(e.key)) { e.preventDefault(); const o = M.owner(st(), Number(b.dataset.i)); if (o) { snap(); M.clear(st(), o.k); after(); } return true; }
                    return false;
                },
            });
            const snap = () => { g.hist = [...(g.hist || []), JSON.stringify(g.s.paths)].slice(-120); };
            function undo() { const prev = (g.hist || []).pop(); if (!prev) return; g.s.paths = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; drawing = -1; msg = ''; api.save(); api.sidebar(); draw(); }
            function win() {
                sh.settle(); g.finished = true; const sec = Math.max(1, Math.round(sh.elapsed() / 1000));
                g.status = i18n('Gagné en {t}', {t: Pl.fmt(sh.elapsed())});
                msg = '';
                if (!g.undos) { const r = Pl.records.add('couples', recKey, 'w', {v: sec, label: i18n('{t} ({size})', {t: Pl.fmt(sec * 1000), size: `${n} × ${n}`}), low: true}, {g}); if (r.newBest) msg = i18n('🏆 Nouveau record : {t} !', {t: Pl.fmt(sec * 1000)}); }
                api.sidebar();
            }
            function after() { drawing = -1; if (!over() && M.won(st())) win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                snap(); const h = M.hint(st()); if (!h) { g.hist.pop(); return; }
                g.hintsLeft--; lastHint = h.k; msg = i18n('💡 Le chemin de {who} est tracé.', {who: coupleName(h.k)}); after();
            }
            function endGesture() { if (!gesture) return; gesture = false; if (M.won(st())) win(); api.save(); draw(); }

            /* ═════ Le dessin ═════ */
            const cellPx = () => { const avail = Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)); return Math.max(28, Math.min(64, Math.floor((avail - 6 - n) / n))); };
            function endHtml(k, which, px) {
                const w = g.who[k], p = w?.a ? w[which] : null;
                if (p && c.faces && px >= 34 && api.UI?.avatar) return `<span class="jcp-end has-face">${api.avatar(p, Math.round(px * 0.74))}</span>`;
                const txt = p ? (p.first || p.last || '?').charAt(0).toLocaleUpperCase('fr-FR') : w?.shape || '?';
                return `<span class="jcp-end" aria-hidden="true">${esc(txt)}</span>`;
            }
            function cellsHtml() {
                const s = st(), px = cellPx(), pos = new Map();
                s.paths.forEach((p, k) => p.forEach((x, j) => pos.set(x, {k, j})));
                let out = '';
                for (let i = 0; i < s.w * s.h; i++) {
                    const r = Math.floor(i / s.w), col = i % s.w, e = s.ends[i], o = pos.get(i), k = e >= 0 ? e : o ? o.k : -1;
                    const arms = [];
                    if (o) { const p = s.paths[o.k]; [p[o.j - 1], p[o.j + 1]].forEach(x => { if (x == null) return; arms.push(x === i - s.w ? 'u' : x === i + s.w ? 'd' : x === i - 1 ? 'l' : 'r'); }); }
                    const linked = k >= 0 && M.linked(s, k);
                    const cls = ['jcp-c', e >= 0 ? 'is-end' : '', o ? 'is-path' : '', linked ? 'is-linked' : '', k === drawing && drawing >= 0 ? 'is-drawing' : '', k === lastHint && lastHint >= 0 ? 'is-hint' : ''].filter(Boolean).join(' ');
                    const isA = e >= 0 && s.ends.indexOf(e) === i, w = e >= 0 ? g.who[e] : null;
                    const label = e >= 0 ? (w?.a ? i18n('{name}, époux de {other}', {name: nameOf(isA ? w.a : w.b), other: nameOf(isA ? w.b : w.a)}) : i18n('Forme {s}', {s: w?.shape || '?'}))
                        : o ? i18n('Chemin de {who}', {who: coupleName(o.k)}) : i18n('Case vide');
                    out += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${col}" tabindex="${i === (focus >= 0 ? focus : 0) ? 0 : -1}" style="${k >= 0 ? `--cc:${color(k)}` : ''}" aria-label="${esc(`${label} (${r + 1}, ${col + 1})${linked ? ` · ${i18n('relié')}` : ''}`)}">${arms.map(a => `<i class="jcp-arm jcp-${a}" aria-hidden="true"></i>`).join('')}${e >= 0 ? endHtml(e, isA ? 'a' : 'b', px) : o ? '<i class="jcp-dot" aria-hidden="true"></i>' : ''}</button>`;
                }
                return out;
            }
            function statusText() {
                const pr = M.progress(st());
                if (over()) return `🏆 ${esc(i18n('Tous les couples sont réunis, en {t} !', {t: Pl.fmt(sh.elapsed())}))}`;
                if (sh.paused) return `⏸ ${esc(i18n('En pause'))}`;
                if (pr.done === st().k && st().fill && pr.used < pr.total) return esc(i18n('Tous les couples sont reliés : il reste {n} cases vides à remplir.', {n: pr.total - pr.used}));
                return esc(i18n('Couples reliés : {n} sur {m}', {n: pr.done, m: st().k}));
            }
            function listHtml() {
                const s = st();
                return `<ul class="jcp-list">${g.who.map((w, k) => `<li class="${M.linked(s, k) ? 'is-done' : ''}" style="--cc:${color(k)}"><button type="button" class="jcp-who" data-jcp-go="${k}" title="${esc(i18n('Aller à ce couple'))}"><i aria-hidden="true">${w.a ? '' : esc(w.shape)}</i><span>${esc(coupleName(k))}${w.a && (w.a.by || w.b.by) ? ` <small>${esc([w.a, w.b].map(p => p.by || '?').join(' · '))}</small>` : ''}</span>${M.linked(s, k) ? ' ✓' : ''}</button></li>`).join('')}</ul>`;
            }
            function drawBoard() {
                const board = host.querySelector('.jcp-board'); if (!board) return draw();
                board.innerHTML = cellsHtml(); board.classList.toggle('is-won', over());
                const stEl = host.querySelector('[data-jcp-status]'); if (stEl) stEl.innerHTML = statusText();
                const li = host.querySelector('[data-jcp-list]'); if (li) li.innerHTML = listHtml();
                if (kb && focus >= 0) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            function draw() {
                const s = st(), done = over(), px = cellPx();
                const hadFocus = !!host.querySelector('.jcp-board')?.contains(document.activeElement);
                api.sub([i18n('Grille {n} × {n}', {n}), i18n((LEVELS.find(x => x[0] === c.level) || LEVELS[1])[1]), i18n('{n} couples', {n: s.k})].join(' · '));
                const real = g.who.filter(w => w.a).length;
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !done, score: `${M.progress(s).done} / ${s.k}`}])}
                  <div class="goose-game-layout jct jcp"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jcp-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${px}px" role="grid" aria-label="${esc(i18n('La grille des couples'))}">${cellsHtml()}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status" data-jcp-status>${statusText()}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      <div data-jcp-list>${listHtml()}</div>
                      ${real < s.k ? `<p class="muted jf-small">${esc(real ? i18n('{n} couples viennent de l’arbre ; les autres sont des formes.', {n: real}) : i18n('Pas assez de couples dans l’arbre (sans les vivants ni les fiches confidentielles) : des formes les remplacent.'))}</p>` : ''}
                      ${g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${Pl.records.html('couples', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, Entrée pour tracer, ⌫ efface un chemin. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind(); bindBoard();
                if ((hadFocus || kb) && focus >= 0) host.querySelector(`.jcp-board [data-i="${focus}"]`)?.focus({preventScroll: true});
            }

            /* ═════ Le doigt, la souris, le clavier ═════ */
            /** aller de la dernière case du chemin jusqu'à i, case par case (le doigt va parfois plus vite que les cases) */
            function walk(k, i) {
                const s = st(); let guard = 0;
                while (guard++ < 40) {
                    const p = s.paths[k]; if (!p.length) return; const last = p[p.length - 1]; if (last === i) return;
                    if (p.includes(i)) { M.drag.step(s, k, i); return; }
                    const lr = Math.floor(last / s.w), lc = last % s.w, tr = Math.floor(i / s.w), tc = i % s.w;
                    const nx = lc !== tc && Math.abs(tc - lc) >= Math.abs(tr - lr) ? last + Math.sign(tc - lc) : last + Math.sign(tr - lr) * s.w;
                    if (!M.drag.step(s, k, nx)) return;
                }
            }
            function bindBoard() {
                const board = host.querySelector('.jcp-board'); if (!board) return;
                const sig = {signal: api.signal}, cellAt = (x, y) => document.elementFromPoint(x, y)?.closest?.('.jcp-board [data-i]');
                let ptr = null;
                board.addEventListener('pointerdown', e => {
                    if (e.button !== 0 || over() || sh.paused) return; const b = e.target.closest('[data-i]'); if (!b) return;
                    const i = Number(b.dataset.i), s = st(), before = JSON.stringify(s.paths);
                    const k = M.drag.start(s, i); if (k < 0) return;
                    e.preventDefault(); kb = false; g.hist = [...(g.hist || []), before].slice(-120); gesture = true; drawing = k; focus = i; lastHint = -1; msg = '';
                    ptr = e.pointerId; try { board.setPointerCapture(e.pointerId); } catch (_) {}
                    drawBoard();
                }, sig);
                board.addEventListener('pointermove', e => {
                    if (ptr !== e.pointerId || drawing < 0) return; const b = cellAt(e.clientX, e.clientY); if (!b) return;
                    const i = Number(b.dataset.i), p = st().paths[drawing]; if (p[p.length - 1] === i) return;
                    walk(drawing, i); focus = st().paths[drawing].slice(-1)[0] ?? i; drawBoard();
                }, sig);
                const up = e => { if (ptr !== e.pointerId) return; ptr = null; drawing = -1; endGesture(); };
                board.addEventListener('pointerup', up, sig); board.addEventListener('pointercancel', up, sig);
                board.addEventListener('focusin', e => { const b = e.target.closest('[data-i]'); if (b) focus = Number(b.dataset.i); }, sig);
                board.addEventListener('keydown', e => {
                    const b = e.target.closest('[data-i]'); if (!b || over() || sh.paused) return; kb = true;
                    const i = Number(b.dataset.i), s = st(), d = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: s.w, ArrowUp: -s.w}[e.key];
                    if (d) {
                        e.preventDefault();
                        const r = Math.floor(i / s.w), j = i + d;
                        if (j < 0 || j >= s.w * s.h || ((d === 1 || d === -1) && Math.floor(j / s.w) !== r)) return;
                        if (drawing >= 0) { if (M.drag.step(s, drawing, j)) { focus = j; if (M.linked(s, drawing)) { drawing = -1; endGesture(); return; } drawBoard(); } return; }
                        focus = j; board.querySelectorAll('[data-i]').forEach(x => { x.tabIndex = Number(x.dataset.i) === j ? 0 : -1; }); board.querySelector(`[data-i="${j}"]`)?.focus();
                        return;
                    }
                    if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        if (drawing >= 0) { drawing = -1; endGesture(); return; }
                        const before = JSON.stringify(s.paths), k = M.drag.start(s, i); if (k < 0) return;
                        g.hist = [...(g.hist || []), before].slice(-120); gesture = true; drawing = k; focus = i; msg = ''; drawBoard();
                    }
                }, sig);
                host.querySelector('[data-jcp-list]')?.addEventListener('click', ev => { const btn = ev.target.closest('[data-jcp-go]'); if (!btn) return; const k = Number(btn.dataset.jcpGo), i = st().ends.indexOf(k); if (i < 0) return; focus = i; const cell = host.querySelector(`.jcp-board [data-i="${i}"]`); host.querySelectorAll('.jcp-board [data-i]').forEach(x => { x.tabIndex = x === cell ? 0 : -1; }); cell?.focus(); }, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (M.won(st())) g.finished = true;
            draw();
        },
    });
})();
