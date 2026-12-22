/* LCNDA — ⚪ Go sur petit plateau (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-go-moteur.js).
 * Goban 7 × 7, 9 × 9, 13 × 13 ou 19 × 19 (sur téléphone : « 🔍 Agrandir » et on fait glisser le goban, ou on touche deux fois pour poser) ; captures, ko, suicide interdit, « passe ». Après deux « passe », on touche les groupes morts
 * puis on valide : décompte simple par territoire (cases entourées + prisonniers + komi pour Blanc). À deux sur le même écran
 * ou contre un ordinateur simple (facile, moyen, difficile — il reste un débutant, environ 25 à 20 kyu, et le dit). ↶ annule, 💡 conseil.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, G = () => window.LCNDA_GO, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const KOMIS = [0.5, 5.5, 6.5, 7.5];
    const fmtK = k => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(k) : String(k).replace('.', ','));
    const RULES = () => `<p>${i18n('Noir commence. Chacun son tour, on pose une pierre sur une <b>intersection</b> libre ; les pierres ne bougent plus ensuite.')}</p>
        <ul><li>${i18n('Les pierres voisines (en ligne, pas en diagonale) de même couleur forment un <b>groupe</b>. Ses <b>libertés</b> sont les intersections libres qui le touchent.')}</li>
        <li>${i18n('Un groupe qui n’a plus aucune liberté est <b>capturé</b> : ses pierres sont retirées et deviennent des prisonniers.')}</li>
        <li>${i18n('<b>Suicide interdit</b> : on ne peut pas jouer là où sa pierre n’aurait aucune liberté, sauf si elle capture.')}</li>
        <li>${i18n('<b>Ko</b> : on ne peut pas reprendre tout de suite une pierre seule qui vient d’en prendre une seule ; il faut jouer ailleurs d’abord.')}</li>
        <li>${i18n('On peut <b>passer</b>. Deux « passe » de suite finissent la partie.')}</li></ul>
        <p>${i18n('<b>Décompte</b> : on touche les groupes morts (ceux qui ne pourraient pas échapper), puis on valide. Chacun compte les intersections vides qu’il entoure seul (son territoire) et ses prisonniers ; Blanc ajoute le komi (des points pour compenser le fait de jouer en second). Le plus gros total gagne.')}</p>
        <p>${i18n('Clavier : flèches, Entrée pour poser une pierre, P pour passer. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'go', short: 'Go sur petit plateau', icon: '⚪', label: '⚪ Go sur petit plateau', title: 'Go sur petit plateau', eyebrow: 'GO',
        desc: 'Le jeu de go, du petit goban (7 × 7, 9 × 9, 13 × 13) au grand 19 × 19 : entoure du territoire et capture les pierres de l’autre. À deux ou contre un ordinateur de niveau débutant.',
        rulesHint: 'Deux « passe » de suite finissent la partie ; on marque alors les groupes morts et on compte. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Ma première partie de go', fieldsTitle: 'Le goban',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({n: 9, komi: 6.5, hints: 3}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, n: [7, 9, 13, 19].includes(Number(c.n)) ? Number(c.n) : 9, komi: KOMIS.includes(Number(c.komi)) ? Number(c.komi) : 6.5, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3}; },
        ready: [{k: 'p9', name: 'Goban 9 × 9', hint: 'Une partie courte, komi 6,5', cfg: {n: 9, komi: 6.5}}, {k: 'p13', name: 'Goban 13 × 13', hint: 'Plus de place, komi 6,5', cfg: {n: 13, komi: 6.5}}, {k: 'p7', name: 'Pour apprendre', hint: '7 × 7, komi 0,5', cfg: {n: 7, komi: 0.5}}, {k: 'p19', name: 'Le grand goban 19 × 19', hint: 'Le vrai go, komi 6,5 ; zoom sur téléphone', cfg: {n: 19, komi: 6.5}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Taille du goban'))}</span>${h.seg('n', [[7, '7 × 7'], [9, '9 × 9'], [13, '13 × 13'], [19, '19 × 19']], c.n)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Komi (points donnés à Blanc)'))}</span>${h.seg('komi', KOMIS.map(k => [k, fmtK(k)]), c.komi)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'n') c.n = Number(v); if (k === 'komi') c.komi = Number(v); if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('⚫ Noir, commence') : i18n('⚪ Blanc')}</span>${P().levelSelect(p)}`,
        start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            return {moves: [], phase: 'play', dead: [], result: null, hintsLeft: c.hints, round: (prev?.round || 0) + 1, swap: prev ? !prev.swap : false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Lg = window.LCNDA_JEUX_LOGIQUE, n = c.n;
            const seat = col => c.players[(col - 1) ^ (g.swap ? 1 : 0)]; // col : 1 noir, 2 blanc
            const human = col => !seat(col)?.ai;
            const colName = col => i18n(col === 1 ? 'Noir' : 'Blanc');
            const nameOf = col => seat(col)?.name || colName(col);
            let st = G().replay(n, g.moves), hint = null, busy = false, token = 0, lastMsg = '', lastCap = 0, zoom = false, pending = -1, scrollKeep = null;
            const over = () => g.phase === 'done';
            const sh = Pl.shell(host, g, api, {
                game: 'go', title: 'Go sur petit plateau', rulesHtml: RULES,
                canUndo: () => g.moves.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'p' || g.phase !== 'play') return false; pass(); return true; },
                menu: () => over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}],
            });
            const sc = () => G().score(st, g.dead || [], c.komi);
            function after() {
                hint = null;
                if (G().over(st) && g.phase === 'play') { g.phase = 'count'; g.dead = G().guessDead(st); g.status = i18n('Décompte des points'); }
                else if (g.phase === 'play') g.status = i18n('Au tour de {name}', {name: nameOf(st.turn)});
                api.save(); draw();
            }
            function put(i) {
                if (g.phase !== 'play') return;
                if (st.b[i]) return api.toast?.(i18n('Il y a déjà une pierre ici.'));
                if (i === st.ko) return api.toast?.(i18n('Ko : on ne peut pas reprendre tout de suite. Joue ailleurs d’abord.'));
                const r = G().play(st, i); if (!r) return api.toast?.(i18n('Suicide interdit : cette pierre n’aurait aucune liberté.'));
                sh.settle(); g.moves.push(i); lastCap = r.captured.length; after();
            }
            function pass() { if (g.phase !== 'play' || busy || !human(st.turn)) return; doPass(); }
            function doPass() { const who = st.turn; G().play(st, -1); g.moves.push(-1); lastCap = 0; api.toast?.(i18n('{name} passe.', {name: nameOf(who)})); after(); }
            function undo() {
                if (!g.moves.length) return; token++; busy = false;
                do { g.moves.pop(); } while (g.moves.length && !human(G().replay(n, g.moves).turn));
                st = G().replay(n, g.moves); g.phase = 'play'; g.dead = []; g.result = null; g.finished = false; lastCap = 0; hint = null; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (g.phase !== 'play' || busy || !(g.hintsLeft > 0) || !human(st.turn)) return;
                const r = G().bestMove(G().clone(st), {level: 'difficile', rand: Lg.rng(`h${g.moves.length}`)});
                g.hintsLeft--; hint = r.move; if (r.move < 0) api.toast?.(i18n('💡 Plus rien d’utile à jouer : tu peux passer.')); api.save(); draw();
            }
            function toggleDead(i) {
                if (g.phase !== 'count' || !st.b[i]) return;
                const grp = G().groupOf(st, i), dead = new Set(g.dead || []), isDead = dead.has(i);
                grp.forEach(x => (isDead ? dead.delete(x) : dead.add(x))); g.dead = [...dead]; api.save(); draw();
            }
            function confirmCount() {
                const s = sc(); sh.settle(); g.phase = 'done'; g.finished = true; g.result = s.winner; g.final = {total: s.total, margin: s.margin};
                g.status = s.winner ? i18n('{name} gagne de {n} points', {name: nameOf(s.winner), n: fmtK(s.margin)}) : i18n('Partie nulle');
                record(s.winner, s.margin); api.sidebar(); api.save(); draw();
            }
            function record(winner, margin) {
                const ai = [1, 2].find(col => seat(col)?.ai);
                if (ai != null) { const me = 3 - ai, res = !winner ? 'd' : winner === me ? 'w' : 'l'; if (Pl.records.add('go', `ia-${seat(ai).ai}-${n}`, res, res === 'w' && margin ? {v: margin, label: i18n('gagné de {n} points', {n: fmtK(margin)})} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
            }
            function resumePlay() { g.moves.pop(); st = G().replay(n, g.moves); g.phase = 'play'; g.dead = []; g.status = i18n('Au tour de {name}', {name: nameOf(st.turn)}); api.save(); draw(); }
            async function resign() {
                const col = [1, 2].find(x => human(x) && (st.turn === x || !human(3 - x))) ?? st.turn;
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(col)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; sh.settle(); g.phase = 'done'; g.finished = true; g.result = 3 - col; g.final = {resign: true}; g.status = i18n('{name} a gagné', {name: nameOf(3 - col)}); record(3 - col, 0); api.sidebar(); api.save(); draw();
            }
            function maybeAI() {
                if (g.phase !== 'play' || sh.paused || human(st.turn) || busy) return;
                busy = true; const my = ++token, level = seat(st.turn).ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return;
                    const r = G().bestMove(G().clone(st), {level, rand: Lg.rng(`${c.seed}:${g.round}:${g.moves.length}`)});
                    setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; } if (r.move < 0) doPass(); else put(r.move); }, Pl.calm() ? 0 : 200);
                }, Pl.calm() ? 30 : 280);
            }
            function keepScroll() { const sc = host.querySelector('[data-jgo-scroll]'); scrollKeep = sc ? [sc.scrollLeft, sc.scrollTop] : null; }
            function boardSvg(cell) {
                const W = n * cell, a = cell / 2, b = W - cell / 2; let l = '';
                for (let k = 0; k < n; k++) { const p = a + k * cell; l += `<line x1="${a}" y1="${p}" x2="${b}" y2="${p}"/><line x1="${p}" y1="${a}" x2="${p}" y2="${b}"/>`; }
                const dots = G().stars(n).map(i => `<circle cx="${a + (i % n) * cell}" cy="${a + Math.floor(i / n) * cell}" r="${Math.max(2.5, cell / 10)}"/>`).join('');
                return `<svg class="jgo-lines" viewBox="0 0 ${W} ${W}" width="${W}" height="${W}" aria-hidden="true">${l}${dots}</svg>`;
            }
            function draw() {
                const play = g.phase === 'play', mine = play && human(st.turn) && !busy && !sh.paused, s = sc(), dead = new Set(g.dead || []), lastI = [...g.moves].reverse().find(m => m >= 0);
                // le goban tient dans l'écran ; sur un petit écran, un grand goban a de petites cases : « 🔍 Agrandir » (on le fait glisser)
                // ou « toucher deux fois » (le premier toucher montre la pierre, le second la pose)
                const room = Math.min(n >= 19 ? 760 : 600, (host.clientWidth || 700) - (window.innerWidth < 900 ? 24 : 360)), fit = Math.floor(room / (n + 0.3));
                const small = fit < 26, cell = small && zoom ? 34 : Math.max(small ? 14 : 24, Math.min(54, fit)), twoTap = small && !zoom;
                api.sub([i18n('Partie {n}', {n: g.round}), `${n} × ${n}`, i18n('komi {k}', {k: fmtK(c.komi)}), i18n('{a} ({ca}) contre {b} ({cb})', {a: nameOf(1), ca: colName(1), b: nameOf(2), cb: colName(2)})].join(' · '));
                let cells = '';
                for (let i = 0; i < n * n; i++) {
                    const r = Math.floor(i / n), cc = i % n, v = st.b[i], own = !play ? s.owner[i] : 0, isDead = dead.has(i);
                    const cls = ['jgo-pt', hint === i ? 'is-hint' : '', mine && !v && G().isLegal(st, i) ? 'is-can' : '', pending === i && mine && !v ? 'is-pending' : ''].filter(Boolean).join(' ');
                    cells += `<button type="button" class="${cls}" data-i="${i}" data-r="${r}" data-c="${cc}" aria-label="${esc(G().name(st, i))}${v ? ` : ${esc(colName(v))}${isDead ? esc(i18n(' (morte)')) : ''}` : own < 0 ? ` : ${esc(i18n('territoire de {c}', {c: colName(-own)}))}` : ''}">${v ? `<span class="jgo-s ${v === 1 ? 'is-b' : 'is-w'} ${isDead ? 'is-dead' : ''} ${i === lastI && play ? 'is-last' : ''}" aria-hidden="true"></span>` : ''}${own < 0 ? `<i class="jgo-ter ${own === -1 ? 'is-b' : 'is-w'}" aria-hidden="true"></i>` : ''}</button>`;
                }
                const msg = over() ? (g.final?.resign ? `🏳 ${esc(i18n('{name} gagne par abandon.', {name: nameOf(g.result)}))}` : g.result ? `🏆 ${esc(i18n('{name} gagne de {n} points !', {name: nameOf(g.result), n: fmtK(g.final?.margin ?? s.margin)}))}` : `🤝 ${esc(i18n('Partie nulle'))}`)
                    : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : g.phase === 'count' ? `🧮 ${esc(i18n('Décompte : touche les groupes morts, puis valide.'))}` : esc(seat(st.turn)?.ai ? i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(st.turn)}) : i18n('À {name} de jouer', {name: nameOf(st.turn)}));
                const aiLevel = [1, 2].map(col => seat(col)?.ai).find(Boolean);
                const scoreTable = g.phase !== 'play' && !g.final?.resign ? `<table class="jgo-score"><thead><tr><th></th><th scope="col">${esc(colName(1))}</th><th scope="col">${esc(colName(2))}</th></tr></thead><tbody>
                    <tr><th scope="row">${esc(i18n('Territoire', {ctx: 'go'}))}</th><td>${s.territory[1]}</td><td>${s.territory[2]}</td></tr>
                    <tr><th scope="row">${esc(i18n('Prisonniers'))}</th><td>${s.prisoners[1]}</td><td>${s.prisoners[2]}</td></tr>
                    <tr><th scope="row">${esc(i18n('Komi'))}</th><td>–</td><td>${fmtK(c.komi)}</td></tr>
                    <tr class="is-total"><th scope="row">${esc(i18n('Total'))}</th><td>${fmtK(s.total[1])}</td><td>${fmtK(s.total[2])}</td></tr></tbody></table>` : '';
                host.innerHTML = `${sh.bar([1, 2].map(col => ({name: `${col === 1 ? '●' : '○'} ${nameOf(col)}`, color: col === 1 ? '#1d1d1d' : '#f4f1ea', ai: seat(col)?.ai, on: play && st.turn === col, extra: `<small>${esc(i18n('Prisonniers : {n}', {n: st.caps[col]}))}</small>`})))}
                  <div class="goose-game-layout jgo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    ${small ? `<div class="jgo-zoombar ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary" data-jgo-zoom aria-pressed="${zoom}">${zoom ? `🔍 ${esc(i18n('Voir tout le goban'))}` : `🔍 ${esc(i18n('Agrandir'))}`}</button><small class="muted">${esc(zoom ? i18n('Fais glisser le goban pour te déplacer.') : i18n('Petites cases : touche deux fois pour poser une pierre.'))}</small></div>` : ''}
                    <div class="jgo-scroll ${zoom && small ? 'is-zoom' : ''}" data-jgo-scroll><div class="jgo-board ${sh.paused ? 'jp-hide' : ''} ${g.phase === 'count' ? 'is-count' : ''}" style="--n:${n};--cell:${cell}px" role="grid" aria-label="${esc(i18n('Le goban'))}">${boardSvg(cell)}<div class="jgo-grid">${cells}</div></div></div>
                    ${play && !over() ? `<div class="jgo-act ${sh.paused ? 'jp-hide' : ''}"><button type="button" class="button small secondary ${hint === -1 ? 'is-hint' : ''}" data-jgo-pass ${mine ? '' : 'disabled'} data-shortcut="P">✋ ${esc(i18n('Passer', {ctx: 'go'}))}</button></div>` : ''}</div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${lastCap && play ? `<p class="jf-small jpe-news">⚔️ ${esc(api.plural(lastCap, 'pierre capturée', 'pierres capturées'))}</p>` : ''}
                      ${st.passes === 1 && play ? `<p class="jf-small">${esc(i18n('L’autre a passé : si tu passes aussi, la partie s’arrête et on compte.'))}</p>` : ''}
                      ${scoreTable}
                      ${g.phase === 'count' ? `<div class="jgo-act"><button type="button" class="button small" data-jgo-ok>✔ ${esc(i18n('Valider le décompte'))}</button><button type="button" class="button small secondary" data-jgo-resume>▶ ${esc(i18n('Reprendre la partie'))}</button></div>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, on change de côté.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html('go', `ia-${aiLevel}-${n}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      ${aiLevel ? `<p class="muted jf-small">🤖 ${esc(i18n('L’ordinateur reste un débutant (environ 25 à 20 kyu) : bon pour apprendre, vite battu par un joueur de club.'))}</p>` : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une intersection pour poser une pierre. P ou « ✋ Passer » pour passer. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, grid = host.querySelector('.jgo-grid');
                Pl.gridNav(grid, api.signal);
                grid.addEventListener('click', e => {
                    const b = e.target.closest('[data-i]'); if (!b) return; const i = Number(b.dataset.i); if (g.phase === 'count') { toggleDead(i); return; } if (!mine) return;
                    // petites cases au doigt : le premier toucher montre la pierre, le second la pose (le clavier pose tout de suite)
                    if (twoTap && e.detail !== 0 && pending !== i && !st.b[i]) { pending = i; keepScroll(); draw(); return; }
                    pending = -1; keepScroll(); put(i); host.querySelector(`.jgo-grid [data-i="${i}"]`)?.focus({preventScroll: true});
                }, sig);
                host.querySelector('[data-jgo-zoom]')?.addEventListener('click', () => { zoom = !zoom; pending = -1; scrollKeep = null; draw(); const sc = host.querySelector('[data-jgo-scroll]'), li = [...g.moves].reverse().find(m => m >= 0); if (zoom && sc && li != null) { const pt = host.querySelector(`.jgo-grid [data-i="${li}"]`); if (pt) { sc.scrollLeft = pt.offsetLeft - sc.clientWidth / 2; sc.scrollTop = pt.offsetTop - sc.clientHeight / 2; } } host.querySelector('[data-jgo-zoom]')?.focus(); }, sig);
                const scr = host.querySelector('[data-jgo-scroll]'); if (scr && scrollKeep) { scr.scrollLeft = scrollKeep[0]; scr.scrollTop = scrollKeep[1]; }
                host.querySelector('[data-jgo-pass]')?.addEventListener('click', pass, sig);
                host.querySelector('[data-jgo-ok]')?.addEventListener('click', confirmCount, sig);
                host.querySelector('[data-jgo-resume]')?.addEventListener('click', resumePlay, sig);
                if (!sh.paused && !busy && play) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
