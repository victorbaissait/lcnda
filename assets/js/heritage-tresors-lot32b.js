/**
 * ✨ Trésors — lot 32 (2/2) : 📏 La frise à remettre dans l'ordre (cartes en papier) · 🤐 Les mots interdits des ancêtres ·
 * 📞 Le téléphone des générations · 🎖 Le tirage au sort du conscrit · 💐 Le livret de cérémonie (une personne disparue seulement) ·
 * ✨ les photophores (un 2e modèle de la 🏮 lanterne à silhouettes) · 🚗 Le voyage aux sources (= 📋 Circuits sur le terrain).
 * Aides : ext.L32 (heritage-tresors-lot32.js). Jeux : sans les vivants, les fiches confidentielles ni les personnes « respect » (H.play).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const F = ext.tresorFeatures = ext.tresorFeatures || [];
    ext.tresorRelated = ext.tresorRelated || {};
    const H = () => ext.L21, X = ext.L26, Z = ext.L31, W = ext.L32, A = () => window.LCNDA_APP;
    if (!X || !Z || !W) return;
    const {i18n, esc, N} = W;
    const ro = () => Z.ro();

    /** les événements datés des ancêtres disparus qu'on peut faire jouer (naissance, mariage, décès) */
    const EV = {BIRT: ['👶', N('Naissance de {name}')], MARR: ['💍', N('Mariage de {name}')], DEAT: ['🕊️', N('Décès de {name}')]};
    const events = (T, tr) => { const out = [], seen = new Set();
        tr.events.forEach(e => { const k = EV[e.tag]; if (!k || !e.y) return; let who = [];
            if (e.p) who = [tr.byId.get(e.p)]; else if (e.f) { const f = tr.families.find(x => x.id === e.f); who = f ? [f.a, f.b].filter(Boolean).map(id => tr.byId.get(id)) : []; }
            if (!who.length || !who.every(p => p && Z.dead(p))) return; const name = who.map(p => Z.first(p) || T.name(p)).join(' & ') + (who.length === 1 ? ' ' + String(who[0].last || '').toUpperCase() : '');
            const key = e.tag + name + e.y; if (seen.has(key)) return; seen.add(key);
            out.push({ic: k[0], text: i18n(k[1], {name: name.trim()}), y: e.y, place: e.place ? T.place(tr, e.place) : ''}); });
        return out.sort((a, b) => a.y - b.y); };

    /* ═════════ 📏 6. La frise à remettre dans l'ordre (des cartes en papier) ═════════ */
    async function renderFrise(host, T) {
        W.css(); const tr = await T.tree();
        W.creation(host, T, {key: 'frise-ordre',
            intro: `<p class="h-l21-note">${esc(i18n('Des cartes à découper : l’événement d’un côté, l’année au dos. On les pose sur la frise dans l’ordre, puis on retourne pour vérifier. Imprimer recto-verso, bord long.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Nombre de cartes'))}</span>${H().seg('n', [['8', '8'], ['16', '16'], ['24', '24']], '16')}</div>${Z.colorSlot('ink', i18n('La couleur'), '#8a3b12')}`,
            barExtra: `<button type="button" class="button secondary" data-l32-game>${esc(i18n('🎮 Jouer à l’écran (le jeu de la famille)'))}</button>`,
            draw: form => { const h = H(), all = events(T, tr), n = Math.min(Number(H().segVal(form, 'n')) || 16, all.length), ink = form.elements.ink?.value || '#8a3b12'; if (n < 3) return null;
                const pick = Z.shuffle(all).slice(0, n).sort((a, b) => a.y - b.y), cards = Z.shuffle(pick), W2 = 95, H2 = 64;
                const front = cards.map(c => (x, y) => `${Z.cut(x, y, W2, H2)}<text x="${x + W2 / 2}" y="${y + 20}" font-size="11" text-anchor="middle">${c.ic}</text>${h.lines(x + W2 / 2, y + 33, h.wrap(c.text, 30).slice(0, 2), 4.6, 1.2, 'text-anchor="middle" font-weight="700"')}${c.place ? `<text x="${x + W2 / 2}" y="${y + 53}" font-size="3.4" text-anchor="middle" fill="#555">${h.x(c.place)}</text>` : ''}`);
                // le dos : même place, colonnes inversées (recto-verso, bord long)
                const back = []; for (let i = 0; i < cards.length; i += 8) { const page = cards.slice(i, i + 8); page.forEach((c, k) => { back[i + (k - (k % 2)) + (1 - (k % 2))] = c; }); }
                const backs = back.map(c => (x, y) => (c ? `${Z.cut(x, y, W2, H2)}<rect x="${x + 3}" y="${y + 3}" width="${W2 - 6}" height="${H2 - 6}" fill="none" stroke="${ink}" stroke-width="0.8"/><text x="${x + W2 / 2}" y="${y + 40}" font-size="18" font-weight="700" text-anchor="middle" fill="${ink}">${c.y}</text>` : ''));
                const fr = Z.sheet(front, 2, 4, W2, H2), bk = Z.sheet(backs, 2, 4, W2, H2), pages = []; fr.forEach((p, i) => pages.push(p, bk[i]));
                const y0 = pick[0].y, y1 = pick[pick.length - 1].y; let line = `${Z.title(i18n('La frise de la famille'), 22, 8, ink, 148.5)}<line x1="20" y1="110" x2="277" y2="110" stroke="${ink}" stroke-width="1.6"/>`;
                const step = Math.max(10, Math.ceil((y1 - y0) / 8 / 10) * 10), a0 = Math.floor(y0 / step) * step, b0 = Math.max(a0 + step, Math.ceil(y1 / step) * step);
                for (let yy = a0; yy <= b0; yy += step) { const x = 20 + (yy - a0) / (b0 - a0) * 257; line += `<line x1="${h.r(x)}" y1="104" x2="${h.r(x)}" y2="116" stroke="${ink}" stroke-width="0.8"/><text x="${h.r(x)}" y="124" font-size="4" text-anchor="middle">${yy}</text>`; }
                line += Z.note(i18n('Pose les cartes au-dessus de la ligne, de la plus ancienne à la plus récente ; retourne-les pour vérifier.'), 150, 148.5);
                return {pages: [h.a4(line, true), ...pages], title: i18n('La frise à remettre dans l’ordre'), name: 'frise-ordre', layoutPage: 1}; }});
        host.addEventListener('click', e => { if (e.target.closest('[data-l32-game]')) window.LCNDA_PARTS?.openFamilyGame?.('timeline', {kinds: ['naissance', 'mariage', 'deces'], gap: '0', cards: 12, lives: 3, scope: {kind: 'all'}}); });
    }
    F.push({key: 'frise-ordre', group: 'jouer', icon: '📏', title: 'La frise à remettre dans l’ordre', desc: 'Des cartes en papier : l’événement de la famille d’un côté, l’année au dos, et la grande frise où les poser dans l’ordre. Pour jouer autour d’une table.', render: renderFrise});

    /* ═════════ 🤐 7. Les mots interdits des ancêtres ═════════ */
    const taboo = (T, tr, p) => { const w = [], fam = (tr.fams.get(p.id) || [])[0], sp = fam && tr.byId.get(fam.a === p.id ? fam.b : fam.a), kids = [...new Set(tr.kids.get(p.id) || [])].length;
        if (p.by) w.push(String(p.by)); if (p.bplace) w.push(T.place(tr, p.bplace)); if (p.occ) w.push(p.occ); if (sp && H().play(sp) && Z.first(sp)) w.push(Z.first(sp)); if (kids) w.push(i18n('{n} enfant(s)', {n: String(kids)}));
        if (p.dplace && w.length < 4) w.push(T.place(tr, p.dplace)); w.push(String(p.last || '').toUpperCase());
        return [...new Set(w.filter(Boolean))].slice(0, 4); };
    async function renderTaboo(host, T) {
        W.css(); host.classList.add('h-l24'); const tr = await T.tree(), list = Z.deadList(tr).filter(p => p.first && (p.by || p.occ || p.bplace));
        if (list.length < 3) { host.innerHTML = T.empty(i18n('Il faut au moins trois ancêtres disparus avec une date, un lieu ou un métier.'), {icon: '🤐'}); return; }
        let deck = Z.shuffle(list), i = 0, score = 0;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Fais deviner l’ancêtre sans dire son nom ni les mots interdits. Une minute par équipe ; un point par ancêtre deviné.'))}</p>
            <div class="h-l32-card" data-mi-card></div><div class="h-l32-row h-tr-noprint"><button type="button" class="button" data-mi-ok>${esc(i18n('✓ Deviné'))}</button><button type="button" class="button secondary" data-mi-skip>${esc(i18n('Passer'))}</button>
            <button type="button" class="button secondary" data-mi-go>${esc(i18n('⏱ Une minute'))}</button><b data-mi-timer>1:00</b><b data-mi-score></b></div>`;
        const card = host.querySelector('[data-mi-card]'), tm = Z.timer(host.querySelector('[data-mi-timer]'));
        const show = () => { const p = deck[i % deck.length]; card.innerHTML = `<p class="h-l32-muted">${esc(i18n('À faire deviner'))}</p><p class="h-l32-big">${esc(T.name(p))}</p><p class="h-l32-muted">${esc(i18n('Mots interdits'))}</p><p class="h-l32-q">🚫 ${taboo(T, tr, p).map(esc).join(' · ')}</p>`;
            host.querySelector('[data-mi-score]').textContent = i18n('Score : {n}', {n: String(score)}); };
        host.addEventListener('click', e => { if (e.target.closest('[data-mi-ok]')) { score++; i++; show(); } else if (e.target.closest('[data-mi-skip]')) { i++; show(); } else if (e.target.closest('[data-mi-go]')) { score = 0; tm.start(60); show(); } });
        show();
        const pages = () => { const h = H(); return Z.sheet(list.slice(0, 48).map(p => (x, y) => `${Z.cut(x, y, 95, 88)}<rect x="${x + 4}" y="${y + 4}" width="87" height="20" fill="#1f4e9a"/>${h.lines(x + 47.5, y + 13, h.wrap(T.name(p), 30).slice(0, 2), 4.8, 1.15, 'text-anchor="middle" font-weight="700" fill="#fff"')}
            <text x="${x + 47.5}" y="${y + 33}" font-size="3.4" text-anchor="middle" fill="#a11">${h.x(i18n('Mots interdits'))}</text>${taboo(T, tr, p).map((t, k) => `<text x="${x + 47.5}" y="${y + 44 + k * 9}" font-size="4.6" text-anchor="middle">${h.x(t)}</text>`).join('')}`), 2, 3, 95, 88); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les cartes (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Les mots interdits des ancêtres'), pages())}, layout: async () => Z.layout(T, i18n('Les mots interdits des ancêtres'), pages()[0])});
    }
    F.push({key: 'mots-interdits', group: 'jouer', icon: '🤐', title: 'Les mots interdits des ancêtres', desc: 'Faire deviner un ancêtre sans dire son nom ni les mots interdits (son année, son village, son métier…) : à l’écran avec le minuteur, ou en cartes à imprimer.', render: renderTaboo});

    /* ═════════ 📞 8. Le téléphone des générations ═════════ */
    const words = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean);
    /** ce qui s'est perdu en route : les mots de la phrase de départ absents à l'arrivée (<del>), et ceux inventés (<ins>) */
    W.diff = (a, b) => { const A0 = words(a), B0 = words(b), sa = new Set(A0), sb = new Set(B0);
        return {html: `${A0.map(w => (sb.has(w) ? esc(w) : `<del>${esc(w)}</del>`)).join(' ')}<br>${B0.map(w => (sa.has(w) ? esc(w) : `<ins>${esc(w)}</ins>`)).join(' ')}`, kept: A0.filter(w => sb.has(w)).length, total: A0.length}; };
    /** T.story sans les proches qu'on ne montre pas : un conjoint ou un enfant vivant, confidentiel ou « respect » n'est jamais nommé (la phrase des enfants est refaite avec les autres) */
    W.story = (T, tr, p) => { const s = T.story(tr, p), spouses = (tr.fams.get(p.id) || []).map(fa => tr.byId.get(fa.a === p.id ? fa.b : fa.a)).filter(Boolean),
            kids = [...new Set(tr.kids.get(p.id) || [])].map(k => tr.byId.get(k)).filter(Boolean), hide = [...spouses, ...kids].filter(o => !H().play(o)), ok = kids.filter(k => H().play(k));
        const names = hide.flatMap(o => [T.name(o), o.first ? String(o.first).trim() : '']).filter(x => x && x.length > 1);
        return s.flatMap(line => { if (line === s.kids) { if (!hide.some(o => kids.includes(o))) return [line]; if (!ok.length) return []; const kl = ok.map(k => k.first || T.name(k)).join(', ');
                return [ok.length === 1 ? T.g(p, 'Il a eu un enfant : {list}.', 'Elle a eu un enfant : {list}.', {list: kl}) : T.g(p, 'Il a eu {n} enfants : {list}.', 'Elle a eu {n} enfants : {list}.', {n: String(ok.length), list: kl})]; }
            return names.some(n => line.includes(n)) ? [] : [line]; }); };
    async function renderPhone(host, T) {
        W.css(); host.classList.add('h-l24'); const tr = await T.tree(), list = Z.deadList(tr).filter(p => W.story(T, tr, p).length >= 2);
        if (!list.length) { host.innerHTML = T.empty(i18n('Il faut un ancêtre disparu avec au moins deux choses connues sur sa vie.'), {icon: '📞'}); return; }
        let p = list[0];
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le premier lit la phrase en secret et la chuchote à son voisin, et ainsi de suite. Le dernier dit à voix haute ce qu’il a entendu : on compare avec la vraie histoire.'))}</p>
            <form class="h-l21-panel h-l32-form h-tr-noprint" data-lc-nosubmit data-tg-form><label>${esc(i18n('L’ancêtre'))}<select name="who">${H().personOptions(T, list, p.id)}</select></label></form>
            <div class="h-l32-card"><p class="h-l32-muted">${esc(i18n('La phrase (à lire en secret)'))}</p><p class="h-l32-q" data-tg-say hidden></p><button type="button" class="button secondary h-tr-noprint" data-tg-show>${esc(i18n('👀 Montrer la phrase'))}</button></div>
            <div class="h-l32-card h-tr-noprint"><label>${esc(i18n('Ce que le dernier a entendu'))}<textarea rows="2" maxlength="600" data-nosave data-tg-heard></textarea></label><div class="h-l32-row" style="margin-top:8px"><button type="button" class="button" data-tg-cmp>${esc(i18n('Comparer'))}</button></div><div class="h-l32-diff" data-tg-out></div></div>`;
        const say = () => W.story(T, tr, p).slice(0, 3).join(' '), el = host.querySelector('[data-tg-say]');
        const set = () => { el.textContent = say(); el.hidden = true; host.querySelector('[data-tg-out]').innerHTML = ''; };
        host.querySelector('[data-tg-form]').addEventListener('change', e => { p = tr.byId.get(Number(e.target.value)) || p; set(); });
        host.addEventListener('click', e => { if (e.target.closest('[data-tg-show]')) el.hidden = !el.hidden;
            if (e.target.closest('[data-tg-cmp]')) { const d = W.diff(say(), host.querySelector('[data-tg-heard]').value); host.querySelector('[data-tg-out]').innerHTML = `<p><b>${esc(i18n('{n} mot(s) sur {total} sont arrivés au bout.', {n: String(d.kept), total: String(d.total)}))}</b></p><p>${d.html}</p>`; } });
        set();
        const pages = () => { const h = H(), pick = Z.shuffle(list, T.rng(list.length * 7919)).slice(0, 8); return Z.sheet(pick.map(q => (x, y) => `${Z.cut(x, y, 190, 62)}<text x="${x + 6}" y="${y + 10}" font-size="4.2" font-weight="700">📞 ${h.x(T.name(q))}</text>${h.lines(x + 6, y + 20, h.wrap(W.story(T, tr, q).slice(0, 3).join(' '), 90).slice(0, 6), 4, 1.3)}`), 1, 4, 190, 62); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les phrases pour le meneur (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Le téléphone des générations'), pages())}, layout: async () => Z.layout(T, i18n('Le téléphone des générations'), pages()[0])});
    }
    F.push({key: 'telephone-generations', group: 'jouer', icon: '📞', title: 'Le téléphone des générations', desc: 'Une vraie phrase sur la vie d’un ancêtre, chuchotée de l’un à l’autre : à la fin, on compare ce qui est arrivé avec l’histoire vraie.', render: renderPhone});

    /* ═════════ 🎖 9. Le tirage au sort du conscrit ═════════ */
    const DRAW = /(?:tirage|tir[ée]|num[ée]ro(?:\s+de\s+tirage)?)\D{0,12}(\d{1,4})/i;
    W.drawNumber = d => { for (const k of ['numero_tirage', 'tirage', 'decision_conseil', 'notes_militaires', 'compris_liste']) { const m = DRAW.exec(String(d?.[k] || '')); if (m) return Number(m[1]); } return null; };
    async function renderConscrit(host, T) {
        W.css(); host.classList.add('h-l24'); const tr = await T.tree(), list = Z.deadList(tr).filter(p => p.gender === 'male' && p.by >= 1798 && p.by <= 1884);
        if (!list.length) { host.innerHTML = T.empty(i18n('Aucun ancêtre né entre 1798 et 1884 : le tirage au sort a existé de 1818 à 1905.'), {icon: '🎖'}); return; }
        let p = list[0], real = null, num = null;
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('De 1818 à 1905, les garçons de vingt ans tiraient un numéro dans une urne, à la mairie du canton : un « bon numéro » dispensait du service, un « mauvais » envoyait à l’armée pour des années.'))}</p>
            <form class="h-l21-panel h-l32-form h-tr-noprint" data-lc-nosubmit data-tc-form><label>${esc(i18n('Le conscrit'))}<select name="who">${H().personOptions(T, list, p.id)}</select></label></form>
            <div class="h-l32-card" data-tc-card></div><div class="h-l32-row h-tr-noprint"><button type="button" class="button" data-tc-draw>${esc(i18n('🎖 Tirer le numéro'))}</button></div>`;
        const card = host.querySelector('[data-tc-card]');
        const load = async () => { real = null; num = null; try { const d = await T.api('military', {id: p.id}); real = W.drawNumber(d?.data || {}); } catch (_) {} show(); };
        const show = () => { card.innerHTML = `<h4>${esc(T.name(p))}</h4><p>${esc(i18n('Classe {year} : il passe devant le conseil de révision vers {year}.', {year: String(p.by + 20)}))}</p>
            ${num != null ? `<p class="h-l32-big">${esc(i18n('N° {n}', {n: String(num)}))}</p><p>${esc(real != null ? i18n('Son vrai numéro, noté sur sa fiche.') : i18n('Un numéro tiré pour jouer : le vrai est dans le registre matricule ou la liste du tirage.'))}</p>` : `<p class="h-l32-muted">${esc(real != null ? i18n('Son vrai numéro est noté sur sa fiche : tire-le !') : i18n('Pas de numéro noté sur sa fiche : celui-ci sera pour jouer.'))}</p>`}`; };
        host.querySelector('[data-tc-form]').addEventListener('change', e => { p = tr.byId.get(Number(e.target.value)) || p; load(); });
        host.addEventListener('click', e => { if (!e.target.closest('[data-tc-draw]')) return; Z.drum(1.4); setTimeout(() => { num = real != null ? real : 1 + Math.floor(Math.random() * 150); show(); }, 1500); });
        await load();
        const pages = () => { const h = H(); return Z.sheet(list.slice(0, 16).map(q => (x, y) => `${Z.cut(x, y, 95, 64)}<rect x="${x + 4}" y="${y + 4}" width="87" height="56" fill="#f4ecd8" stroke="#111" stroke-width="0.6"/><text x="${x + 47.5}" y="${y + 14}" font-size="4.4" font-weight="700" text-anchor="middle">${h.x(i18n('Tirage au sort — classe {year}', {year: String(q.by + 20)}))}</text>
            <text x="${x + 47.5}" y="${y + 26}" font-size="4.6" text-anchor="middle">${h.x(T.name(q))}</text><text x="${x + 47.5}" y="${y + 46}" font-size="12" font-weight="700" text-anchor="middle">${h.x(i18n('N° {n}', {n: '____'}))}</text>`), 2, 4, 95, 64); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Les billets du tirage (aperçu, ⤓ PDF)'), run: () => H().print(i18n('Le tirage au sort du conscrit'), pages())}, layout: async () => Z.layout(T, i18n('Le tirage au sort du conscrit'), pages()[0])});
    }
    F.push({key: 'tirage-conscrit', group: 'decouvrir', icon: '🎖', title: 'Le tirage au sort du conscrit', desc: 'Les ancêtres de vingt ans entre 1818 et 1905 tiraient un numéro qui décidait de leur service : refais le tirage, avec le vrai numéro quand il est noté sur la fiche.', render: renderConscrit});

    /* ═════════ 💐 10. Le livret de cérémonie (une personne disparue seulement) ═════════ */
    const MOTIF = [['fleurs', N('Fleurs')], ['feuillage', N('Feuillage')], ['rien', N('Sans motif')]];
    const motif = (m, x, y, w, ink) => { if (m === 'rien') return ''; let s = '';
        for (let i = 0; i < 9; i++) { const cx = x + 8 + i * (w - 16) / 8, cy = y; s += m === 'fleurs' ? [0, 72, 144, 216, 288].map(a => `<ellipse cx="${H().r(cx + 2.2 * Math.cos(a * Math.PI / 180))}" cy="${H().r(cy + 2.2 * Math.sin(a * Math.PI / 180))}" rx="1.6" ry="1" transform="rotate(${a} ${H().r(cx + 2.2 * Math.cos(a * Math.PI / 180))} ${H().r(cy + 2.2 * Math.sin(a * Math.PI / 180))})" fill="${ink}" opacity="0.7"/>`).join('') + `<circle cx="${H().r(cx)}" cy="${cy}" r="1" fill="#c9a227"/>`
            : `<path d="M${H().r(cx - 4)},${cy} Q${H().r(cx)},${cy - 4} ${H().r(cx + 4)},${cy} Q${H().r(cx)},${cy + 4} ${H().r(cx - 4)},${cy} Z" fill="${ink}" opacity="0.6"/>`; }
        return s; };
    async function renderLivret(host, T) {
        W.css(); const tr = await T.tree(), list = tr.people.filter(p => H().safe(p) && (p.dy || p.dd));
        if (!list.length) { host.innerHTML = T.empty(i18n('Le livret se fait pour une personne disparue : aucune fiche avec une date de décès.'), {icon: '💐'}); return; }
        const st = W.pref('livret-ceremonie'), first = list.find(p => p.id === Number(st.who)) || list.slice().sort((a, b) => (b.dy || 0) - (a.dy || 0))[0];
        const def = () => [i18n('Accueil'), i18n('Un texte lu par la famille'), i18n('Une musique'), i18n('Les souvenirs'), i18n('Un dernier mot')].join('\n');
        const c = W.creation(host, T, {key: 'livret-ceremonie',
            intro: `<p class="h-l21-note">${esc(i18n('Un livret plié en deux (A5) pour la cérémonie : la couverture avec le portrait, le déroulé, un texte. Et des cartes de remerciement assorties. Le déroulé reste sur cet ordinateur.'))}</p>`,
            controls: `<label>${esc(i18n('La personne'))}<select name="who">${H().personOptions(T, list, first.id)}</select></label><div><span class="pk-lab">${esc(i18n('Le motif'))}</span>${H().seg('motif', MOTIF.map(([k, l]) => [k, i18n(l)]), 'fleurs')}</div>${Z.colorSlot('ink', i18n('La couleur'), '#4a5d3a')}
                <label class="span-2">${esc(i18n('Le déroulé (une ligne par moment)'))}<textarea name="steps" rows="5" maxlength="1200" data-nosave data-l31-keep></textarea></label><label class="span-2">${esc(i18n('Un texte ou un poème'))}<textarea name="text" rows="4" maxlength="2000" data-nosave data-l31-keep></textarea></label>`,
            barExtra: ro() ? '' : `<button type="button" class="button secondary" data-lv-ad>${esc(i18n('📰 Préparer l’avis de remerciements'))}</button>`,
            draw: form => { const h = H(), p = tr.byId.get(Number(form.elements.who.value)) || first, ink = form.elements.ink?.value || '#4a5d3a', m = H().segVal(form, 'motif') || 'fleurs';
                if (!H().safe(p)) return null; const ici = W.ici('livret', {})[p.id] || {}; if (!form._lv || form._lv !== p.id) { form._lv = p.id; form.elements.steps.value = ici.steps || def(); form.elements.text.value = ici.text || ''; }
                const steps = Z.lines(form.elements.steps.value, 12, 70), text = String(form.elements.text.value || '').slice(0, 2000);
                const cover = `${motif(m, 160, 22, 125, ink)}<rect x="168" y="34" width="109" height="78" fill="none" stroke="${ink}" stroke-width="0.6"/>${Z.face(T, p, 197.5, 40, 50, 66, {round: true})}
                    ${h.lines(222.5, 130, h.wrap(T.name(p), 28).slice(0, 2), 7, 1.2, `text-anchor="middle" font-weight="700" fill="${ink}"`)}<text x="222.5" y="152" font-size="4.6" text-anchor="middle">${h.x(T.life(p))}</text>${motif(m, 160, 190, 125, ink)}`;
                const inside = `<text x="74" y="24" font-size="6" font-weight="700" text-anchor="middle" fill="${ink}">${h.x(i18n('Le déroulé'))}</text>${steps.map((s, i) => `<text x="22" y="${40 + i * 11}" font-size="4.4">${h.x(`${i + 1}. ${s}`)}</text>`).join('')}
                    ${text ? `<line x1="168" y1="20" x2="277" y2="20" stroke="${ink}" stroke-width="0.4"/>${h.lines(222.5, 34, h.wrap(text, 44).slice(0, 26), 4, 1.4, 'text-anchor="middle" font-style="italic"')}` : `<text x="222.5" y="100" font-size="4" text-anchor="middle" fill="#777">${h.x(T.name(p))}</text>`}`;
                const fold = `<line x1="148.5" y1="0" x2="148.5" y2="210" stroke="#bbb" stroke-width="0.3" stroke-dasharray="3 2"/>`;
                const cards = Z.sheet(Array.from({length: 4}, () => (x, y) => `${Z.cut(x, y, 130, 95)}${motif(m, x, y + 10, 130, ink)}<text x="${x + 65}" y="${y + 32}" font-size="7" text-anchor="middle" font-weight="700" fill="${ink}">${h.x(i18n('Merci'))}</text>
                    ${h.lines(x + 65, y + 46, h.wrap(i18n('La famille de {name} vous remercie de votre présence et de vos messages.', {name: T.name(p)}), 44).slice(0, 3), 4.2, 1.35, 'text-anchor="middle"')}<text x="${x + 65}" y="${y + 80}" font-size="3.6" text-anchor="middle" fill="#555">${h.x(T.life(p))}</text>${motif(m, x, y + 88, 130, ink)}`), 2, 2, 130, 95, {land: true});
                return {pages: [h.a4(cover + fold, true), h.a4(inside + fold, true), ...cards], land: true, title: i18n('Le livret de cérémonie de {name}', {name: T.name(p)}), name: 'livret-ceremonie', person: p}; }});
        c.form.addEventListener('input', e => { if (!e.target.closest('[data-l31-keep]') || ro()) return; const id = Number(c.form.elements.who.value), all = W.ici('livret', {}); all[id] = {steps: c.form.elements.steps.value, text: c.form.elements.text.value}; W.setIci('livret', all); clearTimeout(c.form._lvt); c.form._lvt = setTimeout(c.redraw, 500); });
        host.addEventListener('click', async e => { const b = e.target.closest('[data-lv-ad]'); if (!b || b._busy || ro()) return; const p = c.last?.person; if (!p) return; b._busy = true; // double clic : un seul avis
            try { const r = W.res(await W.post('save_press_ad', {title: i18n('Remerciements — {name}', {name: T.name(p)}), kind: 'remerciements', status: 'draft', persons: [p.id],
                    body: i18n('La famille de {name} remercie toutes les personnes qui se sont associées à sa peine.', {name: T.name(p)})}));
                W.undo(i18n('L’avis est dans la liste Petites annonces (brouillon).'), async () => { await W.post('delete_press_item', {id: r.id, what: 'ad'}); });
            } catch (err) { T.toast(err.message || String(err), 'error'); } finally { b._busy = false; } });
    }
    F.push({key: 'livret-ceremonie', group: 'memoire', icon: '💐', title: 'Le livret de cérémonie', desc: 'Pour une personne disparue : un livret plié en A5 (portrait, déroulé, un texte) et des cartes de remerciement assorties ; l’avis de remerciements se prépare dans les Petites annonces.', render: renderLivret});
    ext.tresorRelated['livret-ceremonie'] = [[i18n('🕊️ La page hommage'), () => ext.tresors.open('hommage')], [i18n('💐 Les cartes de remerciement'), () => ext.tresors.open('cartes-merci')]];

    /* ═════════ ✨ 11. Les photophores : le 2e modèle de la 🏮 lanterne à silhouettes ═════════ */
    async function panePhoto(pane, T) {
        W.css(); const tr = await T.tree();
        W.creation(pane, T, {key: 'photophores',
            intro: `<p class="h-l21-warn">${esc(i18n('Pour l’allumer : seulement une bougie à LED, jamais de flamme dans du papier.'))}</p><p class="h-l21-note">${esc(i18n('Une bande de papier calque autour d’un pot en verre : mesure le diamètre du pot, la bande fait le tour avec 1 cm pour coller.'))}</p>`,
            controls: `<div><span class="pk-lab">${esc(i18n('Le diamètre du pot'))}</span>${H().seg('d', [['8', '8 cm'], ['10', '10 cm'], ['x', i18n('Autre')]], '8')}</div><label>${esc(i18n('Autre diamètre (cm)'))}<input name="dx" type="number" min="5" max="16" step="0.5" value="9"></label>
                <label>${esc(i18n('La hauteur (cm)'))}<input name="hh" type="number" min="6" max="16" step="0.5" value="9"></label>${Z.colorSlot('ink', i18n('La couleur'), '#7a4b12')}`,
            draw: form => { const h = H(), dv = H().segVal(form, 'd'), d = (dv === 'x' ? Number(form.elements.dx.value) : Number(dv)) || 8, hh = Math.max(60, Math.min(160, (Number(form.elements.hh.value) || 9) * 10)), ink = form.elements.ink?.value || '#7a4b12';
                const len = Math.PI * d * 10 + 10, parts = len > 277 ? 2 : 1, pl = parts === 2 ? Math.PI * d * 10 / 2 + 10 : len, people = H().lineage(T, tr, 3).map(x => x.p).filter(p => H().play(p)).slice(0, 6); if (!people.length) return null;
                const pages = []; for (let k = 0; k < parts; k++) { const x0 = (297 - pl) / 2, y0 = (210 - hh) / 2, who = people.filter((_, i) => i % parts === k), w = (pl - 10) / Math.max(1, who.length);
                    let s = `<rect x="${h.r(x0)}" y="${y0}" width="${h.r(pl - 10)}" height="${hh}" fill="#fffaf0" stroke="#111" stroke-width="0.5"/><rect x="${h.r(x0 + pl - 10)}" y="${y0}" width="10" height="${hh}" fill="#fff" stroke="#888" stroke-width="0.3" stroke-dasharray="2 1"/><text x="${h.r(x0 + pl - 5)}" y="${y0 + hh / 2}" font-size="3" text-anchor="middle" fill="#777" transform="rotate(90 ${h.r(x0 + pl - 5)} ${y0 + hh / 2})">${h.x(i18n('colle ici'))}</text>`;
                    for (let i = 0; i < 12; i++) s += `<circle cx="${h.r(x0 + 6 + i * (pl - 22) / 11)}" cy="${y0 + 8 + (i % 3) * 4}" r="1.1" fill="${ink}"/>`;
                    who.forEach((p, i) => { const cx = x0 + (i + 0.5) * w, r = Math.min(w * 0.32, hh * 0.25); s += `<g data-pp="${p.id}">${Z.face(T, p, h.r(cx - r), y0 + hh * 0.22, h.r(2 * r), h.r(2 * r), {round: true, ink})}<text x="${h.r(cx)}" y="${h.r(y0 + hh * 0.22 + 2 * r + 9)}" font-size="4" text-anchor="middle" font-weight="700" fill="${ink}">${h.x(Z.first(p) || T.name(p))}</text></g>`; });
                    s += `<text x="148.5" y="${y0 - 6}" font-size="4.4" text-anchor="middle" font-weight="700">${h.x(i18n('Photophore — pot de {d} cm', {d: String(d)}))}${parts === 2 ? ` (${k + 1}/2)` : ''}</text><text x="148.5" y="${y0 + hh + 9}" font-size="3.4" text-anchor="middle" fill="#555">${h.x(i18n('Une bougie à LED seulement, jamais de flamme.'))}</text>`;
                    pages.push(h.a4(s, true)); }
                return {pages, land: true, title: i18n('Les photophores des ancêtres'), name: 'photophores'}; }});
    }
    const wrapLantern = () => { const f = F.find(x => x.key === 'lanterne-silhouettes'); if (!f || f._l32) return !!f; const base = f.render; f._l32 = true;
        f.render = (host, T) => Z.tabs(host, T, 'lanterne-silhouettes', [['lanterne', i18n('🏮 La lanterne'), pane => base(pane, T)], ['photophores', i18n('✨ Les photophores'), pane => panePhoto(pane, T)]]); return true; };
    if (!wrapLantern()) document.addEventListener('DOMContentLoaded', wrapLantern, {once: true});

    /* ═════════ 🚗 12. Le voyage aux sources (= 📋 Circuits sur le terrain) ═════════ */
    const KIND_IC = {eglise: '⛪', mairie: '🏛', tombe: '🪦', maison: '🏠', archives: '🗄', monument: '🗿', autre: '📍'};
    W.km = (a, b) => { const R = 6371, rad = x => x * Math.PI / 180, dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon), s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(s)) * 1.3; };
    async function renderVoyage(host, T) {
        W.css(); host.classList.add('h-l24'); const tr = await T.tree(), isRo = ro(); let trips = [], trip = null;
        const stopSafe = s => (s.extra?.person_ids || []).every(id => H().safe(tr.byId.get(Number(id))));
        host.innerHTML = `<p class="h-l21-note">${esc(i18n('Le voyage sur les lieux des ancêtres : les étapes (église, mairie, tombe, maison), les kilomètres, ce qu’il faut photographier, et qui prévenir avant de partir. C’est le même circuit que dans la liste Circuits sur le terrain.'))}</p>
            <form class="h-l21-panel h-l32-form h-tr-noprint" data-lc-nosubmit data-vs-form><label class="is-wide">${esc(i18n('Le voyage'))}<select name="trip" data-vs-trip></select></label>
                ${isRo ? '' : `<button type="button" class="button" data-vs-new>${esc(i18n('＋ Préparer un voyage aux sources'))}</button>`}</form><div data-vs-out></div>`;
        const sel = host.querySelector('[data-vs-trip]'), out = host.querySelector('[data-vs-out]');
        const loadTrips = async keep => { trips = (await W.api('field_trips', {status: 'all'}).catch(() => ({}))).trips || []; const pr = W.pref('voyage-sources'), cur = keep || Number(pr.id);
            sel.innerHTML = trips.length ? trips.map(t => `<option value="${t.id}" ${t.id === cur ? 'selected' : ''}>${esc(t.title)}</option>`).join('') : `<option value="">${esc(i18n('Aucun voyage pour l’instant'))}</option>`; await loadTrip(); };
        const loadTrip = async () => { const id = Number(sel.value) || 0; if (!id) { trip = null; out.innerHTML = T.empty(i18n('Prépare un voyage : les lieux des ancêtres sont trouvés tout seuls.'), {icon: '🚗'}); return; }
            try { trip = (await W.api('field_trip', {id})).trip; } catch (err) { out.innerHTML = T.empty(err.message || String(err), {icon: '⛔'}); return; } draw(); };
        const draw = () => { const stops = trip.stops || []; let km = 0; stops.forEach((s, i) => { const q = stops[i - 1]; if (q && q.lat && s.lat) km += W.km({lat: +q.lat, lon: +q.lon}, {lat: +s.lat, lon: +s.lon}); });
            const done = stops.filter(s => Number(s.done)).length;
            out.innerHTML = `<div class="h-l32-row"><b>${esc(i18n('{n} étape(s)', {n: String(stops.length)}))}</b><b>${esc(i18n('{done} faite(s)', {done: String(done)}))}</b>${km ? `<b>${esc(i18n('≈ {km} km de route', {km: String(Math.round(km))}))}</b>` : ''}</div>
                ${stops.length ? `<ol class="h-l31-list">${stops.map(s => `<li data-vs="${s.id}" class="${Number(s.done) ? 'h-l31-done' : ''}"><label class="checkbox-line"><input type="checkbox" data-vs-done ${Number(s.done) ? 'checked' : ''} ${isRo ? 'disabled' : ''}> ${esc(KIND_IC[s.kind] || '📍')}</label>
                    <span><b>${esc(s.title || '')}</b>${s.place_text ? ` · ${esc(s.place_text)}` : ''}${s.to_photograph ? `<br><small>📷 ${esc(s.to_photograph)}</small>` : ''}</span>
                    ${isRo ? '' : `<button type="button" class="h-tr-link" data-vs-ren>${esc(i18n('Renommer'))}</button>${['mairie', 'archives'].includes(s.kind) ? `<button type="button" class="h-tr-link" data-vs-mail>${esc(i18n('✉️ Prévenir'))}</button>` : ''}<button type="button" class="h-tr-link" data-vs-del>${esc(i18n('Supprimer'))}</button>`}</li>`).join('')}</ol>`
                : T.empty(i18n('Aucune étape dans ce voyage.'), {icon: '🚗'})}`; };
        sel.addEventListener('change', () => { W.setPref('voyage-sources', {id: Number(sel.value)}); loadTrip(); });
        host.querySelector('[data-vs-new]')?.addEventListener('click', async () => { const st = T.start(tr); if (!st) return T.toast(i18n('Choisis d’abord la personne de départ de l’arbre.'), 'error');
            try { const r = W.res(await W.post('save_field_trip', {title: i18n('Voyage aux sources de {name}', {name: T.name(st)}), people: [{id: st.id, mode: 'ascendants', generations: 5}], generate: 1})); await loadTrips(r.id);
                if (r.warning) T.toast(r.warning, 'info');
                W.undo(i18n('Le voyage est dans la liste Circuits sur le terrain.'), async () => { await W.post('delete_field_trip', {id: r.id}); await loadTrips(); });
            } catch (err) { T.toast(err.message || String(err), 'error'); } });
        const stopOf = el => (trip?.stops || []).find(s => s.id === Number(el.closest('[data-vs]')?.dataset.vs));
        out.addEventListener('change', async e => { if (!e.target.matches('[data-vs-done]') || isRo) return; const s = stopOf(e.target); if (!s) return;
            try { await W.post('set_field_trip_stop_done', {id: s.id, done: e.target.checked ? 1 : 0}); s.done = e.target.checked ? 1 : 0; draw(); } catch (err) { T.toast(err.message || String(err), 'error'); } });
        out.addEventListener('click', async e => { const s = e.target.closest('[data-vs]') && stopOf(e.target); if (!s || isRo) return;
            if (e.target.closest('[data-vs-del]')) { W.del('stops', s.id, s.title, loadTrip).catch(err => T.toast(err.message || String(err), 'error')); return; }
            if (e.target.closest('[data-vs-ren]')) { const li = e.target.closest('[data-vs]'), span = li.querySelector('span'); if (li.querySelector('[data-vs-name]')) return;
                span.innerHTML = `<input data-vs-name maxlength="200" value="${esc(s.title || '')}" aria-label="${esc(i18n('Le nom de l’étape'))}"> <button type="button" class="button small" data-vs-ok>${esc(i18n('Enregistrer'))}</button>`; span.querySelector('input').focus(); return; }
            if (e.target.closest('[data-vs-ok]')) { const v = e.target.closest('[data-vs]').querySelector('[data-vs-name]').value.trim(), old = s.title; if (!v) return;
                const put = t => W.post('save_field_trip_stop', {...s, title: t});
                try { await put(v); await loadTrip(); W.undo(i18n('Étape renommée.'), async () => { await put(old); await loadTrip(); }); } catch (err) { T.toast(err.message || String(err), 'error'); } return; }
            const mail = e.target.closest('[data-vs-mail]'); if (mail && !mail._busy) { const town = s.place_text || s.title; mail._busy = true;
                try { const r = W.res(await W.post('save_courrier', {organisme: s.kind === 'archives' ? 'archives' : 'mairie', destinataire: s.kind === 'archives' ? i18n('Archives — {place}', {place: town}) : i18n('Mairie de {place}', {place: town}),
                        objet: i18n('Visite prévue pour une recherche de famille ({trip})', {trip: trip.title}), statut: 'en_attente'}));
                    W.undo(i18n('Le courrier est dans le Registre de courriers.'), async () => { await W.post('delete_courrier', {id: r.id}); }); } catch (err) { T.toast(err.message || String(err), 'error'); } finally { mail._busy = false; } } });
        const pages = () => { if (!trip) return []; const stops = (trip.stops || []).filter(stopSafe);
            return W.textPage(trip.title, [{t: i18n('{n} étape(s)', {n: String(stops.length)})}, ...stops.flatMap((s, i) => [{h: `${i + 1}. ${s.title || ''}`}, {t: [s.place_text, s.address, s.opening_hours].filter(Boolean).join(' · ')}, ...(s.to_photograph ? [{t: '📷 ' + s.to_photograph}] : []), {t: Number(s.done) ? '☑' : '☐'}])]); };
        T.actions(host, {print: {attrs: 'data-l21-print', title: i18n('Le carnet de route (aperçu, ⤓ PDF)'), run: () => { const p = pages(); if (!p.length) return T.toast(i18n('Rien à imprimer.'), 'error'); H().print(i18n('Le voyage aux sources'), p); }},
            layout: async () => { const p = pages(); if (p.length) return Z.layout(T, i18n('Le voyage aux sources'), p[0]); }});
        await loadTrips();
    }
    F.push({key: 'voyage-sources', group: 'lieux', icon: '🚗', title: 'Le voyage aux sources', desc: 'Le voyage sur les lieux des ancêtres : les étapes trouvées toutes seules, les kilomètres, ce qu’il faut photographier, les mairies et archives à prévenir. C’est le même circuit que dans la liste Circuits sur le terrain.', render: renderVoyage});
    ext.tresorRelated['voyage-sources'] = [[i18n('🧭 Le carnet d’explorateur'), () => ext.tresors.open('carnet-explorateur')]];
})();
