/**
 * ✨ Trésors — lot 23 (2/2) : les trésors demandés qui existaient déjà, améliorés (ext.L23.enhance : une partie « ➕ » sous la page
 * existante ; l'original et ses réglages ne bougent pas).
 *  🎂 calendrier perpétuel → 🕯 les jours de souvenir (naissances, mariages, décès des disparus) en calendrier .ics ;
 *  🔠 mots croisés → ✏️ remplir la grille à l'écran ; 🃏 7 familles → 🏘 familles par village ou par métier ;
 *  💬 « Qui a dit ça ? » → 📒 les phrases notées sur les fiches (Mémoire familiale), en quiz et en cartes ;
 *  🥘 livre de recettes → 📐 le livre mis en page (couverture, sommaire, une recette par page) ;
 *  📮 carte postale → 🏡 « Bons baisers » du village d'origine ; ✉️ lettres aux descendants → ⏳ une lettre à ouvrir dans 10 ans ;
 *  🧩 puzzle → jouer à l'écran ; 🛡️ blason → 🎲 mon blason inventé (formes et couleurs simples, aucune vraie armoirie) ;
 *  🌿 herbier → 🏡 par village d'origine (↗ les espèces de la commune) ; 🎯 bingo → 🎱 le bingo des réunions (tirage, ↶ Annuler) ;
 *  🎫 timbre → la planche des ancêtres ; 💌 cartes de vœux → 🌳 avec l'arbre ; 💡 le saviez-vous → à l'ouverture (désactivé par défaut) ;
 *  🪿 jeu de l'oie → 🧬 le plateau des générations ; 🖍️ coloriage → 🏠 nos maisons et nos villages ;
 *  🗓️ frise murale → 🧱 une bande A4 par génération ; 📕 dictionnaire → 🎲 le jeu des expressions et l'export.
 * Aides communes : ext.L23 (heritage-tresors-lot23.js), ext.L22, ext.L21. Mêmes règles que le reste du lot.
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP;
    const H = () => ext.L21, L22 = () => ext.L22, X = ext.L23;
    if (!X) return;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m))); // 🌐 app-i18n.js
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const YEAR = new Date().getFullYear();
    const sx = v => H().x(v), r = n => H().r(n);
    const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error(i18n('Image illisible.'))); i.src = src; });
    const shuffle = (l, R) => l.map(v => ({v, k: R()})).sort((a, b) => a.k - b.k).map(x => x.v);

    /* ═════════ 🎂 1. Le calendrier perpétuel → 🕯 les jours de souvenir (.ics) ═════════ */
    X.memDays = (T, tr) => {
        const ok = H().safe, out = [];
        tr.people.filter(ok).forEach(p => { if (p.bd) out.push({d: p.bd, kind: 'b', id: 'b' + p.id, text: i18n('Naissance de {name} ({year})', {name: T.name(p), year: p.bd.slice(0, 4)})});
            if (p.dd) out.push({d: p.dd, kind: 'd', id: 'd' + p.id, text: i18n('Décès de {name} ({year})', {name: T.name(p), year: p.dd.slice(0, 4)})}); });
        tr.families.forEach(f => { const a = tr.byId.get(f.a), b = tr.byId.get(f.b); if (f.md && ok(a) && ok(b)) out.push({d: f.md, kind: 'm', id: 'm' + f.id, text: i18n('Mariage de {a} et {b} ({year})', {a: T.name(a), b: T.name(b), year: f.md.slice(0, 4)})}); });
        return out.map(e => ({...e, m: Number(e.d.slice(5, 7)), day: Number(e.d.slice(8, 10))})).filter(e => e.m && e.day).sort((a, b) => a.m - b.m || a.day - b.day);
    };
    X.ics = (days, name) => { const e = s => String(s).replace(/[\\;,]/g, c => '\\' + c).replace(/\r\n|\r|\n/g, '\\n').replace(/[\u0000-\u001f\u007f]/g, ''), st = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
        return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LCNDA//Tresors//FR', `X-WR-CALNAME:${e(name)}`, ...days.flatMap(d => ['BEGIN:VEVENT', `UID:l23-${d.id}@lcnda`, `DTSTAMP:${st}`, `DTSTART;VALUE=DATE:${d.d.replace(/-/g, '')}`, 'RRULE:FREQ=YEARLY', `SUMMARY:${e(({b: '🎂 ', m: '💍 ', d: '🕯 '}[d.kind]) + d.text)}`, 'TRANSP:TRANSPARENT', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n') + '\r\n'; };
    X.enhance('calendrier-perpetuel', {id: 'souvenirs', icon: '🕯', title: 'Les jours de souvenir des disparus', note: 'Le calendrier perpétuel existait déjà. En plus : les naissances, mariages et décès des seuls disparus, mois par mois, à mettre dans l’agenda (fichier .ics qui revient chaque année).', render: async (box, T) => {
        const tr = await T.tree(), all = X.memDays(T, tr), ic = {b: '🎂', m: '💍', d: '🕯'};
        if (!all.length) { box.innerHTML = T.empty(i18n('Aucune date complète chez les disparus.'), {icon: '🕯'}); return; }
        let m = Number(X.pref('souvenirs').m) || new Date().getMonth() + 1;
        const draw = () => { const l = m ? all.filter(e => e.m === m) : all;
            box.innerHTML = `<form class="h-l23-form h-tr-noprint" data-lc-nosubmit><label>${esc(i18n('Le mois'))}<select name="m" data-sv-month><option value="0">${esc(i18n('Toute l’année'))}</option>${Array.from({length: 12}, (_, i) => `<option value="${i + 1}" ${m === i + 1 ? 'selected' : ''}>${esc(T.month(i + 1))}</option>`).join('')}</select></label></form>
                <ul class="h-l21-list" data-sv-list>${l.map(e => `<li>${ic[e.kind]} <b>${esc(T.dayMonth(e.m, e.day))}</b> — ${esc(e.text)}</li>`).join('') || `<li>${esc(i18n('Rien ce mois-ci.'))}</li>`}</ul>`;
            box.querySelector('[data-sv-month]').addEventListener('change', ev => { m = Number(ev.target.value) || 0; X.setPref('souvenirs', {m}); draw(); });
            X.tools(box, T, [{label: i18n('🖨 Imprimer'), attrs: {'data-sv-print': ''}, run: () => T.printNode(i18n('Les jours de souvenir'), box.querySelector('[data-sv-list]'))},
                {label: i18n('⤓ Agenda (.ics)'), attrs: {'data-sv-ics': ''}, run: () => T.download('jours-de-souvenir.ics', new Blob([X.ics(all, i18n('Les jours de souvenir'))], {type: 'text/calendar;charset=utf-8'}))},
                {label: i18n('⤓ Tableau (CSV)'), run: () => T.download('jours-de-souvenir.csv', L22().csv([[i18n('Jour'), i18n('Mois'), i18n('Souvenir')], ...all.map(e => [e.day, e.m, e.text])]))}]); };
        draw(); }});

    /* ═════════ 🔠 2. Mots croisés → ✏️ remplir la grille à l'écran ═════════ */
    X.enhance('mots-croises', {id: 'grille-ecran', icon: '✏️', title: 'Remplir la grille à l’écran', note: 'Les mots croisés existaient déjà (à imprimer). En plus : une grille à remplir ici, avec les définitions tirées des fiches, ✓ Vérifier et la solution.', render: async (box, T) => {
        const tr = await T.tree(), clues = H().clues(T, tr).filter(c => c.w.length <= 11);
        if (clues.length < 4) { box.innerHTML = T.empty(i18n('Pas encore assez de mots dans l’arbre.'), {icon: '🔠'}); return; }
        let seed = Date.now() % 100000, cw = null;
        const draw = () => { const R = T.rng(seed); cw = H().crossword(shuffle(clues, R).slice(0, 12), 15); if (!cw.placed.length) return;
            const keys = [...cw.cells.keys()].map(k => k.split(',').map(Number)), r0 = Math.min(...keys.map(k => k[0])), r1 = Math.max(...keys.map(k => k[0])), c0 = Math.min(...keys.map(k => k[1])), c1 = Math.max(...keys.map(k => k[1]));
            const num = new Map(cw.placed.map(p => [`${p.r},${p.c}`, p.n])); let cells = '';
            for (let rr = r0; rr <= r1; rr++) for (let cc = c0; cc <= c1; cc++) { const k = `${rr},${cc}`, a = cw.cells.get(k);
                cells += a ? `<div class="h-l23-cw-cell">${num.has(k) ? `<small>${num.get(k)}</small>` : ''}<input maxlength="1" autocomplete="off" aria-label="${esc(i18n('Case'))}" data-cw="${k}"></div>` : '<span></span>'; }
            const list = dir => cw.placed.filter(p => p.dir === dir).sort((a, b) => a.n - b.n).map(p => `<li><b>${p.n}.</b> ${esc(p.clue)} <small>(${p.w.length})</small></li>`).join('');
            box.innerHTML = `<div class="h-l23-cw" data-cw-grid style="grid-template-columns:repeat(${c1 - c0 + 1},minmax(0,34px))">${cells}</div>
                <div class="h-l22-cards"><div><h4>${esc(i18n('Horizontalement'))}</h4><ul class="h-l21-list">${list('h')}</ul></div><div><h4>${esc(i18n('Verticalement'))}</h4><ul class="h-l21-list">${list('v')}</ul></div></div><p data-cw-msg aria-live="polite"></p>`;
            X.tools(box, T, [{label: i18n('✓ Vérifier'), primary: true, attrs: {'data-cw-check': ''}, run: () => { let good = 0, n = 0; box.querySelectorAll('[data-cw]').forEach(i => { n++; const ok = i.value.toUpperCase() === cw.cells.get(i.dataset.cw); if (ok) good++; i.classList.toggle('is-ok', ok && !!i.value); i.classList.toggle('is-ko', !ok && !!i.value); });
                box.querySelector('[data-cw-msg]').textContent = good === n ? i18n('Bravo, la grille est juste !') : i18n('{n} cases justes sur {t}.', {n: String(good), t: String(n)}); }},
                {label: i18n('💡 La solution'), attrs: {'data-cw-sol': ''}, run: () => box.querySelectorAll('[data-cw]').forEach(i => { i.value = cw.cells.get(i.dataset.cw); })},
                {label: i18n('🎲 Une autre grille'), run: () => { seed = Date.now() % 100000; draw(); }}]); };
        box.addEventListener('input', e => { const i = e.target.closest('[data-cw]'); if (!i || !i.value) return; i.value = H().up(i.value).slice(-1); const all = [...box.querySelectorAll('[data-cw]')]; all[all.indexOf(i) + 1]?.focus(); });
        draw(); }});

    /* ═════════ 🃏 3. Jeu des 7 familles → 🏘 familles par village ou par métier ═════════ */
    X.sevenGroups = (T, tr, mode) => { const m = new Map(), pool = tr.people.filter(H().play);
        pool.forEach(p => { const k = mode === 'metier' ? X.trade(p.occ) : X.short(T.place(tr, p.bplace)); if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(p); });
        const lab = k => (mode === 'metier' ? i18n(X.TRADES.find(t => t[0] === k)?.[2] || k) : k);
        return [...m].filter(([, l]) => l.length >= 3).sort((a, b) => b[1].length - a[1].length).slice(0, 7).map(([k, l]) => ({name: lab(k), people: l.sort((a, b) => (a.by || 9999) - (b.by || 9999)).slice(0, 6)})); };
    X.enhance('sept-familles', {id: 'sept-variante', icon: '🏘', title: 'Variante : les familles par village ou par métier', note: 'Le jeu des 7 familles existait déjà (par nom ou par branche). En plus : une famille = un village de naissance, ou une famille de métiers. Seulement des ancêtres disparus.', render: async (box, T) => {
        const tr = await T.tree(); let mode = X.pref('sept-variante').mode || 'village', pages = [];
        const COL = ['#1f4e9a', '#b3261e', '#1e6b3a', '#a87b12', '#6a1b4d', '#0f6b6b', '#555'];
        const draw = () => { const gs = X.sevenGroups(T, tr, mode);
            box.innerHTML = `<div class="h-tr-noprint">${H().seg('sv7', [['village', i18n('Par village')], ['metier', i18n('Par métier')]], mode)}</div><div data-7v-out></div>`;
            const out = box.querySelector('[data-7v-out]');
            if (gs.length < 2) { out.innerHTML = T.empty(i18n('Il faut au moins deux familles de trois ancêtres.'), {icon: '🃏'}); pages = []; return; }
            const cards = gs.flatMap((g, gi) => g.people.map((p, k) => (cx, cy) => `<g><rect x="${cx}" y="${cy}" width="63" height="88" fill="#fff" stroke="#111" stroke-width="0.4"/><rect x="${cx}" y="${cy}" width="63" height="12" fill="${COL[gi % 7]}"/><text x="${r(cx + 31.5)}" y="${cy + 8}" text-anchor="middle" font-size="4.6" font-weight="700" fill="#fff">${sx(g.name.slice(0, 24))}</text>
                ${H().face(T, p, r(cx + 15.5), cy + 15, 32, 38)}${H().lines(r(cx + 31.5), cy + 59, H().wrap(T.name(p), 24).slice(0, 2), 3.8, 1.2, 'text-anchor="middle" font-weight="700"')}<text x="${r(cx + 31.5)}" y="${cy + 68}" text-anchor="middle" font-size="3" fill="#555">${sx(T.life(p))}</text>
                ${g.people.map((q, j) => `<text x="${cx + 4}" y="${r(cy + 72.5 + j * 2.6)}" font-size="2.2" ${j === k ? 'font-weight="700"' : 'fill="#555"'}>${sx(`${j + 1}. ${T.name(q)}`.slice(0, 40))}</text>`).join('')}</g>`));
            pages = L22().sheet(cards, 3, 3, 63, 88, 3);
            out.innerHTML = `<div class="h-l22-cards">${gs.map((g, gi) => `<div class="h-l22-card"><h4 style="color:${COL[gi % 7]}">${esc(g.name)}</h4><small>${esc(g.people.map(p => T.name(p)).join(' · '))}</small></div>`).join('')}</div><div class="h-l22-svg">${pages[0]}</div>`;
            X.tools(out, T, [{label: i18n('🖨 Imprimer les cartes'), attrs: {'data-7v-print': ''}, run: () => H().print(i18n('Jeu des 7 familles'), pages)}, {label: i18n('⤓ Image SVG (page 1)'), run: async () => T.download('7-familles-variante.svg', await X.svgBlob(pages[0]))}]); };
        box.addEventListener('click', e => { const b = e.target.closest('[data-seg="sv7"] [data-v]'); if (!b) return; mode = b.dataset.v; X.setPref('sept-variante', {mode}); draw(); });
        draw(); }});

    /* ═════════ 💬 5. « Qui a dit ça ? » → 📒 les phrases notées sur les fiches ═════════ */
    X.ficheQuotes = async (T, tr) => { const mem = await T.api('family_memories', {kind: 'expression'}).then(x => x.memories || []).catch(() => []);
        return mem.map(m => { const ps = (m.people || []).map(x => tr.byId.get(Number(x.person?.id))); if (!ps.length || ps.some(p => !H().safe(p))) return null; return {text: m.title, meaning: m.content || '', author: T.name(ps[0])}; }).filter(q => q && q.text); };
    X.enhance('qui-a-dit', {id: 'phrases-fiches', icon: '📒', title: 'Les phrases notées sur les fiches', note: '« Qui a dit ça ? » existait déjà (les phrases gardées ici). En plus : les expressions de la Mémoire familiale reliées à une fiche de disparu, en quiz et en cartes à imprimer.', render: async (box, T) => {
        const tr = await T.tree(), qs = await X.ficheQuotes(T, tr), authors = [...new Set(qs.map(q => q.author))];
        if (!qs.length) { box.innerHTML = T.empty(i18n('Aucune expression reliée à une fiche de disparu.'), {icon: '📒', hint: i18n('Listes › Mémoire familiale, sorte « Expression », avec « Transmis par ».')}); return; }
        let k = 0, score = 0, list = shuffle(qs, Math.random);
        const draw = fb => { const q = list[k];
            box.innerHTML = `<div data-fq-play>${q ? `<p class="h-l23-big">« ${esc(q.text)} »</p><p>${esc(i18n('Qui disait ça ?'))}</p><div class="h-l22-row">${shuffle([q.author, ...authors.filter(a => a !== q.author).slice(0, 3)], Math.random).map(a => `<button type="button" class="button secondary" data-fq-a="${esc(a)}">${esc(a)}</button>`).join('')}</div>`
                : `<p class="h-l23-big">${esc(i18n('Fini ! {s} bonnes réponses sur {n}.', {s: String(score), n: String(list.length)}))}</p>`}${fb || ''}</div>`;
            X.tools(box, T, [{label: i18n('🔄 Une autre partie'), run: () => { k = 0; score = 0; list = shuffle(qs, Math.random); draw(); }}, {label: i18n('🖨 Les cartes à imprimer'), attrs: {'data-fq-print': ''}, run: () => H().print(i18n('Qui a dit ça ?'), L22().sheet(qs.map(q => (cx, cy) => `<g><rect x="${cx}" y="${cy}" width="95" height="62" fill="#fff" stroke="#111" stroke-width="0.4"/>${H().lines(cx + 6, cy + 12, H().wrap('« ' + q.text + ' »', 38).slice(0, 5), 4.6, 1.3, 'font-style="italic"')}${q.meaning ? H().lines(cx + 6, cy + 42, H().wrap(q.meaning, 52).slice(0, 2), 3, 1.25, 'fill="#555"') : ''}<text x="${r(cx + 47.5)}" y="${cy + 57}" text-anchor="middle" font-size="3.4" fill="#777" transform="rotate(180 ${r(cx + 47.5)} ${cy + 56})">${sx(q.author)}</text></g>`), 2, 4, 95, 62))},
                {label: i18n('⤓ Tableau (CSV)'), run: () => T.download('qui-a-dit-fiches.csv', L22().csv([[i18n('La phrase'), i18n('Ce qu’elle veut dire'), i18n('Qui l’a dite')], ...qs.map(q => [q.text, q.meaning, q.author])]))}]); };
        box.addEventListener('click', e => { const b = e.target.closest('[data-fq-a]'); if (!b || !list[k]) return; const good = b.dataset.fqA === list[k].author; if (good) score++; const right = list[k].author; k++;
            draw(`<p class="${good ? 'h-l21t-ok' : 'h-l21t-ko'}">${esc(good ? i18n('Bien vu !') : i18n('Raté… c’était {name}.', {name: right}))}</p>`); });
        draw(); }});

    /* ═════════ 🥘 6. Le livre de recettes → 📐 mis en page ═════════ */
    X.enhance('recettes', {id: 'livre-mis-en-page', icon: '📐', title: 'Le livre mis en page', note: 'Le livre de recettes existait déjà. En plus : une vraie mise en page (couverture, sommaire, une recette par page encadrée), à imprimer ou à reprendre dans l’atelier de mise en page.', render: async (box, T) => {
        const tr = await T.tree(), items = await T.items('recipe').catch(() => []), fam = (H().startSafe(T, tr)?.last || '').toUpperCase();
        if (!items.length) { box.innerHTML = T.empty(i18n('Ajoute d’abord une recette, plus haut.'), {icon: '📐'}); return; }
        const badNames = new Set(tr.people.filter(p => !H().safe(p)).map(p => H().fold(T.name(p))));
        const who = v => { if (/^\d+$/.test(String(v ?? ''))) { const p = tr.byId.get(Number(v)); return H().safe(p) ? T.name(p) : ''; } const t = String(v || '').replace(/^txt:/, '').trim(); return badNames.has(H().fold(t)) ? '' : t; };
        const list = items.slice().sort((a, b) => String(a.title).localeCompare(String(b.title), 'fr'));
        box.innerHTML = `<form class="h-l23-form h-tr-noprint" data-lc-nosubmit data-rb-form><label>${esc(i18n('Le titre'))}<input name="title" maxlength="50" value="${esc(i18n('Les recettes de la famille {name}', {name: fam || 'MAZAUD'}))}"></label>${X.colorSlot('ink', i18n('La couleur'), '#8a3b12')}</form><div class="h-l22-svg" data-rb-cover></div>`;
        const form = box.querySelector('[data-rb-form]'); X.setup(form, 'livre-recettes');
        const pages = () => { const ink = X.color(form, 'ink', '#8a3b12'), title = form.elements.title.value.trim() || i18n('Le livre de recettes'), frame = `<rect x="12" y="12" width="186" height="273" fill="none" stroke="${ink}" stroke-width="1"/><rect x="15" y="15" width="180" height="267" fill="none" stroke="${ink}" stroke-width="0.3"/>`;
            const cover = H().a4(`<rect width="210" height="297" fill="#fbf5ea"/>${frame}<text x="105" y="120" text-anchor="middle" font-size="12" font-weight="700" fill="${ink}">${sx(title)}</text><text x="105" y="135" text-anchor="middle" font-size="5" font-style="italic">${sx(T.pl(list.length, i18n('recette'), i18n('recettes')))}</text><text x="105" y="175" text-anchor="middle" font-size="24">🥘</text>`);
            const toc = H().a4(`${frame}<text x="105" y="34" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${sx(i18n('Sommaire'))}</text>${list.slice(0, 34).map((x, i) => `<text x="28" y="${50 + i * 6.8}" font-size="4.4">${sx(x.title)}</text><text x="182" y="${50 + i * 6.8}" text-anchor="end" font-size="4.4">${i + 3}</text>`).join('')}`);
            const rec = (x, i) => { const ing = String(x.data?.ingredients || '').split(/\n+/).map(s => s.trim()).filter(Boolean).slice(0, 18), w = who(x.data?.from), steps = H().wrap(x.body || '', 62).slice(0, ing.length > 10 ? 18 : 26), story = H().wrap(x.data?.story || '', 70).slice(0, 5);
                return H().a4(`${frame}<text x="105" y="32" text-anchor="middle" font-size="9" font-weight="700" fill="${ink}">${sx(x.title)}</text><text x="105" y="41" text-anchor="middle" font-size="4.2" font-style="italic" fill="#555">${sx([w ? i18n('La recette de {who}', {who: w}) : '', x.data?.serves || ''].filter(Boolean).join(' · '))}</text>
                    ${ing.length ? `<text x="24" y="56" font-size="5" font-weight="700" fill="${ink}">${sx(i18n('Ingrédients'))}</text>${H().lines(26, 64, ing.map(s => '• ' + s), 4, 1.35)}` : ''}
                    <text x="24" y="${ing.length ? 72 + ing.length * 5.4 : 56}" font-size="5" font-weight="700" fill="${ink}">${sx(i18n('Préparation'))}</text>${H().lines(26, (ing.length ? 80 + ing.length * 5.4 : 64), steps, 4, 1.4)}
                    ${story.length ? H().lines(26, 248, story, 3.8, 1.35, 'font-style="italic" fill="#555"') : ''}<text x="105" y="280" text-anchor="middle" font-size="3.4">${i + 3}</text>`); };
            return [cover, toc, ...list.map(rec)]; };
        const show = () => { box.querySelector('[data-rb-cover]').innerHTML = pages()[0]; }; form.addEventListener('change', show); form.addEventListener('input', () => { clearTimeout(form._s); form._s = setTimeout(show, 300); }); show();
        X.tools(box, T, [{label: i18n('🖨 Imprimer le livre mis en page'), attrs: {'data-rb-print': ''}, run: () => H().print(form.elements.title.value, pages())},
            {label: i18n('⤓ Image SVG (couverture)'), run: async () => T.download('livre-de-recettes.svg', await X.svgBlob(pages()[0]))},
            X.ro() ? null : {label: i18n('📐 Ouvrir dans la mise en page'), run: async () => T.toLayout(form.elements.title.value, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(pages()[0]))}]); }});

    /* ═════════ 📮 7. La carte postale → 🏡 du village d'origine ═════════ */
    X.enhance('carte-postale', {id: 'village-origine', icon: '🏡', title: '« Bons baisers » du village d’origine', note: 'La carte postale ancienne existait déjà. En plus : la carte du village d’où vient la famille (là où sont nés le plus d’ancêtres), avec au verso ceux qui y sont nés.', render: async (box, T) => {
        const tr = await T.tree(), vil = X.villages(T, tr);
        if (!vil.length) { box.innerHTML = T.empty(i18n('Pas encore de lieux de naissance chez les ancêtres disparus.'), {icon: '🏡'}); return; }
        box.innerHTML = `<form class="h-l23-form h-tr-noprint" data-lc-nosubmit data-vo-form><label>${esc(i18n('Le village'))}<select name="v">${vil.slice(0, 12).map((v, i) => `<option value="${i}">${esc(v.name)} (${v.people.length})</option>`).join('')}</select></label><label>${esc(i18n('Le message'))}<input name="msg" maxlength="120" value="${esc(i18n('On pense à vous, de là où tout a commencé.'))}"></label>${X.colorSlot('ink', i18n('La couleur'), '#1f4e9a')}</form><div class="h-l22-svg" data-vo-out></div>`;
        const form = box.querySelector('[data-vo-form]'); X.setup(form, 'village-origine');
        const page = () => { const v = vil[Number(form.elements.v.value) || 0], ink = X.color(form, 'ink', '#1f4e9a'), name = v.name.toUpperCase(), fs = Math.min(26, 230 / Math.max(5, name.length));
            const recto = `<rect x="31" y="20" width="148" height="105" fill="${ink}"/><rect x="34" y="23" width="142" height="99" fill="none" stroke="#fff" stroke-width="0.6"/><text x="105" y="50" text-anchor="middle" font-size="9" font-style="italic" fill="#fff">${sx(i18n('Bons baisers de'))}</text>
                <text x="105" y="${r(80 + fs / 3)}" text-anchor="middle" font-size="${r(fs)}" font-weight="900" fill="#fff" stroke="#111" stroke-width="0.6" letter-spacing="1">${sx(name)}</text><text x="105" y="112" text-anchor="middle" font-size="4" fill="#fff">${sx(i18n('Le village d’origine de la famille'))}</text>`;
            const born = v.people.slice(0, 9).map(p => `${T.name(p)} (${T.life(p)})`);
            const verso = `<rect x="31" y="160" width="148" height="105" fill="#fff" stroke="#111" stroke-width="0.4"/><line x1="105" y1="168" x2="105" y2="257" stroke="#999" stroke-width="0.3"/>${H().lines(36, 172, H().wrap(form.elements.msg.value, 32).slice(0, 5), 4.2, 1.35, 'font-style="italic"')}
                <text x="36" y="210" font-size="3.6" font-weight="700">${sx(i18n('Ici sont nés :'))}</text>${H().lines(36, 216, born, 2.9, 1.3)}${H().stampSvg(T, null, v.name, '1', String(YEAR), 152, 165, 22, 27)}${[0, 1, 2, 3].map(i => `<line x1="110" y1="${222 + i * 9}" x2="174" y2="${222 + i * 9}" stroke="#999" stroke-width="0.3"/>`).join('')}`;
            return H().a4(`${recto}<line x1="10" y1="142" x2="200" y2="142" stroke="#bbb" stroke-width="0.3" stroke-dasharray="2 1.5"/>${verso}<text x="105" y="285" text-anchor="middle" font-size="3" fill="#777">${sx(i18n('Découpe le recto et le verso, colle-les dos à dos.'))}</text>`); };
        const show = () => { box.querySelector('[data-vo-out]').innerHTML = page(); }; form.addEventListener('change', show); form.addEventListener('input', () => { clearTimeout(form._s); form._s = setTimeout(show, 300); }); show();
        X.tools(box, T, [{label: i18n('🖨 Imprimer'), attrs: {'data-vo-print': ''}, run: () => H().print(i18n('« Bons baisers » du village d’origine'), [page()])}, {label: i18n('⤓ Image SVG'), run: async () => T.download('bons-baisers.svg', await X.svgBlob(page()))}]); }});

    /* ═════════ ✉️ 8. Lettres aux descendants → ⏳ une lettre à ouvrir dans 10 ans ═════════ */
    X.enhance('lettres', {id: 'capsule-10-ans', icon: '⏳', title: 'Une lettre à ouvrir dans 10 ans', note: 'La capsule temporelle existait déjà (Lettres aux descendants). En plus : la lettre « dans 10 ans » en deux clics, et l’enveloppe à imprimer pour une vraie boîte.', render: async (box, T) => {
        const d = new Date(); d.setFullYear(d.getFullYear() + 10); const open = new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), openTxt = T.dateFr(open);
        if (X.ro()) { box.innerHTML = `<p class="h-l21-note">${esc(i18n('En consultation, on ne peut pas écrire de lettre.'))}</p>`; return; }
        box.innerHTML = `<form class="h-l23-form h-tr-noprint" data-lc-nosubmit data-cap-form><label>${esc(i18n('Pour qui'))}<input name="to" maxlength="80" placeholder="${esc(i18n('Pour les enfants de la famille'))}"></label><label>${esc(i18n('De la part de'))}<input name="from" maxlength="80"></label>
            <label style="flex:1 1 100%">${esc(i18n('La lettre'))}<textarea name="body" rows="6" maxlength="6000" placeholder="${esc(i18n('Aujourd’hui, à la maison…'))}"></textarea></label></form><p class="h-l21-note">${esc(i18n('Elle s’ouvrira le {date}.', {date: openTxt}))}</p>`;
        const form = box.querySelector('[data-cap-form]'), el = form.elements;
        const pages = () => { const env = H().a4(`<rect x="38" y="50" width="220" height="110" fill="#fbf5ea" stroke="#111" stroke-width="0.6"/><path d="M38,50 L148,112 L258,50" fill="none" stroke="#111" stroke-width="0.4"/><text x="148" y="132" text-anchor="middle" font-size="9" font-weight="700">${sx(i18n('À ouvrir le {date}', {date: openTxt}))}</text><text x="148" y="145" text-anchor="middle" font-size="5" font-style="italic">${sx(el.to.value)}</text><text x="148" y="190" text-anchor="middle" font-size="3.4" fill="#777">${sx(i18n('Découpe l’enveloppe, glisse la lettre dedans, et ferme-la.'))}</text>`, true);
            const letter = H().a4(`<text x="24" y="30" font-size="4.4" fill="#555">${sx(i18n('Écrite le {date}', {date: T.dateFr(new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10))}))}</text><text x="24" y="42" font-size="6" font-weight="700">${sx(el.to.value)}</text>${H().lines(24, 56, H().wrap(el.body.value, 78).slice(0, 44), 4.4, 1.4)}<text x="186" y="280" text-anchor="end" font-size="5" font-style="italic">${sx(el.from.value)}</text>`);
            return [env, letter]; };
        X.tools(box, T, [{label: i18n('🔒 Sceller jusqu’au {date}', {date: openTxt}), primary: true, attrs: {'data-cap-seal': ''}, run: async () => {
            if (!el.body.value.trim()) return T.fail(el.body, i18n('Écris la lettre.'));
            const res = await T.save({kind: 'letter', title: i18n('À ouvrir dans 10 ans'), body: el.body.value.trim(), open_at: open, data: {from: el.from.value.trim(), to: el.to.value.trim(), when: 'date', for_person: null, age: null, media: [], occasion: ''}});
            const id = Number((res?.result || res)?.id) || 0; el.body.value = '';
            if (id && A().undoToast) A().undoToast(i18n('Lettre scellée jusqu’au {date}.', {date: openTxt}), {undo: async () => { await T.post('tresor_write', {op: 'delete', id}); ext.tresors.open('lettres'); }}); else T.toast(i18n('Lettre scellée jusqu’au {date}.', {date: openTxt}), 'success');
            ext.tresors.open('lettres'); }},
            {label: i18n('🖨 L’enveloppe'), attrs: {'data-cap-print': ''}, run: () => H().print(i18n('À ouvrir dans 10 ans'), [pages()[0]], true)},
            {label: i18n('🖨 La lettre'), run: () => H().print(i18n('À ouvrir dans 10 ans'), [pages()[1]])}]); }});

    /* ═════════ 🧩 10. Le puzzle → jouer à l'écran ═════════ */
    X.enhance('puzzle-imprimable', {id: 'puzzle-ecran', icon: '🧩', title: 'Jouer ici, à l’écran', note: 'Le puzzle existait déjà (à imprimer, et dans 🎲 Jeux). En plus : un puzzle rapide ici, avec un portrait d’ancêtre disparu : touche deux pièces pour les échanger.', render: async (box, T) => {
        const tr = await T.tree(), list = tr.people.filter(p => H().safe(p) && p.portrait);
        if (!list.length) { box.innerHTML = T.empty(i18n('Aucun portrait d’ancêtre disparu pour l’instant.'), {icon: '🧩'}); return; }
        box.innerHTML = `<form class="h-l23-form h-tr-noprint" data-lc-nosubmit data-pz-form><label>${esc(i18n('Le portrait'))}<select name="who">${H().personOptions(T, list, list[0].id)}</select></label><label>${esc(i18n('Pièces', {ctx: 'pieces'}))}<select name="n"><option value="3">3 × 3</option><option value="4">4 × 4</option><option value="5">5 × 5</option></select></label></form><p data-pz-msg aria-live="polite"></p><div class="h-l23-pz" data-pz-grid></div>`;
        const form = box.querySelector('[data-pz-form]'), grid = box.querySelector('[data-pz-grid]'), msg = box.querySelector('[data-pz-msg]'); let order = [], sel = -1, moves = 0, n = 3;
        const draw = () => { const p = tr.byId.get(Number(form.elements.who.value)) || list[0], url = T.portraitUrl(p), done = order.every((v, i) => v === i);
            grid.style.gridTemplateColumns = `repeat(${n},1fr)`;
            grid.innerHTML = order.map((v, i) => `<button type="button" data-pz="${i}" aria-pressed="${sel === i}" aria-label="${esc(i18n('Pièce {n}', {n: String(i + 1)}))}" style="background-image:url('${esc(url)}');background-size:${n * 100}% ${n * 100}%;background-position:${(v % n) / (n - 1) * 100}% ${Math.floor(v / n) / (n - 1) * 100}%"></button>`).join('');
            msg.textContent = done && moves ? i18n('Bravo ! Le portrait de {name}, en {n} coups.', {name: T.name(p), n: String(moves)}) : i18n('Coups : {n}', {n: String(moves)}); };
        const start = () => { n = Number(form.elements.n.value) || 3; const R = T.rng(Date.now() % 100000); do { order = shuffle([...Array(n * n).keys()], R); } while (order.every((v, i) => v === i)); sel = -1; moves = 0; draw(); };
        grid.addEventListener('click', e => { const b = e.target.closest('[data-pz]'); if (!b) return; const i = Number(b.dataset.pz); if (sel < 0) { sel = i; draw(); return; } if (sel !== i) { [order[sel], order[i]] = [order[i], order[sel]]; moves++; } sel = -1; draw(); });
        form.addEventListener('change', start); X.tools(box, T, [{label: i18n('🔀 Mélanger'), run: start}]); start(); }});

    /* ═════════ 🛡️ 12. Le blason → 🎲 mon blason inventé ═════════ */
    const TINCT = [['#e8b923', 'm'], ['#f4f4f4', 'm'], ['#c0392b', 'c'], ['#1f5fa8', 'c'], ['#2e7d32', 'c'], ['#222222', 'c'], ['#7b3f8c', 'c']];
    const CHARGES = {etoile: (cx, cy, s, c) => { let d = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? s * 0.42 : s; d += `${i ? 'L' : 'M'}${r(cx + Math.cos(a) * rr)},${r(cy + Math.sin(a) * rr)}`; } return `<path d="${d}Z" fill="${c}" stroke="#111" stroke-width="0.8"/>`; },
        besant: (cx, cy, s, c) => `<circle cx="${cx}" cy="${cy}" r="${r(s * 0.8)}" fill="${c}" stroke="#111" stroke-width="0.8"/>`,
        losange: (cx, cy, s, c) => `<path d="M${cx},${r(cy - s)} L${r(cx + s * 0.7)},${cy} L${cx},${r(cy + s)} L${r(cx - s * 0.7)},${cy}Z" fill="${c}" stroke="#111" stroke-width="0.8"/>`,
        coeur: (cx, cy, s, c) => `<path transform="translate(${cx} ${cy}) scale(${r(s / 4)})" d="M0,3.4 C-5,-0.6 -3,-4.4 0,-2 C3,-4.4 5,-0.6 0,3.4Z" fill="${c}" stroke="#111" stroke-width="${r(3.2 / s)}"/>`,
        arbre: (cx, cy, s, c) => `<g fill="${c}" stroke="#111" stroke-width="0.8"><rect x="${r(cx - s * 0.12)}" y="${r(cy + s * 0.1)}" width="${r(s * 0.24)}" height="${r(s * 0.8)}"/><circle cx="${cx}" cy="${r(cy - s * 0.25)}" r="${r(s * 0.6)}"/></g>`,
        tour: (cx, cy, s, c) => `<path d="M${r(cx - s * 0.5)},${r(cy + s)} L${r(cx - s * 0.5)},${r(cy - s * 0.6)} h${r(s * 0.25)} v${r(s * 0.25)} h${r(s * 0.25)} v${r(-s * 0.25)} h${r(s * 0.25)} v${r(s * 0.25)} h${r(s * 0.25)} v${r(-s * 0.25)} L${r(cx + s * 0.5)},${r(cy + s)}Z" fill="${c}" stroke="#111" stroke-width="0.8"/>`};
    X.inventedBlazon = seed => { const R = ext.tresors.T.rng(seed), metals = TINCT.filter(t => t[1] === 'm'), colors = TINCT.filter(t => t[1] === 'c'), pick = l => l[Math.floor(R() * l.length)][0];
        const field = R() < 0.5 ? pick(metals) : pick(colors), other = TINCT.find(t => t[0] === field)[1] === 'm' ? pick(colors) : pick(metals);
        return {part: ['plein', 'parti', 'coupe', 'tranche', 'ecartele', 'bande', 'chevron', 'fasce'][Math.floor(R() * 8)], field, other, charge: Object.keys(CHARGES)[Math.floor(R() * 6)], n: [1, 1, 3][Math.floor(R() * 3)]}; };
    let shN = 0; // un id de découpe par blason : six blasons inventés côte à côte ne doivent pas partager « l23sh »
    X.blazonSvg = (b, label) => { const sh = `l23sh${++shN}`, shield = 'M10,8 H110 V70 C110,108 60,128 60,128 C60,128 10,108 10,70Z', P = {
            plein: '', parti: `<rect x="60" y="0" width="60" height="140" fill="${b.other}"/>`, coupe: `<rect x="0" y="62" width="120" height="80" fill="${b.other}"/>`, tranche: `<path d="M10,8 L110,128 L10,128Z" fill="${b.other}"/>`,
            ecartele: `<rect x="60" y="0" width="60" height="62" fill="${b.other}"/><rect x="0" y="62" width="60" height="80" fill="${b.other}"/>`, bande: `<path d="M10,8 L32,8 L110,100 L110,124 Z" fill="${b.other}"/>`,
            chevron: `<path d="M10,96 L60,46 L110,96 L110,118 L60,68 L10,118Z" fill="${b.other}"/>`, fasce: `<rect x="0" y="52" width="120" height="22" fill="${b.other}"/>`}[b.part];
        const cc = b.part === 'plein' || b.part === 'fasce' || b.part === 'chevron' ? b.other : b.field === '#222222' ? '#e8b923' : '#222222', pos = b.n === 3 ? [[38, 34], [82, 34], [60, 90]] : [[60, 62]], s = b.n === 3 ? 11 : 22;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150" font-family="Georgia,serif"><defs><clipPath id="${sh}"><path d="${shield}"/></clipPath></defs><rect width="120" height="150" fill="#fff"/><g clip-path="url(#${sh})"><rect width="120" height="140" fill="${b.field}"/>${P}${pos.map(([x, y]) => CHARGES[b.charge](x, y, s, cc)).join('')}</g><path d="${shield}" fill="none" stroke="#111" stroke-width="2"/><text x="60" y="142" text-anchor="middle" font-size="7" font-weight="700">${sx(label)}</text><text x="60" y="149" text-anchor="middle" font-size="4" fill="#666">${sx(i18n('Blason inventé, de fantaisie'))}</text></svg>`; };
    X.enhance('blason', {id: 'blason-invente', icon: '🎲', title: 'Mon blason inventé', note: 'Le blason de la famille existait déjà. En plus : des idées de blason inventé, avec des formes et des couleurs simples — jamais une vraie armoirie copiée. Touche celui qui te plaît.', render: async (box, T) => {
        const tr = await T.tree(), fam = (H().startSafe(T, tr)?.last || 'MAZAUD').toUpperCase(); let seed = Number(X.pref('blason-invente').seed) || 1, chosen = 0;
        const draw = () => { const bs = Array.from({length: 6}, (_, i) => X.inventedBlazon(seed * 7 + i));
            box.innerHTML = `<div class="h-l22-cards" style="grid-template-columns:repeat(auto-fill,minmax(min(45%,130px),1fr))">${bs.map((b, i) => `<button type="button" class="h-l22-chip" data-bl-pick="${i}" aria-pressed="${i === chosen}" style="padding:4px">${X.blazonSvg(b, fam)}</button>`).join('')}</div>`;
            const svg = () => X.blazonSvg(bs[chosen], fam);
            X.tools(box, T, [{label: i18n('🎲 D’autres idées'), run: () => { const old = seed; seed = Date.now() % 100000; chosen = 0; X.setPref('blason-invente', {seed}); draw(); if (A().undoToast) A().undoToast(i18n('D’autres idées de blason.'), {undo: () => { seed = old; X.setPref('blason-invente', {seed}); draw(); }}); }},
                {label: i18n('🖨 Imprimer'), attrs: {'data-bl-print': ''}, run: () => H().print(i18n('Mon blason inventé'), [H().a4(`<g transform="translate(25 40) scale(1.333)">${svg().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')}</g>`)])},
                {label: i18n('⤓ Image SVG'), run: () => T.download('blason-invente.svg', new Blob([svg()], {type: 'image/svg+xml'}))}]); };
        box.addEventListener('click', e => { const b = e.target.closest('[data-bl-pick]'); if (!b) return; chosen = Number(b.dataset.blPick); box.querySelectorAll('[data-bl-pick]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
        draw(); }});

    /* ═════════ 🌿 13. L'herbier → 🏡 par village d'origine ═════════ */
    X.enhance('herbier', {id: 'herbier-villages', icon: '🏡', title: 'Les plantes des villages d’origine', note: 'L’herbier existait déjà. En plus : village par village, les plantes déjà reliées dans l’app, et le lien ↗ vers les espèces observées dans la commune (Inventaire national du patrimoine naturel) — rien n’est recopié.', render: async (box, T) => {
        const tr = await T.tree(), vil = X.villages(T, tr).slice(0, 15);
        if (!vil.length) { box.innerHTML = T.empty(i18n('Pas encore de lieux de naissance chez les ancêtres disparus.'), {icon: '🏡'}); return; }
        const [ins, plants] = await Promise.all([X.get(T, 'insee').then(x => x.rows || []).catch(() => []), T.api('esp_plants').then(x => x.rows || []).catch(() => [])]), code = new Map(ins.map(x => [x.id, x.insee]));
        const rows = vil.map(v => ({v, insee: code.get(v.id) || '', plants: plants.filter(p => p.place_name && H().fold(X.short(p.place_name)) === H().fold(v.name)).map(p => p.label)}));
        box.innerHTML = `<ul class="h-l21-list" data-hv-list>${rows.map(x => `<li><b>${esc(x.v.name)}</b> <small>· ${esc(T.pl(x.v.people.length, i18n('ancêtre'), i18n('ancêtres')))}</small><br>${x.plants.length ? `🌱 ${esc(x.plants.join(', '))}<br>` : `${window.LCNDA_APP.empty(i18n('Aucune plante reliée à ce village pour l’instant.'))}`}${x.insee ? H().src(`https://inpn.mnhn.fr/collTerr/commune/${encodeURIComponent(x.insee)}`, i18n('Les espèces de la commune (INPN)')) : `<small>${esc(i18n('Code commune inconnu : pas de lien.'))}</small>`}</li>`).join('')}</ul>`;
        X.tools(box, T, [{label: i18n('🖨 Imprimer'), run: () => T.printNode(i18n('Les plantes des villages d’origine'), box.querySelector('[data-hv-list]'))},
            {label: i18n('⤓ Tableau (CSV)'), run: () => T.download('plantes-des-villages.csv', L22().csv([[i18n('Village'), i18n('Ancêtres'), i18n('Plantes'), i18n('Lien')], ...rows.map(x => [x.v.name, x.v.people.length, x.plants.join(', '), x.insee ? `https://inpn.mnhn.fr/collTerr/commune/${x.insee}` : ''])]))}]); }});

    /* ═════════ 🎯 14. Le bingo de la cousinade → 🎱 le bingo des réunions ═════════ */
    X.bingoPool = (T, tr) => { const s = new Set(); tr.people.filter(H().play).forEach(p => { if (X.first(p)) s.add(X.first(p)); const v = X.short(T.place(tr, p.bplace)); if (v) s.add(v); if (p.occ) s.add(String(p.occ).split(/[,;(]/)[0].trim().slice(0, 22)); }); return [...s]; };
    X.enhance('bingo-cousinade', {id: 'bingo-reunions', icon: '🎱', title: 'Le bingo des réunions de famille', note: 'Le bingo « Trouve quelqu’un qui… » existait déjà. En plus : un vrai bingo à tirage — prénoms, villages et métiers des ancêtres —, l’animateur tire au sort ici (↶ Annuler un tirage), chacun coche sa grille.', render: async (box, T) => {
        const tr = await T.tree(), pool = X.bingoPool(T, tr);
        if (pool.length < 25) { box.innerHTML = T.empty(i18n('Il faut au moins 25 prénoms, villages ou métiers chez les ancêtres disparus.'), {icon: '🎱'}); return; }
        let drawn = [];
        const card = seed => { const R = T.rng(seed), l = shuffle(pool, R).slice(0, 24); l.splice(12, 0, '★'); return l; };
        const draw = () => { const last = drawn[drawn.length - 1];
            box.innerHTML = `<p class="h-l23-big" data-bg-last aria-live="polite">${esc(last || i18n('Pas encore de tirage.'))}</p><p class="h-l21-note">${esc(i18n('Tirés : {n} sur {t}', {n: String(drawn.length), t: String(pool.length)}))}</p><div class="h-l22-chips">${drawn.slice().reverse().map(w => `<span class="h-l22-tag">${esc(w)}</span>`).join('')}</div>`;
            X.tools(box, T, [{label: i18n('🎲 Tirer'), primary: true, attrs: {'data-bg-draw': ''}, run: () => { const left = pool.filter(w => !drawn.includes(w)); if (!left.length) return T.toast(i18n('Tout est tiré !')); const w = left[Math.floor(Math.random() * left.length)]; drawn.push(w); draw();
                if (A().undoToast) A().undoToast(i18n('Tiré : {w}', {w}), {undo: () => { drawn = drawn.filter(x => x !== w); draw(); }}); }},
                {label: i18n('↺ Nouvelle partie'), run: () => { const old = drawn; drawn = []; draw(); if (A().undoToast && old.length) A().undoToast(i18n('Nouvelle partie.'), {undo: () => { drawn = old; draw(); }}); }},
                {label: i18n('🖨 Les grilles (6) et la liste de l’animateur'), attrs: {'data-bg-print': ''}, run: () => { const grid = (c, y, n) => `<text x="105" y="${y + 8}" text-anchor="middle" font-size="7" font-weight="800">${sx(i18n('Bingo de la famille'))} · ${n}</text>${c.map((t, k) => { const x0 = 25 + (k % 5) * 32, y0 = y + 13 + Math.floor(k / 5) * 22; return `<rect x="${x0}" y="${y0}" width="32" height="22" fill="${k === 12 ? '#fff2b3' : '#fff'}" stroke="#111" stroke-width="0.5"/>${H().lines(x0 + 16, y0 + 10, H().wrap(t, 13).slice(0, 2), 3.2, 1.2, 'text-anchor="middle"')}`; }).join('')}`;
                    const pages = [0, 1, 2].map(pg => H().a4(grid(card(500 + pg * 2), 12, pg * 2 + 1) + grid(card(501 + pg * 2), 152, pg * 2 + 2)));
                    pages.push(H().a4(`<text x="105" y="20" text-anchor="middle" font-size="7" font-weight="700">${sx(i18n('La liste de l’animateur'))}</text>${H().lines(20, 32, pool.map(w => '☐ ' + w), 3.6, 1.3)}`));
                    H().print(i18n('Le bingo des réunions de famille'), pages); }}]); };
        draw(); }});

    /* ═════════ 🎫 15. Le timbre → la planche des ancêtres ═════════ */
    X.enhance('timbre-famille', {id: 'timbres-ancetres', icon: '🎫', title: 'La planche des timbres de nos ancêtres', note: 'Le timbre de la famille existait déjà (un seul timbre répété). En plus : une planche où chaque timbre imaginaire montre un ancêtre disparu différent, toujours « sans valeur postale ».', render: async (box, T) => {
        const tr = await T.tree(), list = X.lineage(T, tr, 10).map(x => x.p).sort((a, b) => (b.portrait ? 1 : 0) - (a.portrait ? 1 : 0)).slice(0, 20);
        if (!list.length) { box.innerHTML = T.empty(i18n('Pas encore d’ancêtre disparu.'), {icon: '🎫'}); return; }
        const page = () => H().a4(`<text x="105" y="12" text-anchor="middle" font-size="5" font-weight="700">${sx(i18n('Les timbres de nos ancêtres'))}</text>${list.map((p, k) => H().stampSvg(T, p, `${X.first(p)} ${p.last || ''}`.trim(), p.by ? String(p.by) : '', T.life(p), 16 + (k % 4) * 46, 20 + Math.floor(k / 4) * 54)).join('')}<text x="105" y="292" text-anchor="middle" font-size="3.4" fill="#9b1c1c">${sx(i18n(H().FANTASY))}</text>`);
        box.innerHTML = `<div class="h-l22-svg" data-ta-out>${page()}</div>`;
        X.tools(box, T, [{label: i18n('🖨 Imprimer'), attrs: {'data-ta-print': ''}, run: () => H().print(i18n('Les timbres de nos ancêtres'), [page()])}, {label: i18n('⤓ Image SVG'), run: async () => T.download('timbres-ancetres.svg', await X.svgBlob(page()))}]); }});

    /* ═════════ 💌 18. Les cartes de vœux → 🌳 avec l'arbre ═════════ */
    X.treeArt = (T, tr, cx, base, R0, ink, leaf) => { const st = H().startSafe(T, tr); if (!st) return ''; const anc = [{p: st, gen: 0}, ...T.ancestors(tr, st.id, 3).map(a => ({p: tr.byId.get(a.id), gen: a.gen}))].filter(x => H().safe(x.p));
        let s = `<path d="M${cx - 5},${base} Q${cx - 2},${base - 25} ${cx - 2},${base - 45} L${cx + 2},${base - 45} Q${cx + 2},${base - 25} ${cx + 5},${base}Z" fill="${ink}"/>`;
        [1, 2, 3].forEach(g => { const l = anc.filter(x => x.gen === g); l.forEach((x, i) => { const a = Math.PI * (1.1 + 0.8 * (l.length < 2 ? 0.5 : i / (l.length - 1))), rr = R0 * (0.35 + g * 0.2), px = cx + Math.cos(a) * rr, py = base - 45 + Math.sin(a) * rr * 0.9;
            s += `<line x1="${cx}" y1="${base - 45}" x2="${r(px)}" y2="${r(py)}" stroke="${ink}" stroke-width="${r(1.6 / g)}"/><ellipse cx="${r(px)}" cy="${r(py)}" rx="${r(Math.max(7, X.first(x.p).length * 1.25))}" ry="3.8" fill="${leaf}"/><text x="${r(px)}" y="${r(py + 1.2)}" text-anchor="middle" font-size="3.2" fill="#fff">${sx(X.first(x.p))}</text>`; }); });
        const z = anc.find(x => x.gen === 0); if (z) s += `<text x="${cx}" y="${base + 6}" text-anchor="middle" font-size="4" font-weight="700" fill="${ink}">${sx(X.first(z.p))}</text>`;
        return s; };
    X.enhance('cartes-voeux', {id: 'voeux-arbre', icon: '🌳', title: 'La carte de vœux avec l’arbre', note: 'Les cartes de vœux existaient déjà. En plus : une carte à plier avec l’arbre des ancêtres disparus en feuilles, et le message à l’intérieur.', render: async (box, T) => {
        const tr = await T.tree(), fam = (H().startSafe(T, tr)?.last || 'MAZAUD').toUpperCase();
        if (!H().startSafe(T, tr)) { box.innerHTML = T.empty(i18n('Pas encore d’ancêtre disparu.'), {icon: '🌳'}); return; }
        box.innerHTML = `<form class="h-l23-form h-tr-noprint" data-lc-nosubmit data-va-form><label>${esc(i18n('Le titre'))}<input name="title" maxlength="30" value="${esc(i18n('Meilleurs vœux'))}"></label><label>${esc(i18n('L’année'))}<input name="year" type="number" value="${YEAR + 1}" style="width:6em"></label><label style="flex:1 1 220px">${esc(i18n('Le message'))}<input name="msg" maxlength="160" value="${esc(i18n('Que la nouvelle année fasse pousser de belles branches.'))}"></label>${X.colorSlot('ink', i18n('Le tronc'), '#6d4c41')}${X.colorSlot('leaf', i18n('Les feuilles'), '#1e6b3a')}</form><div class="h-l22-svg" data-va-out></div>`;
        const form = box.querySelector('[data-va-form]'); X.setup(form, 'voeux-arbre');
        const pages = () => { const ink = X.color(form, 'ink', '#6d4c41'), leaf = X.color(form, 'leaf', '#1e6b3a'), e = form.elements;
            const out = H().a4(`<line x1="148.5" y1="0" x2="148.5" y2="210" stroke="#ccc" stroke-width="0.3" stroke-dasharray="2 1.5"/><text x="74" y="190" text-anchor="middle" font-size="3.6" fill="#555">${sx(i18n('La famille {name} · {year}', {name: fam, year: e.year.value}))}</text>
                <text x="223" y="30" text-anchor="middle" font-size="11" font-weight="700" fill="${ink}">${sx(e.title.value)}</text><text x="223" y="40" text-anchor="middle" font-size="7" fill="${leaf}">${sx(e.year.value)}</text>${X.treeArt(T, tr, 223, 185, 70, ink, leaf)}`, true);
            const inside = H().a4(`<line x1="148.5" y1="0" x2="148.5" y2="210" stroke="#ccc" stroke-width="0.3" stroke-dasharray="2 1.5"/>${H().lines(223, 90, H().wrap(e.msg.value, 34).slice(0, 6), 5.4, 1.4, `text-anchor="middle" font-style="italic" fill="${ink}"`)}<text x="223" y="150" text-anchor="middle" font-size="5" font-weight="700">${sx(i18n('La famille {name}', {name: fam}))}</text>`, true);
            return [out, inside]; };
        const show = () => { box.querySelector('[data-va-out]').innerHTML = pages()[0]; }; form.addEventListener('change', show); form.addEventListener('input', () => { clearTimeout(form._s); form._s = setTimeout(show, 300); }); show();
        X.tools(box, T, [{label: i18n('🖨 Imprimer (recto verso)'), attrs: {'data-va-print': ''}, run: () => H().print(i18n('La carte de vœux avec l’arbre'), pages(), true)}, {label: i18n('⤓ Image SVG'), run: async () => T.download('carte-voeux-arbre.svg', await X.svgBlob(pages()[0]))}]); }});

    /* ═════════ 💡 19. « Le saviez-vous ? » → à l'ouverture de l'app (désactivé par défaut) ═════════ */
    X.enhance('saviez-vous', {id: 'saviez-ouverture', icon: '🚪', title: 'Un fait à l’ouverture de l’app', note: '« Le saviez-vous ? » existait déjà (ici et en widget). En plus, si tu le veux : un petit fait tiré de l’arbre, une fois, quand l’app s’ouvre. Désactivé au départ.', render: async box => {
        const on = X.pref('saviez-vous').boot === true;
        if (X.ro()) { box.innerHTML = `<p class="h-l21-note">${esc(i18n(on ? 'Un fait s’affiche à l’ouverture de l’app.' : 'Rien ne s’affiche à l’ouverture de l’app.'))}</p>`; return; }
        box.innerHTML = `<label class="checkbox-line"><input type="checkbox" data-sv-boot ${on ? 'checked' : ''}> ${esc(i18n('Montrer un fait à l’ouverture de l’app'))}</label>`;
        box.querySelector('[data-sv-boot]').addEventListener('change', e => X.setPref('saviez-vous', {boot: e.target.checked})); }});
    X.bootFact = async () => {
        if (X.pref('saviez-vous').boot !== true) return; try { if (sessionStorage.getItem('lcnda-l23-fact')) return; sessionStorage.setItem('lcnda-l23-fact', '1'); } catch (_) { return; }
        const T = ext.tresors?.T; if (!T || !ext.L21tb?.facts) return; const tr = await T.tree(), facts = await ext.L21tb.facts(T, tr); if (!facts.length) return;
        const f = facts[Math.floor(Math.random() * facts.length)]; A().toast(`💡 ${i18n('Le saviez-vous ?')} ${f.text}`, 'info'); };
    const boot = (tries = 0) => { if (window.LCNDA_APP?.state?.csrf && ext.tresors?.T) { X.bootFact().catch(() => {}); return; } if (tries < 60) setTimeout(() => boot(tries + 1), 1000); };
    setTimeout(boot, 1500); // sans attendre « load » (des images lointaines peuvent le retarder longtemps)

    const N = X.N, GOOSE_L = {pont: N('Le pont'), hotel: N('L’hôtellerie'), puits: N('Le puits'), laby: N('Le labyrinthe'), prison: N('La prison'), depart: N('Retour au départ')};
    /* ═════════ 🪿 20. Le jeu de l'oie → 🧬 le plateau des générations ═════════ */
    X.enhance('oie-imprimable', {id: 'oie-generations', icon: '🧬', title: 'Le plateau des générations', note: 'Le jeu de l’oie existait déjà (à l’écran, et à imprimer avec les événements). En plus : un plateau où l’on remonte le temps, une couleur par génération, des plus anciens ancêtres jusqu’à la case 63.', render: async (box, T) => {
        const tr = await T.tree(), lin = X.lineage(T, tr, 10, H().play).filter(x => x.p.by || x.p.dy).sort((a, b) => b.gen - a.gen || (a.p.by || 0) - (b.p.by || 0));
        if (lin.length < 4) { box.innerHTML = T.empty(i18n('Il faut au moins quatre ancêtres disparus avec des dates.'), {icon: '🧬'}); return; }
        const COL = ['#fde2e2', '#e2ecfd', '#e4f6e4', '#fff2c6', '#efe0f7', '#dff4f4', '#f6e6d6', '#eeeeee', '#fbe0ef', '#e0f0e8', '#f0f0d0'];
        const page = () => { const cw = 25, ch = 25.5, ox = 11, oy = 16, sp = H().spiral(), free = sp.filter(c => c.n > 0 && c.n < 63 && !H().GOOSE[c.n]), at = new Map(); free.forEach((c, i) => { if (i < lin.length) at.set(c.n, lin[i]); });
            let s = `<text x="148" y="11" text-anchor="middle" font-size="7" font-weight="700">${sx(i18n('Le jeu de l’oie des générations'))}</text>`;
            sp.forEach(c => { const x = ox + c.x * cw, y = oy + c.y * ch, g = H().GOOSE[c.n], e = at.get(c.n);
                s += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${g === 'oie' ? '#fff2b3' : g ? '#f6d2b0' : e ? COL[e.gen % COL.length] : c.n === 0 || c.n === 63 ? '#c9ecc9' : '#fff'}" stroke="#111" stroke-width="0.5"/><text x="${x + 1.5}" y="${y + 5}" font-size="4.5" font-weight="900">${c.n}</text>`;
                if (c.n === 0) s += `<text x="${x + cw / 2}" y="${y + 15}" text-anchor="middle" font-size="3.4" font-weight="700">${sx(i18n('Les plus anciens'))}</text>`;
                else if (c.n === 63) s += `<text x="${x + cw / 2}" y="${y + 15}" text-anchor="middle" font-size="3.4" font-weight="700">${sx(i18n('Aujourd’hui !'))}</text>`;
                else if (g === 'oie') s += `<text x="${x + cw / 2}" y="${y + 17}" text-anchor="middle" font-size="9">🪿</text>`;
                else if (g) s += `<text x="${x + cw / 2}" y="${y + 15}" text-anchor="middle" font-size="3" font-weight="700">${sx(i18n(GOOSE_L[g] || ''))}</text>`;
                else if (e) s += `<text x="${x + cw - 1.5}" y="${y + 5}" text-anchor="end" font-size="2.8" fill="#555">${sx(i18n('G{n}', {n: String(e.gen)}))}</text>${H().lines(x + 1.5, y + 10, H().wrap(T.name(e.p), 15).slice(0, 2), 2.7, 1.2, 'font-weight="700"')}<text x="${x + 1.5}" y="${y + ch - 3}" font-size="2.4" fill="#555">${sx(T.life(e.p))}</text>`; });
            const gens = [...new Set(lin.map(x => x.gen))].sort((a, b) => b - a);
            s += gens.slice(0, 10).map((g, i) => `<rect x="${12 + i * 27}" y="198" width="5" height="5" fill="${COL[g % COL.length]}" stroke="#111" stroke-width="0.3"/><text x="${19 + i * 27}" y="202.3" font-size="3">${sx(i18n('Génération {n}', {n: String(g)}))}</text>`).join('');
            return H().a4(s, true); };
        box.innerHTML = `<div class="h-l22-svg" data-og-out>${page()}</div><p class="h-l21-note">${esc(i18n('Mêmes règles que le jeu de l’oie ; sur une case d’ancêtre, dire qui c’était (grand-parent, arrière-grand-parent…) fait gagner un tour.'))}</p>`;
        X.tools(box, T, [{label: i18n('🖨 Imprimer le plateau'), attrs: {'data-og-print': ''}, run: () => H().print(i18n('Le jeu de l’oie des générations'), [page()], true)}, {label: i18n('⤓ Image SVG'), run: async () => T.download('oie-des-generations.svg', await X.svgBlob(page()))}]); }});

    /* ═════════ 🖍️ 21. Le coloriage → 🏠 nos maisons et nos villages ═════════ */
    X.enhance('coloriage-photo', {id: 'coloriage-lieux', icon: '🏠', title: 'Le coloriage de nos maisons et villages', note: 'Le coloriage d’une photo existait déjà (surtout des portraits). En plus : les maisons de l’outil Maison et les photos de lieux des médias (village, ferme, moulin, rue…). Le dessin au trait est calculé sur l’ordinateur.', render: async (box, T) => {
        const rows = await X.get(T, 'placephotos').then(x => x.rows || []).catch(() => []);
        if (!rows.length) { box.innerHTML = T.empty(i18n('Aucune photo de maison ou de village pour l’instant.'), {icon: '🏠', hint: i18n('Une photo des médias dont le titre parle d’un lieu (« La ferme de… », « Le village de… »), ou une maison de l’outil Maison.')}); return; }
        box.innerHTML = `<form class="h-l23-form h-tr-noprint" data-lc-nosubmit data-cl-form><label>${esc(i18n('La photo'))}<select name="i">${rows.map((x, i) => `<option value="${i}">${esc((x.kind === 'house' ? '🏠 ' : '🏘 ') + x.title)}</option>`).join('')}</select></label><label>${esc(i18n('Plus ou moins de traits'))}<input type="range" name="thr" min="15" max="200" value="60"></label></form><div class="h-l21-sheet" data-cl-out></div>`;
        const form = box.querySelector('[data-cl-form]'), out = box.querySelector('[data-cl-out]'); let cv = null, img = null;
        const draw = () => { if (!img || !ext.L21c?.lineArt) { out.innerHTML = T.empty(i18n('Image illisible.'), {icon: '🖍️'}); return; } cv = ext.L21c.lineArt(img, {thr: Number(form.elements.thr.value), thick: 2}); cv.style.cssText = 'width:100%;height:auto;display:block'; out.innerHTML = ''; out.appendChild(cv); };
        const load = async () => { img = await loadImg(rows[Number(form.elements.i.value) || 0].src).catch(() => null); draw(); };
        form.addEventListener('change', e => { if (e.target.name === 'i') load(); else draw(); });
        X.tools(box, T, [{label: i18n('🖨 Imprimer'), attrs: {'data-cl-print': ''}, run: () => { if (cv) ext.tresorPrint(i18n('Coloriage'), '@page{size:A4;margin:10mm}img{width:100%;height:auto;max-height:270mm;object-fit:contain}', `<img src="${cv.toDataURL('image/png')}" alt="">`); }},
            {label: i18n('⤓ Le coloriage (PNG)'), run: async () => { if (cv) T.download('coloriage-maison.png', await T.canvasPng(cv)); }}]);
        await load(); }});

    /* ═════════ 🗓️ 23. La frise murale → 🧱 une bande A4 par génération ═════════ */
    X.enhance('frise-geante', {id: 'frise-generations', icon: '🧱', title: 'Une bande A4 par génération', note: 'La frise murale en bandes A4 existait déjà (les vies sur une très longue frise). En plus : une bande par génération, avec les portraits, à coller les unes sous les autres : les plus anciens en haut.', render: async (box, T) => {
        const tr = await T.tree(), lin = X.lineage(T, tr, 8); const gens = [...new Set(lin.map(x => x.gen))].sort((a, b) => b - a);
        if (!lin.length) { box.innerHTML = T.empty(i18n('Pas encore d’ancêtre disparu.'), {icon: '🧱'}); return; }
        const pages = () => gens.flatMap(g => { const l = lin.filter(x => x.gen === g).map(x => x.p).sort((a, b) => (a.by || 0) - (b.by || 0)), out = [];
            for (let i = 0; i < l.length; i += 8) out.push(H().a4(`<rect x="0" y="0" width="297" height="16" fill="#1f4e9a"/><text x="10" y="11" font-size="7" font-weight="700" fill="#fff">${sx(i18n('Génération {n}', {n: String(g)}))}</text><text x="287" y="11" text-anchor="end" font-size="4" fill="#fff">${sx(T.pl(l.length, i18n('ancêtre'), i18n('ancêtres')))}</text>
                ${l.slice(i, i + 8).map((p, k) => { const x0 = 8 + k * 35.5; return `${H().face(T, p, x0 + 3, 28, 28, 36)}${H().lines(x0 + 17, 74, H().wrap(T.name(p), 16).slice(0, 3), 3.4, 1.2, 'text-anchor="middle" font-weight="700"')}<text x="${x0 + 17}" y="92" text-anchor="middle" font-size="3" fill="#555">${sx(T.life(p))}</text><text x="${x0 + 17}" y="97" text-anchor="middle" font-size="2.6" fill="#555">${sx(X.short(T.place(tr, p.bplace)).slice(0, 20))}</text>`; }).join('')}
                <line x1="0" y1="105" x2="297" y2="105" stroke="#bbb" stroke-width="0.3" stroke-dasharray="2 1.5"/><text x="148" y="110" text-anchor="middle" font-size="3" fill="#999">${sx(i18n('Coupe ici : la bande suivante se colle dessous.'))}</text>`, true)); return out; });
        box.innerHTML = `<div class="h-l22-svg" data-fg-out>${pages()[0]}</div><p class="h-l21-note">${esc(T.pl(pages().length, i18n('bande'), i18n('bandes')))}</p>`;
        X.tools(box, T, [{label: i18n('🖨 Imprimer toutes les bandes'), attrs: {'data-fg-print': ''}, run: () => H().print(i18n('La frise des générations'), pages(), true)}, {label: i18n('⤓ Image SVG (bande 1)'), run: async () => T.download('frise-generations.svg', await X.svgBlob(pages()[0]))}]); }});

    /* ═════════ 📕 25. Le dictionnaire → 🎲 le jeu des expressions, l'export ═════════ */
    X.enhance('dictionnaire-famille', {id: 'jeu-expressions', icon: '🎲', title: 'Le jeu des expressions', note: 'Le petit dictionnaire existait déjà. En plus : deviner ce que veut dire chaque expression de la famille, et le dictionnaire en tableau (CSV).', render: async (box, T) => {
        const tr = await T.tree(), mem = await T.api('family_memories', {kind: 'expression'}).then(x => x.memories || []).catch(() => []);
        const list = mem.filter(m => (m.people || []).every( /* une expression d'un vivant ou d'une fiche confidentielle : pas ici */x => H().safe(tr.byId.get(Number(x.person?.id))))).map(m => ({word: m.title, def: m.content || '', origin: m.origin_text || '', who: (m.people || []).map(x => tr.byId.get(Number(x.person?.id))).filter(H().safe).map(p => T.name(p))})).filter(e => e.word);
        const quiz = list.filter(e => e.def);
        if (!list.length) { box.innerHTML = T.empty(i18n('Aucune expression de la famille pour l’instant'), {icon: '📕'}); return; }
        let k = 0, score = 0, order = shuffle(quiz, Math.random);
        const draw = fb => { const q = order[k];
            box.innerHTML = quiz.length < 3 ? `<p class="h-l21-note">${esc(i18n('Le jeu commence avec trois expressions qui ont un sens noté.'))}</p>` : q ? `<p class="h-l23-big">« ${esc(q.word)} »</p><p>${esc(i18n('Qu’est-ce que ça veut dire ?'))}</p><div class="h-l22-cards">${shuffle([q, ...shuffle(quiz.filter(x => x !== q), Math.random).slice(0, 2)], Math.random).map(x => `<button type="button" class="h-l22-chip" data-je-a="${esc(x.word)}">${esc(x.def)}</button>`).join('')}</div>${fb || ''}`
                : `<p class="h-l23-big">${esc(i18n('Fini ! {s} bonnes réponses sur {n}.', {s: String(score), n: String(order.length)}))}</p>${fb || ''}`;
            X.tools(box, T, [{label: i18n('🔄 Une autre partie'), run: () => { k = 0; score = 0; order = shuffle(quiz, Math.random); draw(); }},
                {label: i18n('⤓ Tableau (CSV)'), attrs: {'data-je-csv': ''}, run: () => T.download('dictionnaire-de-la-famille.csv', L22().csv([[i18n('Expression'), i18n('Ce qu’elle veut dire'), i18n('D’où elle vient'), i18n('Qui la disait')], ...list.map(e => [e.word, e.def, e.origin, e.who.join(', ')])]))}]); };
        box.addEventListener('click', e => { const b = e.target.closest('[data-je-a]'); if (!b || !order[k]) return; const good = b.dataset.jeA === order[k].word; if (good) score++; const right = order[k].def; k++;
            draw(`<p class="${good ? 'h-l21t-ok' : 'h-l21t-ko'}">${esc(good ? i18n('Bien vu !') : i18n('Raté… ça voulait dire : {def}', {def: right}))}</p>`); });
        draw(); }});
})();
