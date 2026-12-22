/* LCNDA — 🎲 Les dés menteurs, 📦 Ferme la boîte et ⚪ Le jacquet (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ;
 * dés et ancêtres autour de la table app-jeu-plateau2.js ; aides de la préparation app-jeu-reflexes.js : LCNDA_JRX_UI).
 * Moteurs : app-jeu-des3-moteur.js (dés menteurs, ferme la boîte) et app-jeu-jacquet-moteur.js (le jacquet, sur le moteur du backgammon) ;
 * le jacquet se joue sur l'écran du 🟤 Backgammon (LCNDA_BACKGAMMON_UI.mount), avec ses règles à lui.
 * Personnes ou ordinateurs (facile, moyen, difficile) ; un écran de passage cache les gobelets entre deux personnes. Rien n'est écrit dans la base.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, D = () => window.LCNDA_DES3, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2, X = () => window.LCNDA_JRX_UI;
    if (!J() || !P() || !P2() || !D() || !X()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>`;
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const noHuman = c => (c.players.every(p => p.ai) ? {error: i18n('Il faut au moins une personne pour jouer.')} : null);
    const onChangeAi = (t, c) => { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); };
    const wait = n => (P().calm() ? 30 : n);

    /* ═════════════════ 🎲 LES DÉS MENTEURS ═════════════════ */
    const M_RULES = c => `<p>${i18n('Chacun a <b>{n} dés</b> cachés sous son gobelet : lui seul les voit. À ton tour, annonce combien de dés de toute la table montrent une valeur, par exemple « au moins quatre 5 ».', {n: c.dice})}</p>
        <ul><li>${i18n('Chaque annonce doit être plus haute que la dernière : <b>plus de dés</b> (n’importe quelle valeur), ou <b>autant de dés d’une valeur plus forte</b>.')}</li>
        <li>${i18n('Si tu n’y crois pas, crie <b>« Menteur ! »</b> : on soulève tous les gobelets. Si l’annonce était vraie, tu perds un dé ; sinon, c’est celui qui l’a faite.')}</li>
        ${c.wild ? `<li>${i18n('Les <b>1 sont des jokers</b> : ils comptent pour toutes les valeurs. On annonce donc seulement des 2 à 6.')}</li>` : ''}
        <li>${i18n('Celui qui a perdu un dé commence la manche suivante. Sans dé, on est éliminé ; le dernier qui a encore des dés gagne.')}</li></ul>
        <p>${i18n('Entre deux personnes, un écran de passage cache les dés : chacun ne regarde que les siens.')}</p>`;
    J().register({
        key: 'menteurs', short: 'Les dés menteurs', icon: '🎲', label: '🎲 Les dés menteurs', title: 'Les dés menteurs', eyebrow: 'LES DÉS MENTEURS',
        desc: 'Chacun cache ses dés sous un gobelet et annonce ce qu’il y a sur la table ; on surenchérit ou on crie « Menteur ! ». De 2 à 6 joueurs, personnes ou ordinateurs.',
        rulesHint: 'Le dernier qui a encore des dés gagne. Les règles sont dans le « ? » de la partie.', namePh: 'Ex : Les menteurs de la veillée', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 6, def: 3}, playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}), playerFields: p => P().levelSelect(p),
        defaults: () => ({dice: 5, wild: true, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, dice: [3, 5].includes(Number(c.dice)) ? Number(c.dice) : 5, wild: c.wild !== false && c.wild !== 0, hints: cleanHints(c.hints), fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `${X().radios('wild', 'Les 1', [[1, 'Les 1 sont des jokers', '✓ la règle la plus jouée · ✗ un peu plus à compter'], [0, 'Les 1 sont des dés comme les autres', '✓ plus simple · ✗ moins de surprises']], c.wild ? 1 : 0, h.esc)}
            ${HINTS(c, h)}${P2().famField(c, h, 'joueurs')}
            ${X().adv(X().radios('dice', 'Les dés de chacun', [[5, '5 dés chacun', '✓ la partie habituelle · ✗ plus longue'], [3, '3 dés chacun', '✓ partie courte · ✗ plus de hasard']], c.dice, h.esc), h)}`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange: (t, c) => { if (X().onPick(t, c)) { if (t.name === 'jrx-wild') c.wild = t.value === '1'; return; } onChangeAi(t, c); },
        async start(c, src, prev) {
            const e = noHuman(c); if (e) return e;
            const n = c.players.length, ps = prev?.s, starter = ps?.over ? (ps.winner + 1) % n : 0;
            const s = D().menteurs.create(n, {dice: c.dice, wild: c.wild, starter});
            D().menteurs.roll(s, window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:m0`));
            const humans = c.players.filter(p => !p.ai).length;
            return {s, rc: 1, fams: await P2().famPick(c.seed, n, c.fam), hintsLeft: c.hints, round: (prev?.round || 0) + 1, viewer: humans > 1 ? -1 : c.players.findIndex(p => !p.ai), ms: 0, finished: false, status: i18n('Manche {n}', {n: 1})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = D().menteurs, L = api.L, n = c.players.length;
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => p >= 0 && !c.players[p]?.ai, humans = c.players.filter(p => !p.ai).length;
            const rnd = () => L.rng(`${c.seed}:m${g.rc++}`)();
            let busy = false, token = 0, hint = null, lastMsg = '', pick = null;
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {game: 'menteurs', title: i18n('Les dés menteurs'), rulesHtml: () => M_RULES(c), canUndo: () => false,
                hints: () => (c.hints ? g.hintsLeft : null), onHint: giveHint, onPause: () => { api.save(); draw(); },
                keys: e => { const k = e.key.toLowerCase(); if (!mine()) return false; if (k === 'm') { e.preventDefault(); call(); return true; } if (k === 'enter' && e.target === document.body) { e.preventDefault(); bid(); return true; } return false; }});
            const mine = () => !over() && !busy && !sh.paused && g.s.phase === 'bid' && human(g.s.turn) && g.viewer === g.s.turn;
            /** l'annonce proposée : la plus petite permise pour la valeur choisie */
            const minQ = v => { const b = g.s.bid; if (!b) return 1; return v > b.v ? b.q : b.q + 1; };
            function defaultPick() { const s = g.s, lo = M.minFace(s); let v = s.bid ? s.bid.v : lo; if (v < lo) v = lo; pick = {v, q: minQ(v)}; if (pick.q > M.totalDice(s)) { pick = null; } }
            function end() {
                sh.settle(); g.finished = true; const w = g.s.winner; g.status = i18n('{name} gagne', {name: nameOf(w)});
                const hs = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
                if (hs.length === 1 && X().recAdd('menteurs', `${n}j-${c.dice}-${c.wild ? 'j' : 's'}`, w === hs[0] ? 'w' : 'l', null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !');
                api.save(); api.sidebar();
            }
            function after() {
                hint = null; pick = null;
                const s = g.s;
                if (over()) end();
                else { g.status = i18n('Manche {n}', {n: s.roundNo}); if (s.phase === 'bid' && humans > 1 && g.viewer !== s.turn) g.viewer = -1; api.save(); }
                draw();
            }
            function bid() { if (!mine() || !pick) return; if (!M.bid(g.s, pick.q, pick.v)) return api.toast?.(i18n('Il faut annoncer plus haut que la dernière annonce.')); sh.settle(); after(); }
            function call() { if (!mine() || !g.s.bid) return; sh.settle(); M.call(g.s); after(); }
            function nextRound() { if (over() || g.s.phase !== 'reveal') return; M.roll(g.s, rnd); if (humans > 1) g.viewer = -1; after(); }
            function giveHint() { if (!mine() || !(g.hintsLeft > 0)) return; hint = M.decide(D().clone(g.s), 'difficile', () => 0.99); g.hintsLeft--; if (!hint.call) pick = {q: hint.q, v: hint.v}; api.save(); draw(); }
            function maybeAI() {
                const s = g.s; if (over() || sh.paused || busy) return;
                if (s.phase === 'reveal') { if (!c.players.some((p, i) => !p.ai && s.count[i] > 0) && !over()) { busy = true; const my = ++token; setTimeout(() => { busy = false; if (my === token && host.isConnected) nextRound(); }, wait(1800)); } return; }
                if (human(s.turn)) return;
                busy = true; const my = ++token, lv = c.players[s.turn].ai;
                setTimeout(() => { if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; } M.ai(g.s, lv, rnd); after(); }, wait(900));
            }
            const die = (v, cls = '') => `<span class="jpy-die jrx-die ${cls}" role="img" aria-label="${esc(String(v))}">${P2().dieSvg(v)}</span>`;
            function draw() {
                const s = g.s, R = s.reveal, fam = p => g.fams?.[p];
                if (s.phase === 'bid' && !pick && mine()) defaultPick();
                api.sub([i18n('Manche {n}', {n: s.roundNo}), i18n('{n} dé(s) sur la table', {n: M.totalDice(s)}), s.wild ? i18n('les 1 sont des jokers') : ''].filter(Boolean).join(' · '));
                // l'écran de passage : entre deux personnes, on cache les dés
                if (!over() && !sh.paused && s.phase === 'bid' && humans > 1 && human(s.turn) && g.viewer !== s.turn) {
                    host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: s.turn === i, out: !s.count[i], score: s.count[i]})))}<div class="jfn-veil jp-veil"><p class="jf-big">🙈 ${esc(i18n('{name}, à toi : que les autres détournent les yeux.', {name: nameOf(s.turn)}))}</p><button type="button" class="button" data-jrx-lift>${esc(i18n('Je suis {name} : voir mes dés', {name: nameOf(s.turn)}))}</button></div>`;
                    sh.bind(); host.querySelector('[data-jrx-lift]').addEventListener('click', () => { g.viewer = s.turn; api.save(); draw(); }, {signal: api.signal}); host.querySelector('[data-jrx-lift]').focus();
                    return;
                }
                const showAll = s.phase === 'reveal' || over(), v0 = R?.bid?.v;
                const counts = v => (x => x === v || (s.wild && x === 1 && v !== 1));
                const cups = c.players.map((p, i) => {
                    if (!s.count[i] && !(R && R.loser === i && R.out)) return `<li class="jrx-cup is-out"><span class="jrx-cn"><i style="--pc:${esc(p.color)}"></i>${P2().famBadge(api, fam(i), c.fam, 20)}${esc(nameOf(i))}</span><small>${esc(i18n('éliminé'))}</small></li>`;
                    const see = showAll || i === g.viewer;
                    const dice = see ? (showAll ? R?.cups?.[i] || s.cups[i] : s.cups[i]).map(d => die(d, showAll && v0 && counts(v0)(d) ? 'is-hit' : '')).join('') : `<span class="jrx-hid" aria-label="${esc(i18n('{n} dé(s) caché(s)', {n: s.count[i]}))}">${'<i></i>'.repeat(s.count[i])}</span>`;
                    return `<li class="jrx-cup ${s.turn === i && s.phase === 'bid' && !over() ? 'is-on' : ''} ${R && R.loser === i ? 'is-loser' : ''}"><span class="jrx-cn"><i style="--pc:${esc(p.color)}"></i>${P2().famBadge(api, fam(i), c.fam, 20)}${esc(nameOf(i))}${p.ai ? ' 🤖' : ''}</span><span class="jrx-dice">${dice}</span></li>`;
                }).join('');
                const hist = s.history.map(h => `<li><b>${esc(nameOf(h.p))}</b> : ${esc(i18n('au moins {q} × {v}', {q: h.q, v: h.v}))}</li>`).join('');
                let ctrl = '';
                if (mine()) {
                    const lo = M.minFace(s);
                    const faces = [...Array(7 - lo).keys()].map(k => k + lo).map(v => `<button type="button" class="jrx-face ${pick?.v === v ? 'is-active' : ''}" data-v="${v}" aria-pressed="${pick?.v === v}" aria-label="${esc(i18n('Valeur {v}', {v}))}" ${minQ(v) > M.totalDice(s) ? 'disabled' : ''}>${P2().dieSvg(v)}</button>`).join('');
                    ctrl = `<div class="jrx-bid" role="group" aria-label="${esc(i18n('Ton annonce'))}"><span class="jrx-rlab">${esc(i18n('Ton annonce : au moins…'))}</span>
                        <div class="jrx-q"><button type="button" class="jrx-b" data-q="-1" aria-label="${esc(i18n('Un dé de moins'))}" ${!pick || pick.q <= minQ(pick.v) ? 'disabled' : ''}>−</button><b aria-live="polite">${pick ? pick.q : '–'}</b><button type="button" class="jrx-b" data-q="1" aria-label="${esc(i18n('Un dé de plus'))}" ${!pick || pick.q >= M.totalDice(s) ? 'disabled' : ''}>＋</button><span>×</span></div>
                        <div class="jrx-faces">${faces}</div>
                        <div class="jrx-acts"><button type="button" class="button" data-jrx-bid ${pick && M.canBid(s, pick.q, pick.v) ? '' : 'disabled'}>📣 ${esc(i18n('Annoncer'))}</button>${s.bid ? `<button type="button" class="button secondary ${hint?.call ? 'is-hint' : ''}" data-jrx-call>🤥 ${esc(i18n('Menteur !'))}</button>` : ''}</div></div>`;
                }
                let msg;
                if (over()) msg = `🏁 ${esc(i18n('{name} gagne : c’est le dernier à avoir des dés !', {name: nameOf(s.winner)}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else if (s.phase === 'reveal') msg = esc(R.truth ? i18n('{caller} crie « Menteur ! », mais il y a bien {n} dé(s) : {caller} perd un dé.', {caller: nameOf(R.caller), n: R.actual}) : i18n('{caller} crie « Menteur ! » : il n’y a que {n} dé(s). {bidder} perd un dé.', {caller: nameOf(R.caller), bidder: nameOf(R.bidder), n: R.actual}));
                else msg = esc(human(s.turn) ? (s.bid ? i18n('À {name} : surenchéris ou crie « Menteur ! ».', {name: nameOf(s.turn)}) : i18n('À {name} d’ouvrir les annonces.', {name: nameOf(s.turn)})) : i18n('{name} réfléchit…', {name: nameOf(s.turn)}));
                const last = s.bid ? `<p class="jrx-last">📣 ${esc(i18n('Dernière annonce : {name}, au moins {q} × {v}', {name: nameOf(s.bidder), q: s.bid.q, v: s.bid.v}))} <span class="jpq-mini">${P2().dieSvg(s.bid.v)}</span></p>` : '';
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && s.turn === i, out: !s.count[i], score: s.count[i], extra: P2().famBadge(api, fam(i), c.fam)})))}
                  <div class="goose-game-layout jpq jrx-ment"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpq-table jrx-table ${sh.paused ? 'jp-hide' : ''}">${last}<ul class="jrx-cups">${cups}</ul>${ctrl}
                      ${hint && !hint.call ? `<p class="jpy-hint">💡 ${esc(i18n('Annonce au moins {q} × {v}.', {q: hint.q, v: hint.v}))}</p>` : hint?.call ? `<p class="jpy-hint">💡 ${esc(i18n('Crie « Menteur ! » : l’annonce est sans doute fausse.'))}</p>` : ''}
                      ${s.phase === 'reveal' && !over() ? `<div class="jpy-act"><button type="button" class="button" data-jrx-next>▶ ${esc(i18n('Manche suivante'))}</button></div>` : ''}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${hist ? `<ol class="jrx-hist" aria-label="${esc(i18n('Les annonces de la manche'))}">${hist}</ol>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche.'))}</p>` : ''}
                      ${humans === 1 ? Pl.records.html('menteurs', `${n}j-${c.dice}-${c.wild ? 'j' : 's'}`, i18n('Contre l’ordinateur')) : ''}
                      <p class="muted jf-small">${esc(i18n('Clavier : Tab jusqu’aux valeurs, Entrée pour annoncer, M pour « Menteur ! ». H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, q = x => host.querySelector(x);
                host.querySelectorAll('.jrx-face').forEach(b => b.addEventListener('click', () => { const v = Number(b.dataset.v); pick = {v, q: Math.max(minQ(v), Math.min(pick?.q || 1, M.totalDice(g.s)))}; if (!M.canBid(g.s, pick.q, v)) pick.q = minQ(v); draw(); host.querySelector(`.jrx-face[data-v="${v}"]`)?.focus(); }, sig));
                host.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => { if (!pick) return; pick.q = Math.max(minQ(pick.v), Math.min(M.totalDice(g.s), pick.q + Number(b.dataset.q))); draw(); host.querySelector(`[data-q="${b.dataset.q}"]`)?.focus(); }, sig));
                q('[data-jrx-bid]')?.addEventListener('click', bid, sig);
                q('[data-jrx-call]')?.addEventListener('click', call, sig);
                q('[data-jrx-next]')?.addEventListener('click', nextRound, sig);
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ 📦 FERME LA BOÎTE ═════════════════ */
    const B_RULES = c => `<p>${i18n('Les volets numérotés de 1 à {n} sont ouverts. Lance les deux dés, puis <b>abaisse des volets dont la somme fait le lancer</b> (pour un 8 : le 8, ou 5 et 3, ou 6, 1 et… tant que ça fait 8).', {n: c.top})}</p>
        <ul><li>${i18n('Continue tant que tu peux. Quand plus aucun choix ne fait le lancer, ton tour s’arrête : tu marques la somme des volets restés ouverts.')}</li>
        ${c.oneDie ? `<li>${i18n('Quand il ne reste que des volets de 6 ou moins, tu peux lancer un seul dé.')}</li>` : ''}
        <li>${i18n('Tout abaisser, c’est « fermer la boîte » : 0 point !')} ${c.rounds > 1 ? i18n('Après {n} manches, le plus petit total gagne.', {n: c.rounds}) : i18n('Le plus petit total gagne.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche les volets à abaisser puis « Abaisser ». Clavier : L lance, 1 à 9 choisissent un volet (0 pour le 10, - pour le 11, = pour le 12), Entrée abaisse. H un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'boite', short: 'Ferme la boîte', icon: '📦', label: '📦 Ferme la boîte', title: 'Ferme la boîte', eyebrow: 'FERME LA BOÎTE',
        desc: 'Lance les dés et abaisse les volets dont la somme fait le lancer ; le moins de points restants gagne. Bon pour le calcul des enfants. De 1 à 4 joueurs.',
        rulesHint: 'Moins il reste de volets ouverts, mieux c’est. Tout fermer : 0 point.', namePh: 'Ex : La boîte du goûter', fieldsTitle: 'La partie',
        scope: false, players: {min: 1, max: 4, def: 2}, playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}), playerFields: p => P().levelSelect(p),
        defaults: () => ({top: 9, rounds: 1, oneDie: true, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, top: Number(c.top) === 12 ? 12 : 9, rounds: [1, 3, 5].includes(Number(c.rounds)) ? Number(c.rounds) : 1, oneDie: c.oneDie !== false, hints: cleanHints(c.hints), fam: P2().famClean(c.fam)}; },
        fieldsHtml: (c, h) => `${X().radios('top', 'Les volets', [[9, 'De 1 à 9', '✓ la boîte classique · ✗ —'], [12, 'De 1 à 12', '✓ plus long, plus de calcul · ✗ plus dur à fermer']], c.top, h.esc)}
            ${X().radios('rounds', 'Les manches', [[1, 'Une manche', '✓ rapide · ✗ beaucoup de hasard'], [3, 'Trois manches', '✓ plus juste · ✗ plus long'], [5, 'Cinq manches', '✓ le plus juste · ✗ le plus long']], c.rounds, h.esc)}
            ${HINTS(c, h)}${P2().famField(c, h, 'joueurs')}
            ${X().adv(`<div class="jf-checks">${X().tog('oneDie', c.oneDie, '🎲 Un seul dé permis quand il ne reste que des volets de 6 ou moins', h)}</div>`, h)}`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange: (t, c) => { if (X().onPick(t, c)) return; onChangeAi(t, c); },
        async start(c, src, prev) {
            const e = noHuman(c); if (e) return e;
            const n = c.players.length, ps = prev?.s, starter = ps?.over ? ((ps.starter || 0) + 1) % n : 0;
            const s = D().boite.create(n, {top: c.top, rounds: c.rounds, oneDie: c.oneDie, starter});
            return {s, rc: 1, fams: await P2().famPick(c.seed, n, c.fam), hintsLeft: c.hints, round: (prev?.round || 0) + 1, ms: 0, finished: false, status: i18n('Manche {n}', {n: 1})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Bx = D().boite, L = api.L, n = c.players.length;
            const nameOf = p => c.players[p]?.name || i18n('Joueur {n}', {n: p + 1});
            const human = p => p >= 0 && !c.players[p]?.ai;
            const rnd = () => L.rng(`${c.seed}:b${g.rc++}`)();
            let busy = false, token = 0, hint = null, lastMsg = '', news = '', sel = new Set();
            const over = () => !!g.s.over;
            const mine = () => !over() && !busy && !sh.paused && human(g.s.turn);
            const KEYS = {0: 10, '-': 11, '=': 12, ')': 10, '°': 11, '+': 12};
            const sh = Pl.shell(host, g, api, {game: 'boite', title: i18n('Ferme la boîte'), rulesHtml: () => B_RULES(c), canUndo: () => false,
                hints: () => (c.hints ? g.hintsLeft : null), onHint: giveHint, onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (!mine()) return false; const k = e.key.toLowerCase();
                    if (k === 'l') { e.preventDefault(); roll(false); return true; }
                    if (k === 'u') { e.preventDefault(); roll(true); return true; }
                    if (k === 'enter' && e.target === document.body) { e.preventDefault(); shut(); return true; }
                    const t = /^[1-9]$/.test(k) ? Number(k) : KEYS[k]; if (t && t <= g.s.top) { e.preventDefault(); toggle(t); return true; }
                    return false;
                }});
            function end() {
                sh.settle(); g.finished = true; const s = g.s;
                g.status = s.winner >= 0 ? i18n('{name} gagne', {name: nameOf(s.winner)}) : i18n('Égalité');
                const hs = c.players.map((p, i) => (p.ai ? -1 : i)).filter(i => i >= 0);
                if (hs.length === 1) { const me = hs[0], res = n === 1 ? null : s.winners.includes(me) ? (s.winners.length > 1 ? 'd' : 'w') : 'l'; if (X().recAdd('boite', `${n}j-${c.top}-${c.rounds}`, res, {v: s.totals[me], low: true, label: api.plural(s.totals[me], 'point')}, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function after() {
                hint = null; sel = new Set(); const s = g.s;
                if (s.ended) { const e = s.ended; news = e.left ? i18n('{name} s’arrête : {n} point(s) restent ouverts.', {name: nameOf(e.p), n: e.left}) : i18n('📦 {name} ferme la boîte !', {name: nameOf(e.p)}); s.ended = null; }
                if (over()) end(); else { g.status = i18n('Manche {n}', {n: s.roundNo}); api.save(); }
                draw();
            }
            function roll(one) { if (!mine() || g.s.phase !== 'roll') return; sh.settle(); news = ''; Bx.roll(g.s, rnd, one); after(); }
            function toggle(t) { if (!mine() || g.s.phase !== 'pick' || !g.s.tiles[t]) return; if (sel.has(t)) sel.delete(t); else sel.add(t); draw(); host.querySelector(`[data-t="${t}"]`)?.focus(); }
            function shut() { if (!mine() || g.s.phase !== 'pick') return; if (!Bx.shut(g.s, [...sel])) { api.toast?.(i18n('Les volets choisis doivent faire {n}.', {n: g.s.dice.reduce((a, b) => a + b, 0)})); return; } sh.settle(); after(); }
            function giveHint() { if (!mine() || !(g.hintsLeft > 0)) return; hint = Bx.decide(D().clone(g.s), 'difficile'); g.hintsLeft--; api.save(); draw(); }
            function maybeAI() {
                if (over() || sh.paused || busy || human(g.s.turn)) return;
                busy = true; const my = ++token, p = g.s.turn, lv = c.players[p].ai;
                const step = () => {
                    if (my !== token || !host.isConnected) return;
                    if (sh.paused) { busy = false; draw(); return; }
                    const s = g.s; if (s.turn !== p || over()) { busy = false; after(); return; }
                    const d = Bx.decide(s, lv, rnd);
                    if (d.roll) Bx.roll(s, rnd, d.roll === 1); else if (!Bx.shut(s, d.shut)) { busy = false; after(); return; }
                    api.save(); draw();
                    setTimeout(g.s.turn === p && !over() ? step : () => { busy = false; if (my === token && host.isConnected) after(); }, wait(700));
                };
                setTimeout(step, wait(600));
            }
            function draw() {
                const s = g.s, fam = p => g.fams?.[p], cur = s.turn, my = mine(), sum = s.dice.reduce((a, b) => a + b, 0), selSum = [...sel].reduce((a, b) => a + b, 0);
                const hintSet = new Set(hint?.shut || []);
                api.sub([c.rounds > 1 ? i18n('Manche {n} sur {m}', {n: s.roundNo, m: c.rounds}) : i18n('Une manche'), i18n('volets de 1 à {n}', {n: s.top})].join(' · '));
                const tiles = [...Array(s.top).keys()].map(k => k + 1).map(t => `<button type="button" class="jrx-tile ${s.tiles[t] ? '' : 'is-down'} ${sel.has(t) ? 'is-sel' : ''} ${hintSet.has(t) ? 'is-hint' : ''}" data-t="${t}" aria-pressed="${sel.has(t)}" aria-label="${esc(s.tiles[t] ? i18n('Volet {n}', {n: t}) : i18n('Volet {n}, abaissé', {n: t}))}" ${my && s.phase === 'pick' && s.tiles[t] ? '' : 'disabled'}>${t}</button>`).join('');
                const dice = s.dice.length ? s.dice.map(v => `<span class="jpy-die" role="img" aria-label="${esc(String(v))}">${P2().dieSvg(v)}</span>`).join('') : '';
                let btns = '';
                if (my && s.phase === 'roll') btns = `<button type="button" class="button ${hint?.roll === 2 ? 'is-hint' : ''}" data-jrx-roll="2">🎲 ${esc(i18n('Lancer les deux dés'))}</button>${Bx.canOne(s) ? `<button type="button" class="button secondary ${hint?.roll === 1 ? 'is-hint' : ''}" data-jrx-roll="1">🎲 ${esc(i18n('Un seul dé'))}</button>` : ''}`;
                if (my && s.phase === 'pick') btns = `<button type="button" class="button" data-jrx-shut ${selSum === sum ? '' : 'disabled'}>✔ ${esc(i18n('Abaisser ({a} sur {b})', {a: selSum, b: sum}))}</button>`;
                let msg;
                if (over()) msg = `🏁 ${esc(s.winner >= 0 ? (n > 1 ? i18n('{name} gagne avec {n} point(s) !', {name: nameOf(s.winner), n: s.totals[s.winner]}) : i18n('Partie finie : {n} point(s).', {n: s.totals[0]})) : i18n('Égalité entre {list} !', {list: s.winners.map(nameOf).join(', ')}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else if (!human(cur)) msg = esc(i18n('{name} joue (l’ordinateur)…', {name: nameOf(cur)}));
                else msg = esc(s.phase === 'roll' ? i18n('À {name} de lancer.', {name: nameOf(cur)}) : i18n('{name} : abaisse des volets qui font {n}.', {name: nameOf(cur), n: sum}));
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, on: !over() && cur === i, score: s.totals[i], extra: P2().famBadge(api, fam(i), c.fam)})))}
                  <div class="goose-game-layout jpq jrx-boite"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpq-table jrx-table ${sh.paused ? 'jp-hide' : ''}">
                      <div class="jrx-box-wood"><div class="jrx-tiles" role="group" aria-label="${esc(i18n('Les volets'))}">${tiles}</div></div>
                      <div class="jpy-dice" role="group" aria-label="${esc(i18n('Les dés'))}">${dice}</div>
                      ${hint?.shut ? `<p class="jpy-hint">💡 ${esc(i18n('Abaisse : {list}.', {list: hint.shut.join(' + ')}))}</p>` : hint?.roll ? `<p class="jpy-hint">💡 ${esc(hint.roll === 1 ? i18n('Lance un seul dé.') : i18n('Lance les deux dés.'))}</p>` : ''}
                      <div class="jpy-act">${btns}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${news ? `<p class="jf-small jpe-news">📦 ${esc(news)}</p>` : ''}
                      <ul class="jpq-who">${c.players.map((p, i) => `<li class="${!over() && cur === i ? 'is-on' : ''}"><i style="--pc:${esc(p.color)}"></i>${P2().famBadge(api, fam(i), c.fam, 20)}${esc(nameOf(i))} <b>${s.totals[i]}</b>${s.shut[i] ? ` <small>📦×${s.shut[i]}</small>` : ''}</li>`).join('')}</ul>
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche.'))}</p>` : ''}
                      ${c.players.filter(p => !p.ai).length === 1 ? Pl.records.html('boite', `${n}j-${c.top}-${c.rounds}`) : ''}
                      <p class="muted jf-small">${esc(i18n('Clavier : L lance, U un seul dé, les chiffres choisissent les volets, Entrée abaisse.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', () => toggle(Number(b.dataset.t)), sig));
                host.querySelectorAll('[data-jrx-roll]').forEach(b => b.addEventListener('click', () => roll(b.dataset.jrxRoll === '1'), sig));
                host.querySelector('[data-jrx-shut]')?.addEventListener('click', shut, sig);
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ ⚪ LE JACQUET ═════════════════ */
    const JQ_RULES = c => `<p>${i18n('Le jacquet, cousin français du backgammon. Chacun a <b>15 dames</b>, toutes empilées au départ sur une seule flèche, la <b>tête</b> : les blancs en haut à droite, les noirs en bas à gauche. Les deux couleurs tournent dans le même sens.')}</p>
        <ul><li>${i18n('<b>Avancer</b> : chaque dé fait avancer une dame ; un double se joue quatre fois. Il faut jouer le plus de dés possible (le plus fort si un seul passe).')}</li>
        <li>${i18n('<b>Pas de prise</b> : on ne peut jamais se poser sur une flèche où l’autre a une dame, même une seule.')}</li>
        <li>${i18n('<b>La tête</b> : une seule dame quitte la tête à chaque tour (au tout premier tour, un double 6, 4 ou 3 en laisse partir deux).')}</li>
        ${c.courrier ? `<li>${i18n('<b>Le courrier</b> : tant que la première dame partie n’a pas atteint le jan de l’autre (le troisième quart du tour), aucune autre ne quitte la tête.')}</li>` : ''}
        <li>${i18n('<b>Le jan</b> : interdit de bâtir un barrage de six flèches de suite, sauf si une dame de l’autre est déjà passée devant. On ne sort ses dames que quand les 15 sont dans son dernier jan (flèches 1 à 6).')}</li>
        <li>${i18n('<b>Gagner</b> : le premier qui a sorti ses 15 dames ; 2 points (la marche) si l’autre n’en a sorti aucune.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une dame puis la flèche d’arrivée (ou glisse-la) ; « Sortie » pour sortir. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'jacquet', short: 'Le jacquet', icon: '⚪', label: '⚪ Le jacquet', title: 'Le jacquet', eyebrow: 'LE JACQUET',
        desc: 'Le jeu de nos grands-pères, cousin français du backgammon : toutes les dames partent de la même flèche, on ne prend jamais. À deux ou contre l’ordinateur.',
        rulesHint: 'Sors tes 15 dames avant l’autre. Les règles complètes sont dans le « ? » de la partie.', namePh: 'Ex : Le jacquet de grand-père', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 2, def: 2}, playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({match: 1, hints: 3, fam: '', courrier: false, cube: false}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, match: [1, 3, 5].includes(Number(c.match)) ? Number(c.match) : 1, hints: cleanHints(c.hints), fam: P2().famClean(c.fam), courrier: !!c.courrier, cube: false}; },
        fieldsHtml: (c, h) => `${X().radios('match', 'La partie', [[1, 'Une partie', '✓ rapide · ✗ beaucoup de hasard'], [3, 'En 3 points', '✓ plus juste · ✗ plus long'], [5, 'En 5 points', '✓ le vrai match · ✗ le plus long']], c.match, h.esc)}
            ${HINTS(c, h)}${P2().famField(c, h)}
            ${X().adv(`<div class="jf-checks">${X().tog('courrier', c.courrier, '📯 Le courrier (règle ancienne : une seule dame en route tant qu’elle n’a pas atteint le jan de l’autre)', h)}</div>`, h)}`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange: (t, c) => { if (X().onPick(t, c)) return; onChangeAi(t, c); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('○ Blancs (en bas)') : i18n('● Noirs (en haut)')}</span>${P().levelSelect(p)}`,
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const JQ = window.LCNDA_JACQUET, s = JQ.create(c);
            JQ.openingRoll(s, window.LCNDA_JEUX_LOGIQUE.rng(`${c.seed}:ouverture1`));
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s, rc: 0, hist: [], fams, hintsLeft: c.hints, score: [0, 0], gameNo: 1, crawford: false, crawfordDone: true, offer: null, result: null, round: 1, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const UIb = window.LCNDA_BACKGAMMON_UI;
            if (!UIb || !window.LCNDA_JACQUET) { host.innerHTML = `<p class="muted">${api.esc(i18n('Le jacquet a besoin du backgammon, qui n’a pas pu se charger.'))}</p>`; return; }
            UIb.mount(host, g, api, {E: window.LCNDA_JACQUET, key: 'jacquet', title: 'Le jacquet', rules: JQ_RULES, board: 'Le plateau du jacquet', cls: 'jpb-jacquet'});
        },
    });
})();
