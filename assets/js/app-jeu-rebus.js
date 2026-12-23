/* LCNDA — 🔣 Rébus des noms et des villages, à l'écran (groupe « dés et rébus » ; Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; aides des jeux de mots app-jeu-mots.js ; moteur app-jeu-rebus-moteur.js, testé dans Node).
 * Existait déjà sur papier : le trésor « 🧩 Le rébus des prénoms » (lot 21 quater) ; sa découpe (un dessin par lettre) est reprise
 * (ext.L21qb.rebus), pas refaite. Ici : les prénoms, les noms de famille et les villages de l'arbre (jamais un vivant ni une fiche
 * confidentielle), et des rébus de tous les jours qui se lisent à voix haute. On tape la réponse ; les indices viennent un à un.
 * Seul, à plusieurs sur le même écran ou contre l'ordinateur. Rien n'est écrit dans la base : la partie se garde dans ce navigateur.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, E = () => window.LCNDA_REBUS, U = () => window.LCNDA_JEUX_MOTS_UI;
    const Mo = () => window.LCNDA_MOTS, Lg = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !E() || !U()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const KINDS = [['last', '🏷 Noms'], ['places', '📍 Lieux'], ['first', '👤 Prénoms'], ['gen', '🔊 Rébus de tous les jours']];
    const snapOf = (g, keys) => JSON.stringify(Object.fromEntries(keys.map(k => [k, g[k]])));
    const famWords = (people, c) => { try { return Mo() ? Mo().words(people, c.kinds.filter(k => k !== 'gen'), {min: 3, max: 10}) : []; } catch (_) { return []; } };
    const RULES = () => `<p>${i18n('Un rébus, ce sont des dessins qui cachent un mot. Il y en a de deux sortes :')}</p>
        <ul><li>${i18n('<b>Les noms et les villages de la famille</b> : prends la <b>première lettre</b> du mot de chaque dessin (🐝 abeille → A). Une lettre sans dessin reste écrite. Les dessins se lisent en français.')}</li>
        <li>${i18n('<b>Les rébus de tous les jours</b> : dis les dessins <b>à voix haute</b>, les sons font le mot (🐱 chat + 💧 eau = château).')}</li>
        <li>${i18n('Tape ta réponse (les accents et les majuscules ne comptent pas). Trois essais par rébus.')}</li>
        <li>${i18n('<b>Indices</b>, un à un : le nombre de lettres, puis le mot de chaque dessin. Un rébus trouvé sans indice vaut 5 points, un point de moins par indice (au moins 1).')}</li>
        <li>${i18n('<b>À plusieurs</b> : chacun son rébus, à son tour. L’ordinateur joue aussi, plus ou moins fort selon son niveau. Jamais de vivant ni de fiche confidentielle.')}</li></ul>`;
    J().register({
        key: 'rebus', short: 'Rébus', icon: '🔣', label: '🔣 Rébus des noms et des villages', title: 'Rébus des noms et des villages', eyebrow: 'RÉBUS',
        desc: 'Des dessins qui cachent les noms, les villages et les prénoms de la famille, et des rébus de tous les jours (🐱 + 💧 = château) : tape la réponse, les indices viennent un à un. Seul, à plusieurs ou contre l’ordinateur.',
        rulesHint: 'Tape la réponse ; les indices viennent un à un. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les rébus de la veillée', fieldsTitle: 'Les rébus', unit: 'rébus possible', unitP: 'rébus possibles', minPeople: 3,
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        defaults: () => ({kinds: ['last', 'places', 'first', 'gen'], count: 5, scope: {kind: 'all', gen: 3}}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); const k = (Array.isArray(c.kinds) ? c.kinds : []).filter(x => KINDS.some(y => y[0] === x)); return {...c, kinds: k.length ? [...new Set(k)] : ['last', 'places', 'first', 'gen'], count: [3, 5, 10].includes(Number(c.count)) ? Number(c.count) : 5}; },
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les mots'))}</span><div class="jf-checks jmo-kinds">${KINDS.map(([k, l]) => h.toggle(`data-jrb-k="${k}"`, c.kinds.includes(k), i18n(l))).join('')}</div></div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Rébus par joueur'))}</span>${h.seg('count', [[3, '3'], [5, '5'], [10, '10']], c.count)}</div>
            <p class="muted jf-small">${h.esc(i18n('Le rébus existe aussi sur papier, à imprimer : ✨ Trésors, « 🧩 Le rébus des prénoms ».'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'count') c.count = Number(v); },
        onChange(t, c) {
            if (t.matches('[data-jrb-k]')) { const k = t.dataset.jrbK; if (t.checked && !c.kinds.includes(k)) c.kinds.push(k); if (!t.checked) { if (c.kinds.length <= 1) t.checked = true; else c.kinds = c.kinds.filter(x => x !== k); } }
            if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value);
        },
        playerFields: p => P().levelSelect(p),
        usable: (people, c) => { try { return E().build(famWords(people, c), c.kinds, 999, 'n').length; } catch (_) { return 0; } },
        async start(c, {people}, prev) {
            const e = U().noHuman(c); if (e) return e;
            let list;
            try { list = E().build(famWords(people, c), c.kinds, c.count * c.players.length, c.seed); } catch (_) { list = []; }
            if (!list.length) return {error: i18n('Aucun rébus possible avec ces réglages : ajoute les rébus de tous les jours.')};
            const N = c.players.length;
            return {list, k: 0, hints: 0, tries: 0, phase: 'ask', got: -1, gave: 0, scores: Array(N).fill(0), wins: prev?.wins?.length === N ? prev.wins : Array(N).fill(0),
                hist: [], aiNames: await U().aiNames(c), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('Rébus {a} sur {b}', {a: 1, b: list.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), M = E(), N = c.players.length;
            const human = i => !c.players[i]?.ai, nameOf = i => U().nameOf(g, i);
            let token = 0, busy = false, flash = '', draft = '';
            const over = () => !!g.finished, cur = () => g.list[g.k], turn = () => g.k % N;
            const KEYS = ['k', 'hints', 'tries', 'phase', 'got', 'gave', 'scores', 'wins', 'finished', 'status', 'winners'];
            const snap = () => { g.hist = [...g.hist, snapOf(g, KEYS)].slice(-60); };
            const canAct = () => !over() && g.phase === 'ask' && human(turn()) && !busy && !sh.paused;
            const sh = Pl.shell(host, g, api, {game: 'rebus', title: i18n('Rébus des noms et des villages'), rulesHtml: RULES,
                canUndo: () => g.hist.length > 0, hints: () => (!over() && g.phase === 'ask' && human(turn()) ? M.maxHints(cur()) - g.hints : null), onUndo: undo, onHint: hint,
                onPause: () => { api.save(); draw(); }});
            function undo() { const s = g.hist.pop(); if (!s) return; token++; busy = false; Object.assign(g, {winners: undefined}, JSON.parse(s)); flash = ''; draft = ''; api.save(); api.sidebar(); draw(); }
            function hint() { if (!canAct() || g.hints >= M.maxHints(cur())) return; snap(); g.hints++; flash = ''; api.save(); draw(); }
            function finish() {
                sh.settle(); g.finished = true; g.status = i18n('Partie terminée');
                const top = Math.max(...g.scores), w = g.scores.map((s, i) => (s === top ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
            }
            function done(who, pts) {
                g.phase = 'done'; g.got = who; if (who >= 0) g.scores[who] += pts; g.gave = pts;
                if (g.k + 1 >= g.list.length) finish(); api.save(); api.sidebar(); draw();
            }
            function propose(txt) {
                if (!canAct() || !String(txt).trim()) return; snap();
                if (M.ok(cur(), txt)) { draft = ''; flash = ''; done(turn(), M.points(g.hints)); return; }
                g.tries++; draft = '';
                if (g.tries >= 3) { flash = i18n('Trois essais : voici la réponse.'); done(-1, 0); return; }
                flash = i18n('Ce n’est pas ça. Encore {n} essais.', {n: 3 - g.tries}); api.save(); draw();
            }
            function giveUp() { if (!canAct()) return; snap(); flash = ''; done(-1, 0); }
            function next() { if (g.phase !== 'done' || over()) return; snap(); g.k++; g.hints = 0; g.tries = 0; g.got = -1; g.gave = 0; g.phase = 'ask'; flash = ''; g.status = i18n('Rébus {a} sur {b}', {a: g.k + 1, b: g.list.length}); api.save(); draw(); }
            function maybeAI() {
                if (over() || sh.paused || busy || g.phase !== 'ask' || human(turn())) return;
                busy = true; const my = ++token, lvl = c.players[turn()].ai, R = Lg().rng(`${c.seed}:${g.round}:${g.k}:ia`);
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return; busy = false; if (sh.paused) { draw(); return; }
                    const h = Math.floor(R() * 3); g.hints = h;
                    if (M.ai(cur(), lvl, h, R)) done(turn(), M.points(h)); else { flash = i18n('{name} donne sa langue au chat.', {name: nameOf(turn())}); done(-1, 0); }
                }, Pl.calm() ? 80 : 1600);
            }
            function card() {
                const r = cur(), all = g.phase === 'done', shown = new Set();
                for (let k = 2; k <= g.hints; k++) { const h = M.hint(r, k); if (h?.kind === 'pic') shown.add(h.i); }
                const pics = r.pics.map((p, i) => (p.e
                    ? `<li class="jrb-pic"><span class="jrb-e" aria-label="${esc(i18n('un dessin'))}">${esc(p.e)}</span><small data-i18n-off lang="fr">${shown.has(i) || all ? esc(p.w) : '&nbsp;'}</small></li>`
                    : `<li class="jrb-pic is-letter"><span class="jrb-l">${esc(p.l)}</span><small>&nbsp;</small></li>`)).join(r.type === 'sons' ? '<li class="jrb-plus" aria-hidden="true">+</li>' : '');
                const how = r.type === 'sons' ? i18n('Dis les dessins à voix haute : les sons font le mot.') : i18n('Prends la première lettre de chaque dessin.');
                const what = {first: i18n('un prénom de la famille'), last: i18n('un nom de famille'), places: i18n('un lieu de la famille'), gen: i18n('un mot de tous les jours')}[r.kind] || '';
                const blanks = g.hints >= 1 || all ? `<div class="jmo-word" aria-label="${esc(api.plural(r.l.length, 'lettre'))}">${[...r.l].map(x => `<span>${all ? x : '&nbsp;'}</span>`).join('')}</div>` : '';
                return `<div class="jrb-card"><p class="jrb-what"><b>${esc(what)}</b> · ${esc(how)}</p><ol class="jrb-pics ${r.type === 'sons' ? 'is-sons' : ''}">${pics}</ol>${blanks}
                    ${g.hints >= 1 && !all ? `<p class="muted jf-small">${esc(i18n('Indices : {n}', {n: g.hints}))} · ${esc(api.plural(r.l.length, 'lettre'))}</p>` : ''}</div>`;
            }
            function mainHtml() {
                const r = cur(); if (!r) return '';
                const who = turn();
                if (g.phase === 'done') {
                    const w = r.kind === 'gen' ? '' : U().whoLine(r);
                    return `${card()}<p class="jf-big">${g.got >= 0 ? `✓ ${esc(i18n('{name} trouve « {w} » (+{n})', {name: nameOf(g.got), w: r.w, n: g.gave}))}` : `${esc(i18n('La réponse : {w}', {w: r.w}))}`}</p>${w ? `<p class="muted jf-small">${esc(w)}</p>` : ''}
                        ${over() ? '' : `<div class="jmo-acts"><button type="button" class="button" data-jrb-next>▶ ${esc(i18n('Rébus suivant'))}</button></div>`}`;
                }
                if (!human(who)) return `${card()}<p class="jf-big">${esc(i18n('{name} réfléchit…', {name: nameOf(who)}))}</p>`;
                const max = M.maxHints(r) - g.hints;
                return `${card()}<form class="jm3-form jrb-form" data-jrb-form><label>${esc(i18n('La réponse de {name}', {name: nameOf(who)}))}<input name="a" value="${esc(draft)}" autocomplete="off" spellcheck="false" maxlength="40"></label>
                    <div class="jmo-acts"><button type="submit" class="button small">✓ ${esc(i18n('Proposer'))}</button><button type="button" class="button small secondary" data-jrb-hint ${max > 0 ? '' : 'disabled'}>💡 ${esc(i18n('Un indice', {ctx: 'exercice'}))} (${max})</button><button type="button" class="button small secondary" data-jrb-give>🙈 ${esc(i18n('Je donne ma langue au chat'))}</button></div></form>`;
            }
            function draw() {
                const fin = over(), w = g.winners || [];
                api.sub(i18n('Rébus {a} sur {b}', {a: Math.min(g.k + 1, g.list.length), b: g.list.length}));
                const msg = fin ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(w[0]), pts: api.plural(g.scores[w[0]], 'point')}) : i18n('Égalité à {pts} !', {pts: api.plural(Math.max(...g.scores), 'point')})) : i18n('{n} points', {n: g.scores[0]})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : N > 1 ? i18n('Au tour de {name}', {name: nameOf(turn())}) : g.status;
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nameOf(i), color: pl.color, ai: pl.ai, on: !fin && N > 1 && turn() === i, score: g.scores[i]})))}
                  <div class="goose-game-layout jmo jm3 jrb"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="jm3-main ${sh.paused ? 'jp-hide' : ''}">${mainHtml()}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="jf-small" role="status">${esc(flash)}</p>` : ''}
                      ${fin ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une nouvelle partie avec les mêmes réglages.'))}</p>` : ''}
                      <p class="muted jf-small">${esc(i18n('Sans indice : 5 points ; un point de moins par indice.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('[data-jrb-next]')?.addEventListener('click', next, sig);
                host.querySelector('[data-jrb-hint]')?.addEventListener('click', hint, sig);
                host.querySelector('[data-jrb-give]')?.addEventListener('click', giveUp, sig);
                const f = host.querySelector('[data-jrb-form]');
                if (f) { f.elements.a.addEventListener('input', e => { draft = e.target.value; }, sig); f.addEventListener('submit', e => { e.preventDefault(); propose(f.elements.a.value); }, sig); }
                if (!fin && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
