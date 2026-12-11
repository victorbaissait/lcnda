/* LCNDA — 🎲 Jeux de défis (1/2) : 📦 Pousse-cartons des archives et 🟫 Pentominos (Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; moteurs app-jeu-defis-moteur.js, testés dans Node).
 * 📦 Pousser les boîtes d'archives sur les emplacements : 20 niveaux faits main, tous vérifiés par le solveur ; flèches, doigt, clic sur une
 *    case pour y marcher ; ↶ annuler, ↺ recommencer, 💡 le prochain pas (le solveur) ; record de coups par niveau.
 * 🟫 Remplir un rectangle (6 × 10, 5 × 12, 4 × 15, 3 × 20) avec les 12 pièces de cinq carrés ; ⟳ tourner, ⇋ retourner ; 💡 une pièce
 *    bien placée (le solveur part des pièces déjà posées).
 * Rien n'est écrit dans la base : la partie se garde dans ce navigateur, comme les autres jeux.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, E = () => window.LCNDA_DEFIS;
    if (!J() || !P() || !E()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = [[0, 'Aucun'], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const hintsHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS.map(([v, t]) => [v, h.esc(i18n(t))]), c.hints)}</div>`;
    const ARROW = {u: '↑', d: '↓', l: '←', r: '→'};
    const DIR_TXT = {u: 'vers le haut', d: 'vers le bas', l: 'vers la gauche', r: 'vers la droite'};
    const KEYS = {ArrowLeft: 'l', ArrowRight: 'r', ArrowUp: 'u', ArrowDown: 'd'};

    /* ═════════ 📦 Pousse-cartons des archives ═════════ */
    const SOKO_RULES = () => `<p>${i18n('Tu es l’archiviste. <b>Pousse chaque carton d’archives sur un emplacement</b> (les cases marquées d’un rond). On pousse, on ne tire jamais, et un seul carton à la fois.')}</p>
        <p>${i18n('Flèches du clavier, glisser du doigt, boutons ← ↑ → ↓, ou un clic sur une case libre pour y marcher. Un carton coincé dans un coin ne ressort plus : ↶ (⌘Z) annule un pas, ↺ recommence le niveau.')}</p>
        <p>${i18n('💡 donne le prochain pas d’une solution. Le record de chaque niveau est le plus petit nombre de pas.')}</p>`;
    J().register({
        key: 'cartons', short: 'Pousse-cartons', icon: '📦', label: '📦 Pousse-cartons des archives', title: 'Pousse-cartons des archives', eyebrow: 'POUSSE-CARTONS',
        desc: 'Pousse les cartons d’archives sur leurs emplacements, sans les coincer : 20 niveaux, du plus simple au plus rusé.',
        rulesHint: 'Flèches ou glisser du doigt ; on pousse un carton à la fois. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le rangement du grenier', fieldsTitle: 'Les niveaux',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({level: 0, hints: 3}),
        clean: c => ({...c, level: Math.max(0, Math.min(E().soko.count - 1, Math.floor(Number(c.level) || 0))), hints: cleanHints(c.hints)}),
        ready: [{k: 'debut', name: 'Pour commencer', hint: 'Niveau 1, avec des conseils', cfg: {level: 0, hints: 10}}, {k: 'ruse', name: 'Les plus rusés', hint: 'Niveau 16, sans conseil', cfg: {level: 15, hints: 0}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">📦 ${h.esc(i18n('Commencer au niveau'))}</span><div class="jdf-lvls">${h.seg('level', Array.from({length: E().soko.count}, (_, i) => [i, String(i + 1)]), c.level)}</div></div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'level') c.level = Number(v); if (k === 'hints') c.hints = Number(v); },
        start: c => ({lv: c.level, s: E().soko.level(c.level), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), S = () => E().soko;
            let hint = null, msg = '', bump = false;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'cartons', title: 'Pousse-cartons des archives', rulesHtml: SOKO_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey) return false; const d = KEYS[e.key]; if (d) { e.preventDefault(); go(d); return true; } return false; },
            });
            const solved = i => (Pl.records.get('cartons', `n${i}`)?.w || 0) > 0;
            function go(d, quiet) {
                if (over() || sh.paused) return false;
                const before = JSON.stringify(g.s), r = S().move(g.s, d);
                if (!r.moved) { if (!quiet) { bump = true; draw(); } return false; }
                g.hist = [...(g.hist || []), before].slice(-400); hint = null; msg = '';
                if (r.won) win();
                if (!quiet) { api.save(); draw(); }
                return true;
            }
            function walkTo(i) {
                if (over() || sh.paused) return;
                // un carton juste à côté : on le pousse
                const s = g.s, pr = Math.floor(s.p / s.w), pc = s.p % s.w, r = Math.floor(i / s.w), cc = i % s.w;
                if (s.boxes.includes(i) && Math.abs(pr - r) + Math.abs(pc - cc) === 1) { go(r < pr ? 'u' : r > pr ? 'd' : cc < pc ? 'l' : 'r'); return; }
                const path = S().walk(s, i); if (!path) { bump = true; draw(); return; }
                for (const d of path) if (!go(d, true)) break;
                api.save(); draw();
            }
            function win() {
                sh.settle(); g.finished = true; const n = g.s.moves;
                g.status = i18n('Niveau {n} réussi en {moves}', {n: g.lv + 1, moves: api.plural(n, 'coup')});
                const rec = Pl.records.add('cartons', `n${g.lv}`, 'w', {v: n, label: api.plural(n, 'coup'), low: true}, {g, id: `n${g.lv}`});
                msg = rec.newBest && (rec.rec.w > 1) ? i18n('🏆 Nouveau record pour ce niveau : {n} pas !', {n}) : '';
                api.sidebar();
            }
            function undo() {
                const prev = (g.hist || []).pop(); if (!prev) return;
                g.s = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; hint = null; msg = ''; g.status = i18n('Partie en cours');
                api.save(); api.sidebar(); draw();
            }
            function setLevel(n) {
                sh.settle(); g.lv = Math.max(0, Math.min(S().count - 1, n)); g.s = S().level(g.lv); g.hist = []; g.finished = false; hint = null; msg = ''; g.ms = 0;
                g._rec = {}; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function restart() { if (!g.s.moves) return; const before = JSON.stringify(g.s); g.s = S().level(g.lv); g.hist = [...(g.hist || []), before].slice(-400); g.finished = false; hint = null; msg = ''; api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const d = S().hint(g.s, 250000);
                if (d === null) { msg = i18n('Plus de solution d’ici : ↶ annule un pas, ↺ recommence le niveau.'); draw(); return; }
                hint = d || null; g.hintsLeft--; api.save(); draw();
            }
            function cellHtml(s, i) {
                const ch = s.map[i], box = s.boxes.includes(i), me = s.p === i, goal = ch === '.', r = Math.floor(i / s.w), cc = i % s.w;
                if (ch === '#') return '<i class="jso-c is-wall" aria-hidden="true"></i>';
                if (ch === '~') return '<i class="jso-c is-out" aria-hidden="true"></i>';
                const lab = me ? i18n('L’archiviste') : box ? (goal ? i18n('Un carton rangé') : i18n('Un carton')) : goal ? i18n('Un emplacement') : i18n('Case libre');
                return `<button type="button" class="jso-c ${goal ? 'is-goal' : ''} ${box ? 'is-box' : ''} ${me ? 'is-me' : ''}" data-r="${r}" data-c="${cc}" data-i="${i}" aria-label="${esc(lab)}" tabindex="-1">${box ? '<span class="jso-box" aria-hidden="true">📦</span>' : me ? '<span class="jso-me" aria-hidden="true">🧑‍💼</span>' : ''}</button>`;
            }
            function draw() {
                const s = g.s, done = s.boxes.filter(b => s.map[b] === '.').length, total = s.boxes.length;
                const wrapW = Math.min(560, (host.clientWidth || 600) - (window.innerWidth < 900 ? 24 : 360)), cell = Math.max(22, Math.min(52, Math.floor(Math.max(220, wrapW) / s.w)));
                api.sub([i18n('Niveau {n} sur {total}', {n: g.lv + 1, total: S().count}), i18n('{n} cartons à ranger', {n: total})].join(' · '));
                const best = Pl.records.get('cartons', `n${g.lv}`)?.best?.v || 0;
                const status = over() ? `🎉 ${esc(i18n('Tous les cartons sont rangés !'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('{done} sur {total} cartons rangés', {done, total}));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: s.moves, extra: best ? `<small>${esc(i18n('record {n}', {n: best}))}</small>` : ''}])}
                  <div class="goose-game-layout jdf"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jso-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jso-board ${bump ? 'is-bump' : ''}" style="--w:${s.w};--cell:${cell}px" role="grid" aria-label="${esc(i18n('Les archives'))}" tabindex="0">${Array.from({length: s.w * s.h}, (_, i) => cellHtml(s, i)).join('')}</div></div>
                    <div class="jdf-pad ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Marcher'))}">${['u', 'l', 'd', 'r'].map(d => `<button type="button" class="button small secondary ${hint === d ? 'is-hint' : ''}" data-jso-dir="${d}" aria-label="${esc(i18n({u: 'Vers le haut', d: 'Vers le bas', l: 'Vers la gauche', r: 'Vers la droite'}[d]))}" ${over() ? 'disabled' : ''}>${ARROW[d]}</button>`).join('')}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${hint && !over() ? `<p class="jpy-hint">💡 ${esc(i18n('Essaie {dir}.', {dir: `${ARROW[hint]} ${i18n(DIR_TXT[hint])}`}))}</p>` : ''}
                      <p class="jf-small">${esc(i18n('{n} pas · {p} poussées', {n: s.moves, p: s.pushes}))}</p>
                      <div class="jdf-acts">${over() && g.lv < S().count - 1 ? `<button type="button" class="button small" data-jso-next>${esc(i18n('Niveau suivant'))} ▶</button>` : ''}<button type="button" class="button small secondary" data-jso-restart ${s.moves ? '' : 'disabled'}>↺ ${esc(i18n('Recommencer le niveau'))}</button></div>
                      <p class="jf-lab jf-small">${esc(i18n('Les niveaux'))}</p>
                      <div class="jdf-lvls" role="group" aria-label="${esc(i18n('Les niveaux'))}">${Array.from({length: S().count}, (_, i) => `<button type="button" class="${i === g.lv ? 'is-active' : ''} ${solved(i) ? 'is-done' : ''}" data-jso-lv="${i}" aria-pressed="${i === g.lv}" title="${esc(solved(i) ? i18n('Niveau {n} : réussi', {n: i + 1}) : i18n('Niveau {n}', {n: i + 1}))}">${i + 1}${solved(i) ? '✓' : ''}</button>`).join('')}</div>
                      ${Pl.records.html('cartons', `n${g.lv}`, i18n('Niveau {n}', {n: g.lv + 1}))}
                      <p class="muted jf-small">${esc(i18n('Flèches du clavier, glisser du doigt ou clic sur une case. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind(); bump = false;
                const sig = {signal: api.signal}, board = host.querySelector('.jso-board');
                host.querySelectorAll('[data-jso-dir]').forEach(b => b.addEventListener('click', () => go(b.dataset.jsoDir), sig));
                host.querySelectorAll('[data-jso-lv]').forEach(b => b.addEventListener('click', () => setLevel(Number(b.dataset.jsoLv)), sig));
                host.querySelector('[data-jso-next]')?.addEventListener('click', () => setLevel(g.lv + 1), sig);
                host.querySelector('[data-jso-restart]')?.addEventListener('click', restart, sig);
                board.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b && !moved) walkTo(Number(b.dataset.i)); }, sig);
                let st = null, moved = false;
                board.addEventListener('pointerdown', e => { st = {x: e.clientX, y: e.clientY}; moved = false; }, sig);
                board.addEventListener('pointerup', e => { if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; st = null; if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return; moved = true; setTimeout(() => { moved = false; }, 0); go(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'r' : 'l') : (dy > 0 ? 'd' : 'u')); }, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 🟫 Pentominos ═════════ */
    const COLORS = {F: '#f6c1c1', I: '#bfe3f5', L: '#c9e7b9', N: '#f9dca7', P: '#d9c8f0', T: '#f3c9e4', U: '#b9e1d6', V: '#f0e39a', W: '#c5d3f5', X: '#f7b48a', Y: '#d4e8a1', Z: '#e2c7a8'};
    const SIZE_LAB = {'6x10': '6 × 10', '5x12': '5 × 12', '4x15': '4 × 15', '3x20': '3 × 20'};
    const PENTO_RULES = () => `<p>${i18n('<b>Remplis tout le rectangle avec les 12 pièces</b>, chacune faite de cinq carrés et utilisée une seule fois. Il y a beaucoup de façons d’y arriver (sauf en 3 × 20 : deux seulement).')}</p>
        <p>${i18n('Choisis une pièce en bas, ⟳ la tourne (touche R), ⇋ la retourne (touche F), puis clique dans le rectangle pour la poser. Un clic sur une pièce posée la reprend. ↶ (⌘Z) annule.')}</p>
        <p>${i18n('💡 pose une pièce au bon endroit pour que la suite reste possible, ou dit qu’il faut d’abord en enlever une.')}</p>`;
    J().register({
        key: 'pentos', short: 'Pentominos', icon: '🟫', label: '🟫 Pentominos', title: 'Pentominos', eyebrow: 'PENTOMINOS',
        desc: 'Remplis un rectangle avec les 12 pièces de cinq carrés : tourne-les, retourne-les, essaie encore. Un casse-tête qui se joue seul.',
        rulesHint: 'Choisis une pièce, tourne-la ou retourne-la, puis pose-la. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le grand rectangle', fieldsTitle: 'Le rectangle',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: '6x10', hints: 3}),
        clean: c => ({...c, size: SIZE_LAB[c.size] ? c.size : '6x10', hints: cleanHints(c.hints)}),
        ready: [{k: 'classique', name: 'Le classique', hint: '6 × 10', cfg: {size: '6x10'}}, {k: 'long', name: 'Le plus dur', hint: '3 × 20, deux solutions seulement', cfg: {size: '3x20', hints: 5}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('La taille'))}</span>${h.seg('size', Object.entries(SIZE_LAB), c.size)}</div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = v; if (k === 'hints') c.hints = Number(v); },
        start: c => ({b: E().pento.create(c.size), sel: '', o: {}, hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), T = () => E().pento;
            let ghost = null, msg = '', hintP = null;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'pentos', title: 'Pentominos', rulesHtml: PENTO_RULES,
                canUndo: () => (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || !g.sel) return false;
                    const k = e.key.toLowerCase(); if (k === 'r') { e.preventDefault(); turn('rot'); return true; } if (k === 'f') { e.preventDefault(); turn('flip'); return true; }
                    return false;
                },
            });
            const oOf = k => Number(g.o?.[k]) || 0;
            const free = () => T().PIECES.filter(k => !g.b.placed.some(p => p.k === k));
            const grid = () => { const m = new Map(); g.b.placed.forEach(p => T().covered(p).forEach(([r, cc]) => m.set(`${r},${cc}`, p.k))); return m; };
            const push = () => { g.hist = [...(g.hist || []), JSON.stringify(g.b.placed)].slice(-200); };
            /** la pièce choisie, posée « autour » de la case (r, c) : le milieu de sa boîte sur la case */
            function at(k, r, cc) { const cells = T().orient(k, oOf(k)), h = Math.max(...cells.map(x => x[0])) + 1, w = Math.max(...cells.map(x => x[1])) + 1; return {k, o: oOf(k), r: r - Math.floor((h - 1) / 2), c: cc - Math.floor((w - 1) / 2)}; }
            function turn(how) { if (!g.sel || over()) return; const k = g.sel; g.o = {...(g.o || {}), [k]: how === 'rot' ? T().rotate(oOf(k)) : T().flip(oOf(k))}; ghost = ghost ? {...ghost} : null; api.save(); draw(); }
            function clickCell(r, cc) {
                if (over() || sh.paused) return;
                const k0 = grid().get(`${r},${cc}`), fitsHere = g.sel && T().fits(g.b, at(g.sel, r, cc));
                if (k0 && !fitsHere) { // reprendre la pièce posée
                    const p = g.b.placed.find(x => x.k === k0); push();
                    g.b.placed = g.b.placed.filter(x => x.k !== k0); g.sel = k0; g.o = {...(g.o || {}), [k0]: p.o}; msg = ''; hintP = null; api.save(); draw(); return;
                }
                if (!g.sel) { msg = i18n('Choisis d’abord une pièce en bas.'); draw(); return; }
                const p = at(g.sel, r, cc);
                if (!T().fits(g.b, p)) { msg = i18n('Elle ne rentre pas ici.'); draw(); return; }
                push(); g.b.placed = [...g.b.placed, p]; msg = ''; hintP = null;
                g.sel = ''; ghost = null;
                if (T().done(g.b)) win();
                api.save(); draw();
            }
            function win() {
                sh.settle(); g.finished = true; const ms = sh.elapsed();
                g.status = i18n('Rectangle rempli en {time}', {time: sh.fmt(ms)});
                { const rec = Pl.records.add('pentos', c.size, 'w', {v: Math.round(ms / 1000), label: sh.fmt(ms), low: true}, {g}); if (rec.newBest && rec.rec.w > 1) msg = i18n('🏆 Nouveau record : {time} !', {time: sh.fmt(ms)}); }
                api.sidebar();
            }
            function undo() {
                const prev = (g.hist || []).pop(); if (prev == null) return;
                g.b.placed = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; msg = ''; hintP = null; g.status = i18n('Partie en cours');
                api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const sol = T().solve(g.b, 2.5e6);
                if (!sol) { msg = i18n('Avec les pièces déjà posées, le rectangle ne peut plus être rempli : enlève-en une (clic dessus) ou ↶.'); hintP = null; draw(); return; }
                const fresh = sol.filter(p => !g.b.placed.some(q => q.k === p.k));
                const p = fresh[0]; if (!p) return;
                push(); g.b.placed = [...g.b.placed, p]; g.o = {...(g.o || {}), [p.k]: p.o}; g.sel = ''; hintP = p.k; g.hintsLeft--; msg = i18n('💡 La pièce {k} est posée à un bon endroit.', {k: p.k});
                if (T().done(g.b)) win();
                api.save(); draw();
            }
            const mini = (k, o) => { const cells = T().orient(k, o), h = Math.max(...cells.map(x => x[0])) + 1, w = Math.max(...cells.map(x => x[1])) + 1, set = new Set(cells.map(([r, cc]) => `${r},${cc}`));
                return `<span class="jpe-mini" style="--h:${h};--w:${w};--pc:${COLORS[k]}">${Array.from({length: h * w}, (_, i) => `<i class="${set.has(`${Math.floor(i / w)},${i % w}`) ? 'is-on' : ''}"></i>`).join('')}</span>`; };
            function draw() {
                const b = g.b, m = grid(), left = free(), gh = ghost && g.sel ? at(g.sel, ghost.r, ghost.c) : null, ghOk = gh && T().fits(b, gh), ghSet = new Set(gh ? T().covered(gh).map(([r, cc]) => `${r},${cc}`) : []);
                api.sub([i18n('Rectangle {size}', {size: SIZE_LAB[c.size]}), i18n('{n} pièces sur 12', {n: b.placed.length})].join(' · '));
                const status = over() ? `🎉 ${esc(i18n('Le rectangle est rempli !'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : g.sel ? esc(i18n('Clique dans le rectangle pour poser la pièce {k}.', {k: g.sel})) : esc(i18n('Choisis une pièce.'));
                const cells = [];
                for (let r = 0; r < b.h; r++) for (let cc = 0; cc < b.w; cc++) {
                    const k = m.get(`${r},${cc}`), key = `${r},${cc}`, isG = ghSet.has(key);
                    cells.push(`<button type="button" class="jpe-c ${k ? 'is-on' : ''} ${k && k === hintP ? 'is-hint' : ''} ${isG ? (ghOk ? 'is-ghost' : 'is-bad') : ''}" data-r="${r}" data-c="${cc}" style="${k ? `--pc:${COLORS[k]}` : ''}" aria-label="${esc(k ? i18n('Pièce {k}', {k}) : i18n('Case libre'))}" tabindex="-1">${k ? `<b>${k}</b>` : ''}</button>`);
                }
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: `${b.placed.length}/12`}])}
                  <div class="goose-game-layout jdf"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpe-board ${sh.paused ? 'jp-hide' : ''}" style="--w:${b.w};--h:${b.h}" role="grid" aria-label="${esc(i18n('Le rectangle'))}">${cells.join('')}</div>
                    <div class="jpe-tools ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jpe-rot ${g.sel && !over() ? '' : 'disabled'} title="${esc(i18n('Tourner (touche R)'))}">⟳ ${esc(i18n('Tourner'))}</button><button type="button" class="button small secondary" data-jpe-flip ${g.sel && !over() ? '' : 'disabled'} title="${esc(i18n('Retourner (touche F)'))}">⇋ ${esc(i18n('Retourner'))}</button></div>
                    <div class="jpe-tray ${sh.paused ? 'jp-hide' : ''}" role="group" aria-label="${esc(i18n('Les pièces à poser'))}">${left.map(k => `<button type="button" class="jpe-p ${g.sel === k ? 'is-sel' : ''}" data-jpe-p="${k}" aria-pressed="${g.sel === k}" aria-label="${esc(i18n('Pièce {k}', {k}))}">${mini(k, oOf(k))}<b>${k}</b></button>`).join('') || `<p class="muted jf-small">${esc(i18n('Toutes les pièces sont posées.'))}</p>`}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${Pl.records.html('pentos', c.size, i18n('Rectangle {size}', {size: SIZE_LAB[c.size]}))}
                      <p class="muted jf-small">${esc(i18n('R tourne, F retourne la pièce choisie. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, board = host.querySelector('.jpe-board');
                host.querySelectorAll('[data-jpe-p]').forEach(x => x.addEventListener('click', () => { g.sel = g.sel === x.dataset.jpeP ? '' : x.dataset.jpeP; msg = ''; api.save(); draw(); }, sig));
                host.querySelector('[data-jpe-rot]')?.addEventListener('click', () => turn('rot'), sig);
                host.querySelector('[data-jpe-flip]')?.addEventListener('click', () => turn('flip'), sig);
                board.addEventListener('click', e => { const x = e.target.closest('[data-r]'); if (x) clickCell(Number(x.dataset.r), Number(x.dataset.c)); }, sig);
                // l'aperçu : la pièce suit la souris (ou le clavier) ; redessiné seulement quand la case change
                const show = x => { if (!g.sel || !x) return; const r = Number(x.dataset.r), cc = Number(x.dataset.c); if (ghost && ghost.r === r && ghost.c === cc) return; ghost = {r, c: cc}; paintGhost(); };
                board.addEventListener('pointerover', e => show(e.target.closest('[data-r]')), sig);
                board.addEventListener('focusin', e => show(e.target.closest('[data-r]')), sig);
                board.addEventListener('pointerleave', () => { ghost = null; paintGhost(); }, sig);
                Pl.gridNav(board, api.signal);
            }
            function paintGhost() {
                const board = host.querySelector('.jpe-board'); if (!board) return;
                const gh = ghost && g.sel ? at(g.sel, ghost.r, ghost.c) : null, ok = gh && T().fits(g.b, gh), set = new Set(gh ? T().covered(gh).map(([r, cc]) => `${r},${cc}`) : []);
                board.querySelectorAll('[data-r]').forEach(x => { const on = set.has(`${x.dataset.r},${x.dataset.c}`); x.classList.toggle('is-ghost', on && !!ok); x.classList.toggle('is-bad', on && !ok); });
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
