/* LCNDA — 🀄 Le mahjong des ancêtres (mahjong solitaire ; Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ;
 * moteur app-jeu-mahjong-moteur.js). Des tuiles empilées : on retire deux tuiles pareilles et libres (même personne, même lieu
 * ou même dessin). Trois dispositions : 🐢 la tortue (simplifiée), 🔺 la pyramide, 🌉 le pont. Les tuiles portent les portraits
 * et les lieux de la généalogie choisie (jamais un vivant ni une fiche confidentielle), complétées de dessins quand il en manque.
 * 💡 un conseil, 🔀 mélanger ce qui reste (toujours faisable), ↶ annuler ; meilleur temps par disposition.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const J = () => window.LCNDA_JEUX_FAMILLE, M = () => window.LCNDA_MAHJONG, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const LAYOUTS = [['tortue', '🐢 La tortue'], ['pyramide', '🔺 La pyramide'], ['pont', '🌉 Le pont']];
    const KINDS = [['famille', '👪 Personnes et lieux'], ['personnes', '🖼 Personnes'], ['lieux', '📍 Lieux'], ['dessins', '🌳 Dessins seulement']];
    const GENERIC = [['🌳', 'Arbre'], ['📜', 'Parchemin'], ['🏠', 'Maison'], ['🗝', 'Clé'], ['🕰', 'Horloge'], ['✒️', 'Plume'], ['📷', 'Photo'], ['✉️', 'Lettre'], ['🧭', 'Boussole'], ['⚓', 'Ancre'],
        ['🌾', 'Blé'], ['🧵', 'Fil'], ['🍞', 'Pain'], ['🐎', 'Cheval'], ['🌹', SENS('Rose', 'rose')], ['🎻', 'Violon'], ['⛵', 'Bateau'], ['🔔', 'Cloche'], ['🌙', 'Lune'], ['☀️', 'Soleil'], ['⭐', 'Étoile'], ['🍎', 'Pomme'],
        ['🐓', 'Coq'], ['🚂', 'Train'], ['🎩', 'Chapeau'], ['🧺', 'Panier'], ['🕯', 'Bougie'], ['🪑', 'Chaise']];
    const RULES = () => `<p>${i18n('Retire toutes les tuiles, deux par deux. Deux tuiles vont ensemble quand elles montrent <b>la même personne, le même lieu ou le même dessin</b>.')}</p>
        <ul><li>${i18n('On ne peut prendre qu’une tuile <b>libre</b> : rien n’est posé dessus, et elle a au moins un côté libre (à gauche ou à droite). Les tuiles bloquées sont grisées.')}</li>
        <li>${i18n('Touche une tuile libre, puis sa jumelle : la paire s’en va.')}</li>
        <li>${i18n('La donne est toujours faisable. Si plus aucune paire n’est libre, « 🔀 Mélanger » redistribue les tuiles qui restent (toujours de façon faisable).')}</li></ul>
        <p>${i18n('💡 (H) montre une paire, ↶ (⌘Z) défait la dernière paire ou le dernier mélange ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    const kindTitle = k => i18n((KINDS.find(x => x[0] === k) || KINDS[0])[1]);
    /** les faces : des personnes (portraits d'abord) et des lieux, puis des dessins pour compléter */
    function buildFaces(people, kind, want, rand) {
        const L = window.LCNDA_JEUX_LOGIQUE, faces = [];
        const persons = kind === 'personnes' || kind === 'famille' ? L.shuffle(people, rand).sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0)).map(p => ({k: 'p', id: p.id, first: p.first, last: p.last, name: p.name, g: p.g, photo: p.photo})) : [];
        const towns = new Set(); if (kind === 'lieux' || kind === 'famille') people.forEach(p => [p.btown, p.dtown, ...(p.homes || [])].forEach(t => { if (t) towns.add(t); }));
        const places = L.shuffle([...towns].sort(), rand).map(t => ({k: 'l', name: t}));
        // moitié personnes, moitié lieux ; ce qui manque d'un côté est pris de l'autre
        let a = Math.min(persons.length, kind === 'famille' ? Math.ceil(want / 2) : want); const b = Math.min(places.length, want - a); a = Math.min(persons.length, want - b);
        faces.push(...persons.slice(0, a), ...places.slice(0, b));
        const used = faces.length;
        L.shuffle(GENERIC, rand).slice(0, Math.max(0, want - used)).forEach(([e, t]) => faces.push({k: 'g', e, t}));
        return faces.slice(0, want);
    }
    J().register({
        key: 'mahjong', short: 'Mahjong', icon: '🀄', label: '🀄 Le mahjong des ancêtres', title: 'Le mahjong des ancêtres', eyebrow: 'MAHJONG',
        desc: 'Le mahjong solitaire avec des tuiles portraits et lieux : retire les paires de tuiles libres (même personne, même lieu ou même dessin) jusqu’à vider la table.',
        rulesHint: 'Une tuile est libre quand rien n’est posé dessus et qu’un de ses côtés est libre. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La tortue du dimanche', fieldsTitle: 'Les tuiles',
        scope: true, players: {min: 1, max: 1, def: 1}, unit: 'personne',
        defaults: () => ({scope: {kind: 'all', gen: 3}, layout: 'tortue', kind: 'famille', dim: true, hints: 5}),
        clean: c => ({...c, layout: LAYOUTS.some(x => x[0] === c.layout) ? c.layout : 'tortue', kind: KINDS.some(x => x[0] === c.kind) ? c.kind : 'famille', dim: c.dim !== false, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 5}),
        ready: [{k: 'tortue', name: 'La tortue', hint: '92 tuiles sur 4 étages', cfg: {layout: 'tortue'}}, {k: 'pyramide', name: 'La pyramide', hint: '56 tuiles, une partie courte', cfg: {layout: 'pyramide'}}, {k: 'pont', name: 'Le pont', hint: '66 tuiles, deux piles et un tablier', cfg: {layout: 'pont'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('La disposition'))}</span>${h.seg('layout', LAYOUTS.map(([v, t]) => [v, h.esc(i18n(t))]), c.layout)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Sur les tuiles'))}</span>${h.seg('kind', KINDS.map(([v, t]) => [v, h.esc(i18n(t))]), c.kind)}</div>
            <p class="muted jf-small">${h.esc(i18n('Quand il manque des personnes ou des lieux, des dessins (arbre, plume, horloge…) complètent le jeu.'))}</p>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-jmj-dim', c.dim, i18n('◐ Griser les tuiles bloquées'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'layout') c.layout = v; if (k === 'kind') c.kind = v; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jmj-dim]')) c.dim = t.checked; },
        start(c, {people}) {
            const L = window.LCNDA_JEUX_LOGIQUE, rand = L.rng(`${c.seed}:mahjong`), nPairs = M().layout(c.layout).length / 2;
            const want = Math.ceil(nPairs / 2), faces = buildFaces(c.kind === 'dessins' ? [] : people || [], c.kind, want, rand);
            const s = M().create(c.layout, faces.length, rand);
            return {s, faces, hist: [], undos: 0, shuffles: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('{n} tuiles à retirer', {n: s.tiles.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Lg = window.LCNDA_JEUX_LOGIQUE, s = () => g.s;
            let sel = -1, hint = null, msg = '', shake = -1;
            const over = () => M().left(s()) === 0;
            const sh = Pl.shell(host, g, api, {
                game: 'mahjong', title: 'Le mahjong des ancêtres', rulesHtml: RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (e.key === 'Escape' && sel >= 0) { sel = -1; draw(); return true; } if (!sh.paused && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'm') { shuffle(); return true; } return false; },
                menu: () => [{icon: '🔀', label: i18n('Mélanger les tuiles qui restent'), run: shuffle}],
            });
            const faceOf = i => g.faces[s().tiles[i].f] || {k: 'g', e: '?', t: '?'};
            const faceName = f => (f.k === 'p' ? f.name : f.k === 'l' ? f.name : i18n(f.t, {ctx: 'mahjong'}));
            function click(i) {
                if (over() || sh.paused) return;
                const st = s();
                if (!st.alive[i]) return;
                if (!M().isFree(st.tiles, st.alive, i)) { shake = i; msg = i18n('Cette tuile est bloquée : il faut d’abord dégager le dessus ou un côté.'); draw(); return; }
                msg = '';
                if (sel < 0 || sel === i) { sel = sel === i ? -1 : i; draw(); return; }
                if (M().canPair(st, sel, i)) {
                    const a = sel; M().pair(st, a, i); g.hist = [...(g.hist || []), {t: 'p', a, b: i}].slice(-200); sel = -1; hint = null;
                    if (over()) finish(); else g.status = i18n('{n} tuiles à retirer', {n: M().left(st)});
                    api.save(); draw(); return;
                }
                sel = i; draw();
            }
            function finish() {
                sh.settle(); g.finished = true; g.status = i18n('Gagné en {t}', {t: Pl.fmt(sh.elapsed())});
                if (!g.undos) { const sec = Math.max(1, Math.round(sh.elapsed() / 1000)); if (Pl.records.add('mahjong', c.layout, 'w', {v: sec, label: Pl.fmt(sec * 1000), low: true}, {g}).newBest) msg = i18n('🏆 Nouveau record : {t} !', {t: Pl.fmt(sec * 1000)}); }
                api.sidebar();
            }
            function shuffle() {
                if (over() || sh.paused) return;
                const before = M().reshuffle(s(), Lg.rng(`${c.seed}:m${g.shuffles}:${g.hist.length}`));
                if (!before) return api.toast?.(i18n('Ces tuiles ne peuvent pas être mélangées.'), 'error');
                g.shuffles = (g.shuffles || 0) + 1; g.hist = [...(g.hist || []), {t: 'm', faces: before.faces, solution: before.solution}].slice(-200); sel = -1; hint = null; msg = i18n('🔀 Les tuiles qui restent sont mélangées.');
                api.save(); draw();
            }
            function undo() {
                const h = (g.hist || []).pop(); if (!h) return;
                const st = s();
                if (h.t === 'p') { st.alive[h.a] = true; st.alive[h.b] = true; } else { h.faces.forEach((f, i) => { st.tiles[i].f = f; }); st.solution = h.solution; }
                g.undos = (g.undos || 0) + 1; g.finished = false; sel = -1; hint = null; msg = ''; g.status = i18n('{n} tuiles à retirer', {n: M().left(st)}); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = M().hint(s()); if (!h) { msg = i18n('Plus aucune paire libre : mélange les tuiles (🔀).'); draw(); return; }
                hint = h; sel = -1; g.hintsLeft--; api.save(); draw();
            }
            function faceHtml(f, W) {
                if (f.k === 'p') return `<span class="jmj-pt">${api.avatar(f, Math.max(20, Math.round(W * 0.62)))}</span>${W >= 40 ? `<small>${esc(f.first || f.name)}</small>` : ''}`;
                if (f.k === 'l') return `<span class="jmj-pin" aria-hidden="true">📍</span><small class="jmj-town">${esc(W >= 40 ? f.name : f.name.slice(0, 4))}</small>`;
                return `<span class="jmj-e" aria-hidden="true">${esc(f.e)}</span>${W >= 44 ? `<small>${esc(i18n(f.t, {ctx: 'mahjong'}))}</small>` : ''}`;
            }
            function draw() {
                const st = s(), tiles = st.tiles, maxX = Math.max(...tiles.map(t => t.x)) + 2, maxY = Math.max(...tiles.map(t => t.y)) + 2, zMax = Math.max(...tiles.map(t => t.z));
                const avail = Math.max(260, Math.min(900, (host.clientWidth || 800) - (window.innerWidth < 900 ? 40 : 360)));
                const W = Math.max(window.innerWidth < 900 ? 20 : 26, Math.min(60, Math.floor((avail - 8 - zMax * 4) / (maxX / 2)))), H = Math.round(W * 1.3), dz = Math.max(3, Math.round(W / 10));
                const free = new Set(M().freeList(tiles, st.alive)), moves = over() ? [] : M().moves(st), fam = tiles.filter(t => g.faces[t.f]?.k !== 'g').length;
                api.sub([i18n((LAYOUTS.find(x => x[0] === c.layout) || LAYOUTS[0])[1]), kindTitle(c.kind), i18n('{a} tuiles de la famille, {b} dessins', {a: fam, b: tiles.length - fam})].join(' · '));
                const order = tiles.map((t, i) => i).filter(i => st.alive[i]).sort((a, b) => tiles[a].z - tiles[b].z || tiles[a].y - tiles[b].y || tiles[a].x - tiles[b].x);
                const body = order.map(i => {
                    const t = tiles[i], f = faceOf(i), isFree = free.has(i);
                    const cls = ['jmj-t', `is-${f.k}`, isFree ? 'is-free' : 'is-blocked', sel === i ? 'is-sel' : '', hint && hint.includes(i) ? 'is-hint' : '', shake === i ? 'is-shake' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-i="${i}" style="left:${t.x * W / 2 + (zMax - t.z) * dz}px;top:${t.y * H / 2 + (zMax - t.z) * dz}px;z-index:${t.z * 1000 + t.y * 30 + t.x}" tabindex="${isFree ? 0 : -1}" aria-label="${esc(faceName(f))}${esc(isFree ? '' : i18n(' (bloquée)'))}" aria-pressed="${sel === i}">${faceHtml(f, W)}</button>`;
                }).join('');
                const status = over() ? `🏆 ${esc(i18n('La table est vide : gagné en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : moves.length ? esc(i18n('{n} tuiles à retirer', {n: M().left(st)})) : `🔀 ${esc(i18n('Plus aucune paire libre : mélange les tuiles (🔀).'))}`;
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: M().left(st)}])}
                  <div class="goose-game-layout jmj"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jmj-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jmj-table ${c.dim ? 'is-dim' : ''}" style="width:${maxX * W / 2 + zMax * dz + 6}px;height:${maxY * H / 2 + zMax * dz + 6}px;--w:${W}px;--h:${H}px" role="group" aria-label="${esc(i18n('La table de mahjong'))}">${body}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${/^🏆/.test(msg) ? 'jp-newrec' : 'jf-small jpe-news'}">${esc(msg)}</p>` : ''}
                      ${over() ? '' : `<p class="jf-small">${esc(api.plural(moves.length, 'paire libre', 'paires libres'))}</p>
                      <div class="jmj-act"><button type="button" class="button small ${moves.length ? 'secondary' : ''}" data-jmj-shuffle>🔀 ${esc(i18n('Mélanger', {ctx: 'mahjong'}))}</button></div>`}
                      ${g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${Pl.records.html('mahjong', c.layout, (LAYOUTS.find(x => x[0] === c.layout) || LAYOUTS[0])[1])}
                      <p class="muted jf-small">${esc(i18n('Touche deux tuiles libres pareilles. ⌘Z annule, H un conseil, M mélange, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('.jmj-table')?.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) click(Number(b.dataset.i)); }, sig);
                host.querySelector('[data-jmj-shuffle]')?.addEventListener('click', shuffle, sig);
                if (sel >= 0) host.querySelector(`.jmj-t[data-i="${sel}"]`)?.focus({preventScroll: true});
                shake = -1;
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
