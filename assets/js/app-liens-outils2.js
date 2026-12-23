/*
 * 🔗 Liens entre outils, deuxième lot — les passerelles qui manquaient, chacune avec un « ↗ » dans les deux sens.
 * Rien ne bouge dans la base : les paires reliées sont dans cx_links, les choses créées d'un clic dans tool_links (« ↶ Annuler »).
 * Serveur : lib/liens_outils2.php (actions lio2_*). Essai : tests/test-liens-outils2.js
 *
 *  1 ✉️ Courrier ↔ 🏛 demande d'archives (créée ou reliée) ; « 📬 Réponse reçue » : la demande passe « reçue », la lacune se ferme
 *  2 🏛 Les demandes avec une date dans Mon agenda et Ma semaine (lib/calendars.php, lib/semaine.php) ; ⏰ rappel → demande
 *  3 🔬 Dossier de preuve : acte transcrit, page de recueil, média, piste d'enquête comme pièces (heritage-preuve.js) ; dossier ↔ enquête
 *  4 📑 Dépouillement : « 📜 actes transcrits de ces pages » ; l'acte transcrit dit de quel dépouillement il vient
 *  5 🕳 Lacune → « Demander ce qui manque ▾ » (demande ou courrier) ; elle se ferme à la réponse
 *  6 📜 Fiche → source : « Voir l'acte transcrit ↗ » (la citation garde l'acte d'où elle vient)
 *  7-8 🚗 Étape de circuit « archives » → feuille de visite ; étape ↔ tombe, maison ; tombes géolocalisées proposées
 *  9 🏛 Le service d'archives de la visite, la demande, le dépouillement, le courrier : proposé, jamais appliqué tout seul ; horaires, adresse
 * 10 💶 « Ajouter au budget » depuis un courrier, une demande, une visite
 * 11 ⚖️ Acte de succession ↔ étude de notaire, ↔ transcription « acte notarié »
 * 12 🧬 « Contacter ce cousin ADN » : une fiche du répertoire (🔒 confidentielle), et un courrier si on veut
 * 13 🗂 Papier de famille ↔ recueil (recueil_links)
 * 14 🗺 Carte ancienne ↔ lieu ; montrée dans la fiche du village
 * 15 📒 Fiche thématique ↔ fiche, lieu, enquête (un vrai rattachement)
 * Mode consultation, invité, base en lecture seule : on voit les liens, aucun bouton qui écrit ; jamais de vivant ni de confidentiel.
 * API : window.LCNDA_EXT.liensOutils2 = {open, choose, refresh}
 */
(function () {
    'use strict';
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const S = () => A().state || {};
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && v[k] != null ? v[k] : m)));
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const ro = () => !!(document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || window.LCNDA_GUEST);
    const get = (action, q = {}) => A().api(action, q);
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r?.result ?? r; };
    const toast = (m, k) => A().toast?.(m, k);
    const err = e => toast(e?.message || String(e), 'error');
    const undoToast = (m, o) => (A().undoToast ? A().undoToast(m, o) : toast(m));

    const ICON = {courrier: '✉️', request: '🏛', gap: '🕳', reminder: '⏰', proof: '🔬', investigation: '🔎', visit: '🏛', trip_stop: '🚗', grave: '🪦', house: '🏠', budget: '💶', succ_act: '📜',
        transcription: '📜', act_transcription: '📜', digest: '📑', dna_match: '🧬', contact: '📇', family_paper: '🗂', recueil: '📚', recueil_page: '📚', media: '🖼', old_map: '🗺', place: '📍',
        topic_sheet: '📒', person: '👤', service: '🏛', investigation_item: '🔎', tresor: '✨', cousinade: '🎉', colis: '📦',
        museum: '🏛', crisis: '🦠', movement: '🌍', family_object: '🏺', family_memory: '📜', source: '📚', layout_doc: '📐', questionnaire: '💬', change: '🕘'};
    const NAME = {courrier: 'Courrier', request: 'Demande d’archives', gap: 'Lacune d’archives', reminder: 'Rappel', proof: 'Dossier de preuve', investigation: 'Enquête', visit: 'Visite aux archives',
        trip_stop: 'Étape de circuit', grave: 'Tombe', house: 'Maison', budget: 'Budget', succ_act: 'Acte de succession', transcription: 'Transcription d’acte', act_transcription: 'Acte transcrit',
        digest: 'Dépouillement', dna_match: 'Correspondance ADN', contact: 'Contact', family_paper: 'Papier de famille', recueil: 'Recueil', recueil_page: 'Page de recueil', media: 'Média',
        old_map: 'Carte ancienne', place: 'Lieu', topic_sheet: 'Fiche thématique', person: 'Fiche', service: 'Service d’archives', investigation_item: 'Piste d’enquête', tresor: 'Trésor', cousinade: 'Cousinade', colis: 'Colis',
        museum: 'Musée de famille', crisis: 'Épidémies, guerres, hivers', movement: 'Grands mouvements', family_object: 'Objet de famille', family_memory: 'Souvenir de famille', source: 'Source',
        layout_doc: 'Livre de famille', questionnaire: 'Questions aux proches', change: 'Journal des modifications'};
    /** ce qu'on peut relier à la main depuis chaque sorte (« 🔗 Relier… ») — le serveur vérifie la même liste (LIO2_PAIRS) */
    const PAIRS = {courrier: ['request', 'gap', 'budget', 'dna_match'], request: ['courrier', 'reminder', 'gap', 'budget'], gap: ['request', 'courrier'], reminder: ['request', 'person'], proof: ['investigation'],
        investigation: ['proof', 'topic_sheet'], trip_stop: ['visit', 'grave', 'house'], visit: ['trip_stop', 'budget'], grave: ['trip_stop'], house: ['trip_stop'], budget: ['courrier', 'request', 'visit'],
        succ_act: ['transcription'], transcription: ['succ_act', 'digest'], digest: ['transcription'], dna_match: ['contact', 'courrier', 'person'], contact: ['dna_match'],
        topic_sheet: ['person', 'place', 'investigation'], person: ['topic_sheet', 'reminder', 'dna_match'], place: ['topic_sheet', 'service'], service: ['place']};

    /* ═════════════ ↗ ouvrir n'importe quoi ═════════════ */
    const closeDialogs = () => document.querySelectorAll('dialog[open]').forEach(d => { try { d.close(); } catch (_) {} });
    /** après un changement d'écran : l'élément visé, montré un instant */
    function focusLater(sel, tries = 30) {
        const el = document.querySelector(sel);
        if (el) { const row = el.closest('tr, article, li, .card') || el; row.scrollIntoView({block: 'center', behavior: 'smooth'}); row.classList.add('lio2-focus'); setTimeout(() => row.classList.remove('lio2-focus'), 2400); return; }
        if (tries > 0) setTimeout(() => focusLater(sel, tries - 1), 120);
    }
    /** la liste ouverte : on ouvre l'élément (son bouton ✎), puis on le montre */
    function clickLater(sel, then, tries = 40) { const el = document.querySelector(sel); if (el) { el.click(); return focusLater(then); } if (tries > 0) setTimeout(() => clickLater(sel, then, tries - 1), 120); }
    const goList = (type, more = {}) => { closeDialogs(); Object.assign(S(), {listType: type}, more); A().setModule?.('listes'); };
    async function open(kind, id, x = {}) {
        id = Number(id) || 0; if (!id) return; if (id < 0) id = 0;
        const st = S(), app = A();
        switch (kind) {
            case 'courrier': goList('courriers'); return focusLater(`[data-lio2-host="courrier:${id}"]`);
            case 'request': case 'gap': {
                if (ext.openArchiveAux) { await ext.openArchiveAux(kind === 'gap' ? 'gaps' : 'requests'); return focusLater(`[data-lio2-row="${kind}:${id}"]`); }
                closeDialogs(); Object.assign(st, {researchKind: 'archive_digest', archiveDigestAdding: false, [kind === 'gap' ? 'archiveDigestOpenGaps' : 'archiveDigestOpenRequests']: true}); st.archiveDigestSearch = {}; app.setModule?.('recherche');
                return focusLater(`[data-lio2-row="${kind}:${id}"]`);
            }
            case 'reminder': goList('reminders'); return focusLater(`[data-lio2-host="reminder:${id}"]`);
            case 'proof': return ext.preuve?.openCase ? ext.preuve.openCase(id) : toast(T('Les dossiers de preuve ne sont pas chargés.'), 'error');
            case 'investigation': closeDialogs(); Object.assign(st, {currentInvestigationId: id, enquetesTab: 'enquetes', currentBattueId: 0}); return app.setModule?.('enquetes');
            case 'investigation_item': return open('investigation', x.inv || 0);
            case 'visit': goList('archive_visits', {archiveVisitFocus: id}); return;
            case 'trip_stop': goList('field_trips', {hEdit: {list: 'field_trips', id: Number(x.trip_id) || 0}}); return focusLater(`[data-lio2-host="trip_stop:${id}"]`);
            case 'grave': if (x.person_id) { closeDialogs(); return app.openPersonById ? app.openPersonById(Number(x.person_id)) : (st.currentPersonId = Number(x.person_id), app.setModule?.('personnes')); } return goList('graves');
            case 'house': closeDialogs(); return ext.openHouse ? ext.openHouse(id) : goList('houses');
            case 'budget': goList('research_budget'); return focusLater(`[data-lio2-host="budget:${id}"]`);
            case 'succ_act': closeDialogs(); return ext.successions?.open ? ext.successions.open(id) : null;
            case 'transcription': case 'act_transcription': return ext.openActTranscriber ? ext.openActTranscriber({id}) : toast(T('L’Atelier de transcription n’est pas chargé.'), 'error');
            case 'digest': closeDialogs(); return ext.openDepouillement ? ext.openDepouillement(id, x.page || '') : null;
            case 'dna_match': closeDialogs(); st.adnTab = 'matches'; return app.setModule?.('adn');
            case 'contact': return goList('living_contacts');
            case 'family_paper': return goList('family_papers', {hEdit: {list: 'family_papers', id}});
            case 'recueil': closeDialogs(); return ext.openRecueil ? ext.openRecueil(id) : null;
            case 'recueil_page': closeDialogs(); return ext.openRecueil ? ext.openRecueil(Number(x.recueil) || 0, id) : null;
            case 'media': return ext.openDocMedia ? ext.openDocMedia(id) : app.openMedia?.(id);
            case 'old_map': return goList('old_maps', {hEdit: {list: 'old_maps', id}});
            case 'place': closeDialogs(); return ext.openPlace ? ext.openPlace(id) : null;
            case 'topic_sheet': closeDialogs(); st.ficheId = id; return app.setModule?.('fiches');
            case 'person': closeDialogs(); return app.openPersonById ? app.openPersonById(id) : (st.currentPersonId = id, app.setModule?.('personnes'));
            case 'service': return goList('archive_services', {archiveServiceId: id, complEtudes: false});
            case 'tresor': closeDialogs(); return ext.tresors?.open && x.tkind && (ext.tresorFeatures || []).some(f => f.key === x.tkind) ? ext.tresors.open(x.tkind) : app.setModule?.('tresors');
            case 'cousinade': closeDialogs(); return ext.cousinade?.open ? ext.cousinade.open(id) : goList('cousinades');
            case 'colis': closeDialogs(); return ext.colis?.openPage ? ext.colis.openPage() : null;
            case 'doubt': closeDialogs(); return ext.doutes?.open ? ext.doutes.open(Number(x.person_id) || 0) : null;
            case 'journal': return goList('research_journal');
            // 4e lot (lib/liens_outils4.php)
            case 'museum': closeDialogs(); return ext.openMuseum ? ext.openMuseum(id, Number(x.room) || 0) : null;
            case 'crisis': return goList('historical_context');
            case 'movement': return goList('grands_mouvements');
            case 'family_object': goList('family_objects'); return clickLater(`#workspace [data-edit-object="${id}"]`, `[data-lio2-host="family_object:${id}"]`);
            case 'family_memory': goList('family_memories'); return clickLater(`#workspace [data-edit-memory="${id}"]`, `[data-lio2-host="family_memory:${id}"]`);
            case 'source': closeDialogs(); Object.assign(st, {listType: 'sources_list', currentSourceId: id}); return ext.openSource ? ext.openSource(id) : app.setModule?.('listes');
            case 'layout_doc': closeDialogs(); return ext.openLayoutDoc ? ext.openLayoutDoc(id) : null;
            case 'questionnaire': closeDialogs(); Object.assign(st, {qpEdit: {id}, listType: 'family_questions'}); return app.setModule?.('listes');
            case 'change': closeDialogs(); Object.assign(st, {maintenanceTab: 'changes'}); return app.setModule?.('maintenance');
        }
    }
    document.addEventListener('click', e => {
        const b = e.target.closest('[data-lio2-open]'); if (!b) return;
        e.preventDefault(); e.stopPropagation();
        const [k, id] = String(b.dataset.lio2Open).split(':');
        open(k, Number(id) || (['doubt', 'journal'].includes(k) ? -1 : 0), {trip_id: b.dataset.lio2Trip, person_id: b.dataset.lio2Person, page: b.dataset.lio2Page, recueil: b.dataset.lio2Recueil, inv: b.dataset.lio2Inv, tkind: b.dataset.lio2Tkind, room: b.dataset.lio2Room})?.catch?.(err);
    }, true);

    const chip = (it, {unlink = true} = {}) => `<span class="lio2-chip"><button type="button" class="lio2-open" data-lio2-open="${esc(it.kind)}:${Number(it.id)}" data-lio2-trip="${Number(it.trip_id) || 0}" data-lio2-person="${Number(it.person_id) || 0}" data-lio2-page="${esc(it.page || '')}"${it.room != null ? ` data-lio2-room="${Number(it.room) || 0}"` : ''}${it.tkind ? ` data-lio2-tkind="${esc(it.tkind)}"` : ''} title="${esc(T(NAME[it.kind] || it.label || ''))}"><span aria-hidden="true">${ICON[it.kind] || '🔗'}</span> ${esc(it.title)}${it.page ? ` <small>${esc(T('p. {p}', {p: it.page}))}</small>` : ''}${it.sub ? ` <small class="lio2-sub">${esc(it.sub)}</small>` : ''} ↗</button>${unlink && it.link_id && !ro() ? `<button type="button" class="lio2-x" data-lio2-unlink="${Number(it.link_id)}" title="${esc(T('Délier'))}" aria-label="${esc(T('Délier'))}">×</button>` : ''}</span>`;

    /* ═════════════ choisir une chose (« 🔗 Relier… », pièces d'un dossier, service, lieu, recueil) ═════════════ */
    function choose(kind, {title = '', sort = ''} = {}) {
        if (ro() || !ext.openDialog) return Promise.resolve(null);
        return new Promise(resolve => {
            let done = false;
            const dlg = ext.openDialog({eyebrow: '🔗 ' + T('RELIER'), title: title || T('Choisir : {what}', {what: T(NAME[kind] || kind)}), submitLabel: 'Fermer', onSubmit: () => true,
                body: `<div class="lio2-choose"><label><span class="pk-lab">${esc(T('Chercher'))}</span><input type="search" data-lio2-q placeholder="${esc(T('Un mot du titre…'))}" autocomplete="off"></label><ul class="lio2-results" data-lio2-results></ul></div>`,
                onOpen: () => {}});
            if (!dlg) return resolve(null);
            dlg.classList.add('lio2-choose-dlg');
            const q = dlg.querySelector('[data-lio2-q]'), box = dlg.querySelector('[data-lio2-results]');
            let t = 0, items = [];
            const run = async () => {
                let r; try { r = await get('lio2_search', {kind, q: q.value.trim(), sort}); } catch (e) { box.innerHTML = `<li class="muted">${esc(e.message)}</li>`; return; }
                items = r.items || [];
                box.innerHTML = items.length ? items.map((it, i) => `<li><button type="button" class="lio2-pick" data-lio2-pick="${i}"><span aria-hidden="true">${ICON[it.kind] || ICON[kind] || '🔗'}</span> ${esc(it.title)}${it.sub ? ` <small class="muted">${esc(it.sub)}</small>` : ''}</button></li>`).join('') : `<li>${window.LCNDA_APP.empty(T('Rien trouvé.'))}</li>`;
            };
            q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 220); });
            box.addEventListener('click', e => { const b = e.target.closest('[data-lio2-pick]'); if (!b) return; done = true; resolve(items[Number(b.dataset.lio2Pick)] || null); dlg.close(); });
            dlg.addEventListener('close', () => { if (!done) resolve(null); });
            run(); setTimeout(() => q.focus(), 30);
        });
    }

    /* ═════════════ les gestes ═════════════ */
    async function linkTo(kind, id, other, opts = {}) {
        const it = await choose(other, opts); if (!it) return;
        let r; try { r = await post('lio2_link', {a_kind: kind, a_id: id, b_kind: other, b_id: it.id}); } catch (e) { return err(e); }
        refresh();
        undoToast(T('🔗 Relié : « {t} »', {t: it.title}), {undo: async () => { await post('lio2_unlink', {link_id: r.link_id}); refresh(); }});
    }
    async function unlink(linkId) {
        let r; try { r = await post('lio2_unlink', {link_id: linkId}); } catch (e) { return err(e); }
        refresh();
        undoToast(T('Lien retiré.'), {undo: async () => { await post('lio2_relink', r.restore); refresh(); }});
    }
    async function make(from, fromId, to, more = {}, msg = '') {
        let r; try { r = await post('lio2_make', {from, from_id: fromId, to, ...more}); } catch (e) { err(e); return null; }
        refresh();
        undoToast(msg || T('{icon} Créé : « {t} »', {icon: ICON[to] || '🔗', t: r.made?.title || ''}), {undo: async () => { await post('lio2_undo', {undo_id: r.undo_id}); refresh(); }});
        return r;
    }
    async function toBudget(kind, id) {
        const v = await A().askText?.({title: T('💶 Ajouter au budget'), message: T('Le montant (en euros). Laisse vide si tu ne le connais pas encore.'), placeholder: '12,50', okLabel: T('Ajouter au budget'), inputMode: 'decimal'});
        if (v === null || v === undefined) return;
        make(kind, id, 'budget', {amount: String(v).trim()}, T('💶 Ajouté au budget.'));
    }
    async function received(kind, id) {
        let r; try { r = await post('lio2_received', {kind, id}); } catch (e) { return err(e); }
        refresh(); document.dispatchEvent(new CustomEvent('lcnda:lio2-changed'));
        undoToast(T('📬 Réponse reçue : ce qui était relié suit.'), {undo: async () => { await post('lio2_restore', {prev: r.prev}); refresh(); }});
    }
    async function setService(kind, id, sid, name) {
        let r; try { r = await post('lio2_service', {kind, id, service_id: sid}); } catch (e) { return err(e); }
        refresh();
        undoToast(sid ? T('🏛 Service choisi : « {t} »', {t: name}) : T('🏛 Service retiré.'), {undo: async () => { await post('lio2_service', {kind, id, service_id: r.prev || 0}); refresh(); }});
    }
    async function reminderFor(id, info) {
        const due = /^\d{4}-\d{2}-\d{2}/.test(info.due || '') ? info.due.slice(0, 10) : '';
        let r; try { r = await post('cx_write', {op: 'reminder_add', title: T('Relancer : {t}', {t: info.title}), due, request_id: id}); } catch (e) { return err(e); }
        const rid = Number(r.reminder_id || r.result?.reminder_id) || 0;
        refresh();
        undoToast(T('⏰ Rappel créé pour cette demande.'), {undo: async () => { if (rid) await A().api('delete_standalone_reminder', {}, {method: 'POST', body: {id: rid}}); refresh(); }});
    }

    /* ═════════════ le panneau ═════════════ */
    function serviceHtml(kind, id, sv) {
        if (!sv) return '';
        const s = sv.service, w = !ro();
        if (s) return `<div class="lio2-service"><span class="lio2-chip"><button type="button" class="lio2-open" data-lio2-open="service:${Number(s.id)}"><span aria-hidden="true">🏛</span> ${esc(s.name)} ↗</button>${w ? `<button type="button" class="lio2-x" data-lio2-svc-clear title="${esc(T('Retirer le service'))}" aria-label="${esc(T('Retirer le service'))}">×</button>` : ''}</span>
            ${s.address ? `<small>📍 ${esc(s.address)}</small>` : ''}${s.opening_hours ? `<small>🕘 ${esc(s.opening_hours)}</small>` : ''}${s.phone ? `<small>☎ ${esc(s.phone)}</small>` : ''}</div>`;
        if (!w) return '';
        const sug = (sv.suggest || []).map(x => `<button type="button" class="button small secondary" data-lio2-svc="${Number(x.id)}" data-lio2-svc-name="${esc(x.name)}">${esc(T('C’est « {t} » ?', {t: x.name}))}</button>`).join(' ');
        return `<div class="lio2-service is-empty">${sug ? `<span class="ui-hint">🏛 ${esc(sv.notary ? T('Étude de notaire :') : T('Service d’archives :'))}</span> ${sug}` : ''} <button type="button" class="link-button" data-lio2-svc-pick>${esc(sv.notary ? T('🏛 Choisir l’étude de notaire…') : T('🏛 Choisir le service d’archives…'))}</button></div>`;
    }
    function actionsOf(kind, id, info) {
        const L = info.links || [], has = k => L.some(x => x.kind === k), out = [];
        const add = (icon, label, run, help = '', rel = false) => out.push({icon, label: T(label), help: help ? T(help) : '', run, rel});
        if (ro()) return out;
        const rel = () => (PAIRS[kind] || []).forEach(o => out.push({icon: ICON[o] || '🔗', label: kind === 'dna_match' && o === 'person' ? T('Relier : ancêtre commun supposé') : T('Relier : {what}', {what: T(NAME[o])}), help: '', rel: true, run: () => linkTo(kind, id, o, o === 'transcription' && kind === 'succ_act' ? {sort: 'notarial'} : {})}));
        switch (kind) {
            case 'courrier':
                if (!has('request')) add('🏛', 'En faire une demande d’archives', () => make('courrier', id, 'request', {}, T('🏛 Demande d’archives créée, reliée au courrier.')), 'Elle suit le courrier : réponse reçue → demande reçue');
                if (!has('budget')) add('💶', 'Ajouter au budget', () => toBudget('courrier', id));
                break;
            case 'request':
                if (!['received', 'done', 'cancelled'].includes(info.status)) add('📬', 'Réponse reçue', () => received('request', id), 'La lacune reliée se ferme');
                if (!has('budget')) add('💶', 'Ajouter au budget', () => toBudget('request', id));
                add('⏰', 'Un rappel pour cette demande', () => reminderFor(id, info));
                break;
            case 'gap':
                if (info.status !== 'closed') {
                    add('🏛', 'Demander ce qui manque : une demande d’archives', () => make('gap', id, 'request', {}, T('🏛 Demande créée pour cette lacune.')));
                    add('✉️', 'Demander ce qui manque : un courrier', () => make('gap', id, 'courrier', {}, T('✉️ Courrier créé pour cette lacune.')));
                    if (has('request') || has('courrier')) add('📬', 'Réponse reçue : fermer la lacune', () => received('gap', id));
                }
                break;
            case 'visit': if (!has('budget')) add('💶', 'Ajouter au budget', () => toBudget('visit', id)); break;
            case 'trip_stop': if (info.can_visit && !has('visit')) add('🏛', 'Préparer la feuille de visite', () => make('trip_stop', id, 'visit', {}, T('🏛 Feuille de visite créée, à la date de l’étape.'))); break;
            case 'dna_match': if (!has('contact')) { add('📇', 'Contacter ce cousin ADN', () => make('dna_match', id, 'contact', {}, T('📇 Ajouté au répertoire (🔒 confidentiel).'))); add('✉️', 'Contacter ce cousin ADN, avec un courrier', () => make('dna_match', id, 'contact', {courrier: 1}, T('📇 Ajouté au répertoire, ✉️ courrier préparé (🔒 confidentiel).'))); } break;
            case 'old_map': add('📍', info.place ? 'Changer le lieu de la carte' : 'Le lieu de cette carte', () => placeOfMap(id, info)); break;
            case 'family_paper': add('📚', 'Relier à un recueil', () => paperToRecueil(id)); break;
        }
        rel();
        return out;
    }
    async function placeOfMap(id, info) {
        const it = await choose('place'); if (!it) return;
        let r; try { r = await post('lio2_place', {old_map_id: id, place_id: it.id}); } catch (e) { return err(e); }
        refresh();
        undoToast(T('📍 Carte reliée à « {t} »', {t: it.title}), {undo: async () => { await post('lio2_place', {old_map_id: id, place_id: r.prev || 0}); refresh(); }});
    }
    async function paperToRecueil(id) {
        const it = await choose('recueil'); if (!it) return;
        let r; try { r = await post('save_recueil_link', {recueil_id: it.id, entity_type: 'family_paper', entity_key: String(id), note: ''}); } catch (e) { return err(e); }
        const lid = Number(r?.id || r?.link_id) || 0;
        refresh();
        undoToast(T('📚 Relié au recueil « {t} »', {t: it.title}), {undo: async () => { if (lid) await post('delete_recueil_link', {id: lid}); refresh(); }});
    }
    function panelHtml(kind, id, info, compact) {
        const L = (info.links || []).slice();
        const extra = [];
        if (kind === 'digest' && info.tx?.length) extra.push(`<div class="lio2-line"><b>📜 ${esc(T('Actes transcrits de ces pages'))}</b> ${info.tx.map(x => chip(x, {unlink: false})).join('')}</div>`);
        if (kind === 'transcription') {
            if (info.digests?.length) extra.push(`<div class="lio2-line"><b>📑 ${esc(T('Vient du dépouillement'))}</b> ${info.digests.map(x => chip(x, {unlink: false})).join('')}</div>`);
            if (info.proofs?.length) extra.push(`<div class="lio2-line"><b>🔬 ${esc(T('Pièce des dossiers de preuve'))}</b> ${info.proofs.map(x => chip(x, {unlink: false})).join('')}</div>`);
        }
        if (kind === 'old_map' && info.place) extra.push(`<div class="lio2-line"><b>📍 ${esc(T('Lieu'))}</b> ${chip(info.place, {unlink: false})}</div>`);
        if (kind === 'place' && info.old_maps?.length) extra.push(`<div class="lio2-line"><b>🗺 ${esc(T('Cartes anciennes'))}</b> ${info.old_maps.map(x => chip({...x, title: x.title + (x.year ? ' (' + x.year + ')' : '')}, {unlink: false})).join('')}</div>`);
        if (kind === 'family_paper' && info.recueils?.length) extra.push(`<div class="lio2-line"><b>📚 ${esc(T('Recueils'))}</b> ${info.recueils.map(x => chip(x, {unlink: false})).join('')}</div>`);
        // 3e lot (lib/liens_outils3.php) : ce qui se lit déjà ailleurs, montré ici
        const line = (icon, label, list) => { if (list?.length) extra.push(`<div class="lio2-line"><b>${icon} ${esc(label)}</b> ${list.map(x => chip(x, {unlink: false})).join('')}</div>`); };
        if (kind === 'person') {
            line('✨', info.tresors?.length === 1 ? T('Dans 1 trésor') : T('Dans {n} trésors', {n: info.tresors?.length || 0}), info.tresors);
            line('🏘', T('Voisins de recensement (même rue)'), info.neighbours);
            line('🔨', T('Même métier, même village, même époque'), info.same_job);
            // 4e lot
            const nMus = (info.museum || []).reduce((a, x) => a + (Number(x.n) || 0), 0);
            line('🏛', nMus === 1 ? T('Au musée : 1 objet') : T('Au musée : {n} objets', {n: nMus}), info.museum);
            line('📐', T('Dans le livre de famille'), info.books);
            if (info.maybe_same?.length) { line('📦', T('Arrivée par un colis — peut-être la même personne que…'), info.maybe_same); extra.push(`<p class="ui-hint">${esc(T('Rien n’est fusionné : ouvre les deux fiches pour comparer.'))}</p>`); }
        }
        if (kind === 'place') line('🏛', T('Services d’archives de la commune'), info.services);
        if (kind === 'place') { line('🦠', T('Épidémies, guerres, grands hivers du département'), info.crises); line('🌍', T('Grands mouvements'), info.movements); }
        if (kind === 'investigation') line('✏️', T('Fiches changées pendant l’enquête (chronomètre)'), info.changed);
        if (kind === 'family_object' || kind === 'family_memory') { line('🏠', T('Dans la maison'), info.houses); line('💬', T('Vient du questionnaire'), info.questionnaires); }
        if (kind === 'source') line('🕘', T('Journal des modifications de cette source'), info.history);
        if (kind === 'layout_doc' && info.people?.length) extra.push(`<details class="lio2-line lio2-fold"><summary>👤 ${esc(info.people.length === 1 ? T('1 fiche dans ce livre') : T('{n} fiches dans ce livre', {n: info.people.length}))}</summary>${info.people.map(x => chip(x, {unlink: false})).join('')}</details>`);
        if (kind === 'contact') { line('🎉', T('Cousinades'), info.cousinades); line('📦', T('Colis envoyés'), info.colis); }
        if (kind === 'request' && info.doubt) extra.push(`<div class="lio2-line"><b>❓ ${esc(T('Pour trancher le doute'))}</b> <span class="lio2-chip"><button type="button" class="lio2-open" data-lio2-open="doubt:0" data-lio2-person="${Number(info.doubt.person_id) || 0}">❓ ${esc(info.doubt.title)} ↗</button></span></div>`);
        if (kind === 'reminder' && info.journal) extra.push(`<div class="lio2-line"><b>🗓 ${esc(T('Vient du journal des recherches'))}</b> <span class="lio2-chip"><button type="button" class="lio2-open" data-lio2-open="journal:0">🗓 ${esc(info.journal.title)} ↗</button></span></div>`);
        if (kind === 'dna_match' && L.some(x => x.kind === 'contact')) extra.push(`<p class="ui-hint">🔒 ${esc(T('Personne vivante : sa fiche du répertoire reste confidentielle, jamais publiée.'))}</p>`);
        const acts = actionsOf(kind, id, info);
        const sv = serviceHtml(kind, id, info.service);
        const quiet = ['person', 'place', 'reminder', 'budget', 'proof', 'investigation', 'topic_sheet', 'family_object', 'family_memory', 'source', 'layout_doc'].includes(kind) || compact;
        if (!L.length && !extra.length && !sv && (!acts.length || ro())) return '';
        if (['person', 'place'].includes(kind) && !L.length && !extra.length) return ''; // une fiche, un lieu : rien tant qu'il n'y a rien de relié (on relie depuis la fiche thématique)
        const chips = L.length ? `<div class="lio2-line">${quiet ? `<b>🔗 ${esc(T('Relié à'))}</b> ` : ''}${L.map(x => chip(x)).join('')}</div>` : '';
        const hasRel = acts.some(a => a.rel);
        const buttons = !acts.length ? '' : compact
            ? `<button type="button" class="button small secondary lio2-more" data-lio2-menu="all">🔗 ${esc(T('Liens ▾'))}</button>`
            : `<div class="lio2-acts">${acts.map((a, i) => a.rel ? '' : `<button type="button" class="button small secondary" data-lio2-act="${i}" title="${esc(a.help)}">${a.icon} ${esc(a.label)}</button>`).join('')}${hasRel ? `<button type="button" class="button small secondary lio2-more" data-lio2-menu="rel">🔗 ${esc(T('Relier… ▾'))}</button>` : ''}</div>`;
        if (compact) return `<div class="lio2-compact">${L.map(x => chip(x)).join('')}${extra.join('')}${sv}${buttons}</div>`;
        return `<div class="lio2-panel">${quiet && !L.length && !extra.length && !sv ? '' : `<h4>🔗 ${esc(T('Liens avec les autres outils'))}</h4>`}${sv}${chips}${extra.join('')}${buttons}</div>`;
    }
    const DATA = new Map();
    function paint(host) {
        const [kind, sid] = String(host.dataset.lio2Host).split(':'), id = Number(sid);
        const info = DATA.get(`${kind}:${id}`);
        if (!info) { host.innerHTML = ''; return; }
        const compact = host.classList.contains('is-compact');
        host.innerHTML = panelHtml(kind, id, info, compact);
        const acts = actionsOf(kind, id, info);
        host.querySelectorAll('[data-lio2-act]').forEach(b => b.addEventListener('click', () => acts[Number(b.dataset.lio2Act)]?.run()));
        host.querySelector('[data-lio2-menu]')?.addEventListener('click', e => {
            const list = acts.filter(a => e.currentTarget.dataset.lio2Menu === 'all' || a.rel);
            if (UI().menuAt) UI().menuAt(e.currentTarget, list.map(a => ({icon: a.icon, label: a.label, help: a.help, run: a.run})), {title: T(NAME[kind] || '')});
            else list[0]?.run();
        });
        host.querySelectorAll('[data-lio2-unlink]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); unlink(Number(b.dataset.lio2Unlink)); }));
        host.querySelectorAll('[data-lio2-svc]').forEach(b => b.addEventListener('click', () => setService(kind, id, Number(b.dataset.lio2Svc), b.dataset.lio2SvcName)));
        host.querySelector('[data-lio2-svc-clear]')?.addEventListener('click', () => setService(kind, id, 0, ''));
        host.querySelector('[data-lio2-svc-pick]')?.addEventListener('click', async () => { const it = await choose('service', {sort: info.service?.notary ? 'notary' : ''}); if (it) setService(kind, id, it.id, it.title); });
    }

    /* ═════════════ remplir les emplacements (un seul appel pour tous) ═════════════ */
    let busy = false, again = false;
    async function load(force = false) {
        if (busy) { again = true; return; }
        const hosts = [...document.querySelectorAll('[data-lio2-host]')].filter(h => force || !h.dataset.lio2Done);
        if (!hosts.length) return;
        busy = true;
        try {
            hosts.forEach(h => { h.dataset.lio2Done = '1'; });
            const keys = [...new Set(hosts.map(h => h.dataset.lio2Host).filter(k => /^[a-z_]+:\d+$/.test(k)))];
            for (let i = 0; i < keys.length; i += 150) {
                let r; try { r = await get('lio2_info', {items: keys.slice(i, i + 150).join(',')}); } catch (_) { continue; }
                keys.slice(i, i + 150).forEach(k => DATA.set(k, r.items?.[k] || null));
            }
            hosts.forEach(h => { if (h.isConnected) paint(h); });
        } finally { busy = false; }
        if (again) { again = false; load(); }
    }
    function refresh() { load(true); graves(true); cites(true); }

    /* ═════════════ 🪦 les tombes géolocalisées à ajouter au circuit ═════════════ */
    async function graves(force = false) {
        for (const box of document.querySelectorAll('[data-lio2-graves]')) {
            if (box.dataset.lio2Done && !force) continue;
            box.dataset.lio2Done = '1';
            if (ro()) { box.innerHTML = ''; continue; }
            const tid = Number(box.dataset.lio2Graves); let days = [1];
            try { days = JSON.parse(box.dataset.lio2Days || '[1]'); } catch (_) {}
            if (!days.length) days = [1];
            let r; try { r = await get('lio2_graves', {trip_id: tid}); } catch (_) { continue; }
            const g = r.graves || [];
            if (!g.length) { box.innerHTML = ''; continue; }
            box.innerHTML = `<details class="lio2-graves-box"><summary>🪦 ${esc(T('Tombes géolocalisées à ajouter ({n})', {n: g.length}))}</summary><ul class="lio2-graves-list">${g.map(x => `<li><span>${x.mine ? '⭐ ' : ''}<b>${esc(x.title)}</b>${x.who.length ? ` <small class="muted">${esc(x.who.join(', '))}</small>` : ''}</span>
                <span class="lio2-graves-add"><select data-lio2-gday="${x.id}" aria-label="${esc(T('Jour'))}">${days.map(d => `<option value="${d}">${esc(T('Jour {n}', {n: d}))}</option>`).join('')}</select><button type="button" class="button small secondary" data-lio2-gadd="${x.id}">＋ ${esc(T('Étape'))}</button></span></li>`).join('')}</ul></details>`;
            box.querySelectorAll('[data-lio2-gadd]').forEach(b => b.addEventListener('click', async () => {
                const gid = Number(b.dataset.lio2Gadd), day = Number(box.querySelector(`[data-lio2-gday="${gid}"]`)?.value) || 1;
                if (b._busy) return; b._busy = true; // double clic : une seule étape
                let res; try { res = await post('lio2_make', {from: 'grave', from_id: gid, to: 'trip_stop', trip_id: tid, day}); } catch (e) { return err(e); } finally { b._busy = false; }
                const back = () => { S().hEdit = {list: 'field_trips', id: tid}; A().renderList?.(); };
                back();
                undoToast(T('🪦 Tombe ajoutée au circuit (jour {n}).', {n: day}), {undo: async () => { await post('lio2_undo', {undo_id: res.undo_id}); back(); }});
            }));
        }
    }

    /* ═════════════ 📜 fiche → source : « Voir l'acte transcrit » ═════════════ */
    async function cites(force = false) {
        const page = document.querySelector('#workspace .person-page'); if (!page) return;
        const btns = [...page.querySelectorAll('.source-item [data-cite-link]')].filter(b => Number(b.dataset.citeLink) && (force || !b.dataset.lio2Done));
        if (!btns.length) return;
        btns.forEach(b => { b.dataset.lio2Done = '1'; });
        let r; try { r = await get('lio2_tx_cites', {ids: [...new Set(btns.map(b => b.dataset.citeLink))].join(',')}); } catch (_) { return; }
        btns.forEach(b => {
            const it = r.cites?.[b.dataset.citeLink], item = b.closest('.source-item'); if (!it || !item || item.querySelector('[data-lio2-txcite]')) return;
            item.querySelector('h4')?.insertAdjacentHTML('afterend', `<button type="button" class="link-button lio2-txcite" data-lio2-txcite data-lio2-open="transcription:${Number(it.id)}" title="${esc(it.title)}">📜 ${esc(T('Voir l’acte transcrit'))} ↗</button>`);
        });
    }

    /* ═════════════ emplacements posés par ce fichier : l'acte transcrit, la fiche, le village ═════════════ */
    function hostTranscriber() {
        document.querySelectorAll('dialog.h-tx-dlg').forEach(d => {
            const id = Number(d.txApi?.get?.()?.id) || 0;
            const cur = d.querySelector('[data-lio2-host^="transcription:"]');
            if (!id) { cur?.remove(); return; }
            if (cur && cur.dataset.lio2Host === `transcription:${id}`) return;
            cur?.remove();
            d.querySelector('[data-tx-meta]')?.insertAdjacentHTML('afterend', `<div class="lio2-host is-tx" data-lio2-host="transcription:${id}"></div>`);
        });
    }
    function hostPerson() {
        const page = document.querySelector('#workspace .person-page'); if (!page) return;
        const id = Number(S().currentPersonId) || 0; if (!id) return;
        const cur = page.querySelector('[data-lio2-host^="person:"]');
        if (cur && cur.dataset.lio2Host === `person:${id}`) return;
        cur?.remove();
        const html = `<div class="lio2-host is-person" data-lio2-host="person:${id}"></div>`, add = page.querySelector(':scope > [data-fbd-addrow]');
        if (add) add.insertAdjacentHTML('beforebegin', html); else page.insertAdjacentHTML('beforeend', html); // « ＋ Ajouter un bloc » reste tout en bas de la fiche
    }
    (ext.villageSectionDefs = ext.villageSectionDefs || []).push({id: 'lio2_place', host: '[data-lio2-vhost]', icon: '🗺', label: 'Cartes anciennes et fiches thématiques du lieu', group: 'Son histoire'});
    function hostVillage() {
        const v = document.getElementById('workspace')?.querySelector('.h-village:not([data-lio2-v])'); if (!v) return;
        const pid = Number(v.querySelector('[data-pli-host]')?.dataset.pliPlace) || 0; if (!pid) return;
        v.dataset.lio2V = '1';
        const box = document.createElement('section'); box.className = 'maintenance-panel lio2-village'; box.dataset.lio2Vhost = ''; box.dataset.vsec = 'lio2_place';
        box.innerHTML = `<div class="lio2-host" data-lio2-host="place:${pid}"></div>`;
        (v.querySelector('.h-village-grid') ? v.querySelector('.h-village-grid').after(box) : v.appendChild(box));
    }
    /* ═════════════ 22 ❓ « n doutes ouverts ↗ » : un bloc de la fiche (lu dans « Tous les doutes »)
     *  Caché par défaut (app.js personBlockSettings : bloc jamais réglé = masqué). On l’affiche et on le place comme les autres blocs :
     *  Réglages → Apparence → blocs de la fiche (afficher / masquer, ordre), ou « ＋ Ajouter un bloc » en bas de la fiche. ═════════════ */
    const DOUBTS = new Map(), DBLOCK = 'doubts_open';
    ext.personBlocks = ext.personBlocks || {};
    ext.personBlocks[DBLOCK] = (index, detail) => {
        const p = detail?.person; if (!p?.id || p.kind === 'animal' || !A().card) return '';
        return A().card(index, T('❓ Doutes ouverts'), '', `<div class="lio2-doubts" data-lio2-doubts="${Number(p.id)}"><p class="muted">…</p></div>`, 'span-12');
    };
    (function registerDoubts() {
        const app = A(), B = app.defaultPersonBlocks;
        if (!Array.isArray(B)) { document.addEventListener('DOMContentLoaded', registerDoubts, {once: true}); return; }
        if (!B.some(b => b[0] === DBLOCK)) { const i = B.findIndex(b => b[0] === 'identity'); B.splice(i < 0 ? 0 : i + 1, 0, [DBLOCK, '❓ Doutes ouverts']); }
        if (app.defaultPersonBlockSpans) app.defaultPersonBlockSpans[DBLOCK] ||= '12';
        window.LCNDA_SHEET_LAZY?.eager?.(DBLOCK); // une ligne : jamais mise en attente
    })();
    async function doubtBanner() {
        const page = document.querySelector('#workspace .person-page'); if (!page) return;
        const id = Number(S().currentPersonId) || 0, box = page.querySelector(`[data-lio2-doubts="${id}"]`);
        if (!id || !box || box.dataset.lio2Done) return; box.dataset.lio2Done = '1';
        let n = DOUBTS.get(id);
        if (!n || n.at < Date.now() - 60000) {
            try { const r = await A().api('compl', {op: 'doutes_person', person: id}); n = {c: Number(r.open) || 0, at: Date.now()}; DOUBTS.set(id, n); } catch (_) { box.innerHTML = ''; return; }
        }
        if (!box.isConnected) return;
        box.innerHTML = n.c
            ? `<button type="button" class="lio2-doubts-btn" data-lio2-open="doubt:0" data-lio2-person="${id}" title="${esc(T('❓ Tous les doutes'))}">❓ ${esc(n.c === 1 ? T('1 doute ouvert') : T('{n} doutes ouverts', {n: n.c}))} ↗</button>`
            : `<p class="muted">${esc(T('✓ Aucun doute ouvert pour cette personne.'))}</p>`;
    }
    document.addEventListener('lcnda:lio2-changed', () => DOUBTS.clear());
    (ext.afterPerson = ext.afterPerson || []).push(() => { setTimeout(() => { hostPerson(); cites(); load(); doubtBanner(); }, 0); });

    let pending = 0;
    new MutationObserver(() => {
        if (pending) return;
        pending = setTimeout(() => { pending = 0; try { hostTranscriber(); hostVillage(); } catch (_) {} load(); graves(); cites(); doubtBanner(); }, 60);
    }).observe(document.documentElement, {childList: true, subtree: true});

    /* ═════════════ 25 ❓ doute → « 🏛 Demander l’acte qui trancherait » ; 27 🗓 journal → « ⏰ Refaire dans 6 mois » ═════════════ */
    async function askForDoubt(row, after) {
        if (ro()) return null;
        let r; try { r = await post('lio2_doubt_request', {key: row.key, title: row.title, person_id: Number((row.people || [])[0]) || 0}); } catch (e) { err(e); return null; }
        DOUBTS.clear(); after?.(r.made);
        undoToast(T('🏛 Demande d’archives créée pour trancher ce doute.'), {undo: async () => { await post('lio2_undo', {undo_id: r.undo_id}); after?.(null); }});
        return r;
    }
    async function redo(key, title, after) {
        if (ro()) return null;
        let r; try { r = await post('lio2_redo', {key, title, months: 6}); } catch (e) { err(e); return null; }
        after?.(r.made);
        undoToast(T('⏰ Rappel posé : refaire cette recherche le {d}.', {d: (() => { try { return new Date(r.due + 'T12:00:00').toLocaleDateString(document.documentElement.lang || 'fr-FR', {day: 'numeric', month: 'long', year: 'numeric'}); } catch (_) { return r.due; } })()}), {undo: async () => { await post('lio2_undo', {undo_id: r.undo_id}); after?.(null); }});
        return r;
    }

    ext.liensOutils2 = {open, choose, refresh, askForDoubt, redo};
})();
