/* LCNDA — 🏠 Tableau de bord (sorti d'app.js, sans changement : app.js garde de petits relais qui l'appellent).
 * La vue générale et ses widgets (cartes, fenêtres de réglage, ordre). Les réglages des widgets, partagés avec « Mes onglets » et les fiches, restent dans app.js.
 */
(() => {
    'use strict';
    const SENS = (s, c) => globalThis.LCNDA_I18N?.sens?.(s, c) ?? s; /* un mot à plusieurs sens : docs/I18N.md */
    const ndDate = (t, cal) => (globalThis.LCNDA_NOMS_DATES?.formatDate && t ? globalThis.LCNDA_NOMS_DATES.formatDate(t, {calendar: cal || ''}) : (t ?? '')); // 📅 Noms et dates : sans réglage (en français), la date comme tapée
    const i18n = (s, v) => (window.LCNDA_I18N ? window.LCNDA_I18N.t(s, v) : String(s ?? '').replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? v[k] : m)));
    const {$, $$, api, confirmBox, emptyState, plural, bindWebSearchPanels, bindWebSearchSitesEditors, card, censusStatusText, currentCustomTab, currentDashboardPage, dabovilleNumberFor, dashboardBaseType, dashboardBlockSettings, dashboardGroupItem, dashboardLineageCard, dashboardNewWidget, dashboardNormalizeWidget, dashboardPages, dashboardRecentPeople, dashboardSaintCard, dashboardWidgetInfo, dashboardWidgetLabel, dataRow, debounce, defaultDashboardBlockLimits, defaultDashboardBlocks, defaultDashboardBlockSpans, defaultPersonBlocks, empty, escapeHtml, familyMemoryCardHtml, familyObjectCardHtml, fillLineageWidgets, genderText, generationLabel, isUsableMapCoord, latToY, lifeText, lngToX, mapBackgroundValue, mapTileUrl, mediaPreviewHtml, mediaTypeShortLabelWithIcon, normalizedMediaType, openLightbox, orderedDashboardWidgetTypes, personBlockWidthChoices, personEventMap, personName, placeDisplay, readDesignSettings, readWebSearchSitesEditor, renderSidebar, restoreDoneText, saveDashboardBlockSettings, saveDashboardPages, setModule, sidebarSignal, sosaMap, sosaNumberFor, sosaNumbersText, sosaRootId, state, toast, webSearchPanelHtml, webSearchSettings, webSearchSitesEditor, years} = window.LCNDA_APP;
    // tableau de bord vide : « ＋ Ajouter un widget » ouvre la fenêtre « Choisir un widget »
    document.addEventListener('click',event=>{if(!event.target.closest?.('[data-dash-empty-add]'))return;openDashPicker();}); // ＋ Ajouter un widget : la fenêtre « Choisir un widget » (repli : la colonne de gauche)
    // 🐾 Le Suivi des animaux (onglet « suivi ») utilise ce même moteur, avec ses pages à lui (app.js : dashboardSpace)
    const isDashModule=()=>state.module==='dashboard'||state.module==='suivi';
    const loc=()=>window.LCNDA_I18N?.locale?.()||'fr-FR';
    const isSuiviWidget=type=>String(type).startsWith('sv_');
    function renderDashboardSidebar(content, footer) {
        const all=orderedDashboardWidgetTypes(false),suivi=state.module==='suivi';
        // le Suivi montre d'abord ses blocs, puis « Autres widgets de l'app » ; le tableau de bord met les blocs du Suivi dans leur rubrique, à la fin
        const mine=all.filter(([type])=>isSuiviWidget(type)),others=all.filter(([type])=>!isSuiviWidget(type));
        const groups=suivi?[[null,mine],['Autres widgets de l’app',others]]:[[null,others],['🐾 Suivi des animaux',mine]];
        const ro=kiosk(); // R6 : en consultation, la colonne montre les widgets sans « + » ni boutons de rangement
        let n=1;const item=([type,,label])=>`<div class="dashboard-widget-catalog-item"><div><span>${String(++n).padStart(2,'0')}</span><strong>${escapeHtml(label)}</strong></div><div class="dashboard-widget-catalog-actions"><button type="button" data-info-dashboard-widget="${escapeHtml(type)}" aria-label="Infos ${escapeHtml(label)}">i</button>${ro?'':`<button type="button" data-add-dashboard-widget="${escapeHtml(type)}" aria-label="${escapeHtml(i18n('Ajouter {what}',{what:i18n(label)}))}">+</button>`}</div></div>`;
        content.innerHTML = `${ro||window.LCNDA_GUEST||document.documentElement.classList.contains('base-readonly')?'':`<div class="dashboard-pick-top"><button type="button" class="button small" data-dash-pick title="${escapeHtml(i18n('Chercher un widget par son nom ou sa famille, le voir avant de l’ajouter'))}">${escapeHtml(i18n('＋ Choisir un widget…'))}</button></div>`}<div class="dashboard-widget-catalog"><div class="dashboard-widget-catalog-item dashboard-widget-overview is-active"><div><span>01</span><strong>Vue générale</strong></div></div>${groups.filter(([,items])=>items.length).map(([title,items])=>`${title?`<div class="section-label dashboard-widget-catalog-group">${escapeHtml(title)}</div>`:''}${items.map(item).join('')}`).join('')}</div>`;
        footer.innerHTML = ro?`<span class="muted">${escapeHtml(i18n('Mode consultation : rien ne peut être modifié.'))}</span>`:`<div class="dashboard-footer-actions"><button class="button small secondary" id="dashboard-library" title="L’ordre des sortes de widgets dans cette colonne, et celles qu’on cache">🧩 Bibliothèque des widgets</button><button class="button small secondary" id="dashboard-reorder" title="Changer l’ordre des widgets de la vue générale">Réordonner les widgets</button><button class="button small secondary" id="dashboard-create-widget" title="Créer ton propre widget, de zéro ou à partir d’un widget existant">＋ Créer un widget</button>${suivi||currentCustomTab()?'':`<button class="button small secondary" id="dashboard-start" title="${escapeHtml(i18n('L’essentiel, tous les blocs, ou ta page comme tu l’as rangée : rien n’est perdu'))}">${escapeHtml(i18n('📐 Court ou complet…'))}</button>`}</div><span style="display:block;margin-top:9px">Widgets duplicables et configurables.</span>`;
        $$('[data-info-dashboard-widget]',content).forEach(button=>button.addEventListener('click',()=>toast(dashboardWidgetInfo[button.dataset.infoDashboardWidget]||dashboardWidgetLabel(button.dataset.infoDashboardWidget)),{signal:sidebarSignal()}));
        $$('[data-add-dashboard-widget]',content).forEach(button=>button.addEventListener('click',async()=>{
            const settings=dashboardBlockSettings();
            settings.widgets.push(dashboardNewWidget(button.dataset.addDashboardWidget));
            saveDashboardBlockSettings(settings);
            toast('Widget ajouté.');
            await renderDashboard();
        },{signal:sidebarSignal()}));
        $('[data-dash-pick]',content)?.addEventListener('click',()=>openDashPicker(),{signal:sidebarSignal()}); // ＋ la fenêtre « Choisir un widget »
        $('#dashboard-library')?.addEventListener('click',()=>window.LCNDA_APP.openWidgetLibraryDialog(),{signal:sidebarSignal()});
        $('#dashboard-start')?.addEventListener('click',()=>askStart(),{signal:sidebarSignal()});
        $('#dashboard-reorder')?.addEventListener('click',()=>openDashboardReorderDialog(),{signal:sidebarSignal()});
        $('#dashboard-create-widget')?.addEventListener('click',()=>{state.maintenanceTab='widget_editor';setModule('maintenance');},{signal:sidebarSignal()});
    }
    let dashboardCache=null;
    // Changer de page (tableau de bord ou Suivi) : on garde les données déjà lues de chaque page 2 min, tant que rien n'a été écrit
    const pageCache=new Map(),PAGE_TTL=120000;
    const pageCacheGet=key=>{const e=pageCache.get(key);return e&&e.w===(state.writeCount||0)&&Date.now()-e.t<PAGE_TTL?e:null;};
    const pageCachePut=(key,v)=>{pageCache.set(key,{...v,w:state.writeCount||0,t:Date.now()});if(pageCache.size>8)pageCache.delete(pageCache.keys().next().value);};
    // Les demandes au serveur pour ces widgets (personnes choisies, graines du hasard, branche, Sosa) : tableau de bord, onglets, Suivi, et un widget seul
    const randomSeedOf=widget=>Number(widget.config?.randomSeed)||Math.abs([...String(widget.id)].reduce((sum,char)=>sum+char.charCodeAt(0),0))+1;
    function dashParamsFor(widgets){
        const settings={widgets};
        const seedPairs=(types)=>settings.widgets.filter(widget=>types.includes(widget.type)&&widget.config?.personMode!=='specific').map(widget=>`${encodeURIComponent(widget.id)}:${randomSeedOf(widget)}`).join(',');
        const mediaSeedPairs=settings.widgets.filter(widget=>widget.type==='random_media'&&!Number(widget.config?.mediaId)).map(widget=>`${encodeURIComponent(widget.id)}:${randomSeedOf(widget)}`).join(',');
        const selectedPeople=[...new Set(settings.widgets.filter(widget=>['chosen_person','random_person','random_person_map','person_block','person_timeline','kinship_widget','session_goal'].includes(widget.type)&&Number(widget.config?.personId)>0).map(widget=>Number(widget.config.personId)).concat(settings.widgets.filter(widget=>widget.type==='kinship_widget'&&Number(widget.config?.personId2)>0).map(widget=>Number(widget.config.personId2))))];
        const branchName=(settings.widgets.find(widget=>widget.type==='branch_map'&&widget.config?.branchName)?.config?.branchName||'').trim();
        const dashParams={people:selectedPeople.join(','),branch:branchName||undefined,sosa_root_id:sosaRootId()||undefined,person_seeds:seedPairs(['random_person','person_block','person_timeline'])||undefined,media_seeds:mediaSeedPairs||undefined,person_map_seeds:seedPairs(['random_person_map'])||undefined};
        return dashParams;
    }
    async function quizFor(widget,sosaIds){
        const config=widget.config||{};
        const personMode=config.personMode==='specific'?'specific':'random';
        const eventTypeIds=(Array.isArray(config.quizEventTypeIds)?config.quizEventTypeIds:[]).map(Number).filter(Boolean).join(',');
        try{
            const result=await api('dashboard_quiz',{
                seed:randomSeedOf(widget),
                person_id:personMode==='specific'?(Number(config.personId)||0):0,
                choices:Math.max(3,Math.min(8,Number(widget.limit||defaultDashboardBlockLimits.person_quiz||4))),
                event_type_ids:eventTypeIds,
                sosa_only:config.quizSosaOnly?1:0,
                sosa_ids:config.quizSosaOnly?sosaIds:''
            });
            return result.quiz||null;
        }catch(_){return null;}
    }
    // « Chercher sur internet » : la personne choisie, ou la dernière fiche consultée
    const webSearchPersonId=widget=>widget.config?.personMode==='specific'?Number(widget.config.personId)||0:Number(dashboardRecentPeople()[0]?.id)||0;
    function personIdsFor(widgets,data){
        const settings={widgets};
        const personBlockIds=[...new Set(settings.widgets.filter(widget=>['person_block','person_timeline'].includes(widget.type)).map(widget=>widget.config?.personMode==='specific'?Number(widget.config.personId):Number(data.widget_people?.[widget.id]?.id||data.random_person?.id)).filter(Boolean))];
        settings.widgets.filter(widget=>['web_search','family_objects_widget','family_memories_widget','lineage_widget'].includes(widget.type)).forEach(widget=>{const id=webSearchPersonId(widget);if(id&&!personBlockIds.includes(id))personBlockIds.push(id);});
        return personBlockIds;
    }
    /** Les widgets de base (ceux qui lisent api('dashboard')) : type → widget → HTML. ctx : {data, periodData, saintData, progressData, quizData, personBlockDetails, next()} */
    function baseRenderers({data,periodData,saintData,progressData,quizData,personBlockDetails,next}){
        const limit=widget=>Math.max(1,Number(widget.limit||defaultDashboardBlockLimits[widget.type]||6));
        const span=widget=>`span-${widget.width||defaultDashboardBlockSpans[widget.type]||'6'}`;
        const widgetPerson=widget=>widget.config?.personMode==='specific'||widget.type==='chosen_person'?data.selected_people?.[String(widget.config.personId)]||null:data.widget_people?.[widget.id]||data.random_person;
        const widgetPersonMap=widget=>widget.config?.personMode==='specific'?data.selected_person_maps?.[String(widget.config.personId)]||{}:data.widget_person_maps?.[widget.id]||data.random_person_map||{};
        const widgetPersonDetail=widget=>personBlockDetails[widget.config?.personMode==='specific'?Number(widget.config.personId):Number(data.widget_people?.[widget.id]?.id||data.random_person?.id)]||null;
        return {
            stats:widget=>dashboardStatsCard(next(),data.stats||{},span(widget),periodData),
            upcoming:widget=>dashboardUpcomingCard(next(),(data.upcoming||[]).slice(0,limit(widget)),span(widget)),
            today:widget=>dashboardTodayCard(next(),(data.today||[]).slice(0,limit(widget)),span(widget)),
            reminders:widget=>dashboardRemindersCard(next(),(data.reminders||[]).slice(0,limit(widget)),span(widget)),
            recent_changes:widget=>dashboardChangesCard(next(),(data.recent_changes||[]).slice(0,limit(widget)),span(widget)),
            recent_deletions:widget=>dashboardDeletionsCard(next(),(data.recent_deletions||[]).slice(0,limit(widget)),span(widget)),
            locked_people:widget=>dashboardLockedPeopleCard(next(),(data.locked_people||[]).slice(0,limit(widget)),span(widget)),
            recent_people:widget=>dashboardRecentPeopleCard(next(),dashboardRecentPeople().slice(0,limit(widget)),span(widget)),
            random_person:widget=>dashboardRandomPersonCard(next(),widgetPerson(widget),span(widget),false,widget.id),
            chosen_person:widget=>dashboardRandomPersonCard(next(),widgetPerson(widget),span(widget),true,widget.id),
            web_search:widget=>dashboardWebSearchCard(next(),personBlockDetails[webSearchPersonId(widget)]||null,widget,span(widget)),
            saint_day:widget=>dashboardSaintCard(next(),saintData,span(widget)),
            lineage_widget:widget=>dashboardLineageCard(next(),widget,span(widget),webSearchPersonId(widget)),
            research_progress:widget=>dashboardProgressCard(next(),progressData,span(widget),periodData),
            family_objects_widget:widget=>dashboardCollectionCard(next(),personBlockDetails[webSearchPersonId(widget)]||null,widget,span(widget),'objects'),
            family_memories_widget:widget=>dashboardCollectionCard(next(),personBlockDetails[webSearchPersonId(widget)]||null,widget,span(widget),'memories'),
            person_quiz:widget=>dashboardPersonQuizCard(next(),quizData[widget.id],span(widget),widget.id),
            person_block:widget=>dashboardPersonBlockCard(next(),widgetPersonDetail(widget),widget.config?.personBlockKey||'identity',span(widget),widget.config?.personMode==='specific',widget.id),
            random_media:widget=>dashboardRandomMediaCard(next(),data.widget_media?.[widget.id]||data.random_media,span(widget),widget.id),
            favorite_image:widget=>dashboardRandomMediaCard(next(),widget.config?.mediaId?{id:widget.config.mediaId,title:widget.config.mediaTitle,filename:widget.config.mediaFilename,thumbnail:widget.config.mediaThumbnail,media_type:'image',attachment_origin_label:widget.config.mediaOrigin||''}:null,span(widget),widget.id,true),
            favorites:widget=>dashboardFavoritesCard(next(),(data.favorites||[]).slice(0,limit(widget)),span(widget)),
            work:widget=>dashboardWorkCard(next(),data.work||{},span(widget)),
            completion:widget=>dashboardCompletionCard(next(),(data.completion||[]).slice(0,limit(widget)),span(widget)),
            persons_without_sources:widget=>dashboardPeopleIssueCard(next(),'Personnes sans source',(data.persons_without_sources||[]).slice(0,limit(widget)),span(widget),'Toutes les personnes récentes ont au moins une source.'),
            events_without_sources:widget=>dashboardEventSourceCard(next(),(data.events_without_sources||[]).slice(0,limit(widget)),span(widget)),
            events_without_media:widget=>dashboardEventIssueCard(next(),'Événements sans média',(data.events_without_media||[]).slice(0,limit(widget)),span(widget),'Tous les événements récents ont un média.'),
            recent_media:widget=>dashboardMediaIssueCard(next(),'Derniers médias ajoutés',(data.recent_media||[]).slice(0,limit(widget)),span(widget),'Aucun média.'),
            media_unlinked:widget=>dashboardMediaIssueCard(next(),'Médias non rattachés',(data.media_unlinked||[]).slice(0,limit(widget)),span(widget),'Aucun média isolé.'),
            media_to_transcribe:widget=>dashboardMediaIssueCard(next(),'Médias à transcrire',(data.media_to_transcribe||[]).slice(0,limit(widget)),span(widget),'Aucun média à transcrire.'),
            media_to_identify:widget=>dashboardMediaIssueCard(next(),'Médias à identifier',(data.media_to_identify||[]).slice(0,limit(widget)),span(widget),'Toutes les images récentes ont au moins une zone identifiée.'),
            signatures_to_compare:widget=>dashboardSignaturesToCompareCard(next(),(data.signatures_to_compare||[]).slice(0,limit(widget)),span(widget)),
            places_to_complete:widget=>dashboardPlacesToCompleteCard(next(),(data.places_to_complete||[]).slice(0,limit(widget)),span(widget)),
            branches_less_documented:widget=>dashboardBranchesCard(next(),(data.branches_less_documented||[]).slice(0,limit(widget)),span(widget)),
            couples_without_marriage:widget=>dashboardCouplesCard(next(),(data.couples_without_marriage||[]).slice(0,limit(widget)),span(widget)),
            children_missing_parents:widget=>dashboardPeopleIssueCard(next(),'Enfants sans parents complets',(data.children_missing_parents||[]).slice(0,limit(widget)),span(widget),'Aucune fiche récente avec parent manquant.'),
            consistency_issues:widget=>dashboardConsistencyCard(next(),(data.consistency_issues||[]).slice(0,limit(widget)),span(widget)),
            baptisms_without_sponsors:widget=>dashboardEventIssueCard(next(),'Baptêmes sans parrain/marraine',(data.baptisms_without_sponsors||[]).slice(0,limit(widget)),span(widget),'Aucun baptême récent sans parrain/marraine.'),
            sosa_missing_near:widget=>dashboardSosaMissingCard(next(),(data.sosa_missing_near||[]).slice(0,limit(widget)),span(widget)),
            battue_towns:widget=>dashboardBattueTownsCard(next(),(data.battue_towns||[]).slice(0,limit(widget)),span(widget)),
            battues_priority:widget=>dashboardBattuesPriorityCard(next(),(data.battues_priority||[]).slice(0,limit(widget)),span(widget)),
            sources_to_check:widget=>dashboardSourcesToCheckCard(next(),(data.sources_to_check||[]).slice(0,limit(widget)),span(widget)),
            archive_favorites:widget=>dashboardArchiveFavoritesCard(next(),(data.archive_favorites||[]).slice(0,limit(widget)),span(widget)),
            daily_research:widget=>dashboardDailyResearchCard(next(),(data.daily_research||[]).slice(0,limit(widget)),span(widget)),
            reread_items:widget=>dashboardRereadCard(next(),(data.reread_items||[]).slice(0,limit(widget)),span(widget)),
            sosa_progress:widget=>dashboardSosaProgressCard(next(),data.sosa_progress||{},span(widget)),
            duplicates:widget=>dashboardDuplicatesCard(next(),(data.duplicates||[]).slice(0,limit(widget)),span(widget)),
            labels:widget=>dashboardLabelsCard(next(),(data.labels_overview||[]).slice(0,limit(widget)),span(widget)),
            map_overview:widget=>dashboardMapCard(next(),'Carte globale',data.map_overview||{},span(widget),limit(widget)),
            branch_map:widget=>dashboardMapCard(next(),`Carte d’une branche${data.branch_map?.branch?` · ${data.branch_map.branch}`:''}`,data.branch_map||{},span(widget),limit(widget)),
            random_person_map:widget=>dashboardPersonMapCard(next(),widgetPersonMap(widget),span(widget),limit(widget),widget.config?.personMode==='specific',widget.id),
            person_timeline:widget=>dashboardPersonTimelineCard(next(),widgetPersonDetail(widget),span(widget),limit(widget),widget.config?.personMode==='specific',widget.id),
            kinship_widget:widget=>dashboardKinshipWidgetCard(next(),data.selected_people?.[String(widget.config?.personId)]||null,data.selected_people?.[String(widget.config?.personId2)]||null,span(widget)),
            quick_stat:widget=>dashboardQuickStatCard(next(),data,widget.config?.quickStat||'persons',span(widget)),
            session_goal:widget=>dashboardSessionGoalCard(next(),widget.config?.sessionGoal||'',span(widget),data.selected_people?.[String(widget.config?.personId)]||null),
            achievements:widget=>dashboardAchievementsCard(next(),data,span(widget)),
            coverage:widget=>dashboardCoverageCard(next(),data.coverage||{},span(widget)),
            places:widget=>dashboardPlacesCard(next(),(data.top_places||[]).slice(0,limit(widget)),span(widget))
        };
    }
    /** ↶ Annuler va dans la page du geste (tableau de bord, Suivi, onglet à soi), même si une autre est ouverte depuis : rend f => f() joué comme si cette page était affichée */
    function onThatPage(){
        const space=state.module==='suivi'?'suivi':'',board=state.dashboardBoard,id=currentDashboardPage()?.id;
        return f=>{
            const {dashboardBoard,dashboardPage,suiviPage}=state;state.dashboardBoard=board;state[space?'suiviPage':'dashboardPage']=id;
            try{return window.LCNDA_APP.dashboardSpaceDo(space,f);}finally{Object.assign(state,{dashboardBoard,dashboardPage,suiviPage});}
        };
    }
    async function renderDashboard(token,{reuse=false}={}){
        if(!isDashModule())return; // ↶ Annuler cliqué depuis un autre écran : l'écran affiché reste (la page se redessine quand on y revient)
        if(token===undefined)token=++state.workspaceToken;
        const settings=dashboardBlockSettings();
        // Widget à soi qui « habille » un widget de l'app : il en reprend les données et l'affichage (titre, icône, couleur, texte à soi)
        const customDefs=window.LCNDA_EXT?.customWidgetDefs?.()||{};
        settings.widgets=settings.widgets.map(widget=>{const d=customDefs[widget.type];return d&&d.kind==='app'&&d.base&&defaultDashboardBlocks.some(item=>item[0]===d.base)?{...widget,type:d.base,cwDef:d.id}:widget;});
        const dashParams=dashParamsFor(settings.widgets); // ⤵ dashParamsFor (plus bas) : aussi pour un widget seul (Atelier, aperçu)
        const cacheKey=JSON.stringify([dashParams,settings.widgets.filter(w=>w.type==='person_quiz').map(w=>[w.id,w.config,w.limit])]);
        const cached=reuse==='page'?pageCacheGet(cacheKey):reuse&&dashboardCache?.key===cacheKey?dashboardCache:null;
        // 🚀 ce qui ne dépend pas des données du tableau de bord part en même temps qu'elles (quiz, saint du jour, bilan de
        // recherche, widgets ajoutés par les autres fichiers) : les mêmes demandes qu'avant, sans s'attendre l'une l'autre
        const extDashboard=window.LCNDA_EXT?.dashboard||{};const extData={};
        const extReady=Promise.all([...new Set(settings.widgets.map(widget=>widget.type).filter(type=>extDashboard[type]))].map(async type=>{try{extData[type]=extDashboard[type].load?await extDashboard[type].load(settings.widgets.filter(widget=>widget.type===type)):null; /* les widgets de cette sorte (leurs réglages) : « Mon agenda » ne lit que les jours qu'il montre */}catch(_){extData[type]=null;}}));
        const extraReady=cached&&cached.extra?Promise.resolve(cached.extra):Promise.all([settings.widgets.some(widget=>widget.type==='saint_day')?api('saint_of_day').catch(()=>null):null,settings.widgets.some(widget=>widget.type==='research_progress')?api('research_progress').catch(()=>null):null]);
        // 🔎 filtre de la page (branche, de cujus, étiquette, dossier) et 🔄 « depuis 30 jours » : demandés en même temps que le reste
        const isMainDash=state.module==='dashboard'&&!currentCustomTab();
        const pageFilter=isMainDash?currentDashboardPage().filter:null;
        const filterReady=pageFilter?.kind?loadPageFilter(pageFilter).catch(()=>null):Promise.resolve(null);
        const periodReady=settings.widgets.some(w=>['stats','research_progress','quick_stat'].includes(w.type))?dashApi('period',{days:periodDays()}).catch(()=>null):Promise.resolve(null);
        const quizData=cached?cached.quizData:{};
        const sosaIds=Object.keys(sosaMap()).filter(id=>Number(id)>0&&Number(sosaNumberFor(id))>0).join(',');
        const quizReady=cached?null:Promise.all(settings.widgets.filter(widget=>widget.type==='person_quiz').map(async widget=>{quizData[widget.id]=await quizFor(widget,sosaIds);}));
        quizReady?.catch(()=>{}); // une erreur reste lancée plus bas (await), sans « promesse rejetée non attrapée » si la suite s'arrête avant
        let data=cached?cached.data:await api('dashboard',{seed:state.dashboardRandomSeed||Date.now(),...dashParams});
        if(token!==state.workspaceToken||!isDashModule())return;
        if(quizReady)await quizReady;
        if(token!==state.workspaceToken||!isDashModule())return;
        dashboardCache={key:cacheKey,data,quizData};
        const personBlockIds=personIdsFor(settings.widgets,data); // les fiches à lire (bloc de fiche, timeline, chercher sur internet…)
        const personBlockDetails={};
        const [saintData,progressData]=await extraReady;
        if(cached&&cached.people)Object.assign(personBlockDetails,cached.people);
        await Promise.all(personBlockIds.filter(id=>!(id in personBlockDetails)).map(async id=>{try{personBlockDetails[id]=await api('person',{id});}catch(_){personBlockDetails[id]=null;}}));
        pageCachePut(cacheKey,{data,quizData,extra:[saintData,progressData],people:{...personBlockDetails}});
        const [filterRes,periodData]=await Promise.all([filterReady,periodReady]);
        if(token!==state.workspaceToken||!isDashModule())return;
        currentFilter=filterRes;
        if(filterRes)data=applyPageFilter(data,filterRes);
        let index=1;
        const blockRenderers=baseRenderers({data,periodData,saintData,progressData,quizData,personBlockDetails,next:()=>String(index++).padStart(2,'0')}); // ⤵ baseRenderers : les widgets de base de l’app
        // Widgets ajoutés par assets/js/heritage.js : chacun charge ses données une fois
        await extReady;
        if(token!==state.workspaceToken||!isDashModule())return;
        const span=widget=>`span-${widget.width||defaultDashboardBlockSpans[widget.type]||'6'}`;
        Object.keys(extDashboard).forEach(type=>{blockRenderers[type]=widget=>extDashboard[type].render(String(index++).padStart(2,'0'),widget,span(widget),extData[type]);});
        const dress=(widget,html)=>widget.cwDef&&window.LCNDA_EXT?.dressWidget?window.LCNDA_EXT.dressWidget(customDefs[widget.cwDef],html):html;
        // Ensembles : un cadre fin, son titre (qui reste quand on le replie) et ses widgets ; les sous-ensembles dedans
        let blocks='';const open=[];let hiddenFrom=null;
        const closeTo=depth=>{while(open.length&&open[open.length-1]>=depth){open.pop();blocks+='</div></section>';}if(hiddenFrom!==null&&open.length<=hiddenFrom)hiddenFrom=null;};
        settings.widgets.forEach(widget=>{
            if(widget.type==='__group'){
                const c=widget.config||{};closeTo(c.depth);
                if(hiddenFrom!==null){open.push(c.depth);blocks+='<section hidden><div>';return;} // dans un ensemble replié
                const gc=cadres()?cadres().attrs(c.cadre):{cls:'',css:''}; // 🖌 le cadre de l'ensemble (un sous-cadre réglable)
                blocks+=`<section class="dash-group span-12 depth-${c.depth}${c.collapsed?' is-collapsed':''}${gc.cls?` ${gc.cls}`:''}" data-dash-group="${escapeHtml(widget.id)}"${gc.css?` style="${gc.css}"`:''}><button type="button" class="dash-group-toggle" data-dash-group-toggle="${escapeHtml(widget.id)}" aria-expanded="${c.collapsed?'false':'true'}" title="${c.collapsed?'Ouvrir':'Fermer'}">${c.collapsed?'▸':'▾'}</button><header class="dash-group-head"><h3>${escapeHtml(c.title||'Ensemble')}</h3>${!kiosk()&&cadres()&&state.module!=='suivi'?cadres().buttonHtml(`data-dash-group-cadre="${escapeHtml(widget.id)}"`,{title:i18n('Cadre de l’ensemble')}):''}</header><div class="card-grid dashboard-grid dash-group-body"${c.collapsed?' hidden':''}>`;
                open.push(c.depth);if(c.collapsed)hiddenFrom=open.length-1;
                return;
            }
            if(hiddenFrom!==null)return;
            if(blockRenderers[widget.type])blocks+=dashboardWidgetChrome(widget,dress(widget,blockRenderers[widget.type](widget)));
        });
        closeTo(-1);
        const ownTab=currentCustomTab();
        const {pages:dashPagesList}=dashboardPages(),dashPage=currentDashboardPage();
        const dashPagesBar=dashPagesList.length>1?`<div class="segmented dash-pages" role="tablist">${dashPagesList.map(p=>`<button type="button" role="tab" data-dash-page="${escapeHtml(p.id)}" class="${p.id===dashPage.id?'is-active':''}" aria-selected="${p.id===dashPage.id}">${escapeHtml(p.name||'Page')}</button>`).join('')}</div>`:'';
        const suiviHead=state.module==='suivi'?window.LCNDA_EXT?.suivi?.headerHtml?.(dashPage,dashPagesList):''; // 🐾 en-tête du Suivi (titre de la page, ses pages, ses boutons)
        $('#workspace').innerHTML=`<section class="page dashboard-page${ownTab?' custom-tab-page':''}${suiviHead?' sv-page':''}">${suiviHead||dashHeaderHtml(ownTab,dashPage,dashPagesBar)}${startHtml()}
        <div class="card-grid dashboard-grid">${blocks||emptyState({text: ownTab?'Onglet vide':'Aucun widget affiché', icon:'🧩',hint:kiosk()?'':ownTab?'Ajoute des widgets, tes listes ou tes graphiques depuis la colonne de gauche.':'Ajoute-en depuis la colonne de gauche, ou crée le tien.',action:kiosk()?undefined:{label:'＋ Ajouter un widget',attrs:'data-dash-empty-add'}})}</div></section>`;
        $$('[data-dash-page]').forEach(b=>b.addEventListener('click',()=>{if(state.module==='suivi')state.suiviPage=b.dataset.dashPage;else state.dashboardPage=b.dataset.dashPage;renderDashboard(++state.workspaceToken,{reuse:'page'});renderSidebar();}));
        bindDashExtras($('#workspace'),{ownTab,suivi:state.module==='suivi'}); // ⋯ et clic droit des widgets, 🖨, ⤓, 🔎 filtre, 🔄 période, widgets en plus
        $$('[data-dash-group-toggle]').forEach(b=>b.addEventListener('click',()=>{const current=dashboardBlockSettings();const g=current.widgets.find(w=>w.id===b.dataset.dashGroupToggle);if(!g)return;g.config={...g.config,collapsed:!g.config?.collapsed};saveDashboardBlockSettings(current);renderDashboard(undefined,{reuse:true});}));
        $('[data-edit-custom-tab]')?.addEventListener('click',()=>{state.tabsEditorOpen=ownTab.id;state.maintenanceTab='tabs_editor';setModule('maintenance');});
        $$('[data-reroll-dashboard-widget]').forEach(button=>button.addEventListener('click',async event=>{event.preventDefault();event.stopPropagation();const current=dashboardBlockSettings();const widget=current.widgets.find(item=>item.id===button.dataset.rerollDashboardWidget);if(widget){widget.config={...(widget.config||{}),randomSeed:Date.now()};saveDashboardBlockSettings(current);}await renderDashboard();}));
        $$('[data-edit-dashboard-widget]').forEach(button=>button.addEventListener('click',async event=>{event.preventDefault();event.stopPropagation();state.dashboardEditingWidget=state.dashboardEditingWidget===button.dataset.editDashboardWidget?'':button.dataset.editDashboardWidget;await renderDashboard(undefined,{reuse:true});}));
        $$('[data-delete-dashboard-widget]').forEach(button=>button.addEventListener('click',async event=>{event.preventDefault();event.stopPropagation();const id=button.dataset.deleteDashboardWidget;button.closest('.dashboard-widget')?.remove();const current=dashboardBlockSettings();const before=JSON.parse(JSON.stringify(current.widgets));const gone=before.find(widget=>widget.id===id);current.widgets=current.widgets.filter(widget=>widget.id!==id);const after=JSON.parse(JSON.stringify(current.widgets)),there=onThatPage();saveDashboardBlockSettings(current);state.dashboardEditingWidget='';
            // H7 : pas de question avant ; « ↶ Annuler » remet le widget à sa place (avec ses réglages)
            const label=gone?dashboardWidgetLabel(gone.type||gone.id):'';const undo=window.LCNDA_APP?.undoToast;
            if(undo)undo(label?i18n('Widget « {name} » retiré du tableau de bord.',{name:label}):i18n('Widget retiré du tableau de bord.'),{undo:async()=>{there(()=>{const now=dashboardBlockSettings();now.widgets=UI().undoOnly(now.widgets,after,before);saveDashboardBlockSettings(now);});await renderDashboard();},redo:async()=>{there(()=>{const now=dashboardBlockSettings();now.widgets=now.widgets.filter(widget=>widget.id!==id);saveDashboardBlockSettings(now);});await renderDashboard();}});
            else toast('Widget supprimé du tableau de bord.');
            await renderDashboard();}));
        $$('[data-cancel-dashboard-widget]').forEach(button=>button.addEventListener('click',async()=>{state.dashboardEditingWidget='';await renderDashboard(undefined,{reuse:true});}));
        $$('[data-save-dashboard-widget]').forEach(button=>button.addEventListener('click',async()=>{saveDashboardWidgetFromEditor(button.dataset.saveDashboardWidget);state.dashboardEditingWidget='';toast('Widget modifié.');await renderDashboard();}));
        $$('.dashboard-widget-back [data-block-width]').forEach(button=>button.addEventListener('click',()=>{const group=button.closest('.block-widths');$$('[data-block-width]',group).forEach(item=>item.setAttribute('aria-pressed',String(item===button)));}));
        $$('.dashboard-widget-back [data-wh-editor]').forEach(widgetHeightBind); // 📏 hauteur : boutons, sur mesure
        widgetHeightAfterRender($('#workspace')); // 📏 « Même hauteur pour toute la rangée », « … Voir tout »
        $$('[data-dashboard-quiz-all]').forEach(input=>input.addEventListener('change',()=>{
            const editor=input.closest('[data-dashboard-widget-editor]');
            $$('[data-dashboard-quiz-type]',editor).forEach(typeInput=>{typeInput.disabled=input.checked;if(input.checked)typeInput.checked=false;});
        }));
        setupDashboardWidgetPersonPickers();
        setupDashboardWidgetMediaPickers();
        bindWebSearchPanels($('#workspace'));
        bindWebSearchSitesEditors($('#workspace'));
        fillLineageWidgets();
        window.LCNDA_EXT?.suivi?.afterRender?.($('#workspace'),{space:state.module==='suivi'?'suivi':'',page:dashPage}); // 🐾 cartes, ⋯ des blocs, réglages gardés tout de suite
        $$('[data-open-dashboard-person]').forEach(button=>button.addEventListener('click',()=>{state.currentPersonId=Number(button.dataset.openDashboardPerson);setModule('personnes');}));
        const dashboardMediaPool=[data.random_media,...Object.values(data.widget_media||{}),...settings.widgets.filter(widget=>widget.type==='favorite_image'&&Number(widget.config?.mediaId)).map(widget=>({id:widget.config.mediaId,title:widget.config.mediaTitle,filename:widget.config.mediaFilename,thumbnail:widget.config.mediaThumbnail,media_type:'image'}))].filter(Boolean);
        $$('[data-open-dashboard-media]').forEach(button=>button.addEventListener('click',()=>{const item=dashboardMediaPool.find(media=>Number(media.id)===Number(button.dataset.openDashboardMedia));if(item)openLightbox([item],0,true);}));
        $$('[data-open-dashboard-map]').forEach(button=>button.addEventListener('click',()=>{state.mapTag='all';state.mapMode='standard';state.mapDisplay='markers';setModule('carte');}));
        $$('[data-open-dashboard-person-map]').forEach(button=>button.addEventListener('click',()=>{const id=Number(button.dataset.openDashboardPersonMap);if(id){state.currentPersonId=id;state.mapRoutePeople=[{id,name:button.dataset.personName||''}];state.mapMode='life';state.mapTag='all';state.mapDisplay='markers';setModule('carte');}}));
        $$('[data-dashboard-list]').forEach(button=>button.addEventListener('click',()=>{state.listType=button.dataset.dashboardList;setModule('listes');}));
        $$('[data-dashboard-maintenance]').forEach(button=>button.addEventListener('click',()=>{state.maintenanceTab=button.dataset.dashboardMaintenance;setModule('maintenance');}));
        $$('[data-dashboard-module]').forEach(button=>button.addEventListener('click',()=>setModule(button.dataset.dashboardModule)));
        $$('[data-dashboard-restore]').forEach(button=>button.addEventListener('click',async()=>{
            if(!await confirmBox('L’élément supprimé sera remis dans la base.',{title:'Restaurer cette suppression ?',okLabel:'Restaurer',danger:false}))return;
            button.disabled=true;
            try{const r=await api('restore_change',{}, {method:'POST',body:{id:button.dataset.dashboardRestore}});toast(restoreDoneText(r));await renderDashboard();}
            catch(error){button.disabled=false;toast(error.message,'error');}
        }));
        $$('[data-dashboard-quiz-choice]').forEach(button=>button.addEventListener('click',()=>{
            const wrap=button.closest('.dashboard-quiz-answers');
            if(!wrap)return;
            $$('[data-dashboard-quiz-choice]',wrap).forEach(choice=>choice.disabled=true);
            button.classList.toggle('is-correct',button.dataset.correct==='1');
            button.classList.toggle('is-wrong',button.dataset.correct!=='1');
            $$('[data-correct="1"]',wrap).forEach(choice=>choice.classList.add('is-correct'));
        }));
    }
    function dashboardWidgetChrome(widget,html){
        const editing=state.dashboardEditingWidget===widget.id;
        // R6 : en consultation, ni ✎ ni × ni ⋯ ; R11 : le ⋯ du tableau de bord (le Suivi a le sien)
        const tools=kiosk()?'':`<div class="dashboard-widget-tools">${state.module==='suivi'?`<button type="button" class="icon-action" data-dash-widget-more="${escapeHtml(widget.id)}" title="Plus d’actions" aria-label="Plus d’actions">⋯</button>`:`<button type="button" class="icon-action" data-dash-more="${escapeHtml(widget.id)}" title="${escapeHtml(i18n('Plus d’actions'))}" aria-label="${escapeHtml(i18n('Plus d’actions'))}">⋯</button>`}<button type="button" class="icon-action" data-edit-dashboard-widget="${escapeHtml(widget.id)}" title="${editing?'Revenir au widget':'Modifier le widget'}">${editing?'↩':'✎'}</button><button type="button" class="icon-action danger" data-delete-dashboard-widget="${escapeHtml(widget.id)}" title="Supprimer ce widget">×</button></div>`;
        const wrapper=document.createElement('div');
        wrapper.innerHTML=html.trim();
        const section=wrapper.querySelector('.card');
        if(!section)return html;
        section.classList.add('dashboard-widget');
        if(cadres())cadres().apply(section,cadres().merge(cadres().merge(pageCadre(),cadres().fromAttr(section.dataset.cwCadre||'')),widget.config?.cadre)); // 🖌 tous les widgets de la page, celui du widget à soi (Éditeur de widgets), puis celui-ci
        section.classList.toggle('is-editing',editing);
        section.dataset.dashboardWidget=widget.id;
        section.dataset.widgetType=widget.type;
        if(!editing)widgetHeightApply(section,widget); // 📏 la hauteur choisie (Régler) : Petite, Moyenne, Grande, sur mesure
        const header=section.querySelector('.card-head');
        if(header&&tools)header.insertAdjacentHTML('beforeend',tools);
        if(editing)section.insertAdjacentHTML('beforeend',dashboardWidgetEditorPanel(widget));
        return wrapper.innerHTML;
    }
    function dashboardWidgetEditorPanel(widget){
        const hasLimit=!!defaultDashboardBlockLimits[widget.type]&&widget.type!=='person_quiz';
        const personWidget=['chosen_person','random_person','person_quiz','random_person_map','person_block','person_timeline'].includes(widget.type);
        const secondPersonWidget=widget.type==='kinship_widget';
        const mode=widget.config?.personMode==='specific'?'specific':'random';
        const quickStatOptions=[['persons','Personnes'],['events','Événements'],['media','Médias'],['sources','Sources'],['reminders_due','Rappels proches'],['open_investigations','Enquêtes ouvertes'],['open_battues','Battues ouvertes'],['issues','Incohérences']];
        // personne du widget : menu de choix unique ; les champs cachés [data-dashboard-person-search] (nom) et [data-dashboard-person-id] suivent
        const personPicker=(label,nameKey,idKey)=>{const id=Number(widget.config?.[idKey])||0,name=widget.config?.[nameKey]||'';return `<div class="pk-host"><span>${escapeHtml(label)}</span><span data-dashboard-person-pk>${(window.LCNDA_PICKER?.pickerField({name:'dashboard_person_'+idKey,kind:'person',allowCreate:false,value:id?{id,title:name,kind:'person'}:null})||'').replace(` name="dashboard_person_${idKey}"`,'')}<input type="hidden" data-dashboard-person-search data-dashboard-person-name-key="${escapeHtml(nameKey)}" data-dashboard-person-id-key="${escapeHtml(idKey)}" value="${escapeHtml(name)}"><input type="hidden" data-dashboard-person-id value="${escapeHtml(widget.config?.[idKey]||'')}"></span></div>`;};
        const quizTypeIds=Array.isArray(widget.config?.quizEventTypeIds)?widget.config.quizEventTypeIds.map(Number).filter(Boolean):[];
        const quizAll=!quizTypeIds.length;
        const quizTypes=(state.bootstrap?.eventTypes||[]).filter(type=>Number(type.usage_count)>0).sort((a,b)=>String(a.label||'').localeCompare(String(b.label||''),'fr',{sensitivity:'base'}));
        const quizPanel=widget.type==='person_quiz'?`<label>Nombre de propositions<input type="number" min="3" max="8" data-dashboard-quiz-choices value="${escapeHtml(widget.limit||defaultDashboardBlockLimits.person_quiz||4)}"></label><label class="checkbox-line"><input type="checkbox" data-dashboard-quiz-sosa-only ${widget.config?.quizSosaOnly?'checked':''}> Seulement les SOSA</label><fieldset class="dashboard-quiz-type-editor"><legend>Types d’évènements</legend><label class="checkbox-line"><input type="checkbox" data-dashboard-quiz-all ${quizAll?'checked':''}> Tous</label><div>${quizTypes.map(type=>`<label class="checkbox-line"><input type="checkbox" data-dashboard-quiz-type value="${type.id}" ${quizTypeIds.includes(Number(type.id))?'checked':''} ${quizAll?'disabled':''}> ${escapeHtml(type.label)} <small>${Number(type.usage_count).toLocaleString('fr-FR')}</small></label>`).join('')}</div></fieldset>`:'';
        const sessionGoalPanel=widget.type==='session_goal'?`<label>Objectif<textarea data-dashboard-session-goal rows="3" placeholder="Ex : trouver la date de naissance de Jean Dupont">${escapeHtml(widget.config?.sessionGoal||'')}</textarea></label><div class="dashboard-person-widget-settings">${personPicker('Personne liée (facultatif)','personName','personId')}</div>`:'';
        return `<div class="dashboard-widget-back" data-dashboard-widget-editor="${escapeHtml(widget.id)}"><div class="dashboard-widget-back-title"><strong>Réglages du widget</strong><span>${escapeHtml(dashboardWidgetLabel(widget.type))}</span></div>${String(widget.type).startsWith('cw_')?(window.LCNDA_EXT?.shortcuts?.panelHtml?.(widget.type)||''):''}<label>Largeur<div class="block-widths dashboard-widget-widths">${personBlockWidthChoices.map(([value,text])=>`<button type="button" data-block-width="${value}" aria-pressed="${String(widget.width)===value?'true':'false'}" title="Largeur ${text}">${text}</button>`).join('')}</div></label>${widgetHeightEditorHtml(widget)}${hasLimit?`<label>Nombre d’éléments<input type="number" min="1" max="80" data-dashboard-widget-limit value="${escapeHtml(widget.limit||defaultDashboardBlockLimits[widget.type])}"></label>`:''}${quizPanel}${widget.type==='person_block'?`<label>Bloc de fiche à afficher<select data-dashboard-person-block-key>${defaultPersonBlocks.map(([key,label])=>`<option value="${escapeHtml(key)}" ${(widget.config?.personBlockKey||'identity')===key?'selected':''}>${escapeHtml(label)}</option>`).join('')}</select></label>`:''}${widget.type==='branch_map'?`<label>Branche / patronyme<input type="text" data-dashboard-branch-name list="dashboard-branch-options" value="${escapeHtml(widget.config?.branchName||'')}" placeholder="Ex : Dupont"><datalist id="dashboard-branch-options">${(state.bootstrap?.surnameGroups||[]).map(group=>`<option value="${escapeHtml(group.name||group)}"></option>`).join('')}</datalist></label>`:''}${widget.type==='quick_stat'?`<label>Statistique affichée<select data-dashboard-quick-stat>${quickStatOptions.map(([key,label])=>`<option value="${escapeHtml(key)}" ${(widget.config?.quickStat||'persons')===key?'selected':''}>${escapeHtml(label)}</option>`).join('')}</select></label>`:''}${sessionGoalPanel}${window.LCNDA_EXT?.dashboardConfig?.[dashboardBaseType(widget.type)]?.html?.(widget)||''}${widget.type==='lineage_widget'?`<div class="dashboard-person-widget-settings"><label>Personne<select data-dashboard-person-mode><option value="last" ${widget.config?.personMode!=='specific'?'selected':''}>Dernière fiche consultée</option><option value="specific" ${widget.config?.personMode==='specific'?'selected':''}>Personne choisie</option></select></label>${personPicker('Choisir une personne','personName','personId')}<label>Afficher<select data-lineage-direction><option value="desc" ${(widget.config?.lineageDirection||'desc')==='desc'?'selected':''}>Les descendants</option><option value="asc" ${widget.config?.lineageDirection==='asc'?'selected':''}>Les ascendants</option><option value="both" ${widget.config?.lineageDirection==='both'?'selected':''}>Les deux</option></select></label><label>Ascendants<select data-lineage-asc>${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${(Number(widget.config?.lineageAsc)||3)===n?'selected':''}>${escapeHtml(generationLabel(n,'asc'))}</option>`).join('')}</select></label><label>Descendants<select data-lineage-desc>${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${(Number(widget.config?.lineageDesc)||2)===n?'selected':''}>${escapeHtml(generationLabel(n,'desc'))}</option>`).join('')}</select></label></div>`:''}${['family_objects_widget','family_memories_widget'].includes(widget.type)?`<div class="dashboard-person-widget-settings"><label>Personne<select data-dashboard-person-mode><option value="last" ${widget.config?.personMode!=='specific'?'selected':''}>Dernière fiche consultée</option><option value="specific" ${widget.config?.personMode==='specific'?'selected':''}>Personne choisie</option></select></label>${personPicker('Choisir une personne','personName','personId')}</div>`:''}${widget.type==='web_search'?`<div class="dashboard-person-widget-settings"><label>Personne<select data-dashboard-person-mode><option value="last" ${widget.config?.personMode!=='specific'?'selected':''}>Dernière fiche consultée</option><option value="specific" ${widget.config?.personMode==='specific'?'selected':''}>Personne choisie</option></select></label>${personPicker('Choisir une personne','personName','personId')}</div>${webSearchSitesEditor(`ws-widget-${widget.id}`,'Sites affichés',widget.config?.sites?webSearchSettings(0,widget.config.sites):webSearchSettings(),{saveButton:false})}`:''}${widget.type==='favorite_image'?`<div class="dashboard-media-field" data-dashboard-media-field><span class="pk-lab">Image favorite</span>${window.LCNDA_PICKER?.mediaField?window.LCNDA_PICKER.mediaField({name:'',types:['image'],title:'Image favorite',okLabel:'Prendre cette image',value:Number(widget.config?.mediaId)?{id:Number(widget.config.mediaId),title:widget.config?.mediaTitle||'',filename:widget.config?.mediaFilename||'',thumb:(widget.config?.mediaThumbnail||widget.config?.mediaFilename)?`media/${encodeURIComponent(widget.config.mediaThumbnail||widget.config.mediaFilename)}`:''}:null}):''}<input type="hidden" data-dashboard-media-search value="${escapeHtml(widget.config?.mediaTitle||'')}"><input type="hidden" data-dashboard-media-id value="${escapeHtml(widget.config?.mediaId||'')}"><input type="hidden" data-dashboard-media-title value="${escapeHtml(widget.config?.mediaTitle||'')}"><input type="hidden" data-dashboard-media-filename value="${escapeHtml(widget.config?.mediaFilename||'')}"><input type="hidden" data-dashboard-media-thumbnail value="${escapeHtml(widget.config?.mediaThumbnail||'')}"></div><label>Provenance affichée<input type="text" data-dashboard-media-origin value="${escapeHtml(widget.config?.mediaOrigin||'')}" placeholder="Ex : Jean Dupont · Enquête"></label>`:''}${personWidget?`<div class="dashboard-person-widget-settings">${widget.type==='chosen_person'?'<input type="hidden" data-dashboard-person-mode value="specific">':`<label>Personne affichée<select data-dashboard-person-mode><option value="random" ${mode==='random'?'selected':''}>Aléatoire</option><option value="specific" ${mode==='specific'?'selected':''}>Personne précise</option></select></label>`}${personPicker('Choisir une personne','personName','personId')}</div>`:''}${secondPersonWidget?`<div class="dashboard-person-widget-settings">${personPicker('Première personne','personName','personId')}${personPicker('Deuxième personne','personName2','personId2')}</div>`:''}<div class="page-actions compact"><button class="button small" type="button" data-save-dashboard-widget="${escapeHtml(widget.id)}">Enregistrer</button><button class="button small secondary" type="button" data-cancel-dashboard-widget="${escapeHtml(widget.id)}">Annuler</button></div></div>`;
    }
    function saveDashboardWidgetFromEditor(widgetId){
        const settings=dashboardBlockSettings();
        const widget=settings.widgets.find(item=>item.id===widgetId);
        const editor=$$('[data-dashboard-widget-editor]').find(node=>node.dataset.dashboardWidgetEditor===widgetId);
        if(!widget||!editor)return;
        const wt=dashboardBaseType(widget.type);
        widget.width=$('[data-block-width][aria-pressed="true"]',editor)?.dataset.blockWidth||widget.width;
        Object.assign(widget,widgetHeightRead(editor)); // 📏 hauteur
        const limitInput=$('[data-dashboard-widget-limit]',editor);
        if(limitInput)widget.limit=Math.max(1,Math.min(80,Number(limitInput.value)||defaultDashboardBlockLimits[wt]||6));
        const quizChoices=$('[data-dashboard-quiz-choices]',editor);
        if(quizChoices)widget.limit=Math.max(3,Math.min(8,Number(quizChoices.value)||defaultDashboardBlockLimits.person_quiz||4));
        const mode=$('[data-dashboard-person-mode]',editor)?.value;
        const blockKey=$('[data-dashboard-person-block-key]',editor)?.value;
        if(blockKey)widget.config={...(widget.config||{}),personBlockKey:blockKey};
        const branchName=$('[data-dashboard-branch-name]',editor)?.value;
        if(branchName!==undefined)widget.config={...(widget.config||{}),branchName:branchName.trim()};
        const quickStat=$('[data-dashboard-quick-stat]',editor)?.value;
        if(quickStat)widget.config={...(widget.config||{}),quickStat};
        const extConfig=window.LCNDA_EXT?.dashboardConfig?.[wt];if(extConfig?.read)widget.config={...(widget.config||{}),...extConfig.read(editor)}; // réglages propres d'un widget ajouté par un module
        if(wt==='lineage_widget')widget.config={...(widget.config||{}),lineageDirection:$('[data-lineage-direction]',editor)?.value||'desc',lineageAsc:Number($('[data-lineage-asc]',editor)?.value)||3,lineageDesc:Number($('[data-lineage-desc]',editor)?.value)||2};
        if(wt==='web_search'){const list=$(`#ws-widget-${CSS.escape(widget.id)}`,editor);if(list)widget.config={...(widget.config||{}),sites:readWebSearchSitesEditor(list)};}
        const sessionGoal=$('[data-dashboard-session-goal]',editor)?.value;
        if(sessionGoal!==undefined)widget.config={...(widget.config||{}),sessionGoal:sessionGoal.trim()};
        if(wt==='session_goal'){
            widget.config={...(widget.config||{}),personId:Number($('[data-dashboard-person-id]',editor)?.value)||0,personName:$('[data-dashboard-person-search]',editor)?.value.trim()||''};
        }
        if(wt==='favorite_image')widget.config={...(widget.config||{}),mediaId:Number($('[data-dashboard-media-id]',editor)?.value)||0,mediaTitle:$('[data-dashboard-media-title]',editor)?.value.trim()||$('[data-dashboard-media-search]',editor)?.value.trim()||'',mediaFilename:$('[data-dashboard-media-filename]',editor)?.value.trim()||'',mediaThumbnail:$('[data-dashboard-media-thumbnail]',editor)?.value.trim()||'',mediaOrigin:$('[data-dashboard-media-origin]',editor)?.value.trim()||''};
        if(wt==='person_quiz'){
            const allTypes=$('[data-dashboard-quiz-all]',editor)?.checked;
            const quizEventTypeIds=allTypes?[]:$$('[data-dashboard-quiz-type]:checked',editor).map(input=>Number(input.value)).filter(Boolean);
            widget.config={...(widget.config||{}),quizSosaOnly:!!$('[data-dashboard-quiz-sosa-only]',editor)?.checked,quizEventTypeIds};
        }
        if(mode){
            widget.config={...(widget.config||{}),personMode:mode};
            if(mode==='specific'){
                widget.config.personId=Number($('[data-dashboard-person-id]',editor)?.value)||0;
                widget.config.personName=$('[data-dashboard-person-search]',editor)?.value.trim()||'';
            }
        }
        if(wt==='kinship_widget')$$('[data-dashboard-person-search]',editor).forEach(input=>{const idKey=input.dataset.dashboardPersonIdKey||'personId',nameKey=input.dataset.dashboardPersonNameKey||'personName';widget.config={...(widget.config||{}),[idKey]:Number(input.parentElement.querySelector('[data-dashboard-person-id]')?.value)||0,[nameKey]:input.value.trim()};});
        saveDashboardBlockSettings(settings);
    }
    function setupDashboardWidgetPersonPickers(){
        $$('[data-dashboard-person-pk]').forEach(wrap=>{
            if(wrap.dataset.pkBound)return;wrap.dataset.pkBound='1';
            wrap.addEventListener('picker-change',event=>{
                const it=event.detail.item;
                wrap.querySelector('[data-dashboard-person-id]').value=it&&!it.free?it.id:'';
                wrap.querySelector('[data-dashboard-person-search]').value=it?it.title:'';
                const mode=$('[data-dashboard-person-mode]',wrap.closest('[data-dashboard-widget-editor]'));if(mode&&it)mode.value='specific';
            });
        });
    }
    /** Widget « Image favorite » : la fenêtre unique des médias (pastille du champ) remplit les cases cachées lues à l'enregistrement. */
    function setupDashboardWidgetMediaPickers(){
        $$('[data-dashboard-media-field]').forEach(wrap=>{
            if(wrap.dataset.mediaBound)return;wrap.dataset.mediaBound='1';
            const originInput=wrap.closest('[data-dashboard-widget-editor]')?.querySelector('[data-dashboard-media-origin]');
            const set=(sel,v)=>{const el=wrap.querySelector(sel);if(el)el.value=v;};
            // E4 : une image glissée (ou collée) sur le champ entre dans les médias et devient l'image favorite
            const field=wrap.querySelector('[data-media-field]');
            if(field&&window.LCNDA_UI?.bindFileDrop&&window.LCNDA_APP.importMediaFile){
                window.LCNDA_UI.bindFileDrop(wrap,async files=>{
                    try{const it=await window.LCNDA_APP.importMediaFile(files[0],['image']);window.LCNDA_PICKER.mediaSet(field,it);field.dispatchEvent(new CustomEvent('media-change',{bubbles:true,detail:{kind:'media',item:it,value:it.id}}));window.LCNDA_APP.toast(`« ${it.title||'Image'} » est rangée dans les médias : enregistre le widget pour la garder.`);}
                    catch(error){window.LCNDA_APP.toast(error.message,'error');}
                },{accept:'image/*'});
                if(!wrap.querySelector('.dashboard-media-drophint'))wrap.insertAdjacentHTML('beforeend','<small class="muted dashboard-media-drophint">📁 ou glisse une image ici, ou colle-la (⌘V).</small>');
            }
            wrap.addEventListener('media-change',async event=>{
                const media=event.detail.item;
                const title=media?(media.title||media.filename||'Média'):'';
                set('[data-dashboard-media-id]',media?String(media.id):'');set('[data-dashboard-media-title]',title);set('[data-dashboard-media-search]',title);
                set('[data-dashboard-media-filename]',media?.filename||'');set('[data-dashboard-media-thumbnail]',media?(media.thumbnail||media.filename||''):'');
                // provenance : la personne rattachée (comme avant), sauf si elle a été écrite à la main
                if(!media||!originInput||(originInput.value.trim()&&originInput.value.trim()!==(originInput.dataset.autofilled||'')))return;
                let origin='';const pid=Number((media.people_ids||[])[0])||0;
                if(pid){try{const r=await api('picker_search',{kind:'person',ids:String(pid)});origin=r.groups?.[0]?.items?.[0]?.title||'';}catch(_){}}
                originInput.value=origin;originInput.dataset.autofilled=origin;
            });
        });
    }
    /** Tableau de bord → « Réordonner les widgets » : glisser une ligne, ou ses flèches ↑ ↓, puis Enregistrer. */
    function openDashboardReorderDialog(){
        const ownTab=currentCustomTab(),suivi=state.module==='suivi';
        const current=dashboardBlockSettings();
        // Copie de travail des pages (le tableau de bord principal) ; un onglet à soi n'a qu'une page
        const meta=dashboardPages();
        let pagesWork=ownTab?[{id:'pg_tab',name:ownTab.name,widgets:current.widgets}]:meta.pages.map(p=>({...p,widgets:Array.isArray(p.widgets)?p.widgets.map(dashboardNormalizeWidget).filter(Boolean):(p.id===currentDashboardPage().id?current.widgets:[])}));
        let defaultWork=ownTab?'pg_tab':meta.defaultPage,editing=ownTab?'pg_tab':currentDashboardPage().id;
        const page=()=>pagesWork.find(p=>p.id===editing)||pagesWork[0];
        const subtitle=w=>w.config?.personMode==='specific'&&w.config?.personName?w.config.personName:(w.type==='person_block'?(defaultPersonBlocks.find(r=>r[0]===(w.config?.personBlockKey||'identity'))||[,''])[1]:'');
        const widthText=w=>(personBlockWidthChoices.find(([v])=>String(v)===String(w.width))||[,''])[1];
        const dialog=document.createElement('dialog');dialog.className='modal dashboard-reorder-dialog';
        const newPageId=()=>'pg_'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
        const draw=()=>{
            const widgets=page().widgets;let depth=-1;
            $('.dash-pages-editor',dialog).innerHTML=ownTab?'':`<h3>${i18n(suivi?'Pages du suivi':'Pages du tableau de bord')}</h3><p class="muted">${i18n(suivi?'Chaque page a ses widgets ; les boutons des pages sont en haut du Suivi des animaux. La page cochée s’affiche à l’ouverture.':'Chaque page a ses widgets ; les boutons des pages sont en haut du tableau de bord. La page cochée s’affiche à l’ouverture.')}</p>
                <div class="dash-pages-rows">${pagesWork.map(p=>`<div class="dash-page-row${p.id===editing?' is-editing':''}" data-page-row="${escapeHtml(p.id)}"><label class="checkbox-line" title="Page affichée à l’ouverture"><input type="radio" name="dash-default" value="${escapeHtml(p.id)}" ${p.id===defaultWork?'checked':''}> par défaut</label><input data-page-name value="${escapeHtml(p.name||'')}" maxlength="40" placeholder="Nom de la page"><button type="button" class="button small ${p.id===editing?'':'secondary'}" data-page-edit>${p.id===editing?'✎ en cours':'Ranger ses widgets'}</button>${pagesWork.length>1?'<button type="button" class="icon-button danger" data-page-del title="Supprimer cette page">🗑</button>':''}</div>`).join('')}</div>
                <button type="button" class="button small secondary" data-page-add>＋ Nouvelle page</button>`;
            $('.dashboard-reorder-list',dialog).innerHTML=widgets.length?widgets.map((w,i)=>{
                if(w.type==='__group'){depth=w.config.depth;return `<li class="dashboard-reorder-row is-group" draggable="true" data-index="${i}" style="margin-left:${Math.min(w.config.depth,8)*22}px"><span class="order-grip" aria-hidden="true">⠿</span><span class="dash-group-icon" aria-hidden="true">📁</span><input class="dash-group-title" data-group-title value="${escapeHtml(w.config.title||'')}" maxlength="80" placeholder="Titre de l’ensemble"><span class="dashboard-reorder-moves"><button type="button" class="icon-button" data-depth="-1" ${w.config.depth?'':'disabled'} title="Un niveau plus haut">◀</button><button type="button" class="icon-button" data-depth="1" ${w.config.depth>=12?'disabled':''} title="Sous-ensemble (un niveau plus bas)">▶</button><button type="button" class="icon-button" data-move="-1" ${i===0?'disabled':''} aria-label="Monter">↑</button><button type="button" class="icon-button" data-move="1" ${i===widgets.length-1?'disabled':''} aria-label="Descendre">↓</button><button type="button" class="icon-button danger" data-group-del title="Retirer l’ensemble (ses widgets restent)">×</button></span></li>`;}
                return `<li class="dashboard-reorder-row" draggable="true" data-index="${i}" style="margin-left:${Math.min(depth+1,9)*22}px"><span class="order-grip" aria-hidden="true">⠿</span><span class="order-number">${String(i+1).padStart(2,'0')}</span><b>${escapeHtml(dashboardWidgetLabel(w.type))}${subtitle(w)?` <small>${escapeHtml(subtitle(w))}</small>`:''}</b><small class="cell-muted">${escapeHtml(widthText(w))}</small><span class="dashboard-reorder-moves"><button type="button" class="icon-button" data-move="-1" ${i===0?'disabled':''} aria-label="Monter">↑</button><button type="button" class="icon-button" data-move="1" ${i===widgets.length-1?'disabled':''} aria-label="Descendre">↓</button></span></li>`;
            }).join(''):`<li class="empty-line"><span class="empty-line-ico" aria-hidden="true">🗂️</span><span class="empty-line-text">Aucun widget sur cette page : ajoute-en depuis la colonne de gauche du tableau de bord.</span></li>`;
        };
        dialog.innerHTML=`<div class="modal-head"><div><span class="eyebrow">${ownTab?'MON ONGLET':suivi?'SUIVI DES ANIMAUX':'TABLEAU DE BORD'}</span><h2>Réordonner les widgets</h2><p>Glisse une ligne, ou utilise ses flèches. Un ensemble regroupe les widgets qui le suivent, dans un cadre avec son titre ; ▶ en fait un sous-ensemble.</p></div><button class="icon-button" type="button" data-close aria-label="Fermer">×</button></div>
            <section class="dash-pages-editor"></section>
            <div class="dash-reorder-tools"><button type="button" class="button small secondary" data-group-add>＋ Ensemble</button><span class="muted">Le nouvel ensemble arrive en haut : glisse-le au-dessus de ses widgets.</span></div>
            <ol class="dashboard-reorder-list" data-dnd-off></ol><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close>Annuler</button><button class="button" type="button" data-save>Enregistrer</button></div>`;
        document.body.append(dialog);draw();
        const list=$('.dashboard-reorder-list',dialog);let dragFrom=-1;
        const widgets=()=>page().widgets;
        list.addEventListener('click',e=>{
            const row=e.target.closest('[data-index]');if(!row)return;const i=Number(row.dataset.index),ws=widgets();
            const mv=e.target.closest('[data-move]');if(mv){const j=i+Number(mv.dataset.move);if(j<0||j>=ws.length)return;[ws[i],ws[j]]=[ws[j],ws[i]];draw();list.querySelector(`[data-index="${j}"] [data-move="${mv.dataset.move}"]`)?.focus();return;}
            const dp=e.target.closest('[data-depth]');if(dp){const g=ws[i];g.config={...g.config,depth:Math.max(0,Math.min(12,(g.config.depth||0)+Number(dp.dataset.depth)))};draw();return;}
            if(e.target.closest('[data-group-del]')){ws.splice(i,1);draw();}
        });
        list.addEventListener('input',e=>{const t=e.target.closest('[data-group-title]');if(!t)return;widgets()[Number(t.closest('[data-index]').dataset.index)].config.title=t.value;});
        list.addEventListener('dragstart',e=>{if(e.target.closest?.('input'))return;const row=e.target.closest?.('[data-index]');if(!row)return;dragFrom=Number(row.dataset.index);row.classList.add('is-dragging');e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain','w');}catch(_){}});
        list.addEventListener('dragover',e=>{if(dragFrom<0)return;e.preventDefault();$$('.is-drop-target',list).forEach(r=>r.classList.remove('is-drop-target'));e.target.closest('[data-index]')?.classList.add('is-drop-target');});
        list.addEventListener('drop',e=>{e.preventDefault();const row=e.target.closest('[data-index]');if(!row||dragFrom<0)return;const to=Number(row.dataset.index),ws=widgets();const [moved]=ws.splice(dragFrom,1);ws.splice(to,0,moved);dragFrom=-1;draw();});
        list.addEventListener('dragend',()=>{dragFrom=-1;$$('.is-dragging,.is-drop-target',list).forEach(r=>r.classList.remove('is-dragging','is-drop-target'));});
        $('[data-group-add]',dialog).addEventListener('click',()=>{widgets().unshift(dashboardGroupItem({config:{title:'Nouvel ensemble',depth:0}}));draw();setTimeout(()=>{const t=$('[data-group-title]',list);t?.focus();t?.select();},0);});
        const pagesBox=$('.dash-pages-editor',dialog);
        pagesBox.addEventListener('click',async e=>{
            if(e.target.closest('[data-page-add]')){const id=newPageId();pagesWork.push({id,name:`Page ${pagesWork.length+1}`,widgets:[]});editing=id;draw();setTimeout(()=>{const inp=pagesBox.querySelector(`[data-page-row="${id}"] [data-page-name]`);inp?.focus();inp?.select();},0);return;}
            const row=e.target.closest('[data-page-row]');if(!row)return;const id=row.dataset.pageRow;
            if(e.target.closest('[data-page-edit]')){editing=id;draw();return;}
            // R7 (H7) : la page part tout de suite, avec ses widgets ; « ↶ Annuler » la remet à sa place (fenêtre ouverte ou déjà enregistrée)
            if(e.target.closest('[data-page-del]')){const at=pagesWork.findIndex(x=>x.id===id),p=pagesWork[at];if(!p||pagesWork.length<2)return;const wasDefault=defaultWork===id;
                pagesWork=pagesWork.filter(x=>x.id!==id);if(editing===id)editing=pagesWork[0].id;if(wasDefault)defaultWork=pagesWork[0].id;draw();
                const undo=window.LCNDA_APP?.undoToast,msg=p.widgets.length?i18n('Page « {name} » supprimée, avec {widgets}.',{name:p.name||i18n('Page'),widgets:plural(p.widgets.length,'widget')}):i18n('Page « {name} » supprimée.',{name:p.name||i18n('Page')});
                const putBack=async()=>{if(dialog.isConnected){if(pagesWork.some(x=>x.id===id))return {already:true};pagesWork.splice(Math.min(at,pagesWork.length),0,p);if(wasDefault)defaultWork=id;editing=id;draw();return;}
                    const meta=dashboardPages();if(meta.pages.some(x=>x.id===id))return {already:true};const list=[...meta.pages];list.splice(Math.min(at,list.length),0,p);saveDashboardPages(list,wasDefault?id:meta.defaultPage);if(isDashModule()){await renderDashboard();renderSidebar();}};
                if(undo)undo(msg,{undo:putBack});else toast(msg);}
        });
        pagesBox.addEventListener('input',e=>{const inp=e.target.closest('[data-page-name]');if(inp)pagesWork.find(x=>x.id===inp.closest('[data-page-row]').dataset.pageRow).name=inp.value;});
        pagesBox.addEventListener('change',e=>{if(e.target.name==='dash-default')defaultWork=e.target.value;});
        const close=()=>{dialog.close();dialog.remove();};
        $$('[data-close]',dialog).forEach(b=>b.addEventListener('click',close));
        $('[data-save]',dialog).addEventListener('click',async()=>{
            if(ownTab)saveDashboardBlockSettings({widgets:page().widgets});
            else{
                const clean=pagesWork.map(p=>({...p,id:p.id,name:String(p.name||'').trim().slice(0,40)||'Page',widgets:p.widgets.map(w=>w.type==='__group'?dashboardGroupItem(w):dashboardNewWidget(w.type,w))})); // les réglages propres d'une page (icône, filtre du Suivi) restent
                if(suivi&&!clean.some(p=>p.id===state.suiviPage))state.suiviPage=defaultWork;
                saveDashboardPages(clean,defaultWork);
                if(!clean.some(p=>p.id===state.dashboardPage))state.dashboardPage=defaultWork;
            }
            close();toast(suivi?'Pages du suivi enregistrées.':'Tableau de bord enregistré.');if(isDashModule())await renderDashboard();
        });
        dialog.addEventListener('close',()=>dialog.remove());
        dialog.showModal();
    }

    /* ═════════ Audit des onglets — 🏠 Tableau de bord : ce qui s'ajoute (en-tête commun, 🖨, ⤓, 🔎 filtre de page, 🔄 période,
       📈 croissance, 🎯 objectifs, 🧭 prochaine action, ⋯ et clic droit, 📌 depuis une fiche, raccourcis, consultation) ═════════ */
    const UI=()=>window.LCNDA_UI||{};
    const kiosk=()=>document.body.classList.contains('is-kiosk');
    const ext=window.LCNDA_EXT=window.LCNDA_EXT||{};
    /** les calculs en plus (lib/tableau_de_bord_plus.php) */
    const dashApi=(op,q={})=>api('tresors',{dash:op,...q});
    const lsGet=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k)||'null');return v==null?d:v;}catch(_){return d;}};
    const lsSet=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(_){}};
    const PERIOD_KEY='genealogie-dash-period';
    const periodDays=()=>{const n=Number(lsGet(PERIOD_KEY,30));return [7,30,90,365].includes(n)?n:30;};
    const nf=n=>Number(n||0).toLocaleString(loc());
    /** 🔄 « Depuis 30 jours : +42 fiches, +18 sources » (Chiffres clés, Bilan de recherche) */
    function periodLineHtml(p){
        if(!p)return '';
        const parts=[[p.persons,'fiche','fiches'],[p.events,'événement','événements'],[p.sources,'source','sources'],[p.media,'média','médias']].filter(([n])=>Number(n)>0).map(([n,a,b])=>`+${plural(Number(n),a,b)}`);
        const opts=[[7,i18n('7 jours')],[30,i18n('30 jours')],[90,i18n('3 mois')],[365,i18n('un an')]].map(([v,l])=>`<option value="${v}" ${Number(p.days)===v?'selected':''}>${escapeHtml(l)}</option>`).join('');
        return `<p class="dash-period" data-dash-period-line>🔄 <span>${escapeHtml(i18n('Depuis'))}</span> <select data-dash-period aria-label="${escapeHtml(i18n('Période'))}">${opts}</select> : <b>${escapeHtml(parts.length?parts.join(', '):i18n('rien de nouveau'))}</b></p>`;
    }

    /* ── 🔎 filtre de la page ── */
    let currentFilter=null;const filterCache=new Map();
    async function loadPageFilter(f){
        const key=`${f.kind}:${f.value}:${state.writeCount||0}`;if(filterCache.has(key))return filterCache.get(key);
        const r=await dashApi('filter',{kind:f.kind,value:f.value});r.idSet=new Set((r.ids||[]).map(Number));filterCache.set(key,r);if(filterCache.size>6)filterCache.delete(filterCache.keys().next().value);return r;
    }
    const PERSON_KEYS=['person_id','partner1_id','partner2_id','child_id','father_id','mother_id','owner_id'];
    /** garde, dans chaque liste des données, ce qui touche une fiche de la page ; ce qui ne nomme personne reste */
    function keepItem(it,ids){
        if(!it||typeof it!=='object'||Array.isArray(it))return true;
        const keys=PERSON_KEYS.filter(k=>it[k]!=null&&it[k]!=='');
        if(it.id!=null&&('first_name' in it||'last_name' in it))keys.push('id');
        if(it.entity_type==='person'&&it.entity_id!=null)keys.push('entity_id');
        if(Array.isArray(it.people_ids))return !it.people_ids.length||it.people_ids.some(x=>ids.has(Number(x)));
        return !keys.length||keys.some(k=>ids.has(Number(it[k])));
    }
    function applyPageFilter(data,f){
        const ids=f.idSet||new Set(f.ids||[]),out={...data};
        Object.keys(out).forEach(k=>{if(Array.isArray(out[k]))out[k]=out[k].filter(it=>keepItem(it,ids));});
        if(out.random_person&&!keepItem(out.random_person,ids))out.random_person=null;
        out.stats={...(data.stats||{}),...(f.stats||{})};
        return out;
    }
    const filterKinds=()=>({branch:i18n('Branche'),person:i18n('De cujus (ses ancêtres et descendants)'),label:i18n('Étiquette'),folder:i18n('Dossier (enquête)'),criteria:i18n('Les personnes qui répondent à des critères')});
    const filterText=f=>f?.kind==='criteria'?i18n('Critères : {x}',{x:f.label||''}):f?.kind?`${filterKinds()[f.kind]?.replace(/ \(.*$/,'')||''} : ${f.label||f.value}`:'';
    ext.dashboardFilter=()=>currentFilter; // pour les widgets ajoutés par les autres fichiers : {kind, value, label, ids}
    function savePageFilter(filter){
        const meta=dashboardPages(),cur=currentDashboardPage();
        const pages=meta.pages.map(p=>p.id===cur.id?{...p,widgets:Array.isArray(p.widgets)?p.widgets:dashboardBlockSettings().widgets,filter:filter&&filter.kind?filter:undefined}:p);
        saveDashboardPages(pages,meta.defaultPage);
    }
    async function openFilterDialog(){
        const cur=currentDashboardPage().filter||{};let opts={branches:[],labels:[],folders:[]};
        try{opts=await dashApi('filter_options');}catch(error){toast(error.message,'error');}
        const dlg=document.createElement('dialog');dlg.className='modal dash-filter-dialog';
        const K=filterKinds();
        const pk=window.LCNDA_PICKER?.pickerField?window.LCNDA_PICKER.pickerField({name:'dash_filter_person',kind:'person',allowCreate:false,value:cur.kind==='person'&&cur.value?{id:Number(cur.value),title:cur.label||'',kind:'person'}:null}):`<input name="dash_filter_person" value="${escapeHtml(cur.kind==='person'?cur.value:'')}">`;
        dlg.innerHTML=`<form method="dialog" class="dash-filter-form"><div class="modal-head"><div><span class="eyebrow">${escapeHtml(i18n('TABLEAU DE BORD'))}</span><h2>${escapeHtml(i18n('🔎 Filtrer cette page'))}</h2><p>${escapeHtml(i18n('Tous les widgets de la page ne montrent que les fiches choisies (les chiffres clés aussi).'))}</p></div><button class="icon-button" type="button" data-close aria-label="${escapeHtml(i18n('Fermer'))}">×</button></div>
            <div class="dash-filter-body">
            <label class="checkbox-line"><input type="radio" name="kind" value="" ${cur.kind?'':'checked'}> ${escapeHtml(i18n('Toute la base'))}</label>
            <label class="checkbox-line"><input type="radio" name="kind" value="branch" ${cur.kind==='branch'?'checked':''}> ${escapeHtml(K.branch)}</label>
            <select name="branch" aria-label="${escapeHtml(K.branch)}"><option value=""></option>${(opts.branches||[]).map(b=>`<option value="${escapeHtml(b.name)}" ${cur.kind==='branch'&&cur.value===b.name?'selected':''}>${escapeHtml(b.name)} (${nf(b.n)})</option>`).join('')}</select>
            <label class="checkbox-line"><input type="radio" name="kind" value="person" ${cur.kind==='person'?'checked':''}> ${escapeHtml(K.person)}</label>
            <div class="dash-filter-pk" data-dash-filter-pk>${pk}</div>
            <label class="checkbox-line"><input type="radio" name="kind" value="label" ${cur.kind==='label'?'checked':''}> ${escapeHtml(K.label)}</label>
            <select name="label" aria-label="${escapeHtml(K.label)}"><option value=""></option>${(opts.labels||[]).map(l=>`<option value="${l.id}" ${cur.kind==='label'&&String(cur.value)===String(l.id)?'selected':''}>${escapeHtml(l.name)}</option>`).join('')}</select>
            <label class="checkbox-line"><input type="radio" name="kind" value="folder" ${cur.kind==='folder'?'checked':''}> ${escapeHtml(K.folder)}</label>
            <select name="folder" aria-label="${escapeHtml(K.folder)}"><option value=""></option>${(opts.folders||[]).map(l=>`<option value="${l.id}" ${cur.kind==='folder'&&String(cur.value)===String(l.id)?'selected':''}>${escapeHtml(l.title)}</option>`).join('')}</select>
            ${ext.criteria?`<label class="checkbox-line"><input type="radio" name="kind" value="criteria" ${cur.kind==='criteria'?'checked':''}> ${escapeHtml(K.criteria)}</label><div data-dash-filter-crit></div>`:''}
            </div><div class="modal-actions"><span class="spacer"></span><button class="button secondary" type="button" data-close>${escapeHtml(i18n('Annuler'))}</button><button class="button" type="submit" data-dash-filter-ok>${escapeHtml(i18n('Appliquer'))}</button></div></form>`;
        document.body.append(dlg);
        const form=dlg.querySelector('form');
        // choisir une valeur coche sa sorte
        ['branch','label','folder'].forEach(k=>form.elements[k].addEventListener('change',()=>{form.querySelector(`input[name=kind][value=${k}]`).checked=true;}));
        let pickedName=cur.kind==='person'?(cur.label||''):'';
        // « ＋ Ajouter un critère » (le composant commun) : choisir un critère coche « critères »
        const critHost=dlg.querySelector('[data-dash-filter-crit]');let critVal=null;try{critVal=cur.kind==='criteria'?JSON.parse(cur.value):null;}catch(_){critVal=null;}
        const critCtl=critHost?ext.criteria.mount(critHost,{value:critVal||{match:'all',rules:[]},onChange:()=>{form.querySelector('input[name=kind][value=criteria]').checked=true;}}):null;
        dlg.querySelector('[data-dash-filter-pk]').addEventListener('picker-change',ev=>{pickedName=ev.detail?.item?.title||'';form.querySelector('input[name=kind][value=person]').checked=true;});
        dlg.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>dlg.close()));
        dlg.addEventListener('close',()=>dlg.remove());
        form.addEventListener('submit',async e=>{
            e.preventDefault();const kind=form.querySelector('input[name=kind]:checked')?.value||'';let value='',label='';
            if(kind==='person'){value=form.elements.dash_filter_person?.value||'';label=pickedName;}
            else if(kind==='criteria'){const v=critCtl?.get();if(v&&v.rules.some(r=>ext.criteria.useful(r))){value=JSON.stringify(v);label=ext.criteria.text(v);}if(!value){UI().fail?.(critHost.querySelector('[data-crit-add]'),i18n('Ajoute au moins un critère.'));return;}}
            else if(kind){const sel=form.elements[kind];value=sel.value;label=sel.selectedOptions[0]?.textContent.replace(/\s*\(\d[\d\s ]*\)$/,'')||'';}
            if(kind&&!value){UI().fail?UI().fail(kind==='person'?form.elements.dash_filter_person:form.elements[kind],i18n('Choisis d’abord quoi montrer.')):toast(i18n('Choisis d’abord quoi montrer.'),'error');return;}
            const before=currentDashboardPage().filter||null,there=onThatPage();
            savePageFilter(kind?{kind,value:String(value),label}:null);dlg.close();
            const undo=window.LCNDA_APP?.undoToast,msg=kind?i18n('Page filtrée : {what}.',{what:filterText({kind,value,label})}):i18n('Filtre retiré : toute la base.');
            if(undo)undo(msg,{undo:async()=>{there(()=>savePageFilter(before));await renderDashboard();}});else toast(msg);
            await renderDashboard();
        });
        dlg.showModal();
    }

    /* ── en-tête commun (R1) : 🖨 Imprimer · ⤓ Exporter ▾ · ⋯ (🔎 filtre, ＋ widget, ↕ réordonner) ── */
    function dashHeaderHtml(ownTab,dashPage,pagesBar){
        const ro=kiosk(),f=!ownTab&&state.module==='dashboard'?dashPage.filter:null;
        const print=`<button type="button" class="button secondary" data-dash-print data-shortcut="Mod+P" title="${escapeHtml(i18n('Un bilan imprimable de la page (A4, ⤓ PDF)'))}">${escapeHtml(i18n('🖨 Imprimer'))}</button>`;
        const exp=`<button type="button" class="button secondary" data-dash-export data-shortcut="Mod+E" aria-haspopup="menu">${escapeHtml(i18n('⤓ Exporter ▾'))}</button>`;
        const more=ro?[]:[ownTab?'':`<button type="button" data-dash-filter>${escapeHtml(i18n('🔎 Filtrer cette page…'))}</button>`,`<button type="button" data-dash-add data-shortcut="Mod+Shift+N">${escapeHtml(i18n('＋ Ajouter un widget'))}</button>`,`<button type="button" data-dash-reorder>${escapeHtml(i18n('↕ Réordonner les widgets'))}</button>`,cadres()?`<button type="button" data-dash-cadreall>${escapeHtml(i18n('🖌 Cadre de tous les widgets…'))}</button>`:'',ownTab||state.module!=='dashboard'?'':`<button type="button" data-dash-start-open>${escapeHtml(i18n('📐 Court ou complet…'))}</button>`].filter(Boolean);
        const head=UI().pageHeader?UI().pageHeader(ownTab?{where:i18n('Mon onglet'),icon:ownTab.icon||'',title:ownTab.name||i18n('Mon onglet'),help:ownTab.intro?escapeHtml(ownTab.intro):'',actions:[ro?'':`<button type="button" class="button secondary small" data-edit-custom-tab="${escapeHtml(ownTab.id)}">✎ Modifier l’onglet</button>`,print,exp],more,cls:'dash-head'}
            :{where:i18n('Tableau de bord'),title:dashPage.name||i18n('Vue d’ensemble'),help:escapeHtml(i18n('Un point rapide sur la base, les dates qui approchent, les modifications récentes et le travail à suivre.')),actions:[print,exp],more,cls:'dash-head'})
            :`<header class="page-header"><div><h2>${escapeHtml(ownTab?ownTab.name:dashPage.name||'')}</h2></div><div class="page-actions">${print}${exp}</div></header>`;
        const fbar=f?.kind?`<div class="dash-filterbar" data-dash-filterbar>🔎 ${i18n('Cette page montre seulement : <b>{what}</b>',{what:escapeHtml(filterText(f))})}${ro?'':` <button type="button" class="link-button" data-dash-filter>${escapeHtml(i18n('Changer'))}</button> <button type="button" class="link-button" data-dash-filter-clear>${escapeHtml(i18n('✕ Tout montrer'))}</button>`}</div>`:'';
        return head+(pagesBar?`<div class="dash-pages-host">${pagesBar}</div>`:'')+fbar;
    }

    /* ── 📐 Court ou complet : le choix, en haut de la page. Montré tout seul sur une base neuve, puis par ⋯ ou la colonne (app.js, dashboardStart) ── */
    function startHtml(){
        const D=window.LCNDA_APP.dashboardStart;
        if(!D?.asking()||state.module!=='dashboard'||currentCustomTab()||kiosk()||window.LCNDA_GUEST||document.documentElement.classList.contains('base-readonly'))return '';
        const now=D.now(),row=(v,name,note)=>{const n=D.count(v);return n?`<label class="dash-start-o"><input type="radio" name="dash-start" value="${v}"${v===now?' checked':''}><span><b>${escapeHtml(name)}</b> · ${escapeHtml(plural(n,'bloc','blocs'))}<small>${escapeHtml(note)}</small></span></label>`:'';};
        return `<section class="dash-start" data-dash-start aria-labelledby="dash-start-t"><h3 id="dash-start-t">${escapeHtml(i18n('📐 Ton tableau de bord : court ou complet ?'))}</h3>
            <p>${escapeHtml(i18n('Clique, la page change tout de suite. Tu peux changer d’avis quand tu veux avec le menu ⋯, « 📐 Court ou complet… ».'))}</p>
            <div class="dash-start-opts" role="radiogroup" aria-labelledby="dash-start-t">${row('court',i18n('Tableau court'),i18n('✓ l’essentiel d’un coup d’œil · ✗ les autres blocs sont à ajouter toi-même'))}${row('tout',i18n('Tableau complet'),i18n('✓ tu découvres tout ce que l’app sait montrer · ✗ une page très longue'))}${row('mien',i18n('Mon tableau de bord'),i18n('✓ tes blocs, comme tu les as rangés · ✗ les nouveaux blocs n’y viennent pas tout seuls'))}</div>
            <button type="button" class="button small" data-dash-start-ok>${escapeHtml(i18n('C’est bon'))}</button></section>`;
    }
    const startFocus=()=>{const box=$('#workspace [data-dash-start]');if(!box)return;box.scrollIntoView({block:'nearest'});box.querySelector('input:checked')?.focus({preventScroll:true});};
    async function askStart(){window.LCNDA_APP.dashboardStart.ask(true);await renderDashboard();startFocus();}
    document.addEventListener('change',async event=>{const r=event.target;if(r?.name!=='dash-start'||!r.closest('[data-dash-start]'))return;if(window.LCNDA_APP.dashboardStart.apply(r.value)){await renderDashboard();startFocus();}});
    document.addEventListener('click',event=>{
        if(event.target.closest?.('[data-dash-start-open]'))askStart();
        else if(event.target.closest?.('[data-dash-start-ok]')){window.LCNDA_APP.dashboardStart.ask(false);$('#workspace [data-dash-start]')?.remove();}
    });

    /* ── 🖨 Imprimer / PDF (L1 UI.openPrintDialog) et ⤓ Exporter ── */
    function dashSheetHtml(){
        const grid=$('#workspace .dashboard-grid');if(!grid)return '';
        const c=grid.cloneNode(true);c.querySelectorAll('.dashboard-widget-tools, .dashboard-widget-back, .cjl-also, button, select, input, .card-head .button, [data-rcl-host] .rcl-scope').forEach(x=>x.remove());
        return c.innerHTML;
    }
    function dashTitle(){const ownTab=currentCustomTab();return ownTab?(ownTab.name||i18n('Mon onglet')):`${i18n('Tableau de bord')} — ${currentDashboardPage().name||i18n('Vue d’ensemble')}`;}
    function dashPrintDoc(){
        const css=[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>`<link rel="stylesheet" href="${escapeHtml(l.href)}">`).join('');
        const f=currentFilter?`<p class="dash-print-filter">🔎 ${escapeHtml(filterText(currentFilter))}</p>`:'';
        const when=new Date().toLocaleDateString(loc(),{day:'numeric',month:'long',year:'numeric'});
        return `<!doctype html><html lang="${escapeHtml(window.LCNDA_I18N?.lang||'fr')}"><head><meta charset="utf-8"><title>${escapeHtml(dashTitle())}</title><base href="${escapeHtml(location.href.replace(/[#?].*$/,'').replace(/[^/]*$/,''))}">${css}<style>body{background:#fff;padding:0;margin:0}.dash-print{padding:10mm}.dash-print h1{font-size:20pt;margin:0 0 2mm}.dash-print .dash-print-when{color:#555;margin:0 0 6mm}.dash-print .dashboard-grid{display:grid;grid-template-columns:repeat(12,1fr);gap:4mm}.dash-print .card{break-inside:avoid;page-break-inside:avoid;box-shadow:none}.dash-print .span-12{grid-column:span 12}.dash-print .span-9{grid-column:span 9}.dash-print .span-8{grid-column:span 8}.dash-print .span-6{grid-column:span 6}.dash-print .span-4{grid-column:span 4}.dash-print .span-3{grid-column:span 3}</style></head><body><main class="dash-print"><h1>${escapeHtml(dashTitle())}</h1><p class="dash-print-when">${escapeHtml(i18n('Bilan du {date}',{date:when}))}</p>${f}<div class="card-grid dashboard-grid">${dashSheetHtml()}</div></main></body></html>`;
    }
    function dashPrint(){
        if(UI().openPrintDialog)return UI().openPrintDialog({title:dashTitle(),icon:'🖨',key:'dashboard',html:dashPrintDoc(),photos:false});
        toast(i18n('L’impression n’est pas encore prête : réessaie dans un instant.'),'error');
    }
    function dashDownload(name,text,type){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);}
    const fileBase=()=>dashTitle().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'tableau-de-bord';
    /** les chiffres de la page en tableau (CSV) : une ligne par nombre affiché */
    function dashCsv(){
        const rows=dashRows();
        const safe=window.LCNDA_APP.csvSafe||(x=>String(x??''));// pas de formule glissée dans un tableur
        return '﻿'+rows.map(r=>r.map(x=>`"${safe(x).replace(/"/g,'""')}"`).join(';')).join('\r\n');
    }
    function dashRows(){
        const rows=[[i18n('Widget'),i18n('Libellé'),i18n('Valeur')]];
        $$('#workspace .dashboard-widget').forEach(c=>{const t=c.querySelector('.card-head h3, h3')?.textContent.trim()||'';
            c.querySelectorAll('.dashboard-metrics > div, .dashboard-mini-metrics > button, .dashboard-coverage > div').forEach(m=>{const v=m.querySelector('strong')?.textContent.trim()||'',l=(m.querySelector('span')?.textContent||'').trim();if(v||l)rows.push([t,l,v]);});
            c.querySelectorAll('.dashboard-row').forEach(r=>{const l=r.querySelector('strong')?.textContent.trim()||'',v=r.querySelector('small')?.textContent.trim()||'';if(l)rows.push([t,l,v]);});});
        return rows;
    }
    function dashExportMenu(anchor){
        // ⤓ la fenêtre d'export commune : les chiffres (CSV, tableur, Excel), le bilan en PDF ou en page web
        if(UI().exportRows)return UI().exportRows({quote: 'always', title:i18n('Tableau de bord'),name:fileBase(),rows:dashRows,extra:[
            {id:'pdf',hint:i18n('PDF (bilan imprimable)'),run:async()=>dashPrint()},
            {id:'html',label:'🌐 HTML',hint:i18n('Page web (.html)'),run:async()=>{dashDownload(fileBase()+'.html',dashPrintDoc(),'text/html;charset=utf-8');}}]});
        const items=[{icon:'📄',label:i18n('PDF (bilan imprimable)'),help:i18n('Dans la fenêtre, « ⤓ PDF »'),run:dashPrint},
            {icon:'🌐',label:i18n('Page web (.html)'),help:i18n('À ouvrir ou envoyer tel quel'),run:()=>{dashDownload(fileBase()+'.html',dashPrintDoc(),'text/html;charset=utf-8');toast(i18n('Page enregistrée.'));}},
            {icon:'📊',label:i18n('Tableau des chiffres (.csv)'),help:i18n('Pour un tableur'),run:()=>{dashDownload(fileBase()+'.csv',dashCsv(),'text/csv;charset=utf-8');toast(i18n('Tableau enregistré.'));}}];
        if(UI().menuAt)UI().menuAt(anchor,items,{title:i18n('⤓ Exporter')});else items[0].run();
    }
    ext.tabShortcuts=ext.tabShortcuts||{};
    const addWidgetColumn=()=>{if(kiosk())return;document.getElementById('app')?.classList.remove('sidebar-collapsed');const first=document.querySelector('[data-add-dashboard-widget]');if(first){first.scrollIntoView({behavior:'smooth',block:'center'});first.focus({preventScroll:true});toast(i18n('Choisis un widget dans la colonne de gauche (+).'));}};
    const addWidget=()=>openDashPicker(); // ＋ Ajouter un widget (⋯, Mod+Maj+N) : la fenêtre « Choisir un widget »
    ext.tabShortcuts.dashboard={new:addWidget,print:dashPrint,export:()=>{const b=$('#workspace [data-dash-export]');if(b)dashExportMenu(b);}};

    /* ── 📏 Hauteur d'un widget (maquette widgets-partout, section 5) : widget.height = '' (automatique, comme avant) | 'small' | 'medium'
     *    | 'large' | 'custom' (widget.heightPx, 60 à 600 px) ; widget.heightRow : toute la rangée à la même hauteur ; widget.heightOver :
     *    'scroll' (le contenu défile dans le widget) ou 'more' (« … Voir tout » en bas). Aussi pour l'Atelier (ext.widgetHeight). ── */
    const WH_PX={small:180,medium:320,large:480};
    const WH_CHOICES=()=>[['',i18n('Automatique'),i18n('✓ suit le contenu, comme avant · ✗ les rangées ne s’alignent pas')],['small',i18n('Petite'),i18n('✓ une ligne ou deux, prend peu de place · ✗ le reste défile')],['medium',i18n('Moyenne'),i18n('✓ des rangées bien alignées · ✗ une longue liste défile dans le widget')],['large',i18n('Grande'),i18n('✓ pour une carte ou un graphique · ✗ prend de la place')]];
    const whClamp=v=>Math.max(60,Math.min(600,Math.round(Number(v)||320)));
    function widgetHeightPx(w){if(!w)return 0;if(w.height==='custom')return whClamp(w.heightPx);return WH_PX[w.height]||0;}
    /** les champs de hauteur propres (pour enregistrer) */
    const widgetHeightClean=w=>window.LCNDA_APP.dashboardWidgetHeightFields?.(w)||{};
    function widgetHeightApply(el,w){
        if(!el)return;const px=widgetHeightPx(w);
        el.classList.toggle('wh-fixed',!!px);el.classList.toggle('wh-row',!!w?.heightRow);el.classList.toggle('wh-over-more',!!px&&w?.heightOver==='more');
        if(px)el.style.setProperty('--wh',`${px}px`);else el.style.removeProperty('--wh');
    }
    function widgetHeightEditorHtml(w){
        const cur=w?.height==='custom'?'custom':(w?.height in WH_PX?w.height:''),px=w?.height==='custom'?whClamp(w.heightPx):(WH_PX[w?.height]||320);
        const ch=WH_CHOICES(),pc=(ch.find(c=>c[0]===cur)||[,'',i18n('✓ exactement la taille voulue · ✗ plus long à régler')])[2];
        const id=`wh-${String(w?.id||Math.random()).replace(/[^a-z0-9_-]/gi,'')}`;
        return `<div class="wh-editor" data-wh-editor><span class="wh-lab" id="${id}-lab">${escapeHtml(i18n('Hauteur'))}</span><div class="block-widths dashboard-widget-widths" role="group" aria-labelledby="${id}-lab">${ch.map(([v,l,p])=>`<button type="button" data-block-height="${v}" aria-pressed="${cur===v?'true':'false'}" title="${escapeHtml(p)}">${escapeHtml(l)}</button>`).join('')}</div>
            <p class="wh-pc muted" data-wh-pc>${escapeHtml(pc)}</p>
            <details class="wh-adv"${cur==='custom'||w?.heightRow||w?.heightOver==='more'?' open':''}><summary>${escapeHtml(i18n('⚙️ Réglages avancés ▸'))}</summary>
            <label class="checkbox-line"><input type="checkbox" data-wh-custom ${cur==='custom'?'checked':''}> ${escapeHtml(i18n('Sur mesure'))} <small class="muted">${escapeHtml(i18n('✓ exactement la taille voulue · ✗ plus long à régler'))}</small></label>
            <span class="wh-range"><input type="range" min="60" max="600" step="10" value="${px}" data-wh-px aria-label="${escapeHtml(i18n('Hauteur sur mesure, en pixels'))}" ${cur==='custom'?'':'disabled'}><output data-wh-px-out>${px} px</output></span>
            <label class="checkbox-line"><input type="checkbox" data-wh-row ${w?.heightRow?'checked':''}> ${escapeHtml(i18n('Même hauteur pour toute la rangée'))} <small class="muted">${escapeHtml(i18n('✓ les widgets côte à côte s’alignent · ✗ un petit widget peut garder du blanc'))}</small></label>
            <fieldset class="wh-over"><legend>${escapeHtml(i18n('Quand le contenu dépasse'))}</legend>
            <label class="checkbox-line"><input type="radio" name="${id}-over" value="scroll" data-wh-over ${w?.heightOver==='more'?'':'checked'}> ${escapeHtml(i18n('il défile dans le widget'))} <small class="muted">${escapeHtml(i18n('✓ tout reste lisible sur place · ✗ une barre de défilement de plus'))}</small></label>
            <label class="checkbox-line"><input type="radio" name="${id}-over" value="more" data-wh-over ${w?.heightOver==='more'?'checked':''}> ${escapeHtml(i18n('« … Voir tout » en bas'))} <small class="muted">${escapeHtml(i18n('✓ pas de défilement · ✗ un clic pour voir la suite'))}</small></label></fieldset></details></div>`;
    }
    function widgetHeightBind(box){
        if(!box||box.dataset.whBound)return;box.dataset.whBound='1';
        const custom=box.querySelector('[data-wh-custom]'),range=box.querySelector('[data-wh-px]'),out=box.querySelector('[data-wh-px-out]'),pcEl=box.querySelector('[data-wh-pc]');
        const pcs=Object.fromEntries(WH_CHOICES().map(c=>[c[0],c[2]]));
        box.querySelectorAll('[data-block-height]').forEach(b=>b.addEventListener('click',()=>{box.querySelectorAll('[data-block-height]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));if(custom)custom.checked=false;if(range){range.disabled=true;if(WH_PX[b.dataset.blockHeight]){range.value=WH_PX[b.dataset.blockHeight];out.textContent=`${range.value} px`;}}if(pcEl)pcEl.textContent=pcs[b.dataset.blockHeight]||'';}));
        custom?.addEventListener('change',()=>{range.disabled=!custom.checked;if(custom.checked)box.querySelectorAll('[data-block-height]').forEach(x=>x.setAttribute('aria-pressed','false'));else box.querySelector('[data-block-height=""]')?.setAttribute('aria-pressed','true');});
        range?.addEventListener('input',()=>{out.textContent=`${range.value} px`;});
    }
    function widgetHeightRead(box){
        box=box?.matches?.('[data-wh-editor]')?box:box?.querySelector?.('[data-wh-editor]');if(!box)return {};
        const custom=box.querySelector('[data-wh-custom]')?.checked,h=custom?'custom':(box.querySelector('[data-block-height][aria-pressed="true"]')?.dataset.blockHeight||'');
        return {height:h,heightPx:h==='custom'?whClamp(box.querySelector('[data-wh-px]')?.value):undefined,heightRow:!!box.querySelector('[data-wh-row]')?.checked||undefined,heightOver:box.querySelector('[data-wh-over]:checked')?.value==='more'?'more':undefined};
    }
    /** après le dessin : les voisins d'un widget « même hauteur pour toute la rangée », et « … Voir tout » quand le contenu dépasse */
    function widgetHeightAfterRender(root){
        if(!root)return;
        root.querySelectorAll('.wh-row-mate').forEach(el=>el.classList.remove('wh-row-mate'));
        root.querySelectorAll('.wh-row').forEach(el=>{const grid=el.parentElement;if(!grid)return;const top=el.offsetTop;[...grid.children].forEach(c=>{if(c!==el&&c.offsetTop===top&&c.matches('.card, .h-atw'))c.classList.add('wh-row-mate');});});
        root.querySelectorAll('.wh-over-more').forEach(el=>{let b=el.querySelector(':scope > [data-wh-more]');const body=el.querySelector(':scope > .card-body, :scope > .h-atw-body')||el;const over=body.scrollHeight>body.clientHeight+4||el.classList.contains('wh-open');
            if(over&&!b){el.insertAdjacentHTML('beforeend',`<button type="button" class="link-button wh-more" data-wh-more aria-expanded="false">${escapeHtml(i18n('… Voir tout'))}</button>`);}else if(!over&&b)b.remove();});
    }
    document.addEventListener('click',e=>{const b=e.target.closest?.('[data-wh-more]');if(!b)return;const el=b.parentElement,open=!el.classList.contains('wh-open');el.classList.toggle('wh-open',open);b.setAttribute('aria-expanded',String(open));b.textContent=open?i18n('▴ Réduire'):i18n('… Voir tout');});
    let whResize=0;window.addEventListener('resize',()=>{clearTimeout(whResize);whResize=setTimeout(()=>{if(isDashModule())widgetHeightAfterRender(document.getElementById('workspace'));},250);});
    ext.widgetHeight={PX:WH_PX,px:widgetHeightPx,clean:widgetHeightClean,apply:widgetHeightApply,editorHtml:widgetHeightEditorHtml,bind:widgetHeightBind,read:widgetHeightRead,afterRender:widgetHeightAfterRender};

    /* ── 🧩 Un widget seul, hors de la grille (Atelier, aperçu de « Choisir un widget ») : un widget ajouté par un autre fichier (load/render),
     *    un widget de base de l'app (il lit api('dashboard') pour lui seul, gardé 1 min), ou un widget à soi qui en habille un ── */
    const oneCache=new Map();
    async function renderOneWidget(src,{index='·',span='span-12'}={}){
        const defs=ext.customWidgetDefs?.()||{},d=defs[src?.type];
        let widget={id:String(src.id||`one-${src.type}`),type:src.type,width:'12',limit:Number(src.limit)||defaultDashboardBlockLimits[dashboardBaseType(src.type)]||0,config:{...(src.config||{})}};
        const dress=d&&d.kind==='app'&&d.base?d:null;if(dress)widget={...widget,type:d.base};
        const e=ext.dashboard?.[widget.type];let html='';
        if(e){let data=null;try{data=e.load?await e.load([widget]):null;}catch(_){data=null;}html=e.render(index,widget,span,data)||'';}
        else if(defaultDashboardBlocks.some(b=>b[0]===widget.type)){
            const t=widget.type,params=dashParamsFor([widget]),key=JSON.stringify(params)+'|'+(state.writeCount||0);
            let hit=oneCache.get(key);if(!hit||Date.now()-hit.t>60000){hit={t:Date.now(),v:await api('dashboard',{seed:state.dashboardRandomSeed||Date.now(),...params})};oneCache.set(key,hit);if(oneCache.size>6)oneCache.delete(oneCache.keys().next().value);}
            const data=hit.v,sosaIds=t==='person_quiz'?Object.keys(sosaMap()).filter(id=>Number(id)>0&&Number(sosaNumberFor(id))>0).join(','):'';
            const [saintData,progressData,periodData,quiz]=await Promise.all([t==='saint_day'?api('saint_of_day').catch(()=>null):null,t==='research_progress'?api('research_progress').catch(()=>null):null,['stats','research_progress','quick_stat'].includes(t)?dashApi('period',{days:periodDays()}).catch(()=>null):null,t==='person_quiz'?quizFor(widget,sosaIds):null]);
            const personBlockDetails={};await Promise.all(personIdsFor([widget],data).map(async id=>{try{personBlockDetails[id]=await api('person',{id});}catch(_){personBlockDetails[id]=null;}}));
            html=baseRenderers({data,periodData,saintData,progressData,quizData:{[widget.id]:quiz},personBlockDetails,next:()=>index})[t]?.(widget)||'';
        }
        if(dress&&html&&ext.dressWidget)html=ext.dressWidget(dress,html);
        if(html){const box=document.createElement('div');box.innerHTML=html.trim();const c=box.querySelector('.card');if(c){c.classList.add('dashboard-widget');html=box.innerHTML;}} // les couleurs des widgets (sombre compris)
        return html;
    }
    ext.renderOneWidget=renderOneWidget;
    // les liens des widgets de base dessinés seuls (Atelier) : ouvrir une fiche, une liste, un outil
    document.addEventListener('click',e=>{
        const host=e.target.closest?.('[data-one-widget]');if(!host)return;
        const b=e.target.closest('[data-open-dashboard-person],[data-dashboard-list],[data-dashboard-maintenance],[data-dashboard-module],[data-open-dashboard-map]');if(!b||!host.contains(b))return;
        if(b.dataset.openDashboardPerson){state.currentPersonId=Number(b.dataset.openDashboardPerson);setModule('personnes');}
        else if(b.dataset.dashboardList){state.listType=b.dataset.dashboardList;setModule('listes');}
        else if(b.dataset.dashboardMaintenance){state.maintenanceTab=b.dataset.dashboardMaintenance;setModule('maintenance');}
        else if(b.dataset.dashboardModule)setModule(b.dataset.dashboardModule);
        else if(b.hasAttribute('data-open-dashboard-map'))setModule('carte');
    });

    /* ── ＋ « Choisir un widget » (heritage-widget-picker.js) pour la page ouverte : tableau de bord, une page de Mes onglets, le Suivi ── */
    function openDashPicker(){
        if(kiosk()||window.LCNDA_GUEST||document.documentElement.classList.contains('base-readonly'))return; // invités, consultation : lecture seule
        const P=ext.widgetPicker;if(!P){addWidgetColumn();return;}
        const tab=currentCustomTab(),suivi=state.module==='suivi',page=currentDashboardPage();
        const where=tab?'tab':'dashboard';
        const title=tab?i18n('l’onglet « {name} »',{name:tab.name||i18n('Mon onglet')}):suivi?i18n('le Suivi des animaux · {page}',{page:page?.name||''}):i18n('le tableau de bord · {page}',{page:page?.name||i18n('Vue d’ensemble')});
        const recommended=suivi?orderedDashboardWidgetTypes(false).map(([t])=>t).filter(isSuiviWidget):tab?['app_screen','tab_note','tab_web','tab_fiche']:[];
        P.open({where,title,recommended,onPick:async type=>{
            const settings=dashboardBlockSettings(),there=onThatPage();const nw=dashboardNewWidget(type);settings.widgets.push(nw);saveDashboardBlockSettings(settings);
            const undo=window.LCNDA_APP?.undoToast;
            if(undo)undo(i18n('Widget « {name} » ajouté.',{name:dashboardWidgetLabel(type)}),{undo:async()=>{there(()=>{const now=dashboardBlockSettings();now.widgets=now.widgets.filter(w=>w.id!==nw.id);saveDashboardBlockSettings(now);});await renderDashboard();}});else toast(i18n('Widget ajouté.'));
            await renderDashboard();
            setTimeout(()=>{const el=document.querySelector(`[data-dashboard-widget="${CSS.escape(nw.id)}"]`);el?.scrollIntoView({behavior:'smooth',block:'center'});},60);
        }});
    }
    /** « ] » et « [ » : page suivante, page précédente (quand on n'écrit pas) */
    document.addEventListener('keydown',e=>{
        if(state.module!=='dashboard'||currentCustomTab()||e.metaKey||e.ctrlKey||e.altKey||!(e.key===']'||e.key==='['))return;
        const t=e.target;if(t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))||document.querySelector('dialog[open]'))return;
        const {pages}=dashboardPages();if(pages.length<2)return;e.preventDefault();
        const i=pages.findIndex(p=>p.id===currentDashboardPage().id),n=pages[(i+(e.key===']'?1:-1)+pages.length)%pages.length];
        state.dashboardPage=n.id;renderDashboard(++state.workspaceToken,{reuse:'page'});renderSidebar();
    });

    /* ── 🖌 Cadres (heritage-cadres.js) : un widget ou un ensemble (config.cadre), tous les widgets de la page (cadres[page] dans la même clé
     *    que la disposition) ; gardés tout de suite, « ↶ Annuler » quand on ferme le panneau ── */
    function cadres(){return window.LCNDA_EXT?.cadres||null;}
    const dashKey=()=>state.module==='suivi'?'genealogie-suivi-blocks':'genealogie-dashboard-blocks';
    const pageCadreId=()=>{const t=currentCustomTab();return t?`tab:${t.id}`:(currentDashboardPage()?.id||'pg_main');};
    const dashStore=()=>{try{const v=JSON.parse(localStorage.getItem(dashKey())||'{}');return v&&typeof v==='object'&&!Array.isArray(v)?v:{};}catch(_){return {};}};
    function pageCadre(){const c=dashStore().cadres;return c&&typeof c==='object'?(c[pageCadreId()]||{}):{};}
    function savePageCadre(st){const v=dashStore(),all={...(v.cadres&&typeof v.cadres==='object'?v.cadres:{})},C=cadres();if(C.isEmpty(st))delete all[pageCadreId()];else all[pageCadreId()]=C.clean(st);try{localStorage.setItem(dashKey(),JSON.stringify({...v,cadres:all}));}catch(_){}}
    const cadreKeys=()=>[dashKey(),'genealogie-custom-tabs'];
    const lsRaw=keys=>keys.map(k=>{try{return localStorage.getItem(k);}catch(_){return null;}});
    const lsPut=(keys,v,from)=>{const now=lsRaw(keys);keys.forEach((k,i)=>{const x=UI().undoOnlyRaw(now[i],from[i],v[i]);try{if(x==null)localStorage.removeItem(k);else localStorage.setItem(k,x);}catch(_){}});}; // seulement ce que ce geste a changé
    function cadreToast(msg,before){const keys=cadreKeys(),later=lsRaw(keys);window.LCNDA_APP.undoToast?.(msg,{undo:async()=>{lsPut(keys,before,later);await renderDashboard(undefined,{reuse:true});},redo:async()=>{lsPut(keys,later,before);await renderDashboard(undefined,{reuse:true});}});}
    function cadreWidget(id,anchor){
        const C=cadres();if(!C||kiosk())return;
        const s0=dashboardBlockSettings(),w=s0.widgets.find(x=>x.id===id);if(!w)return;
        let before=null;const first=()=>{if(!before){window.LCNDA_APP.keepDashboardStart?.(cadreKeys());before=lsRaw(cadreKeys());}}; // juste avant le premier changement
        const group=w.type==='__group',name=group?(w.config?.title||i18n('Ensemble')):dashboardWidgetLabel(w.type);
        const el=()=>$(group?`#workspace [data-dash-group="${CSS.escape(id)}"]`:`#workspace [data-dashboard-widget="${CSS.escape(id)}"]`);
        const put=st=>{first();const s=dashboardBlockSettings(),x=s.widgets.find(y=>y.id===id);if(!x)return;const cfg={...(x.config||{})};if(C.isEmpty(st))delete cfg.cadre;else cfg.cadre=C.clean(st);x.config=cfg;saveDashboardBlockSettings(s);};
        C.editor(anchor,w.config?.cadre||{},put,{title:name,base:group?null:pageCadre(),preview:el,
            all:group?null:st=>{first();const s=dashboardBlockSettings();s.widgets.forEach(x=>{if(x.type!=='__group'&&x.config?.cadre){const cfg={...x.config};delete cfg.cadre;x.config=cfg;}});saveDashboardBlockSettings(s);savePageCadre(st);renderDashboard(undefined,{reuse:true});cadreToast(i18n('Tous les widgets de la page ont ce cadre'),before);},
            onClose:(st,changed)=>{if(!changed)return;renderDashboard(undefined,{reuse:true});cadreToast(i18n('Cadre de « {nm} » changé',{nm:name}),before);}});
    }
    function cadrePageEdit(anchor){
        const C=cadres();if(!C||kiosk())return;
        let before=null;const first=()=>{if(!before){window.LCNDA_APP.keepDashboardStart?.(cadreKeys());before=lsRaw(cadreKeys());}},own=new Set(dashboardBlockSettings().widgets.filter(x=>!C.isEmpty(x.config?.cadre)).map(x=>x.id));
        C.editor(anchor,pageCadre(),st=>{first();savePageCadre(st);},{title:i18n('tous les widgets de la page'),preview:()=>$$('#workspace .dashboard-widget').filter(el=>!own.has(el.dataset.dashboardWidget)),
            onClose:(st,changed)=>{if(!changed)return;renderDashboard(undefined,{reuse:true});cadreToast(i18n('Cadre de tous les widgets changé'),before);}});
    }

    /* ── ⋯ d'un widget et clic droit (R11) : ✎ Régler · ⧉ Dupliquer · 📄 Copier vers une autre page · ⤓ Exporter · — · 🗑 Supprimer ── */
    function widgetMenu(id,anchor,ev=null){
        if(kiosk())return;
        const s0=dashboardBlockSettings(),w=s0.widgets.find(x=>x.id===id);if(!w)return;
        const cardEl=$(`#workspace [data-dashboard-widget="${CSS.escape(id)}"]`);
        const {pages}=dashboardPages(),cur=currentDashboardPage(),others=currentCustomTab()?[]:pages.filter(p=>p.id!==cur.id);
        const key=currentCustomTab()?'genealogie-custom-tabs':dashKey(); // 🐾 le Suivi a sa propre case
        const items=[
            {icon:'✎',label:i18n('Régler'),run:()=>cardEl?.querySelector('[data-edit-dashboard-widget]')?.click()},
            {icon:'⧉',label:i18n('Dupliquer'),run:()=>{window.LCNDA_APP.undoLocalChange(i18n('Widget dupliqué.'),[key],()=>{const s=dashboardBlockSettings(),i=s.widgets.findIndex(x=>x.id===id);s.widgets.splice(i+1,0,dashboardNewWidget(w.type,{...JSON.parse(JSON.stringify(w)),id:undefined}));saveDashboardBlockSettings(s);},()=>renderDashboard());renderDashboard();}},
            ...(others.length?[{icon:'📄',label:i18n('Copier vers une autre page…'),run:()=>UI().menuAt?.(anchor||{x:ev?.clientX||100,y:ev?.clientY||100},others.map(p=>({icon:'📄',label:p.name||i18n('Page'),run:()=>{window.LCNDA_APP.undoLocalChange(i18n('Widget copié vers « {name} ».',{name:p.name||i18n('Page')}),[key],()=>{const meta=dashboardPages();saveDashboardPages(meta.pages.map(x=>x.id===p.id?{...x,widgets:[...(Array.isArray(x.widgets)?x.widgets:[]),dashboardNewWidget(w.type,{...JSON.parse(JSON.stringify(w)),id:undefined})]}:x),meta.defaultPage);});}})),{title:i18n('Copier vers…')})}]:[]),
            ...(window.LCNDA_EXT?.widgetMenuExtra||[]).flatMap(f=>{try{return f(w,cardEl)||[];}catch(_){return[];}}), // ⊞ Comparer d'un widget carte (heritage-cartes-comparer.js) : la planche s'ouvre en grand
            {icon:'⤓',label:i18n('Exporter ce widget (PDF)'),run:()=>{if(!cardEl||!UI().openPrintDialog)return;const c=cardEl.cloneNode(true);c.querySelectorAll('.dashboard-widget-tools, button, select, input').forEach(x=>x.remove());const css=[...document.querySelectorAll('link[rel=stylesheet]')].map(l=>`<link rel="stylesheet" href="${escapeHtml(l.href)}">`).join('');UI().openPrintDialog({title:dashboardWidgetLabel(w.type),html:`<!doctype html><html><head><meta charset="utf-8">${css}<style>body{background:#fff;padding:10mm}</style></head><body>${c.outerHTML}</body></html>`,photos:false});}},
            ...(cadres()?[{icon:'🖌',label:i18n('Cadre…'),run:()=>cadreWidget(id,cardEl?.querySelector('[data-dash-more]')||anchor||cardEl)},{icon:'🖌',label:i18n('Cadre de tous les widgets de la page…'),run:()=>cadrePageEdit(cardEl?.querySelector('[data-dash-more]')||anchor||cardEl)}]:[]),
            '-',
            {icon:'🗑',label:i18n('Supprimer'),danger:true,run:()=>cardEl?.querySelector('[data-delete-dashboard-widget]')?.click()},
        ];
        const title=dashboardWidgetLabel(w.type);
        return ev?UI().contextMenu?.(ev,items,{title}):UI().menuAt?.(anchor,items,{title});
    }

    /** après chaque dessin : boutons de l'en-tête, filtre, période, ⋯, clic droit, widgets en plus */
    function bindDashExtras(ws,{ownTab=null,suivi=false}={}){
        if(!ws)return;
        ws.querySelector('[data-dash-print]')?.addEventListener('click',dashPrint);
        ws.querySelector('[data-dash-export]')?.addEventListener('click',e=>dashExportMenu(e.currentTarget));
        ws.querySelectorAll('[data-dash-filter]').forEach(b=>b.addEventListener('click',openFilterDialog));
        ws.querySelector('[data-dash-filter-clear]')?.addEventListener('click',async()=>{const before=currentDashboardPage().filter||null,there=onThatPage();savePageFilter(null);window.LCNDA_APP?.undoToast?.(i18n('Filtre retiré : toute la base.'),{undo:async()=>{there(()=>savePageFilter(before));await renderDashboard();}});await renderDashboard();});
        ws.querySelector('[data-dash-add]')?.addEventListener('click',addWidget);
        ws.querySelector('[data-dash-reorder]')?.addEventListener('click',()=>openDashboardReorderDialog());
        ws.querySelector('[data-dash-cadreall]')?.addEventListener('click',e=>{const dt=e.currentTarget.closest('details');dt?.removeAttribute('open');cadrePageEdit(dt?.querySelector('summary')||e.currentTarget);});
        if(!kiosk())ws.querySelectorAll('[data-dash-group-cadre]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();cadreWidget(b.dataset.dashGroupCadre,b);}));
        ws.querySelectorAll('[data-dash-period]').forEach(sel=>sel.addEventListener('change',async()=>{lsSet(PERIOD_KEY,Number(sel.value));await renderDashboard(undefined,{reuse:true});}));
        if(!suivi&&!kiosk()){
            ws.querySelectorAll('[data-dash-more]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();widgetMenu(b.dataset.dashMore,b);}));
            ws.querySelectorAll('.dashboard-widget').forEach(c=>c.addEventListener('contextmenu',e=>{if(e.shiftKey||e.target.closest('input, textarea, select, a, .dashboard-widget-back'))return;e.stopPropagation();widgetMenu(c.dataset.dashboardWidget,null,e);})); // K14
        }
        bindPlusWidgets(ws);
    }

    /* ── 📈 Croissance de la base · 🎯 Mes objectifs · 🧭 Prochaine action (widgets en plus, rangés dans le catalogue) ── */
    [['db_growth','📈 Croissance de la base','12','La courbe mois par mois des fiches, événements, sources et médias ajoutés, d’après le journal des modifications.'],
     ['long_goals','🎯 Mes objectifs','6','Des objectifs au long cours (« 8 générations complètes d’ici décembre », « 100 actes transcrits ») avec une barre de progression calculée sur la base et une date butoir.'],
     ['next_action','🧭 Prochaine action','6','Une seule chose concrète à faire, remplie dans le widget : la date de mariage d’un couple, la naissance d’un ancêtre… puis ✓.']]
        .forEach(([type,label,span,info])=>{if(!defaultDashboardBlocks.some(x=>x[0]===type))defaultDashboardBlocks.push([type,label]);defaultDashboardBlockSpans[type]=defaultDashboardBlockSpans[type]||span;if(dashboardWidgetInfo&&!dashboardWidgetInfo[type])dashboardWidgetInfo[type]=info;});
    ext.dashboard=ext.dashboard||{};
    const SERIES=[['persons',SENS('Fiches', 'records'),'#0066cc'],['events','Événements','#2f8f5b'],['sources','Sources','#cc4700'],['media','Médias','#7a47db']];
    ext.dashboardConfig=ext.dashboardConfig||{};
    ext.dashboardConfig.db_growth={html:w=>{const c=w?.config||{};return `<fieldset><legend>${escapeHtml(i18n('Croissance'))}</legend><label>${escapeHtml(i18n('Sur combien de mois ?'))}<select data-dg="months">${[6,12,24,36].map(n=>`<option value="${n}" ${Number(c.months||12)===n?'selected':''}>${n}</option>`).join('')}</select></label><label>${escapeHtml(i18n('Courbe'))}<select data-dg="mode"><option value="total" ${c.mode!=='added'?'selected':''}>${escapeHtml(i18n('le total, mois après mois'))}</option><option value="added" ${c.mode==='added'?'selected':''}>${escapeHtml(i18n('ce qui est ajouté chaque mois'))}</option></select></label></fieldset>`;},read:ed=>({months:Number(ed.querySelector('[data-dg=months]')?.value)||12,mode:ed.querySelector('[data-dg=mode]')?.value||'total'})};
    ext.dashboard.db_growth={
        load:async(widgets=[])=>dashApi('growth',{months:Math.max(6,...widgets.map(w=>Number(w.config?.months)||12))}),
        render:(index,widget,span,d)=>{
            if(!d?.months)return card(index,i18n('📈 Croissance de la base'),'',empty(i18n('Croissance indisponible.'),{icon:'📈'}),span);
            const n=Math.min(d.months.length,Number(widget.config?.months)||12),months=d.months.slice(-n),mode=widget.config?.mode==='added'?'added':'total';
            // le total à la fin de chaque mois : on part d'aujourd'hui et on retire ce qui a été ajouté ensuite
            const series=SERIES.map(([k,l,col])=>{let run=Number(d.totals?.[k]||0);const tot=[];for(let i=d.months.length-1;i>=0;i--){tot.unshift(Math.max(0,run));run-=Number(d.months[i][k]||0);}return {k,l:i18n(l),col,vals:(mode==='added'?d.months.map(m=>Number(m[k]||0)):tot).slice(-n)};});
            const W=600,H=180,pad=28,max=Math.max(1,...series.flatMap(x=>x.vals)),X=i=>pad+(W-2*pad)*(months.length<2?0.5:i/(months.length-1)),Y=v=>H-pad-(H-2*pad)*v/max;
            const lines=series.map(x=>`<polyline fill="none" stroke="${x.col}" stroke-width="2.5" points="${x.vals.map((v,i)=>`${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ')}"><title>${escapeHtml(x.l)}</title></polyline>`).join('');
            const ticks=months.map((m,i)=>i%Math.ceil(months.length/6)===0||i===months.length-1?`<text x="${X(i).toFixed(1)}" y="${H-8}" text-anchor="middle" font-size="10" fill="currentColor">${escapeHtml(new Date(m.month+'-15').toLocaleDateString(loc(),{month:'short',year:'2-digit'}))}</text>`:'').join('');
            const last=months[months.length-1]||{};
            const legend=`<ul class="dg-legend">${series.map(x=>`<li><i style="background:${x.col}"></i>${escapeHtml(x.l)} <b>${nf(mode==='added'?x.vals.reduce((a,b)=>a+b,0):x.vals[x.vals.length-1])}</b></li>`).join('')}</ul>`;
            const sub=mode==='added'?i18n('ajoutés sur {n} mois',{n:months.length}):i18n('ce mois-ci : +{p} fiches, +{e} événements',{p:nf(last.persons),e:nf(last.events)});
            return card(index,i18n('📈 Croissance de la base'),'',`<div class="dg-box" data-dg-box><svg class="dg-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${escapeHtml(i18n('Croissance de la base mois par mois'))}"><line x1="${pad}" y1="${H-pad}" x2="${W-pad}" y2="${H-pad}" stroke="currentColor" stroke-opacity=".25"/>${lines}${ticks}</svg>${legend}<p class="muted">${escapeHtml(sub)}</p></div>`,span);
        }
    };

    /* 🎯 Mes objectifs : rangés dans le réglage du widget (genealogie-dashboard-blocks) */
    const GOAL_KINDS=()=>[['generations',i18n('générations complètes')],['persons',i18n('fiches')],['transcribed',i18n('actes transcrits')],['sources',i18n('sources')],['events',i18n('événements')],['media',i18n('médias')],['sosa',i18n('ancêtres Sosa')]];
    const goalState=(value,goal)=>{const pct=goal.target>0?Math.min(100,Math.round(100*value/goal.target)):0;if(goal.paused)return [pct,i18n('En pause'),'grey'];if(pct>=100)return [pct,i18n('Terminé'),'green'];if(value>Number(goal.start||0))return [pct,i18n('En cours'),'blue'];return [pct,i18n('À faire'),'yellow'];};
    ext.dashboard.long_goals={
        load:()=>dashApi('goals'),
        render:(index,widget,span,d)=>{
            const goals=Array.isArray(widget.config?.goals)?widget.config.goals:[],vals=d?.values||{},K=Object.fromEntries(GOAL_KINDS()),today=new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10),ro=kiosk();
            const rows=goals.map((g,i)=>{const v=Number(vals[g.kind]||0),[pct,word,col]=goalState(v,g),late=g.due&&g.due<today&&pct<100;
                return `<li class="lg-row" data-lg-row="${i}"><div class="lg-top"><b>${escapeHtml(g.label||`${nf(g.target)} ${K[g.kind]||g.kind}`)}</b>${UI().badge?UI().badge(word,col):`<span>${escapeHtml(word)}</span>`}${late?` <span class="lg-late">${escapeHtml(i18n('date dépassée'))}</span>`:''}${ro?'':`<button type="button" class="icon-action" data-lg-more="${i}" title="${escapeHtml(i18n('Plus d’actions'))}" aria-label="${escapeHtml(i18n('Plus d’actions'))}">⋯</button>`}</div>
                    <div class="lg-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></div>
                    <small class="muted">${escapeHtml(i18n('{v} sur {t} {what}',{v:nf(v),t:nf(g.target),what:K[g.kind]||''}))}${g.due?` · ${escapeHtml(i18n('d’ici le {date}',{date:new Date(g.due+'T12:00').toLocaleDateString(loc(),{day:'numeric',month:'long',year:'numeric'})}))}`:''}</small></li>`;}).join('');
            const form=ro?'':`<form class="lg-add" data-lg-add="${escapeHtml(widget.id)}"><input type="number" name="target" min="1" max="1000000" required aria-label="${escapeHtml(i18n('Combien'))}" placeholder="8"><select name="kind" aria-label="${escapeHtml(i18n('De quoi'))}">${GOAL_KINDS().map(([k,l])=>`<option value="${k}">${escapeHtml(l)}</option>`).join('')}</select><input type="date" name="due" aria-label="${escapeHtml(i18n('Date butoir'))}"><button type="submit" class="button small">${escapeHtml(i18n('＋ Objectif'))}</button></form>`;
            return card(index,i18n('🎯 Mes objectifs'),goals.length||'',`<div class="lg-box" data-lg-box="${escapeHtml(widget.id)}">${goals.length?`<ul class="lg-list">${rows}</ul>`:empty(i18n('Aucun objectif pour l’instant'),{icon:'🎯',hint:i18n('Ex. : 8 générations complètes d’ici décembre, 100 actes transcrits.')})}${form}</div>`,span);
        }
    };
    function saveGoals(widgetId,fn,msg){
        const key=currentCustomTab()?'genealogie-custom-tabs':dashKey();
        window.LCNDA_APP.undoLocalChange(msg,[key],()=>{const s=dashboardBlockSettings(),w=s.widgets.find(x=>x.id===widgetId);if(!w)return;const goals=Array.isArray(w.config?.goals)?[...w.config.goals]:[];fn(goals);w.config={...(w.config||{}),goals};saveDashboardBlockSettings(s);},()=>renderDashboard(undefined,{reuse:true}));
        renderDashboard(undefined,{reuse:true});
    }

    /* 🧭 Prochaine action : une chose, remplie sur place */
    const SKIP_KEY='genealogie-dash-next-skip';
    ext.dashboard.next_action={
        load:()=>dashApi('next',{skip:(lsGet(SKIP_KEY,[])||[]).slice(-300).join(',')}),
        render:(index,widget,span,d)=>{
            const it=d?.item,ro=kiosk();
            if(!it)return card(index,i18n('🧭 Prochaine action'),'',empty(i18n('Rien d’urgent : tout ce que je sais vérifier est rempli.'),{icon:'🎉'}),span);
            const q=it.kind==='marriage'?i18n('Ajoute la date de mariage de {a} et {b}.',{a:it.a,b:it.b}):i18n('Ajoute la naissance de {a}.',{a:it.a});
            const why=it.kind==='marriage'?(it.kids?i18n('Ils ont {n}, mais pas encore de mariage noté.',{n:plural(it.kids,'enfant')}):i18n('Pas encore de mariage noté pour ce couple.')):i18n('Ni naissance ni baptême sur sa fiche.');
            const form=ro?'':`<form class="na-form" data-na-form data-kind="${escapeHtml(it.kind)}" data-family="${Number(it.family_id)||0}" data-person="${Number(it.person_id)||0}" data-type="${Number(it.kind==='marriage'?d.types?.MARR:d.types?.BIRT)||0}" data-key="${escapeHtml(it.key)}">
                <label>${escapeHtml(i18n('Date'))}<input name="date_text" required placeholder="${escapeHtml(i18n('12/05/1882, vers 1880…'))}" autocomplete="off"></label>
                <label>${escapeHtml(i18n('Lieu'))}<input name="place_name" placeholder="${escapeHtml(i18n('Tulle'))}" autocomplete="off"></label>
                <div class="na-acts"><button type="submit" class="button small">✓ ${escapeHtml(i18n('Enregistrer'))}</button><button type="button" class="button small secondary" data-na-skip>${escapeHtml(i18n('Passer ›'))}</button><button type="button" class="link-button" data-open-dashboard-person="${Number(it.person_id||it.a_id)||0}">${escapeHtml(i18n('Ouvrir la fiche'))}</button></div></form>`;
            return card(index,i18n('🧭 Prochaine action'),'',`<div class="na-box"><p class="na-q"><b>${escapeHtml(q)}</b></p><p class="muted">${escapeHtml(why)}</p>${form}</div>`,span);
        }
    };
    function bindPlusWidgets(ws){
        ws.querySelectorAll('[data-lg-add]').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();const t=Number(f.elements.target.value);if(!(t>0))return UI().fail?.(f.elements.target,i18n('Un nombre plus grand que zéro.'));
            const g={kind:f.elements.kind.value,target:t,due:f.elements.due.value||'',created:new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10)};saveGoals(f.dataset.lgAdd,goals=>goals.push(g),i18n('Objectif ajouté.'));}));
        ws.querySelectorAll('[data-lg-more]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();const box=b.closest('[data-lg-box]'),wid=box.dataset.lgBox,i=Number(b.dataset.lgMore);
            const s=dashboardBlockSettings(),g=(s.widgets.find(x=>x.id===wid)?.config?.goals||[])[i];if(!g)return;
            UI().menuAt?.(b,[{icon:g.paused?'▶':'⏸',label:g.paused?i18n('Reprendre'):i18n('Mettre en pause'),run:()=>saveGoals(wid,goals=>{goals[i]={...goals[i],paused:!goals[i].paused};},g.paused?i18n('Objectif repris.'):i18n('Objectif en pause.'))},
                '-',{icon:'🗑',label:i18n('Supprimer'),danger:true,run:()=>saveGoals(wid,goals=>goals.splice(i,1),i18n('Objectif supprimé.'))}],{title:i18n('Objectif')});}));
        ws.querySelectorAll('[data-na-skip]').forEach(b=>b.addEventListener('click',async()=>{const f=b.closest('[data-na-form]');const list=lsGet(SKIP_KEY,[])||[];list.push(f.dataset.key);lsSet(SKIP_KEY,list.slice(-300));await renderDashboard();}));
        ws.querySelectorAll('[data-na-form]').forEach(f=>f.addEventListener('submit',async e=>{
            e.preventDefault();const date=f.elements.date_text.value.trim();if(!date)return UI().fail?.(f.elements.date_text,i18n('Écris la date (même approximative).'));
            const fam=f.dataset.kind==='marriage',body={event_type_id:Number(f.dataset.type),date_text:date,place_name:f.elements.place_name.value.trim(),...(fam?{event_scope:'family',family_id:Number(f.dataset.family)}:{person_id:Number(f.dataset.person)})};
            const btn=f.querySelector('[type=submit]');btn.disabled=true;
            try{const r=await api('add_event',{},{method:'POST',body});const id=Number(r?.id||r?.result?.id)||0;state.writeCount=(state.writeCount||0)+1;
                window.LCNDA_APP.undoToast(fam?i18n('✓ Mariage ajouté.'):i18n('✓ Naissance ajoutée.'),{undo:async()=>{if(id)await api('delete_event',{},{method:'POST',body:{id}});state.writeCount=(state.writeCount||0)+1;await renderDashboard();}});
                await renderDashboard();}
            catch(error){btn.disabled=false;toast(error.message,'error');}
        }));
    }

    /* ── 📌 Mettre un bloc de fiche dans le tableau de bord : le ⋯ de chaque bloc de la fiche (ext.afterPerson) ── */
    function pinBlock(detail,key,pageId){
        const p=detail?.person;if(!p)return;
        const name=personName(p)||'',label=(defaultPersonBlocks.find(r=>r[0]===key)||[,key])[1];
        const meta=window.LCNDA_APP.dashboardSpaceDo('',()=>dashboardPages());const page=meta.pages.find(x=>x.id===pageId)||meta.pages.find(x=>x.id===meta.defaultPage)||meta.pages[0];
        window.LCNDA_APP.undoLocalChange(i18n('📌 « {block} » de {name} mis dans le tableau de bord, page « {page} ».',{block:label,name,page:page.name||i18n('Vue d’ensemble')}),['genealogie-dashboard-blocks'],()=>window.LCNDA_APP.dashboardSpaceDo('',()=>{
            const keep=state.dashboardPage;state.dashboardPage=page.id;
            try{const s=dashboardBlockSettings();s.widgets.push(dashboardNewWidget('person_block',{width:'6',config:{personMode:'specific',personId:Number(p.id),personName:name,personBlockKey:key}}));saveDashboardBlockSettings(s);}finally{state.dashboardPage=keep;}
        }));
    }
    function decoratePersonBlocks(detail){
        if(kiosk()||!detail?.person?.id||detail.person.kind==='animal')return;
        $$('#workspace [data-pblock]').forEach(c=>{
            const head=c.querySelector(':scope > .card-head');if(!head||head.querySelector('[data-pin-block]'))return;
            head.insertAdjacentHTML('beforeend',`<button type="button" class="icon-action dash-pin-more" data-pin-block="${escapeHtml(c.dataset.pblock)}" title="${escapeHtml(i18n('Plus d’actions'))}" aria-label="${escapeHtml(i18n('Plus d’actions'))}">⋯</button>`);
        });
    }
    (ext.afterPerson=ext.afterPerson||[]).push(detail=>{try{decoratePersonBlocks(detail);}catch(error){console.error(error);}});
    document.addEventListener('click',e=>{
        const b=e.target.closest?.('[data-pin-block]');if(!b)return;e.preventDefault();e.stopPropagation();
        const detail=state.currentPerson,key=b.dataset.pinBlock;if(!detail?.person)return;
        const pages=window.LCNDA_APP.dashboardSpaceDo('',()=>dashboardPages().pages);
        UI().menuAt?.(b,[{icon:'📌',label:i18n('Mettre dans le tableau de bord'),run:()=>pinBlock(detail,key,'')},
            ...(pages.length>1?[{icon:'📄',label:i18n('Mettre dans une autre page du tableau de bord…'),run:()=>UI().menuAt?.(b,pages.map(p=>({icon:'📄',label:p.name||i18n('Page'),run:()=>pinBlock(detail,key,p.id)})),{title:i18n('Quelle page ?')})}]:[])],{title:(defaultPersonBlocks.find(r=>r[0]===key)||[,i18n('Bloc')])[1]});
    },true);
    /** un bloc de fiche que le widget ne sait pas dessiner lui-même : pris dans la vraie fiche (app.js : personPageHtml) */
    function realPersonBlockBody(detail,key){
        try{const html=window.LCNDA_APP.personPageHtml?.(detail);if(!html)return '';const box=document.createElement('div');box.innerHTML=html;const c=box.querySelector(`[data-pblock="${CSS.escape(key)}"], [data-ss-part="${CSS.escape(key)}"]`);if(!c)return '';c.querySelectorAll('button, form, input, select, textarea').forEach(x=>x.remove());return (c.querySelector('.card-body')||c).innerHTML;}catch(_){return '';}
    }
    function progressSentence(p){
        const n=(v,one,many)=>v?plural(Number(v),one,many):'';
        return [n(p.persons_created,'fiche créée','fiches créées'),n(p.persons_edited,'fiche complétée','fiches complétées'),n(p.events_created,'événement ajouté','événements ajoutés'),n(p.sources_created,'source ajoutée','sources ajoutées'),n(p.census_created,'recensement ajouté','recensements ajoutés'),n(p.media_added,'média ajouté','médias ajoutés'),n(p.sosa_new,'nouvel ancêtre Sosa','nouveaux ancêtres Sosa'),n(p.battues_closed,'battue terminée','battues terminées'),n(p.investigations_closed,'enquête terminée','enquêtes terminées')].filter(Boolean).join(', ');
    }
    function dashboardProgressCard(index,data,spanClass,period=null){
        if(!data)return card(index,'Bilan de recherche','',empty('Bilan indisponible.',{icon:'📊'}),spanClass);
        const month=new Date().toLocaleDateString(loc(),{month:'long'});
        const m=data.month,y=data.year,prev=data.previous_month;
        const monthText=progressSentence(m)||i18n('pas encore de modification ce mois-ci');
        const trend=prev.changes?(m.changes>=prev.changes?`<span class="progress-up">↑ plus actif que le mois dernier</span>`:''):'';
        const max=Math.max(1,...data.months.map(x=>x.changes));
        const bars=data.months.map(x=>{const label=new Date(x.month+'-15').toLocaleDateString(loc(),{month:'short'});return `<div class="progress-bar" title="${escapeHtml(label)} : ${plural(x.changes,'modification')}${x.persons?`, ${plural(x.persons,'fiche créée','fiches créées')}`:''}"><span style="height:${Math.max(x.changes?4:0,Math.round(60*x.changes/max))}px"></span><small>${escapeHtml(label.replace('.',''))}</small></div>`;}).join('');
        const body=`<p class="progress-line"><strong>${i18n('En {month} :',{month:escapeHtml(month)})}</strong> ${escapeHtml(monthText)}.${m.work_days?` <span class="muted">${i18n('{days} de recherche.',{days:plural(m.work_days,'jour')})}</span>`:''} ${trend}</p>
            <p class="progress-line"><strong>${i18n('En {year} :',{year:escapeHtml(String(data.year_label))})}</strong> ${escapeHtml(progressSentence(y)||i18n('rien pour l’instant'))}.${y.work_days?` <span class="muted">${i18n('{days} de recherche, {changes}.',{days:plural(y.work_days,'jour'),changes:plural(y.changes,'modification')})}</span>`:''}</p>
            <div class="progress-chart" aria-label="Modifications par mois sur un an">${bars}</div>
            <small class="muted">D’après le journal des modifications : le travail fait à la main (les imports de fichiers ne comptent pas comme fiches créées).</small>${periodLineHtml(period)}`;
        return card(index,'Bilan de recherche','',body,spanClass);
    }
    function dashboardCollectionCard(index,detail,widget,spanClass,kind){
        const specific=widget.config?.personMode==='specific';const person=detail?.person;const title=kind==='objects'?'Objets de famille':'Mémoire familiale';
        if(!person)return card(index,title,'',empty(specific?'Choisis une personne avec le crayon.':'Ouvre une fiche : elle apparaîtra ici.',{icon:'👤'}),spanClass);
        const rows=kind==='objects'?(detail.family_objects||[]):(detail.family_memories||[]);
        const body=`<p class="web-search-person"><button class="link-button" type="button" data-open-dashboard-person="${person.id}">${escapeHtml(personName(person))}</button> <small>${escapeHtml(years(person))}${specific?'':' · dernière fiche consultée'}</small></p>${rows.length?`<div class="collection-grid is-compact">${rows.map(row=>kind==='objects'?familyObjectCardHtml(row,true):familyMemoryCardHtml(row,true)).join('')}</div>`:empty(kind==='objects'?'Aucun objet lié à cette personne.':'Aucun souvenir lié à cette personne.',{icon:'🏺'})}<div class="page-actions"><button class="button small secondary" type="button" data-open-list="${kind==='objects'?'family_objects':'family_memories'}">Tout voir</button></div>`;
        return card(index,title,rows.length||'',body,spanClass);
    }
    function dashboardWebSearchCard(index,detail,widget,spanClass){
        const specific=widget.config?.personMode==='specific';
        const person=detail?.person;
        const settings=widget.config?.sites?webSearchSettings(0,widget.config.sites):webSearchSettings(person?.id||0);
        const body=person?`<p class="web-search-person"><button class="link-button" type="button" data-open-dashboard-person="${person.id}">${escapeHtml(personName(person))}</button> <small>${escapeHtml(years(person))}${specific?'':' · dernière fiche consultée'}</small></p>${webSearchPanelHtml(detail,settings,`widget-${widget.id}`)}`:empty(specific?'Choisis une personne avec le crayon.':'Ouvre une fiche : elle apparaîtra ici.',{icon:'👤'});
        return card(index,'Chercher sur internet','',body,spanClass);
    }
    function dashboardListRows(items,emptyText,mapper){
        if(!items.length)return empty(emptyText,{icon:'📭'});
        return `<div class="dashboard-list">${items.map(mapper).join('')}</div>`;
    }
    function dashboardTodayCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucun anniversaire aujourd’hui.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.date_label)} · ${escapeHtml(item.when_label)}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`);
        return card(index,'Anniversaires du jour',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-module="chronologie">Chronologie</button>`);
    }
    function dashboardRecentPeopleCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune fiche consultée sur ce navigateur.',person=>`<article class="dashboard-row"><div><strong>${escapeHtml(person.name||'Personne')}</strong><small>${escapeHtml(person.years||'')}</small></div><button class="button small secondary" data-open-dashboard-person="${person.id}">Ouvrir</button></article>`);
        return card(index,'Dernières fiches consultées',items.length,body,spanClass);
    }
    function dashboardLockedPeopleCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune personne verrouillée récemment.',person=>`<article class="dashboard-row"><div><strong>${escapeHtml(personName(person))}</strong><small>${escapeHtml(years(person))}</small></div><button class="button small secondary" data-open-dashboard-person="${person.id}">Ouvrir</button></article>`);
        return card(index,'Personnes verrouillées récemment',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="persons">Personnes</button>`);
    }
    function dashboardPersonBlockCard(index,detail,blockKey,spanClass,isSpecific=false,widgetId=''){
        if(!detail?.person)return card(index,'Bloc de fiche personne','',empty('Aucune personne disponible pour ce widget.',{icon:'👥'}),spanClass);
        const person=detail.person;
        const label=(defaultPersonBlocks.find(row=>row[0]===blockKey)||[, 'Identité'])[1];
        const arrays={
            events:detail.events||[], media:detail.media||[], notes:detail.notes||[], sources:detail.sources||[],
            investigations:detail.investigations||[], battues:detail.battues||[], signatures:detail.signatures||[],
            children:detail.children||[], partners:detail.partners||[]
        };
        const personTitle=personName(person); // (sans nom : « Personne sans nom », jamais « Personne #N »)
        const listRows=(items,emptyText,mapper)=>items.length?`<div class="dashboard-list">${items.map(mapper).join('')}</div>`:empty(emptyText,{icon:'📭'});
        const mediaPreview=item=>mediaPreviewHtml(item,item.title||item.filename||'Média');
        const bodies={
            identity:()=>`<dl class="data-list">${dataRow('Prénom',person.first_name||'—')}${dataRow('Autres prénoms',person.middle_name||'—')}${dataRow('Nom inscrit',person.last_name||'—')}${dataRow('Dates',years(person)||'—')}${dataRow('Genre',genderText(person.gender))}${dataRow('Statut',lifeText(person.living_status, person.gender))}${dataRow('Groupe',person.surname_group||'—')}${person.occupation?dataRow('Métier / activité',person.occupation):''}</dl>`,
            events:()=>listRows(arrays.events.slice(0,6),'Aucun événement renseigné.',event=>`<article class="dashboard-row"><div><strong>${escapeHtml(event.type_label||'Événement')} · ${escapeHtml(ndDate(event.date_text)||event.year||'date inconnue')}</strong><small>${escapeHtml(placeDisplay(event)||'')}</small></div></article>`),
            media:()=>arrays.media.length?`<div class="media-grid media-card-grid dashboard-person-block-media">${arrays.media.slice(0,8).map(item=>`<article class="media-card-item"><button class="media-item media-card-preview" type="button" data-open-dashboard-person="${person.id}">${mediaPreview(item)}<span>${escapeHtml(item.attachment_label||item.title||item.filename||'Média')}</span></button></article>`).join('')}</div>`:empty('Aucun média.',{icon:'🖼️'}),
            notes:()=>listRows(arrays.notes.slice(0,5),'Aucune note.',note=>`<article class="dashboard-row"><div><strong>${escapeHtml(note.title||'Note sans titre')}</strong><small>${escapeHtml(String(note.body||'').slice(0,140))}</small></div></article>`),
            census:()=>{const records=detail.census?.records||[];return listRows(records.slice(0,6),'Aucun recensement.',record=>`<article class="dashboard-row"><div><strong>${escapeHtml(String(record.year||'Recensement'))}</strong><small>${escapeHtml([censusStatusText(record.status),record.place_name,record.address].filter(Boolean).join(' · '))}</small></div></article>`);},
            sources:()=>listRows(arrays.sources.slice(0,6),'Aucune source ou citation.',source=>`<article class="dashboard-row"><div><strong>${escapeHtml(source.title||source.name||'Source')}</strong><small>${escapeHtml(source.repository||source.url||source.entity_type||'')}</small></div></article>`),
            refs:()=>`<dl class="data-list">${dataRow('Identifiant GEDCOM',person.gedcom_id||'—')}${dataRow('FamilySearch',person.familysearch_id||'—')}${dataRow('Identifiant source',person.source_id||'—')}${dataRow('Numéro Sosa',sosaNumbersText(person.id)||'—')}${dataRow("Numéro d'Aboville",dabovilleNumberFor(person.id)||'—')}</dl>`,
            maternity:()=>person.gender==='female'?`<dl class="data-list">${dataRow('Enfants connus',arrays.children.length)}${dataRow('Conjoints connus',arrays.partners.length)}${dataRow('Naissance',person.birth_date||person.birth_year||'—')}${dataRow('Décès',person.death_date||person.death_year||'—')}</dl>`:empty('Bloc surtout utile pour une fiche féminine.',{icon:'👩'}),
            investigations:()=>listRows([...arrays.battues.map(item=>({...item,_kind:'Battue'})),...arrays.investigations.map(item=>({...item,_kind:'Enquête'}))].slice(0,6),'Aucune enquête ou battue liée.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item._kind)} · ${escapeHtml(item.title||'Sans titre')}</strong><small>${escapeHtml(item.status||'')}</small></div></article>`),
            signatures:()=>arrays.signatures.length?`<div class="list-card-grid person-signature-grid">${arrays.signatures.slice(0,6).map(sig=>`<article class="list-card" data-open-dashboard-person="${person.id}"><span class="list-card-icon">${sig.thumbnail?`<img src="media/${encodeURIComponent(sig.thumbnail)}" alt="">`:'✍'}</span><div><small class="list-card-date">${escapeHtml(ndDate(sig.date_text)||sig.created_at||'Date inconnue')}</small><h3>${escapeHtml(sig.title||sig.filename||'Signature')}</h3><p>${escapeHtml(sig.document_reference||sig.document_title||'Média lié')}</p></div></article>`).join('')}</div>`:empty('Aucune signature identifiée.',{icon:'✍️'}),
            event_map:()=>personEventMap(arrays.events),
            completion:()=>{const completion=detail.completion||{score:0,items:[]};return `<div class="dashboard-coverage"><div><span>Score</span><strong>${Number(completion.score||0)}%</strong><i><b style="width:${Math.max(0,Math.min(100,Number(completion.score||0)))}%"></b></i><small>${(completion.items||[]).slice(0,4).map(item=>item.label||item).join(' · ')||'Aucun détail'}</small></div></div>`;},
            bio:()=>`<p class="auto-biography">${escapeHtml(detail.biography||'Pas assez d’informations pour générer une biographie utile.')}</p>`,
            military:()=>{const milData=detail.militaryData||{};const rows=[['N° matricule',milData.matricule],['Classe',milData.classe_mobilisation],['Bureau',milData.bureau_recrutement],['Décision',milData.decision_conseil],['Notes',milData.notes_militaires]].filter(([,v])=>v&&String(v).trim());return rows.length?`<dl class="data-list">${rows.map(([k,v])=>dataRow(k,v)).join('')}</dl>`:empty('Aucune information militaire renseignée.',{icon:'🎖️'});},
            artistic_works:()=>{const artisticIds=new Set((state.bootstrap?.eventTypes||[]).filter(t=>Number(t.is_artistic)).map(t=>Number(t.id)));const works=arrays.events.filter(event=>artisticIds.has(Number(event.event_type_id)));return listRows(works.slice(0,6),'Aucune œuvre ou réalisation enregistrée.',event=>`<article class="dashboard-row"><div><strong>${escapeHtml(event.type_label||'Œuvre')}</strong><small>${escapeHtml([ndDate(event.date_text)||event.year,event.title||event.description].filter(Boolean).join(' · '))}</small></div></article>`);}
        };
        const body=bodies[blockKey]?bodies[blockKey]():(realPersonBlockBody(detail,blockKey)||bodies.identity());
        return card(index,`${label} · ${personTitle}`,'',body,spanClass,`${isSpecific?'':`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`}<button class="button small" data-open-dashboard-person="${person.id}">Ouvrir fiche</button>`);
    }
    function dashboardCompletionCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune fiche prioritaire à compléter.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.person_name||'Personne')}</strong><small>${escapeHtml((item.reasons||[]).join(' · '))}</small></div><button class="button small secondary" data-open-dashboard-person="${item.id}">Ouvrir</button></article>`);
        return card(index,'Personnes à compléter',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="persons">Personnes</button>`);
    }
    function dashboardPeopleIssueCard(index,title,items,spanClass,emptyText){
        const body=dashboardListRows(items,emptyText,item=>`<article class="dashboard-row"><div><strong>${escapeHtml(personName(item)||item.person_name||'Personne')}</strong><small>${escapeHtml(years(item)||'Dates inconnues')}</small></div><button class="button small secondary" data-open-dashboard-person="${item.id}">Ouvrir</button></article>`);
        return card(index,title,items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="persons">Personnes</button>`);
    }
    function dashboardEventSourceCard(index,items,spanClass){
        const body=dashboardListRows(items,'Tous les événements récents ont une source.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.type_label||'Événement')} · ${escapeHtml(ndDate(item.date_text)||item.year||'date inconnue')}</strong><small>${escapeHtml(item.person_name||'Personne non liée')}${item.place_name?` · ${escapeHtml(item.place_name)}`:''}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`);
        return card(index,'Événements sans source',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="events">Événements</button>`);
    }
    function dashboardEventIssueCard(index,title,items,spanClass,emptyText){
        const body=dashboardListRows(items,emptyText,item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.type_label||'Événement')} · ${escapeHtml(ndDate(item.date_text)||item.year||'date inconnue')}</strong><small>${escapeHtml(item.person_name||'Personne non liée')}${item.place_name?` · ${escapeHtml(item.place_name)}`:''}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`);
        return card(index,title,items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="events">Événements</button>`);
    }
    function dashboardMediaIssueCard(index,title,items,spanClass,emptyText){
        const body=dashboardListRows(items,emptyText,item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title||item.filename||'Média')}</strong><small>${item.date_text||item.document_reference?escapeHtml(item.date_text||item.document_reference):mediaTypeShortLabelWithIcon(item)}</small></div><button class="button small secondary" data-dashboard-list="media">Médias</button></article>`);
        return card(index,title,items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="media">Voir les médias</button>`);
    }
    function dashboardSignaturesToCompareCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune signature identifiée à comparer.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.person_name||'Signature')}</strong><small>${escapeHtml(item.title||item.document_reference||item.filename||'Média lié')}${item.confidence?` · ${escapeHtml(item.confidence)}`:''}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`);
        return card(index,'Signatures à comparer',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="signatures">Signatures</button>`);
    }
    function dashboardPlacesToCompleteCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucun lieu prioritaire à compléter.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml([item.name,item.subdivision].filter(Boolean).join(' · ')||'Lieu')}</strong><small>${escapeHtml([item.county,item.state,item.country].filter(Boolean).join(', ')||'Coordonnées ou pays à compléter')} · ${plural(Number(item.event_count||0),'évènement')}</small></div><button class="button small secondary" data-dashboard-list="places">Lieux</button></article>`);
        return card(index,'Communes à compléter',items.length,body,spanClass,`<button class="button small" data-lap-open>📍 ${i18n('Placer…')}</button><button class="button small secondary" data-dashboard-list="places">Lieux</button>`); // 📍 Lieux à placer (heritage-lieux-a-placer.js)
    }
    function dashboardBranchesCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune branche à prioriser.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.branch||'Branche')}</strong><small>${plural(Number(item.person_count||0),'personne')} · ${plural(Number(item.source_count||0),'source')} · ${plural(Number(item.media_count||0),'média')}</small></div></article>`);
        return card(index,'Branches les moins documentées',items.length,body,spanClass);
    }
    function dashboardCouplesCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucun couple prioritaire sans mariage.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml([item.partner1_name||'Personne 1',item.partner2_name||'Personne 2'].join(' + '))}</strong><small>${plural(Number(item.child_count||0),'enfant connu','enfants connus')}</small></div>${item.partner1_id?`<button class="button small secondary" data-open-dashboard-person="${item.partner1_id}">Ouvrir</button>`:''}</article>`);
        return card(index,'Couples sans mariage',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="events">Événements</button>`);
    }
    function dashboardConsistencyCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune incohérence de dates détectée.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(personName(item))}</strong><small>Naissance ${escapeHtml(item.birth_year||'?')} · décès ${escapeHtml(item.death_year||'?')}</small></div><button class="button small secondary" data-open-dashboard-person="${item.id}">Ouvrir</button></article>`);
        return card(index,'Incohérences et conflits',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-maintenance="issues">Vérifier</button>`);
    }
    function dashboardSosaMissingCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucun SOSA manquant proche.',item=>`<article class="dashboard-row"><div><strong>SOSA ${Number(item.sosa||0).toLocaleString('fr-FR')}</strong><small>${escapeHtml(item.side||'')} · génération ${Number(item.generation||0)}</small></div><button class="button small secondary" data-dashboard-list="sosa">SOSA</button></article>`);
        return card(index,'SOSA manquants proches',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="sosa">SOSA</button>`);
    }
    function dashboardBattueTownsCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune commune de battue à reprendre.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.commune_name||item.insee_code||'Commune')}</strong><small>${escapeHtml(item.battue_title||'Battue')} · ${escapeHtml(item.status_label||'Pas commencé')} · ${Number(item.todo_count||0)} à chercher</small></div><button class="button small secondary" data-dashboard-module="enquetes">Battues</button></article>`);
        return card(index,'Communes à explorer',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-module="enquetes">Battues</button>`);
    }
    function dashboardBattuesPriorityCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune battue prioritaire.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title||'Battue')}</strong><small>${escapeHtml(item.start_name||'Commune de départ inconnue')} · ${i18n('{n} à chercher',{n:Number(item.todo_count||0)})} · ${plural(Number(item.item_count||0),'annotation')}</small></div><button class="button small secondary" data-dashboard-module="enquetes">Ouvrir</button></article>`);
        return card(index,'Battues prioritaires',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-module="enquetes">Battues</button>`);
    }
    function dashboardSourcesToCheckCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune source ou piste à vérifier.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title||'À vérifier')}</strong><small>${escapeHtml(item.origin||'')} ${item.status_label?`· ${escapeHtml(item.status_label)}`:''}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`);
        return card(index,'Sources à vérifier',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="reminders">Rappels</button>`);
    }
    function dashboardDailyResearchCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune action prioritaire pour le moment.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title||'À traiter')}</strong><small>${escapeHtml(item.origin||'')} ${item.status_label?`· ${escapeHtml(item.status_label)}`:''}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:`<button class="button small secondary" data-dashboard-module="recherche">Voir</button>`}</article>`);
        return card(index,'Liste de travail quotidienne',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-module="recherche">${i18n('Recherche')}</button>`);
    }
    function dashboardArchiveFavoritesCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucune archive disponible.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(`${item.code||''} · ${item.name||item.department||'Archives'}`)}</strong><small>${escapeHtml(item.search_url||item.url||'Lien à vérifier')}</small></div>${item.search_url||item.url?`${window.LCNDA_UI.extLink(window.LCNDA_APP.safeUrl?.(item.search_url||item.url)||'', '', {cls: 'button small secondary'})}`:''}</article>`);
        return card(index,'Archives favorites',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="archives">Archives</button>`);
    }
    function dashboardRereadCard(index,items,spanClass){
        const body=dashboardListRows(items,'Rien à relire pour le moment.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title||'À relire')}</strong><small>${escapeHtml(item.investigation_title||'Enquête')} · ${escapeHtml(item.status||'')}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`);
        return card(index,'À relire',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-module="enquetes">Enquêtes</button>`);
    }
    function dashboardSosaProgressCard(index,progress,spanClass){
        const pct=Number(progress.percent||0);
        const body=progress.root_id?`<div class="dashboard-coverage"><div><span>${escapeHtml(progress.root_name||'Racine SOSA')}</span><strong>${pct.toLocaleString('fr-FR')}%</strong><i><b style="width:${Math.max(0,Math.min(100,pct))}%"></b></i><small>${plural(Number(progress.found||0),'renseigné')} · ${plural(Number(progress.missing||0),'manquant')} · ${plural(Number(progress.duplicates||0),'doublon')}</small></div></div>`:empty('Aucune racine SOSA définie.',{icon:'🌳'});
        return card(index,'Progression SOSA','',body,spanClass,`<button class="button small secondary" data-dashboard-list="sosa">SOSA</button>`);
    }
    function dashboardDuplicatesCard(index,items,spanClass){
        const body=dashboardListRows(items,'Aucun doublon probable repéré.',item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.label||'Doublon probable')}</strong><small>${plural(Number(item.count||0),'personne')} · naissance ${escapeHtml(item.birth_year||'?')}</small></div><button class="button small secondary" data-dashboard-maintenance="duplicates">Vérifier</button></article>`);
        return card(index,'Doublons probables',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-maintenance="duplicates">Doublons</button>`);
    }
    function dashboardLabelsCard(index,items,spanClass){
        const body=items.length?`<div class="dashboard-labels">${items.map(label=>`<button type="button" class="dashboard-label-chip" data-dashboard-list="labels" style="--label-color:${escapeHtml(/^#[0-9a-f]{6}$/i.test(String(label.color||''))?label.color:'#f1c36d')}"><span></span><strong>${escapeHtml(label.name)}</strong><small>${plural(Number(label.link_count||0),'lien')}</small></button>`).join('')}</div>`:empty('Aucune étiquette.',{icon:'🏷️'});
        return card(index,'Étiquettes',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="labels">Toutes</button>`);
    }
    function dashboardMiniMapSvg(points,limit=80){
        const valid=(points||[]).slice(0,Math.max(1,limit)).map(point=>({lat:Number(point.latitude),lon:Number(point.longitude),count:Number(point.count||1),label:point.name||point.place||''})).filter(point=>isUsableMapCoord(point.lat,point.lon));
        if(!valid.length)return empty('Aucun point géographique exploitable.',{icon:'🗺️'});
        const width=620,height=260,padding=48;
        let zoom=valid.length===1?11:7;
        for(let z=12;z>=2;z--){
            const xs=valid.map(point=>lngToX(point.lon,z)),ys=valid.map(point=>latToY(point.lat,z));
            const dx=Math.max(...xs)-Math.min(...xs),dy=Math.max(...ys)-Math.min(...ys);
            if((valid.length===1||dx<=width-padding*2)&&dy<=height-padding*2){zoom=z;break;}
        }
        const xs=valid.map(point=>lngToX(point.lon,zoom)),ys=valid.map(point=>latToY(point.lat,zoom));
        const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
        const left=(minX+maxX)/2-width/2,top=(minY+maxY)/2-height/2;
        let design={};try{design=readDesignSettings();}catch(_){design={};}
        const mapBg=mapBackgroundValue(design.mapBackground);
        const world=Math.pow(2,zoom),tileMinX=Math.floor(left/256),tileMaxX=Math.ceil((left+width)/256),tileMinY=Math.floor(top/256),tileMaxY=Math.ceil((top+height)/256);
        let tiles='',tileCount=0;
        if(!['grid','color'].includes(mapBg)){
            for(let tx=tileMinX;tx<=tileMaxX;tx++){
                for(let ty=tileMinY;ty<=tileMaxY;ty++){
                    if(ty<0||ty>=world||tileCount>80)continue;
                    const wrapped=((tx%world)+world)%world;
                    tiles+=`<img class="dashboard-mini-map-tile" draggable="false" referrerpolicy="no-referrer" src="${mapTileUrl(mapBg,zoom,wrapped,ty)}" style="left:${((tx*256-left)/width)*100}%;top:${((ty*256-top)/height)*100}%;width:${(256/width)*100}%;height:${(256/height)*100}%" alt="">`;
                    tileCount++;
                }
            }
        }
        const markers=valid.map(point=>{const px=Math.max(18,Math.min(width-18,lngToX(point.lon,zoom)-left)),py=Math.max(18,Math.min(height-18,latToY(point.lat,zoom)-top));return `<g transform="translate(${px.toFixed(1)} ${py.toFixed(1)})"><title>${escapeHtml(point.label)}</title><rect x="-7" y="-7" width="14" height="14" transform="rotate(45)"/><text y="4">${point.count>1?Math.min(99,point.count):''}</text></g>`;}).join('');
        const gridId=`dashboard-map-grid-${dashboardMiniMapSvg.n=(dashboardMiniMapSvg.n||0)+1}`; // deux cartes à l'écran (lieux, une personne) : chacune son motif
        return `<div class="dashboard-mini-map map-bg-${escapeHtml(mapBg)}">${tiles}<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Aperçu cartographique"><defs><pattern id="${gridId}" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0v32" fill="none"/></pattern></defs><rect width="${width}" height="${height}" class="dashboard-mini-map-bg"/><rect width="${width}" height="${height}" fill="url(#${gridId})" class="dashboard-mini-map-grid"/>${markers}</svg></div>`;
    }
    function dashboardMapCard(index,title,map,spanClass,limit){
        const body=dashboardMiniMapSvg(map.points||[],limit);
        return card(index,title,Number(map.total||0).toLocaleString('fr-FR'),body,spanClass,`<button class="button small secondary" data-open-dashboard-map="1">Ouvrir la carte</button>`);
    }
    function dashboardPersonMapCard(index,map,spanClass,limit,isSpecific=false,widgetId=''){
        const person=map.person||null;
        const body=person?`<div class="dashboard-person-map-head"><strong>${escapeHtml(person.person_name||'Personne')}</strong><small>${escapeHtml(person.years||'')}</small></div>${dashboardMiniMapSvg(map.points||[],limit)}`:empty('Aucune personne avec lieux datés.',{icon:'🗺️'});
        return card(index,'Carte d’une personne',Number(map.points?.length||0),body,spanClass,`${isSpecific?'':`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`}${person?`<button class="button small" data-open-dashboard-person-map="${person.id}" data-person-name="${escapeHtml(person.person_name||'')}">Itinéraire</button>`:''}`);
    }
    function dashboardPersonTimelineCard(index,detail,spanClass,limit,isSpecific=false,widgetId=''){
        if(!detail?.person)return card(index,'Timeline d’une personne','',empty('Aucune personne disponible.',{icon:'👥'}),spanClass);
        const person=detail.person;
        const events=[...(detail.events||[])].filter(event=>event.date_text||event.year).sort((a,b)=>(Number(a.year)||99999)-(Number(b.year)||99999)||Number(a.id)-Number(b.id)).slice(0,limit);
        const body=events.length?`<div class="dashboard-list dashboard-timeline-list">${events.map(event=>`<article class="dashboard-row"><div><strong>${escapeHtml(ndDate(event.date_text)||event.year||'Date inconnue')}</strong><small>${escapeHtml(event.type_label||'Événement')}${placeDisplay(event)?` · ${escapeHtml(placeDisplay(event))}`:''}</small></div></article>`).join('')}</div>`:empty('Aucun événement daté.',{icon:'📅'});
        return card(index,`Timeline · ${personName(person)||'Personne'}`,events.length,body,spanClass,`${isSpecific?'':`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`}<button class="button small" data-open-dashboard-person="${person.id}">Ouvrir fiche</button>`);
    }
    function dashboardQuickStatCard(index,data,key,spanClass){
        const stats=data.stats||{},work=data.work||{};
        const values={
            persons:['Personnes',stats.persons,'Fiches dans la base'],
            events:['Événements',stats.events,'Éléments datés ou localisés'],
            media:['Médias',stats.media,'Documents et images'],
            sources:['Sources',stats.sources,'Sources enregistrées'],
            reminders_due:['Rappels proches',work.reminders_due,'À faire dans les 30 jours'],
            open_investigations:['Enquêtes ouvertes',work.open_investigations,'En cours ou en pause'],
            open_battues:['Battues ouvertes',work.open_battues,'Recherches commune par commune'],
            issues:['Incohérences',work.issues,'À vérifier dans maintenance']
        };
        const [label,value,subtitle]=values[key]||values.persons;
        const body=`<div class="dashboard-single-stat"><strong>${Number(value||0).toLocaleString('fr-FR')}</strong><span>${escapeHtml(subtitle)}</span></div>`;
        return card(index,label,'',body,spanClass);
    }
    function dashboardSessionGoalCard(index,goal,spanClass,person=null){
        const linkedPerson=person?`<button class="table-link" data-open-dashboard-person="${person.id}">${escapeHtml(personName(person))}</button>`:'';
        const body=goal?`<div class="dashboard-session-goal"><p>${escapeHtml(goal)}</p>${linkedPerson?`<small>${i18n('Personne liée : {name}',{name:linkedPerson})}</small>`:''}</div>`:empty('Ajoute un objectif dans les réglages du widget.',{icon:'🎯'});
        return card(index,'Objectif de session','',body,spanClass);
    }
    function dashboardAchievementsCard(index,data,spanClass){
        const stats=data.stats||{},coverage=data.coverage||{},sosa=data.sosa_progress||{};
        const badges=[
            [Number(stats.persons||0)>=100,'100 fiches','Au moins 100 personnes enregistrées'],
            [Number(stats.media||0)>=100,'100 médias','Au moins 100 documents conservés'],
            [Number(coverage.sources?.percent||0)>=50,'Sources','Au moins la moitié des fiches sourcées'],
            [Number(coverage.media?.percent||0)>=50,'Illustrée','Au moins la moitié des fiches avec un média'],
            [Number(sosa.complete_generations||0)>=5,'5 générations SOSA','Cinq générations complètes'],
            [Number(stats.battues||0)>=1,'Battue','Au moins une battue créée']
        ];
        const earned=badges.filter(item=>item[0]);
        const body=`<div class="dashboard-achievements">${badges.map(([done,label,detail])=>`<article class="${done?'is-earned':''}"><span>${done?'★':'○'}</span><div><strong>${escapeHtml(label)}</strong><small>${escapeHtml(detail)}</small></div></article>`).join('')}</div>`;
        return card(index,'Accomplissements',`${earned.length}/${badges.length}`,body,spanClass);
    }
    function dashboardStatsCard(index,stats,spanClass,period=null){
        const metrics=[['Personnes',stats.persons],['Événements',stats.events],['Médias',stats.media],['Lieux',stats.places],['Sources',stats.sources],['Étiquettes',stats.labels],['Enquêtes',stats.investigations],['Battues',stats.battues]];
        return card(index,'Chiffres clés','',`<div class="dashboard-metrics">${metrics.map(([label,value])=>`<div><strong>${Number(value||0).toLocaleString('fr-FR')}</strong><span>${escapeHtml(label)}</span></div>`).join('')}</div>${periodLineHtml(period)}`, spanClass, `<button class="button small secondary" data-dashboard-list="persons">Listes</button>`);
    }
    function dashboardUpcomingCard(index,items,spanClass){
        const body=items.length?`<div class="dashboard-list">${items.map(item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.date_label)} · ${escapeHtml(item.when_label)}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`).join('')}</div>`:empty('Aucune date récurrente repérée dans les 7 prochains jours.',{icon:'🎂'});
        return card(index,'Cette semaine dans l’histoire familiale',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-module="chronologie">Chronologie</button>`);
    }
    function dashboardRemindersCard(index,items,spanClass){
        const body=items.length?`<div class="dashboard-list">${items.map(item=>`<article class="dashboard-row"><div><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(window.LCNDA_APP.reminderWhen(item)||item.date_label)} · ${escapeHtml(item.origin||'Rappel')}</small></div>${item.person_id?`<button class="button small secondary" data-open-dashboard-person="${item.person_id}">Ouvrir</button>`:''}</article>`).join('')}</div>`:empty('Aucun rappel à venir.',{icon:'⏰'});
        return card(index,'Rappels',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="reminders">Tous</button>`);
    }
    function dashboardChangesCard(index,items,spanClass){
        return card(index,'Dernières modifications',items.length,dashboardChangeRows(items,false),spanClass,`<button class="button small secondary" data-dashboard-maintenance="changes">${i18n('Journal')}</button>`);
    }
    function dashboardDeletionsCard(index,items,spanClass){
        return card(index,'Dernières suppressions',items.length,dashboardChangeRows(items,true),spanClass,`<button class="button small secondary" data-dashboard-maintenance="changes">${i18n('Journal')}</button>`);
    }
    function dashboardChangeRows(items,restore){
        if(!items.length)return empty(restore?'Aucune suppression récente.':'Aucune modification récente.',{icon:'🕘'});
        return `<div class="dashboard-list">${items.map(row=>`<article class="dashboard-row"><div><strong>${escapeHtml(row.summary||row.action||'Modification')}</strong><small>${window.LCNDA_UI?.when?.(row.created_at)||escapeHtml(row.created_at||'')} · ${escapeHtml(row.entity_label||row.entity_type||'')}</small></div>${restore&&row.restore_available?`<button class="button small secondary" data-dashboard-restore="${row.id}">${row.action==='merge'?i18n('↶ Annuler la fusion'):i18n('Restaurer')}</button>`:restore&&row.restore_blocked?`<button class="button small secondary is-disabled" disabled title="${escapeHtml(row.restore_block_reason||'Restauration bloquée')}">${i18n('Restaurer')}</button>`:''}</article>`).join('')}</div>`;
    }
    function dashboardRandomPersonCard(index,person,spanClass,isSpecific=false,widgetId=''){
        const body=person?`<div class="dashboard-person">${window.LCNDA_UI?.avatarOn?.()?window.LCNDA_UI.avatar({...person,name:personName(person),photo:person.portrait?`media/${encodeURIComponent(person.portrait)}`:''},48):`<div class="avatar">${escapeHtml((person.first_name||person.last_name||'?').slice(0,2).toUpperCase())}</div>`}<div><h4>${escapeHtml(personName(person))}</h4><p>${escapeHtml(years(person))}</p>${person.surname_group?`<small>Groupe : ${escapeHtml(person.surname_group)}</small>`:''}</div></div>`:empty('Aucune personne disponible.',{icon:'👥'});
        return card(index,isSpecific?'Personne choisie':'Personne au hasard','',body,spanClass,`${isSpecific?'':`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`}${person?`<button class="button small" data-open-dashboard-person="${person.id}">Ouvrir</button>`:''}`);
    }
    function dashboardPersonQuizCard(index,quiz,spanClass,widgetId=''){
        if(!quiz)return card(index,'Quiz personne','',empty('Aucun événement exploitable pour ce quiz avec les filtres choisis.',{icon:'❓'}),spanClass,`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`);
        const label=String(quiz.event_label||'événement').toLowerCase();
        const person=quiz.person_name||'Personne sans nom';
        const answer=String(quiz.answer||'').trim();
        const choices=(quiz.choices||[]).filter(Boolean);
        if(!answer||choices.length<2)return card(index,'Quiz personne','',empty('Pas assez de dates distinctes pour générer des propositions.',{icon:'❓'}),spanClass,`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`);
        const body=`<div class="dashboard-quiz"><p>${i18n('Quelle est la date de <strong>{what}</strong> de <strong>{name}</strong> ?',{what:escapeHtml(i18n(label)),name:escapeHtml(person)})}</p><div class="dashboard-quiz-answers">${choices.map(choice=>`<button type="button" data-dashboard-quiz-choice data-correct="${choice===answer?'1':'0'}">${escapeHtml(choice)}</button>`).join('')}</div></div>`;
        return card(index,'Quiz personne','',body,spanClass,`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>${quiz.person_id?`<button class="button small" data-open-dashboard-person="${quiz.person_id}">Ouvrir</button>`:''}`);
    }
    function dashboardRandomMediaCard(index,media,spanClass,widgetId='',isFavorite=false){
        if(!media)return card(index,isFavorite?'Image favorite':'Image au hasard','',empty(isFavorite?'Choisis une image dans les réglages du widget.':'Aucune image disponible.',{icon:'🖼️'}),spanClass,isFavorite?'':`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`);
        const title=media?.title||media?.document_title||media?.filename||'Média';
        const personLink=media?.attachment_person_id?`<button type="button" class="table-link dashboard-media-person" data-open-dashboard-person="${media.attachment_person_id}">${escapeHtml(media.attachment_person_name||'Personne liée')}</button>`:'';
        const preview=normalizedMediaType(media)==='image'&&(media.thumbnail||media.filename)?`<img src="media/${encodeURIComponent(media.thumbnail||media.filename)}" alt="${escapeHtml(title)}">`:`<span>${mediaTypeShortLabelWithIcon(media)}</span>`;
        const originLabel=media?.attachment_origin_label||media?.attachment_label||'';
        const origin=personLink?`<div class="dashboard-media-origin">${personLink}</div>`:(originLabel?`<div class="dashboard-media-origin">${escapeHtml(originLabel)}</div>`:'');
        const body=`<article class="dashboard-media-random"><button type="button" class="dashboard-media-preview" data-open-dashboard-media="${media.id}">${preview}</button>${origin}<button type="button" class="dashboard-media-title" data-open-dashboard-media="${media.id}"><strong>${escapeHtml(title)}</strong></button><small>${escapeHtml(ndDate(media.date_text)||media.document_reference||'')}</small></article>`;
        return card(index,isFavorite?'Image favorite':'Image au hasard','',body,spanClass,isFavorite?'':`<button class="button small secondary" data-reroll-dashboard-widget="${escapeHtml(widgetId)}">Changer</button>`);
    }
    function dashboardKinshipWidgetCard(index,left,right,spanClass){
        const body=(left&&right)?`<div class="dashboard-kinship-widget"><button class="table-link" data-open-dashboard-person="${left.id}">${escapeHtml(personName(left))}</button><span>↔</span><button class="table-link" data-open-dashboard-person="${right.id}">${escapeHtml(personName(right))}</button><small>Ouvre Comparaison pour analyser le lien.</small></div>`:empty('Choisis deux personnes dans les réglages du widget.',{icon:'👥'});
        return card(index,'Lien entre deux personnes','',body,spanClass,`<button class="button small secondary" data-dashboard-module="comparaison">Comparer</button>`);
    }
    function dashboardFavoritesCard(index,items,spanClass){
        const body=items.length?`<div class="dashboard-list">${items.map(person=>`<article class="dashboard-row"><div><strong>${escapeHtml(personName(person))}</strong><small>${escapeHtml(years(person))}</small></div><button class="button small secondary" data-open-dashboard-person="${person.id}">Ouvrir</button></article>`).join('')}</div>`:empty('Aucune personne favorite.',{icon:'⭐'});
        return card(index,'Personnes favorites',items.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="persons">Personnes</button>`);
    }
    function dashboardWorkCard(index,work,spanClass){
        const metrics=[['Rappels à traiter',work.reminders_due],['Alertes cohérence',work.issues],['Enquêtes ouvertes',work.open_investigations],['Battues ouvertes',work.open_battues],['Suppressions restaurables',work.restorable_deletions]];
        return card(index,'Travail à suivre','',`<div class="dashboard-mini-metrics">${metrics.map(([label,value])=>`<button type="button" ${label.includes('Alertes')?'data-dashboard-maintenance="issues"':label.includes('Suppressions')?'data-dashboard-maintenance="changes"':label.includes('Enquêtes')||label.includes('Battues')?'data-dashboard-module="enquetes"':'data-dashboard-list="reminders"'}><strong>${Number(value||0).toLocaleString('fr-FR')}</strong><span>${escapeHtml(label)}</span></button>`).join('')}</div>`,spanClass);
    }
    function dashboardCoverageCard(index,coverage,spanClass){
        const rows=[['Naissance renseignée',coverage.birth],['Décès renseigné',coverage.death],['Au moins un média',coverage.media],['Au moins une source',coverage.sources]];
        return card(index,'Couverture de la base','',`<div class="dashboard-coverage">${rows.map(([label,row])=>{const pct=Number(row?.percent||0);return `<div><span>${escapeHtml(label)}</span><strong>${pct.toLocaleString('fr-FR')}%</strong><i><b style="width:${Math.max(0,Math.min(100,pct))}%"></b></i><small>${Number(row?.count||0).toLocaleString('fr-FR')} / ${Number(coverage.total||0).toLocaleString('fr-FR')}</small></div>`;}).join('')}</div>`,spanClass);
    }
    function dashboardPlacesCard(index,places,spanClass){
        const body=places.length?`<div class="dashboard-list">${places.map(place=>`<article class="dashboard-row"><div><strong>${escapeHtml(place.name||'Lieu sans nom')}</strong><small>${plural(Number(place.event_count||0),'événement')}</small></div></article>`).join('')}</div>`:empty('Aucun lieu renseigné.',{icon:'📍'});
        return card(index,'Lieux les plus présents',places.length,body,spanClass,`<button class="button small secondary" data-dashboard-list="places">Voir les lieux</button>`);
    }

    window.LCNDA_PARTS = window.LCNDA_PARTS || {};
    Object.assign(window.LCNDA_PARTS, {renderDashboard, renderDashboardSidebar, dashCadreWidget: cadreWidget, dashCadrePage: cadrePageEdit}); // 🖌 aussi pour le ⋯ du Suivi des animaux (heritage-suivi.js)
    if (state.module === 'dashboard' && state.bootstrap) renderSidebar(); // la colonne de gauche attendait ce fichier (sinon le démarrage s'en charge)
})();
