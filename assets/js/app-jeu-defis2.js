/* LCNDA — 🎲 Jeux de défis (2/2) : 🔵 Symboles à repérer, 🔢 Le compte est bon, ✏️ Mots en grille
 * (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteurs app-jeu-defis-moteur.js).
 * 🔵 Deux cartes ont toujours exactement un symbole commun : seul contre la montre, ou à plusieurs sur le même écran (et contre l'ordinateur).
 *    Symboles : des petits dessins, des prénoms ou des portraits d'ancêtres (jamais un vivant ni une fiche confidentielle).
 *    Existait déjà sur papier : le trésor « 🟡 Le jeu des symboles » (lot 21) ; ici il se joue à l'écran.
 * 🔢 Six plaques, une cible : + − × ÷ pour s'en approcher. Option : la cible est une année de l'arbre (« Naissance de … en 1887 »).
 *    Le solveur montre une solution à la fin de chaque tour. À plusieurs chacun son tour, et contre l'ordinateur.
 * ✏️ Une grille de mots croisés faite avec les prénoms, les lieux, les métiers et les noms de la famille (définitions tirées des fiches,
 *    sans vivants ni fiches confidentielles), ou avec une liste de mots de tous les jours. Existait déjà sur papier : le trésor
 *    « 🔠 Mots croisés et mots mêlés » (lot 21) et sa grille à remplir à l'écran (lot 23) ; ici, une vraie partie gardée avec ↶ et 💡.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, E = () => window.LCNDA_DEFIS, Lg = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !E()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HINTS = [[0, 'Aucun'], [3, '3'], [5, '5'], [10, '10']];
    const cleanHints = v => ([0, 3, 5, 10].includes(Number(v)) ? Number(v) : 3);
    const hintsHtml = (c, h) => `<div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', HINTS.map(([v, t]) => [v, h.esc(i18n(t))]), c.hints)}</div>`;
    /** les personnes qu'on peut montrer (jamais un vivant, une fiche confidentielle ou « respect ») */
    async function people() { try { const d = await J().loadData(); return {data: d, list: Lg().pool(d, {scope: 'all'})}; } catch (_) { return {data: null, list: []}; } }
    const first1 = p => String(p.first || '').split(/[\s-]/)[0];

    /* ═════════ 🔵 Symboles à repérer ═════════ */
    const AI_DELAY = {facile: [7000, 11000], moyen: [4200, 6500], difficile: [2300, 3800]};
    const SYM_RULES = () => `<p>${i18n('Deux cartes ont toujours <b>exactement un symbole en commun</b>, ni plus ni moins. Trouve celui que ta carte partage avec la carte du milieu et touche-le sur ta carte.')}</p>
        <p>${i18n('<b>Seul</b> : le plus de cartes possible avant la fin du temps. <b>À plusieurs</b> : chacun a sa carte ; le premier qui trouve gagne la carte du milieu, qui devient sa nouvelle carte. Quand la pioche est vide, celui qui a gagné le plus de cartes gagne.')}</p>
        <p>${i18n('Une erreur bloque ta carte deux secondes. Les symboles peuvent être des dessins, des prénoms ou des portraits de la famille (jamais une personne vivante).')}</p>`;
    J().register({
        key: 'symboles', short: 'Symboles', icon: '🔵', label: '🔵 Symboles à repérer', title: 'Symboles à repérer', eyebrow: 'SYMBOLES',
        desc: 'Deux cartes ont toujours un seul symbole en commun : sois le plus rapide à le repérer. Seul contre la montre ou à plusieurs, avec des dessins, des prénoms ou des portraits de la famille.',
        rulesHint: 'Touche sur ta carte le symbole qu’elle partage avec la carte du milieu. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La course du dimanche', fieldsTitle: 'Les cartes',
        scope: false, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        playerFields: p => P().levelSelect(p),
        defaults: () => ({n: 5, faces: 'emoji', time: 60, hints: 3}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, n: [3, 5, 7].includes(Number(c.n)) ? Number(c.n) : 5, faces: ['emoji', 'prenoms', 'portraits'].includes(c.faces) ? c.faces : 'emoji', time: [30, 60, 120].includes(Number(c.time)) ? Number(c.time) : 60, hints: cleanHints(c.hints)}; },
        ready: [{k: 'petits', name: 'Pour les petits', hint: '4 symboles par carte, des dessins', cfg: {n: 3, faces: 'emoji', time: 120}}, {k: 'famille', name: 'Les portraits de la famille', hint: '6 symboles par carte', cfg: {n: 5, faces: 'portraits'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les cartes'))}</span>${h.seg('n', [[3, h.esc(i18n('13 cartes de 4 symboles'))], [5, h.esc(i18n('31 cartes de 6 symboles'))], [7, h.esc(i18n('57 cartes de 8 symboles'))]], c.n)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les symboles'))}</span>${h.seg('faces', [['emoji', h.esc(i18n('🌳 Des dessins'))], ['prenoms', h.esc(i18n('👤 Des prénoms de la famille'))], ['portraits', h.esc(i18n('🖼 Des portraits de la famille'))]], c.faces)}</div>
            <div class="jf-row"><span class="jf-lab">⏱ ${h.esc(i18n('Seul : le temps'))}</span>${h.seg('time', [[30, '30 s'], [60, '1 min'], [120, '2 min']], c.time)}</div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'n') c.n = Number(v); if (k === 'faces') c.faces = v; if (k === 'time') c.time = Number(v); if (k === 'hints') c.hints = Number(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        async start(c) {
            const R = Lg().rng(`${c.seed}:sym`), need = c.n * c.n + c.n + 1, syms = [];
            if (c.faces !== 'emoji') {
                let list = Lg().shuffle((await people()).list.filter(p => first1(p)), R);
                if (c.faces === 'portraits') list = [...list.filter(p => p.photo), ...list.filter(p => !p.photo)];
                const seen = new Set();
                for (const p of list) { const f = first1(p); if (seen.has(f)) continue; seen.add(f); syms.push({p: {id: p.id, first: p.first, last: p.last, name: p.name, g: p.g, photo: c.faces === 'portraits' ? p.photo : ''}, f}); if (syms.length >= Math.ceil(need * 0.6)) break; }
            }
            Lg().shuffle(E().sym.EMOJIS, R).slice(0, need - syms.length).forEach(e => syms.push({e}));
            const order = Lg().shuffle(syms, R), cards = E().sym.deck(c.n, R), N = c.players.length;
            const hands = c.players.map((_, i) => cards[i]);
            return {syms: order, cards, pos: N + 1, center: cards[N], hands, scores: c.players.map(() => 0), lock: c.players.map(() => 0), aiAt: c.players.map(() => 0), round: 0, hintsLeft: c.hints, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), N = c.players.length, solo = N === 1 && !c.players[0].ai;
            let msg = '', hintSym = -1, flash = null;
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'symboles', title: 'Symboles à repérer', rulesHtml: SYM_RULES,
                canUndo: () => false, hints: () => (solo && c.hints ? g.hintsLeft : null), onHint: giveHint, onUndo: () => {},
                onPause: () => { api.save(); draw(); }, onTick: tick,
            });
            const nameOf = i => c.players[i]?.name || i18n('Joueur {n}', {n: i + 1});
            const left = () => Math.max(0, c.time * 1000 - sh.elapsed());
            function schedule() { const el = sh.elapsed(), R = Lg().rng(`${c.seed}:ai:${g.round}`); g.aiAt = c.players.map(p => { if (!p.ai) return 0; const [a, b] = AI_DELAY[p.ai] || AI_DELAY.moyen; return el + (a + R() * (b - a)) * (c.n === 3 ? 0.7 : c.n === 7 ? 1.3 : 1); }); }
            if (!g.round && g.aiAt.every(x => !x)) schedule();
            function tick() {
                if (over() || sh.paused) return;
                if (solo) { const el = host.querySelector('[data-jsy-left]'); if (el) el.textContent = sh.fmt(left()); if (left() <= 0) { finish(); draw(); } return; }
                const el = sh.elapsed(), who = g.aiAt.findIndex((t, i) => c.players[i].ai && t && el >= t && el >= (g.lock[i] || 0));
                if (who >= 0) take(who);
                if (g.lock.some(t => t && t <= el)) { g.lock = g.lock.map(t => (t && t <= el ? 0 : t)); draw(); }
            }
            function take(i) {
                const s = E().sym.common(g.hands[i], g.center)[0];
                g.scores[i]++; flash = {i, s}; g.hands[i] = g.center; g.round++; hintSym = -1;
                msg = c.players[i].ai ? i18n('🤖 {name} a trouvé le premier.', {name: nameOf(i)}) : solo ? '' : i18n('✓ {name} gagne la carte !', {name: nameOf(i)});
                if (g.pos < g.cards.length) { g.center = g.cards[g.pos]; g.pos++; }
                else if (solo) { // seul : on rebat le paquet
                    const R = Lg().rng(`${c.seed}:re:${g.round}`), deck = E().sym.deck(c.n, R).filter(cd => cd.join() !== g.hands[0].join());
                    g.cards = deck; g.center = deck[0]; g.pos = 1;
                } else { g.center = null; finish(); }
                if (!over()) schedule();
                api.save(); draw();
            }
            function pick(i, s) {
                if (over() || sh.paused || !g.center) return;
                if ((g.lock[i] || 0) > sh.elapsed()) return;
                if (g.center.includes(s) && g.hands[i].includes(s)) { take(i); return; }
                g.lock[i] = sh.elapsed() + 2000; msg = N > 1 ? i18n('✗ Raté, {name} : carte bloquée deux secondes.', {name: nameOf(i)}) : i18n('✗ Raté : carte bloquée deux secondes.');
                api.save(); draw();
            }
            function finish() {
                sh.settle(); g.finished = true;
                if (solo) {
                    const n = g.scores[0]; g.status = i18n('Terminée : {pts}', {pts: api.plural(n, 'carte')});
                    const rec = Pl.records.add('symboles', `${c.n}-${c.time}`, 'w', {v: n, label: api.plural(n, 'carte')}, {g}); msg = rec.newBest && n ? i18n('🏆 Nouveau record : {n} !', {n: api.plural(n, 'carte')}) : '';
                } else {
                    const best = Math.max(...g.scores), w = g.scores.map((v, i) => (v === best ? i : -1)).filter(i => i >= 0);
                    g.status = w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(w[0]), pts: api.plural(best, 'carte')}) : i18n('Égalité à {pts} !', {pts: api.plural(best, 'carte')});
                    msg = `🏆 ${g.status}`;
                    if (N > 1) Pl.records.add('symboles', `multi-${c.n}`, w.some(i => !c.players[i].ai) ? 'w' : 'l', null, {g});
                }
                api.save(); api.sidebar();
            }
            function giveHint() { if (over() || !(g.hintsLeft > 0) || !g.center) return; hintSym = E().sym.common(g.hands[0], g.center)[0]; g.hintsLeft--; api.save(); draw(); }
            const symHtml = (id, size) => {
                const x = g.syms[id]; if (!x) return '';
                if (x.e) return `<span class="jsy-e" style="font-size:${size}px">${esc(x.e)}</span>`;
                if (x.p.photo) return `<span class="jsy-ph" title="${esc(x.p.name)}">${api.avatar(x.p, Math.round(size * 1.15))}</span>`;
                return `<span class="jsy-t" style="font-size:${Math.max(10, Math.round(size * 0.42))}px">${esc(x.f)}</span>`;
            };
            const symLabel = id => { const x = g.syms[id]; return x ? (x.e || x.p.name) : ''; };
            /** une carte ronde : un symbole au milieu, les autres en cercle, tailles et angles tirés de la carte (toujours les mêmes) */
            function cardHtml(card, {pl = -1, big = false, cls = ''} = {}) {
                if (!card) return `<div class="jsy-card is-empty ${cls}"></div>`;
                const R = Lg().rng(card.join('-')), k = card.length, base = big ? (k > 6 ? 30 : 36) : (k > 6 ? 26 : 32), click = pl >= 0;
                const items = card.map((id, j) => {
                    const a = (j / (k - 1)) * Math.PI * 2 + R() * 0.6, d = j === k - 1 ? 0 : 33, x = 50 + Math.cos(a) * d, y = 50 + Math.sin(a) * d, rot = Math.round((R() - 0.5) * 70), sz = Math.round(base * (0.75 + R() * 0.5));
                    const inner = `<span style="transform:rotate(${rot}deg)">${symHtml(id, sz)}</span>`, st = `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%`;
                    const isH = click && id === hintSym, isF = flash && flash.s === id && (flash.i === pl || pl < 0);
                    return click ? `<button type="button" class="jsy-s ${isH ? 'is-hint' : ''} ${isF ? 'is-flash' : ''}" style="${st}" data-jsy-pl="${pl}" data-jsy-s="${id}" aria-label="${esc(symLabel(id))}">${inner}</button>` : `<span class="jsy-s ${isF ? 'is-flash' : ''}" style="${st}" title="${esc(symLabel(id))}">${inner}</span>`;
                }).join('');
                return `<div class="jsy-card ${big ? 'is-big' : ''} ${cls}">${items}</div>`;
            }
            function draw() {
                const el = sh.elapsed();
                api.sub([i18n('{n} symboles par carte', {n: c.n + 1}), solo ? i18n('Seul contre la montre') : i18n('Pioche : {n}', {n: Math.max(0, g.cards.length - g.pos) + (g.center ? 1 : 0)})].join(' · '));
                const status = over() ? `🏁 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(solo ? i18n('Trouve le symbole commun et touche-le sur ta carte.') : i18n('Chacun cherche le symbole commun avec sa carte.'));
                const zones = c.players.map((p, i) => {
                    const locked = (g.lock[i] || 0) > el;
                    return `<div class="jsy-zone ${locked ? 'is-locked' : ''}" style="--pc:${esc(p.color || '#000')}"><p class="jsy-who"><i aria-hidden="true"></i><b>${esc(nameOf(i))}</b>${p.ai ? ` <small>🤖</small>` : ''} <span>${esc(api.plural(g.scores[i], 'carte'))}</span>${locked ? ` <small>⛔ ${esc(i18n('bloqué'))}</small>` : ''}</p>
                        ${cardHtml(g.hands[i], {pl: p.ai || over() ? -1 : i, cls: 'is-mine'})}</div>`;
                }).join('');
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, score: g.scores[i], on: !over()})))}
                  <div class="goose-game-layout jdf jsy"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jsy-table ${sh.paused ? 'jp-hide' : ''}">
                      <div class="jsy-mid"><p class="jf-lab">${esc(i18n('La carte du milieu'))}</p>${over() && !g.center ? `<div class="jsy-card is-empty is-big"><span class="jsy-end">🏁</span></div>` : cardHtml(g.center, {big: true})}</div>
                      <div class="jsy-zones jsy-n${N}">${zones}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${solo ? `<p class="jsy-left">⏱ <b data-jsy-left>${esc(sh.fmt(left()))}</b> <small>${esc(i18n('restantes'))}</small></p>` : ''}
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${solo ? Pl.records.html('symboles', `${c.n}-${c.time}`, i18n('{n} symboles par carte', {n: c.n + 1})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche le symbole sur ta carte. H un conseil (seul), Échap pause.'))}</p></aside></div>`;
                sh.bind(); flash = null;
                host.querySelectorAll('[data-jsy-s]').forEach(b => b.addEventListener('click', () => pick(Number(b.dataset.jsyPl), Number(b.dataset.jsyS)), {signal: api.signal}));
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ 🔢 Le compte est bon ═════════ */
    const OPS = ['+', '-', '×', '÷'], OPS_TXT = {'+': '+', '-': '−', '×': '×', '÷': '÷'};
    const AI_USE = {facile: 4, moyen: 5, difficile: 6};
    const CPT_RULES = () => `<p>${i18n('Six plaques sont tirées et un nombre à atteindre. Avec <b>+ − × ÷</b>, combine les plaques deux par deux : le résultat devient une nouvelle plaque. Chaque plaque ne sert qu’une fois ; on n’est pas obligé de toutes les utiliser.')}</p>
        <p>${i18n('Pas de nombres négatifs ni de divisions qui ne tombent pas juste. Le compte est bon : 10 points ; à 5 près : 7 points ; à 10 près : 5 points.')}</p>
        <p>${i18n('Avec « Une année de l’arbre », le nombre à atteindre est l’année d’un événement de la famille. À la fin de chaque tour, une solution est montrée. ↶ (⌘Z) défait le dernier calcul.')}</p>`;
    /** les années de l'arbre : naissances, décès et mariages, sans vivants ni fiches confidentielles → [{y, k, v}] (k : la phrase à traduire) */
    function yearEvents(data, list) {
        const out = [], by = new Map(list.map(p => [p.id, p]));
        list.forEach(p => {
            if (p.by) out.push({y: p.by, k: p.btown ? 'Naissance de {name} à {place}' : 'Naissance de {name}', v: {name: p.name, place: p.btown}});
            if (p.dy) out.push({y: p.dy, k: p.dtown ? 'Décès de {name} à {place}' : 'Décès de {name}', v: {name: p.name, place: p.dtown}});
        });
        (data?.families || []).forEach(f => { const a = by.get(f.a), b = by.get(f.b), y = f.marr?.date?.y; if (a && b && y) out.push({y, k: 'Mariage de {a} et {b}', v: {a: a.name, b: b.name}}); });
        return out.filter(e => e.y >= 101 && e.y <= 2100);
    }
    J().register({
        key: 'comptebon', short: 'Le compte est bon', icon: '🔢', label: '🔢 Le compte est bon', title: 'Le compte est bon', eyebrow: 'LE COMPTE EST BON',
        desc: 'Six plaques, un nombre à atteindre : additionne, soustrais, multiplie, divise. La cible peut être une année de la famille, avec son événement.',
        rulesHint: 'Choisis une plaque, une opération, une autre plaque. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les calculs du dimanche', fieldsTitle: 'Le tirage',
        scope: false, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        playerFields: p => P().levelSelect(p),
        defaults: () => ({target: 'hasard', rounds: 5, time: 0}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, target: c.target === 'annee' ? 'annee' : 'hasard', rounds: [3, 5, 10].includes(Number(c.rounds)) ? Number(c.rounds) : 5, time: [0, 45, 90].includes(Number(c.time)) ? Number(c.time) : 0}; },
        ready: [{k: 'annees', name: 'Les années de la famille', hint: 'La cible est une date de l’arbre', cfg: {target: 'annee'}}, {k: 'tele', name: 'Comme à la télévision', hint: '45 secondes par tirage', cfg: {target: 'hasard', time: 45}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">🎯 ${h.esc(i18n('Le nombre à atteindre'))}</span>${h.seg('target', [['hasard', h.esc(i18n('Au hasard (101 à 999)'))], ['annee', h.esc(i18n('📅 Une année de l’arbre'))]], c.target)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Tirages par joueur'))}</span>${h.seg('rounds', [[3, '3'], [5, '5'], [10, '10']], c.rounds)}</div>
            <div class="jf-row"><span class="jf-lab">⏱ ${h.esc(i18n('Le temps par tirage'))}</span>${h.seg('time', [[0, h.esc(i18n('Sans limite'))], [45, '45 s'], [90, '90 s']], c.time)}</div>`,
        onSeg: (k, v, c) => { if (k === 'target') c.target = v; if (k === 'rounds') c.rounds = Number(v); if (k === 'time') c.time = Number(v); },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        async start(c) {
            let evs = [], note = '';
            if (c.target === 'annee') { const {data, list} = await people(); evs = yearEvents(data, list); if (!evs.length) note = i18n('Aucune année lisible dans l’arbre : les nombres sont tirés au hasard.'); }
            const R = Lg().rng(`${c.seed}:cpt`), N = c.players.length, turns = [];
            const pool = Lg().shuffle(evs, R);
            for (let t = 0; t < c.rounds * N; t++) { const ev = pool.length ? pool[t % pool.length] : null, d = E().compte.draw(R, ev ? ev.y : 0); turns.push({pl: t % N, nums: d.nums, target: d.target, ev, steps: [], done: false}); }
            return {turns, t: 0, scores: c.players.map(() => 0), note, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), C = () => E().compte, N = c.players.length;
            let sel = null, msg = '';
            const over = () => !!g.finished, cur = () => g.turns[g.t];
            const nameOf = i => c.players[i]?.name || i18n('Joueur {n}', {n: i + 1});
            const sh = Pl.shell(host, g, api, {
                game: 'comptebon', title: 'Le compte est bon', rulesHtml: CPT_RULES,
                canUndo: () => !!cur() && !cur().done && cur().steps.length > 0, onUndo: undo,
                onPause: () => { api.save(); draw(); }, onTick: tick,
                keys: e => { if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || over()) return false; const o = {'+': '+', '-': '-', '*': '×', x: '×', '/': '÷'}[e.key]; if (o && sel) { e.preventDefault(); sel.o = o; draw(); return true; } return false; },
            });
            /** les plaques encore libres : [{id, v}] (les 6 du tirage puis un nouveau numéro par calcul) */
            function tokens(tu) {
                let list = tu.nums.map((v, id) => ({id, v}));
                tu.steps.forEach((s, k) => { const a = list.find(x => x.id === s.a), b = list.find(x => x.id === s.b); list = list.filter(x => x.id !== s.a && x.id !== s.b); list.push({id: 6 + k, v: C().op(a.v, s.o, b.v), fresh: true}); });
                return list;
            }
            const stepVals = tu => { const vals = new Map(tu.nums.map((v, id) => [id, v])); return tu.steps.map((s, k) => { const r = C().op(vals.get(s.a), s.o, vals.get(s.b)); vals.set(6 + k, r); return [vals.get(s.a), s.o, vals.get(s.b), r]; }); };
            const turnStart = () => { const tu = cur(); if (tu && tu.t0 == null) { tu.t0 = sh.elapsed(); api.save(); } return tu?.t0 || 0; };
            function tick() {
                const tu = cur(); if (!c.time || !tu || tu.done || over() || sh.paused || c.players[tu.pl].ai) return;
                const left = Math.max(0, c.time * 1000 - (sh.elapsed() - turnStart())), el = host.querySelector('[data-jcb-left]');
                if (el) el.textContent = sh.fmt(left);
                if (left <= 0) endTurn();
            }
            function clickTok(id) {
                const tu = cur(); if (!tu || tu.done || over() || sh.paused) return;
                if (!sel || sel.a === id) { sel = sel?.a === id ? null : {a: id}; draw(); return; }
                if (!sel.o) { sel = {a: id}; draw(); return; }
                const list = tokens(tu), a = list.find(x => x.id === sel.a), b = list.find(x => x.id === id);
                let A = a, B = b; if ((sel.o === '-' || sel.o === '÷') && a.v < b.v) { A = b; B = a; }
                const r = C().op(A.v, sel.o, B.v);
                if (r === null) { msg = sel.o === '÷' ? i18n('Cette division ne tombe pas juste.') : i18n('Pas de résultat nul ou négatif.'); sel = null; draw(); return; }
                tu.steps.push({a: A.id, o: sel.o, b: B.id}); sel = null; msg = '';
                if (r === tu.target) endTurn(); else { api.save(); draw(); }
            }
            function undo() { const tu = cur(); if (!tu || tu.done || !tu.steps.length) return; tu.steps.pop(); sel = null; msg = ''; api.save(); draw(); }
            function clear() { const tu = cur(); if (!tu || tu.done) return; tu.steps = []; sel = null; api.save(); draw(); }
            function score(tu) {
                const best = tokens(tu).reduce((a, x) => (!a || Math.abs(x.v - tu.target) < Math.abs(a.v - tu.target) ? x : a), null);
                tu.best = best.v; tu.diff = Math.abs(best.v - tu.target); tu.pts = C().points(tu.diff);
            }
            function endTurn() {
                const tu = cur(); if (!tu || tu.done) return;
                score(tu); const sol = C().solve(tu.nums, tu.target); tu.sol = {best: sol.best, diff: sol.diff, steps: sol.steps}; tu.done = true;
                g.scores[tu.pl] += tu.pts; sel = null; msg = '';
                api.save(); draw();
            }
            function aiTurn() {
                const tu = cur(), lvl = c.players[tu.pl].ai, use = AI_USE[lvl] || 5, R = Lg().rng(`${c.seed}:ai:${g.t}`);
                const order = Lg().shuffle(tu.nums.map((v, id) => ({v, id})), R).slice(0, use), r = C().solve(order.map(x => x.v), tu.target);
                // les calculs de l'ordinateur, rejoués sur les numéros des plaques
                let list = tu.nums.map((v, id) => ({id, v})); tu.steps = [];
                for (const [a, o, b] of r.steps) { const A = list.find(x => x.v === a), B = list.find(x => x.v === b && x !== A); if (!A || !B) break; tu.steps.push({a: A.id, o, b: B.id}); list = list.filter(x => x !== A && x !== B); list.push({id: 6 + tu.steps.length - 1, v: C().op(a, o, b)}); }
                endTurn();
            }
            function next() {
                if (g.t + 1 >= g.turns.length) { finish(); return; }
                g.t++; sel = null; msg = ''; api.save(); draw();
            }
            function finish() {
                sh.settle(); g.finished = true;
                const best = Math.max(...g.scores), w = g.scores.map((v, i) => (v === best ? i : -1)).filter(i => i >= 0);
                g.status = N === 1 ? i18n('Terminée : {pts}', {pts: api.plural(best, 'point')}) : w.length === 1 ? i18n('{name} gagne avec {pts} !', {name: nameOf(w[0]), pts: api.plural(best, 'point')}) : i18n('Égalité à {pts} !', {pts: api.plural(best, 'point')});
                const human = c.players.some(p => !p.ai);
                if (human) { const rec = Pl.records.add('comptebon', `${c.rounds}-${c.target}`, N === 1 || w.some(i => !c.players[i].ai) ? 'w' : 'l', N === 1 ? {v: best, label: api.plural(best, 'point')} : null, {g}); msg = rec.newBest && N === 1 ? i18n('🏆 Nouveau record : {n} !', {n: api.plural(best, 'point')}) : ''; }
                api.save(); api.sidebar(); draw();
            }
            const stepTxt = s => `${s[0]} ${OPS_TXT[s[1]]} ${s[2]} = ${s[3]}`;
            const evTxt = ev => (ev ? i18n(ev.k, ev.v) : '');
            function draw() {
                const tu = cur();
                if (tu && !tu.done && !over() && c.players[tu.pl].ai) { aiTurn(); return; }
                if (tu && !tu.done) turnStart();
                api.sub([c.target === 'annee' ? i18n('📅 Une année de l’arbre') : i18n('Au hasard (101 à 999)'), i18n('Tirage {n} sur {total}', {n: g.t + 1, total: g.turns.length})].join(' · '));
                const list = tu ? tokens(tu) : [], vals = tu ? stepVals(tu) : [], left = c.time && tu && !tu.done ? Math.max(0, c.time * 1000 - (sh.elapsed() - (tu.t0 || 0))) : 0;
                const status = over() ? `🏁 ${esc(g.status)}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : tu.done ? esc(tu.diff === 0 ? i18n('🎉 Le compte est bon !') : i18n('{name} : {n}, à {d} du compte.', {name: nameOf(tu.pl), n: tu.best, d: tu.diff})) : esc(N > 1 ? i18n('À {name} de calculer.', {name: nameOf(tu.pl)}) : i18n('Choisis une plaque, une opération, une autre plaque.'));
                const hint = sel ? (sel.o ? i18n('{a} {op} … : choisis la deuxième plaque.', {a: list.find(x => x.id === sel.a)?.v, op: OPS_TXT[sel.o]}) : i18n('{a} : choisis une opération.', {a: list.find(x => x.id === sel.a)?.v})) : '';
                host.innerHTML = `${sh.bar(c.players.map((p, i) => ({name: nameOf(i), color: p.color, ai: p.ai, score: g.scores[i], on: !over() && tu?.pl === i})))}
                  <div class="goose-game-layout jdf jcb"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jcb-table ${sh.paused ? 'jp-hide' : ''}">
                      ${g.note ? `<p class="muted jf-small">${esc(g.note)}</p>` : ''}
                      ${tu ? `<div class="jcb-target"><small>${esc(i18n('Le nombre à atteindre'))}</small><b data-jcb-target>${tu.target}</b>${tu.ev ? `<span class="jcb-ev">📅 ${esc(i18n('{what} en {y}', {what: evTxt(tu.ev), y: String(tu.ev.y)}))}</span>` : ''}</div>
                      <div class="jcb-toks" role="group" aria-label="${esc(i18n('Les plaques'))}">${list.map(x => `<button type="button" class="jcb-tok ${x.fresh ? 'is-fresh' : ''} ${sel?.a === x.id ? 'is-sel' : ''} ${x.v === tu.target ? 'is-win' : ''}" data-jcb-tok="${x.id}" ${tu.done || over() ? 'disabled' : ''}>${x.v}</button>`).join('')}</div>
                      <div class="jcb-ops" role="group" aria-label="${esc(i18n('Les opérations'))}">${OPS.map(o => `<button type="button" class="jcb-op ${sel?.o === o ? 'is-sel' : ''}" data-jcb-op="${o}" ${!sel || tu.done || over() ? 'disabled' : ''} aria-label="${esc(o)}">${OPS_TXT[o]}</button>`).join('')}</div>
                      ${hint ? `<p class="jf-small">${esc(hint)}</p>` : ''}
                      <ol class="jcb-steps" aria-label="${esc(i18n('Les calculs'))}">${vals.map(s => `<li>${esc(stepTxt(s))}</li>`).join('')}</ol>
                      ${tu.done ? `<div class="jcb-res"><p><b>${esc(i18n('{n} points', {n: tu.pts}))}</b> · ${esc(i18n('{name} : {n}', {name: nameOf(tu.pl), n: tu.best}))}</p>
                        <p class="jf-small"><b>${esc(tu.sol.diff === 0 ? i18n('Une solution :') : i18n('Le plus proche possible ({n}) :', {n: tu.sol.best}))}</b> ${esc(tu.sol.steps.map(stepTxt).join(' ; ') || String(tu.sol.best))}</p>
                        ${over() ? '' : `<button type="button" class="button small" data-jcb-next>${esc(g.t + 1 >= g.turns.length ? i18n('Voir le résultat') : i18n('Tirage suivant'))} ▶</button>`}</div>`
                        : `<div class="jdf-acts"><button type="button" class="button small" data-jcb-stop>✓ ${esc(i18n('Je m’arrête là'))}</button><button type="button" class="button small secondary" data-jcb-clear ${tu.steps.length ? '' : 'disabled'}>${esc(i18n('Effacer les calculs'))}</button></div>`}` : ''}
                    </div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${left ? `<p class="jsy-left">⏱ <b data-jcb-left>${esc(sh.fmt(left))}</b> <small>${esc(i18n('restantes'))}</small></p>` : ''}
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      ${N === 1 ? Pl.records.html('comptebon', `${c.rounds}-${c.target}`, i18n('{n} tirages', {n: c.rounds})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touches + − * / pour l’opération. ⌘Z défait un calcul, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jcb-tok]').forEach(b => b.addEventListener('click', () => clickTok(Number(b.dataset.jcbTok)), sig));
                host.querySelectorAll('[data-jcb-op]').forEach(b => b.addEventListener('click', () => { if (sel) { sel.o = b.dataset.jcbOp; draw(); } }, sig));
                host.querySelector('[data-jcb-stop]')?.addEventListener('click', endTurn, sig);
                host.querySelector('[data-jcb-clear]')?.addEventListener('click', clear, sig);
                host.querySelector('[data-jcb-next]')?.addEventListener('click', next, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════ ✏️ Mots en grille ═════════ */
    const GRI_RULES = () => `<p>${i18n('Une grille de mots croisés : chaque mot croise au moins un autre mot. Touche une case (ou une définition), puis tape les lettres au clavier ou avec les touches à l’écran. Un deuxième toucher sur la case change le sens (→ ou ↓).')}</p>
        <p>${i18n('Les mots s’écrivent en capitales, sans accents ni traits d’union. Avec les mots de la famille, les définitions viennent des fiches (jamais d’une personne vivante ni d’une fiche confidentielle).')}</p>
        <p>${i18n('✓ Vérifier montre les lettres fausses ; 💡 donne la lettre de la case choisie ; ↶ (⌘Z) défait la dernière lettre.')}</p>`;
    /** les mots et les définitions de la famille → [{w, k, v}] (k : la définition à traduire) */
    function familyWords(data, list) {
        const out = new Map(), by = new Map(list.map(p => [p.id, p]));
        const add = (w, k, v) => { const u = E().grille.up(w); if (u.length >= 3 && u.length <= 12 && !out.has(u)) out.set(u, {w: u, k, v}); };
        const parents = new Map(), spouses = new Map();
        (data?.families || []).forEach(f => { (f.c || []).forEach(ch => parents.set(ch, [f.a, f.b])); if (f.a && f.b) { spouses.set(f.a, [...(spouses.get(f.a) || []), f.b]); spouses.set(f.b, [...(spouses.get(f.b) || []), f.a]); } });
        list.forEach(p => {
            if (p.job && !/\s/.test(p.job.trim())) add(p.job, 'Le métier de {name}', {name: p.name});
            if (p.btown && !/[\s-]/.test(p.btown)) add(p.btown, 'Le lieu de naissance de {name}', {name: p.name});
            (parents.get(p.id) || []).forEach(id => { const q = by.get(id); if (!q || !first1(q)) return; add(first1(q), q.g === 'f' ? 'Le prénom de la mère de {name}' : 'Le prénom du père de {name}', {name: p.name}); });
            (spouses.get(p.id) || []).forEach(id => { const q = by.get(id); if (q && q.last && !/[\s-]/.test(q.last)) add(q.last, 'Le nom de famille de l’époux ou l’épouse de {name}', {name: p.name}); });
        });
        return [...out.values()];
    }
    const genericWords = () => E().grille.GENERIC.map(([w, k]) => ({w, k, gen: 1}));
    const SIZES = {8: 'Petite', 12: SENS('Moyenne', 'medium'), 16: 'Grande'};
    J().register({
        key: 'grillemots', short: 'Mots en grille', icon: '✏️', label: '✏️ Mots en grille', title: 'Mots en grille', eyebrow: 'MOTS EN GRILLE',
        desc: 'Une grille de mots croisés faite avec les prénoms, les villages, les métiers et les noms de la famille, et des définitions simples. Ou avec des mots de tous les jours.',
        rulesHint: 'Touche une case ou une définition, puis tape les lettres. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : La grille du dimanche', fieldsTitle: 'La grille',
        scope: false, players: {min: 1, max: 1, def: 1},
        defaults: () => ({words: 'famille', size: 12, hints: 5}),
        clean: c => ({...c, words: c.words === 'generique' ? 'generique' : 'famille', size: SIZES[c.size] ? Number(c.size) : 12, hints: cleanHints(c.hints)}),
        ready: [{k: 'famille', name: 'Les mots de la famille', hint: 'Prénoms, lieux, métiers, noms', cfg: {words: 'famille'}}, {k: 'generique', name: 'Les mots de tous les jours', hint: 'Sans l’arbre', cfg: {words: 'generique'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les mots'))}</span>${h.seg('words', [['famille', h.esc(i18n('👪 Les mots de la famille'))], ['generique', h.esc(i18n('📖 Des mots de tous les jours (en français)'))]], c.words)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('La taille'))}</span>${h.seg('size', Object.entries(SIZES).map(([v, t]) => [v, h.esc(i18n(t, {ctx: 'grille'}))]), c.size)}</div>${hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'words') c.words = v; if (k === 'size') c.size = Number(v); if (k === 'hints') c.hints = Number(v); },
        async start(c) {
            const R = Lg().rng(`${c.seed}:grille`); let words = [], note = '';
            if (c.words === 'famille') { const {data, list} = await people(); words = familyWords(data, list); }
            if (c.words === 'famille' && words.length < 6) { note = i18n('L’arbre ne donne pas assez de mots : la grille est complétée avec des mots de tous les jours.'); words = [...words, ...genericWords()]; }
            if (!words.length) words = genericWords();
            const fam = Lg().shuffle(words.filter(x => !x.gen), R), gen = Lg().shuffle(words.filter(x => x.gen), R);
            let gr = null;
            for (let k = 0; k < 6; k++) { // quelques essais : on garde la grille qui pose le plus de mots
                const pick = [...Lg().shuffle(fam, R), ...gen].slice(0, Math.round(c.size * 1.6)), t = E().grille.crossword(pick, 15);
                if (!gr || t.placed.length > gr.placed.length) gr = t;
                if (gr.placed.length >= c.size) break;
            }
            return {gr, typed: {}, bad: [], sel: gr.placed[0] ? {r: gr.placed[0].r, c: gr.placed[0].c, dir: gr.placed[0].dir} : null, hist: [], hintsLeft: c.hints, note, gaveUp: false, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), G = () => E().grille, gr = g.gr;
            let msg = '';
            const over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {
                game: 'grillemots', title: 'Mots en grille', rulesHtml: GRI_RULES,
                canUndo: () => (g.hist || []).length > 0 && !over(), onUndo: undo,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || e.ctrlKey || e.metaKey || e.altKey || over()) return false;
                    if (/^[a-zà-ÿ]$/i.test(e.key)) { e.preventDefault(); type(G().up(e.key)); return true; }
                    if (e.key === 'Backspace') { e.preventDefault(); erase(); return true; }
                    const d = {ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0]}[e.key];
                    if (d && g.sel) { e.preventDefault(); let r = g.sel.r + d[0], cc = g.sel.c + d[1]; while (r >= 0 && cc >= 0 && r < gr.rows && cc < gr.cols && !gr.cells[`${r},${cc}`]) { r += d[0]; cc += d[1]; } if (gr.cells[`${r},${cc}`]) { g.sel = {r, c: cc, dir: d[0] ? 'v' : 'h'}; fixDir(); draw(); } return true; }
                    if ((e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('button')) { if (g.sel) { e.preventDefault(); toggleDir(); return true; } }
                    return false;
                },
            });
            const wordsAt = (r, cc) => gr.placed.filter(p => G().wordCells(p).includes(`${r},${cc}`));
            const curWord = () => { if (!g.sel) return null; const l = wordsAt(g.sel.r, g.sel.c); return l.find(p => p.dir === g.sel.dir) || l[0] || null; };
            function fixDir() { const w = curWord(); if (w) g.sel.dir = w.dir; }
            function toggleDir() { const l = wordsAt(g.sel.r, g.sel.c); if (l.length > 1) { g.sel.dir = g.sel.dir === 'h' ? 'v' : 'h'; draw(); } }
            function selCell(r, cc) {
                if (over() || sh.paused) return;
                if (g.sel && g.sel.r === r && g.sel.c === cc) { toggleDir(); return; }
                g.sel = {r, c: cc, dir: g.sel?.dir || 'h'}; fixDir(); api.save(); draw();
            }
            function advance(back = false) {
                const w = curWord(); if (!w) return; const cells = G().wordCells(w), i = cells.indexOf(`${g.sel.r},${g.sel.c}`), j = back ? i - 1 : i + 1;
                if (j >= 0 && j < cells.length) { const [r, cc] = cells[j].split(',').map(Number); g.sel = {r, c: cc, dir: w.dir}; }
            }
            function setLetter(k, ch) { const prev = g.typed[k] || ''; if (prev === ch) return false; g.hist = [...(g.hist || []), [k, prev]].slice(-300); if (ch) g.typed[k] = ch; else delete g.typed[k]; g.bad = (g.bad || []).filter(x => x !== k); return true; }
            function type(ch) {
                if (!g.sel || over() || sh.paused || !ch) return;
                const k = `${g.sel.r},${g.sel.c}`; if ((g.rev || []).includes(k)) { advance(); draw(); return; }
                setLetter(k, ch); advance(); check(); api.save(); draw();
            }
            function erase() {
                if (!g.sel || over()) return; const k = `${g.sel.r},${g.sel.c}`;
                if (!g.typed[k] || (g.rev || []).includes(k)) advance(true);
                const k2 = `${g.sel.r},${g.sel.c}`; if (!(g.rev || []).includes(k2)) setLetter(k2, '');
                api.save(); draw();
            }
            function undo() { const last = (g.hist || []).pop(); if (!last) return; const [k, prev] = last; if (prev) g.typed[k] = prev; else delete g.typed[k]; g.rev = (g.rev || []).filter(x => x !== k); msg = ''; api.save(); draw(); }
            function verify() { g.bad = G().wrong(gr, g.typed); msg = g.bad.length ? i18n('{n} lettres à revoir (en rouge).', {n: g.bad.length}) : i18n('Pas d’erreur pour l’instant.'); api.save(); draw(); }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                let k = g.sel ? `${g.sel.r},${g.sel.c}` : '';
                if (!k || g.typed[k] === gr.cells[k]) k = Object.keys(gr.cells).find(x => g.typed[x] !== gr.cells[x]) || '';
                if (!k) return;
                setLetter(k, gr.cells[k]); g.rev = [...(g.rev || []), k]; g.hintsLeft--; check(); api.save(); draw();
            }
            function check() { if (G().done(gr, g.typed)) { sh.settle(); g.finished = true; const ms = sh.elapsed(); g.status = i18n('Grille remplie en {time}', {time: sh.fmt(ms)}); const rec = Pl.records.add('grillemots', `${c.words}-${c.size}`, 'w', {v: Math.round(ms / 1000), label: sh.fmt(ms), low: true}, {g}); msg = rec.newBest && rec.rec.w > 1 ? i18n('🏆 Nouveau record : {time} !', {time: sh.fmt(ms)}) : ''; api.sidebar(); } }
            function giveUp() { sh.settle(); Object.entries(gr.cells).forEach(([k, ch]) => { g.typed[k] = ch; }); g.gaveUp = true; g.finished = true; g.status = i18n('Solution montrée'); g.bad = []; api.save(); api.sidebar(); draw(); }
            const clueTxt = p => (p.gen ? i18n(p.k) : i18n(p.k, p.v));
            function draw() {
                const refocus = !!document.activeElement?.closest?.('.jgr-grid'), cw = curWord(), on = new Set(cw ? G().wordCells(cw) : []), bad = new Set(g.bad || []), rev = new Set(g.rev || []), num = new Map(gr.placed.map(p => [`${p.r},${p.c}`, p.n]));
                api.sub([i18n(c.words === 'famille' ? '👪 Les mots de la famille' : '📖 Des mots de tous les jours (en français)'), api.plural(gr.placed.length, 'mot')].join(' · '));
                const filled = Object.keys(gr.cells).filter(k => g.typed[k]).length, total = Object.keys(gr.cells).length;
                const status = over() ? `${g.gaveUp ? '👁' : '🎉'} ${esc(g.gaveUp ? i18n('Voici la solution.') : i18n('La grille est remplie !'))}` : sh.paused ? `⏸ ${esc(i18n('En pause'))}` : esc(i18n('{n} cases remplies sur {total}', {n: filled, total}));
                const cells = [];
                for (let r = 0; r < gr.rows; r++) for (let cc = 0; cc < gr.cols; cc++) {
                    const k = `${r},${cc}`;
                    if (!gr.cells[k]) { cells.push('<i class="jgr-x" aria-hidden="true"></i>'); continue; }
                    const isSel = g.sel && g.sel.r === r && g.sel.c === cc;
                    cells.push(`<button type="button" class="jgr-c ${on.has(k) ? 'is-word' : ''} ${isSel ? 'is-sel' : ''} ${bad.has(k) ? 'is-bad' : ''} ${rev.has(k) ? 'is-rev' : ''}" data-r="${r}" data-c="${cc}" tabindex="${isSel ? 0 : -1}" aria-label="${esc(i18n('Case {r}, {c}', {r: r + 1, c: cc + 1}))}">${num.has(k) ? `<small>${num.get(k)}</small>` : ''}<b>${esc(g.typed[k] || '')}</b></button>`);
                }
                const clues = d => gr.placed.filter(p => p.dir === d).sort((a, b) => a.n - b.n).map(p => `<li><button type="button" class="jgr-clue ${cw === p ? 'is-on' : ''} ${G().wordCells(p).every(k => g.typed[k] === gr.cells[k]) ? 'is-done' : ''}" data-jgr-w="${gr.placed.indexOf(p)}"><b>${p.n}.</b> ${esc(clueTxt(p))} <small>(${p.w.length})</small></button></li>`).join('');
                host.innerHTML = `${sh.bar([{name: c.players[0]?.name || i18n('Joueur {n}', {n: 1}), color: c.players[0]?.color, on: !over(), score: `${filled}/${total}`}])}
                  <div class="goose-game-layout jdf jgr"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="${sh.paused ? 'jp-hide' : ''}">
                      ${g.note ? `<p class="muted jf-small">${esc(g.note)}</p>` : ''}
                      ${cw && !over() ? `<p class="jgr-now"><b>${cw.n} ${cw.dir === 'h' ? '→' : '↓'}</b> ${esc(clueTxt(cw))} <small>(${cw.w.length})</small></p>` : ''}
                      <div class="jgr-scroll"><div class="jgr-grid" style="--cols:${gr.cols}" role="grid" aria-label="${esc(i18n('La grille'))}">${cells.join('')}</div></div>
                      ${over() ? '' : `<div class="jmo-keys jgr-keys" role="group" aria-label="${esc(i18n('Les lettres', {ctx: 'alphabet'}))}">${[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map(l => `<button type="button" data-jgr-k="${l}">${l}</button>`).join('')}<button type="button" data-jgr-k="" aria-label="${esc(i18n('Effacer'))}">⌫</button></div>`}
                      <div class="jgr-clues"><div><b>${esc(i18n('Horizontalement'))}</b><ol>${clues('h')}</ol></div><div><b>${esc(i18n('Verticalement'))}</b><ol>${clues('v')}</ol></div></div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${msg ? `<p class="jp-newrec">${esc(msg)}</p>` : ''}
                      <div class="jdf-acts">${over() ? '' : `<button type="button" class="button small secondary" data-jgr-check>✓ ${esc(i18n('Vérifier'))}</button>${c.hints ? `<button type="button" class="button small secondary" data-jgr-hint ${g.hintsLeft > 0 ? '' : 'disabled'}>💡 ${esc(i18n('Une lettre'))} <b>${g.hintsLeft}</b></button>` : ''}<button type="button" class="button small secondary" data-jgr-give>👁 ${esc(i18n('Voir la solution'))}</button>`}</div>
                      ${Pl.records.html('grillemots', `${c.words}-${c.size}`, i18n(SIZES[c.size], {ctx: 'grille'}))}
                      <p class="muted jf-small">${esc(i18n('Tape les lettres au clavier ; flèches pour bouger, Espace change le sens. ⌘Z défait, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                if (refocus) host.querySelector('.jgr-c.is-sel')?.focus();
                const sig = {signal: api.signal};
                host.querySelector('.jgr-grid').addEventListener('click', e => { const b = e.target.closest('[data-r]'); if (b) selCell(Number(b.dataset.r), Number(b.dataset.c)); }, sig);
                host.querySelectorAll('[data-jgr-k]').forEach(b => b.addEventListener('click', () => (b.dataset.jgrK ? type(b.dataset.jgrK) : erase()), sig));
                host.querySelectorAll('[data-jgr-w]').forEach(b => b.addEventListener('click', () => { const p = gr.placed[Number(b.dataset.jgrW)]; if (!p || over()) return; const k = G().wordCells(p).find(x => g.typed[x] !== gr.cells[x]) || G().wordCells(p)[0], [r, cc] = k.split(',').map(Number); g.sel = {r, c: cc, dir: p.dir}; api.save(); draw(); }, sig));
                host.querySelector('[data-jgr-check]')?.addEventListener('click', verify, sig);
                host.querySelector('[data-jgr-hint]')?.addEventListener('click', giveHint, sig);
                host.querySelector('[data-jgr-give]')?.addEventListener('click', giveUp, sig);
            }
            api.onCleanup(() => { sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
