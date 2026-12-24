/* LCNDA — 💡 Idées inattendues 3, les écrans (1/2), chargés à la demande (LCNDA_LAZY « inattendues3 », appelé par app-inattendues3.js) :
 *  ⏳ Urgence mémoire · 📝 Ma vie, racontée par moi · 🎧 Le livre audio de la famille · 🪖 Guide de lecture du registre matricule.
 *  Les outils communs (ext.I3.H) servent aussi à heritage-inattendues3-b.js. Serveur : lib/inattendues3.php (api inat3).
 *  🔒 Rien ne part sur Internet. Urgence mémoire et Ma vie : seulement pour toi (le serveur ne rend rien en consultation ni à un invité
 *  du réseau). Le livre audio : sans personne vivante, sauf si tu le demandes (jamais en consultation).
 */
(() => {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {}, UI = () => window.LCNDA_UI || {}, C = () => window.LCNDA_I3_CORE;
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const get = (op, q = {}) => A().api('inat3', {op, ...q});
    const post = (op, body = {}) => A().api('inat3_write', {}, {method: 'POST', body: {op, ...body}}).then(r => r?.result ?? r);
    const toast = (m, k) => A().toast?.(m, k);
    const undo = (msg, fn) => (A().undoToast ? A().undoToast(msg, {undo: fn}) : toast(msg));
    const ro = () => document.body.classList.contains('is-kiosk') || !!window.LCNDA_GUEST || document.documentElement.classList.contains('base-readonly');
    const notice = (k, t) => (UI().notice ? UI().notice(k, t) : `<p class="i3-msg">${esc(t)}</p>`);
    const spin = t => (UI().spinner ? UI().spinner(i18n(t || 'Lecture…')) : esc(i18n(t || 'Lecture…')));
    const today = () => C().isoDay(new Date());
    const lang = () => document.documentElement.lang || 'fr';
    const frDate = iso => (iso ? new Date(String(iso).length > 10 ? iso : iso + 'T12:00:00').toLocaleDateString(lang(), {day: 'numeric', month: 'long', year: 'numeric'}) : '');
    const slug = s => String(s || 'fichier').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'fichier';
    /* ── les réglages de cette série (un seul réglage : « genealogie-inattendues-3 », suit la base comme les autres) ── */
    const PREF = 'genealogie-inattendues-3';
    const prefs = () => { try { const o = JSON.parse(localStorage.getItem(PREF) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (_) { return {}; } };
    const setPrefs = p => { if (ro()) return; try { localStorage.setItem(PREF, JSON.stringify({...prefs(), ...p})); } catch (_) { /* navigateur sans stockage : rien n'est gardé */ } };
    /** des cases radio empilées : [clé, nom, avantage, inconvénient] */
    const radios = (name, list, cur) => `<div class="i3-radios" role="radiogroup">${list.map(([k, l, plus, minus]) => `<label class="i3-radio"><input type="radio" name="${esc(name)}" value="${esc(k)}"${String(k) === String(cur) ? ' checked' : ''}><span><b>${esc(i18n(l))}</b>${plus || minus ? `<small>${plus ? '✓ ' + esc(i18n(plus)) : ''}${plus && minus ? ' · ' : ''}${minus ? '✗ ' + esc(i18n(minus)) : ''}</small>` : ''}</span></label>`).join('')}</div>`;
    const locked = host => { host.innerHTML = notice('info', i18n('🔒 Seulement pour la personne qui tient la généalogie : rien ne s’affiche en consultation ni pour un appareil invité.')); };
    /** 📐 Améliorer dans l'atelier de mise en page : un nouveau livre avec un titre et des paragraphes ([{h?, text}]) */
    function toLayout(title, paras) {
        const Kt = ext.layoutKit; if (!Kt?.openEditor) return toast(i18n('L’atelier de mise en page n’est pas disponible ici.'), 'error');
        try {
            const th = (Kt.THEMES || [])[0], doc = Kt.themeDoc(th, ''); doc.title = title; doc.pages = [];
            const pg = {id: Kt.nid('p'), master: 'A', items: []}; doc.pages.push(pg);
            const b = Kt.box(doc, 0);
            pg.items.push(Kt.textItem({x: b.x, y: b.y, w: b.w, h: 16, html: `<p data-ps="ps-chapter">${esc(title)}</p>`, name: i18n('Titre')}));
            pg.flowTop = b.y + 20;
            Kt.flow(doc, paras.filter(p => p.text).map(p => ({ps: p.h ? 'ps-head' : 'ps-body', text: p.text})), {first: pg});
            Kt.openEditor({id: 0, name: String(title).slice(0, 160), doc});
            toast(i18n('Posé dans un nouveau livre : vérifie, puis enregistre-le.'));
        } catch (e) { toast(e.message || String(e), 'error'); }
    }
    const H = {i18n, esc, get, post, toast, undo, ro, notice, spin, today, frDate, slug, prefs, setPrefs, radios, locked, toLayout, lang};
    ext.I3 = ext.I3 || {views: {}, widgets: {}};
    ext.I3.H = H;
    const V = ext.I3.views;

    /* ═════════ ⏳ Urgence mémoire ═════════ */
    const THEME_LABEL = {enfance: '🧒 L’enfance', ecole: '✏️ L’école', famille: '👪 La famille', travail: '🔨 Le travail', amour: '💞 L’amour', guerre: '🪖 La guerre', maison: '🏡 La maison', fetes: '🎉 Les fêtes', conseils: '💬 Pour plus tard'};
    /** les thèmes pas encore abordés : un thème compte comme abordé dès qu'une de ses questions a été posée */
    function missingThemes(asked) {
        const TH = ext.tresorInterview?.THEMES || {}, set = new Set((asked || []).map(q => C().fold(q)));
        const keys = Object.keys(TH).length ? Object.keys(TH) : Object.keys(THEME_LABEL);
        return keys.filter(k => !(TH[k] || []).some(q => set.has(C().fold(q))));
    }
    V['urgence-memoire'] = async (host, T) => {
        if (ro()) return locked(host);
        const P = prefs(), age = Number(P.urgence?.age) || 80;
        host.innerHTML = `<div class="i3-panel"><p class="i3-lead">${esc(i18n('Le temps passe pour tout le monde. Ces proches ont des souvenirs que personne d’autre n’a : une heure avec eux, un après-midi, et ils sont gardés pour les petits-enfants.'))}</p>
            <details class="i3-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary><p class="i3-small">${esc(i18n('À partir de quel âge ?'))}</p>${radios('i3-age', [[70, 'À partir de 70 ans', 'on s’y prend tôt', 'la liste est plus longue'], [80, 'À partir de 80 ans', 'conseillé', ''], [90, 'À partir de 90 ans', 'les plus urgents seulement', 'on en oublie']], age)}</details></div><div data-i3-list>${spin()}</div>`;
        const list = host.querySelector('[data-i3-list]');
        const draw = async a => {
            list.innerHTML = spin();
            let d; try { d = await get('urgence', {age: a, today: today()}); } catch (e) { list.innerHTML = notice('error', e.message); return; }
            if (d.locked) return locked(list);
            const ppl = d.people || [];
            if (!ppl.length) { list.innerHTML = T.empty(i18n('Personne de {n} ans ou plus dans ta base (vivant, avec une année de naissance).', {n: d.min}), {icon: '⏳', hint: i18n('Ajoute l’année de naissance de tes grands-parents et grands-oncles : ils apparaîtront ici.')}); return; }
            const none = ppl.filter(p => p.none), some = ppl.filter(p => !p.none);
            const kept = p => [p.has.interview && i18n('🎙️ {n} entretien(s)', {n: p.has.interview}), p.has.audio && i18n('🔊 {n} enregistrement(s)', {n: p.has.audio}), p.has.questionnaire && i18n('📋 questionnaire'), p.has.visits && i18n('🃏 {n} visite(s) notée(s)', {n: p.has.visits})].filter(Boolean);
            const card = p => { const miss = missingThemes(p.themes);
                return `<article class="i3-card${p.none ? ' is-urgent' : ''}" data-i3-pid="${p.id}"><h3><button type="button" class="link-button" data-i3-person="${p.id}">${esc(p.name || i18n('Sans nom'))}</button> <span class="i3-age">${esc(i18n('{n} ans', {n: p.age}))}</span></h3>
                    <p class="i3-small">${p.none ? esc(i18n('Rien n’est encore gardé de sa mémoire.')) : esc(i18n('Déjà gardé : {list}', {list: kept(p).join(' · ')}))}</p>
                    ${miss.length ? `<p class="i3-small"><b>${esc(i18n('À aborder :'))}</b> ${miss.map(k => `<span class="i3-chip">${esc(i18n(THEME_LABEL[k] || k))}</span>`).join(' ')}</p>` : `<p class="i3-small">✓ ${esc(i18n('Tous les thèmes de l’entretien guidé ont été abordés.'))}</p>`}
                    <p class="i3-acts"><button type="button" class="button small" data-i3-iv="${p.id}">🎙️ ${esc(i18n('Préparer un entretien'))}</button> <button type="button" class="button small secondary" data-i3-person="${p.id}">${esc(i18n('Ouvrir la fiche'))}</button></p></article>`; };
            list.innerHTML = `${none.length ? `<h3 class="i3-h">${esc(i18n('Personne n’a encore recueilli leurs souvenirs ({n})', {n: none.length}))}</h3><div class="i3-grid">${none.map(card).join('')}</div>` : notice('success', i18n('Chacun de tes proches âgés a déjà au moins un souvenir gardé. Bravo.'))}
                ${some.length ? `<details class="i3-more"${none.length ? '' : ' open'}><summary>${esc(i18n('Déjà commencé ({n}) : les thèmes qui manquent', {n: some.length}))}</summary><div class="i3-grid">${some.map(card).join('')}</div></details>` : ''}
                <p class="i3-small">${esc(i18n('Compté : les entretiens guidés, les sons et vidéos reliés à la fiche, les questionnaires, la carte à tampons des visites. Seulement les personnes vivantes avec une année de naissance.'))}</p>`;
        };
        host.addEventListener('change', e => { if (e.target.name === 'i3-age') { const a = Number(e.target.value) || 80; setPrefs({urgence: {...(prefs().urgence || {}), age: a}}); draw(a); } });
        host.addEventListener('click', e => {
            const p = e.target.closest('[data-i3-person]'); if (p) { T.openPerson(Number(p.dataset.i3Person)); return; }
            const iv = e.target.closest('[data-i3-iv]'); if (iv) { ext.tresors?.open('entretien'); toast(i18n('Choisis la personne en haut de l’entretien guidé, et coche les thèmes à aborder.')); }
        });
        draw(age);
    };
    ext.I3.widgets.urgence_memoire = async box => {
        if (ro()) { box.innerHTML = `<p class="muted">${esc(i18n('🔒 Pas en consultation.'))}</p>`; return; }
        const d = await get('urgence', {age: Number(prefs().urgence?.age) || 80, today: today()}); if (d.locked) { box.innerHTML = ''; return; }
        const l = (d.people || []).filter(p => p.none).slice(0, 4);
        box.innerHTML = l.length ? `<ul class="i3-wlist">${l.map(p => `<li><b>${esc(p.name)}</b> <small class="muted">${esc(i18n('{n} ans', {n: p.age}))}</small></li>`).join('')}</ul><p><button type="button" class="link-button" data-i3-open="urgence-memoire">⏳ ${esc(i18n('Voir qui, et sur quels thèmes'))}</button></p>`
            : `<p class="muted">${esc(i18n('Chacun de tes proches âgés a déjà au moins un souvenir gardé.'))}</p>`;
    };

    /* ═════════ 📝 Ma vie, racontée par moi ═════════ */
    const PERIODS = [
        ['enfance', '🧒', 'Mon enfance', ['Où et quand suis-je né·e ? Que m’a-t-on raconté de ce jour-là ?', 'La maison de mon enfance : les pièces, les bruits, les odeurs.', 'Mes parents, mes frères et sœurs : comment étaient-ils ?', 'Mes jeux, mes amis, mes bêtises.', 'Un souvenir de fête ou de vacances.']],
        ['ecole', '✏️', 'L’école et l’adolescence', ['Mes écoles, un maître ou un professeur qui m’a marqué.', 'Ce que j’aimais apprendre, ce que je détestais.', 'Mes amis de ce temps-là, ce que nous faisions le samedi.', 'La musique, les films, les modes de mes 15 ans.']],
        ['debuts', '🚲', 'Mes débuts dans la vie', ['Mon premier travail, mon premier salaire.', 'Quitter la maison de mes parents.', 'Le service militaire, les études, un voyage qui a compté.']],
        ['amour', '💞', 'L’amour et la famille', ['Comment j’ai rencontré la personne qui partage ma vie.', 'Notre mariage, notre installation.', 'La naissance de mes enfants.', 'Ce que j’ai voulu transmettre, ce que j’ai voulu faire autrement.']],
        ['travail', '🔨', 'Mon métier', ['Les métiers que j’ai faits, et comment j’y suis arrivé·e.', 'Une journée de travail ordinaire.', 'Une fierté, un échec, une rencontre.']],
        ['maisons', '🏡', 'Les endroits où j’ai vécu', ['Les villes et les maisons, dans l’ordre.', 'Celle que j’ai préférée, et pourquoi.', 'Les voisins, le quartier, le village.']],
        ['epreuves', '🌧️', 'Les épreuves', ['Un moment difficile, et ce qui m’a aidé·e.', 'Les personnes que j’ai perdues, et ce que je garde d’elles.']],
        ['plaisirs', '🎣', 'Mes plaisirs', ['Mes passions, mes loisirs, mes collections.', 'Les livres, les chansons, les films de ma vie.', 'Les plats que j’aime cuisiner ou manger.']],
        ['monde', '📻', 'Le monde autour de moi', ['Les grands événements que j’ai vécus, et où j’étais ce jour-là.', 'Ce qui a le plus changé depuis mon enfance.']],
        ['transmettre', '💬', 'Ce que je veux transmettre', ['Ce que j’aimerais que mes petits-enfants sachent de moi.', 'Les conseils que je donnerais à quelqu’un de vingt ans.', 'De quoi suis-je le plus fier ou la plus fière ?']],
    ];
    V['ma-vie'] = async (host, T) => {
        if (ro()) return locked(host);
        host.innerHTML = spin();
        let r; try { r = await get('mavie'); } catch (e) { host.innerHTML = notice('error', e.message); return; }
        if (r.locked) return locked(host);
        let doc = {answers: {}, photos: {}, own: {}, title: '', author: '', ...(r.doc || {})}, cur = prefs().mavie?.period || 'enfance', saveT = 0, photoCache = new Map();
        const qsOf = k => { const p = PERIODS.find(x => x[0] === k); return [...(p ? p[3] : []).map((q, i) => [`${k}.${i}`, i18n(q)]), ...((doc.own[k] || []).map((q, i) => [`${k}.x${i}`, q]))]; };
        const filled = k => qsOf(k).filter(([key]) => (doc.answers[key] || '').trim()).length;
        const save = (now = false) => { clearTimeout(saveT); const run = async () => { try { await post('mavie_save', {doc}); host.querySelector('[data-i3-saved]')?.replaceChildren(document.createTextNode(i18n('✓ Gardé'))); } catch (e) { toast(e.message, 'error'); } }; if (now) return run(); saveT = setTimeout(run, 900); };
        async function photos(k) {
            const ids = doc.photos[k] || []; if (!ids.length) return '';
            const miss = ids.filter(id => !photoCache.has(id));
            if (miss.length && window.LCNDA_PICKER?.loadMedia) { try { (await window.LCNDA_PICKER.loadMedia(miss, false)).forEach(m => photoCache.set(Number(m.id), m)); } catch (_) {} }
            return ids.map(id => { const m = photoCache.get(id); return m ? `<figure class="i3-ph"><img src="media/${encodeURIComponent(m.filename)}" alt="${esc(m.title || m.filename)}" loading="lazy"><button type="button" class="icon-button small" data-i3-unph="${id}" aria-label="${esc(i18n('Retirer cette photo'))}" title="${esc(i18n('Retirer cette photo'))}">×</button></figure>` : ''; }).join('');
        }
        const draw = async () => {
            const p = PERIODS.find(x => x[0] === cur) || PERIODS[0], n = PERIODS.reduce((s, x) => s + filled(x[0]), 0);
            host.innerHTML = `<div class="i3-panel"><p class="i3-lead">${esc(i18n('Raconte ta vie à ton rythme, une période après l’autre. Les questions sont là pour aider : réponds à celles qui te parlent, ajoute les tiennes. Privé : rien n’est montré en consultation, ni partagé.'))}</p>
                <div class="i3-row"><label class="i3-f">${esc(i18n('Titre du livre'))}<input type="text" maxlength="160" data-i3-title value="${esc(doc.title)}" placeholder="${esc(i18n('ex. Ma vie, de Murat à Lyon'))}"></label><label class="i3-f">${esc(i18n('Écrit par'))}<input type="text" maxlength="160" data-i3-author value="${esc(doc.author)}" placeholder="Jeanne MAZAUD"></label></div>
                <p class="i3-small">${esc(i18n('{n} réponses écrites', {n}))} · <span data-i3-saved></span></p></div>
                <nav class="i3-tabs" aria-label="${esc(i18n('Les périodes de ma vie'))}">${PERIODS.map(([k, ic, t]) => `<button type="button" class="i3-tab${k === cur ? ' is-on' : ''}" data-i3-period="${k}" aria-pressed="${k === cur}">${ic} ${esc(i18n(t))}${filled(k) ? ` <small>${filled(k)}</small>` : ''}</button>`).join('')}</nav>
                <section class="i3-panel"><h3>${p[1]} ${esc(i18n(p[2]))}</h3>${qsOf(cur).map(([key, q]) => `<label class="i3-f i3-q"><span>${esc(q)}</span><textarea rows="4" maxlength="12000" data-i3-ans="${esc(key)}">${esc(doc.answers[key] || '')}</textarea></label>`).join('')}
                <p class="i3-acts"><button type="button" class="button small secondary" data-i3-ownq>＋ ${esc(i18n('Ma propre question'))}</button> <button type="button" class="button small secondary" data-i3-addph>🖼 ${esc(i18n('Ajouter une photo de cette période'))}</button></p>
                <div class="i3-phs" data-i3-phs></div></section>`;
            host.querySelector('[data-i3-phs]').innerHTML = await photos(cur);
            T.actions(host, {primary: {label: i18n('🖨 Imprimer mon livre'), run: () => printBook()},
                exports: [{icon: '📄', label: i18n('Le texte (.txt)'), run: () => T.download(`${slug(doc.title || i18n('ma-vie'))}.txt`, new Blob([paras().map(x => x.h ? `\n${x.text.toUpperCase()}\n` : x.text).join('\n\n')], {type: 'text/plain;charset=utf-8'}))}],
                layout: () => toLayout(doc.title || i18n('Ma vie, racontée par moi'), paras())});
        };
        const paras = () => { const out = []; if (doc.author) out.push({text: i18n('par {name}', {name: doc.author})});
            PERIODS.forEach(([k, , t]) => { const l = qsOf(k).filter(([key]) => (doc.answers[key] || '').trim()); if (!l.length) return; out.push({h: true, text: i18n(t)}); l.forEach(([key]) => doc.answers[key].split(/\n{2,}/).forEach(x => out.push({text: x.trim()}))); });
            return out; };
        const printBook = () => { const el = document.createElement('div'); el.className = 'i3-book';
            el.innerHTML = `<h1>${esc(doc.title || i18n('Ma vie, racontée par moi'))}</h1>${doc.author ? `<p><i>${esc(i18n('par {name}', {name: doc.author}))}</i></p>` : ''}${paras().filter((x, i) => !(i === 0 && doc.author)).map(x => x.h ? `<h2>${esc(x.text)}</h2>` : `<p>${esc(x.text)}</p>`).join('')}`;
            T.printNode(doc.title || i18n('Ma vie, racontée par moi'), el, 'h1{font-size:22pt}h2{font-size:15pt;margin-top:8mm;break-after:avoid}p{text-align:justify}'); };
        host.addEventListener('input', e => {
            const a = e.target.closest('[data-i3-ans]'); if (a) { doc.answers[a.dataset.i3Ans] = a.value; save(); return; }
            if (e.target.matches('[data-i3-title]')) { doc.title = e.target.value; save(); }
            if (e.target.matches('[data-i3-author]')) { doc.author = e.target.value; save(); }
        });
        host.addEventListener('click', async e => {
            const t = e.target.closest('[data-i3-period]'); if (t) { await save(true); cur = t.dataset.i3Period; setPrefs({mavie: {period: cur}}); draw(); return; }
            if (e.target.closest('[data-i3-ownq]')) {
                ext.openDialog?.({eyebrow: i18n('MA VIE'), title: i18n('Ma propre question'), submitLabel: i18n('Ajouter'), body: `<label class="i3-f">${esc(i18n('La question'))}<input name="q" maxlength="300" required></label>`,
                    onSubmit: f => { const q = String(f.elements.q.value || '').trim(); if (!q) return T.fail(f.elements.q, i18n('Écris la question.')); (doc.own[cur] = doc.own[cur] || []).push(q); save(true); draw(); return true; }});
                return;
            }
            if (e.target.closest('[data-i3-addph]')) { const m = await ext.pickImage?.({title: i18n('Une photo de cette période')}); if (!m) return; photoCache.set(Number(m.id), m); const l = doc.photos[cur] = doc.photos[cur] || []; if (!l.includes(Number(m.id))) l.push(Number(m.id)); save(true); draw(); return; }
            const u = e.target.closest('[data-i3-unph]'); if (u) { const id = Number(u.dataset.i3Unph), k = cur, before = (doc.photos[k] || []).slice(); doc.photos[k] = before.filter(x => x !== id); await save(true); draw();
                undo(i18n('Photo retirée de « Ma vie ».'), async () => { doc.photos[k] = before; await save(true); draw(); }); }
        });
        draw();
    };

    /* ═════════ 🎧 Le livre audio de la famille ═════════ */
    V['livre-audio'] = async (host, T) => {
        const tr = await T.tree(), start = T.start(tr); let chapters = [], playing = -1, recs = new Map(), voices = new Map();
        const canLiving = !ro();
        const st = prefs().audio || {};
        host.innerHTML = `<form class="i3-panel" data-i3-af data-lc-nosubmit><p class="i3-lead">${esc(i18n('La biographie de tes ancêtres, chapitre par chapitre, lue à voix haute. Pour un fichier à emporter (MP3), enregistre ta propre lecture de chaque chapitre : la voix de synthèse ne peut pas être enregistrée.'))}</p>
            <div class="i3-row"><div class="i3-f"><span class="pk-lab">${esc(i18n('À partir de'))}</span>${T.personField('who', start?.id || null)}</div></div>
            <p class="i3-small">${esc(i18n('Combien de chapitres ?'))}</p>${radios('gen', [[1, 'Cette personne seulement', 'court', ''], [3, 'Ses parents et grands-parents', 'conseillé', ''], [4, 'Jusqu’aux arrière-grands-parents', 'tout un livre', 'plus long à lire']], st.gen || 3)}
            <details class="i3-adv"><summary>${esc(i18n('⚙️ Réglages avancés ▸'))}</summary>
                <label class="checkbox-line"><input type="checkbox" name="voices" ${st.voices === false ? '' : 'checked'}> ${esc(i18n('Insérer les vraies voix enregistrées (entretiens) à la fin de leur chapitre'))}</label>
                ${canLiving ? `<label class="checkbox-line"><input type="checkbox" name="living"> ${esc(i18n('Inclure les personnes vivantes (seulement pour toi : à ne pas partager)'))}</label>` : ''}
                <label class="i3-f">${esc(i18n('Vitesse de lecture'))}<input type="range" name="rate" min="0.7" max="1.3" step="0.05" value="${Number(st.rate) || 0.95}"></label></details>
            </form><div data-i3-chs></div>`;
        const form = host.querySelector('[data-i3-af]'), out = host.querySelector('[data-i3-chs]');
        const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
        async function mediaOf(id) { try { const r = await A().api('picker_search', {kind: 'media', ids: String(id), limit: 1}); return (r.groups || [])[0]?.items?.[0] || null; } catch (_) { return null; } }
        async function build() {
            const who = Number(form.elements.who?.value) || start?.id; if (!who) return T.fail(form.elements.who, i18n('Choisis la personne.'));
            const gen = Number(form.querySelector('[name=gen]:checked')?.value) || 3, living = !!form.elements.living?.checked && canLiving;
            setPrefs({audio: {gen, voices: form.elements.voices.checked, rate: Number(form.elements.rate.value)}});
            out.innerHTML = spin('On prépare les chapitres…'); T.hush(); playing = -1;
            const ids = gen === 1 ? [who] : [who, ...T.ancestors(tr, who, gen === 3 ? 2 : 3).map(x => x.id)];
            chapters = [];
            for (const id of ids) {
                const p = tr.byId.get(Number(id)); if (!p || p.priv || p.mem || (p.living && !living)) continue;
                let txt = ''; try { const b = await A().api('biography', {id: p.id}); txt = String(b?.text || '').replace(/\s+\n/g, '\n').trim(); } catch (_) {}
                if (!txt) txt = (T.story ? T.story(tr, p) : []).join(' ');
                const ch = {id: p.id, title: `${T.name(p)}${T.life(p) ? ' (' + T.life(p) + ')' : ''}`, text: txt, voice: null};
                if (form.elements.voices.checked) { try { const iv = (await T.items('interview', p.id)).find(x => x.data?.media_id); if (iv) ch.voice = {media: iv.data.media_id, title: iv.title}; } catch (_) {} }
                chapters.push(ch);
            }
            draw();
        }
        function draw() {
            if (!chapters.length) { out.innerHTML = T.empty(i18n('Aucun chapitre : personne d’autre que des vivants ou des fiches confidentielles.'), {icon: '🎧'}); return; }
            out.innerHTML = `<div class="i3-panel"><p class="i3-acts"><button type="button" class="button" data-i3-play>▶ ${esc(i18n('Écouter tout'))}</button> <button type="button" class="button secondary" data-i3-stop>■ ${esc(i18n('Arrêter'))}</button></p>
                <ol class="i3-chs">${chapters.map((c, i) => `<li class="i3-ch${i === playing ? ' is-on' : ''}" data-i3-ch="${i}"><h3>${esc(c.title)}</h3><p class="i3-text">${esc(c.text)}</p>
                    ${c.voice ? `<p class="i3-small">🔊 ${esc(i18n('Voix enregistrée ajoutée à la fin : {t}', {t: c.voice.title || ''}))}</p>` : ''}
                    <p class="i3-acts"><button type="button" class="button small secondary" data-i3-say="${i}">▶ ${esc(i18n('Écouter'))}</button> <button type="button" class="button small secondary" data-i3-rec="${i}">${recs.has(i) ? '🎙️ ' + esc(i18n('Refaire ma lecture')) : '🎙️ ' + esc(i18n('Enregistrer ma lecture'))}</button>
                    ${recs.has(i) ? `<audio controls src="${recs.get(i).url}" class="i3-audio"></audio><small class="muted">${esc(mmss(recs.get(i).dur || 0))}</small>` : ''}</p></li>`).join('')}</ol>
                <p class="i3-small">${esc(i18n('{a} chapitre(s) sur {b} ont ta lecture enregistrée : ils seront dans le fichier ; les autres, non.', {a: recs.size, b: chapters.length}))}</p></div>`;
        }
        const rate = () => Number(form.elements.rate.value) || 0.95;
        function sayFrom(i) { playing = i; draw(); if (i >= chapters.length) { playing = -1; draw(); return; } const c = chapters[i], u = new SpeechSynthesisUtterance(`${c.title}. ${c.text}`); u.lang = lang(); u.rate = rate(); u.onend = () => { if (playing === i) sayFrom(i + 1); }; try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (_) { toast(i18n('La lecture à voix haute n’est pas disponible dans ce navigateur.'), 'error'); } }
        let recNow = null;
        async function record(i) {
            if (recNow) { recNow.stop(); return; }
            let stream; try { stream = await navigator.mediaDevices.getUserMedia({audio: true}); } catch (_) { toast(i18n('Le micro n’est pas disponible : autorise-le dans le navigateur.'), 'error'); return; }
            const chunks = [], r = new MediaRecorder(stream), t0 = Date.now(), btn = out.querySelector(`[data-i3-rec="${i}"]`);
            r.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
            r.onstop = () => { stream.getTracks().forEach(t => t.stop()); recNow = null; const blob = new Blob(chunks, {type: r.mimeType || 'audio/webm'}); if (blob.size) { const prev = recs.get(i); recs.set(i, {blob, url: URL.createObjectURL(blob), dur: (Date.now() - t0) / 1000}); draw(); if (prev) undo(i18n('Lecture remplacée.'), () => { recs.set(i, prev); draw(); }); } };
            recNow = r; r.start(); if (btn) btn.textContent = '■ ' + i18n('Arrêter l’enregistrement');
        }
        async function assemble() {
            const list = chapters.map((c, i) => ({c, i})).filter(x => recs.has(x.i)); if (!list.length) throw new Error(i18n('Enregistre d’abord ta lecture d’au moins un chapitre (🎙️).'));
            const AC = new (window.AudioContext || window.webkitAudioContext)(), bufs = [], titles = [];
            for (const {c, i} of list) {
                bufs.push(await AC.decodeAudioData(await recs.get(i).blob.arrayBuffer())); titles.push(c.title);
                if (c.voice) { const m = await mediaOf(c.voice.media); if (m?.filename) { try { bufs.push(await AC.decodeAudioData(await fetch(`media/${encodeURIComponent(m.filename)}`).then(r => r.arrayBuffer()))); titles.push(i18n('🔊 La voix : {t}', {t: c.voice.title || c.title})); } catch (_) {} } }
            }
            AC.close?.();
            const rateHz = 44100, gap = 1, len = bufs.reduce((s, b) => s + b.duration + gap, 0), ctx = new OfflineAudioContext(1, Math.ceil(len * rateHz), rateHz), chs = []; let t = 0;
            bufs.forEach((b, k) => { const s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(t); chs.push({title: titles[k], start: t, end: t + b.duration}); t += b.duration + gap; });
            return {buffer: await ctx.startRendering(), chapters: chs};
        }
        const title = () => i18n('Le livre audio de la famille {name}', {name: T.name(tr.byId.get(Number(form.elements.who?.value) || start?.id)) || ''}).trim();
        async function exportAudio(fmt) {
            toast(i18n('Assemblage… (cela peut prendre une minute)'));
            const r = await assemble(), E = ext.audioEngine;
            if (fmt === 'mp3' && E?.encodeMp3) { const blob = await E.encodeMp3(r.buffer, 96, null, {tags: {title: title(), artist: i18n('La famille'), chapters: r.chapters}}); T.download(`${slug(title())}.mp3`, blob); return; }
            T.download(`${slug(title())}.wav`, E?.encodeWav ? E.encodeWav(r.buffer) : new Blob([], {type: 'audio/wav'}));
        }
        out.addEventListener('click', e => {
            if (e.target.closest('[data-i3-play]')) return sayFrom(0);
            if (e.target.closest('[data-i3-stop]')) { playing = -1; T.hush(); draw(); return; }
            const s = e.target.closest('[data-i3-say]'); if (s) { const i = Number(s.dataset.i3Say); T.hush(); playing = i; draw(); const c = chapters[i], u = new SpeechSynthesisUtterance(`${c.title}. ${c.text}`); u.lang = lang(); u.rate = rate(); u.onend = () => { if (playing === i) { playing = -1; draw(); } }; try { speechSynthesis.speak(u); } catch (_) {} return; }
            const rc = e.target.closest('[data-i3-rec]'); if (rc) record(Number(rc.dataset.i3Rec));
        });
        form.addEventListener('change', e => { if (['who', 'gen', 'living', 'voices'].includes(e.target.name)) build(); });
        T.actions(host, {primary: {label: i18n('↻ Refaire les chapitres'), run: build},
            exports: [{icon: '🎧', label: i18n('Le livre audio (MP3, avec chapitres)'), run: () => exportAudio('mp3')}, {icon: '🔊', label: i18n('Le livre audio (WAV)'), run: () => exportAudio('wav')},
                {icon: '📄', label: i18n('Le texte à lire (.txt)'), run: () => T.download(`${slug(title())}.txt`, new Blob([chapters.map(c => `${c.title}\n\n${c.text}`).join('\n\n\n')], {type: 'text/plain;charset=utf-8'}))}],
            layout: () => toLayout(title(), chapters.flatMap(c => [{h: true, text: c.title}, ...c.text.split(/\n{2,}/).map(x => ({text: x}))]))});
        build();
    };

    /* ═════════ 🪖 Guide de lecture du registre matricule ═════════ */
    // une fiche « type », dessinée pour l'app (pas la copie d'une vraie fiche) : [n°, x, y, w, h, titre, explication]
    const BOXES = [
        [1, 10, 10, 160, 60, 'Nom et numéro', 'En haut à gauche : le nom de famille en capitales, les prénoms, et le numéro matricule du recrutement. Ce numéro, avec la classe et le bureau de recrutement, suffit pour retrouver la fiche.'],
        [2, 175, 10, 215, 60, 'Classe et bureau de recrutement', 'La classe = l’année des 20 ans (né en 1894 → classe 1914). Le bureau de recrutement est la ville où les registres sont tenus : cherche aux Archives du département de ce bureau, pas forcément celui de la naissance.'],
        [3, 10, 75, 230, 95, 'État civil', 'Né le, à, canton, département ; résidant à ; profession ; fils de (père) et de (mère), domiciliés à. Précieux : les parents et leur adresse à cette date, même s’ils sont morts depuis (« décédés »).'],
        [4, 245, 75, 145, 95, 'Signalement', 'Cheveux, yeux, front, nez, visage, taille (en mètres : 1,62), marques particulières (cicatrices, tatouages). Le « degré d’instruction » va de 0 (ne sait ni lire ni écrire) à 5 (bachelier, diplômé).'],
        [5, 10, 175, 380, 50, 'Décision du conseil de révision', '« Bon pour le service armé », « ajourné » (revu l’année suivante, souvent pour faiblesse), « exempté », « classé dans le service auxiliaire », « dispensé » (soutien de famille, frère sous les drapeaux). Le motif est souvent noté.'],
        [6, 10, 230, 250, 150, 'Détail des services et mutations', 'Le parcours, ligne par ligne : « incorporé au 92e régiment d’infanterie à compter du… », « arrivé au corps le… », « soldat de 2e classe », grades, changements de régiment (« passé au… »), « rappelé à l’activité » à la mobilisation, blessures, captivité, « envoyé en congé illimité ». La clé pour suivre un soldat jour après jour avec le journal de son régiment.'],
        [7, 265, 230, 125, 70, 'Campagnes', '« Contre l’Allemagne du 2 août 1914 au… » : les périodes passées en guerre, dans l’armée, à l’intérieur ou aux armées. Elles comptent double ou simple pour la retraite.'],
        [8, 265, 305, 125, 75, 'Blessures, citations, décorations', 'Blessé le…, à…, par… (éclat d’obus, balle) ; cité à l’ordre du régiment, de la brigade… (le texte de la citation est parfois recopié) ; croix de guerre, médaille militaire.'],
        [9, 10, 385, 250, 85, 'Localités successives habitées', 'Les adresses données après le service, avec la date : précieux pour suivre la famille entre deux recensements, et pour trouver le bon état civil d’un mariage ou d’une naissance.'],
        [10, 265, 385, 125, 85, 'Réserve et libération', 'Passé dans la réserve de l’armée active, puis dans l’armée territoriale et sa réserve ; « libéré du service militaire le… » (vers 45 ans). Les dates des périodes d’exercice y sont aussi.'],
    ];
    const ABBR = [['S.A.', 'service armé'], ['S.X. / S. aux.', 'service auxiliaire (non combattant)'], ['Aj.', 'ajourné (à revoir l’année suivante)'], ['Ex.', 'exempté'], ['Disp. art. 21', 'dispensé : aîné d’orphelins, fils de veuve, frère au service…'], ['Disp. art. 22', 'dispensé comme soutien de famille'],
        ['Inc.', 'incorporé'], ['Arr. au corps', 'arrivé au corps (dans son régiment)'], ['Sold. 2e cl.', 'soldat de 2e classe'], ['Cal / Cal-chef', 'caporal / caporal-chef'], ['Sgt / Sgt-maj.', 'sergent / sergent-major'], ['Adj.', 'adjudant'],
        ['R.I.', 'régiment d’infanterie'], ['R.I.T.', 'régiment d’infanterie territoriale'], ['B.C.P.', 'bataillon de chasseurs à pied'], ['R.A.C.', 'régiment d’artillerie de campagne'], ['R.A.L.', 'régiment d’artillerie lourde'], ['R.G.', 'régiment du génie'],
        ['C.O.A.', 'commis et ouvriers d’administration'], ['S.I.M.', 'section d’infirmiers militaires'], ['G.V.C.', 'garde des voies de communication'], ['C.H.R.', 'compagnie hors rang'],
        ['R.A.T.', 'réserve de l’armée territoriale'], ['A.T.', 'armée territoriale'], ['Rappelé à l’activité', 'mobilisé (souvent : décret du 1er août 1914)'], ['Réf. n° 1', 'réformé pour une infirmité due au service (avec pension)'], ['Réf. n° 2', 'réformé pour une infirmité sans lien avec le service (sans pension)'],
        ['C.R.', 'commission de réforme'], ['M.P.L.F.', 'mort pour la France'], ['Disparu', 'disparu au combat (le décès est souvent jugé plus tard)'], ['Instr. 0 à 5', 'degré d’instruction : de 0 (illettré) à 5 (diplômé)'],
        ['Cert. de bonne conduite', 'accordé ou refusé à la fin du service'], ['Insoumis', 'ne s’est pas présenté à l’appel'], ['Affecté spécial', 'mobilisé mais laissé à son usine ou à son métier (chemins de fer, armement)']];
    function ficheSvg(on = 0) {
        const W = 400, Hh = 480, ink = 'currentColor';
        return `<svg class="i3-fiche" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc(i18n('Une fiche matricule, case par case'))}"><rect x="1" y="1" width="${W - 2}" height="${Hh - 2}" fill="none" stroke="${ink}" stroke-width="2"/>`
            + BOXES.map(([n, x, y, w, h, t]) => `<g class="i3-box${n === on ? ' is-on' : ''}" data-i3-box="${n}" tabindex="0" role="button" aria-label="${esc(`${n}. ${i18n(t)}`)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" stroke="${ink}" stroke-width="1.2"/>`
                + [0, 1, 2].map(k => (y + 30 + k * 14 < y + h - 4 ? `<line x1="${x + 8}" y1="${y + 30 + k * 14}" x2="${x + w - 8 - (k * 23) % 60}" y2="${y + 30 + k * 14}" stroke="${ink}" stroke-opacity=".25"/>` : '')).join('')
                + `<circle cx="${x + 14}" cy="${y + 14}" r="10" class="i3-num"/><text x="${x + 14}" y="${y + 18}" text-anchor="middle" font-size="12" font-weight="800" class="i3-numt">${n}</text>`
                + `<text x="${x + 30}" y="${y + 18}" font-size="10.5" font-weight="700" fill="${ink}">${esc(i18n(t))}</text></g>`).join('') + '</svg>';
    }
    V['guide-matricule'] = async (host, T) => {
        let on = 1;
        host.innerHTML = `<div class="i3-panel"><p class="i3-lead">${esc(i18n('Une fiche matricule (registres matricules, classes 1867 à 1921) se lit case par case. Clique sur une case pour savoir ce qu’elle dit ; les abréviations sont en dessous.'))}</p></div>
            <div class="i3-guide"><div class="i3-fichebox" data-i3-fiche>${ficheSvg(on)}</div><div class="i3-panel i3-explain" data-i3-explain aria-live="polite"></div></div>
            <section class="i3-panel"><h3>${esc(i18n('Les abréviations'))}</h3><label class="i3-f">${esc(i18n('Chercher'))}<input type="search" data-i3-abq placeholder="${esc(i18n('ex. R.I.T.'))}"></label><table class="i3-abbr"><tbody data-i3-ab></tbody></table></section>
            <p class="i3-small">${esc(i18n('Où la trouver : aux Archives du département du bureau de recrutement (pas forcément celui de la naissance). Pour la transcrire : 📚 Atelier, gabarit « Registre militaire ».'))}</p>`;
        const ex = host.querySelector('[data-i3-explain]'), ab = host.querySelector('[data-i3-ab]');
        const show = n => { on = n; const b = BOXES.find(x => x[0] === n); host.querySelector('[data-i3-fiche]').innerHTML = ficheSvg(on); ex.innerHTML = `<h3>${n}. ${esc(i18n(b[5]))}</h3><p>${esc(i18n(b[6]))}</p><p class="i3-acts"><button type="button" class="button small secondary" data-i3-prev ${n === 1 ? 'disabled' : ''}>← ${esc(i18n('Case précédente'))}</button> <button type="button" class="button small secondary" data-i3-next ${n === BOXES.length ? 'disabled' : ''}>${esc(i18n('Case suivante'))} →</button></p>`; };
        const drawAb = q => { const f = C().fold(q); ab.innerHTML = ABBR.filter(([a, b]) => !f || C().fold(`${a} ${i18n(b)}`).includes(f)).map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(i18n(b))}</td></tr>`).join('') || `<tr><td>${esc(i18n('Rien trouvé.'))}</td></tr>`; };
        host.addEventListener('click', e => { const g = e.target.closest('[data-i3-box]'); if (g) return show(Number(g.dataset.i3Box)); if (e.target.closest('[data-i3-prev]')) show(Math.max(1, on - 1)); if (e.target.closest('[data-i3-next]')) show(Math.min(BOXES.length, on + 1)); });
        host.addEventListener('keydown', e => { const g = e.target.closest?.('[data-i3-box]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); show(Number(g.dataset.i3Box)); } });
        host.querySelector('[data-i3-abq]').addEventListener('input', e => drawAb(e.target.value));
        show(1); drawAb('');
        const paras = () => [...BOXES.flatMap(b => [{h: true, text: `${b[0]}. ${i18n(b[5])}`}, {text: i18n(b[6])}]), {h: true, text: i18n('Les abréviations')}, ...ABBR.map(([a, b]) => ({text: `${a} : ${i18n(b)}`}))];
        T.actions(host, {print: {run: () => { const el = document.createElement('div'); el.innerHTML = `<h1>${esc(i18n('Guide de lecture du registre matricule'))}</h1>${ficheSvg(0)}${paras().map(x => x.h ? `<h2>${esc(x.text)}</h2>` : `<p>${esc(x.text)}</p>`).join('')}`; T.printNode(i18n('Guide de lecture du registre matricule'), el, '.i3-fiche{width:120mm;display:block;margin:0 auto 6mm}h2{font-size:13pt;margin:4mm 0 1mm}'); }},
            exports: [{icon: '🖼', label: i18n('La fiche annotée (SVG)'), run: () => T.download('fiche-matricule.svg', new Blob([ficheSvg(0).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replace(/currentColor/g, '#111')], {type: 'image/svg+xml'}))}],
            layout: () => toLayout(i18n('Guide de lecture du registre matricule'), paras())});
    };
    ext.I3.ready = !!ext.I3.views['guide-matricule'] && !!ext.I3.settings;
})();
