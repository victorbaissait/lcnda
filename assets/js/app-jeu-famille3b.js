/* LCNDA — 🎲 Jeux de la famille (3), 2/2 : ✍️ Memory des signatures, 👶 Le prénom de quelle époque ?
 * (cadre app-jeu-famille.js ; barre commune app-jeu-plateau.js ; logique app-jeu-famille3-moteur.js ; aides : LCNDA_FAMILLE3_UI, LCNDA_FAMILLE2_UI).
 * ✍️ Les signatures sont celles repérées sur les documents (visionneuse → « ＋ Identifier une signature ») : la même lecture que le trésor
 *    « ✍️ Le mur des signatures » (tresor_signatures, heritage-tresors-creer.js), seulement pour les personnes jouables ; trop peu de signatures :
 *    un message clair et une démonstration avec des signatures dessinées (SVG) pour les noms inventés.
 * 👶 Le prénom est pris dans l'arbre ; on devine la décennie de naissance (points selon l'écart avec la naissance la plus proche d'un porteur).
 * Jamais un vivant, une fiche confidentielle ni une fiche « respect ».
 */
(() => {
    'use strict';
    const J = () => window.LCNDA_JEUX_FAMILLE, P = () => window.LCNDA_JEUX_PLATEAU, F = () => window.LCNDA_FAMILLE3, U = () => window.LCNDA_FAMILLE2_UI, V = () => window.LCNDA_FAMILLE3_UI, L = () => window.LCNDA_JEUX_LOGIQUE;
    if (!J() || !P() || !F() || !U() || !V()) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : s);

    /* ═════════ ✍️ Memory des signatures ═════════ */
    const IMGS = new Map();
    const loadImg = src => { if (!IMGS.has(src)) IMGS.set(src, new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; })); return IMGS.get(src); };
    /** la signature découpée dans le document (comme le mur des signatures) */
    async function paintSig(cv, s) {
        const img = await loadImg(`media/${encodeURIComponent(s.filename)}`); if (!img || !cv.isConnected) return;
        const sx = s.x / 100 * img.naturalWidth, sy = s.y / 100 * img.naturalHeight, sw = Math.max(1, s.w / 100 * img.naturalWidth), sh = Math.max(1, s.h / 100 * img.naturalHeight);
        cv.height = 90; cv.width = Math.round(Math.max(1, Math.min(4, sw / sh)) * 90); cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cv.width, cv.height);
    }
    const SIG_RULES = () => `<p>${i18n('Les cartes sont retournées : <b>retrouve les paires</b>. Une paire = une signature et le nom de celui ou celle qui l’a tracée (ou, au choix, deux signatures de la même personne).')}</p>
        <ul><li>${i18n('Retourne deux cartes. Une paire trouvée reste visible et tu rejoues ; sinon les cartes se retournent et c’est au suivant.')}</li>
        <li>${i18n('Les signatures viennent des actes : dans la visionneuse des médias, « ＋ Identifier une signature ».')}</li>
        <li>${i18n('L’ordinateur se souvient plus ou moins bien des cartes déjà vues, selon son niveau.')}</li></ul>
        <p>${i18n('Échap pause.')}</p>`;
    const KINDS = [['nom', '✍️ Signature ↔ nom'], ['deux', '✍️ ↔ ✍️ Deux signatures']];
    J().register({
        key: 'memsignatures', short: 'Signatures', icon: '✍️', label: '✍️ Memory des signatures', title: 'Memory des signatures', eyebrow: 'MEMORY DES SIGNATURES', unit: 'ancêtre', minPeople: 3,
        desc: 'Retrouve les paires : une signature relevée sur un acte et le nom de l’ancêtre qui l’a tracée, ou deux signatures de la même personne.',
        rulesHint: 'Retourne deux cartes à la fois. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les plumes de la famille', fieldsTitle: 'Les paires',
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({kind: 'nom', pairs: 8, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...U().cleanPlayers(c), kind: c.kind === 'deux' ? 'deux' : 'nom', pairs: [6, 8, 12].includes(Number(c.pairs)) ? Number(c.pairs) : 8}),
        fieldsHtml: (c, h) => `<div class="jf-row"><span class="jf-lab">${h.esc(i18n('Les paires'))}</span>${h.seg('kind', KINDS.map(([k, l]) => [k, h.esc(i18n(l))]), c.kind)}</div>
            <div class="jf-row"><span class="jf-lab">${h.esc(i18n('Nombre de paires'))}</span>${h.seg('pairs', [[6, '6'], [8, '8'], [12, '12']], c.pairs)}</div>
            <p class="muted jf-small">${h.esc(i18n('Les signatures repérées sur les documents (visionneuse → « ＋ Identifier une signature »), comme sur le mur des signatures.'))}</p>`,
        onSeg: (k, v, c) => { if (k === 'kind') c.kind = v; if (k === 'pairs') c.pairs = Number(v); },
        onChange: U().onLevel, playerFields: U().levelField,
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const ok = new Map(people.map(p => [p.id, p]));
            let raw = [];
            try { const r = await window.LCNDA_APP.api('tresor_signatures'); raw = Array.isArray(r?.signatures) ? r.signatures : []; } catch (_) {}
            let sigs = raw.filter(s => ok.has(Number(s.person_id)) && s.filename && s.w > 0 && s.h > 0).map((s, k) => ({sid: `m${s.media_id}-${k}`, pid: Number(s.person_id), filename: String(s.filename), x: +s.x, y: +s.y, w: +s.w, h: +s.h, year: s.year || null}));
            let pool = people, demo = false, few = 0, deck = F().sig.deck(sigs, c.kind, c.pairs, c.seed);
            if (deck.pairs < 3) { few = sigs.length; const D = F().sig.demo(Math.max(12, c.pairs), c.seed); pool = D.persons; sigs = D.sigs; demo = true; deck = F().sig.deck(sigs, c.kind, c.pairs, c.seed); }
            const used = new Set(deck.cards.map(x => x.sid).filter(Boolean)), byId = new Map(pool.map(p => [p.id, p])), ppl = {};
            deck.cards.forEach(x => { ppl[x.pid] = U().SNAP(byId.get(x.pid)); });
            return {cards: deck.cards, pairs: deck.pairs, sigs: sigs.filter(s => used.has(s.sid)), ppl, demo, few, turn: 0, open: [], moves: 0, mem: {}, scores: c.players.map(() => 0), ms: 0, finished: false, status: i18n('{a} / {b} paires', {a: 0, b: deck.pairs})};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), S = F().sig, solo = c.players.length === 1, bySid = new Map(g.sigs.map(s => [s.sid, s]));
            let busy = false, token = 0; const lastMsg = {v: ''};
            g.open = g.open.length > 1 ? [] : g.open;
            const found = () => g.cards.filter(x => x.found >= 0).length / 2, over = () => !!g.finished;
            const sh = Pl.shell(host, g, api, {game: 'memsignatures', title: 'Memory des signatures', rulesHtml: SIG_RULES, canUndo: () => false, hints: () => null, onPause: () => { api.save(); draw(); }});
            const level = () => c.players[g.turn]?.ai || '';
            const face = x => {
                const p = g.ppl[x.pid] || {};
                if (x.sid) { const s = bySid.get(x.sid) || {}; return s.svg ? `<span class="jsg-sig">${s.svg}</span>` : `<canvas class="jsg-sig" data-jsg-sid="${esc(x.sid)}" width="180" height="90" aria-hidden="true"></canvas>`; }
                return `<b class="jsg-name">${esc(p.name || '')}</b><small>${esc(U().life(p))}</small>`;
            };
            function end() {
                sh.settle(); g.finished = true; const best = Math.max(...g.scores), w = g.scores.map((s, i) => (s === best ? i : -1)).filter(i => i >= 0);
                g.status = solo ? i18n('Toutes les paires !') : w.length > 1 ? i18n('Égalité') : i18n('{name} a gagné', {name: U().nameOf(c, w[0])});
                const me = c.players.findIndex(p => !p.ai);
                if (solo) { if (Pl.records.add('memsignatures', `${c.kind}-${g.pairs}`, null, {v: g.moves, low: true, label: i18n('{n} coups', {n: g.moves})}, {g}).newBest) lastMsg.v = i18n('🏆 Nouveau record !'); }
                else if (me >= 0) Pl.records.add('memsignatures', `${c.kind}-${g.pairs}-vs`, w.includes(me) ? (w.length > 1 ? 'd' : 'w') : 'l', null, {g});
                api.sidebar();
            }
            function flip(i) {
                if (busy || over() || sh.paused) return; const x = g.cards[i]; if (!x || x.found >= 0 || g.open.includes(i)) return;
                g.open.push(i);
                // l'ordinateur voit aussi les cartes retournées par les autres
                c.players.forEach((p, k) => { if (p.ai) { g.mem[k] = g.mem[k] || {}; S.remember(g.mem[k], x, p.ai, L().rng(`${c.seed}:m${g.moves}:${i}:${k}`)); } });
                draw();
                if (g.open.length < 2) { ai(); return; }
                g.moves++; const [a, b] = g.open.map(k => g.cards[k]);
                if (S.match(a, b)) {
                    a.found = b.found = g.turn; g.scores[g.turn]++; g.open = [];
                    Object.values(g.mem).forEach(m => { delete m[a.i]; delete m[b.i]; });
                    g.status = i18n('{a} / {b} paires', {a: found(), b: g.pairs});
                    if (found() >= g.pairs) end();
                    api.save(); api.sidebar(); draw(); ai(); return;
                }
                busy = true; api.save(); const my = ++token;
                setTimeout(() => { busy = false; if (my !== token) return; g.open = []; if (!solo) g.turn = (g.turn + 1) % c.players.length; api.save(); if (host.isConnected) { draw(); ai(); } }, Pl.calm() ? 1400 : 1100);
            }
            function ai() {
                if (over() || sh.paused || busy || !level()) return;
                const my = ++token, R = L().rng(`${c.seed}:ia${g.moves}:${g.open.length}`);
                U().later(() => { if (my !== token || !host.isConnected || sh.paused || busy) return; flip(S.aiNext(g.cards, g.open, g.mem[g.turn] || {}, R)); }, 800);
            }
            function draw() {
                const cols = Math.min(6, Math.ceil(Math.sqrt(g.cards.length * 1.3))), mine = !level();
                api.sub(`${i18n('{a} / {b} paires', {a: found(), b: g.pairs})} · ${i18n('{n} coups', {n: g.moves})}`);
                const pl = c.players.map((p, i) => ({name: U().nameOf(c, i), color: p.color, ai: p.ai, on: !over() && g.turn === i, score: g.scores[i]}));
                let status;
                if (over()) status = `🏆 ${esc(g.status)}`;
                else if (sh.paused) status = `⏸ ${esc(i18n('En pause'))}`;
                else if (!solo && !mine) status = esc(i18n('À {name} de jouer (l’ordinateur réfléchit…)', {name: U().nameOf(c, g.turn)}));
                else status = esc(g.open.length === 1 ? i18n('Retourne une deuxième carte.') : !solo ? i18n('À {name} de jouer', {name: U().nameOf(c, g.turn)}) : i18n('Retourne deux cartes.'));
                const note = g.demo ? `<p class="jf2-demo jf-small" data-jsg-few>${esc(i18n('✍️ Trop peu de signatures repérées sur les documents ({n}) pour ce jeu : ouvre un acte dans la visionneuse des médias, puis « ＋ Identifier une signature ». En attendant, une démonstration avec des signatures dessinées et des noms inventés (MAZAUD, LACOMBE, DURAND, VALOMBRE).', {n: g.few || 0}))}</p>` : '';
                host.innerHTML = `${sh.bar(pl)}${note}
                  <div class="goose-game-layout jf3"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jsg-grid ${sh.paused ? 'jp-hide' : ''}" style="--cols:${cols}" role="grid" aria-label="${esc(i18n('Les cartes'))}">${g.cards.map(x => { const up = x.found >= 0 || g.open.includes(x.i);
                        return `<button type="button" class="jsg-card ${up ? 'is-up' : ''} ${x.found >= 0 ? 'is-found' : ''}" data-jsg="${x.i}" ${x.found >= 0 ? `style="--pc:${esc(c.players[x.found]?.color || '#000')}"` : ''} aria-label="${up ? esc(x.sid ? i18n('Signature') : g.ppl[x.pid]?.name || '') : esc(i18n('Carte retournée'))}" ${x.found >= 0 || over() || !mine || sh.paused ? 'disabled' : ''}>${up ? face(x) : '<span class="jsg-back" aria-hidden="true">✒️</span>'}</button>`; }).join('')}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg.v && over() ? `<p class="jp-newrec">${esc(lastMsg.v)}</p>` : ''}
                      ${over() ? `<ul class="jf2-done">${[...new Set(g.cards.map(x => x.pid))].map(pid => `<li>${U().pcard(api, g.ppl[pid], {size: 32, sub: U().life(g.ppl[pid])})}</li>`).join('')}</ul>` : ''}
                      ${Pl.records.html('memsignatures', solo ? `${c.kind}-${g.pairs}` : `${c.kind}-${g.pairs}-vs`, i18n('{a} / {b} paires', {a: g.pairs, b: g.pairs}))}
                      <p class="muted jf-small">${esc(i18n('Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelectorAll('[data-jsg]').forEach(b => b.addEventListener('click', () => flip(Number(b.dataset.jsg)), sig));
                host.querySelectorAll('canvas[data-jsg-sid]').forEach(cv => { const s = bySid.get(cv.dataset.jsgSid); if (s) paintSig(cv, s); });
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw(); ai();
        },
    });

    /* ═════════ 👶 Le prénom de quelle époque ? ═════════ */
    const EPO_RULES = () => `<p>${i18n('Un prénom porté dans l’arbre : <b>dans quelle décennie est né celui ou celle qui le portait ?</b> Règle le curseur, puis « Valider ».')}</p>
        <ul><li>${i18n('Pile la bonne décennie : 10 points ; 10 ans d’écart : 7 ; 20 ans : 4 ; 30 ans : 2 ; 40 ans : 1. Si plusieurs ancêtres portent ce prénom, c’est la naissance la plus proche qui compte.')}</li>
        <li>${i18n('À plusieurs (ou contre l’ordinateur), chacun son prénom à tour de rôle.')}</li>
        <li>${i18n('💡 donne le siècle d’un des porteurs.')}</li></ul>
        <p>${i18n('↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.')}</p>`;
    J().register({
        key: 'prenomepoque', short: 'Quelle époque ?', icon: '👶', label: '👶 Le prénom de quelle époque ?', title: 'Le prénom de quelle époque ?', eyebrow: 'LE PRÉNOM DE QUELLE ÉPOQUE ?', unit: 'ancêtre', minPeople: 4,
        desc: 'Marcel, Jeanne, Kevin ou Léonard ? Un prénom de l’arbre : devine la décennie de naissance de ceux qui l’ont porté. Plus tu es près, plus tu marques.',
        rulesHint: 'Règle le curseur sur la bonne décennie. Les règles complètes sont dans le « ? » de la partie.',
        namePh: 'Ex : Les prénoms de mamie', fieldsTitle: 'Les questions',
        scope: true, players: {min: 1, max: 4, def: 1},
        playerExtra: i => ({ai: i === 0 ? '' : 'moyen'}),
        defaults: () => ({n: 10, hints: 3, scope: {kind: 'all', gen: 3}}),
        clean: c => ({...U().cleanPlayers(c), n: V().cleanN(c.n), hints: U().cleanHints(c.hints)}),
        usable: people => F().epoque.names(people).length,
        fieldsHtml: (c, h) => `${V().nHtml(c, h)}${U().hintsHtml(c, h)}`,
        onSeg: (k, v, c) => { if (k === 'n') c.n = Number(v); if (k === 'hints') c.hints = Number(v); },
        onChange: U().onLevel, playerFields: U().levelField,
        async start(c, {people}) {
            if (c.players.every(p => p.ai)) return {error: i18n('Il faut au moins une personne pour jouer.')};
            const want = c.n * c.players.length;
            let pool = people, demo = false, qs = F().epoque.questions(pool, want, c.seed);
            if (qs.length < Math.min(want, 5)) { pool = F().demo().persons; demo = true; qs = F().epoque.questions(pool, want, c.seed); }
            const E = F().epoque, range = E.range(pool);
            // les porteurs de chaque prénom (montrés après la réponse)
            const bearers = {}; qs.forEach(q => { bearers[q.k] = pool.filter(p => p.by && F().fold(E.first(p)) === q.k).sort((a, b) => a.by - b.by).slice(0, 8).map(p => ({name: p.name, by: p.by})); });
            return {qs, bearers, range, demo, i: 0, pick: null, guess: Math.round((range[0] + range[1]) / 20) * 10, shownHint: false, hist: [], hintsLeft: c.hints, scores: c.players.map(() => 0), ms: 0, finished: false, status: i18n('Partie en cours')};
        },
        mount(host, g, api) {
            const {esc} = api, c = g.cfg, Pl = P(), E = F().epoque, solo = c.players.length === 1, [lo, hi] = g.range;
            let token = 0; const lastMsg = {v: ''};
            const over = () => !!g.finished, q = () => g.qs[g.i], who = () => V().turnOf(g, c);
            const sh = Pl.shell(host, g, api, {game: 'prenomepoque', title: 'Le prénom de quelle époque ?', rulesHtml: EPO_RULES, canUndo: () => g.hist.length > 0, hints: () => (c.hints ? g.hintsLeft : null), onUndo: undo, onHint: hint, onPause: () => { api.save(); draw(); }});
            const decLabel = d => i18n('Les années {d}', {d});
            function answer(dec) {
                if (g.pick || over() || sh.paused) return;
                if (!c.players[who()]?.ai) { g.hist.push(V().snap(g)); if (g.hist.length > 40) g.hist.shift(); }
                const pts = E.points(q(), dec); g.pick = {v: dec, pts, gap: E.gap(q(), dec), p: who()}; g.scores[who()] += pts;
                if (g.i >= g.qs.length - 1) V().scoreEnd(g, c, api, 'prenomepoque', `n${c.n}`, lastMsg);
                api.save(); draw();
            }
            function next() { if (!g.pick || over()) return; g.i++; g.pick = null; g.shownHint = false; g.guess = Math.round((lo + hi) / 20) * 10; api.save(); draw(); }
            function undo() { if (!g.hist.length) return; token++; Object.assign(g, JSON.parse(g.hist.pop())); g.finished = !!g.finished; lastMsg.v = ''; api.save(); api.sidebar(); draw(); }
            function hint() { if (g.pick || over() || g.shownHint || !(g.hintsLeft > 0) || c.players[who()]?.ai) return; g.hist.push(V().snap(g)); g.hintsLeft--; g.shownHint = true; api.save(); draw(); }
            const setGuess = v => { g.guess = Math.max(lo, Math.min(hi, Math.round(v / 10) * 10)); const o = host.querySelector('[data-jep-val]'); if (o) o.textContent = decLabel(g.guess); const r = host.querySelector('[data-jep-range]'); if (r && Number(r.value) !== g.guess) r.value = g.guess; };
            function draw() {
                const cur = q(), turn = who(), mine = !c.players[turn]?.ai, k = g.pick, dis = k || over() || !mine || sh.paused ? 'disabled' : '';
                api.sub(i18n('Question {n} sur {total}', {n: g.i + 1, total: g.qs.length}));
                let status;
                if (over()) status = `🏆 ${esc(g.status)}`;
                else if (sh.paused) status = `⏸ ${esc(i18n('En pause'))}`;
                else if (k) status = k.pts >= 7 ? `✓ ${esc(i18n('Bravo : {n} points !', {n: k.pts}))}` : k.pts ? `≈ ${esc(i18n('{n} points', {n: k.pts}))}` : `✗ ${esc(i18n('Raté…'))}`;
                else status = esc(V().statusTurn(c, turn, solo, i18n('Dans quelle décennie ?')));
                const sex = cur.g === 'f' ? '👧' : cur.g === 'm' ? '👦' : '👶', mid = E.middle(cur);
                host.innerHTML = `${sh.bar(V().players(g, c, over()))}${U().demoHtml(api, g)}
                  <div class="goose-game-layout jf3"><div class="goose-board-wrap jp-wrap">${sh.pauseHtml()}
                    <div class="jf3-q ${sh.paused ? 'jp-hide' : ''}"><div class="jep-name"><span aria-hidden="true">${sex}</span><strong data-jep-name>${esc(cur.label)}</strong></div>
                      ${g.shownHint && !k ? `<p class="jf3-hint" data-jep-hint>💡 ${esc(i18n('Né(e) au {v}ᵉ siècle', {v: Math.floor((mid - 1) / 100) + 1}))}</p>` : ''}
                      <div class="jep-pick"><output class="jf-big" data-jep-val>${esc(decLabel(k ? k.v : g.guess))}</output>
                        <div class="jep-row"><button type="button" class="icon-button" data-jep-step="-10" aria-label="${esc(i18n('10 ans plus tôt'))}" ${dis}>◀</button>
                        <input type="range" min="${lo}" max="${hi}" step="10" value="${k ? k.v : g.guess}" data-jep-range aria-label="${esc(i18n('La décennie'))}" ${dis}>
                        <button type="button" class="icon-button" data-jep-step="10" aria-label="${esc(i18n('10 ans plus tard'))}" ${dis}>▶</button></div>
                        <div class="jep-ends jf-small"><span>${lo}</span><span>${hi}</span></div>
                        ${!k && !over() ? `<button type="button" class="button" data-jep-ok ${dis}>✓ ${esc(i18n('Valider'))}</button>` : ''}</div>
                      ${k ? `<div class="jf3-why" data-jf3-why><p><b>${esc(i18n('La réponse : {d}', {d: decLabel(mid)}))}</b>${k.gap ? ` · ${esc(i18n('{n} ans d’écart', {n: k.gap * 10}))}` : ''}</p>
                        <ul class="jf2-done">${(g.bearers[cur.k] || []).map(p => `<li>${esc(`${p.name} (${p.by})`)}</li>`).join('')}</ul></div>` : ''}</div></div>
                    <aside class="goose-panel jp-panel"><p class="goose-status jf-big" role="status">${status}</p>
                      ${lastMsg.v && over() ? `<p class="jp-newrec">${esc(lastMsg.v)}</p>` : ''}
                      ${k && !over() ? `<p><button type="button" class="button" data-jep-next>${esc(i18n('Suivant ▶'))}</button></p>` : ''}
                      ${over() ? `<p class="muted jf-small">${esc(i18n('« ↻ Rejouer » en haut pour une nouvelle série.'))}</p>` : ''}
                      ${Pl.records.html('prenomepoque', `n${c.n}`, i18n('{n} questions', {n: c.n}))}
                      <p class="muted jf-small">${esc(i18n('↶ (⌘Z) défait, 💡 (H) un conseil, Échap pause.'))}</p></aside></div>`;
                sh.bind();
                const sig = {signal: api.signal};
                host.querySelector('[data-jep-range]')?.addEventListener('input', e => setGuess(Number(e.target.value)), sig);
                host.querySelectorAll('[data-jep-step]').forEach(b => b.addEventListener('click', () => setGuess(g.guess + Number(b.dataset.jepStep)), sig));
                host.querySelector('[data-jep-ok]')?.addEventListener('click', () => answer(g.guess), sig);
                host.querySelector('[data-jep-next]')?.addEventListener('click', next, sig);
                if (!k && !over() && !sh.paused && !mine) { const my = ++token, R = L().rng(c.seed + ':ia' + g.i); U().later(() => { if (my === token && host.isConnected && !sh.paused) answer(Math.max(lo, Math.min(hi, E.aiGuess(cur, c.players[turn].ai, R)))); }, 1200); }
                else if (k && !over() && c.players[k.p]?.ai) { const my = ++token; U().later(() => { if (my === token && host.isConnected && !sh.paused && g.pick) next(); }, 2200); }
            }
            api.onCleanup(() => { token++; sh.settle(); sh.stop(); api.save(); });
            draw();
        },
    });
})();
