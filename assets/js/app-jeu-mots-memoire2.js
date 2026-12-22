/* LCNDA — 🧠 Jeux de mémoire et de devinettes (lot « mots-memoire », 2/2) : 🔮 Pense à un ancêtre, l'app devine, 🎵 La mélodie à répéter,
 * 👀 Le Kim des visages. Cadre app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-mots-memoire-moteur.js (testé dans Node) ;
 * aides de app-jeu-mots-memoire.js (LCNDA_MOTS_MEMOIRE_UI : radios, sons doux, records sauf invités) et de app-jeu-famille2.js (LCNDA_FAMILLE2_UI).
 * 🔮 reprend les questions du 🕵️ Qui est-ce ? (LCNDA_JEUX_LOGIQUE.quizQuestions), à l'envers : l'app pose les questions et choisit celle qui
 *    coupe le mieux les candidats restants. 👀 Un Kim des objets existe dans les Trésors (sur papier, des objets d'autrefois) : ici, des visages, à l'écran.
 * Jamais un vivant, une fiche confidentielle ni une fiche « respect » ; arbre trop petit : une famille inventée (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, E = () => window.LCNDA_MOTS_MEMOIRE, L = () => window.LCNDA_JEUX_LOGIQUE;
    const H = () => window.LCNDA_MOTS_MEMOIRE_UI, U = () => window.LCNDA_FAMILLE2_UI, F2 = () => window.LCNDA_FAMILLE2;
    if (!J() || !P() || !E() || !L() || !H() || !U() || !F2()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const {radios, tog, adv, onPick, ro, recAdd, tone, say} = H();
    const SNAP = p => ({...U().SNAP(p), side: p.side || '', gen: p.gen ?? -1, sosa: p.sosa || 0, homes: (p.homes || []).slice(0, 6), mar: p.mar ?? null, kids: p.kids ?? null, area: p.area || '', bdate: p.bdate || null, ddate: p.ddate || null});
    /** les personnes, ou la famille de démonstration quand il en manque (noms inventés) */
    function enough(people, n) { if ((people || []).length >= n) return {list: people, demo: false}; const D = F2().demo(); return {list: L().pool(D, {scope: 'all'}), demo: true, data: D}; }
    /** d'abord celles qui ont un portrait */
    const photosFirst = (list, R) => [...L().shuffle(list.filter(p => p.photo), R), ...L().shuffle(list.filter(p => !p.photo), R)];
    const recHtml = (game, k, t) => (ro() ? `<p class="muted jf-small">${i18n('Mode consultation : on joue, mais rien n’est gardé.')}</p>` : P().records.html(game, k, t));

    /* ═════════ 🔮 Pense à un ancêtre, l'app devine ═════════ */
    const DV_RULES = () => `<p>${i18n('Pense à une personne de la liste, sans la dire. L’app pose des questions ; réponds <b>Oui</b>, <b>Non</b> ou <b>Je ne sais pas</b>. Quand elle croit savoir, elle propose un nom.')}</p>
        <ul><li>${i18n('Chaque question coupe au mieux les personnes qui restent (avant ou après une date, côté du père ou de la mère, métier, région, mariages…).')}</li>
        <li>${i18n('Une réponse donnée par erreur n’écarte pas tout à fait une personne : l’app peut se rattraper. ↶ (⌘Z) défait la dernière réponse.')}</li>
        <li>${i18n('Si elle se trompe trois fois, tu as gagné.')}</li></ul>`;
    const DV_MAX = 600;
    J().register({
        key: 'devine', short: 'L’app devine', icon: '🔮', label: '🔮 Pense à un ancêtre, l’app devine', title: 'Pense à un ancêtre, l’app devine', eyebrow: 'L’APP DEVINE',
        desc: 'Pense à un ancêtre : l’app pose des questions (« Née avant 1850 ? », « Du côté de ta mère ? ») et trouve à qui tu penses.',
        rulesHint: 'Réponds oui, non ou je ne sais pas. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La magie du dimanche', fieldsTitle: 'Les questions', unit: 'personne', minPeople: 4,
        scope: true, players: {min: 1, max: 1, def: 1},
        defaults: () => ({scope: {kind: 'sosa', gen: 3}, maxQ: 20, count: true}),
        clean: c => ({...c, maxQ: [10, 15, 20, 30].includes(Number(c.maxQ)) ? Number(c.maxQ) : 20, count: c.count !== false}),
        fieldsHtml: (c, h) => `<p class="muted jf-small">${h.esc(i18n('Moins il y a de personnes, plus l’app trouve vite. Tes ancêtres Sosa : un bon début.'))}</p>
            ${adv(`<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Questions au plus'))}</span>${h.seg('maxQ', [[10, '10'], [15, '15'], [20, '20'], [30, '30']], c.maxQ)}</div>
              <div class="jf-checks">${tog('count', c.count, '👁 Voir combien de personnes restent', '✓ on suit la magie · ✗ moins de surprise', h)}</div>`, h)}`,
        onSeg: (k, v, c) => { if (k === 'maxQ') c.maxQ = Number(v); },
        onChange: (t, c) => { onPick(t, c); },
        async start(c, {people, data}) {
            const e = enough(people, 4), R = L().rng(`${c.seed}:devine`);
            let cands = E().devine.people(e.list, e.demo ? e.data : data), cut = 0;
            if (cands.length > DV_MAX) { cut = cands.length; cands = L().shuffle(cands, R).slice(0, DV_MAX); }
            return {cands: cands.map(SNAP), demo: e.demo, cut, asked: [], rejected: [], guess: 0, phase: 'think', ms: 0, finished: false, status: i18n('Pense à une personne')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Dv = E().devine, qs = Dv.questions(g.cands), byId = new Map(g.cands.map(p => [p.id, p]));
            let msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {game: 'devine', title: 'Pense à un ancêtre, l’app devine', rulesHtml: DV_RULES, hints: () => null,
                canUndo: () => !over() && g.asked.length > 0 && g.phase === 'ask', onUndo: undo, onPause: () => { api.save(); draw(); },
                keys: e => { if (sh.paused || over() || g.phase !== 'ask' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('button, input')) return false;
                    const k = e.key.toLowerCase(), a = {o: 'oui', y: 'oui', j: 'oui', s: 'oui', t: 'oui', n: 'non', '?': 'inconnu', i: 'inconnu'}[k]; if (a) { e.preventDefault(); reply(a); return true; } return false; }});
            const q = () => Dv.best(g.cands, g.asked, qs, g.rejected), rank = () => Dv.rank(g.cands, g.asked, qs, g.rejected);
            function step() {
                const nq = q(), rk = rank();
                if (!rk.length) return lose();
                if (Dv.shouldGuess(rk, nq, g.asked.length, c.maxQ)) { g.phase = 'guess'; g.cur = rk[0].p.id; g.guess++; }
                else { g.phase = 'ask'; g.qid = nq.id; }
                api.save(); draw();
            }
            function reply(a) { if (g.phase !== 'ask' || sh.paused) return; g.asked.push({id: g.qid, answer: a}); step(); }
            function undo() { if (!g.asked.length) return; const a = g.asked.pop(); g.phase = 'ask'; g.qid = a.id; api.save(); draw(); }
            function verdict(yes) {
                if (g.phase !== 'guess') return;
                if (yes) { sh.settle(); g.finished = true; g.phase = 'won'; g.status = i18n('Trouvé en {n} questions', {n: g.asked.length}); recAdd('devine', 'app', 'w', {v: g.asked.length, low: true, label: i18n('{n} questions', {n: g.asked.length})}, {g}); tone(784, 300); api.sidebar(); api.save(); draw(); return; }
                g.rejected.push(g.cur);
                if (g.guess >= 3) return lose();
                step();
            }
            function lose() { sh.settle(); g.finished = true; g.phase = 'lost'; g.status = i18n('Tu as gagné : l’app n’a pas trouvé'); recAdd('devine', 'app', 'l', null, {g}); api.sidebar(); api.save(); draw(); }
            function draw() {
                api.sub([api.plural(g.cands.length, 'personne'), g.asked.length ? api.plural(g.asked.length, 'question') : ''].filter(Boolean).join(' · '));
                const rk = rank(), left = rk.filter(x => x.w > 0.01).length, qq = qs.find(x => x.id === g.qid);
                let body = '';
                if (g.phase === 'think') body = `<div class="jdv-think"><p class="jf-big">🔮 ${esc(i18n('Pense à une personne de cette liste, sans rien dire.'))}</p>
                    <details class="jdv-list"><summary>${esc(i18n('Voir les {n} personnes', {n: g.cands.length}))}</summary><ul>${g.cands.slice().sort((a, b) => a.name.localeCompare(b.name, 'fr')).slice(0, 300).map(p => `<li>${esc(p.name)} <small>${esc(U().life(p))}</small></li>`).join('')}</ul></details>
                    <button type="button" class="button" data-jdv-go>▶ ${esc(i18n('J’y pense, c’est parti !'))}</button></div>`;
                else if (g.phase === 'ask') body = `<div class="jdv-q"><p class="jdv-n">${esc(i18n('Question {n}', {n: g.asked.length + 1}))}</p><p class="jdv-text">${esc(qq?.text || '')}</p>
                    <div class="jdv-btns"><button type="button" class="button" data-jdv-a="oui">✓ ${esc(i18n('Oui'))}</button><button type="button" class="button" data-jdv-a="non">✗ ${esc(i18n('Non'))}</button><button type="button" class="button secondary" data-jdv-a="inconnu">🤷 ${esc(i18n('Je ne sais pas'))}</button></div>
                    ${c.count ? `<p class="muted jf-small">${esc(i18n('Encore {n} personnes possibles.', {n: left}))}</p>` : ''}</div>`;
                else if (g.phase === 'guess') { const p = byId.get(g.cur); body = `<div class="jdv-q"><p class="jdv-text">${esc(i18n('Je crois que c’est…'))}</p><div class="jf3-one">${api.avatar(p, 72)}<b>${esc(p.name)}</b><small>${esc(U().life(p))}</small></div>
                    <div class="jdv-btns"><button type="button" class="button" data-jdv-v="1">✓ ${esc(i18n('Oui, c’est ça !'))}</button><button type="button" class="button secondary" data-jdv-v="0">✗ ${esc(i18n('Non'))}</button></div></div>`; }
                else if (g.phase === 'won') { const p = byId.get(g.cur); body = `<div class="jdv-q"><p class="jf-big">✨ ${esc(i18n('Trouvé !'))}</p><div class="jf3-one">${api.avatar(p, 72)}<b>${esc(p.name)}</b><small>${esc(U().life(p))}</small></div></div>`; }
                else body = `<div class="jdv-q"><p class="jf-big">🎉 ${esc(i18n('Tu m’as eu ! Les personnes qui restaient :'))}</p><ul class="jf2-done">${rk.slice(0, 6).map(x => `<li>${U().pcard(api, x.p, {size: 32, sub: U().life(x.p)})}</li>`).join('')}</ul></div>`;
                const status = over() ? `${g.phase === 'won' ? '🔮' : '🏆'} ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(g.phase === 'think' ? i18n('Pense à une personne') : i18n('{n} questions posées', {n: g.asked.length}));
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: g.asked.length}])}${U().demoHtml(api, g)}
                  <div class="goose-game-layout jmm jdv"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="${sh.paused ? 'jp-hide' : ''}">${g.cut ? `<p class="muted jf-small">${esc(i18n('{n} personnes dans ce choix : {k} tirées au hasard. Choisis moins de personnes pour être sûr que la tienne y est.', {n: g.cut, k: g.cands.length}))}</p>` : ''}${body}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${g.asked.length ? `<ol class="jdv-asked">${g.asked.map(a => `<li>${esc(qs.find(x => x.id === a.id)?.text || '')} <b>${esc(i18n({oui: 'Oui', non: 'Non', inconnu: 'Je ne sais pas'}[a.answer]))}</b></li>`).join('')}</ol>` : ''}
                      ${recHtml('devine', 'app', i18n('L’app a deviné'))}
                      <p class="muted jf-small">${esc(i18n('Clavier : O oui, N non, ? je ne sais pas. ⌘Z défait, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('[data-jdv-go]')?.addEventListener('click', step, sig);
                host.querySelectorAll('[data-jdv-a]').forEach(b => b.addEventListener('click', () => reply(b.dataset.jdvA), sig));
                host.querySelectorAll('[data-jdv-v]').forEach(b => b.addEventListener('click', () => verdict(b.dataset.jdvV === '1'), sig));
                if (g.phase === 'ask' && qq) say(host, qq.text);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 🎵 La mélodie à répéter ═════════ */
    const ML_RULES = () => `<p>${i18n('Les portraits (ou les formes) s’allument l’un après l’autre, chacun avec sa note. <b>Répète la suite</b> en les touchant dans le même ordre. À chaque tour, une note de plus.')}</p>
        <ul><li>${i18n('À plusieurs : chacun son tour sur la même suite ; une erreur et on sort. Le dernier en jeu gagne.')}</li>
        <li>${i18n('Au clavier : les touches 1, 2, 3… Sans le son, les portraits s’allument quand même ; en mode daltonien, chaque case a une couleur bien distincte et une forme.')}</li></ul><p>${i18n('Échap pause.')}</p>`;
    const ML_COL = ['#d93636', '#2878c8', '#198754', '#f2c230', '#7c3aed', '#e87818'], ML_CB = ['#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00'], ML_SHAPE = ['●', '■', '▲', '◆', '★', '✚'];
    const ML_LOOK = [['portraits', '🖼 Des portraits d’ancêtres', '✓ on apprend les visages · ✗ jamais un vivant ni une fiche confidentielle'], ['formes', '🔷 Des formes de couleur', '✓ marche sans photo · ✗ moins familial']];
    J().register({
        key: 'melodie', short: 'Mélodie', icon: '🎵', label: '🎵 La mélodie à répéter', title: 'La mélodie à répéter', eyebrow: 'LA MÉLODIE À RÉPÉTER',
        desc: 'Des portraits d’ancêtres s’allument, chacun avec une note douce : répète la suite, de plus en plus longue. Seul ou chacun son tour, contre l’ordinateur.',
        rulesHint: 'Regarde, écoute, puis répète la suite. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La mélodie des ancêtres', fieldsTitle: 'Les cases', unit: 'personne', minPeople: 3,
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({scope: {kind: 'all', gen: 3}, look: 'portraits', pads: 4, speed: 'normal', sound: true, cb: false}),
        clean: c => ({...U().cleanPlayers(c), look: c.look === 'formes' ? 'formes' : 'portraits', pads: [3, 4, 5, 6].includes(Number(c.pads)) ? Number(c.pads) : 4, speed: ['lent', 'normal', 'vite'].includes(c.speed) ? c.speed : 'normal', sound: c.sound !== false, cb: !!c.cb}),
        fieldsHtml: (c, h) => `${radios('look|Les cases', ML_LOOK, c.look, h.esc)}<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre de cases'))}</span>${h.seg('pads', [[3, '3'], [4, '4'], [5, '5'], [6, '6']], c.pads)}</div>
            ${adv(`<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Vitesse'))}</span>${h.seg('speed', [['lent', h.esc(i18n('Lente'))], ['normal', h.esc(i18n('Normale'))], ['vite', h.esc(i18n('Rapide'))]], c.speed)}</div>
              <div class="jf-checks">${tog('sound', c.sound, '🔔 Le son', '✓ une note douce par case · ✗ du bruit', h)}${tog('cb', c.cb, '🎨 Couleurs pour daltoniens', '✓ couleurs bien distinctes et une forme sur chaque case · ✗ moins doux', h)}</div>`, h)}`,
        onSeg: (k, v, c) => { if (k === 'pads') c.pads = Number(v); if (k === 'speed') c.speed = v; },
        onChange: (t, c) => { if (onPick(t, c)) return; U().onLevel(t, c); }, playerFields: p => P().levelSelect(p),
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            let faces = [], demo = false;
            if (c.look === 'portraits') { const e = enough(people, c.pads); demo = e.demo; faces = photosFirst(e.list, L().rng(`${c.seed}:faces`)).slice(0, c.pads).map(SNAP); }
            const first = c.players.findIndex(p => !p.ai);
            return {faces, demo, seq: E().melodie.seq(c.seed, c.pads, 60), len: 1, alive: c.players.map(() => true), turn: 0, phase: 'ready', input: [], best: c.players.map(() => 0), first, ms: 0, finished: false, status: i18n('Tour {n}', {n: 1})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E().melodie, solo = c.players.length === 1, cols = c.cb ? ML_CB : ML_COL;
            let lit = -1, token = 0, msg = '';
            const over = () => !!g.finished, name = i => U().nameOf(c, i), seq = () => g.seq.slice(0, g.len);
            const sh = Pl.shell(host, g, api, {game: 'melodie', title: 'La mélodie à répéter', rulesHtml: ML_RULES, canUndo: () => false, hints: () => null,
                onPause: on => { token++; lit = -1; if (!on && (g.phase === 'show' || g.phase === 'ai')) g.phase = 'ready'; api.save(); draw(); if (!on && g.started && g.phase === 'ready' && !over()) setTimeout(() => { if (host.isConnected && !sh.paused && g.phase === 'ready') show(); }, 400); },
                keys: e => { if (sh.paused || over() || e.ctrlKey || e.metaKey || e.altKey) return false; const k = Number(e.key); if (k >= 1 && k <= c.pads && g.phase === 'play') { e.preventDefault(); press(k - 1); return true; } return false; }});
            const wait = ms => new Promise(r => setTimeout(r, ms));
            async function flash(i, ms) { lit = i; paintLit(); if (c.sound) tone(M.NOTES[i], Math.min(ms, 500)); await wait(ms * 0.75); lit = -1; paintLit(); await wait(ms * 0.25); }
            function paintLit() { host.querySelectorAll('[data-jml]').forEach(b => b.classList.toggle('is-lit', Number(b.dataset.jml) === lit)); }
            async function show() {
                const my = ++token; g.phase = 'show'; g.input = []; draw(); await wait(Pl.calm() ? 300 : 600);
                const ms = M.tempo(g.len, c.speed);
                for (const i of seq()) { if (my !== token || !host.isConnected || sh.paused) return; await flash(i, ms); }
                if (my !== token || !host.isConnected) return;
                if (c.players[g.turn].ai) return aiPlay(my);
                g.phase = 'play'; api.save(); draw(); host.querySelector('[data-jml]')?.focus();
            }
            async function aiPlay(my) {
                g.phase = 'ai'; draw(); const err = M.ai(seq(), c.players[g.turn].ai, L().rng(`${c.seed}:ia:${g.len}:${g.turn}`)), ms = M.tempo(g.len, c.speed);
                for (let k = 0; k < g.len; k++) {
                    if (my !== token || !host.isConnected || sh.paused) return;
                    const v = k === err ? (seq()[k] + 1) % c.pads : seq()[k]; await flash(v, ms * 0.8);
                    if (k === err) return out();
                }
                if (my === token) passed();
            }
            function press(i) {
                if (g.phase !== 'play' || sh.paused) return;
                g.input.push(i); lit = i; paintLit(); if (c.sound) tone(M.NOTES[i], 260); setTimeout(() => { lit = -1; paintLit(); }, 200);
                const r = M.check(seq(), g.input);
                if (r === 'faux') { if (c.sound) tone(150, 380, 0.08); return out(); }
                if (r === 'ok') passed();
            }
            function passed() { g.best[g.turn] = Math.max(g.best[g.turn], g.len); msg = ''; say(host, i18n('Bravo !')); nextTurn(); }
            function out() {
                g.alive[g.turn] = false; msg = solo ? '' : i18n('{name} s’est trompé·e et sort du jeu.', {name: name(g.turn)});
                const left = g.alive.map((a, i) => (a ? i : -1)).filter(i => i >= 0);
                if (solo || !left.length) return end();
                // le dernier en jeu gagne ; plus aucune personne en jeu : la partie s'arrête (les ordinateurs ne jouent pas entre eux)
                if (left.length === 1 || !left.some(i => !c.players[i].ai)) return end(left.length === 1 ? left[0] : -1);
                nextTurn();
            }
            function nextTurn() {
                const nx = M.next(g.alive, g.turn);
                if (nx === null) { g.len++; g.turn = g.alive.findIndex(Boolean); } else g.turn = nx;
                g.phase = 'ready'; g.status = i18n('Tour {n}', {n: g.len}); api.save(); draw();
                setTimeout(() => { if (!over() && !sh.paused && g.phase === 'ready' && host.isConnected) show(); }, Pl.calm() ? 200 : 700);
            }
            function end(w = -1) {
                sh.settle(); g.finished = true; g.phase = 'done'; token++;
                if (solo) { g.status = i18n('Suite la plus longue : {n} notes', {n: g.best[0]}); const r = recAdd('melodie', `${c.pads}-${c.speed}`, null, {v: g.best[0], label: i18n('{n} notes', {n: g.best[0]})}, {g}); if (r.newBest && r.rec?.best) msg = i18n('🏆 Nouveau record !'); }
                else { g.status = w >= 0 ? i18n('{name} a gagné', {name: name(w)}) : i18n('Égalité'); const me = c.players.findIndex(p => !p.ai); if (me >= 0) recAdd('melodie', `${c.pads}-vs`, w === me ? 'w' : 'l', null, {g}); }
                api.save(); api.sidebar(); draw();
            }
            function draw() {
                api.sub([i18n(c.look === 'formes' ? '🔷 Des formes de couleur' : '🖼 Des portraits d’ancêtres'), api.plural(c.pads, 'case'), c.sound ? '🔔' : '🔕'].join(' · '));
                const pl = c.players.map((p, i) => ({name: name(i), color: p.color, ai: p.ai, on: !over() && g.turn === i, out: !g.alive[i], score: g.best[i]}));
                const pads = Array.from({length: c.pads}, (_, i) => { const f = g.faces[i];
                    return `<button type="button" class="jml-pad ${lit === i ? 'is-lit' : ''}" data-jml="${i}" style="--mc:${cols[i]}" aria-label="${esc(f ? i18n('{name}, touche {n}', {name: f.name, n: i + 1}) : i18n('Case {n}', {n: i + 1}))}" ${g.phase === 'play' && !sh.paused ? '' : 'aria-disabled="true"'}>
                        ${f ? `${api.avatar(f, 64)}<small>${esc(f.first || f.name)}</small>` : `<span class="jml-shape" aria-hidden="true">${ML_SHAPE[i]}</span>`}${c.cb ? `<i class="jml-cb" aria-hidden="true">${ML_SHAPE[i]} ${i + 1}</i>` : `<i class="jml-k" aria-hidden="true">${i + 1}</i>`}</button>`; }).join('');
                const who = c.players[g.turn]?.ai ? i18n('L’ordinateur ({name}) répète…', {name: name(g.turn)}) : solo ? i18n('À toi : répète la suite.') : i18n('À {name} de répéter la suite.', {name: name(g.turn)});
                const status = over() ? `🏆 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc({ready: solo ? i18n('Prêt ?') : i18n('À {name} : regarde bien.', {name: name(g.turn)}), show: i18n('Regarde et écoute… ({n} notes)', {n: g.len}), play: who, ai: who}[g.phase] || g.status);
                host.innerHTML = `${sh.bar(pl)}${U().demoHtml(api, g)}<div class="goose-game-layout jmm jml ${c.cb ? 'is-cb' : ''}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}"><p class="jml-len">${esc(i18n('Suite de {n} notes', {n: g.len}))}${g.phase === 'play' ? ` · ${g.input.length} / ${g.len}` : ''}</p>
                      <div class="jml-pads" style="--n:${c.pads}" role="group" aria-label="${esc(i18n('Les cases'))}">${pads}</div>
                      ${g.phase === 'ready' && !over() && !g.started ? `<p><button type="button" class="button" data-jml-go>▶ ${esc(i18n('Commencer'))}</button></p>` : ''}
                      <p class="jmm-sr" aria-live="polite" data-jmm-live></p></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${recHtml('melodie', solo ? `${c.pads}-${c.speed}` : `${c.pads}-vs`, i18n('La mélodie à répéter'))}
                      <p class="muted jf-small">${esc(i18n('Touches 1 à {n}. Échap pause.', {n: c.pads}))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jml]').forEach(b => b.addEventListener('click', () => press(Number(b.dataset.jml)), sig));
                host.querySelector('[data-jml-go]')?.addEventListener('click', () => { g.started = true; show(); }, sig);
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            if (g.phase === 'show' || g.phase === 'ai') g.phase = 'ready';
            draw();
            if (g.started && g.phase === 'ready' && !over()) setTimeout(() => { if (host.isConnected && !sh.paused) show(); }, 500);
        },
    });

    /* ═════════ 👀 Le Kim des visages ═════════ */
    const KIM_RULES = () => `<p>${i18n('Regarde bien les portraits. Puis ils se cachent… et quelque chose change : <b>l’un disparaît</b> (dis qui), ou <b>deux échangent leur place</b> (touche les deux).')}</p>
        <ul><li>${i18n('Un point par bonne réponse. À plusieurs : chacun son tour, contre l’ordinateur si on veut.')}</li>
        <li>${i18n('« J’ai bien regardé » passe à la question avant la fin du temps.')}</li></ul><p>${i18n('Échap pause.')}</p>`;
    const KIM_MODE = [['disparait', '🫥 L’un disparaît', '✓ simple, pour les petits · ✗ —'], ['echange', '🔀 Deux échangent leur place', '✓ demande de bien retenir les places · ✗ plus dur'], ['les-deux', '🎲 L’un ou l’autre, au hasard', '✓ on ne sait pas ce qui vient · ✗ —']];
    J().register({
        key: 'kimvisages', short: 'Kim des visages', icon: '👀', label: '👀 Le Kim des visages', title: 'Le Kim des visages', eyebrow: 'LE KIM DES VISAGES',
        desc: 'Regarde 8 portraits d’ancêtres (de 4 à 16), puis l’un disparaît ou deux échangent leur place : lequel ? Pour apprendre les visages de la famille.',
        rulesHint: 'Regarde, puis trouve ce qui a changé. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les visages de la famille', fieldsTitle: 'Les portraits', unit: 'personne', minPeople: 7,
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({scope: {kind: 'all', gen: 3}, n: 8, mode: 'disparait', rounds: 5, speed: 'normal', names: true}),
        clean: c => ({...U().cleanPlayers(c), n: [4, 6, 8, 9, 12, 16].includes(Number(c.n)) ? Number(c.n) : 8, mode: KIM_MODE.some(x => x[0] === c.mode) ? c.mode : 'disparait', rounds: [3, 5, 10].includes(Number(c.rounds)) ? Number(c.rounds) : 5, speed: ['lent', 'normal', 'vite'].includes(c.speed) ? c.speed : 'normal', names: c.names !== false}),
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre de portraits'))}</span>${h.seg('n', [4, 6, 8, 9, 12, 16].map(v => [v, String(v)]), c.n)}</div>${radios('mode|Ce qui change', KIM_MODE, c.mode, h.esc)}
            ${adv(`<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Manches'))}</span>${h.seg('rounds', [[3, '3'], [5, '5'], [10, '10']], c.rounds)}</div>
              <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Temps pour regarder'))}</span>${h.seg('speed', [['lent', h.esc(i18n('Long'))], ['normal', h.esc(i18n('Normal'))], ['vite', h.esc(i18n('Court'))]], c.speed)}</div>
              <div class="jf-checks">${tog('names', c.names, '🏷 Les prénoms sous les portraits', '✓ on apprend les noms · ✗ plus facile', h)}</div>`, h)}`,
        onSeg: (k, v, c) => { if (['n', 'rounds'].includes(k)) c[k] = Number(v); if (k === 'speed') c.speed = v; },
        onChange: (t, c) => { if (onPick(t, c)) return; U().onLevel(t, c); }, playerFields: p => P().levelSelect(p),
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const e = enough(people, c.n + 3), list = photosFirst(e.list, L().rng(`${c.seed}:kim`)).slice(0, Math.max(c.n + 6, 12)), ppl = {};
            const rounds = Array.from({length: c.rounds}, (_, k) => E().kim.round(list, c.n, c.mode, `${c.seed}:${k}`));
            rounds.forEach(r => [...r.before, ...(r.choices || [])].forEach(id => { const p = list.find(x => x.id === id); if (p) ppl[id] = SNAP(p); }));
            return {rounds, ppl, demo: e.demo, k: 0, turn: 0, phase: 'ready', pick: [], ans: null, scores: c.players.map(() => 0), left: 0, ms: 0, finished: false, status: i18n('Manche {a} sur {b}', {a: 1, b: c.rounds})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), K = E().kim, solo = c.players.length === 1;
            let timer = 0, msg = '';
            const over = () => !!g.finished, name = i => U().nameOf(c, i), rd = () => g.rounds[g.k];
            const sh = Pl.shell(host, g, api, {game: 'kimvisages', title: 'Le Kim des visages', rulesHtml: KIM_RULES, canUndo: () => false, hints: () => null,
                onPause: on => { clearInterval(timer); if (!on && g.phase === 'watch') watch(true); api.save(); draw(); }});
            function watch(resume = false) {
                clearInterval(timer); g.phase = 'watch'; if (!resume) g.left = K.watch(c.n, c.speed); api.save(); draw();
                let last = Date.now();
                timer = setInterval(() => { if (!host.isConnected || sh.paused) return clearInterval(timer); const now = Date.now(); g.left -= now - last; last = now;
                    const el = host.querySelector('[data-jkm-left]'); if (el) el.textContent = String(Math.max(0, Math.ceil(g.left / 1000)));
                    if (g.left <= 0) { clearInterval(timer); hide(); } }, 200);
            }
            function hide() { clearInterval(timer); g.phase = 'hidden'; api.save(); draw(); setTimeout(() => { if (!host.isConnected || g.phase !== 'hidden') return; g.phase = 'answer'; g.pick = []; api.save(); draw(); if (c.players[g.turn].ai) aiTurn(); else host.querySelector('[data-jkm-c], [data-jkm-cell]')?.focus(); }, Pl.calm() ? 200 : 900); }
            function aiTurn() { const R = L().rng(`${c.seed}:ia:${g.k}`), ok = K.ai(rd(), c.players[g.turn].ai, c.n, R); setTimeout(() => { if (!host.isConnected || g.phase !== 'answer') return; const r = rd();
                const wrong = r.kind === 'echange' ? [r.cells[0], (r.cells[1] + 1) % c.n === r.cells[0] ? (r.cells[1] + 2) % c.n : (r.cells[1] + 1) % c.n] : (r.choices.find(x => x !== r.gone) ?? 0);
                answer(ok ? (r.kind === 'echange' ? r.cells : r.gone) : wrong); }, Pl.calm() ? 100 : 1100); }
            function answer(v) {
                if (g.phase !== 'answer' || sh.paused) return; const ok = K.check(rd(), v);
                if (ok) { g.scores[g.turn]++; tone(659, 200, 0.06); }
                g.ans = {v, ok}; g.phase = 'result'; say(host, ok ? i18n('Bonne réponse !') : i18n('Raté !')); api.save(); api.sidebar(); draw(); host.querySelector('[data-jkm-next]')?.focus();
            }
            function next() {
                g.ans = null; g.k++;
                if (g.k >= g.rounds.length) {
                    sh.settle(); g.finished = true; g.phase = 'done'; const best = Math.max(...g.scores), w = g.scores.map((s, i) => (s === best ? i : -1)).filter(i => i >= 0);
                    g.status = solo ? i18n('{a} sur {b}', {a: g.scores[0], b: g.rounds.length}) : w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: name(w[0])});
                    const me = c.players.findIndex(p => !p.ai);
                    if (solo) { const r = recAdd('kimvisages', `${c.n}-${c.mode}-${c.rounds}`, null, {v: g.scores[0], label: i18n('{a} sur {b}', {a: g.scores[0], b: g.rounds.length})}, {g}); if (r.newBest && r.rec?.best) msg = i18n('🏆 Nouveau record !'); }
                    else if (me >= 0) recAdd('kimvisages', `${c.n}-vs`, w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', null, {g});
                    api.save(); api.sidebar(); draw(); return;
                }
                if (!solo) g.turn = (g.turn + 1) % c.players.length;
                g.phase = 'ready'; g.status = i18n('Manche {a} sur {b}', {a: g.k + 1, b: g.rounds.length}); api.save(); draw();
                if (c.players[g.turn].ai) setTimeout(() => { if (host.isConnected && g.phase === 'ready') watch(); }, 600);
            }
            const face = (id, i, {btn = false, sel = false, mark = ''} = {}) => { const p = g.ppl[id];
                if (!p) return `<span class="jkm-cell is-empty" aria-label="${esc(i18n('Case vide'))}"><b aria-hidden="true">?</b></span>`;
                const inner = `${api.avatar(p, 60)}${c.names ? `<small>${esc(p.first || p.name)}</small>` : ''}`;
                return btn ? `<button type="button" class="jkm-cell ${sel ? 'is-sel' : ''} ${mark}" data-jkm-cell="${i}" aria-pressed="${sel}" aria-label="${esc(i18n('Case {n} : {name}', {n: i + 1, name: p.name}))}">${inner}</button>` : `<span class="jkm-cell ${mark}" aria-label="${esc(p.name)}">${inner}</span>`; };
            function draw() {
                const r = rd() || g.rounds[g.rounds.length - 1], cols = c.n <= 4 ? 2 : c.n <= 9 ? 3 : 4;
                api.sub([api.plural(c.n, 'portrait'), i18n((KIM_MODE.find(x => x[0] === c.mode) || KIM_MODE[0])[1])].join(' · '));
                const pl = c.players.map((p, i) => ({name: name(i), color: p.color, ai: p.ai, on: !over() && g.turn === i, score: g.scores[i]}));
                let body = '';
                const mine = !c.players[g.turn]?.ai;
                if (over()) body = `<div class="jkm-grid" style="--cols:${cols}">${r.before.map((id, i) => face(id, i)).join('')}</div>`;
                else if (g.phase === 'ready') body = `<div class="jmm-pass"><p class="jf-big">${esc(solo ? i18n('Prêt à regarder ?') : i18n('À {name} de regarder', {name: name(g.turn)}))}</p>${mine ? `<button type="button" class="button" data-jkm-go>👀 ${esc(i18n('Montrer les portraits'))}</button>` : `<p class="muted">${esc(i18n('L’ordinateur regarde…'))}</p>`}</div>`;
                else if (g.phase === 'watch') body = `<p class="jkm-top">⏳ <b data-jkm-left>${Math.max(0, Math.ceil(g.left / 1000))}</b> s · ${esc(i18n('Retiens les visages et leurs places.'))} ${mine ? `<button type="button" class="button small secondary" data-jkm-done>${esc(i18n('J’ai bien regardé'))}</button>` : ''}</p><div class="jkm-grid" style="--cols:${cols}">${r.before.map((id, i) => face(id, i)).join('')}</div>`;
                else if (g.phase === 'hidden') body = `<div class="jkm-grid is-hidden" style="--cols:${cols}" aria-label="${esc(i18n('Les portraits sont cachés'))}">${r.before.map(() => '<span class="jkm-cell is-back" aria-hidden="true">👀</span>').join('')}</div>`;
                else {
                    const res = g.phase === 'result', a = g.ans;
                    if (r.kind === 'echange') body = `<p class="jkm-top">🔀 ${esc(i18n('Deux portraits ont échangé leur place : touche les deux.'))}</p>
                        <div class="jkm-grid" style="--cols:${cols}" role="group">${r.after.map((id, i) => face(id, i, {btn: !res && mine, sel: g.pick.includes(i), mark: res && r.cells.includes(i) ? 'is-ok' : ''})).join('')}</div>
                        ${!res && mine ? `<div class="jdf-acts"><button type="button" class="button small" data-jkm-ok ${g.pick.length === 2 ? '' : 'disabled'}>✓ ${esc(i18n('Valider'))}</button></div>` : ''}`;
                    else body = `<p class="jkm-top">🫥 ${esc(i18n('Qui a disparu ?'))}</p><div class="jkm-grid" style="--cols:${cols}">${r.after.map((id, i) => face(id, i, {mark: res && i === r.cells[0] ? 'is-ok' : ''})).join('')}</div>
                        <div class="jkm-choices">${r.choices.map(id => { const p = g.ppl[id] || {name: '?'}; return `<button type="button" class="button secondary jkm-ch ${res && id === r.gone ? 'is-ok' : ''} ${res && a && Number(a.v) === id && !a.ok ? 'is-ko' : ''}" data-jkm-c="${id}" ${res || !mine ? 'disabled' : ''}>${api.avatar(p, 40)}<span>${esc(p.name)}</span></button>`; }).join('')}</div>`;
                    if (res) body += `<div class="jva-ans ${a.ok ? 'is-ok' : 'is-ko'}" role="status"><p><b>${a.ok ? `✓ ${esc(i18n('Bonne réponse !'))}` : `✗ ${esc(r.kind === 'echange' ? i18n('Raté : les deux cases vertes ont échangé leur place.') : i18n('Raté : c’était {name}.', {name: g.ppl[r.gone]?.name || '?'}))}`}</b></p>
                        <button type="button" class="button" data-jkm-next>${g.k + 1 >= g.rounds.length ? `🏁 ${esc(i18n('Voir le résultat'))}` : `▶ ${esc(i18n('Manche suivante'))}`}</button></div>`;
                }
                const status = over() ? `🏆 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(g.status);
                host.innerHTML = `${sh.bar(pl)}${U().demoHtml(api, g)}<div class="goose-game-layout jmm jkm"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="${sh.paused ? 'jp-hide' : ''}">${body}<p class="jmm-sr" aria-live="polite" data-jmm-live></p></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${recHtml('kimvisages', solo ? `${c.n}-${c.mode}-${c.rounds}` : `${c.n}-vs`, i18n('Le Kim des visages'))}
                      <p class="muted jf-small">${esc(i18n('Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('[data-jkm-go]')?.addEventListener('click', () => watch(), sig);
                host.querySelector('[data-jkm-done]')?.addEventListener('click', hide, sig);
                host.querySelector('[data-jkm-next]')?.addEventListener('click', next, sig);
                host.querySelector('[data-jkm-ok]')?.addEventListener('click', () => answer(g.pick), sig);
                host.querySelectorAll('[data-jkm-c]').forEach(b => b.addEventListener('click', () => answer(Number(b.dataset.jkmC)), sig));
                host.querySelectorAll('[data-jkm-cell]').forEach(b => b.addEventListener('click', () => { const i = Number(b.dataset.jkmCell), at = g.pick.indexOf(i); if (at >= 0) g.pick.splice(at, 1); else if (g.pick.length < 2) g.pick.push(i); draw(); host.querySelector(`[data-jkm-cell="${i}"]`)?.focus(); }, sig));
            }
            api.onCleanup(() => { clearInterval(timer); sh.settle(); sh.stop(); api.save(); });
            if (g.phase === 'watch') watch(true); else if (g.phase === 'hidden') hide(); else draw();
            if (g.phase === 'answer' && c.players[g.turn]?.ai) aiTurn();
        },
    });
})();
