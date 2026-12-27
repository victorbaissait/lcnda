/* LCNDA — 📊 Graphiques (sorti d'app.js, sans changement : app.js garde de petits relais qui l'appellent).
 * Arbres, éventails, sabliers, parenté, réseaux, monographie de commune, implexe, distributions. Les statistiques (partagées avec le tableau de bord) restent dans app.js.
 */
(() => {
    'use strict';
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const listFmt = l => { try { return new Intl.ListFormat(window.LCNDA_I18N?.locale?.() || 'fr-FR', {type: 'conjunction'}).format(l); } catch (_) { return l.join(', '); } };
    const {$, $$, api, confirmBox, plural, applyGenderColorsToDocument, ascendantsTreeHtml, bindGraphExportControls, debounce, DEFAULT_GENDER_COLORS, defaultGraphStatsItems, descendantsTreeHtml, empty, emptyState, escapeHtml, getStatsColors, getTreeCardFields, graphExportToolbarHtml, loadLineage, openStatsColorsDialog, openViewDialog, orderedGraphDiagramItems, orderedGraphStatsItems, persistUiState, personName, relationYears, reloadBootstrap, renderGraphStats, renderSidebar, safeUrl, saveGenderColors, setModule, sidebarSignal, sideButton, state, summaryFromState, years} = window.LCNDA_APP;
    function renderGraphSidebar(content, footer) {
        if(state.graphTab!=='types')state.graphTab='types'; // « Enregistrées » est sa propre page (app-graphiques-onglets.js)
        content.innerHTML = `${window.LCNDA_EXT?.graphTabs?.html?.('types')||''}
            <div class="side-menu">
                ${orderedGraphDiagramItems().map(([key,num,label])=>sideButton(key,num,label,state.graphMode)).join('')}
            </div>${state.graphMode==='kinship'?kinshipSearchPanel():''}<div class="section-label">Statistiques</div><div class="side-menu">${orderedGraphStatsItems().map(([key,num,label],index)=>statsSideButton([key,label],index)).join('')}</div>${customStatsSideHtml()}`;
        footer.innerHTML = '<div style="display:flex;flex-direction:column;gap:8px"><button class="button small secondary" id="open-decor-tree" title="Éventail, roue ou arbre dessiné, en grand format, à retoucher puis imprimer">🌳 Arbre décoratif à imprimer</button><button class="button small secondary" id="open-stats-colors" title="La palette des statistiques et la couleur de chaque sexe">🎨 Couleurs des statistiques</button><button class="button small secondary" id="open-graph-reorder" title="L’ordre des diagrammes et des statistiques dans cette colonne, et ceux qu’on cache">⠿ Réordonner les graphiques</button></div>';
        window.LCNDA_EXT?.graphTabs?.bind?.(content); // 📊 ← → entre « Graphiques | Diagrammes | Enregistrées » (app-graphiques-onglets.js)
        window.LCNDA_SIDE_FOLDERS?.bind(content,{signal:sidebarSignal()}); // 📁 ouvrir, fermer, créer, renommer, supprimer, glisser
        content.addEventListener('click', async event => {
            const tab=event.target.closest('[data-graph-tab]');if(tab){if(window.LCNDA_EXT?.graphTabs)return window.LCNDA_EXT.graphTabs.select(tab.dataset.graphTab);/* 📈 « Diagrammes » : l'écran Diagrammes */state.graphTab=tab.dataset.graphTab;renderSidebar();return;}
            if(event.target.closest('[data-open-stats-editor]')){state.maintenanceTab='stats_editor';setModule('maintenance');return;}
            if(event.target.closest('[data-open-diagram-new]')){const D=window.LCNDA_EXT?.diagrammesOnglet;if(D?.go){D.go({view:'new',door:D.prefs?.().door||'ask'});return;}/* 📈 « ＋ Créer un diagramme » : l'onglet Diagrammes, « Nouveau diagramme » */window.LCNDA_EXT?.openDiagramEditor?.(null);return;}
            const mode=event.target.closest('[data-side-value]');if(mode){const value=mode.dataset.sideValue;if(value.startsWith('stats:')){state.graphMode='stats';state.graphStatsType=value.slice(6);state.graphStatsFrozenColors=null;}else if(value.startsWith('diagram:')){if(window.LCNDA_EXT?.diagrammesOnglet?.on?.()){window.LCNDA_EXT.openDiagram(Number(value.slice(8)));return;}/* 📈 onglet Diagrammes allumé : la liste reste ici, le diagramme s'ouvre là-bas */state.graphMode='diagram';state.graphDiagramId=Number(value.slice(8));}else{state.graphMode=value;state.graphStatsFrozenColors=null;}await renderGraph();renderSidebar();return;}
        },{signal:sidebarSignal()});
        $('#open-stats-colors')?.addEventListener('click',()=>openStatsColorsDialog());
        $('#open-graph-reorder')?.addEventListener('click',()=>window.LCNDA_APP.openGraphReorderDialog());
        $('#open-decor-tree')?.addEventListener('click',()=>window.LCNDA_EXT?.openDecorTree?.());
        if(state.graphMode==='kinship')bindKinshipSearch();
    }

    /** 💾 rouvrir une vue enregistrée (depuis la liste « Enregistrées », app-diagrammes-onglet.js) : ses réglages, puis Graphiques */
    function gpOpenView(id){
        const view=(state.bootstrap?.savedViews||[]).find(v=>v.module==='graph'&&Number(v.id)===Number(id));if(!view)return;
        state.graphTab='types';
            state.graphMode=view.config.mode||'ancestors';state.graphDepth=gpClampDepth(view.config.depth)||4;if(view.config.design)gpUseDesign(view.config.design);state.graphStatsType=view.config.statsType||state.graphStatsType;state.graphStatsYearFrom=view.config.graphStatsYearFrom??'';state.graphStatsYearTo=view.config.graphStatsYearTo??'';if(view.config.kinship)state.graphKinship={...state.graphKinship,...view.config.kinship};// Restore frozen colors if saved with this view
            state.graphStatsFrozenColors=Array.isArray(view.config.statsColors)&&view.config.statsColors.length?view.config.statsColors:null;state.graphStatsLimit=view.config.graphStatsLimit??'';state.graphStatsGender=view.config.graphStatsGender??'';state.graphStatsRules=Array.isArray(view.config.graphStatsRules)?view.config.graphStatsRules:[];state.graphStatsMatch=view.config.graphStatsMatch==='any'?'any':'all';if(view.config.placeMonograph)state.graphPlaceMonograph={...state.graphPlaceMonograph,...view.config.placeMonograph};if(view.config.personId)state.currentPersonId=Number(view.config.personId);
            if(view.config.genderColors&&view.config.mode!=='stats'&&view.config.mode!=='distribution'){const gc=view.config.genderColors;saveGenderColors({male:{bg:gc.male?.bg||DEFAULT_GENDER_COLORS.male.bg,text:gc.male?.text||DEFAULT_GENDER_COLORS.male.text},female:{bg:gc.female?.bg||DEFAULT_GENDER_COLORS.female.bg,text:gc.female?.text||DEFAULT_GENDER_COLORS.female.text},unknown:{bg:gc.unknown?.bg||DEFAULT_GENDER_COLORS.unknown.bg,text:gc.unknown?.text||DEFAULT_GENDER_COLORS.unknown.text}});applyGenderColorsToDocument();}else if(view.config.mode!=='stats'&&view.config.mode!=='distribution'){applyGenderColorsToDocument();}
        persistUiState();
        return setModule('graphiques');
    }
    (window.LCNDA_EXT=window.LCNDA_EXT||{}).openGraphView=gpOpenView;
    /** 💾 Enregistrer la vue (barre d'outils, même place dans Graphiques et Carte) */
    function saveGraphView(){
        const config={mode:state.graphMode,depth:state.graphDepth,statsType:state.graphStatsType,graphStatsYearFrom:state.graphStatsYearFrom,graphStatsYearTo:state.graphStatsYearTo,graphStatsLimit:state.graphStatsLimit,graphStatsRules:state.graphStatsRules,graphStatsMatch:state.graphStatsMatch==='any'?'any':'all',graphStatsGender:state.graphStatsGender,personId:state.currentPersonId,kinship:state.graphKinship,placeMonograph:state.graphPlaceMonograph};
        if(state.graphMode==='stats')config.statsColors=getStatsColors(); // la palette du moment, pour une vue de statistique
        const design=gpDesignForView();if(design)config.design=design; // 🎨 le design d'arbre du moment (rouvert avec la vue)
        openViewDialog('graph',config);
    }
    /** 🔍 Menu de choix unique ; champ caché sans name (le graphique lit le choix par picker-change). */
    const pk = o => (window.LCNDA_PICKER?.pickerField(o) || '').replace(` name="${o.name}"`, '');
    const pkPerson = (id, name) => Number(id) ? {id: Number(id), title: name || '', kind: 'person'} : null;
    function kinshipSearchPanel(){return `<div class="kinship-search"><div class="pk-host"><span>Première personne</span><div id="kinship-from-search">${pk({name:'kinship_from',kind:'person',allowCreate:false,value:pkPerson(state.graphKinship.from,state.graphKinship.fromName)})}</div></div><div class="pk-host"><span>Deuxième personne</span><div id="kinship-to-search">${pk({name:'kinship_to',kind:'person',allowCreate:false,value:pkPerson(state.graphKinship.to,state.graphKinship.toName)})}</div></div><button class="button" id="show-kinship" ${state.graphKinship.from&&state.graphKinship.to?'':'disabled'}>Afficher le lien</button></div>`;}
    function bindKinshipSearch(){['from','to'].forEach(side=>{$(`#kinship-${side}-search`)?.addEventListener('picker-change',event=>{const it=event.detail.item;state.graphKinship[side]=it&&!it.free?Number(it.id):0;state.graphKinship[`${side}Name`]=it?it.title:'';$('#show-kinship').disabled=!(state.graphKinship.from&&state.graphKinship.to);persistUiState();});});$('#show-kinship').addEventListener('click',()=>renderGraph());}
    function graphComparePanelHtml(){
        if(!state.graphCompare.enabled)return '';
        return `<div class="graph-compare-panel"><label>Orientation <select id="graph-compare-orientation"><option value="vertical" ${state.graphCompare.orientation==='vertical'?'selected':''}>Côte à côte</option><option value="horizontal" ${state.graphCompare.orientation==='horizontal'?'selected':''}>Dessus / dessous</option></select></label><div class="pk-host"><span>Personne A</span><div id="graph-compare-a-search">${pk({name:'graph_compare_a',kind:'person',allowCreate:false,value:pkPerson(state.graphCompare.a,state.graphCompare.aName)})}</div></div><div class="pk-host"><span>Personne B</span><div id="graph-compare-b-search">${pk({name:'graph_compare_b',kind:'person',allowCreate:false,value:pkPerson(state.graphCompare.b,state.graphCompare.bName)})}</div></div><button type="button" class="button small" id="graph-compare-apply" ${state.graphCompare.a&&state.graphCompare.b?'':'disabled'}>Comparer</button></div>`;
    }
    function bindGraphCompareControls(){
        const toggle=$('#graph-compare-toggle');
        if(toggle)toggle.addEventListener('click',async()=>{state.graphCompare.enabled=!state.graphCompare.enabled;persistUiState();await renderGraph();});
        const orientation=$('#graph-compare-orientation');
        if(orientation)orientation.addEventListener('change',async event=>{state.graphCompare.orientation=event.target.value;persistUiState();await renderGraph();});
        // personnes A et B : menu de choix unique
        ['a','b'].forEach(side=>{
            $(`#graph-compare-${side}-search`)?.addEventListener('picker-change',event=>{
                const it=event.detail.item;
                state.graphCompare[side]=it&&!it.free?Number(it.id):0;
                state.graphCompare[`${side}Name`]=it?it.title:'';
                const apply=$('#graph-compare-apply');if(apply)apply.disabled=!(state.graphCompare.a&&state.graphCompare.b);
                persistUiState();
            });
        });
        $('#graph-compare-apply')?.addEventListener('click',()=>renderGraph());
    }
    function graphStatsOptions(){return defaultGraphStatsItems;}
    /** Graphiques → « Mes graphiques » : ceux faits dans Réglages → Éditeur de graphiques */
function customStatsSideHtml(){const items=window.LCNDA_EXT?.customStatItems?.()||[];const isActive=key=>state.graphMode==='stats'&&state.graphStatsType===key;const itemHtml=(key,label,index)=>`<button class="side-menu-item ${isActive(key)?'is-active':''}" data-side-value="stats:${escapeHtml(key)}"><span class="side-number">M${index+1}</span>${escapeHtml(label)}</button>`;const footer='<button class="side-menu-item" type="button" data-open-stats-editor><span class="side-number">+</span>Créer un graphique</button>';const SF=window.LCNDA_SIDE_FOLDERS;/* 📁 dossiers et sous-dossiers (app-side-folders.js) */return (SF?SF.sectionHtml('graph',{label:'Mes graphiques',items,isActive,itemHtml,footer}):`<div class="section-label">Mes graphiques</div><div class="side-menu">${items.map(([key,label],index)=>itemHtml(key,label,index)).join('')}${footer}</div>`)+diagramsSideHtml();}
    /** Graphiques → « Mes diagrammes » (hémicycles, frises, camemberts… faits à la main ou avec les chiffres de l'app) */
function diagramsSideHtml(){const items=window.LCNDA_EXT?.diagramItems?.()||[];const isActive=id=>state.graphMode==='diagram'&&Number(state.graphDiagramId)===Number(id);const itemHtml=(id,label,index)=>`<button class="side-menu-item ${isActive(id)?'is-active':''}" data-side-value="diagram:${Number(id)}"><span class="side-number">D${index+1}</span>${escapeHtml(label)}</button>`;const footer='<button class="side-menu-item" type="button" data-open-diagram-new><span class="side-number">+</span>Créer un diagramme</button>';const SF=window.LCNDA_SIDE_FOLDERS;/* 📁 dossiers et sous-dossiers ; on y range aussi en glissant */return SF?SF.sectionHtml('diagram',{label:'Mes diagrammes',items,isActive,itemHtml,footer}):`<div class="section-label">Mes diagrammes</div><div class="side-menu">${items.map(([id,label],index)=>itemHtml(id,label,index)).join('')}${footer}</div>`;}
function statsSideButton([type,label],index){return `<button class="side-menu-item ${state.graphMode==='stats'&&state.graphStatsType===type?'is-active':''}" data-side-value="stats:${type}"><span class="side-number">S${index+1}</span>${label}</button>`;}
    const DIAGRAM_MODES = new Set(['ancestors','descendants','hourglass','fan','kinship','social','occupations','migrations','household','square','circular','symmetric','fractal','genogram']);
    function renderGraphNetwork(data){
        if(data.kind==='household'){
            const households=data.households||[];
            return households.length?`<div class="household-view">${households.map(h=>`<section class="household-card"><header><span class="eyebrow">RECENSEMENT</span><h3>${escapeHtml(h.year||'Année non renseignée')}${h.place?` · ${escapeHtml(h.place)}`:''}</h3><p>${escapeHtml(h.address||'Adresse non renseignée')}</p></header><div class="household-members">${(h.members||[]).map(member=>member.person_id?`<button class="household-member" data-tree-person="${member.person_id}"><strong>${escapeHtml(member.name||'Personne sans nom')}</strong><small>${escapeHtml([member.role,member.occupation].filter(Boolean).join(' · ')||'Membre du foyer')}</small></button>`:`<div class="household-member"><strong>${escapeHtml(member.name||'Personne non liée')}</strong><small>${escapeHtml([member.role,member.occupation].filter(Boolean).join(' · ')||'Membre du foyer')}</small></div>`).join('')||empty('Aucun membre relevé.',{icon:'👥'})}</div></section>`).join('')}</div>`:emptyState({text: 'Aucune maisonnée recensée pour cette personne.', icon:'🏠',hint:'Ajoute des recensements depuis sa fiche.'});
        }
        const nodes=data.nodes||[],edges=data.edges||[];
        if(nodes.length<2)return empty(data.kind==='migrations'?'Aucun déplacement entre deux lieux géocodés n’est encore disponible pour cette branche.':'Pas encore assez de liens renseignés pour dessiner ce graphe.');
        const width=Math.max(1000,Math.min(2600,620+nodes.length*104));
        const height=Math.max(600,Math.min(1500,480+Math.ceil(nodes.length/7)*170));
        const center={x:width/2,y:height/2};
        const positions=new Map();
        const root=nodes.find(node=>node.kind==='root')||nodes[0];
        positions.set(root.id,center);
        const others=nodes.filter(node=>node.id!==root.id);
        others.forEach((node,index)=>{const ring=1+Math.floor(index/12);const ringStart=(ring-1)*12;const count=Math.min(12,others.length-ringStart);const ringIndex=index-ringStart;const angle=(Math.PI*2*(ringIndex/Math.max(1,count)))-Math.PI/2;const radius=160+(ring-1)*175;positions.set(node.id,{x:center.x+Math.cos(angle)*radius,y:center.y+Math.sin(angle)*radius});});
        const edgeHtml=edges.map(edge=>{const a=positions.get(edge.source),b=positions.get(edge.target);if(!a||!b)return '';const label=edge.count>1?`${edge.label} (${edge.count})`:edge.label;return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"><title>${escapeHtml(label)}</title></line>`;}).join('');
        const nodeHtml=nodes.map(node=>{const pos=positions.get(node.id)||center;const body=`<strong>${escapeHtml(node.label||'Sans nom')}</strong><small>${escapeHtml(node.subtitle||'')}</small>`;return node.person_id?`<button class="network-node ${node.kind==='root'?'is-root':''}" style="left:${pos.x}px;top:${pos.y}px" data-tree-person="${node.person_id}">${body}</button>`:`<div class="network-node ${node.kind==='root'?'is-root':''}" style="left:${pos.x}px;top:${pos.y}px">${body}</div>`;}).join('');
        const title={social:'Réseau social',occupations:'Métiers transmis',migrations:'Migrations de la branche'}[data.kind]||'Réseau';
        return `<section class="network-graph"><header><span class="eyebrow">${escapeHtml(title)}</span><p>${i18n('{nodes} · {links}. Survole un lien pour voir sa nature et clique sur une personne pour ouvrir sa fiche.',{nodes:plural(nodes.length,'nœud'),links:plural(edges.length,'lien')})}</p></header><div class="network-stage" style="width:${width}px;height:${height}px"><svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${edgeHtml}</svg>${nodeHtml}</div></section>`;
    }

    function placeMonographRows(items, render, emptyMessage){
        return items?.length ? `<div class="place-monograph-rows">${items.map(render).join('')}</div>` : `<p class="place-monograph-empty">${escapeHtml(emptyMessage)}</p>`;
    }

    function placeMonographSection(label, count, body, tone=''){
        return `<section class="place-monograph-section ${tone?`is-${tone}`:''}"><header><span class="eyebrow">${escapeHtml(label)}</span><strong>${Number(count||0)}</strong></header>${body}</section>`;
    }

    async function renderPlaceMonograph(token=++state.workspaceToken){
        const cfg=state.graphPlaceMonograph;
        const data=await api('place_monograph',{
            place_id:cfg.id||0,place_name:cfg.name||'',county:cfg.county||'',state:cfg.state||'',country:cfg.country||'',
            year_from:cfg.yearFrom||'',year_to:cfg.yearTo||'',event_type_id:cfg.eventTypeId||0,
            show_events:cfg.showEvents?1:0,show_digests:cfg.showDigests?1:0,show_battues:cfg.showBattues?1:0,show_cemetery:cfg.showCemetery?1:0,
        });
        if(token!==state.workspaceToken||state.module!=='graphiques')return;
        const place=data.place||{};
        const title=place.name||cfg.name||'Monographie de commune';
        const typeOptions=(data.event_types||[]).map(type=>`<option value="${type.id}" ${Number(cfg.eventTypeId)===Number(type.id)?'selected':''}>${escapeHtml(type.label)}</option>`).join('');
        const activeFilters=`<div class="place-monograph-filter">
            <div class="place-monograph-search-wrap pk-host"><span>Commune</span><div id="place-monograph-search">${pk({name:'place_monograph',kind:'place',allowCreate:false,value:Number(cfg.id)?{id:Number(cfg.id),title:cfg.name||'',name:cfg.name||'',kind:'place',short:cfg.county||''}:null})}</div></div>
            <label>${i18n('De')}<input id="place-monograph-from" inputmode="numeric" value="${escapeHtml(cfg.yearFrom||'')}" placeholder="Année"></label>
            <label>À<input id="place-monograph-to" inputmode="numeric" value="${escapeHtml(cfg.yearTo||'')}" placeholder="Année"></label>
            <label>Type d’acte<select id="place-monograph-type"><option value="0">Tous les actes</option>${typeOptions}</select></label>
            <div class="place-monograph-checks">
                <label><input id="place-monograph-events" type="checkbox" ${cfg.showEvents?'checked':''}> Actes rattachés</label>
                <label><input id="place-monograph-digests" type="checkbox" ${cfg.showDigests?'checked':''}> Dépouillements</label>
                <label><input id="place-monograph-battues" type="checkbox" ${cfg.showBattues?'checked':''}> Battues</label>
                <label><input id="place-monograph-cemetery" type="checkbox" ${cfg.showCemetery?'checked':''}> Cimetière</label>
            </div><button class="button" id="place-monograph-refresh">Actualiser</button>
        </div>`;
        let body=empty('Choisis une commune pour afficher les actes, dépouillements, battues et sépultures liés à ce lieu.',{icon:'🏘️'});
        if(data.ready){
            const counts=data.counts||{};
            const metrics=[['Actes liés',counts.events],['Personnes',counts.people],['Recensements',counts.census],['Dépouillements',counts.digests],['Battues',counts.battues],['Sépultures',counts.graves]];
            const events=placeMonographRows(data.events||[],row=>`<article class="place-monograph-row" data-mp-event="${Number(row.id)||''}"><div><strong>${escapeHtml(row.type_label||'Événement')} ${row.date_text?`· ${escapeHtml(row.date_text)}`:''}</strong><small>${escapeHtml(row.person_id?row.person_name:([row.partner1_name,row.partner2_name].filter(Boolean).join(' et ')||'Personne non liée'))}${row.description?` · ${escapeHtml(row.description)}`:''}</small></div><span class="place-monograph-open">${row.person_id?`<button class="button small secondary" data-monograph-person="${row.person_id}">Ouvrir</button>`:[[row.partner1_id,row.partner1_name],[row.partner2_id,row.partner2_name]].filter(([id])=>id).map(([id,name])=>`<button class="button small secondary" data-monograph-person="${id}">Ouvrir ${escapeHtml(String(name||'').split(' ')[0])}</button>`).join('')}</span></article>`,'Aucun acte pour ces filtres.');
            const census=placeMonographRows(data.census||[],row=>`<article class="place-monograph-row"><div><strong>${escapeHtml(row.year||'Année non renseignée')} · Recensement</strong><small>${escapeHtml([row.address,row.status].filter(Boolean).join(' · ')||'Sans précision')}</small></div></article>`,'Aucun recensement pour ces filtres.');
            const digests=placeMonographRows(data.digests||[],row=>`<article class="place-monograph-row"><div><strong>${escapeHtml(row.record_label||row.record_type||'Dépouillement')} ${row.year_text?`· ${escapeHtml(row.year_text)}`:''}</strong><small>${escapeHtml([row.archive_reference,row.status_label,row.archive_service].filter(Boolean).join(' · ')||'Sans cote')}</small></div>${row.archive_url?`${window.LCNDA_UI.extLink(safeUrl(row.archive_url), '', {cls: 'button small secondary', title: 'Archive'})}`:''}</article>`,'Aucun dépouillement enregistré pour ces filtres.');
            const battues=placeMonographRows(data.battues||[],row=>`<article class="place-monograph-row"><div><strong>${escapeHtml(row.title||'Battue sans titre')}</strong><small>${escapeHtml(row.target_text||row.status_label||'')}</small></div><button class="button small secondary" data-monograph-battue="${row.id}">Ouvrir</button></article>`,'Aucune battue ne démarre dans cette commune.');
            const graves=placeMonographRows(data.graves||[],row=>`<article class="place-monograph-row"><div><strong>${escapeHtml(row.cemetery_name||'Sépulture')}</strong><small>${escapeHtml([row.address,row.person_names].filter(Boolean).join(' · ')||'Sans précision')}</small></div></article>`,'Aucune sépulture renseignée dans cette commune.');
            body=`<div class="place-monograph-summary"><div><span class="eyebrow">LIEU</span><h2 class="place-monograph-title">${escapeHtml(title)}</h2><p>${escapeHtml([place.subdivision,place.county,place.state,place.country].filter(Boolean).join(' · ')||'')}</p>${Number(place.id)?`<div class="wx-alt-host" data-wx-place-alt="${Number(place.id)}"></div>`:''}${window.LCNDA_EXT?.sourcesOuvertes2?.placeHtml?.(place)||''}${window.LCNDA_EXT?.sourcesOuvertes4?.placeHtml?.(place)||''}${window.LCNDA_EXT?.sourcesOuvertes7?.placeHtml?.(place)||''}</div>${place.latitude!==null&&place.longitude!==null?`<button class="button secondary" id="place-monograph-map">Voir sur la carte</button>`:''}</div>
                <div class="place-monograph-metrics">${metrics.map(([label,value])=>`<div><strong>${Number(value||0)}</strong><span>${label}</span></div>`).join('')}</div>
                <div class="place-monograph-sections">
                    ${cfg.showEvents?placeMonographSection('Actes rattachés',counts.events,events,'events'):''}
                    ${cfg.showEvents&&Number(counts.census||0)?placeMonographSection('Recensements',counts.census,census,'census'):''}
                    ${cfg.showDigests?placeMonographSection('Dépouillements',counts.digests,digests,'digests'):''}
                    ${cfg.showBattues?placeMonographSection('Battues',counts.battues,battues,'battues'):''}
                    ${cfg.showCemetery?placeMonographSection('Cimetière',counts.graves,graves,'cemetery'):''}
                    ${Number(place.id)?`<div class="place-monograph-postcards" data-cpo-host data-cpo-place="${Number(place.id)}" data-cpo-name="${escapeHtml(place.name||'')}"></div>`:''}
                    ${Number(place.id)?`<div class="place-monograph-images" data-pli-host data-pli-place="${Number(place.id)}" data-pli-name="${escapeHtml(place.name||'')}" data-pli-lat="${place.latitude??''}" data-pli-lon="${place.longitude??''}"></div>`:''}
                </div>`;
        }
        $('#workspace').innerHTML=`<section class="graph-layout place-monograph-layout"><div class="tool-strip"><span class="eyebrow">GRAPHIQUES · LIEUX</span><span class="spacer"></span>${graphExportToolbarHtml()}</div><main class="place-monograph-stage"><div class="place-monograph-shell"><header class="place-monograph-head"><span class="eyebrow">SYNTHÈSE LOCALE</span><h1>Monographie de commune</h1><p>Regroupe les sources et recherches déjà rattachées à un même lieu.</p></header>${activeFilters}${body}</div></main></section>`;
        document.querySelectorAll('#workspace [data-wx-place-alt]').forEach(h=>window.LCNDA_EXT?.meteo?.placeAltitudeInto?.(h)); // 🌦 ⛰ altitude du lieu (heritage-meteo.js)
        // Organisation propre à un widget ou un onglet (écran intégré) : ordre et parties montrées
        const own=window.LCNDA_SCREEN_LAYOUT,mplus=window.LCNDA_EXT?.monographiePlus; // 📜 ⚙︎ Personnaliser, parties ajoutées (heritage-monographie-plus.js) : il range tout, ce cadre-ci compris
        if(window.LCNDA_EXT)window.LCNDA_EXT.lastMonograph={place,cfg,data};
        if(mplus)mplus.mount({place,cfg,data});
        else if(own?.kind==='monograph'&&Array.isArray(own.order)){
            const hide=new Set(own.hidden||[]),box=$('.place-monograph-sections');
            if(hide.has('filters'))$('.place-monograph-filter')?.setAttribute('hidden','');
            if(hide.has('metrics'))$('.place-monograph-metrics')?.setAttribute('hidden','');
            if(box)own.order.forEach(k=>{const el=box.querySelector(`.place-monograph-section.is-${k==='cemetery'?'cemetery':k}`);if(el){if(hide.has(k))el.hidden=true;box.appendChild(el);}});
        }
        const saveFilters=()=>{cfg.yearFrom=$('#place-monograph-from').value.trim();cfg.yearTo=$('#place-monograph-to').value.trim();cfg.eventTypeId=Number($('#place-monograph-type').value||0);cfg.showEvents=$('#place-monograph-events').checked;cfg.showDigests=$('#place-monograph-digests').checked;cfg.showBattues=$('#place-monograph-battues').checked;cfg.showCemetery=$('#place-monograph-cemetery').checked;persistUiState();};
        $('#place-monograph-refresh').addEventListener('click',async()=>{saveFilters();await renderPlaceMonograph();});
        // la commune : menu de choix unique (lieux de la base, communes de France, villes du monde) ; les coordonnées viennent de place_name_search
        $('#place-monograph-search').addEventListener('picker-change',async event=>{
            const it=event.detail.item;
            if(!it||it.free){Object.assign(cfg,{name:'',id:0,county:'',state:'',country:'',latitude:null,longitude:null});persistUiState();await renderPlaceMonograph();return;}
            Object.assign(cfg,{id:Number(it.id),name:it.name||it.title,county:it.county||'',state:it.state_name||'',country:'',latitude:null,longitude:null});
            try{const found=await api('place_name_search',{q:it.name||it.title});const same=(found.places||[]).find(p=>Number(p.id)===Number(it.id));if(same)Object.assign(cfg,{county:same.county||cfg.county,state:same.state||cfg.state,country:same.country||'',latitude:same.latitude??null,longitude:same.longitude??null});}catch(_){}
            persistUiState();await renderPlaceMonograph();
        });
        $('#place-monograph-map')?.addEventListener('click',()=>{state.mapCenter={lat:Number(place.latitude),lon:Number(place.longitude)};state.mapKeepCenter=true;setModule('carte');});
        $$('[data-monograph-person]').forEach(button=>button.addEventListener('click',()=>{state.currentPersonId=Number(button.dataset.monographPerson);setModule('personnes');}));
        $$('[data-monograph-battue]').forEach(button=>button.addEventListener('click',()=>{state.currentBattueId=Number(button.dataset.monographBattue);state.enquetesTab='battue';setModule('enquetes');}));
        bindGraphExportControls();
    }
    /** Implexe : ancêtres présents à plusieurs places de l'ascendance, et taux par génération. */
    function renderImplexe(data,root){
        const rootName=personName(root||{})||i18n('cette personne');
        const sosaList=list=>listFmt(list.map(n=>`Sosa ${n}`));
        const row=item=>`<li class="implexe-row${item.entry?' is-entry':''}"><button class="table-link" type="button" data-tree-person="${item.id}">${escapeHtml(personName(item.person||{}))}</button> <small>${escapeHtml(years(item.person||{}))}</small><span>${i18n('est {list}',{list:escapeHtml(sosaList(item.sosas))})}${item.count>item.sosas.length?` ${i18n('(… {n} places en tout)',{n:item.count})}`:''} · ${i18n(item.generations.length>1?'générations {list}':'génération {list}',{list:item.generations.join(', ')})}</span></li>`;
        const entries=data.repeated.filter(item=>item.entry),others=data.repeated.filter(item=>!item.entry);
        const table=`<table class="implexe-table"><thead><tr><th>Génération</th><th>Places théoriques</th><th>Places connues</th><th>Personnes différentes</th><th>Implexe</th><th>Implexe cumulé</th></tr></thead><tbody>${data.generations.map(g=>`<tr><td>${g.generation}</td><td>${g.theoretical===null?'—':Number(g.theoretical).toLocaleString('fr-FR')}</td><td>${g.slots}</td><td>${g.people}</td><td>${String(g.rate).replace('.',',')} %</td><td>${String(g.cumulative_rate).replace('.',',')} %</td></tr>`).join('')}</tbody></table>`;
        return `<div class="implexe-view"><span class="eyebrow">IMPLEXE</span><h2>${i18n('Ancêtres répétés de {name}',{name:escapeHtml(rootName)})}</h2>
            <p class="muted">Quand deux ancêtres sont cousins, leurs propres ancêtres apparaissent plusieurs fois dans l’arbre : c’est l’implexe. Seules les filiations biologiques comptent. Le taux = 1 − personnes différentes ÷ places connues.</p>
            <div class="implexe-summary"><div><strong>${data.slots}</strong><span>places connues</span></div><div><strong>${data.people}</strong><span>ancêtres différents</span></div><div><strong>${String(data.rate).replace('.',',')} %</strong><span>implexe global</span></div><div><strong>${data.repeated_total}</strong><span>ancêtres répétés</span></div></div>
            ${data.truncated?'<p class="muted">Calcul arrêté : arbre trop grand.</p>':''}
            ${data.repeated_total?`<h3>Les couples communs les plus proches</h3><p class="muted">C’est ici que les branches se rejoignent ; leurs ancêtres sont répétés à leur suite.</p><ul class="implexe-list">${entries.map(row).join('')}</ul>${others.length?`<details class="implexe-more"><summary>${i18n('Voir aussi leurs ancêtres répétés ({n})',{n:others.length})}</summary><ul class="implexe-list">${others.map(row).join('')}</ul></details>`:''}`:empty('Aucun ancêtre répété : chaque ancêtre connu n’apparaît qu’une fois.',{icon:'✅'})}
            <h3>Par génération</h3><div class="implexe-table-wrap">${table}</div></div>`;
    }
    async function renderGraph(token=++state.workspaceToken) {
        const before=$('#workspace')?.firstElementChild||null; // ce qui est à l'écran avant ce dessin
        // l'attente ne remplace que ce qui était là avant : une page déjà dessinée qui attend encore ses chiffres (Mes graphiques…) reste, sinon la suite écrit dans le vide (« setting 'innerHTML' »)
        const waitTimer=setTimeout(()=>{if(token!==state.workspaceToken||state.module!=='graphiques'||($('#workspace')?.firstElementChild||null)!==before)return;const st=$('#workspace .tree-stage, #workspace .stats-stage');if(st)st.classList.add('is-loading');else $('#workspace').innerHTML=window.LCNDA_UI?.spinner?.(i18n('Chargement du graphique…'))||'';},250); // R10 : l'attente commune (C7)
        try{
            // 🪪 la fiche pas encore chargée (on arrive tout droit sur Graphiques) : son nom, demandé au serveur — jamais « Personne #N »
            // (après l'attente armée : le sablier s'affiche pendant cette demande aussi)
            let current=summaryFromState();
            if(current.unknownName&&state.currentPersonId)current=(await window.LCNDA_APP.ensurePersonName?.(state.currentPersonId))||current;
            if(token!==state.workspaceToken)return;
            return await renderGraphInner(token,current);
        }finally{clearTimeout(waitTimer);}
    }
    async function renderGraphInner(token,current){
        gpRenderStart();
        if (state.graphMode === 'stats') { await renderGraphStats(token); return gpAfterRender(); }
        if (state.graphMode === 'place_monograph') { await renderPlaceMonograph(token); return gpAfterRender(); }
        if (state.graphMode === 'diagram' && window.LCNDA_EXT?.renderDiagramPage) { await window.LCNDA_EXT.renderDiagramPage(token, Number(state.graphDiagramId) || 0); return gpAfterRender(); }
        let stageHtml = '';
        if(state.graphMode==='distribution'){
            const data=await api('graph_distribution',{name_mode:state.distributionNameMode});if(token!==state.workspaceToken||state.module!=='graphiques')return;stageHtml=renderDistributionDiagram(data);
        } else if(['social','occupations','migrations','household'].includes(state.graphMode)){
            const data=await api('graph_network',{kind:state.graphMode,id:state.currentPersonId});if(token!==state.workspaceToken||state.module!=='graphiques')return;stageHtml=renderGraphNetwork(data);
        } else if(state.graphMode==='lineage'){
            const depth=Math.min(8,state.graphDepth||3);
            const data=await loadLineage(state.currentPersonId,depth,depth);if(token!==state.workspaceToken||state.module!=='graphiques')return;
            stageHtml=`<div class="lineage-graph"><section><h3>Ascendants</h3>${ascendantsTreeHtml(data)}</section><section><h3>Descendants</h3>${descendantsTreeHtml(data)}</section>${state.graphDepth>8?'<p class="muted">Limité à 8 générations dans cette vue.</p>':''}</div>`;
        } else if(state.graphMode==='implexe'){
            const data=await api('implexe',{id:state.currentPersonId});if(token!==state.workspaceToken||state.module!=='graphiques')return;stageHtml=renderImplexe(data,current);
        } else if(state.graphMode==='kinship'){
            if(!state.graphKinship.from||!state.graphKinship.to)stageHtml=`<div class="kinship-empty"><span class="eyebrow">LIENS DE PARENTÉ</span><h2>Choisis deux personnes</h2><p>Recherche les deux individus dans la colonne de gauche pour afficher le chemin familial le plus court.</p></div>`;
            else{const data=await api('kinship',{from:state.graphKinship.from,to:state.graphKinship.to});if(token!==state.workspaceToken||state.module!=='graphiques')return;stageHtml=data.path.length?`<div class="kinship-path">${data.path.map((person,index)=>`${index?`<div class="kinship-connector"><span>${escapeHtml(data.relations[index-1]||'lié à')}</span><i>→</i></div>`:''}<button class="kinship-person gender-${person.gender||'unknown'} ${index===0||index===data.path.length-1?'is-endpoint':''}" data-tree-person="${person.id}">${person.portrait?`<img src="media/${encodeURIComponent(person.portrait)}" alt="">`:'<span class="kinship-initial">'+escapeHtml((person.first_name?.[0]||'')+(person.last_name?.[0]||''))+'</span>'}<strong>${escapeHtml(personName(person))}</strong><small>${escapeHtml(years(person))}</small></button>`).join('')}</div><p class="kinship-summary">${i18n('{links} entre les deux personnes.',{links:plural(data.length,'lien')})}</p>`:empty('Aucun chemin familial trouvé entre ces deux personnes.',{icon:'🔗'})}
        } else if(state.graphMode==='occtree'&&window.LCNDA_EXT?.occTree){ // 🧬 Arbre des métiers (heritage-metiers-arbre.js)
            stageHtml=await window.LCNDA_EXT.occTree.stage(token);if(token!==state.workspaceToken||state.module!=='graphiques')return;
        } else if(['square','circular','symmetric','fractal','genogram'].includes(state.graphMode)){
            const cap=SPECIAL_CAPS[state.graphMode]||15,depth=Math.min(cap,gpDepth());
            const data=await api('tree',gpTreeParams(state.currentPersonId,'ancestors',depth));if(token!==state.workspaceToken||state.module!=='graphiques')return;
            const info=gpPrepTree(data,gpBoxMax());if(gpDepth()>cap)gpNotes.push(gpCapNote(cap));
            stageHtml=renderSpecialDiagram(data.tree,state.graphMode);
        } else if (state.graphMode === 'hourglass') {
            const [ancestors, descendants] = await Promise.all([
                api('tree',gpTreeParams(state.currentPersonId,'ancestors',gpDepth())),
                api('tree',gpTreeParams(state.currentPersonId,'descendants',gpDepth())),
            ]);
            if(token!==state.workspaceToken||state.module!=='graphiques')return;
            const half2=Math.max(50,Math.floor(gpBoxMax()/2));gpPrepTree(ancestors,half2);gpPrepTree(descendants,half2);
            const half=(node,opts,kind)=>`<div ${gpTreeAttrs(kind)}>${node?`<ul><li>${treeHtml(node,opts)}</li></ul>`:emptyState({text: 'Aucune relation disponible.', icon:'🔗',hint:'Ajoute des parents, conjoints ou enfants sur la fiche.'})}</div>`; // sans personne (ou disparue) : comme les ascendants
            stageHtml = `<div class="hourglass-grid"><section><span class="section-label">ASCENDANTS</span>${half(ancestors.tree,{asc:true,level:0,depth:gpDepth(),sosa:1},'asc')}</section><section><span class="section-label">DESCENDANTS</span>${half(descendants.tree,null,'desc')}</section></div>`;
        } else {
            const apiMode = state.graphMode === 'descendants' ? 'descendants' : 'ancestors';
            const fan = state.graphMode === 'fan', depth = fan ? Math.min(FAN_CAP, gpDepth()) : gpDepth();
            const data = await api('tree',gpTreeParams(state.currentPersonId,apiMode,depth));
            if(token!==state.workspaceToken||state.module!=='graphiques')return;
            gpPrepTree(data,gpBoxMax());
            if (fan) {
                if(gpDepth()>FAN_CAP)gpNotes.push(gpCapNote(FAN_CAP,true));
                stageHtml = renderFanChart(data.tree);
            } else {
                stageHtml = `<div ${gpTreeAttrs(apiMode==='ancestors'?'asc':'desc')}>${data.tree ? `<ul><li>${treeHtml(data.tree,apiMode==='ancestors'?{asc:true,level:0,depth:gpDepth(),sosa:1}:null)}</li></ul>` : emptyState({text: 'Aucune relation disponible.', icon:'🔗',hint:'Ajoute des parents, conjoints ou enfants sur la fiche.'})}</div>`;
            }
        }
        const compareAvailable = ['ancestors','descendants','fan'].includes(state.graphMode);
        if(compareAvailable && state.graphCompare.enabled && state.graphCompare.a && state.graphCompare.b){
            const compareMode=state.graphMode==='descendants'?'descendants':'ancestors';
            const [left,right]=await Promise.all([
                api('tree',gpTreeParams(state.graphCompare.a,compareMode,state.graphMode==='fan'?Math.min(FAN_CAP,gpDepth()):gpDepth())),
                api('tree',gpTreeParams(state.graphCompare.b,compareMode,state.graphMode==='fan'?Math.min(FAN_CAP,gpDepth()):gpDepth())),
            ]);
            if(token!==state.workspaceToken||state.module!=='graphiques')return;
            const half3=Math.max(50,Math.floor(gpBoxMax()/2));gpPrepTree(left,half3);gpPrepTree(right,half3);
            const leftName=state.graphCompare.aName||personName(left.tree?.person||{}); // (sans nom : « Personne sans nom », jamais « Personne #N »)
            const rightName=state.graphCompare.bName||personName(right.tree?.person||{});
            const renderTree=node=>`<div ${gpTreeAttrs(compareMode==='descendants'?'desc':'asc')}>${node?`<ul><li>${treeHtml(node)}</li></ul>`:emptyState({text: 'Aucune relation disponible.', icon:'🔗',hint:'Ajoute des parents, conjoints ou enfants sur la fiche.'})}</div>`;
            stageHtml=`<div class="graph-compare-layout is-${escapeHtml(state.graphCompare.orientation||'vertical')}"><section class="graph-compare-tree"><h3>${escapeHtml(leftName)}</h3>${renderTree(left.tree)}</section><section class="graph-compare-tree"><h3>${escapeHtml(rightName)}</h3>${renderTree(right.tree)}</section></div>`;
        }
        const compareButton=compareAvailable?`<button class="button small secondary" id="graph-compare-toggle">${state.graphCompare.enabled?'Masquer comparaison':'Comparer deux arbres'}</button>`:'';
        $('#workspace').innerHTML = `<section class="graph-layout"><div class="tool-strip"><span class="eyebrow gp-where">${escapeHtml(gpWhere())}</span><strong class="gp-who">${escapeHtml(personName(current))}</strong>${gpDepthHtml()}${['ancestors','descendants','hourglass'].includes(state.graphMode)?`<label class="ui-toggle" title="Montrer les animaux de chacun à côté de leur maître (trait pointillé)"><input type="checkbox" id="graph-pets" ${treePets()?'checked':''}><i></i>🐾 avec les animaux</label>`:''}<div class="graph-zoom-buttons"><button class="icon-button" id="graph-zoom-out" aria-label="Dézoomer" title="Dézoomer">−</button><label class="graph-zoom-control">Zoom <input id="graph-zoom" type="range" min="0.3" max="1.8" step="0.05" value="${state.graphZoom}"><output id="graph-zoom-value">${Math.round(state.graphZoom*100)} %</output></label><button class="icon-button" id="graph-zoom-in" aria-label="Zoomer" title="Zoomer">+</button></div><button class="button small secondary" id="graph-reset-zoom">100 %</button>${state.graphMode==='distribution'?`<label>Afficher <select id="distribution-name-mode"><option value="last_name" ${state.distributionNameMode==='group'?'':'selected'}>Nom inscrit</option><option value="group" ${state.distributionNameMode==='group'?'selected':''}>Famille / groupe</option></select></label>`:''}${gpTreeOptionsHtml()}<span class="spacer"></span><span class="wheel-hint" data-bar-label="${escapeHtml(i18n('🖱 Aide de la souris (molette, glisser)'))}">${escapeHtml(i18n('Molette : zoomer · Maj + molette ou glisser : déplacer'))}</span>${graphExportToolbarHtml()}<button class="button small" id="graph-person">Choisir dans Personnes</button>${compareButton}</div>
            ${compareAvailable?graphComparePanelHtml():''}${gpNotesHtml()}<div class="tree-stage${gpRC.lite?' gp-lite':''}"><div class="tree-zoom-layer"><div class="tree-scale-content">${stageHtml}</div></div></div></section>`;
        $('#graph-depth').addEventListener('change',async event=>{const n=gpClampDepth(event.target.value);if(!n)return;state.graphDepth=n;persistUiState();await renderGraph();});gpDepthUpgrade();$('#graph-pets')?.addEventListener('change',async event=>{try{localStorage.setItem('genealogie-tree-pets',event.target.checked?'1':'0');}catch(_){}await renderGraph();});const distNameMode=$('#distribution-name-mode');if(distNameMode)distNameMode.addEventListener('change',async event=>{state.distributionNameMode=event.target.value;persistUiState();await renderGraph();});
        $('#graph-person').addEventListener('click',()=>setModule('personnes'));
        bindGraphCompareControls();
        bindGraphExportControls();
        if(state.graphMode==='occtree')window.LCNDA_EXT?.occTree?.bind?.();
        $$('[data-tree-person]').forEach(button=>button.addEventListener('click',async()=>{state.currentPersonId=Number(button.dataset.treePerson);await renderGraph();}));
        const stage = $('.tree-stage');
        const zoomLayer=$('.tree-zoom-layer');
        const scaleContent=$('.tree-scale-content');
        const measureGraphContent=()=>{const child=scaleContent.firstElementChild;const width=child?.offsetWidth||scaleContent.scrollWidth||stage.clientWidth;const height=child?.offsetHeight||scaleContent.scrollHeight||stage.clientHeight;return{width,height};};
        /** la place vraiment libre dans le cadre (marges enlevées) : un dessin qui tient est au milieu et ne défile pas */
        const stageRoom=()=>{const c=getComputedStyle(stage),n=v=>parseFloat(v)||0,l=n(c.paddingLeft),t=n(c.paddingTop);return{l,t,w:Math.max(1,Math.floor(stage.clientWidth-l-n(c.paddingRight))),h:Math.max(1,Math.floor(stage.clientHeight-t-n(c.paddingBottom)))};};
        let stageSize='',stageMid={x:0,y:0};const sizeNow=()=>{const m=measureGraphContent();return`${stage.clientWidth}x${stage.clientHeight}|${m.width}x${m.height}`;};
        /** anchor : le point du cadre qui ne bouge pas (la souris, le milieu) ; from : où il était avant, si le cadre a changé de taille */
        const applyGraphZoom=(recenter=false,anchor=null,from=anchor)=>{
            const previousZoom=Math.max(.3,Math.min(1.8,Number(state.graphZoom)||1));
            const oldZoom=Number(zoomLayer.dataset.zoom)||previousZoom||1;
            const oldOffsetX=parseFloat(scaleContent.style.left)||0;
            const oldOffsetY=parseFloat(scaleContent.style.top)||0;
            const room=stageRoom();stageSize=sizeNow();stageMid={x:stage.clientWidth/2,y:stage.clientHeight/2};
            const before=anchor?{x:(stage.scrollLeft+from.x-room.l-oldOffsetX)/oldZoom,y:(stage.scrollTop+from.y-room.t-oldOffsetY)/oldZoom}:null;
            state.graphZoom=previousZoom;
            const size=measureGraphContent();
            const scaledWidth=size.width*state.graphZoom;
            const scaledHeight=size.height*state.graphZoom;
            const fitsX=scaledWidth<=stage.clientWidth,fitsY=scaledHeight<=stage.clientHeight; // un peu plus grand que la place libre : il prend sur la marge plutôt que de défiler
            const offsetX=fitsX?(room.w-scaledWidth)/2:0;
            const offsetY=fitsY?(room.h-scaledHeight)/2:0;
            scaleContent.style.left=`${offsetX}px`;
            scaleContent.style.top=`${offsetY}px`;
            scaleContent.style.transform=`scale(${state.graphZoom})`;
            zoomLayer.style.width=`${fitsX?room.w:Math.ceil(scaledWidth)}px`;
            zoomLayer.style.height=`${fitsY?room.h:Math.ceil(scaledHeight)}px`;
            zoomLayer.dataset.zoom=String(state.graphZoom);
            $('#graph-zoom').value=state.graphZoom;
            $('#graph-zoom-value').textContent=`${Math.round(state.graphZoom*100)} %`;
            persistUiState();
            if(before){stage.scrollLeft=before.x*state.graphZoom+room.l+offsetX-anchor.x;stage.scrollTop=before.y*state.graphZoom+room.t+offsetY-anchor.y;}
            if(recenter)requestAnimationFrame(centerTree);
            gpLayersSoon();
        };
        let home = {l: 0, t: 0};
        // un arbre trop grand s'ouvre par le haut, un éventail par son milieu ; symétrique, carré, circulaire, fractal : sur la personne de départ, où qu'elle soit ; le génogramme, par sa légende ; la distribution, par son titre
        const centerTree = () => {
            const ou = q => scaleContent.querySelector(q)?.getBoundingClientRect(), haut = stage.scrollTop - stage.getBoundingClientRect().top;
            const depart = ou('.special-diagram:not(.genogram) .level-0'), legende = ou('.genogram-legend');
            stage.scrollLeft = state.graphMode === 'distribution' ? 0 : Math.max(0, (stage.scrollWidth - stage.clientWidth) / 2);
            stage.scrollTop = depart ? Math.max(0, haut + depart.top + depart.height / 2 - stage.clientHeight / 2) : legende ? Math.max(0, haut + legende.top - 16) : state.graphMode === 'fan' ? Math.max(0, (stage.scrollHeight - stage.clientHeight) / 2) : 0;
            home = {l: stage.scrollLeft, t: stage.scrollTop};
        };
        applyGraphZoom();
        $('#graph-zoom').addEventListener('input',event=>{state.graphZoom=Number(event.target.value);applyGraphZoom(false,{x:stage.clientWidth/2,y:stage.clientHeight/2});});
        $('#graph-zoom-out').addEventListener('click',()=>{state.graphZoom-=.1;applyGraphZoom(false,{x:stage.clientWidth/2,y:stage.clientHeight/2});});
        $('#graph-zoom-in').addEventListener('click',()=>{state.graphZoom+=.1;applyGraphZoom(false,{x:stage.clientWidth/2,y:stage.clientHeight/2});});
        $('#graph-reset-zoom').addEventListener('click',()=>{state.graphZoom=1;applyGraphZoom(true);});
        requestAnimationFrame(() => requestAnimationFrame(centerTree));
        setTimeout(centerTree, 120);
        // la barre du haut et les cases (liens de parenté…) se complètent après coup, la fenêtre change de taille : on recale ; un dessin que l'on a déplacé garde son milieu
        const fitAgain = new ResizeObserver((entries, observer) => {
            if (!stage.isConnected) { observer.disconnect(); return; }
            if (!stage.clientHeight || stageSize === sizeNow()) return;
            const moved = Math.abs(stage.scrollLeft - home.l) > 2 || Math.abs(stage.scrollTop - home.t) > 2;
            applyGraphZoom(!moved, moved ? {x: stage.clientWidth / 2, y: stage.clientHeight / 2} : null, stageMid);
        });
        fitAgain.observe(stage); if (scaleContent.firstElementChild) fitAgain.observe(scaleContent.firstElementChild);
        stage.addEventListener('wheel',event=>{
            if(!event.shiftKey){event.preventDefault();const rect=stage.getBoundingClientRect();state.graphZoom+=event.deltaY<0?.1:-.1;applyGraphZoom(false,{x:event.clientX-rect.left,y:event.clientY-rect.top});return;}
            const canHorizontal=stage.scrollWidth>stage.clientWidth;
            const canVertical=stage.scrollHeight>stage.clientHeight;
            if(!canHorizontal&&!canVertical)return;
            event.preventDefault();
            if(event.shiftKey||(Math.abs(event.deltaX)>Math.abs(event.deltaY))){stage.scrollLeft+=event.deltaX||event.deltaY;stage.scrollTop+=event.deltaY&&event.deltaX?event.deltaY:0;}
            else if(canVertical){stage.scrollTop+=event.deltaY;stage.scrollLeft+=event.deltaX;}
            else stage.scrollLeft+=event.deltaY;
        },{passive:false});
        let graphDrag=null;
        stage.addEventListener('pointerdown',event=>{if(event.target.closest('button,a,input,select'))return;graphDrag={x:event.clientX,y:event.clientY,left:stage.scrollLeft,top:stage.scrollTop};stage.classList.add('is-dragging');stage.setPointerCapture(event.pointerId);});
        stage.addEventListener('pointermove',event=>{if(!graphDrag)return;stage.scrollLeft=graphDrag.left-(event.clientX-graphDrag.x);stage.scrollTop=graphDrag.top-(event.clientY-graphDrag.y);});
        stage.addEventListener('pointerup',()=>{graphDrag=null;stage.classList.remove('is-dragging');});
        gpAfterRender();
    }

    function collectGenerations(node, level, generations) {
        if (!node) return;
        generations[level] ||= [];
        generations[level].push(node.person);
        (node.children || []).forEach(child => collectGenerations(child, level + 1, generations));
    }

    /** pos : la place dans sa génération, de 0 à 1 (exacte à toute profondeur, au lieu de index*2+enfant qui perd des chiffres après 52 générations) ;
     *  un parent seul garde sa place (une mère seule à droite) ; un ancêtre déjà dessiné ({repeat_of}) devient une case de renvoi */
    function flattenDiagramTree(root){const nodes=[];let serial=0;const walk=(node,level,index,pos,parentKey=null)=>{if(!node)return;const key=`n${serial++}`;const rep=node.repeat_of!=null&&node.repeat_of!==false;const person=node.person||gpRC.index.get(Number(node.repeat_of))||{id:Number(node.repeat_of)||0};nodes.push({key,parentKey,level,index,pos,person,repeatOf:rep?Number(node.repeat_of):null,cut:node._cut||0});const kids=node.children||[];kids.forEach((child,childIndex)=>{const slot=kids.length===1&&child?.person?.gender==='female'?1:childIndex;walk(child,level+1,level<52?index*2+slot:index,pos+slot/2**(level+1),key);});};walk(root,0,0,0);return nodes;}
    // ─── Éventail des générations (fan chart radial) ───────────────────────────
    // Chaque anneau concentrique = une génération. La personne centrale occupe
    // le disque du milieu ; chaque anneau suivant montre les parents de la
    // génération précédente, divisé en 2^niveau secteurs égaux qui couvrent
    // tout le cercle (comme dans MacFamilyTree / Heredis).
    /* ✍️ Les textes d'une part tiennent toujours dedans. Toute une génération garde le même sens et la même taille : en travers tant que la part est large,
     * le long du rayon quand elle est étroite. Un nom long passe sur deux lignes, les dates aussi ; si la place manque encore, les dates deviennent
     * des années, puis le prénom ses initiales. Le nom et les dates entiers restent dans la bulle de la part. */
    const FAN_LIGNE=1.24;
    /** les façons d'écrire une génération, de la plus lisible à la plus serrée : [le long du rayon ?, taille du nom, 'dates' | 'annees' | 'nom'] */
    const FAN_PAS=[[0,12.5,'dates'],[0,11.5,'dates'],[0,10.5,'dates'],[1,11.5,'dates'],[1,10.5,'dates'],[0,9.5,'dates'],[1,9.5,'dates'],[1,8.5,'dates'],[1,8.5,'annees'],[1,7.5,'annees'],[1,7.5,'nom'],[1,6.5,'nom'],[1,5.5,'nom']];
    /** la largeur d'un texte écrit à la taille s, avec la police et l'espacement de l'app */
    function fanMesure(){const c=document.createElement('canvas').getContext('2d'),b=getComputedStyle(document.body),ls=parseFloat(b.letterSpacing)||0,ws=parseFloat(b.wordSpacing)||0,vus=new Map();c.font=`100px ${b.fontFamily}`;
        return (texte,s)=>{let w=vus.get(texte);if(w===undefined)vus.set(texte,w=c.measureText(texte).width/100);return (w*s+ls*texte.length+ws*(texte.split(' ').length-1))*1.03;};}
    /** les lignes [[texte, taille, classe], …] posées au milieu de la part : [[texte, taille, classe, y], …], ou null si l'une en sort (demi : le demi-angle de la part, en radians) */
    function fanPose(lignes,{inner,outer,demi,radial,retourne},W){
        const mid=(inner+outer)/2,out=[];let y=-lignes.reduce((h,l)=>h+l[1]*FAN_LIGNE,0)/2;
        for(const [texte,s,cls] of lignes){
            const y0=y,y1=y+s*FAN_LIGNE,w=W(texte,s)/2;y=y1;
            if(radial){const u=Math.max(Math.abs(y0),Math.abs(y1));if(mid-w-3<inner||(mid-w)*Math.tan(demi)<u+1.5||Math.hypot(mid+w+3,u)>outer)return null;}
            else{const d0=retourne?mid+y0:mid-y1,d1=retourne?mid+y1:mid-y0;if(d0-2<inner||d0*Math.tan(Math.min(demi,1.56))<w+3||Math.hypot(w+3,d1+2)>outer)return null;}
            out.push([texte,s,cls,y0+s*FAN_LIGNE*.5+s*.35]);
        }
        return out;
    }
    /** ce qu'on peut écrire d'une personne : nom (en une ou deux lignes), dates entières (une ou deux lignes), années seules, prénom en initiales */
    function fanMots(person,repeat,W){
        const devant=repeat?'↪ ':'',nom=devant+personName(person),mots=nom.split(' '),deux=[];let mieux=1e9;
        for(let i=1+(repeat?1:0);i<mots.length;i++){const a=mots.slice(0,i).join(' '),b=mots.slice(i).join(' '),w=Math.max(W(a,10),W(b,10));if(w<mieux){mieux=w;deux[0]=a;deux[1]=b;}}
        const vie=years(person),coupe=vie.indexOf(' — '),an=(texte,annee)=>{const x=String(texte||'').trim();if(!x)return annee?String(annee):'?';if(/^(\d{1,2}(er)?\s+\S+\s+|\d{1,2}[\/.]\d{1,2}[\/.])\d{3,4}$/.test(x))return x.match(/\d{3,4}$/)[0];return x.length<=10?x:null;}; // « vers 1865 » reste « vers 1865 »
        const ne=an(person.birth_date,person.birth_year),mort=person.living_status==='living'?'':an(person.death_date,person.death_year);
        const prenom=String(person.first_name||'').trim(),init=prenom.replace(/(\p{L})[\p{L}’']*/gu,'$1.');
        return {nom,deux:deux.length?deux:null,vie,vie2:coupe>0?[vie.slice(0,coupe+2),vie.slice(coupe+3)]:null,annees:ne&&mort!==null?`${ne} — ${mort}`.trim():'',court:prenom&&nom.includes(prenom)?nom.replace(prenom,init):''};
    }
    /** les lignes possibles pour une façon d'écrire, de la meilleure à la moins bonne */
    function fanLignes(m,s,quoi){
        const n='fan-label-name',a='fan-label-years',d=s>=10?s-2:s-1,N=[[[m.nom,s,n]],...(m.deux?[m.deux.map(x=>[x,s,n])]:[])];
        if(quoi==='nom')return N;
        if(quoi==='annees')return m.annees?N.map(l=>[...l,[m.annees,d,a]]):N;
        return N.flatMap(l=>[[...l,[m.vie,d,a]],...(m.vie2?[[...l,...m.vie2.map(x=>[x,d,a])]]:[])]).sort((x,y)=>x.length-y.length);
    }
    /** toutes les parts d'une génération : la même façon d'écrire pour (presque) toutes ; un nom très long s'écrit plus petit, ou avec des initiales */
    function fanGeneration(parts,W){
        const essai=(q,[radial,s,quoi],lignes=null)=>{const g={...q.g,radial:!!radial,retourne:!radial&&q.mid>90&&q.mid<270};for(const l of lignes||fanLignes(q.m,s,quoi)){const r=fanPose(l,g,W);if(r)return {radial:g.radial,lignes:r};}return null;};
        let choix=-1,plus=0;
        for(let i=0;i<FAN_PAS.length&&choix<0;i++){const n=parts.reduce((k,q)=>k+(essai(q,FAN_PAS[i])?1:0),0);if(n>=parts.length*.9)choix=i;}
        if(choix<0)FAN_PAS.forEach((pas,i)=>{const n=parts.reduce((k,q)=>k+(essai(q,pas)?1:0),0);if(n>plus){plus=n;choix=i;}});
        if(choix<0)choix=FAN_PAS.length-3;
        const sens=FAN_PAS[choix][0];
        for(const q of parts){let r=null;for(let i=choix;i<FAN_PAS.length&&!r;i++)if(FAN_PAS[i][0]===sens)r=essai(q,FAN_PAS[i]);
            if(!r&&q.m.court)for(const s of [8.5,7.5,6.5,5.5]){r=essai(q,[1,s,'nom'],[[[q.m.court,s,'fan-label-name']]]);if(r)break;}
            q.pose=r;}
    }
    /** le disque du milieu : le nom et les dates rapetissent tant qu'un coin de ligne touche le cercle */
    function fanCentre(host){
        const d=host?.querySelector?.('.fan-center-label'),rond=d&&host.querySelector('.fan-center');if(!rond)return;
        const k=rond.getBoundingClientRect(),x=k.left+k.width/2,y=k.top+k.height/2,R=k.width/2*.95;if(!R)return;
        const dedans=()=>{const w=document.createTreeWalker(d,NodeFilter.SHOW_TEXT);for(let n=w.nextNode();n;n=w.nextNode()){if(!n.data.trim())continue;const q=document.createRange();q.selectNode(n);
            for(const b of q.getClientRects())if([[b.left,b.top],[b.right,b.top],[b.left,b.bottom],[b.right,b.bottom]].some(([u,v])=>Math.hypot(u-x,v-y)>R))return false;}return true;};
        for(let s=16;s>=7;s--){d.style.fontSize=`${s}px`;if(dedans())return;}
    }
    function renderFanChart(root){
        if(!root) return emptyState({text: 'Aucune ascendance disponible.', icon:'🌳',hint:'Ajoute des parents sur la fiche pour voir l’arbre.'});
        const nodes=flattenDiagramTree(root);
        const maxLevel=Math.max(...nodes.map(node=>node.level));
        const centerR=86;
        const ringH=104;
        const gapDeg=.7;
        const totalR=centerR+maxLevel*ringH;
        const size=totalR*2+60;
        const cx=size/2, cy=size/2;
        // angle en degrés, 0° = haut (12h), sens horaire.
        const point=(r,deg)=>{const a=(deg-90)*Math.PI/180;return [cx+r*Math.cos(a),cy+r*Math.sin(a)];};
        const fmt=([x,y])=>`${x.toFixed(2)},${y.toFixed(2)}`;
        let svgParts=[];
        let labelParts=[];
        const generations=[],W=fanMesure();
        const stroke=gpWedgeStroke(); // 🎨 le trait des cases du design, aussi sur les parts
        nodes.forEach(node=>{
            const person=node.person;
            const gender=person.gender||'unknown';
            const title=`${node.repeatOf?escapeHtml(i18n('↪ voir plus haut : {nm}',{nm:personName(person)})):escapeHtml(personName(person))}${years(person)?' — '+escapeHtml(years(person)):''}`;
            const ctx=gpCtxOf(node);
            if(node.level===0){
                const own=gpCardParts(person,ctx);
                svgParts.push(`<circle class="fan-wedge fan-center gender-${gender}" cx="${cx}" cy="${cy}" r="${centerR}" data-tree-person="${person.id}"${stroke}><title>${title}</title></circle>`);
                labelParts.push(`<foreignObject x="${cx-centerR+10}" y="${cy-centerR+10}" width="${(centerR-10)*2}" height="${(centerR-10)*2}" style="pointer-events:none"><div xmlns="http://www.w3.org/1999/xhtml" class="fan-center-label gender-${gender}${own.cls?' '+escapeHtml(own.cls):''}">${own.html||`<strong>${escapeHtml(personName(person))}</strong><small>${escapeHtml(years(person))}</small>`}</div></foreignObject>`);
                return;
            }
            const span=360/Math.pow(2,node.level);
            const gap=Math.min(gapDeg,span*.12); // au loin les parts sont fines : l'écart aussi, sinon il les mange
            const start=node.pos*360+gap/2;
            const end=node.pos*360+span-gap/2;
            const inner=centerR+(node.level-1)*ringH;
            const outer=inner+ringH-Math.min(6,ringH*.06);
            const p1=point(inner,start), p2=point(outer,start), p3=point(outer,end), p4=point(inner,end);
            const largeArc=(end-start)>180?1:0;
            const path=`M${fmt(p1)} L${fmt(p2)} A${outer.toFixed(2)} ${outer.toFixed(2)} 0 ${largeArc} 1 ${fmt(p3)} L${fmt(p4)} A${inner.toFixed(2)} ${inner.toFixed(2)} 0 ${largeArc} 0 ${fmt(p1)} Z`;
            svgParts.push(`<path class="fan-wedge gender-${gender}${node.repeatOf?' fan-repeat':''}" d="${path}" data-tree-person="${Number(person.id)||0}" data-sosa="${ctx.sosa??''}"${stroke}><title>${title}</title></path>`);
            (generations[node.level]??=[]).push({gender,mid:(start+end)/2,m:fanMots(person,!!node.repeatOf,W),g:{inner,outer,demi:(end-start)*Math.PI/360}});
        });
        generations.forEach(parts=>{if(parts[0].g.outer*parts[0].g.demi*2<7)return; // trop fin pour une seule ligne : la bulle dit le nom
            fanGeneration(parts,W);
            parts.forEach(({gender,mid,g,pose})=>{if(!pose)return;
                const rot=pose.radial?(mid<=180?mid-90:mid+90):(mid>90&&mid<270?mid+180:mid),[tx,ty]=point((g.inner+g.outer)/2,mid);
                labelParts.push(`<g class="fan-label gender-${gender}" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) rotate(${rot.toFixed(2)})" style="pointer-events:none">${pose.lignes.map(([texte,s,cls,y])=>`<text class="${cls}" font-size="${s}" text-anchor="middle" y="${y.toFixed(1)}">${escapeHtml(texte)}</text>`).join('')}</g>`);
            });
        });
        const svg=`<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${svgParts.join('')}${labelParts.join('')}</svg>`;
        return `<div class="fan-chart-radial" style="width:${size}px;height:${size}px">${svg}</div>`;
    }
    function renderSpecialDiagram(root,type){if(!root)return emptyState({text: 'Aucune ascendance disponible.', icon:'🌳',hint:'Ajoute des parents sur la fiche pour voir l’arbre.'});const nodes=flattenDiagramTree(root),maxLevel=Math.max(...nodes.map(node=>node.level)),levels=[];nodes.forEach(node=>(levels[node.level]??=[]).push(node));
        const own=new Map(),aSoi=FORME_A_SOI.has(type)||gpRC.lite;if(!aSoi)nodes.forEach(node=>{if(!node.repeatOf)own.set(node.key,gpCardParts(node.person,gpCtxOf(node)));});
        const pas=aSoi?{x:190,y:150}:specialStep(type,own); // l'écart entre deux cases suit leur taille (🎨 Design : photo, textes en plus…)
        let width=1600,height=type==='genogram'?Math.max(460,(maxLevel+1)*155+180):Math.max(520,(maxLevel+1)*pas.y+70),positions=new Map();
        if(type==='circular'||type==='fractal'){const largest=Math.max(...levels.map(level=>level?.length||0));width=Math.max(1500,Math.min(5200,1000+largest*20));height=width;const center=width/2;levels.forEach((level,levelIndex)=>{const radius=levelIndex===0?0:Math.min(center-110,levelIndex*(center-120)/Math.max(1,maxLevel));level.forEach((node,index)=>{let angle;if(type==='circular')angle=-Math.PI/2+(Math.PI*2*(index+.5))/level.length;else{const normalized=node.pos+.5/2**node.level;angle=-Math.PI/2+(normalized-.5)*Math.PI*1.82+(levelIndex%2?-.08:.08);}positions.set(node.key,{x:center+Math.cos(angle)*radius,y:center+Math.sin(angle)*radius});});});}
        else{const largest=Math.max(...levels.map(level=>level?.length||0));width=Math.max(1500,Math.min(42000,(largest+1)*(type==='genogram'?135:pas.x)));levels.forEach((level,levelIndex)=>level.forEach((node,index)=>{const x=(index+1)*width/(level.length+1);const y=type==='genogram'?110+levelIndex*145:height-pas.y/2-35-levelIndex*pas.y;positions.set(node.key,{x,y});}));}
        const lines=nodes.filter(node=>node.parentKey).map(node=>{const a=positions.get(node.parentKey),b=positions.get(node.key);if(type==='square'||type==='genogram'){const mid=(a.y+b.y)/2;return `<path d="M${a.x} ${a.y} V${mid} H${b.x} V${b.y}"/>`;}return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;}).join('');
        const cards=nodes.map(node=>{const position=positions.get(node.key),person=node.person,lite=gpRC.lite,lcAv=lite?'':treeAv(person),photo=lite?'':lcAv||(person.portrait?`<img src="media/${encodeURIComponent(person.portrait)}" alt="">`:'');const convention=type==='genogram'&&!lite?`<span class="genogram-person-convention">${person.gender==='male'?'♂ Masculin':person.gender==='female'?'♀ Féminin':'◇'}</span>`:'';
            if(node.repeatOf)return `<button class="diagram-person tree-card-repeat level-${node.level}" style="left:${position.x}px;top:${position.y}px" data-tree-person="${node.repeatOf}">${gpRepeatInner(person)}</button>`;
            const o=own.get(node.key)||{};
            return `<button class="diagram-person level-${node.level} gender-${person.gender||'unknown'}${lcAv&&!o.html?' has-lc-av':''}${o.cls?' '+escapeHtml(o.cls):''}" style="left:${position.x}px;top:${position.y}px${o.style?';'+escapeHtml(o.style):''}" data-tree-person="${person.id}">${o.html||`${photo}<strong>${escapeHtml(personName(person))}</strong><small>${escapeHtml(years(person))}</small>${convention}`}</button>`;}).join('');
        const legend=type==='genogram'?'<div class="genogram-legend"><span class="genogram-legend-male">□ Masculin</span><span class="genogram-legend-female">○ Féminin</span><span>◇ Sexe non renseigné</span><span>Les traits relient les générations connues.</span></div>':'';
        const dessin=`<div class="special-diagram ${type}" style="width:${width}px;height:${height}px"><svg viewBox="0 0 ${width} ${height}" aria-hidden="true">${lines}</svg>${cards}</div>`;
        return legend?`<div class="genogram-page">${legend}${dessin}</div>`:dessin;} // un seul bloc : l'export, l'impression, le zoom et le milieu du cadre prennent le premier élément du graphique
    /** la place que demande une case de l'arbre symétrique ou carré, mesurée sur les cases elles-mêmes (les 300 premières suffisent) */
    function specialStep(type,own){
        const banc=document.createElement('div');banc.className=`special-diagram ${type}`;banc.setAttribute('aria-hidden','true');banc.style.cssText='position:absolute;left:-9999px;top:0;width:10px;height:10px;min-width:0;min-height:0;visibility:hidden;pointer-events:none';
        banc.innerHTML=[...own.values()].slice(0,300).map(o=>`<div class="diagram-person${o.cls?' '+escapeHtml(o.cls):''}" style="${escapeHtml(o.style||'')}">${o.html||''}</div>`).join('');
        ($('#workspace')||document.body).append(banc);let w=0,h=0;for(const c of banc.children){w=Math.max(w,c.offsetWidth);h=Math.max(h,c.offsetHeight);}banc.remove();
        return {x:Math.max(190,Math.ceil(w)+26),y:Math.max(150,Math.ceil(h)+44)};
    }
    function renderDistributionDiagram(data){const names=Object.keys(data.series),width=Math.max(1500,names.length*90+180),height=900,top=70,bottom=790,left=90,range=Math.max(10,data.maxYear-data.minYear),xStep=(width-left-50)/Math.max(1,names.length),allValues=Object.values(data.series).flatMap(series=>Object.values(series)),maxValue=Math.max(1,...allValues);const y=year=>top+(data.maxYear-year)/range*(bottom-top);const grid=[];for(let year=Math.ceil(data.minYear/50)*50;year<=data.maxYear;year+=50)grid.push(`<line x1="${left}" y1="${y(year)}" x2="${width-30}" y2="${y(year)}"/><text x="12" y="${y(year)+4}">${year}</text>`);const violins=names.map((name,index)=>{const center=left+xStep*(index+.5),series=data.series[name],years=Object.keys(series).map(Number).sort((a,b)=>a-b),points=years.map(year=>[year,Math.max(3,Number(series[year])/maxValue*xStep*.42)]),right=points.map(([year,size])=>`${center+size},${y(year)}`).join(' '),leftPoints=[...points].reverse().map(([year,size])=>`${center-size},${y(year)}`).join(' ');return `<polygon points="${right} ${leftPoints}"/><text class="distribution-name" transform="translate(${center+4} ${bottom+22}) rotate(55)">${escapeHtml(name)}</text>`;}).join('');return `<div class="distribution-diagram" style="width:${width}px;height:${height}px"><header><span class="eyebrow">DISTRIBUTION</span><h2>Distribution des noms</h2><p>${i18n('{births} par année et patronyme.',{births:plural(data.count,'naissance regroupée','naissances regroupées')})}</p></header><svg viewBox="0 0 ${width} ${height}"><g class="distribution-grid">${grid.join('')}</g><g class="distribution-violins">${violins}</g></svg></div>`;}

    function treeCardEventLine(label, dateText, year) {
        const d = (dateText && dateText.trim()) ? dateText.trim() : (year ? String(year) : null);
        return d ? `<small class="tree-card-extra">${escapeHtml(label + ' ' + d)}</small>` : '';
    }
    function treeCardExtras(p, tFields) {
        const parts = [];
        if(tFields.occupation && p.occupation && p.occupation.trim()) parts.push(`<small class="tree-card-extra tree-card-occupation">&#9670; ${escapeHtml(p.occupation.trim())}</small>`);
        if(tFields.marr) { const l=treeCardEventLine('\u221e',p.marr_date,p.marr_year); if(l)parts.push(l); }
        if(tFields.buri) { const l=treeCardEventLine('\u271a',p.buri_date,p.buri_year); if(l)parts.push(l); }
        if(tFields.bapt) { const l=treeCardEventLine('\u271d',p.bapt_date,p.bapt_year); if(l)parts.push(l); }
        if(tFields.living_status && p.living_status) { const st={living:'Vivant\u00b7e',deceased:'D\u00e9c\u00e9d\u00e9\u00b7e',unknown:'\u00c0 v\u00e9rifier'}[p.living_status]; if(st)parts.push(`<small class="tree-card-extra tree-card-status">&#9719; ${escapeHtml(st)}</small>`); }
        // (le numéro « # 123 » n'est plus montré : le nom est déjà dans la case)
        return parts.length ? `<span class="tree-card-extras">${parts.join('')}</span>` : '';
    }
    // en option (Graphiques → « 🐾 avec les animaux ») : les animaux de chacun, à côté de leur maître
    const treePets=()=>{try{return localStorage.getItem('genealogie-tree-pets')==='1';}catch(_){return false;}};
    const treePetsHtml=p=>(p.pets||[]).length?`<div class="tree-pets">${p.pets.map(a=>`<button type="button" class="tree-pet-card" ${a.person_id?`data-tree-person="${a.person_id}"`:`data-pet-goto="${a.id}"`} title="${escapeHtml(a.role||'')}">🐾 ${escapeHtml(a.title)}</button>`).join('')}</div>`:'';
    /** K7 : le portrait commun (48 px) dans les cases de l'arbre, seulement si Apparence → Portraits n'est pas « Comme avant » */
    const treeAv=p=>(window.LCNDA_UI?.avatarOn?.()||window.LCNDA_DESIGNS?.treePhoto?.()||gpPortraits())&&p?window.LCNDA_UI.avatar({...p,name:personName(p),photo:p.portrait?`media/${encodeURIComponent(p.portrait)}`:''},48):'';
    function treeHtml(node, opt=null, lv=0) {
        if(node&&node.repeat_of!=null&&node.repeat_of!==false)return gpRepeatHtml(node); // implexe : l'ancêtre est déjà dessiné plus haut
        const p=node.person||{},R=gpRC,lite=R.lite;
        const tFields=R.tFields||(R.tFields=getTreeCardFields());
        const ctx={sosa:opt?.sosa??null,gen:lv,branch:opt?.branch||'',isRoot:lv===0,nosource:p.nosource==null?null:!!Number(p.nosource),repeatOf:null};
        const card=(person,c,extra='')=>{
            const av=lite?'':treeAv(person),own=gpCardParts(person,c);
            const avOwn=av&&own.html&&!/<img|lc-av|td-photo/.test(own.html); // 🖼 Portraits : la photo aussi dans une case du design qui n'en a pas
            const inner=own.html?(avOwn?av:'')+own.html:`${av}<strong>${escapeHtml(personName(person))}${person.stillborn?` <span class="tree-still" title="${escapeHtml(window.LCNDA_I18N?window.LCNDA_I18N.t('Enfant sans vie'):'Enfant sans vie')}">☆</span>`:''}</strong><small>${escapeHtml(years(person))}</small>${lite?'':treeCardExtras(person,tFields)}`;
            return `<button class="tree-card${extra} gender-${person.gender||'unknown'}${av&&(!own.html||avOwn)?' has-lc-av':''}${own.cls?' '+escapeHtml(own.cls):''}" data-tree-person="${person.id}"${own.style?` style="${escapeHtml(own.style)}"`:''}>${inner}</button>`;
        };
        const partners=(node.partners||[]).map(partner=>`<div class="tree-partner-link"><span aria-hidden="true">∞</span>${card(partner,{...ctx,isRoot:false,sosa:null,nosource:partner.nosource==null?null:!!Number(partner.nosource)},' tree-partner-card')}</div>`).join('');
        const kids=node.children||[],missing=gpMissingParents(node,opt);
        const childOpt=(child,i)=>{if(!opt)return null;const o={...opt,level:opt.level+1};if(opt.asc){const g=child?.person?.gender,slot=g==='male'?0:g==='female'?1:Math.min(1,i);o.sosa=opt.sosa&&opt.sosa*2+slot<=Number.MAX_SAFE_INTEGER?opt.sosa*2+slot:null;o.branch=opt.level===0?(slot?'mat':'pat'):opt.branch;}return o;};
        return `<div class="tree-node-shell"><div class="tree-person-unit">${card(p,ctx)}${partners?`<div class="tree-partners">${partners}</div>`:''}${lite?'':treePetsHtml(p)}</div>${node.has_more||node._cut?`<span class="tree-continuation${node._cut?' gp-cut':''}" title="${escapeHtml(node._cut?i18n('Arbre coupé ici (trop de cases)'):'D’autres générations existent')}" aria-label="${escapeHtml(node._cut?i18n('Arbre coupé ici (trop de cases)'):'D’autres générations existent')}"></span>`:''}</div>${kids.length||missing.length?`<ul>${kids.map((child,i)=>`<li>${treeHtml(child,childOpt(child,i),lv+1)}</li>`).join('')}${missing.map(role=>`<li>${gpUnknownCard(node.person,role)}</li>`).join('')}</ul>`:''}`;
    }

    /* ═════ Audit 📊 Graphiques : barre d'outils unique (où l'on est · ⤓ Exporter · 🖨 Imprimer · 💾 Enregistrer la vue · ⛶), 🧩 grand arbre en feuilles
     * à assembler (F12), menu clic droit des cases, « ＋ ? » pour un parent inconnu, mini-plan, portraits, repères de couleur, chiffres et comparaison
     * des statistiques, raccourcis ⌘+ ⌘− ⌘0 ↑ ↓ ⌘P, mode consultation (R6). ═════ */
    const gpKiosk=()=>document.body.classList.contains('is-kiosk');
    const gpToast=(m,k)=>window.LCNDA_APP?.toast?.(m,k);
    const gpGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v);}catch(_){return d;}};
    const gpSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}};
    const gpPortraits=()=>gpGet('genealogie-tree-portraits',false)===true;
    const TREE_MODES=['ancestors','descendants','hourglass','lineage','square','circular','symmetric','fractal','genogram','fan'];
    /* ═════ 🌳 Grands arbres (tâche 77) : générations de 1 à 100, 🪶 aperçu allégé, coupe au-delà d'un nombre de cases, renvois d'implexe,
     * 🎨 design d'arbre (LCNDA_EXT.treeDesign, app-arbre-design.js : toujours appelé avec ?. — sans lui, le dessin d'avant), « Sans source » réglable.
     * Le serveur (action tree) peut rendre : light=1, extra=…, ns=1&ns_crit=… (person.nosource), {repeat_of:id} sans sous-arbre, truncated:true ;
     * s'il ne le fait pas, tout marche comme avant (repli : map_scope pour « sans source »). ═════ */
    const GP_MAXGEN=100,FAN_CAP=10,SPECIAL_CAPS={square:15,symmetric:15,genogram:10,circular:12,fractal:12},HARD_BOX_CAP=20000;
    /* le génogramme dit homme ou femme par la forme (carré, rond, losange) ; le circulaire et le fractal ont leurs petites cases : ils gardent leur dessin, « 🎨 Design » ne les change pas */
    const FORME_A_SOI=new Set(['genogram','circular','fractal']);
    const GENS_SHORT=[1,2,3,4,5,6,8,10,12,15,20,30,40,50,60,80,100];
    const LITE_KEY='genealogie-tree-lite',LITE_PRESETS='genealogie-tree-lite-presets';
    const TD=()=>window.LCNDA_EXT?.treeDesign||null;
    const gpTry=(f,d)=>{try{const v=f();return v===undefined?d:v;}catch(e){console.error(e);return d;}};
    /** ce qu'un dessin a appris en chemin (remis à zéro à chaque dessin) */
    let gpRC={lite:false,index:new Map(),tFields:null,total:0,shown:0,cut:0,truncated:false,ns:new Set(),nsKnown:false},gpNotes=[];
    const gpClampDepth=v=>{const n=Math.round(Number(v));return Number.isFinite(n)&&n>=1?Math.min(GP_MAXGEN,n):null;};
    const gpDepth=()=>gpClampDepth(state.graphDepth)||4;
    const gpBigMode=()=>TREE_MODES.includes(state.graphMode)&&state.graphMode!=='lineage';
    function gpRenderStart(){gpRC={lite:gpBigMode()&&gpIsLite(gpDepth()),index:new Map(),tFields:null,total:0,shown:0,cut:0,truncated:false,ns:new Set(),nsKnown:false};gpNotes=[];}
    /* ── 🪶 aperçu allégé : {mode:auto|always|never, from, max} ── */
    function gpLiteCfg(){const v=gpGet(LITE_KEY,{})||{},n=(x,lo,hi,d)=>{const k=Math.round(Number(x));return Number.isFinite(k)?Math.max(lo,Math.min(hi,k)):d;};return {mode:['auto','always','never'].includes(v.mode)?v.mode:'auto',from:n(v.from,5,100,20),max:n(v.max,100,HARD_BOX_CAP,3000)};}
    const gpIsLite=depth=>{const c=gpLiteCfg();return c.mode==='always'||(c.mode==='auto'&&depth>c.from);};
    const gpBoxMax=()=>gpRC.lite?gpLiteCfg().max:HARD_BOX_CAP;
    /* ── 🎨 le design d'arbre ── */
    function gpDesign(){
        const d=gpTry(()=>TD()?.current?.(),null);if(d&&typeof d==='object')return d;
        const s=gpGet('genealogie-tree-design',null);if(!s||typeof s!=='object')return null;
        if(s.ns||s.fields||s.border)return s;return [s.design,s.current].find(x=>x&&typeof x==='object')||null;
    }
    const NS_ALIAS={pointille:'dashed',dotted:'dashed',solid:'outline',contour:'outline',hachures:'hatch',pastille:'dot',badge:'dot',couleur:'color',opacite:'fade',opacity:'fade',texte:'text'};
    const NS_STYLES=['dashed','outline','hatch','dot','color','fade','text'];
    /** le réglage « sans source » du design, nettoyé (null : pas de design) */
    function gpNsCfg(){
        const n=gpDesign()?.ns;if(!n||typeof n!=='object')return null;
        const raw=String(n.style||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase(),style=NS_STYLES.includes(raw)?raw:(NS_ALIAS[raw]||'outline');
        const num=(x,lo,hi,d)=>{const k=Number(x);return Number.isFinite(k)?Math.max(lo,Math.min(hi,k)):d;};
        return {on:gpNsShown(),style,color:/^#[0-9a-f]{3,8}$/i.test(String(n.color||''))?n.color:'#d6336c',opacity:num(n.opacity,10,100,45),width:num(n.width,1,8,3),
            text:String(n.text||i18n('sans source')).replace(/["\\\n\r]/g,'').slice(0,24),legend:!!n.legend,crit:n.crit&&typeof n.crit==='object'?n.crit:null};
    }
    /** « sans source » montré : seulement par 🧷 Repères = « Sans source » (le seul interrupteur ; le design dit comment c'est dessiné) */
    const gpNsShown=()=>gpGet('genealogie-graph-marks','')==='nosource';
    function gpNsWanted(){if(!gpNsShown())return null;return gpNsCfg()||{crit:null};}
    /** les données de fiche que lit le contenu des cases du design (extra=…) */
    function gpExtra(){
        const e=gpTry(()=>TD()?.extra?.(),null);if(Array.isArray(e))return e.join(',');if(typeof e==='string')return e;
        const d=gpDesign(),fields=Array.isArray(d?.fields)?d.fields:Array.isArray(d?.content)?d.content:[],want=new Set();
        fields.forEach(f=>{if(!f||f.on===false||f.off)return;const k=String(f.k||f.key||f.id||'').toLowerCase();
            if(/kid|child|enfant/.test(k))want.add('kids');else if(/src|source/.test(k))want.add('src');else if(/^age|age$/.test(k))want.add('age');
            else if(/label|etiq/.test(k))want.add('labels');else if(/custom|perso/.test(k))want.add('custom');else if(/branch/.test(k))want.add('branch');});
        return [...want].join(',');
    }
    function gpTreeParams(id,mode,depth){
        const p={id,mode,depth};
        if(treePets()&&!gpRC.lite&&['ancestors','descendants','hourglass'].includes(state.graphMode))p.pets=1;
        if(gpRC.lite)p.light=1;else{const ex=gpExtra();if(ex)p.extra=ex;}
        const ns=gpNsWanted();if(ns){p.ns=1;const c=gpNsCrit(ns.crit);if(c)p.ns_crit=c;}
        p.repeats=1; // un ancêtre déjà dessiné revient en case de renvoi ({repeat_of})
        return p;
    }
    /** les critères « sourcé » du design → ns_crit=fiche,event,marriage,media,census,need_birth,need_birth_death,skip_living */
    function gpNsCrit(c){if(!c||typeof c!=='object')return '';const o=[];if(c.person)o.push('fiche');if(c.event)o.push('event');if(c.family)o.push('marriage');if(c.media)o.push('media');if(c.census)o.push('census');
        if(c.need==='birth')o.push('need_birth');else if(c.need==='both'||c.need==='bd')o.push('need_birth_death');if(c.livingSkip)o.push('skip_living');return o.join(',');}
    /** une case du design : {html, cls, style} (vide : la case d'avant) ; en aperçu allégé, ni contenu ni style à la carte (seulement ses classes) */
    function gpCardParts(person,ctx){
        const T=TD();if(!T||!person)return {};const out={};
        try{
            if(!gpRC.lite&&T.cardHtml){const h=T.cardHtml(person,ctx);if(typeof h==='string'&&h.trim())out.html=h;}
            let c=T.cardClass?.(person,ctx);if(Array.isArray(c))c=c.join(' ');if(typeof c==='string'&&c.trim())out.cls=c.trim();
            let st=gpRC.lite?'':T.cardStyle?.(person,ctx); // (aperçu allégé : la case simple)
            if(st&&typeof st==='object')st=Object.entries(st).map(([k,v])=>`${k}:${v}`).join(';');if(typeof st==='string'&&st.trim())out.style=st.trim();
        }catch(e){console.error(e);}
        return out;
    }
    /** le trait des cases du design, pour les parts de l'éventail (SVG) */
    function gpWedgeStroke(){const b=gpDesign()?.border;if(!b||typeof b!=='object')return '';const w=Number(b.width),c=/^#[0-9a-f]{3,8}$/i.test(String(b.color||''))?b.color:'';
        if(b.style==='none')return ' stroke-width="0"';return `${c?` stroke="${c}"`:''}${Number.isFinite(w)?` stroke-width="${Math.max(0,Math.min(12,w))}"`:''}${b.style==='dashed'?' stroke-dasharray="6 3"':b.style==='dotted'?' stroke-dasharray="2 3"':''}`;}
    const gpCtxOf=n=>({sosa:n.level<=52?2**n.level+n.index:null,gen:n.level,branch:n.level===0?'':(n.pos<.5?'pat':'mat'),isRoot:n.level===0,nosource:n.person?.nosource==null?null:!!Number(n.person.nosource),repeatOf:n.repeatOf?{sosa:null,name:personName(n.person||{})}:null});
    /** ↪ un ancêtre déjà dessiné (implexe) : une petite case qui renvoie vers lui, avec son nom (jamais un numéro) */
    const gpRepeatInner=person=>`<small>${escapeHtml(i18n('↪ voir plus haut :'))}</small><strong>${escapeHtml(personName(person||{}))}</strong>`;
    function gpRepeatHtml(node){
        const id=Number(node.repeat_of)||0,person=node.person||gpRC.index.get(id)||{},own=gpCardParts(person,{sosa:null,gen:null,branch:'',isRoot:false,nosource:null,repeatOf:{sosa:null,name:personName(person)}});
        return `<div class="tree-node-shell"><button type="button" class="tree-card tree-card-repeat${own.cls?' '+escapeHtml(own.cls):''}" data-tree-person="${id}"${own.style?` style="${escapeHtml(own.style)}"`:''} title="${escapeHtml(i18n('↪ voir plus haut : {nm}',{nm:personName(person)}))}">${gpRepeatInner(person)}</button></div>`;
    }
    /** l'arbre reçu : index des noms (renvois), drapeaux « sans source » du serveur, coupe au-delà de max cases (en largeur d'abord) */
    function gpPrepTree(data,max){
        const root=data?.tree;if(data?.truncated){gpRC.truncated=true;gpRC.totalServer=Math.max(gpRC.totalServer||0,Number(data.totalCount)||0);}if(!root)return;
        const q=[root];let i=0;
        const seen=p=>{if(!p||p.id==null)return;gpRC.index.set(Number(p.id),p);if('nosource' in p){gpRC.nsKnown=true;if(p.nosource&&Number(p.nosource)!==0)gpRC.ns.add(Number(p.id));}};
        while(i<q.length){const n=q[i];n._o=i++;seen(n.person);(n.partners||[]).forEach(seen);(n.children||[]).forEach(c=>{if(c)q.push(c);});}
        gpRC.total+=q.length;gpRC.shown+=Math.min(q.length,max);
        if(q.length>max){gpRC.cut+=q.length-max;q.forEach(n=>{if(n._o>=max||!n.children?.length)return;const kids=n.children.filter(c=>c&&c._o<max);if(kids.length<n.children.length){n._cut=n.children.length-kids.length;n.children=kids;}});}
    }
    /* ── les messages au-dessus de l'arbre ── */
    const gpNotice=(kind,html,cls='')=>`<div class="ui-notice ui-notice-${kind} gp-note ${cls}" role="status"><span class="ui-notice-ico" aria-hidden="true">${kind==='warn'?'⚠️':'ℹ️'}</span><span>${html}</span></div>`;
    function gpCapNote(cap,fan=false){
        const txt=fan?i18n('L’éventail s’arrête à {cap} générations : au-delà, chaque part serait plus fine qu’un trait. Pour {n} générations, prends une autre forme :',{cap,n:gpDepth()})
            :i18n('Ce diagramme s’arrête à {cap} générations (au-delà, il devient illisible). Pour {n} générations, prends une autre forme :',{cap,n:gpDepth()});
        return gpNotice('warn',`${escapeHtml(txt)} <button type="button" class="button small secondary" data-gp-layout="ancestors">${escapeHtml(i18n('🌳 Arbre des ascendants'))}</button> <button type="button" class="button small secondary" data-gp-layout="hourglass">${escapeHtml(i18n('⧗ Sablier'))}</button>`,'gp-cap-note');
    }
    function gpNotesHtml(){
        const out=[],n=gpDepth();
        if(gpBigMode()&&n>20){
            const t=n>60?i18n('{n} générations : immense. Aperçu allégé conseillé ; l’éventail et les diagrammes s’arrêtent plus tôt. Le grand format à assembler (🧩) garde tout.',{n})
                :n>40?i18n('{n} générations : très grand. Aperçu allégé conseillé ; le grand format à assembler (🧩) garde tout.',{n})
                :gpRC.lite?i18n('{n} générations : aperçu allégé (nom seul, pas de photo).',{n}):i18n('{n} générations : aperçu complet, peut être lent sur un petit ordinateur.',{n});
            out.push(gpNotice('warn',escapeHtml(t),`gp-gens-note ${n>60?'is-danger':''}`));
        }
        out.push(...gpNotes);
        if(gpRC.cut)out.push(gpNotice('warn',escapeHtml(i18n('Arbre coupé à {n} cases : … et {m} autres. Baisse le nombre de générations ou règle « 🪶 Aperçu allégé ».',{n:gpRC.shown.toLocaleString('fr-FR'),m:gpRC.cut.toLocaleString('fr-FR')})),'gp-cut-note'));
        if(gpRC.truncated)out.push(gpNotice('warn',escapeHtml(gpRC.totalServer>gpRC.total?i18n('Arbre coupé à {n} cases : … et {m} autres. Baisse le nombre de générations ou règle « 🪶 Aperçu allégé ».',{n:gpRC.total.toLocaleString('fr-FR'),m:(gpRC.totalServer-gpRC.total).toLocaleString('fr-FR')}):i18n('L’arbre a été arrêté avant la fin : il est trop grand pour être dessiné en entier.')),'gp-trunc-note'));
        return out.length?`<div class="gp-notes" data-gp-notes>${out.join('')}</div>`:'';
    }
    /* ── 🔢 Générations : − [ n ] + et les raccourcis (LCNDA_EXT.diagramGens, max 100) ── */
    function gpDepthHtml(){const n=gpDepth(),opts=[...new Set([...GENS_SHORT,n])].sort((a,b)=>a-b);
        return `<label class="gp-depth" data-bar-item="#graph-depth" data-bar-label="${escapeHtml(i18n('Générations'))}">${escapeHtml(i18n('Générations'))} <select id="graph-depth">${opts.map(v=>`<option value="${v}" ${v===n?'selected':''}>${v}</option>`).join('')}</select></label>`;}
    function gpEnsureOpt(sel,n){if(sel._gens?.ensure){sel._gens.ensure(n);return;}if([...sel.options].some(o=>Number(o.value)===n))return;const o=document.createElement('option');o.value=String(n);o.textContent=String(n);sel.insertBefore(o,[...sel.options].find(x=>Number(x.value)>n)||null);}
    let gpGensLoading=false;
    function gpDepthUpgrade(){
        const sel=$('#graph-depth');if(!sel||sel._gens||sel._gpGens)return;
        const G=window.LCNDA_EXT?.diagramGens;
        if(G?.upgrade&&(G.HARD||0)>=GP_MAXGEN){if(gpTry(()=>G.upgrade(sel,{max:GP_MAXGEN}),null))return;}
        else if(!G){if(!gpGensLoading){gpGensLoading=true;const sc=document.createElement('script');sc.src='assets/js/heritage-diagram-gens.js?v=2';sc.async=true;
            sc.onload=()=>{gpGensLoading=false;gpDepthUpgrade();};sc.onerror=()=>{gpGensLoading=false;gpDepthFallback($('#graph-depth'));};document.head.appendChild(sc);}return;}
        gpDepthFallback(sel);
    }
    /** (si le fichier commun n'est pas là, ou dans une vieille version bornée à 50) le même champ, fait ici */
    function gpDepthFallback(sel){
        if(!sel||sel._gens||sel._gpGens)return;sel._gpGens=true;
        const box=document.createElement('span');box.className='h-gens';
        box.innerHTML=`<input type="number" class="h-gens-n" min="1" max="${GP_MAXGEN}" step="1" inputmode="numeric" aria-label="${escapeHtml(i18n('Nombre de générations (1 à {n})',{n:GP_MAXGEN}))}"><button type="button" class="icon-button small h-gens-b" data-gens-dec aria-label="${escapeHtml(i18n('Une génération de moins'))}">−</button><button type="button" class="icon-button small h-gens-b" data-gens-inc aria-label="${escapeHtml(i18n('Une génération de plus'))}">＋</button>`;
        sel.before(box);box.appendChild(sel);
        const inp=box.querySelector('input'),show=()=>{inp.value=sel.value;};
        const put=v=>{const n=gpClampDepth(v);if(!n){show();return;}gpEnsureOpt(sel,n);if(String(n)!==sel.value){sel.value=String(n);sel.dispatchEvent(new Event('change',{bubbles:true}));}show();};
        inp.addEventListener('change',()=>put(inp.value));inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();put(inp.value);}});
        box.addEventListener('click',e=>{const b=e.target.closest('[data-gens-dec],[data-gens-inc]');if(b){e.preventDefault();put(Number(sel.value)+(b.hasAttribute('data-gens-inc')?1:-1));}});
        sel.addEventListener('change',show);show();
    }
    /* ── 🪶 la fenêtre « Aperçu allégé » (réglages gardés dans genealogie-tree-lite, et 💾 Réglages enregistrés) ── */
    function gpLiteChange(cfg,msg){
        const A=window.LCNDA_APP,after=()=>{if(state.module==='graphiques')renderGraph();const d=$('#gp-lite-dlg');if(d?.open)d._paint?.();};
        if(A?.undoLocalChange)A.undoLocalChange(msg,[LITE_KEY],()=>gpSet(LITE_KEY,cfg),after);else gpSet(LITE_KEY,cfg);
        if(state.module==='graphiques')renderGraph();
    }
    function gpOpenLite(){
        $('#gp-lite-dlg')?.remove();
        const dl=document.createElement('dialog');dl.className='modal h-modal gp-lite-dlg';dl.id='gp-lite-dlg';
        const esc=escapeHtml;
        const paint=()=>{const c=gpLiteCfg();
            dl.innerHTML=`<div class="modal-head"><div><span class="eyebrow">${esc(i18n('GRAPHIQUES'))}</span><h2>${esc(i18n('🪶 Aperçu allégé'))}</h2></div><button type="button" class="icon-button" data-x aria-label="${esc(i18n('Fermer'))}">×</button></div>
            <div class="h-dialog-body gp-lite-body"><p class="muted">${esc(i18n('Allégé = cases « nom seul », sans photo ni ombre, et un nombre de cases limité : un très grand arbre reste rapide.'))}</p>
            <fieldset><legend>${esc(i18n('Quand alléger l’arbre ?'))}</legend>
            <label><input type="radio" name="gp-lite-mode" value="auto" ${c.mode==='auto'?'checked':''}> ${esc(i18n('Tout seul au-delà de'))} <input type="number" data-gp-lite="from" min="5" max="100" step="1" value="${c.from}" aria-label="${esc(i18n('Générations'))}"> ${esc(i18n('générations'))}</label>
            <label><input type="radio" name="gp-lite-mode" value="always" ${c.mode==='always'?'checked':''}> ${esc(i18n('Toujours'))}</label>
            <label><input type="radio" name="gp-lite-mode" value="never" ${c.mode==='never'?'checked':''}> ${esc(i18n('Jamais (déconseillé au-delà de 40)'))}</label></fieldset>
            <label class="gp-lite-max">${esc(i18n('Au plus'))} <input type="number" data-gp-lite="max" min="100" max="${HARD_BOX_CAP}" step="100" value="${c.max}" aria-label="${esc(i18n('Nombre de cases au plus'))}"> ${esc(i18n('cases, puis « … et N autres »'))}</label>
            <div data-presets-slot="gp-lite"></div></div>
            <div class="modal-actions"><span class="spacer"></span><button type="button" class="button" data-x>${esc(i18n('Fermer'))}</button></div>`;
            dl.querySelectorAll('[data-x]').forEach(x=>x.addEventListener('click',()=>dl.close()));
            dl.querySelector('.gp-lite-body').addEventListener('change',e=>{if(!e.target.matches('input'))return;
                const v={mode:dl.querySelector('[name="gp-lite-mode"]:checked')?.value||'auto',from:Number(dl.querySelector('[data-gp-lite="from"]').value),max:Number(dl.querySelector('[data-gp-lite="max"]').value)};
                gpLiteChange({...gpLiteCfg(),...v},i18n('🪶 Aperçu allégé réglé'));});
            const UI=window.LCNDA_UI,slot=dl.querySelector('[data-presets-slot]');
            if(UI?.presetsFrame&&slot){
                const read=()=>{const v=gpGet(LITE_PRESETS,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{};};
                const rows=()=>Object.entries(read()).filter(([,p])=>p&&typeof p==='object').sort((a,b)=>String(a[1].name||'').localeCompare(String(b[1].name||''),'fr'));
                const frame=UI.presetsFrame({id:'gp-lite',what:i18n('ce réglage de l’aperçu allégé'),list:()=>rows().map(([,p])=>({name:String(p.name||i18n('Sans nom')),date:''})),
                    apply:i=>{const r=rows()[i];if(!r)return false;gpLiteChange(r[1].lite||{},i18n('🪶 Aperçu allégé réglé'));paint();},
                    save:name=>{const st=read(),same=Object.keys(st).find(k=>st[k]?.name===name);st[same||String(Date.now())]={name,lite:gpLiteCfg()};gpSet(LITE_PRESETS,st);},
                    replace:i=>{const r=rows()[i],st=read();if(!r)return false;st[r[0]].lite=gpLiteCfg();gpSet(LITE_PRESETS,st);},
                    rename:(i,name)=>{const r=rows()[i],st=read();if(!r)return false;st[r[0]].name=name;gpSet(LITE_PRESETS,st);},
                    remove:i=>{const r=rows()[i];if(!r)return false;const A=window.LCNDA_APP,del=()=>{const st=read();delete st[r[0]];gpSet(LITE_PRESETS,st);};
                        if(A?.undoLocalChange)A.undoLocalChange(i18n('Réglage « {nm} » supprimé',{nm:r[1].name||''}),[LITE_PRESETS],del,()=>{if(frame?.isConnected)frame.refresh?.();});else del();}});
                slot.replaceWith(frame);
            }
        };
        dl._paint=paint;paint();
        document.body.appendChild(dl);dl.addEventListener('close',()=>dl.remove());dl.showModal();
    }
    /* ── 🎨 une vue enregistrée garde le design ── */
    const gpDesignForView=()=>{if(!TREE_MODES.includes(state.graphMode))return null;const d=gpDesign();return d?gpTry(()=>JSON.parse(JSON.stringify(d)),null):null;};
    function gpUseDesign(d){
        const T=TD();
        try{if(T?.use)T.use(d);else if(T?.set)T.set(d);else if(T?.apply)T.apply(d);else if(d&&typeof d==='object')gpSet('genealogie-tree-design',d);}catch(e){console.error(e);}
    }
    /* ── 🎨 les calques des arbres (app-arbre-calques.js : liens en SVG, bande des générations) ── */
    const TL=()=>window.LCNDA_EXT?.treeLayers||null;
    /** les attributs du conteneur .tree : ascendance ou descendance (data-gp-kind), place des étiquettes de la bande (comptée par le zoom) */
    function gpTreeAttrs(kind){const band=!gpRC.lite&&!!TL()&&!!window.LCNDA_EXT?.treeDesignShapes?.bandLook&&!!gpTry(()=>TD()?.current?.()?.layout?.band?.on,false);
        return `class="tree${gpRC.lite?' gp-lite':''}${band?' gp-band-pad':''}" data-gp-kind="${kind==='desc'?'desc':'asc'}"`;}
    const gpLayers=root=>gpTry(()=>TL()?.draw?.(root));
    const gpLayersSoon=()=>gpTry(()=>TL()?.schedule?.());
    /** 🧩 une feuille du grand format : ses propres id (flèches, filtres, dégradés des liens) */
    const gpUniqIds=(html,k)=>String(html).replace(/(\bid="|url\(#)(gpl[a-z0-9]+)/g,`$1$2s${k}`);
    let gpTDHooked=null,gpTDTimer=0;
    function gpHookDesign(){const T=TD();if(!T||T===gpTDHooked||!T.onChange)return;gpTDHooked=T;
        gpTry(()=>T.onChange(()=>{clearTimeout(gpTDTimer);gpTDTimer=setTimeout(()=>{if(state.module==='graphiques'&&TREE_MODES.includes(state.graphMode)&&$('#workspace .tree-stage'))renderGraph();},120);}));}
    /** un arbre trop grand pour une seule image (limite du navigateur) */
    function gpHuge(){const el=$('#workspace .tree-scale-content')?.firstElementChild;if(!el)return false;const w=el.scrollWidth||el.offsetWidth,h=el.scrollHeight||el.offsetHeight;return w>16000||h>16000||w*h>1.2e8;}

    function gpViewLabel(){
        if(state.graphMode==='stats'){const it=orderedGraphStatsItems().find(([k])=>k===state.graphStatsType);return it?it[2]:i18n('Statistiques');}
        if(state.graphMode==='diagram')return i18n('Mes diagrammes');
        if(state.graphMode==='place_monograph')return i18n('Monographie de commune');
        const it=orderedGraphDiagramItems().find(([k])=>k===state.graphMode);return it?it[2]:'';
    }
    function gpWhere(){const v=gpViewLabel();return v?`${i18n('GRAPHIQUES')} · ${v}`:i18n('GRAPHIQUES');}
    /** les réglages des cases dans la barre : 🖼 portraits, 🧷 repères de couleur, branches masquées */
    function gpTreeOptionsHtml(){
        if(!TREE_MODES.includes(state.graphMode))return '';
        const mark=gpGet('genealogie-graph-marks','');
        return `${['ancestors','descendants','hourglass'].includes(state.graphMode)?`<label class="ui-toggle" title="${escapeHtml(i18n('La photo de la fiche dans chaque case'))}"><input type="checkbox" id="gp-portraits" ${gpPortraits()?'checked':''}><i></i>${escapeHtml(i18n('🖼 Portraits'))}</label>`:''}<label class="gp-marks" title="${escapeHtml(i18n('Colorer les cases : une étiquette, une branche, ou les fiches sans source'))}">${escapeHtml(i18n('🧷 Repères'))} <select id="gp-marks"><option value="">${escapeHtml(i18n('Aucun'))}</option><option value="nosource" ${mark==='nosource'?'selected':''}>${escapeHtml(i18n(gpNsCfg()?'Sans source':'Sans source (en rouge)'))}</option>${mark&&mark!=='nosource'?`<option value="${escapeHtml(mark)}" selected>…</option>`:''}</select></label><span class="gp-marks-n muted" id="gp-marks-n"></span><button type="button" class="button small secondary" id="gp-unhide" hidden></button>${state.graphMode==='lineage'?'':`<button type="button" class="button small secondary${gpRC.lite?' is-active':''}" id="gp-lite" data-bar-item="gp-lite" aria-pressed="${gpRC.lite}" title="${escapeHtml(i18n('Cases « nom seul » et nombre de cases limité, pour les très grands arbres'))}">${escapeHtml(i18n('🪶 Aperçu allégé'))}</button>`}${TD()?.openEditor&&!FORME_A_SOI.has(state.graphMode)?`<button type="button" class="button small secondary" id="gp-design" data-bar-item="gp-design" title="${escapeHtml(i18n('Le dessin des cases, des liens et des fiches sans source'))}">${escapeHtml(i18n('🎨 Design'))}</button>`:''}`;
    }

    /* ── ＋ ? : un parent inconnu dans l'arbre des ascendants ── */
    function gpMissingParents(node,opt){
        if(!opt?.asc||gpKiosk()||gpRC.lite||!node?.person||node.repeat_of!=null||node.has_more||node._cut||opt.level>=opt.depth)return []; // (aperçu allégé : pas de « ＋ ? »)
        const kids=node.children||[];if(kids.length>=2)return [];
        const g=kids.map(k=>k.person?.gender);
        if(kids.length===1)return [g[0]==='male'?'mother':g[0]==='female'?'father':'parent'];
        return ['father','mother'];
    }
    function gpUnknownCard(p,role){
        const lab={father:'Ajouter le père',mother:'Ajouter la mère',parent:'Ajouter l’autre parent'}[role];
        return `<div class="tree-node-shell"><button type="button" class="tree-card tree-card-unknown gp-edit" data-tree-add-parent="${Number(p.id)}" title="${escapeHtml(i18n('{what} de {nm} (créer la fiche ou relier une fiche)',{what:i18n(lab),nm:personName(p)}))}"><strong>?</strong><small>＋ ${escapeHtml(i18n(lab))}</small></button></div>`;
    }
    /** la fenêtre « Ajouter un parent / un enfant » de la fiche (même formulaire), puis l'arbre se redessine */
    function gpAddRelation(personId,type){
        const form=$('#relation-form'),dlg=$('#relation-dialog');
        if(!form||!dlg){state.currentPersonId=personId;setModule('personnes');return;}
        form.reset();form.elements.person_id.value=personId;form.elements.relation_type.value=type;
        const pkHost=$('#relation-search');if(pkHost&&window.LCNDA_PICKER?.pickerSet)try{window.LCNDA_PICKER.pickerSet(pkHost,null);}catch(_){}
        if(form.elements.entry_mode)[...form.elements.entry_mode.options].forEach(o=>o.hidden=type==='parent'&&['none','none_suspected'].includes(o.value));
        const ex=$('#relation-existing-fields'),nw=$('#relation-new-fields');if(ex)ex.hidden=false;if(nw)nw.hidden=true;
        const t=$('#relation-dialog-title');if(t)t.textContent=type==='parent'?i18n('Ajouter un parent'):i18n('Ajouter un enfant');
        dlg.showModal();setTimeout(()=>$('#relation-search .pk-input')?.focus(),30);
        dlg.addEventListener('close',()=>{if(state.module==='graphiques')setTimeout(()=>renderGraph(),250);},{once:true});
    }

    /* ── 🖱 menu clic droit d'une case ── */
    const gpHidden=new Set();
    function gpCardMenu(card){
        const id=Number(card.dataset.treePerson),name=(card.querySelector('strong')?.textContent||'').trim()||personName({}),yrs=(card.querySelector('small')?.textContent||'').trim();
        const li=card.closest('.tree li'),canHide=!!li?.querySelector(':scope > ul')&&card.closest('.tree-person-unit')&&!card.classList.contains('tree-partner-card');
        return [{icon:'↗',label:i18n('Ouvrir la fiche'),run:()=>{state.currentPersonId=id;setModule('personnes');}},
            {icon:'🎯',label:i18n('Recentrer l’arbre ici'),run:async()=>{state.currentPersonId=id;persistUiState();await renderGraph();}},
            ...(gpKiosk()?[]:['-',{icon:'＋',label:i18n('Ajouter un parent'),run:()=>gpAddRelation(id,'parent')},{icon:'＋',label:i18n('Ajouter un enfant'),run:()=>gpAddRelation(id,'child')}]),
            '-',
            ...(canHide?[gpHidden.has(id)?{icon:'👁',label:i18n('Montrer cette branche'),run:()=>{gpHidden.delete(id);gpApplyHidden();}}:{icon:'🙈',label:i18n('Masquer cette branche'),run:()=>{gpHidden.add(id);gpApplyHidden();}}]:[]),
            {icon:'⧉',label:i18n('Copier la référence'),run:()=>gpCopy(`${name}${yrs?` (${yrs})`:''} · #${id}`)}];
    }
    async function gpCopy(text){try{await navigator.clipboard.writeText(text);gpToast(i18n('Copié : {x}',{x:text}));}catch(_){const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand('copy');gpToast(i18n('Copié : {x}',{x:text}));}catch(__){}ta.remove();}}
    function gpApplyHidden(){
        $$('#workspace .tree .tree-person-unit > .tree-card[data-tree-person]').forEach(card=>{const id=Number(card.dataset.treePerson),ul=card.closest('li')?.querySelector(':scope > ul');if(!ul)return;const off=gpHidden.has(id);ul.hidden=off;card.classList.toggle('is-branch-hidden',off);});
        const b=$('#gp-unhide');if(b){const n=$$('#workspace .tree-card.is-branch-hidden').length;b.hidden=!n;b.textContent=i18n('👁 Montrer les branches masquées ({n})',{n});}
        gpLayersSoon();
    }

    /* ── 🧷 repères de couleur ── */
    let gpChoices=null;const gpScopes=new Map();
    async function gpMarkChoices(){if(gpChoices)return gpChoices;const [b,l]=await Promise.all([api('branches').catch(()=>({})),api('labels').catch(()=>({}))]);gpChoices={branches:b.branches||[],labels:l.labels||[]};return gpChoices;}
    const NS_CLS=['gp-ns',...NS_STYLES.map(k=>'gp-ns-'+k)];
    async function gpApplyMarks(){
        const stage=$('#workspace .tree-stage');if(!stage)return;
        const sel=$('#gp-marks');
        const ch=sel?await gpMarkChoices().catch(()=>({branches:[],labels:[]})):{branches:[],labels:[]};
        if(sel&&!sel.dataset.filled){const v=gpGet('genealogie-graph-marks','');sel.innerHTML=`<option value="">${escapeHtml(i18n('Aucun'))}</option><option value="nosource">${escapeHtml(i18n(gpNsCfg()?'Sans source':'Sans source (en rouge)'))}</option>${ch.labels.length?`<optgroup label="${escapeHtml(i18n('Étiquette'))}">${ch.labels.map(l=>`<option value="label:${Number(l.id)}">${escapeHtml(l.name)}</option>`).join('')}</optgroup>`:''}${ch.branches.length?`<optgroup label="${escapeHtml(i18n('Branche'))}">${ch.branches.map(b=>`<option value="branch:${Number(b.id)}">${escapeHtml(b.name||b.root_name||i18n('Branche sans nom'))}</option>`).join('')}</optgroup>`:''}`;sel.value=v;if(sel.value!==v)sel.value='';sel.dataset.filled='1';}
        if(stage!==$('#workspace .tree-stage'))return;
        const v=sel?.value||'';
        // seulement les cases déjà repérées (un arbre de 100 générations a des milliers de cases)
        stage.querySelectorAll('.gp-marked, .gp-ns').forEach(c=>{c.classList.remove('gp-marked',...NS_CLS);c.style.removeProperty('--gp-mark');});
        $('#workspace [data-gp-legend]')?.remove();
        const n=$('#gp-marks-n');if(n)n.textContent='';
        const ns=gpNsCfg(),nsOn=v==='nosource',st=ns?.style||'outline';
        ['--gp-ns-color','--gp-ns-w','--gp-ns-op','--gp-ns-text'].forEach(k=>stage.style.removeProperty(k));
        if(ns){stage.style.setProperty('--gp-ns-color',ns.color);stage.style.setProperty('--gp-ns-w',ns.width+'px');stage.style.setProperty('--gp-ns-op',String(ns.opacity/100));stage.style.setProperty('--gp-ns-text',`"${ns.text}"`);}
        if(!v&&!nsOn)return;
        const byId=new Map();stage.querySelectorAll('[data-tree-person]').forEach(c=>{const id=Number(c.dataset.treePerson);if(!id)return;const l=byId.get(id);if(l)l.push(c);else byId.set(id,[c]);});
        const scope=async f=>{const key=JSON.stringify(f);let set=gpScopes.get(key);if(!set||Date.now()-set.t>60000){const r=await api('cartes_perso',{op:'map_scope',f:key});set={t:Date.now(),ids:new Set((r.ids||[]).map(Number))};gpScopes.set(key,set);}return set.ids;};
        let k=0,kNs=0;
        try{
            if(nsOn){
                const ids=gpRC.nsKnown?gpRC.ns:await scope({nosource:1}); // le drapeau du serveur (critères du design), sinon « aucune source nulle part »
                if(stage!==$('#workspace .tree-stage'))return;
                ids.forEach(id=>(byId.get(id)||[]).forEach(c=>{c.classList.add('gp-ns','gp-ns-'+st);if(v==='nosource')c.classList.add('gp-marked');kNs++;}));
                if(v==='nosource')k=kNs;
            }
            if(v&&v!=='nosource'){
                const [kind,idStr]=v.split(':'),f=kind==='label'?{labels:[Number(idStr)]}:{branch:Number(idStr)};
                const color=kind==='label'?(ch.labels.find(l=>Number(l.id)===Number(idStr))?.color||'#e8590c'):'#f08c00';
                const ids=await scope(f);if(stage!==$('#workspace .tree-stage'))return;
                ids.forEach(id=>(byId.get(id)||[]).forEach(c=>{c.classList.add('gp-marked');c.style.setProperty('--gp-mark',color);k++;}));
            }
        }catch(error){gpToast(error.message,'error');return;}
        if(n&&v)n.textContent=k===1?i18n('1 case repérée'):i18n('{n} cases repérées',{n:k});
        // ⚠ la légende « Sans source » (si le design la demande) : seulement quand les repères sont montrés
        if(nsOn&&ns?.legend&&kNs){
            const box=document.createElement('div');box.className='gp-legend';box.dataset.gpLegend='';
            const own=gpTry(()=>TD()?.legendHtml?.(),'');
            box.innerHTML=typeof own==='string'&&own.trim()?own:`<span class="gp-legend-item"><i class="gp-legend-swatch gp-ns gp-ns-${st}" style="--gp-ns-color:${ns.color};--gp-ns-w:${ns.width}px;--gp-ns-op:${ns.opacity/100};--gp-ns-text:&quot;${escapeHtml(ns.text)}&quot;"></i>${escapeHtml(i18n('⚠ Sans source'))}</span>`;
            $('#workspace .graph-layout')?.appendChild(box);
        }
    }

    /* ── 🗺 mini-plan (vue d'ensemble d'un grand arbre) ── */
    function gpMinimap(){
        const layout=$('#workspace .graph-layout'),stage=$('#workspace .tree-stage'),layer=$('#workspace .tree-zoom-layer');
        $('#workspace .gp-minimap')?.remove();
        if(!layout||!stage||!layer)return;
        const box=document.createElement('div');box.className='gp-minimap';box.dataset.gpMinimap='';box.style.cssText='position:absolute;right:14px;bottom:14px;z-index:8';
        box.innerHTML=`<canvas aria-label="${escapeHtml(i18n('Vue d’ensemble : glisse le cadre pour te déplacer'))}" role="img"></canvas><button type="button" class="gp-mm-toggle" title="${escapeHtml(i18n('Vue d’ensemble'))}" aria-label="${escapeHtml(i18n('Vue d’ensemble'))}">🗺</button>`;
        layout.appendChild(box);
        const cv=box.querySelector('canvas'),ctx=cv.getContext('2d');let rects=null,sizeKey='',k=1;
        const shown=()=>gpGet('genealogie-graph-minimap',true)!==false;
        const draw=()=>{
            if(!box.isConnected)return;
            const W=layer.offsetWidth||1,H=layer.offsetHeight||1,big=W>stage.clientWidth*1.15||H>stage.clientHeight*1.15;
            box.hidden=!big;box.classList.toggle('is-closed',!shown());if(!big||!shown())return;
            k=Math.min(190/W,140/H);cv.width=Math.max(20,Math.round(W*k));cv.height=Math.max(20,Math.round(H*k));
            const key=`${W}x${H}`;
            if(key!==sizeKey||!rects){sizeKey=key;const lr=layer.getBoundingClientRect(),z=1;let els=$$('[data-tree-person], .tree-card, .fan-sector, path[data-person]',layer);const stp=Math.max(1,Math.ceil(els.length/1500));if(stp>1)els=els.filter((_,i)=>i%stp===0); // un très grand arbre : un échantillon suffit au mini-plan
                rects=els.map(c=>{const r=c.getBoundingClientRect();return [(r.left-lr.left)/z,(r.top-lr.top)/z,r.width,r.height,c.classList.contains('gender-male')?'#7aa7e6':c.classList.contains('gender-female')?'#e690ad':'#b8b8b8'];});}
            ctx.fillStyle=getComputedStyle(box).backgroundColor;ctx.fillRect(0,0,cv.width,cv.height); // le fond du thème
            rects.forEach(([x,y,w,h,c])=>{ctx.fillStyle=c;ctx.fillRect(x*k,y*k,Math.max(1,w*k),Math.max(1,h*k));});
            ctx.strokeStyle='#055dff';ctx.lineWidth=2;ctx.fillStyle='rgba(5,93,255,.10)';
            const vx=stage.scrollLeft*k,vy=stage.scrollTop*k,vw=stage.clientWidth*k,vh=stage.clientHeight*k;ctx.fillRect(vx,vy,vw,vh);ctx.strokeRect(vx+1,vy+1,Math.max(2,vw-2),Math.max(2,vh-2));
        };
        let drag=false;const go=e=>{const r=cv.getBoundingClientRect();stage.scrollLeft=(e.clientX-r.left)/k-stage.clientWidth/2;stage.scrollTop=(e.clientY-r.top)/k-stage.clientHeight/2;};
        cv.addEventListener('pointerdown',e=>{drag=true;cv.setPointerCapture(e.pointerId);go(e);});
        cv.addEventListener('pointermove',e=>{if(drag)go(e);});
        cv.addEventListener('pointerup',()=>{drag=false;});
        box.querySelector('.gp-mm-toggle').addEventListener('click',()=>{gpSet('genealogie-graph-minimap',!shown());draw();});
        stage.addEventListener('scroll',()=>requestAnimationFrame(draw),{passive:true});
        if(window.ResizeObserver){const ro=new ResizeObserver(()=>{rects=null;draw();});ro.observe(layer);ro.observe(stage);}
        setTimeout(draw,160);
    }

    /* ── 🖨 Imprimer, ⛶ plein écran ── */
    function gpTarget(){return $('.place-monograph-stage')||$('.stats-stage')||$('.tree-scale-content')?.firstElementChild||$('.tree-stage')||$('#workspace .graph-layout');}
    function gpTitle(){return ($('.stats-title h2')?.textContent||$('.place-monograph-title')?.textContent||[gpViewLabel(),$('.tool-strip .gp-who')?.textContent].filter(Boolean).join(' · ')||i18n('Graphique')).trim();}
    function gpPrint(){
        const t=gpTarget();if(!t){gpToast(i18n('Rien à imprimer.'),'error');return;}
        const css=window.LCNDA_APP.graphExportCss?.()||'',title=escapeHtml(gpTitle());
        const doc=(nobg=false)=>{const clone=t.cloneNode(true);clone.querySelectorAll('.no-export,.graph-export-toolbar,script,.gp-minimap').forEach(n=>n.remove());
            if(nobg)gpNoFond(clone);
            clone.querySelectorAll('img[src]').forEach(img=>{try{img.src=new URL(img.getAttribute('src'),location.href).href;}catch(_){}});
            return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>${title}</title><style>${css}@page{margin:10mm}</style></head><body><main class="graph-print-page">${clone.outerHTML}</main></body></html>`;};
        const U=window.LCNDA_UI;if(U?.openPrintDialog)U.openPrintDialog({title:gpTitle(),orientation:'landscape',...(gpHasFond(t)?{options:[gpNoFondOption()],html:c=>doc(!!c.nobg)}:{html:doc()})});else if(U?.printDocument)U.printDocument(doc());else window.print();
    }
    /* 🧩 « Sans le fond (moins d’encre) » : l'arbre a un fond du catalogue commun (design des arbres, app-fond-partout.js) → du blanc à la place */
    function gpHasFond(el){return !!el&&(!!el.matches?.('.td-on[data-td-fond]')||!!el.querySelector?.('.td-on[data-td-fond]'));}
    function gpNoFond(clone){[clone,...clone.querySelectorAll('[data-td-fond]')].forEach(n=>{if(n.dataset?.tdFond!=null)n.style.setProperty('--td-bg','#ffffff');});return clone;}
    function gpNoFondOption(){const c=window.LCNDA_FOND_PARTOUT?.exportCheck?.();return {key:'nobg',label:c?.label||i18n('Sans le fond (moins d’encre)'),checked:false};}

    /* ── 🧩 grand arbre en feuilles A4/A3 à assembler (F12) ── */
    const COLS='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    function gpPosterPlan(W,H,pageMm,{cols=3,overlap=10,margin=8}={}){
        const [pw,ph]=pageMm,aw=pw-2*margin,ah=ph-2*margin,o=Math.max(0,Math.min(Number(overlap)||0,Math.min(aw,ah)/3)),C=Math.max(1,Math.min(26,Math.round(Number(cols)||1)));
        const posterW=C*aw-(C-1)*o,mmPerPx=posterW/Math.max(1,W),posterH=H*mmPerPx,R=Math.max(1,Math.ceil((posterH-o)/(ah-o)-1e-9));
        return {pw,ph,aw,ah,o,C,R,margin,posterW,posterH,mmPerPx,sheets:Array.from({length:R*C},(_,i)=>{const r=Math.floor(i/C),c=i%C;return {r,c,name:`${COLS[c]}${r+1}`,x0:c*(aw-o),y0:r*(ah-o)};})};
    }
    function gpPosterDoc(choix,src){
        const U=window.LCNDA_UI,W=src.w,H=src.h,plan=gpPosterPlan(W,H,choix.pageMm||[210,297],{cols:choix.cols,overlap:choix.overlap});
        const PX=96/25.4,k=plan.mmPerPx*PX,m=plan.margin,o=plan.o,r1=v=>Math.round(v*100)/100;
        let sheetN=0;const content=(x0,y0)=>`<div class="gpp-win" style="left:${m}mm;top:${m}mm;width:${r1(plan.aw)}mm;height:${r1(plan.ah)}mm"><div class="gpp-src" style="left:${r1(-x0)}mm;top:${r1(-y0)}mm;width:${W}px;height:${H}px;transform:scale(${r1(k*1e4)/1e4})">${gpUniqIds(src.html,++sheetN)}</div></div>`;
        const pages=[];
        if(choix.map!==false){
            const cell=Math.min((plan.pw-30)/plan.C,(plan.ph-80)/plan.R),gw=cell*plan.C,gh=cell*plan.R,th=Math.min(gw/W,gh/H)*PX;
            pages.push({html:`<div class="gpp-map"><h1>${escapeHtml(i18n('Plan d’assemblage'))}</h1><p>${escapeHtml(i18n('{n} feuilles : {c} en largeur, {r} en hauteur. Affiche finie : {w} × {h} cm.',{n:plan.C*plan.R,c:plan.C,r:plan.R,w:Math.round(plan.posterW/10),h:Math.round(plan.posterH/10)}))}</p>
                <div class="gpp-grid" style="width:${r1(gw)}mm;height:${r1(gh)}mm;grid-template-columns:repeat(${plan.C},1fr);grid-template-rows:repeat(${plan.R},1fr)"><div class="gpp-thumb" style="width:${W}px;height:${H}px;transform:scale(${r1(th*1e4)/1e4})">${gpUniqIds(src.html,'p')}</div>${plan.sheets.map(s=>`<span>${s.name}</span>`).join('')}</div>
                <ol class="gpp-steps"><li>${escapeHtml(i18n('Imprime à 100 % (sans « ajuster à la page »).'))}</li><li>${escapeHtml(i18n('Pose les feuilles dans l’ordre du plan : A1 en haut à gauche.'))}</li><li>${escapeHtml(i18n('Sur chaque feuille qui n’est pas dans la première colonne ou la première rangée, coupe la marge blanche le long du trait ✂.'))}</li><li>${escapeHtml(i18n('Pose-la sur sa voisine jusqu’au pointillé, en faisant coïncider les croix ⊕, puis colle.'))}</li></ol></div>`});
        }
        plan.sheets.forEach(s=>{
            const marks=choix.marks!==false;let h=content(s.x0,s.y0);
            const right=s.c<plan.C-1,bottom=s.r<plan.R-1,left=s.c>0,top=s.r>0;
            if(right)h+=`<div class="gpp-ov gpp-ov-r" style="left:${r1(m+plan.aw-o)}mm;top:${m}mm;width:${r1(o)}mm;height:${r1(plan.ah)}mm"></div>`;
            if(bottom)h+=`<div class="gpp-ov gpp-ov-b" style="left:${m}mm;top:${r1(m+plan.ah-o)}mm;width:${r1(plan.aw)}mm;height:${r1(o)}mm"></div>`;
            if(marks){
                if(right)h+=`<div class="gpp-glue-v" style="left:${r1(m+plan.aw-o)}mm;top:${m}mm;height:${r1(plan.ah)}mm"><span>${escapeHtml(i18n('{x} se pose ici',{x:`${COLS[s.c+1]}${s.r+1}`}))}</span></div>`;
                if(bottom)h+=`<div class="gpp-glue-h" style="top:${r1(m+plan.ah-o)}mm;left:${m}mm;width:${r1(plan.aw)}mm"><span>${escapeHtml(i18n('{x} se pose ici',{x:`${COLS[s.c]}${s.r+2}`}))}</span></div>`;
                if(left)h+=`<div class="gpp-cut-v" style="left:${m}mm;top:0;height:${plan.ph}mm"><span>✂</span></div>`;
                if(top)h+=`<div class="gpp-cut-h" style="top:${m}mm;left:0;width:${plan.pw}mm"><span>✂</span></div>`;
                const cross=(x,y)=>`<div class="gpp-cross" style="left:${r1(x)}mm;top:${r1(y)}mm"></div>`;
                [.25,.75].forEach(f=>{if(right)h+=cross(m+plan.aw-o/2,m+plan.ah*f);if(left)h+=cross(m+o/2,m+plan.ah*f);if(bottom)h+=cross(m+plan.aw*f,m+plan.ah-o/2);if(top)h+=cross(m+plan.aw*f,m+o/2);});
            }
            const where=[left?i18n('à gauche : {x}',{x:`${COLS[s.c-1]}${s.r+1}`}):'',top?i18n('au-dessus : {x}',{x:`${COLS[s.c]}${s.r}`}):''].filter(Boolean).join(' · ');
            h+=`<div class="gpp-label" style="left:${m}mm;bottom:2mm"><b>${s.name}</b> · ${escapeHtml(i18n('rangée {r}, colonne {c}',{r:s.r+1,c:s.c+1}))}${where?` · ${escapeHtml(where)}`:''} · ${escapeHtml(src.title)}</div>`;
            pages.push({html:h});
        });
        const css=`${window.LCNDA_APP.graphExportCss?.()||''}
            .k-sheet{position:relative}.gpp-win{position:absolute;overflow:hidden}.gpp-src{position:absolute;transform-origin:0 0}.gpp-src .tree-scale-content,.gpp-src>*{position:static!important;transform:none!important}
            .gpp-ov{position:absolute;background:repeating-linear-gradient(45deg,rgba(0,0,0,.05) 0 3mm,transparent 3mm 6mm);pointer-events:none}
            .gpp-glue-v,.gpp-glue-h{position:absolute;border:0 dashed #555}.gpp-glue-v{border-left-width:.35mm}.gpp-glue-h{border-top-width:.35mm}
            .gpp-glue-v span{position:absolute;top:2mm;left:1mm;font:7pt system-ui;background:#fff;padding:0 1mm;white-space:nowrap}.gpp-glue-h span{position:absolute;left:2mm;top:1mm;font:7pt system-ui;background:#fff;padding:0 1mm}
            .gpp-cut-v,.gpp-cut-h{position:absolute;border:0 solid #c92a2a}.gpp-cut-v{border-left-width:.25mm}.gpp-cut-h{border-top-width:.25mm}.gpp-cut-v span,.gpp-cut-h span{position:absolute;font:9pt system-ui;color:#c92a2a;background:#fff}.gpp-cut-v span{top:1mm;left:-2.2mm}.gpp-cut-h span{left:1mm;top:-2.6mm}
            .gpp-cross{position:absolute;width:6mm;height:6mm;margin:-3mm 0 0 -3mm;border-radius:50%;border:.3mm solid #111;background:linear-gradient(#111,#111) center/100% .3mm no-repeat,linear-gradient(#111,#111) center/.3mm 100% no-repeat}
            .gpp-label{position:absolute;font:7.5pt system-ui;color:#333}
            .gpp-map{padding:12mm;font:10pt system-ui;color:#111}.gpp-map h1{font-size:16pt;margin:0 0 3mm}.gpp-grid{position:relative;display:grid;border:.4mm solid #111;margin:4mm 0;overflow:hidden}.gpp-grid span{position:relative;border:.2mm dashed #555;display:grid;place-items:center;font:700 14pt system-ui;color:#055dff;text-shadow:0 0 2px #fff,0 0 4px #fff}.gpp-thumb{position:absolute;left:0;top:0;transform-origin:0 0;opacity:.45}.gpp-thumb>*{position:static!important;transform:none!important}.gpp-steps{margin:3mm 0 0 5mm;padding:0}`;
        return U.printSheets({title:src.title,css,pages,choix,pad:0});
    }
    function gpPosterSource(nobg=false){
        const content=$('.tree-scale-content'),el=content?.firstElementChild;if(!el)return null;
        const clone=el.cloneNode(true);if(nobg)gpNoFond(clone);clone.querySelectorAll('.no-export,.graph-export-toolbar,script').forEach(n=>n.remove());
        // « ＋ ? » et ⋮ : enlevés ; avec les calques (mesurés à l'écran), ils gardent leur place, invisibles, et le lien du « ＋ ? » part
        clone.querySelectorAll('.tree-card-unknown,.tree-continuation').forEach(n=>{if(n.closest('.tree.gp-svg-links,.tree:has(> .gp-calques)'))n.style.visibility='hidden';else n.remove();});clone.querySelectorAll('.gp-l-unk').forEach(n=>n.remove());
        clone.querySelectorAll('img[src]').forEach(img=>{try{img.src=new URL(img.getAttribute('src'),location.href).href;}catch(_){}});
        clone.querySelectorAll('ul[hidden]').forEach(n=>n.remove());
        return {html:clone.outerHTML,w:Math.max(200,el.scrollWidth||el.offsetWidth),h:Math.max(120,el.scrollHeight||el.offsetHeight),title:gpTitle(),fond:gpHasFond(el)};
    }
    function gpPoster(){
        const U=window.LCNDA_UI,src=gpPosterSource();
        if(!src){gpToast(i18n('Affiche d’abord un arbre.'),'error');return;}
        if(!U?.openPrintDialog||!U.printSheets){gpToast(i18n('L’impression en feuilles n’est pas disponible ici.'),'error');return;}
        U.openPrintDialog({title:i18n('Grand arbre à assembler'),icon:'🧩',key:'gp-poster',paper:'A4',papers:['A4','A3'],orientation:'portrait',photos:false,
            info:i18n('L’arbre est découpé en feuilles qui se recouvrent un peu : coupe, pose sur la voisine en faisant coïncider les croix, colle.'),
            options:[{key:'cols',type:'number',label:i18n('Feuilles en largeur'),value:3,min:1,max:12,step:1},{key:'overlap',type:'number',label:i18n('Recouvrement'),unit:'mm',value:10,min:0,max:30,step:1},{key:'map',label:i18n('Plan d’assemblage en première page'),checked:true},{key:'marks',label:i18n('Repères de collage (✂, pointillés, croix)'),checked:true},...(src.fond?[gpNoFondOption()]:[])],
            html:choix=>gpPosterDoc(choix,choix.nobg?(gpPosterSource(true)||src):src)});
    }

    /* ── 🧮 statistiques : voir les chiffres, ↔ comparer deux statistiques ── */
    function gpStatsParams(over={}){
        const supportsGender=!['sex_distribution','children_per_family'].includes(state.graphStatsType),rules=(state.graphStatsRules||[]).filter(r=>r&&r.field);
        const p={type:state.graphStatsType,year_from:state.graphStatsYearFrom||undefined,year_to:state.graphStatsYearTo||undefined,gender:supportsGender?(state.graphStatsGender||undefined):undefined,sosa_root_id:state.currentPersonId||undefined,kind:window.LCNDA_APP.baseMode?.()==='breeding'?'animal':undefined,def:rules.length?JSON.stringify({rules,match:state.graphStatsMatch==='any'?'any':'all'}):undefined,...over};
        Object.keys(p).forEach(k=>{if(p[k]===undefined||p[k]==='')delete p[k];});return p;
    }
    const gpStatsPlain=()=>{const t=String(state.graphStatsType||'');return t&&!t.startsWith('cw_')&&t!=='saint_names'&&!window.LCNDA_EXT?.graphStats?.[t];};
    const gpCsvCell=v=>{const s=String(v??'');return /[;"\n\r]/.test(s)?`"${s.replace(/"/g,'""')}"`:s;};
    function gpDecorateStats(){
        const stage=$('#workspace .stats-stage'),head=stage?.querySelector('.stats-title');if(!head||stage.querySelector('[data-gp-stat-tools]')||!gpStatsPlain())return;
        const bar=document.createElement('div');bar.className='gp-stat-tools no-export';bar.dataset.gpStatTools='';
        bar.innerHTML=`<button type="button" class="button small secondary" data-gp-numbers aria-expanded="false">${escapeHtml(i18n('🧮 Voir les chiffres'))}</button><button type="button" class="button small secondary" data-gp-compare aria-expanded="false">${escapeHtml(i18n('↔ Comparer'))}</button>`;
        head.after(bar);const out=document.createElement('div');out.className='gp-stat-out';bar.after(out);
        bar.querySelector('[data-gp-numbers]').addEventListener('click',async e=>{const b=e.currentTarget,open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));bar.querySelector('[data-gp-compare]').setAttribute('aria-expanded','false');out.innerHTML=open?window.LCNDA_UI?.spinner?.(i18n('Calcul…'),{inline:true})||'':'';if(open)await gpNumbers(out);});
        bar.querySelector('[data-gp-compare]').addEventListener('click',e=>{const b=e.currentTarget,open=b.getAttribute('aria-expanded')!=='true';b.setAttribute('aria-expanded',String(open));bar.querySelector('[data-gp-numbers]').setAttribute('aria-expanded','false');out.innerHTML='';if(open)gpComparePanel(out);});
    }
    async function gpNumbers(out){
        let data;try{data=await api('graph_stats',gpStatsParams());}catch(error){out.innerHTML=window.LCNDA_UI?.notice?.('error',error.message)||escapeHtml(error.message);return;}
        const rows=data.rows||[],hasGen=rows.some(r=>r.generation),hasCount=rows.some(r=>r.count!=null&&r.count!==r.value),hasUnit=rows.some(r=>r.unit);
        const head=[...(hasGen?[i18n('Groupe')]:[]),i18n('Libellé'),i18n('Valeur'),...(hasUnit?[i18n('Unité')]:[]),...(hasCount?[i18n('Nombre')]:[])];
        const line=r=>[...(hasGen?[r.generation||'']:[]),r.label??'',r.value??'',...(hasUnit?[r.unit||'']:[]),...(hasCount?[r.count??'']:[])];
        out.innerHTML=`<section class="gp-numbers"><header><b>${escapeHtml(i18n('Les chiffres : {t}',{t:data.title||''}))}</b><span class="muted">${escapeHtml(plural(rows.length,'ligne'))}</span><span class="spacer"></span><button type="button" class="button small secondary" data-gp-copy>${escapeHtml(i18n('⧉ Copier'))}</button><button type="button" class="button small secondary" data-gp-csv>${escapeHtml(i18n('⤓ CSV'))}</button></header>
            <div class="gp-numbers-scroll"><table class="data-table"><thead><tr>${head.map(h=>`<th>${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r=>`<tr>${line(r).map((v,i)=>`<td${typeof v==='number'||/^-?\d+([.,]\d+)?$/.test(String(v))?' class="num"':''}>${escapeHtml(typeof v==='number'?v.toLocaleString('fr-FR'):String(v))}</td>`).join('')}</tr>`).join('')||`<tr><td colspan="${head.length}">${escapeHtml(i18n('Aucune donnée.'))}</td></tr>`}</tbody></table></div></section>`;
        const tsv=[head,...rows.map(line)].map(r=>r.join('\t')).join('\n');
        out.querySelector('[data-gp-copy]').addEventListener('click',()=>gpCopy(tsv));
        out.querySelector('[data-gp-csv]').addEventListener('click',()=>{if(window.LCNDA_UI?.exportRows)return window.LCNDA_UI.exportRows({title:data.title||i18n('Statistique'),name:data.title||'statistique',rows:()=>[head,...rows.map(line)]});/* ⤓ la fenêtre d'export commune */const csv='﻿'+[head,...rows.map(line)].map(r=>r.map(gpCsvCell).join(';')).join('\r\n'),a=document.createElement('a');a.download=`${(data.title||'statistique').replace(/[\\/:*?"<>|]+/g,'-')}.csv`;a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);});
    }
    function gpComparePanel(out){
        const c=gpGet('genealogie-stats-compare',{how:'periods',a1:'1700',a2:'1799',b1:'1800',b2:'1899'});
        const how=c.how==='genders'?'genders':'periods';
        out.innerHTML=`<section class="gp-compare"><header><b>${escapeHtml(i18n('↔ Comparer deux statistiques'))}</b><label>${escapeHtml(i18n('Comparer'))} <select data-gp-cmp-how><option value="periods" ${how==='periods'?'selected':''}>${escapeHtml(i18n('deux périodes'))}</option><option value="genders" ${how==='genders'?'selected':''}>${escapeHtml(i18n('les hommes et les femmes'))}</option></select></label>
            ${how==='periods'?`<span class="gp-cmp-range"><b>A</b> <input data-gp-cmp="a1" inputmode="numeric" maxlength="4" value="${escapeHtml(c.a1||'')}" placeholder="${escapeHtml(i18n('Année'))}"> – <input data-gp-cmp="a2" inputmode="numeric" maxlength="4" value="${escapeHtml(c.a2||'')}" placeholder="${escapeHtml(i18n('Année'))}"></span><span class="gp-cmp-range"><b>B</b> <input data-gp-cmp="b1" inputmode="numeric" maxlength="4" value="${escapeHtml(c.b1||'')}" placeholder="${escapeHtml(i18n('Année'))}"> – <input data-gp-cmp="b2" inputmode="numeric" maxlength="4" value="${escapeHtml(c.b2||'')}" placeholder="${escapeHtml(i18n('Année'))}"></span>`:''}
            <button type="button" class="button small" data-gp-cmp-go>${escapeHtml(i18n('Comparer'))}</button></header><div class="gp-compare-body"></div></section>`;
        const save=()=>{const v={...c,how:out.querySelector('[data-gp-cmp-how]').value};out.querySelectorAll('[data-gp-cmp]').forEach(i=>{v[i.dataset.gpCmp]=i.value.replace(/\D/g,'').slice(0,4);});gpSet('genealogie-stats-compare',v);return v;};
        out.querySelector('[data-gp-cmp-how]').addEventListener('change',()=>{save();gpComparePanel(out);});
        out.querySelector('[data-gp-cmp-go]').addEventListener('click',()=>gpCompareRun(out.querySelector('.gp-compare-body'),save()));
        gpCompareRun(out.querySelector('.gp-compare-body'),c.how===how?c:{...c,how});
    }
    async function gpCompareRun(body,c){
        body.innerHTML=window.LCNDA_UI?.spinner?.(i18n('Calcul…'),{inline:true})||'';
        const sides=c.how==='genders'?[[i18n('Hommes'),{gender:'male'}],[i18n('Femmes'),{gender:'female'}]]:[[`A · ${c.a1||'…'}–${c.a2||'…'}`,{year_from:c.a1||undefined,year_to:c.a2||undefined}],[`B · ${c.b1||'…'}–${c.b2||'…'}`,{year_from:c.b1||undefined,year_to:c.b2||undefined}]];
        let res;try{res=await Promise.all(sides.map(([,o])=>api('graph_stats',gpStatsParams(o))));}catch(error){body.innerHTML=window.LCNDA_UI?.notice?.('error',error.message)||escapeHtml(error.message);return;}
        const keyOf=r=>`${r.generation?r.generation+' · ':''}${r.label??''}`;
        const labels=[];const seen=new Set();res.forEach(d=>(d.rows||[]).forEach(r=>{const k=keyOf(r);if(!seen.has(k)){seen.add(k);labels.push(k);}}));
        const val=(d,k)=>Number((d.rows||[]).find(r=>keyOf(r)===k)?.value)||0;
        const histo=res[0]?.kind==='histogram';
        const order=histo?labels:[...labels].sort((x,y)=>(val(res[1],y)+val(res[0],y))-(val(res[1],x)+val(res[0],x)));
        const shown=order.slice(0,40),max=Math.max(1,...shown.flatMap(k=>res.map(d=>val(d,k))));
        const colors=getStatsColors();
        body.innerHTML=`<p class="muted">${escapeHtml(i18n('Même échelle des deux côtés (le plus grand = {m}).',{m:max.toLocaleString('fr-FR')}))}${order.length>shown.length?' '+escapeHtml(i18n('Les {n} premiers.',{n:shown.length})):''}</p><div class="gp-compare-grid">${res.map((d,i)=>`<section><h3 style="color:${colors[i%colors.length]}">${escapeHtml(sides[i][0])}</h3><small class="muted">${escapeHtml(plural((d.rows||[]).reduce((s,r)=>s+(Number(r.value)||0),0),'élément compté','éléments comptés'))}</small><div class="stats-chart compact">${shown.map(k=>{const v=val(d,k);return `<div class="stats-chart-row"><span class="stats-chart-label" title="${escapeHtml(k)}">${escapeHtml(k)}</span><span class="stats-chart-track"><span class="stats-chart-bar" style="width:${v?Math.max(1,Math.round(v/max*100)):0}%;background:${colors[i%colors.length]}"></span></span><strong class="stats-chart-value">${v.toLocaleString('fr-FR')}</strong></div>`;}).join('')}</div></section>`).join('')}</div>`;
    }

    /* ── branchement après chaque dessin ── */
    function gpDecorate(){
        if(state.module!=='graphiques')return;
        const strip=$('#workspace .graph-layout > .tool-strip');
        if(strip&&!strip.querySelector('[data-gp-tools]')){
            const eb=strip.querySelector('.eyebrow');if(eb&&!eb.classList.contains('gp-where')&&!/^GRAPHIQUES/i.test(eb.textContent.trim())){eb.textContent=`${i18n('GRAPHIQUES')} · ${eb.textContent.trim()}`;eb.classList.add('gp-where');}
            const tools=document.createElement('span');tools.className='gp-tools';tools.dataset.gpTools='';
            const tree=!!$('#workspace .tree-scale-content')?.firstElementChild;
            tools.innerHTML=`${tree?`<button type="button" class="button small secondary" data-gp-poster title="${escapeHtml(i18n('Imprimer l’arbre en grand, sur plusieurs feuilles A4 ou A3 à assembler'))}">${escapeHtml(i18n('🧩 Grand format à assembler'))}</button>`:''}<button type="button" class="button small secondary" data-gp-print title="${escapeHtml(i18n('Imprimer ce graphique (⌘P)'))}">${escapeHtml(i18n('🖨 Imprimer'))}</button>${gpKiosk()?'':`<button type="button" class="button small secondary gp-edit" data-gp-save>${escapeHtml(i18n('💾 Enregistrer la vue'))}</button>`}<button type="button" class="icon-button" data-gp-full title="${escapeHtml(i18n('Plein écran'))}" aria-label="${escapeHtml(i18n('Plein écran'))}">⛶</button>`;
            const exp=strip.querySelector('.graph-export-toolbar');if(exp)exp.after(tools);else strip.appendChild(tools);
            tools.querySelector('[data-gp-poster]')?.addEventListener('click',gpPoster);
            tools.querySelector('[data-gp-print]').addEventListener('click',gpPrint);
            tools.querySelector('[data-gp-save]')?.addEventListener('click',saveGraphView);
            tools.querySelector('[data-gp-full]').addEventListener('click',()=>window.LCNDA_UI.ecranSeul());
        }
        gpDecorateStats();
    }
    function gpAfterRender(){
        if(state.module!=='graphiques')return;
        fanCentre($('#workspace'));TD()?.ajusteFormes?.($('#workspace'));
        gpDecorate();
        $('#gp-portraits')?.addEventListener('change',async e=>{gpSet('genealogie-tree-portraits',e.target.checked);await renderGraph();});
        // « Sans source » allumé ou éteint : l'arbre est redessiné (drapeaux du serveur, cases du design) ; une étiquette ou une branche : les repères seuls
        $('#gp-marks')?.addEventListener('change',e=>{const was=gpNsShown();gpSet('genealogie-graph-marks',e.target.value);if(was!==gpNsShown()&&TD())renderGraph();else gpApplyMarks();});
        $('#gp-unhide')?.addEventListener('click',()=>{gpHidden.clear();gpApplyHidden();});
        $$('#workspace [data-tree-add-parent]').forEach(b=>b.addEventListener('click',e=>{e.stopPropagation();gpAddRelation(Number(b.dataset.treeAddParent),'parent');}));
        $('#gp-lite')?.addEventListener('click',gpOpenLite);
        $('#gp-design')?.addEventListener('click',()=>gpTry(()=>TD()?.openEditor?.()));
        $$('#workspace [data-gp-layout]').forEach(b=>b.addEventListener('click',async()=>{state.graphMode=b.dataset.gpLayout;persistUiState();await renderGraph();renderSidebar();}));
        const stage=$('#workspace .tree-stage');
        if(stage){gpTry(()=>TD()?.applyTo?.(stage));gpHookDesign();gpApplyHidden();gpLayers(stage);gpApplyMarks();gpMinimap();}
        // 🧩 ⤓ Exporter un arbre trop grand pour une seule image : découpé en feuilles à assembler
        const strip=$('#workspace .graph-layout > .tool-strip');
        if(strip&&!strip._gpHuge){strip._gpHuge=true;strip.addEventListener('click',e=>{if(!e.target.closest?.('[data-graph-export]')||!gpHuge())return;e.preventDefault();e.stopPropagation();gpToast(i18n('Arbre trop grand pour une seule image : il est découpé en feuilles à assembler.'));gpPoster();},true);}
        // 🧭 « Ton lien avec… » (app.js paDecorateKin(root)) : aussi dans les cases des arbres ascendant et descendant
        const kinRoot=$('#workspace .tree-stage')||$('#workspace .graph-layout');if(kinRoot)window.LCNDA_APP?.decorateKinship?.(kinRoot);
        window.LCNDA_EXT?.graphTabs?.decorateGraph?.(); // 📊 « Aussi en diagramme » / 🌳 « Aussi en graphique » (app-graphiques-onglets.js)
    }
    const gpBoot=()=>{
        const ws=$('#workspace');if(!ws)return;
        new MutationObserver(()=>{if(state.module==='graphiques')queueMicrotask(gpDecorate);}).observe(ws,{childList:true});
    };
    /* 🖱 clic droit d'une case : nos entrées d'abord ; si 🛡 heritage-preuve.js ouvre aussi son menu (dossier de preuve, solidité du lien),
       ses entrées viennent à la suite dans le même menu (un seul menu, K14) */
    window.addEventListener('contextmenu',e=>{
        const UI=window.LCNDA_UI;
        if(state.module!=='graphiques'||e.shiftKey||!UI?.contextMenu)return;
        const card=e.target.closest?.('#workspace .graph-layout [data-tree-person]');if(!card||card.matches('[data-tree-add-parent]'))return;
        e.preventDefault();
        const mine=gpCardMenu(card),orig=UI.contextMenu,at={clientX:e.clientX,clientY:e.clientY,preventDefault(){}};
        let used=false;
        UI.contextMenu=(ev,items,o)=>{UI.contextMenu=orig;used=true;const more=(items||[]).filter(it=>!(it&&it!=='-'&&/^Ouvrir la fiche$/.test(String(it.label||''))));return orig(ev,[...mine,...(more.length?['-',...more]:[])],{...(o||{}),id:'graphiques:carte'});};
        setTimeout(()=>{if(!used){UI.contextMenu=orig;orig(at,mine,{title:(card.querySelector('strong')?.textContent||'').trim(),id:'graphiques:carte'});}},0);
    },true);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',gpBoot);else gpBoot();
    /* ⌨ ⌘+ ⌘− zoomer, ⌘0 taille réelle, ↑ ↓ une génération de plus ou de moins, ⌘P imprimer (seulement dans Graphiques, hors champ et hors fenêtre) */
    window.addEventListener('keydown',e=>{
        if(state.module!=='graphiques'||!$('#workspace .graph-layout')||document.querySelector('dialog[open]')||e.altKey)return;
        if(e.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
        const mod=e.metaKey||e.ctrlKey,k=e.key,click=sel=>{const b=$(sel);if(b){b.click();return true;}return false;};
        let done=false;
        if(mod&&(k==='+'||k==='='))done=click('#graph-zoom-in');
        else if(mod&&(k==='-'||k==='_'))done=click('#graph-zoom-out');
        else if(mod&&k==='0')done=click('#graph-reset-zoom');
        else if(mod&&k.toLowerCase()==='p'&&!e.shiftKey){gpPrint();done=true;}
        else if(!mod&&!e.shiftKey&&(k==='ArrowUp'||k==='ArrowDown')){const sel=$('#graph-depth');if(sel){const n=Math.max(1,Math.min(GP_MAXGEN,Number(sel.value)+(k==='ArrowUp'?1:-1)));if(n!==Number(sel.value)){gpEnsureOpt(sel,n);sel.value=String(n);sel.dispatchEvent(new Event('change',{bubbles:true}));}done=true;}}
        if(done){e.preventDefault();e.stopImmediatePropagation();}
    },true);
    window.LCNDA_GRAPH_POSTER={plan:gpPosterPlan}; // pour les essais (tests/test-audit-cartes.js)

    window.LCNDA_PARTS = window.LCNDA_PARTS || {};
    Object.assign(window.LCNDA_PARTS, {renderGraph, renderGraphSidebar, treeHtml}); // treeHtml : aussi pour les aperçus de Designs au choix (A5)
    if (state.module === 'graphiques' && state.bootstrap) renderSidebar(); // la colonne de gauche attendait ce fichier (sinon le démarrage s'en charge)
})();
