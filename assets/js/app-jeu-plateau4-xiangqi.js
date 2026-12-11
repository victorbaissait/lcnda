/* LCNDA — 🐘 Échecs chinois (xiangqi) (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ;
 * moteur app-jeu-plateau4-xiangqi-moteur.js). Palais, fleuve, canons, éléphants, chevaux qu'on bloque, généraux qui ne doivent pas
 * se faire face. Pièces avec leurs idéogrammes ou des lettres françaises. À deux sur le même écran ou contre l'ordinateur
 * (facile, moyen, difficile : il réfléchit dans un Worker quand c'est possible, comme aux Échecs).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, X = () => window.LCNDA_XIANGQI, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2, P4 = () => window.LCNDA_JEUX_PLATEAU4;
    if (!J() || !P() || !P4()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const IDEO = {K: '帥', A: '仕', E: '相', H: '傌', R: '俥', C: '炮', P: '兵', k: '將', a: '士', e: '象', h: '馬', r: '車', c: '砲', p: '卒'};
    const LETTER = {k: 'G', a: 'M', e: 'É', h: 'C', r: 'T', c: 'Ca', p: 'S'};
    const NAME = {k: 'général', a: 'conseiller', e: 'éléphant', h: 'cheval', r: 'char', c: 'canon', p: 'soldat'};
    const MOTEUR = (() => { const s = document.querySelector('script[src*="app-jeu-plateau4-xiangqi-moteur.js"]'); return s ? s.src : ''; })();
    let worker = null, wid = 0;
    /** le coup de l'ordinateur, sans figer la page si possible : Promise<{from, to} | null> (comme aux Échecs) */
    function think(s, level) {
        const fallback = () => new Promise(res => setTimeout(() => { const r = X().bestMove(s, {level}); res(r.move ? {from: r.move.from, to: r.move.to} : null); }, 30));
        if (!MOTEUR || typeof Worker !== 'function') return fallback();
        try { if (!worker) worker = new Worker(MOTEUR); } catch (_) { worker = null; return fallback(); }
        const id = ++wid;
        return new Promise(res => {
            const done = e => { if (e.data?.id !== id) return; worker.removeEventListener('message', done); clearTimeout(t); if (e.data.error) fallback().then(res); else res(e.data.move || null); };
            const t = setTimeout(() => { worker.removeEventListener('message', done); try { worker.terminate(); } catch (_) {} worker = null; fallback().then(res); }, 6000);
            worker.addEventListener('message', done);
            worker.postMessage({id, pos: X().toText(s), keys: s.keys, quiet: s.quiet, level});
        });
    }
    const RULES = () => `${P4().hist(i18n('Le xiangqi, les « échecs de l’éléphant », se joue en Chine depuis plus de mille ans ; c’est encore un des jeux de plateau les plus joués au monde. Les pièces sont des disques marqués d’un idéogramme.'), {fr: 'Xiangqi', en: 'Xiangqi', de: 'Xiangqi'})}
        <p>${i18n('On joue sur les <b>croisements</b> d’un plateau de 9 × 10 lignes. Au milieu coule le <b>fleuve</b> ; chaque camp a un <b>palais</b> de 3 × 3 marqué d’une croix. Les rouges commencent. On gagne en mettant le général adverse <b>échec et mat</b> ; celui qui ne peut plus jouer a perdu (même sans être en échec).')}</p>
        <ul><li>${i18n('<b>Général</b> (帥 將 · G) : un pas droit, sans sortir du palais. <b>Les deux généraux ne doivent jamais se faire face</b> sur une colonne sans pièce entre eux.')}</li>
        <li>${i18n('<b>Conseiller</b> (仕 士 · M) : un pas en diagonale, dans le palais.')}</li>
        <li>${i18n('<b>Éléphant</b> (相 象 · É) : deux pas en diagonale, sans passer le fleuve ; il est bloqué si le point du milieu est occupé.')}</li>
        <li>${i18n('<b>Cheval</b> (傌 馬 · C) : un pas droit puis un pas en diagonale ; il est bloqué si une pièce est sur le point du premier pas.')}</li>
        <li>${i18n('<b>Char</b> (俥 車 · T) : comme la tour des échecs, en ligne droite.')}</li>
        <li>${i18n('<b>Canon</b> (炮 砲 · Ca) : se déplace comme le char, mais <b>prend en sautant</b> par-dessus exactement une pièce.')}</li>
        <li>${i18n('<b>Soldat</b> (兵 卒 · S) : un pas en avant ; après le fleuve, aussi un pas de côté ; jamais en arrière.')}</li>
        <li>${i18n('Règles simplifiées : la même position trois fois, ou 60 coups de chaque côté sans prise : partie nulle.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une pièce puis son point d’arrivée (ou glisse-la). Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'xiangqi', short: 'Échecs chinois', icon: '🐘', label: '🐘 Échecs chinois (xiangqi)', title: 'Échecs chinois', eyebrow: 'ÉCHECS CHINOIS',
        desc: 'Le xiangqi : un général dans son palais, un fleuve au milieu, des canons qui sautent pour prendre. Idéogrammes ou lettres françaises. À deux ou contre l’ordinateur.',
        rulesHint: 'Les rouges commencent. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La partie de l’éléphant', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({glyphs: 'ideo', hints: 3, dots: true, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, glyphs: c.glyphs === 'lettres' ? 'lettres' : 'ideo', hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, dots: c.dots !== false, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les pièces'))}</span>${h.seg('glyphs', [['ideo', h.esc(i18n('帥 Idéogrammes'))], ['lettres', h.esc(i18n('G Lettres françaises'))]], c.glyphs)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-jxq-dots', c.dots, i18n('• Montrer les points où la pièce peut aller'))}</div>${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'glyphs') c.glyphs = v === 'lettres' ? 'lettres' : 'ideo'; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.matches('[data-jxq-dots]')) c.dots = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('🔴 Rouges (en bas, commencent)') : i18n('⚫ Noirs (en haut)')}</span>${P().levelSelect(p)}`,
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s: X().create(), hist: [], log: [], fams, hintsLeft: c.hints, round: 1, ms: 0, finished: false, last: null, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = X();
            const sideOf = t => (t === 'r' ? 0 : 1);
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, hint = null, sel = -1, lastMsg = '';
            const over = () => !!g.s.over;
            g.log = g.log || [];
            const sh = Pl.shell(host, g, api, {
                game: 'xiangqi', title: 'Échecs chinois', rulesHtml: RULES,
                canUndo: () => g.hist.length > 0 && [0, 1].some(human), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
            });
            const face = p => (c.glyphs === 'lettres' ? LETTER[p.toLowerCase()] : IDEO[p]);
            const pieceName = p => i18n(NAME[p.toLowerCase()]);
            function end() {
                sh.settle(); g.finished = true;
                const w = g.s.winner ? sideOf(g.s.winner) : -1;
                g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null && [0, 1].some(human)) { const me = 1 - ai, res = w < 0 ? 'd' : w === me ? 'w' : 'l', n = Math.ceil(g.s.ply / 2); if (Pl.records.add('xiangqi', `ia-${c.players[ai].ai}`, res, res === 'w' && g.s.reason !== 'abandon' ? {v: n, label: i18n('gagné en {n} coups', {n}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function step(m) {
                sh.settle(); hint = null;
                g.hist.push(JSON.stringify({s: g.s, log: g.log})); if (g.hist.length > 400) g.hist.shift();
                const p = sideOf(g.s.turn), r = E.play(g.s, m); if (!r) { g.hist.pop(); return; }
                g.last = {p, from: r.from, to: r.to};
                g.log = [...g.log, {p, t: `${face(r.p)} ${E.sqName(r.from)}${r.cap ? '×' : '–'}${E.sqName(r.to)}${r.check ? '+' : ''}`}].slice(-60);
                sel = -1;
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(sideOf(g.s.turn))}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                let x; do { x = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(sideOf(x.s.turn)));
                g.s = x.s; g.log = x.log || []; g.finished = false; g.last = null; hint = null; sel = -1; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            async function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(sideOf(g.s.turn))) return;
                busy = true; draw();
                const m = await think(E.clone(g.s), 'moyen'); busy = false;
                if (!m || !host.isConnected) { draw(); return; }
                g.hintsLeft--; hint = m; sel = m.from; api.save(); draw();
            }
            async function resign() {
                const t = sideOf(g.s.turn), side = human(t) ? t : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; token++; busy = false; g.s.over = true; g.s.winner = side ? 'r' : 'b'; g.s.reason = 'abandon'; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(sideOf(g.s.turn)) || busy) return;
                busy = true; const my = ++token, level = c.players[sideOf(g.s.turn)].ai;
                setTimeout(async () => {
                    if (my !== token || !host.isConnected) return;
                    const m = await think(E.clone(g.s), level);
                    if (my !== token || !host.isConnected) return;
                    busy = false;
                    if (sh.paused || !m) { draw(); return; }
                    step(m);
                }, Pl.calm() ? 30 : 250);
            }
            const REASON = {mat: 'échec et mat', pat: 'plus aucun coup possible', abandon: 'abandon'};
            function draw() {
                const s = g.s, turn = sideOf(s.turn), playable = !over() && !busy && !sh.paused && human(turn), legal = playable ? E.legal(s) : [];
                const fromSet = new Set(legal.map(m => m.from)), tos = legal.filter(m => m.from === sel), toSet = new Set(tos.map(m => m.to)), lm = g.last;
                const chk = !over() && E.inCheck(s);
                api.sub(i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)}));
                let lines = '';
                for (let r = 0; r < E.H; r++) lines += `<line x1="0.5" y1="${r + 0.5}" x2="${E.W - 0.5}" y2="${r + 0.5}"/>`;
                for (let x = 0; x < E.W; x++) { if (x === 0 || x === E.W - 1) lines += `<line x1="${x + 0.5}" y1="0.5" x2="${x + 0.5}" y2="${E.H - 0.5}"/>`; else lines += `<line x1="${x + 0.5}" y1="0.5" x2="${x + 0.5}" y2="4.5"/><line x1="${x + 0.5}" y1="5.5" x2="${x + 0.5}" y2="${E.H - 0.5}"/>`; }
                for (const y of [0, 7]) lines += `<line x1="3.5" y1="${y + 0.5}" x2="5.5" y2="${y + 2.5}"/><line x1="5.5" y1="${y + 0.5}" x2="3.5" y2="${y + 2.5}"/>`;
                const river = `<text x="2.5" y="5.12" class="jxq-river">${esc(i18n('fleuve'))}</text><text x="6.5" y="5.12" class="jxq-river">${c.glyphs === 'lettres' ? '≈ ≈ ≈' : '楚河 漢界'}</text>`;
                const pts = s.b.map((v, i) => {
                    const [r, x] = E.rc(i);
                    const isK = v === 'K' || v === 'k';
                    const cls = ['jxq-pt', v ? 'has-pc' : '', i === sel ? 'is-sel' : '', fromSet.has(i) ? 'is-mov' : '', toSet.has(i) ? 'is-to' : '', lm && (lm.from === i || lm.to === i) ? 'is-last' : '', hint && (hint.from === i || hint.to === i) ? 'is-hint' : '', chk && isK && E.isRed(v) === (s.turn === 'r') ? 'is-check' : ''].filter(Boolean).join(' ');
                    const what = v ? i18n('{piece} {side}', {piece: pieceName(v), side: E.isRed(v) ? i18n('rouge') : i18n('noir', {ctx: 'pièce'})}) : i18n('point libre');
                    return `<button type="button" class="${cls}" data-r="${r}" data-c="${x}" data-i="${i}" style="--x:${x};--y:${r}" aria-label="${esc(i18n('{sq} : {what}', {sq: E.sqName(i), what}))}">${v ? `<span class="jxq-pc ${E.isRed(v) ? 'is-red' : 'is-black'} ${c.glyphs === 'lettres' ? 'is-letter' : ''}">${esc(face(v))}</span>` : toSet.has(i) && c.dots ? '<span class="jfa-dot"></span>' : ''}</button>`;
                }).join('');
                let msg;
                if (over()) msg = s.winner ? `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(sideOf(s.winner))}))} (${esc(i18n(REASON[s.reason] || ''))})` : `🤝 ${esc(s.reason === 'repetition' ? i18n('Partie nulle : la même position trois fois.') : i18n('Partie nulle : 60 coups chacun sans prise.'))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(turn) ? i18n('À {name} de jouer', {name: nameOf(turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(turn)}));
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                const legend = c.glyphs === 'lettres' ? `<p class="muted jf-small jxq-legend">${esc(i18n('G général · M conseiller (mandarin) · É éléphant · C cheval · T char · Ca canon · S soldat'))}</p>` : `<p class="muted jf-small jxq-legend">${esc(i18n('帥將 général · 仕士 conseiller · 相象 éléphant · 傌馬 cheval · 俥車 char · 炮砲 canon · 兵卒 soldat'))}</p>`;
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: p ? '#222' : '#c62828', ai: c.players[p].ai, on: !over() && turn === p, extra: P2().famBadge(api, g.fams?.[p], c.fam)})))}
                  <div class="goose-game-layout jxq"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jxq-board ${sh.paused ? 'jp-hide' : ''}" role="grid" aria-label="${esc(i18n('Le plateau d’échecs chinois'))}"><svg class="jxq-lines" viewBox="0 0 ${E.W} ${E.H}" aria-hidden="true">${lines}${river}</svg>${pts}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${chk ? `<p class="jf-small jpe-news">⚠️ ${esc(i18n('Échec au général !'))}</p>` : ''}
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${g.log.length ? `<ol class="jxq-log" aria-label="${esc(i18n('Les derniers coups'))}">${g.log.slice(-8).map(l => `<li class="is-p${l.p}">${esc(l.t)}</li>`).join('')}</ol>` : ''}
                      ${legend}
                      ${aiLevel ? Pl.records.html('xiangqi', `ia-${aiLevel}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une pièce puis son point d’arrivée (ou glisse-la). Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jxq-board');
                Pl.gridNav(board, api.signal);
                board.addEventListener('click', e => {
                    if (Pl.justDropped(board)) return;
                    const b = e.target.closest('[data-i]'); if (!b || !playable) return;
                    const i = Number(b.dataset.i);
                    if (toSet.has(i)) { step({from: sel, to: i}); return; }
                    if (fromSet.has(i)) { sel = sel === i ? -1 : i; draw(); return; }
                    if (s.b[i] && E.isRed(s.b[i]) === (s.turn === 'r')) api.toast?.(chk ? i18n('Ton général est en échec : il faut le protéger.') : i18n('Cette pièce ne peut pas bouger.'));
                }, {signal: api.signal});
                Pl.boardPointer(board, api.signal, {
                    canPick: cell => playable && fromSet.has(Number(cell.dataset.i)),
                    pick: cell => { sel = Number(cell.dataset.i); board.querySelectorAll('.is-to').forEach(x => x.classList.remove('is-to')); legal.filter(m => m.from === sel).forEach(m => board.querySelector(`[data-i="${m.to}"]`)?.classList.add('is-to')); },
                    drop: cell => { const to = Number(cell.dataset.i); if (legal.some(m => m.from === sel && m.to === to)) step({from: sel, to}); else draw(); },
                });
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
