/* LCNDA — 🎲 Jeux de la famille (3), 1/2 : 🧬 Quel lien de parenté ?, 🛠 Le bon métier
 * (cadre app-jeu-famille.js ; barre commune app-jeu-plateau.js ; aides LCNDA_FAMILLE2_UI d'app-jeu-famille2.js ; logique app-jeu-famille3-moteur.js, testée dans Node).
 * 🧬 existait déjà comme trésor (« 🧬 Devine le lien de parenté », heritage-tresors-lot25.js) : même calcul, mêmes mots et mêmes explications ;
 *    ici avec joueurs, ordinateurs, conseils, ↶ et record. 🛠 la question « Quel était le métier de … ? » existait dans le trésor « 📺 Le quiz du repas ».
 * Les personnes de l'arbre sont seulement LUES : jamais un vivant, une fiche confidentielle ni une fiche « respect » ;
 * arbre trop petit : une partie de démonstration avec la famille inventée (MAZAUD, LACOMBE, DURAND, VALOMBRE).
 * Les aides communes aux deux fichiers : window.LCNDA_FAMILLE3_UI.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, F = () => window.LCNDA_FAMILLE3, U = () => window.LCNDA_FAMILLE2_UI, L = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !F() || !U()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const turnOf = (g, c) => g.i % c.players.length;
    const players = (g, c, over) => c.players.map((p, i) => ({name: U().nameOf(c, i), color: p.color, ai: p.ai, on: !over && turnOf(g, c) === i, score: g.scores[i]}));
    const statusTurn = (c, turn, solo, q) => {
        const mine = !c.players[turn]?.ai;
        return solo ? q : mine ? i18n('À {name} de jouer', {name: U().nameOf(c, turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: U().nameOf(c, turn)});
    };
    /** la fin : le gagnant (ou les points seul), le record du joueur humain */
    function scoreEnd(g, c, api, game, key, lastMsg) {
        const best = Math.max(...g.scores), w = g.scores.map((s, i) => (s === best ? i : -1)).filter(i => i >= 0);
        g.finished = true;
        g.status = c.players.length === 1 ? i18n('{n} points', {n: g.scores[0]}) : w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: U().nameOf(c, w[0])});
        const me = c.players.findIndex(p => !p.ai);
        if (me >= 0 && P().records.add(game, key, c.players.length === 1 ? null : w.includes(me) ? 'w' : 'l', {v: g.scores[me], label: i18n('{n} points', {n: g.scores[me]})}, {g}).newBest) lastMsg.v = i18n('🏆 Nouveau record !');
        api.sidebar();
    }
    /** ↶ : ce qui change pendant un coup (gardé avant chaque réponse d'une personne) */
    const SNAPKEYS = ['i', 'pick', 'scores', 'removed', 'hintsLeft', 'finished', 'status', 'guess', 'shownHint'];
    const snap = g => JSON.stringify(Object.fromEntries(SNAPKEYS.map(k => [k, g[k]])));
    const QN = [[5, '5'], [10, '10'], [15, '15']];
    const cleanN = v => ([5, 10, 15].includes(Number(v)) ? Number(v) : 10);
    const nHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Questions par joueur'))}</span>${h.seg('n', QN, c.n)}</div>`;

    window.LCNDA_FAMILLE3_UI = {turnOf, players, statusTurn, scoreEnd, snap, SNAPKEYS, QN, cleanN, nHtml};

    /**
     * Un quiz à 4 réponses, à tour de rôle (personnes et ordinateurs), avec 💡 « moitié-moitié » (deux mauvaises réponses enlevées) et ↶.
     * o : {key, title, rulesHtml, question(q, g, api) → html, choices(q) → [texte], good(q), label(choice), aiPick(q, level, rand), explain(q, g, api, pick) → html, half(q, rand), recKey(c)}
     */
    function quizMount(o) {
        return function mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), solo = c.players.length === 1;
            let token = 0; const lastMsg = {v: ''};
            g.hist = g.hist || []; g.removed = g.removed || [];
            const over = () => !!g.finished, q = () => g.qs[g.i], who = () => turnOf(g, c);
            const sh = Pl.shell(host, g, api, {game: o.key, title: o.title, rulesHtml: o.rulesHtml, canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: hint, onPause: () => { api.save(); draw(); }});
            function choose(v) {
                if (g.pick || over() || sh.paused) return;
                const human = !c.players[who()]?.ai;
                if (human) { g.hist.push(snap(g)); if (g.hist.length > 40) g.hist.shift(); }
                const ok = v === o.good(q());
                g.pick = {v, ok, p: who()}; if (ok) g.scores[who()]++;
                if (g.i >= g.qs.length - 1) scoreEnd(g, c, api, o.key, o.recKey(c), lastMsg);
                api.save(); draw();
            }
            function next() { if (!g.pick || over()) return; g.i++; g.pick = null; g.removed = []; api.save(); draw(); }
            function undo() {
                if (!g.hist.length) return; token++;
                Object.assign(g, JSON.parse(g.hist.pop())); g.finished = !!g.finished; lastMsg.v = ''; api.save(); api.sidebar(); draw();
            }
            function hint() {
                if (g.pick || over() || !(g.hintsLeft > 0) || c.players[who()]?.ai || g.removed.length) return;
                g.hist.push(snap(g)); g.hintsLeft--; g.removed = o.half(q(), L().rng(c.seed + ':moitie' + g.i)); api.save(); draw();
            }
            function draw() {
                const cur = q(), turn = who(), mine = !c.players[turn]?.ai, k = g.pick;
                api.sub(i18n('Question {n} sur {total}', {n: g.i + 1, total: g.qs.length}));
                let status;
                if (over()) status = `🏆 ${esc(g.status)}`;
                else if (sh.paused) status = `⏸ ${esc(i18n('En pause'))}`;
                else if (k) status = k.ok ? `✓ ${esc(i18n('Bien vu !'))}` : `✗ ${esc(i18n('Raté…'))}`;
                else status = esc(statusTurn(c, turn, solo, i18n('À toi de répondre')));
                const good = o.good(cur);
                host.innerHTML = `${sh.bar(players(g, c, over()))}${U().demoHtml(api, g)}
                  <div class="goose-game-layout jf3"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jf3-q ${sh.paused ? 'jp-hide' : ''}">${o.question(cur, g, api)}
                      <div class="jf3-opts" role="group" aria-label="${esc(i18n('Les réponses'))}">${o.choices(cur).map(v => `<button type="button" class="button secondary jf3-opt ${k && v === good ? 'is-ok' : ''} ${k && k.v === v && !k.ok ? 'is-ko' : ''}" data-jf3-opt="${esc(v)}" ${k || over() || !mine || sh.paused || g.removed.includes(v) ? 'disabled' : ''}>${esc(g.removed.includes(v) && !k ? '—' : o.label(v))}</button>`).join('')}</div>
                      ${k ? `<div class="jf3-why" data-jf3-why>${o.explain(cur, g, api, k)}</div>` : ''}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg.v && over() ? `<p class="jp-newrec">${esc(lastMsg.v)}</p>` : ''}
                      ${k && !over() ? `<p><button type="button" class="button" data-jf3-next>${esc(i18n('Suivant ▶'))}</button></p>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut pour une nouvelle série.'))}</p>` : ''}
                      ${Pl.records.html(o.key, o.recKey(c), i18n('{n} questions', {n: c.n}))}
                      <p class="muted jf-small">${esc(i18n('↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jf3-opt]').forEach(b => b.addEventListener('click', () => choose(b.dataset.jf3Opt), sig));
                host.querySelector('[data-jf3-next]')?.addEventListener('click', next, sig);
                if (!k && !over() && !sh.paused && !mine) { const my = ++token, R = L().rng(c.seed + ':ia' + g.i); U().later(() => { if (my === token && host.isConnected && !sh.paused) choose(o.aiPick(cur, c.players[turn].ai, R)); }, 1100); }
                else if (k && !over() && c.players[k.p]?.ai) { const my = ++token; U().later(() => { if (my === token && host.isConnected && !sh.paused && g.pick) next(); }, 2200); }
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        };
    }
    window.LCNDA_FAMILLE3_UI.quizMount = quizMount;
    const common = {
        scope: true, players: {min: 1, max: 4, def: 1}, unit: 'ancêtre', playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        onChange: U().onLevel, playerFields: U().levelField,
        onSeg: (k, v, c) => { if (k === 'n') c.n = Number(v); if (k === 'hints') c.hints = Number(v); },
    };
    const startState = (c, extra) => ({...extra, i: 0, pick: null, removed: [], hist: [], hintsLeft: c.hints, scores: c.players.map(() => 0), ms: 0, finished: false, status: i18n('Partie en cours')});

    /* ═════════ 🧬 Quel lien de parenté ? ═════════ */
    const WHY = {direct: 'L’un descend directement de l’autre : on compte les générations qui les séparent.',
        fratrie: 'Ils ont les mêmes parents : frère ou sœur (un seul parent en commun : demi-frère ou demi-sœur).',
        oncle: 'D’un côté, une seule génération jusqu’à l’ancêtre commun : c’est le frère ou la sœur d’un ancêtre (oncle, tante, grand-oncle…) ou l’enfant d’un frère ou d’une sœur (neveu, nièce…).',
        cousin: 'Autant de générations des deux côtés : 2 = cousins germains (mêmes grands-parents), 3 = cousins issus de germains (mêmes arrière-grands-parents), 4 = issus d’issus de germains.',
        bretagne: 'Le cousin germain d’un parent : on dit « oncle (ou tante) à la mode de Bretagne » ; dans l’autre sens, « neveu (ou nièce) à la mode de Bretagne ».'};
    const KIN_RULES = () => `<p>${i18n('Deux ancêtres de l’arbre : <b>quel est le lien entre eux ?</b> Père, sœur, oncle, cousin germain, arrière-grand-mère… Choisis parmi 4 réponses.')}</p>
        <ul><li>${i18n('Après chaque réponse, l’explication : l’ancêtre commun le plus proche et le nombre de générations de chaque côté.')}</li>
        <li>${i18n('Une bonne réponse vaut un point. À plusieurs (ou contre l’ordinateur), chacun répond à son tour.')}</li>
        <li>${i18n('💡 enlève deux mauvaises réponses.')}</li></ul>
        <p>${i18n('↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        ...common, key: 'quellien', short: 'Quel lien ?', icon: '🧬', label: '🧬 Quel lien de parenté ?', title: 'Quel lien de parenté ?', eyebrow: 'QUEL LIEN DE PARENTÉ ?', minPeople: 4,
        desc: 'Deux ancêtres de l’arbre : sont-ils frère et sœur, oncle et neveu, cousins germains, arrière-grand-père et arrière-petit-fils ? Avec l’explication.',
        rulesHint: 'Choisis le bon lien parmi 4 réponses. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les cousins du dimanche', fieldsTitle: 'Les questions',
        defaults: () => ({n: 10, hints: 3, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...U().cleanPlayers(c), n: cleanN(c.n), hints: U().cleanHints(c.hints)}),
        fieldsHtml: (c, h) => `${nHtml(c, h)}${U().hintsHtml(c, h)}<p class="muted jf-small">${h.esc(i18n('Les liens sont calculés comme dans le trésor « Devine le lien de parenté » : l’ancêtre commun le plus proche.'))}</p>`,
        async start(c, {people, data}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const want = c.n * c.players.length;
            let pool = people, demo = false, qs = F().kin.questions(pool, data?.families || [], want, c.seed);
            if (qs.length < Math.min(want, 5)) { const D = F().demo(); pool = D.persons; demo = true; qs = F().kin.questions(pool, D.families, want, c.seed); }
            const byId = new Map(pool.map(p => [p.id, p])), ppl = {};
            qs.forEach(q => [q.a, q.b, q.anc, ...q.path].forEach(id => { if (byId.has(id)) ppl[id] = U().SNAP(byId.get(id)); }));
            return startState(c, {qs, ppl, demo});
        },
        mount: quizMount({
            key: 'quellien', title: 'Quel lien de parenté ?', rulesHtml: KIN_RULES, recKey: c => `n${c.n}`,
            question: (q, g, api) => { const a = g.ppl[q.a], b = g.ppl[q.b];
                return `<div class="jf3-two">${U().pcard(api, a, {size: 64, sub: U().life(a)})}${U().pcard(api, b, {size: 64, sub: U().life(b)})}</div><p class="jf-big jf3-ask">${api.esc(i18n('{b} est… de {a} ?', {a: a.name, b: b.name}))}</p>`; },
            choices: q => q.choices, good: q => q.term, label: v => i18n(v),
            aiPick: (q, level, R) => F().kin.aiPick(q, level, R),
            half: (q, R) => L().shuffle(q.choices.filter(x => x !== q.term), R).slice(0, 2),
            explain: (q, g, api, k) => { const a = g.ppl[q.a], b = g.ppl[q.b], anc = g.ppl[q.anc], esc = api.esc, nm = id => (g.ppl[id] ? g.ppl[id].name : '🔒');
                const up = q.path.slice(0, q.da + 1).map(nm).join(' → '), down = q.path.slice(q.da + 1).map(id => ' ← ' + nm(id)).join('');
                return `<p><b>${esc(k.ok ? i18n('Bonne réponse !') : i18n('Non : {b} est {t} de {a}.', {a: a.name, b: b.name, t: i18n(q.term)}))}</b></p>
                    <p>${esc(i18n('L’ancêtre commun le plus proche : {anc}. On remonte de {da} génération(s) depuis {a}, et de {db} depuis {b}.', {anc: anc ? anc.name : '🔒', da: String(q.da), db: String(q.db), a: a.first || a.name, b: b.first || b.name}))}</p>
                    <p>${esc(i18n(WHY[q.why]))}</p><p class="jf-small jf3-path">${esc(up + down)}</p>`; },
        }),
    });

    /* ═════════ 🛠 Le bon métier ═════════ */
    const JOB_RULES = () => `<p>${i18n('Un ancêtre de l’arbre : <b>quel était son métier ?</b> Choisis parmi 4 métiers, tous pris dans l’arbre.')}</p>
        <ul><li>${i18n('Une bonne réponse vaut un point. À plusieurs (ou contre l’ordinateur), chacun répond à son tour.')}</li>
        <li>${i18n('💡 enlève deux mauvaises réponses.')}</li></ul>
        <p>${i18n('↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        ...common, key: 'bonmetier', short: 'Le bon métier', icon: '🛠', label: '🛠 Le bon métier', title: 'Le bon métier', eyebrow: 'LE BON MÉTIER', minPeople: 4,
        desc: 'Laboureur, tisserand, meunier ou instituteur ? Retrouve le métier d’un ancêtre parmi quatre métiers de l’arbre.',
        rulesHint: 'Choisis le bon métier parmi 4 réponses. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les métiers d’autrefois', fieldsTitle: 'Les questions',
        defaults: () => ({n: 10, hints: 3, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...U().cleanPlayers(c), n: cleanN(c.n), hints: U().cleanHints(c.hints)}),
        usable: people => people.filter(p => F().metier.key(p.job)).length,
        fieldsHtml: (c, h) => `${nHtml(c, h)}${U().hintsHtml(c, h)}<p class="muted jf-small">${h.esc(i18n('Il faut au moins 4 métiers différents dans l’arbre (sinon : une partie de démonstration).'))}</p>`,
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const want = c.n * c.players.length;
            let pool = people, demo = false, qs = F().metier.questions(pool, want, c.seed);
            if (qs.length < Math.min(want, 5)) { pool = F().demo().persons; demo = true; qs = F().metier.questions(pool, want, c.seed); }
            const byId = new Map(pool.map(p => [p.id, p])), ppl = {};
            qs.forEach(q => { ppl[q.id] = U().SNAP(byId.get(q.id)); });
            return startState(c, {qs, ppl, demo});
        },
        mount: quizMount({
            key: 'bonmetier', title: 'Le bon métier', rulesHtml: JOB_RULES, recKey: c => `n${c.n}`,
            question: (q, g, api) => { const p = g.ppl[q.id];
                return `<div class="jf3-one">${api.avatar(p, 84)}<b>${api.esc(p.name)}</b><small>${api.esc([U().life(p), p.btown].filter(Boolean).join(' · '))}</small></div><p class="jf-big jf3-ask">${api.esc(i18n('Quel était le métier de {name} ?', {name: p.name}))}</p>`; },
            choices: q => q.choices, good: q => q.job, label: v => v,
            aiPick: (q, level, R) => F().metier.aiPick(q, level, R),
            half: (q, R) => F().metier.half(q, R),
            explain: (q, g, api, k) => (k.ok ? '' : `<p><b>${api.esc(i18n('C’était : {v}', {v: q.job}))}</b></p>`),
        }),
    });
})();
