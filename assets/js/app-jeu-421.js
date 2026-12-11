/* LCNDA — ⚂ 421 (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-421-moteur.js).
 * Trois dés, 21 jetons (ou 11), la charge puis la décharge, 2 à 6 joueurs (des personnes et des ordinateurs facile, moyen, difficile).
 * Chaque joueur peut porter un ancêtre (son prénom ou son portrait). Les dés sont tirés d'une graine gardée : la partie reprend telle quelle.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, Q = () => window.LCNDA_421, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const comboName = cb => ({
        '421': '421', 'Trois as': i18n('Trois as'), 'Deux as et un {n}': i18n('Deux as et un {n}', {n: cb.n}), 'Brelan de {n}': i18n('Brelan de {n}', {n: cb.n}),
        'Suite': i18n('Suite', {ctx: '421'}), 'Nénette': i18n('Nénette'), 'Sans combinaison': i18n('Sans combinaison'),
    }[cb.name] || cb.name);
    const RULES = c => `<p>${i18n('On joue avec <b>3 dés</b> et <b>{n} jetons</b>. Le but : <b>se débarrasser de ses jetons</b>. Celui qui finit avec tous les jetons a perdu.', {n: c.tokens})}</p>
        <table class="jpq-rules"><tbody>
          <tr><th>4-2-1</th><td>${i18n('la meilleure : {n} jetons', {n: 10})}</td></tr>
          <tr><th>1-1-1</th><td>${i18n('trois as : {n} jetons', {n: 7})}</td></tr>
          <tr><th>1-1-6 · 6-6-6</th><td>${i18n('deux as et un six, brelan de six : {n} jetons', {n: 6})}</td></tr>
          <tr><th>1-1-5 · 5-5-5 …</th><td>${i18n('deux as et un autre dé, ou trois dés pareils : la valeur de ce dé (1-1-x passe avant x-x-x)')}</td></tr>
          <tr><th>6-5-4 … 3-2-1</th><td>${i18n('une suite : {n} jetons', {n: 2})}</td></tr>
          <tr><th>${i18n('les autres')}</th><td>${i18n('1 jeton, rangées par leur plus gros dé (6-5-3 bat 6-5-2)')}</td></tr>
          <tr><th>2-2-1</th><td>${i18n('la nénette, la plus petite : celui qui perd avec elle prend 2 jetons de plus')}</td></tr></tbody></table>
        <ul><li>${i18n('<b>La charge</b> : chacun lance une fois les trois dés. Celui qui a la plus petite combinaison prend dans le pot autant de jetons que vaut la meilleure. On recommence jusqu’à ce que le pot soit vide.')}</li>
        <li>${i18n('<b>La décharge</b> : le premier joueur lance jusqu’à 3 fois, en gardant les dés qu’il veut entre deux lancers. Les autres ne peuvent pas lancer plus de fois que lui. La meilleure combinaison donne à la plus petite autant de jetons qu’elle vaut.')}</li>
        <li>${i18n('Celui qui n’a plus de jeton est sorti : il a gagné. Égalité pour la plus petite : les joueurs à égalité relancent une fois. Le perdant d’un tour commence le suivant.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : « Lancer », puis touche les dés à garder (ils passent en bleu) et relance, ou « Je m’arrête ». 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'q421', short: '421', icon: '⚂', label: '⚂ 421', title: '421', eyebrow: '421',
        desc: 'Le jeu de dés des cafés : la charge, la décharge, 421, nénette et jetons. De 2 à 6 joueurs, personnes ou ordinateurs.',
        rulesHint: 'Débarrasse-toi de tes jetons. Les combinaisons sont dans le « ? » de la partie.',
        namePh: 'Ex : Le 421 de la veillée', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 6, def: 3},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({tokens: 21, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, tokens: Number(c.tokens) === 11 ? 11 : 21, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les jetons'))}</span>${h.seg('tokens', [[21, h.esc(i18n('21 jetons (partie complète)'))], [11, h.esc(i18n('11 jetons (partie courte)'))]], c.tokens)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            ${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'tokens') c.tokens = Number(v) === 11 ? 11 : 21; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const round = (prev?.round || 0) + 1, s = Q().create(c.players.length, {tokens: c.tokens, starter: prev?.s?.loser >= 0 ? prev.s.loser : 0});
            const fams = await P2().famPick(c.seed, c.players.length, c.fam);
            return {s, rc: 0, fams, hintsLeft: c.hints, round, ms: 0, finished: false, status: i18n('La charge')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = Q(), L = api.L;
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => p >= 0 && !c.players[p]?.ai;
            const rnd = () => L.rng(`${c.seed}:${g.round}:${g.rc++}`)();
            let busy = false, token = 0, hint = null, lastMsg = '', rolling = false;
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'q421', title: '421', rulesHtml: () => RULES(c),
                canUndo: () => false, hints: () => (c.hints ? g.hintsLeft : null), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || !human(E.current(g.s)) || busy) return false;
                    const k = e.key.toLowerCase();
                    if (k === 'l' || k === 'r') { e.preventDefault(); act('roll'); return true; }
                    if (k === 's') { e.preventDefault(); act('stop'); return true; }
                    if (['1', '2', '3'].includes(k)) { e.preventDefault(); act('keep', Number(k) - 1); return true; }
                    return false;
                },
            });
            function end() {
                sh.settle(); g.finished = true; const l = g.s.loser;
                g.status = i18n('{name} a perdu', {name: nameOf(l)});
                const humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
                if (humans.length === 1) { const res = l === humans[0] ? 'l' : 'w'; if (Pl.records.add('q421', `${c.players.length}j-${c.tokens}`, res, null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function after() {
                hint = null;
                if (over()) end(); else { g.status = g.s.phase === 'charge' ? i18n('La charge') : i18n('La décharge'); api.save(); }
                draw();
            }
            function act(kind, i) {
                if (over() || busy || sh.paused) return;
                const s = g.s, R = s.round;
                if (kind === 'roll') { if (R.thrown >= R.limit) return; sh.settle(); E.roll(s, rnd); rolling = true; after(); rolling = false; return; }
                if (kind === 'stop') { if (!R.thrown) return; sh.settle(); E.stop(s); after(); return; }
                if (kind === 'keep') { if (E.toggleKeep(s, i)) { hint = null; api.save(); draw(); } }
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(E.current(g.s)) || !g.s.round.thrown) return;
                const a = E.aiDecide(E.clone(g.s), 'difficile'); g.hintsLeft--; hint = a; api.save(); draw();
            }
            function maybeAI() {
                const p = E.current(g.s);
                if (over() || sh.paused || busy || p < 0 || human(p)) return;
                busy = true; const my = ++token, level = c.players[p].ai;
                const step = () => {
                    if (my !== token || !host.isConnected) return;
                    if (sh.paused) { busy = false; draw(); return; }
                    const s = g.s; if (E.current(s) !== p || over()) { busy = false; after(); return; }
                    const a = E.aiDecide(s, level, rnd);
                    if (a.roll) E.roll(s, rnd); else if (a.stop) E.stop(s); else { s.round.keep = a.keep; E.roll(s, rnd); }
                    api.save(); draw();
                    if (E.current(g.s) === p && !over()) setTimeout(step, Pl.calm() ? 20 : 650);
                    else { busy = false; setTimeout(() => { if (my === token && host.isConnected) after(); }, Pl.calm() ? 20 : 650); }
                };
                setTimeout(step, Pl.calm() ? 30 : 500);
            }
            const mini = d => `<span class="jpq-mini" aria-label="${esc(d.join('-'))}">${d.slice().sort((a, b) => b - a).map(v => P2().dieSvg(v)).join('')}</span>`;
            function draw() {
                const s = g.s, R = s.round, cur = E.current(s), fam = p => g.fams?.[p], mine = human(cur) && !busy && !sh.paused && !over();
                api.sub([i18n('Partie {n}', {n: g.round}), s.phase === 'charge' ? i18n('La charge') : i18n('La décharge'), api.plural(c.players.length, 'joueur')].join(' · '));
                const dice = R.thrown ? R.dice.map((v, i) => {
                    const keep = R.keep[i], can = mine && R.thrown < R.limit, hk = hint?.keep?.[i];
                    return `<button type="button" class="jpy-die ${keep ? 'is-keep' : ''} ${hint?.keep && hk ? 'is-hint' : ''} ${rolling && !keep && !Pl.calm() ? 'is-rolling' : ''}" data-jpq-die="${i}" aria-pressed="${keep}" aria-label="${esc(i18n('Dé {n} : {v}', {n: i + 1, v}))}${keep ? esc(i18n(' (gardé)')) : ''}" ${can ? '' : 'disabled'}>${P2().dieSvg(v)}<small>${keep ? esc(i18n('gardé')) : ''}</small></button>`;
                }).join('') : [0, 1, 2].map(() => '<span class="jpy-die is-empty" aria-hidden="true"></span>').join('');
                const cb = R.thrown ? E.combo(R.dice) : null;
                const left = R.limit - R.thrown;
                const rows = R.order.map(p => {
                    const h = R.hands[p], on = p === cur, cbx = h ? E.combo(h) : null;
                    return `<tr class="${on ? 'is-on' : ''}"><th><i style="--pc:${esc(c.players[p].color)}"></i>${P2().famBadge(api, fam(p), c.fam, 20)}${esc(nameOf(p))}</th><td>${h ? mini(h) : on && R.thrown ? mini(R.dice) : ''}</td><td>${cbx ? esc(comboName(cbx)) : on ? `<em>${esc(i18n('joue…'))}</em>` : '<span class="muted">…</span>'}</td></tr>`;
                }).join('');
                const ls = s.last;
                let news = '';
                if (ls?.tie) news = i18n('Égalité pour la plus petite main : {list} relancent (la belle).', {list: ls.tie.map(nameOf).join(', ')});
                else if (ls) news = ls.phase === 'charge' ? i18n('{loser} ({lc}) prend {what} dans le pot ({wc} de {winner}).', {loser: nameOf(ls.loser), lc: comboName(E.combo(ls.lc.split('').map(Number))), what: api.plural(ls.n, 'jeton'), wc: comboName(E.combo(ls.wc.split('').map(Number))), winner: nameOf(ls.winner)})
                    : i18n('{winner} ({wc}) donne {what} à {loser} ({lc}).', {winner: nameOf(ls.winner), wc: comboName(E.combo(ls.wc.split('').map(Number))), what: api.plural(ls.n, 'jeton'), loser: nameOf(ls.loser), lc: comboName(E.combo(ls.lc.split('').map(Number)))});
                if (ls && !ls.tie && ls.nenette) news += ' ' + i18n('(dont 2 pour la nénette)');
                let msg;
                if (over()) msg = `🏁 ${esc(i18n('{name} a tous les jetons : il a perdu !', {name: nameOf(s.loser)}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = `${esc(human(cur) ? i18n('À {name} de lancer', {name: nameOf(cur)}) : i18n('À {name} de lancer (l’ordinateur joue…)', {name: nameOf(cur)}))}${R.barrage ? ` — <b>${esc(i18n('la belle'))}</b>` : ''}`;
                const btns = mine ? `<button type="button" class="button" data-jpq-roll ${left > 0 ? '' : 'disabled'}>🎲 ${esc(R.thrown ? i18n('Relancer') : i18n('Lancer'))}</button>${R.thrown ? `<button type="button" class="button secondary" data-jpq-stop>✋ ${esc(i18n('Je m’arrête'))}</button>` : ''}<span class="jpy-left">${esc(R.limit === 1 ? i18n('un seul lancer') : i18n('encore {n} lancer(s)', {n: left}))}</span>` : '';
                const tokens = n => `<span class="jpq-tok" aria-hidden="true">${Array.from({length: Math.min(n, 21)}, () => '<i></i>').join('')}</span>`;
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && cur === i, out: s.out[i], score: s.tokens[i], extra: P2().famBadge(api, fam(i), c.fam)})))}
                  <div class="goose-game-layout jpq"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpq-table ${sh.paused ? 'jp-hide' : ''}">
                      <p class="jpq-phase"><b>${esc(s.phase === 'charge' ? i18n('La charge') : i18n('La décharge'))}</b>${s.phase === 'charge' ? ` · ${esc(i18n('Pot : {what}', {what: api.plural(s.pot, 'jeton')}))} ${tokens(s.pot)}` : R.limit < 3 && R.idx > 0 && !R.barrage ? ` · ${esc(i18n('{n} lancer(s) au plus pour ce tour', {n: R.limit}))}` : ''}</p>
                      <div class="jpy-dice" role="group" aria-label="${esc(i18n('Les dés'))}">${dice}</div>
                      ${cb ? `<p class="jpq-combo"><b>${esc(comboName(cb))}</b> <small>${esc(cb.nenette ? i18n('la plus petite') : api.plural(cb.value, 'jeton'))}</small></p>` : ''}
                      ${hint ? `<p class="jpy-hint">💡 ${esc(hint.stop ? i18n('Arrête-toi là.') : i18n('Garde les dés en vert et relance.'))}</p>` : ''}
                      <div class="jpy-act">${btns}</div>
                      <table class="jpq-round"><caption>${esc(i18n('Ce tour'))}</caption><tbody>${rows}</tbody></table>
                    </div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">🎲 ${esc(news)}</p>` : ''}
                      <ul class="jpq-who">${c.players.map((p, i) => `<li class="${s.out[i] ? 'is-out' : ''}"><i style="--pc:${esc(p.color)}"></i>${esc(nameOf(i))} <b>${s.tokens[i]}</b>${s.out[i] ? ` <small>${esc(i18n('sorti, gagné'))}</small>` : ''}${tokens(s.tokens[i])}</li>`).join('')}</ul>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, le perdant commence.'))}</p>` : ''}
                      ${c.players.filter(p => !p.ai).length === 1 ? Pl.records.html('q421', `${c.players.length}j-${c.tokens}`, i18n('Contre l’ordinateur')) : ''}
                      <p class="muted jf-small">${esc(i18n('Clavier : L lance, 1 2 3 gardent un dé, S s’arrête. H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const q = x => host.querySelector(x), sig = {signal: api.signal};
                q('[data-jpq-roll]')?.addEventListener('click', () => act('roll'), sig);
                q('[data-jpq-stop]')?.addEventListener('click', () => act('stop'), sig);
                host.querySelectorAll('[data-jpq-die]').forEach(b => b.addEventListener('click', () => act('keep', Number(b.dataset.jpqDie)), sig));
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
