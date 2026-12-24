/* LCNDA — 🧠 Casse-tête solo (1/2) : ▦ Logimages et 🧮 Sudoku (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ;
 * moteur app-jeu-casse-tete-moteur.js). Les autres casse-tête (solitaire à billes, tours de Hanoï, interrupteurs) : app-jeu-casse-tete2.js.
 * Le sudoku existait déjà en trésor (« Le sudoku des portraits ») : son générateur est repris (window.LCNDA_EXT.L21qb.sudokuCore).
 * Parties gardées dans ce navigateur comme les autres jeux ; ↶ annule ; 💡 un conseil ; record = meilleur temps (sans ↶).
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

    /** ce qui est commun aux deux jeux : historique (↶), fin de partie avec record de temps */
    function common(g, api, sh, game, recKey, recLabel) {
        const snap = () => { g.hist = [...(g.hist || []), JSON.stringify(g.s)].slice(-80); };
        const undo = after => { const prev = (g.hist || []).pop(); if (!prev) return; g.s = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; after(); api.save(); api.sidebar(); };
        const win = () => {
            sh.settle(); g.finished = true; const sec = Math.max(1, Math.round(sh.elapsed() / 1000));
            g.status = i18n('Gagné en {t}', {t: P().fmt(sh.elapsed())});
            let msg = '';
            if (!g.undos) { const r = P().records.add(game, recKey, 'w', {v: sec, label: i18n('{t} ({size})', {t: P().fmt(sec * 1000), size: recLabel}), low: true}, {g}); if (r.newBest) msg = i18n('🏆 Nouveau record : {t} !', {t: P().fmt(sec * 1000)}); }
            api.save(); api.sidebar(); return msg;
        };
        return {snap, undo, win};
    }

    /* ═════════ ▦ Logimages ═════════ */
    const LG_RULES = () => `<p>${i18n('Une image est cachée dans la grille. Les nombres au bout de chaque ligne et en haut de chaque colonne disent combien de cases <b>coloriées à la suite</b> il y a, et dans quel ordre : « 3 1 » veut dire un bloc de 3 cases, au moins une case blanche, puis 1 case.')}</p>
        <ul><li>${i18n('<b>Colorier</b> une case : clic (ou toucher). On peut glisser pour en colorier plusieurs.')}</li>
        <li>${i18n('<b>Poser une croix</b> sur une case qu’on sait blanche : clic droit, la touche X, ou le mode « ✕ Croix ».')}</li>
        <li>${i18n('Un nombre devient gris quand sa ligne est juste. ✓ Vérifier montre les cases fausses ; 💡 donne une case.')}</li></ul>
        <p>${i18n('On gagne quand chaque ligne et chaque colonne collent à leurs nombres. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>`;
    const PIC_NAMES = ['Cœur', 'Maison', 'Sapin', 'Bateau', 'Champignon', 'Clé', 'Poisson', 'Tasse', 'Arbre', 'Motif'];
    J().register({
        key: 'logimages', short: 'Logimages', icon: '▦', label: '▦ Logimages', title: 'Logimages', eyebrow: 'LOGIMAGES',
        desc: 'Colorie les bonnes cases de la grille grâce aux nombres des lignes et des colonnes : un dessin apparaît.',
        rulesHint: 'Clic : colorier ; clic droit : une croix. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La maison du dimanche', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 10, kind: 'dessin', hints: 3}),
        clean: c => ({...c, size: [5, 10, 15].includes(Number(c.size)) ? Number(c.size) : 10, kind: c.kind === 'motif' ? 'motif' : 'dessin', hints: cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Petite grille', hint: '5 × 5, pour découvrir', cfg: {size: 5, kind: 'dessin'}}, {k: 'moyen', name: 'Grille moyenne', hint: '10 × 10, un dessin', cfg: {size: 10, kind: 'dessin'}}, {k: 'grand', name: 'Grande grille', hint: '15 × 15, un dessin', cfg: {size: 15, kind: 'dessin'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [[5, '5 × 5'], [10, '10 × 10'], [15, '15 × 15']], c.size)}</div>
            <div class="jf-row"><span class="jf-lab">🖼 ${h.esc(i18n('L’image cachée'))}</span>${h.seg('kind', [['dessin', h.esc(i18n('Un dessin'))], ['motif', h.esc(i18n('Un motif au hasard'))]], c.kind)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'kind') c.kind = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({s: C().logi.create(c.size, window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:logi`), c.kind), hist: [], undos: 0, hintsLeft: c.hints, crossMode: false, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().logi, s = () => g.s, n = s().n;
            let hint = -1, msg = '', focus = -1, showWrong = false, stroke = null;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'logimages', title: 'Logimages', rulesHtml: LG_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'x') return false; const b = document.activeElement?.closest?.('.jlg-board [data-i]'); if (!b) return false; e.preventDefault(); one(Number(b.dataset.i), true); return true; },
            });
            const K = common(g, api, sh, 'logimages', `${n}`, `${n} × ${n}`);
            const picName = () => i18n(PIC_NAMES.includes(s().name) ? s().name : 'Motif');
            /** la valeur qu'un geste pose sur la case i : colorier (ou effacer) / croix (ou effacer) */
            const target = (i, cross) => { const v = s().cells[i]; return cross ? (v === 2 ? 0 : 2) : (v === 1 ? 0 : 1); };
            function one(i, cross) { if (over() || sh.paused) return; K.snap(); s().cells[i] = target(i, cross); focus = i; after(); }
            function after() {
                hint = hint >= 0 && s().cells[hint] ? hint : -1; showWrong = false;
                if (E.won(s())) { s().cells = s().cells.map(v => (v === 1 ? 1 : 0)); msg = K.win(); }
                api.save(); draw();
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); s().cells[h.i] = h.v; hint = h.i; focus = h.i; g.hintsLeft--; msg = h.wrong ? i18n('💡 Cette case était fausse : elle est corrigée.') : ''; after();
            }
            const clueHtml = (list, done, kind, k) => `<div class="jlg-clue jlg-k${kind} ${done ? 'is-done' : ''}" aria-label="${esc(i18n(kind === 'r' ? 'Ligne {n}' : 'Colonne {n}', {n: k + 1}))} : ${esc(list.join(' ') || '0')}">${(list.length ? list : [0]).map(v => `<b>${v}</b>`).join('')}</div>`;
            function draw() {
                const st = s(), wrong = showWrong ? new Set(E.wrong(st)) : new Set(), done = over();
                const avail = Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)), clueW = n >= 15 ? 4 : n >= 10 ? 3.4 : 2.4;
                const cell = Math.max(18, Math.min(40, Math.floor((avail - 12 - n) / (n + clueW))));
                api.sub([i18n('Grille {n} × {n}', {n}), i18n(c.kind === 'motif' ? 'Un motif au hasard' : 'Un dessin')].join(' · '));
                let html = `<div class="jlg-corner"></div>`;
                for (let k = 0; k < n; k++) html += clueHtml(st.cols[k], E.lineOk(st, 'c', k), 'c', k);
                for (let r = 0; r < n; r++) {
                    html += clueHtml(st.rows[r], E.lineOk(st, 'r', r), 'r', r);
                    for (let k = 0; k < n; k++) {
                        const i = r * n + k, v = st.cells[i], cls = ['jlg-c', v === 1 ? 'is-on' : v === 2 ? 'is-x' : '', wrong.has(i) ? 'is-wrong' : '', hint === i ? 'is-hint' : '', k % 5 === 4 && k < n - 1 ? 'b5r' : '', r % 5 === 4 && r < n - 1 ? 'b5b' : ''].filter(Boolean).join(' ');
                        html += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${(focus < 0 ? i === 0 : i === focus) ? 0 : -1}" aria-label="${esc(`${v === 1 ? i18n('Coloriée') : v === 2 ? i18n('Croix') : i18n('Vide')} (${r + 1}, ${k + 1})`)}" ${done ? 'disabled' : ''}>${v === 2 ? '✕' : ''}</button>`;
                    }
                }
                const status = done ? `🏆 ${esc(i18n('Bravo ! L’image était : {name}', {name: picName()}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Colorie les cases d’après les nombres.'));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !done}])}
                  <div class="goose-game-layout jct jlg"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small ${g.crossMode ? '' : 'secondary'}" data-jlg-mode aria-pressed="${!!g.crossMode}" ${done ? 'disabled' : ''}>✕ ${esc(i18n('Croix'))}</button>
                      <button type="button" class="button small secondary" data-jlg-check ${done ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button><small class="muted">${esc(g.crossMode ? i18n('Toucher une case pose ou retire une croix.') : i18n('Clic droit : une croix.'))}</small></div>
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jlg-board ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px;--clue:${Math.round(cell * clueW)}px" role="grid" aria-label="${esc(i18n('La grille'))}">${html}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${showWrong ? `<p class="jf-small" data-jlg-msg>${esc(wrong.size ? i18n('Cases fausses : {n} (entourées de rouge).', {n: wrong.size}) : i18n('Aucune erreur pour l’instant.'))}</p>` : ''}
                      ${g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${Pl.records.html('logimages', `${n}`, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clic : colorier · clic droit ou X : croix · glisser pour plusieurs cases. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jlg-board');
                host.querySelector('[data-jlg-mode]')?.addEventListener('click', () => { g.crossMode = !g.crossMode; api.save(); draw(); }, sig);
                host.querySelector('[data-jlg-check]')?.addEventListener('click', () => { showWrong = true; draw(); }, sig);
                Pl.gridNav(board, api.signal, {onEnter: b => one(Number(b.dataset.i), !!g.crossMode)});
                board.addEventListener('contextmenu', e => { if (e.target.closest('[data-i]')) e.preventDefault(); }, sig);
                // un geste : on pose la même valeur sur toutes les cases traversées
                board.addEventListener('pointerdown', e => {
                    const b = e.target.closest('[data-i]'); if (!b || over() || sh.paused || (e.button !== 0 && e.button !== 2)) return;
                    e.preventDefault(); const i = Number(b.dataset.i), cross = e.button === 2 || !!g.crossMode;
                    K.snap(); stroke = {v: target(i, cross), seen: new Set([i])}; s().cells[i] = stroke.v; focus = i; paint(b);
                }, sig);
                board.addEventListener('pointermove', e => {
                    if (!stroke) return; const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.jlg-board [data-i]'); if (!b) return;
                    const i = Number(b.dataset.i); if (stroke.seen.has(i)) return; stroke.seen.add(i); s().cells[i] = stroke.v; paint(b);
                }, sig);
                const end = () => { if (!stroke) return; stroke = null; after(); };
                window.addEventListener('pointerup', end, sig); board.addEventListener('pointercancel', end, sig);
                if (focus >= 0 && !done) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            /** pendant le geste : on change la case sans tout redessiner */
            function paint(b) { const v = stroke.v; b.classList.toggle('is-on', v === 1); b.classList.toggle('is-x', v === 2); b.textContent = v === 2 ? '✕' : ''; }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 🧮 Sudoku ═════════ */
    const SD_RULES = () => `<p>${i18n('Remplis la grille : chaque chiffre doit apparaître <b>une seule fois</b> dans chaque ligne, chaque colonne et chaque case épaisse (de 1 à 4, à 6 ou à 9 selon la grille).')}</p>
        <ul><li>${i18n('Touche une case, puis un chiffre (sur le pavé ou au clavier). Le même chiffre une 2e fois l’efface ; ⌫ ou 0 aussi.')}</li>
        <li>${i18n('<b>✏️ Notes</b> : les petits chiffres au crayon pour se souvenir des possibilités (touche N). Ils s’effacent tout seuls autour d’un chiffre posé.')}</li>
        <li>${i18n('Avec « Surligner les erreurs », les chiffres en double et les chiffres faux sont en rouge.')}</li></ul>
        <p>${i18n('💡 corrige une erreur ou remplit une case sûre. ↶ (⌘Z) annule ; une partie où l’on a annulé ne compte pas pour le record.')}</p>
        <ul><li>${i18n('<b>Sudoku tueur</b> : des cages en pointillés, avec leur somme dans le coin. Les chiffres d’une cage font cette somme, sans jamais deux fois le même chiffre.')}</li>
        <li>${i18n('<b>Sudoku irrégulier</b> : les cases épaisses ont des formes libres (traits épais) ; chaque chiffre une seule fois dans chacune.')}</li></ul>`;
    // 🧮 les variantes tueur et irrégulier (app-jeu-sudoku-variantes-moteur.js) : même écran, même partie, la variante en plus
    const SV = () => window.LCNDA_SUDOKU_VAR;
    const SD_VARIANTS = [['classique', 'Classique', 'les règles que tout le monde connaît', 'rien de nouveau'], ['tueur', 'Tueur (cages à somme)', 'du calcul en plus, très peu de chiffres donnés', 'plus long à résoudre'], ['irregulier', 'Irrégulier (formes libres)', 'les zones ont des formes surprenantes', 'plus dur à lire d’un coup d’œil']];
    const cleanVariant = v => (SD_VARIANTS.some(x => x[0] === v) ? v : 'classique');
    const variantTxt = v => i18n((SD_VARIANTS.find(x => x[0] === v) || SD_VARIANTS[0])[1]);
    J().register({
        key: 'sudoku', short: 'Sudoku', icon: '🧮', label: '🧮 Sudoku', title: 'Sudoku', eyebrow: 'SUDOKU',
        desc: 'Chaque chiffre une seule fois par ligne, par colonne et par case épaisse : grilles 4 × 4, 6 × 6 ou 9 × 9, avec des notes au crayon.',
        rulesHint: 'Une case, puis un chiffre ; ✏️ pour les notes. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le sudoku du café', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 9, level: 'moyen', errors: true, hints: 3, variant: 'classique'}),
        clean: c => ({...c, size: [4, 6, 9].includes(Number(c.size)) ? Number(c.size) : 9, level: cleanLevel(c.level), errors: c.errors !== false, hints: cleanHints(c.hints), variant: cleanVariant(c.variant)}),
        ready: [{k: 'petit', name: 'Pour les petits', hint: '4 × 4, facile', cfg: {size: 4, level: 'facile', variant: 'classique'}}, {k: 'six', name: 'Grille de 6', hint: '6 × 6, moyen', cfg: {size: 6, level: 'moyen', variant: 'classique'}}, {k: 'classique', name: 'Sudoku classique', hint: '9 × 9, moyen', cfg: {size: 9, level: 'moyen', variant: 'classique'}},
            {k: 'tueur', name: 'Sudoku tueur', hint: '6 × 6, cages à somme', cfg: {size: 6, level: 'moyen', variant: 'tueur'}}, {k: 'irregulier', name: 'Sudoku irrégulier', hint: '9 × 9, formes libres', cfg: {size: 9, level: 'moyen', variant: 'irregulier'}}],
        fieldsHtml: (c, h) => `<div class="jsv-radios" role="radiogroup" aria-label="${h.esc(i18n('La sorte de sudoku'))}">${SD_VARIANTS.map(([v, t, yes, no]) => `<label class="jsv-radio"><input type="radio" name="sdvariant" value="${v}" data-jsv-variant ${c.variant === v ? 'checked' : ''}><span><b>${h.esc(i18n(t))}</b><small>✓ ${h.esc(i18n(yes))} · ✗ ${h.esc(i18n(no))}</small></span></label>`).join('')}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', [[4, '4 × 4'], [6, '6 × 6'], [9, '9 × 9']], c.size)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Niveau'))}</span>${h.seg('level', LEVELS.map(([v, t]) => [v, h.esc(i18n(t))]), c.level)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-jsd-errors', c.errors, i18n('🟥 Surligner les erreurs (chiffres en double ou faux)'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jsd-errors]')) c.errors = t.checked; if (t.matches('[data-jsv-variant]')) c.variant = cleanVariant(t.value); },
        start: c => ({s: c.variant && c.variant !== 'classique' && SV() ? SV().create(c.variant, c.size, c.level, window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:sudoku-${c.variant}`)) : C().sudo.create(c.size, c.level, window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:sudoku`)), hist: [], undos: 0, hintsLeft: c.hints, notesMode: false, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = C().sudo, s = () => g.s, n = s().n, vr = s().variant || 'classique', recKey = vr === 'classique' ? `${n}-${c.level}` : `${vr}-${n}-${c.level}`;
            // tueur : la cage de chaque case, ses bords en pointillés et sa somme dans la première case ; irrégulier : les traits épais suivent les zones
            const cg = s().cage, cgs = s().cages, zn = s().zone, cgFirst = new Set((cgs || []).map(x => Math.min(...x.cells)));
            const cageEdges = i => { const r = Math.floor(i / n), k = i % n, z = cg[i], o = []; if (r === 0 || cg[i - n] !== z) o.push('ct'); if (k === n - 1 || cg[i + 1] !== z) o.push('cr'); if (r === n - 1 || cg[i + n] !== z) o.push('cb'); if (k === 0 || cg[i - 1] !== z) o.push('cl'); return o.join(' '); };
            let sel = s().given.indexOf(0), hint = -1, msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'sudoku', title: 'Sudoku', rulesHtml: SD_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: () => K.undo(() => { hint = -1; msg = ''; draw(); }), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey || sel < 0) return false;
                    const d = Number(e.key);
                    if (e.key.length === 1 && d >= 1 && d <= n) { e.preventDefault(); put(d - 1); return true; }
                    if (['Backspace', 'Delete', '0'].includes(e.key)) { e.preventDefault(); put(-1); return true; }
                    if (e.key.toLowerCase() === 'n') { e.preventDefault(); g.notesMode = !g.notesMode; api.save(); draw(); return true; }
                    return false;
                },
            });
            const K = common(g, api, sh, 'sudoku', recKey, `${n} × ${n}`);
            function put(v) {
                if (over() || sh.paused || sel < 0 || s().given[sel]) return;
                const st = s();
                if (v >= 0 && g.notesMode && st.v[sel] < 0) { K.snap(); E.note(st, sel, v); }
                else { if (v < 0 && st.v[sel] < 0 && !st.notes[sel]) return; K.snap(); if (v < 0) { st.v[sel] = -1; st.notes[sel] = 0; } else E.set(st, sel, v); }
                hint = -1; msg = ''; after();
            }
            function after() { if (E.won(s())) msg = K.win(); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const h = E.hint(s()); if (!h) return;
                K.snap(); E.set(s(), h.i, -1); E.set(s(), h.i, h.v); sel = h.i; hint = h.i; g.hintsLeft--;
                msg = h.wrong ? i18n('💡 Ce chiffre était faux : il est corrigé.') : h.single ? i18n('💡 Cette case n’avait plus qu’un chiffre possible.') : '';
                after();
            }
            function draw() {
                const hadFocus = !!host.querySelector('.jsd-board')?.contains(document.activeElement);
                const st = s(), bad = c.errors ? new Set([...E.conflicts(st), ...E.wrong(st)]) : new Set(), done = over();
                const avail = Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)), cell = Math.max(32, Math.min(56, Math.floor((avail - 10) / n)));
                const selV = sel >= 0 ? st.v[sel] : -1, peers = sel >= 0 ? new Set(E.peers(st, sel)) : new Set();
                api.sub([...(vr !== 'classique' ? [variantTxt(vr)] : []), i18n('Grille {n} × {n}', {n}), i18n((LEVELS.find(x => x[0] === c.level) || LEVELS[1])[1])].join(' · '));
                let cells = '';
                for (let i = 0; i < n * n; i++) {
                    const r = Math.floor(i / n), k = i % n, v = st.v[i];
                    const cls = ['jsd-c', st.given[i] ? 'is-given' : '', i === sel ? 'is-sel' : peers.has(i) ? 'is-peer' : '', v >= 0 && v === selV && i !== sel ? 'is-same' : '', bad.has(i) && !st.given[i] ? 'is-bad' : '', hint === i ? 'is-hint' : '',
                        zn ? (k < n - 1 && zn[i + 1] !== zn[i] ? 'br' : '') : (k + 1) % st.bw === 0 && k < n - 1 ? 'br' : '', zn ? (r < n - 1 && zn[i + n] !== zn[i] ? 'bb' : '') : (r + 1) % st.bh === 0 && r < n - 1 ? 'bb' : '', cg ? 'has-cage' : ''].filter(Boolean).join(' ');
                    const inner = (v >= 0 ? `${v + 1}` : st.notes[i] ? `<span class="jsd-notes" style="--nc:${st.bw}">${[...Array(n).keys()].map(d => `<i>${st.notes[i] & (1 << d) ? d + 1 : ''}</i>`).join('')}</span>` : '')
                        + (cg ? `<i class="jsv-cage ${cageEdges(i)}" aria-hidden="true"></i>${cgFirst.has(i) ? `<b class="jsv-sum" aria-hidden="true">${cgs[cg[i]].t}</b>` : ''}` : '');
                    const cageTxt = cg ? ` · ${i18n('cage de somme {t}', {t: cgs[cg[i]].t})}` : '';
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${k}" tabindex="${i === Math.max(0, sel) ? 0 : -1}" aria-label="${esc(`${v >= 0 ? v + 1 : i18n('Vide')} (${r + 1}, ${k + 1})${st.given[i] ? ` · ${i18n('donné')}` : ''}${cageTxt}`)}">${inner}</button>`;
                }
                const left = st.v.filter(v => v < 0).length;
                const status = done ? `🏆 ${esc(i18n('Grille remplie, en {t} !', {t: Pl.fmt(sh.elapsed())}))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Cases à remplir : {n}', {n: left}));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !done}])}
                  <div class="goose-game-layout jct jsd"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jsd-board ${vr !== 'classique' ? `jsv-${vr}` : ''} ${sh.paused ? 'jp-hide' : ''} ${done ? 'is-won' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('La grille'))}">${cells}</div>
                    <div class="jsd-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Les chiffres'))}">${[...Array(n).keys()].map(d => `<button type="button" class="button small secondary" data-jsd-d="${d}" ${done ? 'disabled' : ''}>${d + 1}</button>`).join('')}
                      <button type="button" class="button small secondary" data-jsd-d="-1" aria-label="${esc(i18n('Effacer'))}" ${done ? 'disabled' : ''}>⌫</button>
                      <button type="button" class="button small ${g.notesMode ? '' : 'secondary'}" data-jsd-notes aria-pressed="${!!g.notesMode}" ${done ? 'disabled' : ''}>✏️ ${esc(i18n('Notes'))}</button></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      ${g.notesMode && !done ? `<p class="jf-small">✏️ ${esc(i18n('Notes au crayon : les chiffres touchés s’écrivent en petit.'))}</p>` : ''}
                      ${g.undos ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${Pl.records.html('sudoku', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, chiffres, ⌫ pour effacer, N pour les notes. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jsd-board');
                Pl.gridNav(board, api.signal, {onEnter: b => { sel = Number(b.dataset.i); draw(); }});
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (!b || sh.paused) return; sel = Number(b.dataset.i); hint = -1; draw(); }, sig);
                board.addEventListener('focusin', e => { const b = e.target.closest('[data-i]'); if (!b || Number(b.dataset.i) === sel) return; sel = Number(b.dataset.i); board.querySelectorAll('.is-sel').forEach(x => x.classList.remove('is-sel')); b.classList.add('is-sel'); }, sig);
                host.querySelectorAll('[data-jsd-d]').forEach(b => b.addEventListener('click', () => put(Number(b.dataset.jsdD)), sig));
                host.querySelector('[data-jsd-notes]')?.addEventListener('click', () => { g.notesMode = !g.notesMode; api.save(); draw(); }, sig);
                if (sel >= 0 && !done && hadFocus) board.querySelector(`[data-i="${sel}"]`)?.focus({preventScroll: true});
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (E.won(s())) g.finished = true;
            draw();
        },
    });
})();
