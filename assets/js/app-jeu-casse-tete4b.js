/* LCNDA — 🧠 Casse-tête solo, 4e série (b) : ⛺ Tentes et arbres, ➗ Calcul en cages, ⭐ Étoiles cachées (Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; moteur app-jeu-casse-tete4b-moteur.js). Même façon de faire que les autres casse-tête (app-jeu-casse-tete3.js) :
 * ✓ vérifier, 💡 un conseil, ↶ annuler, record = meilleur temps (sans ↶), parties gardées dans ce navigateur.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, C = () => window.LCNDA_CASSE_TETE4B, P = () => window.LCNDA_JEUX_PLATEAU;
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
    const avail = host => Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360));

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
    /** flèches sur une grille où certaines cases ne sont pas des boutons (arbres) : on saute jusqu'à la prochaine case jouable */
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
    /** les bords épais entre deux zones (ou deux cages) : classes zt, zr, zb, zl */
    const zoneEdges = (n, zone, i) => {
        const r = Math.floor(i / n), c = i % n, z = zone[i], out = [];
        if (r === 0 || zone[i - n] !== z) out.push('zt'); if (c === n - 1 || zone[i + 1] !== z) out.push('zr');
        if (r === n - 1 || zone[i + n] !== z) out.push('zb'); if (c === 0 || zone[i - 1] !== z) out.push('zl');
        return out.join(' ');
    };

    /* ═════════ ⛺ Tentes et arbres ═════════ */
    const TT_RULES = () => `<p>${i18n('Plante une <b>tente</b> à côté de chaque <b>arbre</b> 🌳 : juste au-dessus, au-dessous, à gauche ou à droite (pas en diagonale). Chaque arbre a sa tente à lui, et chaque tente son arbre.')}</p>
        <ul><li>${i18n('Deux tentes <b>ne se touchent jamais</b>, même par un coin.')}</li>
        <li>${i18n('Les nombres au bord disent <b>combien de tentes</b> il y a dans la ligne ou la colonne.')}</li>
        <li>${i18n('Toucher une case : ⛺ tente, puis 🌿 herbe (sûr qu’il n’y a pas de tente), puis vide. Clic droit : dans l’autre sens. Au clavier : T, X, ⌫.')}</li></ul>
        <p>${i18n('« 🌿 Herbe partout où c’est sûr » remplit les lignes et colonnes complètes et les cases collées à une tente. ✓ Vérifier montre les erreurs ; 💡 corrige ou pose une tente. ↶ (⌘Z) annule.')}</p>`;
    J().register({
        key: 'tentes', short: 'Tentes et arbres', icon: '⛺', label: '⛺ Tentes et arbres', title: 'Tentes et arbres', eyebrow: 'TENTES ET ARBRES',
        desc: 'Une tente à côté de chaque arbre, jamais deux tentes qui se touchent, et le bon nombre de tentes dans chaque ligne et chaque colonne.',
        rulesHint: 'Toucher une case : tente, herbe, puis vide. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le camping des cousins', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 8, level: 'moyen', hints: 3}),
        clean: c => ({...c, size: [6, 8, 10, 12].includes(Number(c.size)) ? Number(c.size) : 8, level: cleanLevel(c.level), hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '6 × 6, facile', cfg: {size: 6, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '8 × 8, moyen', cfg: {size: 8, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '12 × 12, difficile', cfg: {size: 12, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [6, 8, 10, 12].map(v => [v, `${v} × ${v}`]), c.size)}</div>${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({s: C().tentes.create(c.size, c.level, rng(c, 'tentes')), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().tentes, s = () => g.s, n = s().n, recKey = `${n}-${c.level}`;
            let hint = -1, msg = '', check = false, focus = -1;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'tentes', title: 'Tentes et arbres', rulesHtml: TT_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey) return false;
                    const b = document.activeElement?.closest?.('.jtt-board [data-i]'); if (!b) return false;
                    const i = Number(b.dataset.i), key = e.key.toLowerCase();
                    if (key === 't' || key === '1') { e.preventDefault(); set(i, 1); return true; }
                    if (key === 'x' || key === '2') { e.preventDefault(); set(i, 2); return true; }
                    if (['backspace', 'delete', '0'].includes(key)) { e.preventDefault(); set(i, 0); return true; }
                    return false;
                },
            });
            const K = common(g, api, sh, 'tentes', recKey, `${n} × ${n}`);
            const fixed = i => s().trees[i] || s().given[i];
            function set(i, v) { const st = s(); if (over() || sh.paused || fixed(i) || st.v[i] === v) return; K.snap(); st.v[i] = v; focus = i; hint = -1; msg = ''; check = false; after(); }
            function cycle(i, back) { const st = s(); if (over() || sh.paused || fixed(i)) return; K.snap(); E.cycle(st, i, back); focus = i; hint = -1; msg = ''; check = false; after(); }
            function grass() { if (over() || sh.paused) return; const before = JSON.stringify(g.s); const k = E.grass(s()); if (!k) { msg = i18n('Aucune case sûre à remplir d’herbe pour l’instant.'); draw(); return; } g.hist = [...(g.hist || []), before].slice(-150); hint = -1; check = false; msg = i18n('🌿 {n} cases d’herbe posées.', {n: k}); after(); }
            function after() { if (E.won(s())) msg = K.win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().v[h.i] = h.v; hint = h.i; focus = h.i; g.hintsLeft--; check = false;
                msg = h.wrong ? i18n('💡 Cette case était fausse : elle est corrigée.') : h.logic ? i18n('💡 Cette tente se déduit du nombre de sa ligne ou de sa colonne.') : ''; after();
            }
            function draw() {
                const hadFocus = !!host.querySelector('.jtt-board')?.contains(document.activeElement);
                const st = s(), done = over(), bad = new Set(E.conflicts(st)), wrong = check ? new Set(E.wrong(st)) : new Set(), cnt = E.counts(st);
                const cell = Math.max(26, Math.min(50, Math.floor((avail(host) - 7 - n) / (n + 1))));
                api.sub([i18n('Grille {n} × {n}', {n}), levelTxt(c.level)].join(' · '));
                const clue = (have, want, lab) => `<span class="jtt-k ${have === want ? 'is-done' : have > want ? 'is-over' : ''}" aria-label="${esc(lab)}">${want}</span>`;
                let cells = '<span class="jtt-k jtt-corner" aria-hidden="true"></span>';
                for (let k = 0; k < n; k++) cells += clue(cnt.c[k], st.cols[k], i18n('Colonne {n} : {k} tentes', {n: k + 1, k: st.cols[k]}));
                for (let r = 0; r < n; r++) {
                    cells += clue(cnt.r[r], st.rows[r], i18n('Ligne {n} : {k} tentes', {n: r + 1, k: st.rows[r]}));
                    for (let k = 0; k < n; k++) {
                        const i = r * n + k, v = st.v[i];
                        if (st.trees[i]) { cells += `<span class="jtt-c is-tree" aria-label="${esc(i18n('Arbre'))}">🌳</span>`; continue; }
                        const cls = ['jtt-c', v === 1 ? 'is-tent' : v === 2 ? 'is-grass' : '', st.given[i] ? 'is-given' : '', bad.has(i) ? 'is-bad' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                        const txt = v === 1 ? i18n('Tente') : v === 2 ? i18n('Herbe') : i18n('Vide');
                        cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="-1" aria-label="${esc(`${txt} (${r + 1}, ${k + 1})${st.given[i] ? ` · ${i18n('donné')}` : ''}`)}" ${done ? 'disabled' : ''}>${v === 1 ? '⛺' : v === 2 ? '<i aria-hidden="true"></i>' : ''}</button>`;
                    }
                }
                const placed = st.v.filter(v => v === 1).length, total = st.sol.filter(Boolean).length;
                const status = done ? `🏆 ${esc(i18n('Chaque arbre a sa tente, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Tentes posées : {n} sur {m}', {n: placed, m: total}));
                host.innerHTML = `${sh.bar([player(c, !done, `${placed} / ${total}`)])}
                  <div class="goose-game-layout jct jtt"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button><button type="button" class="button small secondary" data-jtt-grass ${done ? 'disabled' : ''}>🌿 ${esc(i18n('Herbe partout où c’est sûr'))}</button></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jtt-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Cases fausses : {n} (entourées de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${bad.size && !done ? `<p class="jf-small">${esc(i18n('En rouge : une règle n’est pas respectée.'))}</p>` : ''}
                      ${undone(g, esc)}${Pl.records.html('tentes', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, T tente, X herbe, ⌫. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jtt-board');
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                host.querySelector('[data-jtt-grass]')?.addEventListener('click', grass, sig);
                const cur = board.querySelector(`[data-i="${focus}"]`) || board.querySelector('[data-i]'); if (cur) cur.tabIndex = 0;
                skipNav(board, api.signal, b => cycle(Number(b.dataset.i), false));
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) cycle(Number(b.dataset.i), false); }, sig);
                board.addEventListener('contextmenu', e => { const b = e.target.closest('[data-i]'); if (!b) return; e.preventDefault(); cycle(Number(b.dataset.i), true); }, sig);
                if (focus >= 0 && !done && (hadFocus || document.activeElement === document.body)) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });

    /* ═════════ ➗ Calcul en cages ═════════ */
    const CG_RULES = () => `<p>${i18n('Remplis la grille : chaque chiffre (de 1 à la taille de la grille) apparaît <b>une seule fois</b> dans chaque ligne et chaque colonne.')}</p>
        <ul><li>${i18n('La grille est découpée en <b>cages</b> (bordures épaisses). Le nombre en haut d’une cage est le <b>résultat</b> de ses chiffres combinés par l’opération : + addition, − soustraction, × multiplication, ÷ division.')}</li>
        <li>${i18n('− et ÷ ne concernent que deux cases : le plus grand moins (ou divisé par) le plus petit, dans n’importe quel ordre. Une cage d’une seule case donne son chiffre.')}</li>
        <li>${i18n('Un même chiffre peut revenir dans une cage s’il n’est pas sur la même ligne ni la même colonne.')}</li>
        <li>${i18n('Sans opération (pour les experts) : seul le résultat est écrit, à toi de trouver l’opération.')}</li></ul>
        <p>${i18n('Touche une case, puis un chiffre (sur le pavé ou au clavier) ; ✏️ pour les notes au crayon. ✓ Vérifier montre les chiffres faux ; 💡 corrige une erreur ou remplit une case sûre. ↶ (⌘Z) annule.')}</p>`;
    J().register({
        key: 'cages', short: 'Calcul en cages', icon: '➗', label: '➗ Calcul en cages', title: 'Calcul en cages', eyebrow: 'CALCUL EN CAGES',
        desc: 'Chaque chiffre une fois par ligne et par colonne ; dans chaque cage, les chiffres donnent le résultat avec + − × ÷. De 4 × 4 à 7 × 7, avec ou sans opération.',
        rulesHint: 'Une case, puis un chiffre ; chaque cage donne un résultat. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les calculs du dimanche', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 5, level: 'moyen', noOps: false, hints: 3}),
        clean: c => ({...c, size: [4, 5, 6, 7].includes(Number(c.size)) ? Number(c.size) : 5, level: cleanLevel(c.level), noOps: !!c.noOps, hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '4 × 4, facile', cfg: {size: 4, level: 'facile', noOps: false}}, {k: 'moyen', name: 'Grille moyenne', hint: '5 × 5, moyen', cfg: {size: 5, level: 'moyen', noOps: false}}, {k: 'expert', name: 'Pour les experts', hint: '6 × 6, sans opération', cfg: {size: 6, level: 'difficile', noOps: true}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [4, 5, 6, 7].map(v => [v, `${v} × ${v}`]), c.size)}</div>${levelRow(c, h)}
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Opérations'))}</span>${h.seg('ops', [['1', h.esc(i18n('Affichées'))], ['0', h.esc(i18n('Sans opération (experts)'))]], c.noOps ? '0' : '1')}</div>${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'ops') c.noOps = v === '0'; if (k === 'hints') c.hints = Number(v); },
        async start(c) { await breathe(); return {s: C().cages.create(c.size, c.level, c.noOps, rng(c, 'cages')), hist: [], undos: 0, hintsLeft: c.hints, notesMode: false, ms: 0, finished: false, status: i18n('Partie en cours')}; },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().cages, s = () => g.s, n = s().n, recKey = `${n}-${c.level}${s().noOps ? '-x' : ''}`;
            let sel = s().given.indexOf(0), hint = -1, msg = '', check = false;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'cages', title: 'Calcul en cages', rulesHtml: CG_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; draw(); }), onHint: giveHint,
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
            const K = common(g, api, sh, 'cages', recKey, `${n} × ${n}`);
            function put(v) {
                if (over() || sh.paused || sel < 0 || s().given[sel]) return;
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
            const opName = op => i18n({'+': 'addition', '-': 'soustraction', '*': 'multiplication', '/': 'division', '=': 'chiffre donné'}[op]);
            function draw() {
                const hadFocus = !!host.querySelector('.jcg-board')?.contains(document.activeElement);
                const st = s(), done = over(), bad = new Set(E.conflicts(st)), wrong = check ? new Set(E.wrong(st)) : new Set();
                const cell = Math.max(38, Math.min(62, Math.floor((avail(host) - 10) / n)));
                api.sub([i18n('Grille {n} × {n}', {n}), levelTxt(c.level), st.noOps ? i18n('sans opération') : ''].filter(Boolean).join(' · '));
                let cells = '';
                for (let i = 0; i < n * n; i++) {
                    const r = Math.floor(i / n), k = i % n, v = st.v[i], cg = st.cages[st.cage[i]], head = cg.cells[0] === i;
                    const cls = ['jcg-c', zoneEdges(n, st.cage, i), st.given[i] ? 'is-given' : '', i === sel ? 'is-sel' : '', bad.has(i) && !st.given[i] ? 'is-bad' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                    const inner = v ? `<b>${v}</b>` : st.notes[i] ? `<span class="jkk-notes jcg-notes" style="--nc:${n <= 4 ? 2 : 3}">${Array.from({length: n}, (_, d) => `<i>${st.notes[i] & (1 << (d + 1)) ? d + 1 : ''}</i>`).join('')}</span>` : '';
                    const lab = head ? `${E.label(cg, st.noOps)}` : '';
                    const say = `${v || i18n('Vide')} (${r + 1}, ${k + 1}) · ${i18n('cage de {n} cases : {t}', {n: cg.cells.length, t: st.noOps ? cg.t : `${cg.t}, ${opName(cg.op)}`})}${st.given[i] ? ` · ${i18n('donné')}` : ''}`;
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${i === Math.max(0, sel) ? 0 : -1}" aria-label="${esc(say)}">${lab ? `<small class="jcg-t" aria-hidden="true">${esc(lab)}</small>` : ''}${inner}</button>`;
                }
                const left = st.v.filter(v => !v).length;
                const status = done ? `🏆 ${esc(i18n('Toutes les cages sont justes, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Cases à remplir : {n}', {n: left}));
                host.innerHTML = `${sh.bar([player(c, !done)])}
                  <div class="goose-game-layout jct jcg"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jcg-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div></div>
                    <div class="jsd-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Les chiffres'))}">${Array.from({length: n}, (_, d) => `<button type="button" class="button small secondary" data-jcg-d="${d + 1}" ${done ? 'disabled' : ''}>${d + 1}</button>`).join('')}
                      <button type="button" class="button small secondary" data-jcg-d="0" aria-label="${esc(i18n('Effacer'))}" ${done ? 'disabled' : ''}>⌫</button>
                      <button type="button" class="button small ${g.notesMode ? '' : 'secondary'}" data-jcg-notes aria-pressed="${!!g.notesMode}" ${done ? 'disabled' : ''}>✏️ ${esc(i18n('Notes'))}</button></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Chiffres faux : {n} (entourés de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${g.notesMode && !done ? `<p class="jf-small">✏️ ${esc(i18n('Notes au crayon : les chiffres touchés s’écrivent en petit.'))}</p>` : ''}
                      ${undone(g, esc)}${Pl.records.html('cages', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, chiffres, ⌫ pour effacer, N pour les notes. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jcg-board');
                Pl.gridNav(board, api.signal, {onEnter: b => { sel = Number(b.dataset.i); draw(); }});
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || sh.paused) return; sel = Number(b.dataset.i); hint = -1; draw(); board.ownerDocument.querySelector(`.jcg-board [data-i="${sel}"]`)?.focus({preventScroll: true}); }, sig);
                board.addEventListener('focusin', e => { const b = e.target.closest('[data-i]'); if (!b || Number(b.dataset.i) === sel) return; sel = Number(b.dataset.i); board.querySelectorAll('.is-sel').forEach(x => x.classList.remove('is-sel')); b.classList.add('is-sel'); }, sig);
                host.querySelectorAll('[data-jcg-d]').forEach(b => b.addEventListener('click', () => put(Number(b.dataset.jcgD)), sig));
                host.querySelector('[data-jcg-notes]')?.addEventListener('click', () => { g.notesMode = !g.notesMode; api.save(); draw(); }, sig);
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                if (sel >= 0 && !done && hadFocus) board.querySelector(`[data-i="${sel}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });

    /* ═════════ ⭐ Étoiles cachées ═════════ */
    const ET_GRIDS = [[5, 1], [6, 1], [8, 1], [8, 2], [10, 2]];
    const ET_COLORS = ['#fde68a', '#bfdbfe', '#bbf7d0', '#fbcfe8', '#ddd6fe', '#fed7aa', '#a5f3fc', '#e5e7eb', '#d9f99d', '#fecaca'];
    const ET_RULES = () => `<p>${i18n('La grille est découpée en <b>zones</b> de couleur. Cache des étoiles ★ :')}</p>
        <ul><li>${i18n('le même nombre d’étoiles (1 ou 2, selon la grille) dans <b>chaque ligne</b>, <b>chaque colonne</b> et <b>chaque zone</b> ;')}</li>
        <li>${i18n('deux étoiles <b>ne se touchent jamais</b>, même par un coin.')}</li></ul>
        <p>${i18n('Toucher une case : ★ étoile, puis • point (sûr qu’il n’y a pas d’étoile), puis vide. Clic droit : dans l’autre sens. Au clavier : E, P, ⌫.')}</p>
        <p>${i18n('« • Points autour des étoiles » marque les cases voisines des étoiles posées. ✓ Vérifier montre les erreurs ; 💡 corrige ou pose une étoile. ↶ (⌘Z) annule.')}</p>`;
    J().register({
        key: 'etoiles', short: 'Étoiles cachées', icon: '⭐', label: '⭐ Étoiles cachées', title: 'Étoiles cachées', eyebrow: 'ÉTOILES CACHÉES',
        desc: 'Une ou deux étoiles dans chaque ligne, chaque colonne et chaque zone de couleur, sans que deux étoiles se touchent.',
        rulesHint: 'Toucher une case : étoile, point, puis vide. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les étoiles de la veillée', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 6, stars: 1, level: 'moyen', hints: 3}),
        clean: c => { const g = ET_GRIDS.find(([n, k]) => n === Number(c.size) && k === Number(c.stars)) || ET_GRIDS[1]; return {...c, size: g[0], stars: g[1], level: cleanLevel(c.level), hints: cleanHints(c.hints)}; },
        ready: [{k: 'petit', name: 'Petite grille', hint: '5 × 5, 1 étoile, facile', cfg: {size: 5, stars: 1, level: 'facile'}}, {k: 'moyen', name: 'Grille moyenne', hint: '8 × 8, 1 étoile', cfg: {size: 8, stars: 1, level: 'moyen'}}, {k: 'grand', name: 'Grande grille', hint: '10 × 10, 2 étoiles, difficile', cfg: {size: 10, stars: 2, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row jet-grids"><span class="jf-lab">${h.esc(i18n('La grille'))}</span>${h.seg('grid', ET_GRIDS.map(([n, k]) => [`${n}-${k}`, `${n} × ${n} · ${'★'.repeat(k)}`]), `${c.size}-${c.stars}`)}</div>${levelRow(c, h)}${hintRow(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'grid') { const [n, st] = v.split('-').map(Number); c.size = n; c.stars = st; } if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        async start(c) { await breathe(); return {s: C().etoiles.create(c.size, c.stars, c.level, rng(c, 'etoiles')), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}; },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().etoiles, s = () => g.s, n = s().n, kk = s().k, recKey = `${n}-${kk}-${c.level}`;
            let hint = -1, msg = '', check = false, focus = -1;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'etoiles', title: 'Étoiles cachées', rulesHtml: ET_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; check = false; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey) return false;
                    const b = document.activeElement?.closest?.('.jet-board [data-i]'); if (!b) return false;
                    const i = Number(b.dataset.i), key = e.key.toLowerCase();
                    if (key === 'e' || key === '*' || key === '1') { e.preventDefault(); set(i, 1); return true; }
                    if (key === 'p' || key === '.' || key === '2') { e.preventDefault(); set(i, 2); return true; }
                    if (['backspace', 'delete', '0'].includes(key)) { e.preventDefault(); set(i, 0); return true; }
                    return false;
                },
            });
            const K = common(g, api, sh, 'etoiles', recKey, `${n} × ${n} · ${'★'.repeat(kk)}`);
            function set(i, v) { const st = s(); if (over() || sh.paused || st.given[i] || st.v[i] === v) return; K.snap(); st.v[i] = v; focus = i; hint = -1; msg = ''; check = false; after(); }
            function cycle(i, back) { const st = s(); if (over() || sh.paused || st.given[i]) return; K.snap(); E.cycle(st, i, back); focus = i; hint = -1; msg = ''; check = false; after(); }
            function dots() { if (over() || sh.paused) return; const before = JSON.stringify(g.s); const m = E.dots(s()); if (!m) { msg = i18n('Aucun point à ajouter pour l’instant.'); draw(); return; } g.hist = [...(g.hist || []), before].slice(-150); hint = -1; check = false; msg = i18n('• {n} points posés.', {n: m}); after(); }
            function after() { if (E.won(s())) msg = K.win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().v[h.i] = h.v; hint = h.i; focus = h.i; g.hintsLeft--; check = false;
                msg = h.wrong ? i18n('💡 Cette case était fausse : elle est corrigée.') : ''; after();
            }
            function draw() {
                const hadFocus = !!host.querySelector('.jet-board')?.contains(document.activeElement);
                const st = s(), done = over(), bad = new Set(E.conflicts(st)), wrong = check ? new Set(E.wrong(st)) : new Set();
                const cell = Math.max(28, Math.min(54, Math.floor((avail(host) - 10) / n)));
                api.sub([i18n('Grille {n} × {n}', {n}), i18n(kk === 2 ? '2 étoiles par ligne, colonne et zone' : '1 étoile par ligne, colonne et zone'), levelTxt(c.level)].join(' · '));
                let cells = '';
                for (let i = 0; i < n * n; i++) {
                    const r = Math.floor(i / n), k = i % n, v = st.v[i];
                    const cls = ['jet-c', zoneEdges(n, st.zone, i), v === 1 ? 'is-star' : v === 2 ? 'is-dot' : '', st.given[i] ? 'is-given' : '', bad.has(i) ? 'is-bad' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : ''].filter(Boolean).join(' ');
                    const txt = v === 1 ? i18n('Étoile') : v === 2 ? i18n('Point') : i18n('Vide');
                    cells += `<button type="button" class="${cls}" style="--zc:${ET_COLORS[st.zone[i] % ET_COLORS.length]}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${(focus < 0 ? i === 0 : i === focus) ? 0 : -1}" aria-label="${esc(`${txt} (${r + 1}, ${k + 1}) · ${i18n('zone {n}', {n: st.zone[i] + 1})}${st.given[i] ? ` · ${i18n('donné')}` : ''}`)}" ${done ? 'disabled' : ''}>${v === 1 ? '★' : v === 2 ? '•' : ''}</button>`;
                }
                const placed = st.v.filter(v => v === 1).length, total = n * kk;
                const status = done ? `🏆 ${esc(i18n('Toutes les étoiles sont trouvées, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Étoiles posées : {n} sur {m}', {n: placed, m: total}));
                host.innerHTML = `${sh.bar([player(c, !done, `${placed} / ${total}`)])}
                  <div class="goose-game-layout jct jet"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jct-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button><button type="button" class="button small secondary" data-jet-dots ${done ? 'disabled' : ''}>• ${esc(i18n('Points autour des étoiles'))}</button></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jet-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${check ? `<p class="jf-small" data-jct-msg>${esc(wrong.size ? i18n('Cases fausses : {n} (entourées de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${bad.size && !done ? `<p class="jf-small">${esc(i18n('En rouge : une règle n’est pas respectée.'))}</p>` : ''}
                      ${undone(g, esc)}${Pl.records.html('etoiles', recKey, `${n} × ${n} · ${'★'.repeat(kk)}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, E étoile, P point, ⌫. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jet-board');
                host.querySelector('[data-jct-check]')?.addEventListener('click', () => { check = true; draw(); }, sig);
                host.querySelector('[data-jet-dots]')?.addEventListener('click', dots, sig);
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
