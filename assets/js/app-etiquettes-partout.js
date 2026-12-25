/* LCNDA — 🏷 Des étiquettes sur tout, comme le 🧺 panier. Serveur : lib/etiquettes_partout.php (etq_types, etq_items, etq_get, etq_set).
 *  - « 🏷 Étiquettes… » dans le clic droit (UI.ctxExtras) et le ⋯ (UI.menuAt) de chaque élément reconnu : fiche, événement, lieu, média, source,
 *    enquête, album, recueil, texte, tableau, classeur, mise en page, diagramme, enquête photo, musée… (le même repérage que 🔒 Visibilité et 📦 Colis).
 *  - Une petite fenêtre : les mêmes pastilles et le même menu de choix des étiquettes que sur une fiche (« ＋ Créer… » compris) ;
 *    retirer une étiquette : « ↶ Annuler ». Mode consultation, invité du réseau, base en lecture seule : on voit, on ne change rien.
 *  - Listes → 👥 Étiquettes : un groupe par sorte (linked.more, une carte qui s'ouvre d'un clic) et « 🏷 Étiqueter un élément… »
 *    (choisir la sorte, chercher, choisir) pour tout ce qu'aucun écran ne marque encore. */
(() => {
    'use strict';
    const T = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s).replace(/\{(\w+)\}/g, (_, k) => (v && k in v ? v[k] : `{${k}}`)));
    const A = () => window.LCNDA_APP || {};
    const UI = () => window.LCNDA_UI || {};
    const ext = window.LCNDA_EXT = window.LCNDA_EXT || {};
    const S = () => A().state || {};
    const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
    const toast = (m, k) => (A().toast ? A().toast(m, k) : null);
    const num = v => (/^\d+$/.test(String(v ?? '')) ? Number(v) : 0);
    const ro = () => !!window.LCNDA_GUEST || !!document.body?.classList.contains('is-kiosk') || document.documentElement.classList.contains('base-readonly') || !!S().kiosk?.on;
    const get = (action, q = {}) => A().api(action, q);
    const post = async (action, body) => { const r = await A().api(action, {}, {method: 'POST', body}); return r && r.result ? r.result : r; };

    /* ═══════════ Les sortes : nom du groupe, icône, ouvrir ═══════════ */
    const go = (mod, set) => { Object.assign(S(), set || {}); A().persistUiState?.(); return A().setModule?.(mod); };
    const list = (type, set = {}) => go('listes', {listType: type, ...set});
    const person = id => (A().openPersonById ? A().openPersonById(id) : go('personnes', {currentPersonId: id}));
    const TYPES = {
        person: ['👤', 'Personnes', it => person(it.id)],
        event: ['📅', 'Événements', it => (it.person_id ? person(it.person_id) : list('events'))],
        note: ['📝', 'Notes', () => list('notes_list')],
        source: ['📚', 'Sources', () => list('sources_list')],
        census: ['#', 'Recensements', () => list('census')],
        place: ['📍', 'Lieux', it => go('graphiques', {graphPlaceMonograph: {...(S().graphPlaceMonograph || {}), id: it.id, name: it.name || it.title, county: it.county || '', country: it.country || ''}, graphMode: 'place_monograph'})],
        media: ['🖼', 'Photos et documents', it => (ext.openDocMedia ? ext.openDocMedia(it.id) : A().openMedia?.(it.id))],
        investigation: ['🔎', 'Enquêtes', it => go('enquetes', {enquetesTab: 'enquetes', currentBattueId: 0, currentInvestigationId: it.id, investigationFolderId: 0})],
        view: ['👁', 'Vues enregistrées', it => (it.module === 'graph' && ext.openGraphView ? ext.openGraphView(it.id) : it.module ? A().setModule?.(it.module) : null)],
        archive_visit: ['🏛', 'Visites d’archives', it => list('archive_visits', {archiveVisitFocus: it.id})],
        family_object: ['🏺', 'Objets de famille', () => list('family_objects')],
        family_memory: ['💭', 'Mémoire familiale', () => list('family_memories')],
        voyage: ['🚢', 'Voyages et migrations', () => list('voyages_list')],
        placement: ['🏠', 'Enfants placés', () => list('placements_list')],
        coat_of_arms: ['🛡', 'Armoiries', () => list('coats_of_arms')],
        poilu: ['🎖', 'Poilus', it => person(it.id)],
        probate_inventory: ['⚖️', 'Inventaires après décès', () => list('probate')],
        family_paper: ['📜', 'Papiers de famille', () => list('family_papers')],
        field_trip: ['🚗', 'Sorties sur le terrain', it => list('field_trips', {hEdit: {list: 'field_trips', id: it.id}})],
        old_map: ['🗺', 'Cartes anciennes', async it => { await list('old_maps'); return ext.lists?.old_maps?.(++S().workspaceToken, it.id); }],
        parish: ['⛪', 'Paroisses', () => list('parishes')],
        cited_name: ['🗣', 'Noms cités dans les actes', () => list('cited_names')],
        help_request: ['🙋', 'Demandes d’aide', () => list('help_requests')],
        resistance: ['✊', 'Résistance', it => person(it.id)],
        custom_block_entry: ['🧱', 'Mes blocs', it => (it.person_id ? person(it.person_id) : null)],
        village: ['🏘', 'Villages', () => list('villages')],
        custom_list: ['📋', 'Mes listes', it => A().openCustomScreen?.(`mylist:${it.id}`)],
        custom_list_record: ['📋', 'Lignes de mes listes', it => (it.list_id ? A().openCustomScreen?.(`mylist:${it.list_id}`) : null)],
        voter: ['🗳', 'Cartes d’électeur', it => person(it.id)],
        family_booklet: ['📕', 'Livrets de famille', () => list('family_booklets')],
        pet: ['🐾', 'Animaux', () => list('pets')],
        periodical_periodical: ['📰', 'Revues', () => list('periodicals')],
        periodical_issue: ['📰', 'Numéros de revues', () => list('periodicals')],
        periodical_article: ['📰', 'Articles de revues', () => list('periodicals')],
        press_ad: ['📣', 'Annonces de presse', () => list('press_ads')],
        diagram: ['📈', 'Diagrammes', it => ext.openDiagram?.(it.id)],
        topic_sheet: ['📒', 'Fiches thématiques', it => go('fiches', {ficheId: it.id})],
        family: ['👪', 'Familles', it => (it.person_id ? person(it.person_id) : null)],
        act: ['📜', 'Transcriptions d’actes', it => (ext.openActTranscriber ? ext.openActTranscriber({id: it.id}) : list('act_transcriptions_list'))],
        courrier: ['✉', 'Courriers', () => list('courriers')],
        reminder: ['⏰', 'Rappels', () => list('reminders')],
        atelier: ['📚', 'Éléments de l’Atelier', it => go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, atelier: {...(S().atelier || {}), project: Number(it.project_id) || 0, sel: [it.id]}})],
        atelier_project: ['📁', 'Projets de l’Atelier', it => go('enquetes', {enquetesTab: 'atelier', currentInvestigationId: 0, currentBattueId: 0, atelier: {...(S().atelier || {}), project: it.id, node: 'overview', sel: []}})],
        digest: ['🗂', 'Dépouillements', it => (ext.openDepouillement ? ext.openDepouillement(it.id) : list('depouillements'))], // 📑 ouvert directement (heritage-depouillements.js)
        album: ['📒', 'Albums', () => go('documents')],
        recueil: ['📚', 'Recueils', it => (ext.openRecueil ? ext.openRecueil(it.id) : list('recueils'))],
        textdoc: ['📝', 'Textes', it => ext.openTextDoc?.({id: it.id})],
        board: ['🧩', 'Tableaux', it => (ext.openBoardById ? ext.openBoardById(it.id) : go('enquetes', {enquetesTab: 'tableaux', currentBoardId: it.id, currentInvestigationId: 0, currentBattueId: 0}))],
        workbook: ['🧾', 'Classeurs (tableur)', it => ext.openWorkbook?.({id: it.id})],
        custom_map: ['🗺', 'Mes cartes', it => ext.mesCartes?.open?.(it.id)],
        museum: ['🏛', 'Musées', it => ext.openMuseum?.(it.id)],
        tresor_mes: ['✨', 'Trésors à moi', it => ext.tresors?.open?.(`atelier-${it.id}`)],
        inquiry: ['🔍', 'Enquêtes photo', it => ext.enquetePhoto?.open?.(it.id)],
        layout: ['📐', 'Mises en page', it => ext.openLayoutDoc?.(it.id)],
        person_folder: ['📁', 'Dossiers de personnes', it => ext.dossiersPersonnes?.open?.(it.id)],
    };
    const typeName = type => (TYPES[type] ? T(TYPES[type][1]) : '');
    function openItem(type, it) {
        const t = TYPES[type]; if (!t) return;
        document.querySelectorAll('dialog[open].etq-dlg').forEach(d => { try { d.close(); } catch (_) {} });
        try { const r = t[2](it); if (r && typeof r.catch === 'function') r.catch(e => toast(e.message, 'error')); } catch (e) { toast(e.message, 'error'); }
    }

    /* ═══════════ Quel élément ? (clic droit, ⋯) ═══════════ */
    const VIS = {list: 'custom_list', board: 'board', album: 'album', inquiry: 'inquiry'};
    const RULES = [
        ['[data-etq-kind][data-etq-id]', el => [el.dataset.etqKind, num(el.dataset.etqId)]],
        ['[data-vis-kind][data-vis-id]', el => [VIS[el.dataset.visKind] || el.dataset.visKind, num(el.dataset.visId)]],
        ['[data-alb-card], [data-alb-open], [data-alb-id]', el => ['album', num(el.dataset.albCard || el.dataset.albOpen || el.dataset.albId)]],
        ['[data-open-recueil]', el => ['recueil', num(el.dataset.openRecueil)]],
        ['[data-open-depouillement]', el => ['digest', num(el.dataset.openDepouillement)]], // 📑 les liens recueil ↔ dépouillement (heritage-recueil-depouillement.js)
        ['[data-et-tool]', el => { const k = {textdoc: 'textdoc', sheet: 'workbook', layout: 'layout', boards: 'board', acts: 'act'}[el.dataset.etTool]; const id = num(el.dataset.etOpen || el.querySelector('[data-et-open]')?.dataset.etOpen); return k && id ? [k, id] : null; }],
        ['[data-board-id], [data-open-board]', el => ['board', num(el.dataset.boardId || el.dataset.openBoard)]],
        ['[data-lyl-open]', el => ['layout', num(el.dataset.lylOpen)]],
        ['[data-dg-open], [data-dgo-open]', el => ['diagram', num(el.dataset.dgOpen || el.dataset.dgoOpen)]],
        ['[data-ep-open]', el => ['inquiry', num(el.dataset.epOpen)]] /* (🔍 l'enquête photo, heritage-enquete-photo.js) */,
        ['[data-me-museum-open], [data-mh-museum]', el => ['museum', num(el.dataset.meMuseumOpen || el.dataset.mhMuseum)]],
        ['[data-ong-card]', el => (el.closest('[data-ong-page]')?.dataset.ongPage === 'documents' ? ['media', num(el.dataset.ongCard)] : null)],
        ['[data-media-card-id]', el => ['media', num(el.dataset.mediaCardId)]],
        ['[data-media-id]', el => ['media', num(el.dataset.mediaId)]],
        ['[data-open-media]', el => ['media', num(el.dataset.openMedia)]],
        ['[data-lp-src-row]', el => ['source', num(el.dataset.lpSrcRow)]],
        ['[data-edit-source]', el => ['source', num(el.dataset.editSource)]],
        ['tr[data-sel-id]', el => { const lp = el.closest('[data-lp]')?.dataset.lp; return lp === 'sources' ? ['source', num(el.dataset.selId)] : lp === 'notes' ? ['note', num(el.dataset.selId)] : null; }],
        ['[data-place-id]', el => ['place', num(el.dataset.placeId)]],
        ['[data-open-place-id]', el => ['place', num(el.dataset.openPlaceId)]],
        ['[data-event-id]', el => ['event', num(el.dataset.eventId)]],
        ['[data-open-investigation]', el => ['investigation', num(el.dataset.openInvestigation)]],
        ['[data-open-person], [data-open-dashboard-person]', el => ['person', num(el.dataset.openPerson || el.dataset.openDashboardPerson)]],
    ];
    function entityAt(target) {
        if (!(target instanceof Element)) return null;
        if (!target.closest('#workspace, dialog[open]') || target.closest('.etq-dlg, .ui-actmenu, [data-ctx-off], .label-list-head')) return null;
        for (let n = target; n && n !== document.body; n = n.parentElement) {
            for (const [sel, fn] of RULES) {
                if (!n.matches?.(sel)) continue;
                const r = fn(n); if (!r || !r[1] || !TYPES[r[0]]) continue;
                const row = n.closest('tr, li, article, [class*="-card"], [class*="-row"], [class*="-item"]') || n;
                const title = (row.querySelector('.table-link, h3, h4, strong, b') || n).textContent.replace(/\s+/g, ' ').replace(/🔒/g, '').trim().slice(0, 120);
                return {type: r[0], id: r[1], title};
            }
        }
        return null;
    }
    const menuItem = ent => ({icon: '🏷', label: T('Étiquettes…'), _etq: true, run: () => openDialog(ent)});
    const OWN = () => new Set([T('Étiqueter'), T('Étiquettes…'), 'Étiqueter', 'Étiquettes…'].map(x => String(x).toLowerCase()));
    function hasOwnLabel(it) { if (!it || typeof it !== 'object' || it._etq) return false; const l = String(it.label || '').replace(/^🏷\s*/, '').trim().toLowerCase(); return it.key === 'label' || it.key === 'labels' || OWN().has(l); }
    function ctxExtra(e) {
        const ent = entityAt(e.target); if (!ent) return [];
        // une ligne qui a déjà son bouton « 🏷 Étiqueter » : pas de doublon
        const row = e.target?.closest?.('tr, .ui-row, .ui-card, li, article');
        if (row && [...row.querySelectorAll('button')].some(b => hasOwnLabel({label: b.textContent}))) return [];
        return [menuItem(ent)];
    }
    ctxExtra._etq = true;
    function wireMenus() {
        const U = UI(); if (!U.menuAt) return false;
        if (!(U.ctxExtras || []).some(f => f._etq)) (U.ctxExtras = U.ctxExtras || []).push(ctxExtra);
        if (!U.menuAt._etq) {
            const orig = U.menuAt;
            // un ⋯ ouvert d'un clic dans une ligne : la même entrée « 🏷 Étiquettes… » (le clic droit l'a déjà, par UI.ctxExtras)
            U.menuAt = function (anchor, items, opts) {
                try {
                    // le menu a déjà son « Étiqueter » (Listes → Personnes…) : pas de 2e entrée, ni par le clic droit
                    if (Array.isArray(items) && items.some(hasOwnLabel) && U._menuPoint?.extras?.length) U._menuPoint.extras = U._menuPoint.extras.filter(it => !(it && it._etq));
                    const viaCtx = U._menuPoint && Date.now() - (U._menuPoint.t || 0) < 1500;
                    if (anchor instanceof Element && Array.isArray(items) && !viaCtx && opts?.reorder !== false && !anchor.closest('.page-header, .ui-ph, [data-bar-key], .ui-actmenu, .etq-dlg') && !items.some(it => it && (it._etq || hasOwnLabel(it)))) {
                        const ent = entityAt(anchor); if (ent) items = [...items, menuItem(ent)];
                    }
                } catch (_) {}
                return orig.call(this, anchor, items, opts);
            };
            U.menuAt._etq = true;
        }
        return true;
    }

    /* ═══════════ La fenêtre « 🏷 Étiquettes… » ═══════════ */
    const chipsHtml = (labels, locked) => (labels || []).map(l => {
        const color = /^#[0-9a-f]{6}$/i.test(String(l?.color || '')) ? l.color : '#0066cc', fg = A().labelTextColor ? A().labelTextColor(color) : '#fff';
        const rm = locked ? '' : `<button type="button" class="label-chip-remove" data-etq-remove="${Number(l.id)}" aria-label="${esc(T('Retirer l’étiquette {nm}', {nm: l.name || ''}))}" title="${esc(T('Retirer cette étiquette'))}">&times;</button>`;
        return `<span class="label-chip removable" style="--label-bg:${esc(color)};--label-fg:${esc(fg)}" data-label-chip="${Number(l.id)}"><span>${esc(l.name || T('Étiquette'))}</span>${rm}</span>`;
    }).join('');
    const emptyHtml = msg => (A().empty ? A().empty(msg, {icon: '🏷️'}) : `<p class="empty-line">${esc(msg)}</p>`);
    function after() {
        S().currentLabelsCache = null;
        if (S().module === 'listes' && S().listType === 'labels' && !document.querySelector('dialog[open].etq-dlg')) A().refreshScreen?.();
        document.dispatchEvent(new CustomEvent('lcnda:labels-changed'));
    }
    async function openDialog(ent) {
        let s;
        try { s = await get('etq_get', {type: ent.type, id: ent.id}); } catch (e) { toast(e.message, 'error'); return; }
        document.querySelectorAll('dialog.etq-dlg').forEach(d => d.close());
        const locked = ro() || !!s.ro;
        const dlg = document.createElement('dialog');
        dlg.className = 'modal h-modal etq-dlg';
        dlg.setAttribute('aria-labelledby', 'etq-dlg-title');
        let changed = false;
        const pick = window.LCNDA_PICKER?.pickerField ? window.LCNDA_PICKER.pickerField({name: 'etq_label_pick', kind: 'label', allowCreate: true}).replace(' name="etq_label_pick"', '') : '';
        dlg.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(T('Étiquettes'))} · ${esc(s.icon || '🏷')} ${esc(typeName(s.type) || s.group || '')}</span><h2 id="etq-dlg-title">🏷 ${esc(s.title)}</h2>${s.sub ? `<small class="muted etq-sub">${esc(s.sub)}</small>` : ''}</div>
            <button class="icon-button" type="button" data-etq-close aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="h-dialog-body etq-body">
                <div class="labels-field etq-field" data-labels-bound="1"><div class="labels-field-chips" data-etq-chips></div></div>
                ${locked ? `<p class="muted etq-small">${esc(T('Mode consultation : on voit les étiquettes, on ne peut pas les changer.'))}</p>` : `<div class="etq-pick" data-etq-pick>${pick}</div><p class="muted etq-small">${esc(T('Choisis une étiquette, ou tape un nom nouveau pour la créer. Retirer : × (avec « ↶ Annuler »).'))}</p>`}
            </div><div class="modal-actions"><button type="button" class="button secondary small" data-etq-all>${esc(T('Voir toutes les étiquettes'))}</button><span class="spacer"></span><button type="submit" class="button secondary">${esc(T('Fermer'))}</button></div></form>`;
        const paint = () => { const box = dlg.querySelector('[data-etq-chips]'); box.innerHTML = chipsHtml(s.labels, locked) || emptyHtml(T('Aucune étiquette.')); };
        const save = async (ids, undoMsg) => {
            const before = (s.labels || []).map(l => Number(l.id));
            try {
                const r = await post('etq_set', {type: s.type, id: s.id, label_ids: ids});
                s.labels = r.labels || []; changed = true; paint();
                if (undoMsg) {
                    A().undoToast?.(undoMsg, {icon: '🏷', undo: async () => {
                        try { const b = await post('etq_set', {type: s.type, id: s.id, label_ids: before}); s.labels = b.labels || []; if (dlg.open) paint(); after(); } catch (e) { toast(e.message, 'error'); }
                    }});
                }
            } catch (e) { toast(e.message, 'error'); }
        };
        paint();
        dlg.addEventListener('click', e => {
            if (e.target.closest('[data-etq-close]')) { dlg.close(); return; }
            if (e.target.closest('[data-etq-all]')) { dlg.close(); list('labels'); return; }
            const rm = e.target.closest('[data-etq-remove]');
            if (rm && !locked) {
                const id = Number(rm.dataset.etqRemove), gone = (s.labels || []).find(l => Number(l.id) === id);
                save((s.labels || []).map(l => Number(l.id)).filter(x => x !== id), T('Étiquette « {nm} » retirée de « {t} ».', {nm: gone?.name || '', t: s.title}));
            }
        });
        dlg.addEventListener('picker-change', e => {
            const id = Number(e.detail?.item?.id || 0); if (!id || locked) return;
            const pk = e.target.closest('.pk'); setTimeout(() => window.LCNDA_PICKER?.pickerSet?.(pk, null));
            const ids = (s.labels || []).map(l => Number(l.id)); if (ids.includes(id)) return;
            save([...ids, id], '');
        });
        dlg.addEventListener('close', () => { dlg.remove(); if (changed) after(); });
        document.body.appendChild(dlg);
        dlg.showModal();
        // (pas de focus d'office sur le menu de choix : sa liste s'ouvrirait par-dessus le titre et le ×)
    }

    /* ═══════════ « 🏷 Étiqueter un élément… » (Listes → Étiquettes) ═══════════ */
    async function openChooser() {
        if (ro()) return toast(T('Mode consultation : on voit les étiquettes, on ne peut pas les changer.'));
        let types;
        try { types = (await get('etq_types')).types || []; } catch (e) { toast(e.message, 'error'); return; }
        document.querySelectorAll('dialog.etq-dlg').forEach(d => d.close());
        const dlg = document.createElement('dialog');
        dlg.className = 'modal h-modal etq-dlg etq-chooser';
        dlg.setAttribute('aria-labelledby', 'etq-ch-title');
        const first = types.find(t => t.type === 'family') || types[0];
        dlg.innerHTML = `<form method="dialog" class="h-dialog-form"><div class="modal-head"><div><span class="eyebrow">${esc(T('Étiquettes'))}</span><h2 id="etq-ch-title">🏷 ${esc(T('Étiqueter un élément'))}</h2></div>
            <button class="icon-button" type="button" data-etq-close aria-label="${esc(T('Fermer'))}">×</button></div>
            <div class="h-dialog-body etq-body">
                <label class="etq-f">${esc(T('Quoi ?'))}<select data-etq-type>${types.map(t => `<option value="${esc(t.type)}" ${t === first ? 'selected' : ''}>${esc(t.icon)} ${esc(typeName(t.type) || t.label)}</option>`).join('')}</select></label>
                <label class="etq-f">${esc(T('Chercher'))}<input type="search" data-etq-q maxlength="80" placeholder="${esc(T('un nom, un titre…'))}"></label>
                <ul class="etq-items" data-etq-items role="list"></ul>
            </div><div class="modal-actions"><span class="spacer"></span><button type="submit" class="button secondary">${esc(T('Fermer'))}</button></div></form>`;
        const box = dlg.querySelector('[data-etq-items]'), sel = dlg.querySelector('[data-etq-type]'), q = dlg.querySelector('[data-etq-q]');
        let seq = 0;
        const load = async () => {
            const my = ++seq;
            box.innerHTML = `<li class="muted">${esc(T('Recherche…'))}</li>`;
            let r; try { r = await get('etq_items', {type: sel.value, q: q.value.trim()}); } catch (e) { if (my === seq) box.innerHTML = `<li class="muted">${esc(e.message)}</li>`; return; }
            if (my !== seq) return;
            const items = r.items || [];
            box.innerHTML = items.length ? items.map(it => `<li><button type="button" class="label-list-card etq-card" data-etq-pickit="${Number(it.id)}"><span class="label-list-icon">${esc(TYPES[sel.value]?.[0] || '🏷')}</span><div><strong>${esc(it.title)}</strong>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div></button></li>`).join('')
                : `<li>${window.LCNDA_APP.empty(T('Rien trouvé.'))}</li>`;
            box._items = items;
        };
        let timer = 0;
        q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 200); });
        q.addEventListener('keydown', e => { if (e.key === 'Enter') e.preventDefault(); });
        sel.addEventListener('change', load);
        dlg.addEventListener('click', e => {
            if (e.target.closest('[data-etq-close]')) { dlg.close(); return; }
            const b = e.target.closest('[data-etq-pickit]'); if (!b) return;
            const it = (box._items || []).find(x => Number(x.id) === Number(b.dataset.etqPickit));
            dlg.close(); openDialog({type: sel.value, id: Number(b.dataset.etqPickit), title: it?.title || ''});
        });
        dlg.addEventListener('close', () => dlg.remove());
        document.body.appendChild(dlg);
        dlg.showModal();
        load();
        setTimeout(() => q.focus(), 60);
    }

    /* ═══════════ Listes → Étiquettes : les autres groupes ═══════════ */
    const cache = new Map();
    function groupsHtml(linked) {
        const groups = Array.isArray(linked?.more) ? linked.more : [];
        groups.forEach(g => { const a = cache.get(g.type) || []; (g.items || []).forEach(it => { if (!a.some(x => Number(x.id) === Number(it.id))) a.push(it); }); cache.set(g.type, a); });
        return groups.filter(g => g && Array.isArray(g.items) && g.items.length).map(g => `<div class="label-list-section" data-etq-group="${esc(g.type)}"><h4>${esc(typeName(g.type) || g.label || '')} <span>${g.items.length}</span></h4><div class="label-list-cards">${
            g.items.map(it => `<button type="button" class="label-list-card" data-etq-kind="${esc(g.type)}" data-etq-id="${Number(it.id)}" data-etq-go="${esc(g.type)}:${Number(it.id)}" title="${esc(T('Ouvrir'))}"><span class="label-list-icon">${esc(g.icon || TYPES[g.type]?.[0] || '🏷')}</span><div><strong>${esc(it.title)}</strong>${it.sub ? `<small>${esc(it.sub)}</small>` : ''}</div></button>`).join('')}</div></div>`).join('');
    }
    // une carte d'un groupe : elle s'ouvre (les détails viennent du dernier chargement de la page)
    document.addEventListener('click', e => {
        const add = e.target.closest?.('[data-etq-add]'); if (add) { e.preventDefault(); openChooser(); return; }
        const b = e.target.closest?.('[data-etq-go]'); if (!b || !b.closest('#workspace')) return;
        e.preventDefault();
        const [type, id] = String(b.dataset.etqGo).split(':');
        const g = (cache.get(type) || []).find(x => Number(x.id) === Number(id)) || {id: Number(id)};
        openItem(type, g);
    });

    ext.etiquettesPartout = {groupsHtml: linked => groupsHtml(linked), typeName, open: openDialog, openChooser, openItem, entityAt, types: () => Object.keys(TYPES)};
    if (!wireMenus()) { let n = 0; const t = setInterval(() => { if (wireMenus() || ++n > 200) clearInterval(t); }, 100); }
})();
