/* LCNDA — 📋 Listes (sorti d'app.js, sans changement : app.js garde de petits relais qui l'appellent).
 * Toutes les listes (personnes, événements, lieux, médias, recensements, rappels, budget, courriers…), en tableau ou en cartes. Les fenêtres de modification partagées restent dans app.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const i18n = (text, vars) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(text, vars) : String(text ?? '')); // 🌐 app-i18n.js
    const {$, $$, api, confirmBox, emptyState, plural, archiveDigestOptionLabel, bindEntityLabelsFields, bindTableLinks, budgetCategories, budgetCategoryLabel, censusStatusText, confidenceLabel, courrierCopyFormatLabel, courrierCopyFormats, courrierFilters, courrierOrganismeLabel, courrierOrganismes, courrierStatutLabel, courrierStatuts, debounce, empty, escapeHtml, externalLinks, formObject, keepSosaOutsideClick, labelChip, labelEntityTypesText, labelTextColor, lifeText, listControllerSignal, mediaChronologyKey, mediaTypeShortLabelWithIcon, normalizedMediaType, onOutsideClick, openListReorderDialog, openMediaDuplicatesDialog, openMediaFaceDetectionDialog, orderedListTypes, persistUiState, personName, displayDate, relationYears, reminderCategories, reminderCategoryLabel, reminderIsPast, renderClosedBranchesList, renderFairsList, renderFamilyMemoriesList, renderFamilyObjectsList, renderPrecisePlacesList, renderSidebar, renewListController, renewSosaSearchController, safeUrl, saveExternalLinks, sidebarSignal, sideButton, sosaRootId, sosaSearchSignal, state, summaryFromState, syncCourrierCopyOrder, toast, typeGlyph, years} = window.LCNDA_APP;
    /** 🔍 Menu de choix unique (app-picker.js) ; champ caché sans name : la liste lit le choix elle-même (picker-change). */
    const pk = o => (window.LCNDA_PICKER?.pickerField(o) || '').replace(` name="${o.name}"`, '');
    /* R10 : l'attente commune (C7) ; écritures des listes en plus (lib/listes_plus.php) ; R6 : mode consultation */
    const waitText = t => window.LCNDA_UI?.spinner ? window.LCNDA_UI.spinner(i18n(t)) : `<div class="loading-block">${escapeHtml(i18n(t))}</div>`;
    const lpWrite = async body => { const r = await api('listes_plus_write', {}, {method: 'POST', body}); return r?.result ?? r ?? {}; };
    const kiosk = () => document.body.classList.contains('is-kiosk');
    /* R6 : en mode consultation, rien à modifier dans Listes (le serveur refuse aussi) : les boutons ＋, ✎, 🗑 et les formulaires d'ajout s'en vont */
    const KIOSK_HIDE = '#add-standalone-reminder, #standalone-reminder-form, #add-budget-item, #research-budget-form, #add-courrier-item, #courrier-form, #add-living-contact, #living-contact-form, #show-external-link-form, #external-link-form, #add-archive-visit, [data-employer-new], [data-edit-external-link], [data-delete-external-link], [data-edit-archive-visit], [data-delete-archive-visit], [data-edit-archive-visit-links], [data-add-archive-visit-item], [data-edit-archive-visit-item], [data-delete-archive-visit-item], [data-archive-visit-done], [data-edit-standalone-reminder], [data-delete-standalone-reminder], [data-clear-investigation-reminder], [data-edit-investigation-reminder], [data-reminder-done], [data-import-plus], [data-lap-open], #media-face-detect-btn, [data-lp-src-new], [data-lp-src-del], .icon-delete, .icon-edit, .icon-add';
    const kioskStrip = root => { if (!kiosk() || !root) return; root.querySelectorAll(KIOSK_HIDE).forEach(el => { el.hidden = true; el.dataset.kioskHidden = '1'; }); root.querySelectorAll('[data-cell-edit]').forEach(td => td.removeAttribute('data-cell-edit')); };
    new MutationObserver(() => { if (kiosk() && state.module === 'listes') kioskStrip(document.querySelector('#workspace')); }).observe(document.documentElement, {childList: true, subtree: true});
    /* 💾 Filtres enregistrés : la barre H10 d'une liste garde plusieurs jeux nommés (recherche, filtres, tri), rappelés d'un clic.
       Rangés dans « genealogie-list-saved-filters » ({liste: [{name, q, f, sort, at}]}), copiés dans la base comme les autres réglages. */
    const SAVED_KEY = 'genealogie-list-saved-filters';
    const savedAll = () => { try { const v = JSON.parse(localStorage.getItem(SAVED_KEY) || '{}'); return v && typeof v === 'object' ? v : {}; } catch (_) { return {}; } };
    const savedOf = type => (Array.isArray(savedAll()[type]) ? savedAll()[type] : []);
    const setSaved = (type, list) => { const all = savedAll(); if (list.length) all[type] = list; else delete all[type]; try { localStorage.setItem(SAVED_KEY, JSON.stringify(all)); } catch (_) {} };
    function addSavedFilters(bar, type, rerender = () => renderList()) {
        const UI = window.LCNDA_UI, row = bar?.querySelector('.ui-listbar-row'); if (!UI?.menuAt || !row || row.querySelector('[data-saved-filters]')) return;
        const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ui-listbar-btn'; btn.dataset.savedFilters = type;
        const paintBtn = () => { const n = savedOf(type).length; btn.textContent = `💾 ${i18n('Filtres')}${n ? ` (${n})` : ''} ▾`; btn.title = i18n('Enregistrer ces filtres sous un nom, ou rappeler des filtres enregistrés'); };
        paintBtn(); row.appendChild(btn);
        const apply = it => { try { localStorage.setItem(`lcnda-listbar:listes:${type}`, JSON.stringify({q: it.q || '', f: it.f || {}, sort: it.sort || '', view: bar.state.view})); } catch (_) {} rerender(); };
        btn.addEventListener('click', () => {
            const list = savedOf(type), st = bar.state;
            const has = !!(st.q || Object.values(st.filters || {}).some(v => (Array.isArray(v) ? v.length : v && v !== 'all')));
            UI.menuAt(btn, [
                ...list.map((it, i) => ({icon: '💾', label: it.name, help: [it.q ? `« ${it.q} »` : '', i18n('{n} filtre(s)', {n: Object.values(it.f || {}).filter(v => (Array.isArray(v) ? v.length : v)).length})].filter(Boolean).join(' · '), run: () => apply(it)})),
                list.length ? '-' : null,
                {icon: '＋', label: i18n('Enregistrer ces filtres'), help: has ? i18n('La recherche, les filtres et le tri de maintenant, sous un nom') : i18n('Choisis d’abord une recherche ou un filtre'), disabled: !has, run: async () => {
                    const name = (await window.LCNDA_APP.askText({title: i18n('Enregistrer ces filtres'), message: i18n('Un nom pour retrouver cette liste filtrée d’un clic.'), placeholder: i18n('ex. Les Mazaud nés à Tulle'), okLabel: i18n('💾 Enregistrer')}) || '').trim().slice(0, 60);
                    if (!name) return;
                    const next = savedOf(type).filter(x => x.name !== name); next.push({name, q: st.q, f: st.filters, sort: st.sort, at: new Date().toISOString()});
                    setSaved(type, next); paintBtn(); toast(i18n('Filtres gardés sous « {name} ».', {name}));
                }},
                ...list.map(it => ({icon: '🗑', label: i18n('Oublier « {name} »', {name: it.name}), danger: true, run: () => {
                    window.LCNDA_APP.undoLocalChange(i18n('Filtres « {name} » oubliés', {name: it.name}), [SAVED_KEY], () => setSaved(type, savedOf(type).filter(x => x.name !== it.name)), () => paintBtn());
                    paintBtn();
                }})),
            ], {title: i18n('Filtres enregistrés'), id: `listes:${type}:filtres`});
        });
    }
    /* ☑ actions groupées (app-selection.js) sur Personnes et Événements ; ✎ corriger dans la cellule (Événements : date, lieu) */
    const SEL_TYPES = ['persons', 'events'];
    let listSel = null;
    function attachSelection(type) {
        const host = $('#table-target'), SB = window.LCNDA_EXT?.selectionBar;
        if (!host || !SB || !SEL_TYPES.includes(type) || (listView(type) === 'cards' && listCanDisplayCards(type))) { if (listSel) { listSel.ctl.destroy(); listSel = null; } return; }
        if (listSel && listSel.host === host && listSel.type === type && listSel.ctl.el.isConnected) { listSel.ctl.refresh(); return; }
        if (listSel) listSel.ctl.destroy();
        const after = () => renderList();
        const ctl = SB({host, key: `listes:${type}`, what: type === 'persons' ? [i18n('fiche cochée'), i18n('fiches cochées')] : [i18n('événement coché'), i18n('événements cochés')],
            actions: type === 'persons' ? SB.personActions({after, name: i18n('Personnes')}) : SB.eventActions({after, name: i18n('Événements')})});
        listSel = {type, host, ctl};
    }
    const selAttr = (type, row) => (SEL_TYPES.includes(type) && row.id ? ` data-sel-id="${escapeHtml(row.id)}"` : '')
        + (type === 'places' && Number(row.id) ? ` data-vis-kind="place" data-vis-id="${Number(row.id)}"` : ''); // 🔒 « Visibilité… » au clic droit d'un lieu (app-visibilite.js)
    const moreHead = type => (SEL_TYPES.includes(type) ? '<th class="lp-more-col"></th>' : '');
    const moreCell = (type, row) => (SEL_TYPES.includes(type) && row.id ? `<td class="lp-more-col"><button type="button" class="icon-button lp-more" data-more data-list-row-more="${escapeHtml(row.id)}" aria-label="${escapeHtml(i18n('Plus d’actions'))}" title="${escapeHtml(i18n('Plus d’actions'))}" aria-haspopup="menu"></button></td>` : '');
    const EDITABLE = {events: ['date_text', 'place']};
    const cellEditAttr = (type, key) => ((EDITABLE[type] || []).includes(key) && !kiosk() ? ` data-cell-edit="${key}" title="${escapeHtml(i18n('Double-clic pour corriger'))}"` : '');
    function rowMenu(btn, type) {
        const UI = window.LCNDA_UI, SB = window.LCNDA_EXT?.selectionBar, id = String(btn.dataset.listRowMore); if (!UI?.menuAt || !SB) return;
        const row = (state.currentListRows || []).find(r => String(r.id) === id) || {}, tr = btn.closest('tr'), after = () => renderList();
        const acts = type === 'persons' ? SB.personActions({after}) : SB.eventActions({after}), one = {clear: () => {}, rows: () => [tr].filter(Boolean)};
        const pid = type === 'persons' ? Number(id) : Number(row.person_id) || 0;
        const items = [pid && {icon: '↗', label: type === 'persons' ? i18n('Ouvrir') : i18n('Ouvrir la fiche'), run: () => window.LCNDA_APP.openPersonById(pid)},
            !kiosk() && (type === 'persons' ? {icon: '✎', label: i18n('Modifier'), run: () => window.LCNDA_APP.openPersonById(pid)} : {icon: '✎', label: i18n('Corriger la date'), help: i18n('Ou double-clic sur la case'), run: () => { const td = tr?.querySelector('[data-cell-edit="date_text"]'); if (td) startCellEdit(td, type); }}),
            ...acts.filter(a => !(a.edit && kiosk())).map(a => ({icon: a.icon, label: a.label, help: a.help, danger: a.danger, run: () => a.run([id], one)}))];
        UI.menuAt(btn, items, {title: type === 'persons' ? personName(row) : [row.type, row.date_text].filter(Boolean).join(' · '), id: `listes:${type}:ligne`}); // ⚙ app-menus.js
    }
    function startCellEdit(td, type) {
        if (kiosk() || td.querySelector('[data-cell-input]')) return;
        const key = td.dataset.cellEdit, tr = td.closest('tr'), id = Number(tr?.dataset.selId), row = (state.currentListRows || []).find(r => Number(r.id) === id); if (!id) return;
        const box = td.querySelector(':scope > .sel-box'); box?.remove(); // la case ☑ de la ligne reste à sa place
        const old = String(row?.[key] ?? td.textContent ?? '').trim(), keep = td.innerHTML;
        const putBack = html => { td.innerHTML = html; if (box) td.prepend(box); };
        td.innerHTML = `<input class="lp-cell-input" data-cell-input value="${escapeHtml(old)}" aria-label="${escapeHtml(i18n('Nouvelle valeur'))}">`;
        const inp = td.querySelector('input'); inp.focus(); inp.select();
        let done = false;
        const paintCell = v => { const c = tr?.querySelector(`[data-cell-edit="${key}"]`) || td; c.textContent = v; c.dataset.sortValue = v; if (c === td && box) td.prepend(box); if (row) row[key] = v; };
        const entity = type === 'events' ? 'event' : 'person';
        const save = async () => {
            if (done) return; done = true; const v = inp.value.trim();
            if (v === old) { putBack(keep); return; }
            try {
                const r = await lpWrite({op: 'cell_edit', entity, id, field: key, value: v}); paintCell(v);
                window.LCNDA_APP.undoToast(i18n('Corrigé : « {v} »', {v: v || '—'}), {undo: async () => { await lpWrite({op: 'cell_edit', entity, id, field: key, value: r.old}); paintCell(r.old); }, redo: async () => { await lpWrite({op: 'cell_edit', entity, id, field: key, value: v}); paintCell(v); }});
            } catch (error) { putBack(keep); toast(error.message, 'error'); }
        };
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); save(); } if (e.key === 'Escape') { done = true; putBack(keep); } });
        inp.addEventListener('blur', save);
    }
    document.addEventListener('dblclick', e => { const td = e.target.closest?.('#table-target td[data-cell-edit]'); if (td && state.module === 'listes') startCellEdit(td, state.listType); });
    document.addEventListener('click', e => { const b = e.target.closest?.('#table-target [data-list-row-more]'); if (b && state.module === 'listes') rowMenu(b, state.listType); });
    window.LCNDA_EXT = window.LCNDA_EXT || {}; window.LCNDA_EXT.listSavedFilters = addSavedFilters;
    /* 🗂 rangées en groupes comme Réglages (app-sidegroups.js), ou en une seule liste ; « Mes listes » toujours en bas, à part */
    const LG_DEFAULT = [['g_people', '👥', 'Personnes et familles', ['persons', 'families_list', 'surnames_list', 'events', 'sosa', 'daboville', 'labels', 'occupations', 'profiles_list', 'employers', 'old_trades', 'pets', 'cited_names', 'languages', 'living_contacts', 'closed_branches', 'health_family']],
        ['g_places', '📍', 'Lieux et maisons', ['places', 'precise_places', 'villages', 'parishes', 'houses', 'old_maps', 'cadastre', 'photo_maps', 'field_trips']],
        ['g_docs', '🖼️', 'Médias et documents', ['media', 'a_trier', 'audios', 'videos', 'postcards', 'place_images', 'recueils', 'cotes', 'depouillements', 'signatures', 'family_papers', 'family_booklets', 'voter_cards', 'passports', 'probate', 'successions', 'coats_of_arms', 'family_objects', 'family_memories', 'family_questions']],
        ['g_sources', '🏛️', 'Archives et sources', ['sources_list', 'census', 'census_households', 'archives', 'act_transcriptions_list', 'archive_visits', 'research_journal', 'archive_services', 'notary_offices', 'courriers', 'external_links', 'periodicals', 'press_ads']], // 🏛 notary_offices : la liste à part des études (réglage, heritage-complements.js)
        ['g_history', '📜', 'Histoire', ['world_events', 'grands_mouvements', 'lune_eclipses', 'pays_chiffres', 'historical_context', 'poilus_list', 'resistance_list', 'voyages_list', 'placements_list']],
        ['g_creations', '🎨', 'Créations et carrières', ['creations_all', 'creations_music', 'creations_stage', 'creations_screen', 'creations_writing', 'creations_visual', 'creations_craft', 'creations_space', 'creations_digital', 'creations_hobby', 'creations_taste', 'creations_science', 'creations_expeditions', 'creations_politic', 'creations_sport', 'creations_school', 'creations_mine', 'press_review', 'palmares']],
        ['g_research', '🔎', 'Recherche et organisation', ['reminders', 'my_calendar', 'genea_calendar', 'world_clocks', 'research_budget', 'help_requests', 'fairs', 'cousinades', 'successoral', 'investigations_list', 'battues_list', 'proof_cases', 'fragile_branches', 'doutes', 'notes_list']], // ⚖️ 🛡 heritage-preuve.js · 📋 doutes : heritage-complements-2.js
        ['g_data', '🧰', 'Données', ['donnees']], // 🧰 une liste par jeu de données (app-listes-donnees.js les ajoute ici)
        ['g_tresors', '✨', 'Trésors de famille', ['tr_letters', 'tr_candles', 'tr_shares', 'tr_stamps', 'tr_gaps', 'gazettes', 'family_letters']],
        ['g_create', '🛠️', 'Créer et raconter', ['edit_tools', 'atelier_list', 'boards_list', 'topic_sheets_list', 'layout_books', 'graphs_list']]];
    window.LCNDA_EXT.listGroupDefaults = LG_DEFAULT; // 🧰 app-listes-donnees.js range ses listes dans « Données »
    const listKeysAll = () => orderedListTypes(true).map(r => r[0]);
    // les noms de toutes les listes, calculés une fois par dessin de la colonne (avant : orderedListTypes() pour CHAQUE carte, des secondes avec 600 listes)
    let labelsMemo = null;
    const listLabels = () => { if (!labelsMemo) { labelsMemo = new Map(orderedListTypes(true).map(r => [r[0], r[2]])); Promise.resolve().then(() => { labelsMemo = null; }); } return labelsMemo; };
    const LG = window.LCNDA_SIDEGROUPS({name: 'listes', panelTitle: 'Ordre des listes', key: 'genealogie-list-groups', defaults: LG_DEFAULT, allKeys: listKeysAll, label: k => listLabels().get(k) || k, defaultEnabled: true,
        flatOrder: listKeysAll, flatDefaults: () => (window.LCNDA_APP.defaultListTypes || orderedListTypes(true)).map(r => r[0]),
        setFlatOrder: keys => { try { localStorage.setItem('genealogie-list-order', JSON.stringify(keys)); } catch (_) {} },
        canHide: true, hidden: () => { try { const v = JSON.parse(localStorage.getItem('genealogie-list-hidden') || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } }, setHidden: keys => { try { localStorage.setItem('genealogie-list-hidden', JSON.stringify(keys)); } catch (_) {} },
        mine: () => window.LCNDA_EXT?.extraListTypes?.() || [], mineKey: 'genealogie-mylists-order',
        current: () => state.listType, eyebrow: 'LISTES', what: 'listes', searchPh: 'Chercher une liste…',
        // ☐ « Masquer les données de la liste » : les données téléchargées seulement dans l'onglet 📊 Données (même réglage que Réglages → 🧰 Listes de données)
        extraState: () => ({dataHide: window.LCNDA_EXT?.dataHome?.place?.() === 'onglet'}),
        extraHtml: x => (window.LCNDA_EXT?.dataHome?.setPlace && !document.body.classList.contains('is-kiosk') ? `<label class="checkbox-line mt-datahide"><input type="checkbox" data-mt-extra="dataHide" ${x.dataHide ? 'checked' : ''}> <span><b>${escapeHtml(i18n('Masquer les données de la liste'))}</b><small class="muted"> — ${escapeHtml(i18n('les données téléchargées restent dans l’onglet 📊 Données'))}</small></span></label>` : ''),
        applyExtra: x => { const H = window.LCNDA_EXT?.dataHome; if (!H?.setPlace) return; const now = H.place() === 'onglet'; if (!!x.dataHide !== now) H.setPlace(x.dataHide ? 'onglet' : 'deux'); }});
    function renderListSidebar(content,footer){
        LG.render(content, sidebarSignal());
        footer.innerHTML='<div class="dashboard-footer-actions"><button class="button small secondary" type="button" id="list-reorder" title="En groupes ou en une seule liste, l’ordre, ce qui s’affiche">Réordonner</button></div><small class="muted">Recherche et export des données</small>';$('#list-reorder')?.addEventListener('click',()=>{const A=window.LCNDA_APP;
            // « Réordonner » : une fenêtre, sans quitter Listes (le réglage n'est plus dans Réglages › Menus, colonne et listes)
            LG.openDialog();},{signal:sidebarSignal()});
        content.addEventListener('click',async event=>{const item=event.target.closest('[data-side-value]');if(item){state.listType=item.dataset.sideValue;state.precisePlaceKey='';renderSidebar();await renderList();}},{signal:sidebarSignal()});
    }
    const LIST_CARD_TYPES=['persons','events','places','media','census','reminders','research_budget','signatures','sosa','daboville','archives','external_links','courriers','changes'];
    function listCanDisplayCards(type){return LIST_CARD_TYPES.includes(type);}
    /* H10 « Liste | Fiches » : retenu pour chaque liste (UI.viewOf « listes:<type> ») ; l'ancien réglage commun sert de départ */
    const listView=type=>{const d=state.listDisplay==='cards'?'cards':'list';return window.LCNDA_UI?.viewOf?window.LCNDA_UI.viewOf(`listes:${type}`,d):d;};
    let lastListColumns=[];
    /** H10 : pose « Liste | Fiches » et « Trier » dans la barre commune ; en fiches, « Trier » range les fiches comme les colonnes du tableau */
    function placeListView(type,rows,repaint,bar){
        const UI=window.LCNDA_UI,target=$('#table-target');if(!UI?.sortBar||!target||!bar)return;
        const serverSort=type==='sosa'||type==='daboville';// leur « Trier » est celui du serveur (déjà dans la barre)
        if(listView(type)!=='cards'||!listCanDisplayCards(type)){const table=$('table.sortable-table',target);if(table?._sortBar){if(serverSort)table._sortBar.hidden=true;else bar.adoptSort(table._sortBar);}else if(!serverSort)bar.adoptSort(null);return;}
        if(serverSort)return;
        state.listCardSort=state.listCardSort||{};
        const isDate=n=>/date|année|naissance|décès|vote|premier|dernier|quand|ajout|modifi|envoy|renouvel|échéance/i.test(n);
        const options=[['','Dans l’ordre de départ'],...lastListColumns.flatMap(([n],i)=>{n=String(n).replace(/<[^>]*>/g,'');return isDate(n)?[[`${i}:asc`,i18n('{col} : les plus anciennes',{col:i18n(n)})],[`${i}:desc`,i18n('{col} : les plus récentes',{col:i18n(n)})]]:[[`${i}:asc`,i18n('{col} : A → Z',{col:i18n(n)})],[`${i}:desc`,i18n('{col} : Z → A',{col:i18n(n)})]];})];
        bar.adoptSort(UI.sortBar({count:rows.length,label:'ligne',feminine:true,options,value:state.listCardSort[type]||'',onChange:v=>{state.listCardSort[type]=v;repaint();}}));
    }
    /* ═════ H10 : la barre commune des listes (UI.listBar) — recherche, filtres par rubriques, Liste | Fiches, Trier ═════ */
    const SOSA_SORT_TAIL=[['birth_asc','Naissance chronologique'],['birth_desc','Naissance antéchronologique'],['marriage_asc','Mariage chronologique'],['marriage_desc','Mariage antéchronologique'],['death_asc','Mort chronologique'],['death_desc','Mort antéchronologique']];
    const SOSA_SORTS=[['sosa_asc','SOSA croissant'],['sosa_desc','SOSA décroissant'],...SOSA_SORT_TAIL];
    const DAB_SORTS=[['daboville_asc','N° d’Aboville croissant'],['daboville_desc','N° d’Aboville décroissant'],...SOSA_SORT_TAIL];
    /* K5 : une phrase d’aide sous le titre (le nombre va dans la barre H10) */
    const LIST_HELP={persons:'Toutes les fiches de ta généalogie.',events:'Naissances, mariages, décès et tous les autres événements.',places:'Les lieux de ta généalogie.',media:'Photos, actes, documents et sons de ta généalogie.',labels:'Les étiquettes et ce qui les porte.',occupations:'Les métiers exercés dans la famille.',employers:'Les employeurs et qui y a travaillé.',census:'Les recensements et les foyers relevés.',reminders:'Ce qu’il reste à faire, avec une date.',research_budget:'Dépenses et abonnements de recherche.',signatures:'Les signatures relevées dans les actes.',sosa:'Les ancêtres numérotés depuis le Sosa n°1.',daboville:'Les descendants numérotés depuis une personne.',archives:'Les archives départementales et leurs sites.',external_links:'Les sites utiles pour ta recherche.',courriers:'Les lettres envoyées et leurs réponses.',living_contacts:'Contacts séparés de l’arbre généalogique, utiles notamment pour une réunion de famille.',changes:'Les modifications faites depuis ce site.'};
    const LIST_SEARCH_PH={persons:'Chercher une fiche… (ex. Borie, Marie, Tulle)',events:'Chercher un événement… (ex. mariage, 1922, Tulle)',places:'Chercher un lieu… (ex. Tulle, Corrèze)',media:'Chercher un média… (ex. mariage, Tulle, 1922)',labels:'Chercher une étiquette…',occupations:'Chercher un métier… (ex. cultivateur)',employers:'Chercher un employeur…',census:'Chercher un recensement… (ex. 1906, Naves)',reminders:'Chercher un rappel…',research_budget:'Chercher une dépense… (ex. Geneanet)',signatures:'Chercher une signature…',sosa:'Chercher un ancêtre… (ex. Borie, 12)',daboville:'Chercher un descendant…',archives:'Chercher des archives… (ex. Corrèze, 19)',courriers:'Chercher un courrier… (ex. mairie, acte)',living_contacts:'Chercher un contact… (ex. Martin, Brive)',changes:'Chercher une modification…'};
    const lbPlaceTitle=v=>(v&&typeof v==='object'?(v.title||v.name||''):String(v||'').replace(/^txt:/,''));
    function listFilterDefs(type){
        if(type==='persons')return [{id:'gender',label:'Genre',type:'check',options:[['male','Hommes'],['female','Femmes'],['unknown','Sexe inconnu']],value:state.listGender?[state.listGender]:[]},{id:'birth_place',label:'Lieu de naissance',type:'place',chipPrefix:'Naissance à'},{id:'label',label:'Étiquette',kind:'label',allowFree:false,chipPrefix:'Étiquette :'},{id:'reliability',label:'🛡 Fiabilité',type:'radio',options:[['','Toutes'],['review','À revoir avant publication','À revoir avant publication']],dflt:''}];// 🛡 plus-famille.js
        if(type==='reminders')return [{id:'reminder_mode',label:'Échéance',type:'radio',options:[['','Tous'],['on','À faire à cette date'],['before','À faire avant cette date'],['after','À faire après cette date']],value:state.listReminderMode||''},{id:'reminder_category',label:'Type de rappel',type:'radio',options:[['','Tous'],...reminderCategories],value:state.listReminderCategory||''}];
        if(type==='courriers')return [{id:'courrier',label:'Afficher',type:'radio',options:courrierFilters.map(([v,l])=>[v,l,l]),dflt:'',value:state.listCourrierFilter||''}];
        if(type==='sosa')return [{id:'sosa_missing',label:'SOSA manquants',type:'check',text:'Afficher les SOSA manquants',chipLabel:'Avec les SOSA manquants',value:!!state.listSosaMissing},{id:'sosa_impossible',label:'SOSA manquants',type:'check',text:'Inclure les manquants impossibles',chipLabel:'Avec les manquants impossibles',value:!!state.listSosaImpossible,disabled:f=>!f.sosa_missing}];
        if(type==='media')return [{id:'media_kind',label:'Type',type:'radio',options:[['all','Tous'],['image','Photos','📷 Photos'],['audio','Audio','🔊 Audio'],['video','Vidéo','🎬 Vidéo'],['pdf','PDF','📄 PDF'],['table','Tableurs','📊 Tableurs']],dflt:'all',value:state.listMediaKind||'all'},{id:'media_city',label:'Ville',type:'place',chipPrefix:'À',value:state.listMediaCity?`txt:${state.listMediaCity}`:''},{id:'date_from',group:'Date',label:'À partir du',type:'date',native:true,chipPrefix:'Depuis le',value:state.listMediaDateFrom||''},{id:'date_to',group:'Date',label:'Jusqu’au',type:'date',native:true,chipPrefix:'Jusqu’au',value:state.listMediaDateTo||''}];
        return [];
    }
    function makeListBar(type,{onChange}){
        const UI=window.LCNDA_UI;if(!UI?.listBar)return null;
        const sort=type==='sosa'?{options:SOSA_SORTS,value:state.listSosaSort||'sosa_asc'}:type==='daboville'?{options:DAB_SORTS,value:state.listDabovilleSort||'daboville_asc'}:null;
        const bar=UI.listBar({key:`listes:${type}`,search:{placeholder:LIST_SEARCH_PH[type]||'Chercher dans cette liste…'},filters:listFilterDefs(type),view:listCanDisplayCards(type)?{dflt:state.listDisplay==='cards'?'cards':'list',what:'lignes'}:null,sort,count:true,onChange});
        addSavedFilters(bar,type); // 💾 Filtres enregistrés
        return bar;
    }
    /** les paramètres envoyés au serveur, lus dans la barre */
    function listParams(type,bar,{effectiveListSosaRootId=0,offset=0}={}){
        const st=bar?bar.state:{q:'',filters:{},sort:''},f=st.filters||{},P={type,limit:80};
        if(st.q)P.q=st.q;if(offset)P.offset=offset;
        if(type==='persons'){const g=f.gender||[];if(g.length)P.gender=g.join(',');const bp=f.birth_place;if(bp&&typeof bp==='object'&&bp.id)P.birth_place_id=bp.id;else if(bp)P.birth_place=lbPlaceTitle(bp);if(f.label&&f.label.id)P.label_id=f.label.id;if(f.reliability==='review')P.reliability='review';const C=window.LCNDA_EXT?.criteria,cv=state.listPersonsCrit;if(C&&cv){const cp=C.params(cv,'c_');if(cp.c_rules)P.crit=JSON.stringify({match:cp.c_match,rules:JSON.parse(cp.c_rules)});}}
        if(type==='reminders'){if(f.reminder_mode)P.reminder_mode=f.reminder_mode;if(f.reminder_category)P.reminder_category=f.reminder_category;}
        if(type==='media'){const c=lbPlaceTitle(f.media_city);if(c)P.city=c;if(f.date_from)P.date_from=f.date_from;if(f.date_to)P.date_to=f.date_to;}
        if(type==='courriers'&&f.courrier)P.courrier_filter=f.courrier;
        if(type==='sosa'){if(effectiveListSosaRootId)P.sosa_root_id=effectiveListSosaRootId;P.sosa_sort=st.sort||'sosa_asc';P.sosa_missing=f.sosa_missing?1:0;P.sosa_impossible=f.sosa_missing&&f.sosa_impossible?1:0;}
        if(type==='daboville'){if(state.listDabovilleRootId)P.sosa_root_id=state.listDabovilleRootId;P.daboville_sort=st.sort||'daboville_asc';const nb=window.LCNDA_EXT?.numerotations?.current?.();if(nb&&nb!=='daboville')P.numbering=nb;}/* 🔢 Henry, Meurgey de Tupigny, Pélissier, Register (heritage-manques-livres.js) */
        return P;
    }
    /** garde aussi les anciens réglages (state.listGender…) à jour : d'autres écrans les lisent */
    function syncListState(type,st){
        const f=st.filters||{};
        if(type==='persons')state.listGender=(f.gender||[]).length===1?f.gender[0]:'';
        if(type==='reminders'){state.listReminderMode=f.reminder_mode||'';state.listReminderCategory=f.reminder_category||'';}
        if(type==='courriers')state.listCourrierFilter=f.courrier||'';
        if(type==='sosa'){state.listSosaMissing=!!f.sosa_missing;state.listSosaImpossible=!!(f.sosa_missing&&f.sosa_impossible);state.listSosaSort=st.sort||'sosa_asc';}
        if(type==='daboville')state.listDabovilleSort=st.sort||'daboville_asc';
        if(type==='media'){state.listMediaKind=f.media_kind||'all';state.listMediaCity=lbPlaceTitle(f.media_city);state.listMediaDateFrom=f.date_from||'';state.listMediaDateTo=f.date_to||'';}
        try{persistUiState();}catch(_){}
    }
    function sortCardRows(type,rows,columns){
        const v=(state.listCardSort||{})[type]||'';if(!v)return rows;const [i,d]=v.split(':');const key=columns[Number(i)]?.[1];if(!key)return rows;
        return [...rows].sort((a,b)=>{const av=tableSortValue(type,key,a),bv=tableSortValue(type,key,b);const num=av!==''&&bv!==''&&!Number.isNaN(Number(av))&&!Number.isNaN(Number(bv));const r=num?Number(av)-Number(bv):String(av).localeCompare(String(bv),'fr',{numeric:true,sensitivity:'base'});return d==='desc'?-r:r;});
    }

    async function renderList(token=++state.workspaceToken){
        if(!arguments.length){const shown='l'+(state.listType||'');if(state.scrollShown!==shown){if(String(state.scrollShown||'').startsWith('l'))$('#workspace').scrollTop=0;state.scrollShown=shown;}} // une autre liste s'ouvre en haut (app.js scrollPage)
        if(token!==state.workspaceToken||state.module!=='listes')return;
        const extListHandler=window.LCNDA_EXT?.listHandler?.(state.listType);
        if(extListHandler){renewListController();return extListHandler(token);}
        const validTypes=['je_veux','arbre_dit','sources_list','cotes','families_list','surnames_list','notes_list','a_trier','doutes','notary_offices','proof_cases','fragile_branches','cousinades','successoral','successions','passports','gazettes','tr_letters','tr_candles','tr_shares','tr_stamps','tr_gaps','family_letters','cadastre','world_events','grands_mouvements','lune_eclipses','pays_chiffres','old_trades','act_transcriptions_list','postcards','place_images','photo_maps','houses','periodicals','press_ads','press_review','palmares','health_family','graphs_list','profiles_list','pets','topic_sheets_list','layout_books','edit_tools','family_booklets','investigations_list','battues_list','atelier_list','boards_list','my_calendar','genea_calendar','world_clocks','recueils','depouillements','audios','videos','census_households','voter_cards','parishes','cited_names','languages','help_requests','historical_context','resistance_list','villages','field_trips','family_papers','coats_of_arms','old_maps','probate','voyages_list','placements_list','poilus_list','closed_branches','fairs','precise_places','family_objects','family_memories','family_questions','persons','events','places','media','labels','occupations','employers','census','reminders','research_budget','signatures','sosa','daboville','archives','external_links','courriers','archive_visits','research_journal','archive_services','living_contacts','changes','creations_all','creations_music','creations_stage','creations_screen','creations_writing','creations_visual','creations_craft','creations_space','creations_digital','creations_hobby','creations_taste','creations_science','creations_expeditions','creations_politic','creations_sport','creations_school','creations_mine'];const extLists=window.LCNDA_EXT?.lists||{},known=type=>Object.hasOwn(extLists,type)&&typeof extLists[type]==='function'; // une page rangée par un module (ext.lists) s'ouvre toujours : rien à recopier ici
        if(!validTypes.includes(state.listType)&&!known(state.listType)){$('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:'Listes',help:'Tout ce que contient ta généalogie, rangé en listes.'})}${emptyState({icon:'📋',text:'Choisis une liste dans la colonne de gauche',hint:'Personnes, événements, lieux, médias, étiquettes, métiers, employeurs, recensements, rappels, budget, signatures, SOSA, d’Aboville, archives, liens utiles, registre de courriers, visites d’archives ou répertoire des vivants.'})}</section>`;return;}
        renewListController();
        const type=state.listType;
        if(type==='external_links')return renderExternalLinksList(token);
        if(type==='precise_places')return renderPrecisePlacesList(token);
        if(type==='family_objects')return renderFamilyObjectsList(token);
        if(type==='family_memories')return renderFamilyMemoriesList(token);
        if(type==='fairs')return renderFairsList(token);
        if(type==='closed_branches')return renderClosedBranchesList(token);
        if(window.LCNDA_EXT?.lists?.[type])return window.LCNDA_EXT.lists[type](token);
        if(type==='archive_visits')return renderArchiveVisitPlanner(token);
        const labels={persons:'Personnes',events:'Événements',places:'Lieux',media:'Médias',labels:'Étiquettes',occupations:'Métiers',employers:'Employeurs',census:'Recensements',reminders:'Rappels',research_budget:'Budget de recherche',signatures:'Signatures',sosa:'SOSA',daboville:"d'Aboville",archives:'Archives départementales',external_links:'Liens externes utiles',courriers:'Registre de courriers',living_contacts:'Répertoire des vivants',changes:'Journal des modifications'};
        const reminderActionsHtml=type==='reminders'?`<div class="page-actions" style="margin-top:1rem"><button type="button" class="button" id="add-standalone-reminder">＋ Rappel</button></div><form id="standalone-reminder-form" class="maintenance-panel compact reminder-create-form" hidden><input type="hidden" name="id" value=""><div class="form-grid"><label>Titre<input name="title" placeholder="Acheter un livre, consulter une archive…"></label><label>Type de rappel<select name="reminder_category"><option value="">Choisir…</option>${reminderCategories.map(([value,label])=>`<option value="${value}">${escapeHtml(label)}</option>`).join('')}</select></label><label>Échéance<select name="reminder_mode"><option value="on">À faire à cette date</option><option value="before">À faire avant cette date</option><option value="after">À faire après cette date</option></select></label><label>${i18n('Date')}<input name="reminder_due_at" type="date"></label><label>${i18n('Note')}<input name="notes" placeholder="Détail utile…"></label></div><div class="page-actions"><button class="button secondary" type="button" id="cancel-standalone-reminder">Annuler</button><button class="button" type="submit" id="standalone-reminder-submit">Enregistrer</button></div></form><div id="reminder-summary" class="reminder-summary-boxes"></div>`:'';
        const budgetActionsHtml=type==='research_budget'?`<div class="page-actions" style="margin-top:1rem"><button type="button" class="button" id="add-budget-item">＋ Dépense / abonnement</button></div><form id="research-budget-form" class="maintenance-panel compact reminder-create-form" hidden><input type="hidden" name="id" value=""><div class="form-grid"><label>Titre<input name="title" required placeholder="Abonnement Geneanet, acte payant…"></label><label>Catégorie<select name="category">${budgetCategories.map(([value,label])=>`<option value="${value}">${escapeHtml(label)}</option>`).join('')}</select></label><label>Montant<input name="amount" type="number" step="0.01" min="0" placeholder="0,00"></label><label>Devise<input name="currency" value="EUR" maxlength="8"></label><label>Date dépense<input name="expense_date" type="date"></label><label>Renouvellement<input name="renewal_date" type="date"></label><label>Fournisseur<input name="vendor" placeholder="Filae, Geneanet, AD…"></label><label>${i18n('Note')}<input name="notes" placeholder="Détail utile…"></label></div><div class="page-actions"><button class="button secondary" type="button" id="cancel-budget-item">Annuler</button><button class="button" type="submit" id="research-budget-submit">Enregistrer</button></div></form><div id="research-budget-summary" class="reminder-summary-boxes"></div>`:'';
        const courrierActionsHtml=type==='courriers'?`<div class="page-actions" style="margin-top:1rem"><button type="button" class="button" id="add-courrier-item">＋ Courrier</button></div><form id="courrier-form" class="maintenance-panel compact reminder-create-form" hidden><input type="hidden" name="id" value=""><input type="hidden" name="copy_order_json" value=""><div class="form-grid"><label>Organisme<select name="organisme">${courrierOrganismes.map(([value,label])=>`<option value="${value}">${escapeHtml(label)}</option>`).join('')}</select></label><label>Destinataire précis<input name="destinataire" required placeholder="Mairie de…, Archives du…, service de reproduction…"></label><label class="span-2">Objet du courrier<input name="objet" required placeholder="Demande d’acte de naissance de…"></label><label>Date d’envoi<input name="date_envoi" type="date"></label><label>${i18n('Statut')}<select name="statut">${courrierStatuts.map(([value,label])=>`<option value="${value}">${escapeHtml(label)}</option>`).join('')}</select></label><label>Relancer après<input data-unit="jours" name="relance_delai_jours" type="number" min="0" max="3650" value="30"></label><fieldset id="courrier-copy-order" class="courrier-copy-order span-2" hidden><legend>Bordereau de commande de copies</legend><p>Prépare un formulaire standardisé à joindre au courrier, puis imprime-le quand il est prêt.</p><div class="form-grid"><label class="span-2">Références ou documents demandés<textarea name="copy_order_references" rows="4" placeholder="Ex. Registre paroissial de…, année…, cote…, vue…"></textarea></label><label>Nombre de copies<input name="copy_order_quantity" type="number" min="1" max="999" value="1"></label><label>Support souhaité<select name="copy_order_format">${courrierCopyFormats.map(([value,label])=>`<option value="${value}">${escapeHtml(label)}</option>`).join('')}</select></label></div><div class="page-actions"><button class="button secondary" type="button" id="print-copy-order">Générer le bordereau</button></div></fieldset><label class="span-2">${i18n('Note')}<textarea name="notes" rows="3" placeholder="Détail utile, référence de dossier…"></textarea></label></div><div class="page-actions"><button class="button secondary" type="button" id="cancel-courrier-item">Annuler</button><button class="button" type="submit" id="courrier-submit">Enregistrer</button></div></form><div id="courrier-summary" class="reminder-summary-boxes"></div>`:'';
        const livingContactsActionsHtml=type==='living_contacts'?`<div class="page-actions" style="margin-top:1rem"><button type="button" class="button" id="add-living-contact">＋ Contact</button></div><form id="living-contact-form" class="maintenance-panel compact reminder-create-form" hidden><input type="hidden" name="id" value=""><input type="hidden" name="person_id" value=""><div class="form-grid"><label>Prénom<input name="first_name" placeholder="Prénom"></label><label>${SENS('Nom', 'surname')}<input name="last_name" placeholder="${SENS('Nom', 'surname')}"></label><label class="span-2">Fiche généalogique liée <small>(facultatif)</small><input name="linked_person_search" autocomplete="off" placeholder="Rechercher une personne de l’arbre…"><div class="relation-results" id="living-contact-person-results"></div><small id="living-contact-person-selected">Ce contact peut rester totalement séparé de l’arbre.</small></label><label class="span-2">Lien / branche familiale<input name="relationship" placeholder="Ex. cousine de la branche Martin, ami de la famille…"></label><label>E-mail<input name="email" type="email" placeholder="prenom@exemple.fr"></label><label>Téléphone portable<input name="phone_mobile" type="tel" placeholder="06…"></label><label>Téléphone fixe<input name="phone_landline" type="tel" placeholder="01…"></label><label class="span-2">Adresse<textarea name="address" rows="2" placeholder="Rue, lieu-dit…"></textarea></label><label>Code postal<input name="postal_code" placeholder="75000"></label><label>Ville<input name="city" placeholder="Paris"></label><label>Pays<input name="country" value="France"></label><label>Réunion de famille<select name="attendance_status"><option value="unknown">Pas encore contacté</option><option value="invited">${SENS('Invité', 'invited')}</option><option value="confirmed">Présence confirmée</option><option value="declined">Ne participe pas</option></select></label><label class="span-2">Notes privées<textarea name="notes" rows="3" placeholder="Préférences de contact, enfants, informations utiles pour la réunion…"></textarea></label></div><div class="page-actions"><button class="button secondary" type="button" id="cancel-living-contact">Annuler</button><button class="button" type="submit" id="living-contact-submit">Enregistrer</button></div></form>`:'';
        const dbSosaRootId=type==='sosa'?sosaRootId():0;
        const dbSosaStored=localStorage.getItem('genealogie-sosa-root-name')||'',dbSosaRootName=type==='sosa'&&dbSosaRootId&&!/^Personne\s*#\s*\d+$/.test(dbSosaStored)?dbSosaStored:''; // (sinon le nom est cherché : jamais « Personne #N »)
        const effectiveListSosaRootId=type==='sosa'?(state.listSosaRootId||dbSosaRootId):0;
        const listSosaRootOverridden=type==='sosa'&&!!state.listSosaRootId&&state.listSosaRootId!==dbSosaRootId;
        const sosaRootHtml=type==='sosa'?`<div class="list-gender-filter sosa-list-filters sosa-list-root-filter"><div><strong>SOSA n°1 de cette liste</strong>${effectiveListSosaRootId?`<span>${listSosaRootOverridden?i18n('{name} (choix local, sans impact sur la base)',{name:escapeHtml(state.listSosaRootName)}):(dbSosaRootName?escapeHtml(dbSosaRootName):(window.LCNDA_APP.personNameSlot?.(dbSosaRootId)||''))}</span>`:empty('Aucune personne racine définie',{icon:'👤',action:{label:'⭐ Choisir la personne de départ',attrs:'data-empty-focus="#list-sosa-root-search .pk-input"'}})}</div><div class="page-actions sosa-inline-actions"><div class="sosa-search-box" id="list-sosa-root-search">${pk({name: 'list_sosa_root', kind: 'person', value: listSosaRootOverridden ? {id: Number(state.listSosaRootId), title: state.listSosaRootName || '', kind: 'person'} : null})}</div><button class="button small" type="button" id="list-sosa-use-current" ${state.currentPersonId?'':'disabled'} title="Utiliser la personne actuellement ouverte">Utiliser la fiche ouverte</button>${listSosaRootOverridden?'<button class="button small secondary" type="button" id="list-sosa-root-reset">↺ Remettre le Sosa 1 de la base</button>':''}</div></div>`:'';
        const dabovilleRootHtml=type==='daboville'?`<div class="list-gender-filter sosa-list-filters sosa-list-root-filter"><div><strong>Racine (n°1) de cette liste d’Aboville</strong>${state.listDabovilleRootId?`<span>${state.listDabovilleRootName&&!/^Personne\s*#\s*\d+$/.test(state.listDabovilleRootName)?escapeHtml(state.listDabovilleRootName):(window.LCNDA_APP.personNameSlot?.(state.listDabovilleRootId)||'')}</span>`:empty('Aucune personne racine définie',{icon:'👤',action:{label:'⭐ Choisir la personne de départ',attrs:'data-empty-focus="#list-daboville-root-search .pk-input"'}})}</div><div class="page-actions sosa-inline-actions"><div class="sosa-search-box" id="list-daboville-root-search">${pk({name: 'list_daboville_root', kind: 'person', value: state.listDabovilleRootId ? {id: Number(state.listDabovilleRootId), title: state.listDabovilleRootName || '', kind: 'person'} : null})}</div><button class="button small" type="button" id="list-daboville-use-current" ${state.currentPersonId?'':'disabled'} title="Utiliser la personne actuellement ouverte">Utiliser la fiche ouverte</button>${state.listDabovilleRootId?'<button class="button small secondary" type="button" id="list-daboville-root-reset">Retirer la racine</button>':''}</div></div>`:'';
        const mediaKindOptions=[['all','Tous'],['image','Photos'],['audio','Audio'],['video','Vidéo'],['pdf','PDF'],['table','Tableurs']];
        const mediaDuplicatesActionHtml=type==='media'?'<button type="button" class="button small" data-h-open-list="recueils" title="Pages photographiées dans l’ordre : registres, listes, cahiers…">📚 Recueils</button><button type="button" class="button small secondary" data-photos-import data-lc-click="ext:openPhotosImport" title="Google Photos (archive Takeout), Apple Photos ou tout dossier de photos : date, lieu, description, mots-clés et personnes nommées repris (lieux et personnes à confirmer)">⤒ Importer des photos</button><button type="button" class="button small secondary" data-lc-click="ext:openAssembler" title="Mettre plusieurs photos ensemble : redimensionner, faire tourner, transparence">🧩 Assembler des photos</button><button type="button" class="button small secondary" data-lc-click="ext:pickRetouch" title="Choisir une photo de l’app ou en importer une, puis la retoucher">🎚️ Retoucher</button><button type="button" class="button small secondary" id="media-duplicates-btn" title="Les mêmes photos rangées plusieurs fois, même retouchées, recadrées, zoomées ou dans un autre format : garder la meilleure et réunir leurs liens">👯 Doublons d’images</button><button type="button" class="button small secondary" data-similar-open title="Retrouver une photo dans la base à partir d’une autre (de la base ou de ton ordinateur), même recadrée ou zoomée">🔍 Chercher une image semblable</button><button type="button" class="button small secondary" id="media-face-detect-btn" title="Trouver les visages sur les photos, puis proposer qui c’est (tout se calcule sur cet ordinateur)">👤 Visages</button><button type="button" class="button small secondary" data-lc-click="ext:openPhotoCompare" title="Deux portraits côte à côte, en fondu ou en rideau, yeux alignés : chercher une ressemblance">🔍 Comparer deux photos</button>':'';
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:labels[type],help:escapeHtml(LIST_HELP[type]||''),actions:[mediaDuplicatesActionHtml,['media','courriers','archives'].includes(type)?window.LCNDA_EXT?.rangerTrouve?.porte?.('button small secondary')||'':'',type==='persons'&&!document.body.classList.contains('is-kiosk')?`<button type="button" class="button small secondary" data-ph-more data-lc-rowc-open title="${escapeHtml(i18n('Une bande de couleur à gauche de chaque ligne : la branche, ou tes propres règles'))}">${escapeHtml(i18n('🎨 Colorer les lignes…'))}</button>`:'',type==='places'?`<button type="button" class="button small" data-lap-open>📍 ${i18n('Lieux à placer…')}</button>`+'<button type="button" class="button small secondary" data-import-plus="geo" title="Google Earth, uMap, QGIS, ton cercle : compléter les coordonnées des lieux ou créer ceux qui manquent">⤒ Importer des coordonnées (KML, GeoJSON)</button>':'']})}${reminderActionsHtml}${budgetActionsHtml}${courrierActionsHtml}${livingContactsActionsHtml}${sosaRootHtml}${dabovilleRootHtml}${type==='daboville'&&window.LCNDA_EXT?.numerotations?.selectHtml?window.LCNDA_EXT.numerotations.selectHtml():''}${(type==='labels'||type==='occupations'||type==='employers')?'<div class="page-actions" style="margin-top:0">'+(type==='employers'?'<button type="button" class="button small" data-employer-new>＋ Nouvel employeur</button>':'')+(type==='labels'&&window.LCNDA_EXT?.etiquettesPartout&&!document.body.classList.contains('is-kiosk')&&!window.LCNDA_GUEST&&!document.documentElement.classList.contains('base-readonly')?`<button type="button" class="button small" data-etq-add>🏷 ${i18n('Étiqueter un élément…')}</button>`:'')+'<button type="button" class="button small secondary" id="label-list-show-all">Afficher tous les éléments</button><button type="button" class="button small secondary" id="label-list-hide-all">Masquer tous les éléments</button></div>':''}<div id="list-bar-slot"></div><div id="table-target">${window.LCNDA_UI?.skeleton?window.LCNDA_UI.skeleton(6):waitText('Préparation de la liste…')}</div><div class="list-more-wrap" id="list-more-wrap"></div></section>`;
        $('#media-duplicates-btn')?.addEventListener('click',openMediaDuplicatesDialog);
        $('#media-face-detect-btn')?.addEventListener('click',openMediaFaceDetectionDialog);
        let data;
        /* H10 : 🔍 Chercher · Filtrer ▾ · Liste | Fiches · Trier, retenus pour chaque liste (UI.listBar, « lcnda-listbar:listes:<type> ») */
        let paintNow=()=>{},reloadNow=()=>{};
        const bar=makeListBar(type,{effectiveListSosaRootId,onChange:(st,{what})=>{syncListState(type,st);if(what==='view')return paintNow();reloadNow();}});
        if(bar)$('#list-bar-slot')?.replaceWith(bar);else $('#list-bar-slot')?.remove();
        if(bar)syncListState(type,bar.state);
        // « ＋ Ajouter un critère » (liste Personnes) : le composant commun, à côté des filtres de la barre ; gardé dans les réglages de l'écran
        if(type==='persons'&&bar&&window.LCNDA_EXT?.criteria){const host=document.createElement('details');host.className='list-crit';const cv=state.listPersonsCrit,n=(cv?.rules||[]).length;host.open=n>0;
            host.innerHTML=`<summary>${escapeHtml(i18n('＋ Ajouter un critère'))}${n?` <b class="ui-listbar-n">${n}</b>`:''}</summary><div data-list-crit></div>`;bar.after(host);let t=0;state._listCritHist=state._listCritHist||[];
            window.LCNDA_EXT.criteria.mount(host.querySelector('[data-list-crit]'),{value:cv||{match:'all',rules:[]},history:state._listCritHist,onChange:v=>{state.listPersonsCrit=v.rules.length?v:null;try{persistUiState();}catch(_){}clearTimeout(t);t=setTimeout(()=>{if(state.module==='listes'&&state.listType==='persons'&&host.isConnected)reloadNow();},450);}});}
        const setListCount=t=>{if(bar?.setCount)bar.setCount(t);}; // K5 : le nombre dans la barre H10, pas dans le titre
        const params=(extra={})=>listParams(type,bar,{effectiveListSosaRootId,...extra});
        try{data=await api('list',params(),{signal:listControllerSignal()});}catch(error){if(error.name==='AbortError')return;throw error;}
        if(token!==state.workspaceToken||state.module!=='listes'||type!==state.listType)return;
        let rows=data.rows;
        const paint=()=>{const remaining=data.remainingCount??(data.hasMore?'au moins 1':0);let displayRows=type==='media'?[...rows].sort((a,b)=>mediaChronologyKey(a)-mediaChronologyKey(b)||(Number(a.id)||0)-(Number(b.id)||0)):rows;if(type==='media'&&state.listMediaKind&&state.listMediaKind!=='all')displayRows=displayRows.filter(row=>normalizedMediaType(row)===state.listMediaKind);state.currentListRows=displayRows;$('#table-target').innerHTML=(window.LCNDA_RFR?.fallbackHtml?.(data.fallback)||'')+tableHtml(type,displayRows);setListCount(type==='media'&&state.listMediaKind&&state.listMediaKind!=='all'?`${i18n('{shown} sur {loaded}',{shown:plural(displayRows.length,'ligne affichée','lignes affichées'),loaded:plural(rows.length,'chargée')})}${data.hasMore?` · ${typeof remaining==='number'?plural(remaining,'autre disponible','autres disponibles'):i18n('au moins 1 autre disponible')}`:''}`:`${plural(rows.length,'ligne chargée','lignes chargées')}${data.hasMore?` · ${typeof remaining==='number'?plural(remaining,'autre disponible','autres disponibles'):i18n('au moins 1 autre disponible')}`:''}`);if(type==='reminders')renderReminderSummary(data.reminder_summary||{});if(type==='research_budget')renderBudgetSummary(data.research_budget_summary||{});if(type==='courriers')renderCourrierSummary(data.courrier_summary||{});$('#list-more-wrap').innerHTML='';if(data.hasMore){const UI=window.LCNDA_UI;const more=UI?.moreButton?UI.moreButton({remaining:typeof remaining==='number'?remaining:80,step:80,feminine:true}):Object.assign(document.createElement('button'),{className:'button secondary',textContent:'Charger 80 lignes supplémentaires'});more.id='list-more';$('#list-more-wrap').appendChild(more);}bindTableLinks();placeListView(type,displayRows,paint,bar);attachSelection(type);kioskStrip($('#workspace'));if(type==='living_contacts')bindLivingContactButtons();if(type==='archives')bindArchiveRegistrationToggles();if(type==='occupations'||type==='employers'){bindEntityLabelsFields();bindOccMore();}if(data.hasMore)$('#list-more').addEventListener('click',loadMore);if(type==='persons')window.LCNDA_EXT?.rowColors?.paint?.($('#table-target'));};
        if(type==='labels'||type==='occupations'||type==='employers'){$('#label-list-show-all').addEventListener('click',()=>{$$('.label-list-body').forEach(body=>{body.hidden=false;});$$('.label-list-toggle').forEach(btn=>btn.textContent='Masquer les éléments');});$('#label-list-hide-all').addEventListener('click',()=>{$$('.label-list-body').forEach(body=>{body.hidden=true;});$$('.label-list-toggle').forEach(btn=>btn.textContent='Afficher les éléments');});}
        const loadMore=async()=>{const button=$('#list-more');if(button){button.disabled=true;button.innerHTML=window.LCNDA_UI?.spinner?window.LCNDA_UI.spinner(i18n('Chargement…'),{inline:true}):escapeHtml(i18n('Chargement…'));}try{const next=await api('list',params({offset:rows.length}),{signal:listControllerSignal()});if(token!==state.workspaceToken||type!==state.listType)return;rows=rows.concat(next.rows);data=next;paint();}catch(error){if(error.name!=='AbortError')toast(error.message,'error');}};
        paint();
        paintNow=paint;
        reloadNow=async()=>{renewListController();const searchToken=state.workspaceToken;$('#table-target').innerHTML=window.LCNDA_UI?.skeleton?window.LCNDA_UI.skeleton(6):waitText('Recherche…');$('#list-more-wrap').innerHTML='';try{const next=await api('list',params(),{signal:listControllerSignal()});if(searchToken!==state.workspaceToken||type!==state.listType||!$('#table-target'))return;rows=next.rows;data=next;paint();}catch(error){if(error.name!=='AbortError')toast(error.message,'error');}};
        $('#add-standalone-reminder')?.addEventListener('click',()=>{const form=$('#standalone-reminder-form');form.reset();if(form.elements.id)form.elements.id.value='';const submitButton=$('#standalone-reminder-submit');if(submitButton)submitButton.textContent='Enregistrer';form.hidden=false;$('#add-standalone-reminder').hidden=true;});
        $('#cancel-standalone-reminder')?.addEventListener('click',()=>{const form=$('#standalone-reminder-form');form.reset();if(form.elements.id)form.elements.id.value='';const submitButton=$('#standalone-reminder-submit');if(submitButton)submitButton.textContent='Enregistrer';form.hidden=true;$('#add-standalone-reminder').hidden=false;});
        $('#standalone-reminder-form')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const isEdit=!!form.elements.id?.value;try{await api('save_standalone_reminder',{}, {method:'POST',body:formObject(form)});toast(isEdit?'Rappel modifié.':'Rappel ajouté.');await renderList();}catch(error){toast(error.message,'error');}});
        $('#add-budget-item')?.addEventListener('click',()=>{const form=$('#research-budget-form');form.reset();if(form.elements.id)form.elements.id.value='';if(form.elements.currency)form.elements.currency.value='EUR';$('#research-budget-submit').textContent='Enregistrer';form.hidden=false;$('#add-budget-item').hidden=true;});
        $('#cancel-budget-item')?.addEventListener('click',()=>{const form=$('#research-budget-form');form.reset();if(form.elements.id)form.elements.id.value='';form.hidden=true;$('#add-budget-item').hidden=false;});
        $('#research-budget-form')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const isEdit=!!form.elements.id?.value;try{await api('save_research_budget_item',{}, {method:'POST',body:formObject(form)});toast(isEdit?'Budget modifié.':'Budget ajouté.');await renderList();}catch(error){toast(error.message,'error');}});
        if(type==='courriers')(window.LCNDA_EXT?.afterCourriers||[]).forEach(fn=>{try{fn();}catch(error){console.error(error);}});
        $('#add-courrier-item')?.addEventListener('click',()=>{const form=$('#courrier-form');form.reset();if(form.elements.id)form.elements.id.value='';if(form.elements.relance_delai_jours)form.elements.relance_delai_jours.value='30';syncCourrierCopyOrder(form);$('#courrier-submit').textContent='Enregistrer';form.hidden=false;$('#add-courrier-item').hidden=true;});
        $('#cancel-courrier-item')?.addEventListener('click',()=>{const form=$('#courrier-form');form.reset();if(form.elements.id)form.elements.id.value='';form.hidden=true;$('#add-courrier-item').hidden=false;});
        $('#courrier-form')?.addEventListener('change',event=>{if(event.target.name==='organisme')syncCourrierCopyOrder(event.currentTarget,true);});
        $('#print-copy-order')?.addEventListener('click',()=>printCourrierCopyOrder($('#courrier-form')));
        $('#courrier-form')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const isEdit=!!form.elements.id?.value;form.elements.copy_order_json.value=form.elements.organisme.value==='copies'?JSON.stringify(courrierCopyOrderData(form)):'';try{const cxVals=formObject(form);const cxSaved=await api('save_courrier',{}, {method:'POST',body:cxVals});toast(isEdit?'Courrier modifié.':'Courrier ajouté.');if(cxVals.statut==='reponse_recue')window.LCNDA_EXT?.connexions?.courrierReplied?.(Number(cxSaved?.result?.id||cxSaved?.id||cxVals.id),cxVals); /* 🧺 la réponse d'un courrier relié à une piste : proposer de l'y ranger (heritage-connexions.js) */form.reset();if(form.elements.id)form.elements.id.value='';form.hidden=true;$('#add-courrier-item').hidden=false;await renderList();}catch(error){toast(error.message,'error');}});
        $('#add-living-contact')?.addEventListener('click',()=>{const form=$('#living-contact-form');form.reset();form.elements.id.value='';form.elements.person_id.value='';form.elements.country.value='France';form.elements.attendance_status.value='unknown';$('#living-contact-person-results').innerHTML='';$('#living-contact-person-selected').textContent='Ce contact peut rester totalement séparé de l’arbre.';$('#living-contact-submit').textContent='Enregistrer';form.hidden=false;$('#add-living-contact').hidden=true;});
        $('#cancel-living-contact')?.addEventListener('click',()=>{const form=$('#living-contact-form');form.reset();form.elements.id.value='';form.elements.person_id.value='';form.hidden=true;$('#add-living-contact').hidden=false;});
        $('#living-contact-form')?.addEventListener('submit',async event=>{event.preventDefault();const form=event.currentTarget;const isEdit=!!form.elements.id.value;try{await api('save_living_contact',{}, {method:'POST',body:formObject(form)});toast(isEdit?'Contact modifié.':'Contact ajouté.');await renderList();}catch(error){toast(error.message,'error');}});
        bindLivingContactPersonSearch();
        $('#list-sosa-use-current')?.addEventListener('click',async()=>{
            if(!state.currentPersonId)return;
            state.listSosaRootId=state.currentPersonId;
            state.listSosaRootName=personName((await window.LCNDA_APP.ensurePersonName?.(state.currentPersonId))||summaryFromState());
            persistUiState();await renderList();
        });
        $('#list-sosa-root-reset')?.addEventListener('click',async()=>{
            state.listSosaRootId=0;state.listSosaRootName='';
            persistUiState();await renderList();
        });
        // racine Sosa de la liste : menu de choix unique
        $('#list-sosa-root-search')?.addEventListener('picker-change',async event=>{const it=event.detail.item;if(!it||it.free)return;state.listSosaRootId=Number(it.id);state.listSosaRootName=it.title;persistUiState();await renderList();});
        $('#list-daboville-use-current')?.addEventListener('click',async()=>{
            if(!state.currentPersonId)return;
            state.listDabovilleRootId=state.currentPersonId;
            state.listDabovilleRootName=personName((await window.LCNDA_APP.ensurePersonName?.(state.currentPersonId))||summaryFromState());
            persistUiState();await renderList();
        });
        $('#list-daboville-root-reset')?.addEventListener('click',async()=>{
            state.listDabovilleRootId=0;state.listDabovilleRootName='';
            persistUiState();await renderList();
        });
        $('#list-daboville-root-search')?.addEventListener('picker-change',async event=>{const it=event.detail.item;if(!it||it.free)return;state.listDabovilleRootId=Number(it.id);state.listDabovilleRootName=it.title;persistUiState();await renderList();});
    }

    function reminderModeText(mode){
        return mode==='before'?'À faire avant cette date':mode==='after'?'À faire après cette date':mode==='on'?'À faire à cette date':'Rappel';
    }
    function renderReminderSummary(summary){
        const target=$('#reminder-summary');
        if(!target)return;
        const items=[['1d','1J'],['3d','3J'],['1w','1 semaine'],['1m','1 mois']];
        target.innerHTML=items.map(([key,label])=>`<div class="reminder-summary-card"><span>${i18n('À faire dans {delay}',{delay:i18n(label)})}</span><strong>${Number(summary[key]||0).toLocaleString('fr-FR')}</strong></div>`).join('');
    }
    function reminderDueText(row){
        const date=row.reminder_due_at||'';
        if(!date)return '—';
        const prefix=row.reminder_mode==='before'?'Avant le ':row.reminder_mode==='after'?'Après le ':'Le ';
        return prefix+date;
    }
    function reminderStateHtml(row){
        const done=Number(row.reminder_done||0)===1;
        const past=reminderIsPast(row);
        const label=done?'Terminé':(past?'À faire (en retard)':'À faire'); // R9 : À faire · En cours · En pause · Terminé
        const next=done?0:1;
        const source=row.source_type||'investigation_item';
        const editAttr=source==='standalone'?`data-edit-standalone-reminder="${row.id}"`:`data-edit-investigation-reminder="${row.id}"`;
        const deleteAttr=source==='standalone'?`data-delete-standalone-reminder="${row.id}"`:`data-clear-investigation-reminder="${row.id}"`;
        return `<div class="reminder-row-state"><span class="reminder-state ${done?'is-done':past?'is-late':'is-upcoming'}">${escapeHtml(label)}</span><button type="button" class="button small secondary reminder-toggle" data-reminder-done="${row.id}" data-reminder-source="${escapeHtml(source)}" data-done="${next}">${done?'Marquer non fait':'Marquer fait'}</button><div class="reminder-row-actions"><button type="button" class="button small secondary" ${editAttr}>Modifier</button><button type="button" class="button small danger" ${deleteAttr}>Supprimer</button></div>${source==='standalone'?`<div class="lio2-host is-compact" data-lio2-host="reminder:${Number(row.id)}"></div>`:''}</div>`;
    }
    function archiveRegistrationMap(){try{return JSON.parse(localStorage.getItem('genealogie-archives-registered')||'{}');}catch(_){return{};}}
    function archiveIsRegistered(code){return !!archiveRegistrationMap()[String(code)];}
    function setArchiveRegistered(code,registered){const map=archiveRegistrationMap();if(registered)map[String(code)]=true;else delete map[String(code)];localStorage.setItem('genealogie-archives-registered',JSON.stringify(map));}
    function archiveRegistrationBadge(value){
        const label=value==='yes'?'Inscription obligatoire':value==='no'?'Sans inscription':'À vérifier';
        const cls=value==='yes'?'is-late':value==='no'?'is-done':'is-upcoming';
        return `<span class="reminder-state ${cls}">${label}</span>`;
    }
    function bindArchiveRegistrationToggles(){
        $$('[data-archive-registered]:not([data-bound])').forEach(input=>{
            input.dataset.bound='1';
            input.addEventListener('change',()=>setArchiveRegistered(input.dataset.archiveRegistered,input.checked));
        });
    }

    function archiveVisitItemLabel(item){return item.title||[item.place_label||item.digest_place_name||item.digest_city||item.digest_alias,item.digest_year,item.digest_record_type].filter(Boolean).join(' · ')||'Document à consulter';}
    function archiveVisitLinksHtml(plan){
        const investigations=(plan.investigations||[]).map(row=>`<span class="archive-visit-link-chip">${i18n('Enquête · {title}',{title:escapeHtml(row.title||i18n('Sans titre'))})}</span>`).join('');
        const battues=(plan.battues||[]).map(row=>`<span class="archive-visit-link-chip">Battue · ${escapeHtml(row.title||'Sans titre')}</span>`).join('');
        const labels=(plan.labels||[]).map(label=>labelChip(label)).join('');
        return (investigations||battues||labels)?`<div class="archive-visit-links">${investigations}${battues}${labels}</div>`:'';
    }
    /** 🗓 après la visite (heritage-journal.js) : le résultat de la cote, sa note, le dépouillement relié ou « ＋ Créer le dépouillement » */
    function archiveVisitResultHtml(plan,item){
        const J=window.LCNDA_EXT?.journal;if(!J||!plan.done_at)return '';
        return `<span class="archive-visit-result"><span class="archive-visit-result-pick" data-ctx-off>${J.resultSelect('result',item.result||'',{visit:true,attrs:`data-archive-visit-result="${item.id}" aria-label="${i18n('Résultat pour la cote {ref}',{ref:escapeHtml(item.archive_reference||'')})}"`})}${J.badge(item.result)}</span>${item.result_note?`<em>${escapeHtml(item.result_note)}</em>`:''}${Number(item.archive_digest_id)?`<button class="button small secondary" type="button" data-open-depouillement="${Number(item.archive_digest_id)}">↗ Dépouillement</button>`:`<button class="button small secondary" type="button" data-archive-visit-make-digest="${item.id}" title="Crée le dépouillement de cette cote (cote, service, résultat, note) et le relie : il entre dans le suivi et dans le Journal des recherches">＋ Créer le dépouillement</button>`}</span>`;
    }
    /** « 12 mars 2025 » (date du jour de la visite) */
    function archiveVisitDay(iso){const d=/^\d{4}-\d{2}-\d{2}/.test(String(iso||''))?new Date(`${String(iso).slice(0,10)}T12:00:00`):null;return d&&!isNaN(d)?d.toLocaleDateString(globalThis.LCNDA_I18N?.intlLocale?.() || 'fr-FR',{day:'numeric',month:'long',year:'numeric'}):String(iso||'');}
    function archiveVisitPlanCard(plan){
        const items=plan.items||[];
        const checklist=items.length?`<div class="archive-visit-checklist">${items.map(item=>`<div class="archive-visit-item${plan.done_at?' is-done':''}"><label><input type="checkbox" data-archive-visit-check="${item.id}" ${Number(item.checked)?'checked':''}><span><code>${escapeHtml(item.archive_reference||'Cote à préciser')}</code><strong>${escapeHtml(archiveVisitItemLabel(item))}</strong>${item.archive_service?`<small>${escapeHtml(item.archive_service)}</small>`:''}${item.notes?`<em>${escapeHtml(item.notes)}</em>`:''}${archiveVisitResultHtml(plan,item)}</span></label><span><button class="button small secondary" type="button" data-edit-archive-visit-item="${item.id}" data-archive-visit-id="${plan.id}">Modifier</button><button class="icon-action danger" type="button" title="Retirer cette cote" aria-label="Retirer cette cote" data-delete-archive-visit-item="${item.id}">×</button></span></div>`).join('')}</div>`:emptyState({icon:'🗄️',text:'Aucune cote pour l’instant',hint:'Ajoute les cotes à consulter pendant cette visite.',action:{label:'＋ Ajouter une cote',attrs:`data-add-archive-visit-item="${plan.id}"`}});
        return `<article class="archive-visit-plan${plan.done_at?' is-done':''}" data-archive-visit-plan="${plan.id}"><header><div><span class="eyebrow">${escapeHtml(plan.archive_center||'Centre à préciser')}</span><h3>${escapeHtml(plan.title||'Feuille de mission')}</h3><p>${plan.visit_date?`Visite prévue le <strong>${escapeHtml(plan.visit_date)}</strong>`:'Date de visite à préciser'} · ${Number(plan.checked_count||0)}/${plural(Number(plan.item_count||0),'cote consultée','cotes consultées')}${plan.done_at&&window.LCNDA_UI?.badge?` ${window.LCNDA_UI.badge(i18n('✓ Fait le {date}',{date:archiveVisitDay(plan.done_at)}),'green')}`:''}</p></div><div class="page-actions">${window.LCNDA_EXT?.visitCardActions?.(plan)||''}<button class="button small${plan.done_at?' secondary':''}" type="button" data-archive-visit-done="${plan.id}" title="${plan.done_at?'Changer la date de la visite, ou la remettre « à faire »':'La visite est faite : note la date, puis le résultat de chaque cote'}">${plan.done_at?'✎ Date de la visite':'✓ Fait le…'}</button><button class="button small secondary" type="button" data-edit-archive-visit-links="${plan.id}">Liens & tags</button><button class="button small secondary" type="button" data-print-archive-visit="${plan.id}">Imprimer / PDF</button><button class="button small secondary" type="button" data-edit-archive-visit="${plan.id}">Modifier</button><button class="button small secondary danger" type="button" data-delete-archive-visit="${plan.id}">Supprimer</button></div></header>${archiveVisitLinksHtml(plan)}<div class="lio2-host" data-lio2-host="visit:${Number(plan.id)}"></div><div class="archive-visit-info">${plan.address?`<div><strong>Adresse</strong><span>${escapeHtml(plan.address)}</span></div>`:''}${plan.website_url?`<div><strong>Site du centre</strong>${window.LCNDA_UI.extLink(safeUrl(plan.website_url), '', {cls: 'table-link'})}</div>`:''}${plan.info_url?`<div><strong>Calendrier / infos pratiques</strong>${window.LCNDA_UI.extLink(safeUrl(plan.info_url), '', {cls: 'table-link', title: 'Le calendrier'})}</div>`:''}${plan.opening_hours?`<div><strong>Horaires</strong><span>${escapeHtml(plan.opening_hours)}</span></div>`:''}${plan.closure_notice?`<div class="archive-visit-closure"><strong>Fermeture / vigilance</strong><span>${escapeHtml(plan.closure_notice)}</span></div>`:''}${plan.room_notes?`<div><strong>Notes de salle</strong><span>${escapeHtml(plan.room_notes)}</span></div>`:''}</div>${checklist}<footer><button class="button small" type="button" data-add-archive-visit-item="${plan.id}">＋ Ajouter une cote</button>${plan.notes?`<small>${escapeHtml(plan.notes)}</small>`:''}</footer></article>`;
    }
    async function renderArchiveVisitPlanner(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='listes'||state.listType!=='archive_visits')return;
        $('#workspace').innerHTML=`<section class="page archive-visit-page">${window.LCNDA_UI.pageHeader({title:'Planificateur de visite d’archives',help:'Prépare une feuille de mission par centre d’archives à partir des cotes déjà suivies, ou ajoute une cote libre.',primary:'<button class="button" type="button" id="add-archive-visit">＋ Feuille de mission</button>',actions:[window.LCNDA_EXT?.rangerTrouve?.porte?.()||''].filter(Boolean)})}<p class="archive-visit-notice">Les horaires et périodes de fermeture sont à vérifier auprès du centre avant le départ, notamment pour les fermetures estivales d’août.</p><div id="archive-visit-plans">${window.LCNDA_UI.spinner('Préparation des visites…')}</div></section>`;
        let data;try{data=await api('archive_visit_plans');}catch(error){$('#archive-visit-plans').innerHTML=empty(error.message||'Chargement impossible.');return;}
        if(token!==state.workspaceToken||state.listType!=='archive_visits')return;
        const plans=data.plans||[];
        // H10 : 🔍 · Filtrer ▾ (État = les anciens onglets « À venir / ✓ Visites faites / Passés / Tous », Centre d’archives, Période) · Liste | Fiches (les feuilles de mission) · Trier
        const UI=window.LCNDA_UI,LM=UI.listMatch,today=new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10),day=plan=>/^\d{4}-\d{2}-\d{2}/.test(String(plan.visit_date||''))?String(plan.visit_date).slice(0,10):'',isPast=plan=>!!day(plan)&&day(plan)<today;
        const isDone=plan=>Boolean(plan.done_at); // 🗓 « ✓ Fait le … » : le passé reste lisible dans « Visites faites »
        const stateOf=plan=>isDone(plan)?'done':isPast(plan)?'past':'upcoming',host=$('#archive-visit-plans');
        if(!plans.length){host.innerHTML=emptyState({icon:'🗄️',text:'Aucune feuille de mission pour l’instant',hint:'Crée une visite pour réunir les cotes à consulter.',action:{label:'＋ Feuille de mission',attrs:'data-empty-click="#add-archive-visit"'}});$('#add-archive-visit')?.addEventListener('click',()=>openArchiveVisitPlanDialog());return;}
        host.innerHTML='<div data-av-bar></div><div data-av-list></div>';
        const box=$('[data-av-list]',host),cnt=k=>plans.filter(plan=>stateOf(plan)===k).length;
        const near=(a,b)=>{const da=day(a),db=day(b);if(!da||!db)return da?-1:db?1:0;const fa=da>=today,fb=db>=today;if(fa!==fb)return fa?-1:1;return fa?da.localeCompare(db):db.localeCompare(da);};
        const item=plan=>({thumb:'<span class="ui-card-ico" aria-hidden="true">🗄️</span>',name:plan.title||plan.archive_center||'Feuille de mission',open:`data-edit-archive-visit="${plan.id}"`,
            lines:[[plan.archive_center,plan.visit_date?archiveVisitDay(plan.visit_date):'date à préciser'].filter(Boolean).join(' · '),i18n(Number(plan.checked_count)>1?'{done} / {total} cochées':'{done} / {total} cochée',{done:Number(plan.checked_count)||0,total:plural(Number(plan.item_count)||0,'cote')})],
            badges:[isDone(plan)?{text:i18n('✓ Terminée le {date}',{date:archiveVisitDay(plan.done_at)}),kind:'green'}:isPast(plan)?{text:i18n('À faire (date passée)'),kind:'grey'}:{text:i18n('À faire'),kind:'blue'}], // R9
            actions:`${window.LCNDA_EXT?.visitCardActions?.(plan,true)||''}<button class="button small secondary" type="button" data-print-archive-visit="${plan.id}">🖨 Imprimer</button>`});
        let bar=null;
        const paint=()=>{
            const {q,filters:f,sort}=bar.state,view=bar.view?.value||bar.state.view;
            let shown=plans.filter(plan=>LM.text(q,plan.title,plan.archive_center,plan.address,(plan.items||[]).map(it=>[it.archive_reference,it.title,it.archive_service,it.digest_city,it.digest_place_name,it.place_label]))
                &&(!(f.state||[]).length||f.state.includes(stateOf(plan)))&&LM.pick(f.center,[],[plan.archive_center])&&LM.period(f.from,f.to,plan.visit_date||plan.done_at||''));
            shown=sort==='near'?[...shown].sort(near):UI.sortItems(shown,sort,{name:plan=>plan.title||plan.archive_center||'',date:plan=>plan.updated_at||plan.created_at||''});
            bar.setCount(shown.length===plans.length?plural(plans.length,'visite'):`${plural(shown.length,'visite')} sur ${plans.length.toLocaleString('fr-FR')}`);
            box.innerHTML=!shown.length?emptyState({icon:'🔍',text:'Aucune visite ne correspond',hint:(f.state||[]).includes('done')&&!cnt('done')?'Aucune visite faite pour l’instant : sur une feuille de mission, « ✓ Fait le… » la range ici.':'Change les mots cherchés ou retire un filtre (« Tout effacer »).'})
                :view==='cards'?`<div class="archive-visit-plans">${shown.map(archiveVisitPlanCard).join('')}</div>`:UI.rowsHtml(shown.map(item));
            bindPlans();
        };
        bar=UI.listBar({key:'listes:archive_visits',search:{placeholder:'Chercher… (centre, cote, commune)'},
            filters:[{id:'state',label:'État',type:'check',value:['upcoming'],options:[['upcoming',i18n('À faire ({n})',{n:cnt('upcoming')}),i18n('À faire')],['done',i18n('✓ Terminées ({n})',{n:cnt('done')}),i18n('✓ Terminées')],['past',i18n('Date passée, pas faites ({n})',{n:cnt('past')}),i18n('Date passée')]]},
                {id:'center',label:'Centre d’archives',kind:'archive_service',chipPrefix:'🏛'},
                {id:'from',group:'Période',label:'À partir de',type:'date',placeholder:'« 2025 »',chipPrefix:'Depuis'},{id:'to',group:'Période',label:'Jusqu’à',type:'date',placeholder:'« 2026 »',chipPrefix:'Jusqu’à'}],
            view:{dflt:'cards',what:'feuilles de mission'},sort:{options:[['near','La visite la plus proche'],['recent','Les plus récentes'],['old','Les plus anciennes'],['az','A → Z'],['za','Z → A']],value:'near'},onChange:()=>paint()});
        // l’ancien onglet choisi (ou « Visites faites » après « ✓ Fait le… ») devient le filtre « État »
        if(state.archiveVisitFilter){const k=state.archiveVisitFilter;state.archiveVisitFilter='';bar.setFilter('state',k==='all'?[]:[k],true);}
        $('[data-av-bar]',host).replaceWith(bar);
        $('#add-archive-visit')?.addEventListener('click',()=>openArchiveVisitPlanDialog());
        function bindPlans(){
        $$('[data-edit-archive-visit]').forEach(button=>button.addEventListener('click',()=>openArchiveVisitPlanDialog(plans.find(plan=>Number(plan.id)===Number(button.dataset.editArchiveVisit)))));
        $$('[data-edit-archive-visit-links]').forEach(button=>button.addEventListener('click',()=>{const plan=plans.find(row=>Number(row.id)===Number(button.dataset.editArchiveVisitLinks));if(plan)openArchiveVisitLinksDialog(plan);}));
        // R7 : supprimée tout de suite, « ↶ Annuler » la remet avec ses cotes et ses liens (lib/listes_plus.php)
        $$('[data-delete-archive-visit]').forEach(button=>button.addEventListener('click',async()=>{try{const r=await lpWrite({op:'visit_delete',id:Number(button.dataset.deleteArchiveVisit)});renderArchiveVisitPlanner();window.LCNDA_APP.undoToast(i18n('Feuille de mission supprimée.'),{undo:async()=>{await lpWrite({op:'visit_restore',change_id:r.change_id});renderArchiveVisitPlanner();}});}catch(error){toast(error.message,'error');}}));
        $$('[data-add-archive-visit-item]').forEach(button=>button.addEventListener('click',()=>{const plan=plans.find(row=>Number(row.id)===Number(button.dataset.addArchiveVisitItem));if(plan)openArchiveVisitItemDialog(plan);}));
        $$('[data-edit-archive-visit-item]').forEach(button=>button.addEventListener('click',()=>{const plan=plans.find(row=>Number(row.id)===Number(button.dataset.archiveVisitId));const item=plan?.items?.find(row=>Number(row.id)===Number(button.dataset.editArchiveVisitItem));if(plan&&item)openArchiveVisitItemDialog(plan,item);}));
        $$('[data-delete-archive-visit-item]').forEach(button=>button.addEventListener('click',async()=>{try{const r=await lpWrite({op:'visit_item_delete',id:Number(button.dataset.deleteArchiveVisitItem)});renderArchiveVisitPlanner();window.LCNDA_APP.undoToast(i18n('Cote retirée de la visite.'),{undo:async()=>{await lpWrite({op:'visit_item_restore',change_id:r.change_id});renderArchiveVisitPlanner();}});}catch(error){toast(error.message,'error');}}));
        $$('[data-archive-visit-check]').forEach(input=>input.addEventListener('change',async()=>{const item=plans.flatMap(plan=>plan.items||[]).find(row=>Number(row.id)===Number(input.dataset.archiveVisitCheck));if(!item)return;try{await api('save_archive_visit_item',{}, {method:'POST',body:{...item,visit_id:item.visit_id,checked:input.checked?1:0}});renderArchiveVisitPlanner();}catch(error){toast(error.message,'error');input.checked=!input.checked;}}));
        $$('[data-print-archive-visit]').forEach(button=>button.addEventListener('click',()=>{const plan=plans.find(row=>Number(row.id)===Number(button.dataset.printArchiveVisit));if(plan)printArchiveVisitPlan(plan);}));
        // 🗓 après la visite : « ✓ Fait le … », résultat de chaque cote, dépouillement créé et relié (lib/research_journal.php)
        $$('[data-archive-visit-done]').forEach(button=>button.addEventListener('click',()=>{const plan=plans.find(row=>Number(row.id)===Number(button.dataset.archiveVisitDone));if(plan)openArchiveVisitDoneDialog(plan);}));
        $$('[data-archive-visit-result]').forEach(select=>select.addEventListener('change',async()=>{const item=plans.flatMap(plan=>plan.items||[]).find(row=>Number(row.id)===Number(select.dataset.archiveVisitResult));if(!item)return;const before=item.result||'',now=select.value;try{await api('save_archive_visit_item',{}, {method:'POST',body:{...item,result:now,checked:now&&now!=='not_consulted'?1:item.checked}});window.LCNDA_APP.undoToast?window.LCNDA_APP.undoToast(i18n('Résultat noté pour la cote {ref}',{ref:item.archive_reference||''}),{undo:async()=>{await api('save_archive_visit_item',{}, {method:'POST',body:{...item,result:before,checked:item.checked}});renderArchiveVisitPlanner();},redo:async()=>{await api('save_archive_visit_item',{}, {method:'POST',body:{...item,result:now,checked:now&&now!=='not_consulted'?1:item.checked}});renderArchiveVisitPlanner();}}):toast('Enregistré','success');renderArchiveVisitPlanner();}catch(error){toast(error.message,'error');}}));
        $$('[data-archive-visit-make-digest]').forEach(button=>button.addEventListener('click',async()=>{button.disabled=true;try{const r=await api('archive_visit_item_make_digest',{}, {method:'POST',body:{id:Number(button.dataset.archiveVisitMakeDigest)}});toast('Dépouillement créé et relié à la cote.','',{action:{label:'↗ Ouvrir',run:()=>window.LCNDA_EXT?.openDepouillement?.(r.id)}});renderArchiveVisitPlanner();}catch(error){button.disabled=false;toast(error.message,'error');}}));
        }
        // ouvert sur une feuille précise (« ↗ » depuis une enquête, un service…) : elle doit être visible, en Fiches
        if(state.archiveVisitFocus){const p=plans.find(plan=>Number(plan.id)===Number(state.archiveVisitFocus));const sf=bar.state.filters.state||[];if(p&&sf.length&&!sf.includes(stateOf(p)))bar.setFilter('state',[],true);if(bar.view&&bar.view.value!=='cards')bar.view.set('cards',true);}
        paint();
        if(state.archiveVisitFocus){const el=$(`[data-archive-visit-plan="${Number(state.archiveVisitFocus)}"]`);state.archiveVisitFocus=0;if(el){el.scrollIntoView({block:'start',behavior:'smooth'});el.classList.add('is-focus');setTimeout(()=>el.classList.remove('is-focus'),2400);}}
    }
    function openArchiveVisitDoneDialog(plan){
        const today=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10),D=window.LCNDA_EXT?.openDialog;if(!D)return;
        const save=async done=>{await api('save_archive_visit_done',{}, {method:'POST',body:{visit_id:plan.id,done_at:done}});if(done)state.archiveVisitFilter='done';renderArchiveVisitPlanner();};
        D({eyebrow:plan.archive_center||'VISITE D’ARCHIVES',title:plan.done_at?'Date de la visite':'✓ La visite est faite',submitLabel:'Enregistrer',
            body:`<div class="form-grid one-column"><label>Fait le<input type="date" name="done_at" required value="${escapeHtml(String(plan.done_at||(/^\d{4}-\d{2}-\d{2}$/.test(String(plan.visit_date||''))&&plan.visit_date<=today?plan.visit_date:today)).slice(0,10))}" max="${today}"></label></div><p class="muted">Ensuite, note pour chaque cote ce que tu as trouvé (Trouvé, Rien trouvé, En partie, Pas consulté). La feuille passe dans « ✓ Visites faites » et chaque cote dans le Journal des recherches.</p>${plan.done_at?'<p><button type="button" class="button small secondary" data-archive-visit-undone>Remettre la visite « à faire »</button></p>':''}`,
            onOpen:d=>{d.classList.add('small-modal');d.querySelector('[data-archive-visit-undone]')?.addEventListener('click',async()=>{try{await save('');d.close();toast('La visite est de nouveau « à faire ».');}catch(error){toast(error.message,'error');}});},
            onSubmit:async form=>{const v=form.elements.done_at.value;if(!v)return window.LCNDA_UI?.fail?window.LCNDA_UI.fail(form.elements.done_at,'Indique le jour de la visite.'):false;await save(v);toast('Enregistré','success');}});
    }
    function openArchiveVisitPlanDialog(plan=null){
        const current=plan||{};document.body.insertAdjacentHTML('beforeend',`<dialog class="modal archive-visit-dialog" id="archive-visit-plan-dialog"><form id="archive-visit-plan-form"><div class="modal-head"><div><span class="eyebrow">PLANIFICATION DE VISITE</span><h2>${plan?'Modifier la feuille de mission':'Nouvelle feuille de mission'}</h2></div><button class="icon-button" type="button" data-close-archive-visit>×</button></div><input type="hidden" name="id" value="${escapeHtml(String(current.id||''))}"><div class="form-grid"><label>Titre<input name="title" value="${escapeHtml(current.title||'')}" placeholder="Visite aux AD de …"></label><label>Centre d’archives<input name="archive_center" required value="${escapeHtml(current.archive_center||'')}" placeholder="AD 77, SHD Vincennes…"></label><label>Date prévue<input name="visit_date" type="date" value="${escapeHtml(current.visit_date||'')}"></label><label>Adresse / accès<textarea name="address" rows="2" placeholder="Adresse, réservation, transport…">${escapeHtml(current.address||'')}</textarea></label><label class="span-2">URL générale du centre<input name="website_url" type="url" value="${escapeHtml(current.website_url||'')}" placeholder="https://…"></label><label class="span-2">URL calendrier / informations pratiques<input name="info_url" type="url" value="${escapeHtml(current.info_url||'')}" placeholder="https://…"></label><label>Horaires d’ouverture / fermeture<textarea name="opening_hours" rows="2" placeholder="Ex. mar.–ven. 9 h–17 h">${escapeHtml(current.opening_hours||'')}</textarea></label><label>Fermeture ou vigilance<textarea name="closure_notice" rows="2" placeholder="Ex. fermeture estivale à vérifier en août">${escapeHtml(current.closure_notice||'')}</textarea></label><label class="span-2">Notes de salle<textarea name="room_notes" rows="3" placeholder="Carte de lecteur, appareil photo, casier, documents exclus…">${escapeHtml(current.room_notes||'')}</textarea></label><label class="span-2">Note personnelle<textarea name="notes" rows="3" placeholder="Objectif de cette visite…">${escapeHtml(current.notes||'')}</textarea></label></div><div class="modal-actions"><button class="button secondary" type="button" data-close-archive-visit>Annuler</button><button class="button" type="submit">${plan?'Enregistrer':'Créer la feuille'}</button></div></form></dialog>`);
        const dialog=$('#archive-visit-plan-dialog'),form=$('#archive-visit-plan-form',dialog);$$('[data-close-archive-visit]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));form.addEventListener('submit',async event=>{event.preventDefault();try{await api('save_archive_visit_plan',{}, {method:'POST',body:formObject(form)});dialog.close();toast(plan?'Feuille de mission modifiée.':'Feuille de mission créée.');renderArchiveVisitPlanner();}catch(error){toast(error.message,'error');}});dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
    }
    async function openArchiveVisitLinksDialog(plan){
        let catalogs;try{catalogs=await Promise.all([api('investigations',{status:'all'}),api('battues',{status:'all'}),api('labels')]);}catch(error){toast(error.message||'Chargement des liens impossible.','error');return;}
        const [investigationData,battueData,labelData]=catalogs;
        const selectedInvestigations=new Set((plan.investigations||[]).map(row=>String(row.id))),selectedBattues=new Set((plan.battues||[]).map(row=>String(row.id))),selectedLabels=new Set((plan.labels||[]).map(row=>String(row.id)));
        const investigations=(investigationData.investigations||[]),battues=(battueData.battues||[]),labels=(labelData.labels||[]);
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal archive-visit-dialog" id="archive-visit-links-dialog"><form id="archive-visit-links-form"><div class="modal-head"><div><span class="eyebrow">LIENS DE LA MISSION</span><h2>Enquêtes, battues et tags</h2><p>${escapeHtml(plan.title||plan.archive_center||'Feuille de mission')}</p></div><button class="icon-button" type="button" data-close-archive-visit-links>×</button></div><div class="form-grid one-column"><label>Enquêtes liées<select name="investigation_ids" multiple size="7">${investigations.map(row=>`<option value="${row.id}" ${selectedInvestigations.has(String(row.id))?'selected':''}>${escapeHtml([row.title,row.person_name].filter(Boolean).join(' · ')||'Enquête sans titre')}</option>`).join('')}</select><small>Maintiens ⌘ pour sélectionner plusieurs enquêtes.</small></label><label>Battues liées<select name="battue_ids" multiple size="7">${battues.map(row=>`<option value="${row.id}" ${selectedBattues.has(String(row.id))?'selected':''}>${escapeHtml([row.title,row.start_name].filter(Boolean).join(' · ')||'Battue sans titre')}</option>`).join('')}</select><small>Maintiens ⌘ pour sélectionner plusieurs battues.</small></label><label>Tags<select name="label_ids" multiple size="7">${labels.map(row=>`<option value="${row.id}" ${selectedLabels.has(String(row.id))?'selected':''}>${escapeHtml(row.name||'Étiquette')}</option>`).join('')}</select><small>Les tags existants sont réutilisés : ils restent cohérents avec les autres listes.</small></label></div><div class="modal-actions"><button class="button secondary" type="button" data-close-archive-visit-links>Annuler</button><button class="button" type="submit">Enregistrer les liens</button></div></form></dialog>`);
        const dialog=$('#archive-visit-links-dialog'),form=$('#archive-visit-links-form',dialog);$$('[data-close-archive-visit-links]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));form.addEventListener('submit',async event=>{event.preventDefault();const values={visit_id:plan.id,investigation_ids:[...form.elements.investigation_ids.selectedOptions].map(option=>option.value),battue_ids:[...form.elements.battue_ids.selectedOptions].map(option=>option.value),label_ids:[...form.elements.label_ids.selectedOptions].map(option=>option.value)};try{await api('save_archive_visit_links',{}, {method:'POST',body:values});dialog.close();toast('Liens et tags enregistrés.');renderArchiveVisitPlanner();}catch(error){toast(error.message,'error');}});dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
    }
    function openArchiveVisitItemDialog(plan,item=null){
        const current=item||{};document.body.insertAdjacentHTML('beforeend',`<dialog class="modal archive-visit-dialog" id="archive-visit-item-dialog"><form id="archive-visit-item-form"><div class="modal-head"><div><span class="eyebrow">${escapeHtml(plan.archive_center||'VISITE D’ARCHIVES')}</span><h2>${item?'Modifier une cote':'Ajouter une cote'}</h2><p>${escapeHtml(plan.title||'Feuille de mission')}</p></div><button class="icon-button" type="button" data-close-archive-visit-item>×</button></div><input type="hidden" name="id" value="${escapeHtml(String(current.id||''))}"><input type="hidden" name="visit_id" value="${plan.id}"><input type="hidden" name="archive_digest_id" value="${escapeHtml(String(current.archive_digest_id||''))}"><div class="form-grid"><div class="pk-host span-2"><span class="pk-lab">Dépouillement relié <small>(facultatif : reprend sa cote, son service et sa commune)</small></span>${(window.LCNDA_PICKER?.pickerField({name:'archive_digest_pick',kind:'digest',value:Number(current.archive_digest_id)||null})||'').replace(' name="archive_digest_pick"','')}</div><label>${i18n('Cote')}<input name="archive_reference" required value="${escapeHtml(current.archive_reference||'')}" placeholder="2 C 14, GR Yj 24…"></label><label>Service / fonds<input name="archive_service" value="${escapeHtml(current.archive_service||'')}" placeholder="AD, SHD, série…"></label><label class="span-2">Document / objectif<input name="title" value="${escapeHtml(current.title||'')}" placeholder="Registre, dossier, document à rechercher…"></label><label>Lieu associé<input name="place_label" value="${escapeHtml(current.place_label||'')}" placeholder="Commune ou département"></label><label>État<select name="checked"><option value="0" ${Number(current.checked)?'':'selected'}>À consulter</option><option value="1" ${Number(current.checked)?'selected':''}>Déjà consulté</option></select></label><label class="span-2">Note pour cette cote<textarea name="notes" rows="3" placeholder="Salle, carton, ordre de consultation…">${escapeHtml(current.notes||'')}</textarea></label>${window.LCNDA_EXT?.journal?`<span class="section-label span-2">APRÈS LA VISITE</span><label>Résultat${window.LCNDA_EXT.journal.resultSelect('result',current.result||'',{visit:true})}</label><label class="span-2">Ce que j’ai trouvé (ou pas)<textarea name="result_note" rows="2" placeholder="Acte n° 12, vue 34 ; rien entre 1823 et 1825 ; registre abîmé…">${escapeHtml(current.result_note||'')}</textarea></label>`:''}</div><div data-journal-already></div><div class="modal-actions"><button class="button secondary" type="button" data-close-archive-visit-item>Annuler</button><button class="button" type="submit">${item?'Enregistrer':'Ajouter la cote'}</button></div></form></dialog>`);
        const dialog=$('#archive-visit-item-dialog'),form=$('#archive-visit-item-form',dialog);
        const selectDigest=digest=>{form.elements.archive_digest_id.value=digest.id;form.elements.archive_reference.value=digest.archive_reference||form.elements.archive_reference.value;form.elements.archive_service.value=digest.archive_service||form.elements.archive_service.value;if(!form.elements.title.value.trim())form.elements.title.value=archiveDigestOptionLabel(digest);form.elements.place_label.value=digest.place_name||digest.city_name||digest.city_alias||form.elements.place_label.value;form.dispatchEvent(new Event('input'));};
        // 📜 le menu de choix unique (sorte « dépouillement ») : le choix remplit la cote, le service et la commune
        form.addEventListener('picker-change',async event=>{if(event.detail?.kind!=='digest'&&!String(event.detail?.name||'').startsWith('archive_digest_pick'))return;const it=event.detail.item;if(!it||it.free){form.elements.archive_digest_id.value='';return;}try{const data=await api('archive_digest_search',{id:Number(it.id)});const digest=(data.rows||[])[0];if(digest)selectDigest(digest);}catch(error){toast(error.message||'Dépouillement introuvable.','error');}});
        window.LCNDA_EXT?.journal?.bindAlready(form,()=>({reference:form.elements.archive_reference.value,service:form.elements.archive_service.value||plan.archive_center||'',exclude_kind:'visit',exclude_id:form.elements.id.value||0,linked_digest:form.elements.archive_digest_id.value||0}));
        $$('[data-close-archive-visit-item]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));form.addEventListener('submit',async event=>{event.preventDefault();try{await api('save_archive_visit_item',{}, {method:'POST',body:formObject(form)});dialog.close();toast(item?'Cote modifiée.':'Cote ajoutée.');renderArchiveVisitPlanner();}catch(error){toast(error.message,'error');}});dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
    }
    /* K13 🖨 : la fenêtre « Imprimer » commune (aperçu, format) ; sans elle, un onglet comme avant */
    function printHtmlDoc(title,doc){const UI=window.LCNDA_UI;if(UI?.openPrintDialog)return UI.openPrintDialog({title,html:doc,photos:false});const win=window.open('','_blank','width=850,height=950');if(!win){toast('Fenêtre de prévisualisation bloquée par le navigateur.','error');return;}win.document.write(doc.replace('</body>',(window.LCNDA_CSP?.withNonce||String)('<script>window.onload=()=>setTimeout(()=>window.print(),150);<\/script></body>')));win.document.close();}
    function printArchiveVisitPlan(plan){
        
        const nl=value=>escapeHtml(value||'').replace(/\n/g,'<br>');const items=(plan.items||[]).map(item=>`<li><span class="box"></span><div><strong>${nl(item.archive_reference||'Cote à préciser')}</strong>${item.archive_service?` <small>— ${nl(item.archive_service)}</small>`:''}<br><span>${nl(archiveVisitItemLabel(item))}</span>${item.notes?`<em>${nl(item.notes)}</em>`:''}</div></li>`).join('')||`<li class="is-empty">${empty('Aucune cote ajoutée.',{icon:'🗄️'})}</li>`;
        printHtmlDoc(plan.title||'Feuille de mission',`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${escapeHtml(plan.title||'Feuille de mission')}</title><style>body{font-family:Arial,sans-serif;color:#111;max-width:760px;margin:32px auto;padding:0 28px;line-height:1.4}header{border-bottom:3px solid #111;padding-bottom:16px}h1{margin:0;font-size:29px}h2{font-size:18px;margin:28px 0 10px}p{margin:5px 0}.meta{display:grid;grid-template-columns:170px 1fr;border:1px solid #111;margin-top:22px}.meta b,.meta span{padding:10px;border-bottom:1px solid #bbb}.meta b{background:#eee}.meta span{border-left:1px solid #bbb}.warning{background:#fff4d5!important}ul{list-style:none;padding:0;margin:0;border-top:2px solid #111}li{display:grid;grid-template-columns:27px 1fr;gap:10px;padding:12px 4px;border-bottom:1px solid #bbb}.box{width:17px;height:17px;border:2px solid #111;margin-top:2px}em{display:block;margin-top:3px;font-style:normal;color:#555}.print{margin:28px 0;padding:10px 16px;font-weight:700;cursor:pointer}@media print{.print{display:none}body{margin:0;padding:0}}</style></head><body><header><p>${nl(plan.archive_center||'Centre d’archives')}</p><h1>${nl(plan.title||'Feuille de mission')}</h1><p>${plan.visit_date?i18n('Visite prévue le {date}',{date:nl(plan.visit_date)}):'Date à compléter'}</p></header><div class="meta">${plan.address?`<b>Adresse / accès</b><span>${nl(plan.address)}</span>`:''}${plan.website_url?`<b>Site du centre</b><span>${nl(plan.website_url)}</span>`:''}${plan.info_url?`<b>Calendrier / infos pratiques</b><span>${nl(plan.info_url)}</span>`:''}${plan.opening_hours?`<b>Horaires</b><span>${nl(plan.opening_hours)}</span>`:''}${plan.closure_notice?`<b>Fermeture / vigilance</b><span class="warning">${nl(plan.closure_notice)}</span>`:''}${plan.room_notes?`<b>Notes de salle</b><span>${nl(plan.room_notes)}</span>`:''}</div><h2>Cotes à consulter</h2><ul>${items}</ul>${plan.notes?`<h2>Objectif de la visite</h2><p>${nl(plan.notes)}</p>`:''}</body></html>`);
    }

    function renderExternalLinksList(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='listes'||state.listType!=='external_links')return;
        const rows=externalLinks();
        const countries=[...new Set(rows.map(row=>String(row.country||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}));
        // H10 : recherche, filtre Pays, Liste | Fiches et tri dans la barre commune (retenus : « lcnda-listbar:listes:external_links »)
        const pick=()=>{const q=(state.externalLinksQuery||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''),sortMode=state.externalLinksSort||'created_desc';
            const filtered=rows.filter(row=>(!q||(window.LCNDA_UI?.listMatch?.text || ((q, ...h) => h.join(' ').toLowerCase().includes(String(q).toLowerCase())))(q,row.name,row.url,row.category,row.description,row.access,row.cost,row.country))&&(!state.externalLinksCountry||String(row.country||'')===state.externalLinksCountry));
            return [...filtered].sort((a,b)=>{
                if(sortMode==='alpha')return String(a.name||'').localeCompare(String(b.name||''),'fr',{sensitivity:'base'});
                if(sortMode==='alpha_desc')return String(b.name||'').localeCompare(String(a.name||''),'fr',{sensitivity:'base'});
                const ai=rows.findIndex(row=>row.id===a.id),bi=rows.findIndex(row=>row.id===b.id);
                return sortMode==='created_asc'?ai-bi:bi-ai;
            });};
        const rowCountry=row=>row.country?`<span class="external-link-country">${escapeHtml(row.country)}</span>`:'<span class="cell-muted">Sans pays</span>';
        const rowActions=row=>`<div class="external-link-actions"><button type="button" class="icon-action" data-edit-external-link="${escapeHtml(row.id)}" title="Modifier">✎</button><button type="button" class="icon-action danger" data-delete-external-link="${escapeHtml(row.id)}" title="Supprimer">×</button></div>`;
        const editedLink=state.externalLinksEditId?rows.find(row=>String(row.id)===String(state.externalLinksEditId)):null;
        const addForm=state.externalLinksShowForm?`<form id="external-link-form" class="external-link-add-panel"><div><h3>${editedLink?'Modifier le lien':'Ajouter un lien'}</h3><p class="form-help">${editedLink?'Les changements remplacent ce lien.':'Le lien sera ajouté à cette liste locale.'}</p></div><div class="form-grid"><label>${SENS('Nom', 'surname')}<input name="name" required placeholder="Projet SocFace" value="${escapeHtml(editedLink?.name||'')}"></label><label>URL<input name="url" required type="url" placeholder="https://…" value="${escapeHtml(editedLink?.url||'')}"></label><label>Pays lié, si utile<input name="country" placeholder="France, Belgique…" value="${escapeHtml(editedLink?.country||'')}"></label><label>Accès<select name="access"><option value="public" ${(!editedLink||editedLink.access==='public')?'selected':''}>${SENS('Public', 'public')}</option><option value="privé" ${editedLink?.access==='privé'?'selected':''}>Privé</option></select></label><label>Coût<select name="cost"><option value="gratuit" ${(!editedLink||editedLink.cost==='gratuit')?'selected':''}>Gratuit</option><option value="semi-gratuit" ${editedLink?.cost==='semi-gratuit'?'selected':''}>Semi-gratuit</option><option value="payant" ${editedLink?.cost==='payant'?'selected':''}>Payant</option></select></label><label>Catégorie<input name="category" placeholder="Archives, cartographie, ADN…" value="${escapeHtml(editedLink?.category||'')}"></label><label class="span-2">${i18n('Note')}<input name="description" placeholder="À quoi sert ce lien ?" value="${escapeHtml(editedLink?.description||'')}"></label></div><div class="page-actions"><button class="button small secondary" type="button" id="cancel-external-link-form">Annuler</button><button class="button small" type="submit">${editedLink?'Enregistrer':'Ajouter'}</button></div></form>`:'';
                $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:'Liens externes utiles',help:'Les sites utiles pour ta recherche.',primary:'<button class="button small" id="show-external-link-form" type="button">＋ Ajouter un lien</button>'})}<div id="external-link-bar"></div>${addForm}<div id="external-link-body"></div></section>`;
        const UI=window.LCNDA_UI;
        if(UI?.listBar){
            const bar=UI.listBar({key:'listes:external_links',search:{placeholder:'Chercher un lien… (ex. archives, Belgique)',value:state.externalLinksQuery||''},
                filters:countries.length?[{id:'country',label:'Pays',type:'radio',options:[['','Tous les pays'],...countries.map(c=>[c,c,`🌍 ${c}`])],value:state.externalLinksCountry||''}]:[],
                view:{dflt:state.listDisplay==='cards'?'cards':'list',what:'liens'},
                sort:{options:[['created_desc','Ajout récent'],['created_asc','Ajout ancien'],['alpha','A → Z'],['alpha_desc','Z → A']],value:state.externalLinksSort||'created_desc'},count:true,
                onChange:st=>{state.externalLinksQuery=st.q;state.externalLinksSort=st.sort;state.externalLinksCountry=st.filters.country||'';persistUiState();drawBody();}});
            const st=bar.state;state.externalLinksQuery=st.q;state.externalLinksSort=st.sort;state.externalLinksCountry=(st.filters||{}).country||'';
            $('#external-link-bar').replaceWith(bar);
        }else $('#external-link-bar')?.remove();
        function drawBody(){
            const filtered=pick(),box=$('#external-link-body');if(!box)return;
            const cards=filtered.length?window.LCNDA_UI.cardsHtml(filtered.map(row=>({thumb:'<span class="ui-card-ico">🔗</span>',name:row.name||'Lien sans nom',href:safeUrl(row.url),lines:[row.description||row.url||'',`${row.category||'Outil'} · ${row.country||'Sans pays'}`],badges:[{text:row.access||'public',kind:'blue'},{text:row.cost||'gratuit',kind:/gratuit/i.test(row.cost||'gratuit')?'green':'yellow'}],menu:[`<button type="button" data-edit-external-link="${escapeHtml(row.id)}">✎ Modifier</button>`,`<button type="button" class="danger" data-delete-external-link="${escapeHtml(row.id)}">🗑 Supprimer</button>`]}))):empty('Aucun lien utile ne correspond à ce filtre.',{icon:'🔗'});
            const list=filtered.length?`<div class="data-table-wrap"><table class="data-table sortable-table"><thead><tr><th>Lien</th><th>Catégorie</th><th>Pays</th><th>Accès</th><th>Coût</th><th></th></tr></thead><tbody>${filtered.map(row=>`<tr><td>${window.LCNDA_UI.extLink(safeUrl(row.url), row.name||'Lien sans nom', {cls: 'table-link'})}<small class="cell-muted">${escapeHtml(row.description||row.url||'')}</small></td><td>${escapeHtml(row.category||'Outil')}</td><td>${rowCountry(row)}</td><td>${escapeHtml(row.access||'public')}</td><td>${escapeHtml(row.cost||'gratuit')}</td><td>${rowActions(row)}</td></tr>`).join('')}</tbody></table></div>`:empty('Aucun lien utile ne correspond à ce filtre.',{icon:'🔗'});
            box.innerHTML=listView('external_links')==='cards'?cards:list;
            const lb=$('#workspace .ui-listbar');if(lb?.setCount)lb.setCount(plural(filtered.length,'lien affiché','liens affichés'));
            $$('[data-edit-external-link]',box).forEach(button=>button.addEventListener('click',()=>{state.externalLinksEditId=button.dataset.editExternalLink;state.externalLinksShowForm=true;renderExternalLinksList();}));
            // H7 : supprimé tout de suite, « ↶ Annuler » le remet à sa place (liste gardée sur cet ordinateur)
            $$('[data-delete-external-link]',box).forEach(button=>button.addEventListener('click',()=>{const before=externalLinks(),gone=before.find(row=>row.id===button.dataset.deleteExternalLink);saveExternalLinks(before.filter(row=>row.id!==button.dataset.deleteExternalLink));drawBody();const again=()=>{if(state.listType==='external_links'&&state.module==='listes')renderExternalLinksList();};(window.LCNDA_APP.undoToast||toast)(i18n('Lien « {name} » supprimé',{name:gone?.name||i18n('sans nom')}),{undo:()=>{const now=externalLinks();if(gone&&!now.some(r=>r.id===gone.id)){const i=before.findIndex(r=>r.id===gone.id);now.splice(Math.min(i,now.length),0,gone);saveExternalLinks(now);}again();},redo:()=>{saveExternalLinks(externalLinks().filter(row=>row.id!==gone?.id));again();}});}));
        }
        drawBody();
        $('#show-external-link-form')?.addEventListener('click',()=>{state.externalLinksEditId='';state.externalLinksShowForm=!state.externalLinksShowForm;renderExternalLinksList();});
        $('#cancel-external-link-form')?.addEventListener('click',()=>{state.externalLinksShowForm=false;state.externalLinksEditId='';renderExternalLinksList();});
        $('#external-link-form')?.addEventListener('submit',event=>{event.preventDefault();const values=formObject(event.currentTarget);const editedId=state.externalLinksEditId;const payload={id:editedId||`link-${Date.now().toString(36)}`,name:values.name.trim(),url:values.url.trim(),access:values.access,cost:values.cost,category:values.category.trim(),country:(values.country||'').trim(),description:values.description.trim()};const next=editedId?externalLinks().map(row=>String(row.id)===String(editedId)?payload:row):[...externalLinks(),payload];saveExternalLinks(next);state.externalLinksShowForm=false;state.externalLinksEditId='';toast(editedId?'Lien modifié.':'Lien ajouté.');renderExternalLinksList();});
    }

    /* 🔎 « Trouvé par » sous la première colonne des Personnes, Événements et Lieux cherchés (app-recherche-fr.js, échappé) */
    const RFR_LISTS=['persons','events','places'];
    const rfrWhy=row=>window.LCNDA_RFR?.whyHtml?.(row.why)||'';
    function tableHtml(type,rows){
        if(!rows.length)return empty('Aucun résultat.',{icon:'🔎'});
        if(type==='labels')return labelsCardsHtml(rows);
        if(type==='occupations')return occupationsCardsHtml(rows,'Métier');
        if(type==='employers')return occupationsCardsHtml(rows,'Employeur');
        let columns={persons:[[SENS('Nom', 'surname'),'name'],['Naissance','birth_date'],['Décès','death_date'],['Groupe','surname_group'],['Statut','living_status']],events:[['Date','date_text'],['Type','type'],['Personne','person'],['Lieu','place']],places:[['Lieu','name'],['Département','county'],['Région','state'],['Pays','country'],['Événements','event_count']],media:[['Aperçu','thumb'],['Date','date_text'],['Rattaché à','attachment'],['Ville','place_name'],['Personnes','people'],['Transcription','transcription'],['Liens','link_count']],census:[['Année','year'],['État','status'],['Lieu','place'],['Adresse','address'],['Foyer','member_count'],['Médias','media_count'],['Personnes','census_people']],reminders:[['Date','reminder_due_at'],['Échéance','reminder_mode'],['Type de rappel','reminder_category'],['Enquête','investigation'],['Piste, lien ou source','item'],['État','reminder_state']],research_budget:[['Date','expense_date'],['Catégorie','category'],['Titre','title'],['Montant','amount'],['Renouvellement','renewal_date'],['Fournisseur','vendor'],['Actions','budget_actions']],courriers:[['État','courrier_state'],['Organisme','organisme'],['Destinataire','destinataire'],[SENS('Objet', 'subject'),'objet'],['Envoyé le','date_envoi'],['Statut','statut'],['Relance','relance_date'],['Actions','courrier_actions']],living_contacts:[['Contact','living_contact_name'],['Lien / branche','relationship'],['Coordonnées','living_contact_details'],['Ville','living_contact_city'],['Réunion','living_contact_attendance'],['Questionnaires','living_contact_questionnaires'],['Actions','living_contact_actions']],signatures:[['Aperçu','thumb'],['Personne','signature_person'],['Média','signature_media'],['Date','date_text'],['Certitude','confidence'],['Note','note']],sosa:[['SOSA','sosa_number'],['Personne','sosa_person'],['Naissance','birth_date'],['Mariage','marr_date'],['Mort','death_date'],['État','sosa_status']],daboville:[['N° d’Aboville','daboville_number'],['Personne','daboville_person'],['Génération','generation'],['Naissance','birth_date'],['Mariage','marr_date'],['Mort','death_date'],['État','daboville_status']],archives:[['N°','code'],['Archives','department'],['Recherche','archive_search'],[SENS('Inscription', 'registration'),'registration_required'],['Inscrit','archive_registered'],['Fonds consultables','digitized']],changes:[['Date','created_at'],['Action','action'],['Résumé','summary']]}[type];
        if(window.LCNDA_EXT?.listColumns&&columns)columns=window.LCNDA_EXT.listColumns.apply(type,columns,rows); // colonnes masquées, rangées, ajoutées (⚙️ Colonnes)
        lastListColumns=columns||[];
        if(listView(type)==='cards'&&listCanDisplayCards(type))return listCardsHtml(type,sortCardRows(type,rows,columns),columns);
        return `<div class="data-table-wrap"><table class="data-table sortable-table" data-col-list="${escapeHtml(type)}" data-sortbar="ligne" data-sortbar-fem="1"><thead><tr>${columns.map((c,index)=>`<th data-col-key="${escapeHtml(c[1])}"><button data-sort-column="${index}">${c[0]}</button></th>`).join('')}${moreHead(type)}</tr></thead><tbody>${rows.map(row=>`<tr class="${type==='sosa'?(row.impossible?'row-sosa-impossible':row.missing?'row-sosa-missing':row.status==='doublon'?'row-sosa-duplicate':''):''}"${selAttr(type,row)}>${columns.map(([,key],ci)=>`<td data-sort-value="${escapeHtml(tableSortValue(type,key,row))}"${cellEditAttr(type,key)}>${tableCell(type,key,row)}${ci===0&&RFR_LISTS.includes(type)?rfrWhy(row):''}</td>`).join('')}${moreCell(type,row)}</tr>`).join('')}</tbody></table></div>`;
    }
    function listCardMeta(type,row){
        if(type==='persons')return {icon:'★',date:[row.birth_date||row.birth_year||'?',row.death_date||row.death_year||'?'].join(' — '),title:personName(row),person:`Famille ${row.surname_group||'—'}`,place:lifeText(row.living_status, row.gender),open:row.id?`data-open-person="${row.id}"`:''};
        if(type==='events')return {icon:typeGlyph(row.icon,row.gedcom_tag),date:displayDate(row.date_text)||row.year||'Date inconnue',title:row.type||'Événement',person:row.person||'Personne non rattachée',place:row.place||'Lieu non renseigné',open:row.person_id?`data-open-person="${row.person_id}"`:''};
        if(type==='places')return {icon:'#',date:`${plural(Number(row.event_count||0),'événement')}`,title:row.name||'Lieu sans nom',person:[row.county,row.state].filter(Boolean).join(' · '),place:row.country||'Pays non renseigné'};
        if(type==='media')return {icon:row.thumbnail?`<img src="media/${encodeURIComponent(row.thumbnail)}" alt="">`:mediaTypeShortLabelWithIcon(row),date:displayDate(row.date_text)||'Date inconnue',title:row.title||row.attachment_label||'Média sans titre',person:row.attachment_label||'Non rattaché',place:row.transcription?row.transcription.slice(0,120)+(row.transcription.length>120?'…':''):'Aucune transcription',open:row.id?`data-open-media="${row.id}"`:''};
        if(type==='census')return {icon:'#',date:row.year||'Année inconnue',title:`Recensement ${row.year||''}`.trim(),person:row.people||'Personne non liée',place:[censusStatusText(row.status),row.place,row.address].filter(Boolean).join(' · ')};
        if(type==='reminders')return {icon:'!',date:reminderDueText(row),title:row.item_title||'Rappel',person:row.source_type==='standalone'?'Rappel libre':(row.investigation_title||'Enquête'),place:row.reminder_category?`${reminderCategoryLabel(row.reminder_category)} · ${reminderModeText(row.reminder_mode)}`:reminderModeText(row.reminder_mode)};
        if(type==='research_budget')return {icon:'€',date:row.expense_date||row.renewal_date||'Date inconnue',title:row.title||'Dépense',person:[budgetCategoryLabel(row.category),formatBudgetAmount(row)].filter(Boolean).join(' · '),place:row.renewal_date?`Renouvellement : ${row.renewal_date}`:(row.vendor||'')};
        if(type==='courriers')return {icon:'✉',date:row.date_envoi?i18n('Envoyé le {date}',{date:row.date_envoi}):'Date d’envoi inconnue',title:row.objet||'Courrier',person:`${courrierOrganismeLabel(row.organisme)} · ${row.destinataire||''}`,place:courrierIsToRelance(row)?'Relance nécessaire':courrierStatutLabel(row.statut)};
        if(type==='signatures')return {icon:row.thumbnail?`<img src="media/${encodeURIComponent(row.thumbnail)}" alt="">`:'✍',date:displayDate(row.date_text)||row.created_at||'Date inconnue',title:row.person_name||'Personne sans nom',person:row.title||row.document_title||row.filename||'Média',place:row.note||confidenceLabel(row.confidence),open:row.media_id?`data-open-media="${row.media_id}"`:''};
        if(type==='sosa')return {icon:row.missing?'?':'★',date:`SOSA ${row.sosa_number}`,title:row.person||'SOSA manquant',person:[row.birth_date||row.birth_year,row.marr_date||row.marr_year,row.death_date||row.death_year].filter(Boolean).join(' · '),place:row.status||'',open:row.person_id?`data-open-person="${row.person_id}"`:''};
        if(type==='daboville')return {icon:'🌳',date:`N° ${row.alt_number||row.daboville_number}`,title:row.person||'Personne',person:[row.birth_date||row.birth_year,row.marr_date||row.marr_year,row.death_date||row.death_year].filter(Boolean).join(' · '),place:row.status||'',open:row.person_id?`data-open-person="${row.person_id}"`:''};
        if(type==='archives')return {icon:row.code||'#',date:row.registration_required==='yes'?'Inscription obligatoire':row.registration_required==='no'?'Sans inscription':'Inscription à vérifier',title:row.department||'Archives départementales',person:row.search_url?'Lien de recherche disponible':'Lien direct à compléter',place:row.digitized||'À compléter'};
        if(type==='changes')return {icon:'↻',date:row.created_at||'',title:row.summary||row.action||'Modification',person:row.action||'',place:row.entity||''};
        return {icon:'•',date:'',title:'Élément',person:'',place:''};
    }
    /* K9 : la vignette unique (UI.cardsHtml) : image, titre, 2 lignes grises, pastilles, date ; « Ouvrir » et ⋯ */
    function listCardsHtml(type,rows,columns){
        const UI=window.LCNDA_UI;
        const av=row=>{const name=personName(row),ini=(String(row.first_name||'').trim()[0]||'')+(String(row.last_name||'').trim()[0]||'')||'?',g=row.kind==='animal'?'a':row.gender==='male'?'m':row.gender==='female'?'f':'u';const legacy=row.portrait?`<img src="media/${encodeURIComponent(row.portrait)}" alt="">`:`<span class="ui-card-av is-${g}" aria-hidden="true">${escapeHtml(ini.toUpperCase())}</span>`;return UI.avatarOr?UI.avatarOr({id:row.id,first_name:row.first_name,last_name:row.last_name,name,gender:row.gender,kind:row.kind,photo:row.portrait?`media/${encodeURIComponent(row.portrait)}`:''},48,legacy):legacy;};
        const lifeKind=v=>v==='deceased'?'black':v==='living'?'green':'yellow';
        return UI.cardsHtml(rows.map(row=>{const card=listCardMeta(type,row);const sosaClass=type==='sosa'?(row.impossible?'row-sosa-impossible':row.missing?'row-sosa-missing':row.status==='doublon'?'row-sosa-duplicate':''):'';
            const icon=String(card.icon||'•'),thumb=type==='persons'?av(row):/^<img/.test(icon)?icon:`<span class="ui-card-ico">${/^</.test(icon)?icon:escapeHtml(icon)}</span>`;
            if(type==='persons'){const b=row.birth_date||row.birth_year,d=row.death_date||row.death_year;return {thumb,name:card.title,open:card.open,lines:[[b?`° ${b}`:'',d?`† ${d}`:''].filter(Boolean).join(' · ')||'Dates inconnues',card.person],badges:[{text:`${row.living_status==='deceased'?'† ':''}${lifeText(row.living_status, row.gender)}`,kind:lifeKind(row.living_status)}],cls:sosaClass};}
            if(type==='sosa'||type==='daboville')return {thumb,name:card.title,open:card.open,lines:[card.person,card.place],badges:[{text:card.date,kind:type==='sosa'?'sosa':'blue'}],cls:sosaClass};
            const similar=type==='media'&&row.id&&/\.(jpe?g|png|webp|gif|bmp|avif|tiff?|heic)$/i.test(String(row.filename||''))?[`<button type="button" data-similar-media="${Number(row.id)}">🔍 Chercher une image semblable</button>`]:undefined; // 🔍 recherche inversée (heritage-images-similaires.js)
            return {thumb,name:card.title,open:card.open,lines:[card.person,card.place],date:card.date,cls:sosaClass,menu:similar};}));
    }

    function labelsCardsHtml(rows){
        function linkedItemsHtml(label){
            const linked=label.linked||{};
            const parts=[];
            if(linked.persons&&linked.persons.length)parts.push('<div class="label-list-section"><h4>Personnes <span>'+linked.persons.length+'</span></h4><div class="label-list-cards">'+linked.persons.map(p=>{const birth=p.birth_date||p.birth_year||'?';const death=p.death_date||(p.living_status==='living'?'aujourd\u2019hui':p.death_year||'?');return '<button type="button" class="label-list-card" data-open-person="'+p.id+'"><span class="label-list-icon gender-'+(p.gender||'unknown')+'">&#9733;</span><div><strong>'+escapeHtml(personName(p))+'</strong><small>'+escapeHtml(birth+' \u2014 '+death)+'</small></div></button>';}).join('')+'</div></div>');
            if(linked.events&&linked.events.length)parts.push('<div class="label-list-section"><h4>'+'\xc9v\xe9nements'+' <span>'+linked.events.length+'</span></h4><div class="label-list-cards">'+linked.events.map(e=>{const person=e.first_name||e.last_name?personName(e):'Personne non rattach\xe9e';return '<button type="button" class="label-list-card"'+(e.person_id?' data-open-person="'+e.person_id+'"':'')+' ><span class="label-list-icon" style="--event-color:'+escapeHtml(e.color||'#0066cc')+'">'+typeGlyph(e.icon,e.gedcom_tag)+'</span><div><small class="label-list-date">'+escapeHtml(displayDate(e.date_text)||String(e.year||'Date inconnue'))+'</small><strong>'+escapeHtml(e.type_label)+'</strong><small>'+escapeHtml(person+(e.place_name?' \xb7 '+e.place_name:'')+(e.country?', '+e.country:''))+'</small></div></button>';}).join('')+'</div></div>');
            if(linked.notes&&linked.notes.length)parts.push('<div class="label-list-section"><h4>Notes <span>'+linked.notes.length+'</span></h4><div class="label-list-cards">'+linked.notes.map(n=>'<button type="button" class="label-list-card"'+(n.person_id?' data-open-person="'+n.person_id+'"':'')+' ><span class="label-list-icon">\uD83D\uDCDD</span><div><strong>'+escapeHtml(n.title||'Note sans titre')+'</strong><small>'+escapeHtml(n.person_name||'')+'</small></div></button>').join('')+'</div></div>');
            if(linked.sources&&linked.sources.length)parts.push('<div class="label-list-section"><h4>Sources <span>'+linked.sources.length+'</span></h4><div class="label-list-cards">'+linked.sources.map(s=>'<button type="button" class="label-list-card"'+(s.person_id?' data-open-person="'+s.person_id+'"':'')+' ><span class="label-list-icon">\uD83D\uDCC4</span><div><strong>'+escapeHtml(s.title||'Source sans titre')+'</strong><small>'+escapeHtml([s.agency,s.person_name].filter(Boolean).join(' \xb7 '))+'</small></div></button>').join('')+'</div></div>');
            if(linked.census&&linked.census.length)parts.push('<div class="label-list-section"><h4>Recensements <span>'+linked.census.length+'</span></h4><div class="label-list-cards">'+linked.census.map(c=>'<div class="label-list-card is-static"><span class="label-list-icon">#</span><div><strong>Recensement '+escapeHtml(String(c.year))+'</strong><small>'+escapeHtml([c.address,c.place_name].filter(Boolean).join(' \xb7 ')||'Lieu non renseign\xe9')+'</small></div></div>').join('')+'</div></div>');
            const more=window.LCNDA_EXT?.etiquettesPartout?.groupsHtml?.(linked);if(more)parts.push(more); // 🏷 les autres sortes : lieux, médias, familles, albums, tableaux… (app-etiquettes-partout.js)
            return parts.length?'<div class="label-list-linked">'+parts.join('')+'</div>':'';
        }
        return '<div class="label-list-grid">'+rows.map(label=>{
            const count=Number(label.link_count||0);
            const linked=linkedItemsHtml(label)||'<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">📭</span><span class="empty-line-text">Aucun élément rattaché.</span></p>';
            return '<article class="label-list-row" data-label-id="'+label.id+'">'
                +'<div class="label-list-head">'
                +labelChip(label)
                +(label.description?'<span class="label-list-desc">'+escapeHtml(label.description)+'</span>':'')
                +'<span class="label-list-count">'+plural(count,'élément')+'</span>'
                +'<button type="button" class="button small secondary label-list-toggle" data-label-toggle="'+label.id+'">Masquer les '+'\xe9l\xe9ments'+'</button>'
                +(document.body.classList.contains('is-kiosk')||document.documentElement.classList.contains('base-readonly')||window.LCNDA_GUEST?'':'<button type="button" class="button small secondary" data-lio4-label-tile="'+label.id+'" data-lio4-label-name="'+escapeHtml(label.name||'')+'" title="'+escapeHtml(i18n('Une tuile du tableau de bord avec les fiches qui portent cette étiquette'))+'">📊 '+escapeHtml(i18n('Tuile au tableau de bord'))+'</button>')
                +'</div>'
                +'<div class="label-list-body">'+linked+'</div>'
                +'</article>';
        }).join('')+'</div>';
    }
    function occupationsCardsHtml(rows, typeLabel){
        function labelsWidgetHtml(person){
            if(!person.id) return '';
            const labels=person.labels||[];
            const chips=labels.map(l=>{
                const color=/^#[0-9a-f]{6}$/i.test(String(l.color||''))?l.color:'#0066cc';
                return `<span class="label-chip removable" style="--label-bg:${escapeHtml(color)};--label-fg:${escapeHtml(labelTextColor(color))}" data-label-chip="${l.id}" data-person-id="${person.id}"><span>${escapeHtml(l.name||'')}</span><button type="button" class="label-chip-remove" data-remove-label="${l.id}" aria-label="Retirer">&times;</button></span>`;
            }).join('');
            const addBtn=`<button type="button" class="icon-action icon-add labels-add-btn" data-labels-add aria-label="Ajouter une étiquette"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`;
            const inputRow=`<div class="labels-input-row" hidden>${pk({name:'label_pick',kind:'label',allowCreate:true})}</div>`; // 🏷 le menu de choix unique (app.js : bindEntityLabelsFields)
            return `<div class="occ-person-labels labels-field" data-labels-entity-type="person" data-labels-entity-id="${person.id}"><div class="labels-field-chips occ-chips">${chips||empty('Aucune étiquette.',{icon:'🏷️'})}</div><div class="occ-label-add-row">${addBtn}${inputRow}</div></div>`;
        }
        function personCard(p){
            const name=escapeHtml(personName(p));
            const birth=p.birth_date||p.birth_year||'?';
            const death=p.death_date||(p.living_status==='living'?'aujourd\u2019hui':p.death_year||'?');
            const dates=p.census_year?(p.age_text?escapeHtml(p.age_text+' · rec. '+p.census_year):'rec. '+p.census_year):escapeHtml(birth+' \u2014 '+death);
            const openBtn=p.id?`<button type="button" class="label-list-card-open table-link" data-open-person="${p.id}">\u2192 Ouvrir</button>`:'';
            return `<div class="occ-person-card${p.id?'':' is-unlinked'}">
                <div class="occ-person-head">
                    <span class="label-list-icon gender-${escapeHtml(p.gender||'unknown')}">\u2605</span>
                    <div class="occ-person-info">
                        ${p.id?`<button class="table-link occ-person-name" data-open-person="${p.id}">${name}</button>`:`<span class="occ-person-name">${name}</span>`}
                        <small>${dates}</small>
                    </div>
                    ${openBtn}
                </div>
                ${labelsWidgetHtml(p)}
            </div>`;
        }
        function groupHtml(row){
            const people=row.people||[];
            const count=Number(row.person_count||people.length||0);
            // une très grosse base : des milliers de personnes par métier — les OCC_STEP premières, puis « Voir les N suivantes ↓ » (C6)
            const key=`occ${occMoreSeq++}`;
            // Métiers : le serveur n'envoie que les premières (people_total : toutes) ; les suivantes sont demandées au clic (api.php, occ_name)
            const total=Math.max(people.length,Number(row.people_total)||0);
            if(total>OCC_STEP)occMore.set(key,{people:[...people],total,shown:OCC_STEP,personCard,name:typeLabel==='Métier'&&total>people.length?row.name:null});
            const cards=people.length?`<div class="occ-people-grid" data-occ-grid="${key}">`+people.slice(0,OCC_STEP).map(personCard).join('')+'</div>'+(total>OCC_STEP?`<div class="occ-more-wrap" data-occ-more="${key}"></div>`:'')
                :'<p class="empty-line"><span class="empty-line-ico" aria-hidden="true">👤</span><span class="empty-line-text">Aucune personne rattach\u00e9e.</span></p>';
            return `<article class="label-list-row">
                <div class="label-list-head">
                    <span class="label-list-name">${escapeHtml(row.name)}</span>
                    <span class="label-list-count">${plural(count, 'personne')}</span>
                    ${typeLabel==='Employeur'?`<button type="button" class="button small${Number(row.has_record)?'':' secondary'}" data-employer-open="${escapeHtml(row.name)}" title="${Number(row.has_record)?'Ouvrir la fiche de l’employeur':'Créer la fiche de l’employeur (identité, siège, dirigeants, histoire…)'}">🏢 ${Number(row.has_record)?'Fiche':'Créer la fiche'}</button>`:''}
                    <button type="button" class="button small secondary label-list-toggle" data-label-toggle="occ-${escapeHtml(row.id||row.name)}">Masquer les éléments</button>
                </div>
                <div class="label-list-body">${cards}</div>
            </article>`;
        }
        occMore.clear();
        return '<div class="label-list-grid">'+rows.map(groupHtml).join('')+'</div>';
    }
    const OCC_STEP=24,occMore=new Map();let occMoreSeq=0;
    function bindOccMore(){
        $$('[data-occ-more]').forEach(wrap=>{
            const it=occMore.get(wrap.dataset.occMore);if(!it||wrap.firstChild||!window.LCNDA_UI?.moreButton)return;
            const more=window.LCNDA_UI.moreButton({remaining:it.total-it.shown,step:OCC_STEP,feminine:true,onClick:async b=>{
                const grid=$(`[data-occ-grid="${wrap.dataset.occMore}"]`);if(!grid||it.busy)return;
                if(it.name&&it.people.length<Math.min(it.total,it.shown+OCC_STEP)){
                    it.busy=true;
                    try{const r=await api('list',{type:'occupations',occ_name:it.name,offset:it.people.length});(r.people||[]).forEach(p=>it.people.push(p));if(!(r.people||[]).length)it.total=it.people.length;}
                    catch(error){toast(error.message,'error');return;}
                    finally{it.busy=false;}
                }
                grid.insertAdjacentHTML('beforeend',it.people.slice(it.shown,it.shown+OCC_STEP).map(it.personCard).join(''));
                it.shown=Math.min(it.shown+OCC_STEP,it.people.length);b.update(it.total-it.shown);bindTableLinks();bindEntityLabelsFields();
            }});
            wrap.appendChild(more);
        });
    }

    function formatBudgetAmount(row){
        const amount=Number(row.amount||0);
        const currency=String(row.currency||'EUR').toUpperCase();
        try{return amount.toLocaleString('fr-FR',{style:'currency',currency});}
        catch(_){return `${amount.toLocaleString('fr-FR',{minimumFractionDigits:2,maximumFractionDigits:2})} ${currency}`;}
    }
    function renderBudgetSummary(summary={}){
        const target=$('#research-budget-summary');if(!target)return;
        const year=new Date().getFullYear();
        const total=summary.current_year_total||0;
        const renewals=summary.upcoming_renewals||0;
        const totalAll=summary.total||0;
        target.innerHTML=`<div class="reminder-summary-card"><span>${year}</span><strong>${escapeHtml(formatBudgetAmount({amount:total,currency:summary.currency||'EUR'}))}</strong></div><div class="reminder-summary-card"><span>Renouv. 60 j</span><strong>${Number(renewals||0).toLocaleString('fr-FR')}</strong></div><div class="reminder-summary-card"><span>Total</span><strong>${escapeHtml(formatBudgetAmount({amount:totalAll,currency:summary.currency||'EUR'}))}</strong></div>`;
    }
    function courrierIsToRelance(row){
        if(!row||Number(row.fait||0)===1||row.statut==='reponse_recue')return false;
        const date=row.relance_date||'';
        if(!date)return false;
        return date<=new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
    }
    function courrierStateHtml(row){
        const fait=Number(row.fait||0)===1;
        if(fait){
            const label=row.fait_type==='non_utilise'?'Fait — non utilisé':'Fait — utilisé';
            return `<span class="reminder-state is-done">${escapeHtml(label)}</span>`;
        }
        if(courrierIsToRelance(row))return `<span class="reminder-state is-late">Relance nécessaire</span>`;
        return `<span class="reminder-state is-upcoming">${escapeHtml(courrierStatutLabel(row.statut))}</span>`;
    }
    function courrierActionsHtmlCell(row){
        const fait=Number(row.fait||0)===1;
        const editBtn=`<button type="button" class="button small secondary" data-edit-courrier-item="${row.id}">Modifier</button>`;
        const deleteBtn=`<button type="button" class="button small secondary danger" data-delete-courrier-item="${row.id}">Supprimer</button>`;
        const lio2=`<div class="lio2-host is-compact" data-lio2-host="courrier:${Number(row.id)}"></div>`; // 🔗 demande d'archives, lacune, budget, cousin ADN (app-liens-outils2.js)
        if(fait){
            return `${editBtn} <button type="button" class="button small secondary" data-courrier-fait="${row.id}" data-fait="0">Remettre en cours</button> ${deleteBtn}${lio2}`;
        }
        return `${editBtn} <button type="button" class="button small secondary" data-courrier-fait="${row.id}" data-fait="1" data-fait-type="utilise">Fait — utilisé</button> <button type="button" class="button small secondary" data-courrier-fait="${row.id}" data-fait="1" data-fait-type="non_utilise">Fait — non utilisé</button> ${deleteBtn}${lio2}`;
    }
    function renderCourrierSummary(summary={}){
        const target=$('#courrier-summary');if(!target)return;
        target.innerHTML=`<div class="reminder-summary-card"><span>En cours</span><strong>${Number(summary.active||0).toLocaleString('fr-FR')}</strong></div><div class="reminder-summary-card"><span>À relancer</span><strong>${Number(summary.to_relance||0).toLocaleString('fr-FR')}</strong></div><div class="reminder-summary-card"><span>En attente</span><strong>${Number(summary.waiting||0).toLocaleString('fr-FR')}</strong></div><div class="reminder-summary-card"><span>Faits</span><strong>${Number(summary.done||0).toLocaleString('fr-FR')}</strong></div>`;
    }
    function courrierCopyOrderData(form){return {references:(form.elements.copy_order_references?.value||'').trim(),quantity:Math.max(1,Math.min(999,Number(form.elements.copy_order_quantity?.value)||1)),format:form.elements.copy_order_format?.value||'numerique'};}
    function printCourrierCopyOrder(form){
        if(!form)return;const data=courrierCopyOrderData(form);if(!data.references)return window.LCNDA_UI.fail(form.elements.copy_order_references, 'Indique au moins une référence ou un document à reproduire.');
        const destination=(form.elements.destinataire?.value||'').trim()||'Service destinataire à compléter';
        const date=(form.elements.date_envoi?.value||'').trim();
        const notes=(form.elements.notes?.value||'').trim();
        
        const nl=value=>escapeHtml(value).replace(/\n/g,'<br>');
        printHtmlDoc('Bordereau de commande de copies',`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Bordereau de commande de copies</title><style>body{font-family:Arial,sans-serif;color:#111;max-width:720px;margin:34px auto;padding:0 28px;line-height:1.45}header{border-bottom:3px solid #111;padding-bottom:18px;margin-bottom:24px}h1{margin:0;font-size:28px}header p{margin:6px 0 0;font-weight:700}dl{display:grid;grid-template-columns:190px 1fr;border:1px solid #111;margin:0}dt,dd{margin:0;padding:11px;border-bottom:1px solid #bbb}dt{font-weight:800;background:#f1f1f1}dd{border-left:1px solid #bbb}.references{white-space:normal;min-height:110px}.notes{margin-top:25px;border-top:1px solid #111;padding-top:14px}.print{margin:28px 0;padding:10px 16px;font-weight:700;cursor:pointer}@media print{.print{display:none}body{margin:0;padding:0}}</style></head><body><header><h1>Bordereau de commande de copies</h1><p>Formulaire à joindre à votre demande de reproduction.</p></header><dl><dt>Service destinataire</dt><dd>${nl(destination)}</dd><dt>Date de la demande</dt><dd>${nl(date||'À compléter')}</dd><dt>${SENS('Objet', 'subject')}</dt><dd>${nl((form.elements.objet?.value||'Commande de copies').trim())}</dd><dt>Références demandées</dt><dd class="references">${nl(data.references)}</dd><dt>Nombre de copies</dt><dd>${data.quantity}</dd><dt>Support souhaité</dt><dd>${nl(courrierCopyFormatLabel(data.format))}</dd></dl>${notes?`<section class="notes"><strong>Observations</strong><br>${nl(notes)}</section>`:''}</body></html>`);
    }
    function livingContactAttendanceLabel(status){return ({unknown:'À contacter',invited:SENS('Invité', 'invited'),confirmed:'Présence confirmée',declined:'Ne participe pas'})[status]||'À contacter';}
    function livingContactAttendanceClass(status){return status==='confirmed'?'is-done':status==='declined'?'is-late':'is-upcoming';}
    function resetLivingContactPerson(form){form.elements.person_id.value='';form.elements.linked_person_search.value='';$('#living-contact-person-results',form).innerHTML='';$('#living-contact-person-selected',form).textContent='Ce contact peut rester totalement séparé de l’arbre.';}
    function bindLivingContactPersonSearch(){
        const form=$('#living-contact-form');if(!form)return;
        const input=form.elements.linked_person_search,results=$('#living-contact-person-results',form),selected=$('#living-contact-person-selected',form);
        input.addEventListener('input',debounce(async()=>{form.elements.person_id.value='';selected.textContent='Ce contact peut rester totalement séparé de l’arbre.';const q=input.value.trim();if(q.length<2){results.innerHTML='';return;}try{const data=await api('people',{q,limit:12});results.innerHTML=(data.people||[]).map(person=>`<button class="relation-result" type="button" data-living-contact-person="${person.id}"><strong>${escapeHtml(personName(person))}</strong><small>${escapeHtml(years(person)||'Fiche généalogique')}</small></button>`).join('')||'<p>Aucune personne trouvée.</p>';$$('[data-living-contact-person]',results).forEach(button=>button.addEventListener('click',()=>{const person=(data.people||[]).find(item=>Number(item.id)===Number(button.dataset.livingContactPerson));if(!person)return;form.elements.person_id.value=person.id;input.value=personName(person);results.innerHTML='';selected.textContent=i18n('Fiche liée : {name}.',{name:personName(person)});}));}catch(error){results.innerHTML=`<p>${escapeHtml(error.message||'Recherche indisponible.')}</p>`;}},220));
        input.addEventListener('keydown',event=>{if(event.key==='Escape')resetLivingContactPerson(form);});
    }
    function openLivingContactEditForm(row){
        const form=$('#living-contact-form');if(!form)return;
        form.hidden=false;$('#add-living-contact').hidden=true;
        ['id','first_name','last_name','relationship','email','phone_mobile','phone_landline','address','postal_code','city','country','attendance_status','notes'].forEach(key=>{if(form.elements[key])form.elements[key].value=row[key]??'';});
        form.elements.person_id.value=row.person_id||'';form.elements.linked_person_search.value=row.linked_person_name||'';
        $('#living-contact-person-results',form).innerHTML='';$('#living-contact-person-selected',form).textContent=row.person_id?i18n('Fiche liée : {name}.',{name:row.linked_person_name||personName({})}):'Ce contact peut rester totalement séparé de l’arbre.';
        $('#living-contact-submit').textContent='Enregistrer les modifications';form.scrollIntoView({behavior:'smooth',block:'nearest'});
    }
    function bindLivingContactButtons(root=document){
        $$('[data-edit-living-contact]:not([data-bound])',root).forEach(button=>{button.dataset.bound='1';button.addEventListener('click',()=>{const row=(state.currentListRows||[]).find(item=>Number(item.id)===Number(button.dataset.editLivingContact));if(row)openLivingContactEditForm(row);});});
        $$('[data-delete-living-contact]:not([data-bound])',root).forEach(button=>{button.dataset.bound='1';button.addEventListener('click',async()=>{/* H7 : supprimé tout de suite (pas de l’arbre), « ↶ Annuler » le remet */const id=Number(button.dataset.deleteLivingContact);await window.LCNDA_APP.deleteWithUndo({action:'delete_living_contact',body:{id},type:'living_contact',id,message:'Contact supprimé du répertoire',after:()=>{if(state.module==='listes'&&state.listType==='living_contacts')return renderList();}});});});
    }
    function tableSortValue(type,key,row){if(type==='persons'&&key==='name')return (window.LCNDA_APP.personNamePlain||personName)(row).toLowerCase();/* ✍️ le tri ne suit pas l’ordre d’écriture des noms */if(type==='living_contacts'&&key==='living_contact_name')return `${row.last_name||''} ${row.first_name||''}`.toLowerCase();if(type==='living_contacts'&&key==='living_contact_city')return `${row.postal_code||''} ${row.city||''}`.toLowerCase();if(type==='media'&&key==='date_text')return String(mediaChronologyKey(row)).padStart(12,'0');if(type==='labels'&&key==='label')return String(row.name||'').toLowerCase();if(type==='signatures'&&key==='signature_person')return String(row.person_name||'').toLowerCase();if(type==='signatures'&&key==='signature_media')return String(row.title||row.document_title||row.filename||'').toLowerCase();if(type==='research_budget'&&key==='amount')return String(Number(row.amount||0)).padStart(12,'0');if(type==='sosa'&&key==='sosa_number')return String(row.sosa_number||0).padStart(8,'0');if(type==='sosa'&&key==='sosa_person')return String(row.person||'').toLowerCase();if(type==='daboville'&&key==='daboville_number')return String(row.daboville_number||'0').split('.').map(part=>part.padStart(6,'0')).join('.');if(type==='daboville'&&key==='daboville_person')return String(row.person||'').toLowerCase();if(key==='birth_date')return String(row.birth_year||9999).padStart(4,'0');if(key==='marr_date')return String(row.marr_year||9999).padStart(4,'0');if(key==='death_date')return String(row.death_year||9999).padStart(4,'0');return String(row[key]??'').toLowerCase();}
    function tableCell(type,key,row){
        if(key==='name'&&type==='persons')return `<button class="table-link" data-open-person="${row.id}">${escapeHtml(personName(row))}</button>`;
        if(key==='reliability'&&type==='persons'&&window.LCNDA_EXT?.plusFamille?.relCell)return window.LCNDA_EXT.plusFamille.relCell(row);// 🛡 la note de fiabilité (plus-famille.js)
        if(type==='living_contacts'&&key==='living_contact_name')return `<strong>${escapeHtml(row.first_name||row.last_name?personName(row):'Contact sans nom')}</strong>${row.person_id?`<small class="cell-muted"><button class="table-link" data-open-person="${row.person_id}">${escapeHtml(row.linked_person_name||'Fiche généalogique liée')}</button></small>`:''}`;
        if(type==='living_contacts'&&key==='relationship')return escapeHtml(row.relationship||'—');
        if(type==='living_contacts'&&key==='living_contact_details'){const email=row.email?`<a class="table-link" href="mailto:${escapeHtml(row.email)}">${escapeHtml(row.email)}</a>`:'';const mobile=row.phone_mobile||row.phone?`<a class="table-link" href="tel:${escapeHtml(String(row.phone_mobile||row.phone).replace(/\s+/g,''))}">Portable : ${escapeHtml(row.phone_mobile||row.phone)}</a>`:'';const landline=row.phone_landline?`<a class="table-link" href="tel:${escapeHtml(String(row.phone_landline).replace(/\s+/g,''))}">Fixe : ${escapeHtml(row.phone_landline)}</a>`:'';return [email,mobile,landline].filter(Boolean).join('<br>')||'<span class="cell-muted">—</span>';}
        if(type==='living_contacts'&&key==='living_contact_city')return escapeHtml([row.postal_code,row.city,row.country].filter(Boolean).join(' · ')||'—');
        if(type==='living_contacts'&&key==='living_contact_attendance')return `<span class="reminder-state ${livingContactAttendanceClass(row.attendance_status)}">${escapeHtml(livingContactAttendanceLabel(row.attendance_status))}</span>`;
        if(type==='living_contacts'&&key==='living_contact_questionnaires')return window.LCNDA_EXT?.qpContactCell?window.LCNDA_EXT.qpContactCell(row):'—';// 💬 Questions aux proches (heritage-questions.js)
        if(type==='living_contacts'&&key==='living_contact_actions')return `<button type="button" class="button small secondary" data-qp-new-contact="${row.id}" title="Préparer un questionnaire « Te souviens-tu de… » pour ce contact">💬 ${i18n('Questionnaire')}</button> <button type="button" class="button small secondary" data-edit-living-contact="${row.id}">Modifier</button> <button type="button" class="button small secondary danger" data-delete-living-contact="${row.id}">Supprimer</button><div class="lio2-host is-compact" data-lio2-host="contact:${Number(row.id)}"></div>`; // 📇 cousin ADN, cousinades, colis envoyés (app-liens-outils2.js)
        if(type==='labels'&&key==='label')return `${labelChip(row)} <strong>${escapeHtml(row.name)}</strong>`;
        if(type==='labels'&&key==='color')return `<code>${escapeHtml(row.color||'—')}</code>`;
        if(type==='labels'&&key==='entity_types')return escapeHtml(labelEntityTypesText(row.entity_types));
        if(key==='person'&&row.person_id)return `<button class="table-link" data-open-person="${row.person_id}">${escapeHtml(row.person || 'Personne')}</button>`;
        if(type==='reminders'&&key==='reminder_due_at')return escapeHtml(reminderDueText(row));
        if(type==='reminders'&&key==='reminder_mode')return `<span class="reminder-mode-pill">${escapeHtml(reminderModeText(row.reminder_mode))}</span>`;
        if(type==='reminders'&&key==='reminder_category')return row.reminder_category?`<span class="reminder-mode-pill">${escapeHtml(reminderCategoryLabel(row.reminder_category))}</span>`:'<span class="cell-muted">—</span>';
        if(type==='reminders'&&key==='investigation')return row.source_type==='standalone'?'<strong>Rappel libre</strong>':`<button type="button" class="table-link" data-open-investigation="${row.investigation_id}">${escapeHtml(row.investigation_title||'Enquête')}</button>${row.person_id?`<small class="cell-muted"><button type="button" class="table-link" data-open-person="${row.person_id}">${escapeHtml(row.person_name||'Personne')}</button></small>`:''}`;
        if(type==='reminders'&&key==='item')return `<strong>${escapeHtml(row.item_title||'Sans titre')}</strong>${row.url?`<small class="cell-muted">${escapeHtml(row.url)}</small>`:''}${row.source_type==='standalone'?`<small class="cell-muted"><button type="button" class="table-link" data-delete-standalone-reminder="${row.id}">Supprimer</button></small>`:''}`;
        if(type==='reminders'&&key==='reminder_state')return reminderStateHtml(row);
        if(type==='research_budget'&&key==='category')return `<span class="reminder-mode-pill">${escapeHtml(budgetCategoryLabel(row.category))}</span>`;
        if(type==='research_budget'&&key==='title')return `<strong>${escapeHtml(row.title||'Dépense')}</strong>${row.notes?`<small class="cell-muted">${escapeHtml(row.notes)}</small>`:''}`;
        if(type==='research_budget'&&key==='amount')return `<strong>${escapeHtml(formatBudgetAmount(row))}</strong>`;
        if(type==='research_budget'&&key==='renewal_date')return row.renewal_date?`<strong>${escapeHtml(row.renewal_date)}</strong>`:'<span class="cell-muted">—</span>';
        if(type==='research_budget'&&key==='budget_actions')return `${row.from_inv_id?`<button type="button" class="button small secondary" data-lio-open="investigation:${Number(row.from_inv_id)}" title="${escapeHtml(i18n('Venant de l’enquête « {t} »',{t:row.from_inv_title||''}))}">↗ 🔎 ${escapeHtml(String(row.from_inv_title||'').slice(0,40))}</button> `:''}<button type="button" class="button small secondary" data-edit-budget-item="${row.id}">Modifier</button> <button type="button" class="button small secondary danger" data-delete-budget-item="${row.id}">Supprimer</button><div class="lio2-host is-compact" data-lio2-host="budget:${Number(row.id)}"></div>`;
        if(type==='courriers'&&key==='courrier_state')return courrierStateHtml(row);
        if(type==='courriers'&&key==='organisme')return `<span class="reminder-mode-pill">${escapeHtml(courrierOrganismeLabel(row.organisme))}</span>`;
        if(type==='courriers'&&key==='destinataire')return `<strong>${escapeHtml(row.destinataire||'')}</strong>`;
        if(type==='courriers'&&key==='objet')return `${escapeHtml(row.objet||'')}${row.notes?`<small class="cell-muted">${escapeHtml(row.notes)}</small>`:''}`;
        if(type==='courriers'&&key==='date_envoi')return row.date_envoi?escapeHtml(row.date_envoi):'<span class="cell-muted">—</span>';
        if(type==='courriers'&&key==='statut')return `<span class="reminder-mode-pill">${escapeHtml(courrierStatutLabel(row.statut))}</span>`;
        if(type==='courriers'&&key==='relance_date')return row.statut==='reponse_recue'?'<span class="cell-muted">—</span>':(row.relance_date?`<span class="${courrierIsToRelance(row)?'reminder-state is-late':''}">${escapeHtml(row.relance_date)}</span>`:'<span class="cell-muted">—</span>');
        if(type==='courriers'&&key==='courrier_actions')return courrierActionsHtmlCell(row);
        if(type==='sosa'&&key==='sosa_number')return `<strong>${Number(row.sosa_number||0).toLocaleString('fr-FR')}</strong>`;
        if(type==='sosa'&&key==='sosa_person')return row.person_id?`<button class="table-link" data-open-person="${row.person_id}">${escapeHtml(row.person||'Personne')}</button>`:`<span class="cell-muted">${escapeHtml(row.person||'SOSA manquant')}</span>`;
        // implexe : un même ancêtre à plusieurs places (des cousins qui se sont mariés) — ce n'est pas un doublon à fusionner
        if(type==='sosa'&&key==='sosa_status'&&(row.status==='doublon'||row.status==='implexe'))return `<span class="reminder-state is-upcoming sosa-implexe" title="Implexe : cette personne est ton ancêtre par plusieurs lignées, elle a donc plusieurs numéros Sosa. C’est normal (souvent des cousins qui se sont mariés) : ce n’est pas un doublon, il n’y a rien à fusionner.">🔁 implexe</span>`;
        if(type==='sosa'&&key==='sosa_status')return `<span class="reminder-state ${row.status==='renseigné'?'is-done':'is-late'}">${escapeHtml(row.status||'')}</span>`;
        if(type==='daboville'&&key==='daboville_number')return row.alt_number?`<strong>${escapeHtml(String(row.alt_number))}</strong> <small class="cell-muted">${escapeHtml(String(row.daboville_number||''))}</small>`:`<strong>${escapeHtml(String(row.daboville_number||''))}</strong>`;
        if(type==='daboville'&&key==='daboville_person')return row.person_id?`<button class="table-link" data-open-person="${row.person_id}">${escapeHtml(row.person||'Personne')}</button>`:`<span class="cell-muted">${escapeHtml(row.person||'Personne')}</span>`;
        if(type==='daboville'&&key==='daboville_status')return `<span class="reminder-state ${row.status==='renseigné'?'is-done':'is-upcoming'}">${escapeHtml(row.status||'')}</span>`;
        if(type==='archives'&&key==='code')return `<strong>${escapeHtml(row.code||'')}</strong>`;
        if(type==='archives'&&key==='department')return `<strong>${escapeHtml(row.department||'')}</strong><small class="cell-muted">${escapeHtml(row.service||'Archives départementales')}</small>`;
        if(type==='archives'&&key==='archive_search')return row.search_url?`${window.LCNDA_UI.extLink(safeUrl(row.search_url), '', {cls: 'button small secondary archive-search-link', title: 'La recherche'})}`:'<span class="cell-muted">Lien direct à compléter</span>';
        if(type==='archives'&&key==='registration_required')return archiveRegistrationBadge(row.registration_required||'unknown');
        if(type==='archives'&&key==='archive_registered')return `<label class="checkbox-row archive-registered-check"><input type="checkbox" data-archive-registered="${escapeHtml(row.code||'')}" ${archiveIsRegistered(row.code)?'checked':''}> Inscrit</label>`;
        if(type==='archives'&&key==='digitized')return `<span>${escapeHtml(row.digitized||'À compléter')}</span>${row.note?`<small class="cell-muted">${escapeHtml(row.note)}</small>`:''}`;
        if(type==='signatures'&&key==='signature_person')return `<button class="table-link" data-open-person="${row.person_id}">${escapeHtml(row.person_name||'Personne')}</button>`;
        if(type==='signatures'&&key==='signature_media')return `<button type="button" class="table-link media-title-link" data-open-media="${row.media_id}"><strong>${escapeHtml(row.title||row.document_title||row.filename||'Média')}</strong>${row.document_reference?`<small class="cell-muted">${escapeHtml(row.document_reference)}</small>`:''}</button>`;
        if(type==='signatures'&&key==='confidence')return `<span class="tag-conf-badge tag-conf-${escapeHtml(row.confidence||'certain')}">${escapeHtml(confidenceLabel(row.confidence))}</span>`;
        if(key==='living_status')return lifeText(row[key], row.gender);
        if(type==='census'&&key==='status')return censusStatusText(row.status);
        if(type==='census'&&key==='census_people')return escapeHtml(String(row.people||'—').split(',').filter(Boolean).slice(0,8).join(', ')||'—');
        if(key==='thumb'){const mediaId=type==='signatures'?row.media_id:row.id;return `<button type="button" class="media-list-open" data-open-media="${mediaId}" title="Ouvrir ce média">${row.thumbnail?`<img src="media/${encodeURIComponent(row.thumbnail)}" alt="" style="width:72px;height:72px;object-fit:cover;filter:grayscale(1);border:1px solid">`:`<span class="pdf-pill">${mediaTypeShortLabelWithIcon(row)}</span>`}</button>`;}
        if(key==='attachment')return `<button type="button" class="table-link media-title-link" data-open-media="${row.id}"><strong>${escapeHtml(row.attachment_label || row.title || 'Non rattaché')}</strong>${row.title ? `<small class="cell-muted">${escapeHtml(row.title)}</small>`:''}</button>`;
        if(key==='people')return row.people_links?.length ? row.people_links.map(person=>`<button class="table-link media-person-link" data-open-person="${person.id}">${escapeHtml(person.name)}</button>`).join(' ') : ((row.attachment_label||'').includes('Enquête :')||(row.attachment_label||'').includes('Battue :')?'<span class="cell-muted">N/A</span>':'—');
        if(key==='transcription')return row.transcription ? `<span class="cell-preview">${escapeHtml(row.transcription).slice(0,260)}${row.transcription.length>260?'…':''}</span>` : '—';
        if(/^(date_text|birth_date|death_date|marriage_date)$/.test(key))return escapeHtml(displayDate(row[key]??'—')); // 📅 Noms et dates (sans réglage : comme tapée)
        return escapeHtml(row[key]??'—');
    }

    window.LCNDA_PARTS = window.LCNDA_PARTS || {};
    Object.assign(window.LCNDA_PARTS, {renderList, renderListSidebar});
    if (state.module === 'listes' && state.bootstrap) renderSidebar(); // la colonne de gauche attendait ce fichier (sinon le démarrage s'en charge)
})();
