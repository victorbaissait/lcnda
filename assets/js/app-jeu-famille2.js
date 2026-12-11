/* LCNDA — 🎲 Jeux de la famille (2), 1/2 : 🃏 Jeu des 7 familles des ancêtres, 🎱 Loto des ancêtres, 📍 Où est-il né ?
 * (cadre app-jeu-famille.js ; barre commune app-jeu-plateau.js ; logique app-jeu-famille2-moteur.js, testée dans Node).
 * Les personnes de l'arbre sont seulement LUES (mode_simple_data, et la carte des naissances « map » pour les lieux) : jamais un vivant,
 * une fiche confidentielle ni une fiche « respect ». Arbre trop petit : une partie de démonstration avec une famille inventée.
 * 🃏 Les familles sont choisies comme « 👪 parents / enfants : 7 familles de l'arbre » (les dominos, app-jeu-dominos.js) : un couple et ses enfants.
 * 🎱 Le loto suit le trésor « 🎱 Le loto des prénoms » (heritage-tresors-jeux2.js : grilles différentes, même forme) ; ici on joue à l'écran.
 * 📍 La carte : seulement les tuiles hors ligne de l'app (offlineTileUrl, comme l'enquête photo), jamais un serveur de tuiles extérieur.
 * Les aides communes aux deux fichiers : window.LCNDA_FAMILLE2_UI.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, F = () => window.LCNDA_FAMILLE2, L = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !F()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = [[0, 'Aucun'], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const hintsHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS.map(([v, t]) => [v, h.esc(i18n(t))]), c.hints)}</div>`;
    const SNAP = p => ({id: p.id, first: p.first || '', last: p.last || '', name: p.name || '', g: p.g || 'u', photo: p.photo || '', by: p.by || 0, dy: p.dy || 0, btown: p.btown || '', dtown: p.dtown || '', job: p.job || ''});
    const DEMO_NOTE = () => i18n('🎭 Partie de démonstration : l’arbre n’a pas encore assez de personnes pour ce jeu (sans les vivants ni les fiches confidentielles). Les noms sont inventés : MAZAUD, LACOMBE, DURAND, VALOMBRE.');
    const demoHtml = (api, g) => (g.demo ? `<p class="jf2-demo jf-small">${api.esc(DEMO_NOTE())}</p>` : '');
    const life = p => (p.by || p.dy ? `${p.by || '?'} – ${p.dy || '?'}` : '');
    /** l'ordinateur ou une personne ; le nom d'un joueur */
    const nameOf = (c, i) => c.players[i]?.name || i18n('Joueur {n}', {n: i + 1});
    const humanOf = (c, i) => !c.players[i]?.ai;
    const aiLevel = c => c.players.map(p => p.ai).find(Boolean) || '';
    const levelField = p => P().levelSelect(p);
    const onLevel = (t, c) => { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); };
    const cleanPlayers = c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return c; };
    /** une petite carte de personne : portrait, nom, dates */
    const pcard = (api, p, {size = 40, sub = '', cls = ''} = {}) => `<span class="jf2-p ${cls}">${api.avatar(p, size)}<span class="jf2-p-t"><b>${api.esc(p.name)}</b>${sub ? `<small>${api.esc(sub)}</small>` : ''}</span></span>`;
    /** l'ordinateur joue un peu plus tard (sauf « Réduire les animations ») */
    const later = (fn, ms) => setTimeout(fn, P().calm() ? 20 : ms);

    window.LCNDA_FAMILLE2_UI = {SNAP, DEMO_NOTE, demoHtml, life, nameOf, humanOf, aiLevel, levelField, onLevel, cleanPlayers, pcard, later, hintsHtml, cleanHints};

    /* ═════════ 🃏 Jeu des 7 familles des ancêtres ═════════ */
    const FAM_COLORS = ['#f3c6c0', '#c4dcf5', '#c9ecc9', '#f7e3a6', '#dccbf5', '#bfe9e2', '#f6d2b0'];
    const roleOf = m => i18n(m.role === 'p' ? (m.g === 'f' ? 'La mère' : 'Le père') : (m.g === 'f' ? 'La fille' : 'Le fils'));
    const SEPT_RULES = () => `<p>${i18n('Chaque <b>famille</b> est un couple de l’arbre et ses enfants (au plus 6 cartes). Le but : réunir le plus de familles complètes.')}</p>
        <ul><li>${i18n('À ton tour, demande à un autre joueur une carte qui te manque, d’une famille dont tu as déjà au moins une carte.')}</li>
        <li>${i18n('S’il l’a, il te la donne et tu rejoues. Sinon : « Pioche ! ». Si tu tires justement la carte demandée (« Bonne pioche ! »), tu rejoues ; sinon, c’est au suivant.')}</li>
        <li>${i18n('Une famille complète est posée devant toi. Quand toutes les familles sont posées, celui qui en a le plus gagne.')}</li></ul>
        <p>${i18n('<b>Jouer</b> : touche une carte grisée (celle qui te manque), puis le joueur à qui la demander. À plusieurs sur le même écran, les autres détournent les yeux. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'septfamilles', short: '7 familles', icon: '🃏', label: '🃏 Jeu des 7 familles des ancêtres', title: 'Jeu des 7 familles des ancêtres', eyebrow: '7 FAMILLES',
        desc: 'Le jeu des 7 familles avec les couples de l’arbre et leurs enfants : « Dans la famille MAZAUD, je voudrais la fille ! ». Contre l’ordinateur ou entre vous.',
        rulesHint: 'Demande une carte qui te manque ; si l’autre ne l’a pas : pioche ! Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les familles du dimanche', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 4, def: 2},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({hints: 3}),
        clean: c => ({...cleanPlayers(c), hints: cleanHints(c.hints)}),
        fieldsHtml: (c, h) => `${hintsHtml(c, h)}<p class="muted jf-small">${h.esc(i18n('Les familles sont tirées de l’arbre comme les dominos « parents et enfants » : un couple et ses enfants, sans les vivants ni les fiches confidentielles.'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'hints') c.hints = Number(v); },
        onChange: onLevel, playerFields: levelField,
        async start(c, src, prev) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            let fams = [], demo = false;
            try { const d = await J().loadData(); fams = F().families(L().pool(d, {scope: 'all'}), d.families, c.seed); } catch (_) {}
            if (fams.length < 4) { const D = F().demo(); fams = F().families(D.persons, D.families, c.seed); demo = true; }
            fams = fams.map(f => ({label: f.label, last: f.last, members: f.members.map(m => ({...SNAP(m), role: m.role}))}));
            const R = L().rng(c.seed + ':sept' + (prev ? (prev.round || 1) : ''));
            const s = F().sept.create(fams.map(f => f.members.length), c.players.length, R);
            return {fams, s, demo, hist: [], hintsLeft: c.hints, round: (prev?.round || 0) + 1, seen: -1, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), S = F().sept, n = c.players.length;
            const human = i => humanOf(c, i), humans = c.players.map((_, i) => i).filter(human);
            let sel = null, hint = null, busy = false, token = 0, lastMsg = '';
            const over = () => !!g.s.over;
            const sh = Pl.shell(host, g, api, {
                game: 'septfamilles', title: 'Jeu des 7 familles des ancêtres', rulesHtml: SEPT_RULES,
                canUndo: () => g.hist.length > 0 && !busy, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
            });
            const cardName = card => { const f = g.fams[S.fam(card)], m = f.members[S.mem(card)]; return m ? `${m.first} ${f.last}` : ''; };
            const famName = f => i18n('Famille {name}', {name: `${g.fams[f].last} (${g.fams[f].label})`});
            const viewer = () => (human(g.s.turn) ? g.s.turn : humans[0]);
            const veiled = () => humans.length > 1 && !over() && human(g.s.turn) && g.seen !== g.s.turn;
            const say = r => {
                if (!r) return '';
                const who = nameOf(c, r.p), card = cardName(r.c), role = roleOf(g.fams[S.fam(r.c)].members[S.mem(r.c)]);
                const ask = r.to >= 0 ? i18n('{name} demande à {other} : « {role}, {card} ».', {name: who, other: nameOf(c, r.to), role, card}) : i18n('{name} demande à la pioche : « {role}, {card} ».', {name: who, role, card});
                const res = r.got ? i18n('Il l’a !') : r.lucky ? i18n('Bonne pioche !') : r.drew != null ? i18n('Pioche !') : i18n('Pas de chance, la pioche est vide.');
                return `${ask} ${res}${r.laid.length ? ' ' + r.laid.map(f => i18n('{name} pose la {fam}.', {name: who, fam: famName(f)})).join(' ') : ''}`;
            };
            function end() {
                sh.settle(); g.finished = true; const w = g.s.winners;
                g.status = w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: nameOf(c, w[0])});
                const ai = aiLevel(c);
                if (ai && humans.length === 1) { const me = humans[0], r = Pl.records.add('septfamilles', `ia-${ai}`, w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', {v: g.s.done[me].length, label: api.plural(g.s.done[me].length, 'famille')}, {g}); if (r.newBest && w.includes(me)) lastMsg = i18n('🏆 Nouveau record !'); }
                api.save(); api.sidebar();
            }
            function act(a) {
                if (!a || over()) return;
                sh.settle(); hint = null; sel = null;
                if (human(g.s.turn)) { g.hist.push(JSON.stringify(g.s)); if (g.hist.length > 80) g.hist.shift(); }
                const r = S.ask(g.s, g.s.turn, a.to, a.c); if (!r) { g.hist.pop(); return; }
                g.last = say(r);
                if (g.s.over) end(); else { g.status = i18n('Au tour de {name}', {name: nameOf(c, g.s.turn)}); api.save(); }
                draw();
            }
            function undo() {
                if (!g.hist.length || busy) return; token++;
                g.s = JSON.parse(g.hist.pop()); g.finished = false; g.last = ''; sel = null; hint = null; g.seen = g.s.turn; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function giveHint() {
                if (over() || busy || !(g.hintsLeft > 0) || !human(g.s.turn)) return;
                const a = S.ai(g.s, g.s.turn, 'difficile', () => 0.5); if (!a) return;
                g.hintsLeft--; hint = a; sel = a.c; api.save(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || human(g.s.turn) || busy) return;
                busy = true; const my = ++token, R = L().rng(c.seed + ':ia' + g.s.log.length);
                later(() => { busy = false; if (my !== token || !host.isConnected || sh.paused) return; act(S.ai(g.s, g.s.turn, c.players[g.s.turn].ai, R)); }, 900);
            }
            function handHtml(p) {
                const mine = g.s.hands[p], fams = [...new Set(mine.map(S.fam))].sort((a, b) => a - b), mayAsk = !over() && !busy && !sh.paused && g.s.turn === p && human(p);
                if (!fams.length) return `<p class="muted">${esc(i18n('Plus de carte en main.'))}</p>`;
                return fams.map(f => {
                    const F_ = g.fams[f];
                    return `<div class="jf2-fam" style="--fc:${FAM_COLORS[f % 7]}"><p class="jf2-fam-h">${esc(famName(f))} <small>${esc(i18n('{a} sur {b}', {a: mine.filter(x => S.fam(x) === f).length, b: F_.members.length}))}</small></p><div class="jf2-cards">${F_.members.map((m, k) => {
                        const card = f * 10 + k, have = mine.includes(card);
                        return have ? `<span class="jf2-card">${api.avatar(m, 44)}<b>${esc(m.first)}</b><small>${esc(roleOf(m))}</small></span>`
                            : `<button type="button" class="jf2-card is-miss ${sel === card ? 'is-sel' : ''} ${hint?.c === card ? 'is-hint' : ''}" data-sf-card="${card}" ${mayAsk ? '' : 'disabled'} aria-pressed="${sel === card}" title="${esc(i18n('Demander {role} ({name})', {role: roleOf(m), name: `${m.first} ${F_.last}`}))}">${api.avatar(m, 44)}<b>${esc(m.first)}</b><small>${esc(roleOf(m))}</small></button>`;
                    }).join('')}</div></div>`;
                }).join('');
            }
            function draw() {
                const s = g.s, me = viewer(), mayAsk = !over() && !busy && !sh.paused && s.turn === me && human(me);
                api.sub([i18n('Partie {n}', {n: g.round || 1}), api.plural(g.fams.length, 'famille'), i18n('Pioche : {n}', {n: s.pile.length})].join(' · '));
                const players = c.players.map((p, i) => ({name: nameOf(c, i), color: p.color, ai: p.ai, on: !over() && s.turn === i, score: s.done[i].length, extra: `<small>🂠 ${s.hands[i].length}</small>`}));
                if (veiled()) {
                    host.innerHTML = `${sh.bar(players)}${demoHtml(api, g)}<div class="jf2-veil jp-veil"><p class="jf-big">🙈 ${esc(i18n('{name}, à toi : que les autres détournent les yeux.', {name: nameOf(c, s.turn)}))}</p>${g.last ? `<p class="jf-small">${esc(g.last)}</p>` : ''}<button type="button" class="button" data-sf-lift>👀 ${esc(i18n('Je suis {name} : voir mes cartes', {name: nameOf(c, s.turn)}))}</button></div>`;
                    sh.bind(); host.querySelector('[data-sf-lift]')?.addEventListener('click', () => { g.seen = s.turn; api.save(); draw(); }, {signal: api.signal});
                    return;
                }
                const targets = sel != null && mayAsk ? [...new Set(S.asks(s, me).filter(a => a.c === sel).map(a => a.to))] : [];
                let msg;
                if (over()) msg = `🏆 ${esc(g.status)}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else msg = esc(human(s.turn) ? i18n('À {name} de jouer', {name: nameOf(c, s.turn)}) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(c, s.turn)}));
                host.innerHTML = `${sh.bar(players)}${demoHtml(api, g)}
                  <div class="goose-game-layout jf2"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}"><p class="jf-lab">${esc(humans.length > 1 ? i18n('Les cartes de {name}', {name: nameOf(c, me)}) : i18n('Mes cartes'))}</p><div class="jf2-hand">${handHtml(me)}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${g.last ? `<p class="jf-small jpe-news" data-sf-news>${esc(g.last)}</p>` : ''}
                      ${hint && mayAsk ? `<p class="jpy-hint">💡 ${esc(i18n('Demande « {role}, {card} » à {other}.', {role: roleOf(g.fams[S.fam(hint.c)].members[S.mem(hint.c)]), card: cardName(hint.c), other: hint.to >= 0 ? nameOf(c, hint.to) : i18n('la pioche')}))}</p>` : ''}
                      ${mayAsk ? (sel == null ? `<p class="jf-small">${esc(i18n('Touche une carte grisée : celle qui te manque.'))}</p>` : `<p class="jf-small">${esc(i18n('« {role}, {card} » : à qui la demander ?', {role: roleOf(g.fams[S.fam(sel)].members[S.mem(sel)]), card: cardName(sel)}))}</p><div class="jdf-acts">${targets.map(to => `<button type="button" class="button small" data-sf-to="${to}">${esc(to >= 0 ? i18n('Demander à {name}', {name: nameOf(c, to)}) : i18n('Demander à la pioche'))}</button>`).join('')}</div>`) : ''}
                      <p class="jf-lab jf-small">${esc(i18n('Les familles posées'))}</p>
                      <ul class="jf2-done">${c.players.map((p, i) => `<li><b style="color:${esc(p.color)}">${esc(nameOf(c, i))}</b> : ${s.done[i].length ? s.done[i].map(f => esc(`${g.fams[f].last} (${g.fams[f].label})`)).join(', ') : '—'}</li>`).join('')}</ul>
                      ${aiLevel(c) && humans.length === 1 ? Pl.records.html('septfamilles', `ia-${aiLevel(c)}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel(c)], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-sf-card]').forEach(b => b.addEventListener('click', () => { sel = Number(b.dataset.sfCard); draw(); host.querySelector('[data-sf-to]')?.focus(); }, sig));
                host.querySelectorAll('[data-sf-to]').forEach(b => b.addEventListener('click', () => { const to = Number(b.dataset.sfTo); if (sel != null) act({to, c: sel}); }, sig));
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 🎱 Loto des ancêtres ═════════ */
    const LOTO_KINDS = [['prenom', 'Prénoms'], ['portrait', 'Portraits'], ['annee', 'Années de naissance']];
    const LOTO_RULES = () => `<p>${i18n('Chaque joueur a un ou plusieurs <b>cartons</b> remplis avec les ancêtres : leurs prénoms, leurs portraits ou leurs années de naissance. Tous les cartons sont différents.')}</p>
        <ul><li>${i18n('« 🎱 Tirer » sort un ancêtre au hasard : on le montre en grand, avec ceux qui portent ce prénom ou sont nés cette année-là.')}</li>
        <li>${i18n('Coche la case quand elle est tirée (ou laisse l’app cocher pour toi). Les ordinateurs cochent tout seuls… et le facile oublie parfois.')}</li>
        <li>${i18n('Le premier qui a une ligne complète (une <b>quine</b>) ou tout son carton (<b>carton plein</b>), selon la règle choisie, gagne.')}</li></ul>
        <p>${i18n('↶ (⌘Z) annule le dernier tirage, Échap pause.')}</p>`;
    J().register({
        key: 'lotoancetres', short: 'Loto', icon: '🎱', label: '🎱 Loto des ancêtres', title: 'Loto des ancêtres', eyebrow: 'LOTO DES ANCÊTRES', unit: 'personne', minPeople: 8,
        desc: 'Un loto avec les prénoms, les portraits ou les années de naissance des ancêtres : tirage à l’écran, plusieurs cartons, et des ordinateurs à battre.',
        rulesHint: 'Coche les cases tirées ; une ligne ou le carton plein gagne. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le loto de la réunion de famille', fieldsTitle: 'Les cartons',
        scope: true, players: {min: 1, max: 4, def: 2},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({kind: 'prenom', cards: 1, goal: 'carton', auto: true, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...cleanPlayers(c), kind: LOTO_KINDS.some(k => k[0] === c.kind) ? c.kind : 'prenom', cards: [1, 2, 3].includes(Number(c.cards)) ? Number(c.cards) : 1, goal: c.goal === 'quine' ? 'quine' : 'carton', auto: c.auto !== false}),
        ready: [{k: 'quine', name: 'Une quine rapide', hint: 'Prénoms, la première ligne gagne', cfg: {kind: 'prenom', goal: 'quine'}}, {k: 'portraits', name: 'Les portraits', hint: 'Carton plein', cfg: {kind: 'portrait', goal: 'carton'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Sur les cartons'))}</span>${h.seg('kind', LOTO_KINDS.map(([v, t]) => [v, h.esc(i18n(t))]), c.kind)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Cartons par joueur'))}</span>${h.seg('cards', [[1, '1'], [2, '2'], [3, '3']], c.cards)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Pour gagner'))}</span>${h.seg('goal', [['quine', h.esc(i18n('Une ligne (quine)'))], ['carton', h.esc(i18n('Carton plein'))]], c.goal)}</div>
            <div class="jf-checks">${h.toggle('data-jlo-auto', c.auto, i18n('L’app coche les cases pour moi'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'kind') c.kind = v; if (k === 'cards') c.cards = Number(v); if (k === 'goal') c.goal = v; },
        onChange(t, c) { if (t.matches('[data-jlo-auto]')) c.auto = t.checked; onLevel(t, c); }, playerFields: levelField,
        usable: (people, c) => F().loto.items(people, c.kind).length,
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            let items = F().loto.items(people, c.kind), demo = false, pool = people;
            if (!F().loto.shape(items.length)) {
                if (c.kind === 'portrait') return {error: i18n('Il faut au moins 8 portraits d’ancêtres (avec une photo, sans les vivants ni les fiches confidentielles) : choisis les prénoms ou les années.')};
                pool = F().demo().persons; items = F().loto.items(pool, c.kind); demo = true;
            }
            const {shape, cards} = F().loto.cards(items, c.players.length * c.cards, c.seed);
            const byId = new Map(pool.map(p => [p.id, p])), ppl = {};
            items.forEach(it => it.ids.slice(0, 4).forEach(id => { ppl[id] = SNAP(byId.get(id)); }));
            return {items: items.map(it => ({k: it.k, label: it.label, ids: it.ids.slice(0, 4), n: it.ids.length})), ppl, demo, shape, cards: cards.map((k, i) => ({p: Math.floor(i / c.cards), k})),
                marks: cards.map(() => []), order: F().loto.order(items, c.seed), n: 0, winner: -1, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Lo = F().loto, items = new Map(g.items.map(it => [it.k, it]));
            let auto = false, timer = 0, lastMsg = '';
            const drawn = () => g.order.slice(0, g.n), over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'lotoancetres', title: 'Loto des ancêtres', rulesHtml: LOTO_RULES,
                canUndo: () => g.n > 0, hints: () => null, onUndo: undo,
                onPause: () => { api.save(); draw(); },
            });
            const cellHtml = (k, i, done) => {
                const it = items.get(k), p = g.ppl[it.ids[0]];
                const face = c.kind === 'portrait' && p ? `${api.avatar(p, 40)}<b>${esc(it.label)}</b>` : `<b>${esc(it.label)}</b>`;
                return `<button type="button" class="jlo-c ${done ? 'is-on' : ''}" data-jlo-cell="${i}" data-k="${esc(k)}" aria-pressed="${done}" ${humanOf(c, g.cards[i]?.p) && !c.auto && !over() ? '' : 'tabindex="-1"'}>${face}</button>`;
            };
            function check() {
                if (g.winner >= 0) return;
                const d = drawn();
                for (let i = 0; i < g.cards.length; i++) {
                    const r = Lo.check(g.cards[i].k, g.shape, d, g.marks[i]);
                    if (c.goal === 'quine' ? r.rows.length : r.full) { g.winner = g.cards[i].p; break; }
                }
                if (g.winner >= 0) {
                    sh.settle(); g.finished = true; stopAuto();
                    g.status = i18n('{name} a gagné', {name: nameOf(c, g.winner)});
                    const ai = aiLevel(c), me = c.players.findIndex(p => !p.ai);
                    if (ai && Pl.records.add('lotoancetres', `${c.goal}-${c.cards}`, g.winner === me ? 'w' : 'l', g.winner === me ? {v: g.n, label: i18n('Gagné en {n} tirages', {n: g.n}), low: true} : null, {g}).newBest && g.winner === me) lastMsg = i18n('🏆 Nouveau record !');
                    api.sidebar();
                }
            }
            function pull() {
                if (over() || sh.paused || g.n >= g.order.length) { stopAuto(); return; }
                sh.settle(); g.n++;
                const d = drawn(), R = L().rng(c.seed + ':coche' + g.n);
                g.cards.forEach((card, i) => { const pl = c.players[card.p]; if (pl.ai) g.marks[i] = Lo.aiMarks(card.k, d, g.marks[i], pl.ai, R); else if (c.auto) g.marks[i] = card.k.filter(k => d.includes(k)); });
                check(); api.save(); draw();
            }
            function undo() {
                if (!g.n) return; stopAuto();
                const k = g.order[g.n - 1]; g.n--; g.marks = g.marks.map(m => m.filter(x => x !== k)); g.winner = -1; g.finished = false; g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            function stopAuto() { auto = false; clearInterval(timer); timer = 0; }
            function toggleAuto() { if (auto) { stopAuto(); draw(); return; } auto = true; timer = setInterval(() => { if (!host.isConnected || api.signal?.aborted) return stopAuto(); if (!sh.paused) pull(); }, Pl.calm() ? 2500 : 4000); pull(); }
            function draw() {
                const d = drawn(), last = g.n ? items.get(g.order[g.n - 1]) : null;
                api.sub([i18n('{n} tirés sur {total}', {n: g.n, total: g.order.length}), c.goal === 'quine' ? i18n('Une ligne (quine)') : i18n('Carton plein')].join(' · '));
                const players = c.players.map((p, i) => ({name: nameOf(c, i), color: p.color, ai: p.ai, on: g.winner === i, score: g.cards.filter(x => x.p === i).reduce((s, x) => s + Lo.check(x.k, g.shape, d, g.marks[g.cards.indexOf(x)]).marked, 0)}));
                const who = last ? last.ids.map(id => g.ppl[id]).filter(Boolean) : [];
                const ball = last ? `<div class="jlo-ball" aria-live="polite">${c.kind === 'portrait' && who[0] ? api.avatar(who[0], 96) : ''}<strong data-jlo-last>${esc(last.label)}</strong><small>${esc(who.map(p => `${p.name}${life(p) ? ` (${life(p)})` : ''}`).join(' · '))}${last.n > who.length ? ' …' : ''}</small></div>`
                    : `<div class="jlo-ball"><strong>🎱</strong><small>${esc(i18n('Touche « 🎱 Tirer » pour sortir le premier ancêtre.'))}</small></div>`;
                const status = over() ? `🏆 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('Partie en cours'));
                host.innerHTML = `${sh.bar(players)}${demoHtml(api, g)}
                  <div class="goose-game-layout jlo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}">${ball}
                      <div class="jdf-acts jlo-acts"><button type="button" class="button" data-jlo-pull ${over() || g.n >= g.order.length ? 'disabled' : ''}>🎱 ${esc(i18n('Tirer'))}</button><button type="button" class="button secondary" data-jlo-auto aria-pressed="${auto}" ${over() ? 'disabled' : ''}>${auto ? '⏸' : '⏵'} ${esc(i18n('Tirage automatique'))}</button></div>
                      <div class="jlo-cards">${g.cards.map((card, i) => `<div class="jlo-card" style="--pc:${esc(c.players[card.p].color)}"><p class="jf-lab jf-small">${esc(c.cards > 1 ? i18n('{name} · carton {n}', {name: nameOf(c, card.p), n: (i % c.cards) + 1}) : nameOf(c, card.p))}${c.players[card.p].ai ? ' 🤖' : ''}</p><div class="jlo-grid" style="--cols:${g.shape[1]}">${card.k.map(k => cellHtml(k, i, g.marks[i].includes(k))).join('')}</div></div>`).join('')}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${!c.auto && !over() ? `<p class="jf-small">${esc(i18n('Touche une case de ton carton quand elle est tirée.'))}</p>` : ''}
                      <p class="jf-lab jf-small">${esc(i18n('Déjà tirés'))}</p><p class="jf-small jlo-drawn">${d.length ? esc(d.map(k => items.get(k)?.label).join(' · ')) : '—'}</p>
                      ${aiLevel(c) ? Pl.records.html('lotoancetres', `${c.goal}-${c.cards}`, c.goal === 'quine' ? i18n('Une ligne (quine)') : i18n('Carton plein')) : ''}
                      <p class="muted jf-small">${esc(i18n('⌘Z annule le dernier tirage, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('[data-jlo-pull]')?.addEventListener('click', () => { stopAuto(); pull(); }, sig);
                host.querySelector('[data-jlo-auto]')?.addEventListener('click', toggleAuto, sig);
                host.querySelectorAll('[data-jlo-cell]').forEach(b => b.addEventListener('click', () => {
                    const i = Number(b.dataset.jloCell), k = b.dataset.k, card = g.cards[i];
                    if (over() || sh.paused || c.auto || !humanOf(c, card.p)) return;
                    if (!drawn().includes(k)) { api.toast?.(i18n('Pas encore tiré !')); return; }
                    g.marks[i] = g.marks[i].includes(k) ? g.marks[i].filter(x => x !== k) : [...g.marks[i], k];
                    check(); api.save(); draw();
                }, sig));
            }
            api.onCleanup(() => { stopAuto(); sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 📍 Où est-il né ? ═════════ */
    const BIRTH_RULES = () => `<p>${i18n('Un ancêtre apparaît : <b>touche la carte là où tu penses qu’il est né</b>, puis « ✓ Valider ». Chacun pose son repère à son tour, puis on dévoile le vrai lieu.')}</p>
        <ul><li>${i18n('Pile sur le lieu : 1 000 points ; à 50 km : environ 600 ; à 100 km : environ 370 ; au-delà de 400 km, presque rien.')}</li>
        <li>${i18n('Glisse la carte pour te déplacer, ＋ et − pour zoomer. La carte est celle de l’app, hors ligne.')}</li>
        <li>${i18n('💡 montre un cercle de 100 km où se trouve le lieu.')}</li></ul>
        <p>${i18n('↶ (⌘Z) reprend ton repère, Échap pause.')}</p>`;
    /** les lieux de naissance de la base (la carte des naissances, déjà calculée par l'app) : {id: {lat, lon, place}} */
    async function birthCoords() {
        const out = {};
        try { const r = await window.LCNDA_APP.api('map', {tag: 'BIRT', limit: 20000}); (r?.points || []).forEach(x => { const id = Number(x.person_id), lat = Number(x.latitude), lon = Number(x.longitude); if (id && Number.isFinite(lat) && Number.isFinite(lon) && !out[id]) out[id] = {lat, lon, place: String(x.name || '')}; }); } catch (_) {}
        return out;
    }
    J().register({
        key: 'ounaissance', short: 'Où est-il né ?', icon: '📍', label: '📍 Où est-il né ?', title: 'Où est-il né ?', eyebrow: 'OÙ EST-IL NÉ ?', unit: 'ancêtre', minPeople: 3,
        desc: 'Un ancêtre, une carte : place son lieu de naissance. Plus tu es près, plus tu marques de points. Seul, à plusieurs ou contre l’ordinateur.',
        rulesHint: 'Touche la carte, puis valide. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le tour des villages', fieldsTitle: 'La partie',
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({rounds: 5, hints: 3, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...cleanPlayers(c), rounds: [5, 10, 15].includes(Number(c.rounds)) ? Number(c.rounds) : 5, hints: cleanHints(c.hints)}),
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre d’ancêtres'))}</span>${h.seg('rounds', [[5, '5'], [10, '10'], [15, '15']], c.rounds)}</div>${hintsHtml(c, h)}
            <p class="muted jf-small">${h.esc(i18n('Seulement les ancêtres dont le lieu de naissance est placé sur la carte de l’app.'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'rounds') c.rounds = Number(v); if (k === 'hints') c.hints = Number(v); },
        onChange: onLevel, playerFields: levelField,
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            let coords = await birthCoords(), pool = people, demo = false;
            let ids = F().geo.rounds(pool, coords, c.rounds, c.seed);
            if (ids.length < 3) {
                const D = F().demo(); pool = D.persons; demo = true; coords = {};
                pool.forEach(p => { const t = D.places[p.btown]; if (t) coords[p.id] = {lat: t.lat, lon: t.lon, place: p.btown}; });
                ids = F().geo.rounds(pool, coords, c.rounds, c.seed);
            }
            const byId = new Map(pool.map(p => [p.id, p]));
            return {qs: ids.map(id => ({p: SNAP(byId.get(id)), ...coords[id]})), demo, r: 0, guesses: [], scores: c.players.map(() => 0), shown: false, hintsLeft: c.hints, hintOn: false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), Gg = F().geo, A = window.LCNDA_APP || {};
            const tileUrl = (z, x, y) => (A.offlineTileUrl ? A.offlineTileUrl(z, x, y) : `api.php?action=offline_tile&z=${z}&x=${x}&y=${y}`);
            let V = null, pin = null, busy = false, token = 0, lastMsg = '';
            const q = () => g.qs[g.r], over = () => !!g.finished, who = () => g.guesses.length; // le joueur qui pose : dans l'ordre
            const sh = Pl.shell(host, g, api, {
                game: 'ounaissance', title: 'Où est-il né ?', rulesHtml: BIRTH_RULES,
                canUndo: () => !g.shown && (!!pin || g.guesses.some((x, i) => humanOf(c, i))), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
            });
            const fit = (w, h) => { V = Gg.fit(g.qs.map(x => ({lat: x.lat, lon: x.lon})), w, h); };
            function undo() {
                if (g.shown) return;
                if (pin) { pin = null; drawMap(); host.querySelector('[data-job-ok]')?.setAttribute('disabled', ''); return; }
                let i = g.guesses.length - 1; while (i >= 0 && !humanOf(c, i)) i--;
                if (i < 0) return; token++; busy = false; g.guesses = g.guesses.slice(0, i); api.save(); draw();
            }
            function giveHint() {
                if (over() || g.shown || !(g.hintsLeft > 0) || !humanOf(c, who())) return;
                g.hintsLeft--; const R = L().rng(c.seed + ':indice' + g.r), off = Gg.aiGuess(q(), 'difficile', R); g.hintOn = {lat: (q().lat * 2 + off.lat) / 3, lon: (q().lon * 2 + off.lon) / 3}; api.save(); draw();
            }
            function validate(p) {
                if (g.shown || over()) return;
                g.guesses.push({lat: p.lat, lon: p.lon}); pin = null;
                if (g.guesses.length >= c.players.length) reveal(); else api.save();
                draw();
            }
            function reveal() {
                g.shown = true; g.hintOn = false;
                g.guesses.forEach((x, i) => { const km = Gg.km(x, q()); x.km = Math.round(km); x.pts = Gg.points(km); g.scores[i] += x.pts; });
                if (g.r >= g.qs.length - 1) finish();
                api.save();
            }
            function finish() {
                sh.settle(); g.finished = true; const best = Math.max(...g.scores), w = g.scores.map((s, i) => (s === best ? i : -1)).filter(i => i >= 0);
                g.status = c.players.length === 1 ? i18n('{n} points', {n: g.scores[0]}) : w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: nameOf(c, w[0])});
                const me = c.players.findIndex(p => !p.ai);
                if (me >= 0 && Pl.records.add('ounaissance', `r${c.rounds}`, c.players.length === 1 ? null : w.includes(me) ? 'w' : 'l', {v: g.scores[me], label: i18n('{n} points', {n: g.scores[me]})}, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !');
                api.sidebar();
            }
            function next() { if (!g.shown || over()) return; V = null; g.r++; g.guesses = []; g.shown = false; g.hintOn = false; pin = null; api.save(); draw(); }
            function maybeAI() {
                if (over() || g.shown || sh.paused || busy || humanOf(c, who())) return;
                busy = true; const my = ++token, R = L().rng(c.seed + ':ia' + g.r + ':' + who());
                later(() => { busy = false; if (my !== token || !host.isConnected || sh.paused) return; validate(Gg.aiGuess(q(), c.players[who()].ai, R)); }, 800);
            }
            function drawMap() {
                const box = host.querySelector('[data-job-map]'); if (!box) return;
                const w = box.clientWidth || 320, h = box.clientHeight || 300; if (!V) fit(w, h);
                const left = Gg.x(V.lon, V.z) - w / 2, top = Gg.y(V.lat, V.z) - h / 2, n = 2 ** V.z; let t = '';
                for (let x = Math.floor(left / 256); x <= Math.floor((left + w) / 256); x++) for (let y = Math.floor(top / 256); y <= Math.floor((top + h) / 256); y++) {
                    if (y < 0 || y >= n) continue; t += `<img src="${esc(tileUrl(V.z, ((x % n) + n) % n, y))}" alt="" draggable="false" style="left:${Math.round(x * 256 - left)}px;top:${Math.round(y * 256 - top)}px">`;
                }
                box.querySelector('.job-tiles').innerHTML = t;
                const P_ = p => [Gg.x(p.lon, V.z) - left, Gg.y(p.lat, V.z) - top], dot = (p, col, lab) => { const [x, y] = P_(p); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="${col}" stroke="#fff" stroke-width="2.5"/>${lab ? `<text x="${(x + 10).toFixed(1)}" y="${(y - 8).toFixed(1)}" font-size="12" font-weight="700" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(lab)}</text>` : ''}`; };
                let s = '';
                if (g.hintOn) { const [x, y] = P_(g.hintOn), mpp = 156543.03392 * Math.cos(g.hintOn.lat * Math.PI / 180) / n; s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(100000 / mpp).toFixed(1)}" fill="rgba(25,135,84,.15)" stroke="#198754" stroke-width="2" stroke-dasharray="6 4" data-job-hint/>`; }
                if (g.shown) { const [tx, ty] = P_(q()); g.guesses.forEach((x, i) => { const [a, b] = P_(x); s += `<line x1="${a.toFixed(1)}" y1="${b.toFixed(1)}" x2="${tx.toFixed(1)}" y2="${ty.toFixed(1)}" stroke="${esc(c.players[i].color)}" stroke-width="2" stroke-dasharray="5 4"/>`; }); g.guesses.forEach((x, i) => { s += dot(x, c.players[i].color, nameOf(c, i)); }); s += `<rect x="${(tx - 8).toFixed(1)}" y="${(ty - 8).toFixed(1)}" width="16" height="16" fill="#111" stroke="#fff" stroke-width="2.5" data-job-true/><text x="${(tx + 12).toFixed(1)}" y="${(ty + 18).toFixed(1)}" font-size="13" font-weight="800" fill="#111" stroke="#fff" stroke-width="3" paint-order="stroke">${esc(q().place)}</text>`; }
                else if (pin) s += dot(pin, c.players[who()]?.color || '#d93636', '');
                const svg = box.querySelector('svg'); svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.innerHTML = s;
            }
            function draw() {
                const cur = q(), turn = who(), mayPlace = !over() && !g.shown && !sh.paused && !busy && humanOf(c, turn);
                api.sub([i18n('Ancêtre {n} sur {total}', {n: g.r + 1, total: g.qs.length})].join(' · '));
                const players = c.players.map((p, i) => ({name: nameOf(c, i), color: p.color, ai: p.ai, on: !over() && !g.shown && turn === i, score: g.scores[i]}));
                const p = cur.p, he = p.g === 'f' ? i18n('Où est-elle née ?') : i18n('Où est-il né ?');
                let status;
                if (over()) status = `🏆 ${esc(g.status)}`;
                else if (sh.paused) status = `⏸ ${esc(i18n('En pause'))}`;
                else if (g.shown) status = esc(i18n('Né(e) à {place}', {place: cur.place}));
                else status = esc(humanOf(c, turn) ? (c.players.length > 1 ? i18n('À {name} de jouer', {name: nameOf(c, turn)}) : he) : i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(c, turn)}));
                host.innerHTML = `${sh.bar(players)}${demoHtml(api, g)}
                  <div class="goose-game-layout jf2"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}"><div class="jf2-who">${pcard(api, p, {size: 56, sub: [life(p), p.job].filter(Boolean).join(' · ')})}<p class="jf-big">${esc(he)}</p></div>
                    <div class="job-map ${mayPlace ? 'is-on' : ''}" data-job-map role="application" aria-label="${esc(i18n('La carte : touche le lieu de naissance'))}"><div class="job-tiles"></div><svg></svg>
                      <div class="job-zoom"><button type="button" class="button small secondary" data-job-z="1" aria-label="${esc(i18n('Zoomer'))}">＋</button><button type="button" class="button small secondary" data-job-z="-1" aria-label="${esc(i18n('Dézoomer'))}">−</button></div></div>
                    <p class="muted jf-small">${esc(i18n('Carte hors ligne de l’app : glisse pour te déplacer, touche pour poser ton repère.'))}</p></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg && over() ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${mayPlace ? `<p><button type="button" class="button" data-job-ok ${pin ? '' : 'disabled'}>✓ ${esc(i18n('Valider'))}</button></p>` : ''}
                      ${g.shown ? `<ul class="jf2-done" data-job-res>${g.guesses.map((x, i) => `<li><b style="color:${esc(c.players[i].color)}">${esc(nameOf(c, i))}</b> : ${esc(i18n('{km} km · {n} points', {km: x.km, n: x.pts}))}</li>`).join('')}</ul>${over() ? '' : `<p><button type="button" class="button" data-job-next>${esc(i18n('Suivant ▶'))}</button></p>`}` : ''}
                      ${Pl.records.html('ounaissance', `r${c.rounds}`, i18n('{n} ancêtres', {n: c.rounds}))}
                      <p class="muted jf-small">${esc(i18n('⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const box = host.querySelector('[data-job-map]'), sig = {signal: api.signal};
                drawMap();
                host.querySelector('[data-job-ok]')?.addEventListener('click', () => pin && validate(pin), sig);
                host.querySelector('[data-job-next]')?.addEventListener('click', next, sig);
                host.querySelectorAll('[data-job-z]').forEach(b => b.addEventListener('click', () => { V.z = Math.max(3, Math.min(13, V.z + Number(b.dataset.jobZ))); drawMap(); }, sig));
                let drag = null;
                box.addEventListener('pointerdown', e => { if (e.button !== 0 || e.target.closest('button')) return; drag = {x: e.clientX, y: e.clientY, cx: Gg.x(V.lon, V.z), cy: Gg.y(V.lat, V.z), moved: false}; box.setPointerCapture?.(e.pointerId); }, sig);
                box.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true; if (!drag.moved) return; V.lon = Gg.lon(drag.cx - dx, V.z); V.lat = Gg.lat(drag.cy - dy, V.z); drawMap(); }, sig);
                box.addEventListener('pointerup', e => {
                    const d = drag; drag = null; if (!d || d.moved || e.target.closest('button')) return;
                    if (over() || g.shown || sh.paused || busy || !humanOf(c, who())) return;
                    const r = box.getBoundingClientRect(), w = box.clientWidth, h = box.clientHeight, left = Gg.x(V.lon, V.z) - w / 2, top = Gg.y(V.lat, V.z) - h / 2;
                    pin = {lat: Gg.lat(top + e.clientY - r.top, V.z), lon: Gg.lon(left + e.clientX - r.left, V.z)}; drawMap();
                    host.querySelector('[data-job-ok]')?.removeAttribute('disabled'); host.querySelector('[data-jp-undo]')?.removeAttribute('disabled');
                }, sig);
                if (!over() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
