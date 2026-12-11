/* LCNDA — ⚅ Dix mille (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-dixmille-moteur.js).
 * Six dés, garder ce qui compte, relancer ou s'arrêter ; 2 à 6 joueurs (des personnes et des ordinateurs facile, moyen, difficile).
 * Chaque joueur peut porter un ancêtre (son prénom ou son portrait). Les dés sont tirés d'une graine gardée : la partie reprend telle quelle.
 * Le style est dans jeux-cartes4.css (.jdm) avec les dés communs (.jpy-die de jeux-plateau.css, .jpq de jeux-plateau2.css).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, D = () => window.LCNDA_DIXMILLE, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P() || !P2()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const nf = n => (window.LCNDA_I18N?.fmtNumber ? window.LCNDA_I18N.fmtNumber(n) : String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' '));
    const RULES = c => `<p>${i18n('On joue avec <b>6 dés</b>. Le but : le premier à <b>{n} points</b> ; on finit le tour pour que chacun ait joué autant de fois, et le plus de points gagne.', {n: nf(c.target)})}</p>
        <table class="jpq-rules"><tbody>
          <tr><th>1</th><td>${i18n('100 points')}</td></tr>
          <tr><th>5</th><td>${i18n('50 points')}</td></tr>
          <tr><th>1-1-1</th><td>${i18n('1 000 points')}</td></tr>
          <tr><th>2-2-2 … 6-6-6</th><td>${i18n('100 × la valeur du dé (trois 4 = 400)')}</td></tr>
          <tr><th>${i18n('4, 5 ou 6 dés pareils')}</th><td>${i18n('le double du brelan pour chaque dé de plus (quatre 3 = 600)')}</td></tr>
          <tr><th>1-2-3-4-5-6</th><td>${i18n('la suite, avec les six dés : 1 500 points')}</td></tr>
          <tr><th>${i18n('trois paires')}</th><td>${i18n('avec les six dés : 1 000 points')}</td></tr></tbody></table>
        <ul><li>${i18n('À ton tour, lance les six dés. Mets de côté au moins un dé qui compte (les dés d’un même lancer seulement se combinent).')}</li>
        <li>${i18n('Puis, au choix : relance les dés qui restent pour faire plus de points, ou arrête-toi et marque les points du tour.')}</li>
        <li>${i18n('Un lancer où rien ne compte : tu perds tous les points du tour. Les six dés ont compté (main pleine) : tu peux relancer les six.')}</li>
        <li>${i18n('Pour entrer dans la partie, il faut marquer au moins {n} points en un tour (réglable).', {n: nf(c.entry)})}</li></ul>
        <p>${i18n('<b>Jouer</b> : « Lancer », touche les dés à mettre de côté (ils passent en bleu), puis « Relancer » ou « Je marque ». 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'dixmille', short: 'Dix mille', icon: '⚅', label: '⚅ Dix mille', title: 'Dix mille', eyebrow: 'Dix mille',
        desc: 'Le jeu de dés où l’on sait s’arrêter : garde les 1, les 5 et les brelans, relance ou marque tes points avant de tout perdre. De 2 à 6 joueurs, personnes ou ordinateurs.',
        rulesHint: 'Le premier à 10 000 points. Ce qui compte est dans le « ? » de la partie.',
        namePh: 'Ex : Le dix mille de la veillée', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 6, def: 3},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({target: 10000, entry: 500, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, target: Number(c.target) === 5000 ? 5000 : 10000, entry: [0, 500, 750].includes(Number(c.entry)) ? Number(c.entry) : 500, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le but'))}</span>${h.seg('target', [[10000, h.esc(i18n('10 000 points'))], [5000, h.esc(i18n('5 000 points (partie courte)'))]], c.target)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Pour entrer'))}</span>${h.seg('entry', [[0, h.esc(i18n('Tout de suite'))], [500, h.esc(i18n('500 points d’un coup'))], [750, h.esc(i18n('750 points d’un coup'))]], c.entry)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            ${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'target') c.target = Number(v) === 5000 ? 5000 : 10000; if (k === 'entry') c.entry = Number(v); if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: p => P().levelSelect(p),
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const round = (prev?.round || 0) + 1, n = c.players.length;
            // la revanche : celui qui a perdu commence
            const starter = prev?.s?.over ? prev.s.scores.indexOf(Math.min(...prev.s.scores)) : 0;
            const s = D().create(n, {target: c.target, entry: c.entry, starter: starter >= 0 && starter < n ? starter : 0});
            const fams = await P2().famPick(c.seed, n, c.fam);
            return {s, rc: 0, fams, hintsLeft: c.hints, round, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = D(), L = api.L;
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => p >= 0 && !c.players[p]?.ai;
            const rnd = () => L.rng(`${c.seed}:${g.round}:${g.rc++}`)();
            let busy = false, token = 0, hint = null, lastMsg = '', rolling = false;
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'dixmille', title: i18n('Dix mille'), rulesHtml: () => RULES(c),
                canUndo: () => false, hints: () => (c.hints ? g.hintsLeft : null), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || !human(E.current(g.s)) || busy) return false;
                    const k = e.key.toLowerCase();
                    if (k === 'l' || k === 'r') { e.preventDefault(); act('roll'); return true; }
                    if (k === 'm' || k === 's') { e.preventDefault(); act('bank'); return true; }
                    if (['1', '2', '3', '4', '5', '6'].includes(k)) { e.preventDefault(); act('keep', Number(k) - 1); return true; }
                    return false;
                },
            });
            function end() {
                sh.settle(); g.finished = true; const w = g.s.winner;
                g.status = i18n('{name} gagne', {name: nameOf(w)});
                const humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
                if (humans.length === 1) { const res = w === humans[0] ? 'w' : 'l'; if (Pl.records.add('dixmille', `${c.players.length}j-${c.target}`, res, null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function after() {
                hint = null;
                if (over()) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); }
                draw();
            }
            function act(kind, i) {
                if (over() || busy || sh.paused) return;
                const s = g.s;
                if (kind === 'roll') { if (!E.canRoll(s)) return; sh.settle(); E.roll(s, rnd); rolling = true; after(); rolling = false; return; }
                if (kind === 'bank') { if (!E.canBank(s)) return; sh.settle(); E.bank(s); after(); return; }
                if (kind === 'keep') { if (E.toggle(s, i)) { api.save(); draw(); } }
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(E.current(g.s)) || !g.s.thrown) return;
                const a = E.aiDecide(E.clone(g.s), 'difficile'); g.hintsLeft--; hint = a; api.save(); draw();
            }
            function maybeAI() {
                const p = E.current(g.s);
                if (over() || sh.paused || busy || p < 0 || human(p)) return;
                busy = true; const my = ++token, level = c.players[p].ai, wait = n => (Pl.calm() ? 20 : n);
                const step = () => {
                    if (my !== token || !host.isConnected) return;
                    if (sh.paused) { busy = false; draw(); return; }
                    const s = g.s; if (E.current(s) !== p || over()) { busy = false; after(); return; }
                    const a = E.aiDecide(s, level, rnd);
                    if (a.roll) { E.roll(s, rnd); api.save(); draw(); }
                    else {
                        // d'abord on montre les dés gardés, puis on relance ou on marque
                        s.sel = a.keep.slice(); api.save(); draw();
                        setTimeout(() => {
                            if (my !== token || !host.isConnected || g.s !== s) return;
                            if (a.then === 'bank') E.bank(s); else E.roll(s, rnd);
                            api.save(); draw(); next();
                        }, wait(550));
                        return;
                    }
                    next();
                };
                const next = () => {
                    if (E.current(g.s) === p && !over()) setTimeout(step, wait(650));
                    else { busy = false; setTimeout(() => { if (my === token && host.isConnected) after(); }, wait(800)); }
                };
                setTimeout(step, wait(500));
            }
            const mini = d => `<span class="jpq-mini" aria-label="${esc(d.join('-'))}">${d.map(v => P2().dieSvg(v)).join('')}</span>`;
            function draw() {
                const s = g.s, cur = E.current(s), fam = p => g.fams?.[p], mine = human(cur) && !busy && !sh.paused && !over();
                api.sub([i18n('Partie {n}', {n: g.round}), i18n('{n} points', {n: nf(s.target)}), api.plural(c.players.length, 'joueur')].join(' · '));
                const hk = hint?.keep;
                const dice = s.thrown ? s.dice.map((v, i) => {
                    const on = !!s.sel[i];
                    return `<button type="button" class="jpy-die ${on ? 'is-keep' : ''} ${hk && hk[i] ? 'is-hint' : ''} ${rolling && !Pl.calm() ? 'is-rolling' : ''}" data-jdm-die="${i}" aria-pressed="${on}" aria-label="${esc(i18n('Dé {n} : {v}', {n: i + 1, v}))}${on ? esc(i18n(' (gardé)')) : ''}" ${mine ? '' : 'disabled'}>${P2().dieSvg(v)}<small>${on ? esc(i18n('gardé')) : ''}</small></button>`;
                }).join('') : Array.from({length: 6}, () => '<span class="jpy-die is-empty" aria-hidden="true"></span>').join('');
                const sp = s.thrown ? E.selPts(s) : 0, any = s.sel.some(Boolean);
                const ls = s.last;
                let news = '';
                if (ls?.bust) news = ls.lost ? i18n('{name} : rien qui compte, les {n} points du tour sont perdus.', {name: nameOf(ls.p), n: nf(ls.lost)}) : i18n('{name} : rien qui compte.', {name: nameOf(ls.p)});
                else if (ls) news = i18n('{name} marque {n} points ({total} en tout).', {name: nameOf(ls.p), n: nf(ls.pts), total: nf(ls.total)}) + (ls.reached ? ' ' + i18n('Dernier tour pour les autres !') : '');
                let msg;
                if (over()) msg = `🏁 ${esc(i18n('{name} gagne avec {n} points !', {name: nameOf(s.winner), n: nf(s.scores[s.winner])}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(cur) ? i18n('À {name} de lancer', {name: nameOf(cur)}) : i18n('À {name} de lancer (l’ordinateur joue…)', {name: nameOf(cur)})) + (s.final >= 0 ? ` — <b>${esc(i18n('dernier tour'))}</b>` : '');
                const entryNote = !s.entered[cur] && s.entry && !over() ? `<p class="jf-small jdm-entry">${esc(i18n('{name} n’est pas encore entré : il faut {n} points en un tour.', {name: nameOf(cur), n: nf(s.entry)}))}</p>` : '';
                const bankLbl = s.thrown ? i18n('Je marque {n}', {n: nf(s.turnPts + sp)}) : i18n('Je marque');
                const btns = mine ? `<button type="button" class="button" data-jdm-roll ${E.canRoll(s) ? '' : 'disabled'}>🎲 ${esc(s.thrown ? i18n('Relancer') : i18n('Lancer'))}</button>${s.thrown ? `<button type="button" class="button secondary" data-jdm-bank ${E.canBank(s) ? '' : 'disabled'}>✋ ${esc(bankLbl)}</button>` : ''}` : '';
                const selNote = s.thrown && !over() ? (any ? (sp ? i18n('Dés gardés : {n} points', {n: nf(sp)}) : i18n('Un des dés choisis ne compte pas.')) : i18n('Touche les dés qui comptent pour les mettre de côté.')) : '';
                const target = s.target;
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && cur === i, out: false, score: s.scores[i], extra: P2().famBadge(api, fam(i), c.fam)})))}
                  <div class="goose-game-layout jpq jdm"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpq-table jdm-table ${sh.paused ? 'jp-hide' : ''}">
                      <p class="jpq-phase"><b>${esc(i18n('Ce tour : {n} points', {n: nf(s.turnPts)}))}</b>${s.kept.length ? ` · ${esc(i18n('de côté'))} ${mini(s.kept)}` : ''}${s.full ? ` · <b>${esc(i18n('main pleine'))}</b>` : ''}</p>
                      <div class="jpy-dice" role="group" aria-label="${esc(i18n('Les dés'))}">${dice}</div>
                      ${selNote ? `<p class="jpq-combo"><small>${esc(selNote)}</small></p>` : ''}
                      ${hint && !hint.roll ? `<p class="jpy-hint">💡 ${esc(hint.then === 'bank' ? i18n('Garde les dés marqués et marque tes points.') : i18n('Garde les dés marqués et relance.'))}</p>` : ''}
                      ${entryNote}
                      <div class="jpy-act">${btns}</div>
                    </div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">🎲 ${esc(news)}</p>` : ''}
                      <ul class="jpq-who jdm-who">${c.players.map((p, i) => `<li class="${!over() && cur === i ? 'is-on' : ''}"><i style="--pc:${esc(p.color)}"></i>${P2().famBadge(api, fam(i), c.fam, 20)}${esc(nameOf(i))} <b>${nf(s.scores[i])}</b>${s.entered[i] ? '' : ` <small>${esc(i18n('pas encore entré'))}</small>`}<span class="jdm-bar" aria-hidden="true"><i style="width:${Math.min(100, Math.round(s.scores[i] / target * 100))}%;--pc:${esc(p.color)}"></i></span></li>`).join('')}</ul>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, le perdant commence.'))}</p>` : ''}
                      ${c.players.filter(p => !p.ai).length === 1 ? Pl.records.html('dixmille', `${c.players.length}j-${c.target}`, i18n('Contre l’ordinateur')) : ''}
                      <p class="muted jf-small">${esc(i18n('Clavier : L lance, 1 à 6 gardent un dé, M marque. H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const q = x => host.querySelector(x), sig = {signal: api.signal};
                q('[data-jdm-roll]')?.addEventListener('click', () => act('roll'), sig);
                q('[data-jdm-bank]')?.addEventListener('click', () => act('bank'), sig);
                host.querySelectorAll('[data-jdm-die]').forEach(b => b.addEventListener('click', () => act('keep', Number(b.dataset.jdmDie)), sig));
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
