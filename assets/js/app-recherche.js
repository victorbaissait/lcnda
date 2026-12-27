/* LCNDA — 🔎 Recherche (sorti d'app.js, sans changement : app.js garde de petits relais qui l'appellent).
 * Recherche par question, texte, lieu, dates, proximité, transcriptions, INSEE, internet, recherches enregistrées. Les imports INSEE (aussi lancés au démarrage) restent dans app.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ndDate = (t, cal) => (globalThis.LCNDA_NOMS_DATES?.formatDate && t ? globalThis.LCNDA_NOMS_DATES.formatDate(t, {calendar: cal || ''}) : (t ?? '')); // 📅 Noms et dates : sans réglage (en français), la date comme tapée
    const i18n = (text, vars) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(text, vars) : String(text ?? '')); // 🌐 app-i18n.js
    const {$, $$, api, askText, confirmBox, emptyState, plural, bindTableLinks, debounce, empty, escapeHtml, formObject, importUpload, inseeAuto, inseeImportRemote, inseeSize, mediaTypeShortLabel, mediaTypeShortLabelWithIcon, normalizedMediaType, onOutsideClick, openLightbox, persistUiState, personName, placeDisplay, relationYears, renderSidebar, researchProximityFieldsHtml, safeUrl, setupDragOrder, sidebarSignal, state, toast, typeGlyph, webSearchAllSites, webSearchContext, webSearchGroups, webSearchLifeRange, webSearchParams, webSearchSettings, years} = window.LCNDA_APP;
    /** Champ 📍 du menu de choix unique. local : le champ caché n'a pas de name (l'outil remplit ses propres champs). */
    function pkPlace(name,id,title,o={}){
        const value=Number(id)?Number(id):(o.free?`txt:${o.free}`:null); // un numéro : le menu relit le lieu (département…)
        const html=window.LCNDA_PICKER?.pickerField({name,kind:'place',value,allowFree:!!o.allowFree,allowCreate:false})||'';
        return o.local?html.replace(` name="${name}"`,''):html;
    }
    /* ═════ Recherche → « Type de recherche » : l'ordre et les types cachés (K2 : gardés tout de suite, « ↶ Annuler », « ↺ Remettre comme au départ »)
     * Réglé avec « Réordonner » en bas de la colonne Recherche, ou dans Réglages → Apparence (« 🔎 Types de recherche »). */
    const RK_ORDER='genealogie-research-kind-order',RK_HIDDEN='genealogie-research-kind-hidden';
    const RESEARCH_KINDS=[['tout','🔎 Tout chercher'],['je_veux','🧭 Je veux faire…'],['question','Poser une question'],['gaps','🔍 Que manque-t-il ?'],['deja','🔎 Déjà dans l’app ?'],['ou_chercher','🌍 Où chercher ?'],['murs','🧩 Murs de brique'],['text','Texte, personne ou lieu'],['place_name','Nom de lieu avec joker'],['dates','Période ou date précise'],['proximity','Proximité géographique et temporelle'],['autour_lieu','🗺 Tout autour d’un lieu'],['transcriptions','Plein texte dans les transcriptions'],['archive_digest','Dépouillement d’archive'],['journal','🗓 Journal des recherches'],['insee','Décès (fichier INSEE)'],['web','Chercher sur internet'],['socface','🧾 Recensements SocFace (FranceArchives)'],['saved','Recherche multicritère / recherches enregistrées'],
        ['kinship','🧬 Lien de parenté'],['compare','📊 Comparer deux recherches'],['sources','🧾 Sources et citations'],['replace','🔁 Chercher et remplacer'],['famille_prenoms','👪 Une famille par ses prénoms']]; // 🧬 📊 🧾 🔁 app-recherche-outils.js ; 👪 heritage-idees36-a2.js
    const PLUS_KINDS=['kinship','compare','sources','replace','famille_prenoms']; // 👪 famille_prenoms : heritage-idees36-a2.js
    const rkAll=()=>RESEARCH_KINDS.filter(([k])=>(k!=='tout'||window.LCNDA_EXT?.toutChercher)&&(k!=='je_veux'||window.LCNDA_EXT?.jeVeux?.inResearch?.())&&(k!=='journal'||window.LCNDA_EXT?.researchJournal)&&(!['ou_chercher','murs'].includes(k)||window.LCNDA_EXT?.ouChercher)&&(!PLUS_KINDS.includes(k)||window.LCNDA_EXT?.researchPlus?.[k])&&(k!=='autour_lieu'||window.LCNDA_EXT?.autourLieu)&&(k!=='deja'||window.LCNDA_EXT?.dejaApp)); // 🌍 🧩 heritage-ou-chercher.js
    const rkRead=k=>{try{const v=JSON.parse(localStorage.getItem(k)||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'):[];}catch(_){return[];}};
    /** [{key, label, hidden}] dans l'ordre choisi ; un type ajouté plus tard se range après son voisin de départ */
    function researchKindRows(){
        const all=rkAll(),keys=all.map(r=>r[0]),order=rkRead(RK_ORDER).filter((k,i,a)=>keys.includes(k)&&a.indexOf(k)===i);
        keys.forEach((k,i)=>{if(order.includes(k))return;const prev=keys.slice(0,i).reverse().find(x=>order.includes(x));if(prev)order.splice(order.indexOf(prev)+1,0,k);else order.unshift(k);});
        const hidden=rkRead(RK_HIDDEN);return order.map(k=>({key:k,label:all.find(r=>r[0]===k)[1],hidden:hidden.includes(k)}));
    }
    function saveResearchKindRows(rows){
        const def=rkAll().map(r=>r[0]),order=rows.map(r=>r.key),hidden=rows.filter(r=>r.hidden).map(r=>r.key);
        try{if(order.join()===def.join())localStorage.removeItem(RK_ORDER);else localStorage.setItem(RK_ORDER,JSON.stringify(order));if(hidden.length)localStorage.setItem(RK_HIDDEN,JSON.stringify(hidden));else localStorage.removeItem(RK_HIDDEN);}catch(_){}
    }
    /** Le menu « Type de recherche » : rangé, sans les types cachés — sauf celui en cours (ouvert par un autre outil…), gardé avec « (caché) » */
    function applyResearchKindOrder(select){
        if(!select)return;const cur=state.researchKind;
        researchKindRows().forEach(r=>{const o=[...select.options].find(x=>x.value===r.key);if(!o)return;if(r.hidden&&r.key!==cur){o.remove();return;}if(r.hidden&&!o.dataset.hiddenMark){o.dataset.hiddenMark='1';o.textContent+=' '+i18n('(caché)');}select.append(o);});
        if([...select.options].some(o=>o.value===cur))select.value=cur;
    }
    /** La liste à ranger (la même dans la fenêtre « Réordonner » et dans Réglages → Apparence) */
    function researchKindListHtml(rows){return rows.map((r,i)=>`<li class="dashboard-reorder-row${r.hidden?' is-hidden-row':''}" draggable="true" data-index="${i}" data-rk="${escapeHtml(r.key)}"><span class="order-grip" aria-hidden="true">⠿</span><span class="order-number">${String(i+1).padStart(2,'0')}</span><b style="flex:1">${escapeHtml(r.label)}</b><span class="order-actions"><button type="button" class="button small secondary reorder-eye" data-eye aria-pressed="${r.hidden?'false':'true'}" aria-label="${i18n(r.hidden?'Montrer « {name} »':'Cacher « {name} »',{name:escapeHtml(i18n(r.label))})}" title="${r.hidden?'Caché : clique pour le montrer':'Affiché : clique pour le cacher'}">${r.hidden?'🙈 Caché':'👁 Affiché'}</button><button type="button" class="button small secondary" data-move="-1" aria-label="${i18n('Monter « {name} »',{name:escapeHtml(i18n(r.label))})}" ${i?'':'disabled'}>↑</button><button type="button" class="button small secondary" data-move="1" aria-label="${i18n('Descendre « {name} »',{name:escapeHtml(i18n(r.label))})}" ${i<rows.length-1?'':'disabled'}>↓</button></span></li>`).join('');}
    /** Branche la liste : chaque geste est gardé tout de suite (onSaved après) ; il reste toujours au moins un type affiché */
    function bindResearchKindList(list,onSaved,onBefore){
        let rows=researchKindRows(),dragFrom=-1;
        const draw=()=>{list.innerHTML=researchKindListHtml(rows);};
        const commit=focusSel=>{if(rows.every(r=>r.hidden)){rows=researchKindRows();draw();toast('Garde au moins un type de recherche affiché.','error');return;}onBefore?.();saveResearchKindRows(rows);draw();if(focusSel)list.querySelector(focusSel)?.focus();onSaved?.();};
        draw();
        list.addEventListener('click',e=>{const row=e.target.closest('[data-index]');if(!row)return;const i=Number(row.dataset.index);if(e.target.closest('[data-eye]')){rows[i].hidden=!rows[i].hidden;return commit(`[data-index="${i}"] [data-eye]`);}const mv=e.target.closest('[data-move]');if(mv){const j=i+Number(mv.dataset.move);if(j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];commit(`[data-index="${j}"] [data-move="${mv.dataset.move}"]`);}});
        list.addEventListener('dragstart',e=>{if(e.target.closest?.('button'))return;const row=e.target.closest?.('[data-index]');if(!row)return;dragFrom=Number(row.dataset.index);row.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain','m');}catch(_){}});
        list.addEventListener('dragover',e=>{if(dragFrom<0)return;e.preventDefault();$$('.is-drop-target',list).forEach(r=>r.classList.remove('is-drop-target'));e.target.closest('[data-index]')?.classList.add('is-drop-target');});
        list.addEventListener('drop',e=>{e.preventDefault();const row=e.target.closest('[data-index]');if(!row||dragFrom<0)return;const to=Number(row.dataset.index);const [moved]=rows.splice(dragFrom,1);rows.splice(to,0,moved);dragFrom=-1;commit();});
        list.addEventListener('dragend',()=>{dragFrom=-1;$$('.is-dragging,.is-drop-target',list).forEach(r=>r.classList.remove('is-dragging','is-drop-target'));});
        return {reset:()=>{rows=rkAll().map(([key,label])=>({key,label,hidden:false}));commit();},reload:()=>{rows=researchKindRows();draw();}};
    }
    const rkSnap=()=>[RK_ORDER,RK_HIDDEN].map(k=>{try{return localStorage.getItem(k);}catch(_){return null;}});
    const rkWrite=v=>[RK_ORDER,RK_HIDDEN].forEach((k,i)=>{try{if(v[i]==null)localStorage.removeItem(k);else localStorage.setItem(k,v[i]);}catch(_){}});
    const rkRefresh=()=>{if(state.module==='recherche')renderSidebar();};
    /** Recherche → « Réordonner » (en bas de la colonne) : rien à enregistrer, chaque geste est gardé ; « ↶ Annuler » dans le message (H7) */
    function openResearchKindDialog(){
        const dialog=document.createElement('dialog');dialog.className='modal dashboard-reorder-dialog research-kind-dialog';
        dialog.innerHTML=`<div class="modal-head"><div><span class="eyebrow">${i18n('RECHERCHE')}</span><h2>Réordonner les types de recherche</h2><p>Glisse une ligne, ou utilise ses flèches ; clique sur l’œil pour cacher ou montrer un type. C’est gardé tout de suite.</p></div><button class="icon-button" type="button" data-close aria-label="Fermer">×</button></div>
            <div class="dash-reorder-tools"><button type="button" class="button small secondary" data-rk-reset>↺ Remettre comme au départ</button></div>
            <ol class="dashboard-reorder-list" data-rk-list data-dnd-off></ol><div class="modal-actions"><span class="spacer"></span><button class="button" type="button" data-close>Fermer</button></div>`;
        document.body.append(dialog);
        let before=null,timer=0;
        const announce=reset=>{clearTimeout(timer);rkRefresh();timer=setTimeout(()=>{const b=before,a=rkSnap();before=null;if(String(b)===String(a))return;const again=()=>{ctl.reload();rkRefresh();};(window.LCNDA_APP.undoToast||(m=>toast(m)))(reset?'Types de recherche remis comme au départ':'Réglage changé : « Types de recherche »',{undo:()=>{rkWrite(b);again();},redo:()=>{rkWrite(a);again();}});},reset?0:700);};
        const mark=()=>{if(before===null)before=rkSnap();}; // l'état d'avant le premier geste d'une série
        const ctl=bindResearchKindList($('[data-rk-list]',dialog),()=>announce(false),mark);
        $('[data-rk-reset]',dialog).addEventListener('click',()=>{mark();ctl.reset();announce(true);});
        const close=()=>{dialog.close();dialog.remove();};
        $$('[data-close]',dialog).forEach(b=>b.addEventListener('click',close));
        dialog.addEventListener('cancel',e=>{if(e.target!==dialog)return;e.preventDefault();close();});
        dialog.showModal();
    }
    /* Réglages → Apparence : « 🔎 Types de recherche », à côté de l'ordre des listes (K2 voit chaque geste : « ✓ Enregistré », « ↶ Annuler ») */
    const EXT=window.LCNDA_EXT=window.LCNDA_EXT||{};
    EXT.afterDesign=EXT.afterDesign||[];
    EXT.afterDesign.push(()=>{
        const grid=document.querySelector('#workspace .design-order-grid-four');if(!grid||grid.querySelector('#research-kinds-config'))return;
        grid.insertAdjacentHTML('beforeend',`<section class="maintenance-panel order-editor compact" id="research-kinds-config"><h3>🔎 Types de recherche</h3><p style="font-size:.8rem;color:var(--muted);margin:.25rem 0 .75rem">L’ordre du menu « Type de recherche » (Recherche) ; l’œil cache ou montre un type.</p><ol class="dashboard-reorder-list" data-rk-list data-dnd-off></ol><div class="page-actions action-zone"><button class="button small secondary" type="button" data-rk-reset>↺ Remettre comme au départ</button></div></section>`);
        const box=grid.querySelector('#research-kinds-config'),ctl=bindResearchKindList(box.querySelector('[data-rk-list]'));
        box.querySelector('[data-rk-reset]').addEventListener('click',()=>ctl.reset());
    });
    window.LCNDA_EXT.researchKinds={rows:researchKindRows,save:saveResearchKindRows,openDialog:openResearchKindDialog,keys:[RK_ORDER,RK_HIDDEN]};

    function renderResearchSidebar(content,footer){
        const usedTypes=state.bootstrap.eventTypes.filter(type=>Number(type.usage_count)>0).sort((a,b)=>a.label.localeCompare(b.label,'fr',{sensitivity:'base'}));
        const options=usedTypes.map(type=>`<option value="${type.id}" ${Number(type.id)===Number(state.dateSearch.eventTypeId)?'selected':''}>${escapeHtml(type.label)} (${Number(type.usage_count).toLocaleString('fr-FR')})</option>`).join('');
        const dateWindowMode=state.dateSearch.dateWindowMode||'exact';
        content.innerHTML=`<form id="research-form" class="sidebar-form"><div class="side-menu rk-menu" data-rk-menu role="group" aria-label="${escapeHtml(i18n('Type de recherche'))}"></div><div data-rp-history-host></div><label class="rk-select-label" hidden>Type de recherche<select name="search_kind"><option value="question" ${state.researchKind==='question'?'selected':''}>Poser une question</option><option value="gaps" ${state.researchKind==='gaps'?'selected':''}>🔍 Que manque-t-il ? (actes à chercher, où et dans quelle série)</option><option value="text" ${state.researchKind==='text'?'selected':''}>Texte, personne ou lieu</option><option value="place_name" ${state.researchKind==='place_name'?'selected':''}>Nom de lieu avec joker</option><option value="dates" ${state.researchKind==='dates'?'selected':''}>Période ou date précise</option><option value="proximity" ${state.researchKind==='proximity'?'selected':''}>Proximité géographique et temporelle</option><option value="transcriptions" ${state.researchKind==='transcriptions'?'selected':''}>Plein texte dans les transcriptions</option><option value="insee" ${state.researchKind==='insee'?'selected':''}>Décès (fichier INSEE)</option><option value="web" ${state.researchKind==='web'?'selected':''}>Chercher sur internet</option><option value="socface" ${state.researchKind==='socface'?'selected':''}>🧾 Recensements SocFace (FranceArchives)</option><option value="saved" ${state.researchKind==='saved'?'selected':''}>Recherche multicritère / recherches enregistrées</option></select></label>${researchProximityFieldsHtml()}<div id="research-text-fields"><label>Rechercher<input name="text_q" value="${escapeHtml(state.research.q)}" placeholder="Nom, ville, année…" autocomplete="off"></label><label>Dans<select name="category"><option value="all">Tout</option><option value="name" ${state.research.category==='name'?'selected':''}>Noms et personnes</option><option value="place" ${state.research.category==='place'?'selected':''}>Villes, lieux et pays</option><option value="year" ${state.research.category==='year'?'selected':''}>Années</option><option value="occupation" ${state.research.category==='occupation'?'selected':''}>Métier / activité</option><option value="employer" ${state.research.category==='employer'?'selected':''}>Employeur</option></select></label></div><div id="research-place-name-fields"><label>Nom du lieu<input name="place_name_q" value="${escapeHtml(state.placeNameSearch?.q||'')}" placeholder="Ex : *aris, Sa* Denis, **mont" autocomplete="off"></label><label>Pays<input name="place_name_country" value="${escapeHtml(state.placeNameSearch?.country||'')}" placeholder="France, Belgique…" list="place-name-country-options" autocomplete="off"><datalist id="place-name-country-options"></datalist></label><label>Division / subdivision<input name="place_name_division" value="${escapeHtml(state.placeNameSearch?.division||'')}" placeholder="Seine-Saint-Denis, Réunion, Québec…" list="place-name-division-options" autocomplete="off"><datalist id="place-name-division-options"></datalist></label></div><div id="research-transcription-fields"><label>Texte à chercher<input name="transcription_q" value="${escapeHtml(state.transcriptionSearch.q||'')}" placeholder="Mot ou expression dans OCR, HTR ou saisie manuelle…" autocomplete="off"></label></div><div id="research-insee-fields"><label>Prénom<input name="insee_prenom" value="${escapeHtml(state.inseeSearch?.prenom||'')}" placeholder="Prénom" autocomplete="off"></label><label>${SENS('Nom', 'surname')}<input name="insee_nom" value="${escapeHtml(state.inseeSearch?.nom||'')}" placeholder="${SENS('Nom', 'surname')}" autocomplete="off"></label><label>${i18n('Sexe')}<select name="insee_sexe"><option value="">Indifférent</option><option value="M" ${state.inseeSearch?.sexe==='M'?'selected':''}>${i18n('Homme')}</option><option value="F" ${state.inseeSearch?.sexe==='F'?'selected':''}>Femme</option></select></label><label>Date de naissance<input name="insee_date_naissance" value="${escapeHtml(state.inseeSearch?.dateNaissance||'')}" placeholder="JJ/MM/AAAA ou AAAA"></label><div class="year-range-fields"><label>Naissance entre<input name="insee_birth_year_from" type="number" min="1700" max="2200" value="${escapeHtml(state.inseeSearch?.birthYearFrom||'')}" placeholder="1900"></label><label>et<input name="insee_birth_year_to" type="number" min="1700" max="2200" value="${escapeHtml(state.inseeSearch?.birthYearTo||'')}" placeholder="1950"></label></div><label>Commune de naissance<input name="insee_commune_naissance" value="${escapeHtml(state.inseeSearch?.communeNaissance||'')}" placeholder="Ville de naissance" autocomplete="off"></label><label>Date de décès<input name="insee_date_deces" value="${escapeHtml(state.inseeSearch?.dateDeces||'')}" placeholder="JJ/MM/AAAA ou AAAA"></label><div class="year-range-fields"><label>Décès entre<input name="insee_death_year_from" type="number" min="1700" max="2200" value="${escapeHtml(state.inseeSearch?.deathYearFrom||'')}" placeholder="2000"></label><label>et<input name="insee_death_year_to" type="number" min="1700" max="2200" value="${escapeHtml(state.inseeSearch?.deathYearTo||'')}" placeholder="2024"></label></div><label>Commune de décès<input name="insee_commune_deces" value="${escapeHtml(state.inseeSearch?.communeDeces||'')}" placeholder="Ville de décès" autocomplete="off"></label><label>Département (naissance ou décès)<input name="insee_departement" value="${escapeHtml(state.inseeSearch?.departement||'')}" placeholder="Ex : 75, 2A, 971…" autocomplete="off"></label><label>Région (naissance ou décès)<input name="insee_region" value="${escapeHtml(state.inseeSearch?.region||'')}" placeholder="Ex : Bretagne, Occitanie…" autocomplete="off"></label></div><div id="research-date-fields"><label>${SENS('Précision', 'precision')}<select name="date_mode"><option value="range">Période par années</option><option value="exact" ${state.dateSearch.mode==='exact'?'selected':''}>Date(s) précise(s)</option><option value="between" ${state.dateSearch.mode==='between'?'selected':''}>Entre deux dates précises</option></select></label><div class="year-range-fields" id="research-year-range"><label>${i18n('De')}<input name="year_from" type="number" min="1" max="9999" value="${escapeHtml(state.dateSearch.yearFrom)}" placeholder="1300"></label><label>À<input name="year_to" type="number" min="1" max="9999" value="${escapeHtml(state.dateSearch.yearTo)}" placeholder="1650"></label></div><div id="research-exact-date-fields"><div class="year-range-fields"><label><span id="research-exact-date-label">Date(s) précise(s)</span><input name="exact_dates" value="${escapeHtml(state.dateSearch.values)}" placeholder="08/03/1922, 07/05/1925"></label><label id="research-exact-date-to">Au<input name="exact_date_to" value="${escapeHtml(state.dateSearch.valueTo||'')}" placeholder="31/12/1925"></label></div><label id="research-date-window">Élargir<select name="date_window_mode"><option value="exact">Non, date exacte</option><option value="before" ${dateWindowMode==='before'?'selected':''}>Avant</option><option value="after" ${dateWindowMode==='after'?'selected':''}>Après</option><option value="both" ${dateWindowMode==='both'?'selected':''}>Avant et après</option></select></label><label id="research-date-window-days">Nombre de jours<input name="date_window_days" type="number" min="0" max="365" step="1" value="${escapeHtml(state.dateSearch.dateWindowDays||'')}" placeholder="30"></label></div><label>Événements<select name="event_type_id"><option value="0">Tous les événements</option>${options}</select></label><label>Métier<select name="occupation_id"><option value="">Tous les métiers</option>${(state.bootstrap.occupations||[]).map(occ=>`<option value="${escapeHtml(occ.name)}" ${state.dateSearch.occupationId===occ.name?'selected':''} >${escapeHtml(occ.name)} (${Number(occ.person_count).toLocaleString('fr-FR')})</option>`).join('')}</select></label><div class="research-place-picker" id="research-place-picker"><span class="research-place-label">Ville</span><div class="research-place-input-wrap" id="research-place-input">${pkPlace('date_place_id',state.dateSearch.placeId,state.dateSearch.placeName)}</div></div><label>Mot facultatif<input name="date_q" value="${state.researchKind==='dates'?escapeHtml(state.research.q):''}" placeholder="Personne, type…"></label></div><button class="button" type="submit">Afficher les correspondances</button><div class="segmented result-display"><button type="button" data-research-display="list" class="${state.researchDisplay==='list'?'is-active':''}">${i18n('Liste')}</button><button type="button" data-research-display="cards" class="${state.researchDisplay==='cards'?'is-active':''}">${i18n('Fiches')}</button></div></form>`;
        footer.innerHTML='<div class="dashboard-footer-actions"><button class="button small secondary" type="button" id="research-reorder" title="L’ordre des types de recherche, et ceux qui s’affichent">Réordonner</button></div><small class="muted">Un clic sur une ville d’un graphique ouvre aussi cet écran.</small>';
        $('#research-reorder')?.addEventListener('click',openResearchKindDialog);
        const searchKindSelect=$('#research-form').elements.search_kind;
        if(searchKindSelect&&!searchKindSelect.querySelector('option[value="archive_digest"]')){
            const option=document.createElement('option');
            option.value='archive_digest';
            option.textContent='Dépouillement d’archive';
            option.selected=state.researchKind==='archive_digest';
            searchKindSelect.insertBefore(option,searchKindSelect.querySelector('option[value="insee"]'));
        }
        if(searchKindSelect&&window.LCNDA_EXT?.researchJournal&&!searchKindSelect.querySelector('option[value="journal"]')){ // 🗓 heritage-journal.js
            const option=document.createElement('option');option.value='journal';option.textContent='🗓 Journal des recherches';option.selected=state.researchKind==='journal';
            searchKindSelect.querySelector('option[value="archive_digest"]')?.after(option);
        }
        if(searchKindSelect&&window.LCNDA_EXT?.ouChercher&&!searchKindSelect.querySelector('option[value="ou_chercher"]')){ // 🌍 Où chercher ? · 🧩 Murs de brique (heritage-ou-chercher.js)
            const at=searchKindSelect.querySelector('option[value="gaps"]');
            [['murs','🧱 Je bloque ici (murs de brique)'],['ou_chercher','🌍 Où chercher ? (les sites à consulter pour une personne)']].forEach(([v,l])=>{const option=document.createElement('option');option.value=v;option.textContent=l;option.selected=state.researchKind===v;if(at)at.after(option);else searchKindSelect.append(option);});
        }
        if(searchKindSelect&&window.LCNDA_EXT?.jeVeux?.inResearch?.()&&!searchKindSelect.querySelector('option[value="je_veux"]')){ // 🧭 Je veux faire… (app-je-veux.js) : le premier de la colonne
            const option=document.createElement('option');option.value='je_veux';option.textContent=i18n('🧭 Je veux faire…');option.selected=state.researchKind==='je_veux';searchKindSelect.prepend(option);
        }
        if(searchKindSelect&&window.LCNDA_EXT?.toutChercher&&!searchKindSelect.querySelector('option[value="tout"]')){ // 🔎 Tout chercher (app-tout-chercher.js) : le tout premier de la colonne
            const option=document.createElement('option');option.value='tout';option.textContent=i18n('🔎 Tout chercher');option.selected=state.researchKind==='tout';searchKindSelect.prepend(option);
        }
        if(searchKindSelect&&window.LCNDA_EXT?.researchPlus)(window.LCNDA_EXT.researchPlusKinds||[]).forEach(([v,l])=>{ // 🧬 📊 🧾 🔁 app-recherche-outils.js
            if(searchKindSelect.querySelector(`option[value="${v}"]`))return;const option=document.createElement('option');option.value=v;option.textContent=i18n(l);option.selected=state.researchKind===v;searchKindSelect.append(option);});
        if(searchKindSelect&&window.LCNDA_EXT?.autourLieu&&!searchKindSelect.querySelector('option[value="autour_lieu"]')){ // 🗺 Tout autour d'un lieu (app-autour-lieu.js) : à côté de « Proximité », qui ne change pas
            const option=document.createElement('option');option.value='autour_lieu';option.textContent=i18n('🗺 Tout autour d’un lieu');option.selected=state.researchKind==='autour_lieu';const at=searchKindSelect.querySelector('option[value="proximity"]');if(at)at.after(option);else searchKindSelect.append(option);
        }
        if(searchKindSelect&&window.LCNDA_EXT?.dejaApp&&!searchKindSelect.querySelector('option[value="deja"]')){ // 🔎 Déjà dans l'app ? (heritage-deja-dans-app.js) : près du haut, après « Que manque-t-il ? »
            const option=document.createElement('option');option.value='deja';option.textContent=i18n('🔎 Déjà dans l’app ?');option.selected=state.researchKind==='deja';const at=searchKindSelect.querySelector('option[value="gaps"]')||searchKindSelect.querySelector('option[value="question"]');if(at)at.after(option);else searchKindSelect.prepend(option);
        }
        applyResearchKindOrder(searchKindSelect);
        drawResearchKindMenu(content,searchKindSelect);
        window.LCNDA_EXT?.researchHistory?.mount($('[data-rp-history-host]',content)); // 🕘 les 20 dernières recherches
        const ads=state.archiveDigestSearch||{};
        const archiveRadius=Number(ads.radiusKm)||0;
        const archiveRadiusLabel=archiveRadius>0?`Rayon : ${archiveRadius} km`:'Commune exacte uniquement';
        $('#research-insee-fields')?.insertAdjacentHTML('beforebegin',`<div id="research-archive-digest-fields"><label>${i18n('Recherche')}<input name="archive_digest_q" value="${escapeHtml(ads.q||'')}" placeholder="Cote, nom, archive, annotation…" autocomplete="off"></label><div class="research-place-picker archive-digest-place-picker" id="archive-digest-place-picker"><span class="research-place-label">Ville ou commune</span><div class="research-place-input-wrap" id="archive-digest-place-input">${pkPlace('archive_digest_place_pick',ads.placeId,ads.placeName||ads.city,{allowFree:true,local:true,free:ads.city})}<input type="hidden" name="archive_digest_city" value="${escapeHtml(ads.city||ads.placeName||'')}"><input type="hidden" name="archive_digest_place_id" value="${escapeHtml(String(ads.placeId||0))}"></div><div class="proximity-radius-field archive-digest-radius-field"><span class="research-place-label">Zone autour de la commune</span><input id="archive-digest-radius" name="archive_digest_radius_km" type="range" min="0" max="50" step="1" value="${archiveRadius}"><output id="archive-digest-radius-value" class="proximity-radius-value">${escapeHtml(archiveRadiusLabel)}</output></div></div><label>${i18n('Département')}<input name="archive_digest_dept" value="${escapeHtml(ads.dept||'')}" placeholder="19, Corrèze…" autocomplete="off"></label><label>Région<input name="archive_digest_region" value="${escapeHtml(ads.region||'')}" placeholder="Centre-Val de Loire…" autocomplete="off"></label><label>Type d’acte<select name="archive_digest_record_type"><option value="">Tous</option><option value="table_decennale">Table décennale</option><option value="mariage">Mariage</option><option value="naissance">Naissance</option><option value="deces">Décès</option><option value="bapteme">Baptême</option><option value="succession">Succession</option><option value="recensement">Recensement</option><option value="prison">Prison</option><option value="fiche_militaire">Fiche militaire</option><option value="liste_prisonnier">Liste prisonnier</option><option value="autre">Autre</option></select></label><label>État<select name="archive_digest_status"><option value="">Tous</option><option value="todo">À faire</option><option value="done">Terminé</option><option value="review">À revoir</option><option value="doubt">Doute</option><option value="priority">Priorité</option><option value="later">En pause</option></select></label></div>`);
        if($('#research-form').elements.archive_digest_record_type)$('#research-form').elements.archive_digest_record_type.value=state.archiveDigestSearch?.recordType||'';
        if($('#research-form').elements.archive_digest_status)$('#research-form').elements.archive_digest_status.value=state.archiveDigestSearch?.status||'';
        const archiveDigestAddButton=document.createElement('button');
        archiveDigestAddButton.type='button';
        archiveDigestAddButton.className='button secondary';
        archiveDigestAddButton.id='archive-digest-add';
        archiveDigestAddButton.textContent='＋ Ajouter un dépouillement';
        $('#research-form button[type="submit"]')?.insertAdjacentElement('afterend',archiveDigestAddButton);
        const updateFields=()=>{const form=$('#research-form'),kind=form.elements.search_kind.value;const dates=kind==='dates';const proximity=kind==='proximity';const transcriptions=kind==='transcriptions';const placeName=kind==='place_name';const insee=kind==='insee';const archiveDigest=kind==='archive_digest';const web=kind==='web'||kind==='tout'||kind==='je_veux'||kind==='question'||kind==='gaps'||kind==='journal'||kind==='socface'||kind==='ou_chercher'||kind==='murs'||kind==='autour_lieu'||kind==='deja'||PLUS_KINDS.includes(kind);$('#research-text-fields').hidden=dates||proximity||transcriptions||placeName||insee||archiveDigest||web;$('#research-archive-digest-fields').hidden=!archiveDigest;$('#research-place-name-fields').hidden=!placeName;$('#research-transcription-fields').hidden=!transcriptions;$('#research-insee-fields').hidden=!insee;$('#research-date-fields').hidden=!dates;$('#research-proximity-fields').hidden=!proximity;archiveDigestAddButton.hidden=!archiveDigest||document.body.classList.contains('is-kiosk');const submitButton=$('#research-form button[type="submit"]');if(submitButton)submitButton.hidden=PLUS_KINDS.includes(kind)||kind==='je_veux'||kind==='autour_lieu'||kind==='deja';if(dates){const dm=form.elements.date_mode.value,exact=dm==='exact',between=dm==='between';$('#research-year-range').hidden=exact||between;$('#research-exact-date-fields').hidden=!(exact||between);$('#research-exact-date-label').textContent=between?'Du':'Date(s) précise(s)';form.elements.exact_dates.placeholder=between?'08/03/1922':'08/03/1922, 07/05/1925';$('#research-exact-date-to').hidden=!between;$('#research-date-window').hidden=!exact;$('#research-date-window-days').hidden=!exact||form.elements.date_window_mode.value==='exact';}if(proximity){const mode=form.elements.proximity_date_mode?.value||'range',exact=mode==='exact',between=mode==='between';$('#proximity-year-range').hidden=exact||between;$('#proximity-exact-date-fields').hidden=!(exact||between);$('#proximity-exact-date-label').textContent=between?'Du':'Date précise';$('#proximity-exact-date-to').hidden=!between;$('#proximity-date-window').hidden=!exact;$('#proximity-date-window-days').hidden=!exact||form.elements.proximity_date_window_mode.value==='exact';}};updateFields();setupResearchPlacePicker();setupProximityPlacePicker();setupArchiveDigestPlacePicker();setupPlaceNameFacets();
        $('#proximity-radius')?.addEventListener('input',event=>{const km=Number(event.target.value)||0;$('#proximity-radius-value').textContent=km>0?i18n('± {km} km autour de la commune',{km}):'Commune exacte uniquement';});
        $('#archive-digest-radius')?.addEventListener('input',event=>{const km=Number(event.target.value)||0;$('#archive-digest-radius-value').textContent=km>0?`Rayon : ${km} km`:'Commune exacte uniquement';});
        $('#research-form').elements.search_kind.addEventListener('change',event=>{updateFields();if(event.currentTarget.value==='insee'&&state.researchKind!=='insee'){state.researchKind='insee';persistUiState();renderResearch();}if(event.currentTarget.value==='web'&&state.researchKind!=='web'){state.researchKind='web';persistUiState();renderResearch();}if(event.currentTarget.value==='saved'&&state.researchKind!=='saved'){state.researchKind='saved';persistUiState();renderResearch();}if(event.currentTarget.value==='question'&&state.researchKind!=='question'){state.researchKind='question';persistUiState();renderResearch();}if(event.currentTarget.value==='gaps'&&state.researchKind!=='gaps'){state.researchKind='gaps';persistUiState();renderResearch();}if(event.currentTarget.value==='journal'&&state.researchKind!=='journal'){state.researchKind='journal';persistUiState();renderResearch();}if((event.currentTarget.value==='ou_chercher'||event.currentTarget.value==='murs')&&state.researchKind!==event.currentTarget.value){state.researchKind=event.currentTarget.value;persistUiState();renderResearch();}if(event.currentTarget.value==='socface'&&state.researchKind!=='socface'){state.researchKind='socface';persistUiState();renderResearch();}if(PLUS_KINDS.includes(event.currentTarget.value)&&state.researchKind!==event.currentTarget.value){state.researchKind=event.currentTarget.value;persistUiState();renderResearch();}
            // toutes les autres sortes (texte, période, proximité, nom de lieu, transcriptions, dépouillement…) : la page de droite suit aussi le choix
            // (avant, elle restait sur « Que manque-t-il ? » ou « Où chercher ? » : on croyait la recherche devenue inaccessible) ; le formulaire est montré
            if(state.researchKind!==event.currentTarget.value){state.researchKind=event.currentTarget.value;if(state.researchKind!=='archive_digest')state.archiveDigestAdding=false;persistUiState();renderResearch();}
            requestAnimationFrame(()=>{const f=$('#research-form');const first=[...(f?.querySelectorAll('input:not([type=hidden]),select:not([name=search_kind]),textarea')||[])].find(el=>el.offsetParent&&!el.closest('[data-rk-menu]'));if(first){first.scrollIntoView({block:'nearest',behavior:'smooth'});}});});$('#research-form').elements.date_mode.addEventListener('change',updateFields);$('#research-form').elements.date_window_mode.addEventListener('change',updateFields);$('#research-form').elements.proximity_date_mode.addEventListener('change',updateFields);$('#research-form').elements.proximity_date_window_mode.addEventListener('change',updateFields);
        $$('[data-research-display]',content).forEach(button=>button.addEventListener('click',()=>{state.researchDisplay=button.dataset.researchDisplay;persistUiState();renderSidebar();renderResearch();}));
        archiveDigestAddButton.addEventListener('click',()=>{state.archiveDigestAdding=true;state.archiveDigestEditId=0;renderResearch();});
        $('#research-form').addEventListener('submit',event=>{event.preventDefault();const values=formObject(event.currentTarget);state.researchKind=values.search_kind;if(state.researchKind!=='archive_digest')state.archiveDigestAdding=false;const query=values.search_kind==='dates'?values.date_q:(values.search_kind==='transcriptions'?values.transcription_q:(values.search_kind==='place_name'?values.place_name_q:(values.search_kind==='archive_digest'?values.archive_digest_q:values.text_q)));state.research={q:(query||'').trim(),category:values.category||'all'};state.placeNameSearch={q:(values.place_name_q||'').trim(),country:(values.place_name_country||'').trim(),division:(values.place_name_division||'').trim()};state.archiveDigestSearch={q:(values.archive_digest_q||'').trim(),city:(values.archive_digest_city||'').trim(),placeId:Number(values.archive_digest_place_id)||0,placeName:state.archiveDigestSearch.placeName||'',radiusKm:Number(values.archive_digest_radius_km)||0,dept:(values.archive_digest_dept||'').trim(),region:(values.archive_digest_region||'').trim(),recordType:values.archive_digest_record_type||'',status:values.archive_digest_status||''};state.transcriptionSearch={q:(values.transcription_q||'').trim(),scope:'all'};state.dateSearch={mode:values.date_mode,yearFrom:values.year_from,yearTo:values.year_to,values:(values.exact_dates||'').trim(),valueTo:(values.exact_date_to||'').trim(),dateWindowMode:values.date_window_mode||'exact',dateWindowDays:values.date_window_days||'',eventTypeId:Number(values.event_type_id)||0,occupationId:values.occupation_id||'',sortDir:state.dateSearch.sortDir||'asc',placeId:Number(values.date_place_id)||0,placeName:state.dateSearch.placeName||''};state.proximitySearch={placeId:Number(values.proximity_place_id)||0,placeName:state.proximitySearch.placeName||'',dateMode:values.proximity_date_mode||'range',yearFrom:values.proximity_year_from,yearTo:values.proximity_year_to,exactDate:(values.proximity_exact_date||'').trim(),exactDateTo:(values.proximity_exact_date_to||'').trim(),dateWindowMode:values.proximity_date_window_mode||'exact',dateWindowDays:values.proximity_date_window_days||'',radiusKm:Number(values.proximity_radius_km)||0};state.inseeSearch={nom:(values.insee_nom||'').trim(),prenom:(values.insee_prenom||'').trim(),sexe:values.insee_sexe||'',dateNaissance:(values.insee_date_naissance||'').trim(),dateDeces:(values.insee_date_deces||'').trim(),birthYearFrom:values.insee_birth_year_from||'',birthYearTo:values.insee_birth_year_to||'',deathYearFrom:values.insee_death_year_from||'',deathYearTo:values.insee_death_year_to||'',communeNaissance:(values.insee_commune_naissance||'').trim(),communeDeces:(values.insee_commune_deces||'').trim(),departement:(values.insee_departement||'').trim(),region:(values.insee_region||'').trim()};persistUiState();window.LCNDA_EXT?.researchHistory?.add(state.researchKind);renderResearch();});
    }

    /** R2 — la sorte de recherche se choisit dans la colonne de boutons numérotés (comme Graphiques, Listes, Réglages) ;
     *  le menu caché « search_kind » reste la valeur du formulaire (rangé et filtré par « Réordonner »). */
    /** 🌐 « français, English, español… (18) » : les langues comprises par « Poser une question » (heritage-links.js, Q_LANGS), chacune écrite dans sa langue */
    const questionLangsShort=()=>{const l=Object.values(window.LCNDA_EXT?.questionLangs||{});return l.length?`${l.slice(0,6).join(', ')}… (${l.length})`:'';};
    function drawResearchKindMenu(content,select){
        const menu=$('[data-rk-menu]',content);if(!menu||!select)return;
        menu.innerHTML=[...select.options].map((o,i)=>`<button type="button" class="side-menu-item ${o.value===select.value?'is-active':''}" data-rk-pick="${escapeHtml(o.value)}" aria-pressed="${o.value===select.value}"><span class="side-number">${String(i+1).padStart(2,'0')}</span>${o.value==='question'?`<span class="side-label">${escapeHtml(o.textContent)}<br><small class="rk-help" data-i18n-off>${escapeHtml(questionLangsShort())}</small></span>`:escapeHtml(o.textContent)}</button>`).join(''); // 🌐 les langues comprises (questionLangsShort)
        menu.addEventListener('click',event=>{const b=event.target.closest('[data-rk-pick]');if(!b)return;
            select.value=b.dataset.rkPick;$$('[data-rk-pick]',menu).forEach(x=>{const on=x===b;x.classList.toggle('is-active',on);x.setAttribute('aria-pressed',String(on));});
            select.dispatchEvent(new Event('change',{bubbles:true}));});
    }

    // --- Place-picker pour la recherche par dates ---
    function setupPlaceNameFacets(){
        const form=$('#research-form');
        const countryInput=form?.elements.place_name_country;
        const divisionInput=form?.elements.place_name_division;
        const countryList=$('#place-name-country-options');
        const divisionList=$('#place-name-division-options');
        if(!form||!countryInput||!divisionInput||!countryList||!divisionList)return;
        const optionHtml=(rows,withMeta=false)=>(rows||[]).map(row=>{
            const label=row.label||'';
            const meta=withMeta?[row.kind,row.country].filter(Boolean).join(' · '):`${plural(Number(row.count||0),'lieu','lieux')}`;
            return `<option value="${escapeHtml(label)}" label="${escapeHtml(meta)}"></option>`;
        }).join('');
        const refreshCountries=debounce(async()=>{
            try{
                const data=await api('place_name_facets',{q:countryInput.value.trim()});
                countryList.innerHTML=optionHtml(data.countries||[]);
            }catch(_){}
        },180);
        const refreshDivisions=debounce(async()=>{
            try{
                const data=await api('place_name_facets',{country:countryInput.value.trim(),q:divisionInput.value.trim()});
                divisionList.innerHTML=optionHtml(data.divisions||[],true);
            }catch(_){}
        },180);
        countryInput.addEventListener('focus',refreshCountries);
        countryInput.addEventListener('input',()=>{refreshCountries();refreshDivisions();});
        divisionInput.addEventListener('focus',refreshDivisions);
        divisionInput.addEventListener('input',refreshDivisions);
    }

    /* 📍 Lieux de la recherche : le menu de choix unique. Les champs envoyés restent les mêmes (date_place_id, proximity_place_id,
     * archive_digest_place_id + archive_digest_city) ; un nom tapé sans lieu de la base est gardé tel quel là où c'était permis. */
    function setupResearchPlacePicker(){
        const field=$('#research-place-input');if(!field||field.dataset.pkBound)return;field.dataset.pkBound='1';
        field.addEventListener('picker-change',event=>{const it=event.detail.item;state.dateSearch.placeId=it&&!it.free?Number(it.id):0;state.dateSearch.placeName=it?(it.name||it.title):'';persistUiState();});
    }
    function setupProximityPlacePicker(){
        const field=$('#proximity-place-input');if(!field||field.dataset.pkBound)return;field.dataset.pkBound='1';
        field.addEventListener('picker-change',event=>{const it=event.detail.item;state.proximitySearch.placeId=it&&!it.free?Number(it.id):0;state.proximitySearch.placeName=it?(it.name||it.title):'';persistUiState();});
    }
    // Commune de référence du dépouillement : un lieu choisi donne accès au rayon géographique ; un nom gardé tel quel
    // (« ✎ Garder le texte ») conserve la recherche textuelle habituelle sur les anciens noms de commune.
    function setupArchiveDigestPlacePicker(){
        const form=$('#research-form'),field=$('#archive-digest-place-input');if(!form||!field||field.dataset.pkBound)return;field.dataset.pkBound='1';
        field.addEventListener('picker-change',event=>{const it=event.detail.item;const id=it&&!it.free?Number(it.id):0,name=it?(it.free?it.title:(it.name||it.title)):'';
            form.elements.archive_digest_place_id.value=String(id);form.elements.archive_digest_city.value=name;
            state.archiveDigestSearch.placeId=id;state.archiveDigestSearch.placeName=id?name:'';persistUiState();});
    }
    // --- fin place-picker proximité ---

    // --- fin place-picker ---

    /**
     * Recherche → « Chercher sur internet » : formulaire libre (prénom, nom, lieu, années, conjoint), ou rempli depuis une fiche.
     * Mêmes sites et même ordre que dans Apparence ; mêmes options contre les homonymes que le bloc de la fiche.
     */
    function renderWebSearchTool(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const f=state.webSearchForm||(state.webSearchForm={first:'',middle:'',last:'',place:'',placeKind:'birth',y1:'',y2:'',spouseFirst:'',spouseLast:'',useMiddle:false,married:false});
        const settings=webSearchSettings();const sites=webSearchAllSites();
        const visible=settings.order.filter(key=>!settings.hidden.includes(key)).map(key=>sites.find(site=>site[0]===key)).filter(Boolean);
        const groups=webSearchGroups.map(group=>[group,visible.filter(site=>site[2]===group)]).filter(([,list])=>list.length);
        const v=key=>escapeHtml(f[key]??'');
        $('#workspace').innerHTML=`<section class="page web-search-tool">${window.LCNDA_UI.pageHeader({where:i18n('Recherche'),title:i18n('Chercher sur internet'),help:i18n('Pour une personne qui n’est pas encore dans la base, ou pour partir d’une fiche et changer un détail. Les sites s’ouvrent dans ton navigateur ; leur choix et leur ordre se règlent dans Réglages → Fiches personnes et animaux → Internet.')+(window.LCNDA_EXT?.sourcesOuvertes?'</p><p class="so-ws"><button class="button small" type="button" data-so-search="" data-pid="0">🗂 Archives en ligne : Mémoire des hommes, Léonore, matricules, presse…</button><button class="button small secondary" type="button" data-so-paste data-pid="0">🔗 Coller un lien</button>':'')})}
            <section class="maintenance-panel"><div class="web-search-tool-from"><div class="pk-host" style="flex:1;min-width:240px"><span>Partir d’une fiche</span><div id="wst-person">${window.LCNDA_PICKER?.pickerField({name: 'wst_person', kind: 'person', allowCreate: false}) || ''}</div></div><button class="button small secondary" type="button" id="wst-clear">Vider</button></div>
            <form id="wst-form" class="form-grid web-search-tool-form" style="padding:0">
                <label>Prénom<input name="first" value="${v('first')}" placeholder="Jean"></label>
                <label>Autres prénoms<input name="middle" value="${v('middle')}" placeholder="Pierre Marie"></label>
                <label>${SENS('Nom', 'surname')}<input name="last" value="${v('last')}" placeholder="Dupont"></label>
                <label>Lieu<input name="place" value="${v('place')}" placeholder="Arras"></label>
                <label>Ce lieu est celui<select name="placeKind"><option value="birth" ${f.placeKind==='birth'?'selected':''}>de la naissance</option><option value="death" ${f.placeKind==='death'?'selected':''}>du décès</option><option value="other" ${f.placeKind==='other'?'selected':''}>du mariage ou d’un autre événement</option></select></label>
                <label>Année de naissance<input name="y1" type="number" min="1000" max="2100" value="${v('y1')}" placeholder="1775"></label>
                <label>Année de décès<input name="y2" type="number" min="1000" max="2100" value="${v('y2')}" placeholder="1840"></label>
                <label>Prénom du conjoint<input name="spouseFirst" value="${v('spouseFirst')}"></label>
                <label>Nom du conjoint<input name="spouseLast" value="${v('spouseLast')}"></label>
                <div class="checkbox-group"><label class="checkbox-line"><input type="checkbox" name="useMiddle" ${f.useMiddle?'checked':''}> Deuxièmes prénoms</label><label class="checkbox-line"><input type="checkbox" name="married" ${f.married?'checked':''}> Aussi sous le nom d’épouse</label></div>
            </form></section>
            <section class="maintenance-panel"><div class="web-search-panel" id="wst-sites"><p class="muted" id="wst-query"></p>${visible.length>1?`<div class="web-search-multi"><button class="button small secondary" type="button" data-ws-pick-all>Tout cocher</button><button class="button small secondary" type="button" data-ws-pick-none>Tout décocher</button><button class="button small" type="button" data-ws-open-picked disabled>Ouvrir les sites cochés</button></div>`:''}${groups.map(([group,list])=>`<div class="web-search-group"><span>${escapeHtml(group)}</span><div class="web-search-links">${list.map(site=>`<span class="web-search-site"><input type="checkbox" data-ws-pick="${escapeHtml(site[0])}" aria-label="Cocher ${escapeHtml(site[1])}"><a class="button small secondary" data-ws-site="${escapeHtml(site[0])}" href="#" target="_blank" rel="noopener noreferrer">${escapeHtml(site[1])}</a></span>`).join('')}</div></div>`).join('')||empty('Aucun site choisi',{icon:'🌐',hint:'Règle-les dans Réglages → Fiches personnes et animaux → Internet.'})}</div></section></section>`;
        const form=$('#wst-form'),panel=$('#wst-sites');
        const update=()=>{
            const x=formObject(form);x.useMiddle=form.elements.useMiddle.checked;x.married=form.elements.married.checked;Object.assign(f,x);
            const first=[x.first,x.middle].filter(Boolean).join(' ').trim();
            const ctx={first,firstOnly:String(x.first||'').trim().split(/\s+/)[0]||first,last:String(x.last||'').trim(),birthYear:Number(x.y1)||0,deathYear:Number(x.y2)||0,places:x.place?[{value:x.place.trim(),kind:x.placeKind}]:[],
                partners:(x.spouseFirst||x.spouseLast)?[{first:String(x.spouseFirst||'').trim(),firstOnly:String(x.spouseFirst||'').trim().split(/\s+/)[0]||'',last:String(x.spouseLast||'').trim()}]:[]};
            const life=webSearchLifeRange(ctx);
            const p=webSearchParams(ctx,{middle:x.useMiddle,years:Boolean(x.y1||x.y2),y1:life.from,y2:life.to,place:x.place?x.place.trim():'',spouse:ctx.partners.length?'0':'',married:x.married});
            const ok=Boolean(ctx.first||ctx.last);
            $('#wst-query').textContent=ok?`Recherche : ${p.q}`:'Tape au moins un prénom ou un nom.';
            $$('[data-ws-site]',panel).forEach(link=>{const site=sites.find(item=>item[0]===link.dataset.wsSite);link.classList.toggle('is-disabled',!ok);if(site&&ok){try{link.href=site[3](p);}catch(_){link.removeAttribute('href');}}else link.setAttribute('href','#');});
        };
        form.addEventListener('input',update);form.addEventListener('change',update);update();
        const updatePicked=()=>{const count=$$('[data-ws-pick]:checked',panel).length;const open=$('[data-ws-open-picked]',panel);if(open){open.disabled=!count;open.textContent=count?(count>1?i18n('Ouvrir les {n} sites cochés',{n:count}):'Ouvrir le site coché'):'Ouvrir les sites cochés';}};
        panel.addEventListener('change',updatePicked);
        $('[data-ws-pick-all]',panel)?.addEventListener('click',()=>{$$('[data-ws-pick]',panel).forEach(input=>{input.checked=true;});updatePicked();});
        $('[data-ws-pick-none]',panel)?.addEventListener('click',()=>{$$('[data-ws-pick]',panel).forEach(input=>{input.checked=false;});updatePicked();});
        $('[data-ws-open-picked]',panel)?.addEventListener('click',()=>{$$('[data-ws-pick]:checked',panel).forEach(input=>{const link=$(`[data-ws-site="${CSS.escape(input.dataset.wsPick)}"]`,panel);if(link?.href&&!link.href.endsWith('#'))window.open(link.href,'_blank','noopener');});});
        panel.addEventListener('click',event=>{const link=event.target.closest('[data-ws-site]');if(link&&link.getAttribute('href')==='#'){event.preventDefault();toast('Tape au moins un prénom ou un nom.');}});
        $('#wst-clear').addEventListener('click',()=>{state.webSearchForm=null;renderWebSearchTool();});
        window.LCNDA_EXT?.researchKit?.webLinks($('#workspace .page'),{criteria:()=>`${i18n('Chercher sur internet')} : ${[f.first,f.middle,f.last,f.place,f.y1&&f.y2?`${f.y1}–${f.y2}`:(f.y1||f.y2||'')].filter(Boolean).join(' ')}`}); // 🧺 les liens au panier · 📎 (app-recherche-kit.js)
        // Remplir depuis une fiche de la base
        // la fiche de départ : menu de choix unique
        $('#wst-person').addEventListener('picker-change',async event=>{const it=event.detail.item;if(!it||it.free||!it.id)return;
            let detail;try{detail=await api('person',{id:it.id});}catch(error){toast(error.message,'error');return;}
            const person=detail.person||{};const ctx=webSearchContext(detail);const spouse=(detail.partners||[])[0];
            const placeOf=kind=>ctx.places.find(place=>place.kind===kind);const place=placeOf('birth')||placeOf('death')||ctx.places[0];
            state.webSearchForm={first:String(person.first_name||'').trim(),middle:String(person.middle_name||'').trim(),last:String(person.last_name||'').trim(),place:place?.value||'',placeKind:place?.kind||'birth',
                y1:ctx.birthYear||ctx.birthEst?.from||'',y2:ctx.deathYear||ctx.deathEst?.to||'',spouseFirst:spouse?String(spouse.first_name||'').trim():'',spouseLast:spouse?String(spouse.last_name||'').trim():'',useMiddle:f.useMiddle,married:false};
            renderWebSearchTool();});
    }
    async function renderResearch(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        if(state.researchKind==='tout'&&window.LCNDA_EXT?.toutChercher)return window.LCNDA_EXT.toutChercher.page(token); // 🔎 Tout chercher (app-tout-chercher.js)
        if(state.researchKind==='dates')return renderDateSearch(token);
        if(state.researchKind==='proximity')return renderProximitySearch(token);
        if(state.researchKind==='autour_lieu'&&window.LCNDA_EXT?.autourLieu)return window.LCNDA_EXT.autourLieu.page(token); // 🗺 Tout autour d'un lieu (app-autour-lieu.js)
        if(state.researchKind==='deja'&&window.LCNDA_EXT?.dejaApp)return window.LCNDA_EXT.dejaApp.page(token); // 🔎 Déjà dans l'app ? (heritage-deja-dans-app.js)
        if(state.researchKind==='transcriptions')return renderTranscriptionSearch(token);
        if(state.researchKind==='place_name')return renderPlaceNameSearch(token);
        if(state.researchKind==='archive_digest')return renderArchiveDigestSearch(token);
        if(state.researchKind==='insee')return renderInseeSearch(token);
        if(state.researchKind==='web')return renderWebSearchTool(token);
        if(state.researchKind==='socface'&&window.LCNDA_EXT?.socface)return window.LCNDA_EXT.socface.page(token); // 🧾 heritage-socface.js
        if(state.researchKind==='saved'&&window.LCNDA_EXT?.research)return window.LCNDA_EXT.research(token);
        if(state.researchKind==='je_veux'&&window.LCNDA_EXT?.researchJeVeux&&window.LCNDA_EXT?.jeVeux?.inResearch?.())return window.LCNDA_EXT.researchJeVeux(token); // 🧭 Je veux faire… (app-je-veux.js)
        if(state.researchKind==='question'&&window.LCNDA_EXT?.question)return window.LCNDA_EXT.question(token);
        if(state.researchKind==='gaps'&&window.LCNDA_EXT?.researchGaps)return window.LCNDA_EXT.researchGaps(token);
        if(state.researchKind==='journal'&&window.LCNDA_EXT?.researchJournal)return window.LCNDA_EXT.researchJournal(token); // 🗓 heritage-journal.js
        if(PLUS_KINDS.includes(state.researchKind)&&window.LCNDA_EXT?.researchPlus?.[state.researchKind])return window.LCNDA_EXT.researchPlus[state.researchKind](token); // 🧬 📊 🧾 🔁 app-recherche-outils.js
        if((state.researchKind==='ou_chercher'||state.researchKind==='murs')&&window.LCNDA_EXT?.ouChercher)return window.LCNDA_EXT.ouChercher.page(token,state.researchKind); // 🌍 Où chercher ? · 🧩 Murs de brique (heritage-ou-chercher.js)
        const q=state.research.q.trim();
        if(!q){$('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({title:'Recherche',help:'Chercher dans toute la base : un nom, une ville, un pays ou une année.'})}${emptyState({icon:'🔍',text:'Tape ce que tu cherches dans la colonne de gauche',hint:'Un nom, une ville, un pays ou une année.'})}</section>`;return;}
        $('#workspace').innerHTML='<section class="loading-screen">'+window.LCNDA_UI.spinner('Recherche dans les personnes et les événements…')+'</section>';
        const data=await api('research',{q,category:state.research.category});
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const categoryLabel={all:'toute la base',name:'les noms et personnes',place:'les lieux',year:'les années',occupation:'les métiers',employer:'les employeurs'}[state.research.category];
        const results=state.researchDisplay==='list'?researchTableHtml(data.people):`<div class="date-results">${data.people.length?data.people.map(researchPersonCard).join(''):emptyState({text: 'Aucune personne ne correspond à cette recherche.', icon:'🔎',hint:'Essaie une autre orthographe ou moins de critères.'})}</div>`;
        const bar=window.LCNDA_EXT?.researchBar; // ☑ agir sur les résultats, ⤓ Exporter, 🖨 Imprimer (app-recherche-outils.js)
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n(categoryLabel)}`,titleHtml:`« ${escapeHtml(q)} »`,help:`${plural(data.people.length,'personne trouvée','personnes trouvées')}. ${i18n('Chaque résultat indique pourquoi il correspond.')}`,actions:bar?bar.headActions():[]})}${results}</section>`;bindTableLinks();
        if(bar&&data.people.length)bar.attach($('#workspace .page'),data.people,{title:i18n('Recherche « {q} »',{q})});
    }

    function researchPersonCard(person){const matches=(person.matches||[]).map(match=>`<span class="research-match ${match.kind}"><strong>${escapeHtml(match.label)}</strong>${match.date?`<small>${escapeHtml(match.date)}</small>`:''}${match.place?`<small>${escapeHtml(match.place)}</small>`:''}</span>`).join('');return `<article class="date-result research-person-card">${pickBox(person)}${window.LCNDA_UI?.avatarOn?.()?window.LCNDA_UI.avatar({...person,name:personName(person),photo:person.portrait?`media/${encodeURIComponent(person.portrait)}`:''},48):`<div class="person-card-initial">${escapeHtml((person.first_name?.[0]||'')+(person.last_name?.[0]||''))}</div>`}<div><button class="table-link person-card-name" data-open-person="${person.id}">${escapeHtml(personName(person))}</button><p>${escapeHtml(relationYears(person))}</p><div class="research-matches">${matches}</div></div></article>`;}

    /** ☑ la case de chaque résultat (la barre d'actions d'app-recherche-outils.js s'en sert) */
    function pickBox(person){return window.LCNDA_EXT?.researchBar?`<input type="checkbox" class="rp-pick" data-rp-pick="${Number(person.id)}" aria-label="${escapeHtml(i18n('Cocher {name}',{name:person.name||personName(person)}))}">`:'';}
    function researchTableHtml(people){
        if(!people.length)return emptyState({text: 'Aucune personne ne correspond à cette recherche.', icon:'🔎',hint:'Essaie une autre orthographe ou moins de critères.'});
        return `<div class="data-table-wrap"><table class="data-table research-table sortable-table" data-sortbar="personne" data-sortbar-fem="1"><thead><tr><th><button data-sort-column="0">Personne</button></th><th><button data-sort-column="1">Élément correspondant</button></th><th><button data-sort-column="2">Naissance</button></th><th><button data-sort-column="3">Décès</button></th></tr></thead><tbody>${people.map(person=>`<tr><td data-sort-value="${escapeHtml(personName(person).toLowerCase())}">${pickBox(person)}<button class="table-link" data-open-person="${person.id}">${escapeHtml(personName(person))}</button>${person.surname_group?`<small class="cell-muted">Famille ${escapeHtml(person.surname_group)}</small>`:''}</td><td data-sort-value="${escapeHtml((person.matches?.[0]?.label||'').toLowerCase())}"><div class="research-matches">${(person.matches||[]).map(match=>`<span class="research-match ${match.kind}"><strong>${escapeHtml(match.label)}</strong>${match.date?`<small>${escapeHtml(match.date)}</small>`:''}${match.place?`<small>${escapeHtml(match.place)}</small>`:''}</span>`).join('')||'<span class="cell-muted">Correspondance générale</span>'}</div></td><td data-sort-value="${person.birth_year||9999}">${escapeHtml(person.birth_date||person.birth_year||'—')}</td><td data-sort-value="${person.death_year||9999}">${escapeHtml(person.death_date||person.death_year||(person.living_status==='living'?'Vivante':'—'))}</td></tr>`).join('')}</tbody></table></div>`;
    }

    function archiveDigestTypeOptions(selected=''){
        const labels={table_decennale:'Table décennale',mariage:'Mariage',naissance:'Naissance',deces:'Décès',bapteme:'Baptême',succession:'Succession',recensement:'Recensement',prison:'Prison',fiche_militaire:'Fiche militaire',liste_prisonnier:'Liste prisonnier',autre:'Autre'};
        return Object.entries(labels).map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
    }
    /** R9 — mêmes mots d'état partout : « À faire · En cours · En pause · Terminé » (« plus tard » se dit « En pause ») */
    const digestStatuses=statuses=>({...(statuses||{}),later:i18n('En pause')});
    function archiveDigestStatusOptions(selected='todo'){
        const labels={todo:'À faire',done:'Terminé',review:'À revoir',doubt:'Doute',priority:'À faire en priorité',later:'En pause'};
        return Object.entries(labels).map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
    }
    const ARCHIVE_DIGEST_PAGE_STATUSES={checked:'Dépouillée',empty:'Sans information',review:'À revoir',todo:'Pas terminé · à faire',found:'Pas terminé · informations trouvées',incomplete:'Page incomplète'};
    function archiveDigestPageStatusOptions(selected='checked'){
        return Object.entries(ARCHIVE_DIGEST_PAGE_STATUSES).map(([value,label])=>`<option value="${value}" ${value===selected?'selected':''}>${label}</option>`).join('');
    }
    const ARCHIVE_DIGEST_TEMPLATES={
        standard:{label:'Registre général',help:'Cote, période, pages et notes libres.'},
        civil:{label:'État civil',help:'Actes numérotés, période, vues et personnes relevées.'},
        census:{label:'Recensement',help:'Adresse, numéro de foyer, personnes et professions.'},
        military:{label:'Militaire / prison',help:'Cote, matricule ou dossier, périodes et annotations.'},
        notarial:{label:'Notarial / succession',help:'Cote, actes, parties citées et contenu relevé.'},
        table:{label:'Table décennale / index',help:'Période, type d’acte et références à vérifier.'}
    };
    function archiveDigestTemplateOptions(selected='standard'){
        return Object.entries(ARCHIVE_DIGEST_TEMPLATES).map(([value,template])=>`<option value="${value}" ${value===selected?'selected':''}>${template.label}</option>`).join('');
    }
    function archiveDigestLabel(map,value){return (map&&map[value])||value||'—';}
    function archiveDigestFormHtml(row={}){
        return `<form id="archive-digest-form" class="archive-digest-form card-form"><input type="hidden" name="id" value="${escapeHtml(String(row.id||0))}"><div class="form-grid"><label>Modèle de dépouillement<select name="template_key" data-archive-digest-template>${archiveDigestTemplateOptions(row.template_key||'standard')}</select><small data-archive-digest-template-help>${escapeHtml(ARCHIVE_DIGEST_TEMPLATES[row.template_key||'standard']?.help||ARCHIVE_DIGEST_TEMPLATES.standard.help)}</small></label><label>Type d’acte<select name="record_type">${archiveDigestTypeOptions(row.record_type||'autre')}</select></label><div class="pk-host"><span>Ville / commune <small>(ou un ancien nom, gardé tel quel)</small></span><div class="research-place-input-wrap" data-archive-digest-place>${pkPlace('archive_entry_place_pick',row.place_id,row.city_name||row.place_name,{allowFree:true,local:true,free:row.city_name||row.place_name})}<input type="hidden" name="city_name" value="${escapeHtml(row.city_name||row.place_name||'')}"><input type="hidden" name="place_id" value="${escapeHtml(String(row.place_id||0))}"></div></div><label>Commune liée / rattachée<input name="city_alias" value="${escapeHtml(row.city_alias||'')}" placeholder="Ancienne commune, hameau…"></label><label>${i18n('Département')}<input name="department" value="${escapeHtml(row.department||row.county||'')}" placeholder="19, Corrèze…"></label><label>Région<input name="region" value="${escapeHtml(row.region||row.state||'')}" placeholder="Région"></label><label>Archives / service<input name="archive_service" value="${escapeHtml(row.archive_service||'')}" placeholder="AD 18, commune…"></label><label>Cote / registre<input name="archive_reference" value="${escapeHtml(row.archive_reference||'')}" placeholder="3 E 123, vue 42…"></label><label class="span-2">Lien direct vers l’archive<input name="archive_url" type="url" value="${escapeHtml(row.archive_url||'')}" placeholder="https://archives…"></label><label>Période / année<input name="year_text" value="${escapeHtml(row.year_text||'')}" placeholder="1801, 1793-1802…"></label><label>État<select name="status">${archiveDigestStatusOptions(row.status||'todo')}</select></label>${archiveDigestJournalFieldsHtml(row)}</div><div data-journal-already></div><div class="archive-digest-textareas"><label>Ce que je cherche<textarea name="searched" rows="3" placeholder="Nom, famille, acte, hypothèse…">${escapeHtml(row.searched||'')}</textarea></label><label>Ce que j’ai trouvé<textarea name="found" rows="3" placeholder="Homonyme, cousin possible, rien trouvé…">${escapeHtml(row.found||'')}</textarea></label><label>Annotation<textarea name="notes" rows="3" placeholder="À revoir, lacune, table incomplète, piste annexe…">${escapeHtml(row.notes||'')}</textarea></label></div><div class="modal-actions"><span class="spacer"></span>${row.id?'<button class="button secondary" type="button" data-archive-digest-cancel>Annuler</button>':''}<button class="button" type="submit">${row.id?'Enregistrer':'Ajouter le dépouillement'}</button></div></form>`;
    }
    /** 🗓 Résultat (Trouvé / Rien trouvé / En partie) et personnes cherchées (menu de choix, plusieurs) : heritage-journal.js */
    function archiveDigestJournalFieldsHtml(row={}){
        const J=window.LCNDA_EXT?.journal,P=window.LCNDA_PICKER;if(!J)return '';
        const sought=(row.sought||[]).length?row.sought.map(p=>({id:Number(p.id),title:p.title,gender:p.gender})):(!Number(row.id)&&state.archiveDigestPrefill?.sought?.length?state.archiveDigestPrefill.sought.map(Number):[]);
        return `<label><span data-help="Ce que la recherche a donné, en un mot : la pastille s’affiche dans la liste, sur la fiche des personnes cherchées et dans le Journal des recherches.">Résultat</span>${J.resultSelect('result',row.result||'')}</label><div class="pk-host span-2"><span class="pk-lab">Personnes cherchées <small>(pour qui tu as ouvert ce registre — à part des personnes relevées dedans)</small></span>${P?P.pickerField({name:'sought_ids',kind:'person',multiple:true,value:sought}):''}</div>`;
    }
    function enhanceArchiveDigestForm(form,row={}){
        if(!form||form.querySelector('[data-archive-digest-details]'))return;
        const details=`<section class="archive-digest-details" data-archive-digest-details><span class="section-label">SUIVI GÉNÉRAL DU REGISTRE</span><div class="form-grid"><label>Nombre total de pages / vues<input name="page_total" type="number" min="0" value="${escapeHtml(String(row.page_total||''))}" placeholder="Ex : 286"></label><label class="span-2">Adresse / lieu-dit<input name="address" value="${escapeHtml(row.address||'')}" placeholder="Rue, avenue, hameau, lieu-dit…"></label><label>N° de foyer<input name="household_number" value="${escapeHtml(row.household_number||'')}" placeholder="Pour un recensement"></label></div><div class="archive-digest-complete"><label class="compact-checkbox"><input type="checkbox" name="is_exhaustive" value="1" ${Number(row.is_exhaustive)?'checked':''}> Registre, année ou période entièrement dépouillé(e) et noté(e)</label><label>Résumé du dépouillement complet<textarea name="exhaustive_note" rows="2" placeholder="Ex : toutes les naissances de 1880 relevées, y compris les pages sans acte…">${escapeHtml(row.exhaustive_note||'')}</textarea></label></div></section>`;
        form.querySelector('.archive-digest-textareas')?.insertAdjacentHTML('beforebegin',details);
        const select=form.elements.template_key,help=$('[data-archive-digest-template-help]',form);
        select?.addEventListener('change',()=>{if(help)help.textContent=ARCHIVE_DIGEST_TEMPLATES[select.value]?.help||ARCHIVE_DIGEST_TEMPLATES.standard.help;});
    }
    function setupArchiveDigestPages(form,row={}){
        const box=$('[data-archive-digest-pages]',form),list=$('[data-archive-digest-pages-list]',form),hidden=form?.elements.pages_json;
        if(!box||!list||!hidden)return;
        let pages=Array.isArray(row.pages)?row.pages.map(page=>({number:page.number||'',status:page.status||'checked',content_type:page.content_type||'acts',act_from:page.act_from||'',act_to:page.act_to||'',note:page.note||''})):[];
        if(!pages.length&&row.page_number)pages=[{number:row.page_number,status:'checked',note:''}];
        const render=()=>{
            list.innerHTML=pages.length?pages.map((page,index)=>`<div class="archive-digest-page-row" data-archive-page-index="${index}"><label>Page / vue<input data-page-number value="${escapeHtml(page.number)}" placeholder="Ex : 42"></label><label>État<select data-page-status>${archiveDigestPageStatusOptions(page.status)}</select></label><label>Note / contenu<input data-page-note value="${escapeHtml(page.note)}" placeholder="Couverture, acte n°18, lacune…"></label><button class="icon-button danger" type="button" data-archive-digest-page-remove="${index}" title="Retirer cette page">×</button></div>`).join(''):emptyState({icon:'📄',text:'Aucune page détaillée pour l’instant',hint:'Ajoute une page si tu veux suivre le registre vue par vue.'});
            hidden.value=JSON.stringify(pages);
            $$('[data-archive-page-index]',list).forEach(item=>item.addEventListener('input',()=>{const page=pages[Number(item.dataset.archivePageIndex)];page.number=$('[data-page-number]',item).value;page.status=$('[data-page-status]',item).value;page.note=$('[data-page-note]',item).value;hidden.value=JSON.stringify(pages);}));
            $$('[data-archive-page-status]',list).forEach(select=>select.addEventListener('change',()=>select.closest('[data-archive-page-index]')?.dispatchEvent(new Event('input'))));
            $$('[data-archive-digest-page-remove]',list).forEach(button=>button.addEventListener('click',()=>{pages.splice(Number(button.dataset.archiveDigestPageRemove),1);render();}));
        };
        $('[data-archive-digest-page-add]',box).addEventListener('click',()=>{pages.push({number:'',status:'checked',note:''});render();list.lastElementChild?.scrollIntoView({block:'nearest',behavior:'smooth'});});
        render();
    }
    function archiveDigestPageMediaHtml(row,pageNumber){
        const media=(row.media||[]).filter(item=>String(item.archive_page_number||'').trim()===String(pageNumber||'').trim());
        if(!media.length)return '';
        return `<section class="archive-digest-page-media"><strong>Médias de cette page</strong>${media.map(item=>`<article class="archive-digest-page-media-item"><button type="button" class="archive-digest-page-media-preview" data-open-archive-digest-page-media="${item.id}" data-archive-digest-id="${row.id}" title="Voir le média">${normalizedMediaType(item)==='image'&&item.thumbnail?`<img src="media/${encodeURIComponent(item.thumbnail)}" alt="">`:`<span>${mediaTypeShortLabelWithIcon(item)}</span>`}</button><div><b>${escapeHtml(item.title||item.filename||'Média sans titre')}</b><small>${escapeHtml(mediaTypeShortLabel(item))}</small><span><button class="button small secondary" type="button" data-open-archive-digest-page-media="${item.id}" data-archive-digest-id="${row.id}">Voir</button><button class="button small secondary" type="button" data-edit-archive-digest-page-media="${item.id}" data-archive-digest-id="${row.id}">Modifier</button></span></div></article>`).join('')}</section>`;
    }
    function archiveDigestPeopleHtml(row){
        const people=row.people||[];
        const pageMedia=(row.media||[]).filter(item=>String(item.archive_page_number||'').trim()!=='');
        if(!people.length&&!pageMedia.length)return '';
        const item=person=>`<div class="archive-digest-person"><span>${person.person_id?`<button class="table-link" type="button" data-open-person="${person.person_id}">${escapeHtml(person.person_name)}</button>`:`<b>${escapeHtml(person.person_name)}</b>`}${[person.page_number&&`Page ${person.page_number}`,person.address,person.household_key&&`Foyer ${person.household_key}`,person.age_text,person.household_position,person.occupation].filter(Boolean).length?`<small>${escapeHtml([person.page_number&&`Page ${person.page_number}`,person.address,person.household_key&&`Foyer ${person.household_key}`,person.age_text,person.household_position,person.occupation].filter(Boolean).join(' · '))}</small>`:''}</span><span><button class="icon-button" type="button" title="Modifier" data-archive-digest-person-edit="${person.id}" data-archive-digest-id="${row.id}">✎</button><button class="icon-button danger" type="button" title="Retirer" data-archive-digest-person-delete="${person.id}">×</button></span></div>`;
        if(!state.archiveDigestGroupByPage){
            const pageNumbers=[...new Set(pageMedia.map(media=>String(media.archive_page_number||'').trim()).filter(Boolean))];
            return `<div class="archive-digest-people"><strong>Personnes relevées</strong>${people.map(item).join('')}${pageNumbers.map(number=>archiveDigestPageMediaHtml(row,number)).join('')}</div>`;
        }
        const groups=new Map();
        people.forEach(person=>{const key=person.page_number?`Page ${person.page_number}`:'Sans page précisée';if(!groups.has(key))groups.set(key,[]);groups.get(key).push(person);});
        const pagesByNumber=new Map((row.pages||[]).map(page=>[String(page.number||'').trim(),page]));
        (row.pages||[]).forEach(page=>{const pageNumber=String(page.number||'').trim();if(pageNumber&&!groups.has(`Page ${pageNumber}`))groups.set(`Page ${pageNumber}`,[]);});
        pageMedia.forEach(media=>{const pageNumber=String(media.archive_page_number||'').trim();if(pageNumber&&!groups.has(`Page ${pageNumber}`))groups.set(`Page ${pageNumber}`,[]);});
        const pageSortValue=label=>{
            const match=String(label||'').match(/\d+/);
            return match?Number(match[0]):Number.MAX_SAFE_INTEGER;
        };
        const pageEntries=Array.from(groups.entries()).sort(([a],[b])=>{
            const aOrder=pageSortValue(a);
            const bOrder=pageSortValue(b);
            if(aOrder!==bOrder)return aOrder-bOrder;
            return a.localeCompare(b,'fr',{numeric:true});
        });
        const seenHouseholds=new Set();
        return `<section class="archive-digest-people archive-digest-people-grouped"><header><strong>Personnes relevées par page</strong><small>Vue, adresse et foyer</small></header>${pageEntries.map(([label,items])=>{const pageNumber=String(label).replace(/^Page\s+/i,'');const page=pagesByNumber.get(pageNumber);const pageState=page?ARCHIVE_DIGEST_PAGE_STATUSES[page.status]||ARCHIVE_DIGEST_PAGE_STATUSES.checked:'';const addresses=new Map();items.forEach(person=>{const address=String(person.address||'').trim();const addressKey=address||'__unspecified_address__';if(!addresses.has(addressKey))addresses.set(addressKey,{address,households:new Map()});const addressGroup=addresses.get(addressKey);const householdKey=String(person.household_key||'').trim();const householdId=householdKey||'__unspecified_household__';if(!addressGroup.households.has(householdId))addressGroup.households.set(householdId,{householdKey,members:[]});addressGroup.households.get(householdId).members.push(person);});return `<section class="archive-digest-page-group"><header><h4>${escapeHtml(label)}${pageState?` <span class="archive-digest-page-state">${escapeHtml(pageState)}</span>`:''}</h4><small>${plural(items.length, 'personne')}</small></header>${addresses.size?`<div class="archive-digest-page-households">${Array.from(addresses.entries()).map(([addressKey,addressGroup])=>`<section class="archive-digest-address"><header><h5>${escapeHtml(addressGroup.address||'Adresse non précisée')}</h5><small>${plural(addressGroup.households.size, 'foyer')}</small></header><div class="archive-digest-address-households">${Array.from(addressGroup.households.entries()).map(([householdId,household])=>{const continuityKey=`${addressKey}|${householdId}`;const continued=seenHouseholds.has(continuityKey);seenHouseholds.add(continuityKey);return `<section class="archive-digest-household"><header><h6>${escapeHtml(household.householdKey?`Foyer ${household.householdKey}`:'Foyer non précisé')}${continued?' · suite':''}</h6><small>${plural(household.members.length, 'personne')}</small></header>${household.members.map(item).join('')}</section>`;}).join('')}</div></section>`).join('')}</div>`:''}${archiveDigestPageMediaHtml(row,pageNumber)}</section>`;}).join('')}</section>`;
    }
    function archiveDigestPagesHtml(row){
        const pages=Array.isArray(row.pages)?row.pages:[];
        if(!pages.length)return '';
        const labels=ARCHIVE_DIGEST_PAGE_STATUSES;
        const types={acts:'Actes / informations',empty:'Page sans information',cover:'Couverture / index',review:'À revoir',other:'Autre'};
        return `<div class="archive-digest-pages-summary"><strong>Pages / vues relevées</strong>${pages.map((page,index)=>{const acts=page.act_from&&page.act_to?i18n('acte n°{a} à {b}',{a:String(page.act_from),b:String(page.act_to)}):page.act_from?i18n('acte n°{a}',{a:String(page.act_from)}):page.act_to?i18n('à {b}',{b:String(page.act_to)}):'';const peopleCount=(row.people||[]).filter(person=>String(person.page_number||'')===String(page.number||'')).length;return `<div><span><b>Page ${escapeHtml(page.number||'—')}</b><small>${escapeHtml([types[page.content_type]||types.acts,labels[page.status]||labels.checked,acts,peopleCount?`${plural(peopleCount, 'personne')}`:''].filter(Boolean).join(' · '))}${page.note?`<em>${escapeHtml(page.note)}</em>`:''}</small></span><span><button class="button small secondary" type="button" data-archive-digest-page-person="${index}" data-archive-digest-id="${row.id}">＋ Personne</button><button class="button small secondary" type="button" data-archive-digest-page-media="${index}" data-archive-digest-id="${row.id}">＋ ${i18n('Média')}</button><button class="icon-button" type="button" title="Modifier" data-archive-digest-page-edit="${index}" data-archive-digest-id="${row.id}">✎</button><button class="icon-button danger" type="button" title="Retirer" data-archive-digest-page-delete="${index}" data-archive-digest-id="${row.id}">×</button></span></div>`;}).join('')}</div>`;
    }
    /** 🗓 lecture : la pastille du résultat (K8) et les personnes cherchées (pastilles du menu de choix, clic = la fiche) */
    function archiveDigestJournalViewHtml(row){
        const J=window.LCNDA_EXT?.journal,P=window.LCNDA_PICKER,sought=row.sought||[];
        const res=J&&row.result?`<p class="archive-digest-result">${J.badge(row.result)}</p>`:'';
        const who=sought.length&&P?.pickerView?P.pickerView({people:sought.map(p=>({id:Number(p.id),title:p.title,gender:p.gender,primary:true})),labels:{primary:'🎯 Cherché pour'}}):'';
        return res+who;
    }
    function archiveDigestEntryHtml(row,types,statuses){
        const media=(row.media||[]).filter(item=>String(item.archive_page_number||'').trim()==='');
        const attachments=media.length?`<div class="archive-digest-media"><strong>Médias non rattachés à une page</strong>${media.map(item=>`<button type="button" class="media-list-open" data-open-archive-digest-media="${item.id}" title="Ouvrir le média">${normalizedMediaType(item)==='image'&&item.thumbnail?`<img src="media/${encodeURIComponent(item.thumbnail)}" alt="">`:`<span class="pdf-pill">${mediaTypeShortLabelWithIcon(item)}</span>`}</button><button type="button" class="archive-digest-media-remove" data-unlink-archive-digest-media="${item.id}" data-archive-digest-id="${row.id}" title="Retirer ce média">×</button>`).join('')}</div>`:'';
        const progress=[row.page_total&&`${plural(row.page_total,'page / vue','pages / vues')}`,(row.pages||[]).length&&plural(row.pages.length,'page détaillée','pages détaillées')].filter(Boolean);
        const peopleBlock=archiveDigestPeopleHtml(row);
        const pagesBlock=archiveDigestPagesHtml(row);
        return `<article class="archive-digest-row" data-archive-digest-id="${row.id}"><div><strong>${row.year_text?escapeHtml(row.year_text):'Sans période'}</strong><p>${row.archive_url?`${window.LCNDA_UI.extLink(safeUrl(row.archive_url), [row.archive_service,row.archive_reference].filter(Boolean).join(' · ')||'Ouvrir l’archive')}`:escapeHtml([row.archive_service,row.archive_reference].filter(Boolean).join(' · ')||'Sans cote')}</p><small>${escapeHtml([row.city_alias,row.department,row.region].filter(Boolean).join(' · '))}</small></div><span class="status-badge">${escapeHtml(archiveDigestLabel(statuses,row.status))}</span><div class="archive-digest-notes">${archiveDigestJournalViewHtml(row)}${progress.length?`<p class="archive-digest-progress">${escapeHtml(progress.join(' · '))}</p>`:''}${Number(row.is_exhaustive)?'<span class="status-badge archive-digest-complete-badge">Dépouillement complet</span>':''}${row.exhaustive_note?`<p>${escapeHtml(row.exhaustive_note)}</p>`:''}${row.searched?`<p><b>Cherché</b> ${escapeHtml(row.searched)}</p>`:''}${row.found?`<p><b>Trouvé</b> ${escapeHtml(row.found)}</p>`:''}${row.notes?`<p>${escapeHtml(row.notes)}</p>`:''}${attachments}</div><div class="row-actions"><button class="button small secondary" type="button" data-archive-digest-person="${row.id}">＋ Personne</button><button class="button small secondary" type="button" data-archive-digest-page="${row.id}">＋ Page / vue</button><button class="button small secondary" type="button" data-archive-digest-media="${row.id}">＋ ${i18n('Média')}</button><button class="button small secondary" type="button" data-archive-digest-transcription="${row.id}">Transcrire</button>${window.LCNDA_EXT?.openDepouillement?`<button class="button small secondary" type="button" data-open-depouillement="${row.id}" title="Le même dépouillement page par page (photos, personnes par foyer, transcription) : Listes › Dépouillements">📜 Pages</button>`:''}<button class="icon-button" type="button" data-archive-digest-edit="${row.id}" title="Modifier">✎</button><button class="icon-button danger" type="button" data-archive-digest-delete="${row.id}" title="Supprimer">🗑</button></div>${peopleBlock}${pagesBlock}</article>`;
    }
    function archiveDigestCategoryOrder(keys){
        let saved=[];
        try{saved=JSON.parse(localStorage.getItem('genealogie-archive-digest-category-order')||'[]');}catch(_){}
        return [...saved.filter(key=>keys.includes(key)),...keys.filter(key=>!saved.includes(key))];
    }
    function archiveDigestRowsHtml(rows,types,statuses){
        if(!rows.length)return emptyState({text: 'Aucun dépouillement pour ces critères.', icon:'📜',action:{label:'＋ Nouveau dépouillement',attrs:'data-empty-click="#archive-digest-add"'}});
        const cities=new Map();
        rows.forEach(row=>{const city=(row.place_name||row.city_name||row.city_alias||'Ville non précisée').trim();if(!cities.has(city))cities.set(city,[]);cities.get(city).push(row);});
        return `<div class="archive-digest-groups">${Array.from(cities.entries()).map(([city,cityRows])=>{const localities=new Map();cityRows.forEach(row=>{const locality=(row.city_alias||city).trim()||city;if(!localities.has(locality))localities.set(locality,[]);localities.get(locality).push(row);});return `<section class="archive-digest-group"><h3>${escapeHtml(city)} <small>${cityRows.length}</small></h3><div class="archive-digest-localities">${Array.from(localities.entries()).map(([locality,localityRows])=>{const categories=new Map();localityRows.forEach(row=>{const type=row.record_type||'autre';if(!categories.has(type))categories.set(type,[]);categories.get(type).push(row);});const orderedTypes=archiveDigestCategoryOrder([...categories.keys()]);return `<section class="archive-digest-locality"><header><h4>${escapeHtml(locality)}</h4><small>${plural(localityRows.length,'entrée')}</small></header>${orderedTypes.map(type=>{const items=categories.get(type)||[];return `<section class="archive-digest-category"><header><h4>${escapeHtml(archiveDigestLabel(types,type))}</h4><small>${plural(items.length,'entrée')}</small></header><div class="archive-digest-category-entries">${items.map(row=>archiveDigestEntryHtml(row,types,statuses)).join('')}</div></section>`;}).join('')}</section>`;}).join('')}</div></section>`;}).join('')}</div>`;
    }
    async function renderArchiveDigestSearch(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        $('#workspace').innerHTML='<section class="loading-screen">'+window.LCNDA_UI.spinner('Chargement des dépouillements…')+'</section>';
        const filters=state.archiveDigestSearch||{};
        const data=await api('archive_digest_search',{id:filters.id||'',q:filters.q||'',city:filters.city||'',place_id:filters.placeId||0,radius_km:filters.radiusKm||0,dept:filters.dept||'',region:filters.region||'',record_type:filters.recordType||'',status:filters.status||''});
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const editing=(data.rows||[]).find(row=>Number(row.id)===Number(state.archiveDigestEditId))||null;
        const adding=state.archiveDigestAdding===true||Boolean(editing);
        const radiusNote=Number(data.radius_km||0)>0?` · ${i18n(data.radius_unavailable?'rayon de {km} km autour de la commune (coordonnées absentes, commune exacte seulement)':'rayon de {km} km autour de la commune',{km:Number(data.radius_km)})}`:'';
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n('Dépouillement d’archive')}`,title:i18n('Suivi des registres dépouillés'),help:`${plural(Number(data.rows?.length||0),'entrée affichée','entrées affichées')}${escapeHtml(radiusNote)}. ${i18n('Regroupe ce que tu as déjà vérifié, ce qui est à revoir et les pistes annexes.')}`,primary:document.body.classList.contains('is-kiosk')?'':`<button class="button" type="button" data-archive-digest-new>${escapeHtml(i18n('＋ Nouveau dépouillement'))}</button>`,actions:[`<button class="button secondary" type="button" id="archive-digest-index">${escapeHtml(i18n('Index des cotes'))}</button>`],more:[`<button class="button secondary" type="button" id="archive-digest-csv">⤒ Importer un tableau CSV</button><button class="button secondary" type="button" data-import-plus="releves" title="Nimègue (v2, v3), CSV d’un cercle : chaque acte avec ses personnes et leur rôle">⤒ Importer des relevés (Nimègue…)</button>${window.LCNDA_EXT?.openDecennale?'<button class="button secondary" type="button" data-archive-digest-decennale title="La photo d’une table décennale : l’app lit les noms, les dates et les sortes d’actes, tu relis, puis le dépouillement est créé">📑 Lire une table décennale</button>':''}${window.LCNDA_EXT?.openDepouillement?`<button class="button secondary" type="button" data-h-open-list="depouillements" title="Les mêmes dépouillements, page par page (Listes › Dépouillements)">📜 En pages (Listes)</button>`:''}<button class="button secondary" type="button" id="archive-digest-requests">Actes à commander</button><button class="button secondary" type="button" id="archive-digest-gaps">Lacunes d’archives</button><button class="button secondary" type="button" id="archive-digest-category-order">Ordre des catégories</button>`,...(window.LCNDA_EXT?.researchBar?[`<button class="button secondary" type="button" data-rp-export>${escapeHtml(i18n('⤓ Exporter ▾'))}</button>`,`<button class="button secondary" type="button" data-rp-print>${escapeHtml(i18n('🖨 Imprimer'))}</button>`]:[])]})}${adding?archiveDigestFormHtml(editing||(state.archiveDigestPrefill?.archive_service?{archive_service:String(state.archiveDigestPrefill.archive_service)}:{})):''}${archiveDigestRowsHtml(data.rows||[],data.types||{},digestStatuses(data.statuses))}</section>`;
        if(state.researchDisplay==='cards')$('.archive-digest-groups')?.classList.add('is-cards');
        $('#archive-digest-category-order')?.addEventListener('click',()=>openArchiveDigestCategoryOrderDialog(data.types||{}));
        $('[data-archive-digest-new]')?.addEventListener('click',()=>{state.archiveDigestAdding=true;state.archiveDigestEditId=0;renderResearch();});
        window.LCNDA_EXT?.researchBar?.bindExportPrint($('#workspace .page'),()=>({title:i18n('Dépouillements d’archive'),head:[i18n('Ville'),i18n('Période'),i18n('Type d’acte'),i18n('Archives / cote'),i18n('État'),i18n('Personnes relevées')],rows:(data.rows||[]).map(row=>[row.place_name||row.city_name||row.city_alias||'',row.year_text||'',archiveDigestLabel(data.types,row.record_type),[row.archive_service,row.archive_reference].filter(Boolean).join(' · '),archiveDigestLabel(digestStatuses(data.statuses),row.status),String((row.people||[]).length)])}));
        // 🗺 Carte par commune · 🧺 📎 les dépouillements montrés (app-recherche-kit.js)
        {const digestCells=row=>[row.place_name||row.city_name||row.city_alias||'',row.year_text||'',archiveDigestLabel(data.types,row.record_type),[row.archive_service,row.archive_reference].filter(Boolean).join(' · '),archiveDigestLabel(digestStatuses(data.statuses),row.status),String((row.people||[]).length)];
        if((data.rows||[]).length&&!adding)window.LCNDA_EXT?.researchKit?.table($('#workspace .page'),{key:'archive_digest',title:i18n('Dépouillements d’archive'),criteria:`${i18n('Dépouillement d’archive')}${[filters.q,filters.city,filters.dept,filters.region].filter(Boolean).length?' : '+[filters.q,filters.city,filters.dept,filters.region].filter(Boolean).join(' · '):''}`,
            columns:[i18n('Ville'),i18n('Période'),i18n('Type d’acte'),i18n('Archives / cote'),i18n('État'),i18n('Personnes relevées')],list:data.rows,cells:digestCells,
            itemOf:row=>{const c=digestCells(row);return {kind:'row',ref_id:Number(row.id)||0,title:`${c[2]} · ${c[0]}${c[1]?` · ${c[1]}`:''}`,value:[c[3],c[4]].filter(Boolean).join(' · '),data:{columns:[i18n('Ville'),i18n('Période'),i18n('Type d’acte'),i18n('Archives / cote'),i18n('État')],row:c.slice(0,5)},origin:{kind:'archive_digest',id:Number(row.id)||0,label:`${i18n('Dépouillement d’archive')} · ${c[0]}`,url:/^https?:/i.test(row.archive_url||'')?row.archive_url:''}};},
            geoOf:row=>(row.place_lat!=null&&row.place_lat!==''?{lat:row.place_lat,lon:row.place_lon,place:row.place_name||row.city_name||''}:null),color:'#7048e8',legend:i18n('Commune dépouillée')});}
        $('#archive-digest-csv')?.addEventListener('click',()=>openArchiveDigestCsvDialog());
        $('[data-archive-digest-decennale]')?.addEventListener('click',()=>window.LCNDA_EXT?.openDecennale?.({onClose:id=>{if(id&&state.module==='recherche')renderResearch();}}));
        $('#archive-digest-index')?.addEventListener('click',()=>openArchiveDigestIndexDialog(data.rows||[]));
        $('#archive-digest-requests')?.addEventListener('click',()=>openArchiveDigestAuxiliaryDialog('requests',data.rows||[]));
        $('#archive-digest-gaps')?.addEventListener('click',()=>openArchiveDigestAuxiliaryDialog('gaps',data.rows||[]));
        bindArchiveDigestUi(data.rows||[]);
        if(state.archiveDigestOpenRequests){state.archiveDigestOpenRequests=false;openArchiveDigestAuxiliaryDialog('requests',data.rows||[]);}
        if(state.archiveDigestOpenGaps){state.archiveDigestOpenGaps=false;openArchiveDigestAuxiliaryDialog('gaps',data.rows||[]);} // 🕳 ouvert depuis un courrier, une demande (app-liens-outils2.js)
    }
    /** R7 — suppression tout de suite + « ↶ Annuler » (lib/recherche_outils.php garde de quoi tout remettre) */
    async function deleteArchiveDigest(id){
        try{const r=await api('ro_digest_trash',{}, {method:'POST',body:{id}});const res=r?.result||r;
            const redraw=async()=>{if(state.module==='recherche'&&state.researchKind==='archive_digest')await renderResearch();};
            await redraw();(window.LCNDA_EXT?.roUndoable||((m)=>toast(m)))(i18n('Dépouillement supprimé'),res.undo_id,redraw);
        }catch(error){toast(error.message||'Suppression impossible.','error');}
    }
    async function trashDigestRow(table,id,message,after){
        try{const r=await api('ro_row_trash',{}, {method:'POST',body:{table,id}});const res=r?.result||r;await after?.();
            (window.LCNDA_EXT?.roUndoable||((m)=>toast(m)))(i18n(message),res.undo_id,after);
        }catch(error){toast(error.message||'Suppression impossible.','error');}
    }
    /** R11 — « ⋯ » et clic droit d'un dépouillement : mêmes entrées, même ordre */
    function archiveDigestMenuItems(row){
        const click=sel=>()=>$(`[data-archive-digest-id="${row.id}"] ${sel}`)?.click();
        const ro=document.body.classList.contains('is-kiosk');
        return [window.LCNDA_EXT?.openDepouillement?{icon:'📜',label:i18n('Ouvrir page par page'),run:click('[data-open-depouillement]')}:null,
            ro?null:{icon:'✎',label:i18n('Modifier'),run:click('[data-archive-digest-edit]')},
            ro?null:{icon:'＋',label:i18n('Ajouter une personne'),run:click('[data-archive-digest-person]')},
            ro?null:{icon:'＋',label:i18n('Ajouter une page / vue'),run:click('[data-archive-digest-page]')},
            ro?null:{icon:'＋',label:i18n('Ajouter un média'),run:click('[data-archive-digest-media]')},
            {icon:'✍️',label:i18n('Transcrire'),run:click('[data-archive-digest-transcription]')},
            ro||row.record_type!=='succession'||!window.LCNDA_EXT?.fiscDeces?null:{icon:'🧾',label:i18n('En faire une pièce'),run:()=>window.LCNDA_EXT.fiscDeces.fromDigest(row)}, // heritage-blocs-fisc.js
            ro||!window.LCNDA_EXT?.archivesParlent?null:{icon:'🗃',label:i18n('Ce que cette ligne prouve'),run:()=>window.LCNDA_EXT.archivesParlent.fromDigest(row)}, // app-archives-parlent.js
            ro?null:{icon:'🗑',label:i18n('Supprimer'),danger:true,run:()=>deleteArchiveDigest(Number(row.id))}].filter(Boolean);
    }
    function bindArchiveDigestUi(rows){
        const form=$('#archive-digest-form');
        const formRow=rows.find(row=>Number(row.id)===Number(form?.elements.id?.value))||{};
        enhanceArchiveDigestForm(form,formRow);
        setupArchiveDigestEntryPlacePicker(form);
        if(form)window.LCNDA_EXT?.journal?.bindAlready(form,()=>({reference:form.elements.archive_reference?.value||'',service:form.elements.archive_service?.value||'',city:form.elements.city_name?.value||'',place_id:form.elements.place_id?.value||0,year_text:form.elements.year_text?.value||'',record_type:form.elements.record_type?.value||'',exclude_kind:'digest',exclude_id:form.elements.id?.value||0}));
        form?.addEventListener('submit',async event=>{
            event.preventDefault();
            const values=formObject(form);
            try{
                await api('save_archive_digest',{}, {method:'POST',body:values});
                state.archiveDigestPrefill=null;
                state.archiveDigestAdding=false;
                state.archiveDigestEditId=0;
                toast(values.id&&Number(values.id)?'Dépouillement modifié.':'Dépouillement ajouté.');
                await renderResearch();
            }catch(error){toast(error.message||'Enregistrement impossible.','error');}
        });
        $$('[data-archive-digest-edit]').forEach(button=>button.addEventListener('click',()=>{
            const id=Number(button.dataset.archiveDigestEdit);
            const row=rows.find(item=>Number(item.id)===id);
            if(!row)return;
            state.archiveDigestAdding=true;
            state.archiveDigestEditId=id;
            renderResearch();
        }));
        $$('[data-archive-digest-cancel]').forEach(button=>button.addEventListener('click',()=>{state.archiveDigestAdding=false;state.archiveDigestEditId=0;state.archiveDigestPrefill=null;renderResearch();}));
        $$('[data-archive-digest-delete]').forEach(button=>button.addEventListener('click',()=>deleteArchiveDigest(Number(button.dataset.archiveDigestDelete))));
        $$('[data-archive-digest-media]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestMedia));
            if(row)openArchiveDigestMediaDialog(row);
        }));
        $$('[data-archive-digest-transcription]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestTranscription));
            if(row)openArchiveDigestTranscriptionDialog(row);
        }));
        $$('[data-archive-digest-person]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestPerson));
            if(row)openArchiveDigestPersonDialog(row);
        }));
        $$('[data-archive-digest-person-edit]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestId));
            const member=row?.people?.find(item=>Number(item.id)===Number(button.dataset.archiveDigestPersonEdit));
            if(row&&member)openArchiveDigestPersonDialog(row,member);
        }));
        $$('[data-archive-digest-person-delete]').forEach(button=>button.addEventListener('click',()=>trashDigestRow('archive_digest_people',Number(button.dataset.archiveDigestPersonDelete),'Personne relevée retirée (la fiche reste)',()=>renderResearch())));
        $$('[data-archive-digest-page]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestPage));
            if(row)openArchiveDigestPageDialog(row);
        }));
        $$('[data-archive-digest-page-edit]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestId));
            if(row)openArchiveDigestPageDialog(row,Number(button.dataset.archiveDigestPageEdit));
        }));
        $$('[data-archive-digest-page-person]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestId));
            const page=row?.pages?.[Number(button.dataset.archiveDigestPagePerson)];
            if(row&&page)openArchiveDigestPersonDialog(row,null,page.number||'');
        }));
        $$('[data-archive-digest-page-media]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestId));
            const page=row?.pages?.[Number(button.dataset.archiveDigestPageMedia)];
            if(row&&page)openArchiveDigestMediaDialog(row,page.number||'');
        }));
        $$('[data-archive-digest-page-delete]').forEach(button=>button.addEventListener('click',async()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestId));
            const index=Number(button.dataset.archiveDigestPageDelete);
            if(!row||!Number.isInteger(index))return;
            const before=(row.pages||[]).map(page=>({...page})),after=before.filter((_,itemIndex)=>itemIndex!==index);
            try{await saveArchiveDigestPages(row,after);await renderResearch();}catch(error){toast(error.message||'Retrait impossible.','error');return;}
            const redraw=async()=>{if(state.module==='recherche'&&state.researchKind==='archive_digest')await renderResearch();};
            window.LCNDA_APP.undoToast(i18n('Page retirée'),{undo:async()=>{await saveArchiveDigestPages(row,before);await redraw();},redo:async()=>{await saveArchiveDigestPages(row,after);await redraw();}});
        }));
        $$('[data-archive-digest-id]').forEach(article=>{
            const row=rows.find(item=>Number(item.id)===Number(article.dataset.archiveDigestId));
            const actions=$('.row-actions',article);
            if(!row?.people?.length||!actions)return;
            actions.insertAdjacentHTML('beforeend',`<button class="button small secondary" type="button" data-archive-digest-group-pages="${row.id}">${state.archiveDigestGroupByPage?'Liste simple':'Regrouper par page et foyer'}</button>`);
        });
        $$('[data-archive-digest-group-pages]').forEach(button=>button.addEventListener('click',()=>{state.archiveDigestGroupByPage=!state.archiveDigestGroupByPage;renderResearch();}));
        const UIx=window.LCNDA_UI;
        $$('article.archive-digest-row[data-archive-digest-id]').forEach(article=>{
            const row=rows.find(item=>Number(item.id)===Number(article.dataset.archiveDigestId));if(!row||!UIx?.menuAt)return;
            const actions=$('.row-actions',article);
            if(actions&&row.record_type==='succession'&&!document.body.classList.contains('is-kiosk')&&window.LCNDA_EXT?.fiscDeces&&!actions.querySelector('[data-fd-digest]')){actions.insertAdjacentHTML('afterbegin',`<button class="button small secondary" type="button" data-fd-digest>🧾 ${escapeHtml(i18n('En faire une pièce'))}</button>`);actions.querySelector('[data-fd-digest]').addEventListener('click',()=>window.LCNDA_EXT.fiscDeces.fromDigest(row));}
            if(actions&&!document.body.classList.contains('is-kiosk')&&window.LCNDA_EXT?.archivesParlent&&!actions.querySelector('[data-apa-digest]')){actions.insertAdjacentHTML('afterbegin',`<button class="button small secondary" type="button" data-apa-digest>🗃 ${escapeHtml(i18n('Ce que cette ligne prouve'))}</button>`);actions.querySelector('[data-apa-digest]').addEventListener('click',()=>window.LCNDA_EXT.archivesParlent.fromDigest(row));}
            if(actions&&!actions.querySelector('[data-archive-digest-more]'))actions.insertAdjacentHTML('beforeend',`<button class="icon-button" type="button" data-archive-digest-more title="${escapeHtml(i18n('Plus d’actions'))}" aria-label="${escapeHtml(i18n('Plus d’actions'))}">⋯</button>`);
            actions?.querySelector('[data-archive-digest-more]')?.addEventListener('click',event=>UIx.menuAt(event.currentTarget,archiveDigestMenuItems(row)));
            article.addEventListener('contextmenu',event=>{if(event.target.closest('a,input,textarea,select,.archive-digest-people,.archive-digest-pages-summary'))return;UIx.contextMenu?.(event,archiveDigestMenuItems(row));});
        });
        $$('[data-unlink-archive-digest-media]').forEach(button=>button.addEventListener('click',async()=>{
            try{await api('unlink_archive_digest_media',{}, {method:'POST',body:{archive_digest_id:Number(button.dataset.archiveDigestId),media_id:Number(button.dataset.unlinkArchiveDigestMedia)}});toast('Média retiré du dépouillement.');await renderResearch();}catch(error){toast(error.message||'Retrait impossible.','error');}
        }));
        $$('[data-open-archive-digest-media]').forEach(button=>button.addEventListener('click',()=>{
            const id=Number(button.dataset.openArchiveDigestMedia);
            const media=rows.flatMap(row=>row.media||[]);
            const index=media.findIndex(item=>Number(item.id)===id);
            if(index>=0)openLightbox(media,index,true);
        }));
        $$('[data-open-archive-digest-page-media]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestId));
            const media=row?.media?.find(item=>Number(item.id)===Number(button.dataset.openArchiveDigestPageMedia));
            if(media)openLightbox([media],0,true);
        }));
        $$('[data-edit-archive-digest-page-media]').forEach(button=>button.addEventListener('click',()=>{
            const row=rows.find(item=>Number(item.id)===Number(button.dataset.archiveDigestId));
            const media=row?.media?.find(item=>Number(item.id)===Number(button.dataset.editArchiveDigestPageMedia));
            if(media)openLightbox([media],0,false);
        }));
        bindTableLinks();
    }

    function archiveDigestSavePayload(entry,pages){
        return {id:entry.id,place_id:entry.place_id||0,city_name:entry.city_name||'',city_alias:entry.city_alias||'',department:entry.department||'',region:entry.region||'',archive_service:entry.archive_service||'',archive_reference:entry.archive_reference||'',archive_url:entry.archive_url||'',year_text:entry.year_text||'',record_type:entry.record_type||'autre',template_key:entry.template_key||'standard',status:entry.status||'todo',searched:entry.searched||'',found:entry.found||'',notes:entry.notes||'',address:entry.address||'',household_number:entry.household_number||'',is_exhaustive:Number(entry.is_exhaustive)?1:0,exhaustive_note:entry.exhaustive_note||'',act_number:entry.act_number||'',page_number:entry.page_number||'',page_total:entry.page_total||'',pages_checked:entry.pages_checked||'',pages_without_info:entry.pages_without_info||'',pages_json:JSON.stringify(pages)};
    }
    async function saveArchiveDigestPages(entry,pages){
        return api('save_archive_digest',{}, {method:'POST',body:archiveDigestSavePayload(entry,pages)});
    }
    function openArchiveDigestPageDialog(entry,index=null){
        $('#archive-digest-page-dialog')?.remove();
        const pages=Array.isArray(entry.pages)?entry.pages.map(page=>({...page})):[];
        const current=index===null?{number:'',status:'checked',content_type:'acts',act_from:'',act_to:'',note:''}:pages[index];
        if(!current)return;
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal small-modal" id="archive-digest-page-dialog"><form id="archive-digest-page-form"><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>${index===null?'Ajouter une page / vue':'Modifier la page / vue'}</h2><p>${escapeHtml([entry.city_name||entry.place_name,entry.year_text,entry.archive_reference].filter(Boolean).join(' · '))}</p></div><button class="icon-button" type="button" data-close-archive-digest-page>×</button></div><div class="form-grid"><label>Page / vue<input name="number" value="${escapeHtml(current.number||'')}" placeholder="Ex : 42" required></label><label>Nature<select name="content_type"><option value="acts" ${current.content_type==='acts'?'selected':''}>Actes / informations</option><option value="empty" ${current.content_type==='empty'?'selected':''}>Page sans information</option><option value="cover" ${current.content_type==='cover'?'selected':''}>Couverture / index</option><option value="review" ${current.content_type==='review'?'selected':''}>À revoir</option><option value="other" ${current.content_type==='other'?'selected':''}>Autre</option></select></label><label>État<select name="status">${archiveDigestPageStatusOptions(current.status||'checked')}</select></label><label>N° d’acte, de<input name="act_from" value="${escapeHtml(current.act_from||'')}" placeholder="Ex : 18"></label><label>N° d’acte, à<input name="act_to" value="${escapeHtml(current.act_to||'')}" placeholder="Ex : 23"></label><label class="span-2">Texte / informations de la page<textarea name="note" rows="4" placeholder="Résumé, noms trouvés, couverture, lacune, piste…">${escapeHtml(current.note||'')}</textarea></label><div class="span-2 archive-digest-after-actions"><label class="archive-digest-add-person-after"><input type="checkbox" name="add_person_after"> Ajouter une personne après l’enregistrement</label><label class="archive-digest-add-person-after"><input type="checkbox" name="add_media_after"> Ajouter un média après l’enregistrement</label></div></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-archive-digest-page>Annuler</button><button class="button" type="submit">${index===null?'Ajouter la page':'Enregistrer'}</button></div></form></dialog>`);
        const dialog=$('#archive-digest-page-dialog'),form=$('#archive-digest-page-form',dialog);
        $$('[data-close-archive-digest-page]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
        form.addEventListener('submit',async event=>{event.preventDefault();const values=formObject(form);const addPersonAfter=Boolean(form.elements.add_person_after?.checked);const addMediaAfter=Boolean(form.elements.add_media_after?.checked);const page={number:values.number,status:values.status,content_type:values.content_type,act_from:values.act_from,act_to:values.act_to,note:values.note};if(index===null)pages.push(page);else pages[index]=page;try{await saveArchiveDigestPages(entry,pages);dialog.close();toast(index===null?'Page ajoutée.':'Page modifiée.');if(addPersonAfter||addMediaAfter){const refreshed=await api('archive_digest_search',{id:entry.id});await renderResearch();const saved=(refreshed.rows||[])[0];if(saved&&addMediaAfter)openArchiveDigestMediaDialog(saved,page.number);else if(saved&&addPersonAfter)openArchiveDigestPersonDialog(saved,null,page.number);}else await renderResearch();}catch(error){toast(error.message||'Enregistrement impossible.','error');}});
        dialog.addEventListener('close',()=>dialog.remove());
        dialog.showModal();
    }

    function openArchiveDigestCategoryOrderDialog(types){
        $('#archive-digest-category-order-dialog')?.remove();
        const keys=archiveDigestCategoryOrder(Object.keys(types));
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal small-modal" id="archive-digest-category-order-dialog"><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>Ordre des catégories</h2><p>Glisse les catégories pour choisir leur ordre dans chaque ville.</p></div><button class="icon-button" type="button" data-close-archive-digest-category-order>×</button></div><div class="order-list" id="archive-digest-category-order-list">${keys.map((key,index)=>`<div class="order-row" data-order-key="${escapeHtml(key)}"><span class="order-grip" draggable="true" aria-hidden="true">⠿</span><span class="order-number">${String(index+1).padStart(2,'0')}</span><b>${escapeHtml(archiveDigestLabel(types,key))}</b></div>`).join('')}</div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-archive-digest-category-order>Annuler</button><button class="button" type="button" data-save-archive-digest-category-order>Enregistrer l’ordre</button></div></dialog>`);
        const dialog=$('#archive-digest-category-order-dialog'),list=$('#archive-digest-category-order-list',dialog);
        setupDragOrder(list);
        $$('[data-close-archive-digest-category-order]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
        $('[data-save-archive-digest-category-order]',dialog).addEventListener('click',()=>{localStorage.setItem('genealogie-archive-digest-category-order',JSON.stringify($$('.order-row',list).map(row=>row.dataset.orderKey)));dialog.close();toast('Ordre des catégories enregistré.');renderResearch();});
        dialog.addEventListener('close',()=>dialog.remove());
        dialog.showModal();
    }

    function archiveDigestCsvTemplate(){
        return 'ville;commune_liee;departement;region;archives;cote;lien_archive;periode;type_acte;modele;etat;ce_que_je_cherche;ce_que_j_ai_trouve;annotation;prenom;nom;page;adresse;foyer;age;profession\nVulaines-sur-Seine;;Seine-et-Marne;Ile-de-France;AD 77;6 M 24;https://archives.example;1921;recensement;recensement;a_faire;Famille Martin;;;Jean;Martin;42;Rue de la Mairie;12;42 ans;Cultivateur';
    }
    const ARCHIVE_DIGEST_CSV_COLUMNS=['ville','commune','commune_liee','ville_liee','departement','region','archives','service','cote','registre','lien_archive','url','periode','annee','ce_que_je_cherche','cherche','ce_que_j_ai_trouve','trouve','annotation','note','prenom','nom','nom_releve'];
    function parseDelimitedCsv(text){
        const delimiter=(text.match(/;/g)||[]).length>=(text.match(/,/g)||[]).length?';':',';
        const rows=[];let row=[],cell='',quoted=false;
        for(let index=0;index<text.length;index++){
            const char=text[index],next=text[index+1];
            if(char==='"'&&quoted&&next==='"'){cell+='"';index++;continue;}
            if(char==='"'){quoted=!quoted;continue;}
            if(char===delimiter&&!quoted){row.push(cell.trim());cell='';continue;}
            if((char==='\n'||char==='\r')&&!quoted){if(char==='\r'&&next==='\n')index++;row.push(cell.trim());if(row.some(value=>value!==''))rows.push(row);row=[];cell='';continue;}
            cell+=char;
        }
        row.push(cell.trim());if(row.some(value=>value!==''))rows.push(row);
        if(rows.length<2)return [];
        const normalize=value=>String(value||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'');
        const headers=rows.shift().map(normalize);
        return rows.map(cells=>Object.fromEntries(headers.map((header,index)=>[header,cells[index]||'']))).filter(row=>Object.values(row).some(Boolean));
    }
    function archiveDigestCsvType(value){
        const normalized=String(value||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]+/g,'_').replace(/^_|_$/g,'');
        const aliases={table_decennale:'table_decennale',table_decennale_:'table_decennale',table:'table_decennale',mariage:'mariage',naissance:'naissance',deces:'deces',bapteme:'bapteme',succession:'succession',recensement:'recensement',prison:'prison',fiche_militaire:'fiche_militaire',liste_prisonnier:'liste_prisonnier'};
        return aliases[normalized]||'autre';
    }
    function archiveDigestCsvStatus(value){
        const normalized=String(value||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]+/g,'_').replace(/^_|_$/g,'');
        return ({termine:'done',fini:'done',a_revoir:'review',doute:'doubt',priorite:'priority',a_faire_en_priorite:'priority',plus_tard:'later',a_faire:'todo'})[normalized]||'todo';
    }
    function archiveDigestCsvTemplateKey(value,type){
        const normalized=String(value||'').toLocaleLowerCase('fr').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z]+/g,'_').replace(/^_|_$/g,'');
        if(ARCHIVE_DIGEST_TEMPLATES[normalized])return normalized;
        if(type==='recensement')return 'census';
        if(['fiche_militaire','prison','liste_prisonnier'].includes(type))return 'military';
        if(type==='succession')return 'notarial';
        if(type==='table_decennale')return 'table';
        if(['naissance','mariage','deces','bapteme'].includes(type))return 'civil';
        return 'standard';
    }
    function openArchiveDigestCsvDialog(){
        $('#archive-digest-csv-dialog')?.remove();
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal small-modal" id="archive-digest-csv-dialog"><form id="archive-digest-csv-form" data-k-import><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>Importer un tableur CSV</h2><p>Une ligne crée un suivi de registre. Les colonnes prénom et nom sont facultatives et ajoutent une personne relevée.</p></div><button class="icon-button" type="button" data-close-archive-digest-csv>×</button></div><div class="csv-import-help"><b>Colonnes reconnues</b><p>ville, commune_liee, departement, region, archives, cote, lien_archive, periode, type_acte, modele, etat, ce_que_je_cherche, ce_que_j_ai_trouve, annotation, prenom, nom, page, adresse, foyer, age, profession.</p><button class="button small secondary" type="button" data-download-archive-digest-csv> Télécharger le modèle CSV</button></div><label>Fichier CSV<input name="file" type="file" accept=".csv,text/csv" required></label><p class="csv-import-status" data-archive-digest-csv-status></p><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-archive-digest-csv>Annuler</button><button class="button" type="submit">Importer les lignes</button></div></form></dialog>`);
        const dialog=$('#archive-digest-csv-dialog'),form=$('#archive-digest-csv-form',dialog),status=$('[data-archive-digest-csv-status]',dialog);
        const close=()=>dialog.close();
        $$('[data-close-archive-digest-csv]',dialog).forEach(button=>button.addEventListener('click',close));
        $('[data-download-archive-digest-csv]',dialog).addEventListener('click',()=>{const blob=new Blob([archiveDigestCsvTemplate()],{type:'text/csv;charset=utf-8'});const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='modele-depouillement.csv';link.click();URL.revokeObjectURL(link.href);});
        form.addEventListener('submit',async event=>{
            event.preventDefault();const file=form.elements.file.files?.[0];if(!file)return;
            // les accents d'un CSV d'Excel (Windows-1252, UTF-16) ; une ligne sans aucune colonne du modèle (autre tableau, image…) n'est pas un dépouillement
            const all=parseDelimitedCsv(window.LCNDA_SHEET?.decodeBytes?window.LCNDA_SHEET.decodeBytes(await file.arrayBuffer()).text:await file.text()),rows=all.filter(item=>ARCHIVE_DIGEST_CSV_COLUMNS.some(name=>item[name]));
            if(!rows.length){status.textContent=i18n('Aucune ligne exploitable trouvée.');return;}
            form.querySelector('button[type="submit"]').disabled=true;let imported=0,people=0,failed=all.length-rows.length;const ids=[];
            for(const item of rows){
                try{
                    const type=archiveDigestCsvType(item.type_acte||item.type||'');
                    const payload={city_name:item.ville||item.commune||'',city_alias:item.commune_liee||item.ville_liee||'',department:item.departement||'',region:item.region||'',archive_service:item.archives||item.service||'',archive_reference:item.cote||item.registre||'',archive_url:item.lien_archive||item.url||'',year_text:item.periode||item.annee||'',record_type:type,template_key:archiveDigestCsvTemplateKey(item.modele||'',type),status:archiveDigestCsvStatus(item.etat||''),searched:item.ce_que_je_cherche||item.cherche||'',found:item.ce_que_j_ai_trouve||item.trouve||'',notes:item.annotation||item.note||'',pages_json:'[]'};
                    const saved=await api('save_archive_digest',{}, {method:'POST',body:payload}); imported++;if(saved.result?.id)ids.push(saved.result.id);
                    if((item.prenom||item.nom||item.nom_releve)&&saved.result?.id){await api('save_archive_digest_person',{}, {method:'POST',body:{archive_digest_id:saved.result.id,first_name:item.prenom||'',last_name:item.nom||item.nom_releve||'',page_number:item.page||'',address:item.adresse||'',household_key:item.foyer||'',age_text:item.age||'',occupation:item.profession||''}});people++;}
                }catch(_){failed++;}
                status.textContent=i18n(failed?'Import : {done}/{total}, {people}, {failed}.':'Import : {done}/{total}, {people}.',{done:imported,total:plural(rows.length,'suivi'),people:plural(people,'personne relevée','personnes relevées'),failed:failed?plural(failed,'ligne ignorée','lignes ignorées'):''});
            }
            dialog.close();await renderResearch();const message=plural(imported,'dépouillement importé','dépouillements importés')+'.';
            if(!ids.length)return toast(message);
            window.LCNDA_APP.undoToast(message,{undo:async()=>{for(const id of ids)await api('ro_digest_trash',{}, {method:'POST',body:{id}});if(state.module==='recherche'&&state.researchKind==='archive_digest')await renderResearch();}});
        });
        dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
    }
    function archiveDigestEntryOptions(rows,selected=0){
        return `<option value="">Aucun suivi précis</option>${rows.map(row=>`<option value="${row.id}" ${Number(selected)===Number(row.id)?'selected':''}>${escapeHtml([row.record_type&&archiveDigestLabel({table_decennale:'Table décennale',mariage:'Mariage',naissance:'Naissance',deces:'Décès',bapteme:'Baptême',succession:'Succession',recensement:'Recensement',prison:'Prison',fiche_militaire:'Fiche militaire',liste_prisonnier:'Liste prisonnier',autre:'Autre'},row.record_type),row.year_text,row.city_alias||row.city_name||row.place_name,row.archive_reference].filter(Boolean).join(' · '))}</option>`).join('')}`;
    }
    async function openArchiveDigestAuxiliaryDialog(mode,rows=[]){
        const auxiliary=await api('archive_digest_auxiliary');
        const isGap=mode==='gaps',items=isGap?(auxiliary.gaps||[]):(auxiliary.requests||[]),types=isGap?(auxiliary.gap_types||{}):(auxiliary.request_types||{}),statuses=isGap?{open:'Ouverte',closed:'Résolue'}:(auxiliary.request_statuses||{});
        const id=`archive-digest-${isGap?'gaps':'requests'}-dialog`; $(`#${id}`)?.remove();
        const itemHtml=item=>isGap?`<article class="archive-digest-aux-row" data-lio2-row="gap:${Number(item.id)}"><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml([types[item.gap_type],item.period_text,archiveDigestReferenceText(item)].filter(Boolean).join(' · '))}</p>${item.notes?`<small>${escapeHtml(item.notes)}</small>`:''}<div class="lio2-host" data-lio2-host="gap:${Number(item.id)}"></div></div><span class="status-badge">${escapeHtml(statuses[item.status]||item.status)}</span><div>${item.url?`${window.LCNDA_UI.extLink(safeUrl(item.url), '', {cls: 'button small secondary'})}`:''}<button class="icon-button danger" type="button" data-archive-aux-delete="${item.id}">×</button></div></article>`:`<article class="archive-digest-aux-row" data-lio2-row="request:${Number(item.id)}"><div><strong>${escapeHtml(item.title)}</strong><p>${escapeHtml([types[item.request_type],archiveDigestReferenceText(item),item.due_at&&i18n('pour le {date}',{date:item.due_at})].filter(Boolean).join(' · '))}</p>${item.notes?`<small>${escapeHtml(item.notes)}</small>`:''}<div class="lio2-host" data-lio2-host="request:${Number(item.id)}"></div></div><span class="status-badge">${escapeHtml(statuses[item.status]||item.status)}</span><div>${item.url?`${window.LCNDA_UI.extLink(safeUrl(item.url), '', {cls: 'button small secondary'})}`:''}<button class="icon-button danger" type="button" data-archive-aux-delete="${item.id}">×</button></div></article>`;
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal archive-digest-aux-dialog" id="${id}"><form id="${id}-form"><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>${isGap?'Lacunes d’archives':'Actes à commander ou consulter'}</h2><p>${isGap?'Registres détruits, périodes absentes ou documents non numérisés.':'Liste de travail indépendante pour les actes à commander, consulter en salle ou faire reproduire.'}</p></div><button class="icon-button" type="button" data-close-archive-aux>×</button></div><section class="archive-digest-aux-form"><div class="form-grid"><label>Type<select name="${isGap?'gap_type':'request_type'}">${Object.entries(types).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label><label>État<select name="status">${Object.entries(statuses).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label><label class="span-2">Suivi de registre lié<select name="archive_digest_id">${archiveDigestEntryOptions(rows)}</select></label><label class="span-2">Intitulé<input name="title" required placeholder="${isGap?'Ex : Registre de naissances détruit':'Ex : Commander la copie de l’acte n°18'}"></label>${isGap?`<label>Période concernée<input name="period_text" placeholder="Ex : 1871-1872"></label>`:`<label>Date souhaitée<input name="due_at" type="date"></label><label>Archives / service<input name="archive_service" placeholder="AD, mairie…"></label><label>Cote / référence<input name="archive_reference" placeholder="3 E 123, vue 42…"></label>`}<label class="span-2">Lien direct<input name="url" type="url" placeholder="https://archives…"></label><label class="span-2">${i18n('Note')}<textarea name="notes" rows="3" placeholder="Détail, réponse des archives, raison de la lacune…"></textarea></label></div><div class="modal-actions"><span class="spacer"></span><button class="button" type="submit">Ajouter</button></div></section></form><section class="archive-digest-aux-list"><h3>${plural(items.length, 'élément')}</h3>${items.length?items.map(itemHtml).join(''):empty(isGap?'Aucune lacune signalée.':'Aucun acte à commander ou consulter.')}</section></dialog>`);
        const dialog=$(`#${id}`),form=$(`#${id}-form`,dialog);$$('[data-close-archive-aux]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
        if(!isGap)window.LCNDA_EXT?.journal?.bindAlready(form,()=>({reference:form.elements.archive_reference?.value||'',service:form.elements.archive_service?.value||'',exclude_kind:'request',linked_digest:form.elements.archive_digest_id?.value||0}),{after:$('.form-grid',form)});
        form.addEventListener('submit',async event=>{event.preventDefault();try{await api(isGap?'save_archive_digest_gap':'save_archive_digest_request',{}, {method:'POST',body:formObject(form)});toast(isGap?'Lacune ajoutée.':'Acte ajouté à la liste.');dialog.close();openArchiveDigestAuxiliaryDialog(mode,rows);}catch(error){toast(error.message||'Enregistrement impossible.','error');}});
        $$('[data-archive-aux-delete]',dialog).forEach(button=>button.addEventListener('click',()=>trashDigestRow(isGap?'archive_digest_gaps':'archive_digest_requests',Number(button.dataset.archiveAuxDelete),isGap?'Lacune supprimée':'Acte à commander supprimé',async()=>{if(dialog.open){dialog.close();}await openArchiveDigestAuxiliaryDialog(mode,rows);})));
        dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
        return dialog;
    }
    (window.LCNDA_EXT=window.LCNDA_EXT||{}).openArchiveAux=mode=>openArchiveDigestAuxiliaryDialog(mode==='gaps'?'gaps':'requests',[]); // 🔗 « ↗ » d'une demande ou d'une lacune, d'où qu'on vienne (app-liens-outils2.js)
    function archiveDigestReferenceText(item){return [item.place_name||item.city_name||item.city_alias,item.year_text,item.archive_reference||item.linked_archive_reference].filter(Boolean).join(' · ');}
    function openArchiveDigestIndexDialog(rows){
        $('#archive-digest-index-dialog')?.remove();
        const ordered=[...rows].sort((a,b)=>[a.archive_service,a.archive_reference,a.city_name,a.year_text].join(' ').localeCompare([b.archive_service,b.archive_reference,b.city_name,b.year_text].join(' '),'fr'));
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal archive-digest-aux-dialog" id="archive-digest-index-dialog"><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>Index des cotes consultées</h2><p>${plural(ordered.length,'cote ou registre déjà suivis dans cette sélection.','cotes ou registres déjà suivis dans cette sélection.')}</p></div><button class="icon-button" type="button" data-close-archive-digest-index>×</button></div><div class="archive-digest-aux-list">${ordered.length?ordered.map(row=>`<article class="archive-digest-aux-row"><div><strong>${escapeHtml(row.archive_reference||'Sans cote')}</strong><p>${escapeHtml([row.archive_service,row.year_text,row.city_alias||row.city_name||row.place_name,archiveDigestLabel({table_decennale:'Table décennale',mariage:'Mariage',naissance:'Naissance',deces:'Décès',bapteme:'Baptême',succession:'Succession',recensement:'Recensement',prison:'Prison',fiche_militaire:'Fiche militaire',liste_prisonnier:'Liste prisonnier',autre:'Autre'},row.record_type)].filter(Boolean).join(' · '))}</p></div><span class="status-badge">${escapeHtml(archiveDigestLabel({todo:'À faire',done:'Terminé',review:'À revoir',doubt:'Doute',priority:'Priorité',later:'Plus tard'},row.status))}</span><div>${row.archive_url?`${window.LCNDA_UI.extLink(safeUrl(row.archive_url), '', {cls: 'button small secondary'})}`:''}<button class="button small secondary" type="button" data-index-open-digest="${row.id}">Voir</button></div></article>`).join(''):empty('Aucune cote dans cette sélection.',{icon:'🗄️'})}</div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-archive-digest-index>Fermer</button></div></dialog>`);
        const dialog=$('#archive-digest-index-dialog');$$('[data-close-archive-digest-index]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));$$('[data-index-open-digest]',dialog).forEach(button=>button.addEventListener('click',()=>{dialog.close();state.archiveDigestEditId=Number(button.dataset.indexOpenDigest);state.archiveDigestAdding=true;renderResearch();}));dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
    }

    async function openArchiveDigestTranscriptionDialog(entry){
        $('#archive-digest-transcription-dialog')?.remove();
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal archive-digest-transcription-dialog" id="archive-digest-transcription-dialog"><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>Transcription ligne à ligne</h2><p>${escapeHtml([entry.city_name||entry.place_name,entry.record_type,entry.year_text,entry.archive_reference].filter(Boolean).join(' · '))}</p></div><button class="icon-button" type="button" data-close-archive-transcription>×</button></div><div data-archive-transcription-content></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-archive-transcription>Fermer</button></div></dialog>`);
        const dialog=$('#archive-digest-transcription-dialog');$$('[data-close-archive-transcription]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
        const refresh=async()=>{const data=await api('archive_digest_transcriptions',{id:entry.id});renderArchiveDigestTranscription(dialog,data,refresh);};
        dialog.addEventListener('close',()=>dialog.remove());dialog.showModal();
        try{await refresh();}catch(error){$('[data-archive-transcription-content]',dialog).innerHTML=empty(error.message||'Chargement impossible.');}
    }
    function archiveDigestMediaImageUrl(media){return media?.filename?`media/${encodeURIComponent(media.filename)}`:'';}
    function archiveDigestLineZone(line){try{return line.zone_json?JSON.parse(line.zone_json):null;}catch(_){return null;}}
    function archiveDigestVersionOptions(versions){return versions.map(version=>`<option value="${version.id}">${escapeHtml(version.title||`Version ${version.id}`)}</option>`).join('');}
    function renderArchiveDigestTranscription(dialog,data,refresh){
        const root=$('[data-archive-transcription-content]',dialog),images=(data.media||[]).filter(media=>normalizedMediaType(media)==='image'),lines=data.lines||[],versions=data.versions||[];
        root.innerHTML=`<div class="archive-transcription-layout"><section class="archive-transcription-editor"><form data-archive-transcription-form><input type="hidden" name="archive_digest_id" value="${data.entry.id}"><input type="hidden" name="zone_json" value=""><div class="form-grid"><label>Média image<select name="media_id" data-archive-transcription-media><option value="">Aucun média / transcription libre</option>${images.map(media=>`<option value="${media.id}">${escapeHtml(media.title||media.filename||i18n('Média #{id}',{id:String(media.id)}))}</option>`).join('')}</select></label><label>Page / vue<input name="page_number" placeholder="Ex : 42"></label><label>Ligne n°<input name="line_number" type="number" min="1" value="${lines.length+1}"></label><label class="span-2">Texte de la ligne<textarea name="content" rows="3" required placeholder="Transcris ici une ligne ou un passage du registre…"></textarea></label></div><div class="archive-transcription-zone" data-archive-transcription-zone><div class="archive-transcription-zone-empty">Choisis une image pour relier la transcription à une zone.</div></div><p class="cell-muted">Trace un rectangle sur l’image si la ligne est visible sur le document.</p><div class="modal-actions"><span class="spacer"></span><button class="button" type="submit">Ajouter la ligne</button></div></form></section><section class="archive-transcription-lines"><div class="archive-transcription-lines-head"><div><h3>Lignes relevées</h3><p>${plural(lines.length, 'ligne')}</p></div><button class="button small secondary" type="button" data-archive-transcription-snapshot ${lines.length?'':'disabled'}>Créer une version</button></div>${lines.length?lines.map(line=>{const zone=archiveDigestLineZone(line);return `<article class="archive-transcription-line"><div><strong>${escapeHtml([line.page_number&&`Page ${line.page_number}`,line.line_number&&`Ligne ${line.line_number}`].filter(Boolean).join(' · ')||'Ligne')}</strong><p>${escapeHtml(line.content)}</p><small>${escapeHtml(line.media_title||'Sans média')}${zone?' · '+i18n('zone liée'):''}</small></div><div>${zone?`<button class="button small secondary" type="button" data-archive-transcription-focus="${line.media_id||0}" data-zone="${escapeHtml(line.zone_json||'')}">Voir la zone</button>`:''}<button class="icon-button danger" type="button" data-archive-transcription-line-delete="${line.id}" title="Retirer la ligne">×</button></div></article>`;}).join(''):empty('Aucune ligne relevée pour l’instant',{icon:'✍️'})}</section></div><section class="archive-transcription-compare"><div><span class="eyebrow">VERSIONS</span><h3>Comparer deux versions</h3><p>Les versions sont des instantanés de la transcription, utiles pour relire une correction.</p></div>${versions.length>1?`<div class="archive-transcription-version-controls"><select data-archive-transcription-version-a>${archiveDigestVersionOptions(versions)}</select><select data-archive-transcription-version-b>${archiveDigestVersionOptions(versions.slice(1))}</select><button class="button secondary" type="button" data-archive-transcription-compare>Comparer</button></div><div data-archive-transcription-comparison></div>`:'<p class="cell-muted">Crée au moins deux versions pour comparer les modifications.</p>'}</section>`;
        const form=$('[data-archive-transcription-form]',root),mediaSelect=$('[data-archive-transcription-media]',form),zoneBox=$('[data-archive-transcription-zone]',form);
        const draw=zone=>renderArchiveDigestZone(zoneBox,images.find(media=>Number(media.id)===Number(mediaSelect.value)),zone,form.elements.zone_json);
        mediaSelect.addEventListener('change',()=>draw(null)); draw(null);
        form.addEventListener('submit',async event=>{event.preventDefault();try{await api('save_archive_digest_transcription_line',{}, {method:'POST',body:formObject(form)});toast('Ligne ajoutée.');await refresh();}catch(error){toast(error.message||'Enregistrement impossible.','error');}});
        $$('[data-archive-transcription-line-delete]',root).forEach(button=>button.addEventListener('click',()=>trashDigestRow('archive_digest_transcription_lines',Number(button.dataset.archiveTranscriptionLineDelete),'Ligne de transcription supprimée',async()=>{if(dialog.isConnected)await refresh();})));
        $$('[data-archive-transcription-focus]',root).forEach(button=>button.addEventListener('click',()=>{mediaSelect.value=button.dataset.archiveTranscriptionFocus||'';draw(archiveDigestLineZone({zone_json:button.dataset.zone||''}));zoneBox.scrollIntoView({behavior:'smooth',block:'center'});}));
        $('[data-archive-transcription-snapshot]',root)?.addEventListener('click',async()=>{const title=await askText({title:'Enregistrer une version',message:'Nom de cette version (facultatif) :',okLabel:'Enregistrer'});if(title===null)return;try{await api('save_archive_digest_transcription_version',{}, {method:'POST',body:{archive_digest_id:data.entry.id,title}});toast('Version enregistrée.');await refresh();}catch(error){toast(error.message||'Version impossible.','error');}});
        $('[data-archive-transcription-compare]',root)?.addEventListener('click',()=>{const a=versions.find(version=>Number(version.id)===Number($('[data-archive-transcription-version-a]',root)?.value)),b=versions.find(version=>Number(version.id)===Number($('[data-archive-transcription-version-b]',root)?.value));const target=$('[data-archive-transcription-comparison]',root);if(target&&a&&b)target.innerHTML=archiveDigestTranscriptionDiff(a,b);});
    }
    function renderArchiveDigestZone(box,media,initialZone,hidden){
        if(!media){box.innerHTML='<div class="archive-transcription-zone-empty">Choisis une image pour relier la transcription à une zone.</div>';if(hidden)hidden.value='';return;}
        const zone=initialZone&&initialZone.width?initialZone:null;
        box.innerHTML=`<div class="archive-transcription-canvas"><img src="${archiveDigestMediaImageUrl(media)}" alt="${escapeHtml(media.title||'Document')}">${zone?`<span class="archive-transcription-selection" style="left:${zone.x}%;top:${zone.y}%;width:${zone.width}%;height:${zone.height}%"></span>`:''}</div>`;
        if(hidden)hidden.value=zone?JSON.stringify(zone):'';
        const canvas=$('.archive-transcription-canvas',box);let start=null;
        canvas.addEventListener('pointerdown',event=>{event.preventDefault();const rect=canvas.getBoundingClientRect();start={x:Math.max(0,Math.min(100,(event.clientX-rect.left)*100/rect.width)),y:Math.max(0,Math.min(100,(event.clientY-rect.top)*100/rect.height))};canvas.setPointerCapture?.(event.pointerId);});
        canvas.addEventListener('pointerup',event=>{if(!start)return;const rect=canvas.getBoundingClientRect(),end={x:Math.max(0,Math.min(100,(event.clientX-rect.left)*100/rect.width)),y:Math.max(0,Math.min(100,(event.clientY-rect.top)*100/rect.height))};const next={x:Math.min(start.x,end.x),y:Math.min(start.y,end.y),width:Math.abs(end.x-start.x),height:Math.abs(end.y-start.y)};start=null;if(next.width<1||next.height<1)return;renderArchiveDigestZone(box,media,next,hidden);});
    }
    function archiveDigestTranscriptionDiff(a,b){
        let left=[],right=[];try{left=JSON.parse(a.lines_json||'[]');right=JSON.parse(b.lines_json||'[]');}catch(_){}
        const count=Math.max(left.length,right.length);return `<div class="archive-transcription-diff"><h4>${escapeHtml(a.title)} / ${escapeHtml(b.title)}</h4>${Array.from({length:count},(_,index)=>{const before=left[index]?.content||'',after=right[index]?.content||'';const same=before===after;return `<div class="${same?'is-same':'is-changed'}"><span>${index+1}</span><p>${same?escapeHtml(after):`<del>${escapeHtml(before||'—')}</del><ins>${escapeHtml(after||'—')}</ins>`}</p></div>`;}).join('')}</div>`;}

    function openArchiveDigestPersonDialog(entry,member=null,pageNumber=''){
        $('#archive-digest-person-dialog')?.remove();
        const current=member||{};
        const initialMode=current.person_id?'existing':'manual';
        const pageOptions=(entry.pages||[]).map(page=>`<option value="${escapeHtml(page.number||'')}">`).join('');
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal" id="archive-digest-person-dialog"><form id="archive-digest-person-form"><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>${member?'Modifier une personne relevée':pageNumber?`Ajouter une personne - page ${escapeHtml(pageNumber)}`:'Ajouter une personne relevée'}</h2><p>${escapeHtml([entry.city_name||entry.place_name,entry.record_type,entry.year_text].filter(Boolean).join(' · '))}</p></div><button class="icon-button" type="button" data-close-archive-digest-person>×</button></div><input type="hidden" name="id" value="${escapeHtml(String(current.id||''))}"><input type="hidden" name="archive_digest_id" value="${entry.id}"><input type="hidden" name="person_id" value="${escapeHtml(String(current.person_id||''))}"><div class="form-grid"><label>Ajouter comme<select name="person_mode"><option value="manual" ${initialMode==='manual'?'selected':''}>Nom relevé seulement</option><option value="existing" ${initialMode==='existing'?'selected':''}>Relier à une personne existante</option><option value="create">Créer une nouvelle personne</option></select></label><label>Page / vue associée<input name="page_number" list="archive-digest-pages-options" value="${escapeHtml(current.page_number||pageNumber||'')}" placeholder="Ex : 42"><datalist id="archive-digest-pages-options">${pageOptions}</datalist></label><label class="span-2" data-archive-person-existing ${initialMode==='existing'?'':'hidden'}>Rechercher la personne existante<input name="person_search" autocomplete="off" placeholder="Tape un prénom ou un nom"><div class="relation-results" data-archive-person-results></div><small data-archive-person-selected>${current.person_id?i18n('Personne liée : {name}',{name:escapeHtml(current.person_name||'')}):''}</small></label><label>Prénom<input name="first_name" value="${escapeHtml(current.first_name||'')}"></label><label>${SENS('Nom', 'surname')}<input name="last_name" value="${escapeHtml(current.last_name||'')}"></label><label class="span-2">Adresse complète / n° et rue<input name="address" value="${escapeHtml(current.address||'')}" placeholder="Ex : 12 rue des Vignes, hameau de la Gare…"></label><label>Foyer / groupe<input name="household_key" value="${escapeHtml(current.household_key||'')}" placeholder="Ex : foyer 12"></label><label>Âge / année de naissance<input name="age_text" value="${escapeHtml(current.age_text||'')}" placeholder="42 ans, né en 1841…"></label><label>Lieu de naissance<input name="birth_place" value="${escapeHtml(current.birth_place||'')}"></label><label>Profession<input name="occupation" value="${escapeHtml(current.occupation||'')}"></label><label>Employeur / entreprise<input name="employer" value="${escapeHtml(current.employer||'')}"></label><label>Position dans le foyer<input name="household_position" value="${escapeHtml(current.household_position||'')}" placeholder="chef, épouse, fils…"></label><label>Situation personnelle<input name="personal_status" value="${escapeHtml(current.personal_status||'')}" placeholder="marié, veuve…"></label><label>Nationalité<input name="nationality" value="${escapeHtml(current.nationality||'')}"></label><label class="span-2">Informations supplémentaires<textarea name="extra_info" rows="3" placeholder="Tout détail relevé dans le registre…">${escapeHtml(current.extra_info||'')}</textarea></label><label class="span-2">${i18n('Note')}<textarea name="notes" rows="3" placeholder="Hypothèse, rapprochement, à vérifier…">${escapeHtml(current.notes||'')}</textarea></label></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-archive-digest-person>Annuler</button><button class="button" type="submit">${member?'Enregistrer':'Ajouter la personne'}</button></div></form></dialog>`);
        const dialog=$('#archive-digest-person-dialog'),form=$('#archive-digest-person-form',dialog),mode=form.elements.person_mode,existing=$('[data-archive-person-existing]',form),results=$('[data-archive-person-results]',form),selected=$('[data-archive-person-selected]',form);
        const sync=()=>{existing.hidden=mode.value!=='existing';if(mode.value!=='existing'){form.elements.person_id.value='';selected.textContent='';results.innerHTML='';}};
        mode.addEventListener('change',sync);
        form.elements.person_search.addEventListener('input',debounce(async()=>{const q=form.elements.person_search.value.trim();if(q.length<2){results.innerHTML='';return;}try{const data=await api('people',{q,limit:12});results.innerHTML=(data.people||[]).map(person=>`<button class="relation-result" type="button" data-archive-person-candidate="${person.id}" data-first="${escapeHtml(person.first_name||'')}" data-last="${escapeHtml(person.last_name||'')}" data-name="${escapeHtml(personName(person))}"><strong>${escapeHtml(personName(person))}</strong><small>${escapeHtml(relationYears(person))}</small></button>`).join('')||'<p>Aucune personne trouvée.</p>';}catch(error){results.innerHTML=`<p>${escapeHtml(error.message||'Recherche indisponible.')}</p>`;}},220));
        results.addEventListener('click',event=>{const button=event.target.closest('[data-archive-person-candidate]');if(!button)return;form.elements.person_id.value=button.dataset.archivePersonCandidate;form.elements.first_name.value=button.dataset.first||'';form.elements.last_name.value=button.dataset.last||'';form.elements.person_search.value=button.dataset.name||'';selected.textContent=i18n('Personne liée : {name}',{name:button.dataset.name||''});results.innerHTML='';});
        $$('[data-close-archive-digest-person]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
        form.addEventListener('submit',async event=>{event.preventDefault();try{await api('save_archive_digest_person',{}, {method:'POST',body:formObject(form)});dialog.close();toast(member?'Personne relevée modifiée.':'Personne relevée ajoutée.');await renderResearch();}catch(error){toast(error.message||'Enregistrement impossible.','error');}});
        dialog.addEventListener('close',()=>dialog.remove());
        dialog.showModal();
    }

    function setupArchiveDigestEntryPlacePicker(form){
        const field=form?.querySelector('[data-archive-digest-place]');if(!field||field.dataset.pkBound)return;field.dataset.pkBound='1';
        field.addEventListener('picker-change',event=>{const it=event.detail.item;form.elements.place_id.value=String(it&&!it.free?Number(it.id):0);form.elements.city_name.value=it?(it.free?it.title:(it.name||it.title)):'';
            const dept=form.elements.department,region=form.elements.region;
            if(it&&!it.free){if(dept&&!dept.value)dept.value=it.county||'';if(region&&!region.value)region.value=it.state_name||'';}});
    }

    function openArchiveDigestMediaDialog(row,pageNumber=''){
        $('#archive-digest-media-dialog')?.remove();
        const savedPages=Array.isArray(row.pages)?row.pages:[];
        const pageNumbers=[...new Set([
            ...savedPages.map(page=>String(page.number||'').trim()),
            ...(row.people||[]).map(person=>String(person.page_number||'').trim()),
            ...(row.media||[]).map(media=>String(media.archive_page_number||'').trim())
        ].filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr',{numeric:true}));
        const pageOptions=`<option value="">Non rattaché à une page</option>${pageNumbers.map(number=>`<option value="${escapeHtml(number)}" ${String(number)===String(pageNumber||'')?'selected':''}>Page / vue ${escapeHtml(number)}</option>`).join('')}`;
        document.body.insertAdjacentHTML('beforeend',`<dialog class="modal small-modal" id="archive-digest-media-dialog"><form id="archive-digest-media-form"><div class="modal-head"><div><span class="eyebrow">DÉPOUILLEMENT D’ARCHIVE</span><h2>Ajouter un média</h2><p>${escapeHtml([row.city_name||row.place_name,row.archive_reference].filter(Boolean).join(' · ')||'Registre')}</p></div><button class="icon-button" type="button" data-close-archive-digest-media>×</button></div><div class="form-grid one-column"><label>Page / vue liée<select name="page_number">${pageOptions}</select></label><label>Ajouter<select name="mode"><option value="new">Un nouveau fichier</option><option value="existing">Un média existant</option></select></label><div data-archive-digest-new-media><label>Titre<input name="title" placeholder="Ex : Table décennale 1803-1812, vue 42"></label><label>Fichier(s)<input name="files[]" type="file" multiple accept="image/*,.pdf,audio/*,video/*"></label></div><div data-archive-digest-existing-media hidden><span class="pk-lab">Un média existant</span>${window.LCNDA_PICKER?.mediaField?window.LCNDA_PICKER.mediaField({name:'media_id',types:['image','document','audio','video'],eyebrow:'DÉPOUILLEMENT D’ARCHIVE',title:'Choisir un média existant',okLabel:'Prendre ce média',allowImport:false}):'<input type="hidden" name="media_id">'}</div></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-archive-digest-media>Annuler</button><button class="button" type="submit" data-archive-digest-media-submit>Importer</button></div></form></dialog>`);
        const dialog=$('#archive-digest-media-dialog'),form=$('#archive-digest-media-form',document);
        const mode=form.elements.mode,newMedia=$('[data-archive-digest-new-media]',dialog),existingMedia=$('[data-archive-digest-existing-media]',dialog),submit=$('[data-archive-digest-media-submit]',dialog);
        const syncMode=()=>{const isExisting=mode.value==='existing';newMedia.hidden=isExisting;existingMedia.hidden=!isExisting;submit.textContent=isExisting?'Ajouter le média':'Importer';};
        mode.addEventListener('change',syncMode);syncMode();
        $$('[data-close-archive-digest-media]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
        // « Un média existant » : la fenêtre unique des médias (champ mediaField, valeur dans media_id)
        form.addEventListener('submit',async event=>{
            event.preventDefault();
            if(mode.value==='existing'){
                const mediaId=Number(form.elements.media_id.value||0);
                if(!mediaId)return window.LCNDA_UI.fail(form.elements.media_id, 'Choisis un média existant.');
                try{
                    await api('link_archive_digest_media',{}, {method:'POST',body:{archive_digest_id:row.id,media_id:mediaId,page_number:form.elements.page_number.value||''}});
                    dialog.close();toast('Média lié au dépouillement.');await renderResearch();
                }catch(error){toast(error.message||'Ajout impossible.','error');}
                return;
            }
            const files=[...(form.elements['files[]'].files||[])];
            if(!files.length)return window.LCNDA_UI.fail(form.elements['files[]'], 'Choisis au moins un fichier.');
            const fd=new FormData(form);
            fd.append('archive_digest_id',String(row.id));
            fd.append('archive_digest_page_number',form.elements.page_number.value||'');
            fd.append('csrf',state.csrf);
            const response=await fetch('upload.php',{method:'POST',body:fd});
            const data=await response.json().catch(()=>({error:'Réponse illisible'}));
            if(!response.ok||data.error){toast(data.error||'Import impossible','error');return;}
            dialog.close();
            toast(plural(data.media?.length||0,'média ajouté','médias ajoutés')+'.');
            await renderResearch();
        });
        dialog.showModal();
    }

    async function renderPlaceNameSearch(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const q=(state.placeNameSearch?.q||state.research.q||'').trim();
        if(!q){$('#workspace').innerHTML=`<section class="page search-empty">${emptyState({icon:'📍',text:'Chercher un nom de lieu incomplet',hint:'Utilise * comme joker : *aris, Sa* Denis, **mont.'})}</section>`;return;}
        $('#workspace').innerHTML='<section class="loading-screen">'+window.LCNDA_UI.spinner('Recherche dans les lieux de la base…')+'</section>';
        const data=await api('place_name_search',{q,country:state.placeNameSearch?.country||'',division:state.placeNameSearch?.division||''});
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const rows=data.places||[];
        const table=`<div class="data-table-wrap"><table class="data-table sortable-table" data-sortbar="lieu"><thead><tr><th><button data-sort-column="0">Lieu</button></th><th><button data-sort-column="1">Subdivision</button></th><th><button data-sort-column="2">Pays</button></th><th><button data-sort-column="3">Coordonnées</button></th><th><button data-sort-column="4">Présence dans la base</button></th></tr></thead><tbody>${rows.map(place=>`<tr><td data-sort-value="${escapeHtml((place.name||'').toLowerCase())}"><strong>${escapeHtml(place.name||'Lieu sans nom')}</strong><small class="cell-muted">${escapeHtml(place.label||'')}</small></td><td data-sort-value="${escapeHtml([place.subdivision,place.county,place.state].filter(Boolean).join(' ').toLowerCase())}">${escapeHtml([place.subdivision,place.county,place.state].filter(Boolean).join(' · ')||'—')}</td><td data-sort-value="${escapeHtml(place.country||'')}">${escapeHtml(place.country||'—')}</td><td data-sort-value="${place.latitude||''}">${place.latitude&&place.longitude?`${Number(place.latitude).toFixed(5)}, ${Number(place.longitude).toFixed(5)}`:'—'}</td><td data-sort-value="${Number(place.event_count||0)+Number(place.census_count||0)}">${i18n('{ev} évt · {rec} rec.',{ev:Number(place.event_count||0),rec:Number(place.census_count||0)})}</td></tr>`).join('')}</tbody></table></div>`;
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n('Lieux · joker')}`,title:q,help:`${plural(rows.length,'lieu trouvé','lieux trouvés')}${state.placeNameSearch?.country?` · ${i18n('pays : {country}',{country:escapeHtml(state.placeNameSearch.country)})}`:''}${state.placeNameSearch?.division?` · ${i18n('division : {division}',{division:escapeHtml(state.placeNameSearch.division)})}`:''}.`,actions:window.LCNDA_EXT?.researchBar?window.LCNDA_EXT.researchBar.headActions():[]})}${rows.length?table:empty('Aucun lieu ne correspond à cette recherche.',{icon:'📍'})}</section>`;
        window.LCNDA_EXT?.researchBar?.bindDomExport($('#workspace .page'),i18n('Lieux « {q} »',{q}));
        if(rows.length)window.LCNDA_EXT?.researchKit?.places($('#workspace .page'),{rows,title:i18n('Lieux « {q} »',{q}),criteria:`${i18n('Lieux · joker')} : ${q}`}); // 🗺 Carte · 🧺 📎 (app-recherche-kit.js)
        bindTableLinks();
    }

    // --- Recherche dans le fichier des personnes décédées de l'INSEE (base locale, importée via CSV) ---
    async function renderInseeSearch(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        $('#workspace').innerHTML='<section class="loading-screen">'+window.LCNDA_UI.spinner('Chargement du module Décès INSEE…')+'</section>';
        const stats=await api('insee_stats');
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const is=state.inseeSearch||{};
        const hasCriteria=!!(is.nom||is.prenom||is.sexe||is.dateNaissance||is.dateDeces||is.birthYearFrom||is.birthYearTo||is.deathYearFrom||is.deathYearTo||is.communeNaissance||is.communeDeces||is.departement||is.region);
        let resultsHtml='',inseeRows=[];
        if(hasCriteria){
            const data=await api('insee_search',{nom:is.nom||'',prenom:is.prenom||'',sexe:is.sexe||'',date_naissance:is.dateNaissance||'',date_deces:is.dateDeces||'',birth_year_from:is.birthYearFrom||'',birth_year_to:is.birthYearTo||'',death_year_from:is.deathYearFrom||'',death_year_to:is.deathYearTo||'',commune_naissance:is.communeNaissance||'',commune_deces:is.communeDeces||'',departement:is.departement||'',region:is.region||'',limit:100,offset:0});
            if(token!==state.workspaceToken||state.module!=='recherche')return;
            inseeRows=data.rows||[];
            resultsHtml=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n('Décès INSEE')}`,title:i18n('Décès INSEE'),help:`<b class="ui-ph-count">${plural(Number(data.total||0),'résultat')}</b> · ${plural(data.rows.length,'affiché')}${data.has_more?' · '+i18n('affine ta recherche pour réduire la liste'):''}.`,actions:window.LCNDA_EXT?.researchBar?window.LCNDA_EXT.researchBar.headActions():[]})}${inseeResultsTableHtml(data.rows)}</section>`;
        }else{
            resultsHtml=`<section class="search-empty">${emptyState({icon:'🔍',text:'Renseigne au moins un critère',hint:'Combine prénom, nom, sexe, dates, communes, département ou région pour lancer la recherche dans le fichier des personnes décédées.'})}</section>`;
        }
        $('#workspace').innerHTML=`${inseeStatsBarHtml(stats)}${resultsHtml}`;
        bindTableLinks();
        if(hasCriteria)window.LCNDA_EXT?.researchBar?.bindDomExport($$('#workspace .page').pop(),i18n('Décès INSEE'));
        if(hasCriteria&&inseeRows.length){const crit=[is.prenom,is.nom,is.communeNaissance,is.communeDeces,is.departement,is.region,is.deathYearFrom&&is.deathYearTo?`${is.deathYearFrom}–${is.deathYearTo}`:''].filter(Boolean).join(' · ');
            window.LCNDA_EXT?.researchKit?.table($$('#workspace .page').pop(),{key:'insee',title:i18n('Décès INSEE'),criteria:`${i18n('Décès INSEE')} : ${crit} (${i18n('fichier des personnes décédées, INSEE')})`,columns:[i18n('Nom', {ctx: 'surname'}),i18n('Prénom(s)'),i18n('Naissance'),i18n('Décès')],list:inseeRows,
                cells:r=>[r.nom||'',r.prenoms||r.prenom||'',[String(r.date_naissance||''),r.commune_naissance].filter(Boolean).join(' · '),[String(r.date_deces||''),r.commune_deces].filter(Boolean).join(' · ')]});} // 🧺 📎 (app-recherche-kit.js) ; pas de carte : le fichier ne donne que des codes de commune
        bindInseeStatsBar();
    }

    const INSEE_MONTH_NAMES_FR=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    function inseeMonthYearLabel(rawDate,fallbackYear){
        const digits=(rawDate||'').replace(/\D/g,'');
        if(digits.length>=6){
            const y=digits.slice(0,4),m=parseInt(digits.slice(4,6),10);
            if(m>=1&&m<=12)return `${INSEE_MONTH_NAMES_FR[m-1]} ${y}`;
        }
        return fallbackYear?String(fallbackYear):'';
    }
    function inseeStatsBarHtml(stats){
        const count=Number(stats.count||0);
        const lastImport=stats.last_import;
        const maxYear=stats.max_annee_deces;
        const minYear=stats.min_annee_deces;
        let upToDate='Aucune donnée importée pour le moment.';
        if(count>0){
            if(minYear&&maxYear){
                const minLabel=inseeMonthYearLabel(stats.min_date_deces,minYear);
                const maxLabel=inseeMonthYearLabel(stats.max_date_deces,maxYear);
                upToDate=minYear===maxYear?i18n('Données couvrant {year}.',{year:String(maxLabel||maxYear)}):i18n('Données couvrant les décès de {from} à {to}.',{from:String(minLabel||minYear),to:String(maxLabel||maxYear)});
            }else if(maxYear){
                upToDate=i18n("Données à jour jusqu'en {year}.",{year:String(maxYear)});
            }else{
                upToDate='Année de décès la plus récente inconnue.';
            }
            if(lastImport&&lastImport.imported_at){
                const dateLabel=window.LCNDA_UI?.when?.(lastImport.imported_at,{label:'importé'})||escapeHtml(lastImport.imported_at); // K4
                upToDate+=' '+i18n('Dernier import : « {file} », {date}.',{file:escapeHtml(lastImport.filename||i18n('fichier')),date:dateLabel});
            }
        }
        const viewImportsButton=(stats.imports_count>0)?`<button type="button" class="button small secondary" id="insee-view-imports">Voir les imports</button>`:'';
        const importButton=`<button type="button" class="button small" id="insee-open-remote">${i18n('📦 Installer et mettre à jour')}${IM.status?.online?.updates?.length?` <span class="h-new-badge">${i18n('nouveau')}</span>`:''}</button><button type="button" class="button small secondary" id="insee-open-import">Importer un fichier</button>`;
        return `<section class="page" style="padding-bottom:.5rem">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n('Décès INSEE')}`,title:i18n('Base locale des décès'),help:`<b class="ui-ph-count">${i18n('{who} dans la base',{who:plural(count,'personne')})}</b> · ${upToDate}`,actions:document.body.classList.contains('is-kiosk')?[]:[importButton,viewImportsButton]})}<div class="im-box" data-im-box style="margin-top:.4rem"></div></section>`;
    }

    function inseeImportPanelHtml(){
        return `<p>Sélectionne un ou plusieurs fichiers du fichier des personnes décédées (CSV, TXT ou ZIP contenant un CSV/TXT). Chaque fichier vient s'ajouter à la base existante, rien n'est écrasé. Un même fichier déjà importé est détecté et une confirmation te sera demandée avant de le réimporter.</p><form id="insee-import-form" class="sidebar-form" data-k-import><label>Fichier(s) INSEE<input type="file" name="files" accept=".csv,.txt,.zip,text/csv,text/plain,application/zip,application/x-zip-compressed" multiple></label><button class="button" type="submit">Importer</button></form><div id="insee-import-result" class="muted" style="margin-top:.6rem"></div>`;
    }

    // Fenêtre d'import : sélection d'un ou plusieurs fichiers CSV, ouverte depuis le bouton
    // « Importer » du bandeau. Les imports multiples sont traités les uns après les autres
    // (voir bindInseeImportPanel), avec un message de progression par fichier.
    function openInseeImportDialog(){
        let dialog=$('#insee-import-dialog');
        if(!dialog){
            document.body.insertAdjacentHTML('beforeend',`<dialog class="modal insee-import-modal" id="insee-import-dialog"><div class="modal-head"><div><span class="eyebrow">DÉCÈS INSEE</span><h2>Importer des fichiers CSV</h2></div><button class="modal-close" type="button" data-close-insee-import aria-label="Fermer">×</button></div><div class="modal-body" id="insee-import-body"></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" data-close-insee-import>Fermer</button></div></dialog>`);
            dialog=$('#insee-import-dialog');
            $$('[data-close-insee-import]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
            dialog.addEventListener('close',()=>{renderInseeSearch();});
        }
        $('#insee-import-body').innerHTML=inseeImportPanelHtml();
        bindInseeImportPanel();
        dialog.showModal();
    }

    function inseeResultsTableHtml(rows){
        if(!rows.length)return empty('Aucune personne ne correspond à ces critères.',{icon:'🔎'});
        return `<div class="data-table-wrap"><table class="data-table sortable-table" data-sortbar="décès" data-sortbar-many="décès"><thead><tr><th><button data-sort-column="0">${SENS('Nom', 'surname')}</button></th><th><button data-sort-column="1">Prénom(s)</button></th><th><button data-sort-column="2">${i18n('Sexe')}</button></th><th><button data-sort-column="3">Naissance</button></th><th><button data-sort-column="4">Décès</button></th></tr></thead><tbody>${rows.map(r=>`<tr><td data-sort-value="${escapeHtml((r.nom||'').toLowerCase())}"><strong>${escapeHtml(r.nom||'—')}</strong></td><td data-sort-value="${escapeHtml((r.prenoms||r.prenom||'').toLowerCase())}">${escapeHtml(r.prenoms||r.prenom||'—')}</td><td data-sort-value="${escapeHtml(r.sexe||'')}">${r.sexe==='M'?'Homme':r.sexe==='F'?'Femme':'—'}</td><td data-sort-value="${r.annee_naissance||9999}">${formatInseeDate(r.date_naissance)}${r.commune_naissance?` · ${escapeHtml(r.commune_naissance)}`:''}</td><td data-sort-value="${r.annee_deces||9999}">${formatInseeDate(r.date_deces)}${r.commune_deces?` · ${escapeHtml(r.commune_deces)}`:''}</td></tr>`).join('')}</tbody></table></div>`;
    }

    function formatInseeDate(raw){
        const digits=(raw||'').replace(/\D/g,'');
        if(digits.length<8)return raw?escapeHtml(raw):'—';
        const y=digits.slice(0,4),m=digits.slice(4,6),d=digits.slice(6,8);
        if(y==='0000')return '—';
        return `${d!=='00'?d:'??'}/${m!=='00'?m:'??'}/${y}`;
    }

    function bindInseeImportPanel(){
        const form=$('#insee-import-form');
        if(!form)return;
        form.addEventListener('submit',async event=>{
            event.preventDefault();
            const files=[...(form.elements.files.files||[])];
            if(!files.length)return window.LCNDA_UI.fail(form.elements.files,'Choisis au moins un fichier INSEE.');
            const result=$('#insee-import-result');
            let totalInserted=0;
            for(const [index,file] of files.entries()){
                result.textContent=i18n('Import de « {file} » ({i}/{total})…',{file:file.name,i:index+1,total:files.length});
                try{
                    const data=await importUpload('insee_import',file);
                    totalInserted+=Number(data.inserted||0);
                    result.textContent=i18n('« {file} » : {lines}.',{file:file.name,lines:plural(Number(data.inserted||0),'ligne importée','lignes importées')});
                }catch(error){
                    if(error?.data?.duplicate){
                        const existing=error.data.existing_import||{};
                        const confirmMsg=i18n('« {file} » semble déjà avoir été importé (fichier « {old} » le {date}, {lines}). Importer quand même ?',{file:file.name,old:existing.filename||'?',date:existing.imported_at||'?',lines:plural(existing.inserted_count,'ligne')});
                        if(await confirmBox(confirmMsg,{title:'Fichier déjà importé',okLabel:'Importer quand même',danger:false})){
                            try{
                                const retryData=await importUpload('insee_import',file,{force:'1'});
                                totalInserted+=Number(retryData.inserted||0);
                                result.textContent=i18n('« {file} » : {lines} (doublon confirmé).',{file:file.name,lines:plural(Number(retryData.inserted||0),'ligne importée','lignes importées')});
                            }catch(error2){
                                toast(i18n('Import de « {file} » impossible : {err}',{file:file.name,err:error2.message}),'error');
                            }
                        }else{
                            toast(i18n('Import de « {file} » annulé (déjà importé).',{file:file.name}),'error');
                        }
                        continue;
                    }
                    toast(i18n('Import de « {file} » impossible : {err}',{file:file.name,err:error.message}),'error');
                }
            }
            toast(i18n('{who} au total.',{who:plural(totalInserted,'personne importée','personnes importées')}));
            await renderInseeSearch();
        });
    }

    function bindInseeStatsBar(){
        $('#insee-view-imports')?.addEventListener('click',()=>openInseeImportsDialog());
        $('#insee-open-import')?.addEventListener('click',()=>openInseeImportDialog());
        $('#insee-open-remote')?.addEventListener('click',()=>openInseeRemoteDialog());
        imPaint();
        if(!IM.status||!IM.running)imLoad().catch(()=>{}); // ce qui est installé : lu dans la base, même hors ligne
    }

    /* ═════ ⤓ Décès INSEE : tout installer en UN bouton, en arrière-plan, et les mises à jour (lib/insee_remote.php, insee_maj_*)
     * Le serveur avance par petits pas (insee_maj_step, ~8 s chacun) : télécharger un morceau, ranger quelques milliers de lignes,
     * retirer les mois remplacés par le fichier de l'année. Ici : la boucle qui le rappelle (pause, reprise même après avoir
     * fermé l'app), la barre d'avancée (fichiers, Mo, temps restant), l'avis « 🆕 Nouveau fichier des décès » et les réglages
     * (genealogie-insee-auto-maj : vérifier chaque jour, oui par défaut ; genealogie-insee-auto : mettre à jour tout seul, non par défaut).
     * En mode consultation : on montre, on n'écrit rien. */
    const IM_AUTO_CHECK='genealogie-insee-auto-maj',IM_AUTO_DL='genealogie-insee-auto',IM_CHECKED='lcnda-insee-checked',IM_TOLD='lcnda-insee-told';
    const IM={status:null,running:false,stop:false,samples:[],waitUntil:0,offline:false};
    const imKiosk=()=>document.body.classList.contains('is-kiosk');
    const imGet=(k,d)=>{try{const v=localStorage.getItem(k);return v===null?d:v;}catch(_){return d;}};
    const imSet=(k,v)=>{try{localStorage.setItem(k,v);}catch(_){}};
    const imAutoCheck=()=>imGet(IM_AUTO_CHECK,'1')!=='0';
    const imAutoDl=()=>imGet(IM_AUTO_DL,'0')==='1';
    const imSleep=ms=>new Promise(ok=>setTimeout(ok,ms));
    const imSize=n=>{n=Number(n)||0;return n>=1073741824?i18n('{n} Go',{n:(n/1073741824).toLocaleString('fr-FR',{maximumFractionDigits:1})}):i18n('{n} Mo',{n:Math.max(1,Math.round(n/1048576)).toLocaleString('fr-FR')});};
    const imDuration=s=>s<100?i18n('moins de 2 minutes'):s<3600?i18n('{n} minutes',{n:Math.round(s/60)}):i18n('{h} h {m} min',{h:Math.floor(s/3600),m:String(Math.round(s%3600/60)).padStart(2,'0')});
    const IM_MONTHS=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
    // « Décès de juin 2026 » → « juin 2026 » ; « Décès de 2025 » → « l’année 2025 complète »
    const imShort=label=>{const m=String(label||'').match(/^Décès (?:de |du )?(.*)$/);const x=m?m[1]:String(label||'');return /^\d{4}$/.test(x)?i18n('l’année {y} complète',{y:x}):x;};
    async function imLoad(check=false){
        const s=await api('insee_maj_status',check?{check:1}:{});
        if(IM.running&&IM.status?.job&&s.job)s.job=IM.status.job.work_done>s.job.work_done?IM.status.job:s.job;
        IM.status=s;
        if(check&&s.online&&!s.online_error)imSet(IM_CHECKED,new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10));
        imPaint();
        if($('#insee-maj-detail'))imDetailPaint();
        return s;
    }
    // le temps qui reste : d'après l'avancée des 2 dernières minutes
    function imSample(job){
        const now=Date.now();IM.samples.push([now,Number(job.work_done)||0]);
        IM.samples=IM.samples.filter(([t])=>now-t<120000);
    }
    function imLeft(job){
        const a=IM.samples[0],b=IM.samples[IM.samples.length-1];
        if(!a||!b||b[0]-a[0]<8000||b[1]<=a[1])return '';
        const rate=(b[1]-a[1])/((b[0]-a[0])/1000);
        return imDuration(Math.max(0,(Number(job.work_total)-Number(job.work_done))/rate));
    }
    /** la boucle : rappelle le serveur tant qu'il reste du travail (une seule à la fois) */
    async function imRun(){
        if(IM.running||imKiosk())return;
        IM.running=true;IM.stop=false;IM.samples=[];imPaint();
        let finished=null;
        try{
            while(!IM.stop){
                if(navigator.onLine===false){IM.offline=true;imPaint();await new Promise(ok=>{const go=()=>{window.removeEventListener('online',go);ok();};window.addEventListener('online',go);setTimeout(go,60000);});IM.offline=false;continue;}
                let r;
                try{r=await api('insee_maj_step',{},{method:'POST',body:{}});}
                catch(error){if(error.status===423)break;IM.lastError=error.message;imPaint();await imSleep(5000);continue;} // l'app redémarre, réseau local coupé… on réessaie
                IM.lastError='';
                if(IM.status)IM.status.job=r.job;
                if(r.finished){finished=r.finished;break;}
                if(!r.job||r.job.status!=='running')break;
                imSample(r.job);imPaint();
                if(r.busy){await imSleep(3000);continue;} // une autre fenêtre de l'app s'en occupe
                if(r.wait){IM.waitUntil=Date.now()+r.wait*1000;imPaint();const until=IM.waitUntil;while(!IM.stop&&Date.now()<until)await imSleep(500);IM.waitUntil=0;}
            }
        }finally{
            IM.running=false;IM.waitUntil=0;IM.offline=false;
            await imLoad().catch(()=>{});
        }
        if(finished)imFinished(finished);
    }
    // ⤓ les décès INSEE installés ou retirés : les mémoires « installé ? » de 📊 Données (thèmes, récap, listes) sont oubliées
    function imInstallsChanged(){try{const f=window.LCNDA_EXT?.dataListsEngine?.forgetInstalls;if(f)f();else window.dispatchEvent(new CustomEvent('lcnda:installs-changed'));}catch(_){}}
    function imFinished(f){
        imInstallsChanged();
        const labels=(f.labels||[]).map(imShort);
        const what=f.kind==='updates'&&labels.length?i18n('Décès INSEE à jour : {list} ({who}).',{list:labels.slice(0,3).join(', ')+(labels.length>3?'…':''),who:plural(Number(f.rows||0),'personne ajoutée','personnes ajoutées')})
            :i18n('Décès INSEE installés : {files}, {who}.',{files:plural(Number(f.files||0),'fichier'),who:plural(Number(f.rows||0),'personne ajoutée','personnes ajoutées')});
        toast(what,'success');
        if(state.module==='recherche'&&state.researchKind==='insee'&&!$('#insee-maj-dialog')?.open)renderInseeSearch();
    }
    async function imStart(years,{keys=null,quiet=false}={}){
        if(imKiosk())return;
        try{
            const r=await api('insee_maj_start',{},{method:'POST',body:{years,...(keys?{keys}:{})}});
            if(r.nothing){if(!quiet)toast(i18n('Rien à installer : tout est déjà là.'),'success');await imLoad().catch(()=>{});return;}
            if(IM.status)IM.status.job=r.job;
            if(!quiet)toast(i18n('Installation des décès INSEE lancée : {files}. Tu peux continuer à travailler, ça se fait en arrière-plan.',{files:plural(Number(r.job?.total||0),'fichier')}));
            imRun();
        }catch(error){toast(error.message,'error');}
    }
    async function imPause(){IM.stop=true;try{const r=await api('insee_maj_pause',{},{method:'POST',body:{}});if(IM.status)IM.status.job=r.job;}catch(error){toast(error.message,'error');}imPaint();}
    async function imResume(){try{const r=await api('insee_maj_resume',{},{method:'POST',body:{}});if(IM.status)IM.status.job=r.job;imRun();}catch(error){toast(error.message,'error');}}
    async function imCancel(){
        if(!await confirmBox(i18n('Le fichier en cours de téléchargement est jeté. Les années déjà installées restent.'),{title:i18n('Abandonner l’installation ?'),okLabel:i18n('Abandonner'),cancelLabel:i18n('Continuer')}))return;
        IM.stop=true;
        try{let done=false,guard=0;while(!done&&guard++<500){const r=await api('insee_maj_cancel',{},{method:'POST',body:{}});done=!!r.completed;if(!done)await imSleep(r.busy?1500:50);}toast(i18n('Installation abandonnée.'));}
        catch(error){toast(error.message,'error');}
        await imLoad().catch(()=>{});
    }
    async function imCheckNow(){
        const btns=$$('[data-im-check]');btns.forEach(b=>{b.disabled=true;b.textContent=i18n('Vérification…');});
        try{const s=await imLoad(true);if(s.online_error)toast(s.online_error,'error');else toast(s.online?.updates?.length?i18n('🆕 {n} sur data.gouv.fr.',{n:plural(s.online.updates.length,'nouveau fichier','nouveaux fichiers')}):i18n('Pas de nouveau fichier des décès pour l’instant.'));}
        catch(error){toast(error.message,'error');}
        finally{imPaint();}
    }
    function imUpdatesText(ups){
        const l=ups.map(u=>imShort(u.label));
        return ups.length===1?i18n('🆕 Nouveau fichier des décès : {what}',{what:l[0]}):i18n('🆕 Nouveaux fichiers des décès : {what}',{what:l.slice(0,3).join(', ')+(l.length>3?'…':'')});
    }
    // années installées → « 1970 – 1999, 2003, 2024 – juin 2026 »
    function imRanges(years){
        const full=years.filter(y=>y.year>0);if(!full.length)return '';
        const out=[];let a=null,b=null;
        const label=y=>y.full||!y.months.length?String(y.year):`${IM_MONTHS[Math.max(...y.months)-1]} ${y.year}`;
        full.forEach(y=>{if(a&&y.year===b.year+1&&b.full){b=y;}else{if(a)out.push(a===b?label(a):`${a.year} – ${label(b)}`);a=b=y;}});
        out.push(a===b?label(a):`${a.year} – ${label(b)}`);
        return out.join(', ');
    }
    function imJobParts(job){
        const ro=imKiosk();
        const pct=job.work_total?Math.min(100,Math.floor(job.work_done/job.work_total*100)):0;
        const cur=job.current;
        const phase=!cur?'':cur.phase==='download'?i18n('téléchargement'):cur.phase==='import'?i18n('rangement dans la base'):i18n('retrait des mois remplacés par l’année');
        const left=imLeft(job);
        const lines=`${i18n('Fichier {i} sur {n}',{i:Math.min(job.total,job.done+1),n:job.total})}${cur?` · <b>${escapeHtml(cur.label)}</b> (${escapeHtml(phase)})`:''}<br>${i18n('{a} sur {b} téléchargés',{a:imSize(job.bytes_done),b:imSize(job.bytes_total)})}${left&&IM.running?` · ${i18n('encore environ {t}',{t:left})}`:''}`;
        let st='';
        if(job.status==='paused')st=`<p class="muted">⏸ ${i18n('En pause. Tu peux reprendre quand tu veux, même après avoir fermé l’app.')}</p>`;
        else if(job.status==='error')st=`<p class="h-offsite-sentence is-warn">⚠️ ${escapeHtml(job.error||i18n('L’installation s’est arrêtée.'))}</p>`;
        else if(IM.offline)st=`<p class="muted">📴 ${i18n('Pas de connexion à Internet : ça reprendra tout seul dès qu’elle revient.')}</p>`;
        else if(IM.waitUntil)st=`<p class="muted">📴 ${escapeHtml(job.error||i18n('Connexion coupée'))} ${i18n('(dans {n} s)',{n:Math.max(1,Math.round((IM.waitUntil-Date.now())/1000))})}</p>`;
        else if(job.status==='running'&&!IM.running)st=`<p class="muted">${i18n('En attente : rouvre cette page ou clique sur « Reprendre ».')}</p>`;
        const btns=ro?'':job.status==='running'&&IM.running?`<button type="button" class="button small secondary" data-im-pause>⏸ ${i18n('Pause')}</button>`
            :`<button type="button" class="button small" data-im-resume>▶ ${job.status==='error'?i18n('Réessayer'):i18n('Reprendre')}</button><button type="button" class="button small secondary" data-im-cancel>✕ ${i18n('Abandonner')}</button>`;
        return {pct,lines,st,btns};
    }
    function imJobHtml(job){
        const x=imJobParts(job);
        return `<div class="im-job" data-im-job><p style="margin:.2rem 0"><b>📦 ${i18n('Installation des décès INSEE')}</b> — <span data-im-pct>${x.pct}</span> %</p><progress max="100" value="${x.pct}" style="width:100%;height:14px" aria-label="${escapeHtml(i18n('Avancée de l’installation'))}"></progress><p class="muted" style="margin:.3rem 0" data-im-lines>${x.lines}</p><div data-im-st>${x.st}</div><div class="page-actions" data-im-btns>${x.btns}</div></div>`;
    }
    // la barre change à chaque pas : on ne remplace que ce qui a changé (un bouton qu'on est en train de cliquer reste en place)
    function imPatch(host,html,job,partsFn){
        if(host._imHtml===html)return;
        const el=host.querySelector('[data-im-job]');
        const x=job&&partsFn?partsFn(job):null;
        if(el&&x&&host._imShape===imShape(html)){
            el.querySelector('progress').value=x.pct;
            const set=(sel,v,prop='innerHTML')=>{const n=el.querySelector(sel);if(n&&n[prop]!==String(v))n[prop]=v;};
            set('[data-im-pct]',x.pct,'textContent');set('[data-im-lines]',x.lines);set('[data-im-st]',x.st);
            const bt=el.querySelector('[data-im-btns]');if(bt&&bt._h!==x.btns){bt.innerHTML=x.btns;bt._h=x.btns;}
        }else{host.innerHTML=html;const bt=host.querySelector('[data-im-btns]');if(bt)bt._h=x?.btns;}
        host._imHtml=html;host._imShape=imShape(html);
    }
    // la forme du cadre sans ce qui bouge à chaque pas (le texte de la barre)
    const imShape=html=>html.replace(/<div class="im-job"[\s\S]*?<div class="page-actions" data-im-btns>/,'[job]');
    /** le cadre « Décès INSEE » : en cours / nouveau / tout installer / ce qui est là */
    function imBoxHtml(){
        const s=IM.status;
        if(!s)return `${window.LCNDA_UI.spinner(i18n('Lecture de ce qui est installé…'))}`;
        const ro=imKiosk(),inst=s.installed||{years:[],rows:0},on=s.online,job=s.job&&['running','paused','error'].includes(s.job.status)?s.job:null;
        const parts=[];
        if(job)parts.push(imJobHtml(job));
        const ups=on?.updates||[];
        if(!job&&ups.length)parts.push(`<p class="im-new" data-im-new style="margin:.3rem 0"><b>${escapeHtml(imUpdatesText(ups))}</b>${ro?'':` <button type="button" class="button small" data-im-update>⤓ ${i18n('Mettre à jour')}</button>`} <small class="muted">${imSize(ups.reduce((n,u)=>n+Number(u.size||0),0))}</small></p>`);
        if(!job&&!ro){
            const missing=on?Number(on.missing||0):null,size=on?Number(on.missing_size||0):0;
            if(missing===null||missing>0){
                const need=on?size/Number(s.line_bytes||200)*Number(s.row_bytes||330):0;
                const hint=on?i18n('{dl} à télécharger, environ {disk} sur le disque',{dl:imSize(size),disk:imSize(need)}):i18n('environ 6 Go à télécharger');
                const shouldShowAll=!ups.length||inst.rows===0;
                if(shouldShowAll)parts.push(`<div class="page-actions" style="align-items:center"><button type="button" class="button" data-im-all>📦 ${i18n('Tout installer (1970 → aujourd’hui)')}</button><button type="button" class="button secondary" data-im-years>${i18n('Seulement certaines années…')}</button><small class="muted">${escapeHtml(hint)}${inst.rows&&on?` · ${escapeHtml(plural(missing,'fichier manque','fichiers manquent'))}`:''}</small></div>`);
            }else if(inst.rows>0&&!ups.length){
                parts.push(`<p class="muted" style="margin:.3rem 0">✓ ${i18n('Tout est installé et à jour.')}</p>`);
            }
        }
        if(inst.rows>0){
            const ranges=imRanges(inst.years);
            const when=inst.last_update?(window.LCNDA_UI?.when?.(inst.last_update,{label:'mis à jour'})||escapeHtml(inst.last_update)):'';
            parts.push(`<p class="muted" style="margin:.3rem 0">${i18n('Installé : {who}',{who:`<b>${escapeHtml(plural(inst.rows,'personne'))}</b>`})}${ranges?` · ${escapeHtml(ranges)}`:''} · ${i18n('environ {s} sur le disque',{s:imSize(inst.bytes)})}${when?` · ${when}`:''}</p>`);
        }
        const checked=on?.checked_at?(window.LCNDA_UI?.when?.(on.checked_at,{label:'vérifié'})||escapeHtml(on.checked_at)):i18n('jamais vérifié');
        parts.push(`<p class="muted" style="margin:.3rem 0;display:flex;gap:.6rem;flex-wrap:wrap;align-items:center"><span>data.gouv.fr : ${checked}${s.online_error?` · <span style="color:var(--red)">${escapeHtml(s.online_error)}</span>`:''}</span><button type="button" class="button small secondary" data-im-check>↻ ${i18n('Vérifier maintenant')}</button>${$('#workspace #insee-maj-detail')?'':`<button type="button" class="button small secondary" data-im-detail>${i18n('Détail par année et réglages…')}</button>`}</p>`);
        return parts.join('');
    }
    // la petite pastille en bas de l'écran, quand on n'est pas sur la page des décès
    function imChipParts(job){
        const pct=job.work_total?Math.min(100,Math.floor(job.work_done/job.work_total*100)):0;
        const txt=job.status==='paused'?i18n('Décès INSEE : en pause ({p} %)',{p:pct}):job.status==='error'?i18n('Décès INSEE : arrêté'):i18n('Décès INSEE : {p} % ({i}/{n})',{p:pct,i:job.done,n:job.total});
        const btns=job.status==='running'&&IM.running?`<button type="button" class="button small secondary" data-im-pause title="${escapeHtml(i18n('Pause'))}">⏸</button>`:`<button type="button" class="button small" data-im-resume title="${escapeHtml(i18n('Reprendre'))}">▶</button>`;
        return {pct,lines:escapeHtml(txt),st:'',btns};
    }
    function imChipHtml(job){
        const x=imChipParts(job);
        return `<div data-im-job style="display:flex;gap:.5rem;align-items:center"><button type="button" data-im-chip-open style="all:unset;cursor:pointer;display:flex;gap:.5rem;align-items:center">⤓ <span data-im-lines>${x.lines}</span><progress max="100" value="${x.pct}" style="width:90px;height:8px"></progress></button><span data-im-btns>${x.btns}</span></div>`;
    }
    function imPaint(){
        const boxes=$$('[data-im-box]');
        boxes.forEach(b=>imPatch(b,imBoxHtml(),IM.status?.job,imJobParts));
        const job=IM.status?.job&&['running','paused','error'].includes(IM.status.job.status)?IM.status.job:null;
        let chip=$('#im-chip');
        const visible=boxes.some(b=>b.offsetParent!==null);
        if(job&&!visible&&!imKiosk()){
            if(!chip){document.body.insertAdjacentHTML('beforeend','<div id="im-chip" role="status" style="position:fixed;left:12px;bottom:12px;z-index:60;background:var(--panel,#fff);border:1px solid var(--line,#ccc);border-radius:10px;padding:.35rem .6rem;box-shadow:0 2px 10px rgba(0,0,0,.15);display:flex;gap:.5rem;align-items:center;font-size:.85rem"></div>');chip=$('#im-chip');}
            const x=imChipParts(job),el=chip.querySelector('[data-im-job]');
            if(el){el.querySelector('progress').value=x.pct;el.querySelector('[data-im-lines]').innerHTML=x.lines;const bt=el.querySelector('[data-im-btns]');if(bt._h!==x.btns){bt.innerHTML=x.btns;bt._h=x.btns;}}
            else chip.innerHTML=imChipHtml(job);
        }else chip?.remove();
    }
    // un seul écouteur pour tous les boutons (cadre de la page, fenêtre de détail, pastille)
    document.addEventListener('click',e=>{
        const t=e.target.closest('[data-im-all],[data-im-years],[data-im-update],[data-im-pause],[data-im-resume],[data-im-cancel],[data-im-check],[data-im-detail],[data-im-chip-open],[data-im-remove],[data-im-one]');
        if(!t)return;
        if(t.matches('[data-im-all]'))return imStartAll(t);
        if(t.matches('[data-im-years]'))return openInseeYearsDialog();
        if(t.matches('[data-im-update]'))return imStart('updates');
        if(t.matches('[data-im-pause]'))return imPause();
        if(t.matches('[data-im-resume]'))return imResume();
        if(t.matches('[data-im-cancel]'))return imCancel();
        if(t.matches('[data-im-check]'))return imCheckNow();
        if(t.matches('[data-im-detail]'))return openInseeRemoteDialog();
        if(t.matches('[data-im-remove]'))return imRemoveYear(Number(t.dataset.imRemove));
        if(t.matches('[data-im-one]'))return imStart([Number(t.dataset.imYear)],{keys:[t.dataset.imOne]});
        if(t.matches('[data-im-chip-open]')){state.researchKind='insee';persistUiState();window.LCNDA_APP.setModule?.('recherche');}
    });
    async function imStartAll(btn){
        let s=IM.status;
        if(!s?.online){btn.disabled=true;try{s=await imLoad(true);}catch(error){toast(error.message,'error');return;}finally{btn.disabled=false;}}
        if(!s.online){toast(s.online_error||i18n('Pas de connexion à data.gouv.fr : réessaie plus tard.'),'error');return;}
        const size=Number(s.online.missing_size||0),need=size/Number(s.line_bytes||200)*Number(s.row_bytes||330);
        if(s.free_bytes!=null&&need>s.free_bytes){toast(i18n('Pas assez de place sur le disque : il faut environ {need}, il reste {free}. Choisis « Seulement certaines années… ».',{need:imSize(need),free:imSize(s.free_bytes)}),'error');return;}
        if(!await confirmBox(i18n('{n} à télécharger ({dl}), environ {disk} sur le disque. Ça prend du temps (souvent plus d’une heure) mais ça se fait en arrière-plan : tu peux continuer à travailler, mettre en pause, et même fermer l’app — ça reprendra où ça s’était arrêté.',{n:plural(Number(s.online.missing||0),'fichier'),dl:imSize(size),disk:imSize(need)}),{title:i18n('Installer tous les décès depuis 1970 ?'),okLabel:i18n('📦 Tout installer'),danger:false}))return;
        imStart('all');
    }
    // « Seulement certaines années… » : une case par année, la place qu'il faut
    async function openInseeYearsDialog(){
        let s=IM.status;
        if(!s?.online){try{s=await imLoad(true);}catch(error){toast(error.message,'error');return;}}
        if(!s.online){toast(s.online_error||i18n('Pas de connexion à data.gouv.fr : réessaie plus tard.'),'error');return;}
        let dialog=$('#insee-years-dialog');
        if(!dialog){
            document.body.insertAdjacentHTML('beforeend',`<dialog class="modal insee-imports-modal" id="insee-years-dialog"><div class="modal-head"><div><span class="eyebrow">${i18n('DÉCÈS INSEE')}</span><h2>${i18n('Choisir les années à installer')}</h2></div><button class="modal-close" type="button" data-close-iy aria-label="${escapeHtml(i18n('Fermer'))}">×</button></div><div class="modal-body" id="insee-years-body"></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close-iy>${i18n('Annuler')}</button><button class="button" type="button" data-iy-go>📦 ${i18n('Installer ces années')}</button></div></dialog>`);
            dialog=$('#insee-years-dialog');
            $$('[data-close-iy]',dialog).forEach(b=>b.addEventListener('click',()=>dialog.close()));
        }
        const inst=new Map((s.installed.years||[]).map(y=>[y.year,y]));
        const years=s.online.years||[];
        const body=$('#insee-years-body');
        body.innerHTML=`<p>${i18n('Coche les années dont tu as besoin. Chaque année pèse environ 100 à 140 Mo à télécharger et un peu plus sur le disque.')}</p>
            <div class="page-actions"><button type="button" class="button small secondary" data-iy-pick="all">${i18n('Tout cocher')}</button><button type="button" class="button small secondary" data-iy-pick="none">${i18n('Tout décocher')}</button><button type="button" class="button small secondary" data-iy-pick="10">${i18n('Les 10 dernières années')}</button></div>
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:.3rem .8rem;margin:.6rem 0">${years.map(y=>{const i=inst.get(y.year);const done=i&&(i.full||(!y.complete&&!y.todo));return `<label style="display:flex;gap:.4rem;align-items:center"><input type="checkbox" data-iy-year="${y.year}" data-size="${y.todo_size}" ${done?'checked disabled':''}><b>${y.year}</b> <small class="muted">${done?'✓ '+i18n('installée'):imSize(y.todo_size)+(y.complete?'':' · '+i18n('{n} mois',{n:y.months.length}))}</small></label>`;}).join('')}</div>
            <p data-iy-sum aria-live="polite"></p>`;
        const sum=()=>{
            const picked=$$('[data-iy-year]:checked:not(:disabled)',body);
            const size=picked.reduce((n,c)=>n+Number(c.dataset.size||0),0),need=size/Number(s.line_bytes||200)*Number(s.row_bytes||330);
            const over=s.free_bytes!=null&&need>s.free_bytes;
            $('[data-iy-sum]',body).innerHTML=`${i18n('{n} : {dl} à télécharger, environ {disk} sur le disque.',{n:plural(picked.length,'année'),dl:imSize(size),disk:imSize(need)})}${s.free_bytes!=null?` <span style="${over?'color:var(--red);font-weight:600':''}">${i18n('Il reste {free} sur le disque.',{free:imSize(s.free_bytes)})}</span>`:''}`;
            $('[data-iy-go]',dialog).disabled=!picked.length||over;
        };
        body.onchange=sum;
        body.onclick=e=>{const p=e.target.closest('[data-iy-pick]');if(!p)return;const boxes=$$('[data-iy-year]:not(:disabled)',body);const last=Math.max(...years.map(y=>y.year));boxes.forEach(c=>{c.checked=p.dataset.iyPick==='all'||(p.dataset.iyPick==='10'&&Number(c.dataset.iyYear)>last-10);});sum();};
        $('[data-iy-go]',dialog).onclick=()=>{const ys=$$('[data-iy-year]:checked:not(:disabled)',body).map(c=>Number(c.dataset.iyYear));if(!ys.length)return;dialog.close();imStart(ys);};
        sum();
        if(!dialog.open)dialog.showModal();
    }
    // 🗑 Retirer une année : beaucoup de lignes, rien à garder de côté → on demande avant ; « ↶ Annuler » la retélécharge
    async function imRemoveYear(year){
        const y=(IM.status?.installed?.years||[]).find(x=>x.year===year);if(!y)return;
        if(IM.status?.job?.status==='running'){toast(i18n('Une installation est en cours : mets-la en pause avant de retirer une année.'),'error');return;}
        const title=year?i18n('Retirer les décès de {y} ?',{y:String(year)}):i18n('Retirer les fichiers importés à la main ?');
        if(!await confirmBox(i18n('{who} seront retirées de l’index des décès (environ {s} libérés). Ta généalogie n’est pas touchée. Pour les remettre, il faudra les retélécharger.',{who:plural(y.rows,'fiche'),s:imSize(y.bytes)}),{title,okLabel:i18n('🗑 Retirer')}))return;
        let removed=0;
        try{
            let done=false,guard=0;
            while(!done&&guard++<5000){const r=await api('insee_maj_remove_year',{},{method:'POST',body:{year}});removed+=Number(r.deleted_rows||0);done=!!r.completed;const b=$(`[data-im-remove="${year}"]`);if(b){b.disabled=true;b.textContent=i18n('Retrait… {n}',{n:removed.toLocaleString('fr-FR')});}}
        }catch(error){toast(error.message,'error');imInstallsChanged();await imLoad().catch(()=>{});return;}
        imInstallsChanged();
        await imLoad().catch(()=>{});
        toast(year?i18n('Décès de {y} retirés ({who}).',{y:String(year),who:plural(removed,'fiche')}):i18n('Fichiers importés à la main retirés ({who}).',{who:plural(removed,'fiche')}),'',year?{action:{label:i18n('↶ Annuler (retélécharger)'),run:()=>imStart([year])}}:{});
    }
    /** Fenêtre « Décès INSEE : installer et mettre à jour » : le cadre, le détail par année, les réglages, fichier par fichier */
    async function openInseeRemoteDialog(){
        let dialog=$('#insee-maj-dialog');
        if(!dialog){
            document.body.insertAdjacentHTML('beforeend',`<dialog class="modal insee-imports-modal" id="insee-maj-dialog"><div class="modal-head"><div><span class="eyebrow">${i18n('DÉCÈS INSEE · DATA.GOUV.FR')}</span><h2>${i18n('Installer et mettre à jour les décès')}</h2></div><button class="modal-close" type="button" data-close-insee-maj aria-label="${escapeHtml(i18n('Fermer'))}">×</button></div><div class="modal-body" id="insee-maj-body"></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" data-close-insee-maj>${i18n('Fermer')}</button></div></dialog>`);
            dialog=$('#insee-maj-dialog');
            $$('[data-close-insee-maj]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
            dialog.addEventListener('close',()=>{imPaint();if(state.module==='recherche'&&state.researchKind==='insee')renderInseeSearch();});
            dialog.addEventListener('change',e=>{
                const t=e.target;
                if(t.matches('[data-im-set-check]')){imSet(IM_AUTO_CHECK,t.checked?'1':'0');toast(t.checked?i18n('L’app regardera une fois par jour s’il y a un nouveau fichier.'):i18n('L’app ne regardera plus toute seule : utilise « Vérifier maintenant ».'));}
                if(t.matches('[data-im-set-auto]')){imSet(IM_AUTO_DL,t.checked?'1':'0');toast(t.checked?i18n('Les nouveaux fichiers seront installés tout seuls, en arrière-plan.'):i18n('Mise à jour automatique arrêtée : l’app te préviendra seulement.'));}
            });
        }
        if(!dialog.open)dialog.showModal();
        $('#insee-maj-body').innerHTML='<div data-im-box></div><div id="insee-maj-detail"></div>';
        imPaint();
        if(!IM.running)await imLoad().catch(error=>{$('#insee-maj-detail').innerHTML=`<p class="h-offsite-sentence is-warn">${escapeHtml(error.message)}</p>`;});
        imDetailPaint();
    }
    function imDetailPaint(){
        const host=$('#insee-maj-detail');const s=IM.status;if(!host||!s)return;
        const ro=imKiosk(),years=[...(s.installed.years||[])].sort((a,b)=>b.year-a.year);
        const content=y=>y.year===0?i18n('fichiers importés à la main'):y.full?i18n('année complète'):y.months.length?(y.months.length===1?IM_MONTHS[y.months[0]-1]:`${IM_MONTHS[Math.min(...y.months)-1]} → ${IM_MONTHS[Math.max(...y.months)-1]}`)+` (${plural(y.months.length,'mois','mois')})`+(y.quarters.length?` + ${plural(y.quarters.length,'trimestre')}`:''):y.quarters.length?plural(y.quarters.length,'trimestre'):'—';
        const table=years.length?`<div class="data-table-wrap"><table class="data-table"><thead><tr><th>${i18n('Année')}</th><th>${i18n('Contenu')}</th><th>${i18n('Personnes')}</th><th>${i18n('Sur le disque')}</th><th>${i18n('Installé le')}</th><th></th></tr></thead><tbody>${years.map(y=>`<tr><td><strong>${y.year||'—'}</strong></td><td>${escapeHtml(content(y))}</td><td>${Number(y.rows).toLocaleString('fr-FR')}</td><td>${imSize(y.bytes)}</td><td>${y.imported_at?(window.LCNDA_UI?.when?.(y.imported_at)||escapeHtml(y.imported_at)):''}</td><td>${ro?'':`<button type="button" class="button small danger-soft" data-im-remove="${y.year}">🗑 ${i18n('Retirer')}</button>`}</td></tr>`).join('')}</tbody></table></div>`:`<p class="muted">${i18n('Rien d’installé pour l’instant.')}</p>`;
        const settings=ro?'':`<h3 style="margin-top:1rem">${i18n('Mises à jour')}</h3><p class="muted">${i18n('L’INSEE publie un fichier chaque mois (pour l’année en cours), puis le fichier de l’année entière en janvier ou février. Quand il sort, il remplace les mois : l’app retire les mois tout seule, sans doublons.')}</p>
            <label class="ui-toggle"><input type="checkbox" data-im-set-check ${imAutoCheck()?'checked':''}><i></i>${i18n('Regarder une fois par jour, à l’ouverture de l’app, s’il y a un nouveau fichier (si Internet est là)')}</label>
            <label class="ui-toggle"><input type="checkbox" data-im-set-auto ${imAutoDl()?'checked':''}><i></i>${i18n('Mettre à jour tout seul (télécharger et installer les nouveaux fichiers en arrière-plan)')}</label>`;
        const files=s.online?.files||[];
        const instY=new Map((s.installed.years||[]).map(y=>[y.year,y]));
        const isIn=f=>{const y=instY.get(f.year);return !!y&&(y.full||(f.month&&y.months.includes(f.month))||(f.quarter&&y.quarters.includes(f.quarter))||(!f.month&&!f.quarter&&false));};
        const fileRows=[...files].sort((a,b)=>b.order-a.order).map(f=>`<tr><td>${escapeHtml(f.label)}</td><td><small>${escapeHtml(f.name)} · ${imSize(f.size)}</small></td><td>${escapeHtml(f.published?new Date(f.published).toLocaleDateString('fr-FR'):'')}</td><td>${isIn(f)?`<span class="collection-kind">${i18n('installé')}</span>`:ro?'':`<button type="button" class="button small secondary" data-im-one="${escapeHtml(f.key)}" data-im-year="${f.year}">📦 ${i18n('Installer celui-ci')}</button>`}</td></tr>`).join('');
        const wasOpen=!!$('details[open]',host);
        host.innerHTML=`<h3 style="margin-top:1rem">${i18n('Ce qui est installé')}</h3>${table}${settings}
            ${files.length?`<details style="margin-top:1rem" ${wasOpen?'open':''}><summary>${i18n('Fichier par fichier (pour les curieux)')}</summary><p class="muted">${i18n('Un fichier de mois ou de trimestre déjà compris dans le fichier de l’année n’est pas proposé par « Tout installer ».')}</p><div class="data-table-wrap"><table class="data-table"><thead><tr><th>${i18n('Période')}</th><th>${i18n('Fichier')}</th><th>${i18n('Publié le')}</th><th></th></tr></thead><tbody>${fileRows}</tbody></table></div></details>`:''}
            <p class="muted">${i18n('Source :')} <a href="${escapeHtml(safeUrl(s.source))}" target="_blank" rel="noopener noreferrer">${i18n('Fichier des personnes décédées, INSEE, sur data.gouv.fr ↗')}</a></p>`;
    }
    /** À l'ouverture de l'app (app.js, 8 s après le démarrage) : reprendre une installation coupée ; une fois par jour, regarder data.gouv.fr */
    async function inseeStartup(){
        if(imKiosk())return; // consultation : rien n'est écrit, rien n'est lancé
        let s;
        try{s=await imLoad();}catch(_){return;}
        if(s.job?.status==='running'){toast(i18n('Décès INSEE : l’installation reprend où elle s’était arrêtée.'));imRun();return;}
        if(s.job)return; // en pause ou arrêtée : la pastille le montre, rien ne part tout seul
        if(!imAutoCheck()||navigator.onLine===false||!Number(s.installed?.rows))return;
        const today=new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
        if(imGet(IM_CHECKED,'')===today)return;
        try{s=await imLoad(true);}catch(_){return;}
        const ups=s.online?.updates||[];
        if(!ups.length)return;
        if(imAutoDl()){toast(i18n('Décès INSEE : mise à jour en arrière-plan ({what}).',{what:ups.map(u=>imShort(u.label)).slice(0,3).join(', ')}));imStart('updates',{quiet:true});return;}
        let told=[];try{told=JSON.parse(imGet(IM_TOLD,'[]'))||[];}catch(_){}
        if(ups.every(u=>told.includes(u.key)))return;
        imSet(IM_TOLD,JSON.stringify([...told,...ups.map(u=>u.key)].slice(-60)));
        toast(imUpdatesText(ups),'',{action:{label:i18n('⤓ Mettre à jour'),run:()=>imStart('updates')}});
    }

    /* ═════ Intégration : la page « ⚰️ Décès INSEE » des Réglages (groupe Données, à côté de la météo et des élections : même cadre
     * que l'écran Recherche → Décès INSEE) et la source de données commune LCNDA_EXT.dataSources (« chercher cette personne dans
     * les décès INSEE », pour n'importe quelle fiche, quand on veut). */
    const IM_TAB=['insee_deces','25k2','⚰️ Décès INSEE (1970 → aujourd’hui)'];
    {const app=window.LCNDA_APP;if(Array.isArray(app.defaultMaintenanceTabs)&&!app.defaultMaintenanceTabs.some(t=>t[0]===IM_TAB[0]))app.defaultMaintenanceTabs.push(IM_TAB);}
    const imExt=window.LCNDA_EXT=window.LCNDA_EXT||{};
    imExt.maintenance=imExt.maintenance||{};
    imExt.maintenance[IM_TAB[0]]=async token=>{
        const ws=$('#workspace');if(!ws)return;
        ws.innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Réglages')} · ${i18n('Données')}`,title:i18n('Décès INSEE (1970 → aujourd’hui)'),icon:'⚰️',help:i18n('Le fichier des personnes décédées de l’INSEE, installé dans l’app : pour chercher un décès même sans Internet (Recherche → Décès INSEE).')})}<section class="card"><div data-im-box></div><div id="insee-maj-detail"></div></section></section>`;
        imPaint();
        if(!IM.running)await imLoad().catch(()=>{});
        if(token!==undefined&&token!==state.workspaceToken)return;
        imDetailPaint();
    };
    // ctx.person : {first_name, last_name, birth_year?, death_year?} ou une fiche complète (personName, years)
    async function inseeRunForPerson(ctx,host){
        const p=ctx?.person||{};
        const nom=String(p.last_name||p.nom||'').trim(),prenom=String(p.first_name||p.prenom||'').trim().split(/\s+/)[0]||'';
        if(!nom){host.innerHTML='';return;}
        let s=IM.status;try{s=s||await imLoad();}catch(_){}
        if(!Number(s?.installed?.rows)){host.innerHTML=imKiosk()?'':`<p class="muted">⚰️ ${i18n('Les décès INSEE ne sont pas installés.')} <button type="button" class="button small" data-im-all>📦 ${i18n('Tout installer (1970 → aujourd’hui)')}</button> <button type="button" class="button small secondary" data-im-years>${i18n('Seulement certaines années…')}</button></p>`;return;}
        const by=Number(p.birth_year||String(p.birth_date||'').match(/\d{4}/)?.[0]||0);
        const q={nom,prenom,limit:20,offset:0};if(by){q.birth_year_from=by-1;q.birth_year_to=by+1;}
        host.innerHTML=`${window.LCNDA_UI.spinner(i18n('Recherche dans les décès INSEE…'))}`;
        try{const r=await api('insee_search',q);host.innerHTML=r.rows?.length?`<p>${i18n('⚰️ {n} dans le fichier des décès de l’INSEE.',{n:plural(Number(r.total||0),'correspondance')})}</p>${inseeResultsTableHtml(r.rows)}`:'';}
        catch(error){host.innerHTML=`<p class="muted">${escapeHtml(error.message)}</p>`;}
    }
    (imExt.dataSources=imExt.dataSources||[]).push({id:'insee_deces',icon:'⚰️',label:i18n('Décès INSEE (1970 → aujourd’hui)'),group:'La personne',needs:['person'],
        installed:async()=>{try{return Number((IM.status||await imLoad()).installed?.rows)>0;}catch(_){return false;}},
        install:()=>{const b=document.createElement('button');imStartAll(b);},
        run:inseeRunForPerson});

    // Fenêtre listant précisément chaque fichier déjà importé (nom, date, lignes lues/insérées,
    // plage d'années couverte), pour que l'utilisateur sache exactement ce qui a été chargé.
    async function openInseeImportsDialog(){
        let dialog=$('#insee-imports-dialog');
        if(!dialog){
            document.body.insertAdjacentHTML('beforeend',`<dialog class="modal insee-imports-modal" id="insee-imports-dialog"><div class="modal-head"><div><span class="eyebrow">DÉCÈS INSEE</span><h2>Fichiers déjà importés</h2></div><button class="modal-close" type="button" data-close-insee-imports aria-label="Fermer">×</button></div><div class="modal-body" id="insee-imports-body"></div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" data-close-insee-imports>Fermer</button></div></dialog>`);
            dialog=$('#insee-imports-dialog');
            $$('[data-close-insee-imports]',dialog).forEach(button=>button.addEventListener('click',()=>dialog.close()));
        }
        const body=$('#insee-imports-body');
        body.innerHTML='<div class="loading-block">Chargement des imports…</div>';
        if(!dialog.open)dialog.showModal();
        try{
            const data=await api('insee_imports_list');
            const rows=data.imports||[];
            const recordsCount=Number(data.records_count||0);
            body.innerHTML=rows.length?`<div class="insee-imports-toolbar"><span>${plural(rows.length,'fichier')} · ${i18n('{n} décès',{n:plural(recordsCount,'fiche')})}</span><button type="button" class="button small danger-soft" id="delete-all-insee-imports">Tout supprimer</button></div><div class="data-table-wrap"><table class="data-table sortable-table"><thead><tr><th><button data-sort-column="0">Fichier</button></th><th><button data-sort-column="1">Importé le</button></th><th><button data-sort-column="2">Lignes lues</button></th><th><button data-sort-column="3">Insérées</button></th><th><button data-sort-column="4">Années couvertes</button></th><th></th></tr></thead><tbody>${rows.map(row=>{
                const dateLabel=window.LCNDA_UI?.when?.(row.imported_at)||escapeHtml(row.imported_at||'—'); // K4
                const minY=row.min_annee_deces,maxY=row.max_annee_deces;
                const years=minY&&maxY?(minY===maxY?String(maxY):`${minY} – ${maxY}`):(maxY||minY||'—');
                return `<tr><td data-sort-value="${escapeHtml((row.filename||'').toLowerCase())}"><strong>${escapeHtml(row.filename||'—')}</strong></td><td data-sort-value="${escapeHtml(String(row.imported_at||''))}">${dateLabel}</td><td data-sort-value="${Number(row.row_count||0)}">${Number(row.row_count||0).toLocaleString('fr-FR')}</td><td data-sort-value="${Number(row.inserted_count||0)}">${Number(row.inserted_count||0).toLocaleString('fr-FR')}</td><td data-sort-value="${Number(minY||0)}">${escapeHtml(String(years))}</td><td><button type="button" class="button small danger-soft" data-delete-insee-import="${row.id}">Supprimer</button></td></tr>`;
            }).join('')}</tbody></table></div>`:emptyState({text: 'Aucun import pour l’instant', icon:'⤒',hint:'Importe un fichier des décès de l’INSEE pour commencer.'});
            bindTableLinks();
            $('#delete-all-insee-imports',body)?.addEventListener('click',async()=>{
                const button=$('#delete-all-insee-imports',body);
                if(!await confirmBox(i18n('{files} et {records} de l’index Décès INSEE seront supprimés. Cette action ne supprime aucune personne de ta généalogie, mais elle est définitive.',{files:plural(rows.length,'fichier importé','fichiers importés'),records:plural(recordsCount,'fiche')}),{title:'Tout supprimer de l’index INSEE ?',okLabel:'Tout supprimer'}))return;
                try{
                    button.disabled=true;
                    let removed=0,completed=false;
                    while(!completed){
                        button.textContent=`Suppression… ${removed.toLocaleString('fr-FR')}`;
                        const result=await api('delete_all_insee_imports',{},{method:'POST',body:{chunk_size:5000}});
                        const payload=result.result||result;
                        removed+=Number(payload.deleted_rows||0);
                        completed=Boolean(payload.completed);
                    }
                    toast(i18n('{n} décès et tous les imports INSEE ont été supprimés.',{n:plural(removed,'fiche')}));
                    await openInseeImportsDialog();
                }catch(error){
                    button.disabled=false;
                    button.textContent='Tout supprimer';
                    toast(error.message,'error');
                }
            });
            $$('[data-delete-insee-import]',body).forEach(button=>button.addEventListener('click',async()=>{
                const filename=button.closest('tr')?.querySelector('strong')?.textContent||'ce fichier';
                if(!await confirmBox('Toutes les fiches décès venant de ce fichier seront retirées de la base.',{title:i18n('Supprimer l’import « {file} » ?',{file:filename}),okLabel:'Supprimer l’import'}))return;
                try{
                    button.disabled=true;
                    let removed=0, completed=false;
                    while(!completed){
                        button.textContent=`Suppression… ${removed.toLocaleString('fr-FR')}`;
                        const result=await api('delete_insee_import',{},{method:'POST',body:{id:button.dataset.deleteInseeImport,chunk_size:2000}});
                        const payload=result.result||result;
                        removed+=Number(payload.deleted_rows||0);
                        completed=Boolean(payload.completed);
                    }
                    toast(i18n('Import supprimé ({n}).',{n:plural(removed,'fiche retirée','fiches retirées')}));
                    await openInseeImportsDialog();
                }catch(error){
                    button.disabled=false;
                    button.textContent='Supprimer';
                    toast(error.message,'error');
                }
            }));
        }catch(error){
            body.innerHTML=`<p class="muted" style="color:var(--red)">${escapeHtml(error.message)}</p>`;
        }
    }

    async function renderTranscriptionSearch(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const q=(state.transcriptionSearch.q||state.research.q||'').trim();
        if(!q){$('#workspace').innerHTML=`<section class="page search-empty">${emptyState({icon:'📝',text:'Chercher dans les transcriptions',hint:'Entre un mot ou une expression pour retrouver les médias dont la transcription contient ce texte.'})}</section>`;return;}
        $('#workspace').innerHTML='<section class="loading-screen">'+window.LCNDA_UI.spinner('Recherche dans les transcriptions…')+'</section>';
        const data=await api('transcription_search',{q});
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const rows=data.media||[];
        state.currentListRows=rows;
        const results=state.researchDisplay==='list'?transcriptionSearchTableHtml(rows):`<div class="date-results">${rows.length?rows.map(transcriptionSearchCardHtml).join(''):empty('Aucune transcription ne contient ce texte.',{icon:'📝'})}</div>`;
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n('Transcriptions · OCR, HTR et saisie manuelle')}`,titleHtml:`« ${escapeHtml(q)} »`,help:`${plural(rows.length,'média trouvé','médias trouvés')}. ${i18n('Un clic ouvre le média et sa transcription.')}`,actions:window.LCNDA_EXT?.researchBar?window.LCNDA_EXT.researchBar.headActions():[]})}${results}</section>`;
        window.LCNDA_EXT?.researchBar?.bindDomExport($('#workspace .page'),i18n('Transcriptions « {q} »',{q}));
        if(rows.length)window.LCNDA_EXT?.researchKit?.table($('#workspace .page'),{key:'transcriptions',title:i18n('Transcriptions « {q} »',{q}),criteria:`${i18n('Transcriptions')} : « ${q} »`,columns:[i18n('Média'),i18n('Date'),i18n('Extrait')],list:rows,
            cells:m=>[transcriptionSearchTitle(m),m.date_text||'',m.excerpt||''],itemOf:m=>({kind:'media',ref_id:Number(m.id),title:transcriptionSearchTitle(m),value:m.excerpt||'',origin:{kind:'research',label:`${i18n('Transcriptions')} : « ${q} »`,url:''}})}); // 🧺 📎 (app-recherche-kit.js) ; pas de carte : un média n'a pas de lieu
        bindTableLinks();
    }

    function transcriptionSearchTitle(media){return media.title||media.document_title||media.attachment_label||media.filename||i18n('Média #{id}',{id:String(media.id)});}
    // 📄 d'où vient le texte : 📜 l'Atelier de transcription, 📝 le document (case de la visionneuse, OCR, HTR)
    function transcriptionSearchFrom(media){const a=Number(media.act_count)>0;return `<span class="tr-from" title="${escapeHtml(a?i18n('📜 Atelier de transcription'):i18n('📝 Transcription du document'))}">${a?'📜':'📝'}</span> `;}
    function transcriptionSearchPeople(media){return (media.people_links||[]).map(person=>`<button class="table-link" data-open-person="${person.id}">${escapeHtml(person.name||'Personne sans nom')}</button>`).join(', ')||'<span class="cell-muted">N/A</span>';}
    function transcriptionSearchTableHtml(rows){
        if(!rows.length)return empty('Aucune transcription ne contient ce texte.',{icon:'📝'});
        return `<div class="data-table-wrap"><table class="data-table sortable-table" data-sortbar="média"><thead><tr><th><button data-sort-column="0">${i18n('Média')}</button></th><th><button data-sort-column="1">${i18n('Date')}</button></th><th><button data-sort-column="2">${i18n('Relié à')}</button></th><th><button data-sort-column="3">Extrait</button></th></tr></thead><tbody>${rows.map(media=>`<tr><td data-sort-value="${escapeHtml(transcriptionSearchTitle(media).toLowerCase())}">${transcriptionSearchFrom(media)}<button class="table-link" data-open-media="${media.id}">${escapeHtml(transcriptionSearchTitle(media))}</button><small class="cell-muted">${escapeHtml(media.filename||'')}</small></td><td data-sort-value="${escapeHtml(media.date_text||'')}">${escapeHtml(ndDate(media.date_text)||'—')}</td><td data-sort-value="${escapeHtml(media.attachment_label||'')}">${escapeHtml(media.attachment_label||'Non rattaché')}<div>${transcriptionSearchPeople(media)}</div></td><td data-sort-value="${escapeHtml(media.excerpt||'')}">${escapeHtml(media.excerpt||'—')}</td></tr>`).join('')}</tbody></table></div>`;
    }
    function transcriptionSearchCardHtml(media){
        const title=transcriptionSearchTitle(media);
        return `<article class="date-result research-person-card"><div class="person-card-initial">${Number(media.act_count)>0?'📜':'TXT'}</div><div>${transcriptionSearchFrom(media)}<button class="table-link person-card-name" data-open-media="${media.id}">${escapeHtml(title)}</button><p>${escapeHtml([ndDate(media.date_text),media.attachment_label].filter(Boolean).join(' · ')||'Média')}</p><div class="research-matches"><span class="research-match event"><strong>Extrait</strong><small>${escapeHtml(media.excerpt||'—')}</small></span></div></div></article>`;
    }

    async function renderDateSearch(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const hasDate=state.dateSearch.mode==='exact'?state.dateSearch.values.trim():state.dateSearch.mode==='between'?(state.dateSearch.values.trim()&&(state.dateSearch.valueTo||'').trim()):(state.dateSearch.yearFrom||state.dateSearch.yearTo);
        if(!hasDate){$('#workspace').innerHTML=`<section class="page search-empty">${emptyState({icon:'📅',text:'Choisis une période',hint:'Renseigne une année de début et une année de fin, ou sélectionne « Date(s) précise(s) » ou « Entre deux dates précises » (les deux dates).'})}</section>`;return;}
        $('#workspace').innerHTML='<section class="loading-screen">'+window.LCNDA_UI.spinner('Recherche des événements…')+'</section>';
        const data=await api('date_search',{mode:state.dateSearch.mode,value_to:state.dateSearch.mode==='between'?(state.dateSearch.valueTo||''):'',year_from:state.dateSearch.yearFrom,year_to:state.dateSearch.yearTo,values:state.dateSearch.values,date_window_mode:state.dateSearch.dateWindowMode||'exact',date_window_days:state.dateSearch.dateWindowDays||'',event_type_id:state.dateSearch.eventTypeId,occupation:state.dateSearch.occupationId||'',place_id:state.dateSearch.placeId||0,q:state.research.q});
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const sortDir=state.dateSearch.sortDir==='desc'?'desc':'asc';
        const eventSortValue=event=>{const y=Number(event.year);return Number.isFinite(y)?y:(sortDir==='asc'?9999999:-9999999);};
        const events=[...data.events].sort((a,b)=>sortDir==='asc'?eventSortValue(a)-eventSortValue(b):eventSortValue(b)-eventSortValue(a));
        const selectedType=state.dateSearch.eventTypeId?state.bootstrap.eventTypes.find(type=>Number(type.id)===Number(state.dateSearch.eventTypeId))?.label:'Tous les événements';
        const title=state.dateSearch.mode==='range'?`${data.yearFrom} — ${data.yearTo}`:(data.windowLabel||state.dateSearch.values.replace(/\n+/g,' · '));
        const invalidNote=(data.invalidDates||[]).length?`<p class="muted">${i18n(data.invalidDates.length>1?'Dates non comprises : « {list} ». Écris-la au jour près : 24/08/1770, 1770-08-24 ou 24 août 1770.':'Date non comprise : « {list} ». Écris-la au jour près : 24/08/1770, 1770-08-24 ou 24 août 1770.',{list:escapeHtml(data.invalidDates.join(' », « '))})}</p>`:'';
        const results=invalidNote+(state.researchDisplay==='list'?dateTableHtml(events):`<div class="date-results">${events.length?events.map(dateEventHtml).join(''):empty('Aucun événement ne correspond à cette sélection.',{icon:'📅'})}</div>`);
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n('Dates')} · ${selectedType||i18n('Tous les événements')}`,title,help:`<span style="display:inline-flex;align-items:center;gap:.6rem;flex-wrap:wrap">${plural(events.length,'événement correspondant','événements correspondants')}.<button type="button" class="icon-button" id="date-sort-toggle" title="${sortDir==='asc'?'Chronologique (du plus ancien au plus récent)':'Anti-chronologique (du plus récent au plus ancien)'}" aria-label="${sortDir==='asc'?'Trier par ordre anti-chronologique':'Trier par ordre chronologique'}" style="font-size:15px">${sortDir==='asc'?'↑':'↓'}</button></span>`,actions:window.LCNDA_EXT?.researchBar?window.LCNDA_EXT.researchBar.headActions():[]})}${results}</section>`;bindTableLinks();
        $('#date-sort-toggle').addEventListener('click',()=>{state.dateSearch.sortDir=sortDir==='asc'?'desc':'asc';persistUiState();renderDateSearch();});
        window.LCNDA_EXT?.researchBar?.bindExportPrint($('#workspace .page'),()=>({title:`${i18n('Dates')} · ${title}`,head:[i18n('Personne'),i18n('Événement'),i18n('Date'),i18n('Lieu')],rows:events.map(event=>[(event.participants||[]).map(person=>person.name).join(' + '),event.type,event.date_text||event.year||'',placeDisplay(event)||''])}));
        if(events.length)window.LCNDA_EXT?.researchKit?.dates($('#workspace .page'),{events,title:`${i18n('Dates')} · ${title}`,criteria:`${i18n('Dates')} · ${selectedType||i18n('Tous les événements')} · ${title}`,placeOf:placeDisplay}); // 🗺 Carte · 🧺 📎 (app-recherche-kit.js)
    }

    function dateTableHtml(events){if(!events.length)return empty('Aucun événement ne correspond à cette sélection.',{icon:'📅'});return `<div class="data-table-wrap"><table class="data-table sortable-table" data-sortbar="événement"><thead><tr><th><button data-sort-column="0">Personne</button></th><th><button data-sort-column="1">Événement</button></th><th><button data-sort-column="2">${i18n('Date')}</button></th><th><button data-sort-column="3">Lieu</button></th></tr></thead><tbody>${events.map(event=>{const people=(event.participants||[]).map(person=>`<button class="table-link" data-open-person="${person.id}">${escapeHtml(person.name)}</button>`).join(' + ')||'—',place=placeDisplay(event);return `<tr><td data-sort-value="${escapeHtml((event.participants?.[0]?.name||'').toLowerCase())}">${people}</td><td data-sort-value="${escapeHtml(event.type.toLowerCase())}">${escapeHtml(event.type)}</td><td data-sort-value="${event.year||9999}">${escapeHtml(ndDate(event.date_text)||event.year||'—')}</td><td data-sort-value="${escapeHtml(place.toLowerCase())}">${escapeHtml(place||'—')}</td></tr>`;}).join('')}</tbody></table></div>`;}

    function dateEventHtml(event){
        const people=(event.participants||[]).map(person=>`<button class="table-link" data-open-person="${person.id}">${escapeHtml(person.name||'Personne sans nom')}</button>`).join('<span class="date-person-separator"> + </span>')||'<span>Personne non rattachée</span>';
        const place=placeDisplay(event);
        return `<article class="date-result" data-rk-row="${Number(event.id)}"><span class="event-icon" style="--event-color:${escapeHtml(/^#[0-9a-f]{6}$/i.test(String(event.color||''))?event.color:'#0066cc')}">${typeGlyph(event.icon,event.gedcom_tag)}</span><div><span class="eyebrow">${escapeHtml(ndDate(event.date_text)||event.year||'Date inconnue')}</span><h3>${escapeHtml(event.type)}</h3><div class="date-people">${people}</div>${place?`<p>${escapeHtml(place)}</p>`:''}</div></article>`;
    }

    // --- Recherche par proximité géographique et temporelle : « qui d'autre était dans cette commune à cette date ? » ---
    async function renderProximitySearch(token=++state.workspaceToken){
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const ps=state.proximitySearch;
        const exactMode=['exact','between'].includes(ps.dateMode);
        if(!ps.placeId||(exactMode?(!ps.exactDate||(ps.dateMode==='between'&&!ps.exactDateTo)):(!ps.yearFrom&&!ps.yearTo))){$('#workspace').innerHTML=`<section class="page search-empty">${emptyState({icon:'📍',text:'Choisis une commune et une date',hint:'Sélectionne une commune puis une période ou une date précise pour repérer qui d’autre y apparaît : voisins, témoins récurrents…'})}</section>`;return;}
        const radiusKm=Number(ps.radiusKm)||0;
        $('#workspace').innerHTML=`<section class="loading-screen">${window.LCNDA_UI.spinner(i18n(radiusKm>0?(exactMode?'Recherche des personnes présentes dans cette commune et dans un rayon de {km} km autour sur cette date…':'Recherche des personnes présentes dans cette commune et dans un rayon de {km} km autour sur cette période…'):(exactMode?'Recherche des personnes présentes dans cette commune sur cette date…':'Recherche des personnes présentes dans cette commune sur cette période…'),{km:radiusKm}))}</section>`;
        const data=await api('proximity_search',{place_id:ps.placeId,date_mode:ps.dateMode||'range',year_from:ps.yearFrom,year_to:ps.yearTo,exact_date:ps.exactDate||'',exact_date_to:ps.dateMode==='between'?(ps.exactDateTo||''):'',date_window_mode:ps.dateWindowMode||'exact',date_window_days:ps.dateWindowDays||'',radius_km:radiusKm});
        if(token!==state.workspaceToken||state.module!=='recherche')return;
        const radiusNote=data.radiusKm>0?` · ${i18n(data.geocoded===false?'rayon {km} km (commune non géolocalisée, résultat limité à la commune exacte)':'rayon {km} km',{km:data.radiusKm})}${(data.nearbyPlaces||[]).length?` · ${plural(data.nearbyPlaces.length,'commune voisine incluse','communes voisines incluses')}`:''}`:'';
        if((data.invalidDates||[]).length&&!data.dateLabel){$('#workspace').innerHTML=`<section class="page search-empty">${emptyState({icon:'⚠️',text:'Date non comprise',hint:i18n('« {list} » n’est pas une date du calendrier. Écris-la au jour près : 24/08/1770 (jour/mois/année), 1770-08-24 ou 24 août 1770.',{list:data.invalidDates.join(' », « ')})})}</section>`;return;}
        const dateLabel=data.dateLabel||(exactMode?ps.exactDate:`${data.yearFrom} — ${data.yearTo}`);
        const title=`${escapeHtml(data.placeName||ps.placeName)} · ${escapeHtml(dateLabel)}${escapeHtml(radiusNote)}`;
        const people=data.people||[];
        const results=people.length?`<div class="date-results">${people.map(p=>proximityPersonCard(p,radiusKm>0)).join('')}</div>`:empty(i18n(exactMode?'Aucune autre personne trouvée dans cette commune à ces dates (seuls les actes datés au jour près comptent).':'Aucune autre personne trouvée dans cette commune sur cette période.'),{icon:'🏘️'});
        $('#workspace').innerHTML=`<section class="page">${window.LCNDA_UI.pageHeader({where:`${i18n('Recherche')} · ${i18n('Proximité · qui d’autre était là ?')}`,titleHtml:title,help:plural(people.length,'personne repérée, classée par nombre d’occurrences.','personnes repérées, classées par nombre d’occurrences.'),actions:window.LCNDA_EXT?.researchBar?window.LCNDA_EXT.researchBar.headActions():[]})}${results}</section>`;bindTableLinks();
        const proxTitle=`${i18n('Proximité')} · ${data.placeName||ps.placeName||''} · ${dateLabel}`,proxRow=person=>[person.name||'',(person.events||[]).map(ev=>[ev.type,ev.date_text||ev.year,ev.place].filter(Boolean).join(' ')).join(' ; ')];
        const rbar=window.LCNDA_EXT?.researchBar,page=$('#workspace .page');
        if(rbar&&people.length)rbar.attach(page,people,{title:proxTitle,head:[i18n('Personne'),i18n('Événements')],row:proxRow,kit:false}); // ☑ cocher, 🏷, 📋 (app-recherche-outils.js)
        else rbar?.bindExportPrint(page,()=>({title:proxTitle,head:[i18n('Personne'),i18n('Événements')],rows:people.map(proxRow)}));
        if(people.length)window.LCNDA_EXT?.researchKit?.proximity(page,{data,people,title:proxTitle,criteria:`${i18n('Proximité · qui d’autre était là ?')} : ${data.placeName||ps.placeName||''} · ${dateLabel}${radiusNote}`}); // 🗺 Carte · 🧺 📎 (app-recherche-kit.js)
    }

    function proximityPersonCard(person,includesNearby=false){
        const roleLabel={principal:'Événement',famille:'Conjoint / famille',temoin:'Témoin'};
        const events=(person.events||[]).slice(0,8).map(ev=>`<span class="research-match ${ev.role==='temoin'?'event':'identity'}"><strong>${escapeHtml(roleLabel[ev.role]||'Événement')} — ${escapeHtml(ev.type||'')}</strong><small>${escapeHtml([ndDate(ev.date_text)||ev.year,ev.place].filter(Boolean).join(' — '))}</small></span>`).join('');
        const more=(person.events||[]).length>8?`<small class="cell-muted">+ ${plural(person.events.length-8,'autre')}</small>`:'';
        return `<article class="date-result research-person-card">${pickBox(person)}${window.LCNDA_UI?.avatarOn?.()?window.LCNDA_UI.avatar({...person,photo:person.portrait?`media/${encodeURIComponent(person.portrait)}`:''},48):`<div class="person-card-initial">${escapeHtml((person.name||'').trim().split(/\s+/).map(part=>part[0]||'').join('').slice(0,2).toUpperCase())}</div>`}<div><button class="table-link person-card-name" data-open-person="${person.id}">${escapeHtml(person.name||'Personne sans nom')}</button><p>${i18n(includesNearby?'{what} dans cette zone sur cette période':'{what} dans cette commune sur cette période',{what:plural(person.count,'occurrence')})}</p><div class="research-matches">${events}${more}</div></div></article>`;
    }

    window.LCNDA_PARTS = window.LCNDA_PARTS || {};
    Object.assign(window.LCNDA_PARTS, {renderResearch, renderResearchSidebar, inseeStartup});
    if (state.module === 'recherche' && state.bootstrap) renderSidebar(); // la colonne de gauche attendait ce fichier (sinon le démarrage s'en charge)
})();
