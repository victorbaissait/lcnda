/* LCNDA — 💎 Trois pareils en ligne (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-alignes-moteur.js).
 * Échanger deux objets d'autrefois voisins pour en aligner trois pareils (ou plus) ; cascades ; ✦ brillant (4 alignés) et 🌟 étoile (5).
 * Deux façons de jouer : 🎯 en 30 coups (le meilleur score, gardé en record) ou 🍃 zen (sans fin, sans compter). Jamais bloqué : remélange.
 * À ne pas confondre avec 🀫 le jeu des trois tuiles (on y ramasse des tuiles dans un plateau) : ici on échange, rien ne se ramasse.
 * Souris / doigt : toucher un objet puis son voisin, ou glisser vers le voisin. Clavier : flèches, Entrée pour prendre, flèche pour échanger.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, E = () => window.LCNDA_ALIGNES, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    // les objets d'autrefois : un dessin, une couleur de fond, une forme de coin (pour ceux qui voient mal les couleurs)
    const OBJ = [['🕰️', 'Pendule', '#fde2df'], ['🔑', 'Clé', '#fff3c4'], ['🕯️', 'Bougie', '#ffe6cc'], ['✉️', 'Lettre', '#dbe7ff'], ['🧵', 'Bobine de fil', '#f3dcff'], ['🧺', 'Panier', '#e5d3bf'], ['☕', 'Tasse', '#d7f0e0'], ['🎩', 'Chapeau', '#e3e3e3']];
    const SIZES = [6, 7, 8, 9];
    const LEVELS = [['facile', 'Facile', 5], ['moyen', 'Moyen', 6], ['difficile', 'Difficile', 7]];
    const cleanLevel = v => (LEVELS.some(x => x[0] === v) ? v : 'moyen');
    const HINTS = h => [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 5);
    const MOVES = 30;
    const RULES = () => `<p>${i18n('Échange deux objets <b>voisins</b> (en haut, en bas, à gauche, à droite) pour en aligner <b>trois pareils</b> ou plus, en ligne ou en colonne. Ils partent, ceux du dessus tombent, d’autres arrivent.')}</p>
        <ul><li>${i18n('Un échange qui n’aligne rien est refusé (il ne coûte rien).')}</li>
        <li>${i18n('4 alignés : l’objet devient ✦ brillant ; quand il part, il emporte toute sa ligne ou sa colonne.')}</li>
        <li>${i18n('5 alignés : il devient une 🌟 étoile ; échange-la avec un objet pour faire partir tous les objets de cette sorte.')}</li>
        <li>${i18n('Plus les alignements s’enchaînent tout seuls, plus ils rapportent. S’il n’y a plus d’échange possible, la grille se remélange.')}</li>
        <li>${i18n('Toucher un objet puis son voisin, ou glisser du doigt vers le voisin. Au clavier : flèches, Entrée pour prendre un objet, puis une flèche pour l’échanger.')}</li></ul>
        <p>${i18n('🎯 En 30 coups : le meilleur score compte pour le record. 🍃 Zen : sans fin, sans compter. 💡 montre un bon échange. ↶ (⌘Z) annule.')}</p>`;

    J().register({
        key: 'alignes', short: 'Trois pareils en ligne', icon: '💎', label: '💎 Trois pareils en ligne', title: 'Trois pareils en ligne', eyebrow: 'TROIS PAREILS EN LIGNE',
        desc: 'Échange deux objets d’autrefois voisins pour en aligner trois pareils : ils partent, d’autres tombent. (Rien à voir avec les trois tuiles : ici, on échange.)',
        rulesHint: 'Toucher un objet puis son voisin. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le grenier de mamie', fieldsTitle: 'La partie',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({size: 8, level: 'moyen', mode: 'coups', hints: 5}),
        clean: c => ({...c, size: SIZES.includes(Number(c.size)) ? Number(c.size) : 8, level: cleanLevel(c.level), mode: c.mode === 'zen' ? 'zen' : 'coups', hints: cleanHints(c.hints)}),
        ready: [{k: 'zen', name: 'Partie zen', hint: 'sans fin, 5 sortes', cfg: {mode: 'zen', level: 'facile', size: 8}}, {k: 'coups', name: 'Défi en 30 coups', hint: '8 × 8, 6 sortes', cfg: {mode: 'coups', level: 'moyen', size: 8}}, {k: 'dur', name: 'Grand défi', hint: '9 × 9, 7 sortes', cfg: {mode: 'coups', level: 'difficile', size: 9}}],
        fieldsHtml: (c, h) => `<div class="jsv-radios" role="radiogroup" aria-label="${h.esc(i18n('La façon de jouer'))}">
              <label class="jsv-radio"><input type="radio" name="jalmode" value="coups" data-jal-mode ${c.mode !== 'zen' ? 'checked' : ''}><span><b>🎯 ${h.esc(i18n('En 30 coups'))}</b><small>✓ ${h.esc(i18n('un score à battre, des parties courtes'))} · ✗ ${h.esc(i18n('il faut compter ses coups'))}</small></span></label>
              <label class="jsv-radio"><input type="radio" name="jalmode" value="zen" data-jal-mode ${c.mode === 'zen' ? 'checked' : ''}><span><b>🍃 ${h.esc(i18n('Zen'))}</b><small>✓ ${h.esc(i18n('sans fin, sans pression'))} · ✗ ${h.esc(i18n('pas de record'))}</small></span></label></div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille de la grille'))}</span>${h.seg('size', SIZES.map(v => [v, `${v} × ${v}`]), c.size)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Niveau'))}</span>${h.seg('level', LEVELS.map(([v, t, k]) => [v, h.esc(i18n('{lv} ({n} sortes)', {lv: i18n(t), n: k}))]), c.level)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS(h), c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'size') c.size = Number(v); if (k === 'level') c.level = v; if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jal-mode]')) c.mode = t.value === 'zen' ? 'zen' : 'coups'; },
        start: c => {
            const kinds = (LEVELS.find(x => x[0] === c.level) || LEVELS[1])[2], seed = [...String(c.seed)].reduce((a, ch) => (Math.imul(a, 31) + ch.charCodeAt(0)) >>> 0, 7);
            return {s: E().create(c.size, c.size, kinds, seed, c.mode === 'zen' ? -1 : MOVES), hist: [], undos: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E(), st = () => g.s, n = st().w, zen = st().left < 0, recKey = `${n}-${st().kinds}`;
            let sel = -1, focus = 0, busy = false, shown = null, gone = new Set(), hintPair = null, msg = '', bad = -1, kb = false;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'alignes', title: 'Trois pareils en ligne', rulesHtml: RULES,
                canUndo: () => !busy && (g.hist || []).length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (e.key === 'Escape' && sel >= 0) { e.preventDefault(); sel = -1; drawBoard(); return true; } return false; },
            });
            function undo() { if (busy) return; const prev = (g.hist || []).pop(); if (!prev) return; g.s = JSON.parse(prev); g.undos = (g.undos || 0) + 1; g.finished = false; g.status = i18n('Partie en cours'); sel = -1; msg = ''; hintPair = null; api.save(); api.sidebar(); draw(); }
            function giveHint() { if (busy || over() || !(g.hintsLeft > 0)) return; const m = M.best(st()); if (!m) return; g.hintsLeft--; hintPair = m; msg = i18n('💡 Échange les deux objets qui clignotent.'); focus = m[0]; api.save(); draw(); }
            function finish() {
                sh.settle(); g.finished = true; const sc = st().score;
                g.status = i18n('Score : {n}', {n: sc}); msg = '';
                if (!g.undos) { const r = Pl.records.add('alignes', recKey, 'w', {v: sc, label: i18n('{n} points ({size})', {n: sc, size: `${n} × ${n}`}), low: false}, {g}); if (r.newBest) msg = i18n('🏆 Nouveau record : {n} points !', {n: sc}); }
                api.sidebar();
            }
            const calm = () => Pl.calm?.() ?? false;
            const wait = ms => new Promise(res => setTimeout(res, ms));
            async function tryswap(a, b) {
                if (busy || over() || sh.paused) return;
                const s = st();
                if (!M.canSwap(s, a, b)) { bad = a; sel = -1; drawBoard(); setTimeout(() => { bad = -1; if (host.isConnected) drawBoard(); }, 350); live(i18n('Cet échange n’aligne rien.')); return; }
                const before = JSON.stringify(s), boardBefore = JSON.parse(JSON.stringify(s.b));
                const r = M.swap(s, a, b); if (!r) return;
                g.hist = [...(g.hist || []), before].slice(-40); sel = -1; hintPair = null; msg = '';
                if (!calm()) {
                    busy = true;
                    // on montre l'échange, puis chaque vague qui part et la chute
                    const swapped = boardBefore.slice(); [swapped[a], swapped[b]] = [swapped[b], swapped[a]];
                    shown = swapped; gone = new Set(); drawBoard(); await wait(140);
                    for (const step of r.steps) { if (!host.isConnected) return; gone = new Set(step.gone); drawBoard(); await wait(220); shown = step.board; gone = new Set(); drawBoard(); await wait(120); }
                    busy = false; shown = null;
                }
                if (r.chain > 1) msg = i18n('Cascade ×{n} : +{p} points', {n: r.chain, p: r.gained});
                if (r.reshuffled) msg = i18n('Plus d’échange possible : la grille est remélangée.');
                if (!zen && s.left === 0) finish();
                live(i18n('+{p} points', {p: r.gained}));
                api.save(); draw();
            }
            const live = t => { const el = host.querySelector('[data-jal-live]'); if (el) el.textContent = t; };

            const cellPx = () => { const avail = Math.max(260, (host.clientWidth || 700) - (window.innerWidth < 900 ? 40 : 360)); return Math.max(32, Math.min(62, Math.floor((avail - 6 - 2 * n) / n))); };
            function cellsHtml() {
                const s = st(), b = shown || s.b; let out = '';
                for (let i = 0; i < s.w * s.h; i++) {
                    const p = b[i], r = Math.floor(i / s.w), col = i % s.w, o = p ? OBJ[p.k % OBJ.length] : null;
                    const star = p?.x === M.STAR, glow = p && (p.x === M.LINE || p.x === M.COL);
                    const cls = ['jal-c', `jal-k${p ? p.k : 0}`, star ? 'is-star' : '', glow ? `is-glow ${p.x === M.LINE ? 'is-row' : 'is-col'}` : '', i === sel ? 'is-sel' : '', gone.has(i) ? 'is-gone' : '', hintPair && hintPair.includes(i) ? 'is-hint' : '', bad === i ? 'is-bad' : ''].filter(Boolean).join(' ');
                    const name = star ? i18n('Étoile') : o ? i18n(o[1]) : '';
                    const lab = `${name}${glow ? ` ${i18n('brillant')}` : ''} (${r + 1}, ${col + 1})${i === sel ? ` · ${i18n('pris')}` : ''}`;
                    out += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${col}" tabindex="${i === focus ? 0 : -1}" style="--ob:${star ? '#fff7cc' : o ? o[2] : '#fff'}" aria-label="${esc(lab)}"><span aria-hidden="true">${star ? '🌟' : o ? o[0] : ''}</span>${glow ? '<i class="jal-spark" aria-hidden="true">✦</i>' : ''}</button>`;
                }
                return out;
            }
            function statusText() {
                const s = st();
                if (over()) return `🏁 ${esc(i18n('Fini ! {n} points.', {n: s.score}))}`;
                if (sh.paused) return `⏸ ${esc(i18n('En pause'))}`;
                return zen ? esc(i18n('{n} points · {m} échanges', {n: s.score, m: s.moves})) : esc(i18n('{n} points · {m} coups restants', {n: s.score, m: s.left}));
            }
            function drawBoard() {
                const board = host.querySelector('.jal-board'); if (!board) return draw();
                board.innerHTML = cellsHtml();
                const se = host.querySelector('[data-jal-status]'); if (se) se.innerHTML = statusText();
                if (kb) board.querySelector(`[data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            function draw() {
                const s = st(), done = over(), px = cellPx();
                api.sub([zen ? i18n('Zen') : i18n('En 30 coups'), i18n('Grille {n} × {n}', {n}), i18n('{n} sortes', {n: s.kinds})].join(' · '));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !done, score: s.score}])}
                  <div class="goose-game-layout jct jal"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jct-scroll ${sh.paused ? 'jp-hide' : ''}"><div class="jal-board ${done ? 'is-over' : ''}" style="--n:${n};--cell:${px}px" role="grid" aria-label="${esc(i18n('Les objets d’autrefois'))}">${cellsHtml()}</div></div>
                    <p class="jal-live" aria-live="polite" data-jal-live></p></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status" data-jal-status>${statusText()}</p>
                      ${msg ? `<p class="${msg.startsWith('🏆') ? 'jp-newrec' : 'jpy-hint'}">${esc(msg)}</p>` : ''}
                      <ul class="jal-legend">${OBJ.slice(0, s.kinds).map(o => `<li style="--ob:${o[2]}"><span aria-hidden="true">${o[0]}</span> ${esc(i18n(o[1]))}</li>`).join('')}</ul>
                      ${g.undos && !zen ? `<p class="muted jf-small">${esc(i18n('↶ utilisé : cette partie ne compte pas pour le record.'))}</p>` : ''}
                      ${zen ? '' : Pl.records.html('alignes', recKey, `${n} × ${n}`)}
                      <p class="muted jf-small">${esc(i18n('Clavier : flèches, Entrée pour prendre un objet, puis une flèche pour l’échanger. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind(); bind();
                if (kb) host.querySelector(`.jal-board [data-i="${focus}"]`)?.focus({preventScroll: true});
            }
            const adj = (a, b) => Math.abs(a - b) === n || (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n));
            function bind() {
                const board = host.querySelector('.jal-board'); if (!board) return;
                const sig = {signal: api.signal}; let down = null;
                board.addEventListener('pointerdown', e => { if (e.button !== 0 || busy || over() || sh.paused) return; const b = e.target.closest('[data-i]'); if (!b) return; kb = false; down = {i: Number(b.dataset.i), x: e.clientX, y: e.clientY, id: e.pointerId, moved: false}; try { board.setPointerCapture(e.pointerId); } catch (_) {} }, sig);
                board.addEventListener('pointermove', e => {
                    if (!down || down.id !== e.pointerId || down.moved) return; const dx = e.clientX - down.x, dy = e.clientY - down.y, px = cellPx();
                    if (Math.max(Math.abs(dx), Math.abs(dy)) < px * 0.4) return;
                    down.moved = true; const d = Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * n, j = down.i + d;
                    if (j >= 0 && j < n * n && adj(down.i, j)) tryswap(down.i, j);
                }, sig);
                const up = e => {
                    if (!down || down.id !== e.pointerId) return; const d = down; down = null; if (d.moved) return;
                    if (sel >= 0 && sel !== d.i && adj(sel, d.i)) { tryswap(sel, d.i); return; }
                    sel = sel === d.i ? -1 : d.i; focus = d.i; drawBoard();
                };
                board.addEventListener('pointerup', up, sig); board.addEventListener('pointercancel', () => { down = null; }, sig);
                board.addEventListener('focusin', e => { const b = e.target.closest('[data-i]'); if (b) focus = Number(b.dataset.i); }, sig);
                board.addEventListener('keydown', e => {
                    const b = e.target.closest('[data-i]'); if (!b || busy || over() || sh.paused) return; kb = true;
                    const i = Number(b.dataset.i), d = {ArrowRight: 1, ArrowLeft: -1, ArrowDown: n, ArrowUp: -n}[e.key];
                    if (d) {
                        e.preventDefault(); const j = i + d; if (j < 0 || j >= n * n || !adj(i, j)) return;
                        if (sel === i) { tryswap(i, j); return; }
                        focus = j; board.querySelectorAll('[data-i]').forEach(x => { x.tabIndex = Number(x.dataset.i) === j ? 0 : -1; }); board.querySelector(`[data-i="${j}"]`)?.focus(); return;
                    }
                    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); sel = sel === i ? -1 : i; drawBoard(); live(sel >= 0 ? i18n('Objet pris : choisis une flèche pour l’échanger.') : i18n('Objet lâché.')); }
                }, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            if (!zen && st().left === 0) g.finished = true;
            draw();
        },
    });
})();
