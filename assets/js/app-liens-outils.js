/*
 * 🔗 Liens entre outils (harmonisation 32, « options conseillées ») — un seul fichier pour les passerelles entre outils.
 * Rien ne bouge dans la base : ce qui est fait dans un outil peut en devenir une autre chose, et chacun garde un « ↗ » vers l'autre.
 * La mémoire des passages est côté serveur (lib/liens_outils.php, table tool_links) : ↶ Annuler retire ce qui a été créé.
 *
 *  - 📝 Notes rapides, menu ⋯ : 📒 Mettre dans le Journal, ⏰ En faire un rappel…, 📌 En faire une piste de l'enquête (noteMenuItems, decorateNotes)
 *  - 🤖 Pistes trouvées automatiquement : « 📌 Garder comme piste ▾ » (pisteAutoHtml)
 *  - 🔎 Pièce d'enquête avec un coût : « 💶 Ajouter au budget » (budgetChip) ; la ligne du budget a « ↗ » vers l'enquête (app-listes.js)
 *  - ⚖️ Dossier d'héritiers ↔ 📜 actes anciens de la même personne : une ligne, seulement quand il y a quelque chose (succCase, succAct)
 *  - 📚 Projet « Enquête » de l'Atelier : « 🔎 Il y a aussi une enquête … : Relier / Non merci » (atelierBanner, une fois par projet)
 *  - 🤔 Hypothèses : « Montrée aussi dans… » et « ✅ Ouvrir un dossier de preuve » (hypoSlot) ; le dossier dit d'où il vient (proofSlot) ;
 *    « 🤔 Voir aussi » (hypoAlso) : le même calcul dans le bloc « 🎲 Hypothèses en % », le tableau « pour / contre », le champ de fiche, l'enquête photo
 *  - 📇 Modèles 🚗 / 🔎 / 📅 de l'éditeur de listes : le vrai outil d'abord (templateGate) ; « 📤 Copier dans… » (recordsCopy)
 *  - 👤 Champs libres « Qui / Personne / Témoin » : « C'est peut-être … ? Relier / Non, texte libre » (le texte libre reste possible)
 * API : window.LCNDA_EXT.liensOutils. Essai : tests/test-harmo-liens.js
 */
(function () {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly'));
    const get = (action, q = {}) => A().api(action, q);
    const post = (action, body) => A().api(action, {}, {method: 'POST', body});
    const toast = (m, k) => A().toast?.(m, k);
    const err = e => toast(e?.message || String(e), 'error');
    const short = (s, n = 60) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };
    const undo = (msg, link, after, icon = '🔗') => A().undoToast?.(msg, {icon, undo: async () => { await post('lio_undo', Array.isArray(link) ? {link_ids: link} : {link_id: link}); after?.(); }});

    /* ═════ ↗ ouvrir ce qu'une chose est devenue ═════ */
    const KIND = {journal: ['📒', 'Journal'], reminder: ['⏰', 'Rappel'], lead: ['📌', 'Piste'], investigation: ['🔎', 'Enquête'], budget: ['💶', 'Budget'], proof: ['🔬', 'Dossier de preuve'],
        field_trip: ['🚗', 'Circuit'], archive_visit: ['🏛', 'Visite aux archives'], person: ['👤', 'Fiche'], hypothesis: ['🤔', 'Hypothèse'], board: Object.defineProperty(['🗂', SENS('Tableau', 'board')], 1, {get: () => T('Tableau', {ctx: 'enquete'})}), photo: ['📷', 'Enquête photo'],
        succ_act: ['📜', 'Acte ancien'], succ_case: ['⚖️', 'Dossier d’héritiers']};
    function go(set, mod) { Object.assign(S(), set); A().persistUiState?.(); return A().setModule?.(mod); }
    function openTarget(kind, id, more = {}) {
        id = Number(id) || 0;
        if (!['proof', 'hypothesis', 'photo'].includes(kind)) document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} }); // une page s'ouvre : les fenêtres par-dessus se ferment ; un dossier, une hypothèse s'ouvrent par-dessus
        switch (kind) {
            case 'journal': return ext.journal?.open?.({kind: 'note', id});
            case 'reminder': return go({listType: 'reminders'}, 'listes');
            case 'budget': return go({listType: 'research_budget'}, 'listes');
            case 'lead': return go({enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: Number(more.investigation_id) || 0, investigationFolderId: 0}, 'enquetes');
            case 'investigation': return go({enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: id, investigationFolderId: 0}, 'enquetes');
            case 'proof': return ext.preuve?.openCase?.(id);
            case 'field_trip': return go({listType: 'field_trips', hEdit: {list: 'field_trips', id}}, 'listes');
            case 'archive_visit': return go({listType: 'archive_visits', archiveVisitFocus: id}, 'listes');
            case 'person': return A().openPersonById?.(id);
            case 'hypothesis': return ext.hypotheses?.open?.(id);
            case 'board': return ext.openBoardById ? ext.openBoardById(id) : go({enquetesTab: 'tableaux', currentBoardId: id, currentInvestigationId: 0, currentBattueId: 0}, 'enquetes');
            case 'photo': return ext.enquetePhoto?.open?.(id);
            case 'succ_act': return ext.successions?.open?.(id);
            case 'succ_case': return ext.successoral?.openCase?.(id);
        }
        return null;
    }
    const openBtn = (kind, id, label, more = {}) => `<button type="button" class="lio-go" data-lio-open="${esc(kind)}:${Number(id) || 0}"${more.investigation_id ? ` data-lio-inv="${Number(more.investigation_id)}"` : ''}>↗ ${esc(label)}</button>`;
    document.addEventListener('click', e => {
        const b = e.target.closest?.('[data-lio-open]'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        const [k, id] = String(b.dataset.lioOpen).split(':');
        openTarget(k, id, {investigation_id: b.dataset.lioInv});
    }, true);

    /* ═════ 📝 Notes rapides ═════ */
    const NOTE = {links: new Map(), at: 0};
    async function noteLinks(ids, force = false) {
        const want = ids.filter(id => force || !NOTE.links.has(id));
        if (want.length) {
            try {
                const r = await get('lio_links', {src: 'note', keys: want.join(',')});
                want.forEach(id => NOTE.links.set(id, (r.links || {})[id] || []));
            } catch (_) { want.forEach(id => NOTE.links.set(id, [])); }
        }
        return NOTE.links;
    }
    const becameHtml = (links = []) => links.map(l => openBtn(l.kind, l.kind === 'lead' ? l.investigation_id : l.id, `${KIND[l.kind]?.[0] || '🔗'} ${T(l.kind === 'journal' ? 'Dans le Journal' : l.kind === 'reminder' ? 'Rappel' : 'Piste de « {t} »', {t: short(l.investigation_title || '', 40)})}`, l)).join('');
    /** après chaque dessin de la liste des notes : « ↗ 📒 Dans le Journal » etc. sous chaque note devenue autre chose */
    async function decorateNotes(list, notes) {
        if (!list || !notes?.length) return;
        const ids = notes.map(n => n.id).filter(Boolean);
        const map = await noteLinks(ids);
        list.querySelectorAll('.qn-item[data-qn-id]').forEach(li => {
            const ls = map.get(Number(li.dataset.qnId)) || []; li.querySelector('.lio-became')?.remove();
            if (ls.length) li.querySelector('.qn-item-meta')?.insertAdjacentHTML('beforeend', `<span class="lio-became">${becameHtml(ls)}</span>`);
        });
    }
    const repaintNotes = () => { const el = document.querySelector('.qn-win [data-qn-list]'); const st = ext.notesRapides?._state; if (el && st) decorateNotes(el, st.notes); };
    async function noteTo(n, to, more = {}) {
        try {
            const r = await post('lio_note_to', {note_id: n.id, to, ...more});
            const l = r.link; NOTE.links.set(n.id, [...(NOTE.links.get(n.id) || []).filter(x => x.kind !== to), l]); repaintNotes();
            const msg = to === 'journal' ? T('📒 Note mise dans le Journal : « {t} ». Elle reste aussi ici.', {t: short(l.title, 50)})
                : to === 'reminder' ? T('⏰ Rappel créé : « {t} ». La note reste ici.', {t: short(l.title, 50)})
                    : T('📌 Piste ajoutée à l’enquête « {e} ». La note reste ici.', {e: short(l.investigation_title, 50)});
            undo(msg, l.link_id, async () => { NOTE.links.delete(n.id); await noteLinks([n.id], true); repaintNotes(); }, KIND[to][0]);
        } catch (e) { err(e); }
    }
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const inDays = k => { const d = new Date(); d.setDate(d.getDate() + k); return iso(d); };
    function reminderMenu(btn, n) {
        const pick = async () => {
            const v = await A().askText?.({title: T('⏰ En faire un rappel'), message: T('La date du rappel, par exemple 2027-03-15.'), value: inDays(7), placeholder: 'AAAA-MM-JJ', okLabel: T('Créer le rappel')});
            if (v && String(v).trim()) noteTo(n, 'reminder', {due: String(v).trim()});
        };
        UI().menuAt?.(btn?.isConnected ? btn : document.querySelector('.qn-win [data-qn-list]'), [
            {key: 'd1', icon: '⏰', label: T('Demain'), run: () => noteTo(n, 'reminder', {due: inDays(1)})},
            {key: 'd7', icon: '⏰', label: T('Dans une semaine'), run: () => noteTo(n, 'reminder', {due: inDays(7)})},
            {key: 'd30', icon: '⏰', label: T('Dans un mois'), run: () => noteTo(n, 'reminder', {due: inDays(30)})},
            {key: 'pick', icon: '📅', label: T('Choisir la date…'), run: pick}], {id: 'liens-outils:rappel', title: T('Quand me le rappeler ?'), reorder: false});
    }
    async function leadFrom(n) {
        const c = n.ctx || {};
        if (c.investigation_id) return noteTo(n, 'lead', {investigation_id: c.investigation_id}); // écrite dans une enquête : une piste de celle-ci
        const ch = await ext.connexions?.chooseInvestigation?.({personId: Number(c.person_id) || 0, title: T('📌 En faire une piste : dans quelle enquête ?'), pickItem: false, newTitle: String(n.body || '').split('\n')[0].slice(0, 120)});
        if (!ch) return;
        if (ch.create) return noteTo(n, 'lead', {new_investigation: 1, title: ch.title, person_id: ch.person_id});
        return noteTo(n, 'lead', {investigation_id: ch.investigation_id});
    }
    /** les choix en plus du menu ⋯ d'une note (app-notes-rapides.js) */
    function noteMenuItems(btn, n) {
        if (ro() || !n?.id || !String(n.body || '').trim()) return [];
        const has = k => (NOTE.links.get(n.id) || []).some(l => l.kind === k);
        const inv = n.ctx?.investigation_id ? T('En faire une piste de « {e} »', {e: short(n.ctx.title || T('cette enquête'), 40)}) : T('En faire une piste d’enquête…');
        const items = [
            has('journal') ? null : {key: 'lio-journal', icon: '📒', label: T('Mettre dans le Journal'), run: () => noteTo(n, 'journal')},
            has('reminder') ? null : {key: 'lio-rappel', icon: '⏰', label: T('En faire un rappel…'), run: () => reminderMenu(btn, n)},
            has('lead') ? null : {key: 'lio-piste', icon: '📌', label: inv, run: () => leadFrom(n)}].filter(Boolean);
        return items.length ? ['-', ...items] : [];
    }

    /* ═════ 🤖 Pistes trouvées automatiquement ═════ */
    function pisteAutoHtml(r) {
        if (!r) return '';
        if (r.kept) return `<span class="lio-kept">📌 ${esc(T('Gardée comme piste'))} ${openBtn('lead', r.kept.investigation_id, short(r.kept.investigation_title || T('Enquête'), 40), r.kept)}</span>`;
        if (ro() || r.status === 'no') return '';
        return `<button type="button" class="button small secondary" data-lio-keep="${Number(r.id)}" data-lio-pid="${Number(r.person_id)}" data-lio-title="${esc(r.title)}" aria-haspopup="true">📌 ${esc(T('Garder comme piste'))} ▾</button>`;
    }
    async function keepPiste(b) {
        const id = Number(b.dataset.lioKeep), pid = Number(b.dataset.lioPid) || 0;
        const ch = await ext.connexions?.chooseInvestigation?.({personId: pid, title: T('📌 Garder comme piste : dans quelle enquête ?'), pickItem: false, newTitle: T('Pistes trouvées automatiquement')});
        if (ext.connexions?.chooseInvestigation && !ch) return;
        const host = b.closest('[data-pst-host]');
        const redraw = () => { try { document.dispatchEvent(new CustomEvent('lcnda:pistes-changed')); } catch (_) {} host?.__pstRedraw?.(); };
        try {
            const r = await post('lio_auto_keep', ch?.create ? {piste_id: id, new_investigation: 1, new_title: ch.title} : {piste_id: id, investigation_id: ch?.investigation_id || 0});
            undo(T('📌 Gardée comme piste dans l’enquête « {e} ».', {e: short(r.link?.investigation_title, 50)}), r.link.link_id, redraw, '📌');
            redraw();
        } catch (e) { err(e); }
    }

    /* ═════ 💶 Pièce d'enquête → Budget ═════ */
    const BUD = {q: new Map(), t: 0};
    /** sur une pièce qui a un coût (heritage-enquete-perso.js) : le bouton, puis l'état (déjà au budget ?) lu en une fois */
    function budgetChip(el, it) {
        if (!el || !it?.item_id || ro()) return;
        const box = el.querySelector('.investigation-item-actions'); if (!box || box.querySelector('[data-lio-budget]')) return;
        box.insertAdjacentHTML('beforeend', `<span class="lio-budget" data-lio-budget="${Number(it.item_id)}"><button type="button" class="button small secondary" data-lio-badd="${Number(it.item_id)}" data-lio-cost="${esc(it.cost)}" data-lio-depot="${esc(it.depot || '')}" title="${esc(T('Une ligne dans le Budget de recherche, avec ce coût : rien n’est ajouté sans ce clic.'))}">💶 ${esc(T('Ajouter au budget'))}</button></span>`);
        BUD.q.set(Number(it.item_id), true); clearTimeout(BUD.t); BUD.t = setTimeout(budgetState, 60);
    }
    async function budgetState() {
        const ids = [...BUD.q.keys()]; BUD.q.clear(); if (!ids.length) return;
        let links = {}; try { links = (await get('lio_links', {src: 'inv_item', keys: ids.join(',')})).links || {}; } catch (_) { return; }
        ids.forEach(id => { const l = (links[id] || []).find(x => x.kind === 'budget'); if (l) document.querySelectorAll(`[data-lio-budget="${id}"]`).forEach(s => { s.innerHTML = `<span class="lio-kept">💶 ${esc(T('Au budget'))} ${openBtn('budget', l.id, short(l.title, 30))}</span>`; }); });
    }
    async function budgetAdd(b) {
        const id = Number(b.dataset.lioBadd); b.disabled = true;
        try {
            const r = await post('lio_budget_add', {item_id: id, cost: b.dataset.lioCost || '', depot: b.dataset.lioDepot || ''});
            const back = b.closest('[data-lio-budget]');
            if (back) back.innerHTML = `<span class="lio-kept">💶 ${esc(T('Au budget'))} ${openBtn('budget', r.link.id, short(r.link.title, 30))}</span>`;
            undo(T('💶 Ajouté au Budget de recherche : {m}.', {m: Number(r.amount || 0).toLocaleString(undefined, {minimumFractionDigits: 0, maximumFractionDigits: 2})}), r.link.link_id, () => {
                const s = document.querySelector(`[data-lio-budget="${id}"]`); if (s) s.innerHTML = `<button type="button" class="button small secondary" data-lio-badd="${id}" data-lio-cost="${esc(b.dataset.lioCost || '')}" data-lio-depot="${esc(b.dataset.lioDepot || '')}">💶 ${esc(T('Ajouter au budget'))}</button>`;
            }, '💶');
        } catch (e) { b.disabled = false; err(e); }
    }

    /* ═════ ⚖️ Dossiers d'héritiers ↔ 📜 actes anciens ═════ */
    const ACT_ICON = {testament: '📜', partage: '⚖️', inventaire: '📋', donation: '🎁', vente: '🤝', contrat: '✍️', declaration: '🧾', autre: '📄'};
    const banner = (ico, html) => `<div class="lio-banner" role="note"><span class="lio-banner-ico" aria-hidden="true">${ico}</span><span class="lio-banner-txt">${html}</span></div>`;
    async function succCase(page, D) {
        if (!page || !D?.id || page.querySelector('.lio-banner[data-lio-succ]')) return;
        let r; try { r = await get('lio_succ', {case_id: D.id}); } catch (_) { return; }
        const acts = r.acts || []; if (!acts.length || !page.isConnected) return;
        const one = a => `${ACT_ICON[a.kind] || '📄'} ${openBtn('succ_act', a.id, `${T(a.kind_label)}${a.year ? ` (${a.year})` : a.date_text ? ` (${a.date_text})` : ''}`)}`;
        const html = `${esc(acts.length > 1 ? T('Il y a déjà {n} actes anciens pour {p} :', {n: acts.length, p: r.person?.name || ''}) : T('Il y a déjà un acte ancien pour {p} :', {p: r.person?.name || ''}))} ${acts.slice(0, 6).map(one).join(' · ')}${acts.length > 6 ? ' …' : ''}`;
        (page.querySelector('.ui-ph, .page-header, header') || page.firstElementChild)?.insertAdjacentHTML('afterend', banner('📜', html).replace('class="lio-banner"', 'class="lio-banner" data-lio-succ'));
    }
    async function succAct(page, actId) {
        if (!page || !actId || page.querySelector('.lio-banner[data-lio-succ]')) return;
        let r; try { r = await get('lio_succ', {act_id: actId}); } catch (_) { return; }
        const cs = r.cases || []; if (!cs.length || !page.isConnected) return;
        const html = cs.map(c => `${esc(T('Un dossier d’héritiers existe pour {p}', {p: c.person}))} ${openBtn('succ_case', c.id, T('Dossier n° {n}', {n: c.number || c.id}) + (c.title ? ` · ${short(c.title, 40)}` : ''))}`).join('<br>');
        (page.querySelector('.ui-ph, .page-header, header') || page.firstElementChild)?.insertAdjacentHTML('afterend', banner('⚖️', html).replace('class="lio-banner"', 'class="lio-banner" data-lio-succ'));
    }

    /* ═════ 📚 Atelier « Enquête » ↔ 🔎 enquête ═════ */
    async function atelierBanner(head, p, reload) {
        if (!head || !p?.id || p.kind !== 'enquete') return;
        let r; try { r = await get('lio_atelier', {project_id: p.id}); } catch (_) { return; }
        if (!head.isConnected || head.parentElement.querySelector('[data-lio-at]')) return;
        let html = '';
        if (r.linked) html = `${esc(T('Relié à l’enquête'))} ${openBtn('investigation', r.linked.id, `🔎 ${r.linked.title}`)}`;
        else if (r.ask && !ro()) html = `${esc(T('Il y a aussi une enquête « {t} »{p}.', {t: r.ask.title, p: r.ask.person ? ` (${r.ask.person})` : ''}))} ${openBtn('investigation', r.ask.id, T('Voir'))}
            <span class="lio-banner-acts"><button type="button" class="button small" data-lio-atlink="${r.ask.id}">🔗 ${esc(T('Relier'))}</button><button type="button" class="button small secondary" data-lio-atno="${r.ask.id}">${esc(T('Non merci'))}</button></span>`;
        if (!html) return;
        head.insertAdjacentHTML('afterend', banner('🔎', html).replace('class="lio-banner"', 'class="lio-banner" data-lio-at'));
        const bx = head.parentElement.querySelector('[data-lio-at]');
        bx.querySelector('[data-lio-atlink]')?.addEventListener('click', async () => {
            try {
                const x = await post('lio_atelier_choice', {project_id: p.id, investigation_id: r.ask.id, choice: 'link'});
                undo(T('🔗 Enquête « {t} » reliée au projet : elle est dans ses éléments.', {t: short(x.title, 50)}), x.link_id, () => reload?.());
                reload?.();
            } catch (e) { err(e); }
        });
        bx.querySelector('[data-lio-atno]')?.addEventListener('click', async () => {
            try { const x = await post('lio_atelier_choice', {project_id: p.id, investigation_id: r.ask.id, choice: 'no'}); bx.remove(); undo(T('D’accord : la question ne sera plus posée pour ce projet.'), x.link_id, () => reload?.(), '🔕'); } catch (e) { err(e); }
        });
    }

    /* ═════ 🤔 Hypothèses : « Montrée aussi dans… » et ✅ dossier de preuve ═════ */
    const later = fn => setTimeout(fn, 0);
    // réglage : compter aussi les tableaux à colonnes « 👍 pour / 👎 contre » (oui par défaut ; non : seulement les fiches « hypothèse », comme avant)
    const POUR = 'genealogie-hypo-pour';
    const pourOn = () => { try { return localStorage.getItem(POUR) !== '0'; } catch (_) { return true; } };
    function hypoSlot(d) {
        const h = d?.hypothesis; if (!h?.id) return '';
        later(() => fillHypo(h, d));
        return `<div class="lio-hypo" data-lio-hypo="${Number(h.id)}"></div>`;
    }
    async function fillHypo(h, d) {
        const slot = document.querySelector(`[data-lio-hypo="${Number(h.id)}"]`); if (!slot || slot.dataset.lioDone) return;
        slot.dataset.lioDone = '1';
        let r; try { r = await get('lio_hypo', {hypothesis_id: h.id, pour: pourOn() ? 1 : 0}); } catch (_) { return; }
        if (!slot.isConnected) return;
        const places = (r.places || []).map(placeBtn);
        const chosen = (d.options || []).find(o => o.chosen);
        const proof = r.proof ? `<p class="lio-line">🔬 ${esc(T('Dossier de preuve'))} ${openBtn('proof', r.proof.id, short(r.proof.title, 60))}</p>`
            : chosen && !ro() && !d.person?.locked ? `<p class="lio-line"><button type="button" class="button small" data-lio-hproof="${Number(h.id)}">✅ ${esc(T('Ouvrir un dossier de preuve sur « {x} »', {x: short(chosen.label, 50)}))}</button> <small class="muted">${esc(T('La question, la réponse retenue et ses preuves y sont reprises ; l’hypothèse reste ici.'))}</small></p>` : '';
        const opt = `<details class="lio-opt"><summary>⚙️ ${esc(T('Réglages avancés'))}</summary><label class="lio-line"><input type="checkbox" data-lio-pour ${pourOn() ? 'checked' : ''}> ${esc(T('Compter aussi les tableaux 👍 / 👎 « pour / contre »'))}</label><small class="muted">${esc(T('✓ trouve plus d’endroits où la question est pesée · ✗ un tableau « pour / contre » ne parle pas toujours d’une hypothèse'))}</small></details>`;
        slot.innerHTML = (places.length ? `<p class="lio-line">${esc(T('Montrée aussi dans :'))} ${places.join(' · ')}</p>` : '') + proof + opt;
        slot.querySelector('[data-lio-pour]')?.addEventListener('change', e => {
            try { localStorage.setItem(POUR, e.currentTarget.checked ? '1' : '0'); } catch (_) {}
            ALSO.clear(); delete slot.dataset.lioDone; fillHypo(h, d).then(() => slot.querySelector('.lio-opt')?.setAttribute('open', ''));
        });
        slot.querySelector('[data-lio-hproof]')?.addEventListener('click', async e => {
            const btn = e.currentTarget; btn.disabled = true;
            try {
                const x = await post('lio_hypo_proof', {hypothesis_id: h.id});
                undo(T('🔬 Dossier de preuve ouvert : « {t} » ({n} preuves reprises).', {t: short(x.link.title, 50), n: x.items}), x.link.link_id, () => { delete slot.dataset.lioDone; fillHypo(h, d); }, '🔬');
                delete slot.dataset.lioDone; fillHypo(h, d);
            } catch (e2) { err(e2); btn.disabled = false; }
        });
    }
    /** un endroit qui pèse des hypothèses : « ↗ 🔎 enquête « … » » */
    function placeBtn(x) { return openBtn(x.kind, x.id, `${KIND[x.kind]?.[0] || '🔗'} ${x.kind === 'person' ? T('fiche de {p}', {p: x.title}) : x.kind === 'board' ? T('tableau « {t} »', {t: short(x.title, 40)}) : x.kind === 'investigation' ? T('enquête « {t} »', {t: short(x.title, 40)}) : short(x.title, 50)}`); }
    /**
     * « 🤔 Voir aussi » : le même calcul que « Montrée aussi dans » (lio_hypo_also, lib/liens_outils.php), dans les autres endroits qui
     * pèsent des hypothèses pour une personne : bloc « 🎲 Hypothèses en % », tableau « pour / contre », champ de fiche, enquête photo.
     * q : {person_id | investigation_id | board_id | photo_id} (l'endroit où l'on est n'est pas redonné). Rien quand il n'y a rien.
     * Rend un emplacement vide (rempli juste après) ; fillHypoAlso(el, q) le remplit tout de suite.
     */
    const ALSO = new Map(); // une réponse par endroit, le temps d'un affichage (les blocs se redessinent souvent)
    function hypoAlso(q = {}) {
        const key = ['person_id', 'investigation_id', 'board_id', 'photo_id'].map(k => `${k}=${Number(q[k]) || 0}`).join('&');
        if (!/=[1-9]/.test(key)) return '';
        const fill = () => { const els = document.querySelectorAll(`[data-lio-also="${CSS.escape(key)}"]:not([data-lio-done])`); els.forEach(el => fillHypoAlso(el, q)); return els.length; };
        later(() => { if (!fill()) setTimeout(() => { if (!fill()) setTimeout(fill, 1200); }, 300); }); // posé un peu plus tard (après un chargement) : on repasse
        return `<div class="lio-also" data-lio-also="${esc(key)}"></div>`;
    }
    async function fillHypoAlso(el, q = {}) {
        if (!el || el.dataset.lioDone) return; el.dataset.lioDone = '1';
        const key = (el.dataset.lioAlso || JSON.stringify(q)) + (pourOn() ? '' : '&pour=0'), hit = ALSO.get(key);
        let r = hit && Date.now() - hit.at < 15000 ? hit.r : null;
        if (!r) { try { r = await get('lio_hypo_also', Object.fromEntries(Object.entries(q).filter(([k, v]) => ['person_id', 'investigation_id', 'board_id', 'photo_id'].includes(k) && Number(v) > 0).concat([['pour', pourOn() ? 1 : 0]]))); } catch (_) { return; } ALSO.set(key, {r, at: Date.now()}); }
        if (!el.isConnected) return;
        const places = (r.places || []).map(placeBtn);
        el.innerHTML = places.length ? `<p class="lio-line">🤔 ${esc(T('Voir aussi :'))} ${places.join(' · ')}</p>` : '';
    }
    /** dans un dossier de preuve venu d'une hypothèse : d'où il vient */
    async function proofSlot(box, caseId) {
        if (!box || !caseId) return;
        let r; try { r = await get('lio_from_proof', {case_id: caseId}); } catch (_) { return; }
        if (!r.hypothesis || !box.isConnected || box.querySelector('.lio-from')) return;
        box.insertAdjacentHTML('afterbegin', `<p class="lio-line lio-from">🤔 ${esc(T('Venu de l’hypothèse'))} ${openBtn('hypothesis', r.hypothesis.id, short(r.hypothesis.title, 60))}</p>`);
    }

    /* ═════ 📇 Modèles 🚗 / 🔎 / 📅 de l'éditeur de listes ═════ */
    const TOOL = {
        field_trip: {icon: '🚗', tool: 'Circuits sur le terrain', open: () => go({listType: 'field_trips'}, 'listes')},
        investigation: {icon: '🔎', tool: 'Enquêtes', open: () => go({enquetesTab: 'enquetes', currentInvestigationId: 0, currentBattueId: 0}, 'enquetes')},
        archive_visit: {icon: '📅', tool: 'Visites aux archives', open: () => go({listType: 'archive_visits'}, 'listes')}};
    function listKind(L) {
        const labels = (L?.definition?.fields || L?.fields || []).map(f => fold(f.label));
        const has = l => labels.includes(fold(l));
        if (has('Point de départ') && has('Étapes')) return 'field_trip';
        if (has('Question') && has('Pistes à suivre')) return 'investigation';
        if (has('Objet') && has('À emporter')) return 'archive_visit';
        return {'🚗': 'field_trip', '🔎': 'investigation', '📅': 'archive_visit'}[L?.icon] || '';
    }
    /** au choix d'un modèle 🚗 / 🔎 / 📅 : le vrai outil d'abord, « faire quand même une liste » ensuite */
    function templateGate(t, anchor, start, closeChooser) {
        const k = listKind(t), x = TOOL[k];
        if (!x || !UI().menuAt) return start();
        UI().menuAt(anchor, [
            {key: 'tool', icon: x.icon, label: T('Ouvrir « {t} » (conseillé)', {t: T(x.tool)}), run: () => { closeChooser?.(); x.open(); }},
            {key: 'list', icon: '📇', label: T('Faire quand même une liste'), run: start}],
            {id: 'liens-outils:modele', title: T('L’app a déjà un outil pour ça : « {t} ». Une liste à soi reste possible.', {t: T(x.tool)}), reorder: false});
    }
    /** dans une liste faite avec un de ces modèles : « 📤 Copier dans… » */
    function recordsCopy(bar, L, count) {
        const k = listKind(L), x = TOOL[k]; if (!bar || !x || ro() || !count || bar.querySelector('[data-lio-copy]')) return;
        bar.insertAdjacentHTML('beforeend', `<button type="button" class="button secondary" data-lio-copy="${Number(L.id)}" title="${esc(T('Chaque fiche devient un élément de l’outil ; la liste reste telle quelle. Une fiche déjà copiée ne l’est pas deux fois.'))}">📤 ${esc(T('Copier dans les {t}', {t: T(x.tool)}))}</button>`);
        bar.querySelector('[data-lio-copy]').addEventListener('click', async e => {
            const btn = e.currentTarget; btn.disabled = true;
            try {
                const r = await post('lio_list_copy', {list_id: L.id});
                const bits = [T('{n} copiée(s)', {n: r.count})];
                if (r.already) bits.push(T('{n} déjà copiée(s)', {n: r.already}));
                if (r.no_person) bits.push(T('{n} sans « Personne concernée » (une enquête en demande une)', {n: r.no_person}));
                if (!r.count) { toast(`📤 ${bits.join(' · ')}`); btn.disabled = false; return; }
                A().undoToast?.(`📤 ${T('Copié dans les {t} :', {t: T(x.tool)})} ${bits.join(' · ')}`, {icon: x.icon, undo: async () => { await post('lio_undo', {link_ids: r.link_ids}); }});
            } catch (e2) { err(e2); }
            btn.disabled = false;
        });
    }

    /* ═════ 👤 « C'est peut-être … ? » sous les champs libres Personne / Qui / Témoin ═════ */
    const WHO = /^(who|whotxt|whot|witness|temoin|person_text|personne|qui)$/i;
    const isWho = el => el?.matches?.('input:not([type]), input[type="text"], input[type="search"]') && (WHO.test(el.name || '') || el.hasAttribute('data-lio-who')) && !el.closest('[data-lio-nowho]') && !/ton nom|your name/i.test(el.placeholder || '');
    const whoCache = new Map();
    let whoT = 0;
    function whoBox(input) {
        let b = input.parentElement?.querySelector(':scope > .lio-who');
        if (!b) { input.insertAdjacentHTML('afterend', '<div class="lio-who" hidden></div>'); b = input.nextElementSibling; }
        return b;
    }
    async function whoCheck(input) {
        if (ro() || !input.isConnected) return;
        const q = String(input.value || '').trim(), f = fold(q), box = whoBox(input);
        if (f.split(' ').length < 2) { box.hidden = true; box.innerHTML = ''; box.dataset.lioF = ''; return; }
        let r = whoCache.get(f);
        if (!r) { try { r = await get('lio_name', {q}); } catch (_) { return; } whoCache.set(f, r); }
        if (fold(input.value) !== f) return;
        if (r.free || (!r.chosen && !(r.people || []).length)) { box.hidden = true; box.innerHTML = ''; box.dataset.lioF = ''; return; }
        if (box.dataset.lioF === f && !box.hidden) return; // déjà montré pour ce nom (un clic sur « Relier » fait aussi sortir du champ)
        box.dataset.lioF = f;
        if (r.chosen) { box.innerHTML = `👤 ${openBtn('person', r.chosen.id, r.chosen.name)}`; box.hidden = false; return; }
        box.innerHTML = r.people.map(p => `<span class="lio-who-one">👤 ${esc(T('C’est peut-être {p}{d} ?', {p: p.name, d: p.dates ? ` (${p.dates})` : ''}))}
            <button type="button" class="button small" data-lio-whoyes="${p.id}" data-lio-whoname="${esc(p.name)}">${esc(T('Relier'))}</button></span>`).join('')
            + `<button type="button" class="button small secondary" data-lio-whono>${esc(T('Non, texte libre'))}</button>`;
        box.hidden = false;
        box.querySelectorAll('[data-lio-whoyes]').forEach(btn => btn.addEventListener('click', async () => {
            const pid = Number(btn.dataset.lioWhoyes), name = btn.dataset.lioWhoname;
            try {
                const x = await post('lio_name_choice', {name: q, person_id: pid});
                whoCache.delete(f); whoCache.set(fold(name), {chosen: {id: pid, name}, people: []});
                input.value = name; input.dispatchEvent(new Event('input', {bubbles: true})); input.dispatchEvent(new Event('change', {bubbles: true}));
                box.innerHTML = `👤 ${openBtn('person', pid, name)}`;
                A().undoToast?.(T('👤 Relié à la fiche de {p}.', {p: name}), {icon: '👤', undo: async () => { await post('lio_name_choice', {name: q, reset: 1}); await post('lio_name_choice', {name, reset: 1}); whoCache.clear(); box.dataset.lioF = ''; input.value = q; input.dispatchEvent(new Event('input', {bubbles: true})); whoCheck(input); }});
                return x;
            } catch (e) { err(e); }
        }));
        box.querySelector('[data-lio-whono]')?.addEventListener('click', async () => {
            try { await post('lio_name_choice', {name: q, person_id: 0}); whoCache.set(f, {free: true, people: []}); box.hidden = true; box.innerHTML = ''; } catch (e) { err(e); }
        });
    }
    document.addEventListener('input', e => { const el = e.target; if (!isWho(el)) return; clearTimeout(whoT); whoT = setTimeout(() => whoCheck(el), 650); }, true);
    document.addEventListener('focusout', e => { const el = e.target; if (isWho(el) && String(el.value || '').trim()) { clearTimeout(whoT); whoCheck(el); } }, true);

    /* ═════ clics communs ═════ */
    document.addEventListener('click', e => {
        const k = e.target.closest?.('[data-lio-keep]'); if (k) { e.preventDefault(); return keepPiste(k); }
        const b = e.target.closest?.('[data-lio-badd]'); if (b) { e.preventDefault(); return budgetAdd(b); }
        return null;
    });

    ext.liensOutils = {open: openTarget, noteMenuItems, decorateNotes, pisteAutoHtml, budgetChip, succCase, succAct, atelierBanner, hypoSlot, hypoAlso, fillHypoAlso, proofSlot, templateGate, recordsCopy, listKind, _who: whoCheck};
})();
