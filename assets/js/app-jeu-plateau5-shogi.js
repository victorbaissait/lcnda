/* LCNDA — ☗ Échecs japonais (shogi) (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ;
 * moteur app-jeu-plateau5-shogi-moteur.js). 9 × 9 cases, pièces en pointe tournées vers l'adversaire, promotions, pièces prises reposées
 * (parachutage) avec les interdits classiques. Idéogrammes ou lettres françaises. À deux sur le même écran ou contre l'ordinateur
 * (facile, moyen, difficile : il réfléchit dans un Worker quand c'est possible, comme aux Échecs et aux Échecs chinois).
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const J = () => window.LCNDA_JEUX_FAMILLE, X = () => window.LCNDA_SHOGI, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2, P4 = () => window.LCNDA_JEUX_PLATEAU4;
    if (!J() || !P() || !P4() || !X()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const KANJI = {R: '飛', B: '角', G: '金', S: '銀', N: '桂', L: '香', P: '歩', '+R': '龍', '+B': '馬', '+S': '全', '+N': '圭', '+L': '杏', '+P': 'と'};
    const LETTER = {K: 'R', R: 'T', B: 'F', G: 'O', S: 'A', N: 'C', L: 'L', P: 'P', '+R': 'T+', '+B': 'F+', '+S': 'A+', '+N': 'C+', '+L': 'L+', '+P': 'P+'};
    const NAME = {K: 'roi', R: 'tour', B: 'fou', G: 'général d’or', S: 'général d’argent', N: 'cavalier', L: 'lance', P: SENS('pion', 'pawn'), '+R': 'dragon', '+B': 'cheval-dragon', '+S': 'argent promu', '+N': 'cavalier promu', '+L': 'lance promue', '+P': 'pion promu'};
    const MOTEUR = (() => { const s = document.querySelector('script[src*="app-jeu-plateau5-shogi-moteur.js"]'); return s ? s.src : ''; })();
    let worker = null, wid = 0;
    /** le coup de l'ordinateur, sans figer la page si possible : Promise<coup | null> */
    function think(s, level) {
        const fallback = () => new Promise(res => setTimeout(() => { const r = X().bestMove(s, {level}); res(r.move ? {from: r.move.from, to: r.move.to, promo: !!r.move.promo, drop: r.move.drop || ''} : null); }, 30));
        if (!MOTEUR || typeof Worker !== 'function') return fallback();
        try { if (!worker) worker = new Worker(MOTEUR); } catch (_) { worker = null; return fallback(); }
        const id = ++wid;
        return new Promise(res => {
            const done = e => { if (e.data?.id !== id) return; worker.removeEventListener('message', done); clearTimeout(t); if (e.data.error) fallback().then(res); else res(e.data.move || null); };
            const t = setTimeout(() => { worker.removeEventListener('message', done); try { worker.terminate(); } catch (_) {} worker = null; fallback().then(res); }, 8000);
            worker.addEventListener('message', done);
            worker.postMessage({id, pos: X().toText(s), keys: s.keys, level});
        });
    }
    const RULES = () => `${P4().hist(i18n('Le shogi, cousin japonais des échecs, a pris sa forme actuelle au XVIᵉ siècle ; sa grande idée, reposer les pièces prises pour soi, rend les parties vives jusqu’au bout.'), {fr: 'Shōgi', en: 'Shogi', de: 'Shōgi'})}
        <p>${i18n('Plateau de <b>9 × 9 cases</b>. Les pièces ont la forme d’une pointe tournée vers l’adversaire ; le camp du bas commence. On gagne en mettant le roi adverse <b>échec et mat</b>.')}</p>
        <ul><li>${i18n('<b>Roi</b> (玉 王 · R) : un pas dans tous les sens. <b>Tour</b> (飛 · T) et <b>fou</b> (角 · F) : comme aux échecs.')}</li>
        <li>${i18n('<b>Général d’or</b> (金 · O) : un pas, sauf en diagonale arrière. <b>Général d’argent</b> (銀 · A) : un pas en avant ou en diagonale.')}</li>
        <li>${i18n('<b>Cavalier</b> (桂 · C) : deux cases en avant puis une de côté, en sautant ; seulement vers l’avant. <b>Lance</b> (香 · L) : tout droit en avant. <b>Pion</b> (歩 · P) : un pas en avant, et il prend comme il avance.')}</li>
        <li>${i18n('<b>Promotion</b> : en entrant, en sortant ou en bougeant dans les 3 rangées d’en face, une pièce (sauf le roi et l’or) peut se retourner. Obligée si elle ne pourrait plus bouger. Tour promue = <b>dragon</b> (+ un pas en diagonale), fou promu = <b>cheval-dragon</b> (+ un pas droit), les autres bougent comme l’or.')}</li>
        <li>${i18n('<b>Parachutage</b> : une pièce prise passe dans ta main ; à ton tour, au lieu de bouger, tu peux la <b>poser</b> (non promue) sur une case libre. Interdits : une pièce qui ne pourrait plus bouger, <b>deux pions</b> à toi sur une même colonne, et <b>mater en posant un pion</b>.')}</li>
        <li>${i18n('Règles simplifiées : la même position quatre fois, ou 500 coups en tout : partie nulle.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une pièce puis sa case, ou une pièce de ta main puis une case libre. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'shogi', short: 'Échecs japonais', icon: '☗', label: '☗ Échecs japonais (shogi)', title: 'Échecs japonais', eyebrow: 'ÉCHECS JAPONAIS',
        desc: 'Le shogi : 9 × 9 cases, des pièces qui se promeuvent, et les pièces prises qu’on repose pour soi. Idéogrammes ou lettres françaises. À deux ou contre l’ordinateur.',
        rulesHint: 'Le camp du bas commence. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La partie du parachutage', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({glyphs: 'ideo', hints: 3, dots: true, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, glyphs: c.glyphs === 'lettres' ? 'lettres' : 'ideo', hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, dots: c.dots !== false, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les pièces'))}</span>${h.seg('glyphs', [['ideo', h.esc(i18n('飛 Idéogrammes'))], ['lettres', h.esc(i18n('T Lettres françaises'))]], c.glyphs)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            <div class="jf-checks">${h.toggle('data-jsg-dots', c.dots, i18n('• Montrer les cases où la pièce peut aller'))}</div>${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'glyphs') c.glyphs = v === 'lettres' ? 'lettres' : 'ideo'; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.matches('[data-jsg-dots]')) c.dots = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('☗ En bas (commence)') : i18n('☖ En haut')}</span>${P().levelSelect(p)}`,
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s: X().create(), hist: [], log: [], fams, hintsLeft: c.hints, round: 1, ms: 0, finished: false, last: null, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = X();
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => !c.players[p]?.ai;
            let busy = false, token = 0, hint = null, sel = null, promo = null, lastMsg = '';
            const over = () => !!g.s.over;
            g.log = g.log || [];
            const sh = Pl.shell(host, g, api, {
                game: 'shogi', title: 'Échecs japonais', rulesHtml: RULES,
                canUndo: () => g.hist.length > 0 && [0, 1].some(human), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                menu: () => (over() ? [] : [{icon: '🏳', label: i18n('Abandonner'), danger: true, run: resign}]),
            });
            const face = (t, sd) => (c.glyphs === 'lettres' ? LETTER[t] : t === 'K' ? (sd ? '王' : '玉') : KANJI[t]);
            const pieceName = t => i18n(NAME[t]);
            function end() {
                sh.settle(); g.finished = true;
                const w = g.s.winner;
                g.status = w >= 0 ? i18n('{name} a gagné', {name: nameOf(w)}) : i18n('Partie nulle');
                const ai = [0, 1].find(p => c.players[p]?.ai);
                if (ai != null && [0, 1].some(human)) { const me = 1 - ai, res = w < 0 ? 'd' : w === me ? 'w' : 'l', n = Math.ceil(g.s.ply / 2); if (Pl.records.add('shogi', `ia-${c.players[ai].ai}`, res, res === 'w' && g.s.reason !== 'abandon' ? {v: n, label: i18n('gagné en {n} coups', {n}), low: true} : null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function step(m) {
                sh.settle(); hint = null; promo = null;
                g.hist.push(JSON.stringify({s: g.s, log: g.log})); if (g.hist.length > 400) g.hist.shift();
                const p = g.s.turn, r = E.play(g.s, m); if (!r) { g.hist.pop(); return; }
                g.last = {p, from: r.drop ? -1 : r.from, to: r.to};
                const t = E.type(r.p);
                const txt = r.drop ? `${face(r.drop, p)}*${E.sqName(r.to)}` : `${face(t, p)} ${E.sqName(r.from)}${r.cap ? '×' : '–'}${E.sqName(r.to)}${r.promo ? '+' : (E.zone(E.rc(r.to)[0], p) || E.zone(E.rc(r.from)[0], p)) && !t.startsWith('+') && t !== 'G' && t !== 'K' ? '=' : ''}`;
                g.log = [...g.log, {p, t: txt + (r.check ? ' !' : '')}].slice(-60);
                sel = null;
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length) return; token++; busy = false;
                let x; do { x = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(x.s.turn));
                g.s = x.s; g.log = x.log || []; g.finished = false; g.last = null; hint = null; sel = null; promo = null; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            async function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                busy = true; draw();
                const m = await think(E.clone(g.s), 'moyen'); busy = false;
                if (!m || !host.isConnected) { draw(); return; }
                g.hintsLeft--; hint = m; sel = m.drop ? {drop: m.drop} : {from: m.from}; promo = null; api.save(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; token++; busy = false; g.s.over = true; g.s.winner = 1 - side; g.s.reason = 'abandon'; end(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, level = c.players[g.s.turn].ai;
                setTimeout(async () => {
                    if (my !== token || !host.isConnected) return;
                    const m = await think(E.clone(g.s), level);
                    if (my !== token || !host.isConnected) return;
                    busy = false;
                    if (sh.paused || !m) { draw(); return; }
                    step(m.drop ? {drop: m.drop, to: m.to} : {from: m.from, to: m.to, promo: !!m.promo});
                }, Pl.calm() ? 30 : 250);
            }
            const REASON = {mat: 'échec et mat', pat: 'plus aucun coup possible', abandon: 'abandon'};
            const handHtml = (sd, playable, dropSet) => {
                const items = E.HAND.filter(t => g.s.h[sd][t] > 0);
                return `<div class="jsg-hand ${sd ? 'is-top' : 'is-bottom'}" role="group" aria-label="${esc(i18n('Les pièces en main de {name}', {name: nameOf(sd)}))}">${items.length ? items.map(t => {
                    const n = g.s.h[sd][t], can = playable && g.s.turn === sd && dropSet.has(t), on = sel?.drop === t && g.s.turn === sd;
                    return `<button type="button" class="jsg-inhand${can ? ' is-mov' : ''}${on ? ' is-sel' : ''}${hint?.drop === t && g.s.turn === sd ? ' is-hint' : ''}" data-drop="${t}" data-side="${sd}" ${can ? '' : 'aria-disabled="true"'} aria-label="${esc(i18n('{piece} en main : {n}', {piece: pieceName(t), n}))}"><span class="jsg-pc ${sd ? 'is-top' : ''} ${c.glyphs === 'lettres' ? 'is-letter' : ''}">${esc(face(t, sd))}</span>${n > 1 ? `<b>×${n}</b>` : ''}</button>`;
                }).join('') : `<small class="muted">${esc(i18n('aucune pièce en main'))}</small>`}</div>`;
            };
            function draw() {
                const s = g.s, turn = s.turn, playable = !over() && !busy && !sh.paused && human(turn), legal = playable ? E.legal(s) : [];
                const fromSet = new Set(legal.filter(m => !m.drop).map(m => m.from)), dropSet = new Set(legal.filter(m => m.drop).map(m => m.drop));
                if (sel?.from != null && !fromSet.has(sel.from)) sel = null;
                if (sel?.drop && !dropSet.has(sel.drop)) sel = null;
                const tos = sel ? legal.filter(m => (sel.drop ? m.drop === sel.drop : !m.drop && m.from === sel.from)) : [];
                const toSet = new Set(tos.map(m => m.to)), lm = g.last;
                const chk = !over() && E.inCheck(s);
                api.sub(i18n('{a} contre {b}', {a: nameOf(0), b: nameOf(1)}));
                let cells = '';
                for (let i = 0; i < E.N; i++) {
                    const [r, x] = E.rc(i), v = s.b[i], sd = E.side(v), t = v ? E.type(v) : '';
                    const cls = ['jsg-c', E.zone(r, 0) || E.zone(r, 1) ? 'is-zone' : '', sel?.from === i ? 'is-sel' : '', !sel?.drop && fromSet.has(i) ? 'is-mov' : '', toSet.has(i) ? 'is-to' : '', lm && (lm.from === i || lm.to === i) ? 'is-last' : '', hint && (hint.from === i && !hint.drop || hint.to === i) ? 'is-hint' : '', chk && t === 'K' && sd === turn ? 'is-check' : '', promo && promo.to === i ? 'is-sel' : ''].filter(Boolean).join(' ');
                    const what = v ? i18n('{piece} ({side})', {piece: pieceName(t), side: sd ? i18n('en haut') : i18n('en bas')}) : i18n('case libre');
                    cells += `<button type="button" class="${cls}" data-r="${r}" data-c="${x}" data-i="${i}" aria-label="${esc(i18n('{sq} : {what}', {sq: E.sqName(i), what}))}">${v ? `<span class="jsg-pc ${sd ? 'is-top' : ''} ${t.startsWith('+') ? 'is-pro' : ''} ${c.glyphs === 'lettres' ? 'is-letter' : ''}">${esc(face(t, sd))}</span>` : toSet.has(i) && c.dots ? '<span class="jfa-dot"></span>' : ''}</button>`;
                }
                let msg;
                if (over()) msg = s.winner >= 0 ? `🏆 ${esc(i18n('{name} a gagné', {name: nameOf(s.winner)}))} (${esc(i18n(REASON[s.reason] || ''))})` : `🤝 ${esc(s.reason === 'repetition' ? i18n('Partie nulle : la même position quatre fois.') : i18n('Partie nulle : 500 coups sans fin.'))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(turn) ? i18n('À {name} de jouer', {name: nameOf(turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(turn)}));
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                const legend = c.glyphs === 'lettres' ? i18n('R roi · T tour · F fou · O or · A argent · C cavalier · L lance · P pion · « + » promue') : i18n('玉王 roi · 飛 tour · 角 fou · 金 or · 銀 argent · 桂 cavalier · 香 lance · 歩 pion · promues : 龍 dragon · 馬 cheval-dragon · 全 圭 杏 と comme l’or');
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: nameOf(p), color: p ? '#222' : '#f4f1ea', ai: c.players[p].ai, on: !over() && turn === p, extra: P2().famBadge(api, g.fams?.[p], c.fam)})))}
                  <div class="goose-game-layout jsg"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jsg-box ${sh.paused ? 'jp-hide' : ''}">${handHtml(1, playable, dropSet)}
                    <div class="jsg-board" role="grid" aria-label="${esc(i18n('Le plateau d’échecs japonais'))}">${cells}</div>${handHtml(0, playable, dropSet)}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${chk ? `<p class="jf-small jpe-news">⚠️ ${esc(i18n('Échec au roi !'))}</p>` : ''}
                      ${promo ? `<div class="jsg-promo" role="group" aria-label="${esc(i18n('Promouvoir la pièce ?'))}"><p class="jf-small"><b>${esc(i18n('Promouvoir la pièce ?'))}</b></p><button type="button" class="button small" data-jsg-promo="1">⤴ ${esc(i18n('Promouvoir'))}</button> <button type="button" class="button small secondary" data-jsg-promo="0">${esc(i18n('Ne pas promouvoir'))}</button></div>` : ''}
                      ${sel?.drop && playable ? `<p class="jf-small">${esc(i18n('Touche une case libre pour poser ton {piece}.', {piece: pieceName(sel.drop)}))}</p>` : ''}
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${g.log.length ? `<ol class="jxq-log jsg-log" aria-label="${esc(i18n('Les derniers coups'))}">${g.log.slice(-8).map(l => `<li class="is-p${l.p}">${esc(l.t)}</li>`).join('')}</ol>` : ''}
                      <p class="muted jf-small jsg-legend">${esc(legend)}</p>
                      ${aiLevel ? Pl.records.html('shogi', `ia-${aiLevel}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une pièce puis sa case, ou une pièce de ta main puis une case libre. Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jsg-board');
                Pl.gridNav(board, api.signal);
                const go = to => {
                    const opts = tos.filter(m => m.to === to);
                    if (opts.length > 1) { promo = {from: sel.from, to}; draw(); return; }
                    if (opts.length) step(opts[0].drop ? {drop: opts[0].drop, to} : {from: opts[0].from, to, promo: !!opts[0].promo});
                };
                board.addEventListener('click', e => {
                    if (Pl.justDropped(board)) return;
                    const b = e.target.closest('[data-i]'); if (!b || !playable) return;
                    const i = Number(b.dataset.i); promo = null;
                    if (toSet.has(i)) { go(i); return; }
                    if (fromSet.has(i)) { sel = sel?.from === i ? null : {from: i}; draw(); return; }
                    if (s.b[i] && E.side(s.b[i]) === turn) api.toast?.(chk ? i18n('Ton roi est en échec : il faut le protéger.') : i18n('Cette pièce ne peut pas bouger.'));
                    else if (sel) { sel = null; draw(); }
                }, {signal: api.signal});
                host.querySelectorAll('[data-drop]').forEach(b => b.addEventListener('click', () => {
                    if (!playable || Number(b.dataset.side) !== turn) return;
                    const t = b.dataset.drop; promo = null;
                    if (!dropSet.has(t)) { api.toast?.(i18n('Cette pièce ne peut être posée nulle part.')); return; }
                    sel = sel?.drop === t ? null : {drop: t}; draw();
                }, {signal: api.signal}));
                host.querySelectorAll('[data-jsg-promo]').forEach(b => b.addEventListener('click', () => { if (!promo) return; const p = promo; promo = null; step({from: p.from, to: p.to, promo: b.dataset.jsgPromo === '1'}); }, {signal: api.signal}));
                Pl.boardPointer(board, api.signal, {
                    canPick: cell => playable && fromSet.has(Number(cell.dataset.i)),
                    pick: cell => { sel = {from: Number(cell.dataset.i)}; promo = null; board.querySelectorAll('.is-to').forEach(x => x.classList.remove('is-to')); legal.filter(m => !m.drop && m.from === sel.from).forEach(m => board.querySelector(`[data-i="${m.to}"]`)?.classList.add('is-to')); },
                    drop: cell => { const to = Number(cell.dataset.i), opts = legal.filter(m => !m.drop && m.from === sel?.from && m.to === to); if (opts.length > 1) { promo = {from: sel.from, to}; draw(); } else if (opts.length) step({from: sel.from, to, promo: !!opts[0].promo}); else draw(); },
                });
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
