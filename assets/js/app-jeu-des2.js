/* LCNDA — 🎲 Jeux de dés (groupe « dés et rébus ») : ♦️ Poker d'as, 🐷 Le cochon, ⚀ Zanzibar
 * (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; dés et ancêtres autour de la table app-jeu-plateau2.js ;
 *  moteur app-jeu-des2-moteur.js, testé dans Node). Faits comme le ⚂ 421 et le ⚅ Dix mille : de 2 à 6 joueurs, personnes ou ordinateurs
 *  (facile, moyen, difficile), chacun peut porter un ancêtre (prénom ou portrait). Les dés sont tirés d'une graine gardée : la partie
 *  reprend telle quelle. Rien n'est écrit dans la base. Le style est dans jeux-des-rebus.css (.jdr) avec les dés communs (.jpy-die, .jpq).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, D = () => window.LCNDA_DES2, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P() || !P2()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>`;
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const noHuman = c => (c.players.every(p => p.ai) ? {error: i18n('Il faut au moins une personne pour jouer.')} : null);
    const common = {scope: false, players: {min: 2, max: 6, def: 2}, playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}), playerFields: p => P().levelSelect(p)};
    const onChangeAi = (t, c) => { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); };
    /** les faces du poker d'as : 9, 10, valet, dame, roi, as (les lettres de la langue) */
    const faces = () => i18n('9 10 V D R As').split(' ');
    const cardSvg = v => { const f = faces()[v - 1] || '?'; return `<svg viewBox="0 0 60 60" aria-hidden="true" class="jdr-card ${v >= 3 ? 'is-fig' : ''}"><rect x="3" y="3" width="54" height="54" rx="10"/><text x="30" y="${f.length > 1 ? 39 : 41}" text-anchor="middle" font-size="${f.length > 1 ? 24 : 30}" font-weight="900">${f}</text></svg>`; };

    /**
     * le jeu « tour de table » commun au poker d'as et au zanzibar : chacun lance jusqu'à 3 fois, garde des dés, s'arrête.
     * o = {key, title, E: moteur, faceSvg, comboName(dice), extraPanel(s), news(s), endMsg(s), status(s), records: [clé, variante]}
     */
    function tableMount(host, g, api, o) {
        const {esc} = api, c = g.cfg, Pl = P(), E = o.E, L = api.L;
        const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
        const human = p => p >= 0 && !c.players[p]?.ai;
        const rnd = () => L.rng(`${c.seed}:${g.round}:${g.rc++}`)();
        let busy = false, token = 0, hint = null, lastMsg = '', rolling = false;
        const over = () => !!g.s.over;
        const sh = Pl.shell(host, g, api, {
            game: o.key, title: o.title, rulesHtml: () => o.rules(c),
            canUndo: () => false, hints: () => (c.hints ? g.hintsLeft : null), onHint: giveHint,
            onPause: () => { api.save(); draw(); },
            keys: e => {
                if (sh.paused || over() || !human(E.current(g.s)) || busy) return false;
                const k = e.key.toLowerCase();
                if (k === 'l' || k === 'r') { e.preventDefault(); act('roll'); return true; }
                if (k === 's') { e.preventDefault(); act('stop'); return true; }
                if (/^[1-5]$/.test(k) && Number(k) <= g.s.nd) { e.preventDefault(); act('keep', Number(k) - 1); return true; }
                return false;
            },
        });
        function end() {
            sh.settle(); g.finished = true; const w = g.s.winner;
            g.status = i18n('{name} gagne', {name: nameOf(w)});
            const humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
            if (humans.length === 1 && Pl.records.add(o.key, o.recKey(c), w === humans[0] ? 'w' : 'l', null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !');
            api.save(); api.sidebar();
        }
        function after() { hint = null; if (over()) end(); else { g.status = o.status(g.s); api.save(); } draw(); }
        function act(kind, i) {
            if (over() || busy || sh.paused) return;
            const s = g.s, R = s.round;
            if (kind === 'roll') { if (R.thrown >= R.limit) return; sh.settle(); E.roll(s, rnd); rolling = true; after(); rolling = false; return; }
            if (kind === 'stop') { if (!R.thrown) return; sh.settle(); E.stop(s); after(); return; }
            if (kind === 'keep' && E.toggleKeep(s, i)) { hint = null; api.save(); draw(); }
        }
        function giveHint() {
            if (over() || busy || !(g.hintsLeft > 0) || !human(E.current(g.s)) || !g.s.round.thrown) return;
            hint = E.decide(D().clone(g.s), 'difficile'); g.hintsLeft--; api.save(); draw();
        }
        function maybeAI() {
            const p = E.current(g.s);
            if (over() || sh.paused || busy || p < 0 || human(p)) return;
            busy = true; const my = ++token, level = c.players[p].ai;
            const step = () => {
                if (my !== token || !host.isConnected) return;
                if (sh.paused) { busy = false; draw(); return; }
                const s = g.s; if (E.current(s) !== p || over()) { busy = false; after(); return; }
                const a = E.decide(s, level, rnd);
                if (a.roll) E.roll(s, rnd); else if (a.stop) E.stop(s); else { s.round.keep = a.keep; E.roll(s, rnd); }
                api.save(); draw();
                if (E.current(g.s) === p && !over()) setTimeout(step, Pl.calm() ? 20 : 650);
                else { busy = false; setTimeout(() => { if (my === token && host.isConnected) after(); }, Pl.calm() ? 20 : 650); }
            };
            setTimeout(step, Pl.calm() ? 30 : 500);
        }
        const mini = d => `<span class="jpq-mini" aria-label="${esc(d.map(o.faceTxt).join('-'))}">${d.slice().sort((a, b) => b - a).map(v => o.faceSvg(v)).join('')}</span>`;
        function draw() {
            const s = g.s, R = s.round, cur = E.current(s), fam = p => g.fams?.[p], mine = human(cur) && !busy && !sh.paused && !over();
            api.sub([i18n('Partie {n}', {n: g.round}), o.sub(s), api.plural(c.players.length, 'joueur')].join(' · '));
            const dice = R.thrown ? R.dice.map((v, i) => {
                const keep = R.keep[i], can = mine && R.thrown < R.limit, hk = hint?.keep?.[i];
                return `<button type="button" class="jpy-die ${keep ? 'is-keep' : ''} ${hint?.keep && hk ? 'is-hint' : ''} ${rolling && !keep && !Pl.calm() ? 'is-rolling' : ''}" data-jdr-die="${i}" aria-pressed="${keep}" aria-label="${esc(i18n('Dé {n} : {v}', {n: i + 1, v: o.faceTxt(v)}))}${keep ? esc(i18n(' (gardé)')) : ''}" ${can ? '' : 'disabled'}>${o.faceSvg(v)}<small>${keep ? esc(i18n('gardé')) : ''}</small></button>`;
            }).join('') : Array.from({length: s.nd}, () => '<span class="jpy-die is-empty" aria-hidden="true"></span>').join('');
            const left = R.limit - R.thrown;
            const rows = R.order.map(p => {
                const h = R.hands[p], on = p === cur;
                return `<tr class="${on ? 'is-on' : ''}"><th><i style="--pc:${esc(c.players[p].color)}"></i>${P2().famBadge(api, fam(p), c.fam, 20)}${esc(nameOf(p))}</th><td>${h ? mini(h) : on && R.thrown ? mini(R.dice) : ''}</td><td>${h ? esc(o.comboName(h)) : on ? `<em>${esc(i18n('joue…'))}</em>` : '<span class="muted">…</span>'}</td></tr>`;
            }).join('');
            let msg;
            if (over()) msg = `🏁 ${esc(o.endMsg(s, nameOf))}`;
            else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
            else msg = `${esc(human(cur) ? i18n('À {name} de lancer', {name: nameOf(cur)}) : i18n('À {name} de lancer (l’ordinateur joue…)', {name: nameOf(cur)}))}${R.barrage ? ` — <b>${esc(i18n('la belle'))}</b>` : ''}`;
            const btns = mine ? `<button type="button" class="button" data-jdr-roll ${left > 0 ? '' : 'disabled'}>🎲 ${esc(R.thrown ? i18n('Relancer', {ctx: 'reroll'}) : i18n('Lancer', {ctx: 'roll'}))}</button>${R.thrown ? `<button type="button" class="button secondary" data-jdr-stop>✋ ${esc(i18n('Je m’arrête'))}</button>` : ''}<span class="jpy-left">${esc(R.limit === 1 ? i18n('un seul lancer') : i18n('encore {n} lancer(s)', {n: left}))}</span>` : '';
            const news = o.news(s, nameOf, api);
            host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && cur === i, out: false, score: o.score(s, i), extra: P2().famBadge(api, fam(i), c.fam)})))}
              <div class="goose-game-layout jpq jdr jdr-${o.key}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                <div class="jpq-table jdr-table ${sh.paused ? 'jp-hide' : ''}">
                  <p class="jpq-phase">${o.phase(s, api)}${R.limit < 3 && R.idx > 0 && !R.barrage ? ` · ${esc(i18n('{n} lancer(s) au plus pour ce tour', {n: R.limit}))}` : ''}</p>
                  <div class="jpy-dice" role="group" aria-label="${esc(i18n('Les dés'))}">${dice}</div>
                  ${R.thrown ? `<p class="jpq-combo"><b>${esc(o.comboName(R.dice))}</b> ${o.comboNote(R.dice, api)}</p>` : ''}
                  ${hint && !hint.roll ? `<p class="jpy-hint">💡 ${esc(hint.stop ? i18n('Arrête-toi là.') : i18n('Garde les dés en vert et relance.'))}</p>` : ''}
                  <div class="jpy-act">${btns}</div>
                  <table class="jpq-round"><caption>${esc(i18n('Ce tour'))}</caption><tbody>${rows}</tbody></table>
                </div></div>
                <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                  ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                  ${news ? `<p class="jf-small jpe-news">🎲 ${esc(news)}</p>` : ''}
                  <ul class="jpq-who">${c.players.map((p, i) => `<li class="${!over() && cur === i ? 'is-on' : ''}"><i style="--pc:${esc(p.color)}"></i>${esc(nameOf(i))} ${o.who(s, i, api)}</li>`).join('')}</ul>
                  ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, le perdant commence.'))}</p>` : ''}
                  ${c.players.filter(p => !p.ai).length === 1 ? Pl.records.html(o.key, o.recKey(c), i18n('Contre l’ordinateur')) : ''}
                  <p class="muted jf-small">${esc(o.keysTxt())}</p></aside></div>`;
            sh.bind();
            const q = x => host.querySelector(x), sig = {signal: api.signal};
            q('[data-jdr-roll]')?.addEventListener('click', () => act('roll'), sig);
            q('[data-jdr-stop]')?.addEventListener('click', () => act('stop'), sig);
            host.querySelectorAll('[data-jdr-die]').forEach(b => b.addEventListener('click', () => act('keep', Number(b.dataset.jdrDie)), sig));
            if (!over() && !sh.paused && !busy) maybeAI();
        }
        api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
        draw();
    }

    /* ═════════════════ ♦️ POKER D'AS ═════════════════ */
    const PK_RULES = c => `<p>${i18n('On joue avec <b>5 dés</b> dont les faces sont des cartes : 9, 10, valet (V), dame (D), roi (R) et as. Le but : faire la <b>meilleure main</b> de la manche ; le premier à gagner <b>{n} manches</b> gagne la partie.', {n: c.target})}</p>
        <table class="jpq-rules"><tbody>
          <tr><th>${i18n('Cinq pareils')}</th><td>${i18n('les cinq dés pareils (cinq as, le mieux)')}</td></tr>
          <tr><th>${i18n('Carré', {ctx: 'four-of-a-kind'})}</th><td>${i18n('quatre dés pareils')}</td></tr>
          <tr><th>${i18n('Full')}</th><td>${i18n('trois pareils et deux pareils')}</td></tr>
          <tr><th>${i18n('Grande suite')}</th><td>${i18n('10, V, D, R, As')}</td></tr>
          <tr><th>${i18n('Petite suite')}</th><td>${i18n('9, 10, V, D, R')}</td></tr>
          <tr><th>${i18n('Brelan')}</th><td>${i18n('trois dés pareils')}</td></tr>
          <tr><th>${i18n('Deux paires')}</th><td>${i18n('deux fois deux dés pareils')}</td></tr>
          <tr><th>${i18n('Paire')}</th><td>${i18n('deux dés pareils')}</td></tr></tbody></table>
        <ul><li>${i18n('Chacun son tour lance jusqu’à 3 fois, en gardant les dés qu’il veut entre deux lancers. Le premier fixe le nombre de lancers : les autres ne peuvent pas lancer plus de fois que lui.')}</li>
        <li>${i18n('À main égale, ce sont les cartes qui comptent : une paire d’as bat une paire de rois. Égalité parfaite : les joueurs à égalité relancent une fois (la belle).')}</li></ul>
        <p>${i18n('<b>Jouer</b> : « Lancer », puis touche les dés à garder (ils passent en bleu) et relance, ou « Je m’arrête ». 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        ...common, key: 'pokerdas', short: 'Poker d’as', icon: '♦️', label: '♦️ Poker d’as', title: 'Poker d’as', eyebrow: 'POKER D’AS',
        desc: 'Cinq dés à faces de cartes (9, 10, valet, dame, roi, as), trois lancers pour faire la meilleure main : paire, full, suite, carré… De 2 à 6 joueurs, personnes ou ordinateurs.',
        rulesHint: 'La meilleure main gagne la manche. Les mains sont dans le « ? » de la partie.',
        namePh: 'Ex : Le poker d’as du dimanche', fieldsTitle: 'La partie',
        defaults: () => ({target: 3, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, target: Number(c.target) === 5 ? 5 : 3, hints: cleanHints(c.hints), fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le but'))}</span>${h.seg('target', [[3, h.esc(i18n('3 manches gagnées'))], [5, h.esc(i18n('5 manches gagnées'))]], c.target)}</div>
            ${HINTS(c, h)}${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'target') c.target = Number(v) === 5 ? 5 : 3; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange: onChangeAi,
        async start(c, src, prev) {
            const e = noHuman(c); if (e) return e;
            const n = c.players.length, ps = prev?.s;
            const starter = ps?.over ? ps.wins.indexOf(Math.min(...ps.wins)) : 0;
            const s = D().poker.create(n, {target: c.target, starter: starter >= 0 && starter < n ? starter : 0});
            return {s, rc: 0, fams: await P2().famPick(c.seed, n, c.fam), hintsLeft: c.hints, round: (prev?.round || 0) + 1, ms: 0, finished: false, status: i18n('Manche {n}', {n: 1})};
        },
        mount(host, g, api) {
            const E = D().poker, name = d => i18n(E.rank(d).name), txt = v => faces()[v - 1];
            tableMount(host, g, api, {key: 'pokerdas', title: i18n('Poker d’as'), E, rules: PK_RULES, faceSvg: cardSvg, faceTxt: txt,
                comboName: name, comboNote: () => '', recKey: c => `${c.players.length}j-${c.target}`,
                sub: s => i18n('Manche {n}', {n: s.wins.reduce((a, b) => a + b, 0) + 1}),
                status: s => i18n('Manche {n}', {n: s.wins.reduce((a, b) => a + b, 0) + 1}),
                phase: (s, api) => `<b>${api.esc(i18n('Manche {n}', {n: s.wins.reduce((a, b) => a + b, 0) + 1}))}</b> · ${api.esc(i18n('{n} manches pour gagner', {n: s.target}))}`,
                score: (s, i) => s.wins[i],
                who: (s, i, api) => `<b>${s.wins[i]}</b> <small>${api.esc(api.plural(s.wins[i], 'manche gagnée'))}</small>`,
                news: (s, nameOf) => { const l = s.last; if (!l) return ''; if (l.tie) return i18n('Égalité : {list} relancent (la belle).', {list: l.tie.map(nameOf).join(', ')}); return i18n('{name} gagne la manche ({combo}).', {name: nameOf(l.winner), combo: i18n(E.CATS[l.cat])}); },
                endMsg: (s, nameOf) => i18n('{name} gagne la partie !', {name: nameOf(s.winner)}),
                keysTxt: () => i18n('Clavier : L lance, 1 à 5 gardent un dé, S s’arrête. H un conseil, Échap pause.')});
        },
    });

    /* ═════════════════ ⚀ ZANZIBAR ═════════════════ */
    const ZZ_RULES = c => `<p>${i18n('On joue avec <b>3 dés</b> ; chacun a <b>{n} jetons</b> au départ. Le but : <b>se débarrasser de ses jetons</b> ; le premier qui n’en a plus gagne.', {n: c.tokens})}</p>
        <table class="jpq-rules"><tbody>
          <tr><th>4-5-6</th><td>${i18n('Zanzibar, le meilleur coup : {n} jetons', {n: 4})}</td></tr>
          <tr><th>1-1-1 · 6-6-6 …</th><td>${i18n('trois dés pareils (1-1-1 le plus fort, puis 6-6-6, 5-5-5…) : {n} jetons', {n: 3})}</td></tr>
          <tr><th>1-2-3</th><td>${i18n('{n} jetons', {n: 2})}</td></tr>
          <tr><th>${i18n('les autres')}</th><td>${i18n('on compte les points : as = 100, six = 60, les autres leur valeur ; 1 jeton')}</td></tr></tbody></table>
        <ul><li>${i18n('Chacun son tour lance jusqu’à 3 fois, en gardant les dés qu’il veut. Le premier fixe le nombre de lancers des autres. À coup égal, celui qui a lancé le moins de fois l’emporte.')}</li>
        <li>${i18n('Le meilleur coup du tour donne à celui qui a le moins bon autant de jetons que vaut son coup. Égalité pour le moins bon : les joueurs à égalité relancent une fois (la belle). Le perdant commence le tour suivant.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : « Lancer », puis touche les dés à garder (ils passent en bleu) et relance, ou « Je m’arrête ». 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        ...common, key: 'zanzibar', short: 'Zanzibar', icon: '⚀', label: '⚀ Zanzibar', title: 'Zanzibar', eyebrow: 'ZANZIBAR',
        desc: 'Le jeu de dés des comptoirs : trois dés, trois lancers, 4-5-6, brelans et points ; le meilleur coup donne ses jetons au moins bon. De 2 à 6 joueurs, personnes ou ordinateurs.',
        rulesHint: 'Débarrasse-toi de tes jetons. Les coups sont dans le « ? » de la partie.',
        namePh: 'Ex : Le zanzibar de la veillée', fieldsTitle: 'La partie',
        defaults: () => ({tokens: 10, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, tokens: Number(c.tokens) === 5 ? 5 : 10, hints: cleanHints(c.hints), fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les jetons'))}</span>${h.seg('tokens', [[10, h.esc(i18n('10 jetons chacun'))], [5, h.esc(i18n('5 jetons chacun (partie courte)'))]], c.tokens)}</div>
            ${HINTS(c, h)}${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'tokens') c.tokens = Number(v) === 5 ? 5 : 10; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange: onChangeAi,
        async start(c, src, prev) {
            const e = noHuman(c); if (e) return e;
            const n = c.players.length, ps = prev?.s;
            const starter = ps?.over ? ps.tokens.indexOf(Math.max(...ps.tokens)) : 0;
            const s = D().zanzi.create(n, {tokens: c.tokens, starter: starter >= 0 && starter < n ? starter : 0});
            return {s, rc: 0, fams: await P2().famPick(c.seed, n, c.fam), hintsLeft: c.hints, round: (prev?.round || 0) + 1, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const E = D().zanzi;
            const name = d => { const r = E.rank(d); return r.kind === 'zanzibar' ? i18n('Zanzibar') : r.kind === 'brelan' ? i18n('Brelan de {n}', {n: r.n}) : r.kind === 'suite' ? '1-2-3' : i18n('{n} points', {n: r.n}); };
            const tokens = n => `<span class="jpq-tok" aria-hidden="true">${Array.from({length: Math.min(n, 30)}, () => '<i></i>').join('')}</span>`;
            tableMount(host, g, api, {key: 'zanzibar', title: i18n('Zanzibar'), E, rules: ZZ_RULES, faceSvg: v => P2().dieSvg(v), faceTxt: v => String(v),
                comboName: name, comboNote: (d, api) => `<small>${api.esc(api.plural(E.rank(d).value, 'jeton'))}</small>`, recKey: c => `${c.players.length}j-${c.tokens}`,
                sub: () => i18n('Zanzibar'), status: () => i18n('Partie en cours'),
                phase: (s, api) => `<b>${api.esc(i18n('Tour {n}', {n: s.roundNo}))}</b>`,
                score: (s, i) => s.tokens[i],
                who: (s, i, api) => `<b>${s.tokens[i]}</b> <small>${api.esc(api.plural(s.tokens[i], 'jeton'))}</small>${tokens(s.tokens[i])}`,
                news: (s, nameOf, api) => { const l = s.last; if (!l) return ''; if (l.tie) return i18n('Égalité pour le moins bon coup : {list} relancent (la belle).', {list: l.tie.map(nameOf).join(', ')}); return i18n('{winner} ({wc}) donne {what} à {loser} ({lc}).', {winner: nameOf(l.winner), wc: name(l.wk), what: api.plural(l.n, 'jeton'), loser: nameOf(l.loser), lc: name(l.lk)}); },
                endMsg: (s, nameOf) => i18n('{name} n’a plus de jeton : il gagne !', {name: nameOf(s.winner)}),
                keysTxt: () => i18n('Clavier : L lance, 1 2 3 gardent un dé, S s’arrête. H un conseil, Échap pause.')});
        },
    });

    /* ═════════════════ 🐷 LE COCHON ═════════════════ */
    const PG_RULES = c => `<p>${i18n('Le but : le premier à <b>{n} points</b> gagne.', {n: c.target})}</p>
        <ul><li>${c.dice === 2 ? i18n('À ton tour, lance les <b>deux dés</b> autant de fois que tu oses : leurs points s’ajoutent à ton tour. Un 1 : tu perds les points du tour. Deux 1 : ton score retombe à 0 !') : i18n('À ton tour, lance le dé autant de fois que tu oses : ses points s’ajoutent à ton tour. Un 1 : tu perds tous les points du tour.')}</li>
        <li>${i18n('Arrête-toi quand tu veux : les points du tour s’ajoutent à ton score, et c’est au suivant.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : « Lancer », puis « Relancer » ou « Je marque ». 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        ...common, key: 'cochon', short: 'Le cochon', icon: '🐷', label: '🐷 Le cochon', title: 'Le cochon', eyebrow: 'LE COCHON',
        desc: 'Relance tant que tu oses : les points s’ajoutent, mais un 1 fait tout perdre ! Avec un dé, ou deux (deux 1 et ton score retombe à zéro). De 2 à 6 joueurs, personnes ou ordinateurs.',
        rulesHint: 'Le premier à 100 points. Un 1 fait perdre le tour.',
        namePh: 'Ex : Le cochon du goûter', fieldsTitle: 'La partie',
        defaults: () => ({target: 100, dice: 1, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, target: Number(c.target) === 50 ? 50 : 100, dice: Number(c.dice) === 2 ? 2 : 1, hints: cleanHints(c.hints), fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les dés'))}</span>${h.seg('dice', [[1, h.esc(i18n('Un dé'))], [2, h.esc(i18n('Deux dés (deux 1 : tout le score perdu)'))]], c.dice)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le but'))}</span>${h.seg('target', [[100, h.esc(i18n('100 points'))], [50, h.esc(i18n('50 points (partie courte)'))]], c.target)}</div>
            ${HINTS(c, h)}${P2().famField(c, h, 'joueurs')}`,
        onSeg: (k, v, c) => { if (k === 'target') c.target = Number(v) === 50 ? 50 : 100; if (k === 'dice') c.dice = Number(v) === 2 ? 2 : 1; if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange: onChangeAi,
        async start(c, src, prev) {
            const e = noHuman(c); if (e) return e;
            const n = c.players.length, ps = prev?.s;
            const starter = ps?.over ? ps.scores.indexOf(Math.min(...ps.scores)) : 0;
            const s = D().cochon.create(n, {target: c.target, dice: c.dice, starter: starter >= 0 && starter < n ? starter : 0});
            return {s, rc: 0, fams: await P2().famPick(c.seed, n, c.fam), hintsLeft: c.hints, round: (prev?.round || 0) + 1, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = D().cochon, L = api.L;
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => p >= 0 && !c.players[p]?.ai;
            const rnd = () => L.rng(`${c.seed}:${g.round}:${g.rc++}`)();
            let busy = false, token = 0, hint = null, lastMsg = '', rolling = false;
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'cochon', title: i18n('Le cochon'), rulesHtml: () => PG_RULES(c),
                canUndo: () => false, hints: () => (c.hints ? g.hintsLeft : null), onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over() || !human(E.current(g.s)) || busy) return false;
                    const k = e.key.toLowerCase();
                    if (k === 'l' || k === 'r') { e.preventDefault(); act('roll'); return true; }
                    if (k === 'm' || k === 's') { e.preventDefault(); act('hold'); return true; }
                    return false;
                },
            });
            function end() {
                sh.settle(); g.finished = true; const w = g.s.winner;
                g.status = i18n('{name} gagne', {name: nameOf(w)});
                const humans = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
                if (humans.length === 1 && Pl.records.add('cochon', `${c.players.length}j-${c.dice}d-${c.target}`, w === humans[0] ? 'w' : 'l', null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !');
                api.save(); api.sidebar();
            }
            function after() { hint = null; if (over()) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(g.s.turn)}); api.save(); } draw(); }
            function act(kind) {
                if (over() || busy || sh.paused) return;
                if (kind === 'roll') { sh.settle(); E.roll(g.s, rnd); rolling = true; after(); rolling = false; return; }
                if (kind === 'hold' && E.canHold(g.s)) { sh.settle(); E.hold(g.s); after(); }
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(E.current(g.s)) || !g.s.rolls) return;
                hint = E.decide(D().clone(g.s), 'difficile'); g.hintsLeft--; api.save(); draw();
            }
            function maybeAI() {
                const p = E.current(g.s);
                if (over() || sh.paused || busy || p < 0 || human(p)) return;
                busy = true; const my = ++token, level = c.players[p].ai, wait = n => (Pl.calm() ? 20 : n);
                const step = () => {
                    if (my !== token || !host.isConnected) return;
                    if (sh.paused) { busy = false; draw(); return; }
                    const s = g.s; if (E.current(s) !== p || over()) { busy = false; after(); return; }
                    if (E.decide(s, level, rnd) === 'hold') E.hold(s); else E.roll(s, rnd);
                    api.save(); draw();
                    if (E.current(g.s) === p && !over()) setTimeout(step, wait(600));
                    else { busy = false; setTimeout(() => { if (my === token && host.isConnected) after(); }, wait(900)); }
                };
                setTimeout(step, wait(500));
            }
            function draw() {
                const s = g.s, cur = E.current(s), fam = p => g.fams?.[p], mine = human(cur) && !busy && !sh.paused && !over();
                api.sub([i18n('Partie {n}', {n: g.round}), i18n('{n} points', {n: s.target}), s.nd === 2 ? i18n('Deux dés') : i18n('Un dé')].join(' · '));
                const showDice = s.rolls > 0 ? s.dice : [];
                const dice = showDice.length ? showDice.map((v, i) => `<span class="jpy-die ${v === 1 ? 'is-one' : ''} ${rolling && !Pl.calm() ? 'is-rolling' : ''}" role="img" aria-label="${esc(i18n('Dé {n} : {v}', {n: i + 1, v}))}">${P2().dieSvg(v)}<small></small></span>`).join('')
                    : Array.from({length: s.nd}, () => '<span class="jpy-die is-empty" aria-hidden="true"></span>').join('');
                const l = s.last;
                let news = '';
                if (l?.bust === 'tout') news = i18n('{name} fait deux 1 : son score retombe à 0 !', {name: nameOf(l.p)});
                else if (l?.bust) news = l.lost ? i18n('{name} fait un 1 : les {n} points du tour sont perdus.', {name: nameOf(l.p), n: l.lost}) : i18n('{name} fait un 1 : rien pour ce tour.', {name: nameOf(l.p)});
                else if (l) news = i18n('{name} marque {n} points ({total} en tout).', {name: nameOf(l.p), n: l.pts, total: l.total});
                let msg;
                if (over()) msg = `🏁 ${esc(i18n('{name} gagne avec {n} points !', {name: nameOf(s.winner), n: s.scores[s.winner]}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(cur) ? i18n('À {name} de lancer', {name: nameOf(cur)}) : i18n('À {name} de lancer (l’ordinateur joue…)', {name: nameOf(cur)}));
                const btns = mine ? `<button type="button" class="button" data-jdr-roll>🎲 ${esc(s.rolls ? i18n('Relancer', {ctx: 'reroll'}) : i18n('Lancer', {ctx: 'roll'}))}</button>${s.rolls ? `<button type="button" class="button secondary" data-jdr-hold ${E.canHold(s) ? '' : 'disabled'}>✋ ${esc(i18n('Je marque {n}', {n: s.T}))}</button>` : ''}` : '';
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && cur === i, out: false, score: s.scores[i], extra: P2().famBadge(api, fam(i), c.fam)})))}
                  <div class="goose-game-layout jpq jdr jdr-cochon"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpq-table jdr-table ${sh.paused ? 'jp-hide' : ''}">
                      <p class="jpq-phase"><b>${esc(i18n('Ce tour : {n} points', {n: s.T}))}</b>${s.rolls ? ` · ${esc(api.plural(s.rolls, 'lancer'))}` : ''}</p>
                      <div class="jpy-dice" role="group" aria-label="${esc(i18n('Les dés'))}">${dice}</div>
                      ${hint ? `<p class="jpy-hint">💡 ${esc(hint === 'hold' ? i18n('Arrête-toi et marque tes points.') : i18n('Tu peux relancer.'))}</p>` : ''}
                      <div class="jpy-act">${btns}</div>
                    </div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">🐷 ${esc(news)}</p>` : ''}
                      <ul class="jpq-who jdr-who">${c.players.map((p, i) => `<li class="${!over() && cur === i ? 'is-on' : ''}"><i style="--pc:${esc(p.color)}"></i>${P2().famBadge(api, fam(i), c.fam, 20)}${esc(nameOf(i))} <b>${s.scores[i]}</b><span class="jdr-bar" aria-hidden="true"><i style="width:${Math.min(100, Math.round(s.scores[i] / s.target * 100))}%;--pc:${esc(p.color)}"></i></span></li>`).join('')}</ul>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche, le perdant commence.'))}</p>` : ''}
                      ${c.players.filter(p => !p.ai).length === 1 ? Pl.records.html('cochon', `${c.players.length}j-${c.dice}d-${c.target}`, i18n('Contre l’ordinateur')) : ''}
                      <p class="muted jf-small">${esc(i18n('Clavier : L lance, M marque. H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const q = x => host.querySelector(x), sig = {signal: api.signal};
                q('[data-jdr-roll]')?.addEventListener('click', () => act('roll'), sig);
                q('[data-jdr-hold]')?.addEventListener('click', () => act('hold'), sig);
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
