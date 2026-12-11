/* LCNDA — 🔢 Le 2048 des générations (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-2048-moteur.js).
 * Grille de 4 × 4 à 6 × 6 : deux enfants qui se touchent font un parent, deux parents un grand-parent… jusqu'à l'ancêtre.
 * Chaque tuile porte le nom (et le portrait) de la personne de la lignée directe à cette génération (lignée paternelle :
 * Sosa 1, 2, 4, 8… ; maternelle : 1, 3, 7, 15…), sinon le nom de la génération. Jamais un vivant ni une fiche confidentielle.
 * Flèches du clavier ou glisser du doigt ; ↶ annuler ; meilleur score par taille de grille (sans ↶).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, E = () => window.LCNDA_J2048, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const GEN = ['', 'Enfant', 'Parent', 'Grand-parent', 'Arrière-grand-parent', 'Trisaïeul', 'Quadrisaïeul'];
    const genLabel = k => (GEN[k] ? i18n(GEN[k], k >= 5 ? {ctx: 'g2048'} : undefined) : i18n('Génération {n}', {n: k - 1}));
    const sosaOf = (line, k) => (line === 'mere' ? (k === 1 ? 1 : 2 ** k - 1) : 2 ** (k - 1));
    const TARGETS = [[9, '512'], [10, '1024'], [11, '2048']];
    const KEYS = {ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down'};
    const ARROW = {left: '←', right: '→', up: '↑', down: '↓'};
    const RULES = () => `<p>${i18n('Toutes les tuiles glissent ensemble du côté choisi (flèches du clavier, glisser du doigt ou boutons ← ↑ → ↓). <b>Deux tuiles de la même génération qui se rencontrent fusionnent</b> : deux enfants font un parent, deux parents un grand-parent, et ainsi de suite.')}</p>
        <p>${i18n('Après chaque coup, une nouvelle tuile « enfant » (parfois « parent ») apparaît dans une case vide. Chaque fusion rapporte la valeur de la nouvelle tuile (2, 4, 8… comme au 2048).')}</p>
        <p>${i18n('<b>But</b> : faire naître la tuile de l’ancêtre (512, 1024 ou 2048 selon le réglage). On peut continuer après. La partie finit quand la grille est pleine et qu’aucune fusion n’est possible.')}</p>
        <p>${i18n('Les tuiles portent les noms de la lignée directe (Sosa 1, 2, 4, 8… côté père ou 1, 3, 7, 15… côté mère) quand ils sont connus. ↶ (⌘Z) annule un coup, mais une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'j2048', short: '2048', icon: '🔢', label: '🔢 Le 2048 des générations', title: 'Le 2048 des générations', eyebrow: '2048',
        desc: 'Fais glisser les tuiles : deux enfants font un parent, deux parents un grand-parent… jusqu’à l’ancêtre, avec les noms de ta lignée directe.',
        rulesHint: 'Flèches ou glisser du doigt ; deux tuiles de même génération fusionnent. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le 2048 du soir', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 4, target: 11, line: 'pere', nums: true, hints: 3}),
        clean: c => ({...c, size: [4, 5, 6].includes(Number(c.size)) ? Number(c.size) : 4, target: [9, 10, 11].includes(Number(c.target)) ? Number(c.target) : 11, line: ['pere', 'mere', 'aucune'].includes(c.line) ? c.line : 'pere', nums: c.nums !== false, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3}),
        ready: [{k: 'classic', name: '2048 classique', hint: '4 × 4, jusqu’à 2048', cfg: {size: 4, target: 11}}, {k: 'court', name: 'Partie courte', hint: '4 × 4, jusqu’à 512', cfg: {size: 4, target: 9}}, {k: 'grand', name: 'Grande grille', hint: '6 × 6, plus de place', cfg: {size: 6, target: 11}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [[4, '4 × 4'], [5, '5 × 5'], [6, '6 × 6']], c.size)}</div>
            <div class="jf-row"><span class="jf-lab">🏁 ${h.esc(i18n('La tuile de l’ancêtre'))}</span>${h.seg('target', TARGETS.map(([v, t]) => [v, t]), c.target)}</div>
            <div class="jf-row"><span class="jf-lab">👪 ${h.esc(i18n('Les noms sur les tuiles'))}</span>${h.seg('line', [['pere', h.esc(i18n('Lignée paternelle'))], ['mere', h.esc(i18n('Lignée maternelle'))], ['aucune', h.esc(i18n('Les générations seulement'))]], c.line)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-j48-nums', c.nums, i18n('🔢 Montrer les nombres (2, 4, 8…) sur les tuiles'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'target') c.target = Number(v); if (k === 'line') c.line = v; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-j48-nums]')) c.nums = t.checked; },
        async start(c) {
            const L = window.LCNDA_JEUX_LOGIQUE, line = {};
            if (c.line !== 'aucune') {
                try {
                    const {people} = await J().peopleFor({scope: {kind: 'sosa'}}), bySosa = new Map(people.filter(p => p.sosa).map(p => [p.sosa, p]));
                    for (let k = 1; k <= 16; k++) { const p = bySosa.get(sosaOf(c.line, k)); if (p) line[k] = {id: p.id, first: p.first, last: p.last, name: p.name, g: p.g, photo: p.photo, by: p.by, dy: p.dy}; }
                } catch (_) { /* pas de généalogie lisible : les noms des générations */ }
            }
            return {s: E().create(c.size, L.rng(`${c.seed}:0`), c.target), line, hist: [], undos: 0, hintsLeft: c.hints, keepOn: false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Lg = window.LCNDA_JEUX_LOGIQUE, recKey = `${c.size}-${c.target}`;
            let hint = null, last = null, msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'j2048', title: 'Le 2048 des générations', rulesHtml: RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey) return false; const d = KEYS[e.key]; if (!d) return false; e.preventDefault(); go(d); return true; },
            });
            const nameOf = () => c.players[0]?.name || i18n('Joueur {n}', {n: 1});
            function go(dir) {
                if (over() || sh.paused) return;
                const before = JSON.stringify(g.s), r = E().move(g.s, dir, Lg.rng(`${c.seed}:${g.s.moves + 1}:${g.undos}`));
                if (!r.moved) { last = {bump: dir}; draw(); return; }
                g.hist = [...(g.hist || []), before].slice(-60); hint = null; last = r; msg = '';
                if (r.won && !g.keepOn) msg = i18n('🎉 L’ancêtre est né : {name} ! Tu peux continuer.', {name: tileName(g.s.target)});
                if (r.over) finish(); else g.status = api.plural(g.s.score, 'point');
                api.save(); draw();
            }
            function finish() {
                sh.settle(); g.finished = true; g.status = i18n('Terminée : {pts}', {pts: api.plural(g.s.score, 'point')});
                if (!g.undos) { const rec = Pl.records.add('j2048', recKey, g.s.won ? 'w' : 'l', {v: g.s.score, label: api.plural(g.s.score, 'point')}, {g}); if (rec.newBest) msg = i18n('🏆 Nouveau record : {n} points !', {n: g.s.score}); }
                api.sidebar();
            }
            function undo() {
                const prev = (g.hist || []).pop(); if (!prev) return;
                g.s = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; hint = null; last = null; msg = '';
                g.status = api.plural(g.s.score, 'point'); api.save(); api.sidebar(); draw();
            }
            function giveHint() { if (over() || !(g.hintsLeft > 0)) return; const d = E().bestDir(g.s); if (!d) return; hint = d; g.hintsLeft--; api.save(); draw(); }
            const person = k => g.line?.[k] || null;
            function tileName(k) { const p = person(k); return p ? p.name : genLabel(k); }
            function tileHtml(k, i, cell) {
                const p = person(k), big = cell >= 74, isNew = last?.spawned === i, isMerge = last?.merged?.includes(i);
                return `<div class="j48-tile ${k >= 12 ? 'lv-x' : `lv-${k}`} ${isNew ? 'is-new' : ''} ${isMerge ? 'is-merge' : ''}" role="gridcell" aria-label="${esc(`${genLabel(k)}${p ? ` : ${p.name}` : ''} (${E().value(k)})`)}">
                    ${p && p.photo && big ? `<span class="j48-ph">${api.avatar(p, 30)}</span>` : ''}
                    <b class="j48-gen">${esc(genLabel(k))}</b>${p ? `<span class="j48-nm">${esc(p.first || p.name)}</span>` : ''}${c.nums ? `<em class="j48-v">${E().value(k)}</em>` : ''}</div>`;
            }
            function draw() {
                const s = g.s, n = s.n, wrapW = Math.min(480, (host.clientWidth || 600) - (window.innerWidth < 900 ? 40 : 360)), cell = Math.max(48, Math.floor((Math.max(240, wrapW) - 8 * (n + 1)) / n));
                api.sub([i18n('Grille {n} × {n}', {n}), i18n('jusqu’à {v}', {v: E().value(c.target)}), c.line === 'aucune' ? i18n('Les générations seulement') : i18n(c.line === 'mere' ? 'Lignée maternelle' : 'Lignée paternelle')].join(' · '));
                const best = Pl.records.get('j2048', recKey)?.best?.v || 0;
                const cells = s.cells.map((k, i) => `<div class="j48-cell">${k ? tileHtml(k, i, cell) : ''}</div>`).join('');
                const status = over() ? `🏁 ${esc(i18n('Plus aucun coup possible : {pts}.', {pts: api.plural(s.score, 'point')}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Fais glisser les tuiles (flèches ou doigt).'));
                host.innerHTML = `${sh.bar([{name: nameOf(), color: c.players[0]?.color, on: !over(), score: s.score, extra: best ? `<small>${esc(i18n('record {n}', {n: best}))}</small>` : ''}])}
                  <div class="goose-game-layout j48"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="j48-board ${sh.paused ? 'jp-hide' : ''} ${last?.bump ? 'is-bump' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}" tabindex="0">${cells}</div>
                    <div class="j48-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Faire glisser'))}">${['up', 'left', 'down', 'right'].map(d => `<button type="button" class="button small secondary ${hint === d ? 'is-hint' : ''}" data-j48-dir="${d}" aria-label="${esc(i18n({left: 'Vers la gauche', right: 'Vers la droite', up: 'Vers le haut', down: 'Vers le bas'}[d]))}" ${over() ? 'disabled' : ''}>${ARROW[d]}</button>`).join('')}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${hint && !over() ? `<p class="jpy-hint">💡 ${esc(i18n('Essaie {dir}.', {dir: `${ARROW[hint]} ${i18n({left: 'vers la gauche', right: 'vers la droite', up: 'vers le haut', down: 'vers le bas'}[hint])}`}))}</p>` : ''}
                      <p class="jf-small">${esc(i18n('La plus haute génération : {gen}', {gen: tileName(s.top)}))}</p>
                      <ol class="j48-ladder" aria-label="${esc(i18n('Les générations'))}">${Array.from({length: c.target}, (_, k) => k + 1).map(k => `<li class="${k <= s.top ? 'is-on' : ''}"><i class="lv-${k}" aria-hidden="true"></i><span>${esc(genLabel(k))}${person(k) ? ` · ${esc(person(k).name)}` : ''}</span><em>${E().value(k)}</em></li>`).join('')}</ol>
                      ${g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${Pl.records.html('j2048', recKey, i18n('Grille {n} × {n}', {n}))}
                      <p class="muted jf-small">${esc(i18n('Flèches du clavier ou glisser du doigt. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.j48-board');
                host.querySelectorAll('[data-j48-dir]').forEach(b => b.addEventListener('click', () => go(b.dataset.j48Dir), sig));
                // glisser du doigt ou de la souris
                let st = null;
                board.addEventListener('pointerdown', e => { st = {x: e.clientX, y: e.clientY}; }, sig);
                board.addEventListener('pointerup', e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up')); }, sig);
                board.addEventListener('pointercancel', () => { st = null; }, sig);
                last = null;
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
