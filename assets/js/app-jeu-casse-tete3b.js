/* LCNDA — 🧠 Casse-tête solo, 2e série (2/2) : ≶ Plus grand, plus petit et 🚗 Embouteillage (Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; moteur app-jeu-casse-tete3-moteur.js). Kakuro, ponts, grille binaire : app-jeu-casse-tete3.js.
 * ✓ vérifier, 💡 un conseil, ↶ annuler, records, parties gardées dans ce navigateur, comme les autres casse-tête.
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
    const hintRow = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`;
    const player = (c, on, score, extra) => ({name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on, score, extra});
    const undone = (g, esc) => (g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : '');
    const avail = host => Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 24 : 360));

    /* ═════════ ≶ Plus grand, plus petit ═════════ */
    const SG_RULES = () => `<p>${i18n('Remplis la grille : chaque chiffre (de 1 à la taille de la grille) apparaît <b>une seule fois</b> dans chaque ligne et chaque colonne.')}</p>
        <ul><li>${i18n('Entre deux cases, un signe <b>&lt;</b> ou <b>&gt;</b> dit laquelle est la plus petite ; ∧ et ∨ font de même entre une case et celle du dessous (la pointe montre la plus petite).')}</li>
        <li>${i18n('Touche une case, puis un chiffre (sur le pavé ou au clavier) ; ✏️ pour les notes au crayon. Les chiffres en double et les signes pas respectés sont en rouge.')}</li></ul>
        <p>${i18n('✓ Vérifier montre les chiffres faux ; 💡 corrige une erreur ou remplit une case sûre. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    J().register({
        key: 'signes', short: 'Plus grand, plus petit', icon: '≶', label: '≶ Plus grand, plus petit', title: 'Plus grand, plus petit', eyebrow: 'PLUS GRAND, PLUS PETIT',
        desc: 'Chaque chiffre une fois par ligne et par colonne, en respectant les signes « plus grand » et « plus petit » entre les cases : de 4 × 4 à 7 × 7.',
        rulesHint: 'Une case, puis un chiffre ; respecte les signes < et >. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les signes du mardi', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 5, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [4, 5, 6, 7].includes(Number(c.size)) ? Number(c.size) : 5, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '4 × 4, facile', cfg: {size: 4, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '5 × 5, moyen', cfg: {size: 5, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '7 × 7, difficile', cfg: {size: 7, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [4, 5, 6, 7].map(v => [v, `${v} × ${v}`]), c.size)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Niveau'))}</span>${h.seg('level', LEVELS.map(([v, t]) => [v, h.esc(i18n(t))]), c.level)}</div>${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({s: C().signes.create(c.size, c.level, window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:signes`)), hist: [], undos: 0, hintsLeft: c.hints, notesMode: false, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().signes, s = () => g.s, n = s().n, recKey = `${n}-${c.level}`;
            let sel = s().given.indexOf(0), hint = -1, msg = '', check = false;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'signes', title: 'Plus grand, plus petit', rulesHtml: SG_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey || sel < 0) return false;
                    const d = Number(e.key);
                    if (e.key.length === 1 && d >= 1 && d <= n) { e.preventDefault(); put(d); return true; }
                    if (['Backspace', 'Delete', '0'].includes(e.key)) { e.preventDefault(); put(0); return true; }
                    if (e.key.toLowerCase() === 'n') { e.preventDefault(); g.notesMode = !g.notesMode; api.save(); draw(); return true; }
                    return false;
                },
            });
            const snap = () => { g.hist = [...(g.hist || []), JSON.stringify(g.s)].slice(-120); };
            function undo() { const prev = (g.hist || []).pop(); if (!prev) return; g.s = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; hint = -1; msg = ''; check = false; api.save(); api.sidebar(); draw(); }
            function put(v) {
                if (over() || sh.paused || sel < 0 || s().given[sel]) return;
                const st = s();
                if (v > 0 && g.notesMode && !st.v[sel]) { snap(); E.note(st, sel, v); }
                else { if (!v && !st.v[sel] && !st.notes[sel]) return; snap(); if (!v) { st.v[sel] = 0; st.notes[sel] = 0; } else E.set(st, sel, v); }
                hint = -1; msg = ''; check = false; after();
            }
            function after() {
                if (E.won(s())) {
                    sh.settle(); g.finished = true; const sec = Math.max(1, Math.round(sh.elapsed() / 1000));
                    g.status = i18n('Gagné en {t}', {t: Pl.fmt(sh.elapsed())});
                    if (!g.undos) { const r = Pl.records.add('signes', recKey, 'w', {v: sec, label: i18n('{t} ({size})', {t: Pl.fmt(sec * 1000), size: `${n} × ${n}`}), low: true}, {g}); if (r.newBest) msg = i18n('🏆 Nouveau record : {t} !', {t: Pl.fmt(sec * 1000)}); }
                    api.sidebar();
                }
                api.save(); draw();
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                snap(); s().v[h.i] = 0; E.set(s(), h.i, h.v); sel = h.i; hint = h.i; g.hintsLeft--; check = false;
                msg = h.wrong ? i18n('💡 Ce chiffre était faux : il est corrigé.') : h.single ? i18n('💡 Cette case n’avait plus qu’un chiffre possible.') : '';
                after();
            }
            function draw() {
                const hadFocus = !!host.querySelector('.jsigne-board')?.contains(document.activeElement);
                const st = s(), done = over(), bad = new Set(E.conflicts(st)), wrong = check ? new Set(E.wrong(st)) : new Set();
                const cell = Math.max(34, Math.min(58, Math.floor((avail(host) - 10) / (n + (n - 1) * 0.42))));
                api.sub([i18n('Grille {n} × {n}', {n}), levelTxt(c.level)].join(' · '));
                let html = '';
                for (let R = 0; R < 2 * n - 1; R++) for (let K = 0; K < 2 * n - 1; K++) {
                    if (R % 2 && K % 2) { html += '<i class="jsigne-x" aria-hidden="true"></i>'; continue; }
                    if (R % 2) { const k = st.vt[((R - 1) / 2) * n + K / 2]; html += `<i class="jsigne-s jsigne-sv" aria-hidden="true">${k === 1 ? '∧' : k === 2 ? '∨' : ''}</i>`; continue; }
                    if (K % 2) { const k = st.h[(R / 2) * (n - 1) + (K - 1) / 2]; html += `<i class="jsigne-s" aria-hidden="true">${k === 1 ? '&lt;' : k === 2 ? '&gt;' : ''}</i>`; continue; }
                    const r = R / 2, k = K / 2, i = r * n + k, v = st.v[i];
                    const cls = ['jsigne-c', st.given[i] ? 'is-given' : '', i === sel ? 'is-sel' : '', bad.has(i) && !st.given[i] ? 'is-bad' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                    const inner = v ? String(v) : st.notes[i] ? `<span class="jkk-notes jsigne-notes" style="--nc:${n <= 4 ? 2 : 3}">${Array.from({length: n}, (_, d) => `<i>${st.notes[i] & (1 << (d + 1)) ? d + 1 : ''}</i>`).join('')}</span>` : '';
                    // les signes autour de la case, lus à voix haute
                    const around = [];
                    if (k < n - 1 && st.h[r * (n - 1) + k]) around.push(i18n(st.h[r * (n - 1) + k] === 1 ? 'plus petite que sa voisine de droite' : 'plus grande que sa voisine de droite'));
                    if (r < n - 1 && st.vt[r * n + k]) around.push(i18n(st.vt[r * n + k] === 1 ? 'plus petite que celle du dessous' : 'plus grande que celle du dessous'));
                    html += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${i === Math.max(0, sel) ? 0 : -1}" aria-label="${esc(`${v || i18n('Vide')} (${r + 1}, ${k + 1})${st.given[i] ? ` · ${i18n('donné')}` : ''}${around.length ? ` · ${around.join(', ')}` : ''}`)}">${inner}</button>`;
                }
                const left = st.v.filter(v => !v).length;
                const status = done ? `🏆 ${esc(i18n('Grille remplie, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Cases à remplir : {n}', {n: left}));
                const cols = Array(n).fill('var(--cell)').join(' var(--sg) ');
                host.innerHTML = `${sh.bar([player(c, !done)])}
                  <div class="goose-game-layout jct jsg"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jsigne-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px;--sg:${Math.round(cell * 0.42)}px;grid-template-columns:${cols};grid-template-rows:${cols}" role="grid" aria-label="${esc(i18n('La grille'))}">${html}</div></div>
                    <div class="jsd-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Les chiffres'))}">${Array.from({length: n}, (_, d) => `<button type="button" class="button small secondary" data-jsg-d="${d + 1}" ${done ? 'disabled' : ''}>${d + 1}</button>`).join('')}
                      <button type="button" class="button small secondary" data-jsg-d="0" aria-label="${esc(i18n('Effacer'))}" ${done ? 'disabled' : ''}>⌫</button>
                      <button type="button" class="button small ${g.notesMode ? '' : 'secondary'}" data-jsg-notes aria-pressed="${!!g.notesMode}" ${done ? 'disabled' : ''}>✏️ ${esc(i18n('Notes'))}</button></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Chiffres faux : {n} (entourés de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${g.notesMode && !done ? `<p class="jf-small">✏️ ${esc(i18n('Notes au crayon : les chiffres touchés s’écrivent en petit.'))}</p>` : ''}
                      ${undone(g, esc)}${Pl.records.html('signes', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, chiffres, ⌫ pour effacer, N pour les notes. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jsigne-board');
                Pl.gridNav(board, api.signal, {onEnter: b => { sel = Number(b.dataset.i); draw(); }});
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || sh.paused) return; sel = Number(b.dataset.i); hint = -1; draw(); board.ownerDocument.querySelector(`.jsigne-board [data-i="${sel}"]`)?.focus({preventScroll: true}); }, sig);
                board.addEventListener('focusin', e => { const b = e.target.closest('[data-i]'); if (!b || Number(b.dataset.i) === sel) return; sel = Number(b.dataset.i); board.querySelectorAll('.is-sel').forEach(x => x.classList.remove('is-sel')); b.classList.add('is-sel'); }, sig);
                host.querySelectorAll('[data-jsg-d]').forEach(b => b.addEventListener('click', () => put(Number(b.dataset.jsgD)), sig));
                host.querySelector('[data-jsg-notes]')?.addEventListener('click', () => { g.notesMode = !g.notesMode; api.save(); draw(); }, sig);
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                if (sel >= 0 && !done && hadFocus) board.querySelector(`[data-i="${sel}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });

    /* ═════════ 🚗 Embouteillage ═════════ */
    const BC_COLORS = ['#2878c8', '#198754', '#e87818', '#7c3aed', '#0f766e', '#db2777', '#a16207', '#4b5563', '#0891b2', '#65a30d', '#9333ea', '#b45309', '#1d4ed8', '#be123c', '#047857'];
    const BC_GROUPS = [['facile', 'Facile', 0, 12], ['moyen', 'Moyen', 12, 24], ['difficile', 'Difficile', 24, 36]];
    const BC_RULES = () => `<p>${i18n('Le parking est bouché ! Fais sortir <b>la voiture rouge</b> par la sortie à droite.')}</p>
        <ul><li>${i18n('Chaque voiture (2 cases) ou camion (3 cases) avance ou recule <b>seulement dans son sens</b> : jamais de côté, jamais par-dessus un autre.')}</li>
        <li>${i18n('Glisse un véhicule avec le doigt ou la souris ; ou touche-le, puis les flèches (à l’écran ou au clavier).')}</li>
        <li>${i18n('Un coup = un véhicule déplacé, d’autant de cases qu’on veut. Le nombre minimum de coups de chaque niveau est affiché.')}</li></ul>
        <p>${i18n('36 niveaux, du plus simple au plus rusé, tous vérifiés par l’ordinateur. 💡 montre le prochain coup d’une solution la plus courte ; ↶ (⌘Z) annule ; ↺ recommence.')}</p>`;
    J().register({
        key: 'bouchons', short: 'Embouteillage', icon: '🚗', label: '🚗 Embouteillage', title: 'Embouteillage', eyebrow: 'EMBOUTEILLAGE',
        desc: 'Fais sortir la voiture rouge du parking en déplaçant les autres voitures et camions : 36 niveaux, avec le nombre minimum de coups.',
        rulesHint: 'Glisse les véhicules dans leur sens pour libérer la sortie. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le parking du marché', fieldsTitle: 'Les niveaux',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({level: 0, hints: 3}),
        clean: c => ({...c, level: Math.max(0, Math.min(C().bouchons.count - 1, Math.floor(Number(c.level) || 0))), hints: cleanHints(c.hints)}),
        ready: [{k: 'debut', name: 'Pour commencer', hint: 'Niveau 1, avec des conseils', cfg: {level: 0, hints: 10}}, {k: 'moyen', name: 'Niveaux moyens', hint: 'Niveau 13', cfg: {level: 12, hints: 5}}, {k: 'ruse', name: 'Les plus rusés', hint: 'Niveau 25, sans conseil', cfg: {level: 24, hints: 0}}],
        fieldsHtml: (c, h) => `${BC_GROUPS.map(([k, t, a, b]) => `<div class="jf-row"><span class="jf-lab">🚗 ${h.esc(i18n(t))}</span><div class="jbc-lvls">${h.seg('level', Array.from({length: b - a}, (_, j) => [a + j, String(a + j + 1)]), c.level)}</div></div>`).join('')}${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'level') c.level = Number(v); if (k === 'hints') c.hints = Number(v); },
        start: c => ({s: C().bouchons.create(c.level), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().bouchons, s = () => g.s, N = E.N;
            let sel = -1, hint = null, msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'bouchons', title: 'Embouteillage', rulesHtml: BC_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    const b = document.activeElement?.closest?.('.jbc-board [data-k]'), k = b ? Number(b.dataset.k) : sel;
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey || k < 0) return false;
                    const v = s().cars[k], d = {ArrowRight: [1, 'h'], ArrowLeft: [-1, 'h'], ArrowDown: [1, 'v'], ArrowUp: [-1, 'v']}[e.key];
                    if (!d || (d[1] === 'h') !== v.h) return false;
                    e.preventDefault(); move(k, d[0]); host.querySelector(`.jbc-board [data-k="${k}"]`)?.focus({preventScroll: true}); return true;
                },
            });
            const lvTxt = lv => i18n('Niveau {n}', {n: lv + 1}), solved = lv => (Pl.records.get('bouchons', `n${lv}`)?.w || 0) > 0;
            function move(k, d) {
                if (over() || sh.paused) return false;
                const before = JSON.stringify(g.s);
                if (!E.move(s(), k, d)) return false;
                g.hist = [...(g.hist || []), before].slice(-400); sel = k; hint = null; msg = '';
                if (E.won(s())) win();
                api.save(); draw(); return true;
            }
            function win() {
                sh.settle(); g.finished = true; sel = -1; const n = s().moves, min = E.min(s().lv);
                g.status = i18n('Niveau {n} réussi en {moves}', {n: s().lv + 1, moves: api.plural(n, 'coup')});
                const r = Pl.records.add('bouchons', `n${s().lv}`, 'w', {v: n, label: api.plural(n, 'coup'), low: true}, {g, id: `n${s().lv}`});
                msg = r.newBest && r.rec.w > 1 ? i18n('🏆 Nouveau record pour ce niveau : {n} coups !', {n}) : '';
                if (n === min) msg = `${msg ? `${msg} ` : ''}${i18n('⭐ Le minimum de coups : parfait !')}`;
                api.sidebar();
            }
            function undo() { const prev = (g.hist || []).pop(); if (!prev) return; g.s = JSON.parse(prev); s().last = -1; g.undos = (g.undos || 0) + 1; g.finished = false; hint = null; msg = ''; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw(); }
            function setLevel(lv) {
                sh.settle(); g.s = E.create(lv); g.cfg.level = g.s.lv; g.hist = []; g.undos = 0; g.finished = false; g.ms = 0; g._rec = {}; sel = -1; hint = null; msg = '';
                g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function restart() { if (!s().moves) return; const before = JSON.stringify(g.s); g.s = E.create(s().lv); g.hist = [...(g.hist || []), before].slice(-400); g.finished = false; hint = null; msg = ''; sel = -1; api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                hint = h; sel = h.k; g.hintsLeft--; api.save(); draw();
            }
            const dirTxt = (v, d) => i18n(v.h ? (d > 0 ? 'vers la droite' : 'vers la gauche') : (d > 0 ? 'vers le bas' : 'vers le haut'));
            const carName = (v, k) => (k === 0 ? i18n('La voiture rouge') : i18n(v.len === 3 ? 'Camion {id}' : 'Voiture {id}', {id: v.id}));
            function draw() {
                const st = s(), done = over(), min = E.min(st.lv), cell = Math.max(44, Math.min(72, Math.floor((Math.min(avail(host), 520) - 30) / N)));
                const best = Pl.records.get('bouchons', `n${st.lv}`)?.best?.v || 0;
                api.sub([lvTxt(st.lv), i18n('minimum : {n} coups', {n: min})].join(' · '));
                const ranges = sel >= 0 ? E.range(st.cars, sel) : [];
                const cars = st.cars.map((v, k) => {
                    const cls = ['jbc-car', k === 0 ? 'is-red' : '', v.h ? 'is-h' : 'is-v', v.len === 3 ? 'is-truck' : '', k === sel ? 'is-sel' : '', hint && hint.k === k ? 'is-hint' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-k="${k}" style="--r:${v.r};--c:${v.c};--len:${v.len};--cc:${k === 0 ? '#d93636' : BC_COLORS[(k - 1) % BC_COLORS.length]}" tabindex="${(sel < 0 ? k === 0 : k === sel) ? 0 : -1}" aria-pressed="${k === sel}" aria-label="${esc(`${carName(v, k)} (${i18n(v.h ? 'se déplace à gauche ou à droite' : 'se déplace en haut ou en bas')})`)}" ${done ? 'disabled' : ''}><span aria-hidden="true">${k === 0 ? '🚗' : ''}</span></button>`;
                }).join('');
                const ghost = hint && !done ? (() => { const v = st.cars[hint.k]; return `<i class="jbc-ghost ${v.h ? 'is-h' : 'is-v'}" style="--r:${v.h ? v.r : v.r + hint.d};--c:${v.h ? v.c + hint.d : v.c};--len:${v.len}" aria-hidden="true"></i>`; })() : '';
                const arrows = sel >= 0 && !done ? (st.cars[sel].h ? [[-1, '◀', 'Vers la gauche'], [1, '▶', 'Vers la droite']] : [[-1, '▲', 'Vers le haut'], [1, '▼', 'Vers le bas']]) : [];
                const status = done ? `🏆 ${esc(i18n('La voiture rouge est sortie, en {n} coups (minimum {m}) !', {n: st.moves, m: min}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}`
                    : esc(sel >= 0 ? i18n('Glisse le véhicule ou utilise les flèches.') : i18n('Touche ou glisse un véhicule.'));
                host.innerHTML = `${sh.bar([player(c, !done, `${st.moves} / ${min}`, best ? `<small>${esc(i18n('record {n}', {n: best}))}</small>` : '')])}
                  <div class="goose-game-layout jct jbc"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jbc-wrap ${sh.paused ? 'jp-hide' : ''}"><div class="jbc-board ${done ? 'is-won' : ''}" style="--n:${N};--cell:${cell}px;--exit:${E.EXIT}" role="group" aria-label="${esc(i18n('Le parking'))}">
                      <i class="jbc-exit" aria-hidden="true">${esc(i18n('Sortie'))} ➜</i>${ghost}${cars}</div></div>
                    <div class="jsd-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Déplacer'))}">${arrows.map(([d, t, lab]) => `<button type="button" class="button small secondary" data-jbc-d="${d}" aria-label="${esc(i18n(lab))}" ${ranges.includes(d) ? '' : 'disabled'}>${t}</button>`).join('')}
                      <button type="button" class="button small secondary" data-jbc-restart ${st.moves ? '' : 'disabled'}>↺ ${esc(i18n('Recommencer le niveau'))}</button>
                      ${done && st.lv < E.count - 1 ? `<button type="button" class="button small" data-jbc-next>${esc(i18n('Niveau suivant'))} ▶</button>` : ''}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${hint && !done ? `<p class="jpy-hint">💡 ${esc(i18n('{car} : {n} case(s) {dir}.', {car: carName(st.cars[hint.k], hint.k), n: Math.abs(hint.d), dir: dirTxt(st.cars[hint.k], hint.d)}))} ${esc(i18n('Encore {n} coups au mieux.', {n: hint.left}))}</p>` : ''}
                      <p class="jf-small">${esc(i18n('Coups : {n} · minimum : {m}', {n: st.moves, m: min}))}</p>
                      <p class="jf-lab jf-small">${esc(i18n('Les niveaux'))}</p>
                      <div class="jbc-lvls" role="group" aria-label="${esc(i18n('Les niveaux'))}">${Array.from({length: E.count}, (_, i) => `<button type="button" class="${i === st.lv ? 'is-active' : ''} ${solved(i) ? 'is-done' : ''}" data-jbc-lv="${i}" aria-pressed="${i === st.lv}" title="${esc(`${solved(i) ? i18n('Niveau {n} : réussi', {n: i + 1}) : lvTxt(i)} · ${i18n('minimum : {n} coups', {n: E.min(i)})}`)}">${i + 1}${solved(i) ? '✓' : ''}</button>`).join('')}</div>
                      ${undone(g, esc)}${Pl.records.html('bouchons', `n${st.lv}`, lvTxt(st.lv))}
                      <p class="muted jf-small">${esc(i18n('Glisser un véhicule, ou le toucher puis les flèches. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jbc-board');
                host.querySelectorAll('[data-jbc-d]').forEach(b => b.addEventListener('click', () => { if (sel >= 0) move(sel, Number(b.dataset.jbcD)); }, sig));
                host.querySelectorAll('[data-jbc-lv]').forEach(b => b.addEventListener('click', () => setLevel(Number(b.dataset.jbcLv)), sig));
                host.querySelector('[data-jbc-next]')?.addEventListener('click', () => setLevel(st.lv + 1), sig);
                host.querySelector('[data-jbc-restart]')?.addEventListener('click', restart, sig);
                // glisser : le véhicule suit le doigt dans son sens, jusqu'au premier obstacle ; lâché, il se pose sur la case la plus proche
                let drag = null;
                board.addEventListener('pointerdown', e => {
                    const b = e.target.closest('[data-k]'); if (!b || done || sh.paused || e.button !== 0) return;
                    const k = Number(b.dataset.k), rg = E.range(s().cars, k);
                    drag = {k, b, x: e.clientX, y: e.clientY, lo: Math.min(0, ...rg), hi: Math.max(0, ...rg), d: 0, moved: false};
                    try { b.setPointerCapture(e.pointerId); } catch (_) {}
                }, sig);
                board.addEventListener('pointermove', e => {
                    if (!drag) return; const v = s().cars[drag.k], px = v.h ? e.clientX - drag.x : e.clientY - drag.y;
                    if (Math.abs(px) > 6) drag.moved = true; if (!drag.moved) return;
                    const lim = Math.max(drag.lo * cell, Math.min(drag.hi * cell, px)); drag.d = Math.round(lim / cell);
                    drag.b.style.transform = v.h ? `translateX(${lim}px)` : `translateY(${lim}px)`; drag.b.classList.add('is-drag');
                }, sig);
                const end = () => {
                    if (!drag) return; const d = drag; drag = null; d.b.style.transform = ''; d.b.classList.remove('is-drag');
                    if (!d.moved) { sel = sel === d.k ? -1 : d.k; hint = hint && hint.k === d.k ? hint : null; draw(); host.querySelector(`.jbc-board [data-k="${d.k}"]`)?.focus({preventScroll: true}); return; }
                    if (!d.d || !move(d.k, d.d)) draw();
                    host.querySelector(`.jbc-board [data-k="${d.k}"]`)?.focus({preventScroll: true});
                };
                board.addEventListener('pointerup', end, sig); board.addEventListener('pointercancel', end, sig);
                board.addEventListener('keydown', e => {
                    const b = e.target.closest('[data-k]'); if (!b) return;
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); const k = Number(b.dataset.k); sel = sel === k ? -1 : k; draw(); host.querySelector(`.jbc-board [data-k="${k}"]`)?.focus({preventScroll: true}); }
                }, sig);
                board.addEventListener('focusin', e => { const b = e.target.closest('[data-k]'); if (b && sel >= 0 && Number(b.dataset.k) !== sel) { sel = Number(b.dataset.k); board.querySelectorAll('.is-sel').forEach(x => x.classList.remove('is-sel')); b.classList.add('is-sel'); } }, sig);
                if (sel >= 0 && !done && document.activeElement === document.body) board.querySelector(`[data-k="${sel}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });
})();
