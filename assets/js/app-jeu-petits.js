/* LCNDA — 🧸 Pour les petits : le coin des 2 à 5 ans (Jeux de la famille, app-jeu-famille.js ; logique app-jeu-petits-moteur.js).
 * Un adulte prépare (taille des paires, voix), puis « ▶ Ouvrir le coin des petits » : un grand écran sans texte à lire, gros boutons,
 * pas de chrono, pas d'échec, pas de pub ni de lien vers l'extérieur. Quatre jeux : 🃏 grosses paires de portraits, 🙈 coucou caché,
 * 👤 ombres à retrouver (objets d'autrefois), 🫧 bulles qui disent le prénom (voix du système si elle existe, sinon sans son).
 * 🔒 Verrou parent : on ne sort qu'en restant appuyé 2 secondes sur le cadenas (ou Entrée tenue) ; les autres touches ne font rien.
 * Jamais un vivant ni une fiche confidentielle (LCNDA_JEUX_LOGIQUE.pool). Rien ne s'écrit dans la base.
 * Reliés ici (sans les refaire) : 🧸 l'imagier des tout-petits, 🖍️ l'arbre à colorier (Trésors) et 🧮 le sudoku « Pour les petits ».
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, K = () => window.LCNDA_PETITS, P = () => window.LCNDA_JEUX_PLATEAU;
    if (!J()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const HOLD = 2000;
    const calm = () => (P()?.calm ? P().calm() : !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    /** dire un mot (la voix du système, celle des trésors si elle est là) ; sans voix : rien, sans message */
    function say(text, on) {
        if (!on || !text) return;
        const T = window.LCNDA_EXT?.tresors?.T;
        try { if (T?.say) { T.hush?.(); T.say(text, {rate: 0.8}); return; }
            const s = window.speechSynthesis; if (!s) return; s.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = window.LCNDA_I18N?.locale?.() || 'fr-FR'; u.rate = 0.8; s.speak(u); } catch (_) { /* pas de voix : on continue sans son */ }
    }
    const voiceOk = () => typeof window !== 'undefined' && 'speechSynthesis' in window;
    const LINKS = [['imagier', '🧸', 'L’imagier des tout-petits'], ['coloriage', '🖍️', 'L’arbre à colorier'], ['premier-arbre', '🌱', '« Mon premier arbre »']];

    J().register({
        key: 'petits', short: 'Pour les petits', icon: '🧸', label: '🧸 Pour les petits', title: 'Le coin des petits', eyebrow: 'POUR LES PETITS (2 À 5 ANS)',
        desc: 'Pour les 2 à 5 ans, avec un adulte : grosses paires de portraits, coucou caché, ombres à retrouver et bulles qui disent le prénom. Rien à lire, pas de chrono, jamais perdu.',
        rulesHint: 'Pour sortir du coin des petits : rester appuyé 2 secondes sur 🔒.',
        namePh: 'Ex : Le coin de Léon', fieldsTitle: 'Le coin des petits',
        scope: true, minPeople: 2, players: {min: 1, max: 1, def: 1},
        defaults: () => ({pairs: 3, choices: 3, voice: true, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...c, pairs: Math.max(2, Math.min(6, Number(c.pairs) || 3)), choices: Number(c.choices) === 2 ? 2 : 3, voice: c.voice !== false}),
        ready: [{k: 'deux', name: 'Pour les 2 ans', hint: '2 paires, 2 ombres', cfg: {pairs: 2, choices: 2}}, {k: 'trois', name: 'Pour les 3 ans', hint: '3 paires, 3 ombres', cfg: {pairs: 3, choices: 3}}, {k: 'cinq', name: 'Pour les 4 et 5 ans', hint: '6 paires, 3 ombres', cfg: {pairs: 6, choices: 3}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">🃏 ${h.esc(i18n('Paires de portraits'))}</span>${h.seg('pairs', [2, 3, 4, 5, 6].map(v => [v, String(v)]), c.pairs)}</div>
            <div class="jf-row"><span class="jf-lab">👤 ${h.esc(i18n('Ombres : objets à choisir'))}</span>${h.seg('choices', [[2, '2'], [3, '3']], c.choices)}</div>
            <div class="jf-checks">${h.toggle('data-jpt-voice', c.voice, i18n('🔊 Dire les prénoms à voix haute (voix de l’ordinateur)'))}</div>
            <p class="muted jf-small">${h.esc(i18n('Les personnes avec une photo passent d’abord. S’il en manque, des animaux dessinés complètent. Pour sortir du coin des petits : rester appuyé 2 secondes sur 🔒.'))}</p>
            <div class="jpt-links"><strong>${h.esc(i18n('Aussi pour les petits'))}</strong>
              <button type="button" class="button small secondary" data-jpt-sudoku>🧮 ${h.esc(i18n('Le sudoku « Pour les petits » (4 × 4)'))}</button>
              ${LINKS.map(([k, ic, t]) => `<button type="button" class="button small secondary" data-jpt-tresor="${k}">${ic} ${h.esc(i18n(t))}</button>`).join('')}</div>`,
        onSeg: (k, v, c) => { if (k === 'pairs') c.pairs = Number(v); if (k === 'choices') c.choices = Number(v); },
        onChange(t, c) { if (t.matches('[data-jpt-voice]')) c.voice = t.checked; },
        bindFields(form, c, save, {ctx}) {
            form.querySelector('[data-jpt-sudoku]')?.addEventListener('click', e => { e.preventDefault(); J().preset('sudoku', {size: 4, level: 'facile', variant: 'classique'}); ctx?.newGame?.('sudoku'); });
            form.querySelectorAll('[data-jpt-tresor]').forEach(b => { if (!window.LCNDA_EXT?.tresors?.open) { b.hidden = true; return; } b.addEventListener('click', e => { e.preventDefault(); window.LCNDA_EXT.tresors.open(b.dataset.jptTresor); }); });
        },
        start: (c, src) => ({people: K().pick(src.people || [], c.seed, 12), round: 0, finished: false, status: i18n('Prêt pour les petits')}),
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, people = Array.isArray(g.people) ? g.people : [];
            api.sub(people.length ? i18n('{n} visages de la famille', {n: people.length}) : i18n('Des animaux dessinés (pas assez de portraits)'));
            host.innerHTML = `<div class="jpt-adult">
                <button type="button" class="button jpt-go" data-jpt-open>▶ ${esc(i18n('Ouvrir le coin des petits'))}</button>
                <p class="muted jf-small">${esc(i18n('Le coin prend tout l’écran. Pour en sortir : rester appuyé 2 secondes sur 🔒 (en haut à droite).'))}${c.voice && !voiceOk() ? ` ${esc(i18n('Pas de voix sur cet appareil : les jeux marchent sans son.'))}` : ''}</p>
                <div class="jpt-faces">${people.slice(0, 12).map(p => `<span title="${esc(K().firstName(p))}">${api.avatar(p, 48)}</span>`).join('')}</div>
                ${window.LCNDA_EXT?.tresors?.open ? `<div class="jpt-links"><strong>${esc(i18n('Aussi pour les petits'))}</strong>${LINKS.map(([k, ic, t]) => `<button type="button" class="button small secondary" data-jpt-tresor="${k}">${ic} ${esc(i18n(t))}</button>`).join('')}</div>` : ''}</div>`;
            const sig = {signal: api.signal};
            host.querySelectorAll('[data-jpt-tresor]').forEach(b => b.addEventListener('click', () => window.LCNDA_EXT.tresors.open(b.dataset.jptTresor), sig));
            let stage = null, closeStage = null;
            host.querySelector('[data-jpt-open]').addEventListener('click', () => openStage(), sig);
            api.onCleanup(() => { closeStage?.(); });

            function openStage() {
                if (stage) return;
                const ac = new AbortController(), on = {signal: ac.signal}, back = document.activeElement;
                stage = document.createElement('div'); stage.className = 'jpt-stage'; stage.setAttribute('role', 'dialog'); stage.setAttribute('aria-modal', 'true'); stage.setAttribute('aria-label', i18n('Le coin des petits'));
                document.body.appendChild(stage); document.documentElement.classList.add('jpt-locked');
                let view = 'home', timers = [];
                const later = (fn, ms) => { const t = setTimeout(() => { timers = timers.filter(x => x !== t); if (stage) fn(); }, ms); timers.push(t); };
                const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
                const face = (p, size) => (p?.person ? api.avatar(p.person, size) : p?.emoji ? `<span class="jpt-emoji" style="font-size:${Math.round(size * 0.7)}px">${p.emoji}</span>` : api.avatar(p, size));
                const nameOf = x => (x?.person ? K().firstName(x.person) : x?.word ? i18n(x.word) : K().firstName(x));
                const big = () => Math.max(84, Math.min(170, Math.floor(Math.min(window.innerWidth, window.innerHeight) / 4)));
                const top = () => `<div class="jpt-top">${view !== 'home' ? `<button type="button" class="jpt-round" data-jpt-home aria-label="${esc(i18n('Retour aux jeux'))}">🏠</button>` : '<span></span>'}
                    <button type="button" class="jpt-lock" data-jpt-lock aria-label="${esc(i18n('Sortir (rester appuyé 2 secondes)'))}" title="${esc(i18n('Pour l’adulte : rester appuyé 2 secondes'))}"><span aria-hidden="true">🔒</span><i class="jpt-ring" aria-hidden="true"></i></button></div>`;
                const cheer = () => `<div class="jpt-cheer" aria-hidden="true">${calm() ? '⭐' : '🎉'}</div>`;

                /* ═ 🃏 Les paires ═ */
                let deck = null, pairsDone = false;
                function pairs() {
                    if (!deck) { deck = K().pairsDeck(people, c.pairs, `${g.cfg.seed}:${g.round || 0}`); pairsDone = false; }
                    const n = deck.length, cols = n <= 4 ? 2 : n <= 6 ? 3 : 4, sz = Math.max(70, Math.min(150, Math.floor((Math.min(window.innerWidth, 900) - 40) / cols) - 16));
                    return `<div class="jpt-pairs" style="--cols:${cols};--sz:${sz}px">${deck.map((x, i) => `<button type="button" class="jpt-card ${x.up || x.found ? 'is-up' : ''} ${x.found ? 'is-found' : ''}" data-jpt-card="${i}" aria-label="${esc(x.up || x.found ? nameOf(x) : i18n('Carte cachée'))}">${x.up || x.found ? face(x, Math.round(sz * 0.78)) : '<span class="jpt-back" aria-hidden="true">🌳</span>'}</button>`).join('')}</div>
                        ${pairsDone ? `${cheer()}<button type="button" class="jpt-round jpt-again" data-jpt-again aria-label="${esc(i18n('Encore'))}">🔄</button>` : ''}`;
                }
                function onCard(i) {
                    const r = K().flip(deck, i); if (r === 'non') return;
                    say(nameOf(deck[i]), c.voice);
                    if (r === 'pas-paire') later(() => { K().hide(deck); paint(); }, 1100);
                    if (r === 'paire' && K().allFound(deck)) { pairsDone = true; g.round = (g.round || 0) + 1; api.save(); }
                    paint();
                }
                /* ═ 🙈 Coucou ═ */
                let peek = {i: 0, open: false};
                const peekList = () => (people.length ? people.map(p => ({person: p})) : K().ANIMAUX.map(([e, w]) => ({emoji: e, word: w})));
                function coucou() {
                    const list = peekList(), x = list[peek.i % list.length], sz = big() * 1.6;
                    return `<button type="button" class="jpt-peek ${peek.open ? 'is-open' : ''}" data-jpt-peek style="--sz:${Math.round(sz)}px" aria-label="${esc(peek.open ? nameOf(x) : i18n('Qui est caché derrière le rideau ?'))}">
                        <span class="jpt-peek-face">${face(x, Math.round(sz * 0.8))}</span><span class="jpt-curtain l" aria-hidden="true"></span><span class="jpt-curtain r" aria-hidden="true"></span></button>`;
                }
                function onPeek() {
                    const list = peekList();
                    if (!peek.open) { peek.open = true; say(nameOf(list[peek.i % list.length]), c.voice); }
                    else { peek.open = false; peek.i = (peek.i + 1) % list.length; }
                    paint();
                }
                /* ═ 👤 Les ombres ═ */
                let shadow = null, shadowOk = false, wrong = -1;
                function ombres() {
                    if (!shadow) { shadow = K().shadowRound(g.cfg.seed, g.round || 0, c.choices, shadow?.good ?? -1); shadowOk = false; }
                    const O = K().OBJETS, sz = big();
                    return `<div class="jpt-shadow" style="--sz:${sz}px"><span class="jpt-shape ${shadowOk ? 'is-found' : ''}" aria-label="${esc(shadowOk ? i18n(O[shadow.good][1]) : i18n('Une ombre : quel objet ?'))}" role="img">${O[shadow.good][0]}</span></div>
                        <div class="jpt-choices" style="--sz:${sz}px">${shadow.choices.map(k => `<button type="button" class="jpt-obj ${wrong === k ? 'is-wiggle' : ''} ${shadowOk && k === shadow.good ? 'is-found' : ''}" data-jpt-obj="${k}" aria-label="${esc(i18n(O[k][1]))}"><span aria-hidden="true">${O[k][0]}</span></button>`).join('')}</div>
                        ${shadowOk ? `${cheer()}<button type="button" class="jpt-round jpt-again" data-jpt-next aria-label="${esc(i18n('Encore'))}">➡️</button>` : ''}`;
                }
                function onObj(k) {
                    if (shadowOk) return;
                    const O = K().OBJETS; say(i18n(O[k][1]), c.voice);
                    if (k === shadow.good) { shadowOk = true; wrong = -1; } else { wrong = k; later(() => { wrong = -1; paint(); }, 600); }
                    paint();
                }
                /* ═ 🫧 Les bulles ═ */
                let popped = new Set(), bubbleSeed = 0;
                function bulles() {
                    const list = peekList(), n = Math.min(list.length, window.innerWidth < 600 ? 5 : 8), sz = Math.round(big() * 0.95);
                    const pick = Array.from({length: n}, (_, j) => list[(bubbleSeed + j) % list.length]);
                    return `<div class="jpt-bubbles ${calm() ? 'is-calm' : ''}" style="--sz:${sz}px">${pick.map((x, j) => `<button type="button" class="jpt-bubble ${popped.has(j) ? 'is-pop' : ''}" data-jpt-bub="${j}" style="--d:${(j * 0.9) % 4}s;--x:${(j * 37) % 85}%" aria-label="${esc(nameOf(x))}">${face(x, Math.round(sz * 0.72))}</button>`).join('')}</div>`;
                }
                function onBubble(j) {
                    const list = peekList(), x = list[(bubbleSeed + j) % list.length]; if (popped.has(j)) return;
                    popped.add(j); say(nameOf(x), c.voice); paint();
                    later(() => { popped.delete(j); if (popped.size === 0) bubbleSeed = (bubbleSeed + 3) % Math.max(1, list.length); paint(); }, 1400);
                }
                function home() {
                    return `<div class="jpt-home">${[['pairs', '🃏', 'Les paires'], ['coucou', '🙈', 'Coucou caché'], ['ombres', '👤', 'Les ombres'], ['bulles', '🫧', 'Les bulles']].map(([k, ic, t]) => `<button type="button" class="jpt-tile jpt-t-${k}" data-jpt-view="${k}" aria-label="${esc(i18n(t))}"><span aria-hidden="true">${ic}</span></button>`).join('')}</div>`;
                }
                function paint() {
                    if (!stage) return;
                    const had = document.activeElement && stage.contains(document.activeElement) ? (document.activeElement.dataset.jptCard ?? document.activeElement.dataset.jptView ?? document.activeElement.dataset.jptObj ?? document.activeElement.dataset.jptBub ?? null) : null;
                    stage.innerHTML = `${top()}<div class="jpt-body jpt-v-${view}">${view === 'pairs' ? pairs() : view === 'coucou' ? coucou() : view === 'ombres' ? ombres() : view === 'bulles' ? bulles() : home()}</div>`;
                    bindLock();
                    const again = stage.querySelector('[data-jpt-again],[data-jpt-next]');
                    const keep = had != null ? stage.querySelector(`[data-jpt-card="${had}"],[data-jpt-view="${had}"],[data-jpt-obj="${had}"],[data-jpt-bub="${had}"]`) : null;
                    (again || keep || stage.querySelector('.jpt-body button') || stage.querySelector('button'))?.focus({preventScroll: true});
                }
                stage.addEventListener('click', e => {
                    const b = e.target.closest('button'); if (!b || b.matches('[data-jpt-lock]')) return;
                    if (b.dataset.jptView) { view = b.dataset.jptView; clearTimers(); if (view === 'pairs') deck = null; if (view === 'ombres') shadow = null; paint(); return; }
                    if (b.matches('[data-jpt-home]')) { view = 'home'; clearTimers(); paint(); return; }
                    if (b.dataset.jptCard != null) return onCard(Number(b.dataset.jptCard));
                    if (b.matches('[data-jpt-again]')) { deck = null; paint(); return; }
                    if (b.matches('[data-jpt-peek]')) return onPeek();
                    if (b.dataset.jptObj != null) return onObj(Number(b.dataset.jptObj));
                    if (b.matches('[data-jpt-next]')) { g.round = (g.round || 0) + 1; api.save(); const last = shadow?.good ?? -1; shadow = K().shadowRound(g.cfg.seed, g.round, c.choices, last); shadowOk = false; paint(); return; }
                    if (b.dataset.jptBub != null) return onBubble(Number(b.dataset.jptBub));
                }, on);
                /* 🔒 le verrou : rester appuyé (doigt, souris, Entrée ou Espace) */
                let holdT = 0;
                const holdStart = () => { const lock = stage?.querySelector('[data-jpt-lock]'); clearTimeout(holdT); lock?.classList.add('is-holding'); holdT = setTimeout(() => closeStage?.(), HOLD); };
                const holdStop = () => { clearTimeout(holdT); stage?.querySelector('[data-jpt-lock]')?.classList.remove('is-holding'); };
                function bindLock() {
                    const lock = stage.querySelector('[data-jpt-lock]'); if (!lock) return;
                    lock.addEventListener('pointerdown', e => { e.preventDefault(); holdStart(); }, on);
                    ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => lock.addEventListener(t, holdStop, on));
                    lock.addEventListener('contextmenu', e => e.preventDefault(), on);
                }
                // les touches ne sortent jamais du coin (pas d'Échap, pas de raccourci de l'app) ; Tab et les flèches restent dans le coin ;
                // Entrée ou Espace touchent le bouton (et, tenues 2 secondes sur 🔒, font sortir)
                window.addEventListener('keydown', e => {
                    if (!stage) return;
                    e.stopPropagation();
                    const inside = stage.contains(e.target), act = e.key === 'Enter' || e.key === ' ';
                    if (e.key === 'Tab') { const all = [...stage.querySelectorAll('button')]; if (!all.length) return; const i = all.indexOf(document.activeElement); e.preventDefault(); all[(i + (e.shiftKey ? all.length - 1 : 1) + all.length) % all.length].focus(); return; }
                    if (inside && act && e.target.closest('[data-jpt-lock]')) { e.preventDefault(); if (!e.repeat) holdStart(); return; }
                    if (inside && act) return; // le bouton fait son clic tout seul
                    if (e.key.startsWith('Arrow')) { e.preventDefault(); const all = [...stage.querySelectorAll('.jpt-body button')]; const i = all.indexOf(document.activeElement); if (all.length) all[(i + (e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? all.length - 1 : 1) + all.length) % all.length].focus(); return; }
                    e.preventDefault();
                }, {capture: true, signal: ac.signal});
                window.addEventListener('keyup', e => { if (!stage) return; e.stopPropagation(); if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('[data-jpt-lock]')) { e.preventDefault(); holdStop(); } }, {capture: true, signal: ac.signal});
                window.addEventListener('resize', () => paint(), on);
                closeStage = () => {
                    clearTimers(); clearTimeout(holdT); ac.abort(); try { window.speechSynthesis?.cancel(); } catch (_) {}
                    stage?.remove(); stage = null; closeStage = null; document.documentElement.classList.remove('jpt-locked');
                    if (back?.isConnected) back.focus?.(); else host.querySelector('[data-jpt-open]')?.focus();
                };
                paint();
            }
        },
    });
})();
