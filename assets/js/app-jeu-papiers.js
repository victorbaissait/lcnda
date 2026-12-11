/* LCNDA — 📝 Petits papiers (Jeux de la famille, app-jeu-famille.js) : l'écran. Les règles sont dans app-jeu-papiers-moteur.js (LCNDA_PAPIERS).
 * Un jeu de société sur un seul écran qu'on se passe : des équipes (une ligne par équipe dans « Les joueurs »), un chapeau de papiers
 * (des ancêtres décédés et des lieux de l'arbre proposés, les mots de chacun en plus, écrits en secret si on veut), trois manches
 * (décrire, un seul mot, mimer), un chrono par tour, le score par manche. ↶ Annuler, ⏸ pause (le chrono s'arrête), partie gardée dans ce navigateur.
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, PP = () => window.LCNDA_PAPIERS, Pl = () => window.LCNDA_JEUX_PLATEAU;
    if (!J() || !PP()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const SECS = [[30, '30 s'], [45, '45 s'], [60, '60 s'], [90, '90 s']], COUNT = [[20, '20'], [30, '30'], [40, '40'], [50, '50']];
    const KIND = {person: '👤', place: '📍', word: '✏️'};
    const words = c => String(c.words || '').split(/\n|;/).map(PP().clean).filter(Boolean);
    const rulesHtml = esc => `<ol class="cx-rules-list"><li>${esc(i18n('On forme des équipes (une ligne par équipe dans « Les joueurs »). Chacun écrit des mots ou des noms sur des papiers ; par défaut, l’app en propose : des ancêtres décédés et des lieux de l’arbre.'))}</li>
        <li>${esc(i18n('Chaque équipe joue à son tour, contre la montre : un joueur prend l’écran et fait deviner à son équipe autant de papiers qu’il peut. Papier trouvé : « ✓ Trouvé ! », un point. Trop dur : « ⏭ Passer », il retourne au fond du chapeau.'))}</li>
        <li>${esc(i18n('Le temps est fini : le papier en cours retourne dans le chapeau, et c’est à l’équipe suivante (un autre joueur fait deviner).'))}</li>
        ${PP().ROUNDS.map(r => `<li><b>${r.icon} ${esc(i18n('Manche {n} : {name}', {n: String(r.n), name: i18n(r.name)}))}</b> — ${esc(i18n(r.rule))}</li>`).join('')}
        <li>${esc(i18n('Quand le chapeau est vide, la manche est finie : tous les papiers y retournent pour la manche suivante, et l’équipe qui jouait garde son temps. Après les trois manches, l’équipe qui a le plus de points gagne.'))}</li></ol>`;

    J().register({
        key: 'papiers', short: 'Petits papiers', icon: '📝', label: '📝 Petits papiers', title: 'Petits papiers', eyebrow: 'PETITS PAPIERS',
        desc: 'Le jeu de société des réunions de famille : des noms d’ancêtres, des lieux de l’arbre et vos mots dans un chapeau ; en équipes, trois manches — décrire, un seul mot, mimer — contre la montre, sur un seul écran.',
        rulesHint: 'Une ligne par équipe dans « Les joueurs ». Tout se joue sur cet écran : on se le passe.',
        namePh: 'Ex : Les petits papiers de la cousinade', fieldsTitle: 'Le jeu',
        unit: 'papier possible', unitP: 'papiers possibles', minPeople: 6,
        scope: true, players: {min: 2, max: 4, def: 2},
        playerExtra: i => ({name: i18n('Équipe {n}', {n: String(i + 1)})}),
        defaults: () => ({secs: 45, count: 30, people: true, places: true, write: false, skip: true, words: '', scope: {kind: 'all', gen: 3}}),
        clean: c => ({...c, secs: SECS.some(x => x[0] === Number(c.secs)) ? Number(c.secs) : 45, count: COUNT.some(x => x[0] === Number(c.count)) ? Number(c.count) : 30,
            people: c.people !== false, places: c.places !== false, write: !!c.write, skip: c.skip !== false, words: String(c.words || '').slice(0, 4000)}),
        ready: [{k: 'cous', name: 'La cousinade', hint: '30 papiers, 45 s, ancêtres et lieux', cfg: {secs: 45, count: 30, people: true, places: true, write: false}},
            {k: 'vite', name: 'Partie rapide', hint: '20 papiers, 30 s', cfg: {secs: 30, count: 20}},
            {k: 'ecrit', name: 'Chacun écrit les siens', hint: 'on se passe l’écran pour écrire en secret', cfg: {write: true, count: 20}}],
        usable: people => PP().suggest(people, 400, 'n').length,
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le chrono de chaque tour'))}</span>${h.seg('secs', SECS, c.secs)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Papiers proposés par l’arbre'))}</span>${h.seg('count', COUNT, c.count)}</div>
            <div class="jf-checks">${h.toggle('data-ppap-people', c.people, i18n('👴 Des noms d’ancêtres décédés'))}${h.toggle('data-ppap-places', c.places, i18n('📍 Des lieux de l’arbre'))}${h.toggle('data-ppap-write', c.write, i18n('📝 Chacun écrit ses papiers en secret au début (on se passe l’écran)'))}${h.toggle('data-ppap-skip', c.skip, i18n('⏭ On peut passer un papier'))}</div>
            <label class="ppap-words">${h.esc(i18n('Vos mots à vous (un par ligne) : prénoms, surnoms, souvenirs, plats de famille…'))}<textarea data-ppap-words rows="4" maxlength="4000" placeholder="${h.esc(i18n('Ex : la maison de Lacombe, le gâteau de mamie…'))}">${h.esc(c.words || '')}</textarea></label>`,
        onChange(t, c) {
            if (t.matches('[data-ppap-people]')) c.people = t.checked;
            if (t.matches('[data-ppap-places]')) c.places = t.checked;
            if (t.matches('[data-ppap-write]')) c.write = t.checked;
            if (t.matches('[data-ppap-skip]')) c.skip = t.checked;
        },
        onInput(t, c) { if (t.matches('[data-ppap-words]')) c.words = t.value.slice(0, 4000); },
        onSeg(name, v, c) { if (name === 'secs') c.secs = Number(v); if (name === 'count') c.count = Number(v); },
        async start(c, src) {
            const mine = words(c), auto = c.people || c.places ? PP().suggest(src?.people || [], Math.max(0, c.count), c.seed, {people: c.people, places: c.places}) : [];
            const papers = [...mine.map(t => ({t, kind: 'word'})), ...auto];
            if (!c.write && papers.length < 6) return {error: i18n('Il faut au moins 6 papiers : ajoute tes mots, ou choisis plus de personnes de l’arbre.')};
            const st = PP().create({teams: c.players.map(p => ({name: p.name, color: p.color})), papers, secs: c.secs, seed: c.seed, skip: c.skip, write: c.write});
            return {st, ms: 0, finished: false, status: i18n('Manche {n}', {n: '1'})};
        },
        mount(host, g, api) {
            const {esc} = api, E = PP(), PL = Pl(), st = () => g.st;
            const hist = [];
            let timer = 0, last = Date.now(), lastSave = 0, msg = '', tAdded = 0;
            const teamName = k => st().teams[k]?.name || i18n('Équipe {n}', {n: String(k + 1)});
            const color = k => st().teams[k]?.color || '#000';
            const sh = PL?.shell ? PL.shell(host, g, api, {
                game: 'papiers', title: 'Petits papiers', rulesHtml: () => rulesHtml(esc),
                canUndo: () => hist.length > 0, hints: () => null, onUndo: undo,
                onPause: on => { last = Date.now(); api.save(); draw(); if (!on) loop(); },
                keys: onKey,
                menu: () => [st().over ? null : {icon: '🏁', label: i18n('Finir la partie maintenant'), run: endNow}].filter(Boolean),
            }) : null;
            const paused = () => !!sh?.paused;
            const snap = () => { hist.push(JSON.stringify(g.st)); if (hist.length > 200) hist.shift(); };
            const round = () => E.ROUNDS[Math.min(2, st().round - 1)];
            function bar() { const S = st(); return S.teams.map((t, k) => ({name: t.name, color: t.color, score: S.scores[k], on: !S.over && S.team === k && S.phase !== 'write'})); }
            const secs = ms => Math.ceil(ms / 1000);
            function scoreTable() {
                const S = st();
                return `<table class="cx-score ppap-score"><tr><th></th>${S.byRound.map((x, r) => `<td class="muted" title="${esc(i18n(E.ROUNDS[r].name))}">${E.ROUNDS[r].icon}</td>`).join('')}<td><b>${esc(i18n('Total'))}</b></td></tr>
                    ${S.teams.map((t, k) => `<tr><th><i class="cx-dot" style="--pc:${esc(t.color)}" aria-hidden="true"></i> ${esc(t.name)}</th>${S.byRound.map(x => `<td>${x[k]}</td>`).join('')}<td><b>${S.scores[k]}</b></td></tr>`).join('')}</table>`;
            }
            function main() {
                const S = st(), r = round();
                if (S.phase === 'write') return `<div class="ppap-card ppap-write"><h3>📝 ${esc(i18n('Écrire les papiers'))}</h3>
                    <p>${esc(i18n('Chacun à son tour prend l’écran et écrit ses papiers (un mot, un nom, un lieu…), puis le passe au suivant. Les papiers ne s’affichent pas.'))}</p>
                    <form class="ppap-add" data-ppap-add><label>${esc(i18n('Un papier'))}<input name="paper" maxlength="60" autocomplete="off" placeholder="${esc(i18n('Ex : oncle Jules'))}"></label><button type="submit" class="button">＋ ${esc(i18n('Dans le chapeau'))}</button></form>
                    <p class="ppap-count" aria-live="polite">🎩 ${esc(api.plural(S.papers.length, 'papier'))}${tAdded ? ` · <span class="ppap-ok">${esc(i18n('✓ ajouté'))}</span>` : ''}</p>
                    <button type="button" class="button" data-ppap="close" ${S.papers.length >= 6 ? '' : 'disabled'}>✓ ${esc(i18n('C’est fait : on mélange et on joue'))}</button>${S.papers.length < 6 ? `<p class="muted jf-small">${esc(i18n('Il faut au moins 6 papiers.'))}</p>` : ''}</div>`;
                if (S.phase === 'ready') return `<div class="ppap-card ppap-ready" style="--pc:${esc(color(S.team))}"><p class="eyebrow">${esc(i18n('Manche {n} sur 3', {n: String(S.round)}))} · ${r.icon} ${esc(i18n(r.name))}</p>
                    <h3><i class="cx-dot" aria-hidden="true"></i> ${esc(i18n('Au tour de {team}', {team: teamName(S.team)}))}</h3>
                    <p>${esc(i18n(r.rule))}</p>
                    <p class="muted jf-small">${esc(i18n('Un joueur de l’équipe prend l’écran ; les autres ne regardent pas les papiers.'))} 🎩 ${esc(i18n('Encore {n} dans le chapeau.', {n: String(S.bowl.length)}))} ⏱ ${secs(S.left)} s</p>
                    <button type="button" class="button ppap-go" data-ppap="go" data-shortcut="Entrée">▶ ${esc(i18n('Je suis prêt : lancer le chrono'))}</button></div>`;
                if (S.phase === 'turn') {
                    const p = S.papers[S.cur] || {t: '?'}, low = S.left <= 10000;
                    return `<div class="ppap-card ppap-turn" style="--pc:${esc(color(S.team))}"><div class="ppap-top"><span class="ppap-chrono${low ? ' is-low' : ''}" role="timer" aria-label="${esc(i18n('Temps restant'))}"><span data-ppap-left>${secs(S.left)}</span> s</span><span class="muted">${r.icon} ${esc(i18n(r.name))} · ${esc(teamName(S.team))} · ✓ ${S.turnFound.length}</span></div>
                        <div class="ppap-paper" aria-live="polite"><small>${KIND[p.kind] || ''}</small><b>${esc(p.t)}</b>${p.hint ? `<small class="ppap-hint">${esc(p.hint)}</small>` : ''}</div>
                        <div class="ppap-btns"><button type="button" class="button ppap-found" data-ppap="found" data-shortcut="Entrée">✓ ${esc(i18n('Trouvé !'))}</button>${S.skipOk ? `<button type="button" class="button secondary" data-ppap="skip" data-shortcut="P" ${S.bowl.length ? '' : 'disabled'}>⏭ ${esc(i18n('Passer'))}</button>` : ''}</div>
                        <p class="muted jf-small">🎩 ${esc(i18n('Encore {n} dans le chapeau.', {n: String(S.bowl.length)}))}</p></div>`;
                }
                if (S.phase === 'roundEnd') { const nr = E.ROUNDS[S.round]; return `<div class="ppap-card"><h3>🎩 ${esc(i18n('Fin de la manche {n}', {n: String(S.round)}))}</h3>${scoreTable()}
                    <p>${esc(i18n('Tous les papiers retournent dans le chapeau.'))} <b>${nr.icon} ${esc(i18n('Manche {n} : {name}', {n: String(nr.n), name: i18n(nr.name)}))}</b> — ${esc(i18n(nr.rule))}</p>
                    <button type="button" class="button" data-ppap="next" data-shortcut="Entrée">▶ ${esc(i18n('Manche suivante'))}</button></div>`; }
                const w = E.winners(S);
                return `<div class="ppap-card ppap-over"><h3>🏆 ${esc(w.length > 1 ? i18n('Égalité : {teams} !', {teams: w.map(teamName).join(', ')}) : i18n('{team} gagne !', {team: teamName(w[0])}))}</h3>${scoreTable()}
                    <p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut : une revanche avec de nouveaux papiers.'))}</p></div>`;
            }
            function render() {
                const S = st(), hide = paused() && S.phase === 'turn' ? ' jp-hide' : '';
                host.innerHTML = `${sh ? sh.bar(bar()) : ''}<div class="goose-game-layout ppap${(host.clientWidth || 900) >= 900 ? '' : ' is-stacked'}">
                    <div class="goose-board-wrap jp-wrap">${sh ? sh.pauseHtml() : ''}<div class="ppap-board${hide}">${main()}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg || (S.over ? i18n('Partie finie') : S.phase === 'write' ? i18n('On écrit les papiers') : i18n('Manche {n} sur 3', {n: String(S.round)})))}</p>
                      ${S.phase !== 'write' ? scoreTable() : ''}
                      <p class="muted jf-small">🎩 ${esc(api.plural(S.papers.length, 'papier'))} · ⏱ ${esc(i18n('{n} s par tour', {n: String(S.secs)}))}</p>
                      <details class="cx-log"><summary>${esc(i18n('📜 Ce qui s’est passé'))}</summary><ol>${S.log.slice(-8).map(l => `<li>${esc(l)}</li>`).join('')}</ol></details>
                      <p class="muted jf-small">${esc(i18n('Clavier : Entrée = trouvé (ou lancer le chrono), P = passer, ⌘Z annule, Échap pause.'))}</p>
                    </aside></div>`;
                sh?.bind(); bind();
            }
            function draw() { const f = document.activeElement, key = f && host.contains(f) ? f.dataset.ppap : null; render(); if (key) host.querySelector(`[data-ppap="${key}"]`)?.focus({preventScroll: true}); else if (st().phase === 'write') host.querySelector('[data-ppap-add] input')?.focus({preventScroll: true}); }
            function save() {
                const S = st();
                g.status = S.over ? i18n('Partie finie') : i18n('Manche {n}', {n: String(S.round)});
                if (S.over && !g.finished) { g.finished = true; sh?.settle(); const w = E.winners(S); api.toast?.(w.length > 1 ? i18n('Égalité : {teams} !', {teams: w.map(teamName).join(', ')}) : i18n('🏆 {team} gagne les petits papiers !', {team: teamName(w[0])})); api.sidebar(); }
                api.save();
            }
            function beep() { try { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const a = new A(), o = a.createOscillator(), v = a.createGain(); o.frequency.value = 660; v.gain.value = 0.08; o.connect(v); v.connect(a.destination); o.start(); o.stop(a.currentTime + 0.35); o.onended = () => a.close(); } catch (_) { /* pas de son */ } }
            /** le chrono : quatre fois par seconde pendant un tour (pas en pause, pas quand la partie n'est plus à l'écran) */
            function loop() {
                clearInterval(timer); last = Date.now();
                if (st().phase !== 'turn' || paused()) return;
                timer = setInterval(() => {
                    if (!host.isConnected) return clearInterval(timer);
                    if (paused() || st().phase !== 'turn') { clearInterval(timer); return; }
                    const now = Date.now(), up = E.tick(st(), now - last); last = now;
                    if (up) { clearInterval(timer); beep(); msg = i18n('⏰ Temps écoulé !'); save(); draw(); return; }
                    const el = host.querySelector('[data-ppap-left]'); if (el) { el.textContent = String(secs(st().left)); el.parentElement.classList.toggle('is-low', st().left <= 10000); }
                    if (now - lastSave > 1500) { lastSave = now; api.save(); }
                }, 250);
            }
            function act(x) {
                const S = st(); if (paused() && x !== 'close') return;
                const before = JSON.stringify(g.st);
                const ok = x === 'go' ? E.startTurn(S) : x === 'found' ? E.found(S) : x === 'skip' ? E.skip(S) : x === 'next' ? E.nextRound(S) : x === 'close' ? E.closeWriting(S) : false;
                if (!ok) return;
                hist.push(before); if (hist.length > 200) hist.shift();
                msg = x === 'found' && S.phase === 'roundEnd' ? i18n('🎩 Le chapeau est vide !') : '';
                save(); draw(); loop();
            }
            function undo() { const s = hist.pop(); if (!s) return; clearInterval(timer); g.st = JSON.parse(s); g.finished = false; msg = ''; api.save(); draw(); loop(); }
            function endNow() { const S = st(); if (S.over) return; snap(); S.over = true; S.phase = 'over'; S.cur = null; clearInterval(timer); save(); draw(); }
            function onKey(e) {
                if (e.ctrlKey || e.metaKey || e.altKey) return false;
                const S = st(), k = e.key;
                if (k === 'Enter' && !e.target.closest?.('button, a, input, textarea')) { const x = {ready: 'go', turn: 'found', roundEnd: 'next'}[S.phase]; if (x) { e.preventDefault(); act(x); return true; } }
                if (S.phase === 'turn' && (k === 'p' || k === 'P' || k === 'ArrowRight')) { e.preventDefault(); act('skip'); return true; }
                return false;
            }
            let ctl = null;
            function bind() {
                ctl?.abort(); ctl = new AbortController();
                const sig = {signal: api.signal && AbortSignal.any ? AbortSignal.any([api.signal, ctl.signal]) : (api.signal || ctl.signal)};
                const box = host.querySelector('.ppap'); if (!box) return;
                box.addEventListener('click', e => { const b = e.target.closest('[data-ppap]'); if (b && !b.disabled) act(b.dataset.ppap); }, sig);
                host.querySelector('[data-ppap-add]')?.addEventListener('submit', e => {
                    e.preventDefault(); const inp = e.target.elements.paper, v = inp.value;
                    const before = JSON.stringify(g.st);
                    if (!E.addPaper(st(), v)) { if (api.UI?.fail) api.UI.fail(inp, PP().clean(v) ? i18n('Ce papier est déjà dans le chapeau.') : i18n('Écris un mot ou un nom.')); return; }
                    hist.push(before); tAdded = Date.now(); inp.value = ''; save(); draw();
                    setTimeout(() => { if (Date.now() - tAdded >= 1400 && host.isConnected) { tAdded = 0; const el = host.querySelector('.ppap-ok'); el?.remove(); } }, 1500);
                }, sig);
            }
            let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(() => { if (host.isConnected) draw(); }, 150); }, {signal: api.signal});
            api.sub(`📝 ${api.plural(st().teams.length, 'équipe')} · ${api.plural(st().papers.length, 'papier')}`);
            api.onCleanup(() => { clearInterval(timer); sh?.settle(); sh?.stop(); api.save(); });
            draw();
            // une partie reprise en plein tour : en pause, pour que l'équipe se prépare
            if (st().phase === 'turn' && sh) sh.pause(true); else loop();
        },
    });
})();
