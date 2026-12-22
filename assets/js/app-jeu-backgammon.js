/* LCNDA — 🟤 Backgammon (Jeux de la famille, app-jeu-famille.js ; barre commune app-jeu-plateau.js ; moteur app-jeu-backgammon-moteur.js).
 * Règles complètes (doubles, prises, rentrée, sortie, gammon, backgammon), videau au choix, match en 1, 3, 5 ou 7 points (règle de Crawford).
 * À deux sur le même écran ou contre l'ordinateur (facile, moyen, difficile). Un ancêtre par joueur (prénom ou portrait) sur ses dames.
 * L'écran sert aussi au ⚪ jacquet (app-jeu-des3.js, moteur app-jeu-jacquet-moteur.js) : window.LCNDA_BACKGAMMON_UI.mount(host, g, api, {E, key, title, rules, board}).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, B = () => window.LCNDA_BACKGAMMON, P = () => window.LCNDA_JEUX_PLATEAU, P2 = () => window.LCNDA_JEUX_PLATEAU2;
    if (!J() || !P()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const KINDS = {simple: 'une partie simple', gammon: 'un gammon (×2)', backgammon: 'un backgammon (×3)', refus: 'le videau refusé', abandon: 'abandon', mars: 'la marche (×2)'};
    const RULES = c => `<p>${i18n('Chacun a <b>15 dames</b>. Les blancs avancent de la flèche 24 vers la flèche 1 (en bas à droite) et les sortent de là ; les noirs font le tour dans l’autre sens.')}</p>
        <ul><li>${i18n('<b>Départ</b> : chacun lance un dé ; le plus fort commence et joue les deux dés.')}</li>
        <li>${i18n('<b>Avancer</b> : chaque dé fait avancer une dame de ce nombre de flèches (une dame peut utiliser les deux dés). Un <b>double</b> se joue quatre fois.')}</li>
        <li>${i18n('On peut se poser sur une flèche vide, à soi, ou où l’autre n’a qu’<b>une dame</b> (un « blot ») : elle est <b>frappée</b> et va sur la barre. Une flèche avec 2 dames de l’autre est fermée.')}</li>
        <li>${i18n('<b>Rentrer</b> : une dame sur la barre doit rentrer dans le jan de l’autre (flèches 24 à 19 pour les blancs) avant tout autre coup.')}</li>
        <li>${i18n('Il faut jouer <b>le plus de dés possible</b> ; si un seul des deux passe, il faut jouer le plus fort.')}</li>
        <li>${i18n('<b>Sortir</b> : quand ses 15 dames sont dans son jan intérieur (flèches 1 à 6), on les sort avec le dé exact ; un dé plus fort sort la dame la plus éloignée s’il n’y en a pas plus loin.')}</li>
        <li>${i18n('<b>Gagner</b> : le premier qui a sorti ses 15 dames. Si l’autre n’en a sorti aucune : <b>gammon</b> (2 points) ; s’il a encore une dame sur la barre ou dans le jan du gagnant : <b>backgammon</b> (3 points).')}</li>
        ${c.cube ? `<li>${i18n('<b>Le videau</b> : avant de lancer, on peut proposer de doubler la mise. L’autre accepte (il garde alors le videau et lui seul pourra redoubler) ou refuse et perd la partie à la mise d’avant. En match, pas de videau dans la partie qui suit le moment où un joueur arrive à 1 point du but (règle de Crawford).')}</li>` : ''}</ul>
        <p>${i18n('<b>Jouer</b> : touche une dame (ou la barre) puis la flèche d’arrivée (ou glisse-la) ; « Sortie » à droite pour sortir. Clavier : flèches, Entrée. ↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    const DEF = {
        key: 'backgammon', short: 'Backgammon', icon: '🟤', label: '🟤 Backgammon', title: 'Backgammon', eyebrow: 'BACKGAMMON',
        desc: 'Le jacquet anglais : 15 dames, deux dés, des prises, la barre et la sortie. Videau et match au choix. À deux ou contre l’ordinateur.',
        rulesHint: 'Sors tes 15 dames avant l’autre. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le backgammon de l’été', fieldsTitle: 'La partie',
        scope: false, players: {min: 2, max: 2, def: 2},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({match: 1, cube: true, hints: 3, fam: ''}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, match: [1, 3, 5, 7].includes(Number(c.match)) ? Number(c.match) : 1, cube: c.cube !== false, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3, fam: P2().famClean(c.fam)}; },
        ready: [{k: 'une', name: 'Une partie', hint: 'Avec le videau', cfg: {match: 1, cube: true}},
            {k: 'match5', name: 'Un match en 5 points', hint: 'Videau et règle de Crawford', cfg: {match: 5, cube: true}},
            {k: 'simple', name: 'Sans videau', hint: 'Pour apprendre', cfg: {match: 1, cube: false}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le match'))}</span>${h.seg('match', [[1, h.esc(i18n('Une partie'))], [3, h.esc(i18n('En {n} points', {n: 3}))], [5, h.esc(i18n('En {n} points', {n: 5}))], [7, h.esc(i18n('En {n} points', {n: 7}))]], c.match)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [3, '3'], [5, '5'], [10, '10']], c.hints)}</div>
            ${P2().famField(c, h)}
            <div class="jf-checks">${h.toggle('data-jpb-cube', c.cube, i18n('×2 Le videau (doubler la mise)'))}</div>`,
        onSeg: (k, v, c) => { if (k === 'match') c.match = Number(v); if (k === 'hints') c.hints = Number(v); if (k === 'fam') c.fam = P2().famClean(v); },
        onChange(t, c) { if (t.matches('[data-jpb-cube]')) c.cube = t.checked; if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => `<span class="jp-side">${i === 0 ? i18n('○ Blancs (en bas)') : i18n('● Noirs (en haut)')}</span>${P().levelSelect(p)}`,
        async start(c) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const L = window.LCNDA_JEUX_LOGIQUE, s = B().create();
            B().openingRoll(s, L.rng(`${c.seed}:ouverture1`));
            const fams = await P2().famPick(c.seed, 2, c.fam);
            return {s, rc: 0, hist: [], fams, hintsLeft: c.hints, score: [0, 0], gameNo: 1, crawford: false, crawfordDone: false, offer: null, result: null, round: 1, ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api, o = {}) {
            const {esc} = api, c = g.cfg, Pl = P(), E = o.E || B(), L = api.L, KEY = o.key || 'backgammon';
            const nameOf = p => c.players[p]?.name || (p ? i18n('Noirs') : i18n('Blancs'));
            const human = p => !c.players[p]?.ai;
            const rnd = () => L.rng(`${c.seed}:${g.gameNo}:${g.rc++}`)();
            let busy = false, token = 0, hint = null, sel = null, lastMsg = '', flash = '';
            const gameOver = () => !!g.result;
            const over = () => !!g.finished;
            const snap = () => JSON.stringify({s: g.s, rc: g.rc, offer: g.offer});
            const push = () => { g.hist.push(snap()); if (g.hist.length > 200) g.hist.shift(); };
            const sh = Pl.shell(host, g, api, {
                game: KEY, title: o.title || 'Backgammon', rulesHtml: () => (o.rules || RULES)(c),
                canUndo: () => g.hist.length > 0 && !gameOver(), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => { if (e.key === 'Escape' && sel != null) { sel = null; draw(); return true; } return false; },
                menu: () => [gameOver() ? null : {icon: '🏳', label: 'Abandonner', danger: true, run: resign}].filter(Boolean),
            });
            const cubeOn = () => c.cube && !g.crawford;
            /* ─── fin d'une partie, fin du match ─── */
            function finishGame(w, points, kind) {
                sh.settle();
                g.result = {w, points, kind}; g.score[w] += points; g.offer = null; sel = null; hint = null;
                if (g.score[w] >= c.match) {
                    g.finished = true; g.status = i18n('{name} a gagné', {name: nameOf(w)});
                    const ai = [0, 1].find(p => c.players[p]?.ai);
                    if (ai != null) { const me = 1 - ai, res = w === me ? 'w' : 'l'; if (Pl.records.add(KEY, `ia-${c.players[ai].ai}-${c.match}`, res, null, {g}).newBest) lastMsg = i18n('🏆 Nouveau record !'); }
                } else g.status = i18n('Partie {n} : {name} marque {p}', {n: g.gameNo, name: nameOf(w), p: points});
                api.save(); api.sidebar();
            }
            function nextGame() {
                const a = g.score[0], b = g.score[1];
                const crawNow = c.match > 1 && c.cube && !g.crawfordDone && (a === c.match - 1 || b === c.match - 1);
                g.crawford = crawNow; if (crawNow) g.crawfordDone = true;
                g.gameNo++; g.rc = 0; g.s = E.create(c); E.openingRoll(g.s, L.rng(`${c.seed}:ouverture${g.gameNo}`)); g.hist = []; g.result = null; g.offer = null; flash = '';
                g.status = i18n('Partie en cours'); api.save(); api.sidebar(); draw();
            }
            /* ─── les gestes ─── */
            function afterStep() {
                const s = g.s, st = E.status(s);
                if (st.over) { finishGame(st.winner, st.points, st.kind); draw(); return; }
                if (!E.legalSteps(s).length) { if (s.dice.length && human(s.turn)) flash = i18n('Les autres dés ne peuvent pas être joués.'); E.endTurn(s); g.status = i18n('Au tour de {name}', {name: nameOf(s.turn)}); }
                api.save(); draw();
            }
            function doSteps(steps) {
                sh.settle(); hint = null; sel = null; flash = '';
                push();
                for (const m of steps) if (!E.play(g.s, m)) break;
                afterStep();
            }
            function doRoll() {
                if (gameOver() || g.s.dice.length || g.offer) return;
                sh.settle(); push(); E.roll(g.s, rnd); hint = null; flash = '';
                if (!E.legalSteps(g.s).length) { flash = i18n('{name} fait {a} et {b} : aucun coup possible.', {name: nameOf(g.s.turn), a: g.s.rolled[0], b: g.s.rolled[1]}); E.endTurn(g.s); }
                api.save(); draw();
            }
            function offerDouble() {
                if (!cubeOn() || !E.canDouble(g.s, g.crawford) || g.offer) return;
                push(); g.offer = {by: g.s.turn}; api.save();
                const other = 1 - g.s.turn;
                if (!human(other)) { const take = E.aiTake(g.s, c.players[other].ai); setTimeout(() => answer(take), Pl.calm() ? 0 : 400); }
                draw();
            }
            function answer(take) {
                if (!g.offer) return;
                const by = g.offer.by;
                if (take) { E.doubleTaken(g.s); g.offer = null; flash = i18n('{name} accepte : la mise passe à {n}.', {name: nameOf(1 - by), n: g.s.cube}); api.save(); draw(); }
                else { g.offer = null; flash = i18n('{name} refuse le videau.', {name: nameOf(1 - by)}); finishGame(by, g.s.cube, 'refus'); draw(); }
            }
            function undo() {
                if (!g.hist.length || gameOver()) return; token++; busy = false;
                let x;
                do { x = JSON.parse(g.hist.pop()); } while (g.hist.length && !human(x.s.turn));
                g.s = x.s; g.rc = x.rc; g.offer = x.offer; sel = null; hint = null; flash = ''; g.status = i18n('Partie en cours'); api.save(); draw();
            }
            function giveHint() {
                if (gameOver() || busy || !(g.hintsLeft > 0) || !human(g.s.turn) || !g.s.dice.length) return;
                const steps = E.aiSteps(E.clone(g.s), 'moyen'); if (!steps.length) return;
                g.hintsLeft--; hint = steps; sel = null; api.save(); draw();
            }
            async function resign() {
                const side = human(g.s.turn) ? g.s.turn : [0, 1].find(human);
                const ok = !api.A?.confirmBox || await api.A.confirmBox(i18n('{name} abandonne : la partie est perdue.', {name: nameOf(side)}), {title: i18n('Abandonner la partie ?'), okLabel: i18n('Abandonner'), danger: true});
                if (!ok) return; finishGame(1 - side, (g.s.cube || 1), 'abandon'); draw();
            }
            function maybeAI() {
                if (gameOver() || sh.paused || busy) return;
                const s = g.s;
                if (g.offer) return; // réponse d'une personne attendue (ou de l'ordinateur, déjà en route)
                if (human(s.turn)) return;
                busy = true; const my = ++token, level = c.players[s.turn].ai;
                setTimeout(() => {
                    if (my !== token || !host.isConnected) return; busy = false;
                    if (sh.paused || gameOver()) { draw(); return; }
                    if (!g.s.dice.length) {
                        if (cubeOn() && E.canDouble(g.s, g.crawford) && E.aiDouble(g.s, level)) {
                            push(); g.offer = {by: g.s.turn}; api.save();
                            if (!human(1 - g.s.turn)) answer(E.aiTake(g.s, c.players[1 - g.s.turn].ai)); else draw();
                            return;
                        }
                        doRoll(); return;
                    }
                    const steps = E.aiSteps(E.clone(g.s), level, rnd);
                    if (!steps.length) { E.endTurn(g.s); api.save(); draw(); return; }
                    doSteps(steps);
                }, Pl.calm() ? 30 : 550);
            }
            /** les arrivées possibles d'une dame (avec un dé ou plusieurs à la suite) : Map(to → steps) */
            function reach(from) {
                const out = new Map(), q = [[E.clone(g.s), from, []]];
                while (q.length) {
                    const [st, pos, steps] = q.shift();
                    for (const m of E.legalSteps(st)) {
                        if (m.from !== pos) continue;
                        const ns = [...steps, m];
                        if (!out.has(m.to) || out.get(m.to).length > ns.length || (out.get(m.to).length === ns.length && out.get(m.to)[0].die > m.die)) out.set(m.to, ns);
                        if (m.to !== E.OFF && ns.length < 4) q.push([E.applyStep(E.clone(st), m), m.to, ns]);
                    }
                }
                return out;
            }
            const ptOf = v => (v === 'bar' ? E.BAR : v === 'off' ? E.OFF : Number(v));
            function tap(v) {
                const s = g.s;
                if (gameOver() || busy || sh.paused || !human(s.turn) || !s.dice.length || g.offer) return;
                const pt = ptOf(v), legal = E.legalSteps(s);
                if (sel != null) {
                    if (pt === sel) { sel = null; draw(); return; }
                    const r = reach(sel); if (r.has(pt)) { doSteps(r.get(pt)); return; }
                }
                if (legal.some(m => m.from === pt)) { sel = pt; draw(); focusPt(v); return; }
                if (s.bar[s.turn] && pt !== E.BAR) api.toast?.(i18n('Une dame sur la barre doit d’abord rentrer.'));
                sel = null; draw();
            }
            const focusPt = v => { const b = host.querySelector(`.jpb-board [data-pt="${v}"]`); if (b) { host.querySelectorAll('.jpb-board [data-pt]').forEach(x => { x.tabIndex = -1; }); b.tabIndex = 0; b.focus(); } };
            function draw() {
                const s = g.s, turnHuman = !gameOver() && human(s.turn) && !busy && !sh.paused && !g.offer, fam = p => g.fams?.[p];
                const legal = turnHuman && s.dice.length ? E.legalSteps(s) : [], from = new Set(legal.map(m => m.from)), dests = sel != null ? reach(sel) : new Map();
                const hintFrom = new Set(hint ? hint.map(m => m.from) : []), hintTo = new Set(hint ? hint.map(m => m.to) : []);
                api.sub([c.match > 1 ? i18n('Match en {n} points', {n: c.match}) : i18n('Une partie'), i18n('Partie {n}', {n: g.gameNo}), `${nameOf(0)} ${g.score[0]} – ${g.score[1]} ${nameOf(1)}`].join(' · '));
                const stack = (n, p, max = 5) => { const k = Math.min(n, max); let h = ''; for (let j = 0; j < k; j++) h += `<span class="jpb-ck ${p ? 'is-b' : 'is-w'}">${j === k - 1 ? P2().famFace(api, fam(p), c.fam, 16) : ''}${j === k - 1 && n > max ? `<b class="jpb-more">${n}</b>` : ''}</span>`; return h; };
                const point = (i, x, y) => {
                    const v = s.b[i], n = Math.abs(v), p = v > 0 ? 0 : 1, num = human(0) ? i + 1 : 24 - i;
                    const cls = ['jpb-pt', y === 0 ? 'is-top' : 'is-bot', (i % 2) ? 'is-odd' : 'is-even', sel === i ? 'is-sel' : '', dests.has(i) ? 'is-to' : '', from.has(i) && sel == null ? 'is-mov' : '', hintFrom.has(i) || hintTo.has(i) ? 'is-hint' : ''].filter(Boolean).join(' ');
                    return `<button type="button" class="${cls}" data-pt="${i}" data-x="${x}" data-y="${y}" data-r="${y}" data-c="${x}" style="grid-column:${x + 1};grid-row:${y === 0 ? 1 : 3}" aria-label="${esc(!n ? i18n('Flèche {n}', {n: num}) : p ? i18n('Flèche {n} : {k} noire(s)', {n: num, k: n}) : i18n('Flèche {n} : {k} blanche(s)', {n: num, k: n}))}${dests.has(i) ? esc(i18n(' (case possible)')) : ''}"><em class="jpb-num">${num}</em><span class="jpb-stack">${n ? stack(n, p) : ''}</span>${dests.has(i) ? '<i class="jpb-dot" aria-hidden="true"></i>' : ''}</button>`;
                };
                let cells = '';
                [12, 13, 14, 15, 16, 17].forEach((i, k) => { cells += point(i, k, 0); });
                [18, 19, 20, 21, 22, 23].forEach((i, k) => { cells += point(i, k + 7, 0); });
                [11, 10, 9, 8, 7, 6].forEach((i, k) => { cells += point(i, k, 2); });
                [5, 4, 3, 2, 1, 0].forEach((i, k) => { cells += point(i, k + 7, 2); });
                const barCls = ['jpb-bar', sel === E.BAR ? 'is-sel' : '', from.has(E.BAR) && sel == null ? 'is-mov' : '', hintFrom.has(E.BAR) ? 'is-hint' : ''].filter(Boolean).join(' ');
                cells += `<button type="button" class="${barCls}" data-pt="bar" data-x="6" data-y="1" data-r="1" data-c="6" aria-label="${esc(i18n('La barre : {a} blanches, {b} noires', {a: s.bar[0], b: s.bar[1]}))}"><span class="jpb-stack is-top">${stack(s.bar[1], 1, 4)}</span><span class="jpb-stack">${stack(s.bar[0], 0, 4)}</span></button>`;
                const offCls = ['jpb-off', dests.has(E.OFF) ? 'is-to' : '', hintTo.has(E.OFF) ? 'is-hint' : ''].filter(Boolean).join(' ');
                cells += `<button type="button" class="${offCls}" data-pt="off" data-x="13" data-y="1" data-r="1" data-c="13" aria-label="${esc(i18n('Sortie : {a} blanches, {b} noires', {a: s.off[0], b: s.off[1]}))}${dests.has(E.OFF) ? esc(i18n(' (case possible)')) : ''}"><span class="jpb-offn is-b">${s.off[1]}</span><small>${esc(i18n('Sortie'))}</small><span class="jpb-offn is-w">${s.off[0]}</span></button>`;
                const dice = s.rolled ? `<span class="jpb-dice" aria-label="${esc(i18n('Les dés : {a} et {b}', {a: s.rolled[0], b: s.rolled[1]}))}">${(rem => (s.rolled[0] === s.rolled[1] ? [s.rolled[0], s.rolled[0], s.rolled[0], s.rolled[0]] : s.rolled).map(d => { const x = rem.indexOf(d), used = x < 0; if (!used) rem.splice(x, 1); return `<span class="jpb-die ${s.turn ? 'is-b' : 'is-w'} ${used ? 'is-used' : ''}">${P2().dieSvg(d)}</span>`; }))(s.dice.slice()).join('')}</span>` : '';
                const cube = c.cube ? `<span class="jpb-cube ${g.crawford ? 'is-off' : ''}" title="${esc(g.crawford ? i18n('Partie Crawford : pas de videau') : s.owner < 0 ? i18n('Le videau est au milieu') : i18n('Le videau est à {name}', {name: nameOf(s.owner)}))}">×${s.cube || 1}</span>` : '';
                // les boutons de la partie
                let act = '';
                if (gameOver()) act = g.finished ? '' : `<button type="button" class="button" data-jpb-next>▶ ${esc(i18n('Partie suivante'))}</button>`;
                else if (g.offer) act = human(1 - g.offer.by) ? `<span class="jpb-ask">${esc(i18n('{name} propose de doubler (mise {n}). {other}, tu acceptes ?', {name: nameOf(g.offer.by), n: (s.cube || 1) * 2, other: nameOf(1 - g.offer.by)}))}</span><button type="button" class="button small" data-jpb-take="1">${esc(i18n('J’accepte'))}</button><button type="button" class="button small secondary" data-jpb-take="0">${esc(i18n('Je refuse'))}</button>` : `<span class="jpb-ask">${esc(i18n('L’ordinateur réfléchit au videau…'))}</span>`;
                else if (turnHuman && !s.dice.length) act = `<button type="button" class="button" data-jpb-roll>🎲 ${esc(i18n('Lancer les dés'))}</button>${cubeOn() && E.canDouble(s, g.crawford) ? `<button type="button" class="button secondary" data-jpb-double>×2 ${esc(i18n('Doubler'))}</button>` : ''}`;
                let msg;
                if (g.finished) msg = `🏆 ${esc(i18n('{name} gagne le match !', {name: nameOf(g.result.w)}))}`;
                else if (gameOver()) msg = `🏁 ${esc(i18n('{name} gagne la partie : {kind}, {n} point(s).', {name: nameOf(g.result.w), kind: i18n(KINDS[g.result.kind] || g.result.kind), n: g.result.points}))}`;
                else if (sh.paused) msg = `⏸ ${esc(i18n('En pause'))}`;
                else if (!human(s.turn)) msg = esc(i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: nameOf(s.turn)}));
                else msg = `${esc(i18n('À {name} de jouer', {name: nameOf(s.turn)}))}${s.dice.length ? ` — <b>${esc(s.bar[s.turn] ? i18n('rentre ta dame de la barre') : i18n('{n} dé(s) à jouer', {n: s.dice.length}))}</b>` : ''}`;
                const first = s.first && g.hist.length === 0 && !gameOver() ? i18n('Jet d’ouverture : {a} pour les blancs, {b} pour les noirs.', {a: s.first[0], b: s.first[1]}) : '';
                const aiLevel = [0, 1].map(p => c.players[p]?.ai).find(Boolean);
                host.innerHTML = `${sh.bar([0, 1].map(p => ({name: `${p ? '●' : '○'} ${nameOf(p)}`, color: p ? '#1d1d1d' : '#f4f1ea', ai: c.players[p].ai, on: !gameOver() && s.turn === p, score: c.match > 1 ? g.score[p] : null, extra: `${P2().famBadge(api, fam(p), c.fam)}<small>${esc(i18n('{n} à parcourir', {n: E.pip(s, p)}))}</small>`})))}
                  <div class="goose-game-layout jpb ${o.cls || ''}"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jpb-wrap ${sh.paused ? 'jp-hide' : ''}">
                      <div class="jpb-board" role="group" aria-label="${esc(i18n(o.board || 'Le plateau de backgammon'))}">${cells}<div class="jpb-mid" aria-hidden="true">${dice}${cube}</div></div>
                      <div class="jpb-act">${act}</div></div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${msg}</p>
                      ${lastMsg && g.finished ? `<p class="jp-newrec">${esc(lastMsg)}</p>` : ''}
                      ${first ? `<p class="jf-small jpe-news">🎲 ${esc(first)}</p>` : ''}
                      ${flash ? `<p class="jf-small jpe-news">${esc(flash)}</p>` : ''}
                      ${hint ? `<p class="jf-small jpe-news">💡 ${esc(hint.map(m => E.stepText(s, m)).join(' · '))}</p>` : ''}
                      ${c.match > 1 ? `<p class="jf-small"><b>${esc(i18n('Le match'))}</b> : ${esc(nameOf(0))} ${g.score[0]} – ${g.score[1]} ${esc(nameOf(1))} (${esc(i18n('en {n} points', {n: c.match}))})${g.crawford ? ` · ${esc(i18n('partie Crawford'))}` : ''}</p>` : ''}
                      ${g.finished ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche.'))}</p>` : ''}
                      ${aiLevel ? Pl.records.html(KEY, `ia-${aiLevel}-${c.match}`, i18n('Contre l’ordinateur {level}', {level: i18n(Pl.LEVEL_TXT[aiLevel], {ctx: 'niveau'})})) : ''}
                      <p class="muted jf-small">${esc(i18n('Touche une dame puis sa flèche d’arrivée (ou glisse-la). Clavier : flèches, Entrée. ⌘Z annule, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const board = host.querySelector('.jpb-board');
                P2().pointNav(board, api.signal, '[data-pt]');
                if (sel != null) focusPt(sel === E.BAR ? 'bar' : sel);
                board.addEventListener('click', e => { if (Pl.justDropped(board)) return; const b = e.target.closest('[data-pt]'); if (b) tap(b.dataset.pt); }, {signal: api.signal});
                Pl.boardPointer(board, api.signal, {
                    canPick: b => turnHuman && from.has(ptOf(b.dataset.pt)),
                    pick: b => { sel = ptOf(b.dataset.pt); b.classList.add('is-sel'); },
                    drop: b => tap(b.dataset.pt),
                });
                const q = x => host.querySelector(x), sig = {signal: api.signal};
                q('[data-jpb-roll]')?.addEventListener('click', doRoll, sig);
                q('[data-jpb-double]')?.addEventListener('click', offerDouble, sig);
                q('[data-jpb-next]')?.addEventListener('click', nextGame, sig);
                host.querySelectorAll('[data-jpb-take]').forEach(b => b.addEventListener('click', () => answer(b.dataset.jpbTake === '1'), sig));
                if (!gameOver() && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    };
    J().register(DEF);
    window.LCNDA_BACKGAMMON_UI = {mount: (host, g, api, o) => DEF.mount(host, g, api, o), KINDS};
})();
