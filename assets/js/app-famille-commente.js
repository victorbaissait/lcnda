/* LCNDA — 💬 La famille commente, côté proches (maquette docs/design/famille-commente.html ; serveur : lib/famille_commente.php par
 * famille.php). Chargé avant app-famille.js, qui lui donne ses outils (LCNDA_FAMILLE_COMMENTE(outils)) :
 *  - 💬 le fil sous une fiche, une photo, un document, un récit, un souvenir, une transcription ; réponses sur un niveau ;
 *  - ❤️ trois réactions, avec qui a réagi (jamais un nombre, jamais un classement) ;
 *  - 📜 la page d'un récit ou d'une transcription, « Commenter le passage choisi » ;
 *  - 🗞️ « Quoi de neuf ? » depuis la dernière visite, à imprimer ; 📌 le tableau de la famille.
 * Le serveur vérifie tous les droits ; ici, aucun texte n'est posé autrement que par esc(). */
window.LCNDA_FAMILLE_COMMENTE = ({root, S, call, toast, page, t, esc, relHtml}) => {
    const F = () => S.state?.famille || {};
    const lang = () => document.documentElement.lang || 'fr';
    const day = ts => { try { return new Date(Number(ts) * 1000).toLocaleDateString(lang(), {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return ''; } };
    const lines = s => esc(s).replace(/\n/g, '<br>');
    const link = (p, inner = '') => (p ? `<a href="${p.kind === 'fiche' ? `#p=${Number(p.id)}` : `#c=${esc(p.kind)}:${Number(p.id)}`}">${inner || `${esc(p.icon || '')} ${esc(p.title)}`}</a>` : '');
    const fail = e => { if (!e.silent) toast(e.message, {kind: 'error'}); };
    let here = null, news = null, fresh = 0;

    /* ═════ 💬 ❤️ le fil ═════ */
    const one = (c, reply) => `<li class="fc-one${c.pending ? ' is-pending' : ''}" data-fc-one="${Number(c.id)}"><div class="fc-by"><b>${esc(c.who)}</b> <small class="fam-muted">${esc(day(c.at))}${c.pending ? ` · ⏳ ${esc(t('en attente d’accord'))}` : ''}</small></div>
        ${c.quote ? `<blockquote class="fc-quote">« ${esc(c.quote)} »</blockquote>` : ''}<p class="fc-text">${lines(c.text)}</p>
        ${F().write ? `<div class="fc-acts">${reply && !c.pending ? `<button type="button" class="fam-link" data-fc-reply="${Number(c.id)}">${esc(t('↩ Répondre'))}</button>` : ''}${c.mine ? `<button type="button" class="fam-link" data-fc-del="${Number(c.id)}">${esc(t('Retirer'))}</button>` : ''}</div>` : ''}
        ${c.replies?.length ? `<ul class="fc-list">${c.replies.map(r => one(r, false)).join('')}</ul>` : ''}</li>`;
    const formHtml = (parent = 0, quote = '') => `<form class="fam-form fc-form" data-fc-form data-parent="${Number(parent)}" novalidate>
        ${quote ? `<blockquote class="fc-quote" data-fc-quote>« ${esc(quote)} » <button type="button" class="fam-link" data-fc-unquote>${esc(t('✕ Sans ce passage'))}</button></blockquote>` : ''}
        <label>${esc(parent ? t('Ta réponse') : t('Ton commentaire'))}<textarea name="text" rows="3" maxlength="2000" required></textarea></label>
        <div class="fam-actions">${parent ? `<button type="button" class="fam-link" data-fc-cancel>${esc(t('Annuler'))}</button>` : ''}<button type="submit" class="fam-button">${esc(t('Envoyer'))}</button></div>
        <p class="fam-msg" data-fam-msg role="alert"></p></form>`;
    function draw(d) {
        const host = root.querySelector('[data-fc-thread]'); if (!host || !here) return;
        const f = F(), by = {}; let out = '';
        d.reactions.forEach(r => { (by[r.react] = by[r.react] || []).push(r.who + (r.pending ? ' ⏳' : '')); });
        if (f.reactions) out += `<div class="fc-react">${Object.entries(f.choices || {}).map(([k, l]) => (f.write ? `<button type="button" data-fc-react="${esc(k)}" aria-pressed="${d.mine === k}" class="${d.mine === k ? 'is-on' : ''}">${esc(l)}</button>` : by[k] ? `<span>${esc(l)}</span>` : '')).join('')}</div>
            ${Object.entries(f.choices || {}).filter(([k]) => by[k]).map(([k, l]) => `<p class="fc-who"><span aria-label="${esc(l)}">${esc(String(l).split(' ')[0])}</span> ${esc(by[k].join(', '))}</p>`).join('')}`;
        if (f.comments) out += `${d.comments.length ? `<ul class="fc-list fc-top">${d.comments.map(c => one(c, true)).join('')}</ul>` : `<p class="fam-muted">${esc(t('Pas encore de commentaire.'))}</p>`}
            ${f.write ? `<div data-fc-new>${formHtml(0, here.quote)}</div>${f.trusted ? '' : `<p class="fam-hint">${esc(t('Ton message paraîtra quand la personne qui tient l’arbre l’aura accepté.'))}</p>`}` : ''}`;
        host.innerHTML = out ? `<h2>${esc(t('💬 Ce qu’en dit la famille'))}</h2>${out}` : '';
    }
    async function thread(kind, id) {
        here = {kind, id: Number(id), quote: ''};
        if (!F().comments && !F().reactions) return;
        const me = here;
        try { const d = await call('fil', {q: {kind, id}}); if (here === me) { me.data = d; draw(d); } } catch (e) { fail(e); }
    }
    const reload = async () => { if (!here) return; here.data = await call('fil', {q: {kind: here.kind, id: here.id}}); draw(here.data); };
    const slot = '<section class="fc" data-fc-thread></section>';
    const pagesHtml = p => (p.pages?.length ? `<h2>${esc(t('📖 À lire et à commenter'))}</h2><ul class="fam-results fc-pages">${p.pages.map(x => `<li>${link(x)}</li>`).join('')}</ul>` : '');

    /* ═════ 📜 la page d'un récit, d'une photo, d'une transcription ═════ */
    async function showPage(kind, id) {
        let d; try { d = (await call('page', {q: {kind, id}})).page; } catch (e) { if (!e.silent) page(`<section class="fam-card"><p class="fam-err">${esc(e.message)}</p></section>`); return; }
        page(`<article class="fam-card fc-page"><h1>${esc(d.icon)} ${esc(d.title)}</h1>
            ${d.people.length ? `<p>${d.people.map(relHtml).join(' ')}</p>` : ''}
            ${d.media ? `<figure class="fc-image"><img alt="${esc(d.title)}" src="famille.php?action=media&amp;id=${Number(d.media)}"></figure>` : ''}
            ${d.transcription ? `<p><a href="#c=transcription:${Number(d.id)}">📜 ${esc(t('Lire la transcription'))}</a></p>` : ''}
            ${d.text ? `<div class="fc-read" data-fc-read>${lines(d.text)}</div>${F().comments && F().write ? `<p class="fam-actions"><button type="button" class="fam-link" data-fc-pick>${esc(t('💬 Commenter le passage choisi'))}</button></p>` : ''}` : ''}
            ${slot}</article>`);
        document.title = `👪 ${d.title}`;
        thread(kind, id);
    }
    // le dernier passage choisi dans le texte (au doigt, toucher le bouton efface le choix)
    let picked = '';
    document.addEventListener('selectionchange', () => { const s = getSelection(), box = root.querySelector('[data-fc-read]'); if (box && s && !s.isCollapsed && box.contains(s.anchorNode) && box.contains(s.focusNode)) picked = String(s).replace(/\s+/g, ' ').trim(); });

    /* ═════ 🗞️ Quoi de neuf ? ═════ */
    const HEADS = () => [['annonces', t('📌 Au tableau')], ['reponses', t('↩ On t’a répondu')], ['commentaires', t('💬 Nouveaux commentaires')], ['photos', t('📷 Nouvelles photos')], ['personnes', t('👤 Nouvelles personnes')], ['recits', t('📖 Récits et souvenirs')], ['documents', t('📜 Documents et transcriptions')]];
    const newsLine = (k, x) => (k === 'photos' || k === 'documents') ? `<li>${link(x.page)}</li>` : k === 'personnes' ? `<li>${link(x.page)}${x.years ? ` <small class="fam-muted">${esc(x.years)}</small>` : ''}</li>` : k === 'recits' ? `<li>${link(x.page)}</li>`
        : `<li><b>${esc(x.who)}</b>${x.page ? ` · ${link(x.page)}` : ''}<br>« ${lines(x.text)} »</li>`;
    async function showNews(jours = 0) {
        let d; try { d = await call('nouveautes', {q: {jours: jours || ''}}); } catch (e) { return fail(e); }
        news = d;
        const st = {attente: t('⏳ en attente'), publie: t('✓ accepté'), refuse: t('✕ pas retenu')};
        const secs = HEADS().filter(([k]) => d.sections[k]?.length);
        page(`<section class="fam-card fc-news"><h1>${esc(t('🗞️ Quoi de neuf ?'))}</h1>
            <p class="fam-muted">${esc(d.first ? t('Première visite : voici ce qui a changé depuis le {d}.', {d: day(d.since)}) : t('Depuis le {d}.', {d: day(d.since)}))}</p>
            <div class="fam-actions fc-noprint"><label class="fc-since">${esc(t('Depuis'))} <select data-fc-days>${[[0, t('ma dernière visite')], [7, t('7 jours')], [30, t('30 jours')], [90, t('3 mois')], [365, t('un an')]].map(([v, l]) => `<option value="${v}"${v === jours ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>
                <button type="button" class="fam-link" data-fc-print>${esc(t('🖨 Imprimer cette page'))}</button></div>
            ${d.baskets ? `<p class="fam-hint"><a href="#partages">${esc(t('📥 Un nouveau panier t’attend dans « Ce qu’on m’a partagé ».'))}</a></p>` : ''}
            ${secs.length ? secs.map(([k, l]) => `<h2>${esc(l)}</h2><ul class="fam-results">${d.sections[k].map(x => newsLine(k, x)).join('')}</ul>`).join('') : `<p>${esc(t('Rien de neuf pour l’instant.'))}</p>`}
            ${d.mine.length ? `<div class="fc-noprint"><h2>${esc(t('Mes messages'))}</h2><ul class="fam-results">${d.mine.map(x => `<li>${esc(st[x.status] || '')}${x.page ? ` · ${link(x.page)}` : x.kind === 'annonce' ? ` · ${esc(t('📌 Tableau'))}` : ''}<br>« ${lines(x.text)} »${x.note ? `<br><small class="fam-muted">${esc(t('Réponse : {n}', {n: x.note}))}</small>` : ''}${x.status !== 'refuse' && F().write ? ` <button type="button" class="fam-link" data-fc-del="${Number(x.id)}">${esc(t('Retirer'))}</button>` : ''}</li>`).join('')}</ul></div>` : ''}</section>`);
        here = null; document.title = `👪 ${t('🗞️ Quoi de neuf ?')}`;
        fresh = 0; badge();
    }

    /* ═════ 📌 le tableau ═════ */
    async function showBoard() {
        let d; try { d = await call('tableau'); } catch (e) { return fail(e); }
        page(`<section class="fam-card fc-board"><h1>${esc(t('📌 Le tableau de la famille'))}</h1>
            <p class="fam-muted">${esc(t('De courtes annonces pour tous. Pas de messages privés ici.'))}</p>
            ${d.items.length ? `<ul class="fc-notes">${d.items.map(x => `<li class="${x.pinned ? 'is-pinned' : ''}">${x.pinned ? `<span class="fc-pin">📌 ${esc(t('épinglée'))}</span>` : ''}<p class="fc-text">${lines(x.text)}</p>${x.page ? `<p>${link(x.page)}</p>` : ''}
                <small class="fam-muted">${esc(x.who)} · ${esc(day(x.at))}${x.pending ? ` · ⏳ ${esc(t('en attente d’accord'))}` : ''}</small>${x.mine && F().write ? ` <button type="button" class="fam-link" data-fc-del="${Number(x.id)}">${esc(t('Retirer'))}</button>` : ''}</li>`).join('')}</ul>` : `<p>${esc(t('Aucune annonce pour l’instant.'))}</p>`}
            ${F().write ? `<form class="fam-form" data-fc-notice novalidate><label>${esc(t('Ton annonce (280 lettres au plus)'))}<textarea name="text" rows="3" maxlength="280" required placeholder="${esc(t('ex. Fête de famille le 14 juillet, chez Odile.'))}"></textarea></label>
                <div class="fam-actions"><button type="submit" class="fam-button">${esc(t('Proposer l’annonce'))}</button></div><p class="fam-msg" data-fam-msg role="alert"></p></form>` : ''}</section>`);
        here = null; document.title = `👪 ${t('📌 Le tableau de la famille')}`;
    }

    /* ═════ les gestes ═════ */
    const again = () => (here ? reload() : /^#tableau/.test(location.hash) ? showBoard() : showNews());
    const sent = r => toast(r.pending ? t('Envoyé : il paraîtra quand la personne qui tient l’arbre l’aura accepté.') : t('Publié.'), {undo: async () => { await call('message_retirer', {body: {id: r.id}}); await again(); }});
    root.addEventListener('submit', async e => {
        const f = e.target.closest('[data-fc-form], [data-fc-notice]'); if (!f) return;
        e.preventDefault(); if (S.busy) return;
        const msg = f.querySelector('[data-fam-msg]'), text = f.elements.text.value; msg.textContent = '';
        if (!text.trim()) { msg.textContent = t('Écris d’abord quelques mots.'); return; }
        S.busy = true;
        try {
            const r = f.matches('[data-fc-notice]') ? await call('annoncer', {body: {text}}) : await call('commenter', {body: {kind: here.kind, id: here.id, text, parent: Number(f.dataset.parent) || 0, quote: f.querySelector('[data-fc-quote]') ? here.quote : ''}});
            if (here) here.quote = '';
            await again(); sent(r);
        } catch (err) { if (!err.silent) msg.textContent = err.message; } finally { S.busy = false; }
    });
    root.addEventListener('click', async e => {
        const tg = e.target;
        if (tg.closest('[data-fam-news]')) { location.hash = '#neuf'; return; }
        if (tg.closest('[data-fam-board]')) { location.hash = '#tableau'; return; }
        if (tg.closest('[data-fc-print]')) { window.print(); return; } // secours : la page de la famille n'a pas la fenêtre commune
        const rp = tg.closest('[data-fc-reply]');
        if (rp) { root.querySelector('.fc-list [data-fc-form]')?.remove(); rp.closest('.fc-acts').insertAdjacentHTML('afterend', formHtml(Number(rp.dataset.fcReply))); rp.closest('.fc-one').querySelector('[data-fc-form] textarea').focus(); return; }
        if (tg.closest('[data-fc-cancel]')) { tg.closest('[data-fc-form]').remove(); return; }
        if (tg.closest('[data-fc-unquote]')) { here.quote = ''; tg.closest('[data-fc-quote]').remove(); return; }
        if (tg.closest('[data-fc-pick]')) {
            if (!picked || !here) { toast(t('Choisis d’abord quelques mots dans le texte, avec la souris ou le doigt.')); return; }
            here.quote = picked.slice(0, 300); const box = root.querySelector('[data-fc-new]');
            if (box) { const old = box.querySelector('textarea')?.value || ''; box.innerHTML = formHtml(0, here.quote); const ta = box.querySelector('textarea'); ta.value = old; ta.focus(); }
            return;
        }
        const re = tg.closest('[data-fc-react]');
        if (re && here && !S.busy) {
            const before = here.data?.mine || '', next = before === re.dataset.fcReact ? '' : re.dataset.fcReact, at = {kind: here.kind, id: here.id};
            S.busy = true;
            try { const r = await call('reagir', {body: {...at, react: next}}); await reload();
                toast(!next ? t('Réaction retirée.') : r.pending ? t('Envoyé : il paraîtra quand la personne qui tient l’arbre l’aura accepté.') : t('Publié.'), {undo: async () => { await call('reagir', {body: {...at, react: before}}); await again(); }}); } catch (err) { fail(err); } finally { S.busy = false; }
            return;
        }
        const del = tg.closest('[data-fc-del]');
        if (del) { const id = Number(del.dataset.fcDel);
            try { await call('message_retirer', {body: {id}}); await again(); toast(t('Message retiré.'), {undo: async () => { await call('message_retirer', {body: {id, undo: 1}}); await again(); }}); } catch (err) { fail(err); } }
    });
    root.addEventListener('change', e => { if (e.target.matches('[data-fc-days]')) showNews(Number(e.target.value)); });

    /* ═════ dans la barre ═════ */
    const navHtml = () => `<button type="button" class="fam-link" data-fam-news>${esc(t('🗞️ Quoi de neuf ?'))} <span class="fam-new" data-fc-fresh${fresh ? '' : ' hidden'}>${esc(t('nouveau'))}</span></button>${F().board ? `<button type="button" class="fam-link" data-fam-board>${esc(t('📌 Tableau'))}</button>` : ''}`;
    const badge = () => { const b = root.querySelector('[data-fc-fresh]'); if (b) b.hidden = !fresh; };
    /** la venue est notée une fois par entrée ; puis « nouveau » si quelque chose a changé depuis la visite d'avant */
    async function visit() { try { await call('visite', {body: {}}); const d = await call('nouveautes'); fresh = d.total + (d.baskets ? 1 : 0); if (!/^#neuf/.test(location.hash)) badge(); else fresh = 0; } catch (_) { /* rien de grave : la page marche sans */ } }
    /** l'adresse d'un des écrans d'ici ? (app-famille.js le demande avant ses propres écrans) */
    function route(h) {
        const m = h.match(/^#c=(media|recit|souvenir|transcription):(\d+)$/);
        picked = ''; here = null;
        if (m) { showPage(m[1], Number(m[2])); return true; }
        if (h === '#neuf') { showNews(); return true; }
        if (h === '#tableau' && F().board) { showBoard(); return true; }
        return false;
    }
    return {route, visit, navHtml, slot, thread, pagesHtml};
};
