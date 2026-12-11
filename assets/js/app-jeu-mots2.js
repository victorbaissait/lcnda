/* LCNDA — 🔢 Code secret des dates, 🧩 Taquin d'une photo de famille, 📐 Tangram (Jeux de la famille, app-jeu-famille.js ;
 * barre commune app-jeu-plateau.js ; moteur app-jeu-mots-moteur.js ; petites aides communes app-jeu-mots.js → LCNDA_JEUX_MOTS_UI).
 * Le taquin existait déjà en trésor (« Le taquin d'un portrait », heritage-tresors-lot25c.js) : son mélange et son glissement sont repris
 * (X.taquinMix, X.taquinSlide), ainsi que sa carte « initiales » quand l'ancêtre n'a pas de portrait (X.cardImage).
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, M = () => window.LCNDA_MOTS, P = () => window.LCNDA_JEUX_PLATEAU, Lg = () => window.LCNDA_JEUX_LOGIQUE, U = () => window.LCNDA_JEUX_MOTS_UI;
    if (!J() || !P() || !M() || !U()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);
    const LV = {facile: 'Facile', moyen: 'Moyen', difficile: 'Difficile'};

    /* ═════════════════ 🔢 CODE SECRET DES DATES ═════════════════ */
    const CODE_KINDS = [['annee', 'Une année (AAAA)'], ['mois', 'Un mois (MM/AAAA)'], ['jour', 'Une date entière (JJ/MM/AAAA)']];
    const CD_RULES = () => `<p>${i18n('Le code secret est une date de l’arbre : une naissance, un décès ou un mariage. On propose une date ; pour chaque essai, on apprend :')}</p>
        <ul><li>${i18n('<b>●</b> le nombre de chiffres <b>bien placés</b> ;')}</li><li>${i18n('<b>○</b> le nombre de bons chiffres <b>mal placés</b> (à une autre place dans le code).')}</li></ul>
        <p>${i18n('Selon le réglage, le code est une année (4 chiffres), un mois et une année (6 chiffres) ou une date entière (8 chiffres). Il faut le trouver en 10 ou 12 essais ; à la moitié, on apprend de quel événement il s’agit.')}</p>
        <p>${i18n('<b>Seul</b> : l’ordinateur choisit les dates. <b>À deux</b> : chacun son tour, l’un choisit une date de l’arbre (ou en écrit une) et l’autre la cherche. <b>Contre l’ordinateur</b> : il te donne des dates et cherche les tiennes. Le moins d’essais en tout gagne.')}</p>
        <p>${i18n('Tape les chiffres (clavier de l’écran ou de l’ordinateur), Entrée pour proposer. 💡 dévoile un chiffre ; ↶ défait le dernier essai.')}</p>`;
    J().register({
        key: 'codedate', short: 'Code secret', icon: '🔢', label: '🔢 Code secret des dates', title: 'Code secret des dates', eyebrow: 'CODE SECRET',
        desc: 'Façon « Mastermind » : devine une date de l’arbre (année, mois ou jour) grâce aux chiffres bien placés et mal placés. Seul, à deux ou contre l’ordinateur.',
        rulesHint: '● bien placé, ○ mal placé. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le code du grenier', unit: 'date possible', unitP: 'dates possibles', minPeople: 2,
        scope: true, players: {min: 1, max: 2, def: 1},
        playerExtra: i => ({ai: i === 1 ? 'moyen' : ''}),
        defaults: () => ({level: 'annee', rounds: 3, hints: 2, scope: {kind: 'all', gen: 3}}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, level: CODE_KINDS.some(k => k[0] === c.level) ? c.level : 'annee', rounds: [1, 3, 5].includes(Number(c.rounds)) ? Number(c.rounds) : 3, hints: [0, 2, 4].includes(Number(c.hints)) ? Number(c.hints) : 2}; },
        ready: [{k: 'annees', name: 'Les années', hint: '4 chiffres, 10 essais', cfg: {level: 'annee'}}, {k: 'dates', name: 'Les dates entières', hint: '8 chiffres, 12 essais', cfg: {level: 'jour'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Le code'))}</span>${h.seg('level', CODE_KINDS.map(([k, l]) => [k, h.esc(i18n(l))]), c.level)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Codes par joueur'))}</span>${h.seg('rounds', [[1, '1'], [3, '3'], [5, '5']], c.rounds)}</div>
            <div class="jf-row"><span class="jf-lab">💡 ${h.esc(i18n('Conseils'))}</span>${h.seg('hints', [[0, h.esc(i18n('Aucun'))], [2, '2'], [4, '4']], c.hints)}</div>`,
        onSeg: (k, v, c) => { if (k === 'level') c.level = v; if (k === 'rounds') c.rounds = Number(v) || 3; if (k === 'hints') c.hints = Number(v) || 0; },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => (i ? P().levelSelect(p) : ''),
        usable: (people, c, data) => M().codeEvents(data, people, c.level).length,
        async start(c, {people, data}, prev) {
            if (c.players[0].ai) c.players[0].ai = '';
            const e = U().noHuman(c); if (e) return e;
            const evs = M().codeEvents(data, people, c.level);
            if (evs.length < 2) return {error: i18n('Pas assez de dates assez précises dans cet ensemble. Choisis « Une année » ou un ensemble plus grand.')};
            const R = Lg().rng(c.seed + ':code');
            return {events: Lg().shuffle(evs, R).slice(0, 300), k: 0, total: c.rounds * c.players.length, secret: null, tries: [], input: '', reveal: [], phase: 'set', used: [],
                scores: c.players.map(() => 0), found: c.players.map(() => 0), wins: prev?.wins?.length === c.players.length ? prev.wins : c.players.map(() => 0),
                hist: [], hintsLeft: c.hints, aiNames: await U().aiNames(c), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('Code {a} sur {b}', {a: 1, b: c.rounds * c.players.length})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), N = c.players.length, LEN = M().CODE_LEN[c.level], MAX = M().CODE_TRIES[c.level];
            const human = i => !c.players[i]?.ai, nm = i => U().nameOf(g, i);
            let token = 0, busy = false, flash = '', secretOpen = false;
            const guesser = () => (N === 1 ? 0 : g.k % 2), setter = () => (N === 1 ? -1 : 1 - guesser());
            const over = () => !!g.finished;
            const R = () => Lg().rng(`${c.seed}:${g.k}:${g.tries.length}`);
            const sh = Pl.shell(host, g, api, {game: 'codedate', title: 'Code secret', rulesHtml: CD_RULES,
                canUndo: () => g.phase === 'play' && g.hist.length > 0 && !busy, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: () => { api.save(); draw(); },
                keys: e => {
                    if (sh.paused || e.ctrlKey || e.metaKey || e.altKey) return false;
                    if (g.phase === 'end' && e.key === 'Enter') { next(); return true; }
                    if (g.phase !== 'play' || !human(guesser()) || busy) return false;
                    if (/^\d$/.test(e.key)) { digit(e.key); return true; }
                    if (e.key === 'Backspace') { e.preventDefault(); del(); return true; }
                    if (e.key === 'Enter') { submit(); return true; }
                    return false;
                }});
            const pick = () => { const l = g.events.filter(x => !g.used.includes(x.code)); const L = l.length ? l : g.events; return L[Math.floor(R()() * L.length)]; };
            function setSecret(ev) { g.secret = {...ev}; g.used.push(ev.code); g.tries = []; g.input = ''; g.reveal = []; g.hist = []; g.phase = 'play'; secretOpen = false; flash = ''; api.save(); draw(); }
            const digit = d => { if (g.input.length >= LEN) return; g.input += d; draw(); };
            const del = () => { g.input = g.input.slice(0, -1); draw(); };
            function play(code, who) {
                if (!M().codeValid(code, c.level)) { flash = i18n('Cette date n’existe pas : vérifie le jour et le mois.'); draw(); return false; }
                if (human(who)) g.hist = [...g.hist, JSON.stringify({tries: g.tries, reveal: g.reveal})].slice(-30);
                const f = M().codeFeedback(g.secret.code, code); g.tries.push({g: code, ...f}); g.input = '';
                flash = '';
                if (f.b === LEN || g.tries.length >= MAX) endCode(f.b === LEN); else { api.save(); draw(); }
                return true;
            }
            const submit = () => { if (g.input.length < LEN) { flash = i18n('Il faut {n} chiffres.', {n: LEN}); draw(); return; } play(g.input, guesser()); };
            function endCode(ok) {
                const who = guesser(); g.phase = 'end'; g.hist = [];
                g.scores[who] += ok ? g.tries.length : MAX + 2; if (ok) g.found[who]++;
                g.last = {ok, who, n: g.tries.length};
                if (g.k + 1 >= g.total) finish();
                g.status = over() ? i18n('Partie terminée') : i18n('Code {a} sur {b}', {a: g.k + 2, b: g.total});
                api.save(); api.sidebar(); draw();
            }
            function next() { if (g.phase !== 'end' || over()) return; g.k++; g.secret = null; g.tries = []; g.phase = 'set'; flash = ''; api.save(); draw(); }
            function finish() {
                sh.settle(); g.finished = true;
                const low = Math.min(...g.scores), w = g.scores.map((s, i) => (s === low ? i : -1)).filter(i => i >= 0); g.winners = w;
                if (w.length === 1 && N > 1) g.wins[w[0]]++;
                U().humansOf(c).forEach(me => Pl.records.add('codedate', `${c.level}:${c.rounds}`, N === 1 ? '' : w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', N === 1 ? {v: g.scores[me], low: true, label: i18n('{n} essais en tout', {n: g.scores[me]})} : null, {g, id: 'r' + me}));
            }
            function undo() { const s = g.hist.pop(); if (!s) return; const o = JSON.parse(s); g.tries = o.tries; g.reveal = o.reveal; g.input = ''; flash = ''; api.save(); draw(); }
            function giveHint() {
                if (g.phase !== 'play' || !(g.hintsLeft > 0) || !human(guesser())) return;
                const known = new Set(g.reveal), left = [...Array(LEN).keys()].filter(i => !known.has(i)); if (left.length <= 1) return;
                const i = left[Math.floor(R()() * left.length)]; g.reveal = [...g.reveal, i].sort((a, b) => a - b); g.hintsLeft--;
                flash = i18n('💡 Le chiffre n° {i} est un {d}.', {i: i + 1, d: g.secret.code[i]}); api.save(); draw();
            }
            function maybeAI() {
                if (over() || sh.paused || busy) return;
                if (g.phase === 'set' && (setter() < 0 || !human(setter()))) { setSecret(pick()); return; }
                if (g.phase === 'play' && !human(guesser())) {
                    busy = true; const my = ++token; draw();
                    setTimeout(() => {
                        if (my !== token || !host.isConnected) return; if (sh.paused) { busy = false; draw(); return; }
                        const code = M().codeAi(g.tries, c.level, c.players[guesser()].ai, R()); busy = false; play(code, guesser());
                    }, Pl.calm() ? 60 : 700);
                }
            }
            const pegs = t => `<span class="jcd-pegs" aria-label="${esc(i18n('{b} bien placés, {w} mal placés', {b: t.b, w: t.w}))}">${'●'.repeat(t.b)}${'○'.repeat(t.w)}${'·'.repeat(Math.max(0, LEN - t.b - t.w))}</span>`;
            const evLine = ev => `${ev.icon || ''} ${ev.text}${ev.where ? ` (${ev.where})` : ''}`;
            function setHtml() {
                const s = setter(), who = guesser();
                return `<div class="jmo-pass"><p class="jf-big">🤫 ${esc(i18n('{name} choisit une date pour {other}', {name: nm(s), other: nm(who)}))}</p>
                    <p class="muted">${esc(i18n('{other} ne regarde pas l’écran.', {other: nm(who)}))}</p>
                    ${secretOpen ? `<form class="jmo-set" data-jcd-set>
                        <button type="button" class="button" data-jcd-rand>🎲 ${esc(i18n('Une date de l’arbre au hasard'))}</button>
                        <label>${esc(i18n('ou une date de l’arbre'))}<select name="pick"><option value="">—</option>${g.events.slice().sort((a, b) => a.code.slice(-4).localeCompare(b.code.slice(-4))).map(ev => `<option value="${esc(ev.code)}">${esc(M().codeFmt(ev.code, c.level))} · ${esc(evLine(ev))}</option>`).join('')}</select></label>
                        <label>${esc(i18n('ou écris une date ({fmt})', {fmt: {annee: 'AAAA', mois: 'MMAAAA', jour: 'JJMMAAAA'}[c.level]}))}<input type="password" name="free" inputmode="numeric" maxlength="${LEN}" autocomplete="off"></label>
                        <button type="submit" class="button secondary">✓ ${esc(i18n('Valider cette date'))}</button></form>`
                    : `<button type="button" class="button" data-jcd-open>👀 ${esc(i18n('Je suis {name} : choisir la date', {name: nm(s)}))}</button>`}</div>`;
            }
            function playHtml() {
                const end = g.phase === 'end', me = !end && human(guesser()) && !busy && !sh.paused;
                const mask = [...Array(LEN).keys()].map(i => (end || g.reveal.includes(i) ? g.secret.code[i] : '?')).join('');
                const rows = g.tries.map((t, i) => `<li><span class="jcd-n">${i + 1}</span><code>${esc(M().codeFmt(t.g, c.level))}</code>${pegs(t)}</li>`).join('');
                const half = g.tries.length >= Math.ceil(MAX / 2);
                return `<div class="jcd">
                    <p class="jcd-secret" aria-label="${esc(i18n('Le code secret'))}">🔒 <code>${esc(M().codeFmt(mask, c.level))}</code></p>
                    ${half || end ? `<p class="jf-small">${end ? `<b>${esc(evLine(g.secret))}</b>` : esc(i18n('Indice : c’est {what}.', {what: i18n({naissance: 'une naissance', deces: 'un décès', mariage: 'un mariage', free: 'une date choisie par un joueur'}[g.secret.kind] || 'une date')}))}</p>` : ''}
                    <ol class="jcd-tries">${rows}</ol>
                    ${end ? `<p class="jmo-res ${g.last?.ok ? 'is-ok' : 'is-ko'}">${g.last?.ok ? `🎉 <b>${esc(i18n('{name} a trouvé en {n} !', {name: nm(guesser()), n: api.plural(g.last.n, 'essai')}))}</b>` : `<b>${esc(i18n('Perdu ! C’était le {d}.', {d: M().codeFmt(g.secret.code, c.level)}))}</b>`}</p>${over() ? '' : `<button type="button" class="button" data-jcd-next>➜ ${esc(i18n('Code suivant'))}</button>`}`
                    : `<p class="jcd-input"><code>${esc(M().codeFmt(g.input, c.level))}</code> <small class="muted">${esc(i18n('Essai {a} sur {b}', {a: g.tries.length + 1, b: MAX}))}</small></p>
                    <div class="jcd-pad" role="group" aria-label="${esc(i18n('Les chiffres'))}">${'1234567890'.split('').map(d => `<button type="button" data-jcd-d="${d}" ${me ? '' : 'disabled'}>${d}</button>`).join('')}<button type="button" data-jcd-del ${me ? '' : 'disabled'} aria-label="${esc(i18n('Effacer'))}">⌫</button><button type="button" class="is-go" data-jcd-go ${me && g.input.length === LEN ? '' : 'disabled'}>✓</button></div>`}</div>`;
            }
            function draw() {
                const done = over(), gs = guesser(), w = g.winners || [];
                api.sub(`${i18n({annee: 'Une année', mois: 'Un mois et une année', jour: 'Une date entière'}[c.level])} · ${i18n('Code {a} sur {b}', {a: Math.min(g.k + 1, g.total), b: g.total})}`);
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne avec {n} !', {name: nm(w[0]), n: api.plural(g.scores[w[0]], 'essai')}) : i18n('Égalité : {n} chacun !', {n: api.plural(g.scores[0], 'essai')})) : i18n('{n} en tout !', {n: api.plural(g.scores[0], 'essai')})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : g.phase === 'set' ? i18n('Une nouvelle date…') : g.phase === 'end' ? i18n('Code fini.') : human(gs) ? i18n('À {name} : propose une date.', {name: nm(gs)}) : i18n('{name} réfléchit…', {name: nm(gs)});
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nm(i), color: pl.color, ai: pl.ai, on: !done && i === gs, score: g.scores[i], extra: `<small>${esc(api.plural(g.found[i], 'code trouvé', 'codes trouvés'))}</small>`})))}
                  <div class="goose-game-layout jmo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="${sh.paused ? 'jp-hide' : ''}">
                    ${g.phase === 'set' && !done ? (setter() >= 0 && human(setter()) ? setHtml() : `<p class="muted">${esc(i18n('Une nouvelle date…'))}</p>`) : g.secret ? playHtml() : ''}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="muted jf-small" role="status">${esc(flash)}</p>` : ''}
                      <p class="jf-small">● ${esc(i18n('bien placé'))} · ○ ${esc(i18n('mal placé'))}</p>
                      ${Pl.records.html('codedate', `${c.level}:${c.rounds}`, 'Code secret')}
                      <p class="muted jf-small">${esc(i18n('Tape les chiffres, Entrée pour proposer, Retour arrière pour effacer. ⌘Z défait un essai, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('.jcd-pad')?.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.jcdD) digit(b.dataset.jcdD); else if (b.matches('[data-jcd-del]')) del(); else if (b.matches('[data-jcd-go]')) submit(); }, sig);
                host.querySelector('[data-jcd-next]')?.addEventListener('click', next, sig);
                host.querySelector('[data-jcd-open]')?.addEventListener('click', () => { secretOpen = true; draw(); }, sig);
                host.querySelector('[data-jcd-rand]')?.addEventListener('click', () => setSecret(pick()), sig);
                host.querySelector('[data-jcd-set]')?.addEventListener('submit', e => {
                    e.preventDefault(); const f = e.target.elements, free = String(f.free.value || '').replace(/\D/g, ''), ev = g.events.find(x => x.code === f.pick.value);
                    if (free) { if (!M().codeValid(free, c.level)) { const m = i18n('Cette date n’existe pas : vérifie le jour et le mois.'); window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(f.free, m) : api.toast(m, 'error'); return; } setSecret({code: free, text: i18n('Une date choisie par {name}', {name: nm(setter())}), where: '', kind: 'free', icon: '🔢'}); return; }
                    if (ev) { setSecret(ev); return; }
                    const m = i18n('Choisis une date de la liste ou écris-en une.'); window.LCNDA_UI?.fail ? window.LCNDA_UI.fail(f.pick, m) : api.toast(m, 'error');
                }, sig);
                if (!done && !sh.paused && !busy) maybeAI();
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ 🧩 TAQUIN D'UNE PHOTO DE FAMILLE ═════════════════ */
    const TQ_RULES = () => `<p>${i18n('La photo est découpée en carrés et un carré manque. Fais glisser les carrés dans la case vide pour reconstituer la photo.')}</p>
        <p>${i18n('<b>Jouer</b> : touche un carré à côté de la case vide (ou plusieurs d’un coup dans la même ligne ou colonne), ou les flèches du clavier. Le moins de coups possible !')}</p>
        <p>${i18n('<b>À plusieurs</b> : chacun reçoit le même mélange, à tour de rôle ; le moins de coups gagne (puis le plus rapide). <b>Contre l’ordinateur</b> : il cherche une solution, plus ou moins bonne selon son niveau ; fais mieux que lui.')}</p>
        <p>${i18n('👁 montre le modèle ; 💡 désigne le bon carré à bouger ; ↶ défait le dernier coup.')}</p>`;
    const TQ_IMG = [['portrait', '👤 Un portrait'], ['photo', '🖼 Une photo de l’app'], ['numeros', '🔢 Des numéros']];
    /** les photos qu'on peut montrer, et les ancêtres jouables avec ou sans portrait */
    async function tqSources() {
        const data = await J().loadData(), byId = new Map((data.persons || []).map(p => [Number(p.id), p]));
        const photos = (data.media || []).filter(m => M().photoOk(m, byId)).map(m => ({id: Number(m.id), src: m.src, thumb: m.thumb || m.src, title: String(m.title || '').slice(0, 80) || i18n('Une photo de famille')}));
        const people = Lg().pool(data, {scope: 'all'}).sort((a, b) => (b.photo ? 1 : 0) - (a.photo ? 1 : 0) || a.name.localeCompare(b.name, 'fr'));
        return {photos, people};
    }
    const lifeOf = p => (p.by || p.dy ? `${p.by || '?'} – ${p.dy || '?'}` : '');
    /** l'image du taquin : le portrait, la carte « initiales » du trésor (sans portrait) ou la photo */
    function tqImage(c, src) {
        if (c.img === 'numeros') return {url: '', title: i18n('Des numéros')};
        if (c.img === 'photo') { const m = src.photos.find(x => x.id === Number(c.media)); return m ? {url: m.src, title: m.title} : null; }
        const p = src.people.find(x => x.id === Number(c.who)) || src.people[0]; if (!p) return null;
        const X = window.LCNDA_EXT?.L25;
        return {url: p.photo || (X?.cardImage ? X.cardImage({name: q => q.name, life: lifeOf}, {...p, first: p.first, last: p.last}) : ''), title: p.name, who: p.id};
    }
    J().register({
        key: 'taquin', short: 'Taquin', icon: '🧩', label: '🧩 Taquin d’une photo de famille', title: 'Taquin d’une photo de famille', eyebrow: 'TAQUIN',
        desc: 'Le puzzle à carrés glissants, de 3 × 3 à 6 × 6, avec une photo de l’app ou le portrait d’un ancêtre. Seul, à plusieurs ou contre l’ordinateur.',
        rulesHint: 'Fais glisser les carrés dans la case vide. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le taquin de la photo de mariage',
        scope: false, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        defaults: () => ({n: 3, level: 'moyen', img: 'portrait', who: 0, media: 0, hints: 3}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, n: Math.max(3, Math.min(6, Number(c.n) || 3)), level: U().cleanLevel(c.level), img: TQ_IMG.some(x => x[0] === c.img) ? c.img : 'portrait', who: Number(c.who) || 0, media: Number(c.media) || 0, hints: [0, 3, 5, 10].includes(Number(c.hints)) ? Number(c.hints) : 3}; },
        ready: [{k: 'petit', name: 'Petit taquin', hint: '3 × 3, peu mélangé', cfg: {n: 3, level: 'facile'}}, {k: 'grand', name: 'Grand taquin', hint: '5 × 5, bien mélangé', cfg: {n: 5, level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('La taille'))}</span>${h.seg('n', [3, 4, 5, 6].map(k => [k, `${k} × ${k}`]), c.n)}</div>
            ${U().levelHtml(c, h, 'Le mélange')}
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('L’image'))}</span>${h.seg('img', TQ_IMG.map(([k, l]) => [k, h.esc(i18n(l))]), c.img)}</div>
            <div class="jtq-src" data-jtq-src><p class="muted jf-small">${h.esc(i18n('Chargement…'))}</p></div>${U().hintsHtml(c, h)}`,
        bindFields(form, c, save) {
            const box = form.querySelector('[data-jtq-src]'); let src = null;
            const paint = () => {
                if (!src || !box.isConnected) return; const esc = window.LCNDA_APP.escapeHtml;
                if (c.img === 'numeros') { box.innerHTML = `<p class="muted jf-small">${esc(i18n('Les carrés portent des numéros : rangés de 1 à la fin.'))}</p>`; return; }
                if (c.img === 'photo') {
                    if (!src.photos.length) { box.innerHTML = `<p class="muted jf-small">${esc(i18n('Aucune photo de l’app ne peut servir (les photos d’une personne vivante ou d’une fiche confidentielle sont écartées).'))}</p>`; return; }
                    if (!src.photos.some(m => m.id === c.media)) { c.media = src.photos[0].id; save(); }
                    box.innerHTML = `<label>${esc(i18n('La photo'))}<select name="jtq-media">${src.photos.map(m => `<option value="${m.id}" ${m.id === c.media ? 'selected' : ''}>${esc(m.title)}</option>`).join('')}</select></label><img class="jtq-prev" alt="" src="${esc(src.photos.find(m => m.id === c.media)?.thumb || '')}">
                        <p class="muted jf-small">${esc(i18n('Les photos d’une personne vivante, d’une fiche confidentielle et les lettres scellées ne sont pas proposées.'))}</p>`;
                    return;
                }
                if (!src.people.length) { box.innerHTML = `<p class="muted jf-small">${esc(i18n('Il faut au moins un ancêtre disparu dans l’arbre.'))}</p>`; return; }
                if (!src.people.some(p => p.id === c.who)) { c.who = src.people[0].id; save(); }
                const p = src.people.find(x => x.id === c.who);
                box.innerHTML = `<label>${esc(i18n('Le portrait de'))}<select name="jtq-who">${src.people.slice(0, 600).map(x => `<option value="${x.id}" ${x.id === c.who ? 'selected' : ''}>${esc(x.name)}${x.photo ? ' 📷' : ''}</option>`).join('')}</select></label>${p?.photo ? `<img class="jtq-prev" alt="" src="${esc(p.photo)}">` : `<p class="muted jf-small">${esc(i18n('Sans portrait : une carte avec ses initiales.'))}</p>`}`;
            };
            tqSources().then(s => { src = s; paint(); }).catch(() => { box.innerHTML = ''; });
            form.addEventListener('change', e => { if (e.target.name === 'jtq-media') { c.media = Number(e.target.value); save(); paint(); } if (e.target.name === 'jtq-who') { c.who = Number(e.target.value); save(); paint(); } });
            form.addEventListener('click', e => { if (e.target.closest('[data-jf-seg="img"]')) setTimeout(paint, 0); });
        },
        onSeg: (k, v, c) => { if (k === 'n') c.n = Number(v) || 3; if (k === 'level') c.level = U().cleanLevel(v); if (k === 'img') c.img = v; if (k === 'hints') c.hints = Number(v) || 0; },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => (i ? P().levelSelect(p) : ''),
        async start(c, _src, prev) {
            if (c.players[0].ai) c.players[0].ai = '';
            const e = U().noHuman(c); if (e) return e;
            const src = await tqSources(), img = tqImage(c, src);
            if (!img) return {error: c.img === 'photo' ? i18n('Choisis une photo (les photos d’une personne vivante ou d’une fiche confidentielle ne peuvent pas servir).') : i18n('Il faut au moins un ancêtre disparu dans l’arbre.')};
            const R = Lg().rng(c.seed + ':taquin'), mix = M().taqMix(c.n, R, c.level);
            const ai = c.players.map(p => (p.ai ? M().taqAiMoves(mix, c.n, p.ai) : null));
            const turn = U().humansOf(c)[0];
            return {n: c.n, img, mix, tiles: mix.slice(), turn, boards: c.players.map(() => ({moves: 0, ms: 0, done: false})), ai, hist: [], hintsLeft: c.hints, hint: -1, aiNames: await U().aiNames(c),
                wins: prev?.wins?.length === c.players.length ? prev.wins : c.players.map(() => 0), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('{n} coups', {n: 0})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), N = c.players.length, n = g.n, H = U().humansOf(c), nm = i => U().nameOf(g, i);
            let flash = '', model = false, t0 = Date.now(), last = -1;
            const over = () => !!g.finished, bd = () => g.boards[g.turn];
            const sh = Pl.shell(host, g, api, {game: 'taquin', title: 'Taquin', rulesHtml: TQ_RULES,
                canUndo: () => g.hist.length > 0 && !over(), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: on => { if (on) { bd().ms += Date.now() - t0; } t0 = Date.now(); api.save(); draw(); },
                keys: e => {
                    if (sh.paused || over()) return false;
                    const b = g.tiles.indexOf(n * n - 1), r = Math.floor(b / n), cc = b % n, m = {ArrowUp: [r + 1, cc], ArrowDown: [r - 1, cc], ArrowLeft: [r, cc + 1], ArrowRight: [r, cc - 1]}[e.key];
                    if (!m) return false; e.preventDefault(); if (m[0] < 0 || m[1] < 0 || m[0] >= n || m[1] >= n) return true; move(m[0] * n + m[1]); return true;
                }});
            const myMs = () => bd().ms + (over() || sh.paused || bd().done ? 0 : Date.now() - t0);
            function move(i) {
                if (over() || sh.paused || bd().done) return;
                const r = M().taqSlideLine(g.tiles, n, i); if (!r) return;
                g.hist = [...g.hist, JSON.stringify({t: g.tiles, m: bd().moves})].slice(-200);
                last = g.tiles.indexOf(n * n - 1); g.tiles = r.tiles; bd().moves += r.moved; g.hint = -1; flash = '';
                g.status = i18n('{n} coups', {n: bd().moves});
                if (M().taqSolved(g.tiles)) solved(); else { api.save(); draw(); }
            }
            function undo() { const s = g.hist.pop(); if (!s) return; const o = JSON.parse(s); g.tiles = o.t; bd().moves = o.m; g.hint = -1; api.save(); draw(); }
            function giveHint() { if (over() || !(g.hintsLeft > 0)) return; g.hint = M().taqHint(g.tiles, n, last); g.hintsLeft--; flash = i18n('💡 Fais glisser le carré entouré.'); api.save(); draw(); }
            function solved() {
                bd().ms += Date.now() - t0; t0 = Date.now(); bd().done = true; g.hist = [];
                flash = i18n('{name} a fini en {n} !', {name: nm(g.turn), n: api.plural(bd().moves, 'coup')});
                const nextH = H.find(i => !g.boards[i].done);
                if (nextH != null) { g.turn = nextH; g.tiles = g.mix.slice(); g.hint = -1; flash += ' ' + i18n('À {name} : même mélange.', {name: nm(nextH)}); }
                else finish();
                api.save(); api.sidebar(); draw();
            }
            function finish() {
                sh.settle(); g.finished = true; g.status = i18n('Partie terminée');
                // le moins de coups gagne ; entre personnes à égalité, la plus rapide (l'ordinateur n'a pas de temps : égalité)
                const sc = c.players.map((p, i) => ({i, m: p.ai ? g.ai[i] : g.boards[i].moves, t: p.ai ? null : g.boards[i].ms}));
                const mm = Math.min(...sc.map(x => x.m)); let w = sc.filter(x => x.m === mm);
                if (w.length > 1 && w.every(x => x.t != null)) { const tt = Math.min(...w.map(x => x.t)); w = w.filter(x => x.t === tt); }
                g.winners = w.map(x => x.i);
                if (g.winners.length === 1 && N > 1) g.wins[g.winners[0]]++;
                H.forEach(me => Pl.records.add('taquin', `${n}:${c.level}`, N === 1 ? '' : g.winners.includes(me) ? (g.winners.length > 1 ? 'd' : 'w') : 'l', {v: g.boards[me].moves, low: true, label: i18n('{n} coups ({name})', {n: g.boards[me].moves, name: nm(me)})}, {g, id: 'r' + me}));
            }
            const tileStyle = t => (g.img.url ? `background-image:url(&quot;${esc(g.img.url)}&quot;);background-size:${n * 100}% ${n * 100}%;background-position:${((t % n) / (n - 1)) * 100}% ${(Math.floor(t / n) / (n - 1)) * 100}%` : '');
            function draw() {
                const done = over(), b = bd(), w = g.winners || [];
                api.sub(`${n} × ${n} · ${i18n(LV[c.level])} · ${g.img.title}`);
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne !', {name: nm(w[0])}) : i18n('Égalité !')) : i18n('Photo reconstituée en {n} !', {n: api.plural(g.boards[0].moves, 'coup')})}`
                    : sh.paused ? `⏸ ${i18n('En pause')}` : N > 1 ? i18n('À {name} de jouer.', {name: nm(g.turn)}) : i18n('Reconstitue la photo.');
                const tiles = done ? [...Array(n * n).keys()] : g.tiles;
                host.innerHTML = `${sh.bar(c.players.map((pl, i) => ({name: nm(i), color: pl.color, ai: pl.ai, on: !done && i === g.turn, score: pl.ai ? g.ai[i] : g.boards[i].moves, extra: pl.ai ? `<small>${esc(i18n('coups (son score)'))}</small>` : g.boards[i].done ? `<small>✓ ${esc(Pl.fmt(g.boards[i].ms))}</small>` : ''})))}
                  <div class="goose-game-layout jmo"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}<div class="${sh.paused ? 'jp-hide' : ''}">
                    <div class="jtq-grid ${g.img.url ? '' : 'is-num'} ${done ? 'is-done' : ''}" style="--n:${n}" role="grid" aria-label="${esc(i18n('Le taquin'))}">${tiles.map((t, i) => (t === n * n - 1 && !done
                        ? `<button type="button" class="jtq-tile is-empty" data-r="${Math.floor(i / n)}" data-c="${i % n}" data-i="${i}" aria-label="${esc(i18n('Case vide'))}"></button>`
                        : `<button type="button" class="jtq-tile ${g.hint === i ? 'is-hint' : ''}" data-r="${Math.floor(i / n)}" data-c="${i % n}" data-i="${i}" style="${tileStyle(t)}" aria-label="${esc(i18n('Carré {n}', {n: t + 1}))}">${g.img.url ? '' : `<b>${t + 1}</b>`}</button>`)).join('')}</div>
                    ${model && g.img.url ? `<img class="jtq-model" alt="${esc(i18n('Le modèle'))}" src="${esc(g.img.url)}">` : ''}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="muted jf-small" role="status">${esc(flash)}</p>` : ''}
                      ${done ? '' : `<p class="jf-small">${esc(i18n('{n} coups', {n: b.moves}))} · ⏱ <span data-jtq-t>${Pl.fmt(myMs())}</span></p>`}
                      ${g.ai.some(x => x != null) && !done ? `<p class="jf-small">🤖 ${esc(i18n('À battre : {n}', {n: api.plural(Math.min(...g.ai.filter(x => x != null)), 'coup')}))}</p>` : ''}
                      ${g.img.url ? `<p><button type="button" class="button small secondary" data-jtq-model aria-pressed="${model}">👁 ${esc(model ? i18n('Cacher le modèle') : i18n('Voir le modèle'))}</button></p>` : ''}
                      ${Pl.records.html('taquin', `${n}:${c.level}`, 'Taquin')}
                      <p class="muted jf-small">${esc(i18n('Touche un carré de la ligne ou de la colonne de la case vide, ou les flèches. ⌘Z défait un coup, H un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal}, grid = host.querySelector('.jtq-grid');
                grid?.addEventListener('click', e => { const t = e.target.closest('[data-i]'); if (t) move(Number(t.dataset.i)); }, sig);
                Pl.gridNav(grid, api.signal);
                host.querySelector('[data-jtq-model]')?.addEventListener('click', () => { model = !model; draw(); }, sig);
            }
            const tick = setInterval(() => { if (!host.isConnected) return clearInterval(tick); const el = host.querySelector('[data-jtq-t]'); if (el) el.textContent = Pl.fmt(myMs()); }, 500);
            api.onCleanup(() => { clearInterval(tick); if (!over() && !sh.paused && !bd().done) { bd().ms += Date.now() - t0; t0 = Date.now(); } sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });

    /* ═════════════════ 📐 TANGRAM ═════════════════ */
    const TG_RULES = () => `<p>${i18n('Avec les 7 pièces (2 grands triangles, 1 moyen, 2 petits, 1 carré, 1 parallélogramme), reproduis la silhouette : toutes les pièces, sans qu’elles se chevauchent.')}</p>
        <p>${i18n('<b>Jouer</b> : glisse une pièce pour la déplacer ; touche-la pour la choisir, puis ⟲ ⟳ pour la tourner d’un huitième de tour et ⇋ pour la retourner (double-clic : tourner). Au clavier : Tab choisit une pièce, flèches pour la déplacer, R et Maj+R pour la tourner, F pour la retourner.')}</p>
        <p>${i18n('<b>Aimantation</b> : un coin lâché près d’un coin d’une autre pièce ou de la silhouette s’y colle.')}</p>
        <p>${i18n('<b>Niveaux</b> : facile = les pièces sont dessinées dans la silhouette ; moyen = la silhouette seule ; difficile = un petit modèle, à construire où l’on veut.')}</p>
        <p>${i18n('<b>À plusieurs</b> : chacun son tour sur la même silhouette, le plus rapide gagne. <b>Contre l’ordinateur</b> : bats son temps. 💡 pose une pièce à sa place ; ↶ défait le dernier geste.')}</p>`;
    const SILS = () => M().SILS;
    J().register({
        key: 'tangram', short: 'Tangram', icon: '📐', label: '📐 Tangram', title: 'Tangram', eyebrow: 'TANGRAM',
        desc: 'Les 7 pièces du tangram pour reproduire une silhouette : la maison, l’arbre, le personnage de la famille, et d’autres. Rotation, retournement et aimantation.',
        rulesHint: 'Glisse les pièces, tourne-les et retourne-les. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Le tangram de la maison',
        scope: false, players: {min: 1, max: 4, def: 1},
        playerExtra: () => ({ai: ''}),
        defaults: () => ({sil: 'maison', level: 'moyen', hints: 3}),
        clean: c => { c.players.forEach(p => { p.ai = P().cleanAi(p.ai); }); return {...c, sil: c.sil === 'hasard' || SILS().some(s => s.k === c.sil) ? c.sil : 'maison', level: U().cleanLevel(c.level), hints: [0, 3, 5].includes(Number(c.hints)) ? Number(c.hints) : 3}; },
        ready: [{k: 'maison', name: 'La maison de famille', hint: 'Facile : les pièces dessinées', cfg: {sil: 'maison', level: 'facile'}}, {k: 'defi', name: 'Le défi', hint: 'Une silhouette au hasard, petit modèle', cfg: {sil: 'hasard', level: 'difficile'}}],
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('La silhouette'))}</span>${h.seg('sil', [...SILS().map(s => [s.k, `${s.icon} ${h.esc(i18n(s.name))}${s.fam ? ' 👪' : ''}`]), ['hasard', `🎲 ${h.esc(i18n('Au hasard'))}`]], c.sil)}</div>
            <p class="muted jf-small">👪 ${h.esc(i18n('les silhouettes « famille » : la maison, l’arbre et le personnage.'))}</p>${U().levelHtml(c, h)}${U().hintsHtml(c, h, [0, 3, 5])}`,
        onSeg: (k, v, c) => { if (k === 'sil') c.sil = v; if (k === 'level') c.level = U().cleanLevel(v); if (k === 'hints') c.hints = Number(v) || 0; },
        onChange(t, c) { if (t.name === 'pai') c.players[Number(t.closest('[data-i]').dataset.i)].ai = P().cleanAi(t.value); },
        playerFields: (p, i) => (i ? P().levelSelect(p) : ''),
        async start(c, _src, prev) {
            if (c.players[0].ai) c.players[0].ai = '';
            const e = U().noHuman(c); if (e) return e;
            const R = Lg().rng(c.seed + ':tan'), sil = c.sil === 'hasard' ? SILS()[Math.floor(R() * SILS().length)].k : c.sil;
            return {sil, lay: '', pcs: null, turn: U().humansOf(c)[0], boards: c.players.map(() => ({ms: 0, done: false})), ai: c.players.map(p => (p.ai ? M().tanAiTime(p.ai) : null)), hist: [], hintsLeft: c.hints, aiNames: await U().aiNames(c),
                wins: prev?.wins?.length === c.players.length ? prev.wins : c.players.map(() => 0), ms: 0, finished: false, round: (prev?.round || 0) + 1, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), N = c.players.length, H = U().humansOf(c), nm = i => U().nameOf(g, i), T = M();
            const sil = SILS().find(s => s.k === g.sil) || SILS()[0];
            // la disposition : en largeur (ordinateur) ou en hauteur (téléphone), choisie une fois pour la partie
            if (!g.lay) { g.lay = (host.clientWidth || 800) < 620 ? 'v' : 'h'; api.save(); }
            const V = g.lay === 'v', BW = V ? 8 : 14, BH = V ? 14 : 8.5;
            const [, , sw, sh0] = sil.box, area = V ? [0, 0, 8, 6.6] : [0, 0, 6.8, 8.5];
            const small = c.level === 'difficile', k = small ? 0.45 : 1;
            const ox = area[0] + (area[2] - area[0] - sw * k) / 2, oy = area[1] + (area[3] - area[1] - sh0 * k) / 2;
            // la zone de construction (difficile : n'importe où) ; la silhouette « fantôme » sert aux indices
            const gx = V ? (8 - sw) / 2 : (6.8 - sw) / 2, gy = V ? 0.3 : (8.5 - sh0) / 2;
            const silAt = sil.polys.map(pl => pl.map(([x, y]) => [ox + x * k, oy + y * k]));
            const ghost = sil.polys.map(pl => pl.map(([x, y]) => [gx + x, gy + y]));
            const tray = () => { const slots = V ? [[1.5, 8], [4.2, 8], [6.5, 7.6], [1.3, 10.6], [3.2, 10.3], [5, 10.5], [6.8, 10.4]] : [[8.5, 1.7], [11.6, 1.7], [8.4, 4.3], [10.4, 4.1], [12.6, 4.1], [9, 6.6], [11.8, 6.6]];
                return T.SET.map((kk, i) => ({k: kk, x: slots[i][0], y: slots[i][1], r: 0, f: 0})); };
            if (!Array.isArray(g.pcs) || g.pcs.length !== 7) g.pcs = tray();
            let sel = -1, flash = '', t0 = Date.now(), drag = null;
            const over = () => !!g.finished, bd = () => g.boards[g.turn];
            const myMs = () => bd().ms + (over() || shl.paused || bd().done ? 0 : Date.now() - t0);
            const shl = Pl.shell(host, g, api, {game: 'tangram', title: 'Tangram', rulesHtml: TG_RULES,
                canUndo: () => g.hist.length > 0 && !over(), hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: giveHint,
                onPause: on => { if (on) bd().ms += Date.now() - t0; t0 = Date.now(); api.save(); draw(); },
                keys: e => {
                    if (shl.paused || over() || sel < 0) return false;
                    const st = e.shiftKey ? 0.05 : 0.25, mv = {ArrowUp: [0, -st], ArrowDown: [0, st], ArrowLeft: [-st, 0], ArrowRight: [st, 0]}[e.key];
                    if (mv) { e.preventDefault(); snapshot(); const p = g.pcs[sel]; p.x += mv[0]; p.y += mv[1]; keepIn(p); after(); return true; }
                    if (e.key.toLowerCase() === 'r') { rotate(e.shiftKey ? -1 : 1); return true; }
                    if (e.key.toLowerCase() === 'f') { flip(); return true; }
                    return false;
                }});
            const snapshot = () => { g.hist = [...g.hist, JSON.stringify(g.pcs)].slice(-120); };
            function undo() { const s = g.hist.pop(); if (!s) return; g.pcs = JSON.parse(s); flash = ''; api.save(); draw(); }
            const keepIn = p => { const q = T.tanPoly(p), b = T.boxOf([q]); if (b[0] < 0) p.x -= b[0]; if (b[1] < 0) p.y -= b[1]; if (b[2] > BW) p.x -= b[2] - BW; if (b[3] > BH) p.y -= b[3] - BH; };
            const targets = i => [...g.pcs.flatMap((p, j) => (j === i ? [] : T.tanPoly(p))), ...(small ? [] : silAt.flat())];
            function snap(i) { const p = g.pcs[i], [dx, dy] = T.tanSnap(p, targets(i)); p.x += dx; p.y += dy; keepIn(p); }
            function rotate(d) { if (sel < 0 || over()) return; snapshot(); const p = g.pcs[sel]; p.r = (((p.r + d) % 8) + 8) % 8; snap(sel); after(); }
            function flip() { if (sel < 0 || over()) return; snapshot(); const p = g.pcs[sel]; p.f = p.f ? 0 : 1; snap(sel); after(); }
            function after() {
                const target = small ? ghost : silAt;
                const ck = T.tanCheck(g.pcs, small ? ghost : target);
                if (ck.ok) return solved();
                api.save(); draw();
            }
            function giveHint() {
                if (over() || !(g.hintsLeft > 0)) return;
                const base = small ? [gx, gy] : [ox, oy];
                // une case de la solution encore libre, et une pièce de cette forme qui n'est pas déjà bien placée
                const okPieces = g.pcs.map(p => T.tanPlaced(p, sil, base[0], base[1]));
                for (let s = 0; s < sil.sol.length; s++) {
                    const want = {...sil.sol[s], x: sil.sol[s].x + base[0], y: sil.sol[s].y + base[1]};
                    const taken = g.pcs.some((p, i) => okPieces[i] && p.k === want.k && Math.hypot(p.x - want.x, p.y - want.y) < 0.05);
                    if (taken) continue;
                    const i = g.pcs.findIndex((p, j) => p.k === want.k && !okPieces[j]); if (i < 0) continue;
                    snapshot(); g.pcs[i] = {k: want.k, x: want.x, y: want.y, r: want.r, f: want.f}; sel = i; g.hintsLeft--; flash = i18n('💡 Une pièce est à sa place.'); after(); return;
                }
            }
            function solved() {
                bd().ms += Date.now() - t0; t0 = Date.now(); bd().done = true; g.hist = []; sel = -1;
                flash = i18n('{name} a fini en {t} !', {name: nm(g.turn), t: Pl.fmt(bd().ms)});
                const nextH = H.find(i => !g.boards[i].done);
                if (nextH != null) { g.turn = nextH; g.pcs = tray(); flash += ' ' + i18n('À {name} : même silhouette.', {name: nm(nextH)}); }
                else finish();
                api.save(); api.sidebar(); draw();
            }
            function finish() {
                shl.settle(); g.finished = true; g.status = i18n('Partie terminée');
                const t = i => (c.players[i].ai ? g.ai[i] * 1000 : g.boards[i].ms), order = c.players.map((_, i) => i).sort((a, b) => t(a) - t(b));
                g.winners = order.filter(i => t(i) === t(order[0]));
                if (g.winners.length === 1 && N > 1) g.wins[g.winners[0]]++;
                H.forEach(me => Pl.records.add('tangram', sil.k, N === 1 ? '' : g.winners.includes(me) ? (g.winners.length > 1 ? 'd' : 'w') : 'l', {v: Math.round(g.boards[me].ms / 1000), low: true, label: i18n('{t} ({name})', {t: Pl.fmt(g.boards[me].ms), name: nm(me)})}, {g, id: 'r' + me}));
            }
            const pts = poly => poly.map(([x, y]) => `${x.toFixed(3)},${y.toFixed(3)}`).join(' ');
            const COL = {LT: '#d93636', MT: '#2878c8', ST: '#f2c230', SQ: '#198754', PA: '#7c3aed'};
            function svg() {
                const done = over();
                const silHtml = `<g class="jtg-sil">${silAt.map(pl => `<polygon points="${pts(pl)}"/>`).join('')}</g>${c.level === 'facile' && !done ? `<g class="jtg-lines">${silAt.map(pl => `<polygon points="${pts(pl)}"/>`).join('')}</g>` : ''}`;
                const pieces = (done ? sil.sol.map(s => ({...s, x: s.x + (small ? gx : ox), y: s.y + (small ? gy : oy)})) : g.pcs).map((p, i) => `<g class="jtg-pc ${i === sel ? 'is-sel' : ''}" data-pc="${i}" tabindex="${done ? -1 : 0}" role="button" aria-label="${esc(i18n({LT: 'Grand triangle', MT: 'Triangle moyen', ST: 'Petit triangle', SQ: 'Carré', PA: 'Parallélogramme'}[p.k]))}" aria-pressed="${i === sel}"><polygon points="${pts(T.tanPoly(p))}" style="--pc:${COL[p.k]}"/></g>`).join('');
                return `<svg class="jtg-board" viewBox="0 0 ${BW} ${BH}" role="application" aria-label="${esc(i18n('Le plateau du tangram'))}">${V ? '<line class="jtg-sep" x1="0" y1="6.8" x2="8" y2="6.8"/>' : '<line class="jtg-sep" x1="6.9" y1="0" x2="6.9" y2="8.5"/>'}${silHtml}${pieces}</svg>`;
            }
            function draw() {
                const done = over(), w = g.winners || [];
                api.sub(`${sil.icon} ${i18n(sil.name)} · ${i18n(LV[c.level])}`);
                const msg = done ? `🏆 ${N > 1 ? (w.length === 1 ? i18n('{name} gagne !', {name: nm(w[0])}) : i18n('Égalité !')) : i18n('Silhouette reproduite en {t} !', {t: Pl.fmt(g.boards[0].ms)})}`
                    : shl.paused ? `⏸ ${i18n('En pause')}` : N > 1 ? i18n('À {name} de jouer.', {name: nm(g.turn)}) : i18n('Reproduis la silhouette avec les 7 pièces.');
                host.innerHTML = `${shl.bar(c.players.map((pl, i) => ({name: nm(i), color: pl.color, ai: pl.ai, on: !done && i === g.turn, score: pl.ai ? Pl.fmt(g.ai[i] * 1000) : g.boards[i].done ? Pl.fmt(g.boards[i].ms) : null})))}
                  <div class="goose-game-layout jmo jtg ${V ? 'is-v' : ''}"><div class="goose-board-wrap jp-wrap">${shl.pauseHtml()}<div class="${shl.paused ? 'jp-hide' : ''}">${svg()}
                    ${done ? '' : `<div class="jtg-tools" role="toolbar" aria-label="${esc(i18n('La pièce choisie'))}"><button type="button" class="button small secondary" data-jtg="l" ${sel < 0 ? 'disabled' : ''} title="${esc(i18n('Tourner à gauche (Maj+R)'))}">⟲</button><button type="button" class="button small secondary" data-jtg="r" ${sel < 0 ? 'disabled' : ''} title="${esc(i18n('Tourner à droite (R)'))}">⟳</button><button type="button" class="button small secondary" data-jtg="f" ${sel < 0 ? 'disabled' : ''} title="${esc(i18n('Retourner (F)'))}">⇋</button><button type="button" class="button small secondary" data-jtg="reset">${esc(i18n('Tout ranger'))}</button></div>`}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${esc(msg)}</p>
                      ${flash ? `<p class="muted jf-small" role="status">${esc(flash)}</p>` : ''}
                      ${done ? '' : `<p class="jf-small">⏱ <span data-jtg-t>${Pl.fmt(myMs())}</span>${g.ai.some(x => x != null) ? ` · 🤖 ${esc(i18n('À battre : {t}', {t: Pl.fmt(Math.min(...g.ai.filter(x => x != null)) * 1000)}))}` : ''}</p>`}
                      ${Pl.records.html('tangram', sil.k, sil.name)}
                      <p class="muted jf-small">${esc(i18n('Glisse les pièces ; touche une pièce puis ⟲ ⟳ ⇋. Clavier : Tab, flèches, R, F. ⌘Z défait, H un conseil, Échap pause.'))}</p></aside></div>`;
                shl.bind(); bind();
            }
            const svgPt = (el, e) => { const m = el.getScreenCTM(); if (!m) return [0, 0]; const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return [p.x, p.y]; };
            function bind() {
                const sig = {signal: api.signal}, board = host.querySelector('.jtg-board'); if (!board || over()) return;
                host.querySelector('.jtg-tools')?.addEventListener('click', e => { const b = e.target.closest('[data-jtg]'); if (!b) return; const a = b.dataset.jtg;
                    if (a === 'l') rotate(-1); else if (a === 'r') rotate(1); else if (a === 'f') flip(); else if (a === 'reset') { snapshot(); g.pcs = tray(); sel = -1; api.save(); draw(); } }, sig);
                board.addEventListener('pointerdown', e => {
                    if (e.button || shl.paused) return; const gEl = e.target.closest('[data-pc]'); if (!gEl) { if (sel >= 0) { sel = -1; draw(); } return; }
                    const i = Number(gEl.dataset.pc), [x, y] = svgPt(board, e); drag = {i, x, y, px: g.pcs[i].x, py: g.pcs[i].y, moved: false, before: JSON.stringify(g.pcs)};
                    board.setPointerCapture?.(e.pointerId); e.preventDefault();
                    if (sel !== i) { sel = i; board.querySelectorAll('.jtg-pc').forEach(el => el.classList.toggle('is-sel', Number(el.dataset.pc) === i)); host.querySelectorAll('[data-jtg="l"],[data-jtg="r"],[data-jtg="f"]').forEach(b => { b.disabled = false; }); }
                    // la pièce prise passe au-dessus des autres
                    board.appendChild(gEl);
                }, sig);
                board.addEventListener('pointermove', e => {
                    if (!drag) return; const [x, y] = svgPt(board, e), p = g.pcs[drag.i];
                    if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 0.08) return; drag.moved = true;
                    p.x = drag.px + x - drag.x; p.y = drag.py + y - drag.y;
                    board.querySelector(`[data-pc="${drag.i}"] polygon`)?.setAttribute('points', pts(T.tanPoly(p)));
                }, sig);
                const end = () => { if (!drag) return; const d = drag; drag = null; if (!d.moved) return; g.hist = [...g.hist, d.before].slice(-120); snap(d.i); after(); };
                board.addEventListener('pointerup', end, sig); board.addEventListener('pointercancel', end, sig);
                board.addEventListener('dblclick', e => { const gEl = e.target.closest('[data-pc]'); if (!gEl) return; sel = Number(gEl.dataset.pc); rotate(1); }, sig);
                board.addEventListener('focusin', e => { const gEl = e.target.closest('[data-pc]'); if (!gEl) return; const i = Number(gEl.dataset.pc); if (sel === i) return; sel = i; board.querySelectorAll('.jtg-pc').forEach(el => el.classList.toggle('is-sel', Number(el.dataset.pc) === i)); host.querySelectorAll('[data-jtg="l"],[data-jtg="r"],[data-jtg="f"]').forEach(b => { b.disabled = false; }); }, sig);
                if (sel >= 0) { const el = board.querySelector(`[data-pc="${sel}"]`); if (el && document.activeElement?.closest?.('.jtg-board') == null && host.contains(document.activeElement)) el.focus({preventScroll: true}); }
            }
            const tick = setInterval(() => { if (!host.isConnected) return clearInterval(tick); const el = host.querySelector('[data-jtg-t]'); if (el) el.textContent = Pl.fmt(myMs()); }, 500);
            api.onCleanup(() => { clearInterval(tick); if (!over() && !shl.paused && !bd().done) { bd().ms += Date.now() - t0; t0 = Date.now(); } shl.settle(); shl.stop(); api.save(); });
            draw();
        },
    });
})();
