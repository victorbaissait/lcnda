/**
 * ✨ Trésors — lot 21 quater (3/4) : 🎲 Jouer ensemble et ✍️ Écrire (aides communes : ext.L21, ext.L21t, ext.L21q).
 *  Jouer ensemble : « Qui a dit ça ? » (les phrases de la famille, gardées sur cet ordinateur), dessine et devine, le jeu de Kim des
 *  objets d'autrefois, les cartes à comparer (on compare l'âge, l'année de naissance, les enfants, les kilomètres…), « Qui suis-je ? »
 *  sur le front, le concours photo de la cousinade (votes sur cet ordinateur), le trombinoscope par génération.
 *  Écrire : les haïkus des ancêtres (syllabes comptées à peu près), la lettre au futur bébé, « Mon premier arbre » pour les tout-petits
 *  (prénoms tapés, rien n'est gardé), la recette humoristique de la famille, les cartes de remerciement, le programme télé rigolo, les
 *  graines de la famille (sachets à plier), le feuilleton de la semaine (un épisode par semaine, tiré des fiches).
 *  Ce qui parle des vivants d'aujourd'hui (les phrases, les votes, la lettre au bébé) ne s'ouvre pas en mode consultation, et le serveur
 *  cache ces sortes-là (TRESOR_KIOSK_HIDDEN : quote, photovote, babyletter).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, L = () => ext.L21t, Q = () => ext.L21q;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const N = s => s;
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const C = ext.L21qc = {};
    const players = tr => tr.people.filter(p => H().play(p));
    const dt = iso => (iso ? ext.tresors.T.dateFr(iso) : '');

    /* ═════════ 💬 20. « Qui a dit ça ? » ═════════ */
    C.quoteQuiz = (quotes, R = Math.random) => { const authors = [...new Set(quotes.map(q => q.author))]; if (authors.length < 2) return [];
        return Q().shuffle(quotes, R).slice(0, 10).map(q => ({q, opts: Q().shuffle([q.author, ...Q().shuffle(authors.filter(a => a !== q.author), R).slice(0, 3)], R)})); };
    F.push({key: 'qui-a-dit', group: 'jouer', icon: '💬', title: '« Qui a dit ça ? »', desc: 'Les phrases cultes de la famille (« On ne laisse personne dehors », « Mange, tu grandiras ! ») : on les garde ici, puis on joue à deviner qui les a dites.', render: (host, T) => L().kept(host, T, {
        kind: 'quote', hidden: true, icon: '💬', add: i18n('＋ Garder cette phrase'),
        intro: `<p class="h-l21-note">${esc(i18n('Les phrases de la famille, gardées sur cet ordinateur. Elles ne sont pas montrées en mode consultation.'))}</p><div data-quiz></div>`,
        fields: [{n: 'text', l: i18n('La phrase'), t: 'area', req: true, max: 300, ph: i18n('« On ne laisse personne dehors. »')}, {n: 'author', l: i18n('Qui l’a dite'), req: true, max: 60, ph: i18n('Mamie Jeanne')}, {n: 'when', l: i18n('Quand, où'), max: 80, ph: i18n('Au repas de Noël')}],
        title: d => `${d.author} — ${d.text}`, body: 'text', empty: i18n('Aucune phrase gardée pour l’instant.'),
        item: x => `« ${esc(x.data?.text)} » — <b>${esc(x.data?.author)}</b>${x.data?.when ? ` · <small>${esc(x.data.when)}</small>` : ''}`,
        print: items => H().print(i18n('Les phrases de la famille'), L().textPages(i18n('Les phrases de la famille'), items.map(x => `« ${x.data?.text} » — ${x.data?.author}${x.data?.when ? ` (${x.data.when})` : ''}`), {size: 5.4})),
        after: (host2, items) => { const box = host2.querySelector('[data-quiz]'); if (!box) return; const quotes = items.map(x => ({text: x.data?.text, author: x.data?.author})).filter(q => q.text && q.author);
            let qs = C.quoteQuiz(quotes), k = 0, score = 0;
            const draw = fb => { const q = qs[k]; box.innerHTML = !qs.length ? `<p class="h-l21-note">${esc(i18n('Le jeu commence quand il y a des phrases d’au moins deux personnes.'))}</p>`
                : !q ? `<div class="h-l21t-play" data-quiz-end><p class="h-l21t-q">${esc(i18n('Fini ! {s} bonnes réponses sur {n}.', {s: String(score), n: String(qs.length)}))}</p><button type="button" class="button" data-quiz-new>${esc(i18n('🔄 Une autre partie'))}</button></div>`
                : `<div class="h-l21t-play" data-quiz-play><div class="h-l21t-score"><span>${esc(i18n('Question {k} sur {n}', {k: String(k + 1), n: String(qs.length)}))}</span><span>${esc(i18n('Score : {s}', {s: String(score)}))}</span></div><p class="h-l21t-q">« ${esc(q.q.text)} »</p><p>${esc(i18n('Qui a dit ça ?'))}</p>
                    <div class="h-l21t-btns">${q.opts.map(a => `<button type="button" class="button secondary" data-quiz-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>${fb || ''}</div>`; };
            box.onclick = e => { if (e.target.closest('[data-quiz-new]')) { qs = C.quoteQuiz(quotes); k = 0; score = 0; draw(); return; } const a = e.target.closest('[data-quiz-a]'); if (!a || !qs[k]) return; const good = a.dataset.quizA === qs[k].q.author; if (good) score++; const right = qs[k].q.author; k++;
                draw(`<p class="${good ? 'h-l21t-ok' : 'h-l21t-ko'}" data-quiz-fb>${esc(good ? i18n('Bien vu !') : i18n('Raté… c’était {name}.', {name: right}))}</p>`); };
            draw(); }})});

    /* ═════════ ✏️ 21. Dessine et devine ═════════ */
    const DRAW_WORDS = [N('la moisson'), N('le lavoir'), N('la vache'), N('le train à vapeur'), N('la bicyclette'), N('le puits'), N('la cheminée'), N('le marché'), N('la noce'), N('le bal du village'), N('les sabots'), N('la charrette'), N('le moulin'), N('la machine à coudre'), N('la lampe à pétrole'), N('le poulailler'), N('la photo de classe'), N('la lettre'), N('le cerf-volant'), N('la pêche à la ligne')];
    C.drawWords = (T, tr) => { const pp = players(tr), occ = [...new Set(pp.map(p => p.occ).filter(Boolean))].map(o => i18n('un métier : {occ}', {occ: o})), room = (ext.L21tb?.ROOM || []).map(r => i18n(r[1]));
        return [...new Set([...occ, ...room, ...DRAW_WORDS.map(w => i18n(w))])]; };
    async function renderPictionary(host, T) {
        Q().css(); const tr = await T.tree(), words = C.drawWords(T, tr); let word = '', seen = new Set(), sc = [0, 0], team = 0, stop = null;
        host.innerHTML = `<div class="h-l21q-stage" data-pict><p class="h-l21-note">${esc(i18n('Celui qui dessine regarde le mot en cachette, puis dessine sans écrire ni parler : son équipe a une minute pour deviner. Des mots tirés de l’arbre (les métiers) et de la vie d’autrefois.'))}</p>
            <div class="h-l21q-row"><button type="button" class="button" data-pict-word>${esc(i18n('🎴 Un mot (à regarder en cachette)'))}</button><span class="h-l21q-timer" data-pict-timer></span><span class="h-l21t-score" data-pict-score></span></div>
            <p class="h-l21t-q" data-pict-show hidden></p><div class="h-l21q-row"><button type="button" class="button secondary" data-pict-found>${esc(i18n('✓ Trouvé !'))}</button><button type="button" class="button secondary" data-pict-clear>${esc(i18n('🧽 Effacer'))}</button><button type="button" class="button secondary" data-pict-hide>${esc(i18n('🙈 Cacher le mot'))}</button></div>
            <canvas class="h-l21q-canvas" width="800" height="500" data-pict-canvas style="width:100%;margin-top:8px"></canvas></div>`;
        const cv = host.querySelector('[data-pict-canvas]'), x = cv.getContext('2d'), score = () => { host.querySelector('[data-pict-score]').textContent = i18n('Équipe 1 : {a} · Équipe 2 : {b} · À l’équipe {t}', {a: String(sc[0]), b: String(sc[1]), t: String(team + 1)}); };
        const clear = () => { x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height); }; clear(); score();
        let down = false, last = null; const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
        cv.addEventListener('pointerdown', e => { down = true; last = pos(e); cv.setPointerCapture?.(e.pointerId); }); cv.addEventListener('pointerup', () => { down = false; });
        cv.addEventListener('pointermove', e => { if (!down) return; const p = pos(e); x.strokeStyle = '#111'; x.lineWidth = 5; x.lineCap = 'round'; x.beginPath(); x.moveTo(...last); x.lineTo(...p); x.stroke(); last = p; });
        host.addEventListener('click', e => { const sh = host.querySelector('[data-pict-show]');
            if (e.target.closest('[data-pict-word]')) { const left = words.filter(w => !seen.has(w)); if (!left.length) seen = new Set(); word = (left.length ? left : words)[Math.floor(Math.random() * (left.length || words.length))]; seen.add(word); sh.textContent = word; sh.hidden = false; clear(); stop?.(); stop = Q().timer(host.querySelector('[data-pict-timer]'), 60, () => { T.toast(i18n('Temps écoulé ! C’était : {w}', {w: word}), 'success'); team = 1 - team; score(); }); }
            if (e.target.closest('[data-pict-hide]')) sh.hidden = true;
            if (e.target.closest('[data-pict-clear]')) clear();
            if (e.target.closest('[data-pict-found]') && word) { stop?.(); sc[team]++; team = 1 - team; word = ''; sh.hidden = true; score(); } });
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les cartes de mots à découper'), run: () => H().print(i18n('Dessine et devine'), Q().sheet(words.slice(0, 48).map(w => (x0, y0) => `<rect x="${x0}" y="${y0}" width="60" height="30" fill="#fff" stroke="#111" stroke-width="0.4"/><text x="${x0 + 30}" y="${y0 + 8}" text-anchor="middle" font-size="3" fill="#777">${H().x(i18n('Dessine et devine'))}</text>${H().lines(x0 + 30, y0 + 17, H().wrap(w, 24).slice(0, 2), 4.4, 1.2, 'text-anchor="middle" font-weight="700"')}`), 3, 8, 60, 30, {gap: 3}))}});
    }
    F.push({key: 'dessine-devine', group: 'jouer', icon: '✏️', title: 'Dessine et devine', desc: 'Un mot tiré de l’arbre ou de la vie d’autrefois (le lavoir, la moisson, un métier de la famille), une minute pour le dessiner à l’écran ou sur papier : deux équipes, un score.', render: renderPictionary});

    /* ═════════ 👀 22. Le jeu de Kim des objets d'autrefois ═════════ */
    C.KIM = [['🕰️', N('l’horloge')], ['🧺', N('le panier')], ['🪣', N('le seau')], ['🧵', N('la bobine de fil')], ['🔑', N('la clé')], ['📻', N('le poste de radio')], ['☕', N('la tasse')], ['🎩', N('le chapeau')], ['👞', N('la chaussure')], ['🪑', N('la chaise')], ['🕯️', N('la bougie')], ['✂️', N('les ciseaux')],
        ['🧦', N('la chaussette')], ['🍞', N('le pain')], ['🥚', N('l’œuf')], ['🔨', N('le marteau')], ['📖', N('le livre')], ['✉️', N('la lettre')], ['🖋️', N('la plume')], ['🧶', N('la pelote de laine')], ['🥄', N('la cuillère')], ['🫖', N('la théière')], ['🧲', N('l’aimant')], ['🪁', N('le cerf-volant')]];
    async function renderKim(host, T) {
        Q().css(); const objs = await T.api('family_objects').then(r => r.objects || []).catch(() => []), pool = [...C.KIM.map(([e, l]) => ({e, l: i18n(l)})), ...objs.slice(0, 6).map(o => ({e: '🏺', l: o.title}))];
        let shown = [], gone = null, phase = 'set', stop = null;
        const tile = (o, attrs = '') => `<button type="button" class="h-l21q-tile" ${attrs}><span class="e" aria-hidden="true">${o.e}</span>${esc(o.l)}</button>`;
        const draw = fb => { const n = Number(host.querySelector('[data-seg="n"] [aria-pressed="true"]')?.dataset.v || 9);
            host.innerHTML = `<div class="h-l21q-stage" data-kim><p class="h-l21-note">${esc(i18n('Regarde bien les objets, puis ils se cachent… et l’un d’eux disparaît ! Lequel ? Les objets de 🏺 l’inventaire de la famille sont mêlés aux objets d’autrefois.'))}</p>
                <div class="h-l21q-row"><span class="pk-lab">${esc(i18n('Objets'))}</span>${H().seg('n', [['6', '6'], ['9', '9'], ['12', '12']], String(n))}<button type="button" class="button" data-kim-go>${esc(i18n('▶ Montrer les objets'))}</button><span class="h-l21q-timer" data-kim-timer></span></div>
                <div class="h-l21q-tiles" data-kim-tiles style="margin-top:10px">${phase === 'look' ? shown.map(o => tile(o, 'tabindex="-1"')).join('') : phase === 'guess' ? Q().shuffle(shown.filter(o => o !== gone)).map(o => tile(o, 'tabindex="-1"')).join('') : ''}</div>
                ${phase === 'guess' ? `<p class="h-l21t-q">${esc(i18n('Quel objet a disparu ?'))}</p><div class="h-l21q-tiles" data-kim-opts>${shown.map((o, i) => tile(o, `data-kim-pick="${i}"`)).join('')}</div>` : ''}${fb || ''}</div>`; };
        host.addEventListener('click', e => { const s = e.target.closest('[data-seg] [data-v]'); if (s) { s.parentElement.querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b === s))); return; }
            if (e.target.closest('[data-kim-go]')) { const n = Number(host.querySelector('[data-seg="n"] [aria-pressed="true"]')?.dataset.v || 9); shown = Q().shuffle(pool).slice(0, n); phase = 'look'; draw(); host.querySelector('[data-seg="n"]').querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(n))));
                stop?.(); stop = Q().timer(host.querySelector('[data-kim-timer]'), n * 2, () => { if (phase !== 'look' || !host.isConnected) return; gone = shown[Math.floor(Math.random() * shown.length)]; phase = 'guess'; draw(); host.querySelector('[data-seg="n"]').querySelectorAll('[data-v]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === String(n)))); }); return; }
            const p = e.target.closest('[data-kim-pick]'); if (p && phase === 'guess') { const good = shown[Number(p.dataset.kimPick)] === gone; phase = 'set'; const g = gone; draw(`<p class="${good ? 'h-l21t-ok' : 'h-l21t-ko'}" data-kim-fb>${esc(good ? i18n('Bravo ! C’était bien {obj}.', {obj: g.l}) : i18n('Raté… c’était {obj}.', {obj: g.l}))}</p>`); } });
        draw();
        C.kimSkip = () => { stop?.(); if (phase === 'look') { gone = shown[0]; phase = 'guess'; draw(); } }; // pour les essais : ne pas attendre le sablier
    }
    F.push({key: 'jeu-kim', group: 'jouer', icon: '👀', title: 'Le jeu de Kim des objets d’autrefois', desc: 'Des objets d’autrefois (et ceux de l’inventaire de la famille) à regarder pendant quelques secondes… puis l’un d’eux disparaît. Lequel ?', render: renderKim});

    /* ═════════ 🃏 23. Les cartes à comparer ═════════ */
    const km = (a, b) => { if (!a || !b || a.lat == null || b.lat == null) return 0; const r = Math.PI / 180, d = Math.sin((b.lat - a.lat) * r / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin((b.lng - a.lng) * r / 2) ** 2; return Math.round(12742 * Math.asin(Math.sqrt(d))); };
    C.STATS = [['ne', N('Né(e) en'), -1], ['age', N('Âge atteint'), 1], ['kids', N('Enfants'), 1], ['km', N('Km entre naissance et décès'), 1], ['lieux', N('Lieux de vie'), 1]];
    C.cards = (T, tr) => players(tr).filter(p => p.by).map(p => { const evs = tr.evBy.get('p' + p.id) || [];
        return {p, ne: p.by, age: p.dy ? p.dy - p.by : 0, kids: new Set(tr.kids.get(p.id) || []).size, km: km(tr.places[p.bplace], tr.places[p.dplace]), lieux: new Set([p.bplace, p.dplace, ...evs.map(e => e.place)].filter(Boolean)).size}; });
    C.compare = (a, b, k) => { const s = C.STATS.find(x => x[0] === k); return a[k] === b[k] ? 0 : (a[k] > b[k] ? 1 : -1) * s[2]; };
    async function renderTrumps(host, T) {
        Q().css(); const tr = await T.tree(), all = C.cards(T, tr);
        if (all.length < 4) { host.innerHTML = T.empty(i18n('Il faut au moins quatre ancêtres avec une année de naissance.'), {icon: '🃏'}); return; }
        let me = [], cpu = [], pair = null, res = '', turn = 0;
        const deal = () => { const d = Q().shuffle(all); me = d.filter((_, i) => i % 2 === 0); cpu = d.filter((_, i) => i % 2 === 1); pair = null; res = ''; turn = 0; };
        const card = (c, hide, pick) => `<div class="h-l21q-card" ${hide ? 'data-trump-cpu' : 'data-trump-me'}>${hide ? `<p class="h-l21q-big">?</p>` : `${T.portraitUrl(c.p) ? `<img src="${esc(T.portraitUrl(c.p))}" alt="">` : ''}<h4>${esc(T.name(c.p))}</h4>
            <ul class="h-l21q-stats">${C.STATS.map(([k, l]) => `<li><button type="button" ${pick ? `data-trump-stat="${k}"` : 'disabled'}><span>${esc(i18n(l))}</span><b>${esc(String(c[k]))}</b></button></li>`).join('')}</ul>`}</div>`;
        const draw = () => { const [a, b] = pair || [me[0], cpu[0]], over = !pair && (!me.length || !cpu.length || turn >= 30);
            host.innerHTML = `<div class="h-l21q-stage" data-trumps><p class="h-l21-note">${esc(i18n('Choisis une caractéristique de ta carte : la plus forte gagne les deux cartes (pour l’année de naissance, c’est la plus ancienne qui gagne).'))}</p>
                <div class="h-l21t-score"><span>${esc(i18n('Tes cartes : {n}', {n: String(me.length)}))}</span><span>${esc(i18n('L’ordinateur : {n}', {n: String(cpu.length)}))}</span></div>
                ${over ? `<p class="h-l21t-q" data-trump-end>${esc(me.length > cpu.length ? i18n('Tu as gagné !') : me.length < cpu.length ? i18n('L’ordinateur a gagné !') : i18n('Égalité !'))}</p><button type="button" class="button" data-trump-new>${esc(i18n('🔄 Une autre partie'))}</button>`
                : `<div class="h-l21t-two">${card(a, false, !pair)}${card(b, !pair, false)}</div>${res}${pair ? `<p><button type="button" class="button" data-trump-next>${esc(i18n('Suivant →'))}</button></p>` : ''}`}</div>`; };
        host.addEventListener('click', e => { if (e.target.closest('[data-trump-new]')) { deal(); draw(); return; }
            if (e.target.closest('[data-trump-next]')) { pair = null; res = ''; draw(); return; }
            const s = e.target.closest('[data-trump-stat]'); if (!s || pair || !me.length || !cpu.length) return; const k = s.dataset.trumpStat, a = me.shift(), b = cpu.shift(), r = C.compare(a, b, k); turn++;
            if (r > 0) me.push(a, b); else if (r < 0) cpu.push(b, a); else { me.push(a); cpu.push(b); }
            pair = [a, b]; res = `<p class="${r > 0 ? 'h-l21t-ok' : r < 0 ? 'h-l21t-ko' : ''}" data-trump-res>${esc(r > 0 ? i18n('Gagné : {a} contre {b}.', {a: String(a[k]), b: String(b[k])}) : r < 0 ? i18n('Perdu : {a} contre {b}.', {a: String(a[k]), b: String(b[k])}) : i18n('Égalité : {a} partout.', {a: String(a[k])}))}</p>`; draw(); });
        deal(); draw();
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les cartes à découper (neuf par page)'), run: () => H().print(i18n('Les cartes à comparer'), Q().sheet(all.map(c => (x, y) => `<rect x="${x}" y="${y}" width="63" height="88" fill="#fff" stroke="#111" stroke-width="0.6"/><rect x="${x}" y="${y}" width="63" height="9" fill="#1f4e9a"/><text x="${x + 31.5}" y="${y + 6.3}" text-anchor="middle" font-size="3.6" font-weight="700" fill="#fff">${H().x(Q().fit(T.name(c.p), 60, 3.6))}</text>${H().face(T, c.p, x + 16.5, y + 11, 30, 34)}
            ${C.STATS.map(([k, l], i) => `<text x="${x + 4}" y="${y + 54 + i * 7}" font-size="3.2">${H().x(i18n(l))}</text><text x="${x + 59}" y="${y + 54 + i * 7}" text-anchor="end" font-size="3.6" font-weight="700">${c[k]}</text><line x1="${x + 3}" y1="${y + 55.6 + i * 7}" x2="${x + 60}" y2="${y + 55.6 + i * 7}" stroke="#ddd" stroke-width="0.2"/>`).join('')}`), 3, 3, 63, 88))}});
    }
    F.push({key: 'cartes-comparer', group: 'jouer', icon: '🃏', title: 'Les cartes à comparer', desc: 'Une carte par ancêtre avec ses chiffres (année de naissance, âge atteint, enfants, kilomètres parcourus, lieux de vie) : choisis le plus fort et gagne la carte de l’adversaire.', render: renderTrumps});

    /* ═════════ 🤔 24. « Qui suis-je ? » sur le front ═════════ */
    C.clues = (T, tr, p) => T.story(tr, p).slice(0, 4).map(s => s.replace(new RegExp(String(p.first || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g'), '…'));
    async function renderWhoAmI(host, T) {
        Q().css(); const tr = await T.tree(), pool = players(tr); if (pool.length < 2) { host.innerHTML = T.empty(i18n('Il faut au moins deux ancêtres dans l’arbre.'), {icon: '🤔'}); return; }
        let deck = Q().shuffle(pool), cur = null, score = 0, stop = null;
        const draw = () => { host.innerHTML = `<div class="h-l21q-stage" data-whoami><p class="h-l21-note">${esc(i18n('Tiens l’écran (ou la tablette) contre ton front : les autres voient le nom et te répondent par oui ou par non. Les indices sont pour eux.'))}</p>
            <div class="h-l21q-row"><button type="button" class="button" data-who-next>${esc(cur ? i18n('⏭ Passer') : i18n('▶ Une carte'))}</button>${cur ? `<button type="button" class="button secondary" data-who-ok>${esc(i18n('✓ Trouvé !'))}</button>` : ''}<span class="h-l21q-timer" data-who-timer></span><b>${esc(i18n('Score : {s}', {s: String(score)}))}</b></div>
            ${cur ? `<p class="h-l21q-big" data-who-name>${esc(T.name(cur))}</p><p style="text-align:center">${esc(T.life(cur))}</p><details><summary>${esc(i18n('Les indices (pour les autres)'))}</summary><ul data-who-clues>${C.clues(T, tr, cur).map(c => `<li>${esc(c)}</li>`).join('')}</ul></details>` : ''}</div>`; };
        host.addEventListener('click', e => { const ok = e.target.closest('[data-who-ok]'), nx = e.target.closest('[data-who-next]'); if (!ok && !nx) return; if (ok) score++;
            if (!deck.length) deck = Q().shuffle(pool); cur = deck.shift(); draw(); stop?.(); stop = Q().timer(host.querySelector('[data-who-timer]'), 90, () => T.toast(i18n('Temps écoulé ! C’était {name}.', {name: T.name(cur)}), 'success')); });
        draw();
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les bandeaux à mettre sur le front'), run: () => H().print(i18n('Qui suis-je ?'), Q().sheet(pool.map(p => (x, y) => `<rect x="${x}" y="${y}" width="190" height="48" fill="#fff" stroke="#111" stroke-width="0.5"/><rect x="${x}" y="${y}" width="22" height="48" fill="#eef4fb" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/><rect x="${x + 168}" y="${y}" width="22" height="48" fill="#eef4fb" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/>
            ${H().face(T, p, x + 28, y + 6, 30, 36)}<text x="${x + 113}" y="${y + 24}" text-anchor="middle" font-size="9" font-weight="800">${H().x(Q().fit(T.name(p), 100, 9))}</text><text x="${x + 113}" y="${y + 34}" text-anchor="middle" font-size="4.4">${H().x(T.life(p))}</text><text x="${x + 11}" y="${y + 26}" text-anchor="middle" font-size="2.6" fill="#555">${H().x(i18n('colle'))}</text>`), 1, 5, 190, 48, {gap: 5}))}});
    }
    F.push({key: 'qui-suis-je', group: 'jouer', icon: '🤔', title: '« Qui suis-je ? » sur le front', desc: 'Un ancêtre sur le front : l’écran contre le front, ou des bandeaux à imprimer. Les autres répondent par oui ou par non, avec des indices tirés de sa fiche.', render: renderWhoAmI});

    /* ═════════ 🏆 25. Le concours photo de la cousinade ═════════ */
    const CATS = [['belle', N('La plus belle')], ['drole', N('La plus drôle')], ['ancienne', N('La plus émouvante')]];
    C.tally = votes => { const out = {}; votes.forEach(v => { const c = v.data?.cat, m = Number(v.data?.media); if (!c || !m) return; (out[c] = out[c] || {})[m] = (out[c][m] || 0) + 1; }); return out; };
    async function renderContest(host, T) {
        Q().css(); if (L().kiosk()) return L().noKiosk(host, T); const tr = await T.tree(), photos = await L().photos(T, tr);
        if (!photos.length) { host.innerHTML = T.empty(i18n('Aucune photo de famille à utiliser pour l’instant'), {icon: '🏆', hint: i18n('Rattache des photos aux fiches des personnes disparues (Médias) : elles viendront ici.')}); return; }
        const pick = photos.slice(0, 24), byId = new Map(pick.map(m => [m.id, m]));
        const draw = async () => { const votes = await T.items('photovote').catch(() => []), t = C.tally(votes);
            host.innerHTML = `<p class="h-l21-note">${esc(i18n('Chacun vote sur cet ordinateur, à son tour : son prénom, la catégorie, la photo. Les votes ne sont pas montrés en mode consultation.'))}</p>
                ${L().ro() ? '' : `<form class="h-l21-panel h-l21-form" data-vote-form><label>${esc(i18n('Ton prénom'))}<input name="voter" maxlength="40" required></label><label>${esc(i18n('La catégorie'))}<select name="cat">${CATS.map(([k, l]) => `<option value="${k}">${esc(i18n(l))}</option>`).join('')}</select></label>
                    <div class="h-l21t-wide"><span class="pk-lab">${esc(i18n('La photo'))}</span><div class="h-l21t-pick">${pick.map((m, i) => `<label><input type="radio" name="media" value="${m.id}" ${i ? '' : 'checked'} hidden><img src="${esc(m.thumb)}" alt="" loading="lazy"><span>${esc(m.title || '—')}</span></label>`).join('')}</div></div><button class="button" type="submit">${esc(i18n('🗳️ Voter'))}</button></form>`}
                <div class="h-l21-grid" data-vote-results>${CATS.map(([k, l]) => { const rows = Object.entries(t[k] || {}).sort((a, b) => b[1] - a[1]); const w = rows[0] ? byId.get(Number(rows[0][0])) : null;
                    return `<div class="h-l21-card" data-vote-cat="${k}"><h4>🏆 ${esc(i18n(l))}</h4>${w ? `<img src="${esc(w.thumb)}" alt="" style="width:100%;max-height:140px;object-fit:cover;border:2px solid var(--ink,#111)"><p><b>${esc(w.title || '—')}</b> · ${esc(i18n('{n} vote(s)', {n: String(rows[0][1])}))}</p>` : `<p class="h-l21-note">${esc(i18n('Pas encore de vote.'))}</p>`}</div>`; }).join('')}</div>
                ${votes.length ? `<h3>${esc(i18n('Les votes'))}</h3><ul class="h-l21-list" data-vote-list>${votes.map(v => `<li>${esc(v.data?.voter)} → ${esc(i18n((CATS.find(c => c[0] === v.data?.cat) || CATS[0])[1]))} : ${esc(byId.get(Number(v.data?.media))?.title || '—')}${L().ro() ? '' : ` <button type="button" class="h-tr-link" data-kept-del="${v.id}">${esc(i18n('Supprimer'))}</button>`}</li>`).join('')}</ul>` : ''}`;
            T.actions(host, {print: Object.keys(t).length ? {attrs: 'data-l21-print', title: i18n('Les diplômes des photos gagnantes'), run: () => H().print(i18n('Le concours photo de la cousinade'), CATS.map(([k, l]) => { const rows = Object.entries(t[k] || {}).sort((a, b) => b[1] - a[1]), w = rows[0] ? byId.get(Number(rows[0][0])) : null; return w ? H().a4(`<rect x="12" y="12" width="186" height="273" fill="#fffaf0" stroke="#a87b12" stroke-width="2"/><text x="105" y="40" text-anchor="middle" font-size="11" font-weight="800">${H().x(i18n('Concours photo de la cousinade'))}</text><text x="105" y="54" text-anchor="middle" font-size="8" fill="#a87b12">🏆 ${H().x(i18n(l))}</text><image href="${esc(w.src)}" x="35" y="66" width="140" height="150" preserveAspectRatio="xMidYMid meet"/><text x="105" y="232" text-anchor="middle" font-size="6" font-style="italic">${H().x(w.title || '')}</text><text x="105" y="246" text-anchor="middle" font-size="5">${H().x(i18n('{n} vote(s)', {n: String(rows[0][1])}))}</text>`) : null; }).filter(Boolean))} : null}); };
        host.addEventListener('submit', async e => { const f = e.target.closest('[data-vote-form]'); if (!f) return; e.preventDefault(); const voter = f.elements.voter.value.trim(); if (!voter) return T.fail(f.elements.voter, i18n('Ce champ est à remplir.'));
            const media = Number(f.querySelector('[name=media]:checked')?.value) || 0, cat = f.elements.cat.value; await T.save({kind: 'photovote', title: `${voter} — ${cat}`.slice(0, 290), body: '', person_id: null, data: {voter, cat, media}}); T.toast(i18n('Ton vote est compté.'), 'success'); await draw(); });
        host.addEventListener('click', e => { const d = e.target.closest('[data-kept-del]'); if (d) T.removeUndo(Number(d.dataset.keptDel), {after: draw}); });
        await draw();
    }
    F.push({key: 'concours-photo', group: 'jouer', icon: '🏆', title: 'Le concours photo de la cousinade', desc: 'Les vieilles photos de famille en compétition : la plus belle, la plus drôle, la plus émouvante. Chacun vote à son tour sur cet ordinateur, et les gagnantes ont leur diplôme.', render: renderContest});

    /* ═════════ 🖼️ 26. Le trombinoscope par génération ═════════ */
    async function renderFaces(host, T) {
        Q().css(); const tr = await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Tous les visages, rangés par génération : à afficher à la cousinade pour que chacun mette un nom sur les portraits. Seulement les personnes disparues.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Qui'))}</span>${H().seg('who', [['lignee', i18n('Les ancêtres (par génération)')], ['tous', i18n('Tout l’arbre (par nom de famille)')]], 'lignee')}</div><label class="checkbox-line"><input type="checkbox" name="pics"> ${esc(i18n('Seulement celles et ceux qui ont un portrait'))}</label>`,
            draw: form => {
                const all = H().segVal(form, 'who') === 'tous', onlyPics = form.elements.pics.checked;
                let rows = all ? tr.people.filter(H().safe).map(p => ({p, g: (p.last || '?').toUpperCase()})).sort((a, b) => a.g.localeCompare(b.g, 'fr') || (a.p.by || 0) - (b.p.by || 0)) : H().lineage(T, tr, 8).map(x => ({p: x.p, g: x.gen}));
                if (onlyPics) rows = rows.filter(x => x.p.portrait); if (!rows.length) return null;
                const pages = []; let s = '', y = 24, x = 0, cur = null;
                const flush = () => { pages.push(H().a4(`<text x="105" y="14" text-anchor="middle" font-size="7" font-weight="700">${H().x(i18n('Le trombinoscope de la famille'))}</text>${s}`)); s = ''; y = 24; x = 0; };
                rows.forEach(({p, g}) => { if (g !== cur) { if (x) { y += 46; x = 0; } if (y > 240) flush(); cur = g; s += `<text x="12" y="${y + 4}" font-size="5" font-weight="700" fill="#1f4e9a">${H().x(all ? g : g === 0 ? i18n('Le point de départ') : i18n('Génération {g}', {g: String(g)}))}</text>`; y += 8; }
                    if (x >= 6) { x = 0; y += 46; if (y > 240) { flush(); } }
                    const X = 12 + x * 31.5; s += `<g data-face="${p.id}">${H().face(T, p, X, y, 28, 32)}<text x="${X + 14}" y="${y + 36}" text-anchor="middle" font-size="2.8" font-weight="700">${H().x(Q().fit(T.name(p), 30, 2.8))}</text><text x="${X + 14}" y="${y + 40}" text-anchor="middle" font-size="2.5" fill="#555">${H().x(T.life(p))}</text></g>`; x++; });
                flush(); return {pages, title: i18n('Le trombinoscope de la famille'), name: 'trombinoscope'};
            }});
    }
    F.push({key: 'trombinoscope', group: 'jouer', icon: '🖼️', title: 'Le trombinoscope de la famille', desc: 'Tous les visages des ancêtres, rangés par génération ou par nom de famille, avec leur nom et leurs dates : à afficher à la cousinade.', render: renderFaces});
    ext.tresorRelated['trombinoscope'] = [[i18n('🧩 Le mur des visages (Diagrammes)'), () => window.LCNDA_APP?.setModule?.('diagrammes')]];

    /* ═════════ 🌸 27. Les haïkus des ancêtres ═════════ */
    /** les syllabes d'un vers français, à peu près (groupes de voyelles, « e » muet en fin de mot) */
    C.syllables = line => String(line || '').toLowerCase().normalize('NFC').split(/[^a-zàâäéèêëîïôöùûüÿœæç]+/).filter(Boolean).reduce((n, w) => { let k = (w.match(/[aeiouyàâäéèêëîïôöùûüÿœæ]+/g) || []).length; if (k > 1 && /[^aeiouy]e(s|nt)?$/.test(w)) k--; return n + k; }, 0); // « l’eau » : le « l » seul ne compte pas
    F.push({key: 'haikus', group: 'memoire', icon: '🌸', title: 'Les haïkus des ancêtres', desc: 'Trois petits vers de 5, 7 et 5 syllabes pour un ancêtre (les syllabes sont comptées à peu près pendant qu’on écrit) : un recueil à imprimer.', render: (host, T) => L().kept(host, T, {
        kind: 'haiku', icon: '🌸', add: i18n('＋ Garder ce haïku'),
        intro: `<p class="h-l21-note">${esc(i18n('Un haïku : trois vers de 5, 7 et 5 syllabes, une image de la nature ou d’un moment. Par exemple : « Les sabots dans l’eau / Rosalie rit au lavoir / le linge s’envole ».'))}</p>`,
        fields: [{n: 'person', l: i18n('Pour quel ancêtre'), t: 'person'}, {n: 'l1', l: i18n('Vers 1 (5 syllabes)'), req: true, max: 60, wide: true}, {n: 'l2', l: i18n('Vers 2 (7 syllabes)'), req: true, max: 70, wide: true}, {n: 'l3', l: i18n('Vers 3 (5 syllabes)'), req: true, max: 60, wide: true}],
        title: d => [d.l1, d.l2, d.l3].join(' / '), body: 'l2', empty: i18n('Aucun haïku pour l’instant.'),
        item: (x, tr) => { const p = tr.byId.get(Number(x.person_id || x.data?.person)); return `<i>${esc(x.data?.l1)}<br>${esc(x.data?.l2)}<br>${esc(x.data?.l3)}</i>${p && H().safe(p) ? `<br><small>— ${esc(ext.tresors.T.name(p))}</small>` : ''}`; },
        print: (items, tr) => { const T = ext.tresors.T, pages = []; for (let i = 0; i < items.length; i += 4) pages.push(H().a4(`<text x="105" y="22" text-anchor="middle" font-size="9" font-style="italic">${H().x(i18n('Les haïkus de la famille'))}</text>` + items.slice(i, i + 4).map((x, k) => { const y = 50 + k * 62, p = tr.byId.get(Number(x.person_id || x.data?.person));
            return `${Q().motif('feuille', 40, y + 4, 10, '#1e6b3a')}${H().lines(60, y, [x.data?.l1, x.data?.l2, x.data?.l3], 6, 1.4, 'font-style="italic"')}${p && H().safe(p) ? `<text x="60" y="${y + 30}" font-size="4" fill="#555">— ${H().x(T.name(p))}</text>` : ''}`; }).join(''))); H().print(i18n('Les haïkus de la famille'), pages); },
        after: host2 => { const f = host2.querySelector('[data-kept-form="haiku"]'); if (!f || f.dataset.syl) return; f.dataset.syl = '1'; ['l1', 'l2', 'l3'].forEach((n, i) => { const lab = f.elements[n]?.closest('label'); if (!lab) return; const sp = document.createElement('small'); sp.dataset.syl = n; lab.appendChild(sp);
            const up = () => { const k = C.syllables(f.elements[n].value), want = i === 1 ? 7 : 5; sp.textContent = i18n('{n} syllabe(s) sur {m}, à peu près', {n: String(k), m: String(want)}); sp.className = k === want ? 'h-l21t-ok' : ''; }; f.elements[n].addEventListener('input', up); up(); }); }})});

    /* ═════════ 👶 28. La lettre au futur bébé ═════════ */
    F.push({key: 'lettre-bebe', group: 'memoire', icon: '👶', title: 'La lettre au futur bébé', desc: 'Une lettre pour le bébé qui va naître : qui est sa famille, d’où elle vient, ce qu’on lui souhaite. Des questions pour aider à écrire, et une belle page à imprimer.', render: (host, T) => L().kept(host, T, {
        kind: 'babyletter', hidden: true, icon: '👶', add: i18n('＋ Garder cette lettre'),
        intro: `<p class="h-l21-note">${esc(i18n('Pour t’aider : qui sont tes parents et tes grands-parents ? De quel village vient la famille ? Quel ancêtre aimerais-tu qu’il connaisse ? Que lui souhaites-tu ? La lettre reste sur cet ordinateur et n’est pas montrée en mode consultation.'))}</p>`,
        fields: [{n: 'to', l: i18n('Pour'), max: 60, ph: i18n('Petit bébé')}, {n: 'from', l: i18n('De la part de'), req: true, max: 80}, {n: 'date', l: i18n('Le jour'), t: 'date'}, {n: 'text', l: i18n('La lettre'), t: 'area', rows: 8, req: true, max: 4000, ph: i18n('Bienvenue dans la famille !')}],
        title: d => `${d.to || i18n('Petit bébé')} — ${d.from}`, body: 'text', empty: i18n('Aucune lettre pour l’instant.'),
        item: x => `<b>${esc(x.data?.to || i18n('Petit bébé'))}</b> · ${esc(i18n('de {name}', {name: x.data?.from || ''}))}${x.data?.date ? ` · <small>${esc(dt(x.data.date))}</small>` : ''}<br><small>${esc(String(x.data?.text || '').slice(0, 160))}…</small>`,
        print: items => H().print(i18n('Les lettres au futur bébé'), items.flatMap(x => { const lines = H().wrap(x.data?.text || '', 70), out = [];
            for (let i = 0; i < Math.max(1, lines.length); i += 40) out.push(H().a4(`<rect x="10" y="10" width="190" height="277" fill="none" stroke="#e9a3b8" stroke-width="2"/>${[...Array(10).keys()].map(k => Q().motif('coeur', 20 + k * 19, 18, 4, k % 2 ? '#e9a3b8' : '#9ec5e8')).join('')}
                ${i ? '' : `<text x="105" y="40" text-anchor="middle" font-size="10" font-style="italic">${H().x(i18n('Cher {name},', {name: x.data?.to || i18n('Petit bébé')}))}</text>`}${H().lines(22, i ? 34 : 56, lines.slice(i, i + 40), 4.8, 1.4)}${i + 40 >= lines.length ? `<text x="188" y="270" text-anchor="end" font-size="5" font-style="italic">${H().x(x.data?.from || '')}${x.data?.date ? ` · ${H().x(dt(x.data.date))}` : ''}</text>` : ''}`)); return out; }))})});

    /* ═════════ 🌱 29. « Mon premier arbre » (tout-petits) ═════════ */
    async function renderFirstTree(host, T) {
        Q().css(); await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Un arbre tout simple pour les tout-petits : l’enfant, ses parents, ses grands-parents, en gros ronds à colorier ou à décorer de photos collées. Les prénoms sont tapés ici et ne sont gardés nulle part.'))}</p>`,
            controls: `<label>${esc(i18n('L’enfant'))}<input name="kid" maxlength="24" value="${esc(i18n('Bébé'))}"></label><label>${esc(i18n('Papa'))}<input name="pa" maxlength="24" value="${esc(i18n('Papa'))}"></label><label>${esc(i18n('Maman'))}<input name="ma" maxlength="24" value="${esc(i18n('Maman'))}"></label>
                <label>${esc(i18n('Les grands-parents côté papa'))}<input name="gp1" maxlength="50" value="${esc(i18n('Papi et Mamie'))}"></label><label>${esc(i18n('Les grands-parents côté maman'))}<input name="gp2" maxlength="50" value="${esc(i18n('Papi et Mamie'))}"></label>
                <label class="checkbox-line"><input type="checkbox" name="color" checked> ${esc(i18n('En couleurs (sinon, à colorier)'))}</label>`,
            draw: form => {
                const el = form.elements, col = el.color.checked, f = c => (col ? c : '#fff'), circ = (x, y, r, c, name, sub) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f(c)}" stroke="#111" stroke-width="1.2"/><circle cx="${x}" cy="${y - r * 0.15}" r="${r * 0.55}" fill="#fff" stroke="#111" stroke-width="0.6" stroke-dasharray="2 1.5"/><text x="${x}" y="${y + r * 0.72}" text-anchor="middle" font-size="${Math.min(9, r * 0.32)}" font-weight="800" font-family="system-ui,sans-serif">${H().x(Q().fit(name, r * 1.8, Math.min(9, r * 0.32)))}</text>${sub ? `<text x="${x}" y="${y - r * 0.15 + 2}" text-anchor="middle" font-size="3.6" fill="#999">${H().x(sub)}</text>` : ''}`;
                let s = `<rect width="210" height="297" fill="${col ? '#f4fbff' : '#fff'}"/><text x="105" y="22" text-anchor="middle" font-size="12" font-weight="800" font-family="system-ui,sans-serif">${H().x(i18n('Mon premier arbre'))}</text>`;
                s += `<path d="M95,290 L98,200 Q105,170 112,200 L115,290 Z" fill="${f('#8d6e63')}" stroke="#111" stroke-width="1"/><path d="M105,205 L60,150 M105,205 L150,150 M60,150 L40,85 M60,150 L80,85 M150,150 L130,85 M150,150 L170,85" stroke="${col ? '#6d4c41' : '#111'}" stroke-width="3" fill="none"/>`;
                s += circ(105, 235, 30, '#ffe082', el.kid.value, i18n('ta photo')) + circ(60, 150, 24, '#a5d6a7', el.pa.value, i18n('photo')) + circ(150, 150, 24, '#f8bbd0', el.ma.value, i18n('photo'));
                const gp = (v, x) => v.split(/\s+(?:et|and|y|und|e|i|en)\s+|&|,/).map(z => z.trim()).filter(Boolean).slice(0, 2);
                const [a, b] = gp(el.gp1.value), [c, d] = gp(el.gp2.value);
                s += circ(40, 75, 18, '#b3e5fc', a || '', '') + circ(80, 75, 18, '#d1c4e9', b || '', '') + circ(130, 75, 18, '#b3e5fc', c || '', '') + circ(170, 75, 18, '#d1c4e9', d || '', '');
                for (let k = 0; k < 6; k++) s += Q().motif('feuille', 25 + k * 32, 115 + (k % 2) * 12, 7, col ? '#66bb6a' : '#fff').replace(/fill="#fff"/, 'fill="#fff" stroke="#111"');
                return {pages: [H().a4(s)], title: i18n('Mon premier arbre'), name: 'mon-premier-arbre'};
            }});
    }
    F.push({key: 'premier-arbre', group: 'creer', icon: '🌱', title: '« Mon premier arbre » pour les tout-petits', desc: 'Un arbre tout simple en gros ronds : l’enfant, papa, maman, les grands-parents. À colorier, ou à décorer de photos collées. Les prénoms tapés ne sont gardés nulle part.', render: renderFirstTree});

    /* ═════════ 🥄 30. La recette humoristique de la famille ═════════ */
    C.funnyRecipe = (T, tr, R = Math.random) => { const pp = tr.people.filter(H().safe), lin = H().lineage(T, tr, 12), gens = Math.max(1, ...lin.map(x => x.gen + 1)), fam = Q().fam(T, tr);
        const places = [...new Set(pp.map(p => T.place(tr, p.bplace)).filter(Boolean))], occs = [...new Set(pp.map(p => p.occ).filter(Boolean))], lasts = [...new Set(pp.map(p => (p.last || '').toUpperCase()).filter(Boolean))], pick = a => a[Math.floor(R() * a.length)];
        const ing = [i18n('{n} générations de {name}, bien mûres', {n: String(gens), name: fam})];
        if (places.length) ing.push(i18n('1 bonne poignée de terre de {place}', {place: pick(places)}));
        if (occs.length) ing.push(i18n('{n} cuillerées de {occ}', {n: String(1 + Math.floor(R() * 4)), occ: pick(occs)}));
        if (lasts.length > 1) ing.push(i18n('1 zeste de {name} (pour le caractère)', {name: pick(lasts.filter(x => x !== fam)) || lasts[0]}));
        ing.push(i18n('{n} ancêtres connus (les autres sont encore à trouver)', {n: String(pp.length)}), i18n('1 pincée de secrets de famille'), i18n('du rire à volonté'));
        const steps = [i18n('Mélanger doucement les générations, sans brusquer les anciens.'), places.length > 1 ? i18n('Faire voyager la pâte de {a} à {b}, puis laisser reposer.', {a: places[0], b: places[places.length - 1]}) : i18n('Laisser reposer au village pendant un siècle ou deux.'),
            i18n('Ajouter les mariages un par un, en remuant bien.'), i18n('Servir chaud un dimanche, avec les vieilles photos.'), i18n('Se conserve très longtemps dans l’arbre généalogique.')];
        return {fam, ing, steps}; };
    async function renderFunnyRecipe(host, T) {
        Q().css(); const tr = await T.tree();
        H().creation(host, T, {controls: `<label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label>${Q().palSeg('rouge')}`,
            draw: form => { const [, c, light] = Q().col(form), r = C.funnyRecipe(T, tr, T.rng(Number(form.elements.seed.value) || 1)), title = i18n('La recette de la famille {name}', {name: r.fam});
                let s = `<rect x="15" y="15" width="180" height="267" fill="${light}" stroke="${c}" stroke-width="1.4"/><text x="105" y="40" text-anchor="middle" font-size="10" font-weight="800" fill="${c}">${H().x(title)}</text><text x="105" y="49" text-anchor="middle" font-size="4" fill="#555">${H().x(i18n('Préparation : plusieurs siècles · Cuisson : à feu doux · Pour : toute la famille'))}</text>`;
                s += `<text x="25" y="66" font-size="6" font-weight="700" fill="${c}">${H().x(i18n('Les ingrédients'))}</text>${H().lines(25, 76, r.ing.flatMap(x => H().wrap('• ' + x, 70)), 4.6, 1.45)}`;
                const y0 = 84 + r.ing.length * 8; s += `<text x="25" y="${y0}" font-size="6" font-weight="700" fill="${c}">${H().x(i18n('La préparation'))}</text>${H().lines(25, y0 + 10, r.steps.flatMap((x, i) => H().wrap(`${i + 1}. ${x}`, 70)), 4.6, 1.45)}`;
                s += `${Q().emo(170, 262, 14, '🥄')}`; return {pages: [H().a4(s)], title, name: 'recette-de-la-famille'}; }});
    }
    F.push({key: 'recette-humour', group: 'creer', icon: '🥄', title: 'La recette humoristique de la famille', desc: '« Prenez 4 générations de MAZAUD bien mûres, une poignée de terre de Naves, trois cuillerées de sabotiers… » : la recette de la famille, tirée de l’arbre.', render: renderFunnyRecipe});

    /* ═════════ 💐 31. Les cartes de remerciement ═════════ */
    const THANKS = [N('Merci d’être venus à la cousinade !'), N('Merci pour ce beau cadeau.'), N('Merci pour votre aide et vos souvenirs.'), N('Merci pour les photos et les histoires de famille.')];
    async function renderThanks(host, T) {
        Q().css(); const tr = await T.tree(), fam = Q().fam(T, tr);
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Quatre cartes par feuille A4 (format carte postale, 105 × 148 mm), à découper.'))}</p>`,
            controls: `<label>${esc(i18n('Le message'))}<select name="msg">${THANKS.map((m, i) => `<option value="${i}">${esc(i18n(m))}</option>`).join('')}</select></label><label>${esc(i18n('Ou ton message'))}<input name="own" maxlength="90"></label><label>${esc(i18n('Signé'))}<input name="sig" maxlength="50" value="${esc(i18n('La famille {name}', {name: fam}))}"></label>
                <div><span class="pk-lab">${esc(i18n('Le motif'))}</span>${H().seg('mo', [['coeur', i18n('💛 Cœurs')], ['feuille', i18n('🍃 Feuilles')], ['arbre', i18n('🌳 Petits arbres')]], 'feuille')}</div>${Q().palSeg('vert')}`,
            draw: form => { const [, c, light] = Q().col(form), mo = H().segVal(form, 'mo'), msg = form.elements.own.value.trim() || i18n(THANKS[Number(form.elements.msg.value) || 0]);
                const card = (x, y) => { let s = `<rect x="${x}" y="${y}" width="105" height="148.5" fill="${light}" stroke="#aaa" stroke-width="0.3" stroke-dasharray="2 1.2"/>`; for (let k = 0; k < 6; k++) s += Q().motif(mo, x + 12 + k * 16, y + 14, 6, c) + Q().motif(mo, x + 12 + k * 16, y + 136, 6, c);
                    return s + `<text x="${x + 52.5}" y="${y + 58}" text-anchor="middle" font-size="18" font-style="italic" font-weight="700" fill="${c}">${H().x(i18n('Merci !'))}</text>${H().lines(x + 52.5, y + 76, H().wrap(msg, 34).slice(0, 3), 5, 1.3, 'text-anchor="middle"')}<text x="${x + 52.5}" y="${y + 112}" text-anchor="middle" font-size="4.6" font-style="italic">${H().x(form.elements.sig.value)}</text>`; };
                return {pages: [H().a4(card(0, 0) + card(105, 0) + card(0, 148.5) + card(105, 148.5))], title: i18n('Les cartes de remerciement'), name: 'cartes-merci'}; }});
    }
    F.push({key: 'cartes-merci', group: 'creer', icon: '💐', title: 'Les cartes de remerciement', desc: 'Des cartes « Merci ! » pour après la cousinade ou un cadeau : quatre par feuille, avec ton message, ta signature et un motif de cœurs, de feuilles ou de petits arbres.', render: renderThanks});

    /* ═════════ 📺 32. Le programme télé rigolo ═════════ */
    const GENRES = [N('Documentaire'), N('Feuilleton'), N('Jeu'), N('Magazine'), N('Variétés'), N('Grand film')];
    C.tvGuide = (T, tr, R = Math.random) => { const pp = Q().shuffle(players(tr).filter(p => p.by), R).slice(0, 7);
        return pp.map((p, i) => { const g = GENRES[i % GENRES.length], at = T.place(tr, p.bplace), h = 18 * 60 + i * 50, t = `${Math.floor(h / 60)} h ${String(h % 60).padStart(2, '0')}`;
            const title = g === GENRES[0] ? (p.occ ? i18n('{first}, {occ} à {place}', {first: Q().first(p), occ: p.occ, place: at || '?'}) : i18n('{first}, une vie à {place}', {first: Q().first(p), place: at || '?'})) : g === GENRES[1] ? i18n('Les {name} — épisode {n}', {name: (p.last || '').toUpperCase(), n: String(i + 1)}) : g === GENRES[2] ? i18n('Qui veut gagner la ferme de {first} ?', {first: Q().first(p)})
                : g === GENRES[3] ? i18n('{place} d’hier, la vie au village en {y}', {place: at || '?', y: String(p.by + 20)}) : g === GENRES[4] ? i18n('Le grand bal de {y}', {y: String(p.by + 20)}) : i18n('{first} : le film de sa vie', {first: Q().first(p)});
            return {t, g, title, line: T.story(tr, p)[0] || '', p}; }); };
    async function renderTv(host, T) {
        Q().css(); const tr = await T.tree(), fam = Q().fam(T, tr);
        H().creation(host, T, {controls: `<label>${esc(i18n('La chaîne'))}<input name="ch" maxlength="30" value="${esc(i18n('La télé des {name}', {name: fam}))}"></label><label>${esc(i18n('Le tirage'))}<input type="number" name="seed" min="1" max="9999" value="1" style="width:80px"></label>`,
            draw: form => { const rows = C.tvGuide(T, tr, T.rng(Number(form.elements.seed.value) || 1)); if (!rows.length) return null; const ch = form.elements.ch.value.trim() || i18n('La télé des {name}', {name: fam});
                let s = `<rect width="210" height="40" fill="#111"/><text x="105" y="20" text-anchor="middle" font-size="12" font-weight="900" fill="#ffd54f" font-family="system-ui,sans-serif">${H().x(i18n('Ce soir à la télé'))}</text><text x="105" y="32" text-anchor="middle" font-size="6" fill="#fff" font-family="system-ui,sans-serif">${H().x(ch)}</text>`;
                rows.forEach((r, i) => { const y = 52 + i * 33; s += `<rect x="12" y="${y}" width="186" height="30" fill="${i % 2 ? '#fff' : '#f4f1ea'}" stroke="#111" stroke-width="0.4"/><text x="16" y="${y + 9}" font-size="6" font-weight="800" font-family="system-ui,sans-serif">${r.t}</text><text x="16" y="${y + 16}" font-size="3.4" fill="#a35b00" font-family="system-ui,sans-serif">${H().x(i18n(r.g).toUpperCase())}</text>
                    <text x="50" y="${y + 9}" font-size="5" font-weight="700">${H().x(Q().fit(r.title, 140, 5))}</text>${H().lines(50, y + 16, H().wrap(r.line, 80).slice(0, 2), 3.6, 1.3, 'fill="#333"')}`; });
                s += `<text x="105" y="290" text-anchor="middle" font-size="3.4" fill="#555">${H().x(i18n('Une chaîne imaginaire : les programmes sont tirés de l’arbre.'))}</text>`;
                return {pages: [H().a4(s)], title: i18n('Le programme télé de la famille'), name: 'programme-tele'}; }});
    }
    F.push({key: 'programme-tele', group: 'creer', icon: '📺', title: 'Le programme télé rigolo', desc: '« 20 h 45, documentaire : Pierre, sabotier à Naves » : le programme d’une soirée de télé imaginaire où chaque émission parle d’un ancêtre.', render: renderTv});

    /* ═════════ 🌱 33. Les graines de la famille ═════════ */
    async function renderSeeds(host, T) {
        Q().css(); const tr = await T.tree();
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Des sachets de graines à plier : un par ancêtre, sa « variété », son terroir, et des conseils de culture. Glisse dedans de vraies graines à offrir à la cousinade !'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Jusqu’à'))}</span>${H().seg('gen', [['2', i18n('2 générations')], ['3', i18n('3 générations')], ['4', i18n('4 générations')]], '3')}</div>${Q().palSeg('vert')}`,
            draw: form => { const [, c, light] = Q().col(form), list = H().lineage(T, tr, Number(H().segVal(form, 'gen')) || 3); if (!list.length) return null;
                const pack = ({p}) => (x, y) => { const at = T.place(tr, p.bplace), kids = new Set(tr.kids.get(p.id) || []).size;
                    return `<g data-seed="${p.id}"><rect x="${x}" y="${y}" width="80" height="118" fill="${light}" stroke="#111" stroke-width="0.5"/><rect x="${x + 82}" y="${y}" width="80" height="118" fill="#fff" stroke="#111" stroke-width="0.5"/><path d="M${x},${y} L${x + 8},${y - 10} L${x + 72},${y - 10} L${x + 80},${y}" fill="#fff" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/><rect x="${x + 162}" y="${y + 6}" width="8" height="106" fill="#fff" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/>
                        <text x="${x + 40}" y="${y + 14}" text-anchor="middle" font-size="4" letter-spacing="1" fill="${c}">${H().x(i18n('GRAINES DE FAMILLE'))}</text><text x="${x + 40}" y="${y + 26}" text-anchor="middle" font-size="8" font-weight="800" fill="${c}">${H().x(Q().fit((p.last || '').toUpperCase(), 76, 8))}</text>
                        ${Q().motif('feuille', x + 30, y + 58, 22, c)}${Q().motif('feuille', x + 50, y + 52, 18, c)}<line x1="${x + 40}" y1="${y + 50}" x2="${x + 40}" y2="${y + 84}" stroke="${c}" stroke-width="1.2"/>
                        <text x="${x + 40}" y="${y + 96}" text-anchor="middle" font-size="4.4" font-style="italic">${H().x(i18n('variété « {first} »', {first: Q().first(p)}))}</text><text x="${x + 40}" y="${y + 104}" text-anchor="middle" font-size="3.6">${H().x(at ? i18n('terroir : {place}', {place: at}) : '')}</text>
                        ${H().lines(x + 86, y + 14, [i18n('Semée en : {y}', {y: p.by ? String(p.by) : '?'}), ...(p.occ ? [i18n('Pousse bien chez les {occ}', {occ: p.occ})] : []), i18n('Récolte : {n} enfant(s)', {n: String(kids)}), '', ...H().wrap(i18n('Conseil : arroser souvent de souvenirs, garder au chaud dans l’arbre, partager sans compter.'), 36)], 3.6, 1.45)}
                        <text x="${x + 122}" y="${y + 112}" text-anchor="middle" font-size="2.8" fill="#777">${H().x(i18n('plier ici, coller la languette'))}</text></g>`; };
                return {pages: Q().sheet(list.map(pack), 1, 2, 170, 128, {gap: 18}), title: i18n('Les graines de la famille'), name: 'graines-de-famille'}; }});
    }
    F.push({key: 'graines-famille', group: 'creer', icon: '🌱', title: 'Les graines de la famille', desc: 'Un sachet de graines à plier par ancêtre : « variété Pierre, terroir de Naves, semée en 1852, récolte : 4 enfants ». Pour offrir de vraies graines à la cousinade.', render: renderSeeds});

    /* ═════════ 📖 34. Le feuilleton de la semaine ═════════ */
    C.week = () => Math.floor((L().day() + 3) / 7); // le numéro de la semaine depuis 1970 (le même toute la semaine, du lundi au dimanche)
    C.episodes = (T, tr, p) => T.story(tr, p).map((s, i, a) => ({n: i + 1, text: s, next: a[i + 1] ? i18n('À suivre… la semaine prochaine.') : i18n('Fin de la saison.')}));
    async function renderSerial(host, T) {
        Q().css(); const tr = await T.tree(), list = players(tr).filter(p => T.story(tr, p).length >= 3); if (!list.length) { host.innerHTML = T.empty(i18n('Il faut un ancêtre avec une fiche assez remplie (naissance, métier, mariage…).'), {icon: '📖'}); return; }
        const w = C.week(), order = list.sort((a, b) => (a.by || 0) - (b.by || 0)), auto = order[Math.floor(w / 6) % order.length];
        H().creation(host, T, {intro: `<p class="h-l21-note">${esc(i18n('Chaque semaine, un nouvel épisode de la vie d’un ancêtre, tiré de sa fiche : à lire au repas du dimanche ou à envoyer par la poste aux aînés.'))}</p>`,
            controls: `<label>${esc(i18n('Le héros ou l’héroïne'))}<select name="who"><option value="">${esc(i18n('Celui ou celle de la saison ({name})', {name: T.name(auto)}))}</option>${H().personOptions(T, list, null)}</select></label>`,
            draw: form => { const p = tr.byId.get(Number(form.elements.who.value)) || auto, eps = C.episodes(T, tr, p), k = w % eps.length, ep = eps[k], title = i18n('{name} : le feuilleton', {name: T.name(p)});
                let s = `<rect x="12" y="12" width="186" height="273" fill="#fbf8f1" stroke="#111" stroke-width="0.8"/><text x="105" y="32" text-anchor="middle" font-size="9" font-weight="800">${H().x(title)}</text><text x="105" y="42" text-anchor="middle" font-size="5" fill="#a35b00">${H().x(i18n('Épisode {n} sur {m} — cette semaine', {n: String(ep.n), m: String(eps.length)}))}</text>`;
                s += L().figure(105, 110, 26, p, ep.n === 1 ? 'child' : ep.n === eps.length ? 'old' : 'adult') + `<line x1="40" y1="112" x2="170" y2="112" stroke="#111" stroke-width="0.4"/>`;
                s += H().lines(26, 132, H().wrap(ep.text, 60), 6, 1.45, 'data-episode="1"') + `<text x="105" y="210" text-anchor="middle" font-size="5" font-style="italic">${H().x(ep.next)}</text>`;
                s += `<text x="26" y="232" font-size="4.4" font-weight="700">${H().x(i18n('Les épisodes précédents'))}</text>${H().lines(26, 240, eps.slice(0, k).map(e => Q().fit(`${e.n}. ${e.text}`, 160, 3.6)).slice(-8), 3.6, 1.35, 'fill="#555"')}`;
                return {pages: [H().a4(s)], title, name: `feuilleton-${p.first || 'ancetre'}`}; }});
    }
    F.push({key: 'feuilleton', group: 'decouvrir', icon: '📖', title: 'Le feuilleton de la semaine', desc: 'Un épisode par semaine de la vie d’un ancêtre, tiré de sa fiche (sa naissance, son métier, son mariage…), avec « à suivre ». À lire en famille ou à envoyer aux aînés.', render: renderSerial});
})();
