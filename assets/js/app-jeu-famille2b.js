/* LCNDA — 🎲 Jeux de la famille (2), 2/2 : 🖼 Le portrait qui se dévoile, ⚖️ Plus vieux ou plus jeune ?, 🌳 Rebâtir l'arbre
 * (cadre app-jeu-famille.js ; barre commune app-jeu-plateau.js ; logique app-jeu-famille2-moteur.js ; aides : LCNDA_FAMILLE2_UI, app-jeu-famille2.js).
 * ⚖️ existait déjà comme trésor (« ⚖️ Plus vieux ou plus jeune ? », heritage-tresors-lot21ter-b.js) : même règle, ici avec joueurs, ordinateurs et record.
 * Jamais un vivant, une fiche confidentielle ni une fiche « respect » ; arbre trop petit : une partie de démonstration (noms inventés).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, F = () => window.LCNDA_FAMILLE2, U = () => window.LCNDA_FAMILLE2_UI, L = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !F() || !U()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);

    /* ── un quiz à tour de rôle (portraits, plus vieux) : les joueurs répondent chacun leur tour, l'ordinateur aussi ── */
    const turnOf = (g, c) => g.i % c.players.length;
    function scoreEnd(g, c, api, game, key, lastMsg) {
        const Pl = P(), best = Math.max(...g.scores), w = g.scores.map((s, i) => (s === best ? i : -1)).filter(i => i >= 0);
        g.finished = true;
        g.status = c.players.length === 1 ? i18n('{n} points', {n: g.scores[0]}) : w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: U().nameOf(c, w[0])});
        const me = c.players.findIndex(p => !p.ai);
        if (me >= 0 && Pl.records.add(game, key, c.players.length === 1 ? null : w.includes(me) ? 'w' : 'l', {v: g.scores[me], label: i18n('{n} points', {n: g.scores[me]})}, {g}).newBest) lastMsg.v = i18n('🏆 Nouveau record !');
        api.sidebar();
    }

    /* ═════════ 🖼 Le portrait qui se dévoile ═════════ */
    const BLUR = [22, 15, 10, 6, 3, 1.2];
    const CLUE = {siecle: 'Né(e) au {v}ᵉ siècle', job: 'Métier : {v}', btown: 'Né(e) à {v}', by: 'Né(e) en {v}', age: 'Mort(e) à {v} ans', dtown: 'Mort(e) à {v}', lettre: 'Son nom commence par {v}'};
    const PORTRAIT_RULES = () => `<p>${i18n('Un portrait d’ancêtre est caché sous des gros carrés (ou flou). Il se dévoile peu à peu : <b>trouve qui c’est parmi les 4 noms</b>, le plus tôt possible.')}</p>
        <ul><li>${i18n('Trouvé au premier coup d’œil : 6 points ; puis 5, 4… jusqu’à 1 quand on voit tout. Une erreur : 0 point.')}</li>
        <li>${i18n('Sans photo, ce sont des indices écrits qui arrivent un par un (siècle, métier, village…).')}</li>
        <li>${i18n('À plusieurs, chacun son portrait à tour de rôle ; l’ordinateur répond quand il croit savoir.')}</li></ul>
        <p>${i18n('« 🔍 Dévoiler plus » sans attendre. Échap pause.')}</p>`;
    J().register({
        key: 'portraitflou', short: 'Portrait', icon: '🖼', label: '🖼 Le portrait qui se dévoile', title: 'Le portrait qui se dévoile', eyebrow: 'LE PORTRAIT QUI SE DÉVOILE', unit: 'ancêtre', minPeople: 4,
        desc: 'Une photo d’ancêtre pixelisée ou floue qui se révèle peu à peu : qui est-ce, parmi quatre noms ? Sans photo, des indices écrits.',
        rulesHint: 'Plus tu réponds tôt, plus tu marques. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les visages de la famille', fieldsTitle: 'Les portraits',
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({n: 10, effect: 'pixels', mode: 'auto', scope: {kind: 'all', gen: 3}}),
        clean: c => ({...U().cleanPlayers(c), n: [5, 10, 15].includes(Number(c.n)) ? Number(c.n) : 10, effect: c.effect === 'flou' ? 'flou' : 'pixels', mode: ['auto', 'photo', 'texte'].includes(c.mode) ? c.mode : 'auto'}),
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre de portraits'))}</span>${h.seg('n', [[5, '5'], [10, '10'], [15, '15']], c.n)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Ce qu’on devine'))}</span>${h.seg('mode', [['auto', h.esc(i18n('Photos, sinon indices'))], ['photo', h.esc(i18n('Photos seulement'))], ['texte', h.esc(i18n('Indices écrits'))]], c.mode)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('La photo cachée'))}</span>${h.seg('effect', [['pixels', h.esc(i18n('Gros carrés'))], ['flou', h.esc(i18n('Floue'))]], c.effect)}</div>`,
        onSeg: (k, v, c) => { if (k === 'n') c.n = Number(v); if (k === 'mode') c.mode = v; if (k === 'effect') c.effect = v; },
        onChange: U().onLevel, playerFields: U().levelField,
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            let pool = people, demo = false, qs = F().portrait.questions(pool, c.n, c.seed, c.mode);
            if (qs.length < 3) {
                if (c.mode === 'photo') return {error: i18n('Il faut au moins 3 ancêtres avec un portrait (une photo, sans les vivants ni les fiches confidentielles) : choisis « Photos, sinon indices ».')};
                pool = F().demo().persons; demo = true; qs = F().portrait.questions(pool, c.n, c.seed, 'texte');
            }
            const byId = new Map(pool.map(p => [p.id, p])), ppl = {};
            qs.forEach(q => q.opts.forEach(id => { ppl[id] = U().SNAP(byId.get(id)); }));
            return {qs, ppl, demo, i: 0, step: 0, answer: null, scores: c.players.map(() => 0), ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Po = F().portrait;
            let timer = 0, token = 0; const lastMsg = {v: ''};
            const q = () => g.qs[g.i], over = () => !!g.finished, who = () => turnOf(g, c);
            const sh = Pl.shell(host, g, api, {game: 'portraitflou', title: 'Le portrait qui se dévoile', rulesHtml: PORTRAIT_RULES, canUndo: () => false, hints: () => null, onPause: () => { api.save(); draw(); }});
            const clues = () => Po.clues(g.ppl[q().id] || {});
            const maxStep = () => (q().photo ? 5 : Math.max(1, clues().length - 1));
            function answer(id) {
                if (g.answer || over() || sh.paused) return;
                stop(); const ok = id === q().id, pts = ok ? Po.points(Math.round(g.step * 5 / maxStep())) : 0;
                g.answer = {id, ok, pts, p: who()}; g.scores[who()] += pts;
                if (g.i >= g.qs.length - 1) scoreEnd(g, c, api, 'portraitflou', `n${c.n}`, lastMsg);
                api.save(); draw();
            }
            function more() { if (g.answer || over() || sh.paused) return; if (g.step < maxStep()) { g.step++; api.save(); paint(); ai(); } }
            function next() { if (!g.answer || over()) return; g.i++; g.step = 0; g.answer = null; api.save(); draw(); }
            function stop() { clearInterval(timer); timer = 0; }
            function ai() {
                const pl = c.players[who()]; if (!pl?.ai || g.answer || over()) return;
                const a = Po.aiAnswer(q(), pl.ai, L().rng(c.seed + ':ia' + g.i));
                if (Math.round(g.step * 5 / maxStep()) >= a.step || g.step >= maxStep()) { const my = ++token; U().later(() => { if (my === token && host.isConnected) answer(a.id); }, 500); }
            }
            /** la photo : de gros carrés (dessinés petit puis agrandis sans lissage) ou un flou CSS */
            function paint() {
                const box = host.querySelector('[data-jpo-pic]'); if (!box) return;
                const p = g.ppl[q().id], shown = !!g.answer, st = shown ? 99 : g.step;
                host.querySelectorAll('[data-jpo-step]').forEach(el => { el.textContent = i18n('Dévoilé : {a} sur {b}', {a: Math.min(st, maxStep()) + 1, b: maxStep() + 1}); });
                if (!q().photo) {
                    const list = clues(); box.innerHTML = `<ol class="jpo-clues">${list.slice(0, shown ? list.length : g.step + 1).map(x => `<li>${esc(i18n(CLUE[x.k], {v: x.v}))}</li>`).join('')}</ol>`; return;
                }
                if (c.effect === 'flou' || shown) { box.innerHTML = `<img src="${esc(p.photo)}" alt="" style="filter:blur(${shown ? 0 : BLUR[Math.min(5, st)]}px)" draggable="false">`; return; }
                let cv = box.querySelector('canvas'); if (!cv) { box.innerHTML = '<canvas width="240" height="240" aria-hidden="true"></canvas>'; cv = box.querySelector('canvas'); }
                const im = new Image(); im.onload = () => {
                    if (!cv.isConnected) return; const W = 240, s = Math.max(2, Math.round(W / Po.STEPS[Math.min(5, st)] * 0.9)), tmp = document.createElement('canvas'); tmp.width = s; tmp.height = s;
                    const k = Math.max(s / im.naturalWidth, s / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; tmp.getContext('2d').drawImage(im, (s - w) / 2, (s - h) / 2, w, h);
                    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, W, W); x.drawImage(tmp, 0, 0, W, W);
                };
                im.src = p.photo;
            }
            function draw() {
                stop(); const cur = q(), turn = who(), mine = !c.players[turn]?.ai, a = g.answer;
                api.sub(i18n('Portrait {n} sur {total}', {n: g.i + 1, total: g.qs.length}));
                const players = c.players.map((p, i) => ({name: U().nameOf(c, i), color: p.color, ai: p.ai, on: !over() && turn === i, score: g.scores[i]}));
                const right = g.ppl[cur.id];
                let status;
                if (over()) status = `🏆 ${esc(g.status)}`;
                else if (sh.paused) status = `⏸ ${esc(i18n('En pause'))}`;
                else if (a) status = a.ok ? `✓ ${esc(i18n('Bravo : {n} points !', {n: a.pts}))}` : `✗ ${esc(i18n('Raté : c’était {name}.', {name: right.name}))}`;
                else status = esc(c.players.length > 1 ? (mine ? i18n('À {name} de jouer', {name: U().nameOf(c, turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: U().nameOf(c, turn)})) : i18n('Qui est-ce ?'));
                host.innerHTML = `${sh.bar(players)}${U().demoHtml(api, g)}
                  <div class="goose-game-layout jf2"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpo ${sh.paused ? 'jp-hide' : ''}"><div class="jpo-pic ${cur.photo ? '' : 'is-text'}" data-jpo-pic></div><p class="jf-small muted" data-jpo-step></p>
                      <div class="jpo-opts" role="group" aria-label="${esc(i18n('Qui est-ce ?'))}">${cur.opts.map(id => { const p = g.ppl[id]; return `<button type="button" class="button secondary jpo-opt ${a && id === cur.id ? 'is-ok' : ''} ${a && a.id === id && !a.ok ? 'is-ko' : ''}" data-jpo-opt="${id}" ${a || over() || !mine ? 'disabled' : ''}>${esc(p.name)}${a ? `<small>${esc(U().life(p))}</small>` : ''}</button>`; }).join('')}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg.v && over() ? `<p class="jp-newrec">${esc(lastMsg.v)}</p>` : ''}
                      ${!a && !over() ? `<p><button type="button" class="button secondary" data-jpo-more>🔍 ${esc(i18n('Dévoiler plus'))}</button></p>` : ''}
                      ${a && !over() ? `<p><button type="button" class="button" data-jpo-next>${esc(i18n('Suivant ▶'))}</button></p>` : ''}
                      ${a ? `<div>${U().pcard(api, right, {size: 48, sub: [U().life(right), right.btown].filter(Boolean).join(' · ')})}</div>` : ''}
                      ${Pl.records.html('portraitflou', `n${c.n}`, i18n('{n} portraits', {n: c.n}))}
                      <p class="muted jf-small">${esc(i18n('Échap pause.'))}</p></aside></div>`;
                sh.bind(); paint();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jpo-opt]').forEach(b => b.addEventListener('click', () => answer(Number(b.dataset.jpoOpt)), sig));
                host.querySelector('[data-jpo-more]')?.addEventListener('click', more, sig);
                host.querySelector('[data-jpo-next]')?.addEventListener('click', next, sig);
                if (!a && !over() && !sh.paused) { timer = setInterval(() => { if (!host.isConnected || api.signal?.aborted) return stop(); if (!sh.paused) more(); }, Pl.calm() ? 1200 : 2600); ai(); }
            }
            api.onCleanup(() => { token++; stop(); sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ ⚖️ Plus vieux ou plus jeune ? ═════════ */
    const AGES_RULES = () => `<p>${i18n('Deux ancêtres côte à côte : <b>lequel a vécu le plus longtemps ?</b> (ou, selon la question choisie : lequel est né le premier ?). Les vraies dates s’affichent après la réponse.')}</p>
        <ul><li>${i18n('<b>Seul, en série</b> : on continue tant qu’on a juste ; la plus longue série est le record.')}</li>
        <li>${i18n('<b>À plusieurs</b> (ou contre l’ordinateur) : chacun répond à son tour, une bonne réponse vaut un point.')}</li></ul>
        <p>${i18n('Échap pause.')}</p>`;
    J().register({
        key: 'plusvieux', short: 'Plus vieux ?', icon: '⚖️', label: '⚖️ Plus vieux ou plus jeune ?', title: 'Plus vieux ou plus jeune ?', eyebrow: 'PLUS VIEUX OU PLUS JEUNE ?', unit: 'ancêtre', minPeople: 2,
        desc: 'Deux ancêtres : lequel a vécu le plus longtemps ? Lequel est né le premier ? Une série à prolonger et un record à battre, seul ou à plusieurs.',
        rulesHint: 'Touche l’ancêtre qui a vécu le plus longtemps. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La série de mamie', fieldsTitle: 'La question',
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({mode: 'vie', n: 10, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...U().cleanPlayers(c), mode: c.mode === 'ne' ? 'ne' : 'vie', n: [5, 10, 20].includes(Number(c.n)) ? Number(c.n) : 10}),
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('La question'))}</span>${h.seg('mode', [['vie', h.esc(i18n('Qui a vécu le plus longtemps ?'))], ['ne', h.esc(i18n('Qui est né le premier ?'))]], c.mode)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('À plusieurs : questions par joueur'))}</span>${h.seg('n', [[5, '5'], [10, '10'], [20, '20']], c.n)}</div>
            <p class="muted jf-small">${h.esc(i18n('Seul, on joue en série : jusqu’à la première erreur.'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'mode') c.mode = v; if (k === 'n') c.n = Number(v); },
        onChange: U().onLevel, playerFields: U().levelField,
        usable: (people, c) => people.filter(p => F().ages.ok(p, c.mode)).length,
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const solo = c.players.length === 1, want = solo ? 120 : c.n * c.players.length;
            let pool = people, demo = false, pairs = F().ages.pairs(pool, want, c.seed, c.mode);
            if (pairs.length < Math.min(want, 5)) { pool = F().demo().persons; demo = true; pairs = F().ages.pairs(pool, want, c.seed, c.mode); }
            const byId = new Map(pool.map(p => [p.id, p])), ppl = {};
            pairs.flat().forEach(id => { ppl[id] = U().SNAP(byId.get(id)); });
            return {pairs, ppl, demo, i: 0, pick: null, streak: 0, scores: c.players.map(() => 0), ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Ag = F().ages, solo = c.players.length === 1;
            let token = 0; const lastMsg = {v: ''};
            const over = () => !!g.finished, who = () => turnOf(g, c), pair = () => g.pairs[g.i].map(id => g.ppl[id]);
            const sh = Pl.shell(host, g, api, {game: 'plusvieux', title: 'Plus vieux ou plus jeune ?', rulesHtml: AGES_RULES, canUndo: () => false, hints: () => null, onPause: () => { api.save(); draw(); }});
            const key = () => `serie-${c.mode}`;
            function choose(k) {
                if (g.pick != null || over() || sh.paused) return;
                const [a, b] = pair(), ok = k === Ag.answer(a, b, c.mode);
                g.pick = {k, ok, p: who()};
                if (solo) {
                    if (ok) g.streak++;
                    g.scores[0] = g.streak;
                    if (!ok || g.i >= g.pairs.length - 1) {
                        g.finished = true; g.status = i18n('Série : {n}', {n: g.streak});
                        if (Pl.records.add('plusvieux', key(), null, {v: g.streak, label: i18n('Série : {n}', {n: g.streak})}, {g}).newBest && g.streak > 0) lastMsg.v = i18n('🏆 Nouveau record !');
                        api.sidebar();
                    }
                } else {
                    if (ok) g.scores[who()]++;
                    if (g.i >= g.pairs.length - 1) scoreEnd(g, c, api, 'plusvieux', `${c.mode}-${c.n}`, lastMsg);
                }
                api.save(); draw();
            }
            function next() { if (g.pick == null || over()) return; g.i++; g.pick = null; api.save(); draw(); }
            const val = p => (c.mode === 'ne' ? i18n('Né(e) en {v}', {v: p.by}) : i18n('{n} ans', {n: p.dy - p.by}));
            function draw() {
                const [a, b] = pair(), turn = who(), mine = !c.players[turn]?.ai, k = g.pick;
                api.sub(solo ? i18n('Série : {n}', {n: g.streak}) : i18n('Question {n} sur {total}', {n: g.i + 1, total: g.pairs.length}));
                const players = c.players.map((p, i) => ({name: U().nameOf(c, i), color: p.color, ai: p.ai, on: !over() && turn === i, score: g.scores[i]}));
                const good = Ag.answer(a, b, c.mode), q = c.mode === 'ne' ? i18n('Qui est né le premier ?') : i18n('Qui a vécu le plus longtemps ?');
                const card = (p, side) => `<button type="button" class="jpv-card ${k && side === good ? 'is-ok' : ''} ${k && k.k === side && !k.ok ? 'is-ko' : ''}" data-jpv="${side}" ${k || over() || !mine || sh.paused ? 'disabled' : ''}>${api.avatar(p, 84)}<b>${esc(p.name)}</b><small>${esc([p.btown, p.job].filter(Boolean).join(' · '))}</small>${k ? `<strong class="jpv-val">${esc(val(p))}</strong><small>${esc(U().life(p))}</small>` : ''}</button>`;
                let status;
                if (over()) status = `🏁 ${esc(g.status)}`;
                else if (sh.paused) status = `⏸ ${esc(i18n('En pause'))}`;
                else if (k) status = k.ok ? `✓ ${esc(i18n('Bien vu !'))}` : `✗ ${esc(i18n('Raté…'))}`;
                else status = esc(!solo ? (mine ? i18n('À {name} de jouer', {name: U().nameOf(c, turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: U().nameOf(c, turn)})) : q);
                host.innerHTML = `${sh.bar(players)}${U().demoHtml(api, g)}
                  <div class="goose-game-layout jf2"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}"><p class="jf-big jpv-q">${esc(q)}</p><div class="jpv-two">${card(a, 0)}<span class="jpv-or" aria-hidden="true">⚖️</span>${card(b, 1)}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg.v && over() ? `<p class="jp-newrec">${esc(lastMsg.v)}</p>` : ''}
                      ${k && !over() ? `<p><button type="button" class="button" data-jpv-next>${esc(i18n('Suivant ▶'))}</button></p>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut pour une nouvelle série.'))}</p>` : ''}
                      ${solo ? Pl.records.html('plusvieux', key(), q) : Pl.records.html('plusvieux', `${c.mode}-${c.n}`, q)}
                      <p class="muted jf-small">${esc(i18n('Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jpv]').forEach(btn => btn.addEventListener('click', () => choose(Number(btn.dataset.jpv)), sig));
                host.querySelector('[data-jpv-next]')?.addEventListener('click', next, sig);
                if (!k && !over() && !sh.paused && !mine) { const my = ++token, R = L().rng(c.seed + ':ia' + g.i); U().later(() => { if (my === token && host.isConnected && !sh.paused) choose(Ag.aiPick(a, b, c.mode, c.players[turn].ai, R)); }, 1100); }
                else if (k && !over() && !mine) { const my = ++token; U().later(() => { if (my === token && host.isConnected && !sh.paused && g.pick) next(); }, 1600); }
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 🌳 Rebâtir l'arbre ═════════ */
    const REL = {1: 'Au départ', 2: 'Le père', 3: 'La mère', 4: 'Le grand-père paternel', 5: 'La grand-mère paternelle', 6: 'Le grand-père maternel', 7: 'La grand-mère maternelle',
        8: 'Le père du grand-père paternel', 9: 'La mère du grand-père paternel', 10: 'Le père de la grand-mère paternelle', 11: 'La mère de la grand-mère paternelle',
        12: 'Le père du grand-père maternel', 13: 'La mère du grand-père maternel', 14: 'Le père de la grand-mère maternelle', 15: 'La mère de la grand-mère maternelle'};
    const TREE_RULES = () => `<p>${i18n('Les ancêtres d’une personne sont mélangés : <b>remets chacun à sa place dans l’arbre</b> (ses parents, ses grands-parents, et en 4 générations ses arrière-grands-parents).')}</p>
        <ul><li>${i18n('Touche un ancêtre de la réserve, puis la case où il va. Une case déjà prise échange les deux. Touche « Réserve » pour l’y remettre.')}</li>
        <li>${i18n('Les noms de famille et les dates aident : le père porte souvent le même nom que l’enfant, et les parents sont nés 20 à 40 ans avant.')}</li>
        <li>${i18n('« ✓ Vérifier » montre les cases justes et fausses ; 💡 place un ancêtre au bon endroit. Les cases 🔒 sont des fiches qui ne se montrent pas.')}</li></ul>
        <p>${i18n('↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'rebatir', short: 'Rebâtir l’arbre', icon: '🌳', label: '🌳 Rebâtir l’arbre', title: 'Rebâtir l’arbre', eyebrow: 'REBÂTIR L’ARBRE',
        desc: 'Les ancêtres d’une personne sont mélangés : remets parents, grands-parents et arrière-grands-parents à leur place dans l’arbre.',
        rulesHint: 'Touche un ancêtre, puis sa case ; « ✓ Vérifier » quand tu veux. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : L’arbre de grand-père', fieldsTitle: 'L’arbre',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({gens: 3, dates: true, hints: 3}),
        clean: c => ({...c, gens: Number(c.gens) === 4 ? 4 : 3, dates: c.dates !== false, hints: U().cleanHints(c.hints)}),
        ready: [{k: 'petit', name: 'Trois générations', hint: 'Parents et grands-parents, avec les dates', cfg: {gens: 3, dates: true}}, {k: 'grand', name: 'Quatre générations', hint: 'Jusqu’aux arrière-grands-parents, sans les dates', cfg: {gens: 4, dates: false, hints: 5}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Générations'))}</span>${h.seg('gens', [[3, '3'], [4, '4']], c.gens)}</div>${U().hintsHtml(c, h)}
            <div class="jf-checks">${h.toggle('data-jrb-dates', c.dates, i18n('Montrer les dates et les villages'))}</div>
            <p class="muted jf-small">${h.esc(i18n('La personne du bas est tirée parmi celles qui ont le plus d’ancêtres connus (sans les vivants ni les fiches confidentielles).'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'gens') c.gens = Number(v); if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.matches('[data-jrb-dates]')) c.dates = t.checked; },
        async start(c) {
            const T = F().tree;
            let people = [], fams = [], demo = false;
            try { const d = await J().loadData(); people = L().pool(d, {scope: 'all'}); fams = d.families || []; } catch (_) {}
            const sex = p => Object.fromEntries(p.map(x => [x.id, x.g]));
            let par = T.parents(fams, sex(people)), root = T.chooseRoot(people, par, c.gens, c.seed, c.gens === 4 ? 7 : 4);
            if (!root) { const D = F().demo(); people = D.persons; par = T.parents(D.families, sex(people)); root = T.chooseRoot(people, par, c.gens, c.seed, c.gens === 4 ? 12 : 6); demo = true; }
            const slots = T.slots(root, par, new Set(people.map(p => p.id)), c.gens), byId = new Map(people.map(p => [p.id, p])), ppl = {};
            Object.values(slots).forEach(id => { if (id) ppl[id] = U().SNAP(byId.get(id)); });
            return {s: T.create(slots, c.seed), ppl, demo, hist: [], sel: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), T = F().tree;
            let lastMsg = '', msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'rebatir', title: 'Rebâtir l’arbre', rulesHtml: TREE_RULES,
                canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
            });
            const snap = () => { g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 200) g.hist.shift(); };
            function win() {
                sh.settle(); g.finished = true; g.s.over = true; const n = g.s.checks + g.s.hints * 2;
                g.status = i18n('L’arbre est rebâti !');
                if (Pl.records.add('rebatir', `g${c.gens}`, 'w', {v: g.s.moves, label: api.plural(g.s.moves, 'coup'), low: true}, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !');
                msg = n ? '' : i18n('Sans vérifier ni conseil : bravo !');
                api.sidebar();
            }
            function put(id, n) {
                if (over() || sh.paused || !id) return;
                snap(); if (!T.put(g.s, id, n)) { g.hist.pop(); return; }
                g.sel = 0; msg = '';
                if (T.solved(g.s)) win();
                api.save(); draw();
            }
            function check() { if (over()) return; snap(); const m = T.check(g.s); if (g.s.over) win(); else { const ko = Object.values(m).filter(x => x === 'ko').length; msg = ko ? i18n('{n} à revoir (en rouge).', {n: ko}) : i18n('Tout ce qui est posé est juste.'); } api.save(); draw(); }
            function undo() { const prev = g.hist.pop(); if (!prev) return; g.s = JSON.parse(prev); g.finished = false; g.sel = 0; msg = ''; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw(); }
            function giveHint() { if (over() || !(g.hintsLeft > 0)) return; const h = T.hint(g.s); if (!h) return; g.hintsLeft--; g.s.hints++; put(h.id, h.n); }
            const pc = (id, extra = '') => { const p = g.ppl[id]; if (!p) return ''; const sub = c.dates ? [U().life(p), p.btown].filter(Boolean).join(' · ') : ''; return `<button type="button" class="jrb-p ${g.sel === id ? 'is-sel' : ''} ${extra}" data-jrb-p="${id}" aria-pressed="${g.sel === id}" ${over() ? 'disabled' : ''}>${api.avatar(p, 34)}<span><b>${esc(p.name)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span></button>`; };
            function slotHtml(n) {
                const s = g.s, id = s.slots[n];
                if (!(n in s.slots)) return `<div class="jrb-slot is-none"><small>${esc(i18n(REL[n]))}</small><span class="muted">—</span></div>`;
                if (!id) return `<div class="jrb-slot is-lock"><small>${esc(i18n(REL[n]))}</small><span class="muted">🔒 ${esc(i18n('Fiche non montrée'))}</span></div>`;
                if (n === 1) return `<div class="jrb-slot is-root"><small>${esc(i18n(REL[1]))}</small>${pc(id, 'is-fixed')}</div>`;
                const here = s.place[n], mk = s.marks[n];
                return `<div class="jrb-slot ${mk === 'ok' ? 'is-ok' : mk === 'ko' ? 'is-ko' : ''}" data-jrb-slot="${n}"><small>${esc(i18n(REL[n]))}${mk === 'ok' ? ' ✓' : mk === 'ko' ? ' ✗' : ''}</small>${here ? pc(here) : `<button type="button" class="jrb-empty" data-jrb-to="${n}" ${over() ? 'disabled' : ''}>${esc(g.sel ? i18n('Poser ici') : '·')}</button>`}</div>`;
            }
            function draw() {
                const s = g.s, rows = [];
                for (let gen = c.gens - 1; gen >= 0; gen--) rows.push(`<div class="jrb-row ${gen ? '' : 'is-one'}" style="--n:${2 ** gen}">${Array.from({length: 2 ** gen}, (_, k) => slotHtml(2 ** gen + k)).join('')}</div>`);
                api.sub([i18n('{n} générations', {n: c.gens}), i18n('{n} à placer', {n: s.tray.length})].join(' · '));
                const status = over() ? `🌳 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(g.sel ? i18n('Touche maintenant sa case dans l’arbre.') : i18n('Touche un ancêtre, puis sa case.'));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: s.moves}])}${U().demoHtml(api, g)}
                  <div class="goose-game-layout jf2"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}"><div class="jrb-tree">${rows.join('')}</div>
                      <div class="jrb-tray ${g.sel && !s.tray.includes(g.sel) ? 'is-target' : ''}" data-jrb-tray><p class="jf-lab jf-small">${esc(i18n('Réserve'))}</p><div class="jrb-tray-l">${s.tray.map(id => pc(id)).join('') || `<span class="muted jf-small">${esc(i18n('Tout le monde est placé.'))}</span>`}</div></div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}${msg ? `<p class="jf-small jpe-news" data-jrb-msg>${esc(msg)}</p>` : ''}
                      <p><button type="button" class="button" data-jrb-check ${over() ? 'disabled' : ''}>✓ ${esc(i18n('Vérifier'))}</button></p>
                      <p class="jf-small">${esc(i18n('{n} coups · {c} vérifications', {n: s.moves, c: s.checks}))}</p>
                      ${Pl.records.html('rebatir', `g${c.gens}`, i18n('{n} générations', {n: c.gens}))}
                      <p class="muted jf-small">${esc(i18n('⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jrb-p]').forEach(b => b.addEventListener('click', e => {
                    e.stopPropagation(); const id = Number(b.dataset.jrbP); if (b.classList.contains('is-fixed')) return;
                    const slot = b.closest('[data-jrb-slot]');
                    if (g.sel && g.sel !== id && slot) { put(g.sel, Number(slot.dataset.jrbSlot)); return; }
                    g.sel = g.sel === id ? 0 : id; draw();
                }, sig));
                host.querySelectorAll('[data-jrb-to]').forEach(b => b.addEventListener('click', () => { if (g.sel) put(g.sel, Number(b.dataset.jrbTo)); }, sig));
                host.querySelector('[data-jrb-tray]')?.addEventListener('click', () => { if (g.sel && !g.s.tray.includes(g.sel)) put(g.sel, 0); }, sig);
                host.querySelector('[data-jrb-check]')?.addEventListener('click', check, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
