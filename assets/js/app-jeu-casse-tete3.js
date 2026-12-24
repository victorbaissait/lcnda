/* LCNDA — 🧠 Casse-tête solo, 2e série (1/2) : ∑ Kakuro, 🌉 Les ponts entre les îles, 🔲 Grille binaire (Jeux de la famille,
 * app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-casse-tete3-moteur.js). Plus grand / plus petit et embouteillage :
 * app-jeu-casse-tete3b.js. Même façon de faire que les casse-tête de la 1re série (app-jeu-casse-tete.js) : ✓ vérifier, 💡 un conseil,
 * ↶ annuler, record = meilleur temps (sans ↶), parties gardées dans ce navigateur.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, C = () => window.LCNDA_CASSE_TETE2, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = h => [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const LEVELS = [['facile', 'Facile'], ['moyen', 'Moyen'], ['difficile', 'Difficile']];
    const cleanLevel = v => (LEVELS.some(x => x[0] === v) ? v : 'moyen');
    const levelTxt = v => i18n((LEVELS.find(x => x[0] === v) || LEVELS[1])[1]);
    const levelRow = (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Niveau'))}</span>${h.seg('level', LEVELS.map(([v, t]) => [v, h.esc(i18n(t))]), c.level)}</div>`;
    const hintRow = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`;
    const player = (c, on, score) => ({name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on, score});
    const undone = (g, esc) => (g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : '');
    /** laisser la page afficher « Préparation… » avant une grande génération */
    const breathe = () => new Promise(res => setTimeout(res, 20));
    const rng = (c, k) => window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:${k}`);

    /** ce qui est commun : historique (↶), fin de partie avec record de temps */
    function common(g, api, sh, game, recKey, recLabel) {
        const snap = () => { g.hist = [...(g.hist || []), JSON.stringify(g.s)].slice(-120); };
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
    /** flèches sur une grille où certaines cases ne sont pas des boutons (cases noires) : on saute jusqu'à la prochaine case jouable */
    function skipNav(board, signal, onEnter) {
        if (!board) return;
        const all = () => [...board.querySelectorAll('[data-r][data-c]')];
        const first = all().find(b => b.tabIndex === 0) || all()[0]; all().forEach(b => { b.tabIndex = b === first ? 0 : -1; });
        board.addEventListener('keydown', e => {
            const b = e.target.closest('[data-r][data-c]'); if (!b) return;
            const d = {ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0]}[e.key];
            if (d) {
                e.preventDefault();
                let r = Number(b.dataset.r), c = Number(b.dataset.c);
                for (let k = 0; k < 40; k++) { r += d[0]; c += d[1]; const x = board.querySelector(`[data-r="${r}"][data-c="${c}"]`); if (x) { all().forEach(y => { y.tabIndex = -1; }); x.tabIndex = 0; x.focus(); return; } if (r < 0 || c < 0 || r > 40 || c > 40) return; }
                return;
            }
            if ((e.key === 'Enter' || e.key === ' ') && onEnter) { e.preventDefault(); onEnter(b); }
        }, {signal});
    }
    const avail = host => Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360));

    /* ═════════ ∑ Kakuro (sommes croisées) ═════════ */
    const KK_RULES = () => `<p>${i18n('Remplis les cases blanches avec des chiffres de 1 à 9. Chaque case noire donne une <b>somme</b> : le nombre en haut à droite est la somme des cases blanches à sa droite, celui en bas à gauche la somme des cases en dessous.')}</p>
        <ul><li>${i18n('Dans une même suite de cases, <b>jamais deux fois le même chiffre</b> : 4 en deux cases, c’est 1 + 3, jamais 2 + 2.')}</li>
        <li>${i18n('Touche une case, puis un chiffre (sur le pavé ou au clavier) ; ✏️ pour les notes au crayon. Le panneau montre les combinaisons possibles des deux suites de la case.')}</li>
        <li>${i18n('Quelques grandes grilles donnent un ou deux chiffres de départ, pour qu’il n’y ait qu’une seule solution.')}</li></ul>
        <p>${i18n('✓ Vérifier montre les chiffres faux ; 💡 corrige une erreur ou remplit une case sûre. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'kakuro', short: 'Kakuro', icon: '∑', label: '∑ Kakuro (sommes croisées)', title: 'Kakuro', eyebrow: 'KAKURO',
        desc: 'Des sommes croisées : remplis la grille de chiffres de 1 à 9 pour retrouver les sommes des lignes et des colonnes, sans répéter un chiffre.',
        rulesHint: 'Une case, puis un chiffre ; les sommes sont dans les cases noires. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les sommes du dimanche', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 7, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [5, 7, 9].includes(Number(c.size)) ? Number(c.size) : 7, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '5 × 5, facile', cfg: {size: 5, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '7 × 7, moyen', cfg: {size: 7, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '9 × 9, difficile', cfg: {size: 9, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [[5, '5 × 5'], [7, '7 × 7'], [9, '9 × 9']], c.size)}</div>${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        async start(c) { await breathe(); return {s: C().kakuro.create(c.size, c.level, rng(c, 'kakuro')), hist: [], undos: 0, hintsLeft: c.hints, notesMode: false, ms: 0, finished: false, status: i18n('Partie en cours')}; },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().kakuro, s = () => g.s, N = s().N, n = s().n, recKey = `${n}-${c.level}`;
            let sel = s().white.findIndex((w, i) => w && !s().given?.[i]), hint = -1, msg = '', check = false;
            const over = () => !!g.finished, given = i => !!s().given?.[i];
            const sh = Pl.shell(host, g, api, {
                game: 'kakuro', title: 'Kakuro', rulesHtml: KK_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey || sel < 0) return false;
                    const d = Number(e.key);
                    if (e.key.length === 1 && d >= 1 && d <= 9) { e.preventDefault(); put(d); return true; }
                    if (['Backspace', 'Delete', '0'].includes(e.key)) { e.preventDefault(); put(0); return true; }
                    if (e.key.toLowerCase() === 'n') { e.preventDefault(); g.notesMode = !g.notesMode; api.save(); draw(); return true; }
                    return false;
                },
            });
            const K = common(g, api, sh, 'kakuro', recKey, `${n} × ${n}`);
            function put(v) {
                if (over() || sh.paused || sel < 0 || !s().white[sel] || given(sel)) return;
                const st = s();
                if (v > 0 && g.notesMode && !st.v[sel]) { K.snap(); E.note(st, sel, v); }
                else { if (!v && !st.v[sel] && !st.notes[sel]) return; K.snap(); if (!v) { st.v[sel] = 0; st.notes[sel] = 0; } else E.set(st, sel, v); }
                hint = -1; msg = ''; check = false; after();
            }
            function after() { if (E.won(s())) msg = K.win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().v[h.i] = 0; E.set(s(), h.i, h.v); sel = h.i; hint = h.i; g.hintsLeft--; check = false;
                msg = h.wrong ? i18n('💡 Ce chiffre était faux : il est corrigé.') : h.single ? i18n('💡 Cette case n’avait plus qu’un chiffre possible.') : '';
                after();
            }
            /** les deux suites de la case choisie : « → 16 en 2 cases : 7 + 9 » */
            function combosHtml(st) {
                if (sel < 0 || !st.white[sel] || over()) return '';
                const {runs, of} = E.runs(N, st.white, st.down, st.right);
                return `<div class="jkk-combos">${of[sel].map(x => {
                    const run = runs[x], list = E.combos(run.cells.length, run.sum), shown = list.slice(0, 6);
                    return `<p class="jf-small"><b>${run.dir === 'r' ? '→' : '↓'} ${run.sum}</b> ${esc(i18n('en {n} cases', {n: run.cells.length}))} : ${shown.map(l => esc(l.join(' + '))).join(' · ')}${list.length > shown.length ? ' …' : ''}</p>`;
                }).join('')}</div>`;
            }
            function draw() {
                const hadFocus = !!host.querySelector('.jkk-board')?.contains(document.activeElement);
                const st = s(), done = over(), bad = new Set(E.conflicts(st)), wrong = check ? new Set(E.wrong(st)) : new Set();
                const cell = Math.max(30, Math.min(54, Math.floor((avail(host) - 6 - N) / N)));
                api.sub([i18n('Grille {n} × {n}', {n}), levelTxt(c.level)].join(' · '));
                let cells = '';
                for (let i = 0; i < N * N; i++) {
                    const r = Math.floor(i / N), k = i % N;
                    if (!st.white[i]) {
                        const dn = st.down[i], rt = st.right[i];
                        cells += `<span class="jkk-b ${dn || rt ? 'has-clue' : ''}" ${dn || rt ? `aria-label="${esc([rt ? i18n('vers la droite : {n}', {n: rt}) : '', dn ? i18n('vers le bas : {n}', {n: dn}) : ''].filter(Boolean).join(', '))}"` : 'aria-hidden="true"'}>${rt ? `<b class="jkk-rt">${rt}</b>` : ''}${dn ? `<b class="jkk-dn">${dn}</b>` : ''}</span>`;
                        continue;
                    }
                    const v = st.v[i], cls = ['jkk-c', given(i) ? 'is-given' : '', i === sel ? 'is-sel' : '', bad.has(i) ? 'is-bad' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                    const inner = v ? String(v) : st.notes[i] ? `<span class="jkk-notes">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<i>${st.notes[i] & (1 << d) ? d : ''}</i>`).join('')}</span>` : '';
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${i === sel ? 0 : -1}" aria-label="${esc(`${v || i18n('Vide')} (${r}, ${k})${given(i) ? ` · ${i18n('donné')}` : ''}`)}">${inner}</button>`;
                }
                const left = st.white.filter((w, i) => w && !st.v[i]).length;
                const status = done ? `🏆 ${esc(i18n('Toutes les sommes sont justes, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Cases à remplir : {n}', {n: left}));
                host.innerHTML = `${sh.bar([player(c, !done)])}
                  <div class="goose-game-layout jct jkk"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jkk-board ${done ? 'is-won' : ''}" style="--n:${N};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div></div>
                    <div class="jsd-pad jkk-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Les chiffres'))}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<button type="button" class="button small secondary" data-jkk-d="${d}" ${done ? 'disabled' : ''}>${d}</button>`).join('')}
                      <button type="button" class="button small secondary" data-jkk-d="0" aria-label="${esc(i18n('Effacer'))}" ${done ? 'disabled' : ''}>⌫</button>
                      <button type="button" class="button small ${g.notesMode ? '' : 'secondary'}" data-jkk-notes aria-pressed="${!!g.notesMode}" ${done ? 'disabled' : ''}>✏️ ${esc(i18n('Notes'))}</button></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Chiffres faux : {n} (entourés de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${combosHtml(st)}
                      ${g.notesMode && !done ? `<p class="jf-small">✏️ ${esc(i18n('Notes au crayon : les chiffres touchés s’écrivent en petit.'))}</p>` : ''}
                      ${undone(g, esc)}${Pl.records.html('kakuro', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, chiffres, ⌫ pour effacer, N pour les notes. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jkk-board');
                skipNav(board, api.signal, b => { sel = Number(b.dataset.i); draw(); });
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || sh.paused) return; sel = Number(b.dataset.i); hint = -1; draw(); board.ownerDocument.querySelector(`.jkk-board [data-i="${sel}"]`)?.focus({preventScroll: true}); }, sig);
                board.addEventListener('focusin', e => { const b = e.target.closest('[data-i]'); if (!b || Number(b.dataset.i) === sel) return; sel = Number(b.dataset.i); board.querySelectorAll('.is-sel').forEach(x => x.classList.remove('is-sel')); b.classList.add('is-sel'); const cb = host.querySelector('.jkk-combos'); if (cb) cb.outerHTML = combosHtml(s()) || '<div class="jkk-combos"></div>'; }, sig);
                host.querySelectorAll('[data-jkk-d]').forEach(b => b.addEventListener('click', () => put(Number(b.dataset.jkkD)), sig));
                host.querySelector('[data-jkk-notes]')?.addEventListener('click', () => { g.notesMode = !g.notesMode; api.save(); draw(); }, sig);
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                if (sel >= 0 && !done && hadFocus) board.querySelector(`[data-i="${sel}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });

    /* ═════════ 🌉 Les ponts entre les îles ═════════ */
    const PN_RULES = () => `<p>${i18n('Chaque île porte un nombre : c’est le nombre de <b>ponts</b> qui doivent en partir. Relie les îles par des ponts droits, horizontaux ou verticaux.')}</p>
        <ul><li>${i18n('Entre deux îles, <b>un ou deux ponts</b>, pas plus.')}</li>
        <li>${i18n('Un pont <b>ne croise jamais</b> un autre pont, et ne passe pas par-dessus une île.')}</li>
        <li>${i18n('À la fin, <b>toutes les îles sont reliées</b> entre elles : on peut aller de n’importe quelle île à n’importe quelle autre.')}</li></ul>
        <p>${i18n('Touche une île, puis une île voisine : un pont, deux ponts, puis plus rien. On peut aussi glisser d’une île à l’autre, ou toucher un pont. Clavier : flèches pour aller d’île en île, Maj + flèche pour poser un pont.')}</p>
        <p>${i18n('Une île devient grise quand elle a tous ses ponts. ✓ Vérifier montre les ponts en trop ; 💡 pose ou corrige un pont. ↶ (⌘Z) annule.')}</p>`;
    J().register({
        key: 'ponts', short: 'Ponts', icon: '🌉', label: '🌉 Les ponts entre les îles', title: 'Les ponts entre les îles', eyebrow: 'LES PONTS ENTRE LES ÎLES',
        desc: 'Relie toutes les îles par des ponts droits, un ou deux à la fois, sans jamais les croiser : chaque île dit combien de ponts en partent.',
        rulesHint: 'Touche une île puis une voisine pour poser un pont. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : L’archipel des cousins', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 9, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [7, 9, 11].includes(Number(c.size)) ? Number(c.size) : 9, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '7 × 7, facile', cfg: {size: 7, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '9 × 9, moyen', cfg: {size: 9, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '11 × 11, difficile', cfg: {size: 11, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [[7, '7 × 7'], [9, '9 × 9'], [11, '11 × 11']], c.size)}</div>${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({s: C().ponts.create(c.size, c.level, rng(c, 'ponts')), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().ponts, s = () => g.s, W = s().W, H = s().H, recKey = `${W}-${c.level}`;
            let sel = -1, hint = -1, msg = '', check = false, focus = 0;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'ponts', title: 'Les ponts entre les îles', rulesHtml: PN_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; sel = -1; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
            });
            const K = common(g, api, sh, 'ponts', recKey, `${W} × ${H}`);
            /** l'île voisine dans une direction (par les paires qui se voient) */
            const neighbour = (a, dr, dc) => { const p = s().isl[a]; let best = -1, bd = 99; s().edges.forEach(([x, y]) => { const o = x === a ? y : y === a ? x : -1; if (o < 0) return; const q = s().isl[o], ddr = Math.sign(q.r - p.r), ddc = Math.sign(q.c - p.c); if (ddr === dr && ddc === dc) { const d = Math.abs(q.r - p.r) + Math.abs(q.c - p.c); if (d < bd) { bd = d; best = o; } } }); return best; };
            function link(a, b, back = false) {
                if (over() || sh.paused) return false;
                const e = E.edgeOf(s(), a, b); if (e < 0) { msg = i18n('Ces deux îles ne se voient pas en ligne droite.'); draw(); return false; }
                return cycleEdge(e, back);
            }
            function cycleEdge(e, back = false) {
                if (over() || sh.paused) return false;
                const before = JSON.stringify(g.s);
                if (!E.cycle(s(), e, back)) { msg = i18n('Un pont ne peut pas en croiser un autre.'); draw(); return false; }
                g.hist = [...(g.hist || []), before].slice(-200); hint = -1; msg = ''; check = false; after(); return true;
            }
            function after() { if (E.won(s())) { sel = -1; msg = K.win(); } api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().b[h.e] = h.v; hint = h.e; g.hintsLeft--; check = false; sel = -1;
                msg = h.wrong ? i18n('💡 Il y avait des ponts en trop ici : c’est corrigé.') : ''; after();
            }
            function draw() {
                const hadFocus = !!host.querySelector('.jpn-board')?.contains(document.activeElement);
                const st = s(), done = over(), count = E.count(st), wrong = check ? new Set(E.wrong(st)) : new Set();
                const cell = Math.max(28, Math.min(52, Math.floor((avail(host) - 19) / W)));
                api.sub([i18n('Grille {n} × {n}', {n: W}), levelTxt(c.level), i18n('{n} îles', {n: st.isl.length})].join(' · '));
                const cx = p => p.c + 0.5, cy = p => p.r + 0.5;
                const lines = st.edges.map(([a, b], e) => {
                    const A = st.isl[a], B = st.isl[b], v = st.b[e], horiz = A.r === B.r, off = 0.11;
                    const seg = d => `<line x1="${cx(A) + (horiz ? 0 : d)}" y1="${cy(A) + (horiz ? d : 0)}" x2="${cx(B) + (horiz ? 0 : d)}" y2="${cy(B) + (horiz ? d : 0)}"/>`;
                    const cls = ['jpn-e', v ? `is-${v}` : '', wrong.has(e) ? 'is-wrong' : '', hint === e ? 'is-hint' : ''].filter(Boolean).join(' ');
                    return `<g class="${cls}" data-e="${e}"><line class="jpn-hit" x1="${cx(A)}" y1="${cy(A)}" x2="${cx(B)}" y2="${cy(B)}"/>${v === 1 ? seg(0) : v === 2 ? seg(-off) + seg(off) : ''}</g>`;
                }).join('');
                const isl = st.isl.map((p, a) => {
                    const k = count[a], cls = ['jpn-i', k === p.n ? 'is-full' : '', k > p.n ? 'is-over' : '', a === sel ? 'is-sel' : '', hint >= 0 && st.edges[hint].includes(a) ? 'is-hint' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-a="${a}" style="grid-row:${p.r + 1};grid-column:${p.c + 1}" tabindex="${a === focus ? 0 : -1}" aria-label="${esc(i18n('Île {n} : {k} ponts sur {m}', {n: a + 1, k, m: p.n}))}" ${done ? 'disabled' : ''}>${p.n}</button>`;
                }).join('');
                const fullN = st.isl.filter((p, a) => count[a] === p.n).length;
                const status = done ? `🏆 ${esc(i18n('Toutes les îles sont reliées, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}`
                    : esc(sel >= 0 ? i18n('Touche une île voisine pour poser un pont.') : i18n('Îles complètes : {n} sur {m}', {n: fullN, m: st.isl.length}));
                host.innerHTML = `${sh.bar([player(c, !done, `${fullN} / ${st.isl.length}`)])}
                  <div class="goose-game-layout jct jpn"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jpn-board ${done ? 'is-won' : ''}" style="--w:${W};--h:${H};--cell:${cell}px" role="group" aria-label="${esc(i18n('Les îles'))}">
                      <svg class="jpn-svg" viewBox="0 0 ${W} ${H}" aria-hidden="true">${lines}</svg>${isl}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Ponts en trop : {n} (en rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${done ? '' : `<p class="jf-small">${esc(E.linked(st) ? i18n('Toutes les îles se tiennent.') : i18n('Les îles ne sont pas encore toutes reliées.'))}</p>`}
                      ${undone(g, esc)}${Pl.records.html('ponts', recKey, `${W} × ${H}`)}
                      <p class="muted jf-small">${esc(i18n('Une île puis une voisine, ou glisser ; clic droit sur un pont : un de moins. Flèches : d’île en île ; Maj + flèche : un pont. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jpn-board');
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                let drag = null;
                board.addEventListener('pointerdown', e => { const b = e.target.closest('[data-a]'); if (!b || done || sh.paused || e.button !== 0) return; drag = {a: Number(b.dataset.a), moved: false}; }, sig);
                board.addEventListener('pointermove', e => { if (drag && e.buttons) drag.moved = true; }, sig);
                window.addEventListener('pointerup', e => {
                    if (!drag) return; const d = drag; drag = null; if (!d.moved) return;
                    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.jpn-board [data-a]'); if (!t || Number(t.dataset.a) === d.a) return;
                    board.dataset.dropped = '1'; setTimeout(() => { delete board.dataset.dropped; }, 0); sel = -1; focus = Number(t.dataset.a); link(d.a, Number(t.dataset.a));
                }, sig);
                board.addEventListener('click', e => {
                    if (board.dataset.dropped || done || sh.paused) return;
                    const b = e.target.closest('[data-a]');
                    if (b) { const a = Number(b.dataset.a); focus = a; if (sel >= 0 && sel !== a && E.edgeOf(s(), sel, a) >= 0) { const from = sel; sel = -1; link(from, a); } else { sel = sel === a ? -1 : a; msg = ''; draw(); } host.querySelector(`.jpn-board [data-a="${a}"]`)?.focus({preventScroll: true}); return; }
                    const ed = e.target.closest('[data-e]'); if (ed) { sel = -1; cycleEdge(Number(ed.dataset.e)); }
                }, sig);
                board.addEventListener('contextmenu', e => { const ed = e.target.closest('[data-e]'); if (!ed && !e.target.closest('[data-a]')) return; e.preventDefault(); if (ed && !done && !sh.paused) { sel = -1; cycleEdge(Number(ed.dataset.e), true); } }, sig);
                board.addEventListener('keydown', e => {
                    const b = e.target.closest('[data-a]'); if (!b) return;
                    const d = {ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0]}[e.key], a = Number(b.dataset.a);
                    if (d) { e.preventDefault(); const o = neighbour(a, d[0], d[1]); if (o < 0) return; if (e.shiftKey) { focus = a; link(a, o); host.querySelector(`.jpn-board [data-a="${a}"]`)?.focus({preventScroll: true}); return; } focus = o; board.querySelectorAll('[data-a]').forEach(x => { x.tabIndex = Number(x.dataset.a) === o ? 0 : -1; }); board.querySelector(`[data-a="${o}"]`)?.focus(); return; }
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); b.click(); }
                }, sig);
                if (hadFocus && !done) board.querySelector(`[data-a="${focus}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });

    /* ═════════ 🔲 Grille binaire ═════════ */
    const BN_RULES = () => `<p>${i18n('Remplis la grille de <b>0</b> et de <b>1</b> :')}</p>
        <ul><li>${i18n('jamais <b>trois pareils à la suite</b>, ni en ligne ni en colonne ;')}</li>
        <li>${i18n('<b>autant de 0 que de 1</b> dans chaque ligne et chaque colonne ;')}</li>
        <li>${i18n('deux lignes (ou deux colonnes) ne sont <b>jamais identiques</b>.')}</li></ul>
        <p>${i18n('Toucher une case : 0, puis 1, puis vide (clic droit : dans l’autre sens). Au clavier : 0, 1, ⌫. Les cases qui enfreignent une règle sont en rouge.')}</p>
        <p>${i18n('✓ Vérifier compare avec la solution ; 💡 donne une case. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'binaire', short: 'Grille binaire', icon: '🔲', label: '🔲 Grille binaire', title: 'Grille binaire', eyebrow: 'GRILLE BINAIRE',
        desc: 'Des 0 et des 1 : jamais trois pareils à la suite, autant de 0 que de 1 par ligne et par colonne, et pas deux lignes pareilles.',
        rulesHint: 'Toucher une case : 0, 1, puis vide. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les zéros et les uns', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 8, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [6, 8, 10, 12].includes(Number(c.size)) ? Number(c.size) : 8, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '6 × 6, facile', cfg: {size: 6, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '8 × 8, moyen', cfg: {size: 8, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '12 × 12, difficile', cfg: {size: 12, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [6, 8, 10, 12].map(v => [v, `${v} × ${v}`]), c.size)}</div>${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        async start(c) { await breathe(); return {s: C().binaire.create(c.size, c.level, rng(c, 'binaire')), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}; },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().binaire, s = () => g.s, n = s().n, recKey = `${n}-${c.level}`;
            let hint = -1, msg = '', check = false, focus = -1;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'binaire', title: 'Grille binaire', rulesHtml: BN_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey) return false;
                    const b = document.activeElement?.closest?.('.jbn-board [data-i]'); if (!b) return false;
                    const i = Number(b.dataset.i);
                    if (e.key === '0' || e.key === '1') { e.preventDefault(); set(i, Number(e.key)); return true; }
                    if (['Backspace', 'Delete'].includes(e.key)) { e.preventDefault(); set(i, -1); return true; }
                    return false;
                },
            });
            const K = common(g, api, sh, 'binaire', recKey, `${n} × ${n}`);
            function set(i, v) { const st = s(); if (over() || sh.paused || st.given[i] || st.v[i] === v) return; K.snap(); st.v[i] = v; focus = i; hint = -1; msg = ''; check = false; after(); }
            function cycle(i, back) { const st = s(); if (over() || sh.paused || st.given[i]) return; K.snap(); E.cycle(st, i, back); focus = i; hint = -1; msg = ''; check = false; after(); }
            function after() { if (E.won(s())) msg = K.win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().v[h.i] = h.v; hint = h.i; focus = h.i; g.hintsLeft--; check = false;
                msg = h.wrong ? i18n('💡 Cette case était fausse : elle est corrigée.') : h.logic ? i18n('💡 Cette case se déduit des règles.') : ''; after();
            }
            function draw() {
                const hadFocus = !!host.querySelector('.jbn-board')?.contains(document.activeElement);
                const st = s(), done = over(), bad = new Set(E.conflicts(st)), wrong = check ? new Set(E.wrong(st)) : new Set();
                const cell = Math.max(26, Math.min(52, Math.floor((avail(host) - 6 - n) / n)));
                api.sub([i18n('Grille {n} × {n}', {n}), levelTxt(c.level)].join(' · '));
                let cells = '';
                for (let i = 0; i < n * n; i++) {
                    const r = Math.floor(i / n), k = i % n, v = st.v[i];
                    const cls = ['jbn-c', v === 0 ? 'is-0' : v === 1 ? 'is-1' : '', st.given[i] ? 'is-given' : '', bad.has(i) ? 'is-bad' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${(focus < 0 ? i === 0 : i === focus) ? 0 : -1}" aria-label="${esc(`${v < 0 ? i18n('Vide') : v} (${r + 1}, ${k + 1})${st.given[i] ? ` · ${i18n('donné')}` : ''}`)}" ${done ? 'disabled' : ''}>${v < 0 ? '' : v}</button>`;
                }
                const left = st.v.filter(v => v < 0).length;
                const status = done ? `🏆 ${esc(i18n('Grille remplie, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Cases à remplir : {n}', {n: left}));
                host.innerHTML = `${sh.bar([player(c, !done)])}
                  <div class="goose-game-layout jct jbn"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button><small class="muted">${esc(i18n('Clic : 0, 1, vide · clic droit : dans l’autre sens.'))}</small></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jbn-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Cases fausses : {n} (entourées de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${bad.size && !done ? `<p class="jf-small">${esc(i18n('En rouge : une règle n’est pas respectée.'))}</p>` : ''}
                      ${undone(g, esc)}${Pl.records.html('binaire', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, 0, 1, ⌫. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jbn-board');
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                Pl.gridNav(board, api.signal, {onEnter: b => cycle(Number(b.dataset.i), false)});
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) cycle(Number(b.dataset.i), false); }, sig);
                board.addEventListener('contextmenu', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); cycle(Number(b.dataset.i), true); }, sig);
                if (focus >= 0 && !done && (hadFocus || document.activeElement === document.body)) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });
})();
